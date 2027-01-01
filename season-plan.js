// Compare the same basket against the live rate sheet. The stress case is one
// return of a single size, all units resalable. No journal or draft is written.
const SeasonPlan=(()=>{
 const B=SeasonBook,{sum}=B
 function compare(s,config,prior=null){
  const {items,first,cut,ads,returns,target}=config
  if(!items.every(v=>B.int(v,0,240))||sum(items)<1)throw Error('至少填 1 件，单码不超过 240 件。')
  if(!B.int(returns,0,Math.max(...items)))throw Error('假设同码一次退回，最多 '+Math.max(...items)+' 件。')
  if(!B.int(target,0,9999999999))throw Error('目标贡献请填非负金额。')
  const data=[]
  for(const c of s.channels){
   const store=c.store,name=B.stores[store][0]
   if(c.status!=='live'){
    data.push({name,store,problem:c.status==='review'?'待财务复核':'尚未上架'})
    continue
   }
   const offer={store,items,first,cut,ads}
   const choices=[0,1].map(mode=>{
    try{return B.quote(s,{...offer,mode},prior)}catch(e){return {problem:e.message}}
   })
   if(choices[0].problem){data.push({name,store,problem:choices[0].problem});continue}
   const q=choices[+((choices[1].freight<choices[0].freight)&&!sum(choices[1].shortage))]
   if(sum(q.shortage)){data.push({name,store,problem:q.issue});continue}
   const rest=q.items.slice(),sku=rest.indexOf(Math.max(...rest))
   rest[sku]-=returns
   const x=B.balance(s,{...q,rest,exchanges:[],returns:returns?[{}]:[]})
   const beforeAds=x.gain+ads,limit=beforeAds-target
   const extra=limit<0?null:Math.min(10000000,limit)
   const need=x.n?Math.ceil((target+q.fee+x.freight+ads+x.n*s.base.unit)/x.n):null
   const info={name,store,q,sku,base:q.gain,stress:x.gain,missing:Math.max(0,target-x.gain),limit:extra,need,fees:q.fee+x.freight+ads,
    savings:choices[0].freight-q.freight,conform:x.gain>=target&&q.gain>=0}
   data.push(info)
  }
  return data.sort((a,b)=>(b.stress??-Infinity)-(a.stress??-Infinity)||a.store-b.store)
 }
 function actions(quote){
  const row=quote.q
  if(!row)throw Error('请先处理渠道或库存问题。')
  const values={first:row.first,mode:row.mode,store:row.store,cut:row.cut/100,ads:row.ads/100}
  row.items.forEach((n,i)=>values['sku'+i]=n)
  return values
 }
 return {compare,actions}
})()
