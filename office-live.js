(()=>{
 const U=OfficeUI,O=OfficeBook,D=OfficeData,P=OfficeProduct,B=SeasonBook
 const {one,all,money,sizes,e,btn,go,tag,hint,actions,values,split,panel,heading,select,row,empty,product,listProducts,csv,page,command,step,pane,ask,navigate,selected}=U
 const {noStyle}=U

 const L=OfficeBroadcast,V=OfficeMedia,Q=OfficeQuality
 const names=B.stores.map(r=>r[0])
 const available=c=>L.shops(c).length
 const pick=()=>selected()||U.state.cards.find(available)||U.state.cards.find(c=>c.shows.length)||U.state.cards[0]
 const home=c=>'live:'+c.id
 const result=(c,v)=>home(c)+':report:'+v.seq
 let playback
 U.onSwitch.push(()=>playback=null)
 const status=v=>v.omit?tag('跳过'):v.block?tag('拦截','hot'):v.ask?tag('待客服','sky'):tag('拟接单','lime')
 const lineup=v=>`<div class="ofGuest"><span>${P.pad(v.i+1)}　${v.name}</span><b>${e(v.note)}</b>${status(v)}</div>`
 function header(c){
  return heading('直播试卖','模拟来单　/　确认前不占库存',
   actions(listProducts('live',U.state.cards.filter(r=>r===c||available(r)||r.shows.length),c),go('promo:'+c.id,'渠道活动'),go('media:'+c.id,'短片 ↗','flat')))
 }
 function booths(c){
  return c.shows.length?panel('本款场次',c.shows.slice().reverse().map(v=>row('go:'+result(c,v),'D'+v.day+'　·　'+L.formats[v.scene],names[v.store]+' · '+v.links.length+' 条已接入','#'+v.seq)).join('')):''
 }
 const caption=v=>v.ask?'只是提问，不生成订单。':v.block?e(v.block):v.omit?'本条不接入。':names[playback.m.k]+' · 优先'+B.depots[v.first]+'　/　订单金额 '+money(playback.m.deal.price*v.qty)
 function preview(){
  const p=playback,m=p.m,target=one('.ofAirStage'),row=m.rows[p.i],current=Math.floor(p.i/2)%3
  if(!target)return
  if(p.frame!==current){
   p.frame=current
   one('.ofOnScreen',target).innerHTML=OfficeReel.art(m.c,p.film,current)
  }
  one('.ofAirCaption',target).innerHTML=`<small>讲解提示　/　${P.pad(current+1)}</small><b>${e(p.notes[Math.floor(p.i/2)%p.notes.length])}</b>`
  one('.ofAirInbox',target).innerHTML=m.rows.slice(Math.max(0,p.i-3),p.i+1).reverse().map(lineup).join('')
  one('.ofAirStock',target).innerHTML=row.stock.map((v,i)=>{
   const max=p.stock[i],w=max?100*v/max:0
   return `<div><span>${sizes[i]}</span><b>${v} <small>/ ${max}</small></b><i style="width:${w}%"></i></div>`
  }).join('')
  one('.ofOnStats',target).innerHTML=values([['拟接件数',row.sold+' 件'],['拟接金额',money(row.amount),'lime'],['需回复',row.messages+' 条'],['活动剩余',row.remain==null?'常规价':row.remain+' 件']])
  one('.ofAirMark',target).innerHTML=hint(caption(row),!!row.block)
  const input=one('[name=point]',target)
  input.value=p.i
  one('.ofAirTime',target).textContent=P.pad(p.i+1)+' / '+P.pad(m.total)
  const button=one('[data-of=liveToggle]',target)
  button.textContent=p.playing?'暂停':p.i+1===m.total?'重播':'继续'
  button.setAttribute('aria-pressed',String(p.playing))
  target.classList.toggle('running',p.playing)
  p.clock?.sync()
 }
 function fixture(c){
  const s=U.state,stores=L.shops(c)
  if(!stores.length)return panel('',empty('没有可试卖的在售渠道。请核对上架、质量暂停和账期。',actions(go(D.link(c),'查看本批 →','main'),go('orders','在售订单'))))+booths(c)
  const k=stores.some(x=>x[0]===+U.path[2])?+U.path[2]:stores.find(x=>x[0]===1)?.[0]??stores[0][0]
  const scene=B.int(+U.path[3],0,2)?+U.path[3]:0
  const on=V.present(c,k),notes=L.script(c,k),art=U.catalogItem(c,k).art
  const film=on?.film||{ratio:2,frames:[{back:false,zoom:96,x:0,y:0,look:art.look,caption:art.title},{back:false,zoom:137,x:0,y:14,look:art.look,caption:art.tagline},{back:true,zoom:98,x:0,y:0,look:art.look,caption:notes[2]}]}
  const m=L.preview(s,c,k,scene,[8,16,12][scene])
  const calm=reduced.matches||!!document.querySelector('[data-calm="true"]')
  playback={m,notes,film,stock:Q.available(c),i:calm?m.total-1:0,frame:-1,playing:!calm,omit:[]}
  const price=m.deal.price,hasDeal=m.deal.offer
  const top=`<div class="ofAirSetup">${product(c)}${actions(select('渠道','channel',stores,k,'data-air-config'),select('来单节奏','scene',L.formats,scene,'data-air-config'))}</div>`
  const feed=`<div class="ofAirStage"><div class="ofScreenGlass">
    <div class="ofOnScreen"></div><div class="ofSimMark"><i></i> 本机试播</div>
    <div class="ofAirCaption"></div>
   </div><section class="ofAirSide">
    <div class="ofAirPrice"><span>${names[k]}　/　${hasDeal?e(hasDeal.name):'常规价'}</span><b>${money(price)}</b></div>
    <div class="ofAirStock"></div><div class="ofOnStats"></div>
    <div class="ofAirControl">${btn('liveToggle','暂停')}<input aria-label="拖动模拟消息进度" type="range" name="point" min="0" max="${m.total-1}" step="1" value="0"><b class="ofAirTime"></b>${btn('liveEnd','看全部','flat')}</div>
    <div class="ofAirInbox"></div><div class="ofAirMark"></div>
    ${actions(btn('liveCheck','核对 '+m.total+' 条模拟消息 →','main'),go('shop:'+c.id+':'+k,'看店铺 ↗','flat'))}
   </section></div>`
  return top+feed+hint((on?'正在使用该渠道已展播的短片 F'+on.id+'。':'使用本渠道已上架资料生成试播画面。')+'库存与限额仅做预演。确认后才生成试购订单和顾客咨询。')+booths(c)
 }
 function mount(){
  const p=playback,stage=one('.ofAirStage')
  if(!p||!stage)return
  for(const el of all('[data-air-config]'))el.addEventListener('change',()=>{
   navigate(home(p.m.c)+':'+one('select[name=channel]').value+':'+one('select[name=scene]').value,true)
  })
  one('[name=point]',stage).addEventListener('input',evt=>{p.playing=false;p.i=Number(evt.target.value);preview()})
  preview()
  p.clock=U.playbackClock(stage,()=>p.playing,()=>{
   p.i=(p.i+1)%p.m.total
   preview()
  },{interval:2150})
  return ()=>{p.clock.dispose();if(playback===p)playback=null}
 }
 command('liveEnd',()=>{playback.playing=false;playback.i=playback.m.total-1;preview()})
 command('liveToggle',()=>{const p=playback;p.playing=!p.playing;if(p.playing&&p.i+1===p.m.total)p.i=0;preview()})
 const summary=m=>values([['可接订单',m.selected.length-m.messages+' 笔'],['合计',m.sold+' 件'],['订单金额',money(m.amount)],['待答复',m.messages+' 条']])
 function verify(focus){
  const p=playback,{m}=p
  const lines=m.rows.map(v=>`<button type="button" class="ofAirLine" data-of="livePick:${v.i}" aria-pressed="${!v.omit}">
   <span>${v.omit?'＋':'✓'}</span><span><b>${P.pad(v.i+1)}　${v.name}　${e(v.note)}</b><small>${v.omit?'点击重新加入预演':caption(v)}</small></span>${status(v)}</button>`).join('')
  const host=pane('核对拟接入的消息',summary(m)+hint('可点选消息排除或重新加入。按照来单顺序重新分配库存，活动额度用完后不自动提价。')+
   actions(btn('liveCommit','接入 '+m.selected.length+' 条 →','main',m.selected.length?'':'disabled'),btn('liveAll','恢复全部','flat'))+lines,'本机试卖　/　不连接直播平台','wide')
  if(focus!=null)one('[data-of="livePick:'+focus+'"]',host)?.focus()
 }
 command('liveCheck',()=>{step('liveEnd');verify()})
 function choose(i){
  const p=playback,{m}=p
  if(i==null)p.omit=[]
  else if(p.omit.includes(i))p.omit=p.omit.filter(k=>k!==i)
  else p.omit.push(i)
  p.m=L.preview(m.s,m.c,m.k,m.scene,m.total,p.omit);preview();verify(i)
 }
 command('liveAll',()=>choose())
 command('livePick',([i])=>choose(+i))
 command('liveCommit',()=>{
  const {m}=playback
  P.must(U.state===m.s,'库存已更新，请重新核对。')
  ask('接入这些模拟消息？',summary(m)+hint('新订单将锁定库存并占用活动名额，顾客提问将进入客服待办。未选和被拦截的消息跳过。'),'确认接入',()=>{
   P.must(U.state===m.s,'请重新核对库存与渠道。')
   const next=L.commit(m),target=next.cards[m.c.id-1]
   U.accept(next,4,result(target,target.shows.at(-1)),'已接入试卖记录。')
  })
 })
 function sales(c,v){
  const people=L.inbox(c,v.start,v.scene,v.total)
  return v.links.map(({id,i,ask})=>{
   const a=people[i],o=c.production.orders[id-1],lead=c.leads[id-1]
   return ask?{url:'consult:'+c.id+':'+id,title:a.name+'　/　'+lead.ref,txt:a.note,status:OfficeConsult.names[lead.status],type:'咨询',n:0,gross:0,ask}:
    {url:'order:'+c.id+':'+id,title:a.name+'　/　'+O.refOf(c,id),txt:B.mix(o.items)+'　'+money(o.price*o.n),status:D.orderStatus(c,o),
    type:'订单',n:o.n,gross:o.price*o.n,ask,void:o.status==='void',closed:o.status==='done'}
  })
 }
 function tracking(c,v){
  const rows=sales(c,v)
  const moving=rows.filter(x=>!x.ask&&!x.void)
  return heroStats(c,v,moving)+split(panel('进入拣货',rows.filter(x=>!x.ask).map(r=>row('go:'+r.url,e(r.title),e(r.txt),tag(e(r.status)))).join('')||empty('没有生成试购订单。'),go('wave','拣货波次 →','flat')),
   panel('待答与跟进',rows.filter(x=>x.ask).map(r=>row('go:'+r.url,e(r.title),e(r.txt),tag(e(r.status),'sky'))).join('')||empty('本场没有转入咨询。'),go('consult:'+c.id,'客服台 ↗','flat')),'equal')+
   booths(c)
 }
 function heroStats(c,v,moving){
  return panel(L.formats[v.scene]+'　·　'+names[v.store],product(c)+
   values([['有效订单',moving.length+' 笔'],['已结订单',moving.filter(x=>x.closed).length+' 笔'],['下单件数',B.sum(moving.map(x=>x.n))+' 件'],['下单金额',money(B.sum(moving.map(x=>x.gross))),'lime']])+
   hint('按当前订单状态计算，剔除撤单，未扣售后退款。净销请看结账复盘。')+
   actions(go(home(c)+':'+v.store,'再试一场 →','main'),btn('proof:'+v.seq,'原凭证 ↗','flat'),btn('liveCSV:'+c.id+':'+v.seq,'导出记录 ↓','flat')),tag('D'+v.day+' · #'+v.seq))
 }
 command('liveCSV',([id,n])=>{
  const c=U.state.cards[id-1],v=c.shows.find(x=>x.seq===+n)
  csv('模拟试卖-'+v.seq,[['场次','渠道','消息','类型','内容','当前状态','下单件数','下单金额 元'],...sales(c,v).map(x=>[v.seq,names[v.store],x.title,x.type,x.txt,x.status,x.n,x.gross/100])])
 })
 page('live',()=>{
  const c=pick()
  if(!c)return noStyle()
  const v=U.path[2]==='report'&&(c.shows.find(s=>s.seq===+U.path[3])||c.shows.at(-1))
  return header(c)+(v?tracking(c,v):fixture(c))
 },mount)
})()
