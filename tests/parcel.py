"""Offline pick/pack, failed scans, shipping exception and receipt."""
from pathlib import Path
from io import StringIO
import os
import csv
from details import ROOT, visit, download, sync_playwright
from fulfillment import book

OUT=os.getenv('PILOT_SHOTS')
ENTRY=(ROOT/'曼加塔-经营版.html').as_uri()


def drill(browser,w,h):
    p,errors=visit(browser,ENTRY+'#warehouse',w,h)
    def check(name=''):
        assert not errors,errors
        if name and OUT:
            p.mouse.move(0,0)
            p.screenshot(path=Path(OUT)/f'{w}-parcel-{name}.png',animations='disabled')
        wide=p.evaluate("""()=>[...document.querySelectorAll('dialog[open],.parcelDesk,.pkPath,.pkPanel,.pkBody,.pkBins,.pkShelf,.pkLegend,.pkSerials,#pkTask,.pkEvents,.pkBoxes')].filter(el=>el.scrollWidth>el.clientWidth+2).map(el=>[el.className,el.scrollWidth-el.clientWidth])""")
        assert not wide,wide
    def sel(k):return f'[data-pk="{k}"]'
    def btn(k):
        try:p.click(sel(k),timeout=4500)
        except Exception:
            print(k,errors,p.inner_text('dialog[open]')[-450:]);check('failed')
            raise
        check()
    def o():return book(p)['orders'][0]
    def inspect(state,n,locked):
        s=book(p)
        r=s['r'][1]
        assert s['orders'][0]['state']==state and r['on']==n and r['locked']==locked and r['available']==n-locked,(s['orders'][0],r)
    p.wait_for_selector('.pkBins')
    check('stock')
    btn('bin:1');btn('new')
    assert p.input_value('#odForm [name=sku]')=='1'
    p.fill('#odForm [name=n]','6')
    p.click('#odSubmit')
    inspect('reserved',83,6)
    p.click('[data-od=warehouse]')
    assert p.is_disabled(sel('pick'))
    btn('bin:2');btn('scan:1')
    assert '尺码不符' in p.inner_text('#pkMsg')
    btn('bin:1')
    tag=p.get_attribute('#pkInput','placeholder')
    for text,tip in [('YW01-M-333','不属于本单'),(tag,'已匹配'),(tag,'重复')]:
        p.fill('#pkInput',text)
        p.press('#pkInput','Enter')
        assert tip in p.inner_text('#pkMsg')
    btn('scan:4')
    btn('scan:6')
    check('pick')
    btn('undo');btn('fill')
    btn('pick')
    inspect('packed',83,6)
    assert o()['serials']==[1,4,2,3,5,6]
    assert p.is_disabled(sel('ship'))
    p.select_option('#pkBox','1')
    p.check('#pkCheck')
    p.select_option('#pkExpress','1')
    assert p.is_disabled(sel('ship'))
    p.locator('.pkBoxes summary').first.click()
    p.check('#pkCheck')
    assert p.locator('.pkBoxes summary').count()==2
    check('box')
    btn('ship')
    inspect('moving',77,0)
    assert o()['express']==o()['carton']==1
    rows=list(csv.DictReader(StringIO(download(p,sel('sheet'),'.csv'))))
    assert len(rows)==len({r['本单货签'] for r in rows})==6
    assert rows[4]['装箱序号']=='02 / 02'
    with p.expect_download() as ev:btn('label')
    assert ev.value.path().read_bytes()[:8]==b'\x89PNG\r\n\x1a\n'
    btn('transit')
    btn('delay')
    assert o()['delayed'] and p.locator(sel('transit')).count()==0
    check('delay')
    btn('detail')
    assert not p.locator('[data-od="sign"]').count()
    p.reload()
    p.wait_for_selector(sel('locate'))
    assert o()['delayed']
    assert p.evaluate("""()=>{const {events,prefix}=JSON.parse(sessionStorage.getItem('mngata.order.v1:'+location.pathname))
    function denied(log){try{OrderBook.restore(prefix,log);return false}catch{return true}}
    const t=structuredClone(events)
    t.find(e=>e.type==='pick').serials[0]=4
    const v=structuredClone(events)
    v.find(e=>e.type==='ship').count=1
    const rev=OrderBook.restore(prefix,events).orders[0].log.length
    return denied(t)&&denied(v)&&['delay','sign','transit','ship'].every(type=>denied([...events,{type,id:1,rev}]))}""")
    btn('locate')
    btn('transit')
    btn('transit')
    check('transit')
    btn('sign')
    inspect('delivered',77,0)
    btn('detail')
    p.click('[data-od="complete"]')
    inspect('statement',77,0)
    assert not errors
    p.close()
    print(w,'OK six labels, rejects, two cartons, one shipment, tracking delay, replay, receipt, stock')


if __name__=='__main__':
    with sync_playwright() as pw:
        browser=pw.chromium.launch(channel='chrome')
        for size in [(1440,900),(375,812),(320,690)]:
            drill(browser,*size)
        browser.close()
