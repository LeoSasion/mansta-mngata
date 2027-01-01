// Shared buying envelope, colour cards and a provisional line plan.
;(()=>{
 const U=OfficeUI,S=OfficeSeason,P=OfficeProduct,O=OfficeBook,B=SeasonBook,D=OfficeData
 const {e,go,btn,tag,hint,empty,actions,row,panel,heading,values,grid,input,select,number,fee,area,form,draw,money,one,all}=U
 const head=(v='上市波段',sub='')=>heading(v,sub,actions(go('budget','品类预算'),go('plan','产能排程'),go('horizon','现金预测','flat')))
 const status=x=>!x.review?'待复核':x.review.pass?'已签发':'已退回'
 const store=k=>B.stores[k][0]
 const pending=s=>S.active(s)[0]
 const fabric=v=>P.colors[v.design.tone][0]+' · '+(v.mode===1?'加色打样':'原版追单')
 const qty=v=>B.sum(v.design.lots)
 function history(s,chosen){
  const entries=S.list(s).filter(x=>x!==chosen).reverse()
  return !entries.length?'':panel('波段记录',entries.map(x=>row('go:'+S.route(x),S.ref(x)+'　'+e(x.input.name),
   store(x.input.store)+' · D'+x.input.launch+' 上市 · '+x.model.qty+' 件 · '+money(x.model.total),status(x))).join(''))
 }
 function totals(a,m){
  const left=m.usable-m.total,pct=n=>Math.min(100,100*n/a.budget)+'%'
  return '<div class="orTotals">'+values([
   ['款数 / 款色数',m.counts+' / '+m.items.length],['合计',m.qty+' 件'],['吊牌货值',money(m.amount)],
   ['采购测算',money(m.total),'lime'],['追单预留',money(a.budget-m.usable)],['本波余量',money(left),left<0?'warm':'']
  ])+'<div class="orMeter'+(left<0?' over':'')+'" aria-hidden="true"><i style="width:'+pct(m.total)+'"></i><b style="width:'+pct(a.budget-m.usable)+'"></b></div>'+
   (m.alerts.length?hint(e(m.alerts.join('　/　')),true):'')+'</div>'
 }
 function dates(v,launch,start=U.state.day){
  const p=v.plan,first=p.slots[0].day
  return '<div class="orTiming">'+
   '<b>'+money(v.total)+'</b><small>'+money(v.unit)+' / 件</small><small>'+B.mix(v.design.lots)+'</small>'+
   '<strong class="'+(p.late?'bad':'')+'">'+P.lines[p.line][0]+' 组　D'+first+(first===p.end?'':' – D'+p.end)+(p.late?'　晚 '+p.late+' 天':'　可赶上')+'</strong>'+
   '<div class="orDays" aria-hidden="true">'+p.slots.map(t=>{
    const size=Math.max(p.end,launch)-start
    return '<i style="left:'+((t.day-start-1)*100/size)+'%;width:'+(100/size)+'%"></i>'
   }).join('')+'</div>'+exposure(v)+'</div>'
 }
 // Current exposure stays distinct from the signed planning snapshot.
 function exposure(v){
  const s=U.state,d=v.design
  const peers=s.cards.filter(c=>c.id!==v.child&&c.sealed&&c.d.shape===d.shape&&Math.abs(c.d.price-d.price)<=d.price*.1)
  const free=B.sum(peers.filter(c=>c.production&&!OfficeDecision.blocked(c)).map(c=>B.sum(c.production.stock.flat())-B.sum(c.production.locks.flat())))
  const open=B.sum(peers.filter(c=>c.purchase&&!c.production).map(P.qty))
  const total=B.sum(peers.filter(c=>c.stage==='quote').map(c=>c.request.total))
  if(!peers.length)return ''
  return '<details class="orPeers"><summary>同类现货 '+free+' · 待入 '+open+'</summary>'+
   hint('实时查同版型、吊牌价相差不超过 10% 的其他批次，含原款。另有待审采购 '+money(total)+'。')+
   peers.map(c=>go('design:'+c.id,P.key(c)+'　'+D.status(c)+' ↗','flat')).join('')+'</details>'
 }
 function slot(s,line,k){
  const pool=S.pool(s),c=s.cards[line.id-1]
  return '<div class="orItem" data-unit="'+k+'" data-parent="'+line.id+'">'+
   '<div class="orFigure"></div><div class="orFields">'+
   select('来源款批','parent'+k,pool.map(v=>[v.id,P.key(v)+' · V'+v.rev]),line.id)+
   grid(select('上市配色','tone'+k,S.palette(s,c),line.tone)+number('件数','qty'+k,line.qty,'maxlength="3"'))+
   grid(select('工厂','vendor'+k,P.suppliers.map(v=>v.name),line.vendor)+select('班组','line'+k,P.lines.map(v=>v[1]),line.line))+
   '</div><div class="orQuote"></div>'+btn('orRemove:'+k,'移出本波','flat')+'</div>'
 }
 const list=h=>all('.orItem[data-unit]',h)
 function draft(f){
  const s=U.state
  const lines=list(f.form).map(el=>{
   const k=el.dataset.unit,id=f.n('parent'+k),c=s.cards[id-1]
   if(el.dataset.parent!==String(id)){
    f.field('tone'+k).innerHTML=U.opts(S.palette(s,c),c.d.tone)
    el.dataset.parent=id
   }
   const tone=f.n('tone'+k),key=id+'/'+tone
   if(el.dataset.art!==key){
    one('.orFigure',el).innerHTML=draw({d:{...c.d,tone}})+
     '<div><b>'+e(c.d.name)+'</b><small>'+P.colors[tone][0]+' · '+(tone===c.d.tone?'原版追单':'加色打样')+'</small></div>'
    el.dataset.art=key
   }
   return {id,tone,qty:f.n('qty'+k),vendor:f.n('vendor'+k),line:f.n('line'+k)}
  })
  return {name:f.v('name'),store:f.n('store'),launch:f.n('launch'),budget:f.amount('budget'),reserve:f.n('reserve'),lines}
 }
 U.watch('orBuild',(f,h)=>{
  const total=one('.orSummary',h),send=one('[type=submit]',h),nodes=list(h)
  nodes.forEach(el=>one('button',el).disabled=nodes.length<=1)
  one('[data-of="orAdd"]',h).disabled=nodes.length>=12
  try{
   const a=draft(f),m=S.evaluate(U.state,a)
   nodes.forEach((el,i)=>one('.orQuote',el).innerHTML=dates(m.items[i],a.launch))
   total.innerHTML=totals(a,m)
   send.disabled=!!m.alerts.length
   one('.orWarn',h).innerHTML=m.alerts.length?hint(e(m.alerts.join('　/　')),true):''
  }catch(err){
   total.innerHTML=hint(e(err.message),true)
   nodes.forEach(el=>one('.orQuote',el).replaceChildren())
   send.disabled=true
   one('.orWarn',h).innerHTML=hint(e(err.message),true)
  }
 })
 U.command('orAdd',()=>{
  const s=U.state,h=U.formBox(),lines=draft(U.read(h)).lines,used=(id,tone)=>lines.some(v=>v.id===id&&v.tone===tone)
  const pool=S.pool(s),c=pool.find(v=>!used(v.id,v.d.tone))||pool.find(v=>S.palette(s,v).some(([i])=>!used(v.id,i)))
  P.must(c&&lines.length<12,'没有可追加的款色。')
  const k=1+Math.max(...list(h).map(v=>+v.dataset.unit)),tone=used(c.id,c.d.tone)?S.palette(s,c).find(([i])=>!used(c.id,i))[0]:c.d.tone
  one('.orRack',h).insertAdjacentHTML('beforeend',slot(s,{id:c.id,tone,qty:24,vendor:1,line:2},k))
  U.update(h)
  one('select',list(h).at(-1)).focus()
 })
 U.command('orRemove',([k])=>{
  const h=U.formBox(),el=list(h).find(v=>v.dataset.unit===k)
  if(el&&list(h).length>1){el.remove();U.update(h)}
 })
 U.submit('orBuild',f=>{
  const input=draft(f)
  U.post('submitRange',{input,note:f.v('note')},input.lines[0].id,s=>S.route(pending(s)))
 })
 function editor(s,a){
  if(!a.lines.length)return empty('有已封样、已采购且未暂停的款批后，可组合上市波段。',go('styles','查看款档','main'))
  const controls='<div class="orInputs">'+input('波段名称','name',a.name,'','maxlength="36"')+select('渠道','store',B.stores.map(v=>v[0]),a.store)+
   number('上市日 · D','launch',a.launch)+fee('采购预算','budget',a.budget)+number('追单预留 · %','reserve',a.reserve)+'</div>'
  return form('orBuild',panel('',controls+'<div class="orSummary" aria-live="polite"></div>')+
   '<div class="orRack">'+a.lines.map((v,i)=>slot(s,v,i)).join('')+'</div>'+
   actions(btn('orAdd','＋ 加一款'),hint('按原款尺码配比估算。新配色另留 3 天打样，上市前一天备齐。'))+
   area('企划依据','note','',2,120)+'<div class="orWarn"></div>','送主管复核 →','orBuild')
 }
 function detail(s,x){
  const a=x.input,m=x.model,issue=!x.review&&S.valid(s,x)
  const rack=m.items.map(v=>{
   const child=s.cards[v.child-1]
   return '<div class="orItem"><div class="orFigure">'+draw({d:v.design})+
    '<div><b>'+e(v.design.name)+'</b><small>'+fabric(v)+'</small></div></div>'+
    '<div class="orSource">'+go('design:'+v.parent,P.key(s.cards[v.parent-1])+' ↗','flat')+
    '<span>'+P.suppliers[v.vendor].name+' · '+qty(v)+' 件</span></div>'+dates(v,a.launch,x.day)+
    (child?go(D.link(child),P.key(child)+' · '+D.status(child)+' ↗'):tag(v.mode===1?'拟建样衣草稿':'拟送采购复核'))+'</div>'
  }).join('')
  const info=panel(store(a.store)+'　/　D'+a.launch+' 上市',totals(a,m)+hint('预算 '+money(a.budget)+'，预留 '+a.reserve+'%。签发后，原版采购待审 '+money(m.booked)+'，新色只建样衣草稿。')+
   hint('企划　'+e(x.note)),tag(status(x),x.review&&!x.review.pass?'warm':'lime'))
  const order=OfficeGroup.list(s).find(v=>v.range===x.seq)
  const trail=actions(order?go(OfficeGroup.route(order),OfficeGroup.ref(order)+' · 回到团体订单'):'',btn('proof:'+x.seq,'企划凭证 #'+x.seq,'flat'),x.review?btn('proof:'+x.review.seq,'复核凭证 #'+x.review.seq,'flat'):'')
  if(x.review)return info+'<div class="orRack">'+rack+'</div>'+panel('主管意见',hint(e(x.review.note))+trail,
   pending(s)?go(S.route(pending(s)),'待复核波段'):go(x.review.pass?'season':'season:edit:'+x.seq,x.review.pass?'编制下一波':'带回修改 →','main'))
  const review=form('orReview:'+x.seq,select('复核结论','pass',issue?[[0,'退回调整']]:[[1,'签发企划，建立关联款批'],[0,'退回调整']],issue?0:1)+
   area('复核依据','note','',2,120),'确认结论')
  return info+'<div class="orRack">'+rack+'</div>'+panel('复核波段',(issue?hint(e(issue),true):'')+review+trail)
 }
 U.submit('orReview',(f,[seq])=>{
  const s=U.state,x=S.find(s,+seq),pass=!!f.n('pass')
  const next=O.run(s,x.card,'reviewRange',{proposal:x.seq,pass,note:f.v('note')})
  U.accept(next,1,S.route(x),pass?'企划已签发，可逐款查看生成的单据。':'已退回企划。')
 })
 U.page('season',()=>{
  const s=U.state,x=S.find(s,+U.path[1])||pending(s)
  if(x)return head(e(x.input.name),S.ref(x)+'　/　上市波段')+detail(s,x)+history(s,x)
  const prev=U.path[1]==='edit'&&S.find(s,+U.path[2]),pool=S.pool(s)
  const a=prev?{...prev.input,launch:Math.max(s.day+2,prev.input.launch),lines:prev.input.lines.filter(v=>pool.some(c=>c.id===v.id&&S.palette(s,c).some(([k])=>v.tone===k)))}:S.standard(s)
  return head('上市波段',prev?'修订 '+S.ref(prev):'商品企划　/　D'+s.day)+(prev&&a.lines.length<prev.input.lines.length?hint('部分款色已不可用，请重新核对选款。',true):'')+
   editor(s,a.lines.length?a:S.standard(s))+history(s)
 })
})()
