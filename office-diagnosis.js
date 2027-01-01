// Each matrix cell is a real group of signed, comparable orders. The
// selected problem changes the numerator, never the denominator.
;(()=>{
 const U=OfficeUI,F=OfficeSignals,O=OfficeBook,B=SeasonBook,R=OfficeResolution
 const {e,btn,go,ico,actions,tag,panel,hint,title,heading,code,row,empty,one,all,sizes}=U
 const sample=()=>U.fresh()?btn('newScene:signals','对照两批反馈','main'):'<a href="#office/start/signals" target="_blank" rel="noopener" class="ofBtn">新页对照两批反馈 ↗</a>'
 const route=(m,topic=m.topic,sku=m.sku,days=m.days)=>F.route(m.c,topic,sku,days)
 const label=sku=>sku<0?'全部尺码':sizes[sku]+' 码'
 const ref=r=>O.refOf(r.c,r.o.id)
 const store=n=>B.stores[n][0]
 const unit=v=>'批次 '+OfficeProduct.pad(v.c.id,3)
 const ratio=v=>v.k+' / '+v.n
 let report
 function fraction(v){
  const count=v.n<=16?'<span class="osiDots" aria-hidden="true">'+v.rows.map(r=>'<i class="'+(r.sources.length?'lit':'')+'"></i>').join('')+'</span>':
   '<span class="osiMeter" aria-hidden="true"><i style="width:'+v.rate+'"></i></span>'
  return '<b>'+v.k+' <small>/ '+v.n+'</small></b>'+count+'<small>'+v.rate+'</small>'
 }
 function cross(m){
  if(!m.all.n)return empty(m.waiting.length?'还有 '+m.waiting.length+' 笔签收单未满 '+m.days+' 天。':'所选尺码尚无签收记录。',actions(go(route(m,m.topic,-1,7),'看全部尺码 · 7 天'),go('orders:'+m.c.id,'查订单')))
  let i=0
  const head='<span>签收单</span>'+m.cols.map(v=>'<span>'+store(v.store)+'</span>').join('')
  const rows=m.rows.map(v=>{
   const cells=m.cols.map(w=>{
    const n=i++,cell=m.matrix[n]
    return '<button type="button" aria-label="'+unit(v)+' '+store(w.store)+' 反馈 '+cell.k+' 单，签收 '+cell.n+' 单" data-of="osiCell:'+n+'" aria-pressed="false" class="'+(cell.k?'found':'')+'">'+fraction(cell)+'</button>'
   }).join('')
   return '<div class="osiLabel"><b>'+unit(v)+'</b><small>'+ratio(v)+'</small></div>'+cells
  }).join('')
  return '<div class="osiMatrix" style="--n:'+m.cols.length+'">'+head+rows+'</div>'+
   hint('点选交叉格查看原单。同一订单的同类评价与退款只计 1 单。')
 }
 function details(m,index=-1){
  const v=m.matrix[index]||m.all
  const filtered=v!==m.all
  const name=filtered?unit(v)+' · '+store(v.store):'原单与反馈'
  const clear=filtered?btn('osiCell:all','取消筛选','flat'):tag('签收 '+m.all.n+' 单')
  const hits=v.hit.map(r=>{
   const rkey=r.c.id+':'+r.o.id
   const sources=r.sources.map(x=>btn('proof:'+x.seq,x.type+' #'+x.seq,'flat')).join(' ')
   const existing=R.issues(r.c).find(x=>x.order===r.o.id&&r.sources.some(f=>f.seq===x.source))
   const review=existing?go(R.target(r.c,existing),R.ref(existing)+' ↗'):m.advice.kind===null?go('cause:'+rkey,'核实原单'):btn('osiReview:'+r.sources[0].seq,'复核建议 →')
   return '<section class="osiHit"><div>'+go('cause:'+rkey,ref(r),'flat')+'<small>'+unit(r)+' · '+store(r.o.store)+' · D'+r.day+' 签收</small></div>'+
    '<p>'+e(r.sources[0].text)+'</p>'+actions(sources,review)+'</section>'
  }).join('')
  const other=v.rows.filter(r=>!r.sources.length)
  const details=(items,text)=>items.length?'<details class="ofDetails"><summary>'+text+' · '+items.length+' 单</summary>'+
   items.map(r=>row('go:cause:'+r.c.id+':'+r.o.id,ref(r)+' · '+store(r.o.store),unit(r)+'　'+B.mix(r.o.items),'D'+r.day+' 签收')).join('')+'</details>':''
  return title(name,clear)+(hits||hint('当前范围内还没有符合条件的反馈。'))+
   details(other,'未见同类反馈')+(!filtered?details(m.waiting,'未满观察期'):'')
 }
 function render(){
  const s=U.state,cards=s.cards.filter(v=>v.production)
  const c=U.selected()?.production?U.selected():cards[0]
  if(!c)return heading('反馈对照','售后　/　同版同色')+panel('',empty('成衣签收后，可以按批次和渠道对照同类反馈。',sample()))
  U.showBatch(c)
  const topic=F.topics[+U.path[2]]?+U.path[2]:6
  const sku=sizes[+U.path[3]]?+U.path[3]:-1,days=F.windows.includes(+U.path[4])?+U.path[4]:7
  const m=report=F.inspect(s,c,topic,sku,days)
  const product=cards.filter((v,i)=>cards.findIndex(x=>F.group(x,v))===i).map(v=>F.group(v,c)?c:v)
  const menu=U.select('款号与版次','ofCard',product.map(v=>[v.id,v.d.code+' · V'+v.rev+' · '+OfficeProduct.colors[v.d.tone][0]]),c.id,'data-route="signals"')
  const nav=heading('反馈集中在哪里？',e(c.d.name)+' · V'+c.rev+' · '+OfficeProduct.colors[c.d.tone][0]+'　/　'+e(c.d.code),actions(product.length>1?menu:'',go('cause:'+c.id,'售后追因'),btn('osiCsv',ico('save')+'导出对照')))
  const q=U.select('问题','osiTopic',F.topics.map((t,i)=>[i,t+' · '+m.counts[i]+' 单']),topic)
  const opts=U.select('原购尺码','osiSize',[-1,0,1,2,3].map(i=>[i,label(i)]),sku)
  const day=U.tabs(F.windows.map(n=>[n,n+' 天']),days,'go:signals:'+c.id+':'+topic+':'+sku)
  const toolbar='<div class="osiBar">'+q+opts+'<div><span>签收后观察</span>'+day+'</div>'+btn('osiRules','统计口径','flat')+'</div>'
  const quick=[6,0,7,4].filter(k=>m.counts[k]>0||k===topic)
  const change=quick.length>1?'<div class="osiQuick">'+quick.map(k=>go(route(m,k),F.topics[k]+'　'+m.counts[k],'','aria-pressed="'+(k===topic)+'"')).join('')+'</div>':''
  const seen='<div class="osiReadout"><div><span>'+F.topics[topic]+' · '+label(m.sku)+'</span><b>'+m.all.rate+'</b><small>'+ratio(m.all)+' 单</small></div>'+
   '<div><b>'+m.advice.label+'</b><p>'+m.advice.reason+'</p></div></div>'
  const excluded=(m.late?'观察窗外 '+m.late+' 条。':'')+(m.excluded?'仅换后尺码 '+m.excluded+' 条。':'')
  const left=panel('批次与渠道',change+'<div class="osiComparison"><div>'+cross(m)+'</div>'+seen+'</div>'+(excluded?hint(excluded):''),tag('已满 '+days+' 天 · '+m.all.n+' 单'))
  const result='<section class="ofBlock osiEvidence">'+details(m)+'</section>'
  return nav+toolbar+U.split(left+actions(go('rolls:'+c.id,'布卷去向','flat'),go('voice:'+c.id,'核对评价','flat'),U.scenario!=='signals'?sample():''),result)
 }
 function mount(){
  const topic=one('select[name=osiTopic]'),size=one('select[name=osiSize]')
  if(!topic)return
  const select=()=>U.navigate(route(report,+topic.value,+size.value))
  topic.addEventListener('change',select)
  size.addEventListener('change',select)
  return ()=>{topic.removeEventListener('change',select);size.removeEventListener('change',select);report=null}
 }
 U.command('osiCell',([idx])=>{
  const m=report,items=all('.osiMatrix button')
  const n=items[idx]?.getAttribute('aria-pressed')==='false'?+idx:-1
  items.forEach((el,i)=>el.setAttribute('aria-pressed',String(i===n)))
  const section=one('.osiEvidence')
  section.innerHTML=details(m,n)
  if(U.small())(n<0?one('.osiMatrix'):section).scrollIntoView({block:'start',behavior:'instant'})
 })
 U.command('osiReview',([seq])=>U.reviewSignal(F.draft(U.state,report,+seq)))
 U.command('osiRules',()=>U.pane('对照口径',
  title('哪些订单可比')+hint('限定同款号、版次、颜色和原购尺码。全部包裹签收后开始计时。先等满所选天数，再统计签收当日至窗口末日的反馈。')+
  title('每格看反馈单数 / 签收单数')+hint('评价按所选主题记录。工艺外观包含已确认退款的扣位偏移和刺绣瑕疵。尺码退款仅统计已确认的尺码不合退款。同单同类只算一次。没有反馈的订单仍计入分母。')+
  title('建议如何产生')+hint('本机演练要求至少 2 笔同类反馈、2 批、2 个渠道，每格至少 3 笔可比签收。单批跨渠道先查实物，单渠道跨批先查页面，各格都有同类尺寸反馈再核版型。其余先核实原单。')+
  hint('只提出排查顺序。样本分布无法直接证明责任归属。已经封账或不符合改版条件的单据，建议客服先核实。'),
  '本机规则　/　仅供演练'))
 U.command('osiCsv',()=>{
  const m=report
  const data=[...m.all.rows,...m.waiting].map(v=>[code(v.c),'V'+v.c.rev,store(v.o.store),ref(v),B.mix(v.o.items),v.day,m.days,
   F.topics[m.topic],label(m.sku),v.sources?'已满':'未满',v.sources?Number(!!v.sources.length):'',v.sources?.map(x=>x.seq).join(' / ')])
  U.csv('反馈对照-'+m.c.d.code,[['款批','版次','渠道','订单','原购明细','签收日','观察天数','问题','查询尺码','观察期','同类反馈单数','凭证号'],...data])
 })
 U.page('signals',render,mount)
})()
