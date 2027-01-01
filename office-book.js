// An offline exercise has its own journal. All imported files use the same
// actor checks and transitions as handwritten work. No identity or network API.
const OfficeBook=(()=>{
 const P=OfficeProduct,B=SeasonBook,{money,sizes}=OrderBook
 const {must,text,keys,key,pad}=P
 const roles=['商品企划','经营主管','生产质检','仓配','渠道运营','售后','出纳','财务复核','设计版房','采购','生产计划','顾客','工厂跟单']
 const staff=['夏青','陆宁','叶荷','于川','姚雪','苏晴','罗琳','林森','周霁','乔琛','方禾','体验账号','模拟厂商']
 const role=(i)=>roles[i]+' · '+staff[i]
 const goods=new Set(['receive','send','arrive','recover','lost','publish','list','returnPrice','lock','amend','void',
  'ship','delay','locate','sign','claim','exchange','take','reship','swapHold','swapFind','swapSign','withdraw',
  'refund','timeout','bounce','confirm','salvage','scrap','bill','pay','release','rejectCash','unknown','post','fail',
  'count','recount','writeoff','close','carry'])
 const extras={
  acceptPages:[4,'batch pages depot sku'],
  ...OfficeCouncil.signature,
  ...OfficeHorizon.signature,
  ...OfficeMaking.signature,
  ...OfficeTrial.signature,
  ...OfficeDelay.signature,
  ...OfficeCut.signature,
  ...OfficeLines.signature,...OfficeResolution.signature,
  ...OfficeMemory.signature,
  ...OfficeSeason.signature,
  ...OfficeRevision.signature,
  ...OfficeRecovery.signature,
  ...OfficeExit.signature,
  ...OfficeStandards.signature,
  ...OfficeGroup.signature,
  ...OfficeRetail.signature,
  ...OfficeAttribution.signature,
  ...OfficeRouting.signature,...OfficeBudget.signature,...OfficeCarrier.signature,...OfficePartner.signature,...OfficeResearch.signature,...OfficeWorkshop.signature,...OfficeBroadcast.signature,...OfficeVoice.signature,...OfficeMedia.signature,...OfficeQuality.signature,...OfficeConsult.signature,...OfficePromo.signature,
  copy:[4,'title tagline body claims look'],proof:[1,'pass advice'],
  pick:[3,'id at sku qty code'],unpick:[3,'id at reason'],
  ask:[11,'id sku qty kind to reason'],decline:[5,'id reason'],cancelAsk:[11,'id'],custBuy:[11,'items store first mode cut ads ref'],custSign:[11,'id at'],custSwap:[11,'id'],
  push:[4,'id result'],poll:[4,'id result'],redo:[4,'id note'],
  tick:[1,'until'],memo:[-1,'to note target'],ack:[-1,'n'],message:[-1,'id note'],
  assign:[1,'job to note due'],takeJob:[-1,'job'],finishJob:[-1,'job proof'],giveJob:[-1,'job to note'],policy:[1,'low due exposure']
 }
 const mapped=op=>({custBuy:'lock',custSign:'sign',custSwap:'swapSign',rejectCash:'reject'}[op]||op)
 const allowed=(op)=>Object.hasOwn(P.signature,op)?P.signature[op]:Object.hasOwn(extras,op)?extras[op]:
  goods.has(op)?[B.actor(mapped(op)),[...B.required(mapped(op)),...(op==='lock'?['ref']:[])].join(' ')]:null
 const copyDefaults=d=>{
  const {colors,shapes,necks,fronts,fabrics,patterns}=P
  return {title:colors[d.tone][0]+' '+d.name+' · '+necks[d.neck]+fronts[d.front],
   tagline:[necks[d.neck]+'勾勒轮廓',patterns[d.pattern]||shapes[d.shape],colors[d.tone][0]+'日常穿搭'][d.pattern?1:0],
   body:necks[d.neck]+'搭配'+fronts[d.front]+'，选用'+fabrics[d.fabric][0]+'，M 码衣长 '+d.length+' cm。'+(d.pattern?patterns[d.pattern]+'细节。':'')+'选码请参考成衣尺寸。',claims:[true,true,true],look:0}
 }
 const claims=['款色与工艺','成衣尺寸','面料说明']
 function issues(d,art){
  const whole=[art.title,art.tagline,art.body].join(' '),bad=[]
  if(!text(art.title,38,2)||!text(art.tagline,28,2)||!text(art.body,180,5))bad.push('需填写标题、短句和商品说明。')
  if(!whole.includes(d.name)||!whole.includes(P.colors[d.tone][0]))bad.push('标题或说明需要包含款名和颜色。')
  const risk=whole.match(/100\s*[%％]|百分之百|永久|绝对|防水|抗菌|防晒|防火|最强|全网最低|零风险/gi)
  if(risk)bad.push('尚无依据支持「'+[...new Set(risk)].join('、')+'」。')
  for(const [k,possible] of [['tone',P.colors.map(r=>r[0])],['front',P.fronts],['neck',P.necks],['fabric',P.fabrics.map(r=>r[0])]]){
   const mismatch=possible.find((part,i)=>i!==d[k]&&whole.includes(part))
   if(mismatch)bad.push('「'+mismatch+'」与本批封样不符。')
  }
  for(const m of whole.matchAll(/M\s*码\s*(衣长|胸围|肩宽|袖长)\s*([0-9.]+)/gi)){
   if(+m[2]!==d[P.axes[P.fields.indexOf(m[1])]])bad.push('M 码'+m[1]+'与封样不符。')
  }
  if(!Array.isArray(art.claims)||art.claims.length!==3||!art.claims.every(x=>x===true))bad.push('请逐项核对三处资料。')
  must(B.int(art.look,0,2),'画面模板不可用。')
  return bad
 }
 function checkName(d){
  const bad=issues(d,copyDefaults(d))
  must(!bad.length,'请调整款名后再建档。'+bad[0])
 }
 const blocked=(c)=>!c.production||c.production.closed||!!c.production.count
 function catalog(c,store){
  const ch=c.production?.channels[store],f=c.listings?.[store]
  return ch?.status==='live'&&ch.rev===f?.rev&&f.pushed?f:null
 }
 const refOf=(c,id)=>c.refs[id-1]?.ref||''
 const lookup=(s,ref)=>{
  for(const c of s.cards){
   const i=c.refs.findIndex(r=>r.ref===ref)
   if(i>=0)return {c,id:i+1,o:c.production.orders[i]}
  }
  return null
 }
 function unique(s,kind='order'){
  const held=new Set(s.cards.flatMap(c=>kind==='cash'?(c.production?.cash.rows||[]).map(d=>d.serial):kind==='roll'?c.rolls:c.refs.map(r=>r.ref)))
  const prefix=kind==='cash'?'SIM-':kind==='roll'?'RL-':'MX-'
  let n=held.size+1
  while(held.has(prefix+pad(n,5)))n++
  return prefix+pad(n,5)
 }
 function outbox(c,type,doc,ref,seq,summary){
  const id=c.mail.length+1
  c.mail.push({id,type,doc,ref,seq,summary,no:'TX-'+pad(c.id,3)+'-'+pad(id,4),state:'ready',attempts:[]})
 }
 const response={ready:'待回传',unknown:'结果未明',success:'平台已接收',failed:'明确失败'}
 function relay(s,e,c){
  const {op,d,seq}=e
  const m=c.mail[d.id-1]
  must(B.int(d.id,1,c.mail.length)&&m,'请核对请求编号。')
  if(op==='redo'){
   must(m.state==='failed'&&text(d.note,70,2),'仅在确认失败后可填写原因并申请重发。')
   m.attempts.push({op,seq,note:d.note,ref:m.no})
   m.state='ready';m.no=m.no.split('-R')[0]+'-R'+m.attempts.filter(x=>x.op==='redo').length
   return ['复核重发',m.no+' · '+d.note]
  }
  must(op==='push'?m.state==='ready':m.state==='unknown','请沿原请求号查回，不重复投递。')
  must(['success','failed','unknown'].includes(d.result),'请指定模拟回执。')
  m.attempts.push({op,seq,ref:m.no,result:d.result});m.state=d.result
  if(m.state==='success'&&m.type==='展播')OfficeMedia.confirm(c,m)
  if(m.state==='success'&&m.type==='上架'){
   const p=c.listings[m.doc]
   must(p&&p.mail===m.id,'商品已换版，请核对上架单。')
   p.pushed=true
  }
  return [m.type+' · '+response[m.state],m.no+'　'+m.summary]
 }
 const opened=c=>(c.mail||[]).filter(m=>m.state!=='success')
 const hasCase=(c,id)=>c.after.find(x=>x.id===id&&x.status==='open')
 function cardBase(c){
  return {id:key(c),newListing:true,key:key(c),kind:2,name:c.d.name,revision:'V'+c.rev,price:c.d.price,floor:c.d.floor,
   lots:c.d.lots.slice(),unit:c.purchase.unit,limit:c.d.budget,anchor:key(c)+'-R'+c.edition}
 }
 const pickState=(c,o,at)=>c.pick.find(r=>r.id===o.id&&r.rev===o.rev&&r.at===at)?.lots||B.zero()
 const picked=(c,o,at)=>B.sum(pickState(c,o,at))
 const packed=(c,o,at)=>B.same(pickState(c,o,at),o.boxes.find(x=>x.at===at)?.lots)
 function receiveScan(c,e){
  const {d,op}=e
  const o=c.production.orders[d.id-1],p=o?.boxes.find(q=>q.at===d.at)
  must(B.int(d.id,1,c.refs.length)&&B.int(d.at,0,1)&&o?.status!=='void'&&p?.state==='held','请核对尚未发出且未撤销的包裹。')
  let k=c.pick.find(r=>r.id===d.id&&r.at===d.at&&r.rev===o.rev)
  if(!k){k={id:d.id,at:d.at,rev:o.rev,lots:B.zero()};c.pick.push(k)}
  if(op==='unpick'){
   must(!OfficeCarrier.find(c,o.id,d.at),"请先作废已预约面单，再办理退拣。")
   must(B.sum(k.lots)&&text(d.reason,70,2),'请填写退拣原因。')
   k.lots=B.zero()
   return [o.ref+'　退拣',B.depots[d.at]+' · '+d.reason]
  }
  must(B.int(d.sku,0,3)&&d.code===P.sku(c,d.sku),'条码、批号或尺码不符。')
  must(B.int(d.qty,1,p.lots[d.sku]-k.lots[d.sku]),'超出当前包裹的未拣数。')
  k.lots[d.sku]+=d.qty
  return [o.ref+(packed(c,o,d.at)?'　齐套':'　拣货'),d.code+' × '+d.qty+' · '+B.depots[d.at]]
 }
 function service(e,c){
  const {d,op}=e
  const o=c.production.orders[d.id-1],a=hasCase(c,d.id)
  must(B.int(d.id,1,c.refs.length)&&o,'请核对顾客原单。')
  if(op==='ask'){
   must(!a&&!o.claim&&(o.status==='signed'||B.canReturn(c.production,o)),'订单尚未签收、已存在售后或不在本期可办理范围内。')
   must(B.int(d.sku,0,3)&&B.int(d.qty,1,o.rest[d.sku])&&B.int(d.reason,0,3)&&B.int(d.kind,0,1)&&B.int(d.to,0,3),'请核对原因、尺码和件数。')
   if(d.kind===1)must(d.to!==d.sku,'请更换目标尺码。')
   c.after.push({...d,seq:e.seq,status:'open'})
   return [o.ref+'　顾客申请'+(d.kind?'换码':'退货'),B.reasons[d.reason]+' · '+sizes[d.sku]+' × '+d.qty]
  }
  must(a,'售后申请已处理。')
  a.status=op==='decline'?'declined':'cancelled'
  if(op==='decline')must(text(d.reason,70,2),'请填写退回说明。')
  a.answer=op==='decline'?d.reason:'顾客撤销'
  return [o.ref+'　'+(op==='decline'?'退回售后':'顾客撤销'),a.answer]
 }
 function sell(s,e,c){
  const {d,seq}=e,op=mapped(e.op)
  if(op==='receive'){
   must(c.stage==='inbound'&&!c.production,'请完成全部生产和复验。')
   c.production=B.replay(cardBase(c));c.stage='sell'
  }
  const t=c.production
  must(t,'成衣尚未入库。')
  OfficePromo.guard(s,c,e)
  let promo
  const v=op==='lock'?Object.fromEntries(Object.entries(d).filter(([k])=>k!=='ref')):d
  if(op==='lock'){
   must(typeof d.ref==='string'&&/^(MX|TB|DY|WX|JD|ST)-[A-Z0-9]{4,16}$/.test(d.ref),'模拟单号请用 MX、ST、TB、DY、WX 或 JD，短横后接 4 至 16 位大写字母或数字。')
   must(!lookup(s,d.ref),'模拟单号已经接入，请按原号查单。')
   if(e.op==='custBuy')promo=OfficePromo.customer(s,c,v)
  }
  if(op==='publish'){
   const last=c.proofs.at(-1)
   must(!OfficeMedia.waiting(c,v.store),'该渠道有短片等待回执。')
   must(last?.state==='ok','请先完成本批素材复核。')
   must(!opened(c).some(m=>m.type==='上架'&&m.doc===v.store),'旧版还在等待平台回执，请先回查。')
   must(t.channels[v.store]?.status!=='live'||t.channels[v.store].price!==v.price||t.channels[v.store].floor!==v.floor||c.listings[v.store]?.art!==last.seq,'报价和素材均未变化。')
  }
  if(op==='lock'||op==='amend')must(catalog(c,v.store),'渠道尚未完成上架回传，请先核价并查回成功回执。')
  const o=t.orders[v.id-1]
  if((op==='void'||op==='amend')&&o)must(!o.boxes.some(r=>picked(c,o,r.at)),'已开始拣货，先退拣再改撤单。')
  if(op==='ship'&&o)must(packed(c,o,v.at),'包裹尚未拣齐。')
  if(op==='pay'){
   const other=s.cards.find(row=>row.production?.cash.rows.some(r=>r.serial===v.serial))
   must(!other,'此流水已经登记在 '+(other?key(other):'本账套')+'。')
  }
  const a=hasCase(c,v.id)
  if(a){
   if(op==='bill')throw Error('待处理顾客申请，请先核对售后。')
   if(op==='claim'||op==='exchange'){
    must(op===(a.kind?'exchange':'claim')&&a.sku===v.sku&&a.qty===v.qty&&(a.kind?v.to===a.to:v.reason===a.reason),'请按顾客申请核对退换信息。')
    a.status='accepted';a.answer='已受理'
   }
  }
  if(op==='list')must(c.proofs.at(-1)?.state==='ok'&&c.reviewing[v.store]===c.proofs.at(-1).seq,'素材已变化，请退回重新送审。')
  if(['count','close','carry'].includes(op)){
   must(!opened(c).length,'请先核对全部平台回执。')
   must(!c.after.some(v=>v.status==='open'),'存在待处理的顾客售后申请。')
   must(OfficeMedia.latest(c)?.state!=='pending','请先复核上新短片。')
   must(c.proofs.at(-1)?.state!=='pending','上新资料仍在送审中。')
  }
  const be=B.command(t,op,v),next=B.apply(t,be)
  c.production=next;c.ledger.push(be);c.trace.push(seq)
  if(next.docs.length>t.docs.length){
   c.dueDates??=[]
   c.dueDates.push({day:s.day,origin:seq})
  }
  OfficeCarrier.after(c,e,t)
  if(op==='publish')c.reviewing[v.store]=c.proofs.at(-1).seq
  if(op==='list'){
   const ch=next.channels[v.store],ref='P-'+pad(c.id,3)+'-'+(v.store+1)+'-R'+ch.rev
   outbox(c,'上架',v.store,ref,seq,B.stores[v.store][0]+' · '+money(ch.price))
   const old=c.listings[v.store]
   const cut=old?.art===c.reviewing[v.store]?old.cut||0:0
   c.listings[v.store]={mail:c.mail.length,art:c.reviewing[v.store],rev:ch.rev,ref,pushed:false,cut}
  }
  if(op==='lock')c.refs.push({ref:d.ref,at:seq,day:s.day,source:e.op==='custBuy'?'试购':d.ref.slice(0,2)})
  if(promo){
   promo.orders.push(c.refs.length)
   c.refs.at(-1).promo=promo.id
  }
  const row=next.trail.at(-1)
  if(['ship','confirm','reship','void'].includes(op))outbox(c,{ship:'发货',confirm:'退款',reship:'换码补发',void:'撤单'}[op],
    v.id,refOf(c,v.id),seq,row.label+' · '+row.detail)
  return [row.label,row.detail]
 }
 function artwork(s,e,c){
  const {op,d}=e,now=c.proofs.at(-1)
  must(c.sealed&&!c.production?.closed&&!c.production?.count,'请先封样，已封账时请先结转。')
  if(op==='copy'){
   must(now?.state!=='pending'&&!c.production?.channels.some(x=>x.status==='review'),'已有内容或报价在审核，请先处理。')
   must(OfficeMedia.latest(c)?.state!=='pending','请先复核上新短片。')
   const bad=issues(c.d,d)
   must(!bad.length,bad[0])
   must(now?.state!=='ok'||!B.same(now.art,d),'已审素材没有变化。')
   c.proofs.push({art:d,seq:e.seq,state:'pending',design:c.d})
   return ['素材送审 R'+c.proofs.length,d.title]
  }
  must(now?.state==='pending','暂无待审素材。')
  must(typeof d.pass==='boolean'&&text(d.advice,80,d.pass?0:2),'退回时请填写修改意见。')
  now.state=d.pass?'ok':'revise';now.advice=d.advice
  return [d.pass?'素材通过':'素材退回',d.advice||now.art.title]
 }
 const start=()=>({day:1,events:[],rows:[],cards:[],notes:[],jobs:[],funds:[],meetings:[],policy:{low:6,due:2,exposure:1000000}})
 function coordinate(s,e,c){
  const {d,op,by,seq,id}=e
  if(op==='tick'){
   must(B.int(d.until,s.day+1,s.day+365),'只能推进模拟日期，单次最多 365 天。')
   const prior=s.day;s.day=d.until
   return ['推进营业日','D'+prior+' → D'+s.day]
  }
  if(op==='policy'){
   must(B.int(d.low,0,240)&&B.int(d.due,0,30)&&B.int(d.exposure,0,100000000),'请核对库存、交期及敞口阈值。')
   s.policy=d
   return ['调整预警','低于 '+d.low+' 件、交期内 '+d.due+' 天、待收 '+money(d.exposure)]
  }
  const recipient=()=>must(B.int(d.to,0,10)&&d.to!==by,'请选择其他同事。')
  const note=()=>must(text(d.note,140,2),'请填写 2 至 140 字的交接信息。')
  if(op==='memo'||op==='message'){
   note()
   if(op==='memo'){
    recipient()
    must(B.int(d.target,0,seq-1)&&(!d.target||s.rows[d.target-1].id===id),'请核对关联的原始凭证。')
   }else must(B.int(d.id,1,c.refs.length),'请选择本批订单。')
   s.notes.push({card:id,seq,by,to:op==='memo'?d.to:by===11?5:11,order:d.id||0,note:d.note,target:d.target||0,seen:false})
   return [op==='memo'?'交接给'+roles[d.to]:'订单留言',d.note]
  }
  if(op==='ack'){
   const n=s.notes.find(v=>v.seq===d.n&&v.card===id)
   must(n&&!n.seen&&n.to===by,'请确认收件人及消息状态。')
   n.seen=true
   return ['签收留言','来自'+roles[n.by]+' · #'+n.seq]
  }
  if(op==='assign'){
   recipient();note()
   must(B.int(d.due,s.day,s.day+365)&&typeof d.job==='string'&&/^[a-z]+\/[0-9]+(?:\/[0-9]+)?$/.test(d.job),'请核对任务和期限。')
   must(OfficeData.tasks(s).some(t=>!t.direct&&t.id===id&&t.job===d.job),'请从当前待办中选择跟办任务。')
   must(!s.jobs.some(a=>a.card===id&&a.job===d.job&&OfficeRouting.active(a)),'该任务已有人跟办。')
   s.jobs.push({...d,seq,by,card:id,status:'new'})
   return ['指派跟办','交给'+roles[d.to]+' · D'+d.due+' · '+d.note]
  }
  const job=s.jobs.find(a=>a.card===id&&a.seq===d.job&&a.to===by&&OfficeRouting.active(a))
  must(job,'请核对任务和当前负责人。')
  if(op==='takeJob'){
   must(job.status==='new','这张任务已经接单。')
   job.status='working';job.took=seq
   return ['接单跟办','指派单 #'+job.seq]
  }
  if(op==='giveJob'){
   recipient();note()
   job.to=d.to;job.note=d.note;job.status='new'
   return ['转交给'+roles[d.to],d.note]
  }
  if(op==='finishJob'){
   must(job.status==='working'&&B.int(d.proof,job.seq+1,seq-1),'先接单，再选择派工后产生的凭证。')
   const ref=s.rows[d.proof-1]
   must(ref&&OfficeRouting.match(job,s.events[d.proof-1]),'凭证须匹配本批的环节和单号，请核对后回报。')
   job.status='done';job.proof=d.proof
   return ['提交跟办结果','回执 #'+ref.seq+' · '+ref.label]
  }
  throw Error('任务不存在。')
 }
 // All-or-none attached paperwork. The same validation runs during a live
 // signature, import and time-travel reconstruction of the journal.
 function attach(s,e,steps){
  must(!s.documentQueue&&e.seq+steps.length<=4000,'本账套已接近凭证上限，无法完整签发。')
  if(steps.length)s.documentQueue=steps
 }
 function run(s,id,op,d){
  const next=structuredClone(s)
  record(next,command(next,id,op,d))
  while(next.documentQueue){
   const step=next.documentQueue[0]
   record(next,command(next,step.id,step.op,step.d))
  }
  return next
 }
 function record(s,e){
  must(keys(e,'seq day op id by d')&&e.day===s.day&&e.seq===s.rows.length+1&&e.seq<=4000,'记录顺序或营业日不符。')
  const {op,id,by,d}=e
  const def=typeof op==='string'&&allowed(op)
  must(def&&keys(d,def[1]),'操作内容不符，请检查单据。')
  must(B.int(by,0,roles.length-1)&&(def[0]<0||by===def[0]),'请切换到'+roles[def[0]]+'办理。')
  if(op==='message')must(by===11||by===5,'请使用客服或试购账号。')
  if(['memo','takeJob','giveJob','finishJob'].includes(op))must(by<11,'请使用内部经办账号。')
  const global=op==='policy'||op==='tick'||op==='setHorizon'||Object.hasOwn(OfficeBudget.signature,op)
  must(global?id===0:B.int(id,1,s.cards.length+(op==='create'?1:0)),'找不到对应批次。')
  const c=s.cards[id-1]
  if(s.documentQueue){
   const next=s.documentQueue[0]
   must(id===next.id&&op===next.op&&B.same(d,next.d),'签发明细不符，不能修改或跳过组内凭证。')
   if(s.documentQueue.length===1)delete s.documentQueue
   else s.documentQueue.shift()
  }
  OfficeCouncil.guard(s,e)
  OfficeRevision.guard(s,e,c)
  OfficeGroup.guard(s,c,e)
  OfficeRetail.guard(c,e)
  OfficeMaking.guard(s,e,c)
  OfficeTrial.guard(c,e)
  if(s.rescues)OfficeDelay.guard(s,c,e)
  OfficeQuality.guarded(c,op)
  let result
  if(Object.hasOwn(P.signature,op)){
   if(op==='report'||op==='repair')must(!c.room,'本批已启用扎单，请按扎报工和复检。')
   if(op==='approve'&&c.stage==='quote')OfficeBudget.check(s,c)
   if(op==='arrival')OfficePartner.check(s,c,e)
   result=P.apply(s,e,c)
   if(op==='arrival'){
    OfficePartner.received(c,e)
    OfficeRecovery.delivered(c,e)
   }
   if(op==='create'||op==='edit')checkName(d.design)
   if(op==='replan')for(const p of [...c.proofs,...c.cuts])if(p.state!=='archived'){
    p.before=p.state;p.state='archived';p.expired=e.seq
   }
   OfficeVoice.after(s,e,c)
   if(op==='create')Object.assign(s.cards.at(-1),{ways:[],shows:[],studies:[],promos:[],leads:[],holds:[],voice:[],cuts:[],mail:[],listings:[null,null,null],reviewing:[0,0,0],trace:[]})
  }else if(Object.hasOwn(OfficeHorizon.signature,op))result=OfficeHorizon.apply(s,e,c)
  else if(Object.hasOwn(OfficeCouncil.signature,op))result=OfficeCouncil.apply(s,e,c)
  else if(Object.hasOwn(OfficeMaking.signature,op))result=OfficeMaking.apply(s,e,c)
  else if(Object.hasOwn(OfficeTrial.signature,op))result=OfficeTrial.apply(s,e,c)
  else if(Object.hasOwn(OfficeDelay.signature,op))result=OfficeDelay.apply(s,e,c)
  else if(op==='acceptPages')result=OfficeFeed.apply(s,e,c)
  else if(Object.hasOwn(OfficeCut.signature,op))result=OfficeCut.apply(s,e,c)
  else if(Object.hasOwn(OfficeLines.signature,op))result=OfficeLines.apply(s,e,c)
  else if(Object.hasOwn(OfficeResolution.signature,op))result=OfficeResolution.apply(s,e,c)
  else if(Object.hasOwn(OfficeMemory.signature,op))result=OfficeMemory.apply(s,e,c)
  else if(Object.hasOwn(OfficeSeason.signature,op))result=OfficeSeason.apply(s,e,c)
  else if(Object.hasOwn(OfficeRevision.signature,op))result=OfficeRevision.apply(s,e,c)
  else if(Object.hasOwn(OfficeRecovery.signature,op))result=OfficeRecovery.apply(s,e,c)
  else if(Object.hasOwn(OfficeExit.signature,op))result=OfficeExit.apply(s,e,c)
  else if(Object.hasOwn(OfficeStandards.signature,op))result=OfficeStandards.apply(s,e,c)
  else if(Object.hasOwn(OfficeGroup.signature,op))result=OfficeGroup.apply(s,e,c)
  else if(Object.hasOwn(OfficeRetail.signature,op))result=OfficeRetail.apply(s,e,c)
  else if(Object.hasOwn(OfficeAttribution.signature,op))result=OfficeAttribution.apply(s,e,c)
  else if(Object.hasOwn(OfficePartner.signature,op))result=OfficePartner.apply(s,e,c)
  else if(Object.hasOwn(OfficeCarrier.signature,op))result=OfficeCarrier.apply(s,e,c)
  else if(Object.hasOwn(OfficeRouting.signature,op))result=OfficeRouting.apply(s,e)
  else if(Object.hasOwn(OfficeBudget.signature,op))result=OfficeBudget.apply(s,e)
  else if(Object.hasOwn(OfficeBroadcast.signature,op))result=OfficeBroadcast.apply(s,e,c)
  else if(Object.hasOwn(OfficeWorkshop.signature,op))result=OfficeWorkshop.apply(s,e,c)
  else if(Object.hasOwn(OfficeResearch.signature,op))result=OfficeResearch.apply(s,e,c)
  else if(Object.hasOwn(OfficePromo.signature,op))result=OfficePromo.apply(s,e,c)
  else if(Object.hasOwn(OfficeConsult.signature,op))result=OfficeConsult.apply(s,e,c)
  else if(Object.hasOwn(OfficeQuality.signature,op))result=OfficeQuality.apply(s,e,c)
  else if(Object.hasOwn(OfficeMedia.signature,op))result=OfficeMedia.apply(c,e,outbox)
  else if(Object.hasOwn(OfficeVoice.signature,op))result=OfficeVoice.apply(s,e,c)
  else if(op==='copy'||op==='proof')result=artwork(s,e,c)
  else if(['push','poll','redo'].includes(op))result=relay(s,e,c)
  else if(['pick','unpick'].includes(op)){
   must(!blocked(c),'请检查成衣入库和账期状态。')
   result=receiveScan(c,e)
  }else if(['ask','decline','cancelAsk'].includes(op)){
   must(!blocked(c),'请检查成衣入库和账期状态。')
   result=service(e,c)
  }else if(goods.has(op)||['custBuy','custSign','custSwap'].includes(op))result=sell(s,e,c)
  else result=coordinate(s,e,c)
  OfficeLines.after(c,e)
  OfficeGroup.after(s,e)
  if((op==='salvage'||op==='scrap')&&c.grades?.at(-1)?.seq===e.seq-1)c.grades.at(-1).posted=e.seq
  OfficeDecision.reach(s,c)
  if(op==='reject'||op==='plan'||op==='setPace'){
   const owner=s.meetings.find(m=>m.child===id&&!m.released)
   if(owner)owner.released=e.seq
   if(s.ranges)OfficeSeason.release(s,id,e.seq)
  }
  s.events.push(e)
  s.rows.push({seq:e.seq,day:e.day,id,op,by,label:result[0],detail:result[1]})
  // Resuming from any intermediate receipt needs the complete group.
  if(s.documentQueue)s.rows.at(-1).through=e.seq+s.documentQueue.length
  if(id)s.cards[id-1].updated=e.seq
  return s.rows.at(-1)
 }
 function command(s,id,op,d={},by){
  const a=allowed(op)
  must(a,'不支持的操作。')
  return {seq:s.rows.length+1,day:s.day,id,op,by:by??a[0],d:structuredClone(d)}
 }
 const format='mngata-studio-1'
 const file=(s,n)=>({format,events:structuredClone(n===undefined?s.events:s.events.slice(0,n))})
 // For immediate JSON writes and point-in-time reads the serializer/replay
 // already makes an isolated copy. Never hand out the live events array.
 const serialize=(s,scenario)=>JSON.stringify({scenario,run:{format,events:s.events}})
 const at=(s,n)=>replay({format,events:s.events},n)
 function replay(data,n,inspect){
  must(keys(data,'format events')&&data.format===format&&Array.isArray(data.events)&&data.events.length<=4000,'请选择本版经营工作台的进度文件。')
  const state=start()
  const events=n===undefined?data.events:data.events.slice(0,n)
  for(const e of structuredClone(events)){
   record(state,e)
   inspect?.(state,e)
  }
  if(n===undefined)must(!state.documentQueue,'关联凭证缺失，请使用完整的进度文件。')
  return state
 }
 // A time cursor may inspect an intermediate event. A writable copy must
 // include the receipt linking a basket to the sale that produced it.
 function resumeAt(s,n){
  const a=s.events
  must(B.int(n,0,a.length),'请重新选择有效的起点。')
  if(n===0||n===a.length)return n
  if(s.rows[n-1].through)return s.rows[n-1].through
  const prev=a[n-1],next=a[n]
  if(next.op==='convert'&&prev.op==='custBuy')return n+1
  if(next.op==='adopt'&&prev.op==='create'&&prev.id===next.d.target)return n+1
  if(prev.op==='inquiry'||prev.op==='custBuy'){
   for(let i=n;i<a.length&&i<n+20;i++){
    const r=a[i]
    if(r.op==='broadcast'&&r.d.start<=n)return r.seq
    if(r.op!=='inquiry'&&r.op!=='custBuy')break
   }
  }
  return n
 }
 // Submit a whole import only if every reservation is still valid.
 function perform(s,batch){
  const work=structuredClone(s)
  for(const e of batch)record(work,structuredClone(e))
  must(!work.documentQueue,'请同时提交决定生成的全部原单。')
  return work
 }
 return {roles,staff,role,signature:allowed,start,command,record,perform,attach,run,file,replay,resumeAt,lookup,refOf,pickState,picked,packed,issues,copyDefaults,
  catalog,claims,response,opened,unique,hasCase,blocked,checkName,serialize,at}
})()
