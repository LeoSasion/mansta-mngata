// A historical order is independent of the current campaign quote.
// Amounts are kept in fen. A pending receipt locks both inputs and submit.
const RefundLab=(()=>{
 const paid=39900,prior=3000,limit=paid-prior
 const data={amount:'399',received:true,phase:0,approved:0}
 function amount(){
  const raw=data.amount.trim()
  return /^\d+(\.\d{1,2})?$/.test(raw)?Math.round(Number(raw)*100):0
 }
 function open(){
  popup(`<div class="exerciseDesk refundLab">
   <div class="labHeading"><div><span>退款核算　/　历史订单 · 模拟数据</span><h2>同一笔钱，只退一次。</h2></div></div>
   <div class="refundPath">${['核实订单','退件验收','金额复核','原单回查'].map((title,k)=>`<span><i>0${k+1}</i>${title}</span>`).join('')}</div>
   <div class="refundPreview">
    <div class="orderStrip">
     <div class="orderFace"><i class="portrait"></i><div><strong>云纹外套 · S</strong><span>YW-01　/　03 批　/　1 件</span></div></div>
     <div><span>订单行</span><b>SO-063 · 01</b></div><div><span>实付</span><b>¥399</b></div>
     <div><span>此前已退</span><b>− ¥30</b></div><div class="refundBooked" hidden><span>本次已退</span><b></b></div>
     <div class="refLimit"><span>剩余可退</span><strong></strong></div>
    </div>
    <div class="refundForm">
     <div class="stChoices" aria-label="退件状态" role="group"><button>未验收</button><button>已验收</button></div>
     <label>申请退款金额（元）<input id="refundAmount" type="number" inputmode="decimal" step=".01" min=".01" max="399" required></label>
     <div class="refundOutcome" role="status"><b></b><p></p></div>
     <button id="refundNext" class="cta"></button>
    </div>
   </div>
   <div class="pilotFoot"><span>历史订单按实付核算，当前活动调价不影响该笔记录。</span><button class="studioLink" data-demo="refundReceived">查退换工单 ↗</button></div>
  </div>`)
  dialog.scrollTop=0
  const input=$('#refundAmount')
  input.value=data.amount
  input.oninput=()=>{data.amount=input.value;render()}
  $$('.refundForm .stChoices button').forEach((b,k)=>b.onclick=()=>{data.received=!!k;render();SopRecord.syncRefund()})
  $('#refundNext').onclick=()=>{
   if(data.phase===2){Object.assign(data,{amount:'399',received:true,phase:0,approved:0});input.value=data.amount}
   else if(data.phase===1)data.phase=2
   else if(!data.received)data.received=true
   else if(!amount()||amount()>limit){input.value=data.amount=String(limit/100)}
   else {data.approved=amount();data.phase=1}
   render();SopRecord.syncRefund()
  }
  render()
 }
 function render(){
  const requested=amount(),over=requested>limit
  const {phase,received,approved}=data
  const remaining=limit-(phase===2?approved:0)
  const [title,note,label,at]=phase===2?
   ['回查成功 · 已入账','原单 RF-063-01 已退 '+currency(approved/100)+'。该笔申请已关闭。','重新演练 ↻',4]:
   phase===1?['等待回执 · 禁止重提','RF-063-01 已提交，模拟平台响应超时。沿原单查询结果。','按原单号回查 →',3]:
   !received?['缺少退件凭据','原订单已签收，先核对本件退货包裹的验收记录。','模拟验收入库 →',1]:
   !requested?['请填写有效金额','输入正数，最多保留两位小数。','填入可退金额',2]:
   over?['超出可退金额 '+currency((requested-limit)/100),'订单已退过部分款项，不能再次按全款提交。','调整为 '+currency(limit/100)+' →',2]:
   ['等待授权人复核','本次 '+currency(requested/100)+'，执行后还可退 '+currency((limit-requested)/100)+'。','模拟批准退款 →',2]
  $$('.refundPath span').forEach((el,i)=>{
   el.classList.toggle('done',i<at)
   el.classList.toggle('live',i===at)
   el.firstElementChild.textContent=i<at?'✓':'0'+(i+1)
  })
  $$('.refundForm .stChoices button').forEach((b,i)=>{
   b.setAttribute('aria-pressed',!!i===received);b.disabled=!!phase
  })
  $('#refundAmount').disabled=!!phase
  $('.refLimit strong').textContent=currency(remaining/100)
  $('.refundBooked').hidden=phase!==2
  $('.refundBooked b').textContent='− '+currency(approved/100)
  $('.refundOutcome').classList.toggle('miss',phase===1||(!phase&&(!received||over||!requested)))
  $('.refundOutcome b').textContent=title
  $('.refundOutcome p').textContent=note
  $('#refundNext').textContent=label
 }
 return {open,data}
})()
