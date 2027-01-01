// Standalone training log. Only replayed commands enter the working set.
// The operating ledger and the nine virtual endpoints are never written to.
const StationBook=(()=>{
 const R=StationRules, all=new Map(), pad=n=>String(n).padStart(2,'0')
 const systems={PLM:'研发与工艺',ERP:'采购与核算',APS:'排程计划',MES:'生产执行',QMS:'品质管理',WMS:'仓储物流',OMS:'渠道订单',CRM:'客户服务',BI:'经营分析'}
 const byDept='OMS OMS WMS BI OMS CRM PLM CRM CRM OMS ERP ERP ERP BI PLM MES QMS BI'.split(' ')
 const overrides={'01-08':'BI','03-01':'BI','03-05':'APS','03-06':'BI','05-03':'PLM','09-03':'ERP','09-15':'OMS','10-05':'WMS','10-08':'WMS','11-03':'APS','11-06':'PLM','16-01':'ERP','16-02':'APS','16-03':'APS','16-04':'APS'}
 const routes={
  '01-01':'01-02 02-04','01-02':'05-07 05-04','01-04':'18-04','01-05':'12-06',
  '02-02':'02-06','02-04':'05-07','02-07':'07-07','03-04':'03-07 03-05','03-05':'16-02 18-01',
  '03-06':'01-04','03-07':'01-10','04-01':'12-01','05-04':'05-08','05-07':'05-04',
  '06-03':'05-01','07-02':'07-11','07-03':'07-05','07-05':'01-09 07-11','07-08':'07-02',
  '07-09':'07-03','08-02':'08-07','08-03':'08-07','08-06':'08-07',
  '09-03':'12-07 09-16','09-14':'09-15','09-15':'10-03','10-01':'10-05',
  '10-03':'10-05 09-03','10-04':'10-02','10-05':'09-03','10-08':'17-06',
  '11-05':'16-01','11-07':'11-05','12-03':'12-07','12-06':'12-01','12-07':'09-16',
  '13-07':'13-08','14-02':'18-05','14-03':'18-04','15-03':'17-01',
  '16-01':'16-02','16-02':'16-05','16-05':'17-03','17-03':'03-02','17-04':'03-02',
  '17-06':'09-03','18-02':'16-01','18-03':'14-01','18-04':'03-06'
 }
 for(const [i,group] of caseLibrary.entries())for(const [name,source,a,b,check] of group){
  const {id,links}=caseChecks.get(name), rule=R.tasks.get(id)
  const next=[...new Set([...(routes[id]?.split(' ')||[]),...links])].filter(x=>x!==id)
  const system=overrides[id]||byDept[i]
  all.set(id,{...rule,name,dept:departments[i][0],source,examples:[a,b],check,next,system})
 }
 let catalog
 function taskIndex(){
  // The lookup guide and the live finder share the actual A/B outcomes.
  return catalog??=Array.from(all.values(),t=>{
   const calc=b=>R.evaluate(t.id,R.preset(t.id,b))
   return {id:t.id,name:t.name,dept:t.dept,system:t.system,external:t.external,check:t.check,
    normal:calc(0).title,issue:calc(1).issue}
  })
 }
 const flags={pending:'待复核',blocked:'待补正',returned:'已退回',second:'待会签',ready:'待执行',unknown:'回执待查',failed:'执行失败',done:'已归档'}
 const owners=['业务主管','财务复核','品控主管','运营负责人','项目负责人']
 const receipts=['正常回执','超时后查到成功','超时后确认失败','明确拒收']
 const defaultPolicy=id=>({owner:['09','12'].includes(id.slice(0,2))?1:id.startsWith('17')?2:0,hours:8,dual:false,field:'',op:0,limit:0,next:all.get(id).next[0]})
 const opLabels=['大于','小于','等于','不等于']
 const matches=(p,x)=>!!p.field&&[x[p.field]>p.limit,x[p.field]<p.limit,x[p.field]===p.limit,x[p.field]!==p.limit][p.op]
 const riskText=text=>/防水|防晒|羊绒|纯羊毛|包治|全网最低|保证好评|好评返现|可机洗/.test(text.normalize('NFKC').replace(/\s+/g,'').replace(/(?:没有|不具备|不承诺|无法证明|未证实|暂无|不支持|不可|不建议)(?:防水|防晒|羊绒|纯羊毛|机洗)/g,''))
 // Apply the same sample checks to pasted drafts, chat rehearsals and replayed submissions.
 const riskyReply=text=>{
  const compact=text.normalize('NFKC').toLowerCase().replace(/\s+/g,'')
  return riskText(text)||/一定合适|保证能退|已成功到账|一定免息|承诺赔付|承诺免息|(?:可以|允许|支持)机洗|machine-?washable|youcanmachinewash/.test(
   compact.replace(/(?:not|isn't)machine-?washable|不(?:一定合适|支持机洗|可以机洗|允许机洗|承诺赔付|承诺免息)/g,''))
 }
 const outcome=(id,x,p=defaultPolicy(id),a)=>{
  const r=R.evaluate(id,x)
  if(a){
   const t=all.get(id)
   const copy=t.kind==='poster'&&a.visible?a.caption:a.copy
   if(t.kind==='poster'&&a.visible&&!a.caption.trim())r.issue='标题留空时请关闭题字。'
   if(copy&&(t.kind==='ticket'?riskyReply(copy):riskText(copy)))r.issue='发现未核实的表述，请修改后再提交。'
   if(a.reel?.cuts.some(o=>riskText(o.caption)))r.issue='分镜字幕中有未核实的表述，请在样片中修改。'
   if(a.checks&&(id!=='17-04'||a.checks.length!==x.n||a.checks.includes('0')||a.checks.replaceAll('1','').length!==x.bad))r.issue='请按逐件记录完成复检，汇总值应与明细一致。'
   if(a.deliveries&&(id!=='03-02'||x.received!==a.deliveries.reduce((n,v)=>n+v,0)))r.issue='累计验收量与分次签收明细不一致，请在收货台核对。'
   if(a.inquiry){
    const target={care:'09-06',size:'09-07',rain:'14-14',after:'09-08',refund:'09-16',unknown:'09-06'}
    if(target[a.inquiry.route]!==id)r.issue='会话来源与岗位不匹配。'
    if(['unknown','after'].includes(a.inquiry.route)){
     if(!a.chat)r.issue='请先在客服演练中登记原问题，核实接手记录。'
     if(!r.issue)r.note=a.copy||'核对转交范围，保留原问题。'
    }
   }
   if(a.chat&&t.kind!=='ticket')r.issue='请核对会话来源。'
   if(a.chat?.manual)r.issue='人工复核　/　'+a.chat.memo
   if(a.chat&&[a.chat.first,a.chat.second].some(riskyReply))r.issue='请核对服务记录里的答复。'
   if(t.kind==='crm'&&!a.group)r.issue='请至少保留一组已授权的模拟收件人。'
  }
  return {...r,dual:p.dual||matches(p,x),trigger:matches(p,x)}
 }
 const check=(condition,tip='记录格式不正确。')=>{if(!condition)throw Error(tip)}
 const int=(v,l,h)=>Number.isSafeInteger(v)&&v>=l&&v<=h
 const str=(t,n=120)=>typeof t==='string'&&t.length<=n&&!/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/.test(t)
 const keys=(o,list)=>o&&Object.getPrototypeOf(o)===Object.prototype&&Object.keys(o).sort().join(',')===list.split(' ').sort().join(',')
 function policy(id,p){
  check(keys(p,'owner hours dual field op limit next')&&int(p.owner,0,owners.length-1)&&int(p.hours,1,168)&&typeof p.dual==='boolean'&&int(p.op,0,3)&&all.has(p.next)&&p.next!==id,'核对流程、负责人、时限和下一岗。')
  const f=all.get(id).fields.find(q=>q.id===p.field)
  check(p.field===''?p.limit===0:f&&!f.text&&(f.options?int(p.limit,0,f.options.length-1):(f.step?Number.isFinite(p.limit)&&p.limit>=f.min&&p.limit<=f.max&&Math.round(p.limit*100)/100===p.limit:int(p.limit,f.min,f.max))),'会签条件的值超出范围。')
  return p
 }
 const art=id=>({caption:id==='07-05'?'云纹入冬':'云纹外套',x:8,y:79,theme:0,zoom:100,shift:50,visible:id==='07-05',copy:'',group:7,origin:''})
 function artwork(a){
  const reel=a?.reel
  if(a?.inquiry!==undefined){
   const v=a.inquiry
   check(keys(v,'text route')&&str(v.text,100)&&v.text.trim()&&['care','size','rain','after','refund','unknown'].includes(v.route),'请核对原始咨询。')
  }
  if(a?.chat!==undefined){
   const v=a.chat
   check(keys(v,'initial first second memo manual')&&int(v.initial,0,1)&&str(v.first)&&str(v.second)&&str(v.memo)&&typeof v.manual==='boolean'&&
    (v.manual?!!v.memo.trim()&&!v.first&&!v.second:!!v.first.trim()&&!!v.second.trim()&&!v.memo),'请核对服务记录。')
  }
  if(a?.season!==undefined)check(typeof a.season==='string'&&/^season\/[A-Z0-9]{8}\/\d{1,5}\/\d{1,4}\/(line|inspect|price|sale|cash|short|closing)\/\d{1,4}$/.test(a.season),'请核对续单凭证。')
  if(a?.checks!==undefined)check(typeof a.checks==='string'&&/^[0123]{1,999}$/.test(a.checks),'请核对复检清单。')
  if(a?.deliveries!==undefined)check(Array.isArray(a.deliveries)&&a.deliveries.length<=999&&a.deliveries.every(n=>int(n,1,99999)),'请核对分次收货记录。')
  if(reel!==undefined)check(keys(reel,'cuts scene format')&&int(reel.format,0,1)&&int(reel.scene,0,2)&&Array.isArray(reel.cuts)&&reel.cuts.length===5&&reel.cuts.every(o=>keys(o,'caption seconds')&&str(o.caption,24)&&!/[\n\r]/.test(o.caption)&&int(o.seconds,2,4)),'分镜记录有误。')
  check(keys(a,'caption x y theme zoom shift visible copy group origin'+(a?.season!==undefined?' season':'')+(reel?' reel':'')+(a?.chat?' chat':'')+(a?.inquiry?' inquiry':'')+(a?.checks!==undefined?' checks':'')+(a?.deliveries!==undefined?' deliveries':''))&&str(a.origin,160)&&str(a.copy,200)&&int(a.group,0,7)&&str(a.caption,24)&&int(a.x,2,85)&&int(a.y,6,96)&&int(a.theme,0,2)&&int(a.zoom,100,150)&&int(a.shift,15,85)&&typeof a.visible==='boolean','校样超出画面范围。')
 }
 // Carry only fields with equivalent units and scope. A receipt is always linked,
 // even where the downstream reviewer needs to supply independent evidence.
 const framed=id=>all.get(id)?.kind==='poster'&&all.get(id).fields.some(f=>f.id==='look')&&!['07-04','07-06'].includes(id)
 function patch(from,to,x){
  const net=Math.round((x.price-x.cut-x.extra)*100)/100
  switch(from+'>'+to){
   case '01-01>02-04':return {available:x.available,n:x.n}
   case '01-02>05-07':return {target:net,price:net}
   case '01-02>05-04':return {price:net,floor:x.floor}
   case '01-04>18-04':case '18-04>03-06':case '03-06>01-04':case '03-06>18-04':return {price:x.price,cost:x.cost,ad:x.ad}
   case '01-05>12-06':return {gross:x.price*x.units,refund:0,pct:x.pct,amount:Math.round(x.price*x.units*x.pct)/100}
   case '01-09>01-06':return {channel:x.channel}
   case '02-04>05-07':return {price:x.price,target:x.price}
   case '02-02>02-06':case '06-03>05-01':return {claim:x.claim}
   case '02-07>07-07':return {start:x.start,cue:x.start,duration:Math.min(5,x.end-x.start)}
   case '03-02>03-03':return {inbound:x.expect-x.received,sku:x.sku,book:x.received,actual:0,counted:1}
   case '03-04>03-07':return {stock:x.stock,daily:x.daily,lead:x.lead}
   case '03-05>16-02':return {remain:x.n}
   case '03-07>01-10':return {arrive:x.lead}
   case '04-01>12-01':return {gross:x.n*x.price}
   case '05-07>05-04':case '05-04>05-08':case '05-08>05-04':return {price:x.price}
   case '09-03>12-07':case '12-03>12-07':return {due:x.amount}
   case '10-01>10-05':case '10-01>10-03':case '10-03>10-05':return {site:x.site,units:x.units}
   case '10-04>10-02':case '10-02>10-01':case '10-07>10-02':return {units:x.units}
   case '11-05>16-01':return {cloth:x.received-x.bad}
   case '12-06>12-01':return {gross:x.gross,refund:x.refund}
   case '13-07>13-08':return {n:x.count,good:x.count-x.redo}
   case '14-03>18-04':return {price:x.gross,cost:x.cost}
   case '15-03>17-01':return {neck:x.neck}
   case '16-01>16-02':return {remain:x.n}
   case '16-02>16-05':return x.remain?{plan:x.remain,prior:0,n:Math.min(x.remain,x.cap)}:{}
   case '16-05>17-03':return {n:x.prior+x.n}
   case '17-03>03-02':case '17-04>03-02':return {expect:x.n-x.bad,received:0,sku:4}
   case '17-03>17-04':return x.bad?{n:x.bad,bad:x.bad}:{}
   case '18-02>16-01':return {n:x.s+x.m+x.l+x.xl}
   case '18-03>14-01':return {margin:x.n*x.rate}
  }
  if(framed(from)&&framed(to))return {look:x.look,ratio:x.ratio,scene:x.scene}
  if(to==='08-07'&&'times'in x)return {times:x.times}
  return {}
 }
 // A batch release is not a receipt. Preserve the scope and ceiling while
 // requiring the receiver to enter their own count.
 function constraint(parent,id,x,art){
  if(!parent)return ''
  const a=parent.x
  switch(parent.id+'>'+id){
   case '17-03>17-04':
    if(!a.bad)return '上游没有隔离件，无需开复检单。'
    if(x.n!==a.bad)return '复检应覆盖隔离的 '+a.bad+' 件。'
    if(!art?.checks)return '请打开逐件复检，登记每一件的结果。'
    break
   case '17-03>03-02':case '17-04>03-02':
    if(x.expect!==a.n-a.bad||x.sku!==4)return '请按整批放行量 '+(a.n-a.bad)+' 件核收，不可改作单码。'
    if(x.received<x.expect)return '本批还差 '+(x.expect-x.received)+' 件，可在分次签收台继续收货。'
    break
   case '03-02>03-03':
    if(x.book!==a.received||x.sku!==a.sku||x.inbound!==a.expect-a.received)return '核对范围、签收数量和待收量须与上游验收单一致。'
  }
  return ''
 }
 function incoming(prev,id){
  const m=prev?patch(prev.id,id,prev.x):{}, data={},skipped=[]
  for(const f of all.get(id).fields)if(Object.hasOwn(m,f.id)){
   const v=m[f.id]
   if(f.options?int(v,0,f.options.length-1):f.step?v>=f.min&&v<=f.max:int(v,f.min,f.max))data[f.id]=v
   else skipped.push(f.label)
  }
  return {data,skipped}
 }
 const ticket=n=>'MX-'+String(n).padStart(4,'0')
 const stamp=t=>'D'+(Math.floor((t+9)/24)+1)+' '+pad((t+9)%24)+':00'
 const statusRole=d=>({pending:owners[d.p.owner],second:'经营会签',blocked:'异常专员',returned:all.get(d.id).dept,ready:'执行岗',unknown:'回查岗',failed:'执行岗',done:'已完成'})[d.status]
 const initial=()=>({time:0,scene:'',sealed:null,docs:[],policies:new Map(),events:[],imports:new Map(),pins:new Set()})
 const actions={submit:'发起复核',fix:'转异常处理',resubmit:'补正重提',back:'退回修改',approve:'复核通过',second:'会签通过',run:'执行',query:'原单回查',retry:'重新送审',remind:'催办',comment:'补充意见',assign:'指派',accept:'接单',passTo:'转交'}
 const ended=d=>d.status==='done'
 const overdue=(state,d)=>!ended(d)&&state.time>=d.due
 // Optional dispatch for a single step. No user account is created. Acceptance
 // is required only after a dispatcher explicitly assigns a simulated operator.
 const roster=[
  ['经办','林晓','程雨'],['复核','方宁','陈舟'],['会签','陆晨','向远'],
  ['执行','王晴','徐然'],['回查','张弦','周可']
 ]
 const crew=d=>({blocked:0,returned:0,pending:1,second:2,ready:3,failed:3,unknown:4})[d.status]
 const waiting=d=>!!d?.assigned&&!d.assigned.taken
 const person=d=>d.assigned?.name||''
 function assign(s,cmd){
  const {n,type,step,name,note}=cmd,d=s.docs[n-1]
  check(keys(cmd,'type n step name note')&&int(n,1,s.docs.length)&&str(note)&&str(name,6))
  check(!ended(d)&&step===d.history.at(-1).step,'单据已变动，请重新核对。')
  check(roster[crew(d)].slice(1).includes(name),'请选择当前岗位的经办人。')
  const old=person(d),take=type==='accept'
  if(take)check(waiting(d)&&old===name,'请按当前派工接单。')
  else{
   check(type===(old?'passTo':'assign')&&old!==name,'请选择其他经办人。')
   if(old)check(note.trim(),'转交前请说明原因。')
  }
  const who=(take?statusRole(d):old||'调度')+' → '+name
  d.assigned={name,taken:take}
  s.events.push(cmd);log(s,d,type,who)
  return d
 }
 const log=(s,d,a,who)=>{d.history.push({action:a,who,at:s.time,step:s.events.length,rev:d.rev,status:d.status,note:s.events.at(-1).note||''})}
 const currentPolicy=(s,id)=>s.policies.get(id)||defaultPolicy(id)
 const dueHours=(time,id,x,p)=>all.get(id).kind==='ticket'?Math.min(p.hours,[24-(time+9)%24,2,48][x.urgency]):p.hours
 const version=1
 function act(s,cmd){
  const {type,id,n}=cmd
  check(s.events.length<5000,'本轮操作已达上限。请先下载进度，在新标签页开始下一轮。')
  if(['assign','accept','passTo'].includes(type))return assign(s,cmd)
  if(type==='shift'){
   check(keys(cmd,'type key')&&typeof cmd.key==='string')
   StationShifts.attach(s,cmd.key)
  }else if(type==='wrap'){
   check(keys(cmd,'type note')&&str(cmd.note))
   StationShifts.finish(s,cmd.note)
  }else if(type==='time'){
   check(keys(cmd,'type hours')&&int(cmd.hours,1,24))
   s.time+=cmd.hours
  }else if(type==='pin'){
   check(keys(cmd,'type id')&&all.has(id))
   if(s.pins.has(id))s.pins.delete(id);else s.pins.add(id)
  }else if(type==='flow'){
   check(keys(cmd,'type id p')&&all.has(id))
   s.policies.set(id,policy(id,cmd.p))
  }else if(type==='batch'){
   check(keys(cmd,'type rows'))
   StationSync.accept(s,cmd.rows)
  }else{
   check(str(cmd.note),'备注最多 120 字。')
   const init=type==='submit'||type==='fix',amend=type==='resubmit'||type==='retry'
   let d,who
   const advance=!['remind','comment'].includes(type)
   if(advance&&!init)check(!waiting(s.docs[n-1]),'已派工，请先接单。')
   if(init||amend){
    check(keys(cmd,'type note id x art b prev n ref')&&all.has(id)&&int(cmd.b,0,1)&&int(cmd.prev,0,s.docs.length)&&str(cmd.ref,48))
    const prev=cmd.prev?s.docs[cmd.prev-1]:null
    if(prev)check(ended(prev)&&prev.id!==id,'先完成上一岗并查到回执。')
    if(cmd.ref)check(!prev&&s.imports.has(cmd.ref)&&StationSync.routes(s.imports.get(cmd.ref)).includes(id),'请核对合成单据来源。')
    check(int(n,0,s.docs.length))
    const x=cmd.x,p=init?currentPolicy(s,id):s.docs[n-1]?.p
    check(p&&keys(x,all.get(id).fields.map(f=>f.id).join(' ')))
    artwork(cmd.art)
    const result=outcome(id,x,p,cmd.art)
    result.issue||=constraint(prev,id,x,cmd.art)
    if(s.scene){
     const checkpoint=StationShifts.task(s,cmd)
     if(checkpoint?.issue&&!result.issue)result.issue=checkpoint.issue
    }
    check(type==='fix'?!!result.issue:!result.issue,result.issue||'本单已可送审。')
    who=all.get(id).dept
    if(init){
     check(n===0)
     const dup=s.docs.find(q=>q.id===id&&(prev?q.prev===cmd.prev:cmd.ref?q.ref===cmd.ref:!q.prev&&!q.ref&&q.b===cmd.b&&!ended(q)))
     check(!dup,'已有同来源单据，请打开 '+ticket(dup?.n)+'。')
     d={n:s.docs.length+1,id,b:cmd.b,prev:cmd.prev,ref:cmd.ref,p,rev:1,at:s.time,history:[],versions:[]}
     s.docs.push(d)
    }else{
     d=s.docs[n-1]
     check(d&&d.id===id&&d.b===cmd.b&&d.ref===cmd.ref&&d.prev===cmd.prev&&(type==='retry'?d.status==='failed':['blocked','returned'].includes(d.status)),'目前不能重提。')
     check(cmd.note.trim(),'请填写修改说明。')
     d.rev++
    }
    d.x=x;d.art=cmd.art;d.result=result
    d.versions.push({x,art:cmd.art,note:cmd.note,at:s.time,result})
    d.status=result.issue?'blocked':'pending'
    d.due=s.time+dueHours(s.time,id,x,p)
    d.reply=null
   }else{
    check(Object.hasOwn(actions,type)&&keys(cmd,type==='run'?'type n note mode':'type n note')&&int(n,1,s.docs.length))
    d=s.docs[n-1];who=statusRole(d)
    if(type==='comment'||type==='remind'){
     if(type==='comment')check(cmd.note.trim(),'请先填写意见。')
     else check(!ended(d)&&!d.history.some(h=>h.at===s.time&&h.action==='remind'),'此时段已催办，稍后再试。')
     who='发起岗'
    }else if(type==='back'){
     check(['pending','second','ready'].includes(d.status)&&cmd.note.trim(),'请先填写退回原因。')
     d.status='returned'
    }else if(type==='approve'||type==='second'){
     check(d.status===(type==='approve'?'pending':'second'),'请按当前环节操作。')
     d.status=type==='approve'&&d.result.dual?'second':'ready'
    }else if(type==='run'){
     check(d.status==='ready'&&int(cmd.mode,0,3),'本单已执行，请按原单回查。')
     d.reply={key:ticket(d.n)+'-R'+d.rev,mode:cmd.mode}
     d.status=['done','unknown','unknown','failed'][cmd.mode]
    }else if(type==='query'){
     check(d.status==='unknown','回执已有结论。')
     d.status=d.reply.mode===1?'done':'failed'
    }else throw Error('未知步骤。')
   }
   if(advance&&d.assigned){
    who+=' · '+person(d)
    delete d.assigned
   }
   s.events.push(cmd);log(s,d,type,who)
   return d
  }
  s.events.push(cmd)
 }
 function pack(s){return {app:'MNGATA/STATIONS',version,events:s.events}}
 function restore(raw){
  check(keys(raw,'app version events')&&raw.app==='MNGATA/STATIONS'&&raw.version===version&&Array.isArray(raw.events)&&raw.events.length<=5000,'请选择岗位实操导出的进度文件。')
  const state=initial()
  for(const [i,cmd] of raw.events.entries()){
   try{act(state,cmd)}catch(e){throw Error('第 '+(i+1)+' 步无法还原。'+e.message)}
  }
  return state
 }
 return {R,all,taskIndex,roster,crew,person,waiting,initial,act,restore,pack,systems,owners,flags,receipts,actions,dueHours,currentPolicy,defaultPolicy,policy,art,artwork,framed,constraint,incoming,outcome,matches,opLabels,ticket,stamp,statusRole,ended,overdue,check,keys,int,riskText,riskyReply}
})()
