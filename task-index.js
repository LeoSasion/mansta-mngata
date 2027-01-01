// Every task has two example paths. Only matching workstations get a live shortcut.
function createTaskIndex(examples){
const tools={
 '批量退款条件核验与审批':['settle','退款核算'],
 '退款原因归类':[5,'评价分析'],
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
 '跟踪单款贡献':['profit','单件贡献'],
 '店铺装修与商品陈列':['detail','预览详情'],
 '经营方向建议':['cockpit','经营复盘'],
 '促销与优惠券配置':[10,'价格复核'],
 '广告出价建议':['profit','试算推广费'],
 '直播商品创建与上架':['swim','上新交接'],
 '实时评论辅助回复':[4,'客服会话'],
 '批量修改商品卖点':['detail','预览卖点'],
 '直播切片与讲解片段索引':['film','镜头脚本'],
 '库存到仓提醒':['stock','核对在途'],
 '库存同步与对账':['stock','款色码库存'],
 '备货与定价建议':['profit','贡献试算'],
 '短视频审核与排期发布':['film','分镜预演'],
 '材质图':[0,'核对样衣'],
 '邀请真实评价与拟答':[5,'评价分析'],
 '投诉数据归类':[13,'消费者洞察'],
 '售前推荐':['qaSize','尺码咨询'],
 '订单插旗与备注':['refundTransit','在途工单'],
 '仓储系统发起拦截':['refundNew','未发货工单'],
 '原材料价格跟踪':['cost','调整材料报价'],
 'SCM 采购与库存同步':['cost','物料核价'],
 'PLM 款式及物料版本同步':['style','封样对照'],
 '财务报表汇总':[8,'核对日报'],
 '账单差异提示':['settle','核对退款'],
 '数字培训师':['train','查看练习'],
 '经营汇报草稿':['cockpit','经营指标'],
 '表格函数':['profit','利润试算'],
 '流程审批状态跟踪与超时提醒':[1,'核对改价单'],
 '话术与知识更新':[4,'检查回复'],
 '款号与版型关联':['style','比对封样'],
 '样衣变更影响清单':['style','改款台'],
 '物料齐套检查':['cost','物料核价'],
 '按批次记录产量':['quality','核对放行量'],
 '首检、巡检与终检':['quality','生产质检'],
 '异常件隔离':['quality','处理隔离件'],
 '年度预算核对':['planning','预留预算'],
 '复盘责任分配':['handoffs','查看交接'],
 '云纹刺绣落位':['style','看刺绣方案'],
 '3D 样衣与纸样复核':[7,'看封样尺寸'],
 '跨仓调拨预审':['stock','看库存曲线'],
 '调整活动档期':['schedule','查看排期'],
 '多语客服术语核对':['qaCare','查洗标'],
 '按穿着场景搭配':['qaSize','核对袖口'],
 '售后单关联':['settle','核对金额'],
 '退件包裹匹配':['refundReceived','签收工单'],
 '退回实物验收':['refundReceived','查看退件'],
 '退款结果通知':['settle','原单回查'],
 '模型版本准入':[7,'查看模糊字段'],
 '工作流发布检查':[7,'查看字段'],
 '智能体工具授权':[1,'改价审批'],
 '写入记录与回查':[1,'查看改价单'],
 '回复版本回退':['qaWater','查看问答'],
 '岗位考核口径':['pilot','验收测算'],
 '客服助手转交边界':['qaWater','查看问答'],
 '视觉工作流复现':[6,'本地换景'],
 '接口操作结果核验':['systems','系统交接'],
 '多维表去重与通知':[8,'对照日报'],
 '视觉方向筛选':[6,'主图试排'],
 '品牌样稿拆解':['style','查看配色'],
 '跨渠道视觉延展':[6,'调整画幅'],
 '试点访谈':['brief','整理需求'],
 '试点范围清单':['brief','整理试点'],
 '试点优先级':[7,'试提取参数'],
 '试点计划核对':['pilot','查看验收'],
 '跨岗异常复现':[7,'查字段来源'],
 '改进记录核验':['pilot','查看对照表'],
 '旧报表交接':[8,'核对日报'],
 '手册和权限移交':['train','岗位练习']
}

const sheet=$('#searchCase'),list=$('#cases'),dept=$('#department'),input=$('#query')
const view=$('#caseView'),counter=$('#caseCount'),mobile=matchMedia('(max-width:800px)')
const pad=n=>String(n).padStart(2,'0')
const normalize=text=>text.normalize('NFKC').toLowerCase().replace(/[\s·‐‑–—-]+/g,'')
const departmentsByName=departments.map(([name])=>name)
const groups=caseLibrary.map((group,i)=>group.map((data,n)=>{
 const [title,source,ok,hold,check,yes,no]=data
 const owner=departmentsByName[i]
 const id=pad(i+1)+'-'+pad(n+1)
 return {id,title,source,ok,hold,check,yes,no,owner,index:i,target:tools[title],
   search:[title,owner,source,ok,hold,check,yes,no,tools[title]?.[1]||''].map(normalize).join('|')}
}))
const headings=groups.map(([first],i)=>[first.owner,examples[i][0],examples[i][2],examples[i][5]].map(normalize).join('|'))
const catalog=groups.flat()
const byCode=new Map(catalog.map(entry=>[entry.id,entry]))
departmentsByName.forEach(name=>dept.add(new Option(name,name)))
const glyph=key=>`<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${signs[key]}"/></svg>`
const icon=`<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 11l4 4L21 5M20 12v7H4V4h10"/></svg>`
let item,origin,previousButton,detailMode=false,nested=false
const memory=new Map()
const art=[
 ['M63 92 H91 C131 92 127 42 173 42 H320','M320 42 H463 C512 42 507 92 548 92 H577'],
 ['M63 92 H91 C131 92 127 142 173 142 H320','M320 142 H463 C512 142 507 92 548 92 H577']
]
view.innerHTML=`<div class="caseCover">
  <div class="caseCrumb"><button class="toList">← 任务列表</button><span></span><small>独立模拟</small></div>
  <h2 id="taskName" tabindex="-1"></h2><p></p>
 </div>
 <div class="caseRun">
  <div class="caseRule"><span>判断依据</span><strong></strong></div>
  <div class="caseCircuit" role="group" aria-label="选择一条输入记录，查看处理结果">
   <svg class="caseWiring" viewBox="0 0 640 184" preserveAspectRatio="none" aria-hidden="true">
    ${art.map(paths=>'<g><path d="'+paths.join(' ')+'"/></g>').join('')}
   </svg>
   <div class="casePort caseInput"><i></i><span>读取记录</span></div>
   <div class="samplePaths"><button aria-pressed="true"></button><button aria-pressed="false"></button></div>
   <div class="casePort caseOutput"><i></i><span></span></div>
  </div>
  <div class="caseOutcome" role="status"><div><strong></strong><small></small></div><p></p></div>
 </div>
 <div class="caseActions"><button class="caseFile">下载演练单 ↓</button><button class="caseOpen"></button><button class="caseStart"></button><button class="wsLaunch" data-ws-open="" aria-haspopup="dialog">进入实操 ↗</button></div>
 <section class="caseDesk" hidden></section>`
const inside=q=>view.querySelector(q)
const desk=createCaseDesk(view,byCode,(entry,b)=>{
 input.value=''
 dept.value=entry.owner
 if(b!=null)memory.set(entry.id,b)
 filter(entry)
},motion)
const options=$$('.samplePaths button')
const lines=$$('.caseWiring g')
let stations
function prepareWires(){
 if(stations)return
 stations=lines.map((line,i)=>{
 const route=line.firstChild.cloneNode()
 route.classList.add('litBranch')
 line.append(route)
 return addBeam(route,'case-branch-'+i,2.35,0)
 })
}
function motion(){
 const svg=inside('.caseWiring')
 if(sheet.open&&item&&!desk.active()&&!reduced.matches&&!document.hidden&&(!mobile.matches||detailMode))svg.unpauseAnimations()
 else svg.pauseAnimations()
}
for(const m of [mobile,reduced])m.addEventListener('change',motion)
document.addEventListener('visibilitychange',motion)
sheet.addEventListener('close',()=>{
 motion()
 if(sheet.open)return
 // Keep only the search, selection and active exercise when visiting a
 // linked tool. Rebuild the 155-row list on return, without resetting a form.
 previousButton=null
 list.replaceChildren()
})
function signal(b,animate=true){
 memory.set(item.id,b)
 desk.bind(item,b)
 Object.assign(inside('.wsLaunch').dataset,{wsOpen:item.id,variant:String(b)})
 view.classList.toggle('needsReview',!!b)
 options.forEach((el,i)=>el.setAttribute('aria-pressed',i===b))
 lines.forEach((el,i)=>el.classList.toggle('sending',i===b))
 inside('.caseOutput i').innerHTML=b?glyph('lens'):icon
 inside('.caseOutput span').textContent=b?'转复核':'可交接'
 inside('.caseOutcome strong').textContent=b?'暂缓处理':'核对通过'
 inside('.caseOutcome small').textContent='样本 '+(b?'B':'A')
 inside('.caseOutcome p').textContent=b?item.no:item.yes
 if(animate&&sheet.open&&!reduced.matches){
  stations?.[b]?.motion.beginElementAt(-.2)
  inside('.caseOutcome').animate([{opacity:.4,translate:'0 5px'},{}],{duration:420,easing:'ease-out'})
 }
 motion()
}
options.forEach((el,i)=>el.onclick=()=>signal(i))
function select(entry,focus=false){
 if(!entry)return
 item=entry
 previousButton?.setAttribute('aria-pressed','false')
 previousButton=list.querySelector('[data-record="'+entry.id+'"]')
 previousButton?.setAttribute('aria-pressed','true')
 inside('.caseCrumb span').textContent=entry.owner+'　/　'+entry.id
 inside('h2').textContent=entry.title
 inside('.caseCover p').textContent=entry.source
 inside('.caseRule strong').textContent=entry.check
 inside('.caseInput i').innerHTML=glyph(examples[entry.index][1])
 options[0].textContent=entry.ok
 options[1].textContent=entry.hold
 const launch=inside('.caseOpen')
 launch.hidden=!entry.target
 if(entry.target){
  launch.dataset.demo=entry.target[0]
  launch.textContent=entry.target[1]+' ↗'
 }else delete launch.dataset.demo
 detailMode=focus
 sheet.classList.toggle('showRecord',focus)
 signal(memory.get(entry.id)||0)
 view.scrollTop=0
 if(mobile.matches&&focus)inside('h2').focus({preventScroll:true})
}
inside('.caseFile').onclick=()=>{
 const b=memory.get(item.id)
 Studio.download('岗位演练-'+item.id+'.txt',[
  '曼斯塔 x MNGATA　/　岗位演练（模拟数据）',item.owner+'　/　'+item.title,'',item.source,
  '选定样本　'+(b?item.hold:item.ok),'判断依据　'+item.check,'处理结果　'+(b?item.no:item.yes),'',
  ...desk.lines(item,b),'仅供本次练习，未写入任何外部系统。'
 ].join('\n'))
}

function renderList(){
 previousButton=null
 const terms=input.value.trim().split(/\s+/).filter(Boolean).map(normalize)
 const matching=[]
 const sections=groups.map((group,i)=>{
  const {owner}=group[0]
  if(dept.value&&owner!==dept.value)return ''
  const heading=headings[i]
  const matches=group.filter(row=>terms.every(term=>row.search.includes(term)||heading.includes(term)))
  if(!matches.length)return ''
  matching.push(...matches)
  return `<div class="auResult"><h4>${glyph(examples[i][1])}${owner}<small>${pad(matches.length)}</small></h4>
    <ul>${matches.map(r=>`<li><button data-record="${r.id}" aria-pressed="false">${r.title}</button>
     ${r.target?`<button class="launchTool" data-demo="${r.target[0]}" title="打开${r.target[1]}" aria-label="${r.title}，打开${r.target[1]}">↗</button>`:'<button class="launchPractice" data-practice="'+r.id+'" aria-label="'+r.title+'，开始练习" title="开始练习">'+icon+'</button>'}</li>`).join('')}</ul></div>`
 }).filter(Boolean)
 const total=matching.length
 counter.textContent=sections.length+' 个部门　/　'+total+' 项任务'
 list.innerHTML=sections.join('')||'<div class="caseEmpty"><b>没有匹配的任务</b><p>试试“库存”“退货”或“盘扣”</p><button id="caseClear">清除筛选</button></div>'
 sheet.classList.toggle('noCases',!total)
 if(!total)$('#caseClear').onclick=()=>{input.value=dept.value='';filter();input.focus()}
 return matching
}
function filter(preselect){
 desk.hide()
 const matching=renderList()
 sheet.classList.remove('showRecord')
 detailMode=false
 const query=normalize(input.value)
 const exact=query&&matching.find(r=>normalize(r.title)===query)
 if(matching.length)select(preselect||exact||matching[0],!!preselect)
 else{item=null;motion()}
 list.scrollTop=0
 if(exact||preselect&&!mobile.matches)previousButton?.scrollIntoView({block:'center',behavior:'instant'})
}
function search(name='',record=null,from=$('#scene24')){
 origin=from
 dept.value=record?.owner||name
 input.value=''
 if(!sheet.open)sheet.showModal()
 prepareWires()
 filter(record)
 if(!mobile.matches&&!record)input.focus({preventScroll:true})
 else if(!record)$('#caseTitle').focus({preventScroll:true})
 motion()
}
function backToList(){
 detailMode=false
 sheet.classList.remove('showRecord')
 previousButton?.focus({preventScroll:true})
 previousButton?.scrollIntoView({block:'nearest',behavior:'instant'})
 motion()
}
inside('.toList').onclick=backToList
input.oninput=dept.onchange=()=>filter()
// Keep keyboard navigation inside the filtered results, even across department boundaries.
sheet.addEventListener('keydown',e=>{
 const inList=e.target.closest('[data-record]')
 if(e.isComposing||e.altKey||e.ctrlKey||e.metaKey||(!inList&&e.target!==input)||!item)return
 if(e.key==='Enter'&&e.target===input){
  e.preventDefault()
  select(item,true)
  if(!mobile.matches)options[memory.get(item.id)||0].focus()
  return
 }
 if(!['ArrowDown','ArrowUp'].includes(e.key))return
 e.preventDefault()
 const entries=Array.from(list.querySelectorAll('[data-record]'))
 const at=entries.indexOf(inList||previousButton)
 const next=entries[Math.max(0,Math.min(entries.length-1,at+(e.key==='ArrowDown'?1:-1)))]
 select(byCode.get(next.dataset.record))
 next.scrollIntoView({block:'nearest',behavior:'instant'})
 if(inList)next.focus({preventScroll:true})
})
sheet.addEventListener('cancel',e=>{
 if(desk.active()){e.preventDefault();desk.close()}
 else if(mobile.matches&&detailMode){e.preventDefault();backToList()}
})
sheet.addEventListener('click',e=>{
 const link=e.target.closest('[data-case-desk]')
 if(link){
  const openDesk={stocktake:()=>OrderDesk.takeStock(),orders:()=>OrderDesk.show(),ledger:()=>OrderDesk.show('ledger'),
   supply:()=>SupplyDesk.show(),reviews:()=>ReviewDesk.queue()}[link.dataset.caseDesk]
  if(!openDesk)return
  sheet.close()
  openDesk()
  nested=dialog.open
  return
 }
 const exercise=e.target.closest('[data-practice]')
 if(exercise){
  select(byCode.get(exercise.dataset.practice),true)
  desk.open()
  return
 }
 const button=e.target.closest('[data-record]')
 if(button){
  select(byCode.get(button.dataset.record),true)
  if(e.detail===0&&e.isTrusted&&!mobile.matches)options[memory.get(item.id)||0].focus()
  return
 }
 const tool=e.target.closest('[data-demo]')
 if(tool){
  const record=tool.parentElement.querySelector('[data-record]')
  if(record)select(byCode.get(record.dataset.record),true)
  sheet.close()
  return
 }
 if(e.target===sheet||e.target.closest('#exitSearch'))sheet.close()
})
$('#finder').onclick=e=>{e.preventDefault();search()}
document.addEventListener('click',e=>{
 // The shared tool dispatcher has now opened either a screen or a dialog.
 if(e.target.closest('#searchCase [data-demo]'))nested=dialog.open
 const source=e.target.closest('[data-catalog]')
 if(!source)return
 e.preventDefault()
 const key=source.dataset.catalog,entry=catalog.find(r=>r.title===key)
 const owner=departmentsByName.includes(key)?key:''
 const from=source.closest('#mapBody>*')||Journey.current()
 if(dialog.open)dialog.close()
 search(owner,entry,from)
})
document.addEventListener('toolvisit',()=>{nested=false})
dialog.addEventListener('close',()=>{
 if(!nested||dialog.open)return
 nested=false
 if(!sheet.open)reopen()
})
function reopen(){
 if(!list.childElementCount){
  renderList()
  if(item){
   previousButton=list.querySelector('[data-record="'+item.id+'"]')
   previousButton?.setAttribute('aria-pressed','true')
  }
 }
 sheet.showModal()
 previousButton?.scrollIntoView({block:'nearest',behavior:'instant'})
 if(desk.active())desk.focus()
 else if(mobile.matches&&detailMode)inside('h2').focus({preventScroll:true})
 else previousButton?.focus({preventScroll:true})
 motion()
}
function openHash(){
 if(location.hash!=='#tasks'||sheet.open)return
 history.replaceState(null,'','#scene24')
 $('#scene24').scrollIntoView({behavior:'instant'})
 search()
}
addEventListener('hashchange',openHash)
addEventListener('load',openHash)
return {search,reopen,get origin(){return origin},get nested(){return nested}}
}
