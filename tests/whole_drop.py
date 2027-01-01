"""Drive an enrolled YW-01 through the real UI. Only event journals cross tabs."""
import json, os
from pathlib import Path
from details import ROOT, download, sync_playwright, visit


def whole(browser, entry, width, height):
    errors=[]
    def tab():
        page, issues=visit(browser, entry+'#prototype',width,height)
        page.set_default_timeout(5600)
        errors.append(issues)
        return page
    p=tab()
    def assert_ok():
        assert not any(errors),errors
        assert p.evaluate("""()=>{
          const root=document.documentElement,d=document.querySelector('dialog[open]')
          return root.scrollWidth<=innerWidth+1&&(!d||d.scrollWidth<=d.clientWidth+1)
        }"""),p.inner_text('dialog[open]')[:175]
    def snap(tag):
        assert_ok()
        if path:=os.getenv('PILOT_SHOTS'):
            loc=p.locator('dialog[open]')
            p.mouse.move(1,2)
            loc.screenshot(path=Path(path)/f'{width}-{tag}.png',animations='disabled')
    def click(selector):
        try:
            p.locator(selector).first.click()
            assert_ok()
        except Exception:
            print(width,selector,p.evaluate("document.querySelector('dialog[open]')?.innerText.slice(0,480)"),errors)
            raise
    def pilot(k):
        click(f'[data-pilot="{k}"]')
    def submit(k):
        click(f'[data-submit="{k}"]')
    def po(action):
        click(f'[data-po="{action}"]')
    def od(action):
        click(f'[data-od="{action}"]')
    def fill(name,v):
        p.fill('#odForm [name='+name+']',str(v))
    def ack():
        p.check('#odForm [name=confirm]')
    def resume():
        p.reload()
        p.wait_for_function('window.opsReady && Ops.run?.started()')
        if p.locator('dialog[open]').count():
            click('#close')
        click('#runDoor')
    def transfer():
        text=download(p,'[data-pilot=archive]','.json')
        data=json.loads(text)
        if folder:=os.getenv('PILOT_SHOTS'):
            (Path(folder)/f'{width}-save.json').write_text(text,encoding='utf8')
        assert data['format']=='YW01-run-1'
        page=tab()
        page.click('[data-pilot=load]')
        field=page.locator('#odForm [name=file]')
        def choose(content):
            field.set_input_files({'name':'exercise.json','mimeType':'application/json','buffer':content.encode()})
        broken=json.loads(text)
        broken['prototype']['run']='invalid'
        choose(json.dumps(broken))
        page.wait_for_function("document.querySelector('#odError').textContent.includes('未通过')")
        assert page.is_disabled('#pilotSubmit') and not page.evaluate('Ops.run.started()')
        for field_name in ('price','qty'):
            mismatch=json.loads(text)
            mismatch['prototype']['packs'][-1][field_name]+=1
            choose(json.dumps(mismatch))
            page.wait_for_function("document.querySelector('#odError').textContent.includes('未通过')")
            assert page.is_disabled('#pilotSubmit') and not page.evaluate('Ops.run.started()')
        choose(text)
        with page.expect_event('load',timeout=25000):
            page.click('#pilotSubmit')
        page.wait_for_function('window.opsReady && Ops.run?.started()')
        page.wait_for_selector('.rnHub')
        return page

    pilot('go')
    p.select_option('[name=mix]','1')
    fill('budget',33000)
    submit('apply');submit('approve')
    assert '超出' in p.inner_text('#odError')
    pilot('reject');fill('budget',35000)
    submit('apply');submit('approve')
    assert p.evaluate('OrderDesk.summary().available===0&&Ops.run.awaitingStock()')
    assert p.evaluate('Ops.firstPlan()')==[24,96,96,24]
    resume()
    pilot('go')
    for i in range(3):
        click(f'#parts button:nth-child({i+1})')
    click('#handoff')
    pilot('go')
    for action in ('request','approve','partial','receive','receive','issue','settle','schedule'):
        po(action)
    click('#schedule .millFix button:nth-child(3)')
    click('#schedule .opAction')
    submit('extend')
    pilot('go')
    click('#schedule .opAction')
    click('#jobOK')
    submit('dispatch')
    p.select_option('[name=lot]','1')
    submit('cut')
    assert '隔离' in p.inner_text('#odError')
    p.select_option('[name=lot]','0')
    submit('cut')
    pilot('defect');submit('gauge')
    submit('adjust')
    assert '纠正' in p.inner_text('#odError')
    p.check('[name=neck]');p.check('[name=knot]');submit('adjust')
    submit('gauge')
    pilot('partial');submit('sew')
    snap('sewing')
    assert '#sewing/0/2/36/60' in p.get_attribute('#odForm a','href')
    resume();pilot('go')
    fill('n',3);submit('fix')
    assert '2 件' in p.inner_text('#odError')
    fill('n',2);submit('fix')
    for _ in range(3):
        submit('sew')
    snap('finish')
    fill('bad',1);submit('final')
    assert '4 份' in p.inner_text('#odError')
    fill('bad',4);submit('final')
    assert p.evaluate('OrderDesk.summary().available')==0
    ack();submit('receive')
    assert p.evaluate('OrderDesk.summary().available')==236
    print(width,'Budget rework and increase, shortage, external sewing, first piece, split bundle, inspection and receipt OK')

    pilot('publish')
    pilot('doc')
    click('.scanAction button');click('.scanAction button')
    assert p.evaluate('Studio.draft.verified')
    click('.scanAction button')
    p.fill('#copyTitle','云纹立领外套')
    click('.copyActions [data-demo=inspectCopy]')
    p.locator('#seek').press('End')
    click('#reviewRoute')
    pilot('photo')
    click('#film button:nth-child(3)')
    click('#generate');click('#previews button:nth-child(2)')
    pilot('price')
    p.locator('#prices input').nth(1).fill('80')
    click('#prices button')
    p.locator('#seek').press('End')
    click('#reviewRoute')
    click('#jobOK')
    snap('pack')
    ack();submit('request')
    pilot('unknown')
    assert not p.evaluate('Ops.run.canSell()')
    resume();pilot('go')
    pilot('decline')
    ack();submit('request')
    assert '补交' in p.inner_text('#odError')
    p.check('[name=proof]')
    submit('request')
    submit('accepted')
    assert p.evaluate('Ops.run.canSell() && charge()===419')
    assert p.evaluate('batch.photo.recipe.look===2')
    snap('listed')
    print(width,'Document and approved copy, chosen photo, pricing and listing rejection / receipt OK')
    pilot('orders')
    assert p.locator('[name=source] option').count()==1
    fill('n',3)
    for _ in range(3):
        click('#odSubmit')
    od('sign');od('complete');click('#odSubmit')
    click('[data-cash-open]')
    assert p.evaluate('OrderDesk.summary().due')==118500
    assert p.evaluate('OrderDesk.summary().contribution')==54000
    pilot('split');submit('propose');ack();submit('send');pilot('unknown')
    assert p.evaluate('CashDesk.summary().received')==0
    snap('cash')
    click('#content [data-run-open=hub]')
    previous=p
    p=transfer()
    previous.close()
    pilot('go')
    submit('confirm')
    assert p.evaluate('CashDesk.summary().received')==59250
    fill('serial','SIM-0001');submit('propose')
    assert '已登记' in p.inner_text('#odError')
    fill('serial','SIM-0002');submit('propose')
    pilot('reject');submit('propose');ack();submit('send');submit('confirm')
    pilot('next')
    p.select_option('[name=side]','1')
    submit('propose')
    assert '付款' in p.inner_text('#odError')
    p.select_option('[name=side]','-1')
    submit('propose');ack();submit('send');submit('confirm')
    assert p.evaluate('CashDesk.summary().net')==-721500
    bill=download(p,'[data-pilot=csv]','.csv')
    assert 'SIM-0004' in bill and '已退回' in bill
    print(width,'Partial settlement, cross-tab replay, bank rejection, no duplicate posting, purchase payment OK')
    pilot('summary')
    pilot('go')
    for i in range(4):
        click(f'[data-unit="01-{237+i}"] [data-verdict="1"]')
    p.check('#iqRepair');click('#iqSave')
    click('#content [data-order-open=ledger]')
    od('release')
    assert p.evaluate('OrderDesk.summary().available===237')
    click('#content [data-run-open=hub]')
    pilot('go')
    snap('report')
    p.select_option('[name=choice]','1')
    ack();submit('sign')
    ack();submit('deliver')
    pilot('return')
    ack();submit('deliver')
    assert '更正' in p.inner_text('#odError')
    fill('val',420);ack();submit('deliver')
    ack();submit('accept')
    snap('signed')
    pilot('log')
    assert '已接收' in download(p,'[data-pilot=csv]','.csv')
    previous=p
    p=transfer()
    previous.close()
    assert '已完成' in p.inner_text('.rnHub')
    assert p.evaluate('Ops.run.canSell()&&CashDesk.summary().open===0')
    snap('done')
    pilot('step:6');pilot('go')
    od('new')
    click('#odSubmit')
    click('#content [data-run-open=hub]')
    assert '未结' in p.inner_text('.rnHub')
    assert_ok()
    p.close()
    print(width,'Reinspection, signoff, handoff, return, corrected delivery and late-sale reopening OK')


if __name__=='__main__':
    with sync_playwright() as pw:
        browser=pw.chromium.launch(channel='chrome')
        try:
            for w,h in [(1440,960),(375,812)]:
                whole(browser,(ROOT/'曼加塔-经营版.html').as_uri(),w,h)
        finally:
            browser.close()
