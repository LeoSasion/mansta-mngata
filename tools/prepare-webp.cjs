const sharp=require('sharp'),fs=require('node:fs')
const names=['scenes','factory','studio','stage','sheet','model','rooms']
;(async()=>{
 fs.mkdirSync('docs',{recursive:true})
 for(const name of names){
  const png=sharp(name+'.png')
  const buf=await png.webp({lossless:true,effort:4}).toBuffer()
  const pixels=async im=>im.ensureAlpha().raw().toBuffer({resolveWithObject:true})
  const a=await pixels(png),b=await pixels(sharp(buf))
  if(a.info.width!==b.info.width||a.info.height!==b.info.height)throw Error(name)
  let errors=0,invisible=0
  for(let i=0;i<a.data.length;i+=4){
   const equal=a.data.readUInt32LE(i)===b.data.readUInt32LE(i)
   if(!equal){if(!a.data[i+3]&&!b.data[i+3])invisible++;else errors++}
  }
  console.log(name,buf.length,'visible changes:',errors,'fully transparent differences:',invisible)
  if(errors)throw Error(name+' decoded incorrectly')
  fs.writeFileSync('docs/'+name+'.webp',buf)
 }
})().catch(e=>{console.error(e);process.exit(1)})
