(()=>{
 const U=OfficeUI,O=OfficeBook
 const {one,e,btn,go,ico,hint,actions,panel,code,command}=U
 // The presentation uses a fixed teaching example. Carry the selected
 // subject into an actual, explicitly named local book, never its balances.
 let source=null
 const ai=[
  ['content','制作商品详情'],['consult','接待售前咨询'],['voice','跟进评价与改版'],
  ['content','制作本款海报'],['intake','校验导入单据'],['media','剪辑与送审']
 ]
 const workflowsMap=[
  ['daily','查看经营日报'],['research','试排标题与选词'],['promo','试算活动价与限量'],
  ['content','核对本款上新文案'],['research:0:peers','查看同类比价'],['voice','登记反馈并验证改版']
 ]
 const related={
  overview:['story','按部门回放'],planning:['budget','分配采购预算'],scene10:['design','检查样衣版本'],
  cost:['supply','核对委托与用料'],schedule:['plan','调度产线'],quality:['trace','查批次与库存'],
  swim:['dispatch','按岗派工'],sop:['design','查看样衣实测'],scene25:['live','进入直播试卖'],
  profit:['analysis:all','测算贡献'],scene21:['compare','对照两套方案'],stock:['stock','检查双仓可售'],
  scene18:['consult','从咨询转订单'],trace:['trace','按批号查货'],scene26:['service','受理退换货'],
  cockpit:['coach:0:plan','推演到结账'],handoffs:['dispatch:jobs','核对交接凭证'],
  scene24:['relay','查回模拟回执'],systems:['intake','导入与核验'],scene22:['log','查业务凭证'],
  scene39:['tools','进入专项实操'],scene12:['trails','按任务练习'],scene20:['progress','交接实操结果']
 }
 U.captureStage=()=>{
  Journey.track()
  const chapter=Journey.current().id
  source=chapter==='bench'?['AI 工作台　/　'+Studio.names[tool],...ai[tool]]:
   chapter==='examples'?[workflows[wf][0],...workflowsMap[wf]]:related[chapter]?[Journey.title(chapter),...related[chapter]]:null
 }
 command('hideBridge',()=>{source=null;one('.ofContinuation')?.remove()})
 U.returnLink=()=>{
  if(!source)return ''
  const [from,route,what]=source
  const s=U.state
  const candidates={
   content:c=>c.sealed&&!c.production?.closed,
   consult:c=>c.listings.some((_,i)=>O.catalog(c,i)&&!O.blocked(c)&&!OfficeQuality.active(c)),voice:c=>c.production?.orders.some(OfficeVoice.eligible),
   media:c=>OfficeMedia.approved(c)&&!c.production?.closed,trace:c=>!!c.production&&!c.production.closed,
   promo:c=>c.listings.some((_,i)=>!!O.catalog(c,i)),service:c=>c.production?.orders.length,
   supply:c=>!c.production&&c.sealed,design:c=>['sample','revise','proof'].includes(c.stage)
  }
  const c=candidates[route]?s.cards.find(candidates[route]):null
  const dest=c?route+':'+c.id:route
  return `<div class="ofContinuation"><div>${ico('next')}<span>从${e(from)}进入</span><b>${c?e(c.d.name)+'　'+code(c):e(U.bookName())}</b></div>
   ${actions(go(dest,what+' →','flat'),btn('hideBridge',ico('exit'),'icon','aria-label="隐藏对应业务"'))}</div>`
 }
 U.studioLinks=()=>panel('从演示到实操',hint('左边查看云纹外套专项演示，右边进入当前模拟账套。两边的业务数字各自独立。')+
  Studio.names.map((name,i)=>`<div class="ofPairLink">${btn('tool:'+i,Studio.icon(Studio.paths[i])+name+' ↗','flat')}${go(ai[i][0],ai[i][1]+' →','flat')}</div>`).join(''))
})()
