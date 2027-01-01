// The workroom is a separate local business unit. Preview data stays in
// memory until an operator records an event or explicitly saves a draft.
const OfficeUI=(()=>{
 const P=OfficeProduct,O=OfficeBook,D=OfficeData,B=SeasonBook,A=OfficeArt
 const {safe:e,icon}=Studio,{money,sizes}=OrderBook
 const root=document.getElementById('workroom'),frame=root.querySelector('.ofFrame')
 const one=(q,x=root)=>x.querySelector(q),all=(q,x=root)=>[...x.querySelectorAll(q)]
 const workspace='mngata.workroom.1:'+location.pathname
 const scopes=['day','blank','year','swap','journey','feedback','recall','portfolio','pattern','standard','trade','retail','creative','fabric','signals','tryout','delay'],sceneLabels=['多款交班','空白建款','跨期退货','跨期换码','一款全程','评价改版','批次追溯','产销复盘','封样变更','验布标准','团体订货','门店试穿','素材复盘','布卷去向','反馈对照','新品回验','外发延期']
 const areas=[
  ['home','经营总览','grid'],['budget','经营目标','trend'],['meeting','产销决策','branches'],['story','动态回放','play'],['todo','我的待办','list'],['plan','产能排程','calendar'],
  ['styles','款式档案','shirt'],['supply','采购齐套','layers'],['stock','分仓库存','pack'],
  ['content','上新素材','photo'],['shop','店铺试购','store'],['orders','渠道订单','tag'],
  ['ship','拣货发运','truck'],['service','售后服务','support'],['voice','评价改版','edit'],['relay','平台回传','sync'],
  ['cash','收付款','money'],['books','结账复盘','trend'],['log','业务凭证','file']
 ]
 const names=Object.fromEntries(areas.map(r=>[r[0],r[1]]))
 names.horizon='13 周现金预测'
 names.making='工序与验布'
 names.cause='售后追因与贡献'
 names.memory='经营记忆'
 names.control='经营异常'
 names.season='上市波段'
 names.revision='封样变更'
 names.recovery='供货差异与索赔'
 names.exit='库存处置'
 names.standards='验布标准'
 names.chain='一款全景'
 names.group='团体订货'
 names.retail='门店试穿'
 names.traffic='素材复盘'
 names.remnant='裁床实耗与余布'
 names.rolls='布卷去向'
 names.signals='反馈对照'
 names.tryout='新品回验'
 names.delay='外发延期'
 names.erp='ERP 分页对单'
 Object.assign(names,{checklist:'实操复盘',balance:'双仓调拨',daily:'经营日报',live:'直播试卖',handoff:'跨岗交接',floor:'裁剪与扎单',research:'市场洞察',trails:'实操路线',supplier:'工厂协同',tracking:'物流追踪',coach:'经营带练',dispatch:'协同派工',compare:'经营对照',promo:'渠道活动',consult:'售前咨询',trace:'批次追溯',media:'分镜短片',design:'款式档案',new:'建立款档',order:'订单详情',wave:'拣货波次',review:'贡献拆解',tools:'原型演练',progress:'进度与交接',analysis:'经营推演',assist:'经营助理',scenario:'情境选择',intake:'模拟单据交换'})
 const startPage=id=>({blank:'new',feedback:'voice:1:1',recall:'trace:1',journey:'story:here',portfolio:'memory',pattern:'revision:8',standard:'standards:4',trade:'group',retail:'retail',creative:'traffic:1',fabric:'rolls:1',signals:'signals:1:6:1:7',tryout:'tryout:4:1:1',delay:'delay:1:1'}[id]||'home')
 const groups={checklist:'home',balance:'stock',daily:'home',live:'orders',handoff:'todo',floor:'plan',research:'content',trails:'home',supplier:'supply',tracking:'ship',coach:'home',dispatch:'todo',compare:'home',promo:'content',consult:'service',trace:'stock',media:'content',new:'styles',design:'styles',order:'orders',wave:'ship',review:'books',analysis:'home'}
 groups.horizon='cash'
 groups.making='plan'
 groups.cause='service'
 groups.rolls='stock'
 groups.signals='service'
 groups.tryout='styles'
 groups.delay='plan'
 groups.erp='relay'
 groups.memory='books'
 groups.control='todo'
 groups.season='budget'
 groups.revision='styles'
 groups.recovery='supply'
 groups.exit='stock'
 groups.standards='plan'
 groups.chain='home'
 groups.group='orders'
 groups.retail='shop'
 groups.traffic='content'
 groups.remnant='plan'
 const glyph={
  branches:'M4 5h5v5H4zM15 14h5v5h-5zM4 15h4v4H4zM6.5 10v5M9 7.5h5.5a3 3 0 0 1 3 3V14',
  factory:'M2 21V9l6-4v5l6-4v5l5-4V3h3v18H2ZM5 16h2m4 0h2m4 0h2',
  grid:'M3 3h7v7H3zM14 3h7v7h-7zM14 14h7v7h-7zM3 14h7v7H3z',
  list:'M3 6l2 2 3-4M11 6h10M3 13l2 2 3-4m3 2h10M3 20h5m3 0h10',
  shirt:'M8 3L1 7l3 6 3-1v9h10v-9l3 1 3-6-7-4c0 5-8 5-8 0z',
  tag:'M3 4h9l10 10-8 8L3 11zM8 8h.1v.1H8z',file:'M5 2h10l4 4v16H5zM14 2v5h5M8 12h8M8 16h6',
  calendar:'M4 4h16v17H4zM4 9h16M8 2v4m8-4v4M8 13h2m4 0h2m-8 4h2',
  sync:'M20 10a8 8 0 0 0-14-4L3 9m0-6v6h6M4 14a8 8 0 0 0 14 4l3-3m0 6v-6h-6',
  prev:'M19 12H4l7-7m-7 7 7 7',next:'M4 12h15l-7-7m7 7-7 7',exit:'M5 5l14 14M19 5 5 19',
  find:'M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0M15 15l6 6',
  spark:'M12 2q1 9 10 10-9 1-10 10Q11 13 2 12 11 11 12 2zM3 2v4m-2-2h4m15 14v4m-2-2h4',
  bell:'M4 17v-1l2-3V9a6 6 0 0 1 12 0v4l2 3v1zM10 20a2 2 0 0 0 4 0',
  menu:'M3 6h18M3 12h18M3 18h18',down:'M5 9l7 7 7-7',
  save:'M12 2v14m-6-5 6 6 6-6M4 16v5h16v-5',
  person:'M16 7a4 4 0 1 1-8 0 4 4 0 1 1 8 0M5 21v-2a7 6 0 0 1 14 0v2',
  check:'M3 13l6 6L21 5',plus:'M12 4v16M4 12h16',play:'M7 4l12 8-12 8Z',
  reset:'M4 10a8 8 0 1 1 1 7M3 4v7h7',edit:'M14 5l5 5m-16 11 2-6L17 3l5 5-12 12z'
 }
 const ico=k=>icon(glyph[k]||signs[k]||glyph.grid)
 const attr=(name,x)=>x?' '+name+'="'+e(x)+'"':''
 const btn=(act,label,type='',extra='')=>`<button type="button" data-of="${e(act)}" class="ofBtn ${type}" ${extra}>${label}</button>`
 const go=(path,label,type='',extra='')=>btn('go:'+path,label,type,extra)
 const tag=(v,mod='')=>`<span class="ofTag ${mod}">${v}</span>`
 const hint=(label,error=false)=>`<p class="ofHint${error?' bad':''}">${label}</p>`
 const actions=(...bs)=>`<div class="ofActions">${bs.filter(Boolean).join('')}</div>`
 const pair=(k,v,t='')=>`<div class="ofKV ${t}"><span>${k}</span><b>${v}</b></div>`
 const values=(items,mode='')=>`<div class="ofValues ${mode}">${items.map(r=>pair(...r)).join('')}</div>`
 const split=(a,b,cl='')=>`<div class="ofSplit ${cl}"><div>${a}</div><div>${b}</div></div>`
 const title=(v,action='')=>`<div class="ofTitle"><h3>${v}</h3>${action}</div>`
 const panel=(v,body,act='',mod='')=>`<section class="ofBlock ${mod}">${v?title(v,act):''}${body}</section>`
 const grid=(html,n=2)=>`<div class="ofGrid" style="--cols:${n}">${html}</div>`
 const heading=(name,sub='',actions='')=>`<div class="ofHeading"><div>${sub?`<small>${sub}</small>`:''}<h2>${name}</h2></div>${actions}</div>`
 const label=(k,x,note='')=>`<label class="ofField"><span>${k}${note?`<small>${note}</small>`:''}</span>${x}</label>`
 const input=(k,name,v='',mode='',extra='')=>label(k,`<input name="${name}" value="${e(v)}"${attr('inputmode',mode)} autocomplete="off" ${extra}>`)
 const number=(label,k,v,extra='')=>input(label,k,v,'numeric',extra)
 const fee=(label,k,v)=>input(label+' · 元',k,v/100,'decimal','maxlength="12"')
 const opts=(list,v)=>list.map((row,i)=>{const [k,name]=Array.isArray(row)?row:[i,row];return `<option value="${e(k)}"${String(k)===String(v)?' selected':''}>${e(name)}</option>`}).join('')
 const select=(k,name,list,v,extra='')=>label(k,`<select name="${name}" ${extra}>${opts(list,v)}</select>`)
 const area=(k,name,value='',rows=3,limit=140)=>label(k,`<textarea name="${name}" rows="${rows}" maxlength="${limit}">${e(value)}</textarea>`)
 const tick=(k,name,checked=false)=>`<label class="ofCheck"><input type="checkbox" name="${name}" ${checked?'checked':''}><span>${k}</span></label>`
 const vec=(name,lots,locked=false)=>grid(lots.map((q,i)=>number(sizes[i],name+i,q,locked?'readonly':'maxlength="4"')).join(''),4)
 const table=(headers,rows,cl='')=>`<div class="ofTable ${cl}"><table><thead><tr>${headers.map(k=>`<th>${k}</th>`).join('')}</tr></thead><tbody>${rows.map(arr=>`<tr>${arr.map(k=>`<td>${k}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`
 const matrix=rows=>table(['尺码',...sizes,'合计'],rows.map(([n,x])=>[n,...x,B.sum(x)]),'matrix')
 const form=(job,body,submit='',live='')=>`<form data-submit-of="${job}"${attr('data-live',live)} autocomplete="off">${body}${submit?actions(`<button type="submit" class="ofBtn main">${submit}</button>`):''}</form>`
 const row=(act,name,sub='',side='',cl='')=>`<button type="button" data-of="${e(act)}" class="ofRow ${cl}"><span><b>${name}</b>${sub?`<small>${sub}</small>`:''}</span><strong>${side}</strong>${ico('next')}</button>`
 const empty=(message,act='')=>`<div class="ofEmpty">${ico('check')}<p>${message}</p>${act}</div>`
 const draw=(c,size='')=>`<span class="ofSwatch ${size}">${A.drawing(c.d)}</span>`
 const code=c=>P.key(c)
 const product=c=>`<span class="ofProduct">${draw(c)}<span><b>${e(c.d.name)} · ${P.colors[c.d.tone][0]}</b><small>${code(c)}　V${c.rev}</small></span></span>`
 const listProducts=(target,cards,selected,label='选择批次')=>select(label,'ofCard',cards.map(c=>[c.id,c.d.name+' · '+P.colors[c.d.tone][0]+' / '+code(c)]),selected?.id,`data-route="${target}"`)
 const tabs=(items,current,to)=>`<div class="ofSeg">${items.map(([k,label])=>btn(to+':'+k,label,'','aria-pressed="'+(String(k)===String(current))+'"')).join('')}</div>`
 const amt=v=>Number.isFinite(v)?money(v):'—'
 const fmt=q=>Number(q).toLocaleString('zh-CN')
 const asInt=v=>/^\d{1,10}$/.test(String(v))?Number(v):NaN
 const cents=v=>/^-?\d{1,9}(?:\.\d{1,2})?$/.test(String(v))?Math.round(Number(v)*100):NaN
 function read(form){
  const field=k=>form.elements.namedItem(k)
  const v=k=>field(k)?.value?.trim()||''
  const n=k=>asInt(v(k))
  return {form,field,v,n,amount:k=>cents(v(k)),check:k=>!!field(k)?.checked,vec:k=>sizes.map((_,i)=>n(k+i))}
 }
 function set(form,data){
  for(const [k,v] of Object.entries(data)){
   const field=form.elements.namedItem(k)
   if(!field)continue
   if(field.type==='checkbox')field.checked=!!v
   else field.value=v
  }
  update(form)
 }
 const csv=(name,rows)=>{
  const cell=x=>{
   let v=String(x??'')
   if(/^[=+@-]/.test(v)&&!/^[+-]?\d+(\.\d+)?$/.test(v))v="'"+v
   return '"'+v.replaceAll('"','""')+'"'
  }
  Studio.download('MNGATA-'+name+'.csv',rows.map(r=>r.map(cell).join(',')).join('\r\n'),'text/csv')
 }
 const formBox=()=>one('.ofPane form')||one('.ofMain form')
 const registry=()=>Object.create(null)
 const pages=registry(),commands=registry(),forms=registry(),live=registry(),mounts=registry()
 const register=(dict,name,handler)=>{if(dict[name])throw Error('重复入口 '+name);dict[name]=handler}
 const page=(name,view,mount)=>{register(pages,name,view);if(mount)register(mounts,name,mount)}
 const command=(name,fn)=>register(commands,name,fn)
 const submit=(name,fn)=>register(forms,name,fn)
 const watch=(name,fn)=>register(live,name,fn)
 const step=(name,args=[])=>commands[name]?.(args)
 const selected=()=>s.cards[+path[1]-1]
 // Some detail pages select an actual document even without a batch in the URL.
 // Keep only its id and clear it on every render, including a notebook switch.
 let displayedId=0
 function showBatch(c){displayedId=c?.id||0}
 function visibleBatch(){
  const picker=one('.ofMain select[name="ofCard"][data-route]')
  return s.cards[(displayedId||Number(picker?.value))-1]
 }
 const where=()=>path.join(':')
 // Reuse the pending list only for an accepted UI snapshot. Live posting,
 // imports and simulated projections always run the rules on their own state.
 const pendingByState=new WeakMap()
 function pendingTasks(state=s){
  if(state!==s)return D.tasks(state)
  if(!pendingByState.has(s))pendingByState.set(s,D.tasks(s))
  return pendingByState.get(s)
 }
 const fresh=()=>!saved&&!problem
 let s,scenario='day',path=['home'],user=-1,back='#home',saved=false,problem=false,unsaved=false,ready=false
 let tipTimer,lastFocus,clean,confirmAction=null
 const setStatus=message=>{one('.ofStatus').textContent=message||''}
 const get=k=>{try{return sessionStorage.getItem(workspace+k)}catch{return null}}
 const put=(k,v)=>{try{sessionStorage.setItem(workspace+k,v);return true}catch{return false}}
 const folder=i=>i?':branch-'+i:''
 let notebooks={index:0,titles:['原账套']}
 const onSwitch=[]
 try{
  const v=JSON.parse(get(':books'))
  if(v&&Array.isArray(v.titles)&&v.titles.every(t=>P.text(t,38))&&B.int(v.index,0,v.titles.length-1))notebooks=v
 }catch{}
 const load=k=>get(folder(notebooks.index)+k)
 const cache=(k,v)=>put(folder(notebooks.index)+k,v)
 const workingCopy=()=>({scenario,run:O.file(s)})
 function switchBook(i,next,titles){
  P.must(!problem&&!unsaved,'请先下载当前进度，在新标签页中接手。')
  P.must(scopes.includes(next.scenario),'情境不存在。')
  const ready=O.replay(next.run)
  const catalog={index:i,titles}
  // Validate before writing. Nothing in the branch index points at an unverified ledger.
  const writes=[[folder(notebooks.index),O.serialize(s,scenario)]]
  if(i===notebooks.titles.length)writes.push([folder(i),JSON.stringify(next)])
  storeTogether([...writes,[':books',JSON.stringify(catalog)]])
  notebooks=catalog
  s=ready;scenario=next.scenario;saved=true
  const r=load(':role')
  user=r!==null&&B.int(Number(r),-1,O.roles.length-1)?Number(r):-1
  for(const fn of onSwitch)fn()
  navigate('home',false,false)
  toast('已打开「'+titles[i]+'」 · D'+s.day)
 }
 function fork(next,title){
  const titles=[...notebooks.titles,title]
  P.must(P.text(title,38),'请将账套名控制在 38 字以内。')
  P.must(titles.length<=24,'本页已有 24 个账套。请导出交接文件后，在新标签页开始。')
  const i=titles.length-1
  switchBook(i,next,titles)
 }
 function restore(i){
  P.must(B.int(i,0,notebooks.titles.length-1)&&i!==notebooks.index,'请选择其他账套。')
  const value=get(folder(i))
  P.must(value,'此账套未保存在当前标签页。')
  switchBook(i,JSON.parse(value),notebooks.titles)
 }
 function readBranch(i,inspect){
  P.must(B.int(i,0,notebooks.titles.length-1),'账套不存在。')
  if(i===notebooks.index)return s
  const raw=get(folder(i))
  P.must(raw,'进度未保存在本页。')
  return O.replay(JSON.parse(raw).run,undefined,inspect)
 }
 // One small descriptor per slot. A stored book keeps its identity only while
 // its exact serialized contents are unchanged. A live ledger is replaced on
 // every accepted write. Never clone an event log just to ask for its length.
 const descriptions=[]
 const archives=()=>notebooks.titles.map((name,i)=>{
  try{
   const current=i===notebooks.index
   const token=current?s.events.at(-1)??s.events:get(folder(i))
   const old=descriptions[i]
   if(old?.token===token&&old.info.name===name&&old.info.current===current)return old.info
   const raw=current?null:JSON.parse(token)
   const info=Object.freeze({name,current,n:current?s.events.length:raw.run.events.length,scenario:current?scenario:raw.scenario})
   descriptions[i]={token,info}
   return info
  }catch{descriptions[i]=null;return {name,n:null}}
 })
 // Keep all books behind a single catalog. A failed write only undoes
 // this transaction. Draft fields and selected staff stay on this device.
 function storeTogether(list){
  const touched=[]
  for(const [key,value] of list){
   const old=get(key)
   if(value===old)continue
   if(!put(key,value)){
    for(const [k,prev] of touched.reverse()){
     if(prev==null)sessionStorage.removeItem(workspace+k)
     else put(k,prev)
    }
    throw Error('浏览器缓存空间不足，未导入。可在新标签页接手，或只选一个账套。')
   }
   touched.push([key,old])
  }
 }
 const bundle=()=>({
  format:'mngata-books-1',index:notebooks.index,
  books:notebooks.titles.map((name,i)=>({name,...(i===notebooks.index?workingCopy():JSON.parse(get(folder(i))))}))
 })
 function inspectBundle(data,selected){
  P.must(P.keys(data,'format index books')&&data.format==='mngata-books-1'&&Array.isArray(data.books)&&
   B.int(data.books.length,1,24)&&B.int(data.index,0,data.books.length-1),'无法识别多账套备份。')
  let active
  const summary=data.books.map((item,i)=>{
   try{
    P.must(P.keys(item,'name scenario run')&&P.text(item.name,38)&&scopes.includes(item.scenario),'账套信息不完整。')
    const next=O.replay(item.run)
    if(i===selected)active=next
    return {name:item.name,scenario:item.scenario,cards:next.cards.length,n:next.events.length,day:next.day,jobs:D.tasks(next).length}
   }catch(err){throw Error('第 '+(i+1)+' 个账套无法重放。'+err.message)}
  })
  return {summary,active}
 }
 const checkBundle=data=>inspectBundle(data).summary
 function restoreBundle(data,only=-1){
  P.must(!problem,'当前缓存待核对，请另开新标签页。')
  const chosen=only===-1?data?.index:only
  const {active}=inspectBundle(data,chosen)
  P.must(B.int(only,-1,data.books.length-1))
  const first=fresh()
  const titles=first?[]:[...notebooks.titles]
  const sources=first?[]:bundle().books
  const original=sources.map(v=>JSON.stringify({run:v.run,scenario:v.scenario}))
  const pending=[]
  let index=-1,added=0
  if(!first)pending.push([folder(notebooks.index),O.serialize(s,scenario)])
  data.books.forEach(({name,scenario,run},i)=>{
   if(only!==-1&&only!==i)return
   const val=JSON.stringify({run,scenario})
   // An already-restored branch with the same receipt trail needs no copy.
   let match=original.findIndex((key,n)=>key===val&&sources[n].name===name)
   if(match===-1)match=original.indexOf(val)
   if(match===-1){
    match=titles.length
    titles.push(name);added++
    pending.push([folder(match),JSON.stringify({scenario,run})],[folder(match)+':role','-1'])
   }
   if(i===(only<0?data.index:only))index=match
  })
  P.must(index>=0&&titles.length<=24,'本页最多 24 个账套。请另开新标签页，或只接手一个。')
  const next=data.books[chosen],catalog={index,titles}
  storeTogether([...pending,[':books',JSON.stringify(catalog)]])
  notebooks=catalog;s=active;scenario=next.scenario;saved=true;unsaved=false
  const r=load(':role')
  user=r!==null&&B.int(Number(r),-1,O.roles.length-1)?Number(r):-1
  for(const fn of onSwitch)fn()
  navigate('progress')
  toast(added?'已核对并接手 '+added+' 个账套。':'本页已有相同凭证，已定位到账套。')
 }
 function renameBook(name){
  P.must(P.text(name,38),'请输入 1 至 38 字的账套名。')
  P.must(!problem,'请先核对当前缓存。')
  const titles=[...notebooks.titles]
  P.must(!titles.some((n,i)=>i!==notebooks.index&&n===name),'已有同名账套，请换个名字。')
  titles[notebooks.index]=name
  const next={index:notebooks.index,titles}
  storeTogether([[folder(next.index),O.serialize(s,scenario)],[':books',JSON.stringify(next)]])
  notebooks=next;saved=true;unsaved=false;paint(true);toast('已更新账套名。')
 }
 const commit=()=>{
  saved=true
  unsaved=!cache('',O.serialize(s,scenario))
  setStatus(unsaved?'仅本页有效，请下载进度':'')
 }
 const roleName=()=>user<0?'自动跟岗':roleLabel(user)
 const roleLabel=v=>O.roles[v]+' · '+O.staff[v]
 const small=()=>matchMedia('(max-width:760px)').matches
 // Only drive visible previews. A hidden tab, a sheet or a manual pause must
 // neither keep requesting frames nor advance elapsed business time on resume.
 function playbackClock(target,enabled,tick,{interval=0,minFrame=0}={}){
  const nav=one('.ofNav'),surface=target.closest('.ofFrame,.ofMask')
  let visible=false,disposed=false,handle=null,previous
  function frameStep(now){
   if(now-previous>=minFrame){
    const dt=Math.min(now-previous,150)
    previous=now
    tick(dt)
   }
   if(handle!==null)handle=requestAnimationFrame(frameStep)
  }
  function sync(){
   const run=!disposed&&visible&&root.open&&!document.hidden&&target.isConnected&&
    !surface.inert&&!surface.hidden&&!nav.classList.contains('show')&&enabled()
   if(!run&&handle!==null){
    if(interval)clearInterval(handle)
    else cancelAnimationFrame(handle)
    handle=null
   }else if(run&&handle===null){
    previous=performance.now()
    handle=interval?setInterval(tick,interval):requestAnimationFrame(frameStep)
   }
  }
  const view=new IntersectionObserver(entries=>{visible=entries.at(-1).isIntersecting;sync()})
  view.observe(target)
  const changes=new MutationObserver(sync)
  for(const [node,attributeFilter] of [[surface,['inert','hidden']],[nav,['class']],[root,['open']]])
   changes.observe(node,{attributes:true,attributeFilter})
  document.addEventListener('visibilitychange',sync)
  function dispose(){
   disposed=true;sync()
   changes.disconnect();view.disconnect()
   document.removeEventListener('visibilitychange',sync)
  }
  return {sync,dispose}
 }
 function toast(msg,bad=false){
  const pop=one('.ofToast')
  pop.textContent=msg;pop.classList.toggle('bad',bad);pop.hidden=false
  clearTimeout(tipTimer)
  tipTimer=setTimeout(()=>pop.hidden=true,bad?5100:2350)
 }
 function failure(err){
  const message=err?.message||'无法办理，请核对当前单据。'
  const host=!one('.ofConfirm').hidden?one('.ofConfirm'):!one('.ofMask').hidden?one('.ofPane'):null
  if(!host)return toast(message,true)
  const area=one('.ofError',host)
  area.textContent=message
  area.scrollIntoView({block:'nearest',behavior:'instant'})
 }
 function closeAsk(){
  if(one('.ofConfirm').hidden)return
  one('.ofConfirm').hidden=true
  one('.ofConfirm').replaceChildren()
  one('.ofMask').inert=false
  one('.ofFrame').inert=!one('.ofMask').hidden
  confirmAction=null
  if(lastFocus?.isConnected)lastFocus.focus({preventScroll:true})
  lastFocus=null
 }
 function ask(name,html,yes,then){
  lastFocus=document.activeElement
  one('.ofMask').inert=true;frame.inert=true
  const confirm=one('.ofConfirm')
  confirm.innerHTML=`<div class="ofVerify" role="alertdialog" aria-modal="true" aria-labelledby="ofQuestion"><h3 id="ofQuestion">${name}</h3>${html}
    <div class="ofError" role="alert"></div>${actions(btn('no','返回'),btn('yes',yes,'main'))}</div>`
  confirm.hidden=false
  confirmAction=then
  one('[data-of=no]',confirm).focus()
 }
 let panelFocus=null,panelCleanup=null
 function releasePanel(){
  panelCleanup?.()
  panelCleanup=null
 }
 function onPaneClose(dispose){panelCleanup=dispose}
 function pane(name,html,sub='',size=''){
  closeAsk()
  one('.ofToast').hidden=true
  releasePanel()
  const box=one('.ofMask')
  if(box.hidden)panelFocus=document.activeElement
  box.hidden=false;frame.inert=true
  const host=one('.ofPane')
  host.className='ofPane '+size
  host.innerHTML=`<div class="ofPaneTop"><div><small>${sub||'曼斯塔　/　经营工作台'}</small><h2 id="ofPaneTitle" tabindex="-1">${name}</h2></div>
   ${btn('dismiss',ico('exit'),'icon','aria-label="关闭详情"')}</div><div class="ofPaneBody">${html}<div class="ofError" role="alert"></div></div>`
  host.scrollTop=0
  one('#ofPaneTitle').focus({preventScroll:true})
  for(const f of all('form[data-live]',host))update(f)
  return host
 }
 function dismiss(restore=true){
  closeAsk()
  const mask=one('.ofMask')
  if(mask.hidden)return
  releasePanel()
  mask.hidden=true;frame.inert=false
  one('.ofPane').replaceChildren()
  if(restore&&panelFocus?.isConnected)panelFocus.focus({preventScroll:true})
  panelFocus=null
 }
 function update(f){
  if(!f?.isConnected)return
  const job=f.dataset.live
  const err=one('.ofPane .ofError')
  if(err)err.textContent=''
  if(job&&live[job])live[job](read(f),f)
 }
 function switchUser(i){
  P.must(Number.isInteger(i)&&i>=-1&&i<O.roles.length)
  user=i;cache(':role',String(i))
 }
 function post(op,d={},id=+path[1],to=where(),who){
  const def=O.signature(op)
  P.must(def,'未知操作。')
  const by=def[0]===-1?(who??(user<0?1:user)):def[0]
  const cmd=O.command(s,id,op,d,by)
  const next=O.perform(s,[cmd])
  return accept(next,by,to)
 }
 function accept(next,by,to=where(),msg='',after){
  P.must(!problem,'当前缓存未通过校验。请在空白页继续。')
  const origin=s
  const flush=()=>{
   P.must(s===origin,'页面进度已经变化。')
   s=next
   commit()
   dismiss(false)
   const dest=typeof to==='function'?to(s):to
   const final=s.rows.at(-1)
   const warn=unsaved||/异常|短收|未齐|退回|停线|隔离|差异|失败|未明|挂起|退修|滞留|未入账/.test(final.label)
   navigate(dest,where()===dest)
   toast(unsaved?'未写入缓存，请在离开前保存进度。':msg||O.roles[by]+'　/　'+final.label,warn)
   if(after)after()
  }
  if(user>=0&&user!==by){
   return ask('交给'+O.roles[by]+'办理',hint('当前为'+O.role(user)+'。本步由'+O.role(by)+'执行，确认后将切换模拟岗位。')+pair('操作',e(next.rows.at(-1).label)),'切换并确认',()=>{switchUser(by);flush()})
  }
  flush()
 }
 function setHash(method='replaceState'){
  const hash='#office/'+path.join('/')
  // Keep an unedited situation (but never its records) across reloads in
  // this tab. A saved book always takes precedence over preview history.
  const preview=fresh()?scenario:null
  if(location.hash!==hash)history[method](preview?{officeScene:preview}:null,'',hash)
  else if(preview&&history.state?.officeScene!==preview)history.replaceState({officeScene:preview},'',hash)
 }
 function viewParams(...parts){
  path=[path[0],...parts.map(String)]
  setHash()
 }
 function navigate(dest='home',preserve=false,push=true){
  const next=String(dest).split(':')
  if(!Object.hasOwn(pages,next[0]))throw Error('该入口暂不可用。')
  const changed=dest!==where()
  path=next
  setHash(push&&changed?'pushState':'replaceState')
  paint(preserve)
 }
 const appTitle=()=>`<b class="ofLogo">曼斯塔 <i>×</i> MNGATA</b>`
 const badge=n=>n?`<small class="ofBadge">${n}</small>`:''
 function navigation(){
  const nav=areas.map(([k,v,g])=>`${['styles','content','cash'].includes(k)?'<hr>':''}
   <button type="button" data-of="go:${k}">${ico(g)}<span>${v}</span></button>`).join('')
  return `<div class="ofLogoPane">${appTitle()}<small>服装经营工作台</small></div><div class="ofNavLinks">${nav}</div>
   <div class="ofNavFoot">${go('analysis:all',ico('trend')+'经营推演','flat')+go('tools',ico('tech')+'原型演练','flat')+go('progress',ico('save')+'进度与交接','flat')}</div>`
 }
 // Keep the shell and its scroll position when only the business view changes.
 let shellState=null,shellUser,barKey,activeItem
 function syncShell(){
  const nav=one('.ofNav'),bar=one('.ofBar')
  if(!nav.firstElementChild)nav.innerHTML=navigation()
  const name=names[path[0]]||'经营总览',active=groups[path[0]]||path[0]
  if(activeItem?.dataset.of!=='go:'+active){
   activeItem?.removeAttribute('aria-current')
   activeItem=one('.ofNavLinks [data-of="go:'+active+'"]',nav)
   activeItem?.setAttribute('aria-current','page')
  }
  nav.classList.remove('show');one('.ofNavClose').hidden=true
  if(shellState!==s||shellUser!==user){
   const count=pendingTasks().filter(r=>user<0||r.who===user).length
   const todo=one('[data-of="go:todo"]',nav)
   one('.ofBadge',todo)?.remove()
   if(count)todo.insertAdjacentHTML('beforeend',badge(count))
   const notes=s.notes.filter(n=>!n.seen&&(user<0||n.to===user)).length
   const key=[user,notes,s.day].join('/')
   if(key!==barKey)bar.innerHTML=`${btn('menu',ico('menu'),'icon ofHamb','aria-label="导航菜单"')}
   <button class="ofCrumb" type="button" data-of="go:home">${name}</button>
   <button type="button" class="ofSpot" data-of="spot" aria-label="搜索经营工作台">${ico('find')}<span>搜业务或打开功能索引</span><kbd>Ctrl K</kbd></button>
   <div class="ofUtilities">
    ${btn('day',ico('calendar')+'<span>营业日</span> D'+P.pad(s.day),'quiet','aria-label="推进模拟营业日"')}
    ${btn('notes',ico('bell')+badge(notes),'icon','aria-label="交接消息"')}
    ${btn('aid',ico('spark')+'<span>经营助理</span>','ofAI','aria-label="经营助理"')}
    ${btn('role','<b class="ofAvatar">'+(user<0?'联':O.staff[user][0])+'</b><span>'+roleName()+'</span>'+ico('down'),'quiet ofUser','aria-label="切换模拟岗位"')}
    ${btn('leave',ico('exit'),'icon','aria-label="退出经营工作台"')}
   </div>`
   barKey=key;shellState=s;shellUser=user
  }
  const crumb=one('.ofCrumb',bar)
  if(crumb.textContent!==name)crumb.textContent=name
 }
 function paint(preserve=false){
  const main=one('.ofMain'),y=preserve?main.scrollTop:0
  one('.ofToast').hidden=true
  const mount=mounts[path[0]]
  clean?.();clean=null
  dismiss(false)
  syncShell()
  displayedId=0
  const body=pages[path[0]]()
  main.innerHTML=`<div class="ofCanvas">${OfficeUI.returnJob?.()||OfficeUI.coachBack?.()||OfficeUI.trailHint?.()||''}${body}</div><div class="ofFoot">
    ${btn('go:scenario','本机模拟 · '+sceneLabels[scopes.indexOf(scenario)]+' ↗','flat')}
    <span>${e(notebooks.titles[notebooks.index])} · 第 ${s.rows.length} 笔　·　${saved?'当前标签页':'示例预览'}</span>
    ${go('progress','保存进度 ↓','flat')}</div>`
  for(const f of all('form[data-live]',main))update(f)
  setStatus(problem?'缓存无法核对。原记录已保留，请另开空白页。':unsaved?'未写入缓存，请下载进度。':'')
  const list=activeItem?.parentElement,h=list?.clientHeight
  if(h){
   const diff=activeItem.getBoundingClientRect().top-list.getBoundingClientRect().top
   if(diff<0||diff+activeItem.offsetHeight>h)list.scrollTop+=diff-h*.45
  }
  main.scrollTop=y
  if(!preserve)main.focus({preventScroll:true})
  if(mount)clean=mount()||null
  OfficeUI.bindTrail?.()
 }
 function activate(scene){
  if(ready)return
  if(scopes.includes(scene))scenario=scene
  const existing=load('')
  if(!existing&&notebooks.index)problem=true
  if(existing){
   try{
    const raw=JSON.parse(existing)
    if(!scopes.includes(raw.scenario))throw Error('版本不匹配')
    s=O.replay(raw.run)
    scenario=raw.scenario;saved=true
   }catch{problem=true}
  }
  if(!s)s=OfficeCases.make(scenario)
  const r=load(':role')
  if(r!==null&&B.int(Number(r),-1,O.roles.length-1))user=Number(r)
  ready=true
 }
 function route(){
  const [name,area,id,...more]=location.hash.slice(1).split('/')
  if(name!=='office'){
   if(root.open)root.close()
   return
  }
  const launch=area==='start'&&scopes.includes(id)
  const remembered=scopes.includes(history.state?.officeScene)?history.state.officeScene:null
  activate(launch?id:remembered||(area==='new'?'blank':'day'))
  let dest=launch?'home':area||'home'
  if(!root.open){stop();root.showModal()}
  if(fresh()){
   const preview=launch?id:remembered
   if(preview&&scenario!==preview){
    for(const fn of onSwitch)fn()
    scenario=preview;s=OfficeCases.make(preview)
   }
   if(launch)dest=startPage(id)
  }
  if(!Object.hasOwn(pages,launch?dest.split(':')[0]:dest))dest='home'
  path=launch?dest.split(':'):[dest,...[id,...more].filter(Boolean).map(k=>/^[0-9a-zA-Z-]{1,22}$/.test(k)?k:'0').slice(0,4)]
  try{paint()}catch(err){path=['home'];paint();toast('已回到总览，请重新选择业务单。',true)}
  setHash()
 }
 function open(dest='home'){
  if(!location.hash.startsWith('#office'))back=location.hash||'#home'
  history.pushState(null,'','#office/'+dest.split(':').join('/'))
  route()
 }
 function leave(fn){
  if(!fn && document.documentElement.hasAttribute('data-training')){
   location.assign('/#home')
   return
  }
  if(location.hash.startsWith('#office'))history.replaceState(null,'',back)
  dismiss(false)
  document.documentElement.removeAttribute('data-office-entry')
  root.close()
  if(fn)fn()
 }
 function enterScene(id){
  P.must(scopes.includes(id))
  P.must(fresh(),'本页已有进度。请另开情境。')
  for(const fn of onSwitch)fn()
  s=OfficeCases.make(id);scenario=id
  navigate(startPage(id),false,false)
 }
 function importFile(next){
  P.must(fresh(),'本页已有进度。请在空白标签页接手。')
  s=O.replay(next.run)
  for(const fn of onSwitch)fn()
  scenario=scopes.includes(next.scenario)?next.scenario:'day'
  commit();navigate('home')
  toast('已接手 '+s.rows.length+' 条模拟记录。')
 }
 function action(k,el){
  const [name,...args]=k.split(':')
  const fn=commands[name]
  P.must(fn,'请重新打开该入口。')
  return fn(args,el)
 }
 command('go',args=>navigate(args.join(':')))
 command('dismiss',()=>dismiss())
 command('leave',()=>leave())
 command('yes',()=>{const fn=confirmAction;closeAsk();return fn?.()})
 command('no',closeAsk)
 command('menu',()=>{
  const open=one('.ofNav').classList.toggle('show')
  one('.ofNavClose').hidden=!open
  if(open)one('.ofNav [aria-current]')?.scrollIntoView({block:'nearest'})
 })
 command('role',()=>{
  const pending=pendingTasks()
  pane('谁来办理？',hint('选择岗位后只显示该岗的个人待办。跨岗动作会先请你确认交接。')+
   row('use:-1','自动跟岗','全程体验，每步由对应岗位经办。',user<0?'当前':'')+
   O.roles.map((r,i)=>row('use:'+i,r+'　'+O.staff[i],i===11?'模拟下单、签收、咨询和申请售后':i===12?'模拟接收委托、承诺交期和发货':pending.filter(j=>j.who===i).length+' 项待办',user===i?'当前':'')).join(''),'岗位切换　/　单机角色扮演')
 })
 command('use',([i])=>{
  switchUser(+i)
  if(user===12)navigate('supplier')
  else if(user===11)navigate('shop')
  else if(path[0]==='shop')navigate('todo')
  else paint(true)
  toast('当前为'+roleName())
 })
 command('day',()=>{
  const jobs=pendingTasks()
  const due=jobs.filter(t=>t.until&&t.until<=s.day)
  pane('推进营业日',values([['当前','D'+s.day],['到期或逾期',due.length+' 项']])+
   form('tick',number('推进到第几天','day',s.day+1)+hint('时间只会向前。到期、产能和提醒将更新，签收、报工和记账仍需人工确认。'),'确认推进'))
 })
 submit('tick',f=>post('tick',{until:f.n('day')},0))
 command('newScene',([id])=>enterScene(id))
 async function run(fn){try{await fn()}catch(err){failure(err)}}
 root.addEventListener('click',ev=>{
  if(ev.target===one('.ofMask'))return dismiss()
  const el=ev.target.closest('[data-of]')
  if(el&&!el.disabled){ev.preventDefault();run(()=>action(el.dataset.of,el))}
 })
 root.addEventListener('submit',ev=>{
  const f=ev.target
  ev.preventDefault()
  const [name,...args]=(f.dataset.submitOf||'').split(':')
  run(()=>{P.must(forms[name],'该表单无法提交。');return forms[name](read(f),args,f)})
 })
 root.addEventListener('input',ev=>{
  const f=ev.target.form
  if(f)run(()=>update(f))
 })
 root.addEventListener('change',ev=>{
  const v=ev.target
  if(v.dataset.route)run(()=>navigate(v.dataset.route+':'+v.value))
 })
 root.addEventListener('cancel',ev=>{
  ev.preventDefault()
  if(!one('.ofConfirm').hidden)return closeAsk()
  if(!one('.ofMask').hidden)return dismiss()
  if(!one('.ofNavClose').hidden)return step('menu')
  leave()
 })
 root.addEventListener('close',()=>{
  if(root.open)return
  clean?.();clean=null
  dismiss(false)
  clearTimeout(tipTimer)
  for(const el of all('.ofMain,.ofBar,.ofNav'))el.replaceChildren()
  shellState=activeItem=barKey=null
 })
 root.addEventListener('keydown',ev=>{
  if((ev.ctrlKey||ev.metaKey)&&ev.key.toLowerCase()==='k'&&one('.ofConfirm').hidden){
   ev.preventDefault();step('spot')
  }
 })
 return {root,one,all,money,sizes,e,amt,fmt,asInt,cents,btn,go,tag,ico,hint,actions,pair,values,split,title,panel,grid,heading,label,attrs:attr,
  input,number,fee,opts,select,area,tick,vec,table,form,row,empty,draw,code,product,listProducts,tabs,read,set,csv,formBox,matrix,
  page,command,submit,watch,step,action,setStatus,toast,failure,pane,onPaneClose,dismiss,ask,small,switchUser,open,leave,playbackClock,viewParams,
  get state(){return s},get path(){return path},get user(){return user},get scenario(){return scenario},get saved(){return saved},fork,restore,archives,bundle,checkBundle,restoreBundle,renameBook,workingCopy,readBranch,onSwitch,
  get branch(){return notebooks.index},get bookCount(){return notebooks.titles.length},bookName:(i=notebooks.index)=>notebooks.titles[i],
  registered:()=>({pages:Object.keys(pages),commands:Object.keys(commands),submit:Object.keys(forms),live:Object.keys(live)}),
  names,areas,scopes,sceneLabels,pendingTasks,where,selected,showBatch,visibleBatch,roleName,roleLabel,cache,load,paint,post,accept,navigate,update,importFile,fresh,route}
})()
