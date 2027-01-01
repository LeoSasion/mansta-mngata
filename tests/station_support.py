"""Rehearse service conversations without a live customer or outbound channel."""
from pathlib import Path
import os
from details import ROOT, sync_playwright, visit, download


def check(browser,w,h):
    p,errors=visit(browser,(ROOT/'曼加塔-经营版.html').as_uri()+'#station/09-07/B',w,h)
    p.set_default_timeout(5100)
    def sel(k):
        return f'#workSuite [data-ws="{k}"]'
    def shot(name):
        if out:=os.getenv('PILOT_SHOTS'):
            p.mouse.move(0,0)
            p.screenshot(path=Path(out)/f'{w}-support-{name}.png',animations='disabled')
    def press(k):
        try:
            p.locator(sel(k)).last.click()
            assert not errors, errors
        except Exception:
            print('Failed', k, errors, p.inner_text('#workSuite')[-320:])
            shot('failed')
            raise
    press('support')
    press('wc-ask')
    shot('evidence')
    press('wc-proof')
    full=p.input_value('[data-wc-text]')
    press('wc-short')
    assert '13 厘米' in p.input_value('[data-wc-text]')!=full
    press('wc-hint')
    assert p.input_value('[data-wc-text]')==full
    p.fill('[data-wc-text]','这件一定合适')
    press('wc-reply')
    assert '承诺' in p.inner_text('.wcError')
    press('wc-hint')
    press('wc-reply')
    assert '14 厘米' in p.inner_text('.wcDialog')
    shot('follow')
    press('wc-finish')
    press('wc-save')
    assert p.input_value('[data-wfield=proof]')=='0'
    trial=p.input_value('[data-art=copy]')
    assert '13 厘米' in trial and '试穿再定码' in trial
    p.fill('[data-art=copy]','保证能退')
    assert p.is_visible(sel('fix'))
    press('adopt')
    assert trial==p.input_value('[data-art=copy]')
    press('undo')
    assert p.input_value('[data-art=copy]')=='保证能退'
    press('undo')
    assert p.input_value('[data-art=copy]')==trial
    press('undo')
    assert p.input_value('[data-wfield=proof]')=='1'
    press('support')
    press('wc-human')
    press('wc-save')
    assert '人工' in p.inner_text('.wcError')
    p.fill('[data-wc-text]','请核对顾客选择的尺码')
    press('wc-save')
    assert '2 小时' in p.inner_text('.wsAction')
    press('fix')
    assert '11:00' in p.inner_text('.wsAction') or '待补正' in p.inner_text('.wsAction')
    press('support')
    press('wc-reset')
    press('wc-ask')
    press('wc-proof')
    press('wc-reply')
    press('wc-finish')
    press('wc-save')
    press('resubmit')
    press('approve')
    press('preflight')
    assert '追问' in p.inner_text('.wsSheet[open]') and '14 厘米' in p.inner_text('.wsSheet[open]')
    press('run')
    file=download(p,sel('record'),'.txt')
    assert '14 厘米' in file and '核对顾客' in file
    press('dismiss')
    press('support')
    assert not p.locator(sel('wc-save')).count()
    press('wc-close')
    press('demo-back')
    press('confirm-demo')
    p.wait_for_selector('.chatReviewed')
    p.wait_for_function("Math.abs(document.querySelector('#bench').getBoundingClientRect().y)<150")
    assert '14 厘米' in p.inner_text('.chatTurns') and '会窄一些' in p.inner_text('.chatTurns')
    assert '13 ± 0.3' in p.inner_text('.chatProofBody')
    assert p.locator('.chatTurns > div').count()==4
    p.click('.chatProof .cta')
    assert '已采用' in p.inner_text('.chatStatus')
    p.click('.chatProof .cta')
    assert '待客服采用' in p.inner_text('.chatStatus')
    p.evaluate("Studio.preview()")
    p.locator('#bench').evaluate("e=>e.scrollIntoView({behavior:'instant',block:'start'})")
    shot('review')
    p.click('#bench [data-ws-from=handover]')
    assert not p.evaluate('Studio.chat.review')
    assert '09-07' in p.inner_text('.wsTaskName')
    p.reload()
    p.evaluate("StationDesk.show('inbox')")
    press('doc:1')
    press('support')
    assert '14 厘米' in p.inner_text('.wcDialog')
    press('wc-close')
    # All ticket scripts support both initial evidence states.
    bad=p.evaluate("""()=>{
      const ids=[...StationBook.all.values()].filter(t=>t.kind==='ticket').map(t=>t.id)
      const bad=[]
      if(ids.length!==15||ids.some(id=>!StationSupport.rows[id]||!StationVisual.questions[id]))bad.push('missing script')
      const root=document.getElementById('workSuite')
      function click(k){root.querySelector('[data-ws="'+k+'"]').click()}
      for(const id of ids)for(const b of [0,1]){
        StationDesk.show('work',id,b)
        click('generate')
        const alt=root.querySelector('[data-art=copy]').value
        if(!alt||StationBook.riskyReply(alt)||StationSupport.preview(id,{proof:b},{})===alt||b&&!/[？?]$/.test(alt))bad.push([id,'short',alt])
        click('undo')
        for(const key of ['support','wc-ask','wc-proof','wc-short','wc-hint','wc-reply','wc-finish','wc-save']){
          const q=root.querySelector('[data-ws="'+key+'"]')
          if(!q){bad.push([id,b,key,root.querySelector('.wcError')?.textContent]);break}
          q.click()
          for(const el of root.querySelectorAll('.wcShell,.wcDialog,.wcControl,.wsSheet[open],.wsSheetBody,.wvTalk,.wsAction')){
            if(el.offsetWidth&&el.scrollWidth>el.clientWidth+3)bad.push([id,key,el.className,el.scrollWidth,el.clientWidth])
          }
        }
        if(!root.querySelector('[data-ws="submit"]'))bad.push([id,'blocked',root.querySelector('#wsResult')?.textContent])
      }
      return bad
    }""")
    assert not bad,bad[:4]
    assert not errors,errors
    # An unrelated query must never inherit the handwash answer from the first preset.
    press('close')
    p.locator('#apps button').nth(1).click()
    q='袖口 <b>XL</b> 宽度是多少？'
    p.fill('.askBox input',q)
    p.press('.askBox input','Enter')
    assert p.evaluate('Studio.chat.index')==-1
    p.click('.wsBenchLink')
    if p.is_visible(sel('take-snapshot')):press('take-snapshot')
    assert q in p.inner_text('.wvTalk')
    assert '手洗' not in p.inner_text('.wvTalk')
    assert p.is_visible(sel('fix'))
    press('support')
    press('wc-ask')
    press('wc-proof')
    assert '登记' in p.input_value('[data-wc-text]')
    press('wc-reply')
    press('wc-finish')
    press('wc-save')
    press('submit')
    press('approve')
    if p.is_visible(sel('second')):press('second')
    press('preflight')
    press('run')
    press('demo-back')
    press('confirm-demo')
    p.wait_for_selector('.chatReviewed')
    assert q in p.inner_text('.chatTurns') and '手洗' not in p.inner_text('.chatTurns')
    assert not p.locator('.visitor b').count()
    p.click('[data-return-chat]')
    assert not p.locator('[data-ws-from=handover]').count()
    assert p.evaluate('Studio.chat.custom')==q
    for index,id in [(6,'09-08'),(2,'14-14')]:
        p.locator('.chatQueue button').nth(index).click()
        p.click('.wsBenchLink')
        if p.is_visible(sel('take-snapshot')):press('take-snapshot')
        assert id in p.inner_text('.wsTaskName')
        press('support')
        press('wc-ask')
        press('wc-proof')
        assert ('售后' if index==6 else '防雨') in p.input_value('[data-wc-text]')
        press('dismiss')
        press('close')
    assert not errors,errors
    p.close()
    print('OK',w,'15 service scripts x 2 sources, handover, unsupported promise, transcript and reentry',flush=True)


if __name__=='__main__':
    with sync_playwright() as pw:
        b=pw.chromium.launch(channel='chrome')
        for size in [(1440,900),(375,812),(320,740)]:
            check(b,*size)
        b.close()
