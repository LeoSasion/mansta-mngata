// The live previews use the very same input snapshot as the review and receipt.
const StationVisual=(()=>{
 const e=Studio.safe,B=StationBook,R=B.R
 const pad=n=>String(n).padStart(2,'0')
 const btn=(a,label,selected=false,attrs='')=>`<button type="button" data-ws="${a}" ${selected?'aria-pressed="true"':''} ${attrs}>${label}</button>`
 const lenses=['盘扣','刺绣','领型']
 const pic=(n=0)=>`<span class="wsPic wsPic${n}" aria-hidden="true"></span>`
 const kinds={shop:'商品橱窗',trend:'业务分析',money:'账款核对',poster:'视觉校样',calendar:'排期日历',live:'直播导播',stock:'库存计划',weather:'气温模拟',pattern:'版型复核',quality:'质量追溯',editor:'内容校对',crm:'触达预演',ticket:'工单回复',shipping:'订单跟踪',supply:'物料核对',factory:'产线负荷',team:'协作交接',rule:'依据核查'}
 const canCopy=t=>['editor','ticket','crm'].includes(t.kind)||t.id==='01-03'
 const option=(t,x,k)=>t.fields.find(f=>f.id===k)?.options?.[x[k]]
 const emptyCopy=(r,a)=>a.copy.trim()||r.note
 function render(t,x,r,a,read,ui){
  const inner=({shop:shop,poster,trend:chart,money:chart,weather:chart,stock:inventory,supply:inventory,factory,pattern:sample,quality:sample,crm,editor:shop,ticket,live,calendar,shipping,team:rules,rule:rules})[t.kind](t,x,r,a,read,ui)
  return `<div class="wsVisual wv-${t.kind} ${r.issue?'wsCaution':''}">${inner}</div>`
 }
 function shop(t,x,r,a,read,ui){
  const hero=ui.shot||0,price=x.price==null?'':R.money(x.price-(x.cut||0)-(x.extra||0))
  return `<div class="wvShop">
   <div class="wvProduct"><div class="wvSlide">${pic(hero)}<em>${e(option(t,x,'channel')||'云白　/　V3')}</em></div>
   <div class="wvPager">${['正面',...lenses].map((l,i)=>btn('shot:'+i,l,i===hero)).join('')}</div></div>
   <div class="wvMerch"><small>YW–01　 /　${e(option(t,x,'slot')||t.dept)}</small><b>${e(t.kind==='editor'?r.title:'云纹外套')}</b>
   ${price?`<strong>${price}</strong>`:''}
   ${t.id==='01-02'?`<div class="wvCoupon"><span>标价　${R.money(x.price)}</span><span>券与优惠　−${R.money(x.cut+x.extra)}</span></div>`:''}
   ${t.id==='01-01'?`<strong>${x.n} <small> / ${x.available} 件</small></strong><div class="wvBar"><i style="width:${Math.min(100,x.n*100/x.available)}%"></i></div>`:''}
   <p>${e(emptyCopy(r,a))}</p>
   ${canCopy(t)?btn('copy','复制草稿 ↗'):''}</div></div>`
 }
 function poster(t,x,r,a,read){
  return `<div class="wvPoster"><div class="wvCanvas"><canvas aria-label="云纹外套输出校样" width="810" height="1080" data-poster ${read?'':'data-move'}></canvas></div>
   <div class="wvPager">${btn('zoomview','大图查看 ↗')}${!read?btn('caption',a.visible?'隐藏题字':'添加题字',a.visible):''}
   ${x.look!=null?btn('variants','批量校样',false,r.issue?'disabled':''):''}
   ${btn('png','导出 PNG ↓',false,r.issue?'disabled':'')}</div></div>`
 }
 // The room and the silhouette are flattened once. Repositioning the title
 // reuses that bitmap. Use the same design coordinates at every preview
 // density. Export and the enlarged proof default to the full 1080 px.
 const cache=document.createElement('canvas')
 let cacheKey=''
 function release(){
  cacheKey=''
  if(cache.width)cache.width=cache.height=0
 }
 function paint(c,t,x,a,width=1080){
  const stage=document.getElementById('asset-stage')
  if(mediaState!=='ready'||(t.id==='07-04'&&!stage?.naturalWidth))return false
  const ratio=x.ratio??1,scene=x.scene??0,look=x.look??0
  const w=1080,h=Math.round(w/aspect(ratio)),scale=width/w,height=Math.round(h*scale)
  const key=[width,t.id,ratio,look,scene,a.zoom,a.shift,x.actual,x.ref,x.wb].join('/')
  if(key!==cacheKey){
   if(cache.width!==width)cache.width=width
   if(cache.height!==height)cache.height=height
   const ctx=cache.getContext('2d')
   ctx.setTransform(scale,0,0,scale,0,0)
   ctx.imageSmoothingQuality='high'
   if(['07-04','07-06'].includes(t.id)){
    const still=t.id==='07-04'
    const src=still?stage:demoImages.sheet
    let [cx,cy,bw,bh]=still?[.51,.46,1,1]:[[.25,.25,.49,.49],[.75,.25,.49,.49],[.27,.795,.23,.22]][look]
    const z=a.zoom/100*(still?[1,1.07,1.16][look]:1)
    const sh=Math.min(bh*src.naturalHeight,bw*src.naturalWidth*h/w)/z,sw=sh*w/h
    const minX=still?0:(look===1?.502:0)*src.naturalWidth
    const right=still?src.naturalWidth:(look===1?1:.498)*src.naturalWidth
    const left=Math.min(right-sw,Math.max(minX,src.naturalWidth*cx-sw/2-(a.shift-50)*sw/180))
    const sy=Math.max(0,Math.min(src.naturalHeight-sh,cy*src.naturalHeight-sh/2))
    ctx.drawImage(src,left,sy,sw,sh,0,0,w,h)
    if(scene){ctx.fillStyle=scene===1?'#ffb46529':'#6ba6e42e';ctx.fillRect(0,0,w,h)}
   }else{
    const baseHeight=width===w?outputHeight:height
    const base=height===baseHeight?cache:document.createElement('canvas')
    draw(base,{look,scene,ratio,shift:a.shift,zoom:a.zoom},false,true,Math.max(1,w/h),baseHeight)
    ctx.setTransform(scale,0,0,scale,0,0)
    if(base!==cache){
     ctx.drawImage(base,0,0,w,h)
     base.width=base.height=0
    }
    if(t.id==='05-03'){
     const diff=x.actual-x.ref
     ctx.save();ctx.globalAlpha=Math.min(.4,Math.abs(diff)/6500)
     ctx.fillStyle=diff>0?'#ffab51':'#6baeff';ctx.fillRect(w/2,0,w/2,h);ctx.restore()
     ctx.fillStyle='#fff9';ctx.fillRect(w/2,0,1.5,h)
     ctx.fillStyle='#081523be';ctx.fillRect(0,h-88,w,88)
     ctx.fillStyle='#fff';ctx.font='36px sans-serif';ctx.fillText('原片  '+x.ref+'K',30,h-30);ctx.fillText('校样  '+x.actual+'K',w/2+30,h-30)
    }
   }
   cacheKey=key
  }
  if(c.width!==width||c.height!==height){c.width=width;c.height=height}
  const ctx=c.getContext('2d')
  ctx.resetTransform()
  ctx.drawImage(cache,0,0)
  ctx.scale(scale,scale)
  if(t.id==='05-06'&&x.badge!==2){
   ctx.fillStyle='#eaff00';ctx.fillRect(0,48,182,95)
   ctx.fillStyle='#091222';ctx.font='bold 45px sans-serif';ctx.fillText(x.badge?'限时':'新品',42,112)
  }
  if(a.visible&&a.caption.trim()){
   ctx.save()
   const y=Math.min(h-42,Math.max(104,h*a.y/100)),space=a.caption.trim().length
   const font=Math.min(106,900/Math.max(1,space)),tx=Math.max(24,Math.min(w*a.x/100,w-space*font-40,w-302))
   const bg=ctx.createLinearGradient(0,Math.max(0,y-215),0,y+185)
   const color=['#ffffff','#f1ff00','#092035'][a.theme]
   const rgb=a.theme===2?'246,246,237':'2,11,23'
   for(const [stop,alpha] of [[0,0],[.42,.62],[.68,.58],[1,0]])bg.addColorStop(stop,'rgba('+rgb+','+alpha+')')
   ctx.fillStyle=bg;ctx.fillRect(0,y-215,w,400);ctx.fillStyle=color
   ctx.font='bold '+font+'px "Microsoft YaHei", sans-serif';ctx.fillText(a.caption.trim(),tx,y,w-40-tx)
   ctx.font='bold 25px Arial';ctx.fillText('M N G A T A     /     Y W – 0 1',tx,y+40)
   ctx.restore()
  }
  return true
 }
 function sample(t,x,r,a,read,ui){
  const n=ui.lens??(t.id==='15-04'?1:('neck'in x&&t.id!=='17-01'?2:0))
  const pins=[[54,35],[61,65],[52,21]]
  return `<div class="wvSample">
   <div class="wvDress">${pins.map(([u,v],j)=>btn('lens:'+j,`<span>${lenses[j]}</span>`,n===j,`style="--left:${j===1?u+(x.shift||0)/9:u}%;--top:${v}%"`)).join('')}</div>
   <div class="wvLens">${pic(n+1)}<strong>${lenses[n]}</strong>
   <p>${['封样　/　三副同色扣','封样　/　下摆云纹','封样　/　领高 50 mm'][n]}</p>
   <div class="wvRuler"></div>
   <b>${e((r.stats.find(([k])=>k.includes(['扣','偏移','领'][n]))||r.stats[0]).join('　'))}</b></div></div>`
 }
 const labels={
  '01-04':'售价 扣费后 扣推广后','01-05':'推广比例 上限','01-07':'上周贡献 本周贡献','01-08':'曝光 点击 成交',
  '03-01':'原始 重复 有效','03-02':'预约 已验收','03-03':'实点 账面 待收','03-05':'计划 取整后','03-06':'售价 扣费后 扣推广后','03-07':'现货 需求','03-09':'来源 调出 剩余',
  '04-01':'台账 报数','04-03':'第1周 第2周 第3周 第4周','04-04':'全部 去重后','04-06':'投入 成交','04-07':'通勤 休闲 礼服','05-08':'基准 上期 本期',
  '09-03':'实付 可退 申请','11-02':'总交付 按时交付','11-03':'可排 占用','11-04':'基准价 本次价','11-05':'需求 合格实收','12-01':'实收 扣退后 贡献','12-02':'余额 充值后 目标','12-03':'可提 申请 结余','12-05':'应结 到账','12-06':'成交 净成交 佣金','12-07':'应核 账单',
  '13-04':'甲本 乙本','14-01':'净收入 贡献','14-11':'占用MB 可用MB','16-01':'计划 齐套','16-04':'缺口 外协','16-05':'已报 本次 派工','18-01':'预算 已用 余量',
  '18-02':'S M L XL','18-03':'目标 贡献','18-04':'售价 扣费后 扣推广后','18-10':'改进前 改进后 样本'
 }
 function series(t,x,r){
  if(t.id==='13-08')return {seq:[x.good,Math.max(0,x.n-x.good)],names:['通过','未通过']}
  if(t.id==='14-03')return {seq:[x.gross,x.cost,x.gross-x.cost],names:['成交','成本','贡献']}
  const nums=t.fields.filter(f=>!f.options&&!f.text)
  const seq=Array.isArray(r.graph)?r.graph:nums.map(f=>x[f.id])
  const names=labels[t.id]?.split(' ')
  return {seq,names:names?.length===seq.length?names:seq.map((_,i)=>t.kind==='weather'||t.id==='03-04'?'D'+(i+(t.id==='03-04'?0:1)):nums[i]?.label.split(/[（·]/)[0].trim()||'指标 '+(i+1))}
 }
 function chart(t,x,r,a,read,ui){
  const {seq,names}=series(t,x,r)
  if(seq.length<2)return rules(t,x,r,a,read,ui)
  const line=t.kind==='weather'||['04-03','03-04'].includes(t.id)
  const h=232,low=Math.min(0,...seq),high=Math.max(1,...seq),selected=Math.min(ui.point??seq.length-1,seq.length-1)
  const y=v=>h-(v-low)/(high-low)*178-24,px=i=>26+(i+(line?0:.5))*508/(seq.length-(line?1:0))
  const d=seq.map((v,i)=>(i?'L':'M')+px(i)+' '+y(v)).join(' ')
  const path=line?`<path d="${d} V${y(0)} H${px(0)} Z" fill="url(#wvFade)"/><path d="${d}" class="wvStroke" pathLength="1"/>`:''
  const idx=seq.map((v,i)=>`<g class="${selected===i?'wvHot':''}">
    ${line?`<circle cx="${px(i)}" cy="${y(v)}" r="${i===selected?6:3.6}"/>`:
     `<rect class="wvFill" x="${px(i)-100/seq.length}" y="${Math.min(y(v),y(0))}" width="${200/seq.length}" height="${Math.max(1.4,Math.abs(y(0)-y(v)))}" rx="2" style="--origin:${y(0)}px"></rect>`}
    ${seq.length<=5||i===selected?`<text x="${px(i)}" y="${y(v)+(v<0?16:-13)}" text-anchor="middle">${v}</text>`:''}</g>`).join('')
  return `<div class="wvChart">
   <div class="wvFlex"><small>${e(t.id==='01-05'?'佣金比例　/　%':t.kind==='money'?'核对金额　/　CNY':t.kind==='weather'?'气温　/　15 日':'来源　/　'+t.system)}</small>
   <b>${e(names[selected])}　${e(seq[selected])}${t.kind==='weather'?'℃':''}</b></div>
   <div class="wvPlot"><svg viewBox="0 0 560 232" aria-hidden="true">
   <defs><linearGradient id="wvFade" x2="0" y2="1"><stop stop-color="#d6ff4a" stop-opacity=".36"/><stop offset="1" stop-color="#d6ff4a" stop-opacity="0"/></linearGradient></defs>
   ${[30,74,118,162,208].map(v=>`<path d="M10 ${v}H550" stroke="#8ac1dd38" stroke-dasharray="3 6"/>`).join('')}<path d="M10 ${y(0)}H550" stroke="#89b0ca7a"/>
   ${path}${idx}</svg>
   <div class="wvAxis" style="--offset:${line?-100/(seq.length-1)/2:0}%">${seq.map((v,i)=>btn('point:'+i,seq.length>9?String(i+1):e(names[i]),i===selected,`title="${e(names[i])} · ${v}" aria-label="${e(names[i])}　${v}"`)).join('')}</div></div>
   </div>`
 }

function inventory(t,x,r,a,read,ui){
  if(t.id==='03-04')return chart(t,x,r,a,read,ui)
  if(['11-01','11-06'].includes(t.id))return rules(t,x,r,a,read,ui)
  const {seq,names}=series(t,x,r),max=Math.max(...seq,1),idx=Math.min(ui.point||0,seq.length-1)
  return `<div class="wvBins">
    <div class="wvFlex"><small>${e(t.system)}　/　${t.kind==='stock'?'云白 · 款色码':'采购与验收'}</small><b>${e(names[idx])}　${seq[idx]}</b></div>
    ${seq.map((v,i)=>btn('point:'+i,`<span>${e(names[i])}</span><i class="wvCells" style="--v:${Math.max(0,v)*100/max}%"></i><b>${v}</b>`,idx===i)).join('')}
    <div class="wvScale"><span>0</span><span>${Math.round(max/2)}</span><span>${max}</span></div>
    </div>`
 }
 function factory(t,x,r,a,read,ui){
  if(!('due'in x))return inventory(t,x,r,a,read,ui)
  const n=x.due,idx=Math.min(ui.point??0,n-1)
  const blocks=r.graph.map((v,i)=>{
   const rush=Math.min(v,Math.max(0,x.rush-i*x.cap))
   return {i,v,rush,base:v-rush}
  })
  const sel=blocks[idx]
  return `<div class="wvFactory"><div class="wvFlex"><small>缝制一线　/　日产 ${x.cap}</small><b>D${idx+1}　${sel.v} 件</b></div>
    <div class="wvGantt">${blocks.map(({i,v,rush,base})=>btn('point:'+i,`<span>${v||'–'}</span><div><i style="height:${base*100/x.cap}%"></i><i style="height:${rush*100/x.cap}%"></i></div>D${i+1}`,i===idx)).join('')}</div>
    <div class="wvLegend"><span>首单　${sel.base}</span><span>插单　${sel.rush}</span><span>可排　${x.cap-sel.v}</span></div></div>`
 }
 function calendar(t,x,r,a,read,ui){
  const opts=t.fields.filter(f=>['day','second','start','arrive','end','due'].includes(f.id))
  if(!opts.length){
   const k=Math.min(100,100*x.wait/x.limit)
   return `<div class="wvClock"><div class="wvRing" style="--progress:${k}%"><b>${x.wait} h</b></div><span>审批时限　${x.limit} h</span><strong>${e(r.title)}</strong></div>`
  }
  const key=opts.find(f=>f.id===ui.dateField)||opts[0]
  const high=Math.max(...opts.map(f=>f.max))
  return `<div class="wvCal"><div class="wvPager">${opts.map(f=>btn('date:'+f.id,e(f.label.replace('（0 待定）',''))+' '+(x[f.id]||'—'),key===f)).join('')}</div>
   <div class="wvDays">${Array.from({length:high},(_,i)=>btn('set:'+key.id+':'+(i+1),pad(i+1),x[key.id]===i+1,
    (read||i+1>key.max?'disabled ':'')+(opts.some(q=>q!==key&&x[q.id]===i+1)?'class="wvAlt"':'')+' aria-label="D'+(i+1)+'"')).join('')}</div>
   <small>${read?'相对日期　/　D1 为本期首日':'选中日期字段后，点击日历改期'}</small></div>`
 }
 function shipping(t,x,r,a,read,ui){
  const path=t.id==='10-08'?['申请','寄回','运输','到仓','验货']:['审单','待拣','出库','在途','签收']
  const stage=t.id==='10-05'&&x.proof?3:t.id==='10-01'&&x.proof?3:r.graph?.stage||0
  const point=ui.point??stage
  const notes=t.id==='10-08'?['关联退件与订单行','核对运单','核对承运记录','签收入隔离区','核对颜色、尺码与附件']:['核对地址与可售','查询仓库接单时间','查找扫描凭证','按原运单跟进','核实签收凭证']
  return `<div class="wvShip"><div class="wvFlex"><small>YW–01　/　${e(r.stats[0].join(' '))}</small><b>${e(path[stage])}</b></div>
   <div class="wvRoute"><div style="--travel:${stage*25}%"></div>
   ${path.map((p,i)=>btn('point:'+i,`<i>${stage>i?'✓':pad(i+1)}</i><b>${p}</b>`,i===point,i<=stage?'class="passed"':'')).join('')}</div>
   <p>${e(notes[point])}　·　${point===stage?'当前环节':'查看节点'}</p></div>`
 }
 function rules(t,x,r,a,read,ui){
  const labels=t.fields.map(f=>[f.label,R.display(f,x[f.id])])
  const k=ui.point??0
  return `<div class="wvRules"><div class="wvFlex"><small>YW–01　/　${t.id}</small><b>${r.issue?'等待处理':'依据齐备'}</b></div>
   <div class="wvProofs">${labels.map(([l,v],i)=>btn('focus:'+t.fields[i].id+':'+i,`<i>${pad(i+1)}</i><span>${e(l)}</span><b>${e(v)}</b>`,i===k)).join('')}</div>
   <p>${e(t.check)}</p></div>`
 }
 const questions={
  '09-01':'还没发，能给订单加一个检查备注吗？','09-02':'外套好看，就是袖口有点紧。','09-04':'袖口穿着不舒服，该怎么办？',
  '09-06':'这件能用洗衣机清洗吗？','09-07':'我平时穿 S 码，袖口怎么选？','09-08':'怎么洗？可以退吗？',
  '09-09':'袖口比我平时穿的窄一些。','09-10':'上次的申请处理好了吗？','09-11':'How should I wash it?',
  '09-12':'下单时能选分期吗？','09-13':'通勤想搭一件薄针织，怎么穿合适？','09-14':'可以代别人申请退换吗？',
  '09-15':'我退的是云白 S 码，单子匹配上了吗？','09-16':'这笔退款到底到哪一步了？','14-14':'这款可以淋雨吗？小雨会不会渗水？'
 }
 function ticket(t,x,r,a,read){
  return `<div class="wvTalk">
   <div class="wvFlex"><small>云纹外套　/　模拟会话</small><b>${e(option(t,x,'urgency'))}</b></div>
   <div class="wvMsg"><i>问</i><p>${e(a.inquiry?.text||questions[t.id])}</p></div>
   <div class="wvMsg team"><p>${e(a.chat?.manual?'需要由人工继续核实，顾客尚未收到回复。':a.copy.trim()||StationSupport.preview(t.id,x,a))}</p><i>${a.copy?'拟':'答'}</i></div>
   <div class="wvFlex"><small>${r.issue?'未发送　/　待核实':'未发送　/　拟答'}</small>
    <div class="wvPager">${(a.chat?.manual?'':btn('copy','复制拟答'))+btn('support',a.chat||read?'服务记录 ↗':'客服演练 ↗')}</div></div></div>`
 }
 function crm(t,x,r,a,read){
  return `<div class="wvCRM">
   <div class="wvFlex"><small>模拟名单　/　分组核对</small><b>${r.issue?0:[1,2,4].filter(v=>v&a.group).length} 组可用</b></div>
   <div class="wvGroups">${['试穿预约','上新订阅','签收跟进','已退订','频次超限'].map((l,i)=>btn('group:'+i,l,i<3&&!!(a.group&(1<<i)),(i>2||read)?'disabled':'')).join('')}</div>
   <div class="wvMsg team"><p>${e(emptyCopy(r,a))}</p>${pic(1)}</div>
   <div class="wvFlex"><small>${x.slot!=null?'候选时间　'+option(t,x,'slot'):'授权范围内演练'}　·　不发送</small>${btn('copy','复制草稿 ↗')}</div></div>`
 }
 function live(t,x,r,a,read,ui){
  const seq=['立领贴合颈部，先看领口。','三副盘扣，和衣身同色。','下摆云纹在侧光下更清晰。']
  const stopped=r.issue||x.control||ui.livePaused
  const i=ui.liveFrame??(x.scene!=null?[1,0,2][x.scene]:0)
  const short=t.id==='02-07'||t.id==='07-07'
  return `<div class="wvLive">
   <div class="wvFeed">${pic([3,1,2][i])}<span>${x.control?'真人值守':r.issue?'待审核':'试播　0'+(i+1)}</span></div>
   <div class="wvCue"><small>导播预演　 /　${short?'片段':'镜头'} 0${i+1}</small>
    <b>${e(x.control?'已切断自动讲解':r.issue?'暂停自动讲解':seq[i])}</b>
    <div class="wvPager">${['衣领','盘扣','云纹'].map((n,k)=>btn('frame:'+k,n,k===i)).join('')}</div>
    ${short?`<div class="wvClip" aria-label="60 秒时间线"><i style="left:${x.start*100/60}%;right:${Math.max(0,60-(x.end??x.start+5))*100/60}%"></i>
     ${x.cue!=null?`<i style="left:${x.cue*100/60}%;width:${x.duration*100/60}%"></i>`:''}</div>`:''}
    <div class="wvPager">${!x.control&&!r.issue?btn('live',stopped?'继续预演 ▷':'暂停预演 Ⅱ'):''}
    ${!read&&x.control!=null?btn('set:control:'+(1-x.control),x.control?'恢复脚本':'真人接管'):''}
    ${!read&&t.id==='02-05'?btn('set:q:'+((x.q+1)%3),'切换提问'):''}
    ${(short||t.id==='07-01')?btn('movie','静音样片 ↗',false,r.issue&&!r.issue.includes('字幕中')?'disabled':''):''}</div>
   </div></div>`
 }
 return {e,btn,pic,kinds,render,paint,release,canCopy,emptyCopy,questions}
})()
