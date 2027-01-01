// Turn an inspected cloth exception into a scoped rule. Practice never posts.
;(()=>{
 const U=OfficeUI,S=OfficeStandards,P=OfficeProduct,R=OfficeRevision
 const {e,btn,go,tag,hint,actions,values,row,empty,heading,panel,split,form,grid,number,select,area,post,one,pane}=U
 const proof=n=>btn('proof:'+n,'凭证 #'+n,'flat')
 const sample=()=>U.fresh()?btn('newScene:standard','演练缩水退供','main'):'<a href="#office/start/standard" target="_blank" rel="noopener" class="ofBtn main">新页演练缩水退供 ↗</a>'
 const mark=(n,x)=>tag(n?'退供':'可用',n?'warm':x?'lime':'sky')
 const fabric=c=>P.fabrics[c.d.fabric][0]
 const note=v=>v.width+' cm　/　'+v.shrink+'%　/　'+(v.shade?'色差':'同色')
 const extra=z=>z.more||z.candidate.extra>z.baseline.extra
 const current=id=>U.state.cards[id-1]
 function review(z){
  const a=z.baseline,b=z.candidate
  const score=(name,x,y)=>'<div class="osScale"><span>'+name+'</span><b>'+x+' → '+y+'</b>'+
   '<span class="osMarks">'+z.set.map((t,i)=>'<i class="'+(i<y?(y>x?'risk':'lit'):'')+'"></i>').join('')+'</span></div>'
  return '<div class="osEffect">'+score('漏放',a.miss,b.miss)+score('误退',a.extra,b.extra)+'</div>'+
   hint('7 卷带参考答案的练习样本 · 左为原标准，右为试行值。仅测整卷退供，不含疵点裁损。')+
   '<div class="osCloth">'+z.set.map((v,i)=>'<div class="'+(v.before!==v.after?'changed':'')+'"><span><b>0'+(i+1)+'</b> '+note(v)+'</span>'+
    '<span>'+mark(v.before)+' → '+mark(v.after,true)+'</span><strong class="'+(v.after!==v.reject?'risk':'')+'">'+(v.after===v.reject?'符合':v.after?'误退':'漏放')+'</strong></div>').join('')+'</div>'+
   U.title('本账套同面料回放',tag(z.rows.length+' 卷'))+hint(z.more?'若当时按试行值检查，将额外整退 '+z.more+' 卷，涉及原可用料 '+P.qtyLabel(z.cm,0)+'。':'试行值不会新增整卷退供。',!!z.more)+
   z.rows.map(r=>{
    const c=current(r.card),v=c.bolts.find(y=>y.seq===r.seq)
    return row('proof:'+v.seq,v.roll+'　'+v.dye,note(v)+' · '+S.ref({seq:v.rule})+' · '+v.why,r.before===r.after?'无变化':'新增退供')
   }).join('')+hint('业务记录只比较新旧门槛，无法据此认定误退。原有库存及记录保持不变。')
 }
 const read=f=>({source:f.n('source'),width:f.n('width'),shrink:f.n('shrink'),days:f.n('days'),note:f.v('note')})
 function editor(s,c,r){
  const list=(c.bolts||[]).filter(x=>x.loss).map(x=>[x.seq,x.roll+' · '+x.why])
  if(!list.length)return empty('需先有一笔本批退供或裁损记录。',actions(go('making:'+c.id+':cloth','查看到料'),sample()))
  if(r.width===175&&r.shrink===0)return hint('已达演练允许的最严标准。')
  return form('osPropose:'+c.id,select('异常来源','source',list,list.at(-1)[0])+
   grid(number('最低门幅 · cm','width',r.width+(r.shrink===0?1:0))+number('最高缩水率 · %','shrink',Math.max(0,r.shrink-1))+number('试行天数','days',14),3)+
   '<div class="osPreview" aria-live="polite"></div>'+area('变更理由与验证办法','note','',2,120),'提交主管复核','osPropose')
 }
 U.watch('osPropose',(f,h)=>{
  const preview=one('.osPreview',h),submit=one('[type=submit]',h)
  try{
   const c=current(h.dataset.submitOf.split(':')[1]),d=read(f),z=S.replay(U.state,c,d)
   preview.innerHTML=review(z)
   submit.disabled=false
  }catch(err){preview.innerHTML=hint(e(err.message),true);submit.disabled=true}
 })
 U.submit('osPropose',(f,[id])=>post('suggestRule',read(f),+id,s=>S.route(S.pending(s,s.cards[id-1]))))
 function detail(s,c,x){
  const z=x.snapshot,why=x.review?'':S.stale(s,c,x)
  const origin=c.bolts.find(v=>v.seq===x.source)
  const intro=hint(origin.roll+' · '+origin.why+'　/　'+S.label(x)+' · '+x.days+' 天')+
   hint('品控　'+e(x.note))+actions(proof(x.seq),proof(x.source))+review(z)
  if(!x.review)return intro+(why?hint(why,true):'')+form('osJudge:'+c.id+':'+x.seq,
   select('主管复核','pass',why?[[0,'退回重测']]:[[1,'批准试行'],[0,'退回重测']],why?0:1)+
   (extra(z)&&!why?U.tick('已评估误退和新增退供对齐料及交期的影响','acceptExtra'):'')+
   area('复核依据','note','',2,120),'确认复核')
  const action=S.usable(s,x)?btn('osRevert:'+c.id+':'+x.seq,'撤回试行','flat'):''
  return intro+hint('主管　'+e(x.review.note)+(x.review.pass?' · D'+x.review.day+' 至 D'+x.until:''))+
   (x.off?hint('D'+x.off.day+' 撤回　'+e(x.off.note))+proof(x.off.seq):'')+
   actions(proof(x.review.seq),go('making:'+c.id+':cloth','按当前标准验布 →','main'),action,go('standards:'+c.id,'返回标准'))
 }
 U.submit('osJudge',(f,[id,seq])=>post('reviewRule',{rule:+seq,pass:!!f.n('pass'),acceptExtra:f.check('acceptExtra'),note:f.v('note')},+id))
 U.command('osRevert',([id,seq])=>pane('撤回试行',form('osRevert:'+id+':'+seq,hint('后续验布将采用最近仍有效的版本。已经验过的布卷保留原结论。')+area('撤回原因','note','',2,120),'确认撤回')))
 U.submit('osRevert',(f,[id,seq])=>post('withdrawRule',{rule:+seq,note:f.v('note')},+id))
 U.command('osPractice',([id,n,answer])=>{
  const c=current(id),r=S.active(U.state,c),i=+n,v=S.tests[i],stop=S.failed(v,r)
  const verdict=answer===undefined?'':hint((+answer===+stop?'答对了。':'请再核对。')+(stop?'这卷应退供。':'这卷可接收。')+
   (v.shade?'色卡不符。':v.width<r.width?'门幅不足。':v.shrink>r.shrink?'缩水超限。':'实测符合当前标准。'),+answer!==+stop)
  const step='osPractice:'+id+':'
  pane('按现行标准判定',hint(fabric(c)+'　·　'+S.label(r)+' · 色卡须相符')+
   values([['门幅',v.width+' cm'],['缩水率',v.shrink+'%'],['色卡',v.shade?'色差':'相符'],['疵点','无']])+verdict+
   (verdict?actions(btn(step+((i+1)%S.tests.length),i===S.tests.length-1?'再练一次':'下一卷 →','main'),btn('dismiss','结束练习')):
   actions(btn(step+i+':0','接收'),btn(step+i+':1','整卷退供')))+hint('练习按现行标准判分。回放中的参考答案只用于评估门槛。练习不记入业务账。'),
   '验布练习　/　'+(i+1)+' / '+S.tests.length)
 })
 U.page('standards',()=>{
  const s=U.state,cards=s.cards.filter(c=>c.purchase)
  const c=cards.includes(U.selected())?U.selected():cards.find(c=>c.bolts?.some(v=>v.loss))||cards.find(c=>OfficeMaking.canPlan(c))||cards[0]
  const head=heading('验布标准','质量管理　/　同面料试行',actions(c?U.listProducts('standards',cards,c):'',go('making','工序与验布')))
  if(!c)return head+empty('本账套尚无生产委托。',sample())
  const r=S.active(s,c),records=S.all(s).filter(x=>x.fabric===c.d.fabric).reverse()
  const x=records.find(x=>x.seq===+U.path[2]&&x.card===c.id)||S.pending(s,c)
  const rows=records.map(v=>row('go:'+S.route(v),S.ref(v)+'　·　'+U.code(current(v.card)),S.label(v),S.state(s,v))).join('')
  const history=S.samples(s,c.d.fabric).sort((a,b)=>b.v.seq-a.v.seq)
  const problems=history.filter(a=>a.v.loss),newer=history.filter(a=>a.v.rule===r.seq)
  const trial=r.seq?panel('试行结果',values([['已检',newer.length+' 卷'],['退供或裁损',newer.filter(a=>a.v.loss).length+' 卷']])+
   (newer.length?'':hint('暂无采用本次标准的检验记录。')),proof(r.review.seq)):''
  const left=panel(fabric(c),U.product(c)+values([['最低门幅',r.width+' cm'],['最高缩水率',r.shrink+'%'],['色卡','同色'],['有效期',r.until?'至 D'+r.until:'基础标准']])+
   hint('同面料跨款生效，试行期内的待验主料必须逐卷检验。已完工批次可追溯。')+
   actions(btn('osPractice:'+c.id+':0','练习判定'),go('making:'+c.id+':cloth','逐卷验布 →')),tag(S.ref(r),'lime'))+
   trial+(rows?panel('版本记录',rows):'')+
   (problems.length?panel('同面料异常',problems.slice(0,4).map(({c:b,v})=>row('proof:'+v.seq,v.dye+' · '+U.code(b),v.why+' · '+note(v),P.qtyLabel(v.loss,0))).join('')+
    actions(go('recovery:'+problems[0].c.id,'核对最近一次供货差异','flat')),tag(problems.length+' / '+history.length+' 卷','warm')):'')
  return head+split(left,panel(x?S.ref(x)+' · '+S.state(s,x):'新标准试算',x?detail(s,current(x.card),x):editor(s,c,r)),'equal')
 })
 U.fabricMemory=d=>{
  const s=U.state,changes=R.all(s).filter(v=>v.review?.pass&&current(v.target).d.shape===d.shape),last=changes.at(-1)
  const samples=S.samples(s,d.fabric).filter(a=>a.v.loss),source=samples.at(-1),r=S.current(s,d.fabric)
  if(!last&&!source&&!r.seq)return ''
  const prior=last?current(last.target):null
  return panel('打样前核对',(r.seq?row('go:'+S.route(r),S.ref(r)+' · 同面料试行',S.label(r),'查标准'):'')+
   (source?row('go:standards:'+source.c.id,P.fabrics[d.fabric][0]+' · '+samples.length+' 卷退供或裁损',source.v.dye+'　'+source.v.why,'核门幅与缩水'):'')+
   (last?row('go:'+R.route(last),P.shapes[d.shape]+' · '+R.ref(last),U.code(prior)+'　'+e(last.note),'查改版'):'')+
   hint('同版型或面料的历史记录仅用于提示。本次仍需独立打样复测。'))
 }
})()
