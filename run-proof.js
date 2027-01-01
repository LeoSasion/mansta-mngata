// Read a closed drop, never the stock of the independent seasonal example.
// Monetary values in evidence are integer cents, including the per-unit fee.
const RunProof=(()=>{
 const {money,sizes}=OrderBook
 const {input,btn}=PilotUI
 const int=(x,lo,hi)=>Number.isSafeInteger(x)&&x>=lo&&x<=hi
 const sum=xs=>xs.reduce((a,b)=>a+b,0)
 const distribution=a=>Array.isArray(a)&&a.length===4&&a.every(n=>int(n,0,240))
 const describe=a=>a.map((n,i)=>sizes[i]+' '+n).join('  /  ')
 const units=[' 件',' 元',' 件']
 function basis(choice,order,lot,price){
  if(choice===0)return {sample:SampleRoom.snapshot()}
  if(choice===1)return {price,stock:order.available,cost:Math.round((lot.cost+lot.extra)*100/240),
   fee:Ops.s.fee*100,ship:Ops.s.freight*100,loss:Ops.s.loss*100}
  return {stock:order.rows.map(r=>r.available),sold:order.rows.map(r=>Math.max(0,r.out-r.back)),
   cost:lot.unit*100,budget:Ops.s.budget*100,days:Ops.s.lead,cap:Ops.s.cap}
 }
 function evaluate(choice,b,params){
  const no=error=>({error,rows:[]})
  if(choice===0){
   if(!SampleRoom.valid(b.sample)||!b.sample.ready)return no('先到改款台调整参数，核对影响并生成 V4 复版单。')
   if(!int(params.val,1,12))return no('请填 1 至 12 件试样。')
   return {val:params.val,rows:[...SampleRoom.details(b.sample.design),['试样',params.val+' 件']],note:'提案仅用于试样，首单仍执行 V3 封样。'}
  }
  if(choice===1){
   const {price,cost,fee,ship,loss,stock}=b,{val,count}=params
   if(!int(stock,1,240))return no('当前没有可售库存，请先更改交接方向。')
   if(!int(val,0,60000)||!int(count,1,stock))return no('预算填 0 至 60,000 元，预计成交填 1 至 '+stock+' 件。')
   const margin=price-cost-fee-ship-loss
   const target=margin>0?Math.ceil(val*100/margin):null
   const gain=count*margin-val*100
   const issue=margin<=0?'单件贡献不足，请重新评估费用或改派。':target>stock?'回本量超过可售库存。':gain<0?'预计成交无法覆盖预算，请调整试销方案。':''
   return {val,issue,rows:[['成交价 / 生产成本',money(price)+' / '+money(cost)],
    ['服务费 / 运费 / 售后预留',[fee,ship,loss].map(money).join(' / ')],
    ['投放前贡献 / 件',money(margin)],['推广总额',money(val*100)],['预计成交 / 可售',count+' / '+stock+' 件'],
    ['保本量',target===null?'无法保本':target+' 件'],['预计贡献',money(gain)]],
    meter:{max:Math.max(1,count,target||0),bars:[['保本',target??stock],['预计',count]]},
    note:'按一件一单、标准运费估算。使用最近一次上架价，推广费只扣一次。'}
  }
  const {need}=params
  if(!distribution(need))return no('请为每个尺码填 0 至 240 件预计需求。')
  const {stock,sold,cost,cap,days,budget}=b
  const deficit=need.map((qty,i)=>Math.max(0,qty-stock[i]))
  const lots=deficit.map(n=>n?Math.max(12,Math.ceil(n/6)*6):0)
  const left=lots.map((n,i)=>n+stock[i]-need[i])
  const val=sum(lots),spend=cost*val,duration=Math.ceil(val/cap)
  const issue=[spend>budget?'超过预算 '+money(spend-budget):'',duration>days?'交期差 '+(duration-days)+' 天':''].filter(Boolean).join('，')
  return {val,issue,lots,spend,duration,rows:[['净出库',describe(sold)],['当前可售',describe(stock)],['预计需求',describe(need)],
   ['建议补单',describe(lots)],['预计余量',describe(left)],['成本 / 可用预算',money(spend)+' / '+money(budget)],
   ['生产 / 交期',duration+' / '+days+' 天'],['计划',val?'补 '+val+' 件':'暂缓补单']],
   meter:{max:Math.max(...stock,...need,1),bars:sizes.map((label,i)=>[label,stock[i],lots[i]])},
   note:'限云白首单。每码 12 件起、6 件递增，按自制 '+money(cost)+' / 件、日产 '+cap+' 件测算。'}
 }
 function validate(t){
  const {choice,basis:b,params:p}=t
  if(!b||!p)return false
  if(choice===1&&(!int(b.price,1,99999999)||![b.cost,b.fee,b.ship,b.loss].every(n=>int(n,0,999999))))return false
  if(choice===2&&(!distribution(b.stock)||!distribution(b.sold)||!int(b.cost,1,999999)||!int(b.budget,0,6000000)||!int(b.days,1,14)||!int(b.cap,1,240)))return false
  const item=evaluate(choice,b,p)
  return !item.error&&!item.issue&&item.val===t.val
 }
 function fields(choice,b,last){
  if(choice===0)return input('试样件数','val',last?.val??2)
  if(choice===1)return `<div class="odFields">${input('推广预算（元）','val',last?.val??500)}
    ${input('预计成交（件）','count',last?.count??Math.min(6,b.stock))}</div>`
  const need=last?.need||b.sold
  return `<p>未来 ${b.days} 天预计需求（件）</p>
   <div class="rnSizePlan">${sizes.map((s,i)=>input(s,'size'+i,need[i])).join('')}</div>
   <div class="rnShortcuts">${btn('actual','按净出库重填')+btn('uplift','模拟 M 码追加 15 件')}</div>`
 }
 function parameters(choice,n){
  if(choice===0)return {val:n('val')}
  if(choice===1)return {val:n('val'),count:n('count')}
  return {need:sizes.map((_,i)=>n('size'+i))}
 }
 function proof(item){
  if(item.error)return `<p class="rnAlert">${item.error}</p>`
  let graph=''
  if(item.meter){
   const {max,bars}=item.meter
   const limit=Math.max(max,...bars.map(([,a,b=0])=>a+b))
   const width=v=>Math.round(v/limit*1000)/10+'%'
   graph=`<div class="rnMeter" aria-hidden="true">${bars.map(([label,a,b=0])=>
    `<div><b>${label}</b><i><em style="width:${width(a)}"></em><em style="width:${width(b)}"></em></i><span>${a}${b?' + '+b:''}</span></div>`).join('')}</div>`
  }
  return graph+`<div class="odFigures">${item.rows.map(r=>PilotUI.pair(...r)).join('')}</div>
   <p class="odHint">${item.note}</p>${item.issue?`<p class="rnAlert">${item.issue}</p>`:''}`
 }
 function label(t){return t.val+units[t.choice]}
 function route(prefix,sequence,t){
  const p=t.params,b=t.basis
  const head=['accepted',prefix,sequence,t.days]
  if(t.choice===0){
   const d=b.sample.design
   return [...head,'sample',d.color,d.length,d.neck*2,d.trim,p.val].join('/')
  }
  if(t.choice===1)return [...head,'trial',b.price,b.cost,b.fee,b.ship,b.loss,b.stock,p.count,p.val].join('/')
  return [...head,'reorder',b.cost,b.budget,b.days,b.cap,b.stock.join('-'),p.need.join('-')].join('/')
 }
 return {basis,evaluate,fields,parameters,validate,proof,label,route}
})()
