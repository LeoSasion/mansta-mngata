(()=>{
 const U=OfficeUI,O=OfficeBook,D=OfficeData,B=SeasonBook,A=OfficeArt
 const {one,money,e,btn,go,tag,hint,actions,pair,values,split,panel,grid,input,number,fee,select,area,form,row,empty,read,set,formBox,page,command,submit,watch,pane,post,selected}=U
 const {noStyle,head}=U

 const M=OfficePromo
 const home=c=>'promo:'+c.id
 const screen=(c,p)=>home(c)+':'+p.id
 const stores=B.stores.map(r=>r[0])
 const live=(c)=>!O.blocked(c)&&!OfficeQuality.active(c)?stores.flatMap((v,i)=>O.catalog(c,i)?[[i,v]]:[]):[]
 const data=f=>({store:f.n('store'),name:f.v('name'),cut:f.amount('cut'),ads:f.amount('ads'),limit:f.n('limit'),start:f.n('start'),end:f.n('end')})
 U.dealStrip=(c,k)=>{
  const p=M.active(U.state,c,k)
  if(!p)return ''
  return `<div class="ofVoucher"><div><small>本期活动 · D${p.end} 截止</small><b>${e(p.name)}</b></div><div><b>每件减 ${money(p.cut)}</b><small>还剩 ${M.left(c,p)} 件额度</small></div></div>`
 }
 function coupon(c,p){
  const n=M.reserved(c,p),left=M.left(c,p),age=M.state(U.state,c,p)
  return `<div class="ofCoupon"><div>
   <small>${stores[p.store]} · D${p.start} – D${p.end}　${M.stages[age]}</small>
   <h3>${e(p.name)}</h3><strong>${money(p.price-p.cut)} <s>${money(p.price)}</s></strong>
   <div class="ofRunProgress"><div style="width:${100*n/p.limit}%"></div></div>
   <small>已占用 ${n} / ${p.limit} 件　·　余 ${left} 件</small>
   </div>${A.drawing(c.d)}</div>`
 }
 function listPromos(c){
  return panel('活动记录',c.promos.slice().reverse().map(p=>row('go:'+screen(c,p),e(p.name)+' · '+stores[p.store],money(p.price-p.cut)+'　D'+p.start+' – D'+p.end,tag(M.stages[M.state(U.state,c,p)]))).join('')||hint('提报后，财务可逐项核对底价、投放和折让。'),go(home(c)+':new','新报活动 ↗','flat'))
 }
 function editor(c,prior){
  const s=U.state,arr=live(c)
  if(!arr.length)return empty('请完成上架或解除质量暂停，再申请活动。',go(D.link(c),'查看当前进度 →','main'))+listPromos(c)
  const ref=arr.find(([k])=>k===prior?.store)?.[0]??arr[0][0],ch=c.production.channels[ref]
  const n=Math.max(1,Math.min(24,B.sum(B.sellable(c.production))))
  const starts=Math.max(s.day,prior?.start||s.day)
  const body=panel('运营提报',
    input('活动名称','name',prior?.name||c.d.name+' · 限时试穿','','maxlength="24"')+grid(select('渠道','store',arr,ref)+number('参与上限 · 件','limit',prior?.limit||n))+
    grid(fee('每件优惠','cut',prior?.cut??Math.max(1,Math.floor((ch.price-ch.floor)/2)))+fee('每件投放','ads',prior?.ads||0))+
    grid(number('开始日 · D','start',starts)+number('结束日 · D','end',Math.max(starts,prior?.end||s.day+2)))+
    hint('按模拟营业日生效，含结束日。店铺同一批次在同一渠道不能同时参加两档活动。')+
    actions(btn('limitCut','按底价设置'),btn('overCut','试一次低于底价','warn')))+
   actions('<button type="submit" class="ofBtn main">送财务复核 →</button>')
  return form('promote:'+c.id,split(body,'<div class="ofAdPreview"></div>','equal'),'','promo')+listPromos(c)
 }
 function chart(c,p){
  const q=p.price-p.cut,profit=q-c.purchase.unit-B.stores[p.store][1]-1200-p.ads
  const segments=[['成衣',c.purchase.unit],['渠道',B.stores[p.store][1]],['运输',1200],['投放',p.ads],['贡献',profit]]
  const total=B.sum(segments.map(([,v])=>Math.max(v,0)))
  return `<div class="ofPromoBreakdown">${segments.map((v,i)=>`<i style="width:${100*Math.max(0,v[1])/total}%;--tone:${i}"></i>`).join('')}</div>`+
   segments.map(([name,v],i)=>pair(name,money(v),i===4?v>=0?'lime':'warm':'')).join('')+
   hint('每件单独发一个包裹，不含退换。实际贡献按原订单结算。')
 }
 watch('promo',(f,h)=>{
  const c=U.state.cards[h.dataset.submitOf.split(':')[1]-1],d=data(f),target=one('.ofAdPreview',h)
  try{
   const forecast=M.check(U.state,c,d)
   target.innerHTML=panel('',values([['预计到手',money(forecast.pay),'lime'],['渠道底价',money(forecast.floor)]])+
    (forecast.warning?hint(forecast.warning+'，财务复核会拦截。',true):hint('按当前测算可过底价。'))+
    chart(c,{...d,price:forecast.price})+values([['投放上限',money(forecast.spend)],['折扣上限',money(forecast.discount)]]))
  }catch(err){target.innerHTML=panel('核对活动',hint(e(err.message),true))}
 })
 function setCut(over){
  const host=formBox(),id=host.dataset.submitOf.split(':')[1],c=U.state.cards[id-1]
  const ch=c.production.channels[read(host).n('store')]
  set(host,{cut:(ch.price-ch.floor+(over?1000:0))/100})
 }
 command('limitCut',()=>setCut(false))
 command('overCut',()=>setCut(true))
 submit('promote',(f,[id])=>post('promote',data(f),+id,s=>'promo:'+id+':'+s.cards[id-1].promos.length))
 function result(c,p){
  const s=U.state,phase=M.state(s,c,p),k=c.id+':'+p.id
  const flag=M.bad(c,p),queue=M.blocking(s,c,p.store).includes(p)
  let controls=''
  if(phase==='pending'){
   controls=panel('财务核价',values([['活动到手价',money(p.price-p.cut)],['渠道底价',money(c.production.channels[p.store].floor)]])+
    (flag?hint(flag+'，不可批准。',true):'')+form('vetPromo:'+k,select('审核结论','pass',['批准','退回重报'],flag?1:0)+
     area('审核说明','note',flag,2,96),'确认审核'))
  }else if(phase==='denied')controls=panel('已退回',hint(e(p.note),true)+go(home(c)+':new:'+p.id,'带入原稿重报 →','main'))
  else if(phase==='live')controls=actions(go('shop:'+c.id+':'+p.store,'进入店铺试购 →','main'),btn('day','推进营业日'))
  else if(phase==='ready')controls=actions(btn('day','推进到 D'+p.start,'main'))
  else if(phase==='halted')controls=go('trace:'+c.id,'处理质量单 ↗','warn')
  else if(phase==='full')controls=hint('活动额度用完，后续订单按店铺价结算。已发货后的退货不会返还额度。')
  else controls=hint(p.reason?'提前结束　'+e(p.reason):'本次活动已到期。之前的成交价保持不变。')
  const orders=M.linked(c,p)
  const settled=orders.filter(o=>o.status==='done'||o.adjustment).map(o=>o.adjustment?.original||B.balance(c.production,o))
  const totals=values([['活动成交',orders.filter(o=>o.status!=='void').length+' 单'],['已结净销',money(B.sum(settled.map(z=>z.net)))],['已结贡献',money(B.sum(settled.map(z=>z.gain)))],['已结退款',money(B.sum(settled.map(z=>z.refund)))]])
  return split(coupon(c,p)+panel('单件测算',chart(c,p)+actions(btn('proof:'+p.seq,'提报凭证 ↗','flat'),p.approval?btn('proof:'+p.approval,'审核记录 ↗','flat'):'',queue?btn('endPromo:'+k,'提前结束','warn'):'')),
   controls+panel('活动原单',totals+orders.map(o=>U.orderRow(c,o)).join('')+hint('撤单释放活动额度，退货按成交价退款。已结贡献不含未结单。')),'equal')+listPromos(c)
 }
 function campaigns(){
  const rows=U.state.cards.filter(c=>c.production)
  const c=selected()?.production?selected():rows.find(v=>live(v).length)||rows[0]
  if(!c)return noStyle('成衣入库并完成上架后可以创建渠道活动。')
  const n=U.path[2],p=n==='new'?null:c.promos[n-1]||c.promos.at(-1)
  return head(c,'promo',actions(c.production?go('live:'+c.id+':'+(p?.store??0),'直播试卖 →'):'',go('compare','对照试算 ↗','flat'),go('content:'+c.id,'回素材与价格','flat')),rows)+(p?result(c,p):editor(c,c.promos[U.path[3]-1]))
 }
 page('promo',campaigns)
 submit('vetPromo',(f,[id,n])=>post('vetPromo',{id:+n,pass:f.n('pass')===0,note:f.v('note')},+id))
 command('endPromo',([id,n])=>pane('关闭活动',form('endPromo:'+id+':'+n,area('结束原因','note','本轮投放结束，按原成交条件继续履约。',3,96)+hint('停止后新订单不再享受此优惠。此前订单的成交价和投放记录将保留。'),'确认提前结束')))
 submit('endPromo',(f,[id,n])=>post('endPromo',{id:+n,note:f.v('note')},+id))
})()
