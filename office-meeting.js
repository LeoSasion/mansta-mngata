// The live editor is never persisted. The three countersignatures, actions,
// linked documents and closing notes are restored by replaying OfficeBook.
;(()=>{
 const U=OfficeUI,O=OfficeBook,P=OfficeProduct,B=SeasonBook,C=OfficeCouncil,D=OfficeDecision
 const {e,one,btn,go,ico,tag,heading,actions,grid,form,number,fee,select,area,values,panel,row,table,split,hint,empty,code,product,draw,sizes,money,read,post,command,watch,submit,pane,csv}=U
 const depots=['华东','华南']
 const titles=['本仓现货','调拨在途','按期在制','拟调入','新增追单']
 const focus=()=>U.admitted().find(v=>v===U.selected())||U.admitted().find(v=>!D.blocked(v))||U.admitted()[0]
 const current=()=>C.find(U.state,+U.path[2])
 const editing=()=>U.path[2]==='0'?C.find(U.state,+U.path[3]):null
 const lesson=()=>U.path[2]==='reuse'&&focus()?OfficeMemory.find(focus(),+U.path[3]):null
 const on=(a,b)=>'aria-pressed="'+(a===b)+'"'
 const qty=n=>n+' 件'
 const bar=(p,a)=>'<div class="ocBar" aria-hidden="true">'+[...p.parts,p.gap].map((n,i)=>'<i class="ocPart'+i+'" style="width:'+100*n/a.goal+'%"></i>').join('')+'</div>'
 const more=(name,html,open=false)=>'<details class="ofDetails"'+(open?' open':'')+'><summary>'+name+'</summary>'+html+'</details>'
 const meta=(c,a)=>code(c)+'　V'+c.rev+'　/　'+sizes[a.sku]+' 码　/　'+B.depots[a.to]+'　/　D'+a.due
 const sheet=()=>one('form[data-live="ocEdit"]')
 function fromForm(h){
  const f=read(h),s=U.state,c=focus(),a={}
  for(const k of Object.keys(D.standard(s,c)))a[k]=['cash','ads','shipping'].includes(k)?f.amount(k):f.n(k)
  if(lesson())OfficeMemory.check(s,c,a,lesson().seq)
  const v=D.project(s,c,a),choice=f.n('picked')
  const p=v.options[choice]||v.best
  return {s,c,a,v,p}
 }
 function controls(s,c,old){
  const a=old?{...old.input,due:Math.max(old.input.due,s.day+1)}:lesson()?OfficeMemory.input(s,c,lesson()):D.standard(s,c)
  const peers=D.peers(s,c).map(v=>[v.id,v.d.name+' · '+code(v)])
  const core=grid(select('尺码','sku',sizes,a.sku)+select('发货仓','to',B.depots,a.to))+
   grid(number('需求 · 件','goal',a.goal,'maxlength="3"')+number('活动日 · D','due',a.due))+
   '<input class="ocRange" type="range" aria-label="调整目标件数" name="amount" min="1" max="240" value="'+a.goal+'">'+
   '<div class="ocDemand"></div>'
  const supply=grid(number('调出仓留存 · 件','keep',a.keep)+number('本仓另留 · 件','aside',a.aside)+number('调拨时长 · 天','haul',a.haul)+number('在途还需 · 天','transit',a.transit))
  const make=grid(select('委托工厂','vendor',P.suppliers.map(v=>v.name),a.vendor)+select('生产班组','line',P.lines.map(v=>v[1]),a.line))+
   grid(number('到料延后 · 天','late',a.late)+number('另一款少卖 · 件','lost',a.lost))+
   select('争用同一班次的款','other',[[0,'无影响'],...peers],a.other)
  const cost=grid(select('渠道','store',B.stores.map(v=>v[0]),a.store)+number('每包件数','perBox',a.perBox)+fee('可动用资金','cash',a.cash)+fee('单件投放','ads',a.ads)+number('预计退货率 %','returns',a.returns)+number('退件报损率 %','damage',a.damage)+fee('单件调仓费','shipping',a.shipping))
  return '<div class="ocInputs">'+core+more('排产与插单',make,!matchMedia('(max-width:900px)').matches)+more('库存与运输',supply)+more('渠道、退货与资金',cost+go('horizon','查看 13 周现金预测','flat'))+
   '<input name="picked" type="hidden" value="'+(old?old.choice:'')+'"></div>'
 }
 function map(c,p,a,editable){
  const lines=p.parts.map((v,i)=>{
   const y=10+20*i,shape='M0 '+y+' C48 '+y+' 50 50 100 50'
   const path='<path d="'+shape+'" vector-effect="non-scaling-stroke" pathLength="100"/>'
   return '<g class="ocPart'+i+(v?' used':'')+'">'+path+(v?'<g class="ocFlow">'+path.repeat(4)+'</g>':'')+'</g>'
  }).join('')
  const nodes=p.parts.map((n,i)=>{
   const name=(i===0?depots[a.to]:i===3?depots[1-a.to]:'')+titles[i]
   const body='<i></i><span>'+name+'</span><b>'+n+'</b>'
   const cl='ocNode ocPart'+i+(n?' used':'')
   return editable?btn('ocEvidence:'+i,body,cl):'<div class="'+cl+'">'+body+'</div>'
  }).join('')
  return '<div class="ocMap"><div class="ocSources">'+nodes+'</div>'+
   '<div class="ocJunction"><svg class="ocWire" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">'+lines+'</svg></div>'+
   '<div class="ocDest"><div><span>'+sizes[a.sku]+' 码 · '+depots[a.to]+' D'+a.due+'</span><div><b>'+p.covered+'</b> / '+a.goal+'</div>'+
   tag(p.choice===3?'暂缓本场':p.gap?'差 '+qty(p.gap):'可按期备齐',p.gap?'warm':'lime')+'</div>'+draw(c,'lg')+'</div></div>'+bar(p,a)
 }
 function comparison(v,p){
  const head='<div class="ocRow ocHead"><span>备货方案</span><span>可备</span><span>新增资金</span><span>预计贡献</span></div>'
  return '<div class="ocGrid">'+head+v.options.map(r=>{
   const state=r.risk?'受限':v.best.choice===r.choice?'建议':''
   const name='<span><i></i>'+D.labels[r.choice]+(state?tag(state,r.risk?'warm':'lime'):'')+'</span>'
   return btn('ocPick:'+r.choice,name+'<span>'+qty(r.covered)+'</span><span>'+money(r.cash)+'</span><span>'+money(r.contribution)+'</span>'+
    (r.risk?'<small>'+e(r.risk)+'</small>':''),'ocRow',on(p.choice,r.choice))
  }).join('')+'</div>'
 }
 function position(v,p,a){
  if(p.risk)return hint(e(p.risk)+'。可修改参数或选择其他方案。',true)
  const line=p.extra?'追单 '+p.extra+' 件，'+P.lines[a.line][1]+' D'+p.slots.at(-1).day+' 预计完工。':''
  const caution=p.loss?'已扣除另一款少卖的预计损失 '+money(p.loss)+'。':p.extra>p.parts[4]?'起订量多出 '+qty(p.extra-p.parts[4])+'，余货未计收入。':''
  const why=v.best.choice!==p.choice?'比建议方案少贡献 '+money(v.best.contribution-p.contribution)+'。':
   p.choice===3?'可行方案暂时无正贡献。':p.choice===1&&v.options[2].loss?'追单会影响另一款，预计少贡献 '+money(v.options[2].loss)+'。':p.choice===1&&v.line.risk?e(v.line.risk)+'。':''
  return '<p class="ocAdvice">'+line+caution+why+(p.choice===3?'暂停本场，不生成调拨与采购。':'上限 '+qty(p.covered)+'，接单前复核实际到仓。')+'</p>'
 }
 function live(h){
  const output=one('.ocOutput',h),source=one('.ocDemand',h),figure=one('.ocFigure',h)
  try{
   const {c,s,a,v,p}=fromForm(h),d=D.demand(s,c,a)
   h.elements.amount.value=a.goal
   source.innerHTML=btn('ocHistory',d.days?d.days+' 天可售 · 原购净留 '+qty(d.sold)+' · 样本 ↗':'查看需求样本 ↗','flat')+
    (d.forecast?btn('ocDemand','带入均值推算 '+qty(d.forecast),'flat'):hint('暂无可带入的销量，按手填需求推演。'))
   figure.innerHTML=map(c,p,a,true)
   output.innerHTML=comparison(v,p)+
    '<div aria-live="polite">'+position(v,p,a)+'</div>'+
    '<div class="ocNext">'+actions(btn('ocEvidence:5',ico('file')+'核算依据','flat'),btn('ocCsv','试算表 ↓','flat'),btn('ocPick:auto','按建议','flat'))+
    '<button type="submit" class="ofBtn main"'+(p.risk?' disabled':'')+'>提交会签 '+ico('next')+'</button></div>'
  }catch(err){
   source.innerHTML='';figure.innerHTML=''
   output.innerHTML='<div role="alert">'+empty(e(err.message),lesson()?actions(btn('ocRevert','恢复经验条件'),go('meeting:'+focus().id,'独立推演')):btn('ocPreset:0','恢复初始条件'))+'</div>'
  }
 }
 watch('ocEdit',(_f,h)=>live(h))
 command('ocRevert',()=>U.paint(true))
 command('ocDemand',([by])=>{
  const {s,c,a}=fromForm(sheet())
  const d=D.demand(s,c,a),goal=by==='normal'?d.normal:d.forecast
  if(by)U.dismiss(false)
  U.set(sheet(),{goal,picked:''})
 })
 command('ocHistory',()=>{
  const {s,c,a}=fromForm(sheet()),d=D.demand(s,c,a)
  const max=Math.max(...d.curve.map(v=>v.units),1)
  const days=d.curve.map(r=>'<div class="odBucket '+(r.event?'featured':'')+'"><b>'+(r.available?r.qty:'—')+'</b>'+
   '<div><i style="--pct:'+100*r.qty/max+'%"></i></div><small>D'+r.day+'</small><small>'+(r.event?'活动':r.available?'日常':r.listed?'无货':'未售')+'</small></div>').join('')
  const refs=d.orders.map(v=>row('go:cause:'+v.id+':'+v.order,v.ref+' · D'+v.day,(v.promo?'活动':'日常')+(v.pending?' · 待履约或售后中':'')+(v.mixed?' · 双仓按比例分摊':''),v.units+' → '+qty(v.qty))).join('')
  pane('近 14 天的可售与接单',values([['可售日',d.days+' 天'],['整日无可售',d.empty+' 天'],['日常样本',d.baseline+' 天'],['原购净留',qty(d.sold)]])+
   '<div class="odBuckets">'+days+'</div>'+
   hint('一天内有过可订现货即计入。按实际分配仓和原购码扣已退件，未签收的有效订单也计入。无可售日期不当作零需求。按可售日均量外推 '+(a.due-s.day)+' 天，最多 240 件。')+
   (d.days<7?hint('不足 7 个可售日，建议同时复核活动和退货情况。',true):'')+
   actions(btn('ocDemand:all','含活动 '+qty(d.forecast),'main',d.forecast?'':'disabled'),btn('ocDemand:normal','剔除活动日 '+qty(d.normal),'',d.normal?'':'disabled'),
    s.day>2?btn('ocBacktest','历史回测'):'')+
   (refs||hint('没有匹配的有效订单。')),meta(c,a),'wide')
 })
 command('ocBacktest',()=>{
  const {s,c,a}=fromForm(sheet())
  const spans=[1,3,7].filter(n=>s.day>n+1).map(n=>[n,n+' 天'])
  pane('用过去的订单验证预测',product(c)+hint(B.stores[a.store][0]+' · '+B.depots[a.to]+' · '+sizes[a.sku]+' 码。先填自己对这段时间的净留件数估计。')+
   form('ocBacktest',grid(select('回测时长','span',spans,1)+number('结束日 · D','until',s.day-1))+number('人工估计 · 件','guess','')+
    hint('训练只用区间开始前 14 天的可售记录。结果会单列当时净留和后续退换后的净留。不会修改活动目标。'),'查看偏差'),code(c))
 })
 submit('ocBacktest',f=>{
  const {s,c,a}=fromForm(sheet()),v=D.backtest(s,c,a,f.n('span'),f.n('until'),f.n('guess'))
  const {first,now,sample}=v,max=Math.max(1,now.sold,...v.rows.map(x=>x.n||0))
  const bars=v.rows.concat({label:'当前净留',n:now.sold,error:null}).map(x=>'<div class="odScore"><span>'+x.label+'</span>'+
    '<i style="--len:'+(x.n||0)*100/max+'%"></i><b>'+(x.n===null?'无样本':qty(x.n))+'</b><small>'+
    (x.error==null?'':x.error===0?'相符':(x.error>0?'多估 ':'少估 ')+Math.abs(x.error))+'</small></div>').join('')
  const scope=B.stores[a.store][0]+' · '+B.depots[a.to]+' · '+sizes[a.sku]+' 码'
  const data=now.orders.map(y=>row('go:cause:'+y.id+':'+y.order,y.ref+' · D'+y.day,y.pending?'履约或售后中':y.promo?'活动':'日常',y.units+' → '+qty(y.qty))).join('')
  const period=v.span===1?'D'+v.through:'D'+(v.before+1)+' 至 D'+v.through
  pane(period+' · 预测偏差',values([['可售样本',sample.days+' 天'],['训练期无货',sample.empty+' 天'],['当时净留',qty(first.sold)],['当前净留',qty(now.sold)]])+
   '<div class="odScores">'+bars+'</div>'+
   hint(v.score?'正负偏差按当前净留核算。只评价已观察到的净销量，无法推断缺货期间的潜在需求。':
     '回测期可售 '+first.days+' / '+v.span+' 天，履约或售后未结 '+v.pending+' 单。暂不评价偏差。',!v.score)+
   hint('预测只看截至 D'+v.before+' 的凭证。近期加权按样本日距窗口起点的天数递增，较新记录权重较大。结果向上取整，最高 240 件。')+
   (sample.days<7?hint('不足 7 个可售日，只作演练，不据此调整补单。',true):'')+
   actions(btn('ocBacktest','调整区间'),btn('ocHistory','返回需求样本','flat'))+data,scope,'wide')
 })
 command('ocPick',([k])=>{
  const h=sheet()
  U.set(h,{picked:k==='auto'?'':k})
  one('[data-of="ocPick:'+k+'"]',h)?.focus({preventScroll:true})
 })
 function setProjection(a){
  const h=sheet(),values={...a,picked:''}
  for(const n of ['shipping','ads','cash'])values[n]/=100
  U.set(h,values)
  one('.ocFigure',h)?.scrollIntoView({block:'nearest'})
 }
 U.applyForecast=(c,a)=>{
  P.must(U.state.cards[c.id-1]===c,'账套已变化，请重新试算。')
  D.validate(U.state,c,a)
  U.navigate('meeting:'+c.id)
  setProjection(a)
 }
 command('ocPreset',([k])=>{
  const mods=[{}, {late:7},{lost:24},{cash:100000}]
  setProjection({...D.standard(U.state,focus()),...mods[k]})
 })
 function finance(a,p){
  const q=p.money
  return values([['渠道与预计单价',B.stores[a.store][0]+' · '+money(p.price)],['合包假设',a.perBox+' 件一包'],['预计退回 / 报损',q.returns+' / '+qty(q.damage)],['预计净售',money(q.net)],['销售成本含报损',money(q.used)],['渠道费用与投放',money(q.fees+q.ads)],['包裹与退件运费',money(q.ship)],['新调仓费用',money(p.move)],['本款预计贡献',money(q.contribution)],['另一款机会损失',money(p.loss)],['全公司预计贡献',money(p.contribution),'lime'],['拟追单采购',money(p.commit)],['新增资金 / 限额',money(p.cash)+' / '+money(a.cash)]],'ledger')+
   hint('资金按新增采购、调仓、投放和运费估算。贡献按预计留存件与报损件计成本，采购款不重复扣除。另一款少卖量是情境假设，不会撤改现有工单。')
 }
 function evidence(v,a,p,k){
  if(k===5)return finance(a,p)+(v.allowance!==null?hint('按回款延后情境，本次还可动用 '+money(v.allowance)+'。'):'')+go('horizon','核对 13 周资金余量','flat')
  const t=v.view
  if([0,1,3].includes(k)){
   const stock=t.stocks.map(r=>row('go:'+(r.reason==='质量暂停'?'trace:':'stock:')+r.id,code(U.state.cards[r.id-1]),
    '华东 '+r.free[0]+' · 华南 '+r.free[1]+' · 已锁 '+r.locked+' · 隔离 '+r.isolated,tag(r.reason||'查库存',r.reason?'warm':'sky'))).join('')
   const transit=t.moving.map(r=>row('go:stock:'+r.id+':'+r.n,'TR-'+P.pad(r.n,3)+'　'+qty(r.qty),code(U.state.cards[r.id-1]),r.why||'预计 D'+r.eta)).join('')
   return values([['本仓可用',qty(t.local)],['本仓另留',qty(a.aside)],['对仓可用',qty(t.donor)],['对仓保留',qty(a.keep)]])+stock+
    hint(t.haulOk?'跨仓需 '+a.haul+' 天，最多可调 '+qty(t.quantities[3])+'。':'跨仓无法按期到达。',!t.haulOk)+
    U.title('在途明细')+(transit||hint('没有发往该仓的同码在途件。'))+hint('暂停、盘点及已结批次整批剔除。短收差异查明前不参与分配。')
  }
  const l=v.line
  const list=t.pending.map(r=>row('go:plan:'+r.id,code(U.state.cards[r.id-1]),qty(r.qty),r.why||'预计 D'+r.eta)).join('')
  return (list||hint('没有同款色、同版同码的已签在制。'))+
   values([['合作工厂',l.maker.name],['预计齐料','D'+l.start],['最低起订',qty(l.maker.minimum)],['班组',P.lines[a.line][1]]])+
   (l.risk?hint(e(l.risk),true):'')+(l.days.length?table(['营业日','空闲产能','拟占用'],l.days.map(v=>['D'+v.day,qty(v.free),qty(v.n)])):'')+
   (l.quote?hint('本批委托 '+money(l.quote.total)+'。'+(l.budget?'品类剩余额度 '+money(l.budget.available)+'，另有待审 '+money(l.wait)+'。':'尚未设置公司品类预算。')):'')+
   hint('新批先入华东，发往华南还需预留调仓时间。已排在制需齐料且无待复检，正式接单仍看上架和可售库存。')
 }
 command('ocEvidence',([i])=>{
  const {c,v,a,p}=fromForm(sheet()),k=+i
  pane(k===5?'预计贡献与资金':titles[k],evidence(v,a,p,k),meta(c,a))
 })
 command('ocCsv',()=>{
  const {v,a,c}=fromForm(sheet())
  csv('产销试算-'+code(c),[['款批','仓库','尺码','活动日','需求','方案',...titles,'缺口','起订后委托','新增资金（元）','预计贡献（元）','约束'],
   ...v.options.map(p=>[code(c),B.depots[a.to],sizes[a.sku],a.due,a.goal,D.labels[p.choice],...p.parts,p.gap,p.extra,p.cash/100,p.contribution/100,p.risk])])
 })
 submit('ocPlan',(_f,_a,h)=>{
  const {a,p,c,v}=fromForm(h)
  P.must(!p.risk,p.risk)
  const label=D.labels[p.choice]+' · 上限 '+qty(p.covered)
  pane('送交三岗会签',product(c)+values([['备货方案',label],['新增资金',money(p.cash)],['预计贡献',money(p.contribution),'lime']])+
   hint('仓配、计划和财务可分别核对。审批前不调货、不占产能。')+
   form('ocSubmit',area('提交依据','note',p.choice===v.best.choice?'按期可供与预计贡献已复核，交各岗核量。':'',3,120),'确认提交'),meta(c,a))
 })
 submit('ocSubmit',f=>{
  const {a,p,c}=fromForm(sheet())
  const ref=lesson(),data={input:a,choice:p.choice,parent:editing()?.seq||0,note:f.v('note')}
  if(ref)data.lesson=ref.seq
  post(ref?'meetReuse':'meetSubmit',data,c.id,s=>C.route(s.meetings.at(-1)))
 })
 function editor(s,c,old){
  const options=U.admitted()
  if(!c)return heading('产销决策')+empty('先完成一批成衣入库，再按仓库和尺码安排活动。',go('stock','查看入库'))
  const ongoing=s.meetings.filter(m=>C.pending(m)||C.live(m))
  const header=heading(old?'重算 '+C.ref(old):'这场活动，能接多少件？','',actions(btn('ocRecords',ico('file')+'决策记录 '+s.meetings.length),go('horizon',ico('trend')+'现金预测','flat'),go('analysis:'+c.id,'单款追单','flat'),go('memory','经营记忆','flat')))
  const scene=actions(btn('ocPreset:0','常规备货'),btn('ocPreset:1','到料延误'),btn('ocPreset:2','两款抢线','',D.peers(s,c).length?'':'disabled'),btn('ocPreset:3','资金收紧'))
  const selected=old||lesson()?product(c):draw(c)+U.listProducts('meeting',options,c,'活动款批')
  const beside=old?hint('沿用原方案的条件，只有依据未变的会签才能保留。已退回原因可在原单查看。'):''
  const ribbon=ongoing.length&&!old?'<div class="ocResume">'+ongoing.slice(-2).reverse().map(m=>go(C.route(m),C.ref(m)+'　'+sizes[m.input.sku]+' 码 · '+C.stage(m)+ico('next'),'flat')).join('')+'</div>':''
  const lr=lesson()
  const prior=lr?actions(tag(OfficeMemory.label(lr),'lime'),hint('引用退货率 '+lr.returns+'%、留存 '+lr.keep+' 件、延误 '+lr.late+' 天，重新核验库存和资金。'),go('meeting:'+c.id,'独立推演','flat')):scene
  return header+ribbon+'<div class="ocIntro"><div>'+selected+'</div>'+prior+'</div>'+
   form('ocPlan','<div class="ocLayout">'+controls(s,c,old)+'<div class="ocFigure"></div><div class="ocOutput"></div></div>','','ocEdit')+beside
 }
 function proof(seq,text){return btn('proof:'+seq,(text||'凭证')+' #'+seq,'flat')}
 function history(m){
  return [row('proof:'+m.seq,'商品企划 · 提案 #'+m.seq,e(m.note),'D'+m.day),
   ...m.checked.flatMap((seq,i)=>seq?[row('proof:'+seq,C.checks[i][0]+' #'+seq,e(U.state.events[seq-1].d.note),seq<m.seq?'沿用原签':'已核对')]:[]),
   m.reject?row('proof:'+m.reject,'退回 #'+m.reject,e(m.feedback)):'',
   m.sign?row('proof:'+m.sign,'经营主管 · 签发 #'+m.sign,e(m.decision)):'' ,
   m.closed?row('proof:'+m.closed.seq,'复盘 #'+m.closed.seq,e(m.closed.note),'D'+m.closed.day):''].join('')
 }
 function examine(s,c,m){
  const status=C.valid(s,m)
  const checks=C.checks.map(([name,who],i)=>{
   const seq=m.checked[i],stale=status.stale.includes(i)
   const state=stale?'待重算':seq?'已核对':'待核对'
   const tool=stale?tag(state,'warm'):seq?proof(seq,state):btn('ocCheck:'+i,'核对'+ico('next'))
   return '<div class="ocLine"><span>'+ico(['pack','calendar','money'][i])+'<b>'+name+'</b>　'+O.staff[who]+'</span>'+tool+'</div>'
  }).join('')
  const cleared=m.checked.every(Boolean)
  return panel('三岗会签',checks+(status.why?hint(e(status.why),true):'')+
   actions(status.why?go('meeting:'+c.id+':0:'+m.seq,'按最新条件重算','main'):btn('ocVerdict:1','主管签发','main',cleared?'':'disabled'),btn('ocVerdict:0','退回企划','flat')),tag(m.checked.filter(Boolean).length+' / 3'))
 }
 const label=m=>D.labels[m.choice]+' · '+B.depots[m.input.to]+' '+sizes[m.input.sku]+' 码'
 function runLog(s,m){
  const x=C.review(s,m),a=m.input,t=m.closed
  const rows=m.dispatch.map(item=>{
   const c=s.cards[item.id-1],v=c.production.moves[item.n-1]
   return row('move:'+item.id+':'+item.n,v.ref+' · '+code(c),B.mix(v.lots),OfficeData.moveStatus(v))
  })
  if(m.child){
   const v=s.cards[m.child-1]
   rows.push(row('go:'+OfficeData.link(v),'追单 · '+code(v),qty(m.plan.extra)+' · '+P.lines[a.line][1]+'拟排 D'+m.plan.slots[0].day,OfficeData.status(v)))
  }
  const committed=rows.length?panel('联动原单',rows.join(''),proof(m.sign,'签发')):''
  const filings=x.all.map(({c,o})=>row('go:order:'+c.id+':'+o.id,O.refOf(c,o.id),code(c)+' · '+qty(o.n),OfficeData.orderStatus(c,o))).join('')
  const compare=panel(t?'复盘与后续回款':'本场实际进度',values([
   ['已接 / 上限',x.locked+' / '+qty(x.limit)],['已签收',qty(x.signed)],['已结净售',qty(x.billed)],['已结净销',money(x.net)],['已结销售贡献',money(x.gain),'lime'],['实际到账净额',money(x.received)],['待核净额',money(x.outstanding)]
  ])+(t?hint('D'+t.day+' 复盘时已结贡献 '+money(t.gain)+'，到账 '+money(t.received)+'。'+e(t.note)):'')+
   hint('按本场关联订单核对。已结销售贡献不含假设调拨费和另一款的机会损失。'+(x.unsettled?'还有 '+x.unsettled+' 笔未结清。':''))+
   filings+(t?'':actions(x.pending?'':btn('ocClose','结束接单并复盘'),go('cash','查收付款','flat'))))
  const limits=(m.limits||[]).map(v=>row('proof:'+v.seq,'名额 '+v.prior+' → '+v.limit+' 件',e(v.note),v.reply?v.pass?'已生效':'已退回':'待复核')+
   (v.reply?row('proof:'+v.reply,'主管意见',e(v.opinion),'#'+v.reply):'')).join('')
  if(t)return committed+compare+limits
  const control=actions((x.limit!==x.locked||x.max>x.limit)&&!x.pending?btn('ocLimit','调整名额'):'',go('control:'+m.card,'查异常','flat'))
  const flags=x.flags.map(v=>go(v.to,v.title+' ↗','flat')).join('')
  const over=x.over.map(v=>row('go:order:'+v.id+':'+v.order,'已接待发 · '+O.refOf(v.c,v.o.id),OfficeData.orderStatus(v.c,v.o),qty(v.o.n))).join('')
  if(x.pending)return committed+panel('接单暂停 · 待主管复核',limits+(x.stale?hint('签发依据已变，请退回后按最新情况重提。',true):'')+over+
   actions(btn('ocRecheck',x.stale?'退回重提':'复核名额','main'),go('control:'+m.card,'查异常','flat')))+compare
  const lines=x.list.map(v=>{
   const c=s.cards[v.id-1]
   return '<div class="ocLine"><div><b>'+code(c)+'</b><small>'+e(v.why||'当前可接 '+qty(v.limit))+'</small></div>'+
    (v.limit&&!x.late?btn('ocSell:'+c.id,'接单','main'):go(v.why==='待上架'?'content:'+c.id:'stock:'+c.id,'查原单','flat'))+'</div>'
  }).join('')
  const status=x.late?'活动已过期，未用名额停止接单。':!x.remaining?'本场名额已用完。':x.missing?'还差 '+qty(x.missing)+' 可售现货，请先核对到仓和上架。':'可按核准额度接单。'
  return committed+panel('按现货接单',hint(status,x.late||!!x.missing)+over+lines+actions(flags)+control+limits,tag('当前可接 '+qty(x.late?0:x.available),'lime'))+compare
 }
 command('ocLimit',()=>{
  const m=current(),x=C.review(U.state,m)
  pane('调整接单上限',values([['原签发',qty(m.plan.covered)],['当前上限',qty(x.limit)],['已接',qty(x.locked)],['现可支持',qty(x.max)]])+
   hint('申请后暂停新单，已接订单、原调拨和采购继续执行。上限不得低于已接量，恢复时重新核对现货和资金。')+
   form('ocLimit',number('新上限 · 件','limit',x.max===x.limit?x.locked:x.max)+area('调整依据','note','',2,120),'送主管复核'),C.ref(m))
 })
 submit('ocLimit',f=>{
  const m=current()
  post('meetLimit',{meeting:m.seq,limit:f.n('limit'),note:f.v('note')},m.card)
 })
 command('ocRecheck',()=>{
  const m=current(),x=C.review(U.state,m),r=x.pending
  pane('复核活动名额',values([['当前上限',qty(x.limit)],['拟调整至',qty(r.limit)],['已接',qty(x.locked)],['现可支持',qty(x.max)]])+
   hint(e(r.note))+(x.stale?hint('条件有变化，只能退回。',true):'')+
   form('ocRecheck:'+r.seq,select('复核意见','pass',x.stale?[[0,'退回重提']]:[[1,'同意调整'],[0,'退回重提']],x.stale?0:1)+area('处理说明','note','',2,120),'确认复核'),C.ref(m))
 })
 submit('ocRecheck',(f,[id])=>{
  const m=current()
  post('meetRecheck',{meeting:m.seq,request:+id,pass:!!f.n('pass'),note:f.v('note')},m.card)
 })
 function detail(s,m){
  const c=s.cards[m.card-1],a=m.input,p=m.plan
  const hdr=heading(C.ref(m)+'　'+C.stage(m),'',actions(m.sign?go(OfficeMemory.route(m),'经营记忆'):'',go('meeting:'+m.card,'新推演'),btn('ocRecords','决策记录')))
  const evidence=panel(label(m),map(c,p,a,false)+values([['活动日','D'+a.due],['拟追单',qty(p.extra)],['新增资金',money(p.cash)],['全公司预计贡献',money(p.contribution),'lime']])+
   hint(e(m.note))+more('核算明细与备选方案',finance(a,p)+table(['方案','上限','预计贡献'],m.totals.map((v,i)=>[D.labels[i]+(m.recommend===i?' · 原建议':''),v.covered,v.risk||money(v.contribution)])))+
   more('审批依据与意见',history(m)),go('design:'+m.card,code(c),'flat'))
  const next=m.replaced?panel('原案留档',row('go:meeting:'+c.id+':'+m.replaced,'查看新方案','原案不再执行。')):
   m.reject?panel('已退回',hint(e(m.feedback),true)+go('meeting:'+m.card+':0:'+m.seq,'调整后再提','main')):
   m.sign?runLog(s,m):examine(s,c,m)
  const lineage=m.parent?actions(go('meeting:'+c.id+':'+m.parent,'查看上一版','flat')):''
  const lr=m.lesson&&OfficeMemory.find(c,m.lesson)
  const from=lr?go('memory:'+m.card+':'+lr.meeting,'经验来源 · '+OfficeMemory.label(lr),'flat'):''
  return hdr+split(evidence+lineage+from,next,'equal')
 }
 command('ocRecords',()=>{
  const s=U.state
  const entries=s.meetings.slice().reverse().map(m=>row('go:'+C.route(m),C.ref(m)+'　'+code(s.cards[m.card-1]),label(m)+' · D'+m.input.due+' · '+qty(m.plan.covered),C.stage(m)))
  pane('决策记录',entries.join('')||empty('还没有决策。选择方案并提交会签后，会在这里保留每次判断和原单。'),'本账套 · '+entries.length+' 次提案','wide')
 })
 command('ocCheck',([k])=>{
  const m=current(),c=focus(),v=C.valid(U.state,m)
  P.must(!v.why,v.why)
  pane(C.checks[k][0],evidence(v.result,m.input,m.plan,[0,4,5][k])+
   form('ocVote:'+k,select('核对意见','pass',[[1,'通过'],[0,'退回修改']],1)+area('核对依据','note',['库存、锁定与调仓上限已核对。','齐料、排期和到仓时间已核对。','资金上限、退货损耗和机会损失已核对。'][k],2,120),'登记意见','ocOpinion'),meta(c,m.input))
 })
 U.watch('ocOpinion',(f,h)=>{
  const field=h.elements.note
  if(!f.n('pass')&&field.value===field.defaultValue)field.value=''
  if(f.n('pass')&&!field.value&&h.dataset.opinion==='0')field.value=field.defaultValue
  h.dataset.opinion=f.v('pass')
 })
 submit('ocVote',(f,[i])=>{
  const m=current()
  post(C.checks[i][2],{meeting:m.seq,pass:!!f.n('pass'),note:f.v('note')},m.card)
 })
 command('ocVerdict',([k])=>{
  const m=current(),p=m.plan,sign=k==='1'
  const info=sign?'将按签发数量登记 '+p.moves.length+' 张调拨单'+(p.extra?'，建立 '+qty(p.extra)+' 的原版追单并报审采购':'')+'。不会自动收货、批准采购或付款。':'保留会签记录，企划可修改后再报。'
  pane(sign?'签发产销计划':'退回企划',values([['上限',qty(p.covered)],['调出',qty(p.parts[3])],['采购报审',money(p.commit)]])+hint(info)+
   form('ocApprove:'+k,area('主管意见','note',sign?'同意按核准额度执行，按实收安排接单。':'',3,120),sign?'确认签发并联动原单':'确认退回'),C.ref(m)+' · '+label(m))
 })
 submit('ocApprove',(f,[k])=>{
  const s=U.state,m=current(),d={meeting:m.seq,note:f.v('note')}
  if(k!=='1')return post('meetReturn',d,m.card)
  U.accept(C.run(s,m.card,'meetSign',d),1,C.route(m),'已签发，可在联动原单查看后续。')
 })
 command('ocSell',([id])=>{
  const s=U.state,m=current(),r=C.ready(s,m).list.find(x=>x.id===+id),a=m.input
  const n=Math.min(r.limit,a.perBox)
  pane('活动接单',product(s.cards[id-1])+values([['成交单价',money(m.plan.price)],['单件投放',money(a.ads)],['本单最多',qty(n)]])+
   form('ocBuy:'+id,number(sizes[a.sku]+' 码 · 本单件数','qty',n)+hint('按本批上架价录入一笔模拟渠道单，只锁定指定仓的可用现货。'),'确认锁库'),C.ref(m)+' · '+label(m))
 })
 submit('ocBuy',(f,[id])=>{
  const m=current()
  U.accept(C.run(U.state,m.card,'meetOrder',{meeting:m.seq,batch:+id,qty:f.n('qty')}),4,C.route(m),'已锁库，可在本场订单继续拣货与发运。')
 })
 command('ocClose',()=>{
  const m=current(),x=C.results(U.state,m)
  pane('复盘本场',values([['未用名额',qty(x.remaining)],['未结订单',x.unsettled],['已结贡献',money(x.gain)]])+
   hint('关闭后不再追加接单。已登记的调拨、委托、订单和收付仍按原单继续，后续结果会回到本页。')+
   form('ocFinish',area('偏差原因与下次调整','note','',3,120),'结束本场并保留复盘'),C.ref(m))
 })
 submit('ocFinish',f=>post('meetClose',{meeting:current().seq,note:f.v('note')},current().card))
 U.page('meeting',()=>{
  const m=current(),c=focus(),old=editing()
  U.showBatch(c)
  if(U.path[2]==='reuse'&&!OfficeMemory.usable(U.state,c,lesson()))return empty('经验已到期、停用或依据变化。',go('memory','回到经营记忆'))
  if(m&&m.card===c?.id)return detail(U.state,m)
  if(old?.card===c?.id&&old&&(old.replaced||old.sign))return detail(U.state,old)
  return editor(U.state,c,old?.card===c?.id?old:null)
 },()=>{
  const h=sheet()
  if(!h)return
  h.elements.amount.oninput=()=>{h.elements.goal.value=h.elements.amount.value}
  // Guide links open a view or prefill controls once. They never submit.
  const example=U.path[2]
  if(['line','backtest'].includes(example)&&U.fresh()){
   const c=focus()
   U.viewParams(c.id)
   if(example==='line'&&D.peers(U.state,c).length)U.step('ocPreset',['2'])
   if(example==='backtest'&&U.state.day>2)U.step('ocBacktest')
  }
 })
})()
