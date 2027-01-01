"""Exercise the public builds with synthetic interactions in a pristine browser.

From the project root on Windows: python tools/capped.py python tests/visitor.py
Only this test's in-process, allowlisted file responses are served.
"""
from pathlib import Path
import sys
from urllib.parse import urlsplit

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
ORIGIN = 'https://mngata-visitor.invalid/'
WEB = ROOT/'docs'
OFFLINE = ROOT/'曼斯塔-官网.html'
MAPS = {11:18,10:8,21:6,25:6,18:6,26:7,24:18,22:5,39:5,12:4,20:5}


def open_entry(browser, width, mode, height=None, motion=False, clock=False):
    height = height or (844 if width<=800 else 900)
    mobile = width <= 800
    ctx = browser.new_context(viewport={'width':width,'height':height}, is_mobile=mobile,
                              has_touch=mobile, reduced_motion='no-preference' if motion else 'reduce')
    page = ctx.new_page()
    page.set_default_timeout(14000)
    page.set_default_navigation_timeout(50000)
    errors, seen = [], []
    page.on('pageerror',lambda e:errors.append(e.stack[:400]))
    page.on('console',lambda msg: errors.append(msg.text[:320]) if msg.type=='error' else None)
    page.on('request',lambda req:seen.append(req.url))
    if mode=='web':
        def respond(route):
            target = route.request.url
            name = urlsplit(target).path.lstrip('/') or 'index.html'
            if (target.startswith(ORIGIN) and name == Path(name).name and (WEB/name).is_file()
                    and route.request.method == 'GET'):
                route.fulfill(path=WEB/name)
            else:
                errors.append('Unexpected request '+target[:90])
                route.abort()
        ctx.route('**/*',respond)
        link = ORIGIN
    else:
        ctx.set_offline(True)
        link = (OFFLINE if mode=='single' else ROOT/'index.html').as_uri()
    if clock:
        page.clock.install()
    page.goto(link)
    page.wait_for_selector('#home.inShot')
    page.wait_for_selector('#diagram .station',state='attached')
    return page, errors, seen


def clean(page, errors, seen):
    assert not errors, errors[:3]
    assert not any('workroom' in name or '/api/' in name or '/prototype/' in name for name in seen), seen
    assert page.evaluate("""!document.querySelector('#officeDoor,#workroom,#auth,#runDoor,[type=password]') &&
           typeof OfficeUI === 'undefined' && typeof OfficeBook === 'undefined' &&
           !Object.keys(localStorage).length && !Object.keys(sessionStorage).length""")
    assert page.evaluate('document.documentElement.scrollWidth<=innerWidth')
    page.context.close()


def active(page, selector):
    return page.locator(selector+'[aria-pressed=true]').inner_text().strip()


def check(browser, width, mode):
    p, errors, seen = open_entry(browser,width,mode)
    assert '曼斯塔' in p.title()
    assert '从一件' in p.locator('h1').inner_text()
    assert p.locator('.brand').first.inner_text().replace('\n',' ').split() == ['曼斯塔','x','MNGATA']
    assert p.locator('#rail button').count()==5
    assert not p.locator('#pause').count()
    assert p.locator('#liaison b').all_inner_texts()==['0000','000@0.0']
    assert not p.locator('a[href^="tel:"],a[href^="mailto:"]').count()
    if mode=='web':
        photos={urlsplit(name).path for name in seen if '.webp' in name}
        assert photos=={'/factory.webp'}, photos
    elif mode=='single':
        assert not any(urlsplit(name).path.endswith(('.js','.css','.webp','.png')) for name in seen)
        assert p.locator('script[data-photo]').count()==0

    p.locator('.employee').click()
    p.wait_for_selector('#staff[open]')
    assert p.locator('#localLogin').is_visible() == (mode!='web')
    p.keyboard.press('Escape')
    assert not p.locator('dialog[open]').count()
    if width<=1000:
        p.click('.menu')
        assert p.locator('#mainNav').is_visible()
        p.keyboard.press('Escape')
        assert not p.locator('#mainNav').is_visible()
    # Test a real hero link and not just the hash router.
    p.locator('#rail button').nth(1).click()
    p.locator('.cover.on .action').click()
    assert p.url.endswith('#overview')
    p.locator('#versions button').first.click()
    assert p.inner_text('#measureValue')=='108' and '原规格' in p.inner_text('#versionResult')
    p.locator('#versions button').last.click()
    assert p.inner_text('#measureValue')=='112'
    for i in range(3):
        p.locator('.seams button').nth(i).click()
        assert p.locator('.swatch.crop'+str(i)).count()
    p.locator('#patternFlow button').last.click()
    assert '购买时' in p.inner_text('#patternNote')

    assert p.locator('#options strong').all_inner_texts()==['¥192','¥136','¥112','¥75']
    p.click('[data-fee="150"]')
    assert '更换外发厂' in p.inner_text('#costCall')
    p.click('[data-fee="75"]')
    assert '厂内换线' in p.inner_text('#costCall') and '36 件' in p.inner_text('#capacityNote')
    p.click('#capacity')
    assert '28 件' in p.inner_text('#capacityNote')
    p.click('#capacity')
    assert '28 件' not in p.inner_text('#capacityNote')
    p.locator('#setupFee').focus()
    p.keyboard.press('ArrowRight')
    assert '¥80' == p.inner_text('#feeValue')

    for i,expected in enumerate([['6%','3%'],['3 件','0 件'],['¥275.52','¥1,064.80']]):
        p.locator('#lens button').nth(i).click()
        assert p.locator('.print strong').all_inner_texts()==expected
    p.click('#makePhoto')
    p.wait_for_selector('#photo[open]')
    assert p.locator('#divider').evaluate('el=>el===document.activeElement')
    p.keyboard.press('End')
    assert p.locator('#divider').input_value()=='100'
    p.locator('#backdrops button').last.click()
    assert p.locator('#divider').input_value()=='30'
    for i,ratio in enumerate([1, .75, .5625]):
        p.locator('#formats button').nth(i).click()
        b=p.locator('#photoField').bounding_box()
        assert abs(b['width']/b['height']-ratio)<.005,b
    prev = p.locator('.photoField .garment').evaluate('e=>getComputedStyle(e).backgroundImage')
    p.locator('#backdrops button').first.click()
    assert prev!='none' and prev==p.locator('.photoField .garment').evaluate('e=>getComputedStyle(e).backgroundImage')
    p.click('#backReport')
    for i,n in enumerate([44,29,44]):
        p.locator('#promises button').nth(i).click()
        assert int(p.inner_text('#promiseCount'))==n
        assert p.locator('.lot .absent').count()==44-n
        assert p.locator('.lot svg').count()==44

    p.click('#askPlan')
    assert p.locator('#tunePlan').is_visible() and p.locator('#financeNote').is_visible()
    assert p.locator('#askDay').input_value()=='14' and p.locator('#askLate').input_value()=='7'
    for i,(goal,allocated,extra,why) in enumerate([(30,29,0,'至少要做'),(31,31,6,'留仓'),(44,29,0,'第 14 天'),(44,44,15,'备齐')]):
        p.locator('.tryCases button').nth(i).click()
        assert p.locator('.lot svg').count()==goal and p.locator('.lot .absent').count()==goal-allocated
        assert int(p.inner_text('#promiseCount'))==allocated
        assert why in p.inner_text('#askAdvice')
        if extra:
            assert p.inner_text('#newPieces')==f'{extra} 件'
    assert '8,074.04' in p.inner_text('#askGain') and '3,354.45' in p.inner_text('#askCash')
    p.select_option('#askGoal','50')
    p.select_option('#askDay','17')
    p.select_option('#askLate','10')
    assert p.inner_text('#promiseCount')=='50'
    p.select_option('#askDay','16')
    assert p.inner_text('#promiseCount')=='29'
    p.select_option('#askGoal','20')
    assert p.inner_text('#promiseCount')=='20' and p.inner_text('#moveCount')=='15 件'
    p.click('#askPlan')
    assert p.locator('#promises').is_visible() and p.locator('.lot svg').count()==44

    for i,(hits,label) in enumerate([(4,'版型'),(2,'首批'),(2,'直播间'),(1,'原订单')]):
        p.locator('#issues button').nth(i).click()
        assert p.locator('.orders .hit').count()==hits
        assert label in p.inner_text('#signalAction')
    p.locator('#issues button').nth(1).click()
    p.locator('.batches button').first.click()
    assert '同单同因' in p.inner_text('#reviewQuote')
    p.locator('.batches button').last.click()
    assert '没有这类' in p.inner_text('#reviewQuote')

    # Visit every level and node; preserve the current case when creating a pilot brief.
    count = p.evaluate("""() => {
      const {$, all}=Film
      const keys=new Set(), texts=new Set()
      for (const group of all('#volumes button')) {
        group.click()
        for (const q of all('#questions button')) {
          q.click()
          keys.add(location.hash)
          if (!$('#caseLink').hash || !$('#role').textContent) throw Error('Missing case context')
          for (const step of all('#proof button')) {
            step.click()
            if (step.getAttribute('aria-pressed')!=='true' || !$('#proofText').textContent) throw Error('Empty case')
            texts.add($('#proofText').textContent)
          }
        }
      }
      return [keys.size,texts.size]
    }""")
    assert count==[20,60],count
    p.locator('.caseActions button').click()
    assert p.locator('#subject').input_value()=='19'
    p.locator('#current').fill('模拟甲店找不到同款的其他尺码。')
    p.locator('#expectation').fill('只锁一件。')
    p.select_option('#subject','0')
    assert not p.locator('#current').input_value() and not p.locator('#expectation').input_value()
    p.locator('#current').fill('单独保存的另一项模拟说明')
    p.select_option('#subject','19')
    assert p.locator('#expectation').input_value()=='只锁一件。'
    p.click('#briefForm button[type=submit]')
    result=p.locator('#briefText').input_value()
    assert all(s in result for s in ['门店试穿','模拟甲店','只锁一件','跨仓缺码成交率'])
    assert '另一项' not in result and '试点步骤' in result
    assert '电话 0000' in result and '邮箱 000@0.0' in result and '占位' in result
    p.click('#amend')
    assert p.locator('#current').input_value().startswith('模拟甲店')
    p.click('#briefForm button[type=submit]')
    with p.expect_download() as info:
        p.click('#saveBrief')
    assert info.value.path().read_text('utf-8-sig')==result
    p.keyboard.press('Escape')
    p.evaluate("document.querySelector('#stock').scrollIntoView({behavior:'instant'})")
    p.wait_for_selector('#mainNav a[href="#stock"][aria-current]',state='attached')
    p.locator('.discuss').click()
    p.locator('#contact [data-brief]').click()
    assert p.locator('#subject').input_value()=='1'
    p.keyboard.press('Escape')
    for number,total in MAPS.items():
        p.select_option('#mapPicker',str(number))
        result = p.evaluate("""() => {
          const {$,all}=Film
          const notes = []
          for (const station of all('#diagram .station')) {
            station.click()
            if(station.getAttribute('aria-pressed')!=='true')throw Error('Inactive map station')
            notes.push($('#mapAnnotation').textContent)
            if(!$('#mapLink').hash.startsWith('#case/'))throw Error('Missing sample')
          }
          return [new Set(notes).size,all('#diagram path.trace').length]
        }""")
        assert result == [total,20 if number==11 else total-(number!=24)],(number,result)
        if number==11:
            assert p.locator('#diagram .laneTeam').count()==7
            assert p.locator('#diagram .laneStage').count()==8
            p.locator('#diagram .station').nth(10).click()
            # Clicking one of the first seven resets a previous run.
            p.locator('#diagram .station').first.click()
            p.locator('#diagram .station').nth(10).click()
            for caption,price,status in [('退回调整',389,'低于底价'),('改用',389,'低于底价'),
                                        ('送财务复核',399,'待复核'),('批准活动价',399,'待批准'),('模拟上架',399,'已批准')]:
                assert caption in p.locator('#laneAction').inner_text()
                assert str(price) in p.locator('#laneDeal b').inner_text()
                assert status in p.locator('#laneDeal strong').inner_text()
                p.locator('#laneAction').click()
            assert '店铺上架' in p.locator('#mapLabel').inner_text()
    p.locator('[data-map-shift="1"]').click()
    assert p.locator('#mapPicker').input_value()=='11'
    p.locator('[data-map-shift="-1"]').click()
    assert p.locator('#mapPicker').input_value()=='20'
    p.locator('#mapLink').click()
    p.wait_for_function("location.hash.startsWith('#case/') && document.querySelector('#cases.inShot')")
    p.locator('#offers details').last.locator('summary').click()
    p.locator('#offers details').last.locator('a').click()
    p.wait_for_function("document.querySelector('#mapPicker').value==='24'")
    p.locator('.station').nth(8).click()
    p.locator('.mapCore').click()
    assert p.locator('#lessonGroup').input_value()=='8'
    assert '退款' in p.inner_text('#lessonName')
    p.locator('#lessonInputs button').last.click()
    assert '超额' in p.inner_text('#lessonResult')
    p.locator('#lessonNext').click()
    assert '拦截' in p.inner_text('#lessonName')
    p.keyboard.press('Escape')
    p.locator('#offers details').nth(1).locator('summary').click()
    p.click('#tryLesson')
    assert p.locator('#lessonGroup').input_value()=='0'
    comparisons = p.evaluate("""() => {
       const {$,all}=Film, tests=new Set(), decisions=new Set()
       for (let n=0;n<18;n++){
         tests.add($('#lessonName').textContent)
         if(!$('#lessonRule').textContent || !$('#lessonRelated').hash.startsWith('#case/'))
           throw Error('Unlinked lesson')
         for(const button of all('#lessonInputs button')) {
           button.click()
           decisions.add($('#lessonResult').textContent)
         }
         $('#lessonNext').click()
       }
       return [tests.size,decisions.size,$('#lessonGroup').value]
    }""")
    assert comparisons==[18,36,'0']
    p.locator('#lessonRelated').click()
    p.wait_for_selector('#lesson',state='hidden')
    assert '#case/' in p.url
    p.evaluate("location.hash='office/chain/1'")
    p.wait_for_selector('#staff[open]')
    p.keyboard.press('Escape')
    assert p.url.endswith('#home')
    clean(p,errors,seen)
    print('Verified',mode,width,'20 cases / 60 steps, 11 diagrams, 18 lessons / 36 results, delivery and local TXT.',flush=True)


if __name__=='__main__':
    with sync_playwright() as pw:
        browser=pw.chromium.launch(channel='chrome')
        try:
            for option in sys.argv[1:] or ['web:1440','web:390','single:390','root:1440']:
                mode,width=option.split(':')
                check(browser,int(width),mode)
        finally:
            browser.close()
