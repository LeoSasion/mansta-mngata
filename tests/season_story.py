"""The presentation and the editable desk must agree at every takeover point."""
import os
from pathlib import Path
from details import ROOT, sync_playwright, visit


def walkthrough(browser, src, width, height, reduced=False):
    entry=(ROOT/src).as_uri()
    p,issues=visit(browser,entry+'#season',width,height)
    p.set_default_timeout(14000)
    net=[]
    p.on('request',lambda r:net.append(r.url) if r.url.startswith(('http:','https:')) else None)
    if reduced:p.emulate_media(reduced_motion='reduce')
    def snap(name):
        dialog=p.locator('dialog[open]').first
        assert not issues,issues
        assert p.evaluate("""()=>[...document.querySelectorAll('html,dialog[open],.snShell,.snChapters,.snReadout,.snFilmControls,.snTop,.snFoot,.snCaption')].every(n=>n.scrollWidth<=n.clientWidth+2)"""),(width,name)
        if (folder:=os.getenv('PILOT_SHOTS')) and src.startswith('曼'):
            p.mouse.move(1,1)
            dialog.screenshot(path=Path(folder)/f'{width}-season-{name}.png',animations='disabled')
    def cue(name):p.click(f'[data-cue="{name}"]')
    def slide(n):
        p.locator('[name=position]').evaluate("(el,n)=>{el.value=n;el.dispatchEvent(new Event('input',{bubbles:true}))}",n)
        assert p.url.endswith('/story/'+str(n))
    def take(k):
        with p.expect_event('load',timeout=54000):
            p.click('[data-cue=take]')
        p.wait_for_selector('.snShell[data-view=desk]')
        assert p.evaluate("RunDesk.cycles().at(-1).state.trail.length")==k
    try:
        p.click('#close')
        p.click('#directory')
        p.click('.snDoor')
        p.click('[data-sn=story]')
        p.wait_for_selector('.snChapters')
        assert p.locator('.snCast').count()==10 and not p.evaluate('RunDesk.started()')
        if reduced:
            assert not p.locator('.snRunning').count()
            cue('pause')
        else:
            assert p.locator('.snRunning').count()
            assert p.locator('.snTrails linearGradient').count()==2
        p.select_option('[name=pace]','1550')
        first=p.url
        p.wait_for_function('s=>location.href!==s',arg=first,timeout=10000)
        cue('pause')
        assert not p.locator('.snRunning').count()
        cue('section:1')
        assert '锁库' in p.inner_text('.snBillboard')
        cue('next');cue('previous')
        snap('story')
        cue('node:3')
        assert '整修放回' in p.inner_text('.snBillboard')
        slide(39)
        assert '282' in p.inner_text('.snCueCaption')
        cue('next')
        assert p.url.endswith('/story/1')
        cue('previous')
        assert p.url.endswith('/story/39')
        cue('pause')
        p.wait_for_function("location.hash.endsWith('story/1')||location.hash.endsWith('story/2')",timeout=9500)
        slide(12)
        assert '回执未明' in p.inner_text('.snBillboard')
        assert not p.evaluate('RunDesk.started()')
        snap('timeout')
        if width==1440:
            assert p.evaluate("""()=>{const walk=SeasonStory.create();return walk.frames.every(({e})=>{
              const {selected}=walk.cut(e.seq)
              return RunDesk.verifyArchive(selected).orders===1
            })}""")
        p.reload(timeout=55000)
        p.wait_for_selector('.snBillboard')
        assert not p.locator('.snRunning').count() and p.url.endswith('/story/12')
        take(12)
        assert p.locator('[data-op=confirm]').count() and not p.locator('[data-op=refund]').count()
        assert p.locator('.snLesson').count()
        cue_button=p.locator('[data-sn=example]')
        cue_button.click()
        assert p.locator('.snExample[data-op=confirm]').count()
        p.click('[data-op=bounce]')
        assert not p.locator('.snLesson').count()
        assert p.locator('[data-op=refund]').count()
        assert p.evaluate("RunDesk.cycles()[0].state.trail.at(-1).label.includes('明确失败')")
        snap('branch')
        before=p.evaluate('JSON.stringify(RunDesk.archiveData())')
        p.click('[data-sn=scenes]')
        p.click('[data-sn=story]')
        slide(30)
        assert not p.locator('[data-cue=take]').count()
        if width in [1440,375]:
            with p.context.expect_page() as pending:
                p.click('.snTake a[rel=noopener]')
            other=pending.value
            other.wait_for_selector('[data-cue=take]',timeout=35000)
            assert other.url.endswith('/story/30') and other.evaluate('opener===null && !RunDesk.started()')
            with other.expect_event('load',timeout=45000):
                other.click('[data-cue=take]')
            other.wait_for_selector('[data-op=take]',timeout=15000)
            assert other.evaluate('RunDesk.cycles()[0].state.periods.length===1')
            other.close()
        p.click('#close')
        assert p.evaluate('JSON.stringify(RunDesk.archiveData())')==before
        assert not issues and not net,(issues,net)
        print(width,src,'motion',not reduced,'story loop, pause, role jump, resume, isolated takeover OK',flush=True)
    except Exception:
        print('step',width,p.url[-56:],issues,p.evaluate("document.querySelector('dialog[open]')?.innerText.slice(0,460)"))
        raise
    finally:
        p.close()


def manual(browser,w,h):
    p,issues=visit(browser,(ROOT/'曼加塔-经营版.html').as_uri()+'#season/story/1',w,h)
    p.set_default_timeout(11000)
    try:
        with p.expect_event('load',timeout=50000):p.click('[data-cue=take]')
        p.wait_for_selector('.snLesson')
        for step in range(2,40):
            before=p.evaluate('JSON.stringify(RunDesk.archiveData())')
            p.click('[data-sn=example]')
            assert p.evaluate('JSON.stringify(RunDesk.archiveData())')==before
            assert p.locator('.snExample').count()==1,step
            if step==4 and (folder:=os.getenv('PILOT_SHOTS')):
                p.mouse.move(1,2)
                p.locator('dialog[open]').first.screenshot(path=Path(folder)/f'{w}-season-follow.png',animations='disabled')
            p.click('.snExample')
            if p.locator('[data-yes]').count():p.click('[data-yes]')
            assert not issues,issues
            assert p.evaluate('RunDesk.cycles()[0].state.trail.length')==step
            if step<39:assert p.locator('.snLesson').count()
            if step in (8,21,28):
                p.reload(timeout=50000)
                p.wait_for_selector('.snLesson')
            if step in [10,20,30]:print(w,'guided step',step,flush=True)
        assert p.evaluate('RunDesk.cycles()[0].state.periods.map(p=>p.contribution)')==[240800,-28200]
        assert not p.locator('.snLesson').count()
        print(w,'guided input without posting, 38 decisions, three reloads, both periods balanced',flush=True)
    except Exception:
        print('guided step',locals().get('step'),w,issues,p.evaluate("document.querySelector('dialog[open]')?.innerText.slice(-610)"))
        raise
    finally:p.close()


def bridge(browser,w,h):
    from details import download
    p,issues=visit(browser,(ROOT/'曼加塔-经营版.html').as_uri()+'#season/story/39',w,h)
    p.set_default_timeout(10000)
    if w==320:p.emulate_media(reduced_motion='reduce')
    def press(k):p.click('[data-sn="'+k+'"]')
    def select(k):p.click('[data-rv-line="'+k+'"]')
    def current():return p.locator('[data-rv-line][aria-pressed=true]').get_attribute('data-rv-line')
    def scope(period):p.select_option('[data-rv-period]',str(period))
    def snap(name):
        assert not issues,issues
        if w>760:
            assert p.evaluate('''()=>[...document.querySelectorAll('.snRvBody,.snRvRight,.snRvSources,.snRvLeft')].every(n=>n.scrollHeight<=n.clientHeight+3)'''),(name,w)
        assert p.evaluate("""()=>[...document.querySelectorAll('html,dialog[open],.snShell,.snRvHead,.snRvModes,.snRvBars button,.snRvLeft,.snRvRight,.snRvSum,.snRvCheck,.snRvAxis div')].every(n=>n.scrollWidth<=n.clientWidth+2)"""),(name,w)
        if folder:=os.getenv('PILOT_SHOTS'):
            p.mouse.move(1,1)
            p.locator('dialog[open]').first.screenshot(path=Path(folder)/f'{w}-season-{name}.png',animations='disabled')
    try:
        with p.expect_event('load',timeout=55000):p.click('[data-cue=take]')
        p.wait_for_selector('.snFinal')
        original=p.evaluate("JSON.stringify(RunDesk.archiveData())")
        press('tab:review:2')
        assert p.locator('[data-rv-line]').count()==7
        assert current()=='refund'
        assert '−¥282' in p.inner_text('.snRvResult')
        if w==320:assert p.get_attribute('[data-rv-cycle]','aria-pressed')=='false'
        if w==1440:
            p.wait_for_selector('[data-rv-line=freight][aria-pressed=true]',timeout=9000)
            p.click('[data-rv-cycle]')
            assert p.get_attribute('[data-rv-cycle]','aria-pressed')=='false'
        select('cost')
        assert '+¥145' in p.inner_text('.snRvSources')
        select('refund')
        assert '−¥419' in p.inner_text('.snRvSources')
        if w<=760:
            assert p.locator('.snRvSources').evaluate('el=>el.getBoundingClientRect().top<innerHeight')
            p.click('[data-rv-top]')
        snap('bridge')
        p.click('.snRvSource')
        assert '退款确认' in p.inner_text('.snRight')
        press('reviewBack')
        assert current()=='refund'
        assert p.get_attribute('[data-rv-cycle]','aria-pressed')=='false'
        p.click('[data-rv-mode="1"]')
        select('deduction')
        assert '−¥427' in p.inner_text('.snRvSources')
        if w<=760:p.click('[data-rv-top]')
        snap('check-cash')
        statement=download(p,'[data-rv-save]','.csv')
        assert all(k in statement for k in ['-42700','14500','-28200','-41900','-800','第 2 期','跨期补扣'])
        scope(1)
        assert '¥2,408' in p.inner_text('.snRvResult')
        p.click('[data-rv-mode="0"]')
        select('freight')
        assert '−¥32' in p.inner_text('.snRvSources')
        assert p.locator('.snRvSource').count()==3
        if w<=760:p.click('[data-rv-top]')
        snap('waterfall')
        p.locator('.snRvBill').last.click()
        assert '核对无差异' in p.inner_text('.snRight')
        press('reviewBack')
        assert current()=='freight'
        scope(0)
        assert p.input_value('[data-rv-period]')=='0'
        assert '¥2,126' in p.inner_text('.snRvResult')
        p.reload()
        p.wait_for_selector('.snRvSources')
        assert '¥2,126' in p.inner_text('.snRvResult')
        assert p.evaluate("JSON.stringify(RunDesk.archiveData())") == original
        press('tab:end:0')
        assert not issues,issues
        print(w,'contribution, two bases, two periods, proof, CSV and reload OK',flush=True)
    except Exception:
        print('bridge',w,issues,p.evaluate("document.querySelector('dialog[open]')?.innerText.slice(0,770)"))
        raise
    finally:p.close()


if __name__=='__main__':
    with sync_playwright() as pw:
        b=pw.chromium.launch(channel='chrome')
        try:
            for name,w,h in [('曼加塔-经营版.html',1440,930),('曼加塔-经营版.html',375,812),
                             ('local-runtime/prototype/index.html',1024,760),('prototype.html',320,710)]:
                walkthrough(b,name,w,h,w==320)
            for w,h in ((1440,930),(375,812)):manual(b,w,h)
            for w,h in ((1440,930),(375,812),(320,710)):bridge(b,w,h)
        finally:
            b.close()
