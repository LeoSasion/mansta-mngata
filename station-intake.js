// Reuse the facts already shown on a local practice slip. No network lookup,
// automatic booking or reuse of a later price or stock balance.
const StationIntake=(()=>{
 const B=StationBook,R=StationRules,e=Studio.safe,money=OrderBook.money
 const sum=a=>a.reduce((x,y)=>x+y,0),parts=s=>s.split('-').map(Number)
 const qty=x=>x+' 件'
 const kinds=['试样','试销','补单']
 const owner=(days=3)=>({owner:2,days,proof:1})
 function build(code){
  const [source,...p]=code.split('/')
  const card=(title,id,x,rows,advice,art={})=>({title,id,x,rows,advice,art})
  function sample(color,len,neck,trim,more=[]){
   return card('复版单','15-03',{neck:neck*10,length:len*10},[
    ['面料',['云白','烟蓝','绛红'][color]],['下摆',+trim?'素面':'同色云纹'],
    ['衣长',len+' cm'],['领高',neck+' cm'],...more
   ],'换算为毫米，与 V3 封样对照。改款差异需单独评审。')
  }
  switch(source){
   case 'season':return SeasonRelay.record(code)
   case 'exercise':{
    const id=p[0].slice(0,5),b=+(p[0].endsWith('-B')),t=B.all.get(id)
    return card('岗位核对题',id,R.preset(id,b),[['岗位',t.dept],['情境',t.examples[b]]],'沿用这道题的合成样本。实操需要重新核对参数并送审。')
   }
   case 'sample':return sample(...p)
   case 'firstpiece':return card('首件停线','17-01',{neck:+p[0],offset:+p[1],phase:0},[
    ['领高',p[0]+' mm'],['扣位偏移',p[1]+' mm']
   ],'核对两项实测值。修正后仍要在原工单复测。')
   case 'batch':{
    const checks=p[0],bad=checks.replaceAll('1','').length
    return card('盘扣复检','17-04',{n:checks.length,bad},[...checks].map((v,i)=>['返修件 0'+(i+1),['待判定','已合格','扣位偏移','拆线痕迹'][v]]),'逐件带入本轮结论。岗位练习不改变整款的放行数量。',{checks})
   }
   case 'sewing':return card('过程返修','17-04',{n:+p[1],bad:+p[1]},[
    ['裁片包',String(+p[0]+1).padStart(2,'0')],['本包已报工',qty(p[2])],['隔离',qty(p[1])],['本批外协',qty(p[3])]
   ],'按隔离量逐件重检。过程返修与成衣终检分开记录。',{checks:'0'.repeat(+p[1])})
   case 'material':{
    const lines=p.map(parts),[need,good,bad]=lines[0]
    const rows=lines.map(([order,ok,rejected,rate],i)=>[['面料','盘扣','里布'][i],ok+' / '+order+[' 米',' 副',' 米'][i]+'　隔离 '+rejected+'　单价 ¥'+rate])
    return need?card('采购验收','11-05',{need,received:good+bad,bad},rows,'带入面料采购量、实收与隔离。其余物料附在交接说明里。'):
     card('采购验收','18-05',owner(),rows,'本批未采购面料，按剩余物料交给负责人核对。')
   }
   case 'receipt':{
    const lines=p.map(v=>v.split('-').slice(-3).map(Number))
    const expect=sum(lines.map(v=>v[0])),short=sum(lines.map(v=>v[1])),held=sum(lines.map(v=>v[2]))
    return card('补单到仓','03-02',{expect,received:expect-short-held,sku:4},[
     ['本批预约',qty(expect)],['短到',qty(short)],['待放行',qty(held)],['合格签收',qty(expect-short-held)]
    ],'仅带入本次补单，剔除短到和未放行件，不合并首批库存。')
   }
   case 'count':{
    const [book,locked,held]=parts(p[1]),[actual,damaged]=parts(p[2])
    return card('库位盘点','03-03',{book,actual,sku:OrderBook.sizes.indexOf(p[0]),inbound:0,counted:0},[
     ['尺码',p[0]],['良品实点 / 账面',actual+' / '+book],['隔离实点 / 账面',damaged+' / '+held],['其中锁定',qty(locked)]
    ],'核对本码良品。隔离件回原盘点单单独复核，锁定数仍在实存内。')
   }
   case 'cashcheck':{
    const [ref,serial,left,amount]=p
    return card('待核流水','12-05',{due:+amount/100,bank:0,proof:2},[
     ['原单',ref],['流水',serial],[+left<0?'待付':'待收',money(Math.abs(+left))],['本次申请',money(+amount)]
    ],'本次只核对这一笔申请。回执未明时确认额暂填 0，按原流水回查。')
   }
   case 'order':{
    const j=OrderDesk.journal(),o=OrderBook.restore(j.prefix,j.events).orders.find(v=>v.ref===p[0])
    B.check(o,'请重新打开来源订单。')
    const r=OrderBook.statement(o),gross=o.price*o.n,closed=o.state==='closed'
    const cost=o.shipped?r.net-r.contribution:o.n*(o.cost+o.fee+o.ad)+o.freight
    return card('订单核算','12-01',{gross:gross/100,refund:r.refund/100,cost:cost/100,proof:closed?0:2},[
     ['订单',o.ref],['云白 '+OrderBook.sizes[o.sku],qty(o.n)],['实收',money(gross)],['已退',money(r.refund)],['成本与费用',money(cost)]
    ],closed?'带入原单结算数据。再次试算不重复计入经营结果。':'订单尚未结算，当前只作试算。请在原台核实结算回执。')
   }
   case 'review':{
    const unit=p[0]==='lot'?['cm','件','ΔE'][p[1]]:['cm','mm','件'][p[3]]
    const measured=p.at(-2)==='none'?'未复测':(+p.at(-2)/10)+' '+unit
    if(p[0]==='lot'){
     const topic=+p[1],lot=+p[2],[title,list]=Studio.topics[topic]
     return card('评价批次','04-05',{topic,lot,n:40,bad:list[lot],proof:0},[
      ['反馈',title],['批次',cuffLots[lot][0]],['同类反馈',list[lot]+' / 40'],['复测记录',measured]
     ],'按签收后 14 天的同批样本复核，不推断其他批次。')
    }
    return card('售后复核','18-05',{...owner(),proof:+(+p.at(-1)!==4)},[
     ['原单',p[1]],['尺码',p[2]],['问题',OrderBook.issues[+p[3]]],['复测记录',measured]
    ],'单笔售后只转交复核责任，不计入独立批次的抽样率。')
   }
   case 'dropplan':return card('经营交付','18-05',owner(+p[7]),[
    ['批号',p[0]],['已结',p[1]+' 单'],['净收付',money(+p[2])],['已结贡献',money(+p[3])],['可售',qty(p[5])],['交付',kinds[p[6]]+' · '+p[7]+' 天']
   ],'按签收时的目标拟定责任人和复核期限。')
   case 'accepted':{
    const [prefix,seq,days,kind,...args]=p,fix=args.indexOf('fix')
    const head=[['交接单',prefix+' / '+seq],['期限',days+' 天']]
    if(fix!==-1){
     const [method,q,r,g,u,c]=args.slice(fix+1).map(Number)
     const facts=kind==='sample'?[['返修',qty(q)],['复验',qty(r)]]:
      kind==='trial'?[['成交',qty(q)],['投放',money(r)],['贡献',money(g)],['调整量',qty(u)],['调整额',money(c*100)]]:
      [['到仓','D'+q],['拒收',qty(r)],['调整量',qty(g)],['交期',u+' 天']]
     return card(({sample:'试样',trial:'试销',reorder:'补单'})[kind]+'纠偏','18-05',owner(+days),[...head,...facts],'带入原交付期限，重新指定复核责任。纠偏方法编号 '+(method+1)+'。')
    }
    if(kind==='sample')return sample(args[0],args[1],+args[2]/2,args[3],[...head,['试样',qty(args[4])]])
    if(kind==='trial'){
     const [price,cost,fee,ship,loss,stock,n,total]=args.map(Number)
     return card('试销贡献','18-04',{price:price/100,cost:(cost+fee+ship+loss)/100,ad:Math.round(total*100/n)/100},[
      ...head,['成交价',money(price)],['目标 / 可售',n+' / '+stock],['投放总额','¥'+total]
     ],'按一件一单分摊推广费，单件取到分。总额以原表为准。')
    }
    const [cost,budget,due,cap,stock,demand]=args
    const left=parts(stock),need=parts(demand)
    const lots=need.map((n,i)=>n>left[i]?Math.max(12,Math.ceil((n-left[i])/6)*6):0)
    return card('补单产能','16-02',{remain:sum(lots),rush:0,cap:+cap,due:+due},[
     ...head,['分码补量',lots.join(' / ')],['成本',money(+cost*sum(lots))],['预算',money(+budget)]
    ],'按原单各码缺口、起订量与整包数计算。只预填本次件数、产能和交期。')
   }
  }
 }
 function open(trigger){
  const code=trigger.dataset.intake
  let record,issue=''
  try{
   record=build(code)
   if(!record)return
   const {id,x,art}=record
   for(const f of B.all.get(id).fields)B.check(Object.hasOwn(x,f.id),'有输入项缺少来源。')
   R.evaluate(id,x)
   B.artwork({...B.art(id),...art})
  }catch{issue='这份来源无法完整带入。请保留原单，回到办理页检查数值和范围。'}
  const dlg=document.createElement('dialog')
  dlg.className='wiBridge'
  dlg.setAttribute('aria-label','本页交接预览')
  const t=B.all.get(record?.id)
  const old=trigger.getAttribute('href')
  const local=old?.startsWith('http://127.0.0.1:8820/#')
  const rows=record?.rows||[]
  dlg.innerHTML=`<div class="wiHeading"><div><small>YW–01　/　模拟交接</small>
    <h2>${e(record?.title||'原单核对')}</h2></div>
    <button type="button" data-wi-close aria-label="返回来源">×</button></div>
   <div class="wiBody">
    <dl>${rows.map(([key,val])=>`<div><dt>${e(key)}</dt><dd>${e(String(val))}</dd></div>`).join('')}</dl>
    ${issue?`<p role="alert">${issue}</p>`:`<div class="wiTarget"><small>${e(t.dept)}　/　${t.id}</small><b>${e(t.name)}</b>
      <p>${e(record.advice)}</p></div>
     <label>交接意见 <small>选填</small><input maxlength="120" placeholder="例如，需复核原单数量" autocomplete="off"></label>`}
    <div class="wiFooter">
     ${!issue?'<button class="cta" type="button" data-wi-start>带入本页草稿 →</button>':''}
     <button data-wi-close type="button">返回原单</button>
    </div>
    ${local?`<details><summary>另开独立练习库（可选）</summary>
     <p>需本机服务运行在 8820 端口。另开页面只带原单参数，不含交接意见。</p>
     <a href="${e(old)}" target="_blank" rel="noopener noreferrer">打开本机练习库 ↗</a></details>`:''}
   </div>`
  dlg.querySelectorAll('[data-wi-close]').forEach(q=>q.onclick=()=>dlg.close())
  const start=dlg.querySelector('[data-wi-start]')
  if(start)start.onclick=()=>{
   const note=[record.title,...rows.map(([k,v])=>k+' '+v)].join('　·　')
   const memo=dlg.querySelector('input').value.trim()
   dlg.close()
   StationDesk.intake({...record,note,memo})
  }
  dlg.addEventListener('close',()=>dlg.remove(),{once:true})
  document.body.append(dlg)
  dlg.showModal()
 }
 document.addEventListener('click',event=>{
  const target=event.target.closest('[data-intake]')
  if(!target||event.ctrlKey||event.metaKey||event.shiftKey||event.altKey||event.defaultPrevented)return
  event.preventDefault()
  open(target)
 })
 return {build}
})()
