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

;
// Public viewing only. No session, ledger, or client-side copy of the employee application.
const Film = (() => {
  'use strict'
  const $ = (selector, parent = document) => parent.querySelector(selector)
  const all = (selector, parent = document) => Array.from(parent.querySelectorAll(selector))
  const reduced = matchMedia('(prefers-reduced-motion: reduce)')
  const home = $('#home'), rail = $('#rail'), mast = $('.mast'), menu = $('.menu')
  const sections = all('main > section,footer')
  const nav = all('#mainNav a,.discuss')
  const cycles = new Map()
  const icon = name => `<svg aria-hidden="true"><use href="#${name}"/></svg>`
  const select = (buttons, index) => buttons.forEach((button, i) =>
    button.setAttribute('aria-pressed', String(i === index)))
  const front = () => !document.hidden && !$('dialog[open]') && menu.getAttribute('aria-expanded') !== 'true'

  // Each scene keeps its own reading time. Background tabs, open dialogs and
  // offscreen chapters hold no timers. A human choice stays put on return.
  function sequence(panel, steps, delay, render, play = null) {
    cycles.get(panel)?.cancel()
    let chosen = 0, timer = 0, held = false, running = false, stopLight
    const count = () => typeof steps === 'function' ? steps() : steps
    function cancel() {
      clearTimeout(timer)
      if (stopLight) stopLight()
      stopLight = null
      running = false
    }
    function refresh(restart = false) {
      const on = panel.classList.contains('inShot') && front() && !held && !reduced.matches
      if (on === running && !restart) return
      cancel()
      panel.toggleAttribute('data-manual', held || !front())
      panel.classList.toggle('rolling', on)
      if (!on) return
      running = true
      const duration = typeof delay === 'function' ? delay(chosen) : delay
      stopLight = play?.(chosen, duration)
      timer = setTimeout(() => show((chosen + 1) % count(), false), duration)
    }
    function show(index, manual = true) {
      if (!Number.isInteger(index) || index < 0 || index >= count()) return
      chosen = index
      held = manual
      render(chosen, manual)
      refresh(true)
    }
    function choose(index) {
      show(index, !(held && index === chosen))
    }
    const watch = {show, choose, refresh, cancel, current: () => chosen, manual: () => held}
    cycles.set(panel, watch)
    show(0, false)
    return watch
  }
  function sync() {
    document.documentElement.classList.toggle('still', !front())
    for (const cycle of cycles.values()) cycle.refresh()
    if (!front()) $('#contact').setAttribute('data-manual', '')
    else $('#contact').removeAttribute('data-manual')
  }
  function accent(node) {
    if (!reduced.matches && node.isConnected && node.getBoundingClientRect().top < innerHeight)
      node.animate([{opacity:.54, transform:'translateY(4px)'}, {opacity:1, transform:'translateY(0)'}],
                   {duration:480,easing:'cubic-bezier(.22,.72,.2,1)'})
  }
  // The lead travels on the actual baseline and hands off at its destination.
  function travel(panel, index, duration) {
    const buttons = all('button',panel)
    if (index >= buttons.length - 1) return
    const center = i => i === 0 ? 6 : i === buttons.length-1 ? panel.clientWidth-6 :
      buttons[i].offsetLeft+buttons[i].offsetWidth/2
    const from = center(index), width = center(index + 1) - from
    if (width <= 0) return
    const beam = $('i',panel)
    beam.style.left = from + 'px'
    beam.style.width = width + 'px'
    const time = Math.min(1500,duration*.38)
    const light = beam.animate([
      {backgroundPosition:'100% 0',opacity:0},
      {backgroundPosition:'86% 0',opacity:1,offset:.14},
      {backgroundPosition:'0% 0',opacity:1}
    ],{duration:time,delay:duration-time,easing:'cubic-bezier(.24,.42,.46,1)',fill:'both'})
    return () => light.cancel()
  }
  function pathway(panel, labels, render, duration = 4200) {
    panel.replaceChildren()
    const mark = document.createElement('i')
    panel.append(mark)
    const buttons = labels.map((label, index) => {
      const button = document.createElement('button')
      button.type = 'button'
      button.textContent = label
      button.addEventListener('click', () => track.choose(index))
      panel.append(button)
      return button
    })
    const track = sequence(panel, labels.length, duration, (i, manual) => {
      select(buttons,i)
      render(i,manual)
    }, (i,d) => travel(panel,i,d))
    return track
  }
  function observe(node) { sights.observe(node) }
  const sights = new IntersectionObserver(entries => {
    for (const entry of entries) {
      const panel = entry.target
      panel.classList.toggle('inShot',entry.isIntersecting)
      cycles.get(panel)?.refresh()
    }
  }, {rootMargin:'-9% 0px -12% 0px'})
  // One foreground image for the first paint. The other images are requested
  // when they can be seen, not because a hidden chapter mentions a URL.
  const near = new IntersectionObserver(entries => {
    for (const {target,isIntersecting} of entries) {
      if (!isIntersecting) continue
      target.classList.add('loaded')
      all('.panorama',target).forEach(p => p.classList.add('loaded'))
      near.unobserve(target)
    }
  },{rootMargin:'0px 0px -6px 0px'})
  sections.forEach(section => {
    observe(section)
    if (section !== home) near.observe(section)
  })

  const frames = all('.frame'), covers = all('.cover'), tabs = all('#rail button')
  const reel = sequence(home,tabs.length,i => i === 0 ? 10500 : 8200,(i,manual) => {
    frames[i].classList.add('loaded')
    frames.forEach((el,n) => {
      el.classList.toggle('on',n===i)
      covers[n].classList.toggle('on',n===i)
      covers[n].inert = n!==i
      covers[n].setAttribute('aria-hidden',String(n!==i))
    })
    select(tabs,i)
    tabs.forEach((tab,n) => tab.title = n===i && manual ? '再次选择，恢复轮播' : tab.textContent.slice(2))
  }, (i,duration) => {
    rail.style.setProperty('--rail-duration',duration+'ms')
    rail.classList.add('rolling')
    // Start loading the next shot shortly before the dissolve.
    const next = frames[(i+1)%frames.length]
    const wait = setTimeout(() => next.classList.add('loaded'), duration-2450)
    return () => { clearTimeout(wait); rail.classList.remove('rolling') }
  })
  tabs.forEach((tab,i) => tab.addEventListener('click', () => reel.choose(i)))
  lightWeave(home,rail,reduced,$)

  const seams = all('.seams button'), versions = all('#versions button')
  const handoff = [
    ['客服汇总','设计改版','样衣实测','渠道核对','售后回查'],
    ['客服按原订单核对尺码，合并同单同因的评价和退换记录。','版房把新样 M 码胸围由 108 调至 112 厘米，原工艺单留档。','品质按新版规格重新测量、试穿。退修后要重新实测。','新样封样后，运营和客服一起复核详情页与选码说明。','售后按购买时的版本回查。新客看到新尺码，旧单仍能找到原表。'],
    ['核对 16 笔签收单。4 笔胸围反馈分布在两个批次。','版房复核原规格 108 厘米，先区分版型问题与单批偏差。','车间清点旧版在制品，保留工票和原尺码标识。','旧版仍按原规格展示，逐一核对页面、问答和货签。','客服从订单找到当时的样衣版次，按顾客实际收到的尺码沟通。']
  ]
  const details = ['立领高度与领口松量，按对应版次复量。','盘扣位置与间距，对照工艺单逐个检查。','下摆云纹的走向与密度，对照封样确认。']
  let version = 1
  function setSeam(i) {
    select(seams,i)
    $('.swatch').className = 'swatch crop'+i
    $('#seamText').textContent = details[i]
    accent($('#seamText'))
  }
  const pattern = pathway($('#patternFlow'),handoff[0],i => {
    const note = $('#patternNote')
    note.textContent = handoff[version ? 1 : 2][i]
    setSeam([0,1,2,1,0][i])
    accent(note)
  }, 4850)
  observe($('#patternFlow'))
  seams.forEach((button,i) => {
    button.append(document.createElement('i'))
    button.addEventListener('click',() => {
      pattern.show(i)
    })
  })
  versions.forEach((button,i) => button.addEventListener('click',() => {
    version = i
    select(versions,i)
    $('#measureValue').textContent = i ? '112' : '108'
    $('#versionResult').textContent = i ? '新样需重新实测、试穿与封样。旧版在制品仍用原标识。' : '旧版货仍用原规格。店铺和客服按顾客购买时的尺码表核对。'
    pattern.show(i ? 1 : 2)
    accent($('.measure'))
  }))

  function toggleMenu(open) {
    menu.setAttribute('aria-expanded', String(open))
    menu.setAttribute('aria-label',open ? '关闭导航' : '打开导航')
    // The menu shadow is visual only. Dismissing it must not trigger a
    // chapter link, slide switch or calculator underneath the finger.
    $('main').inert = $('#contact').inert = open
    sync()
    track()
  }
  menu.addEventListener('click', event => {
    const opening=menu.getAttribute('aria-expanded')!=='true'
    toggleMenu(opening)
    if (opening && !event.detail) $('#mainNav a').focus({preventScroll:true})
  })
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && menu.getAttribute('aria-expanded') === 'true') {
      toggleMenu(false)
      menu.focus()
    }
  })
  document.addEventListener('click', event => {
    if (menu.getAttribute('aria-expanded') === 'true' && !menu.contains(event.target)) toggleMenu(false)
    if (event.target.closest('a[href="#home"]')) reel.show(0,false)
  })
  document.addEventListener('focusin',event => {
    if (menu.getAttribute('aria-expanded') === 'true' && !mast.contains(event.target)) toggleMenu(false)
  })
  const compact = matchMedia('(max-width: 1000px)')
  compact.addEventListener('change',() => toggleMenu(false))
  let tracking = false
  function align() {
    tracking = false
    const line = innerHeight*.48
    let active = sections.findLast(s => s.getBoundingClientRect().top < line)
    mast.classList.toggle('solid',scrollY > 36 || menu.getAttribute('aria-expanded') === 'true')
    for (const link of nav) {
      if (link.hash.slice(1)===active?.id) link.setAttribute('aria-current','location')
      else link.removeAttribute('aria-current')
    }
  }
  function track() {
    if (!tracking) { tracking=true; requestAnimationFrame(align) }
  }
  addEventListener('scroll',track,{passive:true})
  addEventListener('resize',track)
  addEventListener('pageshow',() => { track(); sync() })
  document.addEventListener('visibilitychange',sync)
  reduced.addEventListener('change',sync)
  align()

  function reveal(dialog) {
    toggleMenu(false)
    if (!dialog.open) dialog.showModal()
    dialog.scrollTop = 0
    sync()
  }
  for (const dlg of all('dialog')) {
    $('.close',dlg).addEventListener('click',() => dlg.close())
    dlg.addEventListener('close',sync)
    dlg.addEventListener('click',e => {
      if (e.target.closest('a[href]')) dlg.close()
      if (e.target !== dlg) return
      const r = dlg.getBoundingClientRect()
      if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) dlg.close()
    })
  }
  const employee = $('[data-employee]')
  if (employee.getAttribute('href') === '#staff') {
    if (location.protocol === 'file:' || ['localhost','127.0.0.1','[::1]'].includes(location.hostname)) {
      $('#localLogin').href = 'http://127.0.0.1:8818/'
      $('#localLogin').hidden = $('#localHint').hidden = false
    }
    employee.addEventListener('click',e => {
      e.preventDefault()
      reveal($('#staff'))
    })
  }
  return {$,all,select,sequence,observe,pathway,accent,reduced,reveal,icon,track}
})()
