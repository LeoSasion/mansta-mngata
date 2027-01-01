// A new pattern is an explicit management decision. Existing orders keep
// their original pattern, measurements, materials and inventory identity.
const OfficeRevision=(()=>{
 const P=OfficeProduct,B=SeasonBook,{sum}=B,{must}=P
 const groups=[
  ['采购',9,'checkPatternBuy','旧版物料与已签委托','create edit request reject approve arrival inspectRoll'],
  ['生产计划',10,'checkPatternLine','在制、外发与扎单','create approve arrival plan first adjust report repair setPace splitLot openTie finishTie inspectTie sendWork checkWork redoWork receive'],
  ['仓配',3,'checkPatternStock','旧版实物与调拨','create receive send arrive lost recover lock custBuy amend void ship take salvage scrap quarantine clearLot count close carry'],
  ['渠道运营',4,'checkPatternShop','主图、详情与渠道规格','create copy proof publish list push poll redo returnPrice'],
  ['售后',5,'checkPatternCare','选码依据与在办售后','create lock custBuy amend void ask decline cancelAsk claim exchange take refund confirm reship swapSign rate replyCheck inquiry message']
 ]
 const signature=Object.fromEntries(groups.map(([,role,op])=>[op,[role,'change note']]))
 Object.assign(signature,{openPattern:[8,'mode note'],signPattern:[1,'change pass note'],checkLegacy:[2,'change qty note']})
 const all=s=>s.changes||[]
 const record=(s,n)=>all(s).find(x=>x.seq===n)
 const latest=(s,c)=>all(s).findLast(x=>x.target===c.id)
 const pending=s=>all(s).filter(x=>!x.review)
 const ref=x=>'EC-'+P.pad(x.seq,3)
 const route=x=>'revision:'+x.target+':'+x.seq
 const superseded=c=>c?.retired?'该版已停用，请从 V'+c.retired.version+' 封样档案派生新批次。':''
 const waiting=c=>!!(c?.retired?.recheck&&!c.retired.checked)
 const needs=(s,c)=>s.cards.filter(v=>v.rev===s.cards[c.parent-1].rev&&v.d.code===c.d.code)
 const ready=(s,c)=>{
  const origin=s.cards[c.parent-1]
  if(c.mode!==3||!origin||!origin.sealed||!c.sealed)return '请先从已封样的原版派生改版并重新封样。'
  if(c.standard)return '这份封样已经生效。'
  if(origin.retired)return superseded(origin)
  if(c.fromVoice&&OfficeVoice.source(s,c)?.fix?.stage!=='verified')return '请先回到原评价完成指定尺码的实物回验。'
  return ''
 }
 function counts(c){
  const t=c.production,total=P.qty(c)
  if(t)return {stock:sum(t.stock.flat()),locked:sum(t.locks.flat()),transfer:B.totals(t).transit,cut:0,wait:0,done:0}
  const done=P.packed(c)-c.repair
  return {stock:0,locked:0,transfer:0,cut:c.room?total-done:c.repair,wait:c.purchase&&!c.room?total-done-c.repair:0,done}
 }
 function impact(s,c){
  const old=needs(s,c),origin=s.cards[c.parent-1]
  const ids=new Set(old.map(v=>v.id))
  const markers=groups.map(()=>0)
  for(const a of s.events){
   if(!ids.has(a.id))continue
   groups.forEach((g,i)=>{if((' '+g[4]+' ').includes(' '+a.op+' '))markers[i]=a.seq})
  }
  const blockers=old.filter(v=>v.stage==='quote')
  const summary=old.map(v=>{
   const inv=counts(v),t=v.production
   return {id:v.id,stage:v.stage,qty:P.qty(v),...inv,
    spend:v.purchase?.total||0,proof:v.proofs.at(-1)?.seq||0,media:v.cuts.at(-1)?.seq||0,
    listing:v.listings.filter((r,i)=>r&&OfficeBook.catalog(v,i)).length,
    live:t?.orders.filter(o=>!['done','void'].includes(o.status)).length||0,
    cases:v.after.filter(a=>a.status==='open').length}
  })
  const total=k=>sum(summary.map(v=>v[k]))
  const material=P.quote({...origin.d,lots:c.d.lots},0),replacement=P.quote(c.d,0)
  const facts=[
   summary.map(v=>[v.id,v.spend,v.stage==='quote']),
   old.map(v=>[v.id,v.plan?.end||0,P.packed(v),v.repair,v.room?.ties.map(t=>[t.no,t.opened,t.done,t.repair,t.outside?.away||0])||[]]),
   summary.map(v=>[v.id,v.stock,v.locked,v.transfer]),
   summary.map(v=>[v.id,v.proof,v.media,v.listing]),
   summary.map(v=>[v.id,v.live,v.cases])
  ].map((v,i)=>[markers[i],v])
  const values=[
   [total('spend'),blockers.length],
   [total('wait'),total('cut'),total('done')],
   [total('stock'),total('locked'),total('transfer')],
   [summary.filter(v=>v.proof).length,total('listing')],
   [total('live'),total('cases')]
  ]
  const blocked=ready(s,c)||(blockers.length?'请先签发或退回旧版待审采购，核清原有承诺。':'')
  return {old,summary,values,material,replacement,facts,blocked,blockers}
 }
 function status(s,c,x){
  const data=impact(s,c)
  const checks=groups.map((_,i)=>{
   const check=x?.checks[i]
   return !check?'待核对':x.review||B.same(check.facts,data.facts[i])?'已核对':'需重核'
  })
  return {...data,checks,can:!data.blocked&&checks.every(t=>t==='已核对')}
 }
 function guard(s,e,c){
  const {op,d}=e
  if(op==='create'&&d.parent){
   const source=s.cards[d.parent-1]
   must(!source?.retired,superseded(source))
  }
  if(!c)return
  if(c.retired&&!c.purchase&&Object.hasOwn(P.signature,op))must(false,superseded(c))
  if(op==='replan'&&c.mode===3)must(!c.standard&&!pending(s).some(v=>v.target===c.id),'此版已生效或正在会签。请先退回变更，已生效的版本需另行改版。')
  if(op==='receive')must(!waiting(c),'原版在制品须在封样变更单核对整批版签后入库。')
 }
 function apply(s,e,c){
  const {op,seq,d,day}=e
  must(P.text(d.note,120,2),'请填写 2 至 120 字的办理依据。')
  if(op==='openPattern'){
   const error=ready(s,c)
   must(!error,error)
   must(!pending(s).some(x=>x.code===c.d.code),'该款已有待审变更。')
   must(B.int(d.mode,0,1),'请指定原版在制品处理方式。')
   const x={seq,day,target:c.id,source:c.parent,code:c.d.code,mode:d.mode,note:d.note,checks:groups.map(()=>null)}
   ;(s.changes??=[]).push(x)
   return ['版房提交封样变更　'+ref(x),P.key(c)+' · '+d.note]
  }
  const x=record(s,d.change)
  if(op==='checkLegacy'){
   must(x?.review?.pass&&c.retired?.seq===x.seq&&waiting(c)&&c.stage==='inbound','仅可核对本次变更下待入库的原版在制品。')
   must(d.qty===P.qty(c),'整批版签未核齐，暂不允许入库。')
   c.retired.checked=seq
   return ['原版版签核清　'+ref(x),P.key(c)+' · '+d.qty+' 件 · '+d.note]
  }
  must(x?.target===c.id&&!x.review,'该变更已办理或款批不匹配。')
  const st=status(s,c,x)
  if(op==='signPattern'){
   must(typeof d.pass==='boolean','请给出审批结论。')
   if(d.pass){
    must(st.can,st.blocked||'请先完成五岗核对，变化的凭证需重核。')
    c.standard=seq
    for(const v of st.old)v.retired={seq:x.seq,to:c.id,version:c.rev,recheck:!!(x.mode&&v.purchase&&!v.production)}
   }
   x.review={pass:d.pass,seq,note:d.note,day,summary:st.summary}
   return [(d.pass?'切换封样':'退回变更')+'　'+ref(x),P.key(c)+' · '+d.note]
  }
  const k=groups.findIndex(g=>g[2]===op)
  must(k>=0&&st.checks[k]!=='已核对','该岗位已按当前凭证核对。')
  must(k!==0||!st.blockers.length,'请先处理待审采购。')
  x.checks[k]={seq,note:d.note,facts:st.facts[k],value:st.values[k]}
  return [groups[k][0]+'核对变更　'+ref(x),d.note]
 }
 function tasks(s){
  const out=[]
  for(const x of pending(s)){
   const c=s.cards[x.target-1],v=status(s,c,x),until=x.day+2
   const add=(who,title,n,urgent)=>out.push({id:c.id,card:c,job:'revision/'+x.seq+'/'+n,who,title:ref(x)+' · '+title,detail:x.note,to:route(x),direct:true,group:0,until,late:Math.max(0,s.day-until),urgent})
   if(v.can)add(1,'签发封样变更',5,false)
   else v.checks.forEach((status,i)=>{if(status!=='已核对')add(groups[i][1],groups[i][3],i,status==='需重核')})
  }
  for(const c of s.cards)if(waiting(c)&&c.stage==='inbound'){
   const x=record(s,c.retired.seq)
   out.push({id:c.id,card:c,job:'revision/'+x.seq+'/legacy/'+c.id,who:2,title:ref(x)+' · 核对旧版版签',detail:P.key(c),to:route(x),direct:true,group:3,until:c.d.due,late:Math.max(0,s.day-c.d.due),urgent:true})
  }
  return out
 }
 return {groups,signature,all,record,latest,pending,ref,route,superseded,waiting,ready,impact,status,guard,apply,tasks}
})()
