let onePass=false
let wf=2,progress=1,playing=false,prev=0,raf,route,wrong=false
const pos=[[13,34],[13,68],[39,51],[62,51],[87,34],[87,68]]
const links=[[0,2],[1,2],[2,3],[3,4],[3,5]]
const values=[499,110,399]
const currency=x=>'¥'+Number(x.toFixed(2))
const isPrice=()=>wf===2
workflows.forEach(a=>$('#workflow').add(new Option(a[0])))
function redrawLines(){
 const w=$('#board').clientWidth,h=$('#board').clientHeight,mobile=matchMedia('(max-width:800px)').matches
 const points=pos.map(([x,y])=>mobile?[(y-10)*w/82,(x-1)*h/100]:[x*w/100,y*h/100])
 $$('#nodes button').forEach((b,i)=>{b.style.left=points[i][0]+'px';b.style.top=points[i][1]+'px'})
 $('#edges').innerHTML=links.map(([a,b])=>{
 let [x,y]=points[a],[u,v]=points[b]
 const start=$('#nodes').children[a],end=$('#nodes').children[b]
 if(mobile){y+=start.offsetHeight/2;v-=end.offsetHeight/2}
 else{x+=start.offsetWidth/2;u-=end.offsetWidth/2}
 const m=(x+u)/2,n=(y+v)/2
 return '<g><circle cx="'+x+'" cy="'+y+'" r="4"/><circle cx="'+u+'" cy="'+v+'" r="4"/><path d="M'+x+' '+y+' C'+(mobile?[x,n,u,n]:[m,y,m,v]).join(' ')+' '+u+' '+v+'"/><circle class="pulse" r="2.1"/><use/></g>'
 }).join('')
 $$('#edges g').forEach((g,i)=>{
  const active=g.querySelector('path').cloneNode()
  active.setAttribute('pathLength','100')
  active.classList.add('activeEdge')
  g.lastChild.replaceWith(active)
  g.beam=addBeam(active,'flow-light-'+i,1.95,i*.42)
  if(g.beam)g.beam.motion.endElement()
 })
 drawProgress()
}
function drawProgress(){
 $('#board').classList.toggle('held',!playing)
 $('#board').classList.toggle('rejected',wrong)
 const amount=Math.round(progress*100)
 if(+$('#seek').value!==amount)$('#seek').value=amount
 const cssProgress=amount+'%'
 if($('#seek').style.getPropertyValue('--progress')!==cssProgress)$('#seek').style.setProperty('--progress',cssProgress)
 const phase=Math.min(3,Math.floor(progress*3+.001))
 const group=$('#flowChapters')
 if(+group.dataset.at!==phase){
  group.dataset.at=phase
  Array.from(group.children).forEach((child,i)=>child.classList.toggle('at',i===phase))
 }
 const target=wrong?4:5
 $$('#nodes button').forEach((b,i)=>{
  const stage=i<2?0:i===2?1:i===3?2:i===target?3:4
  b.classList.toggle('lit',stage<=phase)
  b.classList.toggle('currentPhase',stage===phase)
 })
 $$('#edges g').forEach((g,i)=>{
 const enabled=i<3||i===target-1
 const f=enabled?Math.min(1,Math.max(0,progress*3-Math.max(i-1,0))):0
 const path=g.querySelector('.activeEdge')
 g.classList.toggle('complete',f===1)
 path.style.strokeDasharray=(100*f)+' 100'
 g.classList.toggle('glow',f>0)
 const dot=g.querySelector('.pulse')
 dot.style.opacity=f>0&&f<1?'1':'0'
 if(f>0&&f<1){
 const pt=path.getPointAtLength(path.getTotalLength()*f)
 dot.setAttribute('cx',pt.x);dot.setAttribute('cy',pt.y)
 if(g.beam){
  const {dx,dy,ramp}=g.beam
  const k=((pt.x-ramp.x1.baseVal.value)*dx+(pt.y-ramp.y1.baseVal.value)*dy)/(dx*dx+dy*dy)-.935
  ramp.setAttribute('gradientTransform','translate('+dx*k+' '+dy*k+')')
 }
 }
 })
 const label=$('#run').disabled?'待重新核对':['读取输入','计算与匹配','判断分支',route[target]][phase]
 if($('#status').textContent!==label)$('#status').textContent=label
 const runText=playing?'Ⅱ 暂停':progress>0&&progress<1?'▶ 继续':'▶ 运行演示'
 if($('#run').textContent!==runText)$('#run').textContent=runText
 if($('#answer').hidden===resultReady)$('#answer').hidden=!resultReady
 if($('#pending').hidden!==resultReady)$('#pending').hidden=resultReady
}
// Replay the visual trace only. Leave the last validated result available.
const workflowPanel=$('#examples')
let boardVisible=false,resultReady=true,holdUntil=0,lastFrame=0,checkedInputs
function stopRun(){
 onePass=false
 playing=false
 cancelAnimationFrame(raf)
 clearTimeout(holdUntil)
}
function pauseWorkflow(){
 workflowPanel.setAttribute('data-manual','')
 stopRun();drawProgress()
}
function canRunWorkflow(){
 return boardVisible&&!document.hidden&&!$('#run').disabled&&!workflowPanel.hasAttribute('data-manual')
}
function syncWorkflow(visible){
 boardVisible=visible
 if(visible&&resultReady&&checkedInputs!==CaseLab.inputs(wf)){
  const panel=$('#result'),offset=panel.scrollTop
  const restore=panel.querySelector('.caseEnd button:focus')
  setCase(wf)
  panel.scrollTop=offset
  if(restore)panel.querySelector('.caseEnd button')?.focus({preventScroll:true})
 }
 if(!canRunWorkflow()){
  if(playing){stopRun();drawProgress()}
 }else if(!playing||performance.now()-lastFrame>2600)startRun()
}
workflowPanel.addEventListener('starttour',()=>{
 if($('#run').disabled){pauseWorkflow();return}
 workflowPanel.removeAttribute('data-manual')
 startRun()
})
new MutationObserver(()=>{
 if(workflowPanel.hasAttribute('data-manual')&&playing){stopRun();drawProgress()}
}).observe(workflowPanel,{attributes:true,attributeFilter:['data-manual']})
function tick(t){
 lastFrame=t
 progress=Math.min(1,progress+Math.max(0,t-prev)/(onePass?2450:5200))
 prev=t
 drawProgress()
 if(!playing)return
 if(progress<1)raf=requestAnimationFrame(tick)
 else if(onePass)pauseWorkflow()
 else holdUntil=setTimeout(startRun,1450)
}
function startRun(){
 stopRun()
 if(!canRunWorkflow())return
 if(progress>=1)progress=0
 playing=true;prev=lastFrame=performance.now();drawProgress()
 raf=requestAnimationFrame(tick)
}
function pendingResult(text){
 resultReady=false;progress=0
 $('#pending').textContent=text
 $('#run').disabled=$('#restart').disabled=$('#seek').disabled=true
 pauseWorkflow()
}
function runChangedCase(){
 // Edits replay precisely one trace, then hold the outcome for inspection.
 if(!boardVisible||document.hidden||reduced.matches||!$('#edges').clientWidth)return
 workflowPanel.removeAttribute('data-manual')
 progress=0
 startRun()
 onePass=true
}
function pricePanel(price,discount,floor,net){
 const canAlign=price>=floor
 const answer=wrong?'低于底价 '+currency(floor-net):'达到审批底价'
 $('#result').innerHTML=`<div class="caseTop"><span>云纹外套 · YW-01</span><h3>活动价格复核</h3></div>
  <div class="crop tile0"></div>
  <form id="prices">${values.map((n,k)=>`<label>${['商品价格','叠加优惠','审批底价'][k]}<input type="number" inputmode="decimal" min="0" max="999999" step="0.01" required value="${n}"></label>`).join('')}<button>重新试算 ↻</button></form>
  <div id="answer"><strong>到手价 ${currency(net)}　/　${answer}</strong>
  <button class="cta" id="reviewRoute"></button></div><p id="pending" role="status"></p>
  <div class="reviewLinks"><button class="opJump" data-demo="1">改价 SOP ↗</button><a class="opJump" href="#profit">单件贡献 ↗</a></div>
  <small>模拟数据 · 不写入店铺</small>`
 $('#reviewRoute').onclick=()=>{
  if(wrong){
   const inputs=$$('#prices input')
   if(!canAlign){inputs[0].focus();inputs[0].select();return}
   inputs[1].value=+(price-floor).toFixed(2)
   $('#prices').requestSubmit()
   return
  }
  jump('swim')
  if(!batch.discountOK)approve()
 }
 $('#prices').oninput=()=>{
  $('#prices input').setCustomValidity('')
  pendingResult('已修改价格，请重新试算。')
 }
 $('#prices').onsubmit=e=>{
  e.preventDefault()
  const ns=$$('#prices input').map(x=>+x.value)
  if(ns[1]>ns[0]){const x=$('#prices input');x.setCustomValidity('商品价格不能低于优惠金额');x.reportValidity();return}
  if(ns.some((v,k)=>v!==values[k]))priceUpdated()
  values.splice(0,3,...ns)
  Ops.update({price:ns[0],discount:ns[1],floor:ns[2]})
  renderMap();setCase(2);runChangedCase()
 }
}
function setCase(i){
 resultReady=true;onePass=false
 wf=i;$('#workflow').selectedIndex=i;stopRun()
 checkedInputs=CaseLab.inputs(i)
 const [price,discount,floor]=values
 const net=+(price-discount).toFixed(2)
 const model=isPrice()?{
  route:['商品价格|'+currency(price),'优惠叠加|−'+currency(discount),'到手价试算|'+currency(net),'低于底价？|'+currency(floor),'暂停提交','通过复核',net<floor],
  notes:['读取云纹外套 YW-01 商品价格，可在复核区试算。','当前活动优惠总额，修改后原审批失效。',currency(price)+' − '+currency(discount)+' = '+currency(net),
   currency(net)+(net<floor?' ＜ ':' ≥ ')+currency(floor),'先调整优惠或核对价格，不会自动改写审批底价。','通过试算仍需授权人审批，成交记录由上架流程确认。']
 }:CaseLab.evaluate(i)
 route=model.route
 wrong=route[6];progress=1
 const glyphs=[
  'M5 3h14v18H5zM8 8h8M8 12h8M8 16h5',
  'M4 6h16M4 12h16M4 18h16M9 3v6m6 0v6m-5 0v6',
  'M12 2 3 7v10l9 5 9-5V7L12 2ZM3 7l9 5 9-5M12 12v10',
  'M12 2l10 10-10 10L2 12 12 2ZM12 8v4m0 4v.3',
  'M3 12a9 9 0 1 0 18 0 9 9 0 0 0-18 0ZM8 12h8',
  'M3 12a9 9 0 1 0 18 0 9 9 0 0 0-18 0ZM8 12l3 3 5-6'
 ]
 $('#result').classList.toggle('priceCase',isPrice())
 buttons('#nodes',route.slice(0,6).map((s,k)=>{
  const [name,val]=s.split('|')
  const image=k===0&&isPrice()?'<span class="mini portrait"></span>':Studio.icon(glyphs[k])
  return image+'<span>'+name+(val?'<b>'+val+'</b>':'')+'</span>'+(k>3?'<em>'+((k===4)===isPrice()?'是':'否')+'</em>':'')
 }),k=>popup(`<span class="eyebrow">${workflows[i][0]}　/　0${k+1}</span><h2>${route[k].replace('|','　')}</h2>
  <p>${model.notes[k]}</p>${k>=4?'<p>'+(k===(wrong?4:5)?'此次选中这条分支。':'此次未走这条分支。')+'</p>':''}`))
 $('#nodes').querySelectorAll('button').forEach((b,k)=>b.setAttribute('aria-label',route[k].replace('|','，')+'，查看依据'))
 if(isPrice())pricePanel(price,discount,floor,net)
 else CaseLab.render(model)
 $('#result').scrollTop=0
 $('#run').disabled=$('#restart').disabled=$('#seek').disabled=false
 redrawLines()
 if(typeof refreshTicket==='function')refreshTicket()
 startRun()
}
$('#nodes').addEventListener('click',e=>{
 if(!e.isTrusted||!e.target.closest('button'))return
 pauseWorkflow()
 const picked=e.target.closest('button')
 $$('#nodes button').forEach(b=>b.classList.toggle('currentPhase',b===picked))
},true)
$('#workflow').onchange=e=>{
 workflowPanel.removeAttribute('data-manual')
 setCase(e.target.selectedIndex)
}
$('#run').onclick=()=>playing?pauseWorkflow():workflowPanel.dispatchEvent(new Event('starttour'))
$('#restart').onclick=()=>{progress=0;workflowPanel.dispatchEvent(new Event('starttour'))}
// Stop the timeline before the native slider delivers its new value.
$('#seek').onpointerdown=pauseWorkflow
$('#seek').onkeydown=e=>{
 if(['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','Home','End','PageUp','PageDown'].includes(e.key))pauseWorkflow()
}
$('#seek').oninput=e=>{progress=e.target.value/100;pauseWorkflow()}
animateRoute($("#edges"))
setCase(2)
new ResizeObserver(redrawLines).observe($('#board'))
function goSop(i){$('#procedure').selectedIndex=i;$('#procedure').onchange({target:$('#procedure')});jump('sop',{task:true})}
dialog.addEventListener('click',e=>{
 if(e.target.id==='related'){
 dialog.close()
 if(proc===1){setCase(2);jump('examples')}else{openTool(proc===0?3:1);jump('bench',{task:proc===0})}
 }
})

const specificTools={
 qaAddress:[1,4,'改址咨询'],qaCare:[1,0,'洗标问答'],qaFabric:[1,5,'成分问答'],qaSize:[1,1,'尺码问答'],qaOffer:[1,3,'优惠问答'],qaReturn:[1,6,'售后问答'],qaWater:[1,2,'防水问答'],
 film:[5,0,'分镜预演'],live:[0,2,'直播手卡'],note:[0,1,'种草笔记'],detail:[0,0,'制作详情'],reviewColor:[2,2,'核对色差'],reviewCuff:[2,0,'袖口反馈']
}
function openSpecial(i){
 const [id,mode]=specificTools[i]
 if(id===0)Studio.draft.channel=mode
 if(id===1){Studio.chat.index=mode;Studio.chat.custom='';Studio.chat.pending=''}
 if(id===2){
  const nums=Studio.topics[mode][1]
  Studio.reviews.topic=mode;Studio.reviews.lot=nums.indexOf(Math.max(...nums))
 }
 openTool(id)
 jump('bench',{task:id!==5})
 if(id===5)$('#bench').dispatchEvent(new Event('starttour'))
}
function goDemo(i){
 if(Object.hasOwn(specificTools,i)){openSpecial(i);return}
 if(i==='pilot'){PracticeLab.openPilot();return}
 if(i==='train'){PracticeLab.train();return}
 if(i==='style'){SampleRoom.open();return}
 if(i==='brief'){brief();return}
 if(i==='settle'){RefundLab.open();return}
 if(i==='inspectCopy'){CaseLab.loadDraft();setCase(3);jump('examples');return}
 const status=['refundNew','refundTransit','refundReceived'].indexOf(i)
 if(status>=0){SopRecord.switchOrder(status);goSop(2);return}
 if(i==='trace'&&tool===2&&Journey.current().id==='bench'){
  jump('trace',{task:true})
  $('#trace').dispatchEvent(new CustomEvent('focuslot',{detail:Studio.reviews.lot}))
  return
 }
 if(typeof i==='string'){jump(i);return}
 if(i<3)goSop(i)
 else if(i<8){openTool(i-3);jump('bench',{task:i===6})}
 else{
  workflowPanel.removeAttribute('data-manual')
  setCase(i-8);jump('examples')
 }
}
document.addEventListener('click',e=>{
 const b=e.target.closest('[data-demo]')
 if(b){e.preventDefault();if(dialog.open&&!['train','pilot','settle','style','brief'].includes(b.dataset.demo))dialog.close();goDemo(isNaN(+b.dataset.demo)?b.dataset.demo:+b.dataset.demo)}
})
