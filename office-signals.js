// Signed orders with the same style, revision and colour form the
// denominator. Multiple matching events on one order still count once.
const OfficeSignals=(()=>{
 const P=OfficeProduct,L=OfficeLines,B=SeasonBook,V=OfficeVoice,R=OfficeResolution
 const topics=[...V.topics.slice(0,9).map(v=>v[0]),'尺码退款']
 const windows=[7,14,30]
 const group=(a,b)=>a.d.code===b.d.code&&a.rev===b.rev&&a.d.tone===b.d.tone
 const route=(c,topic=6,sku=-1,days=7)=>['signals',c.id,topic,sku,days].join(':')
 const rate=(n,d)=>d?(100*n/d).toFixed(1).replace(/\.0$/,'')+'%':'—'
 const kinds=['先复测该批','先复核版型','先回访原单','先核渠道说明']
 const stats=rows=>{
  const hit=rows.filter(r=>r.sources.length)
  return {rows,hit,n:rows.length,k:hit.length,rate:rate(hit.length,rows.length)}
 }
 function advise(m){
  const ask=reason=>({label:'暂不分派',reason,kind:null})
  if(!m.all.n)return ask(m.waiting.length?'观察期未满。先看原单，待同一窗口结束后再比较。':'所选尺码暂无可比的签收单。')
  if(m.all.k<2)return ask('同类反馈少于 2 笔，先按原单核实。')
  if(m.rows.length<2||m.cols.length<2)return ask('缺少第二个批次或渠道，无法区分批次和渠道差异。')
  if(m.matrix.some(v=>v.n<3))return ask('至少一格不足 3 笔可比签收，先补对照样本。')
  const lots=m.rows.filter(v=>v.k),stores=m.cols.filter(v=>v.k)
  const result=(kind,reason)=>({label:kinds[kind],reason,kind})
  if(lots.length===1&&stores.length>1)
   return result(0,'反馈跨渠道，集中在 '+P.key(lots[0].c)+'。核对首件、实物和工票。')
  if(stores.length===1&&lots.length>1)
   return result(3,'两个或更多批次只在'+B.stores[stores[0].store][0]+'收到同类反馈。核对当时的介绍和上架版本。')
  if(m.topic<6&&m.matrix.every(v=>v.k))
   return result(1,'各批、各渠道均有同类尺寸反馈。对照封样和实测，再决定是否改版。')
  return ask('现有分布无法区分来源。先核对原单和现场记录。')
 }
 function inspect(s,c,topic=6,sku=-1,days=7){
  P.must(B.int(topic,0,topics.length-1)&&B.int(sku,-1,3)&&windows.includes(days),'请选择反馈、原购尺码和观察天数。')
  const members=s.cards.filter(b=>b.production&&group(c,b))
  const ids=new Set(members.map(v=>v.id)),sign=new Map()
  for(const ev of s.events)if(ids.has(ev.id)&&(ev.op==='custSign'||ev.op==='sign'))
   sign.set(ev.id+'/'+ev.d.id,ev.day)
  const rows=[],waiting=[],counts=topics.map(()=>0)
  let excluded=0,late=0
  for(const b of members)for(const o of L.stores(b)){
   if(!L.signed(o)||sku!==-1&&!o.items[sku])continue
   const day=sign.get(b.id+'/'+o.id)
   if(!day||s.day-day<days){waiting.push({c:b,o,day});continue}
   const evid=[],voice=V.get(b,o.id)
   const add=(k,seq,index,text,type)=>{
    if(k===null||sku!==-1&&index!==sku)return
    if(!o.items[index]){if(k===topic)excluded++;return}
    const when=s.events[seq-1].day
    if(when<day||when>day+days){if(k===topic)late++;return}
    evid.push({k,seq,sku:index,text,type,when})
   }
   if(voice&&voice.topic<9)add(voice.topic,voice.seq,voice.sku,voice.note,voice.stars+' 星评价')
   for(const v of o.returns){
    const k=[9,6,6,null][v.reason]
    add(k,b.trace[v.seq-1],v.sku,B.reasons[v.reason],'退款确认')
   }
   for(const k of new Set(evid.map(v=>v.k)))counts[k]++
   rows.push({c:b,o,day,sources:evid.filter(v=>v.k===topic)})
  }
  const stores=[...new Set(rows.map(r=>r.o.store))].sort()
  const byBatch=members.map(b=>({c:b,...stats(rows.filter(r=>r.c===b))})).filter(v=>v.n)
  const cols=stores.map(store=>({store,...stats(rows.filter(r=>r.o.store===store))}))
  const matrix=byBatch.flatMap(v=>stores.map(store=>({c:v.c,store,...stats(v.rows.filter(r=>r.o.store===store))})))
  const m={c,topic,sku,days,counts,waiting,excluded,late,rows:byBatch,cols,matrix,all:stats(rows)}
  return {...m,advice:advise(m)}
 }
 // Always return to the event recorded against the selected order.
 // The proposed action is editable and never directly changes business data.
 function draft(s,report,seq){
  const r=report.all.hit.find(v=>v.sources.some(x=>x.seq===seq))
  P.must(r,'反馈来源已变化，请重新查看对照。')
  const signal=R.source(s,r.c,r.o).find(v=>v.seq===seq)
  P.must(signal,'没有找到对应反馈。')
  const kind=report.advice.kind
  const can=kind!==null&&R.available(r.c,r.o,signal.sku,kind)
  const note=topics[report.topic]+' · 签收后 '+report.days+' 天内 '+report.all.k+'/'+report.all.n+' 单。'+(can?report.advice.label:'先核实原单')+'，请按实际凭证确认。'
  return {c:r.c,o:r.o,signal,kind:can?kind:2,note}
 }
 return {topics,windows,group,rate,inspect,route,draft}
})()
