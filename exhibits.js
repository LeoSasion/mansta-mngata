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
