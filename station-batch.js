// Trace one approved QMS lot through the two independent WMS receipts.
// The numbers in the diagram always come from accepted records, never a timer.
const StationBatch=(()=>{
 const B=StationBook,{btn,e}=StationVisual
 const {ticket,flags,ended}=B
 const lotKeys=new Set(['17-03','17-04','03-02','03-03'])
 const labels=['待复检','已合格','扣位偏移','拆线痕迹']
 const serial=i=>'YW-Q'+String(i+1).padStart(3,'0')
 const sum=a=>a.reduce((v,n)=>v+n,0)
 const child=(s,d,id)=>d&&s.docs.find(o=>o.prev===d.n&&o.id===id)
 function find(s,w){
  if(!lotKeys.has(w.id))return
  let d=s.docs[(w.n||w.prev)-1]
  while(d&&lotKeys.has(d.id)){
   if(d.id==='17-03')return ended(d)?d:null
   d=s.docs[d.prev-1]
  }
 }
 function track(s,root){
  const {n,bad}=root.x,check=bad?child(s,root,'17-04'):null
  const rows=[[root,'首批放行',n-bad]]
  if(bad)rows.push([check,'返修复检',bad])
  const paths=rows.map(([source,name,total])=>{
   const approved=!!source&&ended(source)
   const arrival=approved?child(s,source,'03-02'):null
   const account=arrival&&ended(arrival)?child(s,arrival,'03-03'):null
   const received=arrival&&ended(arrival)?arrival.x.received:0
   const counted=account&&ended(account)?account.x.actual:0
   return {source,name,total,arrival,account,approved,received,counted}
  })
  return {n,paths,hold:check&&ended(check)?0:bad,received:sum(paths.map(v=>v.received)),counted:sum(paths.map(v=>v.counted))}
 }
 function summary(w){
  if(w.art.deliveries?.length)return '分次收货　'+w.art.deliveries.join(' + ')+' = '+sum(w.art.deliveries)+' 件'
  if(w.art.checks)return labels.map((label,i)=>label+' '+[...w.art.checks].filter(n=>+n===i).length).join('　')
  return ''
 }
 function toolbar(s,w){
  if(!lotKeys.has(w.id))return ''
  const receipt=w.id==='03-02',check=w.id==='17-04'
  const root=w.n&&ended(s.docs[w.n-1])?null:find(s,w)
  if(!receipt&&!check&&!root)return ''
  return `<div class="wbTools">
   ${receipt?btn('receive-lot','分次签收台 ↗'):check?btn('inspect-lot','逐件复检 ↗'):''}
   ${root?btn('track-lot','批次追溯　/　'+ticket(root.n)+' ↗'):''}
   ${summary(w)?'<small>'+e(summary(w))+'</small>':''}</div>`
 }
 function chart(s,root,api){
  const {paths,n,hold,received,counted}=track(s,root)
  const node=(d,prev,id,name,qty)=>{
   const key=d?'doc:'+d.n:prev&&ended(prev)?'lot-go:'+prev.n+':'+id:null
   const text=d?ticket(d.n)+' · '+flags[d.status]:key?'接手办理 ↗':'等待前序'
   return btn(key||'none',`<b>${name}　${qty} 件</b><small>${text}</small>`,false,d&&ended(d)?'class="finished"':key?'class="available"':'disabled')
  }
  const form=api.open('批次追溯　/　'+ticket(root.n),`<div class="wsCaption">YW–01　/　整批 ${n} 件　·　按归档回执统计</div>
   <div class="wbStats">${[['隔离',hold],['已放行',n-hold],['已入库',received],['已核账',counted]].map(([k,v])=>`<div><small>${k}</small><b>${v}</b></div>`).join('')}</div>
   <div class="wbRows">${paths.map(({source,total,arrival,account,name},i)=>`<div>
    ${node(source,i?root:null,'17-04',name,total)}
    ${node(arrival,source,'03-02','签收',total)}
    ${node(account,arrival,'03-03','核账',total)}
    </div>`).join('')}</div>
   <p>${counted===n?'整批已核账。各放行单按回执分别计入。':'待入库 '+(n-hold-received)+' 件，另有 '+(received-counted)+' 件已入库待核账。先处理亮色节点。'}</p>
   <div class="wsConfirm">${btn('trace:'+root.n,'回放质检 ↗')+btn('dismiss','返回')}</div>`,'wide')
  form.querySelectorAll('[data-ws^="lot-go:"]').forEach(button=>button.onclick=event=>{
   event.stopPropagation()
   const [,prev,id]=button.dataset.ws.split(':')
   form.close();api.go(+prev,id)
  })
 }
 function receive(w,api){
  const ro=api.read,{expect,received}=w.x
  const packs=[...(w.art.deliveries||(received?[received]:[]))]
  const sub=api.open('分次签收台',`<div class="wsCaption">YW–01　/　${['S','M','L','XL','整批'][w.x.sku]}　·　合成验收单</div>
   <div class="wbIntake"></div>
   ${ro?'':`<label class="wsLong">本次合格签收（件）<input type="number" min="1" step="1" max="99999" inputmode="numeric" data-wb-count></label>
    <div class="wvPager">${btn('wb-add','记一笔 +')+btn('wb-rest','收齐尾数')+btn('wb-undo','撤上笔')}</div>`}
   <div class="wbPackages"></div><p class="wbError" role="alert"></p>
   <div class="wsConfirm">${btn('dismiss','返回') }${ro?'':btn('wb-apply','带回签收记录 →',false,'class="wsMain"')}</div>`)
  const q=k=>sub.querySelector(k),count=q('[data-wb-count]')
  const button=k=>q('[data-ws="wb-'+k+'"]')
  function render(){
   const total=sum(packs),rest=expect-total
   q('.wbIntake').innerHTML=`<div class="wvFlex"><b>${total} / ${expect} 件</b><small>待收 ${Math.max(0,rest)} 件</small></div>
    <div>${packs.map(n=>`<i style="width:${n*100/expect}%"></i>`).join('')}</div>`
   q('.wbPackages').innerHTML=packs.map((n,i)=>`<div><small>收货批次　${String(i+1).padStart(2,'0')}</small><b>${n} 件</b></div>`).join('')||'<small>尚未签收</small>'
   q('.wbError').textContent=rest<0?'已超过预约量，撤回后重录。':''
   if(!ro){
    count.value=rest>0?Math.min(60,rest):''
    button('undo').disabled=!packs.length
    button('add').disabled=button('rest').disabled=rest<=0||packs.length>=999
    button('apply').disabled=rest<0
   }
  }
  sub.onclick=ev=>{
   const k=ev.target.closest('[data-ws]')?.dataset.ws
   if(ro||!k?.startsWith('wb-'))return
   ev.stopPropagation()
   if(k==='wb-apply'){sub.close();api.save({received:sum(packs)},{deliveries:packs});return}
   if(k==='wb-undo')packs.pop()
   else{
    const rest=expect-sum(packs),n=k==='wb-rest'?rest:count.valueAsNumber
    if(!B.int(n,1,rest)){
     q('.wbError').textContent='请输入 1 至 '+rest+' 的整数。'
     count.select();return
    }
    packs.push(n)
   }
   render()
  }
  if(count)count.onkeydown=ev=>{if(ev.key==='Enter'){ev.preventDefault();button('add').click()}}
  render()
 }
 function inspect(w,api){
  const ro=api.read,{n,bad}=w.x
  const marks=[...(w.art.checks||(!ro?'0'.repeat(n):'2'.repeat(Math.min(n,bad))+'1'.repeat(Math.max(0,n-bad))))]
  let j=0
  const sub=api.open('逐件复检　/　YW–01',`<div class="wsCaption">${n} 件　·　${w.art.checks?'已存明细':ro?'汇总单未登记逐件明细':'按合成件号核对外观与扣位'}</div>
   <div class="wbParts"><div class="wbCloseup"></div><div>
    <div class="wvFlex"><b class="wbSerial"></b><small class="wbStatus"></small></div>
    <div class="wbMarks"></div>
    <div class="wvPager">${btn('wb-minus','上一件')+btn('wb-plus','下一件')}</div></div></div>
    <div class="wbReadings"></div>
    <p class="wbTally"></p><div class="wsConfirm">${btn('dismiss','返回')}${ro?'':btn('wb-apply','写回复检明细 →',false,'class="wsMain"')}</div>`,'wide')
  const q=k=>sub.querySelector(k)
  if(ro&&!w.art.checks){
   q('.wbParts').remove()
   q('.wbTally').textContent='本版仅记录汇总数，送检 '+n+' 件，未通过 '+bad+' 件。'
   return
  }
  const button=k=>q('[data-ws="wb-'+k+'"]')
  function render(){
   const counts=labels.map((_,k)=>marks.filter(v=>+v===k).length)
   q('.wbSerial').textContent=serial(j)
   q('.wbStatus').textContent=labels[+marks[j]]
   q('.wbCloseup').innerHTML=`<span class="wsPic wsPic${marks[j]==='3'?2:1}"></span><small>封样对照　/　V3</small>`
   q('.wbMarks').innerHTML=labels.slice(1).map((l,i)=>btn('wb-mark:'+(i+1),l,+marks[j]===i+1,ro?'disabled':'')).join('')
   const list=q('.wbReadings')
   list.innerHTML=marks.map((v,i)=>btn('wb-item:'+i,serial(i)+'　'+labels[+v],j===i,'class="wbCode'+v+'"')).join('')
   const cur=list.children[j]
   if(cur.offsetTop<list.scrollTop||cur.offsetTop+cur.offsetHeight>list.scrollTop+list.clientHeight)list.scrollTop=cur.offsetTop
   button('minus').disabled=!j
   button('plus').disabled=j>=n-1
   q('.wbTally').textContent='合格 '+counts[1]+' 件　/　仍需隔离 '+(counts[2]+counts[3])+' 件　/　待复检 '+counts[0]+' 件'
   if(!ro)button('apply').disabled=!!counts[0]
  }
  sub.onclick=ev=>{
   const k=ev.target.closest('[data-ws]')?.dataset.ws
   if(!k?.startsWith('wb-'))return
   ev.stopPropagation()
   const [key,v]=k.split(':')
   if(!ro&&key==='wb-mark'){marks[j]=v;j=Math.min(n-1,j+1)}
   else if(key==='wb-item')j=+v
   else if(key==='wb-minus')j--
   else if(key==='wb-plus')j++
   else if(!ro&&key==='wb-apply'){
    sub.close();api.save({bad:marks.filter(v=>v!=='1').length},{checks:marks.join('')});return
   }
   render()
  }
  render()
 }
 return {find,summary,track,chart,inspect,receive,toolbar}
})()
