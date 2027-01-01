"""A reviewed value can prefill a matching draft. No link signs or commits it."""
from pathlib import Path
import os
from details import ROOT, sync_playwright, visit


def verify(browser,width,height):
    p,errors=visit(browser,(ROOT/'曼加塔-经营版.html').as_uri()+'#station/18-02',width,height)
    p.set_default_timeout(7500)
    def shot(name):
        if path:=os.getenv('PILOT_SHOTS'):
            p.mouse.move(0,0)
            p.screenshot(path=Path(path)/f'{width}-target-{name}.png',animations='disabled')
    def button(k):
        return p.locator(f'#workSuite [data-ws="{k}"]').last
    def click(k):
        try:
            button(k).click()
            assert not errors,errors
        except Exception:
            print(k,errors,p.evaluate("document.querySelector('#workSuite')?.innerText.slice(-330)"))
            shot('error')
            raise
    def start(id):
        p.evaluate('id=>StationDesk.show("work",id)',id)
    def fill(k,n):
        f=p.locator(f'[data-wfield="{k}"]')
        if f.evaluate("e=>e.tagName")=='SELECT':
            f.select_option(str(n))
        else:f.fill(str(n))
    def send(allowed=True):
        for action in ['submit','approve']:click(action)
        if button('second').is_visible():click('second')
        click('preflight')
        click('run')
        if not allowed:
            assert p.locator('.wsSheet[open] .wsMismatch').is_visible()
            assert not button('demo-back').is_visible()
            shot('mismatch')
            click('dismiss')
            return
        click('demo-back')
        click('confirm-demo')
        p.wait_for_selector('button[data-ws-from=handover]')
        assert not errors,errors
    def back(id):
        p.click('button[data-ws-from=handover]')
        p.wait_for_selector('#workSuite[open]')
        assert id in p.inner_text('.wsTaskName')
        assert not p.locator('[data-ws-from=handover]').count()
    def od(k):
        return p.input_value(f'#odForm [name="{k}"]')
    def snapshot():
        return p.evaluate('OrderDesk.snapshot()')

    before=snapshot()
    for k,v in zip(['s','m','l','xl'],[24,96,96,24]):fill(k,v)
    send()
    assert od('mix')=='1' and '96' in p.inner_text('#rnMix')
    assert not p.evaluate('RunDesk.started()')
    shot('plan')
    back('18-02')

    start('03-03')
    now=before['rows'][1]
    for k,v in [('sku',1),('actual',now['on']),('book',now['on']),('inbound',0)]:fill(k,v)
    send()
    assert od('n')==str(now['on']) and od('damaged')==''
    assert snapshot()['changed']==before['changed']==0
    shot('count')
    back('03-03')

    start('14-04')
    send()
    assert p.evaluate('tool===4 && Studio.docs.row===3 && Studio.docs.clear && !Studio.draft.verified')
    p.click('.scanAction button')
    assert p.evaluate('Studio.draft.verified')
    back('14-04')

    start('04-05')
    for k,v in [('lot',2),('topic',1),('bad',2)]:fill(k,v)
    send()
    assert p.evaluate('tool===2 && Studio.reviews.topic===1 && Studio.reviews.lot===2 && !Studio.reviews.log.size')
    back('04-05')

    start('10-04')
    fill('stock',now['available']+1)
    send(False)
    assert snapshot()['changed']==0
    start('10-04')
    fill('stock',now['available'])
    fill('units',3)
    send()
    assert od('sku')=='1' and od('n')=='3'
    assert snapshot()['changed']==0 and snapshot()['available']==before['available']
    assert '1,257' in p.inner_text('#odTotal') or '1257' in p.inner_text('#odTotal')
    assert p.evaluate("""()=>[...document.querySelectorAll('#odForm,.wsDraftSource,.orderDesk')].every(e=>e.scrollWidth<=e.clientWidth+2)""")
    shot('order')
    p.click('#odSubmit')
    assert snapshot()['available']==before['available']-3
    assert len(snapshot()['orders'])==1
    assert not p.locator('button[data-ws-from=handover]').count()
    assert not errors,errors
    p.close()
    print('OK',width,'mix, count, report, review, mismatch and order prefill, manual stock reservation',flush=True)


if __name__=='__main__':
    with sync_playwright() as pw:
        browser=pw.chromium.launch(channel='chrome')
        for size in [(1440,900),(375,812),(320,740)]:verify(browser,*size)
        browser.close()
