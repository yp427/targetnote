// The guitars of Lo-fi, R&B, Funk, Midnight Bossa and Rock Dreams: which recordings each style uses, their tone, and
// chords and single notes on them. The jazz styles have their own mix (recorded-mix.js).
(function () {
  // notes, release, mute: instruments in audio/recorded-notes.js. soft: how fast a note eases in, rel: how fast a
  // string dies (s). near: semitones a neighbouring take may be away, for variety where a key has one take.
  const GUITARS = {
    archtop: { sprite: 'archtop', notes: 'sge', release: 'srel', soft: 0.003, rel: 0.022 },
    strat: { sprite: 'strat', notes: 'strat', mute: 'smute', soft: 0.002, rel: 0.024, perString: true },
    nylon: { sprite: 'nylon', notes: 'nylon', soft: 0.006, rel: 0.045, near: 1 }
  };
  const guitarOf = id => GUITARS[(CT.STYLES[id] || {}).guitar || 'archtop'];

  Object.assign(CT.Band.prototype, {
    hasGuitar() {
      return !!this.opts && this.opts.comp === 'guitar' && (this.midi('Guitar') || CT.hasRecorded(guitarOf(this.style.id).notes));
    },

    // tone and level, from the strings to the desk. All strings share one soft amp stage, except the nylon guitar.
    openGuitar(st, cfg, desk, hall) {
      const c = this.ctx,
        name = st.guitar || 'archtop',
        funk = st.id === 'funk',
        bright = 0.4 + cfg.brightness;
      const f = (type, freq, q, gain) => {
        const n = c.createBiquadFilter();
        n.type = type;
        n.frequency.value = freq;
        n.Q.value = q;
        if (gain != null) n.gain.value = gain;
        return n;
      };
      const tone = {
        archtop: () => [
          CT.ampStage(c),
          f('highpass', 70, 0),
          f('lowshelf', 190, 0, 5),
          f('peaking', 780, 0.9, -5),
          f('lowpass', 1000 * bright, 0)
        ],
        strat: () =>
          [CT.ampStage(c), f('highpass', funk ? 160 : 85, 0), f('peaking', 380, 0.8, -2)].concat(
            f('highshelf', 1100, 0, funk ? 9 : 5),
            f('lowpass', (funk ? 6500 : 4200) * bright, 0)
          ),
        nylon: () => [f('highpass', 80, 0), f('lowshelf', 220, 0, 2), f('lowpass', 4200 * bright, 0)]
      }[name]();
      const level = c.createGain(),
        send = c.createGain();
      level.gain.value = st.gtrLevel || 1;
      send.gain.value = funk ? 0.04 : name === 'nylon' ? 0.2 : 0.14;
      this.gtrIn = c.createGain();
      tone.concat([level]).reduce((a, b) => (a.connect(b), b), this.gtrIn);
      level.connect(desk);
      level.connect(send);
      send.connect(hall);
      this.grip = [];
      this.hand = { top: 67 }; // where the hand is (archtop.js)
    },

    // a chord: fingers pluck the nylon strings nearly together, a pick or thumb crosses the others
    strum(t, chord, dur, vel, o) {
      const kit = guitarOf(this.style.id),
        nylon = kit === GUITARS.nylon,
        light = this.style.id === 'funk' || (dur < 0.3 && !nylon);
      this.guitarStroke(t, CT.nextShape(this.hand, chord, light, 0), dur, vel * 1.6, kit, {
        sp: o.rolled ? 0.028 : nylon ? (dur < 0.4 ? 0.002 : 0.007) : this.style.id === 'funk' ? 0.004 : 0.008,
        rel: o.rolled ? 0.25 : null,
        up: !nylon && !!o.up,
        dest: this.gtrIn
      });
    },

    // one note of a broken chord: it rings on under the next ones, as on neighbouring strings
    guitarNote(t, midi, dur, vel, dest) {
      const kit = guitarOf(this.style.id),
        e = Math.min(1, vel * 1.7);
      if (this.midi('Guitar')) return this.midiString(midi, t, dur, 0.12 + 0.3 * e, 0.08);
      CT.playRecorded(this.ctx, kit.notes, midi, e < 0.55 ? 0 : 1, t, Math.max(0.1, dur), 0.2 + 0.45 * e, dest, {
        soft: kit.soft,
        rel: 0.08,
        near: kit.near
      });
    },

    // a stroke with the fretting hand resting on the strings
    muteStrum(t, vel) {
      const kit = guitarOf(this.style.id);
      if (!kit.mute || !this.hasGuitar()) return;
      this.liftGrip(t);
      if (this.midi('Guitar')) return this.midiScrape(t, vel * 2);
      CT.playRecorded(this.ctx, kit.mute, 60, 0, t, 0.12, vel * 1.4, this.gtrIn, { rel: 0.03 });
    }
  });

  Object.assign(CT, { GUITARS, guitarOf });
})();
