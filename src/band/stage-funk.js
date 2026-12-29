// Parts for Greasy Funk, from the clip Yash approved (2026-12-29). How the written parts read: stage.js.
(function () {
  const { addStage } = CT;
  const { mod, chance } = CT.util;

  // Greasy Funk: two hands bouncing on the clavinet, the bass on the one, ghost notes on the snare
  // [sixteenth, length, notes over the root (T third, F fifth, S seventh, 4, 9, 8), touch, busy]
  const CLAV = [
    [
      [0, 1.4, 'R', 0.85],
      [2, 0.5, 'R', 0.4, 0.4],
      [3, 0.9, 'TS', 0.82],
      [5, 0.4, 'R', 0.36, 0.75],
      [6, 1.2, 'FS', 0.8],
      [7, 0.4, 'R', 0.38, 0.75],
      [10, 1.4, 'TS', 0.84],
      [13, 0.5, 'F', 0.5, 0.75],
      [14, 0.6, 'S', 0.62, 0.75],
      [15, 0.7, '8', 0.66, 0.75]
    ],
    [
      [0, 1.4, 'R', 0.85],
      [3, 0.9, 'TS', 0.8],
      [6, 2.2, 'FS9', 0.84],
      [11, 0.5, 'S', 0.56, 0.75],
      [12, 0.6, '8', 0.62, 0.75],
      [14, 1.2, 'TS', 0.76]
    ],
    [
      [0, 1.4, 'R', 0.85],
      [3, 0.9, 'TS', 0.82],
      [5, 0.4, 'R', 0.36, 0.4],
      [6, 1.2, 'FS', 0.8],
      [10, 3, 'TS9', 0.86]
    ],
    [
      [0, 1.2, 'R', 0.85],
      [4, 0.5, 'R', 0.36, 0.75],
      [6, 0.9, 'FS', 0.8],
      [7, 1.8, 'TS', 0.82],
      [12, 1.8, 'FS9', 0.86],
      [15, 0.6, 'TS', 0.6, 0.75]
    ]
  ];
  const FUNK_BASS = [
    [
      [0, 0.7, 'R', 0.95],
      [1.75, 0.2, '7', 0.6],
      [2, 0.3, '8', 0.7],
      [2.5, 0.22, 'X', 0.8],
      [2.75, 0.4, 'R', 0.7],
      [3.5, 0.22, '-7', 0.62]
    ],
    [
      [0, 0.7, 'R', 0.95],
      [1.5, 0.22, 'X', 0.8],
      [2.5, 0.22, '5', 0.62],
      [2.75, 0.22, '7', 0.66],
      [3.25, 0.3, '8', 0.7]
    ],
    [
      [0, 0.7, 'R', 0.95],
      [0.75, 0.2, 'R', 0.55],
      [1.75, 0.2, '7', 0.6],
      [2, 0.3, '8', 0.7],
      [2.75, 0.4, 'R', 0.7],
      [3.75, 0.2, '-7', 0.55]
    ],
    [
      [0, 0.45, 'R', 0.95],
      [1.5, 0.22, '4', 0.6],
      [1.75, 0.22, 'b5', 0.6],
      [2, 0.45, '5', 0.7],
      [2.75, 0.22, '7', 0.64],
      [3, 0.3, '8', 0.7],
      [3.5, 0.3, '<', 0.62]
    ]
  ];
  const FUNK_DRUMS = [
    { k: '9.6.......6..5..', s: '....8.......8...', g: '.......2.2.....2', h: '6343634363436343' },
    { k: '9.6.......6.....', s: '....8.......8...', g: '.......2.2.2....', h: '6343634363436343' },
    { k: '9.6......5....5.', s: '....8.......8...', g: '.......2.2.....2', h: '6343634363436343' },
    { k: '9.6.......6.....', s: '....8.........7.', g: '.......2.2..2..2', h: '6343634363436.43', o: '.............5..' }
  ];
  addStage('funk', {
    '4/4'(X) {
      const p = X.pos;
      if (this.plays(0))
        CLAV[p].forEach(([s, d, what, v, q]) => {
          const c = X.chordAt(s / 4);
          if (!X.on(0, q) || !c) return;
          const Q = CT.QUAL[c.q],
            root = 43 + mod(c.root - 7, 12),
            tones = CT.pcsOf(c).map(x => mod(x - c.root, 12)),
            sev = tones.find(x => x > 8),
            nine = tones.find(x => x === 2 || x === 1),
            iv = { R: 0, T: Q.third, F: Q.fifth, S: sev == null ? Q.fifth : sev, 9: nine == null ? 12 : 12 + nine, 8: 12 },
            t = X.at(s / 4) + this.lean('pno', 2, 1),
            notes = [...new Set([...what].map(k => iv[k]))],
            e = v * X.a * (1 + CT.util.gauss() * 0.05) * (notes.length > 1 ? 0.86 : 1);
          notes.forEach((x, k) => this.clav(t + k * 0.002, root + x, (d * X.spb) / 4, Math.max(0.1, Math.min(1, e))));
        });
      this.bassLine(X, (c, next, moves) => (moves ? FUNK_BASS[p] : FUNK_BASS[p].map(e => (e[2] === '<' ? [e[0], e[1], '-7', e[3]] : e))), {
        legato: 0.85
      });
      // a scratch: mostly dead strings, one chord let through
      const alone = !this.plays(0);
      if (this.plays(1) && (alone || (X.n >= 4 && X.on(1, 0.4) && (X.n % 2 || X.on(1, 0.75))))) {
        (X.on(1, 0.75) ? [2, 4, 5, 7, 10, 12, 13] : [4, 5, 12]).forEach(
          s =>
            chance(0.8) &&
            this.hit(
              'gtr',
              'strat',
              X.at(s / 4),
              [
                [4, 52],
                [3, 57],
                [2, 61]
              ],
              0.03,
              (s % 4 ? 0.34 : 0.5) * X.a,
              'c'
            )
        );
        (alone ? [0, 9] : [X.n % 2 ? 8 : 9]).forEach(s => {
          const c = X.chordAt(s / 4);
          if (c) this.hit('gtr', 'strat', X.at(s / 4), this.gripFor(c, true), X.spb * 0.13, 0.55 * X.a, 'u');
        });
      }
      this.drumRows(X, FUNK_DRUMS[p]);
    }
  });
})();
