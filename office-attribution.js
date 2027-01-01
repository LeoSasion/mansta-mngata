// A listing snapshot tells us which version was live. Traffic credit
// needs its own evidence. A corrected or cancelled order drops out of
// the original cohort; we never assign its replacement automatically.
const OfficeAttribution=(()=>{
 const P=OfficeProduct,B=SeasonBook,L=OfficeLines,{int,sum}=B,{must}=P
 const signature={logTraffic:[4,'anchor segment views clicks orders note'],undoTraffic:[1,'receipt note']}
 const segments=['新客浏览','老客回访','直播观众','搜索访客']
 const windows=[7,14,30]
 const all=c=>c.traffic||[]
 const ref=x=>'AD-'+P.pad(x.seq,3)
 const route=(c,x,days=7)=>'traffic:'+c.id+':'+days+(x?':'+x.seq:'')
 const key=(day,store,{art,clip})=>[day,store,art,clip].join('/')
 function groups(s,c){
  const bins=new Map()
  for(const o of L.stores(c)){
   const r=c.refs[o.id-1],a=r.link,t=s.events[a.seq-1].day
   const code=key(t,o.store,a)
   if(!bins.has(code))bins.set(code,{key:code,day:t,store:o.store,art:a.art,clip:a.clip,anchor:a.seq,rows:[]})
   bins.get(code).rows.push({r,o,seq:a.seq})
  }
  return [...bins.values()].sort((a,b)=>b.day-a.day||b.anchor-a.anchor)
 }
 function check(s,c,d){
  const g=groups(s,c).find(v=>v.anchor===d.anchor)
  must(g,'订单或上架版本已变更，请重新核对。')
  must(!all(c).some(v=>!v.undo&&v.key===g.key),'同一天同渠道同一素材只登记一份汇总。更正前请主管撤回。')
  must(int(d.segment,0,segments.length-1)&&int(d.views,1,100000000)&&int(d.clicks,0,d.views),'请选择人群，曝光须为 1 至 1 亿次，点击不能超过曝光。')
  const ids=new Set(g.rows.map(v=>v.seq))
  must(Array.isArray(d.orders)&&d.orders.length<=g.rows.length&&new Set(d.orders).size===d.orders.length&&d.orders.every(k=>ids.has(k)),'来源单须为当前组的有效原单，每单仅能关联一次。')
  must(d.orders.length<=d.clicks,'本演练每次点击至多确认一张来源单。')
  return g
 }
 function apply(s,e,c){
  const {op,d,seq,day}=e
  must(P.text(d.note,120,2),'填写 2 至 120 字的来源或撤回依据。')
  if(op==='undoTraffic'){
   const x=all(c).find(v=>v.seq===d.receipt)
   must(x&&!x.undo,'未找到可撤回的投放记录。')
   x.undo={seq,day,note:d.note}
   return ['撤回投放记录　'+ref(x),d.note+' · 不改动订单及收付']
  }
  const g=check(s,c,d)
  const x={...d,seq,day,from:g.day,key:g.key,art:g.art,clip:g.clip,store:g.store}
  ;(c.traffic??=[]).push(x)
  return ['投放来源　'+ref(x),'素材 #'+x.art+' · 关联 '+x.orders.length+' 单 · '+x.clicks+' 次点击']
 }
 function report(s,c,days=7){
  must(windows.includes(days),'请选择退货观察天数。')
  const sign=new Map()
  for(const ev of s.events)if(ev.id===c.id&&(ev.op==='sign'||ev.op==='custSign'))sign.set(ev.d.id,ev.day)
  const buckets=groups(s,c),byKey=new Map(buckets.map(g=>[g.key,g]))
  const linked=new Set(),covered=new Set()
  const rows=all(c).filter(x=>!x.undo).map(x=>{
   covered.add(x.key)
   const g=byKey.get(x.key),confirmed=new Set(x.orders)
   const items=(g?.rows||[]).filter(v=>confirmed.has(v.seq)).map(v=>{
    linked.add(v.seq)
    const {o}=v,src=L.byOrder(c,o),at=sign.get(o.id)
    const age=src.done&&at?s.day-at:-1
    const active=!!(o.claim||OfficeBook.hasCase(c,o.id)||o.adjustment)
    const state=active?'售后在办':age<0?'待签收':age<days?'还需 '+(days-age)+' 天':!src.posted?'待结算':'可复盘'
    return {...v,src,age,active,state}
   })
   const missed=confirmed.size-items.length
   const amounts=L.aggregate(items.map(v=>v.src.amounts)),facts=L.aggregate(items.filter(v=>v.src.done).map(v=>v.src.estimate))
   const received=sum(items.map(v=>v.src.paid))
   const ready=!!items.length&&!missed&&items.every(v=>v.state==='可复盘')
   const state=missed?'原单已变更':!items.length?'无来源单':items.find(v=>v.state!=='可复盘')?.state||'可复盘'
   return {x,items,missed,facts,amounts,received,ready,state,ctr:x.clicks/x.views,
    per:ready?Math.round(amounts.gain*1000/x.views):null}
  }).reverse()
  const other=buckets.flatMap(v=>v.rows.filter(y=>!linked.has(y.seq)))
  return {rows,other,available:buckets.filter(g=>!covered.has(g.key)),days}
 }
 function compare(a,b){
  if(!a||!b||a===b)return '请选择两份不同记录。'
  if(a.x.store!==b.x.store||a.x.segment!==b.x.segment)return '渠道或人群不同，分开查看。'
  if(!a.ready||!b.ready)return '两组都满足签收观察期，且已完成售后与结算后再比较。'
  if(a.x.art===b.x.art&&a.x.clip===b.x.clip)return '素材版本相同，只能对照日期。'
  return {ctr:b.ctr-a.ctr,per:b.per-a.per}
 }
 return {signature,segments,windows,all,ref,route,groups,check,apply,report,compare}
})()
