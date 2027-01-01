// One dialog for the workbench, process designer, system monitor and inbox.
// Work examples and the current pilot keep separate ledgers, even in file://.
const StationDesk=(()=>{
 const B=StationBook,R=StationRules,V=StationVisual,S=StationSync,H=StationShifts,T=StationTeam,Q=StationBatch
 const {all,flags,ticket,stamp,statusRole,overdue,ended}=B,{btn,e}=V
 const modal=document.createElement('dialog')
 modal.id='workSuite'
 modal.setAttribute('aria-label','岗位实操 · 云纹外套')
 document.body.append(modal)
 new MutationObserver(syncEditor).observe(modal,{attributes:true,attributeFilter:['open']})
 const $=q=>modal.querySelector(q),many=q=>[...modal.querySelectorAll(q)]
 const copy=v=>structuredClone(v),pad=v=>String(v).padStart(2,'0')
 // Paired journals start from a single verified seed. Empty workspaces from the
 // file chooser cannot shadow that seed, even when pagehide saves a draft.
 const seed=(()=>{try{return Ops.readSeed('practice')}catch{return null}})()
 const stateKey='MNGATA.STATIONS.v1'+(seed?'.handoff:'+location.pathname:'')
 const blank=()=>({drafts:new Map(),edit:{},focus:'',filter:'',dept:'',scope:'',inbox:'',query:'',team:'',worker:'',system:'',batch:null,origin:null})
 const local=blank(),slots=new Map()
 const keyFor=code=>stateKey+(code?'.'+code:'')
 let previewShift=''
 let s=B.initial(),work,ui={},page='work',notice='',storageError='',readOnly=false
 let sheet,sectionTimer,paintId,toastTimer,flowEdit
 let draftTimer=0,liveEligible=false,syncFlow=null
 const cta=(key,label,disabled=false)=>btn(key,label,false,'class="wsMain" '+(disabled?'disabled':''))
 const link=(key,label)=>btn(key,label,false,'class="wsLink"')
 const option=(v,name,match)=>`<option value="${e(v)}" ${String(v)===String(match)?'selected':''}>${e(name)}</option>`
 const select=(k,name,entries,value,more='')=>`<select data-choice="${k}" aria-label="${e(name)}" ${more}>${entries.map(([id,n])=>option(id,n,value)).join('')}</select>`
 const choices=(k,name,arr,value)=>select(k,name,arr.map((n,i)=>[i,n]),value)
 const toast=(msg,error=false)=>{
  const t=$('.wsToast')
  if(!t)return
  t.textContent=msg;t.hidden=false;t.classList.toggle('wsWarn',error)
  clearTimeout(toastTimer);toastTimer=setTimeout(()=>t.hidden=true,3600)
 }
 const current=()=>all.get(work.id)
 const doc=()=>work.n?s.docs[work.n-1]:null
 const policy=()=>doc()?.p||B.currentPolicy(s,work.id)
 const editable=()=>!doc()||['blocked','returned','failed'].includes(doc().status)
 const byTime=()=>s.docs.slice().sort((a,b)=>b.history.at(-1).step-a.history.at(-1).step)
 const draftKey=o=>[o.id,o.b,o.prev,o.ref,o.n].join(':')
 const openCount=()=>s.docs.filter(d=>!ended(d)).length
 const active=(id,b,prev,ref)=>s.docs.find(q=>q.id===id&&(prev?q.prev===prev:ref?q.ref===ref:!q.prev&&!q.ref&&q.b===b&&!ended(q)))
 const checkDraft=(w,state=s)=>{
  B.check(w&&B.keys(w,'id x b prev ref n art note')&&all.has(w.id)&&B.int(w.b,0,1)&&B.int(w.prev,0,state.docs.length)&&B.int(w.n,0,state.docs.length)&&typeof w.ref==='string'&&(!w.ref||!w.prev&&state.imports.has(w.ref))&&typeof w.note==='string'&&w.note.length<=120)
  B.artwork(w.art)
  R.evaluate(w.id,w.x)
  const d=state.docs[w.n-1]
  B.check(!w.prev||state.docs[w.prev-1]?.status==='done')
  B.check(!w.n||d?.id===w.id&&d.b===w.b&&d.prev===w.prev&&d.ref===w.ref&&['blocked','returned','failed'].includes(d.status))
  B.check(!w.ref||S.routes(state.imports.get(w.ref)).includes(w.id),'草稿与来源不匹配。')
  return true
 }
 function keep(){
  if(work&&(!doc()||editable())&&(local.edit[draftKey(work)]||work.note)){
   try{checkDraft(work);local.drafts.set(draftKey(work),copy(work))}catch{}
  }
 }
 // Keep the last valid field value even when a following edit is incomplete.
 // Batch serialization of the entire journal, never a submission or handoff.
 function queueDraft(){
  keep()
  if(!draftTimer)draftTimer=setTimeout(save,160)
 }
 function flushDraft(){
  if(draftTimer)save()
 }
 function save(){
  clearTimeout(draftTimer);draftTimer=0
  keep()
  try{
   const draft=work&&local.drafts.get(draftKey(work))
   const focus=work?.n?{n:work.n}:draft||(work&&fresh(work.id,work.b,work.prev,work.ref))
   const data=JSON.stringify({book:B.pack(s),drafts:[...local.drafts.values()],focus})
   slots.set(s.scene,data)
   sessionStorage.setItem(keyFor(s.scene),data)
   sessionStorage.setItem(stateKey+'.active',s.scene)
   storageError=''
  }catch{storageError='浏览器未保存进度，请下载备份'}
 }
 function readSlot(key){
  if(slots.has(key))return JSON.parse(slots.get(key))
  try{return JSON.parse(sessionStorage.getItem(keyFor(key)))??seed?.byScene?.[key]??null}catch{return null}
 }
 function loadSlot(stored,state){
  const old=s,tmp=blank()
  try{
   s=state
   for(const draft of stored?.drafts||[])if(checkDraft(draft))tmp.drafts.set(draftKey(draft),draft)
   for(const key of tmp.drafts.keys())tmp.edit[key]=true
   if(stored?.focus?.n&&s.docs[stored.focus.n-1])tmp.focus=stored.focus.n
   else if(stored?.focus&&checkDraft(stored.focus))tmp.focus=stored.focus
  }catch(err){s=old;throw err}
  Object.assign(local,tmp)
  work=null;ui={};flowEdit=null;previewShift=s.scene
 }
 function switchSlot(key){
  B.check(!key||Object.hasOwn(H.cases,key))
  if(key===s.scene)return
  save()
  const stored=readSlot(key),state=stored?B.restore(stored.book):key?H.start(key):B.initial()
  B.check(state.scene===key)
  loadSlot(stored,state)
  if(!stored&&key)local.focus=H.track(s).next.doc.n
  init()
  save()
 }
 try{
  const key=sessionStorage.getItem(stateKey+'.active')??seed?.current??''
  const stored=readSlot(Object.hasOwn(H.cases,key)?key:'')
  if(stored)loadSlot(stored,B.restore(stored.book))
 }catch{storageError='本标签页的旧进度未能完整恢复'}
 const dispatch=cmd=>B.act(s,copy(cmd))
 function init(){
  if(work)return
  if(typeof local.focus==='number')chooseDoc(local.focus)
  else if(local.focus){work=copy(local.focus);resetUI()}
  else pick('01-02',1)
 }
 function resetUI(){
  ui={undo:[],mode:0,liveFrame:null}
  flowEdit=null
  if(local.edit&&work)local.edit[draftKey(work)]??=false
 }
 function fresh(id,b=0,prev=0,ref=''){
  const parent=prev?s.docs[prev-1]:null
  const base={id,b,n:0,prev,ref,note:'',art:B.art(id),x:R.preset(id,b)}
  if(StationMedia.isFilm(id))base.art.reel=StationMedia.snapshot()
  if(parent){
   Object.assign(base.x,B.incoming(parent,id).data)
   if(B.framed(parent.id)&&B.framed(id)){
    base.art=copy(parent.art)
    delete base.art.reel
   }
  }
  if(ref)Object.assign(base.x,S.values(s.imports.get(ref),id))
  return base
 }
 function pick(id,b=0,prev=0,ref='',force=false){
  if(!all.has(id))return
  const existing=active(id,b,prev,ref)
  if(existing)return chooseDoc(existing.n)
  keep()
  const base=fresh(id,b,prev,ref)
  work=copy((!force&&local.drafts.get(draftKey(base)))||base)
  resetUI()
 }
 function chooseDoc(n,existing=false){
  const d=s.docs[n-1];if(!d)return
  if(!existing)keep()
  const {id,b,x,art,prev,ref}=d
  const refDoc={id,b,n,prev,ref,note:'',x,art}
  const draft=local.drafts.get(draftKey(refDoc))
  work=copy(draft&&['blocked','returned','failed'].includes(d.status)?draft:refDoc)
  resetUI()
 }
 function clearTimers(){
  stopFlow?.()
  liveEligible=false
  clearTimeout(sectionTimer)
  cancelAnimationFrame(paintId)
 }
 const tabs=[['work','岗位实操'],['inbox','协作单'],['flow','流程编排'],['systems','系统联调'],['report','复盘']]
 function mount(where=page,scroll=false){
  if(sheet?.open)sheet.close()
  init();clearTimers()
  const pos=scroll?['.wsCanvas','.wsCenter','.wsInspector','.wsScroll','.wsRailList'].map(sel=>[sel,$(sel)?.scrollTop||0]):[]
  const previousList=where==='work'?$('.wsRailList'):null
  if(page==='flow'&&where!=='flow'&&flowEdit)local.edit[work.id]=flowEdit
  page=where
  if(page!=='work'||current().kind!=='poster')V.release()
  readOnly=!editable()
  const main=({work:workView,flow:flowView,systems:systemView,inbox:inboxView,report:reportView,shift:shiftView,team:()=>T.board(s,local.worker,title)})[page]()
  modal.innerHTML=`<div class="wsShell">
    <div class="wsHead">
     <button type="button" class="wsBrand" data-ws="home" aria-label="回到岗位实操"><b>M<span>×</span>M</b><small>${s.scene?H.cases[s.scene].name:'YW–01'}　/　本机模拟</small></button>
     <div class="wsTabs" role="navigation" aria-label="实操页面">${tabs.map(([k,n])=>btn('tab:'+k,n+(k==='inbox'&&openCount()?' <sup>'+openCount()+'</sup>':''),(page==='team'?'inbox':page)===k)).join('')}</div>
     <div class="wsTools">${btn('shift',s.scene?'本班 '+H.track(s).count+'/6':'接班演练',page==='shift','class="wsShiftButton"')}${btn('progress','进度',false,'aria-label="保存与接续进度"')}${btn('close','×',false,'aria-label="关闭岗位实操" class="wsX"')}</div>
    </div>${main}
    <div role="status" class="wsToast" hidden></div>
   </div>`
  if(previousList)$('.wsRailList').replaceWith(previousList)
  if(page==='work'){
   update(false)
   const selected=$('.wsRailList [aria-current]')
   if(selected&&!scroll){
    const box=$('.wsRailList')
    box.scrollTop=selected.offsetTop-box.clientHeight*.37
   }
  }
  if(page==='systems')bindSync()
  if(page==='inbox')fillInbox()
  if(page==='team')T.bind($('.wtBoard'),s,assignment,toast)
  if(page==='flow')drawFlow()
  for(const [k,v] of pos){
   const el=$(k)
   if(el)el.scrollTop=v
  }
  save()
  if(notice||storageError){toast(notice||storageError,!!storageError);notice=''}
 }
 function viewWork(){
  page='work'
  mount()
 }
 function show(where='work',id,b=0){
  releaseTrip()
  if(id&&all.has(id)){
   local.filter=local.scope=local.dept=''
   pick(id,b)
  }
  if(!modal.open)modal.showModal()
  mount(where)
 }
 function groupSelect(key,value){return select(key,'选择部门',[['','全部部门'],...departments.map(([n],i)=>[pad(i+1),n])],value)}
 function rail(){
  return `<div class="wsRail">
   <div class="wsFinder">
   <div class="wvFlex"><b>岗位任务</b><small id="wsCount"></small>${btn('rail-close','×',false,'class="wsMobile" aria-label="关闭任务列表"')}</div>
   <input type="search" placeholder="搜部门、编号或异常原因" value="${e(local.filter)}" aria-label="搜索岗位" id="wsSearch" autocomplete="off">
   ${groupSelect('dept',local.dept)}
   <div class="wsSeg">${[['','全部'],['external','平台'],['star','收藏'],['draft','草稿']].map(([k,n])=>btn('scope:'+k,n,local.scope===k)).join('')}</div>
   </div><div class="wsRailList"></div></div>`
 }
 function fillRail(){
  // A different sample usually changes only the selection. Any recorded
  // action, draft membership or filter change invalidates the rendered list.
  const list=$('.wsRailList'),last=s.events.at(-1)??s
  const filter=local.filter.toLowerCase().trim()
  const key=JSON.stringify([local.scope,local.dept,filter,[...local.drafts.keys()]])
  const mine=local.scope==='draft'
  if(list.revision===last&&list.filterKey===key){
   const prior=list.querySelector('[aria-current]')
   const current=mine?list.querySelector('[data-ws="draft:'+Array.from(local.drafts.keys()).indexOf(draftKey(work))+'"]'):
    list.querySelector('[data-ws="pick:'+work.id+'"]')||(work.b?list.querySelector('[data-ws="issue:'+work.id+'"]'):null)
   if(prior!==current){
    prior?.removeAttribute('aria-current')
    current?.setAttribute('aria-current','page')
   }
   $('#wsCount').textContent=list.summary
   return
  }
  const query=filter.split(/\s+/)
  const hit=text=>query.every(part=>text.toLowerCase().includes(part))
  const drafts=Array.from(local.drafts.values()),marked=new Set(drafts.map(d=>d.id)),pending=new Map()
  for(const d of s.docs)if(!ended(d))pending.set(d.id,(pending.get(d.id)||0)+1)
  let rows='',num=0,dept=''
  for(const t of filter?B.taskIndex():all.values()){
   const {id}=t,pinned=s.pins.has(id)
   if(local.dept&&!id.startsWith(local.dept)||mine&&!marked.has(id))continue
   if((local.scope==='star'&&!pinned)||(local.scope==='external'&&!t.external))continue
   const base=filter&&[id,t.system,t.name,t.dept].join(' ')
   const match=!filter||hit(base)?'pick':hit(base+' '+t.issue)?'issue':hit([base,t.issue,t.normal,t.check].join(' '))?'pick':''
   if(!match)continue
   if(dept!==t.dept){
    dept=t.dept
    rows+=`<div class="wsGroup">${id.slice(0,2)}　${e(t.dept)}</div>`
   }
   const add=(action,hint,here,mark='')=>{
    num++
    rows+=btn(action,`<span>${e(t.name)}${hint?`<small>${e(hint)}</small>`:''}</span><i>${mark}</i>`,false,(here?'aria-current="page" ':'')+'title="'+e(t.name)+'"')
   }
   if(mine){
    drafts.forEach((d,i)=>{
     if(d.id!==id)return
     const source=d.n?ticket(d.n)+' 补正':d.ref|| (d.prev?'来自 '+ticket(d.prev):'样本 '+(d.b?'B':'A'))
     add('draft:'+i,source,draftKey(d)===draftKey(work),'↗')
    })
   }else if(match==='issue')add('issue:'+id,'B · '+t.issue,id===work.id&&!!work.b,'↗')
   else add('pick:'+id,'',id===work.id,pending.get(id)||(pinned?'★':marked.has(id)?'●':''))
  }
  const hint=mine?'没有匹配的草稿':'没有匹配的任务'
  list.innerHTML=rows||`<div class="wsEmpty">${hint}${link('clear','显示全部')}</div>`
  list.revision=last;list.filterKey=key
  list.summary=num+' / '+(mine?drafts.length:all.size)
  $('#wsCount').textContent=list.summary
 }
 function crumb(){
  const t=current(),d=doc()
  return `<div class="wsTaskHead">
    <div class="wsTaskName"><div class="wvFlex"><small>${e(t.dept)}　/　${t.id}　·　${V.kinds[t.kind]}</small>${btn('rail','换任务',false,'class="wsMobile"')}</div>
    <h2>${e(t.name)} ${btn('pin',s.pins.has(t.id)?'★':'☆',s.pins.has(t.id),'aria-label="收藏此岗位"')}</h2></div>
    <div class="wsTaskOpts">${d?link('inbox',ticket(d.n)+' · R'+d.rev):''}
     ${!work.prev&&!work.ref?`<div class="wsSeg">${[0,1].map((j)=>btn('case:'+j,'样本 '+(j?'B':'A'),work.b===j)).join('')}</div>`:link('origin',work.ref||('来自 '+ticket(work.prev)))}
     ${d&&ended(d)?btn('another','另开一单'):link('process','查看流程 ↗')}${btn('params',readOnly?'看参数 ↓':'改参数 ↓',false,'class="wsMobile"')}
    </div></div>`
 }
 function field(f,x,ro=readOnly){
  const v=x[f.id],tag=`data-wfield="${f.id}" aria-label="${e(f.label)}" ${ro?'disabled':''}`
  const input=f.options?`<select ${tag}>${f.options.map((l,i)=>option(i,l,v)).join('')}</select>`:
   f.text?`<input ${tag} maxlength="${f.max}" value="${e(v)}">`:
    `<input ${tag} type="number" step="${f.step||1}" min="${f.min}" max="${f.max}" value="${v??''}" inputmode="${f.step?'decimal':'numeric'}" required>`
  return `<label class="wsField"><span>${e(f.label)}</span>${input}</label>`
 }
 function extraFields(){
  const t=current(),a=work.art
  if(a.chat?.manual)return '<p>已转人工。请在「服务记录」里重新演练后再拟答。</p>'
  if(V.canCopy(t))return `<label class="wsLong">自拟草稿 <small>留空使用拟稿</small><textarea data-art="copy" maxlength="200" rows="3" placeholder="可编辑拟稿，最多 200 字" ${readOnly?'disabled':''}>${e(a.copy)}</textarea></label>
    ${!readOnly?`<div class="wvPager">${link('adopt',a.chat?'恢复会话拟答':'带入拟稿')}${a.chat?'':link('generate',t.kind==='ticket'?'简短拟答':'换一种说法')}</div>`:''}`
  if(t.kind!=='poster')return ''
  return `<div class="wsArt">
   <div class="wvFlex"><b>画面调整</b><small>拖动画面或题字</small></div>
   <label class="wsField"><span>缩放</span><input data-art="zoom" type="range" min="100" max="150" value="${a.zoom}" ${readOnly?'disabled':''}></label>
   <label class="wsField"><span>主体位置</span><input data-art="shift" type="range" min="15" max="85" value="${a.shift}" ${readOnly?'disabled':''}></label>
   ${a.visible?`<label class="wsField"><span>题字</span><input data-art="caption" maxlength="24" value="${e(a.caption)}" ${readOnly?'disabled':''}></label>
    <label class="wsField"><span>字色</span>${select('theme','字色',['月白','荧黄','墨蓝'].map((n,i)=>[i,n]),a.theme,readOnly?'disabled':'')}</label>
    <label class="wsField"><span>题字高度</span><input data-art="y" type="range" min="6" max="96" value="${a.y}" ${readOnly?'disabled':''}></label>`:''}</div>`
 }
 function inspect(){
  const t=current(),d=doc()
  const explain=d?.history.findLast(h=>h.action==='back')
  return `<div class="wsInspector">
   <div class="wvFlex"><b>${readOnly?'送审快照':'编辑参数'}</b>${btn('preview','看预览 ↑',false,'class="wsMobile"')}<div>${!readOnly?link('undo','撤销')+link('restore','还原'):link('brief','核对原单 ↗')}</div></div>
   ${!readOnly&&explain&&d.status==='returned'?`<div class="wsWarning">退回原因　${e(explain.note)}</div>`:''}
   ${T.owner(d)}${shiftTip()}<div class="wsFields">${t.fields.map(f=>field(f,work.x)).join('')}</div>
   ${extraFields()}${Q.toolbar(s,work)}
   ${!readOnly&&!d&&!work.ref&&!work.prev?sourceAction(t):''}
   ${d?.status==='ready'?`<label class="wsLong">模拟执行结果${choices('reply','模拟执行结果',B.receipts,ui.mode)}</label>`:''}
   ${d?.reply?`<div class="wsLine"><span>请求号</span><b>${d.reply.key}</b></div>`:''}
   <label class="wsLong">${d&&['returned','failed','blocked'].includes(d.status)?'修改说明 · 必填':d&&ended(d)?'归档备注':'协作意见'}<textarea id="wsMemo" maxlength="120" rows="2" placeholder="${d&&['pending','ready','second'].includes(d.status)?'退回时请说明原因':'仅填写模拟内容'}">${e(work.note)}</textarea></label>
   ${d?`<div class="wvPager">${link('comment','添加记录')}${!ended(d)?link('remind','提醒处理'):''}</div>`:''}
   <div class="wvFlex wsInspectFoot"><small>${t.system}　·　${t.external?'平台模拟':'内部模拟'}</small>${t.external||d?.reply?link('relay-view',d?.history.some(h=>h.action==='run')?'请求轨迹 ↗':'表单试填 ↗'):''}${link('brief','查看依据 ↗')}</div>
   </div>`
 }
 function workView(){
  return `<div class="wsBody">${rail()}
    <div class="wsTask">${crumb()}
     <div class="wsCanvas">
      <div class="wsCenter">
       <div class="wsPath"></div>
       <div id="wsPreview"></div>
       <div id="wsResult"></div>
       <div class="wsContext">${context()}</div>
      </div>${inspect()}
     </div>
     <div class="wsAction"></div>
    </div>
   </div>`
 }

function sourcePatch(t){
  if(!window.opsReady)return null
  const a=OrderDesk.snapshot(),first=a.rows
  const source={
   '01-01':{available:a.available},'01-02':{price:values[0],cut:values[1],extra:0,floor:values[2]},
   '02-04':{available:a.available,price:charge()},'03-03':{book:first[1].on,sku:1,counted:1},'03-04':{stock:first[2].available},
   '05-04':{price:charge(),floor:values[2]},'05-05':{stock:first[1].available,active:batch.listed?1:0},
   '05-07':{target:charge(),proof:priceReview().exception?1:0},
   '10-04':{stock:first[1].available},'17-03':{n:240,bad:Ops.s.hold},
   '18-02':Object.fromEntries(['s','m','l','xl'].map((k,i)=>[k,first[i].plan])),
   '18-04':{price:charge()}
  }
  if(B.framed(t.id)){
   const {look,ratio,scene}=settings
   source[t.id]={look,ratio,scene}
  }
  const x=source[t.id]
  if(!x)return null
  try{R.evaluate(t.id,{...R.preset(t.id),...x});return x}catch{return null}
 }
 const sourceAction=t=>sourcePatch(t)?`<div class="wsImport">${link('pilot',t.kind==='poster'?'从 AI 工作台取构图 ↙':'带入整款数据 ↙')}<small>仅复制相关字段</small></div>`:''
 function context(){
  const t=current(),d=doc()
  let html=work.art.origin?`<div class="wsAttached">来源　/　${e(work.art.origin)}</div>`:''
  if(work.prev){
   const pr=s.docs[work.prev-1],{data,skipped}=B.incoming(pr,t.id)
   const transfer=t.fields.filter(f=>Object.hasOwn(data,f.id)).map(f=>f.label+' '+R.display(f,data[f.id]))
   html+=`<div class="wsAttached">${link('origin',ticket(pr.n)+'　'+e(all.get(pr.id).name)+' ↗')}<p>${e(pr.result.title)}　·　${e(transfer.length?'交接值　'+transfer.join('　/　'):'附原单作依据，当前字段独立核对。')}</p>
    ${skipped.length?`<p class="wsWarn">${e(skipped.join('、'))} 量值超出范围，未带入。</p>`:''}</div>`
  }else if(work.ref){
   html+=`<div class="wsAttached">${link('origin',work.ref+'　查看原始数据 ↗')}<p>${e(syncSummary(s.imports.get(work.ref)))}</p></div>`
  }
  if(!d)return html+`<div class="wvFlex"><span>核对依据　/　${e(t.check)}</span>${link('brief','查原件 ↗')}</div>`
  const next=handoff(d)
  return html+next+`<div class="wvFlex"><b>协作轨迹　/　${d.history.length}</b>${link('history','全部记录 ↗')}</div>
    <div class="wsTrail">${history(d,2)}</div>`
 }
 function handoff(d){
  if(!ended(d))return ''
  const t=all.get(d.id)
  const outbound=StationLinks.outgoing(d)
  const root=Q.find(s,d)
  const quality=root?btn('track-lot','批次追溯　/　'+ticket(root.n)+' ↗',false,'class="wsBridge"'):''
  const reason=outbound?'':StationLinks.mismatch(d)
  const out=outbound?btn('demo-back',e(outbound.label)+' ↗',false,'class="wsBridge"'):reason?`<p class="wsAttached wsMismatch">${e(reason)}</p>`:''
  const options=[...new Set([d.p.next,...t.next])].filter(id=>!(id==='17-04'&&d.id==='17-03'&&!d.x.bad))
  return `${out}${quality}<div class="wsHandoff"><div class="wvFlex"><b>下一岗</b><small>关联回执 ${d.reply.key}</small></div>${options.map(id=>{
   const dest=all.get(id),child=s.docs.find(p=>p.id===id&&p.prev===d.n)
   return btn('pass:'+id,`<small>${e(dest.dept)}</small><strong>${e(dest.name)}</strong><span>${child?ticket(child.n):'交接'} ↗</span>`)
  }).join('')}</div>`
 }
 function history(d,n=Infinity){
  return d.history.slice(-n).reverse().map(h=>`<div class="wsTrailRow"><small>${stamp(h.at)} · R${h.rev}</small><span>${e(h.who)}　/　${B.actions[h.action]}${['run','query'].includes(h.action)?' · '+flags[h.status]:''}</span>${h.note?' <p>'+e(h.note)+'</p>':''}</div>`).join('')
 }
 function snapshot(t,w,ro=true){
  return `<dl class="wsPairs">${t.fields.map(f=>`<div><dt>${e(f.label)}</dt><dd>${e(R.display(f,w.x[f.id]))}</dd></div>`).join('')}
   ${w.art.chat?`<div class="wcSummary"><dt>客服演练</dt><dd>${e(StationSupport.summary(w))}</dd></div>`:''}
   ${Q.summary(w)?`<div><dt>明细</dt><dd>${e(Q.summary(w))}</dd></div>`:''}
   ${w.art.visible?`<div><dt>题字</dt><dd>${e(w.art.caption)}</dd></div>`:''}
   ${w.art.copy?`<div><dt>自拟草稿</dt><dd>${e(w.art.copy)}</dd></div>`:''}</dl>`
 }
 function result(){
  try{
   const r=B.outcome(work.id,work.x,policy(),work.art)
   r.issue||=B.constraint(s.docs[work.prev-1],work.id,work.x,work.art)
   if(s.scene&&!r.issue)r.issue=H.task(s,work)?.issue||''
   return r
  }
  catch(err){return {invalid:true,issue:err.message,stats:[],title:'补齐参数后再试',note:'数值需在允许范围内。'}}
 }
 function summary(r){
  return `<div class="wsResult ${r.issue?'isBad':''}">
    <div class="wsResultHead"><strong>${e(r.title)}</strong><span>${r.issue?'需处理':doc()&&readOnly?flags[doc().status]:r.dual?'需两岗确认':'可送审'}</span></div>
    <div class="wsStats">${r.stats.map(([l,v])=>`<div><small>${e(l)}</small><b>${e(v)}</b></div>`).join('')}</div>
    ${r.issue?`<p class="wsWarning">${e(r.issue)}</p>`:''}
    ${current().kind==='ticket'?'<p>内部意见　/　'+e(r.note)+'</p>':['shop','editor','crm'].includes(current().kind)&&!work.art.copy?'':'<p>'+e(r.note)+'</p>'}
   </div>`
 }
 function path(r){
  const d=doc()
  const row=[['edit',r.issue?'补正':'申请'],['pending','复核'],...(r.dual?[['second','会签']]:[]),['ready','执行'],['unknown','回查'],['done','归档']]
  const status=editable()?'edit':d.status
  const i=Math.max(0,row.findIndex(v=>v[0]===status))
  return row.map(([k,n],j)=>btn('node:'+k,'<i>'+(j<i?'✓':pad(j+1))+'</i><span>'+n+'</span>',j===i,j<i?'class="past"':'')).join('')
 }
 function actionBar(r){
  const d=doc(),state=d?.status||'draft',t=current(),p=policy()
  const hours=B.dueHours(s.time,t.id,work.x,p)
  const blocked=!!r.issue,review=state==='pending'||state==='second',canBack=review||state==='ready'
  const [act,label]=({
   draft:blocked?['fix','转异常处理']:['submit','提交复核'],
   blocked:['resubmit','补正并重提'],returned:['resubmit','修改并重提'],
   pending:['approve','复核通过'],second:['second','会签通过'],
   ready:['preflight','检查并执行'],unknown:['query','按原单回查'],
   failed:['retry','修正并重审'],done:['pass:'+p.next,'交给下一岗']
  })[state]
  if(B.waiting(d))return `<div class="wsWho"><small>${ticket(d.n)}　·　待接单</small><b>${statusRole(d)}　/　${B.person(d)}</b></div>
   <div class="wsActButtons">${link('more','更多')}${btn('assign:'+d.n,'转交')}${cta('take-owner:'+d.n,'确认接单 →')}</div>`
  const disable=r.invalid||blocked&&state!=='draft'
  let text=state==='draft'?t.dept+'　·　草稿':statusRole(d)+'　·　'+flags[state]
  if(state==='done')text=ticket(d.n)+'　→　'+all.get(p.next).dept
  else if(d){
   if(B.person(d))text+='　·　'+B.person(d)
   if(overdue(s,d))text+='　·　超时'
  }
  else if(!d&&!blocked)text='交给 '+B.owners[p.owner]+(r.dual?' + 经营会签':'')
  return `<div class="wsWho"><small>${e(text)}</small><b>${e((r.invalid||state==='blocked'||state==='returned'||state==='failed'?r.issue:'')|| (state==='done'?all.get(p.next).name:state==='unknown'?d.reply.key+'　禁止重发':state==='failed'?'已确认失败，重新送审后生成新版请求':d?'限时至　'+stamp(d.due):r.issue?'交给异常专员　/　'+hours+' 小时':'模拟交接　/　'+hours+' 小时'))}</b></div>
   <div class="wsActButtons">${link('more','更多') }${!readOnly?btn('coach','试算助手',false,'class="wsAssist"'):''}${canBack?btn('back','退回'):''}${cta(act,label+' →',disable)}</div>`
 }
 function redrawVisual(keepField=false,projection){
  if(!modal.open||page!=='work'||!$('#wsPreview'))return
  const t=current(),r=projection||result()
  const remembered=keepField&&document.activeElement?.dataset.ws
  const prev=$('.wvGantt')?.scrollLeft||0
  $('#wsPreview').innerHTML=r.invalid?`<div class="wsEmpty">${e(r.issue)}</div>`:V.render(t,work.x,r,work.art,readOnly,ui)
  if($('.wvGantt'))$('.wvGantt').scrollLeft=prev
  if(remembered)many('#wsPreview [data-ws]').find(b=>b.dataset.ws===remembered)?.focus({preventScroll:true})
  if(t.kind==='poster'&&!r.invalid)paint()
  if(t.kind==='live'&&$('[data-ws="movie"]'))ensureMedia()
  liveEligible=t.kind==='live'&&!r.issue&&!ui.livePaused&&!work.x.control
  syncVisuals()
 }
 function syncVisuals(){
  const visible=modal.open&&!document.hidden&&!sheet?.open
  syncFlow?.(visible)
  clearTimeout(sectionTimer)
  if(!visible||!liveEligible||page!=='work'||reduced.matches)return
  sectionTimer=setTimeout(()=>{
   const i=ui.liveFrame??(work.x.scene!=null?[1,0,2][work.x.scene]:0)
   ui.liveFrame=(i+1)%3;redrawVisual(true)
  },3600)
 }
 // The studio still is needed only for this proof. Wait for the actual load
 // instead of spinning a frame callback while the network is unavailable.
 let stageLoad
 function preparePoster(){
  ensureMedia()
  if(current().id!=='07-04')return mediaPending
  if(!stageLoad){
   const stage=document.getElementById('asset-stage')
   stage.src=stage.dataset.src
   stageLoad=stage.decode().catch(err=>{stageLoad=null;throw err})
  }
  return Promise.all([mediaPending,stageLoad])
 }
 // One pending render per asset set. A slow download must not retain
 // detached previews or paint a previous task into the new one.
 let waitingForPoster=''
 function finishPoster(id){
  if(waitingForPoster!==id)return
  waitingForPoster=''
  if(modal.open&&work.id===id&&$('[data-poster]'))paint(true)
 }
 function paint(loaded=false){
  cancelAnimationFrame(paintId)
  const c=$('[data-poster]')
  if(!c||!modal.open)return
  const width=Math.min(1080,Math.max(540,Math.ceil(innerHeight*.4*devicePixelRatio/180)*180))
  if(V.paint(c,current(),work.x,work.art,width)){
   if(c.parentNode.hasAttribute('aria-busy')){
    c.parentNode.removeAttribute('aria-busy')
    $('[data-ws="zoomview"]').disabled=false
    const invalid=!!result().issue
    for(const b of many('[data-ws="png"],[data-ws="variants"]'))b.disabled=invalid
   }
   return
  }
  if(loaded===true){
   $('#wsPreview').innerHTML=`<div class="wsEmpty">素材读取失败　${btn('media','重新加载')}</div>`
   return
  }
  c.parentNode.setAttribute('aria-busy','true')
  for(const b of many('[data-ws="zoomview"],[data-ws="png"],[data-ws="variants"]'))b.disabled=true
  const id=work.id
  if(waitingForPoster===id)return
  waitingForPoster=id
  const done=()=>finishPoster(id)
  preparePoster().then(done,done)
 }
 function update(fromInput=true){
  if(page!=='work')return
  if(!fromInput){keep();fillRail()}
  const r=result()
  $('.wsPath').innerHTML=path(r)
  $('#wsResult').innerHTML=summary(r)
  $('.wsAction').innerHTML=actionBar(r)
  if($('[data-ws="undo"]'))$('[data-ws="undo"]').disabled=!ui.undo?.length
  if(fromInput&&current().kind==='poster'&&!r.invalid&&$('[data-poster]')){
   for(const b of many('[data-ws="png"],[data-ws="variants"]'))b.disabled=!!r.issue
   cancelAnimationFrame(paintId);paintId=requestAnimationFrame(paint)
  }else redrawVisual(false,r)
  if(fromInput)queueDraft()
 }
 function remember(){
  ui.undo??=[]
  ui.undo.push(copy(work))
  if(ui.undo.length>25)ui.undo.shift()
  local.edit[draftKey(work)]=true
 }
 function edited(reload=false){
  ui.liveFrame=null
  if(reload)mount('work',true)
  else update()
 }
 function post(type){
  const d=doc(),init=['submit','fix','resubmit','retry'].includes(type)
  try{
   const cmd=init?{type,...work}:{type,n:d.n,note:work.note,...(type==='run'?{mode:ui.mode}:{})}
   const next=dispatch(cmd)
   if((type==='comment'||type==='remind')&&editable()){
    // Recording an opinion must not discard unsent corrections.
    work.note=''
    keep()
   }else{
    local.drafts.delete(draftKey(work))
    chooseDoc(next.n,true)
   }
   notice=ticket(next.n)+'　·　'+flags[next.status]
   mount('work',true)
   if(['ready','blocked','returned','failed'].includes(next.status))$('#wsMemo').scrollIntoView({block:'nearest',behavior:'instant'})
   if(next.status==='done'&&type!=='comment')receipt(next)
  }catch(err){
   if(!work.note.trim()&&['resubmit','retry','comment','back'].includes(type))$('#wsMemo').focus()
   toast(err.message,true)
  }
 }
 function openSheet(name,body,kind=''){
  if(sheet?.open)sheet.close()
  const sub=document.createElement('dialog')
  sheet=sub
  sub.className='wsSheet '+kind
  sub.setAttribute('aria-label',name)
  sub.innerHTML=`<div class="wsSheetTop"><h3>${e(name)}</h3>${btn('dismiss','×',false,'class="wsX" aria-label="关闭详情"')}</div><div class="wsSheetBody">${body}</div>`
  modal.append(sub)
  sub.addEventListener('close',()=>{
   sub.remove()
   if(sheet===sub){sheet=null;syncVisuals()}
  },{once:true})
  sub.showModal()
  syncVisuals()
  return sub
 }
 function receipt(d){
  const t=all.get(d.id)
  openSheet('已收到模拟回执',`<div class="wsReceipt"><small>${t.system}　/　${d.reply.key}</small><b>${e(t.name)}</b><p>${e(d.result.title)}</p></div>
    ${advanceTip(d)}${handoff(d)}<div class="wvPager">${link('relay-view','请求轨迹 ↗')}${link('record','下载交接单 ↓')}${link('inbox','查看协作单 ↗')}</div>`)
 }
 // The source document stays immutable. The preview reuses the destination's
 // toolbar, including when a new trial repaints the workflow result panel.
 let returnTrip
 function releaseTrip(){
  if(!returnTrip)return
  const {observer,button,from}=returnTrip
  observer.disconnect()
  if(from==='form')returnTrip.banner.remove()
  else if(button?.isConnected){button.textContent='岗位实操 ↗';button.dataset.wsFrom=from}
  returnTrip=null
  if(from==='bench'&&Studio.chat.review){Studio.chat.review=null;Studio.refresh()}
 }
 function offerReturn(from,index,n){
  releaseTrip()
  if(from==='form'){
   if(!index)return
   const {form,note}=index,host=form.closest('dialog')
   const banner=document.createElement('div')
   banner.className='wsDraftSource'
   banner.innerHTML=`<span>${e(note)}</span><button type="button" data-ws-open="" data-ws-from="handover">↖ 返回 ${ticket(n)}</button>`
   form.prepend(banner)
   const observer=new MutationObserver(()=>{
    if(!host.open||!banner.isConnected)releaseTrip()
   })
   returnTrip={from,n,observer,banner}
   observer.observe(host,{childList:true,subtree:true,attributes:true,attributeFilter:['open']})
   return
  }
  const bench=from==='bench'
  const observer=new MutationObserver(refresh)
  returnTrip={from,n,observer}
  function refresh(){
   if(!returnTrip||returnTrip.observer!==observer)return
   if((bench?tool:wf)!==index)return releaseTrip()
   const btn=document.querySelector(bench?'.wsBenchLink':'.wsFlowLink')
   if(!btn||btn.dataset.wsFrom==='handover')return
   returnTrip.button=btn
   btn.textContent='↖ 返回单据';btn.dataset.wsFrom='handover'
  }
  observer.observe(document.getElementById(bench?'toolName':'result'),{childList:true})
  refresh()
 }
 function confirmDemo(){
  const d=doc(),send=StationLinks.outgoing(d)
  if(!send)return toast(StationLinks.mismatch(d)||'请重新核对当前状态。',true)
  const sub=openSheet(send.label,`<div class="wsCaption">${d.reply.key}　/　模拟回执</div>
   <p>${e(send.detail)}</p><div class="wsConfirm">${link('dismiss','留在单据')}${cta('confirm-demo','带回预览 →')}</div>`)
  sub.querySelector('[data-ws="confirm-demo"]').onclick=ev=>{
   ev.stopPropagation()
   if(doc()!==d)return
   sub.close();save();modal.close()
   // Close only the dialogs under this tool, so focus can reach the original editor.
   document.querySelectorAll('dialog[open]').forEach(el=>el.close())
   const [from,index]=send.go()
   offerReturn(from,index,d.n)
  }
 }
 function preflight(){
  const t=current(),d=doc()
  const action=t.external?'模拟平台请求':'模拟内部交接'
  openSheet(action,`<div class="wsCaption">${t.system}　/　${ticket(d.n)}-R${d.rev}　·　${e(d.result.title)}</div>
   <p>${e(t.name)}　/　YW–01</p>${snapshot(t,work)}
   <label class="wsLong">回执场景${choices('reply','回执场景',B.receipts,ui.mode)}</label>
   <p>仅在本机记录，不写入商店、仓库或账户。${link('relay-view','表单试填与报文 ↗')}</p>
   <div class="wsConfirm">${link('dismiss','再核对') }${cta('run','确认模拟执行 →')}</div>`)
 }
 function showHistory(){
  const t=current(),d=doc()
  openSheet(ticket(d.n)+' · 协作轨迹',`<div class="wsTrail">${history(d)}</div><h4>送审版本</h4>
    ${d.versions.map((v,i)=>`<details><summary>R${i+1}　·　${e(v.result.title)}</summary>${snapshot(t,v)}<p>${e(v.note)}</p></details>`).join('')}
    <div class="wvPager">${btn('trace:'+d.n,'回放交接 ↗')}${d.prev?link('origin','查看上一单'):''}${link('record','下载交接单 ↓')}</div>`)
 }
 function brief(node){
  const d=doc(),t=current(),p=policy(),r=result()
  const nodes={
   edit:['申请岗',t.check],pending:[B.owners[p.owner],'核对送审版本与来源，补充意见或退回修改。'],
   second:['经营会签',r.trigger?'满足会签条件，再核对关键数值。':'独立复核本次决定与依据。'],
   ready:['执行岗','确认后记录本地请求号。超时应先按原号查询。'],
   unknown:['回查岗','回执超时才进入。成功则归档，确认失败后修改再送审。'],
   done:['交接岗','将回执和相关字段带到「'+all.get(p.next).name+'」。']
  }
  const [title,tip]=nodes[node]||['原始依据',t.check]
  openSheet(title,`<div class="wsCaption">${t.id}　/　${e(t.name)}</div><p>${e(tip)}</p>
   ${work.prev?`<h4>原单　/　${ticket(work.prev)}</h4>${snapshot(all.get(s.docs[work.prev-1].id),s.docs[work.prev-1])}`:work.ref?`<h4>${work.ref}</h4><p>${e(syncSummary(s.imports.get(work.ref)))}</p>`:
   `<h4>演练资料　/　样本 ${work.b?'B':'A'}</h4><p>${e(t.source)}　·　${e(t.examples[work.b])}</p>`}
   ${r.invalid?'':snapshot(t,work)}
   <div class="wsConfirm">${d?link('history','查看版本 ↗'):link('process','查看编排 ↗')}${cta('dismiss','回到单据')}</div>`)
 }

function title(k,n,aux=''){
  return `<div class="wsPageTop"><div><small>${k}</small><h2>${n}</h2></div><div class="wvPager">${aux}</div></div>`
 }
 const routeFields=()=>current().fields.filter(f=>!f.text)
 function conditionHTML(){
  const p=flowEdit,f=routeFields().find(o=>o.id===p.field)
  if(!f)return '<small>不额外触发会签</small>'
  return `<div class="wsPair">${choices('op','触发条件',B.opLabels,p.op)}
    ${f.options?choices('limit','选项值',f.options,p.limit):`<input type="number" id="wsLimit" aria-label="阈值" min="${f.min}" max="${f.max}" value="${p.limit}" step="${f.step||1}">`}</div>`
 }
 function flowView(){
  const t=current()
  flowEdit??=copy(local.edit[t.id]||B.currentPolicy(s,t.id))
  const p=flowEdit,targets=[...new Set([...t.next,...all.keys()])].filter(k=>k!==t.id)
  return `<div class="wsFlowPage">
   ${title('工作流　/　'+t.id,e(t.name),link('flow-reset','恢复默认')+btn('inbox','查看协作单')+cta('flow-save','保存流程'))}
   <div class="wsCanvas">
    <div class="wsCenter">
     <div class="wsScenario"><div class="wsSeg">${['按当前输入','模拟退回','回执超时','执行失败'].map((l,i)=>btn('sim:'+i,l,(ui.sim||0)===i)).join('')}</div>${btn('replay','重播 ↻')}</div>
     <div class="wsFlowScroll"><div class="wsMap"></div></div>
     <div class="wsFlowInfo"></div>
     <div class="wvFlex"><div class="wsStepper"></div>${link('open-task','回到实操 ↗')}</div>
    </div>
    <div class="wsInspector">
     <div class="wvFlex"><b>本岗规则</b><small>新单生效</small></div>
     ${doc()?'<p>当前单据保留送审时的流程。</p>':''}
     <label class="wsLong">复核负责人${choices('owner','复核负责人',B.owners,p.owner)}</label>
     <label class="wsField"><span>时限（小时）</span><input type="number" id="wsHours" min="1" max="168" value="${p.hours}"></label>
     <label class="wsToggle"><input type="checkbox" id="wsDual" ${p.dual?'checked':''}>全部加签经营负责人</label>
     <label class="wsLong">条件会签${select('field','条件会签',[['','无'],...routeFields().map(f=>[f.id,f.label])],p.field,p.dual?'disabled':'')}</label>
     <div class="wsCondition">${p.dual?'':conditionHTML()}</div>
     <label class="wsLong">下一岗${select('next','下一岗',targets.map(id=>[id,id+' · '+all.get(id).name]),p.next)}</label>
     <div class="wsRuleNote"></div>
     <small>当前输入触发异常时必须先补正，流程设置无法跳过核验。</small>
     <div class="wvPager">${link('flow-undo','还原已保存规则')}${link('test-task','用新单试跑 ↗')}</div>
    </div>
   </div></div>`
 }
 function routePlan(){
  const t=current(),p=flowEdit
  B.policy(t.id,p)
  const r=B.outcome(t.id,work.x,p,work.art),sim=ui.sim||0
  if(s.scene&&!r.issue)r.issue=H.task(s,work)?.issue||''
  const repair=!!(sim&&r.issue)
  // Branch previews assume the returned draft is corrected. Recompute the
  // co-sign condition using a known valid sample, without changing the draft.
  const example=repair?StationCoach.plan(work,p).scenes.find(v=>!v.result.issue):null
  const dual=repair?(example?.result||B.outcome(t.id,R.preset(t.id,0),p)).dual:r.dual
  const nodes=[
   ['start','提交','申请岗',1,10,t.check],
   ['test','规则检查','按实操输入',34,10,r.issue||'已通过岗位核对。'+(r.dual?'需两岗会签。':'交一岗复核。')],
   ['fix','退回补正','异常处理',67,10,r.issue||'退回需填写具体修改意见，重提后重新核验。'],
   ['review','业务复核',B.owners[p.owner],34,34,'时限 '+p.hours+' 小时，按送审版本逐项核对。'],
   ['co','经营会签',dual?'已触发':'本次跳过',67,34,'命中条件时，复核后交第二岗确认。'],
   ['exec','执行',t.system,34,57,'核对请求号与提交内容，只执行一次。'],
   ['retry','确认失败','改后重审',1,57,'确认失败后才可修正并重新送审，保留版本号。'],
   ['check','原单回查','响应超时',67,57,'暂停重复执行，按原请求号取得最终状态。'],
   ['done','归档回执','执行完成',34,82,'保留原始请求、交接意见与处理记录。'],
   ['next','交接',all.get(p.next).dept,67,82,'下一岗　/　'+all.get(p.next).name]
  ]
  const links=['start-test','test-review','test-fix','fix-test','review-fix','review-co','co-exec','review-exec','exec-done','exec-check','check-done','exec-retry','retry-review','done-next']
  const path=['start','test']
  if(r.issue)path.push('fix')
  if(repair)path.push('test')
  if(!r.issue||sim){
   const approval=['review',...(dual?['co']:[]),'exec']
   if(sim===1)path.push('review','fix','test')
   path.push(...approval)
   if(sim===3)path.push('retry',...approval)
   if(sim===2)path.push('check')
   path.push('done','next')
  }
  return {nodes,links,path,repair}
 }
 let stopFlow=null

 function drawFlow(){
  stopFlow?.()
  if(page!=='flow'||!modal.open)return
  const map=$('.wsMap'),info=$('.wsFlowInfo'),mark=$('.wsRuleNote'),track=$('.wsStepper')
  let plan
  try{plan=routePlan()}catch(err){
   mark.textContent=err.message
   info.innerHTML='';track.replaceChildren()
   map.innerHTML=`<div class="wsEmpty">${e(err.message)}</div>`
   return
  }
  const {nodes,links,path,repair}=plan
  const changed=JSON.stringify(flowEdit)!==JSON.stringify(B.currentPolicy(s,work.id))
  mark.textContent=changed?'草稿 · 保存后对新单生效':'当前生效规则'
  const values=Object.fromEntries(nodes.map(n=>[n[0],n]))
  map.innerHTML=`<svg class="wsFlowSvg" aria-hidden="true"></svg>`+nodes.map(([k,n,l,x,y])=>btn('inspect-node:'+k,
    `<small>${e(l)}</small><b>${n}</b>`,false,`class="wsNode ${['fix','retry'].includes(k)?'risk':''}" style="left:${x+15}%;top:${y}%"`)).join('')
  const find=k=>map.querySelector('[data-ws="inspect-node:'+k+'"]')
  track.innerHTML=`<button type="button" data-fstep="prev" aria-label="前一步">‹</button>
   <button type="button" data-fstep="play">暂停</button><button type="button" data-fstep="next" aria-label="后一步">›</button>
   <output></output><small>${repair?'假设补正后试跑':'预演 · 不提交'}</small>`
  const toggle=track.querySelector('[data-fstep=play]'),number=track.querySelector('output')
  const delay=1550
  let raf=0,paused=reduced.matches,paths={},last=0,delta=0,then=performance.now(),grad,dot
  const highlight=(k,i)=>{
   const n=values[k],prev=path[i-1]
   for(const [id] of nodes){
    find(id).classList.toggle('lit',id===k)
    find(id).setAttribute('aria-pressed',String(id===k))
   }
   let tip=n[5]
   if(k==='test'&&prev==='fix')tip='假设已补齐材料并复核新输入，按新版本再次校验。'
   if(k==='fix'&&prev==='review')tip='复核岗退回并附修改意见。按退回原因修订，再次送审。'
   if(k==='review'&&prev==='retry')tip='已查明上一版未执行。核对修正记录，再审批新版本。'
   if(k==='done'&&prev==='check')tip='已按原请求号查到成功，登记原始回执，不再次提交。'
   info.innerHTML=`<b>${e(n[1])}</b><span>${e(tip)}</span>`
   toggle.textContent=paused?'继续':'暂停'
   number.textContent=(i<0?'—':pad(i+1))+' / '+pad(path.length)
  }
  function layout(){
   const svg=map.querySelector('svg')
   if(!svg||!map.isConnected)return
   paths={}
   const w=map.clientWidth,h=map.clientHeight
   svg.setAttribute('viewBox','0 0 '+w+' '+h)
   // One moving gradient shared by the active segment. Its endpoints follow
   // the actual SVG curve, including the two return paths.
   svg.innerHTML=`<defs><linearGradient id="wsTail" gradientUnits="userSpaceOnUse">
    <stop offset="0" stop-color="#edff15" stop-opacity="0"/><stop offset=".45" stop-color="#edff15" stop-opacity=".34"/>
    <stop offset=".9" stop-color="#edff15"/><stop offset="1" stop-color="#fffed9"/></linearGradient></defs>`+
    links.map(key=>{
     const [a,b]=key.split('-').map(find)
     const ax=a.offsetLeft,ay=a.offsetTop,bx=b.offsetLeft,by=b.offsetTop
     const dx=Math.sign(bx-ax),dy=Math.sign(by-ay)
     const x=ax+(dy?0:dx*a.offsetWidth/2),y=ay+dy*a.offsetHeight/2
     const l=bx-(dy?0:dx*b.offsetWidth/2),m=by-dy*b.offsetHeight/2
     const mid=(m+y)/2
     let d=`M${x} ${y} L${l} ${m}`
     if(dy&&dx)d=`M${x} ${y} C${x} ${mid} ${l} ${mid} ${l} ${m}`
     if(key==='fix-test'){
      const h0=ay-a.offsetHeight/2,base=Math.max(0,h0-14)
      d=`M${ax} ${h0} C${ax} ${base} ${bx} ${base} ${bx} ${h0}`
     }
     if(key==='review-fix'){
      const x0=ax+a.offsetWidth/2,y0=ay-a.offsetHeight/4,l0=bx-b.offsetWidth/2,m0=by+b.offsetHeight/4
      d=`M${x0} ${y0} C${(l0+x0)/2} ${y0} ${(l0+x0)/2} ${m0} ${l0} ${m0}`
     }
     const used=path.some((v,i)=>v+'-'+path[i+1]===key)
     return `<path d="${d}" class="wsEdge ${used?'used':''}"/>${used?`<path data-link="${key}" class="wsSignal" d="${d}" pathLength="1" stroke="url(#wsTail)"/>`:''}`
    }).join('')+'<circle r="2.5" class="wsFlowDot" opacity="0"/>'
   svg.querySelectorAll('[data-link]').forEach(n=>paths[n.dataset.link]=[n,sampleWire(n)])
   dot=svg.querySelector('circle');grad=svg.querySelector('linearGradient')
  }
  function clearLight(){
   for(const [n] of Object.values(paths))n.style.opacity=0
   dot?.setAttribute('opacity',0)
  }
  function step(now){
   if(!map.isConnected||!modal.open||page!=='flow'||paused)return
   if(!document.hidden&&!sheet?.open){
    delta+=Math.min(80,Math.max(0,now-then))
    const at=delta%(path.length*delay+300),i=Math.min(path.length-1,Math.floor(at/delay))
    if(i!==last){highlight(path[i],i);last=i;clearLight()}
    const segment=paths[path[i]+'-'+path[i+1]],u=Math.max(0,Math.min(1,(at-i*delay-620)/(delay-620)))
    if(segment&&u>0){
     const [edge,wire]=segment
     const v=u*u*(3-2*u),pt=wire.point(v),tail=wire.point(Math.max(0,v-.55))
     grad.setAttribute('x1',tail.x);grad.setAttribute('y1',tail.y)
     grad.setAttribute('x2',pt.x);grad.setAttribute('y2',pt.y)
     edge.style.opacity=String(Math.min(1,u*5,5*(1-u)));edge.style.strokeDashoffset=String(.55-v)
     dot.setAttribute('cx',pt.x);dot.setAttribute('cy',pt.y);dot.setAttribute('opacity',Math.min(1,u*8))
    }
   }
   then=now;raf=requestAnimationFrame(step)
  }
  function seek(i,k=path[i]){
   cancelAnimationFrame(raf);clearLight()
   paused=true;last=i;delta=Math.max(0,i)*delay
   highlight(k,i)
  }
  const resize=new ResizeObserver(layout)
  resize.observe(map)
  highlight(path[0],0)
  syncFlow=visible=>{
   cancelAnimationFrame(raf)
   if(visible&&!paused){then=performance.now();raf=requestAnimationFrame(step)}
  }
  syncVisuals()
  map.onclick=event=>{
   const k=event.target.closest('button')?.dataset.ws.split(':')[1]
   if(values[k])seek(path.indexOf(k),k)
  }
  track.onclick=event=>{
   const k=event.target.closest('button')?.dataset.fstep
   if(k==='play'){
    paused=!paused
    toggle.textContent=paused?'继续':'暂停'
    syncVisuals()
   }else if(k==='next')seek((last+1)%path.length)
   else if(k==='prev')seek(last<=0?path.length-1:last-1)
  }
  // A replacement callback created here would keep this entire diagram alive.
  stopFlow=()=>{
   resize.disconnect()
   map.onclick=track.onclick=null
   cancelAnimationFrame(raf)
   stopFlow=syncFlow=null
  }
 }
 function publishFlow(test=false){
  const {id}=work
  const p=B.policy(id,flowEdit)
  if(JSON.stringify(p)!==JSON.stringify(B.currentPolicy(s,id)))dispatch({type:'flow',id,p})
  delete local.edit[id]
  save()
  if(test){
   if(active(id,work.b,0,'')){
    if(active(id,1-work.b,0,'')){toast('两组样本都有在办单，请先完成其中一单。',true);return}
    pick(id,1-work.b)
   }else pick(id,work.b)
   viewWork()
  }else drawFlow()
  toast('流程已保存，新提交的单据将采用此规则。')
 }

 function day(){
  const busy=s.events.length||local.drafts.size||s.scene
  if(busy){
   openSheet('另开模拟当班',`<p>本标签页已有练习。打开独立的模拟班次，不改变当前进度。</p>
    <div class="wsConfirm">${link('dismiss','返回')}<a class="wsMain" href="#station/day" target="_blank" rel="noopener">新标签页打开 ↗</a></div>`)
   return
  }
  const state=H.day()
  const sub=openSheet('接手模拟当班',`<div class="wsCaption">D1　14:00　/　模拟人员</div>
   <div class="wsStats"><div><small>待办</small><b>10</b></div><div><small>已归档</small><b>2</b></div><div><small>模拟人员</small><b>10</b></div></div>
   <h4>先接哪一单？</h4><p>核对 236 件首批收货、为 409 元活动价会签，或按原号回查拦截请求。每笔都可以点开办理。</p>
   <p>这些合成单据会保存在本标签页的自由练习中。</p>
   <div class="wsConfirm">${link('dismiss','取消')}${cta('load-day','接手 12 张模拟单 →')}</div>`)
  sub.querySelector('[data-ws="load-day"]').onclick=ev=>{
   ev.stopPropagation()
   sub.close()
   loadSlot({focus:{n:2}},state)
   mount('team')
  }
 }
 function assignment(n,which,accept=false){
  T.editor(s.docs[n-1],which,accept,{
   open:openSheet,fail:showError,confirm:(cmd,message)=>{
    dispatch(cmd);notice=message
    if(page==='team'&&local.worker&&local.worker!=='late')local.worker=''
    mount(page,true)
   }
  })
 }
 const risk=d=>['blocked','returned','failed','unknown'].includes(d.status)
 // The joint queue reads the active rehearsal only. MX numbers repeat across
 // shifts, so reopening a row must check the shift and the document number.
 function pendingJobs(){
  return s.docs.filter(d=>!ended(d)).map(d=>{
   const t=all.get(d.id),dept=Number(d.id.slice(0,2)),late=overdue(s,d)
   const lane=[3,11,15].includes(dept)?0:[16,17].includes(dept)?1:[4,12,13,14,18].includes(dept)?3:2
   const assigned=B.person(d),owner=statusRole(d)+(assigned?' · '+assigned:'')
   const verb=({blocked:'补正资料',returned:'修改重提',pending:'复核申请',second:'确认会签',ready:'核对后执行',unknown:'按原号回查',failed:'修订重审'})[d.status]
   return {k:'mx:'+d.n,lane,owner,subject:ticket(d.n)+' · '+t.name,status:flags[d.status]+(late?' · 已超时':''),
    next:(B.waiting(d)?'先接单，再':'')+verb+'　/　'+stamp(d.due),risk:risk(d)||late,
    scene:s.scene,source:sceneName(s.scene),keywords:[t.id,t.dept,t.system,d.ref].join(' ')}
  })
 }
 function openPending(item,back){
  const n=Number(item.k.split(':')[1]),d=s.docs[n-1]
  if(s.scene!==item.scene||!d||ended(d))return back()
  chooseDoc(n);show()
  modal.addEventListener('close',back,{once:true})
 }
 function inboxView(){
  const rows=s.docs,tab=local.inbox
  const filters=[['','全部',rows.length],['todo','待办',openCount()],['risk','需处理',rows.filter(risk).length],['late','已超时',rows.filter(d=>overdue(s,d)).length],['done','已归档',rows.filter(ended).length]]
  const roles=[...new Set(rows.map(statusRole))]
  if(!roles.includes(local.team))local.team=''
  return `<div class="wsScroll">
    ${title('云纹外套　/　'+stamp(s.time),'协作单',btn('team-board','派工台 ↗')+(RunDesk.started()?btn('run-queue','并行待办 ↗'):'')+btn('time','模拟推进时间')+link('csv','导出清单 ↓')+cta('open-task','办理任务 →'))}
    ${s.scene?shiftBar():''}
    <div class="wsFilters"><div class="wsSeg">${filters.map(([k,l,n])=>btn('filter:'+k,l+' <em>'+n+'</em>',tab===k)).join('')}</div>
     <div class="wsFilterFields"><input type="search" id="wsQuery" placeholder="搜单号、任务或部门" aria-label="搜索协作单" value="${e(local.query)}">${select('team','当前处理岗',[['','全部处理岗'],...roles.map(l=>[l,l])],local.team)}</div>
    </div>
    <div class="wsOrders"></div>
   </div>`
 }
 function filtered(){
  const term=local.query.trim().toLowerCase()
  return byTime().filter(d=>{
   const t=all.get(d.id)
   return (!local.inbox||({risk:risk(d),late:overdue(s,d),done:ended(d),todo:!ended(d)})[local.inbox])&&
    (!local.team||statusRole(d)===local.team)&&(!term||[d.id,t.name,ticket(d.n),t.dept,d.ref,d.prev?ticket(d.prev):'',d.reply?.key,statusRole(d),B.person(d)].join(' ').toLowerCase().includes(term))
  })
 }
 function rowsView(rows){
  return `<div class="wsTable"><div><small>单号 / 版本</small><small>岗位与任务</small><small>处理岗</small><small>进度</small><small>交付时限</small></div>
  ${rows.map(d=>{
   const t=all.get(d.id),late=overdue(s,d)
   return btn('doc:'+d.n,`<span>${ticket(d.n)}<small>R${d.rev}${d.prev?'　← '+ticket(d.prev):d.ref?'　'+d.ref:''}</small></span><span>${e(t.name)}<small>${e(t.dept)}　·　${e(d.result.title)}</small></span>
    <span>${e(statusRole(d))}${B.person(d)?'<small>'+T.mark(d)+'</small>':''}</span><span class="${risk(d)?'wsWarn':ended(d)?'wsOk':''}">${flags[d.status]}</span><span class="${late?'wsWarn':''}">${ended(d)?'完成':late?'超时 '+(s.time-d.due)+'h':stamp(d.due)}　↗</span>`)
  }).join('')}</div>`
 }
 function fillInbox(){
  const rows=filtered()
  $('.wsOrders').innerHTML=rows.length?rowsView(rows):s.docs.length?`<div class="wsEmpty">当前筛选没有记录${link('all-docs','查看全部')}</div>`:
    `<div class="wsStart">
     <small>待办演练　/　YW–01</small><h3>从第一张协作单开始</h3><p>任选场景，查看原因，提交复核。</p>
     <div class="wvPager">${cta('shift','接班演练 →')}${btn('try:01-02','活动价低于底价')}${btn('try:17-04','返修未通过') }${btn('try:09-03','退款金额超限')}</div></div>`
 }
 function csv(){
  const rows=filtered()
  if(!rows.length)return toast('筛选范围内没有单据。')
  const list=[['合成单号','版本','岗位编号','任务','申请岗','处理岗','分工','状态','创建时间','时限','上游','回执号','结果','最新意见']]
  rows.forEach(d=>{
   const t=all.get(d.id)
   list.push([ticket(d.n),d.rev,d.id,t.name,t.dept,statusRole(d),ended(d)?'已归档':T.mark(d),flags[d.status],stamp(d.at),stamp(d.due),d.prev?ticket(d.prev):d.ref,d.reply?.key||'',d.result.title,d.history.at(-1).note])
  })
  const quote=v=>'"'+String(v).replace(/^(\s*[=+\-@])/,"'$1").replaceAll('"','""')+'"'
  Studio.download('YW01-模拟协作单.csv',list.map(cols=>cols.map(quote).join(',')).join('\r\n'),'text/csv')
 }
 function record(){
  const d=doc(),t=current(),r=result()
  if(r.invalid)return toast(r.issue,true)
  const rows=['曼斯塔 × MNGATA　/　本机合成资料','云纹外套　YW–01',t.dept+'　/　'+t.name+'　/　'+t.id,
   d?ticket(d.n)+'　R'+d.rev+'　'+flags[d.status]:'工作草稿',work.prev?'关联　'+ticket(work.prev):work.ref||'样本 '+(work.b?'B':'A'),
   work.art.origin?'带入　'+work.art.origin:'','', '岗位输入',...t.fields.map(f=>f.label+'　'+R.display(f,work.x[f.id])),
   '','核对结果',r.title,r.note,...r.stats.map(v=>v.join('　')),r.issue?'待处理　'+r.issue:'',
   Q.summary(work),StationSupport.summary(work),work.art.visible?'画面题字　'+work.art.caption:'',work.art.copy?'自拟文案　'+work.art.copy:'',work.note]
  if(d){
   rows.push('','协作轨迹',...d.history.map(h=>[stamp(h.at),'R'+h.rev,h.who,B.actions[h.action],flags[h.status],h.note].join('　')))
   if(d.reply)rows.push('请求编号　'+d.reply.key)
  }
  Studio.download('YW01-'+(d?ticket(d.n):t.id)+'-交接单.txt',rows.join('\r\n'))
 }
 function reportView(){
  const completed=s.docs.filter(ended),amended=s.docs.filter(d=>d.rev>1),count=s.docs.length
  const seen=new Set(s.docs.map(d=>d.id))
  const top=departments.map(([dept],i)=>{
   const n=pad(i+1),rows=s.docs.filter(d=>d.id.startsWith(n)),total=[...all.keys()].filter(id=>id.startsWith(n)).length
   const done=new Set(rows.filter(ended).map(d=>d.id)).size
   return btn('dept:'+n,`<span>${e(dept)}</span><div class="wvBar"><i style="width:${done*100/total}%"></i></div><b>${done} / ${total}</b>`)
  }).join('')
  const d=byTime().find(v=>risk(v)||overdue(s,v))||byTime().find(v=>!ended(v))
  const topRow=[['','模拟单据',count],['risk','待补正与回查',s.docs.filter(risk).length],['late','超时未办',s.docs.filter(v=>overdue(s,v)).length],['done','已完成',completed.length]]
  return `<div class="wsScroll">
   ${title('本标签页　/　'+stamp(s.time),'交接复盘',btn('tab:systems','系统记录')+cta('progress','保存进度 ↓'))}
   <div class="wsReportTop">${topRow.map(([k,l,n])=>btn('report-filter:'+k,`<span>${l} ↗</span><b>${pad(n)}</b>`)).join('')}</div>
   <div class="wsReport">
    <div><div class="wvFlex"><h3>岗位覆盖</h3><small>已演练 ${seen.size} 项　·　按归档任务统计</small></div><div class="wsCoverage">${top}</div></div>
    <div><div class="wvFlex"><h3>接下来</h3><small>重提 ${amended.length} 单</small></div>
     <div class="wsStart"><small>${d?ticket(d.n)+' · '+flags[d.status]:'跨岗推演'}</small><h3>${d?e(all.get(d.id).name):'从物料齐套到生产交付'}</h3>
     <p>${d?e(d.result.issue||d.result.title):'先核算盘扣缺口，再把计划量交给产线。'}</p>
     ${d?cta('doc:'+d.n,'交给 '+statusRole(d)+' →'):cta('try:16-01','试跑缺料场景 →')}</div>
     <h3>跨岗交接　/　${s.docs.filter(v=>v.prev).length}</h3>
     <div class="wsRelations">${byTime().filter(v=>v.prev).slice(0,8).map(v=>btn('chain:'+v.n,`${e(all.get(s.docs[v.prev-1].id).name)}　→　${e(all.get(v.id).name)}　↗`)).join('')||'<p>完成单据后选择下一岗，即可跟踪交接关系。</p>'}</div></div>
   </div></div>`
 }
 function tree(n){
  let root=s.docs[n-1]
  while(root.prev)root=s.docs[root.prev-1]
  const lines=[]
  const stack=[[root,0]]
  while(stack.length){
   const [d,depth]=stack.pop()
   lines.push(btn('doc:'+d.n,`<small>${d.prev?'↳ ':''}${ticket(d.n)}</small>　${e(all.get(d.id).name)}　<b>${flags[d.status]}</b>`,n===d.n,`style="margin-inline-start:${Math.min(depth,7)*8}px"`))
   for(const child of s.docs.filter(p=>p.prev===d.n).reverse())stack.push([child,depth+1])
  }
  openSheet('关联单据　/　'+ticket(root.n),`<div class="wsTree">${lines.join('')}</div>`)
 }

const syncSummary=o=>{
  const [name,l1,l2]=S.specs[o.system]
  return [o.system,name,o.size,l1+' '+o.a,l2+' '+o.b].join('　/　')
 }
 const accepted=sys=>[...s.imports.values()].filter(o=>o.system===sys)
 const requests=sys=>byTime().filter(d=>all.get(d.id).system===sys&&d.reply)
 function systemView(){
  const systems=Object.keys(B.systems)
  const sys=local.system||(local.system='OMS'),rows=accepted(sys),docs=requests(sys)
  const actions=[...all.values()].filter(t=>t.system===sys)
  return `<div class="wsScroll">
    ${title('云纹外套　/　九套模拟系统','系统联调',btn('relay','平台联调 · 27 项 ↗')+btn('template','下载模板 ↓')+btn('upload','读取模板')+cta('batch','载入异常样例 ↗'))}
    <div class="wsSyncCaption"><span>电商 ERP 数据演练　·　合成单据 ${s.imports.size} 份</span><small>未连接聚水潭或真实平台</small></div>
    <div class="wsIntegrations">
     <div class="wsSwitchboard"><div class="wsNetwork">
      <svg viewBox="0 0 600 366" preserveAspectRatio="none" aria-hidden="true">
       <path d="M100 61H500V183H100V305H500" fill="none" class="wsEdge used"/>
       <path d="M100 61H500V183H100V305H500" pathLength="1" fill="none" class="wsPulse"/>
      </svg>
      ${systems.map((k,i)=>btn('system:'+k,`<strong>${k}</strong><span>${B.systems[k]}</span><small>${accepted(k).length} 入　/　${requests(k).length} 单</small>`,sys===k,`style="grid-area:${Math.floor(i/3)+1}/${i>=3&&i<6?6-i:i%3+1}"`)).join('')}
     </div>
     <div class="wvFlex"><span>YW–01　/　${B.systems[sys]}　·　${actions.length} 项</span>${link('sys-tasks','查看关联岗位 ↗')}</div>
     <div class="wsSysTasks">${actions.slice(0,4).map(t=>btn('to:'+t.id,e(t.name)+' ↗')).join('')}</div></div>
     <div class="wsMonitor"><div class="wvFlex"><h3>${sys}　/　${B.systems[sys]}</h3>${link('batch','模拟接收 ↙')}</div>
     <h4>输入单据　/　${rows.length}</h4>
     <div class="wsSyncLog">${rows.map(o=>btn('raw:'+o.key,`<b>${o.key}　·　${o.size}</b><span>${S.specs[sys][1]} ${o.a}　→　${S.specs[sys][2]} ${o.b}　↗</span>`)).join('')||`<div class="wsSyncEmpty"><p>载入合成数据后，可核对字段并交给岗位。</p>${cta('batch','核对 12 行样例 →')}</div>`}</div>
     <h4>请求与回执　/　${docs.length}</h4>
     <div class="wsSyncLog">${docs.map(d=>btn('doc:'+d.n,`<b class="${risk(d)?'wsWarn':'wsOk'}">${d.reply.key}　·　${flags[d.status]}</b><span>${e(all.get(d.id).name)}　↗</span>`)).join('')||'<p>在岗位实操确认模拟执行后，这里可追溯回执。</p>'}</div></div>
    </div>
   </div>`
 }
 function bindSync(){
  if(local.origin){
   const k=local.origin;local.origin=null;showRaw(k)
  }
 }
 function showRaw(k){
  const row=s.imports.get(k)
  if(!row)return
  const labels=['款号','尺码',S.specs[row.system][1],S.specs[row.system][2]]
  openSheet(row.system+'　/　'+k,`<div class="wsCaption">${S.specs[row.system][0]} · 合成来源</div><dl class="wsPairs">${[row.style,row.size,row.a,row.b].map((v,i)=>`<div><dt>${labels[i]}</dt><dd>${v}</dd></div>`).join('')}</dl><h4>字段映射</h4>
   <div class="wsMappings">${S.routes(row).map(id=>{
    const x=S.values(row,id),t=all.get(id),d=s.docs.find(d=>d.ref===k&&d.id===id)
    return btn('source:'+id+':'+row.key,`<b>${e(t.name)}　↗</b><span>${Object.keys(x).map(f=>e(t.fields.find(field=>field.id===f).label)+' '+x[f]).join('　')}</span><small>${d?ticket(d.n)+'　·　'+flags[d.status]:'带入实操'}</small>`)
   }).join('')}</div>`)
 }
 const batchNo=()=>Math.min(99,1+Math.max(0,...Array.from(s.imports.keys(),k=>Number(k.slice(4,6)))))
 function startBatch(rows){
  local.batch=rows||S.fixture(true,batchNo())
  openSheet('合成单据　/　导入预检',`<p>对照原始凭证修正缺项。重复单号自动跳过，未通过的行保留在预检区。</p>
   <div class="wsBatch"></div><div class="wsBatchFoot"></div>`,'wide')
  fillBatch()
 }
 function fillBatch(){
  const rows=local.batch,errors=S.inspect(s,rows)
  $('.wsBatch').innerHTML=rows.map((o,i)=>{
   const [name,l1,l2]=S.specs[o.system],repeat=/重复|同号/.test(errors[i])
   const disabled=repeat?'disabled':''
   return `<div class="wsBatchRow ${errors[i]?'bad':''}" data-row="${i}">
    <div><b>${o.key}</b><small>${o.system}　/　${name}</small></div>
    <label>规格${select('size','尺码',[['','待选'],...S.sizes.map(v=>[v,v])],o.size,disabled)}</label>
    <label>${l1}<input type="number" data-value="a" min="0" max="99999" value="${o.a}" ${disabled}></label>
    <label>${l2}<input type="number" data-value="b" min="0" max="99999" value="${o.b}" ${disabled}></label>
    <span></span></div>`
  }).join('')
  checkBatch()
 }
 function checkBatch(){
  const rows=local.batch,errors=S.inspect(s,rows)
  many('.wsBatchRow').forEach((el,i)=>{
   el.classList.toggle('bad',!!errors[i])
   el.querySelector('span').textContent=errors[i]||'✓ 可接收'
   const repeat=/重复|同号/.test(errors[i])
   el.querySelectorAll('input,select').forEach(q=>q.disabled=repeat)
  })
  const n=errors.filter(v=>!v).length
  $('.wsBatchFoot').innerHTML=`<div class="wvFlex"><b>通过 ${n}　/　${rows.length}</b>
   ${n!==rows.length?link('find-error','定位问题 ↓'):''}
   ${cta('accept','接收 '+n+' 行 →',!n)}</div>`
  return errors
 }
 function acceptBatch(){
  const err=checkBatch()
  const rows=local.batch.filter((v,i)=>!err[i])
  dispatch({type:'batch',rows})
  local.batch=local.batch.filter((v,i)=>err[i]&&!/重复|同号/.test(err[i]))
  local.system=rows.find(r=>r.system===local.system)?.system||rows[0].system
  notice='接收 '+rows.length+' 份合成单据，跳过重复 '+err.filter(v=>/重复|同号/.test(v)).length+' 行'
  if(sheet?.open)sheet.close()
  mount('systems')
  if(local.batch.length)startBatch(local.batch)
 }
 function errorRow(){
  const bad=many('.wsBatchRow.bad')
  const focus=bad.find(el=>!el.querySelector('input').disabled)||bad[0]
  focus?.scrollIntoView({block:'center',behavior:'smooth'})
  focus?.querySelector(':is(select,input):not(:disabled)')?.focus({preventScroll:true})
 }
 function readFile(accept,limit,handler){
  const input=document.createElement('input')
  input.type='file';input.accept=accept
  input.onchange=async()=>{
   const f=input.files?.[0]
   if(!f)return
   try{
    B.check(f.size<=limit,'文件超出模拟模板的大小限制。')
    const text=await f.text()
    if(modal.open)handler(text)
   }catch(err){showError(err)}
  }
  input.click()
 }
 function showError(err){
  const msg=err instanceof SyntaxError?'文件格式不正确，请选择本机导出的练习。':err.message
  if(sheet?.open){
   let p=sheet.querySelector('.wsSheetError')
   if(!p){p=document.createElement('div');p.className='wsSheetError wsWarning';p.setAttribute('role','alert');sheet.querySelector('.wsSheetTop').after(p)}
   p.textContent=msg
  }else toast(msg,true)
 }

 const sceneName=k=>k?H.cases[k].name:'自由练习'
 const sceneKeys=['',...Object.keys(H.cases)]
 const packApp='MNGATA/WORKSPACES'
 function collect(){
  save()
  return sceneKeys.map(key=>readSlot(key)).filter(Boolean)
 }
 const isKit=raw=>raw?.app===packApp&&raw.version===2
 function hasRecords(){
  return sceneKeys.some(key=>{
   const p=readSlot(key)
   return p?.book?.events?.length||p?.drafts?.length
  })
 }
 function workspacePack(paired=false){
  const pack={app:packApp,version:1,current:s.scene,slots:collect()}
  if(!paired)return pack
  const run=RunDesk.archiveData()
  B.check(run,'先在整款实操里启动一轮。')
  RunDesk.verifyArchive(run)
  // Check the exported drafts too, while corrections can still be made.
  for(const entry of pack.slots)reviewPack(entry)
  return {...pack,version:2,run}
 }
 function downloadKit(){
  const text=JSON.stringify(workspacePack(true))
  B.check(new Blob([text]).size<=32*1024*1024,'合并文件过大，请分别保存整款和各份练习。')
  Studio.download('YW01-整机交接.json',text,'application/json')
 }
 function progress(){
  const loaded=collect(),n=loaded.length,empty=!hasRecords()&&RunDesk.fresh()
  openSheet('保存与接续',`<div class="wsCaption">${sceneName(s.scene)}　/　${stamp(s.time)}</div>
   <div class="wsStats"><div><small>协作单</small><b>${s.docs.length}</b></div><div><small>流程配置</small><b>${s.policies.size}</b></div><div><small>合成来源</small><b>${s.imports.size}</b></div></div>
   <p>本标签页保留协作单、流程、收藏、合成数据和有效草稿。关闭前请下载进度。</p>
   ${storageError?`<p class="wsWarning">${e(storageError)}</p>`:''}
   <div class="wsConfirm">${btn('load','接续文件 ↗') }${empty?link('save','下载空白练习 ↓'):cta('save','下载当前练习 ↓')}</div>
   ${n>1?btn('save-all','合并下载全部练习　·　'+n+' 份 ↓',false,'class="wsBridge"'):''}
   ${RunDesk.started()?`<div class="wsKit"><small>YW–01　/　整机交接</small><b>整款实操　＋　${n} 份岗位练习</b>
     <span>保留两边各自的单据和步骤。新标签页载入同一个文件即可接班。</span>
     ${btn('kit','保存整机交接文件 ↓',false,'class="wsBridge"')}
     ${link('run-hub','查看整款进度 ↗')}</div>`:!empty?'<p>启动整款实操后，可将整款进度与岗位练习一起带走。</p>':`<div class="wsKit"><small>首次体验　/　合成样例</small><b>12 张协作单　＋　首笔回款待核销</b>
    <span>一次接手两本记录。进入派工台办理当班任务，回到整款实操核对银行回执。</span>
    ${cta('kit-demo','预览整机接班样例 →')}</div>`}`)
 }
 function makePack(){
  save()
  const drafts=[...local.drafts.values()].filter(w=>local.edit[draftKey(w)]||!!w.note)
  return {book:B.pack(s),drafts}
 }
 // Replay every workspace first. A broken file can never partially replace
 // the working session or switch it to a different scene.
 function reviewPack(data){
  B.check((B.keys(data,'book drafts')||B.keys(data,'book drafts focus'))&&Array.isArray(data.drafts)&&data.drafts.length<=5000,'请使用岗位实操导出的进度文件。')
  const state=B.restore(data.book),seen=new Set()
  for(const w of data.drafts){
   checkDraft(w,state)
   const k=draftKey(w)
   B.check(!seen.has(k),'文件包含重复草稿。')
   seen.add(k)
  }
  const focus=data.focus
  if(focus){
   if(B.keys(focus,'n'))B.check(B.int(focus.n,1,state.docs.length),'单据位置无效。')
   else checkDraft(focus,state)
  }
  return {data,state}
 }
 function receivePack(text){
  previewPack(JSON.parse(text.replace(/^\ufeff/,'')))
 }
 function previewPack(raw,fromRun=false){
  const bundle=raw?.app===packApp,paired=isKit(raw)
  if(bundle)B.check((paired?B.keys(raw,'app version current slots run'):B.keys(raw,'app version current slots')&&raw.version===1)&&Array.isArray(raw.slots)&&B.int(raw.slots.length,1,sceneKeys.length),'请使用全部练习的进度包。')
  let info
  if(paired){
   try{info=RunDesk.verifyArchive(raw.run)}
   catch{throw Error('整款进度核对失败，请重新导出交接文件。')}
  }
  const entries=(bundle?raw.slots:[raw]).map(reviewPack)
  const selected=bundle?entries.find(v=>v.state.scene===raw.current):entries[0]
  B.check(selected&&new Set(entries.map(v=>v.state.scene)).size===entries.length,'班次重复或缺少当前练习。')
  const busy=paired?(!RunDesk.fresh()||hasRecords()):entries.some(({state})=>{
   const prior=readSlot(state.scene)
   return prior?.book.events.length||prior?.drafts.length
  })
  const count=entries.reduce((v,r)=>v+r.state.events.length,0)
  const list=entries.map(({state,data})=>`<div><b>${sceneName(state.scene)}${state.sealed?'　✓':''}</b><span>${state.docs.length} 张单　/　${data.drafts.length} 份草稿</span></div>`).join('')
  if(fromRun)show('inbox')
  const destination=fromRun?'整款实操':sceneName(selected.state.scene)
  openSheet('接续预检',`${paired?`<div class="wsKit"><small>YW–01　/　整款实操 · ${e(info.prefix)}</small><b>生产　${e(RunBook.plans[info.step])}</b><span>${info.orders} 张订单　·　待核销 ${info.open} 笔${info.season}</span></div>`:''}
   <p>已核对 ${count} 次岗位操作。接续后打开${destination}。</p>
   <div class="wsPackList">${list}</div>
   ${busy?`<p>${paired?'本页已有进度':'同名练习已有记录'}，请在新标签页重新选取文件。当前进度会保留。</p><div class="wsConfirm"><a target="_blank" rel="noopener" href="#station/load" class="wsMain">打开空白练习 ↗</a></div>`:
   `<div class="wsConfirm">${btn('dismiss','取消')}${cta('resume','继续这次练习 →')}</div>`}`)
  if(!busy)sheet.querySelector('[data-ws="resume"]').onclick=event=>{
   event.stopPropagation()
   if(paired){
    try{
     B.check(RunDesk.fresh()&&!hasRecords(),'本页产生了新记录，请用空白标签页接续。')
     const byScene=Object.fromEntries(entries.map(({state,data})=>[state.scene,data]))
     RunDesk.loadProgress(raw.run,fromRun,{current:raw.current,byScene})
    }catch(err){showError(err)}
    return
   }
   sheet.close()
   save()
   let localOnly=false
   for(const {data,state} of entries){
    const str=JSON.stringify(data)
    slots.set(state.scene,str)
    try{sessionStorage.setItem(keyFor(state.scene),str)}catch{localOnly=true}
   }
   const {state,data}=selected
   loadSlot(data,state)
   const last=data.drafts.at(-1)
   if(!local.focus){
    if(last)local.focus=last
    else if(s.docs.length)local.focus=byTime()[0].n
   }
   notice=localOnly?'本次只保留在内存中，请留存原文件':'已恢复 '+entries.length+' 份练习'
   mount(s.scene?'shift':last?'work':'inbox')
  }
 }
 function coach(){
  if(result().invalid)return toast(result().issue,true)
  const plan=StationCoach.plan(work,policy())
  for(const sc of plan.scenes){
   sc.result.issue||=B.constraint(s.docs[work.prev-1],work.id,sc.x,sc.art)
   if(s.scene)sc.result.issue||=H.task(s,{...work,x:sc.x})?.issue||''
  }
  plan.now=result()
  const sub=openSheet('试算助手',`<div class="wsCoach">
    <div class="wsCaption">${e(current().name)}　/　本机规则模拟</div>
    <p>${e(plan.now.issue||plan.now.note)}</p>
    <div class="wvPager">${plan.scenes.map((sc,i)=>btn('plan:'+i,e(sc.label),i===0)).join('')}</div>
    <div class="wsProposal"></div>
    <details><summary>生成交接意见</summary><p>${e(plan.memo)}</p>${btn('memo','写入意见 ↙')}</details>
   </div>`)
  function render(index){
   const sc=plan.scenes[index]
   if(!sc)return
   sub.querySelectorAll('[data-ws^="plan:"]').forEach((b,i)=>b.setAttribute('aria-pressed',i===index))
   const preview=sub.querySelector('.wsProposal')
   preview.innerHTML=`<p>${e(sc.description)}</p>
    <div class="wsComparisons"><div><small>核对字段</small><small>原输入</small><small>试算值</small></div>
    ${sc.changes.map(([k,v,o])=>`<div><span>${e(k)}</span><span>${e(v)}</span><b>${e(o)}</b></div>`).join('')}</div>
    <div class="wsForecast"><small>模拟结果　/　${sc.result.issue?'仍需处理':sc.result.dual?'会签':'复核'}</small>
     <b class="${sc.result.issue?'wsWarn':'wsOk'}">${e(sc.result.title)}</b><p>${e(sc.result.issue||sc.result.note)}</p></div>
    ${sc.proof?'<label class="wsToggle"><input type="checkbox" id="wsFiction">仅模拟取得新凭证，原始资料保持不变</label>':''}
    <div class="wsConfirm">${link('dismiss','保留当前值')}${cta('apply-plan','带回单据核对 →',sc.proof)}</div>`
   const apply=preview.querySelector('[data-ws="apply-plan"]')
   const gate=preview.querySelector('#wsFiction')
   if(gate)gate.onchange=()=>apply.disabled=!gate.checked
   apply.onclick=ev=>{
    ev.stopPropagation()
    if(gate&&!gate.checked)return
    remember()
    const memo=(sc.proof?'模拟补件。':'试算。')+sc.label+'。'+sc.changes.map(([k,v,o])=>k+' '+v+' → '+o).join('，')
    work.note=[work.note,memo].filter(Boolean).join('　').slice(0,120)
    work.x=copy(sc.x);work.art=copy(sc.art)
    sub.close();edited(true)
    toast('已带入草稿，核对后再提交。')
   }
  }
  sub.querySelectorAll('[data-ws^="plan:"]').forEach((b,i)=>b.onclick=ev=>{ev.stopPropagation();render(i)})
  sub.querySelector('[data-ws="memo"]').onclick=ev=>{
   ev.stopPropagation();remember()
   work.note=[work.note,plan.memo].filter(Boolean).join('　').slice(0,120)
   sub.close();edited(true);$('#wsMemo').focus()
  }
  render(0)
 }
 function more(){
  const t=current(),d=doc()
  openSheet('协作操作',`<div class="wsMappings">
    ${d?btn('history','协作轨迹与版本 ↗')+btn('chain:'+d.n,'上下游单据 ↗')+btn('trace:'+d.n,'回放交接 ↗')+btn('team-board','派工台 ↗'):''}
    ${btn('brief','查看依据 ↗')+btn('process','编排此任务 ↗')+btn('system:'+t.system,'系统记录　/　'+t.system+' ↗')}
    ${btn('relay-view','试填、报文与回执 ↗')+btn('record','下载交接单 ↓')+btn('progress','保存与接续 ↗')}
    ${d&&ended(d)?btn('another','从新样本开始'):''}
   </div>`)
 }
 function setField(k,v){
  const f=current().fields.find(f=>f.id===k)
  if(!editable()||!f)return
  remember()
  work.x[k]=v
  const el=$('[data-wfield="'+k+'"]')
  if(el)el.value=v
  edited()
 }
 function onChoice(k,v,el){
  if(k==='dept'){local.dept=v;fillRail();return}
  if(k==='team'){local.team=v;fillInbox();return}
  if(k==='theme'&&editable()){remember();work.art.theme=+v;edited();return}
  if(k==='reply'){
   ui.mode=+v
   many('[data-choice="reply"]').forEach(m=>m.value=v)
   return
  }
  if(k==='size'){
   const index=Number(el.closest('[data-row]').dataset.row)
   local.batch[index].size=v;checkBatch();return
  }
  if(!flowEdit)return
  if(k==='field'){
   const f=current().fields.find(f=>f.id===v)
   flowEdit.field=v
   flowEdit.limit=f?.a??0
   flowEdit.op=f?.options?2:0
   $('.wsCondition').innerHTML=conditionHTML()
  }else if(k==='next')flowEdit.next=v
  else flowEdit[k]=Number(v)
  drawFlow()
 }
 modal.addEventListener('input',event=>{
  const el=event.target,{wfield:k,art,value:batchVal}=el.dataset
  if(el.id==='wsSearch'){local.filter=el.value;fillRail();return}
  if(el.id==='wsQuery'){local.query=el.value;fillInbox();return}
  if(el.id==='wsMemo'){work.note=el.value;local.edit[draftKey(work)]=true;queueDraft();return}
  if(el.id==='wsLimit'||el.id==='wsHours'){
   flowEdit[el.id==='wsLimit'?'limit':'hours']=el.valueAsNumber
   drawFlow();return
  }
  if(batchVal){
   local.batch[+el.closest('[data-row]').dataset.row][batchVal]=el.value===''?'':el.valueAsNumber
   checkBatch();return
  }
  if(!(k||art)||readOnly)return
  if(el.tagName==='SELECT')return
  if(el!==ui.changing){remember();ui.changing=el}
  if(k)work.x[k]=el.type==='number'?el.value===''?null:el.valueAsNumber:el.value
  if(art)work.art[art]=el.type==='range'?el.valueAsNumber:el.value
  edited()
 })
 modal.addEventListener('focusout',()=>{ui.changing=null;flushDraft()})
 modal.addEventListener('change',event=>{
  const el=event.target,{choice,wfield:k}=el.dataset
  if(choice)return onChoice(choice,el.value,el)
  if(k&&el.tagName==='SELECT')return setField(k,+el.value)
  if(el.id==='wsDual'){
   flowEdit.dual=el.checked
   $('[data-choice="field"]').disabled=flowEdit.dual
   $('.wsCondition').innerHTML=flowEdit.dual?'':conditionHTML()
   drawFlow()
  }
 })
 function movePoster(event){
  const c=event.target.closest('[data-move]')
  if(!c||event.button!==0||readOnly||!modal.open)return
  const box=c.getBoundingClientRect(),a=work.art,before=copy(a),id=event.pointerId
  let moved=false
  c.setPointerCapture(id)
  c.onpointermove=event=>{
   if(event.pointerId!==id)return
   const clamp=(v,l,h)=>Math.min(h,Math.max(l,Math.round(v)))
   if(!moved){moved=true;remember()}
   if(a.visible){
    a.x=clamp(100*(event.clientX-box.x)/box.width-4,2,85)
    a.y=clamp(100*(event.clientY-box.y)/box.height,6,96)
   }else a.shift=clamp(before.shift+100*(event.clientX-start)/box.width,15,85)
   $('[data-art="shift"]').value=a.shift
   if($('[data-art="y"]'))$('[data-art="y"]').value=a.y
   cancelAnimationFrame(paintId);paintId=requestAnimationFrame(paint)
  }
  const start=event.clientX
  c.onlostpointercapture=()=>{c.onpointermove=null;if(moved)edited()}
 }
 modal.addEventListener('pointerdown',movePoster)
 function zoomView(){
  openSheet('校样　/　原始画幅',`<canvas class="wsEnlarged"></canvas><div class="wsConfirm">${btn('dismiss','返回')}${cta('png','导出 PNG ↓',!!result().issue)}</div>`,'wide')
  V.paint($('.wsEnlarged'),current(),work.x,work.art)
 }
 async function png(){
  if(result().issue)return
  const c=document.createElement('canvas')
  if(!V.paint(c,current(),work.x,work.art))return toast('等待素材载入。')
  try{
   const name='YW01-'+work.id+'-'+c.width+'x'+c.height+'.png'
   const blob=await Studio.encodeTemp(c)
   V.release()
   if(!blob)return toast('图片暂时无法导出。',true)
   Studio.saveBlob(name,blob)
  }catch{showError(Error('浏览器未允许导出图片。请用单文件版打开。'))}
 }
 function source(){
  const x=sourcePatch(current())
  if(!x)return
  remember()
  Object.assign(work.x,x)
  if(current().kind==='poster')Object.assign(work.art,{zoom:Math.min(150,Math.max(100,settings.zoom)),shift:Math.max(15,Math.min(85,settings.shift))})
  edited(true)
  toast('已复制　'+current().fields.filter(f=>Object.hasOwn(x,f.id)).map(f=>f.label).join('、'))
 }
 function copyText(){
  const text=current().kind==='ticket'?(work.art.copy.trim()||StationSupport.preview(work.id,work.x,work.art)):V.emptyCopy(result(),work.art)
  const fallback=()=>openSheet('复制拟稿',`<textarea class="wsCopy" rows="5" readonly>${e(text)}</textarea>`).querySelector('textarea').select()
  if(navigator.clipboard)navigator.clipboard.writeText(text).then(()=>toast('已复制到剪贴板'),fallback)
  else fallback()
 }

 // The handover board stays tied to the exact upstream receipts. Switching a
 // shift retains the current tab's own drafts and independent flow settings.
 function shiftView(){
  const key=previewShift||'launch',active=key===s.scene
  const held=active?null:readSlot(key),sample=active?s:held?B.restore(held.book):H.start(key)
  const m=H.track(sample),sealed=sample.sealed
  const clock=m.remaining<0?'超时 '+(-m.remaining)+' h':m.remaining===0?'到交班时间':'剩余 '+m.remaining+' h'
  const action=!active?cta('switch:'+key,held?'接续此班 →':'开始接班 →'):
   m.complete?(sealed?cta('wrap-file','下载交班单 ↓'):cta('wrap','填写交班单 →')):cta('mission:'+m.next.i,'办理下一项 →')
  return `<div class="wsScroll whBoard">
    <div class="whTop"><div class="wvPager">${Object.entries(H.cases).map(([k,c],i)=>btn('scene:'+k,pad(i+1)+'　'+c.name,key===k)).join('')}</div>
    ${s.scene?link('switch:','回自由练习 ↗'):link('open-task','自由练习 ↗')}</div>
    <div class="whSplit">
     <div class="whVisual ${key}">
      <small>YW–01　/　${sealed?'已交班':active?'当前班次':held?'已保留进度':'合成案例'}　·　${stamp(sample.time)}</small>
      <h2>${m.line.replace(/，(?!.*，)/,'，<br>')}</h2><p>${e(sealed?.note||m.hint)}</p>
      <div class="whCount"><strong>${pad(m.count)}</strong><span> / 06　项已归档</span></div>
      <div class="whRange">${m.rows.map(r=>`<i class="${r.done?'closed':r===m.next?'active':''}"></i>`).join('')}</div>
      <div class="whTime"><span>交班　${stamp(sample.begin+m.limit)}</span><b>${sealed?stamp(sealed.at)+' 交班':clock}</b></div>
      <div class="wvPager">${action}${active?link('team-board','派工台 ↗')+link('inbox','协作单 ↗'):''}</div>
     </div>
     <div class="whQueue"><div class="wvFlex"><h3>交班队列</h3><small>${active?'按回执更新':'本班单独保存'}</small></div>
      ${m.rows.map(row=>{
       const t=all.get(row.id),d=row.doc,wait=row.wait.length,focus=row===m.next
       const state=row.done?'已归档':wait?'等 '+row.wait.map(pad).join('·'):d?flags[d.status]:'待接手'
       const sub=d?ticket(d.n)+'　'+statusRole(d):'承接 '+pad(row.via)+'　'+t.dept
       const body=`<span class="whIndex">${row.done?'✓':pad(row.i+1)}</span><div><small>${e(sub)}</small><strong>${e(t.name)}</strong><p>${e(row.note)}</p></div><span class="whState">${state}${active?'　↗':''}</span>`
       const cls='whRow '+(focus?'current':row.done?'past':wait?'wait':'')
       return active?btn('mission:'+row.i,body,focus,'class="'+cls+'"'):`<div class="${cls}">${body}</div>`
      }).join('')}
     </div>
    </div><div class="whFoot"><span>模拟时钟仅在手动推进时变化。四个班次与自由练习分别保存。</span>
      ${active||!s.scene?link('progress','保存或接续进度 ↗'):link('shift','查看当前班次 ↗')}</div>
   </div>`
 }
 function shiftBar(){
  const m=H.track(s)
  return `<div class="whBar"><b>${m.name}　/　${m.count} 项已归档</b>
   <span>${m.next?e(m.next.note):s.sealed?'本班已交接':'本班回执已齐'}</span>
   ${link('shift','交班队列 ↗')}</div>`
 }
 function shiftTip(){
  if(!s.scene)return ''
  const row=H.task(s,work)
  if(!row)return ''
  const n=row.wait[0]
  const adv=n?link('mission:'+(n-1),'转到前置任务 '+pad(n)+' ↗'):editable()&&Object.keys(row.locked).length?link('base','核对交班基准 ↗'):''
  return `<div class="whNote"><small>${link('shift','接班 '+pad(row.i+1)+' / 06 ↗')}</small><p>${e(row.note)}</p>${adv}</div>`
 }
 function advanceTip(d){
  if(!s.scene||!H.task(s,d))return ''
  const m=H.track(s)
  return `<div class="whNote"><small>${m.name}　/　已归档 ${m.count} 项</small>
   ${m.complete?link('shift','前往交班 →'):link('mission:'+m.next.i,'接着办　'+e(all.get(m.next.id).name)+' ↗')}</div>`
 }
 function openMission(i){
  const row=H.track(s)?.rows[i]
  if(!row)return
  if(row.wait.length){
   const m=H.track(s)
   openSheet('先办理上游任务',`<p>${e(row.note)}</p><div class="wsTree">${row.wait.map(n=>btn('mission:'+(n-1),pad(n)+'　'+e(all.get(m.rows[n-1].id).name)+' ↗')).join('')}</div>${row.doc?link('doc:'+row.doc.n,'查看本单 ↗'):''}`)
   return
  }
  local.dept=local.filter=local.scope=''
  if(row.doc)chooseDoc(row.doc.n)
  else pick(row.id,0,row.parent.n)
  viewWork()
 }
 function shiftBase(){
  if(!editable())return
  const row=H.task(s,work)
  if(!row||row.wait.length)return
  const sub=openSheet('核对交班基准',`<p>${e(row.note)}</p>
   <dl class="wsPairs">${current().fields.filter(f=>Object.hasOwn(row.locked,f.id)).map(f=>`<div><dt>${e(f.label)}</dt><dd>${e(R.display(f,row.locked[f.id]))}</dd></div>`).join('')}</dl>
   <p>仅替换上述字段。仍需核对其余参数并手动送审。</p>
   <div class="wsConfirm">${btn('dismiss','返回')}${cta('apply-base','按基准更新草稿 →')}</div>`)
  sub.querySelector('[data-ws="apply-base"]').onclick=ev=>{
   ev.stopPropagation();remember()
   Object.assign(work.x,row.locked)
   work.note=work.note||'已核对交班记录。'+row.note
   sub.close();edited(true)
  }
 }
 function wrap(){
  const m=H.track(s)
  if(!m?.complete||s.sealed)return
  const sub=openSheet(m.name+'　/　确认交班',`<p>六项回执已齐。请记录还需下一班关注的事项。</p>
   <div class="wsTree">${m.rows.map(r=>btn('doc:'+r.doc.n,`<small>${r.doc.reply.key}</small>　${e(all.get(r.id).name)} ↗`)).join('')}</div>
   <label class="wsLong">交班要点<textarea id="whMemo" maxlength="120" rows="3" placeholder="已核对的事项、下一班的关注点"></textarea></label>
   <div class="wsConfirm">${link('dismiss','再核对') }${cta('sign','确认交班 →',true)}</div>`)
  const memo=sub.querySelector('#whMemo'),button=sub.querySelector('[data-ws=sign]')
  memo.oninput=()=>button.disabled=!memo.value.trim()
  button.onclick=ev=>{
   ev.stopPropagation()
   try{
    dispatch({type:'wrap',note:memo.value.trim()})
    sub.close();notice='交班完成，可下载本班记录。'
    mount('shift')
   }catch(err){showError(err)}
  }
 }
 function shiftFile(){
  if(!s.sealed)return
  const m=H.track(s)
  const lines=['曼斯塔 × MNGATA　/　YW-01　·　模拟交班',m.name+'　'+stamp(s.begin)+' — '+stamp(s.sealed.at),s.sealed.note,'']
  for(const r of m.rows){
   const d=r.doc
   lines.push(pad(r.i+1)+'　'+all.get(d.id).name+'　/　'+d.reply.key+'　'+d.result.title)
   for(const h of d.history.filter(h=>h.step<s.sealed.step))lines.push('  '+stamp(h.at)+'　'+h.who+'　'+B.actions[h.action]+'　'+flags[h.status]+'　'+h.note)
   lines.push('')
  }
  Studio.download('YW01-'+m.name+'-交班单.txt',lines.join('\n'))
 }

 function handle(key,arg,b){
  switch(key){
   case 'dismiss':sheet?.close();break
   case 'demo-back':confirmDemo();break
   case 'close':modal.close();break
   case 'home':case 'open-task':viewWork();break
   case 'tab':mount(arg);break
   case 'shift':previewShift=s.scene||previewShift;mount('shift');break
   case 'switch':switchSlot(arg);mount(arg?'shift':'work');break
   case 'scene':previewShift=arg;mount('shift');break
   case 'mission':openMission(+arg);break
   case 'base':shiftBase();break
   case 'wrap':wrap();break
   case 'wrap-file':shiftFile();break
   case 'inbox':mount('inbox');break
   case 'open-day':day();break
   case 'team-board':local.worker='';mount('team');break
   case 'worker':local.worker=local.worker===arg?'':arg;mount('team',true);break
   case 'dispatch-csv':T.exportTable(s,local.worker);break
   case 'assign':assignment(+arg);break
   case 'support':
    StationSupport.open(copy(work),{open:openSheet,read:readOnly,save:(chat,body,memo)=>{
     remember()
     work.art.chat=chat;work.art.copy=body
     if(chat.manual)work.x.urgency=1
     else work.x.proof=0
     work.note=memo
     edited(true)
     toast(chat.manual?'已准备人工转交说明，提交异常后留档。':'拟答已写回，仍需原岗复核。')
    }})
    break
   case 'receive-lot':case 'inspect-lot':{
    if(result().invalid)return toast('请补齐数量后再核对。',true)
    Q[key==='receive-lot'?'receive':'inspect'](copy(work),{
     read:readOnly,open:openSheet,
     save:(x,art)=>{remember();Object.assign(work.x,x);Object.assign(work.art,art);edited(true)}
    })
    break
   }
   case 'track-lot':{
    const root=Q.find(s,work)
    if(root)Q.chart(s,root,{open:openSheet,go:(prev,id)=>{pick(id,0,prev);viewWork()}})
    break
   }
   case 'take-owner':assignment(+arg,0,true);break
   case 'trace':T.trace(s,+arg,+b,{open:openSheet});break
   case 'process':mount('flow');break
   case 'try':pick(arg,1);viewWork();break
   case 'to':pick(arg);viewWork();break
   case 'all-docs':local.query=local.inbox=local.team='';mount('inbox');break
   case 'rail':$('.wsBody').classList.add('open');$('#wsSearch').focus();break
   case 'rail-close':$('.wsBody').classList.remove('open');break
   case 'clear':local.filter=local.dept=local.scope='';mount('work');break
   case 'scope':local.scope=arg;many('[data-ws^="scope:"]').forEach(el=>el.setAttribute('aria-pressed',el.dataset.ws==='scope:'+arg));fillRail();break
   case 'pin':dispatch({type:'pin',id:work.id});mount('work',true);break
   case 'draft':{
    const row=[...local.drafts.values()][+arg]
    if(!row)break
    if(row.n)chooseDoc(row.n)
    else pick(row.id,row.b,row.prev,row.ref)
    viewWork();break
   }
   case 'issue':pick(arg,1);viewWork();break
   case 'pick':{
    const draft=[...local.drafts.values()].findLast(v=>v.id===arg&&!v.n&&local.edit[draftKey(v)])
    const d=byTime().find(v=>v.id===arg&&!ended(v))
    if(d&&local.scope!=='draft')chooseDoc(d.n)
    else if(draft)pick(arg,draft.b,draft.prev,draft.ref)
    else pick(arg)
    viewWork();break
   }
   case 'case':if(+arg!==work.b||doc()&&ended(doc())){pick(work.id,+arg);viewWork()}break
   case 'doc':chooseDoc(+arg);viewWork();break
   case 'another':pick(work.id,work.b);viewWork();break
   case 'pass':
    if(arg==='17-04'&&doc()?.id==='17-03'&&!doc().x.bad)return toast('当前没有隔离件。')
    pick(arg,0,work.n);viewWork();break
   case 'origin':if(work.prev){chooseDoc(work.prev);viewWork()}else showRaw(work.ref);break
   case 'undo':if(ui.undo.length){work=ui.undo.pop();edited(true)}break
   case 'restore':{
    remember()
    const d=doc(),reset=d||fresh(work.id,work.b,work.prev,work.ref)
    work.x=copy(reset.x);work.art=copy(reset.art)
    edited(true);break
   }
   case 'point':case 'lens':case 'shot':ui[key]=+arg;redrawVisual(true);break
   case 'date':ui.dateField=arg;redrawVisual(true);break
   case 'focus':ui.point=+b;redrawVisual(true);$('[data-wfield="'+arg+'"]')?.focus();break
   case 'set':setField(arg,+b);break
   case 'group':if(editable()){remember();work.art.group^=1<<(+arg);edited()}break
   case 'frame':ui.liveFrame=+arg;ui.livePaused=true;redrawVisual(true);break
   case 'live':ui.livePaused=!ui.livePaused;redrawVisual(true);break
   case 'caption':if(editable()){remember();work.art.visible=!work.art.visible;edited(true)}break
   case 'png':png();break
   case 'variants':case 'movie':{
    const r=result()
    if(r.issue&&!(key==='movie'&&r.issue.includes('字幕中')))return toast(r.issue,true)
    if(mediaState!=='ready'){
     if(mediaState==='failed')loadMedia()
     else ensureMedia()
     return toast('正在载入本机素材，完成后请再试。')
    }
    StationMedia[key](copy(work),{
     open:openSheet,editable:editable(),fail:showError,
     change:x=>{remember();work.x=copy(x);edited(true)},
     saveReel:reel=>{if(editable()){remember();work.art.reel=copy(reel);edited(true)}}
    })
    break
   }
   case 'zoomview':zoomView();break
   case 'media':loadMedia().then(()=>redrawVisual());break
   case 'copy':copyText();break
   case 'adopt':case 'generate':{
    if(!editable())break
    const r=result()
    if(r.invalid)return toast(r.issue,true)
    remember()
    if(current().kind==='ticket'){
     work.art.copy=StationSupport.preview(work.id,work.x,work.art,key==='generate')
    }else{
     const notes=['云纹外套　/　','关于 YW-01，','今日款式笔记　·　']
     work.art.copy=((key==='adopt'?'':notes[ui.rephrase=((ui.rephrase??-1)+1)%3])+r.note).slice(0,200)
    }
    edited(true);$('[data-art="copy"]')?.focus();break
   }
   case 'pilot':source();break
   case 'preview':$('.wsCenter').scrollIntoView({behavior:reduced.matches?'instant':'smooth',block:'start'});break
   case 'params':$('.wsInspector').scrollIntoView({behavior:reduced.matches?'instant':'smooth',block:'start'});break
   case 'node':brief(arg);break
   case 'brief':brief();break
   case 'more':more();break
   case 'coach':coach();break
   case 'history':showHistory();break
   case 'preflight':preflight();break
   case 'sim':ui.sim=+arg;mount('flow',true);break
   case 'replay':drawFlow();break
   case 'flow-reset':flowEdit=B.defaultPolicy(work.id);mount('flow',true);break
   case 'flow-save':publishFlow();break
   case 'flow-undo':flowEdit=copy(B.currentPolicy(s,work.id));mount('flow',true);break
   case 'test-task':publishFlow(true);break
   case 'filter':local.inbox=arg;mount('inbox',true);break
   case 'report-filter':local.inbox=arg;local.query=local.team='';mount('inbox');break
   case 'csv':csv();break
   case 'record':record();break
   case 'chain':tree(+arg);break
   case 'dept':local.dept=arg;local.filter=local.scope='';pick(arg+'-01');viewWork();if(matchMedia('(max-width:1000px)').matches)handle('rail');break
   case 'time':openSheet('推进模拟时间',`<p>当前为 ${stamp(s.time)}。到期单据会被标记，时间变化不会代替审批。</p><div class="wvPager">${[1,4,8,24].map(n=>btn('advance:'+n,'+ '+n+' 小时')).join('')}</div>`);break
   case 'advance':dispatch({type:'time',hours:+arg});mount(page==='team'?'team':'inbox');break
   case 'system':local.system=arg;mount('systems',true);break
   case 'raw':showRaw(arg);break
   case 'source':pick(arg,0,0,b);viewWork();break
   case 'sys-tasks':openSheet(local.system+'　/　关联岗位',`<div class="wsMappings">${[...all.values()].filter(t=>t.system===local.system).map(t=>btn('to:'+t.id,e(t.name)+' ↗')).join('')}</div>`);break
   case 'relay':relayCatalogue();break
   case 'relay-view':{
    if(result().invalid)return toast(result().issue,true)
    const d=doc()
    StationRelay.open(copy(work),d,{open:openSheet,back:d?.status==='ready'&&!B.waiting(d)?preflight:null})
    break
   }
   case 'batch':startBatch(local.batch?.length?local.batch:null);break
   case 'upload':readFile('.csv',65536,text=>startBatch(S.parse(text)));break
   case 'find-error':errorRow();break
   case 'accept':acceptBatch();break
   case 'template':Studio.download('YW01-合成数据模板.csv',S.table(S.fixture(false,batchNo())),'text/csv');break
   case 'progress':progress();break
   case 'save':Studio.download('YW01-岗位实操.json',JSON.stringify(makePack()),'application/json');break
   case 'save-all':Studio.download('YW01-全部练习.json',JSON.stringify(workspacePack()),'application/json');break
   case 'kit-demo':{
    const state=H.day()
    previewPack({app:packApp,version:2,current:'',run:RunScenes.make('bank'),slots:[{book:B.pack(state),drafts:[],focus:{n:2}}]})
    break
   }
   case 'run-queue':modal.close();RunDesk.queue();break
   case 'run-hub':modal.close();RunDesk.hub();break
   case 'kit':downloadKit();break
   case 'load':readFile('.json',32*1024*1024,receivePack);break
   default:if(Object.hasOwn(B.actions,key))post(key)
  }
 }
 modal.addEventListener('click',event=>{
  const button=event.target.closest('[data-ws]')
  if(!button||button.disabled)return
  const [key,arg,b]=button.dataset.ws.split(':')
  if(key==='inspect-node')return
  if(sheet?.open&&button.closest('dialog')===sheet&&!['png','record','save','save-all','kit','load','accept','find-error','flow-save'].includes(key))sheet.close()
  try{handle(key,arg,b)}catch(err){showError(err)}
 })
 modal.addEventListener('cancel',ev=>{
  if(ev.target!==modal)return
  if($('.wsBody.open')){
   ev.preventDefault();handle('rail-close')
  }
 })
 modal.addEventListener('close',ev=>{
  if(ev.target!==modal||modal.open)return
  if(sheet?.open)sheet.close()
  clearTimers();save()
  clearTimeout(toastTimer)
  V.release()
  modal.replaceChildren()
  if(/^#station(?:\/|$)/.test(location.hash))historyExit()
  schedule()
 })
 function historyExit(){
  try{window.history.replaceState(null,'',location.href.split('#')[0])}catch{}
 }
 function relayCatalogue(){
  StationRelay.catalogue({open:openSheet,take:(id,b)=>{pick(id,b);viewWork()}})
 }
 function route(){
  const shift=location.hash.match(/^#station\/shift\/([a-z]+)$/)
  if(shift&&Object.hasOwn(H.cases,shift[1])){
   previewShift=shift[1];show('shift');return
  }
  if(location.hash==='#station/day'){
   show('team')
   if(!s.events.length&&!local.drafts.size&&!s.scene)day()
   return
  }
  const m=location.hash.match(/^#station(?:\/(inbox|systems|flow|report|load|shift|relay|team|\d{2}-\d{2}))?(?:\/([AB]))?$/)
  if(!m)return
  if(m[1]==='relay'){show('systems');relayCatalogue();return}
  show(['team','shift'].includes(m[1])||tabs.some(([k])=>k===m[1])?m[1]:'work',all.has(m[1])?m[1]:undefined,+(m[2]==='B'))
  if(m[1]==='load')progress()
 }
 function launchSource(f,id,prepared=null){
  const incoming=prepared||StationLinks.from(f,id,sourcePatch)
  if(incoming.warning){
   if(f==='workflow'){
    const line=document.getElementById('pending')
    line.textContent=incoming.warning;line.hidden=false;line.scrollIntoView({block:'nearest'})
   }
   return
  }
  const t=all.get(incoming.id)
  const title=({bench:'AI 工作台',workflow:'工作流',sop:'岗位 SOP',pilot:'整款实操',page:'演示页',intake:'原单交接'})[f]
  const base=fresh(t.id,0)
  const fields=t.fields.filter(q=>Object.hasOwn(incoming.x,q.id))
  if(!fields.length&&!Object.keys(incoming.art||{}).length){
   show('work',t.id,0)
   toast(t.name+'　·　独立样本')
   return
  }
  const skipped=[]
  for(const q of fields){
   const x={...base.x,[q.id]:incoming.x[q.id]}
   try{R.evaluate(t.id,x);base.x=x}catch{skipped.push(q.label)}
  }
  Object.assign(base.art,incoming.art)
  if(prepared)base.note=prepared.memo
  if(base.art.copy.length>200){base.art.copy='';skipped.push('超长草稿')}
  base.art.origin=(title+'　·　'+incoming.note).slice(0,160)
  base.b=Number(!!B.outcome(t.id,base.x,B.currentPolicy(s,t.id),base.art).issue)
  const present=active(t.id,base.b,0,'')
  const use=()=>{
   keep()
   local.dept=local.scope=local.filter=''
   work=base;resetUI();local.edit[draftKey(work)]=true
   notice='已带入'+title+'　·　原页数据保持不变'
   show()
  }
  if(!modal.open)modal.showModal()
  if(!skipped.length&&!present&&!local.edit[draftKey(base)]&&(fields.length||incoming.art?.copy)){
   use()
  }else{
   show('work',base.id,base.b)
   const reason=skipped.length?'这些字段超出练习范围，无法带入　'+skipped.join('、'):present?'已有在办协作单 '+ticket(present.n)+'，当前版本保留。':!fields.length&&!incoming.art?.copy?'此环节使用独立样本，原页数据保持不变。':'已有草稿，选择是否另取本页参数。'
   const sub=openSheet(title+'　/　'+t.name,`<p>${e(reason)}</p>
     ${!skipped.length&&fields.length?snapshot(t,base):''}
     <div class="wsConfirm">${btn('dismiss',present?'继续在办单':'保留现有值')}
     ${present||skipped.length||(!fields.length&&!incoming.art?.copy)?'':cta('take-snapshot','采用本页值')}</div>`)
   const take=sub.querySelector('[data-ws="take-snapshot"]')
   if(take)take.onclick=ev=>{
    ev.stopPropagation();sub.close();const old=copy(work);use();ui.undo=[old];update(false)
   }
  }
 }
 document.addEventListener('click',event=>{
  const el=event.target.closest('button[data-ws-open]')
  if(!el)return
  event.preventDefault()
  if(el.dataset.wsFrom==='handover'&&returnTrip){
   chooseDoc(returnTrip.n)
   return show()
  }
  releaseTrip()
  if(el.dataset.screen==='load'){show('inbox');progress();return}
  if(el.dataset.wsFrom)return launchSource(el.dataset.wsFrom,el.dataset.wsOpen)
  show(el.dataset.screen||'work',el.dataset.wsOpen,Number(el.dataset.variant)||0)
 })
 addEventListener('hashchange',route)
 addEventListener('load',route)
 document.addEventListener('visibilitychange',()=>{
  if(document.hidden)flushDraft()
  syncVisuals()
 })
 reduced.addEventListener('change',syncVisuals)
 addEventListener('pagehide',()=>{if(work)save()})
 return {show,hasRecords,downloadKit,isKit,releaseTrip,pendingJobs,openPending,activeScene:()=>s.scene,intake:d=>launchSource('intake',d.id,d),previewKit:raw=>previewPack(raw,true),progress:()=>{show('inbox');progress()}}
})()
