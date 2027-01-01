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
