// The page transport is a preview. Posting uses the same grouped journal
// as a signed production order, including actor changes and replay checks.
;(()=>{
 const U=OfficeUI,E=OfficeFeed,B=SeasonBook,O=OfficeBook,P=OfficeProduct
 const {e,one,btn,go,actions,tag,hint,panel,heading,row,form,select,values,split,empty,sizes,money}=U
 const key=v=>'P'+v.page+' · 行 '+v.line
 const type=v=>v.kind==='refund'?'部分退款':v.kind==='void'?'撤单':v.replaces?'重开':'订单'
 const fallback=()=>'<a class="ofBtn main" target="_blank" rel="noopener" href="#office/erp">新页接手对单 ↗</a>'
 let sample=E.initial(),auto=true,clock=null
 U.onSwitch.push(()=>{sample=E.initial();auto=true})
 const data=()=>U.state.erp?U.state.events[U.state.erp.seq-1].d:sample
 const report=()=>E.reconcile(U.state,data())
 U.feedAdvice=()=>{
  if(!E.linked(U.state))return hint('此演练与多款交班的部分退款关联，当前账套没有该原单。')+fallback()
  const s=U.state,r=report()
  let action
  if(s.erp)action=row('proof:'+s.erp.seq,'新增 '+s.erp.refs.length+' 单 · 锁货 '+s.erp.qty+' 件','已登记。再次回放不会重新锁货。','原凭证')
  else if(!r.complete)action=hint('缺第 '+r.missing.join('、')+' 页。先补齐缺页，再核对订单。重复页不增加数量。')
  else if(r.issues.length)action=r.issues.map(v=>hint(key(v)+' · '+v.ref+'　'+v.reason)).join('')
  else {
   try{
    const x=E.run(s,data()).erp
    action=hint('试算新增 '+x.refs.length+' 单、锁定 '+x.qty+' 件。确认登记后才占库存。')
   }catch(err){action=hint(e(err.message),true)}
  }
  const a=r.claim
  return values([['接收页数',r.received.size+' / '+r.source.length],['跳过重复',r.repeats+' 次'],['略过旧版',r.old.length+' 行']])+action+
   (a?row('go:'+(a.open?a.link:a.order),a.serial,'部分退款 · '+money(a.amount),a.state):'')
 }
 const refLink=(v,otherwise)=>{
  const ref=O.lookup(U.state,v.ref)
  return ref?'go:order:'+ref.c.id+':'+ref.id:otherwise
 }
 const stamp=v=>'第 '+v.page+' 页 · '+v.line+' 行 · R'+v.rev
 const marks={depot:'核对仓库',sku:'核对尺码'}
 function payload(v){
  const props=[['原始货号',v.code],['尺码与数量',sizes[v.sku]+' × '+v.qty],['原始仓库',B.depots[v.at]||'缺失']]
  if(v.at<0&&data().depot>=0)props.push(['发运联核定',B.depots[data().depot],'lime'])
  if(P.sku(U.state.cards[0],v.sku)!==v.code&&data().sku>=0)props.push(['条码联核定',sizes[data().sku]+' 码','lime'])
  if(v.replaces)props.push(['撤销原号',v.replaces])
  if(v.serial)props.push(['退款申请号',v.serial])
  return panel(type(v)+' · '+v.ref,values(props),tag(stamp(v),'sky'))
 }
 function stream(r){
  const pages=r.source.map((rows,i)=>{
   const n=i+1,miss=!r.received.has(n),multiple=data().pages.filter(k=>k===n).length
   const status=miss?'漏页':multiple>1?'重复 '+(multiple-1)+' 次':rows.length+' 行'
   const label=['改量 · 原订单','缺仓 · 货号冲突','撤单 · 重开','旧版 · 部分退款'][i]
   return '<button type="button" data-of="erpPage:'+n+'" class="efPacket'+(miss?' missed':'')+'"><span>P0'+n+
    '</span><b>'+(miss?'补取缺页':status)+'</b><small>'+(miss?'尚未接收':label)+'</small></button>'
  }).join('')
  const steps=data().pages.map((n,i,arr)=>'<i data-page="'+n+'">P0'+n+(arr.indexOf(n)===i?'':' 重复')+'</i>').join('')
  const control=auto?btn('erpAuto','暂停回放','flat'):btn('erpAuto','回放接收顺序','flat')
  return '<div class="efStream"><div class="efPackets">'+pages+'</div><div class="efRoute"><span>接收顺序</span><div>'+steps+'</div>'+control+'</div></div>'
 }
 function stop(){
  auto=false
  clock?.sync()
  const b=one('[data-of=erpAuto]')
  if(b)b.textContent='回放接收顺序'
 }
 function refresh(){
  stop()
  U.paint(true)
 }
 function mount(){
  const el=one('.efStream')
  if(!el)return
  const nodes=U.all('.efPacket',el),steps=U.all('.efRoute i',el)
  let i=0
  const light=()=>{
   const n=Number(steps[i].dataset.page)-1
   steps.forEach((step,j)=>step.classList.toggle('active',j===i))
   nodes.forEach((node,j)=>node.classList.toggle('active',j===n))
   i=(i+1)%steps.length
  }
  if(auto)light()
  clock=U.playbackClock(el,()=>auto,light,{interval:1550})
  return ()=>{clock.dispose();clock=null}
 }
 function compare(r){
  const rows=r.orders.map(v=>{
   const note=v.replaces?'原号 '+v.replaces+' 已撤销':v.page===2?'按原始联核定':stamp(v)
   const found=O.lookup(U.state,v.ref)
   return row(refLink(v,'erpPage:'+v.page),v.ref+' · '+sizes[v.sku]+' × '+v.qty,
    B.depots[v.at]+' · '+note,found?(found.o.status==='void'?'已撤单':'查原单'):'R'+v.rev)
  }).join('')
  const gone=r.cancelled.map(v=>row('erpPage:'+v.page,v.ref+' · R'+v.rev,'旧单留档，不重复占货',tag('已撤销'))).join('')
  const prior=r.old.map(v=>row('erpPage:'+v.page,v.ref+' · R'+v.rev,key(v)+' · '+sizes[v.sku]+' × '+v.qty,tag('旧版'))).join('')
  return panel(U.state.erp?'登记去向':r.ready?'待登记订单':'已收到的订单',rows||hint('等待补页和原单核对。'),tag(r.orders.length+' 单','sky'))+
   panel('撤销与旧版',gone+prior,tag(r.cancelled.length+r.old.length+' 行'))
 }
 function verify(r){
  const saved=U.state.erp
  if(saved)return panel('已完成对单',values([['新增',saved.refs.length+' 单'],['本次锁货',saved.qty+' 件','lime'],['已存在',saved.kept.length+' 单']])+
   actions(btn('proof:'+saved.seq,'对单凭证 #'+saved.seq),btn('erpVerify','再次核对','flat'),go('orders:1','查渠道订单 →','main'))+
   hint('点订单看后续处理。已登记的批次不会重复锁货。'),tag('已登记','lime'))
  if(!r.complete)return panel('接收不完整',hint('第 '+r.missing.join('、')+' 页未到。重复的第 1 页不抵缺页，收齐后才能确认订单。')+
   actions(btn('erpGet:'+r.missing[0],'补取第 '+r.missing[0]+' 页 →','main')),tag('未登记','hot'))
  if(r.issues.length)return panel('逐行核对',r.issues.map(v=>row(v.fix?'erpFix:'+v.fix:refLink(v,'erpPage:'+v.page),
   v.ref+' · '+key(v),v.reason,tag(marks[v.fix]||'查原单','hot'))).join(''),tag(r.issues.length+' 项','hot'))
  try{
   const {erp:x}=E.run(U.state,data())
   return panel('登记前试算',values([['本次新增',x.refs.length+' 单'],['本次锁货',x.qty+' 件','lime'],['已存在',x.kept.length+' 单']])+
    actions(btn('erpAccept',x.refs.length?'确认登记 '+x.refs.length+' 单 →':'保存对单凭证','main'),btn('erpReset','重做核对','flat'))+
    hint('只登记已核对的订单，部分退款单独查回。'),tag('未登记','sky'))
  }catch(err){
   return panel('暂缓登记',hint(e(err.message),true)+actions(go('orders:1','核对原单'),go('stock:1','查分仓可售')),tag('本批未写入','hot'))
  }
 }
 function partial(x){
  if(!x)return ''
  return panel('部分退款 · '+x.ref,
   row('go:'+(x.open?x.link:x.order),x.serial,'原购 4 件 · 退 M 码 1 件 · '+money(x.amount),tag(x.state,x.open?'hot':x.posted?'lime':''))+
   (x.open?hint('仅接收了申请记录。请从退款原号查回结果，不再申请一次。'):''))
 }
 function view(){
  const head=heading('ERP 分页对单',E.batch+'　/　聚水潭业务演练 · 仅本机合成样本',actions(go('intake:sales','模拟单据交换'),go('relay','平台回传','flat')))
  if(!E.linked(U.state))return head+panel('',empty('本例对应「多款交班」中的云纹外套和一笔未查明的部分退款。',fallback()))
  const r=report()
  return head+stream(r)+split(verify(r)+partial(r.claim)+actions(btn('erpCsv','原始行与核对结果 ↓','flat'),
   !U.state.erp&&!r.ready?btn('erpReset','重置接收顺序','flat'):''),
   compare(r),'equal efMain')
 }
 U.page('erp',view,mount)
 U.command('erpAuto',()=>{
  if(auto){stop();return}
  auto=true
  U.paint(true)
 })
 U.command('erpPage',([n])=>{
  stop()
  const r=report()
  if(!r.received.has(+n))return U.step('erpGet',[n])
  const repeats=data().pages.filter(k=>k===+n).length
  const get=!U.state.erp&&sample.pages.length<24-r.missing.length?btn('erpGet:'+n,'再次接收这一页'):''
  U.pane('第 '+n+' 页 · 原始行',r.source[n-1].map(payload).join('')+actions(get),E.batch+' · 已收到 '+repeats+' 次')
 })
 U.command('erpGet',([n])=>{
  P.must(!U.state.erp&&B.int(+n,1,4)&&sample.pages.length<24,'请重新进入对单页核对。')
  const dup=sample.pages.includes(+n)
  P.must(!dup||sample.pages.length<24-report().missing.length,'请先补齐缺页。')
  sample.pages.push(+n)
  refresh()
  U.toast(dup?'重复页已跳过，订单数量不变。':'第 '+n+' 页已到，请核对异常字段。')
 })
 U.command('erpFix',([kind])=>{
  stop()
  const v=report().issues.find(t=>t.fix===kind)
  P.must(v&&!U.state.erp,'请重新核对。')
  const depot=kind==='depot'
  const base=depot?['原始发运联 · WD-4104','华东总仓 · 根据出库点确定本单仓库。',B.depots,'发货仓库']:
   ['原始条码联 · BC-4105',v.code+' · 按实物条码核对末尾尺码。',sizes,'货号对应尺码']
  U.pane(marks[kind],payload(v)+panel(base[0],hint(base[1])+form('erpMatch:'+kind,select(base[3],'choice',
   [[-1,'请选择'],...base[2].map((k,i)=>[i,k])],-1),'核对并保留原始行')),E.batch+'　/　'+key(v))
 })
 U.submit('erpMatch',(f,[kind])=>{
  P.must(!U.state.erp&&report().issues.some(t=>t.fix===kind),'原始行已变更。')
  const d={...sample,[kind]:f.n('choice')}
  P.must(B.int(d[kind],0,3)&&!E.reconcile(U.state,d).issues.some(v=>v.fix===kind),'与原始联不一致，请重新选择。')
  sample=d;refresh()
 })
 U.command('erpReset',()=>{P.must(!U.state.erp);sample=E.initial();refresh()})
 U.command('erpAccept',()=>{
  stop()
  const next=E.run(U.state,data()),x=next.erp
  U.ask('登记渠道订单？',hint('本次新增 '+x.refs.length+' 单，锁定 '+x.qty+' 件。原始记录、已接订单及退款状态保持不变。'),
   '确认登记',()=>U.accept(next,O.signature('acceptPages')[0],'erp','已登记，按原单继续拣货。'))
 })
 U.command('erpVerify',()=>{
  stop()
  const s=U.state,v=s.erp
  P.must(v,'请先登记。')
  const orders=v.refs.concat(v.kept).map(ref=>O.lookup(s,ref)).filter(Boolean)
  const count=v.refs.length+v.kept.length,intact=orders.length
  const list=orders.map(({c,id,o})=>row('go:order:'+c.id+':'+id,O.refOf(c,id),B.mix(o.items),OfficeData.orderStatus(c,o))).join('')
  U.pane('已按批次跳过',values([['原订单',count+' 单'],['找到原号',intact+' 单'],['新增锁货','0 件','lime']])+
   hint('以下为本机订单的当前进度。后续改撤和退款保留，不按旧报价重新锁货。')+list+actions(btn('proof:'+v.seq,'查对单凭证')),E.batch)
 })
 U.command('erpCsv',()=>{
  stop()
  const r=report()
  const line=v=>{
   const fix=r.issues.find(t=>t.ref===v.ref&&t.rev===v.rev)
   const item=r.orders.find(t=>t.ref===v.ref&&t.rev===v.rev)
   const status=fix?.reason||(!r.complete?'缺页暂缓':v.kind==='refund'?r.claim.state:
    v.kind==='void'?'已撤销':r.old.includes(v)?'旧版':U.state.erp?'已核对':'待登记')
   return [E.batch,v.page,v.line,data().pages.filter(n=>n===v.page).length,type(v),v.ref,v.rev,v.code,sizes[v.sku],
    B.depots[v.at],v.qty,v.replaces||v.serial,status,item?sizes[item.sku]:'',item?B.depots[item.at]:'']
  }
  U.csv('ERP-分页对单',[['批次','页','行','接收次数','类型','单号','版本','原始货号','原尺码','原仓库','件数','关联原号','核对结果','核后尺码','核后仓库'],...r.rows.map(line)])
 })
})()
