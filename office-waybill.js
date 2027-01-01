// Local thermal-style training labels. Narrow/wide runs of the printed
// symbol are also what we read on import. No metadata or network calls.
const OfficeWaybill=(()=>{
 const P=OfficeProduct,O=OfficeBook,B=SeasonBook,T=OfficeCarrier
 const codes={'*':0x094,'-':0x085,W:0x1c0,B:0x049,0:0x034,1:0x121,2:0x061,3:0x160,4:0x031,5:0x130,6:0x070,7:0x025,8:0x124,9:0x064}
 const reverse=new Map(Object.entries(codes).map(([ch,mask])=>[mask,ch]))
 const serialPattern=/^(WB|BW)-\d{3}-\d{4}$/
 function widths(serial){
  P.must(serialPattern.test(serial),'请使用本机模拟运单或扎单编号。')
  const result=[]
  for(const ch of '*'+serial+'*'){
   if(result.length)result.push(1)
   for(let bit=8;bit>=0;bit--)result.push(codes[ch]>>bit&1?3:1)
  }
  return result
 }
 function bar(serial){
  const a=widths(serial),unit=3
  let x=Math.floor((800-B.sum(a)*unit)/2)
  return a.map((w,i)=>{
   const n=unit*w,s=i%2?'':`<rect x="${x}" y="106" width="${n}" height="126"/>`
   x+=n;return s
  }).join('')
 }
 const text=(x,y,size,str,bold=false,end=false)=>`<text x="${x}" y="${y}" font-size="${size}" font-weight="${bold?700:400}" text-anchor="${end?'end':'start'}">${Studio.safe(String(str))}</text>`
 const hr=y=>`<path stroke="#121722" stroke-width="2" d="M40 ${y}H760"/>`
 function svg(c,w){
  const o=c.production.orders[w.id-1],carrier=T.fleets[w.carrier]
  const id=O.refOf(c,w.id)
  const rows=w.lots.flatMap((n,i)=>n?[[P.sku(c,i),OrderBook.sizes[i],n]]:[])
  const total=B.sum(w.lots),status=T.names[w.state]
  return `<svg xmlns="http://www.w3.org/2000/svg" class="ofWaySheet" viewBox="0 0 800 1100" width="800" height="1100" role="img" aria-label="模拟面单 ${w.serial}">
    <rect width="800" height="1100" rx="6" fill="#fff"/>
    <g font-family="Arial, Microsoft YaHei, sans-serif" fill="#0a1524">
    ${text(40,65,36,carrier[0]+'　/　'+carrier[1],true)}${text(760,65,26,'曼斯塔 × MNGATA',true,true)}
    ${hr(85)}<g fill="black" shape-rendering="crispEdges">${bar(w.serial)}</g>
    <text x="400" y="271" text-anchor="middle" font-family="Consolas,monospace" font-size="32" font-weight="700" letter-spacing="6">${w.serial}</text>
    ${hr(300)}${text(40,361,28,'发')}${text(105,361,40,B.depots[w.at],true)}${text(760,361,27,w.swap?'售后补发':'原单包裹',false,true)}
    ${text(40,427,28,'收')}${text(105,427,40,['华东','华南'][o.first]+' 模拟收货区',true)}${text(760,427,27,w.grams+' g',false,true)}
    ${hr(461)}${text(40,511,26,'订单　'+id,true)}${text(760,511,24,'R'+w.rev+'　/　'+status,true,true)}
    ${text(40,558,25,c.d.name+'　'+P.colors[c.d.tone][0])}${text(760,558,24,'合计 '+total+' 件',false,true)}
    ${hr(587)}${text(40,638,22,'商品编码')+text(588,638,22,'尺码',false,true)+text(760,638,22,'数量',false,true)}
    ${rows.map(([sku,size,n],i)=>{const y=696+i*55;return text(40,y,26,sku,true)+text(588,y,26,size,true,true)+text(760,y,26,n,true,true)}).join('')}
    ${hr(920)}${text(40,967,23,'关联　'+(w.swap||id+'-P'+(w.at+1)+'-R'+w.rev))}
    <rect x="40" y="996" width="720" height="70" fill="#121722"/>
    <text x="400" y="1041" text-anchor="middle" fill="white" font-weight="700" font-size="28">${w.state==='cancelled'?'已作废　/　':''}模拟面单　仅供练习　不可寄件</text>
    </g></svg>`
 }
 const png=(c,w)=>exportPNG(svg(c,w),w.serial)
 async function exportPNG(art,serial){
  const img=new Image(),src=URL.createObjectURL(new Blob([art],{type:'image/svg+xml;charset=utf-8'}))
  try{
   img.src=src;await img.decode()
   const cv=document.createElement('canvas')
   cv.width=1600;cv.height=2200
   cv.getContext('2d').drawImage(img,0,0,cv.width,cv.height)
   const blob=await Studio.encodeTemp(cv)
   P.must(blob,'浏览器未能导出面单。')
   Studio.saveBlob('本机练习-'+serial+'.png',blob)
  }finally{URL.revokeObjectURL(src)}
 }
 function parse(data){
  const runs=[]
  let ink=false
  for(let i=0;i<data.length;i+=4){
   const next=data[i+3]>128&&(data[i]+data[i+1]+data[i+2])<380
   if(ink!==next){ink=next;runs.push(1)}
   else if(runs.length)runs[runs.length-1]++
  }
  if(!ink)runs.pop()
  if(runs.length!==129)return ''
  const a=runs.slice().sort((x,y)=>x-y)
  const limit=(a[89]+a[90])/2
  let out=''
  for(let i=0;i<runs.length;i+=10){
   let mask=0
   for(let bit=0;bit<9;bit++)mask=mask*2+Number(runs[i+bit]>limit)
   const char=reverse.get(mask)
   if(!char)return ''
   out+=char
  }
  const id=out.slice(1,-1)
  return out[0]==='*'&&out.at(-1)==='*'&&serialPattern.test(id)&&B.same(runs.map(n=>n>limit?3:1),widths(id))?id:''
 }
 async function decode(file,type='WB'){
  const label=type==='BW'?'扎单':'面单'
  P.must(file&&file.type==='image/png'&&file.size<=4000000,'请选择本工作台导出的 PNG 模拟'+label+'。')
  const header=new DataView(await file.slice(0,24).arrayBuffer())
  P.must(header.byteLength>=24&&header.getUint32(0)===0x89504e47&&header.getUint32(16)<=3200&&header.getUint32(20)<=4400,'PNG 尺寸不受支持。')
  const bitmap=await createImageBitmap(file)
  try{
   const cv=document.createElement('canvas')
   cv.width=800;cv.height=1100
   const ctx=cv.getContext('2d',{willReadFrequently:true})
   ctx.drawImage(bitmap,0,0,800,1100)
   const reads=[132,172,211].map(y=>parse(ctx.getImageData(0,y,800,1).data))
   const result=reads.find(x=>x&&reads.filter(k=>k===x).length>=2)
   P.must(result&&result.startsWith(type+'-'),'未识别条码，请选择本工作台导出的完整 PNG '+label+'。')
   return result
  }finally{bitmap.close()}
 }
 return {widths,parse,decode,png,svg,bar,text,hr,exportPNG}
})()
