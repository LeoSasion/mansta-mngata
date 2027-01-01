// A station can advise but cannot book a movement. A link is scoped to its
// original lot and sequence. Changed source documents reopen read-only context.
const SeasonRelay=(()=>{
 const {money}=OrderBook,{sum,stores}=SeasonBook
 const routes={line:'batch',inspect:'batch',price:'price',sale:'orders',cash:'cash',short:'move',closing:'end'}
 const decode=code=>{
  const [,prefix,i,version,type,key]=code.split('/'),tab=routes[type]
  const row=RunDesk.cycles().find(r=>r.i===Number(i)&&r.base.prefix===prefix)
  if(!tab||!row)throw Error('找不到匹配的续单。')
  return {row,seq:Number(version),type,id:Number(key),tab}
 }
 function record(code){
  const {row:{base,state:s},seq,id,type}=decode(code)
  if(seq!==s.trail.length)throw Error('续单版本已变化。')
  const head=[['续单',base.id],['版本',base.revision+' · 第 '+SeasonBook.period(s).no+' 期']]
  const card=(title,task,x,info,advice,art={})=>({title,id:task,x,rows:[...head,...info],advice,art:{...art,season:code}})
  const review={owner:2,days:3,proof:1}
  switch(type){
   case 'line':{
    const n=sum(s.lots)-s.made
    if(n>0)return card('排程复核','16-03',{remain:0,rush:n,cap:60,due:5},
     [['剩余生产',n+' 件'],['工单',SeasonBook.mix(s.lots)]],'首单已完工，本批剩余件数按新增需求试排。单独试算不登记报工。')
    break
   }
   case 'inspect':
    if(s.repair)return card('返修件复验','17-04',{n:s.repair,bad:s.repair},
     [['待复验',s.repair+' 件'],['累计报工',s.made+' 件']],'逐件录入复验结果。岗位回执只预填本批通过数，仍须生产岗放行。',{checks:'0'.repeat(s.repair)})
    break
   case 'price':{
    const c=s.channels[id-1],fee=stores[c.store][1]+1200
    return card('渠道单件核价','18-04',{price:c.price/100,cost:(base.unit+fee)/100,ad:0},
     [['渠道',stores[c.store][0]],['生产成本',money(base.unit)],['渠道及单包运费',money(fee)],['现报价',money(c.price)]],
     '按一件一包试算。可将建议售价带回核价草稿，底价、审批和原锁库单不变。')
   }
   case 'sale':{
    const o=s.orders[id-1],x=SeasonBook.balance(s,o)
    return card('订单贡献核对','12-01',{gross:o.n*o.price/100,refund:x.refund/100,cost:(x.net-x.gain)/100,proof:o.status==='done'?0:2},
     [['原单',o.ref+' · R'+o.rev],['成交',o.n+' 件'],['已退',money(x.refund)],['费用及货品成本',money(x.net-x.gain)]],
     '按本单全部已确认退款和运费试算，不含仓库损耗。仍须回原单核对平台结款。')
   }
   case 'cash':{
    const d=s.cash.docs[id-1],p=d.pending||d.moves.findLast(r=>r.status==='posted')
    if(!p)break
    const ok=p.status==='posted'
    return card('流水回查','12-05',{due:p.amount/100,bank:ok?p.amount/100:0,proof:ok?0:2},
     [['单据',d.ref],['流水',p.serial],[p.sign>0?'收款':'付款',money(p.amount)]],
     '按单笔申请核对。回执未明时不得推断入账，岗位练习不更新出纳记录。')
   }
   case 'short':{
    const m=s.moves[id-1]
    return card('调拨差异复核','18-05',{...review},[['调拨单',m.ref],['待查',SeasonBook.mix(m.left)]],
     '安排调拨差异的负责人和期限，查回或核销仍在原调拨单办理。')
   }
   case 'closing':{
    const p=SeasonBook.period(s)
    return card('期末经营复核','18-05',{...review},[['本期贡献',money(p.contribution)],['结存',p.end.free+' 件'],['待办',SeasonBook.blockers(s).length+' 项']],
     '按本期结果安排复核责任与时限。交接不会替代实盘或结账。')
   }
  }
  throw Error('请在办理页重新核对来源。')
 }
 function button(s,type,id,label){
  const code=['season',s.base.prefix,s.base.i,s.trail.length,type,id].join('/')
  return `<button class="snLink" type="button" data-intake="${code}" aria-haspopup="dialog">${label} ↗</button>`
 }
 function returnTo(d){
  let args
  try{args=decode(d.art.season)}catch{return null}
  const {row:{i,state:s},seq,id,type,tab}=args
  const equal=seq===s.trail.length
  let fields=null,msg='回到同批办理页核对结果，原单保持不变。'
  if(!equal)msg='续单已有新进度。只定位原批次，不带入旧回执的数值。'
  else if(!s.closed&&!s.count){
   if(type==='inspect'&&d.id==='17-04'&&d.x.n===s.repair&&d.x.bad===0){
    fields={repair:d.x.n};msg='复验通过 '+d.x.n+' 件。只预填通过量，未放行入库。'
   }
   if(type==='price'&&d.id==='18-04'){
    msg='底价、成本或送审状态与建议不匹配。只打开原单。'
    const c=s.channels[id-1]
    if(c&&c.status!=='review'&&Math.round(d.x.price*100)>=c.floor&&Math.round(d.x.cost*100)===s.base.unit+stores[id-1][1]+1200){
     fields={price:d.x.price}
     msg='建议售价 '+money(Math.round(d.x.price*100))+'。只预填报价，请在原批核对底价并送审。'
    }
   }
  }
  return {label:fields?'带回续单草稿':'查看续单原件',detail:msg,go:()=>SeasonDesk.fromStation(i,tab,id,seq,fields,msg)}
 }
 return {button,record,returnTo}
})()
