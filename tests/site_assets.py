"""Check the shipped bytes, independently of the generator's source list."""
import base64
import hashlib
import mmap
from pathlib import Path
import re


ROOT = Path(__file__).resolve().parents[1]
PUBLIC = ROOT / 'docs'
WEB = ROOT / 'local-runtime/prototype'


def check_web():
    html = (WEB / 'index.html').read_text('utf8')
    versioned = re.findall(r'([\w-]+\.(?:css|js))\?v=([a-f0-9]+)', html)
    # A preload and the real request must point to exactly the same bytes.
    assert {n for n, _ in versioned} == {
        'presentation.js', 'experience.js', 'workroom.js', 'site.css', 'workroom.css'}
    for name, version in versioned:
        assert hashlib.sha256((WEB / name).read_bytes()).hexdigest()[:14] == version, name
    initial = re.findall(r'<script [^>]*?src="([\w-]+\.js)\?', html)
    assert initial == ['presentation.js', 'experience.js']
    assert 'href="workroom.css' not in html
    assert 'data-office-css="workroom.css?v=' in html
    assert 'data-workroom="workroom.js?v=' in html
    assert 'data:image/webp;base64,' not in html


def check_public():
    html = (PUBLIC / 'index.html').read_text('utf8')
    versioned = re.findall(r'([\w-]+\.(?:css|js))\?v=([a-f0-9]+)', html)
    assert {name for name,_ in versioned} == {'presentation.js','experience.js','site.css'}
    for name, version in versioned:
        assert hashlib.sha256((PUBLIC / name).read_bytes()).hexdigest()[:14] == version, name
    expected = {'.nojekyll','index.html', 'presentation.js','experience.js','site.css'}
    photos = {s + '.webp' for s in ('factory','model','sheet','scenes','studio','rooms','stage')}
    assert {p.name for p in PUBLIC.iterdir()} == expected | photos
    for name in photos:
        assert (PUBLIC / name).read_bytes() == (WEB / name).read_bytes()
    for name in expected:
        data = (PUBLIC / name).read_text('utf8')
        for marker in ('OfficeUI', 'OfficeBook', 'mngata.workroom', 'officeDoor', 'workroom.js',
                       'workroom.css', 'data-office-open', 'data-run-open', 'api/session',
                       '/api/state', 'auth/login', 'auth/setup', 'sessionStorage', 'localStorage'):
            assert marker not in data, (name,marker)
    assert 'href="#staff"' in html and 'id="staff"' in html and 'id="brief"' in html
    assert (ROOT / 'index.html').read_text('utf8').replace('="docs/', '="') == html


def check_offline(entry):
    pattern = re.compile(rb'<script type="application/octet-stream" data-photo="(\w+)">')
    with (ROOT / entry).open('rb') as stream:
        with mmap.mmap(stream.fileno(), 0, access=mmap.ACCESS_READ) as html:
            assert html.find(b'data:image/webp;base64,') == -1
            assert not re.search(rb'<(?:link [^>]*?rel="stylesheet"|script [^>]*?src=)', html)
            assert (html.find(b'const OfficeUI=') >= 0) == ('经营版' in entry)
            found = []
            for item in pattern.finditer(html):
                name = item.group(1).decode() + '.webp'
                end = html.find(b'</script>', item.end())
                assert end > item.end()
                image = base64.b64decode(html[item.end():end], validate=True)
                assert image == (PUBLIC / name).read_bytes(), name
                found.append(name)
            assert sorted(found) == sorted(p.name for p in WEB.glob('*.webp'))
            assert len(found) == 7


if __name__ == '__main__':
    check_web()
    check_public()
    check_offline('曼加塔-经营版.html')
    check_offline('曼斯塔-官网.html')
    print('Isolated release roots, bundle versions and both offline editions verified.')
