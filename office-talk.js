(()=>{
 const U=OfficeUI,O=OfficeBook,D=OfficeData,P=OfficeProduct,B=SeasonBook
 const {one,money,sizes,e,btn,go,tag,ico,hint,actions,pair,values,split,title,panel,grid,heading,number,select,area,form,row,empty,code,product,read,set,page,command,submit,pane,ask,post,selected}=U

 const C=OfficeConsult,Q=OfficeQuality
 const key=(c,t)=>c.id+':'+t.id
 const route=(c,t)=>'consult:'+key(c,t)
 const lines=()=>U.state.cards.flatMap(c=>c.leads.map(t=>({c,t}))).sort((a,b)=>b.t.lines.at(-1).seq-a.t.lines.at(-1).seq)
 const access=([id,n])=>{
  const c=U.state.cards[id-1],t=c?.leads[n-1]
  P.must(t,'这条咨询已不在当前账套。')
  return {c,t}
 }
 const contextText=(c,t)=>B.stores[t.store][0]+'　'+e(c.d.name)+'　'+sizes[t.sku]+' 码'
 const chip=(t)=>tag(C.names[t.status],t.status==='ordered'?'lime':t.status==='assigned'?'hot':'sky')
 const askCues=()=>`<div class="ofPrompts">${['参照尺码','款式面料','库存与仓','询价','性能证明','到货时效'].map((r,i)=>btn('talkCue:'+i,r)).join('')}</div>`
 command('inquiry',([id,k],el)=>{
  const c=U.state.cards[id-1],sku=el?.form?read(el.form).n('sku'):c.d.lots.findIndex(Boolean)
  pane('咨询这款商品',product(c)+form('inquiry:'+id+':'+k,
   select('咨询尺码','sku',sizes.map((sz,i)=>[i,sz+' 码　'+Q.available(c)[i]+' 件可售']).filter(([i])=>c.d.lots[i]),sku)+
   area('想问什么？','note','',3,160)+askCues()+hint('在本机建立模拟会话。请不要填写真实身份或联系方式。'),'发给模拟客服'),B.stores[k][0]+'　/　试购顾客')
 })
 command('talkCue',([i],el)=>set(el.form,{note:C.cues[i]}))
 submit('inquiry',(f,[id,k])=>post('inquiry',{store:+k,sku:f.n('sku'),note:f.v('note')},+id,s=>'consult:'+id+':'+s.cards[id-1].leads.length))
 function card(c,t){
  const show=C.live(c,t)
  const qty=Q.available(c)[t.sku]
  const notes=t.lines.filter(r=>U.user!==11||!['evidence','refer'].includes(r.op)).map(r=>`<div class="ofBubble ${r.by===11?'buyer':r.by===5?'':'peer'}">
   <small>${['evidence','refer'].includes(r.op)?'内部协查　':''}${r.by===11?'试购顾客':O.role(r.by)}　·　D${U.state.rows[r.seq-1].day}　${btn('proof:'+r.seq,'#'+r.seq,'flat')}</small>
   <p>${e(r.note)}</p></div>`).join('')
  const routeKey=key(c,t)
  let tool=''
  if(U.user===11&&['assigned','question','evidence'].includes(t.status)){
   tool=hint('咨询已转给同事。切到自动跟岗或客服视角查看处理。')+btn('role','切换经办人 →','main')
  }else if(['question','evidence'].includes(t.status)){
   const advice=C.insight(c,t,U.state)
   tool=form('response:'+routeKey,`<div class="ofSource">${title(ico('spark')+' '+advice.name,go(advice.route,'查看依据 ↗','flat'))+hint(e(advice.proof))}</div>`+
    area('给顾客的答复','note','',3,160)+actions(btn('suggestAnswer:'+routeKey,ico('spark')+'按本机资料拟稿'),show?btn('otFit:'+routeKey,'成衣对码'):'',btn('refer:'+routeKey,'转同事核实 ↗','flat')),'客服回复')
  }else if(t.status==='assigned'){
   tool=form('evidence:'+routeKey,area(O.roles[t.who]+' · 内部协查记录','note','',3,160)+hint('内部意见交客服确认，暂不展示给顾客。'),'提交核实结果')
  }else if(t.status==='answered'){
   const buy=show&&qty?form('convert:'+routeKey,grid(number('购买 '+sizes[t.sku]+' 码 · 件','qty',1)+pair('单价',money(OfficePromo.ticket(U.state,c,t.store).price)))+
    hint('原渠道仍在售，确认后会关联本次咨询。'),'确认试购 →'):
    hint(show?'这个尺码暂时无货。':'原报价已变化或暂停，当前不可直接转单。',true)+go('shop','重新选款 ↗','flat')
   tool=buy+`<details class="ofDetails"><summary>补充问题</summary>${form('followup:'+routeKey,area('顾客追问','note','',3,160)+askCues(),'继续询问')}</details>`
   const a=C.offer(t)
   if(show&&a&&t.lines.at(-1).seq===a.seq&&a.sku!==null&&a.sku!==t.sku){
    tool=(Q.available(c)[a.sku]?actions(btn('otAccept:'+key(c,t)+':'+a.seq,'采纳建议，换选 '+sizes[a.sku]+' 码','main'),hint('也可以保留原选 '+sizes[t.sku]+' 码。')):
     hint('推荐码暂缺，不会自动替换为有货尺码。'))+tool
   }
  }else if(t.status==='ordered')tool=row('go:order:'+c.id+':'+t.order,'已转单　'+O.refOf(c,t.order),D.orderStatus(c,c.production.orders[t.order-1]),'看订单')
  else tool=hint('本次咨询已结束。')
  const end=['ordered','finished'].includes(t.status)?'':btn('finishTalk:'+routeKey,'结束咨询','flat')
  return panel(t.ref+'　'+chip(t),product(c)+hint(contextText(c,t)+'　/　商品稿 #'+t.art)+
   `<div class="ofChatLog ofTalk">${notes}</div>`+tool+
   actions(show?go('shop:'+c.id+':'+t.store,'回到商品 ↗','flat'):'',end))
 }
 function consultation(){
  const c=selected(),list=lines().filter(r=>!c||c===r.c)
  const headingText=heading('售前咨询',c?code(c):'店铺　/　顾客与客服',actions(c?go('consult','所有咨询 ↗','flat'):'',go('service','售后会话'),go('shop','去选款 →','main')))
  if(!list.length)return headingText+empty('在店铺选一件衣服，选中尺码后点「咨询」。',go(c?'shop:'+c.id:'shop','前往试购','main'))
  const a=list.find(r=>r.t.id===+U.path[2])||list.find(r=>['question','assigned','evidence'].includes(r.t.status))||list[0]
  const queue=panel('咨询记录',list.map(r=>row('go:'+route(r.c,r.t),r.t.ref+'　'+sizes[r.t.sku]+' 码',e(r.t.lines[0].note),chip(r.t),r===a?'active':'')).join(''))
  const n=list.filter(r=>r.t.status==='ordered').length
  return headingText+split(queue+panel('咨询去向',values([['咨询',list.length],['转订单',n],['已结束',list.filter(r=>r.t.status==='finished').length]])+
   hint('只统计从咨询直接下单的次数。撤单与退货按原单处理，销售业绩请看结算。')),
   card(a.c,a.t),'reverse ofQueue')
 }
 page('consult',consultation,()=>{const log=one('.ofTalk');if(log)log.scrollTop=log.scrollHeight})
 command('otFit',args=>{
  const {c,t}=access(args)
  pane('按常穿成衣选码',product(c)+hint('只使用模拟外套的成衣尺寸。没有参考值时可以先追问。')+
   form('otFit:'+key(c,t),grid(number('成衣胸围 · cm','chest','')+number('肩宽 · cm','shoulder',''))+
    select('穿着偏好','ease',C.easeLabels,0)+actions(btn('otSample','填入示例'),btn('otAsk:'+key(c,t),'先追问尺寸','flat'))+
    '<div class="otAdvice"></div>','核对并回复模拟顾客','otFit'),t.ref+'　/　V'+c.rev,'wide')
 })
 command('otSample',([],el)=>set(el.form,{chest:108,shoulder:43,ease:1}))
 command('otAsk',args=>{
  const {c,t}=access(args)
  U.dismiss()
  set(one('form[data-submit-of="response:'+key(c,t)+'"]'),{note:'方便量一下常穿外套的成衣胸围和肩宽吗？也请说明是否想在里面叠穿。'})
 })
 const reference=f=>({chest:f.n('chest'),shoulder:f.n('shoulder'),ease:f.n('ease')})
 U.watch('otFit',(f,h)=>{
  const {c}=access(h.dataset.submitOf.split(':').slice(1)),block=one('.otAdvice',h),send=one('[type=submit]',h)
  try{
   const m=C.compare(c,reference(f))
   block.innerHTML=U.table(['码','依据','胸围','肩宽','衣长','袖长','可售'],m.rows.map(r=>[r===m.best?tag(sizes[r.i],'lime'):sizes[r.i],r.sample,r.chest,r.shoulder,r.length,r.sleeve,r.qty]))+
    hint('本机演示规则　目标胸围 '+m.target+' cm，胸围相差不超过 4 cm、肩宽相差不超过 2 cm。肩宽差按双倍计算，库存不改变选码排序。')+title('回复预览')+hint(e(m.note))
   send.disabled=false
  }catch(err){block.innerHTML=hint(e(err.message));send.disabled=true}
 })
 submit('otFit',(f,args)=>{
  const {c,t}=access(args)
  post('fitOffer',{id:t.id,...reference(f)},c.id,route(c,t))
 })
 command('otAccept',args=>{
  const {c,t}=access(args)
  post('fitAccept',{id:t.id,offer:+args[2]},c.id,route(c,t))
 })
 command('suggestAnswer',(args,el)=>{
  const {c,t}=access(args)
  const write=()=>set(el.form,{note:C.insight(c,t,U.state).body.slice(0,160)})
  if(el.form.elements.note.value)return ask('重写当前答复？',hint('将按本批数据和关键词规则起草，仍需客服确认。'),'重写',write)
  write()
 })
 command('refer',args=>{
  const {c,t}=access(args)
  pane('转给同事核实',product(c)+form('refer:'+key(c,t),select('请谁确认','who',[2,3,4,8,9].map(i=>[i,O.role(i)]),C.insight(c,t,U.state).who)+area('转交说明','note',t.lines.findLast(r=>r.by===11).note,3,160),'转交'),t.ref)
 })
 submit('refer',(f,args)=>{
  const {c,t}=access(args)
  post('refer',{id:t.id,who:f.n('who'),note:f.v('note')},c.id,route(c,t))
 })
 for(const op of ['response','evidence','followup'])submit(op,(f,args)=>{
  const {c,t}=access(args)
  post(op,{id:t.id,note:f.v('note')},c.id,route(c,t),op==='evidence'?t.who:undefined)
 })
 command('finishTalk',args=>{
  const {c,t}=access(args)
  ask('结束这次咨询？',hint('对话仍可查看。重新购买时请另开咨询。'),'确认结束',()=>post('finishTalk',{id:t.id,note:'顾客结束本次咨询。'},c.id,route(c,t)))
 })
 submit('convert',(f,args)=>{
  const {c,t}=access(args)
  U.convertTalk(c,t,f.n('qty'))
 })
})()
