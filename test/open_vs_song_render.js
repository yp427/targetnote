// Open/pathway landing loop, old path (scheduleBar with a held chord on landing bars) vs loopBar (the lead
// sheet bar). node test/open_vs_song_render.js <outdir>. Seeded. Needs the dist server on 8765.
const { chromium } = require('/opt/node-tools/node_modules/playwright');
const fs = require('fs');
const out = process.argv[2] || '/tmp/open-vs-song';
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
const JOBS = [
  { name: 'jazz-keys-iv', style: 'jazz', opts: { comp: 'keys' }, bpm: 110, rung: 2 },
  { name: 'jazz-guitar-251', style: 'jazz', opts: { comp: 'guitar' }, bpm: 110, rung: 3 },
  { name: 'lofi-keys-iv', style: 'lofi', opts: { comp: 'keys' }, bpm: 76, rung: 2 },
  { name: 'funk-keys-251', style: 'funk', opts: { comp: 'keys' }, bpm: 96, rung: 3 },
  { name: 'bossa-251', style: 'bossa', opts: { comp: 'keys' }, bpm: 100, rung: 3 },
  { name: 'rnb-keys-251', style: 'rnb', opts: { comp: 'keys' }, bpm: 68, rung: 3 }
];
const only = process.argv[3],
  modes = process.argv[4] ? [process.argv[4]] : ['before', 'after'];
(async () => {
  const browser = await chromium.launch();
  const page = await (await browser.newContext()).newPage();
  const errs = [];
  page.on('pageerror', e => errs.push(e.message));
  await page.goto('http://localhost:8765/index.html');
  await page.evaluate(() => CT.loadGuitar(new OfflineAudioContext(1, 1, 44100)));
  for (const j of JOBS.filter(j => !only || new RegExp(only).test(j.name)))
    for (const mode of modes) {
      j.secs = Math.ceil((9 * 4 * 60) / j.bpm + 2.5);
      const r = await page.evaluate(
        async ([j, mode]) => {
          let s = 777;
          Math.random = () => {
            s = (s * 1664525 + 1013904223) >>> 0;
            return s / 4294967296;
          };
          localStorage.clear();
          CT.setAllStyleOpts({});
          for (const k in j.opts) CT.setStyleOpt(j.style, k, j.opts[k]);
          const sr = 44100,
            ctx = new OfflineAudioContext(2, sr * j.secs, sr),
            band = new CT.Band(ctx),
            st = CT.settings();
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
          const spb = 60 / j.bpm,
            sw = CT.STYLES[j.style].swing;
          const loop = CT.buildLoop({ rung: j.rung, quality: 'major', key: 7, richness: 1, variety: 1, sess: {} });
          let bar = 0;
          loop.chords.forEach(c => {
            c.startBar = bar;
            bar += c.bars;
          });
          let t = 0.1;
          if (mode === 'before') band.scheduleBar({ t0: t, spb, chord: loop.chords[0], next: loop.chords[0], countIn: true, swing: sw });
          else band.loopBar({ t0: t, spb, chord: loop.chords[0], countIn: true });
          t += 4 * spb;
          for (let n = 0; n < 8; n++) {
            const b = n % loop.bars;
            let ci = 0;
            loop.chords.forEach((c, i) => {
              if (b >= c.startBar) ci = i;
            });
            const c = loop.chords[ci],
              barIn = b - c.startBar,
              nb = (b + 1) % loop.bars;
            let nci = 0;
            loop.chords.forEach((x, i) => {
              if (nb >= x.startBar) nci = i;
            });
            const landing = c.land && barIn === 0,
              walking = Math.random() < 0.6;
            if (mode === 'before')
              band.scheduleBar({
                t0: t,
                spb,
                chord: c,
                next: loop.chords[nci],
                barIn,
                chordBarsLeft: c.bars - barIn,
                sustain: landing,
                swing: sw,
                brush: Math.random() < 0.25,
                walking
              });
            else band.loopBar({ t0: t, spb, chord: c, next: loop.chords[nci], swing: sw, walking });
            t += 4 * spb;
          }
          const b = await ctx.startRendering();
          return { L: Array.from(b.getChannelData(0)), R: Array.from(b.getChannelData(1)), label: loop.label };
        },
        [j, mode]
      );
      wav(`${out}/${mode}-${j.name}.wav`, r.L, r.R, 44100);
      let pk = 0,
        e = 0;
      r.L.forEach(v => {
        pk = Math.max(pk, Math.abs(v));
        e += v * v;
      });
      console.log(mode, j.name, r.label, 'peak', (20 * Math.log10(pk)).toFixed(1), 'rms', (10 * Math.log10(e / r.L.length)).toFixed(1));
    }
  console.log('ERRORS', errs.length ? errs.join('\n') : 'none');
  await browser.close();
})();
