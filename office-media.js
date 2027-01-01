// Local, silent look-book. A version references a specific approved copy.
// The remote-looking "publish" button writes to the simulated outbox only.
const OfficeMedia=(()=>{
 const P=OfficeProduct,B=SeasonBook,{must,text}=P
 const signature={cut:[4,'proof ratio frames'],checkCut:[1,'id pass note'],placeCut:[4,'id store']}
 const sizes=[[1080,1440],[1080,1080],[1080,1920]]
 const ratios=['3:4','1:1','9:16']
 const dimensions=f=>sizes[f.ratio]
 const duration=film=>B.sum(film.frames.map(v=>v.seconds))
 const approved=c=>c.proofs.findLast(v=>v.state==='ok')
 const latest=c=>c.cuts.at(-1)
 const present=(c,k)=>c.cuts.find(v=>v.id===OfficeBook.catalog(c,k)?.cut)
 const waiting=(c,k)=>OfficeBook.opened(c).find(m=>m.type==='展播'&&m.doc===k)
 function preset(c){
  const p=approved(c),d=c.d
  if(!p)return null
  const frame=(back,x,y,zoom,look,caption,seconds)=>({back,x,y,zoom,look,caption,seconds})
  return {proof:p.seq,ratio:0,frames:[
   frame(false,0,0,96,p.art.look,p.art.tagline.slice(0,17),3),
   frame(false,-3,6,132,(p.art.look+1)%3,P.necks[d.neck]+'搭配'+P.fronts[d.front],2),
   frame(true,0,0,95,p.art.look,P.colors[d.tone][0]+'　/　'+P.fabrics[d.fabric][0],3)
  ]}
 }
 function inspect(c,film,publish=true){
  const p=approved(c)
  must(p&&p.seq===film.proof,'上新稿已变化，请重新制作。')
  must(B.int(film.ratio,0,2)&&Array.isArray(film.frames)&&film.frames.length===3,'每段短片使用三个分镜。')
  for(const [i,f] of film.frames.entries()){
   must(P.keys(f,'back x y zoom look caption seconds')&&typeof f.back==='boolean'&&B.int(f.x,-32,32)&&B.int(f.y,-27,27)&&
    B.int(f.zoom,55,180)&&B.int(f.look,0,2)&&B.int(f.seconds,1,6),'分镜 '+(i+1)+' 的位置、缩放或时长超出范围。')
   if(!publish)continue
   must(text(f.caption,19,2),'分镜 '+(i+1)+' 需要 2 至 19 字的单行字幕。')
   const risk=OfficeBook.issues(c.d,{...p.art,tagline:f.caption})
   must(!risk.length,'分镜 '+(i+1)+'　'+risk[0])
  }
 }
 function apply(c,e,send){
  const {op,d,seq}=e
  must(c.sealed&&!c.production?.closed&&!c.production?.count,'请先封样。已封账时请先结转。')
  const prior=latest(c)
  if(op==='cut'){
   inspect(c,d)
   must(prior?.state!=='pending','请先处理送审中的分镜。')
   must(!prior||!B.same(prior.film,d),'分镜与上一版相同，请修改后重试。')
   const id=c.cuts.length+1
   c.cuts.push({id,seq,state:'pending',film:d,design:c.d})
   return ['短片送审 F'+id,ratios[d.ratio]+' · 3 个分镜 · '+duration(d)+' 秒']
  }
  const v=c.cuts[d.id-1]
  must(B.int(d.id,1,c.cuts.length)&&v,'请选择短片版本。')
  if(op==='checkCut'){
   must(v.state==='pending'&&typeof d.pass==='boolean'&&text(d.note,100,d.pass?0:2),'请核对审核状态，退回时填写原因。')
   if(d.pass)inspect(c,v.film)
   Object.assign(v,{state:d.pass?'ok':'revise',result:seq,note:d.note})
   return ['短片 F'+v.id+(d.pass?'　复核通过':'　退回修改'),d.note||'字幕、构图与商品资料一致']
  }
  const k=d.store,f=OfficeBook.catalog(c,k)
  must(v.state==='ok'&&B.int(k,0,2)&&f&&v.film.proof===f.art,'请选用和渠道素材同版的已审短片。')
  must(!waiting(c,k)&&f.cut!==v.id,'同渠道正在回传或已展示此版。')
  const ref='VC-'+P.pad(c.id,3)+'-'+P.pad(d.id)+'-'+(k+1)
  send(c,'展播',k,ref,seq,B.stores[k][0]+' · 短片 F'+d.id)
  c.mail.at(-1).cut=v.id
  return ['申请渠道展播',ref+'　'+B.stores[k][0]]
 }
 function confirm(c,m){
  const target=OfficeBook.catalog(c,m.doc),v=c.cuts[m.cut-1]
  must(target&&v.film.proof===target.art,'请核对短片对应的渠道素材。')
  target.cut=m.cut
 }
 return {signature,apply,preset,inspect,latest,approved,present,waiting,confirm,ratios,dimensions,duration}
})()
