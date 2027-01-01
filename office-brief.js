(()=>{
 const U=OfficeUI,O=OfficeBook,P=OfficeProduct,B=SeasonBook
 const {one,money,e,fmt,btn,go,tag,ico,hint,actions,pair,values,split,panel,heading,select,area,form,row,empty,code,product,tabs,csv,page,command,submit,pane,dismiss,navigate}=U

 const Y=OfficeDaily
 const kpi=key=>Y.definitions.find(([k])=>k===key)||Y.definitions[0]
 const value=(k,v)=>kpi(k)[3]?fmt(v)+' 件':money(v)
 const signed=(k,v)=>(v>0?'+':'')+value(k,v)
 const scope=y=>y.min===y.day?'D'+P.pad(y.day):'D'+P.pad(y.min)+' – D'+P.pad(y.day)
 const dest=(n,d,key)=>'daily:'+n+':'+d+':'+key
 // A metric tab or export only changes the presentation of a selected
 // period. Keep one period per live ledger, including its historical cut.
 const periods=new WeakMap()
 function model(){
  const s=U.state,day=+U.path[2]||s.day,n=[0,1,3,7].includes(+U.path[1])?+U.path[1]:7
  const old=periods.get(s)
  if(old?.day===day&&old.n===n&&old.days===Y.view(s).days)return old
  const y=Y.range(s,day,n,old)
  y.tasks=U.pendingTasks(y.snapshot)
  periods.set(s,y)
  return y
 }
 const sign=v=>v<0?'out':''
 const chosen=()=>kpi(U.path[3])[0]
 const booked=y=>y.items.filter(x=>x.r.op!=='tick')
 function columns(y,k){
  const i=y.days.findIndex(v=>v.day===y.day)
  const start=Math.max(0,i-9),days=y.days.slice(start,i+1)
  const max=Math.max(1,...days.map(r=>Math.abs(r.d[k])))
  return `<div class="ofPulseChart"><div>${days.map(v=>{
   const amount=v.d[k],current=v.day===y.day,n=47*Math.abs(amount)/max
   return `<button type="button" data-of="pulseDay:${v.day}" class="${sign(amount)}" aria-pressed="${current}" aria-label="D${v.day}　${kpi(k)[1]}变动　${signed(k,amount)}" title="${signed(k,amount)}">
    <i style="height:${Math.max(.82,n)}%"></i><span>D${P.pad(v.day)}</span></button>`
  }).join('')}</div></div>`
 }
 command('pulseDay',([day])=>navigate(dest(1,day,chosen())))
 const docs=(list,k)=>list.map(({r,diff})=>row('proof:'+r.seq,'D'+r.day+'　#'+r.seq+'　'+e(r.label),O.roles[r.by]+'　'+e(r.detail),tag(signed(k,diff[k]),diff[k]<0?'hot':'lime'))).join('')
 const explained=(y,k,id=0)=>y.items.filter(v=>v.diff[k]&&(!id||v.r.id===id))
 command('deltaBook',([id])=>{
  const y=model(),k=chosen(),list=explained(y,k,+id)
  const details=+id?product(y.snapshot.cards[id-1]):''
  const total=B.sum(list.map(v=>v.diff[k]))
  pane(kpi(k)[1]+'变化',details+hint(kpi(k)[2])+pair(scope(y),signed(k,total))+
    (docs(list,k)||hint('期间没有影响该指标的记账操作。')),'逐笔跟踪　/　'+list.length+' 笔','wide')
 })
 const selector=(y,k)=>`<div class="ofDayMetrics">${Y.definitions.map(([key,name])=>
  btn('go:'+dest(y.n,y.day,key),`<small>${name}</small><b>${signed(key,y.diff[key])}</b><small>期末 ${value(key,y.after[key])}</small>`,'ofPulseChoice '+sign(y.diff[key]),'aria-pressed="'+(key===k)+'"')).join('')}</div>`
 const alerts=(y,items)=>items.slice(0,6).map(r=>row('go:'+r.to,e(r.title),code(r.card)+' · '+O.roles[r.who]+' · '+e(r.detail),tag(r.late?'逾期 '+r.late+' 天':r.urgent?'优先':'办理',r.urgent?'hot':'sky'))).join('')
 function brief(){
  const s=U.state,y=model(),key=chosen(),k=kpi(key),late=y.day!==s.day
  const controls=actions(btn('briefCSV','明细 CSV'),btn('issueBrief',ico('save')+'生成日报','main'))
  const pickDay=select('截止营业日','end',y.days.map(r=>[r.day,'D'+P.pad(r.day)+(r.day===s.day?' · 今天':'')]).reverse(),y.day,'data-day-end')
  const filters=actions(tabs([[1,'当天'],[3,'近 3 天'],[7,'近 7 天'],[0,'开业至今']],y.n,'spanBrief'),pickDay,
   late?go('daily','回到今天 →','flat'):go('analysis:all','渠道贡献 ↗','flat'))
  const amount=y.diff[key]
  const panelLeft=`<div class="ofDayStage"><div>
    <small>${scope(y)}　/　${k[1]}变动</small><b class="${sign(amount)}">${signed(key,amount)}</b>
    <span>期初 ${value(key,y.before[key])}　→　期末 ${value(key,y.after[key])}</span>
    ${hint(k[2])}${btn('deltaBook:0','核对明细 ↗','flat')}</div>
   <div><span>每日变动　/　截至 D${P.pad(y.day)}</span>${columns(y,key)}</div></div>`
  const rows=y.rows.slice().sort((a,b)=>Math.abs(b.diff[key])-Math.abs(a.diff[key]))
  const todo=y.tasks,urgent=todo.filter(t=>t.urgent)
  const sub=late?hint('查看历史截面。点击任务打开的是当前账套里的原业务。'):''
  return heading('经营日报','第 '+P.pad(y.day)+' 个营业日　/　'+booked(y).length+' 笔业务',controls)+filters+
   panelLeft+selector(y,key)+
   split(panel('按款批核对',rows.map(r=>row('deltaBook:'+r.id,product(y.snapshot.cards[r.id-1]),r.count+' 笔经办',tag(signed(key,r.diff[key]),r.diff[key]<0?'hot':r.diff[key]?'lime':''))).join('')||hint('期间没有款批业务。'),tag(k[1],'sky')),
    panel('期末待办与风险',sub+(alerts(y,urgent.length?urgent:todo)||empty('暂无待办。')),
     late?btn('clock:'+y.end,'当时快照 ↗','flat'):go('dispatch','按岗分派 ↗','flat')),'equal')
 }
 page('daily',brief,()=>{
  const selected=one('[data-day-end]')
  selected.addEventListener('change',()=>navigate(dest(model().n,Number(selected.value),chosen())))
  const bar=one('.ofDayMetrics'),active=one('.ofPulseChoice[aria-pressed=true]')
  if(active&&bar.scrollWidth>bar.clientWidth)bar.scrollLeft=active.offsetLeft-bar.offsetLeft-12
 })
 command('spanBrief',([n])=>navigate(dest(n,model().day,chosen())))
 command('briefCSV',()=>{
  const y=model()
  csv('经营日报-'+y.min+'-'+y.day,[['营业日','凭证','款号','岗位','业务',...Y.definitions.map(r=>r[1]+'变动'+(r[3]?' 件':' 元'))],
   ...booked(y).map(({r,diff})=>[r.day,r.seq,r.id?code(y.snapshot.cards[r.id-1]):'',O.role(r.by),r.label,
    ...Y.definitions.map(([k,,,unit])=>unit?diff[k]:diff[k]/100)])])
 })
 const formData=(y,note,company)=>{
  const tasks=y.tasks,amt=y.diff
  return `<!doctype html><html lang="zh-CN"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
   <title>经营日报 · ${scope(y)} · 曼斯塔</title><style>
    *{box-sizing:border-box}body{margin:auto;background:#edf3f9;color:#0f2437;font:15px/1.65 "Microsoft YaHei",sans-serif;max-width:1040px}
    main{background:white;padding:4vw}header{color:white;background:#0a1c2a;padding:clamp(18px,3vw,46px);border-left:5px solid #dfef08}
    header b{color:#f0fa30;font-size:15px}h1{font-size:clamp(26px,5vw,44px);margin:.3em 0}h2{font-size:20px;margin:1.35em 0 .52em}p{overflow-wrap:anywhere;margin:.2em 0}
    article{display:grid;grid-template-columns:repeat(auto-fit,minmax(131px,1fr));gap:12px;margin:1.7em 0}
    article div{padding:1em;background:#eef5fa}article b{display:block;font-size:20px;font-variant-numeric:tabular-nums}
    section{overflow:auto}table{width:100%;border-collapse:collapse;white-space:nowrap}td,th{border-bottom:1px solid #dae3ed;padding:.43em .62em;text-align:right;font-variant-numeric:tabular-nums}
    td:first-child,th:first-child{text-align:left}li{break-inside:avoid;margin-bottom:.35em}small{display:block;color:#455f76;margin-top:1.2em}
    @media print{body,main{background:white;font-size:10pt;padding:0}header{background:white;padding:6pt;color:#111}header b{color:#142637}h1{font-size:19pt}h2{font-size:12pt;margin:.75em 0 .25em}article{margin:.75em 0;grid-template-columns:repeat(4,1fr)}article b{font-size:13pt}article div{padding:4pt}tr{break-inside:avoid}td,th{padding:.25em}}
   </style><main><header><b>曼斯塔 × MNGATA　/　本机模拟</b><h1>经营日报　${scope(y)}</h1><p>${e(company)}　/　截至凭证 #${y.end}　/　${booked(y).length} 笔业务</p></header>
    <article>${Y.definitions.slice(0,4).map(([k,name])=>`<div>${name}变动<b>${signed(k,amt[k])}</b>期末 ${value(k,y.after[k])}</div>`).join('')}</article>
    <p>${e(note)}</p>
    <h2>各款批本期变动</h2><section><table><thead><tr><th>款批</th><th>净销</th><th>贡献</th><th>现金</th><th>可售</th></tr></thead><tbody>
    ${y.rows.map(v=>`<tr><td>${code(y.snapshot.cards[v.id-1])}</td>${Y.keys.slice(0,4).map(k=>`<td>${signed(k,v.diff[k])}</td>`).join('')}</tr>`).join('')}
    </tbody></table></section><h2>库存与收付</h2>
    <p>期末锁库 ${y.after.locked} 件　/　库存货值 ${money(y.after.value)}　/　待收 ${money(y.after.receivable)}　/　待付 ${money(y.after.payable)}</p>
    <h2>待处理 ${tasks.length} 项　/　优先 ${tasks.filter(t=>t.urgent).length} 项</h2><ol>
    ${tasks.slice(0,8).map(t=>`<li>${code(t.card)}　${O.roles[t.who]} · ${e(t.title)}　${e(t.detail)}</li>`).join('')}</ol>
    <small>仅用于本机原型演练。净销按已结订单确认，现金按已查回的收付入账。库存货值含锁库、在途与隔离。待办按优先级列出前八项。</small>
    </main></html>`
 }
 command('issueBrief',()=>{
  const y=model(),tasks=y.tasks,n=tasks.filter(t=>t.urgent).length
  const note=n?'优先复核 '+n+' 项业务。先看'+tasks[0].title+'，由'+O.roles[tasks[0].who]+'接手。':'暂无优先异常，核对期末库存和未清单据。'
  pane('经营日报　'+scope(y),values(Y.keys.slice(0,4).map(k=>[kpi(k)[1]+'变动',signed(k,y.diff[k])]))+
   form('issueBrief',area('交接意见','note',note,3,240)+hint('保存可离线打开、打印的 HTML 快照。仅下载到本机，不向外发送。'),'下载日报 ↓'),
    '本机演练　/　快照 #'+y.end)
 })
 submit('issueBrief',f=>{
  const y=model()
  Studio.download('经营日报-D'+y.min+'-D'+y.day+'.html',formData(y,f.v('note'),U.bookName()),'text/html')
  dismiss()
 })
})()
