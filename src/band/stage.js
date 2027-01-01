// Plays the Contemporary, Latin and Practice styles a bar at a time. A style's parts are registered with
// CT.addStage(id, { '4/4': fn, '12/8': fn, ... }), one function a time signature, called with the bar X (barContext in
// jazz.js) and the band as `this`; '*' serves every meter. A meter with no function of its own uses the shared groove in meters.js, through
// stageChord and stageBass. The helpers here turn written parts into sound on any chart: drum rows, bass lines in chord
// degrees, and comping phrases that know when each chord applies.
(function () {
  const { gauss, mod } = CT.util;
  const { sameChord, bassChord, nearestNote, pcsOf } = CT;
  const gs = () => gauss() * 0.7;
  const P = CT.Band.prototype;
  const PARTS = {};
  CT.addStage = (id, parts) => (PARTS[id] = parts);
  // written phrases one after the other, each `len` beats long
  CT.inTurn = (len, ...lists) => lists.flatMap((l, i) => l.map(e => [e[0] + i * len].concat(e.slice(1))));

  P.stageBar = function (info) {
    const st = this.style,
      M = info.meter || (st.triplets ? CT.TRIPLETS : CT.METERS['4/4']),
      part = PARTS[st.id][M.id] || PARTS[st.id]['*'],
      beats = Math.min(info.beats || M.beats, M.beats),
      o = (this.opts = this.readOpts());
    if (!part) {
      this.meterBar(Object.assign({}, info, { meter: M }));
      return this.flushGuitars();
    }
    this.applyMix();
    this.markPhrase(info.t0, beats * info.spb);
    this.br = o.cymbal === 'brushes';
    this.guests(Object.assign({}, info, { meter: M, beats }));
    const X = this.barContext(info, M, beats),
      pulses = M.unit === 8, // written in eighths of the bar's own meter
      u = pulses ? M.q : 1,
      swing16 = Math.max(st.swing16 || 0.5, st.shuffle16 ? CT.swingFrac(info.swing || 0, info.spb) : 0);
    if (st.shuffle16) X.off = 0.5;
    // where a beat falls: the style's own lean on the sixteenths, then the Shuffle option on the eighths (shuffle16: on
    // the sixteenths too)
    const place = b => {
      const e = Math.floor(b * 2 + 1e-6) / 2,
        x = Math.abs(b - e - 0.25) < 0.02 ? e + 0.5 * swing16 : b,
        beat = Math.floor(x + 1e-6),
        r = x - beat;
      return X.off === 0.5 ? x : beat + (r < 0.5 ? (r / 0.5) * X.off : X.off + ((r - 0.5) / 0.5) * (1 - X.off));
    };
    const rows = (st.players || []).map(p => (p.row === 'organ' ? 'extras' : p.row));
    Object.assign(X, {
      u,
      len: beats / u, // the bar's length in the units its parts are written in: beats, or pulses in eighth meters
      full: M.beats / u,
      place: pulses ? b => b * u : place,
      at: b => info.t0 + X.place(b) * info.spb,
      sec: Math.floor(this.barNo / 8) % 2, // the second eight bars of every sixteen open up
      sec4: Math.floor(this.barNo / 4) % 2, // the second four of every eight
      busy: rows.map(r => o[CT.rowOpt('b', r)]), // how busy each of the style's own instruments is
      on: (i, q) => q == null || q <= X.busy[i] + 1e-6
    });
    this.gateWin = beats < M.beats ? [info.t0 - 0.3 * info.spb, info.t0 + beats * info.spb - 0.01, 0] : null;
    if (o.drums) [0, 2].forEach(b => this.stir(info.t0 + (b * beats * info.spb) / 4, (beats * info.spb) / 2));
    try {
      part.call(this, X);
    } finally {
      this.gateWin = null;
    }
    this.flushGuitars();
    this.drumBar++;
    this.feelBar++;
    this.barNo++;
  };

  Object.assign(P, {
    // is the style's first (0) or second (1) chord instrument switched on?
    plays(i) {
      const p = (this.style.players || [])[i];
      return !!p && (p.row === 'organ' ? CT.extraOn(this.opts, 'organ') : !!this.opts[p.row]);
    },

    // ---- drums: rows of 1 to 9 for how hard, '.' for a rest. ms moves one drum against the beat.
    // k kick, s snare, g ghost, x cross-stick, h closed hat, o open hat, p foot hat, r ride, n snap,
    // t tambourine, c crash, f tom.
    drumRows(X, rows, ms) {
      const o = this.opts,
        st = this.style,
        tamb = CT.extraOn(o, 'tamb');
      if (!o.drums) rows = { t: rows.t || '' };
      if (!tamb) rows = Object.assign({}, rows, { t: '' });
      // the MIDI kit plays the older groove of the styles that had one
      if (o.drums && this.midi('Drums') && st.midiGroove && X.M.id === '4/4') {
        const n = this.drumBar,
          cymbal = this.timekeeper(X);
        if (st.id === 'funk') this.funkSetup();
        this.inFeel(X.info, o.feel, d => this.drumPart(d, { cymbal }));
        this.drumBar = n;
        rows = { t: rows.t || '' };
      }
      this.inFeel(X.info, st.feels && !st.feels.length ? 'four' : o.feel, d => {
        for (const k in rows) {
          const row = rows[k].replace(/[ |]/g, '');
          [...row].forEach((c, i) => {
            if (c === '.') return;
            const b = (i * X.full) / row.length,
              v = (+c / 9) * X.a * (1 + gs() * 0.06);
            this.drumStroke(k, d.t0 + X.place(b) * d.spb + this.lean('d' + k, (ms && ms[k]) || 0, 0.7), v, b, X);
          });
        }
      });
    },
    // The drums setting. The mix plays the hat and the ride where they are written; a part without a ride moves its hats to
    // the ride for the second eight bars of every sixteen.
    timekeeper(X) {
      const cy = this.opts.cymbal;
      return cy !== 'auto' || this.style.rides ? cy : X.sec ? 'ride' : 'hat';
    },
    drumStroke(k, t, v, b, X) {
      const cy = this.timekeeper(X);
      if (this.br && 'hor'.includes(k)) return; // the brush circles keep the time
      if ('hor'.includes(k)) {
        if (cy === 'none') return;
        if (k !== 'r' && cy === 'ride') return X.u !== 1 || (b * 2) % 1 === 0 ? this.ride(t, Math.min(v * 0.9, 0.7)) : null;
        if (k === 'r' && cy === 'hat') k = 'h';
      }
      if (k === 'g') this.snare(t, v, true);
      else if (k === 'o') this.hat(t, v, true);
      else if (k === 'p') this.hat(t, v, false, true);
      else this[{ k: 'kick', s: 'snare', x: 'xstick', h: 'hat', r: 'ride', n: 'snap', t: 'tamb', c: 'crash', f: 'tom' }[k]](t, v);
    },

    // ---- bass: [beat, length, degree, touch]. Degrees R 2 3 4 5 6 7 8, -5 and -7 below the root, b5; '<' leans a half
    // step under the next root, '>' over it, '<<' a whole step under, n is the next root, X a dead note.
    // pick(c, next, moves) gives the line for a whole bar on chord c. o: { ms, lo (lowest root), legato }
    bassLine(X, pick, o) {
      if (!this.opts.bass) return;
      o = o || {};
      const upright = this.soundOf('bass') === 'upright',
        lo = o.lo || (upright ? 31 : 28),
        hi = upright ? 45 : 52;
      X.segs.forEach((s, k) => {
        const from = s.b / X.u;
        if (!s.c || from >= X.len - 1e-6) return;
        const len = Math.min(s.d / X.u, X.len - from),
          nc = (X.segs[k + 1] && X.segs[k + 1].c) || X.next || s.c,
          c = bassChord(s.c),
          next = bassChord(nc),
          moves = next.root !== c.root,
          r = lo + mod(c.root - lo, 12),
          nr = nearestNote(next.root, r, 28, 48);
        let L = pick(s.c, nc, moves);
        if (this.opts.feel === 'half' && !(this.style.feels && !this.style.feels.length))
          L = [[0, X.full * 0.72, 'R', 0.8]].concat(moves ? [[X.full * 0.875, X.full * 0.11, '<', 0.55]] : []);
        if (len < X.full - 1e-6) {
          // a chord that lasts part of the bar takes the start of the line, and leads on if there is time
          const lead = X.full / 8;
          L = L.filter(e => e[0] < len - 0.1).map(e => [e[0], Math.min(e[1], len - e[0]), e[2], e[3]]);
          if (!L.length || L[0][0] > 0.3) L.unshift([0, Math.min(len, L.length ? L[0][0] : len) * 0.9, 'R', 0.78]);
          if (moves && len >= X.full / 2 - 1e-6) {
            L = L.filter(e => !e[0] || e[0] < len - lead - 0.01);
            const last = L[L.length - 1];
            last[1] = Math.min(last[1], len - lead - last[0]);
            L.push([len - lead, lead * 0.9, '<', 0.55]);
          }
        }
        L.forEach(([b, d, g, v]) => {
          const t = X.at(from + b),
            secs = (X.at(from + b + d) - t) * (o.legato || 0.93),
            touch = v * X.a * (1 + gs() * 0.05);
          if (g === 'X') return this.deadNote(t, r, v);
          const m = g === '<' ? nr - 1 : g === '>' ? nr + 1 : g === '<<' ? nr - 2 : g === 'n' ? nr : this.degree(s.c, c, g, r, hi);
          this.stageBass(t, m, secs, touch, o);
        });
      });
    },
    // the note for a degree. Over a slash chord only the written bass, its octave and the chord's own root are safe.
    degree(c, b, g, r, hi) {
      const Q = CT.QUAL[c.q],
        fit = m => (m > hi ? m - 12 : m);
      if (g === 'R') return r;
      if (g === '8') return r + 12 > hi ? r : r + 12;
      if (b.root !== mod(c.root, 12)) return /5/.test(g) ? fit(r + mod(c.root - b.root, 12)) : r;
      const sev = pcsOf(c)
        .map(p => mod(p - c.root, 12))
        .find(x => x > 8);
      const iv = {
        2: 2,
        3: Q.third,
        4: 5,
        b5: 6,
        5: Q.fifth,
        6: Q.third === 4 && Q.fifth === 7 ? 9 : Q.fifth,
        7: sev == null ? Q.fifth : sev
      };
      if (g[0] === '-') return r + iv[g.slice(1)] - 12 < 28 ? r : r + iv[g.slice(1)] - 12;
      return fit(r + iv[g]);
    },

    // ---- chords: a written phrase over `bars` bars. Each entry: [beat, length, touch, what, how busy the slider must
    // be, more]. fn(t, chord, seconds, touch, entry) plays it. i: which instrument (0 or 1) the slider asks about.
    // o.cover: an entry to play at the start of any chord the phrase leaves out, for the styles that hold their chords.
    phrase(X, i, list, bars, fn, o) {
      o = o || {};
      const from = (X.n % bars) * X.full,
        who = o.who || 'comp' + i;
      if (o.cover) {
        const hits = list.filter(e => X.on(i, e[4])).map(e => e[0] - from);
        list = list.concat(
          X.segs
            .filter(s => s.c && s.b < X.beats - 1e-6 && !hits.some(b => b * X.u > s.b - 0.6 && b * X.u < s.b + s.d - 0.6))
            .map(s => [from + s.b / X.u, Math.min(o.cover[1], s.d / X.u)].concat(o.cover.slice(2)))
        );
      }
      list.forEach(e => {
        const b = e[0] - from;
        if (b < -1e-6 || b >= X.len - 1e-6 || !X.on(i, e[4])) return;
        const B = b * X.u,
          here = X.chordAt(B),
          next = X.chordAt(B + 0.55),
          early = X.u === 1 ? b % 1 > 0.4 : b % 3 > 1.9, // struck just before a change, so it belongs to the new chord
          c = !sameChord(next, here) && early ? next : here;
        if (!c) return;
        const t = X.at(b) + this.lean(who, o.ms == null ? 2 : o.ms, o.loose || 1.6),
          end = Math.min(b + e[1], X.lasts(B, c) / X.u);
        fn.call(this, t, c, Math.max(0.07, X.at(end) - X.at(b)), e[2] * X.a * (1 + gs() * 0.04), e);
      });
    },
    // piano: `what` is the top note, `more` a crushed note a half step under it
    pianoHits(X, i, list, bars, o) {
      this.phrase(
        X,
        i,
        list,
        bars,
        (t, c, secs, v, e) => {
          const N = CT.shellUnder(c, e[3]);
          if (e[5]) this.pianoKey(t - 0.045 - Math.random() * 0.02, N[N.length - 1] - 1, 0.055, v * 0.6, 0.04);
          this.pianoChord(t, N, secs, v, { rel: (o && o.rel) || 0.14 });
        },
        o
      );
    },
    // Rhodes: `what` is a voicing type and `more` where the top note goes (pianoVoicing in voicings.js)
    rhodesHits(X, i, list, bars, roll, o) {
      const J = this.jazzState();
      this.phrase(
        X,
        i,
        list,
        bars,
        (t, c, secs, v, e) =>
          this.epiano(t, CT.pianoVoicing(J, c, e[3], e[5] || 0), secs, v, {
            spread: roll && e[1] > 1.4 && Math.random() < roll ? 0.018 + Math.random() * 0.012 : 0
          }),
        o
      );
    },
    // every chord of the bar in turn: fn(chord, start, length, next chord, is it the same as the one before)
    eachChord(X, fn) {
      X.segs.forEach((s, k) => {
        if (!s.c || s.b >= X.beats - 1e-6) return;
        const from = s.b / X.u;
        fn.call(this, s.c, from, Math.min(s.d / X.u, X.len - from), (X.segs[k + 1] && X.segs[k + 1].c) || X.next || s.c);
      });
    },

    // ---- one chord on the style's own instruments: odd meters, and a song's last chord (o.rolled)
    stageChord(t, c, dur, vel, o) {
      const end = !!(o && o.rolled),
        v = end ? 0.52 : Math.min(0.75, vel * 1.6),
        J = this.jazzState();
      let done = false;
      (this.style.players || []).forEach((p, i) => {
        if (!this.plays(i) || (done && !end && p.row !== 'guitar')) return;
        done = true;
        const roll = end ? { spread: 0.03, rel: 0.5 } : null;
        if (p.kind === 'rhodes') this.epiano(t, CT.pianoVoicing(J, c, end ? 'd' : 'A', 0), dur, v, roll);
        else if (p.kind === 'piano') this.pianoChord(t, end ? CT.shellUnder(c, 67) : CT.pianoVoicing(J, c, 'A', 0), dur, v, roll);
        else if (p.kind === 'organ') this.organ(t, CT.organPad(c, 68), Math.min(dur, 6), v * 1.1, p.stops, end ? { roll: 0.02 } : null);
        else if (p.kind === 'clav')
          CT.shellUnder(c, 66).forEach((m, k) => this.clav(t + k * 0.002, m, Math.min(dur, end ? 1 : 0.3), v * 1.1));
        else if (p.kind === 'heavy') this.hit(p.bus, 'heavy', t, CT.powerChord(c), dur, v * 1.4, 'd', end ? { rel: 0.4 } : null);
        else this.hit(p.bus, p.sound || p.kind, t, this.gripFor(c, !end), dur, v, 'd', end ? { sp: 0.02, rel: 0.2 } : null);
      });
      if (end) {
        this.guestEnd(t, c, dur);
        this.flushGuitars();
      }
    },

    // the last chord of a song. The kit's own ending is in stage-kits.js.
    stageEnd(info) {
      const c = info.chord,
        o = (this.opts = this.readOpts());
      if (!this.master || !c || this.style.id === 'click') return;
      const t = info.t0;
      if (o.drums && !this.style.noDrums) this.kitEnd(t) || (this.kick(t, 0.7), this.crash(t, 0.4));
      if (o.bass && this.style.bass) {
        const root = bassChord(c).root,
          lo = this.soundOf('bass') === 'upright' ? 31 : 28;
        this.stageBass(t, lo + mod(root - lo, 12), info.ring * 0.7, 0.78, { rel: 0.4 });
      }
      this.stageChord(t + 0.01, c, Math.min(info.ring, 5), 0.5, { rolled: true });
    }
  });
})();
