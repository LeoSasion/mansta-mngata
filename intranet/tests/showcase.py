"""Anonymous site -> employee login -> synthetic simulator. Temporary trial only."""
import secrets
import sys
from urllib.parse import urlsplit

from playwright.sync_api import sync_playwright

from browser_trial import isolated_service


def exercise(browser, origin, width):
    mobile = width <= 740
    ctx = browser.new_context(viewport={"width": width, "height": 844 if mobile else 900},
                              is_mobile=mobile, has_touch=mobile, reduced_motion="reduce")
    page = ctx.new_page()
    errors, paths, external = [], [], []
    page.set_default_timeout(20000)
    page.on("pageerror", lambda exc: errors.append(str(exc)[:240]))
    page.on("console", lambda msg: errors.append(msg.text[:240]) if msg.type == 'error' else None)
    page.on("request", lambda req: paths.append(urlsplit(req.url).path))

    def only_local(route):
        url = route.request.url
        if url.startswith((origin, 'data:', 'blob:')):
            route.continue_()
        else:
            external.append(urlsplit(url).hostname)
            route.abort()

    ctx.route('**/*', only_local)
    try:
        guest = origin + 'showcase/'
        for name in ('workroom.js', 'workroom.css', 'office-ui.js', 'app.js', 'business.sqlite3'):
            assert ctx.request.get(guest + name).status == 404, name
        assert ctx.request.get(origin + 'api/state').status == 401
        assert ctx.request.get(origin + 'prototype/', max_redirects=0).status == 302
        for name in ('presentation.js','experience.js','workroom.js','workroom.css','factory.webp'):
            r = ctx.request.get(origin + 'prototype/' + name)
            assert r.status == 401 and 'no-store' in r.headers['cache-control'], name
        page.goto(guest)
        page.locator('#options button').first.wait_for(state="attached")
        assert not any(p.startswith(('/api/', '/ui/', '/prototype/')) for p in paths), paths
        assert page.locator('.employee').get_attribute('href') == '/'
        assert page.locator('form#auth, #workroom, #shell').count() == 0
        page.locator('[data-employee]').click()
        page.locator('#auth input[name=username]').wait_for()
        assert not page.locator('#shell').count()
        page.locator('.gate .viewSite').click()
        page.locator('.employee').click()
        page.locator('#auth').wait_for()
        setup = page.locator('#auth [name=confirm]').count()
        # Only synthetic accounts are created in this disposable trial directory.
        name, password = "synthetic-guest", account_password
        for field, value in [('username',name),('password',password)] + ([('confirm',password)] if setup else []):
            page.locator('#auth [name='+field+']').fill(value)
        page.locator('#auth button').click()
        page.locator('#shell .avatar').wait_for(timeout=60000)
        page.locator('.trialBanner').wait_for()
        assert (ctx.request.get(origin+'api/session').json())['prototype']
        assert ctx.request.get(origin+'prototype/not-public.py').status == 404
        page.locator('#shell .avatar').click()
        page.locator('#dialog a[href="/showcase/"]').click()
        page.wait_for_selector('#home.inShot')
        assert not page.locator('#shell,#workroom,#auth').count()
        assert name not in page.locator('body').inner_text()
        page.locator('.employee').click()
        page.locator('#shell .avatar').click()
        page.locator('#dialog [href*="prototype/"]').click()
        page.wait_for_selector('#workroom[open] .ofMain .ofCanvas',timeout=40000)
        assert page.locator('html[data-training]').count() == 1
        page.locator('[data-of=leave]').click()
        page.locator('#shell .avatar').click()
        page.locator('[data-act=logout]').click()
        page.wait_for_selector('#auth input[name=username]')
        assert ctx.request.get(origin+'api/state').status == 401
        assert ctx.request.get(origin+'prototype/workroom.js').status == 401
        page.goto(origin+'prototype/')
        page.locator('#auth input[name=username]').wait_for()
        assert page.url == origin+'#prototype'
        # A stored simulator bookmark must pass through sign-in again.
        page.locator('#auth [name=username]').fill(name)
        page.locator('#auth [name=password]').fill(password)
        page.locator('#auth button').click()
        page.wait_for_selector('#workroom[open] .ofMain .ofCanvas',timeout=40000)
        assert page.url.startswith(origin+'prototype/')
        page.locator('[data-of=leave]').click()
        page.locator('#shell .avatar').click()
        page.locator('[data-act=logout]').click()
        page.wait_for_selector('#auth input[name=username]')
        assert ctx.request.get(origin+'prototype/experience.js').status==401
        assert not errors and not external, (errors[:3],external)
        print(width, "Visitor -> trial sign-in -> private simulation -> workbench -> logout verified.", flush=True)
    finally:
        ctx.close()


if __name__ == '__main__':
    account_password = secrets.token_urlsafe(23)
    with isolated_service() as origin, sync_playwright() as pw:
        browser = pw.chromium.launch(channel="chrome")
        try:
            for width in (sys.argv[1:] or (1440, 390)):
                exercise(browser, origin, int(width))
        finally:
            browser.close()
