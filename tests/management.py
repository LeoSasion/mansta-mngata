"""Offline smoke tests for the YW-01 journey, run from the project directory."""
from base64 import b64decode
from pathlib import Path
from playwright.sync_api import sync_playwright

def check(browser,w,h,entry="曼加塔-经营版.html"):
    p=browser.new_page(viewport={'width':w,'height':h}, reduced_motion='reduce')
    p.set_default_timeout(5500)
    p.set_default_navigation_timeout(30000)
    errors=[]
    p.on("pageerror",lambda e:errors.append(e.stack))
    if entry!="prototype.html":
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
    assert '投放余额' not in p.locator('#scene26').text_content()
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
    # In a capped browser the carousel may have advanced during the checks.
    click('#pause')
    if p.locator('#intro').is_hidden():
        click('#rail button.on')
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
    # The cockpit is offscreen and may not be painted yet. Check the underlying
    # text now, then compare it to the rendered text when we actually visit it.
    count=p.locator('#execCount')
    assert count.text_content()=='待处理 3 / 5'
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
    assert p.locator('#sop[data-manual]').count() and p.locator('#sTitle').inner_text()=='样衣细节核对'
    for i,detail in enumerate(['knots','embroidery','collar']):
        p.locator('#pins button').nth(i).click()
        assert p.locator('#sop .coatLight').get_attribute('data-detail')==detail
        assert p.locator('#sop .stitch').first.is_visible()
    click('#handoff')
    assert p.locator('#bench[data-manual]').count()
    click('#generate')
    click('#previews button')
    check_state("!!batch.photo && !batch.discountOK")
    assert p.locator('#samplePhoto canvas').count()==1
    click('#advance')
    p.locator('#prices input').nth(1).fill('90')
    click('#prices button')
    p.locator('#seek').press('End')
    check_state('Ops.s.discount===90 && Ops.margin()===141')
    activity=p.locator('#execLinks [data-topic="profit"]')
    assert '待审批' in activity.text_content() and not activity.evaluate("a=>a.classList.contains('settled')")
    pending=count.text_content()
    click('#reviewRoute')
    click('#jobOK')
    assert '价格已批' in activity.text_content() and 'settled' in activity.get_attribute('class')
    assert count.text_content() and count.text_content()!=pending
    assert '价格已批' in p.locator('#quote').text_content()
    assert '价格已批' in p.locator('.txCheck').text_content()
    click('#advance')
    click('#jobOK')
    check_state('batch.listed')
    click('#advance')
    # The signed return needs an approved and verified refund before handover.
    for _ in range(3):click('#handoff')
    check_state('proc===2 && step===2 && !checks[2][2] && !batch.feedback')
    click('#refundNext')
    click('#refundNext')
    check_state('RefundLab.data.phase===1 && !checks[2][2]')
    click('#refundNext')
    click('#close')
    click('#handoff')
    click('#handoff')
    click('#advance')
    click('#jobOK')
    check_state('batch.feedback')
    click('#trace [data-lot="03"]')
    click('#trace .qConfirm button')
    click('#trace .qConfirm button')
    check_state('Ops.s.fixed')
    p.locator('#profit [name=discount]').press('Home')
    check_state('Ops.s.discount===0 && !batch.discountOK && !batch.listed && values[1]===0')
    assert '待审批' in activity.text_content() and not activity.evaluate("a=>a.classList.contains('settled')")
    # Scroll to the status itself before checking what an operator can see.
    count.scroll_into_view_if_needed()
    p.locator('#cockpit.inShot').wait_for()
    assert count.inner_text()==count.text_content() and '待处理' in count.inner_text()
    assert '待审批' in activity.inner_text()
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
    p.select_option('#stage',label='研发打版')
    p.fill('#need','确认盘扣间距')
    p.select_option('#goal',label='缩短交付时间')
    p.keyboard.press('Escape')
    click('#brief')
    assert [p.input_value(k) for k in ['#stage','#need','#goal']]==['研发打版','确认盘扣间距','缩短交付时间']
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
        assert not p.locator('#overview[data-manual]').count()
        assert p.locator('#pagePlay').get_attribute('title')=='暂停演示 · 经营全景'
        p.wait_for_function("s=>document.querySelector('#overview .ovFoot strong').textContent.includes(s)",arg=second)
        assert p.locator('.ovSwitch output').inner_text()=='02 / 12'
        if mode:
            p.locator('.ovNode').nth(2).click()
            assert p.locator('#overview[data-manual]').count()==1
    enter('handoffs')
    p.locator('.handoffTabs button').nth(2).click()
    p.wait_for_function("document.querySelector('.hopEnd strong').innerText.includes('02 / 07')")
    p.locator('.hopCell button').nth(3).click()
    assert p.locator('#handoffs[data-manual]').count()
    p.locator('.handoffTabs button').first.press('Enter')
    p.wait_for_function("document.querySelector('.hopEnd strong').innerText.includes('02 / 07')")
    assert not p.locator('#handoffs[data-manual]').count()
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
    enter('bench')
    p.click('#lock')
    bar=p.locator('#shift').bounding_box()
    p.mouse.move(bar['x']+bar['width']*.5,bar['y']+bar['height']*.5)
    p.mouse.down()
    p.mouse.move(bar['x']+bar['width']*.8,bar['y']+bar['height']*.5,steps=10)
    p.mouse.up()
    assert p.evaluate('settings.shift>65')
    p.click('#undo')
    assert p.evaluate('settings.shift===50 && !settings.lock')
    enter('examples')
    p.click('#pagePlay[aria-controls=examples]:not(.held)')
    p.select_option('#workflow',index=3)
    p.wait_for_function('wf===3 && playing && progress>0 && progress<1')
    enter('scene25')
    p.locator('#scene25 [data-node="2"] .station').click()
    p.locator('#scene25 .twigs [data-demo="10"]').first.click()
    p.locator('#toolBack').wait_for()
    assert p.evaluate('wf===2') and p.url.endswith('#examples')
    p.click('#toolBack')
    p.locator('#pagePlay.held[aria-controls=scene25]').wait_for()
    assert p.locator('#scene25[data-manual] .selected').get_attribute('data-node')=='2'
    p.click('#pagePlay')
    p.locator('#scene25 .selected[data-node="3"]').wait_for()
    # Click the visible part of a diagram while the preceding chapter
    # still owns the reading controls. Pointer coordinates avoid auto-scroll.
    enter('scene25')
    p.locator('#scene25 [data-node="2"] .station').click()
    p.evaluate("scrollBy({top:-509,behavior:'instant'})")
    p.wait_for_function("Journey.current().id==='examples'")
    link=p.locator('#scene25 .twigs [data-demo="10"]').first
    rect=link.bounding_box()
    p.mouse.click(rect['x']+rect['width']/2,rect['y']+rect['height']/2)
    p.click('#toolBack')
    p.locator('#pagePlay.held[aria-controls=scene25]').wait_for()
    assert p.locator('#scene25[data-manual] .selected').get_attribute('data-node')=='2'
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

def check_workstations(browser):
    """Take over the automatic preview, then follow an activity into review and back."""
    p=browser.new_page(viewport={'width':390,'height':844},has_touch=True,is_mobile=True)
    p.set_default_timeout(10000)
    errors=[]
    p.on('pageerror',lambda e:errors.append(e.stack))
    p.goto(Path("曼加塔-经营版.html").resolve().as_uri(),timeout=30000)
    def enter(section):
        p.locator('#'+section).evaluate("el=>el.scrollIntoView({behavior:'instant'})")
        p.wait_for_function("id=>Journey.current().id===id",arg=section)
    enter('swim')
    p.tap('#advance')
    p.locator('#sop.inShot[data-manual]').wait_for()
    # Longer than one normal sample inspection, with no user input.
    p.wait_for_timeout(8700)
    assert p.evaluate('step===2 && !checks[0][2] && !selectedParts.size')
    p.tap('#toolBack')
    assert p.url.endswith('#swim')
    enter('bench')
    p.wait_for_function("previewScene===1 && !document.querySelector('.previousShot')")
    p.tap('#pagePlay')
    assert p.evaluate("settings.scene===1 && previewScene===null")
    p.tap('#undo')
    assert p.evaluate("settings.scene===0")
    p.tap('#redo')
    assert p.evaluate("settings.scene===1")
    assert p.locator('#film button').all_text_contents()==['正面','侧面','背面']
    assert p.locator('#review label').all_text_contents()==['盘扣','刺绣','领型']
    bar=p.locator('#wipe').bounding_box()
    p.mouse.move(bar['x']+28,bar['y']+bar['height']/2)
    p.mouse.down()
    p.mouse.move(bar['x']+bar['width']*.47,bar['y']+bar['height']/2,steps=6)
    p.wait_for_function("getComputedStyle(document.querySelector('#view')).opacity==='1' && wipe.value>40")
    p.mouse.up()
    p.wait_for_function("getComputedStyle(document.querySelector('#view')).opacity==='0' && wipe.value==='0'")
    p.locator('#wipe').press('Home')
    assert p.evaluate("parseFloat(getComputedStyle(photoSpace).getPropertyValue('--cut'))===0")
    def crop_from_recipe(index=0):
        return p.locator('#previews canvas').nth(index).evaluate("""c=>{
            const full=document.createElement('canvas')
            draw(full,c.recipe,false,true)
            const result=full.toDataURL('image/jpeg',.94).split(',')[1]
            full.width=full.height=0
            return result
        }""")

    for i,width in enumerate([1440,1080,810]):
        p.locator('#ratios button').nth(i).tap()
        assert p.evaluate("""w=>{
            const frame=document.querySelector('#view').getBoundingClientRect()
            return Math.abs(frame.width/frame.height-w/1440)<.001 &&
              ['#raw','#finish'].every(q=>{
                const c=document.querySelector(q),r=c.getBoundingClientRect()
                return r.width===photoSpace.getBoundingClientRect().width &&
                  Math.abs(c.width/c.height-r.width/r.height)<.003 &&
                  Math.abs(r.left+r.width/2-frame.left-frame.width/2)<1
              })
        }""",width)
        p.tap('#generate')
        assert p.locator('#previews canvas').count()==4
        assert p.evaluate("""w=>[...document.querySelectorAll('#previews canvas')].every(c=>
          c.height>=320 && c.height<1440 && c.width*1440===w*c.height &&
          c.getContext('2d').getImageData(c.width/2,c.height/2,1,1).data[3]===255)""",width)
        if i==2:
            data=crop_from_recipe()
        p.tap('#close')
    with p.expect_download() as output:
        p.tap('#export')
    assert output.value.path().read_bytes()==b64decode(data)

    # The full-width preview and the exported crop must show the same room.
    for look in [1,2]:
        p.locator('#film button').nth(look).tap()
        for scene in [1,2]:
            p.locator('#locations button').nth(scene).tap()
            assert p.evaluate('settings.look')==look
        assert p.evaluate("""look=>{
            const canvas=document.createElement('canvas')
            const ctx=canvas.getContext('2d',{willReadFrequently:true})
            const sample=(ratio,scene,product)=>{
                draw(canvas,{...settings,ratio,scene},false,product)
                const {width:w,height:h}=canvas
                const pixel=x=>ctx.getImageData(x,h*.3,1,1).data
                return [pixel(w/2-h*aspect(ratio)*.4)[0],pixel(1)[3],pixel(w-2)[3]]
            }
            return [0,1,2].every(ratio=>{
                const warm=sample(ratio,1,false),dark=sample(ratio,2,false)
                const exported=sample(ratio,2,true)
                return warm[0]-dark[0]>40 && dark[1]===255 && dark[2]===255 &&
                    Math.abs(exported[0]-dark[0])<12
            })
        }""",look),look
        p.tap('#generate')
        candidate=crop_from_recipe()
        p.tap('#close')
        with p.expect_download() as exported:
            p.tap('#export')
        assert exported.value.path().read_bytes()==b64decode(candidate)
    p.locator('#film button').nth(2).tap()
    assert p.evaluate("settings.scene===2 && settings.look===2 && settings.zoom===100")
    # Choosing a different crop must transfer a full-size copy even after
    # the dialog has released the four smaller previews.
    p.tap('#generate')
    expected=crop_from_recipe(2)
    chosen=p.locator('#previews canvas').nth(2).evaluate("c=>c.recipe")
    p.locator('#previews button').nth(2).tap()
    p.locator('#previews').wait_for(state='detached')
    assert p.evaluate("batch.photo.width===810 && batch.photo.height===1440")
    assert p.evaluate("batch.photo.recipe")==chosen
    assert p.evaluate("batch.photo.toDataURL('image/jpeg',.94).split(',')[1]")==expected
    enter('cockpit')
    p.tap('#execLinks [data-topic=profit]')
    p.locator('#profit [name=discount]').fill('90')
    p.tap('#profit [data-demo="10"]')
    p.tap('#toolBack')
    assert p.url.endswith('#profit')
    p.tap('#toolBack')
    assert p.url.endswith('#cockpit')
    p.wait_for_function("document.querySelector('.execDial b').textContent==='¥30,030'")
    assert p.inner_text('#execImpact')=='本次试算 +¥4,200'
    assert '5 / 5' in p.inner_text('#execCount')
    assert '待审批' in p.inner_text('#execLinks [data-topic=profit]')
    p.tap('#execLinks [data-topic=profit]')
    assert p.url.endswith('#examples') and p.evaluate('wf===2 && !batch.discountOK')
    p.tap('#reviewRoute')
    assert '等待上游交接' in p.inner_text('#content')
    p.tap('#jobOK')
    p.locator('#sop.inShot[data-manual]').wait_for()
    p.tap('#toolBack')
    assert p.url.endswith('#cockpit') and not p.evaluate('batch.discountOK')
    assert not errors,errors
    p.close()
    print('Touch, task holds, crop, export and review return passed')

with sync_playwright() as pw:
    b=pw.chromium.launch(channel='chrome')
    for size in [(1473,1021),(390,844),(820,900),(1280,720)]:
        check(b,*size)
    check(b,390,844,"prototype.html")
    check_playback(b)
    check_workstations(b)
    b.close()
