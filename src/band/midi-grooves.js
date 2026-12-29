// The MIDI kit's own grooves, for styles whose current drum part is a newer one. Down the Middle has the groove of the
// old Jazz style. The other styles' grooves are still the ones they always had (drum-patterns.js, bossa.js, rock.js).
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
