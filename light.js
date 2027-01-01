// One stroke per route. The two ends of the repeating ramp are identical.
const lightNS='http://www.w3.org/2000/svg'
function addBeam(path,id,period,delay,start,end){
 if(!start){
  const length=path.getTotalLength()
  if(!length)return
  start=path.getPointAtLength(0);end=path.getPointAtLength(length)
 }
 const dx=end.x-start.x,dy=end.y-start.y
 if(!dx&&!dy)return
 const ramp=document.createElementNS(lightNS,'linearGradient')
 ramp.id=id
 for(const [key,value] of Object.entries({gradientUnits:'userSpaceOnUse',spreadMethod:'repeat',x1:start.x,y1:start.y,x2:end.x,y2:end.y})){
  ramp.setAttribute(key,value)
 }
 // Smooth falloff over the rear half, with a shorter soft leading edge.
 for(const [offset,alpha,white] of [[0,0,0],[.38,0,0],[.46,.018,0],[.54,.07,0],[.62,.19,0],[.70,.39,0],[.78,.65,0],[.85,.91,0],[.89,1,0],[.92,1,.84],[.935,1,1],[.95,.92,.62],[.97,.48,0],[.99,.06,0],[1,0,0]]){
  const stop=document.createElementNS(lightNS,'stop')
  stop.setAttribute('offset',offset)
  const tip=white?'color-mix(in srgb,var(--beam) '+(100-white*100)+'%,white)':'var(--beam)'
  stop.style.stopColor=alpha?'color-mix(in srgb,var(--base) '+(100-alpha*100)+'%,'+tip+')':'var(--base)'
  ramp.append(stop)
 }
 path.parentNode.append(ramp)
 path.style.stroke='url(#'+id+')'
 if(!period)return {ramp,dx,dy}
 const motion=document.createElementNS(lightNS,'animateTransform')
 for(const [key,value] of Object.entries({attributeName:'gradientTransform',type:'translate',from:'0 0',to:dx+' '+dy,dur:period+'s',begin:'indefinite',repeatCount:'indefinite'}))motion.setAttribute(key,value)
 ramp.append(motion)
 motion.beginElementAt(-delay)
 return {ramp,motion,dx,dy}
}

// Read SVG geometry only when the route changes, before any frame writes.
function sampleWire(path){
 const length=path.getTotalLength(),steps=Math.min(200,Math.max(20,Math.ceil(length/4)))
 const points=Array.from({length:steps+1},(_,i)=>{
  const {x,y}=path.getPointAtLength(length*i/steps)
  return {x,y}
 })
 function point(fraction){
  const n=Math.max(0,Math.min(1,fraction))*steps,i=Math.min(steps-1,Math.floor(n))
  const a=points[i],b=points[i+1]
  return {x:a.x+(b.x-a.x)*(n-i),y:a.y+(b.y-a.y)*(n-i)}
 }
 return {length,points,point}
}
function animateRoute(svg){
 const panel=svg.closest('.scene,section')
 const preference=reduced
 const update=()=>{
  if(!document.hidden&&panel.classList.contains('inShot')&&!panel.hasAttribute('data-manual')&&
    !preference.matches&&!svg.parentElement.classList.contains('held'))svg.unpauseAnimations()
  else svg.pauseAnimations()
 }
 const observer=new MutationObserver(update)
 for(const node of [panel,svg.parentElement])observer.observe(node,{attributes:true,attributeFilter:['class','data-manual']})
 preference.addEventListener('change',update)
 document.addEventListener('visibilitychange',update)
 update()
}

// All diagrams use the same energy profile. The tail follows the actual curve,
// even around elbows, and recedes past the last point instead of cutting off.
const signalColors={main:'246,255,60',branch:'142,224,255',warning:'255,177,98'}
function drawSignal(ctx,points,t,width,tone='main'){
 if(t<0||t>=1.5)return
 const n=points.length-1,head=t*n,tail=n*.5
 const rgb=signalColors[tone],tip=Math.min(n,Math.floor(head))
 const a=points[tip],b=points[Math.min(n,tip+1)]
 const x=a.x+(b.x-a.x)*(head-tip),y=a.y+(b.y-a.y)*(head-tip)
 // The beam and its wake stay legible on compressed mobile layouts.
 ctx.lineWidth=width*1.65
 ctx.lineCap='round'
 // Keep the stroke color fixed. Only the opacity varies along the tail.
 ctx.strokeStyle='rgb('+rgb+')'
 for(let j=Math.max(1,Math.ceil(head-tail));j<=Math.min(n,tip+1);j++){
  ctx.globalAlpha=(1-Math.max(0,head-j)/tail)**2
  ctx.beginPath()
  ctx.moveTo(points[j-1].x,points[j-1].y)
  if(j>tip)ctx.lineTo(x,y)
  else ctx.lineTo(points[j].x,points[j].y)
  ctx.stroke()
 }
 if(t>=1.11){ctx.globalAlpha=1;return}
 ctx.globalAlpha=Math.max(0,Math.min(1,t*13,(1.11-t)*10))
 ctx.shadowColor='rgb('+rgb+')'
 ctx.shadowBlur=tone==='branch'?6:10
 ctx.fillStyle='#fff'
 ctx.beginPath();ctx.arc(x,y,tone==='branch'?3:4.6,0,Math.PI*2);ctx.fill()
 ctx.globalAlpha*=.72
 ctx.lineWidth=1.4;ctx.strokeStyle='rgb('+rgb+')'
 ctx.beginPath();ctx.arc(x,y,7+3*t,0,Math.PI*2);ctx.stroke()
 ctx.shadowBlur=0
 ctx.globalAlpha=1
}

// The deck already marks the visible chapters, including when a dialog covers
// them. Only observe sizes there. Re-observing measures the latest layout even
// if the viewport changed while the chapter was out of view.
function watchDiagram(panel,box,measure,release){
 const observer=new ResizeObserver(measure)
 let watching=false
 function sync(){
  const active=panel.classList.contains('inShot')
  if(active===watching)return
  watching=active
  if(active){
   for(const item of Array.isArray(box)?box:[box])observer.observe(item)
  }
  else{observer.disconnect();release()}
 }
 new MutationObserver(sync).observe(panel,{attributes:true,attributeFilter:['class']})
 sync()
}

// The same measured paths drive static wiring, moving light and the hand-off.
function circuit(board, routes){
 const panel=board.closest('.scene,section')
 const svg=board.querySelector('svg.qWires'),canvas=board.querySelector('canvas')
 const paths=routes.map(([,,,,kind])=>{
  const path=document.createElementNS(lightNS,'path')
  if(kind)path.classList.add(kind)
  return path
 })
 svg.replaceChildren(...paths)
 canvas.width=canvas.height=0
 let raf,ctx,generation=0,activePath,width=0,height=0
 function stop(){
  generation++
  activePath?.classList.remove('transmitting')
  activePath=null
  cancelAnimationFrame(raf)
  ctx?.clearRect(0,0,width+1,height+1)
 }
 function resize(){
  stop()
  const root=board.getBoundingClientRect(),rects=new Map()
  width=root.width;height=root.height
  function point(el,port){
   if(!rects.has(el))rects.set(el,el.getBoundingClientRect())
   const r=rects.get(el)
   return [r.left-root.left+r.width*({l:0,r:1}[port]??.5),r.top-root.top+r.height*({t:0,b:1}[port]??.5)]
  }
  const lines=routes.map(([a,b,from,to])=>{
   const [x,y]=point(a,from),[u,v]=point(b,to)
   const k=(x+u)/2,m=(y+v)/2
   const bend=from==='r'?1:-1
   const bow=Math.min(root.width*.115,Math.abs(y-v)*.69+32)
   const controls=from===to?[x+bend*bow,y,u+bend*bow,v]:
     from==='r'||from==='l'?[k,y,k,v]:[x,m,u,m]
   return 'M'+x+' '+y+' C'+controls.join(' ')+' '+u+' '+v
  })
  lines.forEach((d,i)=>paths[i].setAttribute('d',d))
 }
 function release(){
  stop()
  width=height=0
  if(canvas.width)canvas.width=canvas.height=0
 }
 function send(i,arrival,ms=950){
  stop()
  if(!paths[i]||panel.hasAttribute('data-manual')||reduced.matches||!panel.classList.contains('inShot')){arrival();return}
  if(!width)resize()
  const dpr=Math.min(2,devicePixelRatio),w=Math.round(width*dpr),h=Math.round(height*dpr)
  if(!w||!h){arrival();return}
  if(w!==canvas.width||h!==canvas.height){canvas.width=w;canvas.height=h}
  ctx=canvas.getContext('2d')
  ctx.setTransform(dpr,0,0,dpr,0,0)
  activePath=paths[i]
  // Sample only the current leg. No dormant path retains SVG point wrappers.
  const {points}=sampleWire(activePath)
  activePath.classList.add('transmitting')
  const started=performance.now(),tone=routes[i][4]==='repair'?'warning':'main'
  let arrived=false
  const current=generation
  function draw(now){
   const t=Math.max(0,(now-started)/ms)
   ctx.clearRect(0,0,width+1,height+1)
   if(document.hidden||reduced.matches||panel.hasAttribute('data-manual')||!panel.classList.contains('inShot'))return stop()
   drawSignal(ctx,points,t,1.5,tone)
   if(t>=1&&!arrived){
    arrived=true
    arrival()
    if(current!==generation)return
   }
   if(t<1.5)raf=requestAnimationFrame(draw)
   else stop()
  }
  raf=requestAnimationFrame(draw)
 }
 watchDiagram(panel,board,resize,release)
 return {stop,send}
}
