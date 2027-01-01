// One view per affected batch. Obtain status from the active documents;
// opening the situation board never generates another alert or task.
;(()=>{
 const U=OfficeUI,A=OfficeData,C=OfficeCouncil,R=OfficeResolution,H=OfficeHorizon
 const {e,code,product,heading,values,money,actions,panel,go,btn,tag,hint,split,row,empty,command,pane}=U
 const live=s=>s.meetings.filter(C.live).map(m=>({m,now:C.review(s,m)}))
 function exceptions(s){
  const items=new Map()
  const add=(id,to,name,detail,who,rank,until=0)=>{
   if(!items.has(id))items.set(id,{c:s.cards[id-1],items:[],seen:new Set(),rank})
   const g=items.get(id)
   if(g.seen.has(to))return
   g.seen.add(to);g.rank=Math.min(g.rank,rank)
   g.items.push({to,name,detail,who,rank,until})
  }
  for(const {m,now:v} of live(s)){
   const label=C.ref(m)+' · '+(v.pending?'复核名额':v.late?'活动已过期':v.cut?'可用现货不足':'核对异常')
   if(v.pending||v.cut||v.flags.length||v.over.length)add(m.card,C.route(m),label,'已接 '+v.locked+' / '+v.limit+' 件 · 按现货还可接 '+(v.pending||v.late?0:v.available)+' 件',v.pending||v.late?1:4,v.over.length||v.pending||v.late?0:2,m.input.due)
   for(const y of v.over)add(y.id,'order:'+y.id+':'+y.order,C.ref(m)+' · 原单待发',OfficeBook.refOf(y.c,y.o.id)+' · '+y.o.n+' 件，请处理已接承诺。',3,0,m.input.due)
  }
  const jobs=A.tasks(s)
  for(const t of jobs){
   if(t.urgent||t.late||t.until&&t.until<=s.day)add(t.id,t.to,t.title,t.detail,t.who,t.urgent&&t.late?0:1,t.until)
  }
  for(const r of A.risks(s)){
   const issue=jobs.find(x=>x.to===r.to)
   add(r.id,r.to,r.name+' · '+r.label,r.detail,issue?.who??({'交期':10,'缺码':0,'质量暂停':2,'待收':6,'回传':4}[r.name]??1),r.name==='质量暂停'?0:2,issue?.until)
  }
  const cash=H.forecast(s)
  const groups=[...items.values()].sort((a,b)=>a.rank-b.rank||b.items.length-a.items.length||a.c.id-b.c.id)
  for(const g of groups)g.items.sort((a,b)=>a.rank-b.rank||(a.until||Infinity)-(b.until||Infinity))
  return {groups,cash}
 }
 function line(v){
  const left=v.until-U.state.day
  const by=OfficeBook.roles[v.who]+(v.until?' · D'+v.until:'')
  return row('go:'+v.to,e(v.name),e(v.detail||'')+' · '+by,tag(v.until&&left<0?'晚 '+(-left)+' 天':['优先','待办','跟踪'][v.rank],v.rank===0?'hot':v.rank===1?'sky':''))
 }
 const ledger=c=>{
  const list=U.state.rows.filter(v=>v.id===c.id).slice(-6).reverse()
  return '<details class="ofDetails"><summary>最近的业务凭证</summary>'+list.map(r=>row('proof:'+r.seq,e(r.label),e(r.detail),'#'+r.seq)).join('')+'</details>'
 }
 U.page('control',()=>{
  const s=U.state,{groups,cash}=exceptions(s),risk=cash.delay
  const c=U.selected(),current=groups.find(g=>g.c===c)||(!c&&groups[0])
  const top=heading('经营异常','D'+s.day+'　/　按款批归集',actions(go('todo','全部待办'),go('dispatch','跨岗派工'),go('meeting','产销决策')))
  const total=groups.flatMap(g=>g.items)
  const summary=values([['涉及款批',groups.length+' 批'],['优先处理',total.filter(v=>v.rank===0).length+' 个入口','warm'],['回执待查',cash.unknown.length+' 笔'],['回款延后 '+H.settings(s).delay+' 天',risk.gap?'缺 '+money(risk.gap):'余 '+money(risk.space),risk.gap?'warm':'lime']])
  const cashLink=row('go:horizon',risk.gap?'预计 D'+risk.hit+' 低于预留额':'13 周资金余量','按已确认条件与回款延后情境核对','看预测')
  const overview=panel('受影响的款批',groups.map(({c,items,rank})=>row('go:control:'+c.id,product(c),e(items[0].name),tag(items.length+' 项',rank===0?'hot':'sky'),current?.c===c?'on':'')).join('')||empty('当前没有到期或异常任务。'),btn('ocBasis','分组依据','flat'))
  const bill=panel('收付回查',cashLink+cash.unknown.map(r=>row('go:'+r.to,r.tag,e(r.who),r.delta<0?'已预留':'暂未计入')).join(''),
   OfficeFeed.linked(s)?go('erp','ERP 对单 ↗','flat'):'')
  if(!current)return top+summary+split(overview,bill+(c?empty('本批当前没有异常。',go('control','查看其他款批')):''),'equal')
  const owner=current.c
  U.showBatch(owner)
  const detail=panel(code(owner)+' · '+e(owner.d.name),current.items.map(line).join('')+actions(go('design:'+owner.id,'查原款','flat'),btn('memo:'+owner.id,'交接留言','flat'))+ledger(owner),tag(A.status(owner)))
  return top+summary+split(overview+bill,detail,'equal')
 })
 command('ocBasis',()=>pane('经营异常的范围',hint('把当日或逾期待办、质量暂停、缺码、回传异常和产销履约风险按款批归集。同一办理入口只展示一次，原待办仍逐条保留。')+
  hint('接单复核、逾期优先任务和已接待发订单先处理。收付结果未明按原流水复核。')+actions(go('todo','逐条核对'),go('handoff','跨岗交接'))))
 function respond(title,body,to,label){
  return '<div class="ofAnswer"><h3>'+title+'</h3>'+body+actions(go(to,label+' ↗','flat'))+'</div>'
 }
 function documents(s,q,c,list){
  const ref=q.match(/\b(RG-|SC-|ST-|EC-|QC-R|GC-|VT-|AD-|CT-)(\d+)\b/i)
  const match=(prefix,test)=>ref?ref[1].toUpperCase()===prefix:test.test(q)
  const select=(items,render)=>items.filter(v=>!ref||v.seq===+ref[2]).sort((a,b)=>b.seq-a.seq).slice(0,6).map(render).join('')
  const target=(key,fallback='')=>key+(c?':'+c.id:fallback)
  const check=x=>x.review?x.review.pass?'已签发':'已退回':'待核对'
  const missing=ref?hint('本账套未找到 '+e(ref[0])+'。'):''
  if(match('CT-',/余布|裁床实耗|余料|裁损/)){
   const V=OfficeCut
   const rows=select((ref?s.cards:list).flatMap(b=>V.records(b).map(x=>({seq:x.seq,b,x}))),({b,x})=>
    row('go:'+V.route(b,x),V.ref(x)+' · '+code(b),x.roll+' · 余布在库 '+V.balance(x)+' cm',V.state(x)))
   return respond('裁床实耗与余布',rows||missing||hint('尚无实测。领扎开工后按卷回填用量。'),target('remnant'),'查看实耗')
  }
  if(match('AD-',/素材复盘|投放来源|千次曝光|曝光贡献/)){
   const M=OfficeAttribution
   const log=(ref?s.cards:list).filter(v=>v.traffic).flatMap(b=>M.all(b).map(x=>({seq:x.seq,b,x})))
   const cache=new Map()
   const rows=select(log,({b,x})=>{
    if(x.undo)return row('proof:'+x.undo.seq,M.ref(x)+' · 已撤回',e(x.undo.note),'查依据')
    if(!cache.has(b))cache.set(b,M.report(s,b).rows)
    const r=cache.get(b).find(v=>v.x.seq===x.seq)
    return row('go:'+M.route(b,x),M.ref(x)+' · 素材 #'+x.art,code(b)+' · '+r.items.length+' 笔来源单 · 已退 '+r.facts.returned+' 件',r.ready?money(r.per)+' / 千次':r.state)
   })
   return respond('素材复盘 · 观察 7 天',rows||missing||hint('尚无投放来源证明。'),target('traffic'),'对照投放')
  }
  if(match('GC-',/团体订货|团购报价|团体报价|客户批版|专批备货|分批交付/)){
   const G=OfficeGroup
   const rows=select(G.list(s).filter(x=>ref||!c||x.card===c.id||G.batch(s,x)===c),x=>
    row('go:'+G.route(x),G.ref(x)+' · '+G.customers[x.input.customer],
     code(s.cards[x.card-1])+' · '+x.input.qty+' 件 · '+money(x.model.total),G.status(s,x)))
   return respond('团体订货',rows||missing||hint('暂无报价。可按现货或原版专批测算两次交货。'),target('group'),'查看团体订货')
  }
  if(match('VT-',/门店试穿|门店回访|试穿记录|跨仓选购|回店复购/)){
   const V=OfficeRetail
   const rows=select(V.rows(s).filter(v=>ref||!c||v.c===c).map(v=>({...v,seq:v.v.seq})),({v,c:b})=>{
    const order=V.outcome(b,v)?.o
    return row('go:'+V.route(b,v),V.ref(v)+' · '+V.places[v.site],code(b)+' · '+V.reasons[v.reason]+' · '+V.consent(s,v),
     order?A.orderStatus(b,order):'未下单')
   })
   return respond('门店试穿',rows||missing||hint('暂无门店试穿记录。'),target('retail'),'查看试穿记录')
  }
  if(match('RG-',/上市波段|波段企划|系列配色|首单预算/)){
   const S=OfficeSeason
   const rows=select(S.list(s).filter(x=>ref||!c||x.model.items.some(v=>v.parent===c.id||v.child===c.id)),x=>
    row('go:'+S.route(x),S.ref(x)+' · '+e(x.input.name),'D'+x.input.launch+' 上市 · '+x.model.qty+' 件 · '+money(x.model.total),check(x)))
   return respond('上市波段',rows||missing||hint('还没有波段单，可从已签款中组合款色和首单数量。'),'season','选款与排程')
  }
  if(match('EC-',/封样变更|旧版去向|版签|换版/)){
   const V=OfficeRevision
   const rows=select(V.all(s).filter(x=>ref||!c||x.code===c.d.code),x=>row('go:'+V.route(x),V.ref(x)+' · '+x.code,
    'V'+s.cards[x.source-1].rev+' → V'+s.cards[x.target-1].rev+' · '+e(x.note),x.review?check(x):V.status(s,s.cards[x.target-1],x).checks.filter(v=>v==='已核对').length+' / 5 已核'))
   return respond('封样变更',rows||missing||hint('还没有变更单。新样衣封样后可评估切换。'),target('revision'),'查原版与在制品')
  }
  if(match('SC-',/供应商改善|差异索赔|供货差异|索赔|赔付进度/)){
   const V=OfficeRecovery,batches=ref?s.cards:list
   const rows=select(batches.flatMap(b=>V.all(b).map(x=>({b,x,seq:x.seq}))),({b,x})=>row('go:'+V.route(b,x),V.ref(x)+' · '+code(b),
    '额外费用 '+money(x.cost)+' · 已收 '+money(V.paid(x))+' · 待收 '+money(V.outstanding(x)),V.progress(x)))
   const pending=ref?'':batches.flatMap(b=>V.sources(s,b).filter(v=>!v.existing).map(v=>row('go:recovery:'+b.id,code(b)+' · '+v.roll,e(v.why),'待定责'))).slice(0,4).join('')
   return respond('供货差异与索赔',rows+pending||missing||hint('未发现可核对的供货差异。'),target('recovery'),'核原单')
  }
  if(match('ST-',/库存处置|退件复售|尾货|季末折价|库存退出/)){
   const X=OfficeExit,batches=(ref?s.cards:list).filter(v=>v.production)
   const rows=select(batches.flatMap(b=>X.all(b).map(x=>({b,x,seq:x.seq}))),({b,x})=>
    row('go:'+X.route(b,x),X.ref(x)+' · '+code(b),X.paths[x.choice],check(x)))
   const stock=ref?'':batches.slice(0,4).map(b=>{const v=X.metrics(s,b);return row('go:exit:'+b.id,code(b),'库龄 '+v.days+' 天 · 待检 '+v.held+' 件','可售 '+v.qty)}).join('')
   return respond('季末处置与复售',rows+stock||missing||hint('暂无已入库的批次。'),target('exit'),'测算回收')
  }
  if(match('QC-R',/验布标准|试行标准|误退|缩水率/)){
   const S=OfficeStandards
   const rows=select(S.all(s).filter(x=>ref||!c||x.fabric===c.d.fabric),x=>row('go:'+S.route(x),S.ref(x)+' · '+OfficeProduct.fabrics[x.fabric][0],S.label(x),S.state(s,x)))
   return respond('面料验收',rows||missing||hint(S.ref(S.base)+'　'+S.label(S.base)+' · 色卡相符'),target('standards'),'回放验布')
  }
 }
 U.manageAnswer=(s,q,c,ticket)=>{
  const list=c?[c]:s.cards
  if(!ticket&&/ERP.*(?:页|对单|接收)|缺页|漏页|重复页|分页对单|聚水潭/i.test(q))
   return respond('分页对单 · '+OfficeFeed.batch,U.feedAdvice(),'erp','查看接收与原始行')
  if(!ticket&&/外发延期|外协延期|绣片晚|晚回厂|换线成本|WXG-\d+/i.test(q))
   return respond('外发延期 · 处理依据',U.delayAdvice(s,c,q),c?'floor:'+c.id:'floor','查看扎单')
  if(!ticket&&/换料回验|新品回验|换料风险|试穿回验/.test(q))
   return respond('新品回验 · 旧版与新样',U.trialAdvice(s,c),'tryout'+(c?':'+c.id:''),'查看新旧对照')
  const key=q.match(/\bDY-[A-Z0-9]{2,12}\b/i)?.[0].toUpperCase()
  if((key&&(!ticket||/染缸|缸号|布卷/.test(q)))||(!ticket&&/布卷去向|按缸追|同缸追/.test(q)&&!/RL-/i.test(q))){
   const batches=key?s.cards:list
   const hits=batches.flatMap(b=>{
    const src=OfficeMaking.rollList(s,b).find(x=>!key||x.audit?.dye===key)
    if(!src)return []
    const a=OfficeOrigin.view(s,b,src.seq,!!key)
    return [row('go:'+OfficeOrigin.routes(b,src.seq,a.dye),code(b)+' · '+(key||src.roll),
     a.scope.length+' 卷 · 同源 '+a.amount.linked+' 件 · 混卷 '+a.amount.mixed+' 件 · 来源未明 '+a.amount.unknown+' 件','核对')]
   })
   return respond(key?'按缸查去向 · '+key:'按卷查去向',hits.join('')||hint('未找到对应的验布或到料记录。'),'rolls','查看布卷')
  }
  if(ticket&&/贡献|毛利|追因|运费|分摊|实收/.test(q)){
   const o=ticket.o
   if(o.status==='void')return respond('订单已撤销',hint('这笔单已释放库存，不计入贡献。'),U.orderHref(c,o),'查原单')
   const v=OfficeLines.byOrder(c,o)
   return respond('订单贡献 · '+OfficeBook.refOf(c,o.id),values([['已结销售贡献',v.posted?money(v.amounts.gain):'待结算'],['实收净额',money(v.paid)],['待核净额',money(v.remaining)]]),'cause:'+c.id+':'+o.id,'核对分摊')
  }
  if(ticket)return
  const found=documents(s,q,c,list)
  if(found)return found
  if(/一款全景|款批全景|经营全景|全链路进度/.test(q)){
   const rows=list.slice(0,6).map(b=>row('go:chain:'+b.id,code(b)+' · '+e(b.d.name),A.status(b),A.card(b)[2])).join('')
   return respond('从封样到结算',rows||hint('还没有款批。'),c?'chain:'+c.id:'chain','查看一款全景')
  }
  if(/现金预测|资金余量|13\s*周|十三周|回款延后|资金预留/.test(q)){
   const t=H.forecast(s),risk=t.delay
   return respond('全公司 · 13 周现金预测',values([['当前',money(t.opening)],['按期周末余额',money(t.normal.closing)],['延后情境最低',money(risk.min)]])+hint(risk.gap?'D'+risk.hit+' 首次低于预留，缺口 '+money(risk.gap)+'。':'扣除预留后可调 '+money(risk.space)+'。'),'horizon','查看周明细')
  }
  if(/经营异常|风险汇总|当前异常/.test(q)){
   const g=exceptions(s).groups.filter(x=>list.includes(x.c))
   return respond('待核对的款批',g.slice(0,6).map(x=>row('go:control:'+x.c.id,code(x.c),e(x.items[0].name),x.items.length+' 项')).join('')||hint('当前范围暂无异常。'),'control','经营异常')
  }
  if(/产销会|活动名额|产销决策|接单上限|PS-\d+/i.test(q)){
   const ref=q.match(/PS-([0-9]+)/i)
   const plans=s.meetings.filter(m=>ref?m.seq===+ref[1]:list.includes(s.cards[m.card-1])&&!m.replaced).reverse().slice(0,5)
   const cards=plans.map(m=>{
    const v=m.sign?C.ready(s,m):null
    const summary=v?'已接 '+v.locked+' / '+C.ceiling(m)+' 件 · 还可接 '+(m.closed||v.late||C.changing(m)?0:v.available)+' 件':'提案 '+m.plan.covered+' 件 · 尚未生效'
    return row('go:'+C.route(m),C.ref(m)+' · '+code(s.cards[m.card-1]),summary,C.stage(m))
   }).join('')
   return respond('产销决策',cards||hint('尚无匹配的决策单。'),'meeting'+(c?':'+c.id:''),'重新推演')
  }
  if(/经营记忆|经验复用|活动复盘|备货经验/.test(q)){
   const rows=s.meetings.filter(m=>m.closed&&list.includes(s.cards[m.card-1])).slice(-5).map(m=>{
    const a=OfficeMemory.facts(s,m)
    return row('go:'+OfficeMemory.route(m),C.ref(m)+' · '+code(s.cards[m.card-1]),'签收 '+a.signed+' 件 · 已退 '+a.returned+' 件',money(a.gain))
   }).join('')
   return respond('已复盘的活动',rows||hint('暂无已复盘活动，可打开产销复盘情境。'),'memory','对照经营记录')
  }
  if(/验布|染缸|工序瓶颈|外发件|工序工时/.test(q)){
   const cloth=/验布|染缸/.test(q)
   const rows=list.filter(v=>v.purchase).map(v=>{
    const left=OfficeMaking.dueRolls(s,v).length,t=OfficeMaking.open(v)[0]
    const name=cloth?'实收 '+OfficeMaking.rollList(s,v).length+' 卷 · 已验 '+(v.bolts?.length||0)+' 卷':v.pace?'工序日产 '+v.pace.cap+' 件':'沿用班组产能'
    const target=t&&!cloth?'floor:'+v.id+':'+t.no:'making:'+v.id+(cloth?':cloth':'')
    return row('go:'+target,code(v),name,cloth?(left?'待验 '+left+' 卷':'查看'):t?'外发 '+OfficeMaking.pending(v)+' 件':'排产')
   })
   return respond('工序与验布',rows.slice(0,6).join('')||hint('请先签发委托。'),'making','看工单')
  }
  if(/反馈对照|同版反馈|反馈集中|投诉集中|集中在哪/.test(q)){
   const F=OfficeSignals,topic=F.topics.findIndex(t=>q.includes(t))
   const k=topic>=0?topic:/盘扣|扣位|刺绣/.test(q)?6:null
   const sku=OrderBook.sizes.indexOf(q.match(/\b(XL|S|M|L)\s*码/i)?.[1].toUpperCase())
   const days=Number(q.match(/(\d+)\s*天/)?.[1]||7)
   const ref=c?.production?c:list.find(b=>b.production)
   if(!ref||k===null||!F.windows.includes(days))return respond('同版反馈对照',hint('请选择具体问题和观察期，例如“7 天内 M 码胸围偏紧反馈集中在哪里”。'),'signals'+(ref?':'+ref.id:''),'按批次与渠道对照')
   if(!c&&list.some(v=>v.production&&!F.group(ref,v)))return respond('先选款号和版次',list.filter(v=>v.production).slice(0,6).map(v=>row('go:'+F.route(v,k,sku,days),code(v),F.topics[k],'同版反馈')).join(''),'cause','查看全部款批')
   const m=F.inspect(s,ref,k,sku,days)
   return respond(F.topics[k]+' · '+m.advice.label,hint(e(ref.d.name)+' V'+ref.rev+' · '+(OrderBook.sizes[sku]||'全部尺')+'码 · 签收后 '+days+' 天 · '+m.all.k+' / '+m.all.n+' 单')+hint(m.advice.reason),F.route(ref,k,sku,days),'看对照与凭证')
  }
  if(/售后追因|退货原因|尺码贡献|改进单/.test(q)){
   const open=list.flatMap(v=>R.issues(v).filter(x=>!x.closed).map(x=>row('go:'+R.target(v,x),R.ref(x)+' · '+code(v),R.kinds[x.kind][0],R.status(s,v,x))))
   return respond('售后追因',open.slice(0,6).join('')||hint('当前没有在办的改进单，按尺码和原订单查找线索。'),'cause'+(c?':'+c.id:''),'查看线索')
  }
 }
})()
