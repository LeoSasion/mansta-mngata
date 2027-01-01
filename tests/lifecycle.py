"""Local browser regressions for deferred media, diagrams and workroom entry.

Uses a fresh synthetic context. Web requests are fulfilled from local-runtime/prototype/, never
from the deployed site. On Windows run via tools/capped.py.
"""
from pathlib import Path
import re
import sys
from urllib.parse import urlsplit

from playwright.sync_api import sync_playwright


ROOT = Path(__file__).resolve().parents[1]
ORIGIN = 'https://local-mngata.invalid/'
OFFLINE = (ROOT / '曼加塔-经营版.html').as_uri()
ROOM = '#workroom[open] .ofFrame .ofCanvas'


class LocalFiles:
    def __init__(self, page):
        self.names = []
        self.block = self.fail = ''
        self.held = None
        self.unexpected = []
        page.route('**/*', self.respond)

    def respond(self, route):
        url = route.request.url
        name = urlsplit(url).path.lstrip('/') or 'index.html'
        path = ROOT / 'local-runtime/prototype' / name
        if not (url.startswith(ORIGIN) and re.fullmatch(r'[\w-]+\.(html|css|js|webp)', name)
                and path.is_file()):
            self.unexpected.append(url[:90])
            return route.abort()
        self.names.append(name)
        if name == self.block:
            self.held = route
            return
        if name == self.fail:
            return route.abort()
        route.fulfill(path=path)

    def release(self):
        assert self.held, self.names
        self.held.fulfill(path=ROOT / 'local-runtime/prototype' / self.block)
        self.held, self.block = None, ''


def enter(page):
    if page.locator('#officeDoor').is_visible():
        page.click('#officeDoor')
    else:
        page.click('#directory')
        page.click('.ofDoor')


def exit_room(page):
    page.locator('.ofBar [data-of="leave"]').click()
    page.wait_for_function("""() => !document.querySelector('#workroom[open]') &&
        document.querySelector('#workroom .ofMain').childElementCount === 0 &&
        home.classList.contains('inShot') && home.querySelector('.threadLight').width > 0""")
    assert page.evaluate("!document.documentElement.hasAttribute('data-office-entry')")


def check_entry(page, files):
    # A delayed script must not steal control from the next navigation.
    assert 'workroom.js' not in files.names and 'workroom.css' not in files.names
    assert 'factory.webp' in files.names
    assert not {'sheet.webp', 'rooms.webp', 'studio.webp', 'stage.webp', 'scenes.webp', 'model.webp'} & set(files.names)
    files.block = 'workroom.js'
    with page.expect_request('**/workroom.js*'):
        enter(page)
    page.wait_for_selector('#officeDoor[aria-busy]', state='attached')
    page.evaluate("location.hash='overview'")
    page.wait_for_selector('#overview.inShot')
    files.release()
    page.wait_for_function("typeof OfficeUI !== 'undefined'")
    assert not page.locator('#workroom').is_visible()
    page.evaluate("location.hash='home'")
    page.wait_for_selector('#home.inShot')
    enter(page)
    page.wait_for_selector(ROOM)
    exit_room(page)
    assert files.names.count('workroom.js') == files.names.count('workroom.css') == 1

    # Failure of either resource must permit a retry without loading the other
    # twice. Reloading a partially initialised script redeclares global constants.
    for failed, other in [('workroom.css', 'workroom.js'), ('workroom.js', 'workroom.css')]:
        files.names.clear()
        files.fail = failed
        page.goto(ORIGIN + '?retry=' + failed + '#office/home')
        page.wait_for_selector('#officeRetry')
        assert not page.locator('#workroom').is_visible()
        files.fail = ''
        page.click('#officeRetry')
        page.wait_for_selector(ROOM)
        assert files.names.count(failed) == 2 and files.names.count(other) == 1, files.names
        exit_room(page)


def check_poster_load(page, files):
    # The price form can show the model against a room as a CSS thumbnail,
    # but must not request the detail sheet or start the editor. Switch tasks
    # mid-download, then retry a failed asset in a different poster.
    files.names.clear()
    page.goto(ORIGIN + '?cold=1#station/01-02')
    page.wait_for_selector('#workSuite[open] .wsAction')
    assert page.evaluate("mediaState") == 'idle'
    assert not {'sheet.webp', 'stage.webp', 'workroom.js'} & set(files.names)
    assert page.evaluate('Object.keys(demoImages).length') == 0
    files.block = 'sheet.webp'
    with page.expect_request('**/sheet.webp'):
        page.evaluate("StationDesk.show('work','07-02')")
    page.wait_for_selector('.wvCanvas[aria-busy]', state='attached')
    assert page.is_disabled('#workSuite [data-ws="variants"]')
    page.evaluate("StationDesk.show('work','01-02')")
    files.release()
    page.wait_for_function("mediaState==='ready'")
    assert '01-02' in page.inner_text('#workSuite .wsTaskName')
    assert not page.locator('[data-poster]').count()
    files.fail = 'stage.webp'
    page.evaluate("StationDesk.show('work','07-04')")
    retry = page.locator('#workSuite [data-ws="media"]')
    retry.wait_for(state='attached')
    files.fail = ''
    retry.click()
    page.wait_for_selector('#workSuite [data-ws="zoomview"]:enabled', state='attached')
    assert page.evaluate("""() => {
        const c=document.querySelector('[data-poster]')
        return c.getContext('2d').getImageData(c.width/2,c.height/2,1,1).data[3]>0
    }""")
    page.click('#workSuite [data-ws="close"]')
    page.wait_for_function("!document.querySelector('#workSuite').childElementCount")


def check_pack_restore(page):
    # Hold actual decoding past the window load event. A saved image may
    # still be pending when a scenario resumes into the channel form.
    page.add_init_script("""(() => {
        const decode=HTMLImageElement.prototype.decode
        let first=true
        HTMLImageElement.prototype.decode=async function(){
            await decode.call(this)
            if (this.id==='asset-sheet' && first) {
                first=false
                await new Promise((ok,fail)=>{
                    window.finishPhoto=success=>success?ok():fail(Error('simulated decode failure'))
                })
            }
        }
    })()""")
    page.goto(ORIGIN + '#prototype/proof')
    page.wait_for_selector('.rnFeature[data-scene=proof]')
    with page.expect_event('load', timeout=30000):
        page.click('[data-pilot=begin]')
    page.wait_for_function("typeof finishPhoto==='function' && dialog.open")
    assert '正在按原构图' in page.inner_text('#content')
    assert not page.locator('[data-submit=request], [data-submit=withdraw]').count()
    page.evaluate('finishPhoto(false)')
    page.click('[data-pilot=retryPhoto]')
    page.wait_for_selector('.rnPack [name=proof]')
    assert not page.is_checked('[name=confirm]') and not page.is_checked('[name=proof]')
    assert page.evaluate("batch.photo.recipe.look===2 && batch.photo.width===1080")
    saved = page.evaluate("Ops.run.archiveData().prototype.packs")
    assert len(saved)==1 and saved[0]['status']=='rejected'
    # Leaving before completion must never reopen a dialog or create an application.
    page.evaluate("history.replaceState(null,'','#prototype/next')")
    page.reload()
    page.wait_for_function("typeof finishPhoto==='function' && dialog.open")
    page.click('#close')
    page.evaluate("finishPhoto(true)")
    page.wait_for_function("!!batch.photo && mediaState==='ready'")
    page.evaluate("() => mediaPending")
    assert not page.locator('dialog[open]').count()
    assert page.evaluate("Ops.run.archiveData().prototype.packs")==saved
    page.evaluate('Ops.run.publish()')
    page.wait_for_selector('.rnPack [name=proof]')
    assert not page.is_checked('[name=confirm]')


def check_room(page, url):
    enter(page)
    page.wait_for_selector(ROOM)
    assert page.evaluate("[OfficeUI.where(),OfficeUI.state.day]") == ['home', 5]
    page.evaluate("OfficeUI.navigate('story')")
    page.wait_for_selector('.ofTheatre')
    reel = "OfficeUI.one('.ofConsole input').style"
    page.wait_for_function("parseFloat(" + reel + ".getPropertyValue('--reel'))>0.3")
    for control in ['.ofSpin', '.ofBar [data-of="notes"]']:
        page.click(control)
        if control != '.ofSpin':
            page.wait_for_selector('.ofMask:not([hidden])')
        value = page.evaluate(reel + '.cssText')
        page.wait_for_timeout(375)
        assert page.evaluate(reel + '.cssText') == value
        if control == '.ofSpin':
            page.click(control)
        else:
            page.keyboard.press('Escape')
        page.wait_for_function("old=>" + reel + ".cssText!==old", arg=value)
    page.go_back()
    page.wait_for_function("OfficeUI.where()==='home'")
    page.go_forward()
    page.wait_for_selector('.ofTheatre')
    exit_room(page)
    page.goto(url + '?isolated=1#office/start/blank')
    page.wait_for_selector(ROOM)
    assert page.evaluate("OfficeUI.where()") == 'new'
    exit_room(page)
    page.wait_for_function("Journey.current().id==='home'")


def check_stage(page):
    # Manual pause survives closing an overlay and recreates a still ribbon.
    page.wait_for_function("!!timer && !paused")
    page.click('#pause')
    page.click('#directory')
    page.wait_for_function("home.querySelector('canvas').width===0")
    page.keyboard.press('Escape')
    page.wait_for_function("home.querySelector('canvas').width>0")
    assert page.evaluate("""() => {
        const c=home.querySelector('canvas')
        return paused && !timer && c.getContext('2d').getImageData(
          0,0,c.width,c.height).data.some((n,i)=>i%4===3&&n>0)
    }""")
    page.click('#pause')
    page.wait_for_function("!!timer && !paused")

    def go(name):
        page.evaluate("id=>document.getElementById(id).scrollIntoView({behavior:'instant'})", name)
        page.wait_for_function("""id=>Journey.current().id===id &&
          document.getElementById(id).classList.contains('inShot')""", arg=name)

    go('bench')
    page.wait_for_function("mediaState==='ready' && document.querySelector('#finish').width>0")
    assert page.evaluate("""[...document.querySelectorAll('#raw,#finish')].every(c=>
        c.height>0 && c.height<=960 &&
        Math.abs(c.width/c.height-photoSpace.clientWidth/photoSpace.clientHeight)<.003)""")
    if page.viewport_size['width'] >= 801 and page.viewport_size['height'] > page.viewport_size['width']:
        # A tablet in portrait needs a full square, including when unlocked.
        page.locator('#ratios button').first.click()
        assert page.evaluate("""() => {
            const frame=document.querySelector('#view').getBoundingClientRect()
            const stage=photoSpace.getBoundingClientRect()
            const box=document.querySelector('#inspector')
            return frame.left>=stage.left-1 && frame.right<=stage.right+1
                && Math.abs(frame.width-frame.height)<1 && box.scrollWidth<=box.clientWidth+1
        }""")
        page.locator('#ratios button').nth(1).click()
    # The range can fire an initial unchanged value on pointer-down.
    # A single drag must still undo to the original *unlocked* position.
    page.click('#lock')
    assert page.evaluate("""() => {
        const from=undo.length,slider=document.querySelector('#shift')
        for (const n of [50,53,56,61]) {
            slider.value=n
            slider.dispatchEvent(new Event('input',{bubbles:true}))
        }
        slider.dispatchEvent(new Event('change',{bubbles:true}))
        return settings.shift===61 && undo.length===from+1
    }""")
    page.click('#undo')
    assert page.evaluate('settings.shift===50 && !settings.lock')
    page.click('#redo')
    assert page.evaluate('settings.shift===61')
    page.click('#lock')
    if page.locator('#officeDoor').is_visible():
        recipe = page.evaluate('settings')
        enter(page)
        page.wait_for_selector(ROOM)
        page.wait_for_function("!document.querySelector('#finish').width && !editorNearby")
        size = page.viewport_size
        rotate = size['height'] > size['width']
        if rotate:
            page.set_viewport_size({'width': size['height'], 'height': size['width']})
            page.wait_for_function("innerWidth>innerHeight && Journey.current()===bench")
        page.locator('.ofBar [data-of="leave"]').click()
        page.wait_for_function("Journey.current()===bench && editorNearby && document.querySelector('#finish').width>0")
        assert page.evaluate('settings') == recipe
        page.evaluate("StationDesk.show('work','01-02')")
        page.wait_for_function("!editorNearby&&!document.querySelector('#finish').width")
        if rotate:
            page.set_viewport_size(size)
            page.wait_for_function("innerWidth<innerHeight && Journey.current()===bench")
        page.click('#workSuite [data-ws=\"close\"]')
        page.wait_for_function("Journey.current()===bench && editorNearby && document.querySelector('#finish').width>0")
        assert page.evaluate('settings') == recipe
    page.locator('#apps button').nth(5).click()
    page.wait_for_function("""[...document.querySelectorAll('.filmFrames canvas')].every(
        c=>c.height>=288 && c.height<=900 && Math.abs(c.width/c.height-16/9)<.003)""")
    assert page.locator('.filmFrames canvas').count() == 5
    assert page.evaluate("!document.querySelector('#finish').width")
    go('scene20')
    page.wait_for_function("[...document.querySelectorAll('.filmFrames canvas')].every(c=>!c.width)")
    for chapter in ('quality', 'scene25', 'systems', 'swim', 'scene25', 'home'):
        go(chapter)
        if chapter != 'home':
            page.wait_for_function("""id=>[...document.querySelectorAll('#'+id+' canvas')].some(
              c=>c.width*c.height>50000)""", arg=chapter)
    page.wait_for_function("""[...document.querySelectorAll('#mapBody canvas')].every(
        c=>c.width*c.height<=50000)""")
    assert page.evaluate("document.documentElement.scrollWidth<=innerWidth+1")


def check_station(page):
    # Simulate one composition burst, then switch tasks before the next save.
    page.evaluate("StationDesk.show('work','01-02',0)")
    page.wait_for_selector('#workSuite[open] #wsMemo', state='attached')
    assert page.evaluate("""() => {
        const input=document.querySelector('#wsMemo'),key='MNGATA.STATIONS.v1'
        const prev=Storage.prototype.setItem
        let writes=0
        Storage.prototype.setItem=function(k,v){
            if(k===key)writes++
            return prev.call(this,k,v)
        }
        try{
            input.focus()
            for(const ch of '核实价格再交班'){
                input.value+=ch
                input.dispatchEvent(new Event('input',{bubbles:true}))
            }
            const during=writes
            input.blur()
            const focus=JSON.parse(sessionStorage.getItem(key)).focus
            return [during,writes,focus.note]
        }finally{Storage.prototype.setItem=prev}
    }""") == [0, 1, '核实价格再交班']
    page.evaluate("""() => {
        const input=document.querySelector('#wsMemo')
        input.value+='，已核对'
        input.dispatchEvent(new Event('input',{bubbles:true}))
        StationDesk.show('work','02-01',0)
    }""")
    assert page.evaluate("""JSON.parse(sessionStorage.getItem('MNGATA.STATIONS.v1'))
        .drafts.find(d=>d.id==='01-02').note""") == '核实价格再交班，已核对'
    cue = '#workSuite .wvCue small'
    page.wait_for_selector(cue, state='attached')
    if page.viewport_size['width'] >= 800:
        page.click('#workSuite [data-ws="progress"]')
        page.wait_for_selector('.wsSheet[open]')
        value = page.text_content(cue)
        page.wait_for_timeout(3750)
        assert page.text_content(cue) == value
        page.keyboard.press('Escape')
        page.wait_for_selector('.wsSheet[open]', state='detached')
        page.wait_for_function("a=>document.querySelector(a[0]).textContent!==a[1]", arg=[cue,value])
    page.evaluate("""StationDesk.show('work','01-02',0)""")
    assert page.input_value('#wsMemo') == '核实价格再交班，已核对'
    page.click('#workSuite [data-ws="close"]')
    page.wait_for_function("!document.querySelector('#workSuite').childElementCount")


def test(browser, case):
    mode, _, w = case.partition(':')
    width_spec, _, height_spec = w.partition('x')
    width = int(width_spec or 1440)
    height = int(height_spec or (844 if width < 800 else 900))
    url = {'web': ORIGIN, 'single': OFFLINE, 'source': (ROOT / 'prototype.html').as_uri()}[mode]
    touch = width <= 800 or height > width
    ctx = browser.new_context(viewport={'width': width, 'height': height},
                              has_touch=touch, is_mobile=touch,
                              device_scale_factor=2 if height_spec and touch else 1)
    try:
        page = ctx.new_page()
        errors = []
        page.on('pageerror', lambda e: errors.append(e.stack))
        page.set_default_timeout(15000)
        page.set_default_navigation_timeout(45000)
        if mode != 'web':
            ctx.set_offline(True)
        files = LocalFiles(page) if mode == 'web' else None
        page.goto(url)
        page.wait_for_selector('#home.inShot')
        if files:
            check_entry(page, files)
        elif mode == 'single':
            assert not page.locator('script[data-photo]').count()
            assert page.evaluate("""[...document.querySelectorAll('style')].every(
                s=>!s.textContent.includes('data:image/webp;base64,'))""")
        check_room(page, url)
        check_stage(page)
        check_station(page)
        page.evaluate('TaskIndex.search()')
        page.wait_for_function("document.querySelectorAll('#cases [data-record]').length===155")
        page.evaluate("document.querySelector('#searchCase').close()")
        page.wait_for_function("!document.querySelector('#cases').childElementCount")
        page.evaluate("TaskIndex.reopen()")
        assert page.locator('#cases [data-record]').count() == 155
        assert page.locator('#cases [aria-pressed="true"]').count() == 1
        page.evaluate("document.querySelector('#searchCase').close()")
        if files:
            check_poster_load(page, files)
        assert not errors, errors
        if files:
            assert not files.unexpected, files.unexpected
            pack = ctx.new_page()
            pack.set_default_timeout(15000)
            pack.set_default_navigation_timeout(45000)
            pack.on('pageerror', lambda e: errors.append(e.stack))
            local = LocalFiles(pack)
            check_pack_restore(pack)
            assert not local.unexpected and not errors, (local.unexpected, errors)
            pack.close()
        print(mode, width, height, 'deferred media, navigation, pause, return and release OK', flush=True)
    finally:
        ctx.close()


if __name__ == '__main__':
    with sync_playwright() as pw:
        browser = pw.chromium.launch(channel='chrome')
        try:
            for case in sys.argv[1:] or ['web', 'web:390', 'web:820x1180', 'single', 'single:390', 'source']:
                test(browser, case)
        finally:
            browser.close()
