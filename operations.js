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
  if(keys.includes('hold')&&batch.listed&&!Ops.run?.started()){invalidate();renderMap();renderStep()}
  if(keys.some(k=>['price','discount','floor'].includes(k))&&values.some((v,i)=>v!==[s.price,s.discount,s.floor][i])){
   values.splice(0,3,s.price,s.discount,s.floor)
   priceUpdated();renderMap();setCase(2)
  }
  for(const fn of listeners)fn(s,keys)
  if(keys.some(k=>['price','discount','floor'].includes(k)))Studio.refresh()
 }
 $('#auto').setAttribute('aria-label','云纹外套经营流程')
 function mount(id,label,title,body){
  const section=$('#'+id)
  section.innerHTML=`<div class="opHead"><div><div class="folio">${Journey.number(id)}　/　${label}</div><h2>${title}</h2></div><div class="opRef"><div class="opShot portrait"></div><span>云纹外套<b>YW-01　·　模拟数据</b></span></div></div><div class="opBody">${body}</div>`
  return section
 }
 function tour(id,ms,callback,initial=ms){tours.push(['#'+id,ms,callback,initial])}
 return {s,update,watch,mount,margin,tour,tours}
})()

window.opsReady=true
function confirmPlan(){
 const s=Ops.s
 if(Ops.run?.beforePlan())return
 if(s.materialHold)return SupplyDesk.show()
 const late=s.day>4
 confirmJob('云纹外套 · 确认排程',`首单 ${s.qty} 件，含已备 60 件。同款加急 ${s.rush} 件。<br>${s.strategy==='分批'?'第 4 天交 180 件，第 5 天补齐余下 60 件，需先协商。':late?'原单完工推迟至第 '+s.day+' 天，需先协商交期。':'原单预计第 '+s.day+' 天完成。'}<br>新增加工费 ${currency(s.extra)}，分摊后单件贡献 ${currency(Ops.margin())}。`,late?'模拟协商通过并交接':'确认并交接',()=>{batch.planned=true;if(Ops.run?.started())Ops.run.factory();else jump('swim')})
}

// Imported progress is a single read-only seed. Only local simulation journals use it.
Ops.readSeed=part=>{
 const raw=sessionStorage.getItem('mngata.seed.v1:'+location.pathname)
 if(!raw)return null
 const seed=JSON.parse(raw)
 return seed.format==='YW01-run-1'&&Object.hasOwn(seed,part)?seed[part]:null
}
Ops.readJournal=(key,part)=>{
 const record=sessionStorage.getItem(key)
 if(record!=null)return record
 const original=Ops.readSeed(part)
 return original==null?null:JSON.stringify(original)
}
