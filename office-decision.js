// One decision covers a specific version, colour, size and destination.
// Monetary amounts are integer fen. Nothing here changes stock or orders.
const OfficeDecision=(()=>{
 const P=OfficeProduct,B=SeasonBook,Q=OfficeQuality,{int,sum,zero}=B,{must}=P
 const labels=['就地限量','跨仓调货','调货并追单','暂停追加']
 const sameGroup=(a,b)=>a.d.code===b.d.code&&a.d.tone===b.d.tone&&a.rev===b.rev
 const family=(s,c)=>s.cards.filter(v=>sameGroup(c,v))
 const peers=(s,c)=>s.cards.filter(v=>v.sealed&&v.d.code!==c.d.code)
 const lots=(sku,n)=>{const x=zero();x[sku]=n;return x}
 const blocked=c=>Q.active(c)?'质量暂停':c.groupHold?'团体订单预留':c.production?.closed?'已结账':c.production?.count?'盘点中':''
 const holds=(s,line,day,ignore=0)=>{
  // An accepted fast repeat may still be waiting for a PO signature.
  // Release the provisional slots when the actual schedule takes over.
  const held=[]
  for(const m of s.meetings||[]){
   if(!m.child||m.released||m.child===ignore||m.input.line!==line)continue
   const v=s.cards[m.child-1]
   if(!v||v.plan||v.production||!['quote','buy','first'].includes(v.stage))continue
   const n=m.plan.slots.find(r=>r.day===day)?.n
   if(n)held.push({c:v,n,m})
  }
  return s.ranges?held.concat(OfficeSeason.holds(s,line,day,ignore)):held
 }
 const slots=(s,line,day,ignore=0)=>sum(holds(s,line,day,ignore).map(r=>r.n))
 const standard=(s,c)=>{
  const k=peers(s,c).find(v=>v.d.code==='HG-04')||peers(s,c)[0]
  const live=B.stores.findIndex((_,i)=>OfficeBook.catalog(c,i))
  return {sku:1,to:1,goal:44,due:s.day+7,keep:4,aside:0,transit:1,haul:1,late:0,
   store:Math.max(0,live),vendor:1,line:2,other:k?.id||0,lost:0,cash:1200000,ads:1200,
   perBox:2,returns:12,damage:15,shipping:350}
 }
 const bounds={sku:[0,3],to:[0,1],goal:[1,240],keep:[0,240],aside:[0,240],transit:[0,60],haul:[1,30],late:[0,60],
  store:[0,2],vendor:[0,2],line:[0,2],lost:[0,240],cash:[0,100000000],ads:[0,20000],perBox:[1,24],returns:[0,100],damage:[0,100],shipping:[0,100000]}
 function validate(s,c,a){
  must(c?.sealed&&c.production,'请从已入库的款批开始推演。')
  must(P.keys(a,[...Object.keys(bounds),'due','other'].join(' ')),'请核对产销推演参数。')
  for(const [k,[min,max]] of Object.entries(bounds)){
   const field={goal:'目标件数',keep:'调出仓保留量',aside:'本仓保留量',transit:'在途天数',haul:'跨仓天数',late:'延误天数',lost:'另一款损失件数',perBox:'每包件数',returns:'退货率',damage:'退件报损率'}
   must(int(a[k],min,max),field[k]?field[k]+'需为 '+min+' 至 '+max+' 的整数。':'请核对渠道、班组、金额与费用范围。')
  }
  must(int(a.due,s.day+1,s.day+60),'活动日需在 D'+(s.day+1)+' 至 D'+(s.day+60)+' 之间。')
  must(a.other===0?!a.lost:peers(s,c).some(v=>v.id===a.other),'请先选择会受影响的其他款，再填少卖件数。')
 }
 // Signed work in progress is shown separately. Only material-ready lots
 // with a current line assignment and no outstanding rework are eligible.
 function supply(s,c,a){
  const {sku,to,due}=a,stocks=[],pending=[],moving=[],flags=[]
  for(const v of family(s,c)){
   const t=v.production,qty=v.d.lots[sku],id=v.id
   if(!t){
    if(!v.purchase||!qty)continue
    const done=v.stage==='inbound'
    const end=done?s.day:v.plan?.end
    const eta=end===undefined?null:end+(to?a.haul:0)
    const why=v.groupHold?'团体订单预留':OfficeRevision.waiting(v)?'旧版版签待核':!P.isReady(v)?'物料未齐':OfficeMaking.dueRolls(s,v).length?'主料待验':OfficeMaking.pending(v)?'外发待收':v.repair||v.stage==='adjust'?'待复检':!end?'未排期':
     end<s.day?'排期已过':eta>due?'晚于活动':''
    pending.push({id,qty,eta,why,unit:v.purchase.unit})
    continue
   }
   const reason=blocked(v)
   const free=B.depots.map((_,i)=>B.available(t,i)[sku])
   const item={id,unit:t.base.unit,free,locked:t.locks[0][sku]+t.locks[1][sku],isolated:t.hold[0][sku]+t.hold[1][sku],reason}
   if(reason)flags.push(P.key(v)+' '+reason)
   stocks.push(item)
   for(const [i,m] of t.moves.entries()){
    if(m.to!==to||!m.left[sku])continue
    const eta=s.day+a.transit
    moving.push({id,n:i+1,qty:m.left[sku],eta,unit:item.unit,why:reason||(m.status!=='moving'?'短收待查':eta>due?'在途超期':'')})
   }
  }
  const bins=stocks.filter(row=>!row.reason)
  const sources=(at,keep)=>bins.flatMap(r=>{
   const skip=Math.min(r.free[at],keep)
   keep-=skip
   return r.free[at]>skip?[{id:r.id,unit:r.unit,qty:r.free[at]-skip}]:[]
  })
  const here=sources(to,a.aside),there=sources(1-to,a.keep)
  const haulOk=s.day+a.haul<=due
  const arriving=moving.filter(x=>!x.why),work=pending.filter(x=>!x.why)
  const byKind=[here,arriving,work,haulOk?there:[]]
  const quantities=byKind.map(rows=>sum(rows.map(x=>x.qty)))
  return {stocks,moving,pending,flags,byKind,quantities,haulOk,local:sum(bins.map(v=>v.free[to])),donor:sum(bins.map(v=>v.free[1-to]))}
 }
 function capacity(s,c,a,need){
  const maker=P.suppliers[a.vendor],start=s.day+maker.days+a.late,end=a.due-(a.to?a.haul:0)
  const days=[],slots=[]
  let left=need?Math.max(need,maker.minimum):0
  for(let day=start;day<=end;day++){
   const free=P.available(s,a.line,day)
   const n=Math.min(free,left)
   days.push({day,free,n})
   if(n){slots.push({day,n});left-=n}
  }
  const made=sum(slots.map(v=>v.n))
  const qty=made>=maker.minimum?made:0
  const d={...c.d,lots:lots(a.sku,qty),due:end}
  const quote=qty?P.quote(d,a.vendor):null
  const budget=quote&&OfficeBudget.extra(s,c,quote.total)
  const wait=OfficeBudget.waiting(s)[c.d.shape]
  const risk=!need?'调货后已足够':!qty?(start>end?'最早到仓 D'+(start+(a.to?a.haul:0))+'，赶不上本场':'余量不足起订 '+maker.minimum+' 件'):
   s.cards.length>=80?'本账套已经有 80 个款批':OfficeRevision.superseded(c)||quote.risk||budget?.error||
   (budget&&budget.remaining<wait?'计入待审委托后，品类额度不足':'')
  return {maker,start,end,days,slots:qty?slots:[],qty,quote,budget,wait,risk,d}
 }
 function estimate(a,price,n,cost,move){
  const returns=Math.round(n*a.returns/100),damage=Math.round(returns*a.damage/100)
  const kept=n-returns,net=price*kept,fees=n*B.stores[a.store][1],ads=n*a.ads
  const ship=Math.ceil(n/a.perBox)*1200+Math.ceil(returns/a.perBox)*800
  const used=n?Math.round(cost*(kept+damage)/n):0,keptCost=n?Math.round(cost*kept/n):0
  return {returns,damage,net,fees,ads,ship,used,keptCost,contribution:net-fees-ads-ship-used-move}
 }
 function project(s,c,a){
  validate(s,c,a)
  const view=supply(s,c,a),x=view.quantities
  const allowance=OfficeHorizon.allowance(s)
  const price=c.production.channels[a.store]?.price||c.d.price
  const need=Math.max(0,a.goal-sum(x))
  const line=capacity(s,c,a,need)
  const peer=s.cards[a.other-1]
  const peerCost=peer&&(peer.purchase?.unit||P.quote(peer.d,a.vendor).unit)
  const opportunity=peer?Math.max(0,estimate(a,peer.d.price,a.lost,peerCost*a.lost,0).contribution):0
  function plan(choice){
   const extra=choice===2?line.qty:0
   const group=[...view.byKind,extra?[{id:0,qty:extra,unit:line.quote.unit}]:[]]
   const picks=[],moves=[]
   let left=a.goal,cost=0
   const parts=group.map((rows,k)=>{
    let total=0
    if(choice===3||k===3&&!choice)return 0
    for(const r of rows){
     const n=Math.min(left,r.qty)
     if(!n)continue
     if(k===3)moves.push({id:r.id,qty:n})
     picks.push({id:r.id,k,n})
     total+=n;left-=n;cost+=n*r.unit
    }
    return total
   })
   const covered=a.goal-left,loss=extra?opportunity:0
   const move=(parts[3]+(a.to?parts[2]+parts[4]:0))*a.shipping
   const money=estimate(a,price,covered,cost,move)
   const contribution=money.contribution-loss,commit=extra?line.quote.total:0
   const cash=commit+move+money.ads+money.ship
   const risk=choice===3?'':choice===2&&line.risk?line.risk:choice===1&&!parts[3]?'没有新增可调量':!covered?'暂无可供量':
    cash>a.cash?'新增资金超限':allowance!==null&&cash>allowance?'超出 13 周资金余量':contribution<0?'预计全公司贡献为负':''
   return {choice,parts,covered,gap:left,moves,picks,extra,slots:extra?line.slots:[],move,loss,commit,contribution,cash,price,risk,money}
  }
  const options=labels.map((_,i)=>plan(i))
  const best=options.filter(v=>!v.risk).sort((x,y)=>y.contribution-x.contribution||x.cash-y.cash||x.choice-y.choice)[0]
  return {view,line,peer,opportunity,options,best,allowance}
 }
 // Use only the relevant facts for each signature. An unrelated message,
 // media action or another size sale must not invalidate the warehouse check.
 function evidence(s,c,a,v,choice){
  const {stocks,moving,pending}=v.view,plan=v.options[choice]
  const wh=[a.sku,a.to,a.keep,a.aside,a.transit,a.haul,a.due,stocks,moving,plan.moves]
  const plant=[a.due,pending,plan.extra,plan.parts[2],plan.extra?[a.vendor,a.line,a.late,v.line.days]:null]
  const finance=[a.store,a.cash,a.ads,a.returns,a.damage,a.shipping,a.perBox,a.lost,a.other,a.goal,choice,v.allowance,
    plan.parts,plan.money,plan.cash,plan.contribution,plan.risk,plan.price,plan.extra?[v.line.budget?.available??null,v.line.wait]:null]
  return [wh,plant,finance]
 }
 // Three channel bits and eight warehouse/size bits are enough to tell
 // whether this combination was ever available on an operating day.
 function reach(s,c){
  if(!c?.production)return
  const active=B.stores.reduce((mask,_,i)=>mask|(OfficeBook.catalog(c,i)?1<<i:0),0)
  const free=active&&!blocked(c)?B.depots.flatMap((_,i)=>B.available(c.production,i)).reduce((mask,n,k)=>mask|(n?1<<k:0),0):0
  const last=c.reach?.at(-1)
  if(active===(last?.active||0)&&free===(last?.free||0))return
  ;(c.reach??=[]).push({day:s.day,active,free})
 }
 function demand(s,c,a,through=s.day,span=14){
  const start=Math.max(1,through-span+1),bit=1<<a.store,skuBit=1<<(4*a.to+a.sku)
  const curve=Array.from({length:through-start+1},(_,k)=>({day:start+k,available:false,listed:false,orders:[],qty:0,units:0,event:false}))
  for(const v of family(s,c)){
   if(!v.production)continue
   const days=v.reach||[]
   const campaign=new Set(v.shows.flatMap(h=>h.links.filter(x=>!x.ask).map(x=>x.id)))
   for(const m of s.meetings)for(const x of m.orders)if(x.id===v.id)campaign.add(x.order)
   for(const [i,r] of days.entries()){
    if(!(r.active&bit))continue
    const end=Math.min(through,days[i+1]?.day??s.day)
    for(let day=Math.max(start,r.day);day<=end;day++){
     const d=curve[day-start];d.listed=true
     if(r.free&skuBit)d.available=true
    }
   }
   for(const [i,r] of v.refs.entries()){
    const o=v.production.orders[i],day=s.events[r.link.seq-1].day
    if(day<start||day>through||o.status==='void'||o.store!==a.store||!o.allocation[a.to][a.sku])continue
    const d=curve[day-start],row=OfficeLines.allocate(v,o,false).find(x=>x.sku===a.sku)
    const weights=o.allocation.map(lots=>lots[a.sku]),units=weights[a.to]
    const qty=OfficeLines.share(row.kept,weights)[a.to]
    const promo=!!(r.promo||o.cut||campaign.has(o.id))
    const pending=!!o.claim||!!OfficeBook.hasCase(v,o.id)||!OfficeLines.signed(o)
    d.available=d.listed=true;d.qty+=qty;d.units+=units;d.event||=promo
    d.orders.push({id:v.id,order:o.id,day,qty,units,ref:r.ref,promo,pending,mixed:weights.every(Boolean)&&qty!==units})
   }
  }
  const open=curve.filter(r=>r.available),regular=open.filter(r=>!r.event),orders=curve.flatMap(r=>r.orders)
  const days=open.length,sold=sum(open.map(r=>r.qty)),empty=curve.filter(r=>r.listed&&!r.available).length
  const project=list=>list.length?Math.min(240,Math.ceil((a.due-s.day)*sum(list.map(r=>r.qty))/list.length)):0
  const weights=open.map(r=>r.day-start+1)
  const recent=days?Math.min(240,Math.ceil((a.due-s.day)*sum(open.map((r,i)=>r.qty*weights[i]))/sum(weights))):0
  return {orders,days,sold,curve,empty,normal:project(regular),baseline:regular.length,forecast:project(open),recent}
 }
 // Cut the journal before the first date change past the boundary. A
 // later cancellation or refund must not rewrite a historical forecast.
 function backtest(s,c,a,span,through,guess){
  must([1,3,7].includes(span)&&int(through,span+1,s.day-1),'请选择已有历史样本且已结束的观察区间。')
  must(int(guess,0,240),'人工估计应为 0 至 240 件。')
  const before=through-span
  function until(day){
   const n=s.events.findIndex(e=>e.op==='tick'&&e.d.until>day)
   must(n>=0,'请选择已经结束的营业日。')
   const snap=OfficeBook.at(s,n)
   snap.day=day
   return snap
  }
  const past=until(before),lot=past.cards[c.id-1]
  must(lot&&sameGroup(c,lot),'预测日尚无本款版本，请选更晚的日期。')
  const sample=demand(past,lot,{...a,due:through})
  must(sample.days,'此前 14 天没有可售样本，请换渠道、仓库、尺码或调整日期。')
  const then=until(through)
  const first=demand(then,lot,a,through,span)
  const now=demand(s,c,a,through,span)
  const pending=now.orders.filter(v=>v.pending).length
  const score=first.days===span&&now.days===span&&!pending
  const guesses=[['人工估计',guess],['可售日均值',sample.forecast],['近期加权',sample.recent],['不含活动日',sample.baseline?sample.normal:null]]
  const rows=guesses.map(([label,n])=>({label,n,error:score&&n!==null?n-now.sold:null}))
  return {before,through,span,sample,first,now,pending,score,rows}
 }
 return {labels,standard,holds,slots,validate,project,supply,evidence,estimate,reach,demand,backtest,sameGroup,family,peers,lots,blocked}
})()
