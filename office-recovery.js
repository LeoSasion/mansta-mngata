// A variance references one observed delivery or inspection, never a
// guessed defect. Additional expenses and recoveries are separate from PO.
const OfficeRecovery=(()=>{
 const P=OfficeProduct,B=SeasonBook,{must}=P,{int,sum}=B,{money}=OrderBook
 const signature={
  openLoss:[9,'source item owner cost ask note'],replyLoss:[12,'claim grant due note'],
  verifyLoss:[7,'claim pass note'],settleLoss:[6,'claim serial amount note'],resolveLoss:[2,'claim receipt note']
 }
 const causes=['供方交付','我方变更','运输环节','验收排队']
 const all=c=>c.lossCases||[]
 const find=(c,seq)=>all(c).find(v=>v.seq===seq)
 const ref=x=>'SC-'+P.pad(x.seq,3)
 const route=(c,x)=>'recovery:'+c.id+(x?':'+x.seq:'')
 const accepted=x=>!!x.review?.pass
 const paid=x=>sum(x.receipts.map(v=>v.amount))
 const outstanding=x=>accepted(x)?(x.reply?.grant||0)-paid(x):0
 const progress=x=>x.review&&!accepted(x)?'退回':!x.owner&&!x.reply?'待工厂答复':!x.review?'待财务复核':
   outstanding(x)?'待核到账':!x.resolved?'待验证改善':'已完成'
 function delivered(c,e){
  const doc=c.po?.docs.find(v=>v.roll===e.d.roll)
  ;(c.terms??=[]).push({seq:e.seq,due:doc?.eta??c.expected})
 }
 function sources(s,c){
  if(!c.purchase)return []
  const rows=[]
  for(const m of c.terms||[]){
   const {seq,d,day}=s.events[m.seq-1],doc=c.po?.docs.find(v=>v.received===seq)
   if(day>m.due)rows.push({seq,day,roll:d.roll,item:4,n:day-m.due,why:'到料晚于预计 '+(day-m.due)+' 天'})
   for(let i=0;i<4;i++){
    const gap=doc?.gap?.[i]||0,bad=d.bad[i]
    if(bad+gap)rows.push({seq,day,roll:d.roll,item:i,n:bad+gap,why:[bad?'退供 '+P.qtyLabel(bad,i):'',gap?'短收 '+P.qtyLabel(gap,i):''].filter(Boolean).join(' · ')})
   }
  }
  for(const v of c.bolts||[])if(v.loss)rows.push({seq:v.seq,day:s.rows[v.seq-1].day,roll:v.roll,item:0,n:v.loss,why:'验布 '+P.qtyLabel(v.loss,0)+' · '+v.why})
  return rows.map(r=>({...r,name:c.purchase.rows[r.item]?.name||'交期',existing:all(c).findLast(x=>x.source===r.seq&&x.item===r.item&&(!x.review||x.review.pass))}))
 }
 function follow(s,c,x){
  const evidence=[]
  for(const v of s.cards){
   if(v.purchase?.v!==c.purchase.v)continue
   for(const r of v.terms||[]){
    if(r.seq<=x.source)continue
    const {d,day}=s.events[r.seq-1],k=x.item
    if(k===4&&day>r.due)continue
    const test=k===0&&v.bolts?.find(t=>t.arrival===r.seq)
    if(k!==4){
     if(v.purchase.rows[k].name!==c.purchase.rows[k].name||d.arrived[k]===0||d.bad[k]||test?.loss)continue
     if(k===0&&(v.bolts||s.events[x.source-1].op==='inspectRoll')&&!test)continue
    }
    if(k===4&&d.bad.some(Boolean))continue
    if(v.po?.docs.some(t=>t.received===r.seq&&sum(t.short)))continue
    evidence.push({id:v.id,seq:r.seq,day,roll:d.roll,qty:k===4?'按时到料':P.qtyLabel(d.arrived[k],k),test:test?.seq})
   }
  }
  return evidence
 }
 function apply(s,e,c){
  const {seq,d,op,day}=e
  must(c.purchase&&P.text(d.note,120,2),'请核对采购单，并填写 2 至 120 字依据。')
  if(op==='openLoss'){
   const source=sources(s,c).find(v=>v.seq===d.source&&v.item===d.item)
   must(source&&!source.existing,'未找到原始差异，或该行已有在办或已结记录。')
   must(int(d.owner,0,3)&&int(d.cost,0,c.purchase.total)&&int(d.ask,0,d.cost),'请核对归因与额外费用，索赔不得超过实际额外支出。')
   must(d.owner===0||d.ask===0,'责任未指向供方，不可向工厂索赔。')
   const x={seq,day,...d,receipts:[]}
   ;(c.lossCases??=[]).push(x)
   return ['登记供货差异　'+ref(x),source.roll+' · '+source.name+' · '+causes[d.owner]+' · '+d.note]
  }
  const x=find(c,d.claim)
  must(x&&!x.resolved,'差异单不存在或已完成。')
  if(op==='replyLoss'){
   must(!x.owner&&!x.reply&&!x.review,'无需再次提交工厂答复。')
   must(int(d.grant,0,x.ask)&&int(d.due,s.day,s.day+90),'确认金额不能超过申请，预计日期应在 90 天内。')
   x.reply={...d,seq}
   return ['工厂答复　'+ref(x),money(d.grant)+' · '+d.note]
  }
  if(op==='verifyLoss'){
   must(!x.review&&(x.owner||x.reply)&&typeof d.pass==='boolean','请核对工厂答复和原单状态。')
   x.review={...d,seq,day}
   return [(d.pass?'核准差异':'退回归因')+'　'+ref(x),(d.pass?'额外支出 '+money(x.cost)+' · 约定补偿 '+money(x.reply?.grant||0)+' · ':'')+d.note]
  }
  if(op==='settleLoss'){
   must(int(d.amount,1,outstanding(x)),'核销金额不可超过待核到账。')
   must(typeof d.serial==='string'&&/^VR-[0-9A-Z]{4,16}$/.test(d.serial)&&!s.cards.some(v=>all(v).some(k=>k.receipts.some(r=>r.serial===d.serial))),'请用未登记的模拟流水号 VR- 加 4 至 16 位英文大写或数字。')
   x.receipts.push({...d,seq,day})
   return ['供方补偿到账　'+ref(x),d.serial+' · '+money(d.amount)+' · '+d.note]
  }
  must(op==='resolveLoss'&&accepted(x)&&!outstanding(x),'财务复核并核清约定补偿后，再验证改善。')
  must(x.item===4||!P.short(c)[x.item],'原委托仍需补料，请先完成实收。')
  const receipt=follow(s,c,x).find(t=>t.seq===d.receipt)
  must(receipt,'请引用后续同厂的合格来料，交期问题需引用按期到货记录。')
  x.resolved={seq,...d,day}
  return ['复核供应商改善　'+ref(x),receipt.roll+' · '+d.note]
 }
 function score(s,v){
  const cards=s.cards.filter(c=>c.purchase?.v===v)
  const rows=cards.flatMap(c=>all(c)),booked=rows.filter(accepted)
  return {cards,issues:sum(cards.map(c=>sources(s,c).length)),pending:rows.filter(x=>!x.review).length,verified:booked.filter(x=>x.resolved).length,
   attributed:booked.filter(x=>!x.owner).length,cost:sum(booked.map(x=>x.cost)),paid:sum(booked.map(paid)),left:sum(booked.map(outstanding))}
 }
 function tasks(s,c){
  return all(c).filter(x=>!x.resolved&&(!x.review||accepted(x))).map(x=>{
   const who=!x.reply&&!x.owner?12:!x.review?7:outstanding(x)?6:2,until=who===6?x.reply.due:x.day+3
   return {card:c,id:c.id,job:'recovery/'+x.seq,who,group:who===6||who===7?7:1,until,late:Math.max(0,s.day-until),urgent:s.day>until,
    title:ref(x)+' · '+progress(x),detail:c.purchase.vendor.name+' · '+x.note,to:route(c,x),direct:true}
  })
 }
 return {signature,causes,all,find,ref,route,accepted,paid,outstanding,progress,delivered,sources,follow,apply,score,tasks}
})()
