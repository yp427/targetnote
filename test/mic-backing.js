// The mic hears the app's own backing with a delay, and a quiet guitar on top: the guitar's notes come out, the band's don't.
const { chromium } = require('/opt/node-tools/node_modules/playwright');
(async () => {
  const browser = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] });
  const page = await browser.newPage();
  const errs = [];
  page.on('pageerror', e => errs.push(e.message));
  await page.goto('http://localhost:8765/index.html');
  const res = await page.evaluate(async () => {
    A.ensureAudio();
    const c = A.ctx;
    await c.resume();
    // the microphone: the app's output 150 ms late, plus plucked notes
    const mic = c.createMediaStreamDestination(),
      late = c.createDelay(1),
      leak = c.createGain();
    late.delayTime.value = 0.15;
    leak.gain.value = 0.02;
    CT.safeOut(c).last.connect(late);
    late.connect(leak);
    leak.connect(mic);
    navigator.mediaDevices.getUserMedia = async () => mic.stream;
    A.settings.gate = 0.0008;
    A.settings.micOffsetMs = 0;
    A.settings.noiseRms = 0;
    await A.mic.start();
    const got = [];
    A.mic.onNote(n => got.push(n));
    const st = A.settings;
    A.band.open({ style: 'funk', levels: st.levels, brightness: st.brightness, reverb: st.reverb, vinyl: false, keysGain: 1, variety: 1 });
    const spb = 0.55,
      t0 = c.currentTime + 0.3,
      chord = CT.bandChord(CT.songs.parseChord('Eb9'));
    const want = [51, 56, 61, 66, 58, 63, 54, 47].map((midi, i) => ({ midi, t: t0 + 5 + i * 1.3 }));
    want.forEach(({ midi, t }) => {
      const f = 440 * Math.pow(2, (midi - 69) / 12);
      for (let h = 1; h <= 7; h++) {
        const o = c.createOscillator(),
          g = c.createGain();
        o.frequency.value = f * h;
        g.gain.setValueAtTime(0, t);
        g.gain.linearRampToValueAtTime(0.004 / h, t + 0.004);
        g.gain.exponentialRampToValueAtTime(1e-6, t + 1.1);
        o.connect(g);
        g.connect(mic);
        o.start(t);
        o.stop(t + 1.2);
      }
    });
    for (let b = 0; b < 7; b++) {
      A.band.loopBar({ t0: t0 + b * 4 * spb, spb, meter: CT.meterFor(null, null, 'funk'), chord, next: chord, swing: 0, walking: false });
    }
    await new Promise(r => setTimeout(r, 16500));
    const close = (n, w) => Math.abs(n.t - w.t) < 0.12 && n.midi === w.midi;
    const out = {
      right: want.filter(w => got.some(n => close(n, w))).length,
      of: want.length,
      others: got.filter(n => n.t > t0 + 4 && !want.some(w => close(n, w))).map(n => n.midi + '@' + (n.t - t0).toFixed(2)),
      lagMs: Math.round(A.mic.tracker.lag * CT.NOTE_HOP * 1000)
    };
    A.mic.stop();
    return out;
  });
  console.log(JSON.stringify(res));
  if (res.right < res.of - 1) errs.push('missed guitar notes');
  if (res.others.length > 3) errs.push('took the band for the guitar');
  if (Math.abs(res.lagMs - 150) > 40) errs.push('wrong delay');
  console.log('ERRORS', errs.length ? errs.join('\n') : 'none');
  await browser.close();
  process.exit(errs.length ? 1 : 0);
})();
