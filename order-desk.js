// The showroom only replays local, fictional decisions. No account, platform or order API is used.
const OrderDesk=(()=>{
 const B=OrderBook,{sizes,issues,serviceNames,labels,phase,money}=B
 const key='mngata.order.v1:'+location.pathname
 const token=()=>Array.from(crypto.getRandomValues(new Uint8Array(4)),x=>x.toString(16).padStart(2,'0')).join('').toUpperCase()
 const cents=x=>Math.round(x*100)
 const amount=v=>/^-?\d{1,9}(\.\d{1,2})?$/.test(v)?cents(Number(v)):NaN
 const integer=v=>/^\d{1,3}$/.test(v)?Number(v):NaN
 const find=sel=>content.querySelector(sel)
 const btn=(cmd,text,main=false)=>`<button type="button" data-od="${cmd}" class="${main?'cta':'odLink'}">${text}</button>`
 const primary=text=>`<button type="submit" class="cta" id="odSubmit">${text} →</button>`
 const field=(label,name,v,decimal=false)=>`<label>${label}<input name="${name}" value="${v}" inputmode="${decimal?'decimal':'numeric'}" autocomplete="off" maxlength="12"></label>`
 const select=(label,name,rows,at=0)=>`<label>${label}<select name="${name}">${rows.map((x,i)=>x==null?'':`<option value="${i}" ${i===at?'selected':''}>${x}</option>`).join('')}</select></label>`
 const pair=(k,v)=>`<div><span>${k}</span><b>${v}</b></div>`
 const positions=['锁库','拣货','运输','签收','售后','核账','结单']
 const hints=['按已核准的活动价锁定可售件数。','核对尺码、件数和运费，发货才扣实存。','按运单签收，也可以先申请拦截。','签收后可以登记一笔售后，或直接交财务。','按原单验货、复核、处理回执。','把账单净额与应结款逐分核对。','结单后可在成交复盘核查净收入和贡献。']
 let book,events=[],selected=0,volatile=false,warning=''
 try{
  const stored=JSON.parse(Ops.readJournal(key,'order'))
  if(stored){
   book=B.restore(stored.prefix,stored.events)
   events=stored.events
   selected=book.orders[stored.selected-1]?.id||0
  }
 }catch{volatile=true;warning='无法读取本标签页记录，新的演练只保留到刷新前。'}
 if(!book)book=B.restore(token(),[])
 const retain=()=>{
  if(!volatile)try{sessionStorage.setItem(key,JSON.stringify({prefix:book.prefix,events,selected}))}
  catch{volatile=true;warning='缓存空间不可用，最新操作仅在当前页面有效。'}
 }
 const published=()=>batch.listed&&priceReview().approved&&!!batch.listing
 const linked=()=>published()?book.orders.filter(o=>o.listing===batch.listing&&o.state!=='cancelled'):[]
 function reportData(){
  const t=B.totals(book),closed=book.orders.filter(x=>x.state==='closed')
  const items=closed.map(x=>{
   const s=B.statement(x)
   return {ref:x.ref,size:sizes[x.sku],n:x.n,refund:s.refund,net:s.net,contribution:s.contribution}
  })
  return {...t,items,qty:items.reduce((n,o)=>n+o.n,0),version:events.length}
 }
 const current=()=>book.orders[selected-1]
 const feedbackRows=(data=book)=>data.orders.filter(o=>o.state==='closed'&&o.claim&&o.claim.reason<3).map(o=>({
  id:o.id,ref:o.ref,size:sizes[o.sku],reason:o.claim.reason,n:o.claim.n,action:serviceNames[o.claim.kind]
 }))
 const pickOrder=()=>linked().find(B.open)||linked().at(-1)
 const preview=()=>Ops.run?.awaitingStock()?{...book,plan:[0,0,0,0],mask:0}:book.plan?book:{...book,plan:Ops.firstPlan(),mask:Ops.releaseMask()}
 const fresh=()=>book.plan?sizes.filter((_,i)=>B.bit(Ops.releaseMask()&~book.mask,i)):[]
 function sync(){
  const job=pickOrder()
  $('#odTicket').textContent=job?labels[job.state]+' · 跟单 ↗':published()?'按上架价建单 ↗':'订单履约 ↗'
  const {done,damaged}=B.totals(book)
  const quality=$('#trace [data-order-open]')
  if(quality)quality.textContent=damaged?'隔离 '+damaged+' 件 ↗':'首批跟单 ↗'
  $('#cockpit [data-order-open]').textContent=done?'复盘 '+done+' 单 ↗':'成交复盘 ↗'
 }
 function commit(cmd){
  if(Ops.run?.awaitingStock())throw Error('首单尚未签收入库。')
  if(cmd.type==='reserve'&&Ops.run?.started()&&(!Ops.run.canSell()||cmd.source!==1||cmd.listing!==batch.listing))throw Error('请按已上架的首单版本接单。')
  if(events.length>=20000)throw Error('本标签页的跟单记录已满，请先导出。')
  const next=structuredClone(book)
  B.change(next,cmd)
  book=next
  events.push(cmd)
  if(cmd.type==='reserve'){selected=cmd.id;search='';scope='all'}
  retain()
  if(cmd.type==='reserve'&&cmd.source)batch.feedback=false
  renderMap()
  document.dispatchEvent(new Event('orderchange'))
 }
 function formula(o){
  const f=B.statement(o)
  return `<div class="odFigures">
   ${pair('原单实付',money(o.n*o.price))}${pair('已退',money(f.refund))}
   ${pair('平台费 / 运费',money(f.fees)+' / '+money(f.freight))}
   ${pair('应结款',money(f.due))}${pair('货品 / 推广',money(f.cost)+' / '+money(f.ad))}
   ${o.quality?pair('修复回库 − 返修费',money(f.adjustment)):''}
   ${pair('本单贡献',money(f.contribution))}
  </div>`
 }
 function panel(o,mode){
  const a=o?.claim,r=B.inventory(preview()),s=Ops.s
  const available=i=>sizes[i]+' 码 · '+(r[i].blocked?'盘点暂停':'可售 '+r[i].available)
  const intro=(title,note,form,actions)=>`<h3>${title}</h3><p>${note}</p>${form}<div class="odActions">${actions}</div>`
  const park=btn('freeze','暂停发货')+btn('void','撤单')
  const receipt=a?'RF-'+o.ref.slice(3):''
  const summary=a&&`${issues[a.reason]} · ${a.kind===1?'换 '+sizes[a.to]+' 码':money(a.amount)}${a.n?'，验收合格 '+a.good+' 件，初检隔离 '+(a.n-a.good)+' 件':''}。`
  if(!o){
   const ready=published(),cost=cents(s.cost+s.extra/s.qty)
   const idx=r[1].available?1:Math.max(r.findIndex(x=>x.available>0),0)
   return intro('云纹外套 · 新订单',ready?'本轮活动价已核准，可直接沿用。':'当前上新尚未完成。先用练习店的核准价，或返回泳道继续上新。',
    `${select('成交来源','source',[Ops.run?.started()?null:'练习店　¥419 / 件',ready?'本轮上架　'+money(cents(charge()))+' / 件':null],+ready)}
     <div class="odFields">${select('尺码','sku',sizes.map((_,i)=>available(i)),idx)}${field('件数','n',1)}</div>
     <div class="odSum"><span>实收合计</span><strong id="odTotal"></strong></div>
     <p class="odHint">每件成本 ${money(cost)} · 平台 ¥${s.fee} · 推广 ¥${s.ad}　每单运费 ¥${s.freight}</p>`,
     primary('收款并锁库')+(!ready?btn('swim','继续上新 ↗'):''))
  }
  if(mode==='quality'){
   const q=o.quality,d=B.disposal(o)
   const line='隔离 '+d.held+' 件 · '+issues[a.reason]+'。'
   if(!q)return intro('品控分拣',line+'可修件按每件 ¥8 加工。无法维修的部分待仓库确认报损。',
    field('送修件数（全部报损填 0）','repair',d.held)+'<p class="odCalc" id="odTotal"></p>',primary('提交分拣')+btn('back','返回'))
   if(q.good==null)return intro('逐件复检',line+'送修 '+q.repair+' 件，复检未通过的部分待报损。',
    field('修复合格件数','recovered',q.repair)+'<p class="odCalc" id="odTotal"></p>',primary('提交复检')+btn('back','稍后复检'))
   return intro(q.posted?'处置回执':'签收处置',line+'原单结算净额保持不变。',
    `<div class="odFigures">${pair('修复入库 / 报损',q.good+' / '+(d.held-q.good)+' 件')}
     ${pair('回收成本 / 返修费',money(o.cost*q.good)+' / '+money(d.cost))}
     ${pair('贡献调整',money(o.cost*q.good-d.cost))}</div>
     ${q.posted?'':`<label class="odAck"><input name="accept" type="checkbox">已核对归库件和报损件</label>`}`,
     q.posted?btn('ledger','查看成交复盘 →',true)+btn('back','返回原单'):primary('确认处置')+(q.repair?btn('recount','退回复检'):'')+btn('back','返回'))
  }
  if(mode==='void')return intro('确认取消订单？','退还 '+money(o.price*o.n)+'，释放 '+sizes[o.sku]+' 码 '+o.n+' 件，本单将结束。','',btn('cancel','确认撤单',true)+btn('back','保留订单'))
  const frozen=o.state==='packed'?o.sku:o.state==='review'&&a.kind===1?a.to:null
  if(frozen!==null&&r[frozen].blocked)return intro(sizes[frozen]+' 码暂停出库','本单已预留，待该尺码盘点复核后再发货。库存数未改写。','',
   `<button type="button" data-bin="${frozen}" class="cta">去复盘库存 →</button>`+(o.state==='packed'?park:btn('reject','退回修正')))
  switch(o.state){
   case 'reserved':return intro('拣货复核','核对货位标签和实际拣货件数，错码或少件会被拦下。',
    `<div class="odFields">${select('货位标签','sku',sizes.map(k=>'YW-01-'+k),o.sku)}${field('已拣件数','n',o.n)}</div>`,primary('确认拣货')+park)
   case 'frozen':return intro('客服暂停出库','订单备注需要核实，仓库仍为你保留 '+o.n+' 件。','',btn('resume','已核实，恢复发货 →',true)+btn('void','撤单'))
   case 'packed':return intro('打包出库','发货后从实存和锁库各扣 '+o.n+' 件，可售量保持不变。',
    select('配送方式','express',['标准件　'+money(o.freight),'次日达　'+money(o.freight+800)]),primary('发货')+park)
   case 'moving':if(o.delayed)return intro('包裹滞留','催派单 CP-'+o.id+'-'+o.attempts+' 尚无回执。回查前不能确认签收。','',btn('warehouse','按原号回查 →',true)+(o.failedStop?'':btn('intercept','申请拦截')))
    return intro('包裹在途',o.failedStop?'承运商回报已派送，无法再拦截。签收后可办理退换。':'确认签收，或在顾客申请取消时通知物流拦截。',
    `<div class="odSlip">${o.express?'次日达':'标准件'}　YF-${o.ref.slice(3)}</div>`,btn('sign','模拟签收 →',true)+(o.failedStop?'':btn('intercept','申请拦截')))
   case 'intercept':return intro('查询拦截结果','承运商尚未确认。选一条模拟回执，退回仓库后才可验收。','',btn('caught','拦截成功 →',true)+btn('missed','已派送，未拦住'))
   case 'delivered':{
    if(mode!=='service')return intro('签收后怎么处理？','本单签收 '+o.n+' 件，可以直接核账，也可以模拟退货、换码或仅退差价。','',btn('service','办理售后 →',true)+btn('complete','无售后，去核账 →'))
    const target=sizes.map((_,i)=>i===o.sku?null:available(i))
    const next=target.findIndex((v,i)=>v&&r[i].available>0)
    return intro('登记售后','本单可办理一次售后，换码会先预留新尺码。',
     `<div class="odFields">${select('诉求','kind',serviceNames)}${select('原因','reason',issues.slice(0,4))}</div>
      <div class="odFields">${field('退换件数','n',1)}${select('换出尺码','to',target,next)}${field('退差价（元）','amount','20.00',true)}</div>
      <p id="odTotal" class="odCalc"></p>`,primary('提交申请')+btn('back','返回'))
   }
   case 'returning':return intro('验收退件',issues[a.reason]+' · 收到 '+sizes[o.sku]+' 码 '+a.n+' 件。待复核期间暂不回库。',
    field('可以再次销售的件数','good',a.n)+'<p id="odTotal" class="odCalc"></p>',primary('交主管复核'))
   case 'review':return intro(serviceNames[a.kind]+' · 主管复核',summary,a.kind===1?'换出件随批准出库。':'批准后按原申请查回执，款项暂不入账。',btn('approve',a.kind===1?'批准并补发 →':'批准退款 →',true)+btn('reject','退回修正'))
   case 'correction':return intro('复查后重新提交',summary,a.n?field('复查可售件数','good',a.good):field('复核后差价（元）','amount',a.amount/100,true),primary('重新提交'))
   case 'pending':return intro('回查原退款单','已批准 '+money(a.amount)+'。'+(a.queried?'上次查询仍在处理，保持原申请。':'收到成功回执后才确认实退和回库。'),
    `<div class="odSlip">${receipt}</div>`,btn('found','回查成功 →',true)+(a.queried?'':btn('waiting','模拟回执未到')))
   case 'replacement':return intro('补发包裹在途',summary,'已从预留中发出 '+sizes[a.to]+' 码 '+a.n+' 件，新增运费 '+money(o.freight)+'。',btn('exchangeSign','换货签收 →',true))
   case 'statement':case 'gap':{
    const gap=o.state==='gap',due=B.statement(o).due
    return intro(gap?'核对账单差异':'财务核账',gap?'账单与应结款相差 '+money(o.difference)+'，本单尚未结算。':'实收扣除退款、平台费和运费后应结 '+money(due)+'。全额退货可能产生负数。',
     field('账单净额（元）','deposit',((due+(o.difference||0))/100).toFixed(2),true),
     primary(gap?'重新核对':'核对并结单')+btn(gap?'match':'short',gap?'取回更正账单':'模拟少结 ¥8'))
   }
   case 'closed':return intro('本单贡献 '+money(B.statement(o).contribution),'本单已计入成交复盘。'+(a?summary:'无售后记录。'),'',
    (B.disposal(o).held?btn('quality',o.quality?.posted?'查看处置回执':'处理隔离件 →',!o.quality?.posted):'')+
    btn('ledger','查看成交复盘 →',!B.disposal(o).waiting)+(a&&a.reason<3?btn('review','复核售后原因 ↗'):'')+(o.listing&&o.listing===batch.listing&&!batch.feedback&&!linked().some(B.open)?btn('feedback','反馈上新泳道 ↗'):btn('new','再建一单')))
   case 'cancelled':return intro('已撤单','原款退回，已释放 '+o.n+' 件。本单不计入结算。','',btn('new','再建一单 →',true)+btn('ledger','查看订单簿'))
  }
 }

function journal(o,which){
  const subset=o.log.map((row,i)=>[...row,i+1]).filter(row=>which==null||row[3]===which)
  const rows=subset.reverse().map(([dept,label,text,,num])=>`<li><span>${String(num).padStart(2,'0')}</span><div><b>${dept}　${label}</b><small>${text}</small></div></li>`)
  return `<ol class="odHistory">${rows.join('')}</ol>`
 }
 // Warehouse counts compare two physical bins. Reservations remain part of good stock.
 function stockCard(sku,back,repeat=false){
  if(Ops.run?.awaitingStock())return Ops.run.factory()
  const rows=B.inventory(preview()),r=rows[sku],moves=book.moves[sku],log=book.counts[sku],last=log.at(-1)
  const states={new:'待盘点',gap:'数量不符',stale:'流水已更新',redo:'退回复点',review:'等待复核',done:'已复核'}
  const delta=v=>(v>0?'+':'')+v
  const opening=r.good-moves.filter(x=>!x.id).reduce((a,x)=>a+x.on,0)
  const details=[{title:'首批放行',on:opening,locked:0,damaged:0,scrap:0},...moves]
  let balance=0
  const flow=details.map((d,index)=>{
   const o=book.orders[d.id-1]
   const desc=[['良品',d.on],['锁库',d.locked],['隔离',d.damaged],['报损',d.scrap]].filter(([,v])=>v).map(([k,v])=>k+' '+delta(v)).join('　')
   balance+=d.on
   const source=o?o.ref:'生产批次 01'
   const note=o?o.log[d.record-1][2]:d.id===0?'本尺码复检合格 1 件，按放行记录补录。':'按首批 '+r.plan+' 件扣除开账时待复检的 '+(r.plan-opening)+' 件。'
   return {...d,index:index+1,source,note,balance,desc}
  })
  const record=x=>states[x.state]+'　良品 '+x.n+' / '+x.on+'　隔离 '+x.damaged+' / '+x.held
  const exportCard=()=>{
   const lines=[['云白 '+r.name+' 码','来源','动作','良品增减','锁库增减','隔离增减','报损增减','良品结存','凭证'],
    ...flow.map(d=>[d.index,d.source,d.title,d.on,d.locked,d.damaged,d.scrap,d.balance,d.note]),
    [],['盘点序号','对应流水','结果','良品实点','良品账面','隔离实点','隔离账面','暂停出库'],
    ...log.map((x,n)=>[n+1,x.ver+1,states[x.state],x.n,x.on,x.damaged,x.held,x.hold?'是':'否'])]
   Studio.download('YW-01-'+r.name+'-分码流水.csv',lines.map(line=>line.map(x=>'"'+String(x).replaceAll('"','""')+'"').join(',')).join('\r\n'))
  }
  const tally=r.audit==='done'&&!repeat,sign=r.audit==='review'
  const explanation=sign?'账实相符。核对流水与两处数量后签收。':tally?'本轮已核对。发生新出入库或锁库时，需按最新流水再盘点。':
   r.audit==='stale'?'上次盘点后有库存变动，原记录已留档。请按最新流水复点。':
   r.audit==='gap'?'账面数保持不变。请查明来源，重新点数后交仓库复核。':r.audit==='redo'?'复核岗已退回，按当前货位重新清点。':'良品包含已锁库件。退件隔离单独点数，不计首检未放行件。'
  const measure=sign||tally?`<div class="odFigures">${pair('实点良品',last.n+' 件')}${pair('实点隔离',last.damaged+' 件')}</div>`:
   `<div class="odFields">${field('良品实点', 'n',r.audit==='gap'?last.n:'')}${field('隔离实点','damaged',r.audit==='gap'?last.damaged:'')}</div>
    <div class="stockPresets">${btn('shortCount',r.on?'模拟漏点 1 件':'模拟多点 1 件')}${btn('actualCount','按账面复点')}</div>
    <div class="odCalc" id="balanceDiff" aria-live="polite"></div>`
  popup(`<div class="exerciseDesk orderDesk stockDesk">
   <div class="odHeading"><div><span>WMS　/　云纹外套 · 云白</span><h2 tabindex="-1">${r.name} 码流水与盘点</h2></div>
    <div class="odTools">${btn('binBack','← 返回')}${btn('binCSV','下载流水 ↓')}</div></div>
   <div class="stockTabs" aria-label="首批尺码">${rows.map((b,i)=>`<button data-stock-size="${i}" aria-pressed="${i===sku}">${b.name}<small>${b.blocked?'盘点暂停':b.audit==='review'?'待复核':'可售 '+b.available}</small></button>`).join('')}</div>
   <div class="odColumns">
    <aside>
     <div class="odCap"><b>首批良品</b><strong>YW-01-${r.name}</strong></div>
     <div class="stockFigure"><strong>${r.on}</strong> 件　<span>可售 ${r.available}</span></div>
     <div class="stockGauge" aria-hidden="true" style="--plan:${r.plan}">${[r.available,r.locked,r.frozen,r.damaged,r.scrap].map(n=>`<i style="--n:${n}"></i>`).join('')}</div>
     <div class="odFigures">${pair('累计放行 / 出库',r.good+' / '+r.out)}${pair('良品回库 / 锁库',r.back+' / '+r.locked)}
      ${pair('隔离 / 报损',r.damaged+' / '+r.scrap)}${pair(r.blocked?'扣锁库与暂停':'扣锁库后可售',r.on+' − '+r.locked+(r.blocked?' − '+r.frozen:'')+' = '+r.available+' 件')}</div>
    </aside>
    <form id="odForm" novalidate>
     <div class="odCap"><strong>仓库　/　${String(log.length+(!tally&&!sign?1:0)).padStart(2,'0')}</strong>
      <span class="stockFlag">${r.blocked?'暂停锁库与出库':''}</span></div>
     <h3>${repeat?'重新盘点':states[r.audit]}</h3><p>${explanation}</p>${measure}
     ${sign?'<label class="odAck"><input name="ack" type="checkbox">已核对实点数量和流水</label>':''}
     ${!book.plan?'<p class="odHint">首次提交将锁定本轮首批配码。点数不符时仅暂停当前尺码。</p>':''}
     <div class="odActions">${tally?btn('binBack','完成并返回 →',true)+btn('repeat','再次盘点'):sign?
      primary(r.blocked?'复核并恢复出库':'签收盘点')+btn('sendBack','退回复点'):primary(r.blocked?'重提复核':'提交盘点')+btn('records','查流水 ↓')}</div>
     <div id="odError" role="alert"></div>
    </form>
   </div>
   <div class="stockMoves">
    <div class="odCap" tabindex="-1"><b>良品结存 · ${flow.length} 笔</b><span>按最近变动排序</span></div>
    ${flow.slice().reverse().map(d=>`<details>
     <summary><span>${String(d.index).padStart(2,'0')}</span><b>${d.title}</b><small>${d.desc}</small><strong>${d.balance} 件</strong></summary>
     <div><span>${d.source}　${d.note}</span>${d.id?`<button class="odLink" data-source="${d.id}">查看原单 ↗</button>`:''}</div>
    </details>`).join('')}
   </div>
   ${log.length?`<details class="odTrail"><summary>盘点记录 · ${log.length}　<span>实点 / 账面</span></summary>
    <ol class="odHistory">${log.map((x,i)=>`<li><span>${String(i+1).padStart(2,'0')}</span><div>第 ${x.ver+1} 笔后<small>${record(x)}</small></div></li>`).reverse().join('')}</ol></details>`:''}
   <div class="odFooter"><span>${warning||'合成库存 · 本标签页保留'}</span>
    ${last&&r.audit!=='stale'&&!repeat?practiceLink(['count',r.name,[r.on,r.locked,r.damaged].join('-'),[last.n,last.damaged].join('-'),r.audit].join('/'),'带到本机拟协作单 ↗','只带本次盘点数量和复核进度，不调整库存'):''}
    ${btn('ledger','成交复盘 ↗')}</div></div>`)
  dialog.scrollTop=0
  find('.odHeading h2').focus({preventScroll:true})
  const pane=find('.stockDesk'),f=find('#odForm')
  const counts=()=>({n:integer(f.elements.n.value),damaged:integer(f.elements.damaged.value)})
  const saveCount=type=>{
   if(!pane.isConnected)return
   try{
    const cmd={type,sku,ver:r.ver,rev:log.length}
    if(type==='count')Object.assign(cmd,counts(),book.plan?{}:{plan:Ops.firstPlan(),mask:Ops.releaseMask()})
    if(type==='countAccept')cmd.ack=f.elements.ack.checked
    commit(cmd)
    stockCard(sku,back)
   }catch(e){find('#odError').textContent=e.message}
  }
  if(!tally&&!sign){
   f.oninput=()=>{
    const {n,damaged}=counts(),out=find('#balanceDiff')
    find('#odError').textContent=''
    out.textContent=Number.isInteger(n)&&Number.isInteger(damaged)?
     (n===r.on&&damaged===r.damaged?'账实相符':'良品差 '+delta(n-r.on)+'　隔离差 '+delta(damaged-r.damaged)+' 件'):''
    out.classList.toggle('stockFlag',n!==r.on||damaged!==r.damaged)
   }
   f.oninput()
  }
  f.onsubmit=e=>{e.preventDefault();if(!tally)saveCount(sign?'countAccept':'count')}
  pane.onclick=e=>{
   const b=e.target.closest('button')
   if(!b||b.type==='submit'&&b.form)return
   if(b.hasAttribute('data-stock-size'))return stockCard(+b.dataset.stockSize,back)
   if(b.hasAttribute('data-source'))return show(+b.dataset.source)
   switch(b.dataset.od){
    case 'binBack':return back()
    case 'ledger':return show('ledger')
    case 'repeat':return stockCard(sku,back,true)
    case 'binCSV':return exportCard()
    case 'records':{
     const dest=find('.stockMoves .odCap')
     dest.scrollIntoView({block:'start',behavior:reduced.matches?'instant':'smooth'})
     dest.focus({preventScroll:true})
     return
    }
    case 'sendBack':return saveCount('countReturn')
    case 'actualCount':case 'shortCount':
     f.elements.n.value=b.dataset.od==='actualCount'?r.on:r.on?r.on-1:1
     f.elements.damaged.value=r.damaged
     f.oninput()
     f.elements.n.focus()
   }
  }
 }
 function bins(){
  const stock=B.inventory(preview()),arrived=fresh()
  const paused=stock.filter(r=>r.blocked).map(r=>r.name)
  return `<div class="odStock">
   <div class="odCap"><b>首批分码</b><span>${book.plan?'已锁定配比':'按企划分配'} · 240 件</span></div>
   <div class="odBin"><span>尺码</span><span>实存</span><span>锁库</span><span>可售</span></div>
   ${stock.map((r,i)=>`<button type="button" class="odBin" data-bin="${i}" data-size="${i}" data-held="${r.blocked}" aria-label="${r.name} 码　实存 ${r.on} 锁库 ${r.locked} 可售 ${r.available}　流水与盘点"><strong>${r.name} ↗</strong><span>${r.on}</span><span>${r.locked}</span><b>${r.blocked?'暂停':r.available}</b><i style="width:${r.available/r.plan*100}%"></i></button>`).join('')}
   <small class="odStockHelp">${paused.length?paused.join(' / ')+' 码盘点暂停，点尺码复核。':'点尺码查看流水与盘点。'}</small>
   <p>首检待放行 ${stock.reduce((v,row)=>v+row.plan-row.good,0)} 件　退件隔离 ${stock.reduce((v,row)=>v+row.damaged,0)} 件${stock.some(r=>r.scrap)?'　报损 '+stock.reduce((v,r)=>v+r.scrap,0)+' 件':''}</p>
   ${arrived.length?btn('release','补录复检 '+arrived.join(' / ')+' · '+arrived.length+' 件 →'):stock.some(x=>x.plan!==x.good)?btn('inspectLot','查看首批质检 ↗'):''}
  </div>`
 }
 let search='',scope='all'
 const filters=[['all','全部状态'],['open','未结单'],['service','有售后'],['held','待处置退件'],['closed','已结算'],['cancelled','已撤单']]
 function orderFilter(){
  if(book.orders.length<2)return ()=>null
  const field=find('#ledgerFind'),state=find('#ledgerScope'),clear=find('#ledgerClear')
  const list=find('.odLedger .odRecords'),csv=find('.odLedger [data-od=csv]')
  const normalize=s=>s.normalize('NFKC').toUpperCase().trim()
  const index=book.orders.map(row=>{
   const a=row.claim
   const words=[row.ref,labels[row.state],row.source?'本轮上架':'练习店','YW-01-'+sizes[row.sku],
    ...row.log.flatMap(x=>[x[1],x[2]])]
   if(a)words.push(issues[a.reason],serviceNames[a.kind])
   return normalize(words.join(' '))
  })
  let selectedRows=null
  const render=()=>{
   scope=state.value
   search=field.value
   const tokens=normalize(search).split(/\s+/).filter(Boolean)
   const active=scope!=='all'||!!tokens.length
   const match=o=>{
    if(scope==='open')return B.open(o)
    if(scope==='service')return !!o.claim
    if(scope==='held')return B.disposal(o).waiting>0
    return scope==='all'||o.state===scope
   }
   const rows=[]
   for(const b of list.children){
    const i=Number(b.dataset.odId)-1,o=book.orders[i]
    b.hidden=!match(o)||tokens.some(token=>!index[i].includes(token))
    if(!b.hidden)rows.push(o)
   }
   list.scrollTop=0
   selectedRows=active?rows.reverse():null
   clear.hidden=!active
   find('#odEmpty').hidden=!!rows.length
   find('#odCount').textContent='订单簿 · '+(active?rows.length+' / ':'')+book.orders.length
   csv.textContent=active?'导出筛选 ↓':'导出明细 ↓'
   csv.disabled=!rows.length
   find('.odLedger .odHint').textContent=active?'只筛选订单明细。汇总、库存和经营日报仍按全部订单计算。':'撤单不计入结算。已结贡献包含退件处置调整。'
  }
  field.value=search
  state.value=scope
  field.oninput=state.onchange=render
  clear.onclick=()=>{field.value='';state.value='all';render();field.focus()}
  render()
  return ()=>selectedRows
 }
 function ledger(){
  const t=B.totals(preview())
  return `<div class="odLedger"><div id="odError" role="alert"></div>
    <div class="odMetrics">${pair('已结 / 未结',t.done+' / '+t.live)}${pair('已结净收入',money(t.net))}${pair('已结退款',money(t.refund))}${pair('已结贡献',money(t.contribution))}</div>
    <div class="odColumns"><aside>${bins()}</aside>
     <section>${t.damaged?btn('quarantine','退件隔离 '+t.damaged+' 件 · 查看原单 ↗'):''}<div class="odCap"><b id="odCount" aria-live="polite">订单簿 · ${t.count}</b>${t.count?btn('csv','导出明细 ↓'):''}</div>
      ${t.count>1?`<div class="odSearch">
       <input id="ledgerFind" type="search" aria-label="查订单、运单、回执或售后原因" placeholder="订单、运单、退款回执" maxlength="90" autocomplete="off">
       <select id="ledgerScope" aria-label="按订单状态筛选">${filters.map(([k,v])=>`<option value="${k}">${v}</option>`).join('')}</select>
       <button id="ledgerClear" class="odLink" hidden>清除</button>
      </div><p id="odEmpty" hidden>没有匹配的订单，请调整筛选。</p>`:''}
      ${t.count?`<div class="odRecords">${book.orders.slice().reverse().map(o=>`<button type="button" data-od-id="${o.id}"><span>${o.ref}<small>${sizes[o.sku]} × ${o.n}　${o.source?'本轮上架':'练习店'}　${money(o.price*o.n)}${B.disposal(o).waiting?'　待处置 '+B.disposal(o).waiting+' 件':''}</small></span><b>${labels[o.state]} ↗</b></button>`).join('')}</div>`:'<p>还没有订单。先选尺码，再跟着这件外套走一遍履约。</p>'+btn('new','建第一单 →',true)}
      <div class="odActions">${t.done?btn('report','带入经营日报 →',true):''}${btn('dashboard','按单复盘 ↗')}${t.done?'<button type="button" class="odLink" data-cash-open="">收付核销 ↗</button>':''}</div>
      <p class="odHint">结算按逐单实退计算，撤单不计入。经营复盘页的销量滑杆仍用于试算。</p>
     </section></div></div>`
 }
 function download(o,filtered){
  const rows=[['模拟单号','来源','尺码','件数','单价元','底价元','状态','售后','原因','退款元','退回可售','隔离','换出码','换出数','结算净收入元','平台费元','物流元','推广元','货品成本元','应结元','已结贡献元','修复回库','报损','返修费元','贡献调整元']]
  for(const x of o?[o]:(filtered||book.orders)){
   const f=B.statement(x),a=x.claim
   rows.push([x.ref,x.source?'上架':'练习店',sizes[x.sku],x.n,x.price/100,x.floor/100,labels[x.state],
    a?serviceNames[a.kind]:'',a?issues[a.reason]:'',x.state==='cancelled'?x.n*x.price/100:f.refund/100,
    f.back,B.disposal(x).waiting,a?.kind===1?sizes[a.to]:'',f.exchanged,
    ...(x.state==='closed'?[f.net,f.fees,f.freight,f.ad,f.cost,f.due,f.contribution].map(n=>(n/100).toFixed(2)):Array(7).fill('')),
    B.disposal(x).released,B.disposal(x).scrap,B.disposal(x).cost/100,f.adjustment/100])
  }
  if(o)rows.push([],['步骤','部门','操作','记录'],...o.log.map(([team,x,y],i)=>[i+1,team,x,y]))
  if(!filtered)rows.push([],['首批分码','首单计划','累计放行','实存','锁库','可售','可售回库','退件隔离','报损','盘点暂停件数'],...B.inventory(book).map(r=>[r.name,r.plan,r.good,r.on,r.locked,r.available,r.back,r.damaged,r.scrap,r.frozen]))
  Studio.download((o?o.ref:filtered?'YW-01-订单筛选':'YW-01-成交复盘')+'.csv',rows.map(r=>r.map(x=>'"'+String(x).replaceAll('"','""')+'"').join(',')).join('\r\n'),'text/csv')
 }
 function track(o){
  const at=o?phase[o.state]:0,stop=o?.state==='cancelled'
  return `<div class="odPath" aria-label="订单进度">${positions.map((title,i)=>{
   const done=!!o?.log.some(r=>r[3]===i)
   return `<button type="button" data-od-stage="${i}" ${i===at?'aria-current="step"':''} class="${done?'passed':''}"><i>${i<at&&done?'✓':String(i+1).padStart(2,'0')}</i>${i===6&&stop?'撤单':title}</button>`
  }).join('')}</div><div class="odDetails" hidden></div>`
 }
 function identity(o){
  return `<div class="odCap odId"><div class="portrait"></div>
   <div><b>云纹外套 · ${o?sizes[o.sku]+' × '+o.n:'YW-01'}</b>
    <small>${o?(o.source?'上架价':'练习店')+' '+money(o.price)+' · 实收 '+money(o.price*o.n):'云白　/　批次 01'}</small></div>
   </div>${o?.shipped?formula(o):bins()}
   ${o?.shipped?`<details><summary>查看分码库存</summary>${bins()}</details>`:''}`
 }
 function view(mode=''){
  const o=current(),list=mode==='ledger'
  if(!list&&!o&&Ops.run?.started()&&!Ops.run.canSell())return Ops.run.publish()
  const link=o&&o.state!=='cancelled'&&practiceLink(['order',o.ref,o.sku,o.n,o.price,o.fee,o.ad,o.freight].join('/'),'带到本机练习库 ↗','仅带入订单初始参数，独立验库后确认建单')
  popup(`<div class="exerciseDesk orderDesk">
   <div class="odHeading">
    <div><span>YW-01　/　模拟履约</span><h2 tabindex="-1">${list?'成交复盘':o?labels[o.state]:'首批接单'}</h2></div>
    <div class="odTools">${btn('warehouse',o?.state==='reserved'?'扫码拣货 ↗':o?.state==='packed'?'装箱台 ↗':o?.shipped?'包裹轨迹 ↗':'仓配台 ↗')}${!list&&book.orders.length?btn('ledger','订单簿 · '+book.orders.length):''}${list||o?btn('new','＋ 新建订单'):''}</div>
   </div>
   ${list?ledger():track(o)+`<div class="odColumns"><aside>${identity(o)}</aside>
    <form id="odForm" novalidate>
     ${o?`<div class="odCap"><strong>${o.ref}</strong><span>${sizes[o.sku]} × ${o.n} · ${money(o.price*o.n)}</span></div>`:''}
     ${panel(o,mode)}
     <div id="odError" role="alert"></div>
    </form></div>`}
   ${o&&!list?`<details class="odTrail"><summary>办理记录 · ${o.log.length}　<span>${o.log.at(-1)[1]}</span></summary>${journal(o)}</details>`:''}
   <div class="odFooter"><span>${warning||'合成订单 · 仅在本标签页保留'}</span>
    ${o&&!list?btn('track','跨岗追踪 ↗')+btn('csv','下载本单 ↓')+(link||''):''}
    ${!list&&o?.state==='closed'?`<button class="odLink" type="button" data-cash-open="${o.ref}">核对收付 ↗</button>`:''}
    ${list&&o?btn('back','回到订单 →'):''}
    ${btn('directory','功能目录 ↗')}</div>
  </div>`)
  dialog.scrollTop=0
  find('.odHeading h2').focus({preventScroll:true})
  wire(o,mode)
 }

 function wire(o,mode){
  const root=find('.orderDesk'),form=find('#odForm')
  const filtered=mode==='ledger'?orderFilter():()=>null
  const value=name=>form.elements.namedItem(name)?.value??''
  const num=name=>integer(value(name))
  const activeSource=()=>num('source')===1
  const price=()=>activeSource()?cents(charge()):41900
  const rev=o?.log.length
  const run=(type,data={})=>{
   if(!root.isConnected)return
   try{commit({id:o?.id,rev,type,...data})}
   catch(e){
    const el=find('#odError')
    if(el)el.textContent=e.message
    return
   }
   view(type==='release'||mode==='quality'?mode:'')
  }
  const recalc=()=>{
   find('#odError').textContent=''
   root.querySelectorAll('[data-size]').forEach(row=>row.classList.toggle('active',Number(row.dataset.size)===(o?.sku??num('sku'))))
   const out=find('#odTotal')
   if(!out)return
   if(mode==='quality'){
    const q=o.quality,k=num(q?'recovered':'repair'),max=q?.repair??B.disposal(o).held
    out.textContent=k>max||!Number.isInteger(k)?'请核对件数':q?'拟回库 '+k+' 件，报损 '+(B.disposal(o).held-k)+' 件':'预计返修费 '+money(k*800)
    return
   }
   const n=num('n')
   if(!o){out.textContent=n>0?money(n*price()):'—';return}
   if(o.state==='returning'){
    const good=num('good')
    out.textContent=good<=o.claim.n?'复核通过后隔离 '+(o.claim.n-good)+' 件':'请核对合格件数'
    return
   }
   const kind=num('kind')
   ;['n','to','amount'].forEach((name,i)=>{
    const control=form.elements.namedItem(name)
    control.closest('label').hidden=control.disabled=![kind!==2,kind===1,kind===2][i]
   })
   out.textContent=kind===2?'最高可退 '+money(o.price*o.n):!n||n>o.n?'请核对退换数量':kind===1?'将锁定 '+sizes[num('to')]+' 码 '+n+' 件':'预计退款 '+money(n*o.price)
  }
  if(form){
   recalc()
   form.oninput=recalc
   form.onchange=recalc
   form.onsubmit=e=>{
    e.preventDefault()
    if(!o){
     const s=Ops.s
     if(activeSource()&&!published()){
      find('#odError').textContent='上架信息已更新，请返回后重试。'
      return
     }
     return run('reserve',{id:book.orders.length+1,sku:num('sku'),n:num('n'),price:price(),floor:activeSource()?cents(s.floor):39900,
      source:num('source'),listing:activeSource()?batch.listing:'',fee:cents(s.fee),ad:cents(s.ad),freight:cents(s.freight),
      cost:cents(s.cost+s.extra/s.qty),plan:Ops.firstPlan(),mask:Ops.releaseMask()})
    }
    if(mode==='quality'){
     if(!o.quality)return run('repair',{n:num('repair')})
     if(o.quality.good==null)return run('reinspect',{good:num('recovered')})
     return run('dispose',{ack:!!form.elements.accept?.checked})
    }
    switch(o.state){
     case 'reserved':return run('pick',{sku:num('sku'),n:num('n')})
     case 'packed':return run('ship',{express:num('express')})
     case 'delivered':if(mode==='service')return run('claim',{kind:num('kind'),reason:num('reason'),to:num('to'),n:num('kind')===2?0:num('n'),amount:amount(value('amount'))});break
     case 'returning':return run('inspect',{good:num('good')})
     case 'correction':return run('amend',o.claim.n?{good:num('good')}:{amount:amount(value('amount'))})
     case 'statement':case 'gap':return run('checkBill',{deposit:amount(value('deposit'))})
    }
   }
  }
  root.onclick=e=>{
   const target=e.target.closest('button')
   if(!target||!root.contains(target))return
   if(target.hasAttribute('data-od-id'))return show(Number(target.dataset.odId))
   if(target.hasAttribute('data-bin')){
    const values=form&&new FormData(form),scroll=dialog.scrollTop
    const expanded=!!find('aside details[open]')
    return stockCard(Number(target.dataset.bin),()=>{
     view(mode)
     const controls=find('#odForm')
     if(controls&&values){
      for(const [k,v] of values){
       const field=controls.elements.namedItem(k)
       if(field&&field.type!=='checkbox')field.value=v
      }
      controls.oninput()
     }
     if(expanded&&find('aside details'))find('aside details').open=true
     dialog.scrollTop=scroll
     find('[data-size="'+target.dataset.bin+'"]')?.focus({preventScroll:true})
    })
   }
   if(target.hasAttribute('data-od-stage')){
    const i=Number(target.dataset.odStage),box=find('.odDetails')
    const closing=target.getAttribute('aria-expanded')==='true'
    root.querySelectorAll('[data-od-stage]').forEach(b=>b.setAttribute('aria-expanded',!closing&&b===target))
    box.hidden=closing
    if(!closing){
     const has=o?.log.some(row=>row[3]===i)
     box.innerHTML=has?journal(o,i):o&&phase[o.state]>i?'本单未经过这个步骤。':hints[i]
    }
    return
   }
   const cmd=target.dataset.od
   if(!cmd)return
   switch(cmd){
    case 'warehouse':return warehouse(mode)
    case 'new':case 'ledger':case 'quarantine':return show(cmd)
    case 'void':case 'service':case 'quality':return view(cmd)
    case 'back':return view()
    case 'directory':return Journey.openDirectory()
    case 'release':return run('release',{mask:Ops.releaseMask()})
    case 'swim':case 'inspectLot':dialog.close();return jump(cmd==='swim'?'swim':'quality')
    case 'feedback':dialog.close();return feedback()
    case 'review':return ReviewDesk.open(o.ref)
    case 'csv':return download(mode==='ledger'?null:o,filtered())
    case 'track':dialog.close();jump('handoffs',{task:true});return Ops.followOrder()
    case 'dashboard':dialog.close();jump('cockpit',{task:true});return Ops.ledgerView()
    case 'report':dialog.close();CaseLab.useLedger(true);return goDemo(8)
    case 'found':case 'waiting':return run('query',{found:+(cmd==='found')})
    case 'caught':case 'missed':return run('checkStop',{success:+(cmd==='caught')})
    case 'match':case 'short':{
     const el=form.elements.deposit
     el.value=((B.statement(o).due-(cmd==='match'?0:800))/100).toFixed(2)
     recalc()
     el.focus()
     return
    }
    default:return run(cmd)
   }
  }
 }
 function warehouse(mode='',pending=[]){
  const focus=current()||book.orders.find(B.open)||book.orders.at(-1)
  ParcelDesk.open({pending,orders:book.orders,stock:B.inventory(preview()),focus,
   back:()=>view(mode),select:(id)=>{selected=id;retain();warehouse()},
   inspect:(sku,scans)=>stockCard(sku,()=>warehouse(mode,current()?.ref===focus?.ref?scans:[])),
   start:sku=>{
    show('new')
    const sel=find('#odForm [name="sku"]')
    if(sel){sel.value=sku;sel.dispatchEvent(new Event('change',{bubbles:true}))}
   },
   detail:id=>show(id),commit:cmd=>{
    commit(cmd)
    selected=cmd.id;retain()
    warehouse()
   }
  })
 }
 function show(which='',forOrder=0){
  if(Ops.run?.awaitingStock())return Ops.run.beforeStock()
  if(Ops.run?.started()&&!Ops.run.canSell()&&(which==='new'||!book.orders.length&&which!=='ledger'))return Ops.run.publish()
  if(which==='warehouse')return warehouse()
  if(which==='quarantine'){
   const match=book.orders.find(x=>B.disposal(x).waiting&&x.state==='closed'&&(!forOrder||forOrder===x.id))||book.orders.find(x=>B.disposal(x).waiting)
   if(match){selected=match.id;retain();return view(match.state==='closed'?'quality':'')}
   which='ledger'
  }
  if(which==='work')selected=book.orders.find(B.open)?.id||0
  else if(which==='new')selected=0
  else if(typeof which==='number'&&book.orders[which-1])selected=which
  else if(which==='listed'||which==='ticket'&&published())selected=pickOrder()?.id||0
  else if(!which||which==='ticket')selected=current()?.id||book.orders.find(B.open)?.id||book.orders.at(-1)?.id||0
  retain()
  document.dispatchEvent(new Event('orderview'))
  view(which==='ledger'?'ledger':'')
 }
 document.addEventListener('click',e=>{
  const launch=e.target.closest('[data-order-open]')
  if(launch)show(launch.matches('.ticket')?'ticket':launch.dataset.orderOpen)
 })
 // Summarise the exercise ledger separately from the volume / margin forecast.
 function trading(){
  const t=B.totals(preview()),live=book.orders.filter(B.open)
  const counters=B.inventory(preview()).filter(r=>r.audit==='review')
  const queue=(numbers,preferred)=>live.filter(o=>numbers.includes(phase[o.state]))
   .sort((a,b)=>Number(preferred.includes(b.state))-Number(preferred.includes(a.state)))
  const ship=queue([1,2],['frozen','intercept']),support=queue([3,4],['pending','correction','review'])
  const bills=queue([5],['gap']),holds=t.heldSizes.length,pending=Ops.feedbackPulse?.active||0
  const entry=(rows,otherwise)=>rows.length?labels[rows[0].state]+' · '+rows.length+' 单':otherwise
  const note=rows=>rows.length?'原单 '+rows[0].ref.slice(-3):'核对明细'
  const open=(rows,fallback)=>()=>rows.length?show(rows[0].id):fallback()
  const ledger=()=>show('ledger')
  const tasks=[
   ['盘点','仓储物流',holds?t.heldSizes.join('/')+' 码待复盘':counters.length?'盘点待签收':'可售 '+t.available+' 件',
    '锁库 '+t.locked+' 件',!holds&&!counters.length,takeStock,'核对实点数和锁库变动，隔离退件单列。'],
   ['履约','渠道运营',entry(ship,t.count?'已无待发包裹':'建首笔订单'),note(ship),!ship.length,
    open(ship,()=>show('new')),'先核对暂停件和物流拦截回执，再处理其余包裹。'],
   ['售后','客户服务',entry(support,t.damaged?'隔离 '+t.damaged+' 件':'无待办退换'),note(support),!support.length&&!t.damaged,
    open(support,t.damaged?()=>show('quarantine'):ledger),'从原单核对签收、退款、换码和隔离件去向。'],
   ['核账','财务审核',entry(bills,t.done?'已结 '+t.done+' 单':'无待核账单'),note(bills),!bills.length,
    open(bills,ledger),'差额核清后计入已结贡献，返修处置单独调整。'],
   ['反馈','品质管理',pending?pending+' 单待复核':'无待复核反馈','按来源查看',!pending,
    ()=>ReviewDesk.queue(),'按原单或样本批次复核，不混算两个来源的反馈率。']
  ]
  return {t,tasks}
 }
 function breakdown(){
  const closed=book.orders.filter(o=>o.state==='closed').map(B.statement)
  const sum=key=>closed.reduce((v,x)=>v+x[key],0)
  popup(`<div class="exerciseDesk orderDesk">
   <div class="odHeading"><div><span>首批 01　/　合成订单</span><h2>贡献构成 · ${closed.length} 单</h2></div></div>
   <div class="odColumns">
    <aside><b>从实收到应结</b><div class="odFigures">
     ${pair('原单实收',money(sum('net')+sum('refund')))}${pair('减实退',money(sum('refund')))}
     ${pair('减平台费',money(sum('fees')))}${pair('减物流',money(sum('freight')))}
     ${pair('应结款',money(sum('due')))}</div></aside>
    <section><b>从应结到贡献</b><div class="odFigures">
     ${pair('应结款',money(sum('due')))}${pair('减货品净成本',money(sum('cost')))}${pair('减推广',money(sum('ad')))}
     ${pair('加修复回库减返修费',money(sum('adjustment')))}${pair('已结贡献',money(sum('contribution')))}</div>
    </section>
   </div>
   <div class="odFooter"><span>只计已结订单，未扣固定费用和税费。</span><button class="odLink" data-order-open="ledger">逐单核对 ↗</button></div>
  </div>`)
  dialog.scrollTop=0
 }
 function flowStatus(){
  const o=current()||book.orders.find(B.open)||book.orders.at(-1)
  const summary=B.totals(preview())
  if(!o)return {summary,at:0,status:'未建单',records:[]}
  const records=positions.map((_,i)=>o.log.filter(row=>row[3]===i).at(-1))
  return {summary,id:o.id,ref:o.ref,at:phase[o.state],status:labels[o.state],records,
   stopped:o.state==='cancelled',exception:['gap','correction','frozen','pending','intercept'].includes(o.state)}
 }
 function inspectStage(i){
  const {id}=flowStatus()
  show(id||'new')
  if(i!==undefined)find('[data-od-stage="'+i+'"]')?.click()
 }
 Ops.salesPulse=flowStatus
 function takeStock(index){
  const rows=B.inventory(preview())
  const focus=Number.isInteger(index)?rows[index]:rows.find(row=>row.blocked)||rows.find(row=>row.audit==='review')||rows[1]
  stockCard(rows.indexOf(focus),()=>show('ledger'))
 }
 function deepLink(){
  if(location.hash==='#warehouse')show('warehouse')
  if(location.hash==='#orders')show()
  if(location.hash==='#ledger')show('ledger')
  if(location.hash==='#stocktake')takeStock()
 }
 document.addEventListener('batchchange',sync)
 window.addEventListener('hashchange',deepLink)
 window.addEventListener('load',deepLink)
 sync()
 function followSales(data=book){
  return data.orders.map(o=>{
   const x=B.statement(o),a=o.claim
   const refunds=a?.done&&a.kind===0?a.n:0
   return {id:o.id,ref:o.ref,listing:o.listing,price:o.price,closed:o.state==='closed',live:B.open(o),
    status:labels[o.state],units:x.sent-refunds,sent:x.sent,held:B.disposal(o).waiting,net:x.net,gain:x.contribution,ad:x.ad}
  })
 }
 function snapshot(){
  const t=B.totals(preview())
  return {...t,prefix:book.prefix,lockedMix:!!book.plan,mask:book.mask,changed:events.length,rows:B.inventory(preview()),
   fresh:fresh(),orders:book.orders.map(o=>({id:o.id,ref:o.ref,state:o.state,n:o.n,sku:o.sku,source:o.source,
    due:B.statement(o).due,held:B.disposal(o).waiting,open:B.open(o),action:labels[o.state]}))}
 }
 return {show,linked,token,sync,snapshot,followSales,retain,journal:()=>({prefix:book.prefix,events,selected}),feedbackRows,reportData,inspectStage,takeStock,trading,breakdown,summary:()=>B.totals(preview())}
})()
