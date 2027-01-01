// Synthetic aggregates only. Refresh with tools/visitor_facts.cjs --write.
const VisitorFacts = {
  campaigns: [{"views":12000,"clicks":720,"delivered":5,"returns":3,"gain":27552},{"views":12000,"clicks":360,"delivered":5,"returns":0,"gain":106480}],
  min:20, max:50, first:7, minimum:6, limit:29,
  // Ordered by goal. Local, transfer, applied from new production, planned lot, cash and contribution in cents.
  plans: [
    [5,15,0,0,42050,381918],
    [5,16,0,0,45600,376368],
    [5,17,0,0,47150,398594],
    [5,18,0,0,49900,419620],
    [5,19,0,0,51450,441846],
    [5,20,0,0,54200,462872],
    [5,21,0,0,55750,485098],
    [5,22,0,0,58500,506124],
    [5,23,0,0,60050,528350],
    [5,24,0,0,62800,549376],
    [5,24,0,0,62800,549376],
    [5,24,2,6,163184,550927],
    [5,24,3,6,164734,573253],
    [5,24,4,6,167484,594380],
    [5,24,5,6,169034,616707],
    [5,24,6,6,171784,637835],
    [5,24,7,7,189348,660164],
    [5,24,8,8,208112,681293],
    [5,24,9,9,226476,677020],
    [5,24,10,10,245230,698156],
    [5,24,11,11,262804,720475],
    [5,24,12,12,281556,741614],
    [5,24,13,13,299132,763932],
    [5,24,14,14,317896,785061],
    [5,24,15,15,335445,807404],
    [5,24,16,16,354224,828520],
    [5,24,17,17,371771,825048],
    [5,24,18,18,390552,846161],
    [5,24,19,19,408116,868490],
    [5,24,20,20,426860,889637],
    [5,24,21,21,444444,911949]
  ]
}

;
// The public look-up contains only the aggregate outputs for one synthetic
// style, SKU and destination. It never instantiates the internal workroom.
function visitorPlanning() {
  const {$,all,sequence,select,accent,icon,reduced} = Film
  const {first,minimum,limit,min,max,plans} = VisitorFacts
  const panel=$('#stock'), units=$('.lot'), ask=$('#askPlan'), form=$('#tunePlan')
  const dates=[[12,0],[12,7],[14,7]]
  const examples=[[30,12,0],[31,12,0],[44,12,7],[44,14,7]]
  const choices=all('#promises button'), presets=all('.tryCases button')
  const fields=all('.givens select')
  const currency=new Intl.NumberFormat('zh-CN',{style:'currency',currency:'CNY',minimumFractionDigits:2})
  const money=fen => currency.format(fen/100)
  const labels=['local','transit','order','absent']
  const sizes=[[min,max,n=>n],[6,20,n=>'第 '+n+' 天'],[0,10,n=>n?n+' 天':'按期']]
  fields.forEach((field,i) => {
    const [start,end,label]=sizes[i]
    for(let n=start;n<=end;n++) field.add(new Option(label(n),String(n)))
    field.addEventListener('change',preview)
  })

  function paint(goal,day,delay) {
    const readyDay=first+delay
    const late=day<readyDay && goal>limit
    const [here,moving,used,batch,cash,gain]=plans[(late?limit:goal)-min]
    const sum=here+moving+used, gap=goal-sum
    // Extra production can exceed the goal because of the factory minimum.
    // Only units allocated to the event belong in the pictogram.
    let summary,batchNote,reason
    if(late) {
      summary=`缺 ${gap} 件。追单最早第 ${readyDay} 天到，赶不上本次活动。`
      batchNote=`预计第 ${readyDay} 天到仓`
      reason=`活动在第 ${day} 天，先按 ${sum} 件安排。若要接满 ${goal} 件，可把活动改到第 ${readyDay} 天再试算。`
    } else if(gap) {
      summary=`还差 ${gap} 件。按预计贡献比较，建议先接 ${sum} 件。`
      batchNote=`最低起订 ${minimum} 件`
      reason=`只缺 ${gap} 件，但追单至少要做 ${minimum} 件。多接这一件后预计销售贡献反而降低。把目标改为 31 件，看看建议如何变化。`
    } else if(!batch) {
      summary=`调拨 ${moving} 件即可备齐，不用安排追单。`
      batchNote='本次不需生产'
      reason=`华南仓可用 ${here} 件，另一个仓库最多可调 ${limit-here} 件。调拨前先确认调出仓的保留量和到仓时间。`
    } else {
      batchNote=batch>used?`其中 ${used} 件用于活动`:delay?'到料延误后仍能赶上':'先审批，再生产与入库'
      summary=batch>used?`追单 ${batch} 件，活动用 ${used} 件，另留 ${batch-used} 件。`:
        delay?`晚到 ${delay} 天，预计第 ${readyDay} 天可备齐。`:'按计划调拨和追单，预计能在活动前备齐。'
      reason=batch>used?
        `补足 ${used} 件的缺口需要起订 ${minimum} 件。另有 ${batch-used} 件留仓，预计销售贡献仍比只调拨多 ${money(gain-plans[limit-min][5])}。`:
        `本仓和调拨合计 ${limit} 件，再追 ${batch} 件，最早第 ${readyDay} 天备齐。先核产线、采购和资金，再向渠道承诺。`
    }
    $('#stockGoal').textContent=goal
    $('#goalLabel').textContent=' / '+goal+' 件'
    $('#moveCount').textContent=moving+' 件'
    $('#orderLabel').textContent=gap?'未能覆盖':'生产追单'
    $('#newPieces').textContent=(gap||batch)+' 件'
    $('#promiseNote').textContent=summary
    $('#batchNote').textContent=batchNote
    $('#promiseCount').textContent=sum
    $('#due').textContent='第 '+day+' 天'
    $('#askCash').textContent=money(cash)
    $('#askGain').textContent=money(gain)
    $('#askAdvice').textContent=reason
    $('.sourceList>div:last-child').classList.toggle('late',!!gap)
    $('.supplyTotal').classList.toggle('late',!!gap)
    units.setAttribute('aria-label',`目标 ${goal} 件，本仓 ${here} 件，调拨 ${moving} 件，追单用于活动 ${used} 件，缺 ${gap} 件。`)
    if(units.childElementCount!==goal) {
      units.innerHTML=Array.from({length:goal},()=>
        '<svg aria-hidden="true"><use href="#coat"/></svg>').join('')
    }
    let pos=0
    for (const [type,n] of [here,moving,used,gap].entries()) {
      for (let k=0;k<n;k++) {
        const coat=units.children[pos++]
        coat.setAttribute('class',labels[type])
        coat.style.setProperty('--index',k)
      }
    }
    accent($('#promiseCount'))
  }
  function setFields(values) {
    fields.forEach((el,j) => el.value=values[j])
    preview()
  }
  function preview() {
    const values=fields.map(f=>Number(f.value))
    select(presets,examples.findIndex(group=>group.every((v,j)=>values[j]===v)))
    paint(...values)
  }
  const stock=sequence(panel,dates.length,5700,i => {
    select(choices,i)
    paint(44,...dates[i])
  })
  choices.forEach((button,i)=>button.addEventListener('click',()=>stock.choose(i)))
  presets.forEach((button,i)=>button.addEventListener('click',()=>setFields(examples[i])))
  ask.addEventListener('click',() => {
    const open=form.hidden, n=stock.current()
    stock.show(n,open)
    panel.classList.toggle('editingPlan',open)
    form.hidden=$('#financeNote').hidden=!open
    $('#promises').hidden=$('#stockIntro').hidden=open
    ask.setAttribute('aria-expanded',String(open))
    ask.innerHTML=open?'恢复演示'+icon('reset'):'自己试算'+icon('beyond')
    if(open) {
      setFields([44,...dates[n]])
      fields[0].focus({preventScroll:true})
    } else choices[n].focus({preventScroll:true})
    const y=panel.getBoundingClientRect().top
    if(y<$('.mast').offsetHeight-12 || y>innerHeight*.24)
      panel.scrollIntoView({behavior:reduced.matches?'instant':'smooth'})
  })
}

;
// Every visitor case has its own notes, a public cross-link and a measurable pilot.
// Nothing here is derived from an employee session, a saved simulation or live orders.
const PublicCases = [
  ['一款全景','一件外套牵动哪些岗位？','商品企划 · 仓配 · 售后','scene11','看上新泳道',
   ['定款','以云纹外套 YW-01 为例，把样衣版本、颜色和尺码放在同一张款式记录里。'],
   ['交付','确认版工艺进入生产，检验放行的货才能入库。渠道看到的可售量还要扣除已经锁定的货。'],
   ['复盘','从售后单找回购买时的尺码和批次。把重复反馈交给商品团队，作为下一版的改款依据。'],'跨岗交接漏项、按款号查清原单的时间'],
  ['备货承诺','华南仓能接 44 件 M 码吗？','商品企划 · 仓配','stock','试算备货',
   ['盘点','本仓有 5 件云白 M 码。另有 24 件要跨仓调拨，余下 15 件须安排追单。'],
   ['改期','活动在第 12 天。若到料晚 7 天，15 件追单来不及，按计划调拨也只能备齐 29 件。'],
   ['答复','活动改到第 14 天，预计能备齐 44 件。先确认调拨和追单的审批、运输与到仓时间，再答复渠道。'],'按期足量交付率、超卖件数'],
  ['产销会签','多接的订单会挤掉哪一款？','生产计划 · 财务 · 经营主管','scene21','看产销协同',
   ['看缺口','分仓、分码列出在手订单和当前可售数。先看现有批次能否调拨，再决定追加多少。'],
   ['排冲突','把追单放进在排工序，查同一产线后面哪一批会晚。采购看物料齐套，财务核预算。'],
   ['签发','各岗位核对同一版数量与交期后，由负责人签发。调拨少收须查缺件，未签发的测算不占库存。'],'交期冲突发现时间、因插单延期的批次数'],
  ['订单贡献','一单有两种码，费用怎么摊？','财务 · 经营主管','studio','看素材复盘',
   ['查订单','按订单行区分款式和尺码，关联包裹、实付和退款。先查哪些费用能直接找到对应商品。'],
   ['分费用','不能唯一对应到实物的混码退换，按剩余件数分摊并标记估算。分摊结果合计要与原单一致。'],
   ['看到账','把已结贡献和实际回款分开列示。复核扣费、退款与渠道账单后，才能回答哪一笔钱已经到账。'],'订单分摊差额、应收与实收核对时间'],
  ['订单异常','漏了一页订单，怎么避免重复锁货？','运营 · 仓配 · 财务','scene26','看履约流程',
   ['找缺页','合成的 ERP 订单分成 4 页。发现缺第 2 页，也收到重复页，先核对接收记录和订单版本。'],
   ['核实物','补齐缺页，按发运联和条码核实异常。上游撤销旧单后重开，旧版留档，只按新号接单。'],
   ['对回执','这批有 4 笔有效订单，共锁 7 件。重复页不再占货，部分退款还要沿原申请号查回执。'],'缺页恢复时间、重复占货件数'],
  ['上市波段','预算有限，首单要下多深？','商品总监 · 采购 · 版房','scene10','看研发协作',
   ['留预算','总预算 2 万元，先为后续追单留出 25%，首轮可安排 1.5 万元。'],
   ['分款式','4 款合计首单 96 件。分开看每款的目标客群、尺码深度和备货成本，新颜色先打样。'],
   ['看进度','签发波段计划后，3 笔采购待审批，另有一款新色待打样。只有通过确认的部分才能继续备料。'],'首单预算占用、缺码与滞销件数'],
  ['需求回测','回到上周，还会这样备货吗？','商品计划 · 数据分析','scene21','看产销协同',
   ['冻结样本','先定一个历史时点，只用当时能看到的销售和库存记录做预测。'],
   ['排除干扰','遇到缺货、尚未签收或售后未完的区间，先标记原因，暂缓评估预测偏差。'],
   ['对比实销','观察期结束后比较预测和净留。后来的退款可以更新当前净留量，但不会改写当时的预测。'],'同口径预测偏差、可评价样本覆盖率'],
  ['封样变更','胸围放宽 4 厘米，旧版怎么办？','设计版房 · 品质 · 渠道运营','overview','核对样衣',
   ['查旧版','初版 M 码胸围 108 厘米。先盘点在制、已入库和已经上架的旧版数量。'],
   ['试新样','新版调到 112 厘米。版房重测，品质复核，试穿未通过要退修。旧实测值不能代替新样结果。'],
   ['再交接','旧货保留版号。若车间报工改变在制数，只让受影响的岗位重签，保留其他已核对的结果。'],'新旧版混用次数、变更通知确认时长'],
  ['验布裁床','一卷布最后去了哪里？','生产计划 · 仓配 · 版房','scene10','看研发协作',
   ['查余布','裁床退回余布，仓库点收 60 厘米，版房领走 22 厘米，余下 38 厘米可在库内查到。'],
   ['查同卷','若发现色差，从布卷追到扎单、工票、包裹和订单。这一卷有 2 件能确定去向。'],
   ['扩大核查','按同染缸共找到 6 件，其中包含同卷的 2 件。另有 2 件缺工票待查，不能据此解除隔离。'],'布卷到订单的追查时长、工票缺失率'],
  ['外发延期','绣片晚回厂，哪一扎不能报工？','工厂跟单 · 生产质检','schedule','试算交期成本',
   ['定位工序','8 件绣片可能晚回两天。按扎查收回、返修和复检记录，整扎合格后才能报工。'],
   ['比较代价','按本例条件，顺延预计多花 192 元。厂内换线准备费为 75 元时，先核对这条线能否接下 8 件。'],
   ['确认产能','主管同意后，还要等工厂确认。确认后第 4 天的空余产能从 36 件变为 28 件，后续仍按原扎验收。'],'外发按时收回率、赶工额外成本'],
  ['售后追因','退款结果没回来，能先结案吗？','客服 · 品质 · 财务','signals','看同款反馈',
   ['查申请','核对原订单、退款申请号、实付金额和退件状态，确认顾客的问题是否已处理。'],
   ['等回执','回访完成只能说明沟通结束。退款结果未知时，按同一申请号回查，避免再次退款。'],
   ['再复盘','财务对上账后才能完结。按版本和批次复盘同因反馈，判断该先查首批扣位，还是复核两批都有的胸围问题。'],'重复退款次数、退款回执待查时长'],
  ['素材复盘','点击更多，为什么赚得更少？','渠道运营 · 财务','studio','对比两张主图',
   ['看点击','两组各有 12,000 次曝光。A 获得 720 次点击，B 获得 360 次，点击率分别为 6% 和 3%。'],
   ['找来源','两版各对应 2 笔来源单、5 件签收。A 退了 3 件，B 没有退货。另 1 笔订单来源未确认，单列。'],
   ['核贡献','观察期结束后，A 已结贡献 275.52 元，B 为 1,064.80 元。样本较少，扩大投放前还需复测。'],'每千次曝光的已结贡献、退货件数'],
  ['选码接续','顾客习惯叠穿，该选哪个码？','客服 · 商品 · 仓配','scene18','看客服旅程',
   ['问习惯','先问顾客常穿外套的成衣尺寸和叠穿习惯。分清净体与成衣尺寸，不能只凭身高猜尺码。'],
   ['找版次','调出对应批次的规格表，比较胸围、袖口和穿着余量。顾客接受建议时，只更新本次咨询。'],
   ['再锁货','确认结算才锁定库存。换码时要复核同一版本在另一仓是否有货，再确认发货安排。'],'选码咨询一次解决率、尺码相关退换率'],
  ['资金预测','有利润，为什么还可能缺现金？','出纳 · 财务复核','scene22','看数据与权限',
   ['看账期','把未来 13 周的应收、采购付款和其他支出排到各自到期周。销售贡献与收款日分别记录。'],
   ['推迟回款','把一笔回款向后移。对外付款日期没有变，原定收款周能动用的资金就会减少。'],
   ['找缺口','未确认的收款不算可用现金。结果不明的对外支付仍保留占款，逐周回到原单复核。'],'现金缺口预警提前量、逾期应收核对时间'],
  ['库存处置','退回的外套能直接再卖吗？','商品企划 · 仓配 · 财务','scene26','看退件核验',
   ['验实物','包裹签收后核对货号、穿着痕迹、盘扣与刺绣。待检件隔离，不能直接计入可售。'],
   ['算处置','复检后比较原价复售、调仓和折价。对需要整修的外套只记一次费用。'],
   ['再上架','折价方案经核准后还要复核渠道实际价格。库存与价格都确认，再恢复对应尺码的销售。'],'退件再售用时、整修与折价损失'],
  ['供货差异','25 米布被退，谁承担加急费？','采购 · 工厂跟单 · 财务','scene20','看异常复核',
   ['登记差异','来料验收退回 25 米不合格面料。按关联批次保留检验记录和工厂缺料日期。'],
   ['分开核对','补料到仓、加急费用与供应商赔付分开登记。只有实际收回的赔付才可核销，不能重复扣料。'],
   ['验证改善','本例额外净支出 20 元。核对后续来料是否合格，再决定是否完成供应商改善记录。'],'到料合格率、补料后实际额外支出'],
  ['经营复盘','下一轮追单，还照搬上次的假设吗？','商品企划 · 经营主管','scene21','看追单会签',
   ['看签收','这款签收 4 件，随后退回 1 件。把当时的补货建议、价格和预期销量一起调出来。'],
   ['对结果','本例已结销售贡献 613.28 元，另有 167.50 元待收。先核实与预期偏差来自退货还是账期。'],
   ['留经验','把适用款式、渠道和有效期写清楚。负责人复核后才作为下次参考，换料换版后重新验证。'],'复盘建议的验证率、过期经验误用次数'],
  ['验布标准','缩水上限改为 2%，误退会增加吗？','品质 · 生产计划 · 主管','scene20','看试点验收',
   ['回放旧样','把缩水上限从 3% 收紧到 2%。先用同一批有最终判定的历史样本对照。'],
   ['核对代价','本例少漏检 1 卷，却多误退 1 卷。品质和生产一起核对返工风险、耗时及交付影响。'],
   ['小范围试行','主管明确接受新增误退后才试行。复验未达标可回退，原先各卷的判定依据保留。'],'漏检卷数、误退卷数、复检成本'],
  ['团体订货','24 件分两批交，什么时候收款？','团体订货 · 仓配 · 财务','scene26','看履约核对',
   ['分批确认','团体客户订 24 件，分两批各 12 件。先核对两次交付日期和客户的验收条件。'],
   ['占用现货','采用现货方案后，可售数量从 98 件变为 74 件。若整单撤销，两批都要释放并分别查回执。'],
   ['分别计期','两批各自签收和验收，按各自验收日起算 15 天。首批验收不能替代第二批。'],'分批按时交付率、应收账期差异'],
  ['门店试穿','店内缺 XL，能从另一仓发货吗？','门店零售 · 仓配 · 客服','scene18','看客服旅程',
   ['登记试穿','确认款号、版次、尺码和顾客意愿。即使顾客撤回回访授权，也可以继续购买。'],
   ['查另一仓','门店缺少 XL，查询另一仓同款同码可用量。顾客确认后，线上和门店共同只锁一件。'],
   ['对发货','保留试穿门店与实际发货仓的对应关系。顾客撤回授权后，回访待办移除，购买与履约照常。'],'跨仓缺码成交率、重复锁货件数']
]

;
// Shared names and positions only. Employee actions stay in swim.js.
const LaunchNetwork = {
  teams: ['商品企划','设计版房','生产计划','视觉内容','店铺运营','财务审核','客户服务'],
  phases: ['市场洞察','选款打版','样衣确认','素材生产','活动配置','价格复核','渠道上架','反馈迭代'],
  positions: [
    [0,0,'趋势洞察'],
    [1,0,'款式企划'],
    [1,1,'打版归档'],
    [2,1,'规格核定'],
    [2,3,'样衣核对'],
    [3,3,'主图制作'],
    [4,3,'图文交付'],
    [3,2,'排产交接'],
    [4,4,'活动配置'],
    [4,5,'审批底价'],
    [5,5,'价格复核'],
    [5,4,'调整优惠'],
    [6,5,'批准价格'],
    [6,4,'店铺上架'],
    [5,6,'问答准备'],
    [6,6,'售后工单'],
    [7,6,'评价分析'],
    [7,0,'改款建议']
  ],
  links: [[0,1],[1,2],[2,3],[3,4],[4,5],[5,6],[3,7],[7,8],[6,8],[8,10],[9,10],[10,11],[11,8],[10,12],[12,13],[8,14],[14,15],[13,15],[15,16],[16,17]]
}

;
// Public story on the same 18 operations as the training board. This file
// deliberately has no dependencies on an employee record or stored state.
const VisitorLaunch = (() => {
  const {teams, positions, phases, links} = LaunchNetwork
  const {$, all, reduced} = Film
  const story = [
    ['上一批的评价里反复出现胸围偏紧，企划先核对签收量和原始反馈。',11],
    ['确定云纹外套的客群、价位与首批尺码，交给版房制作样衣。',6],
    ['版房保存原纸样和工艺单，新版沿用款号，单独记录版次。',8],
    ['封样后，视觉团队与生产计划同时收到新版规格。旧货保留原标识。',8],
    ['核对立领、盘扣和云纹刺绣。拍摄样衣、商品图和待售批次要一致。',8],
    ['保留真实衣型，试做不同背景的主图，标清素材版本。',12],
    ['交付主图和详情页。运营还要等工厂确认交期，才安排活动。',12],
    ['生产确认面料、绣片与工序排期，把能按时交付的数量交给运营。',10],
    ['运营为标价 499 元的外套配置 110 元优惠，提交财务复核。',1],
    ['财务核对成本和活动预算，给这次活动设定 399 元的最低到手价。',4],
    ['券后价 389 元，低于底价 10 元。活动退回运营，暂缓上架。',4],
    ['把优惠从 110 元调到 100 元，重新提交，原来的退回记录保留。',4],
    ['财务批准本次活动价 399 元。换券、叠加折扣或换批次都要重新核对。',4],
    ['运营确认商品版本、批准价格与可售数量后上架，客服同步选码说明。',2],
    ['客服准备尺码话术与活动说明，按顾客购买时的版本作答。',13],
    ['客服把退换原因关联到订单、尺码和生产批次，避免同一件货重复计数。',11],
    ['按渠道和批次对照签收量，把反复出现的反馈与单批异常分开。',11],
    ['企划把核实过的问题带入下一次评审，决定改版、返修还是调整说明。',17]
  ]
  const rows = positions.map(([, , name],i) => [name,'',...story[i]])
  // A step can activate a parallel team. Price review recurs after correction.
  const order = [[0],[1],[2],[3],[4,7],[5],[6],[8,9],[10],[11],[8],[10],[12],[13,14],[15],[16],[17]]
  const labels = {
    10:'运营重新提交 100 元优惠。到手价回到 399 元，仍需财务复核。',
    11:'复核通过。到手价与底价相同，等待财务批准本次价格。'
  }
  function layout(grid) {
    grid.innerHTML = phases.map((s,i) => `<span class="laneStage" style="grid-column:${i+2}">${s}</span>`).join('') +
      teams.map((s,i) => `<span class="laneTeam" style="grid-row:${i+2}">${s}</span>`).join('')
  }
  function put(button, i) {
    const [x,y,name] = positions[i]
    button.style.gridColumn = x+2
    button.style.gridRow = y+2
    button.setAttribute('aria-label',teams[y]+' · '+phases[x]+' · '+name)
    button.innerHTML = `<span class="stationName">${name}</span>`
  }
  function wires(boxes,path) {
    return links.map(([a,b]) => {
      const A = boxes[a], B = boxes[b]
      let start,end,d
      if (a===13 && b===15) {
        const x = A.r+10
        start=[A.r,A.cy]
        end=[B.r,B.cy]
        d=`M${start} Q${x} ${A.cy} ${x} ${A.cy+10} V${B.cy-10} Q${x} ${B.cy} ${end}`
      } else if (a===7 || a===8) {
        const shift = b===10 ? 7 : 0
        start=[A.r,A.cy+shift]
        end=[B.x,B.cy-shift]
        const x=(A.r+B.x)/2 + (a===8?(b===10?3:-3):0)
        d=`M${start} Q${x} ${start[1]} ${x} ${start[1]+8} V${end[1]-8} Q${x} ${end[1]} ${end}`
      } else if (Math.abs(A.cy-B.cy)<1) {
        start=[B.cx>A.cx?A.r:A.x,A.cy]
        end=[B.cx>A.cx?B.x:B.r,B.cy]
      } else {
        start=[A.cx,B.cy>A.cy?A.b:A.y]
        end=[B.cx,B.cy>A.cy?B.y:B.b]
      }
      const wire=path(start,end,d)
      wire.el.dataset.to = b
      wire.el.dataset.from = a
      return wire
    })
  }
  // The price review loop has two different entrances to the same node.
  function arrivals(t) {
    return links.flatMap(([a,b],i) => {
      if (!order[t]?.includes(b)) return []
      if (b===8 && (t===10)!==(a===11)) return []
      return [i]
    })
  }
  function control(field,nodes,getRun) {
    const deal=$('#laneDeal'), action=$('#laneAction'), view=field.parentElement
    const heads=all('.laneStage',field), sides=all('.laneTeam',field)
    let focus, current=0, held=false
    function highlight(t,manual) {
      held=manual
      current=t
      const i=focus ?? order[t][0]
      const ready=t>=10
      const panel = nodes[i]
      const [col,row] = positions[i]
      const note = labels[t] || story[i][0]
      const progress=t<8?'待复核':t<10?'低于底价 ¥10':t===10?'待复核':t===11?'待批准':'已批准'
      const discount=ready?100:110
      deal.innerHTML=`<span>标价 ¥499</span><span>− 优惠 ¥${discount}</span><b>= ¥${499-discount}</b><span>底价 ¥399</span><strong>${progress}</strong>`
      deal.classList.toggle('blocked',t===8||t===9)
      action.textContent=({8:'退回调整',9:'改用 ¥100 券',10:'送财务复核',11:'批准活动价',12:'模拟上架'})[t] ||
        (t===order.length-1?'重看上新':manual?'继续演示':'看价格复核')
      heads.forEach((head,k)=>head.setAttribute('aria-current',String(k===col)))
      sides.forEach((side,k)=>side.setAttribute('aria-current',String(k===row)))
      nodes.forEach((node,k) => {
        node.classList.toggle('parallel',order[t].includes(k)&&k!==i)
        node.classList.toggle('exception',!ready&&(k===11||k===10)&&t>=8)
      })
      // Bring the active hand-off into view without moving the document.
      if (view.scrollWidth>view.clientWidth && field.classList.contains('inShot')) {
        const side=sides[0].offsetWidth
        const center=panel.offsetLeft+panel.offsetWidth/2
        if (center-panel.offsetWidth/2<view.scrollLeft+side || center+panel.offsetWidth/2>view.scrollLeft+view.clientWidth)
          view.scrollTo({left:center-(view.clientWidth+side)/2,behavior:reduced.matches||manual?'instant':'smooth'})
      }
      return {i,note}
    }
    function choose(i) {
      const t=order.findIndex((group,k)=>group.includes(i)&&(current<10||k>=10||![8,10].includes(i)))
      if (t===current && held && i===(focus??order[t][0])) {
        focus=undefined
        getRun().show(t,false)
      } else {
        focus=i
        getRun().show(t)
      }
    }
    action.onclick=() => {
      focus=undefined
      if (current>=8 && current<=12) getRun().show(current+1)
      else if (current===order.length-1) getRun().show(0,false)
      else if (held) getRun().show(current,false)
      else getRun().show(8)
    }
    return {choose,highlight}
  }
  return {rows,order,layout,put,wires,arrivals,control}
})()

;
// One reviewed synthetic comparison per department. The full exercise
// library, saved answers, employee controls and credentials are never loaded.
const VisitorLessons = [
  ["促销与优惠券配置","活动单 · 标价 ¥499","优惠 ¥100","优惠 ¥110","到手价不得低于 ¥399","到手价 ¥399，送财务确认活动范围。","到手价 ¥389，优惠超出 ¥10，退回运营。"],
  ["直播手卡生成","直播脚本 · YW-01","工艺单已签","成分未复核","只讲经过确认的商品事实","手卡按立领、三副盘扣、刺绣顺序排镜。","隐藏待核实的成分，提醒主播勿承诺。"],
  ["畅销款库存预警","日销样本 · 云白 L","可供 6 天","可供 1.7 天","覆盖天数与 5 天交期比较","交期内可供货，再核对到货后的库存。","约有 3.3 天缺口，先调拨并重排渠道库存。"],
  ["日报统计与异常提示","首单日报 · 订单 210 件","渠道报 210 件","渠道报 211 件","对账后才能生成日报","件数一致，分别汇总成交额和单件贡献。","多报 1 件，先检查重复同步的明细行。"],
  ["页面宣传用语检查","在售详情 · 卖点原文","云纹刺绣","100% 防水","用语逐项查工艺和检测依据","标记对应工艺记录，交编辑复核。","缺少防水报告，定位原文并退回修改。"],
  ["将卖点改写为消费者易懂的文案","术语对照 · 门襟","三副同色盘扣","凭空增加保暖性能","改写后逐项复核原意","改为“门襟用三副同色盘扣收合”。","删除新增性能承诺，回到原始工艺单。"],
  ["导购模特图","模特图 · 使用范围","形象授权有效","授权超出期限","核对人物授权和样衣轮廓","保留试穿构图，提交视觉负责人复查。","暂停使用该人物素材，改用已授权样本。"],
  ["签收关怀与频次控制","售后关怀 · 签收第 3 天","未触达且已授权","仍有售后争议","先核对工单和最近联系时间","准备洗护说明，交客服确认联系时机。","暂停营销关怀，优先跟进原售后单。"],
  ["批量退款条件核验与审批","退款申请 · SO-063","申请 ¥369","申请 ¥399","实付 ¥399，已退 ¥30","可退额度足够，补齐验收凭据后送审。","超额 ¥30，按该订单行重新核算。"],
  ["退款订单拦截申请与回查","运输中 · 拦截单","承运商已确认","承运商未回复","以原拦截单最终回执为准","回传物流状态，由售后复核退款条件。","按原单查询，在途包裹不直接计为退回。"],
  ["采购下单与交期提醒","采购订单 · 盘扣","承诺 D2 到货","预计 D4 到货","对照 D3 开工前的齐套时间","登记到货计划，入库时再核验实收量。","通知计划员重排并联系供方确认分批交货。"],
  ["账单差异提示","对账单 · RF-063-01","账单 ¥369","账单 ¥399","核对本次批准退款 ¥369","原单与账单匹配，记录核对时间。","差异 ¥30，核对前次退款，暂缓关单。"],
  ["岗位模拟培训","岗位练习 · YW-01","四项均交付","缺主图交接","按每项真实操作检查成果","输出实训记录，安排独立样本复测。","回到商品图工作台，选定候选主图交接。"],
  ["话术与知识更新","客服知识 · 退换口径","条款已批准","草案尚未生效","核对适用渠道、生效日期和版本","为新话术保留出处，并安排抽样复核。","继续引用生效版本，待业务负责人确认。"],
  ["样衣变更影响清单","改款评审 · V4","沿用领高 5 cm","领高改为 6 cm","逐项比对 V3 封样尺寸","保留未变项并核对其他修改记录。","标记领高增加 1 cm，重核纸样、主图及详情。"],
  ["重算急单影响","急单插入 · 首单余 180 件","插入 60 件","插入 120 件","先做急单，首单要求 D4 齐货","合计 240 件，主线可在 D4 完工。","合计 300 件，原单尾批推迟至 D5。"],
  ["返修复检与放行","返修工单 · 4 件","逐件复检合格","仍有 1 件不合格","按成衣编号留存复检结果","申请放行 4 件，确认后更新可售数量。","未通过件继续隔离，用返修原单跟进。"],
  ["改进记录核验","详情页 · 一次通过率","15 款升至 19 款","样本范围改变","同批 20 款且口径一致再比较","从 75% 升至 95%，提高 20 个百分点，再用新样本复测。","按相同分母和难度重新抽样，避免误报改善。"]
]

function sampleLessons() {
  const {$,all,select,accent,reveal,icon,reduced} = Film
  const dialog=$('#lesson'), picker=$('#lessonGroup'), result=$('#lessonResult')
  const buttons=all('#lessonInputs button'), next=$('#lessonNext')
  const types=PublicMaps.find(plate=>plate[0]===24)[4]
  const number=i=>String(i+1).padStart(2,'0')
  let topic=0, recovery
  types.forEach(([title],i)=>picker.add(new Option(number(i)+'　'+title,String(i))))
  function sample(n) {
    const row=VisitorLessons[topic]
    select(buttons,n)
    dialog.dataset.input=n
    const signal=$('#lessonTrace i')
    recovery?.cancel()
    result.textContent=row[n+5]
    if (!reduced.matches && dialog.open) {
      recovery=signal.animate([{transform:'translateY(-103%)'},{transform:'translateY(105%)'}],
        {duration:645,easing:'cubic-bezier(.27,.48,.47,.94)'})
      accent(result)
    }
  }
  function show(i) {
    const row=VisitorLessons[i]
    topic=i
    picker.value=String(i)
    $('#lessonName').textContent=row[0]
    $('#lessonSource').textContent=row[1]
    $('#lessonRule').textContent=row[4]
    buttons.forEach((button,n)=>$('span',button).textContent=row[n+2])
    const related=$('#lessonRelated'), story=types[i][3]
    related.href='#case/'+story
    related.innerHTML='案例 · '+PublicCases[story-1][0]+icon('beyond')
    next.innerHTML='下一例 · '+types[(i+1)%types.length][0]+icon('across')
    sample(0)
    dialog.scrollTop=0
  }
  function open(i=0) {
    show(i)
    reveal(dialog)
    buttons[0].focus({preventScroll:true})
  }
  buttons.forEach((button,n)=>button.addEventListener('click',()=>sample(n)))
  next.addEventListener('click',()=>{
    show((topic+1)%types.length)
    buttons[0].focus({preventScroll:true})
  })
  picker.onchange=()=>show(Number(picker.value))
  $('#tryLesson').addEventListener('click',()=>open())
  return open
}

;
// Public equivalents of the ten process plates. References point only at
// visitor cases, never at internal jobs or commands. Order follows the coat.
const PublicMaps = [
  [11,'上新泳道','一款上新，七个部门如何接力？','swim',VisitorLaunch.rows],
  [10,'研发协作','从选款到首单，谁交给谁？','serpentine',[
    ['商品企划','退货反馈|趋势与客群|价格带与波段','企划把重复的退换原因和目标价格带交给设计师。',6],
    ['设计研发','廓形与配色|刺绣落位|纸样与试衣','设计师把草图、尺寸和工艺要求交给版房打样。',8],
    ['样衣评审','立领与盘扣|成衣胸围|确认版工艺单','版房复量样衣，保留版次。新规格影响的岗位各自复核。',8],
    ['成本核算','物料单耗|加工工价|单件目标成本','核算用料、损耗和工价，超出目标成本就回到方案评审。',4],
    ['采购备料','物料批号|面辅料齐套|交期确认','把面辅料需求拆到供应商与批次。短料先查到货承诺。',16],
    ['工厂排产','可用工时|外发与收回|检验与放行','按物料齐套日排工序，质检放行后才向仓库交货。',10],
    ['商品运营','首单配码|可售库存|活动与售价','把可用量分配到渠道，调拨中和待检的货单独列示。',2],
    ['渠道与售后','视觉与卖点|订单明细|退换复盘','从退件和评价查回原始订单，把改款依据交回企划。',11]
  ]],
  [21,'产销协同','这款还要追多少？','serpentine',[
    ['核对动销','按款色码拆销量|排除大促干扰|核对净留','对照当时可见的销售和退货记录，先排除缺货与大促影响。',7],
    ['断码预警','核对可用量|区分在途和待检|估算售罄日','按仓别和尺码确认缺口，避免把路上的货当成手里有的货。',2],
    ['确认交期','核对面辅料|检查产线与外发|估算到仓日','把到料、工序和运输串起来，找出影响承诺的环节。',10],
    ['核准预算','复核采购余额|核对单件成本|对照现金计划','财务核预算和付款周，确认追单会不会占用下一款的资金。',14],
    ['分码追单','比较跨仓调拨|分配尺码数量|会签追单计划','先看仓间能否互补，再按剩余缺口起草追单计划。',3],
    ['调整渠道','核实到仓数|调整活动节奏|回看销售偏差','调拨短收或生产晚到时，更新渠道承诺，再按原计划复盘。',17]
  ]],
  [25,'渠道运营','从一张主图，到下一次投放。','serpentine',[
    ['营销内容','短视频分镜|平面素材|卖点提取|社媒笔记|会员短信|内容排期','从已确认的样衣和工艺出发，按渠道生成文案和图像草稿。',12],
    ['直播讲解','直播手卡|话术核对|数字人接管|创建商品|辅助答疑|更新卖点','讲解卡引用当前规格表。遇到无法证实的卖点，转人工核实。',13],
    ['店铺运营','活动报名|优惠试算|标题优化|广告出价|分销活动|装修陈列','运营核对商品、价格和活动库存，审批后再安排发布。',2],
    ['商品管理','更新报表|到仓提醒|库存对账|畅销预警|分码追单|备货定价','按款色码对照成交与可用量，发现断码风险就发起补货评估。',3],
    ['数据分析','日报异常|授权竞品数据|市场趋势|舆情归类|评价分析|投放复盘','把每版素材的来源单、退货和结算放在一起比较。',12],
    ['渠道巡查','用语检查|描述一致性|主图色差|渠道比价|异常下架|橱窗标识','查价格、版本和图文是否一致，问题回到原岗位复核。',8]
  ]],
  [18,'客服旅程','从试穿咨询到再次购买。','journey',[
    ['了解款式','服务话术|商品介绍|试穿示意|场景海报','把顾客咨询的款号与实际版本对上，引用已核实的材质与工艺。',1],
    ['浏览咨询','搭配建议|面料说明|尺码建议|转接人工','了解常穿成衣尺寸和穿着习惯，给出尺码建议和判断依据。',13],
    ['下单付款','商品比较|优惠试算|多语沟通|付款说明','结算前再次核对版本、库存与到手价，顾客确认后再锁货。',20],
    ['物流运输','地址核对|异常提醒|签收关怀|洗护建议','从订单查发货状态，能否改址以实际出库和承运商回执为准。',19],
    ['售后退换','退件图片|投诉分流|退款送审|换码协同','依据购买时的条款和订单行办理退换，退款沿原号回查。',11],
    ['复购关怀','搭配建议|授权偏好|关怀时机|反馈复盘','只在授权范围内回访。顾客撤回授权后，移除待办并保留履约记录。',20]
  ]],
  [26,'退款履约','一笔退款，要核对哪些凭证？','serpentine',[
    ['顾客申请','核对订单行|确认款号与尺码|明确退换诉求','一笔订单有多件商品时，先定位顾客申请退换的那一件。',13],
    ['客服核验','订单适用条款|实付与已退款|发货状态','根据购买时的规则和实际发货状态选择下一步。',11],
    ['物流处理','未发暂停出库|在途申请拦截|签收后跟踪退件','已发货时核对承运商回执，不能把申请拦截当作已经拦回。',5],
    ['仓库验收','核对退件包裹|检查盘扣与痕迹|入库或隔离','实物验收后决定可售、整修或隔离，分清收件与放行。',15],
    ['财务审批','核对可退金额|复核收货凭证|授权审批','财务核对已退款、实付款与收货依据，再由有权人员审批。',4],
    ['原单回查','查原申请号|核到账单|未知结果待核','申请结果不明时先查回执，避免重复退款。',11],
    ['结案复盘','反馈顾客|归类退因|追溯异常批次','归并同单同因的反馈，按批次、渠道和尺码对照。',9]
  ]],
  [24,'自动化全景','十八类工作，哪些可以交给 AI？','radial',[
    ['店铺运营','优惠试算','对照活动规则与底价标记冲突，店铺负责人审批后再改价。',2],
    ['直播','手卡与讲解','从审核通过的商品资料整理讲解卡，异常时提醒主播接管。',13],
    ['商品','备货预警','按款色码对照可售量、在途和追单量，预警断码日期。',2],
    ['数据分析','日报异常','按同一口径核销量和净留，标记样本不足或观察期未满的款。',7],
    ['运营巡查','图文核对','比对详情页和规格表，标记旧版本或缺少依据的宣传语。',8],
    ['营销文案','卖点改写','按渠道改写卖点，保留可查的商品依据，再由编辑复核。',12],
    ['图片与视频','主图与分镜','按渠道画幅准备主图、详情页和短视频分镜，逐项检查商品细节。',12],
    ['私域','授权回访','按照订阅偏好整理回访名单。撤回授权后移除对应待办。',20],
    ['客服','退换核验','先查订单、条款和收货状态，拟出处理意见，退款需要授权。',11],
    ['物流','异常拦截','查询发货与承运状态，汇总超时和拦截申请，沿原单确认结果。',5],
    ['供应链','到料预警','核对供应商、物料交期、在途和产线负荷，标出缺料工序。',16],
    ['财务','账单核对','核对应收、到账和费用。差异单独列示，资金动作由财务审批。',14],
    ['人力与行政','岗位练习','整理授权资料和训练样本，跟踪岗位练习与交接结果。',18],
    ['办公与知识','版本检索','从确认过的工艺、商品和制度资料回答，标注版本与适用期。',17],
    ['设计与版房','规格变更','找出改版影响的工艺单、在制数量、主图和问答。',8],
    ['生产制造','插单排程','按物料齐套和工序产能比较加急方案，工厂确认后才占用产能。',10],
    ['品质管理','复检追溯','从布卷、工票追到包裹和订单，复检合格后再放行。',9],
    ['经营管理','经营复盘','对照预算、验收和实际到账，提出下一次复盘的待核问题。',17]
  ]],
  [22,'企业架构','让 AI 找到依据，也守住权限。','layers',[
    ['经营目标','年度预算|季度波段|交期承诺|质量目标','先确定要改善的业务指标和负责人，再决定开放哪类数据。',6],
    ['业务岗位','企划|版房|供应链|生产|视觉|商品|运营|财务|客服|仓配','岗位各自确认自己负责的事实。单据沿款号、工单、订单和售后单关联。',3],
    ['数字基础','商品主数据|模型与工具|知识库|工作流|数据平台|智能助手','查库存用业务系统，找条款用带版本的知识库，AI 辅助提取和说明。',8],
    ['运行保障','账号权限|接口与审计|抽样评测|异常回查|发布回退','从只读核对开始。涉及库存、资金或对外发布时，设授权、复核和回查。',5],
    ['团队接手','岗位职责|操作手册|训练样本|版本复盘','保留错误样本和交接记录，发生异常时知道找谁、查哪一单。',18]
  ]],
  [39,'服务交付','合作结束，团队能带走什么？','layers',[
    ['企业内训','管理与供应链|设计与生产|运营与客服|实训手册','用一件样衣一起练习。交付岗位练习和手册，换样独立复测。',1],
    ['咨询陪跑','现状诊断|试点计划|驻场指导|验收报告','带着明确的验收口径做小范围试点，记录每次返工和差错。',18],
    ['视觉制作','主图与详情页|短视频分镜|渠道版本|修改记录','交付经过核实的商品图文和视频版本，留存审核与修改记录。',12],
    ['工具选型','智能助手|视觉工具|模型评测|权限清单','按任务、样本、权限和成本选工具，说明适用边界。',13],
    ['定制开发','业务接口|流程自动化|岗位工作台|异常与交接','交付可运行的流程，说明异常时如何暂停、核对和恢复。',5]
  ]],
  [12,'岗位实训','一件样衣，四组实训。','courses',[
    ['工具 · 8 课','订单接口与人工补录|报表查询与对账脚本|多维表去重与通知|结构化提取与错例测试|视觉风格探索|商品抠图与透明素材|批量出图与版本保存|短视频运镜与剪辑','以同一份工艺单练字段提取、校验与异常交接。',5],
    ['运营 · 8 课','从退货和毛利选款|拆解渠道销售|比较获客和复购|核对活动配置|按事实改写社媒内容|用库存测算订货量|直播审核与人工接管|客服检索与订单查询','按渠道核对退货与毛利，交付一份有依据的备货建议。',2],
    ['设计 · 7 课','配色与构图规范|多尺寸广告素材|商品分镜与短视频|草图与配色提案|商品与场景合成|详情页参数核对|跨渠道视觉延展','围绕同一件样衣制作图文，核对颜色、工艺与规格。',12],
    ['管理 · 4 练','核算单款贡献|拆分尺码预算|比较外发与换线|核准追单与调拨','用另一款独立复测，管理者复核交期、预算与岗位责任。',10]
  ]],
  [20,'试点验收','试点值不值得推广？','layers',[
    ['企业诊断','访谈业务负责人|查交接断点|记录耗时与差错|场景清单','挑一项高频任务，记录现有做法、等待时间、返工和用人。',1],
    ['项目设计','评估价值与难度|明确负责人|约定暂停条件|试点计划','明确范围与验收样本，约定必须人工复核的字段和操作。',6],
    ['驻场试行','小范围运行|复现异常|改进岗位流程|每周记录','项目组和岗位人员一起跑真实流程，查清每个失败样本。',5],
    ['样本验收','对比交付用时|核合格成本|复查一次通过率|对照报告','换一批未参与调试的样本，核算人工、返工、模型调用和审核成本。',18],
    ['团队接手','按岗位分工|交接操作手册|分批推广|定期复测','验收通过再逐步推广，留好版本、责任人和回退方案。',17]
  ]]
]

function businessDiagrams(changeHash) {
  const {$,all,observe,sequence,accent,select,icon} = Film
  const openLesson = sampleLessons()
  const field = $('#diagram'), picker = $('#mapPicker'), panel = $('#maps')
  const mobile = matchMedia('(max-width: 800px)')
  const ns = 'http://www.w3.org/2000/svg'
  const make = (name, attrs, target) => {
    const el = document.createElementNS(ns,name)
    for (const [attr,val] of Object.entries(attrs)) el.setAttribute(attr,val)
    target.append(el)
    return el
  }
  let sheet = 0, nodes = [], shape = '', run, lane, grid, network, core
  let paths = [], branches = [], width = 0, height = 0
  PublicMaps.forEach(([id,title],i) => picker.add(new Option(
    String(i+1).padStart(2,'0') + '　' + title, String(id))))
  function announce(t, manual) {
    const {i,note} = lane ? lane.highlight(t,manual) : {i:t}
    const current = PublicMaps[sheet], row = current[4][i]
    const [,label,,,rows] = current
    select(nodes,i)
    $('#mapLabel').textContent = label+'　/　'+row[0]
    $('#mapAnnotation').textContent = note || row[2]
    const linked = PublicCases[row[3]-1]
    $('#mapLink').innerHTML = '案例 · '+ linked[0] + icon('beyond')
    $('#mapLink').href = '#case/'+row[3]
    if (core) {
      $('span',core).textContent = row[0]
      core.setAttribute('aria-label','试做一题 · '+row[0])
    }
    branches.forEach((group,n) => group.classList.toggle('live',n===i))
    const active = lane && VisitorLaunch.arrivals(t)
    paths.forEach((path,n) => {
      const selected = lane ? active.includes(n) : shape==='radial' ? n===i : n<i && i<rows.length
      path.el.classList.toggle('past',selected)
    })
    accent($('#mapAnnotation'))
  }

  // All measurements are taken in the diagram's own coordinate system. The
  // same geometry paints the static trace and the soft one-pixel moving tail.
  function draw() {
    const rect = field.getBoundingClientRect()
    if (!rect.width || !rect.height || !nodes.length) return
    width = rect.width
    height = rect.height
    network.replaceChildren()
    network.setAttribute('viewBox',`0 0 ${width} ${height}`)
    const defs = make('defs',{},network)
    const ramp = make('linearGradient',{id:'ray',gradientUnits:'userSpaceOnUse'},defs)
    for (const [offset,opacity,color] of [[0,0,'#eeff47'],[.44,.36,'#edff4d'],[.84,.93,'#ffff45'],[1,1,'#ffffff']])
      make('stop',{offset,'stop-opacity':opacity,'stop-color':color},ramp)

    const box = node => {
      const r = node.getBoundingClientRect()
      const x = r.left - rect.left, y = r.top - rect.top
      return {x,y,cx:x+r.width/2,cy:y+r.height/2,b:y+r.height,r:x+r.width}
    }
    const stage = nodes.map(n => box(shape==='radial' ? n : $('.stationName',n)))
    const leaves = nodes.map(n => all('.mapTask',n).map(box))
    const hub = core && box(core)
    const path = (start,end,d) => {
      const el = make('path',{d:d||'M'+start+' L'+end,class:'trace'},network)
      return {el,start,end}
    }
    branches = []
    paths = lane ? VisitorLaunch.wires(stage,path) : []
    if (!lane) stage.forEach((a,i) => {
      const next = stage[i+1]
      if (shape==='radial') {
        const right = a.cx > hub.cx
        const start = [hub.cx,hub.cy], end = [right?a.x:a.r,a.cy]
        const mid = start[0] + (end[0]-start[0])*.58
        paths.push(path(start,end,`M${start} C${mid},${start[1]} ${mid},${end[1]} ${end}`))
        return
      }
      if (next) {
        const vertical = mobile.matches || shape==='layers' || Math.abs(a.cx-next.cx)<1
        if (mobile.matches && shape!=='layers') {
          const x = 5
          paths.push(path([x,a.cy],[x,next.cy]))
          make('circle',{cx:x,cy:a.cy,r:2.6,class:'join'},network)
          if (i===stage.length-2) make('circle',{cx:x,cy:next.cy,r:2.6,class:'join'},network)
        } else if (vertical) {
          paths.push(path([a.cx,a.b],[next.cx,next.y]))
        } else {
          const forwards = next.cx>a.cx
          paths.push(path([forwards?a.r:a.x,a.cy],[forwards?next.x:next.r,next.cy]))
        }
      }
      const group = make('g',{class:'branches'},network)
      branches.push(group)
      const tasks = leaves[i]
      if (!tasks.length || mobile.matches) return
      if (shape==='layers') {
        const level = Math.max(...tasks.map(t=>t.b))+8
        const last = tasks.at(-1)
        make('path',{d:`M${a.r} ${a.cy} h9 V${level} H${last.cx}`},group)
        tasks.forEach(t=>make('path',{d:`M${t.cx} ${t.b} V${level}`},group))
      } else {
        const above = tasks[0].cy<a.cy
        const y = above ? a.y : a.b
        const joint = y+(above?-11:11)
        // In a two-column branch the second trace must stay in the gutter,
        // rather than passing under the first column's labels.
        for(const col of new Set(tasks.map(t=>t.x))){
          const items = tasks.filter(t=>t.x===col)
          const x = col - 10
          const far = above ? items[0].cy : items.at(-1).cy
          make('path',{d:`M${a.cx} ${y} V${joint} H${x} V${far}`},group)
          items.forEach(t=>{
            make('path',{d:`M${x} ${t.cy} H${t.x}`},group)
            make('circle',{cx:x,cy:t.cy,r:2.2},group)
          })
        }
      }
    })
    if (run) {
      announce(run.current(),run.manual())
      run.refresh(true)
    }
  }
  function sendLight(i,duration) {
    const ids = lane ? VisitorLaunch.arrivals(i+1) : [shape==='radial' ? (i+1)%paths.length : i]
    const stop = ids.map(n=>paths[n]).filter(Boolean).map((line,j)=>illuminate(line,j,duration))
    return () => stop.forEach(cancel=>cancel?.())
  }
  function illuminate(line,j,duration) {
    const [x,y] = line.start, [u,v] = line.end
    const distance = Math.hypot(u-x,v-y)
    if (!distance) return
    const defs = $('defs',network)
    const gradient = make('linearGradient',{id:'beam'+j,href:'#ray'},defs)
    const beam = make('path',{class:'signal',stroke:'url(#beam'+j+')'},network)
    const travelTime = Math.min(1500, duration*.4)
    let raf = 0, start
    function travel(now) {
      if (start === undefined) start = now
      const t = Math.min(1,(now-start)/travelTime)
      const end = t*t*(3-2*t)
      const tail = end - Math.min(.86,100/distance)
      gradient.setAttribute('x1', x+(u-x)*tail)
      gradient.setAttribute('y1', y+(v-y)*tail)
      gradient.setAttribute('x2', x+(u-x)*end)
      gradient.setAttribute('y2', y+(v-y)*end)
      // The gradient is stretched along the same direction as the edge.
      // Clip the bright end by path length so the unvisited part stays dim.
      beam.style.strokeDashoffset = String(100-100*end)
      if (t<1) raf = requestAnimationFrame(travel)
    }
    const wake = setTimeout(() => {
      beam.setAttribute('d',line.el.getAttribute('d'))
      beam.setAttribute('pathLength','100')
      beam.style.strokeDasharray = '100'
      beam.style.strokeDashoffset = '100'
      raf = requestAnimationFrame(travel)
    },duration-travelTime)
    return () => {
      clearTimeout(wake)
      cancelAnimationFrame(raf)
      beam.remove()
      gradient.remove()
    }
  }

  function open(id, record = false) {
    const index = PublicMaps.findIndex(r => r[0]===id)
    if (index<0) return
    sheet = index
    picker.value = String(id)
    if (record) changeHash('#scene'+id)
    const [,label,title,style,rows] = PublicMaps[index]
    shape = style
    panel.dataset.plate = style
    $('#mapTitle').textContent = title
    run?.cancel()
    run = null
    lane = null
    $('#laneAction').onclick = null
    field.parentElement.scrollLeft=0
    field.replaceChildren()
    field.setAttribute('aria-label',label+'结构图')
    field.setAttribute('role','group')
    network = make('svg',{class:'network','aria-hidden':'true'},field)
    grid = document.createElement('div')
    grid.className = 'stations'
    field.append(grid)
    core = null
    const cols = Math.ceil(rows.length/2)
    grid.style.setProperty('--cols',style==='serpentine'?cols:rows.length)
    if (style==='swim') VisitorLaunch.layout(grid)
    nodes = rows.map(([name,contents],i) => {
      const button = document.createElement('button')
      button.type='button'
      button.className='station'
      const tasks = contents.split('|')
      if (style==='serpentine') {
        button.style.setProperty('--col',i<cols ? i+1 : 2*cols-i)
        button.style.setProperty('--row',i<cols ? 1 : 2)
        if (i<cols) button.classList.add('above')
      }
      if (style==='radial') {
        button.style.setProperty('--col',i<cols?1:3)
        button.style.setProperty('--row',i<cols?i+1:2*cols-i)
      }
      const sub = tasks.map((t,k)=>`<span class="mapTask" style="--item:${k}">${t}</span>`).join('')
      if (style==='swim') VisitorLaunch.put(button,i)
      else button.innerHTML = `<span class="stationName">${name}</span><span class="mapLeaves">${sub}</span>`
      button.addEventListener('click', () => (lane || run).choose(i))
      grid.append(button)
      return button
    })
    if (style === 'radial') {
      core = document.createElement('button')
      core.className = 'mapCore'
      core.type='button'
      core.addEventListener('click',() => openLesson(run.current()))
      core.innerHTML='<b>AI</b><span></span><small>试做一题 ↗</small>'
      grid.append(core)
    }
    if (style==='swim') lane=VisitorLaunch.control(field,nodes,()=>run)
    draw()
    const delay=lane ? i => i>=8 && i<=12 ? 4350 : 3550 : style==='radial'?3550:5100
    run = sequence(field,lane?VisitorLaunch.order.length:rows.length,delay,announce,sendLight)
  }
  open(PublicMaps[0][0])
  observe(field)
  new ResizeObserver(() => {
    const b = field.getBoundingClientRect()
    if (Math.abs(b.width-width)>.45 || Math.abs(b.height-height)>.45) draw()
  }).observe(field)
  mobile.addEventListener('change',draw)
  picker.addEventListener('change', () => open(Number(picker.value),true))
  all('[data-map-shift]').forEach(button => button.addEventListener('click',() => {
    const next = (sheet + Number(button.dataset.mapShift) + PublicMaps.length)%PublicMaps.length
    open(PublicMaps[next][0],true)
  }))
  return open
}

;
// These are the four equal-sized groups in the local synthetic feedback
// example, in (batch, shop) order. Only approved, fictional sample text ships.
const SampleReview = [
  ['先复核版型。','两个批次、两个渠道都有人提到胸围。请版房对照封样与实测，再决定是否放宽。','overview','回看改版样衣',
    ['内搭一件薄衫后胸口绷紧。','胸围余量小，扣到中间时有拉扯。','按平时尺码买的，抬手时前胸有点紧。','穿针织衫后胸口难扣，肩宽合适。']],
  ['先查首批工艺。','品牌店和直播间都有反馈，但都来自首批。请品质核对这批的首件、实物和缝制工票。','case/9','追查布卷与工票',
    ['外套中间一颗盘扣缝得偏右，合上后门襟不平。','扣好后左右门襟错开，第二颗扣位似乎偏了。','','']],
  ['先核直播间的说法。','反馈横跨两批，却只出现在直播间。调出当时的手卡和样衣，核对“柔软”“垂感”与实物是否一致。','scene25','查看渠道协作图',
    ['','直播里说面料柔软，实物摸起来偏挺。','','直播展示的垂感和我收到的手感有差异。']],
  ['先回到原订单。','只有一笔相关反馈。先核实顾客拿到的尺码和要求，暂不据此调整整批工艺。','scene18','查看客服旅程',
    ['','','袖口遮住了手背，想要短一点。','']]
]

;(() => {
  const {$,all,sequence,select,accent,reveal,icon} = Film
  const groups = ['首批品牌店','首批直播间','次批品牌店','次批直播间']
  const issues = all('#issues button'), cells = all('.batches button')
  let topic = 0, quote = -1
  function readQuote(n) {
    const text = SampleReview[topic][4][n]
    select(cells,n)
    $('#reviewQuote').textContent = groups[n]+ (text ? '　“'+text+'”' : '的 4 笔签收单里，没有这类反馈。')
    if (topic===1 && n===0) $('#reviewQuote').textContent += ' 评价与退款同单同因，合计一笔。'
    accent($('#reviewQuote'))
  }
  const review = sequence($('#signals'), issues.length, 7000, index => {
    topic = index
    const [title, explanation, link, action, evidence] = SampleReview[index]
    const count = evidence.filter(Boolean).length
    select(issues,index)
    cells.forEach((cell,n) => {
      const matches = Boolean(evidence[n])
      cell.innerHTML = '<span class="orders">' + [0,1,2,3].map(k =>
        '<i class="'+(matches && k === index ? 'hit' : '')+'"></i>').join('')+'</span>' +
        '<span>'+(matches?'1':'0')+' / 4</span>'
      cell.setAttribute('aria-label',groups[n]+'，4 笔中有 '+(matches?1:0)+' 笔相关反馈，查看原文')
    })
    $('#signalRate').textContent = count*100/16 + '%'
    $('#signalCount').textContent = count+' 笔反馈 / 16 笔签收'
    $('#signalAction').textContent = title
    $('#signalReason').textContent = explanation
    $('#signalLink').href = '#'+link
    $('#signalLink').innerHTML = action+icon('across')
    readQuote(quote<0 ? evidence.findIndex(Boolean) : quote)
    quote = -1
    accent($('#signalAction'))
  })
  issues.forEach((b,i) => b.onclick = () => review.choose(i))
  cells.forEach((b,i) => b.onclick = () => {
    quote = i
    review.show(topic)
  })

  const photo = $('#photo'), field = $('#photoField'), divider = $('#divider')
  const formats = all('#formats button'), rooms = all('#backdrops button')
  function compare() {
    field.style.setProperty('--cut',divider.value+'%')
    divider.setAttribute('aria-valuetext','素底 '+divider.value+'%，场景 '+(100-Number(divider.value))+'%')
  }
  function openPhoto() {
    reveal(photo)
    $('.photoLayout').scrollTop=0
    compare()
    divider.focus({preventScroll:true})
  }
  rooms.forEach((node,i) => node.onclick = () => {
    select(rooms,i)
    field.style.setProperty('--scene',i*50+'%')
    if (Number(divider.value)>65) {
      divider.value='30'
      compare()
    }
  })
  formats.forEach((node,i) => node.onclick = () => {
    select(formats,i)
    const height = [1080,1440,1920][i]
    field.style.setProperty('--ratio',1080/height)
    $('#photoSize').textContent = '1080 × '+height
  })
  divider.addEventListener('input',compare)
  $('#makePhoto').onclick = openPhoto
  $('#backReport').onclick = () => photo.close()
})()

;
// Visitor calculations use fixed, fictitious orders from the YW-01 stories.
// No actual reservation, publication, approval or data transfer takes place.
;(() => {
  'use strict'
  const {$,all,select,sequence,observe,pathway,accent,reveal,icon} = Film

  const fee = $('#setupFee')
  const options = [
    ['整批顺延', () => 8 * 2 * 12, '8 件 × 2 天 × 12 元延期成本。','整批晚 2 天，须与收货方重新确认交期。'],
    ['拆成两批', () => 4 * 2 * 12 + 40, '4 件 × 2 天 × 12 元，另加运费 40 元。','先交 4 件，剩余 4 件晚 2 天。须确认客户能接受分批。'],
    ['更换外发厂', () => 8 * 14, '8 件 × 14 元追加加工费。','预计可按期交付。先确认替代厂的工艺、产能和运输时间。'],
    ['厂内换线', () => Number(fee.value), '8 件转回厂内，计一次换线准备费。','第 4 天可用产能仍有 36 件，等工厂确认才占位。']
  ]
  const optionButtons = options.map(([label],i) => {
    const button = document.createElement('button')
    button.innerHTML = `<span>${label}<small></small></span><strong></strong><span class="costRule"><i></i></span>`
    button.addEventListener('click', () => cost.show(i))
    $('#options').append(button)
    return button
  })
  let confirmed = false
  function capacity() {
    const button = $('#capacity')
    button.setAttribute('aria-pressed',String(confirmed))
    button.innerHTML = confirmed ? '撤回预演' + icon('reset') : '预演工厂确认' + icon('across')
    $('#capacityNote').textContent = confirmed ?
      '确认后，8 件转入厂内。第 4 天余量从 36 件变为 28 件。' : options[3][3]
  }
  function quote(index) {
    const prices = options.map(row => row[1]())
    const best = Math.min(...prices)
    const winner = prices.indexOf(best)
    select(optionButtons,index)
    optionButtons.forEach((node,i) => {
      $('strong',node).textContent = '¥' + prices[i]
      $('small',node).textContent = prices[i] === best ? '成本最低' : ''
      $('i',node).style.width = prices[i] / 2 + '%'
    })
    $('#feeValue').textContent = '¥' + fee.value
    fee.style.setProperty('--value',fee.value/2 + '%')
    fee.setAttribute('aria-valuetext',fee.value+' 元')
    $('#equation').textContent = options[index][2]
    $('#costCall').textContent = index === winner ?
      options[winner][0] + '成本最低，比整批顺延少 ¥' + (prices[0]-best) + '。' :
      options[winner][0] + '成本最低，比当前方案少 ¥' + (prices[index]-best) + '。'
    $('#capacity').hidden = index !== 3
    confirmed = false
    if (index === 3) capacity()
    else $('#capacityNote').textContent = options[index][3]
  }
  // Read the alternatives in the same order as the chart, starting at the base case.
  const cost = sequence($('#schedule'),4,6100,quote)
  function changeFee() {
    cost.show(3)
  }
  fee.addEventListener('input',changeFee)
  all('[data-fee]').forEach(button => button.addEventListener('click',() => {
    fee.value = button.dataset.fee
    changeFee()
  }))
  $('#capacity').addEventListener('click', () => {
    const next = !confirmed
    cost.show(3)
    confirmed = next
    capacity()
    accent($('#capacityNote'))
  })

  const campaigns = VisitorFacts.campaigns
  const formats = [
    ['点击率', d => 100*d.clicks/d.views, n => n+'%', 'A 版吸引了更多点击。','A 版获得 720 次点击，B 版获得 360 次。点击本身还不能说明实际收益。'],
    ['签收后退回', d => d.returns, n => n+' 件','A 版退了 3 件。','两组各签收 5 件。退货后，A 版实际留下 2 件，B 版留下 5 件。等观察期结束再核对结算。'],
    ['已结销售贡献', d => d.gain, n => '¥'+(n/100).toLocaleString('zh-CN',{minimumFractionDigits:2,maximumFractionDigits:2}),
      'B 版的已结贡献更高。','计入退货和费用后，B 版已结贡献多 789.28 元。下一轮可扩大样本，复测尺码说明对选购的影响。']
  ]
  const prints = all('.print')
  const lines = campaigns.map((_,i) => {
    const row = document.createElement('div')
    row.innerHTML = `${i?'B':'A'}<i><b></b></i><span></span>`
    $('#compareChart').append(row)
    return row
  })
  const metricButtons = all('#lens button')
  const comparison = sequence($('#studio'),3,6400,i => {
    const [metric,get,format,title,note] = formats[i]
    select(metricButtons,i)
    const values = campaigns.map(get)
    const maximum = Math.max(...values)
    const lead = i===1 ? Math.min(...values) : maximum
    lines.forEach((row,n) => {
      $('b',row).style.transform = 'scaleX(' + values[n]/maximum + ')'
      $('span',row).textContent = format(values[n])
      row.classList.toggle('lead',values[n]===lead)
      prints[n].classList.toggle('picked',values[n]===lead)
      $('strong',prints[n]).textContent = format(values[n])
    })
    $('#lensLabel').textContent = metric
    $('#lensHeading').textContent = title
    $('#lensNote').textContent = note
    accent($('#lensHeading'))
  })
  metricButtons.forEach((b,i) => b.addEventListener('click',() => comparison.choose(i)))

  visitorPlanning()

  // The field book and the consultation brief deliberately share the same topic identifiers.
  const topics = ['经营协同','企划生产','渠道履约','复盘拓展']
  let activeCase = 0, currentGroup = -1
  const questionBox = $('#questions')
  const choices = topics.map((name,i) => {
    const tab = document.createElement('button')
    tab.type = 'button'
    tab.textContent = name
    tab.addEventListener('click', () => chooseCase(i*5))
    $('#volumes').append(tab)
    return tab
  })
  function changeHash(hash) {
    if (location.hash === hash) return
    try { history.replaceState(null,'',hash) } catch { location.hash = hash }
  }
  function chooseCase(index,update = true) {
    if (!PublicCases[index]) return
    const [name,,roles,destination,cta,...rest] = PublicCases[index]
    const group = Math.floor(index/5)
    if (group !== currentGroup) {
      currentGroup = group
      select(choices,group)
      questionBox.replaceChildren()
      PublicCases.slice(5*group,5*group+5).forEach((row,i) => {
        const btn = document.createElement('button')
        const number = group*5 + i
        btn.innerHTML = `<span>${String(number+1).padStart(2,'0')}</span>${row[1]}${icon('across')}`
        btn.addEventListener('click',() => chooseCase(number))
        questionBox.append(btn)
      })
    }
    activeCase = index
    select(all('button',questionBox),index%5)
    $('#role').textContent = roles
    $('#caseQuestion').textContent = name
    $('#caseLink').href = '#'+destination
    $('#caseLink').innerHTML = cta+icon('beyond')
    const steps = rest.slice(0,3)
    pathway($('#proof'),steps.map(row=>row[0]), i => {
      $('#proofText').textContent = steps[i][1]
      accent($('#proofText'))
    },5900)
    if (update) {
      changeHash('#case/'+(index+1))
      const proof = $('.evidence')
      if (proof.getBoundingClientRect().top > innerHeight*.74) proof.scrollIntoView({block:'nearest'})
    }
  }
  chooseCase(0,false)
  observe($('#proof'))

  const subject = $('#subject'), brief = $('#brief')
  const contact = all('#liaison > *').map(node=>node.textContent.trim()).join('　')
  $('#briefContact').textContent = contact
  PublicCases.forEach((row,i) => subject.add(new Option(row[0]+' · '+row[1],String(i))))
  // Carry a visitor's question into the brief. Keep unfinished replies for
  // each topic separate and only in memory for the lifetime of this page.
  const drafts = new Map()
  let topic = 0, requested = null
  function switchTopic(next) {
    const current=$('#current'), aim=$('#expectation')
    drafts.set(topic,[current.value,aim.value])
    topic = next
    subject.value = String(next)
    const saved=drafts.get(next)
    current.value = saved?.[0] || ''
    aim.value = saved?.[1] || ''
  }
  subject.onchange = () => switchTopic(Number(subject.value))
  $('.discuss').addEventListener('click',() => {
    const chapter=$('#mainNav [aria-current="location"]')?.hash
    const index={'#overview':7,'#schedule':9,'#studio':11,'#stock':1,'#signals':10,
      '#cases':activeCase,'#maps':Number($('#mapLink').hash.split('/')[1])-1}
    requested = index[chapter] ?? null
  })
  function editBrief() {
    $('#briefTitle').textContent = '准备试点简报'
    $('#briefPreview').hidden = true
    $('#briefForm').hidden = false
    $('#copyStatus').textContent = ''
    brief.scrollTop = 0
    subject.focus({preventScroll:true})
  }
  all('[data-brief]').forEach(button => button.addEventListener('click',() => {
    const choice = button.closest('#cases') ? activeCase : requested ?? (drafts.size ? topic : activeCase)
    requested = null
    switchTopic(choice)
    reveal(brief)
    editBrief()
  }))
  $('#briefForm').addEventListener('submit',event => {
    event.preventDefault()
    const [name,question,roles,...info] = PublicCases[Number(subject.value)]
    const note = $('#current').value.trim()
    const aim = $('#expectation').value.trim()
    $('#briefText').value = [
      '曼斯塔 x MNGATA    服装企业试点简报', '',name+'　'+question,'建议参与岗位　'+roles,'',
      '目前做法与困难',note || '待与业务负责人核实当前用时、返工与差错。','',
      '希望改变什么',aim || '先选一项高频任务，对照原流程和 AI 辅助流程。','',
      '参考试点步骤（模拟案例，数量和金额仅供演示）',...info.slice(2,5).map(([step,text],i) => (i+1)+'．'+step+'　'+text),'',
      '建议记录',info.at(-1),'',
      '如何验收','选出常规、复杂与资料缺失的样本，记录现状。用相同口径复核两种流程，另留新样做独立验收。目标值、暂停条件和负责人由双方确认。','',
      '曼斯塔 x MNGATA　'+contact,
      '这是一份本地讨论稿，未向任何人发送。'
    ].join('\n')
    $('#briefTitle').textContent = '试点简报'
    $('#briefForm').hidden = true
    $('#briefPreview').hidden = false
    brief.scrollTop = 0
    $('#briefText').focus({preventScroll:true})
  })
  $('#amend').onclick = editBrief
  $('#saveBrief').onclick = () => {
    const url = URL.createObjectURL(new Blob(['\ufeff',$('#briefText').value], {type:'text/plain;charset=utf-8'}))
    const link = document.createElement('a')
    link.download = '曼斯塔-试点简报-'+PublicCases[Number(subject.value)][0]+'.txt'
    link.href = url
    link.click()
    setTimeout(() => URL.revokeObjectURL(url),1500)
    $('#copyStatus').textContent = '已请求下载 TXT，内容仅保留在本机。'
  }
  $('#copyBrief').onclick = async () => {
    try {
      await navigator.clipboard.writeText($('#briefText').value)
      $('#copyStatus').textContent = '简报已复制，可粘贴到文档或会话中。'
    } catch {
      $('#briefText').select()
      $('#copyStatus').textContent = '浏览器未允许自动复制。已选中简报，请使用系统复制功能。'
    }
  }
  for (const row of all('#offers details')) row.addEventListener('toggle',() => {
    if (row.open) for (const other of all('#offers details')) if (other!==row) other.open=false
  })
  const openMap = businessDiagrams(changeHash)
  const oldSections = {planning:'overview',sop:'overview',quality:'overview',cost:'schedule',swim:'scene11',
    bench:'studio',examples:'maps',profit:'studio',trace:'signals',cockpit:'case/14',handoffs:'scene11',tasks:'scene24',
    systems:'scene22',training:'scene12',about:'services',auto:'maps',solutions:'maps',departments:'scene24'}
  function navigate() {
    const original = location.hash.slice(1)
    let key = original
    if (Object.hasOwn(oldSections,key)) {
      key = oldSections[key]
      changeHash('#'+key)
    }
    if (/^case\/([1-9]|1\d|20)$/.test(key)) {
      chooseCase(Number(key.split('/')[1])-1,false)
      $('#cases').scrollIntoView()
    } else if (/^scene\d+$/.test(key)) {
      openMap(Number(key.slice(5)))
      $('#maps').scrollIntoView()
    } else if (/^office(?:\/|$)/.test(key)) {
      // A saved employee fragment never changes the public bundle being run.
      changeHash('#home')
      if ($('[data-employee]').getAttribute('href')==='#staff') reveal($('#staff'))
      else location.assign('/')
    } else if (original !== key) {
      document.getElementById(key)?.scrollIntoView()
    }
  }
  addEventListener('hashchange',navigate)
  // Special fragments have no element of their own. Following one twice must
  // still work after the visitor scrolls away and returns via the same link.
  document.addEventListener('click',e => {
    const link = e.target.closest('a[href^="#"]')
    if (link && link.hash === location.hash && /^#(case\/|scene\d)/.test(link.hash)) navigate()
  })
  navigate()
})()
