// A single SVG composition supplies the editor, store, stills and video.
// Only in-document vector geometry is used, including on file:// pages.
const OfficeReel=(()=>{
 const A=OfficeArt,P=OfficeProduct,V=OfficeMedia
 let serial=0
 function art(c,film,i){
  const [w,h]=V.dimensions(film)
  const info=film.frames[i],id='mreel'+(++serial),e=Studio.safe
  const [name,lit,dark,fg,hue]=A.backdrops[info.look]
  const d=c.d,width=w*.91*info.zoom/100,height=h*.73*info.zoom/100
  const x=w*(.5+info.x/100)-width/2,y=h*(.51+info.y/100)-height/2
  const style=A.drawing(d,info.back).replace('class="ofGarment"',`x="${x}" y="${y}" width="${width}" height="${height}" class="mGarment"`)
  const logo=info.back?'BACK':'FRONT'
  const wind=info.look===1
  const beams=Array.from({length:wind?7:11},(_,j)=>{
   const dx=wind?j*160:110+j*42
   if(wind)return `<path d="M${dx} 0h77l-553 ${h}h-77Z" fill="url(#${id}s)" opacity=".42"/>`
   return `<path d="M${dx} ${h*.81}V${h*.43}a${540-dx} ${h*.34-j*15} 0 0 1 ${1080-2*dx} 0v${h*.38}" stroke="${hue}" opacity="${j%3===0?.3:.115}" stroke-width="${j%3===0?3:1.4}" fill="none"/>`
  }).join('')
  const small=Array.from({length:20},(_,j)=>`<path d="M${88+j*48} ${h-70}v${j%5===0?18:8}" stroke="${fg}" opacity=".6" stroke-width="2"/>`).join('')
  const tag=info.caption.trim()||'在右侧填写字幕'
  const len=d.name.length
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" role="img" aria-label="${e(d.name)} · 分镜 ${i+1} · ${name}" class="mvSheet">
   <defs>
    <radialGradient id="${id}" cx=".52" cy=".47" r=".69"><stop stop-color="${lit}"/><stop offset="1" stop-color="${dark}"/></radialGradient>
    <linearGradient id="${id}s" x2=".9" y2=".82"><stop stop-color="${hue}" stop-opacity=".86"/><stop offset="1" stop-color="${hue}" stop-opacity=".03"/></linearGradient>
    <linearGradient id="${id}f" x2="0" y2="1"><stop stop-color="${lit}" stop-opacity=".4"/><stop offset=".96" stop-color="${dark}"/></linearGradient>
    <radialGradient id="${id}f2"><stop stop-color="#040913" stop-opacity=".45"/><stop offset=".95" stop-color="#040913" stop-opacity="0"/></radialGradient>
   </defs>
   <rect width="1080" height="${h}" fill="url(#${id})"/>
   ${beams}
   <path d="M0 ${h*.8} Q540 ${h*.74} 1080 ${h*.8}V${h}H0Z" fill="url(#${id}f)"/>
   <ellipse cx="540" cy="${h*.812}" rx="428" ry="32" stroke="${hue}" stroke-width="2" fill="none" opacity=".43"/>
   <ellipse cx="${540+info.x*10.8}" cy="${h*.808}" rx="312" ry="23" fill="url(#${id}f2)"/>
   ${style}
   <path d="M0 0H1080V${h*.195}H0Z" opacity=".26" fill="${dark}"/>
   <path d="M0 ${h-195}H1080V${h}H0Z" opacity=".72" fill="url(#${id}f)"/>
   <g fill="${fg}" font-family="Arial, Microsoft YaHei, sans-serif">
    <text x="62" y="77" font-size="30" font-weight="700" letter-spacing="6">MNGATA</text>
    <text x="1018" y="76" text-anchor="end" font-size="28" letter-spacing="2">${P.key(c)}　/　V${c.rev}</text>
    <text x="56" y="${h*.162}" font-weight="700" font-size="${Math.min(h*.068,900/len)}" letter-spacing="3">${e(d.name)}</text>
    <g font-size="24" opacity=".88"><text x="61" y="${h-65}">0${i+1} / 03</text><text x="1018" y="${h-65}" text-anchor="end">${logo}</text></g>
    <g transform="translate(140 0) scale(.74 1)">${small}</g>
    <text x="540" y="${h-123}" text-anchor="middle" font-size="${Math.min(52,908/Math.max(1,tag.length))}" font-weight="550">${e(tag)}</text>
   </g></svg>`
 }
 const shotAt=(film,time)=>{
  const d=V.duration(film),pos=time%d
  let start=0
  for(const [i,f] of film.frames.entries()){
   if(pos<start+f.seconds)return {i,progress:(pos-start)/f.seconds}
   start+=f.seconds
  }
  return {i:0,progress:0}
 }
 function download(blob,name){
  P.must(blob&&blob.size,'当前浏览器无法导出。')
  Studio.saveBlob(name,blob)
 }
 async function bitmap(svg){
  const image=new Image()
  const url=URL.createObjectURL(new Blob([svg],{type:'image/svg+xml;charset=utf-8'}))
  try{image.src=url;await image.decode();return image}finally{URL.revokeObjectURL(url)}
 }
 function fileName(c,f){return 'MNGATA-'+P.key(c)+'-'+V.ratios[f.ratio].replace(':','x')}
 async function still(c,f,i){
  const img=await bitmap(art(c,f,i))
  const canvas=document.createElement('canvas')
  ;[canvas.width,canvas.height]=V.dimensions(f)
  canvas.getContext('2d').drawImage(img,0,0,canvas.width,canvas.height)
  download(await Studio.encodeTemp(canvas),fileName(c,f)+'-0'+(i+1)+'.png')
 }
 const stretch=q=>1+.04*q
 const mix=(q,t)=>Math.max(0,Math.min(1,(q-1)*t/.32+1))
 const webm=SilentClip.supported
 async function movie(c,f,alive,update,signal){
  const w=720,h=Math.round(w*V.dimensions(f)[1]/1080),duration=V.duration(f)
  const images=await Promise.all(f.frames.map((v,i)=>bitmap(art(c,f,i))))
  if(!alive())return
  const canvas=document.createElement('canvas')
  canvas.width=w;canvas.height=h
  const g=canvas.getContext('2d',{alpha:false,willReadFrequently:true})
  // Rasterise each SVG only once before the camera movement starts.
  const stills=images.map(img=>{
   const frame=document.createElement('canvas')
   frame.width=w;frame.height=h
   frame.getContext('2d',{alpha:false}).drawImage(img,0,0,w,h)
   return frame
  })
  const paint=(idx,k=1,a=1)=>{
   g.globalAlpha=a
   g.drawImage(stills[idx],w*(1-k)/2,h*(1-k)/2,w*k,h*k)
  }
  try{
   const blob=await SilentClip.render(canvas,duration,time=>{
    const {i,progress:q}=shotAt(f,time)
    paint(i,stretch(q))
    if(i<2&&q>1-.32/f.frames[i].seconds)paint(i+1,1,mix(q,f.frames[i].seconds))
    update(time/duration)
   },alive,24,signal)
   if(!blob||!alive())return false
   update(1)
   download(blob,fileName(c,f)+'.webm')
   return true
  }finally{
   for(const frame of stills)frame.width=frame.height=0
   canvas.width=canvas.height=0
  }
 }
 return {art,shotAt,stretch,mix,webm,still,movie,fileName}
})()
