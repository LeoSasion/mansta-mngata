// Decisions are journal entries. The approved warehouse / purchasing and
// order actions use the ordinary ledger transitions, including on file replay.
const OfficeCouncil=(()=>{
 const D=OfficeDecision,P=OfficeProduct,B=SeasonBook,{must,text}=P,{int,sum,same}=B,{money,sizes}=OrderBook
 const checks=[['仓配核量',3,'meetStock'],['计划核期',10,'meetLine'],['财务核价',7,'meetCost']]
 const signature={
  meetSubmit:[0,'input choice parent note'],
  meetReuse:[0,'input choice parent note lesson'],
  ...Object.fromEntries(checks.map(([,who,op])=>[op,[who,'meeting pass note']])),
  meetSign:[1,'meeting note'],meetReturn:[1,'meeting note'],meetOrder:[4,'meeting batch qty'],
  meetLimit:[4,'meeting limit note'],meetRecheck:[1,'meeting request pass note'],
  meetClose:[1,'meeting note']
 }
 const find=(s,id)=>s.meetings.find(m=>m.seq===id)
 const ref=m=>'PS-'+P.pad(m.seq,3)
 const route=m=>'meeting:'+m.card+':'+m.seq
 const pending=m=>!m.sign&&!m.closed&&!m.replaced&&!m.reject
 const live=m=>m.sign&&!m.closed
 const ceiling=m=>m.limits?.findLast(v=>v.pass)?.limit??m.plan.covered
 const changing=m=>m.limits?.find(v=>!v.reply)
 const stage=m=>m.replaced?'已重算':m.reject?'已退回':m.closed?'已复盘':changing(m)?'限额待核':m.sign?'执行中':m.checked.every(Boolean)?'待签发':'会签中'
 const valid=(s,m)=>{
  if(!pending(m))return {stale:[]}
  const a=m.input,c=s.cards[m.card-1]
  if(a.due<=s.day)return {stale:[0,1,2],why:'已到活动日，请重新确定交期。'}
  if(m.lesson&&!OfficeMemory.usable(s,c,OfficeMemory.find(c,m.lesson)))return {stale:[0,1,2],why:'引用的经验已失效，请按当前条件重新提案。'}
  const result=D.project(s,c,a)
  const facts=D.evidence(s,c,a,result,m.choice)
  const stale=facts.flatMap((v,k)=>same(v,m.facts[k])?[]:[k])
  return {stale,why:stale.length?stale.map(i=>checks[i][0]).join('、')+'的依据有变化，请重算。':'',result}
 }
 function submit(s,e,c){
  const {input:a,choice,parent,note}=e.d
  must(int(choice,0,3)&&int(parent,0,e.seq-1),'请从本次推演中选择方案。')
  const v=D.project(s,c,a),plan=v.options[choice],old=find(s,parent)
  if(e.op==='meetReuse'){
   must(!parent,'经验只用于新提案，已有方案请按当前条件重算。')
   OfficeMemory.check(s,c,a,e.d.lesson)
  }
  must(!plan.risk,plan.risk)
  must(!parent||old&&old.card===c.id&&!old.sign&&!old.replaced,'原提案已经处理，请回原单查看。')
  const conflict=s.meetings.find(m=>m!==old&&(pending(m)||live(m))&&a.sku===m.input.sku&&D.sameGroup(c,s.cards[m.card-1]))
  must(!conflict,'同款色、同版同码已有在办提案 '+(conflict?ref(conflict):'')+'，请从原单继续。')
  const facts=D.evidence(s,c,a,v,choice)
  const checked=facts.map((v,i)=>old&&!old.lesson&&same(old.facts[i],v)?old.checked[i]:null)
  const totals=v.options.map(p=>({covered:p.covered,cash:p.cash,contribution:p.contribution,risk:p.risk}))
  const m={seq:e.seq,card:c.id,day:s.day,input:a,choice,note,parent,facts,checked,plan,totals,recommend:v.best.choice,orders:[],dispatch:[]}
  if(old)old.replaced=e.seq
  if(e.op==='meetReuse')m.lesson=e.d.lesson
  s.meetings.push(m)
  return ['产销提案　'+ref(m),D.labels[choice]+' · '+sizes[a.sku]+' 码 '+plan.covered+' 件 · '+note]
 }
 const run=(s,id,op,d)=>OfficeBook.run(s,id,op,d)
 function guard(s,e){
  if(e.op==='amend')must(!s.meetings.some(m=>m.orders.some(x=>x.id===e.id&&x.order===e.d.id)),'产销会订单请按原条件履约，未发货时可撤单重录。')
 }
 function sign(s,e,c,m,status){
  must(m.checked.every(Boolean),'仓配、计划和财务尚未全部核准。')
  const {input:a,plan:p}=m
  must(same(p,status.result.options[m.choice]),'方案条件已变，请重算。')
  const steps=[]
  for(const item of p.moves){
   const id=item.id
   steps.push({id,op:'send',d:{at:1-a.to,qty:D.lots(a.sku,item.qty)}})
   m.dispatch.push({id,n:s.cards[id-1].production.moves.length+1,seq:e.seq+steps.length})
  }
  if(p.extra){
   const id=s.cards.length+1
   m.child=id
   steps.push({id,op:'create',d:{design:status.result.line.d,parent:c.id,mode:2}})
   steps.push({id,op:'request',d:{vendor:a.vendor}})
  }
  OfficeBook.attach(s,e,steps)
  m.sign=e.seq;m.end=e.seq+steps.length;m.decision=e.d.note
  return ['签发产销计划　'+ref(m),D.labels[m.choice]+' · '+p.covered+' 件 · '+e.d.note]
 }
 function results(s,m){
  // A read-only replay can stop between the decision and the stock lock.
  // Count the order only once the linked booking has actually been issued.
  const all=m.orders.map(x=>{
   const c=s.cards[x.id-1],o=c.production.orders[x.order-1]
   return {...x,c,o}
  }).filter(x=>x.o)
  const active=all.filter(x=>x.o.status!=='void')
  const settled=active.filter(x=>x.o.status==='done'||x.o.adjustment).map(({c,o})=>o.adjustment?.original||B.balance(c.production,o))
  const billed=sum(settled.map(r=>r.n)),net=sum(settled.map(r=>r.net)),gain=sum(settled.map(r=>r.gain))
  const signed=active.filter(x=>x.o.boxes.every(b=>b.state==='signed'))
  const paid=active.flatMap(({c,o})=>c.production.cash.docs.filter(d=>d.order===o.id))
  const locked=sum(active.map(x=>x.o.n)),remaining=ceiling(m)-locked
  return {all,active,billed,locked,remaining,signed:sum(signed.map(x=>x.o.n)),net,gain,
   received:sum(paid.map(d=>d.sign*d.paid)),outstanding:sum(paid.map(d=>d.left*d.sign)),
   unsettled:active.filter(x=>x.o.status!=='done'||x.o.adjustment).length}
 }
 function ready(s,m){
  const a=m.input,v=results(s,m),c=s.cards[m.card-1],list=[]
  let aside=a.aside
  for(const row of D.family(s,c)){
   if(!row.production)continue
   const t=row.production,raw=D.blocked(row)?0:B.available(t,a.to)[a.sku],retain=Math.min(raw,aside)
   aside-=retain
   const ch=t.channels[a.store],free=raw-retain
   const why=D.blocked(row)||(!free?'本仓无可用量':!OfficeBook.catalog(row,a.store)?'待上架':
    ch.price!==m.plan.price?'渠道价变化':OfficePromo.active(s,row,a.store)?'渠道已有优惠':'')
   list.push({id:row.id,free,why,limit:why?0:Math.min(free,v.remaining)})
  }
  const physical=sum(list.filter(r=>!r.why).map(r=>r.free))
  const available=Math.min(v.remaining,physical)
  return {...v,list,physical,available,missing:v.remaining-available,late:s.day>a.due}
 }
 // A revision applies only to unsold places. Purchased fabric, goods in
 // transit and accepted orders stay where they are in the original ledger.
 function review(s,m){
  const r=ready(s,m),limit=ceiling(m),pending=changing(m)
  const count=r.late?0:r.physical
  const max=Math.min(m.plan.covered,r.locked+count)
  const over=r.active.filter(v=>!v.o.boxes.every(b=>b.state!=='held')&&(D.blocked(v.c)||s.day>=m.input.due))
  const flags=[]
  for(const x of m.dispatch){
   const c=s.cards[x.id-1],v=c.production.moves[x.n-1]
   if(v&&['short','lost'].includes(v.status))flags.push({title:'调拨'+OfficeData.moveStatus(v),to:'stock:'+x.id})
  }
  for(const row of r.list)if(row.why&&row.why!=='本仓无可用量')flags.push({title:P.key(s.cards[row.id-1])+' · '+row.why,to:(row.why==='质量暂停'?'trace:':row.why==='盘点中'||row.why==='已结账'?'books:':'content:')+row.id})
  const v=m.child?s.cards[m.child-1]:null
  if(v&&!v.production){
   const date=v.plan?.end??v.expected
   const text=!v.purchase?'追单委托'+(v.stage==='quote'?'待签':'已退回'):v.repair?'追单待复检':
    !P.isReady(v)&&s.day>v.expected?'面辅料逾期':OfficeMaking.pending(v)?'外发待收':
    date+(m.input.to?m.input.haul:0)>m.input.due?'追单赶不上本场':''
   if(text)flags.push({title:text,to:OfficeData.link(v)})
  }
  const facts=[limit,r.locked,r.late,r.list.map(x=>[x.id,x.free,x.why]),flags]
  const stale=!!pending&&!same(pending.facts,facts)
  const cut=Math.max(0,limit-max)
  return {...r,limit,max,pending,stale,flags,over,facts,cut}
 }
 function adjust(s,e,m){
  must(live(m),'仅可调整执行中的活动。')
  const {d,op,seq}=e,r=review(s,m),p=r.pending
  if(op==='meetLimit'){
   must(!p,'已有名额申请在审。')
   must(int(d.limit,r.locked,r.max)&&d.limit!==r.limit,'新上限不得低于已接数量，或超过原核准量与已接加现货的较小值。')
   ;(m.limits??=[]).push({seq,limit:d.limit,prior:r.limit,note:d.note,facts:r.facts})
   return ['提交活动限额调整　'+ref(m),r.limit+' → '+d.limit+' 件 · '+d.note]
  }
  must(p&&p.seq===d.request&&typeof d.pass==='boolean','这次申请已经处理，请刷新。')
  if(d.pass){
   must(!r.stale,'库存、订单或追单条件已变，请退回重提。')
   const funds=OfficeHorizon.allowance(s)
   const extra=OfficeHorizon.reserved(s,m,p.limit)-OfficeHorizon.reserved(s,m)
   must(funds===null||extra<=funds,'新增名额所需费用已超资金余量。')
  }
  Object.assign(p,{reply:seq,opinion:d.note,pass:d.pass})
  return [(d.pass?'核准':'退回')+'活动名额　'+ref(m),'当前上限 '+ceiling(m)+' 件 · '+d.note]
 }
 function place(s,e,m){
  const {batch,qty}=e.d,a=m.input
  must(live(m),'请先签发，复盘后不能追加。')
  must(!changing(m),'名额正在复核，暂不接新单。')
  const now=ready(s,m),item=now.list.find(v=>v.id===batch)
  must(!now.late,'活动日已过，请复盘或重新推演。')
  must(item&&!item.why&&int(qty,1,Math.min(item.limit,a.perBox)),'请核对现货、渠道和单包件数。预计在途不能锁库。')
  const c=s.cards[batch-1],O=OfficeBook
  const d={store:a.store,items:D.lots(a.sku,qty),first:a.to,mode:2,cut:0,ads:qty*a.ads,ref:O.unique(s)}
  const q=B.quote(c.production,d)
  must(!q.issue,q.issue)
  must(e.seq<4000,'已达账套可用凭证上限。')
  O.attach(s,e,[{id:batch,op:'lock',d}])
  m.orders.push({id:batch,order:c.refs.length+1,seq:e.seq+1,at:e.seq})
  return ['活动接单　'+ref(m),d.ref+' · '+sizes[a.sku]+' × '+qty]
 }
 function apply(s,e,c){
  const {op,d,seq}=e
  if(op!=='meetOrder')must(text(d.note,120,2),'请写 2 至 120 字的办理依据。')
  if(op==='meetSubmit'||op==='meetReuse')return submit(s,e,c)
  const m=find(s,d.meeting)
  must(m&&m.card===e.id,'请返回原产销单。')
  if(op==='meetOrder')return place(s,e,m)
  if(op==='meetLimit'||op==='meetRecheck')return adjust(s,e,m)
  if(op==='meetClose'){
   must(live(m),'请先签发，且不要重复复盘。')
   must(!changing(m),'先处理本场名额申请。')
   const x=results(s,m)
   m.closed={seq,day:s.day,note:d.note,locked:x.locked,signed:x.signed,gain:x.gain,billed:x.billed,received:x.received}
   return ['关闭本场　'+ref(m),'已接 '+x.locked+' 件 · 已结贡献 '+money(x.gain)+' · '+d.note]
  }
  must(pending(m),'提案已处理，请查看当前记录。')
  if(op==='meetReturn'){
   m.reject=seq;m.feedback=d.note
   return ['退回产销提案　'+ref(m),d.note]
  }
  const status=valid(s,m)
  must(!status.why,status.why)
  if(op==='meetSign')return sign(s,e,c,m,status)
  const i=checks.findIndex(r=>r[2]===op)
  must(i>=0&&!m.checked[i]&&typeof d.pass==='boolean','该岗已签或意见不完整。')
  if(!d.pass){m.reject=seq;m.feedback=d.note}
  else m.checked[i]=seq
  return [checks[i][0]+(d.pass?'通过':'退回')+'　'+ref(m),d.note]
 }
 function tasks(s){
  const out=[]
  for(const m of s.meetings){
   if(!pending(m)&&!live(m))continue
   const c=s.cards[m.card-1],a=m.input
   const add=(who,title,detail,suffix,urgent=false)=>{
    const late=Math.max(0,s.day-a.due)
    out.push({id:c.id,card:c,job:'meeting/'+m.seq+'/'+suffix,to:route(m),who,title:ref(m)+' · '+title,detail,until:a.due,
     late,urgent:!!late||urgent,group:who===3?3:who===7?7:who===10?2:4,direct:true})
   }
   if(pending(m)){
    const status=valid(s,m)
    if(status.why)add(0,'重算产销计划',status.why,4,true)
    else if(m.checked.every(Boolean))add(1,'签发产销计划',D.labels[m.choice],3)
    else checks.forEach(([name,who],i)=>{if(!m.checked[i])add(who,name,m.note,i)})
   }else{
    if(changing(m)){
     add(1,'复核活动名额',ceiling(m)+' → '+changing(m).limit+' 件，复核期间暂停新单。',6,true)
     continue
    }
    const x=ready(s,m)
    add(x.late||!x.remaining||m.choice===3?1:4,x.late||!x.remaining?'复盘活动':'核对现货与名额',
     '上限 '+ceiling(m)+' 件 · 已接 '+x.locked+' 件 · 现可接 '+(x.late?0:x.available)+' 件',5,x.missing>0&&s.day>=a.due)
   }
  }
  return out
 }
 return {signature,find,stage,pending,live,ref,route,valid,checks,run,guard,results,ready,review,changing,ceiling,apply,tasks}
})()
