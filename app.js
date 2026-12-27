const $=s=>document.querySelector(s)
const flow=[
 ['设计','下一款，<br>该保留什么？','从销量和退货反馈里找出改款依据。','进入商品企划',()=>jump('planning')],
 ['打版','样衣变了，<br>谁还在用旧版？','按款号关联样衣、规格表和商品页面。','核对样衣',()=>sopView(2)],
 ['排产','插一笔急单，<br>哪批货会晚？','结合订单交期和可用产能，标记冲突。','模拟插单',()=>jump('schedule')],
 ['上架','一个系列，<br>如何同步上新？','核对款式与规格，批量生成商品图。','制作商品图',()=>goDemo(6)],
 ['售后','同一个问题，<br>为什么反复出现？','从顾客反馈追溯批次，把结果带回商品企划。','追溯生产批次',()=>jump('trace')]
]
const home=$('#home'),rail=$('#rail'),dialog=$('dialog:not(#searchCase)'),content=$('#content')
const imgs=['factory.png',1,2,'studio.png',3]
const frames=imgs.map((src,i)=>{
 const el=document.createElement('div')
 el.className='frame'
 paint(el,src)
 home.prepend(el)
 const btn=document.createElement('button')
 btn.innerHTML='<small>0'+(i+1)+'</small>'+flow[i][0]
 btn.onclick=()=>{setPaused(true);show(i===current?-1:i)}
 rail.append(btn)
 return el
})
$('footer').style.backgroundImage='linear-gradient(#07101b77,#07101bf7),url('+imgs[0]+')'
let current=-1,timer,heroDue=0
function stop(){
 clearTimeout(timer);timer=null;heroDue=0
 rail.classList.remove('rolling')
}
function show(i){
 stop()
 current=i
 const idx=Math.max(i,0)
 frames.forEach((f,n)=>{
  f.classList.toggle('visible',n===idx)
  rail.children[n].classList.toggle('on',n===i)
  rail.children[n].setAttribute('aria-pressed',String(n===i))
 })
 // Ease the existing weave through the photo dissolve without restarting its motion.
 const ribbon=home.querySelector('.threadLight')
 if(ribbon&&!paused&&!reduced.matches&&home.classList.contains('inShot')){
  ribbon.animate([{opacity:0,offset:.2,easing:'ease-in-out'}],{duration:1400})
 }
 home.classList.toggle('chapter',i>=0)
 $('#intro').hidden=i>=0
 $('#story').hidden=i<0
 schedule()
 if(i<0)return
 $('#number').textContent='0'+(i+1)+' / 05　'+flow[i][0]
 $('#title').innerHTML=flow[i][1]
 $('#storyDetail').textContent=flow[i][2]
 $('#more').textContent=flow[i][3]+' ↗'
 // Only stagger the incoming text. Clicking the rail stays immediate.
 if(!reduced.matches&&!paused)Array.from($('#story').children).forEach((el,j)=>{
  el.animate([{opacity:0,translate:'0 14px'},{opacity:1,translate:'0 0'}],
    {delay:75*j,duration:650,easing:'cubic-bezier(.16,.72,.25,1)',fill:'backwards'})
 })
}
// Every fresh visit starts with the full presentation. A visitor who prefers
// less motion can choose the gentler variant without stopping playback.
const systemMotion=matchMedia('(prefers-reduced-motion: reduce)')
const reduced=Object.assign(new EventTarget(),{matches:false})
const modeSwitch=$('#motionMode')
function setMotionMode(calm){
 reduced.matches=calm
 document.documentElement.toggleAttribute('data-calm',calm)
 modeSwitch.hidden=!systemMotion.matches&&!calm
 modeSwitch.setAttribute('aria-pressed',String(!calm))
 modeSwitch.textContent=calm?'开启动效':'轻动效'
 modeSwitch.title=calm?'切换到完整动效':'切换到轻动效'
 reduced.dispatchEvent(new Event('change'))
}
modeSwitch.onclick=()=>setMotionMode(!reduced.matches)
systemMotion.addEventListener('change',()=>{
 modeSwitch.hidden=!systemMotion.matches&&!reduced.matches
})
setMotionMode(false)
const pause=$('#pause')
let paused=false
function setPaused(value){
 paused=value
 pause.title=paused?'播放轮播':'暂停轮播'
 pause.setAttribute('aria-label',pause.title)
 pause.classList.toggle('paused',paused)
 pause.querySelector('.playText').textContent=paused?'继续':'自动演示'
 home.toggleAttribute('data-manual',paused)
 schedule()
}
pause.onclick=()=>setPaused(!paused)
function schedule(){
 stop()
 if(paused||home.hasAttribute('data-manual')||document.hidden||document.querySelector('dialog[open]')||home.getBoundingClientRect().bottom<innerHeight*.24)return
 const ms=reduced.matches?5100:current<0?4400:4650
 heroDue=performance.now()+ms
 rail.parentElement.style.setProperty('--delay',ms+'ms')
 void rail.offsetWidth
 rail.classList.add('rolling')
 timer=setTimeout(()=>show(current===4?-1:current+1),ms)
}

reduced.addEventListener('change',schedule)
setPaused(paused)
dialog.addEventListener('close',schedule)
show(-1)
function popup(html){
 stop()
 content.innerHTML=html
 if(!dialog.open)dialog.showModal()
}
$('#more').onclick=()=>flow[current]?.[4]()
$('#close').onclick=()=>dialog.close()
dialog.onclick=e=>{if(e.target===dialog)dialog.close()}
// Preserve an unfinished brief only until this page is reloaded.
const briefDraft={}
function brief(){
 const brand='曼斯塔 x MNGATA'
 const stages=[
  ['商品企划','首单尺码分配依靠人工合表，缺少每个规格的动销依据。','分码售罄率、缺货天数'],
  ['研发打版','版房调整过领高，运营还在使用上个版本的规格表。','样衣版本差异、打样返工次数'],
  ['采购与排产','插入急单后，需要手动重排原有订单，交期难以确认。','按期交付率、外协成本'],
  ['渠道上新','每周上新 30 款，规格表需要重复录入，成分和图片容易错配。','首稿通过率、每款合格成本'],
  ['品质与售后','退换记录缺少生产批次，需要人工追查相同尺码的集中反馈。','问题定位用时、复检合格率'],
  ['库存与补货','追单前反复对照店铺销量、交期与仓库可售库存。','分码缺货率、库存周转天数'],
  ['成本与利润','优惠叠加后难以及时复核每款的实际贡献。','单款贡献、低于底价的规格数'],
  ['组织协同','同一笔交接要重复登记，异常处理缺少明确的接手人。','平均交接耗时、待办逾期率']
 ]
 const goals=['降低差错率','缩短交付时间','降低单款成本','提高正价售罄率','改善贡献利润','减少库存资金占用','提升准时交付率']
 const options=names=>names.map(v=>'<option>'+v+'</option>').join('')
 popup(`<div class="exerciseDesk briefLab">
  <div class="labHeading"><div><span>${brand}　/　咨询需求</span><h2>把一个具体问题带来。</h2></div></div>
  <div class="briefGrid">
   <div class="briefForm">
    <label>业务环节<select id="stage"><option value="">请选择业务环节</option>${options(stages.map(row=>row[0]))}</select></label>
    <label>优先目标<select id="goal">${options(goals)}</select></label>
    <label>想改善的工作<textarea id="need" maxlength="500" rows="5"></textarea></label>
   </div>
   <div class="briefPage"><span>咨询简报　/　预览</span><h3></h3><p></p><span>建议先核对</span><strong></strong></div>
  </div>
  <div class="pilotFoot"><span id="feedback" role="status"></span><div><button class="pilotSave" id="save">下载 TXT ↓</button><button class="cta" id="copy">复制简报</button></div></div>
 </div>`)
 dialog.scrollTop=0
 const feedback=$('#feedback')
 const row=()=>stages[$('#stage').selectedIndex-1]
 const privacy='仅在本页保留，刷新后清空。不会自动发送。'
 const update=()=>{
  const selected=row()
  $('#need').placeholder='例如，'+(selected||stages[3])[1]
  $('.briefPage h3').textContent=($('#stage').value||'待选环节')+' · '+$('#goal').value
  $('.briefPage p').textContent=$('#need').value.trim()||'在「想改善的工作」里写下当前做法、工作量和遇到的困难。'
  $('.briefPage strong').textContent=selected?selected[2]:'样本范围、耗时和返工原因'
  feedback.textContent=privacy
 }
 for(const field of ['stage','need','goal']){
  const el=$('#'+field)
  if(field in briefDraft)el.value=briefDraft[field]
  el.oninput=()=>{briefDraft[field]=el.value;update()}
 }
 update()
 const report=()=>[brand+'｜试点咨询需求','业务环节　'+($('#stage').value||'待沟通'),'工作现状　'+($('#need').value.trim()||'待沟通'),'优先目标　'+$('#goal').value,'建议先核对　'+$('.briefPage strong').textContent,'希望共同确定样本范围、当前基线与验收标准。'].join('\n')
 $('#copy').onclick=async()=>{
  try{await navigator.clipboard.writeText(report());feedback.textContent='简报已复制，尚未发送。'}
  catch{feedback.textContent='当前浏览器无法复制，请下载 TXT。'}
 }
 $('#save').onclick=()=>{
  Studio.download(brand+'-咨询需求.txt',report())
  feedback.textContent='已生成本地简报，尚未发送。'
 }
}
$('#brief').onclick=brief
document.addEventListener('keydown',e=>{
 if($('dialog[open]')||scrollY>=100||e.target.matches('input,select,textarea')||e.altKey||e.ctrlKey||e.metaKey)return
 if(e.key==='Escape')show(-1)
 if(['ArrowRight','ArrowLeft'].includes(e.key)){
  setPaused(true)
  show(Math.max(-1,Math.min(4,current+(e.key==='ArrowRight'?1:-1))))
 }
})

function paint(el,src){
 if(typeof src==='string'){el.style.backgroundImage='url('+src+')';return}
 el.classList.add('panel')
 const shot=document.createElement('div')
 shot.style.backgroundPosition='center '+(src-1)*50+'%'
 el.append(shot)
}

// Two interlaced ribbons. Each strand is sampled at its own depth, so the
// weave opens, twists, and closes as the highlights travel along the fabric.
;(()=>{
 const TAU=2*Math.PI
 const {sin,cos}=Math
 function weave(panel){
  const cover=panel===home
  const canvas=document.createElement('canvas'),ctx=canvas.getContext('2d')
  canvas.setAttribute('aria-hidden','true')
  canvas.className='threadLight'
  panel.append(canvas)
  let w,h,span,base,raf=0,last=0,elapsed=0
  function draw(now){
   raf=requestAnimationFrame(draw)
   if(now-last<22)return
   elapsed+=last?Math.min(86,now-last):0
   last=now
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
    const centers=[],radii=[],twists=[]
    for(let i=0;i<=samples;i++){
     const u=i/samples
     const edge=Math.abs(2*u-1)
     const y=.104*sin(6.15*u+phase)+.047*cos(11.8*u-1.21*t+2*band)
     const env=.26+.89*edge
     const wave=env*y+.038*cos(4.3*u+phase*.8)+.028*(1-edge)
     // Ease the crests near the controls without flattening the twist.
     centers.push(base+span*(cover ? .108*Math.tanh(wave/.17) : wave))
     radii.push(span*env*(band?.067:.092)*(cover ? .42 : 1))
     twists.push(10*u+phase*1.16+band*2)
    }
    function pos(i,k){
     return centers[i]+radii[i]*(k*sin(twists[i])+.27*k*k*cos(twists[i]))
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
    for(let j=0;j<=n;j++){
     const k=j*2/n-1
     const trim=!j||j===n
     ctx.strokeStyle='rgba('+rgb+','+(trim?.92:j%3?.24:.46)+')'
     ctx.lineWidth=scale*weight*(trim?1.75:.78)
     ctx.beginPath()
     for(let i=0;i<=samples;i++)ctx.lineTo(i*w/samples,pos(i,k))
     ctx.stroke()
    }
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
    for(let j=0;j<(narrow?36:72);j++){
     const u=(.61803*j+t*(.11+(j%9)*.009))%1
     const at=Math.floor(u*samples),k=sin(j*537.12)
     const y=pos(at,k)+radii[at]*sin(j*3.74+t*.7)*1.6
     const radius=scale*weight*(.85+.68*cos(t*3.4+j))
     ctx.fillStyle='rgba('+rgb+','+(.54+.42*sin(j+t*3))+')'
     ctx.beginPath();ctx.arc(u*w,y,radius,0,TAU);ctx.fill()
    }
    ctx.restore()
   }
  }
  function sync(){
   const active=panel.classList.contains('inShot')&&!panel.hasAttribute('data-manual')&&
    !document.hidden&&!reduced.matches
   if(!active){cancelAnimationFrame(raf);raf=last=0;return}
   const scale=Math.min(devicePixelRatio,1.4)
   if(w!==panel.clientWidth||h!==panel.clientHeight){
    w=panel.clientWidth;h=panel.clientHeight
    span=Math.min(h,w*1.04)
    base=cover?rail.parentElement.offsetTop-.14*span-8:h*.465
    canvas.width=w*scale;canvas.height=h*scale
    ctx.setTransform(scale,0,0,scale,0,0)
   }
   if(!raf)raf=requestAnimationFrame(draw)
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
})()
