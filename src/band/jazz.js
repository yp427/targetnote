// The jazz styles, a bar at a time. Here: Down the Middle, Ballad and Jazz Waltz. In jazz-straight.js: Modern Straight,
// Gypsy Shuffle and Afro 12/8.
// The drums and cymbals are the recorded kit (jazz-kit.js). A bar of three goes to the waltz groove in every style; other
// odd meters use the shared groove in meters.js with these instruments.
(function () {
  const { pick, chance, clamp, gauss } = CT.util;
  const { nearestNote, bassChord, walkLine, sameChord } = CT;
  const gs = () => gauss() * 0.7;
  const P = CT.Band.prototype;
  // a 16 bar swell with a small lift into each fourth bar
  const arc = i => 0.88 + 0.14 * Math.sin((Math.PI * ((i % 16) + 1)) / 16) + 0.03 * (i % 4 === 3);

  CT.jazzArc = arc;

  P.jazzState = function () {
    return this.jz || (this.jz = { top: 66, lineAt: 74, bp: 40, from: null, pv: null, early: false, round: -1, name: null });
  };

  // What a player needs to know about a bar: its chords and what follows, where a beat falls, and how busy to be.
  P.barContext = function (info, M, beats) {
    const spb = info.spb;
    const segs = info.segs.map(s => ({ b: s.b, d: s.d, c: s.chord })),
      off = CT.swingFrac(info.swing || 0, spb),
      next =
        info.next ||
        segs
          .map(s => s.c)
          .filter(Boolean)
          .pop() ||
        null;
    return {
      info,
      M,
      spb,
      beats,
      off,
      segs,
      next,
      o: this.opts,
      n: this.barNo,
      pos: this.barNo % 4,
      a: arc(this.barNo),
      amt: this.opts.compAmt == null ? 0.5 : +this.opts.compAmt,
      at: b => info.t0 + CT.sw8(b, off) * spb,
      chordAt(b) {
        if (b >= beats - 1e-6) return next;
        const s = segs.filter(x => x.b <= b + 1e-6).pop();
        return s ? s.c : null;
      },
      // the beat where a chord struck at b has to let go: where the harmony moves on. What follows the next
      // bar's first chord is unknown here, so a chord held over the barline lasts two beats into it at most.
      lasts(b, c) {
        const later = segs.filter(s => s.b > b + 0.56);
        for (const s of later) if (!sameChord(s.c, c)) return s.b;
        return sameChord(next, c) ? beats + 2 : beats;
      }
    };
  };

  // info: a lead sheet bar (song-bars.js)
  P.jazzBar = function (info) {
    const id = this.style.id,
      M = info.meter || CT.METERS['4/4'],
      spb = info.spb,
      beats = Math.min(info.beats || M.beats, M.beats),
      o = (this.opts = this.readOpts()),
      cy = o.cymbal;
    if (this.brushes == null) this.brushes = chance(60 / spb < 76 ? 0.4 : 0.15);
    this.br = cy === 'brushes' || (cy === 'auto' && this.brushes);
    const groove =
      id === 'gypsy'
        ? 'gypsyBar'
        : M.id === '3/4'
          ? 'waltzBar'
          : M.id === '12/8'
            ? 'afroBar'
            : M.id === '4/4'
              ? { ballad: 'balladBar', modern: 'modernBar', afro: 'afroBar' }[id] || 'swingBar'
              : null;
    if (!groove) {
      this.meterBar(info);
      return this.flushGuitars();
    }
    this.applyMix();
    this.guests(Object.assign({}, info, { meter: M, beats }));
    this.markPhrase(info.t0, beats * spb);
    const X = this.barContext(info, M, beats);
    // a bar cut short (the last bar of a song) silences the drums where it stops
    this.gateWin = beats < M.beats ? [info.t0 - 0.3 * spb, info.t0 + beats * spb - 0.01, 0] : null;
    try {
      this[groove](X);
    } finally {
      this.gateWin = null;
    }
    this.flushGuitars();
    this.drumBar++;
    this.feelBar++;
    this.barNo++;
  };

  // the phrase for this four-bar stretch, thinned to the comping slider
  P.nextPhrase = function (X, setName) {
    const J = this.jazzState(),
      S = CT.PHRASE_SETS[setName],
      round = Math.floor(X.n / 4);
    if (J.round !== round || J.set !== setName) {
      const L = S.list;
      J.name = S.ordered || round < L.length ? L[round % L.length] : pick(L.filter(x => x !== J.name));
      J.round = round;
      J.set = setName;
      J.thin = null;
    }
    if (!J.thin || J.amt !== X.amt) {
      J.amt = X.amt;
      J.thin = CT.thinPhrase(CT.PHRASES[J.name], S.bpb || 4, S.written, X.amt);
    }
    return J.thin;
  };

  // walk from chord to chord. fn(i, m, first) plays note i beats into the bar; step is the length of a note in beats
  P.walkBar = function (X, step, fn) {
    const J = this.jazzState();
    X.segs.forEach((s, k) => {
      if (!s.c || s.b >= X.beats) return (J.from = null);
      const d = Math.min(s.d, X.beats - s.b),
        c = bassChord(s.c),
        nc = (X.segs[k + 1] && X.segs[k + 1].c) || X.next || s.c,
        total = Math.max(1, Math.round(d / step));
      for (let done = 0; done < total;) {
        // long spans go four notes at a time, the way a bar is walked
        const n = total - done > 5 ? 4 : total - done,
          w = walkLine(c, done + n < total ? c : bassChord(nc), n, J.from, J.bp);
        w.l.forEach((m, i) => fn(s.b + (done + i) * step, m, w.l[i - 1]));
        J.from = J.bp = w.tgt;
        done += n;
      }
    });
  };

  // two notes a bar for each chord, the second on the fifth or leading into the next chord
  P.twoBeatBass = function (X, v) {
    const J = this.jazzState();
    J.from = null;
    X.segs.forEach((s, k) => {
      if (!s.c || s.b >= X.beats) return;
      const c = bassChord(s.c),
        nx = bassChord((X.segs[k + 1] && X.segs[k + 1].c) || X.next || s.c),
        r = nearestNote(c.root, J.bp, 28, 47),
        long = s.d > 2,
        tg = nearestNote(nx.root, r, 28, 47);
      J.bp = r;
      const hold = b => (X.at(b) - X.at(0)) * 0.95;
      this.upright(X.at(s.b), r, hold(Math.min(2, s.d)), v * X.a, { rel: 0.08 });
      if (!long) return;
      const second = nx.root !== c.root && chance(0.4) ? tg + pick([-1, 1]) : nearestNote(c.five, r, 28, 47);
      this.upright(X.at(s.b + 2), second, hold(s.d - 2), v * 0.88 * X.a, { rel: 0.08 });
      if (chance(0.25)) this.upright(X.at(s.b + 1.5), r, 0.12, 0.45);
    });
  };

  // ding, ding-a: a bar of swung ride with the hi-hat on 2 and 4
  P.swingRide = function (d, X, cy) {
    const off = CT.swingFrac(X.info.swing, d.spb),
      at = b => d.t0 + CT.sw8(b, off) * d.spb,
      hit = (b, v) => this.ride(at(b) + this.lean('dr', 0), v, this.br),
      alone = cy === 'hat24';
    if (!alone) {
      [0, 2].forEach(b => this.stir(at(b), 2 * d.spb));
      [0.6, 0.8, 0.62, 0.82].forEach((v, i) => hit(i, v * X.a * (1 + gs() * 0.06)));
      [1, 3].forEach(i => chance(0.88) && hit(i + 0.5, (0.38 + gs() * 0.05) * X.a));
      [0, 2].forEach(i => chance(0.12) && hit(i + 0.5, 0.32 * X.a));
    }
    [1, 3].forEach(i => this.hat(at(i) + this.lean('hh', 0), (alone ? 0.8 : 0.46) * X.a, false, true));
  };

  // ---- walking four, ride and a pushing piano
  P.swingBar = function (X) {
    const { at, a, o } = X;
    const hits =
      o.comp !== 'none' ? this.compPhrase(X, this.nextPhrase(X, this.onArchtop() ? 'swingGuitar' : 'swing'), 4, { arc: () => a }) : [];
    if (o.bass) {
      if (o.feel === 'half') this.twoBeatBass(X, 0.82);
      else {
        const step = o.feel === 'double' ? 0.5 : 1,
          line = [];
        this.walkBar(X, step, (b, m, before) => {
          line.push([b, m, before]);
          this.upright(
            at(b),
            m,
            X.spb * step * (chance(0.12) ? 0.62 : 0.93),
            clamp((Math.round(b / step) % 2 ? 0.8 : 0.74) * a + gs() * 0.04, 0.45, 1)
          );
        });
        // a ghost note between two beats now and then
        const g = step === 1 && chance(0.2) ? pick(line.filter(l => l[2] != null)) : null;
        if (g) this.upright(at(g[0] - 0.5), chance(0.5) ? g[1] : g[2], 0.09, 0.42);
      }
    }
    if (!o.drums) return;
    if (this.midi('Drums') && this.style.midiGroove) return this.inFeel(X.info, o.feel, d => this.midiSwing(d, o.cymbal, hits));
    this.inFeel(X.info, o.feel, d => this.swingRide(d, X, o.cymbal));
    if (X.pos === 0) this.jazzKick(at(0), 0.13);
    const big = hits.filter(h => h.b % 1 > 0.4 && h.v > 0.7);
    if (big.length && chance(0.35)) {
      if (chance(0.5)) this.snare(at(big[0].b) + 0.006, 0.2 * a, true);
      else this.jazzKick(at(big[0].b), 0.2);
    } else if (chance(0.3)) this.snare(at(pick([0.5, 1.5, 2.5])) + 0.006, 0.1, true);
    if (X.n % 8 === 7)
      [
        [2.5, 0.2],
        [3, 0.16],
        [3 + 1 / 3, 0.22],
        [3 + 2 / 3, 0.32]
      ].forEach(x => this.snare(at(x[0]) + 0.004, x[1] * a, x[1] < 0.3));
  };

  // ---- brushes, half-note bass, held chords that move inside
  P.balladBar = function (X) {
    const { at, o, chordAt } = X,
      J = this.jazzState(),
      a = 0.94 + 0.1 * Math.sin((Math.PI * (X.n % 12)) / 11);
    if (o.comp !== 'none') this.compPhrase(X, this.nextPhrase(X, 'ballad'), 4, { arc: () => a, lean: 16, loose: 3.5 });
    if (o.bass && o.feel === 'double') this.walkBar(X, 1, (b, m) => this.upright(at(b), m, X.spb * 0.93, (b % 2 ? 0.72 : 0.7) * a));
    else if (o.bass) {
      J.from = null;
      [0, 1].forEach(h => {
        const b0 = h * 2,
          here = b0 < X.beats && chordAt(b0);
        if (!here) return;
        const c = bassChord(here),
          mid = chordAt(b0 + 1),
          moves = mid && !sameChord(mid, here), // a chord on the second beat of the half
          nx = bassChord((moves ? mid : chordAt(b0 + 2)) || here),
          stay = h && sameChord(chordAt(0), here),
          r = nearestNote(stay ? c.five : c.root, J.bp, 28, 47),
          tg = nearestNote(nx.root, r, 28, 47),
          lead = moves || chance(0.35),
          skip = !lead && chance(0.3);
        J.bp = r;
        this.upright(at(b0), r, (at(b0 + (lead || skip ? 1 : 1.95)) - at(b0)) * 0.97, (h ? 0.66 : 0.75) * a, { lean: 4, rel: 0.09 });
        if (lead) this.upright(at(b0 + 1), moves ? tg : tg + pick([-1, 1, 2]), 0.92 * X.spb, 0.58 * a, { lean: 4 });
        if (skip) this.upright(at(b0 + 1.5), chance(0.5) ? r : tg + pick([-1, 1]), 0.35 * X.spb, 0.5 * a, { lean: 4 });
      });
    }
    if (!o.drums) return;
    if (o.feel === 'double') return this.inFeel(X.info, 'double', d => this.swingRide(d, Object.assign({}, X, { a: 0.8 * a }), o.cymbal));
    if (o.cymbal !== 'hat24') [0, 2].forEach(b => this.stir(at(b) + this.lean('dr', 3), 2 * X.spb));
    for (let i = 0; i < 4 && o.cymbal !== 'hat24'; i++) {
      this.ride(at(i) + this.lean('dr', 3), (i % 2 ? 0.62 : 0.44) * a, this.br);
      if (chance(i % 2 ? 0.7 : 0.15)) this.ride(at(i + 0.5) + this.lean('dr', 3), 0.28 * a, this.br);
    }
    [1, 3].forEach(i => this.hat(at(i) + 0.002, o.cymbal === 'hat24' ? 0.5 : 0.26, false, true));
    if (X.pos === 0) this.jazzKick(at(0), 0.045);
  };

  // ---- three, felt partly in one: the bass alternates open bars with walking ones
  P.waltzBar = function (X) {
    const { at, a, o, spb, n } = X,
      J = this.jazzState();
    const hits = o.comp !== 'none' ? this.compPhrase(X, this.nextPhrase(X, 'waltz'), 3, { arc: () => a }) : [];
    if (o.bass) {
      const only = X.segs.length === 1 && X.beats === 3 ? X.segs[0].c : null;
      if (only && (n % 8 < 4 ? n % 2 === 0 : chance(0.2))) {
        const c = bassChord(only),
          nx = bassChord(X.next || only),
          same = nx.root === c.root,
          r = J.from != null && c.tones.includes(CT.util.mod(J.from, 12)) ? J.from : nearestNote(c.root, J.bp),
          tg = nearestNote(same ? c.five : nx.root, r);
        this.upright(at(0), r, spb * 1.9, 0.82 * a);
        this.upright(at(2), same ? r + (r > 40 ? -5 : 7) : tg + pick([-1, 1, 2]), spb * 0.9, 0.66 * a);
        J.from = J.bp = tg;
      } else
        this.walkBar(X, 1, (b, m, before) => {
          this.upright(at(b), m, spb * 0.92, (b ? 0.7 : 0.8) * a);
          if (b === 2 && before != null && chance(0.18)) this.upright(at(1.5), m, 0.09, 0.42);
        });
    }
    if (!o.drums) return;
    const hat24 = o.cymbal === 'hat24',
      ride = (b, v) => !hat24 && this.ride(at(b) + this.lean('dr', 0), v * a, this.br);
    // 1, 2 and, 3, loosened so no two bars match
    if (!hat24) this.stir(at(0), 3 * spb);
    ride(0, 0.72);
    ride(1, 0.56);
    if (chance(0.8)) ride(1.5, 0.36);
    ride(2, 0.62);
    if (chance(0.22)) ride(2.5, 0.32);
    this.hat(at(1), hat24 ? 0.75 : 0.44, false, true);
    if (hat24 || chance(0.25)) this.hat(at(2), hat24 ? 0.55 : 0.26, false, true);
    if (X.pos === 0) this.jazzKick(at(0), 0.16);
    else hits.filter(h => h.v > 0.66 && h.b % 1 > 0.4 && chance(0.4)).forEach(h => this.jazzKick(at(h.b), 0.17));
    if (chance(0.4)) this.snare(at(pick([0.5, 1.5, 2.5, 2])) + 0.005, 0.1 + 0.08 * Math.random(), true);
    if (n % 16 === 15) [1, 1.5, 2, 2.5].forEach((x, i) => this.snare(at(x) + 0.004, 0.14 + 0.06 * i, i < 3));
  };
})();
