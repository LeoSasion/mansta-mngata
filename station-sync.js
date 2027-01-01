// Training format only. Fixed columns, bounded values, fictitious document keys.
// The workstation consumes source rows, never third-party credentials or contacts.
const StationSync=(()=>{
 const B=StationBook
 const specs={
  PLM:['样衣量测','领高 mm','衣长 mm',50,780,{'15-03':(a,b)=>({neck:a,length:b}),'17-01':a=>({neck:a})}],
  ERP:['面料验收','采购 m','收货 m',600,560,{'11-05':(a,b)=>({need:a,received:b}),'16-01':(_,b)=>({cloth:b})}],
  APS:['生产排期','剩余件数','件 / 日',180,60,{'16-02':(a,b)=>({remain:a,cap:b}),'16-03':(a,b)=>({remain:a,cap:b})}],
  MES:['报工汇总','计划件数','已完工',240,180,{'16-05':(a,b)=>({plan:a,prior:b}),'17-03':(_,b)=>({n:b})}],
  QMS:['成衣终检','送检件数','隔离件数',240,4,{'17-03':(a,b)=>({n:a,bad:b}),'17-04':(_,b)=>({n:b})}],
  WMS:['分码盘点','账面库存','实盘件数',16,14,{'03-03':(a,b)=>({book:a,actual:b}),'03-04':(_,b)=>({stock:b})}],
  OMS:['订单明细','下单件数','可售件数',12,18,{'10-04':(a,b)=>({units:a,stock:b}),'10-01':a=>({units:a})}],
  CRM:['售后退款','实付元','已退元',399,30,{'09-03':(a,b)=>({paid:a,refunded:b,amount:Math.max(0,a-b)})}],
  BI:['日终汇总','已结件数','渠道件数',210,211,{'04-01':(a,b)=>({n:a,report:b})}]
 }
 const routes=row=>Object.keys(specs[row.system][5]).filter(id=>{
  try{B.R.evaluate(id,{...B.R.preset(id),...values(row,id)});return true}catch{return false}
 })
 const values=(row,id)=>{
  const data=specs[row.system][5][id](row.a,row.b)
  if(id==='03-03')data.sku=sizes.indexOf(row.size)
  return data
 }
 const columns=['模拟单号','系统','款号','尺码','值A','值B'],sizes=['S','M','L','XL','整款']
 const fields=['key','system','style','size','a','b']
 const table=rows=>[columns,...rows.map(o=>fields.map(k=>o[k]))].map(r=>r.join(',')).join('\r\n')
 const row=([key,system,style,size,a,b])=>({key,system,style,size,a,b})
 const fixture=(full=false,batch=1)=>{
  const rows=Object.keys(specs).map((system,i)=>row(['SIM-'+String(batch).padStart(2,'0')+String(i+1).padStart(2,'0'),system,'YW-01',[5,6,7].includes(i)?'M':'整款',...specs[system].slice(3,5)]))
  if(full)rows.push({...rows[6]},{...rows[5],key:rows[5].key.slice(0,-2)+'10',size:'',a:12,b:12},{...rows[7],key:rows[7].key.slice(0,-2)+'11',size:'S',a:419,b:4190})
  return rows
 }
 function parse(csv){
  B.check(typeof csv==='string'&&csv.length<64000,'请选择本机合成模板，最多 100 行。')
  const lines=csv.replace(/^\ufeff/,'').trim().split(/\r?\n/)
  B.check(lines.length>1&&lines.length<=101&&lines.shift()===columns.join(','),'请使用这里导出的模拟单模板，保持列名及顺序。')
  return lines.map(line=>{
   const r=line.split(',')
   B.check(r.length===6&&/^SIM-\d{4}$/.test(r[0])&&Object.hasOwn(specs,r[1])&&r[2]==='YW-01'&&[...sizes,''].includes(r[3])&&r.slice(4).every(n=>/^\d{0,5}$/.test(n)),'仅接受 SIM-0000 格式、YW-01 款的合成数据，不接收客户资料。')
   return row(r.map((v,i)=>i<4||!v?v:Number(v)))
  })
 }
 function inspect(s,rows){
  const seen=new Map(s.imports)
  return rows.map(o=>{
   B.check(B.keys(o,fields.join(' '))&&typeof o.key==='string'&&/^SIM-\d{4}$/.test(o.key)&&typeof o.system==='string'&&Object.hasOwn(specs,o.system)&&o.style==='YW-01','请核对模拟单号与系统。')
   const {key,system,size,a,b}=o,prev=seen.get(key)
   if(prev)return fields.every(f=>o[f]===prev[f])?'重复单号，已跳过':'同号内容冲突，核对原单'
   if(!sizes.includes(size)||(['WMS','OMS','CRM'].includes(system)?size==='整款':size!=='整款'))return ['WMS','OMS','CRM'].includes(system)?'请选择单个尺码':'此类单据应选整款'
   if(!B.int(a,system==='WMS'?0:1,99999)||!B.int(b,0,99999))return '请补齐有效数值'
   if(['MES','QMS','CRM'].includes(system)&&b>a)return specs[system][2]+'不能大于'+specs[system][1]
   if(!routes(o).length)return '核对量值与单位'
   seen.set(key,o)
   return ''
  })
 }
 function accept(s,rows){
  B.check(Array.isArray(rows)&&rows.length>0&&rows.length<=100&&s.imports.size+rows.length<=500,'每次最多 100 行，每轮最多 500 行。')
  B.check(inspect(s,rows).every(v=>!v),'仍有错误或重复单据，请先核对。')
  rows.forEach(o=>s.imports.set(o.key,o))
 }
 return {specs,routes,values,columns,sizes,table,fixture,parse,inspect,accept}
})()
