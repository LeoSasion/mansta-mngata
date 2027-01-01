// A consultation is tied to a store and batch. It never creates an order
// by itself. A buyer can explicitly convert a reviewed recommendation.
const OfficeConsult=(()=>{
 const P=OfficeProduct,B=SeasonBook,Q=OfficeQuality,{must,text}=P
 const {money,sizes}=OrderBook
 const signature={inquiry:[11,'store sku note'],followup:[11,'id note'],response:[5,'id note'],
  fitOffer:[5,'id chest shoulder ease'],fitAccept:[11,'id offer'],
  refer:[5,'id who note'],evidence:[-1,'id note'],finishTalk:[11,'id note'],convert:[11,'id order']}
 const names={question:'待客服',assigned:'已转交',evidence:'资料已回',answered:'待顾客',finished:'已结束',ordered:'已转订单'}
 const onSale=(c,k)=>!Q.active(c)&&!OfficeBook.blocked(c)&&OfficeBook.catalog(c,k)
 const live=(c,t)=>onSale(c,t.store)&&OfficeBook.catalog(c,t.store).rev===t.rev
 const easeLabels=['接近常穿外套','叠穿 · 胸围多留 4 cm','偏合身 · 胸围少 2 cm']
 // Compare finished garments. The stock position never changes the fit ranking.
 function compare(c,a){
  must(B.int(a.chest,70,180)&&B.int(a.shoulder,28,80)&&B.int(a.ease,0,2),'请填常穿成衣胸围 70 – 180 cm、肩宽 28 – 80 cm，并选择松量。')
  const target=a.chest+[0,4,-2][a.ease],free=Q.available(c)
  const rows=c.d.lots.flatMap((n,i)=>{
   if(!n)return []
   const sample=c.measurements.findLast(x=>x.edition===c.edition&&x.size===i&&!x.errors.length)
   const [length,chest,shoulder,sleeve]=sample?.actual||P.grade(c.d,i)
   const gap=chest-target,delta=shoulder-a.shoulder,score=Math.abs(gap)+2*Math.abs(delta)
   return [{i,length,chest,shoulder,sleeve,gap,delta,score,sample:sample?(sample.first?'首件实测':'样衣实测'):'放码表',qty:free[i]}]
  })
  const best=rows.filter(v=>Math.abs(v.gap)<=4&&Math.abs(v.delta)<=2).sort((x,y)=>x.score-y.score||Math.abs(x.gap)-Math.abs(y.gap)||x.i-y.i)[0]
  const note=best?'参考常穿成衣胸围 '+a.chest+' cm、肩宽 '+a.shoulder+' cm，按「'+easeLabels[a.ease]+'」比较，建议先试 '+sizes[best.i]+' 码。V'+c.rev+' '+best.sample+'胸围 '+best.chest+' cm，肩宽 '+best.shoulder+' cm。'+
   (!best.qty?'当前缺货，可先等补货。':'请对照衣长和袖长确认。'):'现有尺码与参考成衣差异较大，建议补充衣长、袖长，请版房协助核对。'
  return {target,rows,best,note}
 }
 const offer=t=>t.fits?.at(-1)
 const cues=[
  '里面穿针织衫，能告诉我这件衣服的尺寸吗？','这个颜色是什么面料，门襟和领型是什么？',
  '现在还有货吗？从哪个仓库发？','多少钱，有额外折扣吗？','可以保证防水或防晒吗？有没有检测报告？','什么时候能送到？'
 ]
 function insight(c,t,s){
  const sku=t.sku,d=c.d,sz=sizes[sku],store=B.stores[t.store][0],label=P.colors[d.tone][0]+sz+' 码'
  const stock=Q.available(c),balance=B.depots.map((name,k)=>name+' '+Q.free(c,k)[sku]+' 件')
  const qa=t.lines.findLast(r=>r.by===11)?.note||'',technical=t.lines.at(-1)
  const match=(name,body,proof,route,who=8)=>({name,body,proof,route:route+':'+c.id,who})
  if(t.status==='evidence')return match('同事核实','同事已核对，'+technical.note,'协查凭证 #'+technical.seq,'log',t.who)
  if(!live(c,t))return match('在售状态','原渠道的款式或价格已发生变化，目前无法按原推荐下单。请以店铺最新展示为准。','需退出旧咨询，重新选款','content',4)
  if(/防水|防晒|防火|防污|抗菌|认证|检测|质检|证书/.test(qa))return match('缺少证明','现有上新资料没有对应检测证明，我们不能承诺该项性能。如需要，请等待质检核实。','当前款批没有载入相关检测证明','trace',2)
  if(/到货|多久|哪天|明天|送到|时效|包邮/.test(qa))return match('配送时效','下单后会根据库存分配仓库。当前没有运输时效数据，请以订单中的实际发运状态为准。','模拟仓配没有快递承诺','stock',3)
  if(/库存|有货|还有|几件|哪.*仓|发货/.test(qa)){
   const n=stock[sku]
   return match('库存核对',n?label+' 当前有 '+n+' 件可售，'+balance.join('、')+'。实际发货仓以下单分配为准。':label+' 目前无可售库存，可查看同款其他尺码。',balance.join(' / '),'stock',3)
  }
  if(/价格|多少钱|折扣|优惠|减免|买贵|便宜/.test(qa))return match('当前报价',store+'的展示价为 '+money(OfficePromo.ticket(s,c,t.store).price)+'，额外优惠需以购买时的结算为准。',store+' · 核价 R'+t.rev,'content',4)
  if(/面料|材质|成分|领|颜色|扣|门襟/.test(qa))return match('封样资料',label+'选用'+P.fabrics[d.fabric][0]+'，'+P.necks[d.neck]+'搭配'+P.fronts[d.front]+'。面料的具体成分比例请查看实物洗标。','封样 V'+c.rev+' · 商品稿 #'+t.art,'design')
  if(/尺|码|大|小|宽|长度|肩|袖|松|紧|穿/.test(qa)){
   const [l,w,shoulder,sleeve]=P.grade(d,sku)
   return match('对照成衣',sz+' 码成衣胸围 '+w+' cm，衣长 '+l+' cm，肩宽 '+shoulder+' cm，袖长 '+sleeve+' cm。建议平铺一件常穿的同类服装对照，叠穿时预留活动量。',P.key(c)+' · '+sz+' 码放码表','design')
  }
  return match('待确认','谢谢你的提问。这一点现有资料无法确认，请补充想了解的细节，我会请负责同事核对。','本地规则未命中','design')
 }
 function apply(s,e,c){
  const {op,d,seq,by}=e,k=d.store
  must(c.production,'尚未入库。')
  if(!['convert','fitOffer','fitAccept'].includes(op))must(text(d.note,160,2),'请输入 2 至 160 字，不含换行。')
  if(op==='inquiry'){
   must(B.int(k,0,2)&&onSale(c,k)&&B.int(d.sku,0,3)&&c.d.lots[d.sku]>0,'请选择在售款色与本批尺码。')
   const {rev,art}=OfficeBook.catalog(c,k),id=c.leads.length+1,ref='CS-'+P.pad(c.id,3)+'-'+P.pad(id,3)
   c.leads.push({id,ref,seq,day:s.day,status:'question',store:k,rev,art,sku:d.sku,lines:[{seq,by,note:d.note}]})
   return [ref+'　售前咨询',sizes[d.sku]+' 码 · '+d.note]
  }
  const t=c.leads[d.id-1]
  must(B.int(d.id,1,c.leads.length)&&t&&!['finished','ordered'].includes(t.status),'当前咨询已结束或不存在。')
  const reply=['question','evidence'].includes(t.status)
  const ready=t.status==='answered'
  if(op==='fitOffer'){
   must(reply&&live(c,t),'请核对在售状态和本次咨询是否等待回复。')
   const v=compare(c,d),sku=v.best?.i??null
   ;(t.fits??=[]).push({seq,...d,original:t.sku,sku,revision:c.rev,sample:v.best?.sample||''})
   t.status='answered'
   t.lines.push({seq,by,op,note:v.note})
   return [t.ref+'　客服对码',v.note]
  }
  if(op==='fitAccept'){
   const a=offer(t)
   must(ready&&a?.seq===d.offer&&t.lines.at(-1).seq===a.seq&&a.sku!==null&&a.sku!==t.sku&&!a.accepted,'本次没有可切换的建议尺码。')
   must(live(c,t)&&Q.available(c)[a.sku],'建议尺码已缺货或渠道条件变化，请重新咨询。')
   const note='改为 '+sizes[a.sku]+' 码，先核对商品再试购。'
   t.sku=a.sku;a.accepted=seq
   t.lines.push({seq,op,by,note})
   return [t.ref+'　顾客确认换选',note]
  }
  if(op==='followup'){
   must(ready,'等待本次答复。');t.status='question'
  }else if(op==='refer'){
   must(reply&&[2,3,4,8,9].includes(d.who),'请选择咨询内容的负责岗位。')
   t.who=d.who;t.status='assigned'
  }else if(op==='evidence'){
   must(t.status==='assigned'&&t.who===by,'请由受理协查的同事提供依据。')
   t.status='evidence'
  }else if(op==='response'){
   must(reply,'请等待协查，或确认是否已经回复。')
   must(!/100\s*[%％]|绝对|永久|保证.*(防水|到货|送到)|肯定.*合身|全网最低/.test(d.note),'请去掉没有依据的承诺。')
   t.status='answered'
  }else if(op==='finishTalk')t.status='finished'
  else if(op==='convert'){
   const o=c.production.orders[d.order-1],external=c.refs[d.order-1]
   must(ready&&live(c,t)&&B.int(d.order,1,c.refs.length)&&o.store===t.store&&o.items[t.sku]&&o.tariff===t.rev&&
    external.source==='试购'&&external.at===seq-1&&!external.talk,'仅可关联从本次答复刚刚发起的同渠道、同尺码试购。')
   t.status='ordered';t.order=d.order;external.talk=t.id
  }
  const note=op==='convert'?c.refs[d.order-1].ref:d.note
  t.lines.push({seq,by,note,op})
  return [t.ref+'　'+({followup:'补充提问',response:'客服答复',refer:'转交协查',evidence:'提交依据',finishTalk:'结束咨询',convert:'咨询转订单'}[op]),note]
 }
 return {signature,apply,names,cues,insight,live,easeLabels,compare,offer}
})()
