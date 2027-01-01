// Compare a sealed reference with the current, editable technical drawing.
// Historical signals can be reopened from the original order or roll.
;(()=>{
 const U=OfficeUI,T=OfficeTrial,P=OfficeProduct,S=OfficeSignals,H=OfficeStandards
 const {btn,go,tag,code,e,sizes,actions,heading,row,panel,grid,hint,select,area,form,empty,split,money,pane,post}=U
 const sample=()=>U.fresh()?btn('newScene:tryout','体验换料改版','main'):'<a href="#office/start/tryout" target="_blank" rel="noopener" class="ofBtn">新页体验换料改版 ↗</a>'
 const sizeOK=(c,i)=>Number.isInteger(i)&&!!c.d.lots[i]
 const fabric=c=>P.fabrics[c.d.fabric][0]
 const ratio=(n,d)=>n+' / '+d+' 单'
 function model(){
  const s=U.state,c=U.selected()||s.cards.findLast(b=>T.current(b)||b.stage==='draft'&&T.candidates(s,b).length)||s.cards.at(-1)
  if(!c)return {s}
  const a=T.current(c),options=T.candidates(s,c)
  const source=options.find(b=>b.id===(a?.source??+U.path[2]))||options[0]
  const sku=a?.sku??OfficeVoice.source(s,c)?.sku??(sizeOK(c,+U.path[3])?+U.path[3]:sizeOK(c,1)?1:c.d.lots.findIndex(Boolean))
  return {s,c,a,options,sku,v:source?T.profile(s,c,source.id,sku):null}
 }
 function garment(c,sku,role){
  return '<button type="button" class="otxLook" data-of="go:design:'+c.id+'">'+
   '<span>'+role+' · V'+c.rev+'</span>'+OfficeArt.drawing(c.d,false,false,sku)+
   '<strong>'+code(c)+' ↗</strong></button>'
 }
 U.trialAdvice=(s,c)=>{
  const here=U.path[0]==='tryout'&&U.visibleBatch()===c
  const page=here?model():null
  const b=c||s.cards.findLast(x=>T.current(x)||x.stage==='draft'&&T.candidates(s,x).length)
  const active=T.current(b),ref=b&&(active?.source||T.candidates(s,b)[0]?.id)
  if(!ref)return hint('尚未找到适用的同类封样。请先选新款和参考样。')
  const sku=page?.sku??active?.sku??OfficeVoice.source(s,b)?.sku??(sizeOK(b,1)?1:b.d.lots.findIndex(Boolean))
  const v=page?.v||T.profile(s,b,ref,sku)
  const changed=P.fields.flatMap((k,i)=>v.diff[i]?[k+' '+v.base[i]+' → '+v.grade[i]+' cm']:[])
  const note=!active?(b.stage==='draft'?'待定回验方案':'未列入回验'):
   T.verified(b)?'本轮试穿已通过':T.pending(b)?'待试穿核验':b.stage==='revise'?'退修，需重新实测':'待本轮实测'
  const hit=v.matches[0],cloth=v.prior[0]?.x
  return row('go:tryout:'+b.id+':'+v.b.id+':'+sku,code(b)+' · '+sizes[sku]+' 码',
   changed.join('　')||'所选尺码的基础尺寸相同',note)+
   (hit?row('go:'+S.route(v.b,hit.i,sku),S.topics[hit.i]+' · '+hit.k+' / '+v.n+' 单','参考样 '+code(v.b)+' · 签收满 7 天','查原单'):hint('参考样暂缺同码尺寸反馈。'))+
   (cloth?row('proof:'+cloth.seq,cloth.roll+' · 缩水 '+cloth.shrink+'%','同料旧卷有退供。新卷须单独验收。','查验布'):hint('未查到同料旧卷退供记录。'))
 }
 function compare({c,v,sku}){
  const line=(k,prev,now,style=prev!==now)=>'<div class="'+(style?'diff':'')+'"><b>'+e(prev)+'</b><span>'+k+'</span><b>'+e(now)+'</b></div>'
  const grades=P.fields.map((k,i)=>line(k+' cm',v.base[i],v.grade[i])).join('')
  const fabricLine=line('面料',fabric(v.b),fabric(c))
  const price=v.cost?line('单件估价',money(v.cost),money(v.estimate),false):''
  return '<section class="otxCompare">'+garment(v.b,sku,'参考样衣')+
   '<div class="otxGrid">'+grades+fabricLine+line('工艺',P.patterns[v.b.d.pattern],P.patterns[c.d.pattern])+price+'</div>'+
   garment(c,sku,'本款 R'+c.edition)+'</section>'
 }
 function basis({s,c,v,sku}){
  const rule=H.active(s,c)
  const measurements=v.matches.map(({k,i})=>row('go:'+S.route(v.b,i,sku),S.topics[i]+' · '+ratio(k,v.n),sizes[sku]+' 码 · 签收满 7 天','原单')).join('')
  const roll=v.rolls.map(t=>row('proof:'+t.x.seq,t.x.roll+' · 缩水 '+t.x.shrink+'%',code(s.cards[t.id-1])+'　'+t.x.why,t.x.loss?tag('有退供','hot'):tag('通过','lime'))).join('')
  const foot=v.cost?hint('旧款取委托单价，新款按同一家工厂与当前数量试算。以本款审批后的委托为准。'):''
  const spec=panel('旧版穿着反馈',measurements||hint(v.n?'没有同尺码的尺寸反馈。':'尚无满 7 天的同尺码签收单。'),go('design:'+v.b.id,'查版次','flat'))
  const cloth=panel('同料验布记录',hint(fabric(c)+'　'+H.label(rule))+(roll||hint('未查到该面料的旧卷验收记录。'))+foot,
   v.prior.length?tag(v.prior.length+' 卷有退供','hot'):tag('历史参考'))
  return spec+cloth
 }
 function tests({c,a,v,sku}){
  if(!a){
   if(c.stage!=='draft'||c.retired)return panel('历史参照',hint('仅可在新样送样前列入本款回验。')+actions(go('design:'+c.id,'查看款档'),sample()))
   const prompt=(v.matches.length?'复核'+sizes[sku]+' 码「'+S.topics[v.matches[0].i]+'」反馈，':'对照旧样，')+'检查扣合与抬臂余量。'
   return panel('本款待验证',form('otxPlan:'+c.id+':'+v.b.id+':'+sku,
    select('穿着场景','use',T.uses,1)+area('试穿要求','note',prompt,2,120)+
    hint(v.b.d.fabric===c.d.fabric?'实测后登记试穿，主管再封样。':'面料已变更。试穿通过后才能封样，采购到料后还须逐卷验布。'),'列入本款回验'),tag(sizes[sku]+' 码','lime'))
  }
  const proof=btn('proof:'+a.seq,'计划 #'+a.seq,'flat')
  const notes=hint(T.uses[a.use]+' · '+e(a.note))
  const records=a.results.map(r=>row('proof:'+r.seq,'R'+r.edition+' · '+(r.pass?'试穿通过':'试穿退修'),e(r.note),'#'+r.seq)).reverse().join('')
  let action=''
  if(T.pending(c)){
   const seq=T.last(U.state,c)
   action=row('proof:'+seq,sizes[sku]+' 码实测合格',c.measurements.at(-1).actual.join(' / ')+' cm','#'+seq)+
    form('otxWear:'+c.id+':'+a.seq+':'+seq,
     grid(select('静态试穿','fit',[[-1,'请选择'],[0,'合身'],[1,'过紧或过松']],-1)+
      select('抬臂与转身','move',[[-1,'请选择'],[0,'活动自如'],[1,'牵拉或移位']],-1))+
     area('试穿记录','note','',2,120)+hint('任一项未通过将退回版房，修订后重新测量和试穿。'),'提交回验')
  }else if(c.stage==='draft')action=actions(btn('sample:'+c.id,'送样核对 →','main'),go('new:'+c.id+':edit','修改款档'),btn('otxDrop:'+c.id,'撤销计划','flat'))
  else if(c.stage==='sample')action=btn('measure:'+c.id,'实测 '+sizes[sku]+' 码 →','main')
  else if(c.stage==='revise')action=btn('reason:remake:'+c.id,'退修后重新送样 →','main')
  else if(c.stage==='proof')action=actions(btn('seal:'+c.id,'主管封样 →','main'),btn('reason:unseal:'+c.id,'退回修订'))
  else action=actions(go(OfficeData.link(c),OfficeData.card(c)[2]+' →','main'),c.purchase?go('making:'+c.id+':cloth','查本批验布'):'')
  const change=a.edition!==c.edition?hint('计划建立于 R'+a.edition+'。本次按最新样版 R'+c.edition+' 核对。',true):''
  const cloth=T.newFabric(c)?hint('换料须逐卷重新验收。已验 '+(c.bolts?.length||0)+' 卷。'):''
  return panel('本款回验',notes+change+action+records+cloth,proof)
 }
 function render(){
  const m=model(),{s,c,a,v,sku,options}=m
  if(!c)return heading('新品回验','版房　/　试穿与验布')+panel('',empty('先建款送样，或选择已准备的改版。',sample()))
  U.showBatch(c)
  const top=heading(e(c.d.name)+' · 新品回验',code(c)+'　/　'+sizes[sku]+' 码',
   go('design:'+c.id,'本款档案'))
  const picker=U.listProducts('tryout',s.cards,c,'本款')
  if(!v)return top+panel('',picker+empty('这款暂无更早封样的同类版型。可以先按本款规格送样。',actions(go('design:'+c.id,'核对款档'),sample())))
  const pick=a?go('design:'+v.b.id,'参考样 '+code(v.b),'flat'):select('参考样衣','compareTo',options.map(b=>[b.id,code(b)+' · V'+b.rev]),v.b.id,'data-route="tryout:'+c.id+'"')
  const swatch=(a||c.fromVoice)?tag(sizes[sku]+' 码回验','lime'):
   U.tabs(sizes.flatMap((label,i)=>c.d.lots[i]?[[i,label]]:[]),sku,'go:tryout:'+c.id+':'+v.b.id)
  const view='<div class="otxFilters">'+picker+pick+swatch+go(S.route(v.b,v.matches[0]?.i??6,sku),'反馈对照','flat')+'</div>'
  return top+view+compare(m)+split(tests(m),basis(m),'equal')
 }
 U.page('tryout',render)
 U.submit('otxPlan',(f,[id,source,sku])=>post('planTrial',{source:+source,sku:+sku,use:f.n('use'),note:f.v('note')},+id,'tryout:'+id))
 U.submit('otxWear',(f,[id,plan,measure])=>post('wearTrial',{plan:+plan,measure:+measure,fit:f.n('fit'),move:f.n('move'),note:f.v('note')},+id,'tryout:'+id))
 U.command('otxDrop',([id])=>{
  const x=T.current(U.state.cards[id-1])
  pane('撤销回验计划',hint('仅撤销额外的试穿计划。样衣实测和现行面料标准继续生效。')+
   form('otxDrop:'+id+':'+x.seq,area('主管说明','note','',2,120),'确认撤销'))
 })
 U.submit('otxDrop',(f,[id,plan])=>post('stopTrial',{plan:+plan,note:f.v('note')},+id,'tryout:'+id))
})()
