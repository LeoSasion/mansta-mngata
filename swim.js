const departmentsInFlow=['商品企划','设计版房','生产计划','视觉内容','店铺运营','财务审核','客户服务']
const stages=['市场洞察','选款打版','样衣确认','素材生产','活动配置','价格复核','渠道上架','反馈迭代']
const batch={photo:'',discountOK:false,release:false,planned:false,listed:false,feedback:false}
const plan=[
 [0,0,'趋势洞察',()=>goDemo(5)],
 [1,0,'款式企划',()=>jump('planning')],
 [1,1,'打版归档',()=>sopView(0)],
 [2,1,'规格核定',()=>sopView(1)],
 [2,3,'样衣核对',()=>sopView(2)],
 [3,3,'主图制作',()=>goDemo(6)],
 [4,3,'图文交付',()=>batch.photo?inspectPhoto():goDemo(6)],
 [3,2,'排产交接',capacity],
 [4,4,'活动配置',priceView],
 [4,5,'审批底价',priceView],
 [5,5,'价格复核',priceView],
 [5,4,'调整优惠',priceView],
 [6,5,'批准价格',approve],
 [6,4,'店铺上架',publish],
 [5,6,'问答准备',()=>goDemo(4)],
 [6,6,'售后工单',()=>goSop(2)],
 [7,6,'评价分析',()=>goDemo(13)],
 [7,0,'改款建议',feedback]
]
const connections=[[0,1],[1,2],[2,3],[3,4],[4,5],[5,6],[3,7],[7,8],[6,8],[8,10],[9,10],[10,11],[11,8],[10,12],[12,13],[8,14],[14,15],[13,15],[15,16],[16,17]]

// Keep the submitted amount while a platform reply is outstanding, even if
// someone tries a new quote. Approval alone cannot settle an unknown result.
const priceGate={discrepancy:false,pending:null,get timeout(){return this.pending!==null}}
const charge=()=>+(values[0]-values[1]).toFixed(2)
// Clearing the floor unlocks review. Only explicit approval closes the task.
function priceReview(){
 const gap=+(charge()-values[2]).toFixed(2)
 const exception=priceGate.timeout?'回执待查':priceGate.discrepancy?'版本不符':''
 const approved=gap>=0&&batch.discountOK&&!exception
 const status=exception||(gap<0?'低于底价':approved?'价格已批':'待审批')
 const summary=exception||(gap<0?'低于底价 '+currency(-gap):approved?'价格已批':'达到底价，待审批')
 return {gap,approved,status,summary,exception}
}
function state(){
 const [files,spec,sample]=checks[0]
 const ready=sample&&!!batch.photo, priced=charge()>=values[2],cleared=ready&&batch.planned&&priceReview().approved
 return [true,true,files,spec,sample,!!batch.photo,ready,batch.planned,ready&&batch.planned,true,priced&&ready&&batch.planned,!priced,cleared,batch.listed,ready,batch.listed&&checks[2][3],batch.listed&&checks[2][3],batch.feedback]
}
const activeTask=s=>[2,3,4,5,7,8,10,12,13,15,17].find(i=>!s[i])??-1
const nextLabel={2:'归档资料',3:'确认参数',4:'核对样衣',5:'制作主图',7:'核对排产',8:'配置活动',10:'调整优惠',12:'审核价格',13:'审核上架',15:'处理退换',17:'回传建议'}
$('.axis').innerHTML=stages.map((s,i)=>'<span><small>0'+(i+1)+'</small>'+s+'</span>').join('')
$('.swimRows').innerHTML=departmentsInFlow.map(s=>'<div><b><svg viewBox="0 0 24 24" aria-hidden="true" class="opIcon"></svg>'+s+'</b></div>').join('')
document.addEventListener('DOMContentLoaded',()=>{
 const glyphs=['layers','pattern','mill','photo','store','money','support']
 $$('.swimRows svg').forEach((icon,i)=>icon.innerHTML='<path d="'+signs[glyphs[i]]+'"/>')
})
buttons('#jobs',plan.map(([,r,label],i)=>'<i></i><span>'+label+'</span>'),i=>{
 showLaneJob(i)
 plan[i][3]()
})
const jobEls=$$('#jobs button')
jobEls.forEach((b,i)=>{
 const [x,y,label]=plan[i]
 b.style.gridColumn=x+1;b.style.gridRow=y+1
 b.setAttribute('aria-label',departmentsInFlow[y]+' · '+label)
})
// The spotlight describes a handoff without changing a single task or approval.
const laneNotes=[
 '从上一季的销售与退换记录中提取选款依据。',
 '保留立领、盘扣与云纹刺绣，交版房打样。',
 '把款号、纸样与对应的尺码表一同归档。',
 '确认 V3 规格，分送生产计划与视觉团队。',
 '对照封样核验盘扣、云纹和领型。',
 '以确认版样衣制作各渠道主图。',
 '把已选主图与商品参数交给运营。',
 '核对插单后的产能与交期，确认上新时间。',
 ()=>`标价 ${currency(values[0])}，叠加优惠 ${currency(values[1])}，送财务复核。`,
 ()=>`本款底价 ${currency(values[2])}，低于底价退回运营。`,
 ()=>priceReview().summary+(charge()<values[2]?'，退回运营。':'。'),
 ()=>charge()>=values[2]?'已满足底价要求，无需再调整优惠。':values[0]<values[2]?'标价低于底价，需先调整标价。':`将总优惠降至 ${currency(values[0]-values[2])} 以内，再送审。`,
 ()=>priceReview().exception?'先处理'+priceReview().exception+'，暂停上架。':batch.discountOK?'价格已批，按本次审批金额交店铺上架。':'核对主图、排产和价格，确认后交店铺上架。',
 '按已放行数量发布，隔离品不计入可售库存。',
 '根据核准规格与活动规则准备客服答复。',
 '核对退换条款，记录尺码、订单和批次。',
 '汇总同一尺码的反馈，查找异常批次。',
 '回传商品团队，区分版型问题和生产偏差。'
]
function showLaneJob(i){
 const [stage,dept,label]=plan[i],note=laneNotes[i]
 $('#laneProgress').textContent='0'+(stage+1)+' / 08'
 $('#where').textContent=departmentsInFlow[dept]+'　/　'+label
 $('#laneNarrative').textContent=typeof note==='function'?note():note
 jobEls.forEach((b,k)=>{
  b.classList.toggle('previewJob',k===i)
  if(k===i)b.setAttribute('aria-current','step')
  else b.removeAttribute('aria-current')
 })
 $$('.swimRows>div').forEach((row,k)=>row.classList.toggle('liveDept',k===dept))
 $$('.axis span').forEach((cell,k)=>cell.classList.toggle('liveStage',k===stage))
}
function renderMap(){
 document.dispatchEvent(new Event("batchchange"))
 Studio.refresh()
 const s=state(),at=activeTask(s),net=charge(),under=net<values[2],{exception}=priceReview()
 $('#quote').textContent=currency(net)+'　'+priceReview().summary
 $('#quote').classList.toggle('priceGap',under||!!exception)
 refreshTicket()
 const captions={7:batch.planned?'排程已接收':'排产交接',4:checks[0][2]?'已核样衣':'样衣核对',6:batch.photo?'主图已选':'图文交付',8:'优惠 '+currency(values[1]),9:'底价 '+currency(values[2]),10:currency(net),11:under?'调整优惠':'无需调整',12:exception||(batch.discountOK?'价格已批':'批准价格'),13:batch.listed?'已上架':'店铺上架'}
 jobEls.forEach((b,i)=>{
  b.className=i===at?'nextJob':s[i]&&i!==11?'jobDone':''
  if((under&&(i===10||i===11))||(exception&&i===12))b.classList.add('alertJob')
  b.querySelector('span').textContent=captions[i]||plan[i][2]
  b.querySelector('i').textContent=i===at?'↗':(i===10||i===11)&&under?'!':s[i]?'✓':''
 })
 const completed=s.filter((yes,index)=>yes&&index!==11).length
 $('#laneCount').textContent=at===-1?'本轮已完成':'已完成 '+completed+' / '+(s.length-1)
 showLaneJob(at===-1?17:at)
 $('#advance').textContent=at===-1?'新一轮演练 ↻':'待办 · '+(at===12&&exception?exception:nextLabel[at])+' →'
 $('#advance').onclick=()=>at===-1?resetBatch():plan[at][3]()
 drawWires()
 positionLane(at===-1?17:at)
}
function positionLane(i,smooth=false){
 const view=$('#laneViewport')
 if(view.scrollWidth<=view.clientWidth)return
 const width=$('.axis').offsetWidth/8,usable=view.clientWidth-$('.swimRows b').offsetWidth
 const start=plan[i][0]*width
 // Keep both ends of the next transfer in view, including the pricing return.
 const inset=Math.floor((Math.round(usable/width)-1)/2)
 const left=start-width*((i===11||i===10&&charge()<values[2])?Math.max(inset,1):inset)
 view.scrollTo({left,behavior:smooth&&!reduced.matches?'smooth':'instant'})
}
function drawWires(){
 const s=state(),at=activeTask(s),root=$('#wires').getBoundingClientRect()
 const boxes=jobEls.map(b=>b.getBoundingClientRect())
 $('#wires').innerHTML='<defs>'+['#8db2cc','#9be5fb','#ffad63'].map((color,i)=>'<marker id="tip'+i+'" viewBox="0 0 8 8" refX="7" refY="4" markerWidth="6" markerHeight="6" orient="auto"><path fill="'+color+'" d="M0 0L8 4L0 8Z"/></marker>').join('')+'</defs>'+connections.map(([a,b])=>{
 const A=boxes[a],B=boxes[b],dx=Math.sign(plan[b][0]-plan[a][0]),dy=Math.sign(plan[b][1]-plan[a][1])
 const x=A.x-root.x+A.width/2,y=A.y-root.y+A.height/2,u=B.x-root.x+B.width/2,v=B.y-root.y+B.height/2
 let d
 if(a===13&&b===15){
 // Bypass the approval node between publication and service.
 const side=x+A.width*.5+10
 d=`M${x+A.width*.5} ${y} Q${side} ${y} ${side} ${y+10} V${v-B.height*.5-16} Q${side} ${v-B.height*.5-8} ${side-8} ${v-B.height*.5-8} H${u+8} Q${u} ${v-B.height*.5-8} ${u} ${v-B.height*.5}`
 }else if(a===8&&b===10){
 // Leave the lower port free for finance's independent floor-price input.
 const mid=(x+u)/2
 d=`M${x+A.width*.5} ${y+8} C${mid+5} ${y+8},${mid-5} ${v-8},${u-B.width*.5} ${v-8}`
 }else if(a===7||a===8&&b===14){
 const mid=(x+u)/2-(a===8?5:0)
 d='M'+(x+A.width/2)+' '+y+' H'+(mid-8)+' q8 0 8 8 V'+(v-8)+' q0 8 8 8 H'+(u-B.width/2)
 }else if(dx&&dy){
 const corner=u-10
 d='M'+(x+A.width/2)+' '+y+' H'+corner+' q10 0 10 10 V'+(v-B.height/2)
 }else if(dx)d='M'+(x+dx*A.width/2)+' '+y+' H'+(u-dx*B.width/2)
 else d='M'+x+' '+(y+dy*A.height/2)+' V'+(v-dy*B.height/2)
 const exception=a===11||b===11
 const muted=exception?!s[11]:s[11]&&a===10&&b===12
 const color=exception?(s[11]?2:0):s[a]&&(s[b]||b===at||b===10)?1:0
 return `<g class="wire w${color}${muted?' bypass':''}" data-from="${a}" data-to="${b}"><path d="${d}" marker-end="url(#tip${color})"/></g>`
 }).join('')
}
function sopView(i){
 proc=0;step=i;$('#procedure').selectedIndex=0;renderStep();jump('sop',{task:true})
}
function inspectPhoto(){
 popup('<h2>云纹外套 · 主图</h2><canvas class="chosenPhoto" aria-label="已选商品主图"></canvas><button class="cta" data-demo="6">重新制作 ↗</button>')
 copyPhoto(content.querySelector('canvas'))
}
function confirmJob(title,line,action,fn){
 popup('<span class="eyebrow">YW-01　/　模拟交接</span><h2>'+title+'</h2><p>'+line+'</p><button class="cta" id="jobOK">'+action+' →</button>')
 $('#jobOK').onclick=()=>{dialog.close();fn();renderMap()}
}
function capacity(){
 if(!checks[0][1])return sopView(1)
 jump('schedule')
}
function priceView(){setCase(2);jump('examples')}
function approve(){
 if(priceReview().exception)return goSop(1)
 if(charge()<values[2])return priceView()
 if(!state()[8])return blocked()
 confirmJob('批准价格',currency(values[0])+' − '+currency(values[1])+' = '+currency(charge())+'<br>审批底价 '+currency(values[2]),'确认价格',()=>{
  batch.discountOK=true
  checks[1][0]=checks[1][1]=true
  if(proc===1){step=2;renderStep()}
 })
}
function blocked(){
 const at=activeTask(state())
 if(at===-1)return
 confirmJob('等待上游交接',departmentsInFlow[plan[at][1]]+' · '+nextLabel[at],'前往处理',()=>plan[at][3]())
}
function publish(){
 if(priceReview().exception)return goSop(1)
 if(batch.listed)return confirmJob('模拟上架完成','云纹外套 · '+currency(charge()),'查看售后',()=>goSop(2))
 if(!state()[12])return blocked()
 confirmJob('审核上架','主图已选 · 可售 '+(Ops.s.qty-Ops.s.hold)+' 件 · 到手价 '+currency(charge())+'<br>仅更新演示状态。','模拟上架',()=>{checks[0][3]=true;batch.listed=true;renderStep()})
}
function feedback(){
 if(!state()[16])return blocked()
 if(SopRecord.order.at!==2){
  const shipping=SopRecord.order.at===1
  return confirmJob('履约反馈',shipping?'记录拦截与改派结果，更新客服答复。':'核对停拣回执，回查库存记录。','回传履约团队',()=>{batch.feedback=true;jump(shipping?'scene26':'stock')})
 }
 confirmJob('改款建议','退换记录 → 尺码反馈 → 版房<br>按尺码和生产批次复核袖口尺寸。','回传商品团队',()=>{batch.feedback=true;jump('trace')})
}
function invalidate(){
 if(batch.listed)SopRecord.resetReturn()
 if(window.opsReady)SopRecord.resetPrice()
 batch.discountOK=false;batch.listed=false;batch.feedback=false;checks[0][3]=false
}
function priceUpdated(){
 invalidate();renderStep()
}
function deliver(canvas){
 // Keep the selected preview. Drawing is allowed even when file:// blocks pixel reads.
 batch.photo=canvas
 if(tool===0)Studio.mount(0)
 invalidate()
 dialog.close();renderStep();renderMap();jump('swim')
}
function resetBatch(){
 batch.photo='';batch.planned=false;invalidate()
 checks.forEach(c=>c.fill(false));selectedParts.clear()
 Ops.update({price:499,discount:110,floor:399});setCase(2);renderStep();renderMap()
}
function handover(p,origin){
 if(origin<0){
  if(p===0){batch.photo='';batch.planned=false;invalidate()}
  if(p===2)batch.feedback=false
  if(p===1)invalidate()
 }
 renderMap()
 if(p===0&&origin===2){if(!batch.photo)goDemo(6);else jump('swim')}
 else if(origin===3)jump('swim')
}
new ResizeObserver(()=>{
 drawWires()
 const current=jobEls.findIndex(b=>b.classList.contains('previewJob'))
 if(current>=0)positionLane(current)
}).observe($('#laneMap'))
renderMap()


function copyPhoto(canvas){
 canvas.width=batch.photo.width
 canvas.height=batch.photo.height
 canvas.getContext('2d').drawImage(batch.photo,0,0)
}
function refreshTicket(){
 if(isPrice()&&$('#reviewRoute')){
  const {exception}=priceReview()
  $('#reviewRoute').textContent=exception?exception+' · 核对原单 ↗':wrong?(values[0]>=values[2]?'优惠调整为 '+currency(values[0]-values[2])+' 并重算':'商品价低于底价 · 修改'):(batch.discountOK?'已审批 · 查看泳道':'送交审批')+' ↗'
 }
 for(const tile of [$('#samplePhoto'),$('#result .crop'),$('#nodes .mini')]){
  if(!tile)continue
  if(tile.id!=='samplePhoto'&&!isPrice())continue
  let preview=tile.querySelector('canvas')
  if(!batch.photo)preview?.remove()
  else if(preview?.source!==batch.photo){
   if(!preview){preview=document.createElement('canvas');tile.append(preview)}
   copyPhoto(preview)
   preview.source=batch.photo
  }
  tile.classList.toggle('selectedPhoto',!!batch.photo)
 }
}
