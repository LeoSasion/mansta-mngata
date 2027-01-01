(()=>{
 const U=OfficeUI,O=OfficeBook,D=OfficeData,P=OfficeProduct,B=SeasonBook,A=OfficeArt
 const {one,all,money,e,btn,go,tag,ico,hint,actions,pair,values,split,title,panel,heading,input,select,tick,table,form,row,empty,code,product,tabs,csv,page,command,submit,watch,pane,dismiss,navigate}=U
 const G=OfficeCoach
 // Only a single selected step may be posted. Projections live off-ledger,
 // and taking over a simulated future always creates a separate book.
 let model=null,returnTo=null,session=null,screen=null
 const calm=()=>document.documentElement.hasAttribute('data-calm')||matchMedia('(prefers-reduced-motion:reduce)').matches
 U.onSwitch.push(()=>{model=returnTo=session=null})
 const scope=()=>U.state.cards[+U.path[1]-1]?.id||0
 const mode=()=>U.path[3]==='close'?'close':'sell'
 const route=(n=0,k='steps',opt='sell')=>'coach:'+n+':'+k+':'+opt
 const target=(n,k)=>route(n,k,mode())
 const current=()=>target(scope(),U.path[2]==='plan'?'plan':'steps')
 const company=s=>D.totals(s.cards)
 const badge=v=>v.cmd?tag(O.role(v.cmd.by),v.cmd.by===1?'lime':'sky'):tag('人工判断','hot')
 const viewCard=(v,s)=>s.cards[(v.owner||v.id)-1]||null
 const external=new Set(['poll','push','confirm','post','release','refund','take','custBuy','custSign','custSwap','swapFind','locate','ship','inform'])
 const stamp=v=>v.cmd&&external.has(v.cmd.op)?tag('模拟结果','sky'):''
 const none=(id)=>{
  const s=U.state,q=U.pendingTasks(s).filter(t=>!id||t.id===id)
  const j=s.jobs.filter(t=>OfficeRouting.active(t)&&(!id||t.card===id))
  const all=s.cards.filter(c=>!id||c.id===id)
  const ready=all.length&&all.every(c=>c.production?.closed)&&!q.length&&!j.length
  return panel('',empty(ready?'当前范围内已结账。':s.cards.length?'没有可直接带办的步骤。':'请先建一张款式单，或从交班数据开始。',actions(
   !s.cards.length?go('new','首款建档','main'):ready?go('books'+(id?':'+id:''),'查看结账','main'):go(j.length?'dispatch:jobs':'todo','查看待办','main'),
   id?go('coach','全公司带练'):go('scenario','换个情境'),go('story:here','回放凭证 →','flat'))))
 }
 function visual(c){
  if(!c)return `<div class="ofPilotModel gridMode">${ico('calendar')}</div>`
  return `<div class="ofPilotModel">${A.drawing(c.d)}<div><b>${e(c.d.name)}</b><small>${code(c)}　/　V${c.rev}</small></div></div>`
 }
 function beforeAfter(a,b){
  const x=company(a),y=company(b)
  const rows=[['可售','free'],['锁库','locked'],['隔离','hold'],['暂停','quarantined'],['净销售','net',1],['贡献','contribution',1],['净现金','cash',1],['应收','receivable',1],['应付','payable',1]]
  const changes=rows.filter(([,key])=>x[key]!==y[key]).map(([n,k,amt])=>[n,amt?money(x[k]):x[k]+' 件',amt?money(y[k]):y[k]+' 件'])
  if(a.day!==b.day)changes.unshift(['全公司日期','D'+a.day,'D'+b.day])
  if(!changes.length)return ''
  return table(['经营指标','当前','模拟后'],changes.map(([v,x,y])=>[v,x,tag(y,'lime')]))
 }
 const nextName=(v,c)=>v.cmd?.op==='tick'?'全公司营业日':c?e(c.d.name)+' · '+code(c):'经营管理'
 const reason=item=>e(item.why)||'核对处理结果。'
 const openButton=(index,v)=>btn('nativeStep:'+index,'到原单办理 ↗',v.cmd?'glass':'main')
 function desk(id){
  const s=U.state,list=G.suggestions(s,id,mode()),v=list[0]
  session={s,list,route:current()}
  if(!v)return none(id)
  const c=viewCard(v,s)
  const bar=v.cmd?actions(btn('simulateStep:0',ico('play')+'预演这一步','main'),openButton(0,v)):actions(openButton(0,v))
  const spotlight=`<div class="ofPilotHero"><div><div class="ofEyebrow"><i></i>D${P.pad(s.day)}　 /　${v.cmd?'建议下一步':'需要你判断'}</div>
   <h2>${e(v.label)}</h2>
   <div class="ofWho">${badge(v)}${stamp(v)}${c?tag(D.status(c)):''}</div>
   <p>${reason(v)}</p>${bar}</div>${visual(c)}</div>`
  const alt=list.slice(1).map((a,i)=>row(a.cmd?'simulateStep:'+(i+1):'nativeStep:'+(i+1),
   e(a.label),nextName(a,viewCard(a,s)),badge(a))).join('')
  const last=s.rows.slice(-4).reverse().map(r=>row('proof:'+r.seq,e(r.label),e(r.detail),'#'+r.seq)).join('')
  const side=panel('最近办理',last||empty('暂无凭证。'),go('story:here','查看回放 ↗','flat'))
  return spotlight+split(panel('也可以先做',alt||empty('当前只需处理上方事项。',go('todo','我的待办')),
   go(target(id,'plan'),'推演到结账 ↗','flat')),side,'equal')
 }
 command('nativeStep',([i])=>{
  P.must(session?.s===U.state,'请刷新当前进度。')
  const v=session.list[+i]
  returnTo={count:U.state.rows.length,route:session.route,label:v.label}
  navigate(v.to)
  if(v.raw)U.action(v.raw)
 })
 U.coachBack=()=>{
  if(U.path[0]==='coach'){returnTo=null;return ''}
  if(!returnTo)return ''
  const n=U.state.rows.length-returnTo.count
  return `<div class="ofCoachBack"><b>${n>0?'已新增 '+n+' 笔凭证':e(returnTo.label)}</b>${actions(go(returnTo.route,'回到带练 →','flat'),btn('endGuidance',ico('exit'),'icon','aria-label="退出带练"'))}</div>`
 }
 command('endGuidance',()=>{returnTo=null;one('.ofCoachBack')?.remove()})
 command('simulateStep',([n,a=-1])=>{
  P.must(session?.s===U.state,'进度已变化，请刷新。')
  const s=U.state,v=session.list[n],c=viewCard(v,s)
  const switches=v.alternates?.length?tabs([[-1,'建议路径'],...v.alternates.map((q,i)=>[i,q.key])],a,'simulateStep:'+n):''
  let result
  try{result=G.sample(s,v,+a)}catch(err){
   return pane('这一步需要核对',switches+hint(e(err.message),true)+openButton(n,v),'预演暂停　/　尚未办理')
  }
  const {copy,proposal}=result
  const row0=copy.rows.at(-1),after=G.suggestions(copy,scope(),mode())[0]
  pane(e(proposal.label),switches+(c?product(c):'')+hint(reason(proposal))+title('将生成 #'+row0.seq,badge(proposal))+
   `<div class="ofPilotReceipt"><b>${e(row0.label)}</b>${hint(e(row0.detail))}</div>`+beforeAfter(s,copy)+
   (after?pair('下一步建议',e(after.label)):'')+hint('仅在本账套记一笔模拟业务。平台、实测和资金结果按上方假设处理。')+
   actions(btn('commitStep:'+n+':'+a,'确认办理这一步 →','main'),openButton(n,v)),
   '预演中　/　尚未写入','wide')
 })
 command('commitStep',([i,a])=>{
  P.must(session?.s===U.state,'请重新打开预演。')
  const {copy,proposal}=G.sample(U.state,session.list[i],+a)
  U.accept(copy,proposal.cmd.by,session.route,'已办理 #'+copy.rows.length+' · '+proposal.label)
 })
 const metrics=(s,id)=>{
  const cards=id?[s.cards[id-1]]:s.cards,x=D.totals(cards)
  return values([['完成结账',cards.filter(c=>c.production?.closed).length+' / '+cards.length],['可售',x.free+' 件'],['已结贡献',money(x.contribution),'lime'],['应收未清',money(x.receivable)]])
 }
 function loadPlan(id,policy){
  const s=U.state
  if(model?.s===s&&model.id===id&&model.mode===policy)return model
  const run=G.plan(s,id,policy),len=run.steps.length
  return model={s,id,mode:policy,...run,index:calm()?len:0,playing:!calm(),speed:1,shown:[],cursor:structuredClone(s)}
 }
 const stageColor=k=>['#95d6f8','#e5c894','#b8b4ff','#5bd8cc','#a6d4f1','#ddfa4c','#ffbc91','#b1caed'][k]
 const lineHeight=32
 function lanes(m){
  const items=m.steps,tot=items.length
  const groups=m.copy.cards.filter(c=>!m.id||c.id===m.id)
  const ids=[0,...groups.map(c=>c.id)]
  const points=items.map(({cmd,row})=>[Math.round((row.seq-m.base[1])*10000/tot)/100,(Math.max(0,ids.indexOf(cmd.id))+.5)*lineHeight,cmd.id])
  const labels=['全公司',...groups.map(c=>P.key(c))]
  const names=labels.map((text,i)=>`<span data-lane="${ids[i]}">${text}</span>`).join('')
  const rail=points.map(([x,y,id],i)=>`<i style="left:${x}%;top:${y}px;--brand:${stageColor(ids.indexOf(id)%8)}"></i>`).join('')
  m.lanePoints=[[0,lineHeight/2,0],...points]
  const h=ids.length*lineHeight
  const d=m.lanePoints.map(([x,y])=>[x*10,y].join(',')).join(' ')
  return `<div class="ofFuture"><div>${names}</div><div class="ofFuturePath" style="height:${h}px">
   <svg viewBox="0 0 1000 ${h}" preserveAspectRatio="none" aria-hidden="true" class="ofFutureWire">
    <defs><linearGradient id="ofGuideLight" gradientUnits="userSpaceOnUse"><stop stop-color="#e0f952" stop-opacity="0"/><stop offset=".62" stop-color="#deff21" stop-opacity=".56"/><stop offset="1" stop-color="#fff"/></linearGradient></defs>
    <polyline points="${d}"></polyline>
    <polyline class="chosen" points="${d}"></polyline>
    <line class="ofGuidePulse" stroke="url(#ofGuideLight)" vector-effect="non-scaling-stroke"></line>
   </svg>${rail}<b></b><em class="ofGuideDot"></em>
   <input name="point" aria-label="推演进度" min="0" max="${tot}" step="1" value="${m.index}" type="range">
   </div></div>`
 }
 function resultAt(m){
  const i=m.index,list=m.steps
  // Rebuild each projected balance once, so dragging and playing use the
  // same values. Keep only rendered metrics, not a copy for each step.
  while(m.shown.length<=i){
   const at=m.shown.length
   if(at>0)O.record(m.cursor,structuredClone(m.copy.events[m.base[1]+at-1]))
   m.shown.push({day:m.cursor.day,stats:metrics(m.cursor,m.id)})
  }
  const mid=m.shown[i]
  const v=list[i-1],next=list[i]
  const scopeName=m.id?code(m.s.cards[m.id-1]):'全公司'
  return `<div class="ofForecastResult"><div><small>${i?'推演第 '+i+' / '+list.length+' 步':'当前进度'} · D${P.pad(mid.day)}　/　${scopeName}</small>
  <h3>${i?e(v.row.label):'起点 · #'+m.base[1]}</h3>
  <p>${i?e(v.row.detail):'移动时间线查看每一笔办理结果。'}</p></div>${i?badge(v):''}</div>`+
   mid.stats+actions(btn('pilotMove:-1','← 上一步','',!i?'disabled':''),btn('pilotMove:1','下一步 →','',!next?'disabled':''),
   next?btn('pilotJump:'+list.length,'到终点','flat'):'',i?btn('pilotFork:'+i,'从这里另开账套 ↗','main'):'')
 }
 function projection(id){
  const m=loadPlan(id,mode()),len=m.steps.length
  const halt=m.halted
  const pause=halt?row('go:'+halt.to,'需要手工核对 · '+e(halt.label),reason(halt)):len===240?hint('本次展示前 240 步。可从终点另开分支继续。'):''
  if(!len)return pause||none(id)
  const days=m.steps.flatMap(({row:r},i)=>!i||r.day!==m.steps[i-1].row.day?[btn('pilotJump:'+(i+1),'D'+r.day+'　#'+r.seq,'flat')]:[])
  const names=mode()==='sell'?'无订单的新款模拟售出一件，按齐料、合格、已收付的情境试算。':'只处理存量单据，不主动新增试购。未上架的新批次按库存结账。'
  return panel('从第 '+m.base[1]+' 笔往后推演',hint(names+' 仅为合成推演，原账套不变。')+
   actions(btn('pilotPlay',m.playing?'暂停推演':'播放推演','ofPilotPlay'),btn('pilotRate',m.speed+'×','quiet','aria-label="切换推演速度"'),btn('pilotJump:0','当前进度','flat'),...days)+form('pilotPlan',lanes(m)+'<div class="ofForecastPoint"></div>','','pilotPlan')+pause,
   actions(btn('pilotExport','明细 ↓'),btn('pilotIndex',len+' 步清单 ↗')),'ofForecastPlot')+
   split(panel('起点与终点',beforeAfter(m.s,m.copy)||hint('数量与金额没有变化。')),panel('推演假设',hint('未知回执按原号查回成功，退件按完好收货，隔离件按修复放回。需要人为判断的提案、协查与活动留在原单。')+
   hint('先拖动时间线，再从选中位置另开分支。可以用经营对照检查两份账套的差异。')+go(target(id,'steps'),'逐笔选择结果 ↗','flat')),'equal')
 }
 function pick(i){
  const m=model
  P.must(m?.s===U.state&&i>=0&&i<=m.steps.length)
  const pct=i/m.steps.length*100,host=one('.ofFuturePath'),current=m.steps[i-1]?.cmd.id||0
  if(screen)screen.elapsed=0
  m.index=i
  for(const label of all('.ofFuture [data-lane]'))label.classList.toggle('lime',+label.dataset.lane===current)
  for(const [n,item] of all('i',host).entries()){
   item.classList.toggle('prior',n<i);item.classList.toggle('present',n+1===i)
  }
  one('input',host).value=i;one('b',host).style.left=pct+'%'
  one('polyline.chosen',host).style.clipPath='inset(0 '+(100-pct)+'% 0 0)'
  one('.ofForecastPoint').innerHTML=resultAt(m)
  const bar=one('input',host)
  bar.setAttribute('aria-valuetext',i?'第 '+i+' 步，'+m.steps[i-1].row.label:'当前进度')
  if(screen)beam(screen,0)
 }

 function beam(p,progress){
  const m=p.m,from=m.lanePoints[m.index],to=m.lanePoints[m.index+1]
  const visible=progress>0&&!!to&&m.playing&&!calm()
  p.line.style.opacity=p.dot.style.opacity=visible?Math.min(progress*6,1):0
  if(!visible)return
  const t=.5-Math.cos(Math.PI*progress)*.5
  const point=k=>from.map((v,i)=>v+(to[i]-v)*k)
  const [x,y]=point(t),[a,b]=point(Math.max(0,t-.56))
  p.dot.style.left=x+'%';p.dot.style.top=y+'px'
  for(const [k,v] of Object.entries({x1:a*10,y1:b,x2:x*10,y2:y})){
   p.ink.setAttribute(k,v);p.line.setAttribute(k,v)
  }
 }
 function pause(){
  if(!screen)return
  const p=screen
  p.m.playing=false;p.elapsed=0
  p.button.textContent='播放推演'
  p.clock.sync()
  beam(p,0)
 }
 function playPlan(m){
  const box=one('.ofForecastPlot'),track=one('.ofFuturePath')
  const p=screen={m,button:one('.ofPilotPlay'),line:one('.ofGuidePulse'),ink:one('#ofGuideLight'),dot:one('.ofGuideDot'),elapsed:0}
  const manual=ev=>{if(!ev.target.closest('[data-of="pilotPlay"],[data-of="pilotRate"]'))pause()}
  for(const k of ['pointerdown','focusin','click'])box.addEventListener(k,manual,true)
  p.clock=U.playbackClock(track,()=>m.playing,dt=>{
   const len=m.steps.length,hold=m.index===len?4050:m.index?2380:1350
   p.elapsed+=dt*m.speed
   if(p.elapsed>=hold)pick(m.index===len?0:m.index+1)
   else beam(p,Math.max(0,(p.elapsed/hold-.4)/.6))
  },{minFrame:26})
  return ()=>{p.clock.dispose();screen=null}
 }
 command('pilotPlay',()=>{
  const p=screen
  if(p.m.playing)return pause()
  p.m.playing=true;p.button.textContent='暂停推演'
  if(p.m.index===p.m.steps.length)pick(0)
  p.clock.sync()
 })
 command('pilotRate',(_,el)=>{
  const list=[1,2,4,.75]
  model.speed=list[(list.indexOf(model.speed)+1)%list.length]
  el.textContent=model.speed+'×'
 })
 watch('pilotPlan',f=>{if(screen)pause();pick(f.n('point'))})
 submit('pilotPlan',()=>{})
 command('pilotMove',([z])=>pick(model.index+(+z)))
 command('pilotJump',([i])=>{dismiss();pick(+i)})
 command('pilotIndex',()=>{
  const m=model
  const host=pane('推演步骤',m.steps.map(({cmd,row:r},i)=>row('pilotJump:'+(i+1),'#'+r.seq+'　'+e(r.label),'D'+r.day+' / '+O.roles[r.by]+'　'+e(r.detail),tag((i+1)+'',m.index===i+1?'lime':''))).join(''),'点击任一步查看当时结果','wide')
  one('[data-of="pilotJump:'+m.index+'"]',host)?.scrollIntoView({block:'center'})
 })
 command('pilotExport',()=>csv('推演-未入账',[
  ['仅模拟','营业日','批次','办理岗','步骤','单据','假设'],
  ...model.steps.map(({cmd,row:r,why,label})=>[r.seq,r.day,cmd.id?code(model.copy.cards[cmd.id-1]):'全公司',O.roles[r.by],label,r.label+' '+r.detail,why])]))
 command('pilotFork',([i])=>{
  const m=model,step0=m.steps[i-1]
  P.must(step0&&m.s===U.state)
  pane('从第 '+i+' 步接手',pair('新增凭证',i+' 笔')+hint(e(step0.row.label)+'　'+e(step0.row.detail))+
   form('pilotFork:'+i,input('独立账套名','name','带练 '+U.bookCount+' · #'+step0.row.seq,'','maxlength="38"')+tick('确认以模拟办理结果另开账套，保留原进度','ok'),'创建分支并接手'),'模拟推演　/　原账套不变')
 })
 submit('pilotFork',(f,[n])=>{
  const m=model
  P.must(m.s===U.state&&B.int(+n,1,m.steps.length)&&f.check('ok'),'请确认用当前推演结果另开分支。')
  const run=O.file(m.copy,m.base[1]+(+n))
  U.fork({scenario:U.scenario,run},f.v('name'))
  navigate('story:here:'+run.events.length,false,false)
 })
 page('coach',()=>{
  const s=U.state,k=U.path[2]==='plan'?'plan':'steps',id=scope(),opt=mode()
  const controls=actions(select('范围','scope',[[0,'全公司'],...s.cards.map(c=>[c.id,e(c.d.name)+' · '+code(c)])],id,'data-guide="scope"'),
    select('无订单新款','mode',[['sell','试购一件'],['close','只办存量']],opt,'data-guide="mode"'))
  return heading('经营带练','本机推演　/　逐笔重算',controls)+tabs([['steps','逐步接手'],['plan','推演到结账']],k,'coachView')+
   (k==='plan'?projection(id):desk(id))
 },()=>{
  const f=()=>{
   const id=+one('[data-guide=scope]').value,k=one('[data-guide=mode]').value
   navigate(route(id,U.path[2]==='plan'?'plan':'steps',k))
  }
  for(const item of all('[data-guide]'))item.addEventListener('change',f)
  const stop=one('.ofFuturePath')?playPlan(model):null
  return ()=>{
   stop?.()
   session=null
   if(!U.root.open||model?.s!==U.state||U.path[0]!=='coach')model=null
  }
 })
 command('coachView',([k])=>navigate(target(scope(),k)))
})()
