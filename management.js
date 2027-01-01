;(()=>{
 const {mount,tour,watch,s,update,margin}=Ops
 const svgIcon=k=>'<svg viewBox="0 0 24 24" class="opIcon" aria-hidden="true"><path d="'+signs[k]+'"/></svg>'
 const yuan=n=>'¥'+n.toLocaleString('zh-CN',{maximumFractionDigits:2})
 const order=[
  ['经营管理','经营预算','trend','cockpit','经营复盘'],
  ['商品企划','首单计划','layers','planning','分配预算'],
  ['设计研发','确认样衣','pattern','scene10','研发交接'],
  ['面辅料采购','物料清单','pack','cost','拆解单耗'],
  ['生产计划','交期承诺','mill','schedule','模拟插单'],
  ['生产制造','工序派工','tech','quality','生产进度'],
  ['品质管理','抽检记录','lens','quality','复检放行'],
  ['仓储物流','可售库存','truck','stock','测算追单'],
  ['视觉营销','渠道主图','photo','bench','制作主图'],
  ['渠道运营','活动计划','store','swim','协作泳道'],
  ['财务审核','单件贡献','money','profit','计算利润'],
  ['客户服务','售后反馈','support','trace','溯源整改']
 ]
 // Each story names the responsible team, the handoff and its evidence.
 const stories=[[
  [0,'经营预算','云纹外套首单贡献目标 30,000 元，交商品团队拆解。'],
  [1,'首单计划',()=>`首发云白 ${s.qty} 件，另留 ${yuan(s.budget)} 追单预算。`],
  [2,'样衣定版','确认 V3 版型、立领与三副盘扣，交采购核价。'],
  [3,'材料核价',()=>`按用料和工价核得单件 ${yuan(s.cost)}，向计划员确认齐套时间。`],
  [4,'交期测算',()=>`同款急单 ${s.rush} 件，预计首单 D${s.day} 齐货。`],
  [5,'工序派工','按裁片包号派工，记录车缝产线和实际产出。'],
  [6,'成衣终检',()=>Ops.run?.awaitingStock()?'首单还在生产，终检后由仓库签收。':s.hold?'首检抽出 4 件扣位偏差，仍有 '+s.hold+' 件待返修复检。':'4 件返修品已复检放行，补录入库。'],
  [7,'库存交接',()=>Ops.run?.awaitingStock()?'尚未签收入库，不可锁库或出库。':`首批已放行 ${s.qty-s.hold} 件，按款色码核对可售数量。`],
  [8,'主图核对','对照实物核对扣位、领型和刺绣，再交付渠道主图。'],
  [9,'活动试算',()=>`标价 ${yuan(s.price)}，优惠 ${yuan(s.discount)}，送财务复核。`],
  [10,'利润复核',()=>`预计单件贡献 ${yuan(margin())}。${priceReview().summary}。`],
  [11,'客服准备','同步确认版尺码表与优惠口径，为后续批次建反馈记录。']
 ],[
  [11,'袖口偏紧','S 码收到 8 条偏紧反馈，按订单行回查出货批次。'],
  [9,'核对渠道','核对售出规格与退换记录，确认顾客实际收到的尺码。'],
  [7,'定位批次','8 条反馈中 6 条指向 03 批次，调取二线生产记录。'],
  [6,'抽检复测','03 批次抽查 5 件，4 件袖口偏窄，提交版房复核。','trace'],
  [2,'核对公差','V3 袖口平量 13 ± 0.3 cm，二线均值 12.2 cm，超出公差。','trace'],
  [3,'排查材料','对照布料批号和同料其他批次，排查面料缩水因素。'],
  [5,'查明工艺','二线误用旧版缝份，按 V3 修正并复核新首件。','trace'],
  [4,'重排交期','为返修、复检预留工时，评估下一批交付风险。'],
  [8,'核查说明','核对试穿图与尺码说明，避免将批次偏差写成版型变化。'],
  [10,'损失估算',()=>`按每件 ${yuan(s.loss)} 预计售后损失复核本款贡献。`],
  [1,'追单复核',()=>`建议追单 ${s.reorder} 件，先确认工艺版本和复检结果。`],
  [0,'整改复盘',()=>s.fixed?'05 批次反馈比例降至 2.5%，继续跟踪同口径样本。':'跟踪 05 批次签收后 14 天反馈，验证整改效果。','trace']
 ]]
 const ov=mount('overview','经营全景　·　云纹外套 YW-01','一件外套，十二个部门。',`
 <div class="ovStage">
 <svg class="ovLines" aria-hidden="true"></svg>
 <div class="ovCore" aria-hidden="true">
  <i class="orbitBand"></i>
  <div class="ovPerson">
   <svg width="0" height="0" style="position:absolute" focusable="false">
    <defs>
     <!-- In the 1024 x 1536 portrait, exclude skin, background and the gap inside the collar. -->
     <clipPath id="portraitCloth" clipPathUnits="objectBoundingBox">
      <path transform="scale(${1/1024} ${1/1536})" d="
       M399 259 Q470 278 484 299 Q494 312 501 351
       Q509 300 531 284 L514 273 Q538 277 533 295 L539 335
       C575 366 634 371 652 393 Q662 402 667 439
       Q697 620 749 724 L824 903 Q846 937 821 982
       L798 940 Q780 869 765 861 L727 849
       Q753 917 780 1009 L800 1063 L818 1105 L981 1429
       C933 1464 766 1475 654 1493 L650 1464 L564 1453
       L560 1469 L297 1482 L298 1456 L148 1462 L150 1454
       Q43 1420 70 1387 L126 1216 L106 1198 L112 1184
       Q42 1138 61 1095 L164 819 Q109 755 143 698
       Q208 511 251 376 Q262 345 288 343 Q346 336 383 312 Z
       M229 869 L223 949 L226 999 Q218 1052 235 1086
       L276 1134 L292 1116 L288 1078 L296 1071
       Q308 1000 292 965 Q312 905 290 873 Q252 842 229 869 Z"/>
     </clipPath>
    </defs>
   </svg>
   <i class="fitLine"></i>
  </div>
 </div>
 <svg class="qWires" aria-hidden="true"></svg><canvas aria-hidden="true"></canvas>
 ${order.map(([dep,n,g],i)=>`<button class="ovNode" style="--row:${i<6?i+1:12-i};--col:${i<6?1:3};--indent:${[0,4,6,6,4,0][i%6]}vw">${svgIcon(g)}<span>${dep}<small>${n}</small></span><b>${String(i+1).padStart(2,'0')}</b></button>`).join('')}
 </div><div class="ovFoot"><strong></strong><span></span><a class="opJump"></a></div>`)
 ov.querySelector('.opRef').outerHTML=`<div class="ovSwitch"><output></output><button data-tour-start>目标下达 ↓</button><button data-tour-start>异常回传 ↑</button></div>`
 const nodes=$$('.ovNode'),lines=$('.ovLines')
 const port=i=>i<6?'r':'l'
 const paths=stories.flatMap(story=>story.map(([from],i)=>{
  const [to]=story[(i+1)%story.length]
  return [nodes[from],nodes[to],port(from),port(to)]
 }))
 const relay=circuit($('.ovStage'),paths)
 let story=0,position=0
 function showRole(index){
  position=index
  const steps=stories[story]
  const [i,task,note,target]=steps[position]
  const [dep,,,to,cta]=order[i]
  $$('.ovSwitch button').forEach((b,n)=>b.setAttribute('aria-pressed',story===n))
  $('.ovSwitch output').textContent=String(position+1).padStart(2,'0')+' / '+steps.length
  nodes.forEach((b,j)=>b.setAttribute('aria-pressed',j===i))
  ov.querySelector('.ovFoot strong').textContent=dep+'　/　'+task
  ov.querySelector('.ovFoot span').textContent=typeof note==='function'?note():note
  const link=ov.querySelector('.ovFoot a')
  link.href='#'+(target||to)
  link.textContent=(target?'查看追溯':cta)+' ↗'
  lines.querySelectorAll('path').forEach((p,j)=>p.classList.toggle('ovOn',i===j))
 }
 function startStory(i){
  relay.stop()
  story=i
  stories[i].forEach(([id,label],step)=>{
   nodes[id].querySelector('b').textContent=String(step+1).padStart(2,'0')
   nodes[id].querySelector('small').textContent=label
  })
  showRole(0)
 }
 function ovResize(){
  const rect=lines.getBoundingClientRect(),w=rect.width,h=rect.height
  if(!w||!h)return
  lines.innerHTML=nodes.map((b,i)=>{
   const r=b.getBoundingClientRect(),x=(i<6?r.right:r.left)-rect.left,y=r.top+r.height/2-rect.top
   return `<path d="M${x} ${y} C${w*.5} ${y} ${w*.4+(i<6?0:w*.2)} ${h*.5} ${w*.5} ${h*.5}" />`
  }).join('')
  showRole(position)
 }
 new ResizeObserver(ovResize).observe(lines)
 tour('overview',2400,()=>{
  const next=(position+1)%stories[story].length
  if(!next){startStory(1-story);return}
  relay.send(story*order.length+position,()=>showRole(next),1070)
 },460)
 nodes.forEach((b,i)=>b.onclick=()=>{
  relay.stop()
  showRole(stories[story].findIndex(([id])=>id===i))
 })
 $$('.ovSwitch button').forEach((b,i)=>b.onclick=()=>{
  startStory(i)
  ov.dispatchEvent(new Event('starttour'))
  // The controls can be visible before the diagram has entered the viewport.
  if(ov.getBoundingClientRect().top>innerHeight*.4){
   ov.scrollIntoView({behavior:reduced.matches?'instant':'smooth'})
  }
 })
 startStory(0)
 watch(()=>showRole(position))

 // Season plan. First order is the fixed 240-piece white lot; OTB is reserved for later drops.
 const ratios=RunBook.mixes
 Ops.firstPlan=()=>ratios[Ops.s.mix??0].slice()
 const seasons=['沿用历史','加深中码','偏宽松码']
 const stages=[
 ['试销','云白首单','固定首批数量，对比三种尺码深度。','scene10','样衣评审'],
 ['放量','按销追单','按到货前缺口和剩余预算分配追单。','stock','调整追单'],
 ['季末','收回资金','按预测日销仅估算现货，积压尺码先调拨，再复核折扣。','profit','试算折扣']]
 const planPanel=mount('planning','秋冬商品企划','第一批，做多少？',`
 <div class="planStrip">${stages.map(([n,t],i)=>`<button><small>0${i+1}　${n}</small>${t}</button>`).join('')}</div>
 <div class="planSheet">
  <div class="planVisual"><i class="crop tile0" aria-hidden="true"></i><i class="crop tile1" aria-hidden="true"></i><div><b>AW</b><span>云纹外套<br>立领　/　刺绣　/　盘扣</span></div></div>
  <div class="planMain">
   <div class="planFacts"><div>品类<b>中式外套</b></div><div>吊牌价<b id="planPrice"></b></div><div>首单数量<b>240 件</b></div></div>
   <div class="planChart"><div class="planPrimary"><div class="planLegend">云白 · 首单尺码配比<div>${seasons.map(n=>'<button>'+n+'</button>').join('')}</div></div>
   <div class="planStack">${['S','M','L','XL'].map((n,i)=>`<div>${n}<b></b></div>`).join('')}</div>
   </div>
    <div class="planProjection">
     <div class="ppTitle"><b></b><a class="opJump"></a></div>
     <div class="ppBand"><div></div><div></div></div>
    </div></div>
   <div class="planLedger">
    <div><span>首单投入</span><b id="firstCost"></b></div>
    <div><span>追加预算 OTB</span><b id="planOTB"></b></div>
    <div><span>合计预留</span><b id="planSum"></b></div>
   </div>
   <input id="planCash" type="range" min="0" max="60000" step="100" aria-label="追加采购预算">
   <div class="planSlider"><span>¥0</span><span>滑动调整追加预算</span><span>¥60,000</span></div>
  </div>
 </div><div class="ovFoot planEnd"><strong></strong><span></span><a class="opJump"></a></div>`)
 const stack=$$('.planStack>div')
 let wave=0
 Ops.chooseMix=sizePlan
 function sizePlan(i){
  mark('.planLegend div',i)
  stack.forEach((el,k)=>{
   el.style.flexGrow=ratios[i][k]
   el.querySelector('b').textContent=ratios[i][k]
  })
  update({mix:i})
 }
 function showWave(i){
  wave=i
  projection()
  mark('.planStrip',i)
  planPanel.dataset.wave=i
  const [n,t,d,to,k]=stages[i]
  $('.planEnd strong').textContent=n+'　/　'+t
  $('.planEnd span').textContent=d
  $('.planEnd a').href='#'+to
  $('.planEnd a').textContent=k+' ↗'
 }
 function projection(){
  const buy=wave===1,spend=s.reorder*s.cost
  const total=buy?s.budget:s.inventory,part=buy?spend:s.endStock||0
  $('.ppTitle b').textContent=buy?'可追 '+s.reorder+' 件　/　交期 '+s.lead+' 天':'季中现货 '+s.inventory+' 件　/　余 14 天'
  const jump=$('.ppTitle a')
  jump.href=buy?'#schedule':'#stock'
  jump.textContent=buy?'对照产能 ↗':'核对现货 ↗'
  const split=total?part/total:0
  $$('.ppBand div').forEach((bar,n)=>{
   bar.style.flexGrow=2+5*(n?1-split:split)
   const v=n?total-part:part
   bar.innerHTML=(buy?['追单占用','剩余预算']:['预计留存','预计售出'])[n]+'<b>'+(buy?yuan(v):v+' 件')+'</b>'
   bar.style.setProperty('--level',100*(total?v/total:0)+'%')
  })
 }
 function planRead(){
  projection()
  const amount=s.qty*s.cost+s.extra
  $('#planPrice').textContent=yuan(s.price)
  $('#firstCost').textContent=yuan(amount)
  $('#planOTB').textContent=yuan(s.budget)
  $('#planSum').textContent=yuan(amount+s.budget)
  $('#planCash').value=s.budget
  $('#planCash').style.setProperty('--pct',s.budget/600+'%')
 }
 $$('.planStrip button').forEach((b,i)=>b.onclick=()=>showWave(i))
 $$('.planLegend button').forEach((b,i)=>b.onclick=()=>sizePlan(i))
 $('#planCash').oninput=e=>{update({budget:+e.target.value});showWave(1)}
 sizePlan(0);showWave(0);planRead();watch(planRead)
 tour('planning',3600,()=>showWave((wave+1)%3),2500)


 // Review cadence, and the disposition of the same lot. All figures are illustrative.
 const meetings=[
  ['年度','经营预算会','总经理','分配资金，复核各品类的贡献目标。','planning'],
  ['季度','秋冬企划会','商品总监','复核首单结构，给下一波段留出追单预算。','planning'],
  ['月度','经营分析会','财务负责人','复核首单贡献、实际费用和利润差异。','profit'],
  ['每周','产销协调会','供应链负责人','核实到货时间，决定补货、调拨或停补。','stock'],
  ['每日','生产例会','生产计划员','逐批核对排期、物料和出货承诺。','schedule'],
  ['实时','质量异常','品质主管','暂停问题批次放行，完成复检并记录结果。','quality']
 ]
 const co=mount('cockpit','经营决策','这款外套，离目标还有多远？',`
  <div class="execGrid">
   <div class="execTrend">
    <div class="execTop"><b id="execLabel">首单贡献试算</b>
     <button class="opJump">计算口径 ↗</button><button id="execMode" aria-pressed="false">按单复盘 ⇄</button></div>
    <div class="execDial">
     <svg viewBox="0 0 400 224" aria-hidden="true">
       <path d="M20 202 A180 180 0 0 1 380 202" pathLength="100" />
       <path id="execFill" d="M20 202 A180 180 0 0 1 380 202" pathLength="100"/>
       <path d="M36 202 A164 164 0 0 1 364 202" pathLength="100"/>
       <path d="M50 202 A150 150 0 0 1 350 202" pathLength="100"/>
       <defs><mask id="execLimit"><path id="execArc" d="M20 202 A180 180 0 0 1 380 202" pathLength="100" style="stroke:white;stroke-width:12"/></mask></defs>
       <path id="execLight" mask="url(#execLimit)" d="M20 202 A180 180 0 0 1 380 202" pathLength="100"/>
       <circle id="execPoint" r="5"/>
     </svg>
     <div><output id="execImpact" hidden></output><small>首单贡献目标 ¥30,000</small><b></b><span></span></div>
    </div>
    <label for="execQty">模拟售出 <strong></strong></label>
    <input id="execQty" type="range" min="0" max="236" value="210">
    <div id="execActual" hidden><span></span><button id="execDaily" class="opJump" data-receipt="day">成交日报 ↗</button></div>
    <div class="execIndicators"></div>
   </div>
   <div class="execRows"><div class="execTop">跨部门待办 <button class="opJump" data-order-open="ledger">成交复盘 ↗</button><span id="execCount" role="status"></span></div><div id="execLinks"></div></div>
  </div>
  <div class="execClock">${meetings.map(([label,name])=>`<button>${label}<b>${name}</b></button>`).join('')}</div>
  <div class="ovFoot execEnd"><strong></strong><span></span><a class="opJump"></a><button id="execDecision" class="opJump" hidden>核对记录 ↗</button></div>`)
 let meeting=1
 const modeButton=$('#execMode'),byOrder=$('#execActual')
 let activeBook=null,chartKind='forecast'
 function switchChart(kind){
  if(kind===chartKind)return
  chartKind=kind
  const ledger=kind==='orders'
  co.classList.toggle('usesOrders',ledger)
  modeButton.setAttribute('aria-pressed',ledger)
  modeButton.textContent=ledger?'回到试算 ⇄':'按单复盘 ⇄'
  $('#execLabel').textContent=ledger?'已结贡献':'首单贡献试算'
  $('.execTop .opJump').textContent=ledger?'贡献构成 ↗':'计算口径 ↗'
  byOrder.hidden=!ledger
  qty.hidden=$('.execTrend label').hidden=ledger
  $('.execEnd a').hidden=ledger
  $('#execDecision').hidden=!ledger
  $('#execLinks').replaceChildren()
  meeting=0
  beforeVisit=null
  if(!ledger)activeBook=null
  const clock=ledger?OrderDesk.trading().tasks.map(([name,dept])=>[name,dept]):meetings
  const sequence=$('.execClock')
  sequence.innerHTML=clock.map(([label,name])=>`<button>${label}<b>${name}</b></button>`).join('')
  bindClock()
  cockpit()
 }
 function ledgerOverview(){
  const {t,tasks}=activeBook=OrderDesk.trading()
  cancelAnimationFrame(roll)
  co.classList.remove('comparing')
  impact.hidden=true
  dial(t.contribution/100)
  byOrder.querySelector('span').textContent='已结 '+t.done+' 单　待结 '+t.live+' 单　已撤 '+(t.count-t.live-t.done)+' 单'
  $('#execDaily').hidden=!t.done
  $('.execIndicators').innerHTML=['已结净收入','已结退款','已结应收'].map((k,i)=>'<span>'+k+'<b>'+OrderBook.money([t.net,t.refund,t.due][i])+'</b></span>').join('')
  const links=$('#execLinks')
  const pending=tasks.filter(row=>!row[4]).length
  $('#execCount').textContent=pending?'待处理 '+pending+' / '+tasks.length:'当前无待办'
  const sorted=tasks.map((row,i)=>i).sort((a,b)=>Number(tasks[a][4])-Number(tasks[b][4]))
  sorted.forEach((n,index)=>{
   const [name,,status,hint,done,open]=tasks[n]
   let row=links.querySelector('[data-group="'+n+'"]')
   if(!row){
    row=document.createElement('button')
    row.dataset.group=n
    row.innerHTML='<small>'+name+'</small><strong></strong><span></span><b>↗</b>'
   }
   row.onclick=()=>{meetingAt(n);open()}
   row.classList.toggle('settled',done)
   row.querySelector('strong').textContent=status
   row.querySelector('span').textContent=hint
   if(links.children[index]!==row)links.insertBefore(row,links.children[index]||null)
  })
  meetingAt(meeting)
 }
 Ops.ledgerView=()=>switchChart('orders')
 modeButton.onclick=()=>switchChart(activeBook?'forecast':'orders')
 $('#execDaily').onclick=()=>{CaseLab.useLedger(true);goDemo(8)}
 $('#execDecision').onclick=()=>activeBook.tasks[meeting][5]()
 document.addEventListener('reviewchange',()=>{if(activeBook)ledgerOverview()})
 function meetingAt(i){
  meeting=i
  if(activeBook){
   const [,team,,,,,description]=activeBook.tasks[i]
   mark('.execClock',i)
   $('.execEnd strong').textContent=team
   $('.execEnd span').textContent=description
   $$('#execLinks button').forEach(row=>row.classList.toggle('meetingFocus',+row.dataset.group===i))
   return
  }
  const [,,owner,decision,to]=meetings[i]
  mark('.execClock',i)
  $('.execEnd strong').textContent=owner
  $('.execEnd span').textContent=decision
  $('.execEnd a').textContent='查看依据 ↗'
  $('.execEnd a').href='#'+to
  $$('#execLinks a').forEach(a=>a.classList.toggle('meetingFocus',a.dataset.topic===to))
 }
 function bindClock(){$$('.execClock button').forEach((b,i)=>b.onclick=()=>meetingAt(i))}
 bindClock()
 meetingAt(1)
 tour('cockpit',3100,()=>meetingAt((meeting+1)%(activeBook?.tasks.length||meetings.length)),1950)
 const qty=$('#execQty'),impact=$('#execImpact')
 let report,beforeVisit,roll
 function dial(total){
  const progress=total/30000
  $('.execDial b').textContent=activeBook?OrderBook.money(Math.round(total*100)):yuan(total)
  const gap=total===30000?'刚好达标':(total<30000?'差 ':'超 ')+yuan(Math.abs(total-30000))
  $('.execDial span').textContent=(progress*100).toFixed(1)+'%　·　'+gap
  $('.execTrend').classList.toggle('deficit',total<0)
  const fraction=Math.max(0,Math.min(1,progress))
  $('#execArc').style.strokeDasharray=$('#execFill').style.strokeDasharray=100*fraction+' 101'
  $('#execPoint').setAttribute('cx',200-180*Math.cos(Math.PI*fraction))
  $('#execPoint').setAttribute('cy',202-180*Math.sin(Math.PI*fraction))
 }
 function earnings(){
  cancelAnimationFrame(roll)
  co.classList.remove('comparing')
  impact.hidden=true
  qty.max=s.qty-s.hold
  const n=+qty.value
  $('.execTrend label strong').textContent=n+' / '+qty.max+' 件可售'
  report={total:+(n*margin()).toFixed(2),values:[margin(),n*charge(),(s.qty-n)*(s.cost+s.extra/s.qty)]}
  dial(report.total)
  $('.execIndicators').innerHTML=['单件贡献','模拟成交额','未售货值¹'].map((k,i)=>'<span>'+k+'<b>'+yuan(report.values[i])+'</b></span>').join('')
 }
 // Compare only the two endpoints of this visit, never intermediate slider values.
 co.addEventListener('toolleave',()=>{beforeVisit=activeBook?null:report})
 co.addEventListener('toolreturn',e=>{
  const from=beforeVisit
  beforeVisit=null
  if(!from)return
  const delta=+(report.total-from.total).toFixed(2)
  impact.hidden=!delta
  if(delta){
   impact.textContent='本次试算 '+(delta>0?'+':'−')+yuan(Math.abs(delta))
   impact.classList.toggle('decrease',delta<0)
  }
  if(reduced.matches)return
  reveal(e.detail,'done')
  $$('.execIndicators b').forEach((el,i)=>{
   if(report.values[i]!==from.values[i])el.animate([
    {color:'var(--lime)',transform:'translateY(4px)'},{color:'var(--lime)',offset:.42},{}
   ],{delay:110+i*65,duration:950,easing:'ease-out'})
  })
  if(!delta)return
  co.classList.add('comparing')
  const start=performance.now()
  function count(now){
   const t=reduced.matches||!co.classList.contains('inShot')?1:Math.min(1,Math.max(0,(now-start)/970))
   dial(t===1?report.total:Math.round(from.total+delta*(1-(1-t)**3)))
   if(t<1)roll=requestAnimationFrame(count)
   else co.classList.remove('comparing')
  }
  count(start)
 })
 function cockpit(){
  if(chartKind==='orders')return ledgerOverview()
  earnings()
  const {gap,approved,summary,exception}=priceReview()
  const awaiting=!!exception||gap>=0&&!approved
  const items=[
   ['排程','schedule',s.day<=4?'原单可如期齐货':(s.strategy==='分批'?'分批交付，尾批':'原单延期 ')+(s.day-4)+' 天','计划 · D4',s.day<=4],
   ['质检','quality',Ops.run?.awaitingStock()?'未签收入库':s.hold?s.hold+' 件隔离待处理':'首单全部放行','品质 · 入库前',!s.hold],
   ['活动','profit',gap<0&&!exception?'到手价'+summary:summary,awaiting?'财务 · 价格复核':'运营 · 开售前',approved],
   ['追单','stock',s.shortages?s.shortages+' 个规格有缺货风险':'交期内库存充足','商品 · 本周',!s.shortages],
   ['售后','trace',s.fixed?'已复核整改效果':'批次 03 袖口偏紧','版房 · 下批前',s.fixed]
  ]
  // Unresolved issues first, preserving the delivery sequence within each group.
  items.sort((a,b)=>Number(a[4])-Number(b[4]))
  const pending=items.filter(item=>!item[4]).length
  const count=pending?'待处理 '+pending+' / '+items.length:'全部已处理'
  if($('#execCount').textContent!==count)$('#execCount').textContent=count
  const links=$('#execLinks')
  items.forEach(([n,id,v,d,pass],i)=>{
   // Keep the original element so that returning to a reordered task restores focus.
   let link=links.querySelector('[data-topic="'+id+'"]')
   if(!link){
    link=document.createElement('a')
    link.dataset.topic=id
    link.innerHTML='<small>'+n+'</small><strong></strong><span></span><b>↗</b>'
   }
   const review=id==='profit'&&awaiting
   link.href=review?(exception?'#sop':'#examples'):'#'+id
   if(review)link.dataset.demo=exception?'1':'10'
   else delete link.dataset.demo
   link.classList.toggle('settled',pass)
   link.querySelector('strong').textContent=v
   link.querySelector('span').textContent=d
   if(links.children[i]!==link)links.insertBefore(link,links.children[i]||null)
  })
  meetingAt(meeting)
 }
 qty.oninput=earnings
 $('.execTop button').onclick=()=>activeBook?OrderDesk.breakdown():popup('<h2>首单贡献试算</h2><p>可售上限取本批已放行数量。每件贡献为商家成交收入扣除货品、平台、推广、物流和预计售后成本，未扣固定费用及税费。</p><p>本批模拟售出件数 × 单件贡献，与示例目标 30,000 元比较。百分比按实际比值显示，仪表盘上限为 100%。</p><p>¹ 未售货值按首单剩余件数（含待检）和分摊外协费用后的成本估算。追单和售后待办取自上市后的独立批次。</p><a class="opAction" href="#profit" onclick="this.closest(\'dialog\').close()">核对单件贡献 ↗</a>')
 cockpit();watch(cockpit)

 // Follow the documents along the same measured links as the other workstations.
 const routeLayers='<svg class="qWires" aria-hidden="true"></svg><canvas aria-hidden="true"></canvas>'
 const toolNames={0:'核对样衣',1:'改价 SOP',2:'退换 SOP',6:'制作主图',10:'价格复核',13:'反馈分析',scene10:'研发交接',scene18:'客服旅程',scene26:'退款协作',planning:'首单企划',cost:'物料核价',profit:'单件试算',stock:'库存追单',quality:'生产质检',schedule:'生产排期',swim:'上新泳道',trace:'批次追溯',cockpit:'经营复盘'}
 const valueOf=source=>typeof source==='function'?source():source
 const pad=n=>String(n).padStart(2,'0')
 function routeFoot(id){
  return `<div class="ovFoot ${id}"><strong></strong><span></span><button class="opJump"></button></div>`
 }
 const liveNames={make:'车间报工',po:'原料采购',sales:'订单履约',ledger:'成交复盘',cases:'反馈复核',day:'成交日报'}
 const sales=()=>Ops.salesPulse?.()||{at:0,status:'未建单',records:[],summary:{available:s.qty-s.hold,locked:0,frozen:0,heldSizes:[]}}
 function wireReceipt(el,key){
  const jump=valueOf(key)
  delete el.dataset.demo
  delete el.dataset.receipt
  if(Object.hasOwn(liveNames,jump)||String(jump).startsWith('stage-'))el.dataset.receipt=jump
  else el.dataset.demo=jump
  return (liveNames[jump]||toolNames[jump]||'核对原单')+' ↗'
 }
 document.addEventListener('click',e=>{
  const el=e.target.closest('#systems [data-receipt],#handoffs [data-receipt]')
  if(!el)return
  e.preventDefault()
  const id=el.dataset.receipt
  if(id==='make')Ops.run.factory()
  else if(id==='po')SupplyDesk.show()
  else if(id==='ledger')OrderDesk.show('ledger')
  else if(id==='cases')ReviewDesk.queue()
  else if(id==='day'){CaseLab.useLedger(true);goDemo(8)}
  else OrderDesk.inspectStage(id.startsWith('stage-')?Number(id.slice(6)):undefined)
 })
 function explain(foot,i,count,title,note,to){
  foot.querySelector('strong').innerHTML=`<small>${pad(i+1)} / ${pad(count)}</small>${title}`
  foot.querySelector('span').textContent=valueOf(note)
  const jump=foot.querySelector('.opJump')
  jump.textContent=wireReceipt(jump,to)
 }
 function routeGraph(root,tabs,links,describe){
  const line=circuit(root,links)
  let index=0
  function show(next){
   index=next
   tabs.forEach((item,i)=>item.setAttribute('aria-pressed',i===index))
   describe(index)
  }
  const select=i=>{line.stop();show(i)}
  tabs.forEach((item,i)=>item.onclick=()=>select(i))
  function advance(){
   if(index===links.length)return false
   const next=index+1
   line.send(index,()=>show(next),1030)
   return true
  }
  return {select,advance,current:()=>index,refresh:()=>show(index)}
 }

 // The arrows identify objects exchanged between systems, not integrations in a live account.
 const systems=[
  ['PLM','产品研发','样衣 V3','工艺单','用确认版规格生成 YW-01 物料清单。','scene10'],
  ['ERP','采购与成本',()=>s.materialHold?'物料待交接':yuan(s.cost)+' / 件','物料需求',()=>s.qty+' 件首单，基础成本 '+yuan(s.qty*s.cost)+'，核对余下 180 件备料。','po',()=>s.materialHold],
  ['APS','排程计划',()=>(s.materialHold?'试排 D':'交期 D')+s.day,'生产工单',()=>s.materialHold?'待原材料齐套发料，暂不能确认排期。':s.rush+' 件插单，原单 D'+s.day+' 齐货。','schedule',()=>s.materialHold||s.day>4],
  ['MES','生产执行',()=>Ops.run?.started()?Ops.run.productionStatus():'01 批 · 工序报工','报工批次','按工单记录裁剪、车缝和整烫产量，随批送检。',()=>Ops.run?.started()?'make':'quality'],
  ['QMS','品质管理',()=>Ops.run?.awaitingStock()?'待生产交接':s.hold?s.hold+' 件隔离':'全部合格','放行凭证',()=>Ops.run?.awaitingStock()?'先复核车间报工、终检和分码入库记录。':s.hold?'隔离 '+s.hold+' 件，待返修复检。':'首单已全部放行。','quality',()=>s.hold],
  ['WMS','仓储管理',()=>sales().summary.heldSizes.length?'部分暂停':sales().summary.available+' 件可售','可售库存',()=>{
   const {available,locked,heldSizes,frozen}=sales().summary
   return '首批可售 '+available+' 件，锁库 '+locked+' 件。'+(heldSizes.length?heldSizes.join(' / ')+' 码盘点中，另暂停 '+frozen+' 件。':'核对分码和退件处置。')
  },'ledger',()=>sales().summary.heldSizes.length],
  ['OMS','订单履约',()=>sales().status,'订单行',()=>sales().ref?sales().ref+' · '+sales().status+'，查看原单与下一岗。':'按已核准的练习店价格或本轮上架价锁库。','sales',()=>sales().exception],
  ['CRM','客户服务',()=>Ops.feedbackPulse?.count?'待复核 '+Ops.feedbackPulse.active+' 单':s.fixed?'05 批已回访':'03 批袖口偏紧','售后单',
   ()=>Ops.feedbackPulse?.count?'共 '+Ops.feedbackPulse.count+' 张复核记录，按原始来源核对纠正和回访。':s.fixed?'05 批回访完成，保留同口径反馈数据。':'6 条小码袖口偏紧反馈集中在 03 批。',
   ()=>Ops.feedbackPulse?.count?'cases':'trace',()=>Ops.feedbackPulse?.count?Ops.feedbackPulse.active:!s.fixed],
  ['BI','经营分析',()=>sales().summary.done?'已结 '+sales().summary.done+' 单':yuan(margin())+' / 件','',
   ()=>sales().summary.done?'已结净收入 '+OrderBook.money(sales().summary.net)+'，贡献 '+OrderBook.money(sales().summary.contribution)+'。':'汇总销售、库存、质量与单件贡献，复核经营目标。',
   ()=>sales().summary.done?'day':'cockpit',()=>sales().summary.done?sales().summary.contribution<0:margin()<0]
 ]
 mount('systems','业务系统','一个款号，串起九套系统。',`
  <div class="sysGraph">${routeLayers}
   ${systems.map(([code,name,,payload],i)=>{
    const row=2*Math.floor(i/3)+1,col=(row===3?2-i%3:i%3)*2+1
    const dy=i%3===2?1:0,dx=dy?0:row===3?-1:1
    return `<button style="grid-area:${row}/${col}"><b>${code}</b><span>${name}<small></small></span></button>`+
     (payload?`<div class="sysPayload ${dy?'vertical':''}" style="grid-area:${row+dy}/${col+dx}"><span>${payload}</span></div>`:'')
   }).join('')}
  </div>${routeFoot('sysEnd')}`)
 const sysNodes=$$('.sysGraph button'),packets=$$('.sysPayload'),sysFoot=$('.sysEnd')
 const ports=[['r','l'],['r','l'],['b','t'],['l','r'],['l','r'],['b','t'],['r','l'],['r','l']]
 const sysRoute=routeGraph($('.sysGraph'),sysNodes,ports.map(([a,b],i)=>[sysNodes[i],sysNodes[i+1],a,b]),i=>{
  const [code,label,,,note,to]=systems[i]
  sysNodes.forEach((el,n)=>{
   el.querySelector('small').textContent=valueOf(systems[n][2])
   el.classList.toggle('exception',!!valueOf(systems[n][6]))
  })
  packets.forEach((el,n)=>el.classList.toggle('bright',n===i))
  explain(sysFoot,i,systems.length,code+'　'+label,note,to)
 })
 sysRoute.select(0)
 tour('systems',3300,()=>{if(!sysRoute.advance())sysRoute.select(0)},500)

 // A handover pairs the responsible team with the evidence the next team needs.
 const acts=[
  ['研发首单',()=>s.qty+' 件',null,[
   [0,'立项目标','单款预算','planning','对照往季贡献，给研发与首批采购划定预算。','cockpit'],
   [1,'首单深度','尺码配比','planning',()=> '首单 '+s.qty+' 件，S 至 XL 分配 '+ratios[s.mix].join(' / ')+'。','planning'],
   [2,'确认样衣','样款档案',0,'立领、云纹刺绣、盘扣位置和尺寸均以 V3 封样为准。',0],
   [3,'核定单耗','物料清单','cost','采购核实含裁损单耗与到料承诺，再交财务核价。','cost'],
   [10,'成本复核','贡献试算','profit',()=> '核价 '+yuan(s.cost)+' / 件，另核外协费用 '+yuan(s.extra)+'。','cost'],
   [1,'提交首单','选款依据','scene10','核对首发波段、目标客群与配码，提交首单建议。','planning'],
   [0,'批准采购','交期测算','schedule','预算、齐套日期和数量通过评审后，采购锁料。','schedule']]],
  ['生产交付',()=>Ops.run?.awaitingStock()?Ops.run.productionStatus():s.hold?s.hold+' 件隔离':'全部放行',()=>s.hold,[
   [3,'面辅料齐套','缺料检查','po','核对首批布料、盘扣和里布的用量、到货及退供。','po',()=>s.materialHold],
   [4,'交期承诺','产能校验','schedule',()=>s.rush+' 件插单，原单 D'+s.day+' 齐货。'+(s.day>4?'超出 D4 承诺，需重排。':'符合 D4 承诺。'),'schedule',()=>s.day>4],
   [5,'裁片编号','产线分配','schedule','按尺码发放裁片包，保留布料和生产批次。','quality'],
   [6,'首件签样','封样记录',0,'对照 V3 封样检查首件，偏差退回车间调整。','quality'],
   [5,'成衣报工','巡检记录','quality','车间按件报工，盘扣偏位件需标记并留存返修记录。','quality'],
   [6,'品质放行','隔离登记','quality',()=>Ops.run?.awaitingStock()?'先在工单上核对首件、报工和成衣终检。':s.hold?'隔离 '+s.hold+' 件，交缝制组返修，复检通过再放行。':'复检完成，本批全部放行。','quality',()=>s.hold],
   [7,'成品入库','合格凭证','quality',()=>Ops.run?.awaitingStock()?'请按裁片包号和尺码办理签收入库。':s.qty-s.hold+' 件取得放行凭证，仓库按批次入库。','quality']]],
  ['渠道盈利',()=>priceReview().status,()=>!!priceReview().exception||charge()<s.floor,[
   [8,'主图交付','样衣核对',0,'主图细节与封样一致后，交运营核定活动素材。',6],
   [9,'叠加优惠','改价记录',1,()=> '标价 '+yuan(s.price)+'，优惠 '+yuan(s.discount)+'，到手价 '+yuan(charge())+'。','profit'],
   [10,'底价复核','价格试算',10,()=>priceReview().summary+(charge()<s.floor?'，退回渠道运营调整。':'。'),10,()=>charge()<s.floor],
   [9,'活动报批','优惠修订',1,()=>priceReview().exception?'当前'+priceReview().exception+'，先核对原单。':batch.discountOK?'负责人已完成模拟审批。':charge()<s.floor?'调整优惠后重新送审，审批前不发布。':'核对当前价格并送交负责人审批。','swim',()=>!priceReview().approved],
   [7,'可售同步','放行记录','quality',()=> '首批可售 '+sales().summary.available+' 件，另有 '+sales().summary.locked+' 件锁库。','ledger'],
   [10,'单件贡献','物流费用','profit',()=> '扣除推广费 '+yuan(s.ad)+' 等变动成本后贡献 '+yuan(margin())+'，未扣固定费用和税费。','profit',()=>margin()<0],
   [0,'投放决策','贡献目标','cockpit',()=>charge()<s.floor?'先调整优惠，再按贡献与可售库存确定投放预算。':'对照目标贡献和缺码风险，决定投放与追单规模。','cockpit']]],
  ['反馈改进',()=>s.fixed?'已回访':'03 批异常',()=>!s.fixed,[
   [11,'受理反馈','顾客原文',13,'收集 S 码袖口偏紧反馈，核查所购尺码。','scene18'],
   [7,'定位批次','原单记录','scene26','按订单行匹配出库记录，8 条反馈中 6 条来自 03 批。','trace'],
   [6,'抽样复测','规格公差','trace','03 批抽查 5 件，4 件偏窄，提交版房复核。','trace',()=>!s.fixed],
   [2,'工艺复核','二线记录','trace','对照 V3 工艺，二线误用旧版缝份，交车间纠正。','trace'],
   [6,'整改复检','工艺更新','quality',()=>s.fixed?'新首件已复测，05 批已跟踪。':'品质组复测新首件，保留跟踪批次。','trace'],
   [11,'回访验证','样本范围','trace','比较相同尺码、相同签收天数的偏紧反馈比例。','trace'],
   [1,'调整追单','放行条件','quality',()=> '建议追单 '+s.reorder+' 件。下单前核实工艺版本、复检结果与物料。','stock']]]
 ]
 const orderStages=[
  [9,'收款锁库','收款记录','选择本轮已上架价或独立练习店价格，按尺码核对可售。'],
  [7,'拣货复核','拣货记录','按货位核对尺码与件数，处理发货或撤单。'],
  [7,'运单跟踪','物流回执','发货后扣除实存，拦截时查询承运商回执。'],
  [11,'签收确认','签收记录','根据签收结果选择是否申请售后。'],
  [11,'退换处理','售后记录','验收退件、换码或按原单回查实退。'],
  [10,'账单核对','账单差额','核对账单净额，确认原单退款与履约费用。'],
  [0,'成交结案','结案凭证','结算后核查贡献，隔离件单独分拣并复检。']
 ]
 acts.push(['订单履约',()=>sales().status,()=>sales().exception,
  orderStages.map(([who,title,label,hint],i)=>[who,title,label,'stage-'+i,()=>{
   const {ref,records,at}=sales(),event=records[i]
   if(!ref)return hint
   return ref+' · '+(event?event[1]+'，'+event[2]:at>i?'本单跳过这一步。':hint)
  },'sales',()=>sales().at===i&&sales().exception])
 ])
 const hand=mount('handoffs','跨部门协作','谁负责，凭什么放行？',`
  <div class="handoffTabs">${acts.map(([name],i)=>`<button data-tour-start><small>${pad(i+1)}</small><b>${name}</b><span></span></button>`).join('')}</div>
  <div class="handoffGrid">${routeLayers}
   ${acts[0][3].map((_,i)=>`<div class="hopCell">
     <button><i></i><b></b><span><small>${pad(i+1)}</small><strong></strong></span><u class="hopIn"></u><u class="hopOut"></u></button>
     <a class="hopSide"></a>
   </div>`).join('')}
  </div>${routeFoot('hopEnd')}`)
 const roles=$$('.hopCell button'),evidence=$$('.hopSide'),actTabs=$$('.handoffTabs button'),hopFoot=$('.hopEnd')
 const links=roles.slice(1).map((node,i)=>[roles[i].querySelector('.hopOut'),node.querySelector('.hopIn'),'r','l'])
 let act=0
 const trip=routeGraph($('.handoffGrid'),roles,links,i=>{
  const jobs=acts[act][3]
  const [person,title,,,note,to]=jobs[i]
  actTabs.forEach((button,n)=>{
   button.querySelector('span').textContent=acts[n][1]()
   button.classList.toggle('exception',!!acts[n][2]?.())
  })
  const pulse=act===4?sales():null
  roles.forEach((el,n)=>{
   el.classList.toggle('exception',!!jobs[n][6]?.())
   el.classList.toggle('receiptNow',pulse?.at===n)
   if(pulse?.at===n)el.setAttribute('aria-current','step')
   else el.removeAttribute('aria-current')
   el.classList.toggle('receiptDone',!!pulse?.records[n]&&n<pulse.at)
   if(pulse){
    if(n===6){
     el.querySelector('strong').textContent=pulse.stopped?'订单撤销':'成交结案'
     const who=order[pulse.stopped?9:0]
     el.querySelector('b').textContent=who[0]
     el.querySelector('i').innerHTML=svgIcon(who[2])
    }
    const label=pulse.stopped&&n===6?'撤单凭证':jobs[n][2]
    evidence[n].textContent=(pulse.records[n]?label:pulse.at===n?'继续办理':n<pulse.at?'已跳过':'办理条件')+' ↗'
   }
  })
  const heading=pulse?.stopped&&i===6?'渠道运营　订单撤销':order[person][0]+'　'+title
  explain(hopFoot,i,jobs.length,heading,note,to)
 })
 function openAct(i){
  act=i
  mark('.handoffTabs',i)
  acts[i][3].forEach(([person,title,label,demo],n)=>{
   const node=roles[n],[name,,glyph]=order[person]
   node.querySelector('i').innerHTML=svgIcon(glyph)
   node.querySelector('b').textContent=name
   node.querySelector('strong').textContent=title
   wireReceipt(evidence[n],demo)
   evidence[n].href='#'+(evidence[n].dataset.receipt?'handoffs':({0:'sop',1:'sop',6:'bench',10:'examples',13:'examples'}[demo]||demo))
   evidence[n].textContent=label+' ↗'
  })
  trip.select(0)
 }
 actTabs.forEach((button,i)=>button.onclick=()=>{
  openAct(i)
  hand.dispatchEvent(new Event('starttour'))
 })
 openAct(0)
 function refreshRoutes(){sysRoute.refresh();trip.refresh()}
 Ops.followOrder=()=>{
  openAct(4)
  trip.select(sales().at)
 }
 for(const name of ['orderview','reviewchange'])document.addEventListener(name,refreshRoutes)
 watch(refreshRoutes)
 document.addEventListener('batchchange',()=>{
  refreshRoutes()
  showRole(position)
  cockpit()
 })
 tour('handoffs',3250,()=>{
  if(act===4){
   // A recorded transaction may have no return, or have stopped before dispatch.
   const {ref,at,records}=sales(),i=trip.current()
   if(ref&&i>=at){openAct(0);return}
   if(ref&&i+1<at&&!records[i+1]){
    const next=records.findIndex((row,n)=>row&&n>i)
    trip.select(next<0?at:next)
    return
   }
  }
  if(!trip.advance())openAct((act+1)%acts.length)
 },500)
})()
