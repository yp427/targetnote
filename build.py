"""Builds the single-page app: everything in src/ becomes one index.html, written to dist/ (tests) and docs/ (GitHub Pages)."""
import os
import re
import shutil
from glob import glob

# Script files in load order. Each file may use what the files above it set up. A new file must be added here.
SCRIPTS = '''
core/theory core/store
songs/song-library songs/stock-songs
audio/mic audio/speaker audio/latency
band/band band/band-options audio/guitar-samples audio/fret-sound
band/song-bars band/keys-phrasing band/rock band/meters band/arpeggios
audio/splash-sound
pathway/steps practice/session practice/landings pathway/stats
ui/drawing ui/kit ui/band-options-sheet ui/home-staff ui/home-icons ui/repeat-picker ui/count-in
app/app
songs/chart-drawing songs/song-player songs/song-screens songs/forum-browser songs/chart-pdf songs/song-picker
app/now-playing app/speaker-test
'''.split()

OUTPUTS = ('dist', 'docs')


def read(path):
    with open(path, encoding='utf-8') as f:
        return f.read()


def write(path, text):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    with open(path, 'w', encoding='utf-8') as f:
        f.write(text)


def join_scripts():
    listed = {f'src/{name}.js' for name in SCRIPTS}
    found = {f.replace(os.sep, '/') for f in glob('src/*/*.js')} - set(INLINE_SCRIPTS.values())
    if listed != found:
        raise SystemExit(f'SCRIPTS in build.py is out of step with src/: {sorted(listed ^ found)}')
    return ''.join(read(f'src/{name}.js') + '\n' for name in SCRIPTS)


def path_bounds(d):
    """The box around the end points of an SVG path made of absolute M, L, C, H and V commands."""
    xs, ys, x, y, command, pending = [], [], 0.0, 0.0, 'M', []
    for token in re.findall(r'[A-Za-z]|-?\d*\.?\d+(?:e-?\d+)?', d):
        if token.isalpha():
            command, pending = token, []
            continue
        pending.append(float(token))
        if command == 'H':
            x = pending.pop()
        elif command == 'V':
            y = pending.pop()
        elif len(pending) == 2:
            x, y = pending
            pending = []
        else:
            continue
        xs.append(x)
        ys.append(y)
    return min(xs), min(ys), max(xs), max(ys)


def splash_svgs(lockup):
    """Split the header lockup into the pick mark and the wordmark, each cropped to its own box, for the stacked splash."""
    svgs = []
    for d in re.findall(r'<path[^>]*?d="([^"]+)"', lockup):
        x0, y0, x1, y1 = path_bounds(d)
        box = f'{x0 - 2:.0f} {y0 - 2:.0f} {x1 - x0 + 4:.0f} {y1 - y0 + 4:.0f}'
        svgs.append(f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="{box}" fill="#fff" aria-hidden="true"><path d="{d}"/></svg>')
    return svgs


INLINE_SCRIPTS = {}


def build_page(js):
    lockup = read('icons/header.svg')
    mark, wordmark = splash_svgs(lockup)
    parts = {
        '<!--BRAND-->': lockup,
        '<!--SPLASH-MARK-->': mark,
        '<!--SPLASH-WORD-->': wordmark,
        '/*CSS*/': read('src/shell/style.css'),
        '/*JS*/': js.replace('</script>', '<\\/script>'),
    }
    page = read('src/shell/template.html')
    for placeholder, content in parts.items():
        page = page.replace(placeholder, content)
    return page


def copy_assets(out):
    """Files served beside index.html."""
    files = ['sw.js', 'manifest.webmanifest', 'assets/splash.mp3', 'assets/guitar.mp3']
    files += [f for f in glob('icons/*') if f.endswith(('.png', '.svg'))]
    for f in files:
        shutil.copy(f, out)
    os.makedirs(f'{out}/fonts', exist_ok=True)
    for f in glob('assets/fonts/*'):
        shutil.copy(f, f'{out}/fonts')


js = join_scripts()
page = build_page(js)
for out in OUTPUTS:
    write(f'{out}/index.html', page)
    copy_assets(out)
write('dist/bundle.js', js)
print(f'built {len(page) // 1024} KB')
