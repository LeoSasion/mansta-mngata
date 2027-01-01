// One buying season, from inception to the current day. Closing a sales period
// does not put prior purchase commitments back into the open budget.
const OfficeBudget=(()=>{
 const B=SeasonBook,P=OfficeProduct,{money}=OrderBook,{sum,int}=B,{must}=P
 const signature={proposeBudget:[0,'amounts goals contribution until note'],reviewBudget:[1,'proposal pass reason']}
 const active=s=>s.funds.findLast(p=>p.pass===true)
 const pending=s=>s.funds.findLast(p=>p.pass===null)
 const byGroup=(s,fn)=>P.shapes.map((_,k)=>sum(s.cards.filter(c=>c.d.shape===k).map(fn)))
 const used=s=>byGroup(s,c=>c.purchase?.total||0)
 const waiting=s=>byGroup(s,c=>c.stage==='quote'?c.request.total:0)
 const realized=s=>{
  const stores=B.stores.map(()=>({net:0,margin:0,count:0,units:0}))
  let contribution=0,loss=0
  for(const {production:t} of s.cards){
   if(!t)continue
   const x=B.totals(t)
   contribution+=x.contribution;loss+=x.damaged*t.base.unit
   for(const o of t.orders){
    if(o.status!=='done'&&!o.adjustment)continue
    const v=o.adjustment?.original||B.balance(t,o),a=stores[o.store]
    a.count++;a.net+=v.net;a.margin+=v.gain;a.units+=v.n
   }
  }
  return {stores,contribution,loss,net:sum(stores.map(r=>r.net))}
 }
 const extra=(s,c,amount)=>{
  const p=active(s)
  if(!p)return null
  const k=c.d.shape,available=p.amounts[k]-used(s)[k]
  const error=p.until<s.day?'本轮额度已到期，请先调整预算。':
    amount>available?P.shapes[k]+'额度不足，还差 '+money(amount-available)+'。请调剂或退回重报。':''
  return {p,available,remaining:available-amount,error}
 }
 function check(s,c){
  const v=extra(s,c,c.request.total)
  if(v)must(!v.error,v.error)
 }
 const draft=(s,mode='all')=>{
  const now=active(s),wait=waiting(s),t=used(s)
  const amounts=t.map((n,i)=>Math.max(500000,Math.ceil((n+(mode==='tight'?0:wait[i])+100000)/500000)*500000))
  const projected=sum(amounts)
  return {amounts,goals:now?.goals||[80,45,25].map(p=>Math.ceil(projected*p/100000)*1000),contribution:now?.contribution??Math.ceil(projected*.36/1000)*1000,until:Math.max(now?.until||0,s.day+30),note:mode==='tight'?'先保障已签发委托，新增采购逐项复核。':'计入已签与待审委托，保留补单余量。'}
 }
 function validate(s,d){
  must(P.vector(d.amounts,1000000000)&&sum(d.amounts)>0,'请按品类分配采购额度，每类最多一千万元。')
  const locked=used(s)
  d.amounts.forEach((v,i)=>must(v>=locked[i],P.shapes[i]+'已签发 '+money(locked[i])+'，预算不能低于已承诺额。'))
  must(Array.isArray(d.goals)&&d.goals.length===3&&d.goals.every(n=>int(n,0,2000000000))&&sum(d.goals)>0,'三条渠道合计需有净销目标，单渠道最高两千万元。')
  must(int(d.contribution,0,sum(d.goals)),'贡献目标应介于 0 与总净销目标之间。')
  must(int(d.until,s.day,s.day+365),'截止日请填写 D'+s.day+' 至 D'+(s.day+365)+'。')
  must(P.text(d.note,120,2),'请填写预算依据。')
 }
 function apply(s,e){
  const {op,seq,d}=e
  if(op==='proposeBudget'){
   must(!pending(s),'请先处理在审的经营目标。')
   validate(s,d)
   const current=active(s)
   must(!current||['amounts','goals','contribution','until'].some(k=>!B.same(d[k],current[k])),'额度与目标都未变化。')
   s.funds.push({...d,seq,pass:null,at:s.day})
   return ['经营目标送审','采购 '+money(sum(d.amounts))+' · 净销 '+money(sum(d.goals))+' · D'+d.until]
  }
  const p=pending(s)
  must(p&&p.seq===d.proposal,'本轮预算已处理或版本不一致。')
  must(typeof d.pass==='boolean'&&P.text(d.reason,100,2),'请写明复核意见。')
  // The prior budget remains in force until the new one clears this check.
  if(d.pass)validate(s,p)
  Object.assign(p,{pass:d.pass,reason:d.reason,review:seq,day:s.day})
  return ['经营目标'+(d.pass?'生效':'退回'),'提案 #'+p.seq+' · '+d.reason]
 }
 return {active,pending,signature,used,waiting,realized,extra,check,draft,validate,apply}
})()
