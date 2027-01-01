"""Enter each checkpoint from a fresh tab. Use the same UI for the next move."""
import os
from pathlib import Path
from details import ROOT, download, sync_playwright, visit

ENTRY=(ROOT/'曼加塔-经营版.html').as_uri()


def snap(p,name):
    d=p.locator('dialog[open]')
    assert d.evaluate("d=>d.scrollWidth<=d.clientWidth+1 && document.documentElement.scrollWidth<=innerWidth+1"), name
    if folder:=os.getenv('PILOT_SHOTS'):
        p.mouse.move(1,2)
        d.screenshot(path=Path(folder)/f'{p.viewport_size["width"]}-{name}.png',animations='disabled')


def scene(browser,code,w,h):
    p,errors=visit(browser,ENTRY+('#prototype' if code=='short' else '#prototype/'+code),w,h)
    p.set_default_timeout(5200)
    if code=='short':
        p.click('[data-pilot=scenes]')
        p.click('[data-pilot="case:refund"]')
        assert '¥838' in p.inner_text('.rnFeature')
        p.click('[data-pilot="case:short"]')
        snap(p,'pick')
    p.wait_for_selector(f'.rnFeature[data-scene="{code}"]')
    try:
        # replaceState changes the hash before the reload. Wait for the new document,
        # not the earlier same-document navigation notification.
        with p.expect_event('load',timeout=25000):
            p.click('[data-pilot=begin]')
        p.wait_for_function("window.opsReady && Ops.run?.started()")
        p.wait_for_selector('dialog[open]')
        assert p.evaluate("location.hash==='#prototype'")
        assert not errors,errors
        snap(p,'start-'+code)
        return p,errors
    except Exception:
        print('Checkpoint',code,errors,p.evaluate("document.querySelector('dialog[open]')?.innerText.slice(-420)"))
        raise


def play(browser,w,h):
    for code in ['short','stop','proof','count','refund','gap','bank','review']:
        p,errors=scene(browser,code,w,h)
        click=p.click
        def inbox(p=p, click=click):
            if p.locator('dialog[open]').count():
                click('#close')
            click('#runDoor');click('[data-pilot=queue]')
            p.wait_for_selector('.rnJobs')
        def job(name, p=p):
            p.locator('.rnJobs button:visible').filter(has_text=name).first.click()
        try:
            if code=='short':
                assert not p.evaluate('SupplyDesk.snapshot().issued')
                click('[data-po=receive]');click('[data-po=issue]')
                assert p.evaluate('SupplyDesk.snapshot().issued')
                click('#close');click('#runDoor');click('[data-pilot=scenes]')
                p.click('[data-pilot="case:stop"]')
                assert not p.locator('[data-pilot=begin]').count()
                with p.expect_popup(timeout=18000) as opened:
                    click('.rnFeature a')
                other=opened.value
                other.wait_for_selector('.rnFeature[data-scene=stop] [data-pilot=begin]')
                assert other.evaluate('!Ops.run.started()')
                other.close()
                assert p.evaluate('SupplyDesk.snapshot().issued')
            elif code=='stop':
                p.check('[name=neck]');p.check('[name=knot]')
                click('[data-submit=adjust]');click('[data-submit=gauge]')
                assert p.locator('[data-submit=sew]').count()
                click('[data-pilot=partial]');click('[data-submit=sew]')
                inbox()
                assert p.locator('.rnJobs button[data-lane="1"]:visible').count()==3
                snap(p,'queue')
                click('[data-pilot=risk]')
                assert p.locator('.rnJobs button:visible').count()==1
                rows=download(p,'[data-pilot=csv]','.csv')
                assert 'B02' in rows and 'B03' not in rows and 'B04' not in rows
                click('[data-pilot="lane:1"]')
                job('B04')
                assert '外协厂' in p.inner_text('#odForm')
                click('[data-submit=sew]')
                p.reload(timeout=35000)
                p.wait_for_selector('.rnHub')
                click('[data-pilot=queue]')
                assert 'B04' not in p.inner_text('.rnJobs')
                job('B02')
                assert '隔离 2 件' in p.inner_text('#odForm')
                p.fill('[name=n]','2');click('[data-submit=fix]')
                assert '已报 36 件' in p.inner_text('#odForm')
            elif code=='proof':
                p.check('[name=confirm]');click('[data-submit=request]')
                assert '补交' in p.inner_text('#odError')
                p.check('[name=proof]');click('[data-submit=request]');click('[data-submit=accepted]')
                assert p.evaluate('Ops.run.canSell()')
            elif code=='count':
                assert p.evaluate('OrderDesk.summary().available')==153
                click('[data-od=actualCount]');click('#odSubmit')
                p.check('[name=ack]');click('#odSubmit')
                assert p.evaluate('OrderDesk.summary().available')==236
            elif code=='refund':
                click('[data-od=found]')
                assert '838' in p.inner_text('dialog[open]')
                click('#odSubmit')
                assert p.evaluate('OrderDesk.snapshot().damaged')==1
                inbox()
                snap(p,'returns')
                assert p.locator('.rnJobs button:visible').count()>=5
                job('退件仓')
                assert p.locator('[name=repair]').count()==1
                inbox()
                job('RV-')
                assert '盘扣' in p.inner_text('dialog[open]')
            elif code=='gap':
                assert '差' in p.inner_text('#odForm')
                p.fill('[name=deposit]','1185');click('#odSubmit')
                assert p.evaluate('OrderDesk.snapshot().done===1')
            elif code=='bank':
                assert p.evaluate('CashDesk.summary().net===0')
                inbox()
                job('SIM-0001')
                click('[data-submit=confirm]')
                assert p.evaluate('CashDesk.summary().net===59250')
            elif code=='review':
                assert p.evaluate('CashDesk.summary().net===-721500&&OrderDesk.summary().contribution===54000')
                assert p.locator('[data-submit=sign]').count()
            assert not errors,errors
            print(w,code,'checkpoint and next action OK')
        except Exception:
            print(code,errors,p.evaluate("document.querySelector('dialog[open]')?.innerText.slice(0,620)"))
            raise
        finally:
            p.close()


if __name__=='__main__':
    with sync_playwright() as pw:
        browser=pw.chromium.launch(channel='chrome')
        try:
            for width,height in ((1440,960),(375,812)):
                play(browser,width,height)
        finally:
            browser.close()
