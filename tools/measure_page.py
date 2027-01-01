"""One local, cold Chrome page measurement in a new browser. No published site.

python tools/capped.py python -X utf8 tools/measure_page.py --entry single
python tools/capped.py python -X utf8 tools/measure_page.py --entry web --width 390
python tools/capped.py python -X utf8 tools/measure_page.py --cycles 3
"""
import argparse
import contextlib
import functools
import http.server
import json
import os
from pathlib import Path
import re
import threading
from urllib.parse import urlsplit

import psutil
from playwright.sync_api import sync_playwright


class Site(http.server.SimpleHTTPRequestHandler):
    """Expose only the local static build on a random loopback port."""
    def log_message(self, *args):
        pass

    def send_head(self):
        name = urlsplit(self.path).path[1:] or 'index.html'
        if not re.fullmatch(r'[\w-]+\.(html|js|css|webp)', name):
            return self.send_error(404)
        path = Path(self.directory) / name
        if path.is_symlink() or not path.is_file():
            return self.send_error(404)
        self.path = '/' + name
        return super().send_head()

    def copyfile(self, source, outputfile):
        with contextlib.suppress(ConnectionAbortedError, ConnectionResetError, BrokenPipeError):
            super().copyfile(source, outputfile)


@contextlib.contextmanager
def local_url(root, entry):
    if entry == 'single':
        yield (root / '曼加塔-经营版.html').resolve(strict=True).as_uri()
        return
    docs = (root / ('docs' if entry == 'visitor' else 'local-runtime/prototype')).resolve(strict=True)
    server = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Site, directory=docs))
    with server:
        worker = threading.Thread(target=server.serve_forever, daemon=True)
        worker.start()
        try:
            yield f'http://127.0.0.1:{server.server_port}/'
        finally:
            server.shutdown()
            worker.join()


def mib(n):
    return round(n / 1048576, 2)


def private_memory(browser_session):
    # Private committed bytes, not RSS, GPU VRAM, or JS heap.
    by_type = {}
    for proc in browser_session.send('SystemInfo.getProcessInfo')['processInfo']:
        try:
            n = psutil.Process(proc['id']).memory_info().private
        except psutil.NoSuchProcess:
            continue
        name = proc['type']
        by_type[name] = by_type.get(name, 0) + n
    return {**{k: mib(v) for k, v in by_type.items()}, 'total': mib(sum(by_type.values()))}


OBSERVE = """() => {
 const m=window.__lab={lcp:0,cls:0}
 new PerformanceObserver(list=>{
   for(const x of list.getEntries())m.lcp=Math.round(x.startTime)
 }).observe({type:'largest-contentful-paint',buffered:true})
 new PerformanceObserver(list=>{
   for(const x of list.getEntries())if(!x.hadRecentInput)m.cls+=x.value
 }).observe({type:'layout-shift',buffered:true})
}"""

SNAPSHOT = """() => {
 const all=s=>Array.from(document.querySelectorAll(s))
 const nav=performance.getEntriesByType('navigation')[0]
 const fcp=performance.getEntriesByName('first-contentful-paint')[0]
 const resources=performance.getEntriesByType('resource')
  .filter(x=>/^https?:/.test(x.name)&&!x.name.endsWith('/favicon.ico'))
 return {
  sampledMs:Math.round(performance.now()),fcpMs:fcp?Math.round(fcp.startTime):null,
  lcpAtSampleMs:window.__lab.lcp,clsAtSample:+window.__lab.cls.toFixed(5),
  domLoadedMs:Math.round(nav.domContentLoadedEventEnd),loadMs:Math.round(nav.loadEventEnd),
  mainBytes:nav.decodedBodySize,
  resources:resources.map(x=>[x.name.split('/').pop().split('?')[0],x.decodedBodySize]),
  elements:all('*').length,canvasPixels:all('canvas').reduce((n,c)=>n+c.width*c.height,0),
  inlineStyleChars:all('style').reduce((n,e)=>n+(e.firstChild?.length||0),0),
  overflow:Math.max(0,document.documentElement.scrollWidth-innerWidth)
 }
}"""


def visit_desks(page, session, processes, cycles):
    """Exercise the saved demo in an empty, offline context, returning home at each stop."""
    result = []

    def step(js, dwell=120):
        page.evaluate('() => {' + js + '}')
        page.wait_for_timeout(dwell)

    def chapter(name):
        page.evaluate("n => document.getElementById(n).scrollIntoView({behavior:'instant'})", name)
        page.wait_for_function("n => document.getElementById(n).classList.contains('inShot')", arg=name)

    def note(label):
        page.evaluate("() => {scrollTo({top:0,behavior:'instant'});setPaused(true)}")
        page.wait_for_function("home.classList.contains('inShot') && !document.querySelector('dialog[open]')")
        page.wait_for_timeout(400)
        dom = page.evaluate("""() => ({
          canvasPixels: [...document.querySelectorAll('canvas')].reduce((n,c)=>n+c.width*c.height,0),
          elements: document.getElementsByTagName('*').length,
          running: document.getAnimations().filter(a=>a.playState==='running').length
        })""")
        session.send('HeapProfiler.collectGarbage')
        heap = session.send('Runtime.getHeapUsage')['usedSize']
        result.append(dict(note=label, **dom, heapMiB=mib(heap), privateMiB=private_memory(processes),
                           **session.send('Memory.getDOMCounters')))

    note('main')
    for i in range(cycles):
        step("OfficeUI.open('home')")
        for destination in ('log', 'trails', 'story', 'coach:0:plan', 'coach', 'compare', 'daily', 'review:1', 'home'):
            step(f"OfficeUI.navigate('{destination}')")
        step("OfficeUI.step('clock',[String(OfficeUI.state.rows.length)])")
        step("OfficeUI.dismiss();OfficeUI.step('spot')")
        step("OfficeUI.leave()")
        note(f'office{i}')

        for destination in ('work', 'flow', 'systems', 'report', 'shift', 'work'):
            step(f"StationDesk.show('{destination}','07-04',0)", 240)
        step("document.querySelector('#workSuite').close()")
        note(f'station{i}')

        chapter('bench')
        step('openTool(3)')
        page.wait_for_function("mediaState==='ready' && document.querySelector('#finish').width>200")
        page.locator('#generate').click()
        # Waiting for a node handle would pin this detached preview through
        # the test harness, even after the application's close handler ran.
        page.wait_for_function("!!document.querySelector('#previews canvas')")
        page.keyboard.press('Escape')
        step('openTool(5)')
        step('openTool(3)')
        note(f'poster{i}')

        for op in ('Journey.openDirectory()', 'RunDesk.hub()', 'SeasonDesk.open()'):
            step(op)
            step('dialog.close()')
        note(f'directory{i}')
        for name in ('swim', 'quality', 'cost', 'sop', 'examples', 'scene25',
                     'scene24', 'scene20', 'scene21', 'systems', 'scene12', 'contact'):
            chapter(name)
            page.wait_for_timeout(190)
        note(f'diagrams{i}')
    page.wait_for_timeout(2100)
    note('idle')
    return result


def measure(pw, root, entry, width, target, cycles=0):
    with local_url(root, entry) as url:
        browser = pw.chromium.launch(channel='chrome', headless=True, args=[
            '--disable-background-networking', '--disable-default-apps', '--disable-component-update'])
        try:
            mobile = width < 801
            size = {'width': width, 'height': 844 if mobile else 900}
            ctx = browser.new_context(viewport=size, is_mobile=mobile, has_touch=mobile,
                                      device_scale_factor=1, reduced_motion='no-preference')
            if entry == 'single':
                ctx.set_offline(True)
            page = ctx.new_page()
            errors = []
            page.on('pageerror', lambda e: errors.append(e.message[:160]))
            page.add_init_script('(' + OBSERVE + ')()')
            processes = browser.new_browser_cdp_session()
            session = ctx.new_cdp_session(page)
            session.send('Performance.enable')
            page.goto(url + ('#office/home' if target == 'office' else ''), wait_until='domcontentloaded',
                      timeout=60000)
            indicator = ('#workroom[open] .ofMain .ofCanvas' if target == 'office'
                         else '#home.inShot #rail button')
            if entry == 'visitor':
                page.wait_for_function("""indicator=>typeof Film!=='undefined' &&
                    document.querySelector(indicator) && document.querySelectorAll('#options button').length===4""",
                    arg=indicator)
            else:
                page.wait_for_function("""indicator=>window.opsReady && typeof syncPlayback==='function'
                    && document.querySelector(indicator)!==null""", arg=indicator)
            ready = page.evaluate("""()=>new Promise(resolve=>requestAnimationFrame(()=>
                requestAnimationFrame(()=>resolve(Math.round(performance.now())))))""")
            page.wait_for_load_state('load')
            # A ready control can still be waiting for its first composited frame.
            page.wait_for_function("performance.getEntriesByName('first-contentful-paint').length>0")
            page.wait_for_timeout(1200)
            metrics = page.evaluate(SNAPSHOT)
            if errors or metrics['overflow'] or metrics['fcpMs'] is None:
                raise RuntimeError((errors, metrics))
            counters = {m['name']: m['value'] for m in session.send('Performance.getMetrics')['metrics']}
            before = private_memory(processes)
            session.send('HeapProfiler.collectGarbage')
            heap = session.send('Runtime.getHeapUsage')['usedSize']
            result = dict(chrome=browser.version, entry=entry, target=target, size=size,
                        readyMs=ready, visibleReadyMs=max(ready, metrics['fcpMs']),
                        bodyBytes=metrics['mainBytes'] + sum(n for _, n in metrics['resources']),
                        **metrics, layouts=counters['LayoutCount'],
                        layoutObjects=int(counters['LayoutObjects']),
                        scriptMs=round(1000 * counters['ScriptDuration']),
                        styleMs=round(1000 * counters['RecalcStyleDuration']),
                        heapMiB=mib(heap), beforeGcMiB=before,
                        privateMiB=private_memory(processes),
                        **session.send('Memory.getDOMCounters'))
            if cycles:
                result['cycles'] = visit_desks(page, session, processes, cycles)
                if errors:
                    raise RuntimeError(errors)
            return result
        finally:
            browser.close()


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--entry', choices=['web', 'single', 'visitor'], default='single')
    parser.add_argument('--width', type=int, choices=[390, 1440], default=1440)
    parser.add_argument('--target', choices=['home', 'office'], default='home')
    parser.add_argument('--root', type=Path, default=Path(__file__).resolve().parents[1])
    parser.add_argument('--cycles', type=int, choices=(1, 3), help='Also measure repeated offline desktop visits')
    args = parser.parse_args()
    if os.name != 'nt' or not os.environ.get('PERF_JOB'):
        parser.error('For Windows private bytes, use python tools/capped.py python tools/measure_page.py')
    if args.cycles and (args.entry, args.width, args.target) != ('single', 1440, 'home'):
        parser.error('The visit sequence starts from the 1440px offline homepage.')
    if args.entry == 'visitor' and args.target != 'home':
        parser.error('The public website never loads the employee workbench.')
    with sync_playwright() as pw:
        print(json.dumps(measure(pw, args.root, args.entry, args.width, args.target, args.cycles), ensure_ascii=False))
