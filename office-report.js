// All rates are observed within this one simulated business unit. Demand
// assumptions are explicit, and forecasts never reserve material or stock.
const OfficeReport=(()=>{
 const P=OfficeProduct,O=OfficeBook,D=OfficeData,B=SeasonBook
 const {money,sizes}=OrderBook,{sum,combine,zero}=B
 const sumBy=(list,fn)=>sum(list.map(fn))
 const revenue=(list)=>{
  const goods=list.filter(v=>v.o.status!=='void')
  const tallied=goods.filter(v=>v.o.status==='done'||v.o.adjustment)
  const receipt=tallied.map(v=>v.o.adjustment?.original||B.balance(v.c.production,v.o))
  const initial=sumBy(goods,v=>v.o.n),count=sumBy(tallied,r=>r.o.n),sold=sumBy(receipt,r=>r.n),net=sumBy(receipt,r=>r.net)
  return {active:goods.length,billed:tallied.length,initial,count,sold,net,refund:sumBy(receipt,r=>r.refund),gross:sumBy(tallied,v=>v.o.price*v.o.n),
   returned:count-sold,gain:sumBy(receipt,r=>r.gain),orders:goods}
 }
 const perStore=(s,cards=s.cards)=>B.stores.map(([name],store)=>({
  name,store,...revenue(D.allOrders(s).filter(v=>cards.includes(v.c)&&v.o.store===store))
 }))
 const byDay=(s,cards=s.cards)=>{
  const start=Math.max(1,s.day-13),list=[]
  const order=D.allOrders(s).filter(v=>cards.includes(v.c))
  for(let day=start;day<=s.day;day++){
   const r=revenue(order.filter(v=>v.ref.day===day))
   list.push({day,...r})
  }
  return list
 }
 const group=(s,c)=>s.cards.filter(v=>v.d.code===c.d.code&&v.d.tone===c.d.tone&&v.rev===c.rev)
 function profile(s,c){
  const family=group(s,c),p=family.filter(r=>r.production),free=zero(),demand=zero(),pending=zero()
  let first=s.day
  for(const v of family){
   const t=v.production
   if(!t){
    if(v.purchase&&!v.groupHold&&!OfficeRevision.waiting(v))for(let i=0;i<4;i++)pending[i]+=v.d.lots[i]
    continue
   }
   const when=s.rows.find(r=>r.id===v.id&&r.op==='list')
   if(when)first=Math.min(when.day,first)
   const available=OfficeQuality.available(v)
   for(let i=0;i<4;i++)free[i]+=available[i]
   for(const o of t.orders)if(o.status!=='void')for(let i=0;i<4;i++)demand[i]+=o.rest[i]
  }
  const days=s.day-first+1
  return {family,p,free,demand,pending,days,rate:sum(demand)/days}
 }
 function apportion(v,n){
  const total=sum(v)
  if(total===0||!n)return zero()
  const exact=v.map(x=>x*n/total),units=exact.map(Math.floor)
  const residual=exact.map((x,i)=>[x-units[i],i]).sort((a,b)=>b[0]-a[0]||a[1]-b[1])
  const rest=n-sum(units)
  for(let i=0;i<rest;i++)units[residual[i][1]]++
  return units
 }
 function forecast(s,c,opts){
  P.must(!c?.retired,OfficeRevision.superseded(c))
  const {perDay,days,safety,include,base,vendor,store,price,ads,cap}=opts
  P.must(c?.sealed&&B.int(days,1,50)&&B.int(safety,0,10)&&B.int(perDay,0,300)&&B.int(cap,6,480),'请填写日均 0 至 300、覆盖 1 至 50 天、缓冲 0 至 10 天与单批上限 6 至 480。')
  P.must(B.int(vendor,0,2)&&B.int(store,0,2)&&B.int(price,100,9999900)&&B.int(ads,0,9999990),'请核对工厂、渠道、预估单价和单件投放。')
  const x=profile(s,c),source=base===1&&sum(x.demand)?x.demand:c.d.lots
  const required=apportion(source,(days+safety)*perDay)
  const cover=include?combine(x.free,x.pending):x.free
  const missing=combine(required,cover,-1).map(n=>Math.max(0,n)),gap=sum(missing)
  let lots=apportion(missing,Math.min(cap,gap))
  const minimum=P.suppliers[vendor].minimum
  if(gap&&gap<minimum&&minimum<=cap)lots=apportion(missing,minimum)
  lots=lots.map(n=>Math.min(n,240))
  const order=sum(lots),cost=P.quote({...c.d,lots:order?lots:c.d.lots},vendor)
  const unit=cost.unit,contribution=price-unit-B.stores[store][1]-1200-ads
  const risk=!order?'已有数量可覆盖当前设定。':cost.risk|| (price<c.d.floor?'预估成交价低于批准底价。':contribution<0?'按试算每件亏损 '+money(-contribution)+'。':'')
  const d={...c.d,lots,due:s.day+Math.max(1,days)}
  const plans=order?P.recommendations(s,{id:s.cards.length+1,d,purchase:cost,material:zero(),expected:s.day+cost.vendor.days,plan:null}):[]
  const estimate=plans[0],before=estimate?Math.max(0,estimate.end-s.day):0
  const atRisk=apportion(source,before*perDay).map((x,i)=>Math.max(0,x-cover[i]))
  const diff=combine(cover,lots).map((n,i)=>n-required[i])
  return {...x,required,missing,order,gap,cover,lots,cost,unit,contribution,estimate,atRisk,diff,d,
   risk:risk||(!estimate?'排程区间内产能不足。':'')}
 }
 function trend(s,cards=s.cards){
  const orders=D.allOrders(s).filter(r=>cards.includes(r.c)&&r.o.status!=='void')
  const buckets=new Map()
  const add=(r,detail,k,n)=>{
   const key=detail
   const a=buckets.get(key)||{detail,refund:0,swap:0,amount:0,pending:0,orders:[]}
   a[k]+=n;a.orders.push(r)
   if(k==='refund')a.amount+=r.o.price*n
   buckets.set(key,a)
  }
  for(const r of orders){
   for(const ret of r.o.returns)add(r,B.reasons[ret.reason],'refund',ret.qty)
   for(const ex of r.o.exchanges)add(r,'换码 '+sizes[ex.sku]+' → '+sizes[ex.to],'swap',ex.qty)
   const q=O.hasCase(r.c,r.o.id),a=r.o.claim
   if(q)add(r,B.reasons[q.reason],'pending',q.qty)
   if(a&&(!a.exchange||['return','dispatch'].includes(a.stage)))add(r,a.exchange?'换码 '+sizes[a.sku]+' → '+sizes[a.to]:B.reasons[a.reason],'pending',a.qty)
  }
  return [...buckets.values()].sort((a,b)=>b.refund+b.swap+b.pending-a.refund-a.swap-a.pending)
 }
 return {perStore,byDay,profile,forecast,apportion,revenue,trend,group}
})()
