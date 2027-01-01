"""Opt-in Chromium smoke test for the simulated workstations. Uses a disposable trial."""
import contextlib
import json
import os
from pathlib import Path
import secrets
import socket
import subprocess
import tempfile
import time
import urllib.request

import psutil
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[2]
PYTHON = ROOT / ".venv" / ("Scripts/python.exe" if os.name == "nt" else "bin/python")


@contextlib.contextmanager
def isolated_service(practice=False):
    with socket.socket() as sock:
        sock.bind(("127.0.0.1", 0))
        port = sock.getsockname()[1]
    address = f"http://127.0.0.1:{port}/"
    with tempfile.TemporaryDirectory(prefix="mngata-synthetic-") as tmp:
        env = dict(os.environ, LOCALAPPDATA=tmp, MNGATA_HOME=tmp, PYTHONUTF8="1")
        proc = subprocess.Popen(
            [str(PYTHON), "-X", "utf8", "intranet/serve.py", "--practice" if practice else "--trial", "--port", str(port)],
            cwd=ROOT, env=env, creationflags=getattr(subprocess, "CREATE_NO_WINDOW", 0),
        )
        try:
            for _ in range(60):
                if proc.poll() is not None:
                    raise RuntimeError("trial failed to start")
                try:
                    with urllib.request.urlopen(address + "api/session", timeout=2) as reply:
                        info = json.load(reply)
                    assert info["trial"] and info["setup"] and info["practice"] == practice
                    break
                except OSError:
                    time.sleep(.25)
            else:
                raise RuntimeError("trial was not ready")
            yield address
        finally:
            if proc.poll() is None:
                for child in psutil.Process(proc.pid).children(recursive=True):
                    if "intranet/serve.py" in child.cmdline():
                        child.terminate()
                        child.wait(timeout=10)
                if proc.poll() is None:
                    proc.terminate()
                proc.wait(timeout=12)


def snap(p, name):
    folder = os.environ.get("EXERCISE_SHOTS")
    if folder:
        p.screenshot(path=str(Path(folder) / (name + ".png")), animations="disabled")


def open_sample(p, url):
    p.goto(url + "#exercise/01-01-B")
    password = secrets.token_urlsafe(18)
    for field, value in (("username", "synthetic"), ("password", password), ("confirm", password)):
        p.fill('#auth input[name=' + field + ']', value)
    p.click('#auth button')
    p.wait_for_selector('.trialBanner', timeout=35000)
    p.wait_for_selector('.exerciseStrip')
    assert p.evaluate("st().code") == "YW-01" and p.url == url + "#ai"
    assert "报名 250 件" in p.input_value('#benchForm textarea')
    assert '14 件' not in p.input_value('#benchForm textarea')
    assert '平台活动报名' in p.inner_text('#benchForm h2')
    snap(p, "trial-form")


def relay(p):
    submit = '#dialog-form footer [type=submit]'
    p.click('[data-act=exercisePass]')
    p.wait_for_selector('.routeBuildRow')
    assert p.locator('.routeBuildRow').count() == 2
    assert '库存同步' in p.locator('.routeBuildRow input[data-key=title]').nth(1).input_value()
    assert '报名 250 件' in p.input_value('#dialog-form textarea[name=body]')
    snap(p, "trial-route")
    p.click(submit)
    p.wait_for_selector('.caseTitle')
    p.click('#dialog [data-act=claimWork]')

    def transition(k, note, expected):
        p.click(f'#dialog [data-act=workStep][data-id="{k}"]')
        p.fill('#dialog-form textarea[name=note]', note)
        p.click(submit)
        p.wait_for_function('value=>ticketNow?.status===value && !!document.querySelector("#dialog .caseTitle")', arg=expected)

    transition('submit', '核对期望报名量，需扣减 14 件。', 'review')
    transition('return', '补上调整后可报名量。', 'returned')
    transition('submit', '调减 14 件，申请量改为 236 件。', 'review')
    transition('accept', '已对照合成库存，交第二岗核对。', 'done')
    child = p.evaluate('ticketNow.children[0].id')
    assert p.evaluate('ticketNow.children.length') == 1
    p.click(f'#dialog [data-act="ticket"][data-id="{child}"]')
    p.wait_for_function('id=>ticketNow.id===id', arg=child)
    assert '236 件' in p.inner_text('.caseLog')
    p.click('#dialog [data-act=claimWork]')
    transition('submit', '已按可用量检查交接结果，未向平台报名。', 'review')
    transition('accept', '库存对照完成，练习办结。', 'done')
    assert not p.evaluate('ticketNow.children.length')
    snap(p, 'trial-end')
    p.click('#dialog [data-act=close]')
    print('Two-step handoff with return, corrected proof and signoff OK')


def worksheets(p, url):
    for code in ['14-16-A', '01-04-B', '05-04-B', '12-07-B']:
        p.goto('about:blank')
        p.goto(url + '#exercise/' + code)
        p.wait_for_selector('[data-act=exerciseFile]')
        p.click('[data-act=exerciseFile]')
        p.wait_for_selector('.picked button')
        assert code in p.inner_text('.picked')
        p.click('#benchForm [type=submit]')
        p.wait_for_function("() => jobData && !['running','queued'].includes(jobData.status)", timeout=24000)
        assert p.evaluate("jobData.status") == 'done', p.inner_text('#result')
        assert p.evaluate('jobData.result.tables.length') >= 1
        assert p.evaluate('jobData.options.exercise') == code
    snap(p, 'trial-result')
    submit = '#dialog-form footer [type=submit]'
    current = p.evaluate('jobData.id')
    p.click('[data-act=assess]')
    p.fill('#dialog textarea[name=note]', '差异金额已核对，转第二岗复查。')
    p.click(submit)
    p.wait_for_selector('#result [data-act=dispatchJob]')
    p.reload()
    p.click(f'#recent [data-act=job][data-id="{current}"]')
    p.wait_for_selector('#result [data-act=dispatchJob]')
    assert '12-07-B' in p.inner_text('#result')
    p.click('#result [data-act=rerun]')
    p.wait_for_selector('.exerciseStrip')
    assert '12-07-B' in p.inner_text('.exerciseStrip')
    p.click(f'#recent [data-act=job][data-id="{current}"]')
    p.click('#result [data-act=dispatchJob]')
    p.wait_for_selector('.routeBuildRow')
    assert p.locator('.routeBuildRow').count() == 2
    assert p.input_value('#dialog select[name=job]') == str(current)
    assert '差异金额已核对' in p.input_value('#dialog textarea[name=body]')
    snap(p, 'trial-relay-result')
    p.click(submit)
    p.wait_for_selector('#dialog .caseTitle')
    assert p.evaluate('ticketNow.job') == current
    p.click('#dialog [data-act=workJob]')
    p.wait_for_function('n=>jobData?.id===n && !dlg.open', arg=current)
    print('Synthetic tables → local calculations → signed result → linked handoff and reopening OK')


def image_checks(p, url):
    """No remote generation or inference. Use the synthetic trial image and its own three formats."""
    def submit(key):
        p.click('#benchForm [type=submit]')
        p.wait_for_function("k => jobData?.task===k && !['queued','running'].includes(jobData.status)",
                            arg=key,timeout=40000)
        job=p.evaluate('jobData')
        assert job['status']=='done', p.inner_text('#result')
        return job

    p.goto('about:blank')
    p.goto(url+'#exercise/05-03-A')
    p.click('[data-act=colorSource]')
    first=submit('resize')
    assert len(first['files'])==1 and len(first['result']['assets'])==3
    a=first['result']['assets'][1]
    p.click(f'[data-act=compare][data-id="{a}"]')
    p.click('[data-act=pairColor]')
    assert p.evaluate('attachment')==[first['files'][0],a]
    assert p.locator('.sampleZone').count()==2 and '05-03-A' in p.inner_text('.exerciseStrip')
    p.locator('.sampleZone img').first.click()
    p.locator('.sampleZone img').last.click()
    rgb=submit('color_check')
    assert '已排队' not in p.inner_text('#notice')
    assert rgb['options']['exercise']=='05-03-A' and 'RGB' in rgb['result']['body']
    assert len(rgb['result']['tables'][0]['rows'])==2
    assert p.locator('.sampleReadings button').count()==2
    for i, row in enumerate(rgb['result']['tables'][0]['rows']):
        assert row[6] in p.locator('.sampleReadings button').nth(i).inner_text()
    snap(p, 'trial-pixels')
    p.locator('.sampleReadings button').last.click()
    p.wait_for_selector('.sampleEvidence img')
    assert p.locator('.sampleEvidence i').count()==1
    assert rgb['result']['tables'][0]['rows'][1][6] in p.inner_text('#dialog')
    snap(p,'trial-point')
    p.click('#dialog [data-act=close]')

    p.goto('about:blank')
    p.goto(url+'#exercise/07-11-A')
    p.click('#benchForm [data-act=files]')
    p.locator('.pickPhoto').filter(has=p.locator(f'input[value="{a}"]')).click()
    p.click('#dialog-form [type=submit]')
    assert p.evaluate('attachment')==[first['files'][0],a]
    multi=submit('resize')
    outputs=multi['result']['assets']
    assert len(outputs)==6
    p.click('[data-act=checkResult]')
    for n, out in enumerate(outputs):
        p.wait_for_selector(f'#dialog [data-act=pairColor][data-id="{out}"]')
        assert p.evaluate('v=>matchedImage(v).origin',out)==multi['files'][n//3]
        assert p.locator('.imagePair img').first.get_attribute('src')==p.evaluate("v=>fileUrl(v)",multi['files'][n//3])
        if n<5:
            p.click(f'#dialog [data-act=compare][data-id="{outputs[n+1]}"]')
    assert p.locator('#dialog').evaluate('d=>d.scrollWidth<=d.clientWidth+1')
    snap(p, 'trial-pair')
    p.click('#dialog [data-act=pairSize]')
    assert p.evaluate('attachment')==[a,outputs[-1]]
    measured=submit('visual_check')
    assert len(measured['result']['tables'][0]['rows'])==2
    assert p.locator('.sizeReadings button').count()==2
    assert '1080 × 1920' in p.locator('.sizeReadings button').last.inner_text()
    p.locator('.sizeReadings button').first.click()
    p.wait_for_selector('.sampleEvidence img')
    assert not p.locator('.sampleEvidence i').count()
    p.click('#dialog [data-act=close]')
    p.click('.pairSource [data-act=job]')
    p.click(f'[data-act=compare][data-id="{outputs[3]}"]')
    p.click('#dialog [data-act=pairVision]')
    assert p.evaluate('attachment')==[a,outputs[3]] and p.evaluate('tool')=='vision'
    assert '对应原片' in p.input_value('#benchForm textarea')
    # Deliberately leave the model request as an editable draft.
    print('Real local image sizing, RGB, both originals × three outputs and matched vision draft OK')


def production_drafts(p, url):
    def open_draft(fragment, route, phrases):
        p.goto('about:blank')
        p.goto(url + fragment)
        p.wait_for_selector('.routeBuildRow')
        assert p.url == url + '#flow' and p.evaluate("st().code") == 'YW-01'
        assert p.locator('.routeBuildRow select').evaluate_all('rows=>rows.map(n=>n.value)') == route
        body = p.input_value('#dialog-form textarea[name=body]')
        assert all(s in body for s in phrases), body
        assert p.locator('#dialog').evaluate('d=>d.scrollWidth<=d.clientWidth+1')
        snap(p, 'draft-' + fragment.split('/')[0][1:] + '-' + str(p.viewport_size['width']))

    open_draft('#sample/2/88/4.5/1', ['design','supply','quality'], ['绛红', '88 cm', '4.5 cm', '素面'])
    p.click('#dialog-form footer [type=submit]')
    p.wait_for_selector('#dialog .caseTitle')
    assert '复版试样' in p.inner_text('#dialog')
    p.reload()
    p.wait_for_selector('.trialBanner')
    assert not p.locator('#dialog[open]').count()
    open_draft('#batch/1113', ['make','quality','warehouse'], ['239 件，隔离 1 件', '01-240　拆线痕迹'])
    p.click('#dialog-form footer [type=submit]')
    p.wait_for_selector('#dialog .caseTitle')
    assert '待再修' in p.inner_text('#dialog')
    open_draft('#material/200-175-5-28/300-300-0-4/160-160-0-10', ['supply','quality','warehouse','finance'],
               ['核准 8400 元，合格应付 7700 元', '累计退供 5米，待补 25米'])
    open_draft('#material/200-200-5-28/300-300-0-4/160-160-0-10', ['quality','warehouse','finance'],
               ['核准 8400 元，合格应付 8400 元'])
    open_draft('#count/M/83-2-0/82-0/gap', ['warehouse','finance'],
               ['良品包含锁库 2 件','良品账面 83 件，实点 82 件，差额 -1 件','不调整本机账本'])
    open_draft('#count/S/32-0-1/32-1/done', ['warehouse','quality','finance'],
               ['退件隔离账面 1 件，实点 1 件','本轮状态为已复核'])
    for fragment in ['#count/S/32-33-0/32-0/review','#count/XX/83-2-0/82-0/gap','#count/L/83-1-0/80-0/done','#count/L/83-1-0/83-0/gap']:
        p.goto('about:blank')
        p.goto(url + fragment)
        p.locator('#notice').filter(has_text='盘点').wait_for()
        assert p.url == url + '#flow' and not p.locator('#dialog[open]').count()
    open_draft('#firstpiece/55/4', ['make','quality'], ['首件未通过', '领高 55 mm', '扣位偏差 4 mm'])
    open_draft('#sewing/0/2/36/60', ['make','quality'], ['B02','主线','已报 36 件','隔离 2 件','尚未报工 24 件'])
    open_draft('#sewing/2/3/60/60', ['supply','make','quality'], ['B04','外协','隔离 3 件'])
    open_draft('#cashcheck/PO-YW01-01/SIM-0001/-840000/420000',['supply','finance'],['模拟付款 4200.00 元','原单尚余 8400.00 元'])
    open_draft('#cashcheck/MN-AABBCCDD-001/SIM-0034/118500/59250',['store','finance'],['模拟收款 592.50 元','原单尚余 1185.00 元'])
    for fragment, hint in [('#firstpiece/52/2','无需纠正'),('#sewing/1/41/40/60','裁片包号'),
                           ('#cashcheck/PO-YW01-01/SIM-0001/120/1','未核销'),('#cashcheck/MN-12345678-001/SIM-0002/500/501','未核销')]:
        p.goto('about:blank')
        p.goto(url+fragment)
        p.locator('#notice').filter(has_text=hint).wait_for()
        assert p.url == url + '#flow' and not p.locator('#dialog[open]').count()
    p.goto('about:blank')
    p.goto(url+'#dropplan/AABBCCDD/1/-721500/54000/125700/237/1/3')
    p.wait_for_selector('#benchForm textarea[name=instruction]')
    assert p.evaluate("page==='ai' && tool==='action_plan' && !jobData")
    assert all(s in p.input_value('#benchForm [name=instruction]') for s in ['1257.00','-7215.00','540.00','237 件','推广预算','72 小时'])
    for fragment in ['#dropplan/AABBCCDD/1/10/200/150/2/2/3','#dropplan/99887766/1/0/0/0/241/2/5']:
        p.goto('about:blank')
        p.goto(url+fragment)
        p.locator('#notice').filter(has_text='整款复盘参数').wait_for()
    print('Production, outsourced bundles, partial payments and AI decision draft OK')
    open_draft('#accepted/AABBCCDD/2/3/sample/2/78/10/0/2', ['design', 'quality', 'lead'],
               ['试样 2 件','绛红','领高 5 cm'])
    open_draft('#accepted/AABBCCDD/2/3/trial/41900/14700/2000/1200/2100/237/7/600', ['store','finance','lead'],
               ['保本 3 件','预计贡献 933.00 元','预算 600 元'])
    open_draft('#accepted/AABBCCDD/2/3/reorder/14500/1800000/5/60/36-81-84-36/0-86-0-0', ['warehouse','supply','lead'],
               ['M 码　可售 81 · 需求 86 · 补 12 件','建议追单 12 件','投入 1740.00 元'])
    for invalid in ('sample/0/78/10/0/1','trial/41900/14700/2000/1200/2100/6/7/600',
                    'reorder/14500/1800000/5/60/36-81-84-36/0-240-0-0'):
        p.goto('about:blank')
        p.goto(url+'#accepted/AABBCCDD/1/3/'+invalid)
        p.locator('#notice').filter(has_text='交付凭证无法复算').wait_for()
        assert not p.locator('#dialog[open]').count()
    print('Signed sample, trial P&L and SKU reorder → three-step drafts with independent checks OK')
    signed = '#accepted/AABBCCDD/2/3/'
    sample = signed+'sample/2/78/10/0/2/fix/'
    trial = signed+'trial/41900/14700/2000/1200/2100/237/7/600/fix/'
    reorder = signed+'reorder/14500/1800000/5/60/36-81-84-36/0-86-0-0/fix/'
    open_draft(sample+'2/1/2', ['quality','design','lead'], ['曾返修 1 件','已复验 2 件','复核配色与整理'])
    open_draft(trial+'2/2/13600/35600/3/300', ['store','finance','lead'],
               ['剩余预算 464.00 元','实际贡献 356.00 元','差额 -577.00 元','预计新增贡献 357.00 元'])
    open_draft(trial+'1/2/13600/35600/0/0', ['store','finance','lead'], ['停止追加投放','复核主图'])
    open_draft(reorder+'2/7/1/12/3', ['quality','supply','lead'],
               ['迟交 2 天','累计退供 1 件','复验合格 12 件','下次预留 3 天'])
    for invalid in (sample+'2/2/1', trial+'2/2/13600/35600/1/220', trial+'1/2/13600/35600/5/465',
                    trial+'2/2/13600/35600/6/200', reorder+'2/7/1/11/3', reorder+'2/7/1/12/1'):
        p.goto('about:blank')
        p.goto(url+invalid)
        p.locator('#notice').filter(has_text='交付凭证无法复算').wait_for()
        assert not p.locator('#dialog[open]').count()
    print('Remedy proofs rechecked against the signed proposal. Six invalid quantities, amounts and delays blocked.')
    open_draft('#batch/1111', ['quality','warehouse'], ['240 件，隔离 0 件'])
    open_draft('#receipt/1-36-3-1/2-30-0-0', ['supply','quality','warehouse'], ['累计放行 62 件', '云白 M　分配 36，短到 3，隔离 1，入库 32'])
    open_draft('#receipt/6-18-0-1', ['quality','warehouse'], ['墨蓝 L', '累计放行 17 件'])
    open_draft('#receipt/7-12-0-0', ['warehouse','finance'], ['墨蓝 XL', '累计放行 12 件'])
    for fragment in ['#receipt/1-36-36-1', '#receipt/1-36-0-0/1-12-0-0', '#receipt/1-13-0-0', '#receipt/8-36-0-0']:
        p.goto('about:blank')
        p.goto(url + fragment)
        p.locator('#notice').filter(has_text='分码').wait_for()
        assert p.url == url + '#flow' and not p.locator('#dialog[open]').count()
    for fragment in ['#batch/0001', '#sample/2/99/4.5/1', '#sample/0/78/5/0']:
        p.goto('about:blank')
        p.goto(url + fragment)
        p.locator('#notice').filter(has_text='演示参数').wait_for()
        assert p.url == url + '#flow' and not p.locator('#dialog[open]').count()
    for fragment, labels in [
        ('#review/lot/0/1/130/4', ['追单批次 03','S 码抬手时袖口勒','初检 12.2 cm','结案，最近复测 13 cm']),
        ('#review/order/MN-AABBCCDD-009/L/1/none/0', ['扣位偏差','L 码','未提供评价原话','还未复测']),
    ]:
        p.goto('about:blank')
        p.goto(url+fragment)
        p.wait_for_selector('#benchForm textarea[name=instruction]')
        assert p.evaluate("page==='ai' && tool==='reviews'")
        assert all(s in p.input_value('#benchForm [name=instruction]') for s in labels)
        assert not p.evaluate('jobData')
    for fragment in ['#review/lot/2/0/none/0','#review/lot/0/1/87/4','#review/order/MN-AABBCCDD-009/M/2/3/2']:
        p.goto('about:blank')
        p.goto(url+fragment)
        p.locator('#notice').filter(has_text='复核单编号').wait_for()
    print('Design, supply, inspection and review handoffs, routes and input constraints OK')


def all_roles(p):
    paths = p.evaluate("""async () => {
      const sample = (await api('catalog?exercises=1')).exercises
      const tally={}
      for(const [id, info] of Object.entries(sample)){
        for(const letter of ['A','B']){
          await trialDesk.start(id+'-'+letter)
          const r=roleOf()
          if(!r || r.name!==catalogue[info.key].name || !$('.exerciseStrip')?.textContent.includes(info.values[letter==='B'?1:0]))throw Error('wrong role '+id)
          if(document.documentElement.scrollWidth>innerWidth+2)throw Error('overflow '+id+' '+innerWidth)
          if(!isFinite(styleId) || st().code!=='YW-01')throw Error('style')
          if(r.mode==='X' && innerWidth<500) {
            const tap=$('.exerciseStrip [data-act=brDraft]')
            if(!tap || tap.dataset.id!==id+'-'+letter)throw Error('lost drill '+id)
            await actions.brDraft(tap.dataset.id)
            const tag=$('.brEpisode strong')
            if(!tag || !tag.textContent.includes(id+'-'+letter))throw Error('lost exercise '+id)
            if(dlg.scrollWidth>dlg.clientWidth+1)throw Error('modal overflow '+id)
            dlg.close()
          }
          tally[r.mode]=(tally[r.mode]||0)+1
        }
      }
      return tally
    }""")
    assert sum(paths.values()) == 310
    print('Desktop and mobile role branches checked at', p.viewport_size['width'], paths)


def case_checks(p):
    p.evaluate("trialDesk.start('01-01-B')")
    p.click('.exerciseStrip [data-act=brDraft]')
    p.wait_for_selector('#brSheetFields')
    assert p.input_value('#brSheetFields [data-col="5"]') == '236'
    assert p.input_value('#brSheetFields [data-col="6"]') == '250'
    assert '库存不足' in p.inner_text('#brSheetRead')
    p.fill('#brSheetFields [data-col="6"]', '236')
    p.click('#brSheetTry')
    p.wait_for_selector('#brSheetRead .brMark.ok')
    snap(p, 'trial-corrected')
    p.click('#dialog [data-act=close]')
    p.evaluate("trialDesk.start('03-08-B')")
    p.click('.exerciseStrip [data-act=brDraft]')
    p.wait_for_selector('#brSheetTry:disabled')
    assert '旧预报' in p.inner_text('#brSheetRead')
    p.click('.brEpisode button')
    p.wait_for_selector('#brSheetTry:enabled')
    assert p.locator('#brSheetRead article').count() == 15
    p.click('#dialog [data-act=close]')
    p.evaluate("trialDesk.start('11-05-B')")
    p.click('.exerciseStrip [data-act=brDraft]')
    p.wait_for_selector('#brProofHandoff')
    assert '560 米' in p.inner_text('#brDelta') and '600 米' in p.inner_text('#brDelta')
    snap(p, 'trial-purchase')
    p.click('#brProofHandoff')
    p.wait_for_selector('.routeBuildRow')
    note = p.input_value('#dialog textarea[name=body]')
    assert '560 米' in note and '600 米' in note and '待到料 40米' in note
    p.click('#dialog [data-act=close]')
    print('Case input to corrected registration, refreshed forecast and linked ERP comparison OK')


def platform(p, url):
    p.set_viewport_size({'width': 1440, 'height': 900})
    p.goto('about:blank')
    p.goto(url + '#platform')
    p.wait_for_selector('#brList .brPlan')
    assert p.locator('#brList [data-act=brDraft]').count() == 27
    results = p.evaluate("""async () => {
      const slots = Array.from(document.querySelectorAll('#brList [data-act=brDraft]'))
      const ids = []
      for(const b of slots) {
        const code=b.dataset.id
        await actions.brDraft(code)
        const sheet=!!$('#brSheetFields')
        if(!sheet&&!$('#brDelta'))throw Error('no preview '+code)
        if(sheet){
          if(!$('#brSheetSave').disabled || !$('#brSheetRead article'))throw Error('initial '+code)
          await $('#brSheetTry').onclick()
          if($('#brSheetSave').disabled)throw Error('preview '+code+' '+$('#dialog-form .err').textContent)
        }
        if($('#dialog').scrollWidth>$('#dialog').clientWidth+2)throw Error('overflow '+code)
        ids.push(sheet?'table':'compare')
        $('#dialog').close()
      }
      return ids
    }""")
    assert results.count('table') == 20 and results.count('compare') == 7
    assert p.evaluate("(async()=> (await api('platform?style='+st().id)).recent.length)()") == 0
    p.click('#brList [data-act=brDraft][data-id="10.03"]')
    p.wait_for_selector('#brDelta')
    snap(p,'jst-proof')
    p.click('#dialog [data-act=close]')
    p.click('#brList [data-act=brDraft][data-id="01.01"]')
    p.wait_for_selector('#brSheetRead article')
    assert '试算结果' not in p.inner_text('#brSheetState')
    p.fill('#brSheetFields [data-col="6"]','70')
    p.click('#brSheetTry')
    p.wait_for_selector('#brSheetSave:enabled')
    assert p.locator('#brSheetRead .brMark.ok').count() == 0
    snap(p,'sheet-reject')
    p.select_option('#brSheetPick',index=1)
    p.select_option('#brSheetPick',index=0)
    assert p.input_value('#brSheetFields [data-col="6"]') == '70'
    p.fill('#brSheetFields [data-col="6"]','44')
    assert p.is_disabled('#brSheetSave')
    p.click('#brSheetTry')
    p.wait_for_selector('#brSheetSave:enabled')
    assert p.locator('#brSheetRead .brMark.ok').count() == 1
    snap(p,'sheet-ok')
    p.click('#brSheetSave')
    p.wait_for_selector('#brDetail .brLine')
    assert p.locator('#brDetail .brMark.ok').count() == 1
    assert p.evaluate("(async()=> (await api('platform?style='+st().id)).recent.length)()") == 1
    p.set_viewport_size({'width': 375, 'height': 812})
    p.click('#bridge [data-act=brHome]')
    p.click('#brList [data-act=brDraft][data-id="12.03"]')
    p.wait_for_selector('#brSheetRead article')
    assert p.locator('#dialog-form .modalBody').evaluate('el=>el.scrollWidth<=el.clientWidth+1')
    snap(p, 'trial-mobile-draft')
    p.click('#dialog [data-act=close]')
    p.click('#brList [data-act=brDraft][data-id="11.05"]')
    p.wait_for_selector('#brDelta')
    snap(p,'jst-mobile')
    print('All 27 platform previews, changes, stale-result invalidation and local save OK')


def open_practice_link(page, selector, url, prefix):
    """Follow the handoff preview and retarget only its explicit external link."""
    source = page.locator(selector)
    href = source.get_attribute('href')
    assert href.startswith('http://127.0.0.1:8820/#' + prefix)
    source.click()
    preview = page.locator('dialog.wiBridge[open]')
    preview.locator('summary').click()
    link = preview.locator('a')
    assert link.get_attribute('href') == href
    assert link.get_attribute('target') == '_blank' and 'noreferrer' in link.get_attribute('rel')
    link.evaluate('(a,url)=>{a.href=url+a.hash}', url)
    with page.context.expect_page() as opening:
        link.click()
    preview.locator('.wiBody [data-wi-close]').click()
    return opening.value, href


def offline_links(ctx, url):
    """Use actual links, replacing only the destination port with the disposable service."""
    offline = ROOT / '曼加塔-经营版.html'
    if not offline.exists():
        print('Offline demo is not part of this installation, skipping cross-page links')
        return
    d = ctx.new_page()
    leaked = []
    d.on('request', lambda r: leaked.append(r.url) if r.url.startswith('http') else None)
    d.set_default_timeout(10000)
    # The four assets are lazy. Open the studio proof that actually uses all
    # of them, then check the decoded offline sources before following links.
    d.goto(offline.as_uri() + '#station/07-04', timeout=60000)
    d.wait_for_selector('#workSuite [data-ws="zoomview"]:enabled')
    assert d.evaluate("""() => ['model','sheet','rooms','stage'].every(name=>{
        const img=document.getElementById('asset-'+name);
        return img?.src.startsWith('blob:') && img.complete && img.naturalWidth>0 && img.naturalHeight>0;
    })""")
    d.click('#workSuite [data-ws="close"]')

    def follow(selector, prefix, expected):
        tab, _ = open_practice_link(d, selector, url, prefix)
        tab.wait_for_selector('.routeBuildRow')
        assert tab.url == url+'#flow' and tab.evaluate("st().code") == "YW-01"
        assert expected in tab.input_value('#dialog-form textarea[name=body]')
        assert tab.evaluate("!document.referrer && !window.opener")
        tab.close()
        d.bring_to_front()

    d.click('#directory')
    d.click('[data-shelf="1"]')
    d.click('.demoShelf [data-demo=style]')
    d.locator('[data-field=neck]').press('End')
    d.click('#styleImpact')
    d.check('.specCheck input')
    d.click('#styleSubmit')
    follow('.reviewPanel a','sample/0/78/7/0','领高　5 cm → 7 cm')
    d.click('#close')
    d.locator('#quality').evaluate("e=>e.scrollIntoView({behavior:'instant'})")
    d.click('#quality .qHold')
    for idx,code in enumerate([1,2,1,3]):
        d.locator('.iqRow').nth(idx).locator(f'button[data-verdict="{code}"]').click()
    d.check('#iqRepair')
    d.click('#iqSave')
    follow('.inspectDesk a','batch/1213','累计放行 238 件，隔离 2 件')
    d.click('#iqExit')
    d.locator('#stock').evaluate("e=>e.scrollIntoView({behavior:'instant'})")
    d.click('#txLogic')
    d.click('#lotPlan')
    d.click('#roNext')
    d.locator('[data-field=received]').first.fill('33')
    d.locator('[data-field=held]').first.fill('2')
    d.click('#roNext')
    d.fill('[data-field=passed]','1')
    d.click('#roNext')
    follow('.roAfter a','receipt/1-36-3-1/','云白 M　分配 36，短到 3，隔离 1，入库 32')
    d.click('#roFollow')
    snap(d, 'offline-delta')
    d.click('#close')
    d.click('#directory')
    d.click('[data-shelf="1"]')
    d.click('.shelfLinked [data-supply]')
    for action in ['request','approve','partial','receive']:
        d.click(f'[data-po="{action}"]')
    follow('.supplyDesk .odFooter a','material/','累计退供 5米，待补 25米')
    d.click('#close')
    d.click('#directory')
    d.click('.odStart')
    d.click('[data-bin="1"]')
    d.click('[data-od=shortCount]')
    d.click('#odSubmit')
    follow('.stockDesk .odFooter a','count/M/', '差额 -1 件')
    assert not leaked,leaked
    d.close()
    print('Real offline demo clicks opened five practice drafts without network or automatic submission')


def model_dropplan(p, url):
    """Optional real LM Studio inference. No production, customer or store data."""
    p.goto('about:blank')
    p.goto(url+'#dropplan/AABBCCDD/1/-721500/54000/125700/237/1/3')
    p.wait_for_selector('#benchForm [name=instruction]')
    assert 'AABBCCDD' in p.input_value('#benchForm [name=instruction]')
    p.click('#benchForm [type=submit]')
    p.wait_for_function("()=>jobData && !['running','queued'].includes(jobData.status)", timeout=465000)
    assert p.evaluate("jobData.status==='done' && jobData.task==='action_plan'"),p.inner_text('#result')[:120]
    assert p.evaluate('jobData.context') == {'款号':'YW-01','独立合成首单':'AABBCCDD'}
    assert '86件' not in p.evaluate('JSON.stringify(jobData.result)').replace(' ', '')
    lines=p.evaluate('jobData.result.actions.map(a=>[a.department,a.hours])')
    print('Local model suggestions', lines)
    assert 1 <= len(lines) <= 6
    assert not p.evaluate('jobData.dispatches.length')
    snap(p,'trial-plan')
    submit='#dialog-form footer [type=submit]'
    p.click('#result [data-act=assess]')
    p.fill('#dialog textarea[name=note]', '仅练习试销，派单前复核经营依据和时限。')
    p.click(submit)
    p.click('#result [data-act=issuePlan]')
    p.wait_for_selector('.assignLine')
    assert p.locator('.assignLine').count()==len(lines)
    assert p.locator(submit).is_disabled()
    p.check('.assignLine input[data-select="1"]')
    p.select_option('#dialog-form [name=dept1]','store')
    p.fill('#dialog-form [name=hours1]','48')
    p.fill('#dialog-form [name=task1]','核对试销样本与费用上限')
    snap(p,'trial-plan-issue')
    p.click(submit)
    p.wait_for_function("()=>jobData?.dispatches?.length===1")
    assert p.evaluate("jobData.dispatches[0].department==='store' && jobData.dispatches[0].title==='核对试销样本与费用上限'")
    assert '核对试销样本与费用上限' in p.inner_text('#result .actionResults .sent')
    p.click('#result .sent [data-act=ticket]')
    p.wait_for_selector('#dialog .caseTitle')
    p.click('#dialog [data-act=claimWork]')
    for step,state,text in [('submit','review','合成单笔已结贡献 540 元，核对试销上限，未对外投放。'),('accept','done','试销依据与费用测算已核。')]:
        p.click(f'#dialog [data-act=workStep][data-id="{step}"]')
        p.fill('#dialog-form textarea[name=note]',text)
        p.click(submit)
        p.wait_for_function('value=>ticketNow?.status===value && !!document.querySelector("#dialog .caseTitle")',arg=state)
    p.click('#dialog [data-act=close]')
    p.click('#result [data-act=reviewPlan]')
    p.wait_for_function("()=>jobData?.dispatches?.[0]?.status==='done'")
    if len(lines)>1:
        p.click('#result [data-act=issuePlan]')
        p.wait_for_selector('.assignLine')
        assert p.locator('.assignLine').count()==len(lines)-1
        assert not p.locator('.assignLine input[data-select="1"]').count()
        p.click('#dialog [data-act=close]')
    snap(p,'trial-plan-accepted')
    print('Local drop plan → selected task → claim → delivery → acceptance and no duplicate issue OK')


def model_handoff(p, url):
    """Opt in to one real inference, only with a preinstalled LM Studio model and synthetic evidence."""
    p.goto('about:blank')
    p.goto(url+'#review/lot/0/1/130/4')
    p.wait_for_selector('#benchForm [name=instruction]')
    assert '初检 12.2 cm' in p.input_value('#benchForm [name=instruction]')
    p.click('#benchForm [type=submit]')
    p.wait_for_function("()=>jobData && !['running','queued'].includes(jobData.status)", timeout=465000)
    assert p.evaluate("jobData.status==='done' && jobData.options.review_case==='lot/0/1'"), p.inner_text('#result')[:250]
    answer = p.evaluate('jobData.result.body')
    assert '袖口' in answer and '12.2' in answer
    snap(p,'feedback-analysis')
    submit = '#dialog-form footer [type=submit]'
    p.click('#result [data-act=assess]')
    p.fill('#dialog textarea[name=note]', '合成反馈样本，交品质核对测量与后续回访。')
    p.click(submit)
    p.wait_for_selector('#result [data-act=dispatchJob]')
    job = p.evaluate('jobData.id')
    p.reload()
    p.click(f'#recent [data-act=job][data-id="{job}"]')
    p.click('#result [data-act=dispatchJob]')
    p.wait_for_selector('.routeBuildRow')
    assert p.locator('.routeBuildRow select').evaluate_all('x=>x.map(n=>n.value)') == ['quality','make','support']
    body=p.input_value('#dialog-form textarea[name=body]')
    assert 'RV-03-01' in body and '初检 12.2 cm' in body and answer[:80] in body
    snap(p,'feedback-route')
    p.click(submit)
    p.wait_for_selector('#dialog .caseTitle')
    for i, note in enumerate(['批次 03 已核，原话 1 条，同类反馈 6 件。', '复测 13 cm，已对照样本工艺记录。', '合成回访确认，不联系真实顾客。']):
        p.click('#dialog [data-act=claimWork]')
        for step, state, text in [('submit','review',note), ('accept','done','已核对本岗模拟凭证。')]:
            p.click(f'#dialog [data-act=workStep][data-id="{step}"]')
            p.fill('#dialog-form textarea[name=note]', text)
            p.click(submit)
            p.wait_for_function('value=>ticketNow?.status===value && !!document.querySelector("#dialog .caseTitle")',arg=state)
        if i < 2:
            child=p.evaluate('ticketNow.children[0].id')
            p.click(f'#dialog [data-act="ticket"][data-id="{child}"]')
            p.wait_for_function('id=>ticketNow.id===id',arg=child)
    assert not p.evaluate('ticketNow.children.length')
    snap(p,'feedback-ended')
    print('Local model → approved evidence → quality, production, service → signed and closed OK')


def practice_order(ctx, url):
    """Go from the real local HTML to an isolated inventory, and reopen the original twice."""
    d = ctx.new_page()
    d.goto((ROOT / '曼加塔-经营版.html').as_uri() + '#orders')
    d.fill('#odForm [name=n]', '2')
    d.click('#odSubmit')
    p, href = open_practice_link(d, '.odFooter a', url, 'order/MN-')
    ref = href.split('#order/')[1].split('/')[0]
    p.set_default_timeout(11000)
    errors = []
    p.on("pageerror", lambda e: errors.append(e.stack))
    p.on("response", lambda r: errors.append((r.status, r.url)) if r.status >= 400 else None)
    p.on("request", lambda r: errors.append(r.url) if r.url.startswith("http") and not r.url.startswith(url) else None)
    def submit():
        p.click('#dialog-form button[type=submit]')
    def btn(action):
        return '#dialog [data-act=' + action + ']'
    def fill(name, value):
        p.fill('#dialog-form [name=' + name + ']', str(value))
    def reopen():
        p.goto('about:blank')
        p.goto(url + '#' + href.split('#')[1])
    try:
        p.wait_for_selector('.practiceTransit')
        assert p.url == url + '#stock' and p.evaluate('!document.referrer && !window.opener')
        assert '核对订单' in p.inner_text('#dialog-title') and ref in p.inner_text('#dialog')
        assert not p.evaluate("ref=>data.sales.some(x=>x.ref===ref)", ref)
        snap(p,'trial-draft')
        submit()
        p.wait_for_selector(btn('ship'))
        sale = p.evaluate("ref=>data.sales.find(x=>x.ref===ref)", ref)
        assert sale['qty'] == 2 and sale['amount'] == 83800 and sale['fees'] == 18800
        reopen()
        p.wait_for_selector(btn('ship'))
        assert p.evaluate('data.sales[0].id') == sale['id']
        p.click(btn('ship'))
        fill('proof','YF-' + ref[3:])
        submit()
        p.wait_for_selector(btn('refund'))
        p.click(btn('refund'))
        assert p.input_value('#dialog-form [name=ref]').startswith('RF-' + ref[3:])
        fill('qty', 1)
        fill('amount','419')
        fill('reason','合成练习 · 袖口偏紧')
        submit()
        p.wait_for_selector(btn('receiveReturn'))
        p.set_viewport_size({'width':375,'height':812})
        p.click(btn('receiveReturn'))
        fill('qty',1)
        fill('good',1)
        fill('proof','RW-' + ref[3:])
        fill('note','模拟验收合格一件')
        submit()
        p.wait_for_selector('#dialog-form [name=decision]')
        fill('proof','RT-' + ref[3:])
        submit()
        p.wait_for_selector(btn('notifyResult'))
        p.click(btn('notifyResult'))
        fill('note','模拟回执已确认，完成回访')
        submit()
        p.wait_for_selector(btn('resumeRefund'))
        assert '当前贡献' in p.inner_text('#dialog') and ref in p.inner_text('#dialog-title')
        assert p.evaluate("()=>{const e=document.querySelector('.modalBody');return e.scrollWidth<=e.clientWidth+1}")
        snap(p,'trial-closed')
        reopen()
        p.wait_for_selector(btn('resumeRefund'))
        posted = p.evaluate("ref=>data.sales.find(x=>x.ref===ref)", ref)
        assert posted['state']=='shipped' and posted['remaining']==41900 and posted['after_sales'][0]['good']==1
        p.click(btn('resumeRefund'))
        p.wait_for_selector(btn('resumeSale'))
        assert '完成回访' in p.inner_text('#dialog')
        p.click(btn('resumeSale'))
        p.click(btn('practiceOrders'))
        p.wait_for_selector('#orderQuery [name=q][value="跟单练习"]')
        assert p.evaluate('data.sales.length===1')
        assert d.inner_text('.odHeading h2')=='待拣货'
        assert not errors,errors
        print('Order draft → lock → ship → refund → receive → settle → follow-up and reopen OK')
    except Exception:
        print('Practice order errors',errors[:4],p.inner_text('#notice'))
        if p.locator('#dialog .err').count():
            print('Practice order message', p.inner_text('#dialog .err'))
        snap(p,'order-issue')
        raise
    finally:
        p.close()
        d.close()


def run():
    with isolated_service(practice=True) as url, sync_playwright() as pw:
        browser = pw.chromium.launch(channel='chrome')
        ctx = browser.new_context(viewport={'width': 1440, 'height': 900})
        p = ctx.new_page()
        p.set_default_timeout(11000)
        errors = []
        p.on("pageerror", lambda e: errors.append(e.stack))
        p.on("response", lambda r: errors.append((r.status, r.url)) if r.status >= 400 else None)
        p.on("request", lambda r: errors.append(r.url) if r.url.startswith("http") and not r.url.startswith(url) else None)
        try:
            open_sample(p, url)
            assert '岗位练习库' in p.inner_text('.trialBanner')
            with isolated_service() as original:
                sibling=p.context.new_page()
                open_sample(sibling, original)
                assert '独立试用库' in sibling.inner_text('.trialBanner')
                sibling.close()
            print('Separate local practice and regular trial profiles OK')
            relay(p)
            worksheets(p, url)
            all_roles(p)
            p.set_viewport_size({'width': 375, 'height': 812})
            all_roles(p)
            p.evaluate("trialDesk.start('11-05-B')")
            snap(p, 'trial-mobile')
            p.click('[data-act=exercisePick]')
            p.click('[data-act=exerciseStart][data-id="11-05-A"]')
            assert '600 米' in p.input_value('#benchForm textarea')
            p.click('.exerciseMore summary')
            p.click('.roleLead [data-act=brInfo]')
            p.wait_for_selector('.brDetails')
            snap(p, 'trial-platform')
            p.click('#dialog [data-act=close]')
            case_checks(p)
            platform(p, url)
            image_checks(p, url)
            production_drafts(p, url)
            offline_links(ctx, url)
            practice_order(ctx, url)
            if os.environ.get('MNGATA_TEST_MODEL') == '1':
                model_handoff(p, url)
                model_dropplan(p, url)
            assert not errors, errors[:4]
        except Exception:
            print('unexpected browser errors', errors[:4], 'notice', p.inner_text('#notice'))
            if p.locator('#dialog .err').count():
                print('dialog error', p.inner_text('#dialog .err'))
            snap(p, 'trial-issue')
            raise
        finally:
            browser.close()


if __name__ == '__main__':
    run()
