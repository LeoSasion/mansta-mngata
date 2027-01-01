// Material inspection and industrial engineering share the original
// production order. This page owns no independent inventory or calendar.
;(()=>{
 const U=OfficeUI,P=OfficeProduct,M=OfficeMaking,B=SeasonBook,W=OfficeWorkshop
 const {one,e,heading,tag,btn,go,grid,panel,form,number,select,input,area,hint,actions,values,empty,product,code,split,row,command,watch,submit,pane,post}=U
 const candidates=()=>U.state.cards.filter(c=>c.purchase).sort((a,b)=>Number(M.canPlan(b))-Number(M.canPlan(a)))
 const lot=()=>U.selected()||candidates()[0]
 const material=v=>P.qtyLabel(v,0)
 const proof=seq=>btn('proof:'+seq,'凭证 #'+seq,'flat')
 const ratio=(n,total)=>total?Math.round(1000*n/total)/10:0
 const bar=(n,total,kind='')=>'<div class="omBar '+kind+'"><i style="--pct:'+ratio(n,total)+'%"></i></div>'
 const getPace=f=>({line:f.n('line'),start:f.n('start'),pace:{
  minutes:f.n('minutes'),efficiency:f.n('efficiency'),
  people:M.stages.map((_,k)=>f.n('people'+k)),time:M.stages.map((_,k)=>f.n('time'+k))
 }})
 function explain(s,c,d){
  const {metrics:g,plan:p}=M.preview(s,c,d)
  const cap=P.lines[p.line][2],output=Math.min(cap,g.cap),max=Math.max(cap,...g.raw)
  const queue=M.stages.map((name,k)=>{
   const n=g.raw[k],stop=n===output
   return '<div class="omPace'+(stop?' slow':'')+'"><span>'+name+'</span><div>'+bar(n,max,stop?'warm':'')+
    '<i style="left:'+ratio(output,max)+'%"></i></div><b>'+n+' 件</b></div>'
  }).join('')
  const days=p.slots.map(slot=>'<div class="omShift"><b>'+slot.n+'</b>'+bar(slot.load,cap)+
    '<small>D'+slot.day+'</small></div>').join('')
  const change=people=>{
   try{
    const next=M.preview(s,c,{...d,pace:{...d.pace,people}})
    return [Math.min(next.metrics.cap,cap),next.plan.end]
   }catch{return null}
  }
  const more=d.pace.people.slice()
  more[g.slow]++
  const gain=g.cap<cap&&more[g.slow]<=40?change(more):null
  const old=c.plan?.end
  return values([['单件工时',g.minutes+' 分'],['在岗',g.workers+' 人'],['整线日产',output+' 件','lime'],['预计完工','D'+p.end,p.late?'warm':'sky']])+
   '<div class="omTracks">'+queue+'</div>'+
   hint((g.cap<cap?M.stages[g.slow]+'限制了整线产出。':'已达到班组上限。')+'竖线标出整线日产，班组上限 '+cap+' 件。')+
   (gain?row('omBoost:'+g.slow,M.stages[g.slow]+'增加 1 人试算','日产 '+output+' → '+gain[0]+' 件，预计 D'+gain[1]+' 完工。',gain[1]<p.end?'提前 '+(p.end-gain[1])+' 天':'试算'):'')+
   U.title('共享产线 · '+P.lines[p.line][1],tag('交期 D'+c.d.due,p.late?'hot':'lime'))+
   '<div class="omShifts">'+days+'</div>'+
   hint((old?'原计划 D'+old+' 完工。':'')+(p.late?'当前方案晚 '+p.late+' 天。':'当前方案可按期完成。')+' 本批 '+P.qty(c)+' 件占用 '+B.sum(p.slots.map(v=>v.load))+' 个标准位。其他工单已占用的班次不可挤占。',p.late>0)
 }
 function shifts(s,c){
  const steps=c.pace?.input||M.standard(c)
  if(!M.canPlan(c)){
   const summary=c.pace?values([['整线工时',B.sum(steps.time)+' 分'],['瓶颈',M.stages[M.rates(steps).slow]],['工序日产',c.pace.cap+' 件']])+proof(c.pace.seq):
    hint('这批沿用班组标准产能。首件已通过，原工单保留当时排程。')
   const h=c.room?values([['扎单',c.room.ties.filter(v=>v.no).length+' 扎'],['已报',P.packed(c)+' 件'],['外发待清',M.pending(c)+' 件']]):''
   return panel('已执行工单',summary+h+actions(go('floor:'+c.id,'按扎查看','main'),go('plan:'+c.id,'原排程'))+
    candidates().filter(M.canPlan).map(v=>row('go:making:'+v.id,product(v),'可调整人员与工序','去试排')).join(''))
  }
  const fields=grid(select('生产班组','line',P.lines.map(v=>v[1]),c.plan?.line??2)+number('起排日 · D','start',Math.max(P.firstDay(s,c),c.plan?.start||0)))+
   grid(number('每人班时 · 分','minutes',steps.minutes)+number('有效工时 · %','efficiency',steps.efficiency))+
   '<div class="omInput"><div><span>工序</span><span>人数</span><span>单件分钟</span></div>'+
   M.stages.map((name,i)=>'<div><b>'+name+'</b>'+number(name+'人数','people'+i,steps.people[i])+number(name+'分钟','time'+i,steps.time[i])+'</div>').join('')+'</div>'+
   area('排程依据','note','按本次班组人数、单件工时与齐料日更新排程。',2,100)
  return split(panel('工时与班组',form('omPlan:'+c.id,fields,'确认工序与排期','omPace')+
    hint('这里按稳定节拍估算。工时只影响本批排期，工费已含在成衣采购价中。'),c.pace?proof(c.pace.seq):tag('试排')),
   panel('工序瓶颈','<div class="omPlan" aria-live="polite"></div>',btn('omDefault','恢复示例','flat')),'equal')
 }
 function cloth(s,c){
  const test=M.rollList(s,c),can=M.canPlan(c),need=P.short(c)[0],rejected=c.bad[0]
  const pending=test.filter(x=>!x.audit)
  const title=can?(pending.length?tag(pending.length+' 卷待检','warm'):tag('已检完','lime')):tag('原单追溯')
  const proofList=test.map(x=>{
   const v=x.audit
   const detail=v?v.dye+' · 门幅 '+v.width+' cm · 缩水 '+v.shrink+'% · '+v.why+' · '+OfficeStandards.ref({seq:v.rule}):can?'待录入实测值':'仅有到料记录'
   const uses=(c.room?.ties||[]).filter(t=>t.parts.some(v=>v.seq===x.seq))
   return '<div class="omRoll"><div><b>'+x.roll+'</b><span>'+material(x.left)+' / '+material(x.received)+'</span></div>'+
    bar(x.left,x.received,v?.loss?'warm':'')+'<small>'+detail+'</small>'+
    actions(!v&&can?btn('omTest:'+x.seq,'验布','main'):'',btn('proof:'+x.seq,'到料 #'+x.seq,'flat'),v?proof(v.seq):'',
     uses.length?btn('omTies:'+x.seq,'流向 '+uses.length+' 扎','flat'):'')+'</div>'
  }).join('')
  const next=need?go((c.po?'supplier:':'supply:')+c.id,c.po?'确认补料 →':'登记补料 →','main'):
   go((c.room?'floor:':'plan:')+c.id,c.room?'回到扎单 →':'回到排产 →',M.dueRolls(s,c).length?'':'main')
  return split(panel('主料 · '+c.purchase.rows[0].name,values([['核定净用',material(c.purchase.needed[0])],['当前实收',material(c.material[0])],['累计退供',material(rejected),rejected?'warm':''],['仍需补料',material(need),need?'warm':'lime']])+
    hint(M.dueRolls(s,c).length?'本批已启用逐卷验布。首件放行前请核完所有主料。':can?'登记第一卷后，本批后续补料也要验布。按净可用长度分扎。':'分扎后可按原始到料单追踪。没有检验记录的批次不会补造染缸。')+
    actions(next,go('supply:'+c.id,'采购原单'),go('recovery:'+c.id,'差异与索赔'),go('standards:'+c.id,'验布标准'),c.room?go('remnant:'+c.id,'实耗与余布'):'')+
    (can?U.title(OfficeStandards.ref(OfficeStandards.active(s,c)))+hint(OfficeStandards.label(OfficeStandards.active(s,c))+' · 色卡相符。按一张到料单一卷主料。任一超限整卷退供，仅有疵点则扣除实际裁损。'):''),
    tag(P.colors[c.d.tone][0])),panel('实收与可用长度',proofList||empty('尚无主料实收。请先登记到料。'),title),'equal')
 }
 U.page('making',()=>{
  const c=lot(),s=U.state
  if(!c?.purchase)return empty('签发生产委托后可核工序与主料。',go('supply','去采购'))
  const view=U.path[2]==='cloth'?'cloth':'pace'
  return heading('工序与验布','',actions(go('supply:'+c.id,'采购齐套'),go('plan:'+c.id,'产能日历')))+
   '<div class="ocIntro">'+product(c)+U.listProducts('making',candidates(),c)+U.tabs([['pace','工时排产'],['cloth','逐卷验布']],view,'go:making:'+c.id)+'</div>'+
   (view==='cloth'?cloth(s,c):shifts(s,c))
 })
 watch('omPace',(f,h)=>{
  const target=one('.omPlan')
  if(!target)return
  try{
   target.innerHTML=explain(U.state,lot(),getPace(f))
   one('[type=submit]',h).disabled=false
  }catch(err){
   target.innerHTML=hint(e(err.message),true)
   one('[type=submit]',h).disabled=true
  }
 })
 const active=()=>one('form[data-live=omPace]')
 command('omBoost',([i])=>{
  const h=active(),el=h.elements['people'+i]
  el.value=+el.value+1;U.update(h)
  if(!U.small())el.focus({preventScroll:true})
 })
 command('omDefault',()=>{
  const h=active(),p=M.standard(lot())
  for(const k of ['minutes','efficiency'])h.elements[k].value=p[k]
  for(const k of ['people','time'])p[k].forEach((n,i)=>h.elements[k+i].value=n)
  U.update(h)
 })
 submit('omPlan',(f,[id])=>{
  const c=lot(),d={...getPace(f),note:f.v('note')},x=M.preview(U.state,c,d)
  const confirm=()=>post('setPace',d,+id,'plan:'+id)
  if(c.plan||x.plan.late)U.ask('确认重排这张工单',product(c)+hint((c.plan?'原班次将释放。':'')+'预计完工 D'+x.plan.end+'，'+(x.plan.late?'晚 '+x.plan.late+' 天。':'可按期。')),'确认排期',confirm)
  else confirm()
 })
 const readRoll=(f,seq)=>({arrival:+seq,dye:f.v('dye').toUpperCase(),width:f.n('width'),shrink:f.n('shrink'),shade:f.n('shade'),defect:f.n('defect'),note:f.v('note')})
 command('omTest',([seq])=>{
  const c=lot(),x=M.rollList(U.state,c).find(r=>r.seq===+seq)
  pane('逐卷验布',product(c)+form('omTest:'+seq,
   grid(input('染缸号','dye','DY-'+P.pad(c.id,3)+'A')+select('色卡比对','shade',['对样一致','色差退供'],0))+
   grid(number('实测门幅 · cm','width',150)+number('缩水率 · %','shrink',2))+
   number('疵点裁损 · cm','defect',0)+area('验布记录','note','已按模拟封样核对色卡、门幅、缩水与裁损。',2,100)+
   '<div class="omInspect" aria-live="polite"></div>','登记检验','omInspect'),x.roll+' · 实收 '+material(x.left))
 })
 watch('omInspect',(f,h)=>{
  const target=one('.omInspect',h)
  try{
   const v=M.evaluate(U.state,lot(),readRoll(f,h.dataset.submitOf.split(':')[1]))
   target.innerHTML=values([['可用',material(v.usable)],['新增退供',material(v.loss),v.loss?'warm':'lime']])+hint(v.why+(v.loss?'。原委托将重新计算待补量。':''),!!v.loss)
   one('[type=submit]',h).disabled=false
  }catch(error){
   target.innerHTML=hint(e(error.message),true);one('[type=submit]',h).disabled=true
  }
 })
 submit('omTest',(f,[seq])=>post('inspectRoll',readRoll(f,seq),lot().id))
 command('omTies',([seq])=>{
  const c=lot(),ties=c.room.ties.filter(t=>t.parts.some(p=>p.seq===+seq))
  pane('面料流向',ties.map(t=>row('go:floor:'+c.id+':'+t.no,t.serial,W.label(t),material(t.parts.find(p=>p.seq===+seq).use))).join('')+
   (c.room.previous?hint('分扎前已报工 '+c.room.previous+' 件，仅有汇总数。'):'')+
   actions(go('rolls:'+c.id+':'+seq,'追到包裹与订单 →','main')),code(c))
 })
 U.outside=(c,t)=>{
  const x=t.outside
  if(!x)return actions(btn('omOutside:'+c.id+':'+t.no,'签发外发工序 ↗','flat'))
  if(x.done)return hint(M.jobs[x.task]+'已收齐，验收 '+x.ok+' 件。')
  const job=(x.away?'omBack':'omRedo')+':'+c.id+':'+t.no
  const body=x.away?grid(number('本次收回','qty',x.away)+number('其中不良','failed',0)):number('预计交回 · D','due',U.state.day+1)
  return U.title(M.jobs[x.task]+' · '+OfficeDelay.location(x),tag('交回 D'+x.due,U.state.day>x.due?'hot':'sky'))+
   (x.away?go('delay:'+c.id+':'+t.no,x.response?'看交接安排 ↗':'外发延期与换线 ↗','flat'):'')+
   values([['待收',x.away+' 件'],['通过',x.ok+' 件','lime'],['需返工',x.redo+' 件',x.redo?'warm':'']])+
   form(job,body+area('处理记录','note',x.away?'按扎单号与封样核对交回数量。':'仅退回本扎待返工件。',2,100),x.away?'登记收回与质检':'重发 '+x.redo+' 件')
 }
 command('omOutside',([id,no])=>{
  const c=U.state.cards[id-1],t=W.get(c,+no)
  pane('外发工序',product(c)+form('omSend:'+id+':'+no,grid(select('工序','task',M.jobs,c.d.pattern===2?1:0)+select('协作组','vendor',M.venues,0))+
   number('预计交回 · D','due',U.state.day+1)+area('外发说明','note','按封样与本扎编号加工，收回后逐件验收。',2,100)+
   hint('整扎流转，检验收齐后才可报工。工费已含在原委托内。只记录本机模拟单，不通知工厂。'),'整扎外发 '+t.qty+' 件'),t.serial)
 })
 submit('omSend',(f,[id,no])=>post('sendWork',{no:+no,vendor:f.n('vendor'),task:f.n('task'),due:f.n('due'),note:f.v('note')},+id))
 submit('omBack',(f,[id,no])=>post('checkWork',{no:+no,qty:f.n('qty'),failed:f.n('failed'),note:f.v('note')},+id))
 submit('omRedo',(f,[id,no])=>post('redoWork',{no:+no,due:f.n('due'),note:f.v('note')},+id))
})()
