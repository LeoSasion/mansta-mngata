(()=>{
 const U=OfficeUI,O=OfficeBook,D=OfficeData,P=OfficeProduct,B=SeasonBook
 const {one,all,e,btn,go,tag,ico,hint,actions,pair,values,split,title,panel,grid,heading,number,select,area,form,row,empty,code,product,tabs,set,csv,formBox,page,command,submit,watch,pane,ask,post}=U
 const R=OfficeRouting
 let draft=null
 U.onSwitch.push(()=>{draft=null})
 const get=()=>draft?.s===U.state?draft:(draft={s:U.state,f:R.defaults(U.state),skip:[],note:'请核对原单，处理完成后附凭证回报。'})
 const colleagues=O.roles.slice(0,11).map((v,i)=>[i,O.role(i)]).filter(([i])=>i!==1)
 const jobLink=j=>row('job:'+j.seq,'#'+j.seq+'　'+e(j.note),O.role(j.to)+' · '+code(U.state.cards[j.card-1])+'　/　D'+j.due,
  tag(j.status==='done'?j.verified?'验收':'待复核':j.status==='cancelled'?'已撤回':j.status==='working'?'办理中':'接单',j.status==='done'?'lime':j.due<U.state.day?'hot':'sky'))
 command('inspectJob',([n])=>{
  const s=U.state,j=s.jobs.find(r=>r.seq===+n),p=s.rows[j.proof-1]
  pane('回报验收　#'+n,product(s.cards[j.card-1])+hint(O.role(j.to)+' · '+e(j.note))+
   title('处理凭证 #'+j.proof)+pair('办理岗',O.role(p.by))+tag(e(p.label),'sky')+hint(e(p.detail))+
   form('inspectJob:'+n,select('结论','pass',[[1,'验收通过'],[0,'退回补办']],1)+
    area('意见','reason','已核对处理凭证与跟办要求。',2,90)+hint('退回后，跟办人需提交新凭证。若无需补办，可撤回跟办。'),'确认结论'),'经营主管　/　跟办复核')
 })
 const after=j=>U.path[0]==='dispatch'?'dispatch:jobs':'todo:jobs'
 submit('inspectJob',(f,[n])=>{
  const j=U.state.jobs.find(v=>v.seq===+n)
  post('reviewJob',{job:j.seq,pass:f.n('pass')===1,reason:f.v('reason')},j.card,after(j))
 })
 command('retireJob',([n])=>{
  const j=U.state.jobs.find(v=>v.seq===+n)
  pane('撤回跟办　#'+n,hint(e(j.note))+form('retireJob:'+n,area('撤回原因','note','',3,90)+
   hint('仅结束这张跟办单。原始业务和办理凭证均保留，未完成的业务仍在待办队列中。'),'确认撤回'),'经营主管　/　撤回')
 })
 submit('retireJob',(f,[n])=>{
  const j=U.state.jobs.find(v=>v.seq===+n)
  post('retireJob',{job:j.seq,reason:f.v('note')},j.card,after(j))
 })
 const readRules=f=>({when:f.n('when'),group:Number(f.v('group')),card:f.n('card'),days:f.n('days'),mode:f.n('mode'),owner:f.n('owner'),due:f.n('due')})
 const pipeline=v=>{
  const p=[
   ['list','待办总量',v.all.length,'队列'],
   ['find','条件匹配',v.hits.length,R.stages[get().f.when]],
   ['sync','已有跟办',v.held.length,'不重复派发'],
   ['person','接收岗位',v.team.filter(j=>j.now>0).length,'按人合计'],
   ['check','本次拟派',v.chosen.length,'待确认']
  ]
  return `<div class="ofDispatchPath">${p.map(([icon,k,n,h],i)=>btn('routeDetail:'+i,
   `<i>${ico(icon)}</i><span><small>${k}</small><b>${n}</b></span><em>${h}　↗</em>`,'ofLogic stage'+i)).join('')}</div>`
 }
 const hitRow=t=>row('go:'+t.to,e(t.title),O.role(t.who)+' · '+code(t.card),t.urgent?tag('优先','hot'):'')
 const assignment=(d,i)=>{
  const {t,to,enabled,due}=d
  return `<div class="ofRouteLine">
   <label><input type="checkbox" name="t${i}" data-choice="${R.key(t)}" ${enabled?'checked':''}>
    <span><b>${e(t.title)}</b><small>${code(t.card)} · ${e(t.detail)}</small></span></label>
   <span>${O.staff[to]} · ${O.roles[to]}</span><span>${tag('D'+due,t.late?'hot':t.urgent?'lime':'')}</span>
   ${btn('routeFocus:'+i,'查看','flat')}</div>`
 }
 const owners=v=>{
  const lines=v.team.filter(a=>a.now||a.active),max=Math.max(1,...lines.map(a=>a.active+a.now))
  return lines.map(j=>`<div class="ofWorkBar">
   <div><span>${O.role(j.who)}</span><b>${j.active}　<b class="lime">＋${j.now}</b></b></div>
   <div><i style="width:${j.active/max*100}%"></i><i style="width:${j.now/max*100}%"></i></div></div>`).join('')||empty('暂无跟办任务。')
 }
 const result=(v,all)=>{
  const mark=v.items.length===v.chosen.length
  const assigned=panel('跟办负荷',owners(v)+hint('蓝色为在办，黄色为本次新增。每次最多派发 60 项。'),tag(v.chosen.length+' 项','lime'))
  const list=v.items.length?v.items.map(assignment).join(''):empty(v.hits.length?'都已派工，无需重复分发。':'没有匹配的待办。',btn('dispatchAll','查看全部待办'))
  return split(panel('确认范围',list,actions(v.items.length?btn('chooseAll',mark?'取消全选':'全部选中','flat'):'',v.held.length?btn('routeDetail:2','已去重 '+v.held.length,'flat'):'')),assigned,'ofJobsSplit')
 }
 const board=s=>{
  const jobs=s.jobs.slice().reverse()
  const all=[['待接单',j=>j.status==='new'],['办理中',j=>j.status==='working'],['待验收',j=>j.status==='done'&&!j.verified],['已完成',j=>j.verified||j.status==='cancelled']]
  return `<div class="ofJobBoard">${all.map(([label,fn],i)=>{
   const list=jobs.filter(fn)
   return panel(label,list.length?list.map(jobLink).join(''):empty('没有'+label+'的跟办单。'),tag(list.length+' 项',i===2&&list.length?'lime':''))
  }).join('')}</div>`
 }
 function pageBody(){
  const s=U.state,m=get(),f=m.f,mode=U.path[1]||'rule'
  const switcher=tabs([['rule','拟派方案'],['jobs','跟办看板']],mode,'go:dispatch')
  const name=heading('协同派工','主管视角　/　D'+P.pad(s.day)+'　·　仅本机办理',actions(go('todo','我的待办','flat'),btn('jobsCsv','跟办表 ↓')))
  if(mode==='jobs')return name+switcher+board(s)
  const fields=grid(select('筛选','when',R.stages,f.when)+number('到期窗口 · 天','days',f.days)+
    select('环节','group',[[-1,'全部环节'],...D.steps.map((v,i)=>[i,v])],f.group)+
    select('批次','card',[[0,'全部款批'],...s.cards.map(c=>[c.id,code(c)])],f.card),4)+
   grid(select('责任分配','mode',['按办理岗跟办','指定一人协调'],f.mode)+
    select('协调人','owner',colleagues,f.owner)+number('最迟完成日','due',f.due),3)
  return name+switcher+form('routeJobs',
   panel('',fields+hint('主管审批事项由企划协调，原岗位仍负责办理。派工时限优先采用较早的业务期限。'))+
   '<div class="ofRouting"></div><div class="ofDistribution"></div>'+
   panel('交接要求',area('给跟办人','note',m.note,2,55)+
    actions(btn('previewJobs','预览派工单','flat'),'<button type="submit" class="ofBtn main">核对并派工 →</button>')),'','dispatch')
 }
 page('dispatch',pageBody)
 const current=()=>R.plan(U.state,get().f,get().skip)
 watch('dispatch',(f,h)=>{
  const m=get(),config=readRules(f),changed=!B.same(config,m.f),area=one('.ofRouting',h),items=one('.ofDistribution',h)
  m.note=f.v('note')
  f.field('days').disabled=config.when!==2
  f.field('owner').disabled=config.mode===0
  if(!changed&&document.activeElement===f.field('note')&&items.innerHTML)return
  if(changed)m.skip=[]
  m.f=config
  if(!changed){
   for(const item of all('[data-choice]',items)){
    const k=item.dataset.choice
    m.skip=m.skip.filter(v=>v!==k)
    if(!item.checked)m.skip.push(k)
   }
  }
  try{
   const v=current()
   area.innerHTML=pipeline(v)
   if(changed||!one('.ofRouteLine',items))items.innerHTML=result(v)
   else{
    const old=one('.ofJobsSplit',items),box=document.createElement('div')
    box.innerHTML=result(v)
    old.lastElementChild.replaceWith(one('.ofJobsSplit',box).lastElementChild)
    const allButton=one('[data-of=chooseAll]',items)
    if(allButton)allButton.textContent=v.items.length===v.chosen.length?'取消全选':'全部选中'
   }
  }catch(err){area.innerHTML=hint(e(err.message),true);items.innerHTML=''}
 })
 command('dispatchAll',()=>set(formBox(),{when:3,group:-1,card:0}))
 command('chooseAll',()=>{
  const v=current()
  for(const item of all('.ofDistribution [data-choice]'))item.checked=v.items.length!==v.chosen.length
  U.update(formBox())
 })
 const preview=()=>{
  const v=current()
  return values([['拟派',v.chosen.length+' 项'],['已去重',v.held.length+' 项'],['最晚','D'+get().f.due]])+
   hint(e(get().note))+v.chosen.map(({t,to,due})=>pair(e(t.title)+' · '+code(t.card),O.staff[to]+'　D'+due)).join('')
 }
 command('previewJobs',()=>pane('待发跟办单',preview(),'核对范围　/　尚未办理'))
 command('routeFocus',([i])=>{
  const {t,to,due}=current().items[+i]
  pane(e(t.title),product(t.card)+hint(e(t.detail))+values([['经办',O.role(t.who)],['跟办',O.role(to)],['最迟','D'+due]])+
   actions(go(t.to,'去办理 →','main'),btn('dismiss','返回选单')),'业务原单　/　'+D.steps[t.group])
 })
 command('routeDetail',([i])=>{
  const v=current()
  const group=[v.all,v.hits,v.held][+i]
  pane(['全部待办','匹配结果','已指派','岗位负荷','本次拟派'][+i],i==='4'?preview():i==='3'?owners(v):group.map(t=>{
   const j=R.assigned(U.state,t)
   return i==='2'?jobLink(j):hitRow(t)
  }).join('')||empty('暂无对应事项。'),'分派明细　/　D'+U.state.day)
 })
 submit('routeJobs',()=>{
  const m=get(),s=U.state,next=R.propose(s,m.f,m.skip,m.note),n=next.rows.length-s.rows.length
  ask('确认派发 '+n+' 项？',preview()+hint('只生成模拟跟办单。业务单据需由对应岗位办理。'),'确认派发',()=>{
   P.must(s===U.state,'进度已变化，请重新核对。')
   U.accept(next,1,'dispatch:jobs','已派发 '+n+' 项跟办')
  })
 })
 command('jobsCsv',()=>csv('跟办看板-D'+U.state.day,[['编号','款批','事项','负责人','时限','状态','业务凭证','验收意见'],
  ...U.state.jobs.map(j=>[j.seq,code(U.state.cards[j.card-1]),j.note,O.role(j.to),'D'+j.due,j.verified?'已验收':({new:'待接单',done:'待验收',cancelled:'已撤回',working:'办理中'})[j.status],j.proof||'',j.comment||''])]))
})()
