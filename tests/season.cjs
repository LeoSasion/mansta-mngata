const assert=require('node:assert/strict')
const [P,S,O,F,A,B,C,H]=require('./workroom.cjs')('[OfficeProduct,OfficeSeason,OfficeBook,OfficeCases,OfficeData,SeasonBook,OfficeCouncil,OfficeHorizon]')
const base=F.make(),input=S.standard(base),note='复核款色和共享班次，保留后续追单额度。'
const post=(s,id,op,d)=>O.perform(s,[O.command(s,id,op,d)])
const send=(s,a=input)=>post(s,a.lines[0].id,'submitRange',{input:a,note})
const review=(s,pass=true)=>O.run(s,1,'reviewRange',{proposal:s.ranges[0].seq,pass,note})
const first=send(base),m=S.evaluate(base,input)
assert(m.total<=m.usable)
assert.equal(m.items.length,4)
assert.equal(A.tasks(first).find(t=>t.job.startsWith('season/')).who,1)
assert.throws(()=>send(first),/先复核/)
assert.throws(()=>send(base,{...input,budget:10000}),/预算/)
assert.throws(()=>send(base,{...input,lines:input.lines.concat(input.lines[0])}),/一次/)
assert.throws(()=>send(base,{...input,launch:base.day+2}),/备货截止/)
assert.throws(()=>send(base,{...input,lines:[{...input.lines[0],vendor:2,qty:8}]}),/起订/)
const time=post(first,0,'tick',{until:base.day+1})
assert.throws(()=>review(time),/退回重排/)
const returned=review(time,false)
assert.equal(returned.cards.length,base.cards.length)
assert.equal(S.active(returned).length,0)
const approved=review(first),r=approved.ranges[0]
assert.deepEqual(O.replay(O.file(approved)),approved)
O.replay(O.file(approved),undefined,t=>{
 if(t.documentQueue){
  A.tasks(t)
  H.forecast(t)
 }
})
assert.equal(approved.cards.length,base.cards.length+4)
const known=new Map()
for(const row of r.model.items){
 const c=approved.cards[row.child-1]
 assert.equal(c.parent,row.parent)
 assert.equal(c.stage,row.mode===2?'quote':'draft')
 if(row.mode===1){
  assert.throws(()=>post(approved,c.id,'request',{vendor:row.vendor}),/当前/)
 }else{
  assert.equal(c.request.total,row.total)
  for(const {day,n} of row.plan.slots)known.set(day,(known.get(day)||0)+n)
 }
}
for(const [day,total] of known){
 assert.equal(P.available(approved,2,day),P.available(base,2,day)-total)
 assert(P.available(approved,2,day)>=0)
}
assert.equal(H.forecast(base).normal.closing-H.forecast(approved).normal.closing,m.booked)
const child=r.model.items[0]
const changed=post(approved,child.child,'reject',{reason:note})
assert.equal(S.open(changed).length,S.open(approved).length-1)
assert.equal(H.forecast(changed).normal.closing-H.forecast(approved).normal.closing,child.total)
assert.throws(()=>review(approved),/已处理/)
for(let n=r.review.seq;n<r.end;n++){
 assert.equal(O.resumeAt(approved,n),r.end)
 assert.throws(()=>O.replay(O.file(approved,n)),/缺失/)
}
const modified=O.file(approved)
modified.events[r.review.seq].d.design.lots[0]++
assert.throws(()=>O.replay(modified),/明细不符/)
console.log('Assortment',m.qty,'pieces across',m.items.length,'styles. Capacity, new colour sample, budget, pending quotation, return and full replay passed.')
