"""Exercise versioned sign-off on each type of next-round evidence."""
import json,os
from pathlib import Path
from run_scenes import scene,snap,ENTRY
from details import visit
from details import sync_playwright,download


def delivery(browser,choice,w,h):
    p,errors=scene(browser,'review',w,h)
    def pilot(cmd):p.click(f'[data-pilot="{cmd}"]')
    def send(cmd):
        p.check('#odForm input[name=confirm]')
        p.click(f'[data-submit="{cmd}"]')
    def fill(key,value):p.fill(f'#odForm input[name={key}]',str(value))
    def reload():
        p.reload(timeout=35000)
        p.wait_for_selector('.rnHub')
        pilot('go')
    def amend(i):
        pilot('route')
        p.click(f'.sampleColor button:nth-child({i})')
        p.click('#styleImpact')
        for c in p.locator('[data-impact]').all():
            c.check()
        p.click('#styleSubmit')
        p.click('[data-run-open=handoff]')
    def evidence():
        return p.inner_text('.rnEvidence')
    try:
        p.select_option('[name=choice]',str(choice))
        send('sign')
        if choice==0:
            send('deliver')
            assert '改款台' in p.inner_text('#odError')
            amend(2)
            assert '烟蓝' in evidence()
            reload()
            assert '烟蓝' in evidence()
        elif choice==1:
            assert '¥814' in evidence(),evidence()
            fill('val',40000)
            send('deliver')
            assert '覆盖预算' in p.inner_text('#odError')
            fill('val',60000)
            send('deliver')
            assert '回本量' in p.inner_text('#odError')
            fill('val',600)
        else:
            assert '暂缓补单' in evidence()
            fill('size1',240)
            send('deliver')
            assert '预算' in p.inner_text('#odError')
            pilot('uplift')
            assert '补 18 件' in evidence() and '¥2,610' in evidence()
        snap(p,'offer-'+str(choice))
        send('deliver')
        p.select_option('[name=reason]','1')
        pilot('return')
        send('deliver')
        assert '更正' in p.inner_text('#odError')
        if choice==0:
            amend(3)
            assert '绛红' in evidence()
        elif choice==1:
            fill('count',7)
        else:
            fill('size1',86)
            assert '补 12 件' in evidence()
        send('deliver')
        reload()
        assert '主管复核' in p.inner_text('#odForm')
        send('accept')
        link=p.get_attribute('#odForm a[href*="#accepted/"]','href')
        assert link.endswith(['/2/3/sample/2/78/10/0/2','/2/3/trial/41900/14700/2000/1200/2100/237/7/600',
                              '/2/3/reorder/14500/1800000/5/60/36-81-84-36/0-86-0-0'][choice]),link
        receipt=download(p,'[data-pilot=slip]','.csv')
        assert '已接收' in receipt and ['绛红','¥933','补 12 件'][choice] in receipt,receipt
        pilot('log')
        trail=download(p,'[data-pilot=csv]','.csv')
        assert '已退回' in trail and '已接收' in trail
        pilot('receipt:0')
        old=download(p,'[data-pilot=save]','.csv')
        assert '已退回' in old and ['烟蓝','¥714','补 18 件'][choice] in old,old
        pilot('log')
        journal=json.loads(download(p,'[data-pilot=archive]','.json'))['prototype']
        assert len(journal['prior'])==1 and journal['transfer']['round']==2
        assert p.evaluate('Ops.s.cost===145 && OrderDesk.summary().available===237')
        pilot('follow:1')
        def go_back():
            p.reload(timeout=35000)
            p.wait_for_selector('.rnHub')
            pilot('queue')
            job=['试样实测','试销对照','补单验收'][choice]
            p.locator('.rnJobs button:visible').filter(has_text=job).first.click()
        snap(p,'tracking-'+str(choice))
        if choice==0:
            pilot('offset')
            p.click('[data-submit=measure]')
            assert '返修' in p.inner_text('#odForm')
            send('repair')
            p.click('[data-submit=measure]')
            go_back()
            assert '1 / 2 件' in p.inner_text('.rnFollowing')
            p.click('[data-submit=measure]')
        elif choice==1:
            pilot('trial')
            fill('n',2)
            for _ in range(3):p.click('#odSubmit')
            p.click('[data-od=sign]');p.click('[data-od=complete]');p.click('#odSubmit')
            go_back()
            assert p.locator('.rnMatches>div').count()==1
            pilot('bill:2')
            p.click('[data-submit=propose]')
            send('send');p.click('[data-submit=confirm]')
            go_back();pilot('include:2')
            assert '¥356' in p.inner_text('.rnFollowing')
            assert '¥577' in p.inner_text('.rnFollowing')
            pilot('remove:2');pilot('include:2')
            assert p.evaluate('OrderDesk.snapshot().done===2 && CashDesk.summary().net===-642900')
        else:
            send('issue')
            fill('n',13)
            p.click('[data-submit=receive]')
            assert '待交 12 件' in p.inner_text('#odError')
            pilot('short');p.click('[data-submit=receive]')
            go_back()
            assert p.input_value('#odForm [name=n]')=='3'
            fill('day',7);p.click('[data-submit=receive]')
            assert '晚于计划 2 天' in p.inner_text('#odForm')
            assert p.evaluate('OrderDesk.snapshot().available===237')
        snap(p,'evidence-'+str(choice))
        send('finish')
        fix=['返修复验','试销调整','供货复核'][choice]
        def task(label):
            pilot('queue')
            p.locator('.rnJobs button.risk:visible').filter(has_text=label).first.click()
        task(fix)
        assert not p.locator('#odForm [data-pilot=season]').count()
        assert '已签收执行结果' in p.inner_text('#odForm')
        snap(p,'fix-'+str(choice))
        if w==1440 and (folder:=os.getenv('PILOT_SHOTS')):
            pilot('log')
            progress=download(p,'[data-pilot=archive]','.json')
            (Path(folder)/f'resume-{choice}.json').write_text(progress,encoding='utf8')
            pilot('follow:1')
        if choice==1:
            assert '剩余预算 ¥464' in p.inner_text('.rnException')
            fill('qty',1);fill('spend',220);send('fix-submit')
            assert '219 元' in p.inner_text('#odError')
            fill('qty',5);fill('spend',465);send('fix-submit')
            assert '464 元' in p.inner_text('#odError')
            pilot('fix-zero')
            assert p.input_value('[name=spend]')=='0' and '停止追加' in p.inner_text('.rnRecalc')
            fill('qty',3);fill('spend',300)
            assert '¥357' in p.inner_text('.rnRecalc')
        else:
            fill('qty',11 if choice else 0)
            send('fix-submit')
            assert '请复验' in p.inner_text('#odError')
            fill('qty',12 if choice else 2)
            if choice==2:
                fill('lead',1);send('fix-submit')
                assert '迟交的 2 天' in p.inner_text('#odError')
                fill('lead',3)
            fill('bad',1)
            send('fix-submit')
            assert '仍有不合格' in p.inner_text('.rnException')
            assert not p.locator('[data-submit=fix-close]').count()
            fill('bad',0)
        send('fix-submit')
        p.reload(timeout=35000)
        p.wait_for_selector('.rnHub')
        task('经营复核')
        p.select_option('[name=reason]','1')
        pilot('fix-return')
        assert '退回 ·' in p.inner_text('.rnException')
        send('fix-submit')
        assert '更正处理方案' in p.inner_text('#odError')
        p.select_option('#odForm [name=method]','2')
        send('fix-submit')
        send('fix-close')
        assert '纠偏已复核' in p.inner_text('.rnFollowing')
        fix_link=p.get_attribute('#odForm a[href*="#accepted/"]','href')
        assert fix_link==link+'/fix/'+['2/1/2','2/2/13600/35600/3/300','2/7/1/12/3'][choice],fix_link
        snap(p,'remedied-'+str(choice))
        assert p.evaluate('OrderDesk.snapshot().available')==(235 if choice==1 else 237)
        exported=download(p,'[data-pilot=export]','.csv')
        assert ['退修','计入','退供'][choice] in exported and '主管验收' in exported
        assert '纠偏复核' in exported and '退回纠偏单' in exported
        pilot('queue')
        assert not p.locator('.rnJobs button').filter(has_text=fix).count()
        pilot('log')
        sample=download(p,'[data-pilot=archive]','.json')
        copy,problems=visit(browser,ENTRY+'#prototype',w,h)
        try:
            copy.click('[data-pilot=load]')
            file=copy.locator('#odForm [name=file]')
            def upload(text):
                file.set_input_files({'name':'progress.json','mimeType':'application/json','buffer':text.encode()})
            bad=json.loads(sample)
            bad['prototype']['transfer']['execution'].append({'type':'finish','confirm':True})
            upload(json.dumps(bad))
            copy.wait_for_function("document.querySelector('#odError').textContent.includes('未通过')")
            assert copy.is_disabled('#pilotSubmit')
            bad=json.loads(sample)
            bad['prototype']['transfer']['remedy'].append({'type':'close','confirm':True})
            upload(json.dumps(bad))
            copy.wait_for_function("document.querySelector('#odError').textContent.includes('未通过')")
            assert copy.is_disabled('#pilotSubmit')
            upload(sample)
            copy.wait_for_function("!document.querySelector('#pilotSubmit').disabled")
            with copy.expect_event('load',timeout=24000):
                copy.click('#pilotSubmit')
            copy.wait_for_selector('.rnHub')
            copy.click('[data-pilot=log]')
            copy.click('[data-pilot="follow:1"]')
            assert '已签收执行结果' in copy.inner_text('#odForm') and not problems,problems
            assert not copy.locator('[data-submit=finish]').count()
            assert '纠偏已复核' in copy.inner_text('.rnFollowing')
            copy.click('#odForm [data-pilot=season]')
            copy.wait_for_selector('.snShell[data-view=desk]')
            assert copy.evaluate('RunDesk.cycles().map(r=>r.base.kind)')==[choice]
            copy.click('[data-sn="tab:batch"]')
            copy.click('[data-op=receive]' if choice==2 else '[data-op=submit]')
            assert copy.evaluate('RunDesk.cycles()[0].state.phase')==('selling' if choice==2 else 'review')
            assert copy.evaluate('OrderDesk.snapshot().available')==(235 if choice==1 else 237)
            assert not problems,problems
        finally:copy.close()
        assert not errors,errors
        print(w,choice,'evidence, refusal, correction, refresh, acceptance and archived receipt, execution, corrections and replay OK')
    except Exception:
        print('Delivery',w,choice,errors,p.evaluate("document.querySelector('dialog[open]')?.innerText.slice(-840)"))
        raise
    finally:
        p.close()


if __name__=='__main__':
    with sync_playwright() as pw:
        browser=pw.chromium.launch(channel='chrome')
        try:
            for w,h in ((1440,960),(375,812)):
                for i in range(3):
                    delivery(browser,i,w,h)
        finally:
            browser.close()
