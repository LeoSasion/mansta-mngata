"""Round trip from reviewed work back to a draft on the original stage."""
import os
from pathlib import Path
from details import ROOT, sync_playwright, visit


def check(browser, w, h):
    p, errors = visit(browser, (ROOT/'曼加塔-经营版.html').as_uri(), w, h)
    p.set_default_timeout(5200)
    def click(k):
        try:
            p.locator(f'#workSuite [data-ws="{k}"]').last.click()
        except Exception:
            print(k, errors, p.inner_text('#workSuite')[-350:], flush=True)
            raise
    def shot(name):
        if out := os.getenv('PILOT_SHOTS'):
            p.mouse.move(0, 0)
            p.screenshot(path=Path(out)/f'{w}-trip-{name}.png', animations='disabled')
    def start(key, b=0):
        p.evaluate("([id,b])=>StationDesk.show('work',id,b)", [key,b])
    def send(where, key='submit'):
        click(key)
        click('approve')
        if p.locator('[data-ws=second]').count():
            click('second')
        click('preflight')
        click('run')
        assert not errors, errors[:1]
        ref=p.inner_text('.wsReceipt small').split()[-1]
        click('demo-back')
        assert ref in p.inner_text('.wsSheet[open]')
        click('dismiss')
        click('demo-back')
        click('confirm-demo')
        assert not errors,errors[:1]
        p.wait_for_selector('#'+where+' [data-ws-from=handover]')
        assert not p.locator('dialog[open]').count()
        return ref
    def back(ref):
        p.locator('button[data-ws-from=handover]').click()
        p.wait_for_selector('#workSuite[open]')
        assert ref in p.inner_text('#workSuite')
        assert not p.locator('[data-ws-from=handover]').count()
        assert not errors,errors[:1]
    p.click('#directory')
    p.click('.wsShiftEntry')
    assert p.locator('.whBoard').is_visible()
    click('close')
    p.click('.wsStartButton')
    start('01-02', 1)
    click('fix')
    p.fill('[data-wfield=cut]', '81.21')
    p.fill('[data-wfield=extra]', '8.37')
    p.fill('#wsMemo', '向运营核对可叠加的商家券。')
    click('comment')
    click('remind')
    assert p.input_value('[data-wfield=cut]')=='81.21' and p.input_value('[data-wfield=extra]')=='8.37'
    p.fill('#wsMemo','券额更新，补交资料。')
    old=p.evaluate('values.slice()')
    ref=send('examples','resubmit')
    assert p.evaluate('values.slice()')==old
    assert p.locator('#prices input').nth(1).input_value()=='89.58'
    assert p.is_disabled('#run') and not p.is_visible('#answer')
    p.click('#prices button')
    assert p.evaluate('values.slice()')==[499,89.58,399]
    back(ref)
    start('01-03')
    p.fill('[data-art=copy]','轻盈防水外套')
    assert p.is_visible('[data-ws=fix]')
    p.fill('[data-art=copy]','云白立领云纹外套')
    ref=send('bench')
    assert p.evaluate('Studio.draft.title')=='云白立领云纹外套' and p.evaluate('tool')==0
    back(ref)
    start('07-05')
    for k,v in [('ratio','2'),('scene','1'),('look','2')]:
        p.select_option('[data-wfield='+k+']', v)
    p.fill('[data-art=caption]','云纹如雪')
    ref=send('bench')
    assert p.evaluate('[settings.look,settings.ratio,settings.scene,tool]')==[2,2,1,3]
    p.wait_for_function("Math.abs(document.querySelector('#bench').getBoundingClientRect().y)<150")
    shot('image')
    back(ref)
    click('pass:01-09')
    assert p.input_value('[data-art=caption]')=='云纹如雪'
    assert [p.input_value('[data-wfield='+k+']') for k in ['look','ratio','scene']]==['2','2','1']
    shot('received')
    start('07-07')
    expected=p.evaluate('Studio.shots[0].caption')
    p.evaluate("Studio.shots[0].caption='另一版测试'")
    ref=send('bench')
    assert p.evaluate('Studio.shots[0].caption')==expected and p.evaluate('tool')==5
    back(ref)
    start('05-01')
    p.fill('[data-art=copy]','立领有同色盘扣')
    ref=send('examples')
    assert p.evaluate('[wf,CaseLab.copy.text]')==[3,'立领有同色盘扣']
    back(ref)
    click('demo-back')
    click('confirm-demo')
    p.select_option('#workflow', index=0)
    assert not p.locator('[data-ws-from=handover]').count()
    assert not errors, errors
    print('OK', w, 'price, title, framing, caption, copy round trips and unsent corrections')
    p.close()


if __name__=='__main__':
    with sync_playwright() as pw:
        b=pw.chromium.launch(channel='chrome')
        for size in [(1440,900),(375,812)]:
            check(b, *size)
        b.close()
