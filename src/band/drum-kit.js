// Recorded drum kits. A style names its kit in styles.js, and the usual drum calls (ride, hat, snare, kick...) then
// play that kit's recordings. The synthesized kit in drum-voices.js covers until they arrive, for any call a kit
// leaves out, and as the MIDI choice.
//
// CT.addKit(name, kit) registers one:
//   files(o, id)  the sample files (names in audio/drum-notes.js) style id needs with its options o. A kit can mix
//              several files, and only the ones listed here download.
//   level(band)  how loud all its hits play
//   calls      { snare(t, v) {...} }: what each drum call plays, with the band as `this`. Return false to leave a
//              call to the synthesized kit.
// Inside a call, this.drumHit(t, inst, db) plays one hit. It picks the recording by loudness: a harder stroke is a
// different recording, so the kit keeps its own balance. CT.loudness turns a stroke's strength v into dB.
(function () {
  const P = CT.Band.prototype;
  const KITS = {};
  const addKit = (name, kit) => (KITS[name] = kit);
  const kitOf = style => (style && KITS[style.kit]) || null;

  // the drum recordings a style needs with its current options
  function kitFiles(id) {
    const K = kitOf(CT.STYLES[id]),
      o = CT.styleOpts(id);
    return K && o.drums && o.sDrums !== 'midi' ? K.files(o, id) : [];
  }

  // loudness in dB for a stroke of strength v: `at` when v is `ref`, and `k` dB more for ten times the strength
  const loudness = (v, ref, at, k) => at + (k || 20) * Math.log10(Math.max(v, 0.02) / ref);

  Object.assign(P, {
    // can this drum play from the style's recorded kit now?
    hasDrum(inst) {
      return !!kitOf(this.style) && this.recorded(inst, 'Drums');
    },
    // one hit at `db` on the scale the kit was recorded at. o: { rate, pan, gain }. False when it can't play.
    // o.extra: a hit of the extras at this level, on their own channel, which play recordings whatever the drums play
    drumHit(t, inst, db, o) {
      const extra = !!o && o.extra;
      if (extra ? !CT.hasRecorded(inst) : !this.hasDrum(inst)) return false;
      const last = this.lastHit || (this.lastHit = {}),
        near = db + (Math.random() - 0.5) * 1.6;
      return (last[inst] = CT.playHit(
        this.ctx,
        inst,
        t,
        near,
        extra || kitOf(this.style).level(this),
        extra ? this.soundBus('extras', 'perc').inp : this.kitOut || this.drums,
        last[inst] && last[inst].row,
        o
      ));
    },
    // a stick landing on a ringing cymbal takes some of the old ring away
    cymbalHit(t, inst, db, o) {
      const old = this.ringing,
        hit = this.drumHit(t, inst, db, o);
      if (!hit) return false;
      if (old && old.t < t) old.g.gain.setTargetAtTime((old.level *= 0.45), t, 0.09);
      return (this.ringing = hit);
    },
    // one brush circling the snare, leaning a little into each half
    stir(t, dur) {
      const K = kitOf(this.style);
      if (this.br && K && K.stirDb && this.hasDrum('stir'))
        CT.playStir(this.ctx, t, dur, K.stirDb(this), K.level(this), this.kitOut || this.drums);
    },
    // The kit's last stroke of a song: the cymbal rings out by itself. False when the synthesized kit has to do it.
    kitEnd(t) {
      const K = kitOf(this.style);
      return !!K && !!K.end && K.end.call(this, t) !== false;
    }
  });

  ['kick', 'jazzKick', 'snare', 'rim', 'xstick', 'hat', 'ride', 'crash', 'shaker', 'snap', 'tamb', 'tom'].forEach(name => {
    const synth = P[name];
    P[name] = function () {
      const K = kitOf(this.style),
        call = K && K.calls[name];
      if (!call || call.apply(this, arguments) === false) synth.apply(this, arguments);
    };
  });

  Object.assign(CT, { addKit, kitFiles, loudness });
})();
