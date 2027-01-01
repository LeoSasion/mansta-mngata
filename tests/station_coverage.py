"""Rendered samples, manual branch stepping and adjustable workspaces."""
from details import ROOT, sync_playwright, visit

ENTRY=(ROOT/'曼加塔-经营版.html').as_uri()+'#station/01-02/B'

WIDTHS=(1440,375,320,768,1024,1280,1604)
HEIGHTS=(900,812,690,1024,710,720,901)


def verify(b,width,height):
    p,errors=visit(b,ENTRY,width,height)
    p.wait_for_selector('#workSuite[open] .wsAction')
    assert p.evaluate("mediaState") == "idle"
    p.evaluate("StationDesk.show('work','07-02',0)")
    p.wait_for_function("mediaState==='ready'")
    p.evaluate("StationDesk.show('work','07-04',0)")
    p.wait_for_selector('#workSuite [data-ws="zoomview"]:enabled')
    full=width in (1440,375,320,1024)
    branches=p.evaluate("""full=>{const seen=new Set(),a=[]
      for(const [id,t] of StationBook.all){
       if(!full&&seen.has(t.kind))continue
       seen.add(t.kind);a.push(id)
      }
      return a
    }""",full)
    bad=[]
    for step in range(0,len(branches),12):
        issues=p.evaluate("""([ids,deep])=>{
          const m=document.getElementById('workSuite'),issues=[]
          const check=(id,b)=>{
           for(const el of m.querySelectorAll('.wsCanvas,.wsTask,.wsTaskHead,.wsVisual,.wsCenter,.wsInspector,.wsShell,.wsAction,.wsResult,.wsField,.wsStats,.wsPath,.wsTabs,.wsHead,.wsTaskOpts,.wvPager,.wsSheet[open],.wsSheet[open] .wsSheetBody')){
            if(el.scrollWidth>el.clientWidth+3)issues.push([id,b,'overflow',el.className,el.scrollWidth-el.clientWidth])
           }
          }
          const button=k=>m.querySelector('[data-ws="'+k+'"]')
          for(const id of ids)for(const b of [0,1]){
           try{
            StationDesk.show('work',id,b)
            const area=m.querySelector('.wsVisual')
            if(!area?.childElementCount||area.clientHeight<120||!!m.querySelector('.wsResult.isBad')!==!!b||
               !button(b?'fix':'submit')||button(b?'fix':'submit').disabled)issues.push([id,b,'empty/control'])
            if(/undefined|NaN|Infinity/.test(m.querySelector('.wsCanvas').textContent))issues.push([id,b,'bad output'])
            check(id,b)
            if(deep&&b){
             button('coach').click()
             check(id,b)
             const proposals=m.querySelectorAll('.wsSheet[open] [data-ws^="plan:"]')
             for(const item of proposals){
              item.click()
              if(!m.querySelector('.wsSheet[open] .wsForecast .wsWarn'))break
             }
             const gate=m.querySelector('.wsSheet[open] #wsFiction')
             if(gate)gate.click()
             m.querySelector('.wsSheet[open] [data-ws="apply-plan"]').click()
             if(!button('submit'))issues.push([id,b,'blocked after valid plan'])
             button('undo').click()
             if(!button('fix'))issues.push([id,b,'undo'])
            }
           }catch(e){issues.push([id,b,e.message])}
          }
          return issues
        }""",[branches[step:step+12],width in (1440,375)])
        bad.extend(issues)
        if len(bad)>15:break
    for name in ('flow','inbox','systems','report','shift','work'):
        p.evaluate("k=>StationDesk.show(k,'01-02',1)",name)
        if name=='flow':
            for i,nodes in enumerate([['start','test','fix'],
                                       ['start','test','fix','test','review','fix','test','review','exec','done','next'],
                                       ['start','test','fix','test','review','exec','check','done','next'],
                                       ['start','test','fix','test','review','exec','retry','review','exec','done','next']]):
                got=p.evaluate("""i=>{
                 const m=document.querySelector('#workSuite')
                 m.querySelector('[data-ws="sim:'+i+'"]').click()
                 const n=+m.querySelector('.wsStepper output').textContent.split('/')[1]
                 const key=()=>m.querySelector('.wsMap .lit').dataset.ws.split(':')[1]
                 const a=[key()]
                 for(let j=1;j<n;j++){m.querySelector('[data-fstep=next]').click();a.push(key())}
                 m.querySelector('[data-fstep=prev]').click()
                 if(key()!==a.at(-2))a.push('back')
                 return a
                }""",i)
                assert got==nodes,(width,i,got,nodes)
        out=p.evaluate("""()=>[...document.querySelectorAll('#workSuite .wsCanvas,.wsScroll,.wsHead,.wsTabs,.wsScenario,.wsInspector,.wsReport,.wsSwitchboard,.wsCenter,.wsTask,.wsFlowPage,.wsShell,.whSplit,.whRow,.whTop,.whVisual')].filter(el=>el.scrollWidth>el.clientWidth+3).map(e=>[e.className,e.scrollWidth,e.clientWidth])""")
        if out:bad.append([name,out])
    assert not errors,errors[:3]
    if bad:print('Found',width,bad[:10],flush=True)
    else:print(width,'OK',len(branches)*2,'sample views, 4 branch paths and all tabs')
    p.close()
    return bad


if __name__=='__main__':
    with sync_playwright() as pw:
        b=pw.chromium.launch(channel='chrome')
        failures=[verify(b,w,h) for w,h in zip(WIDTHS,HEIGHTS)]
        b.close()
        assert not any(failures),[x[:3] for x in failures]
