(()=>{
 const U=OfficeUI,O=OfficeBook,P=OfficeProduct
 const {one,all,e,btn,go,ico,hint,actions,pair,title,heading,page,command,step,ask,navigate}=U
 // Completion is derived from posted receipts after the chosen starting
 // situation. Merely visiting a worksheet never counts as doing the work.
 const scenario=k=>U.sceneLabels[U.scopes.indexOf(k)]
 const op=(what,to,how,key,check=()=>true)=>({what,to,how,key,ops:key.split(' '),check})
 const approved=d=>d.pass
 const lessons=[
  ['launch','blank',1,'从图纸到封样','新款研发','自己建立第一张款式单，查看放码、工艺和封样记录。','design:1',[
   op('建款','new','选版型、颜色和配码，填写首单款号与交期。','create'),
   op('送样','design:1','核对正反面和尺码表，再提交样衣。','sample'),
   op('实测','design:1','录入四项成衣尺寸。超差时可返修、改稿后重新送样。','measure'),
   op('封样','design:1','比对实测值，主管确认封样，查看报价入口。','seal')]],
  ['factory','day',4,'追回短到的 25 米','物料交付','弧光夹克面料未齐。与工厂约定到料日，把排期交回计划岗。','plan:4',[
   op('发委托','supplier:4','核对短到面料和前次到料，发出工厂委托。','issuePO'),
   op('报交期','supplier:4','以工厂身份报出补送日期。','promisePO'),
   op('审交期','supplier:4','计划岗确认交期。可先退回，再由工厂改报。','decidePO',approved),
   op('发物料','supplier:4','按缺口发货，可拆成两张通知单。','advisePO'),
   op('收齐','supplier:4','到预约日后逐单验收。短收需协商补发，直到所有物料齐套。','arrival',(_,c)=>c.po?.state==='complete')]],
  ['lot','day',1,'这批盘扣能放行吗？','批次追溯','质量暂停时，店铺、订单和仓库同时受限。处理完异常再恢复可售。','stock:1',[
   op('暂停','trace:1','从面辅料批号发起质量暂停，记录扣件松脱。','quarantine'),
   op('核仓','trace:1','查材料去向，分别核对两仓的实存与隔离量。','verifyBin',(_,c)=>[0,1].every(k=>OfficeQuality.checked(c,k))),
   op('追溯','trace:1','登记供方调查结果，通知受影响的已发订单。','inform',(_,c)=>!!OfficeQuality.current(c)?.messages.length),
   op('抽检','trace:1','抽检并登记结果。有次品时先纠正，再复检。','labTest',d=>!d.bad),
   op('放行','trace:1','检查采购、仓配、客服和复检凭证，主管放行。','clearLot',approved)]],
  ['reel','day',1,'让商品短片出现在店铺','视觉上新','三镜剪辑、送审、上架回传。切到顾客视角看实际展播。','shop:1:0',[
   op('剪辑','media:1','调整画幅、顺序和字幕，拖动画面主体，提交分镜。','cut'),
   op('复核','media:1','逐镜核对文案和封样资料，确认通过。','checkCut',approved),
   op('展播','media:1','把通过的短片送到品牌店。','placeCut',d=>d.store===0),
   op('查回','relay:1','找到展播回执。可先选结果未知，再按原号查回成功。','push poll',(_,c)=>!!OfficeMedia.present(c,0))]],
  ['discount','day',1,'一张券能发多少件？','活动试购','设定活动限量和投放费用，财务守住底价，顾客下单后扣减名额。','promo:1',[
   op('试算','promo:1','为品牌店设置立即生效的限量优惠，检查底价。','promote',d=>d.store===0),
   op('核准','promo:1','财务复核。低于底价先退回，再按底价重新提交。','vetPromo',(d,c)=>d.pass&&c.promos[d.id-1]?.store===0),
   op('抢购','shop:1:0','在品牌店选一件加入购物袋，核对活动价后直接结算。直播订单单独核对。','custBuy',(d,c)=>d.store===0&&!!c.refs.at(-1)?.promo)]],
  ['talk','day',1,'把防水疑问交给质检','咨询转单','从顾客提问开始，用一条可追溯的资料回复促成订单。','consult:1',[
   op('提问','shop:1:0','在商品页发起咨询，选择防水与检测报告问题。','inquiry'),
   op('转交','consult:1','转交质检，请同事核对检测资料。','refer'),
   op('回证','consult:1','写明能查到的材料，缺少证明时据实说明。','evidence'),
   op('答复','consult:1','参考资料生成建议，编辑后回复顾客。','response'),
   op('转单','consult:1','顾客确认尺码与数量，带到结算页并确认订单。','convert')]],
  ['parcel','day',1,'跟着华南的包裹走','拣货发运','同一笔订单分两仓发货。先处理华南仓，另一包仍保留原进度。','order:1:2',[
   op('补拣','ship:1:2:1','扫描余下两个 M 码，核对拣货数。','pick',d=>d.id===2&&d.at===1),
   op('制单','ship:1:2:1','选承运商、核对重量，生成可读回的模拟面单。','bookWay',d=>d.id===2&&d.at===1),
   op('揽收','tracking','可先下载面单，再由运单识别进入揽收出库。','ship',d=>d.id===2&&d.at===1),
   op('签收','tracking','推进物流节点。可先登记滞留、查回在途，再确认签收。','custSign sign',d=>d.id===2&&d.at===1)]],
  ['exchange','swap',1,'上期的 M 码换成 L 码','跨期售后','从原单预留新码，收回旧件再补发，核对新增运费。','cash:1',[
   op('受理','service:1:1','核对顾客的换码诉求，预留 L 码。','exchange'),
   op('收件','service:1:1','核对退件状态，登记旧码入库。','take'),
   op('补发','service:1:1','补发已锁定的 L 码。','reship'),
   op('签收','service:1:1','核对补发物流，确认顾客签收。','custSwap swapSign'),
   op('回传','relay:1','模拟查回换货发运成功结果。','push poll',(d,c)=>d.result==='success'&&c.mail[d.id-1]?.type==='换码补发'&&c.mail[d.id-1].doc===1),
   op('核账','order:1:1','核对运费补扣，登记本期账单。','bill',d=>d.id===1)]],
  ['rating','feedback',1,'胸围偏紧，改版有用吗？','评价改版','把评价落实为新版胸围目标，用原尺码样衣实测回验。','voice:1:1',[
   op('回复','voice:1:1','编辑客服答复，送主管复核。','reply'),
   op('审核','voice:1:1','审核对外答复，只承诺已核实的方案。','replyCheck',approved),
   op('定目标','voice:1:1','登记胸围调整目标，保留顾客原尺码。','improve'),
   op('改版','new:1:3:v1','沿用目标建立新版款式，保留原版账务。','adopt'),
   op('封样','design:2','新版送样，录入实测尺寸后封样。','seal',()=>true),
   op('回验','voice:1:1','按原尺码对比实测和目标，登记验证结论。','validateFix')]],
  ['atelier','day',2,'这扎风衣怎么追到面料？','按扎生产','核对前序返修，拆出尺码工票，到车间按扎领料和报工。','stock:2',[
   op('分扎','floor:2','选择裁剪顺序和每扎上限，确认前序 30 件配码。','splitLot'),
   op('开工','floor:2','从本日工票领扎，按单号查原料来源。','openTie'),
   op('报工','floor:2','按扎登记不良原因，也可把在制扎单按合格报工。','finishTie'),
   op('复检','floor:2','核对转入的返修件，逐扎检查直到全部合格。','inspectTie',(_,c)=>c.repair===0),
   op('入库','stock:2','办完剩余工票，按配码验收全部成衣。','receive')]],
  ['words','day',1,'上新标题该保留哪一版？','标题选词','组合工艺词，模拟两组曝光。把选中的新标题送主管复核。','content:1',[
   op('试排','research:1','编辑 B 稿，对比加购，在本次练习中选 B 并保存报告。','study',d=>d.pick===1),
   op('送审','research:1:report','把 B 稿带入上新，核对封样资料后送审。','copy',(d,c)=>c.studies.some(v=>v.input.title===d.title&&v.input.pick===1)),
   op('复核','content:1','确认内容与款式一致，审核新版。渠道仍需重新上架。','proof',approved)]],
  ['team','day',4,'让采购带着凭证回来','跨岗接单','在独立副本补收面料，再核对增量并由原账套验收。','dispatch:jobs',[
   op('接单','handoff:120','选跟办单 #120，在本页模拟接单。在副本中接单并办理，回到主账后核对进度。','takeJob',d=>d.job===120),
   op('补收','supply:4','核对差额，登记剩余 25 米到料。','arrival'),
   op('回报','handoff:120','在接单副本关联凭证，回原账核对增量。从示范接手的可直接关联凭证并回报。','finishJob',d=>d.job===120),
   op('验收','handoff:120','核实接回的到料凭证，主管验收，查看派工看板。','reviewJob',d=>d.job===120&&d.pass)]],
  ['air','day',1,'限三件，第四件怎么办？','直播试卖','开一场主码试卖，查看限量拦截，再把提问交给客服。','live:1',[
   op('设券','promo:1','在品牌店申报立即生效的优惠，限量 3 件。','promote',d=>d.store===0&&d.limit===3),
   op('核准','promo:1','核对底价，批准 3 件的限量优惠。','vetPromo',(d,c)=>d.pass&&c.promos[d.id-1]?.store===0&&c.promos[d.id-1]?.limit===3),
   op('接入','live:1:0:1','选主码集中，核对额度拦截。保留至少一张活动订单和一条提问，再确认接入。','broadcast',(d,c)=>d.store===0&&c.shows.at(-1).links.some(a=>a.ask)&&c.shows.at(-1).links.some(a=>!a.ask&&c.promos[c.refs[a.id-1].promo-1]?.limit===3)),
   op('答疑','consult:1','打开本场的一条提问，查阅依据后回复。','response',(d,c)=>c.shows.some(v=>v.links.some(a=>a.ask&&a.id===d.id)))]],
  ['refund','day',1,'同一笔退款会退两次吗？','退款回查','查回明确失败，按新一轮重新办理，再核对隔离中的退货。','order:1:3',[
   op('查回','service:1:3','本次选择查回失败，先确认前次退款没有成功。','bounce',d=>d.id===3),
   op('重提','service:1:3','复核实付与本次应退，重新申请这一笔退款。','refund',d=>d.id===3),
   op('超时','service:1:3','模拟这笔退款再次超时，留意此时不能重复提交。','timeout',d=>d.id===3),
   op('核实','service:1:3','按本轮原号查回成功，确认只记入一次退款。','confirm',d=>d.id===3),
   op('隔离件','stock:1','查看华东仓隔离的 M 码，复检合格后恢复或记录报废。','salvage scrap',d=>d.at===0&&d.sku===1)]],
  ['ledger','day',1,'剩余的回款怎么核销？','分笔核销','先核对回执未明的收款，再核销剩余金额，回日报查变动。','daily:1:5:cash',[
   op('查回','cash:1:2','对未明的半笔收款选择原号查回入账，核对剩余待收。','post',d=>d.doc===2),
   op('登记','cash:1:2','核对剩余金额，选择全部余额。按本次流水号登记。','pay',d=>d.doc===2),
   op('复核','cash:1:2','财务核对金额与方向后通过复核。此时尚未入账。','release',d=>d.doc===2),
   op('入账','cash:1:2','确认入账，打开日报对照两笔收款和净现金。','post',(d,c)=>d.doc===2&&!c.production.cash.docs[1].left)]],
  ['transfer','day',0,'给追单留出采购额度','预算调剂','核准品类预算后调剂额度，核对调剂前后的公司总额。','budget',[
   op('预算','budget','从建议金额开始，设置品类预算和各渠道目标。','proposeBudget'),
   op('核准','budget','核对已用金额，主管审批预算。','reviewBudget',approved),
   op('调剂','budget','将一部分剩余额度转给追单品类。','proposeBudget'),
   op('再审','budget','确认调出品类仍能覆盖已承诺采购。','reviewBudget',approved)]]
 ]
 const templates=new Map()
 const template=key=>{
  if(!templates.has(key))templates.set(key,O.file(OfficeCases.make(key)))
  return templates.get(key)
 }
 const PREFIX=new WeakMap()
 function aligns(s,scene,origin){
  if(origin!==scene)return false
  const prefix=template(scene).events
  if(!PREFIX.has(s))PREFIX.set(s,new Map())
  const cache=PREFIX.get(s)
  if(!cache.has(scene))cache.set(scene,prefix.length<=s.events.length&&prefix.every((v,i)=>JSON.stringify(v)===JSON.stringify(s.events[i])))
  return cache.get(scene)
 }
 const target=(s,l,step)=>{
  const [key,_,id]=l,c=s.cards[id-1]
  if(key==='air'){
   const v=c?.shows?.find(v=>v.store===0&&v.links.some(a=>a.ask)&&v.links.some(a=>!a.ask&&c.promos[c.refs[a.id-1].promo-1]?.limit===3))
   if(v&&!step)return 'live:1:report:'+v.seq
   if(v&&step?.to==='consult:1')return 'consult:1:'+v.links.find(a=>a.ask).id
  }
  if(key==='ledger'&&!step)return 'daily:1:'+s.day+':cash'
  if(!step)return l[6]
  if(key==='parcel'&&step.to==='tracking'){
   const way=OfficeCarrier.find(c,2,1)
   return way?'tracking:1:'+way.serial:'ship:1:2:1'
  }
  if(key==='talk'&&step.to==='consult:1'&&c?.leads.length)
   return 'consult:1:'+conversation(c).lead.id
  if(key==='exchange'&&step.to==='relay:1'){
   const mail=c.mail.findLast(m=>m.type==='换码补发'&&m.doc===1)
   if(mail)return 'relay:1:'+mail.id
  }
  if(key==='reel'&&step.to==='relay:1'){
   const mail=c?.mail.findLast(m=>m.type==='展播'&&m.doc===0)
   if(mail)return 'relay:1:'+mail.id
  }
  if(key==='rating'&&step.to==='design:2')return 'design:'+(c?.voice[0]?.fix?.target||2)
  return step.to
 }
 // Select a continuous consultation, even if several buyers ask at once.
 function conversation(c){
  const chain=['inquiry','refer','evidence','response','convert']
  const options=c.leads.map(lead=>{
   const proof=[]
   for(const line of lead.lines){
    if((line.op||'inquiry')===chain[proof.length])proof.push(line.seq)
   }
   const active=!['ordered','finished'].includes(lead.status)
   return {lead,proof,rank:proof.length===chain.length?100:proof.length+(active?10:0)}
  })
  return options.sort((a,b)=>b.rank-a.rank||b.lead.seq-a.lead.seq)[0]
 }
 // Live orders share a receipt type with a direct checkout. A live-only
 // offer must not hide an unfinished storefront exercise in another book.
 function liveOnly(c){
  const skip=new Set()
  if(!c?.shows.length)return skip
  const orders=new Set(c.shows.flatMap(show=>show.links.filter(v=>!v.ask).map(v=>v.id)))
  for(const n of orders)skip.add(c.refs[n-1].at)
  for(const p of c.promos){
   if(!p.orders.length||!p.orders.every(n=>orders.has(n)))continue
   skip.add(p.seq)
   skip.add(p.approval)
  }
  return skip
 }
 // A milestone can be several operations away. Guide the user through the
 // actual hold or rework now, without granting the later milestone.
 function instruction(s,l,next){
  const [key,,id]=l,c=s.cards[id-1]
  const cue=(what,how,to)=>({what,how,to})
  const sample=key==='launch'?c:key==='rating'&&next.key==='seal'?s.cards[c?.voice[0]?.fix?.target-1]:null
  if(sample){
   const path='design:'+sample.id
   if(sample.stage==='revise')return cue('登记返修','实测未过。在样衣记录里登记返修，修改尺寸后重新送样。',path)
   if(sample.stage==='draft'&&sample.measurements.length)return cue('重新送样','核对新版尺寸。需要时先修改款档，再送样实测。',path)
   if(sample.stage==='sample')return cue('复核尺寸','按尺码量取四个部位，核对偏差后才能封样。',path)
  }
  if(!c&&id)return
  if(key==='factory'){
   const open=OfficePartner.disputed(c)[0]
   if(open)return open.state==='question'?
    cue('工厂答复','核对 '+open.roll+' 的实收与退供数量，再答复差异。'):
    cue('复核补料','采购核对工厂答复，约定补料日期。')
   if(c.po?.state==='sent'&&next.key==='decidePO')return cue('重报交期','上次承诺未通过，请工厂确认新日期。')
   if(c.po?.state==='agreed'&&next.key==='arrival'){
    const truck=OfficePartner.traveling(c)[0]
    return truck?cue('按通知收货','核对 '+truck.roll+' 的到货与合格数。'):cue('补发物料','核对未发缺口并新建发货通知，再交采购验收。')
   }
  }
  if(key==='lot'&&OfficeQuality.active(c)){
   const item=OfficeQuality.checks(c)[0]
   if(item)return cue(item[2],['','先登记采购调查结果，再核对两仓与去向。','库存变化后，需要重新核仓。','逐笔核对已发订单并登记通知。','先提交纠正措施，之后由品控复检。','登记抽检结果，有异常时先纠正再复检。'][item[0]])
  }
  if(key==='atelier'&&c.room){
   const part=OfficeWorkshop.repairs(c)[0]
   if(part&&next.key==='inspectTie')return cue('逐扎复检',OfficeWorkshop.label(part)+'，本扎还有 '+part.repair+' 件待复检。','floor:2')
   if(next.key==='receive'&&c.stage!=='inbound')return cue('完成余扎','继续按班次领扎、报工和复检，所有扎单合格后再入库。','floor:2')
  }
  if(key==='talk'&&next.key==='refer'){
   const item=conversation(c)?.lead
   if(item?.status==='answered')return cue('补充提问','请顾客追问检测依据，再把问题交给质检。')
   if(item&&['ordered','finished'].includes(item.status))return cue('重新提问','原会话已结束。从店铺发起一条新咨询，再转交质检。','shop:1:0')
  }
  if(key==='parcel'&&OfficeCarrier.find(c,2,1)?.state==='stalled')return cue('查回滞留件','先按原运单查回华南包裹，再登记签收。')
  if(key==='exchange'&&c.production?.orders[0]?.claim?.stage==='stalled')return cue('查回补发件','核对换码补发运单，恢复在途后再签收。')
  if(key==='rating'&&c.voice[0]?.status==='revise')return cue('修改答复','主管已退回，按意见修改后重新送审。','voice:1:1')
  if(key==='words'&&c.proofs.at(-1)?.state==='revise')return cue('修改文案','核对退回原因和样衣资料，修订商品页后重新送审。','content:1')
  if(key==='reel'){
   if(OfficeMedia.latest(c)?.state==='revise')return cue('重剪送审','查看被退回的镜头与意见，修改后重新提交。','media:1')
   const msg=c.mail.findLast(v=>v.type==='展播'&&v.doc===0)
   if(msg?.state==='unknown')return cue('查回展播',msg.no+' 尚未确认，按原号核对，不要重发。')
   if(msg?.state==='failed')return cue('重发展播','平台已明确失败，核对原因后申请重发。')
  }
  if(key==='discount'||key==='air'){
   const p=c.promos.findLast(r=>r.store===0)
   if(p){
    const state=OfficePromo.state(s,c,p),path='promo:1:'+p.id
    if(state==='denied')return cue('重报活动','带入原稿，按品牌店底价调整优惠，再交财务复核。',path)
    if(state==='pending'&&OfficePromo.bad(c,p))return cue('退回重报','当前方案没有通过核价条件，请退回并调整优惠或投放。',path)
    if(state==='ready')return cue('等待开场','本次活动从 D'+p.start+' 开始。核对日程后再推进营业日。',path)
   }
  }
  if(key==='ledger'){
   const bill=c.production?.cash.docs[1]
   if(bill?.pending?.status==='unknown')return cue('查回收款','按 '+bill.pending.serial+' 回查，结果明确前不要重复登记。')
   if(bill?.left&&!bill.pending&&next.key==='post')return cue('补登余款','核对剩余待收金额，登记后再交财务复核。')
  }
  if(key==='transfer'&&s.funds.at(-1)?.pass===false)return cue('重编预算','核对退回意见，修改品类额度和目标后再次报审。')
  if(key==='team'&&s.jobs.some(j=>j.seq===120&&j.revise&&j.status==='working')&&next.key==='reviewJob')return cue('复核退回意见','补充有效凭证后再回报，等待主管验收。')
 }
 // Some checks need the card exactly as it was at the receipt, not as it is
 // now. Capture only the boolean during the book's existing validation pass.
 // Results belong to that replay's event objects, never just a sequence number.
 const checksAt=new Map()
 for(const [,,id,,,,,steps] of lessons)for(const step of steps){
  if(step.check.length<2)continue
  step.receipts=new WeakMap()
  for(const kind of step.ops){
   if(!checksAt.has(kind))checksAt.set(kind,[])
   checksAt.get(kind).push({id,step})
  }
 }
 U.inspectReceipt=(s,event)=>{
  const checks=checksAt.get(event.op)
  if(!checks)return
  for(const {id,step} of checks)if(event.id===id){
   step.receipts.set(event,!!step.check(event.d,s.cards[id-1]))
  }
 }
 function passed(step,s,r,id){
  if(!step.receipts)return step.check(r.d)
  if(!step.receipts.has(r)){
   const point=r.seq===s.events.length?s:O.at(s,r.seq)
   step.receipts.set(r,!!step.check(r.d,point.cards[id-1]))
  }
  return step.receipts.get(r)
 }
 function score(l,s=U.state,origin=U.scenario){
  const [key,scene,id,,,,,steps]=l
  const starting=key==='rating'&&origin==='journey'&&s.cards[0]?.voice?.length?'journey':scene
  const ok=aligns(s,starting,origin)
  const c=s.cards[id-1],base=ok?template(starting).events.length:0
  const skip=ok&&key==='discount'?liveOnly(c):null
  const thread=ok&&key==='talk'?conversation(c):null
  const currentWay=ok&&key==='parcel'?OfficeCarrier.find(c,2,1):null
  let cursor=base
  const proofs=steps.map(v=>{
   if(!ok)return null
   const card=key==='rating'&&v.key==='seal'?c?.voice[0]?.fix?.target:id
   const start=key==='lot'||key==='atelier'?base:cursor
   for(let i=start;i<s.events.length;i++){
    const r=s.events[i]
    if(r.id!==card||skip?.has(r.seq)||!v.ops.includes(r.op))continue
    if(key==='talk'&&!thread?.proof.includes(r.seq))continue
    if(key==='parcel'&&r.op==='bookWay'&&r.seq!==currentWay?.seq)continue
    if(!passed(v,s,r,id))continue
    cursor=i+1
    return r.seq
   }
   return null
  })
  const next=steps.find((v,i)=>!proofs[i]),n=proofs.filter(Boolean).length
  const cue=ok&&next?instruction(s,l,next):null
  return {ok,n,proofs,next,cue,complete:!next,to:ok?cue?.to||target(s,l,next):'',total:steps.length}
 }
 const byKey=key=>lessons.find(l=>l[0]===key)
 const live=()=>byKey(U.load(':trail'))
 const action=(l,x)=>x.complete?'查看结果':!x.ok?'独立练习':x.n?'接着办':'开始实操'
 const spotlight=(l,x)=>btn('follow:'+l[0],action(l,x)+'　→','main')
 const lead=(l,x)=>x.complete?'全部环节已办，可按凭证回看。':e((x.cue||x.next).how)
 const shots=['studio','factory','studio','stage','factory','stage','factory','studio','stage','factory']
 const plate=l=>`<div class="ofTrailStage" data-lens="${shots[lessons.indexOf(l)]||'factory'}">
  <div><small>${scenario(l[1])}　 /　${l[4]}</small><h3>${l[3]}</h3><p>${l[5]}</p></div></div>`
 const count=x=>x.n+' / '+x.total
 const date=n=>n?'#'+n:''
 const ledger=(l,x)=>`<div class="ofTrailList">${l[7].map((v,i)=>{
  const n=x.proofs[i],current=x.next===v
  const r=n?U.state.rows[n-1]:null
  return `<div class="${n?'passed':current?'active':''}"><span>${n?ico('check'):P.pad(i+1)}</span>
   <div><b>${v.what}</b><p>${r?e(r.label)+'　·　'+O.role(r.by):current&&x.cue?e(x.cue.what)+'　/　'+lead(l,x):v.how}</p></div>
   ${r?btn('proof:'+n,date(n)+' ↗','flat'):current?spotlight(l,x):''}</div>`
 }).join('')}</div>`
 page('trails',()=>{
  const l=byKey(U.path[1])||live()||lessons[0],x=score(l)
  const play=Object.hasOwn(OfficeExamples,l[0])?go('story:'+l[0],ico('play')+'看操作示范','main'):''
  const steps=lessons.map((opt,i)=>{
   const y=l===opt?x:score(opt)
   return btn('go:trails:'+opt[0],`<span>${P.pad(i+1)}</span><strong>${opt[4]}</strong><small>${y.complete?'已办结':y.ok&&y.n?count(y):scenario(opt[1])}</small>`,'ofTrailLink','aria-pressed="'+(l===opt)+'"')
  }).join('')
  return heading('挑一条业务路线','实操路线　/　按凭证核验',actions(go('checklist','实操复盘'),go('coach','经营带练'),go('progress','切换账套 ↗','flat')))+
   `<div class="ofTrails"><div class="ofTrailChoices">${steps}</div><div>${plate(l)}
    <section class="ofBlock">
    ${title(x.ok?'已办　'+count(x):'起点　·　'+scenario(l[1]),actions(play,x.ok?btn('trailFork:'+l[0],'另开练习 ↗','flat'):''))}
    ${hint(x.ok?'沿用「'+e(U.bookName())+'」。点击编号可查原始凭证。':'开始时使用指定示例新建独立账套。保留已有进度。')}
    ${ledger(l,x)}
    ${x.complete?actions(spotlight(l,x),go('story:here:'+x.proofs.at(-1),'回放凭证 ↗','flat')):''}
    </section></div></div>`
 },()=>{
  const bar=one('.ofTrailChoices'),active=one('.ofTrailLink[aria-pressed=true]',bar)
  if(active){
   if(bar.scrollWidth>bar.clientWidth)bar.scrollLeft=active.getBoundingClientRect().left-bar.getBoundingClientRect().left-20
   else if(bar.scrollHeight>bar.clientHeight)bar.scrollTop=active.getBoundingClientRect().top-bar.getBoundingClientRect().top-bar.clientHeight*.45
  }
 })
 function start(l){
  const x=score(l)
  if(!x.ok)return step('trailFork',[l[0]])
  U.cache(':trail',l[0]);navigate(x.to)
 }
 command('follow',([k])=>start(byKey(k)))
 command('trailFork',([k])=>{
  const l=byKey(k)
  ask('另开「'+l[4]+'」练习？',hint('从「'+scenario(l[1])+'」示例起步，原账套可在进度与交接中随时切回。')+pair('练习任务',l[3]),'创建并开始',()=>{
   U.fork({scenario:l[1],run:template(l[1])},l[4]+' · '+P.pad(U.bookCount+1))
   start(l)
  })
 })
 command('trailOff',()=>{U.cache(':trail','');one('.ofTrailGuide')?.remove()})
 command('trailList',()=>navigate('trails:'+(live()?.[0]||'')))
 U.trailScore=k=>score(byKey(k))
 // Evaluate a single coherent book per route, never combining evidence
 // from unrelated branches to turn a partial result into a completed one.
 U.training=lessons.map(([key,scene,id,title,name,description,,steps])=>({key,scene,id,title,name,description,
  steps:steps.map(({what,how})=>({what,how})),read:(s,scene)=>score(byKey(key),s,scene)}))
 U.rehearsal=key=>{
  const l=byKey(key)
  if(!l||!Object.hasOwn(OfficeExamples,key))return
  const [origin,steps]=OfficeExamples[key],source=OfficeCases.make(origin),offset=source.rows.length
  for(const [id,op,by,data] of steps)O.record(source,O.command(source,id,op,data,by))
  const x=score(l,source,origin)
  P.must(x.complete,'示范凭证与路线不一致。')
  const points=l[7].map(({what,how},i)=>({what,how,at:x.proofs[i]}))
  // Never split a batch posting or a paired source / destination operation.
  const boundaries=steps.map((_,i)=>O.resumeAt(source,offset+i+1))
  return {source,offset,origin,points,boundaries,key,name:l[4],title:l[3]}
 }
 U.takeRehearsal=({source,key,origin,offset,boundaries,name},n)=>{
  const until=boundaries[n-offset-1],end=source.rows[until-1]
  P.must(end&&until>=n,'请在示范中选择有效凭证。')
  const run=O.file(source,until)
  const l=byKey(key)
  ask('从「'+name+'」接手？',pair('已完成到 #'+until,e(end.label))+
   (until!==n?hint('此笔属于一组业务，接手到整组办完为止。'):'')+
   hint('另开练习，保留当前账套。接手后可以改走其他分支。'),'接手并继续',()=>{
    U.fork({scenario:origin,run},name+' #'+until+' · '+P.pad(U.bookCount+1))
    start(l)
   })
 }
 // Locate the real control without opening a form, choosing an answer
 // or posting a receipt. Only show the shortcut when its target exists.
 function anchor(key,next){
  const selectors={
   parcel:'[data-of^="wayAction:"][data-of$=":locate"],[data-of^="wayAction:"][data-of$=":scanWay"],[data-of^="wayAction:"][data-of$=":ship"],[data-of^="wayAction:"][data-of$=":custSign"]',
   exchange:'[data-of^="swap:"].main,[data-of^="acceptCase:"],[data-of^="takeBack:"],[data-submit-of^="reply:"]',
   ledger:'[data-submit-of^="pay:"],[data-of^="bank:"].main',
   factory:'[data-of^="poDecision:"].main,[data-of^="advisePO:"],[data-of^="roll:"].main',
   team:'[data-of^="job:"].main,[data-of^="startJobCopy:"]',
   atelier:'[data-submit-of^="inspectTie:"],[data-submit-of^="openTie:"],[data-submit-of^="finishTie:"]',
   air:'[data-submit-of^="response:"],[data-submit-of^="vetPromo:"],[data-submit-of^="promote:"]',
   talk:'[data-submit-of^="evidence:"],[data-submit-of^="convert:"],[data-submit-of^="response:"]',
   reel:'[data-submit-of^="reply:"],[data-submit-of^="redo:"]',
   words:'[data-of^="toCopy:"],[data-submit-of^="proofCopy:"]',
   launch:'[data-of^="reason:remake:"],[data-of^="sample:"],[data-of^="measure:"],[data-of^="seal:"]',
   rating:'[data-submit-of="design"] [name="chest"],[data-of^="go:new:1:3:"],[data-of^="sample:"],[data-of^="measure:"],[data-of^="seal:"]',
   discount:'[data-of^="go:promo:1:new:"].main,[data-submit-of^="vetPromo:"],[data-submit-of^="promote:"]',
   transfer:'[data-of="budgetShift"],[data-of^="budgetReview:"],[data-of="budgetEdit"]'
  }
  if(key==='refund')return {bounce:'[data-of^="refundResult:bounce:"]',refund:'[data-of^="refund:"]',timeout:'[data-of^="refundResult:timeout:"]',confirm:'[data-of^="refundResult:confirm:"]'}[next]
  if(key==='talk'&&next==='refer')return '[data-of^="refer:"]'
  if(key==='lot'&&['labTest','clearLot'].includes(next))return '[data-of^="correct:"],[data-of^="labTest:"],[data-submit-of^="clearLot:"]'
  return selectors[key]
 }
 const pointers=new WeakMap()
 U.bindTrail=()=>{
  const link=one('[data-of=locateTrail]')
  if(!link)return
  const {key,op}=link.dataset,selector=anchor(key,op)
  if(!selector)return
  const found=all(selector,one('.ofCanvas')).filter(el=>!el.disabled&&el.getClientRects().length)
  const target=found.find(el=>el.matches('[data-of^="poDecision:answerPO:"],[data-of^="poDecision:settlePO:"],[data-of="budgetShift"]'))||found[0]
  if(!target)return
  link.hidden=false
  pointers.set(link,target)
 }
 command('locateTrail',()=>{
  const item=pointers.get(one('[data-of=locateTrail]'))
  if(!item?.isConnected)return
  if(item.tagName==='FORM')item.tabIndex=-1
  item.focus({preventScroll:true})
  const calm=document.documentElement.hasAttribute('data-calm')||matchMedia('(prefers-reduced-motion: reduce)').matches
  item.scrollIntoView({behavior:calm?'instant':'smooth',block:'center',inline:'nearest'})
  item.classList.remove('ofCueRing')
  item.getBoundingClientRect()
  item.classList.add('ofCueRing')
 })
 U.trailHint=()=>{
  const l=live()
  if(!l||['trails','checklist','coach','story','scenario','progress'].includes(U.path[0]))return ''
  const x=score(l)
  if(!x.ok)return ''
  const at=U.where()===x.to
  const jump=at&&x.next?btn('locateTrail','定位 ↓','ofLocator','hidden data-key="'+l[0]+'" data-op="'+x.next.key+'" aria-label="定位当前操作，不提交"'):''
  return `<div class="ofTrailGuide"><div><button type="button" data-of="trailList">${l[4]}　${count(x)} ↗</button>
    <span>${x.complete?'已办结':e((x.cue||x.next).what)}　·　${lead(l,x)}${jump}</span></div>
    ${actions(at?go('checklist','复盘 ↗','flat'):go(x.to,x.complete?'结果 ↗':'前往 →','flat'),btn('trailOff',ico('exit'),'icon','aria-label="收起路线提示"'))}</div>`
 }
})()
