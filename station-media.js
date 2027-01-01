// Browser-only artwork and silent cut review. No upload service or remote fonts.
const StationMedia=(()=>{
 const {btn,e,paint}=StationVisual,B=StationBook
 const pad=n=>String(n).padStart(2,'0'),canvas=()=>document.createElement('canvas')
 function save(blob,name){
  if(!blob||!blob.size)throw Error('成品为空，未下载。')
  Studio.saveBlob(name,blob)
 }
 const bytes=s=>new TextEncoder().encode(s)
 // ZIP method 0 keeps the PNG bytes unchanged. Only the fixed, generated
 // names in the small artwork set are used here.
 const table=Uint32Array.from({length:256},(_,i)=>{
  for(let n=0;n<8;n++)i=i&1?(i>>>1)^0xedb88320:i>>>1
  return i>>>0
 })
 function crc(data){
  let v=-1
  for(const c of data)v=table[(v^c)&255]^(v>>>8)
  return (v^-1)>>>0
 }
 function zip(files){
  function header(len,values){
   const out=new Uint8Array(len),v=new DataView(out.buffer)
   for(const [key,value] of values)if(key<0)v.setUint16(-key,value,true);else v.setUint32(key,value,true)
   return out
  }
  const body=[],directory=[]
  let offset=0,dir=0
  const d=new Date(),stamp=(d.getFullYear()-1980)*512+(d.getMonth()+1)*32+d.getDate()
  for(const [filename,data,check=crc(data)] of files){
   const name=bytes(filename),n=data.size??data.length
   const start=header(30,[[0,0x04034b50],[-4,20],[-6,0x800],[-12,stamp],[14,check],[18,n],[22,n],[-26,name.length]])
   const index=header(46,[[0,0x02014b50],[-4,20],[-6,20],[-8,0x800],[-14,stamp],[16,check],[20,n],[24,n],[-28,name.length],[42,offset]])
   body.push(start,name,data)
   directory.push(index,name)
   offset+=start.length+name.length+n
   dir+=index.length+name.length
  }
  const end=header(22,[[0,0x06054b50],[-8,files.length],[-10,files.length],[12,dir],[16,offset]])
  return new Blob([...body,...directory,end],{type:'application/zip'})
 }
 const waitFrame=()=>new Promise(resolve=>requestAnimationFrame(resolve))
 function clearFrames(frames){
  for(const c of frames)c.width=c.height=0
 }
 function artSet(w){
  const {x,art,id}=w,scene=x.scene??0,look=x.look??0
  const views=id==='07-06'?['盘扣','刺绣','领口']:id==='07-04'?['全景','标准','近景']:['正面','侧面','背面']
  const sets=[
   ['全渠道画幅',...['1:1','3:4','9:16'].map((label,ratio)=>({label,x:{ratio}}))],
   ['多视角',...views.map((label,look)=>({label,x:{look}}))],
   ['光影对照',...(['07-06','07-04'].includes(id)?['原色','暖白','冷灰']:['展厅','长廊','秀台']).map((label,scene)=>({label,x:{scene}}))],
   ['组合素材',{label:'橱窗',x:{look,scene,ratio:0}},{label:'商品页',x:{look:0,scene,ratio:1}},{label:'竖屏',x:{scene:(scene+1)%3,look:2,ratio:2}},{label:'近景',x:{look:1,scene,ratio:1}}]
  ]
  return sets.map(([name,...list])=>[name,list.map(item=>({label:item.label,x:{...x,...item.x},art}))])
 }
 function variants(w,api){
  const t=B.all.get(w.id),sets=artSet(w)
  let prepared=false,selected=t.id==='07-02'?3:t.id==='07-06'?1:t.id==='07-09'?2:0,revision=0
  const sub=api.open('批量校样',`<div class="wvPager">${sets.map(([k],i)=>btn('assets:'+i,k,i===selected)).join('')}</div>
   <div class="wmGallery"></div><div class="wsConfirm"><small class="wmCount"></small>${btn('pack','导出选中素材 ↓',false,'class="wsMain"')}</div>`,'wide')
  const gallery=sub.querySelector('.wmGallery'),count=sub.querySelector('.wmCount'),out=sub.querySelector('[data-ws=pack]')
  const tabs=[...sub.querySelectorAll('[data-ws^="assets:"]')]
  const marks=()=>[...gallery.querySelectorAll('input:checked')].map(el=>+el.value)
  function update(){
   const n=marks().length
   out.disabled=!prepared||!n
   count.textContent='已选 '+n+' 张　/　PNG 与构图参数'
  }
  const release=()=>clearFrames(gallery.querySelectorAll('canvas'))
  sub.addEventListener('close',()=>{revision++;release()},{once:true})
  async function render(){
   release()
   const run=++revision,items=sets[selected][1]
   tabs.forEach((b,i)=>b.setAttribute('aria-pressed',i===selected))
   prepared=false
   gallery.innerHTML=items.map(({label,x},i)=>`<div><canvas></canvas><label><input type="checkbox" value="${i}" checked>${label}　${sizes[x.ratio]}</label>
    ${api.editable?btn('recipe:'+i,'采用构图 ↗'):''}</div>`).join('')
   gallery.style.setProperty('--count',items.length)
   gallery.onchange=update
   out.disabled=true
   for(const [i,item] of items.entries()){
    await waitFrame()
    if(!sub.open||run!==revision)return
    const c=gallery.children[i].querySelector('canvas')
    if(!paint(c,t,item.x,item.art,devicePixelRatio>1.5?540:360))throw Error('请先确认本机素材已经载入。')
   }
   prepared=true;update()
  }
  async function write(){
   if(!prepared||out.disabled)return
   const run=revision,indices=marks(),files=[],log=[]
   const items=sets[selected][1]
   out.disabled=true;tabs.forEach(b=>b.disabled=true)
   gallery.inert=true
   try{
    for(const [j,i] of indices.entries()){
     // Reconstruct the selected recipe at full resolution, one file at a time.
     const item=items[i],c=canvas()
     if(!paint(c,t,item.x,item.art))throw Error('请先确认本机素材已经载入。')
     count.textContent='正在导出　'+(j+1)+' / '+indices.length
     const name='YW01-'+pad(i+1)+'-'+c.width+'x'+c.height+'.png'
     const blob=await Studio.encodeTemp(c)
     if(!blob)throw Error('此浏览器不能导出校样。')
     if(!sub.open||run!==revision)return
     // Keep PNGs as Blob parts. Only one image at a time needs a byte view.
     const check=crc(new Uint8Array(await blob.arrayBuffer()))
     if(!sub.open||run!==revision)return
     files.push([name,blob,check])
     log.push({file:name,caption:item.label,input:item.x,layout:item.art})
    }
    files.push(['YW01-recipes.json',bytes(JSON.stringify({id:t.id,style:'YW-01',simulation:true,items:log},null,2))])
    if(sub.open)save(zip(files),'YW01-'+t.id+'-素材包.zip')
    count.textContent='已导出 '+indices.length+' 张与参数'
   }finally{
    StationVisual.release()
    gallery.inert=false;out.disabled=!marks().length;tabs.forEach(b=>b.disabled=false)
   }
  }
  function fail(err){api.fail(Error(err.name==='SecurityError'?'请使用单文件经营版导出。':err.message))}
  sub.addEventListener('click',ev=>{
   const b=ev.target.closest('[data-ws]')
   if(!b||b.dataset.ws==='dismiss')return
   ev.stopPropagation()
   const [key,n]=b.dataset.ws.split(':')
   if(key==='assets'){selected=+n;render().catch(fail)}
   if(key==='recipe'){sub.close();api.change(sets[selected][1][+n].x)}
   if(key==='pack')write().catch(fail)
  })
  render().catch(fail)
 }

 const isFilm=id=>id==='07-07'||id==='07-01'
 function snapshot(){
  const cuts=Studio.shots.map(({seconds,caption})=>({seconds,caption:caption.slice(0,24).replace(/[\n\r]/g,' ')}))
  return {cuts,scene:settings.scene,format:Studio.clip.vertical?0:1}
 }
 // Local stills and the silent export share the SRT timeline.
 function makeShots(w){
  const shots=(w.art.reel||snapshot()).cuts.map((o,i)=>({key:i,name:Studio.shots[i].name,...o,offset:0,length:o.seconds}))
  const {x,id}=w
  if(id==='02-07'){
   const cut=x.end-x.start
   return [{...shots[2],caption:'三副同色盘扣',seconds:cut,offset:0,length:cut}]
  }
  if(id==='07-07'){
   if(x.start!==shots[0].seconds+shots[1].seconds){
    shots[0].seconds=Math.floor(x.start/2);shots[1].seconds=x.start-shots[0].seconds
    for(const o of shots.slice(0,2))o.length=o.seconds
   }
   const target=shots[2]
   target.seconds=5
   target.offset=x.cue-x.start
   target.length=x.duration
  }
  return shots.filter(o=>o.seconds>0)
 }
 function srt(time){
  const ms=Math.round(time*1000)
  return '00:'+pad(Math.floor(ms/60000))+':'+pad(Math.floor(ms/1000)%60)+','+String(ms%1000).padStart(3,'0')
 }
 function subtitle(shots){
  let time=0,index=0
  return shots.map(o=>{
   const at=time+o.offset;time+=o.seconds
   if(!o.caption.trim())return ''
   return [String(++index),srt(at)+' --> '+srt(at+o.length),o.caption.trim()].join('\n')
  }).filter(Boolean).join('\n\n')+'\n'
 }
 function movie(w,api){
  const reel=w.art.reel||snapshot(),canEdit=api.editable&&isFilm(w.id)
  w.art.reel=reel
  let format=reel.format
  const sub=api.open('静音样片　/　YW–01',`<div class="wmMovie">
   <div><div class="wmScreen"><canvas aria-label="静音预览"></canvas></div>
   <div class="wmTransport">${btn('play','播放 ▷')}<input type="range" value="0" step=".05" min="0" aria-label="预览进度"><output></output></div></div>
   <div><div class="wvPager">${btn('format:0','9:16',!format)}${btn('format:1','16:9',!!format)}</div><div class="wmCuts"></div>
    ${canEdit?`<label class="wmCaption">当前字幕<input type="text" maxlength="24"></label>`:''}
    <p class="wmStatus" role="status"></p><div class="wvPager">${canEdit?btn('keep-cut','保存分镜'):''}${btn('subtitles','字幕 ↓')}${btn('webm','生成样片 ↓',false,'class="wsMain"')}</div></div>
   </div>`,'wide')
  const get=k=>sub.querySelector(k)
  const dest=get('canvas'),ctx=dest.getContext('2d',{alpha:false,willReadFrequently:true}),status=get('.wmStatus'),track=get('input'),output=get('output')
  const go=get('[data-ws=play]'),out=get('[data-ws=webm]')
  const editor=get('.wmCaption input'),film=makeShots(w),time=()=>film.reduce((n,o)=>n+o.seconds,0)
  const start=i=>film.slice(0,i).reduce((n,o)=>n+o.seconds,0)
  const size=[720,1280]
  let position=0,record=null,playing=false,raf,then,idx=-1,runId=0,frames=[]
  let shown=-1,caption=''
  function display(force=false){
   if(!frames.length)return
   const active=film.findIndex((_,j)=>position<start(j+1)),i=active<0?film.length-1:active,shot=film[i]
   if(i!==idx){
    idx=i
    if(editor)editor.value=shot.caption
    get('.wmCuts').querySelectorAll('button').forEach((b,j)=>b.setAttribute('aria-pressed',i===j))
   }
   const width=dest.width,height=dest.height,at=position-start(i)
   const next=at>=shot.offset&&at<shot.offset+shot.length?shot.caption:''
   track.value=position
   const stamp=position.toFixed(1)+' / '+time()+'s'
   if(output.textContent!==stamp)output.textContent=stamp
   // The preview is a series of stills. Only the encoder needs a constant
   // frame cadence when neither the picture nor the subtitle has changed.
   if(!force&&shown===i&&caption===next)return
   shown=i;caption=next
   ctx.drawImage(frames[i],0,0,width,height)
   const band=ctx.createLinearGradient(0,.61*height,0,height)
   band.addColorStop(0,'#020b1600');band.addColorStop(1,'#010814df')
   ctx.fillStyle=band;ctx.fillRect(0,.61*height,width,.39*height)
   ctx.fillStyle='#fff';ctx.textAlign='center';ctx.textBaseline='alphabetic'
   if(caption){
    ctx.font='bold '+(format?40:39)+'px "Microsoft YaHei", sans-serif'
    ctx.fillText(caption,width/2,height*.86,width*.89)
   }
   ctx.font='bold 18px Arial';ctx.fillStyle='#e7ff32'
   ctx.fillText('M N G A T A     /     Y W – 0 1      '+pad(i+1),width/2,height*.92)
  }
  function stop(){
   cancelAnimationFrame(raf);playing=false;go.textContent='播放 ▷'
  }
  function finish(abort=false){
   stop()
   if(record&&abort){
    record.abort()
    status.textContent='本次录制已停止，可重新生成。'
   }
  }
  function play(){
   if(!frames.length)return
   if(position>=time())position=0
   playing=true;go.textContent='暂停 Ⅱ';then=performance.now()
   display()
   function next(now){
    if(!playing||!sub.open)return
    if(now-then>=1000/24||now-then>=1000*(time()-position)){
     position=Math.min(time(),position+(now-then)/1000)
     then=now;display()
     if(position>=time()){finish();return}
    }
    raf=requestAnimationFrame(next)
   }
   raf=requestAnimationFrame(next)
  }
  function idle(on){
   for(const b of sub.querySelectorAll('button:not(.wsX),input'))b.disabled=!on
   out.disabled=false
  }
  async function encode(){
   if(record){finish(true);return}
   if(!frames.length||!checkCuts())return
   if(!SilentClip.supported()){
    status.textContent='此浏览器不能导出 WebM，请先下载字幕。'
    return
   }
   stop()
   record=new AbortController()
   idle(false)
   out.textContent='取消生成'
   status.textContent='正在本机逐镜合成，请保持此页可见。'
   try{
    const clip=await SilentClip.render(dest,time(),(t,force)=>{position=t;display(force)},()=>sub.open,10,record.signal)
    if(!sub.open)return
    if(!clip||record.signal.aborted){status.textContent='本次录制已停止，可重新生成。';return}
    position=time();display()
    save(clip,'YW01-'+w.id+'-'+dest.width+'x'+dest.height+'.webm')
    status.textContent='已导出静音样片，可独立下载同轴字幕。'
   }catch{
    if(sub.open)status.textContent='未能生成完整样片，可重试或先下载字幕。'
   }finally{
    record=null
    if(sub.open){idle(true);out.textContent='生成样片 ↓'}
   }
  }
  function visibility(){if(document.hidden)finish(true)}
  document.addEventListener('visibilitychange',visibility)
  function release(){
   ++runId
   clearFrames(frames)
   frames=[]
   idx=shown=-1
  }
  sub.addEventListener('close',()=>{
   finish(true)
   document.removeEventListener('visibilitychange',visibility)
   release()
   dest.width=dest.height=0
  },{once:true})
  async function ready(){
   stop();release()
   const token=runId
   dest.width=size[format];dest.height=size[1-format]
   track.max=time();out.disabled=true
   status.textContent='载入本机画面…'
   const images=[]
   const still=canvas()
   for(const shot of film){
    await waitFrame()
    if(!sub.open||runId!==token){clearFrames(images);still.width=still.height=0;return}
    const c=canvas();c.width=dest.width;c.height=dest.height
    const p=c.getContext('2d'),aspect=c.width/c.height
    if(shot.key===2||shot.key===3){
     const span=616,sw=Math.min(span,span*aspect),sh=Math.min(span,span/aspect)
     p.drawImage(demoImages.sheet,(shot.key===2?313:940)-sw/2,313-sh/2,sw,sh,0,0,c.width,c.height)
    }else{
     draw(still,{...settings,scene:reel.scene,look:shot.key===4?2:shot.key,shift:50,zoom:100,ratio:1},false,false,16/9)
     const sw=Math.min(still.width,still.height*aspect),sh=sw/aspect
     p.drawImage(still,(still.width-sw)/2,(still.height-sh)/2,sw,sh,0,0,c.width,c.height)
    }
    images.push(c)
   }
   still.width=still.height=0
   frames=images
   out.disabled=false
   display()
   status.textContent=film.length+' 镜　·　'+time()+' 秒　·　静帧与字幕，无声音'
  }
  get('.wmCuts').innerHTML=film.map((o,i)=>btn('shot:'+i,`<small>${pad(i+1)}　/　${o.name}　${o.seconds}s</small><span>${e(o.caption)||'无字幕'}</span>`)).join('')
  function checkCuts(){
   const bad=film.findIndex(o=>B.riskText(o.caption))
   if(bad<0)return true
   stop();position=start(bad);display()
   status.textContent='第 '+(bad+1)+' 镜含未核实表述，请修改字幕。'
   editor?.focus()
   return false
  }
  if(editor){
   editor.onfocus=stop
   editor.oninput=()=>{
    if(idx<0)return
    const s=editor.value,o=film[idx]
    o.caption=reel.cuts[o.key].caption=s
    get('.wmCuts').children[idx].querySelector('span').textContent=s||'无字幕'
    display()
    status.textContent='保存分镜后，本次修改将随协作单交接。'
   }
  }
  track.oninput=()=>{stop();position=+track.value;display()}
  sub.addEventListener('click',ev=>{
   const b=ev.target.closest('button[data-ws]')
   if(!b||b.dataset.ws==='dismiss')return
   ev.stopPropagation()
   const [key,n]=b.dataset.ws.split(':')
   if(key==='play'){if(playing)stop();else play()}
   if(key==='webm')encode()
   if(key==='shot'){stop();position=start(+n);display()}
   if(key==='format'){
    format=reel.format=+n
    for(const item of sub.querySelectorAll('[data-ws^="format:"]'))item.setAttribute('aria-pressed',item===b)
    ready().catch(api.fail)
   }
   if(key==='keep-cut'&&canEdit){
    if(!checkCuts())return
    sub.close();api.saveReel(reel)
   }
   if(key==='subtitles'&&checkCuts()){
    const lines=subtitle(film)
    if(!lines.trim()){status.textContent='当前镜头没有字幕，请回分镜台补齐。';return}
    Studio.download('YW01-'+w.id+'.srt',lines)
   }
  })
  ready().catch(api.fail)
 }
 return {movie,variants,isFilm,snapshot}
})()
