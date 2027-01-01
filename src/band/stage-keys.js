// Keyboards and basses of the Contemporary, Latin and Practice styles: the recorded Rhodes and electric bass, and a
// modelled organ, clavinet and synth bass. The piano and the upright bass are the jazz styles' own.
(function () {
  const { clamp, gauss, mod } = CT.util;
  const { pcsOf, nearestNote } = CT;
  const gs = () => gauss() * 0.7;
  const P = CT.Band.prototype;
  const hz = m => 440 * Math.pow(2, (m - 69) / 12);

  // ---- Rhodes: touch picks the recording, and more notes make each one softer. o: { spread (s a note), rel }
  P.epiano = function (t, notes, dur, v, o) {
    const s = this.soundOf('keys');
    if (s && s !== 'rhodes') return this.playKeys(s, t, notes, dur, v, o);
    o = o || {};
    notes = notes.slice().sort((a, b) => a - b);
    const n = notes.length,
      f = Math.pow(3 / Math.max(3, n), 0.5),
      rec = this.recorded('rh', 'Keys');
    notes.forEach((m, i) => {
      const nv = clamp(v * f * (i === n - 1 ? 1.08 : i ? 0.78 : 0.86) * (1 + gs() * 0.06), 0.05, 1),
        at = t + (o.spread ? i * o.spread * (0.7 + Math.random() * 0.6) : Math.random() * 0.009);
      if (!rec) return this.rhodes(at, m, dur, nv * 0.44);
      CT.playRecorded(
        this.ctx,
        'rh',
        m,
        clamp(Math.round(nv * 5.6 - 0.6 + gs() * 0.2), 0, 3),
        at,
        dur * (1 + gs() * 0.04),
        0.25 + 0.9 * nv,
        this.soundBus('keys', 'rhodes').inp,
        { rel: o.rel || (dur < 0.3 ? 0.03 : 0.08), lp: 2600 + 5500 * nv, dull: 500, near: 0.2 }
      );
    });
  };

  // ---- Organ: nine drawbars on tonewheels that never stop, so every key catches them at a different point, which is
  // where the click at the start of a note comes from. The top octave of wheels repeats.
  const WHEEL = [1, 3, 2, 4, 6, 8, 10, 12, 16];
  const waves = new WeakMap(); // context -> { drawbars and range: [waves] }
  function organWave(ctx, regs, f) {
    if (!waves.has(ctx)) waves.set(ctx, {});
    const W = waves.get(ctx),
      folds = Math.ceil(Math.log2((f * 16) / 5900)), // changes where another drawbar folds back
      id = regs + folds + (f * 12 > 5900) + (f * 10 > 5900) + (f * 6 > 5900),
      list = W[id] || (W[id] = []);
    if (list.length >= 6) return list[Math.floor(Math.random() * 6)];
    const re = new Float32Array(18),
      im = new Float32Array(18),
      add = (h, level) => {
        while (f * h > 5900 && h % 2 === 0) h /= 2;
        const th = Math.random() * 6.283;
        re[h] += level * Math.sin(th);
        im[h] += level * Math.cos(th);
      };
    [...regs].forEach((c, j) => +c && add(WHEEL[j], Math.pow(10, (-3 * (8 - c)) / 20)));
    add(3, 0.016); // neighbouring wheels leak through very quietly
    const w = ctx.createPeriodicWave(re, im, { disableNormalization: true });
    list.push(w);
    return w;
  }
  // o: { swell (s for the foot on the pedal), roll (s a note), perc }
  P.organ = function (t, notes, dur, v, regs, o) {
    const ctx = this.ctx,
      out = this.soundBus('extras', 'organ').inp;
    o = o || {};
    t = Math.max(t, ctx.currentTime);
    const osc = (f, wave) => {
      const s = ctx.createOscillator();
      if (wave) s.setPeriodicWave(wave);
      s.frequency.value = f;
      return s;
    };
    notes.forEach((m, i) => {
      const t0 = t + Math.random() * 0.012 + (o.roll ? i * o.roll : 0),
        end = t0 + dur,
        f = hz(m) / 2,
        a = (v * 0.11) / Math.pow(Math.max(3, notes.length) / 3, 0.5),
        g = ctx.createGain(),
        s = osc(f * (1 + gs() * 0.0002), organWave(ctx, regs, f));
      g.gain.setValueAtTime(0, t0);
      if (o.swell) {
        g.gain.linearRampToValueAtTime(a * 0.45, t0 + 0.002);
        g.gain.linearRampToValueAtTime(a, t0 + Math.min(dur * 0.7, o.swell));
      } else g.gain.linearRampToValueAtTime(a, t0 + 0.002);
      g.gain.setValueAtTime(a, end);
      g.gain.linearRampToValueAtTime(0, end + 0.006);
      s.connect(g);
      g.connect(out);
      s.start(t0);
      s.stop(end + 0.02);
      if (!o.perc) return;
      const p = osc(f * 6),
        pg = ctx.createGain();
      pg.gain.setValueAtTime(a * 0.9, t0);
      pg.gain.setTargetAtTime(0, t0, 0.09);
      p.connect(pg);
      pg.connect(out);
      p.start(t0);
      p.stop(t0 + 0.6);
    });
  };
  // the switch for the rotating speaker: it takes a moment to come up to speed, and longer to slow down
  P.leslie = function (t, fast) {
    (this.rotors || []).forEach(r =>
      r.osc.forEach(o => o.frequency.setTargetAtTime(fast ? r.fast : r.slow, t, fast ? r.tau : r.tau * 1.6))
    );
  };

  // ---- Clavinet: a rubber tip taps the string onto an anvil and two pickups listen, so each harmonic's level follows
  // from where the pickups sit. Notes are made every third key and three touches; yarn stops the string on release.
  const clavs = {};
  function clavNote(ctx, key, touch) {
    const id = key + '-' + touch;
    if (clavs[id]) return clavs[id];
    const sr = 24000,
      n = Math.floor(sr * 1.6),
      b = ctx.createBuffer(1, n, sr),
      d = b.getChannelData(0),
      f = hz(key),
      top = [2000, 3300, 5200][touch];
    for (let k = 1; k < 48; k++) {
      const fk = f * k * Math.sqrt(1 + 0.00022 * k * k);
      if (fk > 9000) break;
      const w = (2 * Math.PI * fk) / sr,
        dec = 1.5 + f / 260 + fk / 520,
        ph = Math.random() * 0.4,
        c = 2 * Math.cos(w),
        fall = Math.exp((-dec * 2.6) / sr),
        ring = Math.exp((-dec * 0.8) / sr);
      let a = (Math.sin(k * Math.PI * 0.105) * 0.9 + Math.sin(k * Math.PI * 0.27) * 0.75) * Math.pow(k, -0.55) * Math.exp(-fk / top) * 0.6,
        r = a / 1.5,
        y1 = Math.sin(ph - w),
        y2 = Math.sin(ph - 2 * w);
      for (let i = 0; i < n; i++) {
        const y = c * y1 - y2;
        y2 = y1;
        y1 = y;
        d[i] += (a + r) * y; // a fast fall first, then a slower ring, as the string settles
        a *= fall;
        r *= ring;
      }
    }
    let y = 0,
      e = 0;
    for (let i = 0; i < 270; i++) {
      y += 0.55 * (Math.random() * 2 - 1 - y);
      d[i] += y * 0.7 * Math.exp(-i / 38); // the tip meeting the anvil
    }
    for (let i = 0; i < 22; i++) d[i] *= i / 22;
    for (let i = 0; i < 4900; i++) e += d[i] * d[i];
    e = 0.1 / Math.sqrt(e / 4900);
    for (let i = 0; i < n; i++) d[i] *= e;
    return (clavs[id] = b);
  }
  P.clav = function (t, m, dur, v) {
    const kb = this.soundOf('keys');
    if (kb !== 'clav') return this.playKeys(kb, t, [m], dur, v);
    if (this.midi('Keys')) return this.rhodes(t, m, dur, v * 0.4);
    const ctx = this.ctx,
      s = ctx.createBufferSource(),
      g = ctx.createGain(),
      key = Math.round(m / 3) * 3,
      rate = Math.pow(2, (m - key + gs() * 0.02) / 12);
    t = Math.max(t, ctx.currentTime);
    const end = t + dur;
    s.buffer = clavNote(ctx, key, v < 0.45 ? 0 : v < 0.75 ? 1 : 2);
    s.playbackRate.value = rate;
    s.playbackRate.setTargetAtTime(rate * 0.985, end, 0.02);
    g.gain.setValueAtTime(0.2 + 0.85 * v, t);
    g.gain.setTargetAtTime(0, end, 0.014);
    s.connect(g);
    g.connect(this.soundBus('keys', 'clav').inp);
    s.start(t);
    s.stop(end + 0.12);
  };
  // make the notes ahead of time, one a tick, so the first bars don't hold up the band
  CT.warmClav = ctx => {
    if (window.OfflineAudioContext && ctx instanceof OfflineAudioContext) return;
    let i = 0;
    const next = () => {
      if (i >= 39) return;
      clavNote(ctx, 42 + 3 * Math.floor(i / 3), i % 3);
      i++;
      setTimeout(next, 25);
    };
    next();
  };

  // ---- Basses. One note on whatever bass the style has. o: { ms (against the beat), rel }
  P.stageBass = function (t, m, dur, v, o) {
    o = o || {};
    const kind = this.soundOf('bass');
    if (kind === 'upright') return this.upright(t, m, dur, v, { lean: o.ms || 0, rel: o.rel });
    while (m < 28) m += 12;
    while (m > 55) m -= 12;
    if (kind === 'synth' && !this.midi('Bass')) return this.synthBass(t, m, dur, v);
    // the note swells in under the fingertip, so the finger moves 8 ms early
    t += this.lean('bass', (o.ms || 0) - 8, 1.2);
    if (!this.recorded('fb', 'Bass')) return this.roundBass(t + 0.008, m, dur, v * 0.62 * ((this.style.desk || {}).bass || 1), 0.7, 0.6);
    CT.playRecorded(this.ctx, 'fb', m, 0, t, dur, 0.35 + 0.65 * v, this.soundBus('bass', 'ebass').inp, {
      str: m < 33 ? 4 : m < 38 ? 3 : m < 43 ? 2 : 1,
      near: 1,
      soft: 0.012,
      open: 0.035,
      fade: 0.55,
      rel: o.rel || 0.045,
      lp: 450 + 1100 * v,
      dull: 260,
      cents: gs() * 2
    });
  };
  // a string touched without pressing it down
  P.deadNote = function (t, m, v) {
    if (this.soundOf('bass') === 'ebass' && this.recorded('ebg', 'Bass'))
      CT.playRecorded(this.ctx, 'ebg', m, 0, t, 0.08, 0.22 * v, this.soundBus('bass', 'ebass').inp, { near: 2, soft: 0.006, lp: 700 });
  };
  // a plain round synth bass: a sine with a little triangle
  P.synthBass = function (t, m, dur, v) {
    const ctx = this.ctx,
      g = ctx.createGain();
    t = Math.max(t, ctx.currentTime);
    const end = t + dur;
    [
      ['sine', 1],
      ['triangle', 0.35]
    ].forEach(([type, level]) => {
      const o = ctx.createOscillator(),
        a = ctx.createGain();
      o.type = type;
      o.frequency.value = hz(m);
      a.gain.value = level;
      o.connect(a);
      a.connect(g);
      o.start(t);
      o.stop(end + 0.2);
    });
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(v, t + 0.008);
    g.gain.setTargetAtTime(v * 0.75, t + 0.02, 0.15);
    g.gain.setTargetAtTime(0, end, 0.022);
    g.connect(this.soundBus('bass', 'synth').inp);
  };

  // ---- Voicings by where the top note should land. Only tones the symbol names (Yash, 2026-12-16).
  const seventh = (c, tones) => tones.find(p => [9, 10, 11].includes(mod(p - c.root, 12)));
  const near = (pcs, target, lo, hi) => {
    let best = null;
    for (let m = lo; m <= hi; m++)
      if (pcs.includes(mod(m, 12)) && (best == null || Math.abs(m - target) < Math.abs(best - target))) best = m;
    return best;
  };
  // Two hands on the piano: the third and seventh in the left, a chord tone nearest `top` over them and one between.
  function shellUnder(c, top) {
    const Q = CT.QUAL[c.q],
      third = mod(c.root + Q.third, 12),
      fifth = mod(c.root + Q.fifth, 12),
      tones = [...new Set(pcsOf(c).concat([mod(c.root, 12), fifth]))],
      sev = seventh(c, tones),
      other = sev == null ? fifth : sev;
    top = Math.max(62, Math.min(81, top));
    const lows = [];
    for (let m = 50; m <= 58; m++)
      [
        [third, other],
        [other, third]
      ].forEach(([a, b]) => mod(m, 12) === a && lows.push([m, m + mod(b - a, 12)]));
    const low = lows.sort((x, y) => Math.abs(x[1] - 60) - Math.abs(y[1] - 60))[0],
      hi = near(tones, Math.max(top, low[1] + 3), low[1] + 3, 84),
      rest = tones.filter(p => !low.concat([hi]).some(m => mod(m, 12) === p)),
      mid = near(rest.length ? rest : tones, (low[1] + hi) / 2, low[1] + 2, hi - 2);
    return low.concat(mid == null ? [] : [mid], [hi]);
  }
  // close voicings for the organ. lite: third, seventh and root only
  function organPad(c, top, lite) {
    const all = pcsOf(c),
      sev = seventh(c, all),
      tones = lite && sev != null ? [mod(c.root + CT.QUAL[c.q].third, 12), sev, mod(c.root, 12)] : all;
    let win = null,
      cost = 1e9;
    for (let b = 55; b < 72; b++) {
      if (!tones.includes(mod(b, 12))) continue;
      const v = [b],
        rest = tones.filter(p => p !== mod(b, 12));
      rest.sort((x, y) => mod(x - b, 12) - mod(y - b, 12)).forEach(p => v.push(b + mod(p - b, 12)));
      const k = Math.abs(v[v.length - 1] - top);
      if (k < cost) {
        cost = k;
        win = v;
      }
    }
    return win;
  }

  Object.assign(CT, { shellUnder, organPad, nearTone: near, nearestNote });
})();
