// Read the three time points without replaying a mutable branch in the UI.
;(()=>{
 const U=OfficeUI,B=SeasonBook,O=OfficeBook,C=OfficeCouncil,D=OfficeDecision,M=OfficeMemory
 const {e,btn,go,heading,title,tag,actions,grid,number,form,select,area,panel,split,hint,row,values,product,code,money,sizes,pane,post,submit,command}=U
 const delta=v=>(v>0?'+':'')+money(v)
 const qs=n=>n+' 件'
 const meeting=(seq)=>C.find(U.state,+seq)
 const proof=(n,name)=>btn('proof:'+n,(name||'凭证')+' #'+n,'flat')
 const planName=m=>sizes[m.input.sku]+' 码 · '+B.stores[m.input.store][0]+' · '+D.labels[m.choice]
 function chain(m,x){
  const a=m.input,stages=[['需求',a.goal],['签发',m.plan.covered],['实际接单',x.locked],['按期发出',x.onTime],['已签收',x.signed],['结算净售',x.billed]]
  return '<div class="oeChain">'+stages.map(([name,n],i)=>'<button type="button" data-of="oeInfo:'+m.seq+':'+i+'">'+
   '<small>'+name+'</small><b>'+n+'</b><i style="--pct:'+n*100/a.goal+'%"></i></button>').join('')+'</div>'
 }
 command('oeInfo',([id,k])=>{
  const m=meeting(id),s=U.state,a=m.input,p=m.plan,x=M.facts(s,m)
  const note=[
   ['原始需求',qs(a.goal)+' · '+planName(m)+'，活动截止 D'+a.due+'。',m.seq],
   ['签发数量',qs(p.covered)+' · 调仓 '+qs(p.parts[3])+'，采购 '+qs(p.extra)+'。',m.sign],
   ['有效接单',qs(x.locked)+'，撤销单已剔除。当前上限 '+qs(C.ceiling(m))+'，未用 '+qs(C.ceiling(m)-x.locked)+'。'],
   ['按期发货',qs(x.onTime)+' 在 D'+a.due+' 前或当天出库，迟发 '+qs(x.late)+'，尚未发出 '+qs(x.waiting)+'。'],
   ['顾客签收',qs(x.signed)+'，按整笔订单所有包裹完成签收统计，含后续退回。'],
   ['已结净售',qs(x.billed)+'，按已核结算记录，含跨期补扣。仍有 '+x.unsettled+' 笔待结算。']
  ][k]
  pane(note[0],hint(note[1])+(note[2]?proof(note[2]):orders(m))+actions(go(C.route(m),'查看产销原单')),C.ref(m))
 })
 function orders(m){
  const x=C.results(U.state,m)
  return x.all.map(({c,o})=>row('go:'+(o.status==='void'?'order:':'cause:')+c.id+':'+o.id,O.refOf(c,o.id),
   code(c)+' · '+qs(o.n)+' · '+OfficeData.orderStatus(c,o),o.status==='void'?'撤销':o.status==='done'?money(B.balance(c.production,o).gain):'待结算')).join('')||hint('本场还没有登记活动订单。')
 }
 function lesson(c,x){
  const state=M.status(U.state,c,x),valid=state==='可复用',stamp=x.review
  const controls=!stamp?btn('oeJudge:'+c.id+':'+x.seq,'复核','main'):
   (valid?go(M.use(c,x),'用于新推演','main'):'')+(stamp.pass&&!x.stop?btn('oeStop:'+c.id+':'+x.seq,'停用','flat'):'')
  return '<div class="oeRecord">'+title(M.label(x)+' · '+state,tag('至 D'+x.expiry,valid?'lime':'sky'))+
   hint(e(x.note))+
   values([['退货率',x.returns+'%'],['调出仓留存',qs(x.keep)],['物料延误',x.late+' 天']])+
   (stamp?hint('主管意见　'+e(stamp.note)):'')+
   (state==='需复核'?hint('后续订单或退换条件变化，原经验暂停复用。请核对后重新提交。',true):'')+
   actions(controls,proof(x.seq),stamp?proof(stamp.seq,'复核'):'',x.stop?proof(x.stop,'停用'):'')+'</div>'
 }
 function review(c,m){
  const s=U.state,v=M.facts(s,m),a=m.input,p=m.plan,t=m.closed
  const chosen=M.list(c).filter(x=>x.meeting===m.seq)
  const can=t&&v.signed&&!v.cases&&!v.unsettled
  const advice=!t?'接单结束后可提取经验。':!v.signed?'本场无签收样本，保留复盘记录。':
   v.cases||v.unsettled?'尚有售后或订单未结，核清后再提取经验。':''
  const w=p.money,planned=w.net-w.fees-w.ads-w.ship-w.keptCost
  const info=t?'D'+t.day+' 截止时已结 '+qs(t.billed)+'，到账 '+money(t.received)+'。':'尚在执行，以下数字随订单变化。'
  const receipt=panel('复盘与追踪',values([['公司预计贡献',money(p.contribution)],['预计销售贡献',money(planned)],['已结销售贡献',money(v.gain),'lime'],['未结算订单',v.unsettled+' 笔']])+
   hint('活动销售贡献按净销扣渠道、投放、履约和留件成本，单列于含调仓费、报损和机会损失的公司预测。')+
   (t?'<div class="oeNote"><b>D'+t.day+' · 结束接单</b>'+hint(e(t.note))+hint(info)+proof(t.seq,'复盘')+'</div>':hint(info))+
   values([['累计到账',money(v.received)],['待核净额',money(v.outstanding)],['退款确认',qs(v.returned),'warm'],['在办售后',v.cases+' 笔']])+
   (t?hint('自复盘后，已结贡献 '+delta(v.gain-t.gain)+'，到账 '+delta(v.received-t.received)+'。'):'')+orders(m),go(C.route(m),'原单 ↗','flat'))
  const offer=can&&!chosen.some(x=>!x.review||M.usable(s,c,x))?btn('oeSave:'+m.seq,'提取经验','main'):''
  const guidance=panel('下一场的依据',product(c)+hint(planName(m)+' · '+B.depots[a.to])+
   values([['原预计退货',qs(w.returns)],['已确认退货',qs(v.returned)],['原计划留存',qs(a.keep)]])+
   (advice?hint(advice):hint('仅 '+qs(v.signed)+' 签收样本，按实际经营判断是否采用。不会自动改价、追单或锁库。'))+
   (offer?actions(offer):'')+chosen.slice().reverse().map(x=>lesson(c,x)).join(''),proof(m.sign,'签发'))
  const supports=m.child?row('go:supply:'+m.child,'追单 · '+code(s.cards[m.child-1]),OfficeData.status(s.cards[m.child-1]),qs(p.extra)):''
  const moves=m.dispatch.map(x=>row('go:stock:'+x.id,'调拨 · '+code(s.cards[x.id-1]),'原凭证 #'+x.seq,'查库存')).join('')
  const more=panel('相关凭证',supports+moves+row('go:cause:'+c.id,'退换、评价和订单贡献',code(c))+row('go:horizon','13 周现金预测','收款延后时的余量'))
  return chain(m,v)+split(receipt,guidance+more,'equal')
 }
 U.page('memory',()=>{
  const s=U.state,all=s.meetings.filter(x=>x.sign).reverse(),pick=meeting(U.path[2])
  const m=all.find(x=>x===pick)||all.find(x=>x.closed)||all[0]
  U.showBatch(m&&s.cards[m.card-1])
  const start=U.fresh()?btn('newScene:portfolio','打开产销复盘情境','main'):'<a href="#office/start/portfolio" target="_blank" rel="noopener" class="ofBtn main">新页体验产销复盘 ↗</a>'
  const header=heading('经营记忆','',actions(go('meeting','产销推演'),go('cause','售后追因'),go('books','结账复盘','flat')))
  if(!m)return header+panel('从已签发的产销决定开始',hint('签发后，可对比接单上限、按期发出、实际净售与回款。示例包括一场有退货的试卖与一场正在追单的活动。')+actions(start,go('meeting','从当前账套开始')))+
   title('本账套可回查的款批')+s.cards.filter(c=>c.production).map(c=>row('go:cause:'+c.id,product(c),'查看订单与评价',money(B.totals(c.production).margin))).join('')
  const nav=U.tabs(all.slice(0,5).map(v=>[v.card+':'+v.seq,C.ref(v)+' · '+sizes[v.input.sku]+' '+C.stage(v)]),m.card+':'+m.seq,'go:memory')
  return header+'<div class="ocIntro">'+nav+(all.length>5?btn('oeAll','全部 '+all.length+' 场'):'')+tag('D'+m.day+' 提交　/　D'+m.input.due+' 截止')+'</div>'+review(s.cards[m.card-1],m)
 })
 command('oeAll',()=>pane('已签发活动',U.state.meetings.filter(x=>x.sign).reverse().map(m=>row('go:'+M.route(m),C.ref(m)+' · '+code(U.state.cards[m.card-1]),planName(m),C.stage(m))).join('')))
 command('oeSave',([seq])=>{
  const s=U.state,m=meeting(seq),a=m.input,x=M.facts(s,m)
  pane('提取经验',hint(planName(m)+' · 已签收 '+x.signed+' 件，已退 '+x.returned+' 件。默认保留原假设，请结合样本量决定是否调整。')+
   form('oeSave:'+seq,grid(number('下次预计退货率 · %','returns',a.returns)+number('调出仓留存 · 件','keep',a.keep))+
    grid(number('物料延误 · 天','late',a.late)+number('有效期 · 天','days',30))+
    area('适用条件与依据','note','',3,120)+hint('仅此款批、仓、渠道和原购码。下一场仍重新核量、核期、核价。'),'送主管复核'),C.ref(m))
 })
 submit('oeSave',(f,[seq])=>post('saveLesson',{meeting:+seq,returns:f.n('returns'),keep:f.n('keep'),late:f.n('late'),days:f.n('days'),note:f.v('note')},meeting(seq).card))
 command('oeJudge',([id,n])=>{
  const x=M.find(U.state.cards[id-1],+n)
  pane('复核经验',hint(e(x.note))+values([['签收',qs(x.original.signed)],['退回',qs(x.original.returned)],['退货假设',x.returns+'%']])+
   hint('同一场仅保留一条可用经验。后续发生退换或已结贡献变化将暂停复用。')+
   form('oeJudge:'+id+':'+n,select('主管意见','pass',[[1,'采纳'],[0,'未采纳']],1)+area('说明','note','',2,120),'确认结论'),M.label(x))
 })
 submit('oeJudge',(f,[id,n])=>post('signLesson',{lesson:+n,pass:!!f.n('pass'),note:f.v('note')},+id))
 command('oeStop',([id,n])=>pane('停用经验',hint('关联的待签提案会提示重算。已经签发的历史计划不变。')+form('oeStop:'+id+':'+n,area('停用原因','note','',2,120),'确认停用')))
 submit('oeStop',(f,[id,n])=>post('stopLesson',{lesson:+n,note:f.v('note')},+id))
})()
