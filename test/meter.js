// Rock Dreams, shuffle and playback time signatures.
// node test/meter.js [outdir]  (needs the dist server on 8765). With outdir, writes a .wav per job.
const { chromium } = require('/opt/node-tools/node_modules/playwright');
const fs = require('fs');
const out = process.argv[2];
if (out) fs.mkdirSync(out, { recursive: true });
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
  { name: 'rock-dreams-keys', style: 'rock', opts: { comp: 'keys' }, bpm: 92, meter: '4/4' },
  { name: 'rock-dreams-guitar', style: 'rock', opts: { comp: 'guitar' }, bpm: 92, meter: '4/4' },
  { name: 'rock-dreams-shuffle', style: 'rock', opts: { comp: 'keys', shuffle: true, shufAmt: 0.8 }, bpm: 104, meter: '4/4' },
  { name: 'rock-bass-sections', style: 'rock', opts: { comp: 'keys' }, bpm: 116, meter: '4/4', bars: 32 },
  { name: 'rock-arps-always', style: 'rock', opts: { comp: 'keys', arp: 'on', arpAmt: 1 }, bpm: 92, meter: '4/4' },
  { name: 'rock-arps-guitar-half', style: 'rock', opts: { comp: 'guitar', arp: 'on', arpAmt: 0.5 }, bpm: 92, meter: '4/4' },
  { name: 'bossa-arps-default', style: 'bossa', opts: {}, bpm: 88, meter: '4/4' },
  { name: 'lofi-arps-always', style: 'lofi', opts: { arp: 'on', arpAmt: 1 }, bpm: 74, meter: '4/4' },
  { name: 'rnb-arps-12-8', style: 'rnb', opts: { arp: 'on', arpAmt: 0.6 }, bpm: 60, meter: '12/8' },
  { name: 'jazz-straight', style: 'jazz', opts: { comp: 'keys', shuffle: false }, bpm: 120, meter: '4/4' },
  { name: 'rnb-shuffle', style: 'rnb', opts: { comp: 'keys', shuffle: true, shufAmt: 0.7 }, bpm: 66, meter: '4/4' },
  { name: 'jazz-waltz-3-4', style: 'jazz', opts: { comp: 'keys' }, bpm: 132, meter: '3/4' },
  { name: 'rock-6-8', style: 'rock', opts: { comp: 'guitar' }, bpm: 84, meter: '6/8' },
  { name: 'rock-7-8', style: 'rock', opts: { comp: 'keys' }, bpm: 110, meter: '7/8' },
  { name: 'funk-5-4', style: 'funk', opts: { comp: 'keys' }, bpm: 96, meter: '5/4' },
  { name: 'rnb-12-8', style: 'rnb', opts: { comp: 'keys' }, bpm: 60, meter: '12/8' },
  { name: 'bossa-5-8', style: 'bossa', opts: {}, bpm: 100, meter: '5/8' },
  { name: 'lofi-2-4', style: 'lofi', opts: {}, bpm: 80, meter: '2/4' }
];
(async () => {
  const browser = await chromium.launch();
  const page = await (await browser.newContext()).newPage();
  const errs = [],
    fails = [];
  page.on('pageerror', e => errs.push(e.message));
  await page.goto('http://localhost:8765/index.html');
  await page.evaluate(() => CT.loadGuitar(new OfflineAudioContext(1, 1, 44100)));

  // option defaults: shuffle on for jazz only, restore brings it back
  const def = await page.evaluate(() => {
    localStorage.clear();
    CT.setAllStyleOpts({});
    const r = {};
    Object.keys(CT.STYLES).forEach(id => {
      r[id] = CT.swingFor(id);
    });
    CT.setStyleOpt('rock', 'shuffle', true);
    const on = CT.swingFor('rock'),
      changed = CT.styleOptsChanged('rock');
    CT.resetStyleOpts('rock');
    return {
      r,
      on,
      changed,
      after: CT.swingFor('rock'),
      meter: CT.meterSetting(),
      m44: CT.meterFor(null).id,
      m34song: CT.meterFor('34').id
    };
  });
  console.log('defaults', JSON.stringify(def));
  if (def.r.jazz !== 1 || Object.keys(def.r).some(k => k !== 'jazz' && def.r[k] !== 0)) fails.push('shuffle defaults');
  if (!(def.on > 0) || !def.changed || def.after !== 0) fails.push('shuffle toggle/restore');
  if (def.meter !== 'auto' || def.m44 !== '4/4' || def.m34song !== '3/4') fails.push('meter auto');
  if (!def.r.hasOwnProperty('rock')) fails.push('rock style missing');

  // song remap: a 4/4 song played in 3/4 and 7/8 keeps one bar per bar, chord changes moved onto the grid
  const rm = await page.evaluate(() => {
    const segs = [
      { b: 0, d: 2, chord: 'A' },
      { b: 2, d: 2, chord: 'B' }
    ];
    return {
      m34: CT.remapSegs(segs, 4, CT.METERS['3/4']),
      m78: CT.remapSegs(segs, 4, CT.METERS['7/8']),
      m68: CT.remapSegs(segs, 4, CT.METERS['6/8'])
    };
  });
  console.log('remap', JSON.stringify(rm));
  const sum = a => a.reduce((x, s) => x + s.d, 0);
  if (sum(rm.m34) !== 3 || sum(rm.m78) !== 3.5 || sum(rm.m68) !== 3 || rm.m68[1].b !== 1.5) fails.push('remap');

  for (const j of JOBS) {
    const r = await page.evaluate(
      async j => {
        let s = 4242;
        Math.random = () => {
          s = (s * 1664525 + 1013904223) >>> 0;
          return s / 4294967296;
        };
        localStorage.clear();
        CT.setAllStyleOpts({});
        for (const k in j.opts) CT.setStyleOpt(j.style, k, j.opts[k]);
        const st = CT.settings();
        st.meter = j.meter;
        CT.saveSettings(st);
        const M = CT.meterFor(null),
          spb = 60 / j.bpm,
          bars = j.bars || 8,
          secs = Math.ceil((bars + 1) * M.beats * spb + 2.5);
        const sr = 44100,
          ctx = new OfflineAudioContext(2, sr * secs, sr),
          band = new CT.Band(ctx);
        band.open({
          style: j.style,
          levels: st.levels,
          mute: st.mute,
          brightness: st.brightness,
          reverb: st.reverb,
          vinyl: true,
          keysGain: 1,
          variety: 2
        });
        // log the drum and bass calls to check where they land in the bar
        let chords = 0;
        const ch0 = band.chordHit.bind(band);
        band.chordHit = function () {
          chords++;
          return ch0.apply(null, arguments);
        };
        const hits = [];
        ['kick', 'snare', 'snap', 'xstick', 'jazzKick'].forEach(n => {
          const f = band[n].bind(band);
          band[n] = function (t) {
            hits.push({ n, t });
            return f.apply(null, arguments);
          };
        });
        const loop = CT.buildLoop({ rung: 2, quality: 'major', key: 5, richness: 1, variety: 2, sess: {}, barsEach: 2, progIdx: 0 });
        loop.chords.forEach((c, i) => {
          c.startBar = loop.chords.slice(0, i).reduce((a, x) => a + x.bars, 0);
        });
        let t = 0.1;
        const t0s = [];
        band.loopBar({ t0: t, spb, meter: M, chord: loop.chords[0], countIn: true });
        t += M.beats * spb;
        for (let bar = 0; bar < bars; bar++) {
          const bi = bar % loop.bars;
          let ci = 0;
          loop.chords.forEach((c, i) => {
            if (bi >= c.startBar) ci = i;
          });
          const c = loop.chords[ci];
          t0s.push(t);
          band.loopBar({
            t0: t,
            spb,
            meter: M,
            chord: c,
            next: loop.chords[(ci + 1) % loop.chords.length],
            swing: CT.swingFor(j.style),
            walking: true
          });
          t += M.beats * spb;
        }
        const b = await ctx.startRendering();
        // every drum hit inside a bar, as a position in quarter beats
        const pos = hits
          .filter(h => h.t >= t0s[0] - 0.05)
          .map(h => {
            let k = 0;
            t0s.forEach((x, i) => {
              if (h.t >= x - 0.05) k = i;
            });
            return { n: h.n, b: Math.round(((h.t - t0s[k]) / spb) * 100) / 100 };
          });
        const L = b.getChannelData(0),
          R = b.getChannelData(1);
        let pk = 0,
          e = 0;
        for (let i = 0; i < L.length; i++) {
          pk = Math.max(pk, Math.abs(L[i]), Math.abs(R[i]));
          e += L[i] * L[i];
        }
        return {
          chords,
          L: j.out ? Array.from(L) : null,
          R: j.out ? Array.from(R) : null,
          pk,
          rms: Math.sqrt(e / L.length),
          beats: M.beats,
          pos,
          label: loop.label
        };
      },
      Object.assign({ out: !!out }, j)
    );
    r.pos.forEach(p => {
      p.b = Math.round(p.b * 12) / 12;
      p.b = Math.round(p.b * 100) / 100;
    });
    const maxB = Math.max(...r.pos.map(p => p.b)),
      kicks = [...new Set(r.pos.filter(p => p.n === 'kick').map(p => p.b))].sort((a, b) => a - b),
      snares = [...new Set(r.pos.filter(p => p.n === 'snare').map(p => p.b))].sort((a, b) => a - b);
    console.log(
      j.name,
      j.meter,
      'beats',
      r.beats,
      'peak dBFS',
      (20 * Math.log10(r.pk)).toFixed(1),
      'rms',
      (20 * Math.log10(r.rms)).toFixed(1),
      'kick',
      kicks.join(' '),
      'snare',
      snares.join(' ')
    );
    if (!(r.pk > 0.02) || r.pk > 1) fails.push(j.name + ' level');
    if (maxB > r.beats + 0.01) fails.push(j.name + ' hit past the bar: ' + maxB);
    if (j.opts.arpAmt === 1 && r.chords) fails.push(j.name + ' chords with arpeggios on Always: ' + r.chords);
    if (j.style === 'rock' && j.meter === '4/4' && (kicks.join() !== '0,2' || !snares.includes(1) || !snares.includes(3)))
      fails.push(j.name + ' rock backbeat');
    if (out) wav(`${out}/${j.name}.wav`, r.L, r.R, 44100);
  }

  // a landing session in 3/4: bars are three beats long
  const land = await page.evaluate(() => {
    const st = CT.settings();
    st.meter = '3/4';
    CT.saveSettings(st);
    const L = { meter: CT.meterFor(null) };
    return { beats: L.meter.beats, slashes: L.meter.slashes, m68: CT.METERS['6/8'].slashes, m128: CT.METERS['12/8'].slashes };
  });
  console.log('land', JSON.stringify(land));
  if (land.beats !== 3 || land.m68.join() !== '0,1.5') fails.push('slashes');
  console.log('FAILS', fails.length ? fails.join('; ') : 'none');
  console.log('ERRORS', errs.length ? errs.join('\n') : 'none');
  await browser.close();
})();
