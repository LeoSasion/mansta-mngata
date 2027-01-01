// Optional fitting counters draw from the two existing depots. A visit is
// never a reservation. A buyer can choose one SKU and one fulfillment depot.
const OfficeRetail=(()=>{
 const P=OfficeProduct,B=SeasonBook,Q=OfficeQuality,{must}=P,{sizes,money}=OrderBook
 const signature={
  tryVisit:[4,'guest site sku reason note'],allowVisit:[11,'visit allow'],recallVisit:[11,'visit'],
  noteVisit:[5,'visit text'],buyVisit:[11,'visit sku at price rev promo']
 }
 const places=['东岸体验店','南岸体验店']
 const guests=Array.from({length:12},(_,i)=>'试穿客 '+P.pad(i+1))
 const reasons=['本店缺码','叠穿偏紧','版型偏宽','颜色待定','价格顾虑','准备购买']
 const list=c=>c.visits||[]
 const rows=s=>s.cards.flatMap(c=>list(c).map(v=>({v,c}))).sort((a,b)=>b.v.seq-a.v.seq)
 const find=(c,seq)=>list(c).find(v=>v.seq===seq)
 const ref=v=>'VT-'+P.pad(v.seq,3)
 const route=(c,v)=>'retail:'+c.id+':'+v.seq
 const source=(c,id)=>list(c).find(v=>v.order===id)
 const available=c=>!!OfficeBook.catalog(c,0)&&!OfficeBook.blocked(c)&&!c.groupHold&&!Q.active(c)
 const catalog=s=>s.cards.filter(available)
 const prior=(s,guest)=>rows(s).find(({v,c})=>{
  const o=c.production.orders[v.order-1]
  return v.guest===guest&&o&&OfficeLines.signed(o)&&!o.claim&&!OfficeBook.hasCase(c,o.id)&&B.sum(o.rest)>0
 })
 function consent(s,v){
  if(!v.permission)return '未授权'
  if(!v.permission.allow)return '拒绝回访'
  if(v.revoked)return '已撤回'
  if(v.contact)return '已回访'
  if(v.order)return '已转订单'
  if(s.day>v.permission.until)return '已到期'
  if(s.visitConsent?.[v.guest]!==v.permission.seq)return '授权已更新'
  return '可回访'
 }
 function facts(s,c,v){
  if(!available(c))return {stop:'当前批次不可售，先核上架回执、质量和账期。'}
  const t=OfficePromo.ticket(s,c,0),n=Q.available(c)[v.sku],bins=B.depots.map((_,i)=>Q.free(c,i)[v.sku])
  const inventory=B.depots.map((name,i)=>name+' '+bins[i]+' 件').join('、')
  const line=n?'现有 '+n+' 件可售，'+inventory+'。':'当前暂无可售库存。'
  const text='您在'+places[v.site]+'试穿的'+c.d.name+'（'+P.colors[c.d.tone][0]+sizes[v.sku]+' 码）'+line+'品牌店当前价 '+money(t.price)+'，以选购时为准。'
  return {n,bins,text,...t}
 }
 function outcome(c,v){
  const o=c.production.orders[v.order-1]
  if(!o)return null
  const x=OfficeLines.byOrder(c,o)
  return {o,x,site:places[v.site],fulfillment:B.depots[v.at],other:v.site!==v.at,prior:v.prior||null}
 }
 function apply(s,e,c){
  const {op,seq,day,d}=e
  if(op==='tryVisit'){
   must(available(c)&&B.int(d.site,0,1)&&B.int(d.sku,0,3)&&c.d.lots[d.sku]>0,'请选择品牌店在售款、试穿网点与本批尺码。')
   must(B.int(d.guest,0,guests.length-1)&&B.int(d.reason,0,reasons.length-1)&&P.text(d.note,120,2),'请选择模拟客户与试穿结果，填写 2 至 120 字。')
   const v={seq,day,...d,rev:c.rev,bins:B.depots.map((_,i)=>Q.free(c,i)[d.sku])}
   must(d.reason!==0||!v.bins[d.site],'本店对应仓仍有该尺码，请按实选择试穿结果。')
   ;(c.visits??=[]).push(v)
   return ['门店试穿　'+ref(v),places[d.site]+' · '+sizes[d.sku]+' 码 · '+reasons[d.reason]]
  }
  const v=find(c,d.visit)
  must(v&&!v.order,'试穿记录不存在或已转单。')
  if(op==='allowVisit'){
   must(!v.permission&&typeof d.allow==='boolean','请按本次试穿留下真实的模拟选择。')
   v.permission={seq,day,allow:d.allow,until:day+6}
   ;(s.visitConsent??={})[v.guest]=seq
   return [(d.allow?'同意一次回访':'拒绝回访')+'　'+ref(v),d.allow?'限本款库存和价格，到 D'+(day+6)+'。':'停止该客人在各体验店的未办回访。']
  }
  if(op==='recallVisit'){
   must(v.permission?.allow&&!v.revoked&&s.visitConsent?.[v.guest]===v.permission.seq,'本次授权已失效。')
   v.revoked=seq;s.visitConsent[v.guest]=0
   return ['撤回门店回访　'+ref(v),'前次记录保留，不再生成新回访。']
  }
  const data=facts(s,c,v)
  must(!data.stop,data.stop)
  if(op==='noteVisit'){
   must(consent(s,v)==='可回访','没有有效的一次性授权。')
   must(d.text===data.text,'价格或库存发生变化，请重新核对本地回访草稿。')
   v.contact={seq,day,text:d.text}
   return ['模拟回访　'+ref(v),d.text]
  }
  must(B.int(d.sku,0,3)&&B.int(d.at,0,1)&&Q.free(c,d.at)[d.sku]>0,'该仓已无可用库存，请重新选择。')
  must(d.price===data.price&&d.promo===data.promo&&d.rev===data.rev,'成交条件已变化，请顾客重新核对。')
  const original=prior(s,v.guest)
  if(original)v.prior={id:original.c.id,order:original.v.order,visit:original.v.seq}
  const order=c.refs.length+1,items=B.zero()
  items[d.sku]=1
  Object.assign(v,{at:d.at,bought:d.sku,order,signed:seq})
  OfficeBook.attach(s,e,[{op:'custBuy',id:c.id,d:{items,store:0,first:d.at,mode:2,cut:data.cut,ads:data.ads,ref:OfficeBook.unique(s)}}])
  return [v.prior?'回店复购　'+ref(v):'门店转单　'+ref(v),places[v.site]+' → '+B.depots[d.at]+' · '+sizes[d.sku]+' 码']
 }
 function tasks(s){
  return rows(s).flatMap(({c,v})=>{
   if(consent(s,v)!=='可回访'||!available(c))return []
   return [{id:c.id,card:c,job:'retail/'+v.seq,who:5,to:route(c,v),direct:true,group:6,
    title:ref(v)+' · 门店授权回访',detail:places[v.site]+' · '+sizes[v.sku]+' 码 · '+reasons[v.reason],
    until:v.permission.until,late:0,urgent:s.day===v.permission.until}]
  })
 }
 function guard(c,e){
  if(c?.visits&&e.op==='amend')must(!source(c,e.d.id),'门店转单的款码和履约仓由顾客确认，需变更时请先撤单再选购。')
 }
 return {signature,places,guests,reasons,list,rows,find,ref,route,source,available,catalog,prior,consent,facts,outcome,apply,tasks,guard}
})()
