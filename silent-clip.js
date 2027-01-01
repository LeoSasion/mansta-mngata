// Silent WebM for both local editors. Preview speed and elapsed CPU time
// must not decide the duration of a shot. Prefer explicit VP8 timestamps.
const SilentClip=(()=>{
 const codecs=()=>typeof VideoEncoder==='function'&&typeof VideoFrame==='function'
 const recorderType=()=>typeof MediaRecorder!=='undefined'&&HTMLCanvasElement.prototype.captureStream&&
  ['video/webm;codecs=vp8','video/webm;codecs=vp9','video/webm'].find(t=>MediaRecorder.isTypeSupported(t))
 const supported=()=>!!(codecs()||recorderType())
 const tick=()=>new Promise(done=>setTimeout(done,0))
 // Minimal WebM: one VP8 video track, millisecond timecodes, no audio.
 // Byte lengths use EBML variable-length integers. Blob parts keep already
 // encoded packets out of the raw frame queue and avoid large string copies.
 function pack(width,height,fps,ms,frames){
  const bytes=n=>{
   const a=[]
   do{a.unshift(n%256);n=Math.floor(n/256)}while(n)
   return new Uint8Array(a)
  }
  const size=n=>{
   let mask=128
   while(n>=mask-1)mask*=128
   return bytes(mask+n)
  }
  const elem=(id,...data)=>{
   const body=new Blob(data.map(x=>typeof x==='number'?bytes(x):x))
   return new Blob([bytes(id),size(body.size),body])
  }
  const header=elem(0x1a45dfa3,elem(0x4286,1),elem(0x42f7,1),elem(0x42f2,4),elem(0x42f3,8),
    elem(0x4282,'webm'),elem(0x4287,2),elem(0x4285,2))
  const duration=new DataView(new ArrayBuffer(8))
  duration.setFloat64(0,ms)
  const info=elem(0x1549a966,elem(0x2ad7b1,1000000),elem(0x4489,duration),elem(0x4d80,'MNGATA'),elem(0x5741,'MNGATA'))
  const tracks=elem(0x1654ae6b,elem(0xae,elem(0xd7,1),elem(0x73c5,1),elem(0x83,1),elem(0x9c,0),
    elem(0x86,'V_VP8'),elem(0x23e383,Math.round(1e9/fps)),elem(0xe0,elem(0xb0,width),elem(0xba,height))))
  const parts=[info,tracks],cues=[]
  let pos=info.size+tracks.size,base=0,blocks=[]
  function flush(){
   const cluster=elem(0x1f43b675,elem(0xe7,base),...blocks)
   cues.push(elem(0xbb,elem(0xb3,base),elem(0xb7,elem(0xf7,1),elem(0xf1,pos))))
   parts.push(cluster);pos+=cluster.size;blocks=[]
  }
  for(const f of frames){
   if(f.key&&blocks.length){flush();base=f.at}
   const offset=f.at-base
   if(offset<0||offset>32767)throw Error('镜头超出时长范围。')
   blocks.push(elem(0xa3,new Uint8Array([0x81,offset>>8,offset&255,f.key?128:0]),f.data))
  }
  flush()
  return new Blob([header,elem(0x18538067,...parts,elem(0x1c53bb6b,...cues))],{type:'video/webm'})
 }
 async function encode(canvas,seconds,fps,paint,alive,config,signal){
  const frames=[],count=Math.ceil(seconds*fps)
  let error
  const encoder=new VideoEncoder({
   error:e=>error=e,
   output:part=>{
    const data=new Uint8Array(part.byteLength)
    part.copyTo(data)
    frames.push({at:Math.round(part.timestamp/1000),key:part.type==='key',data})
   }
  })
  const close=()=>{if(encoder.state!=='closed')encoder.close()}
  signal?.addEventListener('abort',close,{once:true})
  try{
   if(!alive())return null
   encoder.configure(config)
   for(let i=0;i<count;i++){
    if(!alive())return null
    if(error)throw error
    paint(i/fps)
    const timestamp=Math.round(1e6*i/fps)
    const frame=new VideoFrame(canvas,{timestamp,duration:Math.round(1e6*(i+1)/fps)-timestamp})
    try{encoder.encode(frame,{keyFrame:i%(2*fps)===0})}
    finally{frame.close()}
    // Bound the pending GPU/CPU surfaces and remain responsive to Cancel.
    if(encoder.encodeQueueSize>=4)await encoder.flush()
    if(i%4===0)await tick()
   }
   await encoder.flush()
   if(error)throw error
   if(!alive())return null
   if(!frames[0]?.key||frames.length!==count||frames.some((f,i)=>!f.data.length||f.at!==Math.round(1000*i/fps))){
    throw Error('分镜没有完整编码。')
   }
   return pack(canvas.width,canvas.height,fps,Math.round(seconds*1000),frames)
  }finally{
   signal?.removeEventListener('abort',close)
   close()
  }
 }
 // Compatibility path for browsers without timestamped VP8 encoding.
 async function record(canvas,seconds,fps,paint,alive){
  const mimeType=recorderType()
  if(!mimeType)throw Error('此浏览器不支持本地 WebM。')
  paint(0)
  const stream=canvas.captureStream(fps),[track]=stream.getVideoTracks()
  let recorder,timer
  try{
   recorder=new MediaRecorder(stream,{mimeType,videoBitsPerSecond:3600000})
   const chunks=[]
   let finished=false
   const blob=await new Promise((resolve,reject)=>{
    recorder.ondataavailable=e=>{if(e.data.size)chunks.push(e.data)}
    recorder.onstop=()=>resolve(new Blob(chunks,{type:'video/webm'}))
    recorder.onerror=e=>reject(e.error||Error('浏览器未能完成录制。'))
    const start=performance.now()
    recorder.start(400)
    function draw(){
     const t=(performance.now()-start)/1000
     if(!alive()||t>=seconds||recorder.state==='inactive'){
      finished=t>=seconds
      if(recorder.state!=='inactive')recorder.stop()
      return
     }
     try{paint(t,true);track.requestFrame?.()}
     catch(error){reject(error);return}
     timer=setTimeout(draw,1000/fps)
    }
    draw()
   })
   if(!alive())return null
   if(!finished||blob.size<1024)throw Error('未获得完整分镜。')
   // Some recorders return only a header. Verify that the actual browser
   // can decode a first frame at the requested size before offering a file.
   const v=document.createElement('video'),url=URL.createObjectURL(blob)
   let timeout
   try{
    await new Promise((ok,fail)=>{
     timeout=setTimeout(()=>fail(Error('预检超时。')),8000)
     v.onerror=()=>fail(Error('导出文件无法播放。'))
     v.onloadeddata=ok
     v.muted=true;v.preload='auto';v.src=url
    })
    if(v.videoWidth!==canvas.width||v.videoHeight!==canvas.height)throw Error('画幅不符。')
   }finally{
    clearTimeout(timeout)
    v.removeAttribute('src');v.load();URL.revokeObjectURL(url)
   }
   return alive()?blob:null
  }finally{
   clearTimeout(timer)
   if(recorder&&recorder.state!=='inactive')recorder.stop()
   for(const t of stream.getTracks())t.stop()
  }
 }
 async function render(canvas,seconds,paint,active,fps=24,signal){
  let hidden=document.hidden
  const check=()=>{if(document.hidden)hidden=true}
  const alive=()=>!hidden&&!signal?.aborted&&active()
  document.addEventListener('visibilitychange',check)
  try{
   if(!alive())return null
   const config={codec:'vp8',width:canvas.width,height:canvas.height,bitrate:3600000,framerate:fps,latencyMode:'quality'}
   if(codecs()&&await VideoEncoder.isConfigSupported(config).then(r=>r.supported,()=>false)){
    try{return await encode(canvas,seconds,fps,paint,alive,config,signal)}
    catch(error){
     if(!alive())return null
     if(!recorderType())throw error
    }
   }
   return alive()?await record(canvas,seconds,fps,paint,alive):null
  }finally{document.removeEventListener('visibilitychange',check)}
 }
 return {supported,render}
})()
