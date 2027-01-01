// Project an accepted handover into an independent next lot. The projection
// uses the signed evidence, never the current price slider or sample draft.
const SeasonSource=(()=>{
 const B=SeasonBook,{sum}=B,{money}=OrderBook
 const names=['V4 量产','试销扩量','补单到仓']
 const scenes=[
  ['intake','补单入库','66 件','按四码验收，分到两仓。','batch',0],
  ['variant','改款量产','V4 烟蓝','从两件合格试样到首张生产单。','batch',0],
  ['trial','试销扩量','净销 3 件','按试销结果重排生产和渠道。','batch',0],
  ['short','调拨短收','M 码少 2 件','查回或报损，核对两仓的可售数。','move',1],
  ['split','跨仓拆单','12 件 · 2 包','改配货方案，逐包出库与签收。','orders',1],
  ['exchange','跨仓换码','M → L','预留新码，收回旧件，补发后核对运费。','orders',1],
  ['refund','退货未明','¥838','退回两件，按原号回查再处置隔离件。','orders',1],
  ['gap','平台少结','差 ¥8','核对退货运费与结款金额。','orders',1],
  ['bank','分次收款','半款待查','核销原流水，收尾款并支付本批货款。','cash',2],
  ['closing','月末盘点','账实差 1 件','按仓复点，核对净现金和期末结存。','end',0],
  ['credit','跨期退货','第 2 期','上期已结，本期补扣退款与退件运费。','orders',1],
  ['reprice','渠道换价','2 个渠道','对照原价锁库单，核准直播间新报价。','price',2],
  ['multi','多批并行','3 份交付','同款不同批，追溯原始决策与收支。','board',0]
 ]
 function eligible(t,r){
  return r.done&&!r.stopped&&(!r.fix||r.fix.phase==='closed')&&
   (t.choice===0?r.pass>0:t.choice===1?r.got.some(o=>o.units>0):r.total>0)
 }
 function source(t,i,{prefix,lot,packs,sales,bills}){
  if(!RunFollow.enabled(t)||!RunFollow.closed(t))return null
  const r=RunFollow.watch(t,t.execution,sales,bills)
  if(!eligible(t,r))return null
  const k=t.choice,pack=packs.find(p=>p.id===t.source&&p.status==='published')
  if(!pack||!lot.ready)throw Error('未找到对应的上架记录。')
  const design=k===0?{...t.basis.sample.design}:{color:0,length:78,neck:5,trim:0}
  const extra=k===0?((design.color?4:0)+design.trim*6+Math.max(0,design.length-78))*100:0
  const unit=k===2?t.basis.cost:lot.unit*100+extra
  if(k===2&&unit!==lot.unit*100)throw Error('补单成本与原款不一致。')
  const floor=Math.round(JSON.parse(pack.signature)[0][2]*100),price=pack.price
  const units=sum(r.got.map(o=>o.units)),gain=sum(r.got.map(o=>o.gain))
  const lots=k===2?r.booked.slice():k===1?[6,Math.min(48,Math.ceil(units/3)*6+6),12,6]:[6,18,18,6]
  const limit=k===2?t.basis.budget:1800000
  // L is a commercial lot. B01–B04 are cutting bundles inside the pilot.
  // A saved pilot from the first preview keeps its original document IDs.
  const suffix=String(i+2).padStart(2,'0'),key='L'+suffix,root='YW01-'+prefix+'-'
  const legacy=root+'B'+suffix
  const id=typeof t.season?.source==='string'&&t.season.source.startsWith('["'+legacy+'",')?legacy:root+key
  const label=['试样 '+r.pass+' 件合格','试销净售 '+units+' 件 · 贡献 '+money(gain),'D'+r.day+' 到齐 · '+sum(lots)+' 件'][k]
  const anchor=JSON.stringify([id,t.source,t.version,k,t.round,t.after,t.basis,t.params,t.execution,t.remedy||[],price,floor,unit,lots])
  return {id,key,prefix,i,kind:k,name:names[k],revision:k===0?'V4':'V3',design,extra,unit,floor,price,limit,lots,label,anchor,listing:t.source}
 }
 // Sales numbers are scoped to a lot. A bank reference, in contrast,
 // denotes one movement across all lots in this exercise.
 function serials(rows,bills){
  const used=new Map()
  function add(tag,{serial}){
   if(used.has(serial))throw Error('此流水号已登记于 '+used.get(serial)+'，请按原号回查。')
   used.set(serial,tag)
  }
  for(const d of bills)for(const payment of d.moves)add('L01',payment)
  for(const {base,state} of rows)for(const payment of state.cash.rows)add(base.key,payment)
  return used
 }
 function list(all,ctx){
  const rows=all.flatMap((t,i)=>{
   const base=source(t,i,ctx)
   if(!base){
    if(t.season!==undefined)throw Error('尚未验收的方案不能附带续单。')
    return []
   }
   const state=B.replay(base,t.season)
   return [{i,base,state}]
  })
  serials(rows,ctx.bills)
  return rows
 }
 function jobs(rows){
  const items=[]
  for(const {i,base,state:s} of rows){
   if(s.closed)continue
   const tag=base.key
   const add=(tab,id,op,label,status,next,risk=false)=>{
    const a=B.actor(op)
    items.push({k:['season',i,tab,id].join(':'),owner:B.roles[a],lane:[0,3,1,2,2,2,3,3][a],
     subject:tag+' · '+label,status,next,risk,keywords:base.id+' 续单 '+base.name})
   }
   const step={plan:['submit','退回重排','重提分码'],review:['approve','计划待批','核对预算与配比'],
    sewing:s.made===sum(s.lots)?['repair','返修待复验','复验隔离件']:['produce','生产中','分次报工'],
    arrival:['receive','待签收','核对四码']}
   if(step[s.phase]){
    const [op,status,next]=step[s.phase]
    add('batch',0,op,base.name,!s.trail.length&&s.phase==='plan'?'待编计划':status,next,!!s.returned&&s.phase==='plan')
    continue
   }
   for(const c of s.channels)if(c.status==='review')add('price',c.store+1,'list',B.stores[c.store][0],'待复核报价',money(c.price))
   for(const [j,m] of s.moves.entries())if(sum(m.left)){
    const short=m.status==='short'
    add('move',j+1,'arrive',m.ref,short?'短收待查':'调拨在途',B.mix(m.left),short)
   }
   if(sum(s.hold.flat()))add('move',0,'salvage','退件仓','隔离 '+sum(s.hold.flat())+' 件','整修复验或报损',true)
   for(const o of s.orders){
    if(['void','done'].includes(o.status))continue
    const q=(op,status,next,risk)=>add('orders',o.id,op,o.ref,status,next,risk)
    if(o.claim){
     const c=o.claim
     if(c.exchange){
      q(...({return:['take','换码待收货',c.ref],dispatch:['reship','待补发',c.ref],replacement:['swapSign','换码待签收',c.ref],stalled:['swapFind','补发件滞留',c.ref,true]})[c.stage])
      continue
     }
     q(...({return:['take','退件待收货',c.ref],review:['refund','退款待审核',money(c.expected)],
      sent:['confirm','查退款回执',c.serial],unknown:['confirm','回执未明',c.serial,true]})[c.stage])
    }else if(o.status==='signed')q('bill',o.gap?'结款差异 '+money(o.gap):'已签收','核对平台账单',!!o.gap)
    else{
     const box=o.boxes.find(b=>b.state==='stalled')||o.boxes.find(b=>b.state==='held')||o.boxes.find(b=>b.state==='sent')
     q(box.state==='sent'?'sign':'ship',({stalled:'包裹滞留',held:'待发货',sent:'在途待签收'})[box.state],B.depots[box.at],box.state==='stalled')
    }
   }
   for(const [j,d] of s.cash.docs.entries())if(d.left){
    const p=d.pending
    add('cash',j+1,p?.status==='review'?'release':'pay',d.party,
     p?({review:'待复核',checking:'待回查',unknown:'回执未明'})[p.status]:d.sign===1?'待收款':'待付款',
     p?.serial||money(d.left),p?.status==='unknown')
   }
   if(s.periods.length&&s.trail.length===s.periods.at(-1).last+1){
    add('orders',0,'lock',base.name,'新账期','继续接单或办理跨期售后')
   }else if(!B.blockers(s).length)add('end',0,s.count?'close':'count',base.name,
    s.count?s.count.diff?'盘点差异':'待结账':'可盘点',s.count?.diff?'按仓复核':'核对期末结存',!!s.count?.diff)
  }
  return items
 }

// All sample checkpoints follow the same order, review, receipt and cash rules
 // as the manual path. Opening the selector never posts any of these events.
 function sample(code,walk=false){
  if(!scenes.some(r=>r[0]===code))throw Error('请选择续单情境。')
  const data=RunScenes.make('review'),{prototype:x,order,supply,cash}=data
  const {prefix,events}=order,lot=RunBook.state(x.log),packs=x.packs,pack=packs[0]
  const book=()=>OrderBook.restore(prefix,events)
  function facts(){
   const b=book(),tot=OrderBook.totals(b),sales=OrderDesk.followSales(b)
   const docs=b.orders.map(o=>({ref:o.ref,due:OrderBook.statement(o).due}))
   const fin=CashBook.replay([...docs,{ref:'PO-YW01-01',due:-840000}],cash)
   const version=JSON.stringify([prefix,events.length,tot.contribution,tot.done,tot.available,tot.damaged,supply.length,cash.length,fin.net,15,[],packs.map(p=>[p.id,p.status])])
   return {prefix,lot,packs,sales,bills:fin.docs,b,tot,version}
  }
  function nextSale(){
   const id=book().orders.length+1
   events.push({...events[0],id,mask:15})
   let rev=0
   const step=(type,props={})=>events.push({id,type,rev:++rev,...props})
   step('pick',{sku:1,n:3});step('ship',{express:0});step('sign');step('complete')
   const sale=book().orders.at(-1),due=OrderBook.statement(sale).due
   step('checkBill',{deposit:due})
   const d={ref:sale.ref,due,id:cash.filter(v=>v.type==='propose').length+1}
   cash.push({...d,type:'propose',sign:1,amount:due,serial:'SIM-'+String(d.id).padStart(4,'0')},{...d,type:'send',confirm:true},{...d,type:'confirm'})
   return id
  }
  x.flags.feedback=true;x.prior=[]
  function sign(choice){
   if(x.transfer)x.prior.push(x.transfer)
   const {b,tot,version}=facts()
   const t={choice,version,days:3,round:1,status:'accepted',reason:0}
   x.decision={version,choice,days:3,total:tot.done,margin:tot.contribution}
   x.transfer=t;RunFollow.attach(t,b.orders.length,pack.id)
   if(choice===0){
    x.sample={design:{color:1,length:80,neck:5.5,trim:1},checks:['color','length','neck','trim'],ready:true}
    t.basis={sample:structuredClone(x.sample)};t.params={val:2}
    for(let i=0;i<2;i++)t.execution.push({type:'measure',length:800,neck:55,detail:0})
   }else if(choice===1){
    t.basis={price:pack.price,stock:tot.available,cost:events[0].cost,fee:2000,ship:1200,loss:2100}
    t.params={val:204,count:3}
    t.execution.push({type:'include',id:nextSale()})
   }else{
    const rows=OrderBook.inventory(b),stock=rows.map(r=>r.available)
    t.basis={stock,sold:rows.map(r=>r.out-r.back),cost:lot.unit*100,budget:1800000,days:5,cap:60}
    const lots=[12,24,18,12]
    t.params={need:B.combine(stock,lots)}
    t.execution.push({type:'issue',confirm:true},...lots.map((n,i)=>({type:'receive',n,i,bad:0,day:2})))
   }
   t.val=RunProof.evaluate(choice,t.basis,t.params).val
   t.execution.push({type:'finish',confirm:true})
  }
  if(code==='multi'){sign(0);nextSale();sign(1);sign(2)}
  else sign(code==='variant'?0:code==='trial'?1:2)
  const ctx=facts(),all=[...x.prior,x.transfer]
  for(const [i,t] of all.entries()){
   const base=source(t,i,ctx)
   let s=B.replay(base)
   const act=(op,params)=>{
    const cmd=B.command(s,op,params),a=B.append(base,t.season,cmd)
    t.season=a.journal;s=a.state
   }
   if(base.kind!==2){
    if(code==='multi'){
     act('submit',{lots:base.lots})
     if(!i){act('approve');act('produce',{qty:sum(base.lots),bad:2})}
    }
    continue
   }
   if(code==='intake')continue
   act('receive',{lots:s.lots})
   act('send',{at:0,qty:[0,code==='short'?16:14,0,0]})
   act('arrive',{id:1,qty:[0,14,0,0]})
   if(code==='short')continue
   act('lock',{items:[2,10,0,0],store:0,first:1,mode:0,cut:0,ads:6000})
   if(code==='reprice'){
    act('publish',{store:1,price:43900,floor:40900})
    act('publish',{store:0,price:42900,floor:39900})
    act('list',{store:0})
    continue
   }
   if(code==='split'||code==='multi')continue
   for(const at of [0,1]){act('ship',{id:1,at});act('sign',{id:1,at})}
   if(code==='exchange')continue
   act('claim',{id:1,sku:1,qty:2,reason:1});act('take',{id:1,at:1,good:1})
   act('refund',{id:1,amount:s.orders[0].claim.expected});act('timeout',{id:1})
   if(code==='refund')continue
   act('confirm',{id:1});act('salvage',{at:1,qty:1,sku:1})
   const amount=B.balance(s,s.orders[0]).amount
   act('bill',{id:1,amount:amount-800})
   if(code==='gap')continue
   act('bill',{id:1,amount})
   function receipt(doc,amount,unknown){
    const row=s.cash.rows.length+1
    act('pay',{doc,amount,serial:'SIM-'+(2000+row),sign:s.cash.docs[doc-1].sign})
    act('release',{doc,row})
    if(unknown)act('unknown',{doc,row})
    if(code!=='bank')act('post',{doc,row})
   }
   receipt(2,amount/2,true)
   if(code==='bank')continue
   receipt(2,amount/2);receipt(1,s.cash.docs[0].left)
   if(code==='credit'){
    act('count',{east:s.stock[0],south:s.stock[1]})
    act('close');act('carry')
    act('claim',{id:1,sku:1,qty:1,reason:0})
    if(walk){
     act('take',{id:1,at:0,good:1})
     act('refund',{id:1,amount:s.orders[0].claim.expected});act('confirm',{id:1})
     act('bill',{id:1,amount:B.due(s,s.orders[0])})
     receipt(3,s.cash.docs[2].left)
     act('count',{east:s.stock[0],south:s.stock[1]})
     act('close')
     return {base,data}
    }
   }else act('count',{east:B.combine(s.stock[0],[0,1,0,0],-1),south:s.stock[1]})
  }
  return data
 }
 const make=code=>sample(code)
 const story=()=>sample('credit',true)
 return {list,eligible,scenes,make,jobs,story,serials}
})()
