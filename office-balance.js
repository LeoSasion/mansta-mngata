// Pair warehouses by SKU. Proposals do not reserve stock. Every move is
// rechecked through the original double-entry stock ledger on confirmation.
const OfficeBalance=(()=>{
 const O=OfficeBook,P=OfficeProduct,B=SeasonBook,Q=OfficeQuality
 const {must}=P,{sum,zero,depots,int}=B
 const options={rule:0,pct:40,base:2,days:7}
 const name=['按首选仓需求','按固定比例']
 const excluded=c=>Q.active(c)?'质量暂停':c.production.closed?'已结账':c.production.count?'盘点中':''
 const received=(c,at,i)=>c.production.moves.filter(m=>m.to===at).reduce((r,m)=>r+m.left[i],0)
 function ledger(s,id=0){
  return s.cards.filter(c=>c.production&&(!id||c.id===id))
 }
 function lines(s,id=0){
  return ledger(s,id).flatMap(c=>c.production.moves.map((m,i)=>({c,m,n:i+1})))
 }
 function forecast(s,id=0,cfg=options){
  const {rule,pct,base,days}=cfg
  must(int(rule,0,1)&&int(pct,0,100)&&int(base,0,120)&&int(days,1,60),'请核对目标占比、天数与保留件数。')
  const cards=ledger(s,id)
  const rows=cards.flatMap(c=>{
   const t=c.production
   const sells=t.orders.filter(o=>o.status!=='void'&&c.refs[o.id-1].day>s.day-days)
   const free=depots.map((_,k)=>Q.free(c,k))
   return c.d.lots.flatMap((n,i)=>{
    if(!n)return []
    const units=depots.map((_,k)=>sum(sells.filter(o=>o.first===k).map(o=>o.items[i])))
    const stock=depots.map((_,k)=>free[k][i]),moving=depots.map((_,k)=>received(c,k,i))
    // Four virtual pieces at the fallback ratio dampen very small samples.
    const ratio=rule?pct/100:(units[1]+4*pct/100)/(sum(units)+4)
    const south=Math.round(sum(stock)*ratio)
    const at=south>=stock[1]?0:1
    const reason=excluded(c)||(sum(moving)?'先核对在途':'')
    const max=reason?0:Math.max(0,stock[at]-base)
    const qty=Math.min(max,Math.abs(stock[1]-south))
    return [{c,i,key:c.id+'-'+i,at,stock,moving,units,ratio,qty,reason,max}]
   })
  })
  return {s,id,cfg:{...cfg},rows,cards}
 }
 function select(v,override={}){
  const groups=new Map(),rows=[],counts=[0,0]
  const wanted=Object.keys(override)
  must(wanted.every(k=>v.rows.some(r=>r.key===k)),'所选码位已变化。')
  for(const r of v.rows){
   const {key,c,i,at}=r,qty=Object.hasOwn(override,key)?override[key]:r.qty
   must(int(qty,0,r.qty),P.key(c)+' '+OrderBook.sizes[i]+' 码可选 0 至 '+r.qty+' 件。')
   if(qty){
    const k=c.id+'-'+at
    if(!groups.has(k))groups.set(k,{id:c.id,at,qty:zero()})
    groups.get(k).qty[i]=qty
   }
   rows.push({...r,n:qty});counts[at]+=qty
  }
  return {plan:v,rows,groups:[...groups.values()],counts,total:sum(counts)}
 }
 function execute(s,chosen){
  must(s===chosen.plan.s,'库存已变化，请重算调拨方案。')
  const live=forecast(s,chosen.plan.id,chosen.plan.cfg)
  const fresh=select(live,Object.fromEntries(chosen.rows.map(r=>[r.key,r.n])))
  must(fresh.total>0&&JSON.stringify(chosen.groups)===JSON.stringify(fresh.groups),'请先核对本次调拨明细。')
  const out=structuredClone(s)
  for(const {id,at,qty} of fresh.groups)O.record(out,O.command(out,id,'send',{at,qty}))
  return out
 }
 function arrivals(s,id,entries){
  must(entries.length&&new Set(entries).size===entries.length,'请选择尚未到仓的调拨单。')
  const available=lines(s,id)
  const out=structuredClone(s)
  for(const k of entries){
   const item=available.find(({c,n})=>k===c.id+'-'+n)
   must(item&&item.m.status==='moving','已有入库或短收记录，请按原单逐笔处理。')
   const {c,m,n}=item
   O.record(out,O.command(out,c.id,'arrive',{id:n,qty:m.left}))
  }
  return out
 }
 return {ledger,lines,options,name,forecast,select,execute,arrivals}
})()
