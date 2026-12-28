// ensureAudio(true) rebuilds the audio engine when the output's sample rate changed (CarPlay/Bluetooth crackle)
// and keeps it otherwise. Needs the dist server on 8765.
const { chromium } = require('/opt/node-tools/node_modules/playwright');
(async () => {
  const b = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] }),
    p = await b.newPage();
  const errs = [];
  p.on('pageerror', e => errs.push(e.message));
  await p.goto('http://localhost:8765/index.html');
  await p.waitForTimeout(500);
  const r = await p.evaluate(async () => {
    const out = [];
    A.ensureAudio();
    const c0 = A.ctx,
      r0 = c0.sampleRate;
    A.ensureAudio(true);
    out.push(['same rate keeps the engine', A.ctx === c0]);
    const Real = window.AudioContext,
      other = r0 === 44100 ? 48000 : 44100;
    window.AudioContext = function (o) {
      return new Real(Object.assign({}, o, { sampleRate: other }));
    };
    A.ensureAudio(true);
    out.push(['new rate rebuilds', A.ctx !== c0 && A.ctx.sampleRate === other]);
    out.push(['band, mic, fret follow', A.band.ctx === A.ctx && A.mic.ctx === A.ctx && A.fret.ctx === A.ctx]);
    const c1 = A.ctx;
    A.ensureAudio(true);
    out.push(['stable after rebuild', A.ctx === c1]);
    // the band still plays on the new context
    const st = A.settings;
    A.band.open({
      style: 'jazz',
      levels: st.levels,
      mute: st.mute,
      brightness: st.brightness,
      reverb: st.reverb,
      vinyl: false,
      keysGain: 1,
      variety: 1
    });
    const loop = CT.buildLoop({ rung: 1, quality: 'major', key: 0, richness: 1, variety: 1, sess: {} });
    A.band.loopBar({ t0: A.ctx.currentTime + 0.1, spb: 0.5, chord: loop.chords[0], next: loop.chords[0], swing: 1 });
    A.band.close();
    await new Promise(r => setTimeout(r, 700));
    out.push(['old context closed', c0.state === 'closed']);
    return out;
  });
  r.forEach(([k, v]) => {
    console.log((v ? 'ok   ' : 'FAIL ') + k);
    if (!v) errs.push(k);
  });
  console.log('ERRORS', errs.length ? errs.join('\n') : 'none');
  await b.close();
})();
