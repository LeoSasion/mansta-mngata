// Rehearse the customer-facing message and the internal ticket separately.
// Synthetic questions, accepted evidence and escalations are deterministic.
const StationSupport=(()=>{
 const B=StationBook,{btn,e}=StationVisual
 const rows={
  '09-01':['请确认是哪个订单行需要改派。','是 SO-041 的第 01 行，还没发货。','订单 SO-041 · 01　/　待出库','我会为这笔订单登记改派需求，请留意订单页的处理进度。','那原来的地址已经修改了吗？','现在只是登记需求。仓库确认能改派后，我们会在原订单更新。'],
  '09-02':['能在订单页选择收到的那件外套吗？','选好了，是 03 批的云白外套。','签收单　/　03 批','谢谢您的反馈，我们会请品质组复测这一批的袖口。','这个问题会算到我的退货理由里吗？','会保留您说的袖口偏紧，复测结果也会关联到这笔订单。'],
  '09-04':['这次需要处理的是尺寸还是售后补偿？','先看看袖口是不是偏小。','投诉原话　/　仅尺寸问题','我先记录袖口的情况，交给品质同事对照同批样衣复测。','如果复测后还有疑问呢？','请在原工单补充反馈，售后主管会接着核实。'],
  '09-06':['可以确认衣内洗标上的洗护提示吗？','标着仅限手洗。','YW-01 V3　/　手洗洗标','请按衣内洗标手洗，避免机洗和拧绞。','洗衣机的轻柔模式也不行吗？','洗标只标了手洗，轻柔模式仍属于机洗，建议按手洗处理。'],
  '09-07':['这次想选哪个尺码？','我想试 S 码，平时会穿薄针织。','云白 S　/　袖口平量 13 ± 0.3 cm','S 码袖口平量约 13 厘米。可以先量一件常穿外套做对照。','我常穿的袖口平量是 14 厘米。','这款 S 码的袖口会窄一些。想多留活动余量，建议先试穿再定码。'],
  '09-08':['这次先核对洗护方法，还是已经洗过要办理退换？','还没洗，想确认洗护方式。','YW-01 V3　/　洗护说明','这款按衣内标识手洗。退换条件需要结合购买时条款和衣物状态核实。','拆了吊牌还能退吗？','请保留商品和附件，从原订单提交状态说明，由售后协助核实。'],
  '09-09':['方便说说外套具体哪里不合适吗？','袖口比我平时穿的窄一些。','原始反馈　/　袖口偏紧','我已记下袖口偏紧，接下来会关联同款同码的反馈一起复核。','会直接判定是质量问题吗？','目前先保留您的描述，原因还需要核对实物和同批规格。'],
  '09-10':['能选一下原申请记录吗？','原工单已经选好了。','原工单　/　处理回执已确认','已核到原申请的处理回执，您可以在原单查看结果。','还要重新提交一遍吗？','不用重复提交。如果对结果还有疑问，请在原单补充说明。'],
  '09-11':['Could you check the care label?','It says hand wash only.','V3 洗标　/　Hand wash only','Hand wash only. Please follow the care label on your coat.','Can I use the delicate cycle?','The label specifies hand washing. Please avoid machine washing, including the delicate cycle.'],
  '09-12':['结算页目前显示分期选项吗？','有，可以点开查看。','结算页　/　有分期入口','可以点结算页的分期选项查看可选期数。','一定免手续费吗？','请以当前页面逐项展示的费用和总金额为准，确认后再决定。'],
  '09-13':['平时在哪种场合穿，会搭厚毛衣吗？','通勤为主，里面是薄针织。','穿搭偏好　/　通勤、薄针织','可以搭一件薄针织和直筒裤，内搭选低领，露出外套的立领。','袖口有活动余量吗？','还需要核对您选的尺码。建议对照常穿外套的袖口平量再试穿。'],
  '09-14':['请从订单页确认本次申请的授权范围。','我已切换到本人订单并完成确认。','本人确认　/　仅当前申请','本次只核对已确认的订单行和对应售后信息。','能顺便查另一个人的单吗？','其他订单需要单独核实本人授权，我无法在这条申请里代查。'],
  '09-15':['请确认退件的颜色、尺码与明细行。','是云白 S 码，SO-063 的 01 行。','RF-063-01　/　云白 S 码','已核到对应的云白 S 码商品行，退件会关联至原申请。','匹配上就代表退款了吗？','目前只完成退件关联，退款金额和结果请以原单审核、支付回执为准。'],
  '09-16':['方便从原退款单选择这笔记录吗？','是 RF-063-01 这次退款。','RF-063-01　/　本次退款回执已确认','原退款单已有成功回执，请从原支付渠道核对到账情况。','怎么还没在卡上看到？','支付渠道入账有时间差。请保留原退款号，我们可以凭原号继续核查。'],
  '14-14':['想确认能不能穿着它淋雨吗？','是的，想找一件下雨能穿的。','检测目录　/　未提供相关性能报告','暂时没有这款外套的防雨检测依据，建议雨天另外带伞。','那能保证小雨不渗水吗？','现有资料无法支持这项保证，我可以把问题交给商品同事核实。']
 }
 // Unmatched questions and order-specific returns keep the original wording.
 // The sample evidence covers a referral only, never an invented return result.
 const referrals={
  unknown:['资料库暂时找不到对应依据。方便保留原问题，请人工同事继续核对吗？','可以，麻烦记录一下。','服务台　/　已登记原问题，结论待核实','这条咨询已经登记，我们会在核实后继续跟进。','要在哪里看后续答复？','您可以在这里查看后续回复。核实前我无法确认具体结果。'],
  after:['我先请售后核对下单时的条款和订单状态，可以吗？','可以，请帮我查一下。','售后受理　/　已登记核对请求，尚未批准退换','已记录核对请求，售后需要查看原单和商品情况才能判断。','那现在就可以寄回了吗？','请先等原订单显示退回指引，再按指引寄件，避免寄错地址。']
 }
 // A short alternative follows the same evidence as the full answer.
 // Before verification it must ask a question, never assert the result.
 const brief={
  '09-01':['请问要修改哪笔订单的哪一行？','已登记改派需求，能否修改还要等仓库确认。'],
  '09-02':['可以选一下收到的订单行吗？','会请品质组复测 03 批外套的袖口。'],
  '09-04':['想先查尺寸还是咨询售后补偿？','袖口问题已记录，会对照同批样衣复测。'],
  '09-06':['衣内洗标怎么写的？','仅限手洗，请勿机洗或拧绞。'],
  '09-07':['请问您想试哪个尺码？','S 码袖口平量约 13 厘米，建议和常穿外套比一下。'],
  '09-08':['想问洗护，还是洗完后需要退换？','请按洗标手洗。退换要另查购买条款和衣物状态。'],
  '09-09':['具体哪里偏紧呢？','会把袖口偏紧的反馈和同款同码记录一起复核。'],
  '09-10':['方便选一下原申请吗？','处理回执已确认，详情可在原申请里查看。'],
  '09-11':['What does the care label say?','Wash by hand only, as shown on the label.'],
  '09-12':['结算页有分期入口吗？','可选期数以结算页为准。'],
  '09-13':['平时怎么穿？里面要搭厚毛衣吗？','通勤可以试试低领薄针织搭配直筒裤。'],
  '09-14':['可以切到申请人本人的订单吗？','这次只核对本人已授权的订单行。'],
  '09-15':['退回的是哪一行，什么颜色和尺码？','已匹配云白 S 码第 01 行，退款进度请看原申请。'],
  '09-16':['能选一下原退款单吗？','原单退款已有回执，到账请看原支付渠道。'],
  '14-14':['您想了解雨天能否穿着吗？','暂无防雨检测依据，雨天建议带伞。'],
  unknown:['暂缺资料，可以请同事接手核实吗？','已登记咨询，具体结论待核实。'],
  after:['可以先请售后核对原单吗？','售后已受理核对请求，退换还要看原单和实物。']
 }
 const script=(id,a)=>referrals[a?.inquiry?.route]||rows[id]
 const question=w=>w.art.inquiry?.text||StationVisual.questions[w.id]
 function preview(id,x,a,concise=false){
  const key=referrals[a?.inquiry?.route]?a.inquiry.route:id
  const ask=x.proof||referrals[key]&&!a?.chat
  if(!ask&&a?.chat&&!a.chat.manual)return a.chat.first+' '+a.chat.second
  if(concise)return brief[key][ask?0:1]
  return script(id,a)[ask?0:3]
 }
 function summary(w){
  const c=w.art.chat
  if(!c||!rows[w.id])return ''
  if(c.manual)return '人工接手　/　'+c.memo
  return '顾客原话　'+question(w)+'\n初次答复　'+c.first+'\n顾客追问　'+script(w.id,w.art)[4]+'\n补充答复　'+c.second
 }
 function open(w,api){
  const id=w.id,t=B.all.get(id),row=script(id,w.art),prev=w.art.chat,ro=api.read
  if(!row)return
  const start=B.R.display(t.fields[0],prev?.initial??w.x.proof)
  const ask=question(w)
  const short=brief[referrals[w.art.inquiry?.route]?w.art.inquiry.route:id][1]
  let c=prev?structuredClone(prev):{initial:w.x.proof,first:'',second:'',memo:'',manual:false}
  let stage=prev?(c.manual?5:4):ro?6:0
  const sub=api.open('客服演练　/　'+t.name,'<div class="wcShell"></div>','wide')
  const q=s=>sub.querySelector(s)
  const say=(k,label,s)=>`<div class="wcBubble ${k}"><small>${e(label)}</small><p>${e(s)}</p></div>`
  const go=(k,label,main=false)=>btn('wc-'+k,label,false,main?'class="wsMain"':'')
  function draw(){
   const detail=stage===1||stage===2||stage===3||stage===4
   const known=stage===2||stage===3||stage===4
   const answer=stage===2||stage===3
   const prompt=stage===2?(!prev&&!referrals[w.art.inquiry?.route]&&w.art.copy||row[3]):stage===3?row[5]:stage===5?c.memo:''
   const title=stage===5?'人工接手':stage===6?'原单摘要':known?'已核对模拟凭证':'待核对'
   const goal=t.fields[0].label,who=B.R.evaluate(id,w.x).stats[0][1]
   q('.wcShell').innerHTML=`<div class="wcStage">
    <div class="wcTitle"><b>模拟顾客　/　YW–01</b><small>${title}</small></div>
    <div class="wcDialog" aria-live="polite">
     ${say('','顾客',ask)}
     ${detail?say('out','客服 · 确认问题',row[0])+say('','顾客',row[1]):''}
     ${known?say('proof','合成凭证',row[2]):''}
     ${stage===3||stage===4?say('out','客服 · 试答',c.first)+say('','顾客追问',row[4]):''}
     ${stage===4?say('out','客服 · 补充',c.second):''}
     ${stage===5?say('proof','转交 '+who,c.memo||'附原问题和当前凭证，不对顾客做结果承诺。'):''}
     ${stage===6?say('proof','原单记录',w.art.copy||B.R.evaluate(id,w.x).note):''}
    </div>
   </div>
   <div class="wcControl"><div class="wcContext"><small>初始凭证　/　${e(goal)}</small><b>${e(start)}</b></div>
    <p>${['先问清楚顾客的实际需求。缺少依据时可以转人工。','核对顾客补充的信息和模拟凭证。','选用拟答或自行修改，先看顾客追问。','结合刚才的追问，再补充一句。','答复已预演，可以写回单据继续复核。','仅附内部说明，顾客不会收到这段内容。','送审时未附对话演练记录。'][stage]}</p>
    ${stage===1?`<div class="wcEvidence"><small>可选模拟补件</small><b>${e(row[2])}</b></div>`:''}
    ${answer||stage===5&&!ro?`<label class="wsLong">${stage===5?'内部转交说明':'对客草稿'}<textarea maxlength="120" rows="4" data-wc-text>${e(prompt.slice(0,120))}</textarea></label>`:''}
    <div class="wcError" role="alert"></div>
    <div class="wvPager">${ro?go('close','返回单据'):(
       [go('ask','追问顾客 →',true),go('proof',c.initial?'采用模拟补件 →':'核对凭证 →',true),go('reply','预演回复 →',true),go('finish','预演补充 →',true),go('save','写回拟答 →',true),go('save','带回转交说明 →',true)][stage]
      +(answer?(stage===2?go('short','简短拟答'):'')+go('hint','套用建议'):'')+(stage<4?go('human','转人工'):'')+(stage?go('reset','重新演练'):'')
    )}</div><small>本机角色演练　/　不联系顾客</small></div>`
   const log=q('.wcDialog')
   log.scrollTop=log.scrollHeight
  }
  sub.onclick=ev=>{
   const k=ev.target.closest('[data-ws]')?.dataset.ws
   if(!k?.startsWith('wc-'))return
   ev.stopPropagation()
   if(k==='wc-close'){sub.close();return}
   if(ro)return
   const text=q('[data-wc-text]')?.value.trim()
   if(k==='wc-short'&&stage===2){q('[data-wc-text]').value=short;return}
   if(k==='wc-hint'){q('[data-wc-text]').value=stage===2?row[3]:row[5];return}
   if(k==='wc-human'){stage=5;c={initial:w.x.proof,manual:true,memo:'',first:'',second:''}}
   if(k==='wc-reset'){stage=0;c={initial:w.x.proof,manual:false,memo:'',first:'',second:''}}
   if(k==='wc-ask')stage=1
   if(k==='wc-proof')stage=2
   if(k==='wc-reply'||k==='wc-finish'){
    if(!text||B.riskyReply(text)){
     q('.wcError').textContent=text?'含未核实的承诺，请改稿或转人工。':'请先写入拟答。'
     return
    }
    if(stage===3&&c.first.length+text.length+1>200){
     q('.wcError').textContent='整段拟答最多 200 字，补充答复请控制在 '+(199-c.first.length)+' 字内。'
     return
    }
    if(stage===2){c.first=text;stage=3}else{c.second=text;stage=4}
   }
   if(k==='wc-save'){
    if(c.manual){
     if(!text){q('.wcError').textContent='请写明需要人工核实的内容。';return}
     c.memo=text
    }
    sub.close()
    api.save(c,c.manual?'':c.first+' '+c.second,c.manual?text:'对话已核对。'+row[2]+'。')
    return
   }
   draw()
  }
  draw()
 }
 return {rows,script,question,summary,preview,open}
})()
