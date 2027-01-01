(()=>{
 const U=OfficeUI,O=OfficeBook,D=OfficeData,P=OfficeProduct,B=SeasonBook
 const {one,all,money,sizes,e,btn,go,tag,ico,hint,actions,pair,values,split,title,panel,grid,heading,label,input,number,fee,select,area,form,row,empty,code,product,tabs,read,csv,formBox,page,command,submit,watch,toast,pane,ask,post,navigate,selected}=U

 function urgent(tasks){
  if(!tasks.length)return empty('这组工作已交付。',go('styles','查看款式档案','flat'))
  return tasks.map(t=>row('go:'+t.to,e(t.title),P.key(t.card)+'　/　'+O.roles[t.who]+'　'+e(t.detail),
   tag(t.late?'逾期 '+t.late+' 天':t.urgent?'优先':t.until?'D'+t.until:'办理',t.urgent?'hot':''))).join('')
 }
 function strip(c){
  const st=D.phase(c),p=c.production
  const route=['design','supply','plan','stock','content','orders','service','books']
  return `<div class="ofChain" style="--active:${st}" data-chain="${c.id}">
   ${go(D.link(c),product(c),'ofStyleButton')}
   <div class="ofNodes">${route.map((k,i)=>{
    const done=[c.sealed,!!c.purchase,!!p||c.stage==='inbound',!!p,c.listings.some(x=>x?.pushed),
     p?.orders.some(o=>o.status==='done'),p?.orders.some(o=>o.returns.length+o.exchanges.length),p?.closed][i]
    const action=(i<3||p||i===4&&c.sealed)?'go:'+k+':'+c.id:'routeInfo:'+c.id+':'+i
    return `<button data-of="${action}" class="${st===i?'now':done?'done':''}" aria-label="${e(c.d.name)} · ${D.steps[i]} · ${st===i?D.status(c):done?'已发生':'查看'}">
     <span>${st===i?'●':done?'✓':''}</span><small>${D.steps[i]}</small></button>`
   }).join('')}</div>
   ${go(D.link(c),e(D.status(c))+ico('next'),'ofState')}
  </div>`
 }
 command('routeInfo',([id,i])=>{
  const c=U.state.cards[id-1]
  pane(D.steps[i],product(c)+hint('当前为「'+D.status(c)+'」。此环节需先'+(i==='4'?'完成封样':'验收成衣')+'。')+go(D.link(c),D.card(c)[2]+' →','main'))
 })
 const stat=(to,name,value,small,mod='')=>go(to,`<span>${name} ${ico('next')}</span><b>${value}</b><small>${small}</small>`,'ofStat '+mod)
 function overview(){
  const s=U.state,ts=U.pendingTasks(s),hot=ts.filter(t=>t.urgent),risks=D.risks(s),t=D.totals(s.cards)
  const priority=hot[0]||ts[0]
  const selling=s.cards.filter(c=>c.production)
  const outstanding=t.receivable-t.payable
  const shortlist=s.cards.slice().sort((a,b)=>b.updated-a.updated)
  const selected=shortlist.find(c=>c.id===priority?.id)||shortlist[0]
  const emptyCompany=!t.batches
  const front=`<div class="ofShow">
    <div class="ofAbout"><div class="ofEyebrow"><i></i> 工作台　 /　${U.sceneLabels[U.scopes.indexOf(U.scenario)]}　 D${P.pad(s.day)}</div>
    <h2>${emptyCompany?'从一张款式单开始。':'今天的经营现场'}</h2>
    <p>${emptyCompany?'选择版型，建立第一张可排产的款式单。':`<b>${t.batches}</b> 个款批　<b>${t.orders}</b> 笔订单　<b>${hot.length}</b> 项优先处理`}</p>
    ${actions(go(emptyCompany?'new':'todo',emptyCompany?'建立首款　→':'办理待办　→','main'),!emptyCompany?go('new',ico('plus')+'建款','glass'):'',go('coach',ico('spark')+'经营带练','glass'),go('story',ico('play')+'一款全程','glass'),go('trails','实操路线 ↗','flat'))}</div>
    <div class="ofFrameShot" aria-hidden="true"><i></i><span></span></div>
    ${selected?go('chain:'+selected.id,`<small>最近关注　/　V${selected.rev}</small><b>${e(selected.d.name)}　${ico('next')}</b><span>${P.key(selected)}</span>`,'ofCaption'):''}
   </div>`
  const numbers=`<div class="ofStats">
    ${stat('daily','已结净销',money(t.net),t.sold+' 件 · 经营日报')}
    ${stat('analysis:all','已结贡献',money(t.contribution),'经营推演 · 含核准损耗',t.contribution>=0?'lime':'warm')}
    ${stat('stock','当前可售',t.free+' 件',t.locked+' 件锁库 · '+(t.quarantined?t.quarantined+' 件暂停':t.hold+' 件隔离'))}
    ${stat('cash','待收款',money(t.receivable),'待付 '+money(t.payable),t.receivable>s.policy.exposure?'warm':'')}
    ${stat('cash','净现金',money(t.cash),'未结净额 '+money(outstanding))}
   </div>`
  const map=panel('多款进度',s.cards.length?`<div class="ofChainBox">${shortlist.map(strip).join('')}</div>`:empty('创建款式后，这里会显示各部门进度。',go('new','新建款式','main')),actions(go('chain','一款全景 ↗','flat'),go('compare','对照方案 ↗','flat'),go('analysis:all','经营推演 ↗','flat'),go('plan','产能日历 ↗','flat')))
  const priorityPanel=panel('优先办理',urgent(ts.slice(0,4)),actions(go('control','查异常','flat'),go('dispatch','派工','flat'),go('todo','全部 '+ts.length+' 项 ↗','flat')))
  const view=panel('仓库实存',selling.length?`<div class="ofWarehouseMini">${B.depots.map((depot,i)=>{
   const free=selling.reduce((a,c)=>B.combine(a,OfficeQuality.free(c,i)),B.zero())
   return go('stock',`<div><b>${depot}</b><span>${B.sum(free)} 可售</span></div>
    <div class="ofRatio">${free.map((v,n)=>`<i style="--value:${100*v/Math.max(1,B.sum(free))}%" title="${sizes[n]} · ${v}"></i>`).join('')}</div>
    <div>${free.map((q,n)=>`<small>${sizes[n]}　${q}</small>`).join('')}</div>`,'ofBin')
  }).join('')}</div>`:empty('首批待入库。'),go('stock','库存流水 ↗','flat'))
  const warn=panel('经营提醒',risks.length?risks.slice(0,5).map(r=>row('go:'+r.to,r.name+'　'+e(r.label),r.detail)).join(''):empty('暂无达到阈值的提醒。'),btn('policy','预警阈值 ↗','flat'))
  const preview=emptyCompany?panel('建款指引',row('go:new','从版型开始','选择四种基础版型中的任意一种，设置颜色、用料与价格。')+row('go:scenario','接手已有业务','也可以从生产日或跨期售后开始。')):map
  return (U.returnLink?.()||'')+front+numbers+U.budgetNotice()+`<div class="ofOverview"><div>${preview+view}</div><div>${priorityPanel+warn}</div></div>`
 }
 page('home',overview)
 command('policy',()=>{
  const {low,due,exposure}=U.state.policy
  pane('预警阈值',hint('只调整本账套的经营提醒。价格审批、库存和收付规则不受影响。')+
   form('policy',number('有配码的可售量低于 · 件','low',low)+number('距承诺交付日不超过 · 天','due',due)+fee('各批待收超过','exposure',exposure),'保存并刷新'))
 })
 submit('policy',f=>post('policy',{low:f.n('low'),due:f.n('due'),exposure:f.amount('exposure')},0))
 function scenario(){
  const local=U.fresh()
  const paths=[
   ['多款交班','6 个款批 · 120 条前序凭证','看排程冲突、分仓发货和平台回执。','接手D05'],
   ['空白建款','从第 1 天开始','建自己的款号，完成样衣、采购、入库、上新和回款。','开始建款'],
   ['跨期退货','已封账 · 第 2 期','受理顾客退件。核对补扣及退回成本，保留封存期数据。','办理退货'],
   ['跨期换码','已封账 · 第 2 期','预留新码，验收旧件，再补发。只核对新增运费。','办理换码'],
   ['一款全程','两期封账 · 54 笔凭证','回放从初样退修到跨期退款的过程，随时另开副本。','查看经营结果'],
   ['评价改版','已收到一条试穿反馈','复核客服答复，再按胸围偏紧的反馈派生新版样衣。','接手评价'],
   ['批次追溯','首批成衣发现异常','暂停可售，按到料单查两仓存量和已发订单，抽检后放行。','接手质量单'],
   ['产销复盘','两场决策 · 一笔退货','从已结订单回查签发依据，对比预期和结果，决定下次备货条件。','查看复盘'],
   ['封样变更','胸围改版 · 五岗核对','M 码胸围放宽 4 cm，核对原版在制品、旧版库存和在售资料的去向。','核对变更'],
   ['验布标准','面料缩水 · 退供与复验','一卷主料因缩水被退回。回放新标准的误拦风险，用补料验证试行结果。','回放验布'],
   ['团体订货','云纹外套 · 24 件分两批','从客户批版到现货锁定，或改为专批生产，按两次实物验收核账期。','接手报价'],
   ['门店试穿','本店缺码 · 跨仓发货','试穿后由顾客选仓，线上同步扣减。两位顾客分别同意和拒绝回访。','查看试穿'],
   ['素材复盘','两版投放 · 5 笔原单','比较点击、退货和已结贡献。另有一单未确认投放来源。','核对投放'],
   ['布卷去向','两缸三卷 · 5 笔订单','从色差反馈追到裁剪扎号。按卷、按缸对照，查清待发包裹还有哪件没绑定。','追查色差'],
   ['反馈对照','两批两渠道 · 20 笔签收','对比扣位、胸围、材质和袖长反馈，分清该先查批次、版型还是商品说明。','对照线索'],
   ['新品回验','云纹外套 V2 · 换料改版','从旧版胸围反馈、同料缩水记录，建立新版的实测与试穿清单。','核对新样'],
   ['外发延期','绣片晚两天 · 8 件在外','比较顺延、分批交回、转外协和厂内换线。查可用产能，复核交回时间。','重排交期']
  ]
  return heading('从哪一步开工','本机模拟　/　独立账套',go('progress','进度与交接','flat'))+
   panel('',paths.map(([t,a,b,title],i)=>{
    const id=U.scopes[i],here=U.scenario===id
    return `<div class="ofScenario"><span>${P.pad(i+1)}</span><div><h3>${t} ${here?tag('当前','lime'):''}</h3><b>${a}</b><p>${b}</p></div>
     ${local?btn('newScene:'+id,title+' →',i===1?'main':''):`<a target="_blank" rel="noopener" class="ofBtn" href="#office/start/${id}">新页打开 ↗</a>`}</div>`
   }).join('')+hint(local?'示例为临时预览。首次办理后将保留在当前标签页。':'当前页已有记录。其他情境会在独立标签页打开，保留原进度。'))+
    panel('已有演练',row('go:trails','实操路线','按凭证检查办理进度，随时回到原单。')+row('go:story','一款全程','从返修补料到跨期退款，任选一笔开始接手。')+row('go:tools','整款、续单与岗位练习','查看原演示进度、岗位待办与工具入口。'))
 }
 page('scenario',scenario)
 const peers=by=>O.roles.slice(0,11).map((r,i)=>[i,O.role(i)]).filter(([k])=>k!==by)
 const me=()=>U.user<0||U.user>10?1:U.user
 const R=OfficeRouting
 const jobKey=(c,key)=>U.state.jobs.find(j=>j.card===c.id&&key===j.job&&R.active(j))
 const jobLink=j=>{const [area,k]=j.job.split('/');return area+':'+j.card+(Number(k)?':'+k:'')}
 const jobTask=j=>U.pendingTasks().find(t=>t.id===j.card&&t.job===j.job)
 const stamp=j=>j.status==='cancelled'?tag('已撤回'):j.status==='done'?tag(j.verified?'已验收':'已回报','lime'):j.due<U.state.day?tag('逾期 '+(U.state.day-j.due)+' 天','hot'):tag(j.status==='new'?'待接单':'跟办中')
 const jobRow=j=>row('job:'+j.seq,'#'+j.seq+'　'+e(j.note),code(U.state.cards[j.card-1])+'　'+O.role(j.to)+'　D'+j.due,stamp(j))
 function jobDetail([n]){
  const s=U.state,j=s.jobs.find(v=>v.seq===+n),c=s.cards[j.card-1],task=jobTask(j)
  let body=product(c)+values([['负责人',O.role(j.to)],['时限','D'+j.due],['进度',stamp(j)]])+hint(e(j.note))
  body+=actions(btn('proof:'+j.seq,'原派工单 ↗','flat'),btn('memo:'+j.card+':'+j.seq,'留言','flat'))
  if(j.history)body+=j.history.map(v=>row('proof:'+v.seq,'退回凭证 #'+v.proof,e(v.reason))).join('')
  if(j.status==='cancelled')body+=row('proof:'+j.audit,'已撤回跟办',e(j.comment))
  else if(j.status==='done')body+=row('proof:'+j.proof,'处理凭证 #'+j.proof,e(s.rows[j.proof-1].label))+
    (j.verified?row('proof:'+j.audit,'主管已验收',e(j.comment)):actions(btn('inspectJob:'+j.seq,'复核回报 →','main')))
  else{
   body+=row('go:'+jobLink(j),task?e(task.title):'查看原业务',task?e(task.detail):'此事项已不在当前队列，请核对办理凭证。')
   if(j.status==='new')body+=actions(btn('takeJob:'+j.seq,O.staff[j.to]+'接单','main'))
   else{
    const docs=R.evidence(s,j)
    body+=docs.length?form('finishJob:'+j.seq,select('关联处理凭证','proof',docs.map(r=>[r.seq,'#'+r.seq+'　'+r.label+'　'+O.staff[r.by]])),'凭证回报'):hint('请先办理原任务。可用凭证将按批次、环节和关联单号匹配。')
   }
   body+=actions(go('handoff:'+j.seq,'跨岗交接 ↗','flat'),btn('retireJob:'+j.seq,'撤回跟办','flat'))
   body+=`<details class="ofDetails"><summary>转交同事</summary>${form('giveJob:'+j.seq,select('转交给','to',peers(j.to))+area('原因','note','','2'),'确认转交')}</details>`
  }
  pane('跟办 #'+n,body,'业务交接　/　'+code(c))
 }
 command('job',jobDetail)
 function actJob(n,op,more={}){
  const j=U.state.jobs.find(v=>v.seq===+n)
  post(op,{job:j.seq,...more},j.card,'todo:jobs',j.to)
 }
 command('takeJob',([n])=>actJob(n,'takeJob'))
 submit('finishJob',(f,[n])=>actJob(n,'finishJob',{proof:f.n('proof')}))
 submit('giveJob',(f,[n])=>actJob(n,'giveJob',{to:f.n('to'),note:f.v('note')}))
 command('assign',([id,key])=>{
  const s=U.state,t=U.pendingTasks(s).find(a=>a.id===+id&&a.job===key)
  P.must(t,'该任务已处理。')
  pane('指派跟办',product(t.card)+hint(e(t.detail))+form('assign:'+id+':'+key,
   grid(select('跟办同事','to',peers(1),t.who===12?9:t.who===1?0:t.who)+number('最晚营业日','due',Math.max(s.day,t.until||s.day+1)))+
   area('交接说明','note',t.title,2)+hint('跟办人可协调其他岗位。实际业务仍由原岗位经办。'),'发出派工单'),'经营主管　/　'+e(t.title))
 })
 submit('assign',(f,[id,job])=>post('assign',{job,to:f.n('to'),due:f.n('due'),note:f.v('note')},+id,'todo:jobs'))
 let todoText='',roleFilter='auto'
 U.onSwitch.push(()=>{todoText='';roleFilter='auto';hits=[];logMax=40})
 function tasks(){
  const s=U.state,mode=U.path[1]||'all',team=U.pendingTasks(s),busy=s.jobs.filter(j=>R.active(j))
  const bar=tabs([['all','待办 '+team.length],['hot','优先 '+team.filter(t=>t.urgent).length],['jobs','跟办 '+busy.length],['alerts','提醒 '+D.risks(s).length]],mode,'go:todo')
  const fields=grid(input('筛选','q',todoText,'','placeholder="款号、任务或人名"')+select('办理岗','role',[['auto','当前 · '+U.roleName()],[-1,'查看所有岗位'],...O.roles.map((v,i)=>[i,O.role(i)])],roleFilter))
  return heading('从这里接手','营业日 D'+P.pad(s.day)+'　/　'+U.roleName(),actions(btn('notes',ico('bell')+'交接消息'),btn('role','换岗'),go('handoff','跨岗交接'),go('dispatch','协同派工 →','main')))+bar+
   U.budgetNotice()+(mode==='alerts'?panel('预警',D.risks(s).map(r=>row('go:'+r.to,r.name+' · '+e(r.label),e(r.detail))).join('')||empty('暂时没有异常。'),btn('policy','预警阈值 ↗','flat')):
   panel('',form('filterTasks',fields,'','todoSearch')+'<div class="ofTaskList"></div>'))
 }
 page('todo',tasks)
 submit('filterTasks',()=>one('.ofTaskList button')?.click())
 watch('todoSearch',(f,host)=>{
  const s=U.state,area=one('.ofTaskList',host.parentElement)
  roleFilter=f.v('role');todoText=f.v('q')
  const target=roleFilter==='auto'?U.user:Number(roleFilter)
  const match=(who,id,txt)=>(target<0||who===target)&&[code(s.cards[id-1]),s.cards[id-1].d.name,O.role(who),txt].join(' ').toLowerCase().includes(todoText.toLowerCase())
  let body=''
  const pending=s.jobs.filter(j=>match(j.to,j.card,j.note)).reverse()
  if(U.path[1]==='jobs')body=pending.map(jobRow).join('')
  else{
   body=pending.filter(j=>R.active(j)).map(jobRow).join('')
   body+=U.pendingTasks(s).filter(t=>match(t.who,t.id,t.title+' '+t.detail)&&(U.path[1]!=='hot'||t.urgent)).map(t=>{
    const j=jobKey(t.card,t.job)
    const tool=t.direct?tag('原单办理','sky'):j?btn('job:'+j.seq,'跟办 #'+j.seq,'flat'):btn('assign:'+t.id+':'+t.job,'派工','flat')
    return `<div class="ofTask">${urgent([t])}${tool}</div>`
   }).join('')
  }
  area.innerHTML=body||empty(U.path[1]==='jobs'?'没有匹配的派工单。':'本组暂时没有待办。',btn('clearFilter','查看全部待办'))
 })
 command('clearFilter',()=>{roleFilter='-1';todoText='';navigate('todo')})
 const noteRow=v=>row('note:'+v.seq,O.staff[v.by]+' → '+O.staff[v.to]+'　'+e(v.note),code(U.state.cards[v.card-1])+'　'+(v.order?'订单留言':'交接 #'+v.seq),tag(v.seen?'已读':'待签收',v.seen?'':'lime'))
 command('notes',([mode='mine'])=>{
  const s=U.state,to=U.user,list=s.notes.slice().reverse().filter(v=>mode==='all'||to<0||v.to===to||v.by===to)
  pane('交接消息',actions(btn('notes',U.roleName(),mode==='mine'?'chosen':''),btn('notes:all','所有往来',mode==='all'?'chosen':''),s.cards.length?btn('memo','发留言','main'):'')+(list.map(noteRow).join('')||empty('未收到交接消息。')),'工作台　/　'+list.length+' 条')
 })
 command('note',([n])=>{
  const s=U.state,v=s.notes.find(v=>v.seq===+n),c=s.cards[v.card-1]
  pane('交接 #'+n,product(c)+hint(e(v.note))+actions(!v.seen?btn('ack:'+n,'以'+O.staff[v.to]+'签收','main'):tag('已签收','lime'),
   v.order?go('order:'+c.id+':'+v.order,'订单与对话 ↗'):btn('memo:'+c.id+':'+n+':'+v.by,'回复'),
   v.target?btn('proof:'+v.target,'关联凭证 #'+v.target,'flat'):'',go(D.link(c),'打开业务 ↗','flat'))+row('notes','所有消息'),'来自 '+O.role(v.by)+'　→　'+O.role(v.to))
 })
 command('ack',([n])=>{
  const note=U.state.notes.find(v=>v.seq===+n)
  post('ack',{n:+n},note.card,U.where(),note.to)
 })
 command('memo',([id,n='0',to])=>{
  const s=U.state,ref=s.rows[+n-1],c=s.cards[+id-1]||selected()||s.cards[0],sender=to&&ref?s.notes.find(r=>r.seq===+n)?.to:me()
  pane('交接留言',form('memo:'+n+':'+sender,
   (ref?product(c)+hint('#'+n+'　'+e(ref.label)+'　'+e(ref.detail)):select('业务款批','id',s.cards.map(x=>[x.id,code(x)+'　'+x.d.name]),c.id))+
   select('收件人','to',peers(sender),to)+area('交接事项','note'),'发送本机留言'),'发件人　/　'+O.role(sender))
 })
 submit('memo',(f,[n,who])=>post('memo',{to:f.n('to'),note:f.v('note'),target:+n},+n?U.state.rows[n-1].id:f.n('id'),U.where(),+who))
 const line=r=>'#'+P.pad(r.seq,3)+'　D'+P.pad(r.day)+'　'+(r.id?code(U.state.cards[r.id-1]):'全公司')
 const historyRow=r=>row('proof:'+r.seq,e(r.label)+'　'+tag(O.roles[r.by]),line(r)+'　'+e(r.detail),O.staff[r.by])
 function historyMatch(f){
  const s=U.state,needle=f.v('query').toLowerCase()
  return s.rows.filter(r=>(!f.n('card')||r.id===f.n('card'))&&(!f.n('role')||r.by+1===f.n('role'))&&
   [O.role(r.by),line(r),r.label,r.detail,r.id?s.cards[r.id-1].d.name:''].join(' ').toLowerCase().includes(needle)).reverse()
 }
 const chooseCard=i=>select('款批','card',[[0,'所有款批'],...U.state.cards.map(c=>[c.id,code(c)+' · '+c.d.name])],i)
 let logMax=40
 function logPage(){
  const s=U.state
  logMax=40
  return heading('凭证与变动','全公司　/　'+s.rows.length+' 笔业务',actions(btn('extract',ico('save')+'导出清单'),s.rows.length?btn('clock:'+s.rows.length,'经营回放','main'):''))+
   panel('',form('findDoc',grid(input('检索原始业务','query','','','placeholder="动作、凭证、单号"')+chooseCard(U.path[1])+select('经办人','role',[[0,'所有岗位'],...O.roles.map((_,i)=>[i+1,O.role(i)])]),3)+'<div class="ofReceipts"></div>','','history'))
 }
 page('log',logPage)
 const renderLog=f=>{
  const matched=historyMatch(f)
  one('.ofReceipts',f.form).innerHTML=hint('共 '+matched.length+' 笔')+matched.slice(0,logMax).map(historyRow).join('')+
   (matched.length>logMax?actions(btn('moreLog','再看 40 笔')):'')
 }
 watch('history',f=>{logMax=40;renderLog(f)})
 command('moreLog',()=>{logMax+=40;renderLog(read(formBox()))})
 submit('findDoc',()=>one('.ofReceipts button')?.click())
 command('extract',()=>csv('凭证清单',[
  ['凭证','营业日','款批','岗位','经办人','动作','明细'],
  ...historyMatch(read(formBox())).map(r=>[r.seq,r.day,r.id?code(U.state.cards[r.id-1]):'',O.roles[r.by],O.staff[r.by],r.label,r.detail])]))
 function proof([n]){
  const s=U.state,r=s.rows[n-1],event=s.events[n-1],c=s.cards[r.id-1]
  P.must(r,'无此凭证。')
  const peer=c?s.rows.filter(x=>x.id===r.id):s.rows,index=peer.indexOf(r)
  const moves=[peer[index-1],peer[index+1]]
  const next=event.d.id&&c?.refs[event.d.id-1]&&[...Object.keys(OfficeVoice.signature),'lock','amend','ship','sign','pick','unpick','custSign','ask','custSwap','void','claim','exchange','refund','take','delay','locate','bill','confirm','timeout','bounce','reship','swapSign','message'].includes(event.op)
  const j=s.jobs.find(j=>j.seq===+n||j.proof===+n)
  const refs=s.notes.filter(v=>v.target===r.seq)
  pane(e(r.label),(c?product(c):'')+values([['营业日','D'+r.day],['经办',O.role(r.by)]])+
   `<blockquote>${e(r.detail)}</blockquote>`+
   actions(next?go('order:'+r.id+':'+event.d.id,'订单 ↗','main'):c?go(D.link(c),'回到业务 ↗','main'):'',
    c?btn('memo:'+c.id+':'+n,'留交接消息'):'',go('story:here:'+n,'动态回放','flat'),btn('clock:'+n,'看此刻经营数字','flat'))+
   (j?jobRow(j):'')+refs.map(noteRow).join('')+
   `<details class="ofDetails"><summary>原始单据字段</summary><pre>${e(JSON.stringify(event.d,null,2))}</pre></details>`+
   actions(...moves.map((v,i)=>v?btn('proof:'+v.seq,(i?'下一笔':'上一笔')+'　#'+v.seq):''),go('log:'+(r.id||0),'凭证清单','flat')),line(r)+'　/　本机模拟')
 }
 command('proof',proof)
 const historyPlayers=new WeakMap()
 function snapshot(form,n){
  const s=U.state,r=s.rows[n-1]
  if(!historyPlayers.has(form))historyPlayers.set(form,D.timeline(s))
  const a=historyPlayers.get(form)(n),current=r?.id?a.product:null,until=O.resumeAt(s,n)
  return title(r?'#'+n+'　'+e(r.label):'开业前',tag('D'+P.pad(a.day)))+
   (current?product(current)+hint(e(r.detail)+'　·　'+O.role(r.by)):hint(r?e(r.detail):'空账，尚未登记首款。'))+
   values([['款批',a.batches],['订单',a.orders],['可售',a.free+' 件'],['锁库',a.locked+' 件'],['净销',money(a.net)],['现金',money(a.cash)]])+
   (until===n?'':hint('此处为整组办理中的一笔。下载和接手将包含本组全部记录，截止到 #'+until+'。'))+
   actions(n?btn('proof:'+n,'看原始凭证','flat'):'',btn('snap:'+n,until===n?'下载此刻的进度':'下载整组进度'),btn('branchAt:'+n,'由此接手','main'))
 }
 command('clock',([n])=>{
  pane('按凭证回放',hint('拖动时间线，逐笔重算当时的全公司状态。可将选中的节点另存为新的推演起点。')+
   form('timeTravel',`<input aria-label="回放到第几笔" type="range" min="0" max="${U.state.events.length}" value="${+n}" name="point">`+
    actions(btn('moveTime:-1','上一笔'),btn('moveTime:1','下一笔'))+'<div class="ofSnap"></div>','','timeTravel'),'经营时间线　/　只读')
 })
 watch('timeTravel',(f,h)=>{one('.ofSnap',h).innerHTML=snapshot(h,f.n('point'))})
 command('moveTime',([dir])=>{
  const f=formBox()
  f.elements.point.stepUp(+dir);U.update(f)
 })
 submit('timeTravel',()=>{})
 function saveAt(n){
  n=O.resumeAt(U.state,n)
  const raw={scenario:U.scenario,run:O.file(U.state,n)}
  Studio.download('曼斯塔-多款经营-'+n+'笔.json',JSON.stringify(raw),'application/json')
 }
 command('snap',([n])=>saveAt(+n))
 command('save',()=>saveAt(U.state.events.length))
 function transferPage(){
  const s=U.state,fresh=U.fresh()
  const branches=panel('本页账套',U.archives().map(({name,n,current,scenario},i)=>current?
   pair(e(name)+'　·　'+n+' 笔',tag('正在办理','lime')):row('restore:'+i,e(name),n===null?'暂不可用':U.sceneLabels[U.scopes.indexOf(scenario)]+'　/　'+n+' 笔','打开')).join('')+
   hint('账套各自保留款式、订单、待办和交接进度。分支从某一笔开始独立推演，原账套保留不变。'),
   actions(btn('renameBook','改名','flat'),go('compare:books','对照经营结果 ↗','flat'),btn('branchAt:'+s.events.length,'另开副本 ↗','flat')))
  return heading('把这一班交给同事','本机演练　/　进度文件',actions(go('handoff','派单与接回'),go('scenario','更换情境','flat')))+
   split(panel('本班交接',values([['当前营业日','D'+s.day],['已办',s.events.length+' 笔'],['业务款批',s.cards.length],['下一班待办',U.pendingTasks(s).length]])+
    hint('文件含本账套的款式、订单、收付、交接留言及处理记录。接班时会逐笔重放核对。其他演示区和未提交的草稿独立保留。')+actions(btn('save',ico('save')+'下载当前账套','main'),btn('saveBundle','备份全部 '+U.bookCount+' 个账套'),s.rows.length?btn('clock:'+s.rows.length,'选择其他起点'):''))+
    panel('交班清单',s.jobs.filter(j=>R.active(j)).map(jobRow).join('')||urgent(U.pendingTasks(s).slice(0,4)),go('todo','所有待办 ↗','flat')),
    branches+panel('接手另一班',form('loadOffice',label('单账套或全部备份 · JSON','<input type="file" name="raw" accept=".json,application/json">')+hint(fresh?'先核对款式与笔数，确认后接手临时预览。':'在新账套接手，保留本页其他进度。'),'预览交接文件'))+
    panel('保存范围',hint('进度只在本标签页内保留。关闭前请备份全部账套，换浏览器时用同版网页接手。备份不含未提交草稿、购物袋和所选岗位。')+go('tools','整款、续单和岗位进度 ↗','flat')))
 }
 command('restore',([i])=>U.restore(+i))
 command('branchAt',([n,origin])=>{
  const example=origin==='example'
  const source=example?OfficeCases.make('journey'):U.state
  const asked=+n
  n=O.resumeAt(source,asked)
  const r=source.rows[n-1]
  const name=(example?'全程':'分支')+' '+U.bookCount+' · 第 '+n+' 笔'
  pane('从此刻开始办理',(asked===n?'':hint('所选凭证属于整组业务，将在 #'+n+' 整组办完后接手。'))+(r?pair('凭证 #'+n+'　·　D'+r.day,e(r.label))+hint(e(r.detail)):hint('新建空白账套。'))+
   form('fork:'+n+':'+(example?'example':'here'),input('新账套名称','name',name,'','maxlength="38"')+
    hint('仅复制到此笔为止的全公司凭证。原进度保留在「进度与交接」，可随时切回。'),'创建并接手'),'经营推演　/　另开分支')
 })
 submit('fork',(f,[n,origin])=>{
  const example=origin==='example'
  const source=example?OfficeCases.make('journey'):U.state
  const run=O.file(source,O.resumeAt(source,+n))
  U.fork({scenario:example?'journey':U.scenario,run},f.v('name'))
 })
 command('renameBook',()=>{
  pane('给当前账套改名',form('bookName',input('名称','name',U.bookName(),'','maxlength="38"')+
   hint('更改名称不会影响凭证和其他账套。'),'保存名称'))
 })
 submit('bookName',f=>U.renameBook(f.v('name')))
 command('saveBundle',()=>{
  const raw=U.bundle(),items=U.checkBundle(raw)
  const n=items.reduce((a,b)=>a+b.n,0)
  Studio.download('曼斯塔-全量备份-'+items.length+'套-'+n+'笔.json',JSON.stringify(raw),'application/json')
  toast(items.length+' 个账套已逐笔核对，请保管下载文件。')
 })
 const sources=new WeakMap()
 function openBundle(raw){
  const boxes=U.checkBundle(raw)
  const active=boxes[raw.index]
  const host=pane('核对多账套备份',
   values([['账套',boxes.length+' 个'],['凭证',boxes.reduce((a,b)=>a+b.n,0)+' 笔']])+
   hint('已逐笔重放。'+(U.fresh()?'接手后将替换本页临时示例。':'保留当前账套，追加新进度。相同情境和凭证会定位到已有账套。'))+
   form('bookRestore',select('接手范围','only',[[-1,'全部 · 返回「'+active.name+'」'],...boxes.map((b,i)=>[i,'仅「'+b.name+'」　'+b.n+' 笔'])],-1),'确认接手')+
   boxes.map((v,i)=>panel(e(v.name),values([['营业日','D'+v.day],['凭证',v.n+' 笔'],['业务款批',v.cards+' 批'],['待办',v.jobs+' 项']]),tag(i===raw.index?'原选中':U.sceneLabels[U.scopes.indexOf(v.scenario)],i===raw.index?'lime':''))).join(''),
   '本机演练　/　进度与交接')
  sources.set(one('form',host),raw)
 }
 submit('bookRestore',(f,_,host)=>U.restoreBundle(sources.get(host),Number(f.v('only'))))
 page('progress',transferPage)
 submit('loadOffice',async(f,_,host)=>{
  const file=f.field('raw').files[0]
  P.must(file&&file.size<20000000,'请选择小于 20 MB 的本机交接文件。')
  let raw
  try{raw=JSON.parse(await file.text())}catch{throw Error('无法识别文件，请选取经营工作台导出的 JSON。')}
  if(!host.isConnected)return
  if(raw?.format===OfficeHandoff.format)return U.reviewHandoff(raw)
  if(raw?.format==='mngata-books-1')return openBundle(raw)
  P.must(P.keys(raw,'scenario run')&&U.scopes.includes(raw.scenario),'请使用多款经营交接文件。')
  const check=O.replay(raw.run)
  if(!host.isConnected)return
  ask('接手此账套？',values([['进度','D'+check.day],['凭证',check.events.length+' 笔'],['款批',check.cards.length],['待办',D.tasks(check).length]])+
   hint(check.cards.slice(0,6).map(c=>e(c.d.name)+'　'+code(c)).join('　/　')||'空白账套')+hint(U.fresh()?'已逐笔校验。接手后会替换当前的临时预览。':'已逐笔校验。接手时将创建独立账套。'),'确认接手',()=>U.fresh()?U.importFile(raw):U.fork(raw,'交接 · '+check.events.length+' 笔 / '+U.bookCount))
 })
 function legacy(){
  const other=StationDesk.pendingJobs(),hands=RunDesk.cycles()
  const run=panel('固定款专项演练',
   row('go:chain','一款全景','从当前款批进入六个业务环节，核对原单与待办。')+
   row('go:checklist','跨账套实操复盘','查看每条练习的凭证、经办岗位和下一步。')+
   row('go:trails','多款实操路线','在当前账套跟办任务，凭证自动核对。')+
   row('legacy:run','一款到底','云纹外套 · 首单 240 件，贯穿九个环节。',RunDesk.started()?tag('接续','lime'):tag('从头'))+
   row('legacy:season','季度续单','双仓调拨、跨期退换、损益还原。',hands.length?hands.length+' 个批次':'情境库')+
   row('legacy:station','岗位实操','十八部门，九套系统。',StationBook.all.size+' 项')+
   row('legacy:shift','交接班','按目标编排的四个班次。')+
   row('legacy:save','整机进度','接手之前保存的整款和岗位文件。'))
  const list=panel('岗位协作单',other.map((j,i)=>row('pending:'+i,e(j.subject),e(j.owner)+'　'+e(j.next),tag(e(j.status),j.risk?'hot':''))).join('')||empty('暂无未办协作单。',btn('legacy:station','进入练习')))
  const ai=U.studioLinks()
  return heading('按岗位练一遍','其他演练区　/　原有进度',btn('spot','搜索 '+StationBook.all.size+' 项任务','main'))+split(run,ai+list)
 }
 page('tools',legacy)
 command('pending',([i])=>{
  const item=StationDesk.pendingJobs()[i]
  const back=()=>U.open('tools')
  if(item)U.leave(()=>StationDesk.openPending(item,back))
 })
 command('legacy',([area,id])=>U.leave(()=>{
  if(dialog.open)dialog.close()
  if(area==='run')RunDesk.hub()
  if(area==='season')SeasonDesk.open()
  if(area==='station')StationDesk.show('work',id)
  if(area==='shift')StationDesk.show('shift')
  if(area==='save')StationDesk.progress()
 }))
 command('tool',([i])=>U.leave(()=>{
  if(dialog.open)dialog.close()
  openTool(+i)
  history.replaceState(null,'','#bench')
  document.getElementById('bench').scrollIntoView({block:'start'})
 }))
 let hits=[]
 function searchIndex(){
  const s=U.state
  return [
   ...[...U.areas,['checklist','实操复盘 · 跨账套核验凭证与练习进度'],['balance','双仓调拨 · 根据尺码需求分货与收货'],['daily','经营日报 · 净销和现金变动'],['live','直播试卖 · 多人下单与咨询'],['handoff','跨岗交接 · 派单与接回'],['floor','车间裁剪 · 扎单、外发与报工'],['delay','外发延期 · 分批交回、转外协和换线'],['tryout','新品回验 · 参考版型、换料与试穿'],['signals','反馈对照 · 批次、版型、渠道与样本量'],['rolls','布卷去向 · 染缸、扎单、包裹与原订单'],['remnant','裁床实耗与余布 · 染缸、裁损与领用'],['making','工序工时 · 人力、瓶颈与排期'],['making:0:cloth','逐卷验布 · 染缸、缩水和退供'],['traffic','素材复盘 · 投放来源与千次曝光贡献'],['retail','门店试穿 · 跨仓发货与回访'],['group','团体订货 · 客户批版与分批交付'],['chain','一款全景 · 款批经营链路与原单'],['standards','验布标准 · 新规试行与错单回放'],['exit','库存处置 · 季末折价、调仓与退件复售'],['recovery','供货差异与索赔 · 退供、核销和改善'],['revision','封样变更 · 版房会签与旧版分流'],['season','上市波段 · 系列配色与联合排产'],['control','经营异常 · 受影响的订单和款批'],['memory','经营记忆 · 活动偏差复盘与复用'],['cause','售后追因 · 订单贡献、工票与改进单'],['horizon','13 周现金预测 · 收款账期与资金预留'],['research','市场洞察 · 选词与标题试验'],['research:0:peers','竞品对比 · 价格带'],['trails','实操路线 · 凭证验收'],['supplier','工厂协同 · 委托交期补料'],['tracking','运单物流追踪 · 识别面单'],['coach','经营带练 · 逐步办理与结账推演'],['dispatch','协同派工 · 跟办分发'],['new','新建款式'],['compare','经营对照 · 方案比较'],['promo','渠道活动 · 促销'],['consult','售前咨询'],['media','分镜短片 · 展播'],['trace','批次追溯 · 质量暂停'],['progress','进度交接'],['scenario','切换情境'],['analysis','经营推演'],['intake','模拟单据交换'],['erp','ERP 分页对单 · 聚水潭合成示例、漏页和退款回查'],['tools','原型演练']].map(([k,v])=>['go:'+k,v,'工作台']),
   ['studySet','接班练习 · 分组选题与导出','四组中途接手练习'],
   ...U.training.flatMap(v=>[
    ['go:trails:'+v.key,v.name+' · '+v.title,'实操路线',v.description+' '+v.steps.map(a=>a.what).join(' ')],
    ['go:story:'+v.key,'示范 · '+v.name,v.title,v.description]]),
   ...s.cards.flatMap(c=>OfficeExit.all(c).map(x=>['go:'+OfficeExit.route(c,x),OfficeExit.ref(x)+' · '+code(c),OfficeExit.paths[x.choice]])),
   ...s.cards.flatMap(c=>OfficeRecovery.all(c).map(x=>['go:'+OfficeRecovery.route(c,x),OfficeRecovery.ref(x)+' · '+code(c),OfficeRecovery.progress(x)])),
   ...OfficeRevision.all(s).map(x=>['go:'+OfficeRevision.route(x),OfficeRevision.ref(x)+' · '+x.code,'封样变更']),
   ...OfficeRetail.rows(s).map(({v,c})=>['go:'+OfficeRetail.route(c,v),OfficeRetail.ref(v)+' · '+OfficeRetail.places[v.site],code(c)+' · '+OfficeRetail.consent(s,v)]),
   ...OfficeGroup.list(s).map(x=>['go:'+OfficeGroup.route(x),OfficeGroup.ref(x)+' · '+OfficeGroup.customers[x.input.customer],OfficeGroup.status(s,x)]),
   ...OfficeStandards.all(s).map(x=>['go:'+OfficeStandards.route(x),OfficeStandards.ref(x)+' · '+code(s.cards[x.card-1]),'验布标准']),
   ...OfficeSeason.list(s).map(x=>['go:'+OfficeSeason.route(x),OfficeSeason.ref(x)+' · '+x.input.name,'上市波段 · '+x.model.qty+' 件']),
   ...OfficeBalance.lines(s).map(({c,m,n})=>['move:'+c.id+':'+n,m.ref+'　调拨单',code(c)+' · '+D.moveStatus(m),B.mix(m.lots)]),
   ...D.allBills(s).map(({c,d,n,label})=>['go:cash:'+c.id+':'+n,d.ref+' · 收付核销',code(c)+' · '+label,c.production.cash.rows.filter(r=>r.ref===d.ref).map(r=>r.serial).join(' ')]),
   ...s.cards.flatMap(c=>c.shows.map(v=>['go:live:'+c.id+':report:'+v.seq,OfficeBroadcast.formats[v.scene]+' · 试卖记录',code(c)+' · '+B.stores[v.store][0]])),
   ...s.cards.flatMap(c=>(c.room?.ties||[]).filter(t=>t.no).map(t=>['go:floor:'+c.id+':'+t.no,t.serial+'　'+OfficeWorkshop.label(t),code(c)+' · '+OfficeWorkshop.status(t)])),
   ...OfficeCarrier.list(s).map(({c,o,w})=>['go:tracking:'+c.id+':'+w.serial,w.serial+' · '+OfficeCarrier.names[w.state],O.refOf(c,o.id)+'　'+OfficeCarrier.fleets[w.carrier][0]]),
   ...s.jobs.map(j=>['job:'+j.seq,'跟办 #'+j.seq+'　'+j.note,O.role(j.to)+' · '+code(s.cards[j.card-1])]),
   ...s.cards.map(c=>['go:design:'+c.id,c.d.name+'　'+code(c),D.status(c),sizes.map((_,i)=>P.sku(c,i)).join(' ')+' '+P.colors[c.d.tone][0]]),
   ...D.allOrders(s).map(({c,o,ref,label})=>['go:order:'+c.id+':'+o.id,ref.ref+'　'+o.ref,label+' · '+code(c),c.d.name]),
   ...s.cards.filter(c=>c.po).flatMap(c=>[['go:supplier:'+c.id,c.po.ref,code(c)+' · '+c.purchase.vendor.name],...c.po.docs.map(v=>['go:supplier:'+c.id,v.roll,'发货通知 · '+OfficePartner.states[v.state]])]),
   ...s.cards.flatMap(c=>(c.bolts||[]).map(x=>['go:rolls:'+c.id+':'+x.arrival+':dye',x.dye+' · '+x.roll,code(c)+' · 布卷去向'])),
   ...s.cards.flatMap(c=>c.rolls.map(roll=>['go:'+(c.production?'trace:':'supply:')+c.id,roll+' · 到料单',c.purchase.vendor.name+' · '+code(c)])),
   ...s.cards.flatMap(c=>c.promos.map(p=>['go:promo:'+c.id+':'+p.id,p.name,code(c)+' · '+B.stores[p.store][0]])),
   ...s.cards.flatMap(c=>c.leads.map(t=>['go:consult:'+c.id+':'+t.id,t.ref+' · 售前咨询',code(c)+' · '+OfficeConsult.names[t.status],t.lines[0].note])),
   ...s.cards.flatMap(c=>c.holds.map(h=>['go:trace:'+c.id,h.ref+' · '+OfficeQuality.issues[h.issue],code(c)+' · '+(h.closed?'已放行':'质量暂停')])),
   ...s.cards.flatMap(c=>c.mail.map(m=>['go:relay:'+c.id+':'+m.id,m.no,m.type+' · '+O.response[m.state]])),
   ...U.pendingTasks(s).map(t=>['go:'+t.to,t.title,O.role(t.who)+'　'+code(t.card),t.detail]),
   ...Studio.names.map((n,i)=>['tool:'+i,n,'专项 · AI 工作台']),
   ...Array.from(StationBook.all.values(),v=>['legacy:station:'+v.id,v.name,'专项 · '+v.dept+'　'+v.id+'　'+v.system]),
   ...s.rows.slice().reverse().map(r=>['proof:'+r.seq,r.label,line(r),r.detail])
  ]
 }
 const areas=[
  ['经营与复盘','trend','home chain daily budget season meeting analysis:all compare horizon cash books memory log'],
  ['研发与生产','factory','new styles revision supply supplier recovery plan making standards floor stock balance exit trace'],
  ['渠道与履约','store','research content media promo shop retail live orders group ship wave tracking'],
  ['客服与协作','person','consult service cause voice control todo dispatch handoff intake erp relay'],
  ['跟做与接续','play','trails checklist coach story scenario progress tools']
 ]
 const workIndex=()=>`<div class="ofFinder">${areas.map(([title,icon,links])=>`<div>
    <div>${ico(icon)}<b>${title}</b></div><div>${links.split(' ').map(k=>go(k,U.names[k.split(':')[0]],'flat')).join('')}</div>
   </div>`).join('')}</div>`
 let visible=0
 function results(host,more=false){
  const block=one('.ofHits',host),n=more?visible:0
  visible=Math.min(n+24,hits.length)
  if(!more)block.innerHTML=hits.length?hint('找到 '+hits.length+' 项。可按上下键选择。'):empty('没找到匹配项。试试款号或岗位名称。')
  one('.ofMoreHits',block)?.remove()
  block.insertAdjacentHTML('beforeend',hits.slice(n,visible).map(([to,name,description])=>row(to,e(name),e(description))).join('')+
   (visible<hits.length?btn('moreHits','再看 '+Math.min(24,hits.length-visible)+' 项 ↓','ofMoreHits'):''))
  if(more)all('.ofRow',block)[n]?.focus()
 }
 command('moreHits',()=>results(formBox(),true))
 command('spot',()=>{
  const host=pane('查找与跳转',form('findIt',input('搜页面、业务单或凭证，回车打开第一项','q','','search','placeholder="如云纹、短收、ERP、#120"')+'<div class="ofHits"></div>','','findIt'),'功能索引　/　Ctrl K','wide ofFinderShell')
  const field=one('input',host)
  field.focus()
  one('form',host).addEventListener('keydown',ev=>{
   if(ev.isComposing||!['ArrowDown','ArrowUp'].includes(ev.key)||!hits.length)return
   const list=[field,...all('.ofRow,.ofMoreHits',host)],i=list.indexOf(ev.target)
   if(i===-1)return
   ev.preventDefault()
   list[Math.max(0,Math.min(i+(ev.key==='ArrowDown'?1:-1),list.length-1))].focus()
  })
 })
 watch('findIt',(f,h)=>{
  const q=f.v('q').toLowerCase(),parts=q.split(/\s+/)
  if(!q){hits=[];one('.ofHits',h).innerHTML=workIndex();return}
  // Prefer the original style or order over derived cash documents
  // containing the same identifier, regardless of their position in the index.
  const rank=([to,name])=>{
   if(q.startsWith('#')&&to==='proof:'+q.slice(1))return 0
   const title=name.toLowerCase()
   if(title===q)return 1
   if(/^go:(design|order):/.test(to)&&title.includes(q))return 2
   return title.includes(q)?3:4
  }
  hits=searchIndex().filter(a=>{
   const text=a.slice(1).join(' ').toLowerCase()
   return parts.every(v=>text.includes(v))
  }).map(a=>[rank(a),a]).sort((a,b)=>a[0]-b[0]).map(a=>a[1])
  results(h)
 })
 submit('findIt',()=>{if(hits.length)return U.action(hits[0][0])})
})()
