// Optional factory-side drill. Quantity vectors are centimetres or pieces.
// Open delivery notices reserve the outstanding amount, never the warehouse.
const OfficePartner=(()=>{
 const P=OfficeProduct,B=SeasonBook,{must}=P
 const signature={
  issuePO:[9,'note'],promisePO:[12,'eta note'],decidePO:[10,'pass note'],
  advisePO:[12,'qty eta'],withdrawPO:[12,'no note'],answerPO:[12,'no accept note'],settlePO:[9,'no eta note']
 }
 const ops=Object.keys(signature).concat('arrival')
 const names={sent:'等工厂回复',review:'等计划核期',agreed:'已确认供货',complete:'齐套交付'}
 const states={road:'已发待收',cancelled:'已撤回',question:'差异待答复',answered:'待采购核准',replaced:'已定补料',done:'本单已核平'}
 const traveling=c=>c.po?.docs.filter(v=>v.state==='road')||[]
 const disputed=c=>c.po?.docs.filter(v=>['question','answered'].includes(v.state))||[]
 const reserved=c=>traveling(c).reduce((v,a)=>B.combine(v,a.qty),B.zero())
 const remaining=c=>B.combine(P.short(c),reserved(c),-1)
 const items=(c,qty)=>qty.map((n,i)=>n?c.purchase.rows[i].name+' '+P.qtyLabel(n,i):'').filter(Boolean).join(' · ')||'—'
 const current=c=>c.po?.terms.at(-1)
 const delay=(c,day)=>{
  c.expected=day
  if(c.plan&&c.plan.slots[0].day<day){c.po.suspended=c.plan;c.plan=null;return true}
  return false
 }
 const inbound=(c,roll)=>traveling(c).find(v=>v.roll===roll)
 const receipt=(c,d)=>{
  if(!c.po)return
  const doc=inbound(c,d.roll)
  must(c.po.state==='agreed'&&doc,'此批已启用工厂协同。请按有效发货通知号验收。')
  must(P.vector(d.arrived)&&d.arrived.every((n,i)=>n<=doc.qty[i]),'实到不得超过本张通知的发货量。')
 }
 const received=(c,e)=>{
  if(!c.po)return
  const {roll,arrived,bad}=e.d,doc=inbound(c,roll)
  const gap=B.combine(doc.qty,arrived,-1),short=B.combine(gap,bad)
  Object.assign(doc,{received:e.seq,arrived,bad,gap,short,state:B.sum(short)?'question':'done'})
  if(P.isReady(c)){
   must(!disputed(c).length&&!traveling(c).length,'本批仍有未清发货或差异。')
   c.po.state='complete'
  }
 }
 function check(s,c,e){
  if(e.op==='arrival'){
   if(c.po)receipt(c,e.d)
   else must(!s.cards.some(r=>r.po?.docs.some(doc=>doc.roll===e.d.roll)),'到料单号已被其他批次或已撤回通知占用。')
  }
 }
 function apply(s,e,c){
  const {d,op,seq,day}=e,pos=c.po
  must(c.stage==='buy','已签发委托且尚未齐套的批次可办理。')
  const note=()=>must(P.text(d.note,100,2),'请写 2 至 100 字的协同信息。')
  const eta=()=>must(B.int(d.eta,s.day,s.day+90),'到料日须为 D'+s.day+' 至 D'+(s.day+90)+'。')
  if(op==='issuePO'){
   must(!pos,'本批已经发出委托。')
   note()
   c.po={ref:'PO-'+P.pad(c.id,3)+'-'+P.pad(seq,4),day,seq,state:'sent',original:c.expected,note:d.note,terms:[],docs:[]}
   return ['发出剩余委托',c.po.ref+' · '+c.purchase.vendor.name+' · '+items(c,P.short(c))]
  }
  must(pos,'请先发出协同委托。')
  if(op==='promisePO'){
   must(pos.state==='sent','请等待上次交期核准。');note();eta()
   pos.terms.push({...d,seq,day});pos.state='review'
   return ['工厂承诺交期',pos.ref+' · D'+d.eta+' · '+d.note]
  }
  if(op==='decidePO'){
   must(pos.state==='review'&&typeof d.pass==='boolean','暂无待核交期。');note()
   const term=current(c)
   must(!d.pass||term.eta>=s.day,'原承诺已过期，请退回工厂重新确认。')
   const invalid=d.pass&&delay(c,term.eta)
   Object.assign(term,{review:seq,decision:d.note,pass:d.pass})
   pos.state=d.pass?'agreed':'sent'
   return [d.pass?'接受工厂交期':'要求重新承诺',pos.ref+(invalid?' · 原排程已释放 · 需重排':'')+' · '+d.note]
  }
  must(pos.state==='agreed','交期尚未确认。')
  if(op==='advisePO'){
   eta()
   must(!disputed(c).length,'先核对未清的到料差异。')
   const free=remaining(c)
   must(P.vector(d.qty)&&B.sum(d.qty)>0&&d.qty.every((n,i)=>n<=free[i]),'通知量不可超过扣除在途后的待发余量。')
   must(d.eta<=Math.max(c.expected,s.day+7),'发货预计日超出协商时限。')
   const n=pos.docs.length+1,roll='RL-AS'+P.pad(c.id,3)+P.pad(seq,4)
   must(!s.cards.some(r=>r.rolls.includes(roll)),'单号已登记，请核对原始到料记录。')
   pos.docs.push({...d,n,roll,state:'road',day,seq})
   return ['工厂发货通知',roll+' · '+items(c,d.qty)]
  }
  const doc=pos.docs[d.no-1]
  must(B.int(d.no,1,pos.docs.length)&&doc,'找不到发货通知。')
  note()
  if(op==='withdrawPO'){
   must(doc.state==='road','仅未验收的通知可撤回。')
   Object.assign(doc,{state:'cancelled',cancelled:seq,reason:d.note})
   return ['撤回发货通知',doc.roll+' · '+d.note]
  }
  if(op==='answerPO'){
   must(doc.state==='question'&&typeof d.accept==='boolean','没有等待回复的差异。')
   Object.assign(doc,{state:'answered',reply:seq,agreed:d.accept,explanation:d.note})
   return [d.accept?'工厂同意补料':'工厂提出异议',doc.roll+' · '+d.note]
  }
  must(doc.state==='answered','请等待工厂答复。');eta()
  const invalid=delay(c,d.eta)
  Object.assign(doc,{state:'replaced',resolve:seq,decision:d.note,replacement:d.eta})
  return ['确认等量补料',doc.roll+' · D'+d.eta+(invalid?' · 原排程已释放':'')+' · '+d.note]
 }
 function task(c){
  if(!c?.po||c.stage!=='buy')return
  if(c.po.state==='sent')return [12,'确认委托与交期',c.po.ref,false]
  if(c.po.state==='review')return [10,'复核工厂承诺','D'+current(c).eta,current(c).eta>c.expected]
  const open=disputed(c)[0]
  if(open)return [open.state==='question'?12:9,open.state==='question'?'答复到料差异':'确认补料日期',items(c,open.short),true]
  const way=traveling(c)[0]
  if(way)return [9,'验收在途来料',way.roll,false]
  return [12,'发出剩余物料',items(c,remaining(c)),false]
 }
 return {signature,ops,names,states,traveling,disputed,remaining,reserved,items,current,inbound,check,received,apply,task}
})()
