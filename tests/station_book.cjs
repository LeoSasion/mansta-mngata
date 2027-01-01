// Offline, deterministic exercise of every role and each transition guard.
const fs=require('node:fs'),assert=require('node:assert/strict'),path=require('node:path')
const src=['practice-data','case-library','case-checks','station-rules','station-book','station-sync','station-shifts','station-coach']
const [B,S,C,H]=new Function(src.map(k=>fs.readFileSync(path.join(__dirname,'..',k+'.js'),'utf8')).join('\n')+'\nreturn [StationBook,StationSync,StationCoach,StationShifts]')()
const R=B.R,s=B.initial(),act=cmd=>B.act(s,cmd),idOf=(id,b)=>({id,x:R.preset(id,b),art:B.art(id),type:b?'fix':'submit',b,n:0,ref:'',prev:0,note:''})
assert.equal(B.all.size,155)
assert.equal(R.tasks.size,155)
assert.equal(R.external.size,27)
for(const copy of ['保证能退','已成功到账','可以机洗','可机洗','Machine washable','Machine-washable','You can machine wash it.']){
 const cmd=idOf('09-11',0)
 cmd.art.copy=copy
 assert.ok(B.riskyReply(copy)&&B.outcome(cmd.id,cmd.x,undefined,cmd.art).issue,copy)
 assert.throws(()=>B.act(B.initial(),cmd))
}
for(const draft of ['Hand wash only.','This coat is not machine washable.', '不支持机洗。','不承诺免息。'])assert.equal(B.riskyReply(draft),false,draft)
let tried=0
for(const [id,item] of B.all){
 assert.ok(item.next.length&&item.next.every(k=>B.all.has(k)),id)
 assert.ok(B.systems[item.system])
 const p={...B.defaultPolicy(id),dual:true}
 act({id,type:'flow',p})
 for(const b of [0,1]){
  const cmd=idOf(id,b),r=B.outcome(id,cmd.x,p)
  assert.equal(!!r.issue,!!b,id)
  const {scenes,memo}=C.plan(cmd,p)
  assert.ok(memo&&scenes.length&&scenes.some(sc=>!!sc.result.issue!==!!b),id+' no valid alternate')
  for(const sc of scenes){
   assert.ok(sc.changes.length,id)
   B.artwork(sc.art)
   assert.deepEqual(B.outcome(id,sc.x,p,sc.art),sc.result)
  }
  for(const f of item.fields){
   if(!f.text){
    const valid=f.options?f.options.map((_,i)=>i):[f.min,f.max]
    for(const v of valid){
     const q=R.evaluate(id,{...cmd.x,[f.id]:v})
     assert.ok(q.title&&q.note&&q.stats.length&&!/NaN|undefined|null|Infinity/.test(JSON.stringify(q)),id+' '+f.id+' '+v)
     tried++
    }
   }
   assert.throws(()=>R.evaluate(id,{...cmd.x,[f.id]:f.text?'':f.options?f.options.length:f.max+1}))
  }
  assert.throws(()=>act({...cmd,type:b?'submit':'fix'}))
  const d=act(cmd)
  assert.throws(()=>act(cmd))
  const post=(type,note='',mode)=>act({type,n:d.n,note,...(mode==null?{}:{mode})})
  assert.throws(()=>post('run','',0))
  const again=type=>act({...cmd,x:R.preset(id),n:d.n,note:'核对证据后修改',type})
  if(b){
   assert.throws(()=>post('approve'))
   assert.throws(()=>act({...cmd,n:d.n,type:'resubmit',note:'只写备注无法绕过'}))
   again('resubmit')
  }else{
   assert.throws(()=>post('back'))
   post('back','需要核对')
   again('resubmit')
  }
  post('approve')
  assert.equal(d.status,'second')
  post('second')
  assert.equal(d.status,'ready')
  post('run','',b?2:1)
  assert.equal(d.status,'unknown')
  assert.throws(()=>post('run','',0))
  assert.throws(()=>again('retry'))
  post('query')
  if(b){
   assert.equal(d.status,'failed')
   again('retry')
   post('approve')
   post('second')
   post('run','',0)
  }
  assert.equal(d.status,'done')
  assert.throws(()=>post('query'))
  assert.throws(()=>post('run','',0))
  for(const k of item.next)R.evaluate(k,{...R.preset(k),...B.incoming(d,k).data})
  tried++
 }
}
const doc=s.docs[0],submit={...idOf('01-02',0),prev:doc.n}
act(submit)
assert.throws(()=>act(submit))
act({type:'time',hours:9})
assert.ok(B.overdue(s,s.docs.at(-1)))
assert.ok(!B.overdue(s,doc))
const rows=S.fixture(true)
assert.deepEqual(S.parse(S.table(rows)),rows)
assert.equal(S.inspect(s,rows).filter(Boolean).length,3)
assert.throws(()=>act({type:'batch',rows}))
assert.equal(s.imports.size,0)
act({type:'batch',rows:rows.slice(0,9)})
assert.throws(()=>act({type:'batch',rows:rows.slice(0,2)}))
for(const o of s.imports.values()){
 for(const id of S.routes(o)){
  const cmd=idOf(id,0)
  Object.assign(cmd.x,S.values(o,id))
  cmd.type=R.evaluate(id,cmd.x).issue?'fix':'submit'
  cmd.ref=o.key
  act(cmd)
  assert.throws(()=>act(cmd))
 }
}
const raw=JSON.parse(JSON.stringify(B.pack(s)))
assert.deepEqual(B.restore(raw),s)
raw.events[1].x.n=-100
assert.throws(()=>B.restore(raw))
console.log('OK', B.all.size,'stations',tried,'input checks',s.events.length,'replayed events',s.docs.length,'submissions',s.imports.size,'mock systems')

// A shift carries the previous operator's real actions in the replay stream.
// A free-play ledger cannot impersonate one or acknowledge missing receipts.
assert.throws(()=>B.act(B.initial(),{type:'shift',key:'rush'}))
for(const key of Object.keys(H.cases)){
 const state=H.start(key),post=cmd=>B.act(state,cmd)
 const pack=()=>JSON.parse(JSON.stringify(B.pack(state)))
 assert.throws(()=>post({type:'wrap',note:'提前交接'}))
 assert.equal(H.track(state).count,1)
 const bad=pack()
 bad.events[0].note+='错'
 assert.throws(()=>B.restore(bad))
 if(key==='refund'){
  const d=state.docs[1]
  assert.throws(()=>post({...idOf(d.id,0),b:d.b,n:d.n,prev:d.prev,type:'resubmit',note:'提前送审'}))
 }
 let limit=45
 while(H.track(state).next){
  assert.ok(limit-->0)
  const row=H.track(state).next,d=row.doc
  const move=(type,mode)=>post({type,n:d.n,note:'',...(mode==null?{}:{mode})})
  const start=()=>{
   const a={...idOf(row.id,0),prev:row.parent?.n||0,n:d?.n||0,b:d?.b||0,note:'核对原单与补件'}
   Object.assign(a.x,B.incoming(row.parent,row.id).data,H.task(state,a).locked)
   return a
  }
  switch(d?.status){
   case undefined:post(start());break
   case 'blocked':case 'returned':post({...start(),type:'resubmit'});break
   case 'failed':post({...start(),type:'retry'});break
   case 'pending':move('approve');break
   case 'second':move('second');break
   case 'ready':move('run',0);break
   case 'unknown':move('query');break
   default:assert.fail()
  }
  assert.deepEqual(H.track(state),H.track(B.restore(pack())))
 }
 assert.equal(H.track(state).count,6)
 assert.throws(()=>post({type:'wrap',note:'  '}))
 post({type:'wrap',note:'六项已签收。'})
 assert.throws(()=>post({type:'wrap',note:'重复交接'}))
 assert.deepEqual(B.restore(pack()),state)
 console.log('OK shift',key,state.events.length,'commands')
}

{
 const state=B.initial(),post=cmd=>B.act(state,cmd)
 const d=post(idOf('01-02',0)),initialDue=d.due
 const stepCmd=(type,name,note='')=>({type,n:d.n,step:d.history.at(-1).step,name,note})
 const old=stepCmd('assign','方宁')
 assert.throws(()=>post(stepCmd('assign','徐然')))
 post(old)
 assert.throws(()=>post(old))
 assert.throws(()=>post(stepCmd('passTo','陈舟')))
 assert.throws(()=>post({type:'approve',n:d.n,note:''}))
 post(stepCmd('passTo','陈舟','改由晚班复核'))
 assert.throws(()=>post(stepCmd('accept','方宁')))
 post({type:'time',hours:8})
 assert.equal(d.due,initialDue)
 post(stepCmd('accept','陈舟'))
 assert.throws(()=>post(stepCmd('accept','陈舟')))
 post({type:'approve',n:d.n,note:'已签'})
 assert.ok(d.history.at(-1).who.includes('陈舟')&&!d.assigned)
 post(stepCmd('assign','徐然'))
 assert.throws(()=>post({type:'run',n:d.n,mode:1,note:''}))
 post(stepCmd('accept','徐然'))
 post({type:'run',n:d.n,mode:1,note:''})
 post(stepCmd('assign','张弦'))
 post(stepCmd('accept','张弦'))
 post({type:'query',n:d.n,note:''})
 assert.throws(()=>post(stepCmd('assign','方宁')))
 assert.equal(d.status,'done')
 assert.deepEqual(B.restore(JSON.parse(JSON.stringify(B.pack(state)))),state)
 console.log('OK 3 handovers, owner changes, due times and original receipt')
}

{
 const state=H.day()
 assert.equal(state.docs.length,12)
 assert.equal(state.docs.filter(B.ended).length,2)
 assert.equal(state.docs.filter(B.waiting).length,4)
 assert.equal(state.docs[4].result.title,'到手价 ¥409')
 assert.equal(state.docs[1].x.sku,4)
 assert.equal(state.docs[1].x.received,236)
 assert.equal(state.docs[0].x.bad,4)
 assert.deepEqual(B.restore(JSON.parse(JSON.stringify(B.pack(state)))),state)
 const from=state.docs[0],id='17-04'
 for(const [checks,n,bad] of [['1111',4,1],['1011',4,0],['111',3,0],[undefined,4,0]]){
  const art=checks?{...B.art(id),checks}:B.art(id)
  assert.throws(()=>B.act(state,{...idOf(id,0),x:{n,bad},art,prev:from.n}))
 }
 assert.equal(B.incoming(state.docs[1],'03-03').data.inbound,0)
 assert.equal(B.incoming({id:'03-02',x:{sku:3,expect:90,received:70}},'03-03').data.inbound,20)
 console.log('OK dispatch demo pack, split release, scope, receipts and reinspection')
}
