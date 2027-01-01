// Narrow, reversible pilot for cloth acceptance rules. Historical
// inspections are replayed against the version effective on their own day.
const OfficeStandards=(()=>{
 const P=OfficeProduct,B=SeasonBook,{must}=P
 const signature={suggestRule:[2,'source width shrink days note'],reviewRule:[1,'rule pass acceptExtra note'],withdrawRule:[1,'rule note']}
 const base={seq:0,width:145,shrink:3}
 const ref=x=>x.seq?'QC-R'+P.pad(x.seq,3):'基础标准'
 const all=s=>s.clothRules||[]
 const find=(s,n)=>all(s).find(x=>x.seq===n)
 const usable=(s,x)=>x.review?.pass&&!x.off&&s.day<=x.until
 const current=(s,fabric)=>all(s).findLast(x=>x.fabric===fabric&&usable(s,x))||base
 const active=(s,c)=>current(s,c.d.fabric)
 const pending=(s,c)=>all(s).find(x=>x.fabric===c.d.fabric&&!x.review)
 const route=x=>'standards:'+x.card+':'+x.seq
 const label=x=>'门幅 ≥ '+x.width+' cm · 缩水 ≤ '+x.shrink+'%'
 const state=(s,x)=>!x.review?'待复核':!x.review.pass?'未通过':x.off?'已撤回':s.day>x.until?'已到期':current(s,x.fabric)===x?'试行中':'已替代'
 const failed=(v,p)=>v.width<p.width||v.shrink>p.shrink||v.shade===1
 const tests=[
  {width:150,shrink:2,shade:0,reject:false},
  {width:143,shrink:1,shade:0,reject:true},
  {width:149,shrink:4,shade:0,reject:true},
  {width:150,shrink:1,shade:1,reject:true},
  {width:145,shrink:2,shade:0,reject:false},
  {width:147,shrink:3,shade:0,reject:true},
  {width:152,shrink:3,shade:0,reject:false}
 ]
 const samples=(s,fabric)=>s.cards.filter(c=>c.d.fabric===fabric).flatMap(c=>(c.bolts||[]).map(v=>({c,v})))
 function replay(s,c,d){
  must(B.int(d.width,145,175)&&B.int(d.shrink,0,3),'试用范围为门幅 145 – 175 cm，缩水率 0 – 3%。')
  const old=active(s,c)
  const set=tests.map(v=>({...v,before:failed(v,old),after:failed(v,d)}))
  const rows=samples(s,c.d.fabric).map(({c,v})=>({card:c.id,seq:v.seq,before:failed(v,old),after:failed(v,d),usable:v.usable}))
  const score=k=>({miss:set.filter(v=>v.reject&&!v[k]).length,extra:set.filter(v=>!v.reject&&v[k]).length})
  const more=rows.filter(r=>!r.before&&r.after)
  return {parent:old.seq,set,rows,baseline:score('before'),candidate:score('after'),more:more.length,cm:B.sum(more.map(v=>v.usable))}
 }
 function stale(s,c,x){
  const v=replay(s,c,x)
  return v.parent!==x.snapshot.parent||!B.same(v.rows,x.snapshot.rows)?'有效标准或验布记录已变化，请退回重测。':''
 }
 function apply(s,e,c){
  const {op,d,seq,day}=e
  must(P.text(d.note,120,2),'请填写 2 至 120 字依据。')
  if(op==='suggestRule'){
   const source=c.bolts?.find(x=>x.seq===d.source)
   must(source?.loss,'请先在本款批登记有退供或裁损的验布记录。')
   must(!pending(s,c),'同一面料已有待审标准。')
   const old=active(s,c),snapshot=replay(s,c,d)
   must((old.width!==d.width||old.shrink!==d.shrink)&&d.width>=old.width&&d.shrink<=old.shrink,'试行标准需收紧现行条件。若需恢复旧版，请撤回试行。')
   must(B.int(d.days,1,60),'试行期为 1 – 60 天。')
   const x={seq,day,card:c.id,fabric:c.d.fabric,...d,snapshot}
   ;(s.clothRules??=[]).push(x)
   return ['提出验布标准　'+ref(x),P.fabrics[x.fabric][0]+' · '+label(x)+' · '+d.note]
  }
  const x=find(s,d.rule)
  must(x?.card===c.id,'标准记录与款批不匹配。')
  if(op==='reviewRule'){
   must(!x.review&&typeof d.pass==='boolean'&&typeof d.acceptExtra==='boolean','该标准已处理。')
   if(d.pass){
    const why=stale(s,c,x)
    must(!why,why)
    const z=x.snapshot
    must(d.acceptExtra||!(z.candidate.extra>z.baseline.extra||z.more),'请先核对新增拦截，或退回试行。')
    x.until=day+x.days-1
   }
   x.review={seq,day,...d}
   return [(d.pass?'批准试行':'退回标准')+'　'+ref(x),d.note]
  }
  must(usable(s,x),'该标准已到期、撤回或尚未生效。')
  x.off={seq,day,note:d.note}
  return ['撤回试行　'+ref(x),d.note+' · 当前采用 '+ref(active(s,c))]
 }
 function tasks(s){
  return all(s).filter(x=>!x.review).map(x=>{
   const c=s.cards[x.card-1],why=stale(s,c,x)
   return {id:x.card,card:c,who:1,job:'standards/'+x.seq,to:route(x),direct:true,title:ref(x)+' · 审核验布标准',detail:why||label(x),
    until:x.day+2,late:Math.max(0,s.day-x.day-2),urgent:!!why,group:2}
  })
 }
 return {signature,base,ref,all,find,current,active,pending,route,label,state,failed,tests,samples,replay,stale,apply,tasks,usable}
})()
