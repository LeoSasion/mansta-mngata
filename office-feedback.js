(()=>{
 const U=OfficeUI,D=OfficeData,P=OfficeProduct,B=SeasonBook
 const {one,all,sizes,e,btn,go,tag,ico,hint,actions,pair,values,split,panel,grid,heading,number,select,area,table,form,row,empty,draw,code,product,read,set,formBox,page,command,submit,watch,pane,ask,post,selected}=U

 const V=OfficeVoice
 const target=(c,o)=>'voice:'+U.pairId(c,o)
 const state={open:'待回复',revise:'答复退回',pending:'主管待审',visible:'店铺可见'}
 const stages={noted:'已跟进',proposed:'待打版',draft:'回验中',verified:'已验证'}
 const stars=n=>`<span class="ofStars" aria-label="${n} 星">${'★'.repeat(n)}<em>${'★'.repeat(5-n)}</em></span>`
 function ratingLink(c,o){
  if(!V.eligible(o))return ''
  return V.get(c,o.id)?go(target(c,o),'查看评价 ↗','flat'):btn('rate:'+U.pairId(c,o),'写试穿评价','flat')
 }
 function publicVoice(c,k){
  const list=V.comments(c).filter(v=>c.production.orders[v.id-1].store===k).slice().reverse()
  if(!list.length)return ''
  return panel('试穿评价',list.slice(0,3).map(v=>`<div class="ofReviewLine"><small>${sizes[v.sku]} 码　${P.colors[c.d.tone][0]}　D${v.day}</small>
    ${stars(v.stars)}<p>${e(v.note)}</p>${v.status==='visible'?hint('商家回复　'+e(v.responses.at(-1).answer)):''}</div>`).join(''),go('voice:'+c.id,'全部 '+list.length+' 条 ↗','flat'))
 }
 const topics=V.topics.map(t=>t[0])
 const sampleWords=[
  '胸口扣上后有点紧，里面穿薄针织衫时抬手会拉扯。','衣身空量有些大，希望胸围能再收一点。','个子不高，下摆再短一点更合适。',
  '希望衣长多两厘米，搭配长裙更好看。','手自然放下，袖口会遮住半个手掌。','抬手时肩部有些紧。','收到时扣件附近有一处线头，请帮忙核对。',
  '面料比预期挺，想进一步了解材质和护理方式。','两包分开发，第二包晚了一天。','版型和尺寸都合适，面料垂感很好。'
 ]
 command('rate',([a,b])=>{
  const {c,o}=U.lookup(a,b)
  P.must(V.canRate(c,o),'签收后可以填写一次。')
  const active=sizes.map((v,i)=>[i,v+' 码']).filter(([i])=>o.items[i]||o.rest[i])
  pane('写一条试穿反馈',product(c)+
   form('rate:'+U.pairId(c,o),`<input type="hidden" name="stars" value="3"><div class="ofRating" role="group" aria-label="试穿星级">
    ${Array.from({length:5},(_,i)=>btn('stars:'+(i+1),'★','flat','aria-label="'+(i+1)+' 星"')).join('')}<b></b></div>`+
   grid(select('试穿尺码','sku',active,active[0][0])+select('体验标签','topic',topics,0))+
   area('体验内容 · 模拟顾客可见','note','',4)+actions(btn('tryVoice','填入该标签的示例','flat'))+hint('仅在本账套演示店铺评价，请勿填写真实个人信息。'),'提交试穿反馈','rating'),U.orderLabel(c,o))
 })
 watch('rating',(f,h)=>{
  const n=f.n('stars')
  one('.ofRating b',h).textContent=['','很不满意','不太满意','一般','满意','很满意'][n]
  all('.ofRating button',h).forEach((b,i)=>{b.classList.toggle('selected',i<n);b.setAttribute('aria-pressed',String(i+1===n))})
 })
 command('stars',([n])=>set(formBox(),{stars:n}))
 command('tryVoice',()=>{const f=formBox(),n=read(f).n('topic');set(f,{note:sampleWords[n],stars:n===9?5:3})})
 submit('rate',(f,[id,n])=>post('rate',{id:+n,sku:f.n('sku'),stars:f.n('stars'),topic:f.n('topic'),note:f.v('note')},+id,'voice:'+id+':'+n))
 function wording(c,v){
  const first='谢谢你反馈'+P.colors[c.d.tone][0]+sizes[v.sku]+' 码的试穿感受。'
  const h=V.suggest(c,v.topic),grade=P.grade(c.d,v.sku)
  if(h)return first+'本款这个尺码的成衣'+P.fields[h.index]+'为 '+grade[h.index]+' cm。我们会把你提到的「'+topics[v.topic]+'」交给版房核对。需要换码时，欢迎通过原单联系我们。'
  if(v.topic<6)return first+'版房会复核尺码建议。'
  return first+['这处做工问题我们会交由质检核对，可通过订单会话补充具体位置。','本款面料为'+P.fabrics[c.d.fabric][0]+'，护理请以实物洗标为准。','很抱歉让你久等了。我们会根据订单记录逐包核对配送情况。','很高兴这次试穿合适，感谢分享。'][v.topic-6]
 }
 function replyBox(c,v){
  const key=c.id+':'+v.id,last=v.responses.at(-1)
  const past=v.responses.slice(0,last?-1:0).map(r=>row('proof:'+r.approval,'退回 · '+e(r.note),e(r.answer))).join('')
  const step=last?row('proof:'+last.seq,'客服拟稿　#'+last.seq,e(last.answer)):''
  const from=v.status==='visible'?
   step+actions(go('shop:'+c.id+':'+c.production.orders[v.id-1].store,'看店铺展示 ↗','flat'),btn('proof:'+last.approval,'复核凭证 ↗','flat')):
   v.status==='pending'?step+form('replyCheck:'+key,select('处理结果','pass',['批准，在模拟店铺展示','退回客服'],0)+area('意见 · 退回必填','note','',2,90),'主管确认'):
   (last?hint('主管退回　'+e(last.note),true):'')+form('answer:'+key,area('客服答复','answer',last?.answer||'',4,180)+actions(btn('writeAnswer:'+key,ico('spark')+'按评价拟稿','flat'))+
   hint('使用本地话术和实测规格生成，复核通过后才在店铺展示。'),'送主管复核')
  return panel('客服回应',from+past,tag(state[v.status],v.status==='visible'?'lime':v.status==='revise'?'hot':'sky'))
 }
 command('writeAnswer',([id,n],el)=>{
  const c=U.state.cards[id-1],v=V.get(c,+n)
  const apply=()=>set(el.form,{answer:wording(c,v)})
  if(el.form.elements.answer.value)return ask('重拟回复？',hint('替换当前输入框内的草稿。'),'确定',apply)
  apply()
 })
 submit('answer',(f,[id,n])=>post('reply',{id:+n,answer:f.v('answer')},+id))
 submit('replyCheck',(f,[id,n])=>post('replyCheck',{id:+n,pass:f.n('pass')===0,note:f.v('note')},+id))
 function improve(c,v){
  const f=v.fix,plan=V.suggest(c,v.topic),key=c.id+':'+v.id
  const stage=f?.stage
  const approved=stage==='verified',r=f?.target&&U.state.cards[f.target-1]
  const drawPair=r?`<div class="ofBeforeAfter">${go('design:'+c.id,draw(c)+'<span>V'+c.rev+'　原样</span>','flat')+ico('next')+go('design:'+r.id,draw(r)+'<span>V'+r.rev+'　新版</span>','flat')}</div>`:''
  let body
  if(!f)body=hint(V.topics[v.topic][3])+
   (plan?values([['M 码原值',P.fields[plan.index]+' '+plan.old+' cm'],['试样建议',plan.goal+' cm']]):'')+
   actions(btn('idea:'+key,'登记改版目标',plan?'main':''),btn('observe:'+key,'记录跟进意见',!plan?'main':''))+
   hint('单条反馈仅作打样参考。确认后会保留原样，另开新批。')
  else{
   body=row('proof:'+f.seq,stage==='noted'?'跟进意见':V.detail(f),e(f.note))+
    (stage==='proposed'?go('new:'+c.id+':3:v'+v.id,'套用目标，派生新版 →','main'):'')+drawPair
   if(approved)body+=row('proof:'+f.checked,sizes[v.sku]+' 码实测 '+f.actual+' cm　/　标准 '+f.standard+' cm',e(f.conclusion),tag('通过','lime'))+U.revisionLink(r)
   if(stage==='draft')body+=r.sealed?form('checkFit:'+key,
    pair(sizes[v.sku]+' 码目标',P.grade(r.d,v.sku)[f.field]+' cm')+pair('样衣实测',r.measurements.filter(m=>!m.first).at(-1).actual[f.field]+' cm')+
    area('回验记录','note','已按原反馈尺码复测，目标尺寸与新样相符。',3,120),'质检确认改版结果'):
    actions(go('design:'+r.id,D.card(r)[2]+' →','main'))
  }
  return panel('商品企划与版房',body,tag(stages[stage]||'待判断',approved?'lime':'sky'))
 }
 command('idea',([id,n])=>{
  const c=U.state.cards[id-1],v=V.get(c,+n),plan=V.suggest(c,v.topic)
  pane('新样衣目标',product(c)+hint(e(v.note))+
   form('improve:'+id+':'+n,grid(select('M 码基准项目','field',P.fields,plan?.index||0)+number('目标值 · cm','goal',plan?.goal||c.d.length))+
   '<div class="ofGoal"></div>'+area('打样说明','note',V.topics[v.topic][3],3,130),'发给版房','goal'),code(c)+' / 新版评估')
 })
 watch('goal',(f,h)=>{
  const c=U.state.cards[h.dataset.submitOf.split(':')[1]-1],k=f.n('field')
  const old=c.d[P.axes[k]],now=f.n('goal')
  one('.ofGoal',h).innerHTML=hint('原值 '+old+' cm　·　范围 '+P.limits[k].join(' – ')+' cm')+
   (B.int(now,...P.limits[k])&&now!==old?matrixSizes(c,k,now):hint('请输入与原值不同的目标尺寸。',true))
 })
 function matrixSizes(c,k,n){
  const before=sizes.map((_,s)=>P.grade(c.d,s)[k]),after=before.map(x=>x+n-before[1])
  return table(['cm',...sizes],[['原样',...before],['新版',...after]])
 }
 submit('improve',(f,[id,n])=>post('improve',{id:+n,field:f.n('field'),goal:f.n('goal'),note:f.v('note')},+id))
 command('observe',([id,n])=>{
  const c=U.state.cards[id-1],v=V.get(c,+n)
  pane('记录跟进意见',product(c)+hint(e(v.note))+
   form('observe:'+id+':'+n,area('处理依据','note',V.topics[v.topic][3],3,130)+hint('完成本次跟进，不派生新版样衣。'),'确认记录'))
 })
 submit('observe',(f,[id,n])=>post('watchVoice',{id:+n,note:f.v('note')},+id))
 submit('checkFit',(f,[id,n])=>post('validateFix',{id:+n,note:f.v('note')},+id))
 function feedback(){
  const all=D.allOrders(U.state).filter(({o})=>V.eligible(o))
  const lot=selected()
  const list=all.filter(({c})=>!lot||lot===c).map(r=>({...r,v:V.get(r.c,r.o.id)}))
  const ready=list.filter(r=>r.v).sort((a,b)=>b.v.seq-a.v.seq),waiting=list.filter(r=>!r.v)
  const score=ready.length?Number(B.sum(ready.map(x=>x.v.stars))/ready.length).toFixed(1):'—'
  const responded=ready.filter(x=>x.v.status==='visible').length,working=ready.filter(x=>x.v.fix?.stage==='draft').length
  const verified=ready.filter(x=>x.v.fix?.stage==='verified').length
  const main=ready.find(r=>r.o.id===+U.path[2])||ready[0]
  const compare=main?.v.topic<9?OfficeSignals.route(main.c,main.v.topic,main.v.sku):lot?'signals:'+lot.id:'signals'
  const head=heading('从试穿到改版',lot?code(lot):'顾客反馈　/　样衣回验',actions(lot?go('voice','所有批次 ↗','flat'):'',go(compare,'反馈对照'),go(lot?'cause:'+lot.id:'cause','售后追因'),go('service','售后会话'),go('shop','模拟店铺')))
  const numbers=values([['平均评分',score],['已回复',responded+' / '+ready.length],['回验中',working+' 件'],['改版验证',verified+' 项']])
  const candidates=panel('已签收 · 可写评价',waiting.map(r=>row('rate:'+U.pairId(r.c,r.o),U.orderLabel(r.c,r.o),e(r.c.d.name)+' · '+B.mix(r.o.items),'填写')).join('')||empty('本批暂无可评价订单。',go('orders','查看订单','flat')))
  if(!main)return head+split(candidates,panel('',empty('从已签收的订单填写体验。评价会进入店铺、客服和版房。',go('scenario','或接手「评价改版」情境 ↗','flat'))))
  const {c,v,o}=main
  const picks=panel('试穿反馈　'+ready.length,ready.map(r=>row('go:'+target(r.c,r.o),r.ref.ref+'　'+stars(r.v.stars),e(r.c.d.name)+'　'+sizes[r.v.sku]+' 码 · '+topics[r.v.topic],tag(state[r.v.status]),r===main?'active':'')).join(''))
  const card=panel(main.ref.ref+'　'+stars(v.stars),product(c)+`<blockquote>${e(v.note)}</blockquote>`+
   actions(tag(sizes[v.sku]+' 码 · '+topics[v.topic],'sky'),go(U.orderHref(c,o),'查看原单','flat'),btn('proof:'+v.seq,'查看凭证','flat')),tag(B.stores[o.store][0]))
  return head+panel('',numbers)+split(picks+candidates,card+replyBox(c,v)+improve(c,v),'reverse ofQueue')
 }
 function fixCard(c){
  const v=V.source(U.state,c)
  if(!v)return ''
  const f=v.fix
  return panel('来自顾客试穿',row('go:voice:'+c.parent+':'+v.id,V.detail(f)+'　/　'+sizes[v.sku]+' 码回验',e(f.note),tag(stages[f.stage],f.stage==='verified'?'lime':'')),
   c.sealed&&f.stage==='draft'?go('voice:'+c.parent+':'+v.id,'去回验 →','main'):'')
 }
 Object.assign(U,{publicVoice,ratingLink,fixCard})
 page('voice',feedback)
})()
