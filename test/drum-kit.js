// The recorded drum kit of the jazz styles (stage-styles.js tests the others): each cymbal choice downloads and plays its own recordings and no synthesized drum, in every
// meter and feel, brushes circle the snare, a song ends on a ringing cymbal, and the synthesized kit covers until the
// recordings arrive.
const { chromium } = require('/opt/node-tools/node_modules/playwright');
(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage();
  const errs = [];
  page.on('pageerror', e => errs.push(e.message));
  await page.goto('http://localhost:8765/index.html');
  const bad = await page.evaluate(async () => {
    const out = new Set(),
      P = CT.Band.prototype,
      same = (a, b) => a.slice().sort().join() === b.slice().sort().join();
    CT.setAllStyleOpts({});
    let hits, synth;
    const hit = CT.playHit,
      stir = CT.playStir,
      env = P.env;
    CT.playHit = (ctx, inst, t, db, ...r) => {
      if (![t, db].every(isFinite)) out.add('bad ' + inst + ' ' + [t, db]);
      const h = hit(ctx, inst, t, db, ...r);
      if (h) hits.push({ inst, t, row: h.row });
      return h;
    };
    CT.playStir = (ctx, t, dur, ...r) => {
      if (!(dur > 0)) out.add('bad circle ' + dur);
      hits.push({ inst: 'stir', t, dur });
      return stir(ctx, t, dur, ...r);
    };
    // every synthesized drum shapes its sound with env
    P.env = function () {
      synth++;
      return env.apply(this, arguments);
    };
    const chord = CT.bandChord(CT.songs.parseChord('D-7'));
    const bands = {}, // one a style: many bands in a page crash the tab
      ctx = new OfflineAudioContext(2, 44100, 44100);
    function open(id) {
      const band = new CT.Band(ctx);
      band.open({ style: id, levels: CT.settings().levels, brightness: 0.6, reverb: 0.35, vinyl: false, keysGain: 1, variety: 1 });
      return band;
    }
    function play(id, opts, mid, bars) {
      CT.setAllStyleOpts({});
      Object.entries(Object.assign({ bass: false, comp: 'none' }, opts)).forEach(([k, v]) => CT.setStyleOpt(id, k, v));
      hits = [];
      synth = 0;
      const M = mid ? CT.METERS[mid] : CT.meterFor(null, null, id),
        spb = 0.4,
        L = M.beats * spb,
        band = bands[id] || (bands[id] = open(id));
      Object.assign(band, { jz: null, barNo: 0, drumBar: 0, feelBar: 0, brushes: null, ringing: null });
      for (let k = 0; k < bars; k++)
        band.songBar({
          t0: 1 + k * L,
          spb,
          meter: M,
          beats: M.beats,
          segs: [{ b: 0, d: M.beats, chord }],
          next: chord,
          swing: CT.swingFor(id)
        });
      const n = hits.length;
      band.songEnd({ t0: 1 + bars * L, spb, chord, ring: 5 });
      return { insts: new Set(hits.map(h => h.inst)), hits, synth, end: hits.slice(n).map(h => h.inst) };
    }

    if (play('jazz', {}, null, 2).hits.length || !synth) out.add('no cover while the recordings download');

    const ids = Object.keys(CT.STYLES).filter(id => CT.STYLES[id].kit === 'jazz');
    if (ids.join() !== 'jazz,ballad,waltz,modern,afro') out.add('kits in ' + ids);
    const need = { ride: ['drum-core', 'drum-sticks'], brushes: ['drum-core', 'drum-brushes'] };
    for (const id of ids)
      for (const cy in need) {
        CT.setAllStyleOpts({});
        CT.setStyleOpt(id, 'cymbal', cy);
        if (!same(CT.kitFiles(id), need[cy])) out.add(id + ' ' + cy + ' downloads ' + CT.kitFiles(id));
        if (!CT.CYMBALS[id].some(c => c[0] === cy)) out.add(id + ' has no ' + cy);
      }
    CT.setAllStyleOpts({});
    ids.forEach(id => {
      if (CT.styleOpts(id).cymbal !== (id === 'ballad' ? 'brushes' : 'ride')) out.add(id + ' starts on ' + CT.styleOpts(id).cymbal);
      const bass = (CT.STYLES[id].mix || {}).bass || 1;
      if (bass !== (id === 'ballad' ? 1 : 0.8)) out.add(id + ' bass at ' + bass);
    });
    if (CT.kitFiles('lofi').length || CT.kitFiles('gypsy').length) out.add('a kit where none belongs');

    await CT.loadRecorded(Object.keys(CT.RECORDED));
    const STICKS = ['flat', 'snare', 'foot'],
      BRUSH = ['btap', 'bfoot', 'stir', 'bride'];
    for (const id of ids)
      for (const mid of CT.metersOf(id))
        for (const [cymbal] of CT.CYMBALS[id])
          for (const feel of CT.STYLES[id].feels && !CT.STYLES[id].feels.length ? ['four'] : ['four', 'half', 'double']) {
            const name = [id, mid, cymbal, feel].join(' '),
              r = play(id, { cymbal, feel }, mid, 8),
              wrong = cymbal === 'auto' ? [] : cymbal === 'brushes' ? STICKS : BRUSH;
            if (r.synth) out.add(name + ' plays ' + r.synth + ' synthesized sounds');
            if (wrong.some(i => r.insts.has(i))) out.add(name + ' plays ' + [...r.insts]);
            if (cymbal === 'ride' && !r.insts.has('flat')) out.add(name + ' has no ride');
            if (cymbal === 'brushes' && !(r.insts.has('btap') && r.insts.has('stir'))) out.add(name + ' has no brushes');
            if (!r.end.includes('kick') || !(r.end.includes('flat') || r.end.includes('bride'))) out.add(name + ' ends on ' + r.end);
          }
    const last = {};
    play('jazz', {}, null, 32).hits.forEach(h => {
      if (last[h.inst] === h.row) out.add(h.inst + ' plays the same recording twice in a row');
      last[h.inst] = h.row;
    });
    if (play('jazz', { drums: false }, null, 4).hits.length) out.add('drums off still plays');
    const midi = play('jazz', { midiDrums: true }, null, 4);
    if (midi.hits.length || !midi.synth) out.add('MIDI drums play recordings');
    CT.setAllStyleOpts({});
    return [...out].slice(0, 25);
  });
  bad.push(...errs);
  console.log(bad.length ? 'FAIL ' + bad.length + '\n' + bad.join('\n') : 'PASS drum_kit');
  await browser.close();
  process.exit(bad.length ? 1 : 0);
})();
