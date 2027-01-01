(()=>{
 const U=OfficeUI,O=OfficeBook,D=OfficeData,P=OfficeProduct,B=SeasonBook
 const {one,money,e,btn,go,tag,ico,hint,actions,values,split,title,panel,grid,heading,input,fee,select,vec,table,form,row,empty,code,product,read,set,csv,formBox,matrix,page,command,submit,watch,pane,ask,post,navigate,selected}=U
 const {rootHint}=U

 const {admitted}=U
 const {depots,stores,sum,mix,sellable,zero,combine}=B
 const orderHref=(c,o)=>'order:'+c.id+':'+o.id
 const pairId=(c,o)=>c.id+':'+o.id
 const lookup=(id,i)=>{
  const c=U.state.cards[id-1],o=c?.production?.orders[i-1]
  P.must(o,'没有此订单。')
  return {c,o,t:c.production,ref:c.refs[i-1]}
 }
 const mailFor=(c,o)=>c.mail.filter(m=>!['上架','展播'].includes(m.type)&&m.doc===o.id)
 const pending=(c,o)=>mailFor(c,o).filter(m=>m.state!=='success')
 const confirmable=(c,o)=>!O.blocked(c)&&(o.status==='signed'||B.canReturn(c.production,o))&&sum(o.rest)&&!o.claim&&!O.hasCase(c,o.id)
 const orderLabel=(c,o)=>O.refOf(c,o.id)+' · '+o.ref
 const onSale=c=>!c.groupHold&&!OfficeQuality.active(c)&&!O.blocked(c)&&c.listings.some((v,k)=>O.catalog(c,k))
 const selling=()=>admitted().filter(onSale)
 const liveChannels=c=>stores.flatMap(([name],k)=>O.catalog(c,k)?[[k,name+'　'+money(c.production.channels[k].price)]]:[])
 const stateTag=(c,o)=>{
  const state=D.orderStatus(c,o)
  return tag(state,/未明|滞留|差异|申请/.test(state)?'hot':o.status==='done'?'lime':'sky')
 }
 const orderRow=(c,o,extra='')=>row('go:'+orderHref(c,o),orderLabel(c,o),e(c.d.name)+'　'+stores[o.store][0]+'　'+mix(o.items)+extra,stateTag(c,o))
 function selectOrder(){
  const d=U.path[2],c=selected()||U.state.cards.find(c=>c.refs.length),o=c?.production?.orders[+d-1]||c?.production?.orders.at(-1)
  return {c,o,t:c?.production,ref:o&&c.refs[o.id-1]}
 }
 function orderList(s,c){
  const mode=U.path[1]==='mine'
  return D.allOrders(s).filter(r=>(!c||r.c===c)&&(!mode||r.ref.source==='试购'))
 }
 const flags=['全部','待拣货','运输中','待结算','售后','异常','已结算','已撤单']
 function filter(f){
  const c=selected()
  const list=orderList(U.state,c),k=f.n('flag'),q=f.v('q').toLowerCase()
  return list.filter(r=>{
   const {o,ref,c,label}=r
   const yes=[true,o.boxes.some(b=>b.state==='held')&&o.status!=='void',o.status==='moving',o.status==='signed'&&!o.claim&&!O.hasCase(c,o.id),
    o.claim||o.returns.length||o.exchanges.length||O.hasCase(c,o.id),/未明|滞留|差异/.test(label)||pending(c,o).some(m=>m.state!=='ready'),o.status==='done',o.status==='void'][k]
   return yes&&(!f.n('channel')||o.store===f.n('channel')-1)&&[o.ref,ref.ref,code(c),c.d.name,label,ref.source,o.claim?.ref].join(' ').toLowerCase().includes(q)
  })
 }
 const rowTotals=rows=>{
  const live=rows.filter(r=>r.o.status!=='void')
  const num=live.filter(r=>r.o.status!=='done')
  const sales=sum(live.map(r=>r.o.n*r.o.price))
  return values([['有效订单',live.length],['下单金额',money(sales)],['待履约 / 结算',num.length+' 笔'],['订单退款',money(sum(live.map(r=>B.balance(r.c.production,r.o).refund)))]])
 }
 const listBody=items=>table(['原订单 / 款批','来源','配码','下单金额','进度','经办'],
  items.map(({c,o,ref,label})=>[
   go(orderHref(c,o),`<span>${ref.ref}　${o.ref}<small>${code(c)}　/　D${ref.day}</small></span>`,'ofOrderId'),
   stores[o.store][0]+' · '+ref.source,mix(o.items),o.status==='void'?'—':money(o.n*o.price),stateTag(c,o),
   go(orderHref(c,o),o.status==='void'||o.status==='done'?'查看 ↗':'办理 →','flat')]))
 function listing(){
  const c=selected(),s=U.state,all=orderList(s,c),mine=U.path[1]==='mine',sale=selling()
  const right=actions(!mine?go('live','直播试卖'):'',!mine?btn('importOrders','导入订单'):'',go('shop','试购'),sale.length?btn('orderForm:'+(onSale(c||{})?c.id:sale[0].id),ico('plus')+'录单','main'):'')
  const top=heading(mine?'我的试购订单':c?e(c.d.name)+' · 渠道订单':'渠道订单',c?code(c):'订单中心　/　'+all.length+' 条记录',right)
  const tools=actions(c||mine?go('orders','所有订单','flat'):go('orders:mine','试购订单 ↗','flat'),sale.length>1?btn('chooseOrder','换款录单','flat'):'',go('group','团体订货','flat'),go('ship','发运','flat'),go('service','售后','flat'),btn('orderCsv','导出结果 ↓','flat'))
  const body=grid(input('搜索款号、渠道单号','q','','search','placeholder="MX-、SO- 或款名"')+
    select('进度','flag',flags,B.int(+U.path[2],0,7)?+U.path[2]:0)+select('渠道','channel',['全部店铺',...stores.map(r=>r[0])],0),3)+'<div class="ofFilterResults"></div>'
  const stage=c&&!onSale(c)?rootHint(c):sale.length?'':panel('准备接单',hint('渠道价格须通过审核，并收到上架回执。')+go('content','准备上新','main'))
  return top+stage+panel('订单筛选',form('queryOrder',body,'','queryOrder'),tools)
 }
 page('orders',listing)
 watch('queryOrder',(f,h)=>{
  const rows=filter(f)
  one('.ofFilterResults',h).innerHTML=rowTotals(rows)+(rows.length?listBody(rows)+
   `<div class="ofMobileOrders">${rows.map(r=>orderRow(r.c,r.o,'　'+money(r.o.price*r.o.n))).join('')}</div>`:empty('筛选范围内没有订单。',actions(go('orders','取消筛选'),go('shop','进入试购','main'))))
 })
 submit('queryOrder',f=>{
  const r=filter(f)[0]
  if(r)navigate(orderHref(r.c,r.o))
 })
 command('orderCsv',()=>{
  const rows=filter(read(formBox()))
  csv('渠道订单',[
   ['业务日','来源单号','批号','订单号','渠道','来源','尺码','单件价','投放','下单金额','状态','留存销售额','已结贡献'],
   ...rows.map(({o,c,ref,label})=>{
    const b=B.balance(c.production,o)
    return [ref.day,ref.ref,code(c),o.ref,stores[o.store][0],ref.source,mix(o.items),o.price/100,o.ads/100,o.status==='void'?0:o.price*o.n/100,label,o.status==='void'?0:b.net/100,o.status==='done'?b.gain/100:'']
   })])
 })
 command('chooseOrder',()=>pane('选择在售款批',selling().map(c=>row('orderForm:'+c.id,product(c),liveChannels(c).map(v=>v[1]).join('　'),sum(sellable(c.production))+' 件')).join('')))
 const orderValues=f=>({items:f.vec('qty'),store:f.n('store'),first:f.n('first'),mode:f.n('mode'),cut:f.amount('cut'),ads:f.amount('ads')})
 function proposal(c,d,prior){
  const t=c.production,q=B.quote(t,d,prior)
  const detail=[
   ['渠道成交',money(q.price*q.n)],['商品成本',money(t.base.unit*q.n)],['渠道费',money(q.fee)],['投放',money(q.ads)],
   ['预计运费',money(q.freight)],['预估贡献',money(q.gain),q.issue?'warm':'lime']]
  return (q.issue?hint(e(q.issue),true):'')+matrix(q.allocation.map((a,i)=>[depots[i],a]))+values(detail)
 }
 command('orderForm',([id,n])=>{
  const s=U.state,c=s.cards[id-1],t=c.production,prior=t?.orders[n-1],choice=liveChannels(c)
  P.must(choice.length,'先在渠道完成上架。')
  const available=combine(sellable(t),prior?.items||zero()),item=available.findIndex(n=>n>0)
  const initial=prior?prior.items:available.map((n,k)=>k===item?1:0)
  pane(prior?'修改并重锁':'新建渠道订单',product(c)+matrix([['可配',available]])+
   form('reserve:'+id+':'+(n||0),
    grid(input('渠道原单号','ref',prior?O.refOf(c,+n):O.unique(s),'',prior?'readonly':'maxlength="19"')+
     select('渠道单价','store',choice,prior?.store??choice[0][0]))+
    vec('qty',initial)+grid(fee('每件优惠','cut',prior?.cut||0)+fee('整单投放','ads',prior?.ads||0)+
    select('优先仓','first',depots,prior?.first??0)+select('仓配策略','mode',B.mode,prior?.mode??0))+
    '<div class="ofTrial"></div>'+(prior?hint('按最新渠道价格重算。只有再次锁库成功，原锁库才会释放。'):''),
    prior?'确认改单':'确认锁库','reserve'),code(c)+'　/　渠道运营','wide')
 })
 watch('reserve',(f,h)=>{
  const [,id,n]=h.dataset.submitOf.split(':'),c=U.state.cards[id-1],prior=c.production.orders[n-1],dest=one('.ofTrial',h)
  try{
   const exists=O.lookup(U.state,f.v('ref').toUpperCase())
   dest.innerHTML=(!prior&&exists?hint('原单已接入，请勿重复下单。',true)+go(orderHref(exists.c,exists.o),'回到原单 ↗','flat'):'')+
    proposal(c,orderValues(f),prior)
  }catch(exc){dest.innerHTML=hint(e(exc.message),true)}
 })
 submit('reserve',(f,[id,n])=>{
  const c=U.state.cards[id-1],amend=+n>0
  const to='order:'+id+':'+(amend?n:c.refs.length+1)
  post(amend?'amend':'lock',{...orderValues(f),...(amend?{id:+n}:{ref:f.v('ref').toUpperCase()})},+id,to)
 })
 command('void',([id,n])=>{
  const {c,o}=lookup(id,n)
  ask('撤销 '+o.ref+'？',product(c)+hint('释放 '+mix(o.items)+'。撤单结果将进入回传队列。'),'确认撤单',()=>post('void',{id:+n},+id,orderHref(c,o)))
 })
 const refText=(c,o,box)=>O.refOf(c,o.id)+'-P'+(box.at+1)+'-R'+o.rev
 function boxActions(c,o,b,show=false){
  const args=pairId(c,o)+':'+b.at
  if(o.status==='void')return tag('已撤销')
  if(OfficeQuality.active(c)&&b.state==='held')return actions(go('trace:'+c.id,'质量暂停 · 查看追溯','warn'),O.picked(c,o,b.at)?btn('unpick:'+args,'退拣','flat'):'')
  if(b.state==='signed')return tag('顾客已签收','lime')
  if(b.state==='stalled')return actions(tag('滞留待查','hot'),btn('parcel:locate:'+args,'查回恢复','main'))
  if(b.state==='sent')return actions(btn('parcel:custSign:'+args,'顾客签收','main'),btn('parcel:delay:'+args,'模拟滞留','warn'))
  const picked=O.picked(c,o,b.at),total=sum(b.lots),done=total===picked
  return actions(tag('已拣 '+picked+'/'+total,done?'lime':'sky'),show?btn('parcel:ship:'+args,'复核发货','main',done?'':'disabled'):go('ship:'+args,done?'复核出库':'去拣货 →','main'),
   picked?btn('unpick:'+args,'退拣','flat'):'')
 }
 function packageBlock(c,o){
  return panel('包裹与物流',o.boxes.map(b=>`<div class="ofParcel">${title(depots[b.at],tag(refText(c,o,b)))}${hint(mix(b.lots))}${boxActions(c,o,b)}${U.boxTracking(c,o,b)}</div>`).join('')+c.ways.filter(w=>w.id===o.id&&w.swap).map(w=>go('tracking:'+c.id+':'+w.serial,'换码补发 · '+w.serial+' ↗','flat')).join(''),
   go('ship:'+pairId(c,o),'配货台 ↗','flat'))
 }
 function checkpoint(c,o){
  const wait=O.hasCase(c,o.id),denied=o.status==='void'
  const stages=denied?['下单','撤销','释放库存']:['锁库','拣发','签收','售后','结算','入账']
  const settled=o.statements.map(v=>c.production.cash.docs[v.doc-1]).every(d=>!d?.left)
  const stage=denied?2:o.status==='done'&&!wait?settled?5:4:o.status==='signed'||wait?o.claim||wait?3:2:o.status==='moving'||o.boxes.some(x=>O.picked(c,o,x.at))?1:0
  return `<div class="ofRoute">${stages.map((n,i)=>`<span class="${i<stage?'past':i===stage?'now':''}"><i>${i<stage?'✓':P.pad(i+1)}</i>${n}</span>`).join('')}</div>`
 }
 function revenue(c,o){
  const t=c.production,a=B.balance(t,o)
  const group=OfficeGroup.entry(U.state,c,o.id)
  const cleared=o.status==='done',ready=o.status==='signed'&&!o.claim&&!O.hasCase(c,o.id)
  const detail=[['下单金额',money(o.n*o.price)],['原价退回',money(a.refund)],['留存销售额',money(a.net)],['渠道费',money(o.fee)],['投放与运费',money(o.ads+a.freight)],['成衣成本',money(a.n*t.base.unit)]]
  const doc=o.statements.map(st=>{
   const bill=t.cash.docs[st.doc-1]
   return row('go:cash:'+c.id+':'+st.doc,st.ref,'第 '+st.period+' 期 · '+money(st.due),tag(bill?.left?'待核销':'已结清',bill?.left?'hot':'lime'))
  }).join('')
  return panel(cleared?'已结贡献':'动态试算',values(detail,'ledger')+
   (o.adjustment?hint('原期净额 '+money(o.adjustment.original.amount)+'　/　本期补扣 '+money(B.due(t,o))):'')+
   (o.gap?hint('账单差额 '+money(o.gap)+'，请核对后重新结算。',true):'')+doc+
   actions(ready&&group&&!group.r.accept?go(OfficeGroup.route(group.x),'请客户验收 →','main'):ready?btn('bill:'+pairId(c,o),o.gap?'重新核对账单':'核对结算单 →','main'):'',go('books:'+c.id,'本批账单 ↗','flat')),
   tag(money(a.gain),a.gain<0?'hot':'lime'))
 }
 function linkedEvents(c,o){
  const s=U.state,ref=c.refs[o.id-1].at
  const direct=[...Object.keys(OfficeVoice.signature),...Object.keys(OfficeLines.signature),'inform','amend','void','pick','unpick','ship','custSign','delay','locate','sign','ask','message','cancelAsk','decline','claim','exchange','withdraw','take','reship','swapHold','swapFind','swapSign','custSwap','refund','timeout','bounce','confirm','bill']
  const list=s.events.filter(v=>v.id===c.id&&(ref===v.seq||direct.includes(v.op)&&v.d.id===o.id||v.d.doc&&c.production.cash.docs[v.d.doc-1]?.order===o.id))
  const q=mailFor(c,o)
  return (q.length?panel('平台回传',q.slice().reverse().map(m=>row('go:relay:'+c.id+':'+m.id,m.no+'　'+m.type,e(m.summary),tag(O.response[m.state],m.state==='success'?'lime':'hot'))).join('')):'')+
   panel('本单凭证',list.slice().reverse().map(v=>{
    const r=s.rows[v.seq-1]
    return row('proof:'+v.seq,e(r.label),'D'+r.day+'　'+O.staff[r.by]+'　'+e(r.detail),'#'+r.seq)
   }).join(''),tag(list.length+' 笔'))
 }
 function orderDetail(){
  const {c,o,ref}=selectOrder()
  if(!o)return listing()
  const group=OfficeGroup.entry(U.state,c,o.id)
  const storeVisit=OfficeRetail.source(c,o.id)
  const route=pairId(c,o),amend=o.status==='locked'&&o.boxes.every(b=>b.state==='held'&&!O.picked(c,o,b.at))
  const meta=heading(ref.ref+'　'+stateTag(c,o),o.ref+'　/　R'+o.rev+'　/　'+ref.source+' · D'+ref.day,actions(go('orders','所有订单','flat'),go('stock:'+c.id,'查库存'),o.status==='void'?'':go('cause:'+route,'贡献与追因'),go('trace:'+c.id,'批次追溯'),btn('linked:'+c.id,'关联业务')))
  const active=o.status!=='void'
  const info=panel('',`<div class="ofOrderIntro">${go('design:'+c.id,product(c),'ofImageLink')}${tag(stores[o.store][0]+'　/　报价 R'+o.tariff,'sky')}
   <span>${mix(o.items)}　×　${money(o.price)}</span><b>${money(o.price*o.n)}</b></div>`+checkpoint(c,o)+
   actions(storeVisit?go(OfficeRetail.route(c,storeVisit),OfficeRetail.ref(storeVisit)+' · '+OfficeRetail.places[storeVisit.site]):'',group?go(OfficeGroup.route(group.x),OfficeGroup.ref(group.x)+' · 团体发货 D'+group.r.due):'',amend&&!group&&!storeVisit&&!ref.promo&&onSale(c)?btn('orderForm:'+route,'改量 / 重配'):'',amend&&!group?btn('void:'+route,'撤销订单','warn'):'',
    !amend&&o.status==='locked'?tag('已启动拣货，改撤前请先退拣','hot'):'',
    pending(c,o).length?go('relay:'+c.id+':'+pending(c,o)[0].id,'待回传 '+pending(c,o).length,'main'):'',
    ref.promo?go('promo:'+c.id+':'+ref.promo,'活动来源 ↗','flat'):'',ref.talk?go('consult:'+c.id+':'+ref.talk,'售前原话 ↗','flat'):'',active?btn('chat:'+route,'买卖双方对话','flat'):'',U.ratingLink(c,o),go('shop:'+c.id+':'+o.store,'去店铺 ↗','flat')))
  const left=active?(o.claim||O.hasCase(c,o.id)?U.casePanel(c,o)+packageBlock(c,o):packageBlock(c,o)+U.casePanel(c,o)):
   panel('撤单结果',hint('锁定库存已释放。原单仍保留，可在回传记录中核对撤单结果。')+actions(group?go(OfficeGroup.route(group.x),'核对两批撤单','main'):onSale(c)?btn('orderForm:'+c.id,'重新录单','main'):'',go('orders','返回列表')))
  return meta+info+split(left,(active?revenue(c,o):'')+linkedEvents(c,o))
 }
 page('order',orderDetail)
 const operation={ship:'复核出库',delay:'登记滞留',locate:'恢复运输',custSign:'模拟顾客签收',sign:'核实签收'}
 command('parcel',([op,id,n,b])=>{
  const {c,o}=lookup(id,n),at=+b,box=o.boxes.find(b=>b.at===at)
  const sub=op==='ship'?hint('扣减库存并登记物流回传请求。其他包裹仍需分别确认。'):hint('只更新此包裹的模拟物流状态。')
  ask(operation[op]+'？',hint(refText(c,o,box)+'　/　'+depots[at])+matrix([['包裹',box.lots]])+sub,operation[op],()=>post(op,{id:+n,at},+id,orderHref(c,o)))
 })
 command('bill',([id,n])=>{
  const {c,o,t}=lookup(id,n),balance=B.balance(t,o),due=B.due(t,o)
  pane('核对平台账单',product(c)+values([['净销',money(balance.net)],['投放与渠道费',money(o.fee+o.ads)],['发货与退换费用',money(balance.freight)],
   ['上期已结',money(o.adjustment?.original.amount||0)],['本期净额',money(due),'lime']],'ledger')+
    form('bill:'+id+':'+n,fee('模拟账单净额','amount',due)+actions(btn('billDiff:'+id+':'+n+':1','模拟少 1 元'),btn('billDiff:'+id+':'+n+':0','按计算额复核'))+
    '<div class="ofBillCheck"></div>','登记核对结果','bill'),orderLabel(c,o))
 })
 command('billDiff',([id,n,diff])=>{
  const {o,t}=lookup(id,n)
  set(formBox(),{amount:B.due(t,o)/100-Number(diff)})
 })
 watch('bill',(f,h)=>{
  const [,id,n]=h.dataset.submitOf.split(':'),{o,t}=lookup(id,n),a=f.amount('amount'),delta=a-B.due(t,o)
  one('.ofBillCheck',h).innerHTML=!Number.isFinite(a)?hint('请填写有效金额。',true):delta?hint('相差 '+money(delta)+'。登记后挂起，不会生成收付款。',true):
   hint(a===0?'本期净额为零，核对后结清。':(a>0?'生成待收款 ':'生成待付款 ')+money(Math.abs(a)))
 })
 submit('bill',(f,[id,n])=>post('bill',{id:+n,amount:f.amount('amount')},+id,'order:'+id+':'+n))
 Object.assign(U,{orderHref,pairId,lookup,mailFor,pending,confirmable,orderLabel,onSale,selling,liveChannels,stateTag,orderRow,selectOrder,refText,boxActions,checkpoint,proposal})
})()
