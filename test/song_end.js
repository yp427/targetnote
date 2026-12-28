// Song endings: the last pass ends on the tonic, left ringing. Checks the plan for stock songs, then renders
// the last bars plus the ending offline. node test/song_end.js [wav dir]  (wav files only when a dir is given)
const { chromium } = require('/opt/node-tools/node_modules/playwright');
const fs = require('fs');
const out = process.argv[2];
function wav(path, L, R, sr) {
  const n = L.length,
    pcm = Buffer.alloc(n * 4);
  for (let i = 0; i < n; i++) {
    pcm.writeInt16LE(Math.round(Math.max(-1, Math.min(1, L[i])) * 32767), i * 4);
    pcm.writeInt16LE(Math.round(Math.max(-1, Math.min(1, R[i])) * 32767), i * 4 + 2);
  }
  const h = Buffer.alloc(44);
  h.write('RIFF', 0);
  h.writeUInt32LE(36 + pcm.length, 4);
  h.write('WAVEfmt ', 8);
  h.writeUInt32LE(16, 16);
  h.writeUInt16LE(1, 20);
  h.writeUInt16LE(2, 22);
  h.writeUInt32LE(sr, 24);
  h.writeUInt32LE(sr * 4, 28);
  h.writeUInt16LE(4, 32);
  h.writeUInt16LE(16, 34);
  h.write('data', 36);
  h.writeUInt32LE(pcm.length, 40);
  fs.writeFileSync(path, Buffer.concat([h, pcm]));
}
(async () => {
  const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', headless: true });
  const page = await (await browser.newContext()).newPage();
  const errs = [];
  page.on('pageerror', e => errs.push(e.message));
  await page.goto('http://localhost:8765/index.html');
  await page.evaluate(() => {
    localStorage.clear();
    CT.songs.seedStock(true);
  });
  // plan: [title, transpose, expected ending chord text, rings in place]
  const plan = await page.evaluate(() => {
    const env = { getSettings: () => CT.settings() };
    const get = t => CT.songs.all().find(s => s.title === t);
    return [
      ['Satin Doll', 0],
      ['Satin Doll', 2],
      ['Blue Bossa', 0],
      ['Autumn Leaves', 0],
      ['Blue Monk', 0],
      ['So What', 0],
      ['Giant Steps', 0]
    ].map(([t, tr]) => {
      const r = new CT.SongRun(get(t), { mode: 'listen', tempo: 120, style: 'jazz', repeats: 2, transpose: tr }, env);
      return [t, tr, r.ending.band.name, r.ending.inPlace, r.ending.k === r.items.length - 1];
    });
  });
  const want = {
    'Satin Doll0': ['C69', false],
    'Satin Doll2': ['D69', false],
    'Blue Bossa0': ['Cm6', false],
    'Autumn Leaves0': ['Gm6', true],
    'Blue Monk0': ['B♭7', true],
    'So What0': ['Dm11', true],
    'Giant Steps0': ['E♭69', false]
  };
  plan.forEach(([t, tr, name, inPlace, last]) => {
    const w = want[t + tr];
    console.log(t, tr, name, inPlace ? 'in place' : 'added bar');
    if (!last || name.replace(/\s/g, '') !== w[0] || inPlace !== w[1]) errs.push('plan ' + t + ' ' + tr + ': ' + name + ' ' + inPlace);
  });
  // render the last 4 bars and the ending through the run's own scheduling
  await page.evaluate(() => CT.loadGuitar(new OfflineAudioContext(1, 1, 44100)));
  const jobs = [
    { name: 'satin-doll-jazz-keys', song: 'Satin Doll', style: 'jazz', bpm: 130, opts: { comp: 'keys' } },
    { name: 'satin-doll-jazz-guitar', song: 'Satin Doll', style: 'jazz', bpm: 130, opts: { comp: 'guitar' } },
    { name: 'blue-bossa-bossa', song: 'Blue Bossa', style: 'bossa', bpm: 120, opts: {} },
    { name: 'autumn-leaves-lofi', song: 'Autumn Leaves', style: 'lofi', bpm: 85, opts: {} }
  ];
  for (const j of jobs) {
    const r = await page.evaluate(async j => {
      CT.setAllStyleOpts({});
      for (const k in j.opts) CT.setStyleOpt(j.style, k, j.opts[k]);
      const sr = 44100,
        song = CT.songs.all().find(s => s.title === j.song),
        st = CT.settings();
      const probe = new CT.SongRun(song, { mode: 'listen', tempo: j.bpm, style: j.style, repeats: 1 }, { getSettings: () => st });
      const k0 = probe.items.length - 4,
        secs = Math.ceil((probe.endBeat - probe.cum[k0]) * probe.spb + probe.ringSec + 1.2);
      const ctx = new OfflineAudioContext(2, sr * secs, sr),
        band = new CT.Band(ctx);
      band.open({
        style: j.style,
        levels: st.levels,
        mute: st.mute,
        brightness: st.brightness,
        reverb: st.reverb,
        vinyl: true,
        keysGain: 1,
        variety: 1
      });
      const run = new CT.SongRun(song, { mode: 'listen', tempo: j.bpm, style: j.style, repeats: 1 }, { getSettings: () => st, ctx, band });
      run.k0 = k0;
      run.base = 0.3;
      run.swing = CT.STYLES[j.style].swing;
      for (let k = k0; k < run.items.length; k++) run.scheduleItem(k);
      const b = await ctx.startRendering(),
        L = b.getChannelData(0),
        R = b.getChannelData(1);
      let pk = 0;
      for (let i = 0; i < L.length; i++) pk = Math.max(pk, Math.abs(L[i]), Math.abs(R[i]));
      // level in the last half second: the ring has to be gone by the end (lo-fi vinyl crackle keeps going, about -38 dB)
      let tail = 0;
      for (let i = L.length - sr * 0.5; i < L.length; i++) tail = Math.max(tail, Math.abs(L[i]));
      const endT = run.tOfBeat(run.endBeat);
      let ringPk = 0;
      for (let i = Math.floor((endT + 1) * sr); i < (endT + 2) * sr; i++) ringPk = Math.max(ringPk, Math.abs(L[i]));
      return { L: Array.from(L), R: Array.from(R), pk, tail, ringPk, ending: run.ending.band.name, ring: run.ringSec };
    }, j);
    const db = v => (20 * Math.log10(v)).toFixed(1);
    console.log(
      j.name,
      'ends on',
      r.ending,
      'ring',
      r.ring.toFixed(1) + 's',
      'peak',
      db(r.pk),
      'dBFS, 1-2 s into ring',
      db(r.ringPk),
      'tail',
      db(r.tail)
    );
    if (r.pk > Math.pow(10, -3 / 20)) errs.push(j.name + ' peak ' + db(r.pk));
    if (r.ringPk < 0.01) errs.push(j.name + ' ring too quiet');
    if (r.tail > 0.02) errs.push(j.name + ' still ringing at the end');
    if (out) wav(`${out}/${j.name}.wav`, r.L, r.R, 44100);
  }
  await browser.close();
  console.log('ERRORS', errs.length ? errs.join('\n') : 'none');
})();
