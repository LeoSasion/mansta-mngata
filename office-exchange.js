(()=>{
 const U=OfficeUI,O=OfficeBook,P=OfficeProduct,B=SeasonBook
 const {one,e,btn,go,tag,hint,actions,values,panel,heading,area,form,row,tabs,read,set,csv,formBox,page,command,submit,watch,toast,pane,ask,navigate}=U

 const F=OfficeImport
 const types={
  sales:['渠道订单','多行同一单号将按尺码合并。同单的渠道、优惠、投放和仓配策略必须一致。投放费只计一次。','orders','渠道订单'],
  factory:['到料单','前两种布料按厘米，其余辅料按件。序号与采购物料单一一对应，实到含不良退供。','supply','采购齐套'],
  ship:['平台回执','用当前请求号核对原单和业务。返回成功、失败或未知。结果未明只按原号查回。','relay','平台回传'],
  bill:['销售结算','按当前账期核对每笔已签收订单。跨期售后只填本次补扣净额。差异请到原单复核。','orders','渠道订单'],
  bank:['银行回执','仅核对已复核的模拟流水。原单号、收付方向和金额须完全一致。返回成功、失败或未知。','cash','收付款']
 }
 const labels={sales:'需先完成上架回传并有可售库存。',factory:'需有未齐套的已签批次。工厂协同批次须先登记发货通知。',ship:'当前没有待回传或待回查请求。',bill:'需先签收且不存在未完成售后。',bank:'暂无待查流水。先登记收付款并通过复核。'}
 const sampleText={sales:'生成订单',factory:'生成到料清单',ship:'匹配请求号',bill:'匹配结算单',bank:'匹配流水'}
 const key=()=>Object.hasOwn(types,U.path[1])?U.path[1]:'sales'
 const stash=new Map()
 const docKey=()=>U.scenario+'/'+key()
 const preview=()=>F.preview(U.state,key(),read(formBox()).v('payload'))
 const unfilled=k=>F.sample(U.state,k).split('\n').length===1
 let reviewed=null
 U.onSwitch.push(()=>{reviewed=null;stash.clear()})
 function content(){
  reviewed=null
  const k=key(),[name,note,to,link]=types[k]
  const actionsPanel=actions(btn('populate:ok',sampleText[k],'main'),btn('populate:bad','模拟差错','warn'),btn('blankCsv','下载模板 ↓','flat'))
  const data=stash.has(docKey())?stash.get(docKey()):F.sample(U.state,k)
  return heading('模拟单据交换','仅限本机合成数据　/　CSV 或表格粘贴',actions(go('erp','ERP 分页对单'),go(to,'回到'+link,'flat')))+
   tabs(Object.entries(types).map(([k,v])=>[k,v[0]]),k,'go:intake')+
   panel('从本机账套取样',hint(note)+(unfilled(k)?hint(labels[k],true):'')+actionsPanel+
    form('previewRows',area('模拟'+name+' · 每次最多 120 行','payload',data,6,36000)+
    `<div class="ofFileActions"><input type="file" name="csv" accept=".csv,.tsv,.txt,text/csv" aria-label="选择本机样本文件">
      ${btn('readCsv','载入文件')}${btn('officePaste','只留表头','flat')}</div>`+
    hint('仅使用虚构单号。文件在本页读取，不提交给店铺、银行或其他服务。载入和试算都不会改账。'),'1　校验并试算','intake'),
    tag('模拟来源','sky'))+
    '<div class="ofExamine" aria-live="polite"></div>'
 }
 page('intake',content)
 command('importOrders',()=>navigate('intake:sales'))
 command('bankImport',()=>navigate('intake:bank'))
 command('blankCsv',()=>csv('模拟-'+types[key()][0],[F.headers[key()]]))
 const replaceText=(text)=>{
  const h=formBox()
  set(h,{payload:text})
  h.elements.payload.focus()
 }
 command('officePaste',()=>replaceText(F.headers[key()].join(',')+'\n'))
 command('populate',([mode])=>{
  const k=key(),v=F.sample(U.state,k,mode==='bad')
  if(unfilled(k))return toast(labels[k],true)
  replaceText(v)
 })
 command('readCsv',async()=>{
  const h=formBox(),file=h.elements.csv.files[0]
  P.must(file&&file.size<=108000,'请选择不超过 108 KB 的 UTF-8 模拟样本。')
  const result=await file.text()
  if(h.isConnected)replaceText(result.replace(/^\ufeff/,''))
 })
 watch('intake',(f,h)=>{
  reviewed=null
  stash.set(docKey(),f.field('payload').value)
  one('.ofExamine').replaceChildren()
 })
 const errors=p=>p.messages.filter(r=>r.kind==='error')
 function previewDisplay(p){
  const bad=errors(p),dup=p.messages.length-p.changes.length-bad.length
  const checks=values([['原始明细',p.lines+' 行'],['将登记',p.changes.length+' 笔','lime'],['已跳过',dup+' 笔'],['错误',bad.length+' 笔',bad.length?'warm':'']])
  const lines=p.messages.map(r=>{
   const preview=tag(({error:'需修正',skip:'已存在',new:'通过'})[r.kind],r.kind==='error'?'hot':r.kind==='skip'?'':'lime')
   return row('locateCsv:'+r.numbers[0],'第 '+r.numbers.join('、')+' 行　'+e(r.ref),e(r.name),preview)
  }).join('')
  const text=bad.length?hint('本次整批尚未登记。点选错误行可回到原文更正。',true):!p.changes.length?hint('原单已处理，本次不会重复登记。'):hint('将按表内顺序一次登记，已存在的记录保持原状。')
  const buttons=p.valid&&p.changes.length?btn('commitImport','2　确认登记 '+p.changes.length+' 笔','main'):bad.length?btn('issueCsv','下载差错清单 ↓'):go(types[key()][2],'查看业务 ↗')
  return panel('核验结果',checks+text+lines+actions(buttons),tag(p.valid?'已校验':'待更正',p.valid?'lime':'hot'))
 }
 submit('previewRows',()=>{
  const dest=one('.ofExamine')
  try{
   const parsed=preview()
   reviewed={data:parsed,origin:U.state,body:read(formBox()).v('payload')}
   dest.innerHTML=previewDisplay(parsed)
  }catch(err){
   reviewed=null
   dest.innerHTML=panel('文件校验',hint(e(err.message),true))
  }
  dest.scrollIntoView({block:'nearest'})
 })
 command('locateCsv',([n])=>{
  const f=formBox().elements.payload,lines=f.value.split('\n'),p=lines.slice(0,+n-1).reduce((a,t)=>a+t.length+1,0)
  f.focus();f.setSelectionRange(p,p+lines[n-1].length)
  f.scrollTop=(+n-2)*parseFloat(getComputedStyle(f).lineHeight)
 })
 command('issueCsv',()=>{
  P.must(reviewed)
  csv('差错清单',[['行','模拟单号','问题'],...errors(reviewed.data).map(r=>[r.numbers.join(' '),r.ref,r.name])])
 })
 command('commitImport',()=>{
  const data=read(formBox()).v('payload')
  P.must(reviewed&&reviewed.origin===U.state&&reviewed.body===data,'业务或内容已改变，请重新校验。')
  const p=preview()
  P.must(p.valid&&p.changes.length&&B.same(p.changes,reviewed.data.changes),'试算结果已变化，请从原单核对。')
  const next=O.perform(U.state,p.changes),who=p.changes[0].by
  const route=types[p.key][2],k=docKey(),text='已登记 '+p.changes.length+' 笔'+types[p.key][0]
  ask('确认整批处理？',hint('本次处理 '+p.changes.length+' 笔，跳过 '+(p.messages.length-p.changes.length)+' 笔。只更新当前本机演练。'),
    '确认登记',()=>U.accept(next,who,route,text,()=>{
     stash.delete(k)
     const start=p.changes[0].seq
     pane(text,hint('凭证 #'+start+' – #'+next.rows.length)+
      p.messages.filter(r=>r.cmd).map(r=>row('go:'+r.link,e(r.ref),e(r.name),'#'+r.cmd.seq)).join('')+
      actions(go('log','看全部凭证'),go('intake:'+p.key,'继续导入','flat')),O.role(who)+'　/　批量办理')
    }))
 })
})()
