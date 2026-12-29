// MIDI sounds: the synthesized instruments, one per part and the same in every style, offered beside the recorded
// ones in the band options and off by default. The kit, bass and electric piano live in drums.js and instruments.js.
// This file adds the guitar, the hand percussion and the choice between MIDI and recorded.
(function () {
  const P = CT.Band.prototype;

  // the parts of a style that play recordings with its current options, or have an older MIDI groove:
  // [option, icon, label]
  function midiParts(id) {
    const S = CT.STYLES[id] || {},
      rec = S.recorded || [],
      o = CT.styleOpts(id),
      comp = o.comp;
    if (S.stage) {
      const on = S.players.filter((p, i) => o[i ? 'second' : 'first'] && p.midi),
        has = k => on.find(p => p.midi === k);
      return [
        S.kit && ['midiDrums', 'drums', 'Drums'],
        S.bass && S.bass !== 'synth' && ['midiBass', 'bass', 'Bass'],
        has('midiKeys') && ['midiKeys', 'keys', has('midiKeys').name],
        has('midiGuitar') && ['midiGuitar', 'guitar', 'Guitar']
      ].filter(Boolean);
    }
    return [
      S.kit && ['midiDrums', 'drums', 'Drums'],
      rec.includes('bass') && ['midiBass', 'bass', 'Bass'],
      comp === 'keys' && rec.includes('piano') && ['midiKeys', 'keys', 'Piano'],
      comp === 'guitar' && ['midiGuitar', 'guitar', 'Guitar']
    ].filter(Boolean);
  }

  // the MIDI guitar's level in each style, as loud as the recorded guitar there
  const LEVEL = {
    jazz: 0.56,
    ballad: 0.42,
    gypsy: 0.44,
    lofi: 0.34,
    rnb: 0.34,
    soul: 0.28,
    funk: 0.28,
    shuffle: 0.33,
    road: 0.29,
    rock: 0.31,
    punk: 0.27,
    bossa: 0.19,
    samba: 0.19,
    bolero: 0.19
  };

  // One note of the MIDI guitar, added up from partials: a strong fundamental, the second about 7 dB down and the rest
  // far below, each dying faster the higher it is, with a soft finger thump in front.
  const notes = {};
  function guitarTone(ctx, midi) {
    const sr = ctx.sampleRate,
      key = sr + '/' + midi;
    if (notes[key]) return notes[key];
    const f0 = 440 * Math.pow(2, (midi - 69) / 12),
      len = Math.floor(sr * 2.6),
      buf = ctx.createBuffer(1, len, sr),
      d = buf.getChannelData(0),
      level = [0, -7, -22, -25, -30, -35, -39, -43, -46, -50];
    for (let h = 11; h <= 40; h++) level.push(-50 - (h - 10) * 0.6);
    level.forEach((db, i) => {
      const h = i + 1,
        f = f0 * h * Math.sqrt(1 + 0.00008 * h * h);
      if (f > 4800) return;
      const amp = Math.pow(10, (db + (f > 1400 ? (f < 2800 ? 12 : 8) : 0)) / 20),
        w = (2 * Math.PI * f) / sr,
        fall = Math.exp(-(1 + 1.1 * i) / (sr * (1.5 - (midi - 40) * 0.02))),
        settle = Math.exp(-1 / (sr * 0.08));
      let a = amp,
        b = i >= 2 ? amp * 2.2 : 0, // the upper partials start brighter: the pluck
        p = h * 1.7;
      for (let k = 0; k < len; k++) {
        d[k] += Math.sin((p += w)) * (a + b);
        a *= fall;
        b *= settle;
      }
    });
    let lp = 0,
      thump = 0.25,
      top = 0;
    const gone = Math.exp(-1 / (sr * 0.012)),
      fade = Math.floor(sr * 0.08);
    for (let k = 0; k < len; k++) {
      lp += (Math.random() * 2 - 1 - lp) * 0.04;
      d[k] += lp * thump;
      thump *= gone;
      top = Math.max(top, Math.abs(d[k]));
    }
    for (let k = 0; k < len; k++) d[k] *= (0.5 / top) * Math.min(1, (len - k) / fade);
    return (notes[key] = buf);
  }
  // make the notes ahead of time, one per tick, so the first chords don't hold up the band
  let warming = false;
  function warmMidi(ctx, id) {
    if (warming || !CT.styleOpts(id).midiGuitar || (window.OfflineAudioContext && ctx instanceof OfflineAudioContext)) return;
    warming = true;
    let m = 45;
    const next = () => {
      if (m > 79) return (warming = false);
      guitarTone(ctx, m++);
      setTimeout(next, 15);
    };
    next();
  }

  Object.assign(P, {
    midi(part) {
      return !!this.opts && !!this.opts['midi' + part];
    },
    // play the recording? Not when this part is set to MIDI, or while the recording is still on its way
    recorded(inst, part) {
      return !this.midi(part) && CT.hasRecorded(inst);
    },

    midiGuitarIn() {
      if (this.midiGtr) return this.midiGtr;
      const c = this.ctx,
        f = (type, freq, gain) => {
          const n = c.createBiquadFilter();
          n.type = type;
          n.frequency.value = freq;
          n.Q.value = 0.6;
          if (gain) n.gain.value = gain;
          return n;
        },
        level = c.createGain(),
        send = c.createGain();
      this.midiGtr = c.createGain();
      level.gain.value = LEVEL[this.style.id] || 0.45;
      send.gain.value = 0.5;
      [f('highpass', 60), f('peaking', 180, 2), f('lowpass', 2600 * (0.75 + 0.4 * this.cfg.brightness)), level].reduce(
        (a, b) => (a.connect(b), b),
        this.midiGtr
      );
      level.connect(this.keysLevel);
      level.connect(send);
      send.connect(this.hall);
      return this.midiGtr;
    },
    // one string. Returns what playRecorded does, so a lifted hand can stop it.
    midiString(m, t, dur, v, rel) {
      const c = this.ctx,
        src = c.createBufferSource(),
        g = c.createGain(),
        t0 = Math.max(c.currentTime + 0.002, t),
        end = t0 + Math.max(0.05, dur),
        stop = end + rel * 8;
      src.buffer = guitarTone(c, m);
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.linearRampToValueAtTime(v, t0 + 0.014);
      g.gain.setTargetAtTime(0, end, rel);
      src.connect(g);
      g.connect(this.midiGuitarIn());
      src.start(t0);
      src.stop(stop);
      return { g, src, t: t0, stop };
    },
    // the pick crossing the strings: a short falling band of noise
    midiScrape(t, v) {
      const c = this.ctx,
        t0 = Math.max(c.currentTime + 0.002, t),
        n = this.noiseSrc(t0, 0.07),
        f = c.createBiquadFilter(),
        g = c.createGain();
      f.type = 'bandpass';
      f.Q.value = 1.4;
      f.frequency.setValueAtTime(4200 + 800 * Math.random(), t0);
      f.frequency.exponentialRampToValueAtTime(2200, t0 + 0.04);
      this.env(g, t0, v * 0.06, 0.003, 0.05);
      n.connect(f);
      f.connect(g);
      g.connect(this.midiGuitarIn());
    },

    // the kit's bell and congas. inst: bell, cmute (closed), copen (open), tumba (low)
    midiPerc(inst, t, v) {
      const c = this.ctx,
        t0 = Math.max(c.currentTime + 0.002, t);
      const tone = (type, f, drop, peak, dec) => {
        const o = c.createOscillator(),
          g = c.createGain();
        o.type = type;
        o.frequency.setValueAtTime(f * drop, t0);
        o.frequency.exponentialRampToValueAtTime(f, t0 + 0.03);
        this.env(g, t0, peak, 0.002, dec);
        o.connect(g);
        g.connect(this.drums);
        o.start(t0);
        o.stop(t0 + dec + 0.05);
      };
      if (inst === 'bell') return [562, 845].forEach((f, i) => tone('triangle', f, 1, v * (i ? 0.25 : 0.4), 0.14));
      if (inst === 'cmute') return tone('sine', 330, 1.25, v * 0.5, 0.05);
      tone('sine', inst === 'tumba' ? 165 : 220, 1.15, v * 0.6, 0.3);
    }
  });

  Object.assign(CT, { midiParts, warmMidi });
})();
