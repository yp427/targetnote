"""Build the recorded drum kits: assets/band-drum-<name>.mp3 and their layout, src/audio/drum-notes.js.

  python3 tools/make_drum_samples.py <hits folder>

The folder holds one file a hit with man.json, made by prep_drums.py in the project files (drum-sounds/handover).
Sources: virtuosity_drums (sticks, kick, hi-hat foot) and karoryfer.swirly-drums (brushes), both CC0.
More drums are more entries in KITS. Which files a kit plays from is set where it is registered (band/jazz-kit.js).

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

# sprite: (kbps, {instrument: (seconds, quietest dB, loudest dB, takes at most)})
KITS = {
    'drum-core': (80, {'kick': (0.9, -99, 0, 99), 'xstick': (0.5, -55, 0, 99)}),
    'drum-sticks': (96, {'flat': (3.5, -99, 0, 99), 'snare': (0.8, -57, 0, 99), 'foot': (0.5, -99, 0, 99)}),
    'drum-brushes': (96, {'btap': (0.7, -99, -33, 99), 'stir': (8, -99, 0, 4), 'bride': (3.5, -45, -43, 4), 'bfoot': (0.5, -99, -32, 12)}),
}


def decode(path):
    raw = subprocess.run(['ffmpeg', '-loglevel', 'error', '-i', path, '-f', 'f32le', '-ar', str(RATE), '-ac', str(CH), '-'], capture_output=True, check=True).stdout
    return np.frombuffer(raw, 'f4').reshape(-1, CH)


def main(src):
    hits = json.load(open(f'{src}/man.json'))
    layout = {}
    for name, (kbps, parts) in KITS.items():
        head = np.zeros((RATE // 2, CH), 'f4')
        at = int(CLICK * RATE)
        head[at:at + RATE // 1000] = 0.9
        out, pos, rows = [head], len(head), {}
        for inst, (secs, lo, hi, takes) in parts.items():
            found = [(20 * math.log10(m['r']), m) for m in hits if m['i'] == inst]
            for db, m in [x for x in found if lo <= x[0] <= hi][:takes]:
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
    with open(f'{HERE}/src/audio/drum-notes.js', 'w') as f:
        f.write('// Where each drum hit sits in its band-drum-*.mp3. Written by tools/make_drum_samples.py: change the script, never this file.\n')
        f.write('// [loudness in dB, start, seconds, gain back to the recorded level]\n')
        f.write('(function () {\n  Object.assign(CT.RECORDED, ' + json.dumps(layout, separators=(',', ':')) + ');\n})();\n')


main(sys.argv[1])
