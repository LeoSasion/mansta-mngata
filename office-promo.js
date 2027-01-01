// Promotions are optional. Allocation follows the order in the same ledger.
// Voids before shipment free the quota. Returns after fulfillment do not.
const OfficePromo=(()=>{
 const P=OfficeProduct,B=SeasonBook,{must,text}=P,{money}=OrderBook
 const signature={promote:[4,'store name cut ads limit start end'],vetPromo:[7,'id pass note'],endPromo:[4,'id note']}
 const stages={pending:'待财务核价',denied:'已退回',ready:'未开始',live:'进行中',halted:'质量暂停',ended:'已结束',full:'已用完',expired:'已到期'}
 const linked=(c,p)=>p.orders.map(i=>c.production.orders[i-1])
 const reserved=(c,p)=>B.sum(linked(c,p).filter(o=>o.status!=='void').map(o=>o.n))
 const left=(c,p)=>p.limit-reserved(c,p)
 const bad=(c,p)=>{
  const ch=c.production.channels[p.store]
  const gap=p.price-p.cut-ch.floor,profit=p.price-p.cut-c.purchase.unit-B.stores[p.store][1]-1200-p.ads
  return gap<0?'预计低于底价 '+money(-gap):profit<0?'预计每件亏损 '+money(-profit):''
 }
 const state=(s,c,p)=>p.stop?'ended':p.denied?'denied':s.day>p.end?'expired':!p.approval?'pending':s.day<p.start?'ready':
  OfficeQuality.active(c)?'halted':left(c,p)?'live':'full'
 const blocking=(s,c,k)=>c.promos.filter(p=>(k===undefined||p.store===k)&&['pending','ready','live','halted','full'].includes(state(s,c,p)))
 const active=(s,c,k)=>c.promos.find(p=>p.store===k&&state(s,c,p)==='live')
 const ticket=(s,c,k)=>{
  const ch=c.production.channels[k],promo=active(s,c,k)
  return {price:ch.price-(promo?.cut||0),rev:ch.rev,cut:promo?.cut||0,ads:promo?.ads||0,promo:promo?.id||0,offer:promo}
 }
 function check(s,c,d){
  const {store:k,cut,ads,name,limit,start,end}=d,price=c.production?.channels[k]?.price
  must(!OfficeBook.blocked(c)&&!OfficeQuality.active(c)&&B.int(k,0,2)&&OfficeBook.catalog(c,k),'请先完成渠道报价与上架，暂停批次需先放行。')
  must(text(name,24,2)&&!/绝对|全网最低|百分之百|100\s*[%％]/.test(name),'请填写 2 至 24 字的活动名，避免夸大承诺。')
  must(B.int(cut,1,price-1)&&B.int(ads,0,20000),'单件优惠需小于标价，单件投放请填 0 至 200 元。')
  must(B.int(limit,1,480),'请设置 1 至 480 件活动额度。')
  must(B.int(start,s.day,s.day+60)&&B.int(end,start,start+30),'可在 60 天内开始，最长 31 天，含首尾两日。')
  must(!blocking(s,c,k).some(r=>start<=r.end&&end>=r.start),'该渠道在此期间已有活动。请错开时间或结束旧活动。')
  const p={...d,price}
  return {price,floor:c.production.channels[k].floor,pay:price-cut,spend:limit*ads,discount:limit*cut,profit:price-cut-c.purchase.unit-B.stores[k][1]-1200-ads,warning:bad(c,p)}
 }
 function apply(s,e,c){
  const {op,d,seq}=e
  if(op==='promote'){
   const q=check(s,c,d),id=c.promos.length+1
   const p={id,seq,price:q.price,...d,rev:OfficeBook.catalog(c,d.store).rev,orders:[]}
   c.promos.push(p)
   return ['活动报审　'+d.name,B.stores[d.store][0]+'　'+money(q.pay)+' × '+d.limit+'　D'+d.start+' – D'+d.end+(q.warning?'　'+q.warning:'')]
  }
  const p=c.promos[d.id-1]
  must(B.int(d.id,1,c.promos.length)&&blocking(s,c).includes(p),'活动已结束或不在本期。')
  if(op==='endPromo'){
   must(text(d.note,96,2),'请填写提前结束原因。')
   p.stop=seq;p.reason=d.note
   return ['终止活动　'+p.name,d.note]
  }
  must(!p.approval&&typeof d.pass==='boolean'&&text(d.note,96,d.pass?0:2),'请核对待审状态或填写退回意见。')
  if(d.pass){
   must(!OfficeBook.blocked(c)&&!OfficeQuality.active(c)&&OfficeBook.catalog(c,p.store)?.rev===p.rev,'渠道版本变化或暂停经营。')
   const warning=bad(c,p)
   must(!warning,warning+'，请退回运营重报。')
  }
  p.approval=seq;p.denied=!d.pass;p.note=d.note
  return [(d.pass?'活动通过　':'活动退回　')+p.name,d.note||money(p.price-p.cut)+' · D'+p.start+' – D'+p.end]
 }
 function guard(s,c,e){
  if(!c.promos.length)return
  if(e.op==='amend')must(!c.refs[e.d.id-1]?.promo,'活动订单保留原成交条件，请在未发货时撤单重购。')
  if(e.op==='publish')must(!blocking(s,c,e.d.store).length,'请先结束该渠道的活动，再重新定价。')
  if(e.op==='count'||e.op==='close')must(!blocking(s,c).length,'尚有活动待结束，请先关闭或推进到活动结束后。')
 }
 function customer(s,c,d){
  must(B.int(d.store,0,2)&&P.vector(d.items,240),'请先核对门店及配码。')
  const quote=ticket(s,c,d.store),n=B.sum(d.items)
  if(quote.offer)must(n<=left(c,quote.offer),'本次活动还剩 '+left(c,quote.offer)+' 件，请调整数量。')
  must(d.cut===quote.cut&&d.ads===n*quote.ads,'请按当前活动价和投放成本核实试购金额。')
  return quote.offer
 }
 return {signature,stages,check,state,active,blocking,linked,reserved,left,bad,guard,customer,ticket,apply}
})()
