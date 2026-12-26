// One in-memory scenario, read by every management workstation.
const Ops=(()=>{
 const s={price:values[0],discount:values[1],floor:values[2],qty:240,cost:145,extra:0,rush:120,day:5,cap:60,external:0,strategy:'顺延',hold:0,fixed:false,ad:68,loss:21,fee:20,freight:12,budget:18000,lead:5,reorder:0,shortages:0,inventory:0,weekSales:0}
 const margin=()=>+(s.price-s.discount-s.cost-s.extra/s.qty-s.ad-s.loss-s.fee-s.freight).toFixed(2)
 const listeners=[],tours=[]
 const watch=fn=>listeners.push(fn)
 function update(patch){
  const keys=Object.keys(patch).filter(k=>s[k]!==patch[k])
  if(!keys.length)return
  Object.assign(s,patch)
  if(keys.some(k=>['day','strategy','rush','external','cap'].includes(k))){
   batch.planned=false;invalidate();renderMap();renderStep()
  }
  if(keys.includes('hold')&&batch.listed){invalidate();renderMap();renderStep()}
  if(keys.some(k=>['price','discount','floor'].includes(k))&&values.some((v,i)=>v!==[s.price,s.discount,s.floor][i])){
   values.splice(0,3,s.price,s.discount,s.floor)
   priceUpdated();renderMap();setCase(2)
  }
  for(const fn of listeners)fn(s,keys)
 }
 const names=[
  ['首页','home'],['企业经营全景','overview'],['季度商品企划','planning'],['研发协作','scene10'],
  ['物料核价','cost'],['插单排程','schedule'],['生产质检','quality'],
  ['渠道上新','swim','sop','bench','scene25','examples'],['贡献利润','profit'],['产销协同','scene21'],
  ['库存与追单','stock'],['售后追溯','scene18','scene26','trace'],['经营决策','cockpit'],
  ['部门协作','handoffs','scene24'],['业务系统','systems','scene22'],['服务交付','scene39','scene20'],
  ['岗位实训','scene12'],['联系我们','contact']
 ]
 const order=names.flatMap(r=>r.slice(1))
 const num=id=>String(names.findIndex(r=>r.includes(id))+1).padStart(2,'0')
 // Previous links still land on the corresponding merged chapter.
 for(const [old,id] of [['training','scene12'],['about','scene39']]){
  const anchor=document.createElement('span')
  anchor.className='legacyAnchor';anchor.id=old
  $('#'+id).prepend(anchor)
 }
 const pages=$('#mapBody')
 order.slice(1,-1).forEach(id=>{
  const panel=$('#'+id)
  if(panel.classList.contains('scene')){
   const label=panel.querySelector('.folio')
   label.textContent=num(id)+'　/　'+label.textContent
  }
  pages.append(panel)
 })
 // Keep the existing diagrams as live chapters, interleaved with the workstations.
 $('#auto').setAttribute('aria-label','云纹外套经营流程')
 function mount(id,label,title,body){
  const section=$('#'+id)
  section.innerHTML=`<div class="opHead"><div><div class="folio">${num(id)}　/　${label}</div><h2>${title}</h2></div><div class="opRef"><div class="opShot portrait"></div><span>云纹外套<b>YW-01　·　模拟数据</b></span></div></div><div class="opBody">${body}</div>`
  return section
 }
 function tour(id,ms,callback,initial=ms){tours.push(['#'+id,ms,callback,initial])}
 function directory(){
  const set=names.map(([title,id,...subs])=>{
   const labels={scene24:'自动化全景',sop:'岗位 SOP',bench:'AI 工作台',scene25:'渠道投放',examples:'工作流',scene26:'退款流程',trace:'批次追溯',scene22:'企业架构',scene20:'试点验收'}
   return `<div><a href="#${id}"><small>${num(id)}</small>${title}</a>${subs.map(x=>`<a href="#${x}">${labels[x]} ↗</a>`).join('')}</div>`
  })
  popup(`<h2>云纹外套的经营旅程</h2><div class="opDirectory">${[0,7,12].map((n,i)=>'<div>'+set.slice(n,[7,12,19][i]).join('')+'</div>').join('')}</div>`)
  dialog.scrollTop=0
  $$('.opDirectory a').forEach(a=>a.onclick=()=>{toggle(false);dialog.close()})
 }
 $('#directory').onclick=directory
 track()
 return {s,update,watch,mount,margin,tour,tours}
})()

window.opsReady=true
function confirmPlan(){
 const s=Ops.s
 const late=s.day>4
 confirmJob('云纹外套 · 确认排程',`首单 ${s.qty} 件，含已备 60 件。同款加急 ${s.rush} 件。<br>${s.strategy==='分批'?'第 4 天交 180 件，第 5 天补齐余下 60 件，需先协商。':late?'原单完工推迟至第 '+s.day+' 天，需先协商交期。':'原单预计第 '+s.day+' 天完成。'}<br>新增加工费 ${currency(s.extra)}，分摊后单件贡献 ${currency(Ops.margin())}。`,late?'模拟协商通过并交接':'确认并交接',()=>{batch.planned=true;jump('swim')})
}
