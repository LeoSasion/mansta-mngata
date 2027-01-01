// A rehearsal runs against a disposable state. Only an explicit batch
// confirmation records customer orders, inquiries and the grouping receipt.
const OfficeBroadcast=(()=>{
 const P=OfficeProduct,B=SeasonBook,M=OfficePromo,Q=OfficeQuality,{must}=P
 const signature={broadcast:[4,'start store scene total selected']}
 const formats=['首发试穿','主码集中','团购连拍']
 const audience=['舟舟','木棉','青柚','清和','溪岸','林时','木兰','日映','夏至','柠白','秋禾','云间','知微','沐沐','木星','言言','澄意','如初','青川','书页']
 const open=(c,k)=>c&&!!OfficeBook.catalog(c,k)&&!OfficeBook.blocked(c)&&!Q.active(c)
 const shops=c=>B.stores.flatMap((v,k)=>open(c,k)?[[k,v[0]]]:[])
 const stamp=(id,start,i)=>'ST-L'+P.pad(id,3)+P.pad(start,4)+P.pad(i,2)
 function inbox(c,start,scene,total){
  must(B.int(total,4,20)&&B.int(scene,0,2)&&B.int(start,1,4000),'请选择演练场景和 4 至 20 条消息。')
  const available=c.d.lots.flatMap((n,i)=>n?[i]:[])
  const main=available.reduce((a,i)=>c.d.lots[a]>=c.d.lots[i]?a:i)
  return Array.from({length:total},(_,i)=>{
   const ask=i%5===1,q=[0,4,2,3][Math.floor(i/5)]
   const sku=scene===1?main:available[(i+1+scene)%available.length]
   const qty=ask?0:scene===2?2+i%3:scene===1?3:i%4===2?2:1
   const ref=stamp(c.id,start,i)
   return {ask,qty,ref,i,sku,first:(i+scene)%2,name:audience[i],note:ask?OfficeConsult.cues[q]:'想拍 '+OrderBook.sizes[sku]+' 码 '+qty+' 件'}
  })
 }
 function script(c,k){
  const live=OfficeBook.catalog(c,k)
  const published=c.proofs.find(v=>v.seq===live.art)
  const d=c.d
  return [published.art.title,published.art.tagline,P.fabrics[d.fabric][0]+' · '+P.necks[d.neck]+P.fronts[d.front],
    'M 码衣长 '+d.length+' cm，胸围 '+d.chest+' cm']
 }
 function preview(s,c,k,scene,total,omit=[]){
  const O=OfficeBook
  must(open(c,k)&&c===s.cards[c.id-1],'请先核对在售渠道、账期和质量状态。')
  const start=s.events.length+1,queue=inbox(c,start,scene,total),deal=M.ticket(s,c,k)
  let out=s,sold=0,messages=0,amount=0
  const selected=[]
  const rows=queue.map(v=>{
   const row={...v}
   if(!omit.includes(v.i)){
    const live=out.cards[c.id-1],current=M.ticket(out,live,k)
    const data=v.ask?{store:k,sku:v.sku,note:v.note}:{store:k,items:B.zero(),mode:0,first:v.first,ref:v.ref,cut:deal.cut,ads:deal.ads*v.qty}
    if(!v.ask)data.items[v.sku]=v.qty
    try{
     if(!v.ask){
      must(current.promo===deal.promo,'活动额度已用尽，不自动改原价。')
      const n=Q.available(live)[v.sku]
      must(n>=v.qty,OrderBook.sizes[v.sku]+' 码只余 '+n+' 件，不拆分数量。')
     }
     out=O.perform(out,[O.command(out,c.id,v.ask?'inquiry':'custBuy',data)])
     row.ok=true
     selected.push(v.i)
     if(v.ask){messages++;row.doc=out.cards[c.id-1].leads.length}
     else{sold+=v.qty;amount+=v.qty*deal.price;row.doc=out.cards[c.id-1].refs.length}
    }catch(err){row.block=err.message}
   }else row.omit=true
   const temp=out.cards[c.id-1]
   return {...row,sold,amount,messages,stock:Q.available(temp),remain:deal.offer?M.left(temp,temp.promos[deal.promo-1]):null}
  })
  return {s,c,k,scene,total,start,deal,rows,out,selected,amount,sold,messages}
 }
 function commit(model){
  must(model.selected.length,'没有可接入的订单或咨询。')
  const O=OfficeBook,{c,out,start,k,scene,total,selected}=model
  return O.perform(out,[O.command(out,c.id,'broadcast',{start,store:k,scene,total,selected})])
 }
 function apply(s,e,c){
  const {d,seq}=e,{start,store,scene,total,selected}=d
  must(B.int(store,0,2)&&Array.isArray(selected)&&selected.length&&seq===start+selected.length,'消息与本次订单流水数量不一致。')
  const set=inbox(c,start,scene,total)
  const links=selected.map((n,i)=>{
   must(B.int(n,0,total-1)&&(!i||selected[i-1]<n),'直播记录的消息序号不一致。')
   const r=set[n],op=s.events[start+i-1]
   must(op?.id===c.id&&op.day===s.day&&op.by===11&&op.d.store===store,'消息关联到其他款批或渠道。')
   if(r.ask){
    const lead=c.leads.find(v=>v.seq===op.seq)
    must(lead&&op.op==='inquiry'&&op.d.sku===r.sku&&op.d.note===r.note,'问答回执不匹配。')
    return {i:n,ask:true,id:lead.id}
   }
   const id=c.refs.findIndex(v=>v.at===op.seq)+1
   must(id&&op.op==='custBuy'&&op.d.ref===r.ref&&op.d.first===r.first&&op.d.items[r.sku]===r.qty&&B.sum(op.d.items)===r.qty,'订单号或配码与试卖记录不符。')
   return {i:n,ask:false,id}
  })
  const n=links.filter(v=>!v.ask).length
  c.shows.push({seq,day:s.day,rev:OfficeBook.catalog(c,store).rev,start,total,store,scene,links})
  return [formats[scene]+' · 试卖记录',B.stores[store][0]+'　'+n+' 笔订单 · '+(links.length-n)+' 条咨询 · 跳过 '+(total-links.length)+' 条']
 }
 return {signature,formats,open,shops,inbox,script,preview,commit,apply}
})()
