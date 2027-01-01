// A dispatcher can rehearse one operator at a time. Every movement refers
// to an actual step on a local document, including attempts sent back.
const StationTeam=(()=>{
 const B=StationBook,{btn,e}=StationVisual
 const {all,stamp,statusRole,ended,ticket,crew,person,waiting,overdue,roster,flags}=B
 const open=s=>s.docs.filter(d=>!ended(d)).sort((a,b)=>a.due-b.due||a.n-b.n)
 const badge=(n=0,label='')=>`<i class="wtBadge">${label?label.at(-1):String(n).padStart(2,'0')}</i>`
 const note=d=>d.history.findLast(h=>h.note?.trim())?.note||d.result.issue||d.result.title
 const mark=d=>person(d)?person(d)+' · '+(waiting(d)?'待接单':'已接单'):'尚未指派'
 const assignLink=d=>btn('assign:'+d.n,(person(d)?'转交':'派工')+' ↗')
 const takeLink=d=>btn('take-owner:'+d.n,'接单',false,'class="wtGo"')
 function owner(d){
  if(!d||ended(d))return ''
  return `<div class="wtLine"><div><small>${statusRole(d)}</small><b>${mark(d)}</b></div><div>${waiting(d)?takeLink(d):''}${assignLink(d)}</div></div>`
 }
 const matches=(s,d,filter)=>!filter||filter==='none'&&!d.assigned||filter==='wait'&&waiting(d)||filter==='late'&&overdue(s,d)||filter===person(d)
 function board(s,filter,title){
  const list=open(s),allCount=s.docs.length
  const shown=list.filter(d=>matches(s,d,filter))
  const tools=btn('open-day','模拟当班 ↗')+btn('inbox','查看列表 ↗')+btn('time','推进时间')+btn('dispatch-csv','导出分工 ↓')
  const rosterView=roster.map(([label,...members],j)=>`<div class="wtCrew">
   <small>${label}</small>
   ${members.map((name,k)=>{
     const mine=list.filter(d=>person(d)===name)
     const count=mine.length
     return btn('worker:'+name,`${badge(0,name)}<span>${name}</span><b>${count}</b>`,filter===name,`data-drop="${j}" data-member="${k+1}" class="${mine.some(d=>overdue(s,d))?'wtDanger':''}" aria-label="${label} ${name}，${count} 项"`)
   }).join('')}</div>`).join('')
  const pills=[['','待办',list.length],['none','未派',list.filter(d=>!d.assigned).length],['wait','待接',list.filter(waiting).length],['late','超时',list.filter(d=>overdue(s,d)).length]]
  const groups=[['补正与退回',[0]],['复核与会签',[1,2]],['执行与重审',[3]],['原单回查',[4]]]
  const column=([name,types],i)=>{
   const rows=shown.filter(d=>types.includes(crew(d)))
   return `<div class="wtLane"><h4>${String(i+1).padStart(2,'0')}　${name} <small>${rows.length}</small></h4>
    ${rows.map(d=>{
     const t=all.get(d.id),hours=d.due-s.time
     const due=hours<0?'超时 '+(-hours)+'h':hours===0?'已到期':'余 '+hours+'h'
     return `<article class="wtTicket" draggable="true" data-ticket="${d.n}">
      <button data-ws="doc:${d.n}"><small>${ticket(d.n)} · R${d.rev} <em class="${hours<=0?'wsWarn':''}">${due}</em></small>
       <b>${e(t.name)}　↗</b><span>${statusRole(d)}　/　${flags[d.status]}</span>
       <p>${e(note(d))}</p></button>
       <div><span>${mark(d)}</span>${waiting(d)?takeLink(d):''}${assignLink(d)}</div>
      </article>`
    }).join('')||'<div class="wtNo">暂无待办</div>'}</div>`
  }
  const feed=s.docs.flatMap(d=>d.history.map(h=>[d,h])).sort((a,b)=>b[1].step-a[1].step).slice(0,12)
  return `<div class="wsScroll wtBoard">
   ${title((s.scene?StationShifts.cases[s.scene].name:'自由练习')+'　/　'+stamp(s.time)+'　·　模拟人员','派工台',tools)}
   <div class="wtPeople">${rosterView}</div>
   <div class="wtFilters"><div class="wsSeg">${pills.map(([key,label,n])=>btn('worker:'+key,label+' <em>'+n+'</em>',filter===key)).join('')}</div>
    <small>${filter&&!pills.some(([k])=>k===filter)?filter+'　/　'+shown.length+' 项　'+btn('worker:','查看全部 ✕'):'点姓名看分工，派单只在当前环节有效。'}<span>可拖到对应岗位。</span></small>
   </div>
   ${list.length?`<div class="wtLanes">${groups.map(column).join('')}</div>`:
    `<div class="wsStart"><small>${allCount?'所有单据已经归档':'团队练习'}</small><h3>${allCount?'本轮待办已清空':'从一个待办班次开始'}</h3><p>${allCount?'点下方记录回放交接过程。':'打开模拟当班，接手 10 张待办。也可以自己发起申请。'}</p><div class="wvPager">${btn('open-day','看 12 张模拟单 →',false,'class="wsMain"')+btn('shift','接班演练 ↗')+btn('open-task','申请新单 ↗')}</div></div>`}
   ${feed.length?`<div class="wtFeed"><div class="wvFlex"><h3>交接动态</h3><small>最近 ${feed.length} 条　·　点击回放</small></div>
   ${feed.map(([d,h])=>btn('trace:'+d.n+':'+h.step,`<small>${stamp(h.at)}　${ticket(d.n)}</small><b>${e(all.get(d.id).name)}</b><span>${e(h.who)}　·　${B.actions[h.action]}</span><span>${e(h.note)||flags[h.status]} ↗</span>`)).join('')}</div>`:''}
  </div>`
 }
 function bind(el,s,dispatch,toast){
  let source
  const targets=[...el.querySelectorAll('[data-drop]')]
  const valid=(b,d)=>+b.dataset.drop===crew(d)&&roster[crew(d)][+b.dataset.member]!==person(d)
  el.ondragstart=ev=>{
   const t=ev.target.closest('[data-ticket]')
   if(!t)return
   source=s.docs[t.dataset.ticket-1]
   ev.dataTransfer.effectAllowed='move'
   ev.dataTransfer.setData('text/plain',ticket(source.n))
   targets.forEach(b=>b.classList.toggle('eligible',valid(b,source)))
  }
  el.ondragend=()=>{source=null;targets.forEach(b=>b.classList.remove('eligible','drop'))}
  for(const b of targets){
   b.ondragover=ev=>{
    if(!source)return
    ev.preventDefault()
    const ok=valid(b,source)
    ev.dataTransfer.dropEffect=ok?'move':'none'
    b.classList.toggle('drop',ok)
   }
   b.ondragleave=()=>b.classList.remove('drop')
   b.ondrop=ev=>{
    if(!source)return
    ev.preventDefault()
    if(valid(b,source))dispatch(source.n,+b.dataset.member)
    else toast('请拖到当前岗位的其他经办人。',true)
   }
  }
 }
 function editor(d,which,accept,api){
  if(!d||ended(d))return
  const active=person(d),pool=roster[crew(d)],n=d.n
  const step=d.history.at(-1).step
  const members=pool.slice(1).filter(v=>v!==active)
  const name=accept?active:pool[which]||members[0]
  const label=accept?'接单':active?'转交':'指派'
  const sub=api.open(label+'　/　'+ticket(n),`<div class="wsCaption">${statusRole(d)}　·　${flags[d.status]}　/　R${d.rev}</div><h4>${e(all.get(d.id).name)}</h4>
   <p>${e(note(d))}</p><div class="wvFlex"><b>${active?'经办人 '+active:'待指派'}</b><small>限时至 ${stamp(d.due)}</small></div>
   ${accept?'':`<label class="wsLong">交给 · ${pool[0]}岗
    <select data-wt-owner>${members.map(v=>`<option ${v===name?'selected':''}>${v}</option>`).join('')}</select></label>`}
   <label class="wsLong">${accept?'接单备注':active?'转交原因 · 必填':'办理要求'}
    <textarea rows="3" maxlength="120" placeholder="仅模拟团队可见" data-wt-note></textarea></label>
   <p>本次只改变当前步骤的分工。${accept?'原任务仍需单独办理。':'接单后再办理，交付时限保持不变。'}</p>
   <div class="wsConfirm">${btn('dismiss','取消')}${btn('confirm-assign','确认'+label+' →',false,'class="wsMain"')}</div>`)
  const q=sel=>sub.querySelector(sel)
  q('[data-ws="confirm-assign"]').onclick=event=>{
   event.stopPropagation()
   try{
    const next=accept?active:q('[data-wt-owner]').value
    api.confirm({type:accept?'accept':active?'passTo':'assign',n,name:next,step,note:q('[data-wt-note]').value.trim()},ticket(n)+'　·　'+next+(accept?' 已接单':' 待接单'))
    sub.close()
   }catch(err){api.fail(err);q('[data-wt-note]').focus()}
  }
 }
 function exportTable(s,filter){
  const table=[['单号','任务','版本','角色','当前经办人','接单状态','业务进度','交付时限','最近动作','最近意见']]
  for(const d of open(s)){
   if(!matches(s,d,filter))continue
   table.push([ticket(d.n),all.get(d.id).name,d.rev,statusRole(d),person(d),mark(d),flags[d.status],stamp(d.due),B.actions[d.history.at(-1).action],d.history.at(-1).note])
  }
  if(table.length<2)throw Error('当前筛选没有待办。')
  const quote=v=>'"'+String(v).replace(/^(\s*[=+\-@])/,"'$1").replaceAll('"','""')+'"'
  Studio.download('YW01-本班分工.csv',table.map(r=>r.map(quote).join(',')).join('\r\n'),'text/csv')
 }
 // A point in the replay is reconstructed from the command and its submitted
 // revision. Subsequent corrections cannot change the numbers shown here.
 function trace(s,n,step,api){
  const chain=[]
  for(let d=s.docs[n-1];d;d=s.docs[d.prev-1])chain.unshift(d)
  const frames=chain.flatMap((d,j)=>{
   const handoff=chain[j+1]?.history[0].step||Infinity
   return d.history.filter(h=>h.step<handoff).map(h=>({d,h}))
  })
  if(!frames.length)return
  const phases=['经办','复核','会签','执行','回查','归档']
  const track=v=>v.h.status==='done'?5:crew({status:v.h.status})
  let i=step?Math.max(0,frames.findIndex(v=>v.h.step===step)):0
  let paused=!!step||reduced.matches||frames.length===1,elapsed=0,last=0,raf
  const tag=String(n)+'t'
  const sub=api.open('交接回放　/　'+ticket(n),`<div class="wtReview">
   <div class="wvFlex"><b data-wt-title></b><small data-wt-count></small></div>
   <div class="wtRoute">
    <svg width="100%" height="100%" aria-hidden="true">
     <defs><linearGradient id="wtPulse${tag}" gradientUnits="userSpaceOnUse"><stop stop-color="#eafc43" stop-opacity="0"/><stop offset=".76" stop-color="#eafc43"/><stop offset="1" stop-color="#fff"/></linearGradient></defs>
     <path class="wtPast"/><path class="wtRay" stroke="url(#wtPulse${tag})"/></svg>
    ${phases.map((name,j)=>`<div><b>${String(j+1).padStart(2,'0')}</b><small>${name}</small></div>`).join('')}
   </div>
   <div class="wtStep"></div>
   <input aria-label="选择历史步骤" type="range" min="1" max="${frames.length}" value="${i+1}">
   <div class="wtPlayer"><div>${btn('wt-prev','←',false,'aria-label="上一步"')+btn('wt-play','播放')+btn('wt-next','→',false,'aria-label="下一步"')}</div>
    <small>只读回放</small><span class="wtVisit"></span></div>
   <div class="wtList">${frames.map(({d,h},j)=>btn('wt-at:'+j,`<small>${ticket(d.n)} · R${h.rev}</small><b>${B.actions[h.action]}</b><span>${e(h.who)}</span>`)).join('')}</div>
   </div>`,'wide')
  const q=sel=>sub.querySelector(sel),button=k=>q('[data-ws="wt-'+k+'"]')
  const list=q('.wtList'),path=q('.wtPast'),ray=q('.wtRay'),pulse=q('linearGradient')
  const nodes=[...sub.querySelectorAll('.wtRoute>div')]
  let wire,length=0,from=0,to=0
  function measure(){
   if(!sub.open)return
   from=track(frames[Math.max(0,i-1)])
   to=track(frames[i])
   const point=j=>[nodes[j].offsetLeft+nodes[j].offsetWidth/2,nodes[j].offsetTop+nodes[j].firstElementChild.offsetHeight/2]
   const [x,y]=point(from),[xx,yy]=point(to),dist=Math.hypot(xx-x,yy-y)
   const mid=yy===y?y-Math.min(40,dist/3):Math.min(y,yy)+Math.abs(yy-y)/2
   const line=from===to?'':`M${x} ${y} C${x} ${mid} ${xx} ${mid} ${xx} ${yy}`
   for(const el of [path,ray])el.setAttribute('d',line)
   wire=line?sampleWire(ray):null
   length=wire?.length||0
   draw()
  }
  function draw(){
   if(length){
    const alpha=elapsed/2150,at=Math.min(1,alpha*1.5),p=wire.point(at),b=wire.point(Math.max(0,at-.52))
    for(const [k,v] of Object.entries({x1:b.x,y1:b.y,x2:p.x,y2:p.y}))pulse.setAttribute(k,v)
    ray.style.strokeDasharray=(at*length)+' '+(length+2)
    ray.style.opacity=paused?0:Math.min(1,Math.max(0,(1-alpha)*3))
   }
   const current=paused||!length||elapsed>1240?to:from
   nodes.forEach((el,j)=>el.classList.toggle('current',j===current))
  }
  function show(){
   const {d,h}=frames[i],v=d.versions[h.rev-1],r=v.result
   q('[data-wt-title]').textContent=ticket(d.n)+'　/　'+all.get(d.id).name
   q('[data-wt-count]').textContent=(i+1)+' / '+frames.length
   q('.wtStep').innerHTML=`<div><small>${stamp(h.at)}　/　R${h.rev}　·　${e(h.who)}</small>
    <h3>${B.actions[h.action]}　<span>${flags[h.status]}</span></h3>
    <p>${e(h.note||r.issue||r.note)}</p></div>
    <div><b>${e(r.title)}</b>${r.stats.map(([k,num])=>`<div><small>${e(k)}</small><span>${e(num)}</span></div>`).join('')}</div>`
   q('.wtVisit').innerHTML=btn('doc:'+d.n,'打开单据 ↗')
   q('input').value=i+1
   button('prev').disabled=!i;button('next').disabled=i===frames.length-1
   button('play').textContent=paused?i===frames.length-1?'重播':'继续':'暂停'
   const old=list.querySelector('[aria-current]')
   if(old)old.removeAttribute('aria-current')
   const cur=list.children[i]
   cur.setAttribute('aria-current','step')
   list.scrollTop=cur.offsetTop-list.clientHeight/2+cur.offsetHeight/2
   measure()
  }
  function tick(now){
   if(!sub.open||paused)return
   if(!document.hidden&&last)elapsed+=Math.min(75,now-last)
   last=now
   if(elapsed>=2150){
    elapsed=0
    if(i===frames.length-1)paused=true
    else i++
    show()
   }else draw()
   if(!paused)raf=requestAnimationFrame(tick)
  }
  function go(j,play=false){
   cancelAnimationFrame(raf)
   i=Math.max(0,Math.min(frames.length-1,j))
   paused=!play;last=elapsed=0;show()
   if(play)raf=requestAnimationFrame(tick)
  }
  sub.onclick=ev=>{
   const k=ev.target.closest('[data-ws]')?.dataset.ws
   if(!k?.startsWith('wt-'))return
   ev.stopPropagation()
   if(k==='wt-play')go(paused&&i===frames.length-1?0:i,paused)
   else go(k==='wt-next'?i+1:k==='wt-prev'?i-1:+k.split(':')[1])
  }
  q('input').oninput=ev=>go(+ev.target.value-1)
  const observer=new ResizeObserver(measure)
  observer.observe(q('.wtRoute'))
  sub.addEventListener('close',()=>{cancelAnimationFrame(raf);observer.disconnect()},{once:true})
  go(i,!paused)
 }
 return {board,bind,editor,owner,mark,exportTable,trace}
})()
