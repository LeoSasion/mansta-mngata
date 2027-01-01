// Local triage suggestions. Nothing runs on a timer and the whole proposal is
// checked on a scratch journal before its operator confirms the handoff.
const OfficeRouting=(()=>{
 const P=OfficeProduct,B=SeasonBook,{must}=P
 const signature={reviewJob:[1,'job pass reason'],retireJob:[1,'job reason']}
 const actions={
  design:'remake seal measure sample unseal edit replan',
  plan:'plan adjust first report repair receive splitLot openTie finishTie inspectTie',
  supply:'approve reject arrival request replan issuePO',
  supplier:'issuePO promisePO decidePO advisePO withdrawPO arrival answerPO settlePO',
  stock:'receive send arrive recover lost salvage scrap',
  service:'take claim exchange withdraw decline cancelAsk ask reship swapHold swapFind swapSign custSwap refund timeout bounce confirm',
  order:'sign custSign locate bill delay claim exchange void ask amend',
  ship:'pick unpick bookWay ship delay locate void amend',
  orders:'lock custBuy',
  relay:'push poll redo',
  promo:'promote vetPromo endPromo',
  consult:'response refer evidence finishTalk convert followup',
  voice:'reply replyCheck improve watchVoice validateFix adopt',
  cash:'pay release rejectCash unknown post fail',
  trace:'verifyBin inform labTest investigate clearLot correct',
  content:'copy proof publish list returnPrice',
  media:'checkCut cut placeCut',
  books:'count close recount writeoff carry'
 }
 const match=(job,row)=>{
  const [area,val,suffix]=job.job.split('/'),n=Number(val)
  if(row.id!==job.card||row.seq<=Math.max(job.seq,job.revise||0))return false
  if(!actions[area]?.split(' ').includes(row.op))return false
  if(area==='plan'&&suffix==='2'&&!['repair','inspectTie'].includes(row.op))return false
  if(!n)return true
  if(area==='content')return row.d.store===n-1
  if(area==='stock')return ['arrive','recover','lost'].includes(row.op)&&row.d.id===n
  if(area==='trace')return row.op===['','investigate','verifyBin','inform','correct','labTest','clearLot'][n]
  if(area==='cash')return row.d.doc===n
  if(area==='voice'&&suffix==='0'&&!['improve','watchVoice','adopt'].includes(row.op))return false
  if(area==='voice'&&suffix==='2'&&row.op!=='validateFix')return false
  if(area==='media'&&row.op==='cut'||area==='promo'&&row.op==='promote')return false
  return row.d.id===n
 }
 const evidence=(s,j)=>s.events.filter(r=>match(j,r)).reverse().map(r=>s.rows[r.seq-1])
 const active=j=>!['done','cancelled'].includes(j.status)
 const assigned=(s,t)=>s.jobs.find(j=>j.card===t.id&&j.job===t.job&&active(j))
 const key=t=>t.id+'-'+t.job
 const stages=['优先与逾期','今日及逾期','指定天数内到期','全部待办']
 const belongs=(s,r,k,days)=>[r.urgent,r.until&&r.until<=s.day,r.until&&r.until<=s.day+days,true][k]
 const defaults=(s)=>({when:0,group:-1,card:0,days:2,mode:0,owner:0,due:s.day+1})
 function plan(s,f,skip=[]){
  must(B.int(f.when,0,3)&&B.int(f.group,-1,7)&&B.int(f.card,0,s.cards.length)&&B.int(f.days,0,30),'请核对分派条件与天数。')
  must(B.int(f.mode,0,1)&&B.int(f.owner,0,10)&&f.owner!==1&&B.int(f.due,s.day,s.day+365),'请选跟办人，并设置不早于今天的完成日期。')
  const all=OfficeData.tasks(s).filter(t=>!t.direct)
  const unique=[...new Map(all.map(t=>[key(t),t])).values()]
  const hits=unique.filter(t=>belongs(s,t,f.when,f.days)&&(f.group===-1||t.group===f.group)&&(!f.card||t.id===f.card))
  const held=hits.filter(t=>assigned(s,t)),ready=hits.filter(t=>!assigned(s,t))
  const items=ready.map(t=>{
   const to=f.mode===1?f.owner:t.who===12?9:t.who===1||t.who===11?0:t.who
   const due=t.until?Math.max(s.day,Math.min(t.until,f.due)):f.due
   return {t,to,due,enabled:!skip.includes(key(t))}
  })
  const chosen=items.filter(a=>a.enabled)
  const team=OfficeBook.roles.slice(0,11).map((r,i)=>({who:i,active:s.jobs.filter(j=>j.to===i&&active(j)).length,now:chosen.filter(v=>v.to===i).length}))
  return {all,hits,held,items,chosen,team}
 }
 function propose(s,opts,skip,why){
  const {chosen}=plan(s,opts,skip),O=OfficeBook
  must(chosen.length,'请至少保留一项新的待办。')
  must(chosen.length<=60,'每次最多 60 项。请按环节或款批分组。')
  must(P.text(why,55,2),'请写 2 至 55 字的交接要求。')
  const out=structuredClone(s)
  for(const {t,to,due} of chosen){
   const id=t.id,note=(t.title.slice(0,60)+' · '+why)
   O.record(out,O.command(out,id,'assign',{to,due,job:t.job,note}))
  }
  return out
 }
 function apply(s,e){
  const {id,op,d,seq}=e,j=s.jobs.find(r=>r.card===id&&r.seq===d.job)
  must(j&&P.text(d.reason,90,2),'请核对跟办单及处理原因。')
  if(op==='retireJob'){
   must(active(j),'该单已经结束。')
   j.status='cancelled';j.comment=d.reason;j.audit=seq
   return ['撤回跟办 #'+j.seq,d.reason]
  }
  must(j.status==='done'&&!j.verified&&typeof d.pass==='boolean','当前无待复核回报。')
  if(!d.pass){
   must(!s.jobs.some(v=>v.card===id&&v.job===j.job&&active(v)),'请先核对同一任务的其他在办单。')
   j.status='working';j.revise=seq
   j.history??=[]
   j.history.push({seq,proof:j.proof,reason:d.reason})
   delete j.proof
  }
  j.comment=d.reason;j.audit=seq;j.verified=d.pass
  return [(d.pass?'回报验收':'退回补办')+' #'+j.seq,d.reason]
 }
 return {signature,active,evidence,assigned,key,stages,plan,propose,defaults,match,apply}
})()
