// Parts for Chicago Shuffle and Slow Blues, from the clips Yash approved (2026-12-29). The piano plays bits of chord
// melody and then leaves room, never a run. How the written parts read: stage.js.
(function () {
  const { addStage, inTurn, organPad } = CT;
  const { mod } = CT.util;

  // ---- Chicago Shuffle: boogie on the low strings, a walking bass, the double shuffle
  const TWELVE = [
    [],
    [
      [1.5, 0.45, 0.58, 69, 0.4],
      [2.5, 0.45, 0.6, 72, 0.4],
      [3, 0.45, 0.62, 74, 0.4],
      [3.5, 2.6, 0.7, 76, 0.4]
    ],
    [],
    [
      [1.5, 0.3, 0.64, 69],
      [3.5, 2.6, 0.7, 72]
    ],
    [],
    [
      [0, 0.4, 0.54, 72, 0.4],
      [0.5, 0.3, 0.56, 72, 0.75],
      [1, 0.4, 0.6, 72, 0.4],
      [2, 0.9, 0.66, 74, 0.4],
      [3.5, 2.8, 0.72, 76, 0.4, 1]
    ],
    [
      [2.5, 0.45, 0.56, 73, 0.75],
      [3, 1.6, 0.6, 69, 0.75]
    ],
    [],
    [
      [1.5, 0.3, 0.64, 71],
      [3, 0.7, 0.6, 74, 0.75]
    ],
    [
      [1.5, 0.3, 0.64, 69],
      [3, 0.7, 0.6, 72, 0.75]
    ],
    [
      [1, 0.9, 0.62, 81, 0.3],
      [2, 0.9, 0.62, 81, 0.3],
      [3, 0.9, 0.64, 81, 0.3]
    ],
    [
      [0, 0.9, 0.66, 80, 0.3],
      [1.5, 1.6, 0.68, 71, 0.3]
    ]
  ];
  // the second time round the first line sits out and the middle one is a single push into the change
  const SHUFFLE_PIANO = inTurn(4, ...TWELVE, ...TWELVE.map((l, i) => (i === 1 ? [] : i === 5 ? [[3.5, 2.8, 0.7, 73, null, 1]] : l)));
  // the lump: root with the fifth, then with the sixth, on two neighbouring low strings
  function boogie(c) {
    const r = 40 + mod(c.root - 4, 12),
      s = r < 45 ? 6 : r < 50 ? 5 : 4,
      Q = CT.QUAL[c.q],
      five = r + Q.fifth,
      six = Q.third === 4 && Q.fifth === 7 ? five + 2 : five;
    return [five, six].map(m => [
      [s, r],
      [s - 1, m]
    ]);
  }
  const walk = (...d) => d.map((g, i) => [i, 0.86, g, i % 2 ? 0.82 : 0.78]);
  addStage('shuffle', {
    '4/4'(X) {
      const bar = X.n % 12;
      if (this.plays(0))
        [0, 1, 2, 3].forEach(b => {
          const c = X.chordAt(b);
          if (!c || b >= X.len) return;
          const g = boogie(c)[b % 2],
            hit = (x, d, v, ring) =>
              this.hit('gtr', 'crunch', X.at(x) + this.lean('g1', 4, 1.4), g, d * X.spb, v * X.a, 'm', { ring, sp: 0.003 });
          hit(b, 0.6, b % 2 ? 0.66 : 0.58, 0.2);
          if (X.on(0, b === 3 ? 0.2 : 0.35)) hit(b + 0.5, 0.22, 0.4, 0.09);
        });
      if (this.plays(1)) this.pianoHits(X, 1, SHUFFLE_PIANO, 24);
      this.bassLine(
        X,
        (c, next, moves) =>
          moves
            ? walk('R', '3', '5', '<')
            : bar === 3
              ? walk('R', '3', '6', '7')
              : X.n % 2
                ? walk('8', '6', '5', '3')
                : walk('R', '3', '5', '6'),
        { ms: 2 }
      );
      const last = bar === 11,
        ride = Math.floor(X.n / 12) % 2; // the cymbal for every second chorus
      this.drumRows(
        X,
        {
          k: '7.5.7.5.',
          s: '..8...8.',
          g: last ? '.3.3.345' : '.3.2.3.2',
          h: ride ? '........' : '6464646' + (last ? '.' : '4'),
          r: ride ? '64646464' : '........'
        },
        { s: 6 }
      );
    }
  });

  // ---- Slow Blues, in twelfths of the bar: the organ breathes and holds the chords, a few piano phrases a chorus
  const SLOW_PIANO = inTurn(
    12,
    [],
    [
      [5, 0.9, 0.58, 67, 0.3],
      [6, 2.8, 0.66, 70, 0.3],
      [9, 1.8, 0.62, 72, 0.3],
      [11, 0.9, 0.62, 70, 0.3]
    ],
    [
      [0, 5, 0.7, 71, 0.3, 1],
      [8, 2.4, 0.5, 67, 0.75]
    ],
    [
      [8, 0.5, 0.64, 74, 0.5],
      [11, 4.4, 0.7, 70, 0.5]
    ],
    [],
    [
      [6, 0.7, 0.54, 76, 0.4],
      [7, 0.7, 0.58, 76, 0.4],
      [8, 0.7, 0.62, 76, 0.4],
      [9, 1.8, 0.7, 79, 0.4],
      [11, 0.9, 0.62, 76, 0.4]
    ],
    [
      [0, 3.6, 0.72, 74, 0.4, 1],
      [5, 0.9, 0.56, 71, 0.4],
      [6, 4, 0.62, 67, 0.4]
    ],
    [
      [5, 0.9, 0.6, 67, 0.75],
      [6, 4.6, 0.66, 65, 0.75]
    ],
    [],
    [
      [8, 0.8, 0.58, 69, 0.75],
      [9, 2.4, 0.66, 72, 0.75]
    ],
    [
      [3, 1.9, 0.64, 79, 0.2],
      [6, 1.9, 0.64, 77, 0.2],
      [9, 1.9, 0.66, 76, 0.2]
    ],
    [[0, 4.4, 0.72, 72, 0.2]]
  );
  const STEADY = [
      [0, 2.6, 'R', 0.84],
      [3, 1.7, 'R', 0.64],
      [5, 0.9, '3', 0.56],
      [6, 2.6, '5', 0.76],
      [9, 1.7, '6', 0.68],
      [11, 0.9, '5', 0.56]
    ],
    CLIMB = [
      // up to the chord a fifth above, for the turnaround
      [0, 2.7, 'R', 0.84],
      [3, 1.8, '3', 0.7],
      [5, 0.9, '3', 0.5],
      [6, 2.7, '4', 0.76],
      [9, 1.8, 'b5', 0.74],
      [11, 0.9, '5', 0.6]
    ],
    moving = back => [
      [0, 2.6, 'R', 0.84],
      [3, 1.7, '3', 0.66],
      [5, 0.9, '3', 0.5],
      [6, 2.6, '5', 0.76],
      [9, 1.7, back ? '3' : 'R', 0.66],
      [11, 0.9, '<', 0.6]
    ];
  addStage('slowblues', {
    '12/8'(X) {
      const stops = '888520001',
        fill = X.pos === 3,
        stabs = fill || (X.pos === 1 && X.on(0, 0.75)),
        q = X.full / 4;
      if (this.plays(0))
        this.eachChord(X, (c, b, d) => {
          const J = this.jazzState(),
            N = organPad(c, 0.6 * 66 + 0.4 * (J.organTop || 66), true),
            t = X.at(b);
          J.organTop = N[N.length - 1];
          // two short stabs answer the held chord in every fourth bar
          if (stabs && d > X.full - 0.1 && X.on(0, 0.4)) {
            this.organ(t, N, X.at(b + 1.85 * q) - t, 0.6 * X.a, stops);
            [2, 3].forEach(k => this.organ(X.at(k * q), N, X.at(k * q + 1.1) - X.at(k * q), 0.7 * X.a, stops, { perc: true }));
          } else this.organ(t, N, (X.at(b + d) - t) * 0.94, 0.62 * X.a, stops, { swell: d > 2 * q ? (X.at(b + d) - t) * 0.6 : 0 });
        });
      if (this.plays(0) && fill) {
        this.leslie(X.at(X.full * 0.5), true);
        this.leslie(X.at(X.full * 1.08), false);
      }
      if (this.plays(1)) this.pianoHits(X, 1, SLOW_PIANO, 12);
      this.bassLine(
        X,
        (c, next, moves) =>
          !moves ? STEADY : X.n % 12 === 10 && CT.QUAL[c.q].third === 4 && mod(next.root - c.root, 12) === 7 ? CLIMB : moving(X.n % 2),
        { ms: 5 }
      );
      this.drumRows(
        X,
        {
          k: X.n % 2 ? '8....4 7.....' : '8..... 7....3',
          s: fill ? '...7.. ...756' : '...7.. ...7..',
          g: X.n % 2 ? '.....2 ......' : '...... .2....',
          h: '533533 533533'
        },
        { s: 12, h: 3 }
      );
    }
  });
})();
