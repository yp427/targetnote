// The bass part of Lo-fi, on the synthesized bass. The jazz styles walk in upright.js, the others in stage-*.js.
(function () {
  const { mod, chance } = CT.util;
  const { swingFrac } = CT;

  Object.assign(CT.Band.prototype, {
    bassPart(info, feel) {
      if (feel === 'half') return this.halfBass(info);
      this.inFeel(info, feel, d => this.styleBass(d));
    },

    styleBass(d) {
      const spb = d.spb,
        T = b => d.t0 + b * spb,
        ch = d.chord,
        rootM = 36 + mod(ch.root, 12),
        off = swingFrac(d.swing, spb);
      const lag = 0.018;
      this.bassNote(T(0) + lag, rootM, spb * 1.9, 0.85, 'lofi');
      if (chance(0.55)) this.bassNote(T(2 + off) + lag, chance(0.5) ? rootM + ch.fifth : rootM + 12, spb * 1.2, 0.7, 'lofi');
    },

    halfBass(info) {
      // one long root per bar with a pickup now and then, under the stretched groove
      const id = this.style.id,
        spb = info.spb,
        T = b => info.t0 + b * spb,
        ch = info.chord,
        rootM = 36 + mod(ch.root, 12),
        lag = 0.018;
      this.bassNote(T(0) + lag, rootM, spb * 2.8, 0.9, id);
      if (chance(0.5))
        this.bassNote(T(3 + swingFrac(info.swing, spb)) + lag, chance(0.5) ? rootM + ch.fifth : rootM + 12, spb * 0.45, 0.6, id);
    }
  });
})();
