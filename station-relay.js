// Fabricated connectors for the visual prototype. Each adapter has a local
// request shape, an editable browser-only form, and a read-back comparison.
// This module contains no network or browser-control calls.
const StationRelay=(()=>{
 const R=StationRules,B=StationBook,{e,btn}=StationVisual
 const descriptions={
  '01-01':['活动中心','报名单','校验可售范围，转活动负责人'],
  '01-02':['促销中心','优惠规则','按审批底价检查最终折让'],
  '01-05':['渠道联盟','佣金提案','按佣金上限复核推广预算'],
  '01-09':['素材中心','授权清单','登记图版与授权渠道'],
  '01-10':['活动中心','活动排期','校验到仓、验收和开售顺序'],
  '02-03':['直播间','接管工单','核对肖像范围，保留真人接管'],
  '02-04':['直播间','商品链接','先撤旧券，再匹配库存'],
  '02-06':['直播间','卖点变更','只更改同款的已核实特征'],
  '03-08':['天气样本','分区趋势','核对预报区域和有效期'],
  '05-05':['店铺商品','上下架核查','对照库存和下架排期'],
  '07-01':['内容中心','发布计划','逐镜核实授权与时段'],
  '08-01':['会员运营','群组清单','核查人数和授权范围'],
  '08-02':['会员运营','邀请草稿','确认同意、时间与频率'],
  '08-04':['会员运营','内容日历','核对排期与重复内容'],
  '08-06':['会员运营','关怀任务','检查退订和触达次数'],
  '09-05':['客服中心','优惠通知','核对活动范围和退订状态'],
  '09-16':['售后中心','退款通知','先有实退凭证，再生成通知'],
  '10-03':['订单售后','物流拦截','沿原单查询，不重复发起'],
  '10-05':['仓库作业','停拣登记','已离仓则改走在途拦截'],
  '10-06':['物流跟踪','催派回执','对照运单、服务时限和结果'],
  '11-05':['采购入库','面料到货','按合格实收核对采购单'],
  '11-06':['款式资料','物料版本','对照封样和物料单耗'],
  '12-02':['投放账本','预算申请','只拟单，不充值'],
  '12-03':['店铺结算','提现申请','只做金额与主体复核'],
  '12-04':['账单中心','账期核查','核对账期完整性'],
  '13-02':['招聘日历','邀约草稿','核对候选时段，保留人工确认'],
  '14-15':['连接记录','终态核验','接收确认与执行成功分开核对']
 }
 const ids=Array.from(R.external)
 const label=id=>descriptions[id]||[B.all.get(id).system,'内部交接',B.all.get(id).check]
 const keyOf=(id,f)=>id.replace('-','_')+'.'+f.id
 const status={done:'已确认',unknown:'待回查',failed:'明确失败'}
 const pretty=(f,x)=>x==null?'缺少字段':R.display(f,x)
 const wire=(t,x,ref)=>({simulation:true,system:t.system,style:'YW-01',task:t.id,reference:ref,
  fields:Object.fromEntries(t.fields.map(f=>[keyOf(t.id,f),x[f.id]]))})
 const record=(id,b)=>({id,b,n:0,x:R.preset(id,b),art:B.art(id)})
 function fromBody(t,template,body){
  B.check(B.keys(body,'simulation system style task reference fields')&&body.simulation===true&&body.system===template.system&&body.style===template.style&&body.task===template.task&&body.reference===template.reference,'只核对当前 YW-01 的模拟单号与系统。')
  B.check(B.keys(body.fields,t.fields.map(f=>keyOf(t.id,f)).join(' ')),'字段名或数量不匹配。请按映射补齐。')
  const x=Object.fromEntries(t.fields.map(f=>[f.id,body.fields[keyOf(t.id,f)]]))
  R.evaluate(t.id,x)
  return x
 }
 function trace(d){
  if(!d)return []
  return d.history.filter(h=>h.action==='run').map(h=>{
   const v=d.versions[h.rev-1],query=d.history.find(q=>q.action==='query'&&q.rev===h.rev)
   const ref=B.ticket(d.n)+'-R'+h.rev
   return {ref,body:wire(B.all.get(d.id),v.x,ref),timeline:[h,query].filter(Boolean).map(item=>({
    step:item.step,at:B.stamp(item.at),operation:item.action==='query'?'回查':'提交',result:status[item.status]}))}
  })
 }
 const fixture=(id,b)=>{
  const t=B.all.get(id),w=record(id,b),payload=wire(t,w.x,'SIM-'+id)
  return {t,w,result:B.outcome(id,fromBody(t,payload,payload),B.defaultPolicy(id),w.art)}
 }
 function catalogue(api,scenario=0,query=''){
  const sub=api.open('平台联调　/　27 项',`<div class="wrList">
   <div class="wrTools"><div class="wvPager">${btn('sample:0','正常样本') }${btn('sample:1','异常样本')}</div>
    <input type="search" aria-label="搜索模拟业务" placeholder="搜系统、业务名或编号" maxlength="50" value="${e(query)}"></div>
   <div class="wrCount"></div><div class="wrGrid"></div>
   <div class="wsConfirm"><small>本机自定义字段　/　不代表平台已开放接口</small>${btn('results','核对表 ↓',false,'class="wsMain"')}</div>
  </div>`,'wide')
  const input=sub.querySelector('input'),grid=sub.querySelector('.wrGrid')
  function fill(){
   query=input.value.trim()
   sub.querySelectorAll('[data-ws^="sample:"]').forEach((b,i)=>b.setAttribute('aria-pressed',scenario===i))
   const list=ids.map(id=>fixture(id,scenario))
   const shown=list.filter(({t})=>[t.name,t.dept,t.system,t.id,...label(t.id)].join(' ').toLowerCase().includes(query.toLowerCase()))
   const warn=shown.filter(r=>r.result.issue).length
   sub.querySelector('.wrCount').textContent='已试算 '+list.length+' 项　·　当前 '+shown.length+' 项　/　需核对 '+warn+' 项'
   grid.innerHTML=shown.map(({t,result})=>btn('row:'+t.id,
    `<small>${t.id}　/　${t.system}</small><span><b>${e(t.name)}</b><small>${e(result.issue||label(t.id)[2])}</small></span>
    <span class="${result.issue?'wsWarn':'wsOk'}">${result.issue?'需核对':'可送审'} ↗</span>`)).join('')||'<p>没有对应业务，试试 OMS 或退款。</p>'
  }
  input.oninput=fill
  sub.addEventListener('click',ev=>{
   const b=ev.target.closest('button[data-ws]')
   if(!b||b.dataset.ws==='dismiss')return
   ev.stopPropagation()
   const [cmd,id]=b.dataset.ws.split(':')
   if(cmd==='sample'){scenario=+id;fill()}
   if(cmd==='row'){
    const offset=grid.scrollTop
    open(record(id,scenario),null,api,()=>{
     const list=catalogue(api,scenario,query)
     list.querySelector('.wrGrid').scrollTop=offset
    })
   }
   if(cmd==='results'){
    const items=[['任务','名称','系统','表单','样本','判定','依据']]
    for(const id of ids)for(const b of [0,1]){
     const {t,result}=fixture(id,b)
     items.push([id,t.name,t.system,label(id)[1],b?'B':'A',result.issue?'需核对':'可送审',result.issue||result.title])
    }
    Studio.download('YW01-平台联调.csv',items.map(row=>row.map(x=>'"'+String(x).replaceAll('"','""')+'"').join(',')).join('\r\n'),'text/csv')
   }
  })
  fill()
  return sub
 }

function open(w,d,api,back){
  const t=B.all.get(w.id),[sys,name,why]=label(w.id),rev=d?.rev||1
  const ref=w.n?B.ticket(w.n)+'-R'+rev:'SIM-'+w.id
  const records=trace(d),source=wire(t,w.x,ref),result=B.outcome(w.id,w.x,d?.p,w.art)
  const input=(f,i)=>`<div class="wrField" data-map="${i}"><div><small>${keyOf(t.id,f)}</small><b>${e(pretty(f,w.x[f.id]))}</b></div><i></i><label>${e(f.label)}
   ${f.options?`<select data-mapped="${f.id}"><option value="">未选择</option>${f.options.map((l,k)=>`<option value="${k}">${e(l)}</option>`).join('')}</select>`:
     `<input data-mapped="${f.id}" type="${f.text?'text':'number'}" step="${f.step||1}" autocomplete="off" maxlength="50" placeholder="等待试填">`}</label></div>`
  let mode=records.length?'log':'form', timer=0,idx=0,paused=false,version=records.length-1
  const sub=api.open(name+'　/　'+t.id,`<div class="wrPanel">
   <div class="wrTools"><div><small>${t.system}　→　${sys}　/　<span class="wrRef">${ref}</span></small><h4>${e(t.name)}</h4></div>
    <div class="wvPager">${btn('mode:form','RPA 试填') }${btn('mode:body','模拟报文') }${records.length?btn('mode:log','请求轨迹'):''}</div></div>
   <div class="wrMap">
    <div class="wvFlex"><small>本机原字段</small><small>模拟表单　·　可改后回读</small></div>
    ${t.fields.map(input).join('')}
    <div class="wvPager">${btn('pause','暂停试填')}${btn('next','下一格') }${btn('restart','重新试填') }${btn('drop','模拟漏填')}</div>
   </div>
   <div class="wrBody" hidden><label>本机结构　/　可编辑字段值<textarea maxlength="2400" spellcheck="false" rows="12">${e(JSON.stringify(source,null,2))}</textarea></label>
    <div class="wvPager">${btn('load','恢复原文')}${btn('read','填入模拟表单 →')}</div></div>
   <div class="wrLog" hidden></div>
   <p class="wrTip" role="status"></p>
   <div class="wsConfirm">${back?btn('catalog','← 全部业务'):btn('dismiss','返回')}
    ${btn('json','导出 JSON ↓')}${btn('verify','回读核对') }${btn('take',back?'进入实操 →':d?.status==='ready'?'回到执行 →':'回到单据 →',false,'class="wsMain"')}</div>
  </div>`,'wide')
  const q=s=>sub.querySelector(s),qa=s=>[...sub.querySelectorAll(s)]
  const action=k=>q('[data-ws="'+k+'"]'),area=q('.wrBody textarea')
  const fields=qa('[data-mapped]'),map=qa('[data-map]')
  const tip=(v,bad=false)=>{q('.wrTip').textContent=v;q('.wrTip').classList.toggle('wsWarn',bad)}
  function pause(){
   clearTimeout(timer);paused=true
   action('pause').textContent='继续试填'
  }
  function reset(){
   fields.forEach(el=>el.value='')
   map.forEach(row=>row.classList.remove('filling','passed','failed'))
   idx=0;action('next').disabled=action('pause').disabled=false
   tip(why+'。仅操作本机预览。')
  }
  function compare(){
   pause()
   let count=0
   fields.forEach((el,i)=>{
    const f=t.fields[i],same=el.value!==''&&(f.text?el.value:+el.value)===w.x[f.id]
    if(!same)count++
    map[i].classList.remove('filling')
    map[i].classList.toggle('failed',!same)
    map[i].classList.toggle('passed',same)
   })
   action('take').disabled=!!count||mode==='body'
   if(idx>=fields.length)action('pause').disabled=action('next').disabled=true
   const issue=result.issue
   tip(count?count+' 项回读不符。请修正标红字段或重新试填。':'回读一致　/　'+(issue||why+'。仍需按单办理。'),!!count||!!issue)
   return !count
  }
  function tick(){
   if(!sub.open||mode!=='form')return
   if(document.hidden&&!paused){timer=setTimeout(tick,550);return}
   if(idx>=fields.length){
    action('next').disabled=action('pause').disabled=true
    compare()
    return
   }
   map.forEach(row=>row.classList.remove('filling'))
   const pos=idx++,field=t.fields[pos]
   map[pos].classList.remove('failed','passed')
   map[pos].classList.add('filling')
   fields[pos].value=w.x[field.id]
   tip('正在试填 '+idx+' / '+fields.length+'　·　'+field.label)
   if(!paused)timer=setTimeout(tick,reduced.matches?30:760)
   else if(idx===fields.length)tick()
  }
  function resume(){
   clearTimeout(timer)
   paused=false
   action('pause').textContent='暂停试填'
   tick()
  }
  function log(){
   const v=records[version]
   q('.wrRef').textContent=v.ref
   q('.wrLog').innerHTML=`<div class="wvPager">${records.map((v,i)=>btn('version:'+i,v.ref,version===i)).join('')}</div>
    <div class="wrTrace">${v.timeline.map(r=>`<div><small>${r.at}</small><b>${r.operation} · ${v.ref}</b><span class="${r.result==='已确认'?'wsOk':'wsWarn'}">${r.result}</span></div>`).join('')}</div>
    <details><summary>本版请求字段　/　模拟</summary><pre>${e(JSON.stringify(v.body,null,2))}</pre></details>`
   const state=v.timeline.at(-1).result
   tip(state==='待回查'?'尚无最终结果。请按原号回查，不重复提交。':state==='明确失败'?'失败已确认，修订后重新送审。':'已登记回执，可到下一岗追溯来源。',state!=='已确认')
  }
  function view(k){
   pause();mode=k;q('.wrRef').textContent=ref
   qa('[data-ws^="mode:"]').forEach(el=>el.setAttribute('aria-pressed',el.dataset.ws==='mode:'+k))
   q('.wrMap').hidden=k!=='form';q('.wrBody').hidden=k!=='body';q('.wrLog').hidden=k!=='log'
   action('verify').hidden=k!=='form'
   action('take').disabled=k==='body'
   if(k==='form'){action('take').disabled=true;if(!idx)resume();else compare()}
   if(k==='body')tip('自定义模拟格式。更改值只影响试填，不能覆盖原单。')
   if(k==='log')log()
  }
  for(const [i,f] of fields.entries()){
   f.onfocus=()=>{if(!paused)pause()}
   f.oninput=()=>{
    pause();action('take').disabled=true;map[i].classList.remove('filling','passed','failed')
    tip('表单已更改，请回读核对。')
   }
  }
  sub.addEventListener('click',ev=>{
   const b=ev.target.closest('[data-ws]')
   if(!b||b.dataset.ws==='dismiss'||b.disabled)return
   ev.stopPropagation()
   const [cmd,i]=b.dataset.ws.split(':')
   try{
    switch(cmd){
     case 'catalog':pause();back();break
     case 'mode':view(i);break
     case 'version':version=+i;log();break
     case 'pause':if(paused)resume();else pause();break
     case 'next':pause();tick();break
     case 'restart':pause();reset();action('take').disabled=true;resume();break
     case 'verify':compare();break
     case 'drop':
      pause();idx=fields.length
      fields.forEach((el,i)=>el.value=i===0?'':w.x[t.fields[i].id])
      compare();break
     case 'load':area.value=JSON.stringify(source,null,2);tip('已恢复模拟原文。');break
     case 'read':{
      const x=fromBody(t,source,JSON.parse(area.value))
      fields.forEach((el,i)=>el.value=x[t.fields[i].id])
      idx=fields.length
      view('form')
      break
     }
     case 'json':{
      const body=mode==='log'?records[version]:mode==='body'?JSON.parse(area.value):source
      if(mode==='body')fromBody(t,source,body)
      if(mode==='form'&&!compare())return
      Studio.download((mode==='log'?body.ref:ref)+'-模拟报文.json',JSON.stringify(body,null,2),'application/json')
      break
     }
     case 'take':
      if(mode==='form'&&!compare())return
      sub.close()
      if(back)api.take(w.id,w.b)
      else if(api.back)api.back()
      break
    }
   }catch(err){tip(err instanceof SyntaxError?'JSON 格式有误，请检查引号和逗号。':err.message,true)}
  })
  sub.addEventListener('close',pause,{once:true})
  reset();view(mode)
 }
 return {catalogue,open,trace,fixture,wire,fromBody}
})()
