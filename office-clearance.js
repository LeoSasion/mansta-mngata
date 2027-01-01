// Stock, returns awaiting confirmation and resale decisions are distinct.
;(()=>{
 const U=OfficeUI,O=OfficeBook,P=OfficeProduct,B=SeasonBook,X=OfficeExit,D=OfficeDecision
 const {e,one,go,btn,tag,hint,actions,row,empty,values,panel,heading,split,form,pane,grid,number,fee,select,area,product,money,sizes,post}=U
 const current=id=>U.state.cards[id-1]
 const piece=n=>n+' 件'
 const code=(c,a)=>P.sku(c,a.sku)+'　'+B.depots[a.at]
 const proof=n=>btn('proof:'+n,'凭证 #'+n,'flat')
 const entry=x=>!x.review?'待办理':!x.review.pass?'已退回':x.choice===1?'已开调拨':'已报核价'
 function stock(c,v){
  const p=v.free.map((n,i)=>{
   const share=100*n/Math.max(...v.free,1)
   return '<div class="oxSize"><strong>'+sizes[i]+'</strong><span><i style="width:'+share+'%"></i></span><b>'+n+'</b><small>'+
    B.depots.map((k,j)=>k+' '+OfficeQuality.free(c,j)[i]).join('　')+'</small></div>'
  }).join('')
  return panel('可售尺码',product(c)+values([['自入库',v.days+' 天'],['当前可售',piece(v.qty),'lime'],['锁定',piece(v.locked)],['可售货值 · 成本',money(v.worth)]])+
   '<div class="oxSizes">'+p+'</div>'+hint(v.missing.length?v.missing.join('、')+' 码无可售。':'当前生产尺码都有可售库存。')+
   actions(go('balance:'+c.id,'按码调拨'),go('stock:'+c.id,'库存原单','flat')),v.source?proof(v.source):'')
 }
 function returned(c,v,locked){
  const pending=c.production.orders.filter(o=>o.claim&&!o.claim.exchange&&['review','sent','unknown'].includes(o.claim.stage))
  const wait=pending.map(o=>row('go:service:'+c.id+':'+o.id,O.refOf(c,o.id)+' · '+piece(o.claim.qty),'已收退件，按原单查退款回执。',OfficeData.orderStatus(c,o))).join('')
  const queue=c.production.hold.flatMap((lots,at)=>lots.map((n,sku)=>!n?'':row(locked?'go:stock:'+c.id:'oxGrade:'+c.id+':'+at+':'+sku,code(c,{at,sku}),piece(n)+' 已隔离',locked?'查库存':'核对成色'))).join('')
  const history=(c.grades||[]).slice().reverse().map(q=>row('proof:'+(q.seq+1),(q.action==='salvage'?'复验回库':'报损')+' · '+piece(q.qty),code(c,q)+' · '+e(q.note),q.cost?'整修 '+money(q.cost*q.qty):'查凭证')).join('')
  return panel('退件与二次销售',wait+queue+history||hint('没有待处理的退件。'),tag('待检 '+piece(v.held),v.held?'warm':'sky'))
 }
 U.command('oxGrade',([id,at,sku])=>{
  const c=current(id)
  pane('核对隔离件',product(c)+hint(B.depots[at]+' · '+sizes[sku]+' 码 · 待检 '+piece(c.production.hold[at][sku]))+
   form('oxGrade:'+id+':'+at+':'+sku,select('实物结论','action',[['','请复验后选择'],['restoreReturn','整修完毕，质检核准复售'],['discardReturn','不可复售，主管确认报损']],'')+
    grid(number('件数','qty',c.production.hold[at][sku])+fee('单件整修费','cost',0))+
    '<div class="oxEffect"></div>'+area('成色与复检依据','note','',3,120),'确认处置','oxGrade'),P.sku(c,+sku))
 })
 U.watch('oxGrade',(f,h)=>{
  const c=current(h.dataset.submitOf.split(':')[1]),discard=f.v('action')==='discardReturn',n=f.n('qty')
  f.field('cost').readOnly=discard
  if(discard)f.field('cost').value=0
  one('[type=submit]',h).disabled=!f.v('action')
  one('.oxEffect',h).innerHTML=hint(discard?'将产生库存损失 '+U.amt(n*c.purchase.unit)+'，不可恢复。':
   f.v('action')?'整修支出 '+U.amt(n*f.amount('cost'))+' 计入资金预测，合格件按原仓原码回库。':'尚未复检的退件不能进入可售库存。',discard)
 })
 U.submit('oxGrade',(f,[id,at,sku])=>{
  const op=f.v('action'),d={at:+at,sku:+sku,qty:f.n('qty'),cost:f.amount('cost'),note:f.v('note')}
  P.must(['restoreReturn','discardReturn'].includes(op),'请选择处置结论。')
  const commit=()=>U.accept(O.run(U.state,+id,op,d),X.signature[op][0],U.where())
  if(op==='discardReturn')return U.ask('确认报损？',hint('将从隔离区移出 '+piece(d.qty)+'，库存损失 '+money(current(id).purchase.unit*d.qty)+'。'),'确认报损',commit)
  commit()
 })
 function fields(a,c){
  return grid(select('在售渠道','store',X.offers(c),a.store)+number('剩余销售天数','days',a.days)+number('预计退货率 · %','returns',a.returns),3)+
   grid(number('原价预计销量','normal',a.normal)+number('折价预计销量','discount',a.discount)+fee('单件优惠','cut',a.cut),3)+
   grid(select('调出仓','at',B.depots,a.at)+select('调拨尺码','sku',sizes,a.sku)+number('调拨件数','move',a.move),3)+
   grid(fee('每件调拨费','cost',a.cost)+number('在途天数','haul',a.haul)+fee('折价单件投放','ads',a.ads),3)
 }
 const read=f=>Object.fromEntries(['store','at','sku','days','normal','move','haul','cost','discount','cut','ads','returns'].map(k=>[k,['cost','ads','cut'].includes(k)?f.amount(k):f.n(k)]))
 function comparison(m,a,pick){
  const top=Math.max(1,...m.choices.map(x=>x.risk?0:Math.abs(x.recovered)))
  return hint('D'+m.until+' 截止 · 预计 D'+m.collect+' 回款　/　'+B.stores[a.store][0]+'　'+sizes[a.sku]+' 码　'+B.depots[a.at]+' '+m.free+' → '+B.depots[1-a.at]+' '+m.other)+
   m.choices.map((x,i)=>'<div class="oxCompare'+(i===pick?' selected':'')+'">'+U.title(X.paths[i],i===pick?tag('已选','lime'):x.risk?tag('不可执行','warm'):tag('净售 '+piece(x.qty)))+
    (x.risk?hint(e(x.risk),true):'<div class="oxBar"><i style="width:'+Math.abs(x.recovered)*100/top+'%"></i></div>'+
     values([['扣费后回收',money(x.recovered),'lime'],['销售贡献',money(x.contribution),x.contribution<0?'warm':''],['渠道及履约等',money(x.fees)],['预计剩余',piece(x.left)]]))+'</div>').join('')+
    hint('测算按每件一包，退货可复售。调仓假设调入件在窗口内全部增售。折价按填报销量限额，覆盖该批各码。实际接单仍核库存。')
 }
 function editor(c){
  const a=X.standard(U.state,c)
  return form('oxStart:'+c.id,fields(a,c)+'<div class="oxOptions"></div>'+
   select('提交处置','choice',[[1,'调仓补码 · 仓配确认'],[2,'折价限售 · 运营报财务']],a.move?1:2)+
   area('销量假设与处置理由','note','',2,120),'提交处置 →','oxStart')
 }
 U.watch('oxStart',(f,h)=>{
  const host=one('.oxOptions',h),commit=one('[type=submit]',h)
  try{
   const c=current(h.dataset.submitOf.split(':')[1]),a=read(f),v=X.evaluate(U.state,c,a),pick=f.n('choice')
   host.innerHTML=comparison(v,a,pick)
   commit.disabled=!!v.choices[pick].risk
  }catch(error){host.innerHTML=hint(e(error.message),true);commit.disabled=true}
 })
 U.submit('oxStart',(f,[id])=>post('proposeExit',{input:read(f),choice:f.n('choice'),note:f.v('note')},+id,s=>X.route(s.cards[id-1],X.pending(s.cards[id-1]))))
 function signed(c,x){
  const move=x.choice===1,stale=!x.review&&X.stale(U.state,c,x)
  const summary=move?'仓配确认即生成调拨在途，须由目的仓实际点收。':'运营确认后提交活动。财务核价通过前不改变售价。'
  const a=x.input
  const exp=move?B.depots[a.at]+' → '+B.depots[1-a.at]+' · '+sizes[a.sku]+' 码 '+piece(a.move)+' · 预计在途 '+a.haul+' 天':
   '每件减 '+money(a.cut)+' · 投放 '+money(a.ads)+' / 件 · 限 '+piece(a.discount)
  let body
  if(!x.review)body=(stale?hint(stale,true):hint(summary))+form('oxReview:'+c.id+':'+x.seq,
   select('办理意见','pass',stale?[[0,'退回重算']]:[[1,move?'确认发出调拨':'提交财务核价'],[0,'退回重算']],stale?0:1)+
   area('办理依据','note','',2,120),'确认办理')
  else body=hint(e(x.review.note))+actions(proof(x.review.seq),
   x.doc?move?btn('move:'+c.id+':'+x.doc,'查调拨与收货 →','main'):go('promo:'+c.id+':'+x.doc,'查活动核价 →','main'):'',
   go('exit:'+c.id,'重新测算'))
  return comparison(x.model,x.input,x.choice)+hint(exp)+hint('企划　'+e(x.note))+proof(x.seq)+body
 }
 U.submit('oxReview',(f,[id,seq])=>{
  const c=current(id),x=X.pending(c),op=x.choice===1?'sendExit':'offerExit'
  U.accept(O.run(U.state,c.id,op,{proposal:+seq,pass:!!f.n('pass'),note:f.v('note')}),X.signature[op][0],X.route(c,x))
 })
 U.page('exit',()=>{
  const s=U.state,cards=U.admitted(),c=cards.includes(U.selected())?U.selected():cards[0]
  const header=heading('库存处置','季末测算　/　退件复售',actions(c?U.listProducts('exit',cards,c):'',go('stock','分仓库存'),go('horizon','资金预测','flat')))
  if(!c)return header+empty('成衣入库后，可查看尺码缺口和季末方案。',go('plan','查看生产'))
  const v=X.metrics(s,c),lock=D.blocked(c),x=X.all(c).find(r=>r.seq===+U.path[2])||X.pending(c)
  const past=X.all(c).slice().reverse().filter(r=>r!==x).map(r=>row('go:'+X.route(c,r),X.ref(r)+' · '+X.paths[r.choice],e(r.note),entry(r))).join('')
  const body=x?signed(c,x):lock?hint(lock+'，请先处理批次。',true)+go(lock==='质量暂停'?'trace:'+c.id:'books:'+c.id,'查看原单'):
   !X.offers(c).length?hint('本批还没有可用的上架回执。')+go('content:'+c.id,'核对上架'):v.qty?editor(c):hint('本批无可售库存。')
  return header+split(stock(c,v)+returned(c,v,lock)+(past?panel('历史方案',past):''),panel(x?X.ref(x)+' · '+entry(x):'销售窗口与回收比较',body),'equal')
 })
})()
