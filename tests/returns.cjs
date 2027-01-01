const assert=require('node:assert/strict')
const [P,O,B,F,D,G,W,L,R]=require('./workroom.cjs')('[OfficeProduct,OfficeBook,SeasonBook,OfficeCases,OfficeData,OfficeCoach,OfficeWorkshop,OfficeLines,OfficeResolution]')
const post=(s,id,op,d={},by)=>O.perform(s,[O.command(s,id,op,d,by)])
let checks=0
function audit(s){
 for(const c of s.cards)if(c.production){
  const t=c.production,book=B.totals(t)
  let gain=0,net=0,received=0
  for(const o of L.stores(c)){
   const result=L.byOrder(c,o)
   const verify=(amounts,b)=>{
    for(const [a,k] of [['gain','gain'],['net','net'],['kept','n'],['refund','refund']])assert.equal(amounts[a],b[k])
    assert.equal(amounts.gross-amounts.discount-amounts.refund,amounts.net)
    assert.equal(amounts.ads,o.ads)
    assert.equal(amounts.outbound+amounts.reverse,b.freight)
    assert.equal(amounts.cost+amounts.gain,b.amount)
    checks++
   }
   verify(result.estimate,B.balance(t,o))
   if(result.posted){
    verify(result.amounts,o.adjustment?.original||B.balance(t,o))
    gain+=result.amounts.gain;net+=result.amounts.net
    assert.equal(result.paid+result.remaining,result.amounts.cost+result.amounts.gain)
    received+=result.paid
   }
  }
  assert.equal(gain,book.margin)
  assert.equal(net,book.net)
  assert.equal(received,B.sum(t.cash.docs.filter(x=>x.order).map(x=>x.paid*x.sign)))
  for(const by of ['size','media','store','batch','style']){
   const rows=L.groups(s,c.id,by)
   assert.equal(B.sum(rows.map(r=>r.book.gain)),gain)
  }
 }
}
for(const id of ['day','year','swap','journey','recall','feedback']){
 const s=F.make(id),full=G.plan(s).copy
 audit(s)
 O.replay(O.file(full),undefined,audit)
}
for(const cut of [0,50,999,2000])for(const m of [1,11,35])for(const back of [0,m]){
 const s=F.make('journey',{m,l:3,back,cut,ads:347})
 audit(s)
}
const note='按原单复查顾客意见与处理证据'
const open=(s,order=3,kind=2,src)=>post(s,1,'raiseIssue',{id:order,kind,source:src||R.source(s,s.cards[0],s.cards[0].production.orders[order-1])[0].seq,due:s.day+2,note})
const first=s=>s.cards[0].issues[0]
const proof=s=>R.evidence(s,s.cards[0],first(s))
const result=(s,by=5,seq=proof(s),why=note)=>post(s,1,'caseResult',{issue:first(s).seq,proof:seq,note:why},by)
const review=(s,pass=true)=>post(s,1,'caseReview',{issue:first(s).seq,pass,note})
let s=open(F.make())
assert.throws(()=>open(s),/同类/)
assert.throws(()=>open(s,3,1),/改版/)
assert.throws(()=>result(s),/处理凭证/)
assert.throws(()=>review(s),/回执/)
s=post(s,1,'message',{id:1,note},5)
assert.equal(proof(s),0)
s=post(s,1,'message',{id:3,note},5)
assert.equal(proof(s),s.events.length)
assert.throws(()=>result(s,3),/责任岗位/)
s=result(s)
let invalidated=post(s,1,'message',{id:3,note},5)
assert.equal(R.status(invalidated,invalidated.cards[0],first(invalidated)),'依据有变')
assert.throws(()=>review(invalidated),/回执/)
s=review(s,false)
assert.throws(()=>result(s),/主管意见/)
s=result(s,5,proof(s),'根据主管意见补充顾客确认记录')
s=review(s)
assert.ok(first(s).closed)
assert.deepEqual(O.replay(O.file(s)),s)
assert.throws(()=>review(s),/结束/)
for(const [scenario,path,role,order] of [['feedback',1,0,1],['recall',0,2,3]]){
 const question=open(F.make(scenario),order,path),q=G.plan(question).copy
 assert(proof(q)>first(q).source)
 const closed=review(result(q,role))
 assert.ok(!D.tasks(closed).some(t=>t.job==='issue/'+first(q).seq))
 assert.deepEqual(O.replay(O.file(closed)),closed)
}
const sel=F.make('swap')
let mixed=G.plan(sel).copy
mixed=post(mixed,1,'carry')
mixed=post(mixed,1,'claim',{id:1,sku:2,qty:1,reason:0})
mixed=post(mixed,1,'take',{id:1,at:0,good:0})
mixed=post(mixed,1,'refund',{id:1,amount:mixed.cards[0].d.price})
mixed=post(mixed,1,'confirm',{id:1})
assert(L.allocate(mixed.cards[0],mixed.cards[0].production.orders[0],false).some(x=>x.estimated))
audit(mixed)
// Obtain actual cut tickets, receive and list batch 2, then bind picked
// units. A return to shelf must cancel the link before reallocation.
let state=post(F.make(),2,'splitLot',{limit:8,order:2,note})
const guided=G.plan(state).copy,i=guided.events.findIndex(v=>v.id===2&&['custBuy','lock'].includes(v.op))
const last=guided.events.findLast(v=>v.id===2&&v.op==='push'&&v.d.result==='success'&&v.seq<=i)
assert(last)
state=O.at(guided,last.seq)
const card=s=>s.cards[1]
const tie=W.get(card(state),1),store=card(state).listings.findIndex(v=>v?.pushed),sku=tie.sku
const items=B.zero();items[sku]=2
state=post(state,2,'lock',{store,cut:0,items,first:0,mode:0,ads:301,ref:O.unique(state)})
const pick=s=>post(s,2,'pick',{id:1,at:0,sku,qty:2,code:P.sku(card(s),sku)})
const tag=s=>post(s,2,'markTie',{id:1,at:0,no:1,qty:2})
assert.throws(()=>tag(state),/已拣/)
state=tag(pick(state))
assert.throws(()=>tag(state),/已拣/)
const unpicked=post(state,2,'unpick',{id:1,at:0,reason:note})
assert.equal(L.marked(card(unpicked),card(unpicked).production.orders[0]).length,0)
const release=s=>post(s,2,'releaseTie',{id:1,mark:card(state).marks[0].seq,note})
assert.ok(card(release(state)).marks[0].end)
state=post(state,2,'ship',{id:1,at:0})
assert.throws(()=>release(state),/待发/)
assert.deepEqual(O.replay(O.file(state)),state)
console.log('Reconciled',checks,'order and period amounts; ties, revisions, refunds, claims, evidence, review, material and authority passed.')
