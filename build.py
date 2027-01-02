"""Builds the single-page app: everything in src/ becomes one index.html, written to dist/ (tests) and docs/ (GitHub Pages)."""
import hashlib
import os
import re
import shutil
from glob import glob

# Script files in load order. Each file may use what the files above it set up. A new file must be added here.
SCRIPTS = '''
core/util core/theory core/store
songs/chord-symbols songs/chart-format songs/play-order songs/chart-sharing songs/song-library songs/song-trial songs/stock-songs
audio/note-finder audio/mic-route audio/mic audio/speaker audio/latency audio/output audio/recorded-notes audio/drum-notes audio/recorded audio/recorded-hits
band/chords band/styles band/stage-styles band/lineup band/progressions band/ride-sample
band/band band/drum-voices band/drum-kit band/jazz-kit band/stage-kits band/latin-grooves band/latin-kit band/instruments band/drum-patterns band/bass-lines band/comping
band/band-options audio/guitar-samples audio/fret-sound audio/splash-sound
band/song-bars band/keys-phrasing band/meters band/arpeggios
band/recorded-mix band/stage-mix band/voicings band/jazz-phrases band/jazz-players band/archtop band/guitars band/midi band/midi-grooves band/upright band/jazz band/jazz-straight
band/stage-keys band/stage-guitar band/sounds band/guests band/stage band/stage-soul band/stage-funk band/stage-blues band/stage-rock band/stage-latin band/stage-practice
pathway/steps pathway/scoring pathway/mastery pathway/stats
practice/metronome practice/session practice/prompts practice/answers practice/landings
ui/helpers ui/fretboard ui/landing-staff ui/caged-diagram ui/kit ui/search-clear
ui/band-icons ui/band-options-sheet ui/home-art ui/repeat-picker ui/count-in ui/tidy
app/state app/theme app/look app/controls app/audio-recovery app/audio-engine app/fit-screen app/start-session
app/home-screen app/open-screen app/log-screen app/settings-screen app/sheets
app/landing-panel app/session-screen app/results-screen app/calibration app/open-band-options app/splash app/updates app/main
songs/chart-drawing songs/song-player songs/chart-pdf songs/forum-browser
song-screens/song-state song-screens/swipe-rows song-screens/playlist-order song-screens/song-playback song-screens/song-list
song-screens/chart-editor song-screens/song-practice song-screens/song-files song-screens/song-main
app/song-picker app/now-playing app/speaker-test app/note-recorder
'''.split()

# Style sheets in cascade order: later files win over earlier ones.
STYLES = '''
theme base session kit home practice header caged-diagram band-options settings results
lead-sheets chart-editor lead-sheet-practice song-picker repeat-picker count-in splash tidy
look look-simple look-bold-art look-bold look-bold-space
'''.split()

OUTPUTS = ('dist', 'docs')


def read(path):
    with open(path, encoding='utf-8') as f:
        return f.read()


def write(path, text):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    with open(path, 'w', encoding='utf-8') as f:
        f.write(text)


def join(pattern, names, on_disk):
    """The listed files as one text. Stops the build when the list and the files on disk differ."""
    listed = [pattern.format(name) for name in names]
    if set(listed) != set(on_disk):
        raise SystemExit(f'The lists in build.py are out of step with src/: {sorted(set(listed) ^ set(on_disk))}')
    return '\n'.join(read(f) for f in listed)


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


def outline(d):
    """The pick shape around the bars of the mark: the convex outline of a path made of absolute M and L commands."""
    points = sorted({(float(x), float(y)) for x, y in re.findall(r'(-?[\d.]+) (-?[\d.]+)', d)})
    halves = []
    for side in (points, points[::-1]):
        half = []
        for p in side:
            while len(half) > 1 and (half[-1][0] - half[-2][0]) * (p[1] - half[-2][1]) <= (half[-1][1] - half[-2][1]) * (p[0] - half[-2][0]):
                half.pop()
            half.append(p)
        halves += half[:-1]
    return 'M' + 'L'.join(f'{x} {y}' for x, y in halves) + 'Z'


def splash_svgs(lockup):
    """Split the header lockup into the pick mark and the wordmark, each cropped to its own box, for the stacked splash.
    The mark also gets the pick shape under its bars."""
    svgs = []
    for d in re.findall(r'<path[^>]*?d="([^"]+)"', lockup):
        x0, y0, x1, y1 = path_bounds(d)
        box = f'{x0 - 2:.0f} {y0 - 2:.0f} {x1 - x0 + 4:.0f} {y1 - y0 + 4:.0f}'
        under = '' if svgs else f'<path class="spl-paper" d="{outline(d)}"/>'
        svgs.append(f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="{box}" fill="#fff" aria-hidden="true">{under}<path class="spl-{'letters' if svgs else 'bars'}" d="{d}"/></svg>')
    return svgs


def build_page():
    js = join('src/{}.js', SCRIPTS, [f for f in glob('src/*/*.js') if not f.startswith('src/shell/')])
    lockup = read('icons/header.svg')
    mark, wordmark = splash_svgs(lockup)
    parts = {
        '<!--BRAND-->': lockup,
        '<!--SPLASH-ART-->': read('src/shell/splash-art.html').strip(),
        '<!--SPLASH-MARK-->': mark,
        '<!--SPLASH-WORD-->': wordmark,
        '/*CSS*/': join('src/styles/{}.css', STYLES, glob('src/styles/*.css')),
        '/*BEFORE-PAINT*/': read('src/shell/before-paint.js'),
        '/*SPLASH-JS*/': read('src/shell/splash.js'),
        '/*JS*/': js.replace('</script>', '<\\/script>'),
    }
    page = read('src/shell/template.html')
    for placeholder, content in parts.items():
        page = page.replace(placeholder, content)
    version = hashlib.sha256(page.encode()).hexdigest()[:12]
    return page.replace('/*VERSION*/', version), version


def copy_assets(out):
    """Files served beside index.html."""
    files = ['sw.js', 'manifest.webmanifest', 'assets/splash.mp3', 'assets/guitar.mp3', 'assets/strat-license.txt']
    files += glob('assets/band-*.mp3')
    files += [f for f in glob('icons/*') if f.endswith(('.png', '.svg'))]
    for f in files:
        shutil.copy(f, out)
    os.makedirs(f'{out}/fonts', exist_ok=True)
    for f in glob('assets/fonts/*'):
        shutil.copy(f, f'{out}/fonts')


page, version = build_page()
for out in OUTPUTS:
    write(f'{out}/index.html', page)
    write(f'{out}/version.txt', version + '\n')
    copy_assets(out)
print(f'built {len(page) // 1024} KB')
