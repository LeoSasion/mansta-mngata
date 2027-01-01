// Plan a merchandising drop using existing sealed specifications. A new
// colour goes back to samples. A carry-over produces an unapproved quote.
const OfficeSeason=(()=>{
 const P=OfficeProduct,B=SeasonBook,{must}=P,{int,sum}=B
 const signature={submitRange:[0,'input note'],reviewRange:[1,'proposal pass note']}
 const list=s=>s.ranges||[]
 const find=(s,n)=>list(s).find(x=>x.seq===n)
 const pending=x=>!x.review
 const route=x=>'season:'+x.seq
 const ref=x=>'RG-'+P.pad(x.seq,3)
 const pool=s=>s.cards.filter(c=>c.sealed&&c.purchase&&!c.retired&&!c.groupHold&&!OfficeQuality.active(c))
 const palette=(s,c)=>P.colors.flatMap(([name],i)=>c.d.tone===i?[[i,name+' · 原色']]:
  s.cards.some(v=>v.d.code===c.d.code&&v.rev===c.rev&&v.d.tone===i)?[]:[[i,name+' · 新色']])
 function standard(s){
  const picks=pool(s).filter((c,i,a)=>i===a.findIndex(x=>x.d.code===c.d.code)).slice(0,4)
  return {name:'通勤系列 · 首波',store:0,launch:s.day+14,budget:2000000,reserve:25,lines:picks.map((c,i)=>({
   id:c.id,tone:i===1?(palette(s,c).find(v=>v[0]!==c.d.tone)?.[0]??c.d.tone):c.d.tone,qty:24,vendor:1,line:2
  }))}
 }
 function evaluate(s,a){
  must(P.keys(a,'name store launch budget reserve lines')&&P.text(a.name,36,2),'请给上市波段填写 2 至 36 字名称。')
  must(int(a.store,0,2)&&int(a.launch,s.day+2,s.day+60),'上市日应在 D'+(s.day+2)+' 至 D'+(s.day+60)+'。')
  must(int(a.reserve,0,90)&&int(a.budget,10000,100000000),'预算应为 100 至 100 万元，预留 0 – 90%。')
  must(Array.isArray(a.lines)&&int(a.lines.length,1,12)&&s.cards.length+a.lines.length<=80,'一次选择 1 至 12 款，派生后总款批不超过 80 个。')
  const allowed=pool(s),model={...s,cards:s.cards.slice()},seen=new Set(),items=[],alerts=[],shapes=[0,0,0,0]
  const usable=Math.floor(a.budget*(100-a.reserve)/100)
  const budget=OfficeBudget.active(s),waiting=OfficeBudget.waiting(s),used=OfficeBudget.used(s)
  const cash=OfficeHorizon.allowance(s)
  for(const row of a.lines){
   must(P.keys(row,'id tone qty vendor line'),'请检查款批、颜色与供货方式。')
   const c=allowed.find(v=>v.id===row.id)
   must(c&&palette(s,c).some(v=>v[0]===row.tone),'该批次不可用或配色已建档。请重新选择。')
   const token=c.d.code+'-'+c.rev+'-'+row.tone
   must(!seen.has(token),'同一款色和版本只选一次。')
   seen.add(token)
   must(int(row.qty,6,240)&&int(row.vendor,0,2)&&int(row.line,0,2),'每个款色订量 6 – 240 件，请核对工厂与班组。')
   const mode=c.d.tone===row.tone?2:1,lots=OfficeLines.share(row.qty,c.d.lots)
   const design={...c.d,tone:row.tone,lots,due:a.launch-1}
   const q=P.quote(design,row.vendor),earliest=s.day+q.vendor.days+(mode===1?3:0)
   const id=model.cards.length+1
   const plan=P.propose(model,{id,d:design,purchase:q,material:B.zero(),expected:earliest},row.line,earliest)
   model.cards.push({id,plan})
   if(q.risk)alerts.push(c.d.code+' · '+q.risk)
   if(plan.late)alerts.push(c.d.code+' 比备货截止晚 '+plan.late+' 天')
   shapes[c.d.shape]+=q.total
   items.push({parent:c.id,mode,design,vendor:row.vendor,unit:q.unit,total:q.total,plan})
  }
  if(budget){
   for(const [i,n] of shapes.entries())if(n&&n+used[i]+waiting[i]>budget.amounts[i])alerts.push(P.shapes[i]+'品类额度不足')
   if(budget.until<s.day)alerts.push('经营预算已到期')
  }
  const total=sum(shapes),qty=sum(a.lines.map(x=>x.qty))
  if(total>usable)alerts.push('已超出扣除追单预留后的预算')
  if(cash!==null&&cash<total)alerts.push('超出已核定的 13 周资金余量')
  const booked=sum(items.map(x=>x.mode===2?x.total:0))
  const amount=sum(items.map(x=>x.design.price*sum(x.design.lots)))
  const counts=[...new Set(items.map(v=>v.design.code))].length
  return {items,alerts,total,qty,usable,cash,booked,amount,counts}
 }
 function valid(s,x){
  try{
   const next=evaluate(s,x.input)
   if(next.alerts.length)return next.alerts.join(' · ')
   if(!B.same(x.model,next))return '报价、材料交期或班组负荷有变化，请退回重排。'
   return ''
  }catch(e){return e.message}
 }
 function apply(s,e,c){
  const {op,seq,d}=e
  must(P.text(d.note,120,2),'请填写 2 至 120 字的判断依据。')
  if(op==='submitRange'){
   must(!list(s).some(pending),'先复核在审波段，再提交下一波。')
   const model=evaluate(s,d.input)
   must(!model.alerts.length,model.alerts.join(' · '))
   const proposal={seq,card:c.id,input:d.input,model,note:d.note,day:s.day}
   must(model.items[0].parent===c.id,'请核对牵头款批。')
   ;(s.ranges??=[]).push(proposal)
   return ['波段企划送审　'+ref(proposal),d.input.name+' · '+model.qty+' 件 · '+d.note]
  }
  const p=find(s,d.proposal)
  must(p?.card===c.id&&pending(p)&&typeof d.pass==='boolean','波段已处理或来源不符。')
  if(d.pass){
   const reason=valid(s,p)
   must(!reason,reason)
   let id=s.cards.length
   const steps=[]
   for(const v of p.model.items){
    v.child=++id
    const {parent,mode,design,vendor}=v
    steps.push({id,op:'create',d:{design,mode,parent}})
    if(mode===2)steps.push({id,op:'request',d:{vendor}})
   }
   OfficeBook.attach(s,e,steps)
   p.end=seq+steps.length
  }
  p.review={seq,pass:d.pass,note:d.note}
  return [(d.pass?'签发':'退回')+'波段企划　'+ref(p),p.input.name+' · '+d.note]
 }
 function open(s){
  return list(s).filter(v=>v.review?.pass).flatMap(range=>range.model.items.flatMap(a=>{
   const c=s.cards[a.child-1]
   return c&&a.mode===2&&!a.released&&!c.plan&&!c.production&&['quote','buy','first'].includes(c.stage)?[{c,a,range}]:[]
  }))
 }
 function holds(s,line,day,ignore){
  return open(s).flatMap(({c,a,range})=>{
   const slot=a.plan.line===line&&a.plan.slots.find(x=>x.day===day)
   return slot&&c.id!==ignore?[{n:slot.n,c,range}]:[]
  })
 }
 function release(s,id,seq){
  for(const r of list(s)){
   const a=r.model.items.find(v=>v.child===id)
   if(a&&!a.released)a.released=seq
  }
 }
 const active=s=>list(s).filter(pending)
 const tasks=s=>active(s).map(x=>{
  const c=s.cards[x.card-1],why=valid(s,x)
  return {id:c.id,card:c,job:'season/'+x.seq,who:1,title:ref(x)+' · 复核波段',detail:why||x.input.name,to:route(x),direct:true,
   until:x.input.launch-1,group:0,late:Math.max(0,s.day-x.input.launch+1),urgent:!!why}
 })
 return {signature,list,find,pending,active,route,ref,pool,palette,standard,evaluate,valid,apply,open,holds,release,tasks}
})()
