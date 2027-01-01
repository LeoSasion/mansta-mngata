// A read-only join. Always scope a short document number to its source lot.
// L01 retains the pilot's cost basis and never becomes a sale of a later lot.
const SeasonLens=(()=>{
 const B=SeasonBook,{money,sizes}=OrderBook,{safe}=Studio
 const {link,tag,batchName,subtitle,small,panel,title,caption,note,select}=SeasonViews
 const types=['全部单据','销售','售后','收付','调拨','批次','报价','期末']
 const zero=()=>({key:'',kind:0,query:'',limit:24})
 let filter=zero(),lots=[],items=[],visible=[]
 const normalize=value=>String(value).normalize('NFKC').toLowerCase().replace(/[-_/·　]/g,'')
 function collect(rows,orderStatus){
  const orig=OrderDesk.snapshot(),sales=OrderDesk.followSales()
  const output=[],matrix=[]
  function put(lot,kind,name,detail,status,key,keywords='',risk=false){
   const search=normalize([lot.key,lot.label,lot.source,types[kind],name,detail,status,keywords].join(' '))
   output.push({lot,kind,name,detail,status,key,risk,search})
  }
  function payments(lot,book,jump){
   book.docs.forEach((d,i)=>{
    const pending=d.pending,rest=money(d.left),sign=d.sign>0?'收':'付'
    const state=pending?({review:'待复核',checking:'待回查',unknown:'回执未明'})[pending.status]:d.left?'待'+sign+' '+rest:'已核平'
    const name=d.ref.replace(lot.source+'-','')
    const ids=d.moves.map(p=>p.serial).join(' · ')
    put(lot,3,sign+'　'+name,d.party+'　'+money(Math.abs(d.due))+(ids?'　'+ids:''),state,jump(i+1),d.ref,pending?.status==='unknown')
   })
  }
  const first={key:'L01',source:orig.prefix,label:'云白 · V3',free:orig.rows.map(x=>x.available),locked:orig.locked,
   hold:orig.damaged+orig.frozen,move:0,sold:B.sum(sales.map(o=>o.closed?o.units:0)),profit:orig.contribution}
  matrix.push(first)
  put(first,5,'首单 · 240 件','首单经营进度',orig.done+' 单已结','hub')
  for(const sale of sales){
   const o=orig.orders[sale.id-1],ref='pilotOrder:'+sale.id
   put(first,1,o.ref,sizes[o.sku]+' × '+o.n+'　/　'+money(sale.price),o.action,ref,'LS-'+sale.listing)
  }
  const raw=OrderDesk.journal()
  for(const o of OrderBook.restore(raw.prefix,raw.events).orders)if(o.claim){
   const c=o.claim
   put(first,2,o.ref,'首单售后　/　'+['退货退款','换码','仅退差价'][c.kind],c.done?'已办理':OrderBook.labels[o.state],'pilotOrder:'+o.id)
  }
  payments(first,CashDesk.summary(),i=>'pilotCash:'+i)
  for(const {i,base,state:s} of rows){
   const a=B.totals(s),goto=(tab,id=0)=>'lot:'+i+':'+tab+':'+id
   const lot={key:tag(base),source:base.id,label:batchName(base),free:B.sellable(s),locked:a.locked,
    hold:a.hold,move:a.transit,sold:a.sold,profit:a.contribution}
   matrix.push(lot)
   put(lot,5,'LS-'+base.listing+'　'+base.name,base.label,subtitle(s),goto('batch'))
   for(const o of s.orders){
    const key=goto('orders',o.id),channel=B.stores[o.store][0],status=orderStatus(o)
    put(lot,1,o.ref+'　'+channel,B.mix(o.items)+'　/　'+money(o.price)+' × '+o.n,status,key,'销售单 R'+o.rev,!!o.gap||o.boxes.some(b=>b.state==='stalled'))
    const c=o.claim
    if(c){
     const info=c.exchange?'换码 '+sizes[c.sku]+' → '+sizes[c.to]:'退货 '+money(c.expected)
     put(lot,2,c.serial||c.ref,info+'　/　'+c.qty+' 件',status,key,channel+' '+c.ref,['unknown','stalled'].includes(c.stage))
    }
    for(const x of o.exchanges)if(x.ref!==c?.ref)
     put(lot,2,x.ref,'换码 '+sizes[x.sku]+' → '+sizes[x.to]+' × '+x.qty+'　/　'+B.depots[x.from],'已签收',goto('log',x.seq),channel)
    for(const x of o.returns)
     put(lot,2,x.serial,'退货 '+sizes[x.sku]+' × '+x.qty+'　/　'+B.reasons[x.reason],'已退 '+money(x.expected),goto('log',x.seq),channel)
   }
   for(const [j,m] of s.moves.entries()){
    const status={moving:'在途',short:'短收待查',found:'已查回',lost:'已报损',done:'已到齐'}[m.status]
    put(lot,4,m.ref,B.depots[m.from]+' → '+B.depots[m.to]+'　'+B.mix(m.lots),status,goto('move',j+1),'',m.status==='short')
   }
   for(const c of s.channels)if(c.rev||c.status==='live'){
    put(lot,6,B.stores[c.store][0]+'　'+(c.rev?'R'+c.rev:'原版'),money(c.price)+'　/　底价 '+money(c.floor),
     {review:'待审批',live:'已上架',change:'已退回'}[c.status],goto('price',c.store+1))
   }
   payments(lot,s.cash,j=>goto('cash',j))
   for(const p of s.periods)put(lot,7,'第 '+p.no+' 期','期末结存 '+p.end.free+' 件　/　贡献 '+money(p.contribution),'已结账',goto('end',p.no))
  }
  return {matrix,output}
 }
 function results(){
  const words=filter.query.trim().split(/\s+/).map(normalize)
  visible=items.filter(r=>(!filter.key||filter.key===r.lot.key)&&(!filter.kind||filter.kind===r.kind)&&words.every(k=>r.search.includes(k)))
  const found=visible.slice(0,filter.limit).map(r=>link(r.key,
   `<i>${r.lot.key}</i><span><b>${safe(r.name)}</b><small>${safe(r.detail)}</small></span><strong>${safe(r.status)} ↗</strong>`,'snHit'+(r.risk?' snCaution':''))).join('')
  return caption('匹配 '+visible.length+' 项',link('lens:reset','清除筛选'))+
   (found?`<div class="snHits">${found}${visible.length>filter.limit?link('lens:more','再看 '+Math.min(24,visible.length-filter.limit)+' 项 ↓'):''}</div>`:
    note('没有匹配单据。可清除筛选，或只搜一段流水号。'))
 }
 function pane(root,side){
  root.querySelector('.snTrace').classList.toggle('snShowRecords',side==='records')
  for(const b of root.querySelectorAll('.snLensTabs button'))b.setAttribute('aria-pressed',b.dataset.sn==='lens:panel:'+side)
 }
 function update(root,op,v){
  const list=root.querySelector('#snHits')
  if(!list)return
  if(op==='export')return report()
  if(op==='panel')return pane(root,v)
  if(op==='reset')filter=zero()
  if(op==='batch')filter.key=filter.key===v?'':v
  if(op==='text'){
   const fields=k=>root.querySelector('[name='+k+']').value
   Object.assign(filter,{key:fields('traceLot'),kind:+fields('traceKind'),query:fields('traceFind')})
  }
  filter.limit=op==='more'?filter.limit+24:24
  const scroll=op==='more'?list.querySelector('.snHits')?.scrollTop:0
  list.innerHTML=results()
  if(scroll&&list.querySelector('.snHits'))list.querySelector('.snHits').scrollTop=scroll
  root.querySelector('[name=traceLot]').value=filter.key
  if(op==='reset'){
   root.querySelector('[name=traceFind]').value=''
   root.querySelector('[name=traceKind]').value='0'
  }
  root.querySelectorAll('[data-sn^="lens:batch:"]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.sn==='lens:batch:'+filter.key))
  root.querySelector('[data-sn="lens:export"]').disabled=!visible.length
  if(op==='batch'){
   pane(root,'records')
   const target=root.querySelector('.snRight')
   target.focus({preventScroll:true});target.scrollIntoView({block:'nearest'})
  }
  if(op==='reset')root.querySelector('[name=traceFind]').focus()
 }
 function report(){
  if(!visible.length)return
  PilotUI.csv('YW01-全款联查',[['批次','来源','版型','单据类型','单据','明细','状态'],
   ...visible.map(r=>[r.lot.key,r.lot.source,r.lot.label,types[r.kind],r.name,r.detail,r.status])])
 }
 function page(rows,orderStatus){
  const {matrix,output}=collect(rows,orderStatus)
  lots=matrix;items=output
  if(!lots.some(l=>l.key===filter.key))filter.key=''
  const total=k=>B.sum(lots.map(l=>l[k]))
  const free=B.each(i=>B.sum(lots.map(l=>l.free[i])))
  const max=Math.max(1,...lots.flatMap(l=>l.free))
  const scale=lots.map(l=>link('lens:batch:'+l.key,
   `<span>${l.key}<small>${l.label}</small></span>${l.free.map(n=>`<i style="--q:${n/max}">${n}</i>`).join('')}<b>${B.sum(l.free)}</b>`,
   'snHeat','aria-pressed="'+(filter.key===l.key)+'"')).join('')
  const summary=`<div class="snMetrics" style="--cnt:4">${small('可售 · 件',B.sum(free),'snEm')+small('锁库 / 在途调拨',total('locked')+' / '+total('move'))+small('已结净销 · 件',total('sold'))+small('已结贡献',money(total('profit')))}</div>`
  const left=title('全款可售分布',lots.length+' 个批次 · YW-01')+
   `<div class="snHeatmap"><div class="snHeat"><span>各批可售</span>${sizes.map(k=>'<b>'+k+'</b>').join('')}<b>合计</b></div>${scale}
   <div class="snHeat snSum"><span>全款</span>${free.map(n=>'<b>'+n+'</b>').join('')}<b>${B.sum(free)}</b></div></div>`+
   note('点选批次筛查原单。锁库、调拨在途、隔离和冻结均未计入可售。')+
   caption('分批结果','隔离与冻结　/　已结贡献')+
   lots.map((l,n)=>SeasonViews.line(n?'lot:'+rows[n-1].i+':board:0':'hub',l.key+'　'+l.label,l.hold+' 件　/　'+money(l.profit))).join('')
  const sample=items.find(r=>r.kind===1&&r.lot!==lots[0])
  const hint=sample?sample.lot.key+' '+sample.name.split('　')[0]:'L01'
  const right=title('单据联查',link('lens:export','导出筛选结果 ↓'))+
   `<label class="snFinder">批次、订单、退换单或流水号<input type="search" maxlength="100" name="traceFind" value="${safe(filter.query)}" placeholder="例如 ${safe(hint)}，也可输入流水号"></label>
   <div class="snGrid">${select('traceLot','范围',[['','全部批次'],...lots.map(l=>[l.key,l.key+' '+l.label])],filter.key)+select('traceKind','类别',types,filter.kind)}</div>
   <div aria-live="polite" id="snHits">${results()}</div>`
  const records=!!(filter.key||filter.query||filter.kind)
  const chooser=`<div class="snLensTabs">${link('lens:panel:matrix','各批可售','snSwitch','aria-pressed="'+!records+'"')+link('lens:panel:records','查找单据','snSwitch','aria-pressed="'+records+'"')}</div>`
  return summary+chooser+panel(left,right,'snTrace'+(records?' snShowRecords':''))
 }
 return {page,update,collect}
})()
