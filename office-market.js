(()=>{
 const U=OfficeUI,O=OfficeBook,D=OfficeData,P=OfficeProduct,B=SeasonBook,A=OfficeArt
 const {one,money,sizes,e,btn,go,tag,ico,hint,actions,values,split,title,panel,grid,heading,input,fee,select,area,tick,table,form,row,empty,code,product,read,set,formBox,page,command,submit,watch,toast,pane,ask,post,selected}=U
 const {noStyle,sizeTable,specLabel,head,linkList,rootHint}=U

 const stores=B.stores.map(r=>r[0])
 const selectMerch=()=>{
  const s=U.state
  return selected()||s.cards.find(c=>c.sealed&&!c.production?.closed&&!last(c))||s.cards.find(c=>c.sealed)||s.cards[0]
 }
 const last=c=>c.proofs.at(-1)?.state==='archived'?null:c.proofs.at(-1)
 const frozen=(c,p)=>({...c,d:p.design||c.d})
 const catalogItem=(c,k)=>c.proofs.find(r=>r.seq===O.catalog(c,k)?.art)
 const draftKey=(c)=>':campaign:'+code(c)+':'+c.edition+':'+c.proofs.length
 const proofState=p=>({pending:'待复核',ok:'已通过',revise:'需修改',archived:'已失效'}[p?.state]||'未制作')
 const poster=(c,art,back=false)=>`<div class="ofPaper">${A.poster(c,art,back)}</div>`
 const artForm=f=>({title:f.v('title'),tagline:f.v('tagline'),body:f.v('body'),claims:O.claims.map((_,i)=>f.check('claim'+i)),look:f.n('look')})
 const setCopy=(f,a)=>set(f,{title:a.title,body:a.body,tagline:a.tagline,look:a.look,...Object.fromEntries(a.claims.map((v,i)=>['claim'+i,v]))})
 const links=c=>actions(linkList(c,['design','plan','stock','shop','orders','relay']))
 function proposal(c,tone){
  const d=c.d,a=O.copyDefaults(d),color=P.colors[d.tone][0],fabric=P.fabrics[d.fabric]
  const front=P.fronts[d.front],neck=P.necks[d.neck],pattern=P.patterns[d.pattern]
  const sizesIn=d.lots.map((n,i)=>n?sizes[i]:'').filter(Boolean).join('、')
  const focus=d.pattern?pattern:front
  if(tone===1){
   a.title=d.name+'　'+color+' / '+focus
   a.tagline='近看'+focus+'，再看'+neck+'轮廓'
   a.body='这款'+d.name+'是'+color+'。'+fabric[0]+'搭配'+front+'，可对照正背面看廓形。M 码胸围 '+d.chest+' cm，建议拿常穿的同类衣服平铺比较。'
  }else if(tone===2){
   a.title=color+' '+d.name+'　'+fabric[0]+' '+neck
   a.tagline='按衣长和胸围选码'
   a.body='本批提供 '+sizesIn+'。M 码衣长 '+d.length+' cm，M 码胸围 '+d.chest+' cm，门襟采用'+front+'。请参考成衣尺寸表，具体库存以下单时为准。'
  }
  return {...a,look:tone,claims:[false,false,false]}
 }
 function formProof(c,p){
  const info=p?.state==='revise'?hint('上次退回　'+e(p.advice),true):''
  const a=p?{...p.art,claims:[false,false,false]}:proposal(c,0)
  const output=panel('封样资料',product(c)+hint(specLabel(c.d))+sizeTable(c.d),go('design:'+c.id,'技术图 ↗','flat'))
  const tools=`<div class="ofInputs">${input('渠道标题','title',a.title,'','maxlength="38"')+input('海报短句','tagline',a.tagline,'','maxlength="28"')+
    area('商品说明','body',a.body,4,180)+select('海报场景','look',A.backdrops.map(x=>x[0]),a.look)}</div>`
  const fields=panel('本机文案助手',hint('根据当前封样资料套用本地规则起草，可逐项改写后送审。')+
   actions(...['详情页','直播讲解','选码导购'].map((v,i)=>btn('rewrite:'+i,v)),btn('riskText','试一条夸大宣传','warn'))+info+
   tools+`<div class="ofChecklist">${O.claims.map((v,i)=>tick(v,'claim'+i)).join('')}</div>`+
   '<div class="ofLint" aria-live="polite"></div>',tag('模拟','sky'))
  const image=`<div class="ofSticky"><div class="ofPosterPanel"><div class="ofArtwork"></div>
   ${actions(btn('reversePoster','翻面'),btn('downloadPoster',ico('save')+' PNG'),btn('previewPage','预览商品页 ↗','flat'))}
   <input type="hidden" name="back" value="0"></div>${output}</div>`
  const send=`<div class="ofFixedSubmit">${actions(btn('draftCopy','存草稿'),btn('loadCopy','恢复草稿','flat'))}<button type="submit" class="ofBtn main">送主管复核　→</button></div>`
  return form('copy:'+c.id,`<div class="ofSplit ofPublish"><div>${fields}</div><div>${image}</div></div>`+send,'','copy')
 }
 watch('copy',(f,h)=>{
  const c=selectMerch(),a=artForm(f),bad=O.issues(c.d,a)
  one('.ofArtwork',h).innerHTML=poster(c,a,f.n('back')===1)
  one('.ofLint',h).innerHTML=bad.length?bad.map(x=>hint(e(x),true)).join(''):tag('已通过本地规则检查','lime')
 })
 command('reversePoster',()=>{const h=formBox();set(h,{back:1-read(h).n('back')})})
 command('downloadPoster',()=>{
  const f=read(formBox())
  return A.png(selectMerch(),artForm(f),f.n('back')===1)
 })
 command('riskText',()=>set(formBox(),{tagline:'100% 防水，全网最低价',claim0:false}))
 command('rewrite',([tone])=>{
  const c=selectMerch(),a=proposal(c,+tone)
  const host=formBox(),f=read(host),old=artForm(f)
  const apply=()=>setCopy(host,a)
  if([0,1,2].some(i=>proposal(c,i).body===old.body&&proposal(c,i).title===old.title))apply()
  else ask('替换当前文案？',hint('将按封样生成新一版标题、说明和场景。已提交的版本不会变化。'),'替换',apply)
 })
 command('draftCopy',()=>{
  const c=selectMerch(),ok=U.cache(draftKey(c),JSON.stringify(artForm(read(formBox()))))
  P.must(ok,'无法在本页暂存。')
  toast('已在此标签页暂存当前款批的文案。')
 })
 command('loadCopy',()=>{
  const c=selectMerch(),raw=U.load(draftKey(c))
  P.must(raw,'当前版本尚未保存草稿。')
  const a=JSON.parse(raw),host=formBox()
  P.must(P.keys(a,'title tagline body claims look')&&Array.isArray(a.claims)&&a.claims.length===3&&B.int(a.look,0,2))
  ask('恢复当前批次的文案？',hint(e(a.title)),'恢复',()=>setCopy(host,a))
 })
 submit('copy',(f,[id])=>post('copy',artForm(f),+id,'content:'+id))
 function itemPage(c,a){
  return poster(c,a)+title(e(a.title))+hint(e(a.body))+sizeTable(c.d)+hint('封样 V'+c.rev+'　·　成衣尺寸 / cm　·　款式示意')
 }
 command('previewPage',()=>{
  const c=selectMerch(),a=artForm(read(formBox()))
  pane('商品页预览',itemPage(c,a),code(c)+'　/　送审前')
 })
 function proofPanel(c,p){
  const a=p.art,r=c.proofs.indexOf(p)+1,pending=p.state==='pending',t=c.production
  const checker=pending?form('proofCopy:'+c.id,select('复核决定','pass',['通过，交运营核价','退回修改'],0)+area('复核意见 · 退回必填','note','',2,80),'确认复核'):
   actions(!t?.closed&&!t?.count&&!t?.channels.some(r=>r.status==='review')?go('content:'+c.id+':edit','修订下一版'):'',btn('artDoc:'+c.id+':'+r,'大图与导出 ↗','flat'))
  const ready=t?.channels.some(ch=>ch.status==='review')
  return split(panel('商品资料 R'+r,`<div class="ofSignedArt">${poster(c,a)}<div>${title(e(a.title))+hint(e(a.body))+
   (p.advice?hint('复核意见　'+e(p.advice)):'')+checker}</div></div>`,tag(proofState(p),p.state==='ok'?'lime':'sky')),
    pending?panel('对照封样',product(c)+hint(specLabel(c.d))+sizeTable(c.d)+hint('请按图文核对款名、成衣尺寸、面料和工艺。自动检查仅覆盖演示规则。')):
     panel('版本与业务',product(c)+hint(ready?'当前有报价待核，若要修订，请先批准或退回。':'新素材通过后仍需按渠道重新核价并完成回传，已有订单保留原价。')+links(c)),'wide')
 }
 submit('proofCopy',(f,[id])=>post('proof',{pass:f.n('pass')===0,advice:f.v('note')},+id,'content:'+id))
 command('artDoc',([id,n])=>{
  const c=U.state.cards[id-1],p=c.proofs[n-1]
  pane('上新素材 R'+n,actions(btn('png:'+id+':'+n+':0','导出正面 PNG'),btn('png:'+id+':'+n+':1','背面 PNG'),btn('storyCopy:'+id+':'+n,'商品说明 ↓'))+itemPage(frozen(c,p),p.art)+(p.expired?row('proof:'+p.expired,'已随封样退回失效','查看重编凭证'):'')+
   row('proof:'+p.seq,'送审凭证 #'+p.seq,e(p.advice)),code(c)+'　/　'+proofState(p))
 })
 command('png',([id,n,back])=>{
  const c=U.state.cards[id-1]
  return A.png(frozen(c,c.proofs[n-1]),c.proofs[n-1].art,back==='1')
 })
 command('storyCopy',([id,n])=>{
  const c=U.state.cards[id-1],p=c.proofs[n-1],a=p.art
  Studio.download(code(frozen(c,p))+'-R'+n+'.txt',[a.title,a.tagline,a.body,'',sizes.map((sz,i)=>sz+' 码　'+P.grade(frozen(c,p).d,i).map((v,j)=>P.fields[j]+' '+v+' cm').join('　')).join('\n'),proofState(p)+'　/　本机演练'].join('\n'))
 })
 const listing=(c,k)=>c.listings[k]
 function channel(c,chan,k){
  const item=listing(c,k),old=item&&item.art!==last(c)?.seq,store=stores[k],t=c.production
  const live=O.catalog(c,k),pending=O.opened(c).find(m=>m.type==='上架'&&m.doc===k)
  const r=live?c.proofs.findIndex(v=>v.seq===item.art)+1:null
  const title=live?'在售 · 素材 R'+r:pending?'待回传':({review:'待核价',change:'已退回',draft:'待提报'}[chan.status]||'未上架')
  const submit=OfficePromo.blocking(U.state,c,k).length?go('promo:'+c.id,'管理活动'):last(c)?.state==='ok'?btn('price:'+c.id+':'+k,live?old?'发布新素材':'改价':'提报价格',live?'':'main'):''
  const act=OfficeQuality.active(c)?go('trace:'+c.id,'质量暂停','warn'):t.closed||t.count?go('books:'+c.id,'去账期','flat'):pending?go('relay:'+c.id+':'+pending.id,'核对回执 →','main'):
   chan.status==='review'?btn('price:'+c.id+':'+k,'核价 →','main'):
   actions(live?go('shop:'+c.id+':'+k,'试购','main'):'',submit)
  return [store,tag(title,live?'lime':pending||chan.status==='change'?'hot':'sky'),money(chan.price),money(chan.floor),money(chan.price-c.purchase.unit-B.stores[k][1]-1200),act||'等素材通过']
 }
 function publication(c){
  if(!c.production)return panel('渠道准备',hint('封样后可提前准备素材，成衣验收入库后再提报渠道价格。')+go(D.link(c),D.card(c)[2]+' →','main'))
  return panel('渠道与价格',table(['渠道','状态','零售价','最低到手','单件预估贡献','操作'],c.production.channels.map((ch,k)=>channel(c,ch,k)))+
   hint('按一件一包、不含投放试算。改价送审期间暂停新单，老订单按下单价履约。'),go('relay:'+c.id,'回传记录 ↗','flat'))
 }
 function content(){
  const c=selectMerch(),p=c&&last(c),s=U.state
  if(!c)return noStyle()
  const meta=head(c,'content',actions(go('research:'+c.id,'市场洞察'),c.production?go('promo:'+c.id,'渠道活动'):'',OfficeMedia.approved(c)?go('media:'+c.id,ico('play')+'分镜短片','main'):'',btn('historyArt:'+c.id,'版本记录')),s.cards.filter(v=>v.sealed))
  if(!c.sealed)return meta+rootHint(c)
  const write=(!p||U.path[2]==='edit'||p.state==='revise')&&p?.state!=='pending'&&!c.production?.closed&&!c.production?.count&&!c.production?.channels.some(v=>v.status==='review')
  return meta+(write?formProof(c,p)+(p?.state==='ok'?actions(go('content:'+c.id,'返回已审版本')):''):
   p?proofPanel(c,p):hint('本期已封账，结转后再编辑。'))+publication(c)
 }
 page('content',content)
 command('historyArt',([id])=>{
  const c=U.state.cards[id-1]
  pane('素材版本',product(c)+(c.proofs.map((p,i)=>row('artDoc:'+c.id+':'+(i+1),'R'+(i+1)+'　'+e(p.art.title),e(p.advice||p.art.tagline),tag(proofState(p)))).reverse().join('')||empty('尚无送审版。')),code(c))
 })
 command('price',([id,k])=>{
  const c=U.state.cards[id-1],chan=c.production.channels[k],review=chan.status==='review'
  let body=product(c)+hint('原批准底价 '+money(c.d.floor)+'　·　商品成本 '+money(c.purchase.unit)+'　·　渠道费 '+money(B.stores[k][1])+' / 件')
  if(review){
   const gain=chan.price-c.purchase.unit-B.stores[k][1]-1200
   body+=values([['标价',money(chan.price)],['最低到手',money(chan.floor)],['单件预估贡献',money(gain)]])+
    hint('关联素材 R'+(c.proofs.findIndex(v=>v.seq===c.reviewing[k])+1)+'。批准后仍须完成平台回传。')+
    actions(btn('priceOk:'+id+':'+k,'批准并生成回传单','main'),btn('priceNo:'+id+':'+k,'退回调价'))
  }else body+=form('publish:'+id+':'+k,
   grid(fee('渠道标价','price',chan.price)+fee('渠道底价','floor',chan.floor))+
   '<div class="ofPriceRun"></div>'+hint('提交后暂时中止该渠道新订单，复核、回传成功后恢复。'),'提请财务复核','publish')
  pane(review?'财务核价':'渠道定价',body,stores[k]+'　/　'+code(c))
 })
 watch('publish',(f,h)=>{
  const [,id,k]=h.dataset.submitOf.split(':'),c=U.state.cards[id-1],minimum=Math.max(c.d.floor,c.purchase.unit+B.stores[k][1]+1200)
  const first=f.amount('price'),floor=f.amount('floor')
  const invalid=!B.int(first,minimum,99999900)||!B.int(floor,minimum,first)
  one('.ofPriceRun',h).innerHTML=invalid?hint('最低到手价需在 '+money(minimum)+' 与标价之间。',true):
   values([['单件可让利',money(first-floor)],['触底贡献',money(floor-c.purchase.unit-B.stores[k][1]-1200)]])
 })
 submit('publish',(f,[id,k])=>post('publish',{store:+k,price:f.amount('price'),floor:f.amount('floor')},+id,'content:'+id))
 command('priceOk',([id,k])=>post('list',{store:+k},+id,s=>'relay:'+id+':'+s.cards[id-1].mail.length))
 command('priceNo',([id,k])=>post('returnPrice',{store:+k},+id,'content:'+id))
 const mailbox=s=>s.cards.flatMap(c=>c.mail.map(m=>({c,m}))).sort((a,b)=>b.m.seq-a.m.seq)
 const entryStatus=m=>tag(O.response[m.state],m.state==='success'?'lime':m.state==='ready'?'sky':'hot')
 const destination=(c,m)=>m.type==='展播'?'media:'+c.id+':'+m.cut:m.type==='上架'?'content:'+c.id:'order:'+c.id+':'+m.doc
 function relayList(c,m,current){
  return row('go:relay:'+c.id+':'+m.id,m.type+'　'+m.no,m.ref+' · '+code(c),entryStatus(m),m===current?'active':'')
 }
 function relayDetail(c,m){
  const k=m.doc
  const first=m.state==='ready',pending=m.state==='unknown',id=c.id+':'+m.id
  const goBack=go(destination(c,m),m.type==='展播'?'展播分镜':m.type==='上架'?'商品页与价格':'原订单 ↗','flat')
  const phase=['待回传','投递','核对','确认']
  const previous=m.attempts.slice().reverse().map(r=>row('proof:'+r.seq,
    ({redo:'重发审核',push:'回传',poll:'按原号查询'}[r.op])+'　'+r.ref,r.note?e(r.note):O.response[r.result],'#'+r.seq)).join('')
  const state=first?0:pending||m.state==='failed'?2:3
  const steps=`<div class="ofRoute">${phase.map((n,i)=>`<span class="${i<state?'past':state===i?'now':''}"><i>${i<state?'✓':P.pad(i+1)}</i>${n}</span>`).join('')}</div>`
  const opener=m.type==='展播'&&O.catalog(c,k)?.cut===m.cut?go('shop:'+c.id+':'+k,'看店铺展播 →','main'):m.type==='上架'&&O.catalog(c,k)&&listing(c,k).mail===m.id?go('shop:'+c.id+':'+k,'试购商品 →','main'):go(destination(c,m),'查看原业务 →','main')
  const body=m.state==='success'?actions(opener,go('todo','下一项待办','flat')):
   m.state==='failed'?form('redo:'+id,area('已确认失败，填写更正说明','note','核对单号与商品版本，按原单重新投递。',2,70)+hint('保留原始单据及历史请求号，仅生成新的模拟投递序号。'),'复核重发'):
    form('reply:'+id,select('模拟平台结果','result',[['success','确认接收'],['unknown','超时，结果未知'],['failed','明确拒绝']], 'success')+
     hint(pending?'结果未明时，只能沿原请求号查询。':'本机生成回执，不连接外部平台。'),pending?'按原号回查':'模拟回传')
  return panel(m.type+'　'+m.no,product(c)+steps+hint(e(m.summary))+body+
   title('处理记录',goBack)+previous+row('proof:'+m.seq,'生成回传单',m.ref,'#'+m.seq),entryStatus(m))
 }
 function relay(){
  const c=selected(),s=U.state,all=mailbox(s),rows=all.filter(r=>!c||r.c===c)
  const target=rows.find(({m})=>m.id===+U.path[2])||rows.find(({m})=>m.state!=='success')||rows[0]
  const todo=rows.filter(x=>x.m.state!=='success'),done=rows.filter(x=>x.m.state==='success')
  const left=panel('未完成　'+todo.length,todo.map(r=>relayList(r.c,r.m,target?.m)).join('')||hint('没有未决请求。'),todo.some(({m})=>m.state==='ready')?btn('queueBatch:'+(c?.id||0),'批量回传','flat'):'')+
   panel('已确认　'+done.length,done.map(r=>relayList(r.c,r.m,target?.m)).join('')||hint('已确认的回执会出现在这里。'))
  const current=target?relayDetail(target.c,target.m):empty('批准上架、发货、撤单或确认退款后才会生成回传单。',go('content'+(c?':'+c.id:''),'去上新','main'))
  return heading('平台回传',c?code(c):'所有渠道　/　仅模拟回执',actions(c?go('relay','所有款批'):'',go('intake:ship','回执导入'),go('tools','专项练习 ↗','flat')))+split(left,current,'equal ofQueue')
 }
 page('relay',relay)
 const relayId=(id,n)=>'relay:'+id+':'+n
 submit('reply',(f,[id,n])=>{
  const m=U.state.cards[id-1].mail[n-1]
  post(m.state==='ready'?'push':'poll',{id:+n,result:f.v('result')},+id,relayId(id,n))
 })
 submit('redo',(f,[id,n])=>post('redo',{id:+n,note:f.v('note')},+id,relayId(id,n)))
 command('queueBatch',([id])=>{
  const rows=mailbox(U.state).filter(r=>(!+id||r.c.id===+id)&&r.m.state==='ready')
  pane('批量确认回传',hint('模拟所有勾选项收到成功回执。结果未明和明确失败的请求不会被包含。')+
   form('batchRelay',rows.map(r=>tick(r.m.type+'　'+r.m.no+'　'+r.m.ref,'m'+r.c.id+'_'+r.m.id,true)).join(''),'检查选中项'),'渠道运营　/　仅待回传')
 })
 submit('batchRelay',f=>{
  const s=U.state,selected=mailbox(s).filter(r=>r.m.state==='ready'&&f.check('m'+r.c.id+'_'+r.m.id))
  P.must(selected.length,'请勾选要模拟的回传。')
  const next=structuredClone(s)
  for(const {c,m} of selected.reverse())O.record(next,O.command(next,c.id,'push',{id:m.id,result:'success'}))
  ask('确认 '+selected.length+' 项模拟回传？',hint('本机模拟确认，不向平台发送任何数据。'),'确认处理',()=>U.accept(next,4,'relay','已完成 '+selected.length+' 项回传。'))
 })
 Object.assign(U,{mailbox,catalogItem,itemPage,poster})
})()
