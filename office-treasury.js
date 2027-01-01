// Liquidity is evaluated independently from sales contribution. The curves
// represent week closes; the reserve check includes every intra-week event.
;(()=>{
 const U=OfficeUI,H=OfficeHorizon
 const {heading,btn,go,values,grid,number,fee,area,tick,form,row,actions,hint,pane,post,one,read,money,command,watch,submit,code,e,tag}=U
 const ks=['initial','minimum','fixed'],ns=['daysIn','daysOut','delay']
 const readRule=f=>({...Object.fromEntries(ks.map(k=>[k,f.amount(k)])),...Object.fromEntries(ns.map(k=>[k,f.n(k)])),pending:f.check('pending'),limit:f.check('limit')})
 const horizon=()=>one('form[data-live=ocHorizon]')
 const signed=x=>(x>0?'+':'')+money(x)
 const deltaLabel=(x)=>x.gap?money(x.gap)+' 缺口':'可调 '+money(x.space)
 const moneyLine=r=>'<b class="'+(r.delta>0?'sky':'warm')+'">'+signed(r.delta)+'</b>'
 const legend=(text,color)=>'<span><i style="--path:'+color+'"></i>'+text+'</span>'
 function graph(t,a,i){
  const weeks=t.normal.weeks,delay=t.delay.weeks
  const vs=[a.minimum,t.opening,...weeks.flatMap((r,n)=>[r.close,delay[n].close])]
  const low=Math.min(...vs),high=Math.max(...vs),span=Math.max(1000,high-low)
  const y=n=>89-78*(n-low)/span
  const x=n=>(n+.5)*100/13
  const points=list=>'0,'+y(t.opening)+' '+list.map((w,n)=>x(n)+','+y(w.close)).join(' ')
  const stroke=(data,name)=>'<polyline points="'+points(data)+'" class="'+name+'" vector-effect="non-scaling-stroke"/>'
  const pointsAt=weeks.map((w,k)=>{
   const pair='第 '+(k+1)+' 周，正常 '+money(w.close)+'，延后 '+money(delay[k].close)
   return '<button type="button" aria-pressed="'+(k===i)+'" aria-label="'+pair+'" title="'+pair+'" data-of="ocWeek:'+k+'">'+
    '<i style="top:'+y(w.close)+'%"></i><b style="top:'+y(delay[k].close)+'%"></b><span>'+(k+1)+'</span></button>'
  }).join('')
  return '<div class="ocChart"><div class="ocScale"><span>'+money(high)+'</span><span>'+money(low)+'</span></div>'+
   '<div class="ocAxis"><svg class="ocCurves" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">'+
   '<line x1="0" x2="100" y1="'+y(a.minimum)+'" y2="'+y(a.minimum)+'" vector-effect="non-scaling-stroke"/>'+
   stroke(weeks,'ocNormal')+stroke(delay,'ocStress')+'</svg>'+pointsAt+'</div></div>'+
   '<div class="ocLegend">'+legend('按期周末余额','var(--sky)')+legend('回款延后 '+a.delay+' 天','var(--warm)')+
   legend('预留 '+money(a.minimum),'var(--meta)')+'</div>'
 }
 function weekEntry(r){
  const jump=r.to?go(r.to,r.tag,'flat'):'<span>'+r.tag+'</span>'
  const due=r.day===r.late?'D'+r.day:'D'+r.day+' → D'+r.late
  const manual=r.manual?' · 已改期':''
  const prompt=r.at<U.state.day?' · 原预计 D'+r.at:''
  return '<div class="ocBill"><div>'+jump+'<small>'+e(r.who)+' · '+due+prompt+manual+'</small></div>'+
   moneyLine(r)+(r.doc&&r.kind==='bill'?btn('ocDate:'+r.id+':'+r.doc,'改期','flat'):'<span></span>')+'</div>'
 }
 function weekDetail(t,idx,stress){
  const w=(stress?t.delay:t.normal).weeks[idx]
  const rows=w.rows.map(v=>weekEntry(v)).join('')
  return '<div class="ocLine"><h3>第 '+(idx+1)+' 周　D'+w.start+' – D'+(w.start+6)+'</h3>'+
   U.tabs([[0,'按期'],[1,'回款延后']],+stress,'ocView')+'</div>'+
   values([['预计收款',money(w.income),'sky'],['预计支出',money(w.cost)],['周内最低',money(w.min)],['周末余额',money(w.close)]])+
   '<div class="ocBills">'+(rows||hint('本周没有计划收支。'))+'</div>'
 }
 function summary(t,a){
  const risk=t.delay
  return values([['当前模拟余额',money(t.opening)],['13 周后 · 按期',money(t.normal.closing)],['13 周后 · 延后',money(risk.closing)],['延后情境',deltaLabel(risk),risk.gap?'warm':'lime']])+
   hint((risk.hit===null?'延后情境未跌破预留额。':'延后情境最早在 D'+risk.hit+' 跌破预留额。')+
    '周内最低按同日先付后收。'+(a.limit?'产销提案受延后情境的资金余量限制。':''),risk.gap>0)
 }
 function render(h){
  const holder=one('.ocProjection',h)
  try{
   const a=readRule(read(h)),t=H.forecast(U.state,a),stress=h.dataset.stress!=='0'
   const idx=h.dataset.week===undefined?Math.floor(((t.delay.hit??U.state.day)-U.state.day)/7):+h.dataset.week
   const unresolved=t.unknown.map(r=>row('go:'+r.to,r.tag+'　'+r.who,r.delta>0?'待查收款暂不计入':'付款先从今天预留',signed(r.delta))).join('')
   const later=t.delay.beyond.map(r=>weekEntry(r)).join('')
   holder.innerHTML='<div aria-live="polite">'+summary(t,a)+'</div>'+graph(t,a,idx)+
    weekDetail(t,idx,stress)+(unresolved?U.title('按原流水查回',tag(t.unknown.length+' 笔','warm'))+unresolved:'')+
    (later?'<details class="ofDetails"><summary>延后情境在窗口之外的 '+t.delay.beyond.length+' 笔</summary>'+later+'</details>':'')+
    hint('期初资金加已入账净额 '+signed(t.journal)+' 得到当前余额。'+(t.incidentNet?'其中供货差异净额 '+signed(t.incidentNet)+'。':'')+(t.restoreCost?'另扣退件整修费 '+money(t.restoreCost)+'。':'')+'未结订单不作应收。已签活动预留调拨费和未结部分的投放、运费，复盘后释放。预测不会触发收付。')
   one('[type=submit]',h).disabled=false
  }catch(err){
   holder.innerHTML='<div role="alert">'+hint(e(err.message),true)+'</div>'
   one('[type=submit]',h).disabled=true
  }
 }
 U.page('horizon',()=>{
  const s=U.state,a=H.settings(s)
  const fields=grid(fee('期初资金','initial',a.initial)+fee('最低预留','minimum',a.minimum))+
   grid(number('收款账期 · 天','daysIn',a.daysIn)+number('付款账期 · 天','daysOut',a.daysOut))+
   grid(number('回款延迟 · 天','delay',a.delay)+fee('周固定支出','fixed',a.fixed))+
   tick('计入普通待审委托','pending',a.pending)+tick('用延后情境限制产销会新增资金','limit',a.limit)+
   hint('按原单据日计算账期，未入库采购按预计完工日或承诺日计算。产销会已签发的待审追单始终计入。每周固定支出只用于预测。')+
   actions('<button class="ofBtn main" type="submit">确认假设</button>',btn('ocCashCsv','导出试算','flat'))+
   (s.horizon?btn('proof:'+s.horizon.seq,'原条件 #'+s.horizon.seq,'flat'):hint('当前为示例假设，确认后同账套共享。'))
  return heading('13 周现金预测','',actions(go('cash','收付原单'),go('meeting','产销决策')))+
   form('cashAssume','<div class="ocTreasury"><div class="ocFiscal">'+fields+'</div><div class="ocProjection"></div></div>','','ocHorizon')
 })
 watch('ocHorizon',(_,h)=>render(h))
 command('ocWeek',([k])=>{
  const h=horizon()
  h.dataset.week=k;render(h)
  one('[data-of="ocWeek:'+k+'"]',h)?.focus({preventScroll:true})
 })
 command('ocView',([k])=>{
  const h=horizon()
  h.dataset.stress=k;render(h)
  one('[data-of="ocView:'+k+'"]',h)?.focus({preventScroll:true})
 })
 submit('cashAssume',f=>{
  const a=readRule(f),s=U.state,t=H.forecast(s,a)
  pane('确认资金假设',summary(t,a)+hint('只影响预测。若启用资金限制，受影响的在审提案需重算。')+
   form('cashPolicy',area('复核说明','note','已核对本期收付节奏与资金预留。',2,100),'登记预测条件'))
 })
 submit('cashPolicy',f=>post('setHorizon',{settings:readRule(read(horizon())),note:f.v('note')},0))
 command('ocDate',([id,n])=>{
  const s=U.state,c=s.cards[id-1],d=c.production.cash.docs[n-1]
  const a=readRule(read(horizon())),t=H.forecast(s,a)
  const entry=t.rows.find(r=>r.id===c.id&&r.doc===+n&&r.kind==='bill')
  const src=c.dueDates[n-1]
  const changed=Object.keys(a).some(k=>a[k]!==H.settings(s)[k])
  const show=()=>pane('改预计日期',values([['未核销',money(d.left)],['方向',d.sign>0?'收款':'付款']])+actions(btn('proof:'+src.origin,'原始凭证','flat'),src.seq?btn('proof:'+src.seq,'上次约定','flat'):'')+
   form('changeDate:'+id+':'+n,number('预计营业日 · D','day',entry.day)+area('约定依据','note','',2,100)+hint('调整该笔的预计日期，实际收付仍由原单确认。'),'确认安排'),code(c)+' · '+d.ref)
  if(changed)U.ask('试算条件尚未确认',hint('登记日期将用已确认的条件刷新。未保存的试算值将重置。'),'继续改期',show)
  else show()
 })
 submit('changeDate',(f,[id,n])=>post('cashDate',{doc:+n,day:f.n('day'),note:f.v('note')},+id))
 command('ocCashCsv',()=>{
  const a=readRule(read(horizon())),t=H.forecast(U.state,a)
  U.csv('十三周资金预测',[['第几周','起始日','预计收款','预计支出','按期周末余额','延后周末余额','延后周内最低','预留额','延迟天数'],
   ...t.normal.weeks.map((v,i)=>[i+1,v.start,v.income/100,v.cost/100,v.close/100,t.delay.weeks[i].close/100,t.delay.weeks[i].min/100,a.minimum/100,a.delay]),
   [],['回执待查','模拟单号','金额','处理'],...t.unknown.map(r=>[r.who,r.tag,r.delta/100,r.delta>0?'暂不计入':'已预留'])])
 })
})()
