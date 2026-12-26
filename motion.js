const lanes=$('#laneMap')
function trace(b){
 const i=jobEls.indexOf(b)
 lanes.classList.toggle('tracing',i>=0)
 const related=new Set()
 for(const g of $$('#wires .wire')){
  const a=+g.dataset.from,c=+g.dataset.to
  const hit=a===i||c===i
  g.classList.toggle('linked',hit)
  if(hit){related.add(a);related.add(c)}
 }
 jobEls.forEach((el,n)=>el.classList.toggle('linked',related.has(n)))
}
$('#jobs').addEventListener('pointerover',e=>{
 if(e.pointerType!=='touch')trace(e.target.closest('button'))
})
$('#jobs').addEventListener('pointerout',e=>{
 if(e.pointerType!=='touch')trace(e.relatedTarget?.closest?.('button')||document.activeElement)
})
$('#jobs').addEventListener('focusin',e=>trace(e.target))
$('#jobs').addEventListener('focusout',()=>trace(null))
function reveal(el,kind='title'){
 if(reduced.matches||!el||!el.closest('.inShot'))return
 const starts={
  title:{opacity:.15,transform:'translateY(12px)'},
  detail:{opacity:.45,scale:'.91'},
  preview:{opacity:.4,filter:'brightness(1.5)'},
  done:{boxShadow:'0 0 26px #efff55b0, inset 0 0 24px #efff5550'}
 }
 el.animate([starts[kind],{}],{duration:kind==='done'?1000:490,easing:'cubic-bezier(.22,.72,.3,1)'})
}
function onChange(selector,fn,options={childList:true}){
 const el=$(selector)
 new MutationObserver(()=>fn(el)).observe(el,options)
}
for(const id of ['#title','#sTitle','#where','#status'])onChange(id,reveal)
onChange('#lens',el=>reveal(el,'detail'),{attributes:true,attributeFilter:['class']})
onChange('#edges',()=>reveal($('#result'),'preview'))
for(const id of ['#locations','#ratios','#film','#undo','#redo']){
 $(id).addEventListener('click',()=>reveal($('#finish'),'preview'))
}
const nodeGlow=new MutationObserver(records=>{
 for(const {target,oldValue} of records){
  if(!oldValue?.includes('jobDone')&&target.classList.contains('jobDone'))reveal(target,'done')
  if(!oldValue?.includes('lit')&&target.classList.contains('lit'))reveal(target,'detail')
 }
})
for(const id of ['#jobs','#nodes'])nodeGlow.observe($(id),{subtree:true,attributes:true,attributeOldValue:true,attributeFilter:['class']})

