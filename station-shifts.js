// Separate, replayable handovers. Every starting document is created through
// the same validation and approval path as a manually submitted document.
const StationShifts=(()=>{
 const B=StationBook,R=StationRules
 // Each route starts at 09:00 and hands over after the fourth ticket.
 // 'via' names the upstream target (one based), 'after' a separate dependency.
 const cases={
  launch:{
   name:'开播前夜',line:'开播前，核对两处价格。',hint:'报名已确认。主图上传超时，券后价低于底价。',clock:8,limit:3,
   rows:[
    {id:'01-01',status:'done',note:'秋冬专场已报 236 件，库存以放行单为准。'},
    {id:'01-02',status:'blocked',via:1,note:'标价 ¥499，底价 ¥399。调整商家券，不改审批底价。',fixed:{price:499,floor:399,extra:0},dual:true,hours:4},
    {id:'01-09',status:'unknown',note:'素材上传超时，按原号回查，避免重复发布。'},
    {id:'05-01',status:'returned',note:'新的讲解顺序先介绍三副盘扣，请按封样改稿。',fixed:{claim:2}},
    {id:'05-07',via:2,note:'用已批到手价核对改价回执。',carry:['price','target']},
    {id:'05-04',via:5,note:'复查同一渠道、同时段的含券价。',carry:['price'],fixed:{floor:399}}
   ]
  },
  rush:{
   name:'急单插线',line:'240 件首单，先齐料再排产。',hint:'600 米面料已入库。盘扣短了 30 副，急单外协还等会签。',clock:5,limit:4,
   rows:[
    {id:'11-05',status:'done',note:'实收 600 米，隔离 0 米。按合格量入账。'},
    {id:'16-01',status:'blocked',via:1,note:'仓库已补送 30 副盘扣。按首单 240 件重算。',fixed:{n:240,buttons:720,cloth:600},hours:4},
    {id:'16-04',status:'second',note:'额外 60 件交外协，增补预算 ¥480。核对报价再会签。',dual:true,fixed:{gap:60,partner:60,rate:8,fund:480}},
    {id:'11-06',status:'failed',note:'首发未接收，重新核对封样 V3 的用量，再发起新版。'},
    {id:'16-02',via:2,after:[3,4],note:'主线不再插入急单，每天 60 件，首单 4 天交清。',carry:['remain'],fixed:{rush:0,cap:60,due:4}},
    {id:'16-05',via:5,note:'只报第一包 60 件，后续三包尚未完工。',carry:['plan','prior','n']}
   ]
  },
  refund:{
   name:'退件结账',line:'少退、多退，都要查清。',hint:'本单实付 ¥399，前次已退 ¥30。逐项核对验收、退款、对账和通知。',clock:6,limit:2,
   rows:[
    {id:'09-15',status:'done',note:'已关联 SO-063 第 01 行，退款号 RF-063-01。'},
    {id:'09-03',status:'blocked',via:1,after:[3],note:'只退未退部分，先等仓库验收。',fixed:{paid:399,refunded:30,amount:369,proof:0},dual:true,hours:4,patch:{proof:1}},
    {id:'17-06',status:'ready',note:'云白 S 码，三副盘扣齐全，无穿着痕迹。提交验收回执。'},
    {id:'10-03',status:'unknown',note:'另单 SO-036 的拦截请求未返回，先查原号。'},
    {id:'12-07',via:2,note:'本次退款单独核账，不重复计入前次的 ¥30。',carry:['due']},
    {id:'09-16',via:5,note:'核对原退款回执，通知顾客查看到账状态。'}
   ]
  },
  editorial:{
   name:'素材交付',line:'交付前，再核一次样衣。',hint:'成分报告数字模糊，橱窗图被退回。核对版式、文案与上传回执。',clock:4,limit:5,
   rows:[
    {id:'14-08',status:'done',note:'核对模板与异常样本，按清晰报告出稿。'},
    {id:'14-04',status:'blocked',via:1,note:'新补清晰件 P03。核对羊毛 80%、聚酯纤维 20%。',hours:3},
    {id:'07-05',status:'returned',note:'这张改用 9:16。保留下摆细节，标题避开领口。',fixed:{ratio:2}},
    {id:'14-15',status:'unknown',mode:2,note:'接口只收到接收确认。查明原请求，再决定是否重试。'},
    {id:'05-01',via:2,note:'只引用有依据的样衣特征，核对渠道。'},
    {id:'01-09',via:3,after:[4,5],note:'按 V3 授权范围交付竖版主图与核准文案。'}
   ]
  }
 }
 // A populated dispatch room for the free workspace. Unlike a six-stop
 // handover, these orders may be processed independently and in any order.
 function day(){
  const s=seed({
   name:'当班分工',clock:5,
   rows:[
    {id:'17-03',status:'done',patch:{bad:4,split:1},note:'先放行 236 件。隔离的 4 件按原批次另行复检。'},
    {id:'03-02',status:'pending',via:1,hours:4,patch:{received:236},note:'首批四箱共 236 件，核对签收。'},
    {id:'16-01',status:'blocked',note:'下一批备料，盘扣还差 30 副。'},
    {id:'01-01',status:'done',note:'本次活动按首批放行量报名。'},
    {id:'01-02',status:'second',via:4,dual:true,patch:{cut:90},note:'优惠 90 元，到手价 409 元。'},
    {id:'01-09',status:'failed',note:'首图首次请求失败，核对授权并重提。'},
    {id:'09-03',status:'ready',note:'SO-063 已验收。本次可退 369 元。'},
    {id:'10-03',status:'unknown',note:'SO-036 已申请拦截，不重复申请。'},
    {id:'05-01',status:'returned',note:'请用三副盘扣替换过于笼统的介绍。'},
    {id:'11-06',status:'pending',note:'同步新版物料清单，核对 V3 用量。'},
    {id:'14-15',status:'unknown',mode:2,note:'请先回查原请求。'},
    {id:'07-05',status:'ready',note:'导出已审竖版主图。'}
   ]
  })
  for(const [n,k,taken,note] of [
   [2,1,1,'已对照放行量，等待核准。'],[3,2,0,'先核盘扣，再调整排期。'],
   [5,1,0,'核准 409 元活动价。'],[6,2,1,'补齐授权凭证，按新版送审。'],
   [7,1,0,'按已扣除的 30 元复核。'],[8,1,1,'查原拦截单。'],[11,2,0,'按原号查执行状态。']
  ]){
   const d=s.docs[n-1],name=B.roster[B.crew(d)][k]
   const set=type=>B.act(s,{type,n,name,step:d.history.at(-1).step,note})
   set('assign')
   if(taken)set('accept')
  }
  return s
 }
 function seed(key){
  const c=typeof key==='string'?cases[key]:key,s=B.initial(),send=o=>B.act(s,o)
  for(const [i,row] of c.rows.entries()){
   if(!row.status)continue
   if(i===2)send({type:'time',hours:c.clock-1})
   const {id,status}=row
   if(row.dual||row.hours)send({type:'flow',id,p:{...B.defaultPolicy(id),dual:!!row.dual,hours:row.hours||8}})
   const b=Number(status==='blocked'),prev=row.via||0,art=B.art(id)
   art.origin=c.name+'　/　交班记录'
   const x={...R.preset(id,b),...(prev?B.incoming(s.docs[prev-1],id).data:{}),...row.patch}
   const d=send({id,type:b?'fix':'submit',prev,b,x,art,ref:'',n:0,note:status==='returned'?'请核对初版。':row.note})
   const move=(type,note='',mode)=>send({n:d.n,type,note,...(mode===undefined?{}:{mode})})
   if(status==='returned')move('back',row.note)
   else if(!['pending','blocked'].includes(status)){
    move('approve','核对资料与原始凭证。')
    if(['done','unknown','failed'].includes(status))move('run','',row.mode??(status==='done'?0:status==='failed'?3:1))
   }
   B.check(d.status===status)
  }
  send({type:'time',hours:1})
  return s
 }
 function attach(s,key){
  B.check(!s.scene&&Object.hasOwn(cases,key),'请核对班次。')
  const sample=seed(key)
  B.check(JSON.stringify(s.events)===JSON.stringify(sample.events),'交班单与本机模拟样本不符。')
  s.scene=key
  s.begin=s.time
 }
 function start(key){
  const s=seed(key)
  B.act(s,{type:'shift',key})
  return s
 }
 function track(s){
  const c=cases[s.scene]
  if(!c)return null
  const rows=[]
  for(const [i,row] of c.rows.entries()){
   const parent=row.via?rows[row.via-1].doc:null
   const doc=row.status?s.docs[i]:parent&&s.docs.find(d=>d.id===row.id&&d.prev===parent.n)
   rows.push({...row,i,doc,parent,done:!!doc&&B.ended(doc)})
  }
  for(const row of rows)row.wait=[row.via,...(row.after||[])].filter(n=>n&&!rows[n-1].done)
  const count=rows.filter(row=>row.done).length
  const open=rows.filter(row=>!row.done&&!row.wait.length)
  const next=open.find(o=>o.doc?.status==='unknown')||open.find(o=>o.doc&&B.overdue(s,o.doc))||open[0]
  const hours=(s.sealed?.at??s.time)-s.begin
  return {...c,rows,count,next,complete:count===rows.length,hours,key:s.scene,remaining:c.limit-hours}
 }
 function task(s,w){
  const trackInfo=track(s)
  if(!trackInfo)return null
  const row=trackInfo.rows.find(r=>w.n?r.doc?.n===w.n:r.id===w.id&&r.parent&&r.parent.n===w.prev&&!r.doc)
  if(!row)return null
  const locked={...row.fixed},t=B.all.get(row.id)
  if(row.carry){
   const data=B.incoming(row.parent,row.id).data
   for(const k of row.carry)if(k in data)locked[k]=data[k]
  }
  const wrong=t.fields.filter(f=>f.id in locked&&w.x[f.id]!==locked[f.id])
  const need=row.wait.map(n=>B.all.get(trackInfo.rows[n-1].id).name)
  const issue=need.length?'交班前置　/　先完成'+need.join('、')+'。':wrong.length?'交班基准　/　'+wrong.map(f=>f.label+' 应为 '+R.display(f,locked[f.id])).join('，'):''
  return {...row,locked,issue,wrong}
 }
 function finish(s,note){
  const pending=track(s)
  B.check(!s.sealed&&pending?.complete,'请先逐项收齐本班回执。')
  B.check(typeof note==='string'&&note.trim()&&note.length<=120,'请填写交班要点。')
  s.sealed={note,at:s.time,step:s.events.length+1}
 }
 return {cases,attach,start,track,task,finish,day}
})()
