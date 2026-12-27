;(()=>{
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
// Keep each operation under one owner. Old department phrases are searchable aliases.
const tasks=[
 '平台活动报名|促销与优惠券配置|标题热搜词优化|广告出价建议|淘客批量报名|店铺装修与商品陈列|经营方向建议|搜索词效果跟踪|后台素材上传',
 '直播手卡生成|主播话术优化|数字人训练与人工接管|直播商品创建与上架|实时评论辅助回复|批量修改商品卖点|直播切片与讲解片段索引',
 '商品报表更新|库存到仓提醒|库存同步与对账|畅销款库存预警|追单与翻单尺码拆分|备货与定价建议|每周推广品类提醒|未来 15 天天气趋势（按可用预报标注更新时间）',
 '日报统计与异常提示|授权竞品数据提取|行业趋势捕捉与市场趋势分析|舆情汇总|真实商品评价分析|人群投放效果分析|授权客群分析与定位',
 '页面宣传用语检查|商品描述一致性检查|主图颜色偏差提醒|店铺与分销渠道价格巡查|商品异常下架提醒|商品橱窗标识检查|活动改价核对|渠道价格异常提醒',
 '小红书笔记草稿|会员营销短信草稿|营销文案生成|商品卖点提炼|将卖点改写为消费者易懂的文案',
 '短视频审核与排期发布|平面素材批量生成|导购模特图|静物图|海报|材质图|短视频脚本与导购视频',
 '授权社群批量建群|按顾客意愿发送加好友邀请|消息、公告与退订检查|朋友圈与视频号排期|邀请真实评价与拟答|签收关怀与频次控制|社群触达与频次检查',
 '订单插旗与备注|商品评价回复草稿|批量退款条件核验与审批|投诉数据归类|经授权推送优惠与活动|自助工单处理与转人工|售前推荐|洗护说明与退换条款检索|退款原因归类|异常工单复查',
 '读取订单与判断状态|超过 24 小时未发货提醒|退款订单拦截申请与回查|OMS 订单审核与异常分流|仓储系统发起拦截|超时催派与结果跟踪|OMS 审单与异常复核',
 '供应商信息维护|供应商准入评估与复核|产能看板更新|原材料价格跟踪|SCM 采购与库存同步|PLM 款式及物料版本同步|采购下单与交期提醒',
 '财务报表汇总|投放余额预警与充值申请|店铺余额提现审批|支付宝账单下载|银行流水下载与核对|抖音团长结算与入账复核|账单差异提示',
 '授权简历整理|面试邀约|入离职手续|合同复核|行政审批|数字培训师|岗位模拟培训',
 '经营汇报草稿|会议纪要|表格函数|文档提取|流程审批状态跟踪与超时提醒|脱敏案例归档|话术与知识更新',
 '款号与版型关联|工艺单与尺码表版本核对|样衣变更影响清单',
 '物料齐套检查|产线负荷与进度核对|重算急单影响|分批交付与外协模拟|按批次记录产量',
 '首检、巡检与终检|缺陷批次复查|异常件隔离|返修复检与放行|品控改进单',
 '年度预算核对|季度商品计划|月度经营偏差分析|跟踪单款贡献|复盘责任分配'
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

// One full-text catalog, shared by the chapter search and individual department links.
const dialog=$('#searchCase'),dept=$('#department'),query=$('#query'),cases=$('#cases')
const count=document.createElement('output')
count.className='auCount'
cases.before(count)
departments.forEach(([name])=>dept.add(new Option(name,name)))
// Direct links take precedence when the query picks a more specific task.
const tools={
 '批量退款条件核验与审批':['settle','退款核算'],
 '退款原因归类':[5,'评价分析'],
 '促销与优惠券配置':[10,'价格复核'],
 '标题热搜词优化':[9,'标题优化'],
 '活动改价核对':[10,'价格复核'],
 '店铺与分销渠道价格巡查':[10,'价格复核'],
 '真实商品评价分析':[5,'评价分析'],
 '品控改进单':['trace','批次追溯'],
 '缺陷批次复查':['trace','批次追溯'],
 '产能看板更新':['schedule','排程模拟'],
 '季度商品计划':['planning','商品企划'],
 '商品报表更新':[8,'销售报表'],
 '直播手卡生成':['live','直播手卡'],
 '主播话术优化':['live','直播手卡'],
 '小红书笔记草稿':['note','种草笔记'],
 '商品卖点提炼':['detail','详情草稿'],
 '营销文案生成':[3,'文案编辑'],
 '短视频脚本与导购视频':['film','分镜预演'],
 '平面素材批量生成':[6,'商品图'],
 '导购模特图':[6,'商品图'],
 '日报统计与异常提示':[8,'日报核对'],
 '授权竞品数据提取':[12,'尺码对照'],
 '页面宣传用语检查':[11,'用语检查'],
 '商品描述一致性检查':['inspectCopy','核对草稿'],
 '主图颜色偏差提醒':['reviewColor','色差反馈'],
 '畅销款库存预警':['stock','库存预警'],
 '追单与翻单尺码拆分':['stock','追单测算'],
 '读取订单与判断状态':[2,'售后工单'],
 '退款订单拦截申请与回查':['refundTransit','在途工单'],
 '洗护说明与退换条款检索':['qaCare','商品问答'],
 '自助工单处理与转人工':[4,'客服会话'],
 '岗位模拟培训':['train','实训任务'],
 '文档提取':[7,'文档解析'],
 '工艺单与尺码表版本核对':[7,'文档解析'],
 '产线负荷与进度核对':['schedule','排程模拟'],
 '重算急单影响':['schedule','排程模拟'],
 '分批交付与外协模拟':['schedule','产能'],
 '返修复检与放行':['quality','生产质检'],
 '月度经营偏差分析':['cockpit','经营复盘'],
 '跟踪单款贡献':['profit','单件贡献']
}
function filter(){
 const term=query.value.trim().toLowerCase()
 const rows=[]
 departments.forEach(([name,aliases],i)=>{
  if(dept.value&&name!==dept.value)return
  const [sample,,method,,,title]=examples[i]
  const items=tasks[i].split('|')
  const matching=items.filter(item=>item.toLowerCase().includes(term))
  if(!matching.length&&!(name+aliases+sample+method+title).toLowerCase().includes(term))return
  const visible=matching.length?matching:items
  const action=term&&matching.map(t=>tools[t]).find(Boolean)
  const [target,label]=action||[examples[i][4],title]
  rows.push(`<div class="auResult"><div><strong>${name}</strong><button data-demo="${target}">${action?'':'岗位示例 · '}${label} ↗</button></div>
    <ul>${visible.map(t=>'<li>'+(tools[t]?'<button data-demo="'+tools[t][0]+'" title="'+tools[t][1]+'">'+t+' ↗</button>':t)+'</li>').join('')}</ul></div>`)
 })
 count.textContent=(term?'匹配 ':'共 ')+rows.length+' 个部门'
 cases.innerHTML=rows.join('')||'<p>暂无匹配任务。请切换部门或更换关键词。</p>'
 cases.scrollTop=0
}
function search(name){
 dept.value=name
 query.value=''
 filter()
 dialog.showModal()
}
dialog.setAttribute('aria-label','查找自动化任务')
query.type='search'
query.oninput=filter
dept.onchange=filter
dialog.addEventListener('click',e=>{if(e.target.closest('[data-demo]'))dialog.close()})
$('#finder').onclick=e=>{e.preventDefault();search('')}
footer.querySelector('.deptMore').onclick=()=>search(departments[current][0])
$('#exitSearch').onclick=()=>dialog.close()
})()
