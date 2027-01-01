// A signed result is immutable. Follow-up uses the facts at sign-off,
// never the available budget or inventory of an unrelated later decision.
const RunRemedy=(()=>{
 const {money}=OrderBook
 const {ack,btn,submit,actions,input,pair}=PilotUI
 const titles=['返修复验','试销调整','供货复核']
 const teams=['版房与品质','渠道运营','采购与品质']
 const adjustments=[
  ['复核纸样与放码','复核缝制定位','复核配色与整理'],
  ['调整投放人群','更换主图再试','缩小投放范围'],
  ['提前锁产能','加做出货检验','改为分段交付']
 ]
 const reasons=[['复验范围不足','工艺措施需调整'],['投放计划需调整','需重新核对费用'],['交期措施需调整','补单质量需复查']]
 const int=(v,lo,hi)=>Number.isSafeInteger(v)&&v>=lo&&v<=hi
 const check=(ok,why='偏差记录与签收单不一致。')=>{if(!ok)throw Error(why)}
 function issue(t,s){
  if(!s.done||s.stopped)return null
  const k=t.choice,b=t.basis
  const count=field=>s.got.reduce((n,o)=>n+o[field],0)
  if(k===0&&s.reworked.size){
   const ids=[...s.reworked].join('、')
   return {min:s.reworked.size,total:t.val,detail:'试样 '+ids+' 返修过，复验须覆盖全部返修件。'}
  }
  if(k===1&&s.alert){
   const margin=b.price-b.cost-b.fee-b.ship-b.loss
   const left=Math.max(0,t.val*100-count('ad')),qty=Math.max(0,t.params.count-count('units'))
   return {margin,left,qty,detail:'原目标还差 '+qty+' 件，剩余预算 '+money(left)+'。只做调整试算，原订单费用保持不变。'}
  }
  if(k===2&&(s.rejected||s.day>b.days)){
   const delay=Math.max(0,s.day-b.days)
   return {min:s.rejected?t.val:0,total:t.val,delay,
    detail:'迟交 '+delay+' 天，退供 '+s.rejected+' 件。'+(s.rejected?'本次模拟要求复验全部合格件。':'按迟交天数预留交期。')}
  }
  return null
 }
 function evaluate(k,x,p){
  const {method,qty}=p
  check(int(method,0,2),'请选择处理办法。')
  const rows=[['改进措施',adjustments[k][method]]]
  if(k===1){
   check(int(qty,0,x.qty),'追加目标不能超过剩余 '+x.qty+' 件。')
   const cap=Math.floor(Math.min(qty*x.margin,x.left)/100)
   check(int(p.spend,0,cap),'本次最多可投 '+cap+' 元，须同时满足剩余预算和保本要求。')
   if(!qty)rows[0][1]='停止追加投放 · '+['复核人群','复核主图','收缩范围'][method]
   rows.push(['追加目标 / 预算',qty+' 件 / '+money(p.spend*100)],
    ['预计新增贡献',money(qty*x.margin-p.spend*100)])
  }else{
   check(int(qty,x.min,x.total),'请复验 '+(x.min===x.total?x.min:x.min+' 至 '+x.total)+' 件。')
   check(int(p.bad,0,qty),'不合格量不能超过复验量。')
   if(k===2){
    check(int(p.lead,x.delay,90),'交期预留需覆盖迟交的 '+x.delay+' 天，最多 90 天。')
    rows.push(['下次预留',p.lead+' 天'])
   }
   rows.push(['复验 / 不合格',qty+' 件 / '+p.bad+' 件'])
  }
  return {rows,retry:k!==1&&p.bad>0}
 }
 function replay(t,s){
  const log=t.remedy===undefined?[]:t.remedy
  const x=issue(t,s),k=t.choice
  check(Array.isArray(log)&&log.length<=500)
  if(!x){check(!log.length);return null}
  const v={title:titles[k],team:teams[k],phase:'work',line:[],x,rows:[],status:'待办理'}
  for(const e of log){
   check(e.confirm===true&&v.phase!=='closed')
   if(e.type==='submit'){
    check(v.phase==='work')
    const r=evaluate(k,x,e)
    if(v.returned){
     const same=JSON.stringify(v.rows)===JSON.stringify(r.rows)
     check(!same,'请根据退回原因更正处理方案后再提交。')
    }
    v.returned=false
    v.rows=r.rows;v.last=e
    v.phase=r.retry?'work':'review'
    v.status=r.retry?'仍有不合格，处理后重新复验':'待主管复核'
    v.line.push([titles[k]+' · '+(r.retry?'需返修':'送复核'),r.rows.map(([a,b])=>a+' '+b).join(' · ')])
   }else{
    check(v.phase==='review')
    if(e.type==='return'){
     check(int(e.reason,0,1))
     v.returned=true;v.phase='work';v.status='退回 · '+reasons[k][e.reason]
     v.line.push(['退回纠偏单',v.status])
    }else{
     check(e.type==='close')
     v.phase='closed';v.status='已复核'
     v.line.push(['纠偏复核',titles[k]+'已复核，原始签收记录保留。'])
    }
   }
  }
  return v
 }
 const options=(arr,idx=0)=>arr.map((name,i)=>`<option value="${i}" ${idx===i?'selected':''}>${name}</option>`).join('')
 function form(k,v){
  const {x,last:p,phase}=v
  const head=`<div class="rnException"><div class="odCap"><b>${v.title}</b><span>${v.status}</span></div>`
  if(phase!=='work'){
   const verify=phase==='review'?`<label>退回原因<select name="reason">${options(reasons[k])}</select></label>
     ${ack('已核对处理办法与原始偏差')+actions(submit('复核结案','fix-close')+btn('fix-return','退回调整'))}`:''
   return head+`<div class="odFigures">${v.rows.map(row=>pair(...row)).join('')}</div>${verify}</div>`
  }
  const fields=k===1?`${input('追加目标（件）','qty',p?.qty??x.qty)}${input('追加投放（元）','spend',p?.spend??Math.floor(Math.min(x.qty*x.margin,x.left)/100))}`:
   input('复验量（件）','qty',p?.qty??x.total)+input('不合格（件）','bad',0)
  return head+`<p>${x.detail}</p>
   <label>处理办法<select name="method">${options(adjustments[k],p?.method)}</select></label>
   <div class="odFields">${fields}</div>
   ${k===2?input('下次交期预留（天）','lead',p?.lead??x.delay):''}
   ${k===1?'<div class="rnRecalc" aria-live="polite"></div>'+btn('fix-zero','停止追加投放'):''}
   ${ack(k===1?'按原费用假设核算，无新增扣款':'已按实登记复验范围及结果')+actions(submit(k===1?'提交调整方案':'登记复验结果','fix-submit'))}
   </div>`
 }
 function params(k,n){
  return {method:n('method'),qty:n('qty'),...(k===1?{spend:n('spend')}:{bad:n('bad')}),...(k===2?{lead:n('lead')}:{})}
 }
 function preview(ui,x){
  const target=ui.root.querySelector('.rnRecalc')
  if(!target)return
  const draw=()=>{
   const inputs=params(1,ui.n)
   try{
    const r=evaluate(1,x,inputs)
    target.textContent=inputs.qty?r.rows.at(-1).join('　'):'停止追加投放 · 预算为零'
    target.classList.remove('rnAlert')
   }catch(e){target.textContent=e.message;target.classList.add('rnAlert')}
  }
  ui.form.addEventListener('input',draw)
  draw()
 }
 function record(t,cmd,ui){
  const type=cmd.slice(4)
  if(type==='return')return {type,reason:ui.n('reason'),confirm:true}
  check(ui.tick('confirm'),'请先核对本次办理内容。')
  return {type,confirm:true,...(type==='submit'?params(t.choice,ui.n):{})}
 }
 function handover(t,s,index){
  const v=s.fix
  if(v?.phase!=='closed')return ''
  const p=v.last
  const counted=key=>s.got.reduce((a,o)=>a+o[key],0)
  const evidence=t.choice===0?[s.reworked.size,p.qty]:t.choice===1?
   [counted('units'),counted('ad'),counted('gain'),p.qty,p.spend]:[s.day,s.rejected,p.qty,p.lead]
  const path=RunProof.route(OrderDesk.snapshot().prefix,index+1,t)
  return practiceLink([path,'fix',p.method,...evidence].join('/'),'带到本机复盘 ↗','仅带模拟交付参数、已核对的偏差及处理结果，进入练习库后复算')
 }
 return {form,preview,replay,record,handover}
})()
