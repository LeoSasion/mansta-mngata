(()=>{
 const U=OfficeUI,O=OfficeBook,D=OfficeData,P=OfficeProduct,B=SeasonBook,A=OfficeArt
 const {one,all,money,sizes,e,asInt,btn,go,tag,ico,hint,actions,values,split,title,panel,grid,heading,number,select,table,form,row,empty,code,product,tabs,read,set,formBox,page,command,submit,watch,step,pane,dismiss,paint,selected}=U
 const {sizeTable,specLabel,shot,rootHint}=U

 const {admitted,catalogItem,poster}=U
 const {sellable,mix,sum,depots}=B
 const offer=(c,k)=>OfficePromo.ticket(U.state,c,k)
 const retail=(c,k)=>!OfficeQuality.active(c)&&O.catalog(c,k)&&!O.blocked(c)
 const channels=c=>B.stores.flatMap(([name],i)=>retail(c,i)?[[i,name]]:[])
 const counters=()=>admitted().filter(c=>channels(c).length)
 const dest=(c,k)=>'shop:'+c.id+':'+k
 const basketKey=()=>':bag:'+U.scenario
 let tempBag={}
 const bag=()=>{
  try{
   const data=tempBag[basketKey()]||JSON.parse(U.load(basketKey())||'[]')
   if(Array.isArray(data))return data.filter(v=>v&&B.int(v.id,1,80)&&B.int(v.k,0,2)&&B.int(v.sku,0,3)&&B.int(v.n,1,240)&&
    B.int(v.r,1,4000)&&B.int(v.price,1,99999900)&&U.state.cards[v.id-1]?.production&&code(U.state.cards[v.id-1])===v.code).slice(0,320).map(v=>({...v}))
  }catch{}
  return []
 }
 const write=data=>{
  tempBag[basketKey()]=data
  U.cache(basketKey(),JSON.stringify(data))
 }
 const bagCount=()=>sum(bag().map(x=>x.n))
 const totalUnits=(lines,v)=>sum(lines.filter(z=>z.id===v.id&&z.sku===v.sku).map(z=>z.n))
 const matches=(v,c,k,sku)=>v.id===c.id&&v.k===k&&v.sku===sku
 const bagLine=(c,k,sku,n)=>({code:code(c),id:c.id,k,sku,n,promo:offer(c,k).promo,r:offer(c,k).rev,price:offer(c,k).price})
 const mine=()=>D.allOrders(U.state).filter(({ref})=>ref.source==='试购')
 const shopBar=()=>actions(go('shop','全部在售','flat'),go('retail','门店试穿','flat'),go('consult','我的咨询'),btn('myPurchases','我的订单 · '+mine().length),btn('bag',ico('pack')+'购物袋 '+bagCount(),'main'))
 const stockRoute=(c,k)=>`<div class="ofBuyActions">${go(dest(c,k),'选尺码 →','main')+go('content:'+c.id,'查商品档案','flat')}</div>`
 const backToMerchant=()=>go('orders','切换到商家视角 ↗','flat')
 function storefront(){
  const list=counters(),mode=U.path[1]||'all'
  const live=list.flatMap(c=>channels(c).filter(([k])=>mode==='all'||mode==='k'+k).map(([k,name])=>({c,k,name,a:catalogItem(c,k).art})))
  const featured=live[0]
  const c=featured?.c
  const top=heading('店铺试购','顾客视角　/　模拟渠道',shopBar())
  const filter=tabs([['all','所有渠道'],...B.stores.map((r,i)=>['k'+i,r[0]])],mode,'go:shop')
  const hero=featured?`<div class="ofStoreHero">
    <div><small>${featured.name}　/　${P.colors[c.d.tone][0]}</small>
     <h2>${e(featured.a.tagline)}</h2><p>${e(featured.a.title)}</p>${stockRoute(c,featured.k)}</div>
    <button type="button" data-of="go:${dest(c,featured.k)}" aria-label="查看${e(c.d.name)}">${A.drawing(c.d)}</button></div>`:''
  const options=live.map(({c,k,name,a})=>btn('go:'+dest(c,k),
   poster(c,a)+`<div>${tag(name,'sky')}${offer(c,k).promo?tag('限时','lime'):''}<b>${e(a.title)}</b>
    <div><strong>${money(offer(c,k).price)}</strong><small>可售 ${sum(sellable(c.production))} 件</small></div></div>`,'ofStoreCard')).join('')
  const none=list.length?empty('这个渠道暂时没有营业中的款批。',go('shop','所有渠道')):empty('没有可试购的款批。请完成上新审核和模拟回传。',actions(go('content','准备上新','main'),go('relay','查看回执')))
  return top+filter+hero+(options?`<div class="ofStoreCards">${options}</div>`:panel('',none))+actions(backToMerchant(),go('service','查看售后','flat'))
 }
 function availableProduct(c,k){
  P.must(c&&retail(c,k),'该渠道暂不可下单，请检查渠道上架和当前账期。')
  return catalogItem(c,k)
 }
 function item(){
  const c=selected()
  if(!c)return storefront()
  const list=channels(c)
  const k=list.find(([v])=>v===+U.path[2])?.[0]??list[0]?.[0]
  const top=heading(e(c.d.name),code(c)+'　/　顾客视角',shopBar())
  if(k==null)return top+rootHint(c,go('shop','查看其他商品'))
  const record=availableProduct(c,k),a=record.art,q=offer(c,k),free=sellable(c.production)
  const sel=free.findIndex(n=>n>0)
  const base=`<div class="ofDetailImage"><div class="ofCoverView">${poster(c,a)}</div>
   ${tabs([[0,'正面'],[1,'背面'],[2,'尺寸']],0,'angle:'+k)}</div>`
  const view=tabs(list,k,'go:shop:'+c.id)
  const choices=`<div class="ofSizes">${free.map((n,i)=>btn('inBag:'+i,`<b>${sizes[i]}</b><small>${n?'余 '+n:'售罄'}</small>`,'','aria-pressed="'+(i===sel)+'" '+(n?'':'disabled'))).join('')}</div>`
  const action=sel<0?hint('本批已售罄。试试同系列其他配色。'):form('buyItem:'+c.id+':'+k,
   `<input type="hidden" name="sku" value="${sel}">${choices}
   <div class="ofPickSize"></div>
   <div class="ofBuyNow">${number('购买数量','qty',1,'maxlength="3"')}<span></span></div>`+
   actions(btn('inquiry:'+c.id+':'+k,ico('support')+'咨询'),btn('addBag','加入购物袋'),'<button type="submit" class="ofBtn main">立即试购　→</button>'),'','buyItem')
  const alt=counters().filter(x=>x.id!==c.id&&x.d.code===c.d.code)
  return top+split(base,panel('',view+U.filmLink(c,k)+U.dealStrip(c,k)+`<div class="ofDetailText"><h3>${e(a.title)}</h3><b>${money(q.price)}</b><p>${e(a.body)}</p></div>`+
   title(P.colors[c.d.tone][0]+'　/　选尺码',btn('fitMe:'+c.id,'按成衣尺寸推荐 ↗','flat'))+action+
   hint('试购将按本页价格锁定本账套库存。出库、交付与售后可在订单详情接着办理。'))+
   (alt.length?panel('同款选项',alt.map(y=>row('go:shop:'+y.id,product(y),specLabel(y.d))).join('')):'')+
   U.publicVoice(c,k)+panel('规格 · cm',sizeTable(c.d),go('content:'+c.id,'商品资料 ↗','flat')),'equal ofShopping')
 }
 page('shop',item)
 command('angle',([k,i],el)=>{
  const c=selected(),a=availableProduct(c,+k).art
  one('.ofCoverView').innerHTML=i==='2'?shot(c,true,false,formBox()?asInt(read(formBox()).v('sku'))||0:1):poster(c,a,i==='1')
  for(const v of all('[data-of^="angle:"]'))v.setAttribute('aria-pressed',String(v===el))
 })
 command('inBag',([i])=>set(formBox(),{sku:+i}))
 watch('buyItem',(f,h)=>{
  const c=selected(),k=+h.dataset.submitOf.split(':')[2],pr=offer(c,k).price,sz=f.n('sku'),n=f.n('qty')
  const count=sellable(c.production)[sz],ok=B.int(n,1,Math.min(count,240))
  for(const el of all('[data-of^="inBag:"]',h))el.setAttribute('aria-pressed',String(el.dataset.of==='inBag:'+sz))
  one('.ofPickSize',h).innerHTML=hint(sizes[sz]+' 码　'+P.grade(c.d,sz).map((v,i)=>P.fields[i]+' '+v).join('　')+' cm')
  one('.ofBuyNow>span',h).innerHTML=ok?'小计　<b>'+money(n*pr)+'</b>':tag('限购 '+Math.min(count,240)+' 件','hot')
  if(one('[data-of^="angle:"][aria-pressed=true]')?.dataset.of.endsWith(':2'))one('.ofCoverView').innerHTML=shot(c,true,false,sz)
 })
 command('fitMe',([id])=>{
  const c=U.state.cards[id-1]
  pane('成衣尺寸对照',product(c)+hint('用一件常穿的同类衣服做参考。按胸围差、衣长差计算最接近的在售尺码。')+
   form('fitMe:'+id,grid(number('平铺胸围一周 · cm','chest',c.d.chest)+number('实测衣长 · cm','length',c.d.length))+
    select('预留宽松量','extra',[[0,'接近原衣服'],[4,'胸围再加 4 cm'],[8,'胸围再加 8 cm']],0)+
    '<div class="ofRecommend"></div>','选用推荐码','compareSize'),'本机选码助手　/　仅作尺寸对照')
 })
 function sizeMatch(f,c){
  const a=f.n('chest')+f.n('extra'),height=f.n('length')
  P.must(B.int(a,55,200)&&B.int(height,30,170),'请检查成衣的厘米数。')
  return sellable(c.production).map((n,i)=>{
   const [l,b]=P.grade(c.d,i)
   return {n,i,l,b,score:Math.abs(l-height)+Math.abs(b-a)*1.5}
  }).filter(x=>x.n>0).sort((x,y)=>x.score-y.score||y.b-x.b)
 }
 watch('compareSize',(f,h)=>{
  const c=selected(),dest=one('.ofRecommend',h)
  try{
   const arr=sizeMatch(f,c),top=arr[0]
   dest.innerHTML=top?title('最接近　'+sizes[top.i]+' 码',tag(top.n+' 件可售','sky'))+
    table(['尺码','胸围','衣长','余量'],arr.map(r=>[sizes[r.i],r.b,r.l,r.n]))+(top.score>10?hint('参考尺寸与现货差距较大，建议对照完整尺码表。',true):''):hint('已无现货。')
  }catch(e0){dest.innerHTML=hint(e(e0.message),true)}
 })
 submit('fitMe',f=>{
  const match=sizeMatch(f,selected())[0]
  P.must(match,'暂无现货。')
  dismiss();step('inBag',[match.i])
 })
 const getLine=(c,h)=>{
  const f=read(h),k=+h.dataset.submitOf.split(':')[2]
  availableProduct(c,k)
  const n=f.n('qty'),sku=f.n('sku')
  P.must(B.int(n,1,Math.min(sellable(c.production)[sku],240)),'请核对尺码、在售库存和购买数量。')
  return bagLine(c,k,sku,n)
 }
 command('addBag',()=>{
  const c=selected(),v=getLine(c,formBox()),all=bag(),prior=all.find(x=>matches(x,c,v.k,v.sku))
  if(prior){
   P.must(prior.r===v.r&&prior.price===v.price&&(prior.promo||0)===v.promo,'购物袋中上一版价格已变化，请先移除或确认新价。')
   prior.n+=v.n
  }else{
   P.must(all.length<320,'购物袋已满，请先结算或移除商品。')
   all.push(v)
  }
  P.must((prior?.n||v.n)<=240&&totalUnits(all,v)<=sellable(c.production)[v.sku],'合计数量超过可售量，请检查购物袋。')
  write(all)
  paint(true);step('bag')
 })
 function summarize(entries,first=0,mode=0){
  const s=U.state,groups=new Map()
  P.must(entries.length,'请先选择商品。')
  for(const v of entries){
   const c=s.cards[v.id-1],k=v.k,info=c.d.name+'（'+B.stores[k][0]+'）'
   P.must(retail(c,k),info+' 当前暂停接单。')
   P.must(v.r===offer(c,k).rev&&v.price===offer(c,k).price&&(v.promo||0)===offer(c,k).promo,info+' 已改版或调价，请重新确认商品。')
   const key=c.id+'/'+k
   if(!groups.has(key))groups.set(key,{c,talk:v.talk,data:{items:B.zero(),first,store:k,mode,cut:0,ads:0}})
   groups.get(key).data.items[v.sku]+=v.n
  }
  const next=structuredClone(s),rows=[]
  for(const {c,data,talk} of groups.values()){
   const price=offer(c,data.store)
   data.cut=price.cut;data.ads=price.ads*sum(data.items)
   const x=next.cards[c.id-1],q=B.quote(x.production,data)
   P.must(!q.issue,c.d.name+'　'+q.issue)
   const ref=O.unique(next)
   O.record(next,O.command(next,x.id,'custBuy',{...data,ref}))
   if(talk)O.record(next,O.command(next,x.id,'convert',{id:talk,order:x.refs.length}))
   rows.push({c,q,ref,id:x.refs.length})
  }
  return {rows,next,total:sum(rows.map(v=>v.q.n*v.q.price)),count:sum(rows.map(v=>v.q.n))}
 }
 let checkout=null
 U.onSwitch.push(()=>{tempBag={};checkout=null})
 function review(entries,fromBag){
  checkout={entries:structuredClone(entries),fromBag,origin:U.state}
  pane('确认试购',form('checkout',grid(select('模拟收货区域','first',['华东','华南'],0)+select('配送偏好','mode',B.mode,0))+
   '<div class="ofOrderCheck"></div>'+hint('同款同渠道合为一单。确认后在本机生成模拟订单并锁库，不涉及真实付款或收件信息。'),'模拟付款并下单','checkout'),'本机演练　/　按款批和渠道拆单','wide')
 }
 U.convertTalk=(c,t,n)=>{
  P.must(t.status==='answered'&&OfficeConsult.live(c,t),'商品展示或价格已更新，请重新选款。')
  P.must(B.int(n,1,Math.min(240,sellable(c.production)[t.sku])),'请核对可售数量。')
  review([{...bagLine(c,t.store,t.sku,n),talk:t.id}],false)
 }
 submit('buyItem',(f,_,h)=>review([getLine(selected(),h)],false))
 watch('checkout',(f,h)=>{
  const host=one('.ofOrderCheck',h)
  try{
   const {rows,total,count}=summarize(checkout.entries,f.n('first'),f.n('mode'))
   host.innerHTML=rows.map(({q,c})=>`<div class="ofOrderPreview">${product(c)}<div>${tag(B.stores[q.store][0])}${hint(q.boxes.map(p=>depots[p.at]+'　'+mix(p.lots)).join(' / '))}</div><b>${money(q.n*q.price)}</b></div>`).join('')+
    values([['订单',rows.length+' 单'],['件数',count],['合计',money(total),'lime']])
  }catch(err){host.innerHTML=hint(e(err.message),true)}
 })
 submit('checkout',f=>{
  P.must(checkout&&checkout.origin===U.state,'业务已发生变化，请重新确认购物袋。')
  const {next,rows}=summarize(checkout.entries,f.n('first'),f.n('mode')),source=checkout.fromBag
  const r=rows[0]
  U.accept(next,11,()=>{
   if(source)write([])
   checkout=null
   return rows.length>1?'orders:mine':'order:'+r.c.id+':'+r.id
  },'试购成功 · 已锁库 '+rows.length+' 单')
 })
 function openBag(){
  const entries=bag(),s=U.state,html=entries.map((v,i)=>{
   const c=s.cards[v.id-1],sale=retail(c,v.k),q=offer(c,v.k)
   const status=!sale?tag('已暂停','hot'):q.rev!==v.r||q.price!==v.price||(v.promo||0)!==q.promo?btn('adopt:'+i,'更新至 '+money(q.price),'warn'):tag('可售 '+sellable(c.production)[v.sku])
   return `<div class="ofCartLine"><div>${go(dest(c,v.k),product(c),'ofImageLink')}${status}</div>
     <div><span>${B.stores[v.k][0]}　${sizes[v.sku]} 码　${money(v.price)}</span>
     ${actions(btn('unit:'+i+':-1','−','','aria-label="减少一件" '+(v.n===1?'disabled':'')),'<b>'+v.n+'</b>',btn('unit:'+i+':1','＋','','aria-label="增加一件"'),btn('unit:'+i+':0','移除','flat'))}</div></div>`
  }).join('')
  const body=entries.length?html+values([['商品',bagCount()+' 件'],['暂计',money(sum(entries.map(v=>v.n*v.price)))]])+actions(btn('settle','确认订单 →','main'),go('shop','继续选款','flat'))+
    hint('加购不会提前锁库。购物袋仅保留在此浏览器标签页。'):empty('购物袋还是空的。',go('shop','去选款','main'))
  pane('购物袋',body,'试购　/　本地模拟')
 }
 command('bag',openBag)
 command('settle',()=>review(bag(),true))
 command('adopt',([i])=>{
  const all=bag(),v=all[i],c=U.state.cards[v.id-1]
  availableProduct(c,v.k)
  all[i]=bagLine(c,v.k,v.sku,v.n)
  write(all);openBag()
 })
 command('unit',([i,d])=>{
  const all=bag(),v=all[i]
  if(+d===0)all.splice(i,1)
  else{
   const c=U.state.cards[v.id-1]
   P.must(+d===-1&&v.n>1||+d===1&&v.n<240&&totalUnits(all,v)<sellable(c.production)[v.sku],'超过当前可售。')
   v.n+=+d
  }
  write(all);paint(true);openBag()
 })
 command('myPurchases',()=>{
  pane('我的订单',mine().map(({c,o,ref,label})=>row('go:order:'+c.id+':'+o.id,ref.ref+'　'+e(c.d.name),mix(o.items)+'　/　'+money(o.n*o.price),tag(label))).join('')||empty('暂无试购订单。',go('shop','去选购','main')),'顾客视角　/　试购记录')
 })
})()
