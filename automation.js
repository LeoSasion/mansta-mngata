const TaskIndex=(()=>{
const section=$('#scene24')
// A department owns one example and its tool. The same entry drives the map and search.
const examples=[
 ['促销试算','store','规则校验',()=>charge()<Ops.s.floor?'到手价低于底价 '+currency(Ops.s.floor-charge())+'，退回运营调整优惠。':'到手价 '+currency(charge())+'，'+priceReview().summary+'。',10,'价格复核'],
 ['讲解卖点','voice','文案生成','从确认版工艺单提炼立领、盘扣与刺绣卖点，交主播复核。','live','直播手卡'],
 ['备货预警','pack','缺口测算',()=>Ops.s.shortages+' 个规格有缺货风险，按预算建议追单 '+Ops.s.reorder+' 件。','stock','追单测算'],
 ['渠道日报','trend','数据核验','对照订单行核对日报件数和模拟成交额，回查差异。',8,'销售报表'],
 ['宣传巡查','lens','证据核对','检查宣传文案里的防水宣称，缺少检测依据时交编辑复核。',11,'用语检查'],
 ['标题改写','pattern','文案生成','对照检索词和商品档案，只保留有依据的商品属性。',9,'标题优化'],
 ['主图制作','photo','图像生成','沿用已确认样衣，制作多场景主图并逐张核对细节。',6,'商品图'],
 ['反馈归类','team','语义分析','汇总已获授权的反馈，区分版型问题与做工问题。',5,'评价分析'],
 ['洗护问答','support','知识检索','按款号检索洗标，起草洗护回复。缺少依据时转人工。','qaCare','商品问答'],
 ['物流拦截','truck','流程编排','提交拦截申请，收到仓库或承运商回执后回查原单。','refundTransit','在途工单'],
 ['物料核价','layers','成本核算','按确认版物料清单汇总面辅料单耗、损耗与采购报价。','cost','物料核价'],
 ['贡献核算','money','成本核算','从到手价中扣除货品、平台、推广、物流与预计售后成本。','profit','单件贡献'],
 ['岗位训练','team','培训评测','把脱敏样本交给各岗位练习，用新样本复测交付质量。','train','岗位实训'],
 ['文档提取','layers','结构提取','从检测报告提取成分字段，保留页码，模糊数值交人复核。',7,'文档解析'],
 ['样衣变更','pattern','版本核对','比对 V3 样衣与主图，复核立领、盘扣与纹样。',0,'样衣核对'],
 ['排产模拟','mill','产能测算',()=>Ops.s.rush+' 件急单插入后，预计首单第 '+Ops.s.day+' 天完工。','schedule','排程模拟'],
 ['返修复检','lens','流程编排',()=>Ops.s.hold?'首单隔离 '+Ops.s.hold+' 件盘扣偏位成衣，返修后逐件复检。':'返修品已复检入库，首单全部放行。','quality','生产质检'],
 ['经营复盘','trend','决策支持','对照首单贡献目标，跟踪交期、质检、活动与库存偏差。','cockpit','经营决策']
]
const pad=n=>String(n).padStart(2,'0')
const half=departments.length/2
const stage=document.createElement('div')
stage.className='auStage'
stage.innerHTML=`<svg class="qWires" aria-hidden="true"></svg><canvas aria-hidden="true"></canvas>
 <div class="auCore" aria-hidden="true">
   <svg viewBox="0 0 200 200">
     <circle cx="100" cy="100" r="96" stroke-dasharray="1 5.283"/>
     <circle cx="100" cy="100" r="88" stroke-dasharray="45 15 155 61.46"/>
     <circle cx="100" cy="100" r="81"/>
     <circle cx="100" cy="100" r="73" stroke-dasharray="85 145"/>
   </svg><b>AI</b><span></span>
 </div>`
const core=stage.querySelector('.auCore')
const buttons=[],routes=[],ports=[]
departments.forEach(([name],i)=>{
 const [sample,icon]=examples[i],left=i<half,row=i%half
 const b=document.createElement('button')
 b.dataset.area=i
 b.className=left?'auLeft':'auRight'
 b.style.gridRow=row+1
 b.style.setProperty('--inset',Math.pow((row-4)/4,2)*12+'%')
 b.innerHTML=`<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${signs[icon]}"/></svg><b>${name}</b><small>${sample}</small>`
 stage.append(b)
 const port=document.createElement('i'),angle=(row-4)*Math.PI/10
 port.style.left=(50+(left?-48:48)*Math.cos(angle))+'%'
 port.style.top=(50+48*Math.sin(angle))+'%'
 core.append(port)
 ports.push(port)
 buttons.push(b)
 const a=left?'r':'l',z=left?'l':'r'
 routes.push([b,port,a,z],[port,b,z,a])
})
const footer=document.createElement('div')
footer.className='auBar'
footer.innerHTML=`<div><small></small><b></b></div><span></span><div><button class="deptMore">本岗任务</button><button data-demo></button></div>`
section.append(stage,footer)
const relay=circuit(stage,routes),demo=footer.querySelector('[data-demo]')
// The return strokes are the same physical paths as the outbound ones.
// Normalise their lengths so each mirrored pair lands together.
const loom=stage.querySelector('.qWires')
new MutationObserver(()=>{
 const lines=loom.querySelectorAll('path:nth-child(even)')
 lines.forEach((line,i)=>{
  line.setAttribute('pathLength','100')
  line.style.setProperty('--au-delay',((i%half)*.155+(i<half?0:.44)-2.5)+'s')
 })
}).observe(loom,{childList:true})
let current=0
const pulses=[]
function describe(){
 const note=examples[current][3]
 footer.querySelector(':scope > span').textContent=typeof note==='function'?note():note
}
function pick(i){
 const changing=current!==i
 current=i
 const [sample,,method,,target,title]=examples[i]
 buttons.forEach((b,n)=>{
  b.setAttribute('aria-pressed',i===n)
  ports[n].classList.toggle('active',i===n)
 })
 stage.querySelectorAll('.qWires path').forEach((path,n)=>path.classList.toggle('auLinked',n===2*i))
 core.querySelector('span').textContent=method
 footer.querySelector('small').textContent=pad(i+1)+' / '+departments.length
 footer.querySelector('b').innerHTML=departments[i][0]+'<span> · '+sample+'</span>'
 describe()
 demo.dataset.demo=target
 demo.textContent=title+' ↗'
 if(changing&&section.classList.contains('inShot')&&!section.hasAttribute('data-manual')&&!reduced.matches){
  for(const el of [core.querySelector('span'),footer.firstElementChild,footer.querySelector(':scope > span')]){
   pulses.push(el.animate([{opacity:.2,translate:'0 4px'},{}],{duration:440,easing:'ease-out'}))
  }
 }
}
Ops.watch(describe)
document.addEventListener('batchchange',describe)
new ResizeObserver(()=>pick(current)).observe(stage)
pick(0)
buttons.forEach((b,i)=>b.onclick=()=>{relay.stop();pick(i)})
function stopPulses(){
 for(const effect of pulses)effect.cancel()
 pulses.length=0
}
function leave(){
 if(!section.classList.contains('inShot')||section.hasAttribute('data-manual')||document.hidden){
  relay.stop()
  stopPulses()
 }
}
new MutationObserver(leave).observe(section,{attributes:true,attributeFilter:['class','data-manual']})
document.addEventListener('visibilitychange',leave)
section.addEventListener('cycle',()=>{
 if(section.hasAttribute('data-manual'))return
 stopPulses()
 const next=(current+1)%buttons.length
 if(reduced.matches){pick(next);return}
 relay.send(2*current,()=>{
  pulses.push(core.animate([{boxShadow:'0 0 0 0 #eaff7266'},{boxShadow:'0 0 24px 14px #eaff7200'}],{duration:980}))
  pulses.push(core.querySelector('b').animate([{scale:1},{scale:1.065,color:'#f7ff94',offset:.36},{scale:1}],{duration:750,easing:'ease-out'}))
  relay.send(2*next+1,()=>pick(next),1060)
 },910)
})

const tasksIndex=createTaskIndex(examples)
footer.querySelector('.deptMore').onclick=()=>tasksIndex.search(departments[current][0])
return tasksIndex
})()
