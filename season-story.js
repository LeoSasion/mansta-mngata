// A demonstration reads an independent journal, one event at a time. Taking
// control copies only the visible prefix; nothing after the cursor can post.
const SeasonStory=(()=>{
 const B=SeasonBook
 const phases=['到仓分货','一单两包','退货退款','结算差异','分次收付','盘点封账','跨期售后']
 const nodes=['生产交付','华东总仓','华南前置','退件复验','经营主管','品牌店','顾客','平台结算','出纳','财务复核']
 function path(e,s){
  const o=s.orders[e.id-1],c=o?.claim
  const flows={
   receive:[0,1],send:[1+e.at,1+(1-e.at)],arrive:[1,2],
   lock:[6,5],ship:[1+e.at,6],sign:[6,5],claim:[6,5],take:[6,1+e.at],
   refund:[9,7],timeout:[7,8],confirm:[7,6],salvage:[3,1+e.at],
   bill:[7,9],pay:[8,9],release:[9,8],unknown:[7,8],post:[7,8],
   count:[1,4],close:[9,4],carry:[4,5]
  }
  if(e.op==='post'&&s.docs[e.doc-1].due<0)return [8,e.doc===1?0:7]
  if(e.op==='confirm'&&c?.stage==='unknown')return [8,6]
  return flows[e.op]
 }
 function create(){
  const {base,data}=SeasonSource.story(),journal=data.prototype.transfer.season
  const log=journal.events,frames=[],jump=[]
  let state=B.replay(base),phase=0
  const phasesByOp={receive:0,lock:1,claim:2,bill:3,pay:4,count:5,carry:6}
  for(const e of log){
   phase=Math.max(phase,phasesByOp[e.op]??phase)
   jump[phase]??=e.seq
   const [from,to]=path(e,state),before=B.totals(state)
   state=B.apply(state,e)
   const after=B.totals(state),p=B.period(state),event=state.trail.at(-1)
   const pending=state.cash.docs[e.doc-1]?.pending
   frames.push({from,to,phase,e,before,after,p,event,late:phase===6,
    alert:e.op==='timeout'||e.op==='unknown'||(e.op==='bill'&&!!state.orders[e.id-1].gap),
    guide:e.op==='timeout'||e.op==='unknown'?'只按原号查结果，不再提交。':
     e.op==='claim'&&phase===6?'上期凭证保持原样，本期单独补扣。':
     e.op==='bill'&&state.orders[e.id-1].gap?'差额未核平，暂不生成收款单。':
     e.op==='pay'?'单号 '+pending.serial+'，等待复核。':
     e.op==='close'?'本期贡献 '+OrderBook.money(p.contribution)+'，现金与库存已核平。':
     e.op==='carry'?'沿用现有库存，本期不再付一笔货款。':''})
  }
  function cut(index){
   if(!B.int(index,0,frames.length))throw Error('请选择有效步骤。')
   const selected=structuredClone(data),t=selected.prototype.transfer
   t.season.events=log.slice(0,index).map(e=>({...e}))
   const next=log[index],tab=next?B.group(next.op):'end'
   const id=next?.doc??next?.id??(next?.op==='arrive'?1:next?.op==='lock'?-1:0)
   return {selected,url:['b',base.i,tab,id].join('/')}
  }
  return {frames,cut,jump}
 }
 function matches(actual,expected){
  return !!expected&&actual.op===expected.op&&B.required(expected.op).every(k=>B.same(actual[k],expected[k]))
 }
 function reference(frame){
  const e=frame.e,op=e.op
  const quad=(k,a)=>Object.fromEntries(a.map((v,i)=>[k+i,v]))
  const id=e.doc??e.id??(op==='arrive'?1:op==='lock'?-1:0)
  const values=({
   send:()=>quad('move',e.qty),arrive:()=>quad('actual',e.qty),
   lock:()=>({...quad('sku',e.items),first:e.first,store:e.store,mode:e.mode,ads:e.ads/100,cut:e.cut/100}),
   claim:()=>({sku:e.sku,qty:e.qty,reason:e.reason}),take:()=>({at:e.at,good:e.good}),
   refund:()=>({refund:e.amount/100}),bill:()=>({bill:e.amount/100}),
   salvage:()=>({['hold'+e.at+e.sku]:e.qty}),
   pay:()=>({sign:e.sign,serial:e.serial,amount:e.amount/100}),
   count:()=>({...quad('east',e.east),...quad('south',e.south)})
  })[op]?.()
  return {tab:B.group(op),id,op,values,at:e.at}
 }
 function markup(){
  const {link,num}=SeasonViews
  const cue=(k,t,extra='')=>`<button type="button" data-cue="${k}" ${extra}>${t}</button>`
  const chapters=phases.map((p,i)=>cue('section:'+i,'<small>'+num(i+1)+'</small>'+p)).join('')
  const roles=nodes.map((name,i)=>cue('node:'+i,'<i></i>'+name,`style="--y:${10+20*(i%5)}%" class="snCast ${i<5?'west':'east'}" title="跳到下一次涉及${name}的操作"`)).join('')
  return `<div class="snTop"><h2>续单全程</h2><span class="snMark">YW-01　/　情境预演</span><div class="snTools">${link('scenes','选情境 ↗')}</div></div>
    <nav aria-label="演示环节" class="snChapters">${chapters}</nav>
    <div class="snTheatre">
     <div class="snBillboard"><span></span><h3></h3><p></p></div>
     <div class="snTrack">
      <div class="snPortrait"></div>
      <svg class="snTrails" viewBox="0 0 1000 340" preserveAspectRatio="none" aria-hidden="true"></svg>
      ${roles}
      <div class="snCueCaption"><small></small><b></b></div>
     </div>
     <div class="snReadout"></div>
    </div>
    <div class="snRail"><span></span><input type="range" name="position" aria-label="拖动演示进度" min="1" step="1"></div>
    <div class="snFilmControls">
     <div>${cue('previous','←','aria-label="上一步"')}${cue('pause','暂停')+cue('next','→','aria-label="下一步"')}
     <select name="pace" aria-label="演示速度"><option value="4200">慢速</option><option value="3000" selected>原速</option><option value="1550">快速</option></select></div>
     <small>只预演 · 接手后从当前进度继续</small><div class="snTake"></div></div>`
 }
 let dispose
 function stop(){
  dispose?.()
  dispose=null
 }
 function attach(root,frame,onRoute){
  stop()
  const story=create(),{frames,jump}=story,{money}=OrderBook,{num}=SeasonViews
  const el=q=>root.querySelector(q),all=q=>[...root.querySelectorAll(q)]
  const slider=el('[name=position]'),pace=el('[name=pace]'),take=el('.snTake'),svg=el('.snTrails')
  let pos=B.int(frame,1,frames.length)?frame:1,running=!frame&&!reduced.matches&&!systemMotion.matches,timer
  const controller=new AbortController(),signal=controller.signal
  dispose=()=>{controller.abort();clearTimeout(timer)}
  slider.max=frames.length
  const point=i=>[i<5?195:805,34+68*(i%5)]
  const arc=(i,out)=>{
   const [x,y]=point(i),dx=i<5?1:-1,edge=500-dx*110
   const a=x+' '+y,b=(x+dx*86)+' '+y,c=(edge-dx*70)+' 170',d=edge+' 170'
   return 'M'+(out?a+'C'+b+' '+c+' '+d:d+'C'+c+' '+b+' '+a)
  }
  // A single tapered stroke crosses each half of the route. The tail clears
  // the first port before the second half reaches the destination.
  function pulse(path,id,delay){
   const beam=addBeam(path,id,pace.value/1000,0)
   if(!beam)return
   const {ramp,motion,dx,dy}=beam
   ramp.setAttribute('spreadMethod','pad')
   const start=(-dx)+' '+(-dy),end=(.66*dx)+' '+(.66*dy)
   motion.removeAttribute('from');motion.removeAttribute('to')
   motion.setAttribute('values',[start,start,end,end].join(';'))
   motion.setAttribute('keyTimes',[0,delay,delay+.43,1].join(';'))
   motion.setAttribute('repeatCount','1')
   motion.setAttribute('fill','freeze')
   motion.beginElement()
  }
  function arm(){
   clearTimeout(timer)
   if(running&&!document.hidden)timer=setTimeout(()=>{
    if(!root.isConnected||!dialog.open)return stop()
    show(pos+1)
   },+pace.value)
  }
  function motion(){
   const btn=el('[data-cue=pause]')
   btn.textContent=running?'暂停':'播放'
   btn.setAttribute('aria-pressed',String(running))
   root.classList.toggle('snRunning',running&&!document.hidden)
   if(running&&!document.hidden)svg.unpauseAnimations()
   else svg.pauseAnimations()
   arm()
  }
  function show(n){
   pos=(n+frames.length-1)%frames.length+1
   const f=frames[pos-1],{from,to,before:a,after:b,event}=f
   root.style.setProperty('--pace',pace.value+'ms')
   root.classList.toggle('snFlag',f.alert)
   all('.snChapters button').forEach((node,i)=>{
    node.setAttribute('aria-pressed',i===f.phase)
    node.classList.toggle('done',i<f.phase)
   })
   all('.snCast').forEach((node,i)=>{
    node.classList.toggle('snOut',i===from)
    node.classList.toggle('snIn',i===to)
   })
   svg.innerHTML=nodes.map((_,i)=>`<path d="${arc(i,i!==to)}" class="snEdge ${i===from?'send':i===to?'arrive':''}"/>`).join('')
   root.classList.remove('snFlight')
   if(!reduced.matches&&!systemMotion.matches&&running){
    void root.offsetWidth
    root.classList.add('snFlight')
    for(const [i,p] of all('.snTrails .send,.snTrails .arrive').entries()){
     const sent=p.classList.contains('send')
     pulse(p,'snStoryLight'+i,sent?.06:.39)
    }
   }
   el('.snBillboard span').textContent='第 '+f.p.no+' 期　/　'+event.role+'　·　'+phases[f.phase]
   el('.snBillboard h3').textContent=event.label
   el('.snBillboard p').textContent=event.detail
   el('.snCueCaption small').textContent=nodes[from]+'　→　'+nodes[to]
   el('.snCueCaption b').textContent=f.guide||'云纹外套　·　YW-01'
   el('.snReadout').innerHTML=[['可售','free'],[b.transit||a.transit?'调拨在途':a.hold||b.hold?'隔离':'锁定',b.transit||a.transit?'transit':a.hold||b.hold?'hold':'locked'],['净现金','cash',1],['累计贡献','contribution',1]].map(([label,key,amt])=>{
    const diff=b[key]-a[key]
    return `<div class="${diff?'active':''}"><small>${label}</small><b>${amt?money(b[key]):b[key]+' 件'}</b><span>${diff?(diff>0?'+':'')+(amt?money(diff):diff):'—'}</span></div>`
   }).join('')
   slider.value=pos
   slider.style.setProperty('--progress',(pos-1)/(frames.length-1)*100+'%')
   el('.snRail span').textContent=num(pos)+' / '+frames.length
   take.innerHTML=RunDesk.fresh()?'<button type="button" class="cta" data-cue="take">从这步接手 →</button>':
    `<a href="#season/story/${pos}" class="cta" target="_blank" rel="noopener">新页接手 ↗</a>`
   onRoute(pos)
   motion()
  }
  function move(n){running=false;show(n)}
  root.addEventListener('click',ev=>{
   const btn=ev.target.closest('[data-cue]')
   if(!btn||!root.isConnected)return
   const [action,key]=btn.dataset.cue.split(':')
   if(action==='pause'){running=!running;show(pos);return}
   if(action==='section')move(jump[+key])
   if(action==='node'){
    for(let i=1;i<=frames.length;i++){
     const f=frames[(pos+i-1)%frames.length]
     if(f.from===+key||f.to===+key){move(pos+i);break}
    }
   }
   if(action==='previous'||action==='next')move(pos+(action==='next'?1:-1))
   if(action==='take'&&RunDesk.fresh()){
    running=false;motion()
    const {selected,url}=story.cut(pos)
    try{RunDesk.loadProgress(selected,false,null,url+'/guided')}catch(e){el('.snCueCaption b').textContent=e.message}
   }
  },{signal})
  slider.addEventListener('input',()=>move(+slider.value),{signal})
  slider.addEventListener('pointerdown',()=>{running=false;show(pos)},{signal})
  pace.addEventListener('change',()=>show(pos),{signal})
  document.addEventListener('visibilitychange',motion,{signal})
  show(pos)
 }
 return {create,markup,attach,stop,matches,reference}
})()
