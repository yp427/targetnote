// Renders the jazz styles through the app's own band, as lead sheet bars, to WAV files for listening.
//   node test/render-jazz.js <out dir> [style,style] [option=value ...]   (needs the server on dist, like the tests)
// Options are band options (compAmt=0, comp=guitar, cymbal=brushes), or secs=20 and only=comp|bass|drums.
const { chromium } = require('/opt/node-tools/node_modules/playwright');
const fs = require('fs');
const [, , out, only, ...rest] = process.argv;
const opts = Object.fromEntries(rest.map(x => x.split('=')).map(([k, v]) => [k, isNaN(v) ? v : +v]));
// style: [file, bpm, seconds, bars ("|" between bars, a space between two chords in a bar)]
const TUNES = {
  jazz: ['1-down-the-middle', 138, 38, 'C-7|F7|Bb^7|G7b9|C-7|F7|Bb^7|Bb7|Eb^7|Ab7|D-7|G7b9|C-7|F7b9|Bb69|F7'],
  ballad: ['2-ballad', 62, 55, 'Eb^9 C7b9|F-9 Bb13|G-7 C7b9|F-9 Bb13|Eb^9 Eb9|Ab^9|Ab-6|G-7 C7b9|F-9|Bb13|Eb^9 C-9|F-9 Bb13'],
  waltz: ['3-jazz-waltz', 156, 42, 'G-7|C7|F^7|F^7|F-7|Bb7|Eb^7|Eb^7|Ah7|D7b9|G-7|G-7|C7|C7|F69|D7b9'],
  modern: [
    '4-modern-straight',
    132,
    42,
    'E-11|E-11|E-11|E-11|G-11|G-11|Bb^7#11|Bb^7#11|E-11|E-11|C#-11|C#-11|C^7#11|C^7#11|B7alt|B7alt|E-11|E-11|G-11|Bb^7#11'
  ],
  gypsy: ['5-gypsy-shuffle', 208, 40, 'A-6|A-6|E7|E7|E7|E7|A-6|A7|D-6|D-6|A-6|A-6|F7|F7|E7|E7'],
  afro: ['6-afro-12-8', 112, 40, 'C-9|C-9|C-9|C-9|F-9|F-9|C-9|C-9|Ab^7|G7alt|C-9|G7alt']
};
(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage();
  page.on('pageerror', e => console.log('ERROR', e.message));
  await page.goto('http://localhost:8765/index.html');
  for (const style of only ? only.split(',') : Object.keys(TUNES)) {
    const [file, bpm, secs, tune] = TUNES[style];
    const b64 = await page.evaluate(
      async ({ style, bpm, secs, tune, opts }) => {
        CT.setAllStyleOpts({});
        for (const k in opts) if (k !== 'secs' && k !== 'only') CT.setStyleOpt(style, k, opts[k]);
        if (opts.only) ['drums', 'bass', 'comp'].forEach(k => k !== opts.only && CT.setStyleOpt(style, k, k === 'comp' ? 'none' : false));
        await CT.loadRecorded(CT.recordedFor(style));
        const ctx = new OfflineAudioContext(2, 44100 * secs, 44100),
          band = new CT.Band(ctx),
          st = CT.settings(),
          M = CT.meterFor(null, null, style),
          spb = 60 / bpm,
          len = M.beats * spb;
        band.open({ style, levels: st.levels, brightness: st.brightness, reverb: st.reverb, vinyl: false, keysGain: 1, variety: 1 });
        const bars = tune.split('|').map(b => b.split(' ').map(x => CT.bandChord(CT.songs.parseChord(x))));
        let t = 0.12;
        for (let k = 0; ; k++) {
          const c = bars[k % bars.length],
            next = bars[(k + 1) % bars.length][0],
            d = M.beats / c.length;
          if (t + len > secs - 4.5) {
            band.songEnd({ t0: t, spb, chord: bars[0][0], ring: 4 });
            break;
          }
          band.songBar({
            t0: t,
            spb,
            meter: M,
            beats: M.beats,
            segs: c.map((x, i) => ({ b: i * d, d, chord: x })),
            next,
            swing: CT.swingFor(style)
          });
          t += len;
        }
        const b = await ctx.startRendering(),
          L = b.getChannelData(0),
          R = b.getChannelData(1),
          pcm = new Int16Array(L.length * 2);
        for (let i = 0; i < L.length; i++) {
          pcm[i * 2] = Math.max(-1, Math.min(1, L[i])) * 32767;
          pcm[i * 2 + 1] = Math.max(-1, Math.min(1, R[i])) * 32767;
        }
        const u = new Uint8Array(pcm.buffer);
        let s = '';
        for (let i = 0; i < u.length; i += 32768) s += String.fromCharCode.apply(null, u.subarray(i, i + 32768));
        return btoa(s);
      },
      { style, bpm, secs: opts.secs || secs, tune, opts }
    );
    const pcm = Buffer.from(b64, 'base64'),
      h = Buffer.alloc(44);
    h.write('RIFF', 0);
    h.writeUInt32LE(36 + pcm.length, 4);
    h.write('WAVEfmt ', 8);
    h.writeUInt32LE(16, 16);
    h.writeUInt16LE(1, 20);
    h.writeUInt16LE(2, 22);
    h.writeUInt32LE(44100, 24);
    h.writeUInt32LE(176400, 28);
    h.writeUInt16LE(4, 32);
    h.writeUInt16LE(16, 34);
    h.write('data', 36);
    h.writeUInt32LE(pcm.length, 40);
    fs.writeFileSync(`${out}/${file}.wav`, Buffer.concat([h, pcm]));
    console.log(file);
  }
  await browser.close();
})();
