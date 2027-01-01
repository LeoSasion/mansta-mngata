"""End-to-end handovers in isolated, resumable synthetic workspaces."""
import json
import os
from pathlib import Path
from details import ROOT, download, sync_playwright, visit

ENTRY=(ROOT/'曼加塔-经营版.html').as_uri()
OUT=os.getenv('PILOT_SHOTS')


def drill(b,width,height):
    p,errors=visit(b,ENTRY+'#station/shift',width,height)
    p.wait_for_selector('.whBoard')
    def check(name=''):
        assert not errors,errors
        problems=p.evaluate("""()=>[...document.querySelectorAll('.whSplit,.whTop,.whQueue,.whRow,.whVisual,.wsSheetBody,.wsSheet,.wsScroll,.wsShell,.wsHead,.wsInspector,.wsTask,.wsAction')].filter(e=>e.scrollWidth>3+e.clientWidth).map(e=>[e.className,e.clientWidth,e.scrollWidth])""")
        if OUT and name:
            p.mouse.move(0,0)
            p.screenshot(path=Path(OUT)/f'{width}-shift-{name}.png',animations='disabled')
        assert not problems,problems
    def sel(k):
        return f'#workSuite [data-ws="{k}"]'
    def click(k):
        try:
            p.locator(sel(k)).last.click(timeout=4400)
            check()
        except Exception:
            print('FAIL',k,errors,p.inner_text('#workSuite')[-360:])
            check('failed')
            raise
    def stage(i):
        p.locator('.whQueue '+sel('mission:'+str(i))[len('#workSuite '):]).click()
        check()
    def memo():
        p.fill('#wsMemo','已按原单核对并记录补件。')
    def approve(two=False):
        click('approve')
        if two:click('second')
    def execute():
        click('preflight')
        click('run')
        click('dismiss')
        click('shift')
    def correct():
        click('base')
        click('apply-base')
        memo()
        click('resubmit')
    def receive(i):
        stage(i)
        click('submit')
        approve()
        execute()
    def finish(name):
        click('wrap')
        assert p.is_disabled(sel('sign'))
        p.fill('#whMemo',name+'已收齐回执，下一班复核同款销售反馈。')
        click('sign')
        check('signed')
        hand=download(p,sel('wrap-file'),'.txt')
        assert hand.count('MX-')>=6 and '下一班复核' in hand
        assert not p.locator(sel('wrap')).count()
    check('preview')
    click('open-task')
    p.fill('[data-wfield=cut]','75')
    click('shift')
    click('switch:launch')
    check('launch')
    stage(1)
    p.fill('[data-wfield=cut]','90')
    click('shift')
    click('scene:rush')
    click('switch:rush')
    check('rush')
    click('scene:refund')
    click('switch:refund')
    check('refund')
    stage(1)
    assert '先办理上游任务' in p.inner_text('.wsSheet')
    click('mission:2')
    execute()
    stage(3)
    click('query')
    click('dismiss')
    click('shift')
    stage(1)
    correct()
    approve(True)
    execute()
    receive(4)
    receive(5)
    finish('退件结账')
    click('progress')
    pack=download(p,sel('save'),'.json')
    assert json.loads(pack)['book']['events'][-1]['type']=='wrap'
    click('dismiss')
    p.reload()
    p.wait_for_selector(sel('wrap-file'))
    click('scene:launch')
    click('switch:launch')
    stage(1)
    assert p.input_value('[data-wfield=cut]')=='90'
    memo()
    click('resubmit')
    approve(True)
    execute()
    stage(2)
    click('query')
    click('dismiss')
    click('shift')
    stage(3)
    correct()
    approve()
    execute()
    stage(4)
    assert p.input_value('[data-wfield=price]')=='409'
    p.fill('[data-wfield=target]','379')
    p.fill('[data-wfield=price]','379')
    assert '交班基准' in p.inner_text('#wsResult')
    click('base')
    click('apply-base')
    click('submit')
    approve()
    execute()
    receive(5)
    finish('开播')
    click('scene:rush')
    click('switch:rush')
    stage(1)
    correct()
    approve()
    execute()
    stage(2)
    click('second')
    execute()
    stage(3)
    memo()
    click('retry')
    approve()
    execute()
    receive(4)
    receive(5)
    finish('生产交接')
    click('scene:editorial')
    click('switch:editorial')
    check('editorial')
    stage(1)
    p.select_option('[data-wfield=proof]','0')
    memo()
    click('resubmit')
    approve()
    execute()
    stage(2)
    correct()
    approve()
    execute()
    stage(3)
    click('query')
    memo()
    click('retry')
    approve()
    execute()
    receive(4)
    receive(5)
    finish('素材')
    click('progress')
    bundle=download(p,sel('save-all'),'.json')
    assert len(json.loads(bundle)['slots'])==5
    def upload(text):
        with p.expect_file_chooser() as chooser:click('load')
        chooser.value.set_files(dict(name='pack.json',mimeType='application/json',buffer=text.encode()))
    upload(bundle)
    p.wait_for_selector('.wsPackList')
    assert not p.locator(sel('resume')).count() and '同名练习' in p.inner_text('.wsSheet[open]')
    click('dismiss')
    click('switch:')
    assert p.input_value('[data-wfield=cut]')=='75'
    assert not errors,errors
    p.close()
    p,errors=visit(b,ENTRY+'#station/load',width,height)
    with p.expect_file_chooser() as chooser:click('load')
    chooser.value.set_files(dict(name='shift.json',mimeType='application/json',buffer=pack.encode()))
    click('resume')
    assert '退件结账已收齐' in p.inner_text('.whVisual')
    assert '下一班复核' in download(p,sel('wrap-file'),'.txt')
    assert not errors,errors
    p.close()
    p,errors=visit(b,ENTRY+'#station/load',width,height)
    damaged=json.loads(bundle)
    damaged['slots'][-1]['book']['events'][-1]['type']='invalid'
    upload(json.dumps(damaged))
    p.wait_for_selector('.wsSheetError')
    assert not p.evaluate("sessionStorage.getItem('MNGATA.STATIONS.v1.refund')")
    upload(bundle)
    p.wait_for_selector('.wsPackList')
    check('restore')
    click('resume')
    p.wait_for_selector(sel('wrap-file'))
    p.reload()
    p.wait_for_selector('.wsSheet[open]')
    click('dismiss')
    click('shift')
    for code in ('editorial','refund','launch','rush'):
        click('scene:'+code)
        if code!='editorial':click('switch:'+code)
        assert '下一班复核' in p.inner_text('.whVisual')
    click('switch:')
    assert p.input_value('[data-wfield=cut]')=='75'
    assert not errors,errors
    p.close()
    print(width,'OK 4 independent shifts, upstream gates, refusal, recovery, receipts, signed handovers, save and restore')


if __name__=='__main__':
    with sync_playwright() as pw:
        browser=pw.chromium.launch(channel='chrome')
        for size in [(1440,900),(375,812)]:
            drill(browser,*size)
        browser.close()
