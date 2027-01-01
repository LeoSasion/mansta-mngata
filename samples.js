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
