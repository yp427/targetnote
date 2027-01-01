// The recorded upright bass: single notes, and walking lines chosen a whole chord at a time.
(function () {
  const { mod, pick, chance, gauss } = CT.util;
  const LO = 28,
    HI = 52;
  // the closest note of this pitch class
  function nearestNote(pc, ref, lo, hi) {
    let b = null;
    for (let m = lo || LO; m <= (hi || HI); m++) if (mod(m - pc, 12) === 0 && (b == null || Math.abs(m - ref) < Math.abs(b - ref))) b = m;
    return b;
  }
  // The chord as the bass sees it. Over a slash chord the written bass note leads, and the chord's own tones follow.
  function bassChord(c) {
    const Q = CT.QUAL[c.q],
      root = c.bass != null ? c.bass : c.root,
      pcs = [0, Q.third, Q.fifth].map(x => mod(c.root + x, 12));
    return {
      root,
      five: root === c.root ? pcs[2] : c.root,
      tones: pcs.includes(root) ? pcs : pcs.concat([root]),
      scale: CT.scaleOf(c).map(x => mod(c.root + x, 12))
    };
  }
  // n notes from this chord's root to the next chord, picked from many tries: smooth steps, chord tones on the
  // strong beat and a leading note last. Returns { l: notes, tgt: where the next chord should start }.
  function walkLine(c, nx, n, from, prev) {
    const root = from != null && (c.tones || []).includes(mod(from, 12)) ? from : nearestNote(c.root, prev),
      same = nx.root === c.root && nx.tones.join() === c.tones.join();
    let best = null,
      bs = -1e9;
    for (let k = 0; k < 260; k++) {
      const l = [root],
        tgt = same ? nearestNote(pick(c.tones.concat([c.five])), root + pick([-6, 6])) : nearestNote(nx.root, root + pick([-5, 0, 5]));
      for (let i = 1; i < n - 1; i++) l.push(l[i - 1] + pick([-5, -4, -3, -2, -1, 1, 2, 3, 4, 5]));
      if (n > 1) l.push(tgt + pick([-1, 1, 2, -2, 7, -5]));
      let s = Math.random() * 2.2;
      for (let i = 1; i < n; i++) {
        const st = Math.abs(l[i] - l[i - 1]);
        s -= st > 5 ? (st - 4) * 1.4 : st === 0 ? 3 : 0;
        if (l[i] < LO || l[i] > HI) s -= 8;
        s -= Math.max(0, l[i] - 47) * 0.25;
        if (i < n - 1 && !c.scale.includes(mod(l[i], 12))) s -= 5;
        if (i > 1 && Math.sign(l[i] - l[i - 1]) !== Math.sign(l[i - 1] - l[i - 2])) s -= 0.9;
        if (i > 1 && l[i] === l[i - 2]) s -= 1.8;
      }
      if (n === 4 && !c.tones.includes(mod(l[2], 12))) s -= 1.6;
      if (n > 1 && Math.abs(l[n - 1] - tgt) > 2) s -= 1;
      if (s > bs) {
        bs = s;
        best = { l, tgt };
      }
    }
    return best;
  }

  // one note. o: { lean (ms against the beat), rel (s) }
  CT.Band.prototype.upright = function (t, m, dur, v, o) {
    o = o || {};
    if (this.soundOf('bass') !== 'upright') return this.stageBass(t, m, dur, v, { ms: o.lean, rel: o.rel });
    const at = t + this.lean('bass', o.lean == null ? -4 : o.lean, 1.3);
    m = Math.max(LO - 1, Math.min(54, m));
    if (!this.recorded('bass', 'Bass')) return this.roundBass(at, m, dur, v * 0.84 * ((this.style.mix || {}).bass || 1), 0.5, 1);
    CT.playRecorded(this.ctx, 'bass', m, v < 0.5 ? 0 : v < 0.86 ? 1 : 2, at, dur, v * v * 1.25, this.soundBus('bass', 'upright').inp, {
      rel: o.rel || 0.045,
      lp: 900 + 2600 * v,
      cents: gauss() * 3
    });
  };

  Object.assign(CT, { nearestNote, bassChord, walkLine });
})();
