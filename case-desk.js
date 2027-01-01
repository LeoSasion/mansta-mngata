// Each task and branch has its own short-lived exercise. Nothing here mutates a live order.
function createCaseDesk(view,catalog,select,onChange){
 const {safe,download}=Studio
 const pane=view.querySelector('.caseDesk'),start=view.querySelector('.caseStart')
 const book=$('#caseBook'),sheet=$('#searchCase')
 const records=new Map()
 const labels={draft:'待作答',review:'待复核',redo:'已退回',done:'已记录'}
 const key=(item,b)=>item.id+'-'+(b?'B':'A')
 const value=(item,b)=>b?item.hold:item.ok
 const conclusion=(item,b)=>b?item.no:item.yes
 const mark=name=>`<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${name==='back'?'M20 12H4m7-7-7 7 7 7':name==='down'?'M12 3v12m-5-5 5 5 5-5M4 16v4h16v-4':'M4 12h16m-7-7 7 7-7 7'}"/></svg>`
 const back=text=>`<button class="cdBack" data-cd="back">${mark('back')}${text}</button>`
 let item,branch,mode,bookFilter='',fromList=false
 // One size-bounded record per sample. On reload use the current catalog and
 // questions, and discard stale answers if the underlying example has changed.
 const namespace='mngata.case.v1:'+location.pathname+':'
 const incoming=new Map()
 let serial=0,memoryOnly=false
 function signature(entry,b){
  const check=caseChecks.get(entry.title)
  return [entry.title,entry.source,entry.check,value(entry,b),conclusion(entry,b),check.question,check.answers[b],check.unit].join('\n')
 }
 function save(r){
  r.serial=++serial
  if(memoryOnly)return
  const {entry,...fields}=r
  try{sessionStorage.setItem(namespace+r.id,JSON.stringify({...fields,sample:signature(entry,r.b)}))}
  catch{memoryOnly=true}
 }
 function restore(){
  const loaded=[]
  try{
   for(const entry of catalog.values())for(const b of [0,1]){
    const id=key(entry,b),text=sessionStorage.getItem(namespace+id)
    if(!text)continue
    let row
    try{row=JSON.parse(text)}catch{continue}
    if(!row||row.sample!==signature(entry,b)||!Object.hasOwn(labels,row.state))continue
    const {answer,note,reason,lastNote='',state,from='',log}=row
    if(![answer,note,reason,lastNote,from].every(s=>typeof s==='string'&&s.length<=160)||
      !Number.isSafeInteger(row.serial)||row.serial<1||!Array.isArray(log)||
      !log.every(x=>typeof x==='string'&&x.length<512))continue
    if((state==='review'||state==='done')&&!validAnswer(caseChecks.get(entry.title),answer,b))continue
    loaded.push({id,entry,b,state,answer,note,reason,lastNote,from,log,serial:row.serial})
   }
  }catch{memoryOnly=true}
  for(const r of loaded.sort((a,b)=>a.serial-b.serial)){
   const prev=records.get(r.from)
   const links=prev&&caseChecks.get(prev.entry.title).links
   if(!prev||prev.state!=='done'||prev.b!==r.b||(links[prev.b]||links[0])!==r.entry.id)r.from=''
   serial=r.serial
   records.set(r.id,r)
  }
 }
 function validAnswer(check,answer,b){
  const correct=check.answers[b]
  return check.unit?answer.trim()!==''&&Number(answer)===Number(correct):answer===correct
 }
 restore()
 const carry=document.createElement('button')
 carry.className='cdCarry'
 carry.hidden=true
 view.querySelector('.caseCover').append(carry)
 function reference(id){
  const r=records.get(id)
  if(!r||r.state!=='done'||r.entry===item)return ''
  const c=caseChecks.get(r.entry.title)
  if((c.links[r.b]||c.links[0])!==item.id)return ''
  return `<small>上一岗参考　${r.id} · ${r.entry.owner}</small><b>${r.entry.title}　${safe(r.answer)}${c.unit||''}</b>
    ${r.note?`<span>${safe(r.note)}</span>`:''}<i>查看原记录 ↗</i>`
 }
 function showRow(id){
  const row=records.get(id)
  if(row){select(row.entry,row.b);open()}
 }
 carry.onclick=()=>showRow(carry.dataset.prev)
 function exercisePath(r){
  const route=[],seen=new Set()
  while(r&&!seen.has(r.id)){
   seen.add(r.id)
   route.unshift(r.id+' '+r.entry.title)
   r=records.get(r.from)
  }
  return route.length>1?['练习路径　'+route.join(' → ')]:[]
 }

 function update(){
  book.hidden=!records.size
  book.textContent='练习记录 '+records.size
  if(!item)return
  const id=key(item,branch),row=records.get(id)
  const prev=row?.from||incoming.get(id)||''
  carry.innerHTML=reference(prev)
  carry.hidden=!carry.innerHTML
  carry.dataset.prev=prev
  start.textContent=row?({draft:'继续作答',review:'去复核',redo:'修改交接',done:'查看记录'})[row.state]:'办理练习'
  start.insertAdjacentHTML('beforeend',mark('next'))
 }
 function hide(){
  mode=null;pane.hidden=true;pane.replaceChildren()
  view.classList.remove('inCaseDesk')
  if(fromList)sheet.classList.remove('showRecord')
  fromList=false
 }
 function close(){
  const target=fromList?book:start
  hide()
  target.focus({preventScroll:true})
  target.scrollIntoView({block:'nearest',behavior:'instant'})
  onChange()
 }
 function bind(entry,b){
  hide();item=entry;branch=b;update()
 }
 function focus(){
  pane.querySelector('h2')?.focus({preventScroll:true})
 }
 function display(kind,html){
  mode=kind
  view.classList.add('inCaseDesk')
  sheet.classList.add('showRecord')
  pane.hidden=false
  pane.innerHTML=html
  view.scrollTop=0
  update()
  focus()
  onChange()
 }
 function touch(r,event){
  if(event)r.log.push(event)
  records.delete(r.id)
  records.set(r.id,r)
  save(r)
 }
 function lines(entry,b){
  const r=records.get(key(entry,b))
  if(!r)return []
  return ['岗位练习　'+r.id+'　/　'+labels[r.state],...exercisePath(r),caseChecks.get(entry.title).question,
   ...r.log.map((text,i)=>String(i+1).padStart(2,'0')+'　'+text),
   ...(r.state==='draft'||r.state==='redo'?['当前草稿　'+(r.answer||'未填写'),r.note]:[]),'']
 }
 function recordText(r){
  const e=r.entry
  return [e.title+'　/　'+e.owner,e.source,value(e,r.b),e.check,conclusion(e,r.b),...lines(e,r.b)].join('\n')
 }
 function print(rows){
  download('岗位练习-'+(rows.length===1?rows[0].id:'汇总')+'.txt',
   '曼斯塔 x MNGATA　/　本地练习记录\n仅含合成样本，未提交业务操作。\n\n'+rows.map(recordText).join('\n'))
 }
 function showBook(){
  const all=[...records.values()].reverse()
  if(!all.length)return
  const rows=all.filter(r=>!bookFilter||r.state===bookFilter)
  const options=[['','全部'],['draft','待作答'],['review','待复核'],['redo','已退回'],['done','已记录']]
  display('book',`<div class="cdNav">${back(fromList?'任务列表':'返回样本')}<span>本次会话</span></div>
    <h2 tabindex="-1">练习记录</h2>
    <div class="cdFilters">${options.map(([id,label])=>`<button data-status="${id}" aria-pressed="${id===bookFilter}">${label} <small>${id?all.filter(r=>r.state===id).length:all.length}</small></button>`).join('')}</div>
    <div class="cdIndex">${rows.map(r=>`<button data-record-key="${r.id}"><small>${r.id}</small>
     <span>${r.entry.title}<small>${value(r.entry,r.b)}</small></span><b class="${r.state}">${labels[r.state]}</b>${mark('next')}</button>`).join('')||'<p>没有符合此状态的练习。切换到「全部」查看其他记录。</p>'}</div>
    <div class="cdBottom"><small>${memoryOnly?'缓存不可用，刷新前请下载。':'本标签页保留，刷新后可继续。'}</small><button data-cd="printAll" ${rows.length?'':'disabled'}>下载当前记录${mark('down')}</button></div>`)
 }
 function open(){
  if(!item)return
  const id=key(item,branch)
  if(!records.has(id))touch({id,entry:item,b:branch,state:'draft',answer:'',note:'',log:[],reason:'',from:incoming.get(id)||''})
  render(records.get(id))
 }
 function form(r,check){
  const {unit,question,answers}=check
  const order=(Number(item.id.slice(-2))+item.index)%2?[1,0]:[0,1]
  const field=unit?`<label class="cdNumber"><input aria-label="${question}" name="choice" type="number" step="any" required placeholder="输入数值" value="${safe(r.answer)}"><span>${unit}</span></label>`:
   `<div class="cdOptions">${order.map(n=>`<label><input type="radio" name="choice" value="${safe(answers[n])}" required ${r.answer===answers[n]?'checked':''}><span>${answers[n]}</span></label>`).join('')}</div>`
  return `<form class="cdForm">
   ${r.reason?`<p class="cdWarn">退回意见　${safe(r.reason)}</p>`:''}
   <fieldset><legend>${question}</legend>${field}</fieldset>
   <label class="cdNote">交接备注<input name="note" maxlength="120" autocomplete="off" value="${safe(r.note)}" placeholder="${r.reason?'请说明本次修改':'仅填模拟依据 · 本标签页保留或待补材料'}" ${r.reason?'required':''}></label>
   <p class="cdError" role="alert"></p>
   <div class="cdBottom"><button type="button" data-cd="book">练习记录</button>
    <button class="cdPrimary">${r.reason?'重新提交':'提交复核'}${mark('next')}</button></div>
  </form>`
 }
 // A completed exercise is a reference, never permission to post a live order.
 const desks=[
  ['stocktake','分码盘点','03-03 03-04 03-09 17-03'],
  ['supply','原料采购','11-04 11-05 11-07 16-01'],
  ['ledger','成交复盘','03-01 04-01 12-01 12-05 12-07 18-03 18-04'],
  ['reviews','反馈复核','04-05 09-02 09-04 09-09 09-10 17-02 17-05'],
  ['orders','订单履约','09-01 09-03 09-14 09-15 09-16 10-01 10-02 10-03 10-04 10-05 10-06 10-07 10-08 17-06']
 ]
 function follow(r){
  const desk=desks.find(([, ,ids])=>ids.split(' ').includes(r.entry.id))
  return desk?`<button data-case-desk="${desk[0]}">进入独立模拟 · ${desk[1]} ↗</button>`:''
 }
 function checked(r,check){
  const done=r.state==='done'
  const next=catalog.get(check.links[r.b]||check.links[0])
  return `<div class="cdSummary">
   <h3>${check.question}</h3><strong>${safe(r.answer)}${check.unit||''}</strong>
   ${r.note.trim()?'<p>'+safe(r.note)+'</p>':done?'':'<p>'+conclusion(item,branch)+'</p>'}
  </div>
  ${done?`<div class="cdFinal"><b>${branch?'已记录异常处理':'已记录交接意见'}</b><p>${conclusion(item,branch)}</p></div>
    <button class="cdRelated" data-related="${next.id}"><span>关联练习 · ${next.owner}</span><strong>${next.title}</strong>${mark('next')}</button>`:
   `<p class="cdVerdict">${branch?'复核异常处理意见，保留原样本状态。':'核对样本与交接内容，确认后记录本次练习。'}</p>
    <form class="cdReturn" hidden><label>退回原因<input name="why" required maxlength="120" placeholder="填写需要补充或修改的依据" autocomplete="off"></label>
     <div class="cdBottom"><button type="button" data-cd="cancel">取消</button><button class="cdPrimary">确认退回</button></div></form>`}
  <div class="cdBottom cdReview">${done?
    `<button data-cd="book">练习记录</button>${follow(r)}<button data-cd="print">下载记录${mark('down')}</button>`:
    `<button data-cd="reject">退回修改</button><button class="cdPrimary" data-cd="accept">${branch?'确认异常处理':'确认交接'}${mark('next')}</button>`}</div>`
 }
 function render(r){
  const check=caseChecks.get(item.title)
  const stage=r.state==='done'?2:r.state==='review'?1:0
  const previous=reference(r.from)
  const history=r.log.length?`<details class="cdLog"><summary>处理轨迹 · ${r.log.length}</summary><ol>${r.log.map(s=>`<li>${safe(s)}</li>`).join('')}</ol></details>`:''
  display('case',`<div class="cdNav">${back('查看样本')}<span>${item.owner}　${r.id}</span></div>
   <h2 tabindex="-1">${item.title}</h2>
   <ol class="cdSteps">${['经办','复核','留档'].map((s,i)=>`<li class="${i<=stage?'reached':''}" ${i===stage?'aria-current="step"':''}><i></i>${s}</li>`).join('')}</ol>
   <div class="cdSource"><b>${value(item,branch)}</b><span>${item.source}</span><p>${item.check}</p></div>
   ${previous?`<button class="cdCarry" data-prev="${safe(r.from)}">${previous}</button>`:''}
   ${stage?checked(r,check):form(r,check)}
   <div class="cdAux">${history}<button class="wsCaseLink" data-ws-open="${item.id}" data-variant="${branch}">带到岗位实操 ↗</button>${practiceLink('exercise/'+r.id,'在本机练习库继续'+mark('next'),'仅传递练习编号')}</div>`)
  const edit=pane.querySelector('.cdForm')
  if(edit){
   const error=edit.querySelector('.cdError')
   edit.oninput=()=>{
    const fields=new FormData(edit)
    r.answer=fields.get('choice')??''
    r.note=fields.get('note')
    save(r)
    error.textContent=''
   }
   edit.onsubmit=e=>{
    e.preventDefault()
    edit.oninput()
    if(!validAnswer(check,r.answer,branch)){
     error.textContent='请重新核对。'+item.check.replace(/。?$/,'。')
     edit.querySelector('input:checked,input[type=number]')?.focus()
     return
    }
    if(r.reason&&(!r.note.trim()||r.note.trim()===r.lastNote)){
     error.textContent='请在交接备注中写明本次补充或修改的内容。'
     edit.elements.note.focus()
     return
    }
    r.lastNote=r.note.trim()
    r.state='review'
    touch(r,(r.reason?'重新提交':'提交复核')+'　'+r.answer+(check.unit||'')+(r.note.trim()?'　'+r.note.trim():''))
    render(r)
   }
  }
  const reason=pane.querySelector('.cdReturn')
  if(reason){
   const input=reason.elements.why
   input.oninput=()=>input.setCustomValidity(input.value.trim()?'':'请写明退回原因。')
   reason.onsubmit=e=>{
    e.preventDefault()
    if(!input.value.trim())return
    r.reason=input.value.trim()
    r.state='redo'
    touch(r,'退回修改　'+r.reason)
    render(r)
   }
  }
 }
 pane.onclick=e=>{
  const btn=e.target.closest('button')
  if(!btn||btn.type==='submit'&&btn.form)return
  const {cd,status,recordKey,related}=btn.dataset
  if(status!=null){bookFilter=status;showBook();return}
  if(recordKey||btn.dataset.prev)return showRow(recordKey||btn.dataset.prev)
  if(related){
   const prev=records.get(key(item,branch)),target=catalog.get(related)
   const id=key(target,branch)
   if(prev.state==='done'&&!records.has(id))incoming.set(id,prev.id)
   select(target,branch)
   return
  }
  if(cd==='back'){close();return}
  if(cd==='book'){bookFilter='';showBook();return}
  if(cd==='printAll'){print([...records.values()].reverse().filter(r=>!bookFilter||r.state===bookFilter));return}
  const r=records.get(key(item,branch))
  if(!r)return
  if(cd==='print'){print([r]);return}
  if(r.state!=='review')return
  if(cd==='reject'||cd==='cancel'){
   const form=pane.querySelector('.cdReturn')
   form.hidden=cd==='cancel'
   pane.querySelector('.cdReview').hidden=!form.hidden
   if(!form.hidden)form.elements.why.focus()
   else pane.querySelector('[data-cd="reject"]').focus()
  }
  if(cd==='accept'){
   r.state='done'
   touch(r,branch?'异常处理意见已复核，未放行业务':'交接意见已复核，未执行业务')
   render(r)
  }
 }
 start.onclick=open
 book.onclick=()=>{
  if(sheet.classList.contains('noCases'))select(records.values().next().value.entry)
  fromList=!sheet.classList.contains('showRecord')&&matchMedia('(max-width:800px)').matches
  bookFilter=''
  showBook()
 }
 return {bind,hide,close,open,focus,lines,active:()=>!!mode}
}
