"""Actual drag, reassignment, acceptance, frozen amounts, and history replay."""
import os
from pathlib import Path
from details import ROOT, sync_playwright, visit, download


def drill(browser,width,height):
    p, errors=visit(browser,(ROOT/'曼加塔-经营版.html').as_uri()+'#station/shift/launch',width,height)
    p.set_default_timeout(5600)
    def sel(k):
        return f'#workSuite [data-ws="{k}"]'
    def check(name=''):
        assert not errors,errors[:1]
        if name and (out:=os.getenv('PILOT_SHOTS')):
            p.mouse.move(0,0)
            p.screenshot(path=Path(out)/f'{width}-team-{name}.png', animations='disabled')
        failures=p.evaluate("""()=>[...document.querySelectorAll('.wtBoard,.wtLane,.wtLine,.wtPeople,.wtTicket,.wtPlayer,.wtCrew button,.wtStep,.wtList,.wtFeed,.wsAction,.wsSheet,.wsSheetBody,.wsPageTop,.whVisual,.whBoard,.wsInspector')].filter(el=>el.offsetWidth&&el.scrollWidth>el.clientWidth+3).map(el=>[el.className,el.scrollWidth,el.clientWidth])""")
        assert not failures,failures[:4]
    def click(k):
        try:
            p.locator(sel(k)).last.click()
            check()
        except Exception:
            print(k,errors[:1],p.inner_text('#workSuite')[-380:],flush=True)
            check('error')
            raise
    click('switch:launch')
    click('team-board')
    check('open')
    assert p.locator('.wtTicket').count()==3
    if width>=1100:
        p.drag_and_drop('[data-ticket="2"]','[data-drop="0"][data-member="1"]')
    else:
        click('assign:2')
    assert p.input_value('[data-wt-owner]')=='林晓'
    p.fill('[data-wt-note]','先核准叠加优惠，再调整券额。')
    click('confirm-assign')
    click('worker:林晓')
    assert p.locator('.wtTicket').count()==1
    assert '林晓' in download(p,sel('dispatch-csv'),'.csv')
    click('assign:2')
    click('confirm-assign')
    assert '说明原因' in p.inner_text('.wsSheetError')
    p.fill('[data-wt-note]','轮到晚班跟进')
    click('confirm-assign')
    click('worker:wait')
    click('time')
    click('advance:8')
    assert '超时' in p.inner_text('.wtTicket')
    click('worker:')
    click('doc:2')
    assert not p.locator(sel('resubmit')).count()
    p.fill('[data-wfield=cut]','87')
    click('take-owner:2')
    click('confirm-assign')
    assert p.input_value('[data-wfield=cut]')=='87'
    p.fill('#wsMemo','调整为商家券 87 元')
    click('resubmit')
    click('assign:2')
    click('confirm-assign')
    click('tab:inbox')
    click('team-board')
    check('assigned')
    click('take-owner:2')
    click('confirm-assign')
    click('doc:2')
    click('approve')
    click('second')
    click('preflight')
    click('run')
    click('dismiss')
    click('more')
    click('trace:2')
    click('wt-at:0')
    assert '389' in p.inner_text('.wtStep') or '平台活动' in p.inner_text('[data-wt-title]')
    click('wt-next')
    click('wt-prev')
    click('wt-play')
    p.wait_for_function("Number(document.querySelector('.wtReview input').value)>1")
    click('wt-play')
    p.locator('.wtList button').last.click()
    assert '412' in p.inner_text('.wtStep')
    check('trace')
    click('dismiss')
    click('tab:inbox')
    click('team-board')
    p.locator('.wtFeed button').first.click()
    assert '412' in p.inner_text('.wtStep')
    click('dismiss')
    click('progress')
    pack=download(p,sel('save'),'.json')
    assert '轮到晚班' in pack and '程雨' in pack
    p.reload()
    p.wait_for_selector('.whBoard')
    click('team-board')
    check('restored')
    assert len(p.locator('.wtTicket').all())==2
    p.close()
    p, errors=visit(browser,(ROOT/'曼加塔-经营版.html').as_uri()+'#station/day',width,height)
    click('load-day')
    check('day')
    assert p.locator('.wtTicket').count()==10
    click('worker:wait')
    assert p.locator('.wtTicket').count()==4
    click('worker:late')
    assert p.locator('.wtTicket').count()==1
    click('open-day')
    assert p.locator('.wsSheet[open] a[href="#station/day"]').count()==1
    click('dismiss')
    p.reload()
    p.wait_for_selector('.wtLanes')
    assert p.locator('.wtTicket').count()==10
    click('doc:5')
    click('take-owner:5')
    click('confirm-assign')
    click('second')
    click('preflight')
    assert '409' in p.inner_text('.wsSheet[open]')
    assert not errors,errors
    print('OK',width,'dispatcher, reassignment, timed delay, acceptance and per-version playback',flush=True)
    p.close()


if __name__=='__main__':
    with sync_playwright() as pw:
        b=pw.chromium.launch(channel='chrome')
        for size in [(1440,900),(375,812),(320,740)]:
            drill(b,*size)
        b.close()
