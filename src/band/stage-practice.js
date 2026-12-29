// The practice styles: chords that only hold, and a click. Both play every time signature.
(function () {
  const { addStage, addKit, bassChord, shellUnder } = CT;
  const { mod } = CT.util;

  // Long Notes: the Rhodes strikes softly and a flute-toned organ holds the same chord under it, so it doesn't die away.
  // The lowest note is always the root (or the written bass), for hearing a reharmonization.
  addStage('long', {
    '*'(X) {
      this.eachChord(X, (c, b, d) => {
        const root = 38 + mod(bassChord(c).root - 38, 12),
          N = shellUnder(c, 67),
          t = X.at(b),
          secs = X.at(b + d) - t;
        if (this.plays(0)) this.epiano(t, [root].concat(N), secs * 0.985, 0.46, { spread: 0.006, rel: 0.16 });
        if (this.plays(1)) this.organ(t + 0.01, this.plays(0) ? N : [root + 12].concat(N), secs * 0.97, 0.6, '806000000', { swell: 1.4 });
      });
    }
  });

  // Click on 2 & 4: one recorded cross-stick, the same one every time, exactly on the grid. Other time signatures click where
  // the backbeat falls.
  addStage('click', {
    '*'(X) {
      if (this.opts.drums) X.M.S.forEach(p => p * X.M.q < X.beats - 1e-6 && this.xstick(X.info.t0 + p * X.M.q * X.spb, 0.5));
    }
  });
  addKit('click', {
    files: () => ['drum-core'],
    level: () => 1,
    calls: {
      xstick(t) {
        if (!this.recorded('xstick', 'Drums')) return false;
        CT.playHit(this.ctx, 'xstick', t, -22, 1, this.kitOut || this.drums, null, { fixed: true });
      }
    }
  });
})();
