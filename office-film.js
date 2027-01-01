(()=>{
 const U=OfficeUI,O=OfficeBook,P=OfficeProduct,B=SeasonBook,A=OfficeArt
 const {one,all,e,btn,go,tag,ico,hint,actions,panel,grid,heading,label,input,select,area,form,row,empty,code,product,set,csv,page,command,submit,watch,step,toast,pane,dismiss,ask,post,selected}=U
 const {noStyle}=U

 const V=OfficeMedia,R=OfficeReel
 const status={ok:'已通过',pending:'待审核',revise:'需改稿',archived:'已失效'}
 const playButton=()=>btn('playCut',ico('play')+'预览','glass')
 let desk
 const asFilm=(c,v)=>({...c,d:v?.design||c.d})
 const slot=(c,p)=>':film:'+c.id+':'+p.seq
 function path(c,n){return 'media:'+c.id+(n?':'+n:'')}
 function draft(c,p){
  const raw=U.load(slot(c,p))
  if(!raw)return null
  try{
   const file=JSON.parse(raw)
   if(!P.keys(file,'proof ratio frames'))return null
   V.inspect(c,file,false)
   return file
  }catch{return null}
 }
 function player(c,f,editing=false){
  return `<div class="ofCinema ${editing?'edit':''}">
    <div class="ofMovie">
     <div class="ofMonitor" style="--ar:${V.dimensions(f).join('/')}">${f.frames.map((v,i)=>`<div class="ofShotCell">${R.art(c,f,i)}</div>`).join('')}<i></i></div>
    </div>
    <div class="ofPlayStrip">${playButton()}<input type="range" min="0" max="${V.duration(f)*100}" value="0" aria-label="预览位置"><code>0.0 / ${V.duration(f)} s</code></div>
  </div>`
 }
 function playback(host,f){
  const bar=one('.ofPlayStrip',host),ruler=one('input',bar),toggle=one('[data-of=playCut]',host),mark=one('code',bar),cells=all('.ofShotCell',host)
  let time=0,active=false,lastShot
  function draw(){
   const {i,progress}=R.shotAt(f,time)
   const calm=document.documentElement.hasAttribute('data-calm')
   for(const [n,cell] of cells.entries()){
    const weight=i===n?1:i+1===n&&!calm?R.mix(progress,f.frames[i].seconds):0
    cell.style.opacity=weight;cell.style.transform=i===n&&!calm?'scale('+R.stretch(progress)+')':''
   }
   if(lastShot!==i||!active){
    all('.ofShotRow button',host).forEach((el,n)=>el.classList.toggle('lit',i===n))
    lastShot=i
   }
   const duration=V.duration(f),text=time.toFixed(1)+' / '+duration+' s'
   if(mark.textContent!==text)mark.textContent=text
   if(+ruler.max!==duration*100-1)ruler.max=duration*100-1
   ruler.value=Math.round(time*100)
   return i
  }
  const clock=U.playbackClock(one('.ofMonitor',host),()=>active,dt=>{
   time=(time+Math.min(100,dt)/1000)%V.duration(f)
   draw()
  },{minFrame:16})
  function play(value){
   active=value
   clock.sync()
   toggle.innerHTML=value?Studio.icon('M8 5v14M16 5v14')+'暂停':ico('play')+'预览'
   host.classList.toggle('playing',value)
  }
  const seek=v=>{play(false);time=Math.max(0,Math.min(V.duration(f)-.01,v));return draw()}
  const show=i=>seek(f.frames.slice(0,i).reduce((n,v)=>n+v.seconds,0))
  const current=()=>R.shotAt(f,time).i
  toggle.toggleClip=()=>{play(!active);if(!active&&desk?.player===api)editAt(current(),false)}
  ruler.addEventListener('input',()=>{
   const i=seek(+ruler.value/100)
   if(desk?.player===api&&desk.editing)editAt(i,false)
  })
  const api={play,draw,seek,show,current,dispose:clock.dispose}
  draw()
  return api
 }
 command('playCut',(_,button)=>(button||one('[data-of=playCut]')).toggleClip())
 const stillLink=(c,store)=>{
  const v=V.present(c,store)
  if(!v)return ''
  return btn('watchCut:'+c.id+':'+store,ico('play')+'观看款式短片 · '+V.duration(v.film)+' 秒','ofListen')
 }
 U.filmLink=stillLink
 command('watchCut',([id,k])=>{
  const c=U.state.cards[id-1],v=V.present(c,+k)
  P.must(v,'该版短片未展示。')
  const box=pane(e(c.d.name),player(asFilm(c,v),v.film)+hint('款式与配色示意　/　本机模拟展播'),B.stores[+k][0]+'　·　F'+v.id)
  const clip=playback(box,v.film)
  U.onPaneClose(clip.dispose)
  clip.play(true)
 })
 function storyboard(c,f){
  return `<div class="ofShotRow">${f.frames.map((v,i)=>btn('editFrame:'+i,R.art(c,f,i)+`<span>0${i+1}　${v.seconds}s</span>`,'','aria-label="分镜 '+(i+1)+'，'+v.seconds+' 秒"')).join('')}</div>`
 }
 function frameForm(f,i){
  const v=f.frames[i]
  const scaler=(labelText,k,min,max)=>label(labelText,`<input type="range" name="${k}" min="${min}" max="${max}" value="${v[k]}">`,`<b data-pct="${k}">${v[k]}%</b>`)
  return panel('分镜 0'+(i+1),
   form('arrange',grid(select('画幅','ratio',V.ratios,f.ratio)+select('场景','look',A.backdrops.map(d=>d[0]),v.look))+
   grid(select('款式角度','back',['正面','背面'],Number(v.back))+select('停留时间','seconds',[1,2,3,4,5,6].map(n=>[n,n+' 秒']),v.seconds))+
   input('短片字幕','caption',v.caption,'','maxlength="19"')+
   `<div class="ofNudge">${scaler('主体大小','zoom',55,180)+scaler('水平','x',-32,32)+scaler('垂直','y',-27,27)}</div>`+
   actions(btn('centerCut','主体居中'),btn('resetCut','还原本镜','flat'))+
   '<div class="ofCutAlert"></div>','','compose'),
   actions(i>0?btn('swapFrame:-1',ico('prev')+'前移','flat'):'',i<2?btn('swapFrame:1','后移'+ico('next'),'flat'):''))
 }
 function history(c,p){
  const edit=c.sealed&&!c.production?.closed&&!c.production?.count&&V.latest(c)?.state!=='pending'
  const rows=c.cuts.slice().reverse().map(v=>row('go:'+path(c,v.id),'F'+v.id+'　'+V.ratios[v.film.ratio]+'　'+V.duration(v.film)+' 秒',
   '来源 #'+v.film.proof+'　'+e(v.note||v.film.frames[0].caption),tag(status[v.state],v.state==='ok'?'lime':'')))
  return panel('版次与来源',(p?row('proof:'+p.seq,'商品稿　#'+p.seq,e(p.art.title)):'')+
   (rows.join('')||hint('短片通过审核后，可提交到素材一致的渠道。')),edit&&c.cuts.length?go(path(c,'edit'),'再做一版 ↗','flat'):'')
 }
 function release(c,v){
  const {film:f,id}=v
  const script=panel('分镜脚本',f.frames.map((cut,i)=>row('editFrame:'+i,'0'+(i+1)+'　'+e(cut.caption),A.backdrops[cut.look][0]+'　·　'+(cut.back?'背面':'正面')+'　'+cut.seconds+' 秒',ico('play'))).join(''),tag(status[v.state]))
  if(v.state==='pending')return script+panel('主管复核',form('checkCut:'+c.id+':'+id,
   select('审核结论','pass',['通过，可提交展播','退回修改'],0)+area('审核意见 · 退回必填','note','',2,100)+
   hint('核对字幕、服装色款、主体裁切与商品资料。'),'确认复核'))
  if(v.state!=='ok')return script+hint(v.state==='archived'?'关联样衣已退回，此片仅保留记录。':'退回修改　'+e(v.note),true)
  const body=B.stores.map(([name],k)=>{
   const live=O.catalog(c,k),pending=V.waiting(c,k),show=live?.cut===v.id
   if(pending)return row('go:relay:'+c.id+':'+pending.id,name,e(pending.no),O.response[pending.state])
   if(show)return row('go:shop:'+c.id+':'+k,name,'正在展示 F'+id,'看店铺')
   if(live?.art!==f.proof||O.blocked(c))return row('go:content:'+c.id,name,!live?'待上架':O.blocked(c)?'请核对账期':'商品稿版本不符','核对')
   return row('placeCut:'+c.id+':'+id+':'+k,name,live.cut?'替换现有短片 F'+live.cut:'与在售商品同版','提交展播')
  }).join('')
  return script+panel('展播渠道',body+hint('仅本机模拟。回传成功后，在店铺展示本版短片。'))
 }
 function movieDesk(){
  const c=selected()||U.state.cards.find(v=>V.approved(v))||U.state.cards[0]
  if(!c)return noStyle()
  const p=V.approved(c),last=V.latest(c),dest=U.path[2],writable=p&&!c.production?.closed&&!c.production?.count&&last?.state!=='pending'
  const v=dest==='edit'&&writable?null:c.cuts[+dest-1]||last
  const f=v?v.film:writable?draft(c,p)||(last?.film.proof===p.seq?structuredClone(last.film):V.preset(c)):null
  const top=heading('款式短片'+(v?'　F'+v.id:''),code(c)+'　/　'+e(c.d.name),actions(go('content:'+c.id,'回上新素材','flat'),btn('chooseFilm','更换款批')))
  if(!f)return top+empty('请先通过上新文案复核，或在结转后继续。',go('content:'+c.id,'去准备素材','main'))
  const show=asFilm(c,v)
  desk={c,show,v,f,p,i:0,editing:!v,player:null}
  const media=`<div class="ofFilmLeft"><div class="ofFilmSticky">${player(show,f,!v)+storyboard(show,f)+
   actions(btn('shotSave',ico('save')+'当前帧 PNG'),R.webm()?btn('rollVideo',ico('save')+'静音 WebM'):'',btn('cutList','分镜表 ↓','flat'))}</div></div>`
  const form=v?release(c,v):
   `<div class="ofSettings">${frameForm(f,0)}</div>`+actions(btn('saveCut','暂存'),btn('sendCut','送主管审核 →','main'))+
   hint('拖动衣服调整位置，松手隐藏构图线。使用本机款式图生成，无声预览。')
  return top+`<div class="ofFilm">${media}<div class="ofStack">${form+history(c,p)}</div></div>`
 }
 function editAt(i,jump=true){
  const m=desk
  if(!m)return
  m.i=i
  if(jump)m.player.show(i)
  if(!m.editing)return
  one('.ofSettings').innerHTML=frameForm(m.f,i)
  alertCut()
 }
 function alertCut(){
  const el=one('.ofCutAlert')
  if(!el)return
  try{
   V.inspect(desk.c,desk.f)
   el.innerHTML=hint(V.dimensions(desk.f).join(' × ')+' px　·　共 '+V.duration(desk.f)+' 秒')
  }catch(error){el.innerHTML=hint(e(error.message),true)}
 }
 function redraw(){
  const {i,show,f,player}=desk
  one('.ofMonitor').style.setProperty('--ar',V.dimensions(f).join('/'))
  all('.ofShotCell').forEach((el,n)=>el.innerHTML=R.art(show,f,n))
  one('.ofShotRow').outerHTML=storyboard(show,f)
  player.show(i)
  alertCut()
 }
 function mountFilm(){
  const root=one('.ofFilm')
  if(!root)return
  const m=desk
  m.player=playback(root,m.f)
  const viewport=one('.ofMonitor',root)
  if(m.editing){
   let drag=null
   viewport.addEventListener('pointerdown',ev=>{
    if(ev.button!==0||drag)return
    ev.preventDefault()
    editAt(m.player.current())
    const {x,y}=m.f.frames[m.i]
    drag={left:ev.clientX,top:ev.clientY,x,y,id:ev.pointerId}
    viewport.setPointerCapture(ev.pointerId)
    viewport.classList.add('safe')
   })
   viewport.addEventListener('pointermove',ev=>{
    if(ev.pointerId!==drag?.id)return
    const box=viewport.getBoundingClientRect(),dx=(ev.clientX-drag.left)/box.width*100,dy=(ev.clientY-drag.top)/box.height*100
    const offset=(v,max)=>Math.round(Math.max(-max,Math.min(max,v)))
    set(one('.ofSettings form'),{x:offset(drag.x+dx,32),y:offset(drag.y+dy,27)})
   })
   const release=ev=>{
    if(ev.pointerId!==drag?.id)return
    drag=null
    viewport.classList.remove('safe')
   }
   for(const k of ['pointerup','pointercancel','lostpointercapture'])viewport.addEventListener(k,release)
  }else m.player.play(true)
  return ()=>{m.player.dispose();if(desk===m)desk=null}
 }
 page('media',movieDesk,mountFilm)
 command('chooseFilm',()=>pane('选款批',U.state.cards.map(c=>row('go:'+path(c),product(c),V.approved(c)?'可用上新稿 #'+V.approved(c).seq:'上新资料待准备')).join('')))
 command('editFrame',([i])=>editAt(+i))
 command('swapFrame',([a])=>{
  const {f,i}=desk
  const j=i+Number(a)
  ;[f.frames[j],f.frames[i]]=[f.frames[i],f.frames[j]]
  editAt(j);redraw()
 })
 command('centerCut',()=>set(one('.ofSettings form'),{x:0,y:0,zoom:96}))
 command('resetCut',()=>{
  desk.f.frames[desk.i]=V.preset(desk.c).frames[desk.i]
  editAt(desk.i);redraw()
 })
 watch('compose',(f,h)=>{
  if(!desk?.player)return
  const {i,f:doc}=desk
  doc.ratio=f.n('ratio')
  doc.frames[i]={back:!!f.n('back'),x:Number(f.v('x')),y:Number(f.v('y')),zoom:f.n('zoom'),look:f.n('look'),caption:f.v('caption'),seconds:f.n('seconds')}
  for(const el of all('[data-pct]',h))el.textContent=f.v(el.dataset.pct)+'%'
  redraw()
 })
 submit('arrange',()=>step('saveCut'))
 command('saveCut',()=>{
  const {c,f,p}=desk
  V.inspect(c,f,false)
  P.must(U.cache(slot(c,p),JSON.stringify(f)),'本页无法暂存，请检查空间。')
  toast('已暂存 3 个分镜。')
 })
 command('sendCut',()=>{
  const {c,f}=desk
  post('cut',f,c.id,path(c))
 })
 submit('checkCut',(f,[id,n])=>post('checkCut',{id:+n,pass:f.n('pass')===0,note:f.v('note')},+id,'media:'+id+':'+n))
 command('placeCut',([id,n,k])=>{
  const name=B.stores[k][0]
  ask('提交到'+name+'？',hint('在本机生成展播请求，收到成功回执后展示短片 F'+n+'。'),'提交展播',()=>{
   post('placeCut',{id:+n,store:+k},+id,s=>'relay:'+id+':'+s.cards[id-1].mail.length)
  })
 })
 command('shotSave',()=>R.still(desk.show,desk.f,desk.player.current()))
 command('cutList',()=>{
  const {f,show}=desk
  csv(R.fileName(show,f),[['镜号','秒数','字幕','画幅','场景','角度','大小 %','水平 %','垂直 %'],...f.frames.map((v,i)=>[i+1,v.seconds,v.caption,V.ratios[f.ratio],A.backdrops[v.look][0],v.back?'背面':'正面',v.zoom,v.x,v.y])])
 })
 command('rollVideo',async()=>{
  const m=desk,{show,f}=m
  m.player.play(false)
  const host=pane('导出无声短片',product(show)+hint('本机合成 '+V.duration(f)+' 秒 · 720 px 宽。请保持此页可见，关闭详情会取消。')+
   '<progress class="ofEncode" max="1" value="0" aria-label="短片导出进度"></progress>'+actions(btn('dismiss','取消导出')),'WEBM　/　不联网')
  const progress=one('progress',host),ok=()=>desk===m&&progress.isConnected&&U.root.open
  const controller=new AbortController()
  U.onPaneClose(()=>controller.abort())
  try{
   const result=await R.movie(show,f,ok,n=>progress.value=n,controller.signal)
   if(!ok())return
   dismiss()
   toast(result?'短片已生成，已发起下载。':'导出已中止，请保持窗口可见再试。',!result)
  }catch(err){
   if(ok())throw Error('此浏览器未能导出视频。可先导出 PNG 和分镜表。')
  }
 })
})()
