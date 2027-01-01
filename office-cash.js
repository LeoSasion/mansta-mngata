(()=>{
 const U=OfficeUI,O=OfficeBook,D=OfficeData,P=OfficeProduct,B=SeasonBook
 const {one,all,money,sizes,e,asInt,btn,go,tag,hint,actions,values,split,title,panel,grid,heading,input,fee,select,vec,form,row,empty,code,product,tabs,set,csv,formBox,matrix,page,command,submit,watch,pane,ask,small,post,selected}=U
 const {ico,trail,head,rootHint}=U

 const {admitted,orderHref}=U
 const {sum,combine,depots,period}=B
 const status={review:'待复核',checking:'待回查',unknown:'结果未知',rejected:'退回',failed:'查无入账',posted:'已入账'}
 const signed=v=>(v>0?'+':'')+money(v)
 const link=(c,n)=>'cash:'+c.id+':'+n
 const payName=d=>d.sign<0?'付款':d.sign>0?'收款':'零额'
 const sumBy=(rows,fn)=>sum(rows.map(fn))
 function payAction(c,d,n){
  if(!d.left)return tag('已核平','lime')
  const p=d.pending,act=(op,txt,type='')=>btn('bank:'+c.id+':'+n+':'+op,txt,type)
  if(!p){
   return form('pay:'+c.id+':'+n,grid(fee('本笔金额','amount',d.left)+select('方向','sign',[[-1,'付款'],[1,'收款']],d.sign))+
    input('模拟流水号','serial',O.unique(U.state,'cash'))+
    actions(btn('partPay:'+d.left+':2','分两笔 · 先核一半'),btn('partPay:'+d.left+':1','全部余额'))+
    '<div class="ofPayEstimate"></div>','登记并提交复核','pay')
  }
  const review=p.status==='review'
  const next=review?actions(act('release','通过复核 →','main'),act('rejectCash','退回出纳')):
   actions(act('post',p.status==='unknown'?'原号查回入账':'确认已入账','main'),p.status==='checking'?act('unknown','模拟超时','warn'):'',act('fail','查无入账','flat'))
  return title(p.serial,tag(D.cashStatus(d),p.status==='unknown'?'hot':'sky'))+
    hint(payName(d)+'　'+money(p.amount)+'　/　'+(review?'复核资金方向和本笔金额，确认后仍需回查。':'未查到明确结果前，请保留原流水号。'))+next
 }
 function payPanel({c,d,n}){
  const t=c.production,rec=d.order?t.orders[d.order-1]:null
  const origin=rec?go(orderHref(c,rec),'原订单 '+rec.ref+' ↗','flat'):go('supply:'+c.id,'委托生产单 ↗','flat')
  const history=c.ledger.map((v,i)=>({...v,seq:c.trace[i]})).filter(v=>v.doc===n).reverse()
  const sources=d.moves.slice().reverse().map(p=>row('bankRecord:'+c.id+':'+p.id,p.serial,payName(d)+'　'+money(p.amount),tag(status[p.status],p.status==='posted'?'lime':'sky'))).join('')
  return panel(payName(d)+'　'+d.party,product(c)+hint(d.ref+'　/　第 '+d.period+' 期')+
   values([['原额',signed(d.due)],['已核',money(d.paid)],['未核',money(d.left),'lime']])+payAction(c,d,n)+
   actions(origin,go('books:'+c.id,'结账检查 ↗','flat')),tag(D.cashStatus(d),d.left?'sky':'lime'))+
   (sources?panel('收付流水',sources,tag(history.length+' 次操作')):'')
 }
 function extras(cards){
  const acts=cards.flatMap(D.adjustments)
  if(!acts.length)return ''
  return panel('供货差异与整修',values([['已付',money(sumBy(acts,v=>v.sign<0?v.paid:0))],['补偿已收',money(sumBy(acts,v=>v.sign>0?v.paid:0))],['补偿待收',money(sumBy(acts,v=>v.left))]])+
   hint('单列计入公司净现金和经营贡献，原采购及销售结算保持不变。')+
   acts.map(v=>row('go:'+v.to,v.ref+' · '+v.party,code(v.c)+' · '+(v.left?'待收 '+money(v.left):'已核清'),signed(v.sign*v.due))).join(''))
 }
 function cash(){
  const c=selected(),s=U.state,all=D.allBills(s).filter(r=>!c||c===r.c)
  const focus=all.find(v=>v.n===+U.path[2])||all.find(v=>v.d.pending)||all.find(v=>v.d.left)||all.at(-1)
  const headingText=heading('收付款核销',c?code(c):'出纳与财务　/　本机模拟',actions(go('horizon',ico('trend')+'13 周现金预测'),c?go('cash','全部原单','flat'):'',btn('paymentsCsv','导出明细'),btn('bankImport','账单回查 →','main')))
  const extra=extras(c?[c]:s.cards)
  if(!focus)return headingText+extra+(c?rootHint(c):empty('尚无待核原单。验收成衣或结算订单后会产生收付记录。',go('stock','查看库存')))
  const by=(sign,k)=>money(sumBy(all,v=>v.d.sign===sign?v.d[k]:0))
  const metrics=panel('',values([['已收',by(1,'paid')],['已付',by(-1,'paid')],['待收',by(1,'left')],['待付',by(-1,'left')]]))
  const rowView=({c,d,n,label})=>row('go:'+link(c,n),d.party+'　'+tag(label,d.pending?.status==='unknown'?'hot':d.left?'sky':'lime'),d.ref,d.left?signed(d.sign*d.left):money(d.due),focus.c===c&&focus.n===n?'active':'')
  const list=all.filter(v=>v.d.left).sort((a,b)=>Number(!!b.d.pending)-Number(!!a.d.pending))
  const paid=all.filter(v=>!v.d.left)
  const left=panel('待核',list.map(rowView).join('')||hint('没有待核销款项。'),tag(list.length+' 笔'))+
   (paid.length?panel('已结清',paid.map(rowView).join(''),tag(paid.length+' 笔')):'')
  return headingText+metrics+extra+split(left,payPanel(focus),'equal ofQueue')
 }
 page('cash',cash)
 command('bankRecord',([id,i])=>{
  const c=U.state.cards[id-1],p=c.production.cash.rows[i-1],d=c.production.cash.docs.find(d=>d.ref===p.ref)
  const from=c.ledger.findIndex(v=>v.op==='pay'&&v.serial===p.serial)
  const docs=c.ledger.flatMap((v,n)=>n===from||v.row===+i?[U.state.rows[c.trace[n]-1]]:[])
  pane(p.serial,product(c)+values([['方向',payName(d)],['金额',money(p.amount)],['状态',status[p.status]]])+
   docs.map(r=>row('proof:'+r.seq,'#'+r.seq+'　'+e(r.label),O.role(r.by)+'　'+e(r.detail))).join(''),e(d.ref))
 })
 command('partPay',([n,parts])=>set(formBox(),{amount:Math.ceil(+n/+parts)/100}))
 watch('pay',(f,h)=>{
  const [,id,n]=h.dataset.submitOf.split(':'),d=U.state.cards[id-1].production.cash.docs[n-1],v=f.amount('amount')
  const duplicate=admitted().some(c=>c.production.cash.rows.some(r=>r.serial===f.v('serial').toUpperCase()))
  const error=+f.v('sign')!==d.sign?'原单需要'+payName(d):duplicate?'流水号已登记，请按原号查回。':!B.int(v,1,d.left)?'金额须在未核销余额以内。':''
  one('.ofPayEstimate',h).innerHTML=error?hint(error,true):hint('本笔入账后，余额 '+money(d.left-v)+'。')
 })
 submit('pay',(f,[id,n])=>post('pay',{doc:+n,amount:f.amount('amount'),serial:f.v('serial').toUpperCase(),sign:Number(f.v('sign'))},+id,link(U.state.cards[id-1],n)))
 command('bank',([id,n,op])=>{
  const c=U.state.cards[id-1],d=c.production.cash.docs[n-1],p=d.pending
  P.must(p,'请查看当前原单。')
  const title={release:'通过复核',rejectCash:'退回出纳',unknown:'回执超时',fail:'查无入账',post:'确认入账'}
  const issue={release:'提交模拟回查，尚不改变收付。',rejectCash:'保留原流水及退回记录。',fail:'原流水登记为失败，仍需核销该笔余额。',post:'按本笔金额核销，计入净现金。'}
  const apply=()=>post(op,{doc:+n,row:p.id},+id,link(c,n))
  if(op==='unknown')return apply()
  ask(title[op]+'？',hint(p.serial+'　/　'+d.party)+values([['本笔'+payName(d),money(p.amount)],['未核余额',money(d.left)]])+hint(issue[op]),title[op],apply)
 })
 command('paymentsCsv',()=>{
  const list=D.allBills(U.state).filter(v=>!selected()||v.c===selected())
  const extra=(selected()?[selected()]:U.state.cards).flatMap(D.adjustments).flatMap(d=>
   (d.moves?.length?d.moves:[null]).map(m=>[code(d.c),d.ref,'单列',d.party,payName(d),d.due/100,d.paid/100,d.left/100,
    m?.serial||'#'+d.seq,(m?.amount??d.paid)/100,d.left?'待核余额':'已核清']))
  csv('核销明细',[['款批','原单号','期次','对方','方向','原金额（元）','已核金额','余额','模拟流水','本笔金额','流水状态'],
   ...list.flatMap(({c,d})=>(d.moves.length?d.moves:[null]).map(m=>[code(c),d.ref,d.period,d.party,payName(d),d.due/100,d.paid/100,d.left/100,m?.serial||'',m?m.amount/100:'',m?status[m.status]:D.cashStatus(d)])),...extra])
 })
 function holds(c){
  const t=c.production
  const docs=B.blockers(t).map(({tab,label,id})=>{
   const to=({move:'stock',price:'content',orders:'order',cash:'cash',batch:'stock'})[tab]
   const dest=to+':'+c.id+(id?':'+id:'')
   return {label,to:dest}
  })
  for(const m of O.opened(c))docs.push({label:m.type+'　'+m.no+' · '+O.response[m.state],to:'relay:'+c.id+':'+m.id})
  for(const a of c.after.filter(x=>x.status==='open'))docs.push({label:O.refOf(c,a.id)+' 顾客申请',to:'service:'+c.id+':'+a.id})
  for(const p of OfficePromo.blocking(U.state,c))docs.push({label:'活动尚未结束 · '+p.name,to:'promo:'+c.id+':'+p.id})
  if(OfficeQuality.active(c))docs.push({label:'质量暂停，待主管放行',to:'trace:'+c.id})
  if(OfficeMedia.latest(c)?.state==='pending')docs.push({label:'短片审核中',to:'media:'+c.id})
  if(c.proofs.at(-1)?.state==='pending')docs.push({label:'素材审核中',to:'content:'+c.id})
  if(!t.closed&&t.periods.length&&t.periods.at(-1).last+1===t.trail.length)docs.push({label:'新期尚无业务，先办理新订单或售后。',to:'orders:'+c.id})
  return docs
 }
 const statement=(c,p,scope=false)=>{
  const valuation=p.end.value-p.opening,all=scope?'累计':'本期'
  return values([['净销售额',money(p.net)],['净销件数',p.sold],['净现金',money(p.cash)],[all+'贡献',money(p.contribution),p.contribution<0?'warm':'lime']])+
   `<div class="ofEquality">
    <div>净现金<b>${money(p.cash)}</b></div><i>+</i>
    <div>货值变动<b>${money(valuation)}</b></div><i>−</i>
    <div>${all}贡献<b>${money(p.contribution)}</b></div><i>=</i>
    <div class="${p.diff?'warm':'lime'}">差额<b>${money(p.diff)}</b></div></div>`+
    actions(go('review:'+c.id+':'+p.no,'追溯贡献 ↗','flat'),btn('periodCSV:'+c.id+':'+p.no,'本期报表 ↓','flat'))
 }
 function closeOptions(c){
  const t=c.production,h=holds(c),p=period(t)
  if(t.closed){
   const can=B.totals(t).free||t.orders.some(o=>o.status==='done'&&sum(o.rest))
   return panel('第 '+p.no+' 期已结账',hint('原账期已冻结，保留凭证和期末库存。'+(can?'结转后可继续接单或办理跨期售后。':'本批已无可结转库存与售后。'))+
    actions(can?btn('closeAct:carry:'+c.id,'结转第 '+(p.no+1)+' 期','main'):'',btn('derive:'+c.id,'追单或改版'),go('analysis:'+c.id,'经营推演 ↗','flat')),tag('已封账','lime'))
  }
  if(h.length)return panel('结账前检查',h.map(v=>row('go:'+v.to,e(v.label),'',tag('去办理','hot'))).join(''),tag(h.length+' 项','hot'))
  if(!t.count)return panel('期末盘点',hint('订单、调拨、回传及收付已核清。按双仓四码实点后锁定本期。')+
   actions(btn('count:'+c.id,'两仓盘点 →','main'),go('orders:'+c.id,'继续经营','flat')),tag('待盘点','sky'))
  const rec=t.count,delta=rec.diff
  const detail=rec.extra?'存在溢余或错仓，请主管解锁复点。':delta?'确认短少 '+sum(rec.loss)+' 件，核销将减少 '+money(sum(rec.loss)*t.base.unit)+' 贡献。':'两仓账实一致，可以签结。'
  return panel('主管复核',matrix(t.stock.flatMap((q,i)=>[[depots[i]+'账',q],[depots[i]+'实',rec.counted[i]]]))+hint(detail,delta)+
   actions(!rec.extra?btn('closeAct:'+(delta?'writeoff':'close')+':'+c.id,delta?'核销盘亏':'签结本期 →',delta?'warn':'main'):'',btn('closeAct:recount:'+c.id,'解锁复点')),tag(delta?'盘点差异':'核对一致',delta?'hot':'lime'))
 }
 function history(c){
  const t=c.production,prev=t.periods.slice().reverse()
  return (prev.length?panel('已结账期',prev.map(p=>row('archivePeriod:'+c.id+':'+p.no,'第 '+p.no+' 期　/　结存 '+p.end.free+' 件','净销售额 '+money(p.net),money(p.contribution))).join('')):'')+
   panel('盘点记录',trail(c,['count','writeoff','close','carry','recount'],6)||hint('还未盘点。'),go('log:'+c.id,'本批凭证 ↗','flat'))
 }
 function company(){
  const all=admitted(),v=D.totals(U.state.cards)
  const meta=heading('经营复盘','各款累计　/　按销售结算入账',actions(go('cash','收付明细'),go('cause','按订单和尺码拆解'),go('memory','经营记忆'),go('analysis','经营推演 →','main')))
  if(!all.length)return meta+extras(U.state.cards)+empty('成衣入库后可以查看分批账簿。',go('stock','查看当前进度'))
  const numbers=values([['累计净销',money(v.net)],['已结贡献',money(v.contribution),'lime'],['净现金',money(v.cash)],['库存货值',money(v.value)]])
  const list=all.map(c=>{
   const t=c.production,status=t.closed?'已封账':t.count?'待签结':holds(c).length+' 项待办',r=B.totals(t)
   return row('go:books:'+c.id,product(c),'第 '+period(t).no+' 期　/　'+status+'　/　净销 '+money(r.net),
    '贡献 '+money(r.contribution))
  }).join('')
  return meta+panel('',numbers)+extras(U.state.cards)+panel('分批账簿',list,btn('allBooks','汇总表 ↓','flat'))
 }
 function books(){
  const c=selected(),t=c?.production
  if(!c)return company()
  if(!t)return rootHint(c)
  const p=period(t)
  return head(c,'books',go('books','所有账簿','flat'),admitted())+
   split(panel('第 '+p.no+' 期　/　'+(t.closed?'已结':'进行中'),statement(c,p),go('review:'+c.id+':0','累计拆解 ↗','flat'))+
    panel('批次收支',values([['期初货值',money(p.opening)],['期末货值',money(p.end.value)],['跨期补扣单',p.credits+' 笔'],['未收',money(t.cash.receivable)],['未付',money(t.cash.payable)]],'ledger')+
     matrix(t.stock.map((a,i)=>[depots[i],a])),go('cash:'+c.id,'查看收付 ↗','flat'))+history(c),closeOptions(c),'equal ofQueue')
 }
 page('books',books)
 command('count',([id])=>{
  const c=U.state.cards[id-1],t=c.production
  pane('两仓实盘',product(c)+
   form('count:'+id,depots.map((d,i)=>title(d,tag('账 '+sum(t.stock[i])+' 件'))+vec('stock'+i,t.stock[i])).join('')+
    actions(btn('stockDiff:0','账实一致'),btn('stockDiff:-1','模拟短少 1 件'),btn('stockDiff:1','模拟溢余 1 件'))+
    '<div class="ofCountCheck"></div>'+hint('登记后锁定本批。出现溢余须复点，短少可复点或核实报损。'),'登记实点结果','count'),code(c)+'　/　第 '+period(t).no+' 期')
 })
 command('stockDiff',([n])=>{
  const h=formBox(),id=h.dataset.submitOf.split(':')[1],c=U.state.cards[id-1],counts=c.production.stock.flat()
  const k=Math.max(0,counts.findIndex(v=>v>0))
  counts[k]=Math.max(0,counts[k]+Number(n))
  set(h,Object.fromEntries(counts.map((a,i)=>['stock'+Math.floor(i/4)+(i%4),a])))
 })
 watch('count',(f,h)=>{
  const c=U.state.cards[h.dataset.submitOf.split(':')[1]-1]
  const differences=depots.flatMap((name,i)=>combine(f.vec('stock'+i),c.production.stock[i],-1).flatMap((delta,sz)=>delta===0?[]:[name+'　'+sizes[sz]+'　'+(Number.isFinite(delta)?(delta>0?'+':'')+delta:'未填')]))
  one('.ofCountCheck',h).innerHTML=differences.length?hint(differences.join('　/　'),true):tag('两仓四码相符','lime')
 })
 submit('count',(f,[id])=>post('count',{east:f.vec('stock0'),south:f.vec('stock1')},+id,'books:'+id))
 command('closeAct',([op,id])=>{
  const c=U.state.cards[id-1],t=c.production,p=period(t)
  const labels={close:['确认结账','核对本批现金、货值与已结贡献，将本期记录冻结。'],writeoff:['核销盘亏','以实盘为准登记损失，更新库存后需要再次盘点。'],
   recount:['解锁复点','保留原始盘点记录，重新开放本批办理。'],carry:['结转到下期','原批号、剩余库存与原订单继续保留，无新增采购或现金。']}
  const [text,note]=labels[op]
  ask(text+'？',product(c)+hint(note)+values([['账期','第 '+p.no+' 期'],['贡献',money(p.contribution)],['货值',money(p.end.value)]]),text,()=>post(op,{},+id,'books:'+id))
 })
 const getPeriod=(t,n)=>t.periods[n-1]||period(t)
 command('archivePeriod',([id,n])=>{
  const c=U.state.cards[id-1],p=getPeriod(c.production,+n)
  pane('第 '+p.no+' 期',product(c)+statement(c,p)+matrix(p.stock.map((q,i)=>[depots[i],q]))+
   row('proof:'+c.trace[p.last-1],'结账凭证 #'+c.trace[p.last-1]),code(c)+'　/　历史封账')
 })
 const reportHeader=['款批','账期','开账方式','期初件','入库件','净销件','损耗件','结存可售件','净销元','退款元','货值元','净现金元','贡献元','未结差额元']
 const toRow=(c,p)=>[code(c),p.no,p.no<=c.production.periods.length?'已结':'进行中',p.brought,p.inbound,p.sold,p.damaged,p.end.free,p.net/100,p.refund/100,p.end.value/100,p.cash/100,p.contribution/100,p.diff/100]
 command('periodCSV',([id,n])=>{
  const c=U.state.cards[id-1]
  csv(code(c)+'-第'+n+'期',[reportHeader,toRow(c,getPeriod(c.production,n))])
 })
 command('allBooks',()=>csv('分批复盘',[reportHeader,...admitted().flatMap(c=>[...c.production.periods,...(c.production.closed?[]:[period(c.production)])].map(p=>toRow(c,p)))]))
 const reportFor=(c,n)=>SeasonReview.report(c.production,c.ledger,n)
 function rowExplanation(c,r){
  const parts=r.items.map(x=>{
   const n=c.trace[x.seq-1],v=U.state.rows[n-1]
   const check=x.seq===x.settled?'':btn('proof:'+c.trace[x.settled-1],'随 #'+c.trace[x.settled-1]+' 结算','flat')
   return row('proof:'+n,'#'+n+'　'+e(v.label),e(x.context),signed(x.amount))+check
  }).join('')
  return title(r.name,tag(signed(r.amount),r.amount<0?'hot':'lime'))+hint(e(r.note))+
   values([['计入前',money(r.start)],['计入后',money(r.end)]])+(parts||empty('这一项尚未发生。'))
 }
 function deltaItems(c,report){
  return report.open.map(r=>{
   const [,tab,n]=r.jump.split(':')
   return row('go:'+(tab==='orders'?'order':'cash')+':'+c.id+':'+n,e(r.label),e(r.detail),signed(r.amount))
  }).join('')
 }
 function chart(c,report,k){
  const rows=report.sets[k],min=Math.min(0,...rows.map(x=>x.end)),max=Math.max(0,...rows.map(x=>x.end)),span=max-min||1
  const x=v=>Math.max(0,(v-min)*100/span)
  const blocks=rows.map((r,i)=>{
   const begin=x(Math.min(r.start,r.end)),end=x(Math.max(r.start,r.end))
   return `<button type="button" data-of="water:${i}" aria-pressed="false" style="--i:${i}">
    <span>${r.name}</span>
    <span class="ofWaterPlot" style="--zero:${x(0)}%">
     <i style="--w:${end-begin}%;--x:${begin}%" class="${r.amount<0?'negative':''}"></i>
     <em style="--x:${x(r.end)}%"></em></span>
    <strong>${signed(r.amount)}</strong></button>`
  }).join('')
  return `<div class="ofWater">${blocks}</div>`+
   values([['已结贡献',money(report.target),'lime'],['现金与货值变动',money(report.cashTotal)],['未结差额',money(report.delta),report.delta?'warm':'']])+
   (report.open.length?`<div class="ofMismatch">${title('差额来自哪里')+deltaItems(c,report)}</div>`:hint('现金与货值变动已核平。'))
 }
 let view=null
 U.onSwitch.push(()=>{view=null})
 function review(){
  const c=selected()||admitted()[0]
  if(!c?.production)return company()
  const r=reportFor(c,asInt(U.path[2])||0),mode=U.path[3]==='1'?1:0
  view={c,r,mode,i:0,manual:false}
  const at=r.period
  const bar=actions(select('口径','ofBasis',[[0,'累计'],...r.range.map(p=>[p.no,'第 '+p.no+' 期'])],at,'data-route="review:'+c.id+'"'),
    tabs([[0,'销售与成本'],[1,'现金与库存']],mode,'go:review:'+c.id+':'+at))
  return head(c,'review',go('books:'+c.id,'返回账簿','flat'),admitted())+
    bar+split(panel('贡献拆解',chart(c,r,mode),btn('contributionCsv','明细 ↓','flat')),
     panel('穿透看凭证','<div class="ofWaterSource"></div>',btn('waterCycle','自动逐项','flat')),'wide')
 }
 function expose(i){
  if(!view||!one('.ofWaterSource'))return
  const {c,r,mode}=view
  view.i=i
  all('.ofWater button').forEach((b,index)=>b.setAttribute('aria-pressed',String(index===i)))
  one('.ofWaterSource').innerHTML=rowExplanation(c,r.sets[mode][i])
  one('[data-of=waterCycle]').textContent=view.manual?'继续逐项':'暂停逐项'
  view.clock?.sync()
 }
 page('review',review,()=>{
  if(!one('.ofWater'))return
  view.manual=small()||reduced.matches
  expose(0)
  const timer=view.clock=U.playbackClock(one('.ofWater'),()=>!view.manual,()=>{
   if(one('.ofWaterSource')?.contains(document.activeElement))return
   expose((view.i+1)%view.r.sets[view.mode].length)
  },{interval:4400})
  return ()=>{timer.dispose();view=null}
 })
 command('water',([i])=>{
  view.manual=true;expose(+i)
  if(small())one('.ofWaterSource').closest('.ofBlock').scrollIntoView({block:'start'})
 })
 command('waterCycle',()=>{view.manual=!view.manual;expose(view.i)})
 command('contributionCsv',()=>{
  const {c,r}=view
  csv(code(c)+'-贡献拆解',[['款批','账期','视角','科目','原凭证','计入凭证','金额元','说明'],...r.sets.flatMap((rows,k)=>rows.flatMap(v=>v.items.map(x=>[code(c),r.period||'累计',k?'现金与库存':'销售与成本',v.name,c.trace[x.seq-1],c.trace[x.settled-1],x.amount/100,x.context])))])
 })
 Object.assign(U,{holds,signed,reportFor})
})()
