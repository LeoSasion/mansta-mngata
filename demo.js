const $$=s=>Array.from(document.querySelectorAll(s))
const mark=(parent,i)=>Array.from($(parent).children).forEach((b,n)=>b.setAttribute('aria-pressed',i===n))
function buttons(parent,labels,click){
 const root=$(parent)
 root.replaceChildren()
 labels.forEach((str,i)=>{
  const b=document.createElement('button')
  b.innerHTML=str
  b.onclick=()=>click(i,b)
  root.append(b)
 })
}
function jump(name,{task=false}={}){
 const dest=$('#'+name)
 // A specific assignment must stay on its requested step during the scroll.
 if(task){
  dest.setAttribute('data-entering','')
  park(dest)
 }
 dest.dispatchEvent(new Event('toolvisit',{bubbles:true}))
 // A tool visit has an immediate return button. Finish the jump first so a
 // fast return cannot race an outstanding browser fragment scroll.
 const linked=!!document.querySelector('[data-inspecting]')
 if(linked){
  history.pushState(null,'','#'+name)
  dest.scrollIntoView({behavior:'instant'})
  Journey.track()
  return
 }
 location.hash=name
 dest.scrollIntoView({behavior:Math.abs(dest.getBoundingClientRect().top)>innerHeight*1.8?'instant':'auto'})
}
function info(i){
 const d=$$('#resources details')[i]
 popup('<div class="library"><h2>'+d.firstElementChild.textContent+'</h2>'+d.innerHTML.replace(/<summary>.*?<\/summary>/,'')+'</div>')
 dialog.scrollTop=0
}
$$('[data-info]').forEach(b=>b.onclick=()=>info(+b.dataset.info))
// Trace the actual seams on stage.png. Both views use the original 1672 x 941
// coordinate system, so the lines scale and crop together with the photograph.
const coatThreads={
 fabric:[
  'M700 341 C720 282 743 210 757 188 C776 157 801 194 822 303 Q782 290 735 316 Q713 327 700 341 Z',
  'M724 309 Q752 231 767 208 Q782 190 797 228'
 ],
 knots:[
  'M894 208 C848 181 855 231 894 208 C928 190 940 234 894 208',
  'M901 262 C863 235 861 288 901 262 C940 239 944 290 901 262',
  'M902 330 C861 306 865 354 902 330 C945 308 937 356 902 330'
 ],
 lining:[
  'M698 354 Q705 335 760 314 L733 408 Q696 377 698 354 Z',
  'M654 596 Q669 568 775 516 L753 682 Q648 619 654 596 Z'
 ],
 embroidery:[
  'M998 476 C965 505 978 548 1009 550 C1039 552 1050 525 1031 511 Q1012 499 1020 525',
  'M977 568 C1016 585 1048 545 1067 576 C1086 609 1047 644 1024 636 C994 629 1013 596 1034 608 Q1047 617 1033 625',
  'M999 666 C1021 629 1064 656 1082 607 M1007 684 C1016 649 1078 653 1097 636',
  'M1068 749 C1010 692 1073 650 1107 671 C1130 686 1138 722 1114 711 Q1099 704 1111 694'
 ],
 seam:[
  'M886 179 Q904 275 901 335 C899 427 851 564 840 657 C825 678 747 700 744 729',
  'M1002 431 C978 470 875 538 856 595',
  'M669 745 Q723 760 758 743 M797 739 Q867 730 886 743 Q907 758 994 752 M1000 763 Q1095 758 1151 731'
 ],
 collar:[
  'M840 124 Q880 136 882 151 L887 177 Q845 166 830 155 Q837 139 840 124 Z',
  'M889 177 Q889 150 903 139 Q902 159 905 170 Q899 176 889 177 Z'
 ]
}
function coatLight(parent){
 const layer=document.createElementNS('http://www.w3.org/2000/svg','svg')
 layer.setAttribute('viewBox','0 0 1672 941')
 layer.setAttribute('aria-hidden','true')
 layer.setAttribute('class','coatLight')
 // Clip the glow as well as the stroke, even at small screen sizes.
 const clipId=parent.closest('section').id+'Cloth'
 layer.innerHTML=`<defs><clipPath id="${clipId}"><path d="
  M839 123 Q856 115 896 130 Q907 134 905 143 L906 170
  Q929 184 957 197 C972 205 954 288 954 308 Q952 345 974 383
  L1156 731 Q1102 761 997 766 L999 754 Q913 760 883 743
  Q869 735 804 740 L801 748 Q775 748 761 743 Q708 761 646 744
  L685 630 Q639 605 652 589 L724 400 Q686 366 697 346
  L753 192 Q759 175 784 172 L829 156 Z"/></clipPath></defs>
  <g clip-path="url(#${clipId})"></g>`
 const threads=layer.querySelector('g')
 parent.prepend(layer)
 return key=>{
  if(layer.dataset.detail===key)return
  layer.dataset.detail=key
  threads.innerHTML=coatThreads[key].map((d,i)=>
   `<path class="stitchBase" d="${d}"/><path class="stitch" pathLength="100" style="--order:${i}" d="${d}"/>`
  ).join('')
 }
}
const lightSample=coatLight($('.sopCanvas'))
const features=['盘扣','刺绣','领型']
const detailsText=['检查三处盘扣的位置、数量与扣形。','对照样衣，核对下摆云纹的走向与密度。','核对立领高度、弧度和肩部接缝。']
const timeline=[['资料归档','参数确认','图文核对','审核发布'],['价格试算','范围审批','版本校验','执行回查'],['核实订单','查询条款','授权复核','反馈企划']]
const checks=[[true,true,false,false],[false,false,false,false],[false,false,false,false]]
const selectedParts=new Set()
let proc=0,step=2,part=1
procedures.forEach(p=>$('#procedure').add(new Option(p[0]+' SOP')))
function holdSample(){
 $('.sopCanvas').classList.toggle('held',$('#sop').hasAttribute('data-manual')||reduced.matches)
 if($('.sopCanvas').classList.contains('held')){
  for(const el of $$('#sTitle,#sOutput,#sNote,#lens'))el.sampleMotion?.cancel()
 }
}
new MutationObserver(holdSample).observe($('#sop'),{attributes:true,attributeFilter:['data-manual']})
reduced.addEventListener('change',holdSample)
holdSample()
function revealSample(selector,transform){
 if(reduced.matches||!$('#sop').matches('.inShot:not([data-manual])'))return
 const el=$(selector)
 el.sampleMotion?.cancel()
 el.sampleMotion=el.animate([{opacity:.65,transform},{opacity:1,transform:'none'}],{
  duration:540,easing:'cubic-bezier(.16,.75,.3,1)'
 })
}
function focusPart(i,check=true){
 part=i
 if(check)selectedParts.add(i)
 const isSample=proc===0&&step===2
 lightSample(['knots','embroidery','collar'][i])
 $('#lens').className='crop tile'+i
 $('#lens').dataset.detail=features[i]
 $('#sNote').textContent=isSample?detailsText[i]:procedures[proc][step+1].split('|')[2]
 if(isSample)revealSample('#lens','scale(.95)')
 revealSample('#sNote','translateY(5px)')
 if(isSample&&checks[0].indexOf(false)===step)$('#sProgress').textContent='已核对 '+selectedParts.size+' / '+features.length
 mark('#pins',i);mark('#parts',i)
 $$('#parts button').forEach((b,n)=>{
  const verified=selectedParts.has(n)
  b.classList.toggle('verified',verified)
  b.setAttribute('aria-label',features[n]+(verified?'，已核对':'，待核对'))
 })
}
function renderStep(){
 const [role,task,desc,out]=procedures[proc][step+1].split('|')
 const done=checks[proc][step],sample=!proc&&step===2
 $('#sCount').innerHTML='0'+(step+1)+' <small>/ 04</small>'
 $('#sTitle').textContent=sample?'样衣细节核对':task
 $('#sRole').innerHTML='YW-01　·　'+role+'　·　<span id="sProgress">'+(done?'已交接':step>checks[proc].indexOf(false)?'预览':'待确认')+'</span>'
 $('#parts').hidden=!sample
 $('#sOutput').hidden=sample
 $('#sOutput strong').textContent=out
 $('#sop').classList.toggle('inspect',sample)
 revealSample('#sTitle','translateY(8px)')
 if(!sample)revealSample('#sOutput','translateX(-8px)')
 $('#handoff').textContent=checks[proc].every(Boolean)?'重新演练 ↻':step>checks[proc].indexOf(false)?'返回待办步骤 ←':done?'下一步 →':step===3?'完成演练 ✓':'确认并交接 →'
 $('#sDetails').onclick=()=>SopRecord.details(role,desc,out)
 $$('#steps button').forEach((button,i)=>{
  button.textContent=(checks[proc][i]?'✓ ':'0'+(i+1)+' ')+timeline[proc][i]
 })
 mark('#steps',step);focusPart(part,false)
 if(window.opsReady)SopRecord.refresh()
}
buttons('#steps',timeline[0],i=>{step=i;renderStep()})
buttons('#pins',features,i=>focusPart(i))
buttons('#parts',features.map((t,i)=>'<span class="crop tile'+i+'"></span>'+t),i=>focusPart(i))
$('#procedure').onchange=e=>{park($('#sop'));proc=e.target.selectedIndex;step=Math.max(0,checks[proc].indexOf(false));renderStep()}
$('#handoff').onclick=()=>{
 if(SopRecord.beforeHandoff())return
 const origin=step
 const next=checks[proc].indexOf(false)
 if(proc===0&&step===3&&next===3){publish();return}
 if(next<0){checks[proc].fill(false);step=0;if(!proc)selectedParts.clear();else if(proc===1)SopRecord.resetPrice();else SopRecord.resetReturn()}
 else if(step>next){step=next}
 else if(!proc&&step===2&&!checks[0][2]&&selectedParts.size<3){
  $('#sNote').textContent='请点选并核对'+features.filter((_,i)=>!selectedParts.has(i)).join('、')+'，再交给编辑。';return
 }else{checks[proc][step]=true;step=Math.min(3,step+1)}
 renderStep()
 if(origin===next||next===-1)handover(proc,origin)
}
renderStep()
const demoImages={}
const mediaNotice=document.createElement('div')
mediaNotice.className='mediaNotice'
mediaNotice.setAttribute('role','status')
let mediaState='idle',mediaPending
let editorNearby=false
function ensureMedia(){
 if(mediaState==='idle')loadMedia()
}
function loadMedia(){
 if(mediaState==='loading')return mediaPending
 return mediaPending=decodeMedia()
}
// Both canvases need the same three images. The room background used on
// other screens can still be loading when someone opens the workbench.
async function decodeMedia(){
 const retry=mediaState==='failed'
 mediaState='loading'
 mediaNotice.textContent='正在载入样衣与场景…'
 $('#review').onchange()
 const decoded=await Promise.allSettled(['model','sheet','rooms'].map(async name=>{
  if(demoImages[name])return
  const image=document.getElementById('asset-'+name)
  if(retry||!image.src)image.src=image.dataset.src
  await image.decode()
  demoImages[name]=image
 }))
 if(decoded.some(r=>r.status==='rejected')){
  mediaState='failed'
  const retryButton=document.createElement('button')
  retryButton.textContent='重新载入'
  retryButton.onclick=loadMedia
  mediaNotice.replaceChildren('样衣素材未能载入',retryButton)
 }else{
  mediaState='ready'
  mediaNotice.remove()
  if(window.opsReady)Ops.run?.media()
  if(editorNearby&&tool===3)updateEditor()
  if(editorNearby&&tool===5)Studio.renderFilm()
 }
 $('#review').onchange()
}
const sizes=['1:1','3:4','9:16'],places=['银白展厅','日光长廊','暗场秀台']
const photoSpace=$('.imageSpace')
const outputHeight=1440
const aspect=i=>{const [w,h]=sizes[i].split(':');return w/h}
let previewScene=null
let settings={scene:0,ratio:1,look:0,shift:50,lock:true,zoom:100},undo=[],redo=[],tool=3
// Paths use the original 1254 × 1254 sheet coordinates. Clip in source
// space so the same silhouette is used at every aspect, zoom and resolution.
const sideOutline=new Path2D(`
 M284 627 Q320 620 350 628 Q375 635 384 647
 C408 646 425 683 419 717 L418 726 L422 725 L419 735
 C418 741 427 744 421 755 Q426 770 420 788
 Q415 806 415 817 Q415 831 403 832 L385 832
 C370 832 367 848 361 865 Q400 871 389 901
 L381 928 Q375 947 398 957 L433 971
 C452 975 461 1013 472 1040 L504 1132 L542 1254
 H75 L141 1030 Q153 994 161 960 Q167 935 205 930
 Q236 924 243 912 L243 906 L246 901 L252 857
 Q252 851 258 853 L273 855 Q275 843 274 834
 Q257 837 245 828 Q216 837 209 807
 Q188 795 201 772 C180 759 193 734 208 735
 Q207 721 220 721 C214 689 246 641 284 627 Z`)
const backOutline=new Path2D(`
 M942 637 C922 638 909 654 914 678 Q911 675 912 681
 L919 697 L919 702 L922 702 L927 711 Q921 714 921 719
 L918 730 C911 740 884 738 878 751 Q873 760 867 782
 L838 854 L815 919 C810 937 809 965 828 978
 C816 1012 793 1069 774 1102 Q770 1107 785 1123
 L757 1202 Q760 1208 782 1212 L781 1215 L823 1221
 L821 1231 Q843 1234 879 1228 Q934 1241 952 1231
 Q963 1226 976 1232 Q1005 1240 1040 1235 L1039 1229
 Q1111 1227 1146 1198 L1117 1126 L1079 1036 L1035 931
 L1043 927 L1039 916 Q1076 875 1060 859
 C1038 828 1021 786 1009 753 Q1006 745 996 743
 Q969 737 966 730 L963 716 Q962 713 959 712 L963 702
 L967 702 L966 698 L972 682 L972 677 C978 658 966 637 942 637 Z`)
const minZoom=look=>look===1?100:70
function drawProfile(ctx,s,w,h){
 const back=s.look===2
 const zoom=s.zoom/100
 const scale=back?Math.min(h*.87/600,w*.85/390)*zoom:h/623*zoom
 const x=w*(.5+(s.shift-50)*.006)
 const y=back?h*.93-600*scale:(h-623*scale)*.24
 if(back){
  // Two soft contact shadows under the hem, on the same plane as the floor.
  ctx.save()
  ctx.translate(x,y+590*scale)
  ctx.scale(223*scale,29*scale)
  const shadow=ctx.createRadialGradient(0,0,0,0,0,1)
  shadow.addColorStop(0,'#020814ef')
  shadow.addColorStop(.56,'#020814a0')
  shadow.addColorStop(1,'#02081400')
  ctx.fillStyle=shadow
  ctx.fillRect(-1,-1,2,2)
  ctx.scale(.81,.53)
  ctx.fillRect(-1,-1,2,2)
  ctx.restore()
 }
 ctx.save()
 ctx.translate(x,y)
 ctx.scale(scale,scale)
 ctx.translate(back?-951:-311,back?-637:-629)
 ctx.clip(back?backOutline:sideOutline)
 ctx.drawImage(demoImages.sheet,0,0)
 ctx.restore()
}
// Preview density follows the physical screen with headroom for the cut
// and fades. Production crops and downloadable variants keep their full size.
function previewHeight(displayHeight,max=960,min=480){
 const pixels=displayHeight*Math.min(2,devicePixelRatio)*1.18
 return Math.min(max,Math.max(min,Math.ceil(pixels/16)*16))
}
function draw(c,s,original=false,product=false,aspectOverride=0,screenHeight=product?outputHeight:960){
 // Work in coordinates of the centered export. Only the editor canvas extends
 // beyond the crop, so the room, model and shadows use one continuous projection.
 const h=screenHeight,w=h*aspect(s.ratio)
 const stage=Math.max(h,Math.round(h*(aspectOverride||photoSpace.clientWidth/Math.max(1,photoSpace.clientHeight))))
 if(c.height!==h)c.height=h
 if(c.width!==(product?w:stage))c.width=product?w:stage
 const ctx=c.getContext('2d'),left=(w-c.width)/2
 ctx.resetTransform()
 ctx.clearRect(0,0,c.width,h)
 ctx.translate(-left,0)
 ctx.imageSmoothingQuality='high'
 const {rooms,model}=demoImages
 if(original){
  const bg=ctx.createLinearGradient(0,0,0,h)
  bg.addColorStop(0,'#82848e');bg.addColorStop(1,'#dedddd')
  ctx.fillStyle=bg;ctx.fillRect(left,0,c.width,h)
 }else{
  const row=rooms.height/3
  const sh=Math.min(row-8,rooms.width*h/stage),sw=sh*stage/h
  const pad=s.look===1?h*.016:0
  if(pad)ctx.filter='blur('+pad/3+'px)'
  ctx.drawImage(rooms,(rooms.width-sw)/2,row*s.scene+(row-sh)/2,sw,sh,
   (w-stage)/2-pad,-pad,stage+2*pad,h+2*pad)
  if(pad)ctx.filter='none'
 }
 if(s.look===0){
  // The source portrait ends at the thigh. Keep that cut on the frame edge.
  const dh=Math.min(h*.96,w*1.05*model.height/model.width)*s.zoom/100
  const dw=dh*model.width/model.height
  const top=dh<h?h-dh:(h-dh)*.4
  ctx.drawImage(model,w*s.shift/100-dw/2,top,dw,dh)
 }else drawProfile(ctx,s,w,h)
 if(!original){
  // A common light wash ties the garment to its surroundings.
  const light=ctx.createLinearGradient(0,h,w,0)
  const [shade,highlight]=[['#142c491c','#d9f0ff13'],['#62311920','#ffe6b926'],['#04142b46','#89c8ff1a']][s.scene]
  light.addColorStop(0,shade)
  light.addColorStop(.64,'#00000000')
  light.addColorStop(1,highlight)
  ctx.fillStyle=light
  ctx.fillRect(left,0,c.width,h)
 }
}
function showScene(scene){
 mark('#locations',scene)
 drawPreview($('#finish'),{...settings,scene},false)
}
// Comparing a new room only changes the composite, not the original image.
function drawPreview(c,s,original){
 const {clientWidth:width,clientHeight:height}=photoSpace
 if(!width||!height)return
 const ratio=width/height,h=previewHeight(height)
 const key=[h,ratio,s.ratio,s.look,s.shift,s.zoom,original?'':s.scene].join('/')
 if(c.width&&c.previewKey===key)return
 draw(c,s,original,false,ratio,h)
 c.previewKey=key
}
function releaseEditor(){
 for(const c of [$('#raw'),$('#finish')]){
  if(c.width)c.width=c.height=0
 }
}
function updateEditor(){
 const ratio=aspect(settings.ratio)
 $('#view').style.setProperty('--ratio',ratio)
 $('#frameSize').textContent=outputHeight*ratio+' × '+outputHeight+' px'
 mark('#ratios',settings.ratio);mark('#film',settings.look)
 $('#lock').checked=settings.lock;$('#offset').hidden=settings.lock;$('#shift').value=settings.shift
 $('#zoom output').textContent=settings.zoom+'%'
 $('#zoom button:first-child').disabled=settings.zoom<=minZoom(settings.look)
 $('#zoom button:last-child').disabled=settings.zoom>=180
 $('#undo').disabled=!undo.length;$('#redo').disabled=!redo.length
 paintEditor()
}
function paintEditor(){
 if(editorNearby&&tool===3&&mediaState==='ready'){
  drawPreview($('#raw'),settings,true)
  showScene(previewScene??settings.scene)
 }
}
function change(p,merge=false){
 if(Object.keys(p).every(key=>p[key]===settings[key]))return
 if(!merge)undo.push(settings)
 redo=[]
 settings={...settings,...p}
 if(!merge)return updateEditor()
 // A drag has only one undo record. Use its latest position at paint time.
 if(!shiftFrame)shiftFrame=requestAnimationFrame(()=>{shiftFrame=0;paintEditor()})
}
$('#undo').onclick=()=>{redo.push(settings);settings=undo.pop();updateEditor()}
$('#redo').onclick=()=>{undo.push(settings);settings=redo.pop();updateEditor()}
$('#lock').onchange=e=>change({lock:e.target.checked,shift:50})
const shiftControl=$('#shift')
let shifting=false,shiftFrame=0
shiftControl.oninput=e=>{
 const shift=+e.target.value
 if(shift===settings.shift)return
 change({shift},shifting)
 shifting=true
}
shiftControl.onchange=shiftControl.onblur=()=>{shifting=false}
const wipe=$('#wipe')
function compareAt(value){
 wipe.value=value
 photoSpace.style.setProperty('--cut',wipe.value+'%')
}
wipe.oninput=()=>compareAt(wipe.value)
// Touch browsers don't reliably apply :active to native range inputs.
for(const slider of [wipe,shiftControl]){
 slider.addEventListener('pointerdown',e=>{
  if(e.button===0&&e.isPrimary)photoSpace.classList.add('framing')
 })
 const release=()=>{
  photoSpace.classList.remove('framing')
  if(slider===wipe)compareAt(0)
 }
 for(const type of ['pointerup','pointercancel','blur'])slider.addEventListener(type,release)
}
wipe.onkeydown=e=>{if(e.key==='Escape')compareAt(0)}
$$('#zoom button').forEach((b,i)=>b.onclick=()=>change({zoom:Math.max(minZoom(settings.look),Math.min(180,settings.zoom+(i?10:-10)))}))
function showComposite(patch){
 compareAt(0)
 change(patch)
}
buttons('#locations',places.map((t,i)=>'<span class="loc loc'+i+'"></span>'+t),i=>showComposite({scene:i}))
buttons('#ratios',sizes,i=>change({ratio:i}))
buttons('#film',['正面','侧面','背面'].map((t,i)=>'<span class="'+(i?'crop tile'+(i+1):'portrait')+'"></span>'+t),i=>showComposite({look:i,zoom:i===settings.look?settings.zoom:100}))
new ResizeObserver(([box])=>{
 if(editorNearby&&tool===3&&box.contentRect.width&&box.contentRect.height)updateEditor()
}).observe(photoSpace)
// Spend decode time on approach. Retain the recipe, not the two large
// backing stores or film stills, when scrolling far away from this tool.
let benchInRange=false
function syncEditor(){
 const needed=benchInRange&&!document.hidden&&!$('#workroom').open&&!$('#workSuite')?.open
 if(needed===editorNearby)return
 editorNearby=needed
 if(!needed){
  releaseEditor()
  if(tool===5)Studio.releaseFilm()
 }else if(tool===3||tool===5){
  ensureMedia()
  if(tool===3)updateEditor()
  else Studio.renderFilm()
 }
}
// A full-screen workroom covers the editor without moving its scroll position.
new IntersectionObserver(entries=>{
 benchInRange=entries.at(-1).isIntersecting
 syncEditor()
},{rootMargin:'180px 0px'}).observe($('#bench'))
new MutationObserver(syncEditor).observe($('#workroom'),{attributes:true,attributeFilter:['open']})
document.addEventListener('visibilitychange',syncEditor)
$('#review').innerHTML=features.map(t=>'<label><input type="checkbox" checked>'+t+'</label>').join('')
$('#review').onchange=()=>{
 const blocked=!!$('#review input:not(:checked)')
 $('#export').disabled=$('#generate').disabled=blocked||mediaState!=='ready'
 $('#inspector small').textContent=blocked?'请核对全部细节后再生成或导出':'本地素材合成 · 演示模式'
}
function photoExportError(){
 popup('<h2>无法导出预览图</h2><p>浏览器限制了本地图片的导出。请在同目录的单文件版中重新选择场景和画幅，再生成图片。当前页面的设置会保留在这里。</p><a class="cta" href="曼加塔-经营版.html#bench" target="_blank" rel="noopener">打开单文件工作台 ↗</a>')
}
async function saveImage(c,n){
 try{
  const blob=await Studio.encodeTemp(c,'image/jpeg',.94)
  if(!blob)return photoExportError()
  Studio.saveBlob('云纹外套-'+n+'.jpg',blob)
 }catch(error){if(error.name==='SecurityError')return photoExportError();throw error}
}
function productPhoto(recipe,stageRatio=0,height=outputHeight){
 const c=document.createElement('canvas')
 c.recipe={...recipe}
 draw(c,c.recipe,false,true,stageRatio,height)
 return c
}
$('#export').onclick=()=>saveImage(productPhoto(settings),Date.now())
dialog.addEventListener('close',()=>{
 if(dialog.open)return
 const previews=$('#previews')
 if(!previews)return
 for(const c of previews.querySelectorAll('canvas'))c.width=c.height=0
 previews.remove()
})
$('#generate').onclick=()=>{
 popup('<h2>云纹外套 · '+sizes[settings.ratio]+'</h2><p>选择主图交给运营</p><div id="previews"></div>')
 const presets=s=>s.look===2?[84,92,106,98]:s.look===1?[108,122,140,156]:[90,108,132,158]
 const variants=[settings.zoom,...presets(settings).filter(x=>x!==settings.zoom).slice(0,3)]
 // Keep the room framing fixed if the window changes during selection.
 // Only the chosen crop needs a full-resolution delivery canvas.
 const stageRatio=photoSpace.clientWidth/Math.max(1,photoSpace.clientHeight)
 const height=previewHeight(innerHeight/4,outputHeight,320)
 const choices=variants.map((zoom,i)=>{
  const b=document.createElement('button')
  const c=productPhoto({...settings,zoom},stageRatio,height)
  b.append(c,i?zoom+'% · 选用':'当前构图 · 选用')
  b.onclick=()=>deliver(productPhoto(c.recipe,stageRatio))
  return b
 })
 $('#previews').append(...choices)
}
