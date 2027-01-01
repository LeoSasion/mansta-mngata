// Navigate from a mixed-size order to its settlement, the physical
// package, and the follow-up performed in another workstation.
;(()=>{
 const U=OfficeUI,P=OfficeProduct,B=SeasonBook,O=OfficeBook,L=OfficeLines,R=OfficeResolution,V=OfficeVoice
 const {one,e,heading,title,tag,ico,btn,go,panel,form,number,select,area,hint,actions,values,empty,product,code,split,row,command,watch,submit,pane,post,money,sizes}=U
 const modes=[['size','尺码'],['style','款色版本'],['store','渠道'],['batch','款批'],['media','素材版本']]
 const mode=()=>modes.some(x=>x[0]===U.path[2])?U.path[2]:'size'
 const scope=()=>U.state.cards.filter(c=>c.production&&(!U.selected()||c===U.selected()))
 const location=(c,o)=>'cause:'+c.id+':'+o.id
 const proof=seq=>btn('proof:'+seq,'凭证 #'+seq,'flat')
 const marker=(c,o,b)=>L.marked(c,o,b.at)
 const numbers=(c,o,b)=>L.count(marker(c,o,b))+' / '+B.sum(b.lots)+' 件'
 const markRow=(c,o,b,m)=>{
  const t=OfficeWorkshop.get(c,m.no)
  const dye=t.parts.map(x=>c.bolts?.find(v=>v.arrival===x.seq)?.dye).filter(Boolean)
  return '<div class="ocLine"><div><b>'+t.serial+' · '+sizes[m.sku]+' × '+m.qty+'</b><small>'+t.parts.map(x=>x.roll).join(' · ')+(dye.length?' · '+dye.join(' · '):'')+'</small></div>'+
   actions(go('floor:'+c.id+':'+t.no,'看工票','flat'),...t.parts.map(p=>go('rolls:'+c.id+':'+p.seq+':roll:'+m.seq,p.roll+' 去向','flat')),b.state==='held'?btn('olRelease:'+c.id+':'+o.id+':'+m.seq,'解绑','flat'):'')+'</div>'
 }
 U.tieLinks=(c,o,b)=>{
  if(!c.room||o.status==='void')return ''
  const can=L.candidates(c,o,b.at),list=marker(c,o,b)
  return title('关联裁剪扎号',tag(numbers(c,o,b)))+list.map(m=>markRow(c,o,b,m)).join('')+
   (can.length?btn('olMark:'+c.id+':'+o.id+':'+b.at,'绑定已拣货品','')+hint('按实物工票选扎号。退拣会解除本包关联。'):!list.length?hint('无可关联的已拣工票。未分扎的货品只追到款批。'):'')
 }
 command('olMark',([id,no,at])=>{
  const {c,o}=U.lookup(id,no),opts=L.candidates(c,o,+at)
  const labels=opts.map(({t,can})=>[t.no,t.serial+' · '+sizes[t.sku]+' · 可关联 '+can+' 件'])
  pane('绑定实际工票',product(c)+form('olMark:'+id+':'+no+':'+at,select('裁剪扎号','no',labels,opts[0].t.no)+number('本次关联 · 件','qty',1)+hint('只记录来源，不重复扣减库存。已出库的绑定不可更改。'),'确认绑定'),O.refOf(c,o.id)+' · '+B.depots[at])
 })
 submit('olMark',(f,[id,no,at])=>post('markTie',{id:+no,at:+at,no:f.n('no'),qty:f.n('qty')},+id))
 command('olRelease',([i,n,seq])=>pane('解除工票关联',form('olRelease:'+i+':'+n+':'+seq,area('解除原因','note','',2,100),'确认解绑')))
 submit('olRelease',(f,[id,n,seq])=>post('releaseTie',{id:+n,mark:+seq,note:f.v('note')},+id))
 const entries=(c,o)=>R.issues(c).filter(x=>!o||x.order===o.id)
 const caseRow=(c,x)=>row('go:'+R.target(c,x),R.ref(x)+' · '+R.kinds[x.kind][0],x.signal.note+' · '+O.refOf(c,x.order)+' · D'+x.due,tag(R.status(U.state,c,x),x.closed?'lime':x.due<U.state.day?'hot':'sky'))
 const entry=(c,o)=>{
  const signals=R.source(U.state,c,o)
  const ref=O.refOf(c,o.id)
  const fact=signals[0]
  return row('go:'+location(c,o),ref+'　'+code(c),B.stores[o.store][0]+' · '+B.mix(o.items)+(fact?' · '+fact.type+' / '+fact.note:''),L.posted(o)?money(L.byOrder(c,o).amounts.gain):'待结算')
 }
 function overview(s,cards){
  const c=U.selected(),by=mode(),groups=L.groups(s,c?.id||0,by)
  const orders=cards.flatMap(lot=>L.stores(lot).map(o=>({lot,o,weight:R.source(s,lot,o)[0]?.seq||0}))).sort((a,b)=>b.weight-a.weight)
  const cases=cards.flatMap(c=>entries(c).map(t=>({c,t}))).sort((a,b)=>Number(!!a.t.closed)-Number(!!b.t.closed)||b.t.seq-a.t.seq)
  const full=L.aggregate(groups.map(x=>x.facts)),book=L.aggregate(groups.map(x=>x.book))
  const max=Math.max(1,...groups.map(r=>r.facts.units))
  const data=groups.map((r,k)=>{
   const a=r.facts
   return '<button type="button" data-of="olGroup:'+k+'" class="olGroup"><b>'+e(r.key)+'</b><div><div class="olTrack" style="--total:'+a.units*100/max+'%;--back:'+a.returned*100/a.units+'%"><i></i></div>'+
    '<small>'+r.n+' 单 · 签收 '+a.units+' 件 · 已退 '+a.returned+' · 换码 '+a.changed+(r.pending?' · 在办 '+r.pending:'')+'</small></div>'+
    '<strong>'+(r.posted.length?money(r.book.gain):'待结算')+' '+ico('next')+'</strong></button>'
  }).join('')
  const nav=heading('售后追因与贡献',c?code(c):'',actions(c?go('cause','所有款批','flat'):'',go('signals'+(c?':'+c.id:''),'反馈对照'),go('traffic'+(c?':'+c.id:''),'素材复盘'),go('voice','评价改版'),go('books','结账复盘'),btn('olCSV','导出分摊','flat')))
  const left=panel('签收件数与已结贡献',U.tabs(modes,by,'go:cause:'+(c?.id||0))+
   (data?'<div class="olLegend"><span>净留件</span><span>退款确认</span></div>'+data+hint('按原购码看退货。换码按补发件次，售后在办单列。点选分组核对原单。'):empty('暂无签收件。',go('orders','查看订单'))),
   btn('olFilter','筛选款批','flat'))
  const risk=cases.length?panel('改进跟进',cases.map(v=>caseRow(v.c,v.t)).join(''),tag(cases.filter(a=>!a.t.closed).length+' 件在办')):''
  const pending=orders.filter(x=>x.weight)
  const roster=panel('从订单追溯',pending.map(v=>entry(v.lot,v.o)).join('')+(pending.length?'':hint('尚无售后或评价，可从下方订单核对分摊。'))+
   (orders.length>pending.length?'<details class="ofDetails"'+(orders.length<=6?' open':'')+'><summary>其他订单 · '+(orders.length-pending.length)+'</summary>'+orders.filter(v=>!v.weight).map(v=>entry(v.lot,v.o)).join('')+'</details>':''),go('service','售后服务','flat'))
  return nav+values([['已签收',full.units+' 件'],['确认退货',full.returned+' 件','warm'],['已结净销',money(book.net)],['已结销售贡献',money(book.gain),'lime']])+split(left+hint('仅看已签收订单。已结贡献按原结算和已核准的跨期调整汇总，批次报损留在结账复盘。样本有限，不能直接判定质量责任。'),risk+roster)
 }
 command('olFilter',()=>pane('筛选款批',go('cause:0:'+mode(),'全部款批')+U.state.cards.filter(c=>c.production).map(c=>row('go:cause:'+c.id+':'+mode(),product(c),'V'+c.rev+' · '+L.stores(c).length+' 笔订单')).join('')))
 command('olGroup',([n])=>{
  const s=U.state,x=L.groups(s,U.selected()?.id||0,mode())[n],a=x.facts
  const orders=[...x.orders].map(key=>{
   const [id,no]=key.split(':'),{c,o}=U.lookup(id,no)
   const lines=x.lines.filter(v=>v.id===c.id&&v.order===o.id),book=x.posted.filter(v=>v.id===c.id&&v.order===o.id)
   return row('go:'+location(c,o),O.refOf(c,o.id),lines.map(v=>sizes[v.sku]+' × '+v.units+' · 退 '+v.returned).join('　'),book.length?money(L.aggregate(book).gain):'待结算')
  })
  pane(e(x.key),values([['签收',a.units+' 件'],['已退',a.returned+' 件'],['已结贡献',money(x.book.gain)]])+orders.join('')+
   (x.notes.length?title('评价线索')+x.notes.map(v=>row('proof:'+v.seq,V.topics[v.topic][0],e(v.note),v.stars+' 星')).join(''):'')+
   hint('这里列本组分摊金额。评价、退货与换码分别记录，同一笔订单可以同时出现。'),x.n+' 笔原单')
 })
 const lineFields=[['优惠前金额','gross'],['优惠','discount'],['退款确认','refund'],['净销售','net'],['渠道费','fee'],['投放','ads'],['发货运费','outbound'],['退换运费','reverse'],['留件成本','cost'],['销售贡献','gain']]
 command('olCSV',()=>{
  const list=scope().flatMap(c=>L.stores(c).flatMap(o=>L.allocate(c,o).map(v=>[P.key(c),O.refOf(c,o.id),B.stores[o.store][0],c.refs[o.id-1].link.art,sizes[v.sku],v.units,v.kept,v.returned,v.changed,...lineFields.map(r=>v[r[1]]/100),v.estimated?'混码分摊':''])))
  U.csv('已结订单分摊',[['批次','订单','渠道','素材凭证','原码','原购','净留','已退','换码',...lineFields.map(r=>r[0]+' · 元'),'估算标记'],...list])
 })
 function breakdown(x){
  const {c,o}=x,registered=L.allocate(c,o)
  const entries=(actual)=>{
   const a=actual?registered:L.allocate(c,o,false),sum=L.aggregate(a)
   return U.table(['分项',...a.map(r=>sizes[r.sku]+' × '+r.units),'合计'],[
    ['原购 / 净留',...a.concat(sum).map(r=>r.units+' / '+r.kept)],
    ...lineFields.map(([name,key])=>[name,...a.concat(sum).map(r=>money(r[key]))])
   ],'olCost')+(a.some(r=>r.estimated)?hint('换码后同码货品混合，退换件按当时各原码剩余量分摊，无法判定具体实物。',true):'')
  }
  return panel(x.posted?'按原购码分摊':'当前试算 · 未结',entries(x.posted)+
   (o.adjustment?'<details class="ofDetails"><summary>跨期调整尚未结算 · 查看当前试算</summary>'+entries(false)+'</details>':'')+
   hint('投放按原购件数，发货运费按每包内的件数，退换运费归到相关原购码。分摊尾差按余数从大到小补齐。')+
   (x.bills.length?title('结算原单')+values([['实收净额',money(x.paid)],['未核净额',money(x.remaining)]])+x.bills.map(d=>row('go:cash:'+c.id+':'+(c.production.cash.docs.indexOf(d)+1),d.ref,d.party,money(d.due))).join(''):''),
   btn('proof:'+x.link.seq,'下单凭证 ↗','flat'))
 }
 function trace(x){
  const {c,o,link}=x
  const marks=L.marked(c,o)
  const details=o.boxes.map(b=>'<div class="ocLine"><b>'+B.depots[b.at]+'</b>'+go('ship:'+c.id+':'+o.id+':'+b.at,'已关联 '+numbers(c,o,b),'flat')+'</div>'+
    marker(c,o,b).map(m=>markRow(c,o,b,m)).join('')).join('')
  return panel('从商品页到实物',row('proof:'+link.art,link.listing,'下单时的素材版本','#'+link.art)+
   (link.clip?row('proof:'+link.clip,'下单时的短片','','#'+link.clip):'')+
   details+(L.count(marks)<o.n?hint('未绑定部分仅追溯至款批。原包关联不能直接证明某件退品来自对应扎号。'):'')+
   actions(go('making:'+c.id+':cloth','查布卷'),go('trace:'+c.id,'批次排查'),go('content:'+c.id,'当前商品页','flat')))
 }
 function detail(s,c,o){
  const x=L.byOrder(c,o),events=R.source(s,c,o),ref=O.refOf(c,o.id),existing=entries(c,o)
  const active=R.find(c,+U.path[3])
  const signal=events.map(v=>'<div class="ocLine"><div><b>'+v.type+' · '+v.note+'</b><small>D'+v.when+' · '+sizes[v.sku]+' 码 · #'+v.seq+'</small></div>'+
   actions(proof(v.seq),btn('olOpen:'+v.seq,'立改进单'))+'</div>').join('')
  const feedback=panel('售后与评价',(signal||hint('还没有这笔订单的退换或评价记录。'))+
   actions(btn('chat:'+c.id+':'+o.id,'订单会话','flat'),go('voice:'+c.id+':'+o.id,'评价与改版','flat'),go('service:'+c.id+':'+o.id,'办理售后','flat')))
  const list=existing.filter(t=>t!==active).map(t=>caseRow(c,t)).join('')
  const v=V.get(c,o.id),topic=v&&v.topic<9?v.topic:o.returns.some(b=>b.reason===0)?9:6
  const top=heading(ref,'订单贡献　/　'+B.stores[o.store][0],actions(go(OfficeSignals.route(c,topic,v?.sku??-1),'同版反馈'),go('cause:'+c.id,'本批追因'),go('order:'+c.id+':'+o.id,'回原单 →')))
  const current=active?.order===o.id?caseView(c,o,active):''
  return top+values([['原购',o.n+' 件'],['确认退货',x.estimate.returned+' 件'],['已结贡献',x.posted?money(x.amounts.gain):'待结算','lime'],['实收净额',money(x.paid)]])+
   split(current+list+feedback+trace(x),breakdown(x),'equal')
 }
 U.page('cause',()=>{
  const s=U.state,c=U.selected(),o=c?.production?.orders[+U.path[2]-1]
  if(o&&o.status!=='void')return detail(s,c,o)
  return overview(s,scope())
 })
 const context=()=>{
  const c=U.selected(),o=c.production.orders[+U.path[2]-1],x=R.find(c,+U.path[3])
  return {c,o,x}
 }
 function decide(c,o,signal,x,note){
  const choices=R.kinds.flatMap(([label,role],k)=>R.available(c,o,signal.sku,k)?[[k,label+' · '+O.roles[role]]]:[])
  const key=x?.kind??signal.kind
  const value=choices.some(v=>v[0]===key)?key:choices[0][0]
  return form((x?'olChange:':'olRaise:')+signal.seq,select('处置路径','kind',choices,value)+
   '<div class="olGoal"></div>'+number('处理期限 · D','due',Math.max(U.state.day,x?.due??U.state.day+2))+
   area(x?'调整原因':'排查目标','note',x?'':note||'根据'+signal.note+'核实原单，记录处置结果并提交验收。',3,120),x?'确认调整':'创建改进单','olGoal')
 }
 U.reviewSignal=({c,o,signal,kind,note})=>{
  U.navigate(location(c,o))
  pane('复核排查建议',product(c)+hint(signal.type+' · '+signal.note)+decide(c,o,{...signal,kind},null,note),O.refOf(c,o.id))
 }
 watch('olGoal',(f,h)=>{one('.olGoal',h).innerHTML=hint(R.kinds[f.n('kind')][3])})
 command('olOpen',([seq])=>{
  const {c,o}=context(),signal=R.source(U.state,c,o).find(v=>v.seq===+seq)
  pane('售后改进单',product(c)+hint(signal.type+' · '+signal.note)+decide(c,o,signal),O.refOf(c,o.id))
 })
 command('olAdjust',()=>{
  const {c,o,x}=context()
  pane('调整改进单',product(c)+decide(c,o,x.signal,x),R.ref(x))
 })
 const request=f=>({kind:f.n('kind'),due:f.n('due'),note:f.v('note')})
 submit('olRaise',(f,[seq])=>{
  const {c,o}=context()
  post('raiseIssue',{...request(f),id:o.id,source:+seq},c.id,location(c,o)+':'+(U.state.events.length+1))
 })
 submit('olChange',f=>{
  const {c,x}=context()
  post('caseChange',{...request(f),issue:x.seq},c.id)
 })
 function caseView(c,o,x){
  const s=U.state,r=R.latest(x),status=R.status(s,c,x),proofId=R.evidence(s,c,x),k=R.kinds[x.kind]
  const stage=x.closed?3:status==='待验收'?2:1
  const steps='<ol class="olFlow">'+['受理',O.roles[k[1]],'主管验收','完成'].map((a,i)=>'<li class="'+(i===stage?'current':i<stage?'done':'')+'">'+a+'</li>').join('')+'</ol>'
  const original=actions(proof(x.source),proof(x.seq),!x.closed?btn('olAdjust','改派 / 改期','flat'):'')
  const history=[...x.changes.map(v=>v.seq),...x.reports.flatMap(v=>[v.seq,v.reply])].filter(Boolean)
  const journal=history.length?'<details class="ofDetails"><summary>办理与复核凭证</summary>'+[...new Set(history)].sort((a,b)=>a-b).map(i=>row('proof:'+i,e(s.rows[i-1].label),e(s.rows[i-1].detail),'#'+i)).join('')+'</details>':''
  const proofLink=k[1]===5?btn('chat:'+c.id+':'+o.id+':5','去回复','main'):go(R.action(c,o.id,x.kind),k[2]+' →','main')
  const show=proofId?row('proof:'+proofId,'可核验的处理结果',e(s.rows[proofId-1].label),'#'+proofId):hint(k[3])
  const controls=x.closed?hint('验收结论　'+e(r.opinion))+proof(r.proof):status==='待验收'?
   show+hint(e(r.note))+form('olAudit',select('经营主管','pass',[[1,'通过'],[0,'退回补充']],1)+area('验收意见','note','',2,120),'提交验收'):
   (r?.opinion?hint('主管意见　'+e(r.opinion),true):'')+show+actions(proofLink)+
   (proofId?form('olResult',area('处置结果','note','',2,120),'提交主管验收'):'')
  return panel(R.ref(x)+' · '+k[0],steps+hint('限 D'+x.due+' · '+e(x.note))+original+controls+journal,tag(status,x.closed?'lime':'sky'))
 }
 submit('olResult',f=>{
  const {c,x}=context()
  post('caseResult',{issue:x.seq,proof:R.evidence(U.state,c,x),note:f.v('note')},c.id,U.where(),R.kinds[x.kind][1])
 })
 submit('olAudit',f=>{
  const {c,x}=context()
  post('caseReview',{issue:x.seq,pass:!!f.n('pass'),note:f.v('note')},c.id)
 })
})()
