// Join the opinion on screen to its own investigation. Cohort feedback and first-drop
// orders intentionally have distinct keys, evidence, windows and denominators.
const ReviewDesk=(()=>{
 const key='mngata.review.v1:'+location.pathname
 const stages=['复核','分派','验证','签收','结案']
 // Limits below are fictional acceptance rules for this exercise, not industry standards.
 const rules=[
  ['袖口平量','cm',12.7,13.3,13,'复原 V3 缝份并复测新首件','缝制组','trace'],
  ['抽检 5 件中松扣','件',0,0,0,'加固盘扣并抽查 5 件','缝制组','quality'],
  ['同光源比色差值','ΔE',0,2,1.2,'重拍并校准商品图白平衡','视觉组',6],
  ['胸围相对封样偏差','cm',-1,1,0,'核对纸样和成衣胸围，修订放码表','版房','style'],
  ['扣位偏差','mm',0,2,1,'复核定位板并重做盘扣定位','缝制组','quality'],
  ['抽检 5 件中勾线','件',0,0,0,'排查绣框毛刺并复检同工位成衣','绣花组','quality']
 ]
 const row=(name,value)=>`<div><span>${name}</span><b>${value}</b></div>`
 const btn=(id,label,primary=false)=>`<button type="button" class="${primary?'cta':'odLink'}" data-rv="${id}">${label}</button>`
 const q=sel=>content.querySelector(sel)
 const records=new Map()
 let memory=false
 function evidence(id,sales){
  if(/^[012]-[012]$/.test(id)){
   const [topic,lot]=id.split('-').map(Number)
   const [name,counts,quotes]=Studio.topics[topic],[batchId,,signed,measure,line]=cuffLots[lot]
   if(!counts[lot])return
   return {title:name,no:'RV-'+batchId+'-0'+(topic+1),topic,lot,
    scope:'追单 '+batchId+' 批　·　S 码　·　'+line,
    heading:counts[lot]+' / '+signed+' 件',sub:'同类反馈 / 签收 · 14 天',
    quote:quotes[lot],sample:[measure,[0,1,2][lot],[0,3.4,1.4][lot]][topic],path:'lot/'+topic+'/'+lot}
  }
  const o=(sales||OrderDesk.feedbackRows()).find(x=>x.ref===id)
  if(!o)return
  return {title:OrderBook.issues[o.reason],no:'RV-'+o.ref.slice(3),topic:o.reason+3,sale:o.id,
   scope:'首批 01　·　'+o.size+' 码　·　'+o.ref,heading:o.action,sub:o.n?'本单申请 '+o.n+' 件':'仅退款，不退货',
   quote:'来自原订单的售后原因，未与追单批次合并。',sample:[-1.4,4,1][o.reason],path:'order/'+o.ref+'/'+o.size+'/'+o.reason}
 }
 function init(id,sales){
  const x=evidence(id,sales)
  if(!x)throw Error('没有可复核的样本。')
  const [what,unit,low,high,target,fix,owner,route]=rules[x.topic]
  const defect=x.sample<low||x.sample>high
  return {...x,id,what,unit,low,high,target,route,defect,step:0,log:[],
   task:defect?fix:'核对咨询记录与商品说明，补充个案答复',
   team:defect?owner:'客服组'}
 }
 function decide(r,action){
  const [command,value]=action
  const record=(step,who,note)=>{
   r.step=step
   r.log.push([who,note])
  }
  if(command==='triage'&&r.step===0){
   if(value!==+r.defect)throw Error(r.defect?'测值超出模拟标准，请先处理偏差。':'当前证据在范围内，请按个案处理。')
   record(1,'品控','测值 '+r.sample+' '+r.unit+' · '+(r.defect?'需要纠正':'跟进个案'))
  }else if(command==='assign'&&r.step===1){
   if(value!==r.team)throw Error('这项工作应交给'+r.team+'，请核对执行内容。')
   record(2,r.team,r.task)
  }else if(command==='test'&&r.step===2){
   if(!Number.isFinite(value)||value*10!==Math.round(value*10)||value>40||value< -20||
     (r.unit==='件'&&(!Number.isInteger(value)||value>5))||(r.low>=0&&value<0))throw Error('请输入合理的复测值，件数填 0 至 5 的整数，其余保留一位小数。')
   const ok=value>=r.low&&value<=r.high
   r.measured=value
   record(ok?3:2,'复测',value+' '+r.unit+(ok?' · 符合标准':' · 未通过，退回'+r.team))
  }else if(command==='reject'&&r.step===3){
   record(2,'主管','退回补测，原结果留档')
  }else if(command==='accept'&&r.step===3){
   if(value!==true)throw Error('请先核对来源和本次复测结果。')
   record(4,'主管','已签收 · '+r.measured+' '+r.unit)
  }else throw Error('步骤已更新，请重新打开记录。')
 }
 const parse=(id,actions,sales)=>{
  if(!Array.isArray(actions)||actions.length>120)throw Error('复核记录已满。')
  const r=init(id,sales)
  actions.forEach(a=>decide(r,a))
  return r
 }
 function persist(){
  if(!memory)try{sessionStorage.setItem(key,JSON.stringify([...records]))}catch{memory=true}
 }
 try{
  const saved=JSON.parse(Ops.readJournal(key,'review')||'[]')
  for(const [id,actions] of saved){
   if(typeof id!=='string'||!evidence(id))continue
   const r=parse(id,actions)
   records.set(id,actions)
   if(!r.sale)Studio.reviews.log.add(id)
  }
 }catch{memory=true}
 function progress(){
  const ids=new Set([...records.keys(),...OrderDesk.feedbackRows().map(o=>o.ref)])
  return [...ids].map(id=>parse(id,records.get(id)||[])).sort((a,b)=>a.step-b.step)
 }
 function updateTrace(){
  const rows=progress(),active=rows.filter(x=>x.step!==4).length
  Ops.feedbackPulse={count:rows.length,active}
  const link=$('#trace [data-reviews]')
  link.textContent=active?'待复核 '+active+' ↗':'复核记录 ↗'
  document.dispatchEvent(new Event('reviewchange'))
 }
 function toText(r){
  const lines=[r.no+'　云纹外套 / '+r.title,r.scope,r.heading+'　'+r.sub,r.quote,
   '模拟标准　'+r.what+'　'+range(r),'复核样本　'+r.sample+' '+r.unit,'当前节点　'+stages[r.step],
   ...r.log.map(([k,v],i)=>(i+1)+'. '+k+'　'+v)]
  Studio.download(r.no+'-复核单.txt',lines.join('\r\n'))
 }
 function range(r){return (r.high===r.low?r.high:r.low+' 至 '+r.high)+' '+r.unit}
 function controls(r){
  const choices=['版房','缝制组','绣花组','视觉组','客服组']
  switch(r.step){
   case 0:return ['按证据判断',r.sale?'本次模拟抽检同批留样。单笔反馈不能代表整批商品。':'对照模拟验收标准，选择应采取的动作。',
    `<div class="rvChoices">${btn('fix','发起纠正 →')+btn('case','按个案跟进 →')}</div>`,'']
   case 1:return ['明确责任岗位',r.task+'。',
    `<label>办理部门<select name="team"><option value="">选择团队</option>${choices.map(name=>`<option>${name}</option>`).join('')}</select></label>`,btn('assign','确认交接 →',true)]
   case 2:{
    const retry=r.log.at(-1)?.[0]!=='品控'&&r.log.length>2
    return [retry?'重新送检':'填写复测结果',(retry?'上次记录为 '+r.measured+' '+r.unit+'，需再次复测。':'')+r.team+' · '+r.task+'。',
     `<label>${r.what}（${r.unit}）<input name="measured" type="number" step="${r.unit==='件'?1:0.1}" inputmode="decimal" placeholder="按模拟复测结果录入"></label>`,
     btn('test','提交复测 →',true)+btn('fill','填入合格样本')]
   }
   case 3:return ['主管复核','本次复测已达到模拟标准。签收前可以退回补测。',
    `<div class="odFigures">${row('执行岗位',r.team)}${row('复测结果',r.measured+' '+r.unit)}</div>
     <label class="odAck"><input name="ack" type="checkbox">已核对批次、来源和复测结果</label>`,
    btn('accept','签收结案 →',true)+btn('reject','退回补测')]
   case 4:return ['已签收',r.team+' · '+r.task+'。',
    `<div class="odFigures">${row('初始样本',r.sample+' '+r.unit)}${row('结案复测',r.measured+' '+r.unit)}</div>
     <p class="odHint">结案只确认本次复测。后续批次的反馈需另行观察。</p>`,
    btn('queue','查看复核记录 →',true)+btn('save','下载复核单 ↓')]
  }
 }

function eventControls(root,handler){
  dialog.scrollTop=0
  root.querySelector('h2').focus({preventScroll:true})
  root.onclick=e=>{
   const b=e.target.closest('[data-rv]')
   if(!b||!root.isConnected)return
   const cmd=b.dataset.rv
   if(cmd==='queue')return queue()
   if(cmd==='directory')return Journey.openDirectory()
   if(cmd==='record')return open(b.dataset.recordId)
   if(cmd==='orders')return OrderDesk.show('ledger')
   handler?.(cmd)
  }
 }
 function queue(){
  const cases=progress()
  popup(`<div class="exerciseDesk orderDesk reviewDesk">
   <div class="odHeading"><div><span>YW-01　/　反馈复核</span><h2 tabindex="-1">复核记录 · ${cases.length}</h2></div></div>
   <div class="rvQueue">
   ${cases.length?`<div class="odRecords">${cases.map(r=>`<button data-rv="record" data-record-id="${r.id}"><span>${r.title}　${r.no}<small>${r.scope}</small></span><b>${stages[r.step]} ↗</b></button>`).join('')}</div>`:'<p>可从评价分析选一条有反馈的记录，或在订单结算后核对退换原因。</p>'}
   <div class="odActions"><button class="cta" data-demo="5">查看评价 →</button>${btn('orders','首批订单 ↗')}</div>
   </div>
  </div>`)
  eventControls(q('.reviewDesk'))
 }
 function open(id){
  if(!evidence(id))return queue()
  if(!records.has(id)){records.set(id,[]);persist()}
  const actions=records.get(id),r=parse(id,actions)
  updateTrace()
  if(!r.sale){
   Studio.reviews.topic=r.topic
   Studio.reviews.lot=r.lot
   Studio.reviews.log.add(id)
  }
  const [title,intro,fields,primary]=controls(r)
  const related=r.sale?btn('sale','回看原单 ↗'):`<button class="odLink" type="button" data-demo="${r.route}">${Studio.topics[r.topic][3]} ↗</button>`
  const path='review/'+r.path+'/'+(r.measured==null?'none':Math.round(r.measured*10))+'/'+r.step
  popup(`<div class="exerciseDesk orderDesk reviewDesk">
   <div class="odHeading">
    <div><span>${r.no}　/　模拟复核</span><h2 tabindex="-1">${r.title}</h2></div>
    <div class="odTools">${btn('queue','复核记录 ↗')}</div>
   </div>
   <div class="poSteps">${stages.map((v,i)=>`<span ${i===r.step?'aria-current="step"':''}>${v}</span>`).join('')}</div>
   <div class="odColumns">
    <aside>
     <div class="rvSource"><div class="reviewCrop ${['sleeve','crop tile0','crop tile2','sleeve','crop tile0','crop tile1'][r.topic]}"></div>
     <div><b>${r.heading}</b><small>${r.sub}</small></div></div>
     <p>${r.scope}</p><p>${r.sale?r.quote:'“'+r.quote+'”'}</p>
     ${related}
    </aside>
    <form id="odForm" novalidate>
     <h3>${title}</h3><p>${intro}</p>
     <div class="odFigures rvProof">${row('模拟标准',range(r))}${row(r.what,r.sample+' '+r.unit)}</div>
     ${fields}<div class="odActions">${primary}</div>
     <div id="odError" role="alert"></div>
    </form>
   </div>
   ${r.log.length?`<details class="odTrail"><summary>流转记录 · ${r.log.length}　<span>${r.log.at(-1)[0]}</span></summary>
    <ol class="odHistory">${r.log.map(([k,v],i)=>`<li><span>${String(i+1).padStart(2,'0')}</span><div><b>${k}</b><small>${v}</small></div></li>`).reverse().join('')}</ol></details>`:''}
   <div class="odFooter"><span>${memory?'缓存不可用，刷新前请导出':'合成样本 · 仅在本标签页保留'}</span>
    ${r.step===4?'':btn('save','下载记录 ↓')}
    ${practiceLink(path,'带到本机 AI 分析 ↗','仅预填合成评价和记录，不自动推理')}
    ${btn('directory','功能目录 ↗')}</div></div>`)
  const f=q('#odForm')
  f.onsubmit=e=>{e.preventDefault();if([1,2,3].includes(r.step))q('#odForm .cta').click()}
  eventControls(q('.reviewDesk'),cmd=>{
   if(cmd==='save')return toText(r)
   if(cmd==='sale')return OrderDesk.show(r.sale)
   if(cmd==='fill'){
    f.elements.measured.value=r.target
    f.elements.measured.focus()
    q('#odError').textContent=''
    return
   }
   const event=cmd==='assign'?[cmd,f.elements.team.value]:cmd==='test'?[cmd,f.elements.measured.valueAsNumber]:
    cmd==='accept'?[cmd,f.elements.ack.checked]:cmd==='reject'?[cmd]:['triage',+(cmd==='fix')]
   try{
    const copy=[...actions,event],result=parse(id,copy)
    records.set(id,copy)
    persist()
    if(id==='0-1'&&result.step===4&&!Ops.s.fixed){
     $('#trace').dispatchEvent(new CustomEvent('auditlot',{detail:1}))
    }
    open(id)
   }catch(e){q('#odError').textContent=e.message}
  })
 }
 document.addEventListener('click',e=>{if(e.target.closest('[data-reviews]'))queue()})
 function deepLink(){if(location.hash==='#reviews')queue()}
 window.addEventListener('hashchange',deepLink)
 window.addEventListener('load',deepLink)
 document.addEventListener('orderchange',updateTrace)
 updateTrace()
 return {open,queue,progress,journal:()=>[...records].filter(([id])=>id.startsWith('MN-')),parse}
})()
