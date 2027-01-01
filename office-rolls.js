// Trace actual package evidence. Missing marks stay visible even when a
// single roll or a dye lot is selected. Nothing here releases stock.
;(()=>{
 const U=OfficeUI,O=OfficeBook,B=SeasonBook,A=OfficeOrigin,M=OfficeMaking,Q=OfficeQuality
 const {btn,go,e,one,all,ico,heading,actions,hint,tag,title,panel,row,code,sizes}=U
 const sample=()=>U.fresh()?btn('newScene:fabric','体验三卷追单','main'):'<a href="#office/start/fabric" target="_blank" rel="noopener" class="ofBtn">新页体验三卷追单 ↗</a>'
 const ref=(c,r)=>O.refOf(c,r.o.id)
 const status=r=>r.exchange?'换码补发':r.b.state==='held'?'待发':r.b.state==='signed'?'签收':'已发'
 const notes=['工票领料全部在查询范围内。','同扎还有其他来源，无法逐件区分。','缺工票、缺缸号或为换码补发。','有工票，领料在本次查询范围外。']
 let model
 function map(a,r){
  const {c}=a
  const names=r.t.parts.filter(p=>a.scope.some(v=>v.seq===p.seq))
  const src=names[0]
  const node=(i,action,icon,kind,number,sub)=>'<div class="oorNode"><button type="button" data-of="'+e(action)+'"><span>'+ico(icon)+'<small>0'+i+'　'+kind+'</small></span><b>'+e(number)+'</b><small>'+e(sub)+'</small></button>'+
   (i===4?'':'<i aria-hidden="true"><u></u></i>')+'</div>'
  return node(1,'proof:'+src.seq,'layers','到料',src.roll,names.length>1?'另有 '+(names.length-1)+' 卷同缸':a.lot||'未录缸号')+
   node(2,'go:floor:'+c.id+':'+r.t.no,'factory','裁剪',r.t.serial,r.t.parts.length+' 卷 · '+sizes[r.sku]+' 码 '+r.t.qty+' 件')+
   node(3,'go:ship:'+c.id+':'+r.o.id+':'+r.at,'pack','包裹',B.depots[r.at],status(r)+' · 绑定 '+r.qty+' 件')+
   node(4,'go:cause:'+c.id+':'+r.o.id,'file','订单',ref(c,r),OfficeVoice.get(c,r.o.id)?'有顾客评价':'原单 '+r.o.n+' 件')
 }
 function diagram(a,focus){
  const r=focus||a.paths[0]
  if(!r)return panel('来源核对',hint(!a.ties.length?'该范围暂未关联裁剪扎单。':'工票还没有绑定包裹。请按实际拣货记录核对。')+
   actions(go('making:'+a.c.id+':cloth','验布记录'),go('floor:'+a.c.id,'查工票'),a.c.production?go('ship:'+a.c.id,'核对包裹'):''),tag(a.scope.length+' 卷'))
  const parts=a.paths.map((v,i)=>'<button data-of="orPath:'+v.m.seq+'" type="button" aria-pressed="'+(v===focus)+'" class="'+(v===r?'current':'')+'">'+ref(a.c,v)+' · '+v.qty+' 件</button>').join('')
  return '<section class="oorVisual"><div class="oorLine">'+map(a,r)+'</div><div class="oorDetail"><div class="oorChoices">'+parts+'</div>'+
   '<span class="oorText">'+A.name(r.kind)+' · '+sizes[r.sku]+' 码</span>'+btn('orAll','轮播路径','flat',focus?'':'hidden')+'</div></section>'
 }
 function facts(a){
  return '<div class="oorFacts">'+A.keys.map((k,i)=>'<button type="button" data-of="orFilter:'+k+'" aria-pressed="false"'+(a.amount[k]?'':' disabled')+'><span>'+A.name(k)+'</span><b>'+a.amount[k]+'<small> 件</small></b></button>').join('')+'</div>'
 }
 function line(c,r){
  const {o,exchange,b,at,sku,qty,m,t}=r,id=c.id+':'+o.id
  const src=t?t.parts.map(p=>p.roll).join(' / '):exchange?exchange.ref+' · 补发未绑扎号':b.state==='held'?'待核对工票':'原包无绑定'
  const link=exchange?'order:'+id:'ship:'+id+':'+at
  return '<div class="oorItem" data-kind="'+r.kind+'"><div><b>'+e(ref(c,r))+'　'+sizes[sku]+' × '+qty+'</b>'+
   '<small>'+B.depots[at]+' · '+status(r)+'　'+A.name(r.kind)+'</small><small>'+(t?t.serial+'　':'')+e(src)+'</small></div>'+
   actions(m?btn('proof:'+m.seq,'凭证','flat'):'',go('cause:'+id,'追因','flat'),go(link,exchange?'看原单':!m&&b?.state==='held'?'核对待发包':'看包裹'))+'</div>'
 }
 function render(){
  model=null
  const s=U.state,choices=s.cards.filter(c=>c.purchase&&c.rolls.length)
  const c=U.selected()||choices.find(b=>b.room)||choices[0]
  if(!c)return heading('布卷去向','主料追溯')+panel('',U.empty('主料到货后，从供应商的卷号追到实物工票和原单。',sample()))
  U.showBatch(c)
  const menu=U.listProducts('rolls',choices.includes(c)?choices:[c,...choices],c)
  const top=heading('布卷去向',code(c)+'　/　'+e(c.d.name),actions(choices.length>1||!choices.includes(c)?menu:'',c.production?go('trace:'+c.id,'整批追溯'):go('supply:'+c.id,'采购到料')))
  const src=M.rollList(s,c),chosen=src.find(x=>x.seq===+U.path[2])||src[0]
  if(!chosen)return top+panel('',U.empty('这批还没有有效的主料到货记录。',sample()))
  const a=A.view(s,c,chosen.seq,U.path[3]==='dye'&&!!chosen.audit)
  const focus=a.paths.find(r=>r.m.seq===+U.path[4])
  model={a,focus}
  const pick=U.select('到料卷号','orSource',src.map(x=>[x.seq,x.roll+' · '+(x.audit?.dye||'缸号未录')]),chosen.seq,'data-route="rolls:'+c.id+'"')
  const filters=chosen.audit?U.tabs([['roll','仅此卷'],['dye','同缸 '+a.lot]],a.dye?'dye':'roll','go:rolls:'+c.id+':'+chosen.seq):tag('未录缸号 · 仅按卷查询')
  const actionsTop=actions(btn('proof:'+chosen.seq,'到料原单','flat'),a.total?btn('orCsv',ico('save')+'追溯明细'):'')
  const stop=!c.production?'':Q.active(c)?go('trace:'+c.id,'已暂停 · 办理放行 →','main'):O.blocked(c)?go('books:'+c.id,'核对账期'):btn('quarantine:'+c.id+':'+a.source.seq,'报告异常，暂停本批','warn')
  const bar='<div class="oorBar">'+pick+filters+actionsTop+'</div>'
  const info=title('包裹核对',tag(a.orders.length+' 单 · '+a.total+' 件 · 待发 '+a.held+' 件'))
  const list=A.keys.flatMap(k=>a.rows.filter(r=>r.kind===k).map(r=>line(c,r))).join('')
  const left=panel('',info+hint('原包与已补发件按次计入，含待发，不扣退回。工票只能证明领料范围。')+
   '<div class="oorFilter" hidden><span></span>'+btn('orFilter:all','全部件数','flat')+'</div>'+(list||hint('暂无订单。')))
  const ties=a.ties.map(t=>row('go:floor:'+c.id+':'+t.no,t.serial+' · '+sizes[t.sku]+' × '+t.qty,t.parts.map(p=>p.roll).join(' / '),t.parts.length>1?'多卷':'单卷')).join('')
  const peer=a.related.map(({c:b,x})=>row('go:'+A.routes(b,x.arrival,true),code(b)+' · '+x.roll,'同供应商、面料与缸号，单独核对','查另一批')).join('')
  const feedback=a.orders.map(({o})=>OfficeVoice.get(c,o.id)).filter(Boolean).map(v=>row('go:voice:'+c.id+':'+v.id,O.refOf(c,v.id)+' · '+v.stars+' 星',e(v.note),'原评价')).join('')
  const right=panel('质量处置',feedback+hint('本批 '+a.scope.length+' 卷在查询范围内。暂停后整批停发，所有已发订单都需回访。')+actions(stop,go('remnant:'+c.id,'查裁床实耗','flat')))+
   panel('领料工票',(ties||hint('暂无分扎记录。'))+(c.room?.previous?hint('另有 '+c.room.previous+' 件在分扎前已报工，仅有批次记录。'):'')+peer,
   tag(a.ties.length+' 扎'))+(U.scenario==='fabric'?'':actions(sample()))
  return top+bar+diagram(a,focus)+facts(a)+U.split(left,right)
 }
 function mount(){
  const stage=one('.oorLine'),m=model
  if(!m)return
  if(!stage)return ()=>{model=null}
  const {a}=m,choices=all('.oorChoices button')
  const reduce=matchMedia('(prefers-reduced-motion:reduce)')
  let index=Math.max(0,a.paths.indexOf(m.focus)),step=0,elapsed=0
  let nodes=all('.oorNode',stage)
  function focus(i){
   index=i;step=elapsed=0
   const r=a.paths[i]
   stage.innerHTML=map(a,r)
   nodes=all('.oorNode',stage)
   nodes[0].classList.add('on')
   choices.forEach((el,j)=>el.classList.toggle('current',j===i))
   one('.oorText').textContent=A.name(r.kind)+' · '+sizes[r.sku]+' 码'
  }
  nodes[0].classList.add('on')
  const clock=U.playbackClock(stage,()=>!m.focus&&!reduce.matches&&!document.documentElement.hasAttribute('data-calm')&&!stage.matches(':focus-within'),dt=>{
   elapsed+=dt
   if(step===3){
    if(elapsed>=1950)focus((index+1)%a.paths.length)
    return
   }
   if(elapsed<740)return
   const t=Math.min(1,(elapsed-740)/820)
   const light=one('u',nodes[step])
   light.style.transform='translateX('+((t-1)*100)+'%)'
   light.style.opacity=t===1?'0':'1'
   if(t===1){
    nodes[step].classList.remove('on')
    nodes[++step].classList.add('on')
    elapsed=0
   }
  },{minFrame:40})
  const attr=new MutationObserver(clock.sync)
  attr.observe(document.documentElement,{attributes:true,attributeFilter:['data-calm']})
  stage.addEventListener('focusin',clock.sync)
  const out=()=>queueMicrotask(clock.sync)
  stage.addEventListener('focusout',out)
  reduce.addEventListener('change',clock.sync)
  m.select=seq=>{
   const i=a.paths.findIndex(r=>r.m.seq===seq)
   m.focus=a.paths[i]
   U.viewParams(a.c.id,a.source.seq,a.dye?'dye':'roll',...(m.focus?[seq]:[]))
   focus(i<0?index:i)
   choices.forEach((el,j)=>el.setAttribute('aria-pressed',String(j===i)))
   one('[data-of="orAll"]').hidden=i<0
   if(i<0)choices[index].focus({preventScroll:true})
   clock.sync()
  }
  return ()=>{
   clock.dispose();attr.disconnect()
   stage.removeEventListener('focusin',clock.sync)
   stage.removeEventListener('focusout',out)
   reduce.removeEventListener('change',clock.sync)
   model=null
  }
 }
 U.command('orPath',([seq])=>model.select(+seq))
 U.command('orAll',()=>model.select(0))
 U.command('orFilter',([kind])=>{
  if(model.filter===kind)kind='all'
  model.filter=kind
  const i=A.keys.indexOf(kind),label=one('.oorFilter')
  label.hidden=i<0
  one('span',label).textContent=i<0?'':A.labels[i]+' · '+notes[i]
  all('.oorItem').forEach(el=>el.hidden=i>=0&&el.dataset.kind!==kind)
  all('.oorFacts button').forEach((el,j)=>el.setAttribute('aria-pressed',String(j===i)))
  if(U.small()&&i>=0)one('.oorFacts').scrollIntoView({block:'start',behavior:'instant'})
 })
 U.command('orCsv',()=>{
  const {a}=model
  const cols=['款批','查询依据','范围内卷号','原订单','仓库','状态','尺码','件数','来源','工票','领料卷号','染缸','绑定凭证','补发单']
  const lines=a.rows.map(r=>[code(a.c),a.dye?a.lot:a.source.roll,a.scope.map(x=>x.roll).join(' / '),ref(a.c,r),B.depots[r.at],status(r),sizes[r.sku],r.qty,A.name(r.kind),r.t?.serial,
   r.t?.parts.map(p=>p.roll).join(' / '),r.t?.parts.map(p=>OfficeCut.dye(a.c,p.seq)).join(' / '),r.m?.seq,r.exchange?.ref])
  U.csv('布卷去向-'+(a.dye?a.lot:a.source.roll),[cols,...lines])
 })
 U.page('rolls',render,mount)
})()
