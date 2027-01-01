(()=>{
 const U=OfficeUI,O=OfficeBook,P=OfficeProduct,B=SeasonBook
 const {one,sizes,e,btn,go,tag,ico,hint,actions,values,split,panel,grid,heading,label,input,number,select,area,tick,table,form,row,empty,code,product,listProducts,csv,matrix,page,command,submit,watch,pane,ask,small,post,navigate,selected}=U
 const {noStyle}=U

 const W=OfficeWorkshop,F=OfficeWaybill,route=(c,n)=>'floor:'+c.id+(n!=null?':'+n:'')
 const lot=()=>selected()||U.state.cards.find(c=>W.eligible(c)||c.room)||U.state.cards.find(c=>c.purchase)||U.state.cards[0]
 const bars=(c,room)=>{
  const total=P.qty(c),units=room.ties.filter(t=>t.no)
  const map=(k,n)=>`<span><i class="d${k}"></i>${sizes[k]}　${n}</span>`
  return `<div class="ofTieMap">
    <div class="ofTieSpans">
     ${room.previous?`<i class="old" style="flex:${room.previous}" title="前序已报 ${room.previous} 件"></i>`:''}
     ${units.map(t=>`<i class="d${t.sku}" style="flex:${t.qty}" title="${t.serial} · ${W.label(t)}"></i>`).join('')}
    </div><div class="ofCutKey">${c.d.lots.map((n,i)=>map(i,n)).join('')}${room.previous?`<span><i class="old"></i>已报 ${room.previous} / ${total}</span>`:''}</div></div>`
 }
 function diagram(c,t){
  const [length,chest,shoulder,sleeve]=P.grade(c.d,t.sku)
  const paths=[
   ['M32 56L68 41Q77 64 103 67V219H13L19 112Q40 105 32 56Z',55,137,'前片'],
   ['M128 68Q151 66 162 41L195 56Q187 105 211 112L216 219H128Z',167,137,'前片'],
   ['M255 56L293 39Q317 58 342 39L377 56Q370 109 397 118L410 219H226L235 118Q264 109 255 56Z',318,137,'后片'],
   ['M438 69Q456 8 499 66L492 218H433Z',465,139,'袖'],
   ['M519 66Q562 8 580 69L585 218H526Z',553,139,'袖'],
   ['M227 15Q305 2 409 15L406 31Q303 20 230 31Z',317,21,'']
  ]
  const fill=P.colors[c.d.tone][2]
  return `<div class="ofCutBoard"><div><b>${P.sku(c,t.sku)}</b><span>MNGATA　/　${P.pad(t.no)}　× ${t.qty}</span></div>
  <svg viewBox="0 0 600 241" role="img" aria-label="前后片、袖与领的工艺示意，非生产纸样">
   ${paths.map(([d,x,y,n])=>`<path d="${d}" stroke="#bfe7ff" stroke-width="1.2" fill="${fill}" fill-opacity=".23"/>
    ${n?`<path d="M${x} 69v132m-5 -7l5 7 5-7" stroke="#b7e7ff" stroke-dasharray="5 4" stroke-opacity=".56" stroke-width="1.2" fill="none"/>
     <text x="${x}" y="${y}" fill="#f4faff" text-anchor="middle" font-size="17" font-weight="600">${n}</text>`:''}`).join('')}
   <path d="M8 231H592M8 226v10m584-10v10" stroke="#9ccadb" stroke-width="1.2" fill="none"/>
  </svg><div><span>裁片示意　/　非生产纸样</span><span>${P.qtyLabel(t.amount,0)} 面料</span></div></div>
  ${values([['衣长',length+' cm'],['胸围',chest+' cm'],['肩宽',shoulder+' cm'],['袖长',sleeve+' cm']])}`
 }
 function early(c){
  if(c.stage!=='sew')return panel('',empty('首件通过且有待报数量后，可按扎管理生产。',go('plan:'+c.id,'查看工单 →','main')))
  const content=grid(number('每扎上限 · 件','limit',12)+select('裁剪顺序','order',W.orders,0))+
   area('分扎说明','note','按尺码分扎，同一扎不跨班。',2,100)+'<div class="ofTicketPlan"></div>'+
   tick('确认配码与排期，剩余数量改按扎报工','agree')
  return split(panel('裁剪计划',product(c)+form('splitLot:'+c.id,content,'签发扎单 →','splitLot')),
   panel('工票预览','<div class="ofCutFirst"></div>',tag('试排')))
 }
 watch('splitLot',(f,h)=>{
  const c=lot(),result=one('.ofTicketPlan',h),example=one('.ofCutFirst')
  try{
   const proposed=W.split(U.state,c,f.n('limit'),f.n('order')),units=proposed.ties.filter(t=>t.no)
   result.innerHTML=bars(c,proposed)+values([['合计',units.length+' 扎'],['待报',P.qty(c)-proposed.previous+' 件'],['转入返修',c.repair+' 件']])+
    (proposed.previous?hint('前序报工只记录总数。本次按所选顺序模拟分配原有尺码，返修件单列。',true):'')+
    matrix([['总配码',c.d.lots],['前序已报',proposed.prior],['本次分扎',c.d.lots.map((q,i)=>q-proposed.prior[i])]])
   example.innerHTML=diagram(c,units[0])+table(['班次','工票','尺码','件数','面料'],units.map(t=>['D'+t.day,P.pad(t.no),sizes[t.sku],t.qty,P.qtyLabel(t.amount,0)]))
  }catch(err){result.innerHTML=hint(e(err.message),true);example.innerHTML=''}
 })
 submit('splitLot',(f,[id])=>{
  P.must(f.check('agree'),'请确认配码和排期，再切换报工方式。')
  post('splitLot',{limit:f.n('limit'),order:f.n('order'),note:f.v('note')},+id,route(lot(),1))
 })
 function badge(t){
  return tag(W.status(t),t.repair?'hot':t.done?'lime':t.opened?'sky':'')
 }
 const preview=t=>t.no?'D'+t.day+'　/　'+t.serial:'前序工单累计待修'
 function consoleBox(c,t){
  const id=c.id,k=id+':'+t.no
  const sources=t.parts.map(r=>{
   const test=c.bolts?.find(b=>b.arrival===r.seq)
   return row('proof:'+r.seq,r.roll+(test?' · '+test.dye:''),'本扎面料 '+P.qtyLabel(r.use,0),'#'+r.seq)
  }).join('')
  let tools=''
  if(t.repair)tools=form('inspectTie:'+k,grid(number('复检 · 件','qty',t.repair)+number('仍需返修','failed',0))+
   area('复检结论','note','对照封样检查缝份和线迹。',2,100),'提交复检')
  else if(!t.opened)tools=t.day>U.state.day?actions(btn('day','推进到 D'+t.day+' 后开工','main')):
    form('openTie:'+k,select('领扎组别','team',W.teams,(t.no-1)%3),'领扎开工 →')
  else if(!t.done)tools=U.outside(c,t)+(OfficeMaking.waiting(t)?'':form('finishTie:'+k,grid(number('不良 · 件','bad',0)+select('返修原因','issue',W.issues,0)),'确认整扎报工 →'))
  else tools=empty('本扎已合格。',W.active(c)!==t&&W.eligible(c)?go(route(c,W.active(c).no),'下一扎 →'):go((c.stage==='inbound'||c.production?'stock:':'plan:')+c.id,'查看进度 →'))
  return panel(W.label(t),hint(preview(t))+
   (t.no?diagram(c,t):hint('来自切换为扎单模式前的未结清返修件。只做复检，不计新增产量。'))+
   (t.repair?hint((t.issue?W.issues[t.issue]+'　':'')+'本扎待修 '+t.repair+' 件',true):'')+tools+
   actions(t.no?btn('tieDoc:'+k,'工票与条码 ↗','flat'):'',t.team!=null?tag(W.teams[t.team]):'',t.parts.length?go('making:'+id+':cloth','查看用料','flat'):'',
    t.no&&t.opened?go('remnant:'+id+':tie:'+t.no,'实耗与余布 →','flat'):'')+sources+
   t.history.map(n=>row('proof:'+n,e(U.state.rows[n-1].label),e(U.state.rows[n-1].detail),'#'+n)).join(''),badge(t))
 }
 const get=(id,no)=>{const c=U.state.cards[id-1];return [c,W.get(c,+no)]}
 submit('openTie',(f,[id,no])=>post('openTie',{no:+no,team:f.n('team')},+id))
 submit('finishTie',(f,[id,no])=>post('finishTie',{no:+no,bad:f.n('bad'),issue:f.n('issue')},+id))
 submit('inspectTie',(f,[id,no])=>post('inspectTie',{no:+no,qty:f.n('qty'),failed:f.n('failed'),note:f.v('note')},+id))
 function labelArt(c,t){
  const {bar,text,hr}=F
  return `<svg class="ofWaySheet" viewBox="0 0 800 1100" width="800" height="1100" role="img" aria-label="模拟扎单 ${t.serial}" xmlns="http://www.w3.org/2000/svg">
   <rect width="800" height="1100" fill="white"/>
   <g font-family="Arial, Microsoft YaHei, sans-serif" fill="#081625">
    ${text(40,63,34,'裁剪工票　/　D'+t.day,true)}${text(760,65,26,'曼斯塔 × MNGATA',true,true)}
    ${hr(85)}<g fill="black" shape-rendering="crispEdges">${bar(t.serial)}</g>
    <text x="400" y="271" text-anchor="middle" font-family="Consolas,monospace" font-size="32" font-weight="700" letter-spacing="6">${t.serial}</text>
    ${hr(300)}${text(40,370,39,P.sku(c,t.sku),true)}${text(760,370,36,P.pad(t.no)+' 扎',false,true)}
    ${text(40,430,26,c.d.name+' · '+P.colors[c.d.tone][0])}
    ${hr(480)}${text(40,600,88,sizes[t.sku]+'　× '+t.qty,true)}${text(760,580,38,W.status(t),true,true)}
    ${text(40,665,29,P.lines[c.plan.line][1]+'　/　'+(W.teams[t.team]||'待领扎'))}
    ${hr(704)}
    ${c.purchase.rows.map((r,i)=>text(40,766+i*52,28,r.name)+text(760,766+i*52,28,P.qtyLabel(t.qty*c.purchase.use[t.sku][i],i),true,true)).join('')}
    ${hr(956)}${text(40,1022,27,'仅供本机演练　/　请以工作台实时状态为准')}
   </g></svg>`
 }
 command('tieDoc',([id,no])=>{
  const [c,t]=get(id,no)
  pane('裁剪工票',actions(btn('tiePNG:'+id+':'+no,ico('save')+' 保存工票 PNG','main'),btn('tieScan','识别另一张'))+labelArt(c,t),t.serial+'　/　模拟扎单')
 })
 command('tiePNG',([id,no])=>{const [c,t]=get(id,no);return F.exportPNG(labelArt(c,t),t.serial)})
 command('tieScan',()=>pane('工票识别',form('tieScan',
  input('手动输入扎号','code','','','placeholder="BW-002-0001"')+
   label('或选择完整工票','<input type="file" name="label" accept="image/png">')+
   hint('按当前账套中的扎号查回原单，请核对款号、班次。仅在本机解读图片。'),'查找扎单 →')))
 submit('tieScan',async(f,_,host)=>{
  const file=f.field('label').files[0],serial=file?await F.decode(file,'BW'):f.v('code').toUpperCase()
  if(!host.isConnected)return
  P.must(/^BW-\d{3}-\d{4}$/.test(serial),'请填写完整扎号或选择工票图片。')
  const c=U.state.cards.find(x=>x.room?.ties.some(t=>t.serial===serial))
  P.must(c,'本账套中没有该工票。')
  navigate(route(c,c.room.ties.find(t=>t.serial===serial).no))
 })
 command('tiesCSV',([id])=>{
  const c=U.state.cards[id-1]
  csv('扎单-'+code(c),[['款批','扎号','尺码','数量','组别','排期','状态','待修','初次不良','面料单号','用量 cm'],...c.room.ties.map(t=>
   [code(c),t.serial||'前序转入',sizes[t.sku]||'',t.qty,W.teams[t.team]||'',t.day?'D'+t.day:'',W.status(t),t.repair,t.bad??'',t.parts.map(v=>v.roll).join('/'),t.amount||''])])
 })
 const sewable=c=>W.working(c).filter(t=>!OfficeMaking.waiting(t))
 function production(c){
  const r=c.room,id=c.id,working=sewable(c),ready=W.ready(U.state,c)
  const current=W.get(c,+U.path[2])||W.active(c)
  const groups=[['待开工',r.ties.filter(t=>!t.opened)],['在制',working],['外发待清',OfficeMaking.open(c)],['返修',W.repairs(c)],['已合格',r.ties.filter(t=>t.done&&!t.repair)]]
  const summary=panel('',`<div class="ofFloorHead">${product(c)}${actions(btn('proof:'+r.seq,'分扎依据 ↗','flat'),btn('tiesCSV:'+id,'工票清单 ↓','flat'))}</div>`+
   bars(c,r)+values([['合格',P.packed(c)-c.repair+' 件','lime'],['待修',c.repair+' 件',c.repair?'warm':''],['未报',P.qty(c)-P.packed(c)+' 件'],['今日可领',ready.length+' 扎']]))
  const scheduled=groups[0][1][0]?.day
  const next=scheduled>U.state.day&&!working.length?btn('day','下个班次 D'+scheduled+' →','main'):''
  const controls=actions(ready.length?btn('wholeTie:openTie:'+id,'领今日 '+ready.length+' 扎'):'',working.length?btn('wholeTie:finishTie:'+id,'在制 '+working.length+' 扎报工'):'',next,
   c.stage==='inbound'||c.production?go('stock:'+id,c.production?'仓库记录 →':'验收入库 →','main'):'')
  const stack=groups.map(([name,arr])=>arr.length?`<div class="ofTieGroup"><div>${name}<small>${arr.length}</small></div><div>${arr.map(t=>btn('go:'+route(c,t.no),
   `<b>${t.no?P.pad(t.no)+'　'+sizes[t.sku]:'前序转入'}</b><small>${t.repair?'待修 '+t.repair+' 件':'D'+t.day+' · '+t.qty+' 件'}</small>`,'ofTieTag','aria-pressed="'+(t===current)+'"')).join('')}</div></div>`:'').join('')
  return summary+`<div class="ofFloorSplit"><div>${panel('车间看板',controls+stack,btn('tieScan','工票识别 ↗','flat'))}</div><div class="ofTieConsole">${consoleBox(c,current)}</div></div>`
 }
 command('wholeTie',([op,id])=>{
  const c=U.state.cards[id-1],s=U.state,opening=op==='openTie',items=opening?W.ready(s,c):sewable(c)
  P.must(items.length,'暂无可办理的扎单。')
  const next=structuredClone(s)
  for(const t of items)O.record(next,O.command(next,c.id,op,opening?{no:t.no,team:(t.no-1)%3}:{no:t.no,bad:0,issue:0}))
  ask(opening?'领取全部到期扎单？':'确认这些扎单都合格？',
   hint(opening?'按扎号依次分配到三个缝制组。':'将全部在制工票按合格报工。如有异常请先逐扎登记不良。')+
   values([['扎单',items.length+' 扎'],['数量',B.sum(items.map(t=>t.qty))+' 件']])+
   hint(items.slice(0,9).map(t=>t.serial).join('　')+(items.length>9?'　…':'')),opening?'确认领扎':'全部合格报工',()=>U.accept(next,10,route(c)))
 })
 page('floor',()=>{
  const c=lot()
  if(!c)return noStyle()
  return heading('从裁片到成衣',code(c)+'　/　车间扎单',
   actions(listProducts('floor',U.state.cards.filter(v=>v.purchase||v===c),c),go('plan:'+c.id,'生产排程 ↗')))+(c.room?production(c):early(c))
 },()=>{
  if(U.path[2]==='cut'&&U.fresh()&&lot()){
   const preview=one('.ofMain form[data-live="splitLot"]')
   U.viewParams(lot().id)
   if(preview)U.set(preview,{limit:8,order:2})
  }
  if(small()&&lot()?.room&&U.path[2]!=null)one('.ofTieConsole')?.scrollIntoView({block:'start',behavior:'instant'})
 })
})()
