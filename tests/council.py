"""Cross-role decision rehearsal in the local browser. All data are fictitious."""
import sys
from office import Desk, sync_playwright


def check(browser, width=1440, scene='day'):
    x = Desk(browser, 'council', scene, width)
    page = x.p
    page.set_default_timeout(20000)
    try:
        if not page.locator('[data-of="go:meeting"]').first.is_visible():
            x.hit('menu')
        x.hit('go:meeting')
        x.assert_fit()
        if scene == 'blank':
            x.check("OfficeUI.where()==='meeting' && !s.cards.length")
            return
        x.check("OfficeUI.where()==='meeting' && s.events.length===120")
        x.snap('plan')
        x.hit('ocHistory')
        x.check("OfficeUI.all('.odBucket').length===5")
        x.hit('ocBacktest')
        x.fill('guess',2)
        x.send('ocBacktest')
        x.check("OfficeUI.all('.odScore').length===5&&s.events.length===120")
        x.snap('backtest')
        x.hit('ocHistory')
        x.hit('ocDemand:all')
        x.check("OfficeUI.one('[name=goal]').value!=='44'")
        x.hit('ocPreset:0')
        x.check("OfficeUI.one('[data-of=\"ocPick:2\"]').getAttribute('aria-pressed')==='true'")
        x.hit('ocPreset:2')
        x.check("OfficeUI.one('[data-of=\"ocPick:1\"]').getAttribute('aria-pressed')==='true'")
        x.hit('ocPreset:1')
        x.check("OfficeUI.one('.ocGrid').innerText.includes('赶不上')")
        x.hit('ocPreset:0')
        x.fill('goal', 0)
        assert page.locator('.ocOutput [role=alert]').count() == 1
        x.fill('goal', 44)
        page.locator('.ocRange').press('ArrowRight')
        x.check("OfficeUI.one('[name=goal]').value==='45'")
        page.locator('.ocRange').press('ArrowLeft')
        for n in (0, 3, 4, 5):
            x.hit('ocEvidence:'+str(n))
            x.assert_fit()
            x.hit('dismiss')
        x.check("s.rows.length===120")
        x.hit('ocPick:0')
        x.hit('ocPick:auto')
        x.send('ocPlan')
        x.send('ocSubmit')
        x.check("s.meetings.length===1 && s.meetings[0].plan.extra===15")
        x.snap('countersign')
        for k in (1, 0, 2):
            x.hit('ocCheck:'+str(k))
            x.send('ocVote')
        x.hit('ocVerdict:1')
        x.send('ocApprove')
        x.check("s.meetings[0].sign && s.cards[6].stage==='quote' && t.moves[1].left[1]===24")
        x.snap('dispatch')
        x.hit('move:1:2')
        x.hit('shortMove:1:2')
        x.send('arrive')
        x.check("OfficeUI.path[0]==='meeting' && t.moves[1].status==='short'")
        x.hit('move:1:2')
        x.hit('resolveMove:1:2:recover')
        x.hit('yes')
        x.check("OfficeUI.path[0]==='meeting' && t.moves[1].status==='found'")
        x.hit('ocSell:1')
        x.send('ocBuy')
        x.check("s.meetings[0].orders.length===1 && t.orders.at(-1).n===2")
        x.replay()
        page.reload()
        page.locator('[data-of="ocClose"]').wait_for()
        x.check("s.meetings[0].orders.length===1")
        x.hit('ocClose')
        x.fill('note', '实收与试卖结果已留档，后续按原单发货。')
        x.send('ocFinish')
        x.check("s.meetings[0].closed.locked===2")
        x.hit('ocRecords')
        x.assert_fit()
        x.hit('dismiss')
        x.replay()
        x.snap('closed')
    except Exception:
        print('Stopped at', x.info(), x.errors, flush=True)
        x.snap('failure')
        raise
    finally:
        page.close()
    print('Decision, transfer, short receipt, original order, resume and close passed', width, flush=True)


if __name__ == '__main__':
    with sync_playwright() as pw:
        browser = pw.chromium.launch(channel='chrome')
        try:
            for w in map(int, sys.argv[1:] or [1440, 390, 320]):
                check(browser, w)
            check(browser, 390, 'blank')
        finally:
            browser.close()
