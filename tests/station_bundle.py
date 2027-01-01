"""One offline handover, verified before restoring both ledgers in a new tab."""
from copy import deepcopy
from pathlib import Path
import json
import os
from details import download, sync_playwright, visit
from run_scenes import ENTRY, scene


def handover(browser, width, height):
    p, errors=scene(browser,'refund',width,height)
    def sel(action):
        return f'#workSuite [data-ws="{action}"]'
    def click(action):
        p.locator(sel(action)).last.click(timeout=6200)
        assert not errors, errors
    def check(stamp):
        assert not errors, errors
        assert p.evaluate("""()=>[...document.querySelectorAll('.wsSheet[open],.wsKit,.wsSheet[open] .wsSheetBody,.rnHub,.rnHub .odFooter')].every(el=>el.scrollWidth<=el.clientWidth+3)"""),stamp
        if out:=os.getenv('PILOT_SHOTS'):
            p.mouse.move(0,0)
            p.screenshot(path=Path(out)/f'{width}-bundle-{stamp}.png',animations='disabled')
    def f(data):
        return dict(name='YW01.json',mimeType='application/json',buffer=json.dumps(data,ensure_ascii=False).encode())
    def upload(data):
        with p.expect_file_chooser() as pending:click('load')
        pending.value.set_files(f(data))
    def resume():
        with p.expect_event('load',timeout=25000):
            click('resume')
        p.wait_for_function("window.opsReady && Ops.run?.started()")
        assert not errors,errors

    p.reload(timeout=35000)
    p.wait_for_selector('.rnHub')
    p.locator('.rnHub [data-ws-from=pilot]').click()
    click('pin')
    p.evaluate("StationDesk.show('work','01-02',1)")
    p.fill('[data-wfield=cut]','63')
    click('shift')
    click('switch:launch')
    click('close')
    p.reload(timeout=35000)
    p.wait_for_selector('.rnHub')
    check('source')
    p.click('[data-pilot=kit]')
    check('save')
    data=json.loads(download(p,sel('kit'),'.json'))
    assert data['version']==2 and data['app']=='MNGATA/WORKSPACES'
    assert data['current']=='launch' and len(data['slots'])==2
    assert data['run']['order']['events'] and any(d['id']=='01-02' and d['x']['cut']==63 for d in data['slots'][0]['drafts'])
    upload(data)
    p.wait_for_selector('.wsSheet[open] a[target=_blank]')
    assert not p.locator(sel('resume')).count()
    check('busy')
    p.close()

    p,errors=visit(browser,ENTRY+'#station/load',width,height)
    for key in ('run','slots'):
        bad=deepcopy(data)
        if key=='run':
            bad['run']['prototype']['run']='bad'
        else:
            bad['slots'][-1]['book']['events'].append(['bad'])
        upload(bad)
        p.wait_for_selector('.wsSheetError')
        assert not p.locator(sel('resume')).count()
        assert p.evaluate("!Ops.run.started()&&!sessionStorage.getItem('mngata.seed.v1:'+location.pathname)")
        click('dismiss')
        click('progress')
    upload(data)
    p.wait_for_selector(sel('resume'))
    check('preview')
    resume()
    p.wait_for_selector('#workSuite[open] .wsTable')
    assert p.evaluate("location.hash==='#station/inbox'")
    assert p.evaluate("RunDesk.archiveData().order.events")==data['run']['order']['events']
    click('progress')
    restored=json.loads(download(p,sel('kit'),'.json'))
    assert restored['current']=='launch' and len(restored['slots'])==2
    assert any(d['id']=='01-02' and d['x']['cut']==63 for d in restored['slots'][0]['drafts'])
    for i in range(2):
        assert restored['slots'][i]['book']==data['slots'][i]['book']
    click('dismiss')
    p.evaluate("StationDesk.show('work','18-02')")
    click('pin')
    p.reload(timeout=35000)
    click('progress')
    saved=json.loads(download(p,sel('kit'),'.json'))
    assert len(saved['slots'][1]['book']['events'])==len(data['slots'][1]['book']['events'])+1
    p.close()

    p,errors=visit(browser,ENTRY+'#prototype/load',width,height)
    p.set_input_files('#odForm input[type=file]',f(saved))
    p.wait_for_selector(sel('resume'))
    resume()
    p.wait_for_selector('.rnHub [data-pilot=kit]')
    assert p.evaluate("location.hash==='#prototype'")
    p.click('[data-pilot=kit]')
    check('reopen')
    after=json.loads(download(p,sel('kit'),'.json'))
    assert after['slots'][1]['book']==saved['slots'][1]['book']
    assert after['run']['order']==saved['run']['order']
    assert not errors,errors
    p.close()
    p,errors=visit(browser,ENTRY,width,height)
    p.click('#directory')
    p.click('.wsProgressEntry')
    check('entry')
    click('kit-demo')
    assert '12 张单' in p.inner_text('.wsSheet[open]')
    check('demo')
    resume()
    assert p.locator('.wsTable>button').count()==12
    click('progress')
    click('run-hub')
    p.wait_for_selector('.rnHub [data-pilot=kit]')
    assert not errors,errors
    p.close()
    print('OK',width,'paired archive, bad run, bad shift, occupied tab, both restore paths and replay after edit',flush=True)


if __name__=='__main__':
    with sync_playwright() as pw:
        browser=pw.chromium.launch(channel='chrome')
        for screen in [(1440,900),(375,812),(320,740)]:
            handover(browser,*screen)
        browser.close()
