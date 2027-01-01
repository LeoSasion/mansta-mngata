(()=>{
 const U=OfficeUI,O=OfficeBook,D=OfficeData,P=OfficeProduct,B=SeasonBook
 const {sizes,e,btn,go,tag,ico,hint,actions,split,title,panel,grid,number,select,area,tick,vec,table,form,row,empty,draw,code,product,set,csv,formBox,matrix,page,command,submit,pane,post,selected}=U
 const {noStyle,head}=U

 const Q=OfficeQuality
 const depot=B.depots
 const known=(id)=>U.state.cards[id-1]
 function summary(c){
  const s=U.state,doc=Q.current(c),t=c.production,flag=Q.active(c)
  const amount=B.sum(t.stock.flat()),quarantine=B.sum(t.hold.flat()),shipped=Q.targets(c).length
  const unit=Q.sources(s,c),first=c.measurements.find(v=>v.first&&!v.errors.length)
  const lock=B.sum(t.locks.flat())
  const kit=[
   ['layers','采购收料',c.purchase.vendor.name,unit.length+' 张合格入料单','rollFile:'+c.id],
   ['factory','生产工单',P.lines[c.plan.line][1],first?'首件通过 · D'+first.day:'待首件','go:plan:'+c.id],
   ['shirt','成衣批次',P.key(c),'入库 '+t.received+' 件','go:design:'+c.id],
   ['pack','两仓实物',amount+quarantine+' 件','锁库 '+lock+' · 隔离 '+quarantine,'go:stock:'+c.id],
   ['truck','订单去向',shipped+' 笔已发','待发 '+t.orders.filter(o=>o.status!=='void'&&o.boxes.some(b=>b.state==='held')).length+' 笔','go:orders:'+c.id]
  ]
  const chain=`<div class="ofTraceMap ${flag?'warned':''}">${kit.map(([g,k,v,q,act],i)=>`<button data-of="${act}" style="--i:${i}" class="ofLineage">
    <b>${k}</b><span>${i===2?draw(c):ico(g)}</span><strong>${v}</strong><small>${q}</small></button>`).join('')}</div>`
  const act=flag?tag('已暂停销售与出库','hot'):O.blocked(c)?go('books:'+c.id,'核对账期 ↗','flat'):btn('quarantine:'+c.id,'报告异常，暂停本批','warn')
  const user=doc?hint(doc.ref+'　/　'+Q.issues[doc.issue]+'　'+e(doc.note)+(doc.closed?'　·　已放行':''),flag):''
  return panel('',chain+user+actions(act,btn('recallCsv:'+c.id,ico('save')+'追溯表'),btn('rollFile:'+c.id,'到料与批次 ↗','flat')))
 }
 function binLine(c,at){
  const valid=Q.checked(c,at)
  const qty=B.sum(c.production.stock[at])+B.sum(c.production.hold[at])
  return row(valid?'proof:'+Q.current(c).bins[at].seq:'verifyBin:'+c.id+':'+at,depot[at],qty+' 件 · 含隔离 '+B.sum(c.production.hold[at])+' 件',
   valid?tag('已复点','lime'):tag(Q.current(c).bins[at]?'库存有变化，重新核对':'去复点','hot'))
 }
 function controls(c){
  const h=Q.current(c),last=Q.lastTest(c),step=Q.checks(c),needs=Q.uninformed(c)
  const err=last?.rejected?hint('退回复检　'+e(h.approvals.at(-1).note),true):''
  const summary=panel('放行前核对',step.length?
   hint(step.map(r=>r[2]).join('　·　'))+hint('暂停期间原有包裹仍可签收、退货和核对账单。实存变化时，相应仓库需再次复点。'):
   form('clearLot:'+c.id,select('主管决定','pass',['恢复销售与发运','退回重检'],0)+
    area('决定依据','note','已核实来源、两仓实物及发货去向，复检合格。',3,130),'主管确认'),
   step.length?tag('余 '+step.length+' 项','hot'):tag('待主管放行','lime'))
  const src=h.source?U.state.events[h.source-1].d.roll:'成衣现场'
  const chain=panel('来源调查',row('proof:'+h.seq,h.ref+' · '+src,e(h.note),'原单')+
   (h.investigation?row('proof:'+h.investigation.seq,'采购已确认',e(h.investigation.note),tag('已核对','lime')):
   btn('investigate:'+c.id,'核对供货批号 →','main')))
  const checks=panel('质检记录',err+h.tests.map((r,i)=>row('proof:'+r.seq,'第 '+(i+1)+' 次　'+r.bad+' / '+r.checked+' 件异常',e(r.note),tag(r.rejected?'退回':r.bad?'异常':'合格',r.bad||r.rejected?'hot':'lime'))+
   (r.correction?row('proof:'+r.correction.seq,'纠正记录',e(r.correction.note)):'')).join('')+
   (Q.passed(c)?'':last?.bad&&!Q.fixed(c)?btn('correct:'+c.id,'提交纠正措施','main'):btn('labTest:'+c.id,last?'复检':'登记抽检','main')),tag('质检与采购'))
  const bins=panel('仓库实物复点',depot.map((_,i)=>binLine(c,i)).join(''))
  const orders=Q.targets(c)
  const back=panel('已发订单回访',orders.map(o=>{
   const seen=Q.notice(c,o)
   return row(seen?'chat:'+U.pairId(c,o):'inform:'+U.pairId(c,o),U.orderLabel(c,o),B.mix(o.items),seen?tag('看会话','lime'):tag('联系顾客'))
  }).join('')||hint('未产生已发货的订单。'),needs.length>1?btn('informBatch:'+c.id,'批量回访 ↗','flat'):tag('待联系 '+needs.length))
  return split(chain+bins+back,summary+checks,'equal')
 }
 function overview(c){
  const h=c.holds.filter(a=>a.closed).slice().reverse()
  const t=c.production
  return split(panel('库内与在途',matrix([['华东实存',t.stock[0]],['华南实存',t.stock[1]],['隔离',B.combine(...t.hold)],
   ['调拨在途',t.moves.reduce((a,m)=>B.combine(a,m.left),B.zero())]])+actions(go('stock:'+c.id,'查看库位 ↗','flat'),go('ship:'+c.id,'包裹追踪 ↗','flat')))+
   (h.length?panel('历次质量单',h.map(doc=>row('traceFile:'+c.id+':'+doc.seq,doc.ref+' · '+Q.issues[doc.issue],e(doc.approvals.at(-1).note),tag('已放行','lime'))).join('')):''),
   panel('原始订单',t.orders.filter(o=>o.status!=='void').map(o=>U.orderRow(c,o)).join('')||empty('暂无已接订单。',go('orders:'+c.id,'录单 →'))))
 }
 function trace(){
  const docs=U.state.cards.filter(c=>c.production)
  if(!docs.length)return noStyle('成衣入库后，可按到料单和订单追查本批去向。')
  const c=selected()?.production?selected():docs.find(Q.active)||docs[0]
  return head(c,'trace',go('rolls:'+c.id,'布卷去向')+go('cause:'+c.id,'售后追因')+go('stock','分仓库存 ↗','flat'),docs)+summary(c)+(Q.active(c)?controls(c):overview(c))
 }
 page('trace',trace)
 command('rollFile',([id])=>{
  const c=known(id)
  const records=U.state.events.filter(v=>v.id===+id&&v.op==='arrival')
  pane('到料凭证',product(c)+records.map(r=>panel(e(r.d.roll),
   table(['面辅料','实到','退供','合格'],c.purchase.rows.map((a,i)=>[a.name,...[r.d.arrived[i],r.d.bad[i],r.d.arrived[i]-r.d.bad[i]].map(v=>P.qtyLabel(v,i))])),
   btn('proof:'+r.seq,'原单 #'+r.seq,'flat'))).join('')+
   hint('按整批追查。没有逐件绑定的面料卷号时，所有同批订单都纳入复核。'),code(c))
 })
 command('quarantine',([id,source])=>{
  const c=known(id)
  const origins=Q.sources(U.state,c)
  const selected=origins.find(v=>v.seq===+source)?.seq||0
  pane('报告质量异常',product(c)+form('quarantine:'+id,select('发现位置或到料单','source',[[0,'成衣现场'],...origins.map(v=>[v.seq,v.d.roll+' · D'+v.day])],selected)+
   select('问题类型','issue',Q.issues,0)+area('具体发现','note','',3,130)+hint('整批暂停接单、调拨和发货。已发订单逐笔回访，其他批次照常运转。',true),'确认暂停本批'),code(c))
 })
 submit('quarantine',(f,[id])=>post('quarantine',{source:f.n('source'),issue:f.n('issue'),note:f.v('note')},+id,'trace:'+id))
 command('verifyBin',([id,at])=>{
  const c=known(id),t=c.production
  pane('复点 · '+depot[at],product(c)+matrix([['正常区',t.stock[at]],['其中锁库',t.locks[at]],['隔离区',t.hold[at]]])+
   form('verifyBin:'+id+':'+at,title('正常区实点')+vec('q',B.zero())+title('隔离区实点')+vec('a',B.zero())+
    actions(btn('matchBin:'+id+':'+at,'模拟按码扫描','flat'))+hint('锁库数已包含在正常区里。这里复核实物，不调整库存。'),'提交复点'),code(c))
 })
 command('matchBin',([id,at])=>{
  const t=known(id).production
  set(formBox(),Object.fromEntries(sizes.flatMap((v,i)=>[['q'+i,t.stock[at][i]],['a'+i,t.hold[at][i]]])))
 })
 submit('verifyBin',(f,[id,at])=>post('verifyBin',{at:+at,stock:f.vec('q'),aside:f.vec('a')},+id))
 const forms={
  investigate:['核对供货批号','已核对收料记录、合格数量及供应商批号。'],
  labTest:['登记抽检','已逐件核对关键尺寸和异常部位。'],
  correct:['纠正措施','已按原样返工，加固车缝并隔离原发现件。'],
  inform:['模拟回访','这批商品正在进行质量复核。如发现异常，请从原单联系客服办理售后。']
 }
 for(const [name,[labelText,sample]] of Object.entries(forms)){
  command(name,([id,n])=>{
   const c=known(id)
   const fields=name==='labTest'?grid(number('检查件数','checked',Math.min(P.qty(c),10))+number('异常件数','bad',0)):''
   pane(labelText,product(c)+form(name+':'+id+':'+(n||0),fields+area('处理说明','note',sample,3,130)+
    (name==='inform'?hint('仅写入此订单的本机会话。'):''),'提交记录'),Q.current(c).ref+(n?'　/　'+O.refOf(c,+n):''))
  })
  submit(name,(f,[id,n])=>{
   const d={note:f.v('note')}
   if(name==='labTest')Object.assign(d,{checked:f.n('checked'),bad:f.n('bad')})
   if(name==='inform')d.id=+n
   post(name,d,+id)
  })
 }
 command('informBatch',([id])=>{
  const c=known(id)
  pane('批量回访',form('informBatch:'+id,Q.uninformed(c).map(o=>tick(U.orderLabel(c,o)+'　'+B.mix(o.items),'q'+o.id,true)).join('')+
   area('回访说明','note',forms.inform[1],3,130)+hint('按已勾选的原始订单写入模拟会话。不会发送到外部。'),'确认模拟回访'),Q.current(c).ref)
 })
 submit('informBatch',(f,[id])=>{
  const c=known(id),work=structuredClone(U.state)
  const list=Q.uninformed(c).filter(o=>f.check('q'+o.id))
  P.must(list.length,'至少选择一笔。')
  for(const o of list)O.record(work,O.command(work,c.id,'inform',{id:o.id,note:f.v('note')}))
  U.accept(work,5,'trace:'+id,'已记入 '+list.length+' 笔模拟回访。')
 })
 submit('clearLot',(f,[id])=>post('clearLot',{pass:f.n('pass')===0,note:f.v('note')},+id))
 command('traceFile',([id,seq])=>{
  const c=known(id),h=c.holds.find(v=>v.seq===+seq)
  const credits=[h,h.investigation,...h.bins,...h.messages,...h.tests.flatMap(v=>[v,v.correction]),...h.approvals].filter(Boolean)
  pane(h.ref,product(c)+credits.sort((a,b)=>a.seq-b.seq).map(r=>{
   const v=U.state.rows[r.seq-1]
   return row('proof:'+r.seq,'#'+r.seq+'　'+e(v.label),e(v.detail),O.roles[v.by])
  }).join(''),Q.issues[h.issue])
 })
 command('recallCsv',([id])=>{
  const c=known(id),t=c.production,h=Q.current(c)
  csv('追溯-'+code(c),[['款批','来源','单号','环节','数量或记录','状态'],
   ...U.state.events.filter(v=>v.id===+id&&v.op==='arrival').map(v=>[code(c),c.purchase.vendor.name,v.d.roll,'收料',c.purchase.rows.map((r,i)=>r.name+' '+P.qtyLabel(v.d.arrived[i]-v.d.bad[i],i)).join('　'),'合格数']),
   ...depot.map((v,i)=>[code(c),v,'','在库实存',B.mix(t.stock[i]),Q.active(c)?'暂停':'正常']),
   ...t.orders.filter(o=>o.status!=='void').map(o=>[code(c),B.stores[o.store][0],O.refOf(c,o.id),o.ref,B.mix(o.items),D.orderStatus(c,o)]),
   ...c.holds.map(r=>[code(c),'质量单',r.ref,Q.issues[r.issue],r.note,r.closed?'已放行':'暂停']),
   ...(h?h.messages.map(v=>[code(c),'客服',O.refOf(c,v.id),'回访',v.note,'已记录']):[])])
 })
})()
