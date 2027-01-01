"""Package a local reader or a rebuildable copy of the front end.

Explicit inputs only. No notebooks, service data, credentials, Git worktree
metadata, screen captures outside the guide or previous archives are copied.
"""
import argparse
import hashlib
import json
import re
import sys
from pathlib import Path
from zipfile import ZIP_DEFLATED, ZIP_STORED, ZipFile

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))
import build_site as site

LOCAL = ROOT / 'local-runtime'
GUIDE = Path('tools/全链路实操导览.html')
ENTRY = '曼加塔-经营版.html'
IMAGES = GUIDE.parent / 'guide-images'
NOTES = GUIDE.parent / '全链路演练说明.md'


def capture_inputs(guide, directory=ROOT / IMAGES):
    tables = json.loads(guide.split('const routes=', 1)[1].split('\nconst chapters=', 1)[0])
    keys = [key for row in tables for key, _ in row[3]]
    if len(tables) != 20 or len(keys) != 57 or len(set(keys)) != len(keys):
        raise ValueError('Incomplete or duplicate examples')
    for key in keys:
        if not re.fullmatch('[a-z]+-[a-z]+', key):
            raise ValueError(key)
        for width, height in [(1440, 900), (390, 844)]:
            name = key.replace('-', f'-{width}-') + '.png'
            file = directory / name
            if file.is_symlink() or not file.is_file():
                raise ValueError(f'Missing or linked guide image: {name}')
            with file.open('rb') as stream:
                head = stream.read(24)
            if (head[:8] != b'\x89PNG\r\n\x1a\n' or
                    int.from_bytes(head[16:20], 'big') != width or
                    int.from_bytes(head[20:24], 'big') != height):
                raise ValueError(name)
            yield name, file


def sources():
    page = site.layout(site.read('曼加塔公司简介.md'))
    files = {'layout.html', 'demo.html', 'swim.html', '曼加塔公司简介.md', 'build_site.py',
             'front.html', *site.FRONT_STYLES, *site.FRONT_SCRIPTS, *site.FRONT_STORIES,
             'offline-photos.js', 'README.md', 'tools/capped.py', 'tools/prepare-webp.cjs',
             'tools/measure_page.py', 'tools/visitor_facts.cjs', 'tools/bundle_enterprise.py', GUIDE.as_posix()}
    for name in site.SCRIPTS.findall(page) + site.STYLES.findall(page):
        if not re.fullmatch(r'[\w-]+\.(js|css)', name):
            raise ValueError('Unexpected source ' + name)
        if name != 'practice-data.js':
            files.add(name)
    for name in site.PHOTOS:
        files.add(name + '.png')
        files.add('docs/' + name + '.webp')
    for file in (ROOT / 'tests').iterdir():
        if file.stem in {'checkdeck','continuity','rhythmcheck','swimcheck','takeover','treecheck'}:
            continue
        if file.is_file() and file.suffix in {'.py', '.cjs'}:
            files.add(file.relative_to(ROOT).as_posix())
    for name in sorted(files):
        yield name, ROOT / name


def package(kind):
    text = site.read(GUIDE)
    shots = list(capture_inputs(text))
    if kind == 'offline':
        alt = text.replace('../' + ENTRY, ENTRY).replace(IMAGES.name + '/', '操作示例/')
        if '../' in alt or '操作示例/' not in alt:
            raise ValueError('Guide path mismatch')
        yield '先看导览.html', alt.encode('utf-8')
        yield ENTRY, ROOT / ENTRY
        yield '说明与验收.md', ROOT / NOTES
        for name, path in shots:
            yield '操作示例/' + name, path
    else:
        yield '重建说明.txt', (
            '曼斯塔 × MNGATA　经营原型前端源码\n\n'
            '请先完整解压，使用 Windows 64 位 Python 3.11 或更高版本和 psutil。\n'
            '在此目录依次执行以下两条命令。\n\n'
            'python tools/capped.py python -X utf8 build_site.py\n'
            'python tools/capped.py python -X utf8 build_site.py --check\n\n'
            '然后打开 tools/全链路实操导览.html 或 曼加塔-经营版.html。\n'
            'docs 目录是网页构建结果，仅供本地核对。未包含内网服务、凭据、数据库和历史交付包。\n'
            '脚本已附，源素材是当前 PNG 与已转换的 WebP。首次重建无需安装 Node.js。\n'
        ).encode('utf-8-sig')
        yield from sources()
        for name, path in shots:
            yield (IMAGES / name).as_posix(), path
        yield NOTES.as_posix(), ROOT / NOTES


def verify(path, entries, restore):
    with ZipFile(path, 'r') as archive:
        if len(set(archive.namelist())) != len(entries) or archive.namelist() != [name for name, _ in entries]:
            raise ValueError('Unlisted or missing entries')
        if restore:
            restore.mkdir(parents=True, exist_ok=False)
        for name, value in entries:
            expected = value if isinstance(value, bytes) else value.read_bytes()
            actual = archive.read(name)
            if actual != expected:
                raise ValueError('Mismatched contents for ' + name)
            if restore:
                target = restore / name
                if not target.resolve().is_relative_to(restore.resolve()):
                    raise ValueError(name)
                target.parent.mkdir(parents=True, exist_ok=True)
                with target.open('xb') as out:
                    out.write(actual)
                if target.read_bytes() != actual:
                    raise ValueError('Incomplete extraction for ' + name)
    with path.open('rb') as src:
        digest = hashlib.file_digest(src, 'sha256').hexdigest()
    receipt = path.with_suffix('.zip.sha256')
    line = digest + '  ' + path.name + '\n'
    if not receipt.exists():
        with receipt.open('x', encoding='utf-8', newline='\n') as out:
            out.write(line)
    elif receipt.read_text('utf-8') != line:
        raise ValueError('Archive checksum mismatch')
    print(path.name, len(entries), 'files verified', path.stat().st_size, 'bytes', digest)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('stamp', help='YYYYMMDD or YYYYMMDD-r2')
    parser.add_argument('--source', action='store_true')
    parser.add_argument('--verify', action='store_true', help='check a previous release against the working tree')
    parser.add_argument('--restore', action='store_true', help='also restore to a new verification directory')
    parser.add_argument('--refresh-guide', action='store_true', help='refresh the 114 named guide images from the synthetic examples before packaging')
    args = parser.parse_args()
    if not re.fullmatch(r'[0-9]{8}(-r[0-9]+)?', args.stamp):
        parser.error('Invalid archive suffix')
    site.build(check=True)
    kind = 'source' if args.source else 'offline'
    label = '前端源码' if args.source else '原型'
    path = LOCAL / f'曼斯塔-全链路经营{label}-{args.stamp}.zip'
    if args.refresh_guide:
        if args.verify or path.exists():
            parser.error('Use a new package name when refreshing guide images.')
        # Check both manifests before replacing any curated image.
        guide = site.read(GUIDE)
        captures = dict(capture_inputs(guide, LOCAL / '全链路验收'))
        targets = dict(capture_inputs(guide))
        for name, dest in targets.items():
            dest.write_bytes(captures[name].read_bytes())
    entries = list(package(kind))
    for name, value in entries:
        if not isinstance(value, bytes) and (not value.resolve().is_relative_to(ROOT) or not value.is_file()):
            raise ValueError(name)
    if not args.verify:
        with ZipFile(path, mode='x', compression=ZIP_DEFLATED, compresslevel=5) as archive:
            for name, value in entries:
                if isinstance(value, bytes):
                    archive.writestr(name, value)
                else:
                    method = ZIP_STORED if value.suffix in {'.webp', '.png'} else ZIP_DEFLATED
                    archive.write(value, name, compress_type=method)
    verify(path, entries, path.with_suffix('') if args.restore else None)


if __name__ == '__main__':
    main()
