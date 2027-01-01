// Import a copy. Approved output can only be placed in a draft by hand.
 // The original approval, inventory and fulfillment ledgers remain authoritative.
const StationLinks=(()=>{
 const B=StationBook
 const contexts={
  home:'01-02 16-01 09-03',overview:'18-02 16-03 18-04',planning:'18-02 18-01 15-01',scene10:'15-02 15-03 15-04',
  cost:'11-04 11-06 16-01',schedule:'16-03 16-02 16-04',quality:'17-01 17-03 17-04',
  swim:'01-02 05-07 01-01',sop:'05-02 05-07 09-14',bench:'07-05 06-04 09-06',examples:'05-07 10-03 14-15',
  scene25:'01-01 02-04 01-04',profit:'18-04 03-06 12-06',scene21:'03-05 18-03 03-04',stock:'03-03 03-05 03-09',
  scene18:'09-07 09-08 09-14',scene26:'10-03 09-03 12-07',trace:'17-02 17-05 15-05',
  cockpit:'18-03 14-01 18-05',handoffs:'14-02 14-05 18-05',scene24:'14-10 14-12 14-15',
  systems:'11-06 11-05 03-03',scene22:'14-08 14-09 14-13',scene39:'18-06 18-07 18-08',
  scene12:'13-06 13-07 13-08',scene20:'18-09 18-10 13-09',contact:'18-06 18-07 18-09'
 }
 const ids=key=>(contexts[key]||contexts.home).split(' ')
 const page=()=>Journey.current()?.id||'home'
 const directory=()=>`<div class="wsHere"><b>${page()==='home'?'精选实操':'本页实操'}</b>
  ${ids(page()).map(id=>`<button data-ws-open="${id}" data-ws-from="page" aria-haspopup="dialog">${Studio.safe(B.all.get(id).name)} ↗</button>`).join('')}</div>`
 const grant=(id,x={},note='',art={})=>({id,x,note,art})
 const claim=t=>/防水|防雨|不透水/.test(t)?1:/三副|盘扣/.test(t)?2:/云纹|刺绣/.test(t)?3:0
 const quote=()=>grant('01-02',{price:values[0],cut:values[1],extra:0,floor:values[2]},priceReview().summary)
 const request=()=>grant('05-07',{target:charge(),price:priceGate.pending??charge(),proof:priceReview().approved?0:1},'改价单　'+priceReview().status)
 const picture=id=>grant(id,{scene:settings.scene,look:settings.look,ratio:settings.ratio},'所选主图构图',{shift:Math.max(15,Math.min(85,settings.shift)),zoom:Math.min(150,Math.max(100,settings.zoom))})
 function feedback(topic,lot){
  const [title,counts]=Studio.topics[topic]
  return grant('04-05',{topic,lot,n:40,bad:counts[lot]},title+' · '+cuffLots[lot][0]+' 批')
 }
 function bench(){
  switch(tool){
   case 0:{
    const body=Studio.copyText()
    return grant('05-01',{claim:claim(body)},'详情页草稿，审核前核对原始资料。',{copy:body})
   }
   case 1:{
    const {manual,body,question}=Studio.reply(),i=Studio.chat.index
    if(i===3)return quote()
    if(i===5)return grant('14-04',{proof:+manual},question)
    if(i===4)return grant('10-03',{proof:+manual},question)
    const [id,route]=i===0?['09-06','care']:i===1?['09-07','size']:i===2?['14-14','rain']:
     i===6?(!manual?['09-16','refund']:['09-08','after']):['09-06','unknown']
    const copy=i<0||i===2||route==='after'?'':body
    return grant(id,{proof:i===2?0:Number(!!manual)},'商品问答　/　'+(manual?'转交核实':'有匹配依据'),{copy,inquiry:{text:question,route}})
   }
   case 2:return feedback(Studio.reviews.topic,Studio.reviews.lot)
   case 3:return picture('07-05')
   case 4:return grant('14-04',{proof:+!Studio.draft.verified},'报告 P03 · '+(Studio.draft.verified?'成分已复核':'成分待确认'))
   case 5:{
    const clips=Studio.shots,start=clips[0].seconds+clips[1].seconds
    return grant('07-07',{start,cue:start,duration:clips[2].seconds},'门襟镜头　/　'+clips[2].caption)
   }
  }
 }
 function procedure(){
  if(proc===0){
   if(step===0)return grant('15-01',{ver:0},'资料归档 · 云白 V3')
   if(step===1)return grant('14-04',{proof:+!Studio.draft.verified},'主档资料 · 成分核对')
   if(step===2)return grant('07-02',{...picture('07-02').x,proof:+(selectedParts.size!==3)},'上新三处样衣细节')
   const body=Studio.copyText()
   return grant('05-01',{claim:claim(body)},'核查上新稿',{copy:body})
  }
  if(proc===1)return step===0?quote():step===1?grant('05-04',{price:charge(),floor:values[2]},priceReview().status):request()
  const {at,issue}=SopRecord.order
  const ref=['SO-036','SO-041','SO-063'][at]
  if(step===0)return grant(at===2?'09-15':'10-01',at===2?{proof:0}:{proof:+(at===1),units:1},ref+' · 订单行核对')
  if(step===1)return grant('09-08',{proof:0},ref+' · 退换条款 V3')
  if(step===2){
   if(at===2){
    const f=RefundLab.data
    if(f.phase)return grant('09-16',{proof:+(f.phase===1)},'SO-063 · '+(f.phase===1?'退款待回查':'原单已退'))
    return grant('09-03',{paid:399,refunded:30,amount:+f.amount,proof:+!f.received},'SO-063 · 退件验收记录')
   }
   return grant(at?'10-03':'10-05',{proof:+!!issue,units:1},ref+' · 拦截记录')
  }
  return at===2?feedback(0,1):grant('09-10',{proof:+!!issue},ref+' · 工单跟进')
 }
 function workflow(){
  if(!resultReady||checkedInputs!==CaseLab.inputs(wf))return {warning:'工作流输入已变动，请先重新核对。'}
  switch(wf){
   case 0:return CaseLab.reportSnapshot()
   case 1:{
    const {picked,denied}=CaseLab.evaluate(1)
    const term=denied.includes('防水')?1:denied.length?4:!picked.length?5:picked.includes('盘扣')?2:picked.includes('羊毛')?6:picked.includes('立领')?0:7
    return grant('01-03',{claim:term},'标题选词　/　'+(picked.join('、')||'未选词'))
   }
   case 2:return quote()
   case 3:return grant('05-01',{claim:claim(CaseLab.copy.text)},'宣传用语检查',{copy:CaseLab.copy.text})
   case 4:return grant('04-02',[{measure:1,other:112},{measure:0,other:540},{measure:2,other:56,size:1}][CaseLab.compare.item],'授权对照样本 B')
   case 5:{
    const {topic}=CaseLab.survey,counts=Studio.topics[topic][1]
    return feedback(topic,counts.indexOf(Math.max(...counts)))
   }
  }
 }
 function from(f,id,fallback){
  const source={sop:procedure,bench,workflow}[f]
  if(source)return source()
  if(id==='01-02')return quote()
  if(id==='07-05')return picture(id)
  if(id==='05-07')return request()
  const s=Ops.s
  const xs={
   '16-02':{remain:Math.max(0,s.qty-60),rush:0,cap:s.cap,due:s.day},
   '16-03':{remain:Math.max(0,s.qty-60),rush:s.rush,cap:s.cap,due:s.day},
   '11-04':{n:s.qty},'16-01':{n:s.qty},'03-05':{budget:s.budget},
   '18-01':{cost:s.qty*s.cost+s.extra,spare:s.budget},
   '18-04':{price:charge(),cost:Math.round((s.cost+s.extra/s.qty+s.loss+s.fee+s.freight)*100)/100,ad:s.ad}
  }
  return grant(id,xs[id]||fallback(B.all.get(id))||{},'YW–01　/　'+(f==='pilot'?'整款实操':Journey.title(page())))
 }

 function outgoing(d){
  if(!d||!B.ended(d)||!d.reply)return null
  if(d.art.season)return SeasonRelay.returnTo(d)
  const {id,x,art}=d,t=B.all.get(id)
  const text=StationVisual.emptyCopy(d.result,art).trim()
  const prefill=(label,detail,go)=>({label,detail,go})
  function bench(i){openTool(i);jump('bench',{task:true});return ['bench',i]}
  function flow(i){setCase(i);jump('examples',{task:true});return ['workflow',i]}
  // Open existing forms, populate only matched fields and let their native
  // pricing, validation and approval handlers run on explicit submission.
  function draft(fields,note){
   const form=document.querySelector('dialog[open] #odForm')
   if(!form)return ['form',null]
   for(const [name,value] of Object.entries(fields)){
    const input=form.elements.namedItem(name)
    if(!input)continue
    input.value=value
    input.dispatchEvent(new Event('input',{bubbles:true}))
    if(input.tagName==='SELECT')input.dispatchEvent(new Event('change',{bubbles:true}))
   }
   return ['form',{form,note}]
  }
  if(id==='18-02'&&RunDesk.canPropose()){
   const units=[x.s,x.m,x.l,x.xl],mix=RunBook.mixes.findIndex(m=>m.every((v,i)=>v===units[i]))
   if(mix>=0)return prefill('带回首单立项','分码 S / M / L / XL　'+units.join(' / ')+' 件。只带入分配方案，预算按首单重新核定。',()=>{
    RunDesk.project()
    return draft({mix},'已带入首单分码　·　未提交')
   })
  }
  if(id==='10-04'&&(!RunDesk.started()||RunDesk.canSell())){
   const r=OrderDesk.snapshot().rows[1]
   if(!r.blocked&&x.stock===r.available&&x.units<=r.available){
    return prefill('预填模拟订单','云白 M 码 '+x.units+' 件，可售 '+r.available+' 件。将使用订单台当前的成交来源与单价。提交前不会锁库。',()=>{
     OrderDesk.show('new')
     return draft({sku:1,n:x.units},'仅预填 M 码与件数　·　未锁库')
    })
   }
  }
  if(id==='03-03'&&x.sku<4&&!RunDesk.awaitingStock()){
   const r=OrderDesk.snapshot().rows[x.sku]
   if(x.book===r.on&&!['review','done'].includes(r.audit)){
    return prefill('带回仓库盘点',r.name+' 码实点 '+x.actual+' 件，账面一致。隔离件单独清点，不能用待收量抵差。尚未提交盘点。',()=>{
     OrderDesk.takeStock(x.sku)
     return draft({n:x.actual},'已带入良品实点　·　另核对隔离件')
    })
   }
  }
  if(id==='14-04'){
   return prefill('定位报告原件','回到文档解析核对成分。羊毛 '+x.wool+'%，聚酯纤维 '+x.poly+'%。只有在原页确认后才会同步。',()=>{
    Object.assign(Studio.docs,{row:3,clear:true})
    return bench(4)
   })
  }
  if(id==='04-05'&&x.n===40&&Studio.topics[x.topic]?.[1][x.lot]===x.bad){
   return prefill('查看对应评价',Studio.topics[x.topic][0]+'　/　'+cuffLots[x.lot][0]+' 批，'+x.bad+' 条相关反馈。回到同批原话，不改变复核记录。',()=>{
    Object.assign(Studio.reviews,{topic:x.topic,lot:x.lot})
    return bench(2)
   })
  }
  if(t.kind==='ticket'&&!art.chat?.manual){
   const question=StationSupport.question(d),row=StationSupport.script(id,art),c=art.chat
   const body=art.copy.trim()||StationSupport.preview(id,x,art)
   const both=c&&body===c.first+' '+c.second
   const record={
    id,question,body,proof:row[2],label:t.name,receipt:d.reply.key,
    follow:c?row[4]:'',first:both?c.first:'',second:both?c.second:'',
    key:JSON.stringify([id,d.reply.key,question,body])
   }
   return prefill('带回商品问答','将此单的已审答复和模拟依据带回会话。原有输入保留，是否采用由客服确认。',()=>{
    Studio.chat.review=record
    return bench(1)
   })
  }
  if(id==='01-02'){
   const numbers=[x.price,Math.round((x.cut+x.extra)*100)/100,x.floor]
   return prefill('带回价格试算',numbers.map((v,i)=>['标价','总优惠','原底价'][i]+' ¥'+v).join('　/　')+'。预填到改价表，需在原页重新试算并审批。',()=>{
    const view=flow(2)
    document.querySelectorAll('#prices input').forEach((field,i)=>field.value=numbers[i])
    pendingResult('已从 '+d.reply.key+' 带入参数，请重新试算。')
    return view
   })
  }
  if(id==='01-03'&&text&&text.length<=24){
   return prefill('用作详情页标题','当前标题「'+Studio.draft.title+'」将换成「'+text+'」。原有卖点保持不变。',()=>{
    Studio.draft.title=text
    return bench(0)
   })
  }
  if(B.framed(id)){
   return prefill('带回商品图工作台',places[x.scene]+'　/　'+['正面','侧面','背面'][x.look]+'　/　'+sizes[x.ratio]+'。带入视角、缩放、位置和场景，题字保留在原校样。可在工作台撤销。',()=>{
    previewScene=null
    change({look:x.look,scene:x.scene,ratio:x.ratio,zoom:art.zoom,shift:art.shift,lock:art.shift===50})
    return bench(3)
   })
  }
  if(id==='07-07'||id==='07-01'){
   const r=art.reel
   if(!r||r.cuts.some(o=>o.caption.length>20))return null
   return prefill('带回分镜台','替换五镜字幕和画幅。分镜台沿用原有镜头时长，精确字幕起止点保留在岗位样片。',()=>{
    r.cuts.forEach((o,i)=>Studio.shots[i].caption=o.caption)
    Object.assign(Studio.clip,{edited:true,at:0,time:0,vertical:!r.format})
    return bench(5)
   })
  }
  if(t.kind==='editor'&&text){
   return prefill('带回用语检查','替换检查区草稿并核对当前文案。'+text.slice(0,84)+(text.length>84?'…':''),()=>{
    CaseLab.copy.fromDraft=false;CaseLab.copy.text=text
    return flow(3)
   })
  }
  return null
 }
 function mismatch({id,x,art}){
  if(art?.season)return '当前标签页没有匹配的续单进度。请在来源标签页打开回执。'
  if(id==='18-02')return RunDesk.canPropose()?'这组分码不在整款的三套首单方案中，保留为独立试算。':'本轮首单已锁定，不能用练习覆盖。'
  if(id==='04-05')return '当前抽样量或反馈数与评价工作台不同，原批次保持不变。'
  if(id==='03-03'&&x.sku<4){
   const r=OrderDesk.snapshot().rows[x.sku]
   if(RunDesk.awaitingStock())return '整款尚未入库，当前为独立盘点练习。'
   return r.on!==x.book?r.name+' 码仓库现货 '+r.on+' 件，与练习账面 '+x.book+' 件不同。未带回盘点。':'本轮已有盘点记录，请先在仓库核对。'
  }
  if(id==='10-04'){
   if(RunDesk.started()&&!RunDesk.canSell())return '本轮还未完成上新。当前预审单不会锁库。'
   const r=OrderDesk.snapshot().rows[1]
   return r.blocked?'M 码正在复点，暂不接新单。':'库存不符。M 码可售 '+r.available+' 件，练习快照 '+x.stock+' 件。请重新核对。'
  }
  return ''
 }
 return {ids,directory,from,outgoing,mismatch}
})()
