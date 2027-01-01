// These are read-only projections of the current card, not cached counters.
const OfficeData=(()=>{
 const P=OfficeProduct,O=OfficeBook,Q=OfficeQuality,B=SeasonBook,{money,sizes}=OrderBook
 const steps=['版房','采购','生产','仓配','上新','订单','售后','财务']
 const blocks={draft:['design',8,'送样制版'],sample:['design',2,'实测样衣'],revise:['design',8,'登记返修'],proof:['design',1,'审核封样'],
  cost:['supply',9,'比价下单'],quote:['supply',1,'审核委托'],buy:['supply',9,'核对到料'],first:['plan',2,'首件检验'],
  adjust:['plan',8,'停线纠正'],sew:['plan',10,'分批报工'],inspect:['plan',2,'复检返修件'],inbound:['stock',3,'验收成衣']}
 function card(c){
  if(c.retired&&!c.purchase)return ['revision',8,'查看新版']
  if(OfficeTrial.pending(c))return ['tryout',2,'登记试穿回验']
  if(OfficeRevision.waiting(c)&&c.stage==='inbound')return ['revision',2,'核对版签']
  if(c.stage!=='sell'){
   if(OfficePartner.task(c))return ['supplier',...OfficePartner.task(c).slice(0,2)]
   const [target,who,title]=blocks[c.stage]
   if(c.stage==='first'&&!c.plan)return ['plan',10,'安排产能']
   return [target,who,title]
  }
  const t=c.production
  if(Q.active(c)){
   const next=Q.checks(c)[0]
   return ['trace',next?.[1]??1,next?.[2]||'主管放行']
  }
  if(c.groupHold&&O.catalog(c,2))return ['group',4,'转团购订单']
  if(t.closed||t.count)return ['books',1,t.closed?'查看结账':'盘点复核']
  if(!c.proofs.length||['revise','archived'].includes(c.proofs.at(-1)?.state))return ['content',4,'制作商品页']
  if(c.proofs.at(-1)?.state==='pending')return ['content',1,'审核资料']
  if(!c.listings.some(Boolean))return ['content',t.channels.some(x=>x.status==='review')?7:4,'渠道核价']
  if(O.opened(c).length)return ['relay',4,'确认回传']
  return ['orders',4,'接单与履约']
 }
 const link=c=>card(c)[0]+':'+c.id
 const status=c=>c.groupHold&&c.production&&!Q.active(c)?'团体预留':c.retired&&!c.purchase?'旧版留档':OfficeRevision.waiting(c)&&c.stage==='inbound'?'待核旧版标签':Q.active(c)?'质量暂停':!c.production?P.stages[c.stage]:c.production.closed?'已结账':c.production.count?'盘点中':
   c.listings.some((_,i)=>O.catalog(c,i))?'在售':card(c)[2]
 const branch=c=>['新款','加色','追单','改版'][c.mode]
 // Company-level adjustments never rewrite a sales settlement or the
 // original PO. Use the same signed entries for daily, cash and forecasts.
 function adjustments(c){
  const list=[]
  for(const v of c.lossCases||[])if(OfficeRecovery.accepted(v)){
   const label=OfficeRecovery.ref(v),to=OfficeRecovery.route(c,v)
   if(v.cost)list.push({c,ref:label+'-OUT',to,party:'供货额外支出',sign:-1,due:v.cost,paid:v.cost,left:0,seq:v.review.seq})
   if(v.reply?.grant)list.push({c,ref:label,to,party:c.purchase.vendor.name+'补偿',sign:1,due:v.reply.grant,
    paid:OfficeRecovery.paid(v),left:OfficeRecovery.outstanding(v),seq:v.review.seq,moves:v.receipts,when:v.reply.due})
  }
  for(const v of c.grades||[])if(v.posted&&v.cost)list.push({c,ref:'RF-'+P.pad(v.seq,3),to:'exit:'+c.id,party:'退件整修',
   sign:-1,due:v.cost*v.qty,paid:v.cost*v.qty,left:0,seq:v.posted,repair:true})
  return list
 }
 const counts=()=>({batches:0,sales:0,orders:0,net:0,sold:0,contribution:0,free:0,quarantined:0,locked:0,transit:0,hold:0,damaged:0,value:0,cash:0,receivable:0,payable:0,goods:0,paid:0,wip:0,inbound:0,refund:0,open:0})
 function totals(cards){
  const a=counts()
  for(const c of cards){
   a.batches++
   if(c.retired&&!c.purchase)continue
   a.goods+=P.qty(c)
   if(c.lossCases||c.grades)for(const v of adjustments(c)){
    a.cash+=v.paid*v.sign
    a.receivable+=v.left
    a.contribution+=v.due*v.sign
   }
   if(!c.production){
    if(c.purchase)a.wip+=P.qty(c)-P.packed(c)+c.repair
    if(c.stage==='inbound')a.inbound+=P.qty(c)
    continue
   }
   const t=c.production,x=B.totals(t)
   a.inbound+=t.received
   for(const k of ['net','sold','contribution','free','locked','transit','hold','damaged','value','cash','refund'])a[k]+=x[k]
   if(Q.active(c)){a.free-=x.free;a.quarantined+=x.free}
   else if(c.groupHold){a.free-=x.free;a.dedicated=(a.dedicated||0)+x.free}
   for(const k of ['receivable','payable','open'])a[k]+=t.cash[k]
   a.sales+=x.count
   a.orders+=t.orders.filter(o=>o.status!=='void').length
  }
  return a
 }
 // A read-only player has one cursor. Keep the metrics and garment revision
 // for each visited receipt, never one full ledger per frame.
 function timeline(source){
  let work=O.start(),product=null
  const frames=[{day:work.day,product,...counts()}]
  return n=>{
   P.must(B.int(n,0,source.events.length),'请重新选择回放位置。')
   while(frames.length<=n){
    const evt=source.events[frames.length-1]
    O.record(work,structuredClone(evt))
    const c=work.cards[(evt.id||product?.id)-1]
    if(c)product={id:c.id,d:c.d,rev:c.rev}
    const {batches,orders,free,locked,sold,net,cash,contribution}=totals(work.cards)
    frames.push({day:work.day,product,batches,orders,free,locked,sold,net,cash,contribution})
   }
   if(n===source.events.length)work=null
   return frames[n]
  }
 }
 const moveStatus=m=>({moving:'在途',done:'已到齐',short:'短收',found:'已查回',lost:'已报损'}[m.status])
 function orderStatus(c,o){
  if(Q.active(c)&&o.status!=='void'&&o.boxes.some(b=>b.state==='held'))return '质量暂停'
  if(O.hasCase(c,o.id))return '顾客申请'
  if(o.claim){
   if(o.claim.stage==='return')return o.claim.exchange?'待收原件':'退件待收'
   return {review:'退款待核',sent:'待查退款',unknown:'退款未明',dispatch:'待补发',replacement:'补发在途',stalled:'补发滞留'}[o.claim.stage]
  }
  if(o.gap)return '结算差异'
  if(o.boxes.some(p=>p.state==='stalled'))return '包裹滞留'
  if(o.boxes.some(p=>p.state==='held')&&o.status!=='void')return o.boxes.some(p=>p.state!=='held')?'部分出库':o.boxes.some(p=>O.picked(c,o,p.at))?'拣货中':'待拣发'
  return {locked:'待发货',moving:'运输中',signed:o.adjustment?'待补扣':'待结算',done:'已结算',void:'已撤单'}[o.status]
 }
 const cashStatus=d=>d.pending?({checking:'待回查',unknown:'回执未明',review:'待复核'}[d.pending.status]):d.left?d.sign===1?'待收款':'待付款':'已核平'
 const allOrders=s=>s.cards.flatMap(c=>(c.production?.orders||[]).map(o=>({c,o,ref:c.refs[o.id-1],label:orderStatus(c,o)}))).sort((a,b)=>b.ref.at-a.ref.at)
 const allBills=s=>s.cards.flatMap(c=>(c.production?.cash.docs||[]).map((d,i)=>({c,d,n:i+1,label:cashStatus(d)})))
 const orderName=(c,id)=>P.key(c)+' / '+c.production.orders[id-1].ref
 const phase=c=>!c.sealed?0:!c.purchase||c.stage==='buy'?1:c.stage!=='sell'?c.stage==='inbound'?3:2:
   c.production.closed?7:c.production.orders.some(o=>o.claim)||c.after.some(a=>a.status==='open')?6:
   c.production.orders.some(o=>o.status!=='done'&&o.status!=='void')?5:
   c.production.orders.some(o=>o.status==='done')?7:4
 function tasks(s){
  const list=[]
  for(const c of s.cards){
   if(c.retired&&!c.purchase)continue
   const d=c.d,t=c.production
   const add=(target,who,title,detail='',urgent=false,until=0,group=0,no=0)=>{
    const late=until&&until<s.day
    list.push({id:c.id,to:(target==='plan'&&c.room?'floor':target)+':'+c.id+(no?':'+no:''),job:target+'/'+no+(target==='voice'||target==='plan'&&c.stage==='sew'&&who===2?'/'+who:''),who,title,detail,urgent:!!(urgent||late),late:late?s.day-until:0,until,group,card:c})
   }
   if(!t){
    const [target,who,title]=card(c)
    const section=blocks[c.stage][0]
    const risk=['revise','adjust','inspect'].includes(c.stage)||c.plan?.late||B.sum(c.bad)&&!P.isReady(c)
    const desc=c.stage==='buy'?P.short(c).map((n,i)=>n?c.purchase.rows[i].name+' '+P.qtyLabel(n,i):'').filter(Boolean).join(' · '):
     c.stage==='sew'?'已报 '+P.packed(c)+' / '+P.qty(c)+' 件':P.stages[c.stage]+' · '+P.qty(c)+' 件'
    const vendor=OfficePartner.task(c)
    const making=OfficeMaking.tasks(s,c)
    if(!(OfficeRevision.waiting(c)&&c.stage==='inbound')&&!(c.stage==='first'&&making.length&&c.plan)&&!(c.stage==='sew'&&OfficeMaking.pending(c)&&!OfficeWorkshop.next(s,c))){
     add(target,who,title,vendor?vendor[2]:desc,risk||vendor?.[3],c.stage==='buy'?c.expected:d.due,{design:0,supply:1,plan:2,stock:3}[section])
    }
    list.push(...making)
    if(c.stage==='buy'&&!c.plan)add('plan',10,'预排工单','计划 D'+d.due+' 交付',false,d.due-1,2)
    if(c.repair&&c.stage==='sew')add('plan',2,'复验返修件',c.repair+' 件',true,d.due,2)
   }
   const art=c.proofs.at(-1)?.state==='archived'?null:c.proofs.at(-1)
   if(c.sealed&&(!art||art.state==='revise'))add('content',4,art?'补正上新材料':'准备上新材料',art?.advice||d.name,!!art,d.due,4)
   if(art?.state==='pending')add('content',1,'审核商品素材',art.art.title,false,d.due,4)
   const cut=OfficeMedia.latest(c)
   if(cut?.state==='pending')add('media',1,'复核上新短片','F'+cut.id+' · '+OfficeMedia.duration(cut.film)+' 秒',false,d.due,4,cut.id)
   for(const v of c.leads)if(!['answered','ordered','finished'].includes(v.status)){
    add('consult',v.status==='assigned'?v.who:5,v.ref+' · '+OfficeConsult.names[v.status],v.lines.at(-1).note,false,s.rows[v.lines.at(-1).seq-1].day+1,6,v.id)
   }
   for(const v of OfficeVoice.comments(c)){
    const note=OfficeVoice.summary(c,v),ref=c.refs[v.id-1].ref
    if(v.status!=='visible')add('voice',v.status==='pending'?1:5,ref+' · '+({open:'起草评价回复',revise:'退回修改回复',pending:'复核店铺回复'}[v.status]),note,v.stars<3,v.day+1,6,v.id)
    if(!v.fix&&(v.stars<=3||v.topic<6))add('voice',0,ref+' · 评估改进',note,false,v.day+3,0,v.id)
    if(v.fix?.stage==='proposed')add('voice',0,'建立改版样衣',OfficeVoice.detail(v.fix),false,v.day+4,0,v.id)
    if(v.fix?.stage==='draft'&&s.cards[v.fix.target-1].sealed)add('voice',2,'改版结果回验',note,false,0,0,v.id)
   }
   if(!t||t.closed)continue
   const ads=OfficePromo.blocking(s,c)
   for(const p of ads){
    const stage=OfficePromo.state(s,c,p)
    if(stage==='pending')add('promo',7,'核价 · '+p.name,OfficePromo.bad(c,p)||money(p.price-p.cut),!!OfficePromo.bad(c,p),p.start,4,p.id)
    if(stage==='full')add('promo',4,'活动达到上限',p.name,false,p.end,4,p.id)
   }
   const frozen=Q.active(c)
   if(frozen){
    const list=Q.checks(c),ref=Q.current(c)
    for(const [n,who,title] of list.length?list:[[6,1,'主管放行']])
     add('trace',who,title,ref.ref+' · '+Q.issues[ref.issue],true,s.rows[ref.seq-1].day+1,2,n)
   }
   if(!frozen&&!t.channels.some(x=>['review','live'].includes(x.status))&&art?.state==='ok')add('content',4,'提报渠道价','底价 '+money(d.floor),false,d.due,4)
   if(!frozen)t.channels.forEach((chan,i)=>{
    if(chan.status==='review')add('content',7,'复核'+B.stores[i][0]+'价格',money(chan.price),false,d.due,4,i+1)
    if(chan.status==='change')add('content',4,'重报'+B.stores[i][0]+'价格',money(chan.price),true,d.due,4,i+1)
   })
   for(const m of O.opened(c))add('relay',4,m.type+' · '+O.response[m.state],m.no,m.state!=='ready',0,4,m.id)
   for(const [mi,m] of t.moves.entries())if(B.sum(m.left))add('stock',3,m.ref+' · '+moveStatus(m),B.mix(m.left),m.status==='short',0,3,mi+1)
   if(B.sum(t.hold.flat()))add('stock',2,'退件仓待检',B.sum(t.hold.flat())+' 件',true,0,3)
   for(const o of t.orders){
    if(o.status==='void'||o.status==='done'&&!O.hasCase(c,o.id))continue
    const a=o.claim,query=O.hasCase(c,o.id),label=orderStatus(c,o),abnormal=/未明|滞留|差异/.test(label)
    const aft=!!(a||query),pack=o.boxes.some(p=>p.state==='held')
    const batch=!aft&&o.status==='signed'&&OfficeGroup.entry(s,c,o.id)
    if(batch&&!batch.r.accept)continue
    if(frozen&&(pack||a?.stage==='dispatch'))continue
    const role=query?5:a?{return:3,review:7,sent:6,unknown:6,dispatch:3,replacement:5,stalled:3}[a.stage]:
     o.status==='signed'?7:pack||abnormal?3:5
    const target=aft?'service':o.status==='signed'?'order':pack||abnormal?'ship':'order'
    const span=c.refs[o.id-1]
    const due=pack?(OfficeGroup.entry(s,c,o.id)?.r.due??span.day+1):0
    add(target,role,o.ref+' · '+label,span.ref+'　'+B.mix(o.items),abnormal||!!query,due,aft?6:target==='ship'?3:5,o.id)
   }
   t.cash.docs.forEach((bill,i)=>{
    if(bill.left)add('cash',bill.pending?.status==='review'?7:6,cashStatus(bill)+' · '+bill.party,money(bill.left),bill.pending?.status==='unknown'||bill.sign>0&&bill.left>s.policy.exposure,0,7,i+1)
   })
   if(!c.groupHold&&!ads.length&&!frozen&&cut?.state!=='pending'&&!B.blockers(t).length&&!O.opened(c).length&&!c.after.some(a=>a.status==='open')&&art?.state!=='pending'){
    if(t.periods.length&&t.trail.length===t.periods.at(-1).last+1)add('orders',4,'新账期','继续接单或售后',false,0,5)
    else add('books',t.count?1:3,t.count?t.count.diff?'处理盘点差异':'确认结账':'期末盘点',B.totals(t).free+' 件可售',t.count?.diff,0,7)
   }
  }
  if(s.meetings.length)list.push(...OfficeCouncil.tasks(s))
  if(s.meetings.length)list.push(...OfficeMemory.tasks(s))
  if(s.ranges)list.push(...OfficeSeason.tasks(s))
  if(s.changes)list.push(...OfficeRevision.tasks(s))
  for(const c of s.cards)if(c.lossCases)list.push(...OfficeRecovery.tasks(s,c))
  for(const c of s.cards)if(c.sellingPlans)list.push(...OfficeExit.tasks(s,c))
  if(s.clothRules)list.push(...OfficeStandards.tasks(s))
  if(s.groupSales)list.push(...OfficeGroup.tasks(s))
  if(s.visitConsent)list.push(...OfficeRetail.tasks(s))
  if(s.rescues)list.push(...OfficeDelay.tasks(s))
  for(const c of s.cards)if(c.cutting)list.push(...OfficeCut.tasks(s,c))
  for(const c of s.cards)if(c.issues?.length)list.push(...OfficeResolution.tasks(s,c))
  return list.sort((a,b)=>Number(b.urgent)-Number(a.urgent)||b.late-a.late||(a.until||Infinity)-(b.until||Infinity)||b.id-a.id)
 }
 function risks(s){
  const result=[]
  for(const c of s.cards){
   if(c.retired&&!c.purchase)continue
   const key=P.key(c),t=c.production
   if(!t){
    if(c.d.due<=s.day+s.policy.due||c.plan?.late)result.push({name:'交期',id:c.id,label:key,detail:'D'+c.d.due+' · '+status(c),to:link(c)})
    continue
   }
   if(t.closed)continue
   if(Q.active(c))result.push({name:'质量暂停',id:c.id,label:key,detail:Q.issues[Q.current(c).issue],to:'trace:'+c.id})
   else B.sellable(t).forEach((q,i)=>{
    if(c.d.lots[i]&&q<s.policy.low)result.push({name:'缺码',id:c.id,label:key+' / '+sizes[i],detail:'可售 '+q+' 件',to:'stock:'+c.id})
   })
   if(t.cash.receivable>s.policy.exposure)result.push({name:'待收',id:c.id,label:key,detail:money(t.cash.receivable),to:'cash:'+c.id})
   for(const m of O.opened(c))if(m.state!=='ready')result.push({name:'回传',id:c.id,label:m.no,detail:O.response[m.state],to:'relay:'+c.id+':'+m.id})
  }
  return result
 }
 return {steps,card,link,status,branch,adjustments,totals,timeline,orderStatus,cashStatus,moveStatus,allOrders,allBills,orderName,phase,tasks,risks}
})()
