// The ride cymbal, computed once into sample buffers.
(function () {
  // Rendered once into buffers from measurements of a dark 22" medium ride (reference recording):
  // medium stroke is broad and flat from about 1.4 to 5.6 kHz with a low wash near 400 Hz, takes
  // about 15 ms to bloom, holds its body, and loses the top end above 9 kHz within about 0.15 s.
  // The bell is a few strong tones between 1.7 and 3.9 kHz that ring longer.
  function bp(sr, fc, q) {
    const w = (2 * Math.PI * fc) / sr,
      al = Math.sin(w) / (2 * q),
      a0 = 1 + al;
    return { b0: al / a0, b2: -al / a0, a1: (-2 * Math.cos(w)) / a0, a2: (1 - al) / a0, x1: 0, x2: 0, y1: 0, y2: 0 };
  }

  function bpRun(f, x) {
    const y = f.b0 * x + f.b2 * f.x2 - f.a1 * f.y1 - f.a2 * f.y2;
    f.x2 = f.x1;
    f.x1 = x;
    f.y2 = f.y1;
    f.y1 = y;
    return y;
  }

  function rideBuffer(ctx, kind, seed) {
    const sr = ctx.sampleRate,
      sec = kind === 'bell' ? 2.6 : 2.2,
      len = Math.floor(sr * sec),
      buf = ctx.createBuffer(1, len, sr),
      d = buf.getChannelData(0);
    let rs = (seed * 2654435761) >>> 0;
    const R = () => {
      rs ^= rs << 13;
      rs >>>= 0;
      rs ^= rs >>> 17;
      rs ^= rs << 5;
      rs >>>= 0;
      return rs / 4294967296;
    };
    const db = x => Math.pow(10, x / 20);
    const PT = kind === 'stick' ? Math.pow(2, 3 / 12) : 1; // stick ride tuned 3 semitones above the reference
    const bands =
      kind === 'stick'
        ? [
            [432, 10, 0, 1.0],
            [640, 2.6, -12, 0.5],
            [1500, 0.9, -14, 0.55],
            [3200, 0.9, -10, 0.42],
            [6000, 1.0, -11, 0.22],
            [8500, 1.0, -16, 0.08],
            [12000, 0.8, -7, 0.035]
          ]
        : kind === 'bell'
          ? [
              [450, 1.5, -20, 0.9],
              [1500, 1.0, -22, 0.7],
              [3000, 1.0, -12, 0.5],
              [6000, 1.0, -24, 0.2]
            ]
          : [
              [440, 3.2, -3, 1.4],
              [1500, 0.9, -9, 0.95],
              [3200, 0.9, -6, 0.62],
              [6000, 1.0, -9, 0.27],
              [10500, 0.9, -11, 0.06]
            ];
    const parts =
      kind === 'bell'
        ? [
            [1674, -12, 1.6],
            [1981, -8, 1.8],
            [2579, 0, 1.5],
            [3106, -1, 1.3],
            [3908, -7, 0.9],
            [5146, -14, 0.5]
          ]
        : [
            [1949, -4, 1.0],
            [2099, -5, 0.9],
            [2299, -6, 0.9],
            [2627, -6, 0.8],
            [3085, -2, 0.75],
            [3295, -3, 0.7],
            [4247, 0, 0.55],
            [5313, -8, 0.4],
            [6541, -6, 0.3],
            [7101, -7, 0.25]
          ];
    const partGain = kind === 'bell' ? 0.5 : kind === 'stick' ? 0.1 : 0.07;
    const F = bands.map(b =>
      Object.assign(bp(sr, Math.min(b[0] * PT, sr * 0.45) * (0.97 + 0.06 * R()), b[1]), {
        e: db(b[2]) * 3,
        k: Math.exp(-1 / (sr * b[3] * (0.9 + 0.2 * R())))
      })
    );
    // partials as rotating phasors with per-sample decay, so the loop needs no sin/exp calls
    const P = parts.map(p => {
      const w = (2 * Math.PI * p[0] * PT * (0.99 + 0.02 * R())) / sr,
        ph = R() * 6.283,
        a = db(p[1]) * partGain;
      return {
        c: Math.cos(w),
        s: Math.sin(w),
        re: a * Math.cos(ph),
        im: a * Math.sin(ph),
        k: Math.exp(-1 / (sr * p[2] * (0.85 + 0.3 * R())))
      };
    });
    const ka = Math.exp(-1 / (sr * (kind === 'bell' ? 0.003 : kind === 'stick' ? 0.007 : 0.006)));
    let pk = 0,
      att = 1;
    for (let i = 0; i < len; i++) {
      const n = R() * 2 - 1;
      let v = 0;
      for (let j = 0; j < F.length; j++) {
        const f = F[j];
        v += bpRun(f, n) * f.e;
        f.e *= f.k;
      }
      for (let j = 0; j < P.length; j++) {
        const q = P[j],
          re = q.re * q.c - q.im * q.s;
        q.im = (q.re * q.s + q.im * q.c) * q.k;
        q.re = re * q.k;
        v += q.im;
      }
      v *= 1 - att;
      att *= ka;
      d[i] = v;
      const a = v < 0 ? -v : v;
      if (a > pk) pk = a;
    }
    if (kind === 'stick') {
      // a little definition on top of the wash: a quiet bell-tone ping and a short stick tick
      const ping = [
        [1981, 0.5],
        [2579, 1],
        [3106, 0.8],
        [3908, 0.35]
      ].map(q => ({ w: (2 * Math.PI * q[0] * PT * (0.995 + 0.01 * R())) / sr, a: q[1], ph: R() * 6.283 }));
      const tick = bp(sr, 4300 * PT, 1.3),
        kp = Math.exp(-1 / (sr * 0.32)),
        kt = Math.exp(-1 / (sr * 0.005)),
        kr = Math.exp(-1 / (sr * 0.0012));
      const PING = pk * 0.18,
        TICK = pk * 1.3;
      let ep = 1,
        et = 1,
        er = 1;
      for (let i = 0; i < len && ep > 1e-4; i++) {
        let pv = 0;
        for (const q of ping) pv += Math.sin(q.ph + q.w * i) * q.a;
        const tv = bpRun(tick, R() * 2 - 1);
        d[i] += (1 - er) * (pv * PING * ep + tv * TICK * et);
        ep *= kp;
        et *= kt;
        er *= kr;
      }
      pk = 0;
      for (let i = 0; i < len; i++) {
        const a = d[i] < 0 ? -d[i] : d[i];
        if (a > pk) pk = a;
      }
    }
    const fade = Math.floor(sr * 0.05);
    for (let i = 0; i < len; i++) {
      d[i] /= pk;
      if (i > len - fade) d[i] *= (len - i) / fade;
    }
    return buf;
  }

  Object.assign(CT, { rideBuffer });
})();
