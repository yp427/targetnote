"""Build the recorded drum kits: assets/band-drum-<name>.mp3 and their layout, src/audio/drum-notes.js.

  python3 tools/make_drum_samples.py <hits folder> [name name ...]   (names: rebuild only these files)

The folder holds one file a hit, with man.json, man-contemporary.json and man-latin.json, made by prep_drums.py,
prep_contemporary_drums.py and prep_latin.py in the project files (drum-sounds/handover).
Sources: virtuosity_drums (sticks, kick, hi-hat foot, jk, most hand percussion), karoryfer.swirly-drums (brushes),
karoryfer.big-rusty-drums (bk) and VCSL (tambourine, some hand percussion), all CC0. SMDrums (kk and nb hi-hats), public
domain. DRSKit by the DrumGizmo team and Jes Eiler (sk), CC BY 4.0, edited.
More drums are more entries in KITS. Which files a kit plays from is set where it is registered (band/jazz-kit.js, band/stage-kits.js).

Each MP3 starts with a click at 0.25 s that marks time zero, like the other instruments.
A layout row is [loudness in dB, start, seconds, gain back to the recorded level]. Louder strokes are other recordings,
so a player picks a hit by its loudness.
"""
import json
import math
import os
import subprocess
import sys

import numpy as np

HERE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
CLICK, GAP, RATE, CH = 0.25, 0.04, 32000, 2

# sprite: (kbps, {instrument: (seconds, quietest dB, loudest dB, takes at most[, True: spread over that range])})
KITS = {
    'drum-core': (80, {'kick': (0.9, -99, 0, 99), 'xstick': (0.5, -55, 0, 99)}),
    'drum-sticks': (96, {'flat': (3.5, -99, 0, 99), 'snare': (0.8, -57, 0, 99), 'foot': (0.5, -99, 0, 99)}),
    'drum-brushes': (96, {'btap': (0.7, -99, -33, 99), 'stir': (8, -99, 0, 4), 'bride': (3.5, -45, -43, 4), 'bfoot': (0.5, -99, -32, 12)}),
    'drum-old': (80, {'bk_kick': (0.6, -36, -13, 10, True), 'bk_snare': (0.55, -43, -24, 14, True), 'bk_stick': (0.35, -39, -24, 8, True)}),
    'drum-crack': (80, {'bk_rim': (0.55, -34, -26, 8, True)}),
    'drum-studio': (80, {'sk_kick': (0.7, -30, -14, 9, True), 'sk_snare': (0.7, -44, -19, 14, True), 'sk_ride': (2.4, -46, -34, 9, True), 'sk_crash': (3.4, -42, -29, 4, True), 'sk_tom2': (1.1, -30, -15, 6, True)}),
    'drum-blues': (80, {'jk_kick': (0.8, -30, -16, 8, True), 'jk_snare': (0.7, -44, -18, 16, True), 'jk_ride': (2.8, -50, -37, 8, True)}),
    'drum-dark': (80, {'kk_hat': (0.4, -50, -35, 18, True), 'kk_open': (1.6, -44, -31, 5, True), 'kk_foot': (0.35, -40, -28, 5, True)}),
    'drum-bright': (80, {'nb_hat': (0.45, -47, -33, 14, True), 'nb_loose': (0.65, -44, -32, 12, True), 'nb_open': (1.8, -42, -30, 6, True), 'nb_foot': (0.4, -38, -25, 5, True)}),
    'drum-tamb': (64, {'px_tamb': (0.4, -99, 0, 4)}),
    'drum-congas': (80, {'lx_open': (0.7, -45, -28, 8, True), 'lx_tumba': (0.7, -39, -29, 6, True), 'lx_tip': (0.3, -99, 0, 8), 'lx_heel': (0.4, -99, 0, 4), 'lx_slap': (0.3, -99, 0, 2)}),
    'drum-bongos': (80, {'lx_bhi': (0.4, -44, -25, 8, True), 'lx_blo': (0.45, -44, -23, 6, True), 'lx_btip': (0.3, -99, 0, 6)}),
    'drum-hands': (80, {'lx_clave': (0.35, -46, -31, 6, True), 'lx_cha': (0.35, -40, -22, 7, True), 'lx_bell': (0.6, -99, 0, 2), 'lx_neck': (0.3, -99, 0, 2), 'lx_glong': (0.8, -99, 0, 6), 'lx_gshort': (0.3, -99, 0, 8),
                        'lx_down': (0.3, -99, 0, 7), 'lx_up': (0.3, -99, 0, 7), 'lx_timhi': (0.7, -36, -22, 6, True), 'lx_timlo': (0.8, -37, -21, 6, True), 'lx_foot': (0.4, -50, -39, 5, True)}),
    'drum-samba': (80, {'lx_surdo': (1.1, -99, 0, 8), 'lx_agohi': (0.5, -45, -30, 5, True), 'lx_agolo': (0.6, -99, 0, 4), 'lx_cuica': (0.8, -99, 0, 5)}),
}
# the same hits under a second name, so a kit can have them without the jazz kit's larger file
SAME = {'lx_foot': 'foot', 'jk_ride': 'flat'}


def decode(path):
    raw = subprocess.run(['ffmpeg', '-loglevel', 'error', '-i', path, '-f', 'f32le', '-ar', str(RATE), '-ac', str(CH), '-'], capture_output=True, check=True).stdout
    return np.frombuffer(raw, 'f4').reshape(-1, CH)


def saved(path):
    """the layout file as it is now (formatted JavaScript, so node reads it)"""
    js = "globalThis.CT = { RECORDED: {} }; require(process.argv[1]); console.log(JSON.stringify(CT.RECORDED))"
    return json.loads(subprocess.run(['node', '-e', js, path], capture_output=True, check=True).stdout)


def main(src, *only):
    hits = [m for f in ('man.json', 'man-contemporary.json', 'man-latin.json') for m in json.load(open(f'{src}/{f}'))]
    path = f'{HERE}/src/audio/drum-notes.js'
    layout = saved(path) if only else {}
    for name, (kbps, parts) in KITS.items():
        if only and name not in only:
            continue
        head = np.zeros((RATE // 2, CH), 'f4')
        at = int(CLICK * RATE)
        head[at:at + RATE // 1000] = 0.9
        out, pos, rows = [head], len(head), {}
        for inst, (secs, lo, hi, takes, *spread) in parts.items():
            found = [(20 * math.log10(m['r']), m) for m in hits if m['i'] == SAME.get(inst, inst)]
            found = [x for x in found if lo <= x[0] <= hi]
            if spread and len(found) > takes:
                found.sort(key=lambda x: x[0])
                found = [found[round(i * (len(found) - 1) / (takes - 1))] for i in range(takes)]
            for db, m in found[:takes]:
                a = decode(f"{src}/{m['f']}")[: int(secs * RATE)].copy()
                fade = len(a) // 3
                a[len(a) - fade:] *= np.cos(np.linspace(0, np.pi / 2, fade))[:, None] ** 2
                rows.setdefault(inst, []).append([round(db, 1), round(pos / RATE, 4), round(len(a) / RATE, 2), float(f"{m['g']:.4g}")])
                out += [a, np.zeros((int(GAP * RATE), CH), 'f4')]
                pos += len(a) + int(GAP * RATE)
        dst = f'{HERE}/assets/band-{name}.mp3'
        subprocess.run(['ffmpeg', '-loglevel', 'error', '-y', '-f', 'f32le', '-ar', str(RATE), '-ac', str(CH), '-i', '-', '-c:a', 'libmp3lame', '-b:a', f'{kbps}k', dst], input=np.concatenate(out).tobytes(), check=True)
        layout[name] = {'url': f'band-{name}.mp3', 'rate': RATE, 'ch': CH, 'notes': rows}
        print(name, f'{pos / RATE:.0f} s, {os.path.getsize(dst) / 1e6:.2f} MB, {pos * CH * 4 / 1e6:.0f} MB decoded, {({k: len(v) for k, v in rows.items()})}')
    with open(path, 'w') as f:
        f.write('// Where each drum hit sits in its band-drum-*.mp3. Written by tools/make_drum_samples.py: change the script, never this file.\n')
        f.write('// [loudness in dB, start, seconds, gain back to the recorded level]\n')
        f.write('(function () {\n  Object.assign(CT.RECORDED, ' + json.dumps(layout, separators=(',', ':')) + ');\n})();\n')


main(*sys.argv[1:])
