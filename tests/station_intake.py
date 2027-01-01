"""Typed offline handover routes and on-screen source confirmation."""
import os
from pathlib import Path
from details import sync_playwright
from run_scenes import scene


def fields(page):
    errors=page.evaluate("""()=>{
      const bad=[],B=StationBook,R=StationRules
      const paths=['sample/2/88/4.5/1','firstpiece/55/4','batch/1113','sewing/1/4/60/60',
       'material/200-175-5-28/300-300-0-4/160-160-0-10','material/0-0-0-28/300-300-0-4/160-160-0-10',
       'receipt/0-60-3-1/1-24-1-0','count/M/83-6-0/82-0/gap',
       'cashcheck/SO-X/SIM-0001/118500/59250','cashcheck/PO-01/SIM-0003/-59250/59250',
       'review/lot/0/1/130/4','review/order/SO-X/M/0/-14/2','dropplan/12345678/1/-721500/54000/125700/233/0/7',
       'accepted/12345678/1/7/sample/0/78/10/0/3',
       'accepted/12345678/2/7/trial/41900/14500/2000/1200/2100/233/12/100',
       'accepted/12345678/3/7/reorder/14500/1800000/5/60/2-4-2-6/1-18-12-6']
      paths.push(paths[13]+'/fix/0/2/2',paths[14]+'/fix/1/18/20000/40000/4/60',paths[15]+'/fix/0/4/1/12/3')
      for(const id of B.all.keys())for(const v of ['A','B'])paths.push('exercise/'+id+'-'+v)
      for(const path of paths){
       try{
        const r=StationIntake.build(path),t=B.all.get(r.id)
        if(t.fields.some(f=>!Object.hasOwn(r.x,f.id)))bad.push([path,'missing fields'])
        R.evaluate(r.id,r.x)
        B.artwork({...B.art(r.id),...r.art})
        if(/undefined|NaN|Infinity/.test(JSON.stringify(r.rows)))bad.push([path,'bad row'])
        if(path.startsWith('receipt/')&&r.x.received!==79)bad.push('receipt count')
        if(path==='batch/1113'&&r.x.bad!==1)bad.push('quality')
        if(path.includes('SIM-0003')&&r.x.due!==592.5)bad.push('cents')
        if(path.includes('trial')&&!path.includes('/fix')&&r.x.ad!==8.33)bad.push('per unit')
        if(path.includes('reorder')&&!path.includes('/fix')&&r.x.remain!==30)bad.push('lots')
       }catch(e){bad.push([path,String(e)])}
      }
      return bad
    }""")
    assert not errors,errors[:6]
    print('OK 310 exercise handoffs and 19 business slips, partial amounts, short receipt and lot rounding',flush=True)


def rehearse(browser,w,h,code,id,route):
    p,errors=scene(browser,code,w,h)
    p.set_default_timeout(8600)
    traffic=[]
    p.on('request',lambda req:traffic.append(req.url) if req.url.startswith('http') else None)
    def shot(key):
        if out:=os.getenv('PILOT_SHOTS'):
            p.mouse.move(0,0)
            p.screenshot(path=Path(out)/f'{w}-intake-{key}.png',animations='disabled')
    if code=='bank' and w==1440:fields(p)
    before=p.evaluate('JSON.stringify(RunDesk.archiveData())')
    source=p.locator(f'[data-intake^="{route}/"]').last
    try:
        link=source.get_attribute('href')
        assert link.startswith('http://127.0.0.1:8820/#')
        source.click()
        p.wait_for_selector('dialog.wiBridge[open]')
        p.click('.wiBody summary')
        assert p.get_attribute('.wiBridge a','href')==link
        p.click('.wiBody [data-wi-close]')
        source.click()
        p.fill('.wiBridge input','请按原单号核对，交给下一岗。')
        assert p.evaluate("""()=>[...document.querySelectorAll('.wiBridge,.wiBody,.wiTarget,.wiBody dl>div')].every(e=>e.scrollWidth<=e.clientWidth+2)""")
        shot(code)
        p.click('[data-wi-start]')
        p.wait_for_selector('#workSuite[open]')
        assert id in p.inner_text('.wsTaskName')
        assert '原单交接' in p.inner_text('.wsAttached')
        assert '请按原单号' in p.input_value('#wsMemo')
        assert not p.locator('.wiBridge').count()
        if code=='stop':
            assert p.input_value('[data-wfield=neck]')=='55'
            assert p.input_value('[data-wfield=offset]')=='4'
        elif code=='bank':
            assert p.input_value('[data-wfield=proof]')=='2'
            assert p.input_value('[data-wfield=bank]')=='0'
            assert p.input_value('[data-wfield=due]')=='592.5'
            assert '592.5' in p.inner_text('.wsAttached')
        elif code=='short':
            assert p.input_value('[data-wfield=received]')=='180'
            assert p.input_value('[data-wfield=bad]')=='5'
        elif code=='refund':
            assert p.input_value('[data-wfield=gross]')=='1257'
            assert p.input_value('[data-wfield=proof]')=='2'
        elif code=='count':
            assert p.input_value('[data-wfield=book]')=='83'
            assert p.input_value('[data-wfield=actual]')=='82'
        p.click('#workSuite [data-ws=fix]')
        p.click('#workSuite [data-ws=close]')
        assert source.is_visible()
        assert p.evaluate('JSON.stringify(RunDesk.archiveData())')==before
        assert not errors and not traffic,(errors,traffic)
        print('OK',w,code,id,'offline intake, draft, source intact, no external request',flush=True)
    except Exception:
        print('FAILED',code,w,errors,p.evaluate("""()=>[...document.querySelectorAll('dialog[open]')].map(d=>d.innerText.slice(-260))"""))
        shot('failed')
        raise
    finally:p.close()


if __name__=='__main__':
    with sync_playwright() as pw:
        b=pw.chromium.launch(channel='chrome')
        for case in [('bank','12-05','cashcheck'),('stop','17-01','firstpiece'),('count','03-03','count'),
                     ('refund','12-01','order'),('short','11-05','material')]:
            rehearse(b,1440,900,*case)
        for size in [(375,812),(320,740)]:rehearse(b,*size,'bank','12-05','cashcheck')
        b.close()
