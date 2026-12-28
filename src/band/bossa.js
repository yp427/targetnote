// Midnight Bossa: drums, bass, comping and broken chords.
(function () {
  const { mod, pick, chance } = CT.util;
  const { swingFrac, sw8, hasNinth, voicing } = CT;

  Object.assign(CT.Band.prototype, {
    // cross-stick on the bossa clave, quiet shaker or hats, hat foot on 2 and 4.
    bossaDrums(d, cy) {
      const spb = d.spb,
        off = swingFrac(d.swing, spb),
        T = b => d.t0 + sw8(b, off) * spb,
        human = () => (Math.random() - 0.5) * 0.008,
        second = this.drumBar % 2 === 1;
      this.jazzKick(T(0) + human(), 0.34);
      this.jazzKick(T(1.5) + human(), 0.16);
      this.jazzKick(T(2) + human(), 0.3);
      this.jazzKick(T(3.5) + human(), 0.16);
      (second ? [1, 2.5] : [0, 1.5, 3]).forEach((b, i) => this.xstick(T(b) + 0.004 + human(), i === 0 ? 0.5 : 0.42));
      if (cy === 'shaker') {
        for (let i = 0; i < 8; i++) this.shaker(T(i / 2) + human(), i % 2 ? 0.34 : 0.22);
      } else if (cy === 'hat') {
        for (let i = 0; i < 8; i++) this.hat(T(i / 2) + human(), i % 2 ? 0.16 : 0.24, false, false);
      } else if (cy === 'ride') {
        for (let i = 0; i < 8; i++) this.ride(T(i / 2) + human(), i % 2 ? 0.3 : 0.42, true);
      }
      if (cy !== 'none') [1, 3].forEach(b => this.hat(T(b) + human(), 0.3, false, true));
    },

    // Tumbao: nothing on 1 (the last bar's beat 4 is still ringing), the fifth on 2&, and the next
    // bar's root anticipated on 4 and held over the bar line. Now and then (never two bars running)
    // a bar of the classic bossa figure: root on 1, fifth on 3, each picked up an eighth early.
    bossaBass(d, T) {
      const spb = d.spb,
        ch = d.chord,
        nx = d.next || ch,
        R = 33 + mod(ch.root - 33, 12);
      const fifth = R + ch.fifth > 50 ? R + ch.fifth - 12 : R + ch.fifth;
      const nextR = (d.chordBarsLeft || 1) <= 1 && nx.root !== ch.root && !d.half1 ? 33 + mod(nx.root - 33, 12) : R;
      const at = b => T(b) + (Math.random() - 0.5) * 0.006;
      const classic = !this.bBassAlt && this.bassPrev != null && chance(this.cfg.variety === 0 ? 0.1 : 0.15);
      this.bBassAlt = classic;
      if (classic) {
        this.bassNote(at(0), R, spb * 1.4, 0.72, 'bossa');
        this.bassNote(at(1.5), fifth, spb * 0.45, 0.46, 'bossa');
        this.bassNote(at(2), fifth, spb * 1.4, 0.66, 'bossa');
        this.bassNote(at(3.5), nextR, spb * 0.45, 0.46, 'bossa');
      } else {
        // first bar of a play has no anticipation to lean on, so it gets a soft root on 1
        // the 1 of each 4-bar phrase always gets a firm root, and the bar before it doesn't tie over the barline
        const top = this.isPhraseTop(T(0)),
          preTop = this.isNextTop(T(4));
        if (top || this.bassPrev == null || this.bassPrev !== mod(ch.root, 12))
          this.bassNote(at(0), R, spb * 1.3, top ? 0.8 : this.bassPrev == null ? 0.66 : 0.5, 'bossa');
        this.bassNote(at(1.5), chance(0.8) ? fifth : R + 12 > 50 ? R : R + 12, spb * 1.35, 0.7, 'bossa');
        this.bassNote(at(3), nextR, spb * (preTop ? 0.85 : 1.9), 0.76, 'bossa');
      }
      this.bassPrev = mod(nextR, 12);
    },

    // Comping, calmer: each bar is one gesture, chosen so the same kind rarely comes twice running.
    // stab: one or two short, decisive chords on the off-beats. hold: one full chord that rings.
    // rest: nothing. Plenty of rests leave room for the player. Broken chords come from the Arpeggios option.
    bossaComp(info) {
      if (info.sustain) return this.comp(info, [], 0.006, 0.34, { roll: 0.02, sustainAtt: 0.04 });
      const W = this.cfg.variety === 0 ? { stab: 3, hold: 3, rest: 3 } : { stab: 3, hold: 2.5, rest: 3 };
      const last = this.bLast;
      if (last.length >= 1 && last[last.length - 1] !== 'rest') W[last[last.length - 1]] *= 0.35;
      if (last.length >= 2 && last[last.length - 1] === last[last.length - 2]) W[last[last.length - 1]] = 0;
      if (last.length >= 1 && last[last.length - 1] === 'rest') W.rest *= 0.4;
      let r = Math.random() * (W.stab + W.hold + W.rest),
        kind = 'rest';
      for (const k of ['stab', 'hold', 'rest']) {
        if (r < W[k]) {
          kind = k;
          break;
        }
        r -= W[k];
      }
      if (this.isPhraseTop(info.t0) && kind === 'rest') kind = W.hold > 0 ? 'hold' : 'stab';
      last.push(kind);
      if (last.length > 4) last.shift();
      if (kind === 'rest') return [];
      const STABS = [
        [{ b: 1.5, d: 0.22, v: 1.15 }],
        [
          { b: 0.5, d: 0.22, v: 1.1 },
          { b: 2, d: 0.22, v: 1.05 }
        ],
        [
          { b: 1, d: 0.22, v: 1.1 },
          { b: 2.5, d: 0.22, v: 1.15 }
        ],
        [{ b: 2.5, d: 0.22, v: 1.15 }],
        [
          { b: 1.5, d: 0.22, v: 1.1 },
          { b: 3.5, d: 0.22, v: 1.1, next: true }
        ]
      ];
      const HOLDS = [[{ b: 0, d: 3.7, v: 0.95 }], [{ b: 0.5, d: 3.3, v: 0.95 }], [{ b: 1.5, d: 2.4, v: 1.0 }]];
      const cell = pick(kind === 'stab' ? STABS : HOLDS).map(h => Object.assign({}, h, { v: h.v * (0.92 + Math.random() * 0.12) }));
      return this.comp(info, [], 0.006, 0.38, { roll: kind === 'stab' ? 0.006 : 0.024, jit: 0.006, cell });
    }
  });
})();
