// Common controls for the work order, dispatch and bank desks.
const PilotUI=(()=>{
 const btn=(key,title,main=false)=>`<button type="button" data-pilot="${key}" class="${main?'cta':'odLink'}">${title}</button>`
 const submit=(title,code='')=>`<button id="pilotSubmit" type="submit" class="cta" data-submit="${code}">${title} →</button>`
 const pair=(k,v)=>`<div><span>${k}</span><b>${v}</b></div>`
 const input=(label,name,value,mode='numeric')=>`<label>${label}<input autocomplete="off" maxlength="12" inputmode="${mode}" name="${name}" value="${value}"></label>`
 const ack=(title,name='confirm')=>`<label class="odAck"><input type="checkbox" name="${name}">${title}</label>`
 const actions=html=>`<div class="odActions">${html}</div><div id="odError" role="alert"></div>`
 function mount(html,handle){
  popup(`<div class="exerciseDesk orderDesk pilotDesk">${html}</div>`)
  dialog.scrollTop=0
  const root=content.firstElementChild,form=root.querySelector('form'),error=root.querySelector('#odError')
  const title=root.querySelector('h2')
  if(title){title.tabIndex=-1;title.focus({preventScroll:true})}
  const get=name=>form.elements.namedItem(name)
  const n=name=>/^\d{1,8}$/.test(get(name).value)?Number(get(name).value):NaN
  const read={get,n,tick:name=>!!get(name)?.checked,root,form,error}
  function work(key){
   if(!root.isConnected)return
   if(error)error.textContent=''
   try{handle(key,read)}
   catch(e){
    if(!error||!error.isConnected)throw e
    error.textContent=e.message
    error.scrollIntoView({block:'nearest',behavior:'instant'})
   }
  }
  root.onclick=e=>{
   const b=e.target.closest('[data-pilot]')
   if(b)work(b.dataset.pilot)
  }
  if(form){
   form.oninput=e=>{
    if(error)error.textContent=''
    const ack=get('confirm')
    if(ack&&e.target!==ack&&!['reason','proof'].includes(e.target.name))ack.checked=false
   }
   form.onsubmit=e=>{e.preventDefault();work(root.querySelector('#pilotSubmit')?.dataset.submit||'submit')}
  }
  return read
 }
 function csv(name,rows){
  Studio.download('YW-01-'+name+'.csv',rows.map(row=>row.map(x=>'"'+String(x).replaceAll('"','""')+'"').join(',')).join('\r\n'),'text/csv')
 }
 function history(rows,label='查看办理记录'){
  if(!rows.length)return ''
  return `<details class="odTrail"><summary>${label} · ${rows.length}<span>${rows.at(-1)[0]}</span></summary>
   <ol class="odHistory">${rows.map(([title,desc],i)=>`<li><span>${String(i+1).padStart(2,'0')}</span><div><b>${title}</b><small>${desc}</small></div></li>`).reverse().join('')}</ol></details>`
 }
 return {mount,btn,submit,input,pair,actions,ack,history,csv}
})()
const CashDesk=(()=>{
 const {mount,btn,submit,input,pair,actions,ack,history,csv}=PilotUI
 const money=OrderBook.money
 const names={review:'待复核',checking:'待回查',unknown:'回执未明',posted:'已入账',failed:'未入账',rejected:'已退回'}
 const key='mngata.cash.v1:'+location.pathname
 const projected=()=>{
  const po=SupplyDesk.snapshot(),book=OrderDesk.snapshot()
  const docs=book.orders.filter(o=>o.state==='closed').map(o=>({id:o.id,ref:o.ref,due:o.due,party:o.due<0?'平台补扣':'平台结款'}))
  if(po.step===5&&po.ordered)docs.unshift({ref:'PO-YW01-01',id:0,due:-100*po.ordered,party:'原料供应商'})
  return docs
 }
 let log=[],warn='',blocked=false
 try{
  const data=JSON.parse(Ops.readJournal(key,'cash')||'[]')
  CashBook.replay(projected(),data)
  log=data
 }catch{
  warn='无法核对本次收付记录，请在新标签页独立演练。'
  blocked=true
 }
 const summary=()=>({...CashBook.replay(projected(),log),blocked,changed:log.length})
 function send(change){
  if(blocked)throw Error(warn)
  if(change.type==='propose'&&Ops.run?.started()){
   const owner=Ops.run.cycles().find(r=>r.state.cash.rows.some(x=>x.serial===change.serial))
   if(owner)throw Error('此流水号已登记于 '+owner.base.key+'，请按原流水回查。')
  }
  const next=[...log,change]
  CashBook.replay(projected(),next)
  log=next
  try{sessionStorage.setItem(key,JSON.stringify(log))}catch{warn='最新流水只在本页有效，请先导出。'}
  document.dispatchEvent(new Event('cashchange'))
  show(change.ref)
 }
 const amount=s=>/^\d{1,9}(\.\d{1,2})?$/.test(s)?Math.round(+s*100):NaN
 function line(d,book){
  const p=d.pending
  const head=(title,note,fields,controls)=>`<h3>${title}</h3><p>${note}</p>${fields}${actions(controls)}`
  if(!d.left)return head(d.due?'本单已核销':'本单无收付','已核对账单和模拟资金流水。收支与已结贡献分别记录。',
   `<div class="odSlip">${d.ref}　/　${money(d.due)}</div>`,book.open?btn('next','核对下一笔 →',true):btn('summary','查看经营复盘 →',true))
  const title=d.sign===1?'收款':'付款'
  if(!p){
   let k=book.rows.length+1
   const serial=i=>'SIM-'+String(i).padStart(4,'0')
   const later=Ops.run?.started()?Ops.run.cycles():[]
   const used=new Set([...book.rows,...later.flatMap(row=>row.state.cash.rows)].map(r=>r.serial))
   while(used.has(serial(k)))k++
   return head('登记'+title,'核对本次实际金额。可以分笔登记，同一流水只处理一次。',`<div class="odFields">
    <label>资金方向<select name="side"><option value="1" ${d.sign>0?'selected':''}>收款</option><option value="-1" ${d.sign<0?'selected':''}>付款</option></select></label>
    ${input('本次金额（元）','amount',(d.left/100).toFixed(2),'decimal')}</div>
    ${input('模拟流水号','serial',serial(k),'text')}<p id="cashLeft" class="odCalc" aria-live="polite"></p>`,
    submit('交财务复核','propose')+(d.left>1?btn('split',d.sign>0?'本次收一半':'本次付一半'):''))
  }
  const slip=`<div class="odSlip">${p.serial}　/　${title}　${money(p.amount)}</div>`
  if(p.status==='review')return head('复核'+title,'请按原单核对资金方向和金额。通过后仍需按流水回查。',slip+
   ack('已核对原单、方向与金额'),submit('通过并送核','send')+btn('reject','退回经办'))
  return head(names[p.status],p.status==='unknown'?'结果未明，仍按本流水查询。当前未记收支，不能重复登记。':'正在等待模拟回执，此时不计入已收付。',slip,
   submit('查到入账回执','confirm')+(p.status==='checking'?btn('unknown','模拟回执超时'):'')+btn('failed','查明未入账')+
    (p.status==='unknown'?practiceLink('cashcheck/'+[d.ref,p.serial,d.sign*d.left,p.amount].join('/'),'拟本机核对单 ↗','只传模拟原单、流水和待核金额'):''))
 }
 function show(ref='',scope='all'){
  const book=summary(),all=book.docs,visible=all.filter(d=>scope!=='open'||d.left)
  const d=visible.find(x=>x.ref===ref)||visible.find(x=>x.pending)||visible.find(x=>x.left)||visible.at(-1)
  const moves=(d?.moves||[]).map(p=>[p.serial+'　·　'+names[p.status],(p.sign>0?'收款 ':'付款 ')+money(p.amount)])
  const header=`<div class="odHeading"><div><span>财务　/　模拟流水</span><h2>收付核销</h2></div>
   <div class="odTools">${all.length?btn('csv','导出对账单 ↓'):''}<button class="odLink" data-run-open="hub">整款进度 ↗</button></div></div>
   <div class="odMetrics">${pair('未收',money(book.receivable))}${pair('未付',money(book.payable))}${pair('已收 / 已付',money(book.received)+' / '+money(book.spent))}${pair('本轮净收付',money(book.net))}</div>`
  const chooser=`<div class="odCap"><b>核账原单 · ${visible.length}</b>${book.open&&book.open<all.length?btn('filter',scope==='open'?'显示全部':'仅看未核销'):''}</div>
   <div class="rcDocs">${visible.map(x=>`<button data-pilot="doc:${x.ref}" type="button" aria-pressed="${x===d}"><span>${x.party}<small>${x.ref}</small></span>
    <span>${money(x.due)}<small>${x.pending?names[x.pending.status]:x.left?'剩余 '+money(x.left):'已核销'}</small></span></button>`).join('')}</div>`
  const body=d?`<aside>${chooser}<div class="odFigures">
    ${pair(d.sign<0?'原单应付':'原单应收',money(Math.abs(d.due)))}${pair('已核销',money(d.paid))}${pair('尚余',money(d.left))}</div>
    ${btn('source','查看原单 ↗')}</aside>
    <form id="odForm" novalidate><div class="odCap"><strong>${d.ref}</strong><span>${d.party}</span></div>${line(d,book)}</form>`:
    `<aside class="rcEmpty"></aside><section><h3>等候原单核账</h3><p>采购验收、对账完成后形成应付；销售订单结算后，按净额收款或补扣。</p>
    <div class="odActions"><button class="cta" data-supply>查看首批采购 →</button><button class="odLink" data-order-open="ledger">成交复盘 ↗</button></div></section>`
  const ui=mount(`<div class="rcCash">${header}<div class="odColumns">${body}</div>
   ${history(moves,'本单流水')}<div class="odFooter"><span>${warn||'只核对首单采购与平台结款，不重复扣成本。模拟流水不连接银行。'}</span>
   <button class="odLink" data-supply>采购核账 ↗</button><button class="odLink" data-order-open="ledger">成交复盘 ↗</button></div></div>`,(key,{get,tick})=>{
    if(key.startsWith('doc:'))return show(key.slice(4),scope)
    if(key==='source')return d.id?OrderDesk.show(d.id):SupplyDesk.show()
    if(key==='next')return show()
    if(key==='filter')return show('',scope==='open'?'all':'open')
    if(key==='summary'){
     if(Ops.run.started())return Ops.run.hub()
     dialog.close();jump('cockpit',{task:true});return Ops.ledgerView()
    }
    if(key==='split'){
     get('amount').value=(Math.floor(d.left/2)/100).toFixed(2)
     get('amount').dispatchEvent(new Event('input',{bubbles:true}))
     return
    }
    if(key==='csv')return csv('收付核销',[
     ['核账原单','类别','应收正数应付负数（元）','已核销（元）','待核销（元）'],
     ...book.docs.map(x=>[x.ref,x.party,x.due/100,x.paid/100,x.left/100]),[],
     ['模拟流水','关联原单','方向','金额（元）','核销状态'],
     ...book.rows.map(x=>[x.serial,x.ref,x.sign>0?'收':'付',x.amount/100,names[x.status]])])
    const c={ref:d.ref,due:d.due,type:key,id:d.pending?.id}
    if(key==='propose')Object.assign(c,{amount:amount(get('amount').value),sign:+get('side').value,id:book.rows.length+1,serial:get('serial').value.trim().toUpperCase()})
    if(key==='send')c.confirm=tick('confirm')
    send(c)
   })
  if(ui.form&&ui.get('amount')){
   const calc=()=>{
    const value=amount(ui.get('amount').value)
    ui.root.querySelector('#cashLeft').textContent=value>0&&value<=d.left?'确认回执后还差 '+money(d.left-value):'请核对金额'
   }
   ui.form.addEventListener('input',calc);calc()
  }
 }
 document.addEventListener('click',e=>{
  const b=e.target.closest('[data-cash-open]')
  if(b)show(b.dataset.cashOpen)
 })
 function deep(){if(location.hash==='#cash')show()}
 addEventListener('load',deep);addEventListener('hashchange',deep)
 return {show,summary,journal:()=>log}
})()
