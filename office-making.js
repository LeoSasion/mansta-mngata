// The original PO is for finished garments. Rejected fabric and outside
// operations stay on that PO; they do not create a second cost or stock.
const OfficeMaking=(()=>{
 const P=OfficeProduct,B=SeasonBook,W=OfficeWorkshop,{must}=P,{int,sum}=B
 const signature={
  inspectRoll:[2,'arrival dye width shrink shade defect note'],
  setPace:[10,'line start pace note'],
  sendWork:[10,'no task vendor due note'],checkWork:[2,'no qty failed note'],redoWork:[10,'no due note']
 }
 const stages=['裁剪','部件加工','车缝','整烫终检']
 const jobs=['绣花','绗缝','制扣与锁眼','印花']
 const venues=['云岚特种工艺','长风辅工车间','青禾协作组']
 const canPlan=c=>!!c?.purchase&&['buy','first'].includes(c.stage)
 const rollList=(s,c)=>W.sources(s,c).map(x=>{
  const audit=c.bolts?.find(v=>v.arrival===x.seq)
  return {...x,audit,received:x.left+(audit?.loss||0)}
 })
 const dueRolls=(s,c)=>canPlan(c)&&(c.bolts||OfficeTrial.newFabric(c)||OfficeStandards.active(s,c).seq)?rollList(s,c).filter(x=>!x.audit):[]
 function evaluate(s,c,d){
  const x=rollList(s,c).find(v=>v.seq===d.arrival)
  must(canPlan(c)&&x&&!x.audit,'请选首件通过前尚未验布的到料单。')
  must(typeof d.dye==='string'&&/^DY-[A-Z0-9]{2,12}$/.test(d.dye),'染缸号应为 DY- 后跟 2 至 12 位数字或大写字母。')
  must(int(d.width,50,300)&&int(d.shrink,0,50)&&int(d.shade,0,1),'请核对实测门幅、缩水率和色卡结论。')
  must(int(d.defect,0,x.left),'疵点裁损不能超过实收正品长度。')
  const rule=OfficeStandards.active(s,c),reasons=[]
  if(d.width<rule.width)reasons.push('门幅不足')
  if(d.shrink>rule.shrink)reasons.push('缩水超限')
  if(d.shade)reasons.push('色差退供')
  if(d.defect)reasons.push('疵点 '+P.qtyLabel(d.defect,0))
  const loss=OfficeStandards.failed(d,rule)?x.left:d.defect
  return {loss,usable:x.left-loss,roll:x.roll,why:reasons.join('、')||'对样通过',...(rule.seq?{rule:rule.seq}:{})}
 }
 function inspect(s,e,c){
  const {d,seq}=e,v=evaluate(s,c,d)
  ;(c.bolts??=[]).push({...d,seq,...v})
  if(v.loss){
   c.material[0]-=v.loss;c.bad[0]+=v.loss
   c.stage='buy';c.readyDay=0
   if(c.po?.state==='complete')c.po.state='agreed'
   const doc=c.po?.docs.find(y=>y.received===d.arrival)
   if(doc&&doc.state==='done'){
    doc.short[0]+=v.loss;doc.state='question';doc.test=seq
   }
  }
  return [v.loss?'验布退供':'验布通过',v.roll+' · '+d.dye+' · '+v.why+' · 可用 '+P.qtyLabel(v.usable,0)]
 }
 // Route estimates are measured in effective worker-minutes. A slower
 // station can consume more than one standard slot per finished garment.
 const standard=c=>({minutes:480,efficiency:85,people:[1,1,3,1],
  time:[[7,14,37,8],[7,10,32,7],[8,12,44,9],[5,6,24,6]][c.d.shape].slice()})
 function rates(p){
  must(P.keys(p,'minutes efficiency people time')&&int(p.minutes,120,720)&&int(p.efficiency,10,100),'班时为 120 – 720 分钟，效率为 10% – 100%。')
  must(P.vector(p.people,40)&&P.vector(p.time,180)&&p.people.every(Boolean)&&p.time.every(Boolean),'各工序请填 1 – 40 人、1 – 180 分钟。')
  const raw=p.people.map((n,k)=>Math.floor(n*p.minutes*p.efficiency/(100*p.time[k])))
  const cap=Math.min(...raw)
  must(cap,'有工序单班不足一件。请调整人员、工时或效率。')
  return {cap,raw,slow:raw.indexOf(cap),minutes:sum(p.time),workers:sum(p.people)}
 }
 function slot(c,line,free,left){
  const standard=P.lines[line][2]
  if(!c.pace)return {n:Math.min(free,left)}
  const cap=Math.min(standard,c.pace.cap)
  const n=Math.min(left,Math.floor(free*cap/standard))
  return {n,load:Math.ceil(n*standard/cap)}
 }
 function preview(s,c,d){
  must(canPlan(c),'只有待料、待首件的批次可重排工序。')
  const metrics=rates(d.pace)
  const plan=P.propose(s,{...c,pace:metrics},d.line,d.start)
  return {metrics,plan}
 }
 function setPace(s,e,c){
  const {d,seq}=e,{metrics,plan}=preview(s,c,d)
  must(!B.same(c.pace?.input,d.pace)||!B.same(plan,c.plan),'工时和排程均未变化。')
  c.pace={seq,input:d.pace,cap:metrics.cap}
  c.plan=plan
  return ['锁定工序与班次',P.lines[plan.line][1]+' · '+stages[metrics.slow]+' '+metrics.cap+' 件 / 班 · 完工 D'+plan.end]
 }
 const waiting=t=>!!t.outside&&!t.outside.done
 const open=c=>c.room?.ties.filter(waiting)||[]
 const pending=c=>sum(open(c).map(t=>t.outside.away+t.outside.redo))
 function work(s,e,c){
  const {d,seq,op}=e,t=W.get(c,d.no)
  must(W.eligible(c)&&t?.no&&t.opened&&!t.done,'请选择已领料且未报工的扎单。')
  if(op!=='checkWork')must(int(d.due,s.day,s.day+60),'请填写今天起 60 天内的交回日。')
  if(op==='sendWork'){
   must(!t.outside&&int(d.task,0,jobs.length-1)&&int(d.vendor,0,venues.length-1),'请核对外发工序和协作组，每扎只能签发一次。')
   t.outside={seq,...d,away:t.qty,ok:0,redo:0,events:[seq]}
  }else{
   const a=t.outside
   must(waiting(t),'未找到待回收的外发单。')
   if(op==='checkWork'){
    must(int(d.qty,1,a.away)&&int(d.failed,0,d.qty),'交回不能超过在外数，返工不能超过本次交回。')
    a.away-=d.qty;a.ok+=d.qty-d.failed;a.redo+=d.failed
    if(a.ok===t.qty)a.done=seq
   }else{
    must(a.redo>0&&!a.away,'请先收齐在外裁片，再整批发回不良件。')
    a.away=a.redo;a.redo=0;a.due=d.due
   }
   a.events.push(seq)
   if(a.response)OfficeDelay.after(s,a,op)
  }
  const a=t.outside
  must(a.away+a.ok+a.redo===t.qty,'外发数与扎单不符。')
  t.history.push(seq)
  return [op==='sendWork'?'按扎外发':op==='redoWork'?'重发不良件':a.done?'外发收齐':'验收外发件',
   t.serial+' · '+jobs[a.task]+' · 合格 '+a.ok+' / '+t.qty+' · 待返 '+a.redo+(a.line===undefined?' · 在外 ':' · 转线待验 ')+a.away]
 }
 function guard(s,e,c){
  if(e.op==='first')must(!dueRolls(s,c).length,'本批已启用逐卷验布。先完成剩余主料的验收。')
  if(e.op==='finishTie')must(!W.get(c,e.d.no)?.outside||!waiting(W.get(c,e.d.no)),'外发件尚未全部验收合格。')
 }
 function apply(s,e,c){
  must(P.text(e.d.note,100,2),'请填 2 至 100 字的模拟办理说明。')
  if(e.op==='inspectRoll')return inspect(s,e,c)
  if(e.op==='setPace')return setPace(s,e,c)
  return work(s,e,c)
 }
 function tasks(s,c){
  const out=[]
  const add=(who,key,title,detail,to,until)=>{
   const late=Math.max(0,s.day-until)
   out.push({id:c.id,card:c,job:key,who,title,detail,to,group:2,direct:true,until,urgent:!!late||until<=s.day,late})
  }
  const left=dueRolls(s,c)
  if(left.length)add(2,'bolts/'+left[0].seq,'逐卷验布',left.length+' 张主料到料单待核','making:'+c.id+':cloth',c.plan?.slots[0].day||c.d.due)
  for(const t of open(c)){
   const a=t.outside
   add(a.away?2:10,'work/'+t.no,a.away?(a.line===undefined?'外发收回质检':'转线完工质检'):'返工重发',jobs[a.task]+' · '+t.serial+' · 待验 '+a.away+' 件 · 待返 '+a.redo+' 件','floor:'+c.id+':'+t.no,a.due)
  }
  return out
 }
 return {signature,stages,jobs,venues,canPlan,rollList,dueRolls,evaluate,standard,rates,slot,preview,open,pending,waiting,guard,apply,tasks}
})()
