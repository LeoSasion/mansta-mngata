"""Check the visible affordances that link the cinematic demo to the console."""
from details import ROOT,enter,visit,sync_playwright
from pathlib import Path
import os


def entries(browser,w,h):
    p,errors=visit(browser,(ROOT/'曼加塔-经营版.html').as_uri(),w,h)
    def shot(key):
        if out:=os.getenv('PILOT_SHOTS'):
            p.screenshot(path=Path(out)/f'{w}-entry-{key}.png',animations='disabled')
    def use(button,id):
        p.locator(button).last.click()
        assert not errors,errors[:1]
        p.wait_for_selector('#workSuite[open]')
        if p.locator('[data-ws="take-snapshot"]').is_visible():
            p.click('[data-ws="take-snapshot"]')
        elif p.locator('.wsSheet[open]').count():
            p.locator('.wsSheet[open] [data-ws=dismiss]').last.click()
        assert id in p.inner_text('.wsTaskName'),(button,id,p.inner_text('.wsTaskName'))
        assert not errors,errors[:1]
    def close():
        p.click('#workSuite [data-ws="close"]')
    def input(k):
        return p.locator('[data-wfield="'+k+'"]').input_value()
    assert not p.evaluate("""()=>[...document.querySelectorAll('main section[id],main article[id]')].filter(el=>el.id&&Journey.current&&StationLinks.ids(el.id).some(id=>!StationBook.all.has(id))).map(el=>el.id)""")
    p.click('#directory')
    shot('directory')
    use('.wsHere button:first-of-type','01-02')
    close()
    p.click('#close')
    enter(p,'bench')
    for i,id in enumerate(('05-01','09-06','04-05','07-05','14-04','07-07')):
        p.locator('#apps button').nth(i).click()
        if i==3:
            p.locator('#film button').nth(2).click()
            p.locator('#ratios button').nth(2).click()
            shot('bench')
        use('.wsBenchLink',id)
        if i==3:assert input('look')==input('ratio')=='2'
        if i==5:assert input('start')==input('cue')=='6' and input('duration')=='2'
        close()
    enter(p,'examples')
    for i,id in enumerate(('04-01','01-03','01-02','05-01','04-02','04-05')):
        p.select_option('#workflow',index=i)
        p.wait_for_selector('.wsFlowLink')
        if i==2:
            p.locator('#prices input').nth(1).fill('121.23')
            p.click('#prices button')
            shot('examples')
        use('.wsFlowLink',id)
        if i==2:
            assert input('cut')=='121.23'
            p.click('[data-ws=coach]')
            shot('coach')
            p.click('[data-ws="apply-plan"]')
            assert input('cut')=='100'
            assert p.is_visible('[data-ws=submit]')
            p.click('[data-ws=undo]')
            assert input('cut')=='121.23'
        close()
    enter(p,'sop')
    for i,group in enumerate([['15-01','14-04','07-02','05-01'],['01-02','05-04','05-07','05-07'],['09-15','09-08','09-03','04-05']]):
        p.select_option('#procedure',index=i)
        if i==2:p.click('#sRecord [data-shipment="2"]')
        for step,id in enumerate(group):
            p.locator('#steps button').nth(step).click()
            p.click('#sDetails')
            use('.wsSopLink',id)
            close()
            p.click('#close')
    assert not errors,errors[:1]
    print('OK',w,'all six bench and workflow connectors, 12 SOP launch points, price cents, coach, undo',flush=True)
    p.close()


if __name__=='__main__':
    with sync_playwright() as pw:
        b=pw.chromium.launch(channel='chrome')
        for w,h in [(1440,900),(375,812)]:entries(b,w,h)
        b.close()
