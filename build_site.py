"""Build the visitor site and a separate local-only training prototype.

Visitor inputs are allowlisted below. Employee scripts are ordered by
layout.html. Use --public-only to skip the employee application altogether.
Use --check to detect a stale build without changing the workspace.
"""
import argparse
import base64
import hashlib
import html
from pathlib import Path
import json
import re
from tempfile import TemporaryDirectory

ROOT = Path(__file__).resolve().parent
PHOTOS = ('factory', 'scenes', 'studio', 'stage', 'sheet', 'model', 'rooms')
PRIVATE = 'local-runtime/prototype'
FRONT_STYLES = ('front.css', 'exhibits.css', 'business-maps.css', 'front-small.css', 'samples.css')
FRONT_SCRIPTS = ('weave.js', 'front.js')
FRONT_STORIES = ('visitor-facts.js', 'visitor-planning.js', 'public-stories.js', 'launch-network.js', 'launch-demo.js', 'visitor-lessons.js', 'business-maps.js', 'samples.js', 'exhibits.js')
PUBLIC_FILES = {'index.html', '.nojekyll', 'presentation.js', 'experience.js', 'site.css',
                *(name + '.webp' for name in PHOTOS)}
STYLES = re.compile(r'<link rel="stylesheet" href="(.*?)">')
SCRIPTS = re.compile(r'<script src="(.*?)"></script>')


def read(name):
    return (ROOT / name).read_text(encoding='utf-8-sig')


def formatted(text):
    text = re.sub(r'\*\*(.*?)\*\*', r'<b>\1</b>', html.escape(text))
    return re.sub(r'\[(.*?)\]\((.*?)\)', r'<a href="\2" target="_blank" rel="noopener">\1</a>', text)


def cells(line):
    return [value.strip() for value in line.strip('|').split('|')]


def table(markdown, title):
    block = re.search(r'(?:^\|.*\n)+', markdown[markdown.index(title):], re.M)
    if not block:
        raise ValueError(f'No table for {title}')
    return [cells(line) for line in block[0].strip().splitlines()[2:]]


def practice_data(markdown):
    rows = table(markdown, '### 23 门岗位进阶课')
    titles = ['工具 · 一线办公人员', '运营 · 商品、运营与客服', '设计 · 视觉与短视频']
    values = {'courseColumns': [[name] + [row[i+1] for row in rows] for i, name in enumerate(titles)]}
    for key, title, count in [('workflows', '### 六个工作流', 6),
                              ('tasks', '### AI 工作台', 5),
                              ('departments', '### 按部门', 18)]:
        values[key] = table(markdown, title)
        if len(values[key]) != count:
            raise ValueError(f'{title} needs {count} rows')
    return ''.join(f'const {key}={json.dumps(data, ensure_ascii=False)}\n' for key, data in values.items())


def library(markdown, title, start, end=None):
    raw = markdown[markdown.index(start):markdown.index(end) if end else None].strip()
    output = [f'<details><summary>{title}</summary>']
    for para in raw.split('\n\n'):
        if para.startswith('|'):
            rows = [[formatted(v) for v in cells(line)] for line in para.splitlines()]
            heads = ''.join(f'<th>{h}</th>' for h in rows[0])
            output.append(f'<table><thead><tr>{heads}</tr></thead><tbody>')
            for row in rows[2:]:
                body = ''.join(f'<td data-label="{h}">{x}</td>' for h, x in zip(rows[0], row))
                output.append(f'<tr>{body}</tr>')
            output.append('</tbody></table>')
        elif para.startswith('#'):
            output.append('<h3>' + formatted(para.lstrip('# ')) + '</h3>')
        elif para != '---':
            output.append('<p>' + formatted(para).replace('\n', '<br>') + '</p>')
    return ''.join(output) + '</details>'


def layout(markdown):
    resources = ''.join([
        '<div class="library">',
        library(markdown, '一日通识课', '### 一日通识课', '### 23 门岗位进阶课'),
        library(markdown, '三项实训 · 改款、视觉制作与客服', '### 实训一', '## 附录 B'),
        '</div><div class="library light">',
        library(markdown, '一款外套的跨部门交接清单', '| 环节 | 团队', '## 二、'),
        library(markdown, '合作交付物、团队与项目记录', '| 企业需求', '## 三、'),
        library(markdown, '试点验收 · 成本、速度和质量', '**先选一项任务', '## 四、'),
        library(markdown, '系统接入、权限和执行回查', '以下是建议的实施架构', '## 五、'),
        library(markdown, '商品图、详情页与短视频审核', '### 商品图怎样', '## 附录 A'),
        library(markdown, '技术选型参考', '以下为 2026'),
        '</div>',
    ])
    demo = read('demo.html').replace('id="resources"></div>', f'id="resources">{resources}</div>')
    return read('layout.html').replace('<!--swim-->', read('swim.html')).replace('<!--demo-->', demo)


def references(text):
    # One variable per photo for CSS and the same URL for export canvases.
    for name in PHOTOS:
        text = text.replace(f'url({name}.png)', f'var(--photo-{name},none)')
    return text


def styles(names):
    if not names or names[-1] != 'office.css':
        raise ValueError('Load office.css last')
    css = references('\n'.join(read(name) for name in names[:-1]))
    # Suppress image requests for distant chapters, including future slides.
    scope = ''.join(f'--photo-{name}:none;' for name in PHOTOS)
    css += '''
:is(main>section:not(#home,#auto),#mapBody>*,footer):not(.inShot):not([data-near]){''' + scope + '''}
#home:not([data-scene]) .frame{--photo-scenes:none}
#home:not([data-studio]) .frame{--photo-studio:none}
'''
    return css, references(read('office.css'))


def web_files(shell, css, office_css, sources):
    # Keep the local simulator intact, outside the static site's publish root.
    output = {f'{PRIVATE}/{n}.webp': [(ROOT / 'docs' / (n + '.webp')).read_bytes()] for n in PHOTOS}

    def bundle(name, text):
        data = text.encode('utf-8')
        output[f'{PRIVATE}/{name}'] = [data]
        return name + '?v=' + hashlib.sha256(data).hexdigest()[:14]

    def combine(names):
        return '\n;\n'.join(sources[name] for name in names) + '\n'

    office = [n for n in sources if n.startswith('office-') and n != 'office-entry.js']
    core = [n for n in sources if n not in office]
    # The early workflow setup must run before swimlane callbacks exist.
    split = core.index('swim.js')
    photos = ''.join(f'--photo-{n}:url({n}.webp);' for n in PHOTOS)
    theme = bundle('site.css', ':root{' + photos + '}\n' + css)
    intro = bundle('presentation.js', combine(core[:split]))
    experience = bundle('experience.js', combine(core[split:]))
    workroom = bundle('workroom.js', combine(office))
    workroom_theme = bundle('workroom.css', office_css)
    web = shell.replace('<!-- preload -->', f'''<script>
{{
 const preload=(href,as)=>{{
  const link=document.createElement('link')
  Object.assign(link,{{rel:'preload',fetchPriority:'high',href,as}})
  document.head.append(link)
 }}
 if(document.documentElement.hasAttribute('data-office-entry')){{
  preload('{workroom_theme}','style')
  preload('{workroom}','script')
 }}else preload('factory.webp','image')
}}
</script>''', 1)
    web = web.replace('<header>', f'''<link rel="stylesheet" href="{theme}">
<script defer src="{intro}"></script>
<script defer src="{experience}" data-workroom="{workroom}" data-office-css="{workroom_theme}"></script>
<header>''', 1)
    for name in PHOTOS:
        web = web.replace(f'data-src="{name}.png"', f'data-src="{name}.webp"')
    output[PRIVATE + '/index.html'] = [web.encode('utf8')]
    return output


def local_bytes(text):
    # The tracked local entries use CRLF, including on a Linux build host.
    return text.replace('\n', '\r\n').encode('utf8')


def embedded_photo(name):
    yield f'<script type="application/octet-stream" data-photo="{name}">'.encode('ascii')
    yield ROOT / 'docs' / (name + '.webp')
    yield b'</script>\r\n'


def public_files():
    # Deliberately allowlist the sources. The marketing page has no office
    # loader, binding to a live ledger, private account data or API client.
    extras = sorted(f.name for f in (ROOT / 'docs').iterdir() if f.name not in PUBLIC_FILES or f.is_symlink())
    if extras:
        raise ValueError('Unlisted public files, review before building: ' + ', '.join(extras))
    shell = read('front.html')
    css = references('\n'.join(read(name) for name in FRONT_STYLES))
    scripts = ['\n;\n'.join(read(n) for n in names) for names in (FRONT_SCRIPTS, FRONT_STORIES)]
    files = {'docs/.nojekyll': [b'']}

    def bundle(name, text):
        data = text.encode('utf-8')
        files['docs/' + name] = [data]
        return name + '?v=' + hashlib.sha256(data).hexdigest()[:14]

    photos = ''.join(f'--photo-{n}:url({n}.webp);' for n in PHOTOS)
    style = bundle('site.css', ':root{' + photos + '}\n' + css)
    boot = bundle('presentation.js', scripts[0])
    cases = bundle('experience.js', scripts[1])
    for prefix in ('', 'docs/'):
        head = (f'<link rel="preload" href="{prefix}factory.webp" as="image" fetchpriority="high">\n'
                f'  <link rel="stylesheet" href="{prefix}{style}">\n'
                f'  <script defer src="{prefix}{boot}"></script>\n'
                f'  <script defer src="{prefix}{cases}"></script>')
        page = shell.replace('<!-- front-assets -->', head).replace('<!-- front-scripts -->', '')
        files['index.html' if prefix else 'docs/index.html'] = [page.encode('utf-8')]

    top, rest = shell.split('<!-- front-assets -->')
    body, foot = rest.split('<!-- front-scripts -->')
    standalone = [local_bytes(top + '<style>' + css + '</style>\n'), *embedded_photo('factory'),
                  local_bytes('<script>' + read('offline-photos.js') + '</script>' + body)]
    for name in PHOTOS[1:]:
        standalone.extend(embedded_photo(name))
    standalone.append(local_bytes('<script>loadPhotos()</script>\n' + ''.join(
        '<script>' + script + '</script>\n' for script in scripts) + foot))
    files['曼斯塔-官网.html'] = standalone
    return files


def offline_parts(shell, css, office_css, sources):
    # Keep base64 payloads as byte chunks. Never copy them into a wide Python
    # string with the surrounding Chinese text, CSS and concatenated JS.
    for name in PHOTOS:
        shell = shell.replace(f'data-src="{name}.png"', '')
    top, rest = shell.split('<header>')
    body, bottom = rest.split('<!-- pictures -->')
    foot, tail = bottom.split('</html>')
    yield local_bytes(top + '<style>' + css + '\n' + office_css + '</style>\n')
    yield from embedded_photo('factory')
    yield local_bytes('<script>' + read('offline-photos.js') + '</script>\n<header>' + body)
    for name in PHOTOS[1:]:
        yield from embedded_photo(name)
    yield local_bytes('<script>loadPhotos()</script>' + foot)
    for text in sources.values():
        yield local_bytes('<script>' + text + '</script>\n')
    yield local_bytes('</html>' + tail)


def outputs():
    md = read('曼加塔公司简介.md')
    data = practice_data(md)
    page = layout(md)
    names = SCRIPTS.findall(page)
    if len(names) != len(set(names)):
        raise ValueError('Duplicate script in layout.html')
    sources = {n: data if n == 'practice-data.js' else read(n) for n in names}
    css, office_css = styles(STYLES.findall(page))
    shell = SCRIPTS.sub('', STYLES.sub('', references(page))).replace('\n\n', '\n')
    return {
        'practice-data.js': [local_bytes(data)],
        'prototype.html': [local_bytes(page)],
        **public_files(),
        **web_files(shell, css, office_css, sources),
        '曼加塔-经营版.html': list(offline_parts(shell, css, office_css, sources)),
    }


def encoded(parts):
    """Expand only the current WebP chunk, for both comparison and output."""
    for part in parts:
        if isinstance(part, bytes):
            yield part
            continue
        # Every chunk except the last must contain a multiple of three
        # bytes. This keeps padding at the end of each base64 payload.
        with part.open('rb') as photo:
            while chunk := photo.read(3 * 65536):
                yield base64.b64encode(chunk)


def matches(path, parts):
    if not path.is_file():
        return False
    with path.open('rb') as current:
        for chunk in encoded(parts):
            if current.read(len(chunk)) != chunk:
                return False
        return not current.read(1)


def build(check=False, public_only=False):
    files = public_files() if public_only else outputs()
    changes = [name for name, parts in files.items() if not matches(ROOT / name, parts)]
    if check and changes:
        raise SystemExit('Stale or missing: ' + ', '.join(changes))
    if changes:
        # Finish writing every changed file before replacing any existing
        # entry. In particular, never truncate an open offline demonstration.
        with TemporaryDirectory(dir=ROOT, prefix='.mngata-build-') as stage:
            for name in changes:
                path = Path(stage) / name
                path.parent.mkdir(parents=True, exist_ok=True)
                with path.open('xb') as stream:
                    stream.writelines(encoded(files[name]))
            # Publish the HTML reference to versioned bundles last.
            for name in sorted(changes, key=lambda n: n.endswith('index.html')):
                path = ROOT / name
                path.parent.mkdir(parents=True, exist_ok=True)
                (Path(stage) / name).replace(path)
    print(f'{len(files)} outputs checked, {len(changes)} updated.')


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--check', action='store_true', help='check generated files without rewriting them')
    parser.add_argument('--public-only', action='store_true', help='build the visitor site only')
    args = parser.parse_args()
    build(args.check, args.public_only)
