// Plays single drum hits from the recorded kits (layout in drum-notes.js, loading in recorded.js).
(function () {
  const { pick } = CT.util;
  const PRE = 0.004; // each hit starts this long before its attack
  const rowsOf = inst => {
    for (const s in CT.RECORDED) if (CT.RECORDED[s].notes[inst]) return CT.RECORDED[s].notes[inst];
    return [];
  };
  const amp = db => Math.pow(10, db / 20);

  // One hit at `db` on the scale the kit was recorded at, times `level`: one of the four closest recordings, never
  // the one that just played. o: { rate (playback speed), pan (-1 left to 1 right), gain (louder or
  // softer without changing which recording plays), fixed (the same recording every time) }
  function playHit(ctx, inst, t, db, level, dest, lastRow, o) {
    const sp = CT.recordedSprite(inst);
    if (!sp.buf) return null;
    const fixed = !!o && o.fixed,
      near = rowsOf(inst)
        .slice()
        .sort((a, b) => Math.abs(a[0] - db) - Math.abs(b[0] - db))
        .slice(0, 4),
      row = fixed ? near[0] : pick(near.filter(r => r !== lastRow));
    const s = ctx.createBufferSource(),
      g = ctx.createGain(),
      a = row[3] * amp(db - row[0]) * level * ((o && o.gain) || 1);
    s.buffer = sp.buf;
    s.playbackRate.value = ((o && o.rate) || 1) * (fixed ? 1 : 1 + (Math.random() - 0.5) * 0.006);
    g.gain.value = a;
    s.connect(g);
    if (o && o.pan && ctx.createStereoPanner) {
      const p = ctx.createStereoPanner();
      p.pan.value = o.pan;
      g.connect(p);
      p.connect(dest);
    } else g.connect(dest);
    s.start(Math.max(ctx.currentTime, t - PRE), sp.off + row[1], row[2]);
    return { g, t, row, level: a };
  }

  // A brush circling the snare for `dur` seconds, from a random place in a long recording. It leans into each half.
  function playStir(ctx, t, dur, db, level, dest) {
    const sp = CT.recordedSprite('stir');
    if (!sp.buf) return;
    const row = pick(rowsOf('stir')),
      s = ctx.createBufferSource(),
      g = ctx.createGain(),
      v = g.gain,
      a = row[3] * amp(db - row[0]) * level,
      half = dur / 2,
      t0 = Math.max(ctx.currentTime, t - 0.12),
      usable = row[2] * 0.66, // the end of the recording fades out
      len = Math.min(dur + 0.2, usable);
    s.buffer = sp.buf;
    v.setValueAtTime(0, t0);
    [
      [0.05, 1],
      [half * 0.7, 0.55],
      [half * 1.02, 0.9],
      [half * 1.7, 0.5],
      [dur + 0.05, 0]
    ].forEach(([x, y]) => v.linearRampToValueAtTime(a * y, t + x));
    s.connect(g);
    g.connect(dest);
    s.start(t0, sp.off + row[1] + Math.random() * (usable - len), len + 0.1);
  }

  Object.assign(CT, { playHit, playStir });
})();
