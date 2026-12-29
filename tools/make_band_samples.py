"""Build the recorded band instruments: assets/band-<name>.mp3 and their layout, src/audio/recorded-notes.js.

  python3 tools/make_band_samples.py <samples folder>

The folder holds single notes with man.json: style-library/handover/samples.tar in the project files, with
samples-archtop.tar unpacked over it. Sources and licenses:
  piano   Salamander Grand Piano (Yamaha C5) by Alexander Holm, CC BY 3.0, edited
  bass    karoryfer.meatbass, CC0          archtop  karoryfer.emilyguitar (flatwound strings), CC0
  steel   Meta-open-sound, CC0             perc     virtuosity_drums, CC0
  strat    nyanshell.strat, MIT             nylon    freepats/spanish-classical-guitar, CC0

Each MP3 starts with a click at 0.25 s that marks time zero, because decoders pad the start by different amounts.
A layout row is [key, loudness set, string or take, start, seconds, gain, seconds of hammer or pick noise before the note].
"""
import json
import os
import subprocess
import sys

import numpy as np

HERE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
CLICK, GAP = 0.25, 0.04
OPEN = {'6': 40, '5': 45, '4': 50, '3': 55, '2': 59, '1': 64}
# these keep their recorded dynamics; the others are evened out
OWN = {'piano': 4.6, 'prel': 1, 'steel': 9, 'sge': 5, 'srel': 5}

# sprite: (sample rate, channels, kbps, {instrument: {loudness set: (seconds, takes a key, which keys)}})
ANY = lambda m: True
near = lambda lo, hi: lambda m: lo <= m['k'] <= hi
frets = lambda m: (m['k'] - OPEN[str(m['s'])]) % 2 == 0 and m['k'] - OPEN[str(m['s'])] <= 12
SPRITES = {
    'piano': (24000, 2, 64, {
        'piano': {0: (2.6, 1, near(48, 81)), 1: (4.5, 1, near(42, 84)), 2: (4.5, 1, near(42, 84)), 3: (3.6, 1, near(42, 84)), 4: (2.4, 1, near(48, 81))},
        'prel': {0: (0.3, 1, ANY)}}),
    'bass': (24000, 1, 48, {'bass': {0: (1.2, 2, near(27, 54)), 1: (3.0, 3, near(27, 54)), 2: (2.2, 2, near(27, 54))}}),
    'steel': (32000, 1, 64, {
        'steel': {0: (0.7, 1, frets), 1: (2.3, 1, frets), 2: (1.2, 1, frets)},
        'gmute': {0: (0.3, 2, ANY)}}),
    'archtop': (32000, 1, 64, {'sge': {0: (3.2, 3, near(45, 75)), 1: (3.2, 3, near(45, 75))}, 'srel': {0: (0.24, 4, near(45, 75))}}),
    'strat': (32000, 1, 64, {
        'strat': {0: (2.4, 2, frets)}, 'smute': {0: (0.3, 9, ANY)}}),
    'nylon': (32000, 1, 64, {'nylon': {0: (2.5, 1, near(47, 79))}}),
    'perc': (32000, 2, 80, {'cmute': {0: (0.8, 6, ANY)}, 'copen': {0: (1.0, 4, ANY), 1: (1.2, 5, ANY)}, 'tumba': {1: (1.0, 5, ANY)}, 'bell': {0: (0.6, 5, ANY)}}),
}


def decode(path, rate, ch):
    raw = subprocess.run(['ffmpeg', '-loglevel', 'error', '-i', path, '-f', 'f32le', '-ar', str(rate), '-ac', str(ch), '-'], capture_output=True, check=True).stdout
    return np.frombuffer(raw, 'f4').reshape(-1, ch)


def gains(notes):
    """level for one unit of touch, from the loudness of each take against the middle of its set"""
    med = {}
    for m in notes:
        med.setdefault((m['i'], m['l']), []).append(m['r'])
    med = {k: sorted(v)[len(v) // 2] for k, v in med.items()}
    return lambda m: OWN[m['i']] * m['g'] * (med[m['i'], m['l']] / m['r']) ** 0.5 if m['i'] in OWN else (0.16 * m['g'] / m['r']) ** 0.7


def main(src):
    notes = json.load(open(f'{src}/man.json'))
    gain = gains(notes)
    layout = {}
    for name, (rate, ch, kbps, parts) in SPRITES.items():
        head = np.zeros((rate // 2, ch), 'f4')
        at = int(CLICK * rate)
        head[at:at + rate // 1000] = 0.9
        out, pos, rows = [head], len(head), {}
        for inst, sets in parts.items():
            for l, (secs, takes, keep) in sets.items():
                used = {}
                for m in notes:
                    slot = (m['k'], m['s'] if inst in ('steel', 'strat') else 0)
                    if m['i'] != inst or m['l'] != l or not keep(m) or used.get(slot, 0) >= takes:
                        continue
                    used[slot] = used.get(slot, 0) + 1
                    a = decode(f"{src}/{m['f']}", rate, ch)[: int(secs * rate)].copy()
                    fade = min(len(a) // 3, int(0.5 * rate))
                    a[len(a) - fade:] *= np.cos(np.linspace(0, np.pi / 2, fade))[:, None] ** 2
                    rows.setdefault(inst, []).append([m['k'], l, int(m['s']), round(pos / rate, 4), round(len(a) / rate, 2), float(f'{gain(m):.4g}'), round(m['pre'], 4)])
                    out += [a, np.zeros((int(GAP * rate), ch), 'f4')]
                    pos += len(a) + int(GAP * rate)
        dst = f'{HERE}/assets/band-{name}.mp3'
        subprocess.run(['ffmpeg', '-loglevel', 'error', '-y', '-f', 'f32le', '-ar', str(rate), '-ac', str(ch), '-i', '-', '-c:a', 'libmp3lame', '-b:a', f'{kbps}k', dst], input=np.concatenate(out).tobytes(), check=True)
        layout[name] = {'url': f'band-{name}.mp3', 'rate': rate, 'ch': ch, 'notes': rows}
        print(name, f'{pos / rate:.0f} s, {os.path.getsize(dst) / 1e6:.2f} MB, {pos * ch * 4 / 1e6:.0f} MB decoded, {sum(map(len, rows.values()))} notes')
    with open(f'{HERE}/src/audio/recorded-notes.js', 'w') as f:
        f.write('// Where each recorded note sits in its band-*.mp3. Written by tools/make_band_samples.py: change the script, never this file.\n')
        f.write('// [key, loudness set, string or take, start, seconds, gain, seconds of hammer or pick noise before the note]\n')
        f.write('(function () {\n  CT.RECORDED = ' + json.dumps(layout, separators=(',', ':')) + ';\n})();\n')


main(sys.argv[1])
