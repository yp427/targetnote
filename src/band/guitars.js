// The archtop guitar as Lo-fi plays it: its tone, and chords and single notes on it. The jazz styles have their own mix
// (recorded-mix.js), the others play in stage-guitar.js.
(function () {
  // notes, release: instruments in audio/recorded-notes.js. soft: how fast a note eases in, rel: how fast a string dies (s)
  const ARCHTOP = { notes: 'sge', release: 'srel', soft: 0.003, rel: 0.022 };

  Object.assign(CT.Band.prototype, {
    hasGuitar() {
      return !!this.opts && this.opts.comp === 'guitar' && this.guitarReady('guitar');
    },

    // tone and level, from the strings to the desk
    openGuitar(st, cfg, desk, hall) {
      const c = this.ctx;
      const f = (type, freq, q, gain) => {
        const n = c.createBiquadFilter();
        n.type = type;
        n.frequency.value = freq;
        n.Q.value = q;
        if (gain != null) n.gain.value = gain;
        return n;
      };
      const level = c.createGain(),
        send = c.createGain();
      level.gain.value = st.gtrLevel || 1;
      send.gain.value = 0.14;
      this.gtrIn = c.createGain();
      [
        CT.ampStage(c),
        f('highpass', 70, 0),
        f('lowshelf', 190, 0, 5),
        f('peaking', 780, 0.9, -5),
        f('lowpass', 1000 * (0.4 + cfg.brightness), 0),
        level
      ].reduce((a, b) => (a.connect(b), b), this.gtrIn);
      level.connect(desk);
      level.connect(send);
      send.connect(hall);
      this.grip = [];
    },

    // a chord: the pick or thumb crosses the strings
    strum(t, chord, dur, vel, o) {
      if (!this.ownSound('guitar'))
        return this.hit('guitar', null, t, this.gripFor(chord, dur < 0.3), dur, Math.min(1, vel * 1.6), o.up ? 'u' : 'd', {
          rel: o.rolled ? 0.25 : null
        });
      this.guitarStroke(t, CT.nextShape(this.hand, chord, dur < 0.3, 0), dur, vel * 1.6, ARCHTOP, {
        sp: o.rolled ? 0.028 : 0.008,
        rel: o.rolled ? 0.25 : null,
        up: !!o.up,
        dest: this.gtrIn
      });
    },

    // one note of a broken chord: it rings on under the next ones, as on neighbouring strings
    guitarNote(t, midi, dur, vel, dest) {
      const e = Math.min(1, vel * 1.7);
      if (!this.ownSound('guitar'))
        return this.hit('guitar', null, t, [[Math.max(1, Math.min(6, Math.round((79 - midi) / 5))), midi]], dur, e, 'p', { rel: 0.08 });
      if (this.midi('Guitar')) return this.midiString(midi, t, dur, 0.12 + 0.3 * e, 0.08);
      CT.playRecorded(this.ctx, ARCHTOP.notes, midi, e < 0.55 ? 0 : 1, t, Math.max(0.1, dur), 0.2 + 0.45 * e, dest, {
        soft: ARCHTOP.soft,
        rel: 0.08
      });
    }
  });

  CT.ARCHTOP = ARCHTOP;
})();
