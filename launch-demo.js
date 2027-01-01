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
