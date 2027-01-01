(()=>{
 const U=OfficeUI,O=OfficeBook,D=OfficeData,P=OfficeProduct,B=SeasonBook
 const {one,all,money,sizes,e,btn,go,tag,hint,actions,pair,values,split,title,panel,grid,heading,number,fee,select,tick,table,form,row,empty,code,product,tabs,read,set,csv,formBox,matrix,page,command,submit,watch,toast,pane,ask,small,navigate,selected}=U
 const {head}=U

 const R=OfficeReport,{admitted,orderRow}=U
 const {stores,sum,mix}=B
 const selectedCard=()=>selected()?.sealed?selected():admitted()[0]||U.state.cards.find(v=>v.sealed)
 const scenario=(f)=>({perDay:f.n('perDay'),days:f.n('days'),safety:f.n('safety'),include:f.check('include'),base:f.n('base'),
  vendor:f.n('vendor'),store:f.n('store'),price:f.amount('price'),ads:f.amount('ads'),cap:f.n('cap')})
 const report=(formEl=formBox())=>R.forecast(U.state,selectedCard(),scenario(read(formEl)))
 const pct=(v,n)=>n?(v/n*100).toFixed(1)+'%':'—'
 function salesByStore(items,id){
  return table(['渠道','有效单','已结净销','退货率','销售贡献',''],items.map((r,i)=>[r.name,r.active,money(r.net),pct(r.returned,r.count),money(r.gain),
   r.orders.length?btn('cohort:'+id+':store:'+i,'查看 ↗','flat'):'—']))
 }
 function pulse(days,id){
  const max=Math.max(1,...days.map(r=>r.initial))
  return `<div class="ofTimeBins">${days.map((r,i)=>btn('cohort:'+id+':day:'+i,
   `<b>${r.initial}</b><span><i style="height:${r.initial/max*100}%"></i><em style="height:${r.sold/max*100}%"></em></span><small>D${r.day}</small>`,'','title="下单 '+r.initial+' 件 · 已结净销 '+r.sold+' 件"')).join('')}</div>
   <div class="ofLegend">${tag('下单件数','sky')}${tag('已结净售件数','lime')}<small>按下单日归组，最近 14 个营业日</small></div>`
 }
 function topLine(s,cards,id){
  const stores=R.perStore(s,cards),days=R.byDay(s,cards)
  const reasons=R.trend(s,cards)
  return split(panel('渠道贡献',salesByStore(stores,id)+hint('退货率按已结退款件数占首发件数计算。渠道贡献为结算后销售贡献，库存损失在批次账簿单列。'))+
    panel('退换原因',reasons.length?reasons.map((v,i)=>row('cohort:'+id+':reason:'+i,e(v.detail),'已退 '+v.refund+'　换码 '+v.swap+'　待处理 '+v.pending,money(v.amount))).join(''):empty('没有退换记录。')),
   panel('需求时间线',pulse(days,id),tag('合成数据','sky'))+
   panel('订单去向',actions(go('orders'+(id?':'+id:''),'查看订单'),go('cash'+(id?':'+id:''),'收付核销'),go('books'+(id?':'+id:''),'复盘账簿'))),'equal')
 }
 command('cohort',([id,kind,k])=>{
  const s=U.state,cards=+id?R.group(s,s.cards[id-1]):s.cards
  const record=({store:R.perStore,day:R.byDay,reason:R.trend})[kind](s,cards)[k]
  const orders=Array.from(new Map(record.orders.map(o=>[o.ref.ref,o])).values())
  const title=record.name||record.detail||'D'+record.day+' 下单'
  pane(title,orders.map(r=>orderRow(r.c,r.o,'　'+money(r.o.n*r.o.price))).join('')||empty('本日无有效订单。'),'渠道回看　/　'+orders.length+' 单')
 })
 function predict(c){
  const s=U.state,x=R.profile(s,c),defaults=Math.min(300,Math.max(0,Math.ceil(x.rate)))
  const fields=grid(number('预计日销 · 件','perDay',defaults)+number('覆盖天数','days',14)+number('缓冲天数','safety',3)+number('批次上限 · 件','cap',240))+
   grid(select('尺码占比','base',['参考原配码','参考现有订单'],sum(x.demand)?1:0)+select('合作工厂','vendor',P.suppliers.map(r=>r.name),1))+
   tick('计入已签未入库批次（假设能按期完成）','include',true)+title('单件贡献试算')+
   grid(select('渠道','store',stores.map(v=>v[0]),0)+fee('成交单价','price',c.d.price)+fee('单件投放','ads',0),3)
  const presets=actions(btn('assume:low','保守'),btn('assume:normal','按现有日销'),btn('assume:high','大促加量'))
  return form('estimate',split(panel('假设条件',presets+hint('同款同色同版本，近 '+x.days+' 天有效订单留存 '+sum(x.demand)+' 件，日均 '+x.rate.toFixed(1)+' 件。可直接修改假设。')+fields,
    tag(x.family.length+' 个同版批次','sky')),
    '<div class="ofForecast"></div>','equal'),'','forecast')
 }
 function analysis(){
  const s=U.state,c=selectedCard()
  const all=U.path[1]==='all'
  if(!c)return heading('经营推演')+empty('先完成封样，即可试算补单。',go('styles','去款式档案'))
  const switcher=tabs([[0,'单款追单'],[1,'公司看板'],[2,'产销决策']],all?1:0,'analysisView:'+c.id)
  if(all){
   const t=D.totals(s.cards)
   return heading('全公司看板','经营管理　/　D'+s.day,actions(btn('aid','问助理'),go('daily','经营日报'),go('books','结账复盘')))+switcher+
    panel('',values([['已结净销',money(t.net)],['已结贡献',money(t.contribution),'lime'],['库存货值',money(t.value)],['在制',t.wip+' 件']]))+
    topLine(s,s.cards,0)+panel('按款批查看',admitted().map(v=>row('go:analysis:'+v.id,product(v),P.colors[v.d.tone][0]+'　/　可售 '+B.sum(OfficeQuality.available(v))+' 件','推演')).join('')||hint('尚无已入库款批。'))
  }
  return head(c,'analysis',btn('aid','问助理'),s.cards.filter(v=>v.sealed))+switcher+
   (c.retired?panel('旧版销售记录',hint(OfficeRevision.superseded(c))+
    actions(go('analysis:'+c.retired.to,'按新封样推演 →','main'),go('revision:'+c.id,'核对变更'))):predict(c))+topLine(s,R.group(s,c),c.id)
 }
 page('analysis',analysis)
 command('analysisView',([id,k])=>navigate(k==='0'?'analysis:'+id:k==='2'?'meeting:'+id:'analysis:all'))
 command('assume',([mode])=>{
  const perDay=R.profile(U.state,selectedCard()).rate
  const n=Math.ceil(perDay*({low:.7,normal:1,high:2}[mode]))
  set(formBox(),{perDay:Math.min(300,mode==='high'?Math.max(12,n):n)})
 })
 const localPlan=r=>r.estimate?P.lines[r.estimate.line][1]+'　D'+r.estimate.slots[0].day+' — D'+r.estimate.end:'暂无余量'
 function proposal(c,r){
  const x=r,cap=r.cost.vendor.minimum,min=x.gap<cap&&!!x.gap
  const fields=[['目标件数',sum(r.required)],['可覆盖',sum(r.cover)],['缺口',r.gap],['本批试排',r.order+' 件','lime']]
  const more=matrix([['现货',x.free],['已签在制',x.pending],['建议目标',x.required],['尺码缺口',x.missing],['拟追单',x.lots],['目标差',x.diff]])
  const message=r.risk?hint(e(r.risk),!!r.order):hint('试排 '+localPlan(r)+'。'+
   (sum(r.atRisk)>0?'预计到货前仍缺 '+mix(r.atRisk)+'，可先调拨。':'按日销假设可覆盖到试排完工。'),!!sum(r.atRisk))
  const alert=r.diff.filter(n=>n<0).reduce((a,b)=>a-b,0)
  return panel('按码推演',values(fields)+more+hint((r.order?('按 '+r.cost.vendor.name+' 起订 '+cap+' 件，单码上限 240 件。'):'')+
   (alert?'受限于批次或单码上限，仍差 '+alert+' 件。':min?'为满足起订量已增加 '+Math.max(0,r.order-r.gap)+' 件。':'目标差为覆盖量与拟追单之和减目标。'))+
   values([['预计委托',r.order?money(r.cost.total):'—'],['每件贡献',money(r.contribution),r.contribution>=0?'lime':'warm'],['全售贡献',r.order?money(r.contribution*r.order):'—']])+
   message+actions(r.order>=6&&r.order<=480?'<button class="ofBtn main" type="submit">带入追单草稿 →</button>':'',
    btn('saveForecast','试算表 ↓','flat'),c.production?go('stock:'+c.id,'查看调拨 ↗','flat'):'')+
   hint('每件按一包运费试算，不计退换和报损。预测不占用产能，正式采购要重新核价。'),tag('试算','sky'))
 }
 watch('forecast',(f,h)=>{
  const host=one('.ofForecast',h)
  try{host.innerHTML=proposal(selectedCard(),report(h))}catch(err){host.innerHTML=panel('参数核对',hint(e(err.message),true))}
 })
 submit('estimate',(f,_,h)=>{
  const r=report(h),c=selectedCard()
  P.must(r.order>=6&&r.order<=480,'调整预测目标，单批 6 至 480 件。')
  const fields=scenario(f)
  const run=()=>{
   navigate('new:'+c.id+':2:'+r.lots.join('-'))
   set(formBox(),{due:Math.max(U.state.day+1,r.estimate?.end||r.d.due),price:Math.max(fields.price,c.d.floor)/100})
   toast('已带入配码和试算交期，仍需核对预算与价格。')
  }
  if(r.risk)ask('带入未通过试算的草稿？',hint(e(r.risk),true)+hint('只填草稿，仍需重新核对计划与底价。'),'继续调整',run)
  else run()
 })
 command('saveForecast',()=>{
  const x=report(),c=selectedCard(),d=scenario(read(formBox()))
  csv(code(c)+'-补单测算',[[code(c),'按件模拟','日销',d.perDay,'天数',d.days,'缓冲',d.safety],['款批','尺码','可售','已签在制','目标','缺口','拟追单','目标差'],
    ...sizes.map((v,i)=>[code(c),v,x.free[i],x.pending[i],x.required[i],x.missing[i],x.lots[i],x.diff[i]]),
    ['试排',localPlan(x),'未扣退换损耗的单件贡献',x.contribution/100,x.risk]])
 })
 // Contextual lookup. Every answer is derived from the loaded synthetic
 // operating unit and points back to a live action or a source document.
 const prompts=['先处理什么','缺什么料','哪些码快断货','订单卡在哪里','我能追多少','退款进度','资金差多少','结账还差什么','渠道的贡献','待回传的单','质量暂停','顾客评价','分镜进度','今日经营日报','过去三天现金','车间工票','直播试卖','跨岗交接','经营异常','活动名额','13 周现金预测','逐卷验布','外发件','售后追因','经营记忆','上市波段','封样变更','供货差异','验布标准','库存处置','一款全景','团体订货','门店试穿','素材复盘','裁床实耗']
 const subject={erp:'ERP 分页对单',delay:'外发延期',tryout:'新品回验',rolls:'布卷去向'}
 prompts.push(...Object.values(subject),'同版反馈')
 let history=[],contextId=0,scope=''
 U.assistBatch=c=>contextId=c?.id||0
 U.onSwitch.push(()=>{history=[];contextId=0;scope=''})
 const answerRows=(title,items,note='',actions='')=>title?`<div class="ofAnswer"><h3>${title}</h3>${note?hint(note):''}${items||hint('当前范围内没有待处理项。')}${actions}</div>`:''
 const byName=(cards,raw)=>cards.find(c=>raw.includes(code(c).toLowerCase()))||cards.find(c=>raw.includes(c.d.code.toLowerCase())||raw.includes(c.d.name.toLowerCase()))
 function answer(q,context,id=0){
  const s=U.state,text=q.toLowerCase(),match=text.match(/(?:mx|st|tb|dy|wx|jd)-[a-z0-9]{4,16}/)
  const suggested=U.intent(s,q,context,id)
  if(suggested)return suggested
  const orders=D.allOrders(s)
  const ticket=match&&O.lookup(s,match[0].toUpperCase())
  const company=/全司|全部|所有|公司|换款/.test(q)
  const c=ticket?.c||byName(s.cards,text)||(company?null:context)
  if(company&&!c)contextId=0
  if(c)contextId=c.id
  const list=c?[c]:s.cards,tot=D.totals(list),items=orders.filter(o=>list.includes(o.c))
  const prefix=c?e(c.d.name)+'　/　':''
  const management=U.manageAnswer(s,q,c,ticket)
  if(management)return management
  const tasks=U.pendingTasks(s).filter(j=>list.includes(j.card))
  const rows=(arr,fn)=>arr.slice(0,7).map(fn).join('')
  if(/凭证|^#\d+/.test(q)){
   const n=Number(q.match(/\d+/)?.[0]||0),r=s.rows[n-1]
   if(r)return answerRows('凭证 #'+n,row('proof:'+n,e(r.label),O.role(r.by)+'　'+e(r.detail)))
   return answerRows('查询凭证',go('log'+(c?':'+c.id:''),'查看业务凭证 →'),'输入 # 加数字即可查到原始记录。')
  }
  if(company&&!c&&/^(全部|所有|公司|全司)$/.test(q))return answerRows('已切换到全公司',values([['款批',tot.batches],['有效订单',tot.orders],['库存货值',money(tot.value)]]))
  if(ticket)return answerRows('原订单 '+match[0].toUpperCase(),orderRow(c,ticket.o),B.mix(ticket.o.items)+'　·　'+D.orderStatus(c,ticket.o))
  const other=U.askOther(s,q,c)
  if(other)return other
  const roll=text.match(/rl-[a-z0-9]{3,14}/i)?.[0]?.toUpperCase()
  if(roll){
   const batch=s.cards.find(v=>v.rolls.includes(roll))
   if(batch)contextId=batch.id
   const x=batch&&OfficeMaking.rollList(s,batch).find(v=>v.roll===roll)
   if(x){
    const a=OfficeOrigin.view(s,batch,x.seq)
    return answerRows('到料 '+e(roll),row('go:'+OfficeOrigin.routes(batch,x.seq),code(batch)+' · '+(a.lot||'未录缸号'),
     '同源 '+a.amount.linked+' 件 · 混卷 '+a.amount.mixed+' 件 · 来源未明 '+a.amount.unknown+' 件','布卷去向'),
     '工票来源按件核对，质量暂停仍覆盖整批。',actions(go((batch.production?'trace:':'supply:')+batch.id,batch.production?'批次追溯':'采购齐套','flat')))
   }
   return batch?answerRows('到料 '+e(roll),row('go:'+(batch.production?'trace:':'supply:')+batch.id,code(batch),batch.purchase.vendor.name+' · '+D.status(batch),'查去向')):answerRows('无匹配的到料单',go('supply','采购齐套'))
  }
  if(/质量|追溯|停发|暂停|抽检/.test(q)){
   const lots=list.filter(v=>v.production),n=lots.filter(OfficeQuality.active)
   return answerRows(prefix+'质量暂停 · '+n.length+' 批',rows([...n,...lots.filter(v=>!OfficeQuality.active(v))],v=>row('go:trace:'+v.id,code(v),OfficeQuality.active(v)?OfficeQuality.current(v).ref+' · '+OfficeQuality.issues[OfficeQuality.current(v).issue]:D.status(v),'追溯')),tot.quarantined+' 件库存已从可售量里扣除。输入到料单号可直查。')
  }
  if(/评价|试穿|改版/.test(q)){
   const voices=list.flatMap(v=>v.voice.map(n=>({v,n})))
   return answerRows(prefix+'试穿反馈 · '+voices.length+' 条',rows(voices,({v,n})=>row('go:voice:'+v.id+':'+n.id,OfficeVoice.summary(v,n),e(n.note),n.stars+' 星')),'',go('voice','查看评价与改版 ↗','flat'))
  }
  if(/短片|分镜|视频/.test(q)){
   const lots=list.filter(v=>OfficeMedia.approved(v))
   return answerRows(prefix+'可制作短片 · '+lots.length+' 批',rows(lots,v=>row('go:media:'+v.id,code(v),v.cuts.length+' 个版本 · '+v.listings.filter((_,i)=>OfficeMedia.present(v,i)).length+' 个渠道展示中','分镜台')))
  }
  if(/缺.*料|采购|到料|供应商|未齐/.test(q)){
   const missing=list.filter(v=>v.purchase&&!P.isReady(v))
   return answerRows(prefix+'待补物料 · '+missing.length+' 批',rows(missing,v=>row('go:supply:'+v.id,code(v),P.short(v).map((n,i)=>n?v.purchase.rows[i].name+' '+P.qtyLabel(n,i):'').filter(Boolean).join('　/　'),'D'+v.expected)),'',actions(btn('summaryBOM','合并催料单','flat'),go('intake:factory','到料单导入 ↗','flat')))
  }
  if(/排期|生产|进度|产能|进展|报工|交期/.test(q)&&!/售后|退|订单|快递|物流/.test(q))
   return answerRows(prefix+'工单进度',rows(list.filter(v=>!v.production),v=>row('go:'+D.link(v),e(v.d.name)+'　'+D.status(v),'D'+v.d.due+' 交付　/　已报 '+P.packed(v)+' 件，待修 '+v.repair+' 件')), '',go('plan','查看排期 →','flat'))
  if(/追单|补单|补货|追多少/.test(q)){
   const chosen=c||admitted()[0]||list.find(c=>c.sealed)
   if(!chosen?.sealed)return answerRows('暂无可追款批',go('styles','先到款式档案封样'))
   if(chosen.retired)return answerRows('原版已停用',go('analysis:'+chosen.retired.to,'按新封样推演'),OfficeRevision.superseded(chosen))
   const x=R.profile(s,chosen)
   return answerRows(e(chosen.d.name)+' · 追单依据',values([['日均件数',x.rate.toFixed(1)],['现货',sum(x.free)],['已签在制',sum(x.pending)]])+
    hint('按 '+x.days+' 个营业日有效订单留存估算。调整覆盖天数、工厂和渠道费用，可直接带入配码。'),'',go('analysis:'+chosen.id,'推演补单 →','main'))
  }
  if(/库存|断货|缺码|可售|调拨/.test(q)){
   const n=s.policy.low
   return answerRows(prefix+'可售 '+tot.free+' 件',rows(list.filter(v=>v.production),v=>{
    const stock=OfficeQuality.available(v),keys=stock.flatMap((q,i)=>q<n&&v.d.lots[i]?[sizes[i]]:[])
    return row('go:stock:'+v.id,code(v),mix(stock),keys.length?tag(keys.join(' / ')+' 低库存','hot'):'')
   }),'按配码低于 '+n+' 件提醒。锁库 '+tot.locked+' 件，隔离 '+tot.hold+' 件。',btn('policy','调整提醒 ↗','flat'))
  }
  if(/结账|盘点|关账/.test(q)){
   const docs=list.filter(v=>v.production&&!v.production.closed).flatMap(v=>U.holds(v).map(k=>({...k,c:v})))
   return answerRows(prefix+'结账前还需 '+docs.length+' 项',rows(docs,d=>row('go:'+d.to,e(d.label),code(d.c))),'',go('books'+(c?':'+c.id:''),'分批结账检查 →','flat'))
  }
  if(/回传|平台|投递/.test(q)){
   const req=U.mailbox(s).filter(v=>list.includes(v.c)&&v.m.state!=='success')
   return answerRows('未确认请求 '+req.length+' 张',rows(req,r=>row('go:relay:'+r.c.id+':'+r.m.id,r.m.no+'　'+r.m.type,r.m.ref,O.response[r.m.state])),'结果未明请按原请求号回查。')
  }
  if(/现金|资金|收款|付钱|付款|未结|差额|核销|回款/.test(q)){
   const open=D.allBills(s).filter(v=>list.includes(v.c)&&v.d.left)
   return answerRows(prefix+'待收 '+money(tot.receivable)+'　待付 '+money(tot.payable),
    rows(open,r=>row('go:cash:'+r.c.id+':'+r.n,r.d.party,r.d.ref+'　'+r.label,money(r.d.left))),
    '待收减待付为 '+money(tot.receivable-tot.payable)+'。已确认的净现金 '+money(tot.cash)+'。',go('cash'+(c?':'+c.id:''),'核对原单 ↗','flat'))
  }
  if(/贡献|销售|收入|利润|渠道|亏/.test(q)){
   const stores=R.perStore(s,list)
   return answerRows(prefix+'已结贡献 '+money(tot.contribution),stores.map(v=>pair(v.name,money(v.gain))).join('')+
    hint('已结净销 '+money(tot.net)+'，已核准损耗 '+tot.damaged+' 件。此处未计固定经营费用。'),'',go(c?'review:'+c.id:'analysis:all','打开贡献分析 →','flat'))
  }
  if(/售后|退款|退件|换码|退货|客诉/.test(q)){
   const after=items.filter(v=>O.hasCase(v.c,v.o.id)||v.o.claim)
   return answerRows(prefix+'在办售后 '+after.length+' 笔',rows(after,r=>orderRow(r.c,r.o)),'已结退款 '+money(tot.refund)+'。',actions(go('service'+(c?':'+c.id:''),'售后台 ↗','flat'),go(c?'analysis:'+c.id:'analysis:all','分析退换原因 ↗','flat')))
  }
  if(/订单|发货|配送|快递|包裹/.test(q)){
   const open=items.filter(v=>!['void','done'].includes(v.o.status))
   return answerRows(prefix+'未完成订单 '+open.length+' 笔',rows(open,r=>orderRow(r.c,r.o)),'',go('orders'+(c?':'+c.id:''),'所有订单 ↗','flat'))
  }
  if(/上新|素材|商品图|文案|问答|商品页/.test(q))
   return answerRows('从封样提取商品资料',rows(list.filter(v=>v.sealed),v=>row('go:content:'+v.id,e(v.d.name),code(v),D.status(v))))
  if(/待办|先|做什么|优先|急|异常|超期/.test(q)){
   return answerRows('先看优先事项',rows(tasks,v=>row('go:'+v.to,e(v.title),code(v.card)+'　'+e(v.detail),O.roles[v.who])),tasks.filter(r=>r.urgent).length+' 个优先任务。按时限与异常自动排列。',go('todo','打开待办 ↗','flat'))
  }
  if(c)return answerRows(e(c.d.name)+' · '+code(c),product(c)+hint(D.status(c)+'　计划 '+P.qty(c)+' 件　交期 D'+c.d.due),'',actions(go(D.link(c),D.card(c)[2],'main'),btn('linked:'+c.id,'关联业务')))
  if(!s.cards.length)return answerRows('从第一件开始',go('new','建款 →','main'))
  return answerRows('没有匹配的本地规则',btn('spot','去全局搜索 ↗','flat'),'可以输入款号、模拟订单号、#凭证号，或选择下面的业务问题。')
 }
 function assistant([question]){
  const s=U.state,ctx=scope!==U.scenario
  if(ctx){scope=U.scenario;history=[];contextId=0}
  if(!question){
   U.resetAdvisor()
   const usesBatch=['order','orders','stock','ship','service','cash','review','plan','supply','books','analysis','content','shop','design','relay','media','trace','voice','tracking','supplier','promo','consult','coach','cause','floor','control','research','group'].includes(U.path[0])
   U.assistBatch(U.visibleBatch()||(usesBatch?selected():null))
   history=[]
  }
  const name=s.cards[contextId-1]
  const hello=name?'正在查看 '+code(name)+'。输入「全部」可切换到全公司。':'从当前账套查数据，点击结果回到原单。'
  const story=history.slice(-4).map(v=>`<div class="ofBubble buyer"><p>${e(v.q)}</p></div>${v.html}`).join('')
  const simulate=name?.production&&!OfficeDecision.blocked(name)?btn('intentPlan:'+name.id,'试算这款'):!name&&s.cards.some(c=>c.production)?btn('intentExample:6','试算备货'):''
  const host=pane('经营助理',hint(hello)+actions(btn('intentExamples','一句话预填','main'),simulate,go('coach','逐步带练'),go('coach:0:plan','推演到结账','flat'))+
   `<div class="ofChatLog">${story||answer(subject[U.path[0]]||'先处理什么',name)}</div>`+
   `<details class="ofMorePrompts"><summary>常用提问　·　${prompts.length} 项</summary><div class="ofPrompts">${prompts.map((x,i)=>btn('prompt:'+i,x)).join('')}</div></details>`+
   form('askAid','<input name="q" aria-label="查询或准备业务单" autocomplete="off" placeholder="例如 YW-01 追单60件，或 #24" maxlength="152"><button type="submit" class="ofBtn main">解析 →</button>')+
   hint('本机规则模拟，未调用外部模型。预填内容需核对后提交。'),'查询与草稿　/　本机模拟','ofAgent')
  const log=one('.ofChatLog',host)
  if(story){
   const last=all('.ofChatLog>.ofBubble',host).at(-1)
   if(last)log.scrollTop=last.getBoundingClientRect().top-log.getBoundingClientRect().top
  }
  if(!small())one('[name=q]',host).focus({preventScroll:true})
 }
 function askAid(q,id=0,context){
  P.must(q,'请输入一个问题。')
  const html=answer(q,context||U.state.cards[contextId-1],id)
  history=history.slice(-3).concat({q,html})
  assistant(['query'])
 }
 U.askAid=askAid
 command('intentPlan',([id])=>askAid(code(U.state.cards[+id-1])+' D'+(U.state.day+7)+' 华南仓 M 码能接 44 件吗？'))
 command('aid',assistant)
 command('prompt',([n])=>askAid(prompts[n]))
 submit('askAid',f=>askAid(f.v('q')))
})()
