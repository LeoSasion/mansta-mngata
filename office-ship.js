(()=>{
 const U=OfficeUI,O=OfficeBook,D=OfficeData,P=OfficeProduct,B=SeasonBook
 const {one,sizes,e,btn,go,tag,hint,actions,split,panel,grid,heading,input,number,area,tick,table,form,row,empty,code,product,tabs,read,csv,formBox,matrix,page,command,submit,watch,pane,ask,post,selected}=U

 const {orderHref,pairId,lookup,refText,boxActions,address}=U
 const {depots,mix,sum,combine}=B
 const bins=()=>D.allOrders(U.state).filter(v=>v.o.status!=='void').flatMap(v=>v.o.boxes.map(b=>({...v,b})))
 const parcelLink=(c,o,b)=>'ship:'+pairId(c,o)+':'+b.at
 const missing=(c,o,b)=>combine(b.lots,O.pickState(c,o,b.at),-1)
 const labelBox=({b,c,o})=>row('go:'+parcelLink(c,o,b),refText(c,o,b),depots[b.at]+'　'+e(c.d.name)+'　'+mix(b.lots),b.state==='held'?tag('已拣 '+O.picked(c,o,b.at)+' / '+sum(b.lots),O.packed(c,o,b.at)?'lime':'sky'):tag({sent:'在途',stalled:'滞留',signed:'签收'}[b.state],b.state==='stalled'?'hot':''))
 function shipments(){
  const c=selected(),all=bins().filter(r=>!c||r.c===c),focus=c&&all.find(r=>r.o.id===+U.path[2]&&r.b.at===+U.path[3])
  const todo=all.filter(r=>r.b.state==='held'),moving=all.filter(r=>['sent','stalled'].includes(r.b.state))
  const chosen=focus||all.find(r=>r.o.id===+U.path[2]&&r.b.state!=='signed')||todo[0]||moving[0]
  const list=(items,v)=>panel(v+'　'+items.length,items.map(labelBox).join('')||hint('本组没有包裹。'))
  const address=heading('拣货发运',c?code(c):'仓配　/　所有包裹',actions(c?go('ship','所有仓单','flat'):'',go('orders','渠道订单'),go('tracking','运单追踪'),go('wave','合并拣货 →','main')))
  const left=list(todo,'待出库')+list(moving,'配送与查件')+panel('已签收',all.filter(r=>r.b.state==='signed').slice(0,12).map(labelBox).join('')||hint('暂无签收记录。'))
  const right=chosen?collect(chosen):panel('',empty('没有需拣货或查件的包裹。',actions(go('orders','录入订单'),go('shop','去试购','main'))))
  return address+split(left,right,'reverse ofQueue')
 }
 page('ship',shipments)
 function collect({b,c,o}){
  const args=pairId(c,o)+':'+b.at,total=sum(b.lots),done=O.picked(c,o,b.at),rest=missing(c,o,b)
  const bar=`<div class="ofRunProgress"><div style="width:${done*100/total}%"></div></div>`
  const scan=rest.map((n,i)=>n?row('scan:'+args+':'+i,address(c,b.at,i)+'　'+P.sku(c,i),'待拣 '+n+' 件　/　点击模拟扫码',tag(sizes[i],'sky')):'').join('')
  const manual=form('pick:'+args,grid(input('手动核对 SKU','code','','','placeholder="'+P.sku(c,rest.findIndex(Boolean))+'"')+number('本次拣货','qty',1)),'核对并拣货')
  const active=b.state==='held'&&!OfficeQuality.active(c)&&done<total
  return panel(refText(c,o,b),product(c)+hint(depots[b.at]+'　/　按当前包裹的批次和尺码复核。')+bar+
   matrix([['应发',b.lots],['已拣',O.pickState(c,o,b.at)],['剩余',rest]])+
   (active?scan+manual:'')+boxActions(c,o,b,true)+U.tieLinks(c,o,b)+U.boxTracking(c,o,b)+
   actions(go(orderHref(c,o),'订单详情 ↗','flat'),go('stock:'+c.id,'库存明细 ↗','flat'),btn('parcelCsv:'+args,'包裹清单 ↓','flat')),
   tag('包裹 '+done+'/'+total,active?'sky':'lime'))
 }
 command('scan',([id,n,at,i])=>{
  const {c,o}=lookup(id,n),b=o.boxes.find(x=>x.at===+at),q=missing(c,o,b)[i]
  pane('模拟扫码复核',product(c)+hint('库位 '+address(c,+at,+i)+'　·　待拣 '+q+' 件')+
   form('pick:'+id+':'+n+':'+at,input('复核 SKU','code',P.sku(c,+i))+number('本次拣货','qty',q)+
   hint('扫码只登记拣货，复核发货后才扣减实存。'),'确认拣货'),refText(c,o,b))
 })
 submit('pick',(f,[id,n,at])=>{
  const {c}=lookup(id,n),v=f.v('code').toUpperCase(),sku=sizes.findIndex((_,i)=>P.sku(c,i)===v)
  post('pick',{id:+n,at:+at,sku,qty:f.n('qty'),code:v},+id,'ship:'+id+':'+n+':'+at)
 })
 command('unpick',([id,n,at])=>{
  const {c,o}=lookup(id,n)
  pane('退拣',matrix([['退回库位',O.pickState(c,o,+at)]])+
   form('unpick:'+id+':'+n+':'+at,area('退拣原因','reason','核对改撤单，整包退回原库位。',2,70)+
    hint('本包退拣后仍占用锁库，单量和金额不变。'),'确认退拣'),U.orderLabel(c,o))
 })
 submit('unpick',(f,[id,n,at])=>post('unpick',{id:+n,at:+at,reason:f.v('reason')},+id,'order:'+id+':'+n))
 command('parcelCsv',([id,n,at])=>{
  const {c,o}=lookup(id,n),b=o.boxes.find(x=>x.at===+at)
  csv('包裹清单-'+refText(c,o,b),[['包裹号','发出仓','库位','SKU','款名','应发件数','已拣'],...
   b.lots.flatMap((q,i)=>q?[[refText(c,o,b),depots[at],address(c,+at,i),P.sku(c,i),c.d.name,q,O.pickState(c,o,+at)[i]]]:[])])
 })
 function wave(){
  const a=bins().filter(v=>v.b.state==='held'&&!OfficeQuality.active(v.c)),at=U.path[1]==='1'?1:0
  const v=a.filter(r=>r.b.at===at),count=sum(v.map(r=>sum(missing(r.c,r.o,r.b))))
  const sub=heading('合并拣货','仓库作业　/　同仓同码合拣',go('ship','逐包发运','flat'))
  const filter=tabs(depots.map((n,i)=>[i,n+'　'+a.filter(r=>r.b.at===i).length+' 包']),at,'go:wave')
  if(!v.length)return sub+filter+empty('此仓没有待拣订单。',go('orders','查看订单'))
  const keys=v.map(({c,o,b},i)=>tick(refText(c,o,b)+'　'+e(c.d.name)+'　'+(O.packed(c,o,at)?'已齐':mix(missing(c,o,b))),'v'+i,true)).join('')
  const next='<div class="ofPickPreview"></div>'
  return sub+filter+form('wave:'+at,split(panel('选择包裹',keys+hint('已拣件不会重复分配。整批校验通过后才会登记。'),tag('剩余 '+count+' 件')),panel('拣货合计',next,btn('waveCsv','导出拣货清单 ↓','flat')),'equal'),'','wave')
 }
 page('wave',wave)
 function selectedRows(f){
  const at=+f.form.dataset.submitOf.split(':')[1]
  return bins().filter(r=>r.b.state==='held'&&!OfficeQuality.active(r.c)&&r.b.at===at).filter((r,i)=>f.check('v'+i))
 }
 function planWave(f){
  const rows=selectedRows(f),byKey=new Map()
  for(const {c,o,b} of rows){
   missing(c,o,b).forEach((n,i)=>{
    if(!n)return
    const sku=P.sku(c,i)
    if(!byKey.has(sku))byKey.set(sku,{loc:address(c,b.at,i),sku,n:0,boxes:[]})
    const q=byKey.get(sku)
    q.n+=n;q.boxes.push([refText(c,o,b),n])
   })
  }
  return {rows,list:[...byKey.values()].sort((a,b)=>a.loc.localeCompare(b.loc))}
 }
 watch('wave',(f,h)=>{
  const {rows,list}=planWave(f)
  one('.ofPickPreview',h).innerHTML=rows.length?(list.length?
   table(['库位','SKU','件数','分给'],list.map(r=>[r.loc,r.sku,r.n,r.boxes.length+' 包']))+
   actions(btn('waveStart:pick','拣齐 '+sum(list.map(v=>v.n))+' 件','main')):hint('所选包裹已拣齐，可复核出库。')+
   actions(btn('waveStart:ship','复核 '+rows.length+' 个包裹','main'))):hint('至少选择一个包裹。')
 })
 submit('wave',()=>{})
 command('waveCsv',()=>{
  const {list}=planWave(read(formBox()))
  P.must(list.length,'当前没有可导出的拣货明细。')
  csv('合拣清单',[['库位','SKU','拣货数量','分配包裹'],...list.map(v=>[v.loc,v.sku,v.n,v.boxes.map(r=>r[0]+' × '+r[1]).join('　')])])
 })
 command('waveStart',([op])=>{
  const s=U.state,{rows,list}=planWave(read(formBox())),next=structuredClone(s),pick=op==='pick'
  P.must(rows.length&&pick===!!list.length,'请重新检查包裹。')
  for(const {c,o,b} of rows){
   const id=o.id,at=b.at
   if(pick)missing(c,o,b).forEach((qty,i)=>{
    if(qty)O.record(next,O.command(next,c.id,'pick',{id,at,qty,sku:i,code:P.sku(c,i)}))
   })
   else O.record(next,O.command(next,c.id,'ship',{id,at}))
  }
  ask(pick?'按库位合拣？':'批量复核发运？',hint(rows.length+' 个包裹　/　'+depots[rows[0].b.at])+hint(pick?'按 SKU 逐项分配到原包裹，发运前仍可退拣。':'每个包裹将扣减实存，生成独立物流回传单。'),
   pick?'确认拣齐':'确认发运',()=>U.accept(next,3,pick?U.where():'relay',pick?'已按原包裹分拣。':'已生成 '+rows.length+' 张物流回传单。'))
 })
})()
