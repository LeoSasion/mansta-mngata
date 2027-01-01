"""Verify the exported image package and actually decode a rendered movie."""
import base64
import json
import os
import struct
import zipfile
from pathlib import Path
from details import ROOT, download, sync_playwright, visit

OUT=os.getenv('PILOT_SHOTS')


def drill(b,w,h):
    p,errors=visit(b,(ROOT/'曼加塔-经营版.html').as_uri()+'#station/07-02',w,h)
    def snap(name):
        assert not errors,errors
        wide=p.evaluate("""()=>[...document.querySelectorAll('.wsSheet,.wsSheetBody,.wmGallery,.wmTransport,.wmMovie,.wsCanvas,.wsTask,.wsHead,.wsInspector')].filter(e=>e.scrollWidth>e.clientWidth+3).map(e=>[e.className,e.scrollWidth,e.clientWidth])""")
        if OUT:
            p.mouse.move(0,0)
            p.screenshot(path=Path(OUT)/f'{w}-station-{name}.png',animations='disabled')
        assert not wide,wide
    def sel(k):
        return f'#workSuite [data-ws="{k}"]'
    def click(k):
        p.locator(sel(k)).last.click()
    def work(id,b=0):
        p.evaluate("a=>StationDesk.show('work',...a)",[id,b])
    p.wait_for_function("mediaState==='ready'")
    click('variants')
    p.wait_for_selector(sel('pack')+':enabled')
    assert p.locator('.wmGallery canvas').count()==4
    p.locator('.wmGallery input').nth(2).uncheck()
    snap('gallery')
    with p.expect_download(timeout=25000) as pending:click('pack')
    with zipfile.ZipFile(pending.value.path()) as z:
        assert not z.testzip() and len(z.namelist())==4
        recipe=json.loads(z.read('YW01-recipes.json'))
        assert [r['caption'] for r in recipe['items']]==['橱窗','商品页','近景']
        for r in recipe['items']:
            assert struct.unpack('>II',z.read(r['file'])[16:24])==(1080,[1080,1440,1920][r['input']['ratio']])
    click('assets:0')
    p.wait_for_selector(sel('pack')+':enabled')
    click('recipe:2')
    assert p.locator('[data-wfield=ratio]').input_value()=='2'
    click('undo')
    assert p.locator('[data-wfield=ratio]').input_value()=='1'
    for id in ['07-04','07-06','07-09']:
        work(id)
        click('variants')
        click('assets:2')
        click('assets:1')
        p.wait_for_selector(sel('pack')+':enabled')
        # Screen density only affects previews, never the PNG or its framing.
        assert p.evaluate("""()=>[...document.querySelectorAll('.wmGallery canvas')].every(c=>
            c.width>=360&&c.width<=540&&c.height*3===c.width*4&&
            c.getContext('2d').getImageData(c.width/2,c.height/2,1,1).data[3]>0)""")
        with p.expect_download(timeout=25000) as pending:click('pack')
        with zipfile.ZipFile(pending.value.path()) as z:
            assert not z.testzip()
            assets=json.loads(z.read('YW01-recipes.json'))['items']
            assert len(assets)==3
            for r in assets:
                assert struct.unpack('>II',z.read(r['file'])[16:24])==(1080,1440)
        click('dismiss')
    work('07-01',1)
    assert p.is_disabled(sel('movie'))
    work('07-07')
    click('movie')
    click('format:0')
    p.wait_for_selector(sel('webm')+':enabled')
    assert p.locator('.wmCuts button').count()==5
    click('shot:2')
    p.fill('.wmCaption input','100% 防水')
    click('keep-cut')
    assert '未核实' in p.inner_text('.wmStatus')
    p.fill('.wmCaption input','三副同色盘扣，沿门襟排列')
    p.locator('.wmCaption input').blur()
    snap('movie')
    click('keep-cut')
    click('submit')
    p.evaluate("Studio.shots[2].caption='已另行修改工作台'")
    click('movie')
    assert not p.locator('.wmCaption').count()
    p.wait_for_selector(sel('webm')+':enabled')
    srt=download(p,sel('subtitles'),'.srt')
    assert '00:00:03,000 --> 00:00:07,000\n三副同色盘扣，沿门襟排列' in srt,srt
    click('play')
    p.wait_for_function("document.querySelector('.wmTransport input').valueAsNumber>.2")
    click('play')
    click('dismiss')
    work('07-01')
    click('movie')
    click('format:1')
    p.wait_for_selector(sel('webm')+':enabled')
    click('webm')
    click('webm')
    p.wait_for_function("document.querySelector('.wmStatus').textContent.includes('已停止')")
    click('dismiss')
    work('02-07')
    click('movie')
    click('format:0')
    p.wait_for_selector(sel('webm')+':enabled')
    if w>800:
        with p.expect_download(timeout=40000) as pending:click('webm')
        file=pending.value
        raw=file.path().read_bytes()
        assert raw[:4]==bytes.fromhex("1a45dfa3") and len(raw)>10000
        if OUT:file.save_as(Path(OUT)/'YW01-cut.webm')
        result=p.evaluate("""async data=>{
           const v=document.createElement('video')
           v.muted=true
           v.src='data:video/webm;base64,'+data
           await v.play()
           const info=[v.videoWidth,v.videoHeight,v.webkitAudioDecodedByteCount]
           v.pause()
           return info
        }""",base64.b64encode(raw).decode('ascii'))
        assert result[:2]==[720,1280] and not result[-1],result
        print('WebM verified',len(raw),result)
    click('dismiss')
    assert not errors,errors
    print(w,'OK gallery selection, PNG+JSON ZIP, recipe undo, timed captions, snapshot, cancellation')
    p.close()


if __name__=='__main__':
    with sync_playwright() as pw:
        b=pw.chromium.launch(channel='chrome')
        for w,h in [(1440,900),(375,812)]:
            drill(b,w,h)
        b.close()
