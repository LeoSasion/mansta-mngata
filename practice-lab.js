// Local, reversible exercises. A result is recorded only on explicit confirmation.
const PracticeLab=(()=>{
 const presets=[[46,15,18,6],[44,19,17,6],[53,18,20,28]]
 const names=['试跑','复测','高调用费']
 const pilot={data:[...presets[0]],accepted:false}
 const count=20
 const inputs=[
  ['交付耗时中位数',' 分钟',30,120],['首次通过',' / 20 款',0,20],['人工制作',' 分钟 / 款',10,70],['工具与调用费',' 元 / 款',0,50]
 ]
 // 60 yuan/hour. Editing, review and rework use the same rates in both arms.
 function evaluate(){
  const [elapsed,passed,labor,tools]=pilot.data
  const unit=labor+8+(count-passed)*20/count+tools
  const results=[
   ['交付耗时',90,elapsed,' 分钟','≤ 60 分钟',elapsed<=60,120],
   ['一次通过',80,passed/count*100,'%','≥ 90%',passed>=18,100],
   ['合格成本',72,unit,' 元 / 款','≤ 55 元',unit<=55,150]
  ]
  const missed=results.filter(r=>!r[5]).map(r=>r[0])
  return {results,missed,unit}
 }
 const head=(label,name)=>`<div class="labHeading"><div><span>${label}　·　模拟数据</span><h2>${name}</h2></div></div>`
 function openPilot(){
  popup(`<div class="exerciseDesk pilot">
   ${head('试点验收　/　20 款详情页','试点可以交给团队了吗？')}
   <div class="pilotLayout">
    <div class="pilotChart"><div class="pilotLegend"><span>原流程</span><span>辅助流程</span></div>
    ${[0,1,2].map(()=>`<div class="kpiBars"><div><h3></h3><span></span></div><div><i></i><span></span></div><div><i></i><b></b></div></div>`).join('')}
    <div class="pilotVerdict" role="status"><strong></strong><span></span></div></div>
    <div class="pilotControls">
     <div class="stChoices" aria-label="试点情形" role="group">${names.map((n,i)=>`<button data-sample="${i}">${n}</button>`).join('')}</div>
     ${inputs.map(([field,suffix,low,high],i)=>`<label><span>${field}<output></output></span><input aria-label="${field}" data-v="${i}" type="range" min="${low}" max="${high}" step="1"></label>`).join('')}
    </div>
   </div>
   <div class="pilotFoot"><button class="explain">计算依据 ↗</button><div><button class="pilotSave">下载对照表 ↓</button><button class="cta" id="acceptPilot"></button></div></div>
   <div class="pilotBasis" hidden>
    相同 20 款，最终均通过。耗时为含等待和返工的实测中位数，独立于人工工时。示例工价每小时 60 元，复核每款 8 分钟，每款未过初审的样本再返工 20 分钟。原流程人工制作每款 60 分钟，无新增工具费。
    <strong></strong>阈值仅用于演练，正式验收另用未参与调试的新样本。
   </div></div>`)
  dialog.scrollTop=0
  const recalc=()=>{
   pilot.accepted=false;drawPilot()
  }
  for(const b of $$('.pilotControls [data-sample]'))b.onclick=()=>{pilot.data=[...presets[b.dataset.sample]];recalc()}
  for(const f of $$('.pilotControls input'))f.oninput=()=>{pilot.data[f.dataset.v]=+f.value;recalc()}
  $('.pilotFoot .explain').onclick=()=>{
   const note=$('.pilotBasis')
   note.hidden=!note.hidden
   $('.pilotFoot .explain').textContent=note.hidden?'计算依据 ↗':'收起依据 ↑'
   if(!note.hidden)dialog.scrollTo({top:dialog.scrollHeight,behavior:reduced.matches?'instant':'smooth'})
  }
  $('#acceptPilot').onclick=()=>{
   if(evaluate().missed.length){pilot.data=[...presets[1]];recalc();return}
   if(pilot.accepted){train();return}
   pilot.accepted=true;drawPilot()
  }
  $('.pilotSave').onclick=()=>{
   const {results,missed}=evaluate()
   const table=results.map(([n,base,now,unit,target,pass])=>[n,base+unit,now+unit,target,pass?'达标':'需复测'].join(','))
   Studio.download('详情页试点-模拟验收.csv',['指标,原流程,辅助流程,示例目标,结论',...table,'验收样本,20 款,20 款,模拟数据,'+(missed.length?'需复测':pilot.accepted?'模拟验收已确认':'待确认'),...inputs.map(([label,suffix],i)=>label+',,'+pilot.data[i]+suffix+',,')].join('\n')+'\n')
  }
  drawPilot()
 }
 function drawPilot(){
  const {results,missed,unit}=evaluate()
  $$('.pilotControls button').forEach((el,i)=>el.setAttribute('aria-pressed',presets[i].every((n,k)=>pilot.data[k]===n)))
  $$('.pilotControls input').forEach((f,i)=>{
   const text=pilot.data[i]+inputs[i][1]
   f.value=pilot.data[i];f.setAttribute('aria-valuetext',text)
   f.parentNode.querySelector('output').textContent=text
   f.style.setProperty('--pct',100*(+f.value-f.min)/(f.max-f.min)+'%')
  })
  $$('.kpiBars').forEach((el,i)=>{
   const [name,old,now,unit,rule,ok,max]=results[i]
   el.classList.toggle('miss',!ok)
   el.querySelector('h3').textContent=name
   el.firstElementChild.lastElementChild.textContent=(ok?'✓  ':'未达标　')+rule
   ;[old,now].forEach((n,k)=>{
    const r=el.children[k+1]
    r.firstElementChild.style.width=(n/max*100)+'%'
    r.lastElementChild.textContent=n+unit
   })
  })
  const verdict=$('.pilotVerdict')
  verdict.classList.toggle('miss',missed.length>0)
  verdict.firstElementChild.textContent=missed.length?'退回复测':pilot.accepted?'已确认移交':'可以移交'
  verdict.lastElementChild.textContent=missed.length?missed.join('、')+'未达标。':'3 项达标，20 款合计'+(unit<=72?'节省':'增加')+' ¥'+(20*Math.abs(72-unit)).toLocaleString('zh-CN')+'。'
  $('#acceptPilot').textContent=missed.length?'载入复测样本 →':pilot.accepted?'查看岗位实训 →':'模拟确认移交 ✓'
  $('.pilotBasis strong').textContent=`辅助流程每款合格成本 = 制作 ${pilot.data[2]} + 复核 8 + 返工 ${20-pilot.data[1]} + 工具 ${pilot.data[3]} = ¥${unit}。`
 }

 const progress=()=>[
  ['资料','核对成分报告','对照清晰原件，确认并同步羊毛含量。',7,Studio.draft.verified,'已复核报告第 3 页'],
  ['运营','交接详情草稿','核对商品标题与正文，交给运营复核。',3,Studio.draft.approved===Studio.copyText(),'当前草稿已送审'],
  ['视觉','交付渠道主图','选择场景和画幅，从预览中选定一张主图。',6,!!batch.photo,'主图已交给上新团队'],
  ['管理','复测交付表现','比较耗时、通过率与成本，达标后确认移交。','pilot',pilot.accepted,'模拟移交已确认']
 ]
 function train(){
  const entries=progress(),complete=entries.filter(r=>r[4]).length
  popup(`<div class="exerciseDesk training">
   ${head('岗位实训　/　YW-01','一件样衣，四次交付')}
   <div class="trainingBody">
    <div class="trainingLook"><div><span>云纹外套</span><strong>${complete}<small> / 4</small></strong><span>已完成</span></div></div>
    <div class="trainingRows">${entries.map(([group,title,note,task,done,output],i)=>`<button data-demo="${task}" class="${done?'done':''}">
      <span>${done?'✓':'0'+(i+1)}</span><div><strong>${group}　/　${title}</strong><p>${done?output:note}</p></div><span>↗</span>
     </button>`).join('')}</div>
   </div>
   <div class="pilotFoot"><span>从目录的「实训」回看进度。刷新页面后重置。</span><button class="cta" id="trainingSave">下载实训记录 ↓</button></div>
  </div>`)
  dialog.scrollTop=0
  $('#trainingSave').onclick=()=>Studio.download('云纹外套-YW-01-实训记录.txt','岗位实训 / 云纹外套 YW-01（模拟）\n完成 '+complete+' / 4\n\n'+entries.map(([group,title,note,,done,output])=>
   [group+'　'+title,done?'已完成　'+output:'待处理　'+note].join('\n')).join('\n\n'))
 }
 // Snapshot only when the directory is opened. The next action is read from
 // the swimlane, which owns the approval checks and their invalidation.
 function operations(){
  const s=Ops.s,at=activeTask(state())
  const label=at<0?'查看经营复盘':at===7&&s.materialHold?'核对备料':at===15&&salesForBatch().length?'继续跟单':at===12&&priceReview().exception||nextLabel[at]
  const routes=[
   ['planning','首单配码',s.qty+' 件'],['cost','物料核价',currency(s.cost)+'/件'],['schedule','插单排程',s.materialHold?'物料待交接':'D'+s.day+' 完工'],['quality','生产质检',s.hold?'隔离 '+s.hold+' 件':'已放行'],
   ['swim','上新泳道',batch.listed?'已上架':priceReview().status],['profit','单件贡献',currency(Ops.margin())],['stock','库存追单',s.reorder+' 件'],['trace','批次追溯','袖口反馈'],
   ['cockpit','经营复盘','售出 '+$('#execQty').value+' 件'],['handoffs','跨岗交接','五段协作'],['systems','业务系统','九套系统'],['brief','咨询简报','整理需求']
  ]
  const sales=OrderDesk.summary(),reviews=ReviewDesk.progress().filter(x=>x.step<4).length
  return `<div class="operationsShelf" hidden>
   <div class="shelfResume"><span><span>云纹外套　/　YW-01</span><small>${at<0?'本轮交接完成':'当前待办'}</small></span>
    <button id="continueBatch">${label} <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 12h17m-6-6 6 6-6 6"/></svg></button></div>
   <div class="shelfLinked" aria-label="联动办理">
    <button data-supply>原料采购<small>${SupplyDesk.status()} ↗</small></button>
    <button data-order-open="work">${sales.live?'继续跟单':'新建订单'}<small>${sales.live?sales.live+' 单待办':sales.available+' 件可售'} ↗</small></button>
    <button data-reviews>反馈复核<small>${reviews?reviews+' 单待办':'查看记录'} ↗</small></button>
    <button data-order-open="ledger">成交复盘<small>${sales.done?'已结 '+sales.done+' 单':'分码库存'} ↗</small></button>
   </div>
   <div class="shelfRoutes">${routes.map(([id,title,value])=>`<button data-demo="${id}">${title}<small>${value}</small></button>`).join('')}</div></div>`
 }
 function resume(){
  const at=activeTask(state())
  dialog.close()
  if(at===-1)jump('cockpit')
  else plan[at][3]()
 }
 function directory(){
  const sets=[
   ['AI 工作台',Studio.names.map((name,i)=>[i===5?'film':i+3,name,Studio.icon(Studio.paths[i])])],
   ['业务工作流',workflows.map(([name],i)=>[i+8,name])],
   ['流程与实训',[['style','款式设计'],[0,'样衣细节核对'],[1,'活动改价 SOP'],[2,'售后退换 SOP'],['pilot','试点验收'],['train','岗位实训'],['settle','退款核算']]]
  ]
  return operations()+`<div class="demoShelf" hidden>${sets.map(([label,items])=>`<div><h3>${label}</h3>${items.map(([to,title,svg],i)=>`<button data-demo="${to}">${svg||'<small>0'+(i+1)+'</small>'}${title}<span>↗</span></button>`).join('')}</div>`).join('')}</div>`
 }
 const shortcuts={scene39:['brief','准备咨询简报'],scene10:['style','改款台'],scene12:['train','岗位实训'],scene20:['pilot','试算验收'],scene26:['settle','退款核算'],scene25:['film','分镜预演']}
 for(const [id,[route,label]] of Object.entries(shortcuts)){
  const button=document.createElement('button')
  button.className='labShortcut'
  button.textContent=label+' ↗'
  button.dataset.demo=route
  $('#'+id+' .mapRefs').prepend(button)
 }
 return {train,progress,pilot,openPilot,evaluate,directory,resume}
})()
