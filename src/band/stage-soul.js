// Parts for Dreamy R&B, Neo Soul, Vintage Soul, Sunday Gospel and Greasy Funk, from the clips Yash approved
// (2026-12-29). How the written parts read: stage.js.
(function () {
  const { addStage, inTurn, organPad, chordPair, scaleOf } = CT;
  const { mod, chance } = CT.util;

  // ---- Dreamy R&B: a soft snare on 3, a Rhodes whose top notes make the tune, a bass that slides into the bar
  const RNB = inTurn(
    16,
    [
      [0, 3.2, 0.56, 'A', null, 0],
      [2.75, 1.1, 0.46, 'A', 0.75, 1],
      [4, 1.8, 0.54, 'd', null, 0],
      [6, 1.9, 0.54, 'A', 0.3, -1],
      [8, 1.4, 0.54, 'A', null, 1],
      [9.5, 2.4, 0.58, 'A', null, 1],
      [12, 1.8, 0.54, 'A', null, -1],
      [13.75, 2, 0.58, 'A', 0.3, 0]
    ],
    [
      [0, 1.4, 0.54, 'd', 0.75, 1],
      [1.5, 2.3, 0.56, 'A', null, 1],
      [5.75, 2.1, 0.56, 'A', 0.3, -1],
      [8, 3.6, 0.56, 'A', null, 0],
      [12, 1.3, 0.52, 'A', null, 1],
      [13.5, 2.3, 0.58, 'A', 0.3, 1],
      [14.75, 1.1, 0.46, 'A', 0.75, 1]
    ]
  );
  const RNB_BASS = [
    [
      [0, 1.7, 'R', 0.8],
      [2.75, 0.22, '5', 0.55],
      [3, 0.9, '8', 0.66]
    ],
    [
      [0, 1.9, 'R', 0.8],
      [2, 1.4, 'R', 0.72],
      [3.5, 0.45, '<', 0.55]
    ],
    [
      [0, 2.4, 'R', 0.8],
      [2.5, 0.45, '5', 0.55],
      [3, 0.7, '7', 0.6]
    ],
    [
      [0, 1.9, 'R', 0.78],
      [2, 1.2, 'R', 0.72],
      [3.25, 0.7, '5', 0.55]
    ]
  ];
  addStage('rnb', {
    '4/4'(X) {
      const p = X.pos;
      if (this.plays(0) && !this.stageArp(X)) this.rhodesHits(X, 0, RNB, 8, 0.5, { cover: [0, 2, 0.54, 'A', null, 0] });
      this.bassLine(X, () => RNB_BASS[p], { ms: 6 });
      this.drumRows(
        X,
        {
          k: X.n % 2 ? '8......3 ..5..4..' : '8....... ..5.....',
          n: p === 3 ? '........ 5......2' : '........ 5.......',
          x: p === 1 ? '...2.... ....2...' : '........ ......2.',
          h: '4.2.5.3. 4.2.5.3.'
        },
        { n: 12, h: 4, x: 8 }
      );
      // a guitar that only speaks at the ends of phrases, two notes sliding together
      if (!this.plays(1)) return;
      const alone = !this.plays(0),
        c = X.chordAt(1.5),
        c2 = X.chordAt(2.25);
      if (p === 3 && X.on(1, 0.45) && c && c2) {
        const E = chordPair(c, X.n % 8 === 3 ? 68 : 67, [2, 1]),
          hit = (b, g, d, v, x) => this.hit('gtr', 'clean', X.at(b), g, d * X.spb, v, 'd', x);
        this.hit(
          'gtr',
          'clean',
          X.at(1.5) - 0.08,
          E.map(([s, m]) => [s, m - 2]),
          0.08,
          0.36,
          'd',
          { sp: 0.004 }
        );
        hit(1.5, E, 0.6, 0.34, { sp: 0.003 });
        hit(2.25, chordPair(c2, 63, [3, 2]), 1.4, 0.36);
      } else if (alone)
        this.eachChord(X, (c, b, d) =>
          this.hit('gtr', 'clean', X.at(b), this.grip(c, false), d * 0.95 * X.spb, 0.4 * X.a, 'd', { sp: 0.012 })
        );
    }
  });

  // ---- Neo Soul: hats nearly straight, the snare a touch early, kick and bass late
  const NEO = inTurn(
    16,
    [
      [0, 1.5, 0.58, 'A', null, 0],
      [1.75, 0.2, 0.46, 'A', 0.75, 0],
      [2, 1.7, 0.56, 'A', 0.3, 1],
      [4.75, 2.6, 0.62, 'A', null, 0],
      [7.75, 1.6, 0.6, 'A', 0.75, -1],
      [10, 0.4, 0.58, 'A', 0.3, 1],
      [10.75, 1, 0.6, 'A', null, 1],
      [12.75, 2.6, 0.6, 'd', null, 0],
      [15.5, 0.22, 0.44, 'u', 0.75, 1]
    ],
    [
      [0.75, 2.4, 0.62, 'd', null, 1],
      [3.5, 0.22, 0.46, 'A', 0.75, 0],
      [4.75, 1.2, 0.58, 'A', null, -1],
      [6.75, 1.1, 0.56, 'A', 0.3, -1],
      [8, 2.6, 0.58, 'A', null, 1],
      [11.25, 0.22, 0.5, 'A', 0.75, 1],
      [14, 1.8, 0.6, 'A', 0.3, -1]
    ]
  );
  // half a bar each
  const NEO_BASS = [
    [
      [0, 0.9, 'R', 0.82],
      [1.5, 0.22, '5', 0.55],
      [1.75, 0.2, '7', 0.6]
    ],
    [
      [0, 1.2, 'R', 0.8],
      [1.25, 0.2, 'X', 0.8],
      [1.5, 0.45, '-5', 0.6]
    ],
    [
      [0.25, 0.8, 'R', 0.78],
      [1.25, 0.45, '8', 0.66],
      [1.75, 0.22, '<', 0.5]
    ],
    [
      [0, 0.45, 'R', 0.82],
      [0.75, 0.7, 'R', 0.64],
      [1.75, 0.2, '>', 0.5]
    ]
  ];
  const NEO_DRUMS = [
    { k: '9.....5. ..7.....', g: '.......2 .2......' },
    { k: '9......4 ..7..5..', g: '......2. .......2' },
    { k: '9.....5. .7......', g: '.......2 .....2..' },
    { k: '9..5.... ..7....4', g: '.2...... .2....23' }
  ];
  addStage('neosoul', {
    '4/4'(X) {
      if (this.plays(0)) this.rhodesHits(X, 0, NEO, 8, 0.35, { cover: [0, 1.5, 0.56, 'A', null, 0] });
      const at = X.n * 2 + (X.sec ? 1 : 0),
        half = (k, moves) => NEO_BASS[k % 4].filter(e => moves || !'<>'.includes(e[2]));
      this.bassLine(
        X,
        (c, next, moves) => half(at, false).concat(half(at + 1, moves).map((e, i) => [e[0] + 2, e[1], i ? e[2] : 'R', e[3] - 0.04])),
        { ms: 27 }
      );
      this.drumRows(X, Object.assign({ h: '5.3.5.3. 5.3.5.32', s: '....8... ....8...' }, NEO_DRUMS[X.pos]), { h: 3, k: 21, s: -13, g: 9 });
    }
  });

  // ---- Vintage Soul: chops on 2 and 4 with an answer in sixths, a restless bass, tambourine, an organ underneath
  const SOUL_MAJOR = [
    [
      [0, 0.9, 'R', 0.86],
      [1, 0.4, 'R', 0.6],
      [1.5, 0.45, '3', 0.66],
      [2, 0.45, '5', 0.76],
      [2.5, 0.45, '6', 0.62],
      [3, 0.4, '5', 0.7],
      [3.5, 0.22, '3', 0.6],
      [3.75, 0.22, '2', 0.5]
    ],
    [
      [0, 0.45, 'R', 0.86],
      [0.75, 0.2, 'R', 0.5],
      [1, 0.45, '8', 0.72],
      [1.5, 0.45, '6', 0.62],
      [2, 0.7, '5', 0.76],
      [2.75, 0.22, '3', 0.52],
      [3, 0.45, 'R', 0.7],
      [3.5, 0.45, '>', 0.62]
    ],
    [
      [0, 0.9, 'R', 0.86],
      [1, 0.4, 'R', 0.58],
      [1.5, 0.45, '2', 0.6],
      [2, 0.45, '3', 0.74],
      [2.5, 0.45, '5', 0.64],
      [3, 0.45, '6', 0.7],
      [3.5, 0.45, '5', 0.6]
    ]
  ];
  const SOUL_MINOR = [
    [
      [0, 0.9, 'R', 0.86],
      [1, 0.45, 'R', 0.6],
      [1.5, 0.22, '7', 0.6],
      [1.75, 0.22, '8', 0.56],
      [2, 0.45, '5', 0.74],
      [2.5, 0.45, '4', 0.62],
      [3, 0.45, '3', 0.7],
      [3.5, 0.45, 'R', 0.6]
    ],
    [
      [0, 0.45, 'R', 0.84],
      [0.5, 0.45, 'R', 0.56],
      [1, 0.45, '3', 0.68],
      [1.5, 0.45, '4', 0.62],
      [2, 0.7, '5', 0.76],
      [2.75, 0.22, '4', 0.5],
      [3, 0.45, '3', 0.68],
      [3.5, 0.45, '<<', 0.6]
    ]
  ];
  // three pairs of sixths up to (or down to) the chord's root on top, by steps of its scale. Only where the scale has seven
  // notes, so the last pair is the root and the third.
  function sixths(c, dir, n) {
    const S = scaleOf(c).map(x => mod(c.root + x, 12)),
      step = (m, by) => {
        for (let k = Math.abs(by); k > 0; k--)
          do m += Math.sign(by);
          while (!S.includes(mod(m, 12)));
        return m;
      },
      root = CT.nearTone([mod(c.root, 12)], 71, 64, 77),
      out = [];
    for (let i = n - 1; i >= 0; i--) {
      const hi = step(root, -dir * i);
      out.push([
        [3, step(hi, -5)],
        [1, hi]
      ]);
    }
    return out;
  }
  addStage('soul', {
    '4/4'(X) {
      const n8 = X.n % 8,
        fill = n8 === 7;
      this.bassLine(
        X,
        (c, next, moves) => {
          const L = CT.QUAL[c.q].third === 3 ? SOUL_MINOR : SOUL_MAJOR,
            line = L[X.n % L.length];
          return moves ? line : line.map(e => ('<<>'.includes(e[2]) ? [e[0], e[1], '5', e[3]] : e));
        },
        { ms: -2 }
      );
      this.drumRows(
        X,
        {
          k: X.n % 2 ? '8..3....8.5.....' : '8.......8.4.....',
          s: fill ? '....8.....334678' : '....8.......8...',
          g: X.pos === 1 ? '.......2.2......' : '................',
          h: '6.4.6.4.6.4.6.4.',
          t: X.sec ? '3.3.7.3.3.3.7.3.' : '....6.......6...'
        },
        { s: 5, t: 3 }
      );
      if (this.plays(0)) {
        const c4 = X.chordAt(fill ? 3.9 : 2.5),
          answer = X.pos === 3 && X.on(0, 0.45) && !!c4 && scaleOf(c4).length === 7,
          chop = (b, d, v, how) => {
            const c = X.chordAt(b);
            if (c) this.hit('gtr', 'chop', X.at(b) + this.lean('g1', 2, 1.5), this.grip(c, true), X.spb * d, v * X.a, how);
          };
        // chops on the snare, not every one, so there is somewhere to play
        (X.on(0, 0.75) ? [1, 3] : [[1, 3], [3], [1, 3], [1]][X.pos]).forEach(b => !(answer && b === 3) && chop(b, 0.26, 0.62, 'd'));
        if (X.on(0, 0.7) && X.n % 2) chop(2.5, 0.2, 0.36, 'u');
        if (answer)
          sixths(c4, fill ? -1 : 1, 3).forEach((g, i) => {
            const t = X.at(2.5 + i * 0.5) + this.lean('g1', 2, 1.5);
            // a hammer-on: the note below is picked and the finger lands a moment later
            if (!i)
              this.hit(
                'gtr',
                'chop',
                t - 0.075,
                g.map(([s, m]) => [s, m - 2]),
                0.075,
                0.42 * X.a,
                'd',
                { sp: 0.003 }
              );
            this.hit('gtr', 'chop', t, g, (i === 2 ? 0.9 : 0.45) * X.spb, (i ? 0.5 : 0.4) * X.a, 'd', { sp: 0.004, rel: 0.05 });
          });
      }
      if (this.plays(1) && (X.sec || !this.plays(0)))
        this.eachChord(X, (c, b, d) =>
          this.organ(X.at(b) + 0.01, organPad(c, 71, true), d * 0.95 * X.spb, 0.5, '808000000', { swell: d > 2 ? X.spb * 3 : 0 })
        );
    }
  });

  // ---- Sunday Gospel. The organ carries the chords, its speaker speeding up into each new line. The piano plays short bits
  // of chord melody and then waits for the soloist. Written in twelfths of the bar.
  const GOSPEL_PIANO = inTurn(
    12,
    [],
    [
      [8, 0.9, 0.6, 74, 0.4],
      [9, 1.8, 0.66, 77, 0.4],
      [11, 0.9, 0.64, 80, 0.4]
    ],
    [
      [0, 3.4, 0.74, 81, 0.4, 1],
      [5, 0.9, 0.58, 77, 0.4],
      [6, 3.4, 0.64, 75, 0.4]
    ],
    [
      [8, 0.45, 0.66, 74],
      [11, 3.6, 0.74, 69, null, 1]
    ],
    [
      [8, 0.6, 0.56, 73, 0.75],
      [9, 1.7, 0.64, 76, 0.75]
    ],
    [
      [6, 0.9, 0.56, 72, 0.3],
      [8, 0.9, 0.62, 75, 0.3],
      [9, 1.8, 0.68, 77, 0.3],
      [11, 0.9, 0.62, 75, 0.3]
    ],
    [[0, 3.4, 0.72, 74, 0.3]],
    [
      [2, 1.6, 0.62, 69, 0.75, 1],
      [9, 1.7, 0.66, 79, 0.75],
      [11, 3, 0.72, 77, 0.75]
    ],
    [],
    [
      [6, 1.5, 0.6, 71],
      [8, 1.5, 0.66, 74],
      [10, 1.5, 0.72, 77]
    ],
    [[0, 3.6, 0.74, 69, null, 1]],
    [
      [9, 1.8, 0.62, 74, 0.4],
      [11, 0.9, 0.64, 72, 0.4]
    ]
  );
  // the same piano on straight sixteenths, for 4/4
  const GOSPEL_STRAIGHT = GOSPEL_PIANO.map(e => {
    const bar = Math.floor(e[0] / 12),
      p = e[0] - bar * 12;
    return [bar * 4 + Math.round((p / 3) * 2) / 2, e[1] / 3].concat(e.slice(2));
  });
  const GOSPEL_HALF = [
    [
      [0, 3.4, 'R', 0.84],
      [4, 0.9, 'R', 0.56],
      [5, 0.9, '<', 0.66]
    ],
    [
      [0, 2.6, 'R', 0.84],
      [3, 1.8, 'R', 0.64],
      [5, 0.9, '<<', 0.62]
    ]
  ];
  // organ chords: [start, length] within the bar, in quarters of it
  function gospelOrgan(band, X) {
    if (!band.plays(0)) return;
    const q = X.full / 4,
      J = band.jazzState(),
      stops = X.pos === 3 ? '888653003' : '888520001', // two more drawbars for the lifts
      split = [[1], X.on(0, 0.6) ? [2, 2] : [1], X.on(0, 0.3) ? [2, 2] : [1], X.on(0, 0.3) ? [2, 1, 1] : [2, 2]][X.pos];
    band.eachChord(X, (c, b, d) => {
      const parts = d < 3.9 * q || split.length === 1 ? [d] : split.map(x => (x === 1 ? q : 2 * q)),
        loud = b ? 0.06 : 0;
      let at = b;
      parts.forEach((len, i) => {
        const N = organPad(c, 0.6 * 67 + 0.4 * (J.organTop || 67));
        J.organTop = N[N.length - 1];
        band.organ(X.at(at), N, (X.at(at + len) - X.at(at)) * 0.94, (0.61 + loud + 0.07 * i) * X.a, stops, {
          swell: len > q * 1.8 ? X.spb * X.u * q * 1.1 : 0
        });
        at += len;
      });
    });
    if (X.pos === 3) {
      band.leslie(X.at(X.full * 0.67), true);
      band.leslie(X.at(X.full * 1.17), false);
    }
  }
  const newSection = X => X.n > 0 && X.n % 8 === 0;
  function gospel128(X) {
    gospelOrgan(this, X);
    if (this.plays(1)) this.pianoHits(X, 1, GOSPEL_PIANO, 12);
    this.bassLine(
      X,
      (c, next, moves) => {
        const [a, b] = X.n % 2 ? [GOSPEL_HALF[1], GOSPEL_HALF[0]] : GOSPEL_HALF,
          end = moves ? b : b.map(e => (e[2][0] === '<' ? [e[0], e[1], '5', e[3]] : e));
        return a.map(e => (e[2][0] === '<' ? [e[0], e[1], '5', e[3]] : e)).concat(end.map(e => [e[0] + 6, e[1], e[2], e[3]]));
      },
      { lo: 29 }
    );
    const f = X.pos === 3;
    this.drumRows(
      X,
      {
        k: ['8....5 8.....', '8....5 8.4...', '8..... 8....5', '8....5 8.....'][X.pos],
        s: f ? '...8.. ...867' : '...8.. ...8..',
        g: f ? '.....2 .2....' : '..2..2 .2...2',
        h: '534534 534534',
        t: X.n >= 4 ? '...5.. ...5..' : '............',
        c: newSection(X) ? '3...........' : '............'
      },
      { s: 4 }
    );
  }
  addStage('gospel', {
    '12/8': gospel128,
    // straight: a firm backbeat, sixteenth pickups in the kick, the bass pushing into 3
    '4/4'(X) {
      gospelOrgan(this, X);
      if (this.plays(1)) this.pianoHits(X, 1, GOSPEL_STRAIGHT, 12);
      this.bassLine(
        X,
        (c, next, moves) =>
          [
            [
              [0, 1.3, 'R', 0.84],
              [1.5, 0.4, 'R', 0.6],
              [2, 1.3, '5', 0.74],
              [3.5, 0.45, moves ? '<' : '5', 0.64]
            ],
            [
              [0, 0.9, 'R', 0.84],
              [1.5, 0.4, '8', 0.62],
              [2, 0.9, 'R', 0.74],
              [3, 0.4, '5', 0.6],
              [3.5, 0.45, moves ? '<<' : 'R', 0.62]
            ]
          ][X.n % 2],
        { lo: 29 }
      );
      const f = X.pos === 3;
      this.drumRows(
        X,
        {
          k: ['8.....5.8.......', '8......48.5.....', '8.....5.8.......', '8..4..5.8.......'][X.pos],
          s: f ? '....8.......8.67' : '....8.......8...',
          g: f ? '.......2........' : '.......2.2.....2',
          h: '6.4.6.4.6.4.6.4.',
          t: X.n >= 4 ? '....5.......5...' : '................',
          c: newSection(X) ? '3...............' : '................'
        },
        { s: 4 }
      );
    }
  });

  // ---- Greasy Funk: two hands bouncing on the clavinet, the bass on the one, ghost notes on the snare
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
          if (c) this.hit('gtr', 'strat', X.at(s / 4), this.grip(c, true), X.spb * 0.13, 0.55 * X.a, 'u');
        });
      }
      this.drumRows(X, FUNK_DRUMS[p]);
    }
  });
})();
