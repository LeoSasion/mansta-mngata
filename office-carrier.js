// Simulated transport only. The accounting policy in SeasonBook charges a
// fixed parcel fee at dispatch. Booking or reprinting never posts freight.
const OfficeCarrier=(()=>{
 const P=OfficeProduct,B=SeasonBook,{must}=P
 const signature={bookWay:[3,'id at carrier grams'],cancelWay:[3,'serial reason'],scanWay:[3,'serial step']}
 const fleets=[['星河快运','陆运',3],['云际速递','直达',2],['织路专线','集配',4]]
 const names={ready:'待揽收',moving:'运输中',stalled:'查件中',signed:'已签收',cancelled:'已作废'}
 const stops=['出库揽收','区域分拨','末端派送','签收']
 const labels={bookWay:'生成面单',cancelWay:'作废面单',ship:'揽收出库',reship:'补发出库',delay:'登记滞留',locate:'查回在途',swapHold:'补发滞留',swapFind:'补发查回',sign:'核实签收',custSign:'顾客签收',custSwap:'换码签收',swapSign:'核实换码签收'}
 const weight=(c,lots)=>110+B.sum(lots.map((n,i)=>n*([880,520,810,335][c.d.shape]+22*i)))
 const find=(c,id,at)=>c.ways.findLast(w=>w.state!=='cancelled'&&!w.swap&&w.id===id&&w.at===at)
 const bySerial=(s,serial)=>{
  for(const c of s.cards){
   const w=c.ways.find(q=>q.serial===serial)
   if(w)return {w,c,o:c.production.orders[w.id-1]}
  }
 }
 const list=s=>s.cards.flatMap(c=>c.ways.map(w=>({c,w,o:c.production.orders[w.id-1]}))).sort((a,b)=>b.w.events.at(-1).seq-a.w.events.at(-1).seq)
 const line=(w,e)=>w.events.push({seq:e.seq,day:e.day,label:e.op==='scanWay'?stops[e.d.step]:labels[e.op],by:e.by})
 function register(c,e,o,at,lots,swap,carrier=0,grams=weight(c,lots)){
  const serial='WB-'+P.pad(c.id,3)+'-'+P.pad(e.seq,4)
  const w={serial,seq:e.seq,id:o.id,rev:o.rev,at,lots:lots.slice(),swap,carrier,grams,state:'ready',step:-1,events:[]}
  c.ways.push(w)
  return w
 }
 function apply(s,e,c){
  const {op,d}=e,t=c.production
  must(t&&!t.closed&&!t.count,'请在正常经营期办理运单。')
  if(op==='bookWay'){
   const o=t.orders[d.id-1],b=o?.boxes.find(p=>p.at===d.at)
   must(!OfficeQuality.active(c),'本批待质量复核。')
   must(B.int(d.id,1,t.orders.length)&&B.int(d.at,0,1)&&b?.state==='held'&&o.status!=='void','请核对未出库包裹。')
   must(OfficeBook.packed(c,o,b.at),'请先拣齐包裹，再称重预约。')
   must(!find(c,o.id,b.at),'这个包裹已有有效面单。')
   const g=weight(c,b.lots)
   must(B.int(d.carrier,0,2)&&B.int(d.grams,Math.floor(g*.92),Math.ceil(g*1.08)),'请核对线路和重量。实称与预估相差超过 8% 需复点。')
   const w=register(c,e,o,d.at,b.lots,'',d.carrier,d.grams)
   line(w,e)
   return ['预约揽收',w.serial+' · '+fleets[w.carrier][0]+' · '+d.grams+' g']
  }
  const w=c.ways.find(x=>x.serial===d.serial)
  must(w,'请核对本批运单号。')
  if(op==='cancelWay'){
   must(w.state==='ready'&&P.text(d.reason,90,2),'只可作废未发出面单，并须填写原因。')
   w.state='cancelled';w.reason=d.reason;line(w,e)
   return ['作废面单',w.serial+' · '+d.reason]
  }
  must(w.state==='moving'&&B.int(d.step,1,2)&&d.step===w.step+1,'请按在途顺序扫码，已签收、滞留或重复节点不可登记。')
  w.step=d.step;line(w,e)
  return [stops[d.step],w.serial+' · '+fleets[w.carrier][0]]
 }
 const routeOps=new Set(['ship','delay','locate','sign','custSign','reship','swapHold','swapFind','swapSign','custSwap'])
 function after(c,e,prev){
  if(!routeOps.has(e.op))return
  const {id,at}=e.d,op=e.op,o=prev.orders[id-1]
  const swap=op.startsWith('swap')||op==='custSwap'||op==='reship'
  let w
  if(op==='reship'){
   const a=o.claim,lots=B.zero()
   lots[a.to]=a.qty;w=register(c,e,o,a.from,lots,a.ref,1)
  }else if(swap)w=c.ways.find(v=>v.id===id&&v.swap===o.claim.ref)
  else{
   w=find(c,id,at)
   if(!w&&op==='ship')w=register(c,e,o,at,o.boxes.find(v=>v.at===at).lots,'')
  }
  must(w&&w.rev===o.rev,'包裹与运单版本不一致。')
  if(op==='ship'||op==='reship'){
   must(w.state==='ready','此单已出库。')
   w.state='moving';w.step=0;w.ship=e.seq;w.eta=e.day+fleets[w.carrier][2]-(o.first===w.at?1:0)
  }else if(op==='delay'||op==='swapHold')w.state='stalled'
  else if(op==='locate'||op==='swapFind')w.state='moving'
  else{w.state='signed';w.step=3;w.signed=e.day}
  line(w,e)
 }
 return {signature,fleets,names,stops,weight,find,bySerial,list,apply,after}
})()
