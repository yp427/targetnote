// The metronome click for guitar prompts (Settings > Practice).
(function () {
  class Metro {
    constructor(ctx) {
      this.ctx = ctx;
      this.timer = null;
    }
    start(bpm) {
      this.stop();
      const c = this.ctx,
        spb = 60 / bpm;
      let t = c.currentTime + 0.1,
        n = 0;
      this.gain = c.createGain();
      this.gain.gain.value = 0.5;
      this.gain.connect(c.destination);
      this.timer = setInterval(() => {
        while (t < c.currentTime + 0.25) {
          const o = c.createOscillator(),
            g = c.createGain();
          o.type = 'sine';
          o.frequency.value = n % 4 === 0 ? 1500 : 1000;
          g.gain.setValueAtTime(0.0001, t);
          g.gain.linearRampToValueAtTime(n % 4 === 0 ? 0.3 : 0.18, t + 0.002);
          g.gain.exponentialRampToValueAtTime(0.0001, t + 0.05);
          o.connect(g);
          g.connect(this.gain);
          o.start(t);
          o.stop(t + 0.07);
          t += spb;
          n++;
        }
      }, 40);
    }
    stop() {
      if (this.timer) clearInterval(this.timer);
      this.timer = null;
      try {
        this.gain && this.gain.disconnect();
      } catch (e) {}
    }
  }

  Object.assign(CT, { Metro });
})();
