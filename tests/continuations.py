"""Local interaction checks. No remote services, saved logins or business data required."""
import csv
from io import StringIO

from playwright.sync_api import sync_playwright

from details import ROOT, download, enter, visit

OFFLINE = (ROOT / '曼加塔-经营版.html').as_uri()
WEB = (ROOT / 'local-runtime/prototype/index.html').as_uri()


def practice(browser, width, height):
    p, errors = visit(browser, OFFLINE if width > 800 else WEB, width, height, tasks=True)
    p.wait_for_selector('[data-record]')
    p.locator('[data-practice="01-01"]').click()
    assert '扣除多少件' in p.inner_text('.cdForm')
    p.click('.cdBack')
    p.click('.samplePaths button + button')
    p.click('.caseStart')
    p.fill('.cdNumber input', '13')
    p.click('.cdPrimary')
    assert '重新核对' in p.inner_text('.cdError')
    p.fill('.cdNumber input', '14')
    p.fill('.cdNote input', '申请调减 14 件')
    p.click('.cdPrimary')
    assert '14件' in p.inner_text('.cdSummary')
    p.click('[data-cd=reject]')
    p.fill('.cdReturn input', '请写出调整后的数量')
    p.click('.cdReturn .cdPrimary')
    assert '调整后的数量' in p.inner_text('.cdWarn')
    p.click('.cdPrimary')
    assert '修改' in p.inner_text('.cdError')
    p.fill('.cdNote input', '250 - 14 = 236 件，<待核>')
    p.click('.cdPrimary')
    assert '<待核>' in p.inner_text('.cdSummary')
    p.click('[data-cd=accept]')
    assert '异常处理' in p.inner_text('.cdFinal')
    assert p.get_attribute('.cdAux a', 'href') == 'http://127.0.0.1:8820/#exercise/01-01-B'
    outcome = download(p, '[data-cd=print]', '.txt')
    for text in ('01-01-B', '14件', '调整后的数量', '236 件', '未放行'):
        assert text in outcome
    p.click('[data-cd=book]')
    p.click('[data-status=draft]')
    assert p.locator('[data-record-key]').count() == 1
    p.click('[data-record-key="01-01-A"]')
    assert p.input_value('.cdNumber input') == '' and p.input_value('.cdNote input') == ''
    p.fill('.cdNumber input', '0')
    p.keyboard.press('Escape')
    assert p.locator('.caseRun').is_visible()
    p.click('.samplePaths button + button')
    p.click('.caseStart')
    assert p.locator('.cdFinal').is_visible()
    p.click('[data-related]')
    assert p.inner_text('#taskName') == '库存同步与对账'
    assert '236 件' in p.inner_text('.caseCover .cdCarry')
    assert p.get_attribute('.samplePaths button + button','aria-pressed')=='true'
    if width <= 800:
        p.click('.toList')
    p.click('#caseBook')
    assert p.locator('[data-record-key]').count() == 2
    text = download(p, '[data-cd=printAll]', '.txt')
    assert '01-01-A' in text and '01-01-B' in text
    p.click('[data-record-key="01-01-B"]')
    p.click('[data-related]')
    p.click('.caseStart')
    assert '<待核>' in p.inner_text('.caseDesk .cdCarry')
    p.fill('.cdNumber input','12')
    p.fill('.cdNote input','按货位复盘')
    p.click('.cdPrimary')
    p.click('[data-cd=reject]')
    p.fill('.cdReturn input','补充实物依据')
    p.click('.cdReturn .cdPrimary')
    p.reload()
    p.wait_for_function('window.opsReady')
    p.goto(p.url.split('#')[0]+'#tasks')
    p.click('#caseBook')
    assert p.locator('[data-record-key]').count()==3
    p.click('[data-record-key="03-03-B"]')
    assert '补充实物依据' in p.inner_text('.cdWarn')
    assert p.input_value('.cdNumber input')=='12' and p.input_value('.cdNote input')=='按货位复盘'
    p.fill('.cdNote input','已核实实物与单据的差额')
    p.click('.cdPrimary')
    p.click('[data-cd=accept]')
    assert '01-01-B 平台活动报名 → 03-03-B 库存同步与对账' in download(p,'[data-cd=print]','.txt')
    p.click('[data-case-desk="stocktake"]')
    assert p.is_visible('.stockDesk')
    p.click('#close')
    p.wait_for_selector('#searchCase[open] .caseDesk .cdCarry')
    assert '03-03-B' in p.inner_text('.cdNav')
    p.click('.caseDesk .cdCarry')
    assert '01-01-B' in p.inner_text('.cdNav') and '236 件' in p.inner_text('.cdSummary')
    p.click('[data-cd=book]')
    p.click('[data-record-key="01-01-A"]')
    assert p.input_value('.cdNumber input')=='0'
    assert not errors, errors
    p.close()
    print(width, 'branch isolation, incorrect answers, redo, record and export OK')


def exercises(browser):
    p, errors = visit(browser, WEB, 1280, 760, tasks=True)
    p.wait_for_selector('[data-record]')
    info = p.evaluate("""() => {
      const buttons = $$('[data-record]')
      const all = new Map(buttons.map(el => [el.dataset.record, el.textContent]))
      let count=0, numbers=0
      const expect=(ok,id,stage)=>{ if(!ok)throw new Error(id+' '+stage) }
      expect(buttons.length===155 && caseChecks.size===155,'catalog','size')
      expect($$('.launchPractice').length===49,'catalog','missing exercises')
      for(const btn of buttons){
        const id=btn.dataset.record, rule=caseChecks.get(btn.textContent)
        expect(rule.id===id && rule.answers[0]!==rule.answers[1],id,'plan')
        if(rule.unit)numbers++
        for(const b of [0,1]){
          btn.click()
          $$('.samplePaths button')[b].click()
          $('.caseStart').click()
          const form = $('.cdForm')
          expect(form && form.innerText.includes(rule.question),id,'prompt')
          const pick=index=>{
            if(rule.unit)form.elements.choice.value=rule.answers[index]
            else Array.from(form.elements.choice).find(e=>e.value===rule.answers[index]).click()
            form.requestSubmit()
          }
          pick(1-b)
          expect(!!$('.cdError')?.textContent,id,'wrong branch accepted')
          pick(b)
          expect($('.cdSummary strong')?.textContent===rule.answers[b]+(rule.unit||''),id,'review')
          $('[data-cd="accept"]').click()
          const target=$('[data-related]')
          const expected=rule.links[b]||rule.links[0]
          expect(target.dataset.related===expected && target.querySelector('strong').textContent===all.get(expected),id,'link')
          expect($('#caseView').scrollWidth<=$('#caseView').clientWidth+1,id,'overflow')
          count++
        }
      }
      $('#caseBook').click()
      return [count,numbers,$$('.cdIndex button').length]
    }""")
    assert info == [310, 34, 310], info
    p.reload()
    p.wait_for_function('window.opsReady')
    p.goto(p.url.split('#')[0]+'#tasks')
    p.click('#caseBook')
    assert p.locator('[data-record-key]').count()==310
    for code, desk, root in [
        ('03-03','stocktake','.stockDesk'),('16-01','supply','.supplyDesk'),
        ('12-01','ledger','.odLedger'),('04-05','reviews','.rvQueue'),('10-03','orders','#odForm')
    ]:
        p.click(f'[data-record-key="{code}-B"]')
        p.click(f'[data-case-desk="{desk}"]')
        p.wait_for_selector('dialog[open] '+root)
        p.click('#close')
        p.wait_for_selector('#searchCase[open] .cdFinal')
        assert code+'-B' in p.inner_text('.cdNav')
        p.click('[data-cd=book]')
    assert not errors, errors
    print('All 155 exercises and 310 decisions, related records and opposite-branch checks OK')
    p.close()


def drilldown(browser, width, height):
    p, errors = visit(browser, OFFLINE if width > 800 else WEB, width, height)
    enter(p, 'examples')
    for case in range(6):
        p.select_option('#workflow', index=case)
        checked = p.evaluate("""() => {
          const visits = []
          for(const [i,b] of $$('#nodes button').entries()){
            b.click()
            if(!dialog.open || playing || !$('.tracePane') || !$('.tracePane h2').textContent.includes(route[i].split('|')[0]))throw Error('Missing node '+i)
            if(dialog.scrollWidth>dialog.clientWidth+1)throw Error('Overflow '+i)
            const [a,z,c,d,t]=$$('.tracePath button').map(el=>el.getBoundingClientRect())
            if(!(a.right<c.left && z.right<c.left && a.bottom<z.top && c.right<d.left && d.right<t.left))throw Error('Node order '+i)
            if(i>=4&&i!==(wrong?4:5)){
              if($('#traceSave')||!$('.traceMeta b').textContent.includes('未走'))throw Error('branch '+i)
              $('#traceGo').click()
              if(!$('#traceSave'))throw Error('No return to real outcome '+i)
            }
            dialog.close()
            visits.push(i)
          }
          return visits
        }""")
        assert len(checked) == 6
        assert not errors, errors
        p.locator('#nodes button').nth(1).click()
        form = p.locator('#traceEdit')
        if case == 0:
            form.locator('input').fill('210')
        elif case == 1:
            form.locator('input[value="3"]').uncheck()
        elif case == 2:
            form.locator('input').nth(1).fill('510')
            p.click('#traceGo')
            assert p.locator('#traceEdit input').first.evaluate('el=>!el.validity.valid')
            form.locator('input').nth(1).fill('100')
        elif case == 3:
            form.locator('textarea').fill('    ')
            p.click('#traceGo')
            assert form.locator('textarea').evaluate('el=>!el.validity.valid')
            form.locator('textarea').fill('云纹立领外套，门襟用三副盘扣收合。')
        elif case == 4:
            form.locator('select').select_option(index=1)
        else:
            form.locator('select[name=threshold]').select_option(index=3)
        p.click('#traceGo')
        assert p.evaluate('wrong') == (case == 5), case
        for idx in (2, 3, 4 if case == 5 else 5):
            assert p.get_attribute('.tracePath [aria-pressed=true]', 'data-path') == str(idx)
            assert p.locator('#nodes .currentPhase').count() == 1
            if idx <= 3:
                p.click('#traceGo')
        if case == 0:
            assert '210 件' in download(p, '#traceSave', '.txt')
            assert '210 件' in download(p, '#traceGo', '.txt')
        elif case == 1:
            p.click('#traceGo')
            p.wait_for_function("tool===0 && location.hash==='#bench'")
            assert '云纹立领外套' in p.input_value('#copyTitle')
            p.click('#toolBack')
            p.wait_for_function("location.hash==='#examples'")
        elif case == 2:
            p.click('#close')
            p.fill('#prices input:nth-of-type(1) >> nth=0', '510')
            p.locator('#nodes button').nth(5).click()
            assert p.locator('#traceEdit').is_visible() and not p.locator('#traceSave').count()
            p.click('#traceGo')
            assert p.evaluate("charge()") == 410
            p.click('#close')
        elif case == 3:
            p.click('.traceResources [data-catalog]')
            assert p.inner_text('#taskName') == '页面宣传用语检查'
            p.click('#exitSearch')
        elif case == 4:
            assert '540 mm,54' in download(p, '#traceGo', '.csv')
        else:
            p.click('#traceGo')
            p.wait_for_function("location.hash==='#bench' && tool===2")
    assert not errors, errors
    print(width, '36 nodes, actual vs alternate outcomes, editable sources and handoffs OK')
    p.close()


def orders(browser, width, height):
    p, errors = visit(browser, OFFLINE if width > 800 else WEB, width, height)
    enter(p, "stock")
    p.click('#txLogic')
    p.click('#lotPlan')
    assert '300 米' in p.inner_text('.roBill') and '¥17,400' in p.inner_text('.roDesk')
    p.fill('#roDelay', '4')
    assert '差 60 件' in p.inner_text('#roVerdict') and p.is_disabled('#roNext')
    p.fill('#roDaily', '61')
    assert p.is_disabled('#roNext')
    p.fill('#roDelay', '1')
    p.fill('#roDaily', '30')
    assert '按期' in p.inner_text('#roVerdict')
    p.click('#roNext')
    drops = p.locator('.roLine[data-sku]')
    assert drops.count() == 4
    row = drops.first
    assert '云白 M' in row.inner_text()
    row.locator('input').first.fill('37')
    assert p.is_disabled('#roNext')
    row.locator('input').first.fill('34')
    row.locator('input').last.fill('35')
    assert p.is_disabled('#roNext')
    row.locator('input').last.fill('3')
    assert '初检合格 115 件' in p.inner_text('#roVerdict')
    p.click('#roNext')
    p.fill('[data-field=passed]', '4')
    assert p.is_disabled('#roNext')
    p.fill('[data-field=passed]', '2')
    assert '117 件' in p.inner_text('#roVerdict')
    p.click('#roBack')
    assert row.locator('b').inner_text() == '31'
    row.locator('input').first.fill('33')
    p.click('#roNext')
    assert p.input_value('[data-field=passed]') == '0'
    p.fill('[data-field=passed]', '2')
    p.click('#roNext')
    assert '116 件' in p.inner_text('.roDesk h2')
    assert p.locator('dialog[open]').evaluate('e=>e.scrollWidth<=e.clientWidth+1')
    records = list(csv.DictReader(StringIO(download(p,'#roExport','.csv'))))
    assert len(records) == 4
    for item in records:
        assert int(item['计划件数'])==sum(int(item[s]) for s in ('短到待补','仍隔离','可售入库'))
        assert int(item['可售入库'])*145 == float(item['入库成本'])
    assert sum(int(x['可售入库']) for x in records)==116
    p.click('#roNext')
    p.locator('.txSku').nth(1).click()
    assert '放行 32 件' in p.inner_text('#txArrival') and '32 件' in p.inner_text('#txLead')
    # With a short receipt the day cursor must use the same vertical scale as the actual curve.
    p.locator('#txDay').press('ArrowRight')
    height_pct = p.locator('#txPoint').evaluate("e=>parseFloat(e.style.top)")
    assert abs(height_pct - (134-124*20/32)/1.4) < .02, height_pct
    # Changing the budget invalidates the old receipt even if the total stays 120.
    budget=p.locator('#stock [name=budget]')
    budget.press('ArrowRight')
    assert '在途' in p.inner_text('#txArrival')
    p.click('#txLogic')
    p.click('#lotPlan')
    assert p.locator('#roDaily').count() and p.input_value('#roDaily')=='60'
    p.click('#close')
    budget.press('ArrowLeft')
    assert '放行 32 件' in p.inner_text('#txArrival')
    assert p.evaluate('Ops.s.qty===240 && Ops.s.hold===4')
    p.click('#txLogic')
    p.click('#lotPlan')
    assert '116 件' in p.inner_text('.roDesk h2')
    assert '#receipt/1-36-3-1/' in p.get_attribute('.roAfter a', 'href')
    p.click('#roBack')
    allocation=list(csv.DictReader(StringIO(download(p,'#exportOrders','.csv'))))
    assert sum(int(line['验收放行（件）']) for line in allocation)==116
    assert sum(int(line['未放行（件）']) for line in allocation)==4
    assert allocation[1]['数据性质']=='模拟验收后预测'
    p.click('#lotPlan')
    p.click('#roFollow')
    assert p.is_disabled('#roPost')
    p.fill('[data-field=added]', '4')
    assert p.is_disabled('#roPost')
    p.fill('[data-field=added]', '3')
    p.fill('[data-field=hold]', '4')
    assert p.is_disabled('#roPost')
    p.fill('[data-field=hold]', '1')
    p.fill('[data-field=release]', '2')
    assert p.is_disabled('#roPost')
    p.fill('[data-field=release]', '1')
    assert '累计放行 119 件' in p.inner_text('#roVerdict')
    p.click('#roDismiss')
    assert '116 件' in p.inner_text('.roDesk h2') and not p.locator('#roJournal').count()
    p.click('#roFollow')
    p.fill('[data-field=added]', '3')
    p.fill('[data-field=hold]', '1')
    p.fill('[data-field=release]', '1')
    assert p.locator('dialog[open]').evaluate('e=>e.scrollWidth<=e.clientWidth+1')
    p.click('#roPost')
    assert '119 件' in p.inner_text('.roDesk h2') and '#receipt/1-36-0-1/' in p.get_attribute('.roAfter a','href')
    p.click('#roFollow')
    assert p.is_disabled('[data-field=added]') and p.is_disabled('[data-field=hold]')
    p.fill('[data-field=release]', '1')
    p.click('#roPost')
    assert '120 件' in p.inner_text('.roDesk h2') and not p.locator('#roFollow').count()
    records=list(csv.DictReader(StringIO(download(p,'#roJournal','.csv'))))
    assert len(records)==2 and sum(int(r['新增入库']) for r in records)==4
    assert records[1]['本规格累计入库']=='36' and records[1]['仍隔离']=='0'
    assert '#receipt/1-36-0-0/' in p.get_attribute('.roAfter a','href')
    p.click('#roNext')
    assert '放行 36 件' in p.inner_text('#txArrival')
    p.click('#txLogic')
    p.click('#lotPlan')
    assert '120 件' in p.inner_text('.roDesk h2') and not p.locator('#roFollow').count()
    p.click('#close')
    budget.press('Home')
    p.click('#txLogic')
    assert not p.locator('#lotPlan').count()
    assert not errors, errors
    print(width, 'Quote to schedule and partial receipt, stock, cost and revision checks OK')
    p.close()


def production(browser,width,height):
    p,errors=visit(browser, OFFLINE if width>800 else WEB, width, height)
    p.click('#directory')
    p.click('[data-shelf="1"]')
    p.click('.demoShelf [data-demo="style"]')
    assert p.is_disabled('#styleImpact')
    p.click('.sampleColor button:nth-child(3)')
    p.locator('[data-field=length]').press('End')
    p.locator('[data-field=neck]').press('ArrowLeft')
    p.click('.sampleRoom .stChoices button:nth-child(2)')
    p.click('#styleImpact')
    assert p.inner_text('#styleCount') == '0 / 4'
    assert p.is_disabled('#styleSubmit')
    for i, box in enumerate(p.locator('.specCheck input').all()):
        box.check()
        assert p.is_disabled('#styleSubmit') == (i<3)
    p.click('#styleSubmit')
    assert p.get_attribute('.reviewPanel a','href') == 'http://127.0.0.1:8820/#sample/2/88/4.5/1'
    assert p.locator('dialog[open]').evaluate('e=>e.scrollWidth<=e.clientWidth+1')
    sheet=download(p,'#styleSheet','.txt')
    assert all(label in sheet for label in ['88 cm','绛红','素面','4.5 cm','V3 封样'])
    p.click('#styleBack')
    p.locator('[data-field=neck]').press('ArrowRight')
    p.click('#styleImpact')
    assert p.inner_text('#styleCount') == '0 / 3' and p.is_disabled('#styleSubmit')
    assert not p.locator('#styleSheet, .reviewPanel a').count()
    p.click('#close')
    enter(p,'quality')
    p.click('#quality .qHold')
    assert p.is_disabled('#iqSave')
    for i in range(4):
        p.locator('.iqRow').nth(i).locator(f'button[data-verdict="{3 if i==3 else 1}"]').click()
    assert p.is_disabled('#iqSave')
    p.check('#iqRepair')
    assert '239 件' in p.inner_text('#iqTotal') and '隔离 1 件' in p.inner_text('#iqTotal')
    assert p.locator('dialog[open]').evaluate('e=>e.scrollWidth<=e.clientWidth+1')
    p.click('#iqSave')
    assert p.get_attribute('.inspectDesk a','href') == 'http://127.0.0.1:8820/#batch/1113'
    assert p.evaluate('Ops.s.hold===1 && $("#execQty").max==="239"')
    assert '239 件' in p.inner_text('.qGood')
    p.click('#iqExit')
    p.click('#quality .qConfirm button')
    assert p.locator('.iqRow button').count() == 3
    assert p.is_disabled('#iqSave')
    assert '上轮 · 拆线痕迹' in p.inner_text('.iqRows')
    p.click('button[data-verdict="1"]')
    p.check('#iqRepair')
    p.click('#iqSave')
    assert p.evaluate('Ops.s.hold===0 && $("#execQty").max==="240"')
    records=list(csv.DictReader(StringIO(download(p, '#iqCSV', '.csv'))))
    assert len(records)==5 and records[-1]['件号']==records[-2]['件号']=='01-240'
    assert records[-2]['仍隔离件数']=='1' and records[-1]['仍隔离件数']=='0'
    assert sum(r['处理']=='补录入库' for r in records)==4
    p.click('#iqSave')
    p.wait_for_function("location.hash==='#swim'")
    enter(p,'quality')
    p.click('#quality .qConfirm button')
    assert p.evaluate('Ops.s.hold===4 && $("#execQty").max==="236"')
    p.click('#quality .qHold')
    assert not p.locator('#iqCSV').count() and p.locator('.iqRow button').count()==12
    assert not errors,errors
    print(width,'Design revisions, partial QC release, handoff and duplicate receipt protection OK')
    p.close()


def directory(browser,width,height):
    p,errors=visit(browser, OFFLINE if width > 800 else WEB, width, height)
    def shelf():
        p.click('#directory')
        p.click('[data-shelf="1"]')
        assert p.locator('dialog[open]').evaluate('e=>e.scrollWidth<=e.clientWidth+1')

    shelf()
    buttons='.shelfRoutes [data-demo], .demoShelf [data-demo]'
    targets=p.locator(buttons).evaluate_all('els=>els.map(e=>e.dataset.demo)')
    assert len(targets)==len(set(targets))==31
    modals=dict(style='sampleRoom',brief='briefLab',settle='refundLab',train='training',pilot='pilot')
    for idx,target in enumerate(targets):
        if idx:
            shelf()
        p.locator(buttons).nth(idx).click()
        if target in modals:
            p.wait_for_selector('dialog[open] .'+modals[target])
            p.click('#close')
        elif target.isdigit() or target=='film':
            value = int(target) if target!='film' else -1
            if value<0:
                p.wait_for_function("tool===5 && location.hash==='#bench'")
            elif value<3:
                p.wait_for_function("idx=>proc===idx && location.hash==='#sop'",arg=value)
            elif value<8:
                p.wait_for_function("idx=>tool===idx && location.hash==='#bench'",arg=value-3)
            else:
                p.wait_for_function("idx=>wf===idx && location.hash==='#examples'",arg=value-8)
        else:
            p.wait_for_function("key=>location.hash==='#'+key",arg=target)
        assert not errors,(target, errors)
    shelf()
    assert '核对样衣' in p.inner_text('#continueBatch')
    p.click('#continueBatch')
    p.wait_for_function("proc===0 && step===2 && location.hash==='#sop'")
    p.click('#handoff')
    assert p.evaluate('!checks[0][2]') and '核对' in p.inner_text('#sNote')
    for part in p.locator('#parts button').all():
        part.click()
    p.click('#handoff')
    p.wait_for_function("location.hash==='#bench' && tool===3")
    shelf()
    assert '制作主图' in p.inner_text('#continueBatch')
    p.click('#continueBatch')
    p.wait_for_function("location.hash==='#bench' && tool===3")
    assert not errors,errors
    print(width,'All 31 direct entries and next-task resumes OK')
    p.close()


if __name__ == '__main__':
    with sync_playwright() as pw:
        browser = pw.chromium.launch(channel='chrome')
        for width,height in ((1440,900),(360,740)):
            production(browser,width,height)
            orders(browser,width,height)
            directory(browser,width,height)
        practice(browser, 1440, 900)
        practice(browser, 360, 740)
        exercises(browser)
        drilldown(browser, 1440, 900)
        drilldown(browser, 360, 740)
        browser.close()
