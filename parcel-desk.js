// Offline scanner and packing bench for the currently selected YW-01 order.
// Nothing is issued until the same order ledger accepts a pick or a shipment.
const ParcelDesk=(()=>{
 const B=OrderBook,{sizes,labels,unitTag,stops,cartons,money}=B
 const button=(op,text,main=false,cond=true)=>`<button type="button" data-pk="${op}" class="${main?'cta':'pkButton'}" ${cond?'':'disabled'}>${text}</button>`
 const pad=n=>String(n).padStart(2,'0')
 const opt=(v,text,selected)=>`<option value="${v}" ${selected?'selected':''}>${text}</option>`
 const waybill=o=>'YF-'+o.ref.slice(3)
 const boxCount=(o,box)=>Math.ceil(o.n/cartons[box][1])
 function packing(o,box,ids){
  const limit=cartons[box][1]
  return Array.from({length:boxCount(o,box)},(_,i)=>ids.slice(i*limit,(i+1)*limit))
 }
 function sheet(o,box,express){
  const ids=o.serials||Array.from({length:o.n},(_,i)=>i+1)
  const rows=[['模拟订单','出库状态','运单','配送','装箱序号','包装','件序','本单货签','款号','颜色','尺码']]
  const number=box==null?1:boxCount(o,box)
  for(const [i,k] of ids.entries()){
   const carton=box==null?'—':pad(1+Math.floor(i/cartons[box][1]))+' / '+pad(number)
   rows.push([o.ref,o.state==='cancelled'?'已撤单':o.shipped?'已出库':'未出库',o.shipped?waybill(o):'未出库',express?'次日达':'标准件',carton,box==null?'未分箱':cartons[box][0],k,
    o.serials?unitTag(o,k):'手工复核','YW-01','云白',sizes[o.sku]])
  }
  Studio.download(o.ref+'-装箱清单.csv',rows.map(r=>r.join(',')).join('\r\n'),'text/csv')
 }
 async function label(o){
  const c=document.createElement('canvas'),p=c.getContext('2d')
  c.width=1000;c.height=660
  p.fillStyle='#e7eff5';p.fillRect(0,0,c.width,c.height)
  p.textBaseline='middle'
  function text(str,x,y,n=32,ink='#0a1a29',align='left'){
   p.fillStyle=ink;p.textAlign=align
   p.font='bold '+n+'px "Microsoft YaHei", sans-serif'
   p.fillText(str,x,y)
  }
  const bands=['M N G A T A     /     Y W – 0 1','模拟出库联　·　不能寄件']
  p.fillStyle='#07192b';p.fillRect(0,0,1000,98)
  text(bands[0],44,49,25,'#e8fbff')
  text(bands[1],956,49,26,'#edff15','right')
  text(waybill(o),46,199,61);text(o.express?'次日达':'标准件',956,196,35,'#0c4168','right')
  p.fillStyle='#b1c9da';p.fillRect(44,283,912,2);p.fillRect(44,488,912,2)
  text('云纹外套　/　云白',46,350,39)
  text('订单　'+o.ref,46,427,28,'#385672')
  text(sizes[o.sku]+'  ×  '+o.n,952,385,76,'#07192b','right')
  const box=o.carton==null?'手工发货':cartons[o.carton][0]+'　× '+boxCount(o,o.carton)
  text(box,46,552);text(o.serials?'逐件核签':'手工复核',956,552,30,'#0c4168','right')
  text('本机合成样本　/　无收件人资料　/　非承运商面单',46,615,21,'#46617c')
  const blob=await Studio.encodeTemp(c)
  if(!blob)throw Error('出库联生成失败')
  Studio.saveBlob(waybill(o)+'-模拟出库联.png',blob)
 }
 function open(api){
  const {focus:o,orders,stock}=api
  const rev=o?.log.length
  const picking=o?.state==='reserved',boxing=o?.state==='packed',shipped=o?.shipped
  const sku=o?.sku??1
  let bin=sku,box=o?.carton??(o?.n===1?0:o?.n<=4?1:2),express=o?.express||0
  const scans=api.pending||[]
  const keys=['货位锁定','逐件核签','装箱出库','运输回执']
  const at=!o?0:picking?1:boxing||!shipped?2:3
  popup(`<div class="exerciseDesk orderDesk parcelDesk">
   <div class="odHeading"><div><span>WMS　/　云白 · 模拟仓配</span><h2 tabindex="-1">${!o?'分码库存':picking?'扫码拣货':boxing?'装箱复核':shipped?'包裹轨迹':labels[o.state]}</h2></div>
    <div class="odTools">${orders.length?`<select aria-label="切换模拟订单" id="pkOrder">${orders.map(item=>opt(item.id,item.ref+'　'+labels[item.state],item===o)).join('')}</select>`:''}
    ${button('back','← 返回')}</div></div>
   <div class="pkPath">${keys.map((k,i)=>`<span class="${i===at?'current':i<at?'past':''}"><i>${i<at?'✓':pad(i+1)}</i>${k}</span>`).join('')}</div>
   <div class="pkBody"><section id="pkScene"></section>
   <div class="pkPanel">
    <div class="pkIdentity"><div class="portrait"></div><div><small>${o?o.ref:'YW–01　/　批次 01'}</small><b>云纹外套　·　云白${o?'　'+sizes[sku]+' × '+o.n:''}</b></div></div>
    <div id="pkTask"></div><p id="pkMsg" role="status"></p><div id="pkActions"></div></div></div>
   <div class="odFooter"><span>本机模拟　/　不调用设备或快递接口</span>
    ${o?button('detail','查看原单 ↗'):''}${boxing||shipped?button('sheet','装箱清单 ↓'):''}${shipped?button('label','出库联 PNG ↓'):''}
    ${orders.length?button('new','新建订单 ↗'):''}</div>
  </div>`)
  const root=content.querySelector('.parcelDesk'),get=k=>root.querySelector(k)
  const scene=get('#pkScene'),task=get('#pkTask'),actions=get('#pkActions')
  dialog.scrollTop=0;get('h2').focus({preventScroll:true})
  const msg=(v='',warn=false)=>{get('#pkMsg').textContent=v;get('#pkMsg').classList.toggle('warn',warn)}
  const send=(type,data={})=>{
   if(!root.isConnected||!o)return
   try{api.commit({type,id:o.id,rev,...data})}
   catch(err){msg(err.message,true)}
  }
  function shelves(){
   scene.innerHTML=`<div class="pkShelf">
    <div class="pkLegend"><span>华东仓　/　A 区</span><small>实存　·　可售</small></div>
    <div class="pkBins">${stock.map((r,i)=>`<button type="button" data-pk="bin:${i}" aria-pressed="${bin===i}">
     <small>A – ${pad(i+1)}</small><strong>${r.name}</strong>
     <span class="pkRack">${Array.from({length:9},(_,j)=>`<i style="--row:${j}" class="${j<Math.round(r.available*9/Math.max(1,r.on))?'filled':''}"></i>`).join('')}</span>
     <b>${r.blocked?'暂停出库':r.on+' / '+r.available}</b>
    </button>`).join('')}</div>
    <div class="pkLegend"><span>已锁库　${stock[bin].locked} 件</span>${button('bin-record','货位记录 ↗')}</div>
    </div>`
   if(picking){
    const items=Array.from({length:o.n},(_,i)=>i+1)
    scene.insertAdjacentHTML('beforeend',`<div class="pkLabels"><div class="pkLegend"><span>点选模拟货签　/　${sizes[bin]} 码</span><small>按本单生成</small></div>
     <div class="pkSerials">${items.map(k=>`<button type="button" data-pk="scan:${k}" aria-pressed="${bin===sku&&scans.includes(k)}">${sizes[bin]} – ${String(k).padStart(3,'0')}</button>`).join('')}</div></div>`)
   }
  }
  function refresh(){
   const n=scans.length,ready=n===o.n
   get('#pkTotal').textContent=n
   get('#pkBar').style.width=n*100/o.n+'%'
   get('[data-pk="undo"]').disabled=!n
   get('[data-pk="fill"]').disabled=ready
   get('[data-pk="pick"]').disabled=!ready||stock[sku].blocked||bin!==sku
   get('#pkInput').placeholder=unitTag(o,1,bin)
   get('#pkLast').textContent=n?'最近　'+unitTag(o,scans.at(-1)):'等待核签'
   get('.pkSerials').querySelectorAll('button').forEach((b,i)=>b.setAttribute('aria-pressed',bin===sku&&scans.includes(i+1)))
  }
  function scan(tag){
   const n=Number(tag.split('-').at(-1))
   if(bin!==sku)return msg('货位与订单尺码不符，请切换到 '+sizes[sku]+' 码。',true)
   if(!Number.isInteger(n)||n<1||n>o.n||tag!==unitTag(o,n))return msg('这张货签不属于本单，数量未变。',true)
   if(scans.includes(n))return msg('货签重复，本单不重复计件。',true)
   scans.push(n);refresh();msg(scans.length===o.n?'数量已齐，请复核订单后再装箱。':'已匹配　'+tag)
  }
  function showPick(){
   shelves()
   task.innerHTML=`<div class="pkCount"><b id="pkTotal"></b><span> / ${o.n}　件已核签</span></div>
    <div class="pkBar"><i id="pkBar"></i></div>
    <div class="pkLegend"><small id="pkLast"></small>${button('undo','撤销上一件')}</div>
    <form id="pkScan"><label for="pkInput">或输入本单货签</label><div><input id="pkInput" maxlength="32" autocomplete="off" spellcheck="false"><button type="submit" class="pkButton">核签</button></div></form>`
   get('#pkScan').onsubmit=ev=>{
    ev.preventDefault()
    const f=get('#pkInput')
    scan(f.value.trim().toUpperCase());f.value='';f.focus()
   }
   actions.innerHTML=button('fill','核齐余下货签')+button('pick','确认拣货 →',true)
   refresh()
   if(stock[sku].blocked)msg('本码盘点有差异，先在货位记录中完成复盘。',true)
  }

function packages(){
   const ids=o.serials||Array.from({length:o.n},(_,i)=>i+1),groups=packing(o,box,ids)
   scene.innerHTML=`<div class="pkLegend"><span>${cartons[box][0]}　/　${groups.length} 个包装</span><small>合并一票发运</small></div>
    <div class="pkBoxes">${groups.map((g,i)=>`<details><summary><div class="pkCube"><i></i><b>${pad(i+1)}</b></div>
    <div><small>${pad(i+1)} / ${pad(groups.length)}</small><strong>${sizes[o.sku]} 码　× ${g.length}</strong><div class="pkInside">${g.map(()=>'<i></i>').join('')}</div></div>
    <span>明细</span></summary><p>${o.serials?g.map(k=>unitTag(o,k)).join('　'):'本箱 '+g.length+' 件 · 手工复核'}</p></details>`).join('')}</div>`
   get('#pkCharge').textContent=money(o.freight+(express?800:0))
   get('#pkCheck').checked=false
   get('[data-pk="ship"]').disabled=true
  }
  function showBoxes(){
   task.innerHTML=`<label class="pkLine">包装方式<select id="pkBox">${cartons.map(([name,max],i)=>opt(i,name+'　≤ '+max+' 件',i===box)).join('')}</select></label>
    <label class="pkLine">配送方式<select id="pkExpress">${opt(0,'标准件',true)}${opt(1,'次日达',false)}</select></label>
    <div class="pkLegend"><span>整票运费</span><strong id="pkCharge"></strong></div>
    <label class="pkCheck"><input type="checkbox" id="pkCheck">实物、包装数与订单一致</label>`
   actions.innerHTML=button('detail','回原单')+button('ship','确认出库 →',true,false)
   if(stock[sku].blocked){
    actions.innerHTML=button('bin-record','去复盘库存 ↗')+button('ship','确认出库 →',true,false)
    msg('该尺码已暂停出库，请先复核差异。',true)
   }
   get('#pkBox').onchange=ev=>{box=+ev.target.value;packages()}
   get('#pkExpress').onchange=ev=>{express=+ev.target.value;packages()}
   get('#pkCheck').onchange=ev=>get('[data-pk="ship"]').disabled=!ev.target.checked||stock[sku].blocked
   packages()
  }
  function timeline(){
   const held=o.delayed,live=o.state==='moving',query=o.state==='intercept'
   const back=o.claim?.reason===4&&o.log.some(l=>l[1]==='已拦截退回')
   const now=live||query?(o.hop||0):4
   const route=[...stops,back?'拦截退回':'原件签收']
   const record=o.log.filter(l=>l[3]===2||l[1]==='确认签收'||l[1]==='已拦截退回')
   scene.innerHTML=`<div class="pkLegend"><span>${waybill(o)}</span><small>${o.express?'次日达':'标准件'}　/　${o.carton==null?'手工出库':boxCount(o,o.carton)+' 包'}</small></div>
    <div class="pkRoute ${held||query?'hold':''}">${route.map((n,i)=>`<div class="${i<now?'visited':i===now?'here':''}">
     <i>${i<now?'✓':pad(i+1)}</i><span>${n}</span>${i===now?`<small>${query?'拦截待查':held?'催派待查':live?'当前节点':'已完成'}</small>`:''}</div>`).join('')}</div>
    <small class="pkRouteHint">路径示意　/　以办理记录为准</small>`
   task.innerHTML=`<div class="pkLegend"><b>${query?'等待拦截回执':held?'包裹滞留':labels[o.state]}</b><small>${record.length} 条记录</small></div>
    <div class="pkEvents">${record.reverse().map(([team,name,detail])=>`<div><b>${name}</b><small>${detail}</small></div>`).join('')}</div>`
   if(query){
    msg('已提交拦截，查询后再处理包裹。')
    actions.innerHTML=button('detail','回原单查拦截 →',true)
   }else if(live){
    if(held){
     msg('CP-'+o.id+'-'+o.attempts+'　/　按原催派单查找包裹。',true)
     actions.innerHTML=button('locate','回查并恢复运输 →',true)
    }else actions.innerHTML=button('delay','模拟滞留并催派')+(now===3?button('sign','确认签收 →',true):button('transit','下一站 →',true))
   }else actions.innerHTML=button('detail',o.state==='delivered'?'去售后或核账 →':'查看订单 →',true)
  }
  function browse(){
   shelves()
   const r=stock[bin]
   task.innerHTML=`<div class="pkCount"><b>${r.available}</b><span>件　/　${sizes[bin]} 码可售</span></div>
    <p>${o?labels[o.state]+'。请回到原单处理或另建订单。':'点选货位，按本码可售量登记首笔订单。锁库后可逐件核签。'}</p>`
   actions.innerHTML=button('bin-record','出入库记录')+button('new',r.name+' 码建单 →',true,!r.blocked&&r.available>0)
  }
  if(picking)showPick()
  else if(boxing)showBoxes()
  else if(shipped)timeline()
  else browse()
  const order=get('#pkOrder')
  if(order)order.onchange=()=>api.select(+order.value)
  root.onclick=ev=>{
   const b=ev.target.closest('[data-pk]')
   if(!b||b.disabled||!root.isConnected)return
   const [k,arg]=b.dataset.pk.split(':')
   switch(k){
    case 'back':api.back();break
    case 'new':api.start(bin);break
    case 'detail':api.detail(o.id);break
    case 'bin-record':api.inspect(bin,scans);break
    case 'bin':
     bin=+arg
     if(picking){
      shelves();refresh()
      msg(bin!==sku?'订单需要 '+sizes[sku]+' 码，请核对货位。':'已定位本单货位。',bin!==sku)
     }else browse()
     get('[data-pk="bin:'+bin+'"]').focus({preventScroll:true})
     break
    case 'scan':scan(unitTag(o,+arg,bin));break
    case 'undo':scans.pop();refresh();msg('已撤销上一件。');break
    case 'fill':
     if(bin!==sku)return msg('货位与订单尺码不符。',true)
     for(let i=1;i<=o.n;i++)if(!scans.includes(i))scans.push(i)
     refresh();msg('已模拟逐件比对。确认后将保留本次拣货顺序。');break
    case 'pick':
     if(sku!==bin||scans.length!==o.n||stock[bin].blocked)return
     send('pick',{sku:bin,n:scans.length,serials:scans.slice()});break
    case 'ship':
     if(get('#pkCheck').checked)send('ship',{express,carton:box,count:boxCount(o,box),pieces:o.n})
     break
    case 'transit':case 'delay':case 'locate':case 'sign':send(k);break
    case 'sheet':sheet(o,shipped?o.carton:box,express);break
    case 'label':label(o).catch(()=>{if(root.isConnected)msg('无法导出出库联，请重试。',true)});break
   }
  }
 }
 return {open}
})()
