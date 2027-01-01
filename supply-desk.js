// Material quantities are measured in whole metres / sets for YW-01, cohort 01.
// The rush order is separately supplied. Only 180 of 240 pieces need a new issue.
const SupplyDesk=(()=>{
 const base=180,raw=()=>Ops.materials().slice(0,3)
 const basics=raw(),need=basics.map(x=>x.amount*base)
 const labels=['核算','审核','到料','发料','对账','已核账']
 const stock=[250,240,110],rate=()=>raw().map(x=>x.rate)
 const total=v=>v.reduce((a,b)=>a+b,0)
 const money=n=>OrderBook.money(n*100)
 const eq=(a,b)=>a.every((v,i)=>v===b[i])
 const g=s=>content.querySelector(s)
 const quantities=(a,limits)=>Array.isArray(a)&&a.length===3&&a.every((v,i)=>Number.isInteger(v)&&v>=0&&v<=limits[i])
 const read=v=>/^\d{1,4}$/.test(v)?Number(v):NaN
 const key='mngata.supply.v1:'+location.pathname
 function calculate({opening,rates,arrivals}){
  const rows=basics.map(({name,unit,amount},i)=>{
   const order=need[i]-opening[i],received=total(arrivals.map(r=>r.received[i]))
   const rejected=total(arrivals.map(r=>r.rejected[i]))
   const good=received-rejected,missing=order-good,ready=opening[i]+good
   return {name,unit,need:need[i],opening:opening[i],order,received,good,rejected,missing,ready,
    rate:rates[i],sets:Math.floor(ready/amount)}
  })
  return {
   rows,sets:Math.min(...rows.map(r=>r.sets)),ordered:total(rows.map(r=>r.order*r.rate)),
   payable:total(rows.map(r=>r.good*r.rate)),short:rows.filter(r=>r.missing).map(r=>r.name)
  }
 }
 function replay(list){
  const require=(ok,msg)=>{if(!ok)throw Error(msg)}
  require(Array.isArray(list)&&list.length<2000,'记录不可用。')
  const po={step:0,opening:stock.slice(),rates:rate(),arrivals:[],trail:[],issue:false,rejected:false}
  for(const c of list){
   const {rows,ordered,sets}=calculate(po)
   const next=(step,title,description)=>{
    po.trail.push([title,description])
    po.step=step
   }
   switch(c.kind){
    case 'request':{
     require(!po.step&&quantities(c.opening,need),'按实际需要分配原料，数量填整米或整副，不能超过用量。')
     require(quantities(c.rates,[46,9,22])&&c.rates.every((x,i)=>x>=[18,1,4][i]),'请重新核对采购单价。')
     po.opening=c.opening.slice()
     po.rates=c.rates.slice()
     po.rejected=false
     const x=calculate(po)
     next(x.sets===base?3:1,'采购 · 核定缺口',x.sets===base?'原料已满足全部需求，无需采购':'库存可做 '+x.sets+' 件 · 申请 '+money(x.ordered))
     break
    }
    case 'return':
     require(po.step===1,'只能退回未批准的申请。')
     po.rejected=true
     next(0,'财务 · 退回','重新核实可用库存与单价')
     break
    case 'approve':
     require(po.step===1,'申请已处理。')
     next(2,'财务 · 批准采购','核准 '+money(ordered)+'，锁定本批单价')
     break
    case 'receive':{
     require(po.step===2,'本批已经收齐。')
     require(quantities(c.received,rows.map(x=>x.missing)),'实收不能超过剩余缺口，请填非负整数。')
     require(total(c.received)>0,'请至少登记一种实收到料。')
     require(quantities(c.rejected,c.received),'退供量不能超过本次实收。')
     po.arrivals.push({received:c.received.slice(),rejected:c.rejected.slice()})
     const x=calculate(po)
     next(x.sets===base?3:2,'仓库 · 第 '+po.arrivals.length+' 次验收','可做 '+x.sets+' 件 · 累计应付 '+money(x.payable))
     break
    }
    case 'issue':
     require(po.step===3&&sets===base,'齐套后才可发料，同一批不能重复发料。')
     po.issue=true
     next(ordered?4:5,'仓库 · 发给生产','按 180 件的净用量发料')
     break
    case 'settle':
     require(po.step===4,'当前没有待结算采购单。')
     require(Number.isSafeInteger(c.invoice)&&c.invoice>=0&&c.invoice<100000000,'核对账单金额，最多保留两位小数。')
     po.difference=c.invoice-ordered*100
     next(po.difference?4:5,'财务 · 对账',po.difference?'差额 '+OrderBook.money(po.difference)+'，请复核原单':'数量及金额一致 · '+money(ordered))
     break
    default:throw Error('未识别的采购记录。')
   }
  }
  return po
 }
 let log=[],po=replay([]),warn=''
 try{
  const saved=Ops.readJournal(key,'supply')
  if(saved){
   const parsed=JSON.parse(saved)
   po=replay(parsed)
   log=parsed
  }
 }catch{warn='缓存不可用，仅当前页面有效'}
 const active=()=>!!log.length&&!po.issue
 const button=(action,title,primary=false)=>`<button class="${primary?'cta':'odLink'}" type="button" data-po="${action}">${title}</button>`
 function sync(){
  const step=po.step,hold=active(),{sets}=calculate(po)
  if(hold&&batch.planned){batch.planned=false;invalidate();renderStep()}
  Ops.update({materialHold:hold,materialStage:step})
  const action=$('#schedule .millDecision .opAction')
  action.textContent=Ops.run?.dispatched()?'查看工单 →':hold?(step===2?'继续收料 →':step===3?'确认发料 →':'核对采购 →'):'确认排期 →'
  $('#schedule [data-supply]').textContent=hold?sets+' / 180 件 ↗':po.issue?'已发料 ↗':'核对齐套 ↗'
  $('#cost [data-supply]').textContent=log.length?['补正申请','待审核','采购收料','齐套发料','采购对账','采购记录'][step]+' ↗':'采购核料 ↗'
  $('#schedule .millPlan').classList.toggle('poBlocked',hold)
  renderMap()
 }
 function post(c){
  const append=[...log,c]
  po=replay(append)
  log=append
  if(!warn)try{sessionStorage.setItem(key,JSON.stringify(log))}catch{warn='本次操作未写入缓存，刷新前请先导出'}
  sync()
  show()
 }
 function summary(x){
  return `<div class="poGauge">
    <strong>${x.sets}<small> / 180 件</small></strong>
    <span>${po.issue?'已按套发料':x.sets===base?'可全部开裁':'当前可做'}</span></div>
    ${x.rows.map(r=>`<div class="poMaterial">
     <div class="odCap"><b>${r.name}</b><span>${r.ready} / ${r.need} ${r.unit}</span></div>
     <div class="poBar"><i style="flex:${r.opening}"></i><i style="flex:${r.good}"></i><i style="flex:${r.missing}"></i></div>
     <div class="odCap"><small>${r.missing?'缺 '+r.missing+' '+r.unit:'已齐套'}${r.rejected?' · 已退供 '+r.rejected+' '+r.unit:''}</small>
       <small>${r.rate} 元 / ${r.unit}</small></div>
    </div>`).join('')}
    <div class="odFigures">${po.step>1?`<div>采购核准额<b>${money(x.ordered)}</b></div>`:''}
     <div>${po.step>1?'合格应付':'预计采购'}<b>${money(po.step>1?x.payable:x.ordered)}</b></div></div>`
 }
 function instructions(x){
  const old=!eq(po.rates,rate())
  switch(po.step){
   case 0:return [po.rejected?'修正申请':'分配已有原料','首单已备 60 件，余下 180 件按单耗计算。急单另备料。已分配量按整米、整副录入。',
    `<div class="poGrid edit"><span>材料用量</span><span>可用库存</span><span>需采购</span>
     ${x.rows.map((r,i)=>`<label for="poHave${i}">${r.name}<small>${r.need} ${r.unit}</small></label><input inputmode="numeric" name="have${i}" id="poHave${i}" value="${r.opening}" maxlength="4"><output id="poLeft${i}">${r.missing} ${r.unit}</output>`).join('')}</div>
     <p class="odHint">${batch.planned?'提交后将撤回本轮排程交接和上架状态，已成交订单保留。':'提交后，排期要等仓库齐套发料才可确认。'}</p>`,
     button('request','提交核料 →',true)+button('cost','调整核价 ↗')]
   case 1:return ['审核采购申请',old?'核价页已有新单价。本单仍按提交价计算，退回可按新单价修正。':'按缺口采购，核对下单量与价格。刺绣及车缝按工序核算。',
    `<div class="odFigures">${x.rows.filter(r=>r.order).map(r=>`<div><span>${r.name}　${r.order} ${r.unit} × ${r.rate}</span><b>${money(r.order*r.rate)}</b></div>`).join('')}<div>合计<b>${money(x.ordered)}</b></div></div>`,
     button('approve','批准采购 →',true)+button('return','退回重核')]
   case 2:return ['第 '+(po.arrivals.length+1)+' 次到料验收','实收包含本次退供量。退供部分不计应付，由供应商原价补齐。',
    `<div class="poGrid"><span>剩余缺口</span><span>实收</span><span>退供</span>
     ${x.rows.map((r,i)=>r.missing?`<span>${r.name}<small>${r.missing} ${r.unit}</small></span>
      <input aria-label="${r.name}实收" name="receive${i}" inputmode="numeric" maxlength="4" value="${r.missing}">
      <input aria-label="${r.name}退供" name="reject${i}" inputmode="numeric" maxlength="4" value="0">`:'').join('')}</div>
     <div class="poProjected" role="status"></div>`,
     button('receive','验收入库 →',true)+button('partial','模拟短到与退供')]
   case 3:return ['齐套发料','三种材料已备齐，按工单发给生产团队。发料后才能确认主线排程。',
    `<div class="odFigures">${x.rows.map(r=>`<div>${r.name}<b>${r.need} ${r.unit}</b></div>`).join('')}</div>`,
    button('issue','发给生产 →',true)]
   case 4:return ['核对供应商账单','只核算新采购的合格到料，已计入用料成本。'+(po.difference?'上次账单差额 '+OrderBook.money(po.difference)+'，请核对。':''),
    `<label class="poLabel">账单金额（元）<input name="invoice" inputmode="decimal" maxlength="10" value="${(x.ordered+(po.difference||0)/100).toFixed(2)}"></label>`,
    button('settle','确认对账 →',true)+button(po.difference?'correct':'over',po.difference?'按原单更正':'模拟多收 ¥80')+button('schedule','先排期 ↗')]
   case 5:return ['本批原料已交接',x.ordered?'验收与账单一致，实际采购 '+money(x.ordered)+'。沿用本单锁定价，后续调价不改已核账金额。':'全部使用备料，无新增采购款。','',
    (Ops.run?.dispatched()?'<button type="button" class="cta" data-run-open="factory">查看工单 →</button>':button('schedule','进入排程 →',true))+
    (x.ordered?'<button class="odLink" data-cash-open="PO-YW01-01" type="button">核对付款 ↗</button>':'')+button('orders','查看履约 ↗')]
  }
 }

function exportSheet(x){
  const rows=[['YW-01 / 01','批次备料','180 件'],['材料','单位','需求','原有分配','订购','单价元','合格接收','累计退供','剩余缺口','应付元','已发料']]
  x.rows.forEach(r=>rows.push([r.name,r.unit,r.need,r.opening,r.order,r.rate,r.good,r.rejected,r.missing,r.good*r.rate,po.issue?r.need:0]))
  if(po.arrivals.length){
   rows.push([],['到料批次','材料','本次实收','退供','合格'])
   po.arrivals.forEach((a,i)=>x.rows.forEach((r,k)=>{
    if(a.received[k])rows.push([i+1,r.name,a.received[k],a.rejected[k],a.received[k]-a.rejected[k]])
   }))
  }
  rows.push([],['办理岗位','记录'],...po.trail)
  Studio.download('YW-01-首批核料.csv',rows.map(r=>r.map(t=>'"'+String(t)+'"').join(',')).join('\r\n'),'text/csv')
 }
 function show(){
  if(Ops.run?.beforeMaterials())return
  if(!po.step)po.rates=rate()
  const x=calculate(po),[title,desc,form,actions]=instructions(x)
  const route=x.rows.map(r=>[r.order,r.good,r.rejected,r.rate].join('-')).join('/')
  const handoff=po.step>=2&&x.ordered?practiceLink('material/'+route,'拟本机协作单 ↗','只带本批物料数量与核准单价'):''
  popup(`<div class="exerciseDesk orderDesk supplyDesk">
   <div class="odHeading">
    <div><span>YW-01　/　首批采购</span><h2 tabindex="-1">齐套核算</h2></div>
    <div class="odTools">${log.length?button('csv','下载核料单 ↓'):''}</div>
   </div>
   <div class="poSteps">${labels.map((s,i)=>`<span ${po.step===i?'aria-current="step"':''}>${s}</span>`).join('')}</div>
   <div class="odColumns"><aside id="poSets">${summary(x)}</aside>
    <form id="poForm" novalidate>
     <h3>${title}</h3><p>${desc}</p>${form}
     <div class="odActions">${actions}</div>
     <div id="poError" role="alert"></div>
    </form>
   </div>
   ${po.trail.length?`<details class="odTrail"><summary>采购记录 · ${po.trail.length}　<span>${po.trail.at(-1)[0]}</span></summary>
    <ol class="odHistory">${po.trail.map(([label,detail],i)=>`<li><span>${String(i+1).padStart(2,'0')}</span><div><b>${label}</b><small>${detail}</small></div></li>`).reverse().join('')}</ol></details>`:''}
   <div class="odFooter"><span>${warn||'模拟采购 · 仅在本标签页保留'}</span>${handoff}${button('directory','功能目录 ↗')}</div>
  </div>`)
  dialog.scrollTop=0
  g('.odHeading h2').focus({preventScroll:true})
  const root=g('.supplyDesk'),f=g('#poForm'),err=g('#poError')
  const input=name=>basics.map((_,i)=>read(f.elements[name+i]?.value??'0'))
  const entry=kind=>kind==='receive'?{kind,received:input('receive'),rejected:input('reject')}:
   kind==='request'?{kind,opening:input('have'),rates:rate()}:
   kind==='settle'?{kind,invoice:/^\d{1,6}(\.\d{1,2})?$/.test(f.elements.invoice.value)?Math.round(Number(f.elements.invoice.value)*100):NaN}:{kind}
  function paint(){
   err.textContent=''
   if(![0,2].includes(po.step))return
   const buying=po.step===0
   if(!buying)g('.poProjected').textContent=''
   const c=entry(buying?'request':'receive')
   try{
    const y=calculate(replay([...log,c]))
    if(buying){
     g('#poSets').innerHTML=summary(y)
     y.rows.forEach((r,i)=>g('#poLeft'+i).textContent=r.missing+' '+r.unit)
    }else g('.poProjected').textContent='本次合格 '+money(y.payable-x.payable)+' · 收货后可做 '+y.sets+' 件'
   }catch(e){
    if(buying)for(let i=0;i<3;i++)g('#poLeft'+i).textContent='—'
    err.textContent=e.message
   }
  }
  f.oninput=paint
  f.onsubmit=e=>{e.preventDefault();g('#poForm .cta').click()}
  if(po.step===2)paint()
  root.onclick=e=>{
   const kind=e.target.closest('[data-po]')?.dataset.po
   if(!kind||!root.isConnected)return
   if(kind==='directory')return Journey.openDirectory()
   if(kind==='orders')return OrderDesk.show()
   if(kind==='csv')return exportSheet(x)
   if(kind==='schedule'||kind==='cost'){dialog.close();return jump(kind)}
   if(kind==='partial'){
    let first=true
    x.rows.forEach((r,i)=>{
     if(!r.missing)return
     const count=first?Math.max(1,r.missing-20):r.missing
     f.elements['receive'+i].value=count
     f.elements['reject'+i].value=first?Math.min(count,5):0
     first=false
    })
    return paint()
   }
   if(kind==='over'||kind==='correct'){
    f.elements.invoice.value=(x.ordered+(kind==='over'?80:0)).toFixed(2)
    f.elements.invoice.focus()
    return paint()
   }
   try{post(entry(kind))}catch(e){err.textContent=e.message}
  }
 }
 document.addEventListener('click',e=>{if(e.target.closest('[data-supply]'))show()})
 function deepLink(){if(location.hash==='#materials')show()}
 window.addEventListener('load',deepLink)
 window.addEventListener('hashchange',deepLink)
 sync()
 function snapshot(){
  return {...calculate(po),step:po.step,issued:po.issue,rates:po.rates.slice(),log:po.trail.slice(),changed:log.length}
 }
 return {show,snapshot,journal:()=>log,replay,calculate,status:()=>log.length?['补正申请','待审核','正在收料','待发料','待对账','已核账'][po.step]:'核对用量'}
})()
