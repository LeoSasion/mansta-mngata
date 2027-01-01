// Physical length ledger. The costing and settlement ledgers remain separate.
;(()=>{
 const U=OfficeUI,V=OfficeCut,W=OfficeWorkshop
 const {one,e,go,btn,tag,actions,panel,split,row,hint,values,heading,empty,number,form,area,select,grid,product,title,post}=U
 const cm=n=>U.fmt(n)+' cm'
 const active=()=>U.selected()||U.state.cards.find(v=>v.room)||U.state.cards.find(W.eligible)
 const proof=n=>btn('proof:'+n,'#'+n,'flat')
 const delta=(a,b,n)=>((a-b)/n).toFixed(1)+' cm / 件'
 function ledger(c){
  const v=V.totals(c)
  const flows=[['裁片折算',v.net,'#addefd'],['不可用损耗',v.loss,'#efa360'],['待点收',v.pending,'#748ca0'],['在库余布',v.returned,'var(--hot)'],['已领用',v.issued,'#5ab8bc']]
  const line=v.gross?'<div class="orrRule" aria-hidden="true">'+flows.map(([k,n,h])=>'<i style="flex:'+n+';background:'+h+'"></i>').join('')+'</div>'+
   '<div class="orrKey">'+flows.map(([k,n,h])=>'<span><i style="background:'+h+'"></i>'+k+'　'+cm(n)+'</span>').join('')+'</div>':''
  const complete=v.num?values([['已整扎实测',v.num+' 件'],['核定单耗',delta(v.theoretical,0,v.num)],['实测单耗',delta(v.actual,0,v.num)],['单耗差',delta(v.actual,v.theoretical,v.num)]]):''
  return title('本批领用与退料',tag('已测 '+v.count+' / '+v.lines+' 条'))+line+
   values([['分扎配料',cm(v.n)],['已测领料',cm(v.gross)],['净长占比',v.gross?(v.net*100/v.gross).toFixed(1)+'%':'待实测']])+complete+
   hint('每扎每卷单独核对，按等幅折算长度。单耗只算所有卷都已填报的整扎，按核定领料扣除仓库已点收余布。留样、返修和回收另列。')+
   (v.untraced?hint('前序已报数量对应 '+cm(v.untraced)+' 核定主料，未分扎，不补造实耗。'):'')+
   hint('原委托报价已含主料，余布按数量跟踪，不重复计入库存货值。')
 }
 function details(c,x){
  const t=W.get(c,x.no),id=c.id+':'+x.seq,pending=!x.undo&&!x.judge&&x.left>0,free=V.balance(x)
  const check=pending?form('ocutCheck:'+id,grid(number('仓库实收 · cm','actual',x.left)+select('结论','pass',[[1,'按卷入库'],[0,'退回裁床复量']],1))+
   area('点收依据','note','',2,120),'提交点收结论'):''
  const same=W.repairs(c).filter(v=>v.no&&v.parts.some(p=>p.seq===x.source))
  const options=V.uses.flatMap((n,k)=>k===1&&!same.length?[]:[[k,n]])
  const use=free&&OfficeQuality.active(c)?hint('批次处于质量暂停，暂不能领用。',true):free?form('ocutUse:'+id,
   grid(select('用途','dest',options,0)+number('本次领用 · cm','qty',free))+
   (same.length?'<div class="orrRepair" hidden>'+select('同卷待修工票','no',same.map(v=>[v.no,v.serial]),same[0].no)+'</div>':hint('没有同卷待修扎单。返修领料只在关联工票需要返修时开放。'))+
   area('领用去向与依据','note','',2,120),'登记领用','ocutUse'):''
  return panel(V.ref(x)+' · '+W.label(t),row('proof:'+x.seq,x.roll+' · '+V.dye(c,x.source),e(x.note),'D'+x.day)+
   values([['本卷配料',cm(x.gross)],['裁片折算',cm(x.net)],['不可用损耗',cm(x.loss)],['交回余布',cm(x.left)],['余布在库',cm(free),'lime']])+
   (x.judge?row('proof:'+x.judge.seq,x.judge.pass?'仓库验收':'退回复量',e(x.judge.note),cm(x.judge.actual)):'')+
   x.uses.map(v=>row('proof:'+v.seq,V.uses[v.dest]+(v.no?' · 第 '+v.no+' 扎':''),e(v.note),cm(v.qty))).join('')+
   (x.undo?row('proof:'+x.undo.seq,'主管已撤回',e(x.undo.note),'查依据'):'')+
   check+use+actions(go('floor:'+c.id+':'+t.no,'查工票'),go('making:'+c.id+':cloth','查布卷'),proof(x.source),
    !x.undo&&!x.uses.length&&x.judge?.pass!==false?btn('ocutUndo:'+id,'撤回复量','flat'):''),tag(V.state(x),pending?'warm':'sky'))
 }
 function meter(c,t,p){
  return panel(W.label(t),row('proof:'+p.seq,p.roll+' · '+V.dye(c,p.seq),'按本扎实际分配的主料填写',cm(p.use))+
   form('ocutMeasure:'+c.id+':'+t.no+':'+p.seq,grid(number('裁片折算 · cm','net','')+number('裁损 · cm','loss','')+number('可退 · cm','left',''),3)+
    '<div class="orrDiff" aria-live="polite"></div>'+area('实测依据或差异原因','note','',2,120),'提交实耗记录','ocutMeasure')+
    actions(go('floor:'+c.id+':'+t.no,'工票原单','flat')))
 }
 U.watch('ocutMeasure',(f,h)=>{
  const [,k,no,n]=h.dataset.submitOf.split(':'),c=U.state.cards[k-1]
  const p=W.get(c,+no).parts.find(v=>v.seq===+n),diff=p.use-f.n('net')-f.n('loss')-f.n('left')
  one('.orrDiff',h).innerHTML=hint(Number.isFinite(diff)?diff?(diff>0?'还差 ':'超出 ')+cm(Math.abs(diff)):'三项合计与领料长度一致。':'未发生的损耗或退料填 0。',!!diff)
  one('[type=submit]',h).disabled=diff!==0
 })
 U.watch('ocutUse',(f,h)=>{
  const r=one('.orrRepair',h)
  if(r)r.hidden=f.n('dest')!==1
 })
 U.submit('ocutMeasure',(f,[id,no,source])=>post('measureCut',{no:+no,source:+source,net:f.n('net'),loss:f.n('loss'),left:f.n('left'),note:f.v('note')},+id,s=>V.route(s.cards[id-1],V.records(s.cards[id-1]).at(-1))))
 U.submit('ocutCheck',(f,[id,n])=>post('receiveOffcut',{cut:+n,actual:f.n('actual'),pass:!!f.n('pass'),note:f.v('note')},+id))
 U.command('ocutUndo',([id,n])=>U.pane('撤回原单重新测量',form('ocutUndo:'+id+':'+n,hint('撤回后清除该笔可用余量，保留点收记录。已有领用时无法撤回。')+area('复量依据','note','',2,120),'确认撤回')))
 U.submit('ocutUndo',(f,[id,n])=>post('undoMeasure',{cut:+n,note:f.v('note')},+id,'remnant:'+id))
 U.submit('ocutUse',(f,[id,n])=>post('useCut',{cut:+n,dest:f.n('dest'),qty:f.n('qty'),no:f.n('dest')===1?f.n('no'):0,note:f.v('note')},+id))
 U.page('remnant',()=>{
  const s=U.state,c=active(),choices=s.cards.filter(v=>v.room||W.eligible(v))
  const top=heading('裁床实耗与余布',c?U.code(c):'',actions(choices.length?U.listProducts('remnant',choices,c):'',go('floor'+(c?':'+c.id:''),'裁剪与扎单')))
  if(!c?.room)return top+empty('完成分扎并领扎开工后，可按原始布卷登记用量。',go(c?'floor:'+c.id:'plan',c?'去分扎':'生产排期','main'))
  const parts=V.parts(c),ready=parts.filter(v=>v.t.opened&&!v.x)
  const log=V.records(c).slice().reverse()
  const tie=U.path[2]==='tie'?+U.path[3]:0
  const picked=ready.find(v=>v.t.no===tie&&(!U.path[4]||v.p.seq===+U.path[4]))
  const current=picked?null:V.find(c,+U.path[2])||log.find(v=>v.no===tie)||log.find(v=>v.left&&!v.judge&&!v.undo)||(!ready.length?log[0]:null)
  const part=picked||ready[0]
  const right=current?details(c,current):part?meter(c,part.t,part.p):empty('目前没有已开工且待填报的工票。',go('floor:'+c.id,'回到车间','main'))
  const list=ready.map(({t,p})=>row('go:remnant:'+c.id+':tie:'+t.no+':'+p.seq,t.serial+' · '+p.roll,W.label(t),cm(p.use),!current&&part?.p===p?'on':'')).join('')
  return top+split(panel('',product(c)+ledger(c))+
   (list?panel('待实测',list):'')+(log.length?panel('实耗与退料记录',log.map(x=>row('go:'+V.route(c,x),V.ref(x)+' · 第 '+x.no+' 扎',x.roll+' · '+cm(x.left),V.state(x),current===x?'on':'')).join('')):''),
   right,'equal')
 })
})()
