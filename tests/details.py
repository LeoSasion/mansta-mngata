"""Exercise the shared catalog, drill-downs and safeguards on the real site."""
import csv
from io import StringIO
from pathlib import Path
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]


def visit(browser, entry, width=1440, height=900, tasks=False):
    mobile = width <= 800
    p = browser.new_page(viewport=dict(width=width, height=height), has_touch=mobile,
                         is_mobile=mobile, accept_downloads=True)
    errors = []
    p.on("pageerror", lambda e: errors.append(e.stack))
    p.on("requestfailed", lambda r: errors.append((r.url[:120], r.failure)))
    p.set_default_timeout(9000)
    # Loading the self-contained version decodes all photos again on a reload.
    # Don't inherit the much shorter timeouts for individual UI controls.
    p.set_default_navigation_timeout(45000)
    p.goto(entry + ('#tasks' if tasks else ''), timeout=60000)
    assert not errors, errors
    p.wait_for_function("window.opsReady && typeof TaskIndex !== 'undefined'")
    return p, errors


def enter(p, section):
    p.locator('#' + section).evaluate("e=>e.scrollIntoView({behavior:'instant'})")
    p.locator('#' + section + '.inShot').wait_for()


def download(p, selector, ext):
    with p.expect_download() as pending:
        p.click(selector)
    file = pending.value
    assert file.suggested_filename.endswith(ext) and not file.failure()
    return file.path().read_text(encoding='utf-8-sig')


def catalog(browser, entry, width, height):
    p, errors = visit(browser, entry, width, height, tasks=True)
    mobile = width <= 800
    p.locator('#searchCase[open]').wait_for()
    p.wait_for_function("document.querySelectorAll('[data-record]').length===155")
    assert p.locator('#cases h4').count() == 18
    assert p.locator('#cases .launchTool').count() == 106
    # Check every row on the rendered page, including both branches and the SVG path.
    issues = p.evaluate("""()=>{
        const bad=[], entries=caseLibrary.flat()
        const labels=new Set(entries.map(r=>r[0]))
        if(labels.size!==entries.length)bad.push('duplicate title')
        for(const button of $$('[data-catalog]')){
            const label=button.dataset.catalog
            if(label&&!labels.has(label)&&!departments.some(d=>d[0]===label))bad.push(label)
        }
        const tools=['pilot','train','style','brief','settle','inspectCopy','refundNew','refundTransit','refundReceived']
        for(const b of $$('[data-demo]')){
            const d=b.dataset.demo
            if(!d||!(tools.includes(d)||d in specificTools||document.getElementById(d)||(+d>=0&&+d<14)))bad.push('unknown action '+d)
        }
        $$('[data-record]').forEach((b,index)=>{
            const row=entries[index]
            b.click()
            if(row.length!==7||row.some(t=>!t.trim())||row[2]===row[3]||row[5]===row[6])bad.push(row[0])
            if($('#taskName').textContent!==row[0]||$('.caseRule strong').textContent!==row[4])bad.push(b.textContent)
            $$('.samplePaths button').forEach((opt,j)=>{
                opt.click()
                if(opt.textContent!==row[2+j]||opt.getAttribute('aria-pressed')!=='true'||
                   $('.caseOutcome p').textContent!==row[5+j]||!$$('.caseWiring g')[j].classList.contains('sending'))bad.push(row[0]+j)
            })
            const a=$('.samplePaths button').getBoundingClientRect()
            const z=$('.samplePaths button+button').getBoundingClientRect()
            if(innerWidth>800&&innerHeight>=720&&$('.caseFile').getBoundingClientRect().bottom>$('#caseView').getBoundingClientRect().bottom)bad.push('footer '+row[0])
            if(a.bottom>=z.top||$('#caseView').scrollWidth>$('#caseView').clientWidth+1)bad.push('layout '+row[0])
        })
        return bad
    }""")
    assert not issues, issues
    if mobile:
        p.click('.toList')
    p.fill('#query','云白')
    before=p.inner_text('[data-record][aria-pressed=true]')
    p.locator('#query').press('ArrowDown')
    assert p.inner_text('[data-record][aria-pressed=true]') != before
    p.locator('#query').press('Enter')
    assert p.inner_text('#taskName')!=before and p.locator('.caseRun').is_visible()
    if mobile:
        p.click('.toList')
    p.fill('#query', '演示中不存在的任务')
    p.locator('#caseClear').wait_for()
    p.click('#caseClear')
    p.select_option('#department', label='客服')
    p.fill('#query', 'SO063 退款')
    p.click('#cases [data-record]')
    p.click('.samplePaths button:nth-child(2)')
    note = download(p, '.caseFile', '.txt')
    assert '申请 ¥399' in note and '超额 ¥30' in note
    p.click('.caseOpen')
    p.locator('.refundLab').wait_for()
    p.click('#close')
    p.locator('#searchCase[open]').wait_for()
    assert p.locator('.needsReview').count() and p.input_value('#query') == 'SO063 退款'
    if mobile:
        p.keyboard.press('Escape')
        p.locator('#cases').wait_for()
    p.select_option('#department', value='')
    p.fill('#query', '直播手卡生成')
    p.click('#cases [data-record]')
    p.click('.samplePaths button:nth-child(2)')
    p.click('.caseOpen')
    p.wait_for_function("tool===0 && Studio.draft.channel===2 && location.hash==='#bench'")
    assert '岗位任务' in p.inner_text('#toolBack')
    p.click('#toolBack')
    p.locator('#searchCase[open]').wait_for()
    assert p.inner_text('#taskName') == '直播手卡生成' and p.input_value('#query') == '直播手卡生成'
    assert p.locator('.samplePaths [aria-pressed=true]').inner_text() in download(p, '.caseFile', '.txt')
    p.click('#exitSearch')
    enter(p, 'scene25')
    assert p.locator('#scene25 .twigs button').count() == 36
    assert not p.locator('.network .twigs>span:not(:has(button))').count()
    p.click('#scene25 [data-catalog="会员营销短信草稿"]')
    assert p.inner_text('#taskName') == '会员营销短信草稿'
    p.click('#exitSearch')
    p.click('#directory')
    p.click('.taskShortcut')
    assert '155 项任务' in p.inner_text('#caseCount')
    assert p.locator('#searchCase').evaluate('e=>e.scrollWidth<=e.clientWidth+1')
    assert not errors, errors
    print(width, '155 tasks, 310 branches, tools, drill-downs and return state OK')
    p.close()


def allocations(browser, entry, width, height):
    p, errors = visit(browser, entry, width, height)
    enter(p, 'stock')
    for limit, expected in [(None, 120), ('Home', 0), ('End', 282)]:
        if limit:
            p.locator('#stock [name=budget]').press(limit)
        p.click('#txLogic')
        assert p.locator('button.lotRow').count()==8
        assert p.locator('dialog[open]').evaluate('e=>e.scrollWidth<=e.clientWidth+1')
        if width>800 and height>=720:
            assert p.locator('#exportOrders').evaluate('''e=>
              e.getBoundingClientRect().bottom+6<=e.closest("dialog").getBoundingClientRect().bottom''')
        p.click('button.lotRow:nth-of-type(3)')
        assert '云白 L' in p.inner_text('.lotDetail')
        data = list(csv.DictReader(StringIO(download(p,'#exportOrders','.csv'))))
        assert len(data)==8 and len({(r['颜色'],r['尺码']) for r in data})==8
        assert sum(int(r['建议追单（件）']) for r in data)==expected
        assert sum(float(r['占用金额（元）']) for r in data)<=float(data[0]['可用预算（元）'])
        for r in data:
            size=int(r['建议追单（件）'])
            assert not size%6 and (size==0 or size>=12)
            assert size+int(r['未分配（件）'])==int(r['目标（件）'])
            assert round(float(r['成本单价（元）'])*size,2)==float(r['占用金额（元）'])
        p.click('#lotOpen')
        assert '云白 / L' in p.inner_text('#txSize')
    p.locator('#stock [name=lead]').press('End')
    p.click('#txLogic')
    assert '销售期已结束' in p.inner_text('.lotDetail') and p.evaluate('Ops.s.reorder===0')
    assert not errors, errors
    print(width, 'Stock drill-down, eight sizes, CSV amounts and zero-budget/season limits OK')
    p.close()


def records(browser, entry):
    p, errors = visit(browser, entry)
    enter(p,'sop')
    p.select_option('#procedure',index=2)
    for idx,order in enumerate(('SO-036','SO-041','SO-063')):
        p.click(f'#sRecord [data-shipment="{idx}"]')
        for step in range(4):
            p.locator('#steps button').nth(step).click()
            title=p.inner_text('#sTitle')
            p.click('#sDetails')
            assert order in p.inner_text('#content') and title==p.inner_text('#content h2')
            assert p.inner_text('#sOutput strong') in p.inner_text('#content')
            p.click('#close')
    enter(p,'bench')
    p.locator('#apps button').nth(1).click()
    for text,expected in [('YW-01 S 码的袖口多宽？','13 ± 0.3'), ('蓝色 L 码袖口多宽？','没有匹配条目'),
                          ('袖口多宽','没有匹配条目'),('YW-02 洗护说明','没有匹配条目'),
                          ('SO-063 已签收能改地址吗','没有匹配条目'),('机洗过了还能退吗？','需核实订单'),
                          ('未知问题','没有匹配条目')]:
        p.fill('.askBox input',text)
        p.locator('.askBox input').press('Enter')
        assert expected in p.inner_text('.chatProofBody'), text
        if '没有匹配' in expected:
            assert p.inner_text('.chatProof .stRow span')=='待核对'
    assert not errors, errors
    print('All 12 SOP details and customer inquiry evidence OK')
    p.close()


def prices(browser, entry):
    p,errors=visit(browser, entry,1473,1021)
    def click(q):
        p.locator(q).first.click()
    enter(p,'sop')
    for i in range(3):
        p.locator('#pins button').nth(i).click()
    click('#handoff')
    click('#generate')
    click('#previews button')
    if not p.evaluate('batch.planned'):
        click('#advance')
        click('#schedule .opAction')
        click('#jobOK')
    click('#advance')
    click('#reviewRoute')
    click('#reviewRoute')
    click('#jobOK')
    assert p.evaluate('priceReview().approved')
    enter(p,'sop')
    p.select_option('#procedure',index=1)
    click('#sRecord [data-resolve=version]')
    enter(p,'swim')
    click('#jobs button:nth-child(14)')
    assert p.evaluate('!batch.listed && !priceReview().approved && proc===1')
    click('#handoff')
    click('#handoff')
    click('#sRecord [data-resolve=timeout]')
    enter(p,'swim')
    click('#advance')
    assert p.evaluate('!batch.listed && !priceReview().approved && proc===1 && step===3')
    enter(p,'profit')
    p.locator('#profit [name=discount]').press('Home')
    enter(p,'cockpit')
    click('#execLinks [data-topic=profit]')
    assert p.evaluate('proc===1 && priceGate.pending===399 && charge()===499 && step===0')
    assert '¥399' in p.inner_text('#sNote')
    click('#handoff')
    assert p.evaluate('!batch.discountOK && !priceGate.timeout && checks[1].every(v=>!v)')
    assert not errors, errors
    print('Version discrepancy and unresolved receipt block approval and publishing OK')
    p.close()


if __name__ == '__main__':
    with sync_playwright() as pw:
        browser = pw.chromium.launch(channel='chrome')
        offline = (ROOT / '曼加塔-经营版.html').as_uri()
        for entry,w,h in [(offline,1440,900),((ROOT/'local-runtime/prototype/index.html').as_uri(),360,740)]:
            catalog(browser,entry,w,h)
            allocations(browser,entry,w,h)
        allocations(browser,(ROOT/'local-runtime/prototype/index.html').as_uri(),1920,900)
        records(browser,offline)
        prices(browser,offline)
        browser.close()
