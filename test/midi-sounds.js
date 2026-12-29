// MIDI sounds: off by default, offered for parts that play recordings or have an older groove, never playing or downloading the recording
// when on, about as loud as it, and saved and restored with the style's other options.
const { chromium } = require('/opt/node-tools/node_modules/playwright');
(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
  const errs = [];
  page.on('pageerror', e => errs.push(e.message));
  await page.goto('http://localhost:8765/index.html');
  const bad = await page.evaluate(async () => {
    const out = [];
    localStorage.clear();
    CT.setAllStyleOpts({});
    for (const id in CT.STYLES) {
      const o = CT.styleOpts(id);
      if (o.midiDrums || o.midiBass || o.midiKeys || o.midiGuitar) out.push(id + ' has MIDI on by default');
    }
    const parts = id =>
      CT.midiParts(id)
        .map(p => p[2])
        .join();
    const want = {
      jazz: 'Drums,Bass,Piano',
      afro: 'Drums,Bass,Piano',
      gypsy: 'Bass,Guitar',
      bossa: 'Drums,Bass,Piano,Guitar',
      rnb: 'Drums,Bass,Rhodes,Guitar',
      gospel: 'Drums,Bass,Piano',
      reggaeton: 'Drums,Rhodes',
      long: 'Rhodes',
      lofi: ''
    };
    for (const id in want) if (parts(id) !== want[id]) out.push(id + ' offers ' + parts(id));
    await CT.loadRecorded(Object.keys(CT.RECORDED));

    const play = CT.playRecorded;
    let used = new Set();
    CT.playRecorded = (ctx, inst, ...rest) => (used.add(inst), play(ctx, inst, ...rest));
    const hit = CT.playHit;
    CT.playHit = (ctx, inst, ...rest) => (used.add(inst), hit(ctx, inst, ...rest));
    const PART = { midiDrums: 'drums', midiBass: 'bass', midiKeys: 'comp', midiGuitar: 'comp' };
    async function level(id, key, on, comp) {
      CT.setAllStyleOpts({});
      ['drums', 'bass', 'comp'].forEach(k => k !== PART[key] && CT.setStyleOpt(id, k, k === 'comp' ? 'none' : false));
      const S = CT.STYLES[id];
      if (S.stage) S.players.forEach((p, i) => CT.setStyleOpt(id, i ? 'second' : 'first', PART[key] === 'comp' && p.midi === key));
      else if (PART[key] === 'comp') CT.setStyleOpt(id, 'comp', comp);
      CT.setStyleOpt(id, 'compAmt', 1);
      CT.setStyleOpt(id, 'arp', 'off');
      CT.setStyleOpt(id, key, on);
      if (
        on &&
        S.stage &&
        key !== 'midiDrums' &&
        CT.recordedFor(id).some(x => (key === 'midiBass' ? /bass/ : /piano|rhodes|strat|nylon|archtop|driven/).test(x))
      )
        out.push(id + ' ' + key + ' still downloads');
      if (
        on &&
        !S.stage &&
        key !== 'midiDrums' &&
        CT.recordedFor(id).length !== (CT.STYLES[id].recorded || [1]).length - 1 + CT.kitFiles(id).length
      )
        out.push(id + ' ' + key + ' still downloads');
      if (on && key === 'midiDrums' && CT.recordedFor(id).some(x => /^drum|perc/.test(x))) out.push(id + ' still downloads drums');
      used = new Set();
      const ctx = new OfflineAudioContext(1, 44100 * 14, 44100),
        band = new CT.Band(ctx),
        st = CT.settings(),
        M = CT.meterFor('44', null, id),
        spb = 0.5;
      band.open({ style: id, levels: st.levels, brightness: st.brightness, reverb: st.reverb, vinyl: false, keysGain: 1, variety: 1 });
      const ch = ['D-7', 'G7', 'C^7', 'C^7'].map(x => CT.bandChord(CT.songs.parseChord(x)));
      for (let k = 0; 0.1 + (k + 1) * M.beats * spb < 13; k++)
        band.songBar({
          t0: 0.1 + k * M.beats * spb,
          spb,
          meter: M,
          beats: M.beats,
          segs: [{ b: 0, d: M.beats, chord: ch[k % 4] }],
          next: ch[(k + 1) % 4],
          swing: CT.swingFor(id)
        });
      const d = (await ctx.startRendering()).getChannelData(0);
      let s = 0;
      for (let i = 0; i < d.length; i++) s += d[i] * d[i];
      return { db: 10 * Math.log10(s / d.length + 1e-12), used: [...used] };
    }
    const cases = [
      ['jazz', 'midiBass'],
      ['jazz', 'midiKeys', 'keys'],
      ['jazz', 'midiGuitar', 'guitar'],
      ['gypsy', 'midiGuitar', 'guitar'],
      ['afro', 'midiDrums'],
      ['ballad', 'midiDrums'],
      ['waltz', 'midiDrums'],
      ['modern', 'midiDrums'],
      ['bossa', 'midiGuitar'],
      ['bossa', 'midiDrums'],
      ['rnb', 'midiKeys'],
      ['shuffle', 'midiGuitar'],
      ['soul', 'midiDrums'],
      ['road', 'midiBass'],
      ['road', 'midiGuitar'],
      ['son', 'midiDrums']
    ];
    for (const [id, key, comp] of cases) {
      const rec = await level(id, key, false, comp),
        midi = await level(id, key, true, comp);
      if (!rec.used.length) out.push(id + ' ' + key + ': no recording to compare with');
      if (midi.used.length) out.push(id + ' ' + key + ' still plays ' + midi.used);
      if (Math.abs(midi.db - rec.db) > 6) out.push(id + ' ' + key + ' is ' + (midi.db - rec.db).toFixed(1) + ' dB from the recording');
    }
    // Down the Middle's MIDI drums play the old Jazz groove, which sits as loud as the new one
    const groove = CT.Band.prototype.midiSwing;
    let bars = 0;
    CT.Band.prototype.midiSwing = function () {
      bars++;
      return groove.apply(this, arguments);
    };
    const now = await level('jazz', 'midiDrums', false);
    if (bars) out.push('the old groove plays with MIDI drums off');
    const old = await level('jazz', 'midiDrums', true);
    if (!bars) out.push('MIDI drums do not play the old groove');
    if (Math.abs(old.db - now.db) > 3) out.push('the old groove is ' + (old.db - now.db).toFixed(1) + ' dB from the new one');
    CT.playRecorded = play;
    CT.playHit = hit;
    CT.setAllStyleOpts({});
    return out;
  });

  // the menu: turn the bass to MIDI, keep it across a reload, then restore the style
  await page.reload();
  await page.click('[data-act="pick-path"][data-v="guitar"]');
  await page.click('[data-act="tab"][data-v="free"]');
  await page.click('[data-act="free-set"][data-k="drill"][data-v="land"]');
  await page.click('.so-sum');
  await page.click('[data-act="so-tog"][data-k="midiBass"]');
  if ((await page.getAttribute('[data-k="midiBass"]', 'aria-pressed')) !== 'true') bad.push('the Bass tile does not light up');
  await page.locator('[data-k="midiBass"]').scrollIntoViewIfNeeded();
  await page.screenshot({ path: '/tmp/midi-sounds.png' });
  await page.reload();
  if (!(await page.evaluate(() => CT.styleOpts('jazz').midiBass))) bad.push('the choice is lost on reload');
  await page.evaluate(() => CT.resetStyleOpts('jazz'));
  if (await page.evaluate(() => CT.styleOpts('jazz').midiBass)) bad.push('restoring the defaults keeps MIDI on');
  bad.push(...errs);
  console.log(bad.length ? 'FAIL ' + bad.length + '\n' + bad.join('\n') : 'PASS midi_sounds');
  await browser.close();
  process.exit(bad.length ? 1 : 0);
})();
