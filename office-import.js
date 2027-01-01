// Local import desk. Order lines share an original order number. External
// receipts only acknowledge an existing serial and never create a payment.
const OfficeImport=(()=>{
 const O=OfficeBook,P=OfficeProduct,B=SeasonBook,{money,sizes}=OrderBook
 const {must}=P
 const headers={
  sales:['模拟单号','渠道','款批','尺码','件数','单件优惠元','整单投放元','优先仓','分仓策略'],
  bank:['模拟流水号','原单号','方向','金额元','回查结果'],
  ship:['模拟请求号','原单号','业务','回传结果'],
  bill:['模拟单号','渠道','款批','净结算元'],
  factory:['到料单号','款批','物料序号','实到','退供','单位']
 }
 const results=[['成功','success'],['失败','failed'],['未知','unknown']]
 const serial=p=>p.sign>0?'收款':'付款'
 const listed=(c)=>OfficeQuality.active(c)?-1:c.production?.channels.findIndex((v,i)=>O.catalog(c,i))??-1
 const success=label=>results.find(v=>v[0]===label)?.[1]
 const amounts=(v,signed=false)=>{
  must((signed?/^-?\d{1,9}(?:\.\d{1,2})?$/:/^\d{1,9}(?:\.\d{1,2})?$/).test(v),'金额需以元填写，最多两位小数。')
  return Math.round(Number(v)*100)
 }
 const whole=(v,max=240,low=1)=>{
  must(/^\d+$/.test(v)&&B.int(Number(v),low,max),'数量须为 '+low+' 至 '+max+' 的整数。')
  return Number(v)
 }
 const quote=v=>/[\n\r",]/.test(v)?'"'+v.replaceAll('"','""')+'"':v
 const build=(key,lines)=>[headers[key],...lines].map(arr=>arr.map(v=>quote(String(v))).join(',')).join('\r\n')
 function decode(raw,key){
  must(typeof raw==='string'&&raw.length<=36000,'单次最多 36,000 字。')
  const data=raw.replace(/^\ufeff/,'').replaceAll('\r\n','\n').replaceAll('\r','\n').split('\n').map((v,i)=>[v,i+1]).filter(v=>v[0].trim().length)
  must(data.length>1&&data.length<=121,'需要表头与 1 至 120 行模拟明细。')
  const sep=data[0][0].includes('\t')?'\t':','
  const parsed=data.map(([text,no])=>{
   const row=[]
   let q=false,after=false,t=''
   for(let i=0;i<text.length;i++){
    const ch=text[i]
    if(q){
     if(ch!=='"')t+=ch
     else if(text[i+1]==='"'){t+='"';i++}
     else {q=false;after=true}
    }else if(ch===sep){row.push(t.trim());t='';after=false}
    else if(ch==='"'&&!t&&!after)q=true
    else {must(!after&&ch!=='"','第 '+no+' 行的引号格式不正确。');t+=ch}
   }
   must(!q,'第 '+no+' 行引号未闭合。')
   row.push(t.trim())
   must(row.length===headers[key].length,'第 '+no+' 行需要 '+headers[key].length+' 列。')
   return {no,row}
  })
  must(B.same(parsed[0].row,headers[key]),'表头不匹配，请使用当前选项的模板。')
  return parsed.slice(1)
 }
 function sample(s,key,wrong=false){
  const lines=[]
  const bankRows=s.cards.flatMap(c=>c.production?.cash.rows||[])
  if(key==='sales'){
   let n=s.events.length
   for(const c of s.cards){
    if(O.blocked(c))continue
    const k=listed(c)
    if(k<0)continue
    const free=OfficeQuality.available(c)
    let ref
    do{ref='ST-'+P.pad(++n,6)}while(O.lookup(s,ref))
    let count=0
    for(const [i,q] of free.entries()){
     if(q<=0)continue
     lines.push([ref,B.stores[k][0],P.key(c),sizes[i],Math.min(q,2),'0.00','0.00',B.depots[0],B.mode[1]])
     if(++count===2)break
    }
    if(lines.length>=4)break
   }
   if(wrong&&lines.length)lines.at(-1)[4]='999'
  }
  if(key==='bank'){
   for(const p of bankRows.filter(p=>['checking','unknown'].includes(p.status)).slice(0,30))
    lines.push([p.serial,p.ref,serial(p),(p.amount/100).toFixed(2),'成功'])
   if(wrong&&lines.length)lines[0][3]=(Number(lines[0][3])+1).toFixed(2)
  }
  if(key==='ship'){
   for(const m of s.cards.flatMap(O.opened).filter(m=>m.state!=='failed').slice(0,30))lines.push([m.no,m.ref,m.type,'成功'])
   if(wrong&&lines.length)lines[0][0]+='-R99'
  }
  if(key==='bill'){
   for(const c of s.cards)for(const o of c.production?.orders||[]){
    if(o.status!=='signed'||o.claim||O.hasCase(c,o.id)||lines.length>=30)continue
    lines.push([O.refOf(c,o.id),B.stores[o.store][0],P.key(c),(B.due(c.production,o)/100).toFixed(2)])
   }
   if(wrong&&lines.length)lines.at(-1)[3]=(Number(lines.at(-1)[3])-1).toFixed(2)
  }
  if(key==='factory'){
   let n=0
   for(const c of s.cards.filter(c=>c.stage==='buy').slice(0,15)){
    if(c.po){
     for(const doc of OfficePartner.traveling(c)){
      if(lines.length+4>120)break
      for(const [i,v] of doc.qty.entries())if(v)lines.push([doc.roll,P.key(c),i+1,v,0,i<2?'cm':'件'])
     }
     continue
    }
    if(lines.length+4>120)break
    let ref
    do{ref='RL-B'+P.pad(s.events.length+(++n),5)}while(s.cards.some(x=>x.rolls.includes(ref)))
    for(const [i,v] of P.short(c).entries())if(v)lines.push([ref,P.key(c),i+1,v,0,i<2?'cm':'件'])
   }
   if(wrong&&lines.length)lines[0][4]=Number(lines[0][3])+1
  }
  return build(key,lines)
 }
 const action=(name,cmd,link,kind='new')=>({name,cmd,link,kind})
 function sale(s,rows){
  const [ref,shop,style,,,cut,ads,at,mode]=rows[0].row
  const c=s.cards.find(x=>P.key(x)===style)
  must(c,'款批不存在，请使用款色和批号。')
  const store=B.stores.findIndex(r=>r[0]===shop),first=B.depots.indexOf(at),pick=B.mode.indexOf(mode)
  must(store>=0&&first>=0&&pick>=0,'渠道、仓库或策略不是枚举值。')
  const data={ref,store,first,mode:pick,items:B.zero(),cut:amounts(cut),ads:amounts(ads)}
  for(const {row:r} of rows){
   const i=sizes.indexOf(r[3])
   must(i>=0,'尺码须为 S、M、L 或 XL。')
   must(!data.items[i],'同单同码有重复行，请先核对数量。')
   must(shop===r[1]&&style===r[2]&&at===r[7]&&mode===r[8]&&amounts(r[5])===data.cut&&amounts(r[6])===data.ads,'同单的款批、渠道、优惠、投放和分仓字段须一致。')
   data.items[i]=whole(r[4])
  }
  const existing=O.lookup(s,ref)
  const link='order:'+c.id+':'+(existing?.id||c.refs.length+1)
  if(existing){
   must(existing.c===c&&Object.keys(data).every(k=>k==='ref'||B.same(data[k],existing.o[k])),'同号已有不同订单，请查原单并走改撤流程。')
   return action('已接入，原单 '+existing.o.ref,null,link,'skip')
  }
  must(c.production&&!OfficeQuality.active(c)&&O.catalog(c,store)&&!O.blocked(c),'请先检查入库、账期和渠道回传。')
  const q=B.quote(c.production,data)
  must(!q.issue,q.issue)
  return action(B.mix(data.items)+'　/　'+q.boxes.length+' 包 · '+money(q.n*q.price),O.command(s,c.id,'lock',data),link)
 }
 function remittance(s,row){
  const [no,ref,dir,n,outcome]=row
  const c=s.cards.find(x=>x.production?.cash.rows.some(p=>p.serial===no))
  must(c,'找不到现有流水。请先登记并复核。')
  const t=c.production,p=t.cash.rows.find(x=>x.serial===no),result=success(outcome)
  must(result&&p.ref===ref&&dir===serial(p)&&amounts(n)===p.amount,'请核对原单、方向、金额及回查结果。')
  const doc=t.cash.docs.findIndex(v=>v.ref===p.ref)+1,link='cash:'+c.id+':'+doc
  if(({success:'posted',failed:'failed',unknown:'unknown'})[result]===p.status)return action('回执已登记',null,link,'skip')
  must(p.status==='checking'||p.status==='unknown','该流水当前不可回查，请核对复核进度或已查结果。')
  const op=result==='success'?'post':result==='failed'?'fail':'unknown'
  return action(dir+' '+money(p.amount)+'　/　'+outcome,O.command(s,c.id,op,{doc,row:p.id}),link)
 }
 function receipt(s,row){
  const [no,ref,type,outcome]=row,result=success(outcome)
  const c=s.cards.find(x=>x.mail.some(m=>m.no===no))
  must(c,'没有匹配的现行请求号。请核对原回传单。')
  const m=c.mail.find(v=>v.no===no),link='relay:'+c.id+':'+m.id
  must(type===m.type&&m.ref===ref&&result,'原单或回传业务不一致。')
  if(m.state===result)return action('回执已确认',null,link,'skip')
  must(['ready','unknown'].includes(m.state),'请按原有处理结果回查。')
  return action(type+'　/　'+outcome,O.command(s,c.id,m.state==='ready'?'push':'poll',{id:m.id,result}),link)
 }
 function settlement(s,row){
  const [ref,shop,key,amount]=row
  const existing=O.lookup(s,ref)
  must(existing,'找不到订单。')
  const {c,o}=existing,link='order:'+c.id+':'+o.id,n=amounts(amount,true)
  must(P.key(c)===key&&B.stores[o.store][0]===shop,'订单的款批或渠道不一致。')
  if(o.status==='done'&&o.statements.at(-1)?.due===n)return action('已按同额结算',null,link,'skip')
  must(!o.claim&&!O.hasCase(c,o.id)&&o.status==='signed','请先完成签收并处理售后。')
  const due=B.due(c.production,o),gap=n-due
  must(!gap,'结算相差 '+money(gap)+'，请回到原单核对。')
  return action(shop+'　/　'+money(n),O.command(s,c.id,'bill',{id:o.id,amount:n}),link)
 }
 function intake(s,rows){
  const [roll,key]=rows[0].row,c=s.cards.find(x=>P.key(x)===key)
  must(c?.purchase,'找不到已签委托款批。')
  const data={roll,arrived:B.zero(),bad:B.zero()},link='supply:'+c.id
  for(const {row:r} of rows){
   const i=whole(r[2],4)-1
   must(key===r[1]&&!data.arrived[i]&&r[5]===(i<2?'cm':'件'),'请检查重复物料、单位或同单款批。')
   data.arrived[i]=whole(r[3],999999)
   data.bad[i]=whole(r[4],999999,0)
  }
  const previous=s.events.find(v=>v.op==='arrival'&&v.d.roll===roll)
  if(previous){
   must(previous.id===c.id&&B.same(previous.d.arrived,data.arrived)&&B.same(previous.d.bad,data.bad),'同号到料单记录不一致，请核对。')
   return action('已验收',null,link,'skip')
  }
  return action(key+'　/　'+rows.length+' 种物料',O.command(s,c.id,'arrival',data),link)
 }
 function preview(s,key,text){
  must(Object.hasOwn(headers,key),'模板类型不正确。')
  const rows=decode(text,key),groups=new Map(),next=structuredClone(s),changes=[],messages=[]
  for(const r of rows){
   const name=r.row[0]
   if(!groups.has(name))groups.set(name,[])
   groups.get(name).push(r)
  }
  for(const [ref,entries] of groups){
   let item
   try{
    must(ref&&ref.length<50,'请填写匹配的原单号。')
    if(!['sales','factory'].includes(key))must(entries.length===1,'本文件内重复出现相同编号。')
    const row=entries[0].row
    item=key==='sales'?sale(next,entries):key==='bank'?remittance(next,row):key==='bill'?settlement(next,row):key==='factory'?intake(next,entries):receipt(next,row)
    if(item.cmd){
     const old=next.cards[item.cmd.id-1]
     // Commands can mutate a draft before rejecting. Keep just the affected
     // card as a rollback point for subsequent lines in this local preview.
     const snapshot=key==='factory'?structuredClone(old):null
     try{O.record(next,item.cmd)}
     catch(err){if(snapshot)next.cards[old.id-1]=snapshot;throw err}
     changes.push(item.cmd)
    }
   }catch(err){item=action(err.message,null,'','error')}
   messages.push({...item,ref,numbers:entries.map(x=>x.no)})
  }
  return {key,messages,changes,valid:messages.every(m=>m.kind!=='error'),lines:rows.length}
 }
 return {headers,sample,build,decode,preview,sale}
})()
