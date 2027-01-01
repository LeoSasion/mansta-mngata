// The purchase unit cost already includes cutting. Measure the actual
// length once per roll and ticket. Do not capitalize offcuts a second time.
const OfficeCut=(()=>{
 const W=OfficeWorkshop,P=OfficeProduct,B=SeasonBook,{must}=P,{int,sum}=B
 const signature={
  measureCut:[10,'no source net loss left note'],receiveOffcut:[3,'cut actual pass note'],
  useCut:[3,'cut dest qty no note'],undoMeasure:[1,'cut note']
 }
 const uses=['版房留样','同批返修','废料回收']
 const records=c=>c.cutting||[]
 const find=(c,id)=>records(c).find(v=>v.seq===id)
 const ref=x=>'CT-'+P.pad(x.seq,3)
 const route=(c,x)=>'remnant:'+c.id+(x?':'+x.seq:'')
 const used=x=>sum(x.uses.map(v=>v.qty))
 const balance=x=>x.judge?.pass&&!x.undo?x.left-used(x):0
 const dye=(c,seq)=>c.bolts?.find(d=>d.arrival===seq)?.dye||'缸号未录'
 const state=x=>x.undo?'已撤回':!x.left?'无余料':!x.judge?'待仓库点收':!x.judge.pass?'已退回':!balance(x)?'领用完毕':used(x)?'部分领用':'已退库'
 const current=(c,no,source)=>records(c).find(v=>v.no===no&&v.source===source&&!v.undo&&v.judge?.pass!==false)
 function parts(c){
  return (c.room?.ties||[]).filter(t=>t.no).flatMap(t=>t.parts.map(p=>({p,t,x:current(c,t.no,p.seq)})))
 }
 function totals(c){
  const lines=parts(c),measured=lines.filter(v=>v.x)
  const sumBy=fn=>sum(measured.map(({x})=>fn(x)))
  const count=measured.length,n=sum(lines.map(({p})=>p.use)),gross=sumBy(v=>v.gross)
  const net=sumBy(v=>v.net),loss=sumBy(v=>v.loss),pending=sumBy(v=>v.judge?0:v.left)
  const returned=sumBy(balance),issued=sumBy(used)
  must(gross===net+loss+pending+returned+issued,'裁片、损耗和余布去向合计与领料不符。')
  const complete=(c.room?.ties||[]).filter(t=>t.no&&t.parts.every(p=>current(c,t.no,p.seq)))
  const num=sum(complete.map(t=>t.qty))
  const actual=sum(complete.map(t=>t.amount-sum(t.parts.map(p=>{
   const x=current(c,t.no,p.seq)
   return x.judge?.pass?x.left:0
  }))))
  return {count,lines:lines.length,untraced:(c.purchase?.needed[0]||0)-n,n,gross,net,loss,pending,returned,issued,num,actual,
   theoretical:sum(complete.map(t=>t.amount))}
 }
 function apply(s,e,c){
  const {op,d,seq,day}=e
  must(c.room&&P.text(d.note,120,2),'请确认分扎记录并填写 2 至 120 字的办理依据。')
  if(op==='measureCut'){
   const t=W.get(c,d.no),p=t?.parts.find(v=>v.seq===d.source)
   must(t?.no&&t.opened&&p,'请核对领扎开工后的实际布卷。')
   must(!current(c,d.no,d.source),'本扎本卷已填报。仓库退回后可按原卷重填。')
   must(int(d.net,0,p.use)&&int(d.loss,0,p.use)&&int(d.left,0,p.use)&&d.net+d.loss+d.left===p.use,'裁片折算净长、不可用损耗与可退余布应等于本卷领料长度。')
   must(d.net||t.parts.some(v=>v!==p&&(current(c,t.no,v.seq)?.net??1)>0),'整扎裁片净长应大于零。')
   const x={seq,day,...d,roll:p.roll,gross:p.use,uses:[]}
   ;(c.cutting??=[]).push(x)
   return ['裁床实耗　'+ref(x),t.serial+' · '+p.roll+' · 余 '+x.left+' cm']
  }
  const x=find(c,d.cut)
  must(x&&!x.undo,'没有对应的有效实测单。')
  if(op==='undoMeasure'){
   must(!x.uses.length&&x.judge?.pass!==false,'已有领用或仓库已退回，不能撤回实测。')
   x.undo={seq,day,note:d.note}
   return ['撤回实耗　'+ref(x),x.roll+' · 回到原扎复量']
  }
  must(x.left>0,'本卷无可退余料。')
  if(op==='receiveOffcut'){
   must(!x.judge&&typeof d.pass==='boolean'&&int(d.actual,0,x.gross),'请核对待验余布及本次实收长度。')
   must(!d.pass||d.actual===x.left,'实收与交回长度不一致，请退回裁床复量。')
   x.judge={seq,day,...d}
   return [(d.pass?'余布入库　':'余布退回　')+ref(x),x.roll+' · 实收 '+d.actual+' cm · '+d.note]
  }
  must(x.judge?.pass&&int(d.dest,0,2)&&int(d.qty,1,balance(x)),'请先按卷验收，领用不能超过剩余长度。')
  must(!OfficeQuality.active(c),'当前批次质量暂停，请先核对放行结论。')
  if(d.dest===1){
   const t=W.get(c,d.no)
   must(t?.repair>0&&t.no&&t.parts.some(p=>p.seq===x.source),'返修只允许领给同批、同卷且有待修件的扎单。')
  }else must(d.no===0,'仅返修领料可关联目标扎单。')
  x.uses.push({seq,day,...d})
  return [uses[d.dest]+'　'+ref(x),x.roll+' · '+d.qty+' cm · 结余 '+balance(x)+' cm']
 }
 function tasks(s,c){
  return records(c).filter(x=>x.left&&!x.judge&&!x.undo).map(x=>({
   id:c.id,card:c,job:'cut/'+x.seq,who:3,group:3,until:x.day+1,late:Math.max(0,s.day-x.day-1),urgent:s.day>x.day+1,
   title:ref(x)+' · 余布点收',detail:x.roll+' · '+x.left+' cm',to:route(c,x),direct:true
  }))
 }
 return {signature,uses,records,find,ref,route,used,balance,dye,state,current,parts,totals,apply,tasks}
})()
