// One work surface for signed lots, using the existing modal, archive and queue.
// Switching views or previewing a calculation never commits an operation.
const SeasonDesk=(()=>{
 const B=SeasonBook,S=SeasonSource,V=SeasonViews
 const {num,tabs,symbols,link,line,caption,title,note,pair,small,metrics,select,field,fee,vector,grid,panel,subtitle,stockTable,depotTable,tag,batchName,network,map,vertical,beams}=V
 const {roles,stores,depots,sum,zero,each,combine,mix,available,sellable,totals}=B
 const {money,sizes}=OrderBook,{safe,icon}=Studio
 const hand=(type,id,label)=>SeasonRelay.button(s,type,id,label)
 const byCode=code=>S.scenes.find(x=>x[0]===code)
 const onDesk=()=>content.querySelector('.snShell')
 const smallScreen=()=>matchMedia('(max-width: 760px)').matches
 const jobButtons=jobs=>jobs.map(job=>line('job:'+job.k.slice(7),job.subject,job.status+' · '+job.owner,false,job.risk)).join('')
 const entry=()=>link('open','<span><b>续单经营 ↗</b><small>多批次 · 双仓 · 结账</small></span>'+icon(signs.layers),'snDoor','aria-haspopup="dialog"')
 let rows=[],row,s,tab='board',idx=0,at=0,role=-1,edit=false,view,back='',hint='',alert='',chosen='split'
 let actions=[],hooks=[],drafts=new Map(),quoteDraft=null,plans=[]
 let playing=false,timer,review,reviewBack
 function pause(){
  SeasonStory.stop()
  review?.stop()
  playing=false
  clearTimeout(timer)
 }
 function replayTick(root){
  const button=root.querySelector('[data-sn="play"]')
  if(!button||!playing)return
  button.focus({preventScroll:true})
  timer=setTimeout(()=>{
   if(!dialog.open||!root.isConnected||!playing)return pause()
   if(document.hidden)return replayTick(root)
   go('log',idx>=s.trail.length?1:idx+1,'stay')
  },2600)
 }
 const stamp=()=>[s.base.id,s.trail.length,tab,idx,tab==='move'?at:0,edit].join('/')
 // Keep incomplete form input in the current browser tab only. A new
 // event invalidates forms for that lot, not other lots under discussion.
 const localDraft='mngata.season.forms.v1:'+location.pathname
 function readInputs(){
  try{
   const data=JSON.parse(sessionStorage.getItem(localDraft)||'[]')
   if(!Array.isArray(data)||data.length>80)return
   for(const [key,pairs] of data){
    if(typeof key!=='string'||key.length>120||!Array.isArray(pairs)||pairs.length>32)continue
    const ok=pairs.every(([k,v])=>typeof k==='string'&&/^[a-zA-Z0-9]{1,24}$/.test(k)&&!['role','lot'].includes(k)&&typeof v==='string'&&v.length<=24)
    if(ok)drafts.set(key,new Map(pairs))
   }
  }catch{drafts.clear()}
 }
 readInputs()
 function keepInputs(){
  while(drafts.size>80)drafts.delete(drafts.keys().next().value)
  try{
   sessionStorage.setItem(localDraft,JSON.stringify([...drafts].map(([k,v])=>[k,[...v]])))
   return true
  }catch{return false}
 }
 function markInputs(root,ok){
  const label=root.querySelector('.snForget')
  if(!label)return
  label.hidden=!drafts.has(stamp())
  label.textContent=(ok?'本页草稿':'临时输入')+' · 还原'
  label.title=ok?'仅本标签页暂存，不写入进度文件。点击恢复默认填值。':'本页缓存不可用，刷新前请先办理。'
 }
 function switchHash(path){
  if(!location.hash.startsWith('#season'))back=location.hash
  history.replaceState(null,'','#season/'+path)
 }
 function leave(){
  if(location.hash.startsWith('#season'))history.replaceState(null,'',back||'#home')
 }
 const jump=(base,t='board',id=0)=>'lot:'+base.i+':'+t+':'+id
 const prev=()=>link('hub','首单进度 ↗')
 const save=()=>link('save','整款进度 ↓')
 const tray=(...args)=>`<div class="snActions">${args.join('')}</div>`
 const primary=(key,label)=>link(key,label,'cta')
 const bar=(x,span)=>`<div class="snBar"><i style="--v:${Math.min(100,Math.max(0,100*x/Math.max(span,1)))}%"></i></div>`
 const tabsHtml=()=>`<div class="snTabs" role="group" aria-label="本批环节">${Object.keys(tabs).map((key,i)=>
  link('tab:'+key,icon(signs[symbols[i]])+tabs[key],'snTab','aria-pressed="'+(key===(tab==='compare'?'orders':tab==='trace'?'board':tab==='review'?'end':tab))+'"')).join('')}</div>`
 /** @param {boolean|'stay'} [move] Restore the open panel on in-place updates. */
 function mount(body,move=false){
  const same=!!onDesk(),scroll=same?dialog.scrollTop:0,expanded=same&&onDesk().querySelector('details[name=after][open]')?.className
  popup(`<div class="exerciseDesk snShell" data-view="${view}" data-tab="${tab}">${body}</div>`)
  const root=onDesk()
  const focus=root.querySelector(move===true&&smallScreen()?'.snRight':'h2')||root.querySelector('h2')
  focus.tabIndex=-1;focus.focus({preventScroll:true})
  dialog.scrollTop=0
  if(move==='stay'){
   const details=expanded&&root.querySelector('details.'+expanded)
   if(details)details.open=true
   dialog.scrollTop=scroll
  }
  root.onclick=e=>{
   const el=e.target.closest('button')
   if(!el||!root.isConnected)return
   try{
    if(el.dataset.act!==undefined)perform(el)
    else if(el.dataset.sn)navigate(el.dataset.sn,el)
   }catch(err){error(err.message,el)}
  }
  root.onsubmit=e=>e.preventDefault()
  if(view==='desk'){
   const cache=drafts.get(stamp())
   for(const input of root.querySelectorAll('input[name],select[name]')){
    if(cache?.has(input.name))input.value=cache.get(input.name)
   }
   markInputs(root,true)
   root.oninput=e=>{
    const f=e.target
    if(!f.name||f.name==='role'||f.name==='lot')return
    if(tab==='trace')return SeasonLens.update(root,'text')
    const store=drafts.get(stamp())||new Map()
    store.set(f.name,f.value)
    drafts.delete(stamp())
    drafts.set(stamp(),store)
    markInputs(root,keepInputs())
    root.querySelectorAll('.snAsk,.snWarn').forEach(n=>n.remove())
    calculate(root)
   }
   root.onchange=e=>{
    const f=e.target
    if(playing)pause()
    if(f.name==='role'){
     role=Number(f.value);hint='经办岗已切换 · '+(roles[role]||'自动跟随')
     render('stay')
    }else if(f.name==='lot')show(+f.value)
   }
   calculate(root)
   if(tab==='trace')SeasonLens.update(root,'text')
  }
  beams(root)
  if(view==='desk'&&tab==='log'){
   const current=root.querySelector('.snRecords [aria-pressed=true]')
   if(current&&!smallScreen()){
    const list=current.parentElement
    list.scrollTop=current.getBoundingClientRect().top-list.getBoundingClientRect().top-list.clientHeight/2+current.offsetHeight/2
   }
   replayTick(root)
  }
 }
 function error(message,el){
  const root=onDesk()
  if(!root||!el?.isConnected)return
  root.querySelectorAll('.snWarn').forEach(n=>n.remove())
  const node=document.createElement('div')
  node.className='snWarn';node.setAttribute('role','alert')
  node.textContent=message||'请核对当前单据。'
  ;(el.closest('.snActions')||el).after(node)
  node.scrollIntoView({block:'nearest',behavior:'instant'})
 }
 function lobby(code='split'){
  pause()
  const sc=byCode(code)||byCode('split')
  chosen=sc[0];view='lobby';tab='';actions=[];hooks=[]
  const busy=!RunDesk.fresh(),n=S.scenes.indexOf(sc)
  const list=S.scenes.map(([key,name,desc],i)=>link('pick:'+key,
   `<i>${num(i+1)}</i><b>${name}</b><span>${desc}</span>`,'snScene','aria-pressed="'+(sc[0]===key)+'"')).join('')
  const swap=RunDesk.cycles().length
  const start=busy?`<a class="cta" href="#season/${sc[0]}" rel="noopener" target="_blank">新标签页演练 ↗</a>`:primary('begin:'+sc[0],'接手这批货 →')
  mount(`<div class="snTop"><h2>续单经营</h2><span class="snMark">YW-01　/　本机模拟</span><div class="snTools">${swap?link('resume','返回当前批次 →'):prev()}${busy?'':link('load','载入进度 ↗')}</div></div>
   <div class="snLobby">
    <div class="snCover" data-scene="${chosen}"><div class="snCoverText"><span class="snCode">情境　${num(n+1)} / ${S.scenes.length}</span>
     <h3>${sc[1]}</h3><b>${sc[2]}</b><p>${sc[3]}</p>${tray(start,link('story','先看全程 ↗','snWatch'))}
     ${busy?note('本页保留现有进度。'):''}</div></div>
    <div class="snPick">${caption('从哪一环接手？','<small>'+S.scenes.length+' 个情境</small>')}<div>${list}</div></div>
   </div><div class="snFoot"><span>云纹外套　·　首单与续单分开记账</span>${swap?prev():link('directory','目录 ↗')}</div>`)
  switchHash(chosen)
 }
 function story(seq=0){
  pause()
  view='story';tab='';actions=[];hooks=[]
  mount(SeasonStory.markup())
  SeasonStory.attach(onDesk(),seq,n=>switchHash('story/'+n))
 }
 function open(){
  rows=RunDesk.cycles()
  if(!rows.length)return lobby()
  show((rows.findLast(r=>!r.state.closed)||rows.at(-1)).i,'board')
 }
 function show(i,t='board',id=0,editing=false){
  pause()
  rows=RunDesk.cycles()
  row=rows.find(r=>r.i===i)
  if(!row)return lobby()
  s=row.state;at=0;alert='';hint='';view='desk'
  go(t,id,false,editing)
 }
 function go(t,id=0,move=false,editing=false){
  review?.stop()
  if(t!=='log'&&t!=='review')reviewBack=null
  if(!['compare','trace','review'].includes(t)&&!Object.hasOwn(tabs,t))t='board'
  tab=t;idx=Number.isSafeInteger(id)&&id>=0?id:0
  if((tab==='orders'||tab==='compare')&&idx>s.orders.length||tab==='move'&&idx>s.moves.length||tab==='cash'&&idx>s.docs.length||tab==='price'&&idx>3)idx=0
  if(tab==='orders'&&!idx&&id!==-1)idx=s.orders.findLast(o=>!['done','void'].includes(o.status))?.id||0
  if(tab==='cash'&&!idx)idx=s.cash.docs.findIndex(d=>d.left)+1||1
  if(tab==='price'&&!idx)idx=1
  if(tab==='review'&&idx>B.period(s).no)idx=0
  if(tab==='move'&&idx)at=s.moves[idx-1].to
  edit=!!(editing&&tab==='orders'&&s.orders[idx-1]?.status==='locked')
  render(move)
 }
 let lesson=null
 function coach(){
  if(lesson?.key!==s.base.id||tab==='trace'||tab==='review')return ''
  const n=s.trail.length,frame=lesson.frames[n]
  if(!frame)return ''
  const step=SeasonStory.reference(frame)
  return `<div class="snLesson">
   <span>跟做　${num(n+1)} / ${lesson.frames.length}</span>
   <b>${frame.event.role} · ${frame.event.label}</b>
   ${link('example',step.values?'带入示例 ↗':'定位操作 ↗')+link('free','退出跟做')}</div>`
 }
 function example(){
  if(lesson?.key!==s.base.id)return
  const f=lesson.frames[s.trail.length]
  if(!f)return
  const step=SeasonStory.reference(f)
  if(step.op==='send')at=step.at
  go(step.tab,step.id,true)
  const root=onDesk()
  if(step.op==='claim')root.querySelector('.snClaim').open=true
  if(step.values)fill(step.values)
  const choices=root.querySelectorAll('[data-op="'+step.op+'"]')
  const btn=choices.length>1?choices[step.at]:choices[0]
  const focus=btn||root.querySelector('[data-sn="as:'+f.e.actor+'"]')
  if(focus){
   focus.classList.add('snExample')
   focus.focus({preventScroll:true})
   focus.scrollIntoView({block:'nearest',behavior:'instant'})
  }
 }
 function render(move=false){
  const base=s.base
  actions=[];hooks=[]
  const pages={board,review:()=>{
   const saved=reviewBack?.s===s&&reviewBack.period===idx?reviewBack:null
   review=SeasonReview.chart(s,events(),idx,saved)
   reviewBack=null
   return review.body
  },trace:()=>SeasonLens.page(rows,orderStatus),batch,move:transfer,price,orders,compare,cash,end,log:trail}
  const locked=base&&s.phase!=='selling'&&!['batch','board','log','trace'].includes(tab)
  const body=locked?panel(sourceFigure(),title('先签收本批货品',subtitle(s))+note('完成生产、复验与分码实收后，开放双仓、订单和结账。')+primary('tab:batch','办理投产入库 →')):pages[tab]()
  const lot=tab==='trace'?'<span class="snMark">全款联查</span>':rows.length>1?select('lot','',rows.map(r=>[r.i,tag(r.base)+' '+r.base.name]),base.i).replace('<select','<select aria-label="切换批次"'):`<span class="snMark">${tag(base)} · ${base.name}</span>`
  const who=tab==='trace'||tab==='review'?'':select('role','',[[-1,'自动跟岗'],...roles.map((r,j)=>[j,r])],role).replace('<select','<select aria-label="经办岗位"')
  const last=s.trail.at(-1)
  const lookup=tab==='trace'?link('tab:board','返回本批 ↗'):link('tab:trace','全款联查 ↗')
  const exception=!!alert||/失败|未入账|未明|滞留|退回|短收|挂起|差异待核/.test(last?.label||'')
  const strip=tab==='trace'?'<div class="snStrip"><span>云纹外套　/　首单与续单 · 累计</span><span>本机模拟</span></div>':
   `<div class="snStrip"><span>${batchName(base)}　/　第 ${B.period(s).no} 期 · ${subtitle(s)}</span><span role="status" class="${exception?'snCaution':''}">${safe(alert||hint||(last?last.label:base.label))}</span><button type="button" hidden class="snForget" data-sn="forget"></button></div>`
  mount(`<div class="snTop"><h2>续单经营</h2>${lot}<div class="snTools">${who}${link('queue','岗位待办 ↗')+save()}</div></div>
    ${tabsHtml()}${tab==='review'?'':strip}${coach()}${body}
    <div class="snFoot"><span>${base.id}　·　本机模拟</span>${lookup+link('origin','验收原单 ↗')+prev()+link('scenes','换情境 ↗')+(StationDesk.hasRecords()?link('kit','整机交接 ↓'):'')+link('csv','本批明细 ↓')}</div>`,move)
  if(tab==='review'&&!locked)review.start(onDesk(),no=>{
   reviewBack={...review.cursor(),period:no}
   go('review',no,'stay')
  })
  hint=''
  switchHash('b/'+base.i+'/'+tab+'/'+(tab==='orders'&&!idx?-1:idx)+(edit?'/edit':'')+(lesson?.key===s.base.id?'/guided':''))
 }
 function read(root){
  const value=k=>root.querySelector('[name="'+k+'"]')?.value.trim()||''
  const n=k=>/^\d{1,8}$/.test(value(k))?+value(k):NaN
  const cents=k=>/^-?\d{1,9}(?:\.\d{1,2})?$/.test(value(k))?Math.round(Number(value(k))*100):NaN
  return {value,n,cents,vec:k=>each(i=>n(k+i))}
 }
 function calculate(root){
  for(const fn of hooks)fn(root,read(root))
 }
 function calc(fn){
  const id='snCalc'+hooks.length
  hooks.push((root,r)=>{
   const el=root.querySelector('#'+id)
   if(!el)return
   try{el.innerHTML=fn(r)}catch(err){el.innerHTML=note(safe(err.message),true)}
  })
  return `<div class="snPreview" id="${id}" aria-live="polite"></div>`
 }
 function act(op,name,params={},main=true,question=''){
  const owner=B.actor(op)
  if(role!==-1&&role!==owner)return link('as:'+owner,'切换至'+roles[owner]+' · '+name,'snSwap')
  const id=actions.push({op,params,name,question})-1
  return `<button type="button" class="${main?'cta':'snLink'}" data-act="${id}" data-op="${op}" title="${roles[owner]}经办">${name}</button>`
 }
 function perform(btn){
  const root=onDesk(),a=actions[+btn.dataset.act]
  const {op,params,question}=a
  const data=typeof params==='function'?params(read(root)):params
  const event=B.command(s,op,data,role<0?undefined:role)
  if(question&&!btn.closest('.snAsk')){
   B.apply(s,event)
   root.querySelectorAll('.snAsk,.snWarn').forEach(n=>n.remove())
   const label=typeof question==='function'?question(data):question
   const box=btn.closest('.snActions')||btn
   box.insertAdjacentHTML('afterend',`<div class="snAsk" role="group" aria-label="再次确认"><b>${label}</b>
     ${tray(`<button type="button" data-act="${btn.dataset.act}" data-yes class="cta">确认${a.name.replace(/[ →↗]/g,'')}</button>`,link('cancel','返回核对'))}</div>`)
   const node=box.nextElementSibling
   node.scrollIntoView({block:'nearest',behavior:'instant'});node.querySelector('button').focus({preventScroll:true});return
  }
  const result=RunDesk.commitSeason(s.base,event)
  s=row.state=result.state;hint=s.trail.at(-1).label;alert=result.warn
  if(lesson?.key===s.base.id){
   if(!SeasonStory.matches(event,lesson.frames[event.seq-1]?.e)){
    hint+=' · 已进入自选分支'
    lesson=null
   }else if(event.seq===lesson.frames.length){
    hint='两期均已核平 · 跟做完成'
    lesson=null
   }
  }
  for(const k of drafts.keys())if(k.startsWith(s.base.id+'/'))drafts.delete(k)
  keepInputs()
  if(quoteDraft?.id===s.base.id)quoteDraft=null
  if(op==='send'){idx=s.moves.length;at=1-data.at}
  if(op==='lock')idx=s.orders.length
  if(op==='amend')edit=false
  if(op==='carry'){tab='board';idx=0}
  render('action')
 }

 function navigate(key,el){
  const [op,a,b,c]=key.split(':'),id=+a
  if(op==='play'){
   if(playing){pause();return render('stay')}
   playing=true
   return go('log',idx&&idx<s.trail.length?idx:1,'stay')
  }
  if(playing){
   pause()
   el.closest('.snShell').querySelector('[data-sn=play]').textContent='继续回放'
  }
  if(op==='pick')return lobby(a)
  if(op==='story')return story()
  if(op==='begin'){
   if(!RunDesk.fresh())return lobby(a)
   return RunDesk.loadProgress(S.make(a),false,null,'start-'+a)
  }
  if(op==='resume')return open()
  if(op==='scenes')return lobby(chosen)
  if(op==='example')return example()
  if(op==='free'){lesson=null;return render('stay')}
  if(op==='forget'){
   drafts.delete(stamp());keepInputs()
   if(tab==='compare')quoteDraft=null
   return render('stay')
  }
  if(op==='save')return RunDesk.archive()
  if(op==='kit')return StationDesk.downloadKit()
  if(op==='csv')return download()
  if(op==='load'||op==='hub'||op==='queue'||op==='origin'||op==='directory'){
   leave()
   if(op==='load')return RunDesk.chooseFile()
   if(op==='directory')return document.getElementById('directory').click()
   if(op==='origin')return RunDesk.follow(s.base.i)
   if(op==='hub')return RunDesk.hub()
   return RunDesk.queue()
  }
  if(op==='lens')return SeasonLens.update(onDesk(),a,b)
  if(op==='pilotOrder'||op==='pilotCash'){
   leave()
   return op==='pilotOrder'?OrderDesk.show(id):CashDesk.show(CashDesk.summary().docs[id-1].ref)
  }
  if(op==='lot'||op==='job')return show(id,b,+c)
  if(op==='tab')return go(a,+b,(b!==undefined&&a!=='review')||a==='trace')
  if(op==='cancel')return el.closest('.snAsk')?.remove()
  if(op==='as'){role=id;hint='已切换至'+roles[id]+'，请确认办理。';return render('stay')}
  if(op==='depot'){at=id;return go('move',0,true)}
  if(op==='warehouse')return fill({first:id})
  if(op==='store'){go('orders',-1,true);return fill({store:id})}
  if(op==='try'){
   const f=onDesk().querySelector('[name=sku1]')
   quoteDraft=f?{id:s.base.id,ref:idx,values:orderInput(read(onDesk()))}:null
   return go('compare',idx,true)
  }
  if(op==='adopt'){
   const p=plans[id],v=SeasonPlan.actions(p)
   if(!p.conform)throw Error('请先调整参数。')
   hint='已带入 '+p.name+' 方案 · 待人工确认'
   tab='orders';edit=!!idx;quoteDraft=null
   render();return fill(v)
  }
  if(op==='planReport'){
   return PilotUI.csv(s.base.id+'-渠道试算',[['本机试算','渠道','品码数量','单件成交（分）','运费（分）','不退货贡献（分）','预计贡献（分）','投放上限（分）','是否达标'],
    ...plans.map(p=>p.q?[tag(s.base),p.name,mix(p.q.items),p.q.price,p.q.freight,p.base,p.stress,p.limit??'无可用额度',p.conform?'是':'否']:[tag(s.base),p.name,p.problem])])
  }
  if(op==='proof'){
   reviewBack=review.cursor()
   return go('log',id,true)
  }
  if(op==='reviewBack'&&reviewBack?.s===s)return go('review',reviewBack.period)
  if(op==='period'){return go('end',id,true)}
  if(op==='edit'){edit=!edit;return render(true)}
  if(op==='fill'){
   const values=JSON.parse(el.dataset.values)
   return fill(values)
  }
  if(op==='focus'){
   const q=onDesk().querySelector('.snRight')
   q.scrollIntoView({block:'nearest'});q.querySelector('input,select,button')?.focus()
  }
 }
 const preset=(label,values)=>link('fill',label,'snLink','data-values="'+safe(JSON.stringify(values))+'"')
 const fillQuad=(k,lots)=>Object.fromEntries(lots.map((n,i)=>[k+i,n]))
 function fill(values){
  const root=onDesk()
  for(const [name,val] of Object.entries(values)){
   const f=root.querySelector('[name="'+name+'"]')
   if(!f)continue
   f.value=val;f.dispatchEvent(new Event('input',{bubbles:true}))
  }
 }
 function sourceFigure(){
  const b=s.base
  if(!b.kind)return `<div class="snStyle">${SampleRoom.figure(b.design,true)}</div>`
  return `<div class="snModel"><span>YW-01<br>${batchName(b)}</span><b>${sum(b.lots)} <small>件</small></b></div>`
 }
 function board(){
  const a=totals(s),t=OrderDesk.snapshot(),b=s.base,live=s.phase==='selling'
  const jobs=S.jobs(rows).sort((a,b)=>+b.risk-+a.risk)
  const first=jobs.find(j=>j.k.startsWith('season:'+b.i+':'))
  const hero=live?map(s,0):sourceFigure()
  const step=s.closed?'log':s.count?'end':!live?'batch':first?.risk?first.k.split(':')[2]:!s.orders.length?(s.channels.some(c=>c.status==='live')?'orders':'price'):first?first.k.split(':')[2]:'end'
  const target=first&&step===first.k.split(':')[2]?'job:'+first.k.slice(7):'tab:'+step
  const stats=metrics([['可售 · 件',a.free,'move'],['净销 · 已结',a.sold,'orders'],['净现金',money(a.cash),'cash'],['已结贡献',money(a.contribution),'end','snEm']])
  const table=`<div class="snCompare">${caption('各批可售 / 已结贡献',link('tab:trace','全款联查 ↗'))}
   ${line('hub','L01　云白 · V3',t.available+' 件　/　'+money(t.contribution))}
   ${rows.map(r=>{
     const z=totals(r.state)
     return line(jump(r.base),tag(r.base)+'　'+batchName(r.base),z.free+' 件　/　'+money(z.contribution),b.i===r.i)
   }).join('')}</div>`
  return stats+panel(title('云纹外套 · '+tag(b),b.name)+hero+table,
   title('本批接力',b.label)+tray(primary(target,s.closed?'查看结账凭证 →':step==='orders'&&!s.orders.length?'接第一单 →':first&&target.startsWith('job')?first.status+' →':'进入'+tabs[step]+' →'),link('origin','追溯来源 ↗'))+
   caption('续单待办',jobs.length+' 项')+(jobs.length?`<div class="snList">${jobButtons(jobs)}</div>`:note(s.closed?'待办已清，可查看本批记录。':'办理首个操作后，后续任务会出现在岗位待办中。'))+
   (live&&!s.closed&&!s.count?caption('快捷办理')+tray(link('tab:orders:-1','新建订单 ↗'),link('tab:compare:-1','渠道推演 ↗'),link('tab:price','调整渠道价 ↗'),link('tab:end','盘点与结账 ↗')):''))
 }
 function batch(){
  const b=s.base,current=s.phase,qty=sum(s.lots),rest=qty-s.made
  const left=title(batchName(b),b.label)+sourceFigure()+pair([['上架来源','LS-'+b.listing],['生产成本 / 件',money(b.unit)],['本批预算',money(b.limit)]])+
   (!b.kind?note('模拟加价按改色 4 元、素面工艺 6 元、加长每厘米 1 元计算。本款增加 '+money(b.extra)+' / 件。'):'')
  const hdr=caption('分码计划','<span>本批 '+qty+' 件</span>')+stockTable([['计划',s.lots,true]])
  let right=''
  if(current==='plan'){
   right=title(s.returned?'重排分码':'编制生产计划','商品企划')+note('每码按 6 件递增，单码最多 120 件。')+
    (s.returned?note('已退回 · '+s.trail.at(-1).detail+'。上次 '+mix(s.returned),true):'')+
    vector('lots',s.returned||b.lots)+tray(preset('按建议量填入',fillQuad('lots',b.lots)),preset('小批试产',fillQuad('lots',[6,12,6,6])))+
    calc(r=>{
     const x=r.vec('lots'),amount=B.plan(s,x)
     return pair([['总件数',sum(x)+' 件'],['预计投入',money(amount),'snEm'],['余量',money(b.limit-amount)]])+bar(amount,b.limit)
    })+tray(act('submit','提报计划 →',r=>({lots:r.vec('lots')})))
  }else if(current==='review'){
   right=title('确认投产','经营主管')+hdr+pair([['预计投入',money(qty*b.unit)],['剩余预算',money(b.limit-qty*b.unit)]])+
    select('why','退回时选择原因',['调整尺码配比','缩小备货规模'],0)+tray(act('approve','批准投产 →'),act('revise','退回重排',r=>({reason:r.n('why')}),false))
  }else if(current==='sewing'){
   right=title('分次报工','生产质检')+hdr+pair([['待报工',rest+' 件'],['待修',s.repair+' 件'],['合格',s.made-s.repair+' 件']])+bar(s.made-s.repair,qty)+
    (rest?grid(field('made','本次产量',rest)+field('bad','其中需返修',0))+
     tray(act('produce','登记报工 →',r=>({qty:r.n('made'),bad:r.n('bad')})),preset('模拟返修',{bad:Math.min(rest,2)})):'')+
    (s.repair?field('repair','返修复验通过',s.repair)+tray(act('repair','复验放行 →',r=>({qty:r.n('repair')}))):'')
  }else if(current==='arrival'){
   right=title('分码实收','华东总仓')+hdr+caption('本次实收 · 件',preset('按原单填入',fillQuad('actual',s.lots)))+vector('actual',s.lots,'实收')+
    calc(r=>{
     const actual=r.vec('actual')
     if(actual.some(v=>!Number.isFinite(v)))throw Error('请按码填写实收数。')
     const diff=combine(actual,s.lots,-1)
     return diff.some(Boolean)?note('实收差异　'+mix(diff)+'，请复点。',true):pair([['货款应付',money(sum(actual)*b.unit),'snEm'],['入库仓',depots[0]]])
    })+tray(act('receive','确认入库 →',r=>({lots:r.vec('actual')})),preset('模拟短收',{actual1:Math.max(0,s.lots[1]-1)}))
  }else{
   right=title('本批已入库','签收 '+qty+' 件')+hdr+vertical([
    ['合格签收',mix(s.lots),2,'tab:log'],['分仓配货',sum(s.stock[1])+' 件在华南前置仓',2,'tab:move'],
    ['渠道报价',s.channels.filter(c=>c.status==='live').length+' 个渠道可接单',1,'tab:price'],
    ['货款核销',s.cash.docs[0].left?'待付 '+money(s.cash.docs[0].left):'已结清',s.cash.docs[0].left?0:2,'tab:cash:1']])+
    tray(primary(b.kind?'tab:move':'tab:price',b.kind?'安排调拨 →':'核定新版售价 →'),link('tab:orders:-1','接单 ↗'))
  }
  if(current==='sewing'||current==='review')right+=tray(rest?hand('line',0,'岗位试排'):'',s.repair?hand('inspect',0,'逐件复验'):'')
  return panel(left,right,'snMaking')
 }

 function transfer(){
  const m=s.moves[idx-1],lock=s.closed||s.count
  const availableHere=available(s,at)
  const swaps=depots.map((name,i)=>link('depot:'+i,name,'snSwitch','aria-pressed="'+(at===i&&!m)+'"')).join('')
  const status={moving:'在途',short:'短收',done:'已到齐',found:'已查回',lost:'已报损'}
  const moves=s.moves.map((v,j)=>line('tab:move:'+(j+1),v.ref+'　'+depots[v.to],status[v.status]+' · '+sum(v.left||[])+' 件待查收',idx===j+1,v.status==='short')).reverse().join('')
  const left=title('双仓库存',totals(s).free+' 件可售')+map(s,at)+`<div class="snChoices">${swaps}</div>`+depotTable(s,at)+
   (moves?caption('调拨记录',s.moves.length+' 笔')+`<div class="snList">${moves}</div>`:'')
  const hold=s.hold.map((lot,a)=>lot.map((q,sku)=>{
   if(!q)return ''
   const fields=r=>({at:a,sku,qty:r.n('hold'+a+sku)})
   return caption(depots[a]+' · '+sizes[sku]+' 隔离 '+q+' 件')+field('hold'+a+sku,'本次处置 · 件',q)+tray(act('salvage','整修复验入库',fields),act('scrap','主管报损',fields,false,v=>'确认报损 '+v.qty+' 件，将从本批贡献扣除 '+money(v.qty*s.base.unit)+'。'))
  }).join('')).join('')
  let right=''
  if(m){
   const done=!sum(m.left)
   right=title(m.ref,status[m.status])+note(depots[m.from]+'　→　'+depots[m.to])+stockTable([['调出',m.lots],...(done?[]:[['待查收',m.left,true]])])
   if(m.status==='moving'){
    const fewer=m.left.slice();fewer[fewer.findIndex(Boolean)]--
    right+=caption('本次实到',preset('按单填入',fillQuad('actual',m.left)))+vector('actual',m.left)+
     calc(r=>{
      const x=combine(m.left,r.vec('actual'),-1)
      if(!x.every(v=>v>=0))throw Error('实收数不能大于在途数。')
      return note(sum(x)?'短收 '+mix(x)+'，保留待查数量。':'本单可收齐。',!!sum(x))
     })+tray(act('arrive','确认实收 →',r=>({id:idx,qty:r.vec('actual')})),preset('少到一件',fillQuad('actual',fewer)))
   }else if(m.status==='short'){
    right+=note('短收货物仍在途，查回后记入目的仓。',true)+tray(act('recover','查回并入库 →',{id:idx}),act('lost','确认报损',{id:idx},false,'核销在途 '+sum(m.left)+' 件，扣减贡献 '+money(sum(m.left)*s.base.unit)+'。'),hand('short',idx,'交办差异'))
   }else right+=note('已完成调拨。'+(m.status==='lost'?'本次差异已计入损耗。':''))+tray(primary('tab:orders:-1','按库存接单 →'))
   right+=tray(link('depot:'+m.from,'另开调拨 ↗'),link('tab:log','查调拨凭证 ↗'))
  }else if(lock)right=frozen()
  else{
   const suggestion=availableHere.map(x=>Math.floor(x/3))
   right=title('新建调拨','仓配')+note(depots[at]+'　→　'+depots[1-at])+
    (sum(availableHere)?caption('按码调出 · 件',preset('调出约 ⅓',fillQuad('move',suggestion)))+vector('move',suggestion)+
     calc(r=>{
      const planned=r.vec('move'),left=combine(availableHere,planned,-1)
      if(!left.every(n=>n>=0))throw Error('调拨不得超过该仓可售数。')
      return stockTable([['调出后',left],['对仓到齐后',combine(available(s,1-at),planned),true]])
     })+tray(act('send','调出发运 →',r=>({at,qty:r.vec('move')})),link('depot:'+(1-at),'反向调拨 ⇄')):
     note('该仓暂无可调库存。')+link('depot:'+(1-at),'改从'+depots[1-at]+'调出 →'))
   if(s.moves.some(v=>sum(v.left))){
    const pos=s.moves.findIndex(v=>sum(v.left))
    right+=tray(link('tab:move:'+(pos+1),'处理在途调拨 '+s.moves[pos].ref+' →'))
   }else right+=tray(link('tab:orders:-1','新建订单 ↗'))
  }
  return panel(left,hold&&idx===0?title('退件隔离','待复验')+hold+'<hr>'+right:right)
 }
 const frozen=()=>title(s.closed?'本批已结账':'已进入盘点',s.base.id)+note(s.closed?'已封存的批次可查原单、查看明细并导出。':'要补办业务，请先由经营主管解锁盘点。')+tray(primary('tab:end',s.closed?'查看结账 →':'核对盘点 →'),link('tab:log','查看凭证 ↗'))
 function price(){
  const store=idx-1,c=s.channels[store],b=s.base,[name,tariff]=stores[store]
  const names={draft:'待定价',review:'待复核',live:'已上架',change:'已退回'}
  const list=s.channels.map((r,i)=>line('tab:price:'+(i+1),stores[i][0],names[r.status]+'　'+money(r.price),i===store,r.status==='change')).join('')
  const left=title('渠道报价',batchName(b))+list+caption(name+' · 费用口径')+
   pair([['单件生产',money(b.unit)],['渠道费 / 件',money(tariff)],['出库运费 / 包',money(1200)],['原批底价',money(b.floor)]])+
   note('送审期间暂停该渠道新单，已锁订单沿用原价。改单重算时使用新报价。')
  const quote=(x,f)=>{
   if(!B.int(x,1,99999900)||!B.int(f,1,99999900))throw Error('请用元填写报价，最多两位小数。')
   const cost=b.unit+tariff+1200,gain=x-cost,ok=x>=f&&f>=Math.max(b.floor,cost)
   return pair([['单件单包贡献',money(gain),'snEm'],['最大可优惠',money(x-f)],['底价贡献',money(f-cost)]])+
     note(ok?'以上未扣除投放与退件费用。':'售价需覆盖底价，底价至少 '+money(Math.max(b.floor,cost))+'。',!ok)
  }
  let right=title(name,((!c.rev&&c.status==='live')?'沿用原版':'R'+c.rev)+' · '+names[c.status])
  if(s.count||s.closed)right+=quote(c.price,c.floor)+frozen()
  else if(c.status==='review'){
   right+=pair([['申请售价',money(c.price)],['申请底价',money(c.floor)]])+quote(c.price,c.floor)+
    tray(act('list','通过并上架 →',{store}),act('returnPrice','退回调整',{store},false))
  }else{
   const low=Math.max(b.floor,b.unit+tariff+1200)
   right+=grid(fee('price','渠道售价 · 元',c.price)+fee('floor','最低成交价 · 元',c.floor))+
    tray(preset('保留 ¥30 优惠空间',{price:(low+3000)/100,floor:low/100}),preset('恢复报价',{price:c.price/100,floor:c.floor/100}))+
    calc(r=>quote(r.cents('price'),r.cents('floor')))+tray(act('publish','提交复核 →',r=>({store,price:r.cents('price'),floor:r.cents('floor')}),c.status!=='live'),
     c.status==='live'?primary('store:'+store,'按此价接单 →'):'')
  }
  return panel(left,right+tray(hand('price',idx,'岗位核价')))
 }

 const swapStatus={return:'换码待收',dispatch:'待补发',replacement:'补发在途',stalled:'补发滞留'}
 const orderStatus=o=>o.claim?.exchange?swapStatus[o.claim.stage]:o.claim?({return:'退件待收',review:'待核退款',sent:'待回查',unknown:'退款未明'})[o.claim.stage]:
  o.gap?'账单差异':o.boxes.some(p=>p.state==='stalled')?'物流滞留':({locked:'已锁库',moving:'配送中',signed:'已签收',void:'已撤单',done:'已结算'})[o.status]
 const boxNames={held:'待发货',sent:'在途',stalled:'滞留',signed:'已签收'}
 function orders(){
  const o=s.orders[idx-1],busy=s.count||s.closed
  const list=s.orders.map(r=>line('tab:orders:'+r.id,r.ref+'　'+stores[r.store][0],r.n+' 件　/　'+orderStatus(r),idx===r.id,!!r.gap||['unknown','stalled'].includes(r.claim?.stage))).reverse().join('')
  let left=title('配货与履约',!busy?primary('tab:orders:-1','＋ 接单'):'')
  if(o&&!edit){
   const returned=o.n-sum(o.rest)
   left+=network({free:o.allocation.map(sum),items:true,locked:true})+
    pair([['成交单价',money(o.price)],['实付总额',money(o.n*o.price)],['退款件数',returned+' 件'],['渠道版本',o.tariff?'R'+o.tariff:'原版']])
  }else if(!busy){
   left+='<div id="snAllocation"></div>'
   const free=[0,1].map(i=>combine(available(s,i),o?.allocation[i]||zero()))
   left+=stockTable([['华东可用',free[0]],['华南可用',free[1]],['合计',combine(...free),true]])
  }
  left+=list?caption('本批订单',s.orders.length+' 笔')+`<div class="snList">${list}</div>`:note('分仓方案随件数和分配策略试算，锁库后才占用库存。')
  let right=''
  if(!o||edit)right=busy?frozen():create(o)
  else{
   right=title(o.ref+' · R'+o.rev,orderStatus(o))+note(stores[o.store][0]+'　/　原单 '+mix(o.items))
   if(o.exchanges.length&&!o.claim)right+=note('换码后剩余　'+mix(o.rest))
   if(o.status==='void')right+=note('已撤单，原占用已释放。')+link('tab:log','查看撤单记录 ↗')
   else if(o.status==='done'){
    const latest=o.statements.at(-1).doc
    right+=(B.canReturn(s,o)?returnForm(o,true):'')+statement(o)+
     o.statements.map((v,n)=>line('tab:cash:'+v.doc,'第 '+v.period+' 期　'+(n?'跨期补扣':'原单结算'),money(v.due),false,!!s.cash.docs[v.doc-1].left)).join('')+
     tray(primary('tab:cash:'+latest,s.cash.docs[latest-1].left?'核销本单 →':'查收付凭证 →'))
   }else if(o.status==='signed')right+=afterSale(o)
   else{
    right+=o.boxes.map((p,j)=>{
     const v={id:idx,at:p.at}
     const commands={
      held:()=>act('ship','确认出库 →',v),
      sent:()=>act('sign','登记签收 →',v)+act('delay','模拟滞留',v,false),
      stalled:()=>act('locate','查回并恢复 →',v),
      signed:()=>'<span class="snGood">✓ 签收完成</span>'
     }
     return `<div class="snParcel ${p.state}">
      ${caption(num(j+1)+'　'+depots[p.at],boxNames[p.state])}
      <div class="snParcelTrack">${['锁库','出库','在途','签收'].map((name,n)=>`<span class="${n<=(p.state==='held'?0:p.state==='signed'?3:2)?'snHot':''}">${name}</span>`).join('')}</div>
      ${note(mix(p.lots))}${tray(commands[p.state]())}</div>`
    }).join('')
    right+=o.status==='locked'?tray(link('edit','修改与重新配仓 ↗'),link('try','渠道推演 ↗'),act('void','撤单释放',{id:idx},false,'撤回 '+o.ref+' 并释放 '+o.n+' 件锁定库存。')):note('已发货的订单按包裹逐一签收，全部签收后开放退货和结算。')
   }
   if(['signed','done'].includes(o.status)&&!o.claim&&o.price*o.n<=99999900)right+=tray(hand('sale',o.id,'交财务核算'))
   if(o.exchanges.length)right+=caption('补发记录 · '+o.exchanges.length+' 次')+o.exchanges.map(a=>line('tab:log:'+a.seq,a.ref,sizes[a.sku]+' → '+sizes[a.to]+' × '+a.qty+' · '+depots[a.from])).join('')
   if(o.returns.length)right+=caption('已退款 · '+o.returns.length+' 次')+o.returns.map(a=>line('tab:log:'+a.seq,a.serial,money(a.expected)+' · 隔离 '+(a.qty-a.good)+' 件')).join('')
  }
  return panel(left,right,'snSale')
 }
 const orderInput=r=>({items:r.vec('sku'),store:r.n('store'),first:r.n('first'),mode:r.n('mode'),cut:r.cents('cut'),ads:r.cents('ads')})
 function create(o){
  const live=s.channels.filter(c=>c.status==='live')
  if(!live.length)return title('渠道尚未开放')+note('先提交渠道价并由财务复核。')+primary('tab:price','去核价 →')
  const set=o||{items:each(i=>+(sellable(s)[i]>0&&i===sellable(s).findIndex(n=>n>0))),first:at,mode:0,store:live[0].store,cut:0,ads:0}
  const params=orderInput
  const f=grid(select('store','渠道',live.map(c=>[c.store,stores[c.store][0]+' · '+money(c.price)]),live.includes(s.channels[set.store])?set.store:live[0].store)+select('mode','配货策略',B.mode,set.mode))+
   vector('sku',set.items,'订购件数')+`<div class="snGrid thirds">${select('first','优先仓',depots,set.first)+fee('cut','每件优惠 · 元',set.cut)+fee('ads','全单投放 · 元',set.ads)}</div>`
  hooks.push((root,r)=>{
   const area=root.querySelector('#snAllocation')
   if(!area)return
   try{
    const q=B.quote(s,params(r),o)
    area.innerHTML=network({free:q.allocation.map(sum),items:true})
   }catch{area.innerHTML=network({free:[0,0],items:true})}
  })
  const moneyView=calc(r=>{
   const config=params(r),q=B.quote(s,config,o)
   const better=B.quote(s,{...config,mode:1},o)
   if(q.issue)return note(q.issue,true)+(q.mode===2&&!better.issue?preset('改用少拆包',{mode:1}):'')
   const plan=q.boxes.map(p=>small(depots[p.at],mix(p.lots))).join('')
   return `<div class="snPacked">${plan}</div>`+pair([['实付 / 件',money(q.price)],['运费 · '+q.boxes.length+' 包',money(q.freight)],['预计贡献',money(q.gain),'snEm']])+
    (q.boxes.length>better.boxes.length?preset('少拆 1 包，节省 '+money(q.freight-better.freight)+' →',{mode:1}):'')
  })
  return title(o?'修改 '+o.ref:'新建销售单','渠道运营')+f+moneyView+
   tray(o?act('amend','保存改动并重锁 →',r=>({...params(r),id:idx})):act('lock','确认锁库 →',params),link('try','渠道推演 ↗'),o?link('edit','保留原单'):link('tab:price','查渠道价 ↗'))
 }
 function compare(){
  const o=s.orders[idx-1]
  if(s.closed||s.count)return panel(sourceFigure(),frozen())
  if(o&&o.status!=='locked')return panel(sourceFigure(),title('订单已进入履约')+note('只对未出库单重算，原成交与成本保留。')+primary('tab:compare:-1','试算新订单 →'))
  const draft=quoteDraft?.id===s.base.id&&quoteDraft.ref===idx?quoteDraft.values:null
  const defaults=sellable(s).map(n=>Math.min(2,n))
  const plan=draft||o||{items:defaults,cut:0,ads:6000,first:1}
  const basket=plan.items.map(n=>Number.isFinite(n)?n:0)
  const back=o?'tab:orders:'+o.id:'tab:orders:-1'
  const intro=title('渠道推演',o?o.ref+' · 试算':'新单 · 试算')+note('同一篮货，按各渠道现价与每件优惠，优先少拆包。')+
   vector('calcSku',basket,'预计销售件数')+grid(select('calcDepot','优先仓',depots,plan.first)+field('returns','预计同码退回 · 件',Math.min(1,Math.max(...basket))))+
   grid(fee('calcCut','每件优惠 · 元',plan.cut||0)+fee('calcAds','投放 · 元',plan.ads||0))+
   fee('minimum','退货后希望留下的贡献 · 元',0)+tray(preset('不退货',{returns:0}),preset('模拟退 1 件',{returns:1}),link(back,'回到订单 ↗'))+
   note('按一次退回、退回件均可再售计算。推演不占库存，估计退回数不写入订单。')
  const panelHtml=title('比较可用报价','本机规则试算')+calc(r=>{
   plans=[]
   const input={items:r.vec('calcSku'),first:r.n('calcDepot'),cut:r.cents('calcCut'),ads:r.cents('calcAds'),returns:r.n('returns'),target:r.cents('minimum')}
   plans=SeasonPlan.compare(s,input,o)
   const best=plans.find(p=>p.q)
   const max=Math.max(1,...plans.map(p=>p.q?Math.max(Math.abs(p.base),Math.abs(p.stress)):0))
   const result=plans.map((p,i)=>{
    if(p.problem)return line('tab:price:'+(p.store+1),p.name,p.problem,false,true)
    return `<div class="snProposal ${p.conform?'ok':'adjust'}">
     ${caption(p.name+'　·　'+p.q.boxes.length+' 包',(p.conform?'达到目标':'还差 '+money(p.missing)))}
     <div class="snBars">${[['不退',p.base],['预计',p.stress]].map(([k,n])=>`<div class="${n<0?'out':''}"><span>${k}</span>${bar(Math.abs(n),max)}<b>${money(n)}</b></div>`).join('')}</div>
     ${note('每件实付 '+money(p.q.price)+'　/　'+(p.limit===null?'不投放也低于目标':'投放上限 '+money(p.limit))+(p.savings?'　/　合包节省 '+money(p.savings):''))}
     ${tray(p.conform?link('adopt:'+i,'带回订单草稿 →',p===best?'cta':'snLink'):
       p.limit!==null&&p.q.ads>p.limit?preset('按上限修正投放',{calcAds:p.limit/100}):p.need!==null?link('tab:price:'+(p.store+1),'售价至少 '+money(p.need+input.cut)+'，去核价 ↗'):note('预计全退，请先核实退件量。'))}
    </div>`
   }).join('')
   return (best?note('按退后贡献排列'+(input.returns?'，预计 '+sizes[best.sku]+' 码退回 '+input.returns+' 件':'')+'。'):'')+result+tray(link('planReport','导出比较表 ↓'))
  })
  return panel(intro,panelHtml,'snSim')
 }
 function statement(o){
  const q=B.balance(s,o)
  return pair([['退款',money(q.refund)],['净销售额',money(q.net)],['渠道费',money(o.fee)],['运费',money(q.freight)],['投放',money(o.ads)],['结算净额',money(q.amount),'snEm']])+
   note('渠道按首发件数收费。运费含 '+o.boxes.length+' 包首发 × ¥12、'+o.returns.length+' 次退货 × ¥8'+(o.exchanges.length?'、'+o.exchanges.length+' 次换码 × ¥20':'')+'。')
 }
 function returnForm(o,late=false){
  const opt=o.rest.flatMap((n,j)=>n?[[j,sizes[j]+' · 可退 '+n+' 件']]:[]),id=o.id
  return opt.length?`<details class="snClaim" name="after"><summary>${late?'跨期退货':'发起退货'} · 可退 ${sum(o.rest)} 件</summary>
    ${late?note('上期账单保持封存。退款确认后，退件与平台补扣计入本期。'):''}
    ${grid(select('sku','尺码',opt,opt[0][0])+field('qty','件数',1))}
    ${select('reason','退货原因',B.reasons,0)}
    ${tray(act('claim','受理退货 →',r=>({id,sku:r.n('sku'),qty:r.n('qty'),reason:r.n('reason')})))}</details>`+exchangeForm(o,opt,late):''
 }
 function exchangeForm(o,opt,late){
  const sku=o.rest.indexOf(Math.max(...o.rest)),free=sellable(s)
  const to=(sku+1)%4,id=o.id
  const x=free[to]?to:free.findIndex((n,i)=>i!==sku&&n)
  if(x<0)return note('本批无可换的新尺码。')
  const params=r=>({id,sku:r.n('oldSize'),to:r.n('newSize'),from:r.n('replaceAt'),qty:r.n('replaceQty')})
  const named=opt.map(([k])=>[k,sizes[k]+' · 在手 '+o.rest[k]+' 件'])
  return `<details class="snExchange" name="after"><summary>${late?'跨期换码':'换码补发'} · 先锁新码</summary>
   ${stockTable(depots.map((d,i)=>[d,available(s,i)]))}
   ${grid(select('oldSize','换回尺码',named,sku)+select('newSize','补发尺码',sizes,x))}
   ${grid(field('replaceQty','换码件数',1)+select('replaceAt','补发仓',depots,available(s,0)[x]?0:1))}
   ${calc(r=>{
    const v=params(r),q=B.replacement(s,o,v)
    if(q.short)return note(q.short,true)+(q.alt>=v.qty?preset('改从'+depots[1-v.from]+'补发 →',{replaceAt:1-v.from}):note('请调整件数或先调拨到一个仓。'))
    return pair([['预留后可用',sizes[v.to]+' × '+(q.n-v.qty)],['往返运费','¥20','snEm']])+note(late?'上期保持封存，本期只补扣运费。':'收旧后再发新件。原价和销售件数不变。')
   })}
   ${tray(act('exchange','预留新尺码 →',params))}</details>`
 }
 function exchangePanel(o){
  const a=o.claim,id=o.id,stage=a.stage
  const held=stage==='return'||stage==='dispatch',stalled=stage==='stalled'
  const p=stage==='return'?1:stage==='dispatch'?2:3
  const info=caption(a.ref,o.adjustment?'跨期换码':'同款换码')+
   `<div class="snSwapPair"><div><small>收回</small><b>${sizes[a.sku]}</b> × ${a.qty}</div>
    <span>→</span><div><small>${held?'预留':'已补发'}</small><b>${sizes[a.to]}</b> × ${a.qty}</div></div>`+
   vertical([['锁定新码',depots[a.from],2],['旧件验收',a.at===undefined?'待仓库点收':depots[a.at]+' · 合格 '+a.good+' / 隔离 '+(a.qty-a.good),p===1?1:2],
    ['补发出库','运费 ¥12 + 退回 ¥8',p<2?0:held?1:2],['换货签收',stalled?'滞留待查':'按原价结算',p<3?0:stalled?3:1]])
  if(stage==='return')return info+grid(select('at','收回仓',depots,1-a.from)+field('good','其中合格件数',a.qty))+
    tray(act('take','登记收货 →',r=>({id,at:r.n('at'),good:r.n('good')})),act('withdraw','撤回并释放库存',{id},false))
  if(stage==='dispatch')return info+note('补发时原件按验收结果回库或隔离。')+tray(act('reship','确认补发 →',{id}))
  if(stalled)return info+note('沿用原补发单查询，不重复发货。',true)+tray(act('swapFind','查回并恢复运输 →',{id}))
  return info+tray(act('swapSign','确认换码签收 →',{id}),act('swapHold','模拟滞留',{id},false))
 }
 function afterSale(o){
  const a=o.claim,id=o.id,net=B.due(s,o)
  if(!a){
   return returnForm(o)+statement(o)+
    (o.adjustment?pair([['调整前累计',money(o.adjustment.original.amount)],['本期补扣',money(net),'snEm']]):'')+
    (o.gap?note('平台结款与测算相差 '+money(o.gap)+'，请核对运费和渠道费。',true):'')+
    field('bill',o.adjustment?'本期补扣 · 负数，元':'平台账单 · 元',(net+(o.gap||0))/100,'decimal')+
    tray(preset('按核对值填入',{bill:net/100}),preset('模拟少结 ¥8',{bill:(net-800)/100}))+
    tray(act('bill','核对结算 →',r=>({id,amount:r.cents('bill')})))
  }
  if(a.exchange)return exchangePanel(o)
  let body=(o.adjustment?note('跨期售后 · 原账单保持封存，本期单独核对退款及退回运费。'):'')+caption(a.ref,B.reasons[a.reason])+pair([['退回尺码',sizes[a.sku]+' × '+a.qty],['应退金额',money(a.expected),'snEm']])
  if(a.stage==='return')return body+grid(select('at','退件收货仓',depots,0)+field('good','其中合格件数',a.qty))+
   calc(r=>B.int(r.n('good'),0,a.qty)?note('退款确认后，'+r.n('good')+' 件可售，'+(a.qty-r.n('good'))+' 件隔离。'):note('合格件数不能超过退回数量。',true))+
   tray(act('take','登记收货 →',r=>({id,at:r.n('at'),good:r.n('good')})),act('withdraw','撤回申请',{id},false))
  body+=note(depots[a.at]+' 已收　·　合格 '+a.good+' 件　/　隔离 '+(a.qty-a.good)+' 件')
  if(a.stage==='review')return body+fee('refund','本次退款 · 元',a.expected)+tray(act('refund','提交退款 →',r=>({id,amount:r.cents('refund')})))
  return body+title('原号回查',a.serial)+note(a.stage==='unknown'?'回执未明，不重复提交，按原申请号查询。':'待查退款结果，库存尚未释放。',a.stage==='unknown')+
   tray(act('confirm','查到已退款 →',{id}),a.stage==='sent'?act('timeout','模拟超时',{id},false):'',act('bounce','查到明确失败',{id},false))
 }

const cashStatus={review:'待复核',checking:'待回查',unknown:'回执未明',posted:'已入账',failed:'未入账',rejected:'已退回'}
 function cash(){
  const z=s.cash,d=z.docs[idx-1],p=d?.pending
  if(!d)return frozen()
  const cashList=z.docs.map((v,j)=>line('tab:cash:'+(j+1),v.party,(v.pending?cashStatus[v.pending.status]:v.left?v.sign===1?'待收':'待付':'已结')+'　'+money(v.left||Math.abs(v.due)),idx===j+1,v.pending?.status==='unknown')).join('')
  const left=title('核销明细',z.open+' 笔未清')+`<div class="snBank"><small>本批净现金</small><strong>${money(z.net)}</strong>
   <div>${small('已收',money(z.received))+small('已付',money(z.spent))}</div></div>`+
   pair([['待收',money(z.receivable)],['待付',money(z.payable)]])+`<div class="snList">${cashList}</div>`
  const sign=d.sign>0?'收':'付',doc=idx
  let right=title(d.party,d.left?'待'+sign+' '+money(d.left):'已核平')+
   caption(d.ref,idx===1?link('tab:batch','原单 ↗'):link('tab:orders:'+d.order,'销售单 ↗'))+
   pair([['原单净额',money(d.due)],['已核销',money(d.paid)],['未核销',money(d.left)]])+bar(d.paid,Math.abs(d.due))
  if(p){
   const ticket={doc,row:p.id}
   right+=caption(p.serial,cashStatus[p.status])+title(sign+'款 '+money(p.amount),p.status==='review'?'财务复核':'出纳')+
    (p.status==='review'?tray(act('release','复核通过 →',ticket),act('reject','退回核对',ticket,false)):
     note('按原流水号查询。确认到账前，净现金保持不变。',p.status==='unknown')+
     tray(act('post','查到已入账 →',ticket),p.status==='checking'?act('unknown','模拟超时',ticket,false):'',act('fail','确认未入账',ticket,false)))
  }else if(d.left){
   const used=S.serials(rows,CashDesk.summary().docs)
   let serial=z.rows.length+2001
   while(used.has('SIM-'+serial))serial++
   right+=grid(select('sign','资金方向',[[1,'收款'],[-1,'付款']],d.sign)+fee('amount','本次金额 · 元',d.left))+
    field('serial','模拟流水号 · 全款唯一','SIM-'+serial,'text')+
    tray(d.left>1?preset('先核半款',{amount:Math.floor(d.left/2)/100}):'',preset('核清余款',{amount:d.left/100}))+
    tray(act('pay','提交复核 →',r=>({doc,amount:r.cents('amount'),serial:r.value('serial').toUpperCase(),sign:+r.value('sign')})))
  }else{
   const next=z.docs.findIndex(r=>r.left)
   right+=tray(next<0?primary('tab:end','核对期末结存 →'):primary('tab:cash:'+(next+1),'办理下一笔 →'))
  }
  const ticket=d.pending||d.moves.findLast(r=>r.status==='posted')
  if(ticket&&ticket.amount<=99999900)right+=tray(hand('cash',idx,'交岗位查流水'))
  if(d.moves.length)right+=caption('流水记录')+vertical(d.moves.map(r=>[r.serial,money(r.amount)+'　'+cashStatus[r.status],r.status==='posted'?2:r===p?1:3,'tab:log']))
  return panel(left,right)
 }
 function ledger(a){
  const ok=!B.blockers(s).length
  const terms=[['净现金',a.cash,'cash'],['加　库存成本',a.value,'move'],['减　已结贡献',a.contribution,'orders']]
  const max=Math.max(...terms.map(r=>Math.abs(r[1])),1)
  return `<div class="snLedger">${terms.map(([name,n,key])=>link('tab:'+key,`<span>${name}</span><b>${money(n)}</b>${bar(Math.abs(n),max)}`,n<0?'out':'in')).join('')}
   <div class="${ok?'snEm':''}">${ok?'核对差额':'未结差额'}<strong>${money(a.delta)}</strong></div></div>`+
   note(ok?'净现金加期末结存，与本批已结贡献核对。':'仍有未结项目，已出库未结算件未计入结存或贡献。')
 }
 function periods(){
  if(!s.periods.length)return ''
  const closed=s.periods.map(p=>line('period:'+p.no,'第 '+p.no+' 期　结存 '+p.end.free+' 件','贡献 '+money(p.contribution),idx===p.no)).reverse().join('')
  return caption('已封账期',idx?link('period:0','返回当前账期 →'):'')+closed
 }
 function periodSheet(p){
  const up=p.brought+p.inbound
  return title('第 '+p.no+' 期结账单',link('tab:review:'+p.no,'查本期构成 ↗','snLink snEm'))+
   pair([['期初库存',p.brought+' 件'],['本期入库',p.inbound+' 件'],['期末结存',p.end.free+' 件'],['本期净销',p.sold+' 件'],['本期损耗',p.damaged+' 件'],['数量核差',up-p.sold-p.damaged-p.end.free+' 件']])+
   stockTable([['华东结存',p.stock[0]],['华南结存',p.stock[1]]])+
   pair([['期初货值',money(p.opening)],['本期净现金',money(p.cash)],['期末货值',money(p.end.value)],['本期贡献',money(p.contribution),'snEm'],['金额差异',money(p.diff)],['本期补扣',p.credits+' 笔']])+
   note('本期净现金 ＋ 期末货值 − 期初货值 ＝ 本期贡献。')+
   tray(primary('tab:log:'+p.last,'查结账凭证 →'),link('period:0','返回本期 ↗'))
 }
 function end(){
  const a=totals(s),pending=S.jobs([row]).filter(j=>j.k.split(':')[2]!=='end')
  const p=B.period(s)
  const left=title('批次累计',link('tab:review:0','贡献拆解 ↗','snLink snEm'))+ledger(a)+
   pair([['净销售额',money(a.net)],['渠道费用',money(a.fee)],['运费',money(a.freight)],['投放',money(a.ad)],['货品成本',money(a.sold*s.base.unit)],['损耗 '+a.damaged+' 件',money(a.damaged*s.base.unit)]])+
   stockTable([['结存',combine(...s.stock),true],['已报损',s.losses]])+periods()
  if(s.periods[idx-1])return panel(left,periodSheet(s.periods[idx-1]))
  let right=''
  if(s.closed){
   right=`<div class="snFinal"><span>YW-01　/　${tag(s.base)}　·　第 ${p.no} 期已结账</span><h3>${money(p.contribution)}</h3><b>本期贡献</b>
    <p>期初 ${p.brought} 件　/　入库 ${p.inbound} 件　/　净销 ${p.sold} 件　/　报损 ${p.damaged} 件　/　结存 ${a.free} 件</p></div>`+
    tray(primary('tab:review:'+p.no,'本期贡献拆解 →'),link('period:'+p.no,'查本期账单 ↗'),link('csv','下载本批凭证 ↓'),link('tab:log','逐步回看 ↗'))+
    ((a.free||s.orders.some(o=>o.status==='done'&&sum(o.rest)))?caption('下一期经营')+note('结存与渠道价沿用。可继续销售，或从已结订单受理跨期退货。')+
    tray(act('carry','结转下期',{},true,'沿用两仓共 '+a.free+' 件，期初货值 '+money(a.value)+'。本期单据保持封存。'),link('tab:board','对比各批次 ↗')):'')
  }else if(pending.length){
   right=title('账前核对',pending.length+' 项未清')+note('先完成在途、退件、单据和收付，再逐仓实盘。')+jobButtons(pending)
  }else if(!s.count){
   right=title('两仓实盘','仓配')+note('按实点数提交。盘点后暂停出入库，有差异时由经营主管复核。')+
    [0,1].map(i=>caption(depots[i],preset('抄入账面',fillQuad(i?'south':'east',s.stock[i])))+
     stockTable([['账面',s.stock[i]]])+vector(i?'south':'east',s.stock[i],depots[i]+'实盘')).join('')+
    calc(r=>{
     const diff=[r.vec('east'),r.vec('south')].flatMap((x,j)=>x.map((n,i)=>n-s.stock[j][i]))
     if(diff.some(n=>!Number.isFinite(n)))throw Error('请填写两仓四码实点数。')
     return note(diff.some(Boolean)?'共有 '+diff.filter(Boolean).length+' 个仓码不一致，请复核。':'两仓四码一致。',diff.some(Boolean))
    })+tray(act('count','提交盘点 →',r=>({east:r.vec('east'),south:r.vec('south')})))
  }else{
   const c=s.count,loss=sum(c.loss)
   const scan=c.counted.map((counts,i)=>caption(depots[i])+stockTable([['账面',s.stock[i]],['实点',counts],['差异',combine(counts,s.stock[i],-1),true]])).join('')
   right=title(c.diff?'差异复核':'账实一致','经营主管')+scan+
    (c.diff?note(c.extra?'发现溢余或错仓，请解锁后按仓复点。':'账面短少 '+loss+' 件，报损后贡献减少 '+money(loss*s.base.unit)+'。',true):'')+
    tray(c.diff?'':act('close','封账',{ },true,'本批结账后只可查询和导出，确认库存与收付均已核平？'),
     act('recount','解锁复点',{},c.diff),
     c.diff&&!c.extra?act('writeoff','核销盘亏',{},false,'报损 '+loss+' 件，核销后须再次实盘。'):'')
  }
  right+=tray(hand('closing',0,'安排经营复核'))
  if(p.no>1&&!s.closed)right=caption('第 '+p.no+' 期 · 当期发生')+pair([['期初货值',money(p.opening)],['本期净现金',money(p.cash)],['本期贡献',money(p.contribution)]])+right
  return panel(left,right)
 }
 function events(){
  const x=RunDesk.archiveData().prototype
  return [...x.prior,x.transfer][row.i].season?.events||[]
 }
 function receiptLink(e){
  const tab=B.group(e.op)
  const ref=op=>events().slice(0,e.seq).filter(v=>v.op===op).length
  const id=tab==='price'?e.store+1:tab==='cash'?e.doc:e.op==='lock'?ref('lock'):e.op==='send'?ref('send'):e.id||0
  return id?'tab:'+tab+':'+id:'tab:'+tab
 }
 function trail(){
  const history=s.trail,log=events()
  if(!log.length)return panel(sourceFigure(),title('暂无续单凭证')+note('可从验收原单追溯来源。')+tray(primary('tab:batch','办理本批 →'),link('origin','验收原单 ↗')))
  const pos=idx>0&&idx<=log.length?idx:log.length,e=log[pos-1],event=history[pos-1]
  const before=B.replay(s.base,{v:1,source:s.base.anchor,events:log.slice(0,pos-1)}),after=B.apply(before,e)
  const a=totals(before),b=totals(after)
  const fields=[['可售','free'],['锁库','locked'],['调拨在途','transit'],['隔离','hold'],['已结净销','sold'],['损耗','damaged'],['净现金','cash',true],['已结贡献','contribution',true]]
  const diff=fields.map(([name,k,amt])=>{
   const format=v=>amt?money(v):v+' 件',n=b[k]-a[k]
   return `<div class="${n?'change':''}"><span>${name}</span><b>${format(a[k])}</b><strong>${format(b[k])}</strong></div>`
  }).join('')
  const rows=history.map(h=>line('tab:log:'+h.seq,num(h.seq)+'　'+h.label,h.role,h.seq===pos)).reverse().join('')
  const prev=pos>1?link('tab:log:'+(pos-1),'← 上一步'):''
  const next=pos<history.length?link('tab:log:'+(pos+1),'下一步 →'):''
  const controls=link('play',playing?'暂停回放':pos===history.length?'从头回放':'继续回放','snPlay','aria-pressed="'+playing+'"')
  return panel(title('本批凭证 · '+log.length+' 笔',link('tab:trace','全款联查 ↗'))+`<div class="snRecords">${rows}</div>`,
   (reviewBack?.s===s?caption(link('reviewBack','← 返回贡献拆解','snLink snEm'),reviewBack.period?'第 '+reviewBack.period+' 期':'本批累计'):'')+
   caption('第 '+pos+' 步　/　'+event.role,tray(prev,controls,next))+
   `<div class="snTimeline ${playing?'on':''}" style="--step:${pos/log.length*100}%"></div>`+
   title(event.label)+note(event.detail)+
   `<div class="snDiff"><div><span>字段</span><b>操作前</b><b>操作后</b></div>${diff}</div>`+
   tray(primary(receiptLink(e),'回到办理页 →'),link('csv','导出明细 ↓')),'snArchive')
 }
 function download(){
  const b=s.base,a=totals(s)
  PilotUI.csv(b.id+'-续单经营',[
   ['批次','来源','版型','类型','进度','模拟单件成本（分）'],[b.id,b.listing,batchName(b),b.name,subtitle(s),b.unit],
   ['批次贡献（分）','净现金（分）','库存成本（分）','核对差额（分）','净销量','报损'],[a.contribution,a.cash,a.value,a.delta,a.sold,a.damaged],
   [],['已结期次','期初件数','本期入库','净销量','期末件数','期初货值（分）','本期净现金（分）','期末货值（分）','本期贡献（分）','核对差额（分）'],
   ...s.periods.map(p=>[p.no,p.brought,p.inbound,p.sold,p.end.free,p.opening,p.cash,p.end.value,p.contribution,p.diff]),
   [],['仓库','状态',...sizes],
   ...s.stock.flatMap((v,i)=>[[depots[i],'良品',...v],[depots[i],'锁库',...s.locks[i]],[depots[i],'可售',...available(s,i)],[depots[i],'隔离',...s.hold[i]]]),
   [],['销售单','渠道','版本','状态','成交价（分）','件数','退款（分）','净结算（分）'],
   ...s.orders.map(o=>[o.ref,stores[o.store][0],o.rev,orderStatus(o),o.price,o.n,B.balance(s,o).refund,o.status==='done'?B.balance(s,o).amount:'']),
   [],['销售单','换码单','原尺码','新尺码','件数','旧件验收仓','补发仓','旧件隔离','往返运费（分）'],
   ...s.orders.flatMap(o=>o.exchanges.map(x=>[o.ref,x.ref,sizes[x.sku],sizes[x.to],x.qty,depots[x.at],depots[x.from],x.qty-x.good,2000])),
   [],['收付原单','应收付（分）','已核（分）','未核（分）'],...s.cash.docs.map(d=>[d.ref,d.due,d.paid,d.left]),
   [],['步骤','经办岗','环节','事项','办理详情'],...s.trail.map(h=>[h.seq,h.role,tabs[h.tab],h.label,h.detail])
  ])
 }
 function route(){
  const [,code,a,b,c,editing]=location.hash.split('/')
  if(location.hash.split('/')[0]!=='#season'){
   if(onDesk()&&dialog.open)dialog.close()
   return
  }
  const data=RunDesk.cycles()
  if(code==='story')return story(+a||0)
  const picked=code==='b'&&data.find(r=>r.i===+a)
  if(picked){
   if(location.hash.endsWith('/guided')&&picked.base.kind===2){
    const {frames}=SeasonStory.create(),x=RunDesk.archiveData().prototype
    const log=[...x.prior,x.transfer][picked.i].season?.events
    if(log?.length&&log.length<frames.length&&log.every((e,j)=>SeasonStory.matches(e,frames[j].e)))lesson={key:picked.base.id,frames}
   }
   return show(+a,b,+c,editing==='edit')
  }
  if(code?.startsWith('start-')&&data.length){
   const sc=byCode(code.slice(6))
   if(sc)return show(data.at(-1).i,sc[4],sc[5])
  }
  if(byCode(code))return lobby(code)
  open()
 }
 document.addEventListener('click',e=>{
  if(e.target.closest('.snDoor'))open()
 })
 dialog.addEventListener('close',()=>{if(!dialog.open&&onDesk()){pause();leave()}})
 for(const event of ['load','hashchange'])window.addEventListener(event,route)
 function fromStation(i,t,id,seq,fields,msg){
  show(i,t,id)
  if(!onDesk()||view!=='desk')return ['form',null]
  const same=s.trail.length===seq
  if(fields&&same)fill(fields)
  return ['form',{form:onDesk().querySelector('.snRight'),note:same?msg:'续单已变化，仅打开原批次。'}]
 }
 return {open,entry,show,fromStation}
})()
