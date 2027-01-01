(()=>{
 const U=OfficeUI,O=OfficeBook,P=OfficeProduct,B=SeasonBook
 const {one,e,asInt,btn,go,tag,hint,actions,pair,title,panel,heading,select,row,empty,tabs,csv,page,command,step,pane,ask,navigate}=U

 // This view reads receipts, including those taken over from examples.
 // No user identity, completion flag or additional ledger is written.
 const count=x=>x.n+' / '+x.total
 const types=['所有路线','还没做','进行中','已覆盖']
 let report
 // Keep just the evidence rows, not the reconstructed inventories or journals.
 // A rename, change of active book, or different event log gets a new key.
 const evidence=new WeakMap()
 const status=v=>v.n===0?1:v.complete?3:2
 const scope=()=>B.int(asInt(U.path[1]),0,U.bookCount-1)?+U.path[1]:-1
 const mode=()=>B.int(asInt(U.path[2]),0,3)?+U.path[2]:0
 const route=(i,f=mode())=>'checklist:'+(i<0?'all':i)+':'+f
 function inspect(card,s,scene,i,name){
  const {ok,proofs,n,total,next,complete,cue}=card.read(s,scene)
  if(!ok)return null
  const rows=proofs.map(v=>s.rows[v-1]||null)
  return {card,i,name,n,total,rows,complete,next,cue}
 }
 function best(options,card){
  return options.slice().sort((a,b)=>b.n-a.n||Number(b.i===U.branch)-Number(a.i===U.branch)||b.i-a.i)[0]||
    {card,n:0,i:-1,name:'未开始',total:card.steps.length,rows:card.steps.map(()=>null),complete:false,next:card.steps[0]}
 }
 const line=x=>{
  const {card,rows,name,i,complete}=x,key=card.key
  const span=card.steps.map(({what},n)=>{
   const r=rows[n]
   return `<button type="button" class="${r?'passed':''}" data-of="verifyRoute:${key}:${i}:${n}" title="${what}　${r?'#'+r.seq+' · '+O.roles[r.by]:'查看要求'}">
      <i></i><span>${what}</span><small>${r?'#'+r.seq:'—'}</small></button>`
  }).join('')
  return `<div class="ofEvidenceRow">
    <div><b>${card.name}</b><small>${e(name)}</small></div>
    <div class="ofEvidenceRail">${span}</div>
    <div><strong class="${complete?'lime':''}">${count(x)}</strong>
     ${btn('verifyRoute:'+key+':'+i,complete?'查验 ↗':x.n?'续做 ↗':'开始 ↗','flat')}</div></div>`
 }

 // A practice file contains only known sample prefixes. It never includes
 // changes, notes or drafts from the operator's open books.
 const sets=[
  ['仓配与收付',[
   ['parcel',7,'华南包裹滞留，按运单找回并签收。'],
   ['refund',3,'第二轮退款回执未明，核对原号与退件。'],
   ['exchange',3,'跨期换码已补发，继续处理签收与运费。'],
   ['ledger',1,'前一笔已查回，处理剩余回款。']]],
  ['工厂与品控',[
   ['team',2,'采购已经补收，关联凭证后回报。'],
   ['factory',8,'收到的数量有差异，与工厂协商补发。'],
   ['atelier',3,'风衣有待复检的返修件，办完余下扎单。'],
   ['lot',8,'抽检不合格，纠正后核对放行条件。']]],
  ['内容与试卖',[
   ['air',7,'主码试卖已结束，处理顾客提问。'],
   ['talk',2,'质检接到协查，回复检测资料情况。'],
   ['words',1,'已选中标题 B，发布前核对并送审。'],
   ['reel',6,'展播状态未明，按原编号回查。']]],
  ['商品与预算',[
   ['launch',3,'样衣尺寸超差，改稿后再送样。'],
   ['rating',6,'根据胸围目标改版，复测原尺码。'],
   ['discount',2,'原活动审核未过，按底价重新申报。'],
   ['transfer',4,'采购预算已生效，为追单调剂额度。']]]
 ]
 function starter(k){
  const list=sets[k][1]
  const books=list.map(([key,position])=>{
   const {source,origin,boundaries,name}=U.rehearsal(key)
   const run=O.file(source,boundaries[position-1])
   const step=U.training.find(v=>v.key===key).read(O.replay(run),origin)
   P.must(step.ok&&step.n>0&&!step.complete,'请重新选择练习起点。')
   return {name:name+' · 中途接手',scenario:origin,run}
  })
  return {format:'mngata-books-1',books,index:0}
 }
 command('studySet',([index])=>{
  const k=asInt(index)||0,[name,choices]=sets[k]
  const start=choices.map(([key,pos,text])=>{
   const item=U.training.find(v=>v.key===key)
   return row('go:story:'+key+':'+pos,item.name,text,'看起点')
  }).join('')
  pane('接班练习',tabs(sets.map(([v],i)=>[i,v]),k,'studySet')+title(name+'　/　四个起点')+start+
    hint('每题用一个独立的模拟账套。可在本页接手，也能下载 JSON，在另一标签页的「进度与交接」导入。')+
    actions(btn('takeSet:'+k,'接手这组练习','main'),btn('saveSet:'+k,'下载练习包 ↓')),
   '练习材料　/　不含当前账套的个人输入','wide')
 })
 command('saveSet',([k])=>{
  const raw=starter(k)
  Studio.download('曼斯塔-接班-'+sets[k][0]+'.json',JSON.stringify(raw),'application/json')
 })
 command('takeSet',([k])=>{
  const raw=starter(k)
  ask('接手「'+sets[k][0]+'」？',hint((U.fresh()?'将替换当前临时预览。':'现有账套会保留。')+'同一组凭证只接手一次。在「进行中」点续做，选中目标账套即可接着办理。'),'进入实操复盘',()=>{
   U.restoreBundle(raw)
   navigate('checklist:all:2',false,false)
  })
 })
 function drawAll(v){
  report=v
  const filter=mode(),all=v.records.map(({a})=>a)
  const total=B.sum(all.map(a=>a.total)),done=B.sum(all.map(a=>a.n)),closed=all.filter(x=>x.complete).length
  const head=`<div class="ofEvidenceBoard">
   <div><small>步骤有凭证</small><b>${done}<em> / ${total}</em></b></div>
   <div><small>整条有凭证</small><b>${closed}<em> / ${all.length}</em></b></div>
   <div class="ofBookTicks" aria-label="各路线完成比例">${all.map(a=>btn('verifyRoute:'+a.card.key+':'+a.i,`<i style="height:${a.n*100/a.total}%"></i>`,'quiet','aria-label="'+a.card.name+' '+count(a)+'" title="'+a.card.name+' '+count(a)+'"')).join('')}</div>
   </div>`
  const rows=all.filter(t=>!filter||status(t)===filter).map(line).join('')
  return head+(v.missing.length?hint('有 '+v.missing.length+' 个账套未能读取，请回进度页核对。',true):'')+
   panel('',actions(tabs(types.map((s,i)=>[route(v.id,i),s+(i?'　'+all.filter(a=>status(a)===i).length:'')]),route(v.id),'go'),btn('summarySheet','下载核对表 ↓','flat'))+
    (rows||empty('这个范围内没有此类路线。',go(route(v.id,0),'查看所有路线','flat'))))+
    hint('按同一账套核对每条路线。全览取单条路线凭证最齐的账套，同分先选当前。含从示范、带练与导入资料接手的记录。')
 }
 function mount(){
  const bar=one('[data-training-records]'),id=scope(),books=U.archives()
  const records=U.training.map(card=>({card,choices:[]}))
  const missing=[]
  let index=0,frame
  function load(){
   if(!bar.isConnected)return
   const tick=performance.now()
   while(index<books.length){
    const i=index++,book=books[i]
    if(id>=0&&i!==id)continue
    try{
     let scores=evidence.get(book)
     if(!scores){
      const s=U.readBranch(i,U.inspectReceipt)
      scores=records.map(r=>inspect(r.card,s,book.scenario,i,book.name))
      evidence.set(book,scores)
     }
     records.forEach((r,k)=>{if(scores[k])r.choices.push(scores[k])})
    }catch{missing.push(i)}
    if(index<books.length&&performance.now()-tick>10){
     bar.textContent='正在复核已办凭证　'+index+' / '+books.length
     frame=requestAnimationFrame(load);return
    }
   }
   records.forEach(r=>r.a=best(r.choices,r.card))
   bar.innerHTML=drawAll({id,records,missing})
  }
  one('[name=verifyOffice]').addEventListener('change',evt=>navigate(route(+evt.target.value,0)))
  load()
  return ()=>{cancelAnimationFrame(frame);report=null}
 }
 page('checklist',()=>{
  const choices=[[-1,'全部账套'],...U.archives().map((a,i)=>[i,(a.current?'当前 · ':'')+a.name])]
  return heading('实操复盘','按实操路线查验交接记录',actions(select('范围','verifyOffice',choices,scope()),btn('studySet','接班练习','main'),go('trails','实操路线'),go('progress','备份 ↗','flat')))+
    '<div data-training-records>正在核对凭证…</div>'
 },mount)
 function entry(key,i){
  const v=report?.records.find(r=>r.card.key===key)
  P.must(v,'请先打开实操复盘。')
  return {x:v.choices.find(a=>a.i===i)||v.a,others:v.choices.filter(a=>a.i!==i&&a.n)}
 }
 command('verifyRoute',([key,i,n])=>{
  const {x,others}=entry(key,+i),{card,rows,name}=x
  const proof=card.steps.map((s,k)=>{
   const r=rows[k]
   return `<div class="${+n===k?'ofEvidenceFocus':''}">${r?
    row('proofIn:'+key+':'+x.i+':'+k,s.what+'　/　'+e(r.label),O.role(r.by)+'　D'+r.day+'　'+e(r.detail),tag('#'+r.seq,'lime')):
    x.cue&&k===rows.findIndex(r=>!r)?pair(tag(e(x.cue.what),'lime'),e(x.cue.how)):pair(s.what,e(s.how))}</div>`
  }).join('')
  const other=others.length?title('其他账套')+others.map(v=>row('verifyRoute:'+key+':'+v.i,e(v.name),v.complete?'已覆盖':'还有 '+(v.total-v.n)+' 步',count(v))).join(''):''
  pane(card.title,pair(e(name),count(x))+proof+
   actions(btn('verifyNext:'+key+':'+x.i,x.n?(x.complete?'查看路线 →':x.cue?e(x.cue.what)+' →':'继续办理 →'):'开始练习 →','main'),go('story:'+key,'看示范 ↗','flat'))+other,'实操复盘　/　'+card.name,'wide')
  if(n!=null)one('.ofEvidenceFocus')?.scrollIntoView({block:'nearest'})
 })
 function openRecord(x,run){
  if(x.i===U.branch||x.i<0)return run()
  ask('打开「'+e(x.name)+'」？',hint('切换后可查看原始记录和后续办理入口。当前账套保留。'),'切换账套',()=>{U.restore(x.i);run()})
 }
 command('proofIn',([key,i,n])=>{
  const {x}=entry(key,+i)
  openRecord(x,()=>{navigate('trails:'+key);step('proof',[x.rows[+n].seq])})
 })
 command('verifyNext',([key,i])=>{
  const {x}=entry(key,+i)
  openRecord(x,()=>{
   navigate('trails:'+key)
   if(x.n&&!x.complete)step('follow',[key])
  })
 })
 command('summarySheet',()=>csv('实操复盘-按凭证',[
   ['实操路线','步骤','核对账套','凭证号','营业日','经办岗','记录或待办要求','含接手资料'],
   ...report.records.flatMap(v=>v.a.card.steps.map((item,k)=>{
    const {card,rows,name}=v.a,r=rows[k]
    return [card.name,item.what,name,r?'#'+r.seq:'未覆盖',r?.day??'',r?O.roles[r.by]:'',r?r.label+'　'+r.detail:item.how,'是']
   }))]))
})()
