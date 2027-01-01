"""Responsive checks for the public showcase; this is not a speed test."""
from playwright.sync_api import sync_playwright
from visitor import open_entry, clean
import sys


SIZES=('320x640','360x732','390x844','430x932','667x375','768x1024','820x1180','844x390',
       '1001x720','1024x768','1280x720','1440x900','1604x901','1920x1080','2560x1080')

GEOMETRY="""async () => {
  const {$,all}=Film, header=$('.mast'), picker=$('#mapPicker')
  const box=e=>e.getBoundingClientRect(), seen=new Set()
  const check=(flag,msg)=>{if(!flag) seen.add(msg)}
  const bounds=(node,desc) => {
    let rect=box(node)
    if(rect.width<1 || rect.height<1) return
    check(rect.left>=-1 && rect.right<=innerWidth+1,desc+' beyond viewport '+Math.round(rect.left)+'..'+Math.round(rect.right))
  }
  check(document.documentElement.scrollWidth<=innerWidth+1,'page wider than viewport')
  const nav=all('.mast .brand,.mast .entry, #mainNav').filter(n=>box(n).width).sort((a,b)=>box(a).left-box(b).left)
  nav.forEach((el,i) => {
    bounds(el,'header')
    if(i)check(box(nav[i-1]).right<=box(el).left,'overlap on header')
  })
  for (const [i,b] of all('#rail button').entries()){
    b.click()
    const caption=$('.cover.on')
    bounds(caption,'scene '+i)
    check(box(caption).top>=box(header).height-1,'scene '+i+' hits header')
    check(box($('.action',caption)).bottom<box($('.railArea')).top-2,'scene '+i+' hits timeline')
  }
  if(innerWidth<=1000){
    $('.menu').click()
    for(const el of all('#mainNav a'))bounds(el,'menu')
    $('.menu').click()
  }
  for(const item of all('main :is(button,select,input,a,.entry,h2,strong), footer a, .colophon')){
    if(!item.closest('#diagram'))bounds(item,'control '+(item.id||item.textContent.trim().slice(0,12)))
  }
  for(const group of all('#volumes button')){
    group.click()
    for (const question of all('#questions button')){
      question.click()
      for(const el of all('#proof button,.caseActions a,.caseActions button')){
        bounds(el,'case '+el.textContent)
        check(el.scrollWidth<=el.clientWidth+2,'case text overflow '+el.textContent)
      }
    }
  }
  for (const option of picker.options) {
    picker.value=option.value
    picker.dispatchEvent(new Event('change'))
    const shape=$('#maps').dataset.plate
    if(shape!=='swim'){
      for(const item of all('.stationName,.mapTask')){
        bounds(item,option.value+' '+item.textContent)
        if(item.clientWidth)check(item.scrollWidth<=item.clientWidth+2,option.value+' clipped '+item.textContent)
      }
    }
    for (const el of all('.trace')){
      const d=el.getAttribute('d')
      check(!/undefined|NaN/.test(d)&&el.getTotalLength()>0,option.value+' invalid wire')
    }
  }
  $('#askPlan').click()
  $('.tryCases button').click()
  for(const node of all('#tunePlan select,#financeNote b,#askPlan,.tryCases button')) bounds(node,'planner')
  $('#askPlan').click()
  $('#makePhoto').click()
  for(const fmt of all('#formats button')){
    fmt.click()
    const photo=$('#photo')
    $('.photoLayout').scrollTop=5000
    check(box($('.close',photo)).top>=box(photo).top,'hidden close control')
    for (const node of all('#photoField,#backdrops,#formats,#backReport'))bounds(node,'photo')
  }
  $('#photo').close()
  $('#tryLesson').click()
  const selector=$('#lessonGroup')
  for(const option of selector.options) {
    selector.value=option.value
    selector.dispatchEvent(new Event('change'))
    for(const el of all('#lesson :is(button,select,h2,dd,a)')) bounds(el,'lesson '+selector.value)
  }
  $('#lesson').close()
  $('[data-brief]').click()
  for(const el of all('#brief :is(select,button,textarea)'))bounds(el,'brief')
  bounds($('#briefContact'),'contact in brief')
  bounds($('#liaison'),'contact in footer')
  $('#brief').close()
  return Array.from(seen)
}"""


def run(browser,sizes):
    w,h=map(int,sizes[0].split('x'))
    page,errors,seen=open_entry(browser,w,'web',height=h)
    issues={}
    for size in sizes:
        width,height=map(int,size.split('x'))
        page.set_viewport_size({'width':width,'height':height})
        page.evaluate("window.scrollTo({top:0,behavior:'instant'})")
        # Allow the responsive listeners to close a menu or repaint a diagram.
        page.evaluate("() => new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve(true))))")
        result=page.evaluate(GEOMETRY)
        if result:
            issues[size]=result
        print(size, result[:8] or 'OK',flush=True)
    clean(page,errors,seen)
    assert not issues, str(issues)[:700]


if __name__=='__main__':
    with sync_playwright() as pw:
        browser=pw.chromium.launch(channel='chrome')
        try:
            run(browser,sys.argv[1:] or SIZES)
        finally:
            browser.close()
