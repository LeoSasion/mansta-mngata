(()=>{
 const U=OfficeUI,O=OfficeBook,D=OfficeData,P=OfficeProduct,B=SeasonBook
 const {one,all,money,e,fmt,btn,go,hint,actions,pair,values,split,panel,grid,heading,label,select,table,form,row,empty,tabs,set,csv,formBox,page,command,submit,watch,pane}=U

 // A/B is computed by completing two journals. No slider mutates the live one.
 const presets=[
  ['多售 3 件',{m:7,l:4,back:1,cut:20,ads:20}],
  ['销量不变',{m:5,l:3,back:1,cut:20,ads:15}],
  ['退货增加',{m:7,l:4,back:4,cut:20,ads:20}],
  ['全部退回',{m:5,l:0,back:5,cut:0,ads:8}]
 ]
 let sample=null
 function figures(s){
  const x=D.totals(s.cards)
  x.netCost=0;x.fee=0;x.freight=0;x.ad=0;x.loss=0;x.nOrdered=0
  for(const c of s.cards){
   const t=c.production
   if(!t)continue
   const detail=B.totals(t)
   x.netCost+=detail.sold*t.base.unit
   x.loss+=detail.margin-detail.contribution
   x.fee+=detail.fee;x.freight+=detail.freight;x.ad+=detail.ad
   x.nOrdered+=B.sum(t.orders.filter(o=>o.status!=='void').map(o=>o.n))
  }
  return x
 }
 const metrics=[['nOrdered','下单件数',true],['sold','已结净销件数',true],['refund','退款'],['net','已结净销'],['netCost','净销成本'],['fee','渠道费'],['ad','投放费'],['freight','物流费用'],['loss','确认货损'],['contribution','已结贡献'],['free','可售库存',true],['value','库存货值'],['cash','净现金'],['receivable','待收'],['payable','待付']]
 const difference=(n,num=false)=>n?(n>0?'+':'')+(num?fmt(n):money(n)):'—'
 const series=(a,b)=>metrics.map(([k,name,count])=>[name,...[a[k],b[k]].map(x=>count?fmt(x):money(x)),difference(b[k]-a[k],!!count)])
 function contribution(a,b){
  const delta=b.contribution-a.contribution
  const moves=[['净销变化',b.net-a.net],['货品成本',a.netCost-b.netCost],['渠道费用',a.fee-b.fee],['投放费用',a.ad-b.ad],['物流费用',a.freight-b.freight],['货损',a.loss-b.loss]]
  const max=Math.max(1,...moves.map(r=>Math.abs(r[1])))
  P.must(B.sum(moves.map(r=>r[1]))===delta,'尚有未纳入的贡献项目。')
  return `<div class="ofDelta"><small>已结贡献差额　/　B − A</small>
   <strong class="${delta<0?'warm':'lime'}">${delta?difference(delta):money(0)}</strong>
   <div class="ofDual">${pair('A　已结贡献',money(a.contribution))+pair('B　已结贡献',money(b.contribution))}</div>
  </div><div class="ofCauses">${moves.map(([name,n])=>
   `<div><span>${name}</span><i><b style="--width:${Math.abs(n)*50/max}%" class="${n<0?'loss':''}"></b></i><code class="${n<0?'warm':n>0?'lime':''}">${difference(n)}</code></div>`).join('')}</div>`
 }
 const params=f=>({m:f.n('m'),l:f.n('l'),cut:f.n('cut')*100,ads:f.n('ads')*100,back:f.n('back')})
 const kpi=(name,k,n,max,unit)=>label(name,`<input name="${k}" type="range" value="${n}" min="${k==='m'?1:0}" max="${max}" step="1">`,`<b data-of-num="${k}" data-unit="${unit}">${n}${unit}</b>`)
 function plan(){
  const f=presets[0][1]
  const choices=panel('B　调整成交条件',
   actions(...presets.map(([n],i)=>btn('pricing:'+i,n)))+
   `<div class="ofPriceSliders">${kpi('单件优惠','cut',f.cut,20,' 元')+kpi('每件投放','ads',f.ads,100,' 元')+
    kpi('M 码成交','m',f.m,48,' 件')+kpi('L 码成交','l',f.l,36,' 件')+kpi('下期退回 M 码','back',f.back,f.m,' 件')}</div>`+
    '<div class="ofCombo"></div>')+
    panel('A　原价基线',values([['标价','¥419'],['每件投放','¥15'],['成交','5 M · 3 L'],['跨期退货','1 M']])+hint('云纹外套 120 件。两条路径沿用同一工厂、配码、成本和渠道。销量由你设定，不推断降价会带来多少新订单。'))
  return form('compare',split(choices,'<div class="ofTwin"></div>','equal')+'<div class="ofBreakout"></div>','','compare')
 }
 function list(selected,name,labelText,archives){
  return select(labelText,name,archives.map((v,i)=>[i,(v.current?'当前 · ':'')+v.name+'　'+v.n+' 笔']),selected)
 }
 function compareArchives(){
  const archives=U.archives()
  if(archives.length<2)return empty('当前标签页只有一个账套。可以从历史凭证接手，保留两套结果。',actions(go('story:here','按凭证接手','main'),btn('branchAt:'+U.state.rows.length,'复制当前账套')))
  const current=U.branch,prior=current?0:archives.length-1
  return panel('',form('compareArchive',
   grid(list(prior,'a','账套 A',archives)+list(current,'b','账套 B',archives))+'<div class="ofBooksCompare"></div>','','compareArchive'))
 }
 function view(){
  const workspace=U.path[1]==='books'
  return heading(workspace?'我的账套差在哪？':'少收 20 元，要多卖几件？',workspace?'进度与交接　/　按凭证核对':'经营推演　/　两条经营路径',
   tabs([['price','活动与退货'],['books','我的账套']],workspace?'books':'price','go:compare'))+
   (workspace?compareArchives():plan())
 }
 page('compare',view,()=>()=>{sample=null})
 command('pricing',([i])=>{
  const host=one('form[data-submit-of=compare]')
  host.elements.back.max=48
  set(host,presets[i][1])
 })
 const costAt=(a,d,c)=>{
  const unit=c.purchase.unit,k=B.stores[0][1],fees=1200+(d.back?800:0),price=c.d.price-d.cut
  const remain=price-unit-k-d.ads
  if(remain<=0)return null
  return Math.max(1,d.back,Math.ceil((a.contribution+d.back*(price-unit)+fees)/remain))
 }
 function breakdown(a,b){
  return panel('同口径明细',table(['指标','A','B','差额'],series(a,b))+hint('金额单位为元。差额按 B 减 A 计算。费用增加会拉低贡献，库存货值不等于收益。'),
   btn('compareCsv','导出对照表 ↓','flat'))
 }
 watch('compare',(f,h)=>{
  const slider=f.field('back')
  slider.max=f.n('m')
  for(const el of all('[data-of-num]',h))el.textContent=f.v(el.dataset.ofNum)+el.dataset.unit
  const a=OfficeCases.make('journey'),d=params(f),b=OfficeCases.make('journey',d)
  const x=figures(a),y=figures(b),c=b.cards[0]
  const threshold=costAt(x,d,c)
  one('.ofCombo',h).innerHTML=values([['到手价',money(c.d.price-d.cut)],['下单',d.m+d.l+' 件'],['净留存',y.sold+' 件']])
  sample={a,b,x,y,example:true}
  const msg=threshold>84?'即使售完 M、L 两码共 84 件，也无法追平基线。':threshold?
    '在退回 '+d.back+' 件不变时，至少成交 '+threshold+' 件才能追平基线'+(threshold>8?'，比原价多卖 '+(threshold-8)+' 件。':'。'):'当前费用下无法追平基线。'
  one('.ofTwin',h).innerHTML=panel('',contribution(x,y)+`<div class="ofNoteText">${msg}</div>`+
   hint('按单仓一包计算。平台按下单件数计费，退款不退投放与渠道费。')+
   actions(btn('compareProof:b','看 B 的 '+b.rows.length+' 笔凭证','main'),btn('compareProof:a','看 A 的凭证','flat')))
  one('.ofBreakout',h).innerHTML=breakdown(x,y)
 })
 submit('compare',()=>{})
 submit('compareArchive',()=>{})
 function compareBooks(f,host){
  const target=one('.ofBooksCompare',host),i=f.n('a'),j=f.n('b')
  if(i===j){target.innerHTML=hint('请选择不同的账套。',true);sample=null;return}
  try{
   const a=U.readBranch(i),b=U.readBranch(j),x=figures(a),y=figures(b)
   sample={a,b,x,y,example:false,idx:[i,j]}
   let n=0
   while(n<a.rows.length&&n<b.rows.length&&B.same(a.events[n],b.events[n]))n++
   const overview=(s,k,name)=>panel(name+'　/　D'+s.day,values([['款批',s.cards.length],['凭证',s.rows.length],['待办',D.tasks(s).length]])+
    (s.rows[n]?hint('首处变化　#'+(n+1)+'　'+e(s.rows[n].label)+'　'+e(s.rows[n].detail)):hint('已抵达该账套最后一笔。'))+
    actions(btn('compareProof:'+k,'查看记录 ↗','flat')))
   const common=n?'前 '+n+' 笔凭证相同。':'这两个账套没有相同的起始凭证。'
   target.innerHTML=hint(common+(a.day!==b.day?' 两边营业日不同，差额还包含办理进度的影响。':' 数据按各自最后一笔计算。'))+
    split(overview(a,'a','A')+overview(b,'b','B'),contribution(x,y),'equal')+breakdown(x,y)
  }catch(err){target.innerHTML=hint(e(err.message),true)}
 }
 watch('compareArchive',compareBooks)
 command('compareProof',([k])=>{
  const s=sample[k],name=k.toUpperCase(),last=s.rows.length
  const choices=s.rows.map(v=>[v.seq,'#'+v.seq+'　D'+v.day+'　'+v.label])
  const turn=s.rows.find(r=>r.op==='promote'||r.op==='lock')
  const all=`<details class="ofDetails"><summary>逐笔记录</summary>${s.rows.map(r=>row('pickStep:'+r.seq,'#'+r.seq+'　'+e(r.label),O.roles[r.by]+'　'+e(r.detail),'定位')).join('')}</details>`
  pane(name+'　经营明细',values([['凭证',last],['日次','D'+s.day],['已结贡献',money(figures(s).contribution)]])+
   form('compareFork:'+k,select('从哪笔开始接手','seq',[[0,'开业前'],...choices],sample.example&&turn?turn.seq:last)+'<div class="ofPickInfo"></div>'+
    hint('从这一步另开账套。可修改后续办理，当前进度保留在「进度与交接」。'),'从选中凭证接手','compareSingle')+all,'方案对照　/　同口径测算')
 })
 command('pickStep',([n])=>{
  const h=formBox()
  set(h,{seq:n})
  h.scrollIntoView({block:'center',behavior:'instant'})
 })
 watch('compareSingle',(f,h)=>{
  const s=sample[h.dataset.submitOf.split(':')[1]],n=f.n('seq'),r=s.rows[n-1],end=B.int(n,0,s.rows.length)?O.resumeAt(s,n):n
  one('.ofPickInfo',h).innerHTML=r?hint(O.role(r.by)+'　·　'+e(r.detail)+(end!==n?'　/　从本组结束 #'+end+' 接手。':'')):hint('尚未发生业务。')
 })
 submit('compareFork',(f,[k])=>{
  const s=sample[k],n=O.resumeAt(s,f.n('seq'))
  P.must(B.int(n,0,s.rows.length))
  const run=O.file(s,n)
  const scenario=sample.example?'journey':U.archives()[sample.idx[+(k==='b')]].scenario
  U.fork({scenario,run},'对照 '+k.toUpperCase()+'　#'+n+' · '+U.bookCount)
 })
 command('compareCsv',()=>{
  if(!sample)return
  const {a,b,x,y,example,idx}=sample
  const labels=example?['原价','试算']:idx.map(n=>U.bookName(n))
  csv('方案对照',[
   ['项目','A · '+labels[0],'B · '+labels[1],'B − A'],['营业日',a.day,b.day,b.day-a.day],['凭证',a.rows.length,b.rows.length,b.rows.length-a.rows.length],
   ...metrics.map(([k,label,n])=>{const unit=n?1:100;return [label,x[k]/unit,y[k]/unit,(y[k]-x[k])/unit]})])
 })
 U.onSwitch.push(()=>{sample=null})
})()
