// The MIDI kit's own grooves, for styles whose current drum part is a newer one. Down the Middle has the groove of the
// old Jazz style. The other styles' are in the second half of this file.
(function () {
  const { clamp, pick, chance, gauss } = CT.util;
  const { swingFrac, sw8 } = CT;

  // slow random walk per player, so the timing wanders like a person's
  function drift(band, who, sd) {
    const D = band.midiDrift || (band.midiDrift = {});
    return (D[who] = clamp((D[who] || 0) * 0.8 + gauss() * sd, -0.012, 0.012));
  }

  Object.assign(CT.Band.prototype, {
    // hits: what the comping played this bar, for the snare to answer
    midiSwing(d, cy, hits) {
      const spb = d.spb,
        T = b => d.t0 + b * spb;
      const off = swingFrac(d.swing, spb);
      const pos = this.drumBar % 4,
        phraseEnd = pos === 3;
      const dyn = 0.94 + 0.04 * pos; // lift toward the end of each 4-bar phrase
      const br = this.br,
        hat24 = cy === 'hat24';
      const rideT = b => T(b) + drift(this, 'ride', 0.0022) + gauss() * 0.0015;
      const vary = (v, sd) => clamp(v * dyn * (1 + gauss() * (sd || 0.07)), 0.02, 1);

      // crash after a fill
      if (this.pendingCrash) {
        this.pendingCrash = false;
        this.jazzKick(T(0), 0.45);
      }

      // ride (brushes use the soft wash stroke in the same pattern): ding, ding-a, ding, ding-a with 2 and 4
      // accented. Hat 2 & 4 leaves the ride out.
      if (!hat24) {
        const hit = (t, v) => this.ride(t, v, br);
        const rideV = [0.6, 0.8, 0.62, 0.82];
        for (let b = 0; b < 4; b++) hit(rideT(b), vary(rideV[b]));
        [1, 3].forEach(b => {
          if (!chance(0.08)) hit(rideT(b + off), vary(0.4, 0.12));
        });
        [0, 2].forEach(b => {
          if (chance(0.12)) hit(rideT(b + off), vary(0.33, 0.12));
        });
      }

      // hi-hat on 2 and 4 (a firmer chick when it carries the time alone)
      [1, 3].forEach(b => this.hat(T(b) + drift(this, 'hh', 0.0018), vary(hat24 ? 0.85 : 0.48, 0.08), false, true));
      // bass drum: no four on the floor. A barely-there feather on the top of some phrases, and now and
      // then a single accent on a swung upbeat
      const kT = b => T(b) + drift(this, 'kick', 0.002);
      if (this.isPhraseTop(T(0)))
        this.jazzKick(kT(0), vary(0.13, 0.1)); // marks the 1 of each 4-bar phrase
      else if (pos === 0 && chance(0.45)) this.jazzKick(kT(0), vary(0.06, 0.15));
      if (!phraseEnd && chance(0.16)) this.jazzKick(kT(pick([1, 2]) + off), vary(0.24, 0.15));

      // snare: quiet chatter on the swung eighths, sometimes answering the comping
      const snareT = b => T(b) + drift(this, 'sn', 0.0025) + gauss() * 0.002;
      const tap = (b, v) => this.snare(snareT(b), v, v < 0.3);
      for (let b = 0; b < 4; b++) {
        if (phraseEnd && b === 3) continue;
        if (chance(0.14)) tap(b + off, vary(0.13, 0.25));
        else if (chance(0.05)) tap(b + 1 / 3, vary(0.1, 0.25));
      }
      const offs = (hits || []).filter(h => h.b % 1 > 0.1);
      if (offs.length && this.opts.feel === 'four' && chance(0.3)) tap(sw8(pick(offs).b, off), vary(0.34, 0.12));
      // phrase-end setup figures
      if (phraseEnd && chance(0.5)) {
        const f = Math.floor(Math.random() * 4);
        if (f === 0) {
          tap(3 + off, vary(0.42));
          this.jazzKick(T(3 + off), vary(0.4));
        } else if (f === 1) {
          tap(3, vary(0.18));
          tap(3 + 1 / 3, vary(0.26));
          tap(3 + 2 / 3, vary(0.36));
        } else if (f === 2) {
          tap(2 + off, vary(0.3));
          tap(3 + off, vary(0.42));
        } else {
          this.jazzKick(T(1 + off), vary(0.35));
          tap(3 + off, vary(0.38));
        }
        this.pendingCrash = chance(0.45);
      }
    }
  });
})();

// The drum parts Dreamy R&B, Greasy Funk, Midnight Bossa and Rock Dreams had before their recorded kits (2026-12-29).
(function () {
  const P = CT.Band.prototype;
  const { pick, chance } = CT.util;
  const { swingFrac, sw8, s16b } = CT;

  // funk: the kick, ghost notes and open hat hold for a 4-bar phrase
  const KICKS = [
    [0, 7, 10],
    [0, 3, 10],
    [0, 6, 10],
    [0, 3, 8, 10]
  ];
  P.funkSetup = function () {
    const pos = (this.barNo || 0) % 4;
    if (!this.fk || pos === 0) this.fk = { kicks: pick(KICKS), ghosts: pick([[], [6], [9], [6, 14], [9, 15]]), openHat: pick([14, 6, 10]) };
    this.fk.last = pos === 3;
    return this.fk;
  };

  Object.assign(P, {
    rnbDrums(d, cy) {
      const spb = d.spb,
        off = swingFrac(d.swing, spb),
        T = b => d.t0 + sw8(b, off) * spb,
        human = () => (Math.random() - 0.5) * 0.012;
      this.kick(T(0), 0.78);
      if (chance(0.5)) this.kick(T(2.75), 0.5);
      this.snap(T(2) + 0.012, 0.5);
      if (chance(0.3)) this.snap(T(1) + 0.012, 0.22);
      if (cy === 'shaker') {
        for (let i = 0; i < 8; i++) if (chance(0.7)) this.shaker(T(i / 2) + human(), i % 2 ? 0.3 : 0.5);
      } else if (cy === 'hat') {
        for (let i = 0; i < 8; i++) if (chance(0.85)) this.hat(T(i / 2) + 0.01 + human(), i % 2 ? 0.2 : 0.32, false, false);
      } else if (cy === 'ride') {
        for (let b = 0; b < 4; b++) this.ride(T(b) + 0.01 + human(), b % 2 ? 0.42 : 0.36);
      }
      if (chance(0.25)) this.rim(T(3.5), 0.4);
    },

    funkDrums(d, cy) {
      // tight: the kick, ghost notes and open hat hold for a 4-bar phrase (funkSetup), timing spread ±2 ms
      const spb = d.spb,
        T = b => d.t0 + b * spb,
        sw = d.swing,
        human = () => (Math.random() - 0.5) * 0.004,
        F = this.fk || this.funkSetup();
      const s16 = n => T(s16b(n, sw, spb));
      if (cy === 'hat')
        for (let n = 0; n < 16; n++) {
          const accent = n % 4 === 0 ? 0.55 : n % 2 === 0 ? 0.4 : 0.22;
          this.hat(s16(n) + human(), accent * (0.95 + Math.random() * 0.1), F.last && n === F.openHat);
        }
      else if (cy === 'ride') for (let n = 0; n < 16; n += 2) this.ride(s16(n) + human(), n % 4 === 0 ? 0.5 : 0.36);
      F.kicks.forEach(n => this.kick(s16(n), 0.85));
      this.snare(s16(4), 0.85);
      this.snare(s16(12), 0.9);
      F.ghosts.forEach(n => this.snare(s16(n), 0.2, true));
    },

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
    }
  });

  // kick on 1 and 3, snare on 2 and 4, hi-hat eighths
  P.rockDrums = function (d, cy) {
    const spb = d.spb,
      off = CT.swingFrac(d.swing, spb),
      T = b => d.t0 + CT.sw8(b, off) * spb;
    const human = () => (Math.random() - 0.5) * 0.006,
      pos = this.drumBar % 4,
      end = pos === 3;
    this.kick(T(0) + human(), this.isPhraseTop(d.t0) ? 0.9 : 0.82);
    this.kick(T(2) + human(), 0.74);
    this.snare(T(1) + human(), 0.72);
    // the last bar of a 4-bar phrase: now and then two eighths on the snare into the next 1, never busier
    if (end && chance(0.45)) {
      this.snare(T(3) + human(), 0.66);
      this.snare(T(3.5) + human(), 0.5);
    } else this.snare(T(3) + human(), 0.76);
    if (cy === 'hat') {
      for (let i = 0; i < 8; i++) {
        const b = i / 2,
          open = end && i === 7 && chance(0.4);
        this.hat(T(b) + human(), (i % 2 ? 0.24 : 0.4) * (0.94 + Math.random() * 0.12), open, false);
      }
    } else if (cy === 'ride') {
      for (let i = 0; i < 8; i++) this.ride(T(i / 2) + human(), i % 2 ? 0.3 : 0.44);
      [1, 3].forEach(b => this.hat(T(b) + human(), 0.35, false, true));
    }
  };
})();
