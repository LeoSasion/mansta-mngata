// Draw one continuous elbow from each physical pin to the label.
const pinLines=document.createElementNS('http://www.w3.org/2000/svg','svg')
pinLines.id='pinLines'
pinLines.setAttribute('aria-hidden','true')
$('.sopCanvas').append(pinLines)
function alignPins(){
 if(!$('#sop').matches('.inspect.inShot'))return
 const base=pinLines.getBoundingClientRect(),ends=[]
 pinLines.innerHTML=$$('#pins button').map((button,i)=>{
  const bounds=button.getBoundingClientRect(),dot=getComputedStyle(button,'::after')
  const left=bounds.left-base.left,bottom=bounds.bottom-base.top-1
  const x=left+parseFloat(dot.left)+parseFloat(dot.width)/2
  const y=bounds.top-base.top+parseFloat(dot.top)+parseFloat(dot.width)/2
  const d='M'+x+','+y+' L'+left+','+bottom+' H'+(bounds.right-base.left)
  ends.push([{x,y},{x:bounds.right-base.left,y:bottom}])
  return '<g style="--lag:-'+(i*.67)+'s"><path d="'+d+'"/></g>'
 }).join('')
 $$('#pinLines path').forEach((path,i)=>addBeam(path,'pin-light-'+i,2.15,i*.71,...ends[i]))
}
animateRoute(pinLines)
watchDiagram($('#sop'),[$('.sopCanvas'),...$$('#pins button')],alignPins,()=>pinLines.replaceChildren())

const signs={
 trend:'M3 4v17h18M6 16l5-6 4 3 6-9m-6 0h6v6',
 pattern:'M3 21l1-6L17 2l5 5L9 20zM14 5l5 5M4 15l5 5M14 21h8',
 voice:'M3 9h5l12-5v16L8 15H3zM8 9v6m-3 0l2 6h4l-2-5',
 photo:'M2 7h5l2-3h6l2 3h5v13H2z M16 13a4 4 0 1 1-8 0 4 4 0 1 1 8 0',
 pack:'M2 7l10-5 10 5v10l-10 5-10-5zM2 7l10 5 10-5M12 12v10M7 4.5l10 5v5',
 store:'M3 11v10h18V11M2 10l2-7h16l2 7q-2 4-5 0-2 4-5 0-3 4-5 0-3 4-5 0M9 21v-6h6v6',
 support:'M3 14v-3a9 9 0 0 1 18 0v6q0 4-6 4h-3M3 11h4v7H3zM21 11h-4v7h4z',
 mill:'M2 21V10l7-4v5l6-4v5h2V3h4l1 18zM6 16h1m4 0h1m4 0h1',
 tech:'M5 5h14v14H5zM9 9h6v6H9zM9 2v3m6-3v3m-6 14v3m6-3v3M2 9h3m-3 6h3m14-6h3m-3 6h3',
 lens:'M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0M15 15l7 7M7 11l3-3 2 2 2-3',
 layers:'M2 7l10-5 10 5-10 5zM2 12l10 5 10-5M2 17l10 5 10-5',
 team:'M16 7a4 4 0 1 1-8 0 4 4 0 1 1 8 0M5 21v-2a7 6 0 0 1 14 0v2M3 6v6m-2-3h4m16-3v6m-2-3h4',
 money:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M8 7l4 5 4-5M8 12h8m-8 3h8m-4-3v6',
 truck:'M2 17V5h12v12H9m5-9h4l4 5v4h-2M9 18a2.5 2.5 0 1 1-5 0 2.5 2.5 0 1 1 5 0m11 0a2.5 2.5 0 1 1-5 0 2.5 2.5 0 1 1 5 0'
}
