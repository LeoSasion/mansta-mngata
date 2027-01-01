(()=>{
 const U=OfficeUI,O=OfficeBook,D=OfficeData,P=OfficeProduct,B=SeasonBook,A=OfficeArt
 const {one,all,money,sizes,e,asInt,btn,go,tag,ico,hint,actions,values,split,title,panel,grid,heading,input,number,fee,select,area,vec,table,form,row,empty,code,product,listProducts,tabs,read,set,csv,formBox,page,command,submit,watch,toast,pane,ask,post,selected}=U

 // Shared actions are deliberately narrow. A value from the address bar
 // can select a record, never submit one.
 const {shapes,necks,fronts,colors,fabrics,patterns,fields,axes,limits,tolerance,checkNames}=P
 const codes=['新建款式','原版加色','原色追单','改版开发']
 const modeFields={shape:shapes,neck:necks,front:fronts,fabric:fabrics.map(r=>r[0]),pattern:patterns,tone:colors.map(r=>r[0])}
 function noStyle(msg='先建立第一款，才有可交接的业务。'){
  return panel('',empty(msg,actions(go('new','建款','main'),go('scenario','接手已有业务'))))
 }
 const gradeRows=d=>sizes.map((name,i)=>[name,...P.grade(d,i),d.lots[i]])
 const sizeTable=d=>table(['码',...fields,'件数'],gradeRows(d),'matrix')
 const specLabel=d=>[colors[d.tone][0],shapes[d.shape],necks[d.neck],fronts[d.front],fabrics[d.fabric][0],patterns[d.pattern]].join(' · ')
 const shot=(c,measures=true,back=false,sz=1)=>`<div class="ofTech">${A.drawing(c.d,back,measures,sz,code(c))}</div>`
 const trail=(c,ops=[],limit=5)=>{
  const s=U.state,rs=s.rows.filter(r=>r.id===c.id&&(!ops.length||ops.includes(r.op))).slice(-limit).reverse()
  return rs.map(r=>row('proof:'+r.seq,e(r.label),'D'+r.day+'　'+O.staff[r.by]+'　'+e(r.detail),'#'+r.seq)).join('')
 }
 const head=(c,zone,action='',all=U.state.cards)=>{
  const stage=D.status(c)
  return heading(e(c.d.name)+'　'+tag(stage,'lime'),code(c)+'　/　'+D.branch(c)+'　V'+c.rev,
   actions(all.length>1||!all.includes(c)&&all.length?listProducts(zone,all.includes(c)?all:[c,...all],c,'款批'):'',action,btn('linked:'+c.id,'关联业务 '+ico('next'))))
 }
 const linkList=(c,areas)=>{
  const list=[
   ['chain','一款全景',true],['design','款式与封样',true],['revision','封样变更',c.sealed||c.retired],['supply','委托生产',c.sealed],['supplier','工厂协同',c.purchase],['coach','本款带练',true],['plan','排产与报工',c.purchase],
   ['stock','分仓库存',c.production||c.stage==='inbound'],['trace','批次追溯',c.production],['content','上新素材',c.sealed],['media','分镜短片',OfficeMedia.approved(c)],['promo','渠道活动',c.production],
   ['shop','店铺试购',c.listings.some((v,i)=>O.catalog(c,i))],['orders','渠道订单',c.production],
   ['ship','仓配拣货',c.production],['consult','售前咨询',c.leads.length],['service','售后与留言',c.refs.length],['voice','评价与改版',c.production?.orders.some(OfficeVoice.eligible)],['relay','平台回传',c.mail.length],
   ['cash','收付核验',c.production],['books','结账复盘',c.production],['analysis','经营推演',c.sealed],['log','追溯凭证',true]
  ]
  return list.filter(([k,,ok])=>ok&&(!areas||areas.includes(k))).map(([k,label])=>go(k+':'+c.id,label+' ↗',k===U.path[0]?'chosen':'')).join('')
 }
 command('linked',([id])=>{
  const s=U.state,c=s.cards[id-1]
  const todo=U.pendingTasks(s).filter(t=>t.id===c.id)
  const jobs=s.jobs.filter(j=>j.card===c.id&&OfficeRouting.active(j))
  const past=s.notes.filter(v=>v.card===c.id&&!v.seen)
  pane('关联业务',product(c)+values([['计划',P.qty(c)+' 件'],['承诺','D'+c.d.due],['当前',D.status(c)]])+
   grid(linkList(c))+title('跟办与留言',btn('memo:'+id,'留交接消息 ↗','flat'))+
   jobs.map(j=>row('job:'+j.seq,'#'+j.seq+' '+e(j.note),O.role(j.to)+'　D'+j.due)).join('')+
   past.map(v=>row('note:'+v.seq,e(v.note),O.staff[v.by]+' → '+O.staff[v.to])).join('')+
   title('待办事项',tag(todo.length))+todo.map(t=>row('go:'+t.to,e(t.title),e(t.detail),O.roles[t.who])).join('')+trail(c,[],2),code(c)+'　/　V'+c.rev)
 })
 const reasons={
  remake:['完成返样','校正衣长、核对扣件定位后重新送样。'],
  adjust:['调整首件','复核工艺单和模板，重新定位并重做首件。'],
  unseal:['退回版房','需要重新确认样衣的尺寸与工艺。'],
  replan:['退回重编','调整配码、预算或目标价后重新封样。'],
  reject:['退回采购','请重新比价并确认交期。']
 }
 command('reason',([op,id])=>{
  const c=U.state.cards[id-1],[name,note]=reasons[op]
  pane(name,product(c)+form('reason:'+op+':'+id,area('处理说明','why',note,3,100),name),O.role(O.signature(op)[0])+'　/　'+code(c))
 })
 submit('reason',(f,[op,id])=>post(op,{reason:f.v('why')},+id,s=>D.link(s.cards[id-1])))
 const continueCard=id=>s=>D.link(s.cards[id-1])
 const rootHint=(c,other='')=>panel('当前进度',product(c)+hint(D.status(c)+'　/　请交给'+O.roles[D.card(c)[1]]+'继续。')+actions(go(D.link(c),D.card(c)[2]+' →','main'),other))
 const selectRight=(list)=>list.find(c=>c.id===Number(U.path[1]))||list[0]
 Object.assign(U,{noStyle,sizeTable,specLabel,shot,trail,head,linkList,continueCard,rootHint,selectRight})
 function styles(){
  const s=U.state
  const toolbar=actions(go('tryout','新品回验'),go('revision','封样变更'),go('log','历史凭证','flat'),btn('intentExamples',ico('spark')+'一句话建款'),go('new',ico('plus')+'新建款式','main'))
  return heading('款式档案','设计版房　/　'+s.cards.length+' 个款批',toolbar)+
   (s.cards.length?form('findStyle',grid(input('按款号、颜色或款名查找','q','','search','placeholder="例如 烟蓝"')+
    select('状态','stage',['全部进度','开发中','备料与生产','已入库','已结账'],0)+select('排列','order',['最近办理','新款优先','按交期','同款归组'],0),3)+
    '<div class="ofStyleShelf"></div>','','styles'):noStyle())
 }
 function tile(c){
  const d=c.d,p=c.production,q=c.purchase||P.quote(d,0)
  return `<article class="ofTile">
   <button class="ofCover" type="button" data-of="go:design:${c.id}" style="--shade:${colors[d.tone][2]}">
    ${tag(D.branch(c)+'　V'+c.rev)}<small>${code(c)}</small>
    <span class="ofCoverFront">${A.drawing(d)}</span>
    <span class="ofCoverBack">${A.drawing(d,true)}</span>
    <span class="ofTone"><i></i>${colors[d.tone][0]}</span>
   </button>
   <div>${title(go('design:'+c.id,e(d.name),'name'),tag(D.status(c),p?.closed?'':'lime'))}
    ${values([['计划',P.qty(c)+' 件'],p?['可售',B.sum(OfficeQuality.available(c))+' 件']:['交期','D'+d.due],[c.purchase?'单件':'预估',money(q.unit)]])}
    ${actions(go(D.link(c),D.card(c)[2]+ico('next'),'flat'),c.sealed&&!c.retired?btn('derive:'+c.id,'派生款批','flat'):btn('linked:'+c.id,'关联业务','flat'))}
   </div></article>`
 }
 page('styles',styles)
 watch('styles',(f,h)=>{
  const s=U.state,needle=f.v('q').toLowerCase()
  const arr=s.cards.filter(c=>{
   const stage=!c.sealed?1:c.production?c.production.closed?4:3:2
   return (!f.n('stage')||stage===f.n('stage'))&&[c.d.name,code(c),specLabel(c.d)].join(' ').toLowerCase().includes(needle)
  })
  arr.sort([(a,b)=>b.updated-a.updated,(a,b)=>b.id-a.id,(a,b)=>a.d.due-b.d.due,(a,b)=>a.d.code.localeCompare(b.d.code)||a.id-b.id][f.n('order')])
  const result=one('.ofStyleShelf',h)
  result.innerHTML=arr.length?arr.map(tile).join(''):empty('没找到这款。',go('new','建立新款','main'))
 })
 submit('findStyle',()=>one('.ofStyleShelf .ofCover')?.click())
 command('derive',([id])=>{
  const c=U.state.cards[id-1]
  if(c.retired)return U.navigate('revision:'+c.id)
  P.must(c.sealed)
  pane('延续这款',product(c)+hint('新批次保留来源。原单的库存、素材、应收和审批不受影响。')+
   row('go:new:'+id+':2','原色追单','沿用封样，直接核量、选厂。')+row('go:new:'+id+':1','增加配色','版型不变，换色后重新打样。')+
   row('go:new:'+id+':3','改版开发','独立版号，重做样衣并审核。')+row('go:new:'+id+':0','另建新款','借用现款参数，更换款号。'),code(c))
 })
 const editorInfo=()=>{
  const s=U.state,source=selected(),editing=U.path[2]==='edit'&&source
  const mode=editing?source.mode:source&&['1','2','3'].includes(U.path[2])?+U.path[2]:0
  const parent=mode?editing?s.cards[source.parent-1]:source:null
  const fixed=mode===2||mode===1||!!(editing&&s.cards.some(c=>c.parent===source.id))
  const toneLock=fixed&&(mode!==1||editing)
  const feedback=!editing&&mode===3&&/^v[0-9]+$/.test(U.path[3])?OfficeVoice.get(parent,+U.path[3].slice(1)):null
  const ref=feedback?.fix?.stage==='proposed'?feedback:null
  const base=source?structuredClone(source.d):P.baseDesign(0,P.nextCode(s),s.day)
  if(!editing){
   if(!mode)base.code=P.nextCode(s)
   base.due=s.day+8
   if(mode===1){
    const taken=s.cards.filter(c=>c.d.code===source.d.code&&c.rev===source.rev).map(c=>c.d.tone)
    base.tone=colors.findIndex((a,j)=>!taken.includes(j))
    if(base.tone<0)base.tone=source.d.tone
   }
   if(ref)base[P.axes[ref.fix.field]]=ref.fix.goal
   else if(mode===3)base.length+=base.length<128?1:-1
   if(mode===2&&U.path[3]){
    const lots=U.path[3].split('-').map(asInt)
    if(P.vector(lots,240)&&B.int(B.sum(lots),6,480))base.lots=lots
   }
  }
  return {s,mode,source,editing,fixed,toneLock,parent,base,ref,id:editing?source.id:s.cards.length+1,key:':pattern:'+s.day+':'+U.where()+':'+s.rows.length}
 }
 const chip=(n,x,active,label)=>`<button type="button" class="ofChip" data-of="choose:${n}:${x}" aria-pressed="${active}">${label}</button>`
 const colSel=(d,lock)=>`<div class="ofChoices ofColors">${colors.map(([name,key,hex],i)=>lock&&i!==d.tone?'':chip('tone',i,i===d.tone,'<i style="background:'+hex+'"></i>'+name)).join('')}</div>`
 const baseSel=(d,lock)=>`<div class="ofChoices ofFit">${shapes.map((n,i)=>lock&&d.shape!==i?'':chip('shape',i,d.shape===i,A.drawing(P.baseDesign(i))+'<b>'+n+'</b>')).join('')}</div>`
 const putDraft=(ctx,host)=>U.cache(ctx.key,JSON.stringify(Object.fromEntries(new FormData(host))))
 const storeFields=d=>({...Object.fromEntries(['code','name',...axes,...Object.keys(modeFields)].map(k=>[k,d[k]])),
   price:d.price/100,floor:d.floor/100,budget:d.budget/100,due:d.due,...Object.fromEntries(d.lots.map((n,i)=>['lot'+i,n]))})
 U.designFields=storeFields
 const readArt=f=>({name:f.v('name'),code:f.v('code').toUpperCase(),
  ...Object.fromEntries([...axes,...Object.keys(modeFields)].map(n=>[n,f.n(n)])),price:f.amount('price'),floor:f.amount('floor'),budget:f.amount('budget'),due:f.n('due'),lots:f.vec('lot')})
 function newStyle(){
  const ctx=editorInfo(),{parent,source,base:d,mode,editing,fixed,toneLock,key}=ctx
  if(editing&&source.stage!=='draft')return rootHint(source)
  if(mode&&!parent?.sealed)return noStyle('需先封样。')
  const retired=parent?.retired?parent:editing&&source.retired?source:null
  if(retired)return heading('核对现行封样')+panel('旧版已停用',product(retired)+
   hint(OfficeRevision.superseded(retired))+actions(go('design:'+retired.retired.to,'查看现行样衣 →','main'),go('revision:'+retired.id,'变更依据')))
  const desc=editing?'修订 R'+source.edition:codes[mode]
  const ref=editorInfo().ref
  const info=ref?'评价改版　/　'+OfficeVoice.detail(ref.fix)+'　·　'+sizes[ref.sku]+' 码回验':mode?'来源　'+code(parent)+'　/　V'+parent.rev:'商品企划　/　新款'
  const design=panel('版型与配色',baseSel(d,fixed)+colSel(d,toneLock)+`<input name="shape" type="hidden" value="${d.shape}"><input name="tone" type="hidden" value="${d.tone}">`+
   grid(input('款号','code',d.code,'',(mode||editing?'readonly ':'')+'maxlength="11"')+input('款名','name',d.name,'',(fixed?'readonly ':'')+'maxlength="16"'))+
   grid(['neck','front','fabric','pattern'].map((k,i)=>select(['领型','门襟','面料','工艺'][i],k,modeFields[k].map((v,i)=>[i,v]).filter(([n])=>!fixed||d[k]===n),d[k])).join(''))+
   title('M 码基准 · cm')+grid(axes.map((k,i)=>number(fields[i],k,d[k],fixed?'readonly':'maxlength="3"')).join(''),4),
   tag(fixed?'沿用原版':'参数可调',fixed?'':'sky'))
  const plan=panel('计划配码',vec('lot',d.lots)+grid(fee('建议零售价','price',d.price)+fee('最低到手价','floor',d.floor)+fee('委托预算','budget',d.budget)+number('交付日 · D','due',d.due))+
   hint('单码不超过 240 件，整批 6 至 480 件。建议零售价和底价均按单件计。'))
  const footer=`<div class="ofFixedSubmit"><button type="button" class="ofThumbPeek" data-of="previewTech" aria-label="放大技术图"></button><span class="ofEditInfo" aria-live="polite"></span><button type="submit" class="ofBtn main">${editing?'保存修订':'建立款档'}　→</button></div>`
  const view=`<div class="ofSticky"><div class="ofTechFrame">
   <div class="ofView"></div><div class="ofSampleTools">${tabs([[0,'正面'],[1,'背面']],0,'face')+tabs(sizes.map((k,i)=>[i,k]),1,'fit')}</div>
   <input type="hidden" name="face" value="0"><input type="hidden" name="fit" value="1">
   </div><div class="ofPricePeek"></div></div>`
  return heading(desc,info,actions(go(source?'design:'+source.id:'styles','返回档案','flat'),U.load(key)?btn('recoverDraft','恢复暂存'):'',btn('saveDraft',ico('save')+'暂存')))+
    form('design',`<div class="ofSplit ofEditor"><div class="ofStack">${design+plan}</div><div>${view}</div></div>`+footer,'','design')
 }
 page('new',newStyle)
 command('saveDraft',()=>{
  P.must(putDraft(editorInfo(),formBox()),'当前浏览器无法暂存。')
  toast('已暂存。再次打开此建款页，可在本笔业务内恢复。')
  const btnSave=one('[data-of=saveDraft]')
  if(!one('[data-of=recoverDraft]'))btnSave.insertAdjacentHTML('beforebegin',btn('recoverDraft','恢复暂存'))
 })
 command('recoverDraft',()=>{
  const {key}=editorInfo()
  ask('恢复建款草稿？',hint('会替换页面内尚未提交的参数。'),'恢复',()=>{set(formBox(),JSON.parse(U.load(key)));toast('已恢复草稿。')})
 })
 function resetLook(f,m){
  const d=P.baseDesign(m)
  set(f,Object.fromEntries(['name','shape','neck','front','fabric','pattern',...axes,'price','floor'].map(k=>[k,storeFields(d)[k]])))
 }
 command('choose',([field,value])=>field==='shape'?resetLook(formBox(),+value):set(formBox(),{[field]:+value}))
 for(const key of ['face','fit'])command(key,([value])=>set(formBox(),{[key]:value}))
 function drawPreview(f,h){
  const d=readArt(f),ctx=editorInfo()
  const {s}=ctx
  for(const el of all('[data-of^="choose:"],[data-of^="face:"],[data-of^="fit:"]',h)){
   const [name,v]=el.dataset.of.split(':').slice(-2)
   el.setAttribute('aria-pressed',String(f.v(name)===v))
  }
  const drawOK=axes.every((key,i)=>B.int(d[key],...limits[i]))&&Object.keys(modeFields).every(k=>B.int(d[k],0,modeFields[k].length-1))
  const trial=one('.ofView',h),cost=one('.ofPricePeek',h),status=one('.ofEditInfo',h)
  const side=f.n('face')===1,sz=B.int(f.n('fit'),0,3)?f.n('fit'):1
  if(drawOK)trial.innerHTML=A.drawing(d,side,true,sz,e(d.code.slice(0,12)))
  if(drawOK)one('.ofThumbPeek',h).innerHTML=A.drawing(d,side,false,sz)
  try{
   P.validate(d,s.day);O.checkName(d)
   const quotes=P.suppliers.map((_,v)=>P.quote(d,v)).sort((a,b)=>a.total-b.total),q=quotes.find(r=>!r.risk)||quotes[0]
   cost.innerHTML=panel('估算 · '+q.vendor.name,values([['每件',money(q.unit)],['整批',money(q.total)],['预算余量',money(d.budget-q.total),q.total>d.budget?'warm':'lime']])+
    hint(q.risk?'当前方案尚无匹配工厂。'+q.risk:'已含单耗、工费和取整差额。'+q.vendor.days+' 天备料。',!!q.risk)+sizeTable(d),tag(B.sum(d.lots)+' 件','sky'))+U.fabricMemory(d)
   status.className='ofEditInfo'
   status.textContent='共 '+B.sum(d.lots)+' 件　·　'+colors[d.tone][0]+'　/　预计 '+money(q.total)
  }catch(err){
   cost.innerHTML=hint(e(err.message),true);status.textContent=err.message;status.className='ofEditInfo warm'
  }
 }
 command('previewTech',()=>{
  const f=read(formBox()),d=readArt(f)
  P.validate(d,U.state.day);O.checkName(d)
  pane('款式示意图',shot({d,id:editorInfo().id},true,f.n('face')===1,f.n('fit'))+hint(specLabel(d))+sizeTable(d),e(d.name))
 })
 watch('design',drawPreview)
 submit('design',f=>{
  const {s,mode,editing,id,parent,ref}=editorInfo(),design=readArt(f)
  if(ref){
   const next=O.perform(s,[O.command(s,id,'create',{design,parent:parent.id,mode})])
   O.record(next,O.command(next,parent.id,'adopt',{id:ref.id,target:id}))
   return U.accept(next,0,'design:'+id,'已关联原单，请按 '+sizes[ref.sku]+' 码送样。')
  }
  post(editing?'edit':'create',editing?{design}:{design,parent:parent?.id||0,mode},id,'design:'+id)
 })
 function dimensions(c){
  const d=c.d
  return values([['批量',P.qty(c)+' 件'],['交期','D'+d.due],['预算',money(d.budget)]])+hint(specLabel(d))+
   sizeTable(d)+values([['建议价',money(d.price)],['底价',money(d.floor)]])
 }
 function actionBox(c){
  if(c.retired&&!c.purchase)return panel('旧版留档',hint('已停止新开工单。原版样衣、实测和修改历史保留。'))
  let line='',area='design'
  const id=c.id,t=c.stage,m=c.measurements.at(-1)
  const result=m?hint('实测 '+sizes[m.size]+'　'+m.actual.join(' / ')+' cm　·　'+(m.errors.join(' · ')||'合格'),!!m.errors.length):''
  const task=(act,name)=>btn(act+':'+id,name+' →','main')
  if(t==='draft')line=hint('样版 R'+c.edition+'　/　检查尺寸、工艺与首单数量后送版。')+actions(task('sample','送样核对'),go('new:'+id+':edit','修改款档'))
  else if(t==='sample')line=hint('按任一计划生产的尺码量取四个部位，检查外观工艺。')+task('measure','开始量样')
  else if(t==='revise')line=result+task('reason:remake','登记返修')
  else if(t==='proof')line=result+actions(OfficeTrial.pending(c)?go('tryout:'+id,'试穿回验 →','main'):task('seal','确认封样'),btn('reason:unseal:'+id,'退回版房'))
  else{
   const [target,who,to]=D.card(c)
   area=target
   line=hint((c.mode===2?'沿用原样':'样版已锁定')+'　/　下一步交给'+O.roles[who])+actions(go(target+':'+id,to+' →','main'),target!=='content'?go('content:'+id,'上新素材'):go('supply:'+id,'委托记录'))
  }
  return panel(P.stages[t],line,tag(area==='design'?'R'+c.edition:'V'+c.rev,'lime'))
 }
 function designDetail(){
  const s=U.state,c=selected()||s.cards.at(-1)
  if(!c)return noStyle()
  const kids=s.cards.filter(y=>y.d.code===c.d.code)
  const t=c.measurements.map((m,i)=>row('measureDoc:'+c.id+':'+i,(m.first?'首件':'样衣')+'　'+sizes[m.size]+' 码','D'+m.day+'　R'+m.edition+'　'+(m.errors.join(' · ')||'实测合格'),tag(m.errors.length?'待改进':'通过',m.errors.length?'hot':'lime'))).reverse().join('')
  const family=kids.length>1?panel('同款追溯',kids.map(other=>row('go:design:'+other.id,product(other),D.branch(other)+' · '+P.qty(other)+' 件',c.id===other.id?tag('本批','lime'):D.status(other))).join('')):''
  const card=panel('放码表 · cm',dimensions(c),btn('specCsv:'+c.id,'导出规格 ↓','flat'))
  const compare=c.history.length?panel('样版修订',c.history.map((d,i)=>row('diff:'+c.id+':'+i,'R'+(i+1)+' → R'+(i+2),e(d.name)+'　'+B.sum(d.lots)+' 件','查看变化')).reverse().join('')):''
  const view=`<div class="ofTechFrame">
    <div class="ofView" data-card="${c.id}" data-face="0" data-fit="1">${A.drawing(c.d,false,true,1,code(c))}</div>
    <div class="ofSampleTools">${tabs([[0,'正面'],[1,'背面']],0,'orient')+tabs(sizes.map((k,i)=>[i,k]),1,'aSize')}</div>
   </div>`
  return head(c,'design',go('styles','全部款式','flat')+(OfficeTrial.candidates(s,c).length?go('tryout:'+c.id,'新品回验'):''))+
   split(view+actions(btn('tech:'+c.id,ico('save')+'技术图 SVG'),c.sealed&&!c.retired?btn('derive:'+c.id,ico('plus')+'加色、改版或追单'):'',c.sealed?go('analysis:'+c.id,'追单试算 ↗','flat'):'',btn('memo:'+c.id,'交接留言','flat'))+
    panel('办理记录',trail(c,[],4),go('log:'+c.id,'所有凭证 ↗','flat')),
    U.revisionLink(c)+U.fixCard(c)+actionBox(c)+card+(t?panel('实测记录',t):'')+compare+family)
 }
 page('design',designDetail)
 for(const [action,attr] of [['orient','face'],['aSize','fit']])command(action,([v])=>{
  const el=one('.ofView'),c=U.state.cards[el.dataset.card-1]
  el.dataset[attr]=v
  el.innerHTML=A.drawing(c.d,el.dataset.face==='1',true,+el.dataset.fit,code(c))
  for(const k of all('[data-of^="'+action+':"]'))k.setAttribute('aria-pressed',String(k.dataset.of===action+':'+v))
 })
 command('tech',([id])=>{
  const el=one('.ofView'),c=U.state.cards[id-1],side=el.dataset.face==='1',size=+el.dataset.fit
  const svg=A.drawing(c.d,side,true,size,code(c)).replace('><defs>', '><rect width="100%" height="100%" fill="#0b1f32"/><defs>')
  Studio.download(code(c)+'-'+sizes[size]+'-'+(side?'背':'正')+'-示意图.svg',svg,'image/svg+xml')
 })
 command('specCsv',([id])=>{
  const c=U.state.cards[id-1]
  csv(code(c)+'-工艺单',[['款号','名称','版本','版次','封样','工艺'],[code(c),c.d.name,c.rev,c.edition,c.sealed?'已封':'待审',specLabel(c.d)],['SKU','码',...fields.map(k=>k+' cm'),'件数'],...gradeRows(c.d).map((r,i)=>[P.sku(c,i),...r]),['','公差',...tolerance]])
 })
 command('diff',([id,k])=>{
  const c=U.state.cards[id-1],left=c.history[k],right=c.history[+k+1]||c.d
  const keys=['name',...axes,...Object.keys(modeFields),'lots','price','floor','budget','due']
  const names=['名称',...fields,'版型','领型','门襟','面料','工艺','颜色','配码','建议价','底价','预算','交期']
  const value=(d,k)=>modeFields[k]?modeFields[k][d[k]]:k==='lots'?B.mix(d.lots):['price','floor','budget'].includes(k)?money(d[k]):e(d[k])
  pane('样版修订 R'+(+k+2),grid(shot({d:left,id:+id},false)+shot({d:right,id:+id},false))+
   table(['字段','R'+(+k+1),'R'+(+k+2)],keys.flatMap((n,j)=>B.same(left[n],right[n])?[]:[[names[j],value(left,n),value(right,n)]])),code(c),'wide')
 })
 command('sample',([id])=>post('sample',{},+id,'design:'+id))
 command('seal',([id])=>{
  const c=U.state.cards[id-1]
  ask('封样 V'+c.rev+'？',hint(e(c.d.name)+'　'+specLabel(c.d))+
   hint('确认后才可提报生产和制作上新内容。采购签发前可退回重编。'),'封样并比价',()=>post('seal',{},+id,'supply:'+id))
 })
 function inspection(m,d){
  return table(['部位','标准','公差','实测','偏差'],P.grade(d,m.size).map((v,i)=>{
   const dif=m.actual[i]-v
   return [fields[i],v,'±'+tolerance[i],m.actual[i],tag((dif>0?'+':'')+dif,Math.abs(dif)>tolerance[i]?'hot':'lime')]
  }))+hint(checkNames[m.visual]+'　/　'+(m.errors.join(' · ')||'实测通过'),!!m.errors.length)
 }
 command('measureDoc',([id,i])=>{
  const c=U.state.cards[id-1],m=c.measurements[i],d=c.history[m.edition-1]||c.d
  pane(m.first?'首件复核':'样衣实测',shot({d,id:+id},true,false,m.size)+inspection(m,d),code(c)+'　/　R'+m.edition+'　/　D'+m.day)
 })
 function sampleForm([id]){
  const c=U.state.cards[id-1],d=c.d,first=c.stage==='first',active=sizes.map((n,i)=>[i,n]).filter(([i])=>d.lots[i]),size=(!first?OfficeTrial.current(c)?.sku??OfficeVoice.source(U.state,c)?.sku:null)??(d.lots[1]?1:active[0][0])
  pane(first?'首件确认':'样衣实测',
   form('measure:'+id+':'+(first?'first':'measure'),`<div class="ofTape" data-sample="${id}"></div>`+
   grid(select('实测尺码','size',active,size)+select('外观','visual',checkNames,0))+
   grid(P.grade(d,size).map((n,i)=>number(fields[i]+' cm','actual'+i,n)).join(''),4)+
   actions(btn('fillMeasure:ok','按标准填入'),btn('fillMeasure:bad','模拟袖长超差','warn'))+'<div class="ofTolerance"></div>','登记实测结果','measure'),
   code(c)+'　/　R'+c.edition)
 }
 command('measure',sampleForm)
 const observed=f=>({size:f.n('size'),actual:f.vec('actual'),visual:f.n('visual')})
 function fillMeasure(bad=false){
  const h=formBox(),f=read(h),c=U.state.cards[one('.ofTape',h).dataset.sample-1]
  const data=Object.fromEntries(P.grade(c.d,f.n('size')).map((v,i)=>['actual'+i,v]))
  if(bad)data.actual3+=3
  set(h,{...data,visual:0})
 }
 command('fillMeasure',([v])=>fillMeasure(v==='bad'))
 watch('measure',(f,h)=>{
  const el=one('.ofTape',h),c=U.state.cards[el.dataset.sample-1],m=observed(f),host=one('.ofTolerance',h)
  if(el.dataset.size!==String(m.size)){
   const was=el.dataset.size
   el.innerHTML=A.drawing(c.d,false,true,m.size,code(c))
   el.dataset.size=m.size
   if(was!==undefined)return fillMeasure()
  }
  try{
   m.errors=P.issue(c.d,m.size,m.actual,m.visual)
   host.innerHTML=inspection(m,c.d)
   one('button[type=submit]',h).textContent=m.errors.length?c.stage==='first'?'登记异常并停线':'登记异常并退修':c.stage==='first'?'首件通过，开始生产':OfficeTrial.current(c)?'实测通过，去试穿':'实测通过，送封样'
  }catch(err){host.innerHTML=hint(e(err.message),true)}
 })
 submit('measure',(f,[id,op])=>post(op,observed(f),+id,continueCard(+id)))
})()
