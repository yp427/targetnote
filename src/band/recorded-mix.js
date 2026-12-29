// The mix for styles with recorded instruments: one piano sound, one room and one hall for all of them, so only
// the playing changes from style to style. Adds its buses to an open Band (this.rb).
(function () {
  const P = CT.Band.prototype;
  const irs = {}; // one hall and one room per sample rate and length, shared by every band

  function hallIR(ctx, sec) {
    const sr = ctx.sampleRate,
      n = Math.floor(sec * sr * 1.3),
      b = ctx.createBuffer(2, n, sr);
    for (let c = 0; c < 2; c++) {
      const d = b.getChannelData(c);
      let lo = 0,
        mid = 0;
      for (let i = Math.floor(0.012 * sr); i < n; i++) {
        const t = i / sr,
          w = Math.random() * 2 - 1;
        lo += 0.05 * (w - lo);
        mid += 0.35 * (w - mid);
        // the highs die first, as in a real room
        d[i] =
          (lo * 2.2 * Math.exp((-6.9 * t) / sec) +
            (mid - lo) * Math.exp((-6.9 * t) / (sec * 0.75)) +
            (w - mid) * 0.35 * Math.exp((-6.9 * t) / (sec * 0.35))) *
          Math.min(1, (t - 0.012) / 0.02);
      }
      for (let k = 0; k < 7; k++) d[Math.floor((0.007 + Math.random() * 0.035) * sr)] += (Math.random() < 0.5 ? -1 : 1) * 0.9 * (1 - k / 9);
    }
    return b;
  }
  // a small wooden room: separate early reflections left and right, then a dense half second
  function roomIR(ctx) {
    const sr = ctx.sampleRate,
      n = Math.floor(0.6 * sr),
      b = ctx.createBuffer(2, n, sr);
    for (let c = 0; c < 2; c++) {
      const d = b.getChannelData(c);
      let y = 0;
      for (let i = Math.floor(0.009 * sr); i < n; i++) {
        const t = i / sr;
        y += (0.45 - 0.35 * Math.min(1, t / 0.4)) * (Math.random() * 2 - 1 - y);
        d[i] = y * 0.5 * Math.exp(-t / 0.085);
      }
      let t = 0.006 + 0.002 * c;
      for (let k = 0; k < 11; k++) {
        const i = Math.floor(t * sr),
          v = (Math.random() < 0.5 ? -1 : 1) * 0.85 * Math.exp(-t / 0.03);
        for (let q = 0; q < 14; q++) d[i + q] += v * Math.exp(-q / 4) * 0.5;
        t += 0.0025 + Math.random() * 0.006;
      }
    }
    return b;
  }
  // all the strings through one amp: a soft bend, a little lopsided, that glues a chord together well before it
  // sounds driven
  CT.ampStage = ctx => {
    const w = ctx.createWaveShaper(),
      c = new Float32Array(2049);
    for (let i = 0; i < 2049; i++) {
      const x = i / 1024 - 1;
      c[i] = (Math.tanh(1.5 * x + 0.12) - Math.tanh(0.12)) / 1.5;
    }
    w.curve = c;
    w.oversample = '2x';
    return w;
  };
  const cached = (key, make) => (irs[key] = irs[key] || make());

  // style.mix: { hall (s), wet, bass, gtr, gtrRoom, gtrHall, gtrPan, piano, steel } (steel: the two gypsy guitars)
  P.openRecorded = function (cfg) {
    const ctx = this.ctx,
      m = this.master,
      o = Object.assign({ hall: 1.3, wet: 0.45, bass: 1, gtr: 0.63, gtrRoom: 0.34, gtrHall: 0.28, gtrPan: -0.2, piano: 1 }, this.style.mix),
      wet = cfg.reverb / 0.35,
      sr = ctx.sampleRate;
    const G = v => {
      const g = ctx.createGain();
      g.gain.value = v;
      return g;
    };
    const filt = (type, f, q, gain) => {
      const n = ctx.createBiquadFilter();
      n.type = type;
      n.frequency.value = f;
      n.Q.value = q;
      if (gain != null) n.gain.value = gain;
      return n;
    };
    const squeeze = (th, knee, ratio, att, rel) => {
      const c = ctx.createDynamicsCompressor();
      c.threshold.value = th;
      c.knee.value = knee;
      c.ratio.value = ratio;
      c.attack.value = att;
      c.release.value = rel;
      return c;
    };
    const chain = (...a) => a.reduce((x, y) => (x.connect(y), y));
    const hall = ctx.createConvolver(),
      room = ctx.createConvolver();
    hall.buffer = cached('hall' + o.hall + '/' + sr, () => hallIR(ctx, o.hall));
    room.buffer = cached('room' + sr, () => roomIR(ctx));
    chain(hall, filt('highpass', 200, 0.5), filt('lowpass', 6000, 0.4), G(3.2 * o.wet * wet), m);
    chain(room, filt('highpass', 130, 0.5), G(2.2 * Math.sqrt(wet)), m);
    // an instrument: its tone, its level, a volume the band options move, then the desk and its two rooms
    const bus = (nodes, level, toRoom, toHall, pan, otherHall) => {
      const inp = G(1),
        vol = G(1),
        p = ctx.createStereoPanner ? ctx.createStereoPanner() : G(1);
      if (p.pan) p.pan.value = pan || 0;
      // an effect with its own wiring is { inp, out }
      let n = inp;
      nodes.forEach(x => {
        n.connect(x.inp || x);
        n = x.out || x;
      });
      chain(n, G(level), vol, p);
      p.connect(m);
      chain(p, G(toRoom), room);
      chain(p, G(toHall), otherHall || hall);
      return { inp, vol };
    };
    const shine = 5 * ((cfg.brightness - 0.6) / 0.4); // the Brightness setting, 0 dB at its default
    const B = {
      bass: bus(
        [filt('highpass', 38, 0.6), filt('lowshelf', 90, 0.7, -2), filt('peaking', 750, 0.9, 1.5), filt('lowpass', 3200, 0.5)],
        1.05 * o.bass,
        0.1,
        0.06
      ),
      // the low mids that pile up in full chords come down, and a slow compressor leans on dense chords while
      // letting the hammer through, so a big voicing gets wider instead of louder
      piano: bus(
        [
          filt('highpass', 60, 0.5),
          filt('peaking', 170, 0.7, 2.5),
          filt('peaking', 330, 0.9, -1.5),
          filt('peaking', 1500, 0.8, 1.5),
          filt('highshelf', 3200, 0.6, -5 + shine),
          squeeze(-30, 14, 2.6, 0.014, 0.35)
        ],
        0.095 * o.piano,
        0.34,
        0.31,
        -0.06
      ),
      perc: bus([filt('highpass', 90, 0.5), filt('lowpass', 7500, 0.5)], 0.5, 0.35, 0.24, 0.22)
    };
    this.desk = { bus, filt, squeeze, chain, G, wet, shine, hallIR: sec => cached('hall' + sec + '/' + sr, () => hallIR(ctx, sec)) };
    if (this.style.stage) {
      this.rb = B;
      return this.openStage(cfg);
    }
    if (o.steel) {
      B.g1 = bus(
        [
          filt('highpass', 150, 0.6),
          filt('peaking', 230, 0.8, -7),
          filt('peaking', 1700, 0.6, 5.5),
          filt('highshelf', 7000, 0.6, -3 + shine)
        ],
        0.5 * o.gtr,
        o.gtrRoom,
        o.gtrHall,
        -0.4
      );
      B.g2 = bus(
        [filt('highpass', 160, 0.5), filt('peaking', 260, 0.8, -7), filt('peaking', 1300, 0.7, 5), filt('lowpass', 5600, 0.5)],
        0.42 * o.gtr,
        0.38,
        0.18,
        0.45
      );
    } else {
      // archtop: flatwound strings recorded straight from the pickups, which already sit close to two Wes Montgomery
      // clips from Yash (2026-12-28). So the tone is shaped lightly: some body, fewer mids, the tone knob well down,
      // then a gentle compressor
      B.g1 = bus(
        [
          CT.ampStage(ctx),
          filt('lowshelf', 190, 0, 5),
          filt('peaking', 780, 0.9, -5),
          filt('lowpass', 900 * (0.4 + cfg.brightness), 0),
          squeeze(-32, 18, 2.8, 0.003, 0.22),
          filt('highpass', 75, 0.5)
        ],
        0.5 * o.gtr,
        o.gtrRoom,
        o.gtrHall,
        o.gtrPan
      );
    }
    chain(this.drums, G(0.1), hall);
    this.rb = B;
  };

  // The Settings levels and the pop-up's mix sliders. The buses are balanced at the default levels.
  P.mixRecorded = function (set, L, keys, m) {
    const B = this.rb;
    set(B.bass.vol, (L.bass / 0.75) * m('vBass'));
    if (this.style.stage) return this.mixStage(set, L, keys, m);
    set(B.perc.vol, (L.drums / 0.8) * m('vDrums'));
    ['piano', 'g1', 'g2'].forEach(k => B[k] && set(B[k].vol, (keys / 0.7) * m('vComp')));
  };
})();
