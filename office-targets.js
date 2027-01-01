(()=>{
 const U=OfficeUI,D=OfficeData,P=OfficeProduct,B=SeasonBook
 const {one,money,e,btn,go,tag,hint,actions,values,split,title,panel,grid,heading,number,fee,select,area,table,form,row,empty,product,set,csv,formBox,page,command,submit,watch,pane,post}=U
 const L=OfficeBudget,{sum}=B,{shapes}=P
 const amount=x=>money(x)
 const pct=(x,y)=>y?Number((x*100/y).toFixed(1))+'%':'—'
 const ratio=(x,y)=>y?Math.max(0,Math.min(100,x*100/y)):0
 const canApply=(s,p)=>{try{L.validate(s,p);return ''}catch(err){return err.message}}
 const meter=(used,top,tail=0)=>`<div class="ofQuotaTrack" aria-label="已占 ${pct(used,top)}">
   <i style="width:${ratio(used,top)}%"></i><i style="width:${ratio(tail,top)}%"></i></div>`
 const notice=(txt,line,hot=false)=>row('go:budget',txt,line,tag('经营目标 ↗',hot?'hot':'lime'),'ofCapNotice')
 U.budgetNotice=()=>{
  const s=U.state,p=L.active(s),q=L.pending(s)
  if(q)return notice('经营主管　/　复核预算 #'+q.seq,'采购 '+amount(sum(q.amounts))+'　·　D'+q.until+' 前完成净销 '+amount(sum(q.goals)))
  if(!p)return ''
  if(p.until<s.day)return notice('本轮采购额度已到期','请更新额度有效期，再签发新委托。',true)
  const risks=s.cards.filter(c=>c.stage==='quote'&&L.extra(s,c,c.request.total)?.error)
  return risks.length?notice(risks.length+' 批待签委托超出额度',L.extra(s,risks[0],risks[0].request.total).error,true):''
 }
 U.budgetSpace=(c,n)=>{
  const v=L.extra(U.state,c,n)
  return v?row('go:budget',shapes[c.d.shape]+'可用 '+amount(v.available),v.error||'签发后剩 '+amount(v.remaining)+' · 有效至 D'+v.p.until,tag('品类额度',v.error?'hot':'sky')):''
 }
 function rings(used,p){
  const total=sum(p.amounts)
  const circles=used.map((v,k)=>{
   const radius=104-k*17,r=ratio(v,p.amounts[k])
   return `<circle cx="130" cy="130" r="${radius}"></circle>
     <circle class="ofArc arc${k}" cx="130" cy="130" r="${radius}" pathLength="100" stroke-dasharray="${r} 100" style="--pct:${r}"></circle>`
  }).join('')
  return `<div class="ofTargetRings"><svg viewBox="0 0 260 260" class="ofDial" aria-hidden="true">
    <circle cx="130" cy="130" r="124" stroke-dasharray="1 7" style="stroke-width:5"></circle>${circles}</svg>
    <div><small>已承诺</small><b>${pct(sum(used),total)}</b></div></div>`
 }
 function budgetDesk(s,p,preview){
  const locked=L.used(s),waiting=L.waiting(s),left=sum(p.amounts)-sum(locked)
  const lines=shapes.map((name,k)=>{
   const free=p.amounts[k]-locked[k],over=Math.max(0,waiting[k]-free)
   return btn('showGroup:'+k,`<div class="arc${k}"><b>${name}</b><span>${amount(locked[k])} / ${amount(p.amounts[k])}</span></div>
    ${meter(locked[k],p.amounts[k],waiting[k])}<div><small class="${over?'warm':''}">${over?'待审超额 '+amount(over):waiting[k]?'待审 '+amount(waiting[k]):'无待审'}</small>
    <small>余 ${amount(free)}　↗</small></div>`,'ofTargetLine tone'+k)
  }).join('')
  return `<div class="ofTargetHero"><div class="ofTargetTop"><div><small>${preview?'提案参考':p.until<s.day?'已到期':'剩余额度'}　 /　 D${p.until} 截止</small>
    <h2>${amount(left)}</h2></div>${tag(preview?'测算':p.until<s.day?'已到期':'已生效',preview?'sky':p.until<s.day?'hot':'lime')}</div>
   <div class="ofTargetPlot">${rings(locked,p)}<div>${lines}</div></div>
   <div class="ofBudgetLegend"><b>已签发　${amount(sum(locked))}</b><span>待审　${amount(sum(waiting))}</span><span>总额　${amount(sum(p.amounts))}</span></div></div>`
 }
 command('showGroup',([k])=>{
  const s=U.state,list=s.cards.filter(c=>c.d.shape===+k),active=L.active(s)
  const index=q=>q.purchase?0:q.stage==='quote'?1:2
  pane(shapes[+k],(active?values([['已签发',money(L.used(s)[+k])],['额度',money(active.amounts[+k])]]):'')+
   (list.length?list.sort((a,b)=>index(a)-index(b)).map(c=>row('go:'+(c.request?'supply:':'design:')+c.id,product(c),D.status(c)+'　/　'+(c.purchase?'已签':c.request?'在审':'未签'),c.request?money(c.request.total):P.qty(c)+' 件')).join(''):empty('尚无这个品类。'))+
   actions(go('new','建立新款','main'),active?btn('budgetShift:'+k,'调剂额度'):''),'按品类核对　/　含往期委托')
 })
 const storeLine=(q,k,p)=>`<div class="ofTargetSales"><div><b>${B.stores[k][0]}</b><small>${q.units} 件 · ${q.count} 单</small><b>${pct(q.net,p.goals[k])}</b></div>
   ${meter(q.net,p.goals[k])}<div><small>净销 ${amount(q.net)}</small><small>目标 ${amount(p.goals[k])}</small></div></div>`
 function sales(s,p,preview){
  const a=L.realized(s)
  return panel('渠道净销',`<div class="ofTargetBig"><b>${money(a.net)}</b><small>／ ${money(sum(p.goals))}</small></div>`+
   a.stores.map((r,k)=>storeLine(r,k,p)).join('')+title('已结贡献',go('analysis:all','看明细 ↗','flat'))+
   values([['实际',amount(a.contribution),a.contribution>=0?'lime':'warm'],['目标',amount(p.contribution)],['达成',pct(a.contribution,p.contribution)]])+
   hint('跨期退货按补扣结算回冲，贡献已计入 '+amount(a.loss)+' 损耗。'),tag(preview?'参考值':'累计到 D'+s.day,'sky'))
 }
 function review(p){
  const blocked=canApply(U.state,p)
  return panel('待复核　#'+p.seq,values([['采购上限',amount(sum(p.amounts))],['净销目标',amount(sum(p.goals))],['贡献目标',amount(p.contribution)],['有效至','D'+p.until]])+
   hint(e(p.note))+(blocked?hint(blocked,true):'')+actions(btn('budgetReview:'+p.seq,'核对与审批 →','main')))
 }
 page('budget',()=>{
  const s=U.state,live=L.active(s),pending=L.pending(s),p=live||pending||L.draft(s),wait=s.cards.filter(c=>c.stage==='quote')
  const top=heading('采购额度与经营目标','商品企划　/　经营主管　·　D'+s.day,
   actions(go('season','上市波段'),btn('budgetCSV','经营表 ↓'),pending?btn('budgetReview:'+pending.seq,'复核提案 →','main'):btn('budgetEdit',live?'调整目标':'编制预算 →','main')))
  const tip=live?'额度按本账套累计。签发委托时占用，结账与付款不返还额度。':pending?'首份预算复核通过后才会限制采购。':'当前按已签和待审金额测算。审批后，签发委托将同时核对单款预算和品类余额。'
  const queue=wait.map(c=>{
   const n=c.request.total,v=L.extra(s,c,n)
   return row('go:supply:'+c.id,product(c),v?.error||c.request.vendor.name+' · '+P.qty(c)+' 件',tag(money(n),v?.error?'hot':'lime'))
  }).join('')
  const history=s.funds.slice().reverse().map(v=>row('budgetReview:'+v.seq,'提案 #'+v.seq+'　/　'+money(sum(v.amounts)),'D'+v.at+' · '+e(v.note),v.pass===null?'待审':!v.pass?tag('退回','hot'):v===live?tag('当前','lime'):'历史')).join('')
  return top+(pending?review(pending):'')+split(budgetDesk(s,p,!live)+hint(tip),sales(s,p,!live),'ofTargetPanels')+
   split(panel('待签委托',queue||empty('没有等待签发的批次。',go('supply','查看采购')),go('plan','产能计划 ↗','flat')),
    panel('提案与复核',history||empty('尚未提交预算。',btn('budgetEdit','编制首份预算','main')),live&&!pending?btn('budgetShift','调剂额度'):''),'equal')
 })
 command('budgetCSV',()=>{
  const s=U.state,p=L.active(s)||L.pending(s)||L.draft(s),a=L.realized(s),t=L.used(s),q=L.waiting(s)
  csv('采购目标-D'+s.day,[[L.active(s)?'生效提案 #'+p.seq:'试算 · 未生效','截至 D'+p.until],['品类','额度元','已占元','待审元','余额元'],
   ...shapes.map((n,i)=>[n,p.amounts[i]/100,t[i]/100,q[i]/100,(p.amounts[i]-t[i])/100]),[],['渠道','目标元','已结净销元','件数','结算贡献元'],
   ...a.stores.map((r,i)=>[B.stores[i][0],p.goals[i]/100,r.net/100,r.units,r.margin/100]),['损耗元',a.loss/100],['合计贡献元',a.contribution/100]])
 })
 const readPlan=f=>({
  amounts:shapes.map((_,i)=>f.amount('a'+i)),goals:B.stores.map((_,i)=>f.amount('g'+i)),
  contribution:f.amount('profit'),until:f.n('until'),note:f.v('note')})
 command('budgetEdit',()=>{
  const s=U.state,p=L.active(s)||L.draft(s),base=L.used(s)
  pane('编制经营预算',form('budgetEdit',title('品类采购上限',btn('budgetReset','按待审量重算','flat'))+
   grid(shapes.map((name,i)=>fee(name+' / 已签 '+money(base[i]),'a'+i,p.amounts[i])).join(''))+
   title('各渠道净销目标')+grid(B.stores.map(([name],i)=>fee(name,'g'+i,p.goals[i])).join(''),3)+
   grid(fee('贡献目标','profit',p.contribution)+number('有效至第几天','until',Math.max(s.day,p.until)))+
   area('编制依据','note',p.note,2,120)+'<div class="ofBudgetSum"></div>','送主管复核','budgetEdit'),'商品企划　/　以累计净销考核','wide')
 })
 command('budgetReset',()=>{
  const p=L.draft(U.state)
  set(formBox(),{...Object.fromEntries(p.amounts.map((v,i)=>['a'+i,v/100])),note:p.note,until:p.until})
 })
 watch('budgetEdit',(f,h)=>{
  const s=U.state,p=readPlan(f),error=canApply(s,p),wait=L.waiting(s),used=L.used(s)
  const gaps=shapes.filter((_,i)=>wait[i]+used[i]>p.amounts[i])
  one('.ofBudgetSum',h).innerHTML=error?hint(error,true):
   values([['总采购',money(sum(p.amounts))],['待签后',money(sum(p.amounts)-sum(used)-sum(wait))],['净销',money(sum(p.goals))]])+
    (gaps.length?hint(gaps.join('、')+'额度不足以覆盖全部待签委托。',true):hint('可覆盖全部在审委托。'))
 })
 submit('budgetEdit',f=>post('proposeBudget',readPlan(f),0,'budget'))
 function diff(v,old){
  const d=v-(old||0)
  return !old&&old!==0?'—':d?tag((d>0?'+':'')+amount(d),d>0?'sky':'hot'):'持平'
 }
 command('budgetReview',([n])=>{
  const s=U.state,p=s.funds.find(v=>v.seq===+n),prior=s.funds.findLast(v=>v.pass&&v.day<=p.at&&v.seq<p.seq)
  const src=L.used(s),error=canApply(s,p)
  const data=table(['品类','提案','较上轮','现已签'],shapes.map((v,i)=>[v,money(p.amounts[i]),diff(p.amounts[i],prior?.amounts[i]),money(src[i])]))+
   table(['目标','本轮','较上轮'],B.stores.map(([v],i)=>[v,money(p.goals[i]),diff(p.goals[i],prior?.goals[i])])
    .concat([['贡献',money(p.contribution),diff(p.contribution,prior?.contribution)]]))
  const buttons=p.pass===null?(error?hint(error,true):'')+form('budgetReview:'+n,
   select('复核决定','pass',[[1,'批准执行'],[0,'退回调整']],error?0:1)+area('意见','reason',error?'请按最新委托重新汇总。':'已核对品类额度与渠道目标。',2,100),'确认复核'):
   row('proof:'+p.review,p.pass?'审批通过':'已退回',e(p.reason),'#'+p.review)
  pane('预算提案　#'+n,values([['采购合计',amount(sum(p.amounts))],['净销目标',amount(sum(p.goals))],['截止','D'+p.until]])+
   hint(e(p.note))+data+buttons,'经营主管　/　复核时重新计算占用','wide')
 })
 submit('budgetReview',(f,[n])=>post('reviewBudget',{proposal:+n,pass:f.n('pass')===1,reason:f.v('reason')},0,'budget'))
 command('budgetShift',([index])=>{
  const s=U.state,p=L.active(s)
  P.must(p&&!L.pending(s),'请先完成预算复核。')
  const left=p.amounts.map((v,i)=>v-L.used(s)[i]),to=index!=null?+index:left.indexOf(Math.min(...left))
  const max=left.reduce((best,n,i)=>i!==to&&(best===to||n>left[best])?i:best,0)
  pane('品类间调剂',title('保持总额 '+amount(sum(p.amounts))+' 不变')+
   form('budgetShift',select('从','from',shapes.map((v,i)=>v+' · 剩 '+money(left[i])),max)+
    select('调入','to',shapes,to)+fee('额度','amount',Math.min(100000,left[max]))+area('调剂依据','note','优先满足待签委托。',2,120)+
    '<div class="ofTransfer"></div>','提交调剂 →','budgetShift'),'商品企划　/　生效前沿用原预算')
 })
 function transfer(f){
  const s=U.state,p=L.active(s),a=f.n('from'),b=f.n('to'),n=f.amount('amount')
  P.must(a!==b&&B.int(n,1,p.amounts[a]-L.used(s)[a]),'请选择不同品类，金额不能高于可调余额。')
  const amounts=p.amounts.slice()
  amounts[a]-=n;amounts[b]+=n
  const proposal={amounts,goals:p.goals,contribution:p.contribution,until:p.until,note:f.v('note')}
  L.validate(s,proposal)
  return proposal
 }
 watch('budgetShift',(f,h)=>{
  const x=one('.ofTransfer',h)
  try{const p=transfer(f);x.innerHTML=values([f.n('from'),f.n('to')].map(k=>[shapes[k]+'调整后',money(p.amounts[k])]))}
  catch(err){x.innerHTML=hint(e(err.message),true)}
 })
 submit('budgetShift',f=>post('proposeBudget',transfer(f),0,'budget'))
})()
