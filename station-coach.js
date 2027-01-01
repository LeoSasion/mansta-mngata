// Explainable what-if proposals. Changing an evidence field is always a separate
// sample scenario. Neither a suggestion nor its acceptance approves a document.
const StationCoach=(()=>{
 const B=StationBook,R=StationRules
 const profile=(t,x)=>t.fields.map(f=>[f.label,R.display(f,x[f.id])])
 const same=(a,b)=>Object.keys(a).every(k=>a[k]===b[k])
 function diff(t,w,u){
  const rows=t.fields.filter(f=>w.x[f.id]!==u.x[f.id]).map(f=>[f.label,R.display(f,w.x[f.id]),R.display(f,u.x[f.id])])
  for(const [k,name] of [['group','授权分组'],['caption','画面题字'],['visible','显示题字'],['theme','字色方案'],['zoom','画面缩放'],['shift','主体位置'],['x','横向定位'],['y','纵向定位'],['copy','自拟草稿']])if(w.art[k]!==u.art[k]){
   const value=v=>k==='visible'?(v?'开启':'关闭'):k==='group'?[1,2,4].filter(i=>i&v).length+' 组':v===''?'跟随模板':v
   rows.push([name,value(w.art[k]),value(u.art[k])])
  }
  return rows
 }
 const tag=['核对原始凭证，保留修改依据。','演练更换了来源样本，仅供比较，不能作为真实证明。']
 function plan(w,p){
  const {id,x,art}=w,t=B.all.get(id)
  const now=B.outcome(id,x,p,art),scenes=[]
  function add(label,description,data,proof=false,base=art){
   const next={x:{...x,...data},art:{...base}}
   for(const f of t.fields)if(f.step)next.x[f.id]=Math.round(next.x[f.id]*100)/100
   if((same(x,next.x)&&same(art,next.art))||scenes.some(c=>same(c.x,next.x)&&same(c.art,next.art)))return
   try{
    const result=B.outcome(id,next.x,p,next.art)
    const changes=diff(t,w,next)
    scenes.push({...next,description,label,proof,result,changes})
   }catch{/* Ignore an infeasible proposal, e.g. a negative coupon. */}
  }
  const action=(label,data,note)=>add(label,note,data)
  const sample=(label,data,note)=>add(label,note,data,true)
  switch(id){
   case '12-05':
    sample('按原号模拟确认',{bank:x.due,proof:0},'核对原流水，再模拟银行确认本次金额。部分回款不抵消其他未收余额。')
    if(x.due>=1)sample('少确认 1 元',{bank:x.due-1,proof:0},'保留本次待核金额，差异交给经办人核实。')
    break
   case '12-01':
    sample('模拟已结算',{proof:0},'仅模拟拿到已去重的结算凭证，保留该单费用与退款金额。')
    sample('复核重复入账',{proof:1},'保留原单金额。重号未排除前不得重复核算。')
    break
   case '01-01':case '02-04':
    action('以可售为上限',{n:x.available},'优先保证现货可发，不计在途。')
    action('预留 10% 机动量',{n:Math.floor(x.available*.9)},'留出换码、残次和其他渠道的机动量。');break
   case '01-02':
    action('按底价倒推券额',{cut:x.price-x.extra-x.floor},'保留叠加优惠，券后金额刚好达到审批底价。')
    action('保留 20 元余量',{cut:x.price-x.extra-x.floor-20},'保持叠加规则，给单件贡献多留 20 元。')
    if(x.extra)action('取消叠加优惠',{extra:0},'只保留商家券，核对剩余折让。');break
   case '01-04':case '03-06':case '18-04':
    action('保本上限',{ad:x.price-x.cost},'按售价减单件成本，试算单件可承受的最高投放。')
    action('预留售价的两成',{ad:x.price-x.cost-Math.ceil(.2*x.price)},'试算单件保留至少 20% 贡献时的投放上限。');break
   case '01-05':action('按协议上限',{pct:x.cap},'按本批有效成交金额计提佣金。');break
   case '01-10':action('最早可开售日',{day:x.arrive+x.buffer},'预留完整验收时间。');break
   case '02-03':action('转真人值守',{control:1},'暂停未审核讲解，未取得形象和声音授权时仍需停播。');break
   case '02-05':action('转私密售后',{reply:1},'涉及订单或退款时，改由人工核实。');break
   case '02-07':action('截取 5 秒',{end:x.start+5},'保留片段起点，截取完整特写。');break
   case '03-04':case '03-07':
    sample('模拟调拨入仓',{stock:x.daily*x.lead},'调入缺口并验收后的库存情形，尚未实收时不能计入。')
    sample('模拟晚到两天',{lead:x.lead+2},'判断是否需要下调主推量。');break
   case '03-05':{
    const q=Math.max(12,Math.ceil(x.n/6)*6)
    action('向上凑整包',{n:q},'按 12 件起订，6 件一包。')
    action('预算内可补上限',{n:Math.min(960,Math.floor(x.budget/(6*x.cost))*6)},'在练习量级和预算范围内找最大整包数。');break
   }
   case '03-09':action('保留来源仓底线',{n:x.stock-x.min},'试算不影响保留量时可以调出的上限。');break
   case '04-02':sample('同码同量法',{width:x.width,other:540,measure:0,size:0},'仅比较 S 码胸宽的平铺毫米值。');break
   case '04-06':action('对齐归因周期',{window:x.span},'按与投放相同的归因窗口重新取数。');break
   case '05-03':action('统一色温',{actual:x.ref,wb:0},'统一白平衡，输出仍需与实物比色。');break
   case '05-04':sample('模拟已按底价回调',{price:x.floor},'回调需在原平台单独完成。');break
   case '05-06':action('移除活动角标',{badge:2},'恢复无促销标识的展示。');break
   case '05-07':sample('原号核对成功',{proof:0,price:x.target},'演练查到审批价一致的回执，未确认时不能再次提交。');break
   case '07-07':action('与特写对齐',{cue:x.start,duration:Math.min(5,x.duration)},'保留原始特写时段。');break
   case '08-04':action('顺延一个发布日',{second:x.day===28?27:x.day+1},'将同一素材分开排期。');break
   case '09-03':
    action('按可退上限拟单',{amount:x.paid-x.refunded},'从实付中扣减累计已退金额，仍需人工复核。');break
   case '10-04':action('按现货拆单',{units:Math.min(x.units,x.stock)},'先办可供部分，缺口另行跟进。');break
   case '11-05':sample('补齐到货并验收',{received:x.need+x.bad},'模拟再次收料，隔离量不变。');break
   case '11-07':action('顺延开工',{start:x.day+1},'至少预留一个验收日。');break
   case '12-02':action('补到目标天数',{topup:Math.max(0,x.target*x.daily-x.balance)},'扣除已有余额，仅模拟申请。');break
   case '12-03':action('不超过余额',{amount:x.balance},'以核实过的可用余额为限。');break
   case '12-06':sample('退货冲减后重取账单',{amount:Math.round((x.gross-x.refund)*x.pct)/100},'按同期期末退款回算，保留两位小数。');break
   case '12-07':sample('重新取得账单',{bank:x.due},'只演练查到相符账单的分支，不调整批准额。');break
   case '13-02':action('错开占用时间',{hour:(x.busy===14?15:14)},'时段调整后仍要核对邀约确认。');break
   case '14-02':action('给出复核日期',{due:5},'设置第五个练习日回报。');break
   case '14-11':action('按空间拆批',{sku:Math.floor(x.gb*1000/(x.images*x.size))},'单批只计成图体积。');break
   case '15-04':action('回到原定位点',{shift:0},'重新测量绣花到拼缝的距离。');break
   case '16-01':
    sample('补齐物料并验收入库',{buttons:Math.max(x.buttons,x.n*3),cloth:Math.max(x.cloth,Math.ceil(x.n*2.5))},'每件需三副盘扣、2.5 米面料，按整米备料。')
    action('先排齐套数量',{n:Math.min(x.n,Math.floor(x.buttons/3),Math.floor(x.cloth/2.5))},'只排当前能完整齐套的部分，剩余需求待料。');break
   case '16-02':case '16-03':
    action('顺延交期',{due:Math.ceil((x.remain+x.rush)/x.cap)},'保持日产能和急单件数，重算最早完工日。')
    sample('加开产能',{cap:Math.ceil((x.remain+x.rush)/x.due)},'模拟产线确认增加产能，维持交付日期。');break
   case '16-04':action('补足外协计划',{partner:x.gap,fund:Math.max(x.gap*x.rate,x.fund)},'同时保留预算审批节点。');break
   case '16-05':action('按剩余件数报工',{n:x.plan-x.prior},'核对裁片包是否已登记。');break
   case '17-01':sample('复调后重新测量',{offset:1,neck:50},'仅演示合格复测值，原始偏差保留在单据。');break
   case '03-02':sample('按预约收齐',{received:x.expect},'先对照签收凭证，模拟按预约数量收齐。');break
   case '03-03':sample('按入库单复点',{actual:x.book,counted:0},'仅模拟本次签收已全部找到，待收数量不计入实点。');break
   case '17-03':
    if(x.bad>0&&x.bad<x.n)action('先放行合格件',{split:1},'按件号隔离未通过的成衣，只把合格量交给仓库。')
    else sample('复检通过',{bad:0},'按复验结果更新数量。')
    break
   case '17-04':sample('逐件复检通过',{bad:0},'按件号复检后模拟全部合格，实物未检查前保持隔离。');break
   case '18-01':action('压缩追加预留',{spare:x.budget-x.cost},'保留首单投入，只重新分配可用余额。');break
   case '18-02':action('平衡中码',{m:240-x.s-x.l-x.xl},'保持其他三个尺码不变，首单合计 240 件。');break
   case '18-09':action('留出五分之一复测',{tune:Math.floor(x.n*.8)},'复测样本不得用于调试。');break
  }
  if(now.issue&&art.copy)add('撤下自拟文案','恢复到已核字段组成的拟稿。',{},false,{...art,copy:''})
  if(now.issue&&art.visible&&(!art.caption.trim()||(!B.outcome(id,x,p,{...art,visible:false}).issue)))add('移除题字','不使用未核实的题字。',{},false,{...art,visible:false})
  if(t.kind==='crm'&&!art.group)add('仅演练第一组','仍然要核对订阅和联系频次。',{},true,{...art,group:1})
  const good=R.preset(id)
  if(now.issue&&!scenes.some(v=>!v.result.issue)){
   const fixed={}
   for(const f of t.fields)if(x[f.id]!==good[f.id]){
    fixed[f.id]=good[f.id]
    if(!B.outcome(id,{...x,[f.id]:good[f.id]},p,art).issue){
     sample('对照补件样本',{[f.id]:good[f.id]},'保留其他参数，模拟取得新凭证或按合格样例复测。')
     break
    }
   }
   if(!scenes.some(v=>!v.result.issue))add('核对合格样本','切换到独立的合格样本，保留原单的版本和轨迹。',good,true,B.art(id))
  }
  add(now.issue?'查看基准样本':'压力情形',now.issue?'对照合格样本的岗位核对值。':'保留当前单据，预览异常输入会触发的拦截。',R.preset(id,now.issue?0:1),true,B.art(id))
  const valid=scenes.find(s=>!s.result.issue)
  const memo=now.issue?'暂缓办理。'+now.issue+(valid?'拟'+valid.label+'，核对后再送审。':''):
   now.title+'。'+now.stats.map(([k,v])=>k+' '+v).join('，')+'。请'+B.owners[p.owner]+'复核'+(now.dual?'后会签':'')+'。'
  return {now,scenes,memo:memo.slice(0,120)}
 }
 return {plan,diff,tag,profile}
})()
