// Run the book and its linked feature tests serially in the same process.
// Windows: python tools/capped.py node tests/enterprise.cjs
const assert=require('node:assert/strict')
const [O,F,B,D,Day,A]=require('./workroom.cjs')('[OfficeBook,OfficeCases,SeasonBook,OfficeData,OfficeDaily,OfficeAttribution]')
const signatures=require('./workroom.cjs')('[OfficeAttribution,OfficeCut,OfficeGroup,OfficeRetail,OfficeMedia,OfficeHorizon,OfficeCouncil,OfficeMaking,OfficeLines,OfficeResolution,OfficeMemory,OfficeSeason,OfficeRevision,OfficeRecovery,OfficeExit,OfficeStandards,OfficeTrial,OfficeDelay].map(v=>v.signature)')
const names=new Set()
for(const signature of signatures)for(const [op,spec] of Object.entries(signature)){
 assert.ok(!names.has(op),'Two workflows share command '+op)
 assert.deepEqual(O.signature(op),spec,'Dispatcher mismatch for '+op)
 names.add(op)
}
const suites=['office_book','council','making','returns','memory','season','pattern','recovery','clearance','fitting','standards','group','retail','attribution','planning_aid','origin','signals','trial','delay','feed']
for(const suite of suites){
 console.log('Checking '+suite)
 require('./'+suite+'.cjs')
}
const cases=['day','blank','year','swap','journey','feedback','recall','portfolio','pattern','standard','trade','retail','creative','fabric','signals','tryout','delay']
for(const key of cases){
 const s=F.make(key)
 const json=JSON.stringify(O.file(s))
 assert.deepEqual(O.replay(JSON.parse(json)),s,key+' full restore')
 const totals=D.totals(s.cards)
 if(s.rows.length){
  const after=Day.view(s).days.at(-1).after
  for(const k of ['free','cash'])assert.equal(after[k],totals[k],key+' daily '+k)
 }
 D.tasks(s)
 for(const c of s.cards)if(c.production){
  B.audit(c.production)
  assert.deepEqual(B.replay(c.production.base,{v:1,source:c.production.base.anchor,events:c.ledger}),c.production)
  const r=A.report(s,c)
  assert.equal(r.rows.reduce((n,x)=>n+x.items.length,0)+r.other.length,c.production.orders.filter(o=>o.status!=='void').length)
 }
 assert.equal(JSON.stringify(O.file(s)),json,key+' views may not mutate the ledger')
}
console.log('Passed all '+cases.length+' opening situations and '+suites.length+' domain suites.')
