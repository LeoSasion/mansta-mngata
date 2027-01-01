// An old garment supplies questions for a new sample, never its approval.
// Only explicitly enrolled samples get the extra fit and fabric checks.
const OfficeTrial=(()=>{
 const P=OfficeProduct,V=OfficeSignals,B=SeasonBook,{must}=P,{sizes}=OrderBook
 const signature={planTrial:[0,'source sku use note'],wearTrial:[2,'plan measure fit move note'],stopTrial:[1,'plan note']}
 const uses=['内搭薄衫','叠穿针织衫','日常单穿','舞台与活动']
 const current=c=>c?.trials?.findLast(v=>!v.end)
 const newFabric=c=>!!current(c)&&current(c).fabric!==c.d.fabric
 const verified=c=>{
  const a=current(c)?.results.at(-1)
  return !!a?.pass&&a.edition===c.edition&&a.n===c.measurements.filter(v=>!v.first).length
 }
 const pending=c=>c?.stage==='proof'&&!!current(c)&&!verified(c)
 const last=(s,c)=>s.events.findLast(x=>x.id===c.id&&x.op==='measure')?.seq
 const eligible=(c,b)=>b.id<c.id&&b.sealed&&b.d.shape===c.d.shape
 function candidates(s,c){
  const score=b=>Number(c.parent===b.id)*8+Number(b.d.code===c.d.code)*4+Number(b.d.fabric===c.d.fabric)*2+Number(b.d.pattern===c.d.pattern)
  return s.cards.filter(b=>eligible(c,b)).sort((a,b)=>score(b)-score(a)||b.id-a.id)
 }
 function profile(s,c,source,sku){
  const b=s.cards[source-1]
  must(b&&eligible(c,b)&&B.int(sku,0,3)&&c.d.lots[sku],'请选择已封样的同类版型和本款要制作的尺码。')
  const report=V.inspect(s,b,0,sku,7)
  const matches=report.counts.slice(0,6).map((k,i)=>({k,i})).filter(x=>x.k).sort((a,b)=>b.k-a.k)
  const rolls=s.cards.filter(v=>v.id<c.id&&v.d.fabric===c.d.fabric).flatMap(v=>(v.bolts||[]).map(x=>({id:v.id,x}))).sort((a,b)=>b.x.seq-a.x.seq)
  const prior=rolls.filter(v=>v.x.loss),grade=P.grade(c.d,sku),base=P.grade(b.d,sku)
  const diff=grade.map((v,i)=>v-base[i])
  const cost=b.purchase?.unit||0,estimate=b.purchase?P.quote(c.d,b.purchase.v).unit:0
  return {b,sku,grade,base,diff,cost,estimate,matches,n:report.all.n,rolls,prior}
 }
 function guard(c,e){
  const a=current(c)
  if(!a)return
  if(e.op==='edit')must(e.d.design?.lots?.[a.sku]&&e.d.design.shape===c.d.shape,'要更换版型或取消回验尺码，请主管先撤销回验计划。')
  if(e.op==='measure')must(e.d.size===a.sku,'按回验计划实测 '+sizes[a.sku]+' 码样衣。')
  if(e.op==='seal')must(verified(c),'这件样衣已列入新品回验，请在尺寸实测后登记本轮试穿。')
 }
 function apply(s,e,c){
  const {d,seq,op}=e,a=current(c)
  must(!c.retired&&P.text(d.note,120,3),'请检查款版，填写 3 至 120 字的回验说明。')
  if(op==='planTrial'){
   must(!a&&c.stage==='draft'&&B.int(d.source,1,c.id-1)&&B.int(d.use,0,uses.length-1),'仅可为待送样款指定一份在用的回验计划。')
   const old=OfficeVoice.source(s,c)
   must(!old||old.sku===d.sku,'请使用原评价指定的回验尺码。')
   const v=profile(s,c,d.source,d.sku)
   ;(c.trials??=[]).push({...d,seq,edition:c.edition,fabric:v.b.d.fabric,base:v.base,grade:v.grade,revision:v.b.rev,
    counts:v.matches,orders:v.n,rolls:v.prior.map(y=>y.x.seq),cost:v.cost,estimate:v.estimate,results:[]})
   return ['新品回验计划',P.key(v.b)+' → '+P.key(c)+' · '+sizes[d.sku]+' 码 · '+uses[d.use]]
  }
  must(a&&a.seq===d.plan,'回验计划已变更，请重查本款。')
  if(op==='stopTrial'){
   must(c.stage==='draft','仅可在送样前由主管撤销，已送样须先退回。')
   a.end=seq
   return ['撤销回验计划','#'+a.seq+' · '+d.note]
  }
  const m=c.measurements.at(-1)
  must(pending(c)&&m&&!m.first&&!m.errors.length&&m.size===a.sku&&m.edition===c.edition&&
   d.measure===last(s,c)&&d.measure>a.seq,'请先完成本轮计划尺码的样衣实测，不能沿用旧结果。')
  must(B.int(d.fit,0,1)&&B.int(d.move,0,1),'请选择静态试穿和抬臂活动结果。')
  const pass=!d.fit&&!d.move
  a.results.push({...d,seq,pass,edition:c.edition,n:c.measurements.length})
  if(!pass)c.stage='revise'
  return [pass?'试穿回验通过':'试穿退修',sizes[a.sku]+' 码 · '+uses[a.use]+' · '+d.note]
 }
 return {signature,uses,current,newFabric,verified,pending,last,candidates,profile,guard,apply}
})()
