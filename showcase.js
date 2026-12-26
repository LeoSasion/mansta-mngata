(()=>{
// Each transfer names the business object crossing the link.
const stories={
10:['ring',
'商品企划|设计研发|样衣评审|成本核算|采购备料|工厂排产|商品运营|渠道与售后',
'trend pattern lens money pack mill store support',
[[0,1,'选款简报','用往季退换反馈和价格带确定版型。','planning'],[1,2,'确认版样衣','复核立领、盘扣和刺绣。',0],[2,3,'工艺单 V3','确认单耗、加工工艺和损耗。','cost'],[3,4,'采购清单','按首单 240 件锁定面辅料。','cost'],[4,5,'齐套日期','物料到齐后，检查插单对原定交期的影响。','schedule'],[5,6,'可交付数量','按首批质检放行数安排商品上架。','quality'],[6,7,'上新计划','交接主图、实际价格和开售节奏。','swim'],[7,0,'售后反馈','按批次区分生产偏差和版型问题。','trace']]],
12:['fork',
'样衣任务|工具 · 8 课|运营 · 8 课|设计 · 7 课|管理 · 4 练|交付复测|独立操作','pack tech trend pattern team lens store',
[[0,1,'整理资料','从同一份工艺单提取商品字段。',7],[1,5,'商品参数表','核对缺项和计量单位。',7],[0,2,'分析销量','核对渠道销售与退货数据。',8],[2,5,'备货建议','复核尺码配比和库存依据。','stock'],[0,3,'制作素材','把实拍商品放入不同渠道场景。',6],[3,5,'多尺寸主图','对照样衣检查细节。',0],[0,4,'组织决策','对比交期、预算和商品成本。','schedule'],[4,5,'经营复盘','核对预算偏差和责任人。','cockpit'],[5,6,'独立验收','换一款未参与练习的样衣，独立完成交付。','scene20']]],
18:['journey',
'用户种草|浏览咨询|下单付款|物流运输|售后退换|复购关怀','voice lens money truck support store',
[[0,1,'“有上身图吗？”','调取同款试穿图，标明试穿尺码。',6],[1,2,'“两张券能叠加吗？”','按选中的规格试算到手价。',10],[2,3,'“能改地址吗？”','先查出库状态，再判断能否修改。',4],[3,4,'“试穿后能退吗？”','核对退换条款，符合条件再转售后。','scene26'],[4,5,'“有更宽松的款吗？”','按顾客授权的偏好推荐版型。',4]]],
20:['stairs',
'企业诊断|项目定制|执行陪跑|样本验收|团队接手','lens layers tech trend team',
[[0,1,'提效场景清单','记录当前耗时、差错和返工。'],[1,2,'试点计划','明确负责人、样本与验收标准。'],[2,3,'复盘报告','把人工复核和返工计入成本。'],[3,1,'未达标 · 返回定制','复查差错原因，调整试点范围。'],[1,2,'修订方案','按修订方案重新执行。'],[2,3,'重新复测','同批样本对照后，再用留出的新样本验收。'],[3,4,'通过 · 移交手册','内部负责人接手日常操作。']]],
21:['decision',
'核对动销|断码预警|确认交期|核准预算|分码追单|调整渠道','trend lens mill money pack store',
[[0,1,'销售明细',s=>`本周售出 ${s.weekSales} 件，核对各尺码剩余库存。`,'stock'],[1,2,'缺货风险',s=>`可售 ${s.inventory} 件，${s.shortages} 个规格可能在到货前断码。`,'stock'],[2,3,'交付承诺',s=>`交期 ${s.lead} 天，按每天 ${s.cap} 件核对可用产能。`,'schedule'],[3,4,'采购额度',s=>`预算 ¥${s.budget.toLocaleString()}，基础成本每件 ¥${s.cost}。`,'planning'],[4,5,'分码建议',s=>`建议追单 ${s.reorder} 件，缺货早于到货的规格优先调拨。`,'stock'],[5,0,'渠道反馈','按到货日期调整投放，再核对一周动销。','cockpit']]],
22:['stack',
'组织与文化|运行保障|数字基础|业务运营|转型战略','team tech layers store trend',
[[0,1,'人员与职责','明确数据负责人和审批权限。'],[1,2,'接入权限','按权限接入商品资料，实时库存从业务系统读取。','systems'],[2,3,'知识检索','把已核实的产品资料交给客服。',4],[3,4,'经营反馈','用质量、成本与效率调整战略。','cockpit']]],
25:['loop',
'营销内容|直播讲解|店铺运营|商品管理|数据分析|渠道巡查','voice photo store pack trend lens',
[[0,1,'卖点与主图','生成讲解手卡，核对实物细节。',6],[1,2,'直播商品','同步货号、价格和优惠。',10],[2,3,'订单明细','按规格核对可售库存。','stock'],[3,4,'库存与销量','从尺码和可售天数识别缺货风险。','stock'],[4,5,'异常提醒','对照页面核查改价与卖点。',11],[5,0,'内容修订','下架无依据的表述，更新素材。',3]]],
26:['branching',
'顾客申请|客服核验|物流处理|仓库验收|财务审批|原单回查|结案复盘','team support truck pack money lens layers',
[[0,1,'退款申请','核对订单、申请范围和顾客授权。',2],[1,2,'已发货','先确定在途还是已签收，再发起拦截或退货。',2],[2,3,'退件物流单','收到实物后验货，拦截申请不能代替签收。','systems'],[3,4,'验收记录','凭合格入库或异常隔离记录核对退货数量。','quality'],[1,4,'未发货分支','确认未出库并停止发货后，核对可退金额。',2],[4,5,'执行回执','审批通过后按原单核对结果，不明时暂停。','systems'],[5,6,'结案凭证','已核对退款结果，按款号追踪同类反馈。','trace']]],
39:['services',
'企业需求|岗位实训|咨询陪跑|工具选型|定制开发|岗位练习与手册|试点计划与验收报告|选型与权限清单|流程与交接说明','team team lens tech layers pattern trend support pack',
[[0,1,'岗位能力','先选定一项真实的岗位练习。'],[1,5,'培训交付','把练习样本和操作步骤留给团队。'],[0,2,'试点目标','选择高频流程，记录当前成本。'],[2,6,'陪跑交付','用同批样本比较差错和耗时。'],[0,3,'工具评估','确认数据边界与接入条件。'],[3,7,'选型交付','列明工具、可用数据和审批角色。'],[0,4,'流程定制','把系统接口、人工判断和异常处理串起来。'],[4,8,'开发交付','移交可运行的流程和维护说明。']]]
}

const ns='http://www.w3.org/2000/svg'
const small=matchMedia('(max-width:800px)')
const actions=['样衣核对','改价流程','退换流程','详情页','商品问答','评价分析','商品图','文档解析','销售报表','标题优化','价格复核','用语检查','尺码比较','反馈分析']
Object.assign(actions,{planning:'首单企划',cost:'物料核价',schedule:'排产模拟',stock:'追单测算',profit:'单款贡献',quality:'生产质检',trace:'售后追溯',swim:'上新泳道',cockpit:'经营复盘',systems:'业务系统'})
Object.assign(actions,{scene12:'岗位实训',scene20:'试点验收',scene26:'退款履约',scene24:'自动化全景',scene22:'企业架构',handoffs:'审批交接'})
const offers=['scene12','scene20','scene24','scene22']
stories[39][3].forEach((step,i)=>step[4]=offers[Math.floor(i/2)])
const order={10:[0,1,2,3,7,6,5,4],21:[0,1,2,5,4,3],22:[4,3,2,1,0],25:[0,1,2,5,4,3],26:[0,1,2,5,4,3,6],39:[0,1,5,2,6,3,7,4,8]}
// Source and destination task for each business handoff. Empty slots are gateways.
const focusTasks={
 10:[[1,1],[2,0],[2,0],[2,0],[2,1],[2,1],[0,1],[2,1]],
 12:[[null,0],[3,null],[null,0],[5,null],[null,4],[5,null],[null,2],[0,null],[null,null]],
 18:[[3,0],[3,0],[0,0],[2,3],[1,0]],
 20:[[2,1],[3,0],[3,0],[2,2],[1,2],[1,1],[3,2]],
 21:[[2,0],[2,0],[2,0],[1,0],[2,0],[2,0]],
 22:[[1,1],[2,2],[2,8],[8,2]],
 25:[[5,0],[3,1],[1,2],[3,0],[0,3],[0,4]],
 26:[[2,0],[2,1],[2,0],[2,1],[2,1],[2,0],[1,1]],
 39:[[null,1],[1,null],[null,0],[1,null],[null,2],[3,null],[null,2],[2,null]]
}
function make(tag,cls){
 const el=document.createElement(tag);el.className=cls;return el
}
for(const [key,[layout,names,icons,steps]] of Object.entries(stories)){
 const scene=$('#scene'+key),id=+key
 const rows=diagrams[id][2]
 scene.classList.add('network',layout)
 const graph=make('div','tree'),receipt=make('div','receipt')
 const svg=document.createElementNS(ns,'svg')
 svg.setAttribute('aria-hidden',true)
 const canvas=make('canvas','energy'),ctx=canvas.getContext('2d')
 graph.append(svg,canvas)
 const titles=names.split('|'),glyphs=icons.split(' ')
 const nodes=titles.map((label,i)=>{
  const box=make('div','unit'),b=make('button','station'),list=make('div','twigs')
  box.dataset.node=i
  b.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="'+signs[glyphs[i]]+'"/></svg><b>'+label+'</b>'
  if(rows[i])rows[i].split('|').forEach((item,n)=>{
   const [text,to]=item.split('@')
   const leaf=document.createElement('span')
   const label=(id===12?'<em>0'+(n+1)+'</em>':'')+text
   if(to!=null){
    const button=document.createElement('button')
    button.dataset.demo=to
    button.title='打开'+actions[to]
    button.innerHTML=label
    leaf.append(button)
   }else leaf.innerHTML=label
   list.append(leaf)
  })
  if(id===21)b.append(make('strong','measure'))
  if(id===39&&i>=5)b.dataset.demo=offers[i-5]
  box.append(b)
  if(list.childElementCount)box.append(list)
  else box.classList.add('terminal')
  b.onclick=()=>{
   const next=steps.findIndex(([a],n)=>n>at&&a===i)
   const first=steps.findIndex(([a])=>a===i)
   show(next>=0?next:first>=0?first:steps.findIndex(([,z])=>z===i),i)
   energize(i)
  }
  list.onclick=e=>{
   const leaf=e.target.closest('[data-demo]')?.parentElement
   if(!leaf)return
   const source=steps.findIndex(([a])=>a===i)
   show(source<0?steps.findIndex(([,z])=>z===i):source,i)
   Array.from(list.children).forEach(item=>item.classList.toggle('relatedTask',item===leaf))
  }
  return {box,b,list}
 })
 const sequence=order[id]||nodes.map((_,i)=>i)
 nodes.forEach(({box},i)=>box.style.setProperty('--mobile-order',i))
 for(const i of sequence)graph.append(nodes[i].box)
 scene.append(graph,receipt)
 let requested=false,stepTimer
 const resume=make('button','playAgain')
 resume.dataset.tourStart=''
 resume.textContent='继续演示'
 resume.onclick=()=>{requested=true;scene.removeAttribute('data-manual')}
 const branchTags=id===26?['已发货','未出库'].map(label=>{
  const tag=make('span','branchLabel');tag.textContent=label;graph.append(tag);return tag
 }):[]
 let at=0,frame=0,start=0,wires=[],arms=[],shown=false,opening=false
 function energize(i){
  if(!scene.classList.contains('inShot')||reduced.matches)return
  Array.from(nodes[i].list.children).forEach((leaf,n)=>{
   leaf.animate([{color:'#f4ff86',boxShadow:'inset 2px 0 #edff55,0 0 16px #ddff0033',backgroundColor:'#7e9d3866',translate:'0 -2px'},{color:'#f4ffab',offset:.45},{}],{duration:1280,delay:430+n*92,easing:'ease-out'})
  })
 }
 function selectNode(index){
  nodes.forEach(({b,box},n)=>{
   b.setAttribute('aria-pressed',index===n)
   box.classList.toggle('selected',index===n)
  })
 }
 function show(i,selected=steps[i][0]){
  at=i;scene.dataset.part=i
  branchTags.forEach((el,n)=>el.classList.toggle('chosenRoute',i===(n?4:1)))
  const [a,b,item,base,demo]=steps[i]
  const desc=typeof base==='function'?base(Ops.s):base
  receipt.innerHTML='<div class="routeName"><small>'+String(i+1).padStart(2,'0')+' / '+String(steps.length).padStart(2,'0')+'</small>'+titles[a]+' <i>→</i> '+titles[b]+'</div><div class="payload"><b>'+item+'</b><span>'+desc+'</span></div>'+(demo!=null?'<button data-demo="'+demo+'">'+actions[demo]+' ↗</button>':'')
  selectNode(selected)
  nodes.forEach(({box},n)=>{
   box.classList.toggle('origin',a===n)
   box.classList.toggle('destination',b===n)
   box.classList.remove('arrived')
   const focus=n===a?focusTasks[id][at][0]:n===b?focusTasks[id][at][1]:null
   Array.from(nodes[n].list.children).forEach((leaf,j)=>leaf.classList.toggle('relatedTask',j===focus))
  })
  restart()
 }
 if(id===21){
  function measure(s){
   const values=[s.weekSales+' 件 / 周',s.shortages+' 个规格',s.lead+' 天','¥'+s.budget.toLocaleString(),s.reorder+' 件',s.inventory+' 件可售']
   nodes.forEach(({b},n)=>b.querySelector('.measure').textContent=values[n])
   if(receipt.childElementCount){
    const desc=steps[at][3]
    receipt.querySelector('.payload span').textContent=typeof desc==='function'?desc(s):desc
   }
  }
  Ops.watch(measure);measure(Ops.s)
 }
 function resize(){
  const w=graph.clientWidth,h=graph.clientHeight,root=graph.getBoundingClientRect()
  if(!w||!h)return
  const dpr=Math.min(1.6,devicePixelRatio)
  canvas.width=Math.round(w*dpr);canvas.height=Math.round(h*dpr);ctx.setTransform(dpr,0,0,dpr,0,0)
  svg.replaceChildren()
  function rect(el){
   const r=el.getBoundingClientRect()
   return {x:r.left-root.left+r.width/2,y:r.top-root.top+r.height/2,l:r.left-root.left,t:r.top-root.top,r:r.right-root.left,b:r.bottom-root.top}
  }
  function link(d,cls){
   const p=document.createElementNS(ns,'path')
   p.setAttribute('d',d);p.setAttribute('class',cls);svg.append(p)
   const len=p.getTotalLength(),n=Math.min(200,Math.max(20,Math.round(len/4)))
   return {p,coords:Array.from({length:n+1},(_,j)=>p.getPointAtLength(len*j/n))}
  }
  const spots=nodes.map(n=>rect(n.b))
  branchTags.forEach((tag,n)=>{
   const a=spots[1],b=spots[n?4:2]
   tag.style.left=(a.x+b.x)/2+'px'
   tag.style.top=(a.y+b.y)/2+'px'
  })
  const lines=new Map()
  wires=steps.map(([a,b])=>{
   if(lines.has(a+'-'+b))return lines.get(a+'-'+b)
   const s=spots[a],e=spots[b]
   let d='M'+s.x+' '+s.y
   const dx=e.x-s.x,dy=e.y-s.y
   if(small.matches){
    const side=a<b?1:-1,x=side>0?w-2:2
    d+=' H'+x+' V'+e.y+' H'+e.x
   }else if(id===12&&a>0&&a<5){
    const x=rect(nodes[a].box).r+Math.min(8,w*.006)
    d+=' H'+x+' V'+(e.t-14)+' H'+e.x+' V'+e.y
   }else if(id===20&&a===3&&b===1){
    d+=' H1 V'+e.y+' H'+e.x
   }else if(id===39&&a>0){
    const y=rect(nodes[a].box).b-1
    d+=' V'+y+' H'+e.x+' V'+e.y
   }else if(id===26&&b===6){
    const x=rect(nodes[a].box).l+1
    d+=' H'+x+' V'+e.y+' H'+e.x
   }else if(Math.abs(dx)<3||Math.abs(dy)<3)d+=' L'+e.x+' '+e.y
   else d+=' C'+s.x+' '+(s.y+dy*.54)+' '+e.x+' '+(s.y+dy*.46)+' '+e.x+' '+e.y
   const edge=link(d,'trunk')
   // The buried part of a link must not delay the handoff.
   const inside=(p,r)=>p.x>r.l&&p.x<r.r&&p.y>r.t&&p.y<r.b
   const visible=edge.coords.filter(p=>!inside(p,s)&&!inside(p,e))
   if(visible.length>1)edge.coords=visible
   lines.set(a+'-'+b,edge);return edge
  })
  arms=nodes.map(({list,b,box},i)=>{
   const s=spots[i],row=getComputedStyle(box).flexDirection==='row'
   return Array.from(list.children,(leaf,n)=>{
    const e=rect(leaf)
    let d
    if(row){
     const y=rect(box).b-1
     d='M'+s.x+' '+s.y+' V'+y+' H'+e.x+' V'+e.b
    }else{
     const x=e.l-10,y=e.y
     d='M'+s.x+' '+s.y+' H'+x+' V'+y+' H'+e.l
     if(Math.abs(x-s.x)<8)d='M'+s.x+' '+s.y+' V'+y+' H'+e.l
    }
    const twig=link(d,'twig');twig.up=twig.coords.slice().reverse();return twig
   })
  })
  restart()
 }
 function beam(edge,t,main,reverse=false){
  if(t<0||t>=1.5)return
  const tone=!main?'branch':id===20&&at===3?'warning':'main'
  drawSignal(ctx,reverse?edge.up:edge.coords,t,edge.p.classList.contains('trunk')?1.5:1.2,tone)
 }
 // Times are in milliseconds. Each beat starts from the active business event.
 function score(){
  const [a,b]=steps[at], [source,target]=focusTasks[id][at]
  const signals=[],events=[]
  const event=(when,play)=>events.push({when,play})
  const signal=(edge,when,duration,hot=false,reverse=false)=>signals.push({edge,when,duration,hot,reverse})
  const flash=(el,when,duration=970,accent=false)=>{
   if(!el)return
   event(when,()=>{
    const rgb=accent?'238,255,71':'118,206,255'
    const anim=el.animate([{},{
     boxShadow:'inset 0 0 20px rgba('+rgb+',.21),0 0 14px rgba('+rgb+',.25)',
     borderColor:'rgba('+rgb+',.95)',color:accent?'#faffab':'#dcfaff',offset:.25},{}],{duration,easing:'ease-out'})
    liveEffects.push(anim)
   })
  }
  function branches(index,when,gap,pattern='out',focus=null){
   const last=arms[index].length-1
   arms[index].forEach((edge,n)=>{
    const rank=pattern==='pairs'?Math.floor(n/2):pattern==='center'?Math.abs(last*.5-n):pattern==='back'?last-n:n
    const delay=when+rank*gap
    signal(edge,delay,690,n===focus,pattern==='back')
    flash(nodes[index].list.children[n],delay+(pattern==='back'?0:590),1050,n===focus)
   })
  }
  function parallel(k,when,duration){
   if(k===at||small.matches)return
   signal(wires[k],when,duration)
   const [x,y]=steps[k]
   if(x!==a)flash(nodes[x].b,when,720)
   if(y!==b)flash(nodes[y].b,when+duration-90,1200)
  }
  let lead=source==null?0:580,run,rest
  let landing
  switch(id){
   case 10: // Each station passes one sample on. The factory returns a longer feedback signal.
    run=at===7?1540:930;rest=at===7?2380:1680
    landing=t=>{
     branches(b,t,115,'out',target)
    }
    break
   case 12: // Four teams work from the same sample and converge for review.
    run=a===0?1260:1450;rest=b===5?1910:2590
    if(a===0){
     for(const k of [0,2,4,6]){
      parallel(k,0,run)
      if(k!==at&&!small.matches)branches(steps[k][1],run,125)
     }
    }else if(b===5){
     for(const k of [1,3,5,7])parallel(k,lead,run)
    }
    landing=t=>branches(b,t,135,'out',target)
    break
   case 18: // Question, lookup, reply.
    lead=1060;run=850;rest=2690
    flash(receipt.querySelector('.payload b'),0,880,true)
    landing=t=>{
     branches(b,t,145,'out',target)
     const reply=receipt.querySelector('.payload span')
     liveEffects.push(reply.animate([{opacity:.15,translate:'0 6px'},{}],{delay:t,duration:580,fill:'backwards'}))
    }
    break
   case 20: // Review evidence before taking the return route.
    lead=at===3?1450:780;run=at===3?1680:880;rest=at===3?2430:1980
    landing=t=>branches(b,t,195,at===3?'back':'out',target)
    break
   case 21: // Let the team read each live planning figure before the next transfer.
    run=at>=5?1490:1020;rest=2250
    landing=t=>{
     branches(b,t,110,'pairs',target)
    }
    break
   case 22: // Build each layer from its dependencies, starting in the centre.
    lead=940;run=810;rest=arms[b].length>6?2980:2210
    branches(a,0,40,'back',source)
    landing=t=>{
     branches(b,t,255,'center',target)
    }
    break
   case 25: // Publish channel assets in pairs, then collect the metrics for the next run.
    run=b===4?1380:900;rest=b===5?2480:1790
    landing=t=>{
     branches(b,t,187,'pairs',target)
    }
    break
   case 26: // An unshipped order needs no warehouse return.
    lead=b===4?1210:685;run=b===6?1690:1210;rest=b===4||b===6?2860:1980

    landing=t=>{
     branches(b,t,126,'pairs',target)
    }
    break
   case 39: // Follow a service lane all the way to the deliverable.
    run=a===0?1070:1230;rest=a===0?1580:2040
    landing=t=>{
     if(a===0)branches(b,t,155,'out',target)
     else flash(nodes[b].b,t+420,910)
    }
    break
  }
  if(source!=null&&id!==22)signal(arms[a][source],Math.max(0,lead-700),Math.min(lead,700),true,true)
  signal(wires[at],lead,run,true)
  const arrival=lead+run
  event(arrival,()=>{
   selectNode(b)
   nodes[b].box.classList.add('arrived')
  })
  // Schedule all secondary branches now, so no timer can outlive its scene.
  landing(arrival)
  const end=arrival+rest
  return {events:events.sort((x,y)=>x.when-y.when),signals,end,arrival}
 }
 let track,unshipped=false,liveEffects=[]
 function draw(now){
  frame=0
  if(!scene.classList.contains('inShot')||scene.hasAttribute('data-manual')||document.hidden||!wires.length)return
  if(document.querySelector('dialog[open]'))return
  if(!start)start=now
  const t=now-start
  ctx.clearRect(0,0,graph.clientWidth,graph.clientHeight)
  if(opening&&t<2850){
   sequence.forEach((i,j)=>arms[i].forEach((edge,n)=>beam(edge,(t-j*157-n*88)/510,false)))
  }
  if(t>2850)opening=false
  while(track.events.length&&track.events[0].when<=t)track.events.shift().play()
  for(const s of track.signals)beam(s.edge,(t-s.when)/s.duration,s.hot,s.reverse)
  if(t>=track.end){advance();return}
  frame=requestAnimationFrame(draw)
 }
 function restart(){
  cancelAnimationFrame(frame);clearTimeout(stepTimer);start=0
  for(const anim of liveEffects)anim.cancel()
  liveEffects=[]
  wires.forEach(edge=>edge.p.classList.toggle('carrying',edge===wires[at]))
  arms.forEach((edges,n)=>edges.forEach((edge,j)=>{
   edge.p.classList.toggle('feed',nodes[n].list.children[j].classList.contains('relatedTask'))
  }))
  ctx.clearRect(0,0,graph.clientWidth,graph.clientHeight)
  if(scene.hasAttribute('data-manual')){
   if(!resume.isConnected)receipt.querySelector('.routeName').prepend(resume)
   return
  }
  if(!scene.classList.contains('inShot')||document.hidden||document.querySelector('dialog[open]'))return
  selectNode(steps[at][0])
  nodes[steps[at][1]].box.classList.remove('arrived')
  opening=!shown&&arms.length>0
  if(opening){
   shown=true
   if(!reduced.matches)sequence.forEach((i,j)=>{
    const {box,list}=nodes[i]
    liveEffects.push(box.animate([{opacity:.5},{}],{delay:j*70,duration:410,fill:'backwards'}))
    Array.from(list.children).forEach((leaf,n)=>{
     liveEffects.push(leaf.animate([{opacity:.34,translate:'0 4px'},{}],{delay:150+j*115+n*75,duration:460,fill:'backwards'}))
    })
   })
  }
  if(!wires.length)return
  if(reduced.matches){
   // Explicit resume still steps through the story without moving effects.
   if(requested)stepTimer=setTimeout(advance,4200)
   return
  }
  track=score()
  liveEffects.push(receipt.animate([{'--run':'0deg'},{'--run':'360deg'}],{duration:track.end,easing:'linear',fill:'forwards'}))
  frame=requestAnimationFrame(draw)
 }
 new ResizeObserver(resize).observe(graph)
 new MutationObserver(restart).observe(scene,{attributes:true,attributeFilter:['class','data-manual']})
 document.addEventListener('visibilitychange',restart)
 reduced.addEventListener('change',restart)
 for(const dialog of $$('dialog'))new MutationObserver(restart).observe(dialog,{attributes:true,attributeFilter:['open']})
 function advance(){
  let next=(at+1)%steps.length
  if(id===26){
   if(at===6)unshipped=!unshipped
   if(at===0&&unshipped)next=4
   if(at===3)next=5
  }
  if(small.matches){
   const visible=nodes.map(({b})=>{const r=b.getBoundingClientRect();return r.top>=60&&r.bottom<innerHeight})
   const candidates=steps.map(([a,b],i)=>visible[a]&&visible[b]?i:-1).filter(i=>i>=0)
   if(candidates.length&&!candidates.includes(next))next=candidates.find(i=>i>at)??candidates[0]
  }
  show(next)}
 show(0)
}
})()