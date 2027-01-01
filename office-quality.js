// A batch-level stop is a sales/shipping reservation, not a write-off.
// Warehouse rechecks must still match the actual bins at the time of release.
const OfficeQuality=(()=>{
 const P=OfficeProduct,B=SeasonBook,{must,text,vector}=P
 const signature={
  quarantine:[2,'source issue note'],verifyBin:[3,'at stock aside'],
  investigate:[9,'note'],inform:[5,'id note'],labTest:[2,'checked bad note'],
  correct:[9,'note'],clearLot:[1,'pass note']
 }
 const issues=['面料同缸色差','扣件松脱','走线异常','尺寸偏差','异物或污渍','其他质量异常']
 const current=c=>c?.holds?.at(-1)
 const active=c=>!!(c?.holds?.length&&!current(c).closed)
 const stopped=new Set(['lock','custBuy','amend','pick','ship','send','reship','exchange','count','close','placeCut','publish','list'])
 const free=(c,i)=>active(c)||c?.groupHold?B.zero():B.available(c.production,i)
 const available=c=>active(c)||c?.groupHold?B.zero():B.sellable(c.production)
 const guarded=(c,op)=>must(!active(c)||!stopped.has(op),'本批已暂停销售与发运，请先进入批次追溯完成放行。')
 const sources=(s,c)=>s.events.filter(v=>v.id===c.id&&v.op==='arrival'&&B.sum(v.d.arrived)>B.sum(v.d.bad))
 const targets=c=>c.production.orders.filter(o=>o.status!=='void'&&o.boxes.some(b=>b.state!=='held'))
 const released=c=>B.sum(c.production.stock.flat())+B.sum(c.production.hold.flat())
 const checked=(c,i)=>{
  const r=current(c).bins[i],t=c.production
  return !!r&&B.same(t.stock[i],r.stock)&&B.same(t.hold[i],r.aside)
 }
 const lastTest=c=>current(c).tests.at(-1)
 const fixed=c=>lastTest(c)?.bad&&lastTest(c)?.correction
 const passed=c=>!!lastTest(c)&&!lastTest(c).bad&&!lastTest(c).rejected
 const notice=(c,o)=>current(c).messages.find(m=>m.id===o.id)
 const uninformed=c=>targets(c).filter(o=>!notice(c,o))
 function checks(c){
  if(!active(c))return []
  const h=current(c),work=[]
  if(!h.investigation)work.push([1,9,'核对供货来源'])
  if(B.depots.some((_,i)=>!checked(c,i)))work.push([2,3,'复点两仓实物'])
  if(uninformed(c).length)work.push([3,5,'联系已发货顾客'])
  if(lastTest(c)?.bad&&!fixed(c))work.push([4,9,'提交质量纠正单'])
  else if(!passed(c))work.push([5,2,lastTest(c)?'重新抽检':'抽样检查'])
  return work
 }
 function apply(s,e,c){
  const {seq,op,d}=e,t=c.production,h=current(c),opener=op==='quarantine'
  must(t&&!t.closed&&!t.count,'请先入库或结转后再办理。')
  const reason=()=>must(text(d.note,130,3),'请填写 3 至 130 字的模拟处理说明。')
  if(opener){
   must(!active(c)&&B.int(d.issue,0,issues.length-1),'该批已暂停或异常类型不正确。')
   must(d.source===0||sources(s,c).some(r=>r.seq===d.source),'请核对到料凭证。')
   reason()
   const ref='QC-'+P.pad(c.id,3)+'-'+P.pad(c.holds.length+1)
   const external=targets(c).map(o=>o.id),stocks=structuredClone(t.stock)
   c.holds.push({...d,seq,ref,external,stocks,messages:[],bins:[null,null],tests:[],approvals:[],closed:false})
   return ['全批暂停销售与发运',ref+'　'+issues[d.issue]+' · '+external.length+' 笔已发订单']
  }
  must(active(c),'没有待处理的质量单。')
  if(op==='verifyBin'){
   const i=d.at
   must(B.int(i,0,1)&&vector(d.stock)&&vector(d.aside),'请逐码复点。')
   must(!checked(c,i),'此仓已复点，库位数据未变化。')
   must(B.same(t.stock[i],d.stock)&&B.same(t.hold[i],d.aside),'实点数量不一致。请按现场实物核对正常区和隔离区。')
   h.bins[i]={seq,...d}
   return ['核实'+B.depots[i],h.ref+'　正常区 '+B.sum(d.stock)+' 件 · 隔离 '+B.sum(d.aside)+' 件']
  }
  reason()
  if(op==='investigate'){
   must(!h.investigation,'本次供货来源已核对。')
   h.investigation={seq,...d}
   return ['来源核对',h.ref+' · '+d.note]
  }
  if(op==='inform'){
   const o=targets(c).find(v=>v.id===d.id)
   must(o&&!notice(c,o),'订单未发货或已联系。')
   h.messages.push({seq,...d})
   s.notes.push({card:c.id,seq,by:5,to:11,order:o.id,note:d.note,target:h.seq,seen:false})
   return ['质量回访　'+o.ref,h.ref+' · '+d.note]
  }
  if(op==='labTest'){
   const prev=lastTest(c)
   must(!prev||prev.rejected||fixed(c),'已有抽检结果。若不合格请先纠正。')
   must(B.int(d.checked,1,P.qty(c))&&B.int(d.bad,0,d.checked),'请核对检查件数和异常件数。')
   h.tests.push({seq,...d})
   return [d.bad?'抽检不通过':'抽检合格',h.ref+' · '+d.bad+' / '+d.checked+' 件异常 · '+d.note]
  }
  if(op==='correct'){
   const r=lastTest(c)
   must(r?.bad&&!r.correction,'请先登记异常抽检结果。')
   r.correction={seq,...d}
   return ['供应商纠正',h.ref+' · '+d.note]
  }
  must(op==='clearLot'&&typeof d.pass==='boolean','无效的审批。')
  const q=checks(c)
  must(!q.length,'尚需完成 '+q.map(v=>v[2]).join('、'))
  h.approvals.push({seq,...d})
  if(d.pass)h.closed=true
  else lastTest(c).rejected=seq
  return [d.pass?'批次恢复销售与发运':'主管退回复检',h.ref+' · '+d.note]
 }
 return {signature,current,active,free,available,guarded,issues,sources,targets,released,notice,uninformed,checks,lastTest,fixed,checked,passed,apply}
})()
