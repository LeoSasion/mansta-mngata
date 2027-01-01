(()=>{
 const U=OfficeUI,O=OfficeBook,P=OfficeProduct,B=SeasonBook
 const {one,e,btn,go,tag,ico,hint,actions,pair,values,split,title,panel,grid,heading,input,number,select,area,table,form,row,empty,code,product,listProducts,set,csv,formBox,page,command,submit,watch,pane,post,selected}=U
 const {trail}=U
 const X=OfficePartner,char=P.qtyLabel
 const summary=c=>X.task(c)?.[1]||X.names[c.po?.state]||(P.isReady(c)?'已齐套':'可发委托')
 const phase=c=>P.isReady(c)?4:!c.po?0:c.po.state==='sent'?1:c.po.state==='review'?2:3
 const tone=c=>X.disputed(c).length?'hot':P.isReady(c)?'lime':'sky'
 const line=(c,doc)=>doc.received?
  hint('短收 '+X.items(c,doc.gap)+'　/　退供 '+X.items(c,doc.bad),!!B.sum(doc.short)):hint('预计 D'+doc.eta+' · '+X.items(c,doc.qty))
 function record(c,doc){
  const {n,roll,state,seq}=doc,q=c.id+':'+n
  const extra=state==='road'?actions(btn('roll:'+q,'按通知收货 →','main'),btn('poDecision:withdrawPO:'+q,'撤回通知','flat')):
   state==='question'?actions(btn('poDecision:answerPO:'+q,'工厂答复','main')):
   state==='answered'?actions(btn('poDecision:settlePO:'+q,'复核补料 →','main')):''
  return `<div class="ofASN">${title(roll,tag(X.states[state],state==='question'||state==='answered'?'hot':state==='road'?'sky':'lime'))}
   ${line(c,doc)}
   ${doc.explanation?hint('工厂'+(doc.agreed?'同意补发':'有异议')+' · '+e(doc.explanation)):''}
   ${doc.decision?hint('采购复核 · '+e(doc.decision)+'　D'+doc.replacement+' 补送'):''}
   ${doc.reason?hint(e(doc.reason)):''}
   ${actions(btn('proof:'+seq,'发货 #'+seq,'flat'),doc.received?btn('proof:'+doc.received,'来料 #'+doc.received,'flat'):'',btn('poNote:'+q,'数量明细 ↗','flat'))}
   ${extra}</div>`
 }
 const change=(c,op,name,cl='main')=>btn('poDecision:'+op+':'+c.id,name,cl)
 function detail(c){
  const po=c.po,idx=phase(c),term=X.current(c),ready=P.isReady(c)
  const shift=term&&c.plan&&term.eta>c.plan.slots[0].day
  const header=`<div class="ofSupplyRail">${['采购委托','工厂承诺','交期复核','发运与验收','齐套生产'].map((k,i)=>`<div class="${idx>i?'done':idx===i?'now':''}"><i>${ico(['file','factory','calendar','truck','check'][i])}</i><b>${k}</b></div>`).join('')}</div>`
  const state=ready?actions(go('plan:'+c.id,'生产工单 ↗','main'),go('supply:'+c.id,'查看物料')):!po?
    actions(change(c,'issuePO','发出工厂委托 →'),btn('roll:'+c.id,'普通收料','flat')):po.state==='sent'?actions(change(c,'promisePO','工厂确认交期 →')):
    po.state==='review'?hint('承诺 D'+term.eta+'　/　原预计 D'+c.expected+'　'+e(term.note))+(shift?hint('接受此承诺会释放早于承诺日的工位。',true):'')+actions(change(c,'decidePO','计划岗复核 →')):
    X.disputed(c).length?hint('有 '+X.disputed(c).length+' 张发货通知待处理差异。核对后才能发出新通知。',true):
    B.sum(X.remaining(c))?actions(btn('advisePO:'+c.id,'工厂发货 →','main'),go('plan:'+c.id,'核对排期 ↗','flat')):hint('余量均已发出。请按发货通知登记到料。')
  const prev=po?.suspended&&!c.plan&&!ready?row('go:plan:'+c.id,'原工位已释放','原定 D'+po.suspended.slots[0].day+' 开始，当前预计齐套 D'+c.expected,'重新排期'):''
  const job=panel(c.purchase.vendor.name,product(c)+values([['委托数量',P.qty(c)+' 件'],['到料日','D'+(c.readyDay||c.expected)],['交付日','D'+c.d.due]])+
   (po?hint(e(po.note)):hint('可直接收货，也可把未齐物料交给模拟工厂逐批发运。启用协同后须按发货通知验收。'))+state+prev,tag(summary(c),tone(c)))
  const priority=d=>['question','answered'].includes(d.state)?0:d.state==='road'?1:2
  const receipt=po?.docs.slice().sort((a,b)=>priority(a)-priority(b)||(priority(a)===2?b.n-a.n:a.n-b.n))
  const docs=panel('发货通知',receipt?.length?receipt.map(d=>record(c,d)).join(''):empty('工厂确认交期后，可拆分发运。'),tag(receipt?.length||0))
  const bars=c.purchase.rows.map((r,k)=>{
   const q=X.reserved(c)[k],short=X.remaining(c)[k],m=c.material[k]
   return `<div class="ofMillQty"><div><b>${r.name}</b><span>${char(m,k)} ／ ${char(r.count,k)}</span></div><div class="ofRollMeter"><i style="width:${100*m/r.count}%"></i><i style="width:${100*q/r.count}%"></i></div>
     <div><small>已验 ${char(m,k)}</small><small class="sky">在途 ${char(q,k)}</small><small class="${short?'warm':''}">待发 ${char(short,k)}</small></div></div>`
  }).join('')
  const history=panel('交接轨迹',trail(c,['approve',...X.ops],10),go('log:'+c.id,'原始凭证 ↗','flat'))
  return header+split(job+panel('分料进度',bars,btn('poExport:'+c.id,'导出明细 ↓','flat')),docs+history,'equal')
 }
 page('supplier',()=>{
  const s=U.state,list=s.cards.filter(c=>c.purchase).sort((a,b)=>phase(a)-phase(b))
  const c=selected()||list[0],top=heading('工厂协同','本机角色扮演　/　'+(c?.po?.ref||'来料交接'),
   actions(list.length?listProducts('supplier',list,c):'',go('recovery'+(c?':'+c.id:''),'供货差异与索赔'),go('supply'+(c?':'+c.id:''),'采购齐套'),btn('role','换岗')))
  if(!c?.purchase)return top+empty('请先签发生产委托。',go('supply','前往采购 →','main'))
  return top+detail(c)+panel('其他委托',list.filter(a=>a.id!==c.id).map(v=>row('go:supplier:'+v.id,product(v),v.purchase.vendor.name+' · '+(v.po?.ref||'普通委托'),tag(summary(v),tone(v)))).join('')||hint('暂无其他委托。'))
 })
 command('poDecision',([op,id,no])=>{
  const s=U.state,c=s.cards[id-1],doc=c.po?.docs[no-1]
  const types={issuePO:['发出协同委托','请确认余料、承诺日期与发货批次。'],promisePO:['工厂确认日期','已核对原材料与备料工位。'],decidePO:['核准到料日期','已核对承诺日与当前排产。'],
   withdrawPO:['撤回通知','发运数量变化，按实际备料重报。'],answerPO:['答复来料差异','已与原始装箱记录核对。'],settlePO:['约定补料','双方已核对实物，按缺口等量补料。']}
  const [name,tip]=types[op]
  const extra=doc?hint(doc.roll+' · '+X.items(c,doc.short||doc.qty)):hint(X.items(c,P.short(c)))
  const day=op==='settlePO'||op==='promisePO'?number('承诺到料日','eta',op==='settlePO'?s.day+1:Math.max(c.expected,s.day)):''
  const mark=op==='decidePO'?pair('供应商承诺','D'+X.current(c).eta)+select('核准结果','pass',[[1,'接受交期'],[0,'请工厂重报']],1):
   op==='answerPO'?select('工厂答复','agree',[[1,'同意补发'],[0,'对数量有异议']],1):''
  pane(name,product(c)+extra+form('poDecision:'+op+':'+id+':'+(no||0),day+mark+area('说明','note',tip,2,100)+hint('全程本机模拟。补料不重复计价，延期可能释放已预排的工位。'),'确认'+name),O.roles[X.signature[op][0]]+'　/　'+c.purchase.vendor.name)
 })
 submit('poDecision',(f,[op,id,no])=>{
  const d={note:f.v('note')}
  if(+no)d.no=+no
  if(f.field('eta'))d.eta=f.n('eta')
  if(op==='decidePO')d.pass=f.n('pass')===1
  if(op==='answerPO')d.accept=f.n('agree')===1
  post(op,d,+id)
 })
 const asUnits=(n,i)=>i<2?n/100:n
 const readUnits=f=>[f.amount('q0'),f.amount('q1'),f.n('q2'),f.n('q3')]
 command('advisePO',([id])=>{
  const s=U.state,c=s.cards[id-1],left=X.remaining(c)
  pane('发货通知',product(c)+hint('数量以扣除在途后的剩余需求为上限。')+
   form('advisePO:'+id,actions(btn('issuePart:1','先发一半'),btn('issuePart:2','发完余量'))+
    grid(c.purchase.rows.map((r,i)=>input(r.name+' · '+(i<2?'米':'件'),'q'+i,asUnits(left[i],i),i<2?'decimal':'numeric',left[i]?'':'readonly')).join(''))+
    number('预计到料日','eta',Math.max(s.day,c.expected))+'<div class="ofAdvised"></div>','发出通知','advisePO'),c.po.ref+'　/　工厂跟单')
 })
 command('issuePart',([n])=>{
  const c=selected(),left=X.remaining(c)
  set(formBox(),Object.fromEntries(left.map((x,i)=>['q'+i,asUnits(+n===1?Math.ceil(x/2):x,i)])))
 })
 watch('advisePO',(f,h)=>{
  const c=selected(),qty=readUnits(f),rest=B.combine(X.remaining(c),qty,-1)
  one('.ofAdvised',h).innerHTML=!P.vector(qty)||!B.sum(qty)||!P.vector(rest)?hint('超过可发数量或单位不符。',true):hint('发出后仍待发　'+X.items(c,rest))
 })
 submit('advisePO',(f,[id])=>post('advisePO',{qty:readUnits(f),eta:f.n('eta')},+id))
 command('poNote',([id,no])=>{
  const c=U.state.cards[id-1],doc=c.po.docs[no-1]
  pane(doc.roll,product(c)+table(['物料','通知','实收','退供','待补'],c.purchase.rows.map((r,i)=>[r.name,...['qty','arrived','bad','short'].map(k=>doc[k]?char(doc[k][i],i):'—')]))+
   hint('实收包含随后退供的数量。待补为本单短收与退供合计。')+actions(btn('proof:'+doc.seq,'发货凭证'),doc.received?btn('proof:'+doc.received,'验收凭证'):''),
   c.po.ref+'　/　'+X.states[doc.state],'wide')
 })
 command('poExport',([id])=>{
  const c=U.state.cards[id-1]
  csv('供料-'+code(c),[['采购批次',code(c),c.purchase.vendor.name,c.po?.ref||'普通委托'],['物料','单位','需求','已验','在途','待发','累计退供'],
   ...c.purchase.rows.map((r,i)=>[r.name,r.unit,r.count,c.material[i],X.reserved(c)[i],X.remaining(c)[i],c.bad[i]]),[],
   ['通知号','状态','预计到料','通报量','短收','退供'],...(c.po?.docs||[]).map(d=>[d.roll,X.states[d.state],d.eta,X.items(c,d.qty),d.gap?X.items(c,d.gap):'',d.bad?X.items(c,d.bad):''])])
 })
})()
