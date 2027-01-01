// Supplier performance, verified extras and separate recovery receipts.
;(()=>{
 const U=OfficeUI,P=OfficeProduct,R=OfficeRecovery
 const {e,btn,go,row,panel,hint,heading,empty,actions,tag,values,grid,split,input,number,fee,select,form,area,money,post}=U
 const proof=(n,text='凭证')=>btn('proof:'+n,text+' #'+n,'flat')
 const current=id=>U.state.cards[+id-1]
 const defects=c=>R.sources(U.state,c)
 const open=c=>defects(c).filter(v=>!v.existing)
 const cards=s=>s.cards.filter(c=>c.purchase).sort((a,b)=>open(b).length-open(a).length)
 const key=(c,v)=>c.id+':'+v.seq+':'+v.item
 const lookup=(c,n,i)=>defects(c).find(v=>v.seq===+n&&v.item===+i)
 U.supplierHistory=k=>{
  const x=R.score(U.state,k)
  if(!x.cards.length)return hint('还没有这家工厂的交付记录。')
  const c=x.cards.find(c=>c.lossCases||open(c).length)||x.cards[0]
  return row('go:'+R.route(c),P.suppliers[k].name+'　/　'+x.cards.length+' 批委托',
   '已记录 '+x.issues+' 行差异 · 核定供方责任 '+x.attributed+' 行 · 验证改善 '+x.verified+' 行','查记录')
 }
 function scores(c){
  const s=U.state,k=c.purchase.v,v=R.score(s,k)
  return panel(c.purchase.vendor.name+'　/　供货记录',values([['已签委托',v.cards.length+' 批'],['差异记录',v.issues+' 行'],['待定责',v.pending+' 行'],['供方责任',v.attributed+' 行'],['已核额外费用',money(v.cost)],['约定待收',money(v.left),'warm'],['已收补偿',money(v.paid),'lime'],['已验证改善',v.verified+' 行']])+
   hint('按原始到料和验布记录逐行核对。到料晚于预计只记时间差，责任由经办人核实。'),go('horizon','13 周现金预测 ↗','flat'))
 }
 function roster(c){
  const same=R.score(U.state,c.purchase.v).cards,rows=same.map(v=>{
   const usable=open(v),cases=R.all(v).slice().reverse(),title=U.title(go(R.route(v),U.code(v),'flat'),tag('待登记 '+usable.length))
   return !cases.length&&!usable.length?'':title+
    usable.map(t=>row('ovLoss:'+key(v,t),t.name+'　/　'+t.why,'D'+t.day+' · '+t.roll,tag('登记','sky'))).join('')+
    cases.map(x=>row('go:'+R.route(v,x),R.ref(x)+'　/　'+R.causes[x.owner],e(x.note),R.progress(x))).join('')
  }).join('')
  return rows||empty('该厂当前没有退供、短收或晚到记录。',go('supplier:'+c.id,'查看交付'))
 }
 function action(c,x,v){
  const s=U.state,k=c.id+':'+x.seq
  if(x.review&&!x.review.pass)return hint('未核准费用与补偿，按原差异重新登记。')+
   (!v.existing?btn('ovLoss:'+key(c,v),'重新登记','main'):go(R.route(c,v.existing),'查看新记录'))
  if(x.resolved)return hint(e(x.resolved.note))+actions(proof(x.resolved.receipt,'改善样本'),proof(x.resolved.seq,'质检确认'))
  if(!x.owner&&!x.reply)return form('ovGrant:'+k,grid(fee('同意补偿','grant',x.ask)+number('预计到账 · D','due',s.day+7))+
   area('工厂答复与纠正措施','note','',2,120),'提交工厂答复')
  if(!x.review)return form('ovFinance:'+k,select('财务结论','pass',[[1,'核准额外支出与约定金额'],[0,'退回重新归因']],1)+
   hint('核准后，实际额外费用计入当前模拟现金。约定补偿只作预计收款，原采购成本保持不变。')+
   area('费用与责任依据','note','',2,120),'确认复核')
  const left=R.outstanding(x)
  if(left)return form('ovPay:'+k,grid(fee('本次到账','amount',left)+input('本机模拟流水','serial','VR-'+P.pad(s.rows.length+1,5)))+
   area('核销说明','note','',2,120),'登记本次到账')
  const later=R.follow(s,c,x),short=x.item!==4&&P.short(c)[x.item]
  if(short||!later.length)return hint(short?'原单仍缺 '+P.qtyLabel(short,x.item)+'，先补齐物料。':'等同厂下一笔符合条件的到货记录再核验改善。')+
   actions(go((c.po?'supplier:':'supply:')+c.id,'查看补料 →','main'),go('making:'+c.id+':cloth','逐卷验布'))
  return form('ovFixed:'+k,select('后续来料依据','receipt',later.map(r=>[r.seq,'D'+r.day+' · '+r.roll+' · '+r.qty]),later[0].seq)+
   area('质检复核意见','note','',2,120),'确认改善结果')
 }
 function claim(c,x){
  const v=lookup(c,x.source,x.item),a=x.reply,y=x.review
  return panel(R.ref(x)+'　/　'+v.name, U.product(c)+hint(v.roll+' · '+v.why)+
   values([['登记原因',R.causes[x.owner]],['额外费',money(x.cost)],['申请额',money(x.ask)],['工厂答复',a?money(a.grant):x.owner?'无需':'待答复'],['已核到账',money(R.paid(x)),'lime'],['待核',money(R.outstanding(x))]])+
   hint(e(x.note))+(a?hint('工厂　'+e(a.note)+(a.grant?' · 预计 D'+a.due+' 到账':'')):'')+
   (y?hint('财务　'+e(y.note)):'')+
   actions(proof(x.source,'来源'),proof(x.seq,'登记'),a?proof(a.seq,'答复'):'',y?proof(y.seq,'财务'):'')+
   x.receipts.map(r=>row('proof:'+r.seq,r.serial,e(r.note),money(r.amount))).join('')+action(c,x,v),tag(R.progress(x),'lime'))
 }
 U.command('ovLoss',([id,n,i])=>{
  const c=current(id),v=lookup(c,n,i)
  U.pane('登记供货差异',U.product(c)+hint(v.roll+'　'+v.name+'　'+v.why)+proof(v.seq,'源记录')+
   form('ovLoss:'+key(c,v),select('初步归因','owner',[['','核对后选择'],...R.causes.map((k,i)=>[i,k])],'')+
    grid(fee('额外实际支出','cost',0)+fee('向供方申请','ask',0))+
    hint('只填新增运费、返工等额外支出。补料按原单补齐，不再把材料货值计作损失。')+
    area('采购依据','note','',3,120),'提交差异','ovLoss'),c.purchase.vendor.name)
 })
 U.watch('ovLoss',f=>{
  f.field('ask').readOnly=f.v('owner')!=='0'
  if(f.field('ask').readOnly)f.field('ask').value=0
 })
 U.submit('ovLoss',(f,[id,n,i])=>post('openLoss',{source:+n,item:+i,owner:f.n('owner'),cost:f.amount('cost'),ask:f.amount('ask'),note:f.v('note')},+id,s=>R.route(s.cards[id-1],s.cards[id-1].lossCases.at(-1))))
 U.submit('ovGrant',(f,[id,n])=>post('replyLoss',{claim:+n,grant:f.amount('grant'),due:f.n('due'),note:f.v('note')},+id))
 U.submit('ovFinance',(f,[id,n])=>post('verifyLoss',{claim:+n,pass:!!f.n('pass'),note:f.v('note')},+id))
 U.submit('ovPay',(f,[id,n])=>post('settleLoss',{claim:+n,serial:f.v('serial').toUpperCase(),amount:f.amount('amount'),note:f.v('note')},+id))
 U.submit('ovFixed',(f,[id,n])=>post('resolveLoss',{claim:+n,receipt:f.n('receipt'),note:f.v('note')},+id))
 U.page('recovery',()=>{
  const s=U.state,list=cards(s),c=list.includes(U.selected())?U.selected():list[0],x=c&&(R.find(c,+U.path[2])||R.all(c).at(-1))
  const top=heading('供货差异与索赔',c?U.code(c):'',actions(c?U.listProducts('recovery',list,c):'',go('supplier'+(c?':'+c.id:''),'工厂协同'),go('supply','采购齐套')))
  if(!c)return top+empty('首次签发生产委托后可核对来料记录。',go('styles','查看款式'))
  const details=panel('本厂差异',roster(c),go('making:'+c.id+':cloth','逐卷验布 ↗','flat'))
  return top+scores(c)+split(details,x?claim(c,x):panel('按厂查找',P.suppliers.map((v,i)=>U.supplierHistory(i)).join('')),'equal')
 })
})()
