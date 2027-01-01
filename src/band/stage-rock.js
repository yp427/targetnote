// Parts for Open Road Rock, Rock Dreams and Bubble Punk, from the clips Yash approved (2026-12-29). How the written
// parts read: stage.js.
(function () {
  const { addStage, organPad, powerChord } = CT;
  const eighths = (loud, soft, last) => [0, 1, 2, 3, 4, 5, 6, 7].map(i => [i / 2, 0.46, i === 7 && last ? last : 'R', i % 2 ? soft : loud]);

  // ---- Open Road Rock: one guitar leaves air around its chords, the other drives damped eighths
  // [beat, length, touch, down or up, busy]
  const ROAD = [
    [
      [0, 1.3, 0.8, 'd'],
      [1.5, 0.45, 0.6, 'u', 0.4],
      [2, 1.2, 0.74, 'd']
    ],
    [
      [0.5, 0.4, 0.66, 'u', 0.6],
      [1, 0.4, 0.72, 'd', 0.45],
      [2.5, 0.4, 0.66, 'u', 0.4],
      [3, 0.9, 0.76, 'd', 0.4]
    ],
    [
      [0, 1.8, 0.8, 'd'],
      [3.5, 0.45, 0.66, 'u', 0.45]
    ],
    [
      [0, 1.3, 0.78, 'd'],
      [1.5, 0.45, 0.62, 'u', 0.5],
      [2, 0.9, 0.74, 'd'],
      [3, 0.4, 0.6, 'd', 0.6],
      [3.5, 0.45, 0.66, 'u', 0.6]
    ]
  ];
  const ROAD_OPEN = [
    [0, 2.9, 0.8, 'd'],
    [3, 0.45, 0.6, 'd', 0.45],
    [3.5, 0.45, 0.64, 'u', 0.45]
  ];
  // a chord change with no stroke of its own gets one
  function withChanges(X, list, i) {
    const more = X.segs.filter(s => s.c && s.b > 0 && s.b < X.len && !list.some(e => X.on(i || 0, e[4]) && Math.abs(e[0] - s.b) < 0.3));
    return list.concat(more.map(s => [s.b, Math.min(1.3, s.d), 0.72, 'd'])).sort((a, b) => a[0] - b[0]);
  }
  addStage('road', {
    '4/4'(X) {
      const open = X.sec,
        fill = X.n % 8 === 7;
      if (this.plays(0)) {
        withChanges(X, open ? ROAD_OPEN : ROAD[X.pos]).forEach(([b, d, v, how, q]) => {
          const c = X.chordAt(b);
          if (c && X.on(0, q)) this.hit('gtr', 'heavy', X.at(b) + this.lean('g1', 2, 1.3), powerChord(c), d * X.spb, v * X.a, how);
        });
      }
      if (this.plays(1))
        for (let i = 0; i < 8; i++) {
          const c = X.chordAt(i / 2);
          if (c && i / 2 < X.len && X.on(1, i % 2 ? 0.45 : 0.3))
            this.hit(
              'gtr2',
              'heavy',
              X.at(i / 2) + this.lean('g2', 4, 1.4),
              powerChord(c),
              X.spb * 0.45,
              (i % 2 ? 0.42 : 0.54) * X.a,
              'm',
              {
                ring: open ? 0.16 : 0.09,
                sp: 0.003
              }
            );
        }
      this.bassLine(
        X,
        (c, next, moves) => {
          const L = eighths(0.82, 0.7, X.pos === 3 && (moves ? '<' : '5'));
          if (X.pos === 3) L[6] = [3, 0.45, '5', 0.74];
          return L;
        },
        { ms: 2 }
      );
      this.drumRows(
        X,
        {
          k: ['9.......8.......', '9.......8.6.....', '9.......8.......', '9.....6.8.......'][X.pos],
          s: fill ? '....9.......8.88' : '....9.......9...',
          h: open ? '................' : '7.5.7.5.7.5.7.5.',
          r: open ? '8.6.8.6.8.6.8.6.' : '................',
          c: X.n % 8 === 0 && (open || !X.n) ? '6...............' : '................',
          f: fill ? '..........7.....' : '................'
        },
        { s: 3 }
      );
    }
  });

  // ---- Rock Dreams: one bar picked string by string, the next a whole chord that rings with an answer on top. A soft organ
  // changes chords underneath. [beat, string of the grip counted from the lowest, busy]
  const PICKED = [
    [
      [0, 0],
      [0.5, 2, 0.3],
      [1, 3],
      [1.5, 1, 0.75],
      [2, 2, 0.75],
      [2.5, 3, 0.3],
      [3, 1, 0.75],
      [3.5, 2, 0.75]
    ],
    [
      [1, 2, 0.75],
      [2.5, 2],
      [3, 3, 0.3]
    ]
  ];
  // the same idea in six
  const PICKED6 = [
    [
      [0, 0],
      [1, 2, 0.3],
      [2, 3],
      [3, 1, 0.75],
      [4, 2],
      [5, 3, 0.75]
    ],
    [
      [2, 2, 0.75],
      [4, 2],
      [5, 3]
    ]
  ];
  const BASS6 = {
    hold: [
      [0, 2.7, 'R', 0.82],
      [3, 1.8, 'R', 0.66],
      [5, 0.9, '5', 0.58]
    ],
    move: [
      [0, 2.7, 'R', 0.82],
      [3, 1.8, '5', 0.7],
      [5, 0.9, '<', 0.6]
    ]
  };
  // the picking from beat `from`, in a bar (or half a bar of 12/8) that rings when `rings`
  function pickBar(band, X, from, len, list, rings) {
    const grips = {},
      gripAt = b => {
        const c = X.chordAt(b * X.u);
        return c && (grips[c.root + c.q] = grips[c.root + c.q] || CT.gypsyGrip(c));
      },
      ring = b => (X.at(Math.max(from + len, b + 1)) - X.at(b)) * 0.96,
      t = b => X.at(b) + band.lean('g1', 2, 1.6),
      starts = X.segs.map(s => s.b / X.u).filter(b => b >= from - 1e-6 && b < from + len - 1e-6 && b < X.len - 1e-6);
    starts.forEach(b => {
      const g = gripAt(b);
      if (!g) return;
      if (rings || b > from + 1e-6) band.hit('gtr', 'strat', t(b), g, ring(b), 0.56 * X.a, 'p', { rel: 0.09 });
    });
    list.forEach(([p, i, q]) => {
      const b = from + p,
        g = b < X.len - 1e-6 && gripAt(b);
      if (g && X.on(0, q) && !starts.some(s => s > from + 1e-6 && Math.abs(s - b) < 0.1))
        band.hit('gtr', 'strat', t(b), [g[Math.min(i, g.length - 1)]], ring(b), (i ? 0.5 : 0.58) * X.a, 'p', { rel: 0.09 });
    });
  }
  function rockPad(band, X) {
    if (!band.plays(1)) return;
    band.eachChord(X, (c, b, d) => {
      const secs = X.at(b + d) - X.at(b);
      band.organ(X.at(b), organPad(c, 66), secs * 0.96, 0.5, '868000000', { swell: secs > 2 ? secs * 0.6 : 0 });
    });
  }
  const echoTime = (band, X) => band.echo && band.echo.setTargetAtTime(Math.min(1.9, X.spb * 0.75), X.info.t0, 0.05);
  function sixEight(X) {
    echoTime(this, X);
    const halves = X.full / 6; // 12/8 is two bars of six
    for (let h = 0; h < halves; h++) {
      const k = halves === 2 ? h : X.n % 2;
      if (this.plays(0) && !this.stageArp(X)) pickBar(this, X, h * 6, 6, PICKED6[k], k === 1);
    }
    rockPad(this, X);
    this.bassLine(
      X,
      (c, next, moves) =>
        halves === 2
          ? BASS6.hold.slice(0, 2).concat(BASS6[moves ? 'move' : 'hold'].map(e => [e[0] + 6, e[1], e[2], e[3]]))
          : BASS6[moves ? 'move' : 'hold'],
      { lo: 31, ms: 3 }
    );
    const fill = X.n % 8 === 7,
      ride = X.sec,
      rows =
        halves === 2
          ? { k: '8.....7.....', s: fill ? '...8.....876' : '...8.....8..' }
          : { k: X.n % 2 ? '8....5' : '8.....', s: fill ? '...876' : '...8..' },
      time = halves === 2 ? '534534534534' : '534534';
    this.drumRows(
      X,
      Object.assign(rows, { [ride ? 'r' : 'h']: time, c: ride && X.n % 8 === 0 ? '4' + '.'.repeat(X.full - 1) : '.'.repeat(X.full) }),
      { s: 5 }
    );
  }
  addStage('rock', {
    '4/4'(X) {
      echoTime(this, X);
      const k = X.n % 2,
        fill = X.n % 8 === 7;
      if (this.plays(0) && !this.stageArp(X)) pickBar(this, X, 0, 4, PICKED[k], k === 1);
      rockPad(this, X);
      this.bassLine(
        X,
        (c, next, moves) =>
          [
            [0, 1.4, 'R', 0.82],
            [1.5, 0.45, 'R', 0.6]
          ].concat(
            X.pos === 3
              ? [
                  [2, 0.9, '5', 0.72],
                  [3, 0.45, '5', 0.64],
                  [3.5, 0.45, moves ? '<' : '5', 0.62]
                ]
              : [
                  [2, 1.4, 'R', 0.74],
                  [3.5, 0.45, k && moves ? '<' : 'R', 0.6]
                ]
          ),
        { lo: 31, ms: 3 }
      );
      this.drumRows(
        X,
        {
          k: '8.......7.......',
          s: fill ? '....8.......7.6.' : '....8.......8...',
          h: X.sec ? '................' : '5.3.5.3.5.3.5.3.',
          r: X.sec ? '6.4.6.4.6.4.6.4.' : '................',
          c: X.sec && X.n % 8 === 0 ? '4...............' : '................'
        },
        { s: 5 }
      );
    },
    '6/8': sixEight,
    '12/8': sixEight
  });

  // ---- Bubble Punk: two guitars, one take each side. A damped verse, then everything opens
  addStage('punk', {
    '4/4'(X) {
      const open = X.sec,
        fill = X.n % 8 === 7;
      ['gtr', 'gtr2'].forEach((g, i) => {
        if (!this.plays(i)) return;
        const t = b => X.at(b) + this.lean('g' + (i + 1), i ? 3 : -1, 1.6);
        if (open)
          withChanges(
            X,
            [
              [0, 1.5, 0.85, 'd'],
              [1, 0.5, 0.66, 'd', 0.75],
              [1.5, 1, 0.74, 'u'],
              [2.5, 0.5, 0.7, 'd', 0.4],
              [3, 0.5, 0.74, 'd', 0.4],
              [3.5, 0.5, 0.7, 'u', 0.4]
            ],
            i
          ).forEach(([b, d, v, how, q]) => {
            const c = X.chordAt(b);
            if (c && X.on(i, q)) this.hit(g, 'heavy', t(b), powerChord(c), X.spb * d, v * X.a, how);
          });
        else if (!i || X.n >= 4 || X.on(1, 0.75) || !this.plays(0))
          // the second guitar waits four bars
          for (let e = 0; e < 8; e++) {
            const c = X.chordAt(e / 2),
              loud = e === 0 || (X.pos === 3 && e > 5);
            if (c && e / 2 < X.len && X.on(i, e % 2 ? 0.25 : null))
              this.hit(g, 'heavy', t(e / 2), powerChord(c), X.spb * 0.48, (loud ? 0.8 : e % 2 ? 0.52 : 0.6) * X.a, loud ? 'd' : 'm', {
                ring: 0.075,
                sp: 0.002
              });
          }
      });
      this.bassLine(X, (c, next, moves) => eighths(0.9, 0.8, X.pos === 3 && moves && '<'), { ms: 1 });
      this.drumRows(
        X,
        {
          k: open ? (X.n % 2 ? '9.....7.9.7.....' : '9.......9.7.....') : '9.......9.......',
          s: fill ? '....9...8.8.9999' : '....9.......9...',
          h: fill ? '7.5.7.5.........' : open ? '................' : '8.5.8.5.8.5.8.5.',
          o: open && !fill ? '7...7...7...7...' : '................',
          c: X.n && X.n % 8 === 0 ? '7...............' : '................'
        },
        { s: -1 }
      );
    }
  });
})();
