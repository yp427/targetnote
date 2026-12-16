'use strict';
var CT = (typeof CT !== 'undefined') ? CT : {};
(function () {
  // Splash arpeggio (Cmaj7, C G B E): the archtop samples dressed to sound like an acoustic guitar in a room.
  // Each note rings its full sample and fades slowly from half a second in; uneven timing and volume, a slight
  // left-to-right spread by string, body EQ, open strings swelling in quietly (sympathetic ringing), and a
  // generated room reverb. Nothing is looped. Returns false when the samples aren't decoded yet.
  // AT: note times (about 400 ms apart). The ripple (template.html RUN 2450 ms) only bends the pick from about 7%
  // to 75% of its run (strong motion to about 70%), so it starts LEAD s before the first note: the pick starts moving as note 1 sounds and
  // is still moving for about 0.35 s after note 4 is struck (Yash on iPhone: it must not end before note 4). The ring carries on after it.
  const NOTES = [48, 55, 59, 64], AT = [0, 0.415, 0.805, 1.225], LEAD = 0.185, VEL = [1.0, 0.82, 0.78, 0.9], PAN = [-0.22, -0.07, 0.07, 0.22];
  // sympathetic strings: [midi, start, peak gain]
  const SYMP = [[55, 0.05, 0.12], [64, 0.10, 0.08], [64, 0.45, 0.07], [50, 0.9, 0.05]];
  // how long the sound lasts from the first note until its tail is inaudible
  const LEN = 4.0;
  function roomIR(c) {
    const SR = c.sampleRate, n = Math.floor(SR * 3.0), ir = c.createBuffer(2, n, SR);
    for (let ch = 0; ch < 2; ch++) {
      const d = ir.getChannelData(ch); let lp = 0;
      for (let i = 0; i < n; i++) {
        const x = i / SR, k = 0.15 + 0.8 * Math.exp(-x * 2.5); // darker as it decays
        lp += k * ((Math.random() * 2 - 1) - lp);
        d[i] = lp * Math.exp(-x * 2.3) * (i < SR * 0.012 ? i / (SR * 0.012) : 1);
      }
    }
    return ir;
  }
  function chain(c) {
    const out = CT.safeOut ? CT.safeOut(c) : c.destination;
    const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 9000; lp.Q.value = 0.5;
    let prev = lp;
    // body: low-mid warmth, air cavity, less boxiness, a little presence, then air on top
    [['peaking', 210, 1.1, 3], ['peaking', 100, 4, 3], ['peaking', 380, 2, -2.5], ['peaking', 2400, 1.5, 2], ['highshelf', 4500, 0.7, 2]].forEach(([ty, f, q, gn]) => {
      const e = c.createBiquadFilter(); e.type = ty; e.frequency.value = f; e.Q.value = q; e.gain.value = gn; prev.connect(e); prev = e;
    });
    const dry = c.createGain(); dry.gain.value = 0.85; prev.connect(dry); dry.connect(out);
    const pre = c.createDelay(); pre.delayTime.value = 0.022;
    const conv = c.createConvolver(); conv.buffer = roomIR(c);
    const wet = c.createGain(); wet.gain.value = 0.5;
    prev.connect(pre); pre.connect(conv); conv.connect(wet); wet.connect(out);
    return lp;
  }
  function voice(c, S, bus, midi, t, vel, peak, fadeAt, attack, skip, pan) {
    const sl = CT.gtrSlot(midi, vel), src = c.createBufferSource(), g = c.createGain();
    src.buffer = S.buf; src.playbackRate.value = sl.rate;
    const len = CT.GTR_SPRITE.slot - 0.04 - skip, end = t + len / sl.rate;
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(peak, t + attack);
    g.gain.setTargetAtTime(0, t + fadeAt, 0.5); g.gain.setValueAtTime(peak * 0.04, end - 0.12); g.gain.linearRampToValueAtTime(0, end);
    let last = g;
    if (pan != null && c.createStereoPanner) { const p = c.createStereoPanner(); p.pan.value = pan; g.connect(p); last = p; }
    src.connect(g); last.connect(bus); src.start(t, sl.start + skip, len); src.stop(end + 0.05);
  }
  // build the effect chain ahead of time: setting a convolver's buffer is slow on phones, and doing it at play
  // time delayed the ripple behind the sound
  function splashPrep(c) { if (!c.__tnSplashBus) c.__tnSplashBus = chain(c); return c.__tnSplashBus; }
  // t0: when the first note sounds (audio clock)
  function splashArp(c, t0) {
    const S = CT.gtrSamples && CT.gtrSamples(); if (!S) return false;
    const bus = splashPrep(c);
    NOTES.forEach((m, i) => voice(c, S, bus, m, t0 + AT[i], 0.8, 1.25 * VEL[i], 0.5, 0.004, 0, PAN[i]));
    // sympathetic strings: soft layer, slow swell, darker
    const dark = c.createBiquadFilter(); dark.type = 'lowpass'; dark.frequency.value = 1800; dark.connect(bus);
    SYMP.forEach(([m, at, gn]) => voice(c, S, dark, m, t0 + at, 0.2, gn, 0.6, 0.35, 0.03, null));
    return true;
  }
  Object.assign(CT, { splashArp, splashPrep, SPLASH_AT: AT, SPLASH_NOTES: NOTES, SPLASH_LEN: LEN, SPLASH_LEAD: LEAD });
  if (typeof module !== 'undefined') module.exports = CT;
})();
