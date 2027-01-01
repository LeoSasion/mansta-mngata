// Offline examples expressed in natural Chinese. This recognises a limited
// vocabulary, resolves it against this book, and prepares an editable form.
// The interpreter is intentionally incapable of executing a business event.
const OfficeIntent=(()=>{
 const P=OfficeProduct,O=OfficeBook,B=SeasonBook,{must}=P,{money,sizes}=OrderBook
 const names={new:'建立新款',repeat:'原版追单',color:'增加配色',shift:'分仓调拨',reserve:'渠道接单',promo:'申报促销',plan:'产销试算'}
 const kind=t=>{
  if(/取消|不要|别做|不做|终止|作废|退单|不需要/.test(t))return ''
  // A question about a future promise must not become an order or purchase.
  if(/产销试算|试算备货|备货试算|试算产销|活动试算/.test(t)||
     /能否接|能不能接|能接|接得下|能备齐|够不够|能按时发|可以接/.test(t)&&/\d+\s*件|D\s*\d+/.test(t))return 'plan'
  if(/新建(?:一款|款|服装|样衣)|建款|新建.*款号/.test(t))return 'new'
  if(/追单|补单|补货/.test(t)&&/\d+\s*件|[SML]\s*码?\s*\d+|配码\s*[:为]?\s*\d+/i.test(t))return 'repeat'
  if(/增加?配色|加色|新配色/.test(t))return 'color'
  if(/调拨|调货|调到/.test(t)&&/\d+\s*件|[SML]\s*码?\s*\d+|配码\s*[:为]?\s*\d+/i.test(t))return 'shift'
  if(/接单|开单|新建订单|下单|录单|录入订单/.test(t))return 'reserve'
  if(/活动|优惠|促销/.test(t)&&/(?:减|降|优惠|让利)\s*\d+/.test(t))return 'promo'
  return ''
 }
 const normalized=q=>q.normalize('NFKC').toUpperCase().replace(/[－—]/g,'-').replace(/\s+/g,' ').trim()
 const variants=t=>t.match(/[A-Z]{2,5}-\d{2,5}(?:-[A-Z]{2}-\d{3})?/g)||[]
 const enumKey=(t,data)=>data.findIndex(row=>t.includes(Array.isArray(row)?row[0]:row))
 function select(s,t,mode,context){
  const variant=variants(t).filter(x=>!(/^(ST|TB|DY|WX|JD|MX)-\d{4,16}$/.test(x)&&O.lookup(s,x)))
  const codes=variant
  const exact=s.cards.filter(c=>codes.includes(P.key(c)))
  const byCode=s.cards.filter(c=>codes.includes(c.d.code))
  const byName=s.cards.filter(c=>t.includes(c.d.name.toUpperCase()))
  let choices=exact.length?exact:codes.length?byCode:byName
  if(codes.length&&!choices.length)return []
  if(!choices.length)choices=context?[context]:s.cards
  if(mode!=='color'){
   const tone=enumKey(t,P.colors)
   if(tone>=0)choices=choices.filter(c=>c.d.tone===tone)
  }
  if(['repeat','color'].includes(mode)){
   if(choices.length===1)must(!choices[0].retired,OfficeRevision.superseded(choices[0]))
   return choices.filter(c=>c.sealed&&!c.retired)
  }
  if(mode==='plan')return choices.filter(c=>c.sealed&&c.production)
  return choices.filter(c=>!O.blocked(c)&&!OfficeQuality.active(c)&&(mode==='shift'||c.listings.some((v,k)=>O.catalog(c,k))))
 }
 function amount(t,keyword,base=0){
  const m=t.match(new RegExp('(?:'+keyword+')\\s*(?:为|[:¥￥])?\\s*([+-]?\\d+(?:\\.\\d+)?)'))
  if(!m)return base
  must(/^\d+(?:\.\d{1,2})?$/.test(m[1]),'金额请按元输入，保留最多两位小数。')
  return Math.round(+m[1]*100)
 }
 function allocation(t,base,force=false){
  must(!/XXL|XXS|XS码|[SML]\s*码?\s*[-+]\d|\d+\.\d+\s*件/.test(t),'仅支持 S、M、L、XL 四码及非负整件数。')
  const tuple=t.match(/(?:配码|分别|明细)\s*[:为]?\s*(\d+)\s*[/,、]\s*(\d+)\s*[/,、]\s*(\d+)\s*[/,、]\s*(\d+)/)
  const parts=Array.from(t.matchAll(/(?:^|[^A-Z-])(XL|L|M|S)\s*码?\s*[:×*]?\s*(\d+)(?![\d.])/g))
  const total=t.match(/(?:总计|合计|共)\s*(\d+)\s*件/)?.[1]
  let lots
  if(tuple)lots=tuple.slice(1).map(Number)
  else if(parts.length){
   const seen=new Set();lots=B.zero()
   for(const [,sku,q] of parts){
    must(!seen.has(sku),'同一尺码出现两次，请合并数量。')
    seen.add(sku);lots[sizes.indexOf(sku)]=+q
   }
  }else{
   must(!force,'请明确填写尺码与件数，如 M 码 4 件、L 码 2 件。')
   const n=total||t.match(/(\d+)\s*件/)?.[1]
   must(!n||B.int(+n,6,480),'整批应为 6 至 480 件。')
   lots=n?OfficeReport.apportion(base,+n):base.slice()
  }
  must(P.vector(lots,240)&&B.sum(lots)>0,'每码最多 240 件，合计须大于零。')
  must(total===undefined||B.sum(lots)===+total,'配码之和与总数不符。')
  return lots
 }
 const due=(s,t)=>+(t.match(/(?:交期|交付|到货|交货)\s*D?(\d+)/)?.[1]||s.day+9)
 function design(s,t,c,type){
  const fresh=type==='new',shape=Math.max(enumKey(t,P.shapes),0)
  const d=fresh?P.baseDesign(shape,variants(t)[0]||P.nextCode(s),s.day):structuredClone(c.d)
  const tone=enumKey(t,P.colors)
  if(fresh){
   const fields=[['neck',P.necks],['fabric',P.fabrics],['front',P.fronts],['pattern',P.patterns]]
   for(const [k,dict] of fields){const v=enumKey(t,dict);if(v>=0)d[k]=v}
   d.name=t.match(/款名\s*[:为]?\s*["“「]?([\u4e00-\u9fffA-Z0-9]{2,16})(?=["”」 ]|$|[,。])/u)?.[1]||d.name
   P.fields.forEach((label,i)=>{
    const match=t.match(new RegExp(label+'\\s*[:为]?\\s*(\\d+(?:\\.\\d+)?)'))
    if(match)d[P.axes[i]]=+match[1]
   })
   must(!s.cards.some(v=>v.d.code===d.code),'款号已建档，请换款号，或用追单、加色。')
  }
  if(type==='color'){
   must(tone>=0&&tone!==c.d.tone,'需要一个新颜色。可用 '+P.colors.map(r=>r[0]).join('、')+'。')
   must(!s.cards.some(v=>v.d.code===d.code&&v.rev===c.rev&&v.d.tone===tone),'本版已有这一颜色，请选择其他颜色。')
  }
  if(tone>=0)d.tone=tone
  Object.assign(d,{lots:allocation(t,d.lots),price:amount(t,'售价|零售价|标价|定价',d.price),
    floor:amount(t,'底价',d.floor),budget:amount(t,'预算',d.budget),due:due(s,t)})
  P.validate(d,s.day);O.checkName(d)
  const q=P.quote(d,0)
  return {d,rows:[['计划',B.mix(d.lots)],['定价 / 底价',money(d.price)+' / '+money(d.floor)],['交期','D'+d.due],['初估成本',money(q.total)]],
   note:(type==='repeat'?'沿用原封样。':'仍需重新送样。')+'未写明的参数沿用'+(fresh?'版型默认值。':'来源批次。'),warning:q.risk}
 }
 // Reuse the exact calculations and bounds of the meeting editor. No
 // quantities or suggested actions are accepted from an earlier answer.
 function proposal(s,c,d,prior){
  const D=OfficeDecision,C=OfficeCouncil
  must(s.cards[c.id-1]===c,'本次试算的款批已变化，请重新选择。')
  const block=D.blocked(c)
  must(!block,block+'，请先核对该批的可用状态。')
  const {best:p,options}=D.project(s,c,d)
  const active=s.meetings.find(m=>(C.live(m)||C.pending(m))&&d.sku===m.input.sku&&D.sameGroup(c,s.cards[m.card-1]))
  const sources=p.parts.concat(p.gap).map((n,i)=>({n,i,label:['本仓','在途','在制','调入','追单','缺口'][i]})).filter(r=>r.n)
  const note=['D'+d.due,B.depots[d.to],sizes[d.sku]+' 码',B.stores[d.store][0]].join(' · ')
  const extra=d.late?'到料延后 '+d.late+' 天。':''
  const change=prior?p.covered-prior.plan.covered:0
  const delta=prior?'较上次'+(change?(change>0?'多备 ':'少备 ')+Math.abs(change)+' 件':'可备量不变')+'。':''
  const reason=p.gap&&p.choice!==2?(options[2].risk||'增加备货会降低预计贡献，或占用更多资金。'):''
  const warning=active?'同版同码已有 '+C.ref(active)+'，请回原单处理。':!OfficeBook.catalog(c,d.store)?'此渠道尚未上架，试算不能用于接单。':''
  return {type:'plan',name:names.plan,c,d,plan:p,active,subtitle:note,sources,
   note:delta+extra+(p.extra>p.parts[4]?'按起订量需生产 '+p.extra+' 件。':'')+(reason?reason.replace(/。?$/,'。'):''),warning}
 }
 function planInput(s,c,t){
  const raw=t.replace(/[A-Z]{2,5}-\d{2,5}(?:-[A-Z]{2}-\d{3})?/g,' ')
  const single=(re,prompt)=>{
   const hits=Array.from(raw.matchAll(re))
   must(hits.length===1,prompt)
   return hits[0][1]
  }
  const d=OfficeDecision.standard(s,c)
  must(variants(t).length<=1,'请一次只试算一个款批。')
  must(!/[+-]\s*\d|\d+\.\d+|[/~至]\s*\d+|[至~]\s*D\d+/.test(raw),'一次只试算一个日期和一个整件数。')
  d.due=+single(/(?:^|[^A-Z])D\s*(\d+)/g,'请指定一个活动日，例如 D'+(s.day+7)+'。')
  d.to=single(/(华南|华东)/g,'请选择一个发货仓，华东或华南。')==='华南'?1:0
  d.sku=sizes.indexOf(single(/(?:^|[^A-Z])(XL|L|M|S)(?![A-Z])\s*码?/g,'每次试算一个尺码，可选 S、M、L 或 XL。'))
  d.goal=+single(/(\d+)\s*件/g,'请给出一个需求件数，例如 44 件。')
  const shops=B.stores.flatMap(([name],i)=>raw.includes(name)||i===1&&raw.includes('直播')?[i]:[])
  must(shops.length<=1,'每次试算一个渠道。')
  if(shops.length)d.store=shops[0]
  const left=raw.replace(/D\s*\d+|\d+\s*件/g,'')
  must(!/\d|延误|延后|资金|预算|退货率|加急|留存|预留|折扣|优惠|天|周|月|明早|明日|今天|明天/.test(left),'先指定日期、仓、尺码和件数。其他条件可在产销表调整。')
  return d
 }
 // Only a complete, single change can continue the last preview. An unrelated
 // query, a different notebook or a changed document ends that context.
 function revise(s,q,prior){
  if(!prior||prior.type!=='plan'||!prior.plan)return null
  const raw=normalized(q)
  if(/\d\s+\d/.test(raw))return null
  const t=raw.replace(/\s/g,'').replace(/[。?!！？]+$/,'').replace(/^(?:如果|假如|那),?/,'').replace(/(?:呢|会怎样|怎么样)$/,'')
  const d={...prior.d}
  let m
  if((m=t.match(/^(?:活动日)?(?:改到|改成|改为|提前到|推迟到|换到)D(\d+)$/)))d.due=+m[1]
  else if((m=t.match(/^(?:到料|来料)(?:晚|延后|推迟)(\d+)天$/)))d.late=+m[1]
  else if((m=t.match(/^(?:资金上限|预算|可用资金)(?:改为|改成|只有)?(\d+)元$/)))d.cash=+m[1]*100
  else if((m=t.match(/^(?:需求)?(?:改为|改成|只要)(\d+)件$/)))d.goal=+m[1]
  else if((m=t.match(/^(?:改到|改用|改成|改为|换成|换到)(华东|华南)(?:总|前置)?仓?$/)))d.to=m[1]==='华南'?1:0
  else if((m=t.match(/^(?:换成|改为|改成)(XL|S|M|L)码?$/)))d.sku=sizes.indexOf(m[1])
  else return null
  return proposal(s,prior.c,d,prior)
 }
 function parse(s,q,context=null,id=0){
  const t=normalized(q),type=kind(t)
  if(!type)return null
  if(type==='new')return {type,name:names[type],...design(s,t,null,type)}
  const choices=select(s,t,type,context)
  const c=id?choices.find(v=>v.id===id):choices.length===1?choices[0]:null
  if(!c)return {type,name:names[type],choices}
  const message={type,name:names[type],c,items:null,warning:''}
  if(type==='plan')return proposal(s,c,planInput(s,c,t))
  if(['color','repeat'].includes(type))return {...message,...design(s,t,c,type)}
  if(type==='shift'){
   const target=t.match(/(?:到|至|给|往|→)\s*(华东|华南)/)?.[1]
   const from=t.match(/从\s*(华东|华南)/)?.[1]
   must(!!(from||target)&&target!==from,'请明确调拨方向，如从华东调到华南。')
   const at=from==='华南'||target==='华东'?1:0
   const qty=allocation(t,null,true),available=OfficeQuality.free(c,at)
   const over=qty.some((n,i)=>n>available[i])
   return {...message,d:{qty,at},rows:[['仓库',B.depots[at]+' → '+B.depots[1-at]],['本次',B.mix(qty)],['可调',B.mix(available)]],note:'调出后转为在途，收仓验收后再恢复可售。',warning:over?'调拨数量超出可用库存，打开调拨单后需修正。':''}
  }
  const stores=B.stores.flatMap(([v],k)=>O.catalog(c,k)?[k]:[])
  const requested=t.includes('直播')?1:enumKey(t,B.stores)
  const store=requested===-1?stores[0]:requested
  must(stores.includes(store),'目标渠道尚未上架。可用渠道有 '+stores.map(k=>B.stores[k][0]).join('、')+'。')
  const cut=amount(t,'优惠|减|降|让利'),ads=amount(t,'投放|广告费')
  if(type==='promo'){
   const limit=Number(t.match(/(?:上限|限量|限|数量)\s*(\d+)\s*件/)?.[1]||Math.max(1,Math.min(24,B.sum(B.sellable(c.production)))))
   const start=Number(t.match(/(?:开始|起始)\s*D(\d+)/)?.[1]||s.day)
   const end=start+Number(t.match(/(\d+)\s*天/)?.[1]||3)-1
   const d={store,name:c.d.name+' · 限时试穿',cut,ads,limit,start,end}
   const plan=OfficePromo.check(s,c,d)
   return {...message,d,rows:[['渠道',B.stores[store][0]],['到手价',money(plan.pay)],['总上限',limit+' 件 · D'+start+' – D'+end],['单件投放',money(ads)],['单件试算贡献',money(plan.profit)]],
    note:'活动仅提交财务复核，生效前原报价继续有效。',warning:plan.warning}
  }
  const items=allocation(t,null,true),first=t.includes('华南')?1:0,mode=t.includes('整单')?1:0
  const d={items,first,mode,store,cut,ads}
  const req=B.quote(c.production,d)
  return {...message,d,rows:[['渠道',B.stores[store][0]],['配码',B.mix(items)],['优惠 / 件',money(cut)],['投放 / 单',money(ads)],['优先仓',B.depots[first]]],
    warning:req.issue,note:'原单号在办理页生成，请核对配货结果再锁库。'}
 }
 return {names,normalized,kind,parse,allocation,revise}
})()
