// The guitarists of the Contemporary, Latin and Practice styles. A part collects its strokes for a bar with hit(), and
// flushGuitars() plays them, so each one ends when the hand moves to the next, also across the barline.
(function () {
  const { gauss, mod } = CT.util;
  const gs = () => gauss() * 0.7;
  const P = CT.Band.prototype;
  // by the kind of guitar: its recordings, how bright (lp + lpv x touch), which loudness set a touch takes, how much
  // those recordings need turning down to sit level (scale), and the noise of fingers leaving the strings (lift)
  const KINDS = {
    clean: { inst: 'sge', sets: v => (v > 0.6 ? 1 : 0), scale: [0.652, 0.321], lift: 0.03, lp: 1500, lpv: 1500 },
    chop: { inst: 'sge', sets: v => (v > 0.7 ? 1 : 0), scale: [0.652, 0.321], lift: 0.03, lp: 1000, lpv: 1200 },
    crunch: { inst: 'sge', sets: v => (v > 0.45 ? 1 : 0), scale: [0.652, 0.321], lift: 0.04, lp: 2000, lpv: 3000 },
    strat: { inst: 'strat', scale: [0.466], strings: true, near: 1, lp: 2800, lpv: 3800 },
    heavy: { inst: 'dg', sets: v => (v > 0.45 ? 1 : 0), scale: [1, 1], near: 1, lp: 3200, lpv: 3800 },
    archtop: { inst: 'sge', sets: v => (v > 0.6 ? 1 : 0), scale: [0.652, 0.321], lift: 0.03, lp: 3000, lpv: 2000 },
    steel: { inst: 'steel', sets: v => (v < 0.45 ? 0 : v < 0.78 ? 1 : 2), scale: [1, 1, 1], strings: true, near: 1, lp: 3500, lpv: 6500 },
    nylon: { inst: 'nylon', near: 1 }
  };

  // grip: [string, note] pairs. how: 'd' down, 'u' up, 'm' palm muted, 'c' dead strings, 'p' picked one at a time.
  // x: { sp (s a string), rel, ring (how long a muted string sounds) }. who: the style's own bus, played as kind (one of KINDS)
  // unless another sound is chosen for its row; or a row, which plays as its sound.
  P.hit = function (who, kind, t, grip, dur, v, how, x) {
    const row = who === 'two' || who === 'guitar' ? who : this.rowOfBus(who),
      sound = this.soundOf(row);
    if (who === row || !this.ownSound(row)) {
      who = row;
      kind = CT.guitarKinds[sound];
      if (kind === 'heavy' && how !== 'p') grip = fifths(grip);
    }
    const g = this.gtrs[who] || (this.gtrs[who] = { L: [], held: [] });
    Object.assign(g, { kind, row, bus: () => (who === row ? this.soundBus(row, sound) : this.rb[who]) });
    g.L.push(Object.assign({ t, grip, dur, v, how: how || 'd' }, x));
  };

  // a full chord turns to mud in a driven amp: keep its lowest note with the fifth and octave over it
  function fifths(grip) {
    const low = Math.min(...grip.map(g => g[1])),
      keep = grip.filter(([, m]) => [0, 7].includes(mod(m - low, 12)));
    return grip.length < 3
      ? grip
      : keep.length > 1
        ? keep
        : grip
            .slice()
            .sort((a, b) => a[1] - b[1])
            .slice(0, 2);
  }
  // does stroke z stop stroke s? A picked note only stops an earlier note on the same string.
  const stops = (z, s) => s.how !== 'p' || z.how !== 'p' || z.grip.some(g => s.grip.some(h => h[0] === g[0]));

  P.flushGuitars = function () {
    for (const who in this.gtrs) {
      const g = this.gtrs[who],
        K = KINDS[g.kind],
        L = g.L.sort((a, b) => a.t - b.t);
      g.L = [];
      // strings still ringing from the bar before
      g.held = g.held.filter(s => {
        const z = L.find(z => z.t > s.t + 0.012 && stops(z, s));
        if (!z) return L.length === 0 || s.end > L[0].t;
        if (z.t < s.end)
          s.notes.forEach(n => {
            const at = Math.max(n.t + 0.01, z.t - 0.012);
            n.g.gain.cancelScheduledValues(at);
            n.g.gain.setTargetAtTime(0, at, 0.018);
          });
        return false;
      });
      L.forEach((s, i) => {
        const nx = L.slice(i + 1).find(z => z.t > s.t + 0.012 && stops(z, s)),
          end = nx ? Math.min(s.t + s.dur, nx.t - (nx.how === 'p' ? 0 : 0.012)) : s.t + s.dur,
          notes = this.stroke(g.kind, K, g.bus().inp, s, end, nx, g.row);
        if (!nx) g.held.push({ t: s.t, end, how: s.how, grip: s.grip, notes });
      });
    }
  };

  P.stroke = function (kind, K, dest, s, end, nx, row) {
    const g = s.grip.slice().sort((a, b) => b[0] - a[0]),
      midi = this.midi('Guitar', row),
      out = [];
    if (!midi && !CT.hasRecorded(K.inst)) {
      if (s.how !== 'c') g.forEach(([, m]) => this.rhodes(s.t, m, s.how === 'm' ? 0.1 : end - s.t, s.v * 0.35));
      return out;
    }
    if (s.how === 'u') g.reverse();
    // the pick takes time to cross the strings: about 24 ms for a chord left to ring, less for a chop
    const nylon = kind === 'nylon',
      wide =
        s.sp != null ? s.sp * (g.length - 1) : nylon ? 0.012 : s.how === 'm' || s.how === 'c' ? 0.007 : end - s.t < 0.3 ? 0.012 : 0.024,
      step = wide / Math.max(1, g.length - 1),
      full = Math.pow(3 / Math.max(3, g.length), 0.4);
    let x = s.t - (nylon ? 0 : wide * 0.35);
    if (midi && g.length > 1) this.midiScrape(s.t - 0.01, s.v, row);
    g.forEach(([string, m], j) => {
      // each string stops on its own as the finger lifts
      const off = end + (nx && end > nx.t - 0.03 ? 0 : Math.random() * 0.02);
      if (midi) {
        const dur = s.how === 'c' ? 0.02 : s.how === 'm' ? 0.09 : off - x;
        out.push(this.midiString(m, x, dur, (0.2 + 0.45 * s.v) * (s.how === 'c' ? 0.3 : 0.9), s.rel || 0.03, row));
      } else if (nylon) {
        // fingers pluck the strings nearly together, the top one a little stronger
        const e = s.v * (j === g.length - 1 ? 1.08 : 0.86) * (1 + gs() * 0.06);
        out.push(
          CT.playRecorded(this.ctx, 'nylon', m, 0, x, off - x, 0.2 + 0.45 * e, dest, {
            soft: 0.006,
            rel: s.rel || 0.045,
            near: 1,
            cents: gs() * 1.5
          })
        );
      } else {
        const e = s.v * full * (s.how === 'u' ? 1 - 0.12 * j : 0.88 + 0.05 * j) * (1 + gs() * 0.09),
          set = K.sets ? K.sets(s.v) : 0,
          q = {
            str: K.strings ? string : null,
            cents: gs() * 2.5,
            lp: K.lp + K.lpv * s.v,
            dull: 420,
            near: K.near || 0,
            rel: s.rel || 0.016 + Math.random() * 0.01
          };
        if (s.how === 'm') Object.assign(q, { dec: (s.ring || 0.07) * (0.85 + Math.random() * 0.3), lp: 900 + 1200 * s.v });
        if (s.how === 'c') Object.assign(q, { dec: 0.011, lp: 2600 });
        out.push(CT.playRecorded(this.ctx, K.inst, m, set, x, off - x, e * K.scale[set] * (s.how === 'c' ? 0.9 : 1), dest, q));
        // the string brushing the fingertip on the way out
        if (K.lift && 'dup'.includes(s.how) && off - x > 0.12 && j % 2 === 0)
          CT.playRecorded(this.ctx, 'srel', m, 0, off - 0.004, 0.25, e * K.lift * 1.293, dest, { rel: 0.05 });
      }
      x += step * (0.7 + Math.random() * 0.6);
    });
    return out.filter(Boolean);
  };

  // ---- grips
  // three strings high on the neck, or four in the middle, moving as little as the hand can
  P.gripFor = function (c, light, dir) {
    const s = CT.nextShape(this.hand, c, light, dir || 0),
      strings = s.strings || [5, 4, 3, 2, 1].slice(-s.notes.length);
    return s.notes.map((m, i) => [strings[i], m]);
  };
  // a power chord, root on the sixth or fifth string
  function power(c) {
    const r6 = 40 + mod(c.root - 4, 12),
      r5 = 45 + mod(c.root - 9, 12),
      five = CT.QUAL[c.q].fifth;
    return r6 <= 45
      ? [
          [6, r6],
          [5, r6 + five],
          [4, r6 + 12]
        ]
      : [
          [5, r5],
          [4, r5 + five],
          [3, r5 + 12]
        ];
  }
  // two notes of the chord a third to a sixth apart, the upper one nearest `top`
  function pair(c, top, strings) {
    const Q = CT.QUAL[c.q],
      tones = [...new Set(CT.pcsOf(c).concat([mod(c.root + Q.third, 12), mod(c.root + Q.fifth, 12)]))],
      hi = CT.nearTone(tones, top, 55, 78);
    for (let m = hi - 3; m > hi - 10; m--)
      if (tones.includes(mod(m, 12)))
        return [
          [strings[0], m],
          [strings[1], hi]
        ];
    return [[strings[1], hi]];
  }
  Object.assign(CT, { powerChord: power, chordPair: pair });
})();
