"""Public chapter transitions and small-screen navigation on synthetic content."""
from playwright.sync_api import sync_playwright
from visitor import open_entry, clean, active, ORIGIN


def motion(browser):
    p,errors,seen = open_entry(browser,1440,'web',motion=True,clock=True)
    jump=p.clock.fast_forward
    def display(target):
        p.locator(target).evaluate("node=>node.scrollIntoView({behavior:'instant',block:'center'})")
        p.wait_for_selector(target+'.inShot')

    # Click holds one scene, another click resumes it. Offscreen panels are idle.
    p.wait_for_selector('#home.rolling')
    jump(10600)
    assert '打版' in active(p,'#rail button')
    p.locator('#rail button').nth(3).click()
    jump(9000)
    assert '上新' in active(p,'#rail button')
    p.locator('#rail button').nth(3).click()
    jump(8400)
    assert '追单' in active(p,'#rail button')
    display('#patternFlow')
    p.wait_for_function("document.querySelector('#home .threadLight').width===0")
    for target,selector in [('#patternFlow','#patternFlow button'),('#schedule','#options button'),
                            ('#studio','#lens button'),('#stock','#promises button'),
                            ('#signals','#issues button'),('#proof','#proof button')]:
        display(target)
        p.wait_for_selector(target+'.rolling')
        before=active(p,selector)
        jump(7600)
        assert before!=active(p,selector),(target,before)
    assert '追单' in active(p,'#rail button')
    display('#home')
    p.wait_for_selector('#home.rolling')
    jump(8500)
    assert '全景' in active(p,'#rail button')
    display('#studio')
    p.click('#makePhoto')
    p.wait_for_function("""()=>getComputedStyle(document.querySelector('#photo')).opacity==='1' &&
                  !document.querySelector('.rolling')""")
    held=active(p,'#lens button')
    jump(8800)
    assert active(p,'#lens button')==held
    p.keyboard.press('Escape')
    p.wait_for_selector('#studio.rolling')
    jump(6900)
    assert active(p,'#lens button')!=held

    # Trace the live hand-off to its real destination, including both
    # entrances to the finance review and the final feedback loop.
    display('#diagram')
    p.select_option('#mapPicker','11')
    p.wait_for_selector('#diagram.rolling')
    selected=lambda:p.locator('.station[aria-pressed=true] .stationName').inner_text()
    assert selected()=='趋势洞察'
    jump(2420)
    p.wait_for_selector('.signal[d]',state='attached')
    assert p.evaluate("""() => {
      const beam=document.querySelector('.signal')
      const edge=document.querySelector('.trace[data-from="0"][data-to="1"]')
      return edge.getAttribute('d')===beam.getAttribute('d') &&
        getComputedStyle(edge).strokeWidth===getComputedStyle(beam).strokeWidth
    }""")
    assert selected()=='趋势洞察'
    jump(1500)
    assert selected()=='款式企划'
    for title in ['打版归档','规格核定','样衣核对','主图制作','图文交付','活动配置','价格复核',
                  '调整优惠','活动配置','价格复核','批准价格','店铺上架','售后工单','评价分析','改款建议','趋势洞察']:
        jump(4700)
        assert selected()==title,(title,selected())
        assert p.locator('#diagram [aria-pressed=true]').count()==1
        assert p.locator('.signal').count()<=3
    p.locator('.station').nth(7).click()
    jump(6000)
    assert selected()=='排产交接'
    display('#schedule')
    display('#diagram')
    jump(6000)
    assert selected()=='排产交接'
    p.locator('.station').nth(7).click()
    jump(5000)
    assert selected()=='主图制作'
    for diagram in [10,24,12,22,20,25,18]:
        p.select_option('#mapPicker',str(diagram))
        first=selected()
        jump(5400)
        assert first!=selected(),diagram
    p.emulate_media(reduced_motion='reduce')
    p.wait_for_function("!document.querySelector('.rolling')")
    held=selected()
    jump(6000)
    assert held==selected()
    p.emulate_media(reduced_motion='no-preference')
    p.wait_for_selector('#diagram.rolling')
    jump(5400)
    assert held!=selected()
    clean(p,errors,seen)
    print('Motion, visibility, resume, menu, modal opacity, header, parallel handoffs and reduced motion OK.')


def keyboard(browser):
    p,errors,seen=open_entry(browser,390,'web')
    # Tapping the shaded area over a real button should only dismiss the menu.
    button = p.locator('#rail button').nth(2)
    rect = button.bounding_box()
    p.locator('.menu').click()
    assert p.evaluate("document.querySelector('main').inert && document.querySelector('footer').inert")
    p.touchscreen.tap(rect['x']+rect['width']/2, rect['y']+rect['height']/2)
    p.wait_for_selector('#mainNav',state='hidden')
    assert p.locator('#rail button').first.get_attribute('aria-pressed')=='true'
    assert not p.evaluate("document.querySelector('main').inert || document.querySelector('footer').inert")
    p.locator('.menu').focus()
    p.keyboard.press('Enter')
    assert p.evaluate("document.activeElement===document.querySelector('#mainNav a')")
    p.keyboard.press('Escape')
    assert p.evaluate("document.activeElement===document.querySelector('.menu')")
    p.keyboard.press('Enter')
    p.keyboard.press('Tab')
    p.keyboard.press('Enter')
    p.wait_for_function("location.hash==='#schedule'")
    assert not p.locator('#mainNav').is_visible()
    p.evaluate("location.hash='swim'")
    p.wait_for_function("location.hash==='#scene11'")
    p.locator('#laneAction').click()
    assert p.evaluate("""() => {
      const node=document.querySelector('.station[aria-pressed=true]').getBoundingClientRect()
      const left=document.querySelector('.laneTeam').getBoundingClientRect().right
      return node.left>=left-1 && node.right<=innerWidth+1
    }""")
    p.evaluate("location.hash='tasks'")
    p.wait_for_function("document.querySelector('#mapPicker').value==='24'")
    # Deep links must land below the fixed header on a cold page as well.
    for key,chapter in [('signals','signals'),('scene11','maps'),('case/19','cases')]:
        # Use a new document to avoid a reload restoring the previous scroll offset.
        p.goto(ORIGIN+"?visit="+chapter+"#"+key)
        p.wait_for_function("""chapter=>{
          const expected=document.getElementById(chapter), mast=document.querySelector('.mast')
          return expected && expected.classList.contains('inShot') &&
            Math.abs(expected.getBoundingClientRect().top - mast.getBoundingClientRect().height)<3
        }""",arg=chapter)
        if key=='case/19':
            assert '团体订货' in p.locator('#caseQuestion').inner_text()
        if key=='scene11':
            assert p.locator('#mapPicker').input_value()=='11'
    clean(p,errors,seen)
    print('Keyboard menu, legacy bookmarks and mobile handoff positioning OK.')


if __name__=='__main__':
    with sync_playwright() as pw:
        b=pw.chromium.launch(channel='chrome')
        try:
            keyboard(b)
            motion(b)
        finally:
            b.close()
