// These are checkpoints, built from the same commands as a manual run.
// The journal is validated by the normal import path before the first write.
const RunScenes=(()=>{
 const list=[
  ['short',2,'来料短缺','面料缺 25 米','来料 180 米，5 米不合格。180 件还不能开裁。','核收补料','领料出库','签排产能'],
  ['stop',4,'首件停线','领高超出 3 mm','实测 55 mm，盘扣偏位 4 mm。复核两处工艺后才能批量缝制。','修正工艺','重测首件','分包报工'],
  ['proof',5,'上架驳回','236 件待上架','渠道退回了成分说明。核对报告与封样，补证后按新申请号查回执。','核对证据','补件送审','查上架回执'],
  ['count',6,'盘点差异','M 码少 1 件','M 码账面 83 件，初盘 82 件。该尺码停售，其他尺码仍可接单。','查出入库','重新盘点','复核解冻'],
  ['refund',6,'退款未明','¥838 待回查','3 件中退回 2 件，1 件隔离。原退款尚未确认，先查回执再核账。','查原退款','核对净额','处理退件'],
  ['gap',6,'结算少款','账单少了 ¥8','已签收 3 件，平台账单仅 ¥1,177。核对服务费和运费，找出差额。','查费用','核实结款','认领回款'],
  ['bank',7,'回款在途','首笔 ¥592.50','应收 ¥1,185，半款回执未明。按原流水号回查，确认后再核销余款。','查银行流水','核销尾款','支付采购款'],
  ['review',8,'复盘决策','贡献 ¥540','货款收齐，采购已付 ¥8,400。只有 1 笔成交，下一批该怎么做？','签收经营结果','交付下一岗','主管验收']
 ]
 function make(code){
  if(!list.some(row=>row[0]===code))throw Error('找不到这段练习。')
  const prefix=OrderDesk.token(),rates=[28,4,10,18,30],mix=0
  const plan={rush:120,strategy:'外协',ad:68,loss:21,lead:5,budget:18000}
  const log=[{type:'apply',rates,mix,budget:36000},{type:'approve'}]
  const funds=[499,80,399],flags={discrepancy:false,pending:null,planned:false,approved:false,listed:false,listing:'',feedback:false}
  const draft={title:'云纹立领外套',verified:false,include:[true,true,true,false],approved:''}
  const x={log,run:prefix,plan,packs:[],decision:null,transfer:null,qc:[],parts:[0,1,2],values:funds,flags,draft,recipe:null,
   checks:[[true,true,true,false],[false,false,false,false]]}
  const supply=[{kind:'request',opening:[250,240,110],rates:rates.slice(0,3)},{kind:'approve'},
   {kind:'receive',received:[180,300,160],rejected:[5,0,0]}]
  const events=[],order={prefix,events,selected:0},cash=[]
  const data={format:'YW01-run-1',prototype:x,order,supply,cash,review:[]}
  if(code==='short')return data
  supply.push({kind:'receive',received:[25,0,0],rejected:[0,0,0]},{kind:'issue'},{kind:'settle',invoice:840000})
  flags.planned=true
  log.push({type:'dispatch',mode:plan.strategy,rush:plan.rush},{type:'cut',qty:180,lot:0})
  if(code==='stop'){
   log.push({type:'gauge',high:55,offset:4})
   return data
  }
  log.push({type:'gauge',high:50,offset:1},...[0,1,2].map(i=>({type:'sew',i,n:60,bad:0})),
   {type:'final',good:236,bad:4},{type:'receive',confirm:true})
  const sizes=RunBook.mixes[mix],price=(funds[0]-funds[1])*100,listing=OrderDesk.token()
  const published=code!=='proof'
  x.checks[0][3]=published
  x.checks[1]=[true,true,false,false]
  x.recipe={scene:0,ratio:1,look:2,shift:50,lock:true,zoom:84}
  draft.verified=true
  draft.include[3]=true
  const copy=draft.approved=Studio.productText(draft,funds[0])
  Object.assign(flags,{approved:true,listed:published,listing:published?listing:''})
  const signature=JSON.stringify([funds,copy,true,x.recipe,sizes.map(n=>n-1)])
  x.packs.push({id:listing,signature,price,qty:236,copy,status:published?'published':'rejected'})
  if(!published)return data
  if(code==='count'){
   events.push({type:'count',sku:1,plan:sizes,mask:0,rev:0,ver:0,n:sizes[1]-2,damaged:0})
   return data
  }
  order.selected=1
  const lot=RunBook.state(log)
  events.push({type:'reserve',id:1,sku:1,n:3,price,floor:funds[2]*100,source:1,listing,
   fee:2000,ad:plan.ad*100,freight:1200,cost:Math.round((lot.cost+lot.extra)*100/240),plan:sizes,mask:0})
  const step=(type,fields={})=>events.push({type,id:1,rev:events.length,...fields})
  step('pick',{sku:1,n:3})
  step('ship',{express:0})
  step('sign')
  if(code==='refund'){
   step('claim',{kind:0,n:2,reason:1})
   step('inspect',{good:1})
   step('approve')
   step('query',{found:0})
   return data
  }
  step('complete')
  const o=OrderBook.restore(prefix,events).orders[0],due=OrderBook.statement(o).due
  step('checkBill',{deposit:code==='gap'?due-800:due})
  if(code==='gap')return data
  function receipt(id,ref,due,amount,final){
   const ticket={ref,due,id}
   cash.push({...ticket,type:'propose',amount,sign:Math.sign(due),serial:'SIM-'+String(id).padStart(4,'0')},
    {...ticket,type:'send',confirm:true},{...ticket,type:final})
  }
  receipt(1,o.ref,due,due/2,code==='bank'?'unknown':'confirm')
  if(code==='bank')return data
  receipt(2,o.ref,due,due/2,'confirm')
  receipt(3,'PO-YW01-01',-840000,840000,'confirm')
  x.qc=[[1,1,1,1]]
  step('release',{mask:15})
  return data
 }
 return {list,make}
})()
