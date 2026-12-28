// Drum parts for lo-fi, R&B and funk.
(function () {
  const { chance } = CT.util;
  const { swingFrac, sw8, s16b } = CT;

  Object.assign(CT.Band.prototype, {
    drumPart(d, o) {
      const id = this.style.id,
        cy = o.cymbal;
      if (id === 'lofi') this.lofiDrums(d, cy);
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
    }
  });
})();
