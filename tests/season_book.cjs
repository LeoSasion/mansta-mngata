// Exercise separate lots with the actual journal. No browser or account needed.
const fs=require('node:fs'),assert=require('node:assert/strict'),path=require('node:path')
const src=['order-book','run-book','sample-room','run-proof','run-remedy','run-follow','run-scenes','season-book','season-source','season-plan','season-story','season-review']
const desk=fs.readFileSync(path.join(__dirname,'..','order-desk.js'),'utf8')
const follow=desk.slice(desk.indexOf(' function followSales('),desk.indexOf(' function snapshot('))
const stubs="const PilotUI={},Studio={productText:()=> 'fixture'},B=OrderBook,labels=B.labels,OrderDesk={token:()=> 'BOOK0002',followSales};\n"
const [Book,Source,Planner,Story,Review,ctx]=new Function('const noop=0;\n'+src.map((k,i)=>fs.readFileSync(path.join(__dirname,'..',k+'.js'),'utf8')+(i===0?'\n'+stubs+follow:'')).join('\n')+`
return [SeasonBook,SeasonSource,SeasonPlan,SeasonStory,SeasonReview,({prototype:x,order,cash})=>{
 const b=OrderBook.restore(order.prefix,order.events)
 const docs=b.orders.map(o=>({ref:o.ref,due:OrderBook.statement(o).due}))
 const bills=CashBook.replay([...docs,{ref:'PO-YW01-01',due:-840000}],cash).docs
 const sales=OrderDesk.followSales(b),all=[...x.prior,x.transfer]
 RunFollow.validate(all,sales,bills)
 return [all,{sales,prefix:b.prefix,lot:RunBook.state(x.log),packs:x.packs,bills}]
}]`)()
const {command,apply,totals,quote,combine,zero}=Book
let s,base,journal,accepted=0,blocked=0
let reviews=0
function checkReview(state,log){
 const snap=structuredClone(state)
 const summary=totals(state)
 for(const scope of [...new Set([0,1,Book.period(state).no])]){
  const {sets,target,delta,span}=Review.report(state,log?.events||[],scope)
  assert.equal(target,scope?span.contribution:summary.contribution)
  assert.equal(delta,scope?span.diff:summary.delta)
  for(const rows of sets)for(const r of rows){
   assert.equal(r.amount,r.items.reduce((total,x)=>total+x.amount,0))
   assert.equal(r.end,r.start+r.amount)
   for(const x of r.items)assert.ok(x.seq<=x.settled&&x.settled<=state.trail.length)
  }
  if(!scope){
   assert.equal(sets[0][0].amount,summary.net+summary.refund)
   assert.equal(sets[0][1].amount,0-summary.refund)
   assert.equal(sets[0][3].amount,0-summary.freight)
   assert.equal(sets[1][2].end,summary.cash)
   assert.equal(sets[1][3].amount+sets[1][4].amount,summary.value)
  }
  reviews++
 }
 assert.deepEqual(state,snap)
}
function seed(key){
 const data=Source.make(key)
 const [all,inputs]=ctx(data)
 const rows=Source.list(all,inputs),last=rows.at(-1)
 s=last.state;base=s.base;journal=all.at(-1).season
 assert.equal(base.price,41900)
 assert.equal(base.floor,39900)
 for(const r of rows)Book.audit(r.state)
 return {rows,data,inputs,all}
}
function doIt(op,p={}){
 const e=command(s,op,p),view=apply(s,e)
 const {state,journal:log}=Book.append(base,journal,e)
 assert.deepEqual(view,state)
 s=state;journal=log;accepted++
 checkReview(s,journal)
}
function refuse(op,p={},who){
 const before=structuredClone(s)
 const e=command(s,op,p,who)
 assert.throws(()=>apply(s,e),op)
 assert.throws(()=>Book.append(base,journal,e),op)
 assert.deepEqual(s,before);blocked++
}
function close(){
 doIt('count',{east:s.stock[0],south:s.stock[1]})
 refuse('send',{at:0,qty:[1,0,0,0]})
 doIt('close')
 assert.equal(totals(s).delta,0)
 assert.equal(Source.jobs([{state:s,base,i:0}]).length,0)
 refuse('close');refuse('recount')
}
function settle(){
 for(let doc=1;doc<=s.docs.length;doc++){
  const d=s.cash.docs[doc-1]
  if(!d.left)continue
  const row=s.cash.rows.length+1,amount=d.left,sign=d.sign
  doIt('pay',{doc,amount,serial:'SIM-'+(6000+row),sign})
  doIt('release',{doc,row})
  doIt('post',{doc,row})
 }
}
for(const [key] of Source.scenes){
 const {rows,inputs,all}=seed(key)
 assert.equal(rows.length,key==='multi'?3:1)
 if(journal){
  const t=all.at(-1)
  t.season.source='fake'
  assert.throws(()=>Source.list(all,inputs))
 }
}
seed('variant')
const lots=base.lots
assert.equal(base.unit,15700)
refuse('submit',{lots:[3,0,0,0]})
refuse('submit',{lots:[120,120,120,120]})
refuse('submit',{lots},5)
doIt('submit',{lots});doIt('revise',{reason:1});refuse('submit',{lots})
doIt('submit',{lots:[6,6,12,6]});doIt('approve')
doIt('produce',{qty:20,bad:3});doIt('repair',{qty:2});doIt('produce',{qty:10,bad:0})
refuse('receive',{lots:s.lots});doIt('repair',{qty:1});refuse('receive',{lots})
doIt('receive',{lots:s.lots})
const lock={store:0,first:0,cut:0,mode:0,ads:600,items:[1,0,0,0]}
refuse('lock',lock)
const price={store:0,price:43100,floor:41000}
refuse('publish',{...price,floor:39000});doIt('publish',price);refuse('list',{store:0},4)
doIt('returnPrice',{store:0});doIt('publish',{...price,price:43200});doIt('list',{store:0})
refuse('lock',{...lock,cut:3000});refuse('lock',{...lock,ads:990000})
doIt('lock',lock);doIt('publish',price);doIt('list',{store:0})
assert.equal(s.orders[0].price,43200);doIt('amend',{...lock,id:1})
assert.equal(s.orders[0].price,43100);doIt('void',{id:1})
assert.deepEqual(s.stock[0],s.lots)
settle();close()
seed('trial')
assert.equal(base.kind,1);assert.equal(base.label.includes('净售 3 件'),true)
doIt('submit',{lots:base.lots})
seed('short')
assert.equal(totals(s).transit,2)
refuse('arrive',{id:1,qty:zero()})
doIt('lost',{id:1})
assert.equal(totals(s).damaged,2)
doIt('send',{at:1,qty:[0,7,0,0]});refuse('arrive',{id:2,qty:[0,8,0,0]})
doIt('arrive',{id:2,qty:[0,6,0,0]});doIt('recover',{id:2})
assert.equal(s.stock[0][1],15)
settle();close()
assert.equal(totals(s).contribution,-29000)
seed('split')
const original=structuredClone(s)
const basket={...lock,first:1,items:[2,10,0,0],ads:6000,target:280000,returns:1}
const option=Planner.compare(s,basket,s.orders[0])[0]
assert.equal(option.q.mode,1)
assert.equal(option.savings,1200)
assert.equal(option.base,297600)
assert.equal(option.stress,269400)
assert.equal(option.limit,null)
assert.throws(()=>Planner.compare(s,{...basket,returns:11},s.orders[0]))
assert.equal(Planner.compare(s,{...basket,target:265000},s.orders[0])[0].limit,10400)
assert.deepEqual(s,original)
const p={...lock,id:1,items:[1,2,3,4],first:1}
assert.equal(quote(s,p,s.orders[0]).boxes.length,2)
assert.equal(quote(s,{...p,mode:1},s.orders[0]).boxes.length,1)
refuse('amend',{...p,mode:2})
refuse('amend',{...p,items:[12,99,12,12]})
refuse('send',{at:1,qty:[0,7,0,0]})
doIt('amend',p)
doIt('ship',{id:1,at:1})
refuse('void',{id:1});refuse('amend',p);doIt('delay',{id:1,at:1});refuse('sign',{id:1,at:1})
doIt('locate',{id:1,at:1});doIt('sign',{id:1,at:1})
refuse('claim',{id:1,sku:1,qty:1,reason:0})
doIt('ship',{id:1,at:0});doIt('sign',{id:1,at:0})
const req={id:1,sku:1,qty:1,reason:0}
doIt('claim',req);doIt('withdraw',{id:1});doIt('claim',req)
assert.ok(s.orders[0].claim.ref.endsWith('002'))
doIt('take',{id:1,at:0,good:0});refuse('withdraw',{id:1});refuse('bill',{id:1,amount:0})
refuse('refund',{id:1,amount:0})
for(const op of ['bounce','confirm']){
 doIt('refund',{id:1,amount:41900});doIt('timeout',{id:1})
 refuse('refund',{id:1,amount:41900});doIt(op,{id:1})
}
for(let sku=0;sku<4;sku++){
 const qty=s.orders[0].rest[sku]
 doIt('claim',{...req,qty,sku});doIt('take',{id:1,at:1,good:qty})
 doIt('refund',{id:1,amount:qty*41900});doIt('confirm',{id:1})
}
doIt('scrap',{at:0,qty:1,sku:1})
const amount=Book.balance(s,s.orders[0]).amount
assert.ok(amount<0)
doIt('bill',{id:1,amount})
assert.equal(s.cash.docs[1].sign,-1)
settle();close()
seed('bank')
assert.equal(s.cash.docs[1].pending.amount,192900)
const payment={doc:2,amount:192900,serial:'SIM-2001',sign:1}
refuse('pay',payment)
doIt('post',{doc:2,row:1});refuse('pay',payment);refuse('post',{doc:2,row:1})
payment.serial='SIM-2100'
refuse('pay',{...payment,sign:-1});doIt('pay',payment);doIt('reject',{doc:2,row:2})
doIt('pay',{...payment,serial:'SIM-2101'});doIt('release',{doc:2,row:3});doIt('fail',{doc:2,row:3})
settle();close()
assert.equal(totals(s).cash,-571200);assert.equal(totals(s).value,812000);assert.equal(totals(s).contribution,240800)
seed('closing')
refuse('close');doIt('recount')
doIt('count',{east:combine(s.stock[0],[1,0,0,0]),south:s.stock[1]})
refuse('writeoff');doIt('recount')
doIt('count',{east:combine(s.stock[0],[1,0,0,0],-1),south:s.stock[1]})
doIt('writeoff');refuse('close');close()
assert.equal(totals(s).contribution,226300)
const last=journal.events.at(-1)
for(const bad of [{...last,op:'__proto__'},{...last,op:['close']},{...last,invalid:1},{...last,seq:1},{...last,actor:0}]){
 const events=[...journal.events.slice(0,-1),bad]
 assert.throws(()=>Book.replay(base,{...journal,events}))
}
seed('credit')
const sealed=structuredClone(s.periods[0])
assert.equal(sealed.end.contribution,240800)
assert.equal(totals(s).contribution,240800)
doIt('withdraw',{id:1});assert.equal(s.orders[0].status,'done')
doIt('claim',{id:1,sku:1,qty:1,reason:0})
doIt('take',{id:1,at:0,good:1});doIt('refund',{id:1,amount:41900})
doIt('confirm',{id:1})
assert.equal(Book.due(s,s.orders[0]),-42700)
doIt('bill',{id:1,amount:343100});assert.ok(s.orders[0].gap)
doIt('bill',{id:1,amount:-42700})
assert.deepEqual(s.docs.map(d=>d.due),[-957000,385800,-42700])
refuse('claim',{id:1,sku:1,qty:1,reason:0})
settle()
assert.equal(Book.period(s).sold,-1);assert.equal(Book.period(s).diff,0)
assert.equal(Book.period(s).contribution,-28200)
close()
assert.equal(s.periods.length,2);assert.deepEqual(s.periods[0],sealed)
doIt('carry');refuse('carry');refuse('count',{east:s.stock[0],south:s.stock[1]})
assert.equal(totals(s).free,57);assert.equal(Book.period(s).opening,826500)
doIt('lock',lock);doIt('ship',{id:2,at:0});doIt('sign',{id:2,at:0})
doIt('bill',{id:2,amount:Book.due(s,s.orders[1])});settle();close()
assert.equal(s.periods.length,3);assert.equal(totals(s).free,56)
assert.deepEqual(s.periods[0],sealed)
seed('reprice')
assert.equal(s.orders[0].price,41900);assert.equal(s.channels[0].price,42900)
doIt('returnPrice',{store:1});doIt('publish',{store:1,price:42900,floor:40000});doIt('list',{store:1})
doIt('lock',{...lock,store:1})
assert.equal(s.orders[1].price,42900)
// Reserving an exchange protects the selected SKU in the actual shipping warehouse.
seed('exchange')
const swap={id:1,sku:1,qty:2,to:2,from:0},one={id:1}
refuse('exchange',{...swap,from:1})
refuse('exchange',{...swap,qty:11})
refuse('exchange',{...swap,to:1})
doIt('exchange',swap);assert.equal(totals(s).locked,2)
refuse('send',{at:0,qty:[0,0,17,0]})
refuse('reship',one);refuse('swapSign',one)
doIt('withdraw',one);assert.equal(totals(s).locked,0)
doIt('exchange',swap);doIt('take',{id:1,at:1,good:1})
refuse('withdraw',one);refuse('refund',{id:1,amount:83800})
doIt('reship',one)
assert.deepEqual(s.orders[0].rest,[2,8,2,0])
assert.equal(totals(s).hold,1);assert.equal(totals(s).locked,0)
refuse('confirm',one);refuse('reship',one);refuse('bill',{id:1,amount:0})
doIt('swapHold',one);refuse('swapSign',one);doIt('swapFind',one);doIt('swapSign',one)
refuse('swapSign',one)
assert.equal(Book.balance(s,s.orders[0]).refund,0)
assert.equal(Book.balance(s,s.orders[0]).freight,4400)
doIt('salvage',{at:1,sku:1,qty:1})
doIt('bill',{id:1,amount:468400});settle();close()
assert.equal(totals(s).sold,12)
assert.equal(totals(s).contribution,294400)
doIt('carry')
doIt('exchange',{...swap,sku:2,to:1,from:1});doIt('take',{id:1,at:0,good:2})
doIt('reship',one);doIt('swapSign',one)
doIt('claim',{id:1,sku:1,qty:1,reason:0});doIt('withdraw',one)
assert.equal(Book.due(s,s.orders[0]),-2000)
doIt('bill',{id:1,amount:-2000});settle();close()
assert.equal(Book.period(s).sold,0);assert.equal(Book.period(s).contribution,-2000)
assert.deepEqual(s.orders[0].rest,[2,10,0,0])
seed('refund');refuse('swapSign',one)
{
 const {inputs,all}=seed('bank')
 const pay=all[0].season.events.find(e=>e.op==='pay')
 pay.serial=inputs.bills.flatMap(d=>d.moves)[0].serial
 assert.throws(()=>Source.list(all,inputs),/L01/)
}
{
 const {inputs,all}=seed('multi')
 const actual=Source.list(all,inputs)
 const serial='SIM-9090'
 function postAt(i,op,values){
  const {base,state}=actual[i]
  const result=Book.append(base,all[i].season,command(state,op,values))
  all[i].season=result.journal
  actual[i].state=result.state
 }
 postAt(0,'repair',{qty:2});postAt(0,'receive',{lots:actual[0].state.lots})
 for(const i of [0,2])postAt(i,'pay',{doc:1,amount:700,sign:-1,serial})
 assert.throws(()=>Source.list(all,inputs),/L02/)
}
const story=Story.create()
assert.equal(story.frames.length,39)
assert.equal(story.jump.length,7)
for(let cursor=0;cursor<=story.frames.length;cursor++){
 const {selected,url}=story.cut(cursor)
 const [all,inputs]=ctx(selected)
 const current=Source.list(all,inputs)[0].state
 const amounts=totals(current)
 checkReview(current,all.at(-1).season)
 assert.match(url,/^b\/0\/(batch|move|orders|cash|end)\/-?\d+$/)
 assert.equal(current.trail.length,cursor)
 assert.deepEqual(amounts,cursor?story.frames[cursor-1].after:story.frames[0].before)
 if(cursor<story.frames.length){
  const f=story.frames[cursor]
  assert.ok(Story.matches(structuredClone(f.e),f.e))
  assert.equal(Story.reference(f).tab,Book.group(f.e.op))
 }
 if(cursor<story.frames.length)assert.deepEqual(totals(apply(current,story.frames[cursor].e)),story.frames[cursor].after)
}
{
 const {selected}=story.cut(39),[all,inputs]=ctx(selected)
 const current=Source.list(all,inputs)[0].state
 const statement=scope=>Review.report(current,all.at(-1).season.events,scope)
 assert.deepEqual(statement(1).sets[0].map(r=>r.amount),[502800,-83800,-24000,-3200,-6000,-145000,0])
 assert.deepEqual(statement(2).sets[0].map(r=>r.amount),[0,-41900,0,-800,0,14500,0])
 assert.deepEqual(statement(2).sets[1].map(r=>r.amount),[0,0,-42700,14500,0])
 assert.equal(statement(0).target,212600)
}
assert.equal(story.frames.at(-1).p.contribution,-28200)
assert.throws(()=>story.cut(40))
console.log({scenes:Source.scenes.length,storySteps:story.frames.length,reviews,accepted,blocked,forged:5,periods:3,firstPeriodDelta:sealed.diff})
