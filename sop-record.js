// A read-only preview follows the SOP clock. Only a click can resolve an
// exception, confirm an approval, or hand a record to the next role.
const SopRecord=(()=>{
 const panel=$('#sRecord')
 const shipment=[
  {name:'待发货',id:'SO-036',line:'取消订单',status:'仓库未出库',proof:'撤销拣货',gate:'仓库已撤单',missing:'等待仓库回执',close:'取消原因',next:'同步可售库存',route:'stock'},
  {name:'运输中',id:'SO-041',line:'改收件地址',status:'已交承运商',proof:'查询拦截',gate:'承运商已拦截',missing:'拦截结果未知',close:'改派原因',next:'回看顾客咨询',route:'qaAddress'},
  {name:'已签收',id:'SO-063',line:'S 码袖口偏紧',status:'签收后第 3 天',proof:'核对退件',gate:'验收记录齐全',missing:'缺少验收记录',close:'03 批 · 二线',next:'追溯批次',route:'trace'}
 ]
 const order={at:2,issue:false}
 const price=priceGate
 const prompt=(label,action)=>`<button class="sopFlag" data-resolve="${action}">${label}</button>`
 const link=(route,label)=>`<button class="studioLink" data-demo="${route}">${label} ↗</button>`
 const list=(lines,active)=>`<div class="recordList">${lines.map(([label,value,warning],i)=>`<div class="${i===active?'recordNow':''} ${warning?'recordIssue':''}"><span>${label}</span><b>${value}</b></div>`).join('')}</div>`
 function resetReturn(){
  checks[2].fill(false);order.issue=false
  batch.feedback=false
 }
 function switchOrder(i){
  if(i===order.at)return
  resetReturn()
  order.at=i
  if(proc===2)step=0
  renderStep();renderMap()
 }
 function afterSale(){
  const item=shipment[order.at]
  const refund=order.at===2?RefundLab.data:null
  const hold=refund?!refund.received:order.issue
  const pending=refund?.phase===1,booked=refund?.phase===2
  const done=checks[2][3]
  const severity=(hold||pending)&&step>=2
  const labels=['核实订单','查询条款',order.at===1?'复核改派':'授权复核',order.at===2?'反馈企划':'结果回查']
  const notes=[
   '仅关联本次咨询的订单行、款号和履约状态。',
   ['撤单前先发起停拣，仓库未确认时暂缓处理。','先向承运商申请拦截，收到结果再确认能否改派。','按下单日匹配示例条款。核对退件状态，退款需主管审批。'][order.at],
   hold?item.missing+'，先查原工单，暂不承诺结果。':['仓库已确认取消拣货，交主管核准退款申请。','承运商确认拦截后，由授权人员确认改派。','退件已验收。核对订单和入库记录，由主管确认退款申请。'][order.at],
   ['核对退款申请回执和库存状态，未确认前不重复提交。','按原单核对改派回执，记录咨询原因。','复核原工单回执，把袖口问题交商品团队按批次追溯。'][order.at]
  ]
  if(refund&&!booked&&!pending){
   labels[2]='退款复核'
   if(!hold)notes[2]='退件已验收。按实付扣除已退金额，模拟送审后回查退款原单。'
   notes[3]='退款尚未确认。先完成金额复核与原单回查，再交接袖口反馈。'
  }
  if(pending||booked){
   labels[2]='退款复核'
   notes[2]=pending?'原单 RF-063-01 尚无回执。先查询本次退款结果，避免重复提交。':'原单 RF-063-01 已入账。核对本次退款与批次反馈。'
   if(pending)notes[3]='先查退款回执，再向商品团队反馈袖口问题。'
  }
  $('#sTitle').textContent=labels[step]
  $('#sNote').textContent=notes[step]
  $('#sOutput strong').textContent=['关联订单的工单','适用条款 · 示例 V3','工单审核意见',order.at===2?'尺码复核建议':'履约回查记录'][step]
  $$('#steps button').forEach((button,i)=>button.textContent=(checks[2][i]?'✓ ':'0'+(i+1)+' ')+labels[i])
  if(step===2&&refund&&!booked&&!hold&&checks[2][1])$('#handoff').textContent='复核退款金额 →'
  if(step===2&&hold&&!checks[2][2]&&checks[2][1])$('#handoff').textContent='先回查原工单 →'
  if(pending&&step>=2&&!checks[2][2]&&checks[2][1])$('#handoff').textContent='回查退款原单 →'
  const receipt=pending?'退款待回查':booked?'已退 '+currency(refund.approved/100):done?'已记录 · '+item.close:checks[2][2]?'原单待核对':'待复核'
  const action=refund&&(pending||step===2||booked&&step<2)?link('settle',pending?'回查退款原单':booked?'查看退款回执':'复核退款金额'):step===3?link(item.route,item.next):checks[2][2]?link('scene26','部门分工'):prompt(hold?item.proof+' · 模拟补齐 ↻':'模拟'+item.missing, 'evidence')
  return {
   id:item.id,caption:'售后工单',label:item.line,
   nav:`<div class="stChoices" role="group" aria-label="履约状态">${shipment.map((r,i)=>`<button data-shipment="${i}" aria-pressed="${order.at===i}">${r.name}</button>`).join('')}</div>`,
   rows:[['履约',item.status],['条款','下单日 · V3'],[order.at===1?'物流':'凭据',hold?item.missing:item.gate,hold],['回查',receipt,pending]],
   alert:severity,action
  }
 }
 function prices(){
  const review=priceReview()
  const invalid=review.gap<0,stale=price.discrepancy
  const receipt=checks[1][3]?'已核对':price.timeout?'待回查':checks[1][2]?'模拟配置已返回':'尚未提交'
  const needPrice=invalid&&step===0,needApproval=step===1&&!review.approved
  let action=link(10,'调整价格')
  if(step===2&&batch.discountOK&&!checks[1][2])action=prompt(stale?'对照审批版本 ↻':'模拟版本不符','version')
  if(price.timeout||step===3&&checks[1][2]&&!checks[1][3])action=prompt(price.timeout?'查询原单回执 ↻':'模拟回执超时','timeout')
  if(checks[1][3])action=link('profit','查看单件贡献')
  if(step===checks[1].indexOf(false)){
   if(needPrice)$('#handoff').textContent='调整优惠 →'
   if(needApproval)$('#handoff').textContent='送交审批 →'
   if(step===2&&stale)$('#handoff').textContent='重新核对版本 →'
   if(step===3&&price.timeout)$('#handoff').textContent='按原单回查 →'
  }
  if(price.timeout)$('#handoff').textContent='按原单回查 →'
  $('#sNote').textContent=price.timeout?'上次提交 '+currency(price.pending)+'，回执未确认。先查原单，再处理当前试算。':[
   '标价 '+currency(values[0])+'，叠加优惠 '+currency(values[1])+'。'+(invalid?'需先调整至审批底价以上或与底价持平。':'到手价已达到本次活动底价。'),
   review.approved?'本款审批已通过。价格、排程或主图发生变化，需要重新核准。':'样衣、排期和主图就绪后，由授权人确认价格。',
   stale?'当前价格版本与审批单不符，停止提交。请先核对原单。':'提交前逐项核对款号、活动范围、审批与价格版本。',
   '按原单核对模拟回执和配置金额，未写入店铺。'
  ][step]
  return {
   id:'PR-YW-01',caption:'活动试算',label:currency(charge()),sub:review.summary,
   nav:`<div class="priceScale" style="--floor:${Math.min(100,values[2]/Math.max(...values,1)*100)}%;--net:${charge()/Math.max(...values,1)*100}%"><i></i><b></b></div>`,
   rows:[['审批底价',currency(values[2]),invalid],['价格审批',batch.discountOK?'已确认':invalid?'待调价':'待审批'],['配置版本',stale?'版本不符':batch.discountOK?'一致':'待审批后校验',stale],['平台回执',price.timeout?currency(price.pending)+' 待回查':receipt,price.timeout]],
   alert:invalid||!!review.exception,action
  }
 }
 function product(){
  const copyOK=Studio.draft.approved===Studio.copyText()
  const rows=step===3?[
   ['样衣核对',checks[0][2]?'已核对':'待确认'],['主图交付',batch.photo?'已选主图':'待制作'],['活动价',priceReview().summary,priceReview().gap<0],['发布',batch.listed?'模拟上架完成':'待审批']
  ]:[
   ['款号','YW-01'],['规格表','S — XL · V3'],['工艺单','立领 · 三副盘扣'],['成分报告',Studio.draft.verified?'已核对':'有待核字段',!Studio.draft.verified]
  ]
  const title=step===3?'上架复核':'样衣档案'
  return {
   id:'YW-01　/　V3',caption:title,label:'云纹外套',
   nav:`<div class="sampleStrip"><i class="crop tile2"></i><i class="crop tile0"></i><i class="crop tile1"></i></div>`,
   rows,alert:false,action:step===3?link(copyOK?3:'inspectCopy',copyOK?'查看送审草稿':'核对文案'):link(7,'定位工艺与成分')
  }
 }
 // Explain the actual record on screen, including failed checks and outstanding receipts.
 function details(role,desc,out){
  const safe=Studio.safe
  let ref='YW-01　/　V3',note=procedures[proc][5],to=step<2?[7,'查工艺单']:[6,'核对主图']
  if(!proc&&step===2){
   desc=detailsText[part]
   note=features.map((f,i)=>f+(selectedParts.has(i)?'已核对':'待核对')).join('，')+'。对照封样检查三副盘扣、领口和云纹走向。'
  }else if(!proc&&step===3)to=['inspectCopy','复核发布文案']
  if(proc===1){
   ref='PR-YW-01　/　活动改价'
   to=price.timeout||price.discrepancy?null:[10,'打开价格复核']
  }
  if(proc===2){
   const item=shipment[order.at]
   ref=item.id+'　/　'+item.name+'　·　'+item.line
   desc=['仅查询当前订单行，核对顾客授权、履约节点及款色码。','按下单时间调出示例条款 V3，记录依据和例外。',[
    '核对仓库停拣和取消出库记录。未经确认，不恢复库存。','先查承运商拦截结果，再由授权人员核实改派范围。','将退件与订单行逐件匹配，核对实付、已退及本次申请。'
   ][order.at],['回查订单取消记录、退款回执和库存变动。','向承运商核对改派结果，并记录顾客通知状态。','按批次归档袖口问题，回查退款结果并交给版房复核。'][order.at]][step]
   note=order.at===2&&RefundLab.data.phase===2?'RF-063-01 已入账，本次退款 '+currency(RefundLab.data.approved/100)+'。':item.status+'　·　'+((order.at===2?!RefundLab.data.received:order.issue)?item.missing:item.gate)
   to=order.at===2&&step!==3?['settle','核对退款原单']:step===3?[item.route,item.next]:order.at===1?['qaAddress','查看改址咨询']:['scene26','查看履约分工']
  }
  const title=$('#sTitle').textContent
  const output=$('#sOutput').hidden?out:$('#sOutput strong').textContent
  const current=proc?$('#sNote').textContent:''
  popup(`<div class="eyebrow">${safe(ref)}</div><h2>${safe(title)}</h2>
   <p>${safe(role)}　·　${safe(desc)}</p>
   <p>交付物　${safe(output)}</p>
   <p>${safe(note)}</p>${current?'<p class="sActiveNote">'+safe(current)+'</p>':''}
   ${to?'<button class="cta" data-sop-link data-demo="'+to[0]+'">'+to[1]+' ↗</button>':'<button class="cta" id="backToReceipt">返回核对原单 →</button>'}<button class="wsSopLink" data-ws-from="sop" data-ws-open="">本步实操 ↗</button>`)
  if(!to)$('#backToReceipt').onclick=()=>dialog.close()
 }
 function refresh(){
  if(!window.opsReady)return
  const sample=!proc&&step===2
  panel.hidden=sample
  if(sample)return
  const r=[product,prices,afterSale][proc]()
  panel.classList.toggle('warning',!!r.alert)
  panel.dataset.kind=['product','price','after'][proc]
  panel.innerHTML=`<div class="recordHeader"><span>${r.caption}</span><span>${r.id}</span></div>
   <div class="recordValue"><strong>${r.label}</strong>${r.sub?'<span>'+r.sub+'</span>':''}</div>
   ${r.nav}${list(r.rows,step)}
   <div class="recordEnd">${r.action}${proc===2?'<button data-order-open="ticket">'+(batch.listed?'本轮跟单':'订单履约')+' ↗</button>':'<small>模拟</small>'}</div>`
 }
 function resolve(issue){
  if(issue==='evidence'){
   if(order.at===2)RefundLab.data.received=!RefundLab.data.received
   else order.issue=!order.issue
  }
  if(issue==='version')price.discrepancy=!price.discrepancy
  if(issue==='timeout'){
   if(price.timeout){
    price.pending=null
    step=checks[1][2]?3:0
   }else price.pending=charge()
  }
  if(issue==='version'||issue==='timeout'){
   if(priceReview().exception&&batch.listed){
    batch.listed=false;batch.listing='';checks[0][3]=false;resetReturn()
   }
   renderMap()
  }
  renderStep()
 }
 panel.addEventListener('click',e=>{
  const b=e.target.closest('button')
  if(!b)return
  if(b.hasAttribute('data-shipment'))switchOrder(+b.dataset.shipment)
  if(b.dataset.resolve)resolve(b.dataset.resolve)
 })
 function beforeHandoff(){
  if(proc===1&&price.timeout){resolve('timeout');return true}
  if(step!==checks[proc].indexOf(false))return false
  if(proc===1){
   if(priceReview().gap<0){priceView();return true}
   if(step>0&&!batch.discountOK){approve();return true}
   if(step===2&&price.discrepancy){resolve('version');return true}
  }
  if(proc===2&&step>=2){
   if(order.at===2){
    if(RefundLab.data.phase!==2){RefundLab.open();return true}
   }else if(order.issue){resolve('evidence');return true}
  }
  return false
 }
 function resetPrice(){
  price.discrepancy=false
  checks[1].fill(false)
 }
 // The signed shipment and refund desk refer to the same order line.
 function syncRefund(){
  if(order.at!==2)return
  if(RefundLab.data.phase!==2&&checks[2][2]){
   checks[2][2]=checks[2][3]=batch.feedback=false
   if(proc===2)step=2
   renderMap()
  }
  if(proc===2)renderStep()
 }
 document.addEventListener('screenchange',()=>{if(Journey.current().id==='sop')refresh()})
 document.addEventListener('batchchange',refresh)
 refresh()
 return {refresh,details,syncRefund,switchOrder,beforeHandoff,resetReturn,resetPrice,order,price}
})()
