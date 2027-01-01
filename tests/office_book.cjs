const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict')
const [P,O,B,F,V,D,M,Q,W,H,L,R,G,T,X,I,J,K,Hd,Lv,Day,Alloc]=require('./workroom.cjs')('[OfficeProduct,OfficeBook,SeasonBook,OfficeCases,SeasonReview,OfficeData,OfficeMedia,OfficeQuality,OfficeVoice,OfficePromo,OfficeBudget,OfficeRouting,OfficeCoach,OfficeCarrier,OfficePartner,OfficeIntent,OfficeWorkshop,OfficeResearch,OfficeHandoff,OfficeBroadcast,OfficeDaily,OfficeBalance]')
let ok=0,bad=0
function verify(s){
 assert.deepEqual(O.replay(O.file(s)),s)
 for (const c of s.cards){
  if(c.production){
   B.audit(c.production)
   const journal={v:1,source:c.production.base.anchor,events:c.ledger}
   assert.deepEqual(B.replay(c.production.base,journal),c.production)
   V.report(c.production,c.ledger)
  }
 }
}
const full=F.make('journey')
verify(full)
console.log('journey',full.rows.length,full.cards[0].production.closed)
const day=F.make()
verify(day)
console.log('sample',day.day,day.events.length,day.cards.map(c=>[P.key(c),c.stage,c.purchase?.unit,c.production?.orders.length]))
const late=F.make('year')
verify(late)
console.log('late',late.events.length,late.cards[0].production.periods[0].contribution)

function accept(s,id,op,d={},by){
 const next=O.perform(s,[O.command(s,id,op,d,by)])
 ok++
 return next
}
function block(s,id,op,d={},by,why){
 const json=JSON.stringify(s)
 assert.throws(()=>accept(s,id,op,d,by),why,op+' must not advance')
 assert.equal(JSON.stringify(s),json)
 bad++
}
const carry=F.make('swap')
assert.equal(carry.cards[0].after.at(-1).kind,1)
for(const scene of [day,full,carry,late,F.make('feedback'),F.make('recall')]){
 verify(scene)
 const snapshot=O.file(scene)
 assert.deepEqual(JSON.parse(O.serialize(scene,'day')),{scenario:'day',run:snapshot})
 const timeline=D.timeline(scene),frames=[]
 assert.equal(timeline(0).batches,0)
 const prefix=O.start()
 for(const e of snapshot.events){
  O.record(prefix,e)
  assert.equal(prefix.rows.length,e.seq)
  const a=D.totals(prefix.cards),frame=timeline(e.seq)
  assert.equal(frame.day,prefix.day)
  if(e.id){
   const {d,id,rev}=prefix.cards[e.id-1]
   assert.deepEqual(frame.product,{d,id,rev})
  }
  for(const k of ['batches','orders','free','locked','sold','net','cash','contribution'])assert.equal(frame[k],a[k])
  frames.push(structuredClone(frame))
  D.tasks(prefix)
 }
 for(let n=frames.length;n;n--)assert.deepEqual(timeline(n),frames[n-1])
 const stop=Math.floor(frames.length/2)
 assert.deepEqual(O.at(scene,stop),O.replay(O.file(scene,stop)))
 assert.throws(()=>timeline(scene.events.length+1))
 assert.deepEqual(prefix,scene)
}
const badInput=(fn)=>{
 const data=O.file(day)
 fn(data)
 assert.throws(()=>O.replay(data))
 bad++
}
badInput(a=>a.events[4].seq++)
badInput(a=>a.events[10].id='1')
badInput(a=>a.events[50].day++)
badInput(a=>a.events.at(-1).d.job='unknown/0')
badInput(a=>a.events[0].d.design.price=499.01)
badInput(a=>a.events[0].d.design.name='超级防水外套')
badInput(a=>a.events[0].d.design.name='<b>高领</b>')
badInput(a=>a.events[0].d.design.name='=SUM(1,2)')
badInput(a=>a.events[0].d.design.code=['MX-01'])
badInput(a=>a.events[0].d.design.name='高领\n衬衫')
badInput(a=>a.events[0].op='constructor')
badInput(a=>a.events.at(-1).by=11)
badInput(a=>a.events[4].d.extra=2)
badInput(a=>a.events.length=4100)
badInput(a=>a.discount=0)
// The original approved media cannot be reused after returning to design.
let early=O.replay(O.file(day),day.rows.find(r=>r.op==='seal').seq)
assert.equal(early.cards[0].stage,'cost')
const original=early.cards[0].d,art=O.copyDefaults(original)
early=accept(early,1,'copy',art)
early=accept(early,1,'proof',{pass:true,advice:''})
const film=M.preset(early.cards[0])
early=accept(early,1,'cut',film)
block(early,1,'copy',{...art,title:art.title+' 新'})
early=accept(early,1,'replan',{reason:'更换领型'})
assert.equal(early.cards[0].proofs[0].state,'archived')
assert.equal(early.cards[0].cuts[0].state,'archived')
early=accept(early,1,'edit',{design:{...original,neck:1}})
early=accept(early,1,'sample')
early=accept(early,1,'measure',{size:1,visual:0,actual:P.grade(original,1)})
early=accept(early,1,'seal')
assert.equal(early.cards[0].proofs[0].design.neck,0)
assert.equal(M.approved(early.cards[0]),undefined)
assert(D.tasks(early).some(t=>t.title.includes('准备上新')))
block(early,1,'cut',film)
block(early,1,'checkCut',{id:1,pass:true,note:''})
block(early,1,'copy',art)
early=accept(early,1,'copy',O.copyDefaults(early.cards[0].d))
verify(early)
// A released movie requires the same channel artwork, not just the same batch.
let showing=accept(day,1,'cut',M.preset(day.cards[0]))
block(showing,1,'placeCut',{id:1,store:0})
showing=accept(showing,1,'checkCut',{id:1,pass:true,note:''})
showing=accept(showing,1,'placeCut',{id:1,store:0})
const req=showing.cards[0].mail.at(-1).id
showing=accept(showing,1,'push',{id:req,result:'unknown'})
block(showing,1,'push',{id:req,result:'success'})
block(showing,1,'publish',{store:0,price:42000,floor:39900})
showing=accept(showing,1,'poll',{id:req,result:'failed'})
showing=accept(showing,1,'redo',{id:req,note:'复核单号'})
showing=accept(showing,1,'push',{id:req,result:'success'})
assert.equal(M.present(showing.cards[0],0).id,1)
showing=accept(showing,1,'publish',{store:0,price:42000,floor:39900})
showing=accept(showing,1,'list',{store:0})
showing=accept(showing,1,'push',{id:req+1,result:'success'})
assert.equal(M.present(showing.cards[0],0).id,1)
showing=accept(showing,1,'copy',{...art,look:2})
showing=accept(showing,1,'proof',{pass:true,advice:''})
showing=accept(showing,1,'publish',{store:0,price:42000,floor:39900})
showing=accept(showing,1,'list',{store:0})
showing=accept(showing,1,'push',{id:req+2,result:'success'})
assert.equal(M.present(showing.cards[0],0),undefined)
block(showing,1,'placeCut',{id:1,store:0})
verify(showing)
// Quarantine never removes the actual goods or changes completed sales.
let stopped=F.make('recall'),c=stopped.cards[0],lot=c.production
const already=D.totals(day.cards),held=D.totals(stopped.cards)
assert(held.quarantined>0)
assert.equal(held.quarantined+held.free,already.free)
assert.equal(held.value,already.value)
assert.equal(held.contribution,already.contribution)
const sale={items:[0,1,0,0],store:0,first:0,mode:0,cut:0,ads:0,ref:'MX-TEST01'}
for(const op of ['lock','custBuy'])block(stopped,1,op,sale,undefined,/暂停/)
block(stopped,1,'clearLot',{pass:true,note:'提前恢复'})
block(stopped,1,'pick',{id:2,at:1,sku:1,qty:2,code:P.sku(c,1)},undefined,/暂停/)
block(stopped,1,'send',{at:1,qty:[0,1,0,0]},undefined,/暂停/)
stopped=accept(stopped,3,'lock',sale)
for(let i=0;i<2;i++)stopped=accept(stopped,1,'verifyBin',{at:i,stock:lot.stock[i],aside:lot.hold[i]})
assert(Q.checked(stopped.cards[0],0))
stopped=accept(stopped,1,'confirm',{id:3})
assert(!Q.checked(stopped.cards[0],0))
assert(Q.checked(stopped.cards[0],1))
verify(stopped)
const old=F.make('feedback')
block(old,1,'rate',{id:1,sku:1,stars:3,topic:0,note:'重复评价'})
block(old,1,'reply',{id:1,answer:'我们保证永久返现'})
block(old,1,'improve',{id:1,field:1,goal:108,note:'未改变'})
assert(W.suggest(old.cards[0],0).goal===112)
const during=accept(old,1,'reply',{id:1,answer:'我们会核对原单和尺寸。'})
block(during,1,'replyCheck',{id:1,pass:true,note:''},5)
assert.equal(during.cards[0].production.closed,true)
const year2=accept(accept(O.start(),0,'tick',{until:365}),0,'tick',{until:395})
const created=accept(year2,1,'create',{design:P.baseDesign(0,'MX-22',year2.day),parent:0,mode:0})
assert.equal(created.day,395)
verify(created)
// Selling two units under a promotion, returning one, and confirming
// the actual fund request must all use the exact same offer.
let launch=O.replay(O.file(full),full.rows.find(r=>r.op==='lock').seq-1)
const proposal={name:'双件试购',store:0,start:4,end:5,limit:2,ads:650,cut:2000}
launch=accept(launch,1,'promote',proposal)
block(launch,1,'promote',proposal)
block(launch,1,'vetPromo',{id:1,pass:true,note:''},4)
launch=accept(launch,1,'vetPromo',{id:1,pass:true,note:''})
assert.equal(H.active(launch,launch.cards[0],0),undefined)
launch=accept(launch,0,'tick',{until:4})
const cust={...sale,items:[0,2,0,0],cut:2000,ads:1300}
block(launch,1,'custBuy',{...cust,cut:0})
block(launch,1,'custBuy',{...cust,ads:0})
block(launch,1,'custBuy',{...cust,items:[0,3,0,0],ads:1950})
launch=accept(launch,1,'custBuy',cust)
assert.equal(H.left(launch.cards[0],launch.cards[0].promos[0]),0)
const at={at:0,id:1}
launch=accept(launch,1,'pick',{...at,qty:2,sku:1,code:P.sku(launch.cards[0],1)})
launch=accept(launch,1,'ship',at)
launch=accept(launch,1,'custSign',at)
launch=accept(launch,1,'claim',{id:1,sku:1,qty:1,reason:0})
launch=accept(launch,1,'take',{...at,good:1})
block(launch,1,'refund',{id:1,amount:41900})
launch=accept(launch,1,'refund',{id:1,amount:39900})
launch=accept(launch,1,'confirm',{id:1})
let lt=launch.cards[0].production
launch=accept(launch,1,'bill',{id:1,amount:B.due(lt,lt.orders[0])})
lt=launch.cards[0].production
const check=B.balance(lt,lt.orders[0])
assert.equal(check.net,39900)
assert.equal(check.refund,39900)
assert.equal(check.gain,39900-lt.base.unit-1300-lt.orders[0].fee-check.freight)
assert.equal(H.left(launch.cards[0],launch.cards[0].promos[0]),0)
launch=accept(launch,0,'tick',{until:6})
assert.equal(H.state(launch,launch.cards[0],launch.cards[0].promos[0]),'expired')
verify(launch)
console.log('All starting scenarios and journal prefixes verified')

for(const m of [1,12,48])for(const l of [0,36])for(const cut of [0,1301,2000])for(const back of [0,m]){
 const probe=F.make('journey',{m,l,cut,back,ads:1050})
 const {production:t,purchase}=probe.cards[0]
 const a=B.totals(t),sold=m+l-back
 assert.equal(a.sold,sold)
 assert.equal(a.contribution,(41900-cut-purchase.unit)*sold-(B.stores[0][1]+1050)*(m+l)-1200-(back?800:0))
 assert.equal(a.contribution,a.cash+a.value)
 assert(t.closed)
 assert.equal(t.periods.length,back?2:1)
 verify(probe)
}
console.log('36 counterfactual journeys reconciled to the cent')

{
 const draft=L.draft(day),cap=L.used(day),c=day.cards[5],idx=c.d.shape
 const low=structuredClone(draft)
 low.amounts[idx]=cap[idx]
 block(day,0,'proposeBudget',{...draft,amounts:[0,0,0,1]})
 let f=accept(day,0,'proposeBudget',low)
 block(f,0,'reviewBudget',{proposal:121,pass:true,reason:'校验'},0)
 const pass={proposal:121,pass:true,reason:'先按在制委托执行'}
 let late=accept(f,6,'approve')
 block(late,0,'reviewBudget',pass)
 verify(accept(late,0,'reviewBudget',{...pass,pass:false}))
 f=accept(f,0,'reviewBudget',pass)
 block(f,6,'approve')
 verify(f)
 f=accept(f,0,'proposeBudget',draft)
 f=accept(f,0,'reviewBudget',{...pass,proposal:123})
 verify(accept(f,6,'approve'))
 block(accept(f,0,'tick',{until:draft.until+1}),6,'approve')
 for(const s of [day,full,late,carry]){
  const a=L.realized(s),g=D.totals(s.cards)
  assert.equal(a.net,g.net)
  assert.equal(a.contribution,g.contribution)
  assert.equal(B.sum(a.stores.map(q=>q.margin))-a.loss,g.contribution)
 }
 console.log('Buying cap, approval race, calendar and channel roll-up checked')
}

{
 const params={...R.defaults(day),when:3}
 const v=R.plan(day,params)
 assert.equal(v.held.length,1)
 const work=R.propose(day,params,[],'派工前核对实际单据')
 verify(work)
 assert.equal(work.jobs.length,1+v.chosen.length)
 assert.equal(R.plan(work,params).chosen.length,0)
 const id=4,a=day.cards[id-1]
 let copy=accept(work,id,'arrival',{roll:O.unique(work,'roll'),arrived:P.short(a),bad:B.zero()})
 copy=accept(copy,id,'takeJob',{job:120},work.jobs[0].to)
 const [r]=R.evidence(copy,copy.jobs[0])
 assert.equal(r.op,'arrival')
 copy=accept(copy,id,'proof',{pass:true,advice:'上新素材齐备'})
 block(copy,id,'finishJob',{job:120,proof:copy.rows.length},work.jobs[0].to)
 copy=accept(copy,id,'finishJob',{job:120,proof:r.seq},work.jobs[0].to)
 verify(accept(copy,id,'reviewJob',{job:120,pass:true,reason:'核准到料凭证'}))
 copy=accept(copy,id,'reviewJob',{job:120,pass:false,reason:'请补充办理'});verify(copy)
 block(copy,id,'finishJob',{job:120,proof:r.seq},work.jobs[0].to)
 verify(accept(copy,id,'retireJob',{job:120,reason:'已由其他同事核验'}))
 console.log(v.chosen.length,'assignments triaged, duplicate runs, proof and return tested')
}

{
 for(const id of ['day','recall','year','swap','journey','blank','feedback']){
  const s=F.make(id),raw=JSON.stringify(s)
  const result=G.plan(s),end=result.copy
  assert.equal(JSON.stringify(s),raw)
  console.log('guided',id,result.steps.length,'D'+end.day,'next',result.halted?.why,'stages',end.cards.map(c=>c.production?.closed?'✓':c.stage).join(),'open',D.tasks(end).length)
  if(!end.cards.every(c=>c.production?.closed)){
   console.log('blocked',G.suggestions(end).map(q=>[q.label,q.id,q.cmd?.op]),end.rows.at(-1))
  }
  verify(end)
  assert(end.cards.every(c=>c.production.closed))
  assert.equal(D.totals(end.cards).receivable,0)
  assert.equal(D.totals(end.cards).payable,0)
  assert.equal(D.tasks(end).length,0)
  if(id==='feedback')assert.equal(end.cards[0].voice[0].fix.stage,'verified')
 }
}

{
 const id=2,at=1,lot=day.cards[0],o=lot.production.orders[id-1],b=o.boxes.find(x=>x.at===at)
 let w=accept(day,1,'pick',{id,at,sku:1,qty:2,code:P.sku(lot,1)})
 const book={id,at,carrier:2,grams:T.weight(lot,b.lots)}
 block(day,1,'bookWay',book)
 block(w,1,'bookWay',{...book,grams:200000})
 w=accept(w,1,'bookWay',book)
 const prior=T.find(w.cards[0],id,at)
 block(w,1,'bookWay',book)
 block(w,1,'unpick',{at,id,reason:'有面单'})
 w=accept(w,1,'cancelWay',{serial:prior.serial,reason:'称重复核后更换线路'})
 w=accept(w,1,'bookWay',{...book,carrier:1})
 const {serial}=T.find(w.cards[0],id,at)
 assert.notEqual(serial,prior.serial)
 w=accept(w,1,'ship',{id,at})
 block(w,1,'scanWay',{serial,step:2})
 block(w,1,'scanWay',{serial:prior.serial,step:1})
 w=accept(w,1,'scanWay',{serial,step:1})
 w=accept(w,1,'delay',{id,at})
 block(w,1,'scanWay',{serial,step:2})
 w=accept(w,1,'locate',{id,at})
 w=accept(w,1,'scanWay',{serial,step:2})
 w=accept(w,1,'custSign',{id,at})
 block(w,1,'scanWay',{serial,step:2})
 assert.equal(T.bySerial(w,serial).w.events.length,7)
 assert.equal(T.bySerial(w,serial).w.state,'signed')
 verify(w)
 const finish=G.plan(w).copy
 verify(finish)
 assert(T.list(finish).every(({w})=>['signed','cancelled'].includes(w.state)))
 console.log('waybills',T.list(finish).length,'including independently tracked exchanges')
}

{
 let s=accept(day,4,'plan',{line:1,start:5,note:'先锁定预计工位'})
 s=accept(s,4,'issuePO',{note:'请补交上批未齐的面料。'})
 block(s,4,'promisePO',{eta:6,note:'先预排'},9)
 s=accept(s,4,'promisePO',{eta:6,note:'首批到料后复核'})
 s=accept(s,4,'decidePO',{pass:true,note:'同意更改交付日'})
 assert(!s.cards[3].plan)
 const q=[1500,0,0,0],a={qty:q,eta:6}
 s=accept(s,4,'advisePO',a)
 block(s,4,'advisePO',a)
 s=accept(s,4,'advisePO',{qty:X.remaining(s.cards[3]),eta:6})
 const d=s.cards[3].po.docs[0],arrival={roll:d.roll,arrived:q,bad:[100,0,0,0]}
 block(s,4,'arrival',{...arrival,roll:'RL-XXX'})
 block(s,4,'arrival',{...arrival,arrived:[1800,0,0,0]})
 s=accept(s,4,'arrival',arrival)
 block(s,4,'withdrawPO',{no:1,note:'测试不能撤回'})
 block(s,4,'advisePO',{qty:[100,0,0,0],eta:6})
 const dispute=accept(s,4,'answerPO',{no:1,accept:false,note:'需现场复核数量'})
 assert(G.plan(dispute,4).halted)
 s=accept(dispute,4,'settlePO',{no:1,eta:6,note:'共同复核后同意等量补料'})
 const end=G.plan(s).copy;verify(end)
 assert(end.cards.every(c=>c.production?.closed))
 assert.equal(end.cards[3].po.state,'complete')
 assert.equal(end.cards[3].purchase.total,day.cards[3].purchase.total)
 console.log('Factory acceptance, partial dispatch, supplier dispute and replacement reconciled')
}

{
 const before=JSON.stringify(day)
 const make=(q)=>I.parse(day,q)
 const nw=make('新建款号 FN-08 款名 雪境风衣 浅杏 长风衣 翻领 衣长105 售价529 底价479 首单60件')
 assert.equal(nw.d.shape,2)
 assert.equal(nw.d.name,'雪境风衣')
 assert.equal(nw.d.length,105)
 assert.equal(nw.d.tone,4)
 assert.equal(B.sum(nw.d.lots),60)
 verify(accept(day,7,'create',{design:nw.d,mode:0,parent:0}))
 assert.deepEqual(make('YW-01 追单60件').d.lots,[9,24,18,9])
 assert.deepEqual(make('YW-01 补货 配码 0/4/8/0').d.lots,[0,4,8,0])
 assert.deepEqual(make('YW-01 华东调拨 M 码 2 件 到华南').d,{qty:[0,2,0,0],at:0})
 assert.equal(make('YW-01 加色 绛红 30件').d.tone,2)
 assert.equal(make('YW-01 直播间优惠15元 限15件 活动3天 投放8元').d.cut,1500)
 assert.deepEqual(make('YW-01 品牌店下单 M码2件、L码3件').d.items,[0,2,3,0])
 assert.deepEqual(make('XX-2299 品牌店下单 M2').choices,[])
 assert.throws(()=>make('YW-01 调拨 M2'))
 assert.throws(()=>make('YW-01 追单 S20 M40 共50件'))
 assert.throws(()=>make('YW-01 追单 500件'))
 assert.equal(make('不要追单30件'),null)
 assert.equal(JSON.stringify(day),before)
 console.log('6 document drafts, ambiguity, quantity and no-write assertions checked')
}
{
 const c=day.cards[0],d={basis:K.basis(c).seq,store:0,total:16000,pick:1,title:K.suggested(c),note:'试验报告'}
 const s=accept(day,1,'study',d)
 assert.deepEqual(s.cards[0].production,c.production)
 assert.equal(K.compare(c,0,999999,0).list.length,8)
 block(day,1,'study',{...d,total:333})
 block(day,1,'study',{...d,basis:0})
 block(day,1,'study',{...d,title:'永久防水'})
 block(s,1,'study',d)
 verify(s)
 console.log('Synthetic keyword, pricing and independent report verified')
}
{
 const c=day.cards[1]
 assert.equal(c.stage,'sew')
 for(const order of [0,1,2])for(const limit of [4,12,48]){
  let s=accept(day,2,'splitLot',{order,limit,note:'按前序汇总件数分码'})
  const {prior,previous,ties}=s.cards[1].room
  assert.equal(B.sum(prior),30)
  assert.equal(previous,30)
  assert.equal(B.sum(ties.filter(t=>t.no).map(t=>t.qty)),42)
  assert.equal(ties[0].no,0)
  block(s,2,'report',{qty:1,bad:0})
  block(s,2,'repair',{qty:2,failed:0})
  block(s,2,'splitLot',{order,limit,note:'重复分扎'})
  block(s,2,'finishTie',{no:1,bad:0,issue:0})
  s=accept(s,2,'openTie',{no:1,team:0})
  block(s,2,'openTie',{no:1,team:1})
  block(s,2,'finishTie',{no:1,bad:1,issue:0})
  s=accept(s,2,'finishTie',{no:1,bad:1,issue:2})
  assert.equal(s.cards[1].repair,3)
  block(s,2,'finishTie',{no:1,bad:1,issue:2})
  s=accept(s,2,'inspectTie',{no:1,qty:1,failed:1,note:'退回再修'})
  block(s,2,'inspectTie',{no:1,qty:2,failed:1,note:'超出待修'})
  const end=G.plan(s).copy
  J.ensure(end.cards[1])
  verify(end)
  assert(end.cards.every(v=>v.production?.closed))
  assert.equal(P.packed(end.cards[1]),72)
 }
 console.log('9 cutting plans bridged from 30 prior units to 72 good units, all 6 lots closed')
}
{
 const pack=Hd.envelope(day,'day',120)
 const j=day.jobs[0]
 const target=day.cards[3]
 let work=accept(day,4,'takeJob',{job:120},j.to)
 work=accept(work,4,'arrival',{arrived:P.short(target),bad:B.zero(),roll:'RL-104'})
 work=accept(work,4,'finishJob',{job:120,proof:122},j.to)
 const reply=Hd.envelope(work,'day',120,120)
 const read=Hd.check(pack)
 assert(!read.isReply)
 assert(Hd.check(reply).isReply)
 const same=Hd.combine(day,'day',reply).next
 assert.deepEqual(same,work)
 assert.throws(()=>Hd.combine(same,'day',reply),/已回报/)
 const side=accept(day,1,'memo',{target:0,to:2,note:'个人复核记录'},3)
 const rebased=Hd.combine(side,'day',reply)
 assert.equal(rebased.offset,1)
 assert.equal(rebased.finished.proof,123)
 assert.equal(rebased.next.rows[122].op,'arrival')
 verify(rebased.next)
 const stale=accept(day,4,'memo',{target:0,to:2,note:'有人办理'},3)
 assert.throws(()=>Hd.combine(stale,'day',reply),/已变化/)
 assert.throws(()=>Hd.combine(accept(day,0,'tick',{until:8}),'day',reply),/营业日/)
 assert.throws(()=>Hd.combine(day,'swap',reply))
 assert.throws(()=>Hd.check(Hd.envelope(accept(work,1,'memo',{target:0,to:2,note:'附加记录'},3),'day',120,120)))
 assert.throws(()=>Hd.check({...reply,base:0}))
 assert.throws(()=>Hd.check({...reply,job:121}))
 console.log('Handoff resolved, unrelated work retained, duplicate, wrong origin and stale replies held')
}
{
 const s=F.make('day'),snap=JSON.stringify(s),v=Lv.preview(s,s.cards[0],1,1,20)
 assert.equal(JSON.stringify(s),snap)
 assert(v.sold>0&&v.messages===4&&v.rows.some(r=>r.block))
 const out=Lv.commit(v)
 assert.equal(out.cards[0].shows[0].links.length,v.selected.length)
 assert.equal(out.cards[0].production.orders.length,4+v.selected.length-4)
 verify(out)
 assert.throws(()=>Lv.commit(Lv.preview(s,s.cards[0],0,0,4,[0,1,2,3])))
 let promo=accept(s,1,'promote',{name:'主码限三件',cut:1000,ads:200,store:0,start:5,end:7,limit:3})
 promo=accept(promo,1,'vetPromo',{id:1,pass:true,note:'确认活动'})
 const a=Lv.preview(promo,promo.cards[0],0,1,8)
 assert.equal(a.sold,3)
 assert(a.rows.some(r=>r.block?.includes('额度')))
 const b=Lv.commit(a)
 assert.equal(b.cards[0].production.orders[4].ads,600)
 assert.equal(b.cards[0].refs[4].promo,1)
 const tampered=O.file(b)
 tampered.events.at(-1).d.selected[0]=1
 assert.throws(()=>O.replay(tampered))
 verify(b)
 const plan=G.plan(b,0,'sell',360)
 assert(plan.copy.cards.every(c=>c.production?.closed))
 console.log('Local broadcasts stop at size capacity and campaign limits, group checks and clearing verified')
}
{
 let checked=0
 for(const s of [day,full,late,F.make('blank'),F.make('recall'),G.plan(day).copy,accept(day,0,'tick',{until:45})]){
  const y=Day.view(s)
  let period
  for(const d of y.days)for(const n of [1,3,7,0]){
   const r=Day.range(s,d.day,n,period),actual=D.totals(r.snapshot.cards)
   if(period?.day===d.day)assert.equal(r.snapshot,period.snapshot)
   if(period&&period.end!==r.end)assert.notEqual(r.snapshot,period.snapshot)
   period=r
   for(const k of Day.keys){
    assert.equal(actual[k],r.after[k])
    assert.equal(r.diff[k],B.sum(r.rows.map(v=>v.diff[k])))
    assert.equal(r.diff[k],B.sum(r.items.map(v=>v.diff[k])))
    assert.equal(r.before[k]+r.diff[k],r.after[k])
    checked++
   }
  }
 }
 // Even at the same sequence and date, a switched or updated book is a new cut.
 const a=F.make('day'),b=F.make('day'),old=Day.range(a,2,1)
 assert.notEqual(Day.range(b,2,3,old).snapshot,old.snapshot)
 O.record(a,O.command(a,0,'tick',{until:45}))
 const refreshed=Day.range(a,2,7,old)
 assert.notEqual(refreshed.snapshot,old.snapshot)
 assert.deepEqual(refreshed,Day.range(a,2,7))
 console.log('Daily opening, range change and closing tied to receipts and lots:',checked)
}
{
 const input=F.make('day'),a=D.totals(input.cards)
 const p0=Alloc.select(Alloc.forecast(input))
 console.log('Warehouse allocation',p0.total,JSON.stringify(p0.groups))
 let tests=0
 for(const base of [0,2,10])for(const pct of [0,40,57,100])for(const rule of [0,1]){
  const cfg={rule,base,pct,days:7}
  const before=O.file(input),picked=Alloc.select(Alloc.forecast(input,0,cfg))
  if(!picked.total)continue
  const inFlight=Alloc.execute(input,picked)
  assert.deepEqual(O.file(input),before)
  assert.throws(()=>Alloc.execute(inFlight,picked))
  const after=D.totals(inFlight.cards)
  assert.equal(after.free+picked.total,a.free)
  assert.equal(after.transit,a.transit+picked.total)
  assert.equal(after.value,a.value)
  assert.equal(after.locked,a.locked)
  assert.equal(after.hold,a.hold)
  const todo=Alloc.lines(inFlight).filter(p=>p.m.status==='moving')
  for(const r of Alloc.forecast(inFlight,0,cfg).rows)if(r.moving.some(Boolean))assert.equal(r.qty,0)
  const ids=todo.map(p=>p.c.id+'-'+p.n)
  assert.throws(()=>Alloc.arrivals(inFlight,0,[ids[0],ids[0]]))
  assert.throws(()=>Alloc.arrivals(inFlight,0,[ids[0],'199-1']))
  const done=Alloc.arrivals(inFlight,0,ids)
  const end=D.totals(done.cards)
  assert.equal(end.value,a.value)
  assert.equal(end.free,a.free+a.transit)
  assert.throws(()=>Alloc.arrivals(done,0,ids))
  assert.equal(Alloc.select(Alloc.forecast(done,0,cfg)).total,0)
  verify(done)
  tests++
 }
 const recall=F.make('recall')
 assert.equal(Alloc.select(Alloc.forecast(recall,1)).total,0)
 console.log('Rebalanced both warehouses without changing units or value:',tests)
}
console.log('Manual action assertions',ok,'accepted',bad,'blocked')
