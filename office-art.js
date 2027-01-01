// Parametric technical drawing, not a cutting pattern. Inline SVG is also
// serialized for an editable style sheet and the local channel compositor.
const OfficeArt=(()=>{
 const P=OfficeProduct,{sizes}=OrderBook
 let seed=0
 const series=(n,fn)=>Array.from({length:n},(_,i)=>fn(i)).join('')
 function drawing(d,back=false,marks=false,sz=1,code=''){
  const u='oa'+(++seed),grad=n=>'url(#'+u+n+')'
  const [name,,pale,mid,ink]=P.colors[d.tone]
  const [length,chest,shoulder,sleeve]=P.grade(d,sz)
  const coat=d.shape===0,jacket=d.shape===1,trench=d.shape===2,shirt=d.shape===3
  const h=length*3.08,w=chest*.86,b=shoulder*1.84
  const end=h+6,arm=Math.min(183,b+.65*sleeve+16),cuff=arm-51,a=29+sleeve*2.9
  const hem=w+[40,-3,32,3][d.shape],waist=w-(trench?10:2),wy=h*.53
  const fill=grad('cloth'),dark=grad('side'),shine=grad('fold'),metal=grad('gold')
  const stop=(data)=>data.map(([a,c,opacity=1])=>`<stop offset="${a}%" stop-color="${c}" stop-opacity="${opacity}"/>`).join('')
  const defs=`<defs>
   <linearGradient id="${u}cloth" x2="100%" y2="14%">${stop([[0,mid],[12,pale],[26,pale],[35,mid,.97],[47,pale],[55,pale],[72,mid],[80,pale],[100,mid]])}</linearGradient>
   <linearGradient id="${u}side" x2="100%" y2="12%">${stop([[0,ink],[22,mid],[50,pale],[84,mid],[100,ink]])}</linearGradient>
   <linearGradient id="${u}fold" x2="30%" y2="100%">${stop([[0,'#fff',.35],[50,'#fff',.04],[100,ink,.28]])}</linearGradient>
   <linearGradient id="${u}gold" x2="100%" y2="70%">${stop([[0,'#66482b'],[35,'#f3cd87'],[52,'#fff2c9'],[70,'#b8894b'],[100,'#715735']])}</linearGradient>
   <pattern id="${u}weave" width="4" height="4" patternUnits="userSpaceOnUse">
    <path d="M0 0H4 M0 2H4 M0 0V4M2 0V4" stroke="#fff" stroke-opacity=".095" stroke-width=".5"/></pattern>
  </defs>`
  const outline=`M-25 0Q0 8 25 0L${b} 18C${b+5} 46 ${w} 54 ${w} 84Q${waist-2} ${wy} ${hem} ${end-3} Q0 ${end+9} -${hem} ${end-3} Q-${waist-2} ${wy} -${w} 84 C-${w} 54 -${b+5} 46 -${b} 18Z`
  const sleevePiece=`M${b-7} 16 Q${b+30} 16 ${b+38} 49 L${arm} ${a-3} L${cuff} ${a+6} L${w-10} 84Z`
  const sleevePanel=`<path fill="${dark}" d="${sleevePiece}"/><path fill="${shine}" d="${sleevePiece}"/>
   <path fill="none" d="M${b+8} 21Q${w+19} 50 ${arm-19} ${a-14}M${cuff+2} ${a-12}l45 -8" opacity=".47"/>
   <path fill="${fill}" d="M${cuff-3} ${a-8}l51 -9 3 18 -52 8Z"/>
   <path d="M${cuff} ${a+6}l48 -8" stroke-width=".8" stroke-dasharray="2 2"/>
   <circle cx="${cuff+11}" cy="${a-1}" r="2.6" fill="${metal}"/>`
  const sides=body=>`<g>${body}</g><g transform="scale(-1 1)">${body}</g>`
  const darts=`<path d="M${b} 18 Q${b-17} 50 ${w} 84 M${b-17} 15 C${b-32} 68 ${w-36} ${wy} ${hem-30} ${end-3}" fill="none" stroke-width=".85" opacity=".42"/>
   <path d="M${b-19} 15 C${b-34} 70 ${w-40} ${wy} ${hem-33} ${end-3}" fill="none" stroke="#fff" stroke-opacity=".55" stroke-width=".8" stroke-dasharray="3 2"/>`
  const pocket=back?'':shirt?`<path fill="${fill}" d="M30 68h37v36l-18 8 -19-8Z M30 74h37"/>`:
   `<path d="M${w-20} ${wy+2}l-22 40" stroke-width="6" opacity=".6"/><path d="M${w-21} ${wy}l-22 40" stroke="${pale}" stroke-width="4"/>`
  const cape=coat?`<path fill="${fill}" d="M-26 2L-${b+11} 17Q-${b+23} 24 -${b+30} 51L-${arm+5} ${h*.63}
    Q-${w+8} ${h*.51} -${hem-9} ${h*.77}Q-32 ${h*.55} 0 ${h*.46} L${hem-12} ${h*.73}Q${w+10} ${h*.48} ${arm+4} ${h*.55}
    L${b+31} 48Q${b+22} 23 ${b+13} 17L26 2Z"/>
    ${sides(`<path d="M30 5Q${w-12} 39 ${hem-11} ${h*.72} Q${w+7} 85 ${b-2} 22Z" fill="${shine}" stroke="none"/>`)}`:''
  const collar=back?`<path fill="${dark}" d="M-26 1 Q0 11 26 1 L23 -15 Q0 -23 -23 -15Z"/>`:
   d.neck===0?sides(`<path fill="${dark}" d="M0 20Q9 9 26 2L23 -16Q12 -12 2 -5Z"/><path d="M3 16Q8 9 26 1" stroke="#fff" opacity=".6" fill="none"/>`):
   d.neck===1?sides(`<path fill="${fill}" d="M0 61L42 31L33 23L48 13L23 -6L3 21Z"/><path fill="${shine}" d="M2 60L35 24L24 -4Z"/>`):
   `<path stroke="${pale}" fill="${ink}" d="M-25 0 Q0 8 25 0Q0 48 -25 0Z" stroke-width="4"/>`
  const baseY=d.neck===1?70:36
  const n=d.front===0?3:shirt?7:5
  const fasten=back?`<path fill="none" d="M0 9V${end-3}M-${b} 25Q0 53 ${b} 25" opacity=".55"/>`:
   `<path fill="none" d="M0 17V${end+2}M-5 18V${end+2}M4 19V${end}" stroke-width=".9" opacity=".5"/>`+
   (d.front===2?`<path d="M0 22V${end}" stroke="${metal}" stroke-width="4" stroke-dasharray="2.6 1"/>
    <rect x="-3" y="22" width="6" height="14" rx="1.5" fill="${metal}"/>`:
    series(n,i=>`<g transform="translate(0 ${baseY+i*(h-baseY-26)/(n+(n===3?1:0))})">${d.front===0?
      `<path d="M0 1C-31 -18 -31 16 0 0 C31 -18 31 16 0 0" fill="none" stroke="${metal}" stroke-width="3.4"/><circle r="4" fill="${metal}"/>`:
      `<circle r="3.9" fill="${metal}"/><path d="M-1 -1v2m2 -2v2"/>`}</g>`))
  const details=jacket?sides(`<rect x="24" y="53" width="43" height="14" fill="${fill}"/>`):
   trench?`<path d="M-${waist} ${wy}q${waist} 7 ${2*waist} 0v15q-${waist} 6 -${waist*2} 0Z" fill="${dark}"/>
   <rect x="-15" y="${wy+1}" width="30" height="19" rx="2" stroke="${metal}" fill="none" stroke-width="3"/>`:''
  const decoration=d.pattern===1?
   `<g fill="none" stroke-linecap="round" transform="translate(${hem-23} ${end-17}) rotate(-32)" stroke="#fff">
    ${series(14,i=>`<path d="M${-44-i*2} ${-i*3} C-20 ${-55-i*3} 10 ${-25-i*3} -15 ${-32-i*3} S-12 ${-76-i*3} 32 ${-80-i*2}" stroke-opacity="${.71-i*.026}" stroke-width="1.7"/>`)}</g>`:
    d.pattern===2?`<g fill="none" opacity=".4">${series(20,i=>`<path d="M-170 ${i*22-30}l170 52 170-52"/>`)}</g>`:''
  const art=`${defs}<clipPath id="${u}cut"><path d="${outline}"/></clipPath>
   <g transform="translate(240 58)" stroke="${ink}" stroke-width="1.1" stroke-linejoin="round">
    ${sides(sleevePanel)}
    <path d="${outline}" fill="${fill}"/><path d="${outline}" fill="${shine}"/>
    <path d="${outline}" fill="${grad('weave')}"/>
    <path d="M-${hem} ${end-8} Q0 ${end+4} ${hem} ${end-8}" fill="none" stroke-width="1" stroke-dasharray="3 2"/>
    ${sides(darts)}${back?'':shirt?pocket:sides(pocket)}
    <g clip-path="url(#${u}cut)">${decoration}</g>
    ${cape}${details}${fasten}${collar}
   </g>`
  const height=Math.ceil(Math.max(h,a)+106)
  const lines=marks?`<g fill="#d6edff" font-family="Arial, sans-serif" font-size="14">
   <path d="M44 58H144M44 ${h+64}H104M48 58V${h+64} M${240-b} 75V27M${240+b} 75V27M${240-b} 32H${240+b} M${240+arm} ${a+57}H438 M${240+b} 75H438M434 75V${a+57}" stroke="#a8dfff" stroke-opacity=".74" stroke-width="1" fill="none" stroke-dasharray="4 3"/>
   <g text-anchor="middle" fill="#f5ff00"><text x="240" y="22">肩宽 ${shoulder}</text>
   <text transform="translate(34 ${58+h/2}) rotate(-90)">衣长 ${length}</text>
   <text transform="translate(452 ${58+a/2}) rotate(-90)">袖长 ${sleeve}</text></g>
   <g transform="translate(240 142)"><path d="M-${w} 0h${2*w}" stroke="#12304e" stroke-width="1" stroke-dasharray="3 2"/>
    <rect x="-44" y="-11" width="88" height="22" rx="2" fill="#0d233b"/><text text-anchor="middle" y="5">胸围 ${chest}</text></g>
   <text x="240" y="${height-8}" text-anchor="middle" fill="#afd0ec" font-size="13">${code}　${back?'背面':'正面'}　${sizes[sz]} / cm</text>
  </g>`:''
  return `<svg class="ofGarment" role="img" aria-label="${name}${P.shapes[d.shape]}${back?'背面':'正面'}" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 480 ${height}">${art}${lines}</svg>`
 }
 const backdrops=[['极夜展台','#203c54','#040f1a','#f0f7ff','#d4f4ff'],['陶土暖光','#d8b48c','#5d362d','#fff8ee','#ffdfaa'],['雾白画廊','#f8faf5','#9daeb9','#142335','#ffffff']]
 function poster(c,art,back=false){
  const e=Studio.safe,d=c.d,[name,lit,dark,fg,hue]=backdrops[art.look]
  const id='poster'+(++seed),brand=e(P.key(c))
  const g=drawing(d,back).replace('class="ofGarment"','x="16" y="128" width="508" height="488"')
  const before=characters=>characters.length>18?characters.slice(0,17)+'…':characters
  return `<svg xmlns="http://www.w3.org/2000/svg" role="img" aria-label="${e(d.name)} · ${name}" viewBox="0 0 540 720" class="ofPoster">
   <defs><radialGradient id="${id}" cx="46%" cy="38%" r="72%"><stop stop-color="${lit}"/><stop offset="100%" stop-color="${dark}"/></radialGradient>
   <linearGradient id="${id}s" x2="80%" y2="85%"><stop stop-color="${hue}" stop-opacity=".38"/><stop offset="100%" stop-color="${hue}" stop-opacity="0"/></linearGradient></defs>
   <rect width="540" height="720" fill="url(#${id})"/>
   <path d="M255 0H540V34L223 720H0Z" fill="url(#${id}s)"/><path d="M183 0H223L0 655V535Z" fill="url(#${id}s)"/>
   <ellipse cx="270" cy="585" rx="160" ry="13" fill="#061123" opacity=".18"/>
   <g font-family="Arial, Microsoft YaHei, sans-serif" fill="${fg}">
   <text x="34" y="45" font-size="14" letter-spacing="3">MNGATA　·　款式示意</text><text x="507" y="45" text-anchor="end" font-size="14">${brand}</text>
   <text x="32" y="108" font-size="34" font-weight="700">${e(d.name.slice(0,13))}</text>
   ${g}
   <text x="34" y="644" font-size="23">${e(before(art.tagline))}</text>
   <path d="M34 660H506" stroke="${fg}" stroke-opacity=".5"/>
   <text x="34" y="690" font-size="15">${P.colors[d.tone][0]}　/　${P.fabrics[d.fabric][0]}</text>
   <text x="506" y="690" text-anchor="end" font-size="14">V${c.rev}　${back?'BACK':'FRONT'}</text></g></svg>`
 }
 async function png(c,art,back){
  const svg=poster(c,art,back).replace('viewBox="0 0 540 720"','width="1080" height="1440" viewBox="0 0 540 720"')
  const img=new Image(),url=URL.createObjectURL(new Blob([svg],{type:'image/svg+xml;charset=utf-8'}))
  try{
   img.src=url;await img.decode()
   const canvas=document.createElement('canvas');canvas.width=1080;canvas.height=1440
   canvas.getContext('2d').drawImage(img,0,0,1080,1440)
   const blob=await Studio.encodeTemp(canvas)
   if(!blob)throw Error('当前浏览器无法导出 PNG。')
   Studio.saveBlob(P.key(c)+(back?'背面':'正面')+'.png',blob)
  }finally{URL.revokeObjectURL(url)}
 }
 return {drawing,poster,backdrops,png}
})()
