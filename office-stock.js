(()=>{
 const U=OfficeUI,O=OfficeBook,D=OfficeData,P=OfficeProduct,B=SeasonBook
 const {one,money,sizes,amt,btn,go,tag,ico,hint,actions,values,split,panel,heading,number,select,vec,table,form,row,empty,code,product,set,csv,formBox,matrix,page,command,submit,watch,pane,ask,post,selected}=U
 const {noStyle,trail,head,rootHint}=U

 const {depots,sum,mix,zero,combine}=B,Q=OfficeQuality
 const admitted=()=>U.state.cards.filter(c=>c.production)
 const depotName=at=>depots[at]
 const shifted=m=>m.left.some(Boolean)
 const confirmMove=(op,m,c)=>op==='lost'?'短收报损':op==='recover'?'查回入库':'复点'
 const address=(c,at,i)=>['E','S'][at]+'-'+P.pad(c.id)+'-'+P.pad(i+1)
 const where=c=>Q.active(c)?'质量暂停，恢复前不可接单、出库或调拨。':c.production?c.production.closed?'该批已结账。':c.production.count?'盘点已锁。':'':''
 function ledgerList(){
  const s=U.state,cards=admitted(),x=D.totals(cards),incoming=s.cards.filter(c=>c.stage==='inbound')
  const buttons=actions(go('exit','库存处置'),go('balance','双仓调拨'),go('trace','批次追溯 ↗','flat'),btn('warehouseCsv',ico('save')+'库存表'),go('ship','拣货发运 →','main'))
  const deck=heading('分仓库存','仓配　/　'+cards.length+' 批入库',buttons)
  if(!cards.length&&!incoming.length){
   const c=s.cards.find(c=>!!c.purchase)||s.cards[0]
   return deck+(c?rootHint(c):noStyle())
  }
  const entry=incoming.length?panel('待验收入库',incoming.map(c=>row('go:stock:'+c.id,product(c),mix(c.d.lots),tag(P.qty(c)+' 件','lime'))).join('')):''
  if(!cards.length)return deck+entry
  const stats=panel('',values([['可售',x.free+' 件','lime'],...(x.dedicated?[['团体预留',x.dedicated+' 件']]:[]),...(x.quarantined?[['质量暂停',x.quarantined+' 件','warm']]:[]),['已锁',x.locked+' 件'],['在途调拨',x.transit+' 件'],['退件待检',x.hold+' 件',x.hold?'warm':'']]))
  const warehouses=depots.map((depot,at)=>{
   const totals=cards.reduce((q,c)=>combine(q,Q.free(c,at)),zero())
   return panel(depot,`<div class="ofSizeGrid">${totals.map((v,i)=>btn('bin:'+at+':'+i,`<span>${sizes[i]}</span><b>${v}</b><i style="height:${v*100/Math.max(...totals,1)}%"></i>`)).join('')}</div>`,tag('可售 '+sum(totals)+' 件','sky'))
  })
  const items=cards.map(c=>[go('stock:'+c.id,product(c),'ofImageLink'),...depots.map((d,i)=>sum(Q.free(c,i))),sum(c.production.locks.flat()),sum(c.production.hold.flat()),
   go('stock:'+c.id,D.status(c)+' →','flat')])
  return deck+entry+stats+split(...warehouses,'equal')+panel('分仓可售',table(['款批','华东','华南','锁库','隔离','查看'],items),go('books','期末盘点 ↗','flat'))
 }
 command('bin',([at,i])=>{
  const rows=admitted().filter(c=>c.d.lots[+i]||c.production.stock[at][i])
  pane(depots[at]+'　/　'+sizes[i],rows.map(c=>row('go:stock:'+c.id,product(c),address(c,+at,+i)+'　'+P.sku(c,+i),Q.free(c,+at)[i]+' 件')).join('')||empty('没有此码位。'),'分仓可售　/　模拟库位')
 })
 command('warehouseCsv',([id])=>csv('分仓库存-D'+U.state.day,[
  ['款批','款名','模拟库位','仓库','SKU','尺码','实存','锁库','可售','隔离','账期状态'],
  ...admitted().filter(c=>!id||c.id===+id).flatMap(c=>depots.flatMap((d,i)=>sizes.map((sz,k)=>{
   const t=c.production
   return [code(c),c.d.name,address(c,i,k),d,P.sku(c,k),sz,t.stock[i][k],t.locks[i][k],Q.free(c,i)[k],t.hold[i][k],Q.active(c)?'质量暂停':c.groupHold?'团体预留':t.closed?'已结账':t.count?'盘点中':'经营中']
  })))
 ]))
 function arrival(c){
  return split(panel('验收成衣',product(c)+hint('按实收件数填表。配码核对一致后整批进入华东总仓，同时登记本批委托应付。')+
   matrix([['应收',c.d.lots]])+form('inbound:'+c.id,vec('recv',c.d.lots)+actions(btn('shortIn','模拟短收'),btn('exactIn','复点一致'))+
    '<div class="ofInCheck"></div>','总仓确认入库','inbound')),
   panel('工单比对',values([['已完工',P.packed(c)+' 件'],['返修待复检',c.repair+' 件'],['货款',money(c.purchase.total)]])+trail(c,['first','report','repair'],4),go('plan:'+c.id,'追溯 ↗','flat')))
 }
 for(const [op,short] of [['shortIn',1],['exactIn',0]])command(op,()=>{
  const f=formBox(),lots=selected().d.lots.slice()
  lots[lots.findIndex(Boolean)]-=short
  set(f,Object.fromEntries(lots.map((v,i)=>['recv'+i,v])))
 })
 watch('inbound',(f,host)=>{
  const c=selected(),diff=combine(f.vec('recv'),c.d.lots,-1)
  one('.ofInCheck',host).innerHTML=diff.every(n=>n===0)?hint('配码一致，可整批入库。'):hint('差异　'+diff.map((q,i)=>q===0?'':sizes[i]+' '+(Number.isFinite(q)?q:'待填')).filter(Boolean).join(' · ')+'。请复点后再收。',true)
 })
 submit('inbound',(f,[id])=>post('receive',{lots:f.vec('recv')},+id,'stock:'+id))
 const sumPending=c=>c.production.moves.reduce((a,m)=>combine(a,m.left),zero())
 function moveRow(m,id,c){
  const stage=m.status==='short'?'hot':shifted(m)?'sky':''
  return row('move:'+c.id+':'+id,m.ref+'　'+depots[m.from]+' → '+depots[m.to],(shifted(m)?'在途 '+mix(m.left):mix(m.lots)),tag(D.moveStatus(m),stage))
 }
 function holdRows(c){
  return c.production.hold.map((a,at)=>a.map((n,sku)=>n?row('isolate:'+c.id+':'+at+':'+sku,depotName(at)+'　'+sizes[sku]+' 码',P.sku(c,sku),tag(n+' 件待检','hot')):'').join('')).join('')
 }
 const boxPanel=(c,i)=>{
  const t=c.production,a=Q.free(c,i)
  const labels=[['实存',t.stock[i]],['锁库',t.locks[i]],['可售',a],['隔离',t.hold[i]]]
  return panel(depots[i],matrix(labels)+actions(btn('binScan:'+c.id+':'+i,'库位明细'),!where(c)&&sum(a)?btn('dispatch:'+c.id+':'+i,'调往'+depots[1-i]+' →','main'):''),tag('可售 '+sum(a),'sky'))
 }
 function detail(c){
  const t=c.production,h=holdRows(c),mv=t.moves.map((m,i)=>moveRow(m,i+1,c)).reverse().join('')
  const info=where(c)
  const bid=OfficeGroup.find(U.state,c.groupHold)
  const first=Q.active(c)?go('trace:'+c.id,'处理质量单 →','main'):bid?go(OfficeGroup.route(bid),'团体预留 →','main'):info?go('books:'+c.id,'查看账期 →','main'):!c.listings.some((v,i)=>O.catalog(c,i))?go(D.link(c),D.card(c)[2]+' →','main'):go('orders:'+c.id,'接单 →','main')
  const sales=panel('',values([['可售',sum(Q.available(c))+' 件','lime'],['调拨在途',sum(sumPending(c))+' 件'],['已锁',sum(t.locks.flat())+' 件'],['隔离',sum(t.hold.flat())+' 件']])+
   (bid?hint(OfficeGroup.ref(bid)+' 专批，库存不参与零售分配。'):info?hint(info):'')+actions(first,bid?'':go('exit:'+c.id,'库存处置'),bid?'':go('balance:'+c.id,'按码调拨'),!Q.active(c)?go('trace:'+c.id,'批次追溯 ↗'):'',btn('warehouseCsv:'+c.id,ico('save')+'分仓表'),go('cash:'+c.id,'收付款 ↗','flat'),go('content:'+c.id,'上新素材 ↗','flat')))
  const left=(h?panel('隔离区',h):'')+panel('调拨单',mv||hint('可从有可售库存的仓库发起调拨。'),tag(t.moves.length+' 笔'))
  const right=panel('仓储凭证',trail(c,['receive','send','recover','arrive','lost','ship','take','salvage','scrap','reship','count','writeoff'],5),go('log:'+c.id,'全部 ↗','flat'))
  return sales+split(boxPanel(c,0),boxPanel(c,1),'equal')+split(left,right,'equal')
 }
 function stock(){
  const c=selected()
  if(!c)return ledgerList()
  const title=head(c,'stock',go('stock','所有库存','flat'),U.state.cards.filter(x=>x.production||x.stage==='inbound'))
  return title+(!c.production?c.stage==='inbound'&&!OfficeRevision.waiting(c)?arrival(c):rootHint(c):detail(c))
 }
 page('stock',stock)
 command('binScan',([id,at])=>{
  const c=U.state.cards[id-1],t=c.production
  pane(depots[at]+' · 模拟库位',product(c)+table(['库位','SKU','可售','占用'],sizes.map((sz,i)=>[address(c,+at,i),P.sku(c,i),Q.free(c,+at)[i],t.locks[at][i]]))+
    hint('拣货时选择相应库位并复核 SKU。')+actions(go('ship:'+id,'查看待发货'),btn('warehouseCsv:'+id,'库存表 ↓')),code(c))
 })
 command('dispatch',([id,at])=>{
  const c=U.state.cards[id-1],max=Q.free(c,+at),blank=max.map(n=>Math.floor(n/3))
  if(!sum(blank)&&sum(max))blank[max.findIndex(Boolean)]=1
  pane('发起调拨',product(c)+matrix([['可调',max]])+form('shift:'+id+':'+at,vec('qty',blank)+'<div class="ofDifference"></div>'+
    hint('调出即扣可售，目的仓实收后再增加库存。'),'生成调拨单','transfer'),depots[at]+' → '+depots[1-at])
 })
 watch('transfer',(f,h)=>{
  const [,id,at]=h.dataset.submitOf.split(':'),a=Q.free(U.state.cards[id-1],+at),v=f.vec('qty'),left=combine(a,v,-1)
  one('.ofDifference',h).innerHTML=P.vector(left)&&sum(v)?hint('共调 '+sum(v)+' 件　/　调出后余 '+mix(left)):hint('请在可售范围内填写调拨量。',true)
 })
 submit('shift',(f,[id,at])=>post('send',{at:+at,qty:f.vec('qty')},+id,'stock:'+id))
 command('move',([id,n])=>{
  const c=U.state.cards[id-1],m=c.production.moves[n-1]
  const title=depots[m.from]+' → '+depots[m.to]
  const detail=m.status==='moving'?form('arrive:'+id+':'+n,vec('qty',m.left)+actions(btn('shortMove:'+id+':'+n,'模拟短收 1 件'),btn('fullMove:'+id+':'+n,'全部到齐'))+
   hint('登记实际点收数量，差异会保留在此单。'),'确认实收'):m.status==='short'?
   actions(btn('resolveMove:'+id+':'+n+':recover','查回入库','main'),btn('resolveMove:'+id+':'+n+':lost','申请报损','warn')):hint('此调拨单已经处理。')
  pane(m.ref+'　'+D.moveStatus(m),product(c)+matrix([['调出',m.lots],['未决',m.left]])+detail+
   trail(c,['send','arrive','recover','lost'],3),title)
 })
 for(const x of ['shortMove','fullMove'])command(x,([id,n])=>{
  const v=U.state.cards[id-1].production.moves[n-1].left.slice()
  if(x==='shortMove')v[v.findIndex(Boolean)]--
  set(formBox(),Object.fromEntries(v.map((n,i)=>['qty'+i,n])))
 })
 const returnFromMove=id=>U.path[0]==='meeting'?U.where():'stock:'+id
 submit('arrive',(f,[id,n])=>post('arrive',{id:+n,qty:f.vec('qty')},+id,returnFromMove(id)))
 command('resolveMove',([id,n,op])=>{
  const c=U.state.cards[id-1],m=c.production.moves[n-1]
  ask(confirmMove(op)+'？',hint(code(c)+'　'+m.ref+'　'+mix(m.left))+
   hint(op==='lost'?'该差额将转为库存损失 '+money(sum(m.left)*c.purchase.unit)+'，已结贡献也会随之调整。':'按未决件数补录到目的仓。',op==='lost'),'确认处理',()=>post(op,{id:+n},+id,returnFromMove(id)))
 })
 command('isolate',([id,at,sku])=>{
  const c=U.state.cards[id-1],available=c.production.hold[at][sku]
  pane('隔离件处置',product(c)+hint(depots[at]+'　'+sizes[sku]+' 码　'+available+' 件')+
   form('isolate:'+id+':'+at+':'+sku,select('处置方式','op',[['salvage','修复后回库'],['scrap','主管报损']], 'salvage')+
    number('本次处置件数','qty',available)+'<div class="ofSalvage"></div>','复核处置','isolate'),P.sku(c,+sku))
 })
 watch('isolate',(f,h)=>{
  const id=h.dataset.submitOf.split(':')[1],c=U.state.cards[id-1]
  one('.ofSalvage',h).innerHTML=f.v('op')==='scrap'?hint('将产生库存损失 '+amt(f.n('qty')*c.purchase.unit)+'。',true):hint('合格后计回可售。')
 })
 submit('isolate',(f,[id,at,sku])=>{
  const op=f.v('op'),data={at:+at,sku:+sku,qty:f.n('qty')}
  const next=()=>post(op,data,+id,'stock:'+id)
  if(op==='scrap')ask('确认报损？',hint('此批隔离件将转为损失。'),'同意报损',next)
  else next()
 })
 Object.assign(U,{admitted,address})
})()
