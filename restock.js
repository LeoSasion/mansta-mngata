// The seasonal reorder is a separate, in-memory scenario. Match the complete
// allocation and BOM, even if two different quotes add up to the same total.
const Restock=(()=>{
 const ledger=new Map()
 const sum=(list,key)=>list.reduce((v,r)=>v+r[key],0)
 const money=n=>'¥'+n.toLocaleString('zh-CN',{maximumFractionDigits:2})
 const count=r=>r.received-r.held+r.passed
 const missing=r=>r.order-r.received
 const waiting=r=>r.held-r.passed
 const states=['物料与排期','到货点收','质检放行','验收记录']
 const totals=lot=>{
  const {lines}=lot
  const received=sum(lines,'received'),held=sum(lines,'held'),passed=sum(lines,'passed')
  return {received,held,passed,missing:lot.qty-received,pending:held-passed,good:received-held+passed}
 }
 function current(rows,uplift){
  const {budget,cap,lead,cost}=Ops.s,parts=Ops.materials()
  const key=JSON.stringify([budget,cap,lead,cost,uplift,parts,rows.map(r=>r.order)])
  const active=()=>ledger.get(key)
  const qty=sum(rows,'order')
  const label=()=>active()?states[active().step]+' →':'核料排期 →'
  function start(back,apply){
   if(!qty)return
   if(!active())ledger.set(key,{
    id:'YW-01-R'+String(ledger.size+1).padStart(2,'0'),budget,cap,lead,cost,parts,qty,uplift,step:0,delay:0,daily:cap,adjustments:[],
    lines:rows.filter(r=>r.order).map(({id,color,size,order})=>({id,color,size,order,received:order,held:0,passed:0}))
   })
   present(active(),back,apply)
  }
  const signed=active()?.step===3?active():null
  const delivered=r=>signed&&r.order?count(signed.lines.find(x=>x.id===r.id)):r.order
  return {label,start,signed,delivered}
 }
 function issue(lot){
  const {daily,delay,qty,lead}=lot
  const finish=delay+Math.ceil(qty/daily)
  const gap=Math.max(0,qty-Math.max(0,lead-delay)*daily)
  return {finish,gap}
 }
 function save(lot){
  const header=['模拟追单号','颜色','尺码','计划件数','签收件数','初检隔离','复检放行','短到待补','仍隔离','可售入库','单件成本','入库成本','销售强度%','预算','日产能','等料天数','完工日','到货日','数据性质']
  const body=lot.lines.map(r=>[lot.id,r.color,r.size,r.order,r.received,r.held,r.passed,missing(r),waiting(r),count(r),lot.cost,(count(r)*lot.cost).toFixed(2),lot.uplift,lot.budget,lot.daily,lot.delay,'D+'+issue(lot).finish,'D+'+lot.lead,'模拟验收'])
  Studio.download(lot.id+'-分码验收.csv',[header,...body].map(r=>r.join(',')).join('\r\n'),'text/csv')
 }
 // A same-day recount only accepts the unresolved pieces on the signed receipt.
 // Enter deltas without mutating that receipt until all rows have passed validation.
 function supplement(lot,back,apply){
  const outstanding=lot.lines.filter(r=>missing(r)||waiting(r))
  const before=totals(lot)
  const input=(r,k,label,max)=>`<input type="number" min="0" max="${max}" step="1" required value="0" inputmode="numeric" data-field="${k}" aria-label="${r.color} ${r.size} ${label}" ${max?'':'disabled'}>`
  popup(`<div class="exerciseDesk allocationDesk roDesk roRecount">
   <div class="labHeading"><span>${lot.id}　/　D+${lot.lead} 同日补录 · 第 ${lot.adjustments.length+1} 次</span>
    <h2 tabindex="-1">剩下的 ${lot.qty-before.good} 件，能补入多少？</h2></div>
   <form id="roChange" novalidate>
    <div class="roGrid">
     <div class="roLine roHeader"><span>款色码</span><span>补到</span><span>新隔离</span><span>原件放行</span><span>新增入库</span></div>
     ${outstanding.map(r=>`<div class="roLine" data-sku="${r.id}">
       <strong>${r.color} ${r.size}<small>短 ${missing(r)} · 隔 ${waiting(r)}</small></strong>
       ${input(r,'added','新增签收',missing(r))}
       ${input(r,'hold','补到中新增隔离',missing(r))}
       ${input(r,'release','原隔离复检通过',waiting(r))}
       <b>0</b>
     </div>`).join('')}
    </div>
    <div class="lotDetail"><div id="roVerdict" role="status"></div>
     <p>只填本次新增量。补到数含新隔离件。原件放行只算此前隔离、本次复检合格的件数，新隔离件请在下一轮复检。</p>
    </div>
    <div class="lotFoot"><button class="studioLink" type="button" id="roDismiss">← 返回验收单</button>
     <button type="submit" class="cta" id="roPost">确认本次补录 →</button></div>
   </form></div>`)
  dialog.scrollTop=0
  $('.roRecount h2').focus({preventScroll:true})
  const form=$('#roChange'),rows=$$('.roRecount [data-sku]'),verdict=$('#roVerdict')
  function preview(){
   let gain=0,added=0,error=''
   const changes=outstanding.map((r,i)=>{
    const [received,hold,release]=rows[i].querySelectorAll('input')
    hold.max=received.validity.valid?received.valueAsNumber:0
    const a=received.valueAsNumber,h=hold.valueAsNumber,p=release.valueAsNumber
    const valid=[received,hold,release].every(el=>el.validity.valid)
    if(!valid)error='补到不得超过短到，新隔离不得超过补到，放行不得超过原隔离。'
    const net=a-h+p
    rows[i].querySelector('b').textContent=valid?'+'+net:'—'
    gain+=net
    added+=a
    return {r,a,h,p,net}
   })
   if(!error&&!added&&!gain)error='填入补到或复检通过的件数。'
   verdict.textContent=error||`新增入库 ${gain} 件　·　累计放行 ${before.good+gain} 件　·　仍待处理 ${lot.qty-before.good-gain} 件`
   verdict.classList.toggle('lotGap',!!error)
   $('#roPost').disabled=!!error
   return error?null:changes
  }
  form.oninput=preview
  form.onsubmit=e=>{
   e.preventDefault()
   const changes=preview()
   if(!changes)return
   const number=lot.adjustments.length+1
   const record=[]
   for(const {r,a,h,p,net} of changes){
    if(!a&&!p)continue
    r.received+=a
    r.held+=h
    r.passed+=p
    record.push([lot.id,'D+'+lot.lead,number,r.color,r.size,a,h,p,net,missing(r),waiting(r),count(r)])
   }
   lot.adjustments.push(record)
   apply()
   present(lot,back,apply)
  }
  $('#roDismiss').onclick=()=>present(lot,back,apply)
  preview()
 }
 function actions(lot,short,pending){
  const details=lot.lines.map(r=>[r.id,r.order,missing(r),waiting(r)].join('-')).join('/')
  const rounds=lot.adjustments.length
  const due=short+pending
  return `<div class="roAfter">
   ${due?`<button type="button" id="roFollow">补收与复检 · ${due} 件 →</button>`:'<b>本批全部入库</b>'}
   ${rounds?`<button type="button" id="roJournal">补录明细 · ${rounds} 次 ↓</button>`:''}
   ${practiceLink('receipt/'+details,'拟本机协作单 ↗','仅传递各规格的分配量、短到和隔离数量')}
  </div>`
 }
 function present(lot,back,apply){
  const {qty,parts,cost,lead,lines,step}=lot
  const amount=qty*cost
  const summary=(pairs)=>`<div class="lotScope">${pairs.map(([label,text,warn])=>`<div class="${warn?'lotGap':''}"><span>${label}</span><b>${text}</b></div>`).join('')}</div>`
  const {received,held,good,pending,missing:short}=totals(lot)
  const metrics=step===0
   ?[['追单数量',qty+' 件'],['占用预算',money(amount)],['可用余额',money(lot.budget-amount)],['约定到货','D+'+lead]]
   :[['计划交付',qty+' 件'],[step===1?'约定到货':'实收',step===1?'D+'+lead:received+' 件'],[step===1?'单件成本':'短到待补',step===1?money(cost):short+' 件',step>1&&short],[step===1?'预留金额':'初检隔离',step===1?money(amount):held+' 件',step>1&&held]]
  const field=(r,k,limit,title)=>`<input type="number" min="0" step="1" max="${limit}" required inputmode="numeric" data-field="${k}" value="${r[k]}" aria-label="${r.color} ${r.size} ${title}">`
  function schedule(){
   return `<div class="roBuild">
    <div class="roBill"><h3>沿用物料核价<span>${money(cost)} / 件</span></h3>
    ${parts.map(r=>`<div style="--share:${100*r.rate*r.amount/cost}%">
      <strong>${r.name}</strong><span>${r.amount*qty} ${r.unit} × ${money(r.rate)}</span><b>${money(r.amount*qty*r.rate)}</b>
     </div>`).join('')}</div>
    <div class="roSchedule"><h3>追单可用产线<span>上限 ${lot.cap} 件 / 天</span></h3>
     <div id="roTimeline" aria-label="每日生产量"></div>
     <div class="roTuning">
      <label>等料天数<input id="roDelay" type="number" min="0" max="${lead}" value="${lot.delay}" required inputmode="numeric"></label>
      <label>日产件数<input id="roDaily" type="number" min="1" max="${lot.cap}" value="${lot.daily}" required inputmode="numeric"></label>
     </div>
    </div></div>`
  }
  function check(){
   const labels=step===1?['计划','签收','隔离','初检合格']:step===2?['初检合格','隔离','复检通过','可放行']:['计划','短到','仍隔离','入库']
   return `<div class="roGrid">
     <div class="roLine roHeader"><span>款色码</span>${labels.map(x=>`<span>${x}</span>`).join('')}</div>
     ${lines.map(r=>`<div class="roLine" data-sku="${r.id}">
       <strong><i class="lotSwatch color${Math.floor(r.id/4)}"></i>${r.color} ${r.size}</strong>
       ${(step===1?[r.order,field(r,'received',r.order,'签收'),field(r,'held',r.received,'隔离')]
        :step===2?[r.received-r.held,r.held,r.held?field(r,'passed',r.held,'复检通过'):0]
        :[r.order,missing(r),waiting(r)]).map(x=>`<span>${x}</span>`).join('')}
       <b>${count(r)}</b></div>`).join('')}
    </div>`
  }
  popup(`<div class="exerciseDesk allocationDesk roDesk">
   <div class="labHeading"><span>${lot.id}　/　季中追单 · 模拟</span><h2 tabindex="-1">${['这批货，能按时交吗？','逐色逐码，核对到货。','复检后，多少件能放行？',good+' 件转入可售库存。'][step]}</h2></div>
   <ol class="roSteps">${states.map((v,i)=>`<li class="${i<step?'past':''}" ${i===step?'aria-current="step"':''}>${v}</li>`).join('')}</ol>
   ${summary(metrics)}
   <form id="roForm" novalidate>
    ${step===0?schedule():check()}
    <div class="lotDetail"><div id="roVerdict" role="status"></div>
     <p>${['按独立产线测算，完工后在约定日到仓。首单排期保持不变。','签收包含隔离件。少到的先挂账，超出订货数须单独核实。','仅填已经复检合格的件数。确认后，短到和隔离件均不计入可售库存。','原建议量仍保留，曲线按验收放行量计算。刷新后本次模拟记录会清空。'][step]}</p>
    </div>
    ${step===3?actions(lot,short,pending):''}
    <div class="lotFoot">
     <button type="button" class="studioLink" id="roBack">← ${step===1?'调整排期':step===2?'修改点收':'分码明细'}</button>
     ${step===3?' <button type="button" class="studioLink" id="roExport">下载验收单 ↓</button>':''}
     <button type="submit" class="cta" id="roNext">${['确认模拟排期','提交质检','确认模拟入库','查看库存曲线'][step]} →</button>
    </div>
   </form></div>`)
  dialog.scrollTop=0
  $('.roDesk h2').focus({preventScroll:true})
  const form=$('#roForm'),verdict=$('#roVerdict')
  const group=$$('.roLine[data-sku]')
  const number=el=>el.validity.valid?el.valueAsNumber:null
  function read(){
   let error='',message=''
   if(step===0){
    const delay=number($('#roDelay')),daily=number($('#roDaily'))
    if(delay==null||daily==null)error=`等料填 0–${lead} 天，日产填 1–${lot.cap} 件，均为整数。`
    else {
     Object.assign(lot,{delay,daily})
     const {gap,finish}=issue(lot)
     if(gap)error=`到期还差 ${gap} 件，预计 D+${finish} 完工。请调整齐料或产能。`
     else message=`D+${delay+1} 开工　→　D+${finish} 完工　·　${finish===lead?'按期交付':'提前 '+(lead-finish)+' 天完工'}`
    }
    $('#roTimeline').innerHTML=Array.from({length:lead},(_,i)=>{
     const made=delay===null||daily===null||i<delay?0:Math.max(0,Math.min(daily,qty-(i-delay)*daily))
     return `<div style="--level:${made*100/lot.cap}%"><b>${made||'–'}</b><i></i><span>${i+1}</span></div>`
    }).join('')
   }else if(step<3){
    group.forEach((el,i)=>{
     const r=lines[i]
     if(step===1){
      const n=number(el.querySelector('[data-field=received]'))
      el.querySelector('[data-field=held]').max=n??0
     }
     const controls=Array.from(el.querySelectorAll('input'))
     const invalid=controls.some(input=>!input.validity.valid)
     const next={...r}
     if(invalid)error=step===1?'请填写非负整数，签收不超过计划，隔离不超过签收。':'复检通过数需为整数，且不能超过初检隔离数。'
     else {
      for(const input of controls)next[input.dataset.field]=number(input)
      if(next.held!==r.held || next.received!==r.received)next.passed=0
      Object.assign(r,next)
     }
     el.querySelector('b').textContent=invalid?'—':step===1?r.received-r.held:count(r)
    })
    const m=totals(lot)
    message=step===1?`签收 ${m.received} 件　·　短到 ${m.missing} 件　·　初检合格 ${m.received-m.held} 件`:`可入库 ${m.good} 件　·　仍隔离 ${m.pending} 件　·　入库成本 ${money(m.good*cost)}`
   }else message=`入库成本 ${money(good*cost)}　·　短到 ${short} 件　·　仍隔离 ${pending} 件`
   verdict.replaceChildren()
   if(error)verdict.textContent=error
   else for(const text of message.split('　·　')){
    const part=document.createElement('span')
    part.textContent=text
    verdict.append(part)
   }
   verdict.classList.toggle('lotGap',!!error)
   $('#roNext').disabled=!!error
   return !error
  }
  function move(i){lot.step=i;present(lot,back,apply)}
  form.oninput=read
  form.onsubmit=e=>{
   e.preventDefault()
   if(!read())return
   if(step===3){back();$('#lotOpen').click();return}
   lot.step++
   if(lot.step===3)apply()
   present(lot,back,apply)
  }
  if(step===3){
   $('#roExport').onclick=()=>save(lot)
   if($('#roFollow'))$('#roFollow').onclick=()=>supplement(lot,back,apply)
   if($('#roJournal'))$('#roJournal').onclick=()=>Studio.download(lot.id+'-同日补录.csv',
    ['模拟追单号,到货日,补录次序,颜色,尺码,补到,新增隔离,原件放行,新增入库,短到待补,仍隔离,本规格累计入库',...lot.adjustments.flat().map(r=>r.join(','))].join('\r\n'),'text/csv')
  }
  $('#roBack').onclick=()=>step===0||step===3?back():move(step-1)
  read()
 }
 return {current}
})()
