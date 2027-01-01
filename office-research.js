// No live platform data. This fixed, versioned corpus keeps an exercise
// reproducible. Traffic estimates are not orders, receivables or ad spend.
const OfficeResearch=(()=>{
 const P=OfficeProduct,B=SeasonBook,{must}=P
 const signature={study:[4,'basis store title total pick note']}
 const basis=c=>c.proofs.findLast(v=>v.state==='ok')
 const copy=c=>basis(c)?.art||OfficeBook.copyDefaults(c.d)
 const market=['洛禾','岚野','秋汀','予川','西屿','月庭','林下','成序']
 const norms=[419,359,529,269]
 const tiers=[[-7,-3,-54,133],[-6,4,10,92],[0,-2,-31,117],[1,4,20,142],[4,2,53,85],[7,8,89,73],[2,0,-5,161],[-3,-4,41,96]]
 const cohort=c=>{
  const d=c.d,anchor=P.baseDesign(d.shape)
  return tiers.map(([len,width,delta,orders],i)=>{
   const model={...anchor,name:market[i]+P.shapes[d.shape],tone:(i+2+d.shape)%6,
    pattern:[0,1,2,0,1,0,0,2][i],front:i%3,neck:i%2,length:anchor.length+len,chest:anchor.chest+width,
    price:(norms[d.shape]+delta)*100}
   return {name:model.name,d:model,i,heat:orders+d.shape*7}
  })
 }
 function compare(c,min,max,cut){
  must([min,max,cut].every(v=>B.int(v,0,20000000))&&min<=max,'请检查价格上下限和优惠。')
  const list=cohort(c).filter(v=>v.d.price>=min&&v.d.price<=max).sort((a,b)=>a.d.price-b.d.price)
  const n=list.length,median=n?Math.round((list[(n-1)>>1].d.price+list[n>>1].d.price)/2):0
  const offer=c.d.price-cut
  must(offer>0,'优惠不得达到建议价。')
  return {list,median,offer,delta:offer-median,room:offer-c.d.floor}
 }
 const keywords=(c,k=0)=>{
  const d=c.d
  const terms=[P.shapes[d.shape],P.necks[d.neck],P.fronts[d.front],P.fabrics[d.fabric][0],P.colors[d.tone][0],d.pattern?P.patterns[d.pattern]:d.name,'通勤','日常穿搭']
  const base=[1720,970,1380,1070,920,1240,1540,860]
  return [...new Set(terms)].map((term,i)=>{
   const shown=base[i]+d.shape*40+(k*83+i*31)%150+70
   const clicks=Math.round(shown*[.041,.065,.052,.039,.068,.054,.027,.044][(i+k)%8])
   const bag=Math.round(clicks*[.19,.17,.24,.28,.15,.31,.14,.22][(i+k)%8])
   return {term,shown,clicks,bag,rate:bag/shown}
  })
 }
 const suggested=(c,k=0)=>{
  const d=c.d,front=P.colors[d.tone][0]+' '+d.name
  let title=front
  for(const {term} of keywords(c,k).sort((a,b)=>b.rate-a.rate)){
   if(!title.includes(term)&&title.length+term.length<=26)title+=' '+term
   if(title.length>=18)break
  }
  return title
 }
 function evaluate(c,k,title,total){
  must(B.int(k,0,2)&&B.int(total,200,200000)&&!(total%2),'两组等分，请输入 200 至 200000 之间的偶数曝光量。')
  const keys=keywords(c,k),traffic=B.sum(keys.map(v=>v.shown))
  const measure=(label,t)=>{
   const matched=keys.filter(v=>t.includes(v.term))
   const rate=matched.reduce((a,v)=>a+v.shown/traffic,0)
   const penalty=Math.max(0,t.length-25)*.035
   const views=total/2
   const clickRate=Math.max(.005,.018+matched.reduce((a,v)=>a+v.clicks/traffic,0)-penalty*.05)
   const clicks=Math.round(views*clickRate),bag=Math.round(clicks*(.11+matched.reduce((a,v)=>a+v.bag/traffic,0)*9))
   return {label,title:t,matched:matched.map(v=>v.term),rate,penalty,views,clicks,bag}
  }
  const a=measure('A',copy(c).title),b=measure('B',title)
  const warnings=OfficeBook.issues(c.d,{...copy(c),title})
  if(a.title.replace(/\s/g,'')===title.replace(/\s/g,''))warnings.push('两组标题相同，请替换关键词。')
  return {a,b,warnings,delta:b.bag-a.bag}
 }
 function apply(s,e,c){
  const {d,seq}=e,ref=basis(c)
  must(c.sealed&&d.basis===(ref?.seq||0),'请重新核对封样信息和对照版本。')
  must(P.text(d.title,38,2)&&P.text(d.note,110,2)&&B.int(d.pick,0,1),'请核对标题、保留版本与选择理由。')
  const test=evaluate(c,d.store,d.title,d.total)
  must(!test.warnings.length,test.warnings[0])
  const chosen=d.pick?test.b:test.a
  const last=c.studies.at(-1)
  must(!last||!B.same(last.input,d)||c.edition!==last.edition,'当前试验与最近一份相同，请直接使用原报告。')
  c.studies.push({seq,day:s.day,edition:c.edition,input:d,test})
  return ['标题试验 · 保留 '+chosen.label,chosen.title+'　/　'+chosen.views+' 次模拟曝光 · '+chosen.bag+' 次模拟加购']
 }
 return {signature,basis,copy,cohort,compare,keywords,suggested,evaluate,apply}
})()
