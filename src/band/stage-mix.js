// The mix of the Contemporary, Latin and Practice styles: amplifiers, a rotating speaker, tremolo and echo, one bus an
// instrument. The piano and the upright bass go through the same buses as in the jazz styles (recorded-mix.js).
// A style's desk (stage-styles.js): { bass, drums, growl, hall (s), kitRoom, kitHall, buses: { name: [type, level, ...] } }
(function () {
  const P = CT.Band.prototype;
  const curves = {};
  // valves: gain k, pushed off centre by bias, so the overtones are uneven like an amplifier's
  function curve(k, bias) {
    const id = k + '/' + bias;
    if (curves[id]) return curves[id];
    const c = new Float32Array(2049),
      z = Math.tanh(k * bias);
    for (let i = 0; i < 2049; i++) c[i] = (Math.tanh(k * (i / 1024 - 1 + bias)) - z) / Math.tanh(k * (1 + bias));
    return (curves[id] = c);
  }

  P.openStage = function (cfg) {
    const ctx = this.ctx,
      { bus, filt, squeeze, chain, G, wet, shine, hallIR } = this.desk,
      D = Object.assign({ hall: 1.3, drums: 1, bass: 1, growl: 1, kitRoom: 0.4, kitHall: 0.17, buses: {} }, this.style.desk),
      B = this.rb;
    const shaper = (k, bias) => {
      const w = ctx.createWaveShaper();
      w.curve = curve(k, bias);
      w.oversample = '4x';
      return w;
    };
    const lfo = (hz, cos) => {
      const o = ctx.createOscillator();
      if (cos) o.setPeriodicWave(ctx.createPeriodicWave(new Float32Array([0, 1]), new Float32Array([0, 0])));
      o.frequency.value = hz;
      o.start();
      this.nodes.push(o);
      return o;
    };
    // left and right swap places slowly, as on a suitcase Rhodes; chorus thickens it
    const sway = (hz, depth, chorus) => {
      const inp = G(1),
        out = ctx.createChannelMerger(2);
      [1, -1].forEach((s, i) => {
        const g = G(1 - depth / 2);
        chain(lfo(hz), G((s * depth) / 2), g.gain);
        inp.connect(g);
        g.connect(out, 0, i);
        if (!chorus) return;
        const d = ctx.createDelay(0.05),
          w = G(chorus);
        d.delayTime.value = 0.011 + 0.003 * i;
        chain(lfo(0.55 + 0.13 * i), G(0.0016), d.delayTime);
        chain(inp, d, w);
        w.connect(out, 0, i);
      });
      return { inp, out };
    };
    // The organ's own chorus, then a rotary speaker: horn and drum turn separately, at two speeds (leslie() in
    // stage-keys.js flips the switch). Each microphone hears the horn come and go: louder and brighter as it faces the
    // mic, a few cents sharp then flat as it passes, plus the back of the horn off the cabinet wall.
    const rotary = () => {
      const inp = G(1),
        pre = G(1),
        out = ctx.createChannelMerger(2),
        scan = ctx.createDelay(0.02),
        amp = shaper(1.5, 0.12);
      scan.delayTime.value = 0.0011;
      chain(lfo(6.9), G(0.00028), scan.delayTime);
      chain(inp, G(0.62), pre);
      chain(inp, scan, G(0.5), pre);
      chain(pre, G(1.5), amp);
      this.rotors = [];
      const part = (split, slow, fast, tau, dop, am, level) => {
        const s = chain(amp, ...split),
          a = lfo(slow),
          b = lfo(slow, true);
        this.rotors.push({ osc: [a, b], slow, fast, tau });
        // two mics a little over a quarter turn apart, and a reflection half a turn behind each
        [0.9, -0.9].forEach((ang, i) =>
          [
            [ang, 1, 0.003],
            [ang + Math.PI, 0.3, 0.0052]
          ].forEach(([th, v, d0]) => {
            const d = ctx.createDelay(0.02),
              g = G(1 - am / 2),
              e = G(v * level);
            d.delayTime.value = d0;
            chain(a, G(Math.cos(th) * dop), d.delayTime);
            chain(b, G(Math.sin(th) * dop), d.delayTime);
            chain(b, G((Math.cos(th) * am) / 2), g.gain);
            chain(a, G((-Math.sin(th) * am) / 2), g.gain);
            chain(s, d, g, e);
            e.connect(out, 0, i);
          })
        );
      };
      part([filt('highpass', 520, 0.6), filt('lowpass', 2300, 0.5)], 0.78, 6.6, 0.45, 0.00028, 0.42, 1.4);
      part([filt('highpass', 2300, 0.5), filt('lowpass', 6200, 0.6)], 0.78, 6.6, 0.45, 0.00028, 0.62, 1.7);
      part([filt('lowpass', 560, 0.6)], 0.66, 5.8, 1.5, 0.00007, 0.3, 0.8);
      return { inp, out };
    };
    // a dotted eighth echo at the style's tempo (echoTime below), each repeat quieter and darker
    const echo = () => {
      const inp = G(1),
        out = G(1),
        d = ctx.createDelay(2),
        fb = G(0.34);
      this.echo = d.delayTime;
      d.delayTime.value = 0.53;
      inp.connect(out);
      chain(inp, d, filt('lowpass', 2100, 0.5), G(0.42), out);
      chain(d, filt('lowpass', 1900, 0.5), fb, d);
      return { inp, out };
    };
    // gain into two stages of valves, tight in the lows so chords stay readable, then a speaker cabinet
    const dirt = (g1, g2, bright, big) => [
      filt('highpass', big ? 85 : 130, 0.7),
      filt('peaking', big ? 600 : 850, 0.6, big ? 3 : 4),
      G(g1),
      shaper(1.5, 0.18),
      filt('highpass', big ? 60 : 90, 0.7),
      filt('lowpass', 6500, 0.5),
      G(g2),
      shaper(1.4, -0.08),
      filt('highpass', big ? 65 : 85, 0.7),
      filt('peaking', big ? 125 : 130, 0.8, big ? 5 : 2),
      filt('peaking', 330, 0.8, big ? 2 : -1.5),
      filt('peaking', 1150, 0.9, big ? -2 : -3),
      filt('peaking', 2500, 0.8, bright),
      filt('lowpass', big ? 5000 : 4300, 0.8),
      filt('lowpass', 5600, 0.6)
    ];
    const top = () => filt('highshelf', 3000, 0.5, shine); // the Brightness setting
    const hall = ctx.createConvolver();
    hall.buffer = hallIR(D.hall);
    chain(hall, filt('highpass', 220, 0.5), filt('lowpass', 5200, 0.4), G(1.45 * wet), this.master);

    // every kind of bus: [effects, level, to the room, to the hall, pan]
    const KINDS = {
      rhodes: (l, hz, depth, chorus) => [
        [
          filt('highpass', 75, 0.5),
          filt('peaking', 260, 0.8, -2.5),
          filt('peaking', 1700, 0.8, 1),
          G(1.6),
          shaper(0.9, 0.08),
          filt('lowpass', 5200, 0.5),
          top(),
          sway(hz, depth, chorus)
        ],
        l,
        0.16,
        0.34,
        0
      ],
      organ: l => [[filt('highpass', 70, 0.5), rotary(), top()], l, 0.34, 0.24, -0.1],
      clav: l => [
        [
          filt('highpass', 140, 0.6),
          filt('peaking', 1100, 0.7, 3),
          G(5),
          shaper(1.5, 0.2),
          filt('highpass', 120, 0.6),
          filt('peaking', 420, 0.8, 1),
          filt('peaking', 2300, 0.8, 4),
          filt('lowpass', 5600, 0.6),
          top()
        ],
        l,
        0.26,
        0.05,
        0.16
      ],
      clean: (l, pan, h, dreamy) => [
        [
          filt('highpass', 85, 0.6),
          filt('peaking', 240, 0.8, 1.5),
          G(1.8),
          shaper(1.1, 0.12),
          filt('lowpass', 5400, 0.5),
          squeeze(-26, 12, 2.2, 0.012, 0.2),
          top()
        ].concat(dreamy ? [echo(), sway(0.6, 0.12, 0.45)] : []),
        l,
        0.3,
        h,
        pan
      ],
      crunch: (l, pan, g) => [dirt(g, 1.4, 2.5).concat(top()), l, 0.3, 0.07, pan],
      heavy: (l, pan, g) => [dirt(g || 26, g ? 2.4 : 3.2, 3.5, true).concat(top()), l, 0.24, 0.05, pan],
      nylon: l => [[filt('highpass', 80, 0.5), filt('lowshelf', 220, 0.5, 2), filt('lowpass', 4200, 0.5), top()], l, 0.3, 0.2, -0.3],
      synth: l => [[G(1.6), shaper(1.2, 0.2), filt('highpass', 34, 0.6), filt('lowpass', 700, 0.5)], l, 0.02, 0, 0]
    };
    for (const k in D.buses) {
      const [kind, ...set] = D.buses[k];
      B[k] = bus(...KINDS[kind](...set), hall);
    }
    // a bass played with the fingers, tone rolled off. The valves are pushed just enough for a little growl and the
    // overtones that small speakers need
    if (this.style.bass === 'ebass')
      B.ebass = bus(
        [
          filt('highpass', 36, 0.6),
          filt('lowpass', 900, 0.5),
          G(4 * D.growl),
          shaper(1.3, 0.25),
          filt('highpass', 34, 0.6),
          filt('lowshelf', 95, 0.7, 3),
          filt('peaking', 550, 0.8, 1 + D.growl),
          filt('lowpass', 800 + 400 * D.growl, 0.5),
          squeeze(-24, 12, 3, 0.004, 0.2)
        ],
        0.21 * D.bass,
        0.07,
        0.02,
        0,
        hall
      );
    B.kit = bus([filt('highpass', 40, 0.6), filt('lowpass', 9000, 0.4)], 0.8 * 0.87 * D.drums, D.kitRoom, D.kitHall, 0, hall);
    this.kitOut = B.kit.inp;
    this.gtrs = {};
    this.hand = { top: 67 }; // where the fretting hand is (archtop.js)
  };

  // The Settings levels and the pop-up's mix sliders for these buses. The first instrument of a style has its own
  // slider, the second (style.players) another.
  P.mixStage = function (set, L, keys, m) {
    const B = this.rb;
    ['ebass', 'synth'].forEach(k => B[k] && set(B[k].vol, (L.bass / 0.75) * m('vBass')));
    set(B.kit.vol, (L.drums / 0.8) * m('vDrums'));
    (this.style.players || []).forEach((p, i) =>
      (p.bus || [p.kind]).forEach(k => B[k] && set(B[k].vol, (keys / 0.7) * m(i ? 'vComp2' : 'vComp')))
    );
  };
})();
