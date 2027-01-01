// One simulated first drop. Save only operator decisions, never rendered labels or balances.
const RunBook=(()=>{
 const int=(n,low,high)=>Number.isSafeInteger(n)&&n>=low&&n<=high
 function check(ok,msg){if(!ok)throw Error(msg)}
 const mixes=[[36,84,84,36],[24,96,96,24],[24,72,96,48]]
 const amount=r=>r[0]*2.5+r[1]*3+r[2]*1.5+r[3]+r[4]
 const validRates=r=>Array.isArray(r)&&r.length===5&&r.every((x,i)=>int(x,[18,1,4,9,15][i],[46,9,22,36,55][i])&&(i!==0&&i!==2||x%2===0))
 const modes=['顺延','分批','外协']
 const money=yuan=>OrderBook.money(yuan*100)
 const sizes=OrderBook.sizes
 const plans=['待排程','开裁分包','首件确认','工序纠正','车间报工','成衣终检','入库签收','已入库']
 const assign=(i,external)=>i===2&&external?'外协厂':'缝制组'
 const sum=(rows,k)=>rows.reduce((n,r)=>n+r[k],0)
 function state(events){
  check(Array.isArray(events)&&events.length<3000,'工单记录数量异常。')
  const r={status:'new',trail:[],step:0,team:0,lines:[],round:0}
  function record(role,title,detail){
   r.trail.push({role,title,detail,step:r.step})
  }
  for(const e of events){
   check(e&&typeof e==='object','缺少操作记录。')
   if(e.type==='apply'){
    check(['new','rework'].includes(r.status),'申请已受理，请查看审批结果。')
    check(int(e.mix,0,2)&&validRates(e.rates),'请核对规格与用料。')
    check(int(e.budget,1,999999),'首批预算请填 1 到 999999 元的整数。')
    r.mix=e.mix
    r.rates=e.rates.slice()
    r.budget=e.budget
    r.unit=amount(e.rates)
    r.cost=r.unit*240
    r.status='applied'
    record('商品企划','提报首单',sizes.map((s,i)=>s+' '+mixes[r.mix][i]).join(' / ')+' · 预算 '+money(r.budget))
    continue
   }
   if(e.type==='reject'||e.type==='approve'){
    check(r.status==='applied','待审单据已经变动。')
    if(e.type==='reject'){
     r.status='rework'
     record('经营管理','退回企划',r.cost>r.budget?'还差 '+money(r.cost-r.budget):'请重新核对尺码深度和预算')
    }else{
     check(r.budget>=r.cost,'预计投入超出预算，请先退回重报。')
     r.status='active'
     record('经营管理','首单已批','首批 240 件，基础成本 '+money(r.cost))
    }
    continue
   }
   check(r.status==='active','请先批准首单预算。')
   if(e.type==='extend'){
    check(!r.step&&int(e.budget,r.budget+1,999999),'追加后预算须高于原预算，派工后不可变更。')
    r.budget=e.budget
    record('经营管理','核增预算','新上限 '+money(r.budget))
    continue
   }
   if(e.type==='dispatch'){
    check(!r.step&&[0,60,120].includes(e.rush)&&modes.includes(e.mode)&&(e.rush>60||e.mode==='顺延'),'请核对已接收的排期。')
    r.rush=e.rush
    r.mode=e.mode
    r.external=e.mode==='外协'?60:0
    r.extra=r.external*8
    check(r.cost+r.extra<=r.budget,'外协后超出已批预算，请调整排期或补批额度。')
    r.step=1
    r.lines=[0,1,2].map(i=>({name:'B0'+(i+2),team:assign(i,r.external),day:i===2&&r.external?4:i+1+e.rush/60,
     done:0,bad:0,fixed:0,counts:mixes[r.mix].map(n=>n/4)}))
    record('生产计划','下达工单','B01 已备 60 件 · 另发 180 件 · '+(r.external?'外协 60 件':e.mode==='分批'?'分两批交付':'最后一包 D'+r.lines[2].day))
    continue
   }
   if(e.type==='cut'){
    check(r.step===1,'请回到当前生产环节。')
    check(e.lot===0,'来料单对应 A 缸，请隔离混入的 B 缸料。')
    check(e.qty===180,'已备的 60 件不用重复开裁，本次应裁 180 件。')
    r.step=2
    record('裁床','开裁分包','A 缸 · B02 至 B04 各 60 件 · 首件含在 B02')
    continue
   }
   if(e.type==='gauge'){
    check(r.step===2&&int(e.high,30,70)&&int(e.offset,0,20),'领高填 30 至 70 毫米，扣位偏差填 0 至 20 毫米的整数。')
    r.round++
    r.gauge={high:e.high,offset:e.offset}
    const bad=Math.abs(e.high-50)>2||e.offset>2
    r.step=bad?3:4
    record('工艺组','首件第 '+r.round+' 次 · '+(bad?'停线':'通过'),'领高 '+e.high+' mm · 扣位偏差 '+e.offset+' mm')
    continue
   }
   if(e.type==='adjust'){
    check(r.step===3,'暂无停线项目。')
    check((Math.abs(r.gauge.high-50)<=2||e.neck===true)&&(r.gauge.offset<=2||e.knot===true),'请逐项纠正超差部位，完成后重新测量。')
    r.step=2
    record('缝制组','首件已纠正',[e.neck?'复调领口模板':'',e.knot?'重置扣位定位板':''].filter(Boolean).join('、')+' · 待复测')
    continue
   }
   if(e.type==='sew'||e.type==='fix'){
    const line=r.lines[e.i]
    check(r.step===4&&int(e.i,0,2)&&line,'请回到当前裁片包。')
    const left=60-line.done,held=line.bad-line.fixed
    if(e.type==='sew'){
     check(!held,'本包有隔离件，复检后再报工。')
     check(int(e.n,1,left)&&int(e.bad,0,e.n),'本包还可报 '+left+' 件，隔离件不能超过本次报工件数。')
     line.done+=e.n
     line.bad+=e.bad
     record(line.team,line.name+' 报工 '+e.n+' 件','累计 '+line.done+' / 60 · 本次隔离 '+e.bad+' 件')
    }else{
     check(int(e.n,1,held),'本包仅有 '+held+' 件待返修复检。')
     line.fixed+=e.n
     record('品质组',line.name+' 返修复检','合格 '+e.n+' 件 · 剩余 '+(held-e.n)+' 件')
    }
    if(r.lines.every(l=>l.done===60&&l.bad===l.fixed))r.step=5
    continue
   }
   if(e.type==='final'){
    check(r.step===5,'尚未完成全部报工或已经终检。')
    check(e.good===236&&e.bad===4,'请按 4 份扣位异常记录核数，已复检的过程件不能重复扣减。')
    r.step=6
    record('品质组','成衣终检','240 件 · 236 件合格 · 01-237 至 01-240 隔离')
    continue
   }
   if(e.type==='receive'){
    check(r.step===6&&e.confirm===true,'请核对 4 个尺码的良品与隔离件。')
    r.step=7
    record('仓库','按码入库',mixes[r.mix].map((n,i)=>sizes[i]+' '+(n-1)).join(' / ')+' · 每码隔离 1 件')
    continue
   }
   throw Error('未知的工单操作。')
  }
  r.done=sum(r.lines,'done')
  r.held=sum(r.lines,'bad')-sum(r.lines,'fixed')
  r.good=r.done-r.held
  r.ready=r.step===7
  return r
 }
 return {state,mixes,amount,plans,validRates}
})()

// Settle synthetic bank movements against already reconciled business documents.
// Cash changes only on a confirmed receipt. Profit and inventory are never posted here.
const CashBook=(()=>{
 const check=(ok,msg)=>{if(!ok)throw Error(msg)}
 const money=OrderBook.money
 function replay(sources,events){
  check(Array.isArray(events)&&events.length<10000,'收付记录超出本轮上限。')
  const docs=sources.map(d=>({...d,paid:0,left:Math.abs(d.due),sign:Math.sign(d.due),moves:[],pending:null}))
  const rows=[],nums=new Set()
  const keyed=new Map(docs.map(x=>[x.ref,x]))
  check(keyed.size===docs.length,'应收应付原单不能重复。')
  for(const e of events){
   const d=keyed.get(e.ref)
   check(d&&Number.isSafeInteger(d.due)&&e.due===d.due,'核账原单或金额有变化，请返回查看。')
   const p=d.pending
   if(e.type==='propose'){
    check(!p&&d.left>0,'请先查询当前回执，不要重复登记。')
    check(e.id===rows.length+1,'流水顺序有变化，请重开原单。')
    check(e.sign===d.sign,d.sign<0?'本单需要付款，请核对资金方向。':'本单需要收款，请核对资金方向。')
    check(Number.isSafeInteger(e.amount)&&e.amount>0&&e.amount<=d.left,'本次金额须大于零，且不超过未核销的 '+money(d.left)+'。')
    check(typeof e.serial==='string'&&/^SIM-[0-9]{4,8}$/.test(e.serial),'请填写 SIM- 加四至八位数字的模拟流水号。')
    check(!nums.has(e.serial),'此流水号已登记，请按原流水回查。')
    nums.add(e.serial)
    const row={ref:e.ref,id:e.id,serial:e.serial,amount:e.amount,sign:d.sign,status:'review'}
    d.pending=row
    d.moves.push(row)
    rows.push(row)
    continue
   }
   check(p&&p.id===e.id,'该收付记录已处理，请返回原单。')
   if(e.type==='reject'||e.type==='send'){
    check(p.status==='review','已送核的流水只能回查。')
    if(e.type==='reject'){
     p.status='rejected'
     d.pending=null
    }else{
     check(e.confirm===true,'请确认资金方向、原单与本笔金额。')
     p.status='checking'
    }
   }else if(e.type==='unknown'){
    check(p.status==='checking','请回查原流水。')
    p.status='unknown'
   }else if(e.type==='confirm'||e.type==='failed'){
    check(['checking','unknown'].includes(p.status),'尚未完成复核。')
    if(e.type==='confirm'){
     d.paid+=p.amount
     d.left-=p.amount
     p.status='posted'
    }else p.status='failed'
    d.pending=null
   }else throw Error('未识别的收付操作。')
  }
  const total=(sign,k)=>docs.reduce((v,d)=>d.sign===sign?v+d[k]:v,0)
  return {docs,rows,received:total(1,'paid'),spent:total(-1,'paid'),receivable:total(1,'left'),payable:total(-1,'left'),
   pending:docs.filter(d=>d.pending).length,open:docs.filter(d=>d.left).length,net:total(1,'paid')-total(-1,'paid')}
 }
 return {replay}
})()
