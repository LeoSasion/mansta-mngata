;(()=>{
 const {mount,tour,s}=Ops
 const fmt=(n,p=2)=>Number(n.toFixed(p)).toLocaleString('zh-CN')
 const amount=n=>(n<0?'−¥':'¥')+fmt(Math.abs(n))
 const compact=n=>Math.abs(n)>=10000?fmt(n/10000,1)+'万':fmt(n)
 const sum=(rows,k)=>rows.reduce((v,r)=>v+r[k],0)
 const slider=(name,label,min,max,step=1)=>`<label class="txSlider"><span>${label}</span><output></output>
   <input type="range" name="${name}" min="${min}" max="${max}" step="${step}" aria-label="${label}"></label>`
 function position(input,val,text){
   input.value=val
   input.previousElementSibling.textContent=text
   input.setAttribute('aria-valuetext',text)
   const fill=(val-input.min)/(input.max-input.min||1)
   input.style.setProperty('--fill',100*fill+'%')
 }
 const ledger=['成交','货品','平台','推广','物流','售后','贡献']
 const profit=mount('profit','单款利润','这场活动，每卖一件赚多少？',`
 <div class="txProfit">
  <div class="txWater">
   <div class="txOpening">
    <div><span>预计单件贡献利润</span><strong id="txProfit"></strong></div>
    <div><span>贡献率</span><b id="txPct"></b></div>
    <div><span>单件变动成本</span><b id="txTotal"></b></div>
   </div>
   <div class="txPlot" role="group" aria-label="单件贡献利润瀑布图，单位元">
    <i id="txZero"></i>
    ${ledger.map(label=>`<button type="button" class="txStep"><i class="txColumn"><b></b></i><i class="txWire"></i><span>${label}</span></button>`).join('')}
   </div>
   <div class="txReading"><b></b><span></span><strong></strong></div>
  </div>
  <div class="txConsole">
   <div class="txTopline"><b>活动试算</b><button id="txReset">恢复参数 ↺</button></div>
   <div class="txPrice"><span></span><strong></strong></div>
   ${slider('discount','商家优惠',0,499)}
   ${slider('ad','单件推广费',0,200)}
   ${slider('loss','预计售后损失',0,120)}
   <div class="txCheck"><span></span><button class="opJump" data-demo="10">价格复核 ↗</button></div>
  </div>
 </div>
 <div class="txFoot"><span>按商家承担全部优惠试算，未扣固定费用及税费。</span><button class="opJump" data-order-open="ledger">核对成交贡献 ↗</button><a href="#cost" class="opJump">调整货品成本 ↗</a></div>`)
 const P=q=>profit.querySelector(q)
 const bars=Array.from(profit.querySelectorAll('.txStep'))
 const balances=[]
 const parameters=Array.from(profit.querySelectorAll('.txSlider input'))
 let current=0
 function highlight(i){
   current=i
   const revenue=+(s.price-s.discount).toFixed(2)
   const notes=[
    ['成交收入',`标价 ${amount(s.price)} − 优惠 ${amount(s.discount)} = ${amount(revenue)}`],
    ['货品成本',s.extra?`核价 ${amount(s.cost)} + 排产分摊 ${amount(s.extra/s.qty)}`:`面辅料与加工合计 ${amount(s.cost)} / 件`],
    ['平台费用',`平台服务与支付合计 ${amount(s.fee)} / 件`],
    ['单件推广',`每件投放 ${amount(s.ad)}，计入本次活动成本`],
    ['仓储物流',`含仓内作业和发出运费 ${amount(s.freight)} / 件`],
    ['售后损失',`预计退换运费及折损 ${amount(s.loss)} / 件`],
    ['贡献利润',`${amount(revenue)} − ${amount(revenue-Ops.margin())} = ${amount(Ops.margin())}`]
   ]
   bars.forEach((bar,k)=>bar.setAttribute('aria-pressed',i===k))
   P('.txPlot').style.setProperty('--focus',i)
   P('.txPlot').style.setProperty('--balance',bars[i].style.getPropertyValue('--line'))
   P('.txReading b').textContent=notes[i][0]
   P('.txReading span').textContent=notes[i][1]
   P('.txReading strong').textContent=(i===0?'成交 ':i===bars.length-1?'贡献 ':'扣除后 ')+amount(balances[i])
   P('.txReading strong').classList.toggle('txLoss',balances[i]<0)
 }
 function renderProfit(){
   const net=+(s.price-s.discount).toFixed(2),gain=Ops.margin()
   const columns=[net,-s.cost-s.extra/s.qty,-s.fee,-s.ad,-s.freight,-s.loss,gain]
   const high=Math.max(net,1),low=Math.min(0,gain)
   const line=y=>(high-y)/(high-low)*100+'%'
   let prev=0
   bars.forEach((bar,i)=>{
     const step=columns[i],final=i===bars.length-1
     const start=final?0:prev,end=start+step
     balances[i]=+end.toFixed(2)
     bar.style.setProperty('--top',line(Math.max(start,end)))
     bar.style.setProperty('--size',100*Math.abs(step)/(high-low)+'%')
     bar.style.setProperty('--line',line(end))
     bar.querySelector('b').textContent=(step<0?'−':'')+compact(Math.abs(step))
     bar.setAttribute('aria-label',ledger[i]+' '+fmt(step)+' 元')
     prev=end
   })
   P('#txZero').style.top=line(0)
   P('#txProfit').textContent=amount(gain)
   P('#txPct').textContent=net?fmt(gain*100/net,1)+'%':'—'
   P('#txTotal').textContent=amount(net-gain)
   P('.txOpening').classList.toggle('txLoss',gain<0)
   P('.txPrice span').textContent='标价 '+amount(s.price)
   P('.txPrice strong').textContent='成交 '+amount(net)
   P('.txCheck span').textContent=net<s.floor?'底价 '+amount(s.floor)+'，低 '+amount(s.floor-net):'底价 '+amount(s.floor)+' · '+priceReview().status
   P('.txCheck').classList.toggle('txLoss',net<s.floor)
   parameters[0].max=s.price
   parameters[0].step=Number.isInteger(s.discount)&&Number.isInteger(s.price)?'1':'0.01'
   parameters.forEach(input=>position(input,s[input.name],amount(s[input.name])))
   highlight(current)
 }
 bars.forEach((b,i)=>{
   b.style.setProperty('--step',i)
   b.onclick=()=>highlight(i)
 })
 parameters.forEach((input,i)=>input.oninput=()=>{
   current=[0,3,5][i]
   Ops.update({[input.name]:+input.value})
 })
 P('#txReset').onclick=()=>{
   current=0
   Ops.update({discount:Math.min(110,s.price),ad:68,loss:21})
   highlight(0)
 }
 tour('profit',2300,()=>highlight((current+1)%bars.length),1800)

 // Later in the season. Confirmed inbound arrives at the start of day one.
 const sizes=['S','M','L','XL'],colors=['云白','墨蓝']
 const skus=[
   [126,12,0],[16,84,12],[22,91,0],[108,18,0],
   [48,24,0],[28,49,14],[32,56,0],[54,21,0]
 ].map(([on,sales,inbound],id)=>({on,sales,inbound,id,size:sizes[id%4],color:colors[Math.floor(id/4)]}))
 const stock=mount('stock','季中库存与追单','有库存，为什么还会断码？',`
 <div class="txStock">
  <div class="txGoods">
    <div class="txTopline"><b>多批次 · 款色码库存</b><span>可售 / 近 7 日销量</span></div>
    <div class="txMatrix" role="group" aria-label="选择颜色和尺码">
      <span></span>${sizes.map(size=>'<span>'+size+'</span>').join('')}
      ${skus.map(({id,color})=>(id%4===0?`<span class="txSwatch">${color}</span>`:'')+
        '<button type="button" class="txSku"><strong></strong><i></i><span></span></button>').join('')}
    </div>
    <div class="txRollup"><span></span><b></b></div>
  </div>
  <div class="txProjection">
    <div class="txTopline"><b id="txSize"></b><span id="txArrival"></span></div>
    <div class="txSpark">
     <svg viewBox="0 0 480 140" preserveAspectRatio="none" aria-hidden="true">
       <defs>
         <linearGradient id="txFade" x1="0" x2="0" y1="0" y2="1">
          <stop offset="0" stop-color="#eaff2b" stop-opacity=".29"/><stop offset="1" stop-color="#eaff2b" stop-opacity=".02"/>
         </linearGradient>
       </defs>
       <path class="txFill" fill="url(#txFade)"/>
       <path class="txMarker" stroke-dasharray="4 5"/>
       <path class="txOut"/>
       <path class="txCurve"/>
       <path class="txSweep" pathLength="100"/>
     </svg>
     <i id="txCursor"></i><i id="txPoint"></i>
     <span id="txLead"></span>
     <input id="txDay" type="range" min="0" max="14" aria-label="查看第几天的预计库存">
    </div>
    <div class="txDates"><span>期初可用</span><span>拖动查看 14 天库存</span></div>
    <div class="txSkuNote"><b></b><span></span></div>
  </div>
 </div>
 <div class="txParams">
   ${slider('uplift','预计销售强度',50,200,5)}
   ${slider('lead','追单交期',1,14)}
   ${slider('budget','可用采购预算 · OTB',0,60000,100)}
 </div>
 <div class="txPlan">
   <div><span>建议追单</span><strong id="txCount"></strong></div>
   <div class="txCap"><div><span></span><b></b></div><i></i></div>
   <button id="txLogic">分码明细 ↗</button>
   <a class="opAction" href="#schedule">回看首单排产 ↗</a>
 </div>`)
 const S=q=>stock.querySelector(q)
 const skuButtons=Array.from(stock.querySelectorAll('.txSku'))
 const stockInputs=Array.from(stock.querySelectorAll('.txParams input'))
 let selected=1,uplift=100,rows=[],restock
 function inspectDay(day){
   const r=rows[selected]
   const value=day<s.lead?r.start-day*r.rate:r.left+restock.delivered(r)-(day-s.lead)*r.rate
   const qty=Math.max(0,value)
   const level=134-124*qty/Math.max(r.start,r.left+restock.delivered(r),1)
   const text='D+'+day+(day===s.lead&&r.order?' 到货后 ':' 预计 ')+fmt(qty,1)+' 件'
   S('#txLead').textContent=text
   S('#txDay').value=day
   S('#txDay').setAttribute('aria-valuetext',text)
   S('.txSpark').style.setProperty('--eta',day*100/14+'%')
   S('#txPoint').style.top=level/1.4+'%'
   S('#txCursor').hidden=day===s.lead
 }
 S('#txDay').oninput=e=>inspectDay(+e.target.value)
 // Cover seven selling days after delivery, never replacing lost sales.
 // Reserve a minimum lot of 12 per SKU, then packs of 6 to the shortest cover.
 function allocate(){
   const days=Math.max(0,Math.min(7,14-s.lead))
   rows=skus.map(r=>{
     const rate=r.sales*uplift/700,start=r.on+r.inbound,coverage=start/rate
     const left=Math.max(0,start-s.lead*rate),gap=Math.max(0,rate*days-left)
     const target=gap>1e-8?Math.max(12,Math.ceil((gap-1e-8)/6)*6):0
     return {...r,rate,start,coverage,target,left,order:0,short:coverage<s.lead-1e-8}
   })
   // For this seasonal run, assume one free line. Unfilled demand stays visible.
   let room=s.cost>0?Math.min(Math.floor((s.budget+1e-8)/s.cost),s.cap*s.lead):0
   while(room>=6){
     const candidates=rows.filter(r=>r.target>r.order&&room>=(r.order?6:12))
     if(!candidates.length)break
     const priority=r=>(r.left+r.order)/r.rate
     candidates.sort((a,b)=>priority(a)-priority(b)||a.coverage-b.coverage)
     const first=candidates[0],pack=first.order?6:12
     first.order+=pack
     room-=pack
   }
 }
 function focusSku(i){
   selected=i
   const r=rows[i]
   skuButtons.forEach((b,n)=>b.setAttribute('aria-pressed',i===n))
   S('#txSize').textContent=r.color+' / '+r.size+'　建议追 '+r.order+' 件'
   S('#txArrival').textContent=restock.signed?'放行 '+restock.delivered(r)+' 件':'在途 '+r.inbound+' 件'
   S('.txDates span').textContent='期初可用 '+r.start+' 件'
   const before=r.left,after=before+restock.delivered(r)
   const y=v=>134-124*v/Math.max(r.start,after,1)
   const x=d=>480*d/14
   const endDay=Math.min(14,s.lead+after/r.rate)
   const line=`M0 ${y(r.start)} L${x(Math.min(r.coverage,s.lead))} ${y(before)}
     H${x(s.lead)} V${y(after)} L${x(endDay)} ${y(Math.max(0,after-r.rate*(14-s.lead)))} H480`
   S('.txCurve').setAttribute('d',line)
   const sweep=S('.txSweep')
   sweep.setAttribute('d',line)
   if(stock.classList.contains('inShot'))sweep.getAnimations().forEach(animation=>animation.currentTime=0)
   S('.txFill').setAttribute('d',line+' V134 H0 Z')
   S('.txOut').setAttribute('d',r.short?`M${x(r.coverage)} 134 H${x(s.lead)}`:'')
   S('.txMarker').setAttribute('d',`M${x(s.lead)} 0 V134`)
   inspectDay(s.lead)
   S('.txSkuNote b').textContent='可供 '+fmt(r.coverage,1)+' 天'
   const unresolved=r.order-restock.delivered(r)
   S('.txSkuNote span').textContent=unresolved?'有 '+unresolved+' 件尚未放行，打开验收明细补收或复检':r.short?'到货前缺货约 '+fmt(s.lead-r.coverage,1)+' 天，优先调拨':r.target>r.order?'复核可用预算与产能':r.order?'按预测日销 '+fmt(r.rate,1)+' 件补货':'当前无需追单'
   S('.txSkuNote').classList.toggle('txLoss',r.short||unresolved>0)
 }
 function renderStock(){
   allocate()
   restock=Restock.current(rows,uplift)
   S('#txLogic').textContent=restock.signed?'验收明细 ↗':'分码明细 ↗'
   const reorder=sum(rows,'order'),shortages=rows.filter(r=>r.short).length
   const inventory=sum(rows,'on'),weekSales=sum(rows,'sales')
   const spend=reorder*s.cost
   skuButtons.forEach((b,i)=>{
     const r=rows[i]
     b.querySelector('strong').innerHTML=`${r.on}<small> / ${r.sales}</small>`
     b.style.setProperty('--level',Math.min(100,r.coverage/14*100)+'%')
     b.classList.toggle('txLoss',r.short)
     b.querySelector('span').textContent=r.short?'断码风险':r.order?'追 '+r.order+' 件':r.target?'待分配':'无需追单'
     b.setAttribute('aria-label',`${r.color} ${r.size}，可售 ${r.on} 件，周销 ${r.sales} 件，建议追单 ${r.order} 件`)
   })
   S('.txRollup span').textContent='可售 '+inventory+' 件　·　周销 '+weekSales+' 件'
   S('.txRollup b').textContent=shortages?shortages+' 个规格有断码风险':'交期内库存充足'
   S('.txRollup b').classList.toggle('txLoss',shortages>0)
   position(stockInputs[0],uplift,uplift+'%')
   position(stockInputs[1],s.lead,s.lead+' 天')
   stockInputs[2].max=Math.max(s.budget,60000)
   position(stockInputs[2],s.budget,amount(s.budget))
   S('#txCount').textContent=reorder+' 件'
   S('.txCap span').textContent='占用 '+amount(spend)
   const gap=sum(rows,'target')-reorder
   const limit=s.cap*s.lead*s.cost<s.budget?'产能':'预算'
   S('.txCap b').textContent=s.lead>=14?'到货时销售期已结束':gap?limit+'受限，缺 '+gap+' 件':'可用余额 '+amount(s.budget-spend)
   S('.txCap i').style.setProperty('--level',(s.budget?spend/s.budget*100:0)+'%')
   focusSku(selected)
   const endStock=Math.round(rows.reduce((n,r)=>n+Math.max(0,r.on-14*r.rate),0))
   const next={reorder,shortages,inventory,weekSales,endStock}
   if(Object.keys(next).some(k=>s[k]!==next[k]))Ops.update(next)
 }
 stockInputs[0].oninput=e=>{uplift=+e.target.value;renderStock()}
 for(const input of stockInputs.slice(1))input.oninput=()=>Ops.update({[input.name]:+input.value})
 skuButtons.forEach((b,i)=>b.onclick=()=>focusSku(i))
 function endQty(r){return Math.max(0,r.left+restock.delivered(r)-(14-s.lead)*r.rate)}
 function exportOrders(){
  const head=['款号','颜色','尺码','可售（件）','首日可用在途（件）','近7天销量（件）','预测系数（%）','预测日销（件）','交期（天）','到货前缺货（天）','到货前余量（件）','目标（件）','建议追单（件）','未分配（件）','成本单价（元）','占用金额（元）','验收放行（件）','未放行（件）','第14天预计结余（件）','可用预算（元）','日产能（件）','数据性质']
  const data=rows.map(r=>['YW-01',r.color,r.size,r.on,r.inbound,r.sales,uplift,r.rate.toFixed(2),s.lead,Math.max(0,s.lead-r.coverage).toFixed(2),r.left.toFixed(2),r.target,r.order,r.target-r.order,s.cost,(r.order*s.cost).toFixed(2),restock.signed?restock.delivered(r):'',restock.signed?r.order-restock.delivered(r):'',endQty(r).toFixed(2),s.budget,s.cap,restock.signed?'模拟验收后预测':'模拟计划预测'])
  Studio.download('YW-01-分码追单.csv',[head,...data].map(row=>row.join(',')).join('\r\n'),'text/csv')
 }
 S('#txLogic').onclick=()=>{
  const target=sum(rows,'target'),allocated=sum(rows,'order')
  const peak=Math.max(1,...rows.map(r=>r.target))
  const received=restock.signed
  popup(`<div class="exerciseDesk allocationDesk">
   <div class="labHeading"><span>YW-01　/　季中追单 · 模拟测算</span><h2>分到哪一色、哪一码？</h2></div>
   <div class="lotScope">
    <div><span>目标</span><b>${target} 件</b></div><div><span>建议追单</span><b>${allocated} 件</b></div>
    <div class="${allocated<target?'lotGap':''}"><span>未分配</span><b>${target-allocated} 件</b></div><div><span>占用预算</span><b>${amount(allocated*s.cost)}</b></div>
   </div>
   <div class="orderBook" role="group" aria-label="按颜色和尺码查看追单测算">
    <div class="lotRow lotHead"><span>款色码</span><span>可售</span><span>在途</span><span>周销</span><span>目标</span><span>分配进度</span><span>建议</span><span>金额</span></div>
    ${rows.map(r=>`<button class="lotRow" aria-label="${r.color} ${r.size}，目标 ${r.target} 件，建议追单 ${r.order} 件">
     <strong><i class="lotSwatch color${Math.floor(r.id/4)}"></i>${r.color} ${r.size}</strong>
     <span>${r.on}</span><span>${r.inbound}</span><span>${r.sales}</span><span>${r.target}</span>
     <span class="lotAxis"><i style="width:${r.target/peak*100}%"><i style="width:${r.target?r.order/r.target*100:0}%"></i></i></span>
     <b>${r.order}</b><span>${amount(r.order*s.cost)}</span></button>`).join('')}
   </div>
   <div class="lotDetail" role="status"></div>
   <div class="lotFoot"><button class="studioLink" id="lotOpen">库存曲线 ↗</button><button class="studioLink" id="exportOrders">下载分码单 ↓</button>
   ${allocated?`<button class="cta" id="lotPlan">${restock.label()}</button>`:''}</div>
  </div>`)
  dialog.scrollTop=0
  const picks=$$('.orderBook button')
  function inspectRow(i){
   focusSku(i)
   const r=rows[i]
   picks.forEach((b,k)=>b.setAttribute('aria-pressed',i===k))
   const available=14-s.lead
   const unresolved=r.order-restock.delivered(r)
   const msg=unresolved?'待补收或复检 '+unresolved+' 件，按已放行数量预测。':!available?'到货时销售期已结束，本季不再追单。':r.short?'到货前预计断码 '+fmt(s.lead-r.coverage,1)+' 天，先核对调拨。':r.target>r.order?'受预算、产能或起订量限制，尚有 '+(r.target-r.order)+' 件未分配。':'到货前库存充足。'
   const actual=endQty(r)
   $('.lotDetail').innerHTML=`<div><strong>${r.color} ${r.size}</strong><span class="${unresolved||r.short||r.target>r.order?'lotGap':''}">${msg}</span></div>
    <p>可售 ${r.on} 件，首日到仓 ${r.inbound} 件。周销 ${r.sales} ÷ 7 × ${uplift}% ≈ 日销 ${fmt(r.rate)} 件。交期 ${s.lead} 天，到货前剩 ${fmt(r.left,1)} 件，${received?'验收放行 '+restock.delivered(r)+' 件，':''}第 14 天预计剩 ${fmt(actual,1)} 件。</p>
    <p>到货后补足 ${Math.min(7,available)} 天需求，缺货期间损失的销量不补算。每规格 12 件起订，6 件一包，优先分给可售天数最短的规格。</p>
    <p>按每件 ${amount(s.cost)}、每日 ${s.cap} 件和预算 ${amount(s.budget)} 分配，合计需 ${Math.ceil(allocated/s.cap)} 个生产日。交期与空闲产能仍需计划员确认。</p>`
  }
  picks.forEach((b,i)=>b.onclick=()=>inspectRow(i))
  inspectRow(selected)
  $('#exportOrders').onclick=exportOrders
  if(allocated)$('#lotPlan').onclick=()=>restock.start(S('#txLogic').onclick,renderStock)
  $('#lotOpen').onclick=()=>{
   dialog.close()
   skuButtons[selected].focus({preventScroll:true})
   if(innerWidth<=800)S('.txProjection').scrollIntoView({block:'center',behavior:'instant'})
  }
 }
 const rotation=[1,2,6,5,0,3,4,7]
 tour('stock',3500,()=>focusSku(rotation[(rotation.indexOf(selected)+1)%rotation.length]),2750)
 let lastProfit,lastStock
 function render(){
   const p=[s.price,s.discount,s.floor,s.cost,s.extra,s.qty,s.fee,s.freight,s.ad,s.loss,priceReview().status].join()
   const r=[s.cost,s.lead,s.budget,s.cap].join()
   if(lastProfit!==p){lastProfit=p;renderProfit()}
   if(lastStock!==r){lastStock=r;renderStock()}
 }
 Ops.watch(render)
 document.addEventListener('batchchange',render)
 render()
})()
