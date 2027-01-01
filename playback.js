// Keep playback eligibility separate from explicit pause, seek and editing.
const panels=$$('#home,#mapBody>*,footer')
// Each popup rebuilds its own body. Let the desk close handlers save their
// state first, then release old artwork, forms and bound click callbacks.
dialog.addEventListener('close',()=>{if(!dialog.open)content.replaceChildren()})
// Allow the browser to discard decoded images from distant chapters. Do not
// remove inShot images if two visibility callbacks arrive on different frames.
const nearbyChapters=new IntersectionObserver(entries=>{
 for(const {target,isIntersecting} of entries)target.toggleAttribute('data-near',isIntersecting)
},{rootMargin:'140px 0px'})
// At scrollY=0 the second panel is already inside the prefetch margin.
// Wait for navigation intent so its portrait doesn't compete with the cover.
for(const el of panels)if(el!==home&&el.id!=='overview')nearbyChapters.observe(el)
function approachOverview(){nearbyChapters.observe($('#overview'))}
window.addEventListener('scroll',approachOverview,{once:true,passive:true})
for(const link of $$('a[href="#overview"]')){
 link.addEventListener('pointerenter',approachOverview,{once:true})
 link.addEventListener('focus',approachOverview,{once:true})
}
const tours=new Map()
function tour(selector,delay,advance,initial=delay){
 const el=$(selector)
 const state={delay,advance,initial,due:0}
 tours.set(el,state)
 // Starting a story explicitly resumes it, including after inspecting a node.
 el.addEventListener('starttour',()=>{
  el.removeAttribute('data-manual')
  state.due=performance.now()+initial
  requestPlayback()
 })
}
// The viewer may inspect all four SOP steps without confirming any of them.
let sampleVisits=0
tour('#sop',3200,()=>{
 if(proc===0&&step===2&&sampleVisits<2){
  focusPart((part+1)%features.length,false)
  sampleVisits++
  return 2900
 }
 step=(step+1)%4
 sampleVisits=0
 renderStep()
 if(proc===0&&step===2){alignPins();return 3100}
 return step===3?4600:3900
},1800)
tour('#scene24',5300,()=>$('#scene24').dispatchEvent(new Event('cycle')),1750)
for(const args of Ops.tours)tour(...args)
const bench=$('#bench')
tour('#bench',4250,()=>{
 if(tool!==3)return Studio.preview()
 if(mediaState!=='ready'||!$('#view').clientWidth||!$('#finish').width)return
 previewScene=((previewScene??settings.scene)+1)%places.length
 const canvas=$('#finish')
 const prior=document.createElement('canvas')
 prior.width=canvas.width;prior.height=canvas.height
 prior.getContext('2d').drawImage(canvas,0,0)
 prior.className='previousShot'
 canvas.after(prior)
 showScene(previewScene)
 const fade=prior.animate([{opacity:1},{opacity:0}],{duration:780,easing:'ease-in-out'})
 fade.onfinish=fade.oncancel=()=>{prior.remove();prior.width=prior.height=0}
 return [3350,3500,3200][previewScene]
},2000)
function leavePreview(keep=false){
 if(previewScene!=null){
  const scene=previewScene
  previewScene=null
  $$('.imageSpace .previousShot').forEach(el=>{el.getAnimations().forEach(a=>a.cancel());el.remove();el.width=el.height=0})
  // Only a deliberate takeover commits a preview to the editor history.
  if(keep&&scene!==settings.scene)change({scene})
  else if(tool===3)updateEditor()
 }
 bench.classList.toggle('compareLoop',false)
 photoSpace.style.setProperty('--cut',$('#wipe').value+'%')
}
// Keep the selected node and scroll position while inspecting a related tool.
// The return link only appears on the destination, without covering the canvas.
const returnButton=document.createElement('button')
returnButton.id='toolBack'
returnButton.hidden=true
$('header .logo').after(returnButton)
// A handoff can open another tool. Keep its parent until the viewer returns
// or leaves the chain using the chapter navigation.
const visits=[]
const returnTitle=visit=>visit.catalog?'返回岗位任务':'返回'+Journey.title(visit.source.id)
function clearReturn(depth=0){
 for(const visit of visits.splice(depth))visit.source.removeAttribute('data-inspecting')
 returnButton.hidden=true
 const top=visits.at(-1)
 if(top)returnButton.textContent=returnTitle(top)
}
returnButton.onclick=()=>{
 if(!visits.length)return
 const {source,trigger,offset,catalog}=visits.at(-1)
 // A return restores an inspected step, even after an intervening visibility change.
 source.setAttribute('data-entering','')
 park(source)
 clearReturn(visits.length-1)
 history.replaceState(null,'','#'+source.id)
 const restored=trigger.hash&&source.querySelector('a[href="'+trigger.hash+'"]')
 const focus=trigger.isConnected?trigger:restored||source.querySelector('[aria-pressed=true]')
 focus?.focus({preventScroll:true})
 Journey.restore(source,offset)
 syncPlayback()
 source.dispatchEvent(new CustomEvent('toolreturn',{detail:focus}))
 if(catalog)TaskIndex.reopen()
}
let visitOrigin
document.addEventListener('click',e=>{
 visitOrigin=null
 if(e.target.closest('header a,.opDirectory a,.demoShelf button,.operationsShelf button,.directoryHead [data-demo],footer a'))clearReturn()
 const trigger=e.target.closest('[data-demo],[data-receipt="day"],#handoff,#result #reviewRoute,#swim #jobs button,#swim #advance,#mapBody a[href^="#"]')
 if(!trigger||trigger.matches('[data-receipt]:not([data-receipt="day"])')||e.ctrlKey||e.metaKey||e.shiftKey||e.altKey||trigger.id==='finder')return
 const catalog=!!trigger.closest('#searchCase')||TaskIndex.nested
 const source=catalog?TaskIndex.origin:trigger.closest('#mapBody>*')||(trigger.hasAttribute('data-sop-link')?$('#sop'):null)
 if(!source)return
 // A price approval continues the current assignment through the swimlane.
 // Preserve its caller, so fixing a prerequisite goes back to the same dashboard.
 if(trigger.matches('#result.priceCase #reviewRoute')&&visits.at(-1)?.dest===source)return
 visitOrigin={source,trigger,catalog,offset:source.getBoundingClientRect().top}
 // Plain links and interactive tools both retain the source selection.
 if(trigger.matches('a:not([data-demo])')&&trigger.hash){
  const dest=document.getElementById(trigger.hash.slice(1))
  if(dest?.parentElement===$('#mapBody')){
   e.preventDefault()
   jump(dest.id)
  }
 }
},true)
document.addEventListener('toolvisit',e=>{
 const dest=e.target
 if(dest===visitOrigin?.source&&!visitOrigin.catalog)return
 const origin=visitOrigin
 visitOrigin=null
 if(visits.length&&visits.at(-1).dest!==(origin?.source||Journey.current()))clearReturn()
 const back=visits.findIndex(v=>v.source===dest)
 if(back>=0){
  // Finishing a task may take us directly back to an earlier screen.
  dest.setAttribute('data-entering','')
  clearReturn(back)
 }else if(origin){
  origin.source.setAttribute('data-inspecting','')
  park(origin.source)
  origin.source.dispatchEvent(new Event('toolleave'))
  visits.push({...origin,dest})
  returnButton.textContent=returnTitle(origin)
 }else if(visits.length){
  visits.at(-1).dest=dest
 }
})
// Each screen has one local playback state. A click belongs to the screen
// that received it, even if it immediately opens a dialog or another tool.
const playButton=$('#pagePlay')
function updateControl(){
 const panel=Journey.current()
 if(playButton.hidden!==(panel===home))playButton.hidden=panel===home
 if(panel===home)return
 const needsQuote=panel===workflowPanel&&$('#run').disabled
 const held=needsQuote||panel.hasAttribute('data-manual')
 const title=needsQuote?'请先重新核对输入':(held?'继续':'暂停')+'演示 · '+Journey.title(panel.id)
 if(playButton.title===title&&playButton.getAttribute('aria-controls')===panel.id)return
 playButton.disabled=needsQuote
 playButton.title=title
 playButton.setAttribute('aria-label',title)
 playButton.setAttribute('aria-controls',panel.id)
 playButton.classList.toggle('held',held)
 playButton.querySelector('path').setAttribute('d',held?'M7 4l12 8-12 8Z':'M8 6v12M16 6v12')
 playButton.querySelector('span:not(.meter)').textContent=held?'继续':'暂停'
}
function park(panel,control){
 if(panel.hasAttribute('data-manual'))return
 if(panel===home){setPaused(true);return}
 panel.setAttribute('data-manual','')
 const state=tours.get(panel)
 if(state)state.due=0
 if(panel===bench){
  if(control!==wipe)compareAt(0)
  leavePreview(!control?.closest('#undo,#redo'))
 }
}
playButton.onclick=()=>{
 const panel=Journey.current()
 if(playButton.classList.contains('held')){
  panel.removeAttribute('data-manual')
  panel.dispatchEvent(new Event('starttour'))
 }else park(panel)
 syncPlayback()
}
document.addEventListener('screenchange',updateControl)
// Pause decorative loops at the displayed frame. Finite feedback like a
// pressed button, a tooltip or a newly selected card may still finish.
function syncDecoration(panel){
 const paused=panel.hasAttribute('data-manual')||!panel.classList.contains('inShot')
 for(const animation of panel.getAnimations({subtree:true})){
  if(!(animation instanceof CSSAnimation)||animation.animationName==='lensMove'||animation.effect.getTiming().iterations!==Infinity)continue
  if(paused&&animation.playState==='running')animation.pause()
  if(!paused&&animation.playState==='paused')animation.play()
 }
}
const controlsChanged=new MutationObserver(entries=>{
 updateControl()
 if(entries.some(e=>e.attributeName==='data-manual'))requestPlayback()
 for(const panel of new Set(entries.map(e=>e.target))){
  if(panel!==$('#run'))syncDecoration(panel)
 }
})
controlsChanged.observe($('#run'),{attributes:true,attributeFilter:['disabled']})
for(const panel of panels){
 controlsChanged.observe(panel,{attributes:true,attributeFilter:['data-manual','class']})
 panel.addEventListener('animationstart',()=>{
  if(panel.hasAttribute('data-manual'))syncDecoration(panel)
 })
 const takeControl=e=>{
  if(!e.isTrusted||!e.target.closest('button,a,input,select,textarea,summary,[role=button]'))return
  if(e.target.closest('#pause,[data-tour-start]'))return
  if(e.type==='pointerdown'&&(e.pointerType==='touch'||e.button!==0))return
  park(panel,e.target)
 }
 for(const type of ['pointerdown','click','input','change'])panel.addEventListener(type,takeControl,true)
}
// Schedule only the next cue. No timer should poll the whole document while
// reading a still frame, working in a dialog or using a different tab.
let cueTimer=0,pendingPlayback=0
function requestPlayback(){
 if(!pendingPlayback&&!document.hidden)pendingPlayback=requestAnimationFrame(syncPlayback)
}
function syncPlayback(){
 clearTimeout(cueTimer)
 if(pendingPlayback)cancelAnimationFrame(pendingPlayback)
 pendingPlayback=0
 const now=performance.now()
 const covered=!!document.querySelector('dialog[open]')
 Journey.cover(covered)
 if(document.hidden||covered){
  if(timer)stop()
  for(const el of panels)el.classList.toggle('inShot',false)
  for(const state of tours.values())state.due=0
  bench.classList.toggle('compareLoop',false)
  syncWorkflow(false)
  return
 }
 let nextCue=Infinity
 const top=$('header').offsetHeight
 const height=innerHeight-top
 const coverage=new Map()
 for(const el of panels){
  const r=el.getBoundingClientRect()
  coverage.set(el,Math.max(0,Math.min(innerHeight,r.bottom)-Math.max(top,r.top))/Math.max(1,Math.min(height,r.height)))
 }
 const excursion=visits.at(-1)
 if(excursion){
  returnButton.hidden=coverage.get(excursion.dest)<.35||Journey.current()!==excursion.dest
  if(location.hash!=='#'+excursion.dest.id)clearReturn()
 }
 for(const [el,fraction] of coverage){
  el.classList.toggle('inShot',fraction>0)
  if(!fraction&&!el.hasAttribute('data-entering')&&!el.hasAttribute('data-inspecting')){
   if(el===home&&paused)setPaused(false)
   el.removeAttribute('data-manual')
  }
  if(fraction>.25)el.removeAttribute('data-entering')
  const manual=el.hasAttribute('data-manual')
  if(el===home){
   if(paused||manual||fraction<.24){if(timer)stop()}
   else if(!timer)schedule()
   else if(now>heroDue+1000)show(current===4?-1:current+1)
  }
  if(el===bench){
   if(fraction===0&&previewScene!=null)leavePreview()
   bench.classList.toggle('compareLoop',fraction>0&&!manual&&!reduced.matches&&tool===3)
  }
  const state=tours.get(el)
  if(!state)continue
  if(manual||fraction<.12){state.due=0;continue}
  if(!state.due)state.due=now+state.initial
  if(now>=state.due){
   const interval=state.advance()
   state.due=now+(typeof interval==='number'?interval:state.delay)
  }
  nextCue=Math.min(nextCue,state.due)
 }
 syncWorkflow(coverage.get(workflowPanel)>.08)
 updateControl()
 if(Number.isFinite(nextCue))cueTimer=setTimeout(syncPlayback,Math.max(16,nextCue-performance.now()))
}
const watch=new IntersectionObserver(requestPlayback,{threshold:[0,.08,.12,.24,.25,.35,.5,.8]})
for(const el of panels)watch.observe(el)
// Include short viewports where the sticky header obscures part of a panel.
window.addEventListener('scrollend',requestPlayback,{passive:true})
document.addEventListener('screenchange',requestPlayback)
for(const event of ['batchchange','orderchange','reviewchange','cashchange'])document.addEventListener(event,requestPlayback)
for(const event of ['pageshow','focus','resize','hashchange'])window.addEventListener(event,syncPlayback)
for(const event of ['visibilitychange','resume','fullscreenchange'])document.addEventListener(event,syncPlayback)
const overlays=new MutationObserver(syncPlayback)
for(const d of $$('dialog'))overlays.observe(d,{attributes:true,attributeFilter:['open']})
reduced.addEventListener('change',syncPlayback)
window.addEventListener('pagehide',()=>{clearTimeout(cueTimer);stop();stopRun()})
syncPlayback()

// Visual walkthrough only. A price exception returns to operations and stops
// before approval. Only the user's actions can change an order or task state.
;(()=>{
 const section=$('#swim'),view=$('#laneViewport'),svg=$('#wires')
 const canvas=$('#laneLight'),ctx=canvas.getContext('2d')
 let frame=0,sequence=[],index=0,started=0,legs=[],arrived=false,duration=0
 function clear(){
  ctx.save()
  ctx.resetTransform()
  ctx.clearRect(0,0,canvas.width,canvas.height)
  ctx.restore()
 }
 function retire(){
  legs.forEach(({wire,from,to})=>{
   wire.classList.remove('sending')
   jobEls[from].classList.remove('assisting')
   jobEls[to].classList.remove('assisting')
  })
  legs=[]
  clear()
 }
 function stop(){
  cancelAnimationFrame(frame)
  frame=0
  retire()
  view.classList.remove('touring')
 }
 function leg(from,to,main=true){
  const wire=svg.querySelector('[data-from="'+from+'"][data-to="'+to+'"]')
  wire.classList.add('sending')
  const {points,length}=sampleWire(wire.firstElementChild)
  const tone=wire.classList.contains('w2')?'warning':main?'main':'branch'
  return {wire,points,tone,length,from,to}
 }
 function begin(now){
  const [from,to,parallel]=sequence[index]
  started=now;arrived=false
  retire()
  if(!jobEls[from].classList.contains('previewJob'))showLaneJob(from)
  positionLane(from,true)
  if(to==null){duration=1750;return}
  legs.push(leg(from,to))
  if(parallel){
   legs.push(leg(...parallel,false))
   if(parallel[0]!==from)jobEls[parallel[0]].classList.add('assisting')
  }
  duration=Math.max(790,Math.min(1650,legs[0].length*3.3))
 }
 function play(now){
  if(!started)begin(now)
  const [,to]=sequence[index]
  const elapsed=now-started
  const travel=(elapsed-410)/duration
  if(travel>=0&&legs.length){
   clear()
   if(!reduced.matches&&travel<1.5)legs.forEach(l=>drawSignal(ctx,l.points,travel,1.3,l.tone))
   if(!arrived&&travel>=1){
    arrived=true
    showLaneJob(to)
    if(legs[1]&&legs[1].to!==to)jobEls[legs[1].to].classList.add('assisting')
   }
  }
  if(elapsed>duration+(legs.length?1140:0)){
   index=(index+1)%sequence.length
   started=0
  }
  frame=requestAnimationFrame(play)
 }
 function start(){
  stop()
  if(document.hidden||!svg.childElementCount||section.hasAttribute('data-manual')||!section.classList.contains('inShot')||document.querySelector('dialog[open]')){
   if(canvas.width)canvas.width=canvas.height=0
   return
  }
  const scale=Math.min(2,devicePixelRatio)
  canvas.width=canvas.clientWidth*scale;canvas.height=canvas.clientHeight*scale
  ctx.setTransform(scale,0,0,scale,0,0)
  const under=charge()<values[2]
  // Parallel production and creative work meet at promotion setup.
  sequence=[[0,1],[1,2],[2,3],[3,4,[3,7]],[4,5],[5,6],[6,8,[7,8]],[8,10,[9,10]]]
  if(under)sequence.push([10,11],[11,8],[8])
  else sequence.push([10,12,[8,14]],[12,13],[13,15,[14,15]],[15,16],[16,17],[17])
  const next=activeTask(state())
  if(next===7)sequence.splice(6,1,[7,8,[6,8]])
  index=Math.max(0,sequence.findIndex(([a])=>a===next))
  started=0
  view.classList.add('touring')
  frame=requestAnimationFrame(play)
 }
 new MutationObserver(start).observe(section,{attributes:true,attributeFilter:['class','data-manual']})
 new MutationObserver(start).observe(svg,{childList:true})
 section.addEventListener('starttour',()=>{
  if(section.hasAttribute('data-manual'))section.removeAttribute('data-manual')
  else start()
 })
 document.addEventListener('visibilitychange',start)
 reduced.addEventListener('change',start)
 for(const d of $$('dialog')){
  new MutationObserver(start).observe(d,{attributes:true,attributeFilter:['open']})
 }
 start()
})()
