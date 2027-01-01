"""Offline browser drill. No service connections or database are needed."""
import json
import os
from pathlib import Path

from details import ROOT, download, sync_playwright, visit

ENTRY=(ROOT/'曼加塔-经营版.html').as_uri()
OUT=os.getenv('PILOT_SHOTS')


def drill(browser,width,height):
    pages=[]
    def new(key=''):
        p,errors=visit(browser,ENTRY+'#station'+key,width,height)
        pages.append((p,errors))
        p.locator('#workSuite[open] .wsAction').wait_for()
        return p
    p=new('/01-02/B')
    def check():
        assert not any(err for _,err in pages),[err[:1] for _,err in pages]
        issues=p.evaluate("""()=>[...document.querySelectorAll('#workSuite[open],.wsShell,.wsTabs,.wsHead,.wsAction,.wsTask,.wsSheet[open],.wsSheetBody,.wsScroll,.wsPageTop,.wsCanvas,.wsCenter,.wsInspector')].filter(el=>el.scrollWidth>el.clientWidth+3).map(el=>[el.className,el.clientWidth,el.scrollWidth])""")
        assert not issues,issues
    def snap(k):
        check()
        if OUT:
            p.mouse.move(0,0)
            p.screenshot(path=Path(OUT)/f'{width}-station-{k}.png',animations='disabled')
    def sel(k):
        return f'#workSuite [data-ws="{k}"]'
    def click(k):
        try:
            p.locator(sel(k)).last.click(timeout=5500)
        except Exception:
            print('At',k,p.inner_text('#workSuite')[-430:],[v[:1] for _,v in pages],flush=True)
            snap('failed')
            raise
        check()
    def field(k,v=None):
        loc=p.locator(f'[data-wfield="{k}"]')
        if v is not None: loc.fill(str(v))
        return loc.input_value()
    def choose(k,v):
        p.locator(f'[data-choice="{k}"]').last.select_option(str(v))
    def pick(id,b=0):
        p.evaluate("([id,b])=>StationDesk.show('work',id,b)",[id,b])
        check()
    def text():
        return p.inner_text('#workSuite')
    def logs():
        return p.evaluate("JSON.parse(sessionStorage.getItem('MNGATA.STATIONS.v1')).book.events")
    snap('coupon')
    assert field('cut')=='110'
    click('fix')
    assert p.is_disabled(sel('resubmit'))
    field('cut',80)
    click('resubmit')
    assert len(logs())==1
    p.fill('#wsMemo','复核券额，线下补齐凭证。')
    click('resubmit')
    click('back')
    assert len(logs())==2
    p.fill('#wsMemo','请附上价格核对说明')
    click('back')
    field('cut',90)
    p.fill('#wsMemo','已核对标价和优惠范围')
    click('resubmit')
    click('approve')
    click('preflight')
    choose('reply',1)
    snap('preview')
    click('run')
    assert p.locator(sel('preflight')).count()==0
    assert 'MX-0001-R3' in text() and '回执待查' in text()
    p.reload()
    p.wait_for_selector(sel('query'))
    click('query')
    snap('receipt')
    click('pass:05-07')
    assert field('price')==field('target')=='409'
    click('submit')
    click('tab:inbox')
    click('time')
    click('advance:8')
    click('filter:late')
    assert p.locator('.wsTable>button').count()==1
    assert 'MX-0002' in download(p,sel('csv'),'.csv')
    click('doc:2')
    click('approve')
    click('preflight')
    choose('reply',2)
    click('run')
    click('query')
    p.fill('#wsMemo','原号查到失败，核对后重提。')
    click('retry')
    click('approve')
    click('preflight')
    click('run')
    click('dismiss')
    click('history')
    assert 'MX' in text() and '执行失败' in text()
    click('dismiss')
    click('more')
    click('chain:2')
    click('doc:1')
    assert field('cut')=='90'
    pick('16-02')
    click('tab:flow')
    choose('owner',2)
    choose('field','remain')
    p.fill('#wsLimit','120')
    choose('next','16-05')
    click('flow-save')
    assert '已触发' in text()
    click('sim:2')
    p.wait_for_timeout(350)
    snap('designer')
    click('inspect-node:check')
    assert '暂停重复执行' in p.inner_text('.wsFlowInfo')
    click('open-task')
    click('submit')
    click('approve')
    assert '经营会签' in text()
    click('second')
    click('preflight')
    click('run')
    click('pass:16-05')
    assert field('plan')=='180' and field('prior')=='0'
    click('tab:systems')
    file=download(p,sel('template'),'.csv')
    assert 'SIM-0101' in file
    click('batch')
    assert p.locator('.wsBatchRow.bad').count()==3
    click('find-error')
    p.locator('.wsBatchRow[data-row="10"] select').select_option('M')
    p.locator('.wsBatchRow[data-row="11"] input[data-value=b]').fill('120')
    assert p.locator('.wsBatchRow.bad').count()==1
    snap('import')
    click('accept')
    click('system:CRM')
    snap('systems')
    click('raw:SIM-0111')
    click('source:09-03:SIM-0111')
    assert field('paid')=='419' and field('amount')=='299'
    click('submit')
    click('tab:systems')
    with p.expect_file_chooser() as chooser:click('upload')
    chooser.value.set_files(dict(name='fixture.csv',mimeType='text/csv',buffer=file.encode()))
    p.wait_for_selector('.wsBatchRow.bad')
    assert p.is_disabled(sel('accept'))
    click('dismiss')
    pick('07-05')
    p.select_option('[data-wfield=look]','2')
    p.select_option('[data-wfield=ratio]','2')
    p.fill('[data-art="caption"]','云纹入冬 · 模拟')
    canvas=p.locator('[data-poster]')
    box=canvas.bounding_box()
    p.mouse.move(box['x']+18,box['y']+40)
    p.mouse.down()
    p.mouse.move(box['x']+39,box['y']+60,steps=4)
    p.mouse.up()
    snap('poster')
    with p.expect_download() as pending:click('png')
    raw=pending.value.path().read_bytes()
    assert raw[:4]==b'\x89PNG' and int.from_bytes(raw[16:20],'big')==1080 and int.from_bytes(raw[20:24],'big')==1920
    click('zoomview')
    click('dismiss')
    pick('02-03',1)
    assert p.locator(sel('fix')).count()
    click('set:control:1')
    assert p.locator(sel('submit')).count()
    pick('09-11')
    click('adopt')
    english=p.locator('[data-art="copy"]')
    adopted=english.input_value()
    assert 'Hand wash only' in adopted and adopted.isascii()
    click('generate')
    assert english.input_value().isascii() and english.input_value()!=adopted
    click('undo')
    assert english.input_value()==adopted and p.locator(sel('submit')).count()
    english.fill('This coat is machine-washable.')
    assert p.locator(sel('fix')).count() and not p.locator(sel('submit')).count()
    p.fill('[data-art="copy"]','<img onerror=bad src=bad> 这款可机洗')
    assert p.locator(sel('fix')).count() and not p.locator('#workSuite img').count()
    pick('08-03')
    for i in range(3):click('group:'+str(i))
    assert p.locator(sel('fix')).count()
    pick('01-10')
    click('date:day')
    click('set:day:2')
    assert field('day')=='2' and p.locator(sel('fix')).count()
    click('undo')
    assert field('day')=='6'
    pick('17-01')
    click('lens:2')
    snap('measure')
    click('pin')
    if width<=1000:click('rail')
    click('scope:star')
    assert p.locator('.wsRailList button').count()==1
    click('scope:external')
    assert p.locator('.wsRailList button').count()==27
    click('scope:')
    p.fill('#wsSearch','18-02')
    click('pick:18-02')
    field('m',90)
    click('tab:report')
    snap('report')
    click('progress')
    packed=download(p,sel('save'),'.json')
    assert len(json.loads(packed)['book']['events'])>20
    click('dismiss')
    p=new()
    click('progress')
    with p.expect_file_chooser() as chooser:click('load')
    chooser.value.set_files(dict(name='demo.json',mimeType='application/json',buffer=packed.encode()))
    click('resume')
    assert field('m')=='90'
    assert logs()==json.loads(packed)['book']['events']
    click('tab:inbox')
    assert p.locator('.wsTable>button').count()==4
    snap('inbox')
    click('close')
    p.click('#directory')
    p.click('.wsStartButton')
    assert p.is_visible('#workSuite')
    click('close')
    p.click('.taskShortcut')
    p.locator('[data-record="01-02"]').first.click()
    p.locator('.samplePaths button').nth(1).click()
    p.click('.wsLaunch')
    assert field('cut')=='110'
    p.keyboard.press('Escape')
    assert p.is_visible('#searchCase')
    check()
    for page,_ in pages:page.close()
    print('OK',width,'role handoff, recovery, workflow, CSV, poster, preview, progress, reentry',flush=True)


if __name__=='__main__':
    with sync_playwright() as pw:
        browser=pw.chromium.launch(channel='chrome')
        for dims in [(1440,900),(375,812)]:drill(browser,*dims)
        browser.close()
