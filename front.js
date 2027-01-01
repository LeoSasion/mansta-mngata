// Public viewing only. No session, ledger, or client-side copy of the employee application.
const Film = (() => {
  'use strict'
  const $ = (selector, parent = document) => parent.querySelector(selector)
  const all = (selector, parent = document) => Array.from(parent.querySelectorAll(selector))
  const reduced = matchMedia('(prefers-reduced-motion: reduce)')
  const home = $('#home'), rail = $('#rail'), mast = $('.mast'), menu = $('.menu')
  const sections = all('main > section,footer')
  const nav = all('#mainNav a,.discuss')
  const cycles = new Map()
  const icon = name => `<svg aria-hidden="true"><use href="#${name}"/></svg>`
  const select = (buttons, index) => buttons.forEach((button, i) =>
    button.setAttribute('aria-pressed', String(i === index)))
  const front = () => !document.hidden && !$('dialog[open]') && menu.getAttribute('aria-expanded') !== 'true'

  // Each scene keeps its own reading time. Background tabs, open dialogs and
  // offscreen chapters hold no timers. A human choice stays put on return.
  function sequence(panel, steps, delay, render, play = null) {
    cycles.get(panel)?.cancel()
    let chosen = 0, timer = 0, held = false, running = false, stopLight
    const count = () => typeof steps === 'function' ? steps() : steps
    function cancel() {
      clearTimeout(timer)
      if (stopLight) stopLight()
      stopLight = null
      running = false
    }
    function refresh(restart = false) {
      const on = panel.classList.contains('inShot') && front() && !held && !reduced.matches
      if (on === running && !restart) return
      cancel()
      panel.toggleAttribute('data-manual', held || !front())
      panel.classList.toggle('rolling', on)
      if (!on) return
      running = true
      const duration = typeof delay === 'function' ? delay(chosen) : delay
      stopLight = play?.(chosen, duration)
      timer = setTimeout(() => show((chosen + 1) % count(), false), duration)
    }
    function show(index, manual = true) {
      if (!Number.isInteger(index) || index < 0 || index >= count()) return
      chosen = index
      held = manual
      render(chosen, manual)
      refresh(true)
    }
    function choose(index) {
      show(index, !(held && index === chosen))
    }
    const watch = {show, choose, refresh, cancel, current: () => chosen, manual: () => held}
    cycles.set(panel, watch)
    show(0, false)
    return watch
  }
  function sync() {
    document.documentElement.classList.toggle('still', !front())
    for (const cycle of cycles.values()) cycle.refresh()
    if (!front()) $('#contact').setAttribute('data-manual', '')
    else $('#contact').removeAttribute('data-manual')
  }
  function accent(node) {
    if (!reduced.matches && node.isConnected && node.getBoundingClientRect().top < innerHeight)
      node.animate([{opacity:.54, transform:'translateY(4px)'}, {opacity:1, transform:'translateY(0)'}],
                   {duration:480,easing:'cubic-bezier(.22,.72,.2,1)'})
  }
  // The lead travels on the actual baseline and hands off at its destination.
  function travel(panel, index, duration) {
    const buttons = all('button',panel)
    if (index >= buttons.length - 1) return
    const center = i => i === 0 ? 6 : i === buttons.length-1 ? panel.clientWidth-6 :
      buttons[i].offsetLeft+buttons[i].offsetWidth/2
    const from = center(index), width = center(index + 1) - from
    if (width <= 0) return
    const beam = $('i',panel)
    beam.style.left = from + 'px'
    beam.style.width = width + 'px'
    const time = Math.min(1500,duration*.38)
    const light = beam.animate([
      {backgroundPosition:'100% 0',opacity:0},
      {backgroundPosition:'86% 0',opacity:1,offset:.14},
      {backgroundPosition:'0% 0',opacity:1}
    ],{duration:time,delay:duration-time,easing:'cubic-bezier(.24,.42,.46,1)',fill:'both'})
    return () => light.cancel()
  }
  function pathway(panel, labels, render, duration = 4200) {
    panel.replaceChildren()
    const mark = document.createElement('i')
    panel.append(mark)
    const buttons = labels.map((label, index) => {
      const button = document.createElement('button')
      button.type = 'button'
      button.textContent = label
      button.addEventListener('click', () => track.choose(index))
      panel.append(button)
      return button
    })
    const track = sequence(panel, labels.length, duration, (i, manual) => {
      select(buttons,i)
      render(i,manual)
    }, (i,d) => travel(panel,i,d))
    return track
  }
  function observe(node) { sights.observe(node) }
  const sights = new IntersectionObserver(entries => {
    for (const entry of entries) {
      const panel = entry.target
      panel.classList.toggle('inShot',entry.isIntersecting)
      cycles.get(panel)?.refresh()
    }
  }, {rootMargin:'-9% 0px -12% 0px'})
  // One foreground image for the first paint. The other images are requested
  // when they can be seen, not because a hidden chapter mentions a URL.
  const near = new IntersectionObserver(entries => {
    for (const {target,isIntersecting} of entries) {
      if (!isIntersecting) continue
      target.classList.add('loaded')
      all('.panorama',target).forEach(p => p.classList.add('loaded'))
      near.unobserve(target)
    }
  },{rootMargin:'0px 0px -6px 0px'})
  sections.forEach(section => {
    observe(section)
    if (section !== home) near.observe(section)
  })

  const frames = all('.frame'), covers = all('.cover'), tabs = all('#rail button')
  const reel = sequence(home,tabs.length,i => i === 0 ? 10500 : 8200,(i,manual) => {
    frames[i].classList.add('loaded')
    frames.forEach((el,n) => {
      el.classList.toggle('on',n===i)
      covers[n].classList.toggle('on',n===i)
      covers[n].inert = n!==i
      covers[n].setAttribute('aria-hidden',String(n!==i))
    })
    select(tabs,i)
    tabs.forEach((tab,n) => tab.title = n===i && manual ? '再次选择，恢复轮播' : tab.textContent.slice(2))
  }, (i,duration) => {
    rail.style.setProperty('--rail-duration',duration+'ms')
    rail.classList.add('rolling')
    // Start loading the next shot shortly before the dissolve.
    const next = frames[(i+1)%frames.length]
    const wait = setTimeout(() => next.classList.add('loaded'), duration-2450)
    return () => { clearTimeout(wait); rail.classList.remove('rolling') }
  })
  tabs.forEach((tab,i) => tab.addEventListener('click', () => reel.choose(i)))
  lightWeave(home,rail,reduced,$)

  const seams = all('.seams button'), versions = all('#versions button')
  const handoff = [
    ['客服汇总','设计改版','样衣实测','渠道核对','售后回查'],
    ['客服按原订单核对尺码，合并同单同因的评价和退换记录。','版房把新样 M 码胸围由 108 调至 112 厘米，原工艺单留档。','品质按新版规格重新测量、试穿。退修后要重新实测。','新样封样后，运营和客服一起复核详情页与选码说明。','售后按购买时的版本回查。新客看到新尺码，旧单仍能找到原表。'],
    ['核对 16 笔签收单。4 笔胸围反馈分布在两个批次。','版房复核原规格 108 厘米，先区分版型问题与单批偏差。','车间清点旧版在制品，保留工票和原尺码标识。','旧版仍按原规格展示，逐一核对页面、问答和货签。','客服从订单找到当时的样衣版次，按顾客实际收到的尺码沟通。']
  ]
  const details = ['立领高度与领口松量，按对应版次复量。','盘扣位置与间距，对照工艺单逐个检查。','下摆云纹的走向与密度，对照封样确认。']
  let version = 1
  function setSeam(i) {
    select(seams,i)
    $('.swatch').className = 'swatch crop'+i
    $('#seamText').textContent = details[i]
    accent($('#seamText'))
  }
  const pattern = pathway($('#patternFlow'),handoff[0],i => {
    const note = $('#patternNote')
    note.textContent = handoff[version ? 1 : 2][i]
    setSeam([0,1,2,1,0][i])
    accent(note)
  }, 4850)
  observe($('#patternFlow'))
  seams.forEach((button,i) => {
    button.append(document.createElement('i'))
    button.addEventListener('click',() => {
      pattern.show(i)
    })
  })
  versions.forEach((button,i) => button.addEventListener('click',() => {
    version = i
    select(versions,i)
    $('#measureValue').textContent = i ? '112' : '108'
    $('#versionResult').textContent = i ? '新样需重新实测、试穿与封样。旧版在制品仍用原标识。' : '旧版货仍用原规格。店铺和客服按顾客购买时的尺码表核对。'
    pattern.show(i ? 1 : 2)
    accent($('.measure'))
  }))

  function toggleMenu(open) {
    menu.setAttribute('aria-expanded', String(open))
    menu.setAttribute('aria-label',open ? '关闭导航' : '打开导航')
    // The menu shadow is visual only. Dismissing it must not trigger a
    // chapter link, slide switch or calculator underneath the finger.
    $('main').inert = $('#contact').inert = open
    sync()
    track()
  }
  menu.addEventListener('click', event => {
    const opening=menu.getAttribute('aria-expanded')!=='true'
    toggleMenu(opening)
    if (opening && !event.detail) $('#mainNav a').focus({preventScroll:true})
  })
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && menu.getAttribute('aria-expanded') === 'true') {
      toggleMenu(false)
      menu.focus()
    }
  })
  document.addEventListener('click', event => {
    if (menu.getAttribute('aria-expanded') === 'true' && !menu.contains(event.target)) toggleMenu(false)
    if (event.target.closest('a[href="#home"]')) reel.show(0,false)
  })
  document.addEventListener('focusin',event => {
    if (menu.getAttribute('aria-expanded') === 'true' && !mast.contains(event.target)) toggleMenu(false)
  })
  const compact = matchMedia('(max-width: 1000px)')
  compact.addEventListener('change',() => toggleMenu(false))
  let tracking = false
  function align() {
    tracking = false
    const line = innerHeight*.48
    let active = sections.findLast(s => s.getBoundingClientRect().top < line)
    mast.classList.toggle('solid',scrollY > 36 || menu.getAttribute('aria-expanded') === 'true')
    for (const link of nav) {
      if (link.hash.slice(1)===active?.id) link.setAttribute('aria-current','location')
      else link.removeAttribute('aria-current')
    }
  }
  function track() {
    if (!tracking) { tracking=true; requestAnimationFrame(align) }
  }
  addEventListener('scroll',track,{passive:true})
  addEventListener('resize',track)
  addEventListener('pageshow',() => { track(); sync() })
  document.addEventListener('visibilitychange',sync)
  reduced.addEventListener('change',sync)
  align()

  function reveal(dialog) {
    toggleMenu(false)
    if (!dialog.open) dialog.showModal()
    dialog.scrollTop = 0
    sync()
  }
  for (const dlg of all('dialog')) {
    $('.close',dlg).addEventListener('click',() => dlg.close())
    dlg.addEventListener('close',sync)
    dlg.addEventListener('click',e => {
      if (e.target.closest('a[href]')) dlg.close()
      if (e.target !== dlg) return
      const r = dlg.getBoundingClientRect()
      if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) dlg.close()
    })
  }
  const employee = $('[data-employee]')
  if (employee.getAttribute('href') === '#staff') {
    if (location.protocol === 'file:' || ['localhost','127.0.0.1','[::1]'].includes(location.hostname)) {
      $('#localLogin').href = 'http://127.0.0.1:8818/'
      $('#localLogin').hidden = $('#localHint').hidden = false
    }
    employee.addEventListener('click',e => {
      e.preventDefault()
      reveal($('#staff'))
    })
  }
  return {$,all,select,sequence,observe,pathway,accent,reduced,reveal,icon,track}
})()
