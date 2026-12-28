// Drum parts for jazz, lo-fi, R&B and funk.
(function () {
  const { clamp, pick, chance, gauss } = CT.util;
  const { swingFrac, sw8, s16b } = CT;

  Object.assign(CT.Band.prototype, {
    drumPart(d, o) {
      const id = this.style.id,
        cy = o.cymbal;
      if (id === 'jazz') this.jazzDrums(d, cy);
      else if (id === 'lofi') this.lofiDrums(d, cy);
      else if (id === 'rnb') this.rnbDrums(d, cy);
      else if (id === 'bossa') this.bossaDrums(d, cy);
      else if (id === 'rock') this.rockDrums(d, cy);
      else this.funkDrums(d, cy);
      this.drumBar++;
    },

    lofiDrums(d, cy) {
      const spb = d.spb,
        T = b => d.t0 + b * spb,
        off = swingFrac(d.swing, spb),
        lag = 0.018,
        human = () => (Math.random() - 0.5) * 0.012;
      this.kick(T(0) + human(), 0.7);
      if (chance(0.7)) this.kick(T(2 + off) + lag, 0.55);
      if (chance(0.3)) this.kick(T(3.75), 0.4);
      this.snare(T(1) + lag, 0.55);
      this.snare(T(3) + lag, 0.6);
      if (chance(0.3)) this.snare(T(3.75) + lag, 0.25, true);
      if (cy === 'hat') {
        for (let i = 0; i < 8; i++) {
          const b = Math.floor(i / 2) + (i % 2 ? off : 0);
          if (chance(0.88)) this.hat(T(b) + lag + human(), i % 2 ? 0.28 : 0.45, false, false);
        }
        if (d.barIn === 0 && chance(0.4)) this.hat(T(3.5) + lag, 0.5, true);
      } else if (cy === 'ride') {
        for (let b = 0; b < 4; b++) this.ride(T(b) + lag + human(), b % 2 ? 0.5 : 0.42);
        [1, 3].forEach(b => {
          if (chance(0.8)) this.ride(T(b + off) + lag + human(), 0.3);
        });
      }
    },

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

    jazzSetup(info) {
      const bpm = 60 / info.spb,
        cy = this.opts.cymbal;
      if (this.brushes == null) this.brushes = chance(bpm < 76 ? 0.4 : 0.15);
      this.br = cy === 'brushes' ? true : cy === 'ride' || cy === 'hat24' ? false : this.brushes;
      // one bass feel for the whole play, with an occasional single bar of the other (never two in a row)
      if (this.walkFeel == null) this.walkFeel = this.cfg.variety === 0 ? !!info.walking : chance(0.5);
      const sprinkle = this.barNo > 0 && !this.sprinkled && chance(this.cfg.variety === 0 ? 0.05 : 0.08);
      this.sprinkled = sprinkle;
      this.walkNow = sprinkle ? !this.walkFeel : this.walkFeel;
    },

    jazzDrums(d, cy) {
      const spb = d.spb,
        T = b => d.t0 + b * spb;
      const off = swingFrac(d.swing, spb);
      const pos = this.drumBar % 4,
        phraseEnd = pos === 3;
      const dyn = 0.94 + 0.04 * pos; // lift toward the end of each 4-bar phrase
      const br = this.br,
        hat24 = cy === 'hat24';
      const rideT = b => T(b) + this.drift('ride', 0.0022) + gauss() * 0.0015;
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
      [1, 3].forEach(b => this.hat(T(b) + this.drift('hh', 0.0018), vary(hat24 ? 0.85 : 0.48, 0.08), false, true));
      // bass drum: no four on the floor. A barely-there feather on the top of some phrases, and now and
      // then a single accent on a swung upbeat
      const kT = b => T(b) + this.drift('kick', 0.002);
      if (this.isPhraseTop(T(0)))
        this.jazzKick(kT(0), vary(0.13, 0.1)); // marks the 1 of each 4-bar phrase
      else if (pos === 0 && chance(0.45)) this.jazzKick(kT(0), vary(0.06, 0.15));
      if (!phraseEnd && chance(0.16)) this.jazzKick(kT(pick([1, 2]) + off), vary(0.24, 0.15));

      // snare: quiet chatter on the swung eighths, sometimes answering the comping
      const snareT = b => T(b) + this.drift('sn', 0.0025) + gauss() * 0.002;
      const tap = (b, v) => this.snare(snareT(b), v, v < 0.3);
      for (let b = 0; b < 4; b++) {
        if (phraseEnd && b === 3) continue;
        if (chance(0.14)) tap(b + off, vary(0.13, 0.25));
        else if (chance(0.05)) tap(b + 1 / 3, vary(0.1, 0.25));
      }
      const cell = this.compCell;
      if (!d.sustain && cell && this.opts.feel === 'four' && chance(0.3)) {
        const O = 0.5 + (off - 0.5) * 0.85,
          offs = cell.filter(h => h.b % 1 > 0.1);
        if (offs.length) tap(pick(offs).b - O + off, vary(0.34, 0.12));
      }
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
