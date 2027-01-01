(()=>{
 const U=OfficeUI,O=OfficeBook,D=OfficeData,P=OfficeProduct,B=SeasonBook
 const {one,all,money,sizes,e,asInt,btn,go,tag,ico,hint,actions,values,split,title,panel,grid,input,number,select,area,table,form,row,empty,code,product,set,csv,formBox,matrix,page,command,submit,watch,step,pane,ask,post,navigate,selected}=U
 const {noStyle,specLabel,trail,head,linkList,continueCard,rootHint}=U

 const {lines,suppliers,qtyLabel,qty}=P
 const pool=()=>U.state.cards.filter(c=>c.purchase)
 const toDay=(d,label='推进到')=>btn('runTo:'+d,ico('calendar')+label+' D'+d)
 command('runTo',([d])=>{
  const awaiting=U.pendingTasks().filter(t=>t.until&&t.until<+d&&t.until>=U.state.day)
  ask('推进到 D'+d+'？',hint('当前 D'+U.state.day+'。所有款批共用营业日。推进后会释放已排产能，业务仍需人工办理。')+
   (awaiting.length?hint(awaiting.length+' 项待办将超过时限。'+awaiting.slice(0,3).map(t=>e(t.title)).join('、'),true):''),'确认推进',()=>post('tick',{until:+d},0))
 })
 function breakdown(c,q){
  const costs=q.rows.map(r=>[r.name,r.amount]).concat([['工费',q.n*q.labour]])
  const stages=costs.map(([name,n],j)=>`<span style="width:${100*n/q.total}%" title="${name} · ${money(n)}"></span>`).join('')
  const items=table(['物料','用量','单价','金额'],q.rows.map((r,i)=>[r.name,qtyLabel(r.count,i),money(i<2?r.rate:r.rate/100)+(i<2?'/米':'/件'),money(r.amount)]))
  return values([['单件',money(q.unit)],['整批',money(q.total)],['预算差额',money(c.d.budget-q.total),q.risk?'warm':'lime']])+
   `<div class="ofSegments" aria-label="用料和工费占比">${stages}</div>`+items+
   values([['物料合计',money(q.material)],['工费 × '+q.n,money(q.labour*q.n)],['分摊差额',money(q.round)]],'ledger')+
   hint('按成衣整批委托，采购物料已包含在单件成本里。入库时登记一次应付。')
 }
 function bomTable(c,q){
  return title('各码单耗　/　含损耗')+table(['尺码',...q.rows.map(r=>r.name)],q.use.map((us,j)=>[sizes[j]+' × '+c.d.lots[j],...us.map(qtyLabel)]))
 }
 const compareAt=(c,k)=>{
  const q=P.quote(c.d,k),s=U.state
  let plan=null
  try{plan=P.recommendations(s,{...c,purchase:q,expected:s.day+q.vendor.days})[0]}catch{}
  return {...q,plan}
 }
 function offered(c){
  const s=U.state,quotes=suppliers.map((_,i)=>compareAt(c,i))
  const allowed=quotes.filter(q=>!q.risk)
  const best=allowed.sort((a,b)=>(a.plan?.late??365)-(b.plan?.late??365)||a.total-b.total)[0]||quotes[0]
  const current=quotes[+U.path[2]]||best
  const list=quotes.map(q=>{
   const projected=q.plan?'D'+q.plan.end+' 完工'+(q.plan.late?' · 晚 '+q.plan.late+' 天':''):'待定'
   const active=current===q,ok=q===best&&!q.risk
   return btn('quote:'+c.id+':'+q.v,
    `<span><b>${q.vendor.name}</b>${ok?tag('建议','lime'):''}<small>起订 ${q.vendor.minimum} 件　D${s.day+q.vendor.days} 备齐</small></span>
    <strong>${money(q.total)}<small class="${q.risk||q.plan?.late?'warm':''}">${q.risk||projected}</small></strong>`,
    'ofOffer','aria-pressed="'+active+'"')
  }).join('')
  const extra=actions(btn('reason:replan:'+c.id,'回版房调整','flat'),go('content:'+c.id,'并行准备素材 ↗','flat'))
  return split(panel('比价与交期',list+hint('按当前产能试排，优先满足交期，再比较整批成本。')+extra+U.supplierHistory(current.v),tag(qty(c)+' 件'))+
   panel('委托范围',product(c)+hint(specLabel(c.d))+matrix([['订单',c.d.lots]])+bomTable(c,current)),
   panel(current.vendor.name+'　/　委托成本',breakdown(c,current)+U.budgetSpace(c,current.total)+
    (current.risk?hint(current.risk+'。请调整订单或换厂。',true):actions(btn('request:'+c.id+':'+current.v,'提报采购 →','main'))),btn('bom:'+c.id+':'+current.v,'物料单 ↓','flat'))+
    panel('采购记录',trail(c,['seal','reject','request','replan','create'])))
 }
 command('quote',([id,k])=>navigate('supply:'+id+':'+k,true,false))
 command('request',([id,v])=>post('request',{vendor:+v},+id,'supply:'+id))
 command('bom',([id,k])=>{
  const c=U.state.cards[id-1],q=P.quote(c.d,+k)
  csv(code(c)+'-物料单',[
   [code(c),c.d.name,'V'+c.rev,q.vendor.name,qty(c)+' 件'],
   ['物料','用量','单位','金额（元）',...sizes.map(s=>s+' 单耗')],
   ...q.rows.map((r,i)=>[r.name,r.count,r.unit,r.amount/100,...q.use.map(v=>v[i])]),
   ['工费',q.n,'件',q.n*q.labour/100],['分摊取整','','',q.round/100],['整批合计','','',q.total/100]])
 })
 function collect(c){
  const q=c.purchase,s=U.state,wait=P.short(c),full=P.isReady(c)
  const meters=q.rows.map((r,i)=>{
   const ok=c.material[i],bad=c.bad[i]
   return `<div class="ofGauge"><div><b>${r.name}</b><span>${qtyLabel(ok,i)} / ${qtyLabel(r.count,i)}</span></div>
     <div class="ofRatio"><i style="--value:${100*ok/r.count}%"></i></div>
     <div><small>${bad?'累计退供 '+qtyLabel(bad,i):'无退供'}</small>${wait[i]?tag('缺 '+qtyLabel(wait[i],i),'hot'):tag('到齐','lime')}</div></div>`
  }).join('')
  const eta='D'+c.expected
  const due=full?'D'+c.readyDay+' 到齐':c.expected<s.day?'逾期 '+(s.day-c.expected)+' 天':'预计 '+eta
  const start=full?go('plan:'+c.id,c.plan?'进入生产 →':'安排产能 →','main'):c.po?go('supplier:'+c.id,'按通知收货 →','main'):btn('roll:'+c.id,'登记到料 →','main')
  return panel('到料追踪',meters+actions(go('making:'+c.id+':cloth','逐卷验布'+(OfficeMaking.dueRolls(s,c).length?' · 待检':'')),c.production?go('stock:'+c.id,'成衣库存','main'):start,!full?go('plan:'+c.id,c.plan?'核对预排':'先预排工位'):'',(!c.po||full)?go('supplier:'+c.id,'工厂协同 ↗','flat'):'',btn('memo:'+c.id,'交接留言','flat')),
    tag(due,full?'lime':c.expected<s.day?'hot':'sky'))
 }
 function materials(){
  const s=U.state,candidates=s.cards.filter(c=>c.sealed).sort((a,b)=>Number(!!a.production)-Number(!!b.production)||Number(!!P.isReady(a))-Number(!!P.isReady(b))||a.d.due-b.d.due)
  const c=selected()||candidates[0]||s.cards[0]
  if(!c)return noStyle()
  const top=head(c,'supply',actions(btn('summaryBOM','合并备料'),go('recovery'+(c.purchase?':'+c.id:''),'供货差异'),go('intake:factory','到料导入'),go('budget','采购额度','flat')),s.cards)
  if(!c.sealed||c.retired&&!c.purchase)return top+rootHint(c)
  if(c.stage==='cost')return top+offered(c)
  const q=c.request
  return top+split((c.stage==='quote'?panel('采购复核',product(c)+hint('预计 D'+(s.day+q.vendor.days)+' 备齐，承诺 D'+c.d.due+' 交付。')+
   U.budgetSpace(c,q.total)+actions(btn('approve:'+c.id,'签发委托 →','main',OfficeBudget.extra(s,c,q.total)?.error?'disabled':''),btn('reason:reject:'+c.id,'退回重选')),tag('经营主管','sky')):collect(c))+
   panel('操作记录',trail(c,['approve','arrival','plan','request','reject','replan'],8),go('log:'+c.id,'全部 ↗','flat')),
   panel(q.vendor.name+'　/　委托 '+q.n+' 件',breakdown(c,q)+bomTable(c,q),btn('bom:'+c.id+':'+q.v,'物料单 ↓','flat'))+
   panel('关联环节',actions(linkList(c,['design','content','plan','stock','cash']))))
 }
 page('supply',materials)
 command('approve',([id])=>{
  const c=U.state.cards[id-1],q=c.request
  ask('签发生产委托？',product(c)+hint(q.vendor.name+'　/　'+q.n+' 件　/　'+money(q.total))+
   hint('签发后冻结版型及本批用量。仅本机模拟，无对外发送。'),'确认签发',()=>post('approve',{},+id,'supply:'+id))
 })
 const shortQty=(n,i)=>i<2?n/100:n
 const quantities=(f,key)=>[f.amount(key+0),f.amount(key+1),f.n(key+2),f.n(key+3)]
 const notified=(c,no)=>no?c.po.docs[+no-1]:null
 const onSheet=(c,no)=>notified(c,no)?.qty||P.short(c)
 command('roll',([id,no])=>{
  const s=U.state,c=s.cards[id-1],doc=notified(c,no),missing=onSheet(c,no)
  P.must(!c.po||doc?.state==='road','请选择待验收通知。')
  const fields=c.purchase.rows.map((r,i)=>`<div class="ofReceipt">
    <span><b>${r.name}</b><small>未收 ${qtyLabel(missing[i],i)}</small></span>
    ${input('实到 · '+(i<2?'米':'件'),'a'+i,shortQty(missing[i],i),i<2?'decimal':'numeric',!missing[i]?'readonly':'')}
    ${input('退供 · '+(i<2?'米':'件'),'b'+i,0,i<2?'decimal':'numeric',!missing[i]?'readonly':'')}
    </div>`).join('')
  pane('验收到料',form('receiveRoll:'+id+(no?':'+no:''),input('模拟到料单号','roll',doc?.roll||O.unique(s,'roll'),'',doc?'readonly':'')+
   actions(btn('loadRoll:'+id+':all','全部到齐'),btn('loadRoll:'+id+':short','模拟短到'),btn('loadRoll:'+id+':bad','含不良退供'))+
   fields+'<div class="ofRemain"></div>','确认验收','roll'),code(c)+'　/　'+c.purchase.vendor.name)
 })
 command('loadRoll',([id,opt])=>{
  const counts=onSheet(U.state.cards[id-1],formBox().dataset.submitOf.split(':')[2]),i=counts.findIndex(n=>n>0),reduce=Math.min(counts[i],i<2?2500:6)
  const d={}
  counts.forEach((n,k)=>{
   d['a'+k]=shortQty(k===i&&opt==='short'?Math.max(0,n-Math.min(reduce,Math.ceil(n/3))):n,k)
   d['b'+k]=shortQty(k===i&&opt==='bad'?reduce:0,k)
  })
  set(formBox(),d)
 })
 watch('roll',(f,h)=>{
  const [,id,n]=h.dataset.submitOf.split(':'),c=U.state.cards[id-1],wait=onSheet(c,n)
  const a=quantities(f,'a'),b=quantities(f,'b'),s=U.state
  const invalid=!P.vector(a)||!P.vector(b)||a.some((n,i)=>n>wait[i]||b[i]>n)||!B.sum(a)
  const result=wait.map((n,i)=>n-a[i]+b[i]).map((n,i)=>n?c.purchase.rows[i].name+' '+qtyLabel(n,i):'').filter(Boolean)
  const gap=c.plan&&c.plan.slots[0].day<s.day
  one('.ofRemain',h).innerHTML=invalid?hint('核对数量。退供不能超过本次实到，实到不能超过未收量。',true):result.length?hint('仍需补到　'+result.join(' · '),true):
   n&&P.short(c).some((q,i)=>q>wait[i])?hint('该张通知可核平，其他批次仍待到料。'):
   hint('验收后物料齐套。'+(gap?'原开工日早于到齐日，需重新排期。':'可以进入生产准备。'))
 })
 submit('receiveRoll',(f,[id,no])=>post('arrival',{arrived:quantities(f,'a'),bad:quantities(f,'b'),roll:f.v('roll').toUpperCase()},+id,no?'supplier:'+id:continueCard(+id)))
 function mergedRows(){
  const totals=new Map()
  for(const c of pool().filter(c=>!P.isReady(c))){
   c.purchase.rows.forEach((r,i)=>{
    const k=c.purchase.vendor.name+'　/　'+r.name
    if(!totals.has(k))totals.set(k,{k,i,wait:0,bad:0,links:[]})
    const x=totals.get(k)
    if(!P.short(c)[i])return
    x.wait+=P.short(c)[i];x.bad+=c.bad[i];x.links.push(c)
   })
  }
  return [...totals.values()].filter(x=>x.wait)
 }
 command('summaryBOM',()=>{
  const rows=mergedRows()
  pane('跨款待料',rows.length?table(['工厂与物料','缺口','历史退供','款批'],rows.map(x=>[x.k,qtyLabel(x.wait,x.i),qtyLabel(x.bad,x.i),x.links.map(c=>go('supply:'+c.id,code(c),'flat')).join('<br>')]))+
   actions(btn('collectCsv','导出催料单','main')):empty('已签委托的物料均已到齐。'),'集采视图　/　按工厂与品项合并','wide')
 })
 command('collectCsv',()=>csv('催料清单',[['工厂与物料','待补','累计退供','关联款批'],...mergedRows().map(x=>[x.k,qtyLabel(x.wait,x.i),qtyLabel(x.bad,x.i),x.links.map(code).join(' ')])]))
 const planable=c=>['buy','first'].includes(c.stage)
 const summary=p=>'D'+p.slots[0].day+' — D'+p.end+'　'+lines[p.line][1]
 const outdated=(p,c)=>c.stage==='buy'&&p.slots[0].day<U.state.day
 const schedule=(p,c)=>hint(summary(p)+'　'+(outdated(p,c)?'已错过开工日，齐套后需改排':p.late?'计划晚交 '+p.late+' 天':'计划交付 D'+c.d.due),!!p.late||outdated(p,c))+
   `<div class="ofMiniBars">${p.slots.map(({day,n})=>`<span><i style="--pct:${100*n/lines[p.line][2]}%"></i><b>${n}</b><small>D${day}</small></span>`).join('')}</div>`
 const allBooked=(s,line,day)=>s.cards.flatMap(c=>{
  const item=c.plan?.line===line?c.plan.slots.find(v=>v.day===day):null
  return item?[{n:item.n,load:item.load,c}]:[]
 }).concat(OfficeDecision.holds(s,line,day),OfficeDelay.bookings(s,line,day))
 function calendar(c){
  const s=U.state,day=s.day,first=Math.max(1,Math.min(357,asInt(U.path[2])||day-1))
  const ds=Array.from({length:9},(_,n)=>n+first)
  const fl=(k,name)=>go('plan:'+c.id+':'+Math.min(357,Math.max(1,k)),name,'quiet')
  const grid=lines.map(([letter,label,cap],line)=>{
   return `<div class="ofMachine"><b>${letter}　${label}</b><small>${cap} 件 / 日</small></div>`+
    ds.map(d=>{
     const available=P.available(s,line,d),full=!available,assigned=allBooked(s,line,d),on=assigned.some(t=>t.c===c)
     const tags=assigned.map(({n,c:x,m,load,range,rescue})=>`<span style="--sw:${P.colors[x.d.tone][2]}" class="${x===c?'key':''}">${m||range?'拟 ':rescue?'转 ':''}${x.d.code} · ${n}${load>n?' 占 '+load:''}</span>`).join('')
     return `<button type="button" data-of="slot:${c.id}:${line}:${d}" data-today="${day===d}" class="ofSlot ${on?'on':''}" data-slot="${line}:${d}" aria-label="${label} D${d} 余 ${available} 件">
      <div>${tags||'<small>空闲</small>'}</div>
      <small>${full?'满产':'余 '+available}</small>
      <i style="--load:${100-100*available/cap}%"></i></button>`
    }).join('')
  }).join('')
  return panel('三组产能　/　D'+first+' – D'+ds.at(-1),
   `<div class="ofCalendar"><div><strong>班组</strong>${ds.map(x=>`<strong class="${day===x?'lime':x===c.d.due?'warm':''}">D${P.pad(x)}${day===x?' 今天':x===c.d.due?' 交付':''}</strong>`).join('')}${grid}</div></div>`+
    hint('每格显示预排件数和剩余产能。'+(planable(c)?'点击日期可试排本款，拖动下方工单到空位也可以。':'点击班次可查占用的工单。')),
    actions(fl(first-8,'←'),fl(day-1,'今天'),fl(first+8,'→'),btn('slotsCsv','排程表 ↓','flat')))
 }
 command('slotsCsv',()=>{
  const s=U.state
  const rs=pool().flatMap(c=>(c.plan?.slots||[]).map(({day,n})=>[day,lines[c.plan.line][1],code(c),n,P.available(s,c.plan.line,day),P.isReady(c)?'已齐':'待料',c.d.due,c.plan.late]))
  csv('排程表',[['营业日','班组','款批','已排','组内剩余','物料','承诺','预计晚交'],...rs.sort((a,b)=>a[0]-b[0])])
 })
 function stagePanel(c){
  const day=U.state.day,q=qty(c),p=c.plan,done=P.packed(c),pending=c.repair
  const status=`<div class="ofRunProgress">
   <div style="width:${100*(done-pending)/q}%"></div><i style="width:${100*pending/q}%"></i>
   </div>`+values([['合格',(done-pending)+' 件','lime'],['返修',pending+' 件',pending?'warm':''],['待报',q-done+' 件']])
  const title=tag(D.status(c),'sky')
  let action='',note=''
  if(c.stage==='buy'){
   note=P.short(c).map((n,i)=>n?c.purchase.rows[i].name+' 尚缺 '+qtyLabel(n,i):'').filter(Boolean).join('　')
   action=go('supply:'+c.id,'登记到料 →','main')
  }else if(c.stage==='first'){
   if(!p)action=btn('assignLine:'+c.id,'排定工单 →','main')
   else if(day<p.slots[0].day)action=toDay(p.slots[0].day,'到开工日')
   else if(OfficeMaking.dueRolls(U.state,c).length)action=go('making:'+c.id+':cloth','完成验布 →','main')
   else action=btn('measure:'+c.id,'首件确认 →','main')
  }else if(c.stage==='adjust'){
   note='已停线。'+c.measurements.at(-1).errors.join('、')
   action=btn('reason:adjust:'+c.id,'登记整改 →','main')
  }else if(['sew','inspect'].includes(c.stage)){
   const max=P.releasable(U.state,c),slot=P.dateSlot(c)
   note=max?'截至今天还可报工 '+max+' 件。':''
   if(!c.room&&max)action+=btn('output:'+c.id,'登记报工 →','main')
   if(!c.room&&pending)action+=btn('repair:'+c.id,'复验返修件',max?'':'main')
   if(!max&&slot)action+=toDay(slot.day,'下个生产日')
  }else if(c.stage==='inbound')action=go('stock:'+c.id,'验收成衣 →','main')
  else if(c.production)action=go('stock:'+c.id,'查看入库 →')
  if(c.room||c.stage==='sew')action+=go('floor:'+c.id,c.room?'查看扎单 →':'裁剪分扎 ↗',c.room?'main':'')
  const draggable=planable(c)
  return panel('工单进展',`<div class="ofDrag" ${draggable?'draggable="true" data-plan="'+c.id+'"':''}>${product(c)}${draggable?'<small>⠿ 可拖动</small>':tag('计划 '+q+' 件')}</div>`+
   status+(p?schedule(p,c):hint('尚未占用产能，预计最早 D'+P.firstDay(U.state,c)+' 开工。'))+
   (note?hint(note,c.stage==='adjust'||c.stage==='buy'):'')+actions(action,draggable&&(p||c.stage==='buy')?btn('assignLine:'+c.id,p?'改排':'预排产能'):'',go('supply:'+c.id,'查物料 ↗','flat')),title)
 }
 const alternatives=c=>panel('可选排期',P.recommendations(U.state,c).map(p=>row('assignLine:'+c.id+':'+p.line+':'+p.start,
   lines[p.line][1]+' · D'+p.end+' 完成',p.slots.length+' 个班次　'+p.slots.map(v=>v.n).join(' + ')+' 件',p.late?tag('晚 '+p.late+' 天','hot'):tag('可按期','lime'))).join('')||hint('当前没有可用班次。',true),tag('交付 D'+c.d.due))
 function schedulePage(){
  const s=U.state,all=pool().sort((a,b)=>Number(!!a.production)-Number(!!b.production)||a.d.due-b.d.due)
  const c=selected()||all[0]||s.cards[0]
  if(!c)return noStyle()
  const top=head(c,'plan',go('making:'+c.id,'工序与验布')+btn('day',ico('calendar')+'推进日期'),all)
  if(!c.purchase)return top+rootHint(c)+(all.length?panel('在排工单',all.map(x=>row('go:plan:'+x.id,product(x),D.status(x))).join('')):'')
  const open=all.filter(v=>!v.production&&v.id!==c.id)
  const other=open.length?panel('其他工单',open.map(x=>row('go:plan:'+x.id,product(x),x.plan?summary(x.plan):'待排　D'+x.d.due,D.status(x))).join('')):''
  const record=panel('车间记录',trail(c,['first','plan','adjust','report','repair','receive','arrival',...Object.keys(OfficeWorkshop.signature),...Object.keys(OfficeMaking.signature)],7),go('log:'+c.id,'历史 ↗','flat'))
  return top+calendar(c)+split(stagePanel(c)+other,(planable(c)?alternatives(c):'')+record)
 }
 function drag(){
  const el=one('.ofDrag[draggable]')
  if(!el)return
  el.addEventListener('dragstart',ev=>{
   ev.dataTransfer.setData('text/plain','plan:'+el.dataset.plan)
   ev.dataTransfer.effectAllowed='move'
   el.classList.add('dragging')
  })
  el.addEventListener('dragend',()=>el.classList.remove('dragging'))
  for(const slot of all('[data-slot]')){
   slot.addEventListener('dragover',ev=>{if(el.classList.contains('dragging')){ev.preventDefault();slot.classList.add('drop')}})
   slot.addEventListener('dragleave',()=>slot.classList.remove('drop'))
   slot.addEventListener('drop',ev=>{
    ev.preventDefault();slot.classList.remove('drop')
    if(ev.dataTransfer.getData('text/plain')==='plan:'+el.dataset.plan)slot.click()
   })
  }
 }
 page('plan',schedulePage,drag)
 command('slot',([id,k,d])=>{
  const s=U.state,c=s.cards[id-1],entries=allBooked(s,+k,+d),earliest=P.firstDay(s,c)
  if(planable(c)&&!entries.length&&+d>=earliest)return step('assignLine',[id,k,d])
  pane(lines[k][1]+'　D'+d,values([['日产',lines[k][2]+' 件'],['剩余',P.available(s,+k,+d)+' 件']])+
   entries.map(({n,c,m,load,range,rescue})=>row('go:'+(rescue?OfficeDelay.route(rescue):m?OfficeCouncil.route(m):range?OfficeSeason.route(range):'plan:'+c.id),product(c),rescue?'外发转线 · '+OfficeDelay.ref(rescue):m?'产销会暂留 · '+OfficeCouncil.ref(m):range?'上市波段暂留 · '+OfficeSeason.ref(range):P.isReady(c)?'已齐套':'预排',n+' 件'+(load>n?' · 占 '+load+' 标准位':''))).join('')+
   (planable(c)?+d>=earliest?btn('assignLine:'+id+':'+k+':'+d,'从本日试排 '+code(c),'main'):hint('当前款最早 D'+earliest+' 可开工。'):'')+
   (d>s.day?actions(toDay(+d)):''),'产能占用　/　'+entries.length+' 个款批')
 })
 command('assignLine',([id,line,start])=>{
  const c=U.state.cards[id-1],best=P.recommendations(U.state,c)[0]
  pane(c.plan?'调整排程':'试排生产',product(c)+
   form('plan:'+id,grid(select('生产组','line',lines.map(r=>r[0]+' · '+r[1]),line??best?.line)+number('起排日 D','day',start||P.firstDay(U.state,c)))+
   (c.plan?hint('原计划　'+summary(c.plan)):'')+'<div class="ofSlotsPreview"></div>'+
   area('排程说明 · 改排或晚交必填','note','',2,80),'确认排程','plan'),code(c)+'　/　'+qty(c)+' 件')
 })
 watch('plan',(f,h)=>{
  const id=h.dataset.submitOf.split(':')[1],c=U.state.cards[id-1],dest=one('.ofSlotsPreview',h)
  try{
   const p=P.propose(U.state,c,f.n('line'),f.n('day'))
   dest.innerHTML=schedule(p,c)+hint('按空余产能拆分工单，已有工单不会被覆盖。')
  }catch(err){dest.innerHTML=hint(e(err.message),true)}
 })
 submit('plan',(f,[id])=>post('plan',{line:f.n('line'),start:f.n('day'),note:f.v('note')},+id,'plan:'+id+':'+Math.max(1,f.n('day')-1)))
 for(const op of ['output','repair']){
  const fix=op==='repair'
  command(op,([id])=>{
   const c=U.state.cards[id-1],max=fix?c.repair:P.releasable(U.state,c)
   pane(fix?'返修复验':'本次报工',product(c)+
    form(op+':'+id,grid(number(fix?'复检件数':'完工件数','qty',max)+number(fix?'仍不合格':'其中需返修','bad',0))+
    '<div class="ofReportPreview"></div>'+hint(fix?'复验合格才会放行入库。':'最多 '+max+' 件。返修数量包含在本次完工数内。'),fix?'提交复验':'确认报工','report'),code(c)+'　/　D'+U.state.day)
  })
  submit(op,(f,[id])=>post(fix?'repair':'report',{qty:f.n('qty'),[fix?'failed':'bad']:f.n('bad')},+id,continueCard(+id)))
 }
 watch('report',(f,h)=>{
  const [op,id]=h.dataset.submitOf.split(':'),c=U.state.cards[id-1],fix=op==='repair'
  const max=fix?c.repair:P.releasable(U.state,c),q=f.n('qty'),b=f.n('bad')
  one('.ofReportPreview',h).innerHTML=B.int(q,1,max)&&B.int(b,0,q)?
   values([['本次通过',q-b+' 件'],['累计待修',(c.repair+b-(fix?q:0))+' 件'],['待报',qty(c)-P.packed(c)-(fix?0:q)+' 件']]):hint('可办理 1 至 '+max+' 件，不良数量不能超过实际数量。',true)
 })
})()
