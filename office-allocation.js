(()=>{
 const U=OfficeUI,D=OfficeData,P=OfficeProduct,B=SeasonBook
 const {one,sizes,e,fmt,btn,go,tag,hint,actions,pair,panel,grid,heading,label,number,select,tick,form,row,empty,code,product,tabs,read,set,csv,formBox,page,command,submit,watch,ask}=U

 const Z=OfficeBalance,{sum,mix,depots}=B
 const current=()=>Z.ledger(U.state).find(c=>c.id===+U.path[1])?.id||0
 const link=k=>'balance:'+current()+':'+k
 const count=n=>fmt(n)+' 件'
 const isOrder=(p)=>p.m.status==='moving'
 const unpaid=(p)=>p.m.status==='short'
 const left=(p)=>sum(p.m.left)>0
 const incoming=()=>Z.lines(U.state,current()).filter(left)
 function header(){
  const id=current(),cards=Z.ledger(U.state),s=U.state
  return heading('双仓调拨','按款批和尺码核对　/　D'+P.pad(s.day),actions(
   select('款批','ofCard',[[0,'全部入库款批'],...cards.map(c=>[c.id,c.d.name+' · '+code(c)])],id,'data-route="balance"'),
   go(id?'stock:'+id:'stock','分仓库存 ↗','flat')))
 }
 function track(a,b,k){
  const total=sum(a),width=total?100*a[0]/total:50
  return `<div class="ofAllocShare" aria-label="${k}"><small>${k}</small>
   <div><b>${a[0]}</b><span><i style="width:${width}%"></i></span><b>${a[1]}</b></div>
   <div><b>${b[0]}</b><span><i style="width:${total?100*b[0]/total:50}%"></i></span><b>${b[1]}</b></div>
  </div>`
 }
 function outcome(v){
  const a=[0,1].map(k=>sum(v.rows.map(x=>x.stock[k])))
  const delta=v.counts[1]-v.counts[0],b=[a[0]+delta,a[1]-delta]
  const side=k=>`<div><small>${depots[k]}</small><b>${fmt(a[k])}<i> → </i>${fmt(b[k])}</b><small>调出 ${count(v.counts[k])}　 /　调入 ${count(v.counts[1-k])}</small></div>`
  return `<div class="ofBalanceRail">
   ${side(0)}<span class="ofAllocRoad" data-east="${!!v.counts[0]}" data-west="${!!v.counts[1]}"><i></i><b>${v.groups.length} 张　${count(v.total)}</b><i></i></span>${side(1)}
   ${track(a,b,'可售件数　/　调拨前与全部实收后')}</div>`
 }
 function planEntry(m){
  const arrow=m.at===0?'华东 → 华南':'华南 → 华东'
  const status=m.reason?tag(m.reason,m.reason==='质量暂停'?'hot':'sky'):m.qty?tag(arrow,'lime'):tag('无需调拨')
  const act=m.qty?number('本次','move'+m.key,m.qty,'maxlength="3" aria-label="'+code(m.c)+' '+sizes[m.i]+' 码调拨件数"'):''
  const desc=m.reason&&sum(m.moving)?'在途 '+sum(m.moving)+' 件':'华南目标 '+Math.round(m.ratio*100)+'%'
  return `<div class="ofAllocLine"><b>${sizes[m.i]}</b><span>华东 ${m.stock[0]}　华南 ${m.stock[1]}<small>首选仓需求　${m.units.join(' / ')}</small></span>
   <span>${status}<small>${desc}</small></span>${act||'<small>—</small>'}</div>`
 }
 function make(f){
  return Z.forecast(U.state,current(),{rule:f.n('rule'),base:f.n('base'),pct:f.n('pct'),days:f.n('days')})
 }
 const filter=()=>one('form[data-submit-of="balance"]')
 const changed=(f,v)=>Z.select(v,Object.fromEntries(v.rows.filter(m=>m.qty).map(m=>[m.key,f.n('move'+m.key)])))
 const calc=()=>{const f=read(filter());return changed(f,make(f))}
 const key=v=>JSON.stringify([v.id,v.cfg])
 function choices(v){
  return v.cards.map(c=>panel('',product(c)+`<div class="ofAllocList">${v.rows.filter(r=>r.c===c).map(planEntry).join('')}</div>`,null)).join('')
 }
 function customize(){
  const o=Z.options
  return form('balance',panel('分配规则',grid(select('计算方式','rule',Z.name,o.rule)+
   select('订单范围','days',[[1,'今天'],[3,'近 3 天'],[7,'近 7 天'],[14,'近 14 天'],[30,'近 30 天']],o.days)+
   number('每码至少保留','base',o.base,'maxlength="3"')+
   label('华南基准 <output class="ofAllocPct"></output>','<input type="range" name="pct" min="0" max="100" value="'+o.pct+'">'),4)+
   hint('按未撤单的下单件数统计首选仓，加入 4 件基准权重。固定比例直接使用滑杆。改变规则会更新下方建议。'))+
   '<div class="ofAllocReview"></div><div class="ofAllocEdits"></div>'+
   actions(btn('allocMax','恢复建议'),btn('allocNone','全部设为 0'),btn('allocCSV','下载建议表 ↓'))+
   hint('每码可减少至 0 件。在途或短收的尺码先查原单。出库后扣减可售，目的仓实收才增加。')+
   '<div class="ofAllocSummary"></div>','核对调拨单 →','balance')
 }
 function show(f,h){
  const plan=make(f),part=one('.ofAllocEdits',h)
  one('.ofAllocPct',h).textContent=plan.cfg.pct+'%'
  if(part.dataset.plan!==key(plan)){
   part.dataset.plan=key(plan);part.innerHTML=choices(plan)
  }
  const v=changed(f,plan)
  one('.ofAllocReview',h).innerHTML=outcome(v)
  one('.ofAllocSummary',h).innerHTML=hint(v.total?'本次 '+v.groups.length+' 张调拨单，共 '+v.total+' 件。':'当前没有可调货量，检查保留件数、在途和仓内库存。')
  one('[type=submit]',h).disabled=!v.total
 }
 watch('balance',(f,h)=>{
  try{show(f,h)}catch(ex){
   one('.ofAllocReview',h).innerHTML=hint(e(ex.message),true)
   one('.ofAllocSummary',h).innerHTML=hint(e(ex.message),true)
   one('[type=submit]',h).disabled=true
  }
 })
 function reset(restore){
  const h=filter(),p=make(read(h))
  set(h,Object.fromEntries(p.rows.map(m=>['move'+m.key,restore?m.qty:0])))
 }
 command('allocMax',()=>reset(true))
 command('allocNone',()=>reset(false))
 command('allocCSV',()=>{
  const v=calc()
  csv('双仓配货-D'+U.state.day,[['款批','尺码','东仓可售','南仓可售','首选华东','首选华南','目标华南占比','调出仓','建议调拨','本次调拨','原因'],
   ...v.rows.map(m=>[code(m.c),sizes[m.i],...m.stock,...m.units,(100*m.ratio).toFixed(1)+'%',m.qty?depots[m.at]:'',m.qty,m.n,m.reason])])
 })
 submit('balance',()=>{
  const v=calc(),s=U.state
  const list=v.groups.map(g=>pair(code(s.cards[g.id-1])+' · '+depots[g.at]+'调出',e(mix(g.qty)))).join('')
  ask('调出 '+count(v.total)+'？',list+hint('目的仓验收前列入在途。已锁、隔离与暂停批次不会调出。'),'确认调出',()=>{
   const next=Z.execute(U.state,v)
   U.accept(next,3,link('receive'),'已生成 '+v.groups.length+' 张调拨单。')
  })
 })
 const identify=p=>p.c.id+'-'+p.n
 const name=p=>code(p.c)+' · '+p.m.ref
 const moveLine=p=>row('move:'+p.c.id+':'+p.n,name(p),depots[p.m.from]+' → '+depots[p.m.to]+'　·　'+mix(left(p)?p.m.left:p.m.lots),tag(D.moveStatus(p.m),unpaid(p)?'hot':'sky'))
 function receive(){
  const all=Z.lines(U.state,current()).reverse(),open=all.filter(isOrder),short=all.filter(unpaid)
  const rows=open.map(p=>`<div class="ofAllocOrder">${tick('收齐','arr'+identify(p),false)}${moveLine(p)}</div>`).join('')
  return (short.length?panel('先核对差异',short.map(moveLine).join('')+hint('短收单独处理。核实去向后再选择查回或报损。',true)):'')+
   panel('在途待收',rows?form('receiveMany',hint('只勾选已经全部收到的调拨单。数量有差异，点原单登记实际数量。')+rows+
    actions(btn('allocAll','全部收齐'),btn('allocClear','取消全选'))+'<div class="ofReceiveQty"></div>','核对并入库 →','receiveMany'):
    empty('没有待签收的调拨单。',go(link('plan'),'继续配货','flat')))+
    (all.length?panel('已办记录',all.filter(p=>!left(p)).map(moveLine).join('')||hint('尚无已办调拨。')):'')
 }
 const selectedOrders=f=>incoming().filter(p=>isOrder(p)&&f.check('arr'+identify(p)))
 watch('receiveMany',(f,h)=>{
  const a=selectedOrders(f)
  one('.ofReceiveQty',h).innerHTML=pair(a.length+' 张调拨单',count(sum(a.map(p=>sum(p.m.left)))))
  one('[type=submit]',h).disabled=!a.length
 })
 const chooseAll=checked=>set(formBox(),Object.fromEntries(incoming().filter(isOrder).map(p=>['arr'+identify(p),checked])))
 command('allocAll',()=>chooseAll(true))
 command('allocClear',()=>chooseAll(false))
 submit('receiveMany',f=>{
  const a=selectedOrders(f),s=U.state,id=current()
  ask('这 '+a.length+' 张都已按码收齐？',a.map(p=>pair(name(p)+' → '+depots[p.m.to],mix(p.m.left))).join('')+
   hint('按原调拨单入库。短收或未勾选的单据仍需处理。'),'确认收齐',()=>{
   P.must(s===U.state,'请重新核对调拨单。')
   const next=Z.arrivals(s,id,a.map(identify))
   U.accept(next,3,link('receive'),'已确认 '+a.length+' 笔调入。')
  })
 })
 page('balance',()=>{
  const h=header(),id=current(),receiving=U.path[2]==='receive',a=incoming()
  if(!Z.ledger(U.state,id).length)return h+empty('成衣入库后可以调拨。',go('stock','查看待入库 →','main'))
  return h+tabs([['plan','按码配货'],['receive','收货与差异　'+a.length]],receiving?'receive':'plan','go:balance:'+id)+
    (receiving?receive():customize())
 })
})()
