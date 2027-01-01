// Portable role-play. Each pack carries the baseline receipt journal;
// proposals can only append matching work to that same journal.
const OfficeHandoff=(()=>{
 const R=OfficeRouting,P=OfficeProduct,B=SeasonBook,{must}=P
 const format='mngata-assignment-1'
 const envelope=(s,scenario,job,base=s.rows.length)=>({format,scenario,job,base,run:OfficeBook.file(s)})
 const jobOf=(s,n)=>s.jobs.find(j=>j.seq===n)
 const done=j=>j?.status==='done'
 const progress=(s,job,base)=>{
  const n=s.rows.length,events=s.events.slice(base)
  const j=jobOf(s,job)
  must(j&&B.int(base,job,n),'找不到交接起点。')
  const allowed=r=>r.id===j.card&&(['takeJob','finishJob'].includes(r.op)?r.d.job===j.seq:R.match(j,r))
  const extraneous=events.find(r=>!allowed(r))
  const evidence=R.evidence(s,j).filter(r=>r.seq>base)
  return {j,events,extraneous,evidence,ready:done(j)&&j.proof>base&&events.at(-1)?.op==='finishJob'&&!extraneous}
 }
 function check(raw){
  const O=OfficeBook
  must(P.keys(raw,'format scenario job base run')&&raw.format===format&&P.text(raw.scenario,16),'请使用工作台导出的协同文件。')
  const {job,base,run}=raw
  must(B.int(job,1,4000)&&B.int(base,job,4000),'无效的派工单号或版本。')
  const result=O.replay(run),original=O.replay(run,base)
  const j=jobOf(original,job)
  must(j&&R.active(j)&&result.events.length>=base,'交接起点应有一张未完结的跟办单。')
  const status=progress(result,job,base)
  const isReply=result.rows.length>base
  must(!isReply||status.ready,'回执应只含本单处理记录，并以提交跟办结果结束。')
  return {result,original,j,isReply,status}
 }
 function combine(local,scene,raw){
  const checkup=check(raw),O=OfficeBook
  const {j,original,status,isReply}=checkup
  const offset=local.rows.length-raw.base
  must(isReply,'请先在接单账套办理，再交回回执。')
  must(scene===raw.scenario&&offset>=0&&original.events.every((v,i)=>B.same(v,local.events[i])),'当前账套与派单时的前序凭证不一致。请切回原账套。')
  const current=jobOf(local,j.seq),extras=local.events.slice(raw.base)
  must(!done(current),'本单已回报，不再重复入账。')
  must(local.day===original.day,'营业日已变化，请在原账套复核业务日期。')
  must(!extras.some(e=>e.id===j.card||!e.id),'该批次或全公司规则已变化。请对照两边凭证，在原账套办理。')
  const next=structuredClone(local)
  for(const v of status.events){
   const d=structuredClone(v.d)
   if(v.op==='finishJob')d.proof+=offset
   O.record(next,O.command(next,v.id,v.op,d,v.by))
  }
  const finished=jobOf(next,j.seq)
  must(done(finished)&&finished.proof===status.j.proof+offset,'回执未关联到本次处理，请核对凭证。')
  return {...checkup,offset,next,finished,added:next.rows.slice(local.rows.length)}
 }
 return {format,envelope,jobOf,done,progress,check,combine}
})()
