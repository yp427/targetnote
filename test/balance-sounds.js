// Measures how loud every sound of the band options plays in each style and prints the TRIM table for src/band/sounds.js,
// which evens them out. Checks nothing.
//   node test/balance-sounds.js [style,style]   (needs the server on dist, like the tests)
// A swapped sound aims at the loudness of the style's own. The guests (guests.js) sit under the style's own chords.
const { chromium } = require('/opt/node-tools/node_modules/playwright');
(async () => {
  const browser = await chromium.launch();
  const open = async () => {
    const page = await browser.newPage();
    page.on('pageerror', e => console.log('ERROR', e.message, (e.stack || '').split('\n')[1]));
    await page.goto((process.env.URL || 'http://localhost:8765') + '/index.html');
    return page;
  };
  const first = await open(),
    todo = process.argv[2] ? process.argv[2].split(',') : await first.evaluate(() => Object.keys(CT.STYLES)),
    out = {};
  await first.close();
  const work = async (page, id) => {
    const t0 = Date.now();
    out[id] = await page.evaluate(async id => {
      for (const k in CT.TRIM) delete CT.TRIM[k];
      const L = CT.LINEUP[id],
        rows = ['drums', 'bass', 'keys', 'two', 'guitar', 'extras'].filter(r => (r === 'extras' ? L.extras.length : L[r]));
      // the loudness of one row, everything else off (or at volume 0: the keys, where the guitar plays beside them)
      async function level(row, opts) {
        CT.setAllStyleOpts({ _v: 2 });
        rows.forEach(r => r !== row && CT.setStyleOpt(id, r, false));
        for (const k in opts) CT.setStyleOpt(id, k, opts[k]);
        await CT.loadRecorded(CT.recordedFor(id));
        const M = CT.meterFor('44', '', id),
          spb = 0.5,
          secs = 4 * M.beats * spb + 0.5,
          ctx = new OfflineAudioContext(1, Math.ceil(44100 * secs), 44100),
          band = new CT.Band(ctx),
          st = CT.settings();
        band.open({ style: id, levels: st.levels, brightness: st.brightness, reverb: st.reverb, vinyl: false, keysGain: 1, variety: 1 });
        const ch = ['D-7', 'G7', 'C^7', 'A7'].map(x => CT.bandChord(CT.songs.parseChord(x)));
        band.barNo = 8;
        for (let k = 0; k < 4; k++)
          band.songBar({
            t0: 0.1 + k * M.beats * spb,
            spb,
            meter: M,
            beats: M.beats,
            segs: [{ b: 0, d: M.beats, chord: ch[k % 4] }],
            next: ch[(k + 1) % 4],
            swing: CT.swingFor(id)
          });
        const dry = await ctx.startRendering(),
          c2 = new OfflineAudioContext(1, dry.length, 44100),
          s = c2.createBufferSource(),
          hp = c2.createBiquadFilter(),
          sh = c2.createBiquadFilter();
        hp.type = 'highpass';
        hp.frequency.value = 60;
        sh.type = 'highshelf';
        sh.frequency.value = 1600;
        sh.gain.value = 4;
        s.buffer = dry;
        s.connect(hp).connect(sh).connect(c2.destination);
        s.start();
        const d = (await c2.startRendering()).getChannelData(0),
          win = 17640,
          blocks = [];
        for (let i = 0; i + win < d.length; i += win / 4) {
          let e = 0;
          for (let k = i; k < i + win; k++) e += d[k] * d[k];
          blocks.push(e / win);
        }
        const mean = a => a.reduce((x, y) => x + y, 0) / Math.max(1, a.length),
          m = mean(blocks.filter(b => b > 1e-7));
        return 10 * Math.log10(mean(blocks.filter(b => b > m / 10)) + 1e-12);
      }
      const trim = {},
        round = x => Math.round(x * 2) / 2,
        S = CT.STYLES[id],
        native = S.stage
          ? [...new Set(S.players.map(p => (p.row === 'organ' ? 'extras' : p.row)))]
          : L.keys
            ? ['keys', 'guitar']
            : ['two', 'guitar'],
        main = native[0],
        solo = r => (r === 'extras' ? { x_organ: true, x_tamb: false } : { [r]: true }),
        chords = main ? await level(main, solo(main)) : -30,
        info = { chords: +chords.toFixed(1) };
      for (const r of ['bass', 'keys', 'two', 'guitar']) {
        if (!L[r]) continue;
        const guest = r !== 'bass' && !native.includes(r),
          own = L[r].sounds[0],
          goal = guest ? chords - 4 : await level(r, solo(r));
        for (const s of L[r].sounds) {
          if (s === 'midi' || (!guest && s === own)) continue;
          trim[r + '/' + s] = round(goal - (await level(r, Object.assign(solo(r), { [CT.rowOpt('s', r)]: s }))));
        }
        // the guitar next to the piano, in the styles that comp on one of them
        if (!S.stage && r === 'guitar' && L.keys)
          for (const s of L[r].sounds)
            if (s !== 'midi')
              trim['beside/' + s] = round(chords - 2 - (await level(r, { guitar: true, keys: true, vKeys: 0, sGuitar: s })));
      }
      const none = Object.fromEntries(L.extras.map(x => ['x_' + x.id, false]));
      for (const { id: x } of L.extras) {
        const guest =
          x === 'organ'
            ? !native.includes('extras')
            : !/vinyl/.test(x) && !CT.latinOwns(id, x) && !(id === 'afro' && x !== 'shaker') && !(x === 'tamb' && (S.drumSet || {}).tamb);
        const l = await level('extras', Object.assign({}, none, { ['x_' + x]: true }));
        info[x] = +l.toFixed(1);
        if (guest) trim['extras/' + x] = round(chords - (x === 'organ' ? 5 : 9) - l);
      }
      return { trim, info };
    }, id);
    console.log(id.padEnd(10), Math.round((Date.now() - t0) / 1000) + 's', JSON.stringify(out[id]));
  };
  // one page a worker, so that its recordings are decoded once
  await Promise.all(
    [0, 1, 2, 3].map(async () => {
      const page = await open();
      while (todo.length) await work(page, todo.shift());
    })
  );
  console.log(JSON.stringify(Object.fromEntries(Object.entries(out).map(([k, v]) => [k, v.trim]))));
  await browser.close();
})();
