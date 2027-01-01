// The drum part of Lo-fi. The older grooves of other styles are in midi-grooves.js.
(function () {
  const { chance } = CT.util;
  const { swingFrac } = CT;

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
      if (cy === 'auto') cy = Math.floor(this.barNo / 8) % 2 ? 'ride' : 'hat'; // the mix: eight bars of each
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
    }
  });
})();
