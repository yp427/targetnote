// The band in the Latin styles, over the percussion in latin-kit.js, from the clips Yash approved (2026-12-29).
// Line-ups, bass and comping rhythms follow latin-brief.md in the drum-sounds handover folder. How the written parts
// read: stage.js.
(function () {
  const { addStage, inTurn, organPad, pcsOf } = CT;
  const { mod } = CT.util;

  // the nylon guitar plays a rhythm: [beat, length, touch, , busy]
  function nylonHits(band, X, i, list, bars) {
    band.phrase(X, i, list, bars, (t, c, secs, v) => band.hit('nylon', 'nylon', t, band.gripFor(c, false), secs, v, 'd'), {
      who: 'ny',
      ms: 1,
      loose: 1.5,
      cover: [0, 1, 0.58]
    });
  }

  // ---- Midnight Bossa: the guitar carries the chords in the bossa clave, the piano is second, four short bits of chord
  // melody in sixteen bars. Two bars; a hit on the last upbeat belongs to the next chord.
  const BOSSA = inTurn(
    8,
    [
      [0, 1.3, 0.6],
      [1.5, 1.3, 0.66],
      [3, 0.45, 0.56, 0, 0.4],
      [5, 1.3, 0.6],
      [6.5, 0.7, 0.64],
      [7.5, 1.5, 0.66]
    ],
    [
      [1.5, 1.3, 0.62],
      [3, 0.8, 0.58],
      [4, 0.45, 0.5, 0, 0.75],
      [5, 1.3, 0.62],
      [6.5, 1.3, 0.64]
    ]
  );
  const BOSSA_PIANO = [
    // up into the change and over the barline
    [10.5, 0.4, 0.58, 64],
    [11.5, 0.9, 0.64, 69],
    [13, 0.4, 0.62, 68],
    [14.5, 0.4, 0.6, 65],
    [15.5, 2.6, 0.66, 67],
    // a rubbed top note that opens into the next chord
    [26.5, 1.2, 0.62, 70, 0.3],
    [28.5, 0.4, 0.56, 69, 0.3],
    [29.5, 0.4, 0.62, 70, 0.3],
    [31.5, 2.6, 0.68, 72, 0.3],
    // falling with the changes
    [41.5, 0.4, 0.62, 68],
    [42.5, 0.4, 0.56, 65, 0.75],
    [43.5, 1.7, 0.66, 65],
    [46.5, 0.4, 0.58, 62],
    [47.5, 2.4, 0.64, 67],
    // two stabs and a long one to turn it round
    [57.5, 0.4, 0.58, 64, 0.3],
    [58.5, 0.4, 0.6, 65, 0.75],
    [59.5, 1.7, 0.66, 69, 0.3]
  ];
  addStage('bossa', {
    '4/4'(X) {
      if (this.plays(0) && !this.stageArp(X)) nylonHits(this, X, 0, BOSSA, 4);
      if (this.plays(1)) this.pianoHits(X, 1, BOSSA_PIANO, 16);
      this.bassLine(X, () => [
        [0, 1.45, 'R', 0.7],
        [1.5, 0.45, '5', 0.58],
        [2, 1.45, '5', 0.74],
        [3.5, 0.45, 'n', 0.58]
      ]);
      this.latinDrums(X);
    }
  });

  // ---- Carnival Samba: the guitar cuts across in the tamborim's rhythm, the bass moves with the surdos, both with the
  // samba lean on the sixteenths
  const SAMBA = inTurn(
    4,
    [
      [0, 0.3, 0.62],
      [1.25, 0.2, 0.5, 0, 0.4],
      [1.75, 0.55, 0.7],
      [2.75, 0.2, 0.56],
      [3.5, 0.45, 0.66]
    ],
    [
      [0.5, 0.25, 0.54, 0, 0.4],
      [1.25, 0.2, 0.5, 0, 0.75],
      [1.75, 0.9, 0.68],
      [3, 0.3, 0.58]
    ],
    [
      [0, 0.3, 0.6],
      [1, 0.2, 0.5, 0, 0.75],
      [1.75, 0.55, 0.68],
      [2.75, 0.2, 0.54, 0, 0.4],
      [3.5, 0.45, 0.66]
    ],
    [
      [0.5, 0.25, 0.54, 0, 0.75],
      [1.75, 1.3, 0.66],
      [3.5, 0.3, 0.5, 0, 0.75]
    ]
  );
  addStage('samba', {
    '4/4'(X) {
      const sw = CT.LATIN.samba.sw,
        S = Object.assign({}, X, { at: b => X.at(b) + sw[Math.round(mod(b, 1) * 4) % 4] * X.spb });
      if (this.plays(0)) nylonHits(this, S, 0, SAMBA, 4);
      this.bassLine(S, () => [
        [0, 0.65, 'R', 0.64],
        [0.75, 0.2, '5', 0.52],
        [1, 0.7, '5', 0.76],
        [1.75, 0.2, 'R', 0.52],
        [2, 0.65, 'R', 0.64],
        [2.75, 0.2, '5', 0.52],
        [3, 0.7, '5', 0.76],
        [3.75, 0.2, 'n', 0.52]
      ]);
      this.latinDrums(X);
    }
  });

  // ---- Son Montuno, in 2-3 clave: the tumbao bass skips the downbeat. The piano leaves the first four bars of each eight to
  // the soloist, with chords on the clave, and plays its montuno in the last four, when the hand bell comes in. At the busy end
  // of the slider it plays the montuno throughout.
  const SON_PIANO = [
    [1, 0.4, 0.6, 67],
    [2, 1.5, 0.64, 70],
    [7.5, 2.3, 0.66, 68],
    [13.5, 0.4, 0.58, 65, 0.3],
    [15.5, 0.45, 0.62, 71],
    // upbeats climbing, an answer coming down
    [33.5, 0.4, 0.58, 67, 0.3],
    [34.5, 0.4, 0.62, 70, 0.3],
    [35.5, 1.6, 0.68, 72],
    [41.5, 0.4, 0.62, 72],
    [42.5, 1.4, 0.64, 68],
    [47.5, 0.45, 0.62, 71],
    // the three side of the clave, spread over the change
    [66, 0.4, 0.58, 70, 0.3],
    [68, 0.4, 0.6, 70],
    [69.5, 0.4, 0.62, 72],
    [71.5, 2.3, 0.68, 72],
    [77.5, 0.4, 0.6, 68, 0.3],
    [79.5, 0.45, 0.62, 71]
  ];
  // C the whole chord, a number one of four notes in octaves
  const MONTUNO = inTurn(
    8,
    [
      [0, 0.4, 0.5, 'C', 0.4],
      [1, 0.4, 0.5, 0],
      [1.5, 0.45, 0.56, 'C', 0.3],
      [2.5, 0.6, 0.6, 1],
      [3.5, 0.6, 0.56, 'C'],
      [4.5, 0.6, 0.6, 2],
      [5.5, 0.6, 0.54, 'C', 0.75],
      [6.5, 0.6, 0.6, 3],
      [7.5, 0.45, 0.58, 'C']
    ],
    [
      [1.5, 1.8, 0.56, 'C'],
      [5.5, 0.4, 0.5, 2, 0.4],
      [7.5, 0.45, 0.58, 'C']
    ]
  );
  // three chord tones around the top of the hand, in the order up, middle, down, middle
  function octaves(c, i) {
    const tones = pcsOf(c),
      near = [];
    for (let d = 0; near.length < 3 && d < 9; d++)
      [70 + d, 70 - d].forEach(m => tones.includes(mod(m, 12)) && !near.includes(m) && near.push(m));
    const [lo, mid, hi] = near.slice(0, 3).sort((a, b) => a - b),
      m = [hi, mid, lo, mid][i];
    return [m - 12, m];
  }
  addStage('son', {
    '4/4'(X) {
      if (this.plays(0)) {
        if (X.sec4 || X.on(0, 0.75))
          this.phrase(
            X,
            0,
            MONTUNO,
            4,
            (t, c, secs, v, e) =>
              this.pianoChord(t, e[3] === 'C' ? CT.shellUnder(c, 68) : octaves(c, e[3]), secs, v, { rel: e[1] < 0.5 ? 0.06 : 0.12 }),
            { cover: [0, 0.4, 0.54, 'C'] }
          );
        else this.pianoHits(X, 0, SON_PIANO, 24);
      }
      // the note on 4 is the next bar's root, held over its downbeat
      const held = this.tumbao === X.n - 1 && X.n > 0,
        whole = X.segs.filter(s => s.c).length < 2;
      this.bassLine(X, () =>
        (held ? [] : [[0, 1.3, 'R', 0.72]]).concat([
          [1.5, 1.4, '5', 0.68],
          [3, X.next ? 2.35 : 0.9, 'n', 0.76]
        ])
      );
      this.tumbao = whole ? X.n : -9;
      this.latinDrums(X);
    }
  });

  // ---- Cha Cha: short, crisp chords around the bell
  const CHA = [
    [0, 0.35, 0.56, 67],
    [1, 0.35, 0.52, 67, 0.75],
    [2.5, 0.35, 0.62, 64],
    [3.5, 0.9, 0.6, 67],
    [5.5, 0.35, 0.56, 67, 0.3],
    [6.5, 0.6, 0.62, 64]
  ];
  const CHACHA = inTurn(8, CHA, CHA, CHA, [
    [0, 0.4, 0.58, 67],
    [1, 2.2, 0.54, 64],
    [5.5, 0.35, 0.6, 65],
    [6.5, 0.7, 0.64, 69]
  ]);
  addStage('chacha', {
    '4/4'(X) {
      if (this.plays(0)) this.pianoHits(X, 0, CHACHA, 8, { rel: 0.06, cover: [0, 0.35, 0.58, 67] });
      this.bassLine(X, (c, next, moves) => [
        [0, 1.3, 'R', 0.74],
        [1.5, 0.42, '5', 0.6],
        [2, 0.85, '8', 0.68],
        [3, 0.8, X.n % 2 && moves ? '<' : '5', 0.64]
      ]);
      this.latinDrums(X);
    }
  });

  // ---- Bolero: the piano holds, the guitar breaks the chord quietly beside it
  const BOLERO = [
    [0, 3.4, 0.5, 64],
    [4, 2.2, 0.5, 64],
    [6.5, 1.3, 0.48, 65, 0.4],
    [8, 3.3, 0.52, 64],
    [12, 1.7, 0.5, 62],
    [14, 1.7, 0.48, 64, 0.75],
    [16, 3.3, 0.55, 67],
    [20, 2.3, 0.54, 69],
    [22.5, 1.3, 0.5, 65, 0.4],
    [24, 3.3, 0.52, 65],
    [28, 2, 0.5, 64],
    [32, 2.2, 0.52, 64],
    [34.5, 1.3, 0.52, 69, 0.4],
    [36, 3.2, 0.54, 69],
    [40, 3.3, 0.54, 68],
    [44, 1.8, 0.5, 65, 0.4],
    [46.5, 1.3, 0.5, 64]
  ];
  // [beat, string from the lowest, touch, busy]
  const BROKEN = [
    [
      [0.5, 0, 0.42],
      [1, 1, 0.44],
      [1.5, 2, 0.46],
      [2, 3, 0.54],
      [3, 2, 0.44],
      [3.5, 1, 0.4, 0.75]
    ],
    [
      [0.5, 1, 0.42, 0.75],
      [1, 2, 0.46],
      [1.5, 3, 0.54],
      [2.5, 2, 0.44],
      [3, 1, 0.42]
    ],
    [
      [1, 0, 0.42],
      [1.5, 2, 0.46],
      [2, 3, 0.52, 0.4],
      [3, 2, 0.42, 0.75]
    ],
    [
      [2, 1, 0.42],
      [2.5, 2, 0.46],
      [3, 3, 0.52]
    ]
  ];
  addStage('bolero', {
    '4/4'(X) {
      if (this.plays(0)) this.pianoHits(X, 0, BOLERO, 12, { cover: [0, 2, 0.5, 65] });
      if (this.plays(1)) {
        const held = {};
        BROKEN[X.pos].forEach(([b, i, v, q]) => {
          const c = b < X.len && X.chordAt(b);
          if (!c || !X.on(1, q)) return;
          const id = c.root + c.q,
            g = (held[id] = held[id] || this.gripFor(c, false)),
            end = Math.min(3.85, X.lasts(b, c));
          this.hit('nylon', 'nylon', X.at(b) + this.lean('ny', 1, 1.5), [g[Math.min(i, g.length - 1)]], X.at(end) - X.at(b), v * X.a, 'p', {
            rel: 0.09
          });
        });
      }
      this.bassLine(X, (c, next, moves) => [
        [0, 1.9, 'R', 0.7],
        [2, 0.92, '5', 0.62],
        [3, 0.92, !moves ? 'R' : X.n % 2 ? '<' : '5', 0.6]
      ]);
      this.latinDrums(X);
    }
  });

  // ---- Cumbia: organ on every upbeat, held for the last bar of four. Bass: one long, two short
  const CUMBIA = inTurn(
    4,
    ...[0, 1, 0].map(k => [
      [0.5, 0.24, 0.62, 64],
      [1.5, 0.24, 0.68, k ? 69 : 64, 0.35],
      [2.5, 0.24, 0.62, k ? 69 : 64],
      [3.5, 0.24, 0.68, 64, 0.75]
    ]),
    [
      [0.5, 0.24, 0.6, 64],
      [1.5, 1.9, 0.6, 69]
    ]
  );
  addStage('cumbia', {
    '4/4'(X) {
      if (this.plays(0))
        this.phrase(
          X,
          0,
          CUMBIA,
          4,
          (t, c, secs, v, e) => this.organ(t, organPad(c, e[3], true), secs, v, '888520001', { swell: e[1] > 1 ? 1.2 * X.spb : 0 }),
          { who: 'org' }
        );
      this.bassLine(
        X,
        (c, next, moves) => [
          [0, 0.92, 'R', 0.82],
          [1, 0.42, '5', 0.62],
          [1.5, 0.42, '8', 0.6],
          [2, 0.92, 'R', 0.76],
          [3, 0.42, '5', 0.62],
          [3.5, 0.42, moves ? '<' : '5', 0.6]
        ],
        { lo: 31 }
      );
      this.latinDrums(X);
    }
  });

  // ---- Reggaeton: long Rhodes chords over a synth bass that follows the kick and snare
  const REGGAETON = inTurn(
    16,
    ...[0, 1].map(k => [
      [0, 3.7, 0.52, 'A', null, k],
      [4, 2.6, 0.5, 'A', null, 0],
      [6.75, 1, 0.48, 'A', 0.4, k ? -1 : 1],
      [8, 3.7, 0.52, 'A', null, k ? 1 : -1],
      [12, 1.4, 0.5, 'A', null, 0],
      [13.5, 0.4, 0.46, 'A', 0.75, 0],
      [14.75, 0.6, 0.52, 'A', null, 1],
      [15.5, 0.4, 0.5, 'A', 0.4, 0]
    ])
  );
  addStage('reggaeton', {
    '4/4'(X) {
      if (this.plays(0)) this.rhodesHits(X, 0, REGGAETON, 8, 0, { cover: [0, 2, 0.5, 'A', null, 0] });
      this.bassLine(
        X,
        () => [
          [0, 0.68, 'R', 0.9],
          [0.75, 0.6, 'R', 0.76],
          [1.5, 0.42, 'R', 0.8],
          [2, 0.68, 'R', 0.86],
          [2.75, 0.6, X.n % 2 ? '5' : 'R', 0.76],
          [3.5, 0.42, 'R', 0.8]
        ],
        { lo: 31, legato: 1 }
      );
      this.latinDrums(X);
    }
  });
})();
