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
function jump(name){
 const dest=$('#'+name)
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
 el.sampleMotion=el.animate([{opacity:.42,transform},{opacity:1,transform:'none'}],{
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
 $('#sDetails').onclick=()=>popup('<h2>'+task+'</h2><p>'+role+' · '+desc+'</p><p>交付物　'+out+'</p><p>'+procedures[proc][5]+'</p><button class="cta" id="related">进入'+(proc===1?'价格工作流':'工作台')+' ↗</button>')
 $$('#steps button').forEach((button,i)=>{
  button.textContent=(checks[proc][i]?'✓ ':'0'+(i+1)+' ')+timeline[proc][i]
 })
 mark('#steps',step);focusPart(part,false)
}
buttons('#steps',timeline[0],i=>{step=i;renderStep()})
buttons('#pins',features,i=>focusPart(i))
buttons('#parts',features.map((t,i)=>'<span class="crop tile'+i+'"></span>'+t),i=>focusPart(i))
$('#procedure').onchange=e=>{proc=e.target.selectedIndex;step=Math.max(0,checks[proc].indexOf(false));renderStep()}
$('#handoff').onclick=()=>{
 const origin=step
 const next=checks[proc].indexOf(false)
 if(proc===0&&step===3&&next===3){publish();return}
 if(next<0){checks[proc].fill(false);step=0;if(!proc)selectedParts.clear()}
 else if(step>next){step=next}
 else if(!proc&&step===2&&!checks[0][2]&&selectedParts.size<3){
  $('#sNote').textContent='请点选并核对'+features.filter((_,i)=>!selectedParts.has(i)).join('、')+'，再交给编辑。';return
 }else{checks[proc][step]=true;step=Math.min(3,step+1)}
 renderStep()
 if(origin===next||next===-1)handover(proc,origin)
}
renderStep()
const demoImages={}
const ready=Promise.all(['model','sheet','rooms','studio'].map(async name=>{
 const image=new Image();image.src=document.getElementById('asset-'+name).src
 await image.decode();demoImages[name]=image
}))
const sizes=['1:1','3:4','9:16'],places=['银白展厅','日光长廊','暗场秀台']
let settings={scene:0,ratio:1,look:0,shift:50,lock:true,zoom:100},undo=[],redo=[],tool=3
function draw(c,s,original=false,product=false){
 const [a,b]=sizes[s.ratio].split(':').map(Number)
 c.height=product?1440:960
 c.width=product?c.height*a/b:Math.round(c.height*$('#view').clientWidth/Math.max(1,$('#view').clientHeight))
 const ctx=c.getContext('2d'),w=c.width,h=c.height
 function cover(img,x,y,sw,sh){
 const scale=Math.max(w/sw,h/sh)
 ctx.drawImage(img,x,y,sw,sh,(w-sw*scale)/2,(h-sh*scale)/2,sw*scale,sh*scale)
 }
 const {rooms,model,sheet}=demoImages
 const bg=ctx.createLinearGradient(0,0,0,h)
 bg.addColorStop(0,'#82848e');bg.addColorStop(1,'#dedddd')
 ctx.fillStyle=bg;ctx.fillRect(0,0,w,h)
 if(!original)cover(rooms,0,rooms.height*s.scene/3+4,rooms.width,rooms.height/3-8)
 const k=s.look-1
 if(k>=0){
 const q=[2,3,0,1][k]
 const side=Math.min(sheet.height,sheet.width)/2-8
 const iw=Math.min(w,h)*.89*s.zoom/100
 ctx.drawImage(sheet,q%2*sheet.width/2+4,Math.floor(q/2)*sheet.height/2+4,side,side,(w-iw)/2,(h-iw)/2,iw,iw)
 }else{
 const dh=Math.min(h*1.13,w*.99*model.height/model.width)*s.zoom/100
 const dw=dh*model.width/model.height
 ctx.drawImage(model,w*s.shift/100-dw/2,h*.5-dh*.45,dw,dh)
 }
}
function updateEditor(){
 mark('#locations',settings.scene);mark('#ratios',settings.ratio);mark('#film',settings.look)
 $('#lock').checked=settings.lock;$('#offset').hidden=settings.lock;$('#shift').value=settings.shift
 $('#zoom output').textContent=settings.zoom+'%'
 $('#undo').disabled=!undo.length;$('#redo').disabled=!redo.length
 if(demoImages.model&&$('#view').clientWidth){draw($('#raw'),settings,true);draw($('#finish'),settings)}
}
function change(p){undo.push(settings);redo=[];settings={...settings,...p};updateEditor()}
$('#undo').onclick=()=>{redo.push(settings);settings=undo.pop();updateEditor()}
$('#redo').onclick=()=>{undo.push(settings);settings=redo.pop();updateEditor()}
$('#lock').onchange=e=>change({lock:e.target.checked,shift:50,look:0})
$('#shift').oninput=e=>change({shift:+e.target.value})
$('#wipe').oninput=e=>$('.imageSpace').style.setProperty('--cut',e.target.value+'%')
$$('#zoom button').forEach((b,i)=>b.onclick=()=>change({zoom:Math.max(70,Math.min(180,settings.zoom+(i?10:-10)))}))
buttons('#locations',places.map((t,i)=>'<span class="loc loc'+i+'"></span>'+t),i=>change({scene:i,look:0}))
buttons('#ratios',sizes,i=>change({ratio:i}))
buttons('#film',['正面','侧面','背面','盘扣','刺绣'].map((t,i)=>'<span class="'+(i?'crop tile'+[2,3,0,1][i-1]:'portrait')+'"></span>'+t),i=>change({look:i}))
$('#review').innerHTML=features.map(t=>'<label><input type="checkbox" checked>'+t+'</label>').join('')
$('#review').onchange=()=>{
 const blocked=!!$('#review input:not(:checked)')
 $('#export').disabled=blocked
 $('#generate').disabled=blocked
 $('#inspector small').textContent=blocked?'请核对全部细节后再生成或导出':'本地素材合成 · 演示模式'
}
function photoExportError(){
 popup('<h2>无法导出预览图</h2><p>浏览器限制了本地图片的导出。请在同目录的单文件版中重新选择场景和画幅，再生成图片。当前页面的设置会保留在这里。</p><a class="cta" href="曼加塔-经营版.html#bench" target="_blank" rel="noopener">打开单文件工作台 ↗</a>')
}
function saveImage(c,n){
 const a=document.createElement('a')
 try{a.href=c.toDataURL('image/jpeg',.94)}
 catch(error){if(error.name==='SecurityError')return photoExportError();throw error}
 a.download='云纹外套-'+n+'.jpg';a.click()
}
$('#export').onclick=async()=>{await ready;const c=document.createElement('canvas');draw(c,settings,false,true);saveImage(c,Date.now())}
$('#generate').onclick=async()=>{
 await ready
 popup('<h2>云纹系列 · '+sizes[settings.ratio]+'</h2><p>选择主图交给运营</p><div id="previews"></div>')
 for(let i=0;i<4;i++){
 const c=document.createElement('canvas'),b=document.createElement('button')
 draw(c,{...settings,zoom:[90,108,132,158][i]},false,true)
 b.append(c,'选用 0'+(i+1)+' ↗');b.onclick=()=>deliver(c);$('#previews').append(b)
 }
}
const icons=['M5 3h14v18H5z M8 8h8M8 12h8M8 16h5','M3 4h18v13H9l-6 4z M7 9h10M7 13h6','M12 2l3 7 7 1-5 5 1 7-6-4-6 4 1-7-5-5 7-1z','M2 3h20v18H2z M2 16l6-6 4 4 3-3 7 7 M16 7h2','M5 2h10l5 5v15H5z M14 2v6h6M9 12h7M9 16h7']
// Show example output, its review checklist and acceptance criteria in turn.
// Previewing never changes the selected tool, editor history or review state.
function previewTask(stage){
 const output=$('#sampleResult')
 if(tool===3||!output)return
 const [name,,metric]=tasks[tool],[,result,verify]=samples[tool]
 const index=stage??(+output.dataset.stage+1)%3
 output.dataset.stage=index
 if(!output.firstChild){
  output.innerHTML='<span></span><p></p><button class="inspectSample">复核与验收 ↗</button>'
  output.querySelector('button').onclick=()=>popup('<h2>'+name+'</h2><p>人工复核　'+verify+'</p><p>验收　'+metric+'</p>')
 }
 output.querySelector('span').textContent=['样例结果','人工复核','验收指标'][index]
 output.querySelector('p').textContent=[result,verify,metric][index]
 if(!reduced.matches)output.animate([{opacity:.3,transform:'translateY(8px)'},{}],{duration:440,easing:'ease-out'})
 return index===2?3200:4800
}
function openTool(i){
 tool=i;mark('#apps',i)
 const photo=i===3
 $('#toolName').textContent=i===3?'云纹外套 · YW-01':tasks[i][0]
 for(const sel of ['#photoDesk','#inspector','#bench .tools>div'])$(sel).hidden=!photo
 $('#otherTool').hidden=photo
 if(photo){updateEditor();return}
 const [name]=tasks[i],[src]=samples[i]
 $('#otherTool').innerHTML='<div><div class="label">0'+(i+1)+'　/　样例任务</div><h2>'+name+'</h2><p>'+src+'</p><button class="cta">运行样例 →</button><div id="sampleResult" data-stage="-1"></div></div>'
 $('#otherTool button').onclick=()=>previewTask(0)
 if(!$('#bench').hasAttribute('data-manual')&&!reduced.matches)previewTask(0)
}
buttons('#apps',['详情页','商品问答','评价分析','商品图','文档解析'].map((v,i)=>'<svg viewBox="0 0 24 24"><path d="'+icons[i]+'"/></svg>'+v),openTool)
openTool(3)
ready.then(()=>new ResizeObserver(updateEditor).observe($('#view')))
