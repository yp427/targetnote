// Headroom check: renders every backing style offline and reports sample peak, 4x true peak, RMS and the
// peak of the content under 150 Hz, for the full mix and for each part on its own.
// node test/headroom.js [out.json] [wavdir] [styles]   (needs: python3 -m http.server 8765 --directory dist)
const { chromium } = require('/opt/node-tools/node_modules/playwright');
const fs = require('fs');
const outJson = process.argv[2],
  wavDir = process.argv[3];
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
const ALL = ['jazz', 'ballad', 'waltz', 'modern', 'gypsy', 'afro', 'lofi'].concat(
  'rnb neosoul soul gospel funk shuffle slowblues road rock punk bossa samba son chacha bolero cumbia reggaeton long click'.split(' ')
);
const JAZZ_LOFI = 7; // the first ones are measured part by part, the others as a mix
// measures one group of styles in its own browser
async function measure(STY) {
  const browser = await chromium.launch();
  const page = await (await browser.newContext()).newPage();
  const errs = [];
  page.on('pageerror', e => errs.push(e.message));
  await page.goto('http://localhost:8765/index.html');
  await page.evaluate(() => CT.loadRecorded(Object.keys(CT.RECORDED)));
  await page.evaluate(() => {
    // 4x oversampled peak with a 48-tap windowed sinc per phase (close to ITU-R BS.1770 true peak)
    const TAPS = 48,
      OS = 4,
      ker = [];
    for (let p = 1; p < OS; p++) {
      const k = [];
      for (let j = 0; j < TAPS; j++) {
        const x = j - TAPS / 2 + 1 - p / OS;
        const w = 0.5 + 0.5 * Math.cos((Math.PI * x) / (TAPS / 2));
        k.push((x === 0 ? 1 : Math.sin(Math.PI * x) / (Math.PI * x)) * w);
      }
      ker.push(k);
    }
    window.__meas = (d, sr) => {
      let pk = 0,
        tp = 0,
        sum = 0,
        lowPk = 0,
        clip = 0;
      // 2nd order lowpass at 150 Hz for the low-end peak
      const w0 = (2 * Math.PI * 150) / sr,
        al = Math.sin(w0) / (2 * 0.7071),
        cw = Math.cos(w0),
        a0 = 1 + al;
      const b0 = (1 - cw) / 2 / a0,
        b1 = (1 - cw) / a0,
        b2 = b0,
        a1 = (-2 * cw) / a0,
        a2 = (1 - al) / a0;
      let x1 = 0,
        x2 = 0,
        y1 = 0,
        y2 = 0;
      for (let i = 0; i < d.length; i++) {
        const v = d[i],
          a = Math.abs(v);
        if (a > pk) pk = a;
        if (a >= 0.999) clip++;
        sum += v * v;
        const y = b0 * v + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2;
        x2 = x1;
        x1 = v;
        y2 = y1;
        y1 = y;
        if (Math.abs(y) > lowPk) lowPk = Math.abs(y);
      }
      tp = pk;
      for (let i = TAPS / 2; i < d.length - TAPS / 2; i++) {
        if (Math.abs(d[i]) < pk * 0.5) continue;
        for (const k of ker) {
          let s = 0;
          for (let j = 0; j < TAPS; j++) s += k[j] * d[i - TAPS / 2 + 1 + j];
          if (Math.abs(s) > tp) tp = Math.abs(s);
        }
      }
      const db = x => +(20 * Math.log10(Math.max(x, 1e-9))).toFixed(1);
      return { peak: db(pk), tp: db(tp), rms: db(Math.sqrt(sum / d.length)), low: db(lowPk), clip };
    };
  });
  const PARTS = {
    mix: {},
    drums: { bass: false, keys: false, two: false, guitar: false, extras: false },
    bass: { drums: false, keys: false, two: false, guitar: false, extras: false },
    comp: { drums: false, bass: false }
  };
  const PROFILES = {
    default: { levels: null, mix: 1, reverb: null },
    hot: { levels: { drums: 1, bass: 1, keys: 1 }, mix: 1.5, reverb: 1 }
  };
  const res = [];
  for (const prof in PROFILES)
    for (const style of STY)
      for (const comp of ['keys', 'guitar', 'all'])
        for (const part in PARTS) {
          if (part !== 'mix' && part !== 'comp' && comp !== 'keys') continue;
          if (ALL.indexOf(style) >= JAZZ_LOFI && (part !== 'mix' || comp === 'guitar')) continue;
          if (comp === 'all' && (part !== 'mix' || prof !== 'hot')) continue;
          const P = PROFILES[prof],
            wantWav = wavDir && part === 'mix' && comp === 'keys';
          const r = await page.evaluate(
            async ({ style, comp, opts, P, wantWav, secs }) => {
              Math.random = (() => {
                let s = 12345;
                return () => (s = (s * 16807) % 2147483647) / 2147483647;
              })();
              localStorage.clear();
              CT.setAllStyleOpts({});
              const o = Object.assign({ vDrums: P.mix, vBass: P.mix, vKeys: P.mix, vTwo: P.mix, vGuitar: P.mix, vExtras: P.mix }, opts);
              // the jazz styles and Lo-fi with one chord instrument, or any style with everything it offers
              if (comp === 'all') CT.LINEUP[style].extras.forEach(x => (o['x_' + x.id] = true));
              if (comp === 'all') Object.assign(o, { keys: true, two: true, guitar: true });
              else if (!CT.STYLES[style].stage && !('keys' in o)) Object.assign(o, { keys: comp === 'keys', guitar: comp === 'guitar' });
              for (const k in o) CT.setStyleOpt(style, k, o[k]);
              const sr = 44100,
                ctx = new OfflineAudioContext(2, sr * secs, sr),
                band = new CT.Band(ctx),
                st = CT.settings();
              band.open({
                style,
                levels: P.levels || st.levels,
                brightness: st.brightness,
                reverb: P.reverb || st.reverb,
                vinyl: true,
                keysGain: 1,
                variety: 2
              });
              const spb = 60 / CT.tempoFor(style, 3, 2, 0),
                loop = CT.buildLoop({ rung: 4, quality: 'major', key: 5, richness: 1, variety: 2, sess: {}, barsEach: 2, progIdx: 0 });
              loop.chords.forEach((c, i) => {
                c.startBar = loop.chords.slice(0, i).reduce((a, x) => a + x.bars, 0);
              });
              let t = 0.1,
                bar = 0;
              while (t < secs - 3) {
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
                  swing: CT.STYLES[style].swing,
                  walking: true
                });
                t += 4 * spb;
                bar++;
              }
              const b = await ctx.startRendering(),
                L = b.getChannelData(0),
                R = b.getChannelData(1);
              const mL = __meas(L, sr),
                mR = __meas(R, sr),
                m = {};
              for (const k in mL) m[k] = Math.max(mL[k], mR[k]);
              return { m, L: wantWav ? Array.from(L) : null, R: wantWav ? Array.from(R) : null };
            },
            { style, comp, opts: PARTS[part], P, wantWav, secs: ALL.indexOf(style) < JAZZ_LOFI && comp !== 'all' ? 18 : 12 }
          );
          if (wantWav) wav(`${wavDir}/${prof}-${style}.wav`, r.L, r.R, 44100);
          const row = Object.assign({ prof, style, comp, part }, r.m);
          res.push(row);
          console.log(
            prof.padEnd(8),
            style.padEnd(6),
            comp.padEnd(7),
            part.padEnd(6),
            'peak',
            String(row.peak).padStart(6),
            'tp',
            String(row.tp).padStart(6),
            'rms',
            String(row.rms).padStart(6),
            'low<150',
            String(row.low).padStart(6),
            row.clip ? 'CLIP ' + row.clip : ''
          );
        }
  await browser.close();
  return { res, errs };
}
(async () => {
  const only = process.argv[4] ? process.argv[4].split(',') : ALL;
  const groups = [0, 1, 2].map(k => only.filter((_, i) => i % 3 === k)).filter(g => g.length);
  const done = await Promise.all(groups.map(measure));
  if (outJson) fs.writeFileSync(outJson, JSON.stringify([].concat(...done.map(d => d.res)), null, 1));
  const errs = [].concat(...done.map(d => d.errs));
  console.log('ERRORS', errs.length ? errs.join('\n') : 'none');
})();
