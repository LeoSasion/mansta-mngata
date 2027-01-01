// Second lots are separate from the 240-piece pilot. A journal is only valid
// for its signed source. Amounts use cents and quantity vectors are S/M/L/XL.
const SeasonBook=(()=>{
 const {money,sizes}=OrderBook
 const roles=['商品企划','经营主管','生产质检','仓配','渠道运营','售后','出纳','财务复核']
 const depots=['华东总仓','华南前置仓']
 const stores=[['品牌店',2000],['直播间',2600],['团购',1200]]
 const reasons=['尺码不合','扣位偏移','刺绣瑕疵','买家退回']
 const mode=['就近优先','少拆包','仅指定仓']
 const zero=()=>[0,0,0,0],sum=a=>a.reduce((v,n)=>v+n,0)
 const each=f=>sizes.map((_,i)=>f(i))
 const combine=(a,b,k=1)=>each(i=>a[i]+b[i]*k)
 const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b)
 const int=(n,min,max)=>Number.isSafeInteger(n)&&n>=min&&n<=max
 const vector=(a,max=960)=>Array.isArray(a)&&a.length===4&&sizes.every((_,i)=>int(a[i],0,max))
 const ensure=(ok,text='操作记录与批次不匹配。')=>{if(!ok)throw Error(text)}
 const code=(p,n)=>p+'-'+String(n).padStart(3,'0')
 const mix=a=>a.map((n,i)=>n?sizes[i]+' × '+n:'').filter(Boolean).join('　')||'0 件'
 const available=(s,i)=>combine(s.stock[i],s.locks[i],-1)
 const sellable=s=>combine(available(s,0),available(s,1))
 const spec={
  submit:[0,'lots'],revise:[1,'reason'],approve:[1],produce:[2,'qty bad'],repair:[2,'qty'],receive:[3,'lots'],
  send:[3,'at qty'],arrive:[3,'id qty'],recover:[3,'id'],lost:[1,'id'],
  publish:[4,'store price floor'],returnPrice:[7,'store'],list:[7,'store'],
  lock:[4,'items store first mode cut ads'],amend:[4,'id items store first mode cut ads'],void:[4,'id'],
  ship:[3,'id at'],delay:[3,'id at'],locate:[3,'id at'],sign:[5,'id at'],
  exchange:[5,'id sku qty to from'],reship:[3,'id'],swapHold:[3,'id'],swapFind:[3,'id'],swapSign:[5,'id'],
  claim:[5,'id sku qty reason'],withdraw:[5,'id'],take:[3,'id at good'],refund:[7,'id amount'],timeout:[6,'id'],confirm:[6,'id'],bounce:[6,'id'],
  salvage:[2,'at sku qty'],scrap:[1,'at sku qty'],
  bill:[7,'id amount'],pay:[6,'doc amount serial sign'],release:[7,'doc row'],reject:[7,'doc row'],
  unknown:[6,'doc row'],post:[6,'doc row'],fail:[6,'doc row'],
  count:[3,'east south'],recount:[1],writeoff:[1],close:[1],carry:[1]
 }
 const actor=op=>Object.hasOwn(spec,op)?spec[op][0]:-1
 const required=op=>spec[op]?.[1]?.split(' ')||[]
 function check(s,e){
  ensure(e&&typeof e==='object'&&typeof e.op==='string'&&actor(e.op)>=0&&e.actor===actor(e.op),'请切换到该单据的处理岗。')
  ensure(e.seq===s.trail.length+1,'进度已变化，请先刷新单据。')
  const keys=['op','seq','actor',...required(e.op)]
  ensure(keys.length===Object.keys(e).length&&keys.every(k=>Object.hasOwn(e,k)),'请检查操作字段。')
  if(e.op==='carry'){
   ensure(s.closed&&s.periods.length,'须先完成本期结账。')
   ensure(sum(sellable(s))>0||s.orders.some(o=>o.status==='done'&&sum(o.rest)),'已无可结转的库存或售后。')
   return
  }
  ensure(!s.closed,'本期已结账，可以查凭证或导出记录。')
  if(s.count)ensure(['recount','writeoff','close'].includes(e.op),'已封账盘点。要继续经营，请主管解锁。')
 }
 function start(base){
  const booked=base.kind===2
  return {base,phase:booked?'arrival':'plan',lots:booked?base.lots.slice():zero(),returned:null,
   made:booked?sum(base.lots):0,repair:0,received:0,stock:[zero(),zero()],locks:[zero(),zero()],hold:[zero(),zero()],
   channels:stores.map((_,store)=>({store,rev:0,price:base.price,floor:base.floor,status:store===0&&base.kind!==0&&!base.newListing?'live':'draft'})),
   losses:zero(),moves:[],orders:[],docs:[],cashlog:[],cash:CashBook.replay([],[]),trail:[],count:null,periods:[],closed:false}
 }
 function bill(s,ref,due,party,order=0){
  s.docs.push({ref,due,party,order,period:s.periods.length+1})
  s.cash=CashBook.replay(s.docs,s.cashlog)
 }
 function plan(s,lots){
  ensure(vector(lots,120)&&sum(lots)>0&&lots.every(n=>n%6===0),'每码按 6 件递增，最多 120 件，至少排一组。')
  const amount=sum(lots)*s.base.unit
  ensure(amount<=s.base.limit,'超过本批预算 '+money(amount-s.base.limit)+'，请减少件数。')
  ensure(!same(lots,s.returned),'退回后请调整分码再提交。')
  return amount
 }
 function make(s,e){
  const {op,qty,lots,bad}=e
  if(op==='submit'){
   ensure(s.phase==='plan','该计划已提交。')
   const amount=plan(s,lots)
   s.lots=lots.slice();s.phase='review'
   return ['提报续单',mix(lots)+'　/　'+money(amount)]
  }
  if(op==='approve'||op==='revise'){
   ensure(s.phase==='review','暂无待复核计划。')
   if(op==='revise'){
    ensure(int(e.reason,0,1))
    s.returned=s.lots.slice();s.phase='plan'
    return ['退回重排',['调整尺码配比','缩小备货规模'][e.reason]]
   }
   s.phase='sewing'
   return ['批准投产',mix(s.lots)]
  }
  if(op==='receive'){
   ensure(s.phase==='arrival','尚未完成本批生产及返修，或已签收。')
   ensure(vector(lots)&&same(lots,s.lots),'实收数量与分码不一致，请按原单复点。')
   s.received=sum(lots);s.stock[0]=lots.slice();s.phase='selling'
   bill(s,s.base.id+'-PO',-s.received*s.base.unit,'本批货款')
   return ['总仓签收入库',mix(lots)+'　/　实际货款 '+money(s.received*s.base.unit)]
  }
  ensure(s.phase==='sewing','请先批准生产计划。')
  const rest=sum(s.lots)-s.made
  if(op==='produce'){
   ensure(int(qty,1,rest)&&int(bad,0,qty),'请核对本次产量和返修数，待生产 '+rest+' 件。')
   s.made+=qty;s.repair+=bad
  }else{
   ensure(op==='repair'&&int(qty,1,s.repair),'复验通过量超出待修件数。')
   s.repair-=qty
  }
  if(s.made===sum(s.lots)&&!s.repair)s.phase='arrival'
  return op==='produce'?['分次报工',qty+' 件，返修 '+bad+' 件']:['返修复验',qty+' 件通过，剩余 '+s.repair+' 件']
 }

 function move(s,e){
  const {op,at,qty}=e
  if(op==='send'){
   ensure(int(at,0,1)&&vector(qty)&&sum(qty)>0,'至少选择一个尺码调出。')
   const left=combine(available(s,at),qty,-1)
   ensure(left.every(n=>n>=0),'调出量超出可用库存，已锁和隔离件不能调拨。')
   s.stock[at]=combine(s.stock[at],qty,-1)
   const ref=code('TR',s.moves.length+1)
   s.moves.push({ref,from:at,to:1-at,lots:qty.slice(),left:qty.slice(),status:'moving'})
   return [ref+'　调出',depots[at]+' → '+depots[1-at]+'　/　'+mix(qty)]
  }
  const m=s.moves[e.id-1]
  ensure(int(e.id,1,s.moves.length)&&m,'请先选择调拨单。')
  if(op==='arrive'){
   ensure(m.status==='moving','请回到原调拨单核对结果。')
   ensure(vector(qty)&&qty.every((n,i)=>n<=m.left[i]),'实到不能超出在途数量。')
   s.stock[m.to]=combine(s.stock[m.to],qty);m.left=combine(m.left,qty,-1)
   m.status=sum(m.left)?'short':'done'
   return [m.ref+'　到仓',mix(qty)+(m.status==='short'?'　/　差异 '+mix(m.left):'　/　已收齐')]
  }
  ensure(m.status==='short','没有待查的调拨短收。')
  const left=m.left
  if(op==='recover')s.stock[m.to]=combine(s.stock[m.to],left)
  else s.losses=combine(s.losses,left)
  m.left=zero();m.status=op==='recover'?'found':'lost'
  return [m.ref+(op==='recover'?'　查回入库':'　主管报损'),mix(left)]
 }
 function listing(s,e){
  const {op,store,price,floor}=e
  ensure(int(store,0,stores.length-1),'请选择渠道。')
  const c=s.channels[store],title=stores[store][0]
  if(op==='publish'){
   ensure(c.status!=='review','已有报价待复核。')
   ensure(int(price,1,99999900)&&int(floor,s.base.floor,price),'底价不得低于原批准价 '+money(s.base.floor)+'，售价不能低于底价。')
   ensure(floor>=s.base.unit+stores[store][1]+1200,'底价不能覆盖单件成本、渠道费及一包运费。')
   ensure(s.base.newListing||c.status!=='live'||price!==c.price||floor!==c.floor,'当前报价已生效。')
   Object.assign(c,{status:'review',price,floor,rev:c.rev+1})
   return [title+'　送核 R'+c.rev,money(price)+' / 底价 '+money(floor)]
  }
  ensure(c.status==='review','暂无待审报价。')
  c.status=op==='list'?'live':'change'
  return [title+(op==='list'?'　批准上架':'　退回调价'),'R'+c.rev+'　/　'+money(c.price)]
 }
 function quote(s,x,prior){
  const {items,store,first,mode:which,cut,ads}=x
  ensure(vector(items,240)&&sum(items)>0,'至少订购 1 件，单码最多 240 件。')
  ensure(int(store,0,2)&&int(first,0,1)&&int(which,0,2),'请选择渠道、优先仓和分配方式。')
  ensure(int(cut,0,99999999)&&int(ads,0,10000000),'请输入非负优惠和投放费，保留到分。')
  const channel=s.channels[store]
  ensure(channel.status==='live','请先完成该渠道的报价和上架复核。')
  const price=channel.price-cut
  ensure(price>=channel.floor,'成交价低于底价 '+money(channel.floor)+'，请调整优惠。')
  if(prior)ensure(prior.status==='locked'&&prior.boxes.every(p=>p.state==='held'),'已经出库，只能按原包裹处理。')
  const free=[0,1].map(i=>combine(available(s,i),prior?.allocation[i]||zero()))
  const full=i=>items.every((n,j)=>free[i][j]>=n)
  const start=which===1&&!full(first)&&full(1-first)?1-first:first
  const allocation=[zero(),zero()]
  allocation[start]=each(i=>Math.min(items[i],free[start][i]))
  const rest=combine(items,allocation[start],-1)
  if(which!==2)allocation[1-start]=each(i=>Math.min(rest[i],free[1-start][i]))
  const shortage=combine(rest,allocation[1-start],-1)
  const boxes=allocation.flatMap((lots,at)=>sum(lots)?[{at,lots,state:'held'}]:[])
  const n=sum(items),fee=stores[store][1]*n,freight=boxes.length*1200
  const gain=price*n-fee-ads-freight-n*s.base.unit
  return {items:items.slice(),store,first,mode:which,price,tariff:channel.rev,cut,ads,n,allocation,boxes,freight,fee,gain,shortage,
   issue:sum(shortage)?(which===2?'指定仓缺 ':'两仓合计缺 ')+mix(shortage):gain<0?'预计亏损 '+money(-gain)+'，请减少投放或优惠。':''}
 }
 function order(s,e){
  const {op,id,at}=e,o=s.orders[id-1]
  if(op!=='lock')ensure(int(id,1,s.orders.length)&&o,'找不到该订单。')
  if(['lock','amend','void'].includes(op)){
   const old=op!=='lock'?o:null
   if(old)ensure(old.status==='locked'&&old.boxes.every(b=>b.state==='held'),'首包已发，不能直接改撤单。')
   const q=op==='void'?null:quote(s,e,old)
   if(q)ensure(!q.issue,q.issue)
   if(op==='amend')ensure(!['items','store','cut','ads','mode','first','tariff'].every(k=>same(q[k],old[k])),'没有改动，原锁库不变。')
   for(const i of [0,1]){
    if(old)s.locks[i]=combine(s.locks[i],old.allocation[i],-1)
    if(q)s.locks[i]=combine(s.locks[i],q.allocation[i])
   }
   if(!q){
    old.status='void'
    return [old.ref+'　撤单','释放 '+mix(old.items)]
   }
   const i=old?.id||s.orders.length+1,rev=(old?.rev||0)+1,ref=code('SO',i)
   const current={id:i,ref,rev,...q,status:'locked',requests:0,statements:[],returns:[],exchanges:[],rest:q.items.slice(),claim:null}
   s.orders[i-1]=current
   return [ref+'　R'+rev+(old?' 改单重锁':' 锁库'),stores[q.store][0]+'　/　'+mix(q.items)+'　/　'+q.boxes.length+' 包']
  }
  const box=o.boxes.find(b=>b.at===at)
  ensure(box&&['locked','moving'].includes(o.status),'请核对原订单与发货仓。')
  const label=o.ref+'　'+depots[at],desc=mix(box.lots)
  if(op==='ship'){
   ensure(box.state==='held','该包裹已经出库。')
   s.locks[at]=combine(s.locks[at],box.lots,-1)
   s.stock[at]=combine(s.stock[at],box.lots,-1)
   box.state='sent';o.status='moving'
   return [label+'出库',desc]
  }
  if(op==='locate'){
   ensure(box.state==='stalled','没有待查件的包裹。')
   box.state='sent'
   return [label+'恢复运输',desc]
  }
  ensure(box.state==='sent','请先发货，滞留件须查回后再签收。')
  if(op==='delay'){box.state='stalled';return [label+'滞留',desc]}
  box.state='signed'
  if(o.boxes.every(b=>b.state==='signed'))o.status='signed'
  return [label+'签收',desc]
 }
 function balance(s,o){
  const n=sum(o.rest),refund=(o.n-n)*o.price,net=n*o.price
  // Sample contracts charge a fee on each originally shipped unit, plus fixed
  // advertising, each outgoing parcel and each return. Fees are not refunded.
  const freight=o.freight+o.returns.length*800+o.exchanges.length*2000,amount=net-o.fee-freight-o.ads
  return {n,refund,net,freight,amount,gain:amount-n*s.base.unit}
 }

 // A late return keeps the original bill and bank receipt intact. Only the
 // difference becomes a new clearing document, charged in the open period.
 function canReturn(s,o){
  return !!(o&&o.status==='done'&&!s.closed&&!s.count&&sum(o.rest)>0&&
   o.statements[0]?.period<=s.periods.length&&!s.cash.docs.some(d=>d.order===o.id&&d.left))
 }
 function due(s,o){return balance(s,o).amount-(o.adjustment?.original.amount||0)}
 // Reserve only on the outbound warehouse. The old garment stays out of
 // available stock until the return is inspected and the replacement ships.
 function replacement(s,o,{sku,qty,to,from}){
  ensure(int(sku,0,3)&&int(to,0,3)&&to!==sku,'请选择与原件不同的尺码。')
  ensure(int(qty,1,o.rest[sku]),'换码数量超出顾客手中该尺码的件数。')
  ensure(int(from,0,1),'请选择补发仓。')
  const n=available(s,from)[to],alt=available(s,1-from)[to]
  return {n,alt,short:qty>n?depots[from]+' 的 '+sizes[to]+' 码缺 '+(qty-n)+' 件。':''}
 }
 function exchangeStep(s,o,a,op){
  const {sku,to,qty,from}=a
  const parcel=depots[from]+'　/　'+sizes[to]+' × '+qty
  if(op==='reship'){
   ensure(a.stage==='dispatch','请先登记原件收货，已补发的包裹不能重复出库。')
   s.locks[from][to]-=qty;s.stock[from][to]-=qty
   s.stock[a.at][sku]+=a.good;s.hold[a.at][sku]+=qty-a.good
   o.rest[sku]-=qty;o.rest[to]+=qty
   a.stage='replacement'
   o.exchanges.push({seq:s.trail.length+1,ref:a.ref,from,at:a.at,sku,to,qty,good:a.good})
   return [a.ref+'　补发出库',parcel+'　/　原件可售 +'+a.good+' · 隔离 '+(qty-a.good)]
  }
  if(op==='swapFind'){
   ensure(a.stage==='stalled','没有滞留的补发件。')
   a.stage='replacement'
   return [a.ref+'　恢复运输',parcel]
  }
  ensure(a.stage==='replacement','请先核对补发件运输状态。')
  if(op==='swapHold'){
   a.stage='stalled'
   return [a.ref+'　补发件滞留',parcel]
  }
  ensure(op==='swapSign','换码单不能按退款处理。')
  o.claim=null
  return [a.ref+'　换码签收',parcel+'　/　往返运费 ¥20，销售件数不变']
 }
 function service(s,e){
  const {op,id,sku,qty,at,good,reason,amount}=e
  if(op==='salvage'||op==='scrap'){
   ensure(int(at,0,1)&&int(sku,0,3)&&int(qty,1,s.hold[at][sku]),'请按该仓隔离件数登记。')
   s.hold[at][sku]-=qty
   if(op==='salvage')s.stock[at][sku]+=qty
   else s.losses[sku]+=qty
   return [depots[at]+(op==='salvage'?'　整修放回':'　主管报损'),sizes[sku]+' × '+qty]
  }
  const o=s.orders[id-1]
  const request=op==='claim'||op==='exchange'
  const count=o?o.returns.length+o.exchanges.length:0
  if(request&&canReturn(s,o)){
   o.adjustment={original:balance(s,o),since:count}
   o.status='signed'
  }
  ensure(int(id,1,s.orders.length)&&o?.status==='signed','请确认已签收且尚未结算。')
  if(op==='bill'){
   ensure(!o.claim,'这笔退货尚未处理完。')
   const net=due(s,o)
   ensure(int(amount,-99999999999,99999999999),'请输入账单净额。')
   o.gap=amount-net
   if(o.gap)return [o.ref+'　结算挂起','账单差 '+money(o.gap)]
   o.status='done'
   const no=o.statements.length,ref=s.base.id+'-'+o.ref+(no?'-AD'+no:'')
   bill(s,ref,net,(no?'跨期补扣':stores[o.store][0])+' · '+o.ref,o.id)
   o.statements.push({period:s.periods.length+1,doc:s.docs.length,ref,due:net,returns:o.returns.length})
   o.adjustment=null
   return [o.ref+(no?'　新建跨期补扣':'　核对无差异'),money(net)]
  }
  if(request){
   ensure(!o.claim,'请先完成在办退换货。')
   if(op==='exchange'){
    const {from,to}=e,q=replacement(s,o,e)
    ensure(!q.short,q.short)
    const ref=o.ref+'-'+code('EX',++o.requests)
    o.claim={ref,sku,qty,to,from,stage:'return',exchange:true}
    s.locks[from][to]+=qty;o.gap=0
    return [ref+'　换码预留',sizes[sku]+' → '+sizes[to]+' × '+qty+'　/　'+depots[from]]
   }
   ensure(int(sku,0,3)&&int(qty,1,o.rest[sku])&&int(reason,0,reasons.length-1),'退货量超出该码可退件数。')
   const ref=o.ref+'-'+code('RF',++o.requests)
   o.claim={ref,sku,qty,reason,expected:qty*o.price,stage:'return',round:0}
   o.gap=0
   return [ref+'　受理退货',sizes[sku]+' × '+qty+'　/　'+reasons[reason]]
  }
  const a=o.claim
  ensure(a,'没有待办退换货。')
  if(op==='withdraw'){
   ensure(a.stage==='return','退件已入库，请继续按原单办理。')
   if(a.exchange)s.locks[a.from][a.to]-=a.qty
   o.claim=null
   if(o.adjustment&&count===o.adjustment.since){
    o.adjustment=null;o.status='done'
   }
   return [a.ref+'　撤回申请',a.exchange?'已释放 '+sizes[a.to]+' 码 '+a.qty+' 件，原件未接收':'未接收退件，库存与结算金额不变']
  }
  if(op==='take'){
   ensure(a.stage==='return'&&int(at,0,1)&&int(good,0,a.qty),'请核对退件数量和收货仓。')
   Object.assign(a,{stage:a.exchange?'dispatch':'review',at,good})
   return [a.ref+(a.exchange?'　收货待补发':'　收货待退'),depots[at]+' · 合格 '+good+' / 隔离 '+(a.qty-good)]
  }
  if(a.exchange)return exchangeStep(s,o,a,op)
  if(op==='refund'){
   ensure(a.stage==='review','已提交的退款请按原号回查。')
   ensure(amount===a.expected,'本次须按原实付退 '+money(a.expected)+'，不可超退或少退。')
   a.stage='sent';a.round++;a.serial=a.ref+'-R'+a.round
   return [a.serial+'　申请退款',money(amount)]
  }
  ensure(['timeout','bounce','confirm'].includes(op)&&['sent','unknown'].includes(a.stage),'请先核对并提交退款。')
  if(op==='timeout'){
   ensure(a.stage==='sent','回执未明，不能重复提交。')
   a.stage='unknown'
   return [a.serial+'　回执未明','保持锁定，原号回查']
  }
  if(op==='bounce'){
   a.stage='review'
   return [a.serial+'　明确失败','保留退件记录，重新核准金额']
  }
  a.stage='posted';a.seq=e.seq
  o.rest[a.sku]-=a.qty
  s.stock[a.at][a.sku]+=a.good
  s.hold[a.at][a.sku]+=a.qty-a.good
  o.returns.push(a);o.claim=null
  return [a.serial+'　退款确认',money(a.expected)+'　/　当次可售 +'+a.good]
 }
 const cashOps={pay:'propose',release:'send',reject:'reject',unknown:'unknown',post:'confirm',fail:'failed'}
 function bank(s,e){
  const d=s.cash.docs[e.doc-1]
  ensure(int(e.doc,1,s.docs.length)&&d?.left,'该笔已经结清或不存在。')
  const type=cashOps[e.op],propose=e.op==='pay'
  const v={ref:d.ref,due:d.due,id:propose?s.cash.rows.length+1:e.row,type}
  if(propose)Object.assign(v,{sign:e.sign,serial:e.serial,amount:e.amount})
  if(type==='send')v.confirm=true
  const log=[...s.cashlog,v]
  s.cash=CashBook.replay(s.docs,log)
  s.cashlog=log
  const row=s.cash.rows[v.id-1]
  return [row.serial+'　'+({pay:'登记',release:'通过复核',reject:'退回',unknown:'回执未明',post:'确认入账',fail:'未入账'})[e.op],
   d.party+'　/　'+(d.sign<0?'付':'收')+money(row.amount)]
 }
 function totals(s){
  const a={net:0,sold:0,refund:0,ad:0,fee:0,freight:0,due:0,margin:0,count:0}
  for(const o of s.orders)if(o.status==='done'||o.adjustment){
   const q=o.adjustment?.original||balance(s,o)
   a.count++;a.sold+=q.n;a.net+=q.net;a.refund+=q.refund;a.ad+=o.ads;a.fee+=o.fee
   a.freight+=q.freight;a.due+=q.amount;a.margin+=q.gain
  }
  a.damaged=sum(s.losses)
  a.transit=sum(s.moves.map(m=>sum(m.left)))
  a.hold=sum(s.hold.flat());a.locked=sum(s.locks.flat());a.free=sum(sellable(s))
  a.value=(a.free+a.transit+a.hold+a.locked)*s.base.unit
  a.contribution=a.margin-a.damaged*s.base.unit
  a.cash=s.cash.net
  a.delta=a.cash+a.value-a.contribution
  return a
 }
 function blockers(s){
  const pending=[]
  const add=(ok,tab,label,id=0)=>{if(ok)pending.push({tab,label,id})}
  add(s.phase!=='selling','batch','尚未签收入库')
  s.channels.forEach(c=>add(c.status==='review','price',stores[c.store][0]+' 报价待复核',c.store+1))
  s.moves.forEach((m,i)=>add(sum(m.left),'move',m.ref+' 在途或短收',i+1))
  s.orders.forEach(o=>add(!['void','done'].includes(o.status),'orders',o.ref+' 订单未完成',o.id))
  add(sum(s.hold.flat()),'move','仍有退件待复验')
  s.cash.docs.forEach((d,i)=>add(d.left,'cash',d.party+' 待核销',i+1))
  return pending
 }
 // Keep one continuous stock and payments journal. A new period only records the
 // prior closing position. It creates neither a receipt nor a second payable.
 function period(s){
  if(s.closed)return s.periods.at(-1)
  const prev=s.periods.at(-1),a=totals(s),open=prev?.end
  const part={no:s.periods.length+1,first:(prev?.last||0)+1,last:s.trail.length+1,
   opening:open?.value||0,brought:open?.free||0,inbound:prev?0:s.received,
   end:a,stock:s.stock.map(q=>q.slice())}
  for(const k of ['sold','net','count','cash','contribution','damaged','fee','ad','freight','refund'])part[k]=a[k]-(open?.[k]||0)
  part.credits=s.docs.filter(d=>d.period===part.no&&d.order&&d.ref.includes('-AD')).length
  part.diff=part.cash+a.value-part.opening-part.contribution
  return part
 }
 function reconcile(s,e){
  if(e.op==='carry'){
   const prev=period(s)
   s.count=null;s.closed=false
   return ['结转第 '+(prev.no+1)+' 期','期初 '+prev.end.free+' 件　/　'+money(prev.end.value)+'，保留原批次与码数']
  }
  const issue=blockers(s)[0],a=totals(s)
  ensure(!issue,issue?.label)
  if(e.op==='count'){
   const prev=s.periods.at(-1)
   ensure(!prev||s.trail.length>prev.last+1,'本期尚无新业务，请办理后再盘点。')
   ensure(vector(e.east)&&vector(e.south),'请填写两仓四码实点数。')
   const counted=[e.east,e.south]
   const loss=each(i=>s.stock[0][i]+s.stock[1][i]-e.east[i]-e.south[i])
   const extra=counted.some((row,j)=>row.some((n,i)=>n>s.stock[j][i]))
   const diff=!same(s.stock,counted)
   s.count={counted,loss,extra,diff}
   return [diff?'盘点差异待核':'两仓账实相符',extra?'发现溢余或错仓，请按仓复点':sum(loss)+' 件差异']
  }
  ensure(s.count,'请先完成两仓盘点。')
  if(e.op==='recount'){
   s.count=null
   return ['主管解锁','原始盘点保留，开放复点与补办']
  }
  if(e.op==='writeoff'){
   ensure(s.count.diff&&!s.count.extra,'只可对核实的短少报损，溢余必须复点。')
   const n=sum(s.count.loss)
   s.losses=combine(s.losses,s.count.loss)
   s.stock=s.count.counted.map(x=>x.slice());s.count=null
   return ['盘亏核销',n+' 件 · '+money(n*s.base.unit)+'　/　须再次实盘']
  }
  ensure(!s.count.diff,'请完成复点后再结账。')
  const p=period(s)
  ensure(a.delta===0&&p.diff===0&&p.brought+p.inbound===p.sold+p.damaged+a.free,'现金与结存尚未核平。')
  s.periods.push(p);s.closed=true
  return ['本批结账','第 '+p.no+' 期　/　净现金 '+money(p.cash)+'　/　结存 '+money(a.value)+'　/　贡献 '+money(p.contribution)]
 }

 function audit(s){
  for(const at of [0,1]){
   const freed=available(s,at)
   ensure([freed,s.stock[at],s.hold[at],s.locks[at]].every(q=>vector(q)),'库存出现负数。')
   const held=s.orders.reduce((a,o)=>o.status!=='void'&&o.boxes.some(b=>b.at===at&&b.state==='held')?combine(a,o.allocation[at]):a,zero())
   for(const {claim:a} of s.orders)if(a?.exchange&&a.from===at&&['return','dispatch'].includes(a.stage))held[a.to]+=a.qty
   ensure(same(held,s.locks[at]),'货位与订单锁定不一致。')
  }
  let traced=combine(s.losses,combine(...s.hold))
  traced=combine(traced,combine(...s.stock))
  for(const m of s.moves)traced=combine(traced,m.left)
  for(const o of s.orders)if(o.status!=='void'){
   for(const p of o.boxes)if(p.state!=='held')traced=combine(traced,p.lots)
   for(const a of o.returns)traced[a.sku]-=a.qty
   for(const a of o.exchanges){
    traced[a.sku]-=a.qty;traced[a.to]+=a.qty
   }
   ensure(vector(o.rest)&&sum(o.rest)+sum(o.returns.map(a=>a.qty))===o.n,'请核对换码前后的件数。')
  }
  ensure(same(traced,s.received?s.lots:zero()),'请复核两仓、在途、售出和损耗数量。')
  return true
 }
 const group=op=>{
  if(['submit','revise','approve','produce','repair','receive'].includes(op))return 'batch'
  if(['send','arrive','recover','lost','salvage','scrap'].includes(op))return 'move'
  if(['publish','list','returnPrice'].includes(op))return 'price'
  if(Object.hasOwn(cashOps,op))return 'cash'
  if(['count','recount','writeoff','close','carry'].includes(op))return 'end'
  return 'orders'
 }
 function step(s,e){
  check(s,e)
  const tab=group(e.op)
  if(tab!=='batch')ensure(s.phase==='selling','先完成本批验收入库。')
  const fn=tab==='batch'?make:tab==='price'?listing:tab==='cash'?bank:tab==='end'?reconcile:
   ['send','arrive','recover','lost'].includes(e.op)?move:
   ['lock','amend','void','ship','delay','locate','sign'].includes(e.op)?order:service
  const [label,detail]=fn(s,e)
  s.trail.push({seq:e.seq,role:roles[e.actor],tab,label,detail})
 }
 function replay(base,journal,observe){
  const s=start(base)
  if(journal===undefined)return s
  ensure(journal&&Object.keys(journal).length===3&&journal.v===1&&journal.source===base.anchor&&Array.isArray(journal.events)&&journal.events.length<=1500,'批次来源已变化或记录不完整。')
  for(const e of journal.events){
   step(s,e)
   // The review receives value snapshots only. No mutable state or
   // temporary running balances are copied into the transfer file.
   if(observe)observe(e,totals(s))
  }
  audit(s)
  return s
 }
 function apply(s,e){
  const next=structuredClone(s)
  step(next,e);audit(next)
  return next
 }
 function command(s,op,data={},who=actor(op)){
  return {...data,op,actor:who,seq:s.trail.length+1}
 }
 function append(base,journal,e){
  ensure(journal===undefined||journal?.v===1&&journal.source===base.anchor&&Array.isArray(journal.events),'该批次与当前交付不一致。')
  const next={v:1,source:base.anchor,events:[...(journal?.events||[]),structuredClone(e)]}
  const state=replay(base,next)
  return {state,journal:next}
 }
 return {roles,depots,stores,reasons,mode,zero,sum,each,combine,int,same,mix,available,sellable,plan,quote,balance,due,canReturn,replacement,actor,required,
  group,totals,period,blockers,audit,replay,apply,command,append}
})()
