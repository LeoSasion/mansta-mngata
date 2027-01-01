// Synthetic cash planning. Each outstanding cent belongs to one source.
// Journaled receipts affect the balance. Expected dates only affect plans.
const OfficeHorizon=(()=>{
 const P=OfficeProduct,B=SeasonBook,{int,sum}=B,{must}=P,{money}=OrderBook
 const signature={setHorizon:[7,'settings note'],cashDate:[6,'doc day note']}
 const defaults={initial:6500000,minimum:800000,daysIn:7,daysOut:5,delay:14,fixed:140000,pending:false,limit:false}
 const settings=s=>s.horizon?.settings||defaults
 function check(a){
  must(P.keys(a,Object.keys(defaults).join(' '))&&[a.initial,a.minimum,a.fixed].every(v=>int(v,0,10000000000)),'资金、缓冲和周支出应在 0 至一亿元之间。')
  must([a.daysIn,a.daysOut,a.delay].every(v=>int(v,0,180)),'收款、付款与延迟天数均为 0 到 180 的整数。')
  must(typeof a.limit==='boolean'&&typeof a.pending==='boolean','请核对采购范围与资金限制。')
 }
 function apply(s,e,c){
  const {d,seq}=e
  must(P.text(d.note,100,2),'请填写 2 至 100 字的安排依据。')
  if(e.op==='setHorizon'){
   check(d.settings)
   must(!s.horizon||!B.same(s.horizon.settings,d.settings),'资金假设未变化。')
   s.horizon={...d,seq}
   return ['确认资金预测条件','期初 '+money(d.settings.initial)+' · 预留 '+money(d.settings.minimum)+' · '+d.note]
  }
  const doc=c.production?.cash.docs[d.doc-1]
  must(int(d.doc,1,c.production?.cash.docs.length||0)&&doc?.left,'请核对未结清的原单。')
  must(int(d.day,s.day,s.day+365),'预计日期应在今天起 365 天内。')
  const src=c.dueDates[d.doc-1]
  must(src.when!==d.day,'该笔预计日期未变。')
  src.when=d.day;src.seq=seq;src.note=d.note
  return ['安排预计'+(doc.sign>0?'收款':'付款'),doc.ref+' · D'+d.day+' · '+d.note]
 }
 // Approved operating expenses are a hold, not a cash posting. Once a
 // sale is settled, its fees belong to that order's net statement.
 function reserved(s,m,limit=OfficeCouncil.ceiling(m)){
  const {plan:p}=m
  const billed=sum(m.orders.map(x=>{
   const o=s.cards[x.id-1].production.orders[x.order-1]
   return o&&(o.status==='done'||o.adjustment)?o.n:0
  }))
  return p.move+(p.covered?Math.ceil((p.money.ads+p.money.ship)*(limit-billed)/p.covered):0)
 }
 function forecast(s,a=settings(s)){
  check(a)
  const rows=[],unknown=[],horizon=s.day+90
  const add=(r,at,delta)=>{
   const day=Math.max(s.day,at)
   rows.push({...r,at,day,late:delta>0?day+a.delay:day,delta})
  }
  let journal=0,incidentNet=0,restoreCost=0
  const commitments=new Map()
  for(const {c,range} of OfficeSeason.open(s))commitments.set(c.id,range)
  for(const m of s.meetings){
   if(!m.sign)continue
   if(m.child&&!m.released)commitments.set(m.child,m)
   if(m.closed)continue
   const hold=reserved(s,m)
   if(hold)add({id:m.card,tag:OfficeCouncil.ref(m),who:'活动费用预留',kind:'reserve',to:OfficeCouncil.route(m)},s.day,-hold)
  }
  for(const c of s.cards){
   if(c.grades||c.lossCases)for(const x of OfficeData.adjustments(c)){
    if(x.repair)restoreCost+=x.paid
    else incidentNet+=x.sign*x.paid
    if(x.left)add({id:c.id,tag:x.ref,who:'工厂约定补偿',kind:'recovery',to:x.to},x.when,x.left)
   }
   const t=c.production
   if(t){
    journal+=t.cash.net
    for(const [n,d] of t.cash.docs.entries()){
     if(!d.left)continue
     const p=d.pending,src=c.dueDates[n]
     const due=src.when??(src.day+(d.sign>0?a.daysIn:a.daysOut))
     const r={id:c.id,doc:n+1,tag:d.ref,who:d.party,manual:src.seq||0,source:src.origin,to:'cash:'+c.id+':'+(n+1),kind:'bill'}
     const uncertain=p&&['checking','unknown'].includes(p.status)?p.amount:0
     if(uncertain){
      const u={...r,tag:p.serial,kind:'uncertain',delta:d.sign*uncertain}
      unknown.push(u)
      if(d.sign<0)add(u,s.day,-uncertain)
     }
     if(d.left>uncertain)add(r,due,d.sign*(d.left-uncertain))
    }
   }else if(c.purchase||(a.pending||commitments.has(c.id))&&c.stage==='quote'){
    const signed=!!c.purchase,total=(c.purchase||c.request).total
    const ready=c.plan?.end??c.d.due
    const who=signed?'已签未入库':commitments.has(c.id)?'已核企划待审采购':'待审委托'
    add({id:c.id,tag:P.key(c),who,to:'supply:'+c.id,kind:signed?'purchase':'quote'},ready+a.daysOut,-total)
   }
  }
  journal+=incidentNet-restoreCost
  const opening=a.initial+journal
  for(let i=0;i<13;i++)if(a.fixed)add({tag:'第 '+(i+1)+' 周',who:'每周固定支出',kind:'fixed'},s.day+7*i+6,-a.fixed)
  function project(key){
   let min=opening,hit=opening<a.minimum?s.day:null,closing=opening
   const ordered=rows.filter(v=>v[key]<=horizon).sort((x,y)=>x[key]-y[key]||x.delta-y.delta)
   const weeks=Array.from({length:13},(_,i)=>({i,start:s.day+i*7,income:0,cost:0,rows:[]}))
   for(const x of ordered){
    const week=weeks[Math.floor((x[key]-s.day)/7)]
    if(x.delta>0)week.income+=x.delta
    else week.cost-=x.delta
    week.rows.push(x)
   }
   for(const w of weeks){
    w.open=closing;w.min=closing
    for(const x of w.rows){
     // Conservative intra-day order: pay before receipt on the same day.
     closing+=x.delta
     w.min=Math.min(w.min,closing)
     if(closing<a.minimum&&hit===null)hit=x[key]
    }
    min=Math.min(min,w.min)
    w.close=closing
   }
   return {weeks,closing,min,hit,gap:Math.max(0,a.minimum-min),space:Math.max(0,min-a.minimum),beyond:rows.filter(r=>r[key]>horizon)}
  }
  return {rows,unknown,journal,incidentNet,restoreCost,opening,normal:project('day'),delay:project('late')}
 }
 function allowance(s){
  const a=settings(s)
  return a.limit?forecast(s,a).delay.space:null
 }
 return {signature,defaults,settings,apply,forecast,allowance,reserved}
})()
