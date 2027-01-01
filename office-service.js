(()=>{
 const U=OfficeUI,O=OfficeBook,D=OfficeData,P=OfficeProduct,B=SeasonBook
 const {one,money,sizes,e,btn,go,tag,ico,hint,actions,values,split,title,panel,grid,heading,number,fee,select,area,form,row,empty,code,product,tabs,set,formBox,page,command,submit,watch,step,pane,ask,post,selected}=U

 const {pairId,orderHref,lookup,confirmable,orderLabel}=U
 const {depots,reasons,mix,sum}=B
 const option=(act,args,label,cls='')=>btn(act+':'+args,label,cls)
 const recordLine=(c,o)=>O.refOf(c,o.id)+'　/　'+code(c)
 const question=a=>(a.kind?'换码':'退货')+'　'+sizes[a.sku]+(a.kind?' → '+sizes[a.to]:'')+' × '+a.qty+'　/　'+reasons[a.reason]
 function requests(c,o){
  const arr=c.after.filter(v=>v.id===o.id)
  return arr.slice().reverse().map(a=>row('proof:'+a.seq,question(a),e(a.answer||'等待客服接单'),tag({open:'待处理',accepted:'已受理',declined:'已退回',cancelled:'已撤回'}[a.status]))).join('')+
   o.returns.map(v=>row('proof:'+c.trace[v.seq-1],v.ref+'　退回 '+money(v.expected),sizes[v.sku]+' × '+v.qty+'　/　'+reasons[v.reason],tag('完成','lime'))).join('')+
   o.exchanges.map(v=>row('proof:'+c.trace[v.seq-1],v.ref+'　换码补发',sizes[v.sku]+' → '+sizes[v.to]+' × '+v.qty,tag('已出库','sky'))).join('')
 }
 function casePanel(c,o){
  const t=c.production,id=pairId(c,o),a=o.claim,req=O.hasCase(c,o.id),has=confirmable(c,o)
  const act=(k,label,cl='')=>option(k,id,label,cl)
  const past=requests(c,o)
  let main=''
  if(req)main=title(question(req))+
    hint(B.canReturn(t,o)?'原单已收付结清。本次补扣在当前账期单列。':'按顾客申请核对。若需改数量，请退回说明原因。')+
    actions(act('acceptCase','客服受理 →','main'),act('declineCase','退回说明'),act('undoCase','顾客撤回','flat'))
  else if(a){
   const x=a.exchange,mark=sizes[a.sku]+(x?' → '+sizes[a.to]:'')+' × '+a.qty
   main=title(a.ref,tag(mark,'sky'))+
    hint(x?'换码已预留 '+depots[a.from]+' 的 '+sizes[a.to]+' 码。':'原单实付退回 '+money(a.expected)+'。'+reasons[a.reason])+
    (a.at!==undefined?hint('已收 '+a.qty+' 件 · 合格 '+a.good+' · 隔离 '+(a.qty-a.good)+'　/　'+depots[a.at]):'')
   if(a.stage==='return')main+=actions(act('takeBack','登记退件 →','main'),act('withdraw','撤回受理','flat'))
   if(a.stage==='review')main+=actions(act('refund','审核退款 →','main'),a.round?tag('上次失败 · 需重新核准','hot'):'')
   if(['sent','unknown'].includes(a.stage)){
    const check=a.stage==='unknown'
    main+=hint(a.serial+(check?'　结果未明，请按原号回查。':'　已提交，请核对结果。'),check)+
     actions(act('refundResult:confirm',check?'原号查回成功':'模拟成功','main'),!check?act('refundResult:timeout','模拟超时','warn'):'',act('refundResult:bounce','确认失败','flat'))
   }
   if(x){
    if(a.stage==='dispatch')main+=actions(act('swap:reship','核对并补发 →','main'))
    const w=c.ways.find(x=>x.swap===a.ref&&x.id===o.id)
    if(w)main+=go('tracking:'+c.id+':'+w.serial,'补发运单 '+w.serial+' ↗','flat')
    if(a.stage==='replacement')main+=actions(act('swap:custSwap','顾客确认换码签收','main'),act('swap:swapHold','模拟补发滞留','warn'))
    if(a.stage==='stalled')main+=actions(act('swap:swapFind','恢复补发运输','main'))
   }
  }else if(has){
   const late=B.canReturn(t,o)
   main=hint((late?'跨期售后。':'')+'当前持有　'+mix(o.rest))+
    actions(act('applyCase:ask','顾客申请退换','main'),act('applyCase:manual','客服直接受理'))
  }else if(o.status==='done'&&sum(o.rest)>0)main=hint('本单已结算。原应收付结清并进入下一期后，可在原单办理跨期售后。')+go('books:'+c.id,'查看账期 ↗','flat')
  else main=hint(o.status==='signed'||o.status==='done'?'已无可退数量。':'全部包裹签收后可以办理退换。')
  return panel('售后服务',main+(past?`<details class="ofDetails"><summary>售后往来与凭证</summary>${past}</details>`:'')+
   (sum(t.hold.flat())?actions(go('stock:'+c.id,'处置隔离件 ↗','flat')):''),act('chat','会话 ↗','flat'))
 }
 const convo=(c,o)=>U.state.notes.filter(n=>n.card===c.id&&n.order===o.id)
 function service(){
  const scope=selected(),all=D.allOrders(U.state).filter(({o,c})=>(!scope||scope===c)&&o.status!=='void')
  const cases=all.filter(({o,c})=>o.claim||O.hasCase(c,o.id))
  const ready=all.filter(({c,o})=>confirmable(c,o)),recent=all.filter(({c,o})=>convo(c,o).length)
  const main=all.find(v=>v.o.id===+U.path[2])||cases[0]||recent[0]||ready[0]||all[0]
  const top=heading('售后与会话',scope?code(scope):'顾客服务　/　'+cases.length+' 宗在办',actions(scope?go('service','全部售后','flat'):'',go(scope?'cause:'+scope.id:'cause','售后追因','main'),go('consult','售前咨询 ↗'),go('orders','所有订单'),go(scope?'voice:'+scope.id:'voice','评价改版'),btn('notes','交接消息')))
  const side=(items,title)=>panel(title+'　'+items.length,items.map(r=>row('go:service:'+pairId(r.c,r.o),orderLabel(r.c,r.o),e(r.c.d.name)+'　'+mix(r.o.items),U.stateTag(r.c,r.o),r===main?'active':'')).join('')||hint('本组没有记录。'))
  if(!main)return top+empty('还没有需要服务的订单。',go('shop','试购一款','main'))
  const {o,c,ref}=main
  const latest=convo(c,o).at(-1)
  const info=panel(ref.ref+'　'+U.stateTag(c,o),product(c)+(latest?`<blockquote>${O.staff[latest.by]}　${e(latest.note)}</blockquote>`:hint('顾客尚未留言。'))+
    actions(btn('chat:'+pairId(c,o),'查看会话'),U.ratingLink(c,o),go(orderHref(c,o),'回到原单 ↗','flat')),tag(o.ref))
  const history=all.filter(r=>r.o.exchanges.length||r.o.returns.length||r.c.after.some(v=>v.id===r.o.id&&v.status!=='open'))
  return top+split(side(cases,'正在处理')+side(recent,'有会话')+side(ready,'可发起售后')+side(history,'历史售后'),info+casePanel(c,o)+
   panel('处理记录',requests(c,o)||hint('尚无售后记录。'),go('log:'+c.id,'批次凭证 ↗','flat')),'reverse ofQueue')
 }
 page('service',service)
 function reply(c,o,text){
  const r=text||'',d=c.d,a=o.claim,req=O.hasCase(c,o.id)
  if(/物流|发货|没收到|快递/.test(r))return o.boxes.map(b=>depots[b.at]+'　'+({held:'待发货',sent:'运输中',stalled:'在查件，查回后再确认',signed:'已签收'}[b.state])).join('。')+'。'
  if(/防水|抗菌|防晒/.test(r))return '目前没有可核对的检测资料，暂时无法作出该承诺。已知面料为'+P.fabrics[d.fabric][0]+'。'
  if(req)return '收到您的'+(req.kind?'换码':'退货')+'申请，正在核对 '+sizes[req.sku]+' 码 '+req.qty+' 件。'+(req.kind?'补发前会核对 '+sizes[req.to]+' 码库存。':'金额按原单实付核对。')
  if(a)return '您的售后单 '+a.ref+' 当前为「'+D.orderStatus(c,o)+'」。'+(a.stage==='unknown'?'正在沿原流水查询，请勿重复申请。':'我们会按原单跟进。')
  if(/面料|材质|颜色/.test(r))return '本款是'+P.colors[d.tone][0]+'，采用'+P.fabrics[d.fabric][0]+'，门襟为'+P.fronts[d.front]+'。'
  if(/码|围|大|小|尺寸/.test(r))return '本款 M 码胸围 '+d.chest+' cm，衣长 '+d.length+' cm。可用手边同类衣服的成衣尺寸对比，每增一码胸围加 4 cm。'
  return '已定位到 '+O.refOf(c,o.id)+'，当前为「'+D.orderStatus(c,o)+'」。请说明需要核对的商品、物流或退换问题。'
 }
 command('chat',([id,n,from])=>{
  const {c,o}=lookup(id,n),messages=convo(c,o),last=messages.at(-1)
  const actor=from?+from:last?.by===11?5:11
  const bubbles=messages.map(v=>`<div class="ofBubble ${v.by===11?'buyer':''}"><small>${O.role(v.by)}　·　#${v.seq}</small>
    <p>${e(v.note)}</p>${v.seen?'<small>已读</small>':btn('ack:'+v.seq,'由'+O.staff[v.to]+'签收','flat')}</div>`).join('')
  const context=last?.by===11?last.note:''
  const pick=actions(...(actor===11?['问尺码','查包裹','问面料','有检测吗'].map((v,i)=>btn('question:'+i,v)): [btn('reply:'+id+':'+n,ico('spark')+'据单起草','ofAI')]))
  const h=pane('订单会话',product(c)+`<div class="ofConversation">${bubbles||hint('输入一条模拟消息，切换身份后可以回复。')}</div>`+
   tabs([[11,'顾客发言'],[5,'客服回复']],actor,'chat:'+id+':'+n)+
   form('say:'+id+':'+n+':'+actor,pick+area(actor===11?'顾客问题':'客服回复 · 本地规则起草，需人工核对','note',actor===5&&context?reply(c,o,context):'',3,140),'发送本机留言')+
   actions(go('service:'+id+':'+n,'处理售后 ↗','flat'),go('order:'+id+':'+n,'回到订单 ↗','flat')),recordLine(c,o))
  const body=one('.ofConversation',h)
  body.scrollTop=body.scrollHeight
 })
 command('question',([i])=>set(formBox(),{note:['这款 M 码的胸围和衣长是多少？','请帮我看下快递到哪里了。','实物颜色和面料是什么？','有防水检测报告吗？'][i]}))
 command('reply',([id,n])=>{
  const {c,o}=lookup(id,n),last=convo(c,o).findLast(v=>v.by===11)
  set(formBox(),{note:reply(c,o,last?.note)})
 })
 submit('say',(f,[id,n,by])=>{
  const origin=U.state
  const next=O.perform(origin,[O.command(origin,+id,'message',{id:+n,note:f.v('note')},+by)])
  U.accept(next,+by,U.where(),'本机留言已登记。',()=>step('chat',[id,n,by==='11'?'5':'11']))
 })
 const caseInfo=f=>({sku:f.n('sku'),qty:f.n('qty'),kind:f.n('kind'),to:f.n('to'),reason:f.n('reason')})
 function swapOptions(c,x,from,manual=true){
  const t=c.production,to=x.to,arrival=depots.map((_,i)=>sum(t.moves.filter(v=>v.to===i&&v.status==='moving').map(v=>v.left[to])))
  const free=depots.map((_,i)=>OfficeQuality.free(c,i)[to])
  const diff=P.grade(c.d,to)[1]-P.grade(c.d,x.sku)[1]
  const delta=hint('原单 V'+c.rev+' · '+sizes[x.sku]+' → '+sizes[to]+' 码　成衣胸围 '+(diff>0?'+':'')+diff+' cm。')
  const bins=values(depots.map((name,i)=>[name+' · '+sizes[to]+' 码','可售 '+free[i]+' / 在途 '+arrival[i],free[i]>=x.qty?'lime':'']))
  if(OfficeQuality.active(c))return delta+hint('质量暂停中，暂不能预留换码。',true)
  if(free[from]>=x.qty)return delta+bins+hint('D'+U.state.day+' 可按现货预留。收到原件后才能安排补发。')
  if(free[1-from]>=x.qty)return delta+bins+actions(hint(depots[1-from]+' 当前可预留 '+x.qty+' 件。'),manual?btn('otBin:'+(1-from),'改由'+depots[1-from]+'补发'):'')
  return delta+bins+hint(sum(free)>=x.qty?'两仓合计足够，单仓不足。请先调拨，点收后再受理。':sum(arrival)?'在途未实收，暂不能预留。请跟进调拨进度。':'两仓暂时缺货，请与顾客商定替代方案。',true)
 }
 command('otBin',([n],el)=>set(el.form,{from:+n}))
 function afterFields(c,o){
  const options=sizes.map((n,i)=>[i,n+' · '+o.rest[i]+' 件']).filter(([i])=>o.rest[i])
  const from=options[0][0],to=from===3?2:from+1
  return grid(select('处理方式','kind',['退货退款','原款换码'],0)+select('申请原因','reason',reasons,0)+
   select('原尺码','sku',options,from)+number('数量','qty',1))
   +`<div class="ofSwitchTarget">${grid(select('换成','to',sizes,to)+select('备选仓','from',depots,0))}</div>`
 }
 command('applyCase',([type,id,n])=>{
  const {c,o,t}=lookup(id,n)
  P.must(confirmable(c,o),'原单当前不可办理退换。')
  pane(type==='ask'?'顾客申请退换':'客服受理退换',product(c)+
   form('askCase:'+type+':'+id+':'+n,afterFields(c,o)+'<div class="ofAfterAdvice"></div>'+
    (B.canReturn(t,o)?hint('原单已跨期，后续按本期差额另立补扣单。'):''),
   type==='ask'?'提交申请':'登记受理','askCase'),recordLine(c,o))
 })
 watch('askCase',(f,h)=>{
  const [,type,id,n]=h.dataset.submitOf.split(':'),{c,o,t}=lookup(id,n),x=caseInfo(f),ask=type==='ask',tips=one('.ofAfterAdvice',h)
  one('.ofSwitchTarget',h).hidden=x.kind!==1
  f.field('from').parentElement.hidden=ask
  if(!B.int(x.qty,1,o.rest[x.sku])){tips.innerHTML=hint('可申请 '+o.rest[x.sku]+' 件。',true);return}
  if(!x.kind){tips.innerHTML=hint('拟退 '+money(x.qty*o.price)+'。按原实付，收到退件后再复核退款。');return}
  try{
   if(!ask&&OfficeQuality.active(c)){tips.innerHTML=hint('此批正在复核质量，恢复放行后可受理换码。',true)+go('trace:'+c.id,'查看追溯 ↗','flat');return}
   const plan=B.replacement(t,o,{...x,from:f.n('from')})
   tips.innerHTML=ask?hint('受理时将按原批次库存预留换入尺码。'):
    (plan.short?hint(plan.short,true):'')+swapOptions(c,x,f.n('from'))
  }catch(err){tips.innerHTML=hint(e(err.message),true)}
 })
 const casePost=(id,n,x,from)=>{
  const data=x.kind?{to:x.to,from}:{reason:x.reason}
  post(x.kind?'exchange':'claim',{id:+n,sku:x.sku,qty:x.qty,...data},+id,'service:'+id+':'+n)
 }
 submit('askCase',(f,[type,id,n])=>{
  const data=caseInfo(f)
  if(type==='ask')post('ask',{id:+n,...data},+id,'order:'+id+':'+n)
  else casePost(id,n,data,f.n('from'))
 })
 command('acceptCase',([id,n])=>{
  const {c,o}=lookup(id,n),a=O.hasCase(c,+n),list=depots.map((name,i)=>[i,name+' · 可售 '+OfficeQuality.free(c,i)[a.to]+' 件'])
  const first=depots.findIndex((v,i)=>OfficeQuality.free(c,i)[a.to]>=a.qty)
  pane('核对顾客申请',product(c)+hint(question(a))+
   form('acceptCase:'+id+':'+n,a.kind?select('补发仓','from',list,Math.max(0,first))+
    '<div class="otBins"></div>':
    hint('按原单价核算，预计退款 '+money(o.price*a.qty)+'。'),'确认受理',a.kind?'otBins':'')+
   (a.kind&&first<0?go('stock:'+id,'查看库存 ↗','flat'):''),recordLine(c,o))
 })
 watch('otBins',(f,h)=>{
  const [,id,n]=h.dataset.submitOf.split(':'),c=U.state.cards[id-1],a=O.hasCase(c,+n),from=f.n('from')
  one('.otBins',h).innerHTML=swapOptions(c,a,from)
  one('[type=submit]',h).disabled=OfficeQuality.free(c,from)[a.to]<a.qty
 })
 submit('acceptCase',(f,[id,n])=>casePost(id,n,O.hasCase(U.state.cards[id-1],+n),f.n('from')))
 command('declineCase',([id,n])=>{
  const {c,o}=lookup(id,n)
  pane('退回顾客申请',hint(question(O.hasCase(c,+n)))+
   form('declineCase:'+id+':'+n,area('退回说明','reason','请核对申请尺码及数量后重新发起。',3,70),'确认退回'),recordLine(c,o))
 })
 submit('declineCase',(f,[id,n])=>post('decline',{id:+n,reason:f.v('reason')},+id,'order:'+id+':'+n))
 for(const op of ['undoCase','withdraw'])command(op,([id,n])=>{
  const {c,o}=lookup(id,n)
  ask(op==='undoCase'?'撤回顾客申请？':'撤回本次受理？',hint(recordLine(c,o)+'　'+(o.claim?.exchange?'释放换入尺码预留库存。':'原单库存与金额不变。')),'确认撤回',()=>post(op==='withdraw'?'withdraw':'cancelAsk',{id:+n},+id,'order:'+id+':'+n))
 })
 command('takeBack',([id,n])=>{
  const {c,o}=lookup(id,n),a=o.claim
  pane('退件收货',product(c)+hint('到件　'+sizes[a.sku]+' × '+a.qty+'　·　实收与申请一致后登记。')+
   form('takeCase:'+id+':'+n,grid(select('收件仓','at',depots,o.first)+number('合格件数','good',a.qty))+'<div class="ofGood"></div>'+
    hint('其余件进入隔离。确认退款或补发出库时统一变动库存。'),'登记质检结果','takeBack'),a.ref)
 })
 watch('takeBack',(f,h)=>{
  const [,id,n]=h.dataset.submitOf.split(':'),a=lookup(id,n).o.claim,v=f.n('good')
  one('.ofGood',h).innerHTML=B.int(v,0,a.qty)?values([['可售待回',v+' 件'],['待隔离',a.qty-v+' 件',a.qty===v?'':'warm']]):hint('请核对合格件数。',true)
 })
 submit('takeCase',(f,[id,n])=>post('take',{id:+n,at:f.n('at'),good:f.n('good')},+id,'service:'+id+':'+n))
 command('refund',([id,n])=>{
  const {c,o}=lookup(id,n),a=o.claim
  pane('退款复核',product(c)+values([['实付单价',money(o.price)],['退货',a.qty+' 件'],['应退',money(a.expected)]] )+
   form('caseRefund:'+id+':'+n,fee('本次退款','amount',a.expected)+hint('核准后生成本机模拟退款流水。须查回成功后，库存和销售额才会更新。'),'核准退款'),a.ref)
 })
 submit('caseRefund',(f,[id,n])=>post('refund',{id:+n,amount:f.amount('amount')},+id,'service:'+id+':'+n))
 command('refundResult',([op,id,n])=>{
  const {o}=lookup(id,n),a=o.claim
  const next=()=>post(op,{id:+n},+id,op==='confirm'?'order:'+id+':'+n:'service:'+id+':'+n)
  if(op==='timeout')return next()
  ask(op==='confirm'?'查回退款成功？':'确认退款失败？',hint(a.serial+'　/　'+money(a.expected))+
   hint(op==='confirm'?'登记退款结果、库存与平台回传。':'退件记录保留。需回到财务复核后再申请，流水另编。'),'登记结果',next)
 })
 command('swap',([op,id,n])=>{
  const {o}=lookup(id,n),a=o.claim
  const info={reship:'换入尺码出库，原件合格 '+a.good+' 件入库，其余转隔离。',custSwap:'模拟顾客确认签收，完成此次换码。',swapHold:'记录补发件异常。',swapFind:'登记补发件查回，恢复配送。'}
  ask(a.ref+'　/　'+sizes[a.to]+' × '+a.qty,hint(info[op]),'确认',()=>post(op,{id:+n},+id,(op==='custSwap'?'order:':'service:')+id+':'+n))
 })
 U.casePanel=casePanel
})()
