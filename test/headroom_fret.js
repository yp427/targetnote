// Peak check for fret taps and the launch splash arpeggio, alone and on top of a loud band.
// node test/headroom_fret.js   (needs: python3 -m http.server 8765 --directory dist)
const { chromium } = require('/opt/node-tools/node_modules/playwright');
(async () => {
  const browser = await chromium.launch();
  const page = await (await browser.newContext()).newPage();
  const errs = [];
  page.on('pageerror', e => errs.push(e.message));
  await page.goto('http://localhost:8765/index.html');
  await page.evaluate(() => CT.loadGuitar(new OfflineAudioContext(1, 1, 44100)));
  const res = await page.evaluate(async () => {
    const db = x => +(20 * Math.log10(Math.max(x, 1e-9))).toFixed(1),
      out = [];
    async function run(label, notes, withBand) {
      const sr = 44100,
        ctx = new OfflineAudioContext(2, sr * 4, sr),
        fs = new CT.FretSound(ctx);
      // taps land at 0.5 s (the app's output stage is long settled by the time anyone taps); offline contexts can't resume
      Object.defineProperty(ctx, 'currentTime', { get: () => 0.5 });
      ctx.resume = () => Promise.resolve();
      if (withBand) {
        localStorage.clear();
        CT.setAllStyleOpts({});
        ['vDrums', 'vBass', 'vComp'].forEach(k => CT.setStyleOpt('funk', k, 1.5));
        const band = new CT.Band(ctx),
          st = CT.settings();
        band.open({
          style: 'funk',
          levels: { drums: 1, bass: 1, keys: 1 },
          mute: st.mute,
          brightness: st.brightness,
          reverb: 1,
          vinyl: true,
          keysGain: 1,
          variety: 2
        });
        const loop = CT.buildLoop({ rung: 1, quality: 'major', key: 0, richness: 1, variety: 2, sess: {} }),
          c = loop.chords[0];
        band.scheduleBar({ t0: 0.2, spb: 0.5, chord: c, next: c, barIn: 0, chordBarsLeft: 1, swing: 0.1, walking: true });
        band.scheduleBar({ t0: 2, spb: 0.5, chord: c, next: c, barIn: 0, chordBarsLeft: 1, swing: 0.1, walking: true });
      }
      notes.forEach(([s, f]) => fs.play(s, f));
      const b = await ctx.startRendering();
      let pk = 0;
      for (let ch = 0; ch < 2; ch++) {
        const d = b.getChannelData(ch);
        for (let i = 0; i < d.length; i++) pk = Math.max(pk, Math.abs(d[i]));
      }
      out.push({ label, peak: db(pk) });
    }
    const splash = [
        [1, 3],
        [3, 0],
        [4, 0],
        [5, 0]
      ],
      strum = [
        [0, 3],
        [1, 2],
        [2, 0],
        [3, 0],
        [4, 0],
        [5, 3]
      ];
    await run('one tap (low E fret 3)', [[0, 3]]);
    await run('splash Cmaj7, all 4 at once', splash);
    await run('6-string G chord at once', strum);
    await run('6-string G chord + funk band, levels and mix maxed', strum, true);
    return out;
  });
  res.forEach(r => console.log(r.label.padEnd(52), 'peak', r.peak, 'dBFS'));
  console.log('ERRORS', errs.length ? errs.join('\n') : 'none');
  await browser.close();
})();
