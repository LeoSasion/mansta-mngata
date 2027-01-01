// Optional cut tickets. Entering this mode replaces aggregate reporting
// for the remaining quantity. Counts still pass through Product.apply.
const OfficeWorkshop=(()=>{
 const P=OfficeProduct,B=SeasonBook,{must}=P,{sizes}=OrderBook
 const signature={
  splitLot:[10,'limit order note'],openTie:[10,'no team'],finishTie:[10,'no bad issue'],inspectTie:[2,'no qty failed note']
 }
 const teams=['缝制一组','缝制二组','精工组']
 const issues=['无异常','跳针断线','门襟偏移','里布起皱','绣片偏位','尺寸超差']
 const orders=['小码优先','大码优先','主码优先']
 const serial=(c,n)=>'BW-'+P.pad(c.id,3)+'-'+P.pad(n,4)
 const status=t=>t.outside&&!t.outside.done?(t.outside.away?'外发':'待返工'):t.opened?(t.done?(t.repair?'返修':'合格'):'车缝'):'待开工'
 const label=t=>t.no?'第 '+P.pad(t.no)+' 扎　'+sizes[t.sku]+' × '+t.qty:'转入返修件'
 const eligible=c=>!!c&&!!c.plan&&['sew','inspect'].includes(c.stage)
 const ready=(s,c)=>c.room.ties.filter(t=>!t.opened&&t.day<=s.day)
 const working=c=>c.room.ties.filter(t=>t.opened&&!t.done)
 const repairs=c=>c.room.ties.filter(t=>t.repair>0)
 const active=c=>c?.room?.ties.find(t=>t.repair||t.opened&&!t.done)||c?.room?.ties.find(t=>!t.opened)||c?.room?.ties.at(-1)
 const get=(c,no)=>c.room?.ties.find(t=>t.no===no)
 function sources(s,c){
  return s.events.filter(v=>v.id===c.id&&v.op==='arrival'&&v.d.arrived[0]>v.d.bad[0])
   .map(v=>({seq:v.seq,roll:v.d.roll,left:v.d.arrived[0]-v.d.bad[0]-(c.bolts?.find(r=>r.arrival===v.seq)?.loss||0)}))
 }
 function split(s,c,limit,order){
  must(c?.stage==='sew'&&c.plan&&!c.room&&P.packed(c)<P.qty(c),'只可对首件通过且仍有待报数量的工单分扎。')
  must(B.int(limit,4,48)&&B.int(order,0,2),'请设置每扎 4 – 48 件，同一扎不可混码或跨班。')
  const cloth=sources(s,c),slots=c.plan.slots.map(v=>({...v})),previous=P.packed(c)
  const lots=c.d.lots.slice(),keys=lots.map((n,i)=>i)
  if(order===1)keys.reverse()
  if(order===2)keys.sort((a,b)=>lots[b]-lots[a]||a-b)
  const prior=B.zero(),ties=[]
  let n=0,old=previous
  if(c.repair)ties.push({no:0,opened:-1,done:-1,qty:c.repair,repair:c.repair,history:[],parts:[]})
  // A book opened in mid-production only knows the original total. Show
  // the proposed size allocation to the operator before freezing it.
  for(const sku of keys){
   while(lots[sku]){
    const slot=slots.find(v=>v.n)
    must(slot,'可分配班次不足。')
    const qty=Math.min(lots[sku],slot.n,old||limit),amount=qty*c.purchase.use[sku][0],parts=[]
    let cm=amount
    for(const v of cloth){
     const use=Math.min(cm,v.left)
     if(!use)continue
     parts.push({seq:v.seq,roll:v.roll,use});cm-=use;v.left-=use
    }
    must(cm===0,'核定面料不足，请检查到料记录。')
    if(old){old-=qty;prior[sku]+=qty}
    else ties.push({no:++n,day:slot.day,qty,sku,amount,parts,serial:serial(c,n),opened:0,done:0,repair:0,history:[]})
    slot.n-=qty;lots[sku]-=qty
   }
  }
  must(!old&&!cloth.some(v=>v.left)&&!slots.some(v=>v.n),'配码与排期或用料不一致。')
  return {limit,order,prior,previous,ties}
 }
 function ensure(c){
  const {previous,ties,prior}=c.room
  const units=ties.filter(t=>t.no)
  must(P.packed(c)===previous+B.sum(units.filter(t=>t.done).map(t=>t.qty))&&
   c.repair===B.sum(ties.map(t=>t.repair))&&
   c.d.lots.every((v,i)=>v===prior[i]+B.sum(units.filter(t=>t.sku===i).map(t=>t.qty))),'扎单与总数未对齐。')
 }
 function apply(s,e,c){
  const {op,d,seq}=e
  if(op==='splitLot'){
   must(P.text(d.note,100,2),'请说明本次分扎依据。')
   c.room=split(s,c,d.limit,d.order)
   c.room.seq=seq;c.room.note=d.note;ensure(c)
   return ['签发裁剪扎单',c.room.ties.filter(t=>t.no).length+' 扎　'+orders[d.order]+'　前序 '+c.room.previous+' 件']
  }
  const t=get(c,d.no)
  must(eligible(c)&&t,'这张扎单已失效。')
  let name,note
  if(op==='openTie'){
   must(!t.opened&&t.day<=s.day&&B.int(d.team,0,2),'请核对组别和本扎开工日，不可重复开工。')
   t.opened=seq;t.team=d.team;name='领扎开工';note=teams[d.team]+'　'+t.serial
  }else if(op==='finishTie'){
   must(t.opened&&!t.done&&B.int(d.bad,0,t.qty)&&B.int(d.issue,0,issues.length-1)&&!!d.bad===!!d.issue,'请核对工序、不良件数和原因，整扎只报工一次。')
   P.apply(s,{...e,op:'report',d:{qty:t.qty,bad:d.bad}},c)
   t.done=seq;t.repair=t.bad=d.bad;t.issue=d.issue
   name='按扎报工';note=t.serial+'　'+issues[d.issue]+'　'+d.bad+' 件待修'
  }else{
   must(t.done&&B.int(d.qty,1,t.repair)&&B.int(d.failed,0,d.qty)&&P.text(d.note,100,2),'复检数不能超过本扎待修数量，请填写复检意见。')
   P.apply(s,{...e,op:'repair',d:{qty:d.qty,failed:d.failed}},c)
   t.repair-=d.qty-d.failed
   name='扎单复检';note=(d.qty-d.failed)+' 件通过　待修 '+t.repair+' 件　'+d.note
  }
  t.history.push(seq)
  ensure(c)
  return [name+' · '+label(t),note]
 }
 function next(s,c){
  const q=repairs(c)[0],w=working(c).find(t=>!OfficeMaking.waiting(t)),a=ready(s,c)[0]
  if(q)return ['复检 '+label(q),'仅核对本扎剩余返修数。','inspectTie',{no:q.no,qty:q.repair,failed:0,note:'模拟复检已合格。'}]
  if(w)return ['报工 '+label(w),'本扎按无新增返修演练。','finishTie',{no:w.no,bad:0,issue:0}]
  if(a)return ['领料 '+label(a),'按排定班次分配到缝制组。','openTie',{no:a.no,team:(a.no-1)%3}]
 }
 return {signature,teams,issues,orders,serial,label,status,eligible,ready,working,repairs,active,get,sources,split,apply,next,ensure}
})()
