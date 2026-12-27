// The same sequence drives the document, group links, directory and reading controls.
const Journey=(()=>{
 const groups=[
  ['首页', [['首页','home']]],
  ['经营全景', [['经营全景','overview']]],
  ['企划研发', [['商品企划','planning'],['研发协作','scene10']]],
  ['生产制造', [['物料核价','cost'],['插单排程','schedule'],['生产质检','quality']]],
  ['渠道上新', [['协作泳道','swim','sop','bench','examples','scene25']]],
  ['产销管理', [['单款利润','profit'],['产销协同','scene21'],['库存追单','stock']]],
  ['售后追溯', [['客服旅程','scene18','scene26','trace']]],
  ['经营复盘', [['经营决策','cockpit'],['部门协作','handoffs','scene24'],['业务系统','systems','scene22']]],
  ['咨询培训', [['服务交付','scene39'],['岗位实训','scene12','scene20'],['咨询需求','contact']]]
 ]
 const subnames={sop:'岗位 SOP',bench:'AI 工作台',examples:'业务工作流',scene25:'渠道运营',
  scene26:'退款履约',trace:'批次追溯',scene24:'自动化全景',scene22:'企业架构',scene20:'试点验收'}
 const header=$('header'),nav=$('header nav'),pages=$('#mapBody')
 const items=[],chapters=[]
 const pad=n=>String(n).padStart(2,'0')
 groups.forEach(([label,rows],group)=>{
  if(group)nav.insertAdjacentHTML('beforeend',`<a href="#${rows[0][1]}">${label}</a>`)
  for(const [name,...ids] of rows){
   const number=pad(chapters.length+1)
   const entries=ids.map((id,i)=>{
    const el=$('#'+id),title=i?subnames[id]:name
    const item={el,id,title,number,group}
    items.push(item)
    if(id!=='home'&&id!=='contact')pages.append(el)
    if(el.matches('.scene,#swim')){
     const folio=el.querySelector('.folio')
     folio.textContent=number+'　/　'+folio.textContent
    }
    if(!el.hasAttribute('aria-labelledby'))el.setAttribute('aria-label',title)
    return item
   })
   chapters.push(entries)
  }
 })
 const byId=new Map(items.map(item=>[item.id,item]))
 for(const [old,id] of [['training','scene12'],['about','scene39']]){
  const anchor=document.createElement('span')
  anchor.className='legacyAnchor';anchor.id=old
  byId.get(id).el.prepend(anchor)
 }
 const previous=$('#previousScreen'),next=$('#nextScreen'),directory=$('#directory')
 let active=-1
 function point(link,item,label){
  link.hidden=!item
  if(!item)return
  link.href='#'+item.id
  link.setAttribute('aria-label',label+'，'+item.title)
  link.title=label+' · '+item.title
  if(link===next)link.querySelector('span').textContent=item.title
 }
 const readingLine=()=>header.offsetHeight+(innerHeight-header.offsetHeight)*.45
 function restore(el,offset){
  // A visible link may belong to the next chapter, or the viewport may
  // have changed while the user was in a tool. Keep that chapter in control.
  const rect=el.getBoundingClientRect(),line=readingLine()
  if(offset>line-1)offset=header.offsetHeight
  else if(offset+rect.height<line+1)offset=Math.min(header.offsetHeight,innerHeight-rect.height)
  scrollTo({top:scrollY+rect.top-offset,behavior:'instant'})
  track()
 }
 function track(){
  const line=readingLine()
  let index=items.findLastIndex(({el})=>el.getBoundingClientRect().top<=line)
  if(innerHeight+scrollY>=document.documentElement.scrollHeight-2)index=items.length-1
  header.classList.toggle('dense',scrollY>28)
  if(index===active||index<0)return
  active=index
  const here=items[active]
  Array.from(nav.children).forEach((a,i)=>{
   if(i+1===here.group)a.setAttribute('aria-current','location')
   else a.removeAttribute('aria-current')
  })
  header.style.setProperty('--read',active/(items.length-1))
  point(previous,items[active-1],'上一页')
  point(next,items[active+1],'下一页')
  directory.title='全部章节 · '+here.number+' / '+here.title
  document.dispatchEvent(new Event('screenchange'))
 }
 function openDirectory(){
  track()
  const here=items[active]
  const columns=[['从企划到生产',0,7],['从上新到售后',7,12],['经营复盘与服务',12,chapters.length]]
  const entry=({id,number,title},i)=>`<a href="#${id}" ${id===here.id?'aria-current="location"':''}>${i?'':'<small>'+number+'</small>'}${title}</a>`
  const html=columns.map(([label,start,end])=>`<div><h3>${label}</h3>${chapters.slice(start,end).map(row=>
   '<div>'+row.map(entry).join('')+'</div>').join('')}</div>`).join('')
  const count=PracticeLab.progress().filter(row=>row[4]).length
  popup(`<div class="directoryHead">
    <button aria-pressed="true" data-shelf="0">全部章节</button>
    <button aria-pressed="false" data-shelf="1">功能演示</button>
    <button data-demo="train">实训 ${count}/4 ↗</button>
    <span>云纹外套　/　YW-01</span>
   </div>
   <button class="taskShortcut" data-catalog="" aria-haspopup="dialog"><b>岗位任务库 ↗</b><span>${departments.length} 个部门　/　${caseLibrary.flat().length} 项任务</span></button>
   <div class="opDirectory">${html}</div>${PracticeLab.directory()}`)
  const choose=i=>{
   $('.opDirectory').hidden=!!i;$('.demoShelf').hidden=!i
   $$('[data-shelf]').forEach((b,j)=>b.setAttribute('aria-pressed',j===i))
   dialog.scrollTop=0
  }
  $$('[data-shelf]').forEach((b,j)=>b.onclick=()=>choose(j))
  dialog.scrollTop=0
  const selected=$('.opDirectory [aria-current]')
  if(selected.getBoundingClientRect().bottom>dialog.getBoundingClientRect().bottom){
   selected.scrollIntoView({block:'center',behavior:'instant'})
  }
 }
 directory.onclick=openDirectory
 // Use immediate jumps across distant chapters to avoid playing through unrelated screens.
 document.addEventListener('click',event=>{
  const link=event.target.closest('header a,.opDirectory a,#home a,footer a')
  if(!link||!link.hash||event.defaultPrevented||event.ctrlKey||event.metaKey||event.shiftKey||event.altKey)return
  const id=link.hash.slice(1)
  if(!byId.has(id))return
  event.preventDefault()
  if(dialog.open)dialog.close()
  if(id==='home')show(-1)
  jump(id)
 })
 addEventListener('scroll',track,{passive:true})
 addEventListener('resize',track)
 addEventListener('pageshow',track)
 new ResizeObserver(track).observe(pages)
 track()
 return {track,restore,current:()=>items[active]?.el||home,number:id=>byId.get(id).number,title:id=>byId.get(id).title}
})()
