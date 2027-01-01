(()=>{
 const U=OfficeUI,O=OfficeBook,D=OfficeData,P=OfficeProduct,B=SeasonBook,A=OfficeArt
 const {one,all,money,e,fmt,asInt,btn,go,tag,ico,hint,actions,values,title,heading,empty,code,product,tabs,page,command,step,pane}=U

 // Playback consumes the journal in order. Seeking and playing use the same
 // projection. A fork takes just the prefix, including the other departments.
 const acts=[
  ['款式开发','shirt','create edit sample measure remake unseal seal replan'],
  ['采购齐套','layers','assign takeJob giveJob finishJob reviewJob retireJob issuePO promisePO decidePO advisePO withdrawPO answerPO settlePO proposeBudget reviewBudget request reject approve arrival'],
  ['生产质检','factory','plan first adjust report repair splitLot openTie finishTie inspectTie quarantine investigate labTest correct clearLot'],
  ['成衣入库','pack','receive send arrive recover lost verifyBin'],
  ['渠道上新','photo','study copy proof promote vetPromo endPromo broadcast cut checkCut placeCut publish list returnPrice'],
  ['订单履约','truck','lock custBuy pick unpick bookWay cancelWay scanWay ship sign delay locate void amend custSign'],
  ['顾客服务','support','ask decline cancelAsk claim exchange take reship custSwap swapHold swapFind swapSign withdraw refund timeout bounce confirm salvage scrap inform message inquiry followup response refer evidence finishTalk convert rate reply replyCheck improve watchVoice adopt validateFix'],
  ['收付结账','money','bill pay release rejectCash unknown post fail count recount writeoff close carry']
 ]
 const lookup=Object.fromEntries(acts.flatMap(([,,ops],i)=>ops.split(' ').map(k=>[k,i])))
 const group=(r,c,evt,last)=>{
  if(['push','poll','redo'].includes(r.op)){
   const type=c?.mail[evt.d.id-1]?.type
   return type==='上架'||type==='展播'?4:type==='发货'||type==='撤单'?5:6
  }
  return lookup[r.op]??last
 }
 function stages(s){
  let g=0,id=0
  return s.rows.map((r,i)=>{
   const evt=s.events[i]
   id=r.id||id
   g=group(r,s.cards[id-1],evt,g)
   return {r,g,id}
  })
 }
 function stateAt(source){
  const frame=D.timeline(source)
  return index=>{
   const a=frame(index+1),c=a.product
   return {d:c?.d,rev:c?.rev,key:c?code(c):'全公司',day:a.day,values:[a.free,a.locked,a.sold,a.net,a.cash,a.contribution]}
  }
 }
 const KPIs=['可售','锁定','已结件数','已结净销','净现金','已结贡献']
 const clip=(title,text)=>`<span><small>${title}</small><b>${text}</b></span>`
 let story=null
 function render(){
  const here=U.path[1]==='here'
  const demo=U.rehearsal(U.path[1]),offset=demo?.offset||0
  const source=demo?.source||(here?U.state:OfficeCases.make('journey'))
  const ticks=stages(source).slice(offset),max=ticks.length
  const controls=demo?actions(go('trails:'+demo.key,'回路线'),btn('trailFork:'+demo.key,'自己从头做 ↗','flat')):
   actions(tabs([['example','一款全程'],['here','当前账套']],here?'here':'example','go:story'),go('trails','专项示范 ↗','flat'))
  const head=demo?heading(demo.title,'示范　/　'+demo.name+'　·　'+max+' 笔　·　未写入当前账套',controls):
   heading(here?'本班经营回放':'云纹外套的两个账期',max+' 笔凭证　/　'+(here?'多部门交接':'从初样到跨期退货'),controls)
  const chapters=demo?`<div class="ofDemoChapters" aria-label="按业务环节定位">${demo.points.map(({what,at},i)=>
   btn('demoStep:'+i,`<span>${P.pad(i+1)}</span><strong>${what}</strong>`,'quiet','aria-pressed="false" title="凭证 #'+at+'"')).join('')}</div>`:''
  if(!max)return head+empty('本班尚未开工。办完第一笔，就能回看这里的变化。',go('new','建第一款','main'))
  const len=acts.map((_,g)=>ticks.filter(t=>t.g===g).length)
  const nodes=acts.map(([label,icon],i)=>`<button class="ofStageNode" type="button" data-of="chapter:${i}" style="--row:${i<4?i+1:8-i};--col:${i<4?1:3}" ${len[i]?'':'disabled'} aria-label="回放${label}，${len[i]} 笔">
    <small>${P.pad(i+1)}</small>${ico(icon)}<b>${label}</b><em>${len[i]} 笔</em><i></i></button>`).join('')
  const pos=asInt(U.path[2])
  const index=B.int(pos,1,max)?pos-1:0
  story={source,ticks,here,index,demo,offset,speed:1,active:max>1&&!B.int(pos,1,max),elapsed:0,at:stateAt(source)}
  return head+chapters+`<div class="ofReel">
   <div class="ofTheatre">
    <svg class="ofSoundTrack" aria-hidden="true">
     <defs>
       <linearGradient id="ofFlash" gradientUnits="userSpaceOnUse"><stop stop-color="#edfa22" stop-opacity="0"/><stop offset=".55" stop-color="#e5fd20" stop-opacity=".43"/><stop offset="1" stop-color="#feff89"/></linearGradient>
     </defs>
     <g class="ofPaths"></g><path class="ofShuttle"/><circle class="ofFlare" r="3.2"/>
    </svg>
    <div class="ofSampleLight"><div class="ofCloth"></div><code></code></div>${nodes}
   </div>
   <div class="ofReelFocus">
    <div class="ofReelWho"></div>
    <div class="ofReelDetail"></div>
    ${actions(btn('storyNote','原始凭证','flat'),btn('storyFork','从这里接手 '+ico('next'),'main'))}
   </div>
   <div class="ofConsole">
    <div class="ofMove">${btn('hop:-1',ico('prev'),'icon','aria-label="上一笔"')+btn('spin','','ofSpin')+btn('hop:1',ico('next'),'icon','aria-label="下一笔"')}</div>
    <input type="range" aria-label="定位到第几笔" min="1" max="${max}" value="${index+1}" step="1">
    <code></code>${btn('pace','1×','quiet','aria-label="切换播放速度"')}
   </div>
  </div><div class="ofStoryNums"></div>`
 }
 function trace(m){
  const {board,ticks,index,points:v}=m
  if(!board||!v)return
  const a=ticks[index].g,b=ticks[(index+1)%ticks.length].g
  const u=v[a],w=v[b],sign=a<4?1:-1
  const mid=m.width*.5,gap=m.width*.048
  let d
  if(a===b)d=`M${u.x} ${u.y}c${gap*2.65*sign} -58 ${gap*2.65*sign} 58 0 0`
  else if((a<4)===(b<4))d=`M${u.x} ${u.y} C${u.x+gap*sign} ${u.y} ${w.x+gap*sign} ${w.y} ${w.x} ${w.y}`
  else{
   const y=(u.y+w.y)/2>m.height*.5?m.height-10:10
   const x1=mid-gap*sign*3,x2=mid+gap*sign*3
   d=`M${u.x} ${u.y} C${x1} ${u.y} ${x1} ${y} ${mid} ${y} S${x2} ${w.y} ${w.x} ${w.y}`
  }
  if(m.path.getAttribute('d')===d)return
  m.path.setAttribute('d',d)
  m.wire=sampleWire(m.path)
  m.length=m.wire.length
 }
 function resizeTrack(m){
  const b=m.board.getBoundingClientRect()
  m.points=m.nodes.map((v,i)=>{
   const r=one('i',v).getBoundingClientRect()
   return {x:r.left-b.left+r.width/2,y:r.top-b.top+r.height/2}
  })
  const w=b.width,h=b.height
  m.width=w;m.height=h
  one('.ofPaths').innerHTML=m.points.map(({x,y},i)=>{
   const edge=i<4?w*.435:w*.565
   return `<path d="M${x} ${y} C${(x+edge)/2} ${y} ${edge} ${h*.49} ${edge} ${h*.49}"/>`
  }).join('')
  trace(m)
 }
 const attr=(v,props)=>{for(const [k,n] of Object.entries(props))v.setAttribute(k,n)}
 function shine(m){
  const t=m.elapsed/m.total
  const percent=(m.index+t)/m.ticks.length
  m.ruler.style.setProperty('--reel',(100*percent)+'%')
  const calm=document.documentElement.hasAttribute('data-calm')
  if(t<=.34||!m.active||calm||!m.length){
   m.light.style.opacity=m.path.style.opacity=0
   return
  }
  const progress=(t-.34)/.66
  const n=m.length*(.5-Math.cos(Math.PI*progress)*.5)
  const tail=Math.min(135,m.length*.31,n)
  const start=m.wire.point((n-tail)/m.length),end=m.wire.point(n/m.length)
  attr(m.ink,{x1:start.x,x2:end.x,y1:start.y,y2:end.y})
  attr(m.light,{cx:end.x,cy:end.y})
  m.path.style.strokeDasharray=tail+' '+(m.length+1)
  m.path.style.strokeDashoffset=tail-n
  m.path.style.opacity=m.light.style.opacity=Math.min(1,progress*7)
 }
 function syncPlay(m){
  const el=one('.ofSpin')
  el.innerHTML=m.active?Studio.icon('M8 5v14M16 5v14'):ico('play')
  el.setAttribute('aria-label',m.active?'暂停回放':'播放回放')
  el.title=el.getAttribute('aria-label')
  el.disabled=m.ticks.length<2
  shine(m)
  m.clock?.sync()
 }
 function locate(m,n,play=false){
  const len=m.ticks.length
  const prev=m.state
  m.active=play&&len>1;m.index=(n+len)%len;m.elapsed=0
  const {r,g}=m.ticks[m.index],cursor=m.index+m.offset,now=m.at(cursor)
  const seen=new Set(m.ticks.slice(0,m.index).map(t=>t.g))
  const compare=cursor?m.at(cursor-1).values:Array(6).fill(0)
  if(m.demo){
   const p=m.demo.points,nearest=p.slice().sort((a,b)=>a.at-b.at).find(t=>t.at>=r.seq)||p.at(-1)
   const list=one('.ofDemoChapters')
   all('button',list).forEach((b,k)=>{
    const active=nearest===p[k]
    if(active&&b.getAttribute('aria-pressed')!=='true'&&list.scrollWidth>list.clientWidth){
     const a=b.getBoundingClientRect(),box=list.getBoundingClientRect()
     if(a.left<box.left||a.right>box.right)list.scrollLeft+=a.left-box.left-box.width*.32
    }
    b.setAttribute('aria-pressed',String(active))
    b.classList.toggle('seen',p[k].at<=r.seq)
   })
  }
  m.state=now
  m.nodes.forEach((el,i)=>{
   el.setAttribute('aria-pressed',String(i===g))
   el.classList.toggle('seen',seen.has(i))
  })
  if(!prev||prev.d!==now.d){
   one('.ofCloth').innerHTML=now.d?A.drawing(now.d):ico('grid')
  }
  one('.ofSampleLight code').textContent=now.key
  one('.ofReelWho').innerHTML=clip('D'+P.pad(now.day)+'　/　'+O.roles[r.by],e(O.staff[r.by]))
  one('.ofReelDetail').innerHTML=`<h3>${e(r.label)}</h3><p>${e(r.detail)}</p>`
  one('.ofConsole code').textContent=P.pad(m.index+1)+' / '+P.pad(len)
  one('.ofStoryNums').innerHTML=now.values.map((val,i)=>{
   const diff=val-compare[i],format=i<3?n=>fmt(n)+' 件':money
   const delta=diff?`<em class="${diff>0?'lime':'warm'}">${diff>0?'+':''}${format(diff)}</em>`:''
   return clip(KPIs[i]+delta,format(val))
  }).join('')
  m.ruler.value=m.index+1
  m.ruler.setAttribute('aria-valuetext','第'+(m.index+1)+'笔，'+r.label)
  m.total=(m.index===len-1?3650:Math.max(2250,Math.min(3480,1350+r.detail.length*48)))
  trace(m);syncPlay(m)
 }
 function mount(){
  const board=one('.ofTheatre')
  if(!board)return
  const m=Object.assign(story,{board,nodes:all('.ofStageNode'),ruler:one('.ofConsole input'),
   path:one('.ofShuttle'),light:one('.ofFlare'),ink:one('#ofFlash')})
  m.ruler.addEventListener('input',()=>locate(m,+m.ruler.value-1))
  m.ruler.addEventListener('pointerdown',()=>{m.active=false;syncPlay(m)})
  const resize=new ResizeObserver(()=>{if(board.isConnected)resizeTrack(m)})
  resize.observe(board)
  locate(m,m.index,m.active)
  m.clock=U.playbackClock(board,()=>m.active,dt=>{
   m.elapsed+=dt*m.speed
   if(m.elapsed>=m.total)locate(m,m.index+1,true)
   else shine(m)
  },{minFrame:22})
  return ()=>{resize.disconnect();m.clock.dispose();if(story===m)story=null}
 }
 page('story',render,mount)
 command('spin',()=>{story.active=!story.active;syncPlay(story)})
 command('hop',([dir])=>locate(story,story.index+(+dir)))
 command('pace',(_,el)=>{
  const rate=[1,1.5,2,.75]
  story.speed=rate[(rate.indexOf(story.speed)+1)%4]
  el.textContent=story.speed+'×'
 })
 command('demoStep',([i])=>{
  const m=story
  locate(m,m.demo.points[i].at-m.offset-1)
 })
 command('chapter',([i])=>{
  const rows=story.ticks
  const n=rows.findIndex((v,k)=>k>story.index&&v.g===+i&&(!k||v.g!==rows[k-1].g))
  locate(story,n<0?rows.findIndex(v=>v.g===+i):n)
 })
 command('storyNote',()=>{
  const m=story
  m.active=false;syncPlay(m)
  if(m.here)return step('proof',[m.index+1])
  const {r}=m.ticks[m.index]
  const evt=m.source.events[m.index+m.offset]
  const body=`<div class="ofStorySpec">${r.id&&m.state.d?product({d:m.state.d,id:r.id,rev:m.state.rev}):tag('全公司','sky')}</div>`+
   values([['凭证','#'+r.seq],['营业日','D'+r.day],['经办',O.role(r.by)]])+
   title(e(r.label))+hint(e(r.detail))+`<pre>${e(JSON.stringify(evt.d,null,2))}</pre>`+
   actions(btn('storyFork','由此接手','main'))
  pane('单据详情',body,(m.demo?.name||'一款全程')+'　/　模拟凭证')
 })
 command('storyFork',()=>{
  story.active=false;syncPlay(story)
  if(story.demo)return U.takeRehearsal(story.demo,story.index+story.offset+1)
  step('branchAt',[story.index+1,story.here?'here':'example'])
 })
})()
