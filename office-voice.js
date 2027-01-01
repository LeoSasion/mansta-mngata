// Ratings are separate from returns. An approved response and a verified
// specification change are two independent results of the same observation.
const OfficeVoice=(()=>{
 const P=OfficeProduct,B=SeasonBook,{sizes}=OrderBook
 const {must,text,grade,axes,limits,fields}=P
 const topics=[
  ['胸围偏紧',1,4,'同尺码多放一档胸围，试穿时核对扣合和抬手余量。'],
  ['胸围偏松',1,-4,'收窄胸围，核对肩线和侧缝落点。'],
  ['衣身偏长',0,-2,'缩短衣长，复核下摆与口袋的位置。'],
  ['衣身偏短',0,2,'补足衣长，重新核对下摆比例。'],
  ['袖口偏长',3,-2,'缩短袖长，再核对袖口到腕线的位置。'],
  ['肩部偏窄',2,1,'放宽肩部，核对袖山与肩点。'],
  ['工艺外观',null,0,'对照本批首件和复检记录，向质检确认处理结果。'],
  ['材质手感',null,0,'复核面辅料到货记录和商品描述。'],
  ['物流服务',null,0,'按包裹核对仓库与签收记录。'],
  ['满意',null,0,'保留认可点，下一批继续核对。']
 ]
 const signature={rate:[11,'id stars sku topic note'],reply:[5,'id answer'],replyCheck:[1,'id pass note'],
  improve:[0,'id field goal note'],watchVoice:[0,'id note'],adopt:[0,'id target'],validateFix:[2,'id note']}
 const comments=c=>c?.voice||[]
 const get=(c,id)=>comments(c).find(a=>a.id===id)
 const eligible=o=>!!o&&['signed','done'].includes(o.status)
 const canRate=(c,o)=>eligible(o)&&!get(c,o.id)
 const summary=(c,v)=>P.key(c)+' · '+sizes[v.sku]+'　'+topics[v.topic][0]
 function suggest(c,topic){
  const [,index,diff]=topics[topic]
  if(index===null)return null
  const field=axes[index],old=c.d[field],limit=limits[index],goal=Math.min(limit[1],Math.max(limit[0],old+diff))
  return old===goal?null:{index,field,old,goal}
 }
 const detail=f=>fields[f.field]+'　'+f.old+' → '+f.goal+' cm'
 function source(s,c){
  if(!c?.fromVoice)return null
  const parent=s.cards[c.parent-1]
  return get(parent,c.fromVoice)
 }
 function validate(c,s){
  const v=source(s,c),f=v?.fix
  if(!f)return
  must(c.d[axes[f.field]]===f.goal&&c.d.lots[v.sku]>0,'本批承接原单改版，请保留目标尺寸及该尺码的配码。')
 }
 function apply(s,e,c){
  const {op,seq,day,d}=e,{id}=d
  must(c.production&&B.int(id,1,c.refs.length),'找不到本批订单。')
  const o=c.production.orders[id-1],v=get(c,id)
  if(op==='rate'){
   must(canRate(c,o),'每笔订单只能在完成签收后评价一次。')
   must(B.int(d.sku,0,3)&&(o.items[d.sku]||o.rest[d.sku]),'仅可评价原单或换货尺码。')
   must(B.int(d.stars,1,5)&&B.int(d.topic,0,topics.length-1)&&text(d.note,140,2),'请核对星级、问题分类，填写 2 至 140 字体验。')
   c.voice.push({...d,seq,day,status:'open',responses:[],fix:null})
   return [o.ref+'　顾客评价 '+d.stars+' 星',topics[d.topic][0]+' · '+d.note]
  }
  must(v,'此单还没有顾客评价。')
  if(op==='reply'){
   must(['open','revise'].includes(v.status),'此评价已有待审或通过的回复。')
   must(text(d.answer,180,5),'回复需要 5 至 180 字，不含换行。')
   must(!/全网最低|百分之百|100\s*[%％]|绝对|永久|删评|返现|好评有礼/.test(d.answer),'请移除绝对承诺或诱导评价的措辞。')
   const prev=v.responses.at(-1)
   must(!prev||prev.answer!==d.answer,'请按主管意见修改后再提交。')
   v.responses.push({seq,answer:d.answer})
   v.status='pending'
   return [o.ref+'　评价回复送审',d.answer]
  }
  if(op==='replyCheck'){
   must(v.status==='pending','没有等待审核的回复。')
   must(typeof d.pass==='boolean'&&text(d.note,90,d.pass?0:2),'请填写退回理由。')
   Object.assign(v.responses.at(-1),{pass:d.pass,note:d.note,approval:seq})
   v.status=d.pass?'visible':'revise'
   return [o.ref+(d.pass?'　店铺回复已展示':'　退回客服修订'),d.note||v.responses.at(-1).answer]
  }
  if(op==='watchVoice'||op==='improve'){
   must(!v.fix,'已经登记改进处理。')
   must(text(d.note,130,2),'请填写处置依据。')
   if(op==='watchVoice'){
    v.fix={stage:'noted',note:d.note,seq}
    return [o.ref+'　记录跟进意见',d.note]
   }
   must(B.int(d.field,0,3)&&B.int(d.goal,...limits[d.field]),'目标尺寸超出可打版范围。')
   const old=c.d[axes[d.field]]
   must(d.goal!==old,'目标尺寸与原样一致。')
   v.fix={stage:'proposed',seq,field:d.field,old,goal:d.goal,note:d.note}
   return [o.ref+'　提出改版',detail(v.fix)+' · '+d.note]
  }
  const f=v.fix
  must(f,'请先由商品企划登记改版目标。')
  if(op==='adopt'){
   const child=s.cards[d.target-1]
   must(f.stage==='proposed'&&B.int(d.target,1,s.cards.length)&&child.parent===c.id&&child.mode===3&&!child.fromVoice&&
    child.stage==='draft'&&child.updated>f.seq,'请选择该建议之后派生的新版草稿。')
   child.fromVoice=id;f.stage='draft';f.target=child.id;f.link=seq
   validate(child,s)
   return [o.ref+'　版房接手',P.key(child)+' · '+detail(f)]
  }
  must(op==='validateFix'&&f.stage==='draft','请确认已建立新版，尚未回验。')
  const child=s.cards[f.target-1]
  must(child.sealed,'新版尚未封样，请由版房和主管核验。')
  must(text(d.note,120,2),'请填写实物回验结论。')
  validate(child,s)
  const m=child.measurements.filter(m=>!m.first&&m.edition===child.edition).at(-1)
  must(m&&!m.errors.length&&m.size===v.sku,'请用产生反馈的 '+sizes[v.sku]+' 码样衣实测并封样。')
  const standard=grade(child.d,v.sku)[f.field],actual=m.actual[f.field]
  must((actual-grade(c.d,v.sku)[f.field])*(f.goal-f.old)>0,'实测没有体现改进方向，请重新送样。')
  Object.assign(f,{stage:'verified',checked:seq,actual,standard,conclusion:d.note})
  return [o.ref+'　改版回验通过',P.key(child)+' · '+sizes[v.sku]+' 码'+fields[f.field]+' '+actual+' cm，标准 '+standard+' cm']
 }
 function after(s,e,c){
  if(!c?.fromVoice)return
  const v=source(s,c)
  if(e.op==='edit')validate(c,s)
  if(e.op==='measure'){
   must(e.d.size===v.sku,'此样衣来自试穿反馈，请按 '+sizes[v.sku]+' 码回验。')
  }
  if(e.op==='seal'){
   const f=v.fix,m=c.measurements.at(-1)
   must((m.actual[f.field]-grade(s.cards[c.parent-1].d,v.sku)[f.field])*(f.goal-f.old)>0,'实测未体现改进方向，请退回版房重新核样。')
  }
  if(e.op==='replan'&&v.fix.stage==='verified'){
   v.fix.stage='draft'
   v.fix.reopened=e.seq
  }
 }
 return {signature,apply,after,topics,summary,suggest,detail,comments,get,eligible,canRate,source}
})()
