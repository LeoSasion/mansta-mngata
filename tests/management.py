"""Offline smoke tests for the YW-01 journey, run from the project directory."""
from pathlib import Path
from playwright.sync_api import sync_playwright

def check(browser,w,h,entry="曼加塔-经营版.html"):
    p=browser.new_page(viewport={'width':w,'height':h}, reduced_motion='reduce')
    p.set_default_timeout(5500)
    p.set_default_navigation_timeout(30000)
    errors=[]
    p.on("pageerror",lambda e:errors.append(e.stack))
    if entry!="index.html":
        p.on("request",lambda r:errors.append(r.url) if r.resource_type=="image" and r.url.startswith('file:') else None)
    p.on("console",lambda msg:errors.append(msg.text) if msg.type in ("warning","error") else None)
    p.goto(Path(entry).resolve().as_uri())
    assert "服装企业" in p.title() and "从一件" in p.locator('h1').inner_text()
    assert not p.locator("vite-error-overlay,nextjs-portal").count()
    assert not errors,errors
    assert p.evaluate("document.documentElement.scrollWidth")<=w
    assert p.locator('#mapBody>.scene').count()==10
    assert p.locator('.ovNode').count()==12
    assert not p.locator('.mapControls,.mapTop a[aria-label*=页]').count()
    assert p.locator('[data-area]').count()==18
    assert p.locator('#scene12 .twigs>span').count()==27
    assert not p.locator('section#training,section#about').count()
    assert not p.locator('button[title*=undefined]').count()
    assert '投放余额' not in p.locator('#scene26').inner_text()
    assert not p.evaluate("[...document.links].filter(a=>a.hash&&!document.getElementById(a.hash.slice(1))).map(a=>a.hash)")
    click=p.click
    val=p.evaluate
    def check_state(expr):
        assert val(expr), [expr,val('Ops.s'),errors]
    check_state('Ops.margin()===123 && Ops.s.reorder===120')
    assert val("!!timer && !playing && !reduced.matches && !paused")
    assert p.locator('#motionMode').inner_text()=='轻动效'
    p.wait_for_function("home.querySelector('.threadLight').width > 300")
    p.locator('#motionMode').click()
    assert val("reduced.matches && !!timer")
    p.locator('#motionMode').click()
    assert val("!reduced.matches && !!timer")
    click('.heroLink')
    p.wait_for_selector('#nextScreen[href="#planning"]')
    p.wait_for_selector('.ovPerson .fitLine')
    check_state("""(() => {
      const portrait=document.querySelector('.ovPerson')
      const box=portrait.querySelector('.fitLine').getBoundingClientRect()
      const cloth=document.querySelector('#portraitCloth path')
      const onCloth=(x,y)=>cloth.isPointInFill(new DOMPoint(x,y))
      return Math.abs(box.width/box.height-2/3)<.001 &&
        Math.abs(box.height/portrait.getBoundingClientRect().height-(innerWidth<=800?1.03:1.26))<.001 &&
        onCloth(535,625) && !onCloth(490,105) && !onCloth(260,971) && !onCloth(803,977)
    })()""")
    click('#nextScreen')
    p.wait_for_selector('#nextScreen[href="#scene10"]')
    click('#previousScreen')
    p.wait_for_selector('#nextScreen[href="#planning"]')
    click('#directory')
    assert val("""Array.from(document.querySelectorAll('.opDirectory a'), a=>a.hash.slice(1)).join()
                ===Array.from(document.querySelectorAll('#home,#mapBody>*,footer'), el=>el.id).join()""")
    assert p.locator('.opDirectory [aria-current]').get_attribute('href')=='#overview'
    click('.opDirectory a[href="#planning"]')
    assert p.url.endswith('#planning')
    p.locator('#planCash').press('Home')
    check_state('Ops.s.reorder===0')
    p.locator('#stock [name=budget]').press('End')
    check_state("Ops.s.reorder===282 && $('#planCash').value==60000")
    p.locator('#stock [name=lead]').press('Home')
    check_state('Ops.s.reorder===60')
    click('#txLogic')
    click('#close')
    click('.millRate button:last-child')
    check_state('Ops.s.cost===150 && Ops.margin()===118')
    click('.millRestore')
    click('.millRush button')
    check_state('Ops.s.day===3')
    click('.millRush button:last-child')
    check_state('Ops.s.day===5')
    click('.millFix button:last-child')
    check_state('Ops.s.day===4 && Ops.margin()===121 && Ops.s.extra===480')
    assert val("document.querySelector('#execLinks a[href=\"#schedule\"]').classList.contains('settled')")
    assert not p.locator('#execLinks .settled ~ a:not(.settled)').count()
    assert '3 / 5' in p.locator('#execCount').inner_text()
    click('#schedule .opAction')
    click('#jobOK')
    check_state("batch.planned")
    for _ in range(3):click('#quality .qConfirm button')
    check_state('Ops.s.hold===0 && $("#execQty").max==="240"')
    click('#quality .qConfirm a[href="#swim"]')
    click('#toolBack')
    assert p.url.endswith('#quality')
    click('#quality .qConfirm a[href="#swim"]')
    click('#advance')
    for i,detail in enumerate(['knots','embroidery','collar']):
        p.locator('#pins button').nth(i).click()
        assert p.locator('#sop .coatLight').get_attribute('data-detail')==detail
        assert p.locator('#sop .stitch').first.is_visible()
    click('#handoff')
    click('#generate')
    click('#previews button')
    check_state("!!batch.photo && !batch.discountOK")
    assert p.locator('#samplePhoto canvas').count()==1
    click('#advance')
    p.locator('#prices input').nth(1).fill('90')
    click('#prices button')
    p.locator('#seek').press('End')
    check_state('Ops.s.discount===90 && Ops.margin()===141')
    click('#reviewRoute')
    click('#jobOK')
    click('#advance')
    click('#jobOK')
    check_state('batch.listed')
    click('#advance')
    for i in range(4):click('#handoff')
    click('#advance')
    click('#jobOK')
    check_state('batch.feedback')
    click('#trace [data-lot="03"]')
    click('#trace .qConfirm button')
    click('#trace .qConfirm button')
    check_state('Ops.s.fixed')
    p.locator('#profit [name=discount]').press('Home')
    check_state('Ops.s.discount===0 && !batch.discountOK && !batch.listed && values[1]===0')
    click('.execTop button')
    click('#close')
    for i in range(4):
        p.locator('.handoffTabs button').nth(i).click()
        assert p.locator('.handoffGrid button').count()==7
    click('[data-area="17"]')
    click('.deptMore')
    assert "经营管理" in p.locator("#cases").inner_text()
    click('#exitSearch')
    click('#brief')
    assert p.locator('#goal option').count()>=7
    click('#close')
    assert not errors,errors
    print(w,h,'passed')
    p.close()

def check_playback(browser):
    """Exercise real user clicks, including taking control mid-flight."""
    p=browser.new_page(viewport={'width':1473,'height':1021}, reduced_motion='no-preference')
    p.set_default_timeout(7500)
    p.set_default_navigation_timeout(30000)
    errors=[]
    p.on('pageerror',lambda e:errors.append(e.stack))
    p.goto(Path("曼加塔-经营版.html").resolve().as_uri())
    def enter(section):
        p.locator('#'+section).evaluate("el=>el.scrollIntoView({behavior:'instant'})")
    p.wait_for_function('document.readyState==="complete" && document.fonts.status==="loaded"')
    p.click('#pause')
    assert p.evaluate('paused && !timer')
    p.click('#pause')
    assert p.evaluate('!paused && !!timer')
    enter('planning')
    p.locator('.planStrip button').first.hover()
    p.wait_for_function("document.getElementById('planning').dataset.wave!=='0'")
    p.locator('.planStrip button').first.click()
    assert p.locator('#pagePlay.held').get_attribute('aria-controls')=='planning'
    assert p.locator('#planning').get_attribute('data-wave')=='0'
    p.click('#pagePlay')
    assert not p.locator('#planning[data-manual]').count()
    enter('overview')
    for mode,second in [(1,'核对渠道'),(0,'首单计划')]:
        p.locator('.ovSwitch button').nth(mode).click()
        assert p.locator('#overview[data-manual]').count()==1
        p.locator('#pagePlay.held').click()
        p.wait_for_function("s=>document.querySelector('#overview .ovFoot strong').textContent.includes(s)",arg=second)
        assert p.locator('.ovSwitch output').inner_text()=='02 / 12'
        if mode:
            p.locator('.ovNode').nth(2).click()
            assert p.locator('#overview[data-manual]').count()==1
    enter('quality')
    p.locator('.qTrack .transmitting').first.wait_for(state='attached')
    p.click('.qStop[data-stage="5"]')
    p.wait_for_timeout(3400)
    assert p.locator('.qStop[aria-pressed=true]').get_attribute('data-stage')=='5'
    enter('sop')
    p.locator('#quality[data-manual]').wait_for(state='detached')
    enter('quality')
    p.locator('.qStop[data-stage="6"][aria-pressed=true]').wait_for()
    assert p.evaluate('Ops.s.hold')==4
    enter('scene25')
    p.locator('#scene25 [data-node="2"] .station').click()
    p.locator('#scene25 .twigs [data-demo="10"]').first.click()
    p.locator('#toolBack').wait_for()
    assert p.evaluate('wf===2') and p.url.endswith('#examples')
    p.click('#toolBack')
    assert p.locator('#pagePlay.held').get_attribute('aria-controls')=='scene25'
    assert p.locator('#scene25 .selected').get_attribute('data-node')=='2'
    p.click('#pagePlay')
    p.locator('#scene25 .selected[data-node="3"]').wait_for()
    enter('scene21')
    p.click('#scene21 .unit[data-node="4"] .station')
    p.click('#scene21 .receipt [data-demo="stock"]')
    p.locator('#stock [name=budget]').press('Home')
    p.click('#toolBack')
    assert p.locator('#scene21 .unit[data-node="4"] strong').inner_text()=='0 件'
    assert '追单 0 件' in p.locator('#scene21 .receipt').inner_text()
    enter('scene24')
    p.locator('#scene24 [data-area="17"]').click()
    assert '经营管理' in p.locator('.auBar b').inner_text()
    p.locator('#pagePlay').click()
    p.locator('[data-area="0"][aria-pressed="true"]').wait_for(timeout=7500)
    assert not errors,errors
    p.close()
    print('Story switching, manual selection and re-entry passed')

with sync_playwright() as pw:
    b=pw.chromium.launch(channel='chrome')
    for size in [(1473,1021),(390,844),(820,900),(1280,720)]:
        check(b,*size)
    check(b,390,844,"index.html")
    check_playback(b)
    b.close()
