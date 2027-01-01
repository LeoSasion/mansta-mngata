(()=>{
 const U=OfficeUI,O=OfficeBook,P=OfficeProduct,B=SeasonBook,A=OfficeArt
 const {one,money,e,fmt,btn,go,tag,hint,actions,pair,values,split,panel,grid,heading,input,number,fee,select,area,table,form,row,empty,code,product,listProducts,tabs,read,set,csv,formBox,page,command,submit,watch,step,toast,pane,dismiss,post,navigate,selected}=U
 const {noStyle}=U

 const R=OfficeResearch,channel=B.stores.map(x=>x[0]),base=c=>'research:'+c.id
 const pick=()=>selected()||U.state.cards.find(c=>c.sealed&&!c.production?.closed)||U.state.cards[0]
 const rate=n=>(n*100).toFixed(1)+'%'
 const rolePage=(c,s)=>base(c)+':report:'+s.seq
 const sign=v=>(v>0?'+':'')+money(v)
 const version=v=>v?'已审稿 #'+v:'封样默认文案'
 function hero(c){
  return heading('市场洞察','合成样本　/　仅供选词与定价演练',actions(listProducts('research',U.state.cards,c),go('content:'+c.id,'上新素材 →')))+
   tabs([['terms','标题选词'],['peers','竞品比价'],['report','试验记录 '+c.studies.length]],U.path[2]||'terms','go:'+base(c))
 }
 function plot(c,m){
  if(!m.list.length)return empty('这个价格区间内没有合成样本。',btn('broader','查看全部'))
  const our={name:c.d.name,d:{...c.d,price:m.offer},i:-1,heat:0}
  const v=[...m.list,our],xs=v.map(r=>r.d.length),ys=v.map(r=>r.d.price)
  const low=Math.min(...xs)-1,high=Math.max(...xs)+1,lo=Math.min(...ys)-1300,hi=Math.max(...ys)+1300
  const x=p=>(p-low)*100/(high-low),y=p=>(hi-p)*100/(hi-lo)
  return `<div class="ofScatter">
   <div class="ofScatterPlot">
    ${[0,1,2,3,4].map(i=>`<i style="top:${25*i}%"><b>${money(Math.round((hi-(hi-lo)*.25*i)/100)*100)}</b></i>`).join('')}
    <span class="ofScatterMedian" style="top:${y(m.median)}%" aria-hidden="true"></span>
    ${v.map(r=>`<button class="${r.i<0?'ours':''}" type="button" data-of="peer:${r.i}" style="left:${x(r.d.length)}%;top:${y(r.d.price)}%" aria-label="${e(r.name)} · ${money(r.d.price)} · ${r.d.length} cm"><b>${r.i<0?'本款':P.pad(r.i+1)}</b></button>`).join('')}
   </div>
   <div class="ofRangeLegend"><span>${low} cm</span><span>衣长 →</span><span>${high} cm</span></div></div>
   ${values([['样本中位价',money(m.median)],['本款试算',money(m.offer)],['比中位价',sign(m.delta)],['高于底价',sign(m.room),m.room<0?'hot':'']])}`
 }
 function comparePeer([idx]){
  const c=pick(),r=R.cohort(c)[+idx]
  if(!r)return step('sampleSpecs',[String(c.id)])
  const f=read(one('[data-submit-of="compareMarket"]')),offer=c.d.price-f.amount('discount')
  const details=v=>[money(v.price),P.colors[v.tone][0],P.necks[v.neck]+' / '+P.fronts[v.front],P.fabrics[v.fabric][0],P.patterns[v.pattern],v.length+' cm',v.chest+' cm',v.sleeve+' cm']
  const ours=details({...c.d,price:offer}),theirs=details(r.d)
  pane('同版型对比',
   `<div class="ofPairSketch">${[c.d,r.d].map(v=>`<div>${A.drawing(v)}<b>${e(v.name)}</b></div>`).join('')}</div>`+
   table(['M 码','本款试算','合成样本 '+P.pad(+idx+1)],['到手价','颜色','领型与门襟','面料','工艺','衣长','胸围','袖长'].map((k,i)=>[k,ours[i]!==theirs[i]?tag(ours[i],'lime'):ours[i],theirs[i]]))+
   actions(btn('matchPrice:'+idx,'以此价试算','main'),go('design:'+c.id,'检查本款档案','flat')),code(c)+'　/　虚拟竞品')
 }
 command('sampleSpecs',([i])=>navigate('design:'+i))
 command('peer',comparePeer)
 command('matchPrice',([idx])=>{
  const c=pick(),r=R.cohort(c)[+idx],cut=c.d.price-r.d.price
  dismiss()
  set(formBox(),{discount:(Math.max(0,cut)/100).toFixed(2)})
  if(cut<0)toast('样本价格更高，试算保留原价。')
 })
 function peers(c){
  return form('compareMarket',grid(fee('样本价下限','min',0)+fee('样本价上限','max',Math.max(150000,c.d.price))+fee('本款每件试减','discount',0),3)+
   '<div class="ofResearchResult"></div>','','peerSearch')
 }
 command('broader',()=>set(formBox(),{min:0,max:1500}))
 const metric=f=>R.compare(pick(),f.amount('min'),f.amount('max'),f.amount('discount'))
 watch('peerSearch',(f,h)=>{
  const c=pick(),target=one('.ofResearchResult',h)
  let m
  try{m=metric(f)}catch(err){target.innerHTML=hint(e(err.message),true);return}
  const limit=m.room<0?hint('低于底价 '+money(-m.room)+'，请减小优惠。',true)+btn('peerFloor','按底价试算'):
   m.offer===c.d.price?hint('试减后可带入渠道活动。'):
   !O.blocked(c)&&!OfficeQuality.active(c)&&c.listings.some((_,k)=>O.catalog(c,k))?btn('peerPromo','带入活动申请 →','main'):go('content:'+c.id,'查看渠道状态')
  target.innerHTML=split(panel('价格与衣长',plot(c,m)+actions(limit),tag(P.shapes[c.d.shape]))+
   hint('虚构品牌，同版型 M 码。点选图上编号看款式差异。虚线是当前样本中位价。'),
   panel('对照样本',m.list.map(v=>row('peer:'+v.i,P.pad(v.i+1)+'　'+e(v.name),v.d.length+' cm　/　'+P.necks[v.d.neck]+'　'+P.patterns[v.d.pattern],money(v.d.price))).join('')||hint('没有符合条件的样本。'),m.list.length?btn('marketCSV','导出 '+m.list.length+' 款 ↓','flat'):''),'equal')
 })
 submit('compareMarket',()=>{})
 command('peerFloor',()=>{const c=pick();set(formBox(),{discount:(c.d.price-c.d.floor)/100})})
 command('peerPromo',()=>{
  const c=pick(),m=metric(read(formBox()))
  navigate('promo:'+c.id+':new')
  const target=one('[data-submit-of="promote:'+c.id+'"]')
  P.must(target,'该渠道当前无法申请活动。')
  const k=read(target).n('store'),ch=c.production.channels[k]
  const discount=ch.price-m.offer
  if(ch.floor>m.offer||discount<=0)return toast('当前渠道定价不同，请按实际渠道价重新试算。',true)
  set(target,{cut:discount/100})
  toast('已带入试算，核对渠道与到手价后再申请。')
 })
 command('marketCSV',()=>{
  const c=pick(),m=metric(read(formBox()))
  csv('虚拟竞品-'+code(c),[['虚拟样本','版型','衣长 cm','胸围 cm','领型','面料','到手价 元'],...[{name:'本款试算',d:{...c.d,price:m.offer}},...m.list].map(({name,d})=>[name,P.shapes[d.shape],d.length,d.chest,P.necks[d.neck],P.fabrics[d.fabric][0],d.price/100])])
 })
 const criterion=()=>`<details class="ofDetails"><summary>这些数字怎么算？</summary>
 ${hint('按当前款式和模拟渠道生成固定词表。只统计标题完整命中的词，按样本曝光加权。A、B 平分总曝光，25 字以上有展示折扣。')}
 ${hint('点击率按基础 1.8% 加命中词的点击总量占比，再扣超长折扣。加购率按基础 11% 加 9 倍命中词的加购量占全部样本曝光的比例。计数四舍五入。')}
 ${hint('只演练决策，不推断真实转化效果。词表不取自平台，试验不会生成订单、广告费或库存变化。')}</details>`
 function stage(x){
  const rows=[x.a,x.b]
  return `<div class="ofStudyResult">${rows.map(v=>`<div>
   <span>${v.label}　/　${v.label==='A'?'对照':'新稿'}</span><b>${e(v.title)||'待输入'}</b>
   <div class="ofTrialFlow">${[['曝光',v.views,1],['点击',v.clicks,v.clicks/Math.max(1,...rows.map(w=>w.clicks))*.84],['加购',v.bag,v.bag/Math.max(1,...rows.map(w=>w.bag))*.65]].map(([k,q,r])=>`<div><i style="width:${r*100}%"></i><span>${k}</span><b>${fmt(q)}</b></div>`).join('')}</div>
   <small>命中曝光占比　${rate(v.rate)}</small><small>${v.matched.map(e).join(' / ')||'暂无命中'}</small></div>`).join('')}</div>
   ${x.warnings.length?x.warnings.map(v=>hint(e(v),true)).join(''):pair('B 组模拟加购',x.delta?'较 A 组'+(x.delta>0?'多 ':'少 ')+Math.abs(x.delta)+' 次':'与 A 组持平','lime')}`
 }
 const parameters=f=>({store:f.n('store'),title:f.v('candidate'),total:f.n('total')})
 const sortKeys=rows=>rows.slice().sort((a,b)=>b.rate-a.rate)
 const cohort=v=>v.input.pick?v.test.b:v.test.a
 const openResults=(c,v)=>actions(btn('proof:'+v.seq,'#'+v.seq+' 原凭证','flat'),btn('reportStudy:'+c.id+':'+v.seq,'导出试验 ↓'),cohort(v).label==='B'?btn('toCopy:'+c.id+':'+v.seq,'带入上新稿 →','main'):'')
 function record(c){
  if(!c.studies.length)return panel('',empty('此款还没有标题试验。',go(base(c),'选择标题 →','main')))
  const old=c.studies.find(v=>v.seq===+U.path[3])||c.studies.at(-1)
  return split(panel('历史试验',c.studies.slice().reverse().map(v=>row('go:'+rolePage(c,v),'#'+v.seq+'　'+e(cohort(v).title),
   channel[v.input.store]+'　D'+v.day,tag(cohort(v).label+' 组',v===old?'lime':''))).join('')),
   panel('模拟对照　/　'+version(old.input.basis),stage(old.test)+hint('选择 '+cohort(old).label+' 组。'+e(old.input.note))+
    openResults(c,old)+criterion(),tag('未计入经营数据','sky')),'equal')
 }
 const editor=c=>{
  const sel=grid(select('渠道词表','store',channel,0)+number('两组合计曝光','total',16000))
  const left=panel('样本词表',sel+hint('点击词条加入或移出 B 稿。按每千次曝光的加购量排序。')+'<div class="ofTerms"></div>',btn('termCSV','词表 ↓','flat'))
  const right=panel('两组标题试验',input('B 稿标题','candidate',R.suggested(c),'','maxlength="38"')+
   actions(btn('termHint','按词表推荐'),btn('termOrigin','还原 A 稿','flat'))+'<div class="ofTrialScore"></div>'+
   select('保留方案','pick',['A　保留原稿','B　选择新稿'],1)+area('选择理由','note','综合模拟加购和标题可读性，再送运营复核。',2,110)+
   (c.sealed?'<button type="submit" class="ofBtn main">保存试验报告 →</button>':hint('当前版本尚未封样，试排后请先完成样衣确认。')+go('design:'+c.id,'去封样 →'))+criterion(),tag('模拟','sky'))
  return form('study:'+c.id,split(left,right,'equal'),'','terms')
 }
 watch('terms',(f,host)=>{
  const c=pick(),{store,title:t,total}=parameters(f),res=one('.ofTrialScore',host)
  const terms=R.keywords(c,store)
  const max=Math.max(...terms.map(v=>v.rate))
  one('.ofTerms',host).innerHTML=`<div><span>关键词</span><span>曝光</span><span>点击</span><span>加购</span></div>`+
   sortKeys(terms).map(v=>btn('term:'+terms.indexOf(v),`<span>${e(v.term)}<i style="width:${100*v.rate/max}%"></i></span><span>${fmt(v.shown)}</span><span>${v.clicks}</span><span>${v.bag}</span>`,'term','aria-pressed="'+t.includes(v.term)+'"')).join('')
  try{res.innerHTML=stage(R.evaluate(c,store,t,total))}catch(err){res.innerHTML=hint(e(err.message),true)}
 })
 command('termHint',()=>{const f=formBox();set(f,{candidate:R.suggested(pick(),read(f).n('store'))})})
 command('termOrigin',()=>set(formBox(),{candidate:R.copy(pick()).title}))
 command('term',([i])=>{
  const f=formBox(),{store,title:t}=parameters(read(f))
  const word=R.keywords(pick(),store)[i].term
  const v=t.includes(word)?t.replaceAll(word,'').replace(/\s+/g,' ').trim():[t,word].filter(Boolean).join(' ')
  P.must(v.length<=38,'超过 38 字，请先删减一个词。')
  set(f,{candidate:v})
  one('[data-of="term:'+i+'"]')?.focus({preventScroll:true})
 })
 command('termCSV',()=>{
  const c=pick(),{store}=parameters(read(formBox()))
  csv('模拟词表-'+code(c),[['样本渠道','词','曝光','点击','加购','千次曝光加购'],...sortKeys(R.keywords(c,store)).map(v=>[channel[store],v.term,v.shown,v.clicks,v.bag,(v.rate*1000).toFixed(2)])])
 })
 submit('study',(f,[id])=>{
  const c=pick(),d=parameters(f)
  post('study',{...d,basis:R.basis(c)?.seq||0,pick:f.n('pick'),note:f.v('note')},+id,base(c)+':report')
 })
 command('toCopy',([id,seq])=>{
  const c=U.state.cards[id-1],v=c.studies.find(v=>v.seq===+seq)
  P.must(c.sealed&&c.edition===v.edition&&v.input.basis===(R.basis(c)?.seq||0),'封样或对照稿有变化，请重新试排。')
  P.must(!c.production?.closed&&!c.production?.count&&c.proofs.at(-1)?.state!=='pending'&&!c.production?.channels.some(v=>v.status==='review'),'当前无法编辑，请检查待审素材、核价或账期。')
  navigate('content:'+id+':edit')
  const f=one('[data-submit-of="copy:'+id+'"]')
  P.must(f,'上新稿当前不可修改。')
  set(f,{title:cohort(v).title})
  toast('仅带入标题，请再核对文案、工艺和尺寸。')
 })
 command('reportStudy',([id,seq])=>{
  const c=U.state.cards[id-1],v=c.studies.find(v=>v.seq===+seq)
  csv('标题试验-'+code(c)+'-'+seq,[['合成样本','渠道','组','标题','命中词','曝光','点击','加购','保留','理由'],
   ...[v.test.a,v.test.b].map(x=>[seq,channel[v.input.store],x.label,x.title,x.matched.join('/'),x.views,x.clicks,x.bag,x===cohort(v)?'是':'否',v.input.note])])
 })
 page('research',()=>{
  const c=pick()
  if(!c)return noStyle()
  return hero(c)+product(c)+hint('本机合成数据，未抓取店铺或平台。试算不会影响订单与财务。')+
   (U.path[2]==='report'?record(c):U.path[2]==='peers'?peers(c):editor(c))
 })
})()
