"""Next-lot rehearsals in Chromium. Only the included fictitious records."""
import json, os
from pathlib import Path
from details import ROOT, visit, download, sync_playwright


def rehearse(browser,entry,w,h,scenes=None):
    def check():
        assert not issues,issues
        assert p.evaluate("""()=>{
          const d=document.querySelector('dialog[open]')
          return document.documentElement.scrollWidth<=innerWidth+1&&d&&d.scrollWidth<=d.clientWidth+1
        }"""),(w,p.url[-38:],p.inner_text('dialog[open]')[:260])
    def snap(label):
        check()
        if folder:=os.getenv('PILOT_SHOTS'):
            p.mouse.move(1,2)
            p.locator('dialog[open]').first.screenshot(path=Path(folder)/f'{w}-season-{label}.png',animations='disabled')
    def click(q,bad='',nth=0):
        try:
            p.locator(q).nth(nth).click()
            check()
            warning=p.locator('dialog[open] .snWarn')
            message=warning.first.inner_text() if warning.count() else ''
            assert (bad in message if bad else not message),(q,message,bad)
        except Exception:
            print('at',code,q,w,p.url[-45:],issues,p.evaluate("document.querySelector('dialog[open]')?.innerText.slice(0,700)"))
            raise
    def key(k):click('[data-sn="'+k+'"]')
    def op(k,bad=''):click('[data-op="'+k+'"]',bad)
    def pass_to(which,task,submit=False):
        baseline=p.evaluate("JSON.stringify(RunDesk.archiveData())")
        def ws(k):p.locator('#workSuite [data-ws="'+k+'"]').last.click()
        p.locator('.snShell [data-intake*="/'+which+'/"]').first.click()
        p.locator('.wiTarget').wait_for()
        assert task in p.inner_text('.wiTarget')
        if which=='price' and submit and (folder:=os.getenv('PILOT_SHOTS')):
            p.screenshot(path=Path(folder)/f'{w}-season-handover.png',animations='disabled')
        p.click('[data-wi-start]')
        p.wait_for_selector('#workSuite[open]')
        assert task in p.inner_text('.wsTaskName') and '续单' in p.inner_text('.wsAttached')
        if not submit:ws('close')
        else:
            if which=='price':p.fill('[data-wfield=price]','449')
            if which=='inspect':
                assert p.input_value('[data-wfield=n]')=='2'
                ws('inspect-lot');ws('wb-mark:1');ws('wb-mark:1');ws('wb-apply')
            ws('submit');ws('approve')
            if p.locator('[data-ws=second]').count():ws('second')
            ws('preflight');ws('run')
            ws('demo-back');ws('confirm-demo')
            p.wait_for_selector('.snRight .wsDraftSource')
            if which=='price':
                assert field('price').input_value()=='449',(field('price').input_value(),p.inner_text('.snRight .wsDraftSource'),p.evaluate('StationDesk.activeScene()'))
            if which=='inspect':assert field('repair').input_value()=='2'
            snap(which+'-back')
        assert p.evaluate("JSON.stringify(RunDesk.archiveData())")==baseline
        assert not issues,issues
    def field(k):return p.locator('.snShell [name="'+k+'"]')
    def choose(k,v):field(k).select_option(str(v))
    def fill(k,v):field(k).fill(str(v))
    def text(t):click('.snShell button:has-text("'+t+'")')
    def status(expr):return p.evaluate('()=>{const s=RunDesk.cycles().at(-1).state,a=SeasonBook.totals(s); return '+expr+'}')
    def lens(matrix=False):
        p.locator('.snFoot [data-sn="tab:trace"]').click()
        if not matrix and p.locator('.snLensTabs').is_visible():
            key('lens:panel:records')
        p.wait_for_selector('#snHits',state='attached')
        check()
        return p.locator('.snHit')
    def reload():
        p.reload(timeout=60000)
        p.wait_for_selector('dialog[open]',timeout=15000)
        check()
    def take(code):
        with p.expect_event('load',timeout=65000):
            p.click('[data-sn="begin:'+code+'"]')
        p.locator('.snShell[data-view=desk]').wait_for(timeout=15000)
        check()
    def finish():
        op('close');click('[data-yes]')
        assert status("s.closed && a.delta===0")
        key('tab:log')
        text('上一步')
        snap('history')
        text('下一步')
        assert '本批结账' in p.inner_text('.snRight')
        final=p.evaluate('JSON.stringify(RunDesk.archiveData())')
        key('play')
        p.wait_for_function("location.hash.endsWith('/log/2')",timeout=10000)
        key('play')
        assert p.evaluate('JSON.stringify(RunDesk.archiveData())')==final
        key('tab:end')
        sheet=download(p,'[data-sn=csv]','.csv')
        assert '本批结账' in sheet and '净现金' in sheet
        return json.loads(download(p,'[data-sn=save]','.json'))
    def upload(data,bad):
        p.locator('#odForm [name=file]').set_input_files({'name':'progress.json','mimeType':'application/json','buffer':json.dumps(data).encode()})
        p.locator('#odError' if bad else '#rnCheck').filter(has_text='未通过' if bad else '续单').wait_for()
        assert p.is_disabled('#pilotSubmit')==bad
    codes=scenes or ['split','variant','intake','short','exchange','refund','gap','bank','closing','trial','multi','credit','reprice']
    archive=None
    for code in codes:
        p,issues=visit(browser,entry+'#season/'+code,w,h)
        assert not p.evaluate("RunDesk.started()")
        if code=='split':
            snap('lobby')
            assert p.evaluate("""()=>SeasonSource.scenes.every(([k])=>{
              const d=SeasonSource.make(k)
              return RunDesk.verifyArchive(d).orders>=1
            })""")
            key('pick:multi');key('pick:split')
        take(code)
        snap(code)
        if code=='split':
            key('edit')
            fill('sku1',99);op('amend','缺')
            assert status("a.locked===12&&s.orders[0].rev===1")
            fill('sku1',7);reload()
            assert field('sku1').input_value()=='7' and status('a.locked===12')
            key('forget')
            assert field('sku1').input_value()=='10'
            snap('amend')
            text('少拆 1 包');op('amend')
            assert status("s.orders[0].boxes.length===1&&s.orders[0].rev===2&&a.locked===12")
            key('edit');choose('mode',0);op('amend')
            choose('role',4)
            text('切换至仓配')
            assert status("s.orders[0].status==='locked'")
            op('ship');op('delay')
            assert not p.locator('[data-op=void]').count()
            snap('stalled')
            choose('role',-1)
            key('tab:end');key('tab:review:0')
            click('[data-rv-mode="1"]');click('[data-rv-open]')
            assert '发出待结算' in p.inner_text('.snRvSources')
            assert status("a.locked===10 && a.value===928000 && a.sold===0")
            snap('partial')
            click('.snRvSource[data-sn="tab:orders:1"]')
            assert p.locator('[data-op=locate]').count()
            key('queue')
            click('.rnJobs button:has-text("包裹滞留")')
            op('locate');op('ship');op('sign');op('sign')
            click('.snClaim summary');choose('sku',1);fill('qty',2);op('claim');op('withdraw')
            click('.snClaim summary');choose('sku',1);fill('qty',2);op('claim')
            fill('good',1);op('take')
            fill('refund',840);op('refund','原实付')
            fill('refund',838);op('refund');op('timeout')
            reload()
            assert status("s.orders[0].claim.stage==='unknown'&&a.free===54")
            op('bounce');op('refund');op('confirm')
            assert status('a.free===55&&a.hold===1')
            key('tab:end')
            text('退件仓');op('salvage')
            key('tab:orders')
            text('少结');op('bill');assert status('s.orders[0].gap===-800')
            text('核对值');op('bill')
            assert status('a.contribution===240800')
            key('tab:cash:2');text('先核半款');op('pay');op('release');op('unknown');op('post')
            op('pay');op('release');op('post');key('tab:cash:1');op('pay');op('release');op('post')
            key('tab:end');snap('count')
            op('count');archive=finish()
            assert status('a.cash===-571200&&a.value===812000')
            snap('closed')
            key('origin');click('[data-pilot=season]')
            assert status('s.closed')
            key('hub');click('[data-pilot=log]')
            click('.rnList button[data-pilot^="season:"]')
            assert status('s.closed')
        elif code=='variant':
            fill('lots0',3);op('submit','每码')
            fill('lots0',6);op('submit');pass_to('line','16-03');choose('why',1);op('revise')
            op('submit','调整分码');text('小批试产');op('submit');op('approve')
            fill('made',18);fill('bad',2);op('produce');snap('repair')
            op('produce');pass_to('inspect','17-04',True);op('repair')
            op('receive');key('tab:orders:-1')
            text('核价 →');fill('floor',100);op('publish','底价')
            text('优惠空间');op('publish');op('returnPrice');op('publish');op('list')
            text('按此价接单')
            fill('cut',100);op('lock','低于底价')
            fill('cut',10);op('lock')
            op('void');click('[data-yes]')
            assert status("s.orders[0].status==='void' && a.free===30")
            transfer=json.loads(download(p,'[data-sn=kit]','.json'))
            assert transfer['app']=='MNGATA/WORKSPACES' and transfer['version']==2
            assert transfer['run']==p.evaluate("RunDesk.archiveData()")
            assert any(t['book']['events'] for t in transfer['slots'])
            other,extra=visit(browser,entry+'#prototype/load',w,h)
            try:
                def send_kit(data, other=other):
                    other.set_input_files('#odForm [name=file]',dict(name='YW01.json',mimeType='application/json',buffer=json.dumps(data).encode()))
                bad=json.loads(json.dumps(transfer))
                bad['run']['prototype']['transfer']['season']['events'][-1]['seq']=1
                send_kit(bad)
                other.locator('#odError').filter(has_text='未通过').wait_for()
                assert other.evaluate('RunDesk.fresh()&&!StationDesk.hasRecords()')
                send_kit(transfer)
                other.locator('#workSuite .wsKit').filter(has_text='续单 1 批').wait_for()
                with other.expect_event('load',timeout=55000):other.click('[data-ws=resume]')
                other.click('[data-pilot=season]')
                other.wait_for_selector('.snShell[data-view=desk]')
                assert other.evaluate('StationDesk.hasRecords()&&RunDesk.cycles()[0].state.orders[0].status==="void"')
                after=json.loads(download(other,'[data-sn=kit]','.json'))
                assert after['run']['prototype']['transfer']['season']==transfer['run']['prototype']['transfer']['season']
                assert [i['book'] for i in after['slots']]==[i['book'] for i in transfer['slots']]
                assert not extra,extra
            finally:other.close()
            key('tab:price');key('tab:price:2');op('publish');op('list');text('按此价接单')
            assert field('store').input_value()=='1'
            op('lock');assert status('s.orders[1].fee===2600')
        elif code=='intake':
            text('模拟短收');op('receive','分码不一致');text('按原单填入');op('receive')
            key('tab:move')
            fill('move0',22);op('send','可用库存');fill('move0',2);op('send');snap('moving')
            text('少到一件');op('arrive');op('recover')
            key('depot:1');fill('move0',1);op('send');op('arrive')
            assert status("a.free===66&&a.transit===0")
        elif code=='short':
            pass_to('short','18-05')
            op('lost');key('cancel')
            assert status('a.transit===2')
            op('lost');click('[data-yes]')
            assert status('a.transit===0&&a.damaged===2')
            key('tab:board');snap('board')
        elif code=='exchange':
            click('.snExchange summary')
            choose('replaceAt',1)
            op('exchange','缺')
            text('改从华东')
            snap('size')
            op('exchange')
            assert status('a.free===53&&a.locked===1')
            op('withdraw')
            assert status('a.free===54&&a.locked===0')
            click('.snExchange summary');op('exchange')
            choose('at',1);op('take')
            snap('pair')
            op('reship');op('swapHold')
            reload()
            key('queue')
            click('.rnJobs button:has-text("补发件滞留")')
            op('swapFind');op('swapSign')
            assert field('bill').input_value()=='4684'
            op('bill')
            assert status("a.sold===12&&a.free===54&&a.contribution===294400&&a.refund===0")
            snap('swapped')
            text('EX-002')
            assert '补发出库' in p.inner_text('.snRight')
            text('回到办理页')
            assert '已结算' in p.inner_text('.snRight')
            report=download(p,'[data-sn=csv]','.csv')
            assert 'EX-002' in report and '换码单' in report
            hits=lens()
            fill('traceFind','L02 ex-002')
            assert hits.count()==1
            hits.first.click()
            assert '补发出库' in p.inner_text('.snRight')
            lens()
            assert field('traceFind').input_value()=='L02 ex-002'
            key('lens:reset')
            choose('traceKind',2)
            assert hits.count()>=1
        elif code=='refund':
            assert not p.locator('[data-op=refund]').count()
            op('confirm')
            key('tab:move');op('scrap');click('[data-yes]')
            assert status("a.hold===0&&a.damaged===1")
        elif code=='gap':
            pass_to('sale','12-01')
            text('核对值');op('bill');assert status('a.due===385800')
            key('tab:cash');fill('amount','5712')
            op('pay');op('release');op('post')
            assert status("a.delta===0&&s.cash.open===2")
            key('tab:end');key('tab:review:0')
            click('[data-rv-open]')
            assert '正负抵销' in p.inner_text('.snRvSources')
            assert p.locator('.snRvSource').count()==2
            snap('offset')
            clash=download(p,'[data-rv-save]','.csv')
            assert '未结原单' in clash and '-385800' in clash
            click('.snRvSource',nth=1)
            assert p.locator('[data-op=pay]').count()
            key('tab:end')
            assert not p.locator('[data-op=count]').count()
        elif code=='bank':
            key('tab:end');key('tab:review:0')
            click('[data-rv-open]')
            assert '回执未明' in p.inner_text('.snRvSources') and '5,712' in p.inner_text('.snRvSources')
            click('.snRvSource',nth=1)
            assert p.locator('[data-op=post]').count()
            hits=lens()
            fill('traceFind','SIM-2001')
            assert hits.count()==1 and '回执未明' in hits.first.inner_text()
            hits.first.click()
            pass_to('cash','12-05')
            op('post')
            fill('serial','sim-0001');op('pay','L01')
            fill('serial','SIM-2001');op('pay','已登记')
            fill('serial','SIM-2004');op('pay');op('reject');op('pay');op('release');op('fail')
            op('pay');op('release');op('post')
            key('tab:cash:1')
            choose('sign',1);op('pay','需要付款');choose('sign',-1)
            op('pay');op('release');op('post')
            assert status('a.delta===0')
        elif code=='closing':
            pass_to('closing','18-05')
            op('recount');fill('south0',1);op('count')
            assert not p.locator('[data-op=writeoff]').count()
            op('recount');fill('east1',9);op('count')
            op('writeoff');click('[data-yes]')
            assert status('a.contribution===226300')
            op('count');finish()
        elif code=='credit':
            assert status("a.contribution===240800&&s.periods.length===1")
            op('take');op('refund');op('confirm')
            assert field('bill').input_value()=='-427'
            op('bill');text('核销本单')
            assert field('sign').input_value()=='-1'
            op('pay');op('release');op('post')
            key('tab:end');op('count');op('close');click('[data-yes]')
            assert status("s.closed&&s.periods[0].end.contribution===240800&&s.periods[1].contribution===-28200")
            key('period:1');snap('first')
            key('period:2');snap('next')
            key('period:0');op('carry');click('[data-yes]')
            assert status("!s.closed&&a.free===57&&s.periods.length===2")
            reload()
            assert status("!s.closed&&a.free===57&&s.periods.length===2")
        elif code=='reprice':
            op('list');text('按此价接单')
            assert field('store').input_value()=='1'
            op('lock')
            assert status("s.orders[0].price===41900&&s.orders[1].price===43900")
            key('tab:orders:1')
            key('try');fill('minimum',2850);snap('compare')
            assert p.locator('.snProposal').count()==2
            assert status('s.orders[0].price===41900&&a.locked===13')
            text('按上限修正投放');snap('limit')
            report=download(p,'[data-sn=planReport]','.csv')
            assert '直播间' in report and '品牌店' in report
            text('带回订单草稿')
            assert status('s.orders[0].price===41900&&a.locked===13')
            op('amend')
            assert status('s.orders[0].price===43900&&s.orders[0].boxes.length===1')
            key('tab:price');pass_to('price','18-04',True)
            assert status('s.channels[0].price===42900')
            op('publish');op('list')
            assert status('s.channels[0].price===44900')
            key('tab:price:2')
            assert field('price').input_value()=='439'
        elif code=='trial':
            op('submit');op('approve');op('produce');op('receive')
            assert status('s.received>0&&s.base.kind===1')
        elif code=='multi':
            hits=lens(True)
            assert p.locator('.snHeatmap button').count()==4 and hits.count()>6
            assert p.locator('.snSum b').last.inner_text()==str(status('a.free+OrderDesk.snapshot().available'))
            snap('matrix')
            key('lens:batch:L02')
            assert hits.count() and all('L02' in t for t in hits.all_inner_texts())
            fill('traceFind','SO-001')
            assert not hits.count() and p.is_disabled('[data-sn="lens:export"]')
            key('lens:reset')
            fill('traceFind','so001')
            choose('traceKind',1)
            assert hits.count()==1
            snap('lookup')
            sheet=download(p,'[data-sn="lens:export"]','.csv')
            assert 'L04' in sheet and 'SO-001' in sheet and 'L02' not in sheet
            hits.first.click()
            assert p.locator('[data-op=ship]').count()==2
            key('edit');fill('sku1',6)
            key('queue');snap('inbox');click('.rnJobs button:has-text("L02")')
            op('repair');op('receive');choose('lot',1)
            key('tab:batch');op('approve')
            choose('lot',2);key('tab:orders')
            assert status('a.free===54')
            key('edit')
            assert field('sku1').input_value()=='6'
            key('forget')
            assert field('sku1').input_value()=='10'
            key('edit')
            assert p.evaluate('RunDesk.cycles().map(r=>r.state.phase)')==['selling','sewing','selling']
            reload()
            assert p.evaluate('RunDesk.cycles().map(r=>r.state.phase)')==['selling','sewing','selling']
            hits=lens()
            choose('traceLot','L01');choose('traceKind',3)
            assert hits.count()>=2
            hits.first.click()
            assert '收付核销' in p.inner_text('dialog[open]')
            click('.odTools [data-run-open=hub]');click('[data-pilot=season]')
            lens();key('lens:reset')
            choose('traceLot','L01');choose('traceKind',1)
            hits.first.click()
            p.wait_for_selector('.orderDesk')
        check()
        p.close()
        print(w,code,'OK',flush=True)
    if archive:
        p,issues=visit(browser,entry+'#season',w,h)
        key('load')
        changed=json.loads(json.dumps(archive))
        changed['prototype']['transfer']['season']['events'][-1]['actor']=5
        upload(changed,True)
        upload(archive,False)
        with p.expect_event('load',timeout=65000):p.click('#pilotSubmit')
        p.locator('.rnHub').wait_for(timeout=15000)
        click('[data-pilot=season]')
        assert status('s.closed&&a.contribution===240800')
        key('scenes')
        assert not p.locator('[data-sn^="begin:"]').count()
        assert p.locator('a[target=_blank][rel=noopener]').count()
        p.close()
        print(w,'save, tamper refusal, resume OK',flush=True)


if __name__=='__main__':
    with sync_playwright() as pw:
        browser=pw.chromium.launch(channel='chrome')
        try:
            for w,h in [(1440,930),(375,812)]:
                rehearse(browser,(ROOT/'曼加塔-经营版.html').as_uri(),w,h)
        finally:
            browser.close()
