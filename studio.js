// Six interactive stations share the same sample, approved fields and handoffs.
// Automatic previews change the selection only. Nothing is sent to a store.
const Studio=(()=>{
 const el=$('#otherTool'),get=q=>el.querySelector(q)
 const names=['详情页','商品问答','评价分析','商品图','文档解析','短片分镜']
 const titles=['详情页制作','客服会话','评价分析','云纹外套 · YW-01','文档解析','短片分镜']
 const paths=[
  'M5 3h14v18H5z M8 8h8M8 12h8M8 16h5',
  'M3 4h18v13H9l-6 4z M7 9h10M7 13h6',
  'M3 3v18h18M7 16v-4m5 4V8m5 8V5',
  'M2 3h20v18H2z M2 16l6-6 4 4 3-3 7 7 M16 7h2',
  'M3 8V3h5m8 0h5v5M3 16v5h5m8 0h5v-5M7 8h10M7 12h10M7 16h5',
  'M3 4h18v16H3z M10 8l6 4-6 4z M3 8h3m-3 8h3m12-8h3m-3 8h3'
 ]
 const icon=d=>`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linejoin="round" stroke-linecap="round" stroke-width="1.6" aria-hidden="true"><path d="${d}"/></svg>`
 const arrow=icon('M4 12h16m-6-6 6 6-6 6')
 const jumpBtn=(dest,label,cls='studioLink')=>`<button class="${cls}" data-demo="${dest}">${label}${arrow}</button>`
 const pad=n=>String(n).padStart(2,'0')
 const safe=t=>String(t).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))
 const options=(label,items,selected,cls='')=>`<div role="group" aria-label="${label}" class="stChoices ${cls}">${items.map((x,i)=>`<button type="button" aria-pressed="${i===selected}">${x}</button>`).join('')}</div>`
 function bind(group,fn){
  const parent=get(group)
  Array.from(parent.children).forEach((button,i)=>button.onclick=()=>fn(i))
 }
 function choose(group,index){
  Array.from(get(group).children).forEach((button,i)=>button.setAttribute('aria-pressed',i===index))
 }
 function saveBlob(name,blob){
  const url=URL.createObjectURL(blob)
  const a=document.createElement('a')
  a.href=url
  a.download=name
  try{a.click()}finally{setTimeout(()=>URL.revokeObjectURL(url),10000)}
 }
 function download(name,text,type='text/plain'){
  saveBlob(name,new Blob(['\ufeff',text],{type:type+';charset=utf-8'}))
 }
 // Only use for private export canvases. Editor and delivery canvases stay live.
 async function encodeTemp(canvas,type='image/png',quality){
  try{return await new Promise(done=>canvas.toBlob(done,type,quality))}
  finally{canvas.width=canvas.height=0}
 }
 function revealPart(node){
  if(!reduced.matches&&el.closest('.inShot'))node.animate(
   [{opacity:.55,translate:'0 6px',filter:'blur(2px)'},{opacity:1,translate:'0 0',filter:'blur(0px)'}],
   {duration:430,easing:'cubic-bezier(.2,.8,.3,1)'})
 }

 const channels=['商品详情','种草笔记','直播手卡']
 const facts=[
  ['立领','立领沿颈侧收拢，肩线向下自然展开。','规格表 V3','领型'],
  ['三副盘扣','门襟用三副盘扣收合，扣结与衣身同色。','工艺单 V3','盘扣'],
  ['云纹刺绣','云纹沿下摆延伸，侧光下能看清针脚的起伏。','图案单 V3','刺绣'],
  ['面料成分','面料含 80% 羊毛、20% 聚酯纤维。','报告第 3 页','面料']
 ]
 const draft={channel:0,title:'云纹立领外套',include:[true,true,true,false],verified:false,message:'',approved:'',active:0}
 function copyLines(source){
  return facts.filter((_,i)=>source.include[i]&&(i!==3||source.verified)).map(f=>f[1])
 }
 function productText(source,price){
  return [source.title.trim(),...copyLines(source),'云白 · S / M / L / XL','标价 '+currency(price)].join('\n')
 }
 function copyText(){
  if(!draft.channel)return productText(draft,values[0])
  const lines=copyLines(draft)
  const title=draft.title.trim()
  if(draft.channel===2)return [title,...lines.map((line,i)=>'镜头 '+(i+1)+'　'+line),(priceReview().approved?'已审批到手价 ':'试算到手价 ')+currency(charge())+(priceReview().approved?'，以结算页为准。':'，以活动审核为准。')].join('\n')
  if(draft.channel===1)return [title,'近看细节，也看看转身时的轮廓。',...lines,'#中式穿搭 #云纹外套'].join('\n')
 }
 function creative(){
  el.innerHTML=`<div class="copyStage">
   <div class="copyVisual">
    <div class="copyModel"></div><div class="copyCurrent"></div>
    <div class="copyBody"><span class="edition">MNGATA　/　云白</span>
     <h2></h2><p></p><div class="copyLine"></div>
    </div>
    <div class="copySwatches">${['立领','盘扣','刺绣'].map((v,i)=>`<button aria-label="查看${v}细节"><i class="crop tile${[2,0,1][i]}"></i><span>${v}</span></button>`).join('')}</div>
   </div>
   <div class="copyFoot"><span></span>${jumpBtn(6,'更换主图')}${jumpBtn('film','制作分镜')}</div>
  </div>
  <aside class="stPanel copyPanel">
   <div>${options('内容渠道',channels,draft.channel,'copyChannels')}</div>
   <label>商品标题 <input id="copyTitle" maxlength="24" autocomplete="off" value="${safe(draft.title)}"></label>
   <div><div class="stRow"><h3>卖点与依据</h3>${jumpBtn(7,'查原件')}</div>
   <div class="copyChecks">${facts.map(([name,,source],i)=>`<label><input type="checkbox" ${draft.include[i]?'checked':''} ${i===3&&!draft.verified?'disabled':''}><b>${name}</b><small>${i===3&&!draft.verified?'待核实':source}</small></label>`).join('')}</div></div>
   <div class="copyActions"><p role="status"></p>${jumpBtn('inspectCopy','核对宣传用语','cta')}<button id="copyExport">下载文案草稿 ↓</button></div>
  </aside>`
  if(batch.photo){
   const canvas=document.createElement('canvas')
   copyPhoto(canvas,Math.min(1080,Math.max(540,Math.ceil(innerWidth*.42*devicePixelRatio))))
   get('.copyCurrent').append(canvas)
   get('.copyVisual').classList.add('hasPhoto')
  }
  const title=get('#copyTitle')
  title.oninput=()=>{draft.title=title.value;updateCopy()}
  bind('.copyChannels',i=>{draft.channel=i;updateCopy(true)})
  bind('.copySwatches',i=>{draft.active=i;updateCopy(true)})
  el.querySelectorAll('.copyChecks input').forEach((input,i)=>{
   input.onchange=()=>{
    draft.include[i]=input.checked
    if(input.checked)draft.active=i
    updateCopy(true)
   }
  })
  get('#copyExport').onclick=()=>download('YW-01-'+channels[draft.channel]+'-草稿.md','# '+copyText().split('\n').join('\n\n')+'\n\n模拟草稿 · 未发布\n\n'+facts.filter((_,i)=>draft.include[i]).map(f=>'- '+f[0]+' / '+f[2]).join('\n'))
  updateCopy()
 }
 function updateCopy(animate=false){
  const hasAny=draft.include.some(Boolean),title=draft.title.trim()
  get('.copyBody').classList.toggle('longTitle',Array.from(title).length>12)
  const selected=draft.include[draft.active]?draft.active:draft.include.findIndex(Boolean)
  const output=copyText()
  const message=!title?'请填写标题':!hasAny?'至少选择一个卖点':draft.approved===output?'已交给运营复核':'草稿 · 未发布'
  get('.copyBody h2').textContent=title||'云纹外套'
  get('.copyBody p').textContent=hasAny?facts[selected][1]:'请选择要展示的细节。'
  get('.copyLine').textContent=[currency(values[0])+'　/　S — XL','#中式穿搭　#云纹外套',(priceReview().approved?'已批 ':'试算 ')+currency(charge())+(priceReview().approved?'':'　·　价格待审')][draft.channel]
  get('.copyVisual').dataset.mode=draft.channel
  get('.copyVisual .edition').textContent=['MNGATA　/　云白','近看细节，也看看转身时的轮廓。','主播提词　/　'+(selected<0?'—':facts[selected][3])][draft.channel]
  get('.copyFoot span').textContent=batch.photo?'运营已选主图':'样衣图 · V3'
  get('.copyActions p').textContent=message
  get('.copyActions .cta').disabled=get('#copyExport').disabled=!title||!hasAny
  el.querySelectorAll('.copySwatches button').forEach((b,i)=>b.disabled=!draft.include[i])
  choose('.copySwatches',selected)
  choose('.copyChannels',draft.channel)
  if(animate)revealPart(get('.copyBody'))
 }

 // Reply only from the matching sample. Unknown requests stay with a person.
 const questions=[
  ['这件能机洗吗？','洗标 · YW-01','仅限手洗','这款外套的洗标注明仅限手洗，请按洗标手洗，避免机洗。','洗护建议','wash',/机洗|手洗|洗护|怎么洗|水洗/],
  ['S 码的袖口多宽？','规格表 V3 · S','13 ± 0.3 cm','S 码袖口平量为 13 厘米，允许偏差 0.3 厘米。建议平铺一件合身外套，对比袖口宽度。','批次追溯','trace',/袖口|袖宽/],
  ['这件外套防水吗？','检测报告 · 第 3 页','无防水依据','目前没有这款的防水检测依据，我先请商品同事帮您核实。','查检测报告',7,/防水|防雨|淋雨/,true],
  ['优惠后多少钱？','活动单 · YW-01','','','活动试算',10,/优惠|便宜|价格|多少钱|到手|折扣/],
  ['已经发货，还能改地址吗？','订单行 · SO-041','已交承运商','包裹已交给承运商。我会转物流同事核实能否拦截，收到回执后再与您确认。','物流回查','refundTransit',/地址|改址|改派|拦截/,true],
  ['面料成分是什么？','检测报告 · 第 3 页','','','文档解析',7,/成分|材质|面料|羊毛/],
  ['洗过了还能退吗？','售后规则 · 例外复核','需核实订单与商品状态','请提供订单号和商品情况，我会请售后同事结合下单时的条款核实处理方案。','退换工单',2,/退货|退换|退款|能退|赔偿|退了多少|换货|到账/,true]
 ]
 const chat={index:0,custom:'',history:new Map(),pending:'',review:null}
 function matchQuestion(text){
  const q=text.normalize('NFKC').toLowerCase()
  const styles=q.match(/[a-z]{2,6}[- ]?\d+[\da-z]*/g)||[]
  if(/其他款|另一款|别款|别的款|其它款|另外一款|其他型号/.test(q)||styles.some(id=>! /^(yw[- ]?01|so[- ]?0(36|41|63))$/.test(id)))return -1
  const matches=questions.map((row,i)=>row[6].test(q)?i:-1).filter(i=>i>=0)
  // Refund and return requests take precedence over the garment-care topic.
  if(matches.includes(6)&&matches.every(i=>[0,1,6].includes(i)))return 6
  if(matches.length!==1)return -1
  const i=matches[0]
  if(i===1){
   const size=q.replace(/cm/g,'')
   if(!/(^|[^a-z])s(?![a-z])|小码/.test(size)||/xs|[mlx]|大码|中码|加大|男款|女款/.test(size))return -1
  }
  if(i===4&&/已签收|待发货|未发货|没发货|还没发|还未发|so[- ]?0(36|63)/.test(q))return -1
  if(i===3&&/叠加|能用|同享|单独|补差|退差/.test(q))return -1
  return i
 }
 function reply(){
  const k=chat.index,row=questions[k]||['','资料库 · 仅限 YW-01','没有匹配条目','现有资料还不能确认这个问题。我会请人工客服核实后再答复。','转接规则',null,null,true]
  let [question,source,value,body,action,url,,manual]=row
  const custom=chat.custom.normalize('NFKC')
  if(k<0&&/袖口|袖宽/.test(custom)&&!/(其他款|另一款|[a-z]{2,6}[- ]?\d)/i.test(custom)){
   body='目前仅核实了云纹外套 S 码的袖口尺寸。请确认款号和所选尺码，我会请同事查对应的规格表。'
  }
  if(k===3){
   const review=priceReview()
   manual=!review.approved
   value=review.exception||(manual?'价格未审批':currency(charge()))
   body=manual?'该活动的优惠尚未确认，暂时无法承诺到手价。我会请运营核实。':'本次活动审核通过的到手价为 '+currency(charge())+'，实际优惠以订单结算页为准。'
   if(review.exception){url=1;action='核对改价单'}
  }
  if(k===4&&SopRecord.order.at===1&&!SopRecord.order.issue){
   value=checks[2][3]?'已回查改派记录':'承运商已拦截'
   body=checks[2][3]?'已核对改派回执，请查看订单中的物流进度。':'已收到承运商的拦截回执。改派仍需物流同事核实，确认后再通知您。'
   manual=!checks[2][3]
  }
  if(k===5){
   manual=!draft.verified
   value=manual?'含量待复核':'80% 羊毛 · 20% 聚酯纤维'
   body=manual?'成分资料正在复核中，我先请同事帮您查验原件。':'已核对面料检测报告，这款面料含 80% 羊毛、20% 聚酯纤维。'
  }
  if(k===6){
   if(/SO[- ]?036|未发货|待发货|还没发/i.test(custom))url='refundNew'
   else if(/SO[- ]?041|在途|运输中/i.test(custom))url='refundTransit'
   else if(/SO[- ]?063|已签收/i.test(custom))url='refundReceived'
   if(/SO[- ]?063/i.test(custom)&&/退款|到账|退了多少/.test(custom)){
    const {approved,phase}=RefundLab.data
    source='原单 · SO-063 / 01'
    if(phase===1){value='退款待回查';body='退款申请已提交，尚未收到回执。我会按原单核实进度，不会重复提交。'}
    if(phase===2){value='已退 '+currency(approved/100);body='退款单 RF-063-01 已回查，本次已退 '+currency(approved/100)+'。请核对原支付渠道的入账明细。';manual=false}
    if(phase){action='查看退款原单';url='settle'}
   }
  }
  if(chat.custom)question=chat.custom
  return {question,source,value,body,action,url,manual,key:question+'\n'+body+'\n'+value}
 }
 function proofView(k,manual,source){
  if(k===0)return '<div class="evidencePhoto care">'+icon('M2 7l3 13h14l3-13M4 11q2-2 4 0l2 1M11 13V6a1 1 0 0 1 2 0v4-6a1 1 0 0 1 2 0v6-5a1 1 0 0 1 2 0v6-4a1 1 0 1 1 2 0v5q0 5-5 5h-2l-4-4q-1-2 1-2z')+'</div>'
  if(k===1)return '<div class="evidencePhoto sleeve"><div>V3　/　S</div></div>'
  const records={
   2:['检测项目',[['成分检测','有记录'],['防水检测','未提供']]],
   3:['活动试算',[['商品标价',currency(values[0])],['叠加优惠','− '+currency(values[1])],['审批底价',currency(values[2])]]],
   4:['SO-041',[['仓库','已出库'],['承运商','已揽件'],['改派',manual?'待确认':'已核对']]],
   5:['纤维成分',[['羊毛',manual?'待核实':'80%'],['聚酯纤维','20%']]],
   6:source.includes('SO-063')?['RF-063-01',[['实付','¥399'],['此前已退','¥30'],['回执',manual?'待回查':'已入账']]]:['退换核验',[['订单日期','待核对'],['衣物状态','待核对']]]
  }
  if(k<0)return '<div class="evidencePhoto missingProof">'+icon('M16 16l5 5 M18 10a8 8 0 1 1-16 0a8 8 0 1 1 16 0 M7 10h6')+'</div>'
  const [label,fields]=records[k]
  return `<div class="evidencePhoto chatSlip"><strong>${label}</strong>${fields.map(([name,v])=>'<div><span>'+name+'</span><em>'+v+'</em></div>').join('')}</div>`
 }
 function conversation(){
  el.innerHTML=`<div class="chatRoom">
   <div class="chatProduct"><div class="portrait"></div><strong>云纹外套<small>YW-01　/　售前与售后</small></strong><span>模拟会话</span></div>
   <div class="chatTurns" aria-live="polite"></div>
   <div class="chatBottom"><div class="chatQueue">${questions.map((q,i)=>`<button>${['洗护','尺码','防水','活动价','改地址','成分','退换'][i]}</button>`).join('')}</div>
   <form class="askBox"><input aria-label="模拟顾客提问" maxlength="100" placeholder="代顾客提问，如这件能机洗吗？" autocomplete="off"><button aria-label="提交模拟问题">${arrow}</button></form></div>
  </div>
  <aside class="stPanel chatProof"><div class="stRow"><h3>回复依据</h3><span>款号匹配</span></div>
   <div class="chatProofBody"></div>
   <div><p class="chatStatus" role="status"></p><button class="cta"></button></div>
  </aside>`
  bind('.chatQueue',i=>{
   if(chat.review)StationDesk.releaseTrip()
   chat.index=i;chat.custom='';renderChat()
  })
  const form=get('.askBox'),input=form.querySelector('input')
  input.value=chat.pending
  input.oninput=()=>chat.pending=input.value
  form.onsubmit=e=>{
   e.preventDefault()
   const text=input.value.trim()
   if(!text){input.focus();return}
   if(chat.review)StationDesk.releaseTrip()
   chat.index=matchQuestion(text);chat.custom=text;chat.pending=input.value=''
   renderChat()
  }
  get('.chatProof .cta').onclick=()=>{
   const {key,manual}=chat.review||reply()
   if(chat.history.has(key))chat.history.delete(key)
   else chat.history.set(key,manual?'已转人工 · 待接手':'已采用 · 保存在本次演示')
   renderChat()
  }
  renderChat()
 }
 function reviewedChat(rec){
  const status=chat.history.get(rec.key),answer=get('.chatTurns')
  const turn=(role,label,text)=>`<div class="${role}"><small>${label}</small><p>${safe(text)}</p></div>`
  const response=status?'客服 · 已采用':'客服 · 已审拟答'
  answer.classList.add('chatReviewed')
  answer.innerHTML=turn('visitor','顾客',rec.question)+
   (rec.first?turn('operator','客服 · 初次答复',rec.first):'')+
   (rec.follow?turn('visitor','顾客 · 追问',rec.follow):'')+
   turn('operator',response,rec.second||rec.body)
  answer.scrollTop=answer.scrollHeight
  get('.chatProof .stRow span').textContent='岗位回执'
  get('.chatProofBody').innerHTML=`<div class="evidencePhoto chatSlip">
   <strong>模拟复核记录</strong><div>任务<em>${safe(rec.id)}</em></div>
   <div>款号<em>YW–01</em></div></div>
   <span>${safe(rec.label)}　·　${safe(rec.receipt)}</span><b>${safe(rec.proof)}</b>
   <button type="button" class="studioLink" data-return-chat>回到原会话 ↗</button>`
  get('[data-return-chat]').onclick=()=>StationDesk.releaseTrip()
  get('.chatStatus').textContent=status||'待客服采用　·　仅限模拟会话'
  get('.chatProof .cta').textContent=status?'撤销采用':'采用已审答复'
  choose('.chatQueue',-1)
  revealPart(answer.lastElementChild)
 }
 function renderChat(){
  if(chat.review)return reviewedChat(chat.review)
  const {question,source,value,body,action,url,manual,key}=reply()
  const status=chat.history.get(key)
  const answer=get('.chatTurns')
  answer.classList.remove('chatReviewed')
  answer.innerHTML=`<div class="visitor"><small>顾客</small><p>${safe(question)}</p></div>
    <div class="operator"><small>${manual?'客服接待建议':status?'客服回复':'客服助手 · 建议回复'}</small><p>${body}</p></div>`
  answer.scrollTop=answer.scrollHeight
  get('.chatProof .stRow span').textContent=chat.index<0?'待核对':manual?'需要复核':'有匹配依据'
  const next=url==='wash'?'<p>洗标与本款一致。仅回答已确认的洗护方式。</p>':url==null?
   '<button class="studioLink" data-catalog="自助工单处理与转人工">转接规则 ↗</button>':jumpBtn(url,action)
  get('.chatProofBody').innerHTML=`${proofView(chat.index,manual,source)}
   <span>${source}</span><b>${value}</b>${next}`
  get('.chatStatus').textContent=status||(manual?'需人工处理 · 暂不承诺':'有资料支持 · 人工确认后采用')
  get('.chatProof .cta').textContent=status?'重新处理':manual?'模拟转人工':'采用回复'
  choose('.chatQueue',chat.index)
  revealPart(answer.lastElementChild)
 }

 const topics=[
  ['袖口偏紧',cuffLots.map(row=>row[1]),['扣起来有点紧，放下手臂还好。','S 码抬手时袖口勒，换了同款还是有点紧。','里面加针织衫，手腕这里略紧。'],'量袖口','trace'],
  ['盘扣松动',[1,1,2],['最上面那副扣子有些松。','扣眼边缘有线头。','第二副盘扣往外翘，想看看能不能加固。'],'查缝制工序','quality'],
  ['颜色差异',[0,2,1],['','实物比主图暖一些，是云白吗？','房间里看起来偏米色。'],'对照主图',6]
 ]
 const reviews={topic:0,lot:1,log:new Set()}
 function analysis(){
  el.innerHTML=`<div class="reviewStage">
   <div class="stRow"><h2>哪一批反馈最集中？</h2><span>S 码　/　签收后 14 天</span></div>
   ${options('反馈主题',topics.map(([name,counts])=>name+'　'+counts.reduce((a,b)=>a+b)),reviews.topic,'reviewFilters')}
   <div class="reviewBars">${cuffLots.map(([lot,,n,,line])=>`<button><span>${lot} 批<small>${line}</small></span><i></i><strong></strong></button>`).join('')}</div>
   <div class="reviewScale"><i></i>一格代表一件　·　每批 40 件<span></span></div>
  </div>
  <aside class="stPanel reviewPanel">
   <div class="stRow"><h3>回看原话</h3><button class="studioLink" data-reviews>复核记录 ↗</button></div>
   <div class="reviewQuote"></div><div class="reviewActions"></div>
  </aside>`
  bind('.reviewFilters',i=>{
   reviews.topic=i
   const counts=topics[i][1]
   reviews.lot=counts.indexOf(Math.max(...counts))
   renderReview()
  })
  bind('.reviewBars',i=>{reviews.lot=i;renderReview()})
  renderReview()
 }
 function renderReview(){
  const {topic,lot}=reviews
  const [label,counts,quotes,action,route]=topics[topic],k=topic+'-'+lot
  const [id,,n,,line]=cuffLots[lot]
  const count=counts[lot],total=counts.reduce((a,b)=>a+b,0)
  choose('.reviewFilters',topic);choose('.reviewBars',lot)
  el.querySelectorAll('.reviewBars button').forEach((b,i)=>{
   b.querySelector('i').innerHTML=Array.from({length:n},(_,j)=>`<i class="${j<counts[i]?'flagged':''}" style="--i:${j}"></i>`).join('')
   b.querySelector('strong').innerHTML=counts[i]/n*100+'%<small>'+counts[i]+' / '+n+' 件</small>'
  })
  get('.reviewScale span').textContent=label+' · '+total+' 件反馈'
  get('.reviewQuote').innerHTML=`<div class="reviewCrop ${['sleeve','crop tile0','crop tile2'][topic]}"></div>
   <span>YW-01　/　${id} 批　·　${line}</span>
   <blockquote>${count?'“'+quotes[lot]+'”':'该批未收到同类反馈。'}</blockquote>
   <p>${count?'该批占同类反馈的 '+Math.round(count/total*100)+'%。'+(count===Math.max(...counts)?'先复核这一批的记录。':'建议同时复核反馈最多的批次。'):'无原文样本，暂不生成复核单。'}</p>`
  const added=reviews.log.has(k)
  get('.reviewActions').innerHTML=`<button class="cta" ${!count?'disabled':''}>${added?'查看复核单':'生成复核单'}</button>${jumpBtn(route,action)}`
  get('.reviewActions .cta').onclick=()=>{
   reviews.log.add(k)
   get('.reviewActions .cta').textContent='查看复核单'
   ReviewDesk.open(k)
  }
  revealPart(get('.reviewQuote'))
 }
 const docs={row:1,clear:false}
 const fields=[
  ['款号','YW-01','商品主档','当前款号与归档样衣一致。'],
  ['门襟','三副盘扣','工艺单 V3','对照样衣核对数量和扣位。'],
  ['袖口平量 · S 码','13 ± 0.3 cm','规格表 V3','用 12.7 至 13.3 厘米作为本款抽检范围。'],
  ['羊毛','80%','检测报告 P.03','扫描件首位不清晰，请与清晰原件逐字核对。'],
  ['聚酯纤维','20%','检测报告 P.03','同一行可读。总含量需等待羊毛字段核准。']
 ]
 function documentDesk(){
  el.innerHTML=`<div class="scanStage">
   <div class="scanHeader"><strong>原件定位</strong><span>YW-01　/　模拟档案</span></div>
   <div class="paper">
    <div class="paperHead"><div><b>MNGATA</b><span>云纹外套　/　模拟资料</span></div><strong>工艺与检测摘要</strong></div>
    <div class="paperBody">
     <div class="paperLook"><div></div><span>云白　/　V3</span></div>
     <div class="paperFields">${fields.map(([name,value],i)=>`<button><span>${name}</span><strong>${i===3?'<em>8</em>0%':value}</strong></button>`).join('')}</div>
    </div>
    <div class="paperTail"><span>批号　YW-01-A　　样品　面料</span><strong></strong></div>
   </div>
  </div>
  <aside class="stPanel scanPanel"><div class="stRow"><h3>提取字段</h3><span></span></div>
   <div class="scanFields">${fields.map(([name])=>`<button><span>${name.split(' · ')[0]}</span><b></b></button>`).join('')}</div>
   <div class="scanAction"><span></span><p></p><button class="cta"></button></div>
  </aside>`
  for(const group of ['.scanFields','.paperFields'])bind(group,i=>{docs.row=i;renderDocument()})
  get('.scanAction button').onclick=()=>{
   if(draft.verified){goDemo(3);return}
   if(docs.row!==3)docs.row=3
   else if(!docs.clear)docs.clear=true
   else{
    draft.verified=true
    draft.include[3]=true
    draft.active=3
   }
   renderDocument()
  }
  renderDocument()
 }
 function renderDocument(){
  const i=docs.row,checked=draft.verified
  for(const group of ['.scanFields','.paperFields'])choose(group,i)
  get('.paper').classList.toggle('unreadable',!docs.clear)
  get('.paperTail strong').textContent=checked?'已复核':docs.clear?'清晰原件':'扫描件'
  get('.scanPanel .stRow span').textContent=checked?'5 / 5 已核对':'1 项待核实'
  el.querySelectorAll('.scanFields button').forEach((button,n)=>{
   button.classList.toggle('attention',n===3&&!checked)
   button.querySelector('b').textContent=n===3&&!checked?(docs.clear?'80% · 待确认':'?0%'):fields[n][1]
  })
  get('.scanAction span').textContent=fields[i][2]
  get('.scanAction p').textContent=checked?'已同步至详情页和商品问答。':i===3&&docs.clear?'原件显示羊毛 80%，聚酯纤维 20%。请核对后确认。':fields[i][3]
  get('.scanAction button').textContent=checked?'查看详情草稿':i!==3?'定位模糊字段':docs.clear?'确认并同步':'对照清晰原件'
  revealPart(get('.scanAction p'))
 }

 // A silent animatic of the supplied stills. Timing and caption export share
 // one timeline and the same visible playhead.
 const shots=[
  {name:'正面',caption:'云纹外套',seconds:3},
  {name:'立领',caption:'立领收住颈侧线条',seconds:3},
  {name:'门襟',caption:'三副盘扣，顺势而下',seconds:2},
  {name:'下摆',caption:'云纹，在光里起伏',seconds:3},
  {name:'背面',caption:'转身，披肩垂落',seconds:3}
 ]
 const clip={at:0,time:0,edited:false}
 const duration=()=>shots.reduce((a,x)=>a+x.seconds,0)
 const clipStart=i=>shots.slice(0,i).reduce((a,x)=>a+x.seconds,0)
 const timecode=t=>'00:'+pad(Math.floor(t))
 let frame=0,lastFrame=0
 function storyboard(){
  el.innerHTML=`<div class="filmStage">
   <div class="filmMonitor">
    <div class="filmFrames">${shots.map(()=>'<div><canvas></canvas></div>').join('')}</div>
    <div class="filmTitle"><span>YW-01　/　分镜预演</span><span></span></div>
    <strong></strong>
   </div>
   <div class="filmEdit">
    <div class="filmControl"><button id="filmPlay" data-tour-start></button><output></output>
     <input type="range" id="filmTime" aria-label="分镜时间" min="0" step=".01"><small>静帧预演</small></div>
    <div class="filmCuts">${shots.map((shot,i)=>`<button><canvas></canvas><span>${pad(i+1)}　${shot.name}</span></button>`).join('')}</div>
   </div>
  </div>
  <aside class="stPanel filmPanel">
   <div class="stRow"><h3>镜头脚本</h3><span></span></div>
   <label>当前字幕<input maxlength="20" id="filmCaption"></label>
   <div><h4>镜头时长</h4>${options('镜头时长',['2 秒','3 秒','4 秒'],shots[clip.at].seconds-2,'durations')}</div>
   <div><h4>取景</h4>${options('短片画幅',['横屏 16:9','竖屏 9:16'],clip.vertical?1:0,'format')}</div>
   <div class="filmOutput"><p>逐镜核对字幕、实拍细节和授权。</p><button class="cta">下载字幕 SRT ↓</button></div>
  </aside>`
  bind('.filmCuts',i=>seek(clipStart(i),true))
  bind('.durations',i=>{
   shots[clip.at].seconds=i+2
   seek(clipStart(clip.at),true)
  })
  bind('.format',i=>{clip.vertical=!!i;choose('.format',i);project()})
  get('#filmCaption').oninput=e=>{
   clip.edited=true
   shots[clip.at].caption=e.target.value
   get('.filmMonitor strong').textContent=e.target.value
  }
  get('#filmTime').oninput=e=>seek(+e.target.value)
  get('#filmPlay').onclick=()=>{
   if(get('#filmPlay').dataset.running==='true')park($('#bench'))
   else $('#bench').dispatchEvent(new Event('starttour'))
   syncFilm()
  }
  get('.filmOutput button').onclick=()=>{
   const stamp=t=>'00:'+timecode(t)+',000'
   let subtitle=0
   const lines=shots.map((s,i)=>s.caption.trim()?`${++subtitle}\n${stamp(clipStart(i))} --> ${stamp(clipStart(i+1))}\n${s.caption.trim()}`:'').filter(Boolean)
   if(!lines.length){get('.filmOutput p').textContent='请至少保留一句字幕。';return}
   download('云纹外套-YW-01.srt',lines.join('\n\n')+'\n')
   get('.filmOutput p').textContent=subtitle+' 段字幕 · '+duration()+' 秒'
  }
  if(!clip.edited)shots[0].caption=draft.title.trim()||'云纹外套'
  filmSize.observe(get('.filmMonitor'))
  project()
  seek(clip.time,true)
 }
 function renderFilm(){project();syncFilm()}
 let projection=''
 const filmSize=new ResizeObserver(()=>{if(tool===5&&editorNearby)project()})
 function releaseFilm(){
  projection=''
  for(const c of el.querySelectorAll('.filmFrames canvas,.filmCuts canvas')){
   if(c.width)c.width=c.height=0
  }
 }
 function project(){
  const monitor=get('.filmMonitor')
  if(!monitor)return
  monitor.classList.toggle('vertical',!!clip.vertical)
  if(mediaState!=='ready'||!editorNearby||!monitor.clientHeight)return
  // Tall cuts also provide the source for a wide thumbnail strip.
  const height=clip.vertical?900:previewHeight(monitor.clientHeight,900,288)
  const key=[settings.scene,clip.vertical,height].join('/')
  if(projection===key)return
  const still=document.createElement('canvas')
  const frames=el.querySelectorAll('.filmFrames canvas'),cuts=el.querySelectorAll('.filmCuts canvas')
  for(const [i,id] of [0,1,3,4,2].entries()){
   const c=frames[i],thumb=cuts[i]
   const width=clip.vertical?506:Math.round(height*16/9)
   if(c.height!==height)c.height=height
   if(c.width!==width)c.width=width
   const ctx=c.getContext('2d')
   if(id<3){
    // Use the room at full width, with the subject centered in both formats.
    draw(still,{...settings,look:id,shift:50,zoom:100,ratio:1},false,false,16/9,clip.vertical?960:height)
    const w=still.width,h=still.height
    const rw=c.width/c.height,sw=Math.min(w,h*rw),sh=sw/rw
    ctx.drawImage(still,(w-sw)/2,id===1?0:(h-sh)/2,sw,sh,0,0,c.width,c.height)
   }else{
    const size=620,sw=clip.vertical?size*9/16:size,sh=clip.vertical?size:size*9/16
    ctx.drawImage(demoImages.sheet,(id===3?3:630)+(size-sw)/2,(size-sh)/2+3,sw,sh,0,0,c.width,c.height)
   }
   if(thumb.width!==240)thumb.width=240
   if(thumb.height!==135)thumb.height=135
   thumb.getContext('2d').drawImage(c,0,(c.height-c.width*9/16)/2,c.width,c.width*9/16,0,0,240,135)
  }
  still.width=still.height=0
  projection=key
 }
 function seek(time,refresh=false){
  clip.time=Math.min(duration(),time)
  const index=shots.findIndex((s,i)=>clip.time<clipStart(i+1))
  const i=index<0?shots.length-1:index
  if(clip.at!==i||refresh){
   clip.at=i
   choose('.filmCuts',i);choose('.durations',shots[i].seconds-2)
   get('#filmCaption').value=get('.filmMonitor strong').textContent=shots[i].caption
   get('.filmPanel .stRow span').textContent=pad(i+1)+' / '+pad(shots.length)
   get('.filmTitle span:last-child').textContent=shots[i].name
   el.querySelectorAll('.filmFrames > div').forEach((box,k)=>box.classList.toggle('on',k===i))
   el.querySelectorAll('.filmCuts button').forEach((b,k)=>b.style.flexGrow=shots[k].seconds)
   get('#filmTime').max=duration()
  }
  get('#filmTime').value=clip.time
  const counter=get('.filmControl output'),stamp=timecode(clip.time)+' / '+timecode(duration())
  if(counter.textContent!==stamp)counter.textContent=stamp
  const pct=(clip.time-clipStart(i))/shots[i].seconds
  get('.filmFrames .on').style.setProperty('--push',reduced.matches?1:1+.044*pct)
  get('.filmCuts').style.setProperty('--mark',clip.time/duration()*100+'%')
 }
 function syncFilm(){
  cancelAnimationFrame(frame)
  lastFrame=0
  if(tool!==5||!get('#filmPlay'))return
  const run=mediaState==='ready'&&$('#bench').matches('.inShot:not([data-manual])')&&!document.hidden&&!$('dialog[open]')
  const button=get('#filmPlay')
  button.disabled=mediaState!=='ready'
  button.dataset.running=String(run)
  button.innerHTML=icon(run?'M8 5v14m8-14v14':'M7 4l13 8-13 8z')
  button.setAttribute('aria-label',run?'暂停分镜':'播放分镜')
  if(!run)return
  function advance(t){
   if(lastFrame&&t-lastFrame<30){frame=requestAnimationFrame(advance);return}
   const dt=lastFrame?Math.min(150,t-lastFrame):0
   lastFrame=t
   seek((clip.time+dt/1000)%duration())
   frame=requestAnimationFrame(advance)
  }
  frame=requestAnimationFrame(advance)
 }
 const monitor=new MutationObserver(syncFilm)
 monitor.observe($('#bench'),{attributes:true,attributeFilter:['class','data-manual']})
 for(const d of $$('dialog'))monitor.observe(d,{attributes:true,attributeFilter:['open']})
 document.addEventListener('visibilitychange',syncFilm)
 function mount(i){
  filmSize.disconnect()
  releaseFilm()
  const photo=get('.copyCurrent canvas')
  if(photo)photo.width=photo.height=0
  el.replaceChildren()
  el.dataset.station=i
  if(i!==3)[creative,conversation,analysis,null,documentDesk,storyboard][i]()
  syncFilm()
 }
 function preview(){
  if(tool===0){
   for(let n=1;n<=4;n++){
    const i=(draft.active+n)%4
    if(draft.include[i]){draft.active=i;updateCopy(true);break}
   }
  }else if(tool===1&&!chat.pending&&!chat.review){
   chat.custom='';chat.index=(chat.index+1)%questions.length;renderChat()
  }else if(tool===2){
   reviews.lot=(reviews.lot+1)%3
   renderReview()
  }else if(tool===4){
   docs.row=(docs.row+1)%fields.length;renderDocument()
  }
  return [3800,5500,4100,0,3150,4000][tool]
 }
 function refresh(){
  if(tool===0&&get('.copyBody'))updateCopy()
  if(tool===1&&get('.chatTurns'))renderChat()
 }
 return {names,titles,icon,paths,topics,mount,preview,renderFilm,releaseFilm,refresh,draft,chat,reviews,docs,copyText,productText,safe,download,saveBlob,encodeTemp,reply,shots,clip}
})()

function openTool(i){
 if(i!==3)releaseEditor()
 if(editorNearby&&(i===3||i===5))ensureMedia()
 tool=i;mark('#apps',i)
 $('#toolName').textContent=Studio.titles[i]
 for(const sel of ['#photoDesk','#inspector','#bench .tools>div'])$(sel).hidden=i!==3
 $('#otherTool').hidden=i===3
 Studio.mount(i)
 if(mediaState!=='ready'&&(i===3||i===5))$(i===3?'.imageSpace':'.filmMonitor').append(mediaNotice)
 if(i===3)updateEditor()
}
buttons('#apps',Studio.names.map((v,i)=>Studio.icon(Studio.paths[i])+v),openTool)
openTool(3)
$('#review').onchange()
