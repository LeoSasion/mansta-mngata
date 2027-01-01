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
