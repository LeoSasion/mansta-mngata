// A signal is evidence of a customer experience, not proof of its cause.
// Use a receipt from the appropriate workplace before managerial review.
const OfficeResolution=(()=>{
 const P=OfficeProduct,B=SeasonBook,V=OfficeVoice,Q=OfficeQuality,L=OfficeLines,{must}=P
 const signature={
  raiseIssue:[5,'id source kind due note'],caseResult:[-1,'issue proof note'],
  caseReview:[1,'issue pass note'],caseChange:[1,'issue kind due note']
 }
 const kinds=[
  ['批次排查',2,'追溯与抽检','核实来源、仓库、回访和抽检，取得本批主管放行凭证。'],
  ['规格改版',0,'版房与回验','以评价尺码为依据，完成改版、封样及原尺码实测回验。'],
  ['客服跟进',5,'联系与回复','对这笔订单留下客服回复，或取得评价回复审核通过的凭证。'],
  ['商品页修订',4,'资料与上架','按原渠道更新商品页，复核上架并取得成功回执。']
 ]
 const issues=c=>c.issues||[]
 const find=(c,seq)=>issues(c).find(v=>v.seq===seq)
 const ref=x=>'CA-'+P.pad(x.seq,4)
 const target=(c,x)=>'cause:'+c.id+':'+x.order+':'+x.seq
 function source(s,c,o){
  const active=OfficeBook.hasCase(c,o.id),voice=V.get(c,o.id)
  const events=[]
  const add=(seq,sku,type,note,kind)=>events.push({seq,sku,type,note,kind,when:s.events[seq-1].day})
  if(active)add(active.seq,active.sku,'申请待受理',B.reasons[active.reason],active.reason===1||active.reason===2?0:2)
  if(o.claim){
   const entry=s.events.findLast(v=>v.id===c.id&&['exchange','claim'].includes(v.op)&&v.d.id===o.id)
   if(entry)add(entry.seq,o.claim.sku,o.claim.exchange?'换码在办':'退款在办',o.claim.exchange?'换至 '+OrderBook.sizes[o.claim.to]:B.reasons[o.claim.reason],o.claim.reason===1||o.claim.reason===2?0:2)
  }
  for(const v of o.returns)add(c.trace[v.seq-1],v.sku,'退款确认',B.reasons[v.reason],v.reason===1||v.reason===2?0:2)
  for(const v of o.exchanges)if(o.claim?.ref!==v.ref)add(c.trace[v.seq-1],v.sku,'换码补发','换至 '+OrderBook.sizes[v.to],2)
  if(voice)add(voice.seq,voice.sku,voice.stars+' 星评价',V.topics[voice.topic][0],voice.topic<6?1:voice.topic===6?0:voice.topic===7?3:2)
  return events.sort((a,b)=>b.seq-a.seq)
 }
 function action(c,id,k){
  return ['trace:'+c.id,'voice:'+c.id+':'+id,'order:'+c.id+':'+id,'content:'+c.id][k]
 }
 function evidence(s,c,x){
  const o=c.production.orders[x.order-1],v=V.get(c,x.order)
  let seq=0
  if(x.kind===0){
   const h=Q.current(c)
   if(h?.closed&&h.external.includes(o.id)&&h.tests.some(t=>t.seq>x.source))seq=h.approvals.at(-1).seq
  }else if(x.kind===1){
   if(v?.sku===x.sku&&v.fix?.stage==='verified')seq=v.fix.checked
  }else if(x.kind===2){
   const msg=s.notes.findLast(n=>n.card===c.id&&n.order===o.id&&n.by===5&&n.to===11)
   seq=Math.max(msg?.seq||0,v?.status==='visible'?v.responses.at(-1).approval:0)
  }else{
   const l=c.listings[o.store]
   if(l?.pushed&&l.art>x.source&&l.art!==c.refs[o.id-1].link.art)seq=c.mail[l.mail-1].attempts.at(-1).seq
  }
  return seq>x.source?seq:0
 }
 const latest=x=>x.reports.at(-1)
 const status=(s,c,x)=>{
  if(x.closed)return '已验证'
  const note=latest(x)
  if(!note)return '待处理'
  if(note.reply)return '已退回'
  return evidence(s,c,x)===note.proof?'待验收':'依据有变'
 }
 function available(c,o,sku,k){
  const v=V.get(c,o.id)
  if(k===1)return v?.sku===sku&&v.fix?.stage!=='noted'
  return k===2||(!c.production.closed&&!c.production.count)
 }
 function apply(s,e,c){
  const {op,d,seq}=e
  must(P.text(d.note,120,2),'请填写 2 至 120 字的处置依据。')
  const valid=(o,sku)=>{
   must(B.int(d.kind,0,3)&&available(c,o,sku,d.kind),'请检查处置路径，规格改版需有相同尺码的可改进评价。')
   must(B.int(d.due,s.day,s.day+60),'处理期限应在今天起 60 天内。')
  }
  if(op==='raiseIssue'){
   const o=c.production?.orders[d.id-1]
   must(B.int(d.id,1,c.refs?.length||0)&&o&&L.signed(o),'请从已签收订单开始排查。')
   const signal=source(s,c,o).find(v=>v.seq===d.source)
   must(signal,'未找到该订单当前的售后或评价依据。')
   valid(o,signal.sku)
   must(!issues(c).some(x=>x.order===o.id&&x.kind===d.kind&&(!x.closed||x.source===d.source)),'已有同一订单的同类改进单，请先查看原记录。')
   const x={...d,seq,order:o.id,sku:signal.sku,signal,reports:[],changes:[]}
   ;(c.issues??=[]).push(x)
   return ['售后改进　'+ref(x),o.ref+' · '+signal.note+' · '+kinds[d.kind][0]+' · '+d.note]
  }
  const x=find(c,d.issue)
  must(x&&!x.closed,'此改进单已结束或不存在。')
  const stage=status(s,c,x),proof=evidence(s,c,x)
  if(op==='caseChange'){
   valid(c.production.orders[x.order-1],x.sku)
   must(x.kind!==d.kind||x.due!==d.due,'处置路径或期限应有变化。')
   must(!issues(c).some(a=>a!==x&&a.order===x.order&&a.kind===d.kind&&(!a.closed||a.source===x.source)),'已经有这类改进单。')
   const r=latest(x)
   if(r&&!r.reply)r.reply=seq
   x.changes.push({kind:x.kind,due:x.due,seq})
   x.kind=d.kind;x.due=d.due
   return ['调整改进单　'+ref(x),kinds[d.kind][0]+' · D'+d.due+' · '+d.note]
  }
  if(op==='caseResult'){
   must(e.by===kinds[x.kind][1],'请由指定的责任岗位处理。')
   must(stage!=='待验收'&&proof&&proof===d.proof,'缺少对应的处理凭证，或该凭证已更新。')
   must(latest(x)?.note!==d.note||latest(x).proof!==proof,'请按主管意见修订处置记录。')
   x.reports.push({seq,kind:x.kind,note:d.note,proof})
   return ['提交改进回执　'+ref(x),'原凭证 #'+proof+' · '+d.note]
  }
  must(stage==='待验收'&&typeof d.pass==='boolean','请先取得仍然有效的处理回执。')
  const r=latest(x)
  Object.assign(r,{reply:seq,pass:d.pass,opinion:d.note})
  if(d.pass)x.closed=seq
  return [(d.pass?'验收改进':'退回补充')+'　'+ref(x),d.note]
 }
 function tasks(s,c){
  return issues(c).filter(x=>!x.closed).map(x=>{
   const stage=status(s,c,x),who=stage==='待验收'?1:kinds[x.kind][1],late=Math.max(0,s.day-x.due)
   return {id:c.id,card:c,job:'issue/'+x.seq,who,title:ref(x)+' · '+kinds[x.kind][0]+' · '+stage,detail:x.signal.note,
    to:target(c,x),group:5,direct:true,until:x.due,late,urgent:!!late||stage==='依据有变'||stage==='已退回'}
  })
 }
 return {signature,kinds,source,find,issues,ref,status,target,action,evidence,available,latest,apply,tasks}
})()
