;(()=>{
const wires='<svg class="qWires" aria-hidden="true"></svg><canvas aria-hidden="true"></canvas>'
const icons=[
 'M4 4l16 15M4 20L20 5M6 6a2.5 2.5 0 1 1-5 0 2.5 2.5 0 1 1 5 0M6 18a2.5 2.5 0 1 1-5 0 2.5 2.5 0 1 1 5 0',
 'M8 3L2 7l2 5 3-1v10h10V11l3 1 2-5-6-4a4 4 0 0 1-8 0ZM12 8v11',
 'M3 10V5h15a3 3 0 0 1 3 3v11H2v-3h15v-6H3m3 1v3m9-9V2m-3 0h6M9 11h4',
 'M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0m-2 5 7 7M7 10l2 2 4-4',
 'M12 2L2 7v10l10 5 10-5V7L12 2M2 7l10 5 10-5m-10 5v10M7 4.5l10 5V13',
 'M4 10a8 8 0 1 1 2 8M4 5v5h5M16 7l1 1-6 7-3 1 1-3z',
 'M20 5V2H4v20h16V11M9 3v4h6V3M8 13l3 3 10-10']
const operations=[
 ['裁片编号','裁床','按面料缸号分包，绑定裁片号、颜色和尺码。'],
 ['首件确认','工艺组','按封样 V3 核对领高、盘扣位置与云纹方向，再开线。'],
 ['缝制巡检','车间','巡查袖口缝份、门襟对位与针距，关联机台和工序记录。'],
 ['成衣终检','品质组','逐件检查外观与关键尺寸，4 件盘扣偏位，分开标记。'],
 ['合格入库','仓库','只接收放行数量，按裁片包号保留生产批次。'],
 ['盘扣返修','缝制组','拆除偏位盘扣，按封样重新定位，逐件记录修正结果。'],
 ['逐件复检','品质组','复核 4 件扣位和拆线痕迹，复检合格后补录入库单。']]
const qty=Ops.s.qty
const lot=Ops.mount('quality','生产质检','这批货，能放行多少件？',`
 <div class="qSummary">
  <span>批次 01　/　首检合格率</span>
  <strong>${((qty-4)/qty*100).toFixed(1)}<small>%</small></strong>
  <div><span class="qGood"></span><span class="qHold"></span></div>
 </div>
 <div class="qTrack">${wires}
  ${operations.map(([name],i)=>`<button class="qStop" style="--x:${[7,28.5,50,71.5,93,65,91][i]}%" data-stage="${i}">
    <i><svg viewBox="0 0 24 24" aria-hidden="true"><path d="${icons[i]}"/></svg></i>
    <b>${name}</b></button>`).join('')}
  <div class="qPlan"><a class="opJump" href="#schedule">← 生产排期</a><span></span></div>
 </div>
 <div class="qFoot">
  <div class="qPart" aria-hidden="true"></div>
  <div class="qNote"><b></b><p></p></div>
  <div class="qConfirm"><span></span><button class="opAction"></button><a href="#swim" class="opAction" hidden>交给上新团队 →</a></div>
 </div>`)
const $=s=>lot.querySelector(s)
lot.insertAdjacentHTML('afterbegin','<div class="qPhoto" aria-hidden="true"><i></i></div>')
const stations=Array.from(lot.querySelectorAll('.qStop'))
const pin=i=>stations[i].querySelector('i')
const legs=[[0,1],[1,2],[2,3],[3,4],[3,5,'b','t','repair'],[5,6,'r','l','repair'],[6,4,'t','b','repair']]
const line=circuit($('.qTrack'),legs.map(([i,j,a='r',b='l',k])=>[pin(i),pin(j),a,b,k]))
let focus=0,pass=0,stage=0
function select(i){
 const previous=focus
 focus=i
 const [label,owner,note]=operations[i]
 const incoming=legs.findIndex(([a,b])=>a===previous&&b===i)
 $('.qTrack').querySelectorAll('.qWires path').forEach((path,n)=>path.classList.toggle('qArrived',incoming===n))
 stations.forEach((b,k)=>b.setAttribute('aria-pressed',k===i))
 $('.qNote b').textContent=owner+'　/　'+label
 $('.qNote p').textContent=note
}
function updateQuality(s){
 $('.qPlan span').textContent='预计 D'+s.day+' 完工 · '+qty+' 件'+(s.external?'（含外协 '+s.external+' 件）':'')
 $('.qGood').textContent='已放行 '+(qty-s.hold)+' 件'
 $('.qHold').textContent=s.hold?'隔离 '+s.hold+' 件':'已全部放行'
 $('.qConfirm span').textContent=['4 件待返修','4 件待复检','4 件复检合格','入库 '+qty+' 件'][stage]
 $('.qConfirm button').textContent=['模拟返修 →','查看复检 →','确认放行 →','重新演练 ↻'][stage]
 $('.qConfirm a').hidden=stage!==3
 $('.qConfirm button').className=stage===3?'opJump':'opAction'
 lot.classList.toggle('qReleased',stage===3)
}
stations.forEach((b,i)=>b.onclick=()=>{line.stop();select(i)})
$('.qConfirm button').onclick=()=>{
 line.stop()
 stage=(stage+1)%4
 Ops.update({hold:stage===3?0:4})
 updateQuality(Ops.s)
 if(!stage){select(3);return}
 const route=stage+3
 select(legs[route][0])
 line.send(route,()=>select(legs[route][1]),580)
}
Ops.update({hold:4})
Ops.watch(updateQuality)
updateQuality(Ops.s);select(0)
Ops.tour('quality',2100,()=>{
 // Alternate the accepted and rework paths; the tour never releases stock.
 if(focus===4){select(0);return 1450}
 const next=focus===3?(pass++%2?4:5):focus===6?4:focus+1
 const k=legs.findIndex(([a,b])=>a===focus&&b===next)
 line.send(k,()=>select(next),930)
 return next===3||next===4?2400:1790
},320)

// Separate replenishment lots. Compare the same size and the same return window.
const lots=[
 ['02',1,40,13,'一线','抽查 5 件，袖口平量均在公差内。先核对个案与试穿说明。'],
 ['03',6,40,12.2,'二线','抽查 5 件，4 件偏窄。核对工序记录，二线误用旧版缝份。'],
 ['04',1,40,13.1,'三线','抽查 5 件均合格。保留原版型，继续监测同尺码反馈。']]
const totalFeedback=lots.reduce((n,l)=>n+l[1],0)
const trace=Ops.mount('trace','售后追溯','袖口偏紧，该改版吗？',`
 <div class="tScope"><span>S 码　·　签收后 14 天　·　追单批次</span><a class="opJump" href="#quality">生产质检 ↑</a></div>
 <div class="tMap">${wires}
  <div class="tSeries">
   <div class="tHead">反馈 / 签收件数　·　0–20%</div>
   ${lots.map(([id,n,d])=>`<button data-lot="${id}"><b>批次 ${id}</b><span>${n} / ${d}</span><strong>${n/d*100}%</strong><i style="--ratio:${n/d*500}%"></i></button>`).join('')}
  </div>
  <div class="tHub">
   <svg viewBox="0 0 200 200" aria-hidden="true">
    <circle cx="100" cy="100" r="97" stroke-dasharray="1 4.079"/>
    <circle cx="100" cy="100" r="88" stroke-width="6"/>
    <circle class="tRate" cx="100" cy="100" r="88" pathLength="100" transform="rotate(-90 100 100)" stroke-width="6"/>
    <circle class="tMarker" cx="100" cy="12" r="3.6"/>
    <circle cx="100" cy="100" r="75" stroke-dasharray=".8 2.34" stroke-width="3"/>
   </svg>
   <span></span><strong></strong><small></small>
  </div>
  <div class="tSeries tRuler">
   <div class="tHead">袖口平量均值 · 标准 13 ± 0.3 cm</div>
   ${lots.map(([id,,,size,line])=>`<button data-lot="${id}" aria-label="批次 ${id} · ${line} · ${size} 厘米">
     <b>${line}</b><span>${size<12.7?'偏窄':'合格'}</span><strong>${size.toFixed(1)} cm</strong>
     <i style="--mark:${(size-12)*50}%"></i></button>`).join('')}
  </div>
 </div>
 <div class="qFoot"><div class="qNote"><b></b><p></p></div>
  <div class="tResult"></div>
  <div class="qConfirm"><button class="opAction"></button><a class="opJump" href="#cockpit">经营复盘 →</a></div>
 </div>`)
const T=s=>trace.querySelector(s)
const rows=Array.from(trace.querySelectorAll('[data-lot]')),hub=T('.tHub')
const links=circuit(T('.tMap'),rows.map((b,i)=>i<3?[b,hub,'r','l']:[hub,b,'r','l']))
let lotIndex=1,action=0
const stopTrace=()=>{
 links.stop()
 rows.forEach(row=>row.getAnimations().forEach(animation=>animation.cancel()))
}
function focusLot(i){
 lotIndex=i
 rows.forEach((b,n)=>b.setAttribute('aria-pressed',n%3===i))
 const [id,n,,,line,note]=lots[i]
 const share=n/totalFeedback*100
 hub.style.setProperty('--share',share/100+'turn')
 T('.tRate').style.strokeDasharray=share+' 100'
 T('.tHub span').textContent='批次 '+id+' 反馈占比'
 T('.tHub strong').textContent=share+'%'
 T('.tHub small').textContent=n+' / '+totalFeedback+' 条'
 const level=i===1?action:0
 T('.qNote b').textContent=['批次 '+id+' · '+line+'复测','二线整改 · 复核工艺单','05 批回访 · 同口径'][level]
 T('.qNote p').textContent=[note,'切换至 V3 缝份，复核在库品和新首件。下一批按相同窗口复查。','05 批 40 件中 1 件反馈偏紧。样本有限，继续观察后续批次。'][level]
 T('.tResult').innerHTML=['','<span>样衣复测</span><b>13.0 cm</b>','<span>03 批 → 05 批</span><b>15% → 2.5%</b>'][level]
 T('.qConfirm button').textContent=i===1?['模拟整改 →','查看回访 →','重新演练 ↻'][level]:'追溯异常批次 03 →'
}
rows.forEach((b,i)=>b.onclick=()=>{
 stopTrace()
 focusLot(i%3)
 if(matchMedia('(min-width:801px)').matches)links.send(i%3,()=>links.send(i%3+3,()=>{},580),580)
})
T('.qConfirm button').onclick=()=>{
 stopTrace()
 if(lotIndex===1){action=(action+1)%3;Ops.update({fixed:action===2})}
 focusLot(1)
}
focusLot(1)
Ops.tour('trace',3100,()=>{
 const next=(lotIndex+1)%lots.length
 if(reduced.matches||matchMedia('(max-width:800px)').matches){focusLot(next);return}
 rows[next].animate([{color:'var(--lime)'},{color:'var(--lime)'},{}],{duration:1250,easing:'ease-in'})
 rows[lotIndex].animate([{color:'var(--lime)'},{color:'#bdcfe1'}],{duration:780})
 links.send(next,()=>{
  focusLot(next)
  rows[next+3].animate([{color:'#bdcfe1'},{color:'#bdcfe1',offset:.64},{color:'var(--lime)'}],{duration:1010})
  links.send(next+3,()=>{},780)
 },780)
},940)
})()
