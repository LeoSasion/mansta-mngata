// The offline and source entries include both resources. On the website,
// request them in parallel and retry only a failed part of the workroom.
;(()=>{
 const {workroom,officeCss}=document.currentScript.dataset
 const door=$('#officeDoor'),page=document.documentElement
 let ready=!workroom,intent=0
 function resource(tag,attrs){
  let pending
  return ()=>pending??=new Promise((resolve,reject)=>{
   const el=Object.assign(document.createElement(tag),attrs)
   el.onload=()=>resolve()
   el.onerror=()=>{el.remove();pending=null;reject()}
   document.head.append(el)
  })
 }
 const styles=resource('link',{rel:'stylesheet',href:officeCss})
 const scripts=resource('script',{src:workroom})
 function cancel(){
  if(!door.hasAttribute('aria-busy'))return
  ++intent
  door.removeAttribute('aria-busy')
  page.removeAttribute('data-office-entry')
 }
 async function follow(button){
  const token=++intent
  if(!button&&!/^#office(?:\/|$)/.test(location.hash)){
   door.removeAttribute('aria-busy')
   page.removeAttribute('data-office-entry')
   if(ready)OfficeUI.route()
   return
  }
  if(!ready){
   door.setAttribute('aria-busy','true')
   try{
    await Promise.all([styles(),scripts()])
    if(typeof OfficeUI==='undefined')throw Error('工作台初始化失败')
    ready=true
   }catch{
    if(token!==intent)return
    page.removeAttribute('data-office-entry')
    popup('<div class="library"><h2>工作台暂未载入</h2><p>请检查本地文件或网络连接后重试。</p><button class="cta" id="officeRetry">重试</button></div>')
    $('#officeRetry').onclick=()=>{dialog.close();follow(button)}
    return
   }finally{if(token===intent)door.removeAttribute('aria-busy')}
   if(token!==intent)return
  }
  if(!button)return OfficeUI.route()
  OfficeUI.captureStage?.()
  OfficeUI.open(button.dataset.officeOpen||'home')
 }
 // A later action takes precedence, including in-page pushState navigations.
 document.addEventListener('click',ev=>{
  const button=ev.target.closest('[data-office-open]')
  if(button){ev.preventDefault();follow(button)}
  else if(ev.target.closest('a,button,input,select,textarea')&&!ev.target.closest('#officeRetry'))cancel()
 })
 document.addEventListener('keydown',ev=>{if(ev.key==='Escape')cancel()})
 window.addEventListener('hashchange',()=>follow())
 follow()
})()
