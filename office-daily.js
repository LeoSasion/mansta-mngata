// Rebuild each business day from the journal. Flow values are changes,
// not cumulative totals counted again on every date.
const OfficeDaily=(()=>{
 const D=OfficeData,O=OfficeBook
 const definitions=[
  ['net','已结净销','按结算记录确认，跨期退货在补记时冲减。'],
  ['contribution','经营贡献','订单已结贡献减库存损失、已核供货支出与整修费，加核准补偿。'],
  ['cash','净现金','含已核销收付、已收供方补偿、确认的额外支出和整修费。'],
  ['free','可售件数','含两仓可售，不含锁库、团体专批预留、隔离和质量暂停。','件'],
  ['receivable','待收','已核账单中仍待收取的金额。'],
  ['payable','待付','应付货款和补扣中仍未核销的金额。'],
  ['sold','净销件数','已结销售件数扣已结退货件数。','件'],
  ['locked','锁库','已预留但仍未出库的件数。','件'],
  ['refund','退款','以结算确认的累计退款金额为准。'],
  ['value','库存货值','可售、锁定、在途和隔离库存的合计账面成本。']
 ]
 const keys=definitions.map(v=>v[0])
 function object(value){
  const row={}
  for(const k of keys)row[k]=value(k)
  return row
 }
 const change=(a,b)=>object(k=>b[k]-a[k])
 const add=(a,v)=>{for(const k of keys)a[k]+=v[k]}
 const computed=new WeakMap()
 function view(s){
  const cached=computed.get(s)
  if(cached?.size===s.events.length)return cached
  const work=O.start(),byCard=new Map(),zero=object(()=>0)
  let company=zero
  const days=[]
  function start(day){
   // Only the new day's closing values change. Earlier balances stay fixed.
   const item={day,from:work.events.length,before:company,after:{...company},items:[],d:object(()=>0)}
   company=item.after
   days.push(item)
   return item
  }
  let cur=start(1)
  for(const e of structuredClone(s.events)){
   const r=O.record(work,e)
   const prior=byCard.get(e.id)||zero
   const c=e.id?work.cards[e.id-1]:null
   // Extra supplier expenses can be confirmed before the goods arrive.
   const now=c?.production||c?.lossCases?D.totals([c]):zero
   const diff=change(prior,now)
   if(now!==prior){
    byCard.set(e.id,now)
    add(company,diff)
    add(cur.d,diff)
   }
   cur.items.push({r,diff})
   cur.end=r.seq
   if(e.op==='tick')cur=start(work.day)
  }
  for(const v of days)v.end??=v.from
  const all=D.totals(s.cards)
  OfficeProduct.must(keys.every(k=>company[k]===all[k]),'日报与经营总览不一致，请核对凭证。')
  const z={days,size:s.rows.length}
  computed.set(s,z)
  return z
 }
 function range(s,day,n=1,previous){
  const {days}=view(s),end=days.find(v=>v.day===day)||days.at(-1)
  const min=n===0?1:Math.max(1,end.day-n+1)
  const included=days.filter(v=>v.day>=min&&v.day<=end.day)
  const first=included[0],items=included.flatMap(v=>v.items),by=new Map()
  for(const {r,diff} of items){
   if(!r.id)continue
   if(!by.has(r.id))by.set(r.id,{id:r.id,count:0,diff:object(()=>0)})
   const v=by.get(r.id);v.count++;add(v.diff,diff)
  }
  // Changing only the span keeps the same cut of the same journal.
  const sameCut=previous?.days===days&&previous.end===end.end
  const snapshot=end.end===s.rows.length?s:sameCut?previous.snapshot:O.at(s,end.end)
  return {day:end.day,n,min,items,rows:[...by.values()],snapshot,from:first.from,end:end.end,
   diff:change(first.before,end.after),before:first.before,after:end.after,days}
 }
 return {definitions,keys,view,range}
})()
