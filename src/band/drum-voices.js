// Drum and cymbal sounds. t is the start time in audio-clock seconds, v the loudness from 0 to 1.
(function () {
  const { rideBuffer } = CT;

  Object.assign(CT.Band.prototype, {
    kick(t, v) {
      const c = this.ctx,
        o = c.createOscillator(),
        g = c.createGain();
      o.type = 'sine';
      // stops at 60 Hz with a short tail: a lower boom is mostly sub that laptop and phone speakers can't play,
      // so they distort on it. A little 2nd harmonic keeps the thump audible on small speakers.
      o.frequency.setValueAtTime(130, t);
      o.frequency.exponentialRampToValueAtTime(60, t + 0.08);
      this.env(g, t, v * 0.6, 0.004, 0.22);
      o.connect(g);
      g.connect(this.drums);
      o.start(t);
      o.stop(t + 0.32);
      const o2 = c.createOscillator(),
        g2 = c.createGain();
      o2.type = 'sine';
      o2.frequency.setValueAtTime(260, t);
      o2.frequency.exponentialRampToValueAtTime(120, t + 0.08);
      this.env(g2, t, v * 0.16, 0.003, 0.09);
      o2.connect(g2);
      g2.connect(this.drums);
      o2.start(t);
      o2.stop(t + 0.15);
    },

    snare(t, v, ghost) {
      const c = this.ctx,
        n = this.noiseSrc(t, 0.25),
        f = c.createBiquadFilter(),
        g = c.createGain();
      f.type = 'bandpass';
      f.frequency.value = 1900;
      f.Q.value = 0.7;
      this.env(g, t, v * 0.7, 0.002, ghost ? 0.07 : 0.17);
      n.connect(f);
      f.connect(g);
      g.connect(this.drums);
      const o = c.createOscillator(),
        og = c.createGain();
      o.type = 'triangle';
      o.frequency.setValueAtTime(210, t);
      o.frequency.exponentialRampToValueAtTime(150, t + 0.08);
      this.env(og, t, v * 0.35, 0.002, 0.1);
      o.connect(og);
      og.connect(this.drums);
      o.start(t);
      o.stop(t + 0.15);
    },

    rim(t, v) {
      const c = this.ctx,
        o = c.createOscillator(),
        g = c.createGain();
      o.type = 'square';
      o.frequency.value = 1750;
      const f = c.createBiquadFilter();
      f.type = 'bandpass';
      f.frequency.value = 1800;
      f.Q.value = 3;
      this.env(g, t, v * 0.35, 0.001, 0.035);
      o.connect(f);
      f.connect(g);
      g.connect(this.drums);
      o.start(t);
      o.stop(t + 0.06);
    },

    hat(t, v, open, pedal) {
      if (pedal) return this.footHat(t, v);
      const c = this.ctx,
        d = open ? 0.28 : pedal ? 0.07 : 0.045,
        n = this.noiseSrc(t, d),
        f = c.createBiquadFilter(),
        g = c.createGain();
      f.type = 'highpass';
      f.frequency.value = pedal ? 2800 : 4200;
      const lp = c.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = pedal ? 6500 : 8000;
      this.env(g, t, v * 0.28, 0.0015, d);
      n.connect(f);
      f.connect(lp);
      lp.connect(g);
      g.connect(this.drums);
    },

    footHat(t, v) {
      // hi-hat foot on 2 and 4: the plates closing, a quick "tss" that blooms over a few ms, holds
      // briefly and chokes at about 100 ms, with a soft low "chick" where the cymbals meet
      const c = this.ctx,
        n = this.noiseSrc(t, 0.16),
        hp = c.createBiquadFilter(),
        lp = c.createBiquadFilter(),
        g = c.createGain();
      hp.type = 'highpass';
      hp.frequency.value = 4800;
      hp.Q.value = 0.5;
      lp.type = 'lowpass';
      lp.frequency.value = 9000;
      lp.Q.value = 0.5;
      const pk = v * 0.2;
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(pk, t + 0.006);
      g.gain.setTargetAtTime(pk * 0.45, t + 0.006, 0.035);
      g.gain.setTargetAtTime(0.0001, t + 0.085, 0.014);
      n.connect(hp);
      hp.connect(lp);
      lp.connect(g);
      g.connect(this.drums);
      const n2 = this.noiseSrc(t, 0.03),
        bp = c.createBiquadFilter(),
        g2 = c.createGain();
      bp.type = 'bandpass';
      bp.frequency.value = 1300;
      bp.Q.value = 1.2;
      this.env(g2, t, v * 0.09, 0.002, 0.018);
      n2.connect(bp);
      bp.connect(g2);
      g2.connect(this.drums);
    },

    rideBufs() {
      if (!this._ride || this._ride.sr !== this.ctx.sampleRate) {
        const c = this.ctx;
        this._ride = {
          sr: c.sampleRate,
          med: [1, 2, 3, 4].map(k => rideBuffer(c, 'med', k)),
          stick: [7, 8, 9, 10].map(k => rideBuffer(c, 'stick', k))
        };
      }
      return this._ride;
    },

    ride(t, v, soft) {
      // soft = the darker, washier stroke chosen as the brush sound; otherwise the stick ride
      // matched to a recorded medium stroke. Each hit picks one of a few rendered variations.
      const c = this.ctx,
        R = this.rideBufs(),
        set = soft ? R.med : R.stick;
      const s = c.createBufferSource();
      s.buffer = set[Math.floor(Math.random() * set.length)];
      const lp = c.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = soft ? 3800 + 4200 * v : 7000 + 9000 * v;
      lp.Q.value = 0.4;
      const g = c.createGain();
      if (soft) {
        // brushes: quiet, a slow 6 ms attack, and the wash shortened (halfway between
        // the full ride-buffer tail and a 70 ms cut, per Yash); a bigger share goes to the hall reverb
        const pk = v * 0.022;
        g.gain.setValueAtTime(0, t);
        g.gain.linearRampToValueAtTime(pk, t + 0.006);
        g.gain.setTargetAtTime(0, t + 0.15, 0.5);
        if (this.hallIn) {
          const hs = c.createGain();
          hs.gain.value = 0.3;
          g.connect(hs);
          hs.connect(this.hallIn);
        }
      } else g.gain.value = v * 0.04;
      s.connect(lp);
      lp.connect(g);
      g.connect(this.drums);
      s.start(t);
    },

    crash(t, v) {
      const c = this.ctx,
        n = this.noiseSrc(t, 1.6),
        hp = c.createBiquadFilter(),
        lp = c.createBiquadFilter(),
        g = c.createGain();
      hp.type = 'highpass';
      hp.frequency.value = 2400;
      lp.type = 'lowpass';
      lp.frequency.value = 7000;
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(v * 0.24, t + 0.01);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 1.6);
      n.connect(hp);
      hp.connect(lp);
      lp.connect(g);
      g.connect(this.drums);
    },

    jazzKick(t, v) {
      // small, higher-tuned jazz bass drum, felt more than heard when feathered
      const c = this.ctx,
        o = c.createOscillator(),
        g = c.createGain();
      o.type = 'sine';
      o.frequency.setValueAtTime(105, t);
      o.frequency.exponentialRampToValueAtTime(62, t + 0.09);
      this.env(g, t, v, 0.006, 0.38);
      o.connect(g);
      g.connect(this.drums);
      o.start(t);
      o.stop(t + 0.45);
      const n = this.noiseSrc(t, 0.03),
        lp = c.createBiquadFilter(),
        ng = c.createGain();
      lp.type = 'lowpass';
      lp.frequency.value = 900;
      this.env(ng, t, v * 0.25, 0.001, 0.025);
      n.connect(lp);
      lp.connect(ng);
      ng.connect(this.drums);
    },

    brushSweep(t, dur, v) {
      // left-hand circle: a swell of filtered noise across the beat
      const c = this.ctx,
        n = this.noiseSrc(t, dur + 0.1),
        f = c.createBiquadFilter(),
        g = c.createGain();
      f.type = 'bandpass';
      f.Q.value = 0.8;
      f.frequency.setValueAtTime(1800, t);
      f.frequency.linearRampToValueAtTime(2800, t + dur * 0.6);
      f.frequency.linearRampToValueAtTime(2100, t + dur);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(v * 0.011, t + dur * 0.55);
      g.gain.linearRampToValueAtTime(v * 0.004, t + dur);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur + 0.08);
      n.connect(f);
      f.connect(g);
      g.connect(this.drums);
      if (this.roomIn) {
        const s = c.createGain();
        s.gain.value = 2.2;
        g.connect(s);
        s.connect(this.roomIn);
      }
    },

    brush(t, v) {
      const c = this.ctx,
        n = this.noiseSrc(t, 0.4),
        f = c.createBiquadFilter(),
        g = c.createGain();
      f.type = 'bandpass';
      f.frequency.value = 3000;
      f.Q.value = 0.6;
      this.env(g, t, v * 0.026, 0.025, 0.16);
      n.connect(f);
      f.connect(g);
      g.connect(this.drums);
      if (this.roomIn) {
        const s = c.createGain();
        s.gain.value = 2.2;
        g.connect(s);
        s.connect(this.roomIn);
      }
    },

    // tambourine: the jingles land a moment apart
    tamb(t, v) {
      [0.13, 0.09, 0.07].forEach((k, i) => {
        const n = this.noiseSrc(t + i * 0.012, 0.14),
          f = this.ctx.createBiquadFilter(),
          g = this.ctx.createGain();
        f.type = 'bandpass';
        f.frequency.value = 6600 + 500 * i;
        f.Q.value = 1.6;
        this.env(g, t + i * 0.012, v * k, 0.002, 0.07);
        n.connect(f);
        f.connect(g);
        g.connect(this.drums);
      });
    },

    tom(t, v) {
      const o = this.ctx.createOscillator(),
        g = this.ctx.createGain();
      o.frequency.setValueAtTime(160, t);
      o.frequency.exponentialRampToValueAtTime(108, t + 0.1);
      this.env(g, t, v * 0.55, 0.003, 0.34);
      o.connect(g);
      g.connect(this.drums);
      o.start(t);
      o.stop(t + 0.5);
    },

    shaker(t, v) {
      const c = this.ctx,
        n = this.noiseSrc(t, 0.1),
        f = c.createBiquadFilter(),
        g = c.createGain();
      f.type = 'bandpass';
      f.frequency.value = 4800;
      f.Q.value = 0.9;
      this.env(g, t, v * 0.15, 0.014, 0.07);
      n.connect(f);
      f.connect(g);
      g.connect(this.drums);
    },

    snap(t, v) {
      const c = this.ctx,
        n = this.noiseSrc(t, 0.12),
        f = c.createBiquadFilter(),
        g = c.createGain();
      f.type = 'bandpass';
      f.frequency.value = 2300;
      f.Q.value = 1.5;
      this.env(g, t, v * 0.55, 0.001, 0.09);
      n.connect(f);
      f.connect(g);
      g.connect(this.drums);
    },

    tick(t, v) {
      const c = this.ctx,
        n = this.noiseSrc(t, 0.01),
        f = c.createBiquadFilter(),
        g = c.createGain();
      f.type = 'highpass';
      f.frequency.value = 2500;
      this.env(g, t, v * 0.25, 0.0005, 0.006);
      n.connect(f);
      f.connect(g);
      g.connect(this.master); // crackle 12 dB under round 1
    },

    click(t, accent) {
      const c = this.ctx,
        o = c.createOscillator(),
        g = c.createGain();
      o.type = 'sine';
      o.frequency.value = accent ? 1560 : 1040;
      this.env(g, t, accent ? 0.5 : 0.32, 0.001, 0.05);
      o.connect(g);
      g.connect(this.master || c.destination);
      o.start(t);
      o.stop(t + 0.08);
    },

    xstick(t, v) {
      // cross-stick: a woody knock (short low tone plus a band of noise), softer than the rimshot
      const c = this.ctx,
        n = this.noiseSrc(t, 0.05),
        f = c.createBiquadFilter(),
        g = c.createGain();
      f.type = 'bandpass';
      f.frequency.value = 1300;
      f.Q.value = 2.2;
      this.env(g, t, v * 0.32, 0.001, 0.035);
      n.connect(f);
      f.connect(g);
      g.connect(this.drums);
      const o = c.createOscillator(),
        og = c.createGain();
      o.type = 'triangle';
      o.frequency.setValueAtTime(520, t);
      o.frequency.exponentialRampToValueAtTime(430, t + 0.04);
      this.env(og, t, v * 0.2, 0.001, 0.05);
      o.connect(og);
      og.connect(this.drums);
      o.start(t);
      o.stop(t + 0.08);
    }
  });
})();
