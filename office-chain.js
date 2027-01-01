// A live map of one batch. The animation only reads the book. Selecting a
// stage stops the tour and leaves the operator in control of the next action.
;(()=>{
 const U=OfficeUI,P=OfficeProduct,D=OfficeData,O=OfficeBook,B=SeasonBook
 const {e,one,all,btn,go,tag,hint,actions,values,row,empty,heading,panel,split,money}=U
 const labels=['企划封样','备料验布','生产交付','渠道销售','服务改进','结算复盘']
 const verbs=['商品企划 · 设计版房','采购 · 生产质检','生产计划 · 仓配','渠道运营 · 仓配','售后 · 商品企划','出纳 · 财务复核']
 const groups=[
  'design revision season styles budget new','supply supplier recovery standards',
  'plan making floor remnant stock balance trace','content shop live media promo orders group order ship wave tracking relay meeting exit',
  'voice consult service cause retail','books cash review memory horizon'
 ]
 const tags=groups.map(g=>new Set(g.split(' ')))
 const group=t=>t.to.startsWith('making:')&&t.to.endsWith(':cloth')?1:tags.findIndex(a=>a.has(t.to.split(':')[0]))
 const code=c=>P.key(c)+'　V'+c.rev
 const batch=()=>U.selected()||U.state.cards[0]
 const serviceCount=c=>c.production?.orders.filter(o=>o.claim||O.hasCase(c,o.id)).length||0
 const routes=(s,c,z)=>{
  const t=c.production,p=c.purchase,done=!!t,id=c.id,cut=c.room?.ties?.length||0
  const material=p?OfficeMaking.rollList(s,c).length:0
  const lines=OfficeRecovery.sources(s,c),missing=lines.filter(v=>!v.existing)
  const passed=c.proofs.at(-1)?.state==='ok'
  const active=!!t&&B.stores.some((_,i)=>O.catalog(c,i))
  const live=s.meetings.filter(m=>m.card===id&&!m.closed&&!m.replaced&&!m.reject)
  const refunds=serviceCount(c),outsourced=OfficeMaking.pending(c)
  const r=OfficeStandards.active(s,c),task=D.card(c)
  const sku=(key,label,detail,open=true,withId=true)=>open?[key+(withId?':'+id:''),label,detail]:null
  const global=(key,label,detail)=>sku(key,label,detail,true,false)
  const target=sku(task[0],task[2],O.roles[task[1]])
  const choices=[
   [sku('design','款式与实测',c.sealed?'封样 V'+c.rev:'待封样'),
    sku('revision','封样变更',c.retired?'已换版':'核对影响',c.sealed||c.retired),
    global('season','上市波段','组合选款'),global('budget','品类采购预算','公司额度')],
   [sku('supply','采购委托',p?p.vendor.name:'选厂核价',c.sealed&&!c.retired||p),
    sku('supplier','工厂协同',c.po?'核对发货':'确认交期',p),
    global('making:'+id+':cloth','逐卷验布',(c.bolts?.length||0)+' / '+material+' 卷'),
    sku('standards','验收标准',OfficeStandards.ref(r),p),
    sku('recovery','供货差异与索赔',missing.length?'待核 '+missing.length+' 项':lines.length+' 项记录',p)],
   [sku('making','工序与产能',c.pace?'日产 '+c.pace.cap+' 件':'核对工时',p),
    sku('plan','生产排期',c.plan?'D'+c.plan.end+' 完工':'查班组',p),
    sku('floor','扎单与外发',outsourced?'待收 '+outsourced+' 件':cut+' 扎',p),
    sku('remnant','裁床实耗','逐卷点收余布',c.room),
    sku('stock','分仓库存','可售 '+z.free+' 件',done),sku('trace','异常追溯',OfficeQuality.active(c)?'质量暂停':'原料流向',done)],
   [sku('content','渠道上新',active?'在售':passed?'已校对':'核对素材',c.sealed),
    sku('traffic','素材复盘',OfficeAttribution.all(c).filter(x=>!x.undo).length+' 份投放记录',done),
    sku('meeting','产销决策',live.length?'在办 '+live.length+' 单':'推演备货',done),
    sku('shop','店铺试购','咨询与选码',active),sku('orders','订单及发运',z.orders+' 笔订单',done),
    c.groupHold?global(OfficeGroup.route(OfficeGroup.find(s,c.groupHold)),'团体专批','查看交付'):global('group','团体订货','批版与分批发货'),sku('exit','季末处置','调仓与折价',done&&!c.groupHold)],
   [sku('consult','售前咨询',c.leads.length+' 条',done),sku('retail','门店试穿',OfficeRetail.list(c).length+' 次',OfficeRetail.available(c)||c.visits),
    sku('service','售后原单',refunds+' 笔在办',done),sku('cause','退换追因','核对尺码与贡献',done),
    sku('voice','评价改版',c.voice.length+' 条评价',done),
    sku('exit','退件整修与复售',z.hold+' 件待检',z.hold>0)],
   [sku('cash','收付原单',money(z.cash),done||c.lossCases),global('horizon','现金预测','公司 13 周'),
    sku('books','盘点与结账',t?.closed?'已封存':'核对差异',done),
    global('memory','活动复盘与复用','查接单偏差'),global('control','经营异常','按款批归集')]
  ]
  if(!p)choices[1]=choices[1].filter(v=>v&&v[0].startsWith('supply:'))
  return choices.map(items=>{
   const visible=items.filter(Boolean)
   return visible.length?visible:[target]
  })
 }
 function view(c){
  const s=U.state,z=D.totals([c]),t=c.production,ts=U.pendingTasks(s).filter(v=>v.card===c)
  const free=OfficeQuality.active(c)?'暂停可售':c.groupHold?'团体专批':z.free+' 件可售'
  const returns=serviceCount(c),locked=z.locked
  const totals=[c.retired?'旧版留档':c.sealed?'已封样 · V'+c.rev:P.stages[c.stage],
   !c.purchase?'待委托':!P.isReady(c)?'待补 '+P.short(c).filter(Boolean).length+' 项':OfficeMaking.dueRolls(s,c).length?'主料待验':'已齐套',
   !c.purchase?'待排产':t?free:'已报 '+P.packed(c)+' / '+P.qty(c),
   t?z.orders+' 单 · '+locked+' 件锁库':'待入库',t?returns?'售后 '+returns+' 笔':c.voice.length+' 条评价':'待售出',
   z.receivable?'待收 '+money(z.receivable):z.payable?'待付 '+money(z.payable):z.sales?'已结 '+money(z.net):'暂无未结款']
  const options=routes(s,c,z)
  const evidence=s.rows.filter(v=>v.id===c.id).reverse()
  const current=ts.map(group).find(i=>i>=0)??[0,1,2,2,3,3,4,5][D.phase(c)]
  const scopes=labels.map((label,i)=>{
   const tasks=ts.filter(v=>group(v)===i),links=options[i]
   const item=tasks[0]
   return {label,i,tasks,links,summary:totals[i],urgent:tasks.some(v=>v.urgent),line:item?O.roles[item.who]+'　/　'+item.title:links[0][1]+'　/　'+links[0][2]}
  })
  return {c,z,current,scopes,ts,evidence}
 }
 function map(m,fixed){
  const {c,scopes,current}=m,d=c.d
  const anchor=P.baseDesign(),photo=c.rev===1&&['code','shape','tone','neck','front','pattern','fabric',...P.axes].every(k=>d[k]===anchor[k])
  const paths=scopes.map(({i})=>{
   const y=[62,180,298][i%3]
   return 'M500 180 C'+(i<3?'383 180 405 ':'617 180 595 ')+y+' '+(i<3?'230 ':'770 ')+y
  })
  const wire='<svg class="ochWire" viewBox="0 0 1000 360" preserveAspectRatio="none" aria-hidden="true">'+
   '<defs><linearGradient id="ochRay" gradientUnits="userSpaceOnUse"><stop stop-color="#ecfa20" stop-opacity="0"/><stop offset=".68" stop-color="#ecfa20" stop-opacity=".54"/><stop offset=".96" stop-color="#feffac"/><stop offset="1" stop-color="#feffac" stop-opacity="0"/></linearGradient></defs>'+
   paths.map(d=>'<path d="'+d+'"/>').join('')+'<path class="ochPulse" stroke="url(#ochRay)"/></svg>'
  const node=scopes.map(({label,i,summary,tasks,urgent})=>'<button type="button" data-of="chainStage:'+i+'" class="ochNode '+(i===current?'on':'')+'" style="--lane:'+(i%3)+';--side:'+(i<3?0:1)+'" aria-pressed="'+(i===fixed)+'">'+
    '<span><small>0'+(i+1)+'</small>'+label+'</span><b>'+e(summary)+'</b>'+(tasks.length?'<i class="'+(urgent?'urgent':'')+'">'+tasks.length+'</i>':'')+'</button>').join('')
  const model=photo?'<div class="ochModel" role="img" aria-label="云纹外套封样"></div>':OfficeArt.drawing(d)
  return '<div class="ochScape"><div class="ochMap'+(photo?'':' drawn')+'">'+wire+'<div class="ochLook">'+model+'</div>'+node+'</div>'+
   '<div class="ochNote"><b>'+code(c)+'</b><span>'+e(scopes[current].line)+'</span></div></div>'
 }
 function detail(m,index){
  const {c,ts,evidence}=m,a=m.scopes[index]
  const list=a?a.tasks:ts,events=evidence.slice(0,4)
  const jobs=list.slice(0,5).map(v=>row('go:'+v.to,e(v.title),O.roles[v.who]+'　·　'+e(v.detail||''),v.late?tag('逾期 '+v.late+' 天','warm'):v.until?'D'+v.until:'办理',v.urgent?'on':'')).join('')
  const left=panel(a?verbs[index]:'本批待办',jobs||hint('该环节当前没有待办。可核对业务依据或进入相邻环节。'),
   a?btn('chainAll','全部环节','flat'):go('todo','全司待办 ↗','flat'))
  const links=a?a.links.map(([to,n,h])=>row('go:'+to,n,'',e(h))).join(''):events.map(v=>row('proof:'+v.seq,e(v.label),e(v.detail),'#'+v.seq)).join('')
  return split(left,panel(a?a.label+' · 原单与工具':'最近凭证',links,a?tag(a.summary):go('log:'+c.id,'全部凭证 ↗','flat')),'equal')
 }
 let mounted
 function render(){
  const s=U.state,c=batch()
  if(!c)return heading('一款全景')+empty('建立第一款后，可跟踪六个环节的进展。',actions(go('new','建立首款','main'),go('scenario','选择情境')))
  const m=view(c),{z}=m
  const selected=+U.path[2]
  const fixed=B.int(selected,0,5)?selected:-1
  if(fixed>=0)m.current=fixed
  mounted=m
  return heading(e(c.d.name)+' · '+P.colors[c.d.tone][0],code(c)+'　/　'+D.status(c),actions(U.listProducts('chain',s.cards,c),go(D.link(c),D.card(c)[2]+' →','main')))+
   map(m,fixed)+'<div class="ochDetail">'+detail(m,fixed)+'</div>'+
   panel('本批经营结果',values([['已结净销',money(z.net)],['已结贡献',money(z.contribution),z.contribution>=0?'lime':'warm'],['库存货值',money(z.value)],['净现金',money(z.cash)]]),go('daily','经营日报 ↗','flat'))
 }
 function mount(){
  const m=mounted,map=one('.ochMap')
  if(!map||!m)return
  const nodes=all('.ochNode',map),text=one('.ochNote span'),tracks=all('.ochWire path:not(.ochPulse)',map),beam=one('.ochPulse',map),ray=one('#ochRay',map)
  const reduce=matchMedia('(prefers-reduced-motion:reduce)')
  let selected=!!m.scopes[+U.path[2]],elapsed=0
  function focus(i){
   nodes[m.current].classList.remove('on')
   nodes[i].classList.add('on')
   m.current=i
   text.textContent=m.scopes[i].line
  }
  const clock=U.playbackClock(map,()=>!selected&&!reduce.matches&&!document.documentElement.hasAttribute('data-calm'),dt=>{
   elapsed+=dt
   if(elapsed<2700)return
   const next=(m.current+1)%nodes.length
   const pos=Math.min(1,(elapsed-2700)/980),sign=next<3?-1:1,x=500+sign*(pos*half)
   if(beam.getAttribute('d')!==tracks[next].getAttribute('d')){
    beam.setAttribute('d',tracks[next].getAttribute('d'))
    beam.style.opacity='1'
   }
   ray.setAttribute('x1',x-sign*144)
   ray.setAttribute('x2',x+sign*4)
   if(pos===1){
    elapsed=0
    focus(next)
    beam.style.opacity='0'
   }
  },{minFrame:40})
  let half=270
  const resize=new ResizeObserver(()=>{
   const box=map.getBoundingClientRect(),node=nodes[0].getBoundingClientRect()
   if(box.width)half=500-(node.right-box.left)*1000/box.width
  })
  resize.observe(map)
  const watch=new MutationObserver(clock.sync)
  watch.observe(document.documentElement,{attributes:true,attributeFilter:['data-calm']})
  reduce.addEventListener('change',clock.sync)
  m.set=i=>{
   selected=i>=0;elapsed=0;beam.style.opacity='0';beam.removeAttribute('d')
   U.viewParams(m.c.id,...(selected?[i]:[]))
   nodes.forEach((el,j)=>el.setAttribute('aria-pressed',String(i===j)))
   if(selected)focus(i)
   one('.ochDetail').innerHTML=detail(m,i)
   clock.sync()
   if(U.small()&&selected)one('.ochNote').scrollIntoView({block:'start',behavior:'instant'})
   else if(!selected)nodes[m.current].focus({preventScroll:true})
  }
  return ()=>{resize.disconnect();watch.disconnect();reduce.removeEventListener('change',clock.sync);clock.dispose();mounted=null}
 }
 U.command('chainStage',([i])=>mounted.set(+i))
 U.command('chainAll',()=>mounted.set(-1))
 U.page('chain',render,mount)
})()
