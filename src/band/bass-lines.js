// Bass parts for the synthesized bass, one line per style. The jazz styles walk in upright.js.
(function () {
  const { mod, chance } = CT.util;
  const { swingFrac, sw8, s16b } = CT;

  Object.assign(CT.Band.prototype, {
    bassPart(info, feel) {
      if (feel === 'half') return this.halfBass(info);
      this.inFeel(info, feel, d => this.styleBass(d));
    },

    styleBass(d) {
      const id = this.style.id,
        spb = d.spb,
        T = b => d.t0 + b * spb,
        ch = d.chord,
        rootM = 36 + mod(ch.root, 12),
        off = swingFrac(d.swing, spb);
      if (id === 'lofi') {
        const lag = 0.018;
        this.bassNote(T(0) + lag, rootM, spb * 1.9, 0.85, 'lofi');
        if (chance(0.55)) this.bassNote(T(2 + off) + lag, chance(0.5) ? rootM + ch.fifth : rootM + 12, spb * 1.2, 0.7, 'lofi');
      } else if (id === 'bossa') {
        this.bossaBass(d, b => T(sw8(b, off)));
      } else if (id === 'rock') {
        this.rockBass(d, off);
      } else if (id === 'rnb') {
        this.bassNote(T(0), rootM, spb * 2.9, 0.95, 'rnb');
        if (chance(0.45)) this.bassNote(T(3), rootM + (chance(0.5) ? 12 : ch.fifth), spb * 0.9, 0.7, 'rnb');
      } else {
        const s16 = n => T(s16b(n, d.swing, spb));
        // locked to the kick, with the same note choices for the whole phrase
        const F = this.fk || this.funkSetup(),
          iv = { R: 0, 8: 12, 5: ch.fifth };
        F.kicks.forEach((n, i) => this.bassNote(s16(n), rootM + iv[F.bassNotes[i] || 'R'], spb * 0.2, 0.9, 'funk'));
        if (F.pickup) this.bassNote(s16(15), rootM + 10 > 50 ? rootM : rootM + 10, spb * 0.16, 0.6, 'funk');
      }
    },

    halfBass(info) {
      // one long root per bar with a pickup now and then, under the stretched groove
      const id = this.style.id,
        spb = info.spb,
        T = b => info.t0 + b * spb,
        ch = info.chord,
        rootM = 36 + mod(ch.root, 12),
        lag = id === 'lofi' ? 0.018 : 0;
      this.bassNote(T(0) + lag, rootM, spb * (id === 'funk' ? 1.2 : 2.8), 0.9, id);
      if (chance(0.5))
        this.bassNote(T(3 + swingFrac(info.swing, spb)) + lag, chance(0.5) ? rootM + ch.fifth : rootM + 12, spb * 0.45, 0.6, id);
    }
  });
})();
