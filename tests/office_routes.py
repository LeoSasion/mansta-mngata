"""Real-page routing, responsive geometry and deep links, no data submitted."""
import os, re, sys
from details import ROOT, sync_playwright, visit

ENTRY=os.environ.get('OFFICE_ENTRY','prototype.html')
SOURCES='\n'.join(f.read_text('utf-8') for f in ROOT.glob('office-*.js'))
PAGES=sorted(set(re.findall(r"\bpage\('(\w+)'", SOURCES)))
EXTRA="""todo:jobs todo:alerts todo:hot new:1:1 new:1:2 new:1:3 design:5 design:6 stock:1
meeting:1 meeting:3 making:4 making:2 making:4:cloth cause:0:media cause:1 cause:1:1 cause:1:3
remnant:2 traffic:1 retail:1 group:1 exit:1 revision:1 recovery:4 standards:4 chain:1:0 chain:2:2 chain:4:1 chain:5 chain:6 chain:1:4 chain:1:5
supply:4 supply:5 supply:6 plan:2 plan:4 shop:1:0 content:1 content:4 content:5 content:1:edit
orders:mine order:1:1 order:1:2 order:1:3 order:1:4 ship:1:2:0 ship:3:2:0 wave:1 service:1:3
relay:3 cash:1:1 cash:1:2 books:1 review:1 intake:factory intake:bank intake:bill intake:ship
story:here:116 analysis:1 analysis:3 trace:1 log:1 tracking:moving tracking:stalled dispatch:jobs coach:0:plan coach:4:steps coach:4:plan:close compare:books media:1 promo:1 consult:1 trails:talk trails:exchange trails:lot research:1:peers research:1:report research:5 floor:2 floor:4 handoff:120 live:1:1:1 live:3 live:4 daily:1:3:free daily:3:4:cash balance:1 balance:0:receive story:air story:refund story:atelier story:ledger story:team trails:team trails:air""".split()
SIZES={320:710,375:812,390:844,768:1024,820:860,1024:760,1280:720,1440:900,1604:901}
CHECK=r"""paths=>{
 const errors=[],actions=new Set(),targets=new Set(),U=OfficeUI,known=U.registered()
 for(const path of paths){
  try{
   U.navigate(path,false,false)
   if(U.where()!==path)errors.push([path,'redirected',U.where()])
   const root=U.root
   const main=U.one('.ofCanvas')
   if(!main.innerText.trim())errors.push([path,'blank'])
   const elms=root.querySelectorAll('.ofMain,.ofCanvas,.ofBar,.ofHeading,.ofBlock,.ofShow,.ofStats,.ofChainBox,.ofSplit>div,.ofFrame,.ofTheatre,.ofConsole,.ofNavLinks,.ofStatus,.ofTitle,.ofValues,.ofOrderIntro,.ofFrameShot')
   for(const el of elms){
    if(!el.clientWidth || el.scrollWidth<=el.clientWidth+3 || getComputedStyle(el).overflowX==='auto')continue
    errors.push([path,'horizontal',el.className,el.scrollWidth-el.clientWidth])
   }
   for(const el of main.querySelectorAll('[data-of]')){
    const [act,target]=el.dataset.of.split(':')
    actions.add(act)
    if(act==='go')targets.add(target)
    if(!el.disabled&&/NaN|undefined|\[object Object\]/.test(el.dataset.of))errors.push([path,'invalid',el.dataset.of])
   }
   for(const el of root.querySelectorAll('form[data-submit-of]')){
    const name=el.dataset.submitOf.split(':')[0],watch=el.dataset.live
    if(!known.submit.includes(name)||watch&&!known.live.includes(watch))errors.push([path,'form',name,watch])
   }
   const bad=main.innerText.split('\n').filter(row=>/undefined|NaN|\[object Object\]/.test(row))
   if(bad.length)errors.push([path,'text',bad.slice(0,2)])
   for(const img of main.querySelectorAll('img'))if(img.complete&&!img.naturalWidth)errors.push([path,'image',img.alt])
  }catch(e){errors.push([path,'error',String(e),e.stack.slice(0,230)])}
 }
 for(const act of actions)if(!known.commands.includes(act))errors.push(['missing action',act])
 return {errors,actions:[...actions],targets:[...targets]}
}"""

def verify(browser,w,scene='day'):
    page,errors=visit(browser,(ROOT/ENTRY).as_uri()+'#office/start/'+scene,w,SIZES.get(w,900))
    try:
        page.wait_for_selector('#workroom[open] .ofCanvas')
        # Unknown scene links otherwise fall back to a valid but unrelated dashboard.
        active = page.evaluate('OfficeUI.scenario')
        assert active == scene, (w, scene, active)
        page.set_default_timeout(18000)
        routes=(PAGES+EXTRA if scene=='day' else (PAGES if scene=='blank' else 'home todo order:1:2 stock:1 service:1 trace:1 analysis:1 cash:1 books:1 shop:1 voice:1'.split()))
        if scene=='fabric':
            routes+=['rolls:1','rolls:1:9:dye','rolls:1:9:roll:44','cause:1:2','ship:1:5:0','floor:1:2','making:1:cloth']
        if scene=='tryout':
            routes+=['design:4','tryout:4:1:1','tryout:4:2:2','tryout:4:3:3','tryout:1','signals:1:0:1:7','making:3:cloth']
        if scene=='delay':
            routes+=['delay:1:1','delay:1:1:new','delay:1','floor:1:1','plan:1','making:1:pace','chain:1']
        if scene=='signals':
            routes+=['signals:1:6:1:7','signals:1:0:1:7','signals:2:4:2:7','signals:1:7:-1:30','signals:1:7:1:7','cause:1:2','cause:2']
        if scene=='creative':
            routes+=['traffic:1','traffic:1:14','chain:1:3','cause:1:media','review:1']
        if scene=='retail':
            routes+=['chain:1:4','retail','retail:1','retail:1:121','retail:1:123']
        if scene=='trade':
            routes+=['chain:1:3','group','group:1','group:1:124','orders:1','shop:1:2']
        if scene in ('portfolio','standard','pattern'):
            routes+=['chain:1','chain:4','control','memory','season','horizon','meeting:1','making:4:cloth','standards:4','recovery:4','new','scenario']
            routes+=dict(portfolio=['meeting:1:121','meeting:1:155','memory:1:121'],pattern=['revision:8','revision:1','design:8','new:8:2'],standard=['new:4:0'])[scene]
        gaps=set()
        targets=set()
        problems=[]
        for i in range(0,len(routes),10):
            result=page.evaluate(CHECK,routes[i:i+10])
            gaps.update(result['actions'])
            targets.update(result['targets'])
            problems.extend(result['errors'])
        print(scene,w,len(routes),'routes,',len(gaps),'actions,',len(problems),'issues',flush=True)
        if problems: print('layout or routing',problems[:20],flush=True)
        if targets-set(PAGES): print('missing pages',sorted(targets-set(PAGES)))
        if errors: print(errors[:3])
        return problems or (targets-set(PAGES)) or errors
    finally:
        page.close()

if __name__=='__main__':
    with sync_playwright() as pw:
        browser=pw.chromium.launch(channel='chrome')
        try:
            sizes=sys.argv[1:] or ['320','390','768','1024','1280','1604','390:blank','1440:blank','390:recall','1440:feedback']
            results=[]
            for item in sizes:
                width,_,scenario=item.partition(':')
                results.append(verify(browser,int(width),scenario or 'day'))
            assert not any(results)
        finally:
            browser.close()
