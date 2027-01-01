// Keep attribution, settlement, receipts and physical tracing separate.
// Nothing here allocates pooled stock losses to a specific customer.
const OfficeLines=(()=>{
 const B=SeasonBook,P=OfficeProduct,{sum,int}=B,{must}=P
 const signature={markTie:[3,'id at no qty'],releaseTie:[3,'id mark note']}
 const marked=(c,o,at)=>c.marks?.filter(x=>!x.end&&x.id===o.id&&x.rev===o.rev&&(at===undefined||at===x.at))||[]
 const count=a=>sum(a.map(v=>v.qty))
 function candidates(c,o,at){
  const box=o?.boxes.find(b=>b.at===at)
  if(!box||box.state!=='held'||!c.room||o.status==='void'||OfficeQuality.active(c))return []
  const picked=OfficeBook.pickState(c,o,at),records=marked(c,o,at)
  const list=[]
  for(const t of c.room.ties){
   if(!t.no||!t.done||t.repair)continue
   const left=t.qty-count((c.marks||[]).filter(m=>m.no===t.no&&!m.end))
   const free=picked[t.sku]-count(records.filter(m=>m.sku===t.sku))
   const can=Math.min(left,free)
   if(can)list.push({t,can})
  }
  return list
 }
 function apply(s,e,c){
  const {d,op,seq}=e,o=c.production?.orders[d.id-1]
  must(o&&int(d.id,1,c.refs.length),'未找到这笔出库单。')
  if(op==='releaseTie'){
   const mark=marked(c,o).find(x=>x.seq===d.mark)
   must(mark&&o.boxes.find(b=>b.at===mark.at)?.state==='held','只可解除待发包裹的现有绑定。')
   must(P.text(d.note,100,2),'请填写解绑原因。')
   mark.end=seq
   return ['解除扎号关联',o.ref+' · #'+mark.seq+' · '+d.note]
  }
  const option=candidates(c,o,d.at).find(v=>v.t.no===d.no)
  must(option&&int(d.qty,1,option.can),'请按本包已拣尺码和原扎可追溯余量绑定，已绑定件不可重复使用。')
  const {t}=option
  ;(c.marks??=[]).push({...d,seq,sku:t.sku,rev:o.rev})
  return ['关联扎号与包裹',o.ref+' · '+B.depots[d.at]+' · '+t.serial+' × '+d.qty]
 }
 function after(c,e){
  if(e.op==='unpick')for(const m of marked(c,c.production.orders[e.d.id-1],e.d.at))m.end=e.seq
  if(['lock','custBuy','amend'].includes(e.op)){
   const order=e.op==='amend'?e.d.id:c.refs.length
   const ref=c.refs[order-1],a=c.listings[e.d.store]
   ref.link={seq:e.seq,art:a.art,clip:c.cuts[a.cut-1]?.seq||0,listing:a.ref}
  }
 }
 // Largest-remainder apportionment keeps every cent and handles empty sizes.
 function share(total,weights){
  const totalWeight=sum(weights)
  if(!totalWeight)return B.zero()
  const amounts=weights.map(n=>Math.floor(n*total/totalWeight))
  const keys=weights.map((n,i)=>[i,n*total%totalWeight]).sort((a,b)=>b[1]-a[1]||a[0]-b[0])
  for(let i=0,left=total-sum(amounts);i<left;i++)amounts[keys[i][0]]++
  return amounts
 }
 const signed=o=>o.status!=='void'&&o.boxes.every(b=>b.state==='signed')
 const posted=o=>!!(o.status==='done'||o.adjustment)
 const fields=['units','kept','gross','discount','refund','net','fee','ads','outbound','reverse','cost','gain','returned','changed','held']
 const aggregate=rows=>Object.fromEntries(fields.map(k=>[k,sum(rows.map(r=>r[k]))]))
 function allocate(c,o,ledger=true){
  if(o.status==='void'||ledger&&!posted(o))return []
  const ads=share(o.ads,o.items),outbound=o.boxes.map(b=>share(1200,b.lots))
  const groups=o.items.map((units,sku)=>{
   const pool=B.zero();pool[sku]=units
   return {id:c.id,order:o.id,sku,units,pool,returned:0,changed:0,held:0,estimated:false,
    gross:(o.price+o.cut)*units,discount:o.cut*units,fee:units*B.stores[o.store][1],ads:ads[sku],
    outbound:sum(outbound.map(a=>a[sku])),reverse:0}
  })
  // Follow replacements back to the original purchased sizes. When an
  // exchanged size and an original size mix, flag the proportional split.
  const changes=o.returns.concat(o.exchanges).sort((a,b)=>a.seq-b.seq)
  if(ledger&&o.adjustment)changes.length=o.adjustment.since
  for(const item of changes){
   const swap=item.to!==undefined
   const weights=groups.map(x=>x.pool[item.sku]),qty=share(item.qty,weights)
   const bad=share(item.qty-item.good,qty),freight=share(swap?2000:800,qty)
   const mixed=weights.filter(Boolean).length>1
   for(const [i,x] of groups.entries()){
    if(!weights[i])continue
    if(mixed)x.estimated=true
    x.pool[item.sku]-=qty[i]
    if(swap){x.pool[item.to]+=qty[i];x.changed+=qty[i]}
    else x.returned+=qty[i]
    x.held+=bad[i];x.reverse+=freight[i]
   }
  }
  return groups.filter(x=>x.units).map(x=>{
   const kept=sum(x.pool),refund=o.price*x.returned,net=o.price*kept,cost=kept*c.production.base.unit
   const gain=net-x.fee-x.ads-x.outbound-x.reverse-cost
   return {...x,kept,net,refund,cost,gain}
  })
 }
 const stores=c=>c.production?.orders.filter(o=>o.status!=='void')||[]
 function byOrder(c,o){
  const bills=c.production.cash.docs.filter(x=>x.order===o.id)
  const amounts=aggregate(allocate(c,o)),estimate=aggregate(allocate(c,o,false))
  const paid=sum(bills.map(d=>d.sign*d.paid)),remaining=sum(bills.map(d=>d.sign*d.left))
  return {c,o,bills,amounts,estimate,paid,remaining,posted:posted(o),done:signed(o),link:c.refs[o.id-1].link}
 }
 function groups(s,id=0,mode='size'){
  const rows=new Map()
  for(const c of s.cards){
   if(id&&c.id!==id)continue
   for(const o of stores(c)){
    if(!signed(o))continue
    const link=c.refs[o.id-1].link,actual=allocate(c,o)
    for(const v of allocate(c,o,false)){
     const key=mode==='store'?B.stores[o.store][0]:mode==='media'?'素材 #'+link.art+(link.clip?' · 短片 #'+link.clip:''):
      mode==='style'?c.d.code+' · V'+c.rev+' · '+P.colors[c.d.tone][0]:mode==='batch'?P.key(c):OrderBook.sizes[v.sku]
     if(!rows.has(key))rows.set(key,{key,lines:[],orders:new Set(),posted:[],notes:[],pending:0})
     const r=rows.get(key),voice=OfficeVoice.get(c,o.id)
     const request=o.claim||OfficeBook.hasCase(c,o.id)
     if(voice&&voice.sku===v.sku)r.notes.push(voice)
     if(request&&request.sku===v.sku)r.pending+=request.qty
     r.lines.push(v);r.orders.add(c.id+':'+o.id)
     const booked=actual.find(line=>line.sku===v.sku)
     if(booked)r.posted.push(booked)
    }
   }
  }
  return [...rows.values()].map(r=>({...r,n:r.orders.size,book:aggregate(r.posted),facts:aggregate(r.lines)}))
 }
 return {signature,apply,marked,candidates,count,after,share,signed,posted,allocate,aggregate,byOrder,groups,stores}
})()
