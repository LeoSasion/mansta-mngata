// Trace both contribution and cash to the accepted events in a specific period.
// Nothing on this screen submits, posts, or rewrites any business event.
const SeasonReview=(()=>{
 const B=SeasonBook,{money}=OrderBook
 const signed=n=>(n>0?'+':'')+money(n)
 const sales=[
  ['gross','首发成交','按订单保留的成交单价和首发件数计算。只计核对通过的订单。'],
  ['refund','退货退款','实际退款冲减销售。跨期售后只冲减本期的新增退款。'],
  ['fee','渠道费用','按首发件数计费。退货后不冲回，换码不重复计费。'],
  ['freight','包裹运费','首发每包 12 元，退货每次 8 元，换码往返共 20 元。'],
  ['ad','本单投放','下单时记录的模拟投放费用。跨期不重复扣除。'],
  ['cost','净销成本','净销件数乘本批单件成本。退回的货品冲回成本，报损单列。'],
  ['damage','货品损耗','只计主管核准的调拨损失、退件报损和盘亏。隔离待验不计损耗。']
 ]
 const cash=[
  ['incoming','平台到账','只计已确认的到账流水。申请、退回或回执未明不入账。'],
  ['supplier','货款支出','实际付出的本批货款。已入库未付款会暂时产生核对差额。'],
  ['deduction','平台扣款','按完成支付的负额结算单计入，包含跨期退款及补发费用。'],
  ['stockIn','货值增加','签收入库和售后收回的货值。只在确认退回时计算一次。'],
  ['stockOut','货值减少','出库和核准损耗减少货值。双仓之间调拨、锁库和隔离不减少货值。']
 ]
 const modes=[sales,cash]

 // An open reconciliation has two independent sources. A signed positive
 // document balance is income still missing from cash. A dispatched garment
 // is no longer held in stock but may still be absent from net sales.
 function pending(s){
  const rows=[]
  for(const [i,d] of s.cash.docs.entries())if(d.left){
   const state={unknown:'回执未明',review:'待复核',checking:'待回查'}
   const desc=d.pending?state[d.pending.status]:'待核销'
   rows.push({label:d.party,detail:(d.sign>0?'待收 ':'待付 ')+money(d.left)+' · '+desc,
    ref:d.ref,amount:-d.sign*d.left,jump:'tab:cash:'+(i+1)})
  }
  for(const o of s.orders){
   if(o.status==='done'||o.status==='void')continue
   const held=B.sum(o.boxes.map(b=>b.state==='held'?B.sum(b.lots):0))
   const n=(o.adjustment?.original.n||0)-B.sum(o.rest)+held
   if(n)rows.push({label:o.ref+(n>0?' · 退回待补扣':' · 发出待结算'),ref:o.ref,
    detail:Math.abs(n)+' 件 × 成本 '+money(s.base.unit),amount:n*s.base.unit,jump:'tab:orders:'+o.id})
  }
  return rows
 }
 function report(s,events,period=0){
  const range=s.periods.slice()
  if(!s.closed)range.push(B.period(s))
  const span=range.find(p=>p.no===period),values=B.totals(s)
  const unit=s.base.unit,rows=new Map([...sales,...cash].map(([k,name,note])=>[k,{k,name,note,amount:0,items:[]}]))
  const put=(key,amount,seq,context,settled=seq)=>{
   if(!amount)return
   const target=rows.get(key)
   target.amount+=amount
   target.items.push({amount,seq,context,settled})
  }
  // The source event can precede the statement. A return is visible in
  // warehouse value on receipt and in contribution only upon settlement.
  const settledAt=new Map()
  let prev=B.totals(B.replay(s.base))
  B.replay(s.base,{v:1,source:s.base.anchor,events},(e,now)=>{
   const {op,seq,id}=e
   const previous=prev
   prev=now
   const last=settledAt.get(id)||0
   if(op==='bill'&&(now.count!==previous.count||now.refund!==previous.refund||now.freight!==previous.freight))settledAt.set(id,seq)
   if(span&&(seq<span.first||seq>span.last))return
   const diff=k=>now[k]-previous[k]
   const value=diff('value'),loss=diff('damaged')
   if(value)put(value>0?'stockIn':'stockOut',value,seq,Math.abs(value/unit)+' 件 × '+money(unit))
   if(loss)put('damage',-loss*unit,seq,loss+' 件 × '+money(unit))
   if(diff('cash')){
    const doc=s.cash.docs[e.doc-1]
    put(!doc.order?'supplier':diff('cash')<0?'deduction':'incoming',diff('cash'),seq,doc.party)
   }
   if(op!=='bill'||settledAt.get(id)!==seq)return
   const o=s.orders[id-1]
   put('gross',diff('net')+diff('refund'),seq,o.n+' 件 × '+money(o.price))
   put('fee',-diff('fee'),seq,o.n+' 件 · '+B.stores[o.store][0])
   put('ad',-diff('ad'),seq,o.ref+' · '+B.stores[o.store][0])
   put('cost',-diff('sold')*unit,seq,(diff('sold')<0?'冲回 ':'净售 ')+Math.abs(diff('sold'))+' 件 × '+money(unit))
   if(!last)for(const x of events)if(x.op==='ship'&&x.id===id&&x.seq<seq)put('freight',-1200,x.seq,'首发 · '+B.depots[x.at],seq)
   const applied=x=>x.seq>last&&x.seq<seq
   for(const a of o.returns.filter(applied)){
    put('refund',-a.expected,a.seq,a.qty+' 件 × '+money(o.price),seq)
    put('freight',-800,a.seq,'退回 · '+B.depots[a.at],seq)
   }
   for(const a of o.exchanges.filter(applied))put('freight',-2000,a.seq,'退回及补发 · '+B.depots[a.from],seq)
  })
  const sets=modes.map(mode=>{
   let balance=0
   return mode.map(([k])=>{
    const r=rows.get(k),start=balance
    balance+=r.amount
    return {...r,start,end:balance}
   })
  })
  const target=(span||values).contribution,cashTotal=sets[1].at(-1).end
  const delta=cashTotal-target
  if(sets[0].at(-1).end!==target||delta!==(span?.diff??values.delta))throw Error('本期拆解与原账不符，请核对凭证。')
  const settled=span?span.no<=s.periods.length:s.closed
  const open=settled?[]:pending(s)
  if(B.sum(open.map(d=>d.amount))!==delta)throw Error('未清明细与核对差额不一致。')
  return {sets,span,range,period:span?.no||0,target,cashTotal,delta,settled,open}
 }

function chart(s,events,scope,recall){
  const {link,note,caption,title,num}=SeasonViews
  const {span,range,sets,target,cashTotal,delta,period,settled,open}=report(s,events,scope)
  const name=period?'第 '+period+' 期':'本批累计'
  const header=`<div class="snRvHead">
    <div><label><span>贡献拆解</span><select aria-label="拆解范围" data-rv-period>
     ${[[0,'本批累计'],...range.map(p=>[p.no,'第 '+p.no+' 期'])].map(([n,label])=>`<option value="${n}" ${n===period?'selected':''}>${label}</option>`).join('')}
    </select></label><small>${settled?'已封账':'进行中'}</small></div>
    <div class="snRvModes" role="group" aria-label="选择核对口径">
     <button type="button" data-rv-mode="0">销售与成本</button><button type="button" data-rv-mode="1">收付与库存</button>
    </div>
    ${link('tab:end:'+period,'返回结账 ↗')}
   </div>`
  const body=`<div class="snReview">${header}<div class="snRvBody">
    <div class="snRvLeft" tabindex="-1">
     <div class="snRvPlot"></div>
     <div class="snRvCheck">
      <div>已结贡献<b>${money(target)}</b></div>
      <div>净现金 ＋ 货值变动<b>${money(cashTotal)}</b></div>
      ${open.length?`<button type="button" data-rv-open aria-pressed="false">未结差额 ↗<b>${money(delta)}</b></button>`:`<div class="snEm">核对差额<b>${money(delta)}</b></div>`}
     </div>
    </div>
    <div class="snRvRight">
     ${caption(name,`<button type="button" class="snLink" data-rv-cycle></button><button type="button" class="snLink snRvUp" data-rv-top>↑ 回到图表</button>`)}
     <div class="snRvSources"></div>
     <div class="snActions">${open.length?link('tab:end','查未结项目 →'):span&&settled?link('proof:'+span.last,'查结账凭证 ↗'):link('tab:log','逐步回看 ↗')}
     <button type="button" class="snLink" data-rv-save>导出拆解 ↓</button></div>
    </div>
   </div></div>`
  const initial=sets[0].some(r=>r.items.length)?0:1
  let mode=recall?.mode??initial,selected=recall?.k,root,timer,cycling=!recall&&!reduced.matches&&!systemMotion.matches
  const stop=()=>clearTimeout(timer)
  const cursor=()=>({s,period,mode,k:selected})
  function plot(){
   const lines=sets[mode],end=lines.at(-1).end
   const lo=Math.min(0,...lines.map(r=>r.end)),hi=Math.max(0,...lines.map(r=>r.end))
   const pos=n=>2+(n-lo)/Math.max(1,hi-lo)*96
   const bars=lines.map(({k,name,start,end,amount})=>{
    const a=pos(start),b=pos(end)
    return `<button type="button" data-rv-line="${k}" class="${amount<0?'loss':!amount?'blank':''}">
     <span>${name}</span><i style="--src:${a}%;--dest:${b}%">
      <em style="left:${Math.min(a,b)}%;width:${Math.abs(b-a)}%"></em></i>
     <b>${signed(amount)}</b>
    </button>`
   }).join('')
   root.querySelectorAll('[data-rv-mode]').forEach((b,i)=>b.setAttribute('aria-pressed',String(i===mode)))
   root.querySelector('.snRvPlot').innerHTML=`<div class="snRvAxis"><span>项目</span><div><small>${money(lo)}</small><small>${money(hi)}</small></div><span>发生额</span></div>
    <div class="snRvBars" style="--zero:${pos(0)}%">${bars}
     <div class="snRvResult"><span>${mode?'核对值':'已结贡献'}</span><i style="--dest:${pos(end)}%"><em style="left:${Math.min(pos(end),pos(0))}%;width:${Math.abs(pos(end)-pos(0))}%"></em></i><b>${money(end)}</b></div>
    </div>`
   if(selected==='pending'&&open.length)return explain()
   show(lines.find(r=>r.k===selected)||lines.find(r=>r.items.length)||lines[0])
  }
  function explain(){
   mark('pending')
   const receipts=open.map(d=>link(d.jump,`<span><b>${d.label}</b><small>${d.detail}</small></span><strong>${signed(d.amount)} ↗</strong>`,'snRvSource')).join('')
   root.querySelector('.snRvSources').innerHTML=title('未结差额',open.length+' 项未清')+
    `<strong class="snCaution">${signed(delta)}</strong>`+
    note('待付和已收回未补扣的货值记正，待收和已发出未结算的货值记负。'+(!delta?'有正负抵销，仍需逐笔核清。':''))+
    `<div class="snRvReceipts">${receipts}</div>`
  }
  function mark(key){
   selected=key
   root.querySelector('[data-rv-open]')?.setAttribute('aria-pressed',String(selected==='pending'))
   root.querySelectorAll('[data-rv-line]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.rvLine===selected)))
  }
  function show(r){
   mark(r.k)
   const items=r.items.map(({context,amount,seq,settled})=>{
    const h=s.trail[seq-1]
    const receipt=link('proof:'+seq,`<span><b><small>${num(seq)}</small>　${h.label}</b><small>${h.role}　/　${context}</small></span><strong>${signed(amount)} ↗</strong>`,'snRvSource')
    return `<div>${receipt}${seq!==settled?link('proof:'+settled,'随第 '+settled+' 步结算 ↗','snRvBill'):''}</div>`
   }).join('')
   root.querySelector('.snRvSources').innerHTML=title(r.name,'发生 '+r.items.length+' 笔')+
    `<strong class="${r.amount<0?'snCaution':''}">${signed(r.amount)}</strong>`+
    note(r.note)+`<div class="snRvSum"><span>计入前　${money(r.start)}</span><b>→</b><span>计入后　${money(r.end)}</span></div>`+
    (items?`<div class="snRvReceipts">${items}</div>`:note('这个范围内没有相关入账。'))
   schedule()
  }

function schedule(){
   stop()
   const live=sets[mode].filter(r=>r.items.length)
   const toggle=root.querySelector('[data-rv-cycle]')
   toggle.hidden=live.length<2
   root.classList.toggle('snRvMoving',cycling&&!reduced.matches&&!systemMotion.matches&&live.length>1)
   toggle.textContent=cycling?'暂停逐项演示':'逐项演示 →'
   toggle.setAttribute('aria-pressed',String(cycling))
   if(cycling&&live.length>1)timer=setTimeout(()=>{
    if(!root.isConnected||!root.closest('dialog[open]'))return
    if(document.hidden)return schedule()
    show(live[(live.findIndex(r=>r.k===selected)+1)%live.length])
   },4000)
  }
  function exportReport(){
   const rows=[
    ['批次','范围','状态','已结贡献（分）','净现金加货值变动（分）','差额（分）'],
    [s.base.id,name,settled?'已封账':'进行中',target,cashTotal,delta],
    [],['口径','项目','发生额（分）','计入前（分）','计入后（分）'],
    ...sets.flatMap((set,i)=>set.map(r=>[i?'收付与库存':'销售与成本',r.name,r.amount,r.start,r.end])),
    [],['项目','凭证步骤','入账步骤','经办岗','凭证','数量或对象','影响金额（分）'],
    ...sets.flat().flatMap(r=>r.items.map(x=>{
     const h=s.trail[x.seq-1]
     return [r.name,x.seq,x.settled,h.role,h.label,x.context,x.amount]
    }))
   ]
   if(open.length)rows.push([],['未结原单','项目','说明','核差影响（分）'],...open.map(r=>[r.ref,r.label,r.detail,r.amount]))
   PilotUI.csv(s.base.id+'-'+name+'-贡献拆解',rows)
  }
  function start(panel,change){
   root=panel.querySelector('.snReview')
   const halt=()=>{if(cycling){cycling=false;schedule()}}
   root.onpointerdown=e=>{if(!e.target.closest('[data-rv-cycle]'))halt()}
   root.addEventListener('wheel',e=>{if(e.target.closest('.snRvReceipts'))halt()},{passive:true})
   root.onfocusin=e=>{if(e.target.closest('.snRvReceipts'))halt()}
   root.onclick=e=>{
    const b=e.target.closest('button')
    if(!b)return
    if(b.hasAttribute('data-rv-cycle')){
     cycling=!cycling;schedule();return
    }
    halt()
    if(b.hasAttribute('data-rv-mode')){
     mode=+b.dataset.rvMode;selected=null;plot()
    }else if(b.dataset.rvLine||b.hasAttribute('data-rv-open')){
     if(!b.dataset.rvLine)explain()
     else show(sets[mode].find(r=>r.k===b.dataset.rvLine))
     if(matchMedia('(max-width:760px)').matches)root.querySelector('.snRvRight').scrollIntoView({block:'start'})
    }else if(b.hasAttribute('data-rv-save'))exportReport()
    else if(b.hasAttribute('data-rv-top')){
     root.querySelector('.snRvLeft').focus({preventScroll:true})
     root.scrollIntoView({block:'start'})
    }
   }
   root.querySelector('[data-rv-period]').onchange=e=>change(+e.target.value)
   plot()
  }
  return {body,start,cursor,stop}
 }
 return {report,chart}
})()
