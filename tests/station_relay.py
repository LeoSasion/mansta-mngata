"""Exercise all platform rehearsal forms without contacting a platform."""
import csv
from io import StringIO
import json
import os
from pathlib import Path
from details import ROOT, visit, download, sync_playwright

ENTRY=(ROOT/'曼加塔-经营版.html').as_uri()+'#station/relay'
OUT=os.getenv('PILOT_SHOTS')


def drill(b,w,h):
    p,errors=visit(b,ENTRY,w,h)
    def sel(k):return f'.wsSheet[open] [data-ws="{k}"]'
    def btn(k):
        try:
            p.locator(f'#workSuite [data-ws="{k}"]').last.click(timeout=5000)
        except Exception:
            print(errors[:1],k,p.inner_text('#workSuite')[-380:]);snap('failure')
            raise
    def snap(name):
        assert not errors,errors
        out=p.evaluate("""()=>[...document.querySelectorAll('.wsShell,.wsScroll,.wsSheet[open],.wsSheetBody,.wrPanel,.wrList,.wrTools,.wrGrid,.wrField,.wrMap,.wrLog')].filter(el=>el.scrollWidth>el.clientWidth+3).map(el=>[el.className,el.scrollWidth,el.clientWidth])""")
        if OUT:
            p.mouse.move(0,0)
            p.screenshot(path=Path(OUT)/f'{w}-relay-{name}.png',animations='disabled')
        assert not out,out
    p.wait_for_selector('.wrGrid button')
    assert p.locator('.wrGrid button').count()==27
    btn('sample:1')
    assert p.locator('.wrGrid .wsWarn').count()==27
    rows=list(csv.DictReader(StringIO(download(p,sel('results'),'.csv'))))
    assert len(rows)==54
    assert p.evaluate("""()=>[...StationRules.external].every(id=>{
     return [0,1].every(b=>{
      const {t,w,result}=StationRelay.fixture(id,b),v=StationRelay.wire(t,w.x,'SIM-'+id)
      if(!!result.issue!==!!b||JSON.stringify(w.x)!==JSON.stringify(StationRelay.fromBody(t,v,v)))return false
      const invalid=structuredClone(v)
      delete invalid.fields[Object.keys(invalid.fields)[0]]
      try{StationRelay.fromBody(t,v,invalid);return false}catch{return true}
     })
    })""")
    p.fill('.wrList input','OMS')
    assert p.locator('.wrGrid button').count()<27
    p.fill('.wrList input','')
    snap('list')
    btn('row:11-05')
    btn('drop')
    assert p.is_disabled(sel('take'))
    p.fill('.wrField input[data-mapped=need]','600')
    btn('verify')
    assert '回读一致' in p.inner_text('.wrTip') and '合格实收' in p.inner_text('.wrTip')
    btn('mode:body')
    p.fill('.wrBody textarea','{}')
    btn('read')
    assert '当前' in p.inner_text('.wrTip')
    btn('load')
    m=json.loads(p.input_value('.wrBody textarea'))
    m['fields']['11_05.received']=511
    p.fill('.wrBody textarea',json.dumps(m))
    btn('read')
    assert p.locator('.wrField.failed').count()==1
    snap('mismatch')
    btn('catalog')
    btn('sample:0')
    btn('row:01-02')
    p.wait_for_selector(sel('take')+':enabled')
    snap('form')
    btn('take')
    btn('submit')
    btn('approve')
    btn('preflight')
    btn('relay-view')
    btn('mode:body')
    m=json.loads(download(p,sel('json'),'.json'))
    assert m['simulation'] and m['reference']=='MX-0001-R1'
    btn('mode:form')
    btn('restart')
    p.wait_for_selector(sel('take')+':enabled')
    btn('take')
    p.locator('.wsSheet[open] [data-choice=reply]').select_option('2')
    btn('run')
    btn('relay-view')
    assert '待回查' in p.inner_text('.wrLog')
    btn('dismiss')
    btn('query')
    p.fill('#wsMemo','根据失败回执再核对券额')
    btn('retry')
    btn('approve')
    btn('preflight')
    btn('run')
    btn('relay-view')
    assert '已确认' in p.inner_text('.wrLog')
    btn('version:0')
    assert '明确失败' in p.inner_text('.wrLog')
    trace=json.loads(download(p,sel('json'),'.json'))
    assert len(trace['timeline'])==2 and trace['ref']=='MX-0001-R1'
    snap('history')
    assert not errors,errors
    p.close()
    print(w,'OK 27 pairs, field roundtrip, drop, bad JSON, per-version receipt and recovery')


if __name__=='__main__':
    with sync_playwright() as pw:
        browser=pw.chromium.launch(channel='chrome')
        for wh in [(1440,900),(375,812)]:
            drill(browser,*wh)
        browser.close()
