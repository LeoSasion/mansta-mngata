"""Test the guide as a local offline reader, including each real launch."""
from pathlib import Path
import os, sys
from playwright.sync_api import sync_playwright

ROOT=Path(__file__).resolve().parents[1]
ENTRY=Path(os.environ.get('GUIDE_ENTRY',ROOT/'tools'/'全链路实操导览.html')).resolve()
OUT=Path(os.environ['OFFICE_EVIDENCE']) if os.environ.get('OFFICE_EVIDENCE') else None
SCENES={'pattern':'revision:8','creative':'traffic:1','portfolio':'memory','standard':'standards:4','trade':'group','retail':'retail'}

EXTRA={4:('day','erp','.efStream'),8:('fabric','rolls:1','.oorLine'),9:('delay','delay:1:1','.odPlot'),
       10:('signals','signals:1:6:1:7','.osiMatrix'),16:('tryout','tryout:4:1:1','.otxGrid')}

def run(browser,w,open_links):
    failures=[]
    with browser.new_context(offline=True,viewport={'width':w,'height':900 if w>900 else 844},
                 has_touch=w<800,is_mobile=w<800,accept_downloads=False) as ctx:
        ctx.set_default_timeout(25000)
        ctx.set_default_navigation_timeout(60000)
        ctx.on('request',lambda r: failures.append(r.url[:90]) if r.url.startswith(('https:', 'http:')) else None)
        ctx.on('requestfailed',lambda r: failures.append((r.url[:90],r.failure)))
        ctx.on('page',lambda p:p.on('pageerror',lambda e:failures.append(str(e))))
        p=ctx.new_page()
        p.goto(ENTRY.as_uri())
        assert p.locator('#topics button').count()==20
        assert p.evaluate("new Set(routes.flatMap(v=>v[3].map(a=>a[0]))).size===57")
        seen=0
        def image_loaded():
            p.wait_for_function("""()=>{
                const full=document.querySelector('#zoom img')
                return full.complete && full.naturalWidth===(phone?390:1440) &&
                    full.getAttribute('src')===frame(routes[n][3][step][0],phone?390:1440)
            }""")
        for i in range(20):
            if w>850:
                if not i%5:p.locator('#chapters button').nth(i//5).click()
                p.locator('#topics button').nth(i).click()
            else:
                p.locator('#mobile').select_option(str(i))
            p.wait_for_function("i=>n===i && document.querySelector('#enlarge img').naturalWidth===1440",arg=i)
            assert p.evaluate('document.documentElement.scrollWidth<=innerWidth+1')
            assert p.locator('#question').inner_text() and p.locator('#result').inner_text()
            if i==0 and OUT:
                OUT.mkdir(parents=True,exist_ok=True)
                p.evaluate('scrollTo(0,0)')
                p.screenshot(path=str(OUT/f'guide-{w}.png'),animations='disabled',full_page=True)
            count=p.evaluate("routes[n][3].length")
            for j in range(count):
                if j:
                    p.locator('#samples button').nth(j).click()
                    p.wait_for_function("j=>step===j&&document.querySelector('#enlarge img').naturalWidth===1440",arg=j)
                seen+=1
            if i==0 or w in (390,1440):
                p.locator('#enlarge').click()
                p.wait_for_selector('#zoom[open]')
                image_loaded()
                if i==0:
                    assert p.evaluate('phone')==(w<=650)
                for j in range(count):
                    if j:
                        p.keyboard.press('ArrowRight')
                        p.wait_for_function("j=>step===j-1",arg=j)
                        image_loaded()
                    if w==1440 or i==0:
                        p.locator('#mode').click()
                        image_loaded()
                p.keyboard.press('Escape')
                p.wait_for_selector('#zoom[open]',state='hidden')
            assert p.locator('#extra').is_visible()==(i in EXTRA)
            if not open_links:continue
            if i in EXTRA:
                with ctx.expect_page(timeout=24000) as trace:
                    p.locator('#extra').click()
                tracing=trace.value
                try:
                    expected=EXTRA[i]
                    tracing.wait_for_selector('#workroom[open] '+expected[2],timeout=64000)
                    assert tracing.evaluate("[OfficeUI.scenario,OfficeUI.where(),OfficeUI.fresh()]")==[expected[0],expected[1],True]
                    print('Additional',expected[1],'opened',flush=True)
                finally:
                    tracing.close()
            route=p.locator('#open').get_attribute('href').split('#office/')[1].replace('/',':')
            scene=route.split(':')[1] if route.startswith('start:') else 'day'
            with ctx.expect_page(timeout=24000) as launch:
                p.locator('#open').click()
            desk=launch.value
            try:
                desk.wait_for_selector('#workroom[open] .ofCanvas',timeout=64000)
                expected=SCENES.get(scene,route)
                if route=='meeting:1:line':
                    expected='meeting:1'
                    assert desk.locator('.ocInputs [name=lost]').input_value()=='24'
                    assert desk.locator('[data-of="ocPick:1"]').get_attribute('aria-pressed')=='true'
                if route=='meeting:1:backtest':
                    expected='meeting:1'
                    assert desk.locator('form[data-submit-of=ocBacktest]').is_visible()
                if route=='floor:2:cut':
                    expected='floor:2'
                    assert desk.locator('form[data-live=splitLot] [name=limit]').input_value()=='8'
                    assert desk.locator('form[data-live=splitLot] [name=order]').input_value()=='2'
                    assert not desk.locator('form[data-live=splitLot] [name=agree]').is_checked()
                actual=desk.evaluate("()=>[OfficeUI.where(),OfficeUI.scenario,OfficeUI.fresh()]")
                assert actual==[expected,scene,True],(route,expected,actual)
                assert not desk.evaluate("!!OfficeUI.one('.ofMain .ofError')")
                print('Guide',i+1,route,'opened',actual[0],flush=True)
            finally:
                desk.close()
            assert not failures,failures
        p.locator('#forward').focus()
        p.keyboard.press('ArrowRight')
        p.wait_for_function('n===0')
        p.locator('#prev').click()
        p.wait_for_function('n===19')
        assert not failures,failures
        print(w,'20 reader entries,',seen,'steps, keys, zoom and offline checks passed',flush=True)

if __name__=='__main__':
    with sync_playwright() as driver:
        browser=driver.chromium.launch(channel='chrome')
        try:
            for case in (sys.argv[1:] or ['1440:open','1024','768','390','320']):
                width,_,kind=case.partition(':')
                run(browser,int(width),kind=='open')
        finally:
            browser.close()
