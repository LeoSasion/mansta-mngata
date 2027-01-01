"""Keep the accepted 236 separate from four reworked units to final count."""
from pathlib import Path
import os
from details import ROOT, sync_playwright, visit, download


def lot(browser,width,height):
    p, errors=visit(browser,(ROOT/'曼加塔-经营版.html').as_uri()+'#station/17-03/B',width,height)
    p.set_default_timeout(5500)
    def sel(k):
        return f'[data-ws="{k}"]'
    def check(name=''):
        assert not errors, errors
        if name and (out:=os.getenv('PILOT_SHOTS')):
            p.mouse.move(0,0)
            p.screenshot(path=Path(out)/f'{width}-batch-{name}.png',animations='disabled')
        bad=p.evaluate("""()=>[...document.querySelectorAll('.wsSheet[open],.wsSheet[open] .wsSheetBody,.wbTools,.wbRows,.wbStats,.wbParts,.wbReadings,.wbMarks,.wsInspector,.wsAction,.wsConfirm')].filter(el=>el.offsetWidth&&el.scrollWidth>el.clientWidth+3).map(el=>[el.className,el.scrollWidth,el.clientWidth])""")
        assert not bad,bad
    def click(k):
        try:
            p.locator('#workSuite '+sel(k)).last.click()
            check()
        except Exception:
            print('FAIL',k,errors[:1],p.inner_text('#workSuite')[-470:],flush=True)
            check('error')
            raise
    def field(k,v=None):
        loc=p.locator('[data-wfield='+k+']')
        if v is not None:loc.fill(str(v))
        return loc.input_value()
    def select(k,v):
        p.select_option('[data-wfield='+k+']',str(v))
    def run():
        for k in ['submit','approve','preflight','run']:
            click(k)
    def counters(*expected):
        click('track-lot')
        tally=p.locator('.wbStats b').all_inner_texts()
        assert list(map(int,tally))==list(expected),tally
    def receive(n):
        assert field('expect')==str(n) and field('received')=='0' and field('sku')=='4'
        field('received',n)
        select('sku',1)
        assert p.locator(sel('fix')).count()
        field('received',0)
        select('sku',4)
        click('receive-lot')
        p.fill('[data-wb-count]',str(n+1))
        click('wb-add')
        assert '整数' in p.inner_text('.wbError')
        if n==236:
            p.fill('[data-wb-count]','60')
            click('wb-add')
            click('wb-add')
            click('wb-undo')
            click('wb-apply')
            assert '176 件' in p.inner_text('#wsResult')
            click('receive-lot')
            click('wb-add')
            click('wb-add')
        click('wb-rest')
        if n==236:check('receipts')
        click('wb-apply')
        assert field('received')==str(n)
        run()
        click('pass:03-03')
        assert field('inbound')=='0' and field('book')==str(n) and field('counted')=='1'
        select('counted',0)
        field('actual',n-1)
        assert '冻结' in p.inner_text('#wsResult')
        field('actual',n)
        run()
    assert field('bad')=='4'
    select('split',1)
    run()
    counters(4,236,0,0)
    check('split')
    click('lot-go:1:03-02')
    receive(236)
    counters(4,236,236,236)
    click('lot-go:1:17-04')
    assert field('n')=='4'
    field('bad',0)
    assert '逐件复检' in p.inner_text('#wsResult')
    click('inspect-lot')
    click('wb-mark:1')
    click('wb-mark:2')
    click('wb-mark:1')
    assert p.is_disabled(sel('wb-apply'))
    click('wb-mark:1')
    check('rework')
    click('wb-apply')
    assert field('bad')=='1' and p.locator(sel('fix')).count()
    field('bad',0)
    assert p.locator(sel('fix')).count()
    click('inspect-lot')
    click('wb-item:1')
    click('wb-mark:1')
    click('wb-apply')
    run()
    counters(0,240,236,236)
    click('lot-go:4:03-02')
    receive(4)
    counters(0,240,240,240)
    check('complete')
    click('dismiss')
    click('progress')
    data=download(p,sel('save'),'.json')
    assert '"checks":"1111"' in data and '"deliveries":[60,60,60,56]' in data
    p.reload()
    p.evaluate("StationDesk.show('inbox')")
    click('doc:1')
    counters(0,240,240,240)
    assert not errors,errors
    print('OK',width,'236+4, split, incorrect scope, overdelivery, repeated inspection, count and reload',flush=True)
    p.close()


if __name__=='__main__':
    with sync_playwright() as pw:
        b=pw.chromium.launch(channel='chrome')
        for size in [(1440,900),(375,812),(320,740)]:
            lot(b,*size)
        b.close()
