// A closed, versioned set of synthetic pages. This is not an external API
// contract. Only page numbers and verified corrections can enter the journal.
// No data from a workstation, remote account, file or URL is accepted here.
const OfficeFeed=(()=>{
 const P=OfficeProduct,B=SeasonBook,O=OfficeBook,{must}=P
 const batch='ERP-05-A',serial='SO-003-RF-001-R1'
 const initial=()=>({batch,pages:[3,1,1,4],depot:-1,sku:-1})
 const linked=s=>{
  const c=s.cards[0],o=c?.production?.orders[2]
  return !!(o&&P.key(c)==='YW-01-IV-001'&&O.refOf(c,3)==='MX-00004'&&
   B.same(o.items,[1,2,0,1])&&s.events.some(x=>x.id===1&&x.op==='timeout'&&x.d.id===3))
 }
 // Page numbers and revisions are independent. The cancellation and the
 // replacement have distinct IDs, even if received before the first order.
 function pages(c){
  const item=(n,rev,sku,qty,at=0)=>({ref:'ST-ERP410'+n,rev,sku,qty,at,code:P.sku(c,sku),kind:'sale'})
  return [
   [item(1,2,1,3),item(2,1,2,2)],
   [item(4,1,0,1,-1),{...item(5,1,2,1),code:P.sku(c,1)}],
   [{...item(2,2,2,2),kind:'void'},{...item(3,1,2,2),replaces:'ST-ERP4102'}],
   [item(1,1,1,5),{ref:O.refOf(c,3),rev:1,sku:1,qty:1,at:0,kind:'refund',code:P.sku(c,1),serial}]
  ].map((page,i)=>page.map((v,j)=>({...v,page:i+1,line:j+1})))
 }
 function refund(c){
  const o=c.production.orders[2],done=o.returns.find(x=>x.serial===serial)
  const a=done||(o.claim?.serial===serial?o.claim:null)
  const match=a?.sku===1&&a.qty===1&&a.expected===o.price
  return {serial,amount:o.price,ref:O.refOf(c,3),order:'order:'+c.id+':3',link:'service:'+c.id+':3',
   open:match&&!done&&a.stage==='unknown',posted:!!(match&&done),
   state:!match?'查原退款记录':done?'原号已确认':a.stage==='unknown'?'按原号回查':'查后续处理'}
 }
 function reconcile(s,d){
  must(linked(s),'此样本使用多款交班中的第一批云纹外套及部分退货单。')
  const c=s.cards[0],source=pages(c)
  must(d?.batch===batch&&Array.isArray(d.pages)&&d.pages.length<=24&&d.pages.every(n=>B.int(n,1,source.length)),'请核对样本批号与页次。')
  must(B.int(d.depot,-1,1)&&B.int(d.sku,-1,3),'仓库或尺码不在本单范围内。')
  const received=new Set(d.pages),missing=source.map((_,i)=>i+1).filter(n=>!received.has(n))
  const rows=source.flatMap((arr,i)=>received.has(i+1)?arr:[])
  const seen=new Map()
  for(const v of rows){
   if(v.kind==='refund')continue
   const prev=seen.get(v.ref)
   if(!prev||v.rev>prev.rev)seen.set(v.ref,v)
  }
  const orders=[],issues=[],old=[],cancelled=[]
  const fail=(v,reason,fix='')=>issues.push({...v,reason,fix})
  const claim=rows.some(v=>v.kind==='refund')?refund(c):null
  for(const v of rows){
   if(v.kind==='refund')continue
   if(seen.get(v.ref)!==v){old.push(v);continue}
   const original=O.lookup(s,v.ref)
   if(v.kind==='void'){
    cancelled.push(v)
    if(original&&original.o.status!=='void')fail(v,'原单已在本机锁过货，请先核对原单并按流程撤销。')
    continue
   }
   if(v.replaces&&seen.get(v.replaces)?.kind!=='void'){
    fail(v,'未核实原单撤销，不能按新号接单。')
    continue
   }
   const at=v.at<0?d.depot:v.at
   const sku=v.code===P.sku(c,v.sku)?v.sku:d.sku
   if(v.at<0&&at!==0){fail(v,'仓库字段缺失，请与发运联核对。','depot');continue}
   if(sku<0||P.sku(c,sku)!==v.code){fail(v,'尺码和货号冲突，请核对条码。','sku');continue}
   orders.push({...v,at,sku})
  }
  return {source,received,missing,rows,orders,issues,old,cancelled,claim,
   repeats:d.pages.length-received.size,complete:!missing.length,ready:!missing.length&&!issues.length}
 }
 // One transaction. The normal order intake rules determine duplicate,
 // changed, held, closed and insufficient-stock outcomes. Pre-existing
 // orders are never overwritten or re-opened by the synthetic feed.
 function plan(s,d){
  const r=reconcile(s,d),c=s.cards[0]
  must(r.complete,'还缺第 '+r.missing.join('、')+' 页，不能登记。')
  must(r.ready,'先核对订单仓库、尺码和原单状态。')
  const steps=[],kept=[]
  for(const v of r.orders){
   const row=[v.ref,B.stores[0][0],P.key(c),OrderBook.sizes[v.sku],String(v.qty),'0','0',B.depots[v.at],B.mode[2]]
   const result=OfficeImport.sale(s,[{row}])
   if(result.cmd)steps.push({id:1,op:'lock',d:result.cmd.d})
   else kept.push(v.ref)
  }
  return {steps,kept,qty:B.sum(steps.map(x=>B.sum(x.d.items)))}
 }
 function apply(s,e,c){
  must(c.id===1&&!s.erp,'本批已登记或款批不符，请回到原凭证。')
  const {steps,kept,qty}=plan(s,e.d)
  O.attach(s,e,steps)
  s.erp={seq:e.seq,refs:steps.map(x=>x.d.ref),kept,qty}
  return [batch+'　分页对单',steps.length+' 单 · '+qty+' 件，跳过 '+kept.length+' 单。退款另查原号。']
 }
 const run=(s,d)=>O.run(s,1,'acceptPages',d)
 return {batch,initial,linked,pages,reconcile,plan,apply,run}
})()
