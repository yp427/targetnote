// Every band option renders without an error or a silent or broken result, style by style.
const { chromium } = require('/opt/node-tools/node_modules/playwright');
(async () => {
  const browser = await chromium.launch();
  const errs = [];
  const open = async () => {
    const page = await (await browser.newContext()).newPage();
    page.on('pageerror', e => errs.push('PAGEERR: ' + e.message + '\n' + (e.stack || '').split('\n').slice(0, 4).join('\n')));
    await page.goto('http://localhost:8765/index.html');
    return page;
  };
  const page = await open();
  const only = process.argv[2] ? process.argv[2].split(',') : await page.evaluate(() => Object.keys(CT.STYLES));
  const measure = async STYLES => {
    const out = [];
    async function render(style, opts, part) {
      localStorage.clear();
      CT.setAllStyleOpts({});
      for (const k in opts) CT.setStyleOpt(style, k, opts[k]);
      await CT.loadRecorded(CT.recordedFor(style));
      const sr = 44100,
        secs = 6,
        ctx = new OfflineAudioContext(2, sr * secs, sr),
        band = new CT.Band(ctx),
        st = CT.settings();
      band.open({
        style,
        levels: st.levels,
        brightness: st.brightness,
        reverb: st.reverb,
        vinyl: true,
        keysGain: 1,
        variety: 2
      });
      const spb = 60 / CT.tempoFor(style, 3, 2, 0),
        loop = CT.buildLoop({ rung: 3, quality: 'major', key: 2, richness: 1, variety: 2, sess: {} });
      loop.chords.forEach((c, i) => {
        c.startBar = loop.chords.slice(0, i).reduce((a, x) => a + x.bars, 0);
      });
      let t = 0.1;
      for (let rep = 0; rep < 2; rep++)
        for (let bi = 0; bi < loop.bars; bi++) {
          let ci = 0;
          loop.chords.forEach((c, i) => {
            if (bi >= c.startBar) ci = i;
          });
          const c = loop.chords[ci];
          band.scheduleBar({
            t0: t,
            spb,
            chord: c,
            next: loop.chords[Math.min(ci + 1, loop.chords.length - 1)],
            barIn: bi - c.startBar,
            chordBarsLeft: c.bars - (bi - c.startBar),
            swing: CT.STYLES[style].swing,
            walking: true
          });
          t += 4 * spb;
          if (t > secs - 2) break;
        }
      const d = (await ctx.startRendering()).getChannelData(0);
      let peak = 0,
        sum = 0,
        nan = 0;
      for (let i = 0; i < d.length; i++) {
        const v = d[i];
        if (v !== v) nan++;
        peak = Math.max(peak, Math.abs(v));
        sum += v * v;
      }
      return { style, opts: JSON.stringify(opts), peak: +peak.toFixed(3), rms: +Math.sqrt(sum / d.length).toFixed(4), nan };
    }
    for (const style of STYLES) {
      for (const feel of ['four', 'half', 'double']) out.push(await render(style, { feel }));
      for (const c of CT.CYMBALS[style]) out.push(await render(style, { cymbal: c }));
      // everything at once, on recordings and as MIDI (lineup.js goes through the rows one by one)
      const L = CT.LINEUP[style],
        rows = CT.rowsOf(style).filter(r => (r === 'extras' ? L.extras.length : L[r])),
        all = v => Object.fromEntries(rows.map(r => [r, v]).concat(L.extras.map(x => ['x_' + x.id, true])));
      out.push(await render(style, all(true)));
      out.push(
        await render(style, Object.assign(all(true), { sDrums: 'midi', sBass: 'midi', sKeys: 'midi', sTwo: 'midi', sGuitar: 'midi' }))
      );
    }
    return out;
  };
  // each style in a page of its own, three at a time: many bands in one page crash the tab
  const todo = only.slice(),
    res = [];
  await page.close();
  await Promise.all(
    [0, 1, 2].map(async () => {
      while (todo.length) {
        const style = todo.shift(),
          p = await open();
        res.push(...(await p.evaluate(measure, [style])));
        await p.close();
      }
    })
  );
  res.forEach(r => console.log(r.style.padEnd(5), r.opts.padEnd(48), 'peak', r.peak, 'rms', r.rms, r.nan ? 'NAN ' + r.nan : ''));
  res.forEach(r => (r.nan || r.rms < 1e-4) && r.style !== 'click' && errs.push(r.style + ' ' + r.opts + ' is silent or broken'));
  console.log('ERRORS', errs.length ? errs.join('\n') : 'none');
  await browser.close();
})();
