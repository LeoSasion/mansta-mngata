// A suggested exercise is a prospective journal entry, never a second path
// for modifying the books. The planner only advances a disposable copy.
const OfficeCoach=(()=>{
 const O=OfficeBook,B=SeasonBook,P=OfficeProduct,D=OfficeData,Q=OfficeQuality,R=OfficeRouting
 const {sizes,money}=OrderBook
 const options=(key,text,next=[])=>({key,text,next})
 const action=(s,c,label,to,why,op,d={},by,alternates=[])=>({
  id:c?.id||0,label,to,why,cmd:O.command(s,c?.id||0,op,d,by),alternates})
 const stop=(c,label,to,why)=>({id:c?.id||0,label,to,why})
 const closeDoc=p=>p.status==='review'?'复核方向与金额':'沿 '+p.serial+' 回查原流水'
 function vendor(s,c){
  const X=OfficePartner,po=c.po,notice=X.traveling(c)[0],issue=X.disputed(c)[0],to='supplier:'+c.id
  const patch=(title,why,op,d)=>action(s,c,title,to,why,op,d)
  if(po.state==='sent')return patch('工厂确认交期','以最新预期日期为交货日。','promisePO',{eta:Math.max(c.expected,s.day),note:'模拟核对库存和交期后按此日到料。'})
  if(po.state==='review'){
   const pass=X.current(c).eta>=s.day
   return patch('复核工厂交期',pass?'同意本次供货日，释放已冲突的预排。':'承诺已过期，退回重报。','decidePO',{pass,note:pass?'已核对计划窗口。':'请按最新日期确认。'})
  }
  if(issue){
   if(issue.state==='question')return patch('确认差异数量',X.items(c,issue.short),'answerPO',{no:issue.n,accept:true,note:'按退供和短收差额等量补发。'})
   if(!issue.agreed)return stop(c,'采购与工厂有异议',to,'请核对实物和供应商说明，再约定补发日期。')
   return patch('确认补料日','等量补发，不重复计入采购成本。','settlePO',{no:issue.n,eta:s.day+1,note:'次日补送已确认的物料缺口。'})
  }
  if(notice){
   if(s.day<notice.eta)return action(s,null,'推进到 D'+notice.eta,to,'到达发货通知的预计验收日。','tick',{until:notice.eta})
   return patch('按通知验收',notice.roll+' · 本次按全部收齐演练。','arrival',{roll:notice.roll,arrived:notice.qty,bad:B.zero()})
  }
  return patch('发出剩余物料','已扣除在途量，本次按剩余量全部发出。','advisePO',{qty:X.remaining(c),eta:Math.max(s.day,c.expected)})
 }
 function inFactory(s,c){
  const a=(area,label,why,op,d)=>action(s,c,label,area+':'+c.id,why,op,d)
  const wait=(until,reason)=>action(s,null,'推进到 D'+until,'plan:'+c.id,reason,'tick',{until})
  const sample=()=>{
   const size=OfficeTrial.current(c)?.sku??OfficeVoice.source(s,c)?.sku??(c.d.lots[1]?1:c.d.lots.findIndex(Boolean))
   return {actual:P.grade(c.d,size),size,visual:0}
  }
  if(OfficeMaking.dueRolls(s,c).length)return stop(c,'请先验布','making:'+c.id+':cloth','本批已启用逐卷验布，请核对染缸与实测结果。')
  if(c.po&&c.stage==='buy')return vendor(s,c)
  switch(c.stage){
   case 'draft':return a('design','发出样衣','将当前版型、配色和规格交给质检。','sample')
   case 'sample':return a('design','核验样衣','以实测与规格一致、外观合格为本次模拟结果。','measure',sample())
   case 'revise':return a('design','交回修订样衣','按退修记录重新打样，不改动原封样要求。','remake',{reason:'已根据量体差异调整纸样，重新试制。'})
   case 'proof':return OfficeTrial.pending(c)?stop(c,'等待试穿回验','tryout:'+c.id,'请品质岗实测叠穿和活动余量，再决定是否退修。'):a('design','冻结样衣规格','样衣达标后封样，交采购核价。','seal')
   case 'cost':{
    const offers=P.suppliers.map((v,i)=>P.quote(c.d,i)).filter(q=>!q.risk)
    const viable=offers.map(q=>({q,p:P.recommendations(s,{...c,purchase:q,expected:s.day+q.vendor.days})[0]})).filter(v=>v.p)
    const cheapest=viable.sort((x,y)=>x.p.late-y.p.late||x.q.total-y.q.total)[0]?.q
    if(!cheapest)return stop(c,'需要调整款式预算','supply:'+c.id,'没有同时满足起订量、底价和交期容量的委托。请重新核对规格与预算。')
    return a('supply','送审采购价','优先少延期，再比较同等交期的整批成本。','request',{vendor:cheapest.v})
   }
   case 'quote':{
    const v=OfficeBudget.extra(s,c,c.request.total)
    if(v?.error)return stop(c,'请先调剂额度','budget',v.error)
    return a('supply','签发生产委托','本批 '+P.qty(c)+' 件，承诺成本 '+money(c.request.total)+'。入库后生成应付。','approve')
   }
   case 'buy':
   case 'first':
    if(!c.plan){
     const p=P.recommendations(s,c)[0]
     if(!p)return stop(c,'手动安排产能','plan:'+c.id,'当前日历下无可用工位。')
     return a('plan','分配生产工位',P.lines[p.line][1]+' 最早可在 D'+p.end+' 完工。','plan',{line:p.line,start:p.start,note:p.late?'确认顺延 '+p.late+' 天，更新交期。':'按最早完工排产。'})
    }
    if(c.stage==='buy'){
     if(s.day<c.expected)return wait(c.expected,'样例按供应商预计到料日收货，同时推进全公司营业日。')
     return a('supply','登记余料到齐','本次模拟按未清数量收齐，前次退供记录继续保留。','arrival',{arrived:P.short(c),bad:B.zero(),roll:O.unique(s,'roll')})
    }
    if(OfficeMaking.dueRolls(s,c).length)return stop(c,'待逐卷验布','making:'+c.id+':cloth','须按本批实测门幅、缩水与色卡判定，不能代填。')
    if(s.day<c.plan.slots[0].day)return wait(c.plan.slots[0].day,'物料已齐套，等待工位可用。')
    return a('plan','检查首件','以本次首件实测达标为前提，放行本批生产。','first',sample())
   case 'adjust':return a('plan','纠正首件偏差','复核工艺后重新送检。','adjust',{reason:'校准针距与缝份并重新送首件。'})
   case 'sew':
   case 'inspect':{
    if(c.room){
     const next=OfficeWorkshop.next(s,c)
     if(next)return a('floor',...next)
     const waitWork=OfficeMaking.open(c)[0]
     if(waitWork)return stop(c,'外发件待收','floor:'+c.id+':'+waitWork.no,'按本扎实收数量检验并处理不良件。')
     const day=c.room.ties.find(t=>!t.opened)?.day
     return day>s.day?wait(day,'按扎单推进到下一生产日。'):stop(c,'核对扎单','floor:'+c.id,'请核对各扎进展与本日额度。')
    }
    if(c.repair)return a('plan','复验返修件','模拟全部修复合格，复检不会重复计算产量。','repair',{qty:c.repair,failed:0})
    const qty=P.releasable(s,c)
    if(!qty)return wait(P.dateSlot(c).day,'已报完可用产能，进入下一排产日。')
    return a('plan','按排程报工','仅申报已到营业日的额度，假设本次无新增返修。','report',{qty,bad:0})
   }
   case 'inbound':return OfficeRevision.waiting(c)?stop(c,'核对旧版版签','revision:'+c.id,'旧版成衣须先由质检按整批核对版签。'):
    a('stock','按四码验收入库','成衣入华东总仓，同时登记一笔整批应付。','receive',{lots:c.d.lots})
  }
 }
 function quality(s,c){
  const t=c.production,key=Q.checks(c)[0]?.[0]||6
  const a=(label,why,op,d)=>action(s,c,label,'trace:'+c.id,why,op,d)
  if(key===1)return a('回查原料来源','关联本批到料与检测记录。','investigate',{note:'按到料单与留样核对原批次。'})
  if(key===2){
   const at=B.depots.findIndex((_,i)=>!Q.checked(c,i))
   return a('复点'+B.depots[at],'正常区和隔离区按实存相符演练。','verifyBin',{at,stock:t.stock[at],aside:t.hold[at]})
  }
  if(key===3)return a('模拟顾客回访','只记录模拟回访，无消息外发。','inform',{id:Q.uninformed(c)[0].id,note:'已核对批次并告知顾客复查方式。'})
  if(key===4)return a('登记纠正措施','保留上次不合格记录，补正后再抽检。','correct',{note:'已隔离问题件并完成工艺纠正。'})
  if(key===5)return a('复查留样','本次模拟抽检全部合格，仍须主管放行。','labTest',{checked:Math.min(10,P.qty(c)),bad:0,note:'留样与工艺单复核通过。'})
  return a('核准恢复发运','复点、抽检和回访齐全，恢复原渠道和订单。','clearLot',{pass:true,note:'已核准两仓实物和抽检记录。'})
 }
 function handleOrder(s,c,o){
  const t=c.production,id=o.id,m=O.hasCase(c,id),a=o.claim,ref=O.refOf(c,id)
  const next=(label,why,op,d={},area='service',alts=[])=>action(s,c,label,area+':'+c.id+':'+id,ref+' · '+why,op,{id,...d},undefined,alts)
  if(m){
   const {sku,qty,to,reason}=m
   if(m.kind){
    const from=B.depots.findIndex((_,i)=>B.available(t,i)[to]>=qty)
    if(from<0)return stop(c,'换码备货不足','service:'+c.id+':'+id,'请选择调拨或记录缺货协商结果。')
    return next('预留换码库存',B.depots[from]+' 预留 '+sizes[to]+' 码 '+qty+' 件。','exchange',{sku,qty,to,from})
   }
   return next('受理顾客退件','按原申请的尺码和数量受理。','claim',{sku,qty,reason})
  }
  if(a){
   switch(a.stage){
    case 'return':return next('登记退件验收','假设退回商品完好，收回总仓。','take',{at:0,good:a.qty},'service',[options('隔离','整批暂入隔离区',['take',{id,at:0,good:0}])])
    case 'review':return next('按原单核准退款','核实实付，申请 '+money(a.expected)+'。','refund',{amount:a.expected})
    case 'sent':
    case 'unknown':return next('原号查回退款','按 '+a.serial+' 查回，当前方案假设已有成功回执。','confirm',{},'service',[options('查无入账','收到明确失败回执，退回复核',['bounce',{id}])])
    case 'dispatch':return next('换码补发','释放原预留，扣减新码实存。','reship')
    case 'stalled':return next('查回换码包裹','模拟已重新取得在途轨迹。','swapFind')
    case 'replacement':return next('补发签收','按新码送达记录确认收货。','custSwap')
   }
  }
  const b=o.boxes.find(v=>v.state!=='signed')
  if(b){
   const at=b.at
   if(b.state==='held'){
    const picked=O.pickState(c,o,at)
    const sku=b.lots.findIndex((n,i)=>n>picked[i])
    if(sku>=0)return next('核对条码并拣货',B.depots[at]+' · '+sizes[sku]+' 码未拣 '+(b.lots[sku]-picked[sku])+' 件。','pick',{at,sku,qty:b.lots[sku]-picked[sku],code:P.sku(c,sku)},'ship')
    return next('核对包裹发运',B.depots[at]+' 已拣齐，发货后还需回传。','ship',{at},'ship')
   }
   if(b.state==='stalled')return next('查回滞留件','假设承运方已找到包裹，恢复在途。','locate',{at},'ship')
   return next('确认签收','模拟顾客收到 '+B.depots[at]+' 的包裹。','custSign',{at},'order',[options('包裹滞留','记录未达异常',['delay',{id,at}])])
  }
  const group=OfficeGroup.entry(s,c,o.id)
  if(group&&!group.r.accept)return stop(c,'等待团体客户验收',OfficeGroup.route(group.x),'请在原报价中确认实物、版次、数量与收款账期。')
  if(o.status==='signed')return next(o.adjustment?'核准跨期补扣':'核对渠道账单','按净销减费用和运费核对，新增结算金额 '+money(B.due(t,o))+'。','bill',{amount:B.due(t,o)},'order')
 }
 function sales(s,c,mode){
  if(Q.active(c))return quality(s,c)
  if(c.groupHold)return stop(c,'团体专批待交付',OfficeGroup.route(OfficeGroup.find(s,c.groupHold)),'这批货由客户预留，先核对团购渠道和分批交付。')
  const t=c.production
  const next=(area,label,why,op,d,k,alts=[])=>action(s,c,label,area+':'+c.id+(k?':'+k:''),why,op,d,undefined,alts)
  const done=t.closed,proof=c.proofs.at(-1),cut=OfficeMedia.latest(c)
  if(done)return
  if(t.count)return t.count.diff?
   next('books','申请复点','保留差异凭证，先解锁再核对实物。','recount'):
   next('books','核准本批结账','核对库存、净现金与贡献后锁定本期。','close')
  const open=O.opened(c)[0]
  if(open){
   const {id,state,no}=open,op=state==='unknown'?'poll':'push'
   if(state==='failed')return next('relay','复核失败请求',no+' 已收到明确失败回执，登记修正后允许重试。','redo',{id,note:'模拟补正失败原因并核对原单。'},id)
   return next('relay',state==='unknown'?'原号回查':'确认模拟回传',no+' · '+open.type+'，以收到成功回执演练。',op,{id,result:'success'},id,
    [options('明确失败','记录失败，下一步需复核后重发',[op,{id,result:'failed'}]),...(state==='ready'?[options('超时','保持待查，禁止重复提交',[op,{id,result:'unknown'}])]:[])])
  }
  for(const m of t.moves)if(B.sum(m.left)){
   const id=t.moves.indexOf(m)+1
   return m.status==='short'?next('stock','查回调拨差额','按本次余量全部查回演练。','recover',{id}):next('stock','签收调拨','按全部在途数量收货。','arrive',{id,qty:m.left})
  }
  for(const o of t.orders){
   if(o.status==='void'||o.status==='done'&&!O.hasCase(c,o.id))continue
   const item=handleOrder(s,c,o)
   if(item)return item
  }
  for(const [at,row] of t.hold.entries()){
   const sku=row.findIndex(Boolean)
   if(sku>=0){
    const d={at,sku,qty:row[sku]}
    return next('stock','隔离件复验','假设返修达标，按原仓和原码放回可售。','salvage',d,0,[options('报损','无法修复，按成本确认损耗',['scrap',d])])
   }
  }
  if(cut?.state==='pending')return next('media','复核上新短片','按对应商品图和卖点逐帧核对后通过。','checkCut',{id:cut.id,pass:true,note:'分镜与送审商品资料一致。'})
  if(proof?.state==='pending')return next('content','复核商品说明','本次演练按封样、尺寸、面料一致通过。','proof',{pass:true,advice:'封样与商品页已核对。'})
  const price=t.channels.find(v=>v.status==='review')
  if(price)return next('content','核准渠道价','复核报价与封样素材，生成待回传上架单。','list',{store:price.store})
  const promo=OfficePromo.blocking(s,c)[0]
  if(promo){
   if(OfficePromo.state(s,c,promo)==='pending')return stop(c,'请复核活动方案','promo:'+c.id+':'+promo.id,'活动权益和价格需人工确定。')
   return stop(c,'本期活动仍在进行','promo:'+c.id+':'+promo.id,'确认是否仍需接单，结束活动后再进行盘点。')
  }
  const live=t.channels.find(h=>O.catalog(c,h.store))
  if(!live&&!t.orders.length&&mode!=='close'){
   if(proof?.state!=='ok')return next('content','生成商品资料','以本版的款名、颜色、用料和实测规格生成送审草稿。','copy',O.copyDefaults(c.d))
   return next('content','提报品牌店报价','按款式档案中的定价和底价申请上架。','publish',{store:0,price:c.d.price,floor:c.d.floor})
  }
  const fresh=t.periods.length&&t.trail.length===t.periods.at(-1).last+1
  if(live&&(!t.orders.length||fresh)&&mode==='sell'){
   const free=B.sellable(t),sku=free[1]?1:free.findIndex(Boolean)
   if(sku>=0){
    const items=B.zero()
    items[sku]=1
    return next('shop','发起一件试购','在 '+B.stores[live.store][0]+' 按当前商品价选 '+sizes[sku]+' 码。仅在此账套锁库。','custBuy',{items,ref:O.unique(s),store:live.store,first:0,mode:0,ads:0,cut:0},live.store)
   }
  }
  for(const [i,d] of t.cash.docs.entries())if(d.left){
   const doc=i+1,p=d.pending
   if(!p)return next('cash','登记剩余'+(d.sign>0?'应收':'应付'),d.party+' · '+money(d.left)+'，生成新的模拟流水待复核。','pay',{doc,amount:d.left,serial:O.unique(s,'cash'),sign:d.sign},doc)
   const review=p.status==='review'
   return next('cash',closeDoc(p),p.serial+' · '+money(p.amount)+'，'+(review?'复核通过后等待原流水回执。':'本方案按原号查得成功回执演练。'),review?'release':'post',{doc,row:p.id},doc,
    [options(review?'退回出纳':'查无入账',review?'退回复核意见':'模拟明确未入账，保持原应收付',[review?'rejectCash':'fail',{doc,row:p.id}])])
  }
  if(fresh)return stop(c,'已结转到新一期','orders:'+c.id,'本期没有新业务，在售渠道可试购或按原单办理退件。')
  return next('books','实盘两仓四码','本次以账实相符演练。发生差异时请打开盘点单逐码修改。','count',{east:t.stock[0],south:t.stock[1]})
 }
 function customer(s,c){
  for(const lead of c.leads){
   const id=lead.id,to='consult:'+c.id+':'+id
   if(['finished','ordered','answered'].includes(lead.status))continue
   const info=OfficeConsult.insight(c,lead,s)
   if(lead.status==='assigned')return stop(c,'请协查售前问题',to,'请由'+O.roles[lead.who]+'根据实际问题给出核对依据。')
   return action(s,c,'答复售前问题',to,info.proof,'response',{id,note:info.body.slice(0,160)})
  }
  for(const v of c.voice){
   const {id,sku,fix:f}=v,to='voice:'+c.id+':'+id
   const next=(tag,why,op,d)=>action(s,c,tag,to,why,op,{id,...d})
   const label=sizes[sku]+' 码 · '+OfficeVoice.topics[v.topic][0]
   if(v.status==='open')return next('回复顾客反馈',label,'reply',{answer:'谢谢反馈。关于'+sizes[sku]+' 码的'+OfficeVoice.topics[v.topic][0]+'，我们会记录并交由同事核对，欢迎提供更多试穿细节。'})
   if(v.status==='revise')return stop(c,'回复需要修改',to,'请按原退回意见修订店铺答复。')
   if(v.status==='pending')return next('复核店铺答复',v.responses.at(-1).answer,'replyCheck',{pass:true,note:'已核对回复，不含无依据承诺。'})
   if(!f&&(v.stars<=3||v.topic<6)){
    const opt=OfficeVoice.suggest(c,v.topic)
    if(!opt)return next('记录改进方向',label,'watchVoice',{note:'归入版房下次样衣评审，先核对具体反馈。'})
    return next('提出改版目标',label+'，建议 '+P.fields[opt.index]+' 调整到 '+opt.goal+' cm。','improve',{field:opt.index,goal:opt.goal,note:'仅对新版试样，原销售批次继续保留。'})
   }
   if(f?.stage==='proposed'){
    const valid=d=>d[P.axes[f.field]]===f.goal&&d.lots[sku]>0
    const other=s.cards.find(v=>v.parent===c.id&&v.mode===3&&v.stage==='draft'&&!v.fromVoice&&v.updated>f.seq&&valid(v.d))
    if(!other){
     const lots=c.d.lots.map(n=>n?Math.min(n,6):0)
     lots[sku]=Math.max(6,lots[sku])
     const design={...c.d,lots,due:s.day+10,[P.axes[f.field]]:f.goal}
     return {...action(s,{id:s.cards.length+1},'建立反馈试样',to,OfficeVoice.detail(f)+'，按原配码小批试制。','create',{design,mode:3,parent:c.id}),owner:c.id}
    }
    return next('将反馈挂到新版',P.key(other)+' · '+OfficeVoice.detail(f),'adopt',{target:other.id})
   }
   if(f?.stage==='draft'&&s.cards[f.target-1]?.sealed)return next('按原尺码回验',OfficeVoice.detail(f),'validateFix',{note:'复核原反馈尺码的实测值与改进方向。'})
  }
 }
 function handoff(s,focus){
  const mine=id=>!focus||focus===id
  for(const j of s.jobs)if(mine(j.card)){
   const c=s.cards[j.card-1]
   const next=(label,why,op,d,by)=>({...action(s,c,label,'dispatch:jobs',why,op,{job:j.seq,...d},by),raw:'job:'+j.seq})
   if(j.status==='new')return next('接手跟办 #'+j.seq,j.note,'takeJob',{},j.to)
   if(j.status==='working'){
    const p=R.evidence(s,j)[0]
    if(p)return next('跟办回报 #'+j.seq,'关联 #'+p.seq+' '+p.label+'，交主管查看。','finishJob',{proof:p.seq},j.to)
   }
   if(j.status==='done'&&!j.verified)return next('验收跟办 #'+j.seq,'已关联业务凭证 #'+j.proof+'，主管核对。','reviewJob',{pass:true,reason:'原任务与处理单已核对。'})
  }
  const n=s.notes.find(v=>!v.seen&&mine(v.card))
  if(n)return {...action(s,s.cards[n.card-1],'签收留言','todo',n.note,'ack',{n:n.seq},n.to),raw:'note:'+n.seq}
 }
 function suggestions(s,focus=0,mode='sell'){
  const first=handoff(s,focus)
  const list=focus?s.cards.filter(c=>c.id===focus):[...s.cards].sort((a,b)=>a.d.due-b.d.due||a.id-b.id)
  const items=[]
  for(const c of list){
   if(c.retired&&!c.purchase)continue
   try{
    const v=c.production?(Q.active(c)?quality(s,c):customer(s,c)||sales(s,c,mode)):inFactory(s,c)
    if(v){v.owner=c.id;items.push(v)}
   }catch(err){items.push(stop(c,'需手工处理',D.link(c),err.message))}
  }
  const weight=v=>v.cmd?.op==='tick'?100000+v.cmd.d.until:v.cmd?0:200000
  items.sort((a,b)=>weight(a)-weight(b))
  if(first)items.unshift(first)
  return items
 }
 function alternate(s,v,i){
  if(!(i>=0))return v
  const alt=v.alternates[i]
  const [op,d]=alt.next
  return {...v,label:alt.key,why:alt.text,cmd:O.command(s,v.id,op,d)}
 }
 const origin=s=>[s.day,s.rows.length]
 function sample(s,v,i=-1){
  const proposal=alternate(s,v,i)
  const copy=O.perform(s,[proposal.cmd])
  return {copy,proposal}
 }
 function plan(s,focus=0,mode='sell',limit=240){
  let copy=structuredClone(s)
  const base=origin(s),steps=[]
  let halted=null
  for(let i=0;i<limit;i++){
   const choices=suggestions(copy,focus,mode)
   if(!choices.length)break
   let ok=false
   for(const item of choices){
    if(!item.cmd){halted=item;break}
    // Always use the same permission and quantity checks as the underlying UI.
    try{
     const row=O.record(copy,structuredClone(item.cmd))
     steps.push({...item,row})
     ok=true;halted=null;break
    }catch(err){
     copy=O.at(copy,base[1]+steps.length)
     halted={...item,why:err.message}
    }
   }
   if(!ok)break
  }
  return {copy,steps,base,halted}
 }
 return {suggestions,sample,plan}
})()
