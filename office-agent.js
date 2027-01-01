(()=>{
 const U=OfficeUI,O=OfficeBook,D=OfficeData,P=OfficeProduct,B=SeasonBook
 const {one,money,e,fmt,btn,go,hint,actions,values,row,draw,code,product,set,formBox,command,step,toast,pane,navigate}=U
 const {specLabel}=U
 const I=OfficeIntent,L=OfficeBudget
 let draftStack=[],count=0,scenario=null
 U.resetAdvisor=()=>{draftStack=[];scenario=null}
 U.onSwitch.push(U.resetAdvisor)
 const named=(v)=>v.c?' · '+code(v.c):''
 const kinds=['new','color','repeat','shift','reserve','promo','plan']
 const common=(id,op='intentApply')=>btn(op+':'+id,'带入业务单 ↗','main')
 const respond=(title,html,note='')=>`<div class="ofAnswer"><h3>${title}</h3>${html}${note?hint(note):''}</div>`
 function estimate(v){
  const {d,plan:p,sources}=v
  const bar=sources.map(r=>'<i class="ocPart'+r.i+'" style="flex:'+r.n+'"></i>').join('')
  const legend=sources.map(r=>'<span class="ocPart'+r.i+'">'+r.label+' '+r.n+' 件</span>').join('')
  return '<div class="ofEstimate"><small>'+v.subtitle+'</small>'+
   '<div class="oeTotal"><strong>'+p.covered+' / '+d.goal+' 件</strong>'+OfficeDecision.labels[p.choice]+'</div>'+
   '<div class="ocBar" aria-hidden="true">'+bar+'</div><div class="oeKeys">'+legend+'</div>'+
   '<div class="oeCosts"><span>新增资金 / 上限<b>'+money(p.cash)+' / '+money(d.cash)+'</b></span><span>预计贡献<b>'+money(p.contribution)+'</b></span></div></div>'+
   (v.note?hint(e(v.note)):'')+(v.warning?hint(e(v.warning),true):'')
 }
 function show(v,g){
  if(v.choices){
   return respond('先选择款批',v.choices.map(c=>row('intentChoose:'+g.id+':'+c.id,product(c),D.status(c),'选择')).join('')||
    hint('没有匹配且可办理的款批。请检查款号、配色、入库与营业状态。',true)+go('styles','检查款式 ↗','flat'))
  }
  if(v.type==='plan'){
   const prompts=[v.d.late?'到料延后 0 天':'到料延后 7 天',v.d.to?'换成华东仓':'换成华南仓',v.d.cash===100000?'资金上限 12000 元':'资金上限 1000 元']
   g.prompts=prompts
   const open=v.active?go(OfficeCouncil.route(v.active),'回到 '+OfficeCouncil.ref(v.active),'main'):btn('intentApply:'+g.id,'带入产销表 →','main')
   return respond('产销试算 · '+code(v.c),estimate(v)+
    actions(open,btn('intentEdit:'+g.id,'修改问题','flat'))+
    '<div class="ofPrompts">'+prompts.map((q,i)=>btn('intentWhat:'+g.id+':'+i,q)).join('')+'</div>',
    '其余条件按常规备货，试算未占库存。')
  }
  const art=['new','color','repeat'].includes(v.type)?`<div class="ofIntentArt">${draw({d:v.d})}<div><b>${e(v.d.name)}　${v.d.code}</b><small>${specLabel(v.d)}</small></div></div>`:''
  return respond(v.name+named(v),art+values(v.rows,'ledger')+hint(e(v.note))+
   (v.warning?hint(e(v.warning),true):'')+actions(common(g.id),btn('intentEdit:'+g.id,'修改要求','flat')),'仅预填，尚未记账。')
 }
 function find(n){
  const g=draftStack.find(v=>v.id===+n)
  P.must(g&&g.s===U.state,'原账套已变化，请重新描述。')
  return g
 }
 const remember=(q,context)=>{
  const g={s:U.state,id:++count,q,context}
  draftStack=draftStack.filter(v=>v.s===g.s).slice(-4).concat(g)
  return g
 }
 U.intent=(s,q,c,id)=>{
  const type=I.kind(I.normalized(q))
  const prior=scenario?.s===s?scenario.value:null
  scenario=null
  if(!type&&!prior)return
  let g
  try{
   const v=type?I.parse(s,q,c,id):I.revise(s,q,prior)
   if(!v)return
   g=remember(q,c)
   g.value=v
   if(v.type==='plan'&&v.plan){
    scenario=g
    U.assistBatch(v.c)
   }
   return show(g.value,g)
  }catch(err){
   g=g||remember(q,c)
   return respond('还需核对',hint(e(err.message),true)+actions(btn('intentEdit:'+g.id,'修改要求','main'),btn('intentExamples','看示例','flat')))
  }
 }
 command('intentWhat',([n,i])=>{
  const base=find(n)
  scenario=base
  U.askAid(base.prompts[+i],0,base.value.c)
 })
 command('intentChoose',([n,id])=>{const g=find(n);U.askAid(g.q,+id,g.context)})
 command('intentEdit',([n])=>{
  const f=one('form[data-submit-of="askAid"]')
  set(f,{q:find(n).q});f.elements.q.focus()
 })
 const qtyFields=arr=>Object.fromEntries(arr.map((v,i)=>['qty'+i,v]))
 command('intentApply',([n])=>{
  const page=find(n),v=page.value,{d,c,type}=v,id=c?.id
  if(type==='plan'){
   U.applyForecast(c,d)
   toast('条件已带入，请核对后再提交会签。')
   return
  }
  if(type==='new'||type==='color'||type==='repeat'){
   navigate(type==='new'?'new':'new:'+id+':'+(type==='color'?1:2))
   set(formBox(),U.designFields(d))
  }else if(type==='promo'){
   navigate('promo:'+id+':new')
   set(formBox(),{...d,cut:d.cut/100,ads:d.ads/100})
  }else if(type==='shift'){
   navigate('stock:'+id);step('dispatch',[id,d.at])
   set(formBox(),qtyFields(d.qty))
  }else if(type==='reserve'){
   navigate('orders:'+id);step('orderForm',[id])
   set(formBox(),{...qtyFields(d.items),first:d.first,mode:d.mode,store:d.store,cut:d.cut/100,ads:d.ads/100})
  }
  toast('已预填'+v.name+'，请核对后提交。')
 })
 const presets=()=>{
  const s=U.state,c=s.cards.find(c=>c.sealed&&U.onSale(c))||s.cards.find(c=>c.sealed)
  const n=c?code(c):'YW-01'
  const next=P.nextCode(s)
  const shop=c?.listings?.findIndex((v,i)=>O.catalog(c,i))
  const name=B.stores[Math.max(0,shop||0)][0]
  const tone=P.colors.find((v,k)=>!s.cards.some(a=>a.d.code===c?.d.code&&a.d.tone===k))?.[0]||'绛红'
  const ready=s.cards.find(v=>v.production&&!OfficeDecision.blocked(v))
  return [
   `新建款号 ${next} 款名 北辰风衣 浅杏 长风衣 翻领 衣长105 首单60件 售价529 底价479`,
   `${n} 加色 ${tone} 30件`,
   `${n} 追单60件 配码 10/20/20/10`,
   `${n} 从华东调到华南 M码2件，L码1件`,
   `${n} ${name}接单 M码2件，L码1件，优先华南`,
   `${n} ${name}活动 优惠10元 限20件 3天 每件投放5元`,
   `${ready?code(ready):n} D${s.day+7} 华南仓 M 码能接 44 件吗？`]
 }
 command('intentExamples',()=>{
  pane('一句话预填',hint('选择示例先看解析结果，再修改数量、价格或配码。支持下列七类中文格式。')+
   presets().map((q,i)=>row('intentExample:'+i,I.names[kinds[i]],e(q))).join('')+hint('不填款号时优先使用正在查看的款批。若多批都能办理，先由你选择。')+
   actions(btn('aid','返回经营助理','flat')),'本机规则　/　先预览，再带入单据')
 })
 command('intentExample',([i])=>U.askAid(presets()[+i]))
 U.askOther=(s,q,c)=>{
  const t=q.toUpperCase(),list=c?[c]:s.cards,brief=(arr,fn)=>arr.slice(0,8).map(fn).join('')
  if(/日报|昨天|昨日|今天|今日|近[一三七137]天|过去[三七37]天|^D\d+\s/.test(t)){
   const end=Number(t.match(/(?:^|\s)D(\d+)(?:\s|$)/)?.[1]??(s.day-Number(/昨天|昨日/.test(q))))
   if(end<1||end>s.day)return respond('暂无这天的流水',go('daily','切换营业日 ↗','flat'),'当前范围是 D01 至 D'+P.pad(s.day)+'。')
   const n=/[三3]天/.test(q)?3:/[七7]天/.test(q)?7:/开业至今/.test(q)?0:1
   const y=OfficeDaily.range(s,end,n),period='D'+P.pad(y.min)+(y.day>y.min?' – D'+P.pad(y.day):'')
   const key=/现金|收付|回款/.test(q)?'cash':/库存|可售/.test(q)?'free':/贡献|利润/.test(q)?'contribution':/退款/.test(q)?'refund':'net'
   const a=c?y.rows.find(a=>a.id===c.id)?.diff:y.diff
   const unit=(k,x)=>k==='free'?fmt(x)+' 件':money(x)
   const lines=OfficeDaily.definitions.filter(([k])=>['cash','free','net','contribution',key].includes(k)).map(([k,name])=>[name+'变动',unit(k,a?.[k]||0),key===k?'lime':''])
   const docs=y.items.filter(v=>(!c||v.r.id===c.id)&&v.diff[key])
   return respond((c?code(c):'全公司')+'　/　'+period,values(lines)+
    brief(docs.slice(-4).reverse(),({r,diff})=>row('proof:'+r.seq,'#'+r.seq+'　'+e(r.label),'D'+r.day+'　'+e(r.detail),unit(key,diff[key])))+
    go('daily:'+n+':'+end+':'+key,'查全公司日报 ↗','flat'),docs.length?'相关变动 '+docs.length+' 笔，列出最近四笔。':'当期没有影响该指标的流水。')
  }
  if(/调拨|调仓|配货|分货|短收/.test(q)){
   const id=c?.id||0,items=OfficeBalance.lines(s,id).filter(p=>B.sum(p.m.left)>0)
   const z=OfficeBalance.select(OfficeBalance.forecast(s,id))
   return respond('双仓调拨　/　'+items.length+' 张未完结',
    brief(items,({c,n,m})=>row('move:'+c.id+':'+n,code(c)+' · '+m.ref,B.mix(m.left),D.moveStatus(m)))+
    actions(go('balance:'+id,'查看配货建议'),go('balance:'+id+':receive','在途与短收 ↗','flat')),
    '按近七天首选仓需求，可建议调拨 '+z.total+' 件。核对后才会调出。')
  }
  const ticket=t.match(/BW-\d{3}-\d{4}/)?.[0]
  if(ticket||/工票|车间|分扎|扎单|报工/.test(q)){
   const W=OfficeWorkshop
   const a=(ticket?s.cards:list).flatMap(c=>(c.room?.ties||[]).filter(n=>!ticket||n.serial===ticket).map(n=>({c,n})))
   const available=list.filter(c=>!c.room&&W.eligible(c))
   return respond('车间工票　/　'+a.length+' 扎',
    brief(a,({c,n})=>row('go:floor:'+c.id+':'+n.no,n.serial||W.label(n),code(c)+' · '+W.label(n),W.status(n)))+
    (ticket?'':brief(available,c=>row('go:floor:'+c.id,code(c),D.status(c),'查看分扎')))+go('floor','进入车间 ↗','flat'),ticket&&!a.length?'当前账套查不到这张工票。':'')
  }
  if(/直播|试卖/.test(q)){
   const shows=list.flatMap(c=>c.shows.map(sh=>({c,sh}))).sort((a,b)=>b.sh.seq-a.sh.seq)
   return respond('直播试卖　/　'+shows.length+' 场',brief(shows,({c,sh})=>{
    const asks=sh.links.filter(v=>v.ask).length
    return row('go:live:'+c.id+':report:'+sh.seq,'#'+sh.seq+'　'+code(c),B.stores[sh.store][0]+' · '+(sh.links.length-asks)+' 单 · '+asks+' 问','看回执')
   })+brief(list.filter(c=>OfficeBroadcast.shops(c).length),c=>row('go:live:'+c.id,code(c),OfficeBroadcast.shops(c).map(v=>v[1]).join(' · '),'试卖'))+go('orders','订单簿 ↗','flat'),'仅本机演练。先看消息队列，确认接入才会生成订单。')
  }
  if(/跨岗|交接单|接回|回执包/.test(q)){
   const a=s.jobs.filter(j=>list.includes(s.cards[j.card-1])&&OfficeRouting.active(j))
   return respond('跨岗交接　/　'+a.length+' 项',brief(a,v=>row('go:handoff:'+v.seq,'#'+v.seq+'　'+e(v.note),O.role(v.to)+' · D'+v.due,'交接'))+go('handoff','接收与核验 ↗','flat'))
  }
  const serial=t.match(/WB-\d{3}-\d{4}/)?.[0]
  if(serial||/查件|物流|运单|滞留|揽收/.test(q)){
   const all=OfficeCarrier.list(s).filter(v=>serial?serial===v.w.serial:list.includes(v.c)&&(!/滞留/.test(q)||v.w.state==='stalled'))
   return respond('模拟物流　'+all.length+' 张',brief(all,({w,c,o})=>row('go:tracking:'+c.id+':'+w.serial,w.serial+' · '+O.refOf(c,o.id),OfficeCarrier.fleets[w.carrier][0],OfficeCarrier.names[w.state]))+go('tracking','全部运单与图片识别 ↗','flat'))
  }
  const mention=t.match(/PO-\d{3}-\d{4}|RL-AS\d{7}/)?.[0]
  if(mention||/外协|工厂协同|待发物料|补料|承诺日|工厂承诺/.test(q)){
   const data=(mention?s.cards:list).filter(c=>mention?c.po?.ref===mention||c.po?.docs.some(v=>v.roll===mention):c.stage==='buy')
   return respond('工厂协同　'+data.length+' 批',brief(data,v=>row('go:supplier:'+v.id,code(v),v.purchase.vendor.name+' · D'+v.expected,OfficePartner.task(v)?.[1]||D.status(v)))+go('supplier','查看工厂协同 ↗','flat'))
  }
  if(/派工|跟办|分派|接单情况/.test(q)){
   const a=s.jobs.filter(j=>list.includes(s.cards[j.card-1])&&OfficeRouting.active(j))
   return respond('跟办中　'+a.length+' 项',brief(a,v=>row('job:'+v.seq,'#'+v.seq+'　'+e(v.note),O.role(v.to),'D'+v.due))+actions(go('dispatch','拟派方案'),go('dispatch:jobs','跟办看板 ↗','flat')))
  }
  if(/经营目标|采购额度|预算|达成率|目标差/.test(q)){
   const live=L.active(s),a=L.realized(s)
   const line=live?values([['已签',money(B.sum(L.used(s)))],['总额度',money(B.sum(live.amounts))],['净销差额',money(a.net-B.sum(live.goals))]]):hint('当前没有生效的预算。')
   return respond('全公司经营目标',line+go('budget','额度和目标 ↗','flat'),L.pending(s)?'有一份目标提案待复核。':'')
  }
  if(/促销|优惠|投放|活动/.test(q)){
   const arr=list.flatMap(c=>c.promos.map(p=>({p,c})))
   return respond('渠道活动　'+arr.length+' 项',brief(arr,({p,c})=>row('go:promo:'+c.id+':'+p.id,e(p.name),code(c)+' · 到手 '+money(p.price-p.cut),OfficePromo.stages[OfficePromo.state(s,c,p)]))+go('promo'+(c?':'+c.id:''),'试算优惠 ↗','flat'))
  }
  if(/咨询|售前|接待/.test(q)){
   const arr=list.flatMap(c=>c.leads.map(v=>({v,c})))
   return respond('售前咨询　'+arr.length+' 单',brief(arr,({v,c})=>row('go:consult:'+c.id+':'+v.id,v.ref,e(v.lines.at(-1).note),OfficeConsult.names[v.status]))+go('consult','查看咨询 ↗','flat'))
  }
 }
})()
