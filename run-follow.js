// A signed proposal can be followed through to measurements, actual sales,
// or a separate replenishment receipt. Never merge a new lot into first-drop stock.
const RunFollow=(()=>{
 const {mount,input,pair,btn,submit,ack,actions,history,csv}=PilotUI
 const {money,sizes}=OrderBook
 const titles=['试样实测','试销对照','补单验收']
 const names=['版房与品质','运营与财务','仓库与采购']
 const must=(yes,message)=>{if(!yes)throw Error(message||'跟进记录不匹配。')}
 const between=(n,lo,hi)=>Number.isInteger(n)&&n>=lo&&n<=hi
 const sum=(items,fn)=>items.reduce((n,x)=>n+fn(x),0)
 const enabled=t=>t?.status==='accepted'&&Array.isArray(t.execution)
 const closed=t=>['finish','stop'].includes(t.execution?.at(-1)?.type)
 function correction(t){
  if(t.execution?.at(-1)?.type!=='finish')return null
  return watch(t,t.execution,OrderDesk.followSales(),CashDesk.summary().docs).fix
 }
 function resultLabel(t,fix=correction(t)){
  if(fix)return fix.phase==='closed'?'纠偏已复核':fix.title+' · '+(fix.phase==='review'?'待复核':'待办')
  return t.execution?.at(-1)?.type==='stop'?'已暂缓':closed(t)?'已验收':'待跟进'
 }
 function attach(t,after,source){
  t.after=after
  t.source=source||''
  t.execution=[]
 }
 function openItems(all){
  return all.flatMap((t,i)=>{
   if(!enabled(t))return []
   const ref='YW01 · 第 '+(i+1)+' 份',lane=[1,2,0][t.choice]
   if(!closed(t))return [{i,lane,team:names[t.choice],label:titles[t.choice],ref}]
   const v=correction(t)
   if(!v||v.phase==='closed')return []
   const review=v.phase==='review'
   return [{i,lane:review?3:lane,team:review?'经营复核':v.team,label:v.title,ref,next:v.status,risk:true}]
  })
 }
 function watch(t,log,sales,bills){
  const b=t.basis,p=t.params,k=t.choice
  must(between(t.after,0,sales.length)&&log.length<=3000&&typeof t.source==='string'&&/^[A-Z0-9]{8}$/.test(t.source))
  const plan=RunProof.evaluate(k,b,p),line=[]
  const s={line,reworked:new Set(),pass:0,repeat:false,issued:false,day:0,linked:new Set(),booked:[0,0,0,0],rejected:0}
  const paid=new Set(bills.filter(d=>!d.left).map(d=>d.ref))
  const eligible=o=>o&&o.id>t.after&&o.listing===t.source&&o.price===b.price
  const ready=o=>eligible(o)&&o.closed&&o.sent>0&&!o.held&&paid.has(o.ref)
  const total=()=>sum(s.booked,x=>x)
  const complete=()=>k===0?s.pass===t.val:k===1?!!s.linked.size:total()===t.val
  for(const e of log){
   must(!s.done,'本项已经完成。')
   if(e.type==='finish'){
    must(complete()&&e.confirm===true,'请完成本轮核对并确认结果。')
    s.done=true
    line.push(['主管验收','本次结果已封存，原始交付凭证保留。'])
   }else if(e.type==='stop'){
    must(e.confirm===true&&!s.issued&&!s.linked.size&&!s.pass&&!s.repeat,'已有执行记录，请继续办理。')
    s.done=s.stopped=true
    line.push(['暂缓执行','经营条件变化，保留本次方案。'])
   }else if(k===0){
    const d=b.sample.design,seq=s.pass+1
    must(s.pass<t.val,'试样已全部通过。')
    if(e.type==='repair'){
     must(s.repeat,'暂无待返修的试样。')
     s.repeat=false
     line.push(['试样 '+seq+' · 已返修','按 V4 重新核对尺寸和外观，待复测。'])
     continue
    }
    must(!s.repeat&&e.type==='measure','请先记录返修。')
    must(between(e.length,500,1100)&&between(e.neck,20,90)&&between(e.detail,0,2),'请按毫米填写衣长和领高，核对外观。')
    const missed=[Math.abs(e.length-d.length*10)>10?'衣长':'',Math.abs(e.neck-d.neck*10)>2?'领高':'',
     ['','配色','下摆'][e.detail]].filter(Boolean)
    s.repeat=missed.length>0
    if(!s.repeat)s.pass++
    else s.reworked.add(seq)
    line.push(['试样 '+seq+' · '+(s.repeat?'退修':'合格'),e.length+' / '+e.neck+' mm · '+(missed.join('、')||'外观一致')])
   }else if(k===1){
    const o=sales[e.id-1]
    must(between(e.id,1,sales.length)&&ready(o),'选择交接后、同版同价且已核销的成交单，先处理退件隔离。')
    if(e.type==='remove'){
     must(s.linked.delete(e.id),'这张单未计入本次。')
     line.push(['移出 '+o.ref,'原单金额和库存保持不变。'])
    }else{
     must(e.type==='include'&&!s.linked.has(e.id),'原单已计入。')
     s.linked.add(e.id)
     line.push(['计入 '+o.ref,'净销 '+o.units+' 件 · 贡献 '+money(o.gain)])
    }
   }else{
    must(t.val>0,'暂缓计划无须下达补单。')
    if(e.type==='issue'){
     must(!s.issued&&e.confirm===true,'请核对四个尺码的补单数量。')
     s.issued=true
     line.push(['确认模拟补单',t.val+' 件 · '+money(plan.spend)])
     continue
    }
    must(s.issued&&e.type==='receive'&&between(e.i,0,3),'请先下达模拟补单。')
    const left=plan.lots[e.i]-s.booked[e.i]
    must(between(e.n,1,left)&&between(e.bad,0,e.n),'该码待交 '+left+' 件，退供量不能超过本次实到。')
    must(between(e.day,Math.max(1,s.day),90),'到货日不能早于上次记录，填写 D1 至 D90。')
    must(total()+e.n-e.bad<=e.day*b.cap,'累计合格量超过本期日产能，请核对到货日。')
    s.booked[e.i]+=e.n-e.bad
    s.rejected+=e.bad
    s.day=e.day
    line.push(['D'+e.day+' · '+sizes[e.i]+' 码到货','实到 '+e.n+' 件，退供 '+e.bad+' 件，合格累计 '+s.booked[e.i]+' 件'])
   }
  }
  s.canFinish=complete()
  s.total=total()
  s.got=[]
  s.summary=[]
  if(k===0){
   s.summary=[...SampleRoom.details(b.sample.design),['实测合格',s.pass+' / '+t.val+' 件']]
   s.pending=s.repeat?'待返修':'试样 '+(s.pass+1)+' · 待测'
  }
  if(k===1){
   s.got=sales.filter(o=>s.linked.has(o.id))
   s.candidates=sales.filter(o=>eligible(o)&&(o.live||o.closed&&o.sent)).map(o=>({...o,ready:ready(o),paid:paid.has(o.ref)}))
   const units=sum(s.got,o=>o.units),ad=sum(s.got,o=>o.ad),gain=sum(s.got,o=>o.gain)
   const expected=(b.price-b.cost-b.fee-b.ship-b.loss)*p.count-p.val*100
   s.summary=[['净销 / 目标',units+' / '+p.count+' 件'],['已投 / 预算',money(ad)+' / '+money(p.val*100)],
    ['实际净收入',money(sum(s.got,o=>o.net))],['实际贡献 / 预计',money(gain)+' / '+money(expected)],
    ['贡献差额',money(gain-expected)]]
   const gaps=[units<p.count?'距目标差 '+(p.count-units)+' 件':'',ad>t.val*100?'超预算 '+money(ad-t.val*100):'',
    gain<expected?'贡献少 '+money(expected-gain):''].filter(Boolean)
   s.alert=s.got.length&&gaps.length
   s.pending=!s.got.length?'等待匹配成交':gaps.length?gaps[0]:'净销、投放与贡献达标'
  }
  if(k===2){
   s.summary=sizes.map((size,i)=>[size+' 码 · 合格 / 计划',s.booked[i]+' / '+plan.lots[i]+' 件'])
   s.summary.push(['累计退供',s.rejected+' 件'],['本批合格成本',money(s.total*b.cost)],
    ['到货 / 交期',t.val?(s.day?'D'+s.day:'待到货')+' / D'+b.days:'暂缓补单'])
   s.alert=s.day>b.days
   s.pending=!t.val?'暂缓补单 · 确认观察':!s.issued?'分码下达':s.day>b.days?'逾期 '+(s.day-b.days)+' 天':'仍缺 '+(t.val-s.total)+' 件'
  }
  s.fix=RunRemedy.replay(t,s)
  if(s.fix)line.push(...s.fix.line)
  return s
 }
 function validate(all,sales,bills){
  const claimed=new Set()
  for(const t of all){
   if(!enabled(t)){
    must(t.remedy===undefined&&t.execution===undefined)
    continue
   }
   const s=watch(t,t.execution,sales,bills)
   for(const id of s.linked){
    must(!claimed.has(id),'同一订单不能在两次试销中重复计入。')
    claimed.add(id)
   }
  }
 }
 function show(all,index,run){
  const t=all[index]
  if(!enabled(t))return run.open('log')
  const log=t.execution,b=t.basis,k=t.choice
  const sales=OrderDesk.followSales(),bills=CashDesk.summary().docs
  const plan=RunProof.evaluate(k,b,t.params),s=watch(t,log,sales,bills)
  const ref='FW-'+OrderDesk.snapshot().prefix+'-'+String(index+1).padStart(2,'0')
  const table=(rows)=>`<div class="odFigures">${rows.map(r=>pair(...r)).join('')}</div>`
  const bar=(title,value,max)=>`<div class="rnFilled"><span>${title}</span><i style="--ratio:${100*Math.min(1,value/Math.max(1,max))}%"></i>
   <b>${value} / ${max}</b></div>`
  const preview=()=>{
   if(k===0)return `<div class="rnSample">${SampleRoom.figure(b.sample.design,true)}</div>`
   if(k===1)return '<p class="odHint">实际 / 目标</p>'+bar('净销',sum(s.got,x=>x.units),t.params.count)+bar('投放',sum(s.got,o=>o.ad)/100,t.val)
   return '<p class="odHint">各码合格 / 计划（件）</p>'+sizes.map((name,i)=>bar(name,s.booked[i],plan.lots[i])).join('')
  }
  const finish=()=>ack('已核对实际结果与原始交付物')+actions(submit('签收本次结果','finish'))
  const stop=()=>!s.issued&&!s.linked.size&&!s.pass&&!s.repeat&&(!log.length||k===1)?
   `<details class="rnStop"><summary>条件变化，暂缓执行</summary>${ack('保留方案，结束这次跟进','hold')+btn('stop','确认暂缓')}</details>`:''
  function sample(){
   const d=b.sample.design
   if(s.repeat)return `<p>当前试样未通过。按记录返修后，再测同一件。</p>
    ${ack('已按偏差调整纸样或工艺')+actions(submit('返修后复测','repair'))}`
   return `<p>试样公差按衣长 ±10 mm、领高 ±2 mm 模拟。数值以毫米登记。</p>
    <div class="odFields">${input('衣长（mm）','length',d.length*10)+input('领高（mm）','neck',d.neck*10)}</div>
    <label>外观核对<select name="detail"><option value="0">配色与下摆均相符</option><option value="1">配色不符</option><option value="2">下摆不符</option></select></label>
    ${actions(submit('登记实测','measure')+btn('offset','模拟领高超差'))}`
  }
  function trial(){
   const used=new Set(all.filter(x=>x!==t&&x.choice===1&&enabled(x)).flatMap(other=>[...watch(other,other.execution,sales,bills).linked]))
   const candidates=s.candidates.filter(o=>!used.has(o.id))
   const rows=candidates.map(o=>{
    const next=!o.closed?['order',o.status]:o.held?['repairOrder','先处置退件']:!o.paid?['bill','核销收付']:
     s.linked.has(o.id)?['remove','移出']:['include','计入本轮']
    return `<div><button type="button" data-pilot="order:${o.id}"><b>${o.ref} ↗</b>
     <small>${o.closed?'净销 '+o.units+' 件 · '+money(o.gain):'跟单中'}</small></button>
     ${btn(next[0]+':'+o.id,next[1])}</div>`
   }).join('')
   const eligible=run.sell(t.source)
   return `<p>仅计入交接后 LS-${t.source} 的同价订单。按已核销订单算净销和贡献，未达标也可结案。</p>
    <div class="rnMatches">${rows}</div>
    ${!eligible?'<p>原上架版本已变更，不再按旧版接单。</p>':btn('trial',rows?'按原价再接一单 ↗':'按原价接试销单 →',!rows)}
    ${s.canFinish?finish():actions(btn('ledger','查成交明细 ↗'))}`
  }
  function replenishment(){
   const latest=OrderDesk.snapshot().rows
   if(!t.val)return `<p>本次暂缓补单，继续观察各码可售与净出库。当前可售量如下。</p>
    <div class="rnSizes">${sizes.map((size,i)=>`<span>${size}<b>${latest[i].available}</b></span>`).join('')}</div>${finish()}`
   if(!s.issued){
    const changed=latest.some((r,i)=>r.available!==b.stock[i]||r.blocked)
    if(changed)return `<p>库存与方案已不同。保留原单，按最新库存复盘后再安排补单。</p>${actions(btn('ledger','核对现货 ↗'))}`
    return `<p>共 ${t.val} 件，预算占用 ${money(plan.spend)}。按日均 ${b.cap} 件测算，预计 ${plan.duration} 天完成。</p>
    ${ack('已核对分码、金额与交期')+actions(submit('确认下达模拟补单','issue'))}`
   }
   const options=plan.lots.map((q,i)=>q>s.booked[i]?`<option value="${i}">${sizes[i]} 码 · 待交 ${q-s.booked[i]} 件</option>`:'').join('')
   const i=plan.lots.findIndex((q,i)=>q>s.booked[i])
   return `<p>实到包含退供量。退回部分等待补交，按合格量记录本批成本。</p>
    <div class="odFields"><label>验收尺码<select name="sku">${options}</select></label>
     ${input('到货日 D+','day',Math.max(plan.duration,s.day))}</div>
    <div class="odFields">${input('本次实到','n',plan.lots[i]-s.booked[i])+input('其中退供','bad',0)}</div>
    ${actions(submit('确认验收','receive')+btn('short','模拟短交与退供'))}`
  }
  function form(){
   if(s.done)return `<h3>${s.stopped?'已暂缓':'已签收执行结果'}</h3><p>${s.stopped?'经营条件已变化，保留交付物与跟进记录。':
     ['合格试样可进入下一轮评审。当前生产仍使用 V3。','本轮净销和实际贡献已按原单归集，未改写经营台账。',
       t.val?'补单接收 '+s.total+' 件，独立登记。未计入首单库存。':'暂缓补单，已核对当前可售。'][k]}</p>
     ${s.fix?RunRemedy.form(k,s.fix):''}
     <div class="odActions">${(SeasonSource.eligible(t,s)?btn('season',t.season?'继续本批经营 →':'进入续单经营 →',true):'')+btn('export','下载结果 ↓',false)+RunRemedy.handover(t,s,index)+btn('queue','岗位待办 ↗')}</div>`
   const final=s.canFinish&&k!==1&&t.val
   return `<h3>${final?'等待结果验收':s.pending}</h3>
    ${final?(k===2&&s.day>b.days?`<p class="rnAlert">实际到齐晚于计划 ${s.day-b.days} 天。</p>`:'')+finish():[sample,trial,replenishment][k]()}
    ${stop()}`
  }
  const ui=mount(`<div class="rnFollowing ${s.alert?'rnMissed':''}">${run.title(ref,titles[k],btn('source','原交付物 ↗'))}
   <div class="odColumns"><aside><div class="odCap"><b>${names[k]}</b><span>${resultLabel(t,s.fix)}</span></div>
    ${preview()+table(s.summary.slice([0,2,4][k]))}
    <p class="odHint">${['首单封样 V3 保持有效','实际贡献使用原单金额和发生的退件费用。','补单单独验收，不叠加到首单 240 件。'][k]}</p></aside>
    <form id="odForm" novalidate>${form()}</form></div>
   ${history(s.line,'跟进记录')}
   <div class="odFooter"><span>本机模拟 · 第 ${index+1} 份交付</span>${btn('log','交接记录 ↗')+btn('hub','整款进度 ↗')}</div></div>`,(key,{n,tick,get})=>{
    const [cmd,arg]=key.split(':'),id=+arg
    if(cmd==='offset'){get('neck').value=b.sample.design.neck*10+4;return}
    if(cmd==='short'){
     const i=n('sku'),left=plan.lots[i]-s.booked[i]
     get('n').value=Math.max(1,left-2);get('bad').value=left>2?1:0
     return
    }
    if(cmd==='season')return SeasonDesk.show(index)
    if(cmd==='source')return run.receipt(t)
    if(cmd==='order')return OrderDesk.show(id)
    if(cmd==='repairOrder')return OrderDesk.show('quarantine',id)
    if(cmd==='trial')return OrderDesk.show('new')
    if(cmd==='bill')return CashDesk.show(sales[id-1].ref)
    if(cmd==='export')return csv(ref+'-'+titles[k],[['跟进单',ref],['岗位',names[k]],...s.summary,...s.line])
    if(cmd==='fix-zero'){
     get('qty').value=get('spend').value=0
     get('qty').dispatchEvent(new Event('input',{bubbles:true}))
     return
    }
    if(cmd.startsWith('fix-')){
     const e=RunRemedy.record(t,cmd,{n,tick})
     const updated={...t,remedy:[...(t.remedy||[]),e]}
     validate(all.map(r=>r===t?updated:r),sales,bills)
     t.remedy=updated.remedy
     run.refresh()
     return show(all,index,run)
    }
    const event={type:cmd}
    if(cmd==='measure')Object.assign(event,{length:n('length'),neck:n('neck'),detail:n('detail')})
    else if(cmd==='receive')Object.assign(event,{i:n('sku'),day:n('day'),n:n('n'),bad:n('bad')})
    else if(cmd==='include'||cmd==='remove')event.id=id
    else if(['finish','issue','repair','stop'].includes(cmd)){
     event.confirm=tick(cmd==='stop'?'hold':'confirm')
     must(event.confirm,'请先核对本次办理内容。')
    }else return run.open(key)
    const update={...t,execution:[...t.execution,event]}
    validate(all.map(r=>r===t?update:r),OrderDesk.followSales(),CashDesk.summary().docs)
    t.execution=update.execution
    run.refresh()
    show(all,index,run)
   })
  if(s.fix&&k===1)RunRemedy.preview(ui,s.fix.x)
  if(ui.get('sku'))ui.get('sku').onchange=()=>{
   const i=ui.n('sku')
   ui.get('n').value=plan.lots[i]-s.booked[i];ui.get('bad').value=0
  }
 }
 return {attach,validate,watch,enabled,closed,resultLabel,openItems,show}
})()
