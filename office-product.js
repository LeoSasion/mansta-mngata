// Product development. Lengths are cm, money is in fen. Material units are
// whole centimetres for cloth and pieces for fastenings. Every quote is for
// finished goods, so the component split never creates a second payable.
const OfficeProduct=(()=>{
 const {int,sum,same,zero,mix}=SeasonBook,{money,sizes}=OrderBook
 function must(condition,message='单据与当前批次不匹配。'){if(!condition)throw Error(message)}
 const text=(x,max,min=1)=>typeof x==='string'&&x.length>=min&&x.length<=max&&x===x.trim()&&!/[<>|\x00-\x1f\x7f]/.test(x)&&!/^[=+\-@]/.test(x)
 const keys=(o,str)=>!!o&&typeof o==='object'&&!Array.isArray(o)&&same(Object.keys(o).sort(),str.split(' ').filter(Boolean).sort())
 const vector=(a,max=999999)=>Array.isArray(a)&&a.length===4&&a.every(n=>int(n,0,max))
 const pad=(n,len=2)=>String(n).padStart(len,'0')
 const colors=[
  ['云白','IV','#eee9dc','#c2bdb2','#817d75'],['烟蓝','BL','#879eb1','#59768d','#324d64'],
  ['绛红','CR','#b95155','#83343d','#512332'],['墨黑','BK','#434853','#272e3a','#0e131e'],
  ['浅杏','AP','#e5caaa','#ab8f70','#785f4f'],['苔绿','GN','#90a597','#647c68','#304b3e']
 ]
 const shapes=['披肩外套','短夹克','长风衣','廓形衬衫']
 const necks=['立领','翻领','圆领']
 const fronts=['盘扣','单排扣','拉链']
 const fabrics=[['羊毛混纺',32,'挺括保型'],['斜纹棉',23,'细密斜纹'],['亚麻混纺',29,'自然肌理'],['轻质锦纶',26,'轻量织面']]
 const patterns=['无绣花','云纹刺绣','折线绗缝']
 const prototypes=[
  ['云纹外套',78,108,43,57,0,0,0,1,0,419,399],
  ['弧光夹克',59,114,48,60,0,2,3,2,1,359,329],
  ['雾野风衣',109,116,46,61,1,1,1,0,4,529,479],
  ['竹影衬衫',70,104,42,58,1,1,2,0,5,269,239]
 ]
 const suppliers=[
  {name:'南岭工厂',days:3,price:100,labour:0,minimum:12},
  {name:'青禾快反',days:1,price:106,labour:550,minimum:6},
  {name:'江北联营',days:5,price:94,labour:-200,minimum:60}
 ]
 const lines=[['A','精工组',36],['B','常规组',48],['C','快反组',60]]
 const fields=['衣长','胸围','肩宽','袖长']
 const axes=['length','chest','shoulder','sleeve']
 const limits=[[44,128],[78,148],[32,61],[32,78]]
 const tolerance=[1,2,1,1]
 const configs='code name shape length chest shoulder sleeve neck front fabric pattern tone price floor lots budget due'
 const stages={draft:'制版中',sample:'样衣待测',revise:'样衣返修',proof:'待封样',cost:'选择工厂',quote:'待审采购',buy:'面辅料待齐套',first:'首件待验',adjust:'首件停线',sew:'生产中',inspect:'返修待复检',inbound:'待入库',sell:'渠道经营'}
 const baseDesign=(shape=0,code='YW-01',day=1)=>{
  const [name,length,chest,shoulder,sleeve,neck,front,fabric,pattern,tone,price,floor]=prototypes[shape]
  return {code,name,shape,length,chest,shoulder,sleeve,neck,front,fabric,pattern,tone,price:price*100,floor:floor*100,lots:[12,24,24,12],budget:1600000,due:day+9}
 }
 const key=(c)=>c.d.code+'-'+colors[c.d.tone][1]+'-'+pad(c.id,3)
 const sku=(c,i)=>key(c)+'-'+sizes[i]
 const qty=c=>sum(c.d.lots)
 const grade=(d,i)=>axes.map((k,j)=>d[k]+(i-1)*[2,4,1,1][j])
 function validate(d,day){
  must(keys(d,configs),'请核对款式字段。')
  must(/^[A-Z]{2,5}-[0-9]{2,5}$/.test(d.code)&&typeof d.code==='string','款号格式为 2 至 5 位大写字母、短横和 2 至 5 位数字，如 YW-01。')
  must(text(d.name,16,2),'款名需为 2 至 16 字，不含特殊符号。')
  for(const [k,arr] of Object.entries({shape:shapes,tone:colors,front:fronts,neck:necks,fabric:fabrics,pattern:patterns}))must(int(d[k],0,arr.length-1),'请核对款式选项。')
  axes.forEach((k,i)=>must(int(d[k],...limits[i]),fields[i]+'应为 '+limits[i].join(' 至 ')+' cm 的整数。'))
  must(vector(d.lots,240)&&int(sum(d.lots),6,480),'单码最多 240 件，整批 6 至 480 件。')
  must(int(d.price,100,9999900)&&int(d.floor,100,d.price),'请核对零售价与底价。底价必须不高于零售价。')
  must(int(d.budget,10000,100000000),'预算应在 100 至 1,000,000 元之间。')
  must(int(d.due,day+1,day+60),'交期应在 D'+(day+1)+' 至 D'+(day+60)+' 之间。')
 }
 // Size-dependent consumption and waste are rounded before purchasing.
 function quote(d,v){
  must(int(v,0,suppliers.length-1),'请选择工厂。')
  const vendor=suppliers[v],n=sum(d.lots)
  const use=[0,1,2,3].map(i=>{
   const [length,chest,shoulder,sleeve]=grade(d,i)
   const shell=Math.ceil((length*1.51+chest*.34+sleeve*.68+shoulder*.25+[33,7,16,0][d.shape])*(d.pattern===2?1.10:1.045))
   return [shell,Math.ceil(shell*[.62,.48,.68,.11][d.shape]),d.front===2?1:d.front===0?3:d.shape===1?5:7,d.pattern===1?2:1]
  })
  const needed=use[0].map((_,i)=>d.lots.reduce((acc,units,k)=>acc+units*use[k][i],0))
  const rates=[fabrics[d.fabric][1],10,[300,95,680][d.front],[155,620,780][d.pattern]]
  const labels=[fabrics[d.fabric][0],'里布',fronts[d.front],['标唛','绣片','绗棉层'][d.pattern]]
  const rows=needed.map((count,i)=>({
   count,name:labels[i],unit:i<2?'cm':'件',rate:rates[i]*vendor.price,amount:Math.ceil(count*rates[i]*vendor.price/100)
  }))
  const labour=[3150,2800,3500,1950][d.shape]+vendor.labour
  const material=sum(rows.map(r=>r.amount)),subtotal=material+n*labour,unit=Math.ceil(subtotal/n),total=unit*n
  const minPrice=unit+Math.max(...SeasonBook.stores.map(r=>r[1]))+1200
  const risk=n<vendor.minimum?'距起订差 '+(vendor.minimum-n)+' 件':total>d.budget?'超预算 '+money(total-d.budget):
   d.floor<minPrice?'底价至少 '+money(minPrice):''
  return {vendor,v,n,rows,use,needed,labour,material,unit,total,round:total-subtotal,minPrice,risk}
 }
 const qtyLabel=(n,i)=>i<2?Number((n/100).toFixed(2))+' m':n+' 件'
 const spec=(d)=>[d.code,d.name,...['shape','neck','front','fabric','pattern',...axes].map(k=>d[k])]
 const isReady=c=>c.purchase&&c.material.every((n,i)=>n===c.purchase.needed[i])
 const short=c=>c.purchase.needed.map((n,i)=>n-c.material[i])
 const reserved=(c,day)=>{
  const slot=c.plan.slots.find(x=>x.day===day)
  return slot?.load??slot?.n??0
 }
 const available=(s,line,day,ignore=0)=>lines[line][2]-sum(s.cards.filter(c=>c.id!==ignore&&c.plan?.line===line).map(c=>reserved(c,day)))
  -(s.meetings?.length||s.ranges?.length?OfficeDecision.slots(s,line,day,ignore):0)
  -(s.rescues?OfficeDelay.reserved(s,line,day):0)
 function propose(s,c,line,start){
  must(c.purchase&&int(line,0,2)&&int(start,s.day,s.day+365),'请核对组别和开始日。')
  const earliest=isReady(c)?Math.max(s.day,c.readyDay):Math.max(s.day,c.expected)
  must(start>=earliest,'最早齐套为 D'+earliest+'。')
  const slots=[]
  let left=qty(c)
  for(let day=start;left&&day<=start+60;day++){
   const free=available(s,line,day,c.id)
   const slot=c.pace?OfficeMaking.slot(c,line,free,left):{n:Math.min(left,free)}
   if(slot.n>0)slots.push({day,...slot})
   left-=slot.n
  }
  must(!left,'可排日历内的剩余产能不足。')
  const end=slots.at(-1).day
  return {line,start,end,slots,late:Math.max(0,end-c.d.due)}
 }
 const firstDay=(s,c)=>Math.max(s.day,isReady(c)?c.readyDay:c.expected)
 const recommendations=(s,c)=>lines.map((_,line)=>{
  try{return propose(s,c,line,firstDay(s,c))}catch{return null}
 }).filter(Boolean).sort((a,b)=>a.end-b.end||a.slots.length-b.slots.length||a.line-b.line)
 const signature={
  create:[0,'design parent mode'],edit:[0,'design'],sample:[8,''],measure:[2,'size actual visual'],remake:[8,'reason'],seal:[1,''],unseal:[1,'reason'],
  request:[9,'vendor'],reject:[1,'reason'],approve:[1,''],replan:[0,'reason'],arrival:[9,'arrived bad roll'],
  plan:[10,'line start note'],first:[2,'size actual visual'],adjust:[8,'reason'],report:[10,'qty bad'],repair:[2,'qty failed']
 }
 const checkNames=['外观合格','走线偏移','扣件异常','花型不符']
 const issue=(d,size,actual,visual)=>{
  must(int(size,0,3)&&d.lots[size]>0&&int(visual,0,3),'请选本批生产的尺码和外观。')
  must(vector(actual,200)&&actual.every(n=>n>0),'四项实测值应为正整数。')
  const expected=grade(d,size)
  return [...fields.map((name,i)=>{
   const du=actual[i]-expected[i]
   return Math.abs(du)>tolerance[i]?name+' '+(du>0?'+':'')+du+' cm':''
  }),visual?checkNames[visual]:''].filter(Boolean)
 }
 const packed=c=>c.reports.reduce((n,r)=>n+r.qty,0)
 const dateSlot=c=>{
  let n=packed(c)
  return c.plan?.slots.find(r=>{n-=r.n;return n<0})
 }
 const releasable=(s,c)=>sum(c.plan.slots.filter(r=>r.day<=s.day).map(r=>r.n))-packed(c)
 function nextCode(s){
  let n=s.cards.length+1
  while(s.cards.some(c=>c.d.code==='MX-'+pad(n)))n++
  return 'MX-'+pad(n)
 }
 function initCard(id,s,d,parent,mode){
  validate(d,s.day)
  must(id===s.cards.length+1&&id<=80,'款批数量已变化，请重新查看。')
  const link=s.cards[parent-1]
  must(int(mode,0,3)&&int(parent,0,id-1)&&(!mode===!parent),'请核对来源批次。')
  if(!mode)must(!s.cards.some(c=>c.d.code===d.code),'款号已存在。加色、改版和追单请从原款派生。')
  else{
   must(link&&link.sealed&&d.code===link.d.code,'请使用原款的已封样版本。')
   if(mode<3)must(same(spec(link.d),spec(d)),'加色或原版追单须保留原版尺寸及工艺。')
   if(mode===1)must(d.tone!==link.d.tone,'加色应选择新颜色。')
   if(mode===2)must(d.tone===link.d.tone,'原版追单须保留原色。')
   if(mode===3)must(!same(spec(link.d),spec(d)),'改版须调整版型或工艺。')
  }
  const revision=mode===3?1+Math.max(...s.cards.filter(r=>r.d.code===d.code).map(r=>r.rev)):link?.rev||1
  if(mode===1)must(!s.cards.some(c=>c.d.code===d.code&&c.rev===revision&&c.d.tone===d.tone),'该版本已有此颜色，请从对应色追单。')
  const sealed=mode===2
  return {id,parent,mode,d,rev:revision,edition:1,created:s.day,stage:sealed?'cost':'draft',sealed,
   measurements:[],history:[],material:zero(),bad:zero(),rolls:[],request:null,purchase:null,plan:null,
   reports:[],repair:0,production:null,ledger:[],proofs:[],pick:[],refs:[],after:[]}
 }
 function apply(s,e,c){
  const {op,d}=e
  const reason=()=>must(text(d.reason,100,2),'需填写 2 至 100 字的模拟处理说明。')
  if(op==='create'){
   c=initCard(e.id,s,d.design,d.parent,d.mode)
   s.cards.push(c)
   return [['建立款档','增加配色','原版追单','建立新版'][d.mode],key(c)+'　'+mix(c.d.lots)]
  }
  const inStage=(...stages)=>must(stages.includes(c.stage),'此批当前为「'+OfficeProduct.stages[c.stage]+'」，请从最新待办继续。')
  if(op==='edit'){
   inStage('draft')
   validate(d.design,s.day)
   must(d.design.code===c.d.code,'已建档的款号不能更换。')
   if([1,2].includes(c.mode))must(same(spec(d.design),spec(s.cards[c.parent-1].d))&&c.d.tone===d.design.tone,'本批沿用原版。改变工艺请派生新版。')
   if(d.design.tone!==c.d.tone)must(!s.cards.some(r=>r.id!==c.id&&r.rev===c.rev&&r.d.code===c.d.code&&r.d.tone===d.design.tone),'该色已有同版本款批，请使用加色或追单。')
   if(c.mode===3)must(!same(spec(s.cards[c.parent-1].d),spec(d.design)),'新版需与原版工艺或尺寸有所区别。')
   if(s.cards.some(r=>r.parent===c.id))must(same(spec(c.d),spec(d.design))&&c.d.tone===d.design.tone,'已有派生批次，只可修改数量、交期和价格。')
   must(!same(c.d,d.design),'款式参数没有变化。')
   c.history.push(c.d);c.d=d.design;c.edition++
   return ['保存样版 R'+c.edition,colors[c.d.tone][0]+'　'+mix(c.d.lots)]
  }
  if(op==='sample'){
   inStage('draft');c.stage='sample'
   return ['送样核对','R'+c.edition+' · '+c.d.name+' · '+colors[c.d.tone][0]]
  }
  if(op==='measure'||op==='first'){
   const first=op==='first'
   inStage(first?'first':'sample')
   if(first){
    must(isReady(c),'面辅料尚未齐套。')
    must(c.plan,'请先排期。')
    must(s.day>=c.plan.slots[0].day,'尚未开工，请先推进到 D'+c.plan.slots[0].day+'。')
    must(c.readyDay<=c.plan.slots[0].day,'现有排期早于到齐日，请重新排期。')
   }
   const errors=issue(c.d,d.size,d.actual,d.visual)
   c.measurements.push({...d,first,errors,edition:c.edition,day:s.day})
   c.stage=first?(errors.length?'adjust':'sew'):(errors.length?'revise':'proof')
   return [(first?'首件':'样衣')+(errors.length?first?'停线':'退修':'通过'),sizes[d.size]+'　'+(errors.join(' · ')||d.actual.join(' / ')+' cm')]
  }
  if(['remake','adjust','unseal'].includes(op)){
   inStage({remake:'revise',adjust:'adjust',unseal:'proof'}[op]);reason()
   c.stage=op==='adjust'?'first':'draft'
   return [{remake:'返修完成',adjust:'调整工艺再送首件',unseal:'退回版房'}[op],d.reason]
  }
  if(op==='seal'){
   inStage('proof');c.sealed=true;c.stage='cost'
   return ['封样 V'+c.rev,'尺码与工艺冻结 · '+key(c)]
  }
  if(op==='replan'){
   inStage('cost');reason()
   c.stage='draft';c.sealed=false
   return ['重新编制','用料、配码或预算调整后重新封样 · '+d.reason]
  }
  if(op==='request'){
   inStage('cost')
   const q=quote(c.d,d.vendor)
   must(!q.risk,q.risk);c.request=q;c.stage='quote'
   return ['提报采购',q.vendor.name+'　'+money(q.total)]
  }
  if(op==='reject'){
   inStage('quote');reason();c.stage='cost';c.request=null
   return ['退回采购',d.reason]
  }
  if(op==='approve'){
   inStage('quote')
   c.stage='buy';c.purchase=c.request;c.expected=s.day+c.purchase.vendor.days
   return ['签发生产委托',c.purchase.vendor.name+' · 到料 D'+c.expected+'　'+money(c.purchase.total)]
  }
  if(op==='arrival'){
   inStage('buy')
   must(vector(d.arrived)&&vector(d.bad)&&sum(d.arrived)>0,'请填本次实到数量。')
   must(typeof d.roll==='string'&&/^RL-[A-Z0-9]{3,14}$/.test(d.roll),'模拟到料单号格式为 RL- 加 3 至 14 位数字或大写字母。')
   must(!s.cards.some(a=>a.rolls.includes(d.roll)),'到料单号已经处理，请查原记录。')
   const need=short(c)
   c.rolls.push(d.roll)
   for(let i=0;i<4;i++){
    must(d.bad[i]<=d.arrived[i]&&d.arrived[i]<=need[i],c.purchase.rows[i].name+' 的退供数不能超过实到数，实到数不能超出未收量。')
    c.material[i]+=d.arrived[i]-d.bad[i];c.bad[i]+=d.bad[i]
   }
   if(isReady(c)){
    c.readyDay=s.day;c.stage='first'
    if(c.plan&&c.plan.slots[0].day<s.day)c.plan=null
   }
   const missing=short(c).map((n,i)=>n?c.purchase.rows[i].name+' '+qtyLabel(n,i):null).filter(Boolean)
   return [isReady(c)?'物料齐套':'到料未齐',d.roll+' · '+(missing.length?'待补 '+missing.join(' / '):'D'+s.day+' 到齐')]
  }
  if(op==='plan'){
   inStage('buy','first')
   const next=propose(s,c,d.line,d.start)
   must(text(d.note,80,next.late||c.plan?2:0),'改排或晚交时请填写排程说明。')
   must(!same(c.plan,next),'排期没有变化。')
   const prior=c.plan
   c.plan=next
   return [prior?'重新排期':'签排工单',lines[d.line][1]+'　D'+next.slots[0].day+' – D'+next.end+(next.late?' · 晚 '+next.late+' 天':'')+(d.note?'　'+d.note:'')]
  }
  if(op==='report'){
   inStage('sew')
   const max=releasable(s,c)
   must(int(d.qty,1,max)&&int(d.bad,0,d.qty),'当前最多可报 '+max+' 件。请检查返修量及开工日。')
   c.reports.push({...d,day:s.day});c.repair+=d.bad
   if(packed(c)===qty(c))c.stage=c.repair?'inspect':'inbound'
   return ['报工 '+d.qty+' 件','本次返修 '+d.bad+' 件 · 累计 '+packed(c)+' / '+qty(c)]
  }
  if(op==='repair'){
   inStage('sew','inspect')
   must(int(d.qty,1,c.repair)&&int(d.failed,0,d.qty),'请核对复检数量和仍不合格数。')
   c.repair-=d.qty-d.failed
   if(!c.repair&&packed(c)===qty(c))c.stage='inbound'
   return ['复检通过 '+(d.qty-d.failed)+' 件','余 '+c.repair+' 件待修']
  }
  throw Error('未知生产操作。')
 }
 return {colors,shapes,necks,fronts,fabrics,patterns,suppliers,lines,fields,axes,limits,tolerance,stages,signature,checkNames,
  must,text,keys,vector,pad,baseDesign,key,sku,qty,grade,spec,validate,quote,qtyLabel,isReady,short,available,propose,
  firstDay,recommendations,issue,packed,dateSlot,releasable,nextCode,apply}
})()
