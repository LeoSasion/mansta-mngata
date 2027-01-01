;(()=>{
// YW-01 · 样衣用料与加工核价。面料定额含裁损，外协差价单独计入批次。
const bom=[
  ['提花面料','米',2.5,28,18,46,2,755,254,'fabric'],
  ['手工盘扣','副',3,4,1,9,1,902,330,'knots'],
  ['同色里布','米',1.5,10,4,22,2,729,368,'lining'],
  ['云纹刺绣','件',1,18,9,36,1,1019,599,'embroidery'],
  ['裁剪与车缝','件',1,30,15,55,1,901,748,'seam']
].map(([name,unit,amount,rate,min,max,step,x,y,detail])=>({name,unit,amount,rate,min,max,step,x,y,detail,base:rate}))
// Both lots use the same pricing sheet, while their stock movements stay separate.
Ops.materials=()=>bom.map(({name,unit,amount,rate})=>({name,unit,amount,rate}))
const money=n=>'¥'+n.toLocaleString('zh-CN',{maximumFractionDigits:2})
const cost=Ops.mount('cost','物料核价','一件云纹外套，成本多少？',`
  <div class="millBill">
   <div class="millFigure" aria-hidden="true"></div>
   <svg class="millTraces" aria-hidden="true"></svg>
   <div class="millParts" role="group" aria-label="选择用料或工序">${bom.map((item,i)=>`
    <button aria-pressed="false"><span>0${i+1}</span><b>${item.name}</b><em></em><i></i></button>`).join('')}
   </div>
   <div class="millQuote">
    <div class="millPrice"><span>单件基础成本</span><strong></strong></div>
    <div class="millMix" aria-hidden="true">${bom.map(()=>'<i></i>').join('')}</div>
    <div class="millChoice">
      <div><b></b><span></span></div>
      <div class="millFormula"></div>
      <div class="millRate"><button aria-label="调低单价">−</button><input type="range"><button aria-label="调高单价">＋</button></div>
      <button class="millRestore">还原全部单价 ↺</button>
    </div>
    <div class="millTotal"><span>首单 · 240 件</span><strong></strong></div>
    <div class="millHops"><button class="opJump" data-supply>采购核料 ↗</button><a class="opJump" href="#profit">单件利润 ↗</a></div>
   </div>
  </div>`)
const q=sel=>cost.querySelector(sel)
const selector=q('.millRate input'),parts=Array.from(cost.querySelectorAll('.millParts button'))
const lines=q('.millTraces'),layers=cost.querySelectorAll('.millMix i')
const lightMaterial=coatLight(q('.millFigure'))
let material=0
function quote(){
 const total=bom.reduce((s,item)=>s+item.rate*item.amount,0)
 const current=bom[material]
 lightMaterial(current.detail)
 selector.setAttribute('aria-label',current.name+'每'+current.unit+'单价（元）')
 for(const key of ['min','max','step'])selector[key]=current[key]
 selector.value=current.rate
 const fraction=(current.rate-current.min)/(current.max-current.min)
 selector.style.setProperty('--fill',fraction*100+'%')
 const fixed=!!Ops.run?.locked()
 selector.disabled=fixed
 q('.millRate button').disabled=fixed||!fraction
 q('.millRate button:last-child').disabled=fixed||fraction===1
 q('.millRestore').disabled=fixed||bom.every(d=>d.rate===d.base)
 const itemTotal=current.amount*current.rate
 q('.millChoice b').textContent=current.name
 q('.millChoice span').textContent='占比 '+(itemTotal*100/total).toFixed(1)+'%'
 q('.millFormula').textContent=current.amount+' '+current.unit+' × '+money(current.rate)+'/'+current.unit+' = '+money(itemTotal)
 q('.millPrice strong').textContent=money(total)
 q('.millTotal strong').textContent=money(total*Ops.s.qty)
 parts.forEach((el,i)=>{
   const portion=bom[i].amount*bom[i].rate
   const selected=i===material
   el.style.setProperty('--portion',portion/total)
   el.setAttribute('aria-pressed',selected)
   el.querySelector('em').textContent=money(portion)
   layers[i].style.flexGrow=portion/total
   layers[i].classList.toggle('lit',selected)
   lines.children[i]?.classList.toggle('lit',selected)
 })
 return total
}
Ops.loadRates=rates=>{
 bom.forEach((item,i)=>item.rate=rates[i])
 Ops.update({cost:quote()})
}
function costChange(value){
 bom[material].rate=value
 Ops.update({cost:quote()})
}
selector.oninput=()=>costChange(selector.valueAsNumber)
q('.millRate button').onclick=()=>{selector.stepDown();selector.oninput()}
q('.millRate button:last-child').onclick=()=>{selector.stepUp();selector.oninput()}
q('.millRestore').onclick=()=>{
 bom.forEach(item=>item.rate=item.base)
 Ops.update({cost:quote()})
}
parts.forEach((b,i)=>b.onclick=()=>{material=i;quote()})
function trace(){
 if(!cost.classList.contains('inShot'))return
 const origin=lines.getBoundingClientRect(),picture=q('.millFigure').getBoundingClientRect()
 if(!picture.width)return
 const ends=[]
 lines.innerHTML=bom.map((d,i)=>{
  const x=picture.left-origin.left+d.x*picture.width/1672
  const y=picture.top-origin.top+d.y*picture.height/941
  const anchor=parts[i].querySelector('i').getBoundingClientRect()
  const x1=anchor.left-origin.left+anchor.width/2,y1=anchor.top-origin.top+anchor.height/2
  const reach=Math.min(Math.abs(x-x1)*.55,Math.abs(y-y1)+14)
  const elbow=x-Math.sign(x-x1)*reach
  ends.push([{x,y},{x:x1,y:y1}])
  return `<g class="${i===material?'lit':''}"><path d="M${x} ${y} L${elbow} ${y1} H${x1}"/>
    <circle cx="${x}" cy="${y}" r="8"/><circle cx="${x}" cy="${y}" r="4"/></g>`
 }).join('')
 if(!reduced.matches)Array.from(lines.children).forEach((g,i)=>addBeam(g.firstElementChild,'millFibre'+i,1.7+i*.09,.41*i,...ends[i]))
}
watchDiagram(cost,[q('.millParts'),q('.millBill'),q('.millFigure')],trace,()=>lines.replaceChildren())
animateRoute(lines)
reduced.addEventListener('change',trace)
quote()
Ops.tour('cost',2700,()=>{material=(material+1)%bom.length;quote()},1550)

// Compare the baseline and the proposal at daily resolution. Both orders use the
// same fabric, line and process. Extra capacity is reserved for the original lot.
const choices=['顺延','分批','外协']
const schedule=Ops.mount('schedule','生产排程','插一笔急单，哪批货会晚？',`
 <div class="millPlan">
  <div class="millInputs">
   <div><strong>首单 240 件</strong><span>已备 60 件</span><span>主线日产 60 件</span><button class="opJump" data-supply>核对齐套 ↗</button></div>
   <div>同款急单 <div class="millRush" role="group" aria-label="插入同款急单">
      ${[0,60,120].map(n=>`<button>${n?n+' 件':'无'}</button>`).join('')}
   </div></div>
  </div>
  <div class="millGantt">
   <div class="millTrack">
    <div class="millScan"></div>
    <div class="millDeadline" aria-hidden="true"></div>
    <div class="millDays" role="group" aria-label="选择生产日">${[1,2,3,4,5].map(d=>`<button>D${d}${d===4?'<span>首单交期</span>':d===2?'<span>急单交期</span>':''}</button>`).join('')}</div>
    <div class="millLane millOriginal"><b>原排期</b><div class="millBar" style="--start:0;--len:3">首单 · 180 件</div></div>
    <div class="millLane millUrgent"><b>插入急单</b><div class="millBar"></div></div>
    <div class="millLane millMain"><b>首单主线</b><div class="millBar"></div></div>
    <div class="millLane millOut"><b>协作工厂</b><div class="millBar"></div><small></small></div>
    <div class="millLane millStock"><b>首单累计</b><svg preserveAspectRatio="none" viewBox="0 0 500 100" aria-hidden="true">
      <defs><linearGradient id="millSlope" x1="0" y1="0" x2="0" y2="1">
        <stop stop-color="#9adfff" stop-opacity=".3"/><stop offset="1" stop-color="#9adfff" stop-opacity="0"/>
      </linearGradient><linearGradient gradientUnits="userSpaceOnUse" id="millRay">
       <stop stop-color="#f6ff00" stop-opacity="0"/><stop offset=".35" stop-color="#f6ff00" stop-opacity=".18"/>
       <stop offset=".86" stop-color="#f6ff00"/><stop offset=".96" stop-color="#fff"/><stop offset="1" stop-color="#fff" stop-opacity="0"/>
      </linearGradient></defs><path fill="url(#millSlope)"/><path class="millCurve" fill="none" stroke="#a3dfff" stroke-width="1.25" vector-effect="non-scaling-stroke"/>
      <path class="millArc" fill="none" stroke="url(#millRay)" stroke-width="1.25" vector-effect="non-scaling-stroke"/></svg>
      ${[0,1,2,3,4].map(d=>`<button style="left:${10+20*d}%"></button>`).join('')}
    </div>
   </div>
  </div>
  <div class="millRead"><div></div><span></span></div>
  <div class="millDecision">
   <div class="millFix" role="group" aria-label="选择交付方案">${['整批顺延','分批交货','外协补位'].map((s,i)=>`<button><b>${s}</b><span>${['调整交期','先交现货','加收 ¥8/件'][i]}</span></button>`).join('')}</div>
   <div class="millOutcome"><strong></strong><span></span></div>
   <button class="opAction">确认排期 →</button>
  </div>
 </div>`)
const get=sel=>schedule.querySelector(sel),all=sel=>Array.from(schedule.querySelectorAll(sel))
let focus=0,model=null
const baseline=180,ready=60,cap=60
function propose(rush,strategy){
 const overflow=Math.max(0,baseline+rush-4*cap)
 if(!overflow)strategy='顺延'
 const external=strategy==='外协'?overflow:0
 const day=Math.ceil((baseline+rush-external)/cap)
 return {rush,strategy,day,cap,external,extra:8*external}
}
Ops.propose=propose
function apply(rush,strategy){
 const proposal=propose(rush,strategy)
 if(Ops.run?.dispatched())return
 if(Ops.s.rush!==rush || model.strategy!==proposal.strategy){
   Ops.update(proposal)
 }
}
function selectDay(d){
 focus=d
 get('.millScan').style.setProperty('--day',d)
 all('.millLane:not(.millOriginal) .millBar').forEach(bar=>{
   const offset=d-Number(bar.style.getPropertyValue('--start'))
   bar.classList.toggle('inDay',offset>=0&&offset<Number(bar.style.getPropertyValue('--len')))
 })
 all('.millDays button,.millStock button').forEach((b,i)=>b.setAttribute('aria-pressed',i%5===d))
 const {rush,external,day}=model
 const current=(d+1)*cap<=rush?'急单 60 件':(d+1)<=day?'首单 60 件':'空余 60 件'
 const out=external&&d===3?'　外协 '+external+' 件':''
 const total=model.amounts[d]
 get('.millRead div').innerHTML='<b>D'+(d+1)+'</b>　主线 · '+current+out
 get('.millRead span').textContent='首单齐货 '+total+' / 240 件'
}
function plot(s){
 if(model&&model.rush===s.rush&&model.strategy===(s.strategy||'顺延'))return
 model=propose(s.rush,s.strategy||'顺延')
 const {rush,strategy,external,extra,day}=model
 const overflow=rush>60
 model.amounts=Array.from({length:5},(_,d)=>ready+Math.min(baseline-external,Math.max(0,(d+1)*cap-rush))+(d>=3?external:0))
 all('.millRush button').forEach((b,i)=>b.setAttribute('aria-pressed',rush===i*cap))
 all('.millFix button').forEach((b,i)=>{b.setAttribute('aria-pressed',overflow&&strategy===choices[i]);b.disabled=!overflow})
 function bar(sel,start,n){
   const b=get(sel+' .millBar')
   b.style.setProperty('--start',start)
   b.style.setProperty('--len',n/cap)
   b.textContent=n?n+' 件':''
   b.style.opacity=n?1:0
 }
 bar('.millUrgent',0,rush)
 bar('.millMain',rush/cap,baseline-external)
 bar('.millOut',3,external)
 get('.millOut small').textContent=external?'':overflow?'可承接 60 件 · D4 齐货':'暂无缺口'
 get('.millDays button:nth-child(2) span').hidden=!rush
 const points=model.amounts.map((n,i)=>{
   const y=88-n/240*53
   const dot=all('.millStock button')[i]
   dot.style.top=y+'%'
   dot.textContent=n
   dot.setAttribute('aria-label','D'+(i+1)+' 首单累计 '+n+' 件')
   return (50+i*100)+' '+y
 })
 const curve='M'+points.join(' L')
 get('.millStock path').setAttribute('d',curve+' V100 H50Z')
 get('.millCurve').setAttribute('d',curve)
 get('.millPlan').classList.toggle('late',day>4)
 const first=day>4?(strategy==='分批'?'D4 交 180 件 · D5 交 60 件':'D5 齐货 · 延期 1 天'):'D'+day+' 齐货 · '+(day<4?'提前 1 天':'如期交付')
 get('.millOutcome strong').textContent=first
 get('.millOutcome span').textContent=external?'首单外协 '+external+' 件，另增 '+money(extra):day>4?'需协商交付 · 无外协加价':'主线可完成 · 无外协加价'
 selectDay(focus)
}
all('.millDays button,.millStock button').forEach((b,i)=>b.onclick=()=>selectDay(i%5))
all('.millRush button').forEach((b,i)=>b.onclick=()=>apply(i*cap,model.strategy))
all('.millFix button').forEach((b,i)=>b.onclick=()=>apply(model.rush,choices[i]))
get('.opAction').onclick=()=>window.confirmPlan()
plot(Ops.s)
Ops.watch(plot)
// The running total changes as its beam arrives. Never replay the order itself.
const ray=get('#millRay'),arc=get('.millArc')
Ops.tour('schedule',1850,()=>{
 if(reduced.matches){selectDay((focus+1)%5);return}
 if(focus===4){selectDay(0);return 2000}
 const start=performance.now(),source=focus
 arc.setAttribute('d',get('.millCurve').getAttribute('d'))
 function advance(now){
   if(schedule.hasAttribute('data-manual')||document.hidden||reduced.matches||!schedule.classList.contains('inShot')||document.querySelector('dialog[open]')){
     arc.removeAttribute('d')
     return
   }
   const t=Math.max(0,(now-start)/780),x=50+source*100+t*100
   ray.setAttribute('x1',x-56)
   ray.setAttribute('x2',x+2)
   if(t>.94&&focus===source)selectDay(source+1)
   arc.style.opacity=String(Math.max(0,Math.min(1,t*4,(1.28-t)*3.8)))
   if(t<1.28)requestAnimationFrame(advance)
   else arc.removeAttribute('d')
 }
 requestAnimationFrame(advance)
 return source===2?2380:1880
},480)
})()
