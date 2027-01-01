(()=>{
 const U=OfficeUI,O=OfficeBook,P=OfficeProduct,B=SeasonBook
 const {one,e,btn,go,tag,ico,hint,actions,pair,values,split,title,panel,heading,label,input,number,select,area,form,row,empty,code,product,tabs,csv,matrix,page,command,submit,watch,toast,pane,ask,post,navigate}=U
 const T=OfficeCarrier,W=OfficeWaybill,{depots,mix}=B
 const status=w=>w.state==='moving'?T.stops[w.step]||T.names.moving:T.names[w.state]
 const theme=w=>w.state==='stalled'?'hot':w.state==='signed'?'lime':'sky'
 const link=(c,w)=>'tracking:'+c.id+':'+w.serial
 function frame(c,o,b){
  const w=T.find(c,o.id,b.at)
  if(w)return go(link(c,w),ico('truck')+w.serial+'　'+status(w)+' ↗','flat')
  if(b.state==='held'&&o.status!=='void'&&O.packed(c,o,b.at)&&!OfficeQuality.active(c)){
   return btn('newWay:'+U.pairId(c,o)+':'+b.at,'称重与预约面单 ↗','flat')
  }
  return ''
 }
 U.boxTracking=frame
 function book([id,n,at]){
  const {c,o}=U.lookup(id,n),b=o.boxes.find(b=>b.at===+at),grams=T.weight(c,b.lots)
  pane('称重与预约',product(c)+hint(U.refText(c,o,b)+' · '+depots[b.at]+' · '+mix(b.lots))+
   form('bookWay:'+id+':'+n+':'+at,
    select('模拟承运线路','carrier',T.fleets.map(v=>v[0]+' / '+v[1]),0)+number('包裹称重 · g','grams',grams)+
    '<div class="ofWeight"></div>'+hint('可选环节。预约只生成面单，发运时仍按每包 12 元的演练合同计费。直接发货会使用默认线路。'),'生成模拟面单 →','bookWay'),
   '模拟物流　/　出库前核对')
 }
 command('newWay',book)
 watch('bookWay',(f,h)=>{
  const [,id,n,at]=h.dataset.submitOf.split(':'),{c,o}=U.lookup(id,n)
  const b=o.boxes.find(b=>b.at===+at),expected=T.weight(c,b.lots),grams=f.n('grams')
  const gap=grams-expected,err=!B.int(grams,Math.floor(expected*.92),Math.ceil(expected*1.08))
  one('.ofWeight',h).innerHTML=values([['预估',expected+' g'],['差额',Number.isFinite(gap)?gap+' g':'—',err?'warm':'lime'],['预计时效',(T.fleets[f.n('carrier')][2]-(o.first===b.at?1:0))+' 天']])+
   (err?hint('偏差超过 8%，请复点包内货品。',true):'')
 })
 submit('bookWay',(f,[id,n,at])=>post('bookWay',{id:+n,at:+at,carrier:f.n('carrier'),grams:f.n('grams')},+id,s=>{
  const c=s.cards[id-1]
  return link(c,c.ways.at(-1))
 }))
 const get=serial=>{
  const v=T.bySerial(U.state,serial)
  P.must(v,'当前账套没有匹配的模拟运单。')
  return v
 }
 const carrierRow=({c,o,w})=>row('go:'+link(c,w),w.serial+(w.swap?' · 换码':''),O.refOf(c,o.id)+' · '+e(c.d.name)+' · '+mix(w.lots),tag(status(w),theme(w)))
 function lookupForm(){
  return form('lookupWay',input('按运单号查询','serial','','search','placeholder="WB-001-0001" maxlength="22"')+
   actions('<button class="ofBtn main" type="submit">查运单</button>',btn('decodeWay',ico('find')+'识别面单图','flat')))
 }
 submit('lookupWay',f=>{
  const {c,w}=get(f.v('serial').toUpperCase())
  navigate(link(c,w))
 })
 command('decodeWay',()=>{
  pane('识别面单图',form('decodeWay',label('本机生成的完整 PNG 面单','<input name="photo" type="file" accept="image/png">')+
   hint('在本地读取条码的黑白条宽，按运单号匹配当前账套。只用于演练面单。'),'识别并查单'),'仓配　/　本机读取')
 })
 submit('decodeWay',async(f,_,h)=>{
  let serial
  try{serial=await W.decode(f.field('photo').files[0])}
  catch(err){throw Error(err.name==='InvalidStateError'?'无法解码 PNG，请确认面单完整。':err.message)}
  if(!h.isConnected)return
  const {c,w}=get(serial)
  navigate(link(c,w))
  toast('已从图片识别 '+serial+(w.state==='cancelled'?' · 原面单已作废':''),w.state==='cancelled')
 })
 function list(){
  const all=T.list(U.state),mode=U.path[1]||'all'
  const rows=all.filter(v=>mode==='all'||v.w.state===mode)
  const filter=tabs([['all','全部 '+all.length],...Object.entries(T.names).map(([k,v])=>[k,v+' '+all.filter(r=>r.w.state===k).length])],mode,'go:tracking')
  const wait=all.filter(v=>v.w.state==='stalled'||v.w.eta<U.state.day&&v.w.state==='moving')
  const main=panel('按最近轨迹排序',rows.map(carrierRow).join('')||empty('这个状态下没有运单。',go('ship','进入配货台')))
  return heading('物流追踪','仓配　/　模拟承运',actions(go('ship','拣货发运'),btn('trackingCsv','全部运单 ↓')))+filter+
    split(main,panel('查件',lookupForm())+panel('异常与超时',wait.map(carrierRow).join('')||empty('没有需要追查的包裹。')))
 }
 function map(v){
  const {c,w,o}=v,rev=w.at===1
  const points=rev?[[85,89],[245,179],[485,111],[695,156]]:[[85,170],[245,95],[485,172],[695,102]]
  const legs=points.slice(1).map(([x,y],i)=>{
   const [x0,y0]=points[i],mid=(x+x0)/2
   const path=`M${x0} ${y0}C${mid} ${y0} ${mid} ${y} ${x} ${y}`
   return `<path d="${path}" class="track ${w.step>i?'ran':''}"/>${w.step===i&&w.state==='moving'?`<path class="waySweep" d="${path}" pathLength="100"/>`:''}`
  }).join('')
  const nodes=points.map(([x,y],i)=>{
   const name=[w.at?'华南前置':'华东总仓',T.stops[1],T.stops[2],o.first?'华南签收':'华东签收'][i]
   const state=w.step===i?w.state==='stalled'?'lost':'now':w.step>i?'ran':''
   return `<g transform="translate(${x} ${y})" class="${state}"><circle r="17"/><circle r="6"/><text y="${y<141?-32:48}" text-anchor="middle">${name}</text></g>`
  }).join('')
  return `<div class="ofTransit"><div><b>${T.fleets[w.carrier][0]}　·　${T.fleets[w.carrier][1]}</b>${tag(status(w),theme(w))}</div>
    <svg class="ofRailMap" aria-label="模拟配送轨迹" viewBox="0 0 780 254">
    <g class="wayRoads"><path d="M0 194 Q110 128 248 161T497 164Q598 108 772 88M85 0L115 78 76 167 124 249M203 267L273 131 263 63 323 -7M395 -6Q305 117 410 254M540 0L535 67 463 125 501 220 464 254M652 0L622 47 695 110 716 220 770 252M0 77Q94 121 213 88L310 95 499 26Q636 84 780 36M256 202Q401 139 563 208T794 177"/></g>
    ${legs}${nodes}</svg>
    <div><span>${w.swap?'售后补发':O.refOf(c,o.id)}</span><span>${w.state==='cancelled'?'已作废':w.signed?'D'+w.signed+' 实际签收':w.eta?'预计 D'+w.eta+' 送达':'等待发运'}</span></div></div>`
 }
 function operations(v){
  const {w,c,o}=v,act=(op,k,cl)=>btn('wayAction:'+w.serial+':'+op,k,cl)
  if(w.state==='cancelled')return hint(e(w.reason),true)+actions(go('ship:'+U.pairId(c,o)+':'+w.at,'返回原包裹'))
  if(w.state==='signed')return actions(go(U.orderHref(c,o),'订单与售后 →','main'),go('service:'+U.pairId(c,o),'服务台'))
  if(w.state==='ready')return actions(OfficeQuality.active(c)?go('trace:'+c.id,'查看质量暂停','warn'):act('ship','复核发运 →','main'),btn('cancelWay:'+w.serial,'作废面单'))
  if(w.state==='stalled')return actions(act(w.swap?'swapFind':'locate','查回包裹 →','main'),go('service:'+U.pairId(c,o),'联系售后'))
  return actions(w.step<2?act('scanWay','扫码 · '+T.stops[w.step+1],'main'):'',
   act(w.swap?'custSwap':'custSign','确认签收',w.step===2?'main':''),act(w.swap?'swapHold':'delay','登记滞留','warn'))
 }
 function detail(v){
  const {c,o,w}=v,stamps=w.events.slice().reverse().map((n,i)=>row('proof:'+n.seq,'D'+n.day+'　'+e(n.label),O.role(n.by),'#'+n.seq,i===0?'active':'')).join('')
  const mail=c.mail.find(x=>x.seq===w.ship)
  const rights=panel('面单预览',btn('printWay:'+w.serial,W.svg(c,w),'ofWayPreview')+actions(btn('wayPNG:'+w.serial,ico('save')+'保存面单图'),btn('decodeWay','识别面单图','flat')))
  const pending=mail?row('go:relay:'+c.id+':'+mail.id,'平台回传',mail.no,tag(O.response[mail.state],mail.state==='success'?'lime':'sky')):''
  return heading(w.serial,'模拟运单　/　'+O.refOf(c,o.id),actions(go('tracking','全部运单'),go(U.orderHref(c,o),'原订单 ↗')))+
   split(panel('',map(v)+operations(v)+pending+title('随包商品',tag(w.grams+' g'))+product(c)+matrix([['件数',w.lots]]))+
    panel('物流记录',stamps),rights,'ofWaySplit')
 }
 page('tracking',()=>{
  const found=T.bySerial(U.state,U.path[2])
  return found&&found.c.id===+U.path[1]?detail(found):list()
 })
 command('printWay',([serial])=>{
  const {c,w}=get(serial)
  pane('模拟面单',W.svg(c,w)+actions(btn('wayPNG:'+serial,'保存面单 PNG','main'),btn('dismiss','关闭')),'模拟承运　/　不可寄件','wide')
 })
 command('wayPNG',([n])=>{const {c,w}=get(n);return W.png(c,w)})
 command('cancelWay',([n])=>{
  const {w}=get(n)
  pane('作废面单',form('cancelWay:'+n,area('原因','reason','重新复核包裹信息。',2,90)+hint('原面单号保留为作废。商品仍处于已拣状态，可重新预约或退拣。'),'确认作废'),w.serial)
 })
 submit('cancelWay',(f,[serial])=>post('cancelWay',{serial,reason:f.v('reason')},get(serial).c.id))
 command('wayAction',([serial,op])=>{
  const {c,w,o}=get(serial)
  const data=op==='scanWay'?{serial,step:w.step+1}:w.swap?{id:w.id}:{id:w.id,at:w.at}
  const labels={ship:'确认发运',delay:'记录滞留',swapHold:'登记补发滞留',custSign:'顾客确认签收',custSwap:'确认换码签收',swapFind:'恢复补发',locate:'查回包裹',scanWay:T.stops[w.step+1]}
  ask(labels[op]+'？',pair(serial,O.refOf(c,o.id))+hint(mix(w.lots))+
   hint(op==='ship'?'将扣减实存并创建回传请求。':'本动作只记录本机的模拟轨迹。'),'确认记录',()=>post(op,data,c.id,link(c,w)))
 })
 command('trackingCsv',()=>csv('模拟运单',[
  ['运单号','订单号','款批','模拟承运','重量 g','发出仓','配码','状态','预约日','预计送达','实际签收'],
  ...T.list(U.state).map(({c,w,o})=>[w.serial,O.refOf(c,o.id),code(c),T.fleets[w.carrier][0],w.grams,depots[w.at],mix(w.lots),status(w),w.events[0].day,w.eta||'',w.signed||''])]))
})()
