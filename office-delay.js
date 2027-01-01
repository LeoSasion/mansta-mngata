// Rerouting an outstanding operation is a separate decision from accepting
// its output. Extra costs are comparisons, not additional supplier bills.
const OfficeDelay=(()=>{
 const P=OfficeProduct,B=SeasonBook,W=OfficeWorkshop,M=OfficeMaking,{int,sum}=B,{must}=P
 const signature={
  planRescue:[10,'no params choice note'],reviewRescue:[1,'request pass note'],confirmRescue:[12,'request pass note']
 }
 const all=s=>s.rescues||[]
 const find=(s,n)=>all(s).find(x=>x.seq===n)
 const ref=x=>'WXG-'+P.pad(x.seq,3)
 const route=x=>'delay:'+x.id+':'+x.no+':'+x.seq
 const location=a=>a.line===undefined?M.venues[a.vendor]:'厂内 '+P.lines[a.line][1]
 const choices=['原组顺延','分批交回','转外协','厂内换线']
 const latest=(s,c,t)=>all(s).findLast(v=>v.id===c.id&&v.no===t.no)
 const eligible=(c,t)=>!!(W.eligible(c)&&M.waiting(t)&&t.outside.away&&!t.outside.response)
 const standard=(s,c,t)=>{
  const a=t.outside,early=Math.max(s.day,a.due)
  return {eta:early+2,early,part:Math.max(1,Math.floor(a.away/2)),line:(c.plan.line+1)%3,vendor:(a.vendor+1)%M.venues.length,
   penalty:1200,freight:4000,premium:1400,setup:7500}
 }
 function compare(s,c,t,p){
  must(eligible(c,t),'请选仍在外、尚未确认处置的扎单。')
  must(P.keys(p,'eta early part line vendor penalty freight premium setup'),'延期报价字段不完整。')
  const a=t.outside,n=a.away
  must(int(p.eta,Math.max(s.day+1,a.due+1),s.day+90)&&int(p.early,s.day,p.eta-1),'预计日须晚于原交期，提前交回日须从今天起且早于预计日。')
  must(int(p.part,1,n)&&int(p.line,0,2)&&int(p.vendor,0,M.venues.length-1),'请检查首批交回数量、备选组和换线班组。')
  for(const k of ['penalty','freight','premium','setup'])must(int(p[k],0,1000000),'差额费用应在 0 至 1 万元内。')
  const free=P.available(s,p.line,p.early)
  const split=p.part<n?[[p.early,p.part],[p.eta,n-p.part]]:[[p.eta,n]]
  const make=(i,schedule,charge,why='')=>{
   const delayed=sum(schedule.map(([day,qty])=>Math.max(0,day-a.due)*qty))
   const loss=delayed*p.penalty
   return {i,label:choices[i],why,schedule,delayed,charge,loss,total:charge+loss,end:schedule.at(-1)[0]}
  }
  const list=[
   make(0,[[p.eta,n]],0),
   make(1,split,p.freight,p.part>=n?'首批须少于在外数。':''),
   make(2,[[p.early,n]],n*p.premium,p.vendor===a.vendor?'请选择另一家外协组。':a.redo?'另有待返件，先处理原组返工。':''),
   make(3,[[p.early,n]],p.setup,p.line===c.plan.line?'请选择另一条线。':a.redo?'另有待返件，先处理原组返工。':free<n?'该班仅余 '+free+' 个标准位。':'')
  ]
  const least=list.filter(x=>!x.why).sort((a,b)=>a.total-b.total||a.end-b.end)[0]
  return {list,free,least}
 }
 // Capacity is consumed only on actual hand-over. Quoted and approved
 // options are rechecked, including at the factory's final response.
 const bookings=(s,line,day)=>all(s).filter(v=>v.confirm?.pass&&v.choice===3&&v.params.line===line).flatMap(v=>{
  const n=(v.params.early===day?v.qty:0)+sum((v.rework||[]).filter(b=>b.day===day).map(b=>b.qty))
  return n?[{rescue:v,c:s.cards[v.id-1],n}]:[]
 })
 const reserved=(s,line,day)=>sum(bookings(s,line,day).map(v=>v.n))
 function current(s,v){
  const c=s.cards[v.id-1],t=W.get(c,v.no)
  if(!eligible(c,t)||s.day!==v.day||latest(s,c,t)!==v||t.outside.events.at(-1)!==v.anchor)return false
  if(v.choice===3&&P.available(s,v.params.line,v.params.early)<v.qty)return false
  return true
 }
 const state=(s,x)=>x.confirm?x.confirm.pass?'已交接':'工厂退回':x.review&&!x.review.pass?'主管退回':!current(s,x)?'须重算':x.review?'待工厂交接':'待主管复核'
 const pending=(s,x)=>x&&!x.confirm&&(!x.review||x.review.pass)&&current(s,x)
 function apply(s,e,c){
  const {op,d,seq,day}=e
  must(P.text(d.note,120,3),'请填写 3 至 120 字的处理依据。')
  if(op==='planRescue'){
   const t=W.get(c,d.no)
   must(int(d.no,1,480)&&int(d.choice,0,3)&&eligible(c,t),'请核对外发单与应对方案。')
   must(!pending(s,latest(s,c,t)),'本扎已有有效提案，请从原单继续。')
   const r=compare(s,c,t,d.params),selected=r.list[d.choice],a=t.outside
   must(!selected.why,selected.why)
   const v={...d,seq,day,id:c.id,qty:a.away,due:a.due,anchor:a.events.at(-1),vendor:a.vendor,options:r.list,free:r.free}
   ;(s.rescues??=[]).push(v)
   return ['外发延期提案　'+ref(v),t.serial+' · '+selected.label+' · 预计收齐 D'+selected.end]
  }
  const v=find(s,d.request)
  must(v&&v.id===c.id&&pending(s,v)&&typeof d.pass==='boolean','原单、余量或报价日期已变，请重算。')
  const t=W.get(c,v.no),a=t.outside,entry={seq,pass:d.pass,note:d.note},sel=v.options[v.choice]
  if(op==='reviewRescue'){
   must(!v.review,'本次提案已复核。')
   v.review=entry
   return [d.pass?'同意外发方案':'退回外发提案',ref(v)+' · '+d.note]
  }
  must(v.review?.pass,'先由主管确认方案。')
  v.confirm=entry
  if(d.pass){
   a.response=v.seq;a.due=sel.schedule[0][0]
   if(v.choice===2)a.vendor=v.params.vendor
   if(v.choice===3)a.line=v.params.line
   a.events.push(seq);t.history.push(seq)
  }
  return [d.pass?'工厂确认交接':'工厂退回方案',ref(v)+' · '+sel.label+' · '+d.note]
 }
 function guard(s,c,e){
  if(e.op!=='checkWork'&&e.op!=='redoWork')return
  const a=W.get(c,e.d.no)?.outside
  if(a?.line===undefined)return
  if(e.op==='redoWork')must(P.available(s,a.line,e.d.due)>=a.redo,'转线组当日余量不足，另选返工日。')
  else must(s.day>=a.due,'转线班次还未开始，不能提前验收。')
 }
 function after(s,a,op){
  const v=find(s,a.response)
  if(op==='redoWork'){
   // Internal rework stays on the receiving team. Reserve just the
   // rejected quantity in its new slot, keeping the first slot intact.
   if(a.line!==undefined)(v.rework??=[]).push({day:a.due,qty:a.away})
   else delete a.response
  }else if(v.choice===1&&v.qty-a.away>=v.params.part)a.due=v.params.eta
 }
 function tasks(s){
  return all(s).filter(v=>pending(s,v)).map(v=>({
   id:v.id,card:s.cards[v.id-1],job:'rescue/'+v.seq,who:v.review?12:1,group:2,direct:true,to:route(v),until:s.day,urgent:true,late:0,
   title:ref(v)+(v.review?' · 核对外发交接':' · 复核外发延期'),detail:choices[v.choice]+' · '+v.qty+' 件'}))
 }
 return {signature,all,latest,find,route,ref,location,choices,eligible,standard,compare,bookings,reserved,current,state,pending,apply,guard,after,tasks}
})()
