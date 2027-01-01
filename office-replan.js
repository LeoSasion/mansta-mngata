// Decision support for one outstanding ticket. All amounts in the proposal
// are incremental estimates, independent of the confirmed receipt.
;(()=>{
 const U=OfficeUI,R=OfficeDelay,W=OfficeWorkshop,M=OfficeMaking,P=OfficeProduct
 const {e,btn,go,tag,heading,actions,code,money,panel,hint,empty,values,one,grid,title,split,area,number,fee,select,form,row,post}=U
 const sample=()=>U.fresh()?btn('newScene:delay','接手绣片延期','main'):'<a href="#office/start/delay" target="_blank" rel="noopener" class="ofBtn">新页接手绣片延期 ↗</a>'
 const ticket=(c,t)=>'delay:'+c.id+':'+t.no
 const factory=(c,t)=>'floor:'+c.id+':'+t.no
 const work=(s,c)=>s.cards.flatMap(b=>M.open(b).map(t=>({c:b,t}))).filter(v=>!c||v.c===c)
 const read=f=>({eta:f.n('eta'),early:f.n('early'),part:f.n('part'),line:f.n('line'),vendor:f.n('vendor'),
  penalty:f.amount('penalty'),freight:f.amount('freight'),premium:f.amount('premium'),setup:f.amount('setup')})
 function chart(list,selection,due,allow=true){
  const max=Math.max(1,...list.filter(x=>!x.why).map(x=>x.total))
  const min=Math.min(...list.filter(x=>!x.why).map(x=>x.total))
  return '<div class="odPlot">'+list.map(v=>{
   const timing=v.schedule.map(([day,qty])=>qty+' 件 D'+day+(day>due?' 晚 '+(day-due)+' 天':day===due?' 按期':' 提前 '+(due-day)+' 天')).join('　')
   const el=allow?'button':'div'
   const props=allow?' type="button" data-of="odPick:'+v.i+'" aria-pressed="'+(v.i===selection)+'"'+(v.why?' disabled':''):''
   const label=v.total===min&&!v.why?tag('估算最低','lime'):''
   const bar=v.why?'':'<span class="odBars" aria-hidden="true"><i style="width:'+v.loss*100/max+'%"></i><i style="width:'+v.charge*100/max+'%"></i></span>'
   return '<'+el+' class="odRow '+(v.i===selection?'selected':'')+'"'+props+'><span><b>'+v.label+'</b>'+label+
    '<strong>'+(v.why?'不可用':money(v.total))+'</strong></span>'+bar+
    '<small>'+(v.why||timing)+'</small></'+el+'>'
  }).join('')+'</div>'
 }
 const legend='<div class="odLegend"><span>延期影响</span><span>额外费用</span></div>'
 // Read a draft directly from the visible form. A signed proposal keeps
 // its own prices and dates even when today's capacity has changed.
 U.delayAdvice=(s,c,q)=>{
  const seq=q.match(/\bWXG-(\d+)\b/i)?.[1]
  const saved=seq?R.find(s,+seq):null
  if(seq&&!saved)return hint('没有找到这份延期提案。')
  if(saved)c=s.cards[saved.id-1]
  const here=U.path[0]==='delay'&&U.visibleBatch()===c
  const t=c&&W.get(c,saved?.no||(here?+U.path[2]:0))
  const v=saved||(here&&t&&R.all(s).find(x=>x.id===c.id&&x.no===t.no&&x.seq===+U.path[3]))
  const list=t?.outside?[{c,t}]:work(s,c)
  if(!list.length)return hint('本批没有待验外发件。先核对扎单和外发交期。')
  return list.slice(0,5).map(({c:b,t:a})=>{
   const selected=v||R.latest(s,b,a),h=here&&one('form[data-live=odQuote]')
   if(selected&&(v||!h)){
    const pick=selected.options[selected.choice],p=selected.params
    const amount=selected.confirm?.pass&&selected.choice===3?
     ' · D'+p.early+' 余 '+P.available(s,p.line,p.early)+' 位':''
    return row('go:'+R.route(selected),R.ref(selected)+' · '+pick.label,
     a.serial+' · 预计 '+money(pick.total)+' · D'+pick.end+' 收齐'+amount,R.state(s,selected))
   }
   if(!R.eligible(b,a))return row('go:'+factory(b,a),a.serial,'请核对原扎验收与返工。','查原扎')
   try{
    const r=R.compare(s,b,a,h?read(U.read(h)):R.standard(s,b,a)),m=r.least
    const label=(h?'当前表单':'默认报价')+' · '+m.label+' 估算最低 '+money(m.total)
    return row(h?'dismiss':'go:'+ticket(b,a),a.serial+' · '+a.outside.away+' 件',label+' · D'+m.end+' 收齐','对照')+
     hint(r.list.map(x=>x.label+' '+(x.why||money(x.total))).join('　'))+hint('仅比较额外费用和延期影响。工厂确认交接后才占班次。')
   }catch(err){return hint(e(err.message),true)}
  }).join('')
 }
 function describe(v,p,free,line='',remaining){
  const why=[
   '原组整扎交回，不新增转运费。',
   '分两次交回、分次验收。整扎合格后才能报工。',
   '由原组移交 '+M.venues[p.vendor]+'。请核实接收组的工艺与日程。',
   '转 '+P.lines[p.line][1]+' · D'+p.early+(line?
    ' 已占 '+v.schedule[0][1]+' 个标准位，当前还剩 '+remaining+' 位。':
    ' 报价时可用 '+free+' 个标准位。交接确认后占 '+v.schedule[0][1]+' 位。')
  ]
  return title(v.label+' · D'+v.end+' 收齐',tag(money(v.total),'lime'))+
   hint(why[v.i])+values([['延期影响',money(v.loss)],['额外费用',money(v.charge)]])+
   (v.i===3&&line?line:'')
 }
 function quote(c,t){
  const p=R.standard(U.state,c,t),args=c.id+':'+t.no
  const params=grid(number('延后预计日 D','eta',p.eta)+number('提前交回日 D','early',p.early)+number('首批件数','part',p.part),3)+
   grid(fee('每件每天延期','penalty',p.penalty)+fee('分批多运一趟','freight',p.freight)+
    select('备选协作组','vendor',M.venues,p.vendor)+fee('转外协每件加价','premium',p.premium)+
    select('转入班组','line',P.lines.map(v=>v[0]+' · '+v[1]),p.line)+fee('换线准备','setup',p.setup))
  const edit=panel('商议条件',params+hint('每批按晚交件数、天数和每天损失估算。额外费用只用于比较，不计入采购账。'))
  const input=panel('提交生产计划','<div class="odProposal"></div><input type="hidden" name="choice" value="0">'+
   area('提交依据','note','已核对'+M.jobs[t.outside.task]+'数量、可用工位和交回安排。',2,120)+
   '<button type="submit" class="ofBtn main">送主管复核 →</button>')
  const plot=panel('四种交回方式','<div class="odChart"></div>',legend)
  const active=R.latest(U.state,c,t)
  const trail=active?row('go:'+R.route(active),R.ref(active)+' · '+R.state(U.state,active),'保留此前报价和核对记录','查看'):''
  return form('odQuote:'+args,split(plot+trail,edit+input,'equal'),'','odQuote')
 }
 function inspect(s,c,t,v){
  const sel=v.options[v.choice],state=R.state(s,v),p=v.params
  const notes=[['提交',v],['主管',v.review],['工厂',v.confirm]].filter(([,x])=>x).map(([k,x])=>row('proof:'+x.seq,k+' · #'+x.seq,e(x.note),'凭证')).join('')
  const terms=panel('交接记录',notes+
   hint('原定 D'+v.due+' · 预计 D'+p.eta+' · 每件每天 '+money(p.penalty)+'。金额只用于本次比较。'))
  const booked=v.confirm?.pass&&v.choice===3
  const summary=describe(sel,p,v.free,booked?btn('slot:'+c.id+':'+p.line+':'+p.early,'看占用班次 ↗','flat'):'',
   booked?P.available(s,p.line,p.early):undefined)
  let task=''
  if(R.pending(s,v)){
   const next=v.review?'confirmRescue':'reviewRescue'
   const label=v.review?'工厂交接':'主管复核'
   task=form('odReply:'+c.id+':'+v.seq+':'+next,select(label,'pass',[[-1,'请选择'],[1,v.review?'确认交接和工艺条件':'同意方案'],[0,'退回方案']],-1)+
    area('核对说明','note','',2,120)+hint(v.review?'确认后更新外发单交回安排。收回和质检仍从原扎逐笔办理。':'主管同意后仍待工厂确认。当天有效，原单变化后重算。'),'提交'+label)
  }else if(v.confirm?.pass)task=actions(go(factory(c,t),'查原扎与验收 →','main'),go('plan:'+c.id,'产能日历'))
  else if(R.eligible(c,t))task=go(ticket(c,t)+':new','重算方案 →','main')
  const heading=v.confirm?.pass?'已确认的安排':'本次提案'
  return split(panel('报价对照',chart(v.options,v.choice,v.due,false),legend)+terms,
   panel(heading,summary+task,tag(state,v.confirm?.pass?'lime':'sky')),'equal')
 }
 function view(){
  const s=U.state,entries=work(s,U.selected()),c=U.selected()||entries[0]?.c
  const t=c&&(W.get(c,+U.path[2])||entries[0]?.t)
  if(!t?.outside)return heading('外发延期','生产计划')+panel('',empty('先在扎单领料后签发外发工序。',actions(go('floor'+(c?':'+c.id:''),'裁剪扎单'),sample()))+
   work(s).map(({c,t})=>row('go:'+ticket(c,t),t.serial,code(c)+' · '+M.jobs[t.outside.task],t.outside.away+' 件待验')).join(''))
  U.showBatch(c)
  const a=t.outside,history=R.all(s).filter(x=>x.id===c.id&&x.no===t.no),recent=history.at(-1)
  const required=R.pending(s,recent)||!R.eligible(c,t)
  const v=history.find(x=>x.seq===+U.path[3])||(required||U.path[3]!=='new'?recent:null)
  const top=heading(M.jobs[a.task]+' · 外发延期',code(c)+'　/　'+t.serial,
   actions(go(factory(c,t),'原扎与验收'),go('plan:'+c.id,'产能日历','flat')))
  const header=values([['当前安排',R.location(a)],['计划交回','D'+a.due],['待验收',a.away+' 件'],['验收合格',a.ok+' / '+t.qty+' 件',a.ok===t.qty?'lime':'']])
  const open=v?inspect(s,c,t,v):R.eligible(c,t)?quote(c,t):panel('',hint('本轮已收回，请先核查检验和返工结果。'))
  const rest=history.filter(x=>x!==v)
  return top+header+open+(rest.length&&v?panel('同扎其他方案',rest.map(x=>row('go:'+R.route(x),R.ref(x),x.options[x.choice].label,R.state(s,x))).join('')):'')
 }
 U.watch('odQuote',(f,h)=>{
  const [,id,no]=h.dataset.submitOf.split(':'),c=U.state.cards[id-1],t=W.get(c,+no)
  const plot=one('.odChart',h),report=one('.odProposal',h),send=one('[type=submit]',h)
  try{
   const p=read(f),r=R.compare(U.state,c,t,p),i=f.n('choice'),sel=r.list[i]
   plot.innerHTML=chart(r.list,i,t.outside.due)
   report.innerHTML=sel.why?hint(sel.why,true):describe(sel,p,r.free)
   send.disabled=!!sel.why
  }catch(error){
   plot.innerHTML=hint(e(error.message),true);report.innerHTML=''
   send.disabled=true
  }
 })
 U.command('odPick',([i])=>{
  const h=one('form[data-live=odQuote]')
  U.set(h,{choice:i})
  if(U.small())one('.odProposal').scrollIntoView({block:'start',behavior:'instant'})
  else one('[data-of="odPick:'+i+'"]').focus({preventScroll:true})
 })
 U.submit('odQuote',(f,[id,no])=>post('planRescue',{no:+no,params:read(f),choice:f.n('choice'),note:f.v('note')},+id,'delay:'+id+':'+no+':'+(U.state.rows.length+1)))
 U.submit('odReply',(f,[id,request,op])=>{
  P.must([0,1].includes(f.n('pass')),'请选择同意或退回。')
  post(op,{request:+request,pass:f.n('pass')===1,note:f.v('note')},+id)
 })
 U.page('delay',view)
})()
