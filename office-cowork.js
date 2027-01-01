(()=>{
 const U=OfficeUI,O=OfficeBook,P=OfficeProduct
 const {e,btn,go,tag,hint,actions,pair,values,split,title,panel,heading,label,select,form,row,empty,code,product,page,command,submit,pane,ask,paint,post,navigate}=U

 const H=OfficeHandoff,R=OfficeRouting
 const link=n=>'handoff:'+n
 const prepared=(s,job)=>H.envelope(s,U.scenario,job)
 const receiver=j=>O.role(j.to)
 const current=n=>H.jobOf(U.state,n)
 const business=j=>{
  const task=U.pendingTasks().find(t=>t.id===j.card&&t.job===j.job)
  if(task)return task.to
  const [area,no]=j.job.split('/')
  return area+':'+j.card+(+no?':'+no:'')
 }
 function session(){
  try{
   const cfg=JSON.parse(U.load(':assigned'))
   if(!cfg||cfg.scene!==U.scenario)return null
   const status=H.progress(U.state,cfg.job,cfg.base)
   return {...cfg,...status}
  }catch{return null}
 }
 const records=rows=>rows.map(r=>pair('#'+r.seq+'　'+O.roles[r.by],e(r.label))).join('')
 const log=(j,v)=>panel('处理范围',product(U.state.cards[j.card-1])+
  values([['接单人',receiver(j)],['交期','D'+j.due],['派单号','#'+j.seq]])+
  hint(e(j.note))+(v?hint('仅办理此单。若需追加其他批次或推进日期，请在原账套继续。'):''),
  btn('job:'+j.seq,'跟办卡片 ↗','flat'))
 const receiptText=x=>x.ready?'回执已备好':x.extraneous?'有其他操作':x.j.status==='new'?'请先接单':x.evidence.length?'待回报':'办理中'
 function activity(v){
  const {j}=v,s=U.state,foreign=v.extraneous
  const canReturn=v.parent!=null&&U.archives()[v.parent]&&v.parent!==U.branch
  const history=panel('新增记录',records(s.rows.slice(v.base))||hint('尚未接单。'),tag('仅模拟'))
  if(foreign)return log(j,v)+panel('请回到原账套核对',hint('本副本含其他事项，不能自动并入。所有记录都在，可单独导出后人工对照。',true)+
    row('proof:'+foreign.seq,'范围外的凭证 #'+foreign.seq,e(s.rows[foreign.seq-1].label))+
    actions(go('progress','查看全部账套'),btn('save','下载副本','flat')))+history
  const give=()=>form('backJob:'+j.seq,select('关联本次处理凭证','proof',v.evidence.map(r=>[r.seq,'#'+r.seq+'　'+r.label+'　'+O.staff[r.by]])),'提交跟办结果')
  const controls=v.ready?actions(canReturn?btn('localReply','回到原账套核对 →','main'):'',btn('jobReply','导出回执文件 ↓',canReturn?'':'main')):
   j.status==='new'?btn('jobTake:'+j.seq,receiver(j)+'接单 →','main'):
    actions(go(business(j),'办理原业务 →',v.evidence.length?'':'main'))+(v.evidence.length?give():'')
  return log(j,v)+panel(receiptText(v),controls+hint(v.ready?'接回后仍需由主管验收。同一单号不会二次记入。':'先办理原业务，回到此页关联本次凭证。'))+history
 }
 function rowFor(j){
  return row('go:'+link(j.seq),'#'+j.seq+'　'+e(j.note),code(U.state.cards[j.card-1])+'　/　'+receiver(j),
   tag(j.status==='new'?'待接单':'已接单',String(U.path[1])===String(j.seq)?'lime':''))
 }
 function desk(j){
  const progress=j.status==='working'?actions(btn('job:'+j.seq,'关联凭证并回报 →','main'),go(business(j),'办理原业务 ↗','flat')):''
  return log(j)+progress+panel('交给另一岗',
   hint('以当前凭证为起点另开副本。经办岗只处理这一单，回报后将新增凭证带回主账。')+
   actions(btn('startJobCopy:'+j.seq,'在本页模拟接单 →','main'),btn('jobEnvelope:'+j.seq,'导出派单文件 ↓'))+
   hint('派单和回执文件均含全套模拟凭证。只在本机使用。'))
 }
 const loader=()=>panel('接手或收回',form('takeEnvelope',
  label('派单文件或办结回执 · JSON','<input type="file" name="envelope" accept=".json,application/json">')+
  hint('演练文件仅在本机读取。会先展示处理范围和变化。'),'核对协同文件'))
 function rail(v){
  const status=v?(v.ready?3:v.j.status==='new'?0:v.evidence.length?2:1):0
  return `<div class="ofWorkRail">${['派单','接单','处理凭证','回报','主管验收'].map((label,i)=>`<div class="${i===status?'current':i<status?'past':''}"><span>${i<status?'✓':P.pad(i+1)}</span><b>${label}</b></div>`).join('')}</div>`
 }
 page('handoff',()=>{
  const s=U.state,v=session(),jobs=s.jobs.filter(j=>R.active(j)).reverse()
  const j=jobs.find(j=>j.seq===+U.path[1])||jobs[0]
  const waiting=s.jobs.filter(j=>j.status==='done'&&!j.verified)
  const review=waiting.length?panel('等主管验收',waiting.map(j=>row('inspectJob:'+j.seq,'#'+j.seq+'　'+e(j.note),receiver(j)+' · 处理凭证 #'+j.proof,'验收')).join('')):''
  const inbox=panel('可交接的跟办单',jobs.map(rowFor).join('')||empty('暂无待接手事项。',go('dispatch','先派工 →','main')))
  const right=v?panel('接单副本',values([['基于','#'+v.base],['新增',s.rows.length-v.base+' 笔']])+
   actions(go('progress','切换回其他账套 ↗','flat'),btn('stopReceiving','退出跟办提示','flat'))):inbox
  return heading('跨岗交接',v?'接单副本　/　跟办 #'+v.job:'单机演练　/　离线往返',actions(go('dispatch:jobs','派工看板'),go('progress','进度与交接 ↗','flat')))+
   rail(v)+split(v?activity(v):review+(j?desk(j):panel('',empty('从待办创建跟办单，或选择已有派单文件。',go('todo','查看待办')))),right+loader(),'equal')
 })
 function receive(raw,local){
  const {j,isReply}=H.check(raw)
  P.must(!isReply&&U.scopes.includes(raw.scenario),'派工单状态有变化。')
  const parent=local?U.branch:null
  U.fork({scenario:raw.scenario,run:raw.run},'接单 #'+j.seq+' · '+O.staff[j.to]+' '+P.pad(U.bookCount+1))
  P.must(U.cache(':assigned',JSON.stringify({scene:raw.scenario,base:raw.base,job:j.seq,parent})),'接单副本已保留，空间不足，无法记录交接起点。')
  navigate(link(j.seq),false,false)
 }
 command('startJobCopy',([n])=>{
  const j=current(+n),raw=prepared(U.state,+n)
  ask('以'+receiver(j)+'的身份接单？',hint(e(j.note))+hint('另开独立副本。原账套保留，回执核对通过后再合并。'),'进入接单副本',()=>receive(raw,true))
 })
 command('jobTake',([n])=>{
  const j=current(+n)
  post('takeJob',{job:j.seq},j.card,link(j.seq),j.to)
 })
 submit('backJob',(f,[n])=>{
  const j=current(+n)
  post('finishJob',{job:j.seq,proof:f.n('proof')},j.card,link(j.seq),j.to)
 })
 function download(raw){
  const {j,isReply}=H.check(raw)
  Studio.download('曼斯塔-'+(isReply?'回执':'派单')+'-'+j.seq+'-'+O.staff[j.to]+'.json',JSON.stringify(raw),'application/json')
 }
 command('jobEnvelope',([n])=>download(prepared(U.state,+n)))
 const packet=v=>H.envelope(U.state,U.scenario,v.job,v.base)
 command('jobReply',()=>download(packet(session())))
 command('stopReceiving',()=>ask('退出本副本的跟办提示？',hint('已办凭证和副本都将保留。退出后无法从此副本生成专用回执，请先导出。'),'退出提示',()=>{U.cache(':assigned','');paint()}))
 U.returnJob=()=>{
  const v=session()
  if(!v||U.path[0]==='handoff')return ''
  return `<div class="ofCoachBack"><b>接单副本 #${v.job}　·　${receiptText(v)}</b>${go(link(v.job),v.ready?'核对回执 →':v.evidence.length?'提交回报 →':'返回交接 →','flat')}</div>`
 }
 function review(raw){
  const {isReply,j,result,original}=H.check(raw)
  P.must(U.scopes.includes(raw.scenario),'情境不存在。')
  const first=product(original.cards[j.card-1])+hint(e(j.note))+values([['派单号','#'+j.seq],['跟办人',receiver(j)],['起点','#'+raw.base]])
  if(!isReply)return ask('作为跟办人接手？',first+hint('以此文件建立独立接单副本，不变更现有账套。'),'创建接单副本',()=>receive(raw,false))
  const s=U.state
  let v
  try{v=H.combine(s,U.scenario,raw)}
  catch(err){
   return pane('未并入原账套',first+hint(e(err.message),true)+title('回执所含记录')+records(result.rows.slice(raw.base))+
    title('本账套后续记录')+(records(s.rows.slice(raw.base).slice(-10))||hint('无共同起点或无后续记录。'))+
    actions(go('progress','选择其他账套 →'),go('log','查凭证 ↗','flat')),'核对未通过　/　原进度不变')
  }
  const detail=first+hint('原账套「'+e(U.bookName())+'」已重算通过。'+(v.offset?'其他款批另有 '+v.offset+' 笔，以下编号已顺延。':''))+
   records(v.added)+pair('本次关联凭证','#'+v.finished.proof,'lime')+
   hint('仅追加本次受理和回报，主管验收需另行确认。')
  ask('并入这 '+v.added.length+' 笔凭证？',detail,'确认并入',()=>{
   P.must(s===U.state,'账套已切换，请重新核对。')
   U.accept(v.next,1,'handoff','已接回，等待主管验收。')
  })
 }
 U.reviewHandoff=review
 command('localReply',()=>{
  const v=session(),raw=packet(v)
  H.check(raw)
  U.restore(v.parent)
  navigate('handoff',false,false)
  review(raw)
 })
 submit('takeEnvelope',async(f,_,h)=>{
  const input=f.field('envelope').files[0]
  P.must(input&&input.size<=4000000,'请选择 4 MB 以内的本机派单或回执文件。')
  let data
  try{data=JSON.parse(await input.text())}catch{throw Error('文件格式有误，请使用工作台导出的协同文件。')}
  if(!h.isConnected)return
  review(data)
 })
})()
