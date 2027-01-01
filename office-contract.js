// Optional wholesale exercise. Original stock, orders and receipts are
// shared with the channel desk. The customer is another simulated role.
;(()=>{
 const U=OfficeUI,G=OfficeGroup,S=OfficeSeason,O=OfficeBook,P=OfficeProduct,B=SeasonBook
 const {e,one,go,btn,hint,tag,row,empty,panel,heading,actions,split,values,grid,select,number,fee,area,form,product,money,post}=U
 const proof=n=>btn('proof:'+n,'凭证 #'+n,'flat')
 const lookup=n=>G.find(U.state,+n)
 const active=id=>U.state.cards[id-1]
 const sample=()=>U.fresh()?btn('newScene:trade','演练团体订货'):'<a href="#office/start/trade" target="_blank" rel="noopener" class="ofBtn">新页演练团体订货 ↗</a>'
 const caption=x=>G.customers[x.input.customer]+' · '+G.ref(x)
 const owner=x=>active(x.card)
 const place=(m,i)=>m.stock?m.stock[i].allocation.map((v,k)=>B.sum(v)?B.depots[k]+' '+B.sum(v)+' 件':'').filter(Boolean).join(' · '):'成衣验收入库后锁定'
 const diff=n=>(n>0?'+':'')+n
 function model(c,a,m,prior){
  const delta=prior?values([['版次','V'+prior.model.rev+' → V'+m.rev],['件数变化',diff(a.qty-prior.input.qty)],['总价变化',money(m.total-prior.model.total)],['首批发货',diff(a.first-prior.input.first)+' 天'],['尾批发货',diff(a.last-prior.input.last)+' 天'],['账期',diff(a.days-prior.input.days)+' 天']]):''
  return values([['件数',a.qty],['成交单价',money(a.unit)],['合同总额',money(m.total),'lime'],['预计贡献',money(m.gain)]])+
   '<div class="ogDrops">'+m.parts.map((v,i)=>'<div><small>0'+(i+1)+'　'+(i?'尾批':'首批')+' · D'+(i?a.last:a.first)+' 发货</small><b>'+B.sum(v)+' 件　'+money(B.sum(v)*a.unit)+'</b><span>'+B.mix(v)+'</span><small>'+place(m,i)+'</small></div>').join('')+'</div>'+
   hint('每批验收后 '+a.days+' 天收款。按团购渠道计费，'+(a.mode?'按两批各一包估算运费。':'按分仓包裹数估算运费。')+'实际按每张结算单回查。')+
   (a.mode?hint(P.suppliers[a.vendor].name+' · '+P.lines[m.plan.line][1]+' · D'+m.plan.end+' 完工 · 预计委托 '+money(m.amount)):hint('采用本批 V'+c.rev+' 现货，财务签字时重新核量，同时锁定两次发货的库存。'))+
   (prior?U.title('对比 '+G.ref(prior),proof(prior.seq))+delta:'')
 }
 function editor(s,c,prior){
  const a=prior?{...G.standard(s,c),...prior.input,first:Math.max(prior.input.first,s.day+3),last:Math.max(prior.input.last,s.day+6)}:G.standard(s,c)
  const eligible=s.cards.filter(v=>v.d.code===c.d.code&&v.purchase&&!v.retired&&!v.groupHold&&v.sealed)
  const identity=prior?select('来源封样','batch',eligible.map(v=>[v.id,U.code(v)+' / V'+v.rev]),c.id):'<input type="hidden" name="batch" value="'+c.id+'">'
  return form('ogBid:'+(prior?.seq||0),identity+
   grid(select('模拟客户','customer',prior?[[a.customer,G.customers[a.customer]]]:G.customers,a.customer)+select('供货方式','mode',['已入库现货','原版专批生产'],a.mode))+
   grid(number('总量 · 件','qty',a.qty)+number('首批 · 件','firstQty',a.firstQty)+fee('含渠道费单价','unit',a.unit),3)+
   grid(number('首批发货 · D','first',a.first)+number('尾批发货 · D','last',a.last)+number('验收后天数','days',a.days),3)+
   '<div class="ogMaker">'+grid(select('工厂','vendor',P.suppliers.map(v=>v.name),a.vendor)+select('班组','line',P.lines.map(v=>v[1]),a.line))+'</div>'+
   '<div class="ogTrial" aria-live="polite"></div>'+area('客户需求与报价依据','note','',2,120),'发送模拟报价','ogBid')
 }
 const read=f=>({customer:f.n('customer'),mode:f.n('mode'),qty:f.n('qty'),firstQty:f.n('firstQty'),first:f.n('first'),last:f.n('last'),unit:f.amount('unit'),days:f.n('days'),vendor:f.n('vendor'),line:f.n('line')})
 U.watch('ogBid',(f,h)=>{
  const a=read(f),c=active(f.n('batch')),prior=lookup(h.dataset.submitOf.split(':')[1]),box=one('.ogTrial',h),send=one('[type=submit]',h)
  one('.ogMaker',h).hidden=!a.mode
  try{
   box.innerHTML=model(c,a,G.evaluate(U.state,c,a),prior)
   send.disabled=false
  }catch(err){box.innerHTML=hint(e(err.message),true)+(a.mode?'':go('content:'+c.id,'核对渠道价','flat'));send.disabled=true}
 })
 U.submit('ogBid',(f,[n])=>post('bidGroup',{input:read(f),prior:+n,note:f.v('note')},f.n('batch'),s=>G.route(G.list(s).at(-1))))
 function confirm(s,x){
  const customer=!x.reply,why=G.stale(s,x)
  const label=customer?'确认样衣及发货条件':x.input.mode?'提交专批备货审批':'锁定两批库存'
  const choices=why?[[0,'退回重新报价']]:[[1,label],[0,customer?'提出改版或改价':'退回重新报价']]
  return (why?hint(why,true):'')+form('ogJudge:'+x.seq,select(customer?'客户批版':'财务核价','pass',choices,why?0:1)+
   area(customer?'客户意见':'财务依据','note','',2,120),customer?'确认客户意见':'确认财务结论')
 }
 U.submit('ogJudge',(f,[n])=>{
  const x=lookup(n),op=x.reply?'signGroup':'replyGroup',d={quote:x.seq,pass:!!f.n('pass'),note:f.v('note')}
  U.accept(O.run(U.state,x.card,op,d),G.signature[op][0],G.route(x))
 })
 function deliver(s,x){
  const r=G.production(s,x),c=G.batch(s,x)
  if(!x.orders){
   const cancel=r?.review?btn('ogPost:stopGroup:'+x.seq,'终止专批','flat'):''
   const order=c&&c.production&&O.catalog(c,2)
   return (r?row('go:'+S.route(r),S.ref(r)+' · 专批备货',r.review?r.review.pass?'已签发，采购仍需单独复核。':'已退回，核清原因后可终止。':'主管复核通过才产生待审委托。','核对'):'')+
    (c?product(c)+hint(c.production?'专批不参与零售。转团购前须按约定单价核对渠道上架回执。':'待生产完成后，按团购渠道上架。')+
    actions(order?btn('ogPost:lockGroup:'+x.seq,'分批锁库 →','main'):c.production?go('content:'+c.id,'核对团购上架 →','main'):go(OfficeData.link(c),OfficeData.card(c)[2]+' →','main'),cancel):actions(cancel))
  }
  const block=G.cancelBlock(s,x)
  return G.deliveries(s,x).map(v=>{
   const {o,r,i,ready,done}=v
   return '<div class="ogDelivery">'+U.title((i?'尾批':'首批')+' · '+r.ref,tag(v.late?'发货已逾期':done?'已核清':r.accept?'已验收':ready?'待客户验收':OfficeData.orderStatus(v.c,o),v.late?'warm':done?'lime':'sky'))+
    hint('D'+r.due+' 发货 · '+B.mix(o.items)+' · '+money(o.price*o.n))+
    (r.accept?hint('D'+r.accept.day+' 验收 · '+e(r.accept.note)+' · 约定 D'+(r.accept.day+x.input.days)+' 收款'):'')+
    actions(ready&&!r.accept?btn('ogPost:acceptGroup:'+x.seq+':'+i,'客户验收','main'):'',
     go(U.orderHref(v.c,o),r.accept&&!v.bills.length?'核结算单 →':v.held?'拣货与发运 →':'查原单',v.held?'main':''),
     r.accept?proof(r.accept.seq):'')+v.bills.map(({d,n,when})=>row('go:cash:'+v.c.id+':'+n,d.ref+' · '+(d.sign>0?'收款':'补扣'),
      '已核 '+money(d.paid)+(when?' · 预计 D'+when:''),d.left?'余 '+money(d.left):'已核清')).join('')+'</div>'
  }).join('')+actions(go('horizon','核对现金预测 →','flat'),block?'':btn('ogPost:cancelGroup:'+x.seq,'撤销两批订单','warn'))+
   (block&&G.deliveries(s,x).every(v=>v.o.status==='locked')?hint(block):'')
 }
 U.command('ogPost',([op,n,i])=>{
  const x=lookup(n),stop=op==='stopGroup',accept=op==='acceptGroup'
  const cancel=op==='cancelGroup'
  const title=cancel?'撤销两批订单':stop?'终止专批':accept?'验收第 '+(+i+1)+' 批':'转团购订单'
  U.pane(title,form('ogPost:'+op+':'+n+':'+(i||0),hint(cancel?'同时释放 '+x.input.qty+' 件锁库，保留原单。须分别核对两笔撤单回执后才能重报。':stop?'仅解除团体专用约束，已签采购、物料和在制品仍需另行处理。':
   accept?'请核实实物版次、尺码及签收件数。如有差异，先回原单发起售后。':'将以本批可用库存同时锁定两笔订单。')+area('办理依据','note','',2,120),'确认'+title),caption(x))
 })
 U.submit('ogPost',(f,[op,n,i])=>{
  const x=lookup(n),d={quote:x.seq,note:f.v('note')}
  P.must(['stopGroup','acceptGroup','lockGroup','cancelGroup'].includes(op))
  if(op==='acceptGroup')d.drop=+i
  const id=op==='acceptGroup'?x.card:G.batch(U.state,x)?.id??x.card
  U.accept(O.run(U.state,id,op,d),G.signature[op][0],G.route(x))
 })
 function detail(s,c,x){
  const prior=G.find(s,x.prior)
  const history=[['报价',x],['客户',x.reply],['财务',x.review],['终止',x.stop],['撤单',x.cancel]].filter(v=>v[1]).map(([k,t])=>row('proof:'+t.seq,'D'+t.day+' · '+k,e(t.note),'#'+t.seq)).join('')
  const receipts=x.cancel?hint('已释放 '+x.input.qty+' 件。两批均收到成功回执，才能重新报价。')+
   G.cancellations(s,x).map((m,i)=>m?row('go:relay:'+x.orders[i].id+':'+m.id,(i?'尾批':'首批')+' · '+m.ref,m.no,O.response[m.state]):'').join(''):''
  const next=G.pending(s,x)?'':G.closed(x)?x.replaced?go(G.route(G.find(s,x.replaced)),'查看新报价 →','main'):go('group:'+c.id+':again:'+x.seq,'调整条件并重报 →','main'):
   !x.review?confirm(s,x):deliver(s,x)
  return split(panel(caption(x),product(c)+model(c,x.input,x.model,prior)+actions(go('design:'+c.id,'查看原封样','flat'),prior?go(G.route(prior),'上一版报价','flat'):''),tag(G.status(s,x),'lime')),
   panel('办理进度',history+receipts+next),'equal')
 }
 U.page('group',()=>{
  const s=U.state,list=G.list(s).slice().reverse(),id=+U.path[2]
  const x=list.find(x=>x.seq===id&&x.card===+U.path[1])||G.find(s,U.selected()?.groupHold)||(!U.path[1]?list[0]:null)
  const cards=s.cards.filter(v=>v.purchase&&v.sealed&&!v.groupHold&&!v.retired&&!OfficeQuality.active(v))
  const prior=U.path[2]==='again'?lookup(U.path[3]):null
  const c=x?owner(x):prior?cards.find(v=>v.d.code===owner(prior).d.code):cards.includes(U.selected())?U.selected():cards[0]
  U.showBatch(x?c:null)
  const title=heading('团体订货','扩展演练　/　批版、分批发货与账期',actions(x?go('group:'+c.id,'新报价'):c&&!prior?U.listProducts('group',cards,c):'',go('orders','渠道订单')))
  const history=list.filter(v=>v!==x).map(v=>row('go:'+G.route(v),caption(v)+' · '+U.code(owner(v)),v.input.qty+' 件 · '+money(v.model.total),G.status(s,v))).join('')
  const body=!c?empty('请选择有生产委托的现行封样。',actions(go('supply','采购齐套'),sample())):x?detail(s,c,x):split(
   panel('原版与资源',product(c)+values([['标价',money(c.d.price)],['底价',money(c.d.floor)],['版次','V'+c.rev],['团购渠道',O.catalog(c,2)?'在售':'未上架']])+
    hint('现货与零售共用库存。专批需单独申请生产资源，按原版配码，两批分别验收。')+actions(go('design:'+c.id,'查看封样'),go('content:'+c.id,'渠道上架'),U.scenario!=='trade'?sample():''))+
    (history?panel('往来报价',history):''),panel(prior?'修订 '+G.ref(prior):'团体询价',editor(s,c,prior)),'equal')
  return title+body+(history&&(x||!c)?panel('往来报价',history):'')
 })
})()
