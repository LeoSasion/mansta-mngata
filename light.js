// One stroke per route. The two ends of the repeating ramp are identical.
const lightNS='http://www.w3.org/2000/svg'
function addBeam(path,id,period,delay){
 const length=path.getTotalLength()
 if(!length)return
 const start=path.getPointAtLength(0),end=path.getPointAtLength(length)
 const dx=end.x-start.x,dy=end.y-start.y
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
 const motion=document.createElementNS(lightNS,'animateTransform')
 for(const [key,value] of Object.entries({attributeName:'gradientTransform',type:'translate',from:'0 0',to:dx+' '+dy,dur:period+'s',begin:'indefinite',repeatCount:'indefinite'}))motion.setAttribute(key,value)
 ramp.append(motion)
 path.parentNode.append(ramp)
 path.style.stroke='url(#'+id+')'
 motion.beginElementAt(-delay)
 return {ramp,motion,dx,dy}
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
 for(let j=Math.max(1,Math.ceil(head-tail));j<=Math.min(n,tip+1);j++){
  const opacity=(1-Math.max(0,head-j)/tail)**2
  ctx.strokeStyle='rgba('+rgb+','+opacity+')'
  ctx.beginPath()
  ctx.moveTo(points[j-1].x,points[j-1].y)
  if(j>tip)ctx.lineTo(x,y)
  else ctx.lineTo(points[j].x,points[j].y)
  ctx.stroke()
 }
 if(t>=1.11)return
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

// The same measured paths drive static wiring, moving light and the hand-off.
function circuit(board, routes){
 const svg=board.querySelector('svg.qWires'),canvas=board.querySelector('canvas'),ctx=canvas.getContext('2d')
 let raf,paths=[],generation=0,activePath
 function stop(){
  generation++
  activePath?.classList.remove('transmitting')
  cancelAnimationFrame(raf)
  ctx.clearRect(0,0,board.clientWidth+1,board.clientHeight+1)
 }
 function resize(){
  stop()
  const root=board.getBoundingClientRect(),dpr=Math.min(2,devicePixelRatio)
  canvas.width=root.width*dpr
  canvas.height=root.height*dpr
  ctx.scale(dpr,dpr)
  svg.replaceChildren()
  function point(el,port){
   const r=el.getBoundingClientRect()
   return [r.left-root.left+r.width*({l:0,r:1}[port]??.5),r.top-root.top+r.height*({t:0,b:1}[port]??.5)]
  }
  paths=routes.map(([a,b,from,to,kind])=>{
   const [x,y]=point(a,from),[u,v]=point(b,to)
   const p=document.createElementNS('http://www.w3.org/2000/svg','path')
   const k=(x+u)/2,m=(y+v)/2
   const bend=from==='r'?1:-1
   const bow=Math.min(root.width*.115,Math.abs(y-v)*.69+32)
   const controls=from===to?[x+bend*bow,y,u+bend*bow,v]:
     from==='r'||from==='l'?[k,y,k,v]:[x,m,u,m]
   p.setAttribute('d','M'+x+' '+y+' C'+controls.join(' ')+' '+u+' '+v)
   if(kind)p.setAttribute('class',kind)
   svg.append(p)
   const len=p.getTotalLength()
   return Array.from({length:101},(_,n)=>p.getPointAtLength(len*n/100))
  })
 }
 function send(i,arrival,ms=950){
  stop()
  const panel=board.closest('.scene,section')
  if(!paths[i]||panel.hasAttribute('data-manual')||reduced.matches){arrival();return}
  activePath=svg.children[i]
  activePath.classList.add('transmitting')
  const started=performance.now(),points=paths[i],tone=routes[i][4]==='repair'?'warning':'main'
  let arrived=false
  const current=generation
  function draw(now){
   const t=Math.max(0,(now-started)/ms)
   ctx.clearRect(0,0,board.clientWidth+1,board.clientHeight+1)
   if(document.hidden||reduced.matches||panel.hasAttribute('data-manual')||!panel.classList.contains('inShot')||document.querySelector('dialog[open]'))return stop()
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
 new ResizeObserver(resize).observe(board)
 return {stop,send}
}
