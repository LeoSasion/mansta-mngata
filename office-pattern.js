// Pattern handover. The original sample and all related documents stay addressable.
;(()=>{
 const U=OfficeUI,R=OfficeRevision,P=OfficeProduct,D=OfficeData
 const {e,btn,go,row,panel,heading,hint,title,actions,tag,table,split,select,area,number,form,money,pane,product,sizes,post}=U
 const name=x=>!x?.review?'核对中':x.review.pass?'已切换':'已退回'
 const signed=x=>!!x?.review?.pass
 const ack=(x,k)=>x.checks[k]
 const anchor=(s,c)=>c?.retired?R.record(s,c.retired.seq):c?.mode===3?R.latest(s,c):R.all(s).findLast(x=>x.source===c?.id)
 const pinned=c=>U.state.cards[c.parent-1]
 const applies=x=>x.mode?'在制品入库前逐件核对旧版标签':'已签批次按原版独立履约'
 const preface=x=>'原版库存、已签委托和顾客订单保留。原版未采购的草稿归档，新开工单使用新封样。'+applies(x)+'。'
 const proof=n=>btn('proof:'+n,'凭证 #'+n,'flat')
 const old=x=>U.state.cards[x.source-1]
 const next=x=>U.state.cards[x.target-1]
 U.revisionLink=c=>{
  const x=anchor(U.state,c)
  if(!x&&c.mode!==3)return ''
  return row('go:'+(x?R.route(x):'revision:'+c.id),x?R.ref(x)+' · '+name(x):'封样变更评估',
   x?'V'+old(x).rev+' → V'+next(x).rev+'　'+applies(x):'查看旧款物料、在制、库存与渠道影响',c.retired?'旧版':'查看')
 }
 const format=(v,k)=>{
  const [a,b,c]=v
  return [money(a)+' 委托 · '+b+' 笔待审','待报 '+a+' · 已裁待完工或返修 '+b+' · 已完工 '+c,
   '在仓 '+a+' · 其中锁定 '+b+' · 调拨在途 '+c,'有主图资料 '+a+' 批 · '+b+' 个在售渠道批次',
   '履约中 '+a+' 单 · 待处理售后 '+b+' 单'][k]
 }
 function comparison(c,size){
  const p=pinned(c),a=P.grade(p.d,size),b=P.grade(c.d,size)
  const figure=(v,label)=>'<div class="ovSample">'+OfficeArt.drawing(v.d,false,false,size)+go('design:'+v.id,label+'　V'+v.rev+' ↗','flat')+'</div>'
  return figure(p,'原版')+'<div class="ovMeasure">'+P.fields.map((k,i)=>{
   const gap=b[i]-a[i],value=gap?(gap>0?'+':'')+gap:'—'
   return '<div class="'+(gap?'change':'')+'"><span>'+k+'</span><b>'+a[i]+' → '+b[i]+'</b><small>'+value+'</small></div>'
  }).join('')+'</div>'+figure(c,'新版')
 }
 function model(c,v){
  const p=pinned(c),f=OfficeVoice.source(U.state,c)
  const rows=v.material.rows.map((r,i)=>{
   const other=v.replacement.rows[i],change=r.name!==other.name||r.count!==other.count
   return [r.name+(r.name!==other.name?' → '+other.name:''),P.qtyLabel(r.count,i),P.qtyLabel(other.count,i),change?tag('变更','lime'):'沿用']
  })
  return panel('封样对照 · cm','<div class="ovCompare">'+comparison(c,1)+'</div>'+
   hint(U.specLabel(p.d)===U.specLabel(c.d)?'工艺不变　'+U.specLabel(c.d):U.specLabel(p.d)+'　→　'+U.specLabel(c.d))+
   (f?row('go:voice:'+p.id+':'+f.id,'顾客反馈　'+sizes[f.sku]+' 码',e(f.note),f.fix?.stage==='verified'?'实物已回验':'待回验'):'')+
   '<details class="ovBom"><summary>按新版 '+P.qty(c)+' 件配码对比用量</summary>'+table(['物料','原版','新版','处理'],rows)+hint('仅比较同一批量和尺码配比下的理论用量，已签采购保持原值。')+'</details>',
   U.tabs(sizes.map((k,i)=>[i,k]),1,'ovSize:'+c.id))
 }
 U.command('ovSize',([id,i])=>{
  U.one('.ovCompare').innerHTML=comparison(U.state.cards[id-1],+i)
  U.all('[data-of^="ovSize:"]').forEach(el=>el.setAttribute('aria-pressed',String(el.dataset.of==='ovSize:'+id+':'+i)))
 })
 function details(c,x,v){
  return v.old.map((item,i)=>{
   const m=v.summary[i],check=item.retired?.seq===x?.seq&&R.waiting(item),isDue=check&&item.stage==='inbound'
   const info=item.production?'实物 '+m.stock+'　锁定 '+m.locked+'　调拨 '+m.transfer+' 件':item.purchase?
    '待报 '+m.wait+'　已裁待完工或返修 '+m.cut+'　已完工 '+m.done:'未采购 · '+(item.retired?'已留档':'切版后归档')
   const dest=item.production?'stock:'+item.id:item.stage==='quote'?'supply:'+item.id:item.purchase?'plan:'+item.id:'design:'+item.id
   return '<div class="ovOld">'+row('go:'+dest,product(item),info,D.status(item))+
    actions(item.production?go('trace:'+item.id,'批次追溯','flat'):'',item.production?go('content:'+item.id,'旧版资料','flat'):'',
     item.room?go('floor:'+item.id,'扎单 ↗','flat'):'',isDue?btn('ovLegacy:'+item.id,'核对旧版标签 →','main'):
     check?tag('入库前待复核','warm'):item.retired?.checked?proof(item.retired.checked):'')+'</div>'
  }).join('')
 }
 function allocate(c,x,v){
  if(!x)return title('五岗影响')+R.groups.map(([role,,op,desc],i)=>row('ovView:'+c.id+':'+i,role+' · '+desc,format(v.values[i],i),'核查')).join('')
  const closed=!!x.review
  return '<div class="ovLine">'+R.groups.map(([role,,op,desc],i)=>{
   const a=ack(x,i),status=closed?(a?'已核对':'未办理'):v.checks[i]
   const text=closed&&a?a.value:v.values[i]
   return row('ovView:'+c.id+':'+i+':'+x.seq,role+'　/　'+desc,format(text,i),tag(status,status==='已核对'?'lime':status==='需重核'?'hot':'sky'),status==='已核对'?'ok':status==='需重核'?'again':'')
  }).join('')+'</div>'
 }
 const destinations=['supply','plan','stock','content','service']
 U.command('ovView',([id,i,n])=>{
  const k=+i,s=U.state,c=s.cards[id-1],x=R.record(s,+n),[role,,,detail]=R.groups[k],v=R.status(s,c,x)
  const a=x&&ack(x,k),can=x&&!x.review&&v.checks[k]!=='已核对'&&(k||!v.blockers.length)
  const notes=[
   '核对面辅料差异、未签采购与原供应商的交货承诺。',
   '按已签工单区分未报、已裁和已完工数量。旧版不套用新版纸样。',
   '按款批核对旧版标签、仓位和调拨。两版即使同码也应独立出入库。',
   '订单、主图、尺码表与详情页按货物实际版号匹配。新版需另行审核上架。',
   '已售订单引用原版实测。建议换码时先确认顾客手中的版本和尺码。'
  ][k]
  const docs=v.old.map(item=>{
   const target=[item.sealed,item.purchase,item.production,item.sealed,item.refs.length][k]?destinations[k]:'design'
   return row('go:'+target+':'+item.id,product(item),D.status(item),'原单')
  }).join('')
  const check=can?form('ovSign:'+id+':'+i+':'+n,area(role+'核对记录','note','',3,120),'确认本岗核对'):!k&&v.blockers.length?hint(v.blocked,true):''
  pane(detail,hint(notes)+title('当前　'+format(v.values[k],k))+
   (a?hint('上次确认　'+e(a.note)) +proof(a.seq):'')+check+docs,role+'　/　'+(x?R.ref(x):'影响预览'))
 })
 U.submit('ovSign',(f,[id,k,n])=>post(R.groups[+k][2],{change:+n,note:f.v('note')},+id))
 U.command('ovLegacy',([id])=>{
  const c=U.state.cards[id-1],x=R.record(U.state,c.retired.seq)
  pane('旧版版签复核',product(c)+hint('按原封样 V'+c.rev+' 分开标识，整批 '+P.qty(c)+' 件。若标签不一致，先核查再入库。')+
   form('ovLegacy:'+id+':'+x.seq,number('实际核对件数','qty','')+area('核对依据','note','',2,120),'确认整批标签'),R.ref(x))
 })
 U.submit('ovLegacy',(f,[id,n])=>post('checkLegacy',{change:+n,qty:f.n('qty'),note:f.v('note')},+id,'stock:'+id))
 function decide(c,v,x){
  const intro=x?hint('版房　'+e(x.note))+hint(preface(x))+proof(x.seq):''
  if(x?.review)return panel('切版记录',intro+hint('主管　'+e(x.review.note))+actions(proof(x.review.seq),signed(x)?
   go('design:'+c.id,'查看生效封样 →','main'):go('revision:'+c.id+':new','重新拟单','main')),tag(name(x),'lime'))
  if(!x){
   const error=R.ready(U.state,c)
   return panel('版房发起变更',error?hint(e(error),true)+go('design:'+c.id,'查看原单'):
    hint('切换后，新批次使用新版纸样。旧版库存和已签委托独立履约，未采购的旧版草稿留档。')+
    form('ovStart:'+c.id,select('原版在制品','mode',[[1,'入库前逐件核对版签'],[0,'按原标识履约']],1)+area('变更原因与交接要求','note','',3,120),'提交五岗核对 →'))
  }
  return panel('主管签发',intro+(v.blocked?hint(e(v.blocked),true):'')+
   actions(v.can?btn('ovJudge:'+x.seq+':1','签发并切换 →','main'):hint('还需 '+v.checks.filter(k=>k!=='已核对').length+' 岗核对'),btn('ovJudge:'+x.seq+':0','退回版房','flat')))
 }
 U.command('ovJudge',([seq,pass])=>{
  const x=R.record(U.state,+seq)
  pane(+pass?'签发变更':'退回版房',hint(+pass?preface(x):'本次变更不生效，原版继续使用。')+
   form('ovJudge:'+seq+':'+pass,area('主管意见','note','',3,120),+pass?'确认切换至 V'+next(x).rev:'确认退回'),R.ref(x))
 })
 U.submit('ovJudge',(f,[seq,pass])=>{
  const x=R.record(U.state,+seq)
  post('signPattern',{change:x.seq,pass:!!+pass,note:f.v('note')},x.target,R.route(x))
 })
 U.submit('ovStart',(f,[id])=>post('openPattern',{mode:f.n('mode'),note:f.v('note')},+id,s=>R.route(R.all(s).at(-1))))
 U.page('revision',()=>{
  const s=U.state,src=U.selected(),active=R.pending(s)[0],k=U.path[2],doc=R.record(s,+k)
  const requested=src?anchor(s,src):active||R.all(s).at(-1)
  const x=doc||(k==='new'&&requested?.review&&!requested.review.pass?null:requested)
  const c=x?next(x):src?.mode===3?src:!src?s.cards.findLast(v=>v.mode===3):null
  U.showBatch(c)
  const top=heading('封样变更',c?c.d.code+'　/　V'+pinned(c).rev+' → V'+c.rev:'设计版房',actions(go('styles','款式档案'),go('voice','评价改版'),go('revision','全部变更','flat')))
  const drafts=s.cards.filter(v=>v.mode===3&&!R.latest(s,v)&&v!==c)
  const links=R.all(s).slice().reverse().filter(v=>v!==x).map(v=>row('go:'+R.route(v),R.ref(v)+'　'+v.code,'V'+old(v).rev+' → V'+next(v).rev,name(v))).join('')+
   drafts.map(v=>row('go:revision:'+v.id,product(v),'V'+v.rev,v.sealed?'待评估':'打样中')).join('')
  const index=links?panel('其余改版与变更记录',links):''
  if(!c){
   const pool=src?[src]:s.cards.filter(v=>v.sealed&&!v.retired)
   const demo=U.fresh()?btn('newScene:pattern','体验封样变更','main'):'<a target="_blank" rel="noopener" class="ofBtn main" href="#office/start/pattern">新页体验封样变更 ↗</a>'
   return top+index+panel('选择旧版，派生新样',hint('从样衣开始，封样后核对原版库存、采购、在制和客户订单。')+
    pool.map(v=>row('go:'+(v.sealed?'new:'+v.id+':3':'design:'+v.id),product(v),D.status(v),v.sealed?'改版':'查看')).join(''),demo)
  }
  const v=R.status(s,c,x)
  return top+split(model(c,v)+panel('原版款批 · 实时',details(c,x,v)),panel(x?R.ref(x)+'　/　五岗核对':'影响范围',allocate(c,x,v),x?tag(name(x),'lime'):'')+decide(c,v,x),'equal')+index
 })
})()
