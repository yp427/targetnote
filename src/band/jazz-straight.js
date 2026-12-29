// Modern Straight, Gypsy Shuffle and Afro 12/8, a bar at a time. X is the bar made in jazz.js.
(function () {
  const { mod, pick, chance, clamp, gauss } = CT.util;
  const { nearestNote, bassChord, sameChord } = CT;
  const gs = () => gauss() * 0.7;
  const P = CT.Band.prototype;

  // ---- straight eighths: a cymbal that keeps moving, a broken bass line, quartal piano.
  // How much the band gives, four bars at a time, round and round
  const GIVE = [0.42, 0.62, 0.82, 1, 0.5];
  // the bass figure of each stretch, [beat, length, note]: R root, F fifth, O octave, S seventh. The peak walks.
  const FIGURES = [
    [
      [0, 2.3, 'R'],
      [2.5, 1.3, 'F']
    ],
    [
      [0, 1.4, 'R'],
      [1.5, 0.9, 'F'],
      [2.5, 0.45, 'S'],
      [3, 0.9, 'O']
    ],
    [
      [0, 0.9, 'R'],
      [1, 0.45, 'R'],
      [1.5, 0.9, 'O'],
      [2.5, 0.9, 'F'],
      [3.5, 0.45, 'S']
    ],
    null,
    [[0, 3.4, 'R']]
  ];
  P.modernBar = function (X) {
    const { at, o, spb } = X,
      J = this.jazzState(),
      sec = Math.floor(X.n / 4) % 5,
      last = X.pos === 3,
      q = GIVE[sec],
      give = b => 0.74 + 0.28 * (q + (GIVE[(sec + 1) % 5] - q) * Math.max(0, (X.pos * 4 + b - 10) / 6)),
      a = give(0);
    const hits = o.comp !== 'none' ? this.compPhrase(X, this.nextPhrase(X, 'modern'), 4, { arc: give, lean: 5, loose: 2.4 }) : [];
    if (o.bass) {
      const only = X.segs.length === 1 && X.beats === 4 ? X.segs[0].c : null,
        F = FIGURES[sec];
      if (!F) this.walkBar(X, 1, (b, m) => this.upright(at(b), m, spb * 0.94, (b % 2 ? 0.8 : 0.76) * a, { lean: -3 }));
      else if (!only) this.twoBeatBass(X, 0.78);
      else {
        const c = bassChord(only),
          r = nearestNote(c.root, 37, 28, 42),
          seventh = [10, 11, 9].map(x => mod(only.root + x, 12)).find(p => CT.pcsOf(only).includes(p)),
          above = pc => r + mod(pc - r, 12),
          N = { R: r, F: above(c.five), O: r + 12, S: above(seventh == null ? c.five : seventh) };
        J.from = null;
        if (last && sec !== 4) {
          // a run up or down the scale into the next chord
          const nx = bassChord(X.next || only),
            goal = nearestNote(nx.root, r + 5, 28, 46),
            run = [],
            d = goal > 38 ? -1 : 1;
          let m = goal;
          while (run.length < 4) {
            m += d;
            if (c.scale.includes(mod(m, 12)) || (!run.length && chance(0.5))) run.unshift(m);
          }
          this.upright(at(0), r, 1.4 * spb, 0.78 * a, { lean: 0 });
          run.forEach((x, i) => this.upright(at(2 + i * 0.5), x, 0.48 * spb, (0.6 + 0.05 * i) * a, { lean: 0 }));
          J.from = J.bp = goal;
        } else
          F.forEach(([b, d, k], i) => {
            if (i === 1 && X.pos === 2 && chance(0.5)) return;
            this.upright(at(b), Math.min(N[k], 54), d * spb, (i ? 0.64 : 0.8) * a, { lean: 0, rel: 0.07 });
          });
      }
    }
    if (!o.drums) return;
    // the drums listen: accents land with the piano's strong chords, chatter fills its holes
    const ride = o.cymbal !== 'hat24';
    if (ride) [0, 2].forEach(b => this.stir(at(b), 2 * X.spb));
    for (let e = 0; e < 8 && ride; e++) {
      const x = e / 2,
        strong = hits.some(h => Math.abs(h.b - x) < 0.1 && h.v > 0.6);
      let p = strong ? 0.95 : e % 2 ? 0.3 + 0.35 * q : 0.72 + 0.2 * q;
      if (e === 0 && X.pos) p *= 0.85;
      if (chance(p))
        this.ride(
          at(x) + this.lean('dr', 1),
          clamp((strong ? 0.66 : e % 2 ? 0.34 : 0.48) * (0.75 + 0.35 * q) * (1 + gs() * 0.12), 0.12, 0.9),
          this.br
        );
    }
    (q > 0.8 ? [0, 1, 2, 3] : [1, 3]).forEach(x => this.hat(at(x), (ride ? (q > 0.8 ? 0.26 : 0.34) : 0.6) * (1 + gs() * 0.1), false, true));
    hits
      .filter(h => h.v > 0.6 && chance(0.3 + 0.4 * q))
      .forEach(h => (chance(0.55) ? this.jazzKick(at(h.b), 0.16 + 0.12 * q) : this.snare(at(h.b) + 0.004, 0.16 + 0.12 * q, q < 0.9)));
    [0.5, 1.5, 2, 2.5, 3.5].forEach(x => {
      if (!hits.some(h => Math.abs(h.b - x) < 0.3) && chance(0.32 * q)) this.snare(at(x) + 0.005, 0.07 + 0.08 * Math.random(), true);
    });
    if (last && sec > 0 && sec < 4)
      // a figure in threes that tips into the next stretch
      (sec === 3 ? [1, 1.75, 2.5, 3.25] : [2.5, 3.25]).forEach((x, i) => {
        this.snare(at(x), 0.2 + 0.09 * i * q, i < 1);
        this.jazzKick(at(x + 0.5), 0.17);
        this.snare(at(x + 0.25), 0.1, true);
      });
    if (sec === 0 && chance(0.5)) this.xstick(at(3) + 0.004, 0.22);
  };

  // one random number that holds for four bars
  P.fourBarDice = function (X) {
    const J = this.jazzState(),
      round = Math.floor(X.n / 4);
    if (J.diceAt !== round) {
      J.diceAt = round;
      J.dice = Math.random();
    }
    return J.dice;
  };

  // ---- la pompe: two rhythm guitars and a bass, no drums. A long low stroke starts each group of beats and the
  // rest are short, so it works in any meter.
  P.gypsyBar = function (X) {
    const { o, M } = X,
      amt = o.bTwo,
      amt2 = o.bGuitar,
      J = this.jazzState(),
      q = M.q,
      p = X.spb * q,
      n = Math.round(X.beats / q),
      a = 0.92 + 0.1 * Math.sin((Math.PI * (X.n % 16)) / 15),
      T = i => X.info.t0 + (M.unit === 4 ? CT.sw8(i, X.off) : i) * p,
      grip = (i, second) => CT.gypsyGrip(X.chordAt(i * q), second),
      booms = M.starts.concat(X.segs.map(s => Math.round(s.b / q)));
    if (o.comp !== 'none')
      for (let i = 0; i < n; i++) {
        if (!X.chordAt(i * q)) continue;
        const v = grip(i),
          w = grip(i, true),
          two = o.guitar && (!o.two || this.fourBarDice(X) < amt2 * 2.5); // toward the sparse end the second guitar sits out four bars at a time
        if (M.starts.includes(i)) {
          if (o.two)
            this.strumSteel(T(i) + this.lean('g1', 0, 1.4), v.slice(0, 3), p * (0.62 + Math.random() * 0.1), 0.6 * a, this.rb.g1, {
              sp: 0.007,
              near: 1
            });
          if (two)
            this.strumSteel(T(i) + this.lean('g2', 5, 1.6), w.slice(0, 3), p * (0.5 + Math.random() * 0.1), 0.46 * a, this.rb.g2, {
              sp: 0.008,
              near: 1
            });
        } else {
          const t = T(i) + this.lean('g1', -1, 1.4);
          if (o.two)
            this.strumSteel(t, v, 0.07 + Math.random() * 0.015, (i === n - 1 ? 0.9 : 0.84) * a, this.rb.g1, { sp: 0.0045, near: 1 });
          if (two)
            this.strumSteel(T(i) + this.lean('g2', 4, 1.6), w, 0.06 + Math.random() * 0.015, 0.7 * a, this.rb.g2, { sp: 0.005, near: 1 });
          if (o.two && !this.midi('Guitar', 'two'))
            CT.playRecorded(this.ctx, 'gmute', pick([2, 3, 4]), 0, t + 0.004, 0.05, 0.1 * a, this.rb.g1.inp, { rel: 0.02 });
          // the up stroke that lifts into the next low one
          if (o.two && M.unit === 4 && X.chordAt((i + 0.6) * q) && chance(Math.min(1, 1.7 * amt)))
            this.strumSteel(
              T(i + 0.5) + this.lean('g1', 0, 1.4),
              CT.gypsyGrip(X.chordAt((i + 1) * q) || X.chordAt(i * q)).slice(1),
              0.05,
              0.34 * a,
              this.rb.g1,
              { up: true, sp: 0.006, near: 1 }
            );
        }
      }
    // the second guitar breaks the pattern at the end of a phrase, and more often when busy
    if (o.guitar && M.id === '4/4' && X.beats === 4 && (X.n % 8 === 7 || (amt2 > 0.7 && X.n % 4 === 3)) && amt2 >= 0.25)
      [2.5, 3.5].forEach(
        b => X.chordAt(b) && this.strumSteel(T(b), grip(b, true), 0.06, 0.56, this.rb.g2, { up: true, sp: 0.006, near: 1 })
      );
    if (!o.bass) return;
    const only = X.segs.length === 1 && X.beats === 4 && M.id === '4/4' ? X.segs[0].c : null,
      nx = X.next && bassChord(X.next);
    J.from = null;
    if (only && nx && !sameChord(only, X.next) && chance(0.6)) {
      // walk into the change
      const c = bassChord(only),
        r = nearestNote(c.root, 41, 33, 48),
        nr = nearestNote(nx.root, r, 28, 50),
        dir = nr > r ? -1 : 1;
      [r, r > nr ? r - 2 : r + 2, nr + dir * 2, nr + dir].forEach((m, i) =>
        this.upright(T(i), m, p * 0.85, (i ? 0.76 : 0.88) * a, { lean: -2 })
      );
      return;
    }
    const starts = [...new Set(booms)].filter(i => i < n).sort((x, y) => x - y);
    starts.forEach((i, k) => {
      const ch = X.chordAt(i * q);
      if (!ch) return;
      const c = bassChord(ch),
        r = nearestNote(c.root, 41, 33, 48),
        first = !k || !sameChord(ch, X.chordAt(starts[k - 1] * q)),
        len = (k + 1 < starts.length ? starts[k + 1] : n) - i;
      this.upright(T(i), first ? r : nearestNote(c.five, r - 3), p * len * 0.74, (first ? 0.9 : 0.8) * a, { lean: -2 });
    });
  };

  // ---- the bell pattern leads, the bass and piano cross it in threes and twos. Positions are the bar's 12 pulses:
  // triplets in 4/4, eighths in 12/8.
  const BELL = [0, 2, 4, 5, 7, 9, 11];
  P.afroBar = function (X) {
    const { o, amt } = X,
      J = this.jazzState(),
      b = X.n,
      len = X.M.beats * X.spb,
      p = len / 12,
      stop = Math.round((X.beats / X.M.beats) * 12),
      at = x => X.info.t0 + x * p,
      chord = x => X.chordAt((x * X.M.beats) / 12),
      a = b < 2 ? 0.88 : CT.jazzArc((b % 8) * 2);
    // the bell and the congas are extras of their own
    {
      const perc = CT.hasRecorded('bell') ? this.rb['extras/bell'].inp : null,
        hit = (inst, l, x, dur, v, lean, sd, opt) => {
          if (x >= stop) return;
          const t = at(x) + this.lean(lean, 2, sd);
          if (perc) CT.playRecorded(this.ctx, inst, 60, l, t, dur, v, perc, opt);
          else this.midiPerc(inst, t, v);
        };
      if (CT.extraOn(o, 'bell'))
        BELL.forEach((x, i) =>
          hit('bell', 0, x, 0.12, [0.17, 0.09, 0.13, 0.08, 0.12, 0.11, 0.09][i] * a, 'bell', 1, { rel: 0.05, lp: 4200 })
        );
      // congas: closed taps under two open tones, answered by the low drum
      for (let i = 0; i < 12 && CT.extraOn(o, 'congas'); i++) {
        if (i === 4 || i === 5) hit('copen', i === 4 ? 1 : 0, i, null, (i === 4 ? 0.5 : 0.38) * a, 'cg', 1.4);
        else if (i === 10 || (i === 11 && b % 2)) hit('tumba', 1, i, null, 0.46 * a, 'cg', 1.4);
        else if (i % 3 === 0) hit('cmute', 0, i, null, 0.26 * a, 'cg', 1.4);
        else if (chance(0.55)) hit('cmute', 0, i, null, 0.12 * a, 'cg', 1.4);
      }
    }
    if (o.drums) {
      [0, 6].forEach(x => x < stop && this.stir(at(x), 6 * p));
      BELL.forEach((x, i) => {
        if (o.cymbal !== 'none')
          this.ride(at(x) + this.lean('dr', 0), ([0.72, 0.46, 0.58, 0.4, 0.56, 0.5, 0.42][i] + gs() * 0.04) * a, this.br);
      });
      [3, 9].forEach(x => this.hat(at(x), 0.42, false, true));
      this.jazzKick(at(0), 0.22 * a);
      if (chance(0.6)) this.jazzKick(at(pick([7, 10])), 0.18 * a);
      if (6 < stop) this.xstick(at(6) + 0.004, 0.24 * a);
      if (chance(0.5)) this.snare(at(pick([4, 8, 10, 11])) + 0.004, 0.1 + 0.08 * Math.random(), true);
    }
    if (o.bass) {
      const nx = X.next && bassChord(X.next);
      const line =
        b % 4 === 3 && nx
          ? [
              [0, 'r', 3.6, 0.84],
              [4, 'f', 1.8, 0.7],
              [6, 'o', 1.8, 0.74],
              [8, 'f', 1.8, 0.68],
              [10, 'n', 1.8, 0.7]
            ]
          : [
              [0, 'r', 3.7, 0.86],
              [4, 'f', 1.8, 0.7],
              [6, 'o', 3.4, 0.78],
              [10, 'f', 1.8, 0.66]
            ];
      let was = null;
      line.forEach(([x, k, d, v]) => {
        const ch = x < stop && chord(x);
        if (!ch) return;
        const c = bassChord(ch),
          r = nearestNote(c.root, 38, 29, 44),
          f = nearestNote(c.five, r + 7, 29, 48),
          fresh = !sameChord(was, ch); // a new chord in the bar starts from its root
        const m = fresh ? r : k === 'n' ? nearestNote(nx.root, 38, 29, 44) : k === 'f' ? f : k === 'o' && r + 12 <= 52 ? r + 12 : r;
        was = ch;
        this.upright(at(x), m, d * p, v * a, { lean: -2 });
      });
    }
    if (o.comp === 'none') return;
    // The chords ride the bell: two short strokes, then a long one that leaves the downbeat to the bass. The second
    // bar answers and leans into the next chord. The figure stays put; only touch and thickness move.
    const cyc = Math.floor(b / 2) % 4,
      // between the marks the figure of the nearest two is drawn every four bars
      level = Math.floor(amt * 2 + this.fourBarDice(X) * 0.999),
      sparse = level < 1,
      full = level > 1;
    const fig = full
      ? cyc === 3
        ? b % 2
          ? [
              [4, 0.7, 0.6],
              [11, 3.6, 0.7]
            ]
          : [[2, 8, 0.56]]
        : b % 2
          ? [
              [2, 0.7, 0.58],
              [4, 3.6, 0.68],
              [9, 0.7, 0.6],
              [11, 2.6, 0.7]
            ]
          : [
              [2, 0.7, 0.6],
              [4, 0.7, 0.7],
              [7, 3.8, 0.64]
            ]
      : [
          [
            [4, 0.7, 0.68],
            [7, 3.8, 0.62]
          ],
          sparse
            ? []
            : [
                [4, 3.6, 0.64],
                [11, 2.6, 0.68]
              ],
          sparse
            ? [[7, 3.8, 0.62]]
            : [
                [4, 0.7, 0.68],
                [7, 3.8, 0.62]
              ],
          sparse || cyc === 3 ? [[11, 2.6, 0.68]] : [[4, 3.6, 0.64]]
        ][b % 4];
    const gtr = this.onArchtop(),
      hold = (x, c, d) => Math.max(0.09, Math.min(d, (X.lasts((x * X.M.beats) / 12, c) * 12) / X.M.beats - x) * p);
    // left hand: an open fifth low down under the first bar of each pair
    if (b % (full ? 2 : 4) === 0 && !gtr && chord(0)) {
      const c = chord(0),
        lh = nearestNote(c.root, 47, 41, 53);
      this.pianoChord(at(0) + this.lean('pno', 6, 2), [lh, lh + c.fifth], hold(0, c, 11), 0.46 * a, { rel: 0.2 });
    }
    fig.forEach(([x, d, v]) => {
      const c = x >= stop ? null : x === 11 ? X.next : chord(x);
      if (!c) return;
      const t = at(x) + this.lean('pno', 8, 2);
      if (gtr) return this.archtopChord(t, CT.archtopGrip(J, c, d < 1, 0), hold(x, c, d), v * a * 0.86);
      const notes = (J.pv = CT.voicing(c, J.pv)),
        drop = d < 1 && notes.length > 3 ? pick([1, 2]) : -1; // short strokes are lighter
      this.pianoChord(
        t,
        notes.filter((_, i) => i !== drop),
        hold(x, c, d),
        v * a
      );
    });
  };
})();
