"""Exercise actual controls and downloads in the self-contained site and Pages build."""
from pathlib import Path
from xml.etree import ElementTree
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]


def run(browser, entry, width=1604, height=901):
    mobile = width < 801
    p = browser.new_page(viewport={"width": width, "height": height},
                         has_touch=mobile, is_mobile=mobile, accept_downloads=True)
    errors = []
    p.on("pageerror", lambda e: errors.append(e.stack))
    p.on("requestfailed", lambda r: errors.append((r.url[:125], r.failure)))
    p.set_default_timeout(9000)
    p.goto(entry, timeout=45000)
    p.wait_for_function("window.opsReady && typeof PracticeLab !== 'undefined'")
    # Jumping directly to a panel avoids testing intermediate scroll animation.
    def enter(section):
        p.locator('#'+section).evaluate("el=>el.scrollIntoView({behavior:'instant'})")
        p.locator('#'+section+'.inShot').wait_for()
    def click(q):
        p.locator(q).first.click()
    def file(q, ext):
        with p.expect_download() as pending:
            click(q)
        item = pending.value
        assert item.suggested_filename.endswith(ext) and not item.failure()
        return item.path().read_text(encoding="utf-8-sig")
    def pick(i):
        click(f'#apps button:nth-child({i+1})')
        assert p.evaluate('tool') == i
    def case(i):
        p.select_option('#workflow', index=i)
        assert p.evaluate("wf") == i
    def gate(wrong):
        assert p.evaluate('wrong') == wrong
        assert p.locator('#nodes button').count() == 6
        assert p.locator('#edges g').count() == 5
        p.locator('#seek').press('End')
        assert p.locator('#nodes .currentPhase').count() == 1
        assert p.locator('#nodes button').nth(4 if wrong else 5).evaluate(
            "e=>e.classList.contains('currentPhase')")
    def check():
        assert not errors, errors[:4]
        assert p.evaluate("document.documentElement.scrollWidth<=innerWidth")
    check()
    click('#directory')
    click('[data-shelf="1"]')
    assert p.locator('.demoShelf button').count() == 19
    click('.demoShelf [data-demo="style"]')
    click('.sampleColor button:nth-child(3)')
    p.locator('[data-field=length]').press('End')
    p.locator('[data-field=neck]').press('Home')
    click('.sampleRoom .stChoices button:nth-child(2)')
    assert '衣长 +10 cm' in p.inner_text('.specDelta')
    drawing = file('#exportStyle', '.svg')
    assert 'V4 改款提案' in drawing and '88 cm' in drawing and '绛红' in drawing
    assert ElementTree.fromstring(drawing).get('viewBox') == '0 0 640 585'
    click('#styleReset')
    assert 'V3' in p.inner_text('.specDelta')
    click('#close')
    enter('bench')
    pick(0)
    assert p.locator('.copyChecks input').last.is_disabled()
    pick(1)
    click('.chatQueue button:nth-child(6)')
    assert '含量待复核' in p.inner_text('.chatProofBody')
    click('.chatProof .cta')
    assert '已转人工' in p.inner_text('.chatStatus')
    click('.chatProofBody [data-demo="7"]')
    click('.scanAction button')
    assert '?0%' in p.inner_text('.scanFields')
    click('.scanAction button')
    assert '待确认' in p.inner_text('.scanFields')
    assert not p.evaluate("Studio.draft.verified")
    click('.scanAction button')
    assert p.evaluate("Studio.draft.verified")
    click('.scanAction button')
    assert p.locator('.copyChecks input').last.is_checked()
    assert '80% 羊毛' in file('#copyExport', '.md')
    click('.copyChannels button:nth-child(3)')
    assert '试算到手价' in file('#copyExport', '.md')
    click('.copyChannels button:first-child')
    # Source/copy fields render plain text even after an app switch.
    p.fill('#copyTitle', '测试<样衣> & 云纹')
    pick(1)
    assert '80% 羊毛' in p.inner_text('.chatProofBody')
    click('.chatProof .cta')
    assert '已采用' in p.inner_text('.chatStatus')
    p.fill('.askBox input', '其他款有羊毛吗')
    p.locator('.askBox input').press('Enter')
    assert '没有匹配条目' in p.inner_text('.chatProofBody')
    pick(0)
    assert p.input_value('#copyTitle') == '测试<样衣> & 云纹'
    p.fill('#copyTitle', '云纹立领外套')
    click('.copyActions [data-demo="inspectCopy"]')
    p.wait_for_function("wf===3 && location.hash==='#examples'")
    assert '80% 羊毛' in p.input_value('.caseCopy textarea')
    gate(False)
    click('#reviewRoute')
    p.wait_for_function("location.hash==='#bench' && tool===0")
    assert '已交给' in p.inner_text('.copyActions p')
    p.fill('#copyTitle', '云纹立领外套 · 防水')
    assert '未发布' in p.inner_text('.copyActions p')
    enter('examples')
    p.wait_for_function("wrong && document.querySelector('.caseCopy textarea').value.includes('防水')")
    gate(True)
    enter('bench')
    pick(0)
    p.fill('#copyTitle', '云纹立领外套')
    pick(2)
    click('.reviewBars button:nth-child(2)')
    assert p.locator('.reviewBars .flagged').count() == 8
    assert '75%' in p.inner_text('.reviewQuote')
    click('.reviewActions .cta')
    assert 'RV-03-01' in p.inner_text('#content')
    click('#content [data-demo="trace"]')
    p.wait_for_function("location.hash==='#trace'")
    assert p.locator('#trace [data-lot="03"][aria-pressed=true]').count() == 2
    enter('bench')
    pick(2)
    click('.reviewFilters button:nth-child(3)')
    click('.reviewBars button:nth-child(1)')
    assert p.locator('.reviewActions .cta').is_disabled()
    pick(5)
    click('#directory')
    click('[data-shelf="1"]')
    click('.demoShelf [data-demo="film"]')
    p.wait_for_function("document.querySelector('#filmPlay').dataset.running==='true' && +document.querySelector('#filmTime').value>0")
    click('.filmCuts button:nth-child(2)')
    assert p.locator('#filmPlay').get_attribute('data-running') == 'false'
    p.fill('#filmCaption', '云纹立领')
    click('.durations button:nth-child(3)')
    click('.format button:nth-child(2)')
    assert p.locator('.filmFrames canvas').first.evaluate("c=>c.width===506 && c.height===900")
    captions = file('.filmOutput button', '.srt')
    assert '00:00:03,000 --> 00:00:07,000\n云纹立领' in captions
    click('#filmPlay')
    p.wait_for_function("document.querySelector('#filmPlay').dataset.running==='true' && +document.querySelector('#filmTime').value>3.09")
    click('#filmPlay')
    paused = p.input_value('#filmTime')
    p.wait_for_timeout(300)
    assert p.input_value('#filmTime') == paused
    print(width, 'Design, all workbench modes, evidence and subtitles OK')
    check()
    enter('examples')
    case(0)
    gate(True)
    click('#reviewRoute')
    gate(False)
    report = file('#reviewRoute', '.txt')
    assert '210 件' in report and '25,830' in report
    click('#result [data-demo=cockpit]')
    p.wait_for_function("location.hash==='#cockpit'")
    p.locator('#execQty').press('ArrowLeft')
    assert p.input_value('#execQty') == '209'
    click('#toolBack')
    p.wait_for_function("location.hash==='#examples' && wrong")
    gate(True)
    assert '209 件' in p.inner_text('#nodes')
    assert '多报 1 件' in p.inner_text('#answer')
    click('#reviewRoute')
    assert '209 件' in file('#reviewRoute', '.txt')
    case(1)
    gate(True)
    click('#reviewRoute')
    gate(False)
    click('#reviewRoute')
    p.wait_for_function("location.hash==='#bench' && tool===0")
    assert p.input_value('#copyTitle') == '云纹立领外套'
    enter('examples')
    case(2)
    gate(True)
    click('#reviewRoute')
    gate(False)
    assert p.evaluate('charge()===399 && !batch.discountOK && !batch.listed')
    case(3)
    click('[data-preset=sample]')
    gate(True)
    def selected_copy():
        return p.locator('#caseFields textarea').evaluate('e=>e.value.slice(e.selectionStart,e.selectionEnd)')
    click('.caseMatches button')
    assert selected_copy() == '防水'
    click('.caseMatches button:nth-child(2)')
    assert selected_copy() == '100%'
    p.fill('#caseFields textarea', '面料含 80% 羊毛，又称 90% 羊毛。')
    click('#caseFields button[type=submit]')
    gate(True)
    click('.caseMatches button')
    assert selected_copy() == '90% 羊毛'
    p.fill('#caseFields textarea', '云纹立领外套，门襟三副盘扣。')
    assert p.locator('#run').is_disabled()
    click('#caseFields button[type=submit]')
    gate(False)
    assert '三副盘扣' in file('#reviewRoute', '.txt')
    case(4)
    gate(True)
    p.select_option('#caseFields select[name=item]', index=1)
    gate(False)
    assert '本款宽 2 cm' in p.inner_text('#answer')
    assert '540 mm,54' in file('#reviewRoute', '.csv')
    case(5)
    gate(False)
    p.select_option('#caseFields select[name=threshold]', index=3)
    gate(True)
    p.select_option('#caseFields select[name=threshold]', index=1)
    click('#reviewRoute')
    p.wait_for_function("location.hash==='#bench' && tool===2")
    assert '03 批' in p.inner_text('.reviewQuote')
    pick(1)
    click('.chatQueue button:nth-child(5)')
    click('.chatProofBody [data-demo=refundTransit]')
    p.wait_for_function("location.hash==='#sop' && proc===2")
    assert 'SO-041' in p.inner_text('#sRecord')
    click('#sRecord [data-resolve=evidence]')
    click('#handoff')
    click('#handoff')
    assert p.evaluate("step===2 && !checks[2][2]")
    click('#handoff')
    assert p.evaluate("step===2 && !checks[2][2] && !SopRecord.order.issue")
    click('#handoff')
    assert p.evaluate("step===3 && checks[2][2]")
    click('#sRecord [data-shipment="0"]')
    assert p.evaluate("step===0 && checks[2].every(v=>!v)")
    print(width, 'All workflow branches, pending edits and shipping exceptions OK')
    check()
    enter('scene26')
    click('#scene26 .labShortcut')
    assert '超出可退金额' in p.inner_text('.refundOutcome')
    click('.refundForm .stChoices button:first-child')
    assert '缺少退件凭据' in p.inner_text('.refundOutcome')
    click('#refundNext')
    click('#refundNext')
    assert p.input_value('#refundAmount') == '369'
    click('#refundNext')
    assert '禁止重提' in p.inner_text('.refundOutcome')
    assert p.locator('#refundAmount').is_disabled()
    click('.refundLab [data-demo=refundReceived]')
    p.wait_for_function("location.hash==='#sop' && proc===2")
    assert '退款待回查' in p.inner_text('#sRecord')
    click('#handoff')
    click('#handoff')
    click('#handoff')
    assert p.evaluate("step===2 && !checks[2][2]")
    assert p.locator('#refundAmount').is_disabled()
    click('#refundNext')
    assert p.inner_text('.refLimit strong') == '¥0'
    click('#close')
    assert '已退 ¥369' in p.inner_text('#sRecord')
    click('#handoff')
    assert p.evaluate("step===3 && checks[2][2]")
    enter('scene20')
    click('#scene20 .labShortcut')
    assert '退回复测' in p.inner_text('.pilotVerdict')
    click('#acceptPilot')
    assert '¥800' in p.inner_text('.pilotVerdict')
    click('[data-sample="2"]')
    assert '合格成本' in p.inner_text('.pilotVerdict')
    p.locator('.pilotControls input').last.press('Home')
    click('#acceptPilot')
    assert '已确认移交' in p.inner_text('.pilotVerdict')
    data = file('.pilotSave','.csv')
    assert '模拟验收已确认' in data
    click('#acceptPilot')
    assert '3 / 4' in p.inner_text('.trainingLook')
    assert '待处理' in file('#trainingSave', '.txt')
    click('.trainingRows button:not(.done)')
    p.wait_for_function("tool===3 && location.hash==='#bench'")
    click('#film button:nth-child(3)')
    click('#generate')
    assert p.locator('#previews button').count() == 4
    click('#previews button')
    p.wait_for_function("location.hash==='#swim' && !!batch.photo")
    click('#directory')
    click('.directoryHead [data-demo=train]')
    assert p.locator('.trainingRows .done').count() == 4
    assert '完成 4 / 4' in file('#trainingSave', '.txt')
    click('#close')
    enter('scene24')
    click('#finder')
    p.fill('#query','直播手卡')
    click('#cases li [data-demo=live]')
    p.wait_for_function("tool===0 && Studio.draft.channel===2")
    assert '主播提词' in p.inner_text('.copyBody')
    enter('contact')
    click('#brief')
    p.select_option('#stage',label='采购与排产')
    p.fill('#need','订单与产线的交期核对')
    assert '按期交付率' in p.inner_text('.briefPage')
    brief = file('#save','.txt')
    assert '订单与产线的交期核对' in brief and '按期交付率' in brief
    click('#close')
    check()
    print(width, 'Refund replay, pilot scoring, practice, task index and local brief OK')
    p.close()


def check_slow_assets(browser):
    """A format change must survive a slow sheet, a failed request and a retry."""
    p = browser.new_page(viewport={"width": 390, "height": 844}, is_mobile=True, has_touch=True)
    errors, pending = [], []
    p.on("pageerror", lambda error: errors.append(error.message))
    p.set_default_timeout(8000)
    assets = {f.name: f for f in (ROOT / 'local-runtime/prototype').iterdir() if f.suffix in {'.webp','.js','.css'}}
    assets[''] = ROOT / 'local-runtime/prototype/index.html'

    def respond(route):
        name = route.request.url.split('/')[-1].split('?')[0]
        if name == 'sheet.webp' and not pending:
            pending.append(route)
        elif name in assets:
            route.fulfill(path=assets[name])
        else:
            route.abort()

    p.route('**/*', respond)
    p.goto('https://mansta.test/', wait_until='domcontentloaded')
    p.locator('#bench').evaluate("e=>e.scrollIntoView({behavior:'instant'})")
    p.locator('#apps button').nth(5).click()
    p.locator('.format button').last.click()
    assert p.locator('.filmMonitor .mediaNotice').is_visible()
    assert p.locator('#filmPlay').is_disabled()
    assert p.locator('#generate').is_disabled()
    pending[0].abort()
    p.locator('.mediaNotice button').click()
    p.wait_for_function("mediaState==='ready'")
    assert p.locator('#filmPlay').is_enabled() and p.locator('#generate').is_enabled()
    assert not p.locator('.mediaNotice').count()
    assert p.locator('.filmFrames canvas').first.evaluate("c=>c.width===506 && c.height===900")
    assert not errors, errors
    p.close()
    print('Slow media, failed request and in-place retry OK')


if __name__ == '__main__':
    with sync_playwright() as pw:
        browser = pw.chromium.launch(channel='chrome')
        run(browser, (ROOT / '曼加塔-经营版.html').as_uri())
        run(browser, (ROOT / 'local-runtime/prototype/index.html').as_uri(), 390, 844)
        check_slow_assets(browser)
        browser.close()
