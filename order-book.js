// First-drop simulation. Prices and expenses use integer fen. The journal contains
// only typed sample parameters and decisions. Replaying it never runs UI actions.
const OrderBook=(()=>{
 const sizes=['S','M','L','XL']
 const cartons=[['单件袋',1],['标准箱',4],['周转箱',12]]
 const stops=['仓库交接','分拨中心','配送站','派送中']
 // Tag numbers are scoped to the current synthetic pick list, never global stock.
 const unitTag=(o,k,sku=o.sku)=>o.ref.slice(3)+'-'+sizes[sku]+'-'+String(k).padStart(3,'0')
 const issues=['尺码偏小','盘扣偏位','云纹勾线','不再需要','包裹截回']
 const serviceNames=['退货退款','换码','仅退差价']
 const labels={
  reserved:'待拣货',frozen:'暂停出库',packed:'等待发货',moving:'运输中',intercept:'拦截待回查',
  delivered:'已签收',returning:'待验退件',review:'售后待复核',correction:'待修正申请',
  pending:'退款待回查',replacement:'换货在途',statement:'待核账',gap:'账单不符',closed:'已结算',cancelled:'已取消'
 }
 const phase={reserved:1,frozen:1,packed:1,moving:2,intercept:2,delivered:3,returning:4,review:4,
  correction:4,pending:4,replacement:4,statement:5,gap:5,closed:6,cancelled:6}
 const money=n=>(n<0?'−':'')+'¥'+(Math.abs(n)/100).toLocaleString('zh-CN',{maximumFractionDigits:2})
 const require=(ok,t)=>{if(!ok)throw Error(t)}
 const int=(n,max,min=0)=>Number.isSafeInteger(n)&&n>=min&&n<=max
 const sum=(rows,k)=>rows.reduce((v,r)=>v+r[k],0)
 const bit=(mask,i)=>(mask>>i)&1
 const newRun=prefix=>({prefix,orders:[],receipts:[],mask:0,plan:null,moves:sizes.map(()=>[]),counts:sizes.map(()=>[])})
 const open=o=>!['closed','cancelled'].includes(o.state)
 // A later inspection changes stock and contribution, never the already reconciled cash.
 function disposal(o){
  const a=o.claim,q=o.quality
  const held=a?.done?a.n-a.good:0
  const released=q?.posted?q.good:0,cost=(q?.repair||0)*800
  return {held,released,cost,waiting:q?.posted?0:held,scrap:q?.posted?held-released:0,
   change:released*o.cost-cost}
 }
 function inventory(book){
  const rows=sizes.map((name,i)=>{
   // One held unit per size in this exercise. WMS receives it only once, on release.
   const plan=book.plan?.[i]??0,good=plan?plan-1+bit(book.mask,i):0
   return {name,plan,good,locked:0,out:0,back:0,damaged:0,scrap:0}
  })
  for(const o of book.orders){
   if(o.state==='cancelled')continue
   const r=rows[o.sku],a=o.claim
   if(!o.shipped){r.locked+=o.n;continue}
   r.out+=o.n
   if(a){
    if(a.kind===1){
     if(a.done)rows[a.to].out+=a.n
     else rows[a.to].locked+=a.n
    }
    if(a.done){
     const d=disposal(o)
     r.back+=a.good+d.released
     r.damaged+=d.waiting
     r.scrap+=d.scrap
    }
   }
  }
  return rows.map((r,i)=>{
   const on=r.good+r.back-r.out,entry=book.counts?.[i]?.at(-1)
   const ver=book.moves?.[i]?.length||0,blocked=!!entry?.hold
   const frozen=blocked?on-r.locked:0
   const audit=!entry?'new':entry.ver!==ver?'stale':entry.state
   return {...r,on,ver,blocked,frozen,available:on-r.locked-frozen,audit}
  })
 }
 function statement(o){
  const a=o.claim,finished=a?.done
  const exchanged=finished&&a.kind===1?a.n:0
  const back=finished?a.good:0
  const sent=o.shipped?o.n:0,refund=finished?a.amount:0
  const net=sent*o.price-refund
  const fees=sent*o.fee,ad=sent*o.ad
  const freight=o.shipped?o.freight+(o.express?800:0)+(exchanged?o.freight:0):0
  const cost=o.cost*(sent+exchanged-back)
  const due=net-fees-freight
  const adjustment=disposal(o).change
  return {sent,back,exchanged,refund,net,fees,ad,freight,cost,due,adjustment,contribution:due-cost-ad+adjustment}
 }
 function totals(book){
  const accounted=book.orders.filter(o=>o.state==='closed').map(statement)
  const stock=inventory(book)
  return {
   count:book.orders.length,done:accounted.length,live:book.orders.filter(open).length,
   net:sum(accounted,'net'),contribution:sum(accounted,'contribution'),refund:sum(accounted,'refund'),due:sum(accounted,'due'),
   available:sum(stock,'available'),locked:sum(stock,'locked'),frozen:sum(stock,'frozen'),heldSizes:stock.filter(r=>r.blocked).map(r=>r.name),damaged:sum(stock,'damaged'),scrap:sum(stock,'scrap')
  }
 }
 function initialPlan(cmd){
  require(Array.isArray(cmd.plan)&&cmd.plan.length===4&&cmd.plan.every(x=>int(x,240,1))&&
   cmd.plan.reduce((a,b)=>a+b,0)===240&&int(cmd.mask,15),'请重新核对首单分码和质检结果。')
 }
 // Only the events that changed this size invalidate a count. Never post a stock
 // adjustment just because the operator entered a different number.
 function stockCount(book,cmd){
  const {sku,rev,ver,type,n,damaged}=cmd
  require(int(sku,3),'请选择尺码。')
  if(!book.plan)initialPlan(cmd)
  const r=inventory(book.plan?book:{...book,plan:cmd.plan,mask:cmd.mask})[sku]
  const log=book.counts[sku],last=log.at(-1)
  require(rev===log.length&&r.ver===ver,'库存记录已变动，请重新盘点。')
  if(type==='count'){
   require(r.audit!=='review'&&int(n,999)&&int(damaged,999),'请核对实点件数，填写非负整数。')
   const gap=r.on!==n||r.damaged!==damaged
   if(!book.plan){book.plan=cmd.plan.slice();book.mask=cmd.mask}
   log.push({state:gap?'gap':'review',hold:gap||r.blocked,ver,n,damaged,on:r.on,held:r.damaged})
  }else{
   require(r.audit==='review','只能复核本轮账实一致的记录。')
   if(type==='countAccept'){
    require(cmd.ack===true,'请核对流水与实点数量。')
    log.push({...last,state:'done',hold:false})
   }else log.push({...last,state:'redo'})
  }
 }
 // Compute per-order deltas with the same stock rules used by the balance.
 // The resulting size journals are derived when replaying, never read from user input.
 function change(book,cmd){
  const {type,id}=cmd
  if(['count','countAccept','countReturn'].includes(type))return stockCount(book,cmd)
  const impact=()=>{
   const order=book.orders[id-1]
   return type==='release'?inventory({...book,orders:[]}):inventory({orders:order?[order]:[]})
  }
  const changes=['reserve','ship','cancel','claim','approve','query','dispose','release'].includes(type)
  const prev=changes&&impact()
  apply(book,cmd)
  if(!changes)return
  const order=type==='release'?null:book.orders[id-1]
  impact().forEach((row,i)=>{
   const p=prev[i],on=row.on-p.on,locked=row.locked-p.locked,damaged=row.damaged-p.damaged,scrap=row.scrap-p.scrap
   if(on||locked||damaged||scrap)book.moves[i].push({id:order?.id||0,
    title:order?order.log.at(-1)[1]:'首检补放',record:order?.log.length||0,on,locked,damaged,scrap})
  })
 }
 function apply(book,cmd){
  const {type,id}=cmd
  const last=book.orders.length
  if(type==='release'){
   require(book.plan&&int(cmd.mask,15)&&(book.mask|cmd.mask)!==book.mask,'没有可补录的合格件。')
   book.mask|=cmd.mask
   book.receipts.push({mask:book.mask,after:last})
   return
  }
  if(type==='reserve'){
   require(int(cmd.sku,3)&&int(cmd.n,240,1),'请选择尺码，件数填写正整数。')
   require(int(cmd.price,99999900,1)&&int(cmd.floor,99999900)&&cmd.price>=cmd.floor,'实收单价未达到本单底价。')
   require([cmd.fee,cmd.ad,cmd.freight].every(k=>int(k,100000))&&int(cmd.cost,1000000,1),'成本或费用无效。')
   require(cmd.source===1||cmd.source===0&&cmd.price===41900&&cmd.floor===39900,'练习店使用核准的 419 元单价。')
   if(cmd.source===1)require(typeof cmd.listing==='string'&&/^[A-Z0-9]{8}$/.test(cmd.listing),'缺少本轮上架记录。')
   let available
   if(!book.plan){
    initialPlan(cmd)
    available=cmd.plan[cmd.sku]-1+bit(cmd.mask,cmd.sku)
   }else{
    const row=inventory(book)[cmd.sku]
    require(!row.blocked,sizes[cmd.sku]+' 码有盘点差异，请先完成复核。')
    available=row.available
   }
   require(id===last+1&&last<999,'订单号已变动，请重新打开订单簿。')
   require(cmd.n<=available, sizes[cmd.sku]+' 码仅余 '+available+' 件可售。')
   if(!book.plan){book.plan=cmd.plan.slice();book.mask=cmd.mask}
   const {sku,n,price,floor,fee,ad,cost,freight,source}=cmd
   const ref='MN-'+book.prefix+'-'+String(id).padStart(3,'0')
   book.orders.push({id,ref,sku,n,price,floor,fee,ad,cost,freight,source,listing:source?cmd.listing:'',state:'reserved',
    log:[['运营','已收款锁库',sizes[sku]+' × '+n+' 件 · '+money(n*price),0]]})
   return
  }
  const o=book.orders[id-1]
  require(o&&o.id===id&&cmd.rev===o.log.length,'这张单已更新，请按原单核对。')
  if(['repair','reinspect','recount','dispose'].includes(type)){
   const {waiting}=disposal(o),q=o.quality
   require(o.state==='closed'&&waiting,'没有待处置的隔离退件。')
   if(type==='repair'){
    require(!q&&int(cmd.n,waiting),'待修件数必须在隔离件数以内。')
    o.quality={repair:cmd.n,good:cmd.n?null:0}
    o.log.push(['品控','隔离分拣','送修 '+cmd.n+' 件 · 直接报损待批 '+(waiting-cmd.n)+' 件',6])
   }else if(type==='reinspect'){
    require(q?.repair&&q.good===null&&int(cmd.good,q.repair),'合格数不得超过送修件数。')
    q.good=cmd.good
    o.log.push(['质检','返修复检','复检 '+q.repair+' 件，合格 '+q.good+' 件 · 待签收',6])
   }else if(type==='recount'){
    require(q?.repair&&int(q.good,q.repair),'没有可重核的记录。')
    q.good=null
    o.log.push(['仓库','退回重核','重核修复件，保留原返修费',6])
   }else{
    require(q&&int(q.good,q.repair)&&cmd.ack===true,'请核对报损和入库数量。')
    q.posted=true
    o.log.push(['仓库','处置入账','修复回库 '+q.good+' 件 · 报损 '+(waiting-q.good)+' 件，贡献调整 '+money(disposal(o).change),6])
   }
   return
  }
  require(open(o),'这张单已结束，请按原单核对。')
  const a=o.claim
  const at=(...states)=>require(states.includes(o.state),'当前步骤不能执行这项操作。')
  const step=(state,team,name,detail)=>{
   o.state=state
   o.log.push([team,name,detail,phase[state]])
  }
  switch(type){
   case 'freeze':
    at('reserved','packed')
    o.beforeFreeze=o.state
    step('frozen','客服','暂停发货','待核对订单备注，保留锁库')
    break
   case 'resume':
    at('frozen')
    step(o.beforeFreeze,'客服','解除暂停','已核对，按原单发货')
    break
   case 'cancel':
    at('reserved','packed','frozen')
    step('cancelled','运营','确认撤单','原款退回 '+money(o.price*o.n)+' · 释放 '+o.n+' 件，未出库')
    break
   case 'pick':
    at('reserved')
    require(cmd.sku===o.sku,'尺码与订单不符，请重选货位。')
    require(cmd.n===o.n,'件数不符，需拣齐 '+o.n+' 件。')
    if(cmd.serials!==undefined){
     const a=cmd.serials
     require(Array.isArray(a)&&a.length===o.n&&a.every(i=>int(i,o.n,1))&&new Set(a).size===o.n,'拣货标签缺失、重复或超出本单。')
     o.serials=a.slice()
    }
    step('packed','仓库','拣货复核','YW-01-'+sizes[o.sku]+' · '+o.n+' 件'+(o.serials?' · 已核对逐件标签':''))
    break
   case 'ship':
    at('packed')
    require(int(cmd.express,1),'请先选配送方式。')
    require(!inventory(book)[o.sku].blocked,'此尺码暂停出库，请先复盘库存。')
    if(cmd.carton!==undefined){
     require(int(cmd.carton,cartons.length-1)&&cmd.pieces===o.n&&cmd.count===Math.ceil(o.n/cartons[cmd.carton][1]),'请按本单实物复核总件数与包装数。')
     o.carton=cmd.carton
    }
    o.shipped=true
    o.express=cmd.express
    step('moving','物流','打包出库',(o.express?'次日达':'标准件')+' · YF-'+o.ref.slice(3)+(o.carton==null?'':' · '+cartons[o.carton][0]+' × '+cmd.count))
    break
   case 'transit':
    at('moving')
    require(!o.delayed&&(o.hop||0)<stops.length-1,'请先处理滞留，或核对最新轨迹。')
    o.hop=(o.hop||0)+1
    step('moving','物流',stops[o.hop],'原运单 YF-'+o.ref.slice(3)+' · '+o.n+' 件')
    break
   case 'delay':
    at('moving')
    require(!o.delayed,'已有未结催派单，请查原号。')
    o.delayed=true
    o.attempts=(o.attempts||0)+1
    step('moving','物流','滞留催派',stops[o.hop||0]+' · CP-'+o.id+'-'+o.attempts)
    break
   case 'locate':
    at('moving')
    require(o.delayed,'本单没有待回查的催派请求。')
    o.delayed=false
    step('moving','物流','催派回查','CP-'+o.id+'-'+o.attempts+' · 已定位包裹，恢复运输')
    break
   case 'intercept':
    at('moving')
    require(!o.failedStop,'承运商已拒绝拦截，请等待签收。')
    step('intercept','客服','申请拦截','按原运单回查，暂不回库')
    break
   case 'checkStop':
    at('intercept')
    require(int(cmd.success,1),'请选回执。')
    if(o.delayed)o.delayed=false
    if(cmd.success){
     o.claim={kind:0,n:o.n,amount:o.n*o.price,reason:4,good:0}
     step('returning','物流','已拦截退回','转仓库验收 '+o.n+' 件')
    }else{
     o.failedStop=true;o.hop=3
     step('moving','物流','拦截失败','派送已开始，按原运单继续履约')
    }
    break
   case 'sign':
    at('moving')
    require(!o.delayed,'包裹滞留，需先按催派单号回查。')
    step('delivered','客服','确认签收','原运单签收 '+o.n+' 件')
    break
   case 'complete':
    at('delivered')
    step('statement','客服','确认收货','无售后，转财务核账')
    break
   case 'claim':{
    at('delivered')
    const {kind,n,to,reason,amount}=cmd
    require(int(kind,2)&&int(reason,3),'请选择本次售后诉求。')
    require(kind===2?n===0:int(n,o.n,1),'退换件数不得超过签收件数。')
    const refund=kind===1?0:kind===2?amount:n*o.price
    require(kind!==2||int(refund,o.price*o.n,1),'差价必须大于 0，且不能超过实付。')
    if(kind===1){
     require(int(to,3)&&to!==o.sku,'请选择其他尺码。')
     const replacement=inventory(book)[to]
     require(!replacement.blocked,'换出尺码有盘点差异，请先完成复核。')
     require(replacement.available>=n,'换出尺码余量不足，请重新选择。')
    }
    o.claim={kind,n,to:kind===1?to:null,reason,amount:refund,good:0}
    const desc=kind===1?'预留 '+sizes[to]+' × '+n+' 件':money(refund)
    step(kind===2?'review':'returning','客服',serviceNames[kind],issues[reason]+' · '+desc)
    break
   }
   case 'inspect':
    at('returning')
    require(int(cmd.good,a.n),'可再次销售数量不能超过退件数量。')
    a.good=cmd.good
    step('review','仓库','退件验收','可售 '+a.good+' 件 · 隔离 '+(a.n-a.good)+' 件，待复核')
    break
   case 'reject':
    at('review')
    step('correction','主管','退回复核',a.n?'请复核退件与可售数量':'请复核本次差价')
    break
   case 'amend':
    at('correction')
    if(a.n){
     require(int(cmd.good,a.n),'复查合格数不能超过退件数量。')
     a.good=cmd.good
    }else{
     require(int(cmd.amount,o.price*o.n,1),'差价超过原单可退范围。')
     a.amount=cmd.amount
    }
    step('review',a.n?'仓库':'客服','复核后重提',a.n?'复查可售 '+a.good+' 件':money(a.amount))
    break
   case 'approve':
    at('review')
    if(a.kind===1){
     require(!inventory(book)[a.to].blocked,'换出尺码暂停出库，请先复盘库存。')
     a.done=true
     step('replacement','仓库','换货出库','补发 '+sizes[a.to]+' × '+a.n+' 件 · 原件回库 '+a.good+' 件')
    }else step('pending','主管','批准退款',money(a.amount)+' · 等待 RF-'+o.ref.slice(3)+' 回执')
    break
   case 'query':
    at('pending')
    require(int(cmd.found,1),'请选择回查结果。')
    if(!cmd.found){
     require(!a.queried,'前次仍在处理，请等待回执。')
     a.queried=true
     step('pending','财务','回执未到','保持原申请，禁止重复退款')
    }else{
     a.done=true
     step('statement','财务','确认实退',money(a.amount)+' · 可售回库 '+a.good+' 件')
    }
    break
   case 'exchangeSign':
    at('replacement')
    step('statement','客服','换货签收',sizes[a.to]+' × '+a.n+' 件 · 无退款')
    break
   case 'checkBill':{
    at('statement','gap')
    const {due}=statement(o)
    require(int(cmd.deposit,99999999999,-99999999999),'请填写账单净额，最多两位小数。')
    if(cmd.deposit!==due){
     o.difference=cmd.deposit-due
     step('gap','财务','账单有差异','账单 '+money(cmd.deposit)+' · 差额 '+money(o.difference))
    }else{
     o.difference=0
     step('closed','财务','核销完成','账单净额 '+money(due)+' · 贡献 '+money(statement(o).contribution))
    }
    break
   }
   default:throw Error('无法识别本次操作。')
  }
 }
 function restore(prefix,events){
  require(typeof prefix==='string'&&/^[A-Z0-9]{8}$/.test(prefix)&&Array.isArray(events)&&events.length<=20000,'跟单记录不可用。')
  const book=newRun(prefix)
  for(const cmd of events)change(book,cmd)
  return book
 }
 return {sizes,cartons,stops,unitTag,issues,serviceNames,labels,phase,money,open,inventory,statement,disposal,totals,restore,change,bit}
})()
