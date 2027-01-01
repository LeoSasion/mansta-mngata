// Two trial sites, one online price and a common inventory. No outbound messaging.
;(()=>{
 const U=OfficeUI,R=OfficeRetail,Q=OfficeQuality,B=SeasonBook,O=OfficeBook
 const {e,one,btn,go,hint,panel,actions,tag,heading,product,values,row,empty,form,area,select,grid,split,money,post,sizes}=U
 const card=id=>U.state.cards[id-1]
 const find=(id,seq)=>R.find(card(id),+seq)
 const sizeList=c=>c.d.lots.flatMap((n,i)=>n?[[i,sizes[i]+' 码']]:[])
 const proof=n=>btn('proof:'+n,'凭证 #'+n,'flat')
 const sample=()=>U.fresh()?btn('newScene:retail','体验跨仓选购','main'):'<a href="#office/start/retail" target="_blank" rel="noopener" class="ofBtn main">新页体验跨仓选购 ↗</a>'
 const who=v=>R.guests[v.guest]+' · '+R.places[v.site]
 const key=(c,v)=>c.id+':'+v.seq

 function editor(s,c){
  const sizes=sizeList(c)
  return panel('登记试穿',product(c)+form('ovTry:'+c.id,
   grid(select('模拟顾客','guest',R.guests,0)+select('试穿门店','site',R.places,0))+
   grid(select('试穿尺码','sku',sizes,sizes[0][0])+select('试穿结果','reason',R.reasons,1))+
   '<div class="orFitting"></div>'+area('试穿记录 · 只填模拟信息','note','',2,120),'保存试穿记录','ovTry'),
   U.listProducts('retail',R.catalog(s),c,'在售款批'))
 }
 function bins(c,sku,site,at){
  return '<div class="ovBins">'+B.depots.map((name,i)=>{
   const n=Q.free(c,i)[sku]
   return '<div class="'+(i===at?'chosen':'')+'"><small>'+name+(i===site?' · 本店':' · 异地')+'</small><b>'+sizes[sku]+'　'+n+' 件</b></div>'
  }).join('')+'</div>'
 }
 U.watch('ovTry',(f,h)=>{
  const c=card(h.dataset.submitOf.split(':')[1]),prev=R.prior(U.state,f.n('guest'))
  one('.orFitting',h).innerHTML=bins(c,f.n('sku'),f.n('site'))+
   (prev?row('go:'+R.route(prev.c,prev.v),'历史签收 · '+U.code(prev.c),R.ref(prev.v),'查看'):hint('当前没有此顾客已签收并留存的门店订单。'))+
   hint('试穿记录不占用库存。回访需顾客单独授权。')
 })
 U.submit('ovTry',(f,[id])=>post('tryVisit',{site:f.n('site'),guest:f.n('guest'),sku:f.n('sku'),reason:f.n('reason'),note:f.v('note')},+id,s=>R.route(s.cards[id-1],s.cards[id-1].visits.at(-1))))
 function permission(s,c,v,d){
  const ok=R.consent(s,v)==='可回访',k=key(c,v)
  const heading=U.title('顾客回访',tag(R.consent(s,v),ok?'lime':'sky'))
  if(v.contact)return heading+hint(e(v.contact.text))+actions(proof(v.contact.seq))+hint('已在本机演练一次，未发送到外部。')
  if(v.order)return heading+hint('已转单，按订单处理后续服务。')
  if(!v.permission)return heading+hint('仅允许一次关于本款尺码、现货和价格的模拟回访，7 天内有效。拒绝会停止这位顾客在两家门店的待办。')+
   actions(btn('ovConsent:'+k+':1','同意一次回访'),btn('ovConsent:'+k+':0','拒绝回访'))
  return heading+actions(proof(v.permission.seq),v.revoked?proof(v.revoked):'')+
   (ok?hint('到 D'+v.permission.until+' 有效。只在本机演练。')+(d.stop?hint(d.stop,true):'<blockquote class="ovReply">'+e(d.text)+'</blockquote>')+
    actions(!d.stop?btn('ovMessage:'+k,'确认模拟回访'):'',btn('ovRecall:'+k,'撤回授权','flat')):hint('无有效授权，不生成新的回访待办。'))
 }
 U.command('ovConsent',([id,n,yes])=>{
  const v=find(id,n),allow=yes==='1'
  U.ask(allow?'同意一次门店回访？':'停止此客人的回访？',hint(who(v)+'　/　'+(allow?'只模拟本款库存及价格告知。':'两个门店都会移除此客人的待回访。')),'顾客确认',()=>post('allowVisit',{visit:+n,allow},+id))
 })
 U.command('ovRecall',([id,n])=>post('recallVisit',{visit:+n},+id))
 U.command('ovMessage',([id,n])=>{
  const c=card(id),v=find(id,n),d=R.facts(U.state,c,v)
  U.ask('确认回访草稿',hint(e(d.text))+hint('只在当前模拟账套保留，不向外部发消息。'),'登记模拟回访',()=>post('noteVisit',{visit:+n,text:d.text},+id))
 })
 function buying(s,c,v,d){
  const result=R.outcome(c,v)
  if(result){
   const {o,x,prior}=result
   return U.title(prior?'复购订单':'门店订单',tag(OfficeData.orderStatus(c,o)))+
    values([['归属门店',result.site],['发货仓',result.fulfillment],['成交',money(o.price)],['结算贡献',x.posted?money(x.amounts.gain):'待结算']])+
    row('go:'+U.orderHref(c,o),O.refOf(c,o.id),sizes[v.bought]+' 码 · '+(result.other?'异地履约':'本地履约'),'查原单')+
    (prior?row('go:order:'+prior.id+':'+prior.order,'上次签收',O.refOf(card(prior.id),prior.order),'查看'):'')+
    (o.status==='void'?hint('订单已撤销，库存已释放。'):actions(go('cause:'+c.id+':'+v.order,'退换与贡献'),go('service:'+c.id+':'+v.order,'售后')))
  }
  if(v.order)return hint('正在生成关联订单，请核对完整转单记录。')
  if(d.stop)return hint(d.stop,true)+go('chain:'+c.id,'核对本批状态')
  const at=d.bins[v.site]?v.site:1-v.site
  return U.title('顾客选购',tag('品牌店 · '+money(d.price),'lime'))+
   form('ovCart:'+key(c,v),grid(select('选购尺码','sku',sizeList(c),v.sku)+select('发货仓','at',B.depots,at))+
    '<div class="ovFulfill" aria-live="polite"></div>','顾客确认并锁库','ovCart')
 }
 U.watch('ovCart',(f,h)=>{
  const [,id,n]=h.dataset.submitOf.split(':'),c=card(id),v=find(id,n),sku=f.n('sku'),at=f.n('at')
  const free=Q.free(c,at)[sku],alt=Q.free(c,1-at)[sku]
  one('.ovFulfill',h).innerHTML=bins(c,sku,v.site,at)+hint(free?
   (v.site===at?'本店对应仓发货。':'由另一仓发货，销售仍归试穿门店。')+'只锁 1 件，和线上品牌店共用库存。':alt?'本仓缺货，另一仓可售 '+alt+' 件。':'两仓均无可售库存。',!free)+
   (!free&&alt?btn('ovInstead:'+(1-at),'改由'+B.depots[1-at]+'发货'):'')
  one('[type=submit]',h).disabled=!free
 })
 U.command('ovInstead',([i])=>U.set(one('form[data-submit-of^="ovCart:"]'),{at:i}))
 U.submit('ovCart',(f,[id,n])=>{
  const c=card(id),v=find(id,n),{price,rev,promo}=R.facts(U.state,c,v)
  U.accept(O.run(U.state,c.id,'buyVisit',{visit:v.seq,at:f.n('at'),sku:f.n('sku'),price,rev,promo}),11,R.route(c,v),'已转入品牌店订单，按所选仓库锁定 1 件。')
 })
 function record(s,c,v){
  const ready=R.facts(s,c,v)
  return panel(who(v),product(c)+row('proof:'+v.seq,'D'+v.day+'　'+sizes[v.sku]+' 码 · '+R.reasons[v.reason],e(v.note),'#'+v.seq)+
   hint('当时可售　'+B.depots.map((name,i)=>name+' '+v.bins[i]+' 件').join(' · '))+
   permission(s,c,v,ready)+buying(s,c,v,ready),tag(R.ref(v)))
 }
 function desk(s,visits,current){
  const sold=visits.map(({v,c})=>R.outcome(c,v)).filter(o=>o&&o.o.status!=='void')
  const lost=visits.filter(({v,c})=>!v.order||c.production.orders[v.order-1]?.status==='void')
  const reasons=R.reasons.map((v,i)=>[v,lost.filter(a=>a.v.reason===i).length]).filter(r=>r[1])
  const value=B.sum(sold.filter(v=>v.x.posted).map(v=>v.x.amounts.gain))
  return panel('两店试穿记录',values([['到店',visits.length+' 次'],['转单',sold.length+' 笔'],['跨仓',sold.filter(r=>r.other).length+' 笔'],['已结贡献',money(value)]])+
   (reasons.length?hint('未转单　'+reasons.map(([n,v])=>n+' '+v+' 次').join(' · ')):'')+
   visits.map(({v,c})=>row('go:'+R.route(c,v),who(v),R.ref(v)+'　'+U.code(c),v.order?c.production.orders[v.order-1]?OfficeData.orderStatus(c,c.production.orders[v.order-1]):'转单中':R.consent(s,v),v===current?'on':'')).join('')+
   (!visits.length?sample():''),btn('ovCSV','明细 ↓','flat'))
 }
 U.command('ovCSV',()=>U.csv('体验店',[
  ['记录','款批','试穿门店','试穿码','试穿结果','回访','原单','履约仓','状态','成交码','已结贡献','上次订单'],
  ...R.rows(U.state).map(({v,c})=>{
   const r=R.outcome(c,v)
   return [R.ref(v),U.code(c),R.places[v.site],sizes[v.sku],R.reasons[v.reason],R.consent(U.state,v),r?O.refOf(c,v.order):'',r?.fulfillment||'',r?OfficeData.orderStatus(c,r.o):'',r?sizes[v.bought]:'',r?.x.posted?r.x.amounts.gain/100:'',v.prior?O.refOf(card(v.prior.id),v.prior.order):'']
  })
 ]))
 U.page('retail',()=>{
  const s=U.state,visits=R.rows(s),choices=R.catalog(s)
  const selected=visits.find(r=>r.c===U.selected()&&r.v.seq===+U.path[2])||(!U.path[1]?visits[0]:null)
  const c=choices.includes(U.selected())?U.selected():choices[0]
  U.showBatch(selected?.c||c)
  return heading('门店试穿','扩展演练　/　双仓履约与授权回访',actions(selected&&c?go('retail:'+c.id,'登记试穿','main'):'',go('shop','店铺试购')))+
   split(selected?record(s,selected.c,selected.v):c?editor(s,c):empty('先将一款成衣上架至品牌店。',go('content','渠道上新')),desk(s,visits,selected?.v),'equal')
 })
})()
