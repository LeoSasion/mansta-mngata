// A flat design proposal, isolated from the approved V3 technical pack.
// The drawing is procedural; local SVG exports have no external references.
const SampleRoom=(()=>{
 const fabrics=[
  ['云白','#fffdf8','#e8e4de','#c7c3bc','#968d82','#fcfaf7','#877d71'],
  ['烟蓝','#bbcddd','#627b93','#41536a','#23364a','#d9ebff','#20384f'],
  ['绛红','#efad9e','#9e3a44','#661e38','#451329','#ffd1b5','#4d1728']
 ]
 const baseline={color:0,length:78,neck:5,trim:0}
 const design={...baseline}
 const changed=(entry=design)=>Object.entries(baseline).some(([k,v])=>entry[k]!==v)
 function figure(d,exported=false){
  const [name,hi,main,dim,shade,thread,seam]=fabrics[d.color]
  const extend=(d.length-78)*4,hem=503+extend,top=90-d.neck*6.8
  const n=(x)=>Number(x.toFixed(1))
  const collar=n(top)
  const gradient=(id,colors,y=0)=>`<linearGradient id="sr-${id}" x1="0" y1="0" x2="1" y2="${y}">${colors.map(([at,c])=>`<stop offset="${at}%" stop-color="${c}"/>`).join('')}</linearGradient>`
  const cord=(y)=>`<g transform="translate(326 ${y})" fill="none" stroke-linecap="round">
   <path d="M0 1C-12-10-26-8-23-1Q-21 8 0 1C12-10 26-8 23-1Q21 8 0 1" stroke="${shade}" stroke-width="5.5"/>
   <path d="M0 0C-12-11-26-9-23-2Q-21 7 0 0C12-11 26-9 23-2Q21 7 0 0" stroke="${thread}" stroke-width="2.9"/>
   <path d="M-5-2Q-1 3-4 3M0-2L1 3M5-2Q3 2 5 3" stroke="${dim}" stroke-width="5"/>
   <path d="M-5-3l1.5 5M0-3l1.5 5M5-3l1.5 5" stroke="${thread}" stroke-width="3"/></g>`
  const coatBottom=(y)=>`M209 156Q224 304 113 ${y-8}Q142 ${y+4} 194 ${y-7}Q234 ${y+1} 253 ${y-9}Q321 ${y+1} 377 ${y-5}L384 ${y+7}Q445 ${y+7} 508 ${y-18}Q411 320 397 174Z`
  const wing=`M310 101Q344 99 348 85Q361 94 391 104Q412 112 416 137L447 226Q427 217 412 232Q423 271 469 335Q452 368 416 361Q425 412 491 ${hem-32}Q452 ${hem-13} 384 ${hem+7}Q357 423 329 354Q318 312 325 266Z`
  const cape=`M277 86Q271 97 221 106Q198 111 189 132Q151 212 130 233Q137 228 149 228Q199 218 212 242L220 253Q251 291 199 313Q115 354 147 386Q166 410 209 403Q222 455 187 ${hem-9}Q220 ${hem-32} 274 395Q348 310 380 272L330 258L323 109Z`
  const silk=Array.from({length:8},(_,i)=>`<path transform="translate(${i*4} ${i*3})" d="M356 ${hem+7} Q423 ${hem-61} 389 361 Q374 322 397 305 Q426 283 448 310 C470 354 408 364 410 321 M390 355 Q406 381 449 366 T511 406 M388 ${hem-8} Q466 434 432 399 Q409 378 391 392 M417 ${hem+1} Q475 466 456 435 Q442 409 421 425"/>`).join('')
  const label=exported&&changed(d)?'YW-01　/　V4 改款提案 · 仅为示意':'YW-01　 /　'+(changed()?'V4 提案':'V3 封样')
  const old=changed()&&!exported
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 585" role="img" aria-label="云纹外套款式示意，衣长 ${d.length} 厘米，领高 ${d.neck} 厘米">
  <defs>
   ${gradient('shell',[[0,dim],[14,main],[21,hi],[31,main],[44,dim],[58,main],[76,hi],[100,dim]])}
   ${gradient('wing',[[0,shade],[33,main],[62,hi],[82,main],[100,dim]],.38)}
   ${gradient('cape',[[0,dim],[19,main],[42,hi],[55,main],[83,dim],[100,main]],.5)}
   ${gradient('fold',[[0,shade],[35,dim],[73,main],[100,shade]],.68)}
   <pattern id="sr-weave" width="4" height="4" patternUnits="userSpaceOnUse"><path d="M0 3L3 0M3 4l1-1" stroke="${shade}" opacity=".25" stroke-width=".65"/></pattern>
   <pattern id="sr-grid" width="32" height="32" patternUnits="userSpaceOnUse"><path d="M0 32V0H32" stroke="#7baac9" stroke-opacity=".16" fill="none"/></pattern>
   <clipPath id="sr-trim"><path d="${wing}"/></clipPath>
   <clipPath id="sr-main"><path d="${coatBottom(hem)}"/></clipPath>
   <radialGradient id="sr-fall"><stop stop-color="#254766"/><stop offset="1" stop-color="#091827"/></radialGradient>
  </defs>
  <rect width="640" height="585" fill="url(#sr-fall)"/><rect width="640" height="585" fill="url(#sr-grid)"/>
  <path d="M325 36V540M84 88H534M95 240H528" stroke="#afd6f6" stroke-dasharray="6 4" opacity=".26"/>
  <g stroke="${seam}" stroke-linejoin="round" stroke-width=".9">
   <path d="${coatBottom(hem)}" fill="url(#sr-shell)"/>
   <path d="${coatBottom(hem)}" fill="url(#sr-weave)"/>
   <g clip-path="url(#sr-main)">
    <path d="M199 288Q200 435 121 ${hem-12}Q215 475 224 424L190 520M278 501Q312 456 321 330Q342 367 361 527" opacity=".36" fill="url(#sr-fold)" stroke="none"/>
    <path d="M116 ${hem-17}Q152 ${hem-6} 193 ${hem-15}Q229 ${hem-6} 251 ${hem-16}Q315 ${hem-7} 387 ${hem-13}" stroke-dasharray="2 3" fill="none"/>
   </g>
   <path d="M226 177Q182 188 144 312L184 333L249 263M381 159L425 208L463 310L436 333L359 245" fill="url(#sr-fold)"/>
   <path d="M150 294L194 316M421 318L455 293" fill="none"/>
   <path d="${wing}" fill="url(#sr-wing)"/>
   <path d="${wing}" fill="url(#sr-weave)"/>
   <g clip-path="url(#sr-trim)">
    <path d="M379 163Q405 223 398 320Q410 366 420 423L470 345L417 190Z" stroke="none" opacity=".34" fill="url(#sr-fold)"/>
    ${!d.trim?`<g stroke="${thread}" opacity=".83" fill="none" stroke-width="1.7">${silk}</g>`:''}
   </g>
   <path d="M347 95Q389 111 399 137L415 230M401 358Q442 374 470 336M382 ${hem-2}Q436 ${hem-9} 489 ${hem-39}" fill="none" opacity=".58" stroke-dasharray="3 3"/>
   <path d="${cape}" fill="url(#sr-cape)"/>
   <path d="M137 231Q193 187 206 167L210 238Q185 221 137 231M219 254Q283 261 313 251Q240 268 207 317Q179 352 149 381C115 326 267 329 219 254" fill="url(#sr-fold)" opacity=".62" stroke="none"/>
   <path d="M210 403Q194 398 164 378Q145 361 210 331Q182 370 210 403" fill="url(#sr-fold)"/>
   <path d="${cape}" fill="url(#sr-weave)"/>
   <path d="M195 ${hem-18}Q244 426 275 386Q341 310 368 275L324 263M145 222Q188 207 210 231" fill="none" stroke-dasharray="2 3"/>
   <path d="M277 86L275 ${collar}Q309 ${collar-12} 349 ${collar+2}L349 87" fill="${dim}"/>
   <path d="M307 ${collar+14}Q302 ${collar-6} 348 ${collar+2}L350 90L323 106Z" fill="url(#sr-wing)"/>
   <path d="M275 ${collar}Q317 ${collar+3} 321 ${collar+17}L328 111L276 87Z" fill="url(#sr-cape)"/>
   <path d="M279 ${collar+5}Q314 ${collar+7} 316 ${collar+20}L322 106L332 260L379 273" stroke="${thread}" stroke-width="3" fill="none"/>
   <path d="M323 105L332 258L381 272M317 104L326 267L373 279" stroke="${seam}" opacity=".55" fill="none" stroke-dasharray="3 3"/>
   ${[126,166,207].map(cord).join('')}
  </g>

  ${old?`<g fill="none" stroke="#90ddfb" stroke-width="1.4" stroke-dasharray="5 4" opacity=".84">
   <path d="M275 56Q310 43 349 58M101 503H522"/></g>`:''}
  <g stroke="#ecf94f" fill="none" stroke-width="1.4">
   <path d="M274 ${collar}H94M272 90H210M225 ${collar}V90M218 ${collar+6}l12-12M219 96l12-12"/>
   <path d="M363 90H556M510 ${hem}H556M543 90V${hem}m-6-6 6 6 6-6M537 96l6-6 6 6"/>
  </g>
  <g fill="#ecf94f" font-size="17" font-family="Microsoft YaHei,sans-serif">
   <text x="95" y="${collar+24}">领高 ${d.neck} cm</text>
   <text x="557" y="278">衣长</text><text x="557" y="303">${d.length} cm</text>
  </g>
  <g fill="#cbe2f2" font-size="15" font-family="Microsoft YaHei,sans-serif">
   <text x="20" y="26">${label}</text>
   <text x="20" y="562">${name}　·　${d.trim?'素面':'同色云纹'}　/　立领 · 三副盘扣</text>
   <text x="612" y="562" text-anchor="end">${old?'虚线　V3 基准':'S　/　款式示意'}</text>
  </g>
 </svg>`
 }
 function open(){
  popup(`<div class="exerciseDesk sampleRoom">
   <div class="labHeading"><div><span>款式设计　/　模拟参数</span><h2>云纹外套 · 改款台</h2></div></div>
   <div class="draftLayout"><div class="sampleView"></div>
    <div class="pilotControls">
     <div class="sampleColor" role="group" aria-label="面料配色">${fabrics.map(([name,,color])=>`<button style="--color:${color}"><i></i>${name}</button>`).join('')}</div>
     <label><span>衣长<output></output></span><input type="range" min="68" max="88" step="1" aria-label="衣长" data-field="length"></label>
     <label><span>领高<output></output></span><input type="range" min="4" max="7" step=".5" aria-label="领高" data-field="neck"></label>
     <div role="group" class="stChoices" aria-label="下摆工艺"><button>同色云纹</button><button>素面</button></div>
     <div class="specDelta"></div>
     <button class="cta" id="styleImpact"></button>
    </div></div>
   <div class="pilotFoot"><button id="styleReset">恢复 V3 参数 ↻</button><span>提案不会改写封样或生产数据。</span><button id="exportStyle">下载款式图 SVG ↓</button></div>
  </div>`)
  dialog.scrollTop=0
  $$('.sampleColor button').forEach((b,i)=>b.onclick=()=>{design.color=i;draw()})
  $$('.sampleRoom .stChoices button').forEach((b,i)=>b.onclick=()=>{design.trim=i;draw()})
  $$('.sampleRoom input').forEach(f=>f.oninput=()=>{design[f.dataset.field]=+f.value;draw()})
  $('#styleReset').onclick=()=>{Object.assign(design,baseline);draw()}
  $('#styleImpact').onclick=review
  $('#exportStyle').onclick=()=>Studio.download('YW-01-'+(changed()?'V4-提案':'V3-示意')+'.svg',figure(design,true),'image/svg+xml')
  draw()
 }
 function draw(){
  $('.sampleView').innerHTML=figure(design)
  mark('.sampleColor',design.color);mark('.sampleRoom .stChoices',design.trim)
  $$('.sampleRoom input').forEach(f=>{
   const n=design[f.dataset.field]
   f.value=n;f.setAttribute('aria-valuetext',n+' 厘米')
   f.style.setProperty('--pct',(n-f.min)*100/(f.max-f.min)+'%')
   f.parentNode.querySelector('output').textContent=n+' cm'
  })
  const detail=[]
  for(const [key,label] of [['length','衣长'],['neck','领高']]){
   const diff=design[key]-baseline[key]
   if(diff)detail.push(label+(diff>0?' +':' ')+diff+' cm')
  }
  if(design.color)detail.push('改用'+fabrics[design.color][0])
  if(design.trim)detail.push('去除刺绣')
  $('.specDelta').textContent=detail.length?detail.join('　·　'):'V3　/　与封样一致'
  $('#styleReset').disabled=$('#styleImpact').disabled=!changed()
  const key=JSON.stringify(design)
  if(sign.key!==key)sign={key,checks:new Set(),ready:false}
  $('#styleImpact').textContent=sign.ready?'查看复版单 →':changed()?'评审 '+detail.length+' 项改动 →':'调整参数后可评审'
 }
 // A review belongs to one exact proposal, never the approved tech pack.
 let sign={}
 const fields=[
  ['color','配色',d=>fabrics[d.color][0],'采购','打色样，核对面辅料色差和交期'],
  ['length','衣长',d=>d.length+' cm','版房','修订纸样、排料单耗和尺码表'],
  ['neck','领高',d=>d.neck+' cm','版房','复量领口，检查扣位与穿脱余量'],
  ['trim','下摆',d=>d.trim?'素面':'同色云纹','工艺','移除绣花工序，重核工价与样图']
 ]
 function review(){
  if(!changed())return open()
  const diff=fields.filter(([key])=>design[key]!==baseline[key])
  const changes=diff.map(([key,label,fmt,owner,task])=>{
   const labelText=label+'　'+fmt(baseline)+' → '+fmt(design)
   return {key,labelText,owner,task}
  })
  const {checks,ready}=sign
  popup(`<div class="exerciseDesk revisionDesk">
   <div class="labHeading"><div><span>YW-01　/　V3 封样 → V4 提案</span><h2>${ready?'复版单已生成，待试样':'改动要交给谁复核？'}</h2></div></div>
   <div class="revisionLayout">
    <div class="sampleView">${figure(design)}</div>
    <div class="reviewPanel">
     <div><b>${ready?'试样前核对清单':'确认复版范围'}</b><output aria-live="polite" id="styleCount"></output></div>
     ${changes.map(({key,labelText,owner,task})=>`<label class="specCheck">
       <input type="checkbox" data-impact="${key}" ${checks.has(key)?'checked':''} ${ready?'disabled':''}>
       <span><b>${labelText}</b><small>${owner} · ${task}</small></span></label>`).join('')}
     <p>商品与设计 → 计划采购 → 品质管理<br>本次只试样，批量生产仍按 V3 封样。</p>
     ${ready?`<button class="cta" id="styleSheet">下载复版单 ↓</button>${practiceLink('sample/'+[design.color,design.length,design.neck,design.trim].join('/'),'在本机拟三步协作单 ↗','仅传递 4 个款式参数')}`:'<button class="cta" id="styleSubmit" disabled>生成复版单 →</button>'}
    </div>
   </div>
   <div class="pilotFoot"><button id="styleBack">← 返回改款台</button><span>修改任一参数后需重新核对。</span>
    ${ready&&Ops.run?.forSample()?'<button class="cta" data-run-open="handoff">带入版房交接 →</button>':''}</div>
  </div>`)
  dialog.scrollTop=0
  $('#styleBack').onclick=open
  function count(){
   $('#styleCount').textContent=checks.size+' / '+diff.length
   if(!ready)$('#styleSubmit').disabled=checks.size!==diff.length
  }
  count()
  if(ready){
   $('#styleSheet').onclick=()=>Studio.download('YW-01-V4-复版单.txt',[
    '云纹外套 YW-01　/　V4 改款提案 · 仅供试样，未替换 V3 封样',
    ...fields.map(([,label,fmt])=>label+'　'+fmt(design)),'',
    ...changes.map(c=>c.labelText+'　'+c.owner+' · '+c.task),
    '试样记录与物料成本复核后，由品质组对照封样验收。'
   ].join('\r\n'),'text/plain')
  }else{
   $$('.specCheck input').forEach(f=>f.onchange=()=>{
    if(f.checked)checks.add(f.dataset.impact)
    else checks.delete(f.dataset.impact)
    count()
   })
   $('#styleSubmit').onclick=()=>{if(checks.size===diff.length){sign.ready=true;review()}}
  }
 }
 function snapshot(){
  if(!changed())return null
  const current=sign.key===JSON.stringify(design)
  return {design:{...design},checks:current?[...sign.checks]:[],ready:current&&sign.ready}
 }
 function valid(record){
  const d=record?.design,c=record?.checks
  if(!d||Object.keys(d).length!==4||![0,1,2].includes(d.color)||![0,1].includes(d.trim)||
   !(Number.isInteger(d.length)&&d.length>=68&&d.length<=88&&Number.isInteger(d.neck*2)&&d.neck>=4&&d.neck<=7))return false
  const impact=Object.keys(baseline).filter(k=>d[k]!==baseline[k])
  return !!impact.length&&Array.isArray(c)&&c.every(k=>impact.includes(k))&&new Set(c).size===c.length&&
   typeof record.ready==='boolean'&&(!record.ready||c.length===impact.length)
 }
 function restore(record){
  if(!valid(record))throw Error('改款提案缺失或版本不一致。')
  for(const k in baseline)design[k]=record.design[k]
  sign={key:JSON.stringify(design),checks:new Set(record.checks),ready:record.ready}
 }
 const details=d=>fields.map(([key,label,fmt])=>[label,(d[key]!==baseline[key]?fmt(baseline)+' → ':'')+fmt(d)])
 return {open,design,changed,snapshot,valid,restore,details,figure}
})()
