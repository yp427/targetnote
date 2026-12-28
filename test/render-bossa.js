// Renders bossa clips for listening: node test/render-bossa.js <outdir>
const { chromium } = require('/opt/node-tools/node_modules/playwright');
const fs = require('fs');
const out = process.argv[2] || '/tmp/bossa';
fs.mkdirSync(out, { recursive: true });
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
  const browser = await chromium.launch();
  const page = await (await browser.newContext()).newPage();
  const errs = [];
  page.on('pageerror', e => errs.push(e.message));
  await page.goto('http://localhost:8765/index.html');
  await page.evaluate(() => CT.loadGuitar(new OfflineAudioContext(1, 1, 44100)));
  const jobs = [
    { name: 'bossa-guitar', opts: {}, bpm: 100, secs: 40, prog: 4 },
    { name: 'bossa-keys', opts: { comp: 'keys' }, bpm: 100, secs: 40, prog: 4 },
    { name: 'bossa-guitar-hihat', opts: { cymbal: 'hat' }, bpm: 112, secs: 30, prog: 3 }
  ];
  for (const j of jobs) {
    const r = await page.evaluate(async j => {
      localStorage.clear();
      CT.setAllStyleOpts({});
      for (const k in j.opts) CT.setStyleOpt('bossa', k, j.opts[k]);
      const sr = 44100,
        ctx = new OfflineAudioContext(2, sr * j.secs, sr),
        band = new CT.Band(ctx),
        st = CT.settings();
      band.open({
        style: 'bossa',
        levels: st.levels,
        brightness: st.brightness,
        reverb: st.reverb,
        vinyl: true,
        keysGain: 1,
        variety: 2
      });
      const spb = 60 / j.bpm,
        loop = CT.buildLoop({ rung: j.prog, quality: 'major', key: 5, richness: 1, variety: 2, sess: {}, barsEach: 2, progIdx: 0 });
      loop.chords.forEach((c, i) => {
        c.startBar = loop.chords.slice(0, i).reduce((a, x) => a + x.bars, 0);
      });
      let t = 0.1,
        bar = 0;
      while (t < j.secs - 3) {
        const bi = bar % loop.bars;
        let ci = 0;
        loop.chords.forEach((c, i) => {
          if (bi >= c.startBar) ci = i;
        });
        const c = loop.chords[ci];
        const nx = loop.chords[(ci + 1) % loop.chords.length];
        band.scheduleBar({
          t0: t,
          spb,
          chord: c,
          next: bi - c.startBar + 1 >= c.bars ? nx : c,
          barIn: bi - c.startBar,
          chordBarsLeft: c.bars - (bi - c.startBar),
          swing: 0,
          walking: true
        });
        t += 4 * spb;
        bar++;
      }
      const b = await ctx.startRendering();
      return { L: Array.from(b.getChannelData(0)), R: Array.from(b.getChannelData(1)), label: loop.label };
    }, j);
    wav(`${out}/${j.name}.wav`, r.L, r.R, 44100);
    let pk = 0;
    r.L.forEach(v => (pk = Math.max(pk, Math.abs(v))));
    console.log(j.name, r.label, 'peak', pk.toFixed(3));
  }
  console.log('ERRORS', errs.length ? errs.join('\n') : 'none');
  await browser.close();
})();
