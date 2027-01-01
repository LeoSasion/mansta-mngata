"""Operate the two kinds of pending work together, without combining their ledgers."""
from pathlib import Path
from io import StringIO
import os
import csv
from details import ROOT, sync_playwright, visit, download


def check(browser,w,h):
    p,errors=visit(browser,(ROOT/'曼加塔-经营版.html').as_uri()+'#station/load',w,h)
    def action(key):
        p.locator(f'#workSuite [data-ws="{key}"]').last.click()
        assert not errors,errors
    def select(key):
        p.locator(f'.rnInbox [data-pilot="{key}"]').click()
        assert not errors,errors
    def snap(name):
        assert not errors,errors
        bad=p.evaluate("""()=>[...document.querySelectorAll('#workSuite,.wsPageTop,.wsFilters,.rnInbox,.rnLanes,.rnJobs,.rnJobs button,.rnScopes,.rnOrigins,.odFooter')].filter(x=>x.offsetWidth&&x.scrollWidth>x.clientWidth+3).map(x=>[x.className,x.scrollWidth,x.clientWidth])""")
        assert not bad,bad[:3]
        if name=='both' and w<=800:
            visible=p.evaluate('''()=>{
             const box=document.querySelector('.rnInbox').closest('dialog')
             const foot=box.querySelector('.odFooter').getBoundingClientRect()
             const csv=box.querySelector('[data-pilot=csv]').getBoundingClientRect()
             const touch=document.elementFromPoint(csv.x+csv.width/2,csv.y+csv.height/2)
             return [box.scrollHeight-box.clientHeight,foot.bottom<=box.getBoundingClientRect().bottom+1,touch?.dataset.pilot]
            }''')
            assert visible[0]<5 and visible[1:] == [True,'csv'],visible
        if folder:=os.getenv('PILOT_SHOTS'):
            p.mouse.move(0,0)
            p.screenshot(path=Path(folder)/f'{w}-joint-{name}.png',animations='disabled')
    def work(text):
        p.locator('.rnJobs button:visible').filter(has_text=text).first.click()
    action('kit-demo')
    with p.expect_event('load',timeout=40000):
        action('resume')
    p.wait_for_selector('#workSuite[open] .wsTable')
    snap('incoming')
    action('run-queue')
    assert p.locator('.rnJobs [data-source=mx]').count()==10
    assert p.locator('.rnJobs [data-source=run]').count()>=1
    snap('both')
    p.click('[data-pilot="risk"]')
    assert not p.locator('.rnJobs button:not(.risk):visible').count()
    select('from:mx')
    assert p.locator('.rnJobs button:visible').count()==10
    select('lane:2')
    assert p.locator('.rnJobs button:visible').count()>=4
    assert not p.locator('.rnJobs button:not([data-lane="2"]):visible').count()
    field='.rnScopes input'
    p.fill(field,'zzz nothing')
    assert p.locator('[data-pilot=csv]').is_disabled()
    select('clear')
    p.fill(field,'mx-0005')
    assert p.locator('.rnJobs button:visible').count()==1
    data=list(csv.reader(StringIO(download(p,'.rnInbox [data-pilot=csv]','.csv'))))
    assert len(data)==2 and 'MX-0005' in data[1][2] and '协作' in data[1][-1]
    snap('filtered')
    work('MX-0005')
    action('take-owner:5')
    action('confirm-assign')
    action('second')
    action('close')
    p.wait_for_selector('.rnJobs button:visible:has-text("待执行"):has-text("MX-0005")')
    assert p.input_value(field)=='mx-0005'
    work('MX-0005')
    action('preflight')
    action('run')
    action('dismiss')
    action('close')
    p.wait_for_selector('.rnMiss:visible')
    select('clear')
    assert p.locator('.rnJobs [data-source=mx]').count()==9
    assert p.evaluate('CashDesk.summary().net===0')
    select('from:run')
    assert not p.locator('.rnJobs [data-source=mx]:visible').count()
    work('SIM-0001')
    p.click('[data-submit=confirm]')
    assert p.evaluate('CashDesk.summary().net===59250')
    assert p.evaluate('StationDesk.pendingJobs().length===9')
    p.reload()
    p.wait_for_function('window.opsReady&&Ops.run?.started()')
    p.evaluate('RunDesk.hub()')
    p.click('.rnHub [data-pilot=queue]')
    assert p.locator('.rnJobs [data-source=mx]').count()==9
    assert p.evaluate('CashDesk.summary().net===59250')
    snap('after')
    p.close()
    p,errors=visit(browser,(ROOT/'曼加塔-经营版.html').as_uri()+'#station/01-01/A',w,h)
    def rail():
        if w<1000:action('rail')
    p.fill('[data-wfield=n]','182')
    rail()
    p.fill('#wsSearch','01-01 可售量')
    assert '超出可售量' in p.inner_text('[data-ws="issue:01-01"]')
    action('issue:01-01')
    assert p.input_value('[data-wfield=n]')=='250'
    action('fix')
    p.fill('[data-wfield=n]','226')
    p.fill('#wsMemo','补正报名量')
    p.reload()
    rail()
    action('scope:draft')
    assert p.locator('.wsRailList [data-ws^="draft:"]').count()==2
    p.locator('.wsRailList button').filter(has_text='MX-0001').click()
    assert p.input_value('[data-wfield=n]')=='226' and p.input_value('#wsMemo')=='补正报名量'
    rail()
    p.locator('.wsRailList button').filter(has_text='样本 A').click()
    assert p.input_value('[data-wfield=n]')=='182'
    assert not errors,errors
    p.close()
    print('OK',w,'mixed queue, live refresh, source, lane, risk, search, CSV, receipt, split drafts and reload',flush=True)


if __name__=='__main__':
    with sync_playwright() as pw:
        b=pw.chromium.launch(channel='chrome')
        for width,height in ((1440,900),(375,812),(320,700)):
            check(b,width,height)
        b.close()
