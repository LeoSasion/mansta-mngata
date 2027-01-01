// Reconcile recorded media exposure with original orders, returns and cash.
;(()=>{
 const U=OfficeUI,M=OfficeAttribution,B=SeasonBook,O=OfficeBook
 const {e,go,tag,btn,actions,title,values,grid,row,hint,empty,heading,split,panel,select,area,tick,number,form,post,pane,money}=U
 const current=()=>U.selected()||U.state.cards.find(c=>c.production)
 const days=()=>M.windows.find(d=>d===+U.path[2])||7
 const show=c=>M.report(U.state,c,days())
 const story=()=>U.fresh()?btn('newScene:creative','对照两版投放','main'):'<a href="#office/start/creative" target="_blank" rel="noopener" class="ofBtn">新页对照两版投放 ↗</a>'
 const label=x=>'D'+x.from+' · 素材 #'+x.art+(x.clip?' / 短片 #'+x.clip:'')
 const audience=x=>B.stores[x.store][0]+' / '+M.segments[x.segment]
 const pct=v=>(v*100).toFixed(2)+'%'
 const caption=(c,x)=>c.proofs.find(v=>v.seq===x.art)?.art.tagline||'上架版本'
 function cover(c,x){
  const n=c.proofs.findIndex(v=>v.seq===x.art),p=c.proofs[n]
  if(!p)return ''
  return '<button type="button" class="otaCover" data-of="artDoc:'+c.id+':'+(n+1)+'" aria-label="查看素材 #'+x.art+' 原稿">'+
   OfficeArt.poster({...c,d:p.design||c.d},p.art)+'</button>'
 }
 const selectRows=r=>{
  const b=r.rows.find(v=>v.x.seq===+U.path[3])||r.rows[0]
  const a=r.rows.find(v=>v!==b&&v.x.seq===+U.path[4])||r.rows.find(v=>v!==b&&v.x.store===b.x.store&&v.x.segment===b.x.segment)||r.rows.find(v=>v!==b)
  return [a,b]
 }
 function bars(c,a,b){
  const delta=M.compare(a,b)
  const head=(r,k)=>'<div>'+cover(c,r.x)+'<div><small>'+k+'　'+label(r.x)+'</small><b>'+e(caption(c,r.x))+'</b><span>'+audience(r.x)+' · '+r.state+'</span></div></div>'
  const data=[
   ['曝光',v=>v.x.views],['点击率',v=>v.ctr,pct],['签收件数',v=>v.facts.units],['已退件数',v=>v.facts.returned],
   ['已结贡献',v=>v.amounts.units?v.amounts.gain:null,money],['千次曝光贡献',v=>v.per,money]
  ]
  const lines=data.map(([name,value,fmt=U.fmt])=>{
   const pair=[value(a),value(b)],max=Math.max(1e-6,...pair.map(v=>Math.abs(v||0)))
   const side=v=>'<div class="otaBar'+(v<0?' loss':'')+'" style="--span:'+Math.abs(v||0)*100/max+'%"><b>'+(v==null?'—':fmt(v))+'</b></div>'
   return '<div class="otaLine">'+side(pair[0])+'<span>'+name+'</span>'+side(pair[1])+'</div>'
  }).join('')
  const phrase=typeof delta==='string'?delta:'B 相比 A，点击率'+(Math.abs(delta.ctr)<1e-9?'持平':(delta.ctr>0?'高 ':'低 ')+(Math.abs(delta.ctr)*100).toFixed(2)+' 个百分点')+
    '，每千次曝光的已结贡献'+(!delta.per?'持平':(delta.per>0?'多 ':'少 ')+money(Math.abs(delta.per)))+'。'
  const pick=(v,k)=>btn('otDetail:'+v.x.seq,'查 '+k+' · '+v.items.length+' 笔来源单 ↗','flat')
  return '<div class="otaChart"><div class="otaHeads">'+head(a,'A')+head(b,'B')+'</div>'+lines+
   '<div class="otaChoices">'+pick(a,'A')+pick(b,'B')+'</div><div class="otaVerdict">'+phrase+'</div></div>'+
   hint('每行按两组中较大的绝对值绘制。订单已扣除投放和退换费用。两组来自不同记录，差异也可能来自日期、价格或客群构成。')
 }
 const summary=r=>values([['模拟曝光',U.fmt(r.x.views)],['点击',U.fmt(r.x.clicks)+' · '+pct(r.ctr)],['签收 / 已退',r.facts.units+' / '+r.facts.returned+' 件'],['已结投放费',r.amounts.units?money(r.amounts.ads):'—'],['销售贡献',r.amounts.units?money(r.amounts.gain):'待结算'],['实际收付净额',money(r.received)]])
 function facts(c,r){
  const x=r.x
  return title(label(x),tag(r.state,r.ready?'lime':'warm'))+hint(e(caption(c,x))+' · '+audience(x))+summary(r)+
   (r.missed?hint(r.missed+' 张来源单已改撤。原关联保留备查，当前比较暂停。',true):'')+
   title(M.ref(x)+' · '+r.items.length+' 笔有效来源单',btn('proof:'+x.seq,'核凭证','flat'))+hint(e(x.note))+
   r.items.map(({o,src,state})=>{
    const back=o.returns.map(a=>B.reasons[a.reason]+' × '+a.qty).join('、')
    return row('go:cause:'+c.id+':'+o.id,O.refOf(c,o.id)+' · '+B.mix(o.items),state+(back?' · '+back:''),src.posted?money(src.amounts.gain):'待结算')
   }).join('')+actions(btn('proof:'+x.art,'原素材 #'+x.art,'flat'),go('research:'+c.id,'标题试验'),go('content:'+c.id,'修订上新稿 →','main'),btn('otUndo:'+x.seq,'撤回投放记录','warn'))
 }
 U.page('traffic',()=>{
  const s=U.state,c=current(),cards=s.cards.filter(c=>c.production)
  if(!c?.production)return heading('素材复盘')+empty('请选择已有订单的款批。',actions(go('orders','渠道订单'),story()))
  const r=show(c),[a,b]=selectRows(r)
  const top=heading('素材复盘',U.code(c)+'　/　D'+s.day+'　/　模拟投放记录',actions(U.listProducts('traffic',cards,c),go('cause:'+c.id+':media','查上架版本'),r.rows.length?btn('otCsv','导出对照 ↓'):''))
  const controls=title('签收后观察期',U.tabs(M.windows.map(d=>[d,d+' 天']),days(),'otDay'))
  const main=a&&b?bars(c,a,b):b?facts(c,b):empty('只有上架版本，还不能判断顾客从哪次投放进店。',actions(r.available.length?btn('otLog','补录来源','main'):'',story()))
  const log=r.rows.map(v=>row('otDetail:'+v.x.seq,label(v.x)+' · '+M.ref(v.x),audience(v.x)+' · '+v.items.length+' 单',v.ready?money(v.per)+' / 千次':v.state)).join('')
  const archived=M.all(c).filter(v=>v.undo).map(v=>row('proof:'+v.undo.seq,M.ref(v)+' · 已撤回',e(v.undo.note),'#'+v.undo.seq)).join('')
  const choose=a&&r.rows.length>2?btn('otPair','选择对照组'):''
  const entries=panel('投放来源',log+(archived?'<details class="ofDetails"><summary>撤回记录</summary>'+archived+'</details>':'')+
    hint('每个营业日、渠道和素材版本共用一份曝光汇总。仅匹配有独立来源记录的订单。')+actions(choose,U.scenario!=='creative'&&b?story():''),r.available.length?btn('otLog','登记曝光'):'')
  const unlinked=r.other.length?panel('未确认来源 · '+r.other.length+' 单',r.other.map(({o,r})=>row('go:order:'+c.id+':'+o.id,r.ref+' · 素材 #'+r.link.art,B.stores[o.store][0]+'　'+B.mix(o.items),'原单')).join('')+hint('这些单据仍参与经营结算。核清来源后可先撤回旧记录，再重新登记。')):''
  return top+split(panel('',controls+main+hint('观察期按最后一包签收日计算。未满期、售后在办、来源变更或尚未结算时，暂不比较千次曝光贡献。')),entries+unlinked)
 })
 U.command('otDay',([v])=>{
  const c=current(),[a,b]=selectRows(show(c))
  U.navigate(M.route(c,b?.x,+v)+(a?':'+a.x.seq:''))
 })
 U.command('otPair',()=>{
  const c=current(),r=show(c),[a,b]=selectRows(r),options=r.rows.map(v=>[v.x.seq,label(v.x)+' / '+audience(v.x)])
  pane('选择对照组',form('otPair',select('A 组','a',options,a.x.seq)+select('B 组','b',options,b.x.seq),'对照'))
 })
 U.submit('otPair',f=>{
  OfficeProduct.must(f.n('a')!==f.n('b'),'请选择两条不同记录。')
  U.navigate('traffic:'+current().id+':'+days()+':'+f.n('b')+':'+f.n('a'))
 })
 U.command('otDetail',([id])=>{
  const c=current(),r=show(c).rows.find(v=>v.x.seq===+id)
  pane('查投放与原单',facts(c,r),M.ref(r.x))
 })
 U.command('otUndo',([id])=>pane('撤回 '+M.ref({seq:+id}),form('otUndo:'+id,hint('由主管保留原凭证并解除投放关联，订单、退款及收付不变。')+area('更正原因','note','',2,120),'确认撤回')))
 U.submit('otUndo',(f,[id])=>post('undoTraffic',{receipt:+id,note:f.v('note')},current().id,M.route(current(),null,days())))
 U.command('otLog',()=>pane('登记模拟曝光',show(current()).available.map(v=>row('otBatch:'+v.anchor,'D'+v.day+' · '+B.stores[v.store][0]+' · 素材 #'+v.art,e(caption(current(),v)),v.rows.length+' 单')).join('')))
 U.command('otBatch',([id])=>{
  const c=current(),v=show(c).available.find(v=>v.anchor===+id)
  const choices=v.rows.map(({r,o,seq})=>tick(r.ref+' · '+B.mix(o.items),'link'+seq)).join('')
  pane('登记曝光与订单',form('otSave:'+v.anchor,
   select('共同客群','segment',M.segments,0)+grid(number('曝光次数','views','')+number('点击次数','clicks',''))+
   title('有来源证据的订单')+hint('只勾选确认来自本次投放的模拟订单。未勾选的订单会留在未确认列表。')+
   '<div class="otaChecks">'+choices+'</div>'+area('来源核对依据','note','',2,120),'登记来源'),
   'D'+v.day+' · '+B.stores[v.store][0]+' · 素材 #'+v.art)
 })
 U.submit('otSave',(f,[id])=>{
  const c=current(),g=show(c).available.find(v=>v.anchor===+id)
  const orders=g.rows.filter(v=>f.check('link'+v.seq)).map(v=>v.seq)
  post('logTraffic',{anchor:+id,segment:f.n('segment'),views:f.n('views'),clicks:f.n('clicks'),orders,note:f.v('note')},c.id,M.route(c,null,days()))
 })
 U.command('otCsv',()=>{
  const c=current(),r=show(c)
  U.csv('素材复盘',[['款批','来源','投放日','素材','人群','渠道','曝光','点击','观察天数','进度','订单数','签收件','已退件','已结投放费元','已结贡献元','千次曝光贡献元','收付净额元','订单号'],
   ...r.rows.map(({x,state,items,facts,amounts,per,received})=>[U.code(c),M.ref(x),x.from,x.art,M.segments[x.segment],B.stores[x.store][0],x.views,x.clicks,r.days,state,items.length,facts.units,facts.returned,amounts.units?amounts.ads/100:'',amounts.units?amounts.gain/100:'',per==null?'':per/100,received/100,items.map(v=>v.r.ref).join(' / ')]),
   ...r.other.map(({o,r:v})=>[U.code(c),'未确认','',v.link.art,'',B.stores[o.store][0],'','',r.days,'未归入投放','','','','','','','',v.ref])])
 })
})()
