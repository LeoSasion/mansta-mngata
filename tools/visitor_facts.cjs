// Only deterministic synthetic exercises are read. No accounts, runtime
// files or customer records are inputs. The website receives numbers only.
const assert = require('node:assert/strict')
const path = require('node:path')
const fs = require('node:fs')
const [cases, decision, product, outcomes, feedback, rescue, workshop] =
  require('../tests/workroom.cjs')('[OfficeCases,OfficeDecision,OfficeProduct,OfficeAttribution,OfficeSignals,OfficeDelay,OfficeWorkshop]')
const root = path.resolve(__dirname, '..')
const file = path.join(root,'visitor-facts.js')
const read = name => fs.readFileSync(path.join(root,name),'utf8')
const write = process.argv.includes('--write')
const library=new Function(read('case-library.js')+'\nreturn caseLibrary')()
const lessons=new Function(read('visitor-lessons.js')+'\nreturn VisitorLessons')()
assert.equal(library.flat().length,155)
assert.equal(lessons.length,18)
lessons.forEach((lesson,i)=>{
  assert.equal(lesson.length,7)
  assert.deepEqual(lesson,library[i].find(record=>record[0]===lesson[0]),lesson[0])
})
const day = cases.make('day'), item = day.cards[0], standard = decision.standard(day,item)
const supplier = product.suppliers[standard.vendor]
const first = day.day + supplier.days + standard.haul
const min = 20, max = 50
assert.equal(first,7)
assert.equal(supplier.minimum,6)
const plan = (goal,due=12,late=0) => decision.project(day,item,{...standard,goal,due,late})
const row = ({parts,extra,cash,contribution}) => [parts[0],parts[3],parts[4],extra,cash,contribution]
const table = []
for (let goal=min; goal<=max; goal++) {
  const quote=plan(goal)
  const ready=row(quote.best), delayed=row(plan(goal,6).best)
  assert.deepEqual(delayed,row(plan(Math.min(goal,29)).best))
  assert.ok(ready.every(Number.isSafeInteger))
  // Check the whole public domain against the internal planner. This lets
  // the static page use a compact table indexed only by the eligible count.
  for (let due=6; due<=20; due++) for (let late=0; late<=10; late++) {
    const result=plan(goal,due,late).best
    assert.equal(result.covered,result.parts[0]+result.parts[3]+result.parts[4])
    assert.deepEqual(row(result),due>=first+late ? ready : delayed,JSON.stringify({goal,due,late}))
  }
  table.push(ready)
}
assert.deepEqual(row(plan(44).best).slice(0,4),[5,24,15,15])
assert.deepEqual(row(plan(30).best).slice(0,4),[5,24,0,0])
assert.deepEqual(row(plan(31).best).slice(0,4),[5,24,2,6])
const [transfer, production] = plan(30).options.slice(1,3)
assert.equal(production.extra,supplier.minimum)
assert.ok(transfer.contribution>production.contribution)
const images = cases.make('creative')
const report=outcomes.report(images,images.cards[0],7)
const campaigns=report.rows.slice().reverse().map(r=>({
  views:r.x.views,clicks:r.x.clicks,delivered:r.facts.units,returns:r.facts.returned,gain:r.amounts.gain
}))
assert.deepEqual(campaigns.map(v=>Object.values(v)),[[12000,720,5,3,27552],[12000,360,5,0,106480]])
assert.equal(report.other.length,1)
const notes=cases.make('signals')
const text=read('samples.js').split(';(() =>')[0]
const shown=new Function(text+'\nreturn SampleReview')()
for (const [i,k] of [0,6,7,4].entries()) {
  const report=feedback.inspect(notes,notes.cards[0],k,1,7)
  assert.deepEqual(report.matrix.map(v=>v.n),[4,4,4,4])
  assert.deepEqual(shown[i][4],report.matrix.map(v=>v.hit[0]?.sources[0].text||''))
  assert.equal(report.all.k,[4,2,2,1][i])
}
const sewing=cases.make('delay'), roll=sewing.cards[0], ticket=workshop.get(roll,1)
const compare=rescue.compare(sewing,roll,ticket,rescue.standard(sewing,roll,ticket))
assert.deepEqual(compare.list.map(r=>r.total),[19200,13600,11200,7500])
assert.equal(ticket.outside.away,8)
assert.equal(product.available(sewing,0,4),36)
const output=[
  '// Synthetic aggregates only. Refresh with tools/visitor_facts.cjs --write.',
  'const VisitorFacts = {',
  '  campaigns: '+JSON.stringify(campaigns)+',',
  '  min:'+min+', max:'+max+', first:'+first+', minimum:'+supplier.minimum+', limit:29,',
  '  // Ordered by goal. Local, transfer, applied from new production, planned lot, cash and contribution in cents.',
  '  plans: [',
  table.map(r=>'    '+JSON.stringify(r)).join(',\n'),
  '  ]',
  '}',''
].join('\n')
if (write && (!fs.existsSync(file) || read('visitor-facts.js').replaceAll('\r\n','\n')!==output)) fs.writeFileSync(file,output)
assert.equal(read('visitor-facts.js').replaceAll('\r\n','\n'),output,'Visitor facts drifted. Review the synthetic examples, then regenerate.')
console.log(`Checked ${table.length*15*11} delivery decisions, 4 delay quotes, 2 creative reports and 16 feedback cells.`)
