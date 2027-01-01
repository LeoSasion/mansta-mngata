// Evaluate the same dependency order as the workroom, without a browser.
const fs=require('node:fs'),path=require('node:path')
const read=f=>fs.readFileSync(path.join(__dirname,'..',f),'utf8')
const names=[...read('layout.html').matchAll(/<script src="(office-[\w-]+\.js)">/g)].map(r=>r[1])
if(!names.includes('office-ui.js'))throw Error('Workroom not found in layout')
const files=['order-book.js','run-book.js','season-book.js','season-review.js',...names.slice(0,names.indexOf('office-ui.js')),'office-report.js','office-balance.js','office-intent.js']
const source=files.map(read).join('\n')
module.exports=fields=>new Function(source+'\nreturn '+fields)()
