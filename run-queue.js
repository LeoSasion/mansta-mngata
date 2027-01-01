// Derive work from the current receipts. Reading a queue never consumes a task.
const RunQueue=(()=>{
 const {btn,actions,mount,csv}=PilotUI
 const {money,sizes}=OrderBook
 const lanes=['企划供应','生产品质','渠道履约','财务经营']
 const orderTeam={
  reserved:'仓库拣货',packed:'仓储物流',frozen:'订单运营',moving:'物流跟踪',intercept:'物流拦截',
  delivered:'客服签收',returning:'退件仓',review:'售后主管',correction:'售后复核',pending:'退款会计',
  replacement:'换货跟踪',statement:'结算会计',gap:'结算会计'
 }
 const orderHint={
  reserved:'核对款色码与实拣数',packed:'选择配送，复核出库',frozen:'核对恢复条件',moving:'查签收或申请拦截',intercept:'按原运单回查',
  delivered:'核对售后或转结算',returning:'区分可再售与隔离',review:'通过或退回修正',correction:'复查后重提',pending:'查原申请，禁止重复退',
  replacement:'核对换出件签收',statement:'核对净结款',gap:'复查费用与差额'
 }
 function collect({lot,follows,stage,canSell,proposal,pending,missing}){
  const items=[],t=OrderDesk.snapshot(),po=SupplyDesk.snapshot()
  function add(k,lane,owner,subject,status,next,risk=false){
   items.push({k,lane,owner,subject,status,next,risk})
  }
  if(stage.i<2){
   add('next',0,stage.i===1?'版房与视觉':lot.status==='applied'?'经营审批':'商品企划',stage.i===1?'封样 V3':'首批 240 件',stage.text,stage.action,lot.status==='rework')
   return items
  }
  if(!po.issued)add('po',0,['计划采购','采购审批','来料验收','仓库发料'][po.step],'PO · YW01-01',
   SupplyDesk.status(),po.step===2?'现料可做 '+po.sets+' / 180 件':'核对三项物料与单价',po.step===2&&po.sets<180)
  if(po.step===4)add('po-bill',3,'采购会计','PO · YW01-01','未核账','验收应付 '+money(po.ordered*100))
  if(po.issued&&!batch.planned)add('schedule',0,'生产计划','排程 · 180 件','等待签排','核对产能与预算')
  else if(po.issued&&!lot.ready){
   if(lot.step===4){
    for(const [i,l] of lot.lines.entries()){
     const held=l.bad-l.fixed
     if(l.done===60&&!held)continue
     add('line:'+i,1,held?'品质组':l.team,l.name+' · D'+l.day,held?'隔离 '+held+' 件':'待报工 '+(60-l.done)+' 件',
      held?'先修正再复检':'已报 '+l.done+' / 60 件',!!held)
    }
   }else{
    const who=['车间主管','裁床','工艺组','缝制组','','品质组','成品仓']
    const why=['核对排程并派工','核对缸号与裁片数','领高与扣位实测','停线，纠正后复测','','核对待修件数','签收后开放库存']
    add('factory',1,who[lot.step],'MO · YW01-01',RunBook.plans[lot.step],why[lot.step],lot.step===3)
   }
  }
  if(lot.ready){
   if(Ops.s.hold)add('qc',1,'品质复检','首批 · 01','隔离 '+Ops.s.hold+' 件','按件核对扣位',true)
   if(t.fresh.length)add('release',1,'成品仓','复检通过','待补录 '+t.fresh.length+' 件',t.fresh.join(' / ')+' 码')
   t.rows.forEach((r,i)=>{
    if(r.blocked||r.audit==='review')add('bin:'+i,2,'仓库盘点',r.name+' 码 · 库位',r.audit==='review'?'待复核':'盘点差异',
     r.frozen?'冻结 '+r.frozen+' 件':'核对实点与隔离',r.blocked)
   })
  }
  if(!canSell&&(!t.done||pending)){
   const last=proposal.at(-1),returned=last?.status==='rejected'
   const title=pending?'待查渠道回执':returned?'退回补证':missing?'核对'+missing[0]:'待送审'
   if(pending||returned||!missing||missing[3]==='price')add('publish',2,'渠道运营',last?'LS-'+last.id:'上架包',title,
    pending?'按原申请查看结果':returned?'补附报告与封样':'核对图文、价格与库存',!!pending||returned)
   else if(missing[3]==='ledger'&&lot.ready)add('ledger',2,'库存管理','上架包','可售量不足','核对库存与盘点',true)
  }
  if(!canSell&&!pending&&!t.done){
   if(!Studio.draft.verified)add('doc',2,'商品资料','检测报告 · P.03','成分未核','核对羊毛与聚酯比例')
   if(!batch.photo)add('photo',2,'视觉内容','商品主图','待选图','确定场景、比例与视角')
   if(Studio.draft.verified&&missing?.[3]==='copy')add('copy',2,'内容审核','详情文案','待核稿','核对卖点与证据')
  }
  if(canSell&&!t.done&&!t.live&&t.available)add('orders',2,'店铺运营','首笔成交','可售 '+t.available+' 件','按本轮上架价接单')
  for(const o of t.orders){
   if(o.open){
    const key=o.state,held=t.rows[o.sku].blocked
    const stop=held&&['reserved','packed'].includes(key)
    add('sale:'+o.id,['pending','gap','statement'].includes(key)?3:2,orderTeam[key],o.ref,o.action,
     sizes[o.sku]+' × '+o.n+' · '+(stop?'先复盘该码':orderHint[key]),stop||['frozen','gap','pending','intercept','correction'].includes(key))
   }else if(o.state==='closed'&&o.held)add('repair:'+o.id,1,'退件仓',o.ref,'隔离 '+o.held+' 件','返修复检或核实报损',true)
  }
  for(const r of ReviewDesk.progress()){
   if(!r.sale||r.step===4)continue
   add('feedback:'+r.id,1,['品质复核','工单调度',r.team,'运营验收'][r.step],r.no,r.title,['核对反馈','派发处理','复测并提交','验收结果'][r.step])
  }
  for(const d of CashDesk.summary().docs){
   if(!d.left)continue
   const v=d.pending
   add('cash:'+d.ref,3,v?.status==='review'?'财务主管':'出纳',v?.serial||d.ref,
    v?.status==='unknown'?'原号回查':v?.status==='checking'?'等待回执':v?'复核流水':d.sign>0?'登记收款':'登记付款',
    (d.sign>0?'收 ':'付 ')+money(v?.amount??d.left)+' · '+d.party,v?.status==='unknown')
  }
  if(stage.i===8&&!items.length)add('next',3,'经营复盘','YW-01 · 首批',stage.text,stage.action)
  for(const f of follows)add('follow:'+f.i,f.lane,f.team,f.ref,f.label,f.next||'查看方案执行结果',!!f.risk)
  return items
 }
 function view(items,run,open){
  const {restore}=run,esc=Studio.safe
  const mx=items.filter(x=>x.source),joint=mx.length>0
  const critical=items.filter(x=>x.risk).length
  const lanesHtml=lanes.map((title,i)=>`<button data-pilot="lane:${i}" type="button"><span>${title}</span>
    <b></b><i></i></button>`).join('')
  const ordered=items.slice().sort((a,b)=>Number(b.risk)-Number(a.risk))
  const caption=item=>item.source?'协作 · '+item.source:'整款'
  const sources=joint?`<div class="rnOrigins" role="group" aria-label="待办来源">
    ${btn('from:both','全部来源')}
    ${btn('from:run','整款 '+(items.length-mx.length))}
    ${btn('from:mx','协作 '+mx.length)}
   </div>`:''
  const ui=mount(`<div class="rnInbox">
    ${run.title('岗位待办　/　'+run.prefix,'并行工作台',items.length?btn('csv','导出待办 ↓'):'')}
    <div class="rnLanes">${lanesHtml}</div>
    <div class="rnScopes">${sources}${btn('all','全部 '+items.length)}${critical?btn('risk','优先核对 '+critical):''}
     ${items.length?'<input type="search" aria-label="查找待办" placeholder="搜单号、岗位、经办人" autocomplete="off">':''}
     <span aria-live="polite"></span></div>
    <div class="rnJobs">${ordered.map((row,idx)=>
     `<button type="button" data-pilot="job:${idx}" class="${row.risk?'risk':''}" data-lane="${row.lane}" data-source="${row.source?'mx':'run'}">
       <span><i></i>${esc(row.owner)}</span><b>${joint?`<u>${caption(row)}</u>`:''}${esc(row.subject)}</b><strong>${esc(row.status)}</strong><small>${esc(row.next)}</small><em>↗</em>
      </button>`).join('')}</div>
    <div class="rnMiss" hidden>暂无匹配待办　${btn('clear','清除筛选')}</div>
    ${!items.length?`<div class="rnWide"><h3>本轮已收齐</h3>
     ${actions(btn('report','查看复盘 →',true)+btn('orders','接下一单'))}</div>`:''}
    <div class="odFooter"><span>${joint?'整款与当前练习分别记账。':'只列当前可处理的单据 · 未接入真实店铺'}</span>${btn('log','交接记录 ↗')+btn('hub','整款进度 ↗')}</div>
   </div>`,key=>{
    if(key==='csv')return csv('岗位待办-'+run.prefix,[['环节','岗位','单据','当前状态','下一步',...(joint?['来源']:[])],
     ...shown.map(row=>[lanes[row.lane],row.owner,row.subject,row.status,row.next,...(joint?[caption(row)]:[])])])
    if(key==='clear'){query.value='';source='both';filter('all');query.focus();return}
    if(key.startsWith('from:')){source=key.slice(5);return filter('all')}
    if(key==='all'||key==='risk'||key.startsWith('lane:'))return filter(scope===key?'all':key)
    if(key.startsWith('job:')){
     const row=ordered[+key.slice(4)]
     if(shown.includes(row))return open(row.k,{scope,source,term:query.value,scroll:scroll.scrollTop,k:row.k,scene:row.scene})
     return
    }
    open(key)
   })
  let scope='all',shown=[],source='both'
  const get=sel=>ui.root.querySelector(sel),scroll=get('.rnJobs'),query=get('.rnScopes input')
  const buttons=scroll.querySelectorAll('button')
  const match=(x,terms)=>terms.every(v=>[x.owner,x.subject,x.status,x.next,x.keywords,caption(x)].join(' ').toLowerCase().includes(v))
  function filter(which){
   const terms=(query?.value||'').trim().toLowerCase().split(/\s+/)
   const pool=ordered.filter(x=>(source==='both'||(source==='mx')===!!x.source)&&match(x,terms))
   const high=pool.filter(x=>x.risk).length
   scope=which
   shown=pool.filter(x=>scope==='all'||scope==='risk'&&x.risk||'lane:'+x.lane===scope)
   const visible=new Set(shown)
   buttons.forEach((node,i)=>node.hidden=!visible.has(ordered[i]))
   ui.root.querySelectorAll('.rnLanes button').forEach((button,i)=>{
    const n=pool.filter(x=>x.lane===i).length
    button.disabled=!n&&scope!=='lane:'+i
    button.querySelector('b').textContent=n
    button.querySelector('i').style.setProperty('--width',n*100/Math.max(1,pool.length)+'%')
   })
   get('[data-pilot="all"]').textContent='全部 '+pool.length
   if(critical)get('[data-pilot="risk"]').textContent='优先核对 '+high
   ui.root.querySelectorAll('.rnLanes button,.rnScopes button').forEach(b=>b.setAttribute('aria-pressed',b.dataset.pilot===scope||b.dataset.pilot==='from:'+source))
   get('.rnScopes span').textContent=shown.length?'显示 '+shown.length+' 项':''
   get('.rnMiss').hidden=!!shown.length||!items.length
   if(items.length)get('[data-pilot="csv"]').disabled=!shown.length
   scroll.scrollTop=0
  }
  if(query)query.oninput=()=>filter(scope)
  const returning=restore?.k&&restore.scene===StationDesk.activeScene()
  if(returning&&query){
   query.value=restore.term
   source=joint?restore.source:'both'
  }
  filter(returning&&joint?restore.scope:'all')
  if(returning){
   scroll.scrollTop=restore.scroll
   const row=buttons[ordered.findIndex(x=>x.k===restore.k)]
   if(row&&!row.hidden)row.focus({preventScroll:true})
  }
 }
 return {collect,view}
})()
