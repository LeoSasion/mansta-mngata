const cases=[
 ['订单明细|165 万','净销目标|94 万','计算达成率|175.5%','播报一致？|165.3 万','回查原表','推送日报',true],
 ['商品资料|云纹立领','搜索词|防水外套','属性匹配|未找到防水依据','有依据？|待核实','移除该词','保留候选',true],
 [],
 ['商品海报|100% 防水','检测报告|无对应记录','提取文案|防水','有证据？|缺失','编辑复核','通过检查',true],
 ['款式 A|胸宽 56 cm','款式 B|胸围 112 cm','统一单位|cm','同一量法？|胸宽 ≠ 胸围','分列展示','参与比较',true],
 ['顾客反馈|袖口偏紧','规格信息|小码','按款归类|袖口','有集中反馈？|小码','继续观察','抽查原文',false]]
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
 $('#board').classList.toggle('rejected',isPrice()&&wrong)
 const amount=Math.round(progress*100)
 if(+$('#seek').value!==amount)$('#seek').value=amount
 const cssProgress=amount+'%'
 if($('#seek').style.getPropertyValue('--progress')!==cssProgress)$('#seek').style.setProperty('--progress',cssProgress)
 const phase=Math.min(3,Math.floor(progress*3+.075))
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
 const label=$('#run').disabled?'待重新试算':['读取输入','计算与匹配','判断分支',route[target]][phase]
 if($('#status').textContent!==label)$('#status').textContent=label
 const runText=playing?'Ⅱ 暂停':progress>0&&progress<1?'▶ 继续':'▶ 运行演示'
 if($('#run').textContent!==runText)$('#run').textContent=runText
 if($('#answer').hidden===resultReady)$('#answer').hidden=!resultReady
 if($('#pending').hidden!==resultReady)$('#pending').hidden=resultReady
}
// Replay the visual trace only. Leave the last validated result available.
const workflowPanel=$('#examples')
let boardVisible=false,resultReady=true,holdUntil=0,lastFrame=0
function stopRun(){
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
 progress=Math.min(1,progress+Math.max(0,t-prev)/5200)
 prev=t
 drawProgress()
 if(!playing)return
 if(progress<1)raf=requestAnimationFrame(tick)
 else holdUntil=setTimeout(startRun,1450)
}
function startRun(){
 stopRun()
 if(!canRunWorkflow())return
 if(progress>=1)progress=0
 playing=true;prev=lastFrame=performance.now();drawProgress()
 raf=requestAnimationFrame(tick)
}
function setCase(i){
 // The form can be visible below the diagram on phones. Never defer its
 // result to a playback frame that cannot run outside the viewport.
 resultReady=true
 wf=i;$('#workflow').selectedIndex=i;stopRun()
 const [price,discount,floor]=values
 const net=+(price-discount).toFixed(2)
 route=isPrice()?['商品价格|'+currency(price),'优惠叠加|−'+currency(discount),'到手价试算|'+currency(net),'低于底价？|'+currency(floor),'暂停提交','通过复核',net<floor]:cases[i]
 wrong=route[6];progress=1
 buttons('#nodes',route.slice(0,6).map((s,k)=>{
 const [name,val]=s.split('|')
 return (k===0?'<span class="mini portrait"></span>':'')+'<span>'+name+(val?'<b>'+val+'</b>':'')+'</span>'+(k>3?'<em>'+((k===4)===isPrice()?'是':'否')+'</em>':'')
 }),k=>popup('<span class="eyebrow">执行示例 / 0'+(k+1)+'</span><h2>'+route[k].replace('|','　')+'</h2><p>'+(k<2?(isPrice()?'云纹外套 · 可在「复核结果」中修改演示数据。':demos[i][0]):k===2?workflows[i][1]:k===3?(isPrice()?currency(net)+(wrong?' ＜ ':' ≥ ')+currency(floor):demos[i][1]):(k===(wrong?4:5)?'本次命中此分支。':'本次未命中此分支。')+workflows[i][2])+'</p>'))
 const answer=wrong?'低于底价 '+currency(floor-net):'不低于审批底价'
 $('#result').innerHTML='<h3>'+(isPrice()?'复核结果':'执行结果')+'</h3><div class="crop tile0"></div><h4>'+(isPrice()?'云纹外套':workflows[i][0])+'</h4>'+
 (isPrice()?'<form id="prices">'+values.map((n,k)=>'<label>'+['商品价格','叠加优惠','审批底价'][k]+'<input type="number" min="0" max="999999" step="0.01" required value="'+n+'"></label>').join('')+'<button>重新试算 ↻</button></form>':'')+
 '<div id="answer">'+(isPrice()?'<p>到手价　'+currency(net)+'</p><strong>'+answer+'</strong><div class="reviewLinks"><button class="opJump" data-demo="1">改价 SOP ↗</button><a class="opJump" href="#profit">单件贡献 ↗</a></div>':'<strong>'+['达成率约 175.5% · 待核对','排除无依据的防水词','','缺少防水检测依据','胸宽与胸围需分列','小码袖口偏紧 · 待复核'][i]+'</strong>')+'<button class="cta" id="reviewRoute">'+(isPrice()?(wrong?'返回泳道 · 调价':'送交审批'):'查看处理依据')+' ↗</button></div><p id="pending">等待运行完成…</p><small>模拟数据 · 不写入店铺</small>'
 if(!isPrice())$('#reviewRoute').onclick=()=>popup('<h2>'+route[wrong?4:5]+'</h2><p>'+workflows[i][1]+'</p><p>'+demos[i][1]+'</p><p>'+workflows[i][2]+'</p>')
 if(isPrice()){
 $('#reviewRoute').onclick=()=>{jump('swim');if(!wrong&&!batch.discountOK)approve()}
 $('#prices').oninput=()=>{
  resultReady=false;progress=0
  $('#pending').textContent='已修改价格，请重新试算。'
  $('#run').disabled=$('#restart').disabled=$('#seek').disabled=true
  $('#prices input').setCustomValidity('')
  pauseWorkflow()
 }
 $('#prices').onsubmit=e=>{
 e.preventDefault()
 const ns=$$('#prices input').map(x=>+x.value)
 if(ns[1]>ns[0]){const x=$('#prices input');x.setCustomValidity('商品价格不能低于优惠金额');x.reportValidity();return}
 if(ns.some((v,k)=>v!==values[k]))priceUpdated()
 values.splice(0,3,...ns);Ops.update({price:ns[0],discount:ns[1],floor:ns[2]});renderMap();setCase(2)
 }
 }
 $('#run').disabled=$('#restart').disabled=$('#seek').disabled=false
 redrawLines()
 if(typeof refreshTicket==="function")refreshTicket()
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
function goDemo(i){
 if(typeof i==='string'){jump(i);return}
 if(i<3)goSop(i)
 else if(i<8){openTool(i-3);jump('bench',{task:i===6})}
 else{setCase(i-8);jump('examples');startRun()}
}
document.addEventListener('click',e=>{
 const b=e.target.closest('[data-demo]')
 if(b){e.preventDefault();if(dialog.open)dialog.close();goDemo(isNaN(+b.dataset.demo)?b.dataset.demo:+b.dataset.demo)}
})
