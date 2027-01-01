// End of selling window. Demand is an explicit scenario, never inferred
// from the discount. Only posted warehouse and channel documents move stock.
const OfficeExit=(()=>{
 const B=SeasonBook,P=OfficeProduct,Q=OfficeQuality,M=OfficePromo,{int,sum}=B,{must}=P
 const signature={
  proposeExit:[0,'input choice note'],sendExit:[3,'proposal pass note'],offerExit:[4,'proposal pass note'],
  restoreReturn:[2,'at sku qty cost note'],discardReturn:[1,'at sku qty cost note']
 }
 const all=c=>c.sellingPlans||[]
 const pending=c=>all(c).find(x=>!x.review)
 const route=(c,x)=>'exit:'+c.id+(x?':'+x.seq:'')
 const ref=x=>'ST-'+P.pad(x.seq,3)
 const paths=['保留原价','调仓补码','折价限售']
 const offers=c=>c.production.channels.flatMap((v,i)=>OfficeBook.catalog(c,i)?[[i,B.stores[i][0]]]:[])
 function metrics(s,c){
  const t=c.production,x=B.totals(t),source=s.rows.find(e=>e.op==='receive'&&e.id===c.id)
  const days=source?s.day-source.day:0,free=Q.available(c),qty=sum(free)
  const missing=c.d.lots.flatMap((v,i)=>v&&!free[i]?[OrderBook.sizes[i]]:[])
  return {days,source:source?.seq,free,qty,missing,locked:x.locked,held:x.hold,worth:qty*c.purchase.unit}
 }
 function standard(s,c){
  const store=offers(c)[0]?.[0]??0,t=c.production,ch=t.channels[store]
  const bins=B.depots.map((_,i)=>Q.free(c,i)),at=sum(bins[0])>=sum(bins[1])?0:1
  const sku=bins[at].indexOf(Math.max(...bins[at])),m=metrics(s,c)
  const normal=Math.ceil(m.qty*.25),move=Math.min(m.qty-normal,bins[at][sku],8)
  return {store,at,sku,days:10,normal,move,haul:2,cost:450,discount:Math.min(m.qty,Math.ceil(m.qty*.6)),
   cut:Math.max(1,Math.min(2000,ch.price-ch.floor||500)),ads:500,returns:10}
 }
 function evaluate(s,c,a){
  must(c?.production&&!OfficeDecision.blocked(c),'请先检查入库、质量暂停与账期。')
  must(P.keys(a,'store at sku days normal move haul cost discount cut ads returns')&&int(a.store,0,2)&&OfficeBook.catalog(c,a.store),'请选择已上架的在售渠道。')
  const t=c.production,ch=t.channels[a.store],m=metrics(s,c)
  must(int(a.days,1,31)&&int(a.returns,0,100),'销售窗口为 1 至 31 天，退货率为 0 至 100%。')
  must(int(a.at,0,1)&&int(a.sku,0,3)&&int(a.haul,0,30)&&int(a.cost,0,100000),'请核对调出仓、尺码、在途天数和每件调拨费。')
  must([a.normal,a.move,a.discount].every(n=>int(n,0,480))&&int(a.cut,1,ch.price-1)&&int(a.ads,0,20000),'核对件数和优惠。单件投放 0 – 200 元，优惠小于售价。')
  const until=s.day+a.days-1,collect=until+OfficeHorizon.settings(s).daysIn
  const free=Q.free(c,a.at)[a.sku],other=Q.free(c,1-a.at)[a.sku]
  const canMove=Math.min(free,Math.max(0,m.qty-a.normal))
  const pref=M.blocking(s,c,a.store).some(x=>x.start<=until&&x.end>=s.day)?'同渠道已有重叠活动':''
  const offer={store:a.store,name:'季末限量 · '+c.d.code,cut:a.cut,ads:a.ads,limit:a.discount,start:s.day,end:until}
  const reason=!a.discount?'请填折价预期销量':a.discount>m.qty?'限量超过当前可售':pref||M.check(s,c,offer).warning
  const risk=[pref|| (a.normal>m.qty?'预计销售超过可售':''),
   pref||(!a.move?'请填调拨件数':a.move>canMove?'可调上限 '+canMove+' 件':a.haul>=a.days?'调拨赶不上销售截止日':''),reason]
  const choices=[a.normal,a.normal+a.move,a.discount].map((n,i)=>{
   const cost=i===1?a.cost*a.move:0,price=ch.price-(i===2?a.cut:0)
   const cash=OfficeDecision.estimate({returns:a.returns,perBox:1,damage:0,store:a.store,ads:i===2?a.ads:0},price,n,n*c.purchase.unit,cost)
   const fees=cash.fees+cash.ship+cash.ads+cost
   return {n,price,qty:n-cash.returns,left:m.qty-n+cash.returns,fees,contribution:cash.contribution,
    recovered:cash.net-fees,risk:risk[i]||'',returns:cash.returns}
  })
  return {choices,free,other,collect,until,offer,rev:ch.rev,lots:m.free,unit:c.purchase.unit}
 }
 function stale(s,c,x){
  try{
   const fresh=evaluate(s,c,x.input)
   return fresh.choices[x.choice].risk||(!B.same(x.model,fresh)?'日期、价格、可用量或回款条件有变化，请退回重算。':'')
  }catch(error){return error.message}
 }
 function apply(s,e,c){
  const {op,seq,d,day}=e
  must(P.text(d.note,120,2),'请填写 2 至 120 字的处置依据。')
  if(op==='restoreReturn'||op==='discardReturn'){
   const restore=op==='restoreReturn',{at,sku,qty,cost}=d
   must(c.production&&!OfficeDecision.blocked(c),'请先核对库存、账期与批次暂停。')
   must(int(at,0,1)&&int(sku,0,3)&&int(qty,1,c.production.hold[at][sku]),'处置量不能超过对应仓码的待检退件。')
   must(int(cost,0,100000)&&(!cost||restore),'请核对单件整修费，报损请填零。')
   const action=restore?'salvage':'scrap'
   ;(c.grades??=[]).push({seq,day,...d,action})
   OfficeBook.attach(s,e,[{id:c.id,op:action,d:{at,sku,qty}}])
   return [restore?'退件复检合格':'退件不可复售',P.sku(c,sku)+' · '+qty+' 件 · '+d.note]
  }
  if(op==='proposeExit'){
   must(!pending(c)&&int(d.choice,1,2),'请先完成待办方案，再选择调仓或折价。')
   const model=evaluate(s,c,d.input),plan=model.choices[d.choice]
   must(!plan.risk,plan.risk)
   const x={seq,day,...d,model}
   ;(c.sellingPlans??=[]).push(x)
   return ['提交库存处置　'+ref(x),paths[x.choice]+' · '+d.note]
  }
  const x=pending(c)
  must(x&&x.seq===d.proposal&&typeof d.pass==='boolean'&&op===(x.choice===1?'sendExit':'offerExit'),'该方案已处理或岗位不符。')
  if(d.pass){
   const why=stale(s,c,x)
   must(!why,why)
   const a=x.input,move=x.choice===1
   x.doc=move?c.production.moves.length+1:c.promos.length+1
   const step=move?{op:'send',d:{at:a.at,qty:OfficeDecision.lots(a.sku,a.move)}}:{op:'promote',d:x.model.offer}
   OfficeBook.attach(s,e,[{...step,id:c.id}])
  }
  x.review={seq,note:d.note,pass:d.pass}
  return [(d.pass?'执行':'退回')+'库存处置　'+ref(x),paths[x.choice]+' · '+d.note]
 }
 function tasks(s,c){
  const x=pending(c)
  if(!x)return []
  const until=x.model.until,why=stale(s,c,x),move=x.choice===1
  return [{id:c.id,card:c,job:'exit/'+x.seq,who:move?3:4,group:move?3:4,until,late:Math.max(0,s.day-until),urgent:!!why||until<=s.day,
   title:ref(x)+' · '+paths[x.choice],detail:why||x.note,to:route(c,x),direct:true}]
 }
 return {signature,all,pending,route,ref,paths,offers,metrics,standard,evaluate,stale,apply,tasks}
})()
