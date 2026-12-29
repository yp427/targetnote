// The guitarist's hands: chord shapes a hand can hold on the neck, strokes across the strings, and the sound of the
// strings when the hand lets go. The recordings are single notes, so everything a real chord does between and
// across the strings has to be played here. The archtop of the jazz styles uses it directly, the guitars of the
// other styles through guitars.js.
(function () {
  const { mod, clamp, gauss } = CT.util;
  const gs = () => gauss() * 0.7;
  const { pcsOf } = CT;
  const Q = c => CT.QUAL[c.q];
  const OPEN = { 6: 40, 5: 45, 4: 50, 3: 55, 2: 59, 1: 64 };
  // four strings next to each other, as in Wes Montgomery's block chords, and the same without the lowest string
  const FULL = [
      [5, 4, 3, 2],
      [4, 3, 2, 1]
    ],
    LIGHT = [
      [4, 3, 2],
      [3, 2, 1]
    ];
  const shapes = {};

  // Every shape for this chord on these strings: four frets at most, no two notes closer than a minor third, the
  // third and the seventh (or sixth) in it. Each is { notes, strings, pos, miss }.
  function shapesFor(c, light) {
    const id = c.root + c.q + light;
    if (shapes[id]) return shapes[id];
    const P = pcsOf(c),
      root = mod(c.root, 12),
      all = [...new Set(P.concat([root, mod(c.root + Q(c).fifth, 12)]))],
      third = mod(c.root + Q(c).third, 12),
      seventh = P.find(p => [9, 10, 11].includes(mod(p - c.root, 12))),
      must = [third, seventh].filter(p => p != null),
      out = [];
    (light ? LIGHT : FULL).forEach(strings => {
      (function go(i, g, lo, hi) {
        if (i === strings.length) {
          const pcs = [...new Set(g.map(m => mod(m, 12)))];
          if (must.some(p => !pcs.includes(p)) || pcs.length < Math.min(g.length, all.length)) return;
          out.push({ notes: g, strings, pos: lo, miss: P.filter(p => !pcs.includes(p)).length });
          return;
        }
        for (let f = 1; f <= 14; f++) {
          const m = OPEN[strings[i]] + f,
            l = Math.min(lo, f),
            h = Math.max(hi, f);
          if (h - l > 3 || !all.includes(mod(m, 12)) || (i && m - g[i - 1] < 3)) continue;
          go(i + 1, g.concat([m]), l, h);
        }
      })(0, [], 99, 0);
    });
    return (shapes[id] = out);
  }

  // The next shape: its top note goes where the line goes, and the hand moves as little as it can.
  // J.top is the last top note, J.fret where the hand is.
  function nextShape(J, c, light, dir) {
    const id = c.root + c.q + !!light;
    if (!dir && J.held && J.held.id === id) return J.held.shape; // the hand stays where it is
    let tgt = J.top + dir * 2;
    if (tgt > 74) tgt = 71;
    if (tgt < 62) tgt = 65;
    let list = shapesFor(c, !!light);
    if (!list.length) list = shapesFor(c, true);
    if (!list.length) return { notes: CT.pianoVoicing(J, c, 'g', dir), pos: 6 };
    const top = s => s.notes[s.notes.length - 1],
      cost = s =>
        Math.abs(top(s) - tgt) +
        (top(s) > 76 ? 8 : 0) +
        (s.notes[0] < 50 ? (50 - s.notes[0]) * 1.2 : 0) +
        Math.abs(s.pos - (J.fret || 6)) * 0.35 +
        s.miss * 1.6 +
        Math.random() * 0.6;
    const s = list.map(x => [cost(x), x]).sort((a, b) => a[0] - b[0])[0][1];
    J.top = top(s);
    J.fret = s.pos;
    J.held = { id, shape: s };
    return s;
  }
  const archtopGrip = (J, c, light, dir) => nextShape(J, c, light, dir).notes;

  Object.assign(CT.Band.prototype, {
    onArchtop() {
      return this.opts.comp === 'guitar' && !!this.rb.g1 && (this.midi('Guitar') || CT.hasRecorded('sge'));
    },

    // The fingers come up: each string dies over a few hundredths of a second, not all at once, with the soft
    // noise of skin leaving it.
    liftGrip(at) {
      (this.grip || []).forEach(n => {
        if (n.end <= at || n.t >= at) return; // it has already let go
        const t = at + Math.random() * 0.012;
        n.g.gain.cancelScheduledValues(t);
        n.g.gain.setTargetAtTime(0, t, n.kit.rel);
        n.src.stop(t + 0.2);
        if (n.off) n.off.src.stop(at); // its own release was planned for later
        this.fingersOff(n.kit, n.midi, t, n.e, n.dest);
      });
      this.grip = [];
    },
    fingersOff(kit, m, t, e, dest) {
      if (!kit.release || this.midi('Guitar')) return null;
      return CT.playRecorded(this.ctx, kit.release, m, 0, t, null, (0.5 + 0.5 * e) * (0.8 + Math.random() * 0.4), dest);
    },

    // One stroke. Down from the low string, up from the high string, about 25 ms from first to last with the thumb.
    // kit: { notes, release, soft, rel, perString } (guitars.js). o: { sp (s between strings), rel, up, dest }
    guitarStroke(t, shape, dur, v, kit, o) {
      this.liftGrip(t - 0.035 - Math.random() * 0.025);
      const notes = shape.notes,
        n = notes.length,
        midi = this.midi('Guitar'),
        order = notes.map((m, i) => i);
      if (midi) this.midiScrape(t - 0.01, v);
      if (o.up) order.reverse();
      let x = t - 0.008;
      order.forEach(i => {
        const e = clamp(v * (i === n - 1 ? 1.12 : 0.8 + 0.06 * i) * (o.up && i === 0 ? 0.75 : 1) * (1 + gs() * 0.09), 0.1, 1),
          end = t + dur + Math.random() * 0.02;
        const note = midi
          ? this.midiString(notes[i], x, end - x, 0.2 + 0.45 * e, o.rel || kit.rel)
          : CT.playRecorded(this.ctx, kit.notes, notes[i], e < 0.55 ? 0 : 1, x, end - x, 0.2 + 0.45 * e, o.dest, {
              soft: kit.soft,
              rel: o.rel || kit.rel,
              str: kit.perString && shape.strings ? shape.strings[i] : null,
              near: kit.near,
              cents: gs() * 3
            });
        if (note)
          this.grip.push(
            Object.assign(note, {
              kit,
              dest: o.dest,
              midi: notes[i],
              e,
              end,
              off: o.rel ? null : this.fingersOff(kit, notes[i], end, e, o.dest)
            })
          );
        x += o.sp * (0.65 + Math.random() * 0.7);
      });
    },

    archtopChord(t, notes, dur, v, o) {
      o = o || {};
      this.guitarStroke(t, { notes }, dur, v, CT.GUITARS.archtop, {
        sp: o.sp || (o.up ? 0.0065 : 0.0085),
        up: o.up,
        rel: o.rel,
        dest: this.rb.g1.inp
      });
    }
  });

  Object.assign(CT, { archtopGrip, nextShape });
})();
