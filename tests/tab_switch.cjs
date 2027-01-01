// A single disposable headless Chrome over a private pipe. No Playwright
// focus emulation. Every inspected target belongs to this test instance.
const fs=require('node:fs'),path=require('node:path')
const {spawn}=require('node:child_process'),{pathToFileURL}=require('node:url')
const assert=require('node:assert/strict')
assert(process.env.PERF_JOB && process.platform==='win32','Run via python tools/capped.py node tests/tab_switch.cjs on Windows')
const cwd=path.resolve(__dirname,'..')
const temp=fs.realpathSync(require('node:os').tmpdir())
const profile=fs.mkdtempSync(path.join(temp,'mngata-switch-'))
const chrome=spawn(path.join(process.env.ProgramFiles,'Google/Chrome/Application/chrome.exe'),[
 '--headless','--no-first-run','--no-default-browser-check','--disable-component-update','--disable-background-networking','--disable-extensions','--disable-sync','--disable-default-apps',
 '--user-data-dir='+profile,'--window-size=1440,960','--remote-debugging-pipe','about:blank'
],{windowsHide:true,stdio:['ignore','ignore','ignore','pipe','pipe']})
const exceptions=[],pending=new Map()
let seq=0,buf=''
const closed=new Promise(resolve=>chrome.once('close',resolve))
const stderr=e=>{console.error(String(e).slice(0,100));process.exitCode=1}
chrome.on('error',stderr)
chrome.stdio[3].on('error',stderr)
chrome.stdio[4].setEncoding('utf8')
chrome.stdio[4].on('data',s=>{
 buf+=s
 let pos
 while((pos=buf.indexOf('\0'))>=0){
  const chunk=buf.slice(0,pos)
  buf=buf.slice(pos+1)
  if(!chunk)continue
  const res=JSON.parse(chunk)
  if(res.method==='Runtime.exceptionThrown')exceptions.push(res.params.exceptionDetails.text)
  if(pending.has(res.id)){
   const [ok,fail,id]=pending.get(res.id)
   clearTimeout(id)
   pending.delete(res.id)
   if(res.error)fail(Error(res.error.message))
   else ok(res.result)
  }
 }
})
function call(method,params={},sessionId){
 const id=++seq
 return new Promise((resolve,reject)=>{
  const timeout=setTimeout(()=>reject(Error('timeout '+method)),12000)
  pending.set(id,[resolve,reject,timeout])
  chrome.stdio[3].write(JSON.stringify({method,id,params,sessionId})+'\0')
 })
}
const wait=ms=>new Promise(r=>setTimeout(r,ms))
async function run(){
 const {targetInfos}=await call('Target.getTargets')
 const id=targetInfos.find(x=>x.type==='page')?.targetId||(await call('Target.createTarget',{url:'about:blank'})).targetId
 const sid=(await call('Target.attachToTarget',{targetId:id,flatten:true})).sessionId
 const send=(method,params)=>call(method,params,sid)
 const evalJS=async expression=>{
  const {result,exceptionDetails}=await send('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true})
  if(exceptionDetails)throw Error(exceptionDetails.exception?.description||exceptionDetails.text)
  return result.value
 }
 const until=async expr=>{
  for(let i=0;i<100;i++){
   if(await evalJS(expr))return
   await wait(125)
  }
  throw Error('timeout '+expr)
 }
 await send('Page.enable')
 await send('Runtime.enable')
 await send('Network.enable')
 await send('Network.setBlockedURLs',{urls:['http://*','https://*']})
 const href=pathToFileURL(path.join(cwd,'曼加塔-经营版.html')).href
 await send('Page.navigate',{url:href})
 await until("window.opsReady && typeof syncPlayback==='function' && document.readyState==='complete' && !!timer")
 await evalJS("window.changes=[];document.addEventListener('visibilitychange',()=>changes.push(document.visibilityState));null")
 const other=(await call('Target.createTarget',{url:'about:blank',newWindow:false,background:true})).targetId
 const activate=targetId=>call('Target.activateTarget',{targetId})
 const state=()=>evalJS("({hidden:document.hidden,timer:!!timer,home:home.classList.contains('inShot'),ribbon:home.querySelector('canvas')?.width,photo:document.getElementById('finish').width,story:document.querySelector('.ofConsole input')?.style.cssText,changes})")
 for(const place of ['cover','paused','workbench','cinema']){
  if(place==='paused'){
   await evalJS("setPaused(true)")
   await until("!timer && paused")
  }
  if(place==='workbench'){
   await evalJS("document.getElementById('bench').scrollIntoView({behavior:'instant'})")
   await until("mediaState==='ready'&&editorNearby&&document.getElementById('finish').width>0")
  }
  if(place==='cinema'){
   await evalJS("OfficeUI.open('story');null")
   await until("parseFloat(document.querySelector('.ofConsole input')?.style?.getPropertyValue('--reel'))>0.01")
  }
  const before=await state()
  await activate(other)
  await until("document.hidden && !timer && !home.classList.contains('inShot') && !home.querySelector('canvas').width && !document.getElementById('finish').width")
  const away=await state()
  await wait(400)
  const later=await state()
  await activate(id)
  await until("!document.hidden")
  if(place==='workbench')await until("document.getElementById('finish').width>0")
  else if(place==='cinema')await until("document.querySelector('.ofConsole input').style.cssText!=="+JSON.stringify(away.story))
  else await until("home.querySelector('canvas').width>0")
  const restored=await state()
  assert.deepEqual(restored.changes.slice(-2),['hidden','visible'])
  assert(away.hidden&&later.hidden&&!restored.hidden)
  assert(!away.home&&!away.timer&&!away.photo&&!away.ribbon)
  if(place==='cover')assert(restored.timer&&restored.ribbon===before.ribbon)
  if(place==='paused')assert(!restored.timer&&restored.ribbon===before.ribbon)
  if(place==='workbench')assert(restored.photo&&restored.photo===before.photo)
  if(place==='cinema')assert(later.story===away.story&&restored.story!==away.story)
  console.log(place,'hidden and restored',restored.ribbon,restored.photo,'OK')
 }
 assert.deepEqual(exceptions,[])
}
run().catch(e=>{console.error(e.stack);process.exitCode=1}).finally(async()=>{
 if(chrome.exitCode===null){
  try{await call('Browser.close')}catch{chrome.kill()}
 }
 await closed
 // Only the unique, empty-at-launch test profile belongs to this run.
 const actual=fs.realpathSync(profile)
 assert(actual===profile&&path.dirname(actual)===temp&&/^mngata-switch-[A-Za-z0-9]{6}$/.test(path.basename(actual)))
 fs.rmSync(actual,{recursive:true,maxRetries:4})
})
