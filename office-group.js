// Optional group business. A quotation holds nothing. A signed order
// either locks two real stock allocations or enters the ordinary range,
// purchase and manufacturing process. Cash remains in the original ledger.
const OfficeGroup=(()=>{
 const P=OfficeProduct,B=SeasonBook,S=OfficeSeason,{must}=P,{sum,int}=B,{money}=OrderBook
 const signature={
  bidGroup:[4,'input prior note'],replyGroup:[11,'quote pass note'],signGroup:[7,'quote pass note'],
  stopGroup:[1,'quote note'],lockGroup:[4,'quote note'],acceptGroup:[11,'quote drop note'],cancelGroup:[1,'quote note']
 }
 const customers=['山岚展团','青棠礼宾部','白桦合唱团']
 const list=s=>s.groupSales||[]
 const find=(s,seq)=>list(s).find(x=>x.seq===seq)
 const ref=x=>'GC-'+P.pad(x.seq,3)
 const route=x=>'group:'+x.card+':'+x.seq
 const production=(s,x)=>x.range&&S.find(s,x.range)
 const batch=(s,x)=>s.cards[(x.range?production(s,x)?.model.items[0].child:x.card)-1]
 const denied=x=>x.reply?.pass===false||x.review?.pass===false
 const closed=x=>denied(x)||x.stop||x.cancel||x.replaced
 const terms=(c,a)=>({name:customers[a.customer]+' · 团体备货',launch:a.first,store:2,reserve:0,budget:a.unit*a.qty,
  lines:[{id:c.id,tone:c.d.tone,qty:a.qty,vendor:a.vendor,line:a.line}]})
 const standard=(s,c)=>({customer:0,mode:OfficeBook.catalog(c,2)?0:1,qty:24,firstQty:12,first:s.day+8,last:s.day+12,
  unit:Math.max(c.d.floor,Math.min(c.d.price,c.production?.channels[2]?.price||c.d.price)-1000),days:15,vendor:1,line:2})
 function stock(s,c,a,parts){
  must(c?.production&&OfficeBook.catalog(c,2),'请先将本批按团购渠道核价上架，查回成功回执。')
  must(!OfficeQuality.active(c)&&!OfficeBook.blocked(c),'团购批次暂停或已封账。')
  must(!OfficePromo.active(s,c,2),'请先核对团购渠道现有活动，不叠加优惠。')
  const ch=c.production.channels[2],cut=ch.price-a.unit
  must(cut>=0&&a.unit>=ch.floor,'团购成交价应在渠道底价和标价之间。')
  // Quote the two deliveries against the same bins, in order.
  let t=c.production
  return parts.map(items=>{
   const d={items,store:2,first:0,mode:0,cut,ads:0},q=B.quote(t,d)
   must(!q.issue,q.issue)
   t=B.apply(t,B.command(t,'lock',d))
   return {d,price:q.price,rev:q.tariff,gain:q.gain,freight:q.freight,allocation:q.allocation}
  })
 }
 function evaluate(s,c,a){
  must(c?.sealed&&c.purchase&&!c.retired&&!c.groupHold&&!OfficeQuality.active(c),'请选择已签委托且仍有效的封样。')
  must(P.keys(a,'customer mode qty firstQty first last unit days vendor line'),'请核对团体询价字段。')
  must(int(a.customer,0,customers.length-1)&&int(a.mode,0,1)&&int(a.line,0,2)&&int(a.vendor,0,2),'请选择客户、供货方式、工厂与班组。')
  must(int(a.qty,6,240)&&int(a.firstQty,1,a.qty-1),'总量 6 至 240 件，两批至少各 1 件。')
  must(int(a.days,0,90)&&int(a.first,s.day+(a.mode?2:1),s.day+60)&&int(a.last,a.first+1,s.day+90),'两次发货日须依次递增，首批 60 天内、尾批 90 天内，账期 0 至 90 天。')
  must(int(a.unit,c.d.floor,c.d.price),'成交单价不能低于本款底价或超过标价。')
  const items=OfficeLines.share(a.qty,c.d.lots),one=OfficeLines.share(a.firstQty,items)
  const parts=[one,B.combine(items,one,-1)]
  const total=a.qty*a.unit
  const model={rev:c.rev,items,parts,total,unit:c.purchase.unit}
  if(a.mode){
   const z=S.evaluate(s,terms(c,a))
   must(!z.alerts.length,z.alerts.join(' · '))
   const {unit,plan,total:amount}=z.items[0]
   model.unit=unit;model.plan=plan;model.amount=amount
   model.gain=total-unit*a.qty-a.qty*B.stores[2][1]-2400
  }else{
   model.stock=stock(s,c,a,parts)
   model.gain=sum(model.stock.map(q=>q.gain))
  }
  must(model.gain>=0,'两批合计贡献为负，请调整价格或工厂。')
  return model
 }
 function stale(s,x){
  try{
   const now=evaluate(s,s.cards[x.card-1],x.input)
   return B.same(now,x.model)?'':'库存分配、渠道价格或可用产能变更，请退回重新报价。'
  }catch(err){return err.message}
 }
 function issue(s,e,c,x){
  must(!x.orders&&c?.rev===x.model.rev,'请核对已批版号及当前订单。')
  const v=stock(s,c,x.input,x.model.parts)
  if(x.model.stock)must(B.same(v,x.model.stock),'渠道或仓配条件已经变化，请重新报价。')
  const steps=v.map((q,i)=>{
   let suffix=0,base='ST-G'+P.pad(x.seq,4)+(i+1),no=base
   while(OfficeBook.lookup(s,no))no=base+'X'+(++suffix)
   return {id:c.id,op:'lock',d:{...q.d,ref:no}}
  })
  x.orders=steps.map((step,i)=>({id:c.id,order:c.refs.length+1+i,seq:e.seq+1+i,ref:step.d.ref,due:i?x.input.last:x.input.first}))
  OfficeBook.attach(s,e,steps)
 }
 const entry=(s,c,id)=>{
  if(!c||!s.groupSales)return null
  for(const x of s.groupSales){
   const i=x.orders?.findIndex(r=>r.id===c.id&&r.order===id)??-1
   if(i>=0)return {x,i,r:x.orders[i]}
  }
 }
 function deliveries(s,x){
  const c=batch(s,x)
  return (x.orders||[]).flatMap((r,i)=>{
   const o=c?.production?.orders[r.order-1]
   if(!o)return []
   const bills=c.production.cash.docs.flatMap((d,n)=>d.order===o.id?[{d,n:n+1,when:c.dueDates[n].when}]:[])
   const left=sum(bills.map(({d})=>d.left*d.sign)),paid=sum(bills.map(({d})=>d.paid*d.sign))
   const signed=o.boxes.every(b=>b.state==='signed')
   const ready=signed&&!o.claim&&!OfficeBook.hasCase(c,o.id)
   const done=o.status==='done'&&ready&&bills.every(v=>!v.d.left)
   const held=o.status!=='void'&&o.boxes.some(b=>b.state==='held')
   return [{c,o,r,i,paid,left,bills,signed,ready,done,held,late:held&&s.day>r.due}]
  })
 }
 // The two releases are one decision. A receipt belongs to the precise
 // child event even when the warehouse uses consecutive local order IDs.
 const cancellations=(s,x)=>x.cancel?x.orders.map((r,i)=>s.cards[r.id-1].mail.find(m=>
   m.type==='撤单'&&m.doc===r.order&&m.seq===x.cancel.seq+i+1)):[]
 const pending=(s,x)=>cancellations(s,x).some(m=>m?.state!=='success')
 function cancelBlock(s,x){
  if(!x.orders||closed(x))return '请核对已签发的团体订单。'
  const a=deliveries(s,x)
  if(a.length!==2||a.some(v=>v.o.status!=='locked'||v.o.boxes.some(b=>b.state!=='held')))return '首包已发，请按原单办理售后。'
  if(a.some(v=>v.o.boxes.some(b=>OfficeBook.picked(v.c,v.o,b.at))))return '已开始拣货，请先回原单退拣。'
  if(OfficeBook.blocked(a[0].c))return '请先完成盘点或结转。'
  return ''
 }
 function status(s,x){
  if(x.replaced)return '已重报'
  if(x.cancel)return pending(s,x)?'撤单待回传':'整单已撤'
  if(denied(x))return x.review?'财务退回':'客户改样'
  if(x.stop)return '已终止'
  if(!x.reply)return '待客户批版'
  if(!x.review)return '待财务确认'
  if(!x.orders){
   const r=production(s,x),c=batch(s,x)
   return !r?.review?'待审备货':!r.review.pass?'备货已退回':!c?.production?'生产备货中':'待转团购订单'
  }
  const rows=deliveries(s,x)
  if(rows.length<2)return '正在分单'
  if(rows.every(r=>r.done))return '已核清'
  return rows.some(r=>r.late)?'发运逾期':rows.some(v=>!v.signed)?'分批履约':rows.some(v=>!v.r.accept)?'待验收':'验收与回款'
 }
 function apply(s,e,c){
  const {op,d,seq,day}=e
  must(P.text(d.note,120,2),'请填写 2 至 120 字的办理依据。')
  if(op==='bidGroup'){
   const prior=find(s,d.prior)
   must(d.prior===0||prior&&closed(prior)&&!prior.replaced&&prior.input.customer===d.input?.customer&&s.cards[prior.card-1].d.code===c.d.code,'同一客户同款的原报价退回后才可重报。')
   if(prior)must(!pending(s,prior),'两批撤单均回传成功后才可重报，请先按原号回查。')
   const model=evaluate(s,c,d.input)
   if(prior)prior.replaced=seq
   const x={seq,day,card:c.id,...d,model}
   ;(s.groupSales??=[]).push(x)
   return ['团体报价　'+ref(x),customers[x.input.customer]+' · '+x.input.qty+' 件 · '+money(model.total)]
  }
  const x=find(s,d.quote)
  const target=x&&['stopGroup','lockGroup','cancelGroup'].includes(op)?batch(s,x)?.id:null
  must(x&&(target??x.card)===c.id&&!closed(x),'找不到有效团体报价，请核对原单。')
  if(op==='replyGroup'||op==='signGroup'){
   const reply=op==='replyGroup'
   must(typeof d.pass==='boolean'&&(reply?!x.reply:x.reply?.pass&&!x.review),'须客户先确认样衣、分批数量与价格，每步只能确认一次。')
   if(d.pass){
    const why=stale(s,x)
    must(!why,why)
    if(!reply){
     if(x.input.mode){
      must(!S.active(s).length,'请先处理其他在审的上市波段。')
      x.range=seq+1
      OfficeBook.attach(s,e,[{id:c.id,op:'submitRange',d:{input:terms(c,x.input),note:ref(x)+' 按客户批版数量备货。'}}])
     }else issue(s,e,c,x)
    }
   }
   x[reply?'reply':'review']={seq,day,...d}
   return [(reply?d.pass?'客户批版':'客户要求调整':d.pass?'财务确认团体报价':'财务退回报价')+'　'+ref(x),d.note]
  }
  const child=batch(s,x)
  if(op==='cancelGroup'){
   const why=cancelBlock(s,x)
   must(!why,why)
   x.cancel={seq,day,note:d.note}
   OfficeBook.attach(s,e,x.orders.map(r=>({id:r.id,op:'void',d:{id:r.order}})))
   return ['撤销团体订单　'+ref(x),d.note+' · 两批共 '+x.input.qty+' 件，撤单分别回传']
  }
  if(op==='stopGroup'){
   must(!x.orders&&(!x.range||production(s,x)?.review),'已转订单不能撤报价，待审备货请先复核。')
   if(child?.groupHold===x.seq)delete child.groupHold
   x.stop={seq,day,note:d.note}
   return ['终止团体备货　'+ref(x),d.note+' · 已签采购及实物另行处理']
  }
  if(op==='lockGroup'){
   must(x.range&&child?.groupHold===x.seq&&child?.production&&!x.orders,'请按团体备货单生产入库，核对本批团购上架回执。')
   delete child.groupHold
   issue(s,e,child,x)
   return ['转团购订单　'+ref(x),P.key(child)+' · '+d.note]
  }
  const hit=deliveries(s,x).find(v=>v.i===d.drop)
  must(hit?.ready&&!hit.r.accept,'本批须先签收、核清在办售后，且未验收。')
  hit.r.accept={seq,day,note:d.note}
  return ['客户验收　'+hit.r.ref,d.note+' · 验收后 '+x.input.days+' 天收款']
 }
 function guard(s,c,e){
  if(!s.groupSales||!c)return
  const {op,d}=e
  if(c.groupHold)must(!['lock','custBuy','amend','send','count','close','exchange','replan'].includes(op),'本批为团体订单专用，请先转单或由主管终止。')
  if(!['amend','void','bill'].includes(op))return
  const hit=entry(s,c,d.id)
  if(!hit)return
  if(op==='void'&&hit.x.cancel&&e.seq===hit.x.cancel.seq+hit.i+1)return
  must(op==='bill','团体订单请按签发批次交付，变更走原单售后。')
  must(hit.r.accept,'团体订单须先由客户在报价单验收本批实物。')
 }
 function after(s,e){
  if(!s.groupSales)return
  const c=s.cards[e.id-1]
  if(e.op==='create'){
   const x=s.groupSales.find(x=>x.range&&!x.stop&&!x.orders&&batch(s,x)===c)
   if(x)c.groupHold=x.seq
  }
  if(e.op==='bill'){
   const hit=entry(s,c,e.d.id)
   if(hit)for(let n=0;n<c.dueDates.length;n++){
    const src=c.dueDates[n],doc=c.production.cash.docs[n]
    if(src.origin===e.seq&&doc.sign>0&&doc.order===hit.r.order){
     src.when=hit.r.accept.day+hit.x.input.days
     src.note=ref(hit.x)+' · 按验收账期'
    }
   }
  }
 }
 function tasks(s){
  const result=[]
  for(const x of list(s)){
   if(closed(x))continue
   const c=s.cards[x.card-1],add=(who,what,until,no=0)=>result.push({
    id:c.id,card:c,job:'group/'+x.seq+'/'+no,who,group:who===7?7:5,until,late:Math.max(0,s.day-until),urgent:s.day>until,
    title:ref(x)+' · '+what,to:route(x),direct:true,detail:customers[x.input.customer]+' · '+x.input.qty+' 件'
   })
   if(!x.reply)add(11,'客户批版',x.day+1)
   else if(!x.review)add(7,'财务核价',x.input.first-1)
   else if(!x.orders){
    const r=production(s,x),v=batch(s,x)
    if(r?.review&&!r.review.pass)add(1,'核对退回的备货单',x.input.first-1)
    else if(v?.production&&OfficeBook.catalog(v,2))add(4,'转团购订单',x.input.first-1)
   }else for(const v of deliveries(s,x))if(v.ready&&!v.r.accept)add(11,'第 '+(v.i+1)+' 批验收',v.r.due+2,v.i+1)
  }
  return result
 }
 return {signature,customers,list,find,ref,route,production,batch,closed,standard,evaluate,stale,entry,deliveries,cancelBlock,cancellations,pending,status,guard,apply,after,tasks}
})()
