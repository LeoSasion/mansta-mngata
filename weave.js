// Two interlaced ribbons. Each strand is sampled at its own depth, so the
// weave opens, twists, and closes as the highlights travel along the fabric.
function lightWeave(home,rail,reduced,$){
 const TAU=2*Math.PI
 const {sin,cos}=Math
 function weave(panel){
  const cover=panel===home
  const canvas=document.createElement('canvas'),ctx=canvas.getContext('2d')
  if(!ctx)return
  canvas.setAttribute('aria-hidden','true')
  canvas.className='threadLight'
  panel.append(canvas)
  let w,h,span,base,raf=0,last=0,elapsed=0,pixelRatio,fullHeight
  // All strands in a band share the local twist. Reuse each sample across
  // the threads, the translucent fabric, the light trails and the motes.
  const centers=new Float64Array(161),radii=new Float64Array(161)
  const across=new Float64Array(161),depth=new Float64Array(161)
  const pos=(i,k)=>centers[i]+k*(across[i]+k*depth[i])
  const seeds=Float64Array.from({length:72},(_,j)=>sin(j*537.12))
  function draw(now){
   raf=requestAnimationFrame(draw)
   if(now-last<22)return
   elapsed+=last?Math.min(86,now-last):0
   last=now
   render()
  }
  function render(){
   const t=elapsed*.001
   const narrow=w<740
   ctx.clearRect(0,0,w,h)
   const weight=cover ? .62 : 1
   const samples=narrow?96:160
   const scale=Math.max(.72,Math.min(w/1300,1.45))
   function flare(x,y,r,color,glint){
    const g=ctx.createRadialGradient(x,y,0,x,y,r)
    g.addColorStop(0,'#fff')
    g.addColorStop(.095,'rgba('+color+',1)')
    g.addColorStop(.28,'rgba('+color+',.52)')
    g.addColorStop(1,'rgba('+color+',0)')
    ctx.fillStyle=g
    ctx.fillRect(x-r,y-r,r*2,r*2)
    if(glint){
     ctx.fillStyle='#fff'
     ctx.beginPath()
     const len=r*1.5
     ctx.moveTo(x-len,y);ctx.lineTo(x-2,y-1);ctx.lineTo(x,y-r*.42)
     ctx.lineTo(x+1,y-1);ctx.lineTo(x+len,y);ctx.lineTo(x+2,y+1)
     ctx.lineTo(x,y+r*.42);ctx.lineTo(x-1,y+1);ctx.closePath();ctx.fill()
    }
   }
   for(let band=0;band<2;band++){
    const rgb=band?'243,255,48':'147,232,255'
    const phase=t*(band?1.63:-1.34)+band*3.2
    for(let i=0;i<=samples;i++){
     const u=i/samples
     const edge=Math.abs(2*u-1)
     const y=.104*sin(6.15*u+phase)+.047*cos(11.8*u-1.21*t+2*band)
     const env=.26+.89*edge
     const wave=env*y+.038*cos(4.3*u+phase*.8)+.028*(1-edge)
     // Ease the crests near the controls without flattening the twist.
     centers[i]=base+span*(cover ? .108*Math.tanh(wave/.17) : wave)
     radii[i]=span*env*(band?.067:.092)*(cover ? .42 : 1)
     const twist=10*u+phase*1.16+band*2
     across[i]=radii[i]*sin(twist)
     depth[i]=.27*radii[i]*cos(twist)
    }
    // A broad translucent vellum between the fibres keeps their motion visible
    // on both the pale outfits and the dark factory floor.
    const strip=ctx.createLinearGradient(0,0,w,0)
    for(let i=0;i<=16;i++){
     const a=.035+.13*Math.pow(.5+.5*sin(16*i/16-t*3+band),2)
     strip.addColorStop(i/16,'rgba('+rgb+','+a+')')
    }
    ctx.fillStyle=strip
    ctx.beginPath()
    for(let i=0;i<=samples;i++)ctx.lineTo(i*w/samples,pos(i,-1))
    for(let i=samples;i>=0;i--)ctx.lineTo(i*w/samples,pos(i,1))
    ctx.fill()
    const n=cover?(band?10:12):(band?18:21)
    ctx.strokeStyle='rgb('+rgb+')'
    for(let j=0;j<=n;j++){
     const k=j*2/n-1
     const trim=!j||j===n
     ctx.globalAlpha=trim?.92:j%3?.24:.46
     ctx.lineWidth=scale*weight*(trim?1.75:.78)
     ctx.beginPath()
     for(let i=0;i<=samples;i++)ctx.lineTo(i*w/samples,pos(i,k))
     ctx.stroke()
    }
    ctx.globalAlpha=1
    ctx.save()
    ctx.globalCompositeOperation='lighter'
    for(let j=0;j<3;j++){
     const k=j-1,dir=band?1:-1
     const p=((t/(band?2.75:3.8)+j/3+band*.09)%1)
     const head=dir>0?p:1-p
     const x=head*w
     const index=Math.min(samples-1,Math.floor(head*samples))
     const v=pos(index,k),y=v+(pos(index+1,k)-v)*(head*samples-index)
     const trail=ctx.createLinearGradient(x-w*.165*dir,0,x,0)
     trail.addColorStop(0,'rgba('+rgb+',0)')
     trail.addColorStop(.86,'rgba('+rgb+',.85)')
     trail.addColorStop(1,'white')
     ctx.beginPath();ctx.moveTo(x,y)
     for(let i=0;i<samples*.17;i++){
      const at=(dir===1?index:index+1)-i*dir
      if(at>=0&&at<=samples)ctx.lineTo(at*w/samples,pos(at,k))
     }
     ctx.strokeStyle=trail;ctx.lineWidth=scale*weight*2.35;ctx.stroke()
     flare(x,y,scale*weight*(j===1?27:16),rgb,j===1)
    }
    ctx.fillStyle='rgb('+rgb+')'
    for(let j=0;j<(narrow?36:72);j++){
     const u=(.61803*j+t*(.11+(j%9)*.009))%1
     const at=Math.floor(u*samples),k=seeds[j]
     const y=pos(at,k)+radii[at]*sin(j*3.74+t*.7)*1.6
     const radius=scale*weight*(.85+.68*cos(t*3.4+j))
     ctx.globalAlpha=.54+.42*sin(j+t*3)
     ctx.beginPath();ctx.arc(u*w,y,radius,0,TAU);ctx.fill()
    }
    ctx.restore()
   }
  }
  function sync(){
   const visible=panel.classList.contains('inShot')&&!document.hidden&&!reduced.matches
   const frozen=panel.hasAttribute('data-manual')
   if(!visible||frozen){
    cancelAnimationFrame(raf);raf=last=0
    if(!visible){
     if(canvas.width)canvas.width=canvas.height=w=0
     return
    }
   }
   const scale=Math.min(devicePixelRatio,1.4)
   const width=panel.clientWidth,height=panel.clientHeight
   if(!width||!height)return
   if(w!==width||fullHeight!==height||pixelRatio!==scale){
    w=width;fullHeight=height;pixelRatio=scale
    span=Math.min(fullHeight,w*1.04)
    base=cover?rail.parentElement.offsetTop-.14*span-8:fullHeight*.465
    // Cover wave ±.108, twisted fibres and loose motes <.128 span.
    // Keep the glints and a small antialiasing margin inside the backing store.
    const radius=span*.24+28
    const top=cover?Math.max(0,Math.floor(base-radius)):0
    h=(cover?Math.min(fullHeight,Math.ceil(base+radius)):fullHeight)-top
    base-=top
    canvas.style.top=top+'px';canvas.style.height=h+'px'
    canvas.width=Math.ceil(w*scale);canvas.height=Math.ceil(h*scale)
    ctx.setTransform(scale,0,0,scale,0,0)
    if(frozen)render()
   }
   if(!frozen&&!raf)raf=requestAnimationFrame(draw)
  }
  new ResizeObserver(sync).observe(panel)
  new MutationObserver(sync).observe(panel,{attributes:true,attributeFilter:['class','data-manual']})
  document.addEventListener('visibilitychange',sync)
  reduced.addEventListener('change',sync)
 }
 weave(home)
 const twin=$('#cord').cloneNode(true)
 twin.removeAttribute('id')
 twin.setAttribute('transform','translate(240 60) rotate(180)')
 $('.frogKnot').append(twin)
 weave($('#contact'))
}
