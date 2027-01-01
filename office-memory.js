// Lessons are manually proposed and reviewed, never learnt from the future.
// Later returns and bank receipts update the comparison, not the old record.
const OfficeMemory=(()=>{
 const C=OfficeCouncil,P=OfficeProduct,L=OfficeLines,B=SeasonBook,{sum,int}=B,{must}=P
 const signature={
  saveLesson:[0,'meeting returns keep late days note'],
  signLesson:[1,'lesson pass note'],stopLesson:[1,'lesson note']
 }
 const list=c=>c.lessons||[]
 const find=(c,seq)=>list(c).find(v=>v.seq===seq)
 const label=x=>'LR-'+P.pad(x.seq,3)
 const route=m=>'memory:'+m.card+':'+m.seq
 const use=(c,x)=>'meeting:'+c.id+':reuse:'+x.seq
 function facts(s,m){
  const r=C.results(s,m),x=r.active.flatMap(({c,o})=>o.boxes.map(b=>{
   const event=s.events.find(v=>v.id===c.id&&v.op==='ship'&&v.d.id===o.id&&v.d.at===b.at)
   return {id:c.id,order:o.id,at:b.at,n:sum(b.lots),day:event?.day,seq:event?.seq}
  }))
  const rows=r.active.flatMap(({c,o})=>L.allocate(c,o,false))
  const due=m.input.due,changes=L.aggregate(rows)
  const shipped=sum(x.filter(v=>v.seq).map(v=>v.n)),onTime=sum(x.filter(v=>v.day<=due).map(v=>v.n))
  const docs=r.active.flatMap(({c,o})=>c.production.cash.docs.filter(v=>v.order===o.id))
  const cases=sum(r.active.map(({c,o})=>o.claim||OfficeBook.hasCase(c,o.id)?1:0))
  return {locked:r.locked,signed:r.signed,billed:r.billed,net:r.net,gain:r.gain,received:r.received,outstanding:r.outstanding,
   open:sum(docs.map(v=>v.left)),unsettled:r.unsettled,cases,returned:changes.returned,exchanged:changes.changed,held:changes.held,
   shipped,onTime,late:shipped-onTime,waiting:r.locked-shipped}
 }
 function status(s,c,x){
  if(x.stop)return '已停用'
  if(!x.review)return '待复核'
  if(!x.review.pass)return '未采纳'
  if(s.day>x.expiry)return '已到期'
  const m=C.find(s,x.meeting),v=facts(s,m)
  if(v.cases||v.unsettled||v.returned!==x.original.returned||v.exchanged!==x.original.exchanged||v.gain!==x.original.gain||v.locked!==x.original.locked)return '需复核'
  return '可复用'
 }
 function usable(s,c,x){
  return !!x&&status(s,c,x)==='可复用'
 }
 function input(s,c,x){
  must(usable(s,c,x),'该经验已到期、停用或依据变化。请回经营记忆复核。')
  const m=C.find(s,x.meeting)
  return {...m.input,returns:x.returns,keep:x.keep,late:x.late,due:s.day+(m.input.due-m.day),lost:0}
 }
 function check(s,c,a,seq){
  const x=find(c,seq),old=input(s,c,x)
  must(['sku','store','to','keep','returns','late'].every(k=>old[k]===a[k]),'经验只适用于原款批、原码、原仓和原渠道。修改适用条件请另开推演。')
 }
 function apply(s,e,c){
  const {op,d,seq}=e
  must(P.text(d.note,120,2),'请写明依据，限 2 至 120 字。')
  if(op==='saveLesson'){
   const m=C.find(s,d.meeting)
   must(m?.closed&&c.id===m.card,'先从已复盘的活动提取经验。')
   const result=facts(s,m)
   must(result.signed&&!result.cases&&!result.unsettled,'需有签收样本，且在办售后与订单结算已核清。')
   must(int(d.days,1,180)&&int(d.returns,0,100)&&int(d.late,0,60)&&int(d.keep,0,240),'检查退货率、保留量、延误天数及 1 至 180 天的有效期。')
   must(!list(c).some(x=>x.meeting===m.seq&&!x.review),'这场的经验已有一条待复核。')
   const x={seq,...d,day:s.day,original:result,expiry:s.day+d.days-1}
   ;(c.lessons??=[]).push(x)
   return ['提交经营经验　'+label(x),C.ref(m)+' · '+d.note]
  }
  const x=find(c,d.lesson)
  must(x&&!x.stop,'未找到这条有效记录。')
  if(op==='stopLesson'){
   must(x.review?.pass,'只有已采纳经验可停用。')
   x.stop=seq
   return ['停用经营经验　'+label(x),d.note]
  }
  must(typeof d.pass==='boolean'&&!x.review,'该条已复核。')
  const m=C.find(s,x.meeting)
  if(d.pass){
   must(!list(c).some(y=>y.meeting===x.meeting&&usable(s,c,y)),'请先停用这场已生效的旧经验。')
   const v=facts(s,m)
   must(s.day<=x.expiry&&!v.cases&&!v.unsettled&&v.returned===x.original.returned&&v.exchanged===x.original.exchanged&&v.gain===x.original.gain,'目标已过期或订单依据变化，请退回重新评估。')
  }
  x.review={seq,pass:d.pass,note:d.note}
  return [(d.pass?'采纳':'未采纳')+'经营经验　'+label(x),C.ref(m)+' · '+d.note]
 }
 function tasks(s){
  const out=[]
  for(const c of s.cards)for(const x of list(c)){
   const state=status(s,c,x)
   if(!['待复核','需复核'].includes(state))continue
   const m=C.find(s,x.meeting),late=Math.max(0,s.day-x.expiry)
   out.push({id:c.id,card:c,job:'lesson/'+x.seq,who:1,title:label(x)+' · '+state,detail:x.note,
    to:route(m),group:7,direct:true,until:x.expiry,late,urgent:!!late||state==='需复核'})
  }
  return out
 }
 return {signature,list,find,label,route,use,facts,status,usable,input,check,apply,tasks}
})()
