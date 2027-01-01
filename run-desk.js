// Guided mode uses the same controls and records as the individual workstations.
// No clock, hover, tour or opening of a link is allowed to sign a document.
const RunDesk=(()=>{
 const {mount,btn,submit,input,pair,actions,ack,history,csv}=PilotUI
 const {money,sizes:skus}=OrderBook,fmt=n=>money(n*100),safe=Studio.safe
 const key='mngata.prototype.v1:'+location.pathname
 const steps=['立项','封样','备料','排期','生产','上新','成交','收付','复盘']
 const roles=['商品企划','设计版房','计划采购','生产计划','生产制造','渠道运营','订单履约','财务审核','经营管理']
 const versions=['沿用历史','加深中码','偏宽松码']
 const zero=n=>String(n).padStart(2,'0')
 const openFresh=()=>'<a class="odLink" href="#prototype" target="_blank" rel="noopener">另开空白演练 ↗</a>'
 let lastSaved='',log=[],lot=RunBook.state([]),warn='',restoreProblem=false,loading=false,queued=false
 let recipe=null,packs=[],decision=null,transfer=null,prior=[]
 const started=()=>log.length>0
 const active=()=>lot.status==='active'
 const locked=()=>['applied','active'].includes(lot.status)
 const dispatched=()=>!!lot.step
 const awaitingStock=()=>started()&&!lot.ready
 const sampleOK=()=>checks[0].slice(0,3).every(Boolean)
 const productionStatus=()=>lot.ready?'已入库':lot.step===4?lot.good+' / 180 件':RunBook.plans[lot.step]
 const titleBar=(caption,title,links='')=>`<div class="odHeading"><div><span>YW-01　/　${caption}</span><h2>${title}</h2></div><div class="odTools">${links}</div></div>`
 const foot=(label,extra='')=>`<div class="odFooter"><span>${warn||label}</span>${extra}${btn('hub','整款进度 ↗')}</div>`
 const pendingOrder=()=>packs.at(-1)?.status==='pending'?packs.at(-1):null
 const currentPack=()=>packs.find(p=>p.id===batch.listing&&p.status==='published')
 const canSell=()=>!!(lot.ready&&batch.listed&&currentPack()&&priceReview().approved&&batch.photo)
 const nextReview=()=>ReviewDesk.progress().find(r=>r.sale&&r.step!==4)
 const draftOK=()=>Studio.draft.verified&&Studio.draft.channel===0&&Studio.draft.include.some(Boolean)&&Studio.draft.title.trim()&&Studio.draft.approved===Studio.copyText()
 const rateList=()=>Ops.materials().map(x=>x.rate)
 const link=(where,task=true)=>{dialog.close();jump(where,{task})}
 function toolAt(i){
  dialog.close()
  if(i==='sample')return sopView(Math.max(0,checks[0].indexOf(false)))
  if(i==='copy'){Studio.draft.channel=0;openTool(0);return jump('bench',{task:true})}
  if(i==='doc'){Studio.docs.row=3;openTool(4);return jump('bench',{task:true})}
  if(i==='price'){setCase(2);return jump('examples',{task:true})}
  if(i==='board'){jump('cockpit',{task:true});return Ops.ledgerView()}
  if(i==='daily'){CaseLab.useLedger(true);goDemo(8);return}
  goDemo(i)
 }
 function submitEvent(c){
  const next=[...log,c]
  const changed=RunBook.state(next)
  log=next
  lot=changed
  if(c.type==='apply'){OrderDesk.retain();batch.feedback=false}
  updateWorld()
 }
 function updateWorld(){
  if(locked()){
   if(Ops.s.mix!==lot.mix)Ops.chooseMix(lot.mix)
   Ops.loadRates(lot.rates)
  }else if(lot.status==='rework')Ops.loadRates(rateList())
  $$('.planLegend button').forEach(b=>b.disabled=locked())
  const note=$('#cost .millPrice span')
  note.textContent=locked()?'单件基础成本 · 首单锁价':'单件基础成本'
  $('#planning .planLegend').classList.toggle('isFixed',locked())
  if(dispatched()){
   const plan=Ops.propose(lot.rush,lot.mode)
   Ops.update(plan)
   batch.planned=true
   $$('#schedule .millRush button,#schedule .millFix button').forEach(b=>b.disabled=true)
   $('#schedule .millDecision .opAction').textContent='查看工单 →'
  }
  Ops.inspection.refresh()
  Ops.update({productionStage:lot.step,reported:lot.good,lotStatus:lot.status})
  renderMap()
  refresh()
 }
 function updateDoor(){
  const b=$('#runDoor')
  b.hidden=false
  document.body.classList.toggle('isRunning',started())
  if(!started())return
  const at=nextStage()
  const status=at>8?'已复盘':'进度 '+(at+1)+'/9'
  const name=b.querySelector('span')
  if(name.textContent===status)return
  name.textContent=status
  b.title='整款实操 · '+(steps[at]||'已复盘')
  b.setAttribute('aria-label',b.title)
  b.style.setProperty('--run',Math.round(at/9*100)+'%')
 }
 function snap(){
  const {title,verified,include,approved}=Studio.draft
  const {rush,strategy,ad,loss,lead,budget}=Ops.s
  return {log,run:OrderDesk.snapshot().prefix,plan:{rush,strategy,ad,loss,lead,budget},packs,decision,transfer,prior,sample:SampleRoom.snapshot(),
   qc:Ops.inspection.rounds(),checks:checks.slice(0,2),parts:[...selectedParts],values,
   flags:{discrepancy:priceGate.discrepancy,pending:priceGate.pending,planned:batch.planned,approved:batch.discountOK,listed:batch.listed,listing:batch.listing,feedback:batch.feedback},
   draft:{title,verified,include,approved},recipe:batch.photo?.recipe||recipe}
 }
 function refresh(){
  if(loading||!started())return
  updateDoor()
  if(!warn)try{
   const data=JSON.stringify(snap())
   if(data!==lastSaved){sessionStorage.setItem(key,data);lastSaved=data}
  }
  catch{warn='无法写入标签页缓存，请在关闭前导出记录。'}
 }
 function scheduleSave(){
  if(!started()||loading||queued)return
  queued=true
  queueMicrotask(()=>{queued=false;refresh()})
 }
 function media(){
  if(!recipe)return
  ensureMedia()
  if(mediaState!=='ready')return
  const c=productPhoto(recipe)
  settings={...c.recipe}
  setBatchPhoto(c)
  recipe=null
  if(tool===3)updateEditor()
  renderStep();renderMap()
  if(!loading)updateDoor()
 }
 // The saved crop is already part of the signed pack. A slow decode is not
 // a missing photo or a changed submission. Resume only the still-open view.
 function restoringPhoto(resume){
  if(!recipe||restoreProblem)return false
  const failed=mediaState==='failed',route=location.hash
  const ui=mount(titleBar('云纹外套　/　YW-01','恢复已选主图')+
   `<div class="rnWide"><p role="status">${failed?'未能加载样衣素材，已保留原构图和上架记录。':'正在按原构图还原主图…'}</p>
   ${actions((failed?btn('retryPhoto','重新载入',true):'')+btn('archive','整款进度 ↓'))}</div>`,key=>{
    if(key==='retryPhoto'){loadMedia();resume()}
    else if(key==='archive')archive()
   })
  if(!failed)mediaPending.then(()=>{
   if(dialog.open&&ui.root.isConnected&&route===location.hash)resume()
  })
  return true
 }
 function checkPhoto(p){
  return p&&[p.scene,p.look,p.ratio].every(n=>Number.isInteger(n)&&n>=0&&n<=2)&&Number.isFinite(p.shift)&&p.shift>=0&&p.shift<=100&&
   typeof p.lock==='boolean'&&Number.isFinite(p.zoom)&&p.zoom>=minZoom(p.look)&&p.zoom<=180
 }
 function validateSnapshot(x,store,issued){
  const r=RunBook.state(x.log),u=x.plan,f=x.flags,dr=x.draft
  const valid=(ok)=>{if(!ok)throw Error('记录与原单不一致。')}
  const bool=a=>typeof a==='boolean'
  const list=(v,n)=>Array.isArray(v)&&v.length===n&&v.every(bool)
  valid(x.log.length&&typeof x.run==='string'&&/^[A-Z0-9]{8}$/.test(x.run))
  // The order journal gets a stable prefix on enrolment, even before the first sale.
  valid(x.run===store.prefix&&(!store.lockedMix||r.ready))
  valid([0,60,120].includes(u.rush)&&['顺延','外协','分批'].includes(u.strategy))
  valid([u.ad,u.loss,u.lead,u.budget].every(n=>Number.isInteger(n)&&n>=0&&n<=60000)&&u.lead>0&&u.lead<=14)
  valid(u.ad<=200&&u.loss<=120)
  valid(Array.isArray(x.checks)&&x.checks.length===2&&x.checks.every(row=>list(row,4)))
  valid(Array.isArray(x.parts)&&new Set(x.parts).size===x.parts.length&&x.parts.every(i=>[0,1,2].includes(i)))
  valid(Array.isArray(x.values)&&x.values.length===3&&x.values.every(n=>Number.isFinite(n)&&n>=0&&n<=999999)&&x.values[0]>=x.values[1])
  valid([f.planned,f.approved,f.listed,f.feedback,f.discrepancy].every(bool)&&(f.pending===null||Number.isFinite(f.pending)&&f.pending>=0&&f.pending<=999999))
  valid(typeof f.listing==='string'&&(f.listed||!f.listing))
  valid(!x.recipe||checkPhoto(x.recipe))
  valid(list(dr.include,4)&&bool(dr.verified)&&typeof dr.title==='string'&&dr.title.length<=24&&typeof dr.approved==='string'&&dr.approved.length<1024)
  valid(Array.isArray(x.packs)&&new Set(x.packs.map(p=>p.id)).size===x.packs.length)
  for(const p of x.packs){
   valid(r.ready&&typeof p.id==='string'&&/^[A-Z0-9]{8}$/.test(p.id)&&['pending','rejected','published','superseded'].includes(p.status))
   valid(p.status!=='pending'||p===x.packs.at(-1)&&!f.listed)
   valid(typeof p.copy==='string'&&p.copy.length>0&&p.copy.length<1024&&Number.isSafeInteger(p.price)&&p.price>0)
   valid(typeof p.signature==='string'&&Number.isSafeInteger(p.qty)&&p.qty>0&&p.qty<=240)
   const [costs,text,verified,photo,units]=JSON.parse(p.signature)
   valid(text===p.copy&&verified===true&&checkPhoto(photo))
   valid(Array.isArray(costs)&&costs.length===3&&costs.every(v=>Number.isFinite(v)&&v>=0&&v<=999999))
   valid(Math.round((costs[0]-costs[1])*100)===p.price&&p.price>=Math.round(costs[2]*100))
   valid(Array.isArray(units)&&units.length===4&&units.every((v,i)=>Number.isSafeInteger(v)&&v>=0&&v<=RunBook.mixes[r.mix][i]))
   valid(units.reduce((sum,v)=>sum+v,0)===p.qty)
  }
  if(f.listed){
   const pack=x.packs.at(-1)
   valid(pack&&pack.id===f.listing&&pack.status==='published'&&x.recipe&&f.approved&&!f.discrepancy&&f.pending===null)
   const [costs,,,photo]=JSON.parse(pack.signature)
   valid(costs.every((v,i)=>v===x.values[i])&&Object.keys(photo).every(k=>photo[k]===x.recipe[k]))
  }
  valid(!x.decision||validateDecision(x.decision))
  valid(!x.sample||SampleRoom.valid(x.sample))
  valid(!x.transfer||validTransfer(x.transfer)&&x.transfer.version===x.decision?.version&&x.transfer.choice===x.decision.choice)
  valid(x.prior===undefined||Array.isArray(x.prior)&&x.prior.every(validTransfer))
  valid(!r.step||issued&&u.strategy===r.mode&&u.rush===r.rush)
  valid(Array.isArray(x.qc)&&(!x.qc.length||r.ready))
  let prev
  for(const row of x.qc){
   valid(Array.isArray(row)&&row.length===4&&row.every((n,i)=>[1,2,3].includes(n)&&(prev?.[i]!==1||n===1)))
   prev=row
  }
  return r
 }
 function restore(){
  const x=JSON.parse(Ops.readJournal(key,'prototype')||'null')
  if(!x)return
  const r=validateSnapshot(x,OrderDesk.snapshot(),SupplyDesk.snapshot().issued),u=x.plan,f=x.flags,dr=x.draft
  loading=true
  Ops.inspection.restore(x.qc)
  log=x.log;lot=r;packs=x.packs;decision=x.decision;transfer=x.transfer;prior=x.prior||[]
  RunFollow.validate(allTransfers(),OrderDesk.followSales(),CashDesk.summary().docs)
  if(allTransfers().some(t=>t.season!==undefined))cycles()
  if(x.sample)SampleRoom.restore(x.sample)
  Ops.update({...Ops.propose(u.rush,u.strategy),ad:u.ad,loss:u.loss,lead:u.lead,budget:u.budget,
   price:x.values[0],discount:x.values[1],floor:x.values[2]})
  Object.assign(Studio.draft,{title:dr.title,verified:dr.verified,approved:dr.approved,include:dr.include})
  x.checks.forEach((row,i)=>checks[i].splice(0,4,...row))
  selectedParts.clear()
  for(const i of x.parts)selectedParts.add(i)
  priceGate.pending=f.pending
  priceGate.discrepancy=f.discrepancy
  Object.assign(batch,{planned:f.planned,discountOK:f.approved,listed:f.listed,listing:f.listing,feedback:f.feedback})
  recipe=x.recipe
  media()
  updateWorld()
  renderStep()
  loading=false
  refresh()
 }
 function entry(){
  const i=nextStage()
  return `<button class="rnEntry" data-run-open="hub" aria-haspopup="dialog">
   <span><b>整款实操 ↗</b><small>${started()?i===9?'本轮已复盘':roles[i]+' · '+steps[i]:'从首单立项到回款'}</small></span>
   <span class="rnMini" aria-hidden="true">${steps.map((s,k)=>`<i class="${k<i?'done':k===i?'now':''}"></i>`).join('')}</span>
   <strong>${zero(Math.min(i+1,9))} / 09</strong></button>`
 }

function blockers(){
  const t=OrderDesk.snapshot(),po=SupplyDesk.snapshot(),cash=CashDesk.summary()
  if(restoreProblem)return {i:0,text:'存档需要核对',action:'查看详情',go:project}
  if(!active())return {i:0,text:lot.status==='applied'?'待审批':lot.status==='rework'?'退回重报':'待立项',action:lot.status==='applied'?'审核立项':'编制首单',go:project}
  if(!sampleOK())return {i:1,text:'资料与样衣待核',action:'核对样衣',go:()=>toolAt('sample')}
  if(!po.issued)return {i:2,text:SupplyDesk.status(),action:'继续备料',go:SupplyDesk.show}
  if(!batch.planned)return {i:3,text:'等待签排',action:'核对产能',go:()=>link('schedule')}
  if(!lot.ready)return {i:4,text:productionStatus(),action:'办理工单',go:factory}
  if(pendingOrder())return {i:5,text:'上架待回查',action:'查原申请',go:publish}
  if(t.heldSizes.length||t.rows.some(r=>r.audit==='review'))return {i:6,text:'盘点待确认',action:'核对盘点',go:OrderDesk.takeStock}
  if(t.live)return {i:6,text:t.live+' 笔未结',action:'继续跟单',go:()=>OrderDesk.show('work')}
  if(!canSell()&&!t.done)return {i:5,text:'物料与报价待核',action:'组装上架包',go:publish}
  if(!t.done)return {i:6,text:'等待首笔成交',action:'按上架价建单',go:()=>OrderDesk.show('new')}
  if(po.step!==5)return {i:7,text:'采购待核账',action:'核对采购款',go:SupplyDesk.show}
  if(cash.blocked||cash.open)return {i:7,text:cash.blocked?'流水需核对':cash.open+' 笔待核销',action:'核对收付',go:()=>CashDesk.show()}
  if(t.damaged)return {i:8,text:t.damaged+' 件退件隔离',action:'处置退件',go:()=>OrderDesk.show('quarantine')}
  if(Ops.s.hold)return {i:8,text:'首批仍有 '+Ops.s.hold+' 件隔离',action:'逐件复检',go:()=>Ops.inspection.view(true)}
  if(t.fresh.length)return {i:8,text:'复检通过待补录',action:'补录合格件',go:()=>OrderDesk.show('ledger')}
  if(nextReview())return {i:8,text:'售后反馈待签收',action:'复核原单',go:()=>ReviewDesk.open(nextReview().id)}
  if(!isSigned())return {i:8,text:decision?'有新增记录':'待签收',action:'签收经营结果',go:report}
  if(!isAccepted())return {i:8,text:'下轮任务待接收',action:'办理下一岗',go:handoff}
  return {i:9,text:'已完成',action:'查看复盘',go:report}
 }
 const nextStage=()=>blockers().i
 function nodes(){
  const po=SupplyDesk.snapshot(),t=OrderDesk.snapshot(),cash=CashDesk.summary()
  const plan=Ops.s
  return [
   ['首批立项',lot.status==='applied'?'待审批':active()?fmt(lot.budget):'240 件','核对分码、用料和首单投入，单独保留追单预算。',project],
   ['封样 V3',sampleOK()?'已封样':'三处细节','核对领型、三副盘扣和下摆云纹。选完三处后确认交接。',()=>toolAt('sample')],
   ['原料备齐',po.issued?'已发料':po.sets+' / 180 件','已备 60 件。按库存核算剩余 180 件用料，验收短到和退供。',SupplyDesk.show],
   ['产能与交期',(batch.planned?'核准 ':'试排 ')+'D'+plan.day,'选择同款插单量和交付办法，复核外协成本与首批预算。',()=>link('schedule')],
   ['车间与入库',productionStatus(),'核对缸号、首件与报工包，分开处理过程返修和终检隔离。',factory],
   ['渠道上新',canSell()?currency(charge()):pendingOrder()?'待回查':'核对上架包','合并主图、成分报告、文案和价格审批，核对模拟渠道回执。',publish],
   ['订单履约',t.done+' 结 / '+t.live+' 在途','按活动价接单。锁库、发运、签收和退换货都通过原单办理。',()=>OrderDesk.show(t.live?'work':t.done?'ledger':'new')],
   ['收付核销',po.step===4?'采购待核账':cash.open+' 笔待办','逐笔匹配采购应付和平台结款，部分到账只核销本次金额。',()=>CashDesk.show()],
   ['经营复盘',isAccepted()?'已交接':isSigned()?'待接收':'待审核','区分经营贡献与现金流。处理隔离和反馈后，交下轮负责人接收。',report]
  ]
 }
 function hub(j){
  if(mediaState==='loading'&&restoringPhoto(()=>hub(j)))return
  const current=blockers(),at=current.i,n=Number.isInteger(j)?j:Math.min(8,at)
  const parallel=StationDesk.pendingJobs().length
  const rows=nodes(),[headline,stat,note,go]=rows[n]
  const t=OrderDesk.snapshot(),p=SupplyDesk.snapshot(),cash=CashDesk.summary()
  const showCost=lot.step>0?lot.cost+lot.extra:lot.cost||240*Ops.s.cost
  const available=n<=4?(lot.ready?240-Ops.s.hold:0):t.available
  const numbers=n<5?[['首单投入',fmt(showCost)],['现料可做',p.issued?'180 件':p.sets+' 件'],['已放行',available+' 件']]:
   [['可售',available+' 件'],['已结贡献',money(t.contribution)],['净收付',money(cash.net)]]
  const row=(i)=>`<button type="button" class="rnStep ${i<at?'complete':i===at?'here':''}" data-pilot="step:${i}" aria-pressed="${i===n}" ${i===at?'aria-current="step"':''}>
   <i>${i<at?'✓':zero(i+1)}</i><span>${steps[i]}</span></button>`
  const a=n===at||at===9&&n===8
  const blocked=n>at&&n!==5&&n!==7
  const aux=[
   ['查看用料','cost'],['核对成分','doc'],['物料核价','cost'],['采购核料','po'],['逐件复检','qc'],
   ['查看上新泳道','swim'],['查看成交复盘','ledger'],['核对采购单','po'],['按单复盘','board']
  ][n]
  const panels=`<div class="rnBrief">
    <div class="rnMark"><span>云纹外套</span><b>YW-01</b><span>首单 01　·　云白</span></div>
    <div class="rnFigures">${numbers.map(([k,v])=>pair(k,v)).join('')}</div></div>`
  const after=at===9&&n===8&&RunFollow.openItems(allTransfers()).at(-1)
  const hint=after?after.team+' · '+after.label:blocked?'先完成'+steps[at]+' · '+current.text:n===at?current.text:stat
  const main=after?after.label:blocked?current.action:a?current.action:'进入'+steps[n]
  mount(`<div class="rnHub">
    ${titleBar('整款实操　·　本机模拟','从首单到回款',started()?btn('queue',(parallel?'并行待办 ':'岗位待办 ')+(tasks().length+parallel)+' ↗'):'')}
    <div class="rnSteps" aria-label="整款进展">${steps.map((_,i)=>row(i)).join('')}</div>
    <div class="rnScene">${panels}<section class="rnNow">
     <div class="odCap"><span>${zero(n+1)}　/　${roles[n]}</span><b>${safe(hint)}</b></div>
     <h3>${headline}</h3><p>${note}</p>
     <div class="odActions">${btn('go',main+' →',true)}${!blocked?btn(aux[1],aux[0]+' ↗'):btn('hub','回到当前进度')}<button data-ws-from="pilot" data-ws-open="${['18-02','15-03','11-05','16-02','17-03','01-02','10-04','12-05','18-03'][n]}" aria-haspopup="dialog">岗位实操 ↗</button></div>
    </section></div>
    <div class="odFooter"><span>${warn||(!started()?'从现有模拟资料开始，立项后按单办理。':'本轮保存在本标签页 · '+(after?'首单已完成 · 交付待跟进':current.text))}</span>
     ${btn('season','续单经营 ↗')+btn('scenes','从情境开始 ↗')}
     ${started()?btn('log','交接记录 ↗')+btn('archive','整款进度 ↓')+(StationDesk.hasRecords()?btn('kit','整机交接 ↗'):'')+openFresh():btn('load','载入进度 ↗')}
    </div></div>`,key=>{
    if(key.startsWith('step:'))return hub(Number(key.slice(5)))
    if(key==='go')return after?follow(after.i):(blocked||a?current.go:go)()
    if(key==='qc')return lot.ready?Ops.inspection.view():factory()
    return navigate(key)
  })
 }
 function navigate(key){
  switch(key){
   case 'hub':return hub()
   case 'queue':return queue()
   case 'follow':return follow(allTransfers().length-1)
   case 'log':return trail()
   case 'cost':case 'schedule':case 'swim':case 'planning':return link(key)
   case 'doc':case 'price':case 'copy':case 'sample':case 'daily':case 'board':return toolAt(key)
   case 'qc':return Ops.inspection.view()
   case 'project':return project()
   case 'po':return SupplyDesk.show()
   case 'publish':return publish()
   case 'orders':return OrderDesk.show('new')
   case 'ledger':return OrderDesk.show('ledger')
   case 'factory':return factory()
   case 'cash':return CashDesk.show()
   case 'report':return report()
   case 'archive':return archive()
   case 'kit':return StationDesk.progress()
   case 'load':return chooseFile()
   case 'scenes':return scenes()
   case 'season':return SeasonDesk.open()
   case 'handoff':return handoff()
   case 'next':return blockers().go()
  }
 }
 function tasks(){
  const rows=RunQueue.collect({lot,follows:RunFollow.openItems(allTransfers()),stage:blockers(),canSell:canSell(),proposal:packs,pending:pendingOrder(),missing:packChecks().find(x=>!x[2])})
  if(allTransfers().some(RunFollow.enabled))rows.push(...SeasonSource.jobs(cycles()))
  return rows
 }
 function queue(restore){
  if(!started())return hub()
  if(mediaState==='loading'&&restoringPhoto(()=>queue(restore)))return
  const extra=StationDesk.pendingJobs()
  RunQueue.view([...tasks(),...extra],{title:titleBar,prefix:OrderDesk.snapshot().prefix,restore},(k,focus)=>{
   const [type,id]=k.split(':')
   if(type==='mx'){
    const list=content.querySelector('.rnInbox')
    return StationDesk.openPending(extra.find(row=>row.k===k),()=>{
     if(dialog.open&&list.isConnected)queue(focus)
    })
   }
   switch(type){
    case 'season':return SeasonDesk.show(+id,k.split(':')[2],+k.split(':')[3])
    case 'follow':return follow(+id)
    case 'line':return factory(+id)
    case 'bin':return OrderDesk.takeStock(+id)
    case 'sale':return OrderDesk.show(+id)
    case 'repair':return OrderDesk.show('quarantine',+id)
    case 'feedback':return ReviewDesk.open(id)
    case 'cash':return CashDesk.show(id)
    case 'release':return OrderDesk.show('ledger')
    case 'qc':return Ops.inspection.view(true)
    case 'po-bill':return SupplyDesk.show()
    case 'photo':return toolAt(6)
    default:return navigate(k)
   }
  })
 }
 const projectBlocked=()=>restoreProblem||(!started()&&(OrderDesk.snapshot().lockedMix||batch.listed||Ops.inspection.rounds().length||priceGate.timeout))
 const canPropose=()=>!locked()&&!projectBlocked()
 function project(){
  if(projectBlocked()){
   mount(`${titleBar('首批立项','保留当前单据')}<div class="rnWide"><p>${restoreProblem?'本轮记录未通过校验。请另开空白演练，或载入此前保存的进度。':'这里已办理过上架、库存或复检。另开一个标签页从立项开始，原有单据照常保留。'}</p>${openFresh()}</div>`,()=>{})
   return
  }
  const editable=!locked(),review=lot.status==='applied',po=SupplyDesk.snapshot()
  const rates=locked()?lot.rates:rateList()
  if(editable&&po.step)rates.splice(0,3,...po.rates)
  const cost=RunBook.amount(rates)*240,extra=active()?Ops.s.extra:0
  const start=lot.mix??Ops.s.mix??0
  const mix=`<label>尺码深度<select name="mix">${versions.map((v,i)=>`<option value="${i}" ${i===start?'selected':''}>${v}</option>`).join('')}</select></label>`
  const increase=active()&&!lot.step&&cost+extra>lot.budget
  const gap=cost+extra-(lot.budget||36000)
  const first=editable?lot.status==='rework'?'修订首单':'编制首单':review?'经营审批':'首单预算'
  const budget=editable||increase?input(increase?'追加后的预算（元）':'首批预算上限（元）','budget',increase?cost+extra:lot.budget||36000):''
  const author=review?submit('批准立项','approve')+btn('reject','退回重报'):editable?submit('提报审批','apply')+btn('cost','修改用料 ↗'):
   increase?submit('确认核增额度','extend')+btn('schedule','更改排程 ↗'):btn('next','继续办理 →',true)+btn('planning','回看企划 ↗')
  const ui=mount(`${titleBar('首批 240 件　/　'+(review?'经营管理':'商品企划'),first)}
    <div class="odColumns"><aside><div class="odCap"><b>云白 · 分码</b><span>V3</span></div>
     <div id="rnMix" class="rnMix"></div>
     <div class="odFigures">${pair('基础成本 / 件',fmt(cost/240))}${pair('首单投入',fmt(cost))}${extra?pair('外协加价',fmt(extra)):''}
      ${!editable?pair('核准上限',fmt(lot.budget)):''}</div></aside>
    <form id="odForm" novalidate><h3>${review?'预算是否覆盖首单？':increase?'外协需要补批':'一款，四个尺码'}</h3>
     <p>${editable?'锁定本轮分码与五项单价，追单预算单独计算。'+(po.step?'原料沿用采购单价。':''):
      increase?'当前方案超出 '+fmt(gap)+'，可以调整交期或上调预算。':review?'审批后按本单价格核料。退回可以修改分码、预算和未锁定的报价。':'本轮已批。生产派工后，批次投入不再变化。'}</p>
     ${editable?mix:''}${budget}
     <div class="odSum"><span>预计预算余量</span><strong id="rnGap"></strong></div>
     ${actions(author)}</form></div>
    ${history(lot.trail.map(x=>[x.title,x.detail]))}
    ${foot('合成数据 · 首批 60 件已备，本次生产 180 件')}`,(key,{get,n})=>{
    if(['apply','approve','reject','extend'].includes(key)){
     const event={type:key}
     if(key==='apply')Object.assign(event,{rates,mix:+get('mix').value})
     if(key==='apply'||key==='extend')event.budget=n('budget')
     submitEvent(event)
     if(key==='approve'||key==='extend')return hub()
     return project()
    }
    return navigate(key)
  })
  function chart(){
   const vals=RunBook.mixes[editable?+ui.get('mix').value:start]
   $('#rnMix').innerHTML=vals.map((v,i)=>`<div style="--h:${v}%"><b>${v}</b><i></i><span>${skus[i]}</span></div>`).join('')
   const gap=(budget?ui.n('budget'):lot.budget)-cost-extra
   $('#rnGap').textContent=Number.isFinite(gap)?fmt(gap):'—'
   $('#rnGap').classList.toggle('rnAlert',gap<0)
  }
  ui.form.addEventListener('input',chart)
  chart()
 }
 function beforeMaterials(){
  if(!started())return false
  if(!active()){project();return true}
  if(!sampleOK()){hub();return true}
  return false
 }
 function beforePlan(){
  if(!started())return false
  if(beforeMaterials())return true
  if(!SupplyDesk.snapshot().issued){SupplyDesk.show();return true}
  if(dispatched()){factory();return true}
  if(lot.cost+Ops.s.extra>lot.budget){project();return true}
  return false
 }
 function beforeStock(){
  if(!active()||!sampleOK()||!SupplyDesk.snapshot().issued||!batch.planned)return hub()
  return factory()
 }

function inspectionNote(i){
  if(!started())return ''
  const {step,round,gauge,good,held}=lot
  if(!step)return '本批尚未下单生产。'+blockers().text+'，先完成'+steps[nextStage()]+'。'
  if(i===0&&step>1)return 'A 缸已开裁，B02、B03、B04 各 60 件，首件计入 B02。'
  if(i===1&&round)return '第 '+round+' 次首检，领高 '+gauge.high+' mm，扣位偏差 '+gauge.offset+' mm。'+(step===3?'已停线，等待纠正。':step===2?'工序已纠正，待复测。':'准予开线。')
  if(i===2&&step>=4)return '合格报工 '+good+' / 180 件，过程隔离 '+held+' 件。'+(lot.external?'B04 外协 60 件。':'三个裁片包均为自制。')
  if(i===3&&step<6)return '等待三包合格报工共 180 件，与 B01 已备的 60 件一起终检。'
  if(i===4&&step<7)return step===6?'236 件合格待签收，4 件盘扣偏位，隔离待修。':'尚未签收入库，不可锁库或出库。'
  if(i>=5&&step<6)return '待终检后按件登记异常。本批过程隔离与终检返修分别处理。'
  if(i===5&&step>=7)return '初检 4 件盘扣偏位，累计放行 '+(4-Ops.s.hold)+' 件，仍隔离 '+Ops.s.hold+' 件。'
  return ''
 }
 function factory(preferred){
  if(!active()||!sampleOK()||!SupplyDesk.snapshot().issued||!batch.planned)return hub()
  const i=Number.isInteger(preferred)?preferred:Math.max(0,lot.lines.findIndex(l=>l.done<60||l.bad!==l.fixed))
  const line=lot.lines[i],left=60-(line?.done||0),held=line?line.bad-line.fixed:0
  const current=lot.step
  const signed=current===7
  const plan=RunBook.mixes[lot.mix],err=lot.gauge
  const sizes=(nums)=>nums.map((v,j)=>`<span>${skus[j]}<b>${v}</b></span>`).join('')
  const needle=(label,x,d)=>`<div class="rnGauge"><span>${label}</span><div><i style="--level:${x}%"></i></div><strong>${d}</strong></div>`
  const intro=(title,note,body,buttons)=>`<h3>${title}</h3><p>${note}</p>${body}${actions(buttons)}`
  const pack=`<div class="rnSizes">${sizes(plan.map(n=>n/4))}</div>`
  function form(){
   if(!current)return intro('派工给生产','已确认排程。每包按首单配比裁剪，60 件成衣已备妥，另做 3 包。',`<div class="odFigures">
    ${pair('每包 / 60 件','B02、B03、B04')}${pack}
    ${pair('主线 / 外协',(180-Ops.s.external)+' / '+Ops.s.external+' 件')}
    ${pair('整批投入',fmt(lot.cost+Ops.s.extra))}</div>`,submit('确认派工','dispatch')+btn('schedule','重排产能 ↗'))
   if(current===1)return intro('核对缸号与裁片','领料单 PO-YW01-01 · A 缸。核对 3 包裁片和尺码配比。',`${pack}
     <div class="odFields"><label>扫描面料<select name="lot"><option value="0">A 缸 · 正常</option><option value="1">B 缸 · 混料</option></select></label>
      ${input('开裁总件数','qty',180)}</div>`,submit('开裁分包','cut')+btn('po','核对领料 ↗'))
   if(current===2)return intro(lot.round?'纠正后复测':'B02 首件确认','模拟公差 · 立领 50 ± 2 mm，扣位偏差不超过 2 mm。',`<div class="odFields">
      ${input('领高（mm）','high',50)}${input('扣位偏差（mm）','offset',1)}</div>
      <div class="rnMeasure">${needle('立领',50,'—')+needle('扣位',25,'—')}</div>`,submit('判定首件','gauge')+btn('defect','试一次超差'))
   if(current===3)return intro('首件超差，暂停开线','上轮实测领高 '+err.high+' mm，扣位偏差 '+err.offset+' mm。按偏差选纠正工序。',
    ack('复调领口模板','neck')+ack('重置扣位定位板','knot'),submit('交回复测','adjust')+practiceLink('firstpiece/'+err.high+'/'+err.offset,'在本机拟纠正单 ↗','仅带入两项模拟测值'))
   if(current===4){
    if(held)return intro(line.name+' · 隔离 '+held+' 件','复查针距并返修线迹。过程返修合格后再继续报工，不计入终检的四件隔离。',input('本次返修复检合格（件）','n',held),submit('确认复检','fix')+handlingLink(i,held))
    if(!left)return intro(line.name+' 已送终检','本包 60 件均已确认。可选择其他未结裁片包。',pack,btn('pick','下一包 →',true))
    return intro(line.name+' · '+line.team,'D'+line.day+' 计划完成，已报 '+line.done+' 件。分次登记时，只填本次完成数。',`${pack}<div class="odFields">
      ${input('本次完成（件）','n',left)}${input('其中隔离（件）','bad',0)}</div><p class="odCalc" id="lineCalc"></p>`,submit(line.team==='外协厂'?'确认外协交付':'登记报工','sew')+btn('partial','试一次分批与隔离'))
   }
   if(current===5)return intro('核对 240 件终检','按件号隔离 4 件盘扣偏位成衣。核准合格数与隔离数后，由仓库签收。',`<div class="rnFault">
    ${skus.map((s,k)=>`<span>${s} · 01-${237+k}</span>`).join('')}</div><div class="odFields">
    ${input('合格件数','good',236)}${input('隔离件数','bad',4)}</div>`,submit('送仓库核收','final'))
   const qty=240-Ops.s.hold
   const mask=signed?Ops.releaseMask():0
   const good=plan.map((n,i)=>n-1+OrderBook.bit(mask,i))
   if(!signed)return intro('分码入库','良品 236 件按尺码入库，余下 4 件单独保管。',`<div class="rnSizes">${sizes(good)}</div>`+ack('已核对四个尺码的良品和隔离件'),submit('签收入库','receive'))
   return intro('累计放行 '+qty+' 件',Ops.s.hold?'每个隔离件都能按件号返修。复检通过后核对库存补录。':'本批全部合格。可在成交复盘中查看分码库存。',`<div class="rnSizes">${sizes(good)}</div>`,btn('publish','核对上架包 →',true)+btn('qc','复检记录 ↗')+btn('ledger','分码库存 ↗'))
  }
  const rows=lot.lines.length?lot.lines:Array.from({length:3},(_,k)=>({name:'B0'+(k+2),done:0,fixed:0,bad:0,team:Ops.s.external&&k===2?'外协厂':'缝制组',day:Math.min(k+1+Ops.s.rush/60,Ops.s.day)}))
  const body=`<div class="rnWork">
    ${titleBar('MO-YW01-01　·　首批 240 件',current?RunBook.plans[current]:'计划派工',btn('log','交接记录 ↗'))}
    <div class="rnProcess">${['派工','裁片','首件','报工','终检','入库'].map((stage,k)=>{
     const on=[0,1,2,2,3,4,5,6][current]
     return `<span class="${k<on?'done':k===on?'now':''}">${stage}</span>`
    }).join('')}</div>
    <div class="odColumns">
     <aside><div class="odCap"><b>车间进度</b><span>另有 B01 已备 60 件</span></div>
      <div class="rnCount"><strong>${lot.good}</strong> / 180 件 <small>${lot.held?'过程隔离 '+lot.held+' 件':lot.good===180?'已完工':lot.step<4?'待开工':'待报 '+(180-lot.good)+' 件'}</small></div>
      <div class="rnBundles">${rows.map((l,j)=>{
       const bad=l.bad-l.fixed
       return `<button type="button" data-pilot="bundle:${j}" ${current===4?'':'disabled'} aria-pressed="${current===4&&i===j}">
        <span><b>${l.name}</b><small>D${l.day} · ${l.team}</small></span><span>${bad?'隔离 '+bad+' 件':l.done+' / 60'}</span>
        <i style="--done:${100*(l.done-bad)/60}%;--sent:${100*l.done/60}%"></i></button>`
      }).join('')}</div>
     </aside>
     <form id="odForm" novalidate>${form()}</form>
    </div>
    ${history(lot.trail.map(x=>[x.role+' · '+x.title,x.detail]),'工单履历')}
    ${foot('合成批次 · 齐套后才可派工') }</div>`
  const ui=mount(body,(key,{n,get,tick,form})=>{
   if(key.startsWith('bundle:'))return factory(Number(key.slice(7)))
   if(key==='pick')return factory()
   if(key==='partial'||key==='defect'){
    if(key==='defect'){get('high').value=55;get('offset').value=4}
    else{get('n').value=Math.min(left,36);get('bad').value=Math.min(left,2)}
    form.dispatchEvent(new Event('input'))
    return
   }
   const commands={
    dispatch:()=>({mode:Ops.s.strategy,rush:Ops.s.rush}),
    cut:()=>({qty:n('qty'),lot:n('lot')}),
    gauge:()=>({high:n('high'),offset:n('offset')}),
    adjust:()=>({neck:tick('neck'),knot:tick('knot')}),
    sew:()=>({i,n:n('n'),bad:n('bad')}),fix:()=>({i,n:n('n')}),
    final:()=>({good:n('good'),bad:n('bad')}),receive:()=>({confirm:tick('confirm')})
   }
   if(!Object.hasOwn(commands,key))return navigate(key)
   if(key==='dispatch'&&beforePlan())return
   submitEvent({type:key,...commands[key]()})
   return factory(lot.lines[i]?.bad>lot.lines[i]?.fixed?i:undefined)
  })
  function measure(){
   if(current===2){
    const values=[ui.n('high'),ui.n('offset')]
    $$('.rnGauge').forEach((node,k)=>{
     const delta=Math.abs(values[k]-(k===0?50:0))
     node.classList.toggle('bad',!(delta<=2))
     node.querySelector('i').style.setProperty('--level',Math.min(100,Number.isFinite(delta)?delta*20+6:0)+'%')
     node.querySelector('strong').textContent=delta<=2?'符合':'超差'
    })
   }
   if($('#lineCalc')){
    const a=ui.n('n'),b=ui.n('bad')
    $('#lineCalc').textContent=a>0&&a<=left&&b<=a?'本次可送 '+(a-b)+' 件，余 '+(left-a)+' 件未报':'请核对完成与隔离件数'
   }
  }
  measure();ui.form.addEventListener('input',measure)
 }

function packVersion(){
  return JSON.stringify([values,Studio.copyText(),Studio.draft.verified,batch.photo?.recipe,OrderDesk.snapshot().rows.map(r=>r.available)])
 }
 function packChecks(){
  const price=priceReview(),stock=OrderDesk.snapshot()
  return [
   ['成分凭证',Studio.draft.verified?'80% 羊毛 · 已核':'报告第 3 页',Studio.draft.verified,'doc'],
   ['主图',batch.photo?'已选用':recipe?'待恢复':'待制作',!!batch.photo,'photo'],
   ['详情文案',draftOK()?'检查通过':'待核对',!!draftOK(),'copy'],
   ['到手价',price.exception||currency(charge())+(price.approved?' · 已批':' · 待审'),price.approved&&charge()>0,'price'],
   ['分码库存',lot.ready?stock.available+' 件可售':'未入库',lot.ready&&stock.available>0,'ledger']
  ]
 }
 function publish(){
  if(!active()||!sampleOK())return hub()
  if(restoringPhoto(publish))return
  const checksNow=packChecks(),missing=checksNow.find(x=>!x[2]),pending=pendingOrder()
  const latest=currentPack(),ok=canSell(),d=Studio.draft
  const stale=pending&&(missing||pending.signature!==packVersion())
  function form(){
   if(pending)return `<h3>${stale?'资料已变更':'等待渠道回执'}</h3>
    <p>${stale?'原申请不能再用当前资料上架。先按申请号确认撤回，再组装新版本。':'申请已送出。未查到模拟渠道回执前不开放接单。'}</p>
    <div class="odSlip">LS-${pending.id}　·　${pending.qty} 件　·　${money(pending.price)}</div>
    ${actions((stale?submit('确认原申请撤回','withdraw'):submit('回查上架成功','accepted')+btn('decline','模拟渠道驳回'))+btn('unknown','回执仍未到'))}`
   if(ok)return `<h3>已上架 · ${money(latest.price)}</h3>
    <p>LS-${latest.id}　/　上架时 ${latest.qty} 件。新订单按已批价格锁库。</p>
    <div class="rnVersion">${safe(latest.copy)}</div>
    ${actions(btn('orders','按此价接单 →',true)+btn('ledger','核对成交 ↗'))}`
   const last=packs.at(-1)
   if(missing){
    const call={doc:'核对报告',copy:'核对文案',photo:'制作主图',price:'复核价格',ledger:lot.ready?'核对库存':'办理生产'}
    return `<h3>${missing[0]}待处理</h3><p>图文、报价与批次按同一版本送审。可逐项重新核对。</p>
    <div class="odSlip">${safe(d.title)}　·　${currency(values[0])}</div>
    ${actions(btn(missing[3],call[missing[3]]+' →',true)+btn('swim','查看协作泳道 ↗'))}`
   }
   const returned=last?.status==='rejected'
   return `<h3>${returned?'渠道退回 · 待补证':'核对发布版本'}</h3>
     <div class="rnVersion">${safe(Studio.copyText())}</div>
     ${returned?ack('已补附成分报告 P.03 与封样 V3','proof'):''}
     ${ack('已核对主图、文案、活动价和可售量')}
     ${actions(submit(returned?'重新送审':'提交模拟渠道','request')+btn('copy','修改详情'))}`
  }
  const ui=mount(`<div class="rnPack">${titleBar('运营交接　/　渠道模拟','上架包',btn('swim','协作泳道 ↗'))}
   <div class="odColumns"><aside>
    <div class="odCap rnProduct">${batch.photo?'<canvas></canvas>':'<div class="portrait"></div>'}
     <strong>云纹外套<br>云白 · S — XL</strong></div>
    <div class="rnChecklist">${checksNow.map(([k,v,done,action])=>`<button type="button" data-pilot="${action}" class="${done?'passed':''}"><i>${done?'✓':'○'}</i><span>${k}</span><strong>${v} ↗</strong></button>`).join('')}</div>
    </aside><form id="odForm" novalidate>${form()}</form></div>
   ${history(packs.map(p=>['LS-'+p.id+' · '+({pending:'待回查',published:'已上架',rejected:'退回补证',superseded:'已撤回'})[p.status],
    money(p.price)+' / 件　·　'+p.qty+' 件 · '+(p.status==='rejected'?'需补附报告与封样':'版本已留存')]),'发布记录')}
   ${foot('模拟上架 · 不连接店铺')}</div>`,(key,{tick,error})=>{
    if(key==='photo')return toolAt(6)
    if(key==='copy')return toolAt('copy')
    if(key==='ledger'&&!lot.ready)return beforeStock()
    if(key==='price'){
     if(priceReview().exception)return toolAt(1)
     if(charge()>0&&priceReview().gap>=0&&!batch.discountOK&&state()[8])return approve()
     return toolAt('price')
    }
    if(key==='request'){
     if(pendingOrder()||packChecks().some(x=>!x[2]))return publish()
     if(packs.at(-1)?.status==='rejected'&&!tick('proof'))throw Error('先勾选本次补交的资料。')
     if(!tick('confirm'))throw Error('请逐项确认发布信息。')
     packs.push({id:OrderDesk.token(),signature:packVersion(),price:Math.round(charge()*100),qty:OrderDesk.summary().available,copy:Studio.copyText(),status:'pending'})
    }else if(key==='unknown'){
     error.textContent='仍在处理中 · 保持 LS-'+pending.id+'，请稍后再查。'
     return
    }else if(['decline','accepted','withdraw'].includes(key)){
     if(!pending||pending!==pendingOrder())throw Error('申请已变化，请回查原记录。')
     const mismatch=pending.signature!==packVersion()||packChecks().some(x=>!x[2])
     if(mismatch&&key!=='withdraw')return publish()
     pending.status=key==='accepted'?'published':key==='withdraw'?'superseded':'rejected'
     if(key==='accepted'){
      batch.listing=pending.id
      batch.listed=checks[0][3]=true
      batch.feedback=false
      renderStep();renderMap()
     }
    }else return navigate(key)
    refresh();publish()
  })
  const canvas=ui.root.querySelector('.rnProduct canvas')
  if(canvas)copyPhoto(canvas,240)
 }
 function fingerprint(){
  const t=OrderDesk.snapshot(),po=SupplyDesk.snapshot(),fin=CashDesk.summary()
  return JSON.stringify([t.prefix,t.changed,t.contribution,t.done,t.available,t.damaged,po.changed,fin.changed,fin.net,
   Ops.releaseMask(),ReviewDesk.progress().filter(r=>r.sale).map(r=>[r.id,r.step,r.log.length,r.measured]),packs.map(p=>[p.id,p.status])])
 }
 const proposals=[
  ['复核版型','版房','提交试样方案','新版试样记录','style'],
  ['继续试销','渠道运营','核对推广与盈亏平衡点','试销预算表','profit'],
  ['按销追单','采购计划','测算分码需求与交期','补单计划','stock']
 ]
 const validateDecision=x=>x&&typeof x.version==='string'&&[0,1,2].includes(x.choice)&&Number.isInteger(x.days)&&x.days>=1&&x.days<=30&&Number.isInteger(x.total)&&Number.isInteger(x.margin)
 const validTransfer=x=>x&&RunProof.validate(x)&&Number.isInteger(x.days)&&x.days>=1&&x.days<=30&&[0,1,2].includes(x.reason)&&typeof x.version==='string'&&[0,1,2].includes(x.choice)&&['review','accepted','returned'].includes(x.status)&&Number.isInteger(x.round)&&x.round>0&&Number.isInteger(x.val)&&x.val>=0&&x.val<=60000
 const isSigned=()=>!!decision&&decision.version===fingerprint()
 const isAccepted=()=>isSigned()&&transfer?.status==='accepted'&&transfer.version===decision.version&&transfer.choice===decision.choice
 function report(){
  const t=OrderDesk.snapshot(),fin=CashDesk.summary(),po=SupplyDesk.snapshot(),blocked=blockers()
  const work=blocked.go!==report&&blocked.go!==handoff
  const rec=t.scrap||ReviewDesk.progress().some(r=>r.sale)?0:t.available<60&&t.contribution>0?2:1
  const rows=[
   ['销售实收',money(t.net+t.refund)],['已退款',money(t.refund)],['已结净收入',money(t.net)],
   ['平台结算净额',money(t.due)],['已结贡献',money(t.contribution)]
  ]
  const open=work?`<h3>还有待办</h3><p>${blocked.text}，完成后再确认本轮经营结果。</p>${actions(btn('next',blocked.action+' →',true))}`:
   isSigned()?`<h3>复盘已签收</h3>
    <p>${proposals[decision.choice][0]} · ${proposals[decision.choice][1]} · ${decision.days} 天内交付。</p>
    ${actions(btn('handoff',isAccepted()?'查看交付记录 ↗':'办理下一岗 →',true)+btn('archive','保存进度 ↓'))}`:
   `<h3>${decision?'更新经营结论':'决定下一步'}</h3>
    <p>${decision?'单据已变化，上次结论未沿用。':''}${t.contribution<=0?'已结贡献未转正，先复核实际费用。':'用成交和退货证据判断，不把小样本直接放大。'}</p>
    <label>交接事项<select name="choice">${proposals.map(([label,team],i)=>`<option value="${i}" ${i===rec?'selected':''}>${label} · ${team}</option>`).join('')}</select></label>
    ${input('交付时限（天）','days',3)}${ack('已复核贡献、库存与银行流水')}
    ${actions(submit('签收并交接','sign'))}`
  const version=fingerprint()
  mount(`<div class="rnReport">${titleBar('首单　/　模拟复盘','首单经营结论',btn('log','查凭证 ↗'))}
   <div class="odMetrics">${pair('已结单据',t.done+' 单')+pair('良品可售',t.available+' 件')+pair('净收付',money(fin.net))+pair('已结贡献',money(t.contribution))}</div>
   <div class="odColumns"><aside>
    <div class="odCap"><b>本轮已结</b>${btn('board','按单复盘 ↗')}</div>
    <div class="odFigures">${rows.map(r=>pair(...r)).join('')}</div>
    <div class="rnFund">净收付 = 平台结款与补扣 − 原料采购付款。${po.step===5?'已核对采购 '+fmt(po.ordered)+'。':''}推广、人工与其他支出不在本次银行流水中。</div>
   </aside><form id="odForm" novalidate>${open}</form></div>
   ${foot('已结订单单独核算，未扣固定成本与税费',btn('daily','成交日报 ↗')+btn('cash','查收付 ↗'))}</div>`,
   (key,{tick,n})=>{
    if(key==='sign'){
     const days=n('days'),choice=n('choice')
     if(version!==fingerprint()||blockers().go!==report)throw Error('当前单据已经变化，请重新核对。')
     if(!tick('confirm')||!(days>=1&&days<=30))throw Error('请确认本轮结果，时限填 1 至 30 天。')
     if(![0,1,2].includes(choice))throw Error('请选择交接方向。')
     if(transfer)prior.push(transfer)
     decision={version,days,choice,total:t.done,margin:t.contribution}
     transfer=null
     batch.feedback=true
     renderMap();refresh()
     return handoff()
    }
    if(key==='handoff')return handoff()
    return navigate(key)
   })
 }
 const states={accepted:'已接收',review:'待复核',returned:'已退回'}
 const reasons=[
  ['试样数量未确认','改款参数需重审','试样范围不符'],
  ['推广预算需调整','成交预估偏高','费用假设需复查'],
  ['尺码需求需复核','补单金额偏高','交期需调整']
 ]
 const forSample=()=>isSigned()&&decision.choice===0&&!isAccepted()
 const allTransfers=()=>[...prior,...(transfer?[transfer]:[])]
 function cycles(){
  if(restoreProblem||!lot.ready)return []
  return SeasonSource.list(allTransfers(),{prefix:OrderDesk.snapshot().prefix,lot,packs,sales:OrderDesk.followSales(),bills:CashDesk.summary().docs})
 }
 function commitSeason(base,event){
  const t=allTransfers()[base.i],rows=cycles(),row=rows.find(r=>r.i===base.i)
  if(!row||row.base.anchor!==base.anchor)throw Error('批次已变化，请重开单据。')
  if(event.op==='pay'){
   const owner=SeasonSource.serials(rows,CashDesk.summary().docs).get(event.serial)
   if(owner)throw Error('此流水号已登记于 '+owner+'，请按原号回查。')
  }
  const next=SeasonBook.append(row.base,t.season,event)
  t.season=next.journal
  refresh()
  return {state:next.state,warn}
 }
 function follow(index){
  return RunFollow.show(allTransfers(),index,{title:titleBar,receipt:receiptView,open:navigate,refresh,
   sell:id=>canSell()&&currentPack()?.id===id})
 }
 const issueText=t=>t.status==='returned'?' · '+reasons[t.choice][t.reason]:''
 function receiptRows(t){
  const item=RunProof.evaluate(t.choice,t.basis,t.params)
  return [['款号 / 首单','YW-01 / '+OrderDesk.snapshot().prefix],['交付物',proposals[t.choice][3]],['接手岗位',proposals[t.choice][1]],
   ['交付时限',t.days+' 天内'],['轮次',t.round],['复核',states[t.status]+issueText(t)],...item.rows,['口径',item.note]]
 }
 function deliverySlip(t){
  csv(proposals[t.choice][3]+'-第'+t.round+'轮',receiptRows(t))
 }
 function receiptView(t){
  const link=RunFollow.enabled(t)?btn('inspect','执行跟进 · '+RunFollow.resultLabel(t)+' ↗'):''
  mount(`${titleBar('交接凭证　/　第 '+t.round+' 轮',proposals[t.choice][3])}
   <div class="rnWide"><div class="odFigures">${receiptRows(t).map(r=>pair(...r)).join('')}</div>
   ${actions(btn('save','导出凭证 ↓',true)+link+btn('log','返回整款记录'))}</div>`,
   k=>k==='save'?deliverySlip(t):k==='inspect'?follow(allTransfers().indexOf(t)):navigate(k))
 }
 function handoff(){
  if(!isSigned())return report()
  const t=OrderDesk.snapshot(),bank=CashDesk.summary()
  const ai=practiceLink('dropplan/'+[t.prefix,t.done,bank.net,t.contribution,t.net,t.available,decision.choice,decision.days].join('/'),'本机 AI 拟分工 ↗','只传模拟汇总与交付方向，不包含标题、文件或明细')
  const {choice,days,version}=decision,[label,team,action,receipt,route]=proposals[choice]
  const pending=transfer?.status==='review',done=isAccepted(),retry=transfer?.status==='returned',readOnly=pending||done
  const live=()=>RunProof.basis(choice,OrderDesk.snapshot(),lot,packs.findLast(p=>p.status==='published')?.price)
  const basis=readOnly?transfer.basis:live()
  const changed=()=>JSON.stringify(basis)!==JSON.stringify(live())
  const title=done?'本轮已完成':pending?'主管复核':retry?'修正后再提交':action
  const source=choice===0?'改款台':choice===1?'单件试算':'首单库存'
  const details=readOnly?`<div class="odSlip">${receipt}　·　${RunProof.label(transfer)}</div>`:''
  const reasonsBox=`<label>如需退回，选择原因<select name="reason">${reasons[choice].map((r,i)=>`<option value="${i}">${r}</option>`).join('')}</select></label>`
  const carry=done?practiceLink(RunProof.route(t.prefix,prior.length+1,transfer),'带交付物到本机分工 ↗','只带已接收的试样、试销或补单参数，进入练习库后复算'):''
  const current=pending?`${details}${changed()?'<p class="rnAlert">依据有变动，先退回更新。</p>':''}
    ${ack('已核对测算数据与交付物')}${reasonsBox}
    ${actions(submit('确认接收','accept')+btn('return','退回核实'))}`:
   done?`${details}<p>已核对原单并签收。交接建议未写入下一批生产或店铺。</p>
    ${actions((RunFollow.enabled(transfer)?btn('follow',RunFollow.closed(transfer)?'查看执行结果 →':['登记试样实测 →','跟进试销成交 →','跟进补单验收 →'][choice],true):'')+btn('log','整款记录 ↗')+carry)}`:
   `${retry?`<p class="rnAlert">退回原因　${reasons[choice][transfer.reason]}</p>`:''}
    ${choice!==0?'':btn('route',basis.sample?.ready?'查看复版单 ↗':'打开改款台 →',!basis.sample?.ready)}
    ${RunProof.fields(choice,basis,transfer?.params)}
    <div class="rnValidate">${ack('已复核依据，交付'+receipt)}
    ${actions(submit('交主管复核','deliver')+btn('change','改派其他岗位'))}</div>`
  const sequence=(transfer?.round||0)+(readOnly?0:1)
  const ui=mount(`<div class="rnHandoff ${readOnly?'rnInspect':'rnEdit'}">
   ${titleBar('下一批　/　'+label,team+'交接单',readOnly?btn('slip','下载交付物 ↓'):'')}
   <div class="odColumns"><aside><div class="odCap"><b>${receipt}</b><span>${days} 天内</span></div>
    <div class="rnEvidence" aria-live="polite"></div></aside>
    <form id="odForm" novalidate><h3>${title}</h3>
    <p>已结 ${decision.total} 单　·　贡献 ${money(decision.margin)}</p>${current}</form></div>
    ${foot('第 '+sequence+' 轮 · 模拟交接',(!readOnly&&choice!==0?btn('route',source+' ↗'):'')+ai)}</div>`,
   (key,{n,tick,get})=>{
    if(key==='route')return choice===0?SampleRoom.open():choice===2?OrderDesk.show('ledger'):link(route)
    if(key==='slip')return deliverySlip(transfer)
    if(key==='actual'||key==='uplift'){
     basis.sold.forEach((v,i)=>get('size'+i).value=key==='uplift'&&i===1?basis.stock[i]+15:v)
     return draw()
    }
    if(!['deliver','accept','return','change'].includes(key))return navigate(key)
    if(!isSigned())return report()
    if(key==='change'){
     if(transfer)prior.push(transfer)
     transfer=decision=null;batch.feedback=false
     refresh();renderMap()
     return report()
    }
    if(key==='deliver'){
     const params=RunProof.parameters(choice,n),item=RunProof.evaluate(choice,basis,params)
     if(item.error||item.issue)throw Error(item.error||item.issue)
     if(!tick('confirm'))throw Error('请核对交付值和验收要求。')
     if(changed())throw Error('测算依据已变动，请重新打开交接单。')
     if(retry&&JSON.stringify(item.rows)===JSON.stringify(RunProof.evaluate(choice,transfer.basis,transfer.params).rows))
      throw Error('退回后请更正上次交付内容或改派。')
     if(retry)prior.push(transfer)
     transfer={version,choice,days,round:sequence,val:item.val,status:'review',reason:0,basis,params}
    }else{
     if(key==='accept'&&changed())throw Error('请先退回。改动后的数据需按新版本交付。')
     if(key==='accept'&&!tick('confirm'))throw Error('请先核对本次交付物。')
     transfer.reason=key==='return'?n('reason'):0
     transfer.status=key==='accept'?'accepted':'returned'
     if(key==='accept')RunFollow.attach(transfer,t.orders.length,packs.findLast(p=>p.status==='published').id)
    }
    refresh();handoff()
   })
  function draw(){
   const params=readOnly?transfer.params:RunProof.parameters(choice,ui.n)
   ui.root.querySelector('.rnEvidence').innerHTML=RunProof.proof(RunProof.evaluate(choice,basis,params))
  }
  if(!readOnly)ui.form.addEventListener('input',draw)
  draw()
 }

 function trail(){
  const t=OrderDesk.snapshot(),fin=CashDesk.summary(),po=SupplyDesk.snapshot()
  const rows=[
    ...lot.trail.map(x=>[x.role,x.title,x.detail,'factory']),
    ...po.log.map(([k,v])=>['采购',k,v,'po']),
    ...Ops.inspection.rounds().map((r,i)=>['品质组','第 '+(i+1)+' 轮复检',r.filter(n=>n===1).length+' 件累计合格','qc']),
    ...packs.map(p=>['渠道运营','LS-'+p.id,'报价 '+money(p.price)+' · '+p.qty+' 件 · '+({published:'已上架',rejected:'已退回',superseded:'已撤回',pending:'待回查'})[p.status],'publish']),
    ...t.orders.map(o=>['履约',o.ref,o.n+' 件 · '+o.action,'sale:'+o.id]),
    ...fin.rows.map(x=>['财务审核',x.serial,x.ref+' · '+money(x.sign*x.amount)+' · '+({posted:'已入账',checking:'回查中',unknown:'结果未明',rejected:'已退回',failed:'未入账',review:'待复核'})[x.status],'bank:'+x.ref]),
    ...ReviewDesk.progress().filter(x=>x.sale).map(r=>['反馈',r.no,r.title+' · '+(r.step===4?'已签收':r.team),'review:'+r.id]),
    ...allTransfers().map((t,i)=>[proposals[t.choice][1],proposals[t.choice][3]+' · 第 '+t.round+' 轮',
     RunProof.label(t)+' · '+states[t.status]+issueText(t),'receipt:'+i])
  ]
  allTransfers().forEach((t,i)=>{
   if(RunFollow.enabled(t))rows.push([proposals[t.choice][1],'执行跟进 · '+(i+1),RunFollow.resultLabel(t)+' · '+(t.execution.length+(t.remedy?.length||0))+' 条操作','follow:'+i])
  })
  for(const {i,base,state} of cycles()){
   rows.push(['续单经营',base.name+' · '+base.key,state.closed?'已结账':state.trail.at(-1)?.label||'待接手','season:'+i])
  }
  if(decision)rows.push(['经营管理',proposals[decision.choice][0],(isAccepted()?'已接收':isSigned()?'待下一岗':'单据已改变')+' · '+decision.days+' 天','report'])
  mount(`<div class="rnTrail">${titleBar('首批 01　/　按环节归集','整款交接记录',btn('csv','导出明细 ↓'))}
   <div class="rnList">${rows.map(([role,title,detail,route])=>`<button type="button" data-pilot="${route}"><small>${role}</small><b>${title}</b><span>${detail}</span><i>↗</i></button>`).join('')}</div>
   ${foot('点选记录可回到所属工作台。',btn('queue','岗位待办 ↗')+btn('archive','保存进度 ↓'))}</div>`,key=>{
    if(key==='csv')return csv('整款交接记录',[['模拟岗位','单据 / 动作','说明'],...rows.map(r=>r.slice(0,3))])
    const [k,id]=key.split(':')
    if(k==='season')return SeasonDesk.show(+id)
    if(k==='follow')return follow(+id)
    if(k==='receipt')return receiptView(allTransfers()[+id])
    if(k==='sale')return OrderDesk.show(+id)
    if(k==='bank')return CashDesk.show(id)
    if(k==='review')return ReviewDesk.open(id)
    return navigate(key)
  })
 }
 function archiveData(){
  // Only simulated journals and the current draft. No customer files or accounts.
  if(!started())return null
  return {format:'YW01-run-1',prototype:snap(),order:OrderDesk.journal(),supply:SupplyDesk.journal(),cash:CashDesk.journal(),review:ReviewDesk.journal()}
 }
 function archive(){
  const data=archiveData()
  if(!data)return
  Studio.download('YW-01-'+data.order.prefix+'-整款进度.json',JSON.stringify(data),'application/json')
 }
 function verifyArchive(data){
  const valid=flag=>{if(!flag)throw Error('进度单与来源凭证不匹配。')}
  const {prototype:x,order,supply,cash,review}=data
  valid(data.format==='YW01-run-1'&&!Object.hasOwn(data,'practice')&&Array.isArray(review)&&review.length<=999&&Array.isArray(order.events)&&order.events.length<=20000)
  valid(Array.isArray(supply)&&Array.isArray(cash)&&new Set(review.map(row=>row[0])).size===review.length)
  const b=OrderBook.restore(order.prefix,order.events)
  const po=SupplyDesk.replay(supply),y=SupplyDesk.calculate(po)
  const r=validateSnapshot(x,{prefix:b.prefix,lockedMix:!!b.plan},po.issue)
  if(r.status==='active'&&po.step>0)valid(po.rates.every((n,i)=>n===r.rates[i]))
  if(b.plan){
   valid(b.plan.every((n,i)=>n===RunBook.mixes[r.mix][i]))
   const mask=(x.qc.at(-1)||[]).reduce((m,n,i)=>n===1?m|(1<<i):m,0)
   valid((b.mask&~mask)===0)
  }
  const bills=[]
  const channels=new Map(x.packs.filter(p=>p.status==='published').map(p=>[p.id,{price:p.price,floor:Math.round(JSON.parse(p.signature)[0][2]*100)}]))
  for(const o of b.orders){
   const channel=channels.get(o.listing)
   valid(o.source===1&&channel&&channel.price===o.price&&channel.floor===o.floor)
   valid(o.cost===Math.round((r.cost+r.extra)*100/240)&&o.fee===2000&&o.freight===1200&&o.ad<=20000)
   if(o.state==='closed')bills.push({ref:o.ref,due:OrderBook.statement(o).due})
  }
  if(po.step===5&&y.ordered)bills.push({ref:'PO-YW01-01',due:-100*y.ordered})
  const cashState=CashBook.replay(bills,cash)
  const transfers=[...(x.prior||[]),...(x.transfer?[x.transfer]:[])]
  for(const item of transfers.filter(RunFollow.enabled))valid(channels.has(item.source))
  const sales=OrderDesk.followSales(b)
  RunFollow.validate(transfers,sales,cashState.docs)
  const cycles=transfers.some(t=>t.season!==undefined||RunFollow.enabled(t))?SeasonSource.list(transfers,{prefix:b.prefix,lot:r,packs:x.packs,sales,bills:cashState.docs}):[]
  const count=cycles.length
  const season=count?'　·　续单 '+count+' 批，待办 '+SeasonSource.jobs(cycles).length+' 项':''
  const sources=OrderDesk.feedbackRows(b)
  for(const [id,history] of review){
   valid(sources.some(s=>s.ref===id))
   ReviewDesk.parse(id,history,sources)
  }
  return {prefix:b.prefix,step:r.step,orders:b.orders.length,open:cashState.open,season}
 }
 function fresh(){
  if(started()||restoreProblem||OrderDesk.snapshot().changed||SupplyDesk.snapshot().changed||CashDesk.summary().changed||
   ReviewDesk.progress().length||Ops.inspection.rounds().length||batch.listed||batch.photo||priceGate.timeout)return false
  try{
   return ['order','supply','review','cash','prototype','seed'].every(k=>sessionStorage.getItem('mngata.'+k+'.v1:'+location.pathname)===null)
  }catch{return false}
 }
 function loadProgress(data,direct=false,practice=null,season=''){
  if(!fresh()||!data)return projectBusy()
  verifyArchive(data)
  // A handover must never leave a half-restored run when a write fails.
  const seed=practice?{...data,practice}:data
  try{sessionStorage.setItem('mngata.seed.v1:'+location.pathname,JSON.stringify(seed))}
  catch{throw Error('无法保存本轮，请在允许会话缓存的窗口中重试。')}
  window.history.replaceState(null,'',season?'#season/'+season:practice&&!direct?'#station/inbox':direct&&!practice?'#prototype/next':'#prototype')
  location.reload()
 }
 function scenes(initial='short'){
  const all=RunScenes.list,available=fresh()
  const option=([key,i,title],index)=>`<button type="button" data-pilot="case:${key}"><i>${zero(index+1)}</i><b>${title}</b><span>${steps[i]}</span></button>`
  const ui=mount(`<div class="rnCases">
    ${titleBar('情境练习　·　本机模拟','从现场接手',btn('hub',started()?'回到本轮 ↗':'从头开始 ↗'))}
    <div class="rnPick"><div class="rnIndex" aria-label="练习情境">${all.map(option).join('')}</div>
    <div class="rnWatch"><div class="rnFeature" aria-live="polite"></div><div id="odError" role="alert"></div></div></div>
    <div class="odFooter"><span>${available?'选好情境后，新建一轮带有经办记录的模拟。':'本页已有进度。新演练会在独立标签页打开。'}</span>
     ${started()?btn('archive','保存本轮 ↓'):btn('load','载入进度 ↗')}</div></div>`,key=>{
    if(key.startsWith('case:'))return choose(key.slice(5))
    if(key==='begin')return loadProgress(RunScenes.make(selected),true)
    navigate(key)
   })
  let selected
  function choose(code){
   const [id,i,title,number,description,...parts]=all.find(row=>row[0]===code)||all[0]
   selected=id
   ui.root.querySelectorAll('.rnIndex button').forEach(b=>b.setAttribute('aria-pressed',b.dataset.pilot==='case:'+id))
   const box=ui.root.querySelector('.rnFeature')
   box.dataset.scene=id
   const action=available?btn('begin','接手办理 →',true):`<a href="#prototype/${id}" class="cta" target="_blank" rel="noopener">另开本段 ↗</a>`
   box.innerHTML=`<div class="odCap">${roles[i]}　/　${title}</div><h3>${number}</h3>
    <p>${description}</p><div class="rnSequence">${parts.map(x=>`<b>${x}</b>`).join('')}</div>
    <div class="odActions">${action}</div>`
  }
  choose(initial)
 }
 function chooseFile(){
  if(!fresh())return projectBusy()
  let data
  const ui=mount(`${titleBar('本机模拟　/　进度文件','接续上一轮')}
    <div class="rnWide"><form id="odForm" novalidate>
     <p>可选整款进度或整机交接文件。先核对单据，再确认接续。文件只在本机读取。</p>
     <label>选择进度文件<input type="file" name="file" accept=".json,application/json"></label>
     <output id="rnCheck" aria-live="polite"></output>
     ${actions('<button class="cta" type="submit" id="pilotSubmit" disabled>确认接续 →</button>'+btn('hub','返回'))}
    </form></div>`,key=>{
     if(key!=='submit')return navigate(key)
     return loadProgress(data)
   })
  const field=ui.get('file')
  let revision=0
  field.onchange=async()=>{
   const file=field.files[0],ver=++revision
   const btn=ui.root.querySelector('#pilotSubmit'),out=ui.root.querySelector('#rnCheck')
   btn.disabled=true;data=null;out.textContent='';ui.error.textContent=''
   if(!file)return
   try{
    if(file.size>32*1024*1024)throw Error()
    const next=JSON.parse(await file.text())
    if(revision!==ver||!field.isConnected)return
    if(StationDesk.isKit(next)){
     StationDesk.previewKit(next)
     return
    }
    if(file.size>3200000)throw Error()
    const info=verifyArchive(next)
    out.textContent='YW-01 / '+info.prefix+'　·　'+RunBook.plans[info.step]+'　·　'+info.orders+' 单　·　待核销 '+info.open+' 笔'+info.season
    data=next;btn.disabled=false
   }catch{if(revision===ver)ui.error.textContent='文件未通过校验。请使用本版本保存的完整整款进度。'}
  }
 }
 function projectBusy(){
  mount(`${titleBar('整款进度','请用空白标签页继续')}<div class="rnWide"><p>本页已有练习记录，接续时不会覆盖它们。</p>${openFresh()}</div>`,()=>{})
 }
 function handlingLink(i,held){
  return practiceLink('sewing/'+i+'/'+held+'/'+lot.lines[i].done+'/'+lot.external,'在本机拟复检单 ↗','只传递裁片包序号、报工与隔离件数和外协量')
 }
 function nextTask(){
  const open=started()?blockers().go:hub
  if(open===publish&&restoringPhoto(nextTask))return
  return open()
 }
 function openRoute(){
  const route=location.hash
  if(route==='#prototype')return hub()
  if(route==='#prototype/queue')return queue()
  if(route==='#prototype/load')return chooseFile()
  if(route==='#prototype/next'){
   window.history.replaceState(null,'','#prototype')
   return nextTask()
  }
  if(route.startsWith('#prototype/'))return scenes(route.slice(11))
  if(location.hash==='#workorder')factory()
 }
 function init(){
  try{restore()}catch{
   restoreProblem=true;loading=false
   warn='当前记录未通过核对，无法接续。'
  }
  document.addEventListener('click',e=>{
   const b=e.target.closest('[data-run-open]')
   if(b)navigate(b.dataset.runOpen)
  })
  for(const event of ['batchchange','orderchange','reviewchange','cashchange','input','change','click']){
   document.addEventListener(event,scheduleSave)
  }
  Ops.watch(scheduleSave)
  addEventListener('pagehide',refresh)
  addEventListener('load',openRoute)
  addEventListener('hashchange',openRoute)
 }
 return {init,started,locked,canPropose,dispatched,entry,hub,queue,project,factory,inspectionNote,beforeMaterials,beforePlan,beforeStock,awaitingStock,canSell,productionStatus,publish,media,report,archive,archiveData,verifyArchive,loadProgress,fresh,forSample,cycles,commitSeason,follow,chooseFile}
})()
Ops.run=RunDesk
RunDesk.init()
