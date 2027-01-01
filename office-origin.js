// The unit of evidence is a package-size quantity, not a whole order.
// A ticket records the rolls issued to it, not the identity of a return.
const OfficeOrigin=(()=>{
 const W=OfficeWorkshop,M=OfficeMaking,P=OfficeProduct,B=SeasonBook
 const keys=['linked','mixed','unknown','other']
 const labels=['同源工票','混卷待核','来源未明','其他来源']
 const name=k=>labels[keys.indexOf(k)]
 const routes=(c,seq,dye=false)=>'rolls:'+c.id+':'+seq+':'+(dye?'dye':'roll')
 const sum=rows=>B.sum(rows.map(x=>x.qty))
 const tally=rows=>Object.fromEntries(keys.map(k=>[k,sum(rows.filter(r=>r.kind===k))]))
 const active=(c,x)=>x.filter(m=>!m.end&&c.production?.orders[m.id-1]?.rev===m.rev)
 function view(s,c,arrival,dye=false){
  const rolls=M.rollList(s,c)
  const source=rolls.find(x=>x.seq===arrival)
  P.must(source,'请先选择本批的一卷主料。')
  const lot=source.audit?.dye
  P.must(!dye||lot,'该卷未记录缸号，请先按卷查询。')
  const scope=rolls.filter(v=>dye?v.audit?.dye===lot:v.seq===arrival)
  const ids=new Set(scope.map(v=>v.seq))
  const known=new Set(rolls.filter(v=>v.audit).map(v=>v.seq))
  function assess(t){
   if(!t?.parts.length)return 'unknown'
   const n=t.parts.filter(p=>ids.has(p.seq)).length
   if(n)return n===t.parts.length?'linked':'mixed'
   if(dye&&t.parts.some(p=>!known.has(p.seq)))return 'unknown'
   return 'other'
  }
  const ties=(c.room?.ties||[]).filter(t=>t.no&&t.parts.some(p=>ids.has(p.seq)))
  // Index the effective marks once, including the revision of an amended
  // order. Never inherit an original package mark on a replacement.
  const marks=new Map()
  for(const m of active(c,c.marks||[])){
   const key=m.id+':'+m.at
   if(!marks.has(key))marks.set(key,[])
   marks.get(key).push(m)
  }
  const rows=[],orders=[]
  for(const o of c.production?.orders||[]){
   if(o.status==='void')continue
   const items=[]
   for(const b of o.boxes){
    const left=b.lots.slice()
    for(const m of marks.get(o.id+':'+b.at)||[]){
     const t=W.get(c,m.no)
     left[m.sku]-=m.qty
     P.must(left[m.sku]>=0&&t?.sku===m.sku,'工票关联超过包裹实物，请先复核。')
     items.push({o,b,at:b.at,sku:m.sku,qty:m.qty,kind:assess(t),m,t})
    }
    for(const [sku,qty] of left.entries())if(qty)items.push({o,b,at:b.at,sku,qty,kind:'unknown'})
   }
   for(const exchange of o.exchanges)items.push({o,exchange,at:exchange.from,sku:exchange.to,qty:exchange.qty,kind:'unknown'})
   P.must(sum(items)===o.n+sum(o.exchanges),'追溯件数与原单及补发数量不符。')
   rows.push(...items)
   orders.push({o,items,amount:tally(items),qty:sum(items)})
  }
  // A shared dye label elsewhere is only a lead, never proof that a
  // different order, supplier or production lot has the same exposure.
  const related=lot?s.cards.filter(v=>v.id!==c.id&&v.d.fabric===c.d.fabric&&v.purchase?.vendor.name===c.purchase.vendor.name)
   .flatMap(v=>(v.bolts||[]).filter(x=>x.dye===lot).map(x=>({c:v,x}))):[]
  const amount=tally(rows),held=sum(rows.filter(r=>r.b?.state==='held'))
  return {c,rolls,scope,source,lot,dye,ties,rows,orders,related,amount,held,total:sum(rows),
   paths:rows.filter(v=>v.kind==='linked'||v.kind==='mixed')}
 }
 return {view,keys,labels,name,routes}
})()
