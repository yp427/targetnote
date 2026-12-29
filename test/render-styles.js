// Renders the styles (all but Lo-fi) through the app's own band, as lead sheet bars, to WAV files for listening.
//   node test/render-styles.js <out dir> [style,style] [option=value ...]   (needs the server on dist, like the tests)
// Options are band options (compAmt=0, comp=guitar, cymbal=brushes), meter=6/8,
// or secs=20, wait=8 (bars before the first one) and only=comp|bass|drums|first|second.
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
  afro: ['6-afro-12-8', 112, 40, 'C-9|C-9|C-9|C-9|F-9|F-9|C-9|C-9|Ab^7|G7alt|C-9|G7alt'],
  rnb: ['c01-dreamy-rnb', 68, 62, 'Eb^9|Eb^9|D-7|G7alt|C-9|C-9|Bb-9|Eb13|Ab^9|Ab^9|G-7|C7b9|F-9|F-9|Bb7sus|Bb7sus'],
  neosoul: ['c02-neo-soul', 84, 50, 'E-9|A13|D^9|D^9|C#-7|F#7alt|B-9|B-9|G^9|G^9|F#-7|B7alt|E-9|F#-7|G^9|A7sus'],
  soul: ['c03-vintage-soul', 112, 40, 'C|C|A-7|A-7|F|F|D-7|G7'],
  gospel: ['c04-sunday-gospel', 88, 40, 'F F7/A|Bb Bo7|F/C D7alt|G-7 C7sus|F A7/C#|D-7 F7/C|Bb Bo7|F/C C7'],
  funk: ['c05-greasy-funk', 102, 43, 'E9|E9|E9|E9|A9|A9|E9|B7alt'],
  shuffle: ['c06-chicago-shuffle', 122, 53, 'A7|D7|A7|A7|D7|D7|A7|A7|E7|D7|A7|E7'],
  slowblues: ['c07-slow-blues', 58, 56, 'G7|C9|G7|G7|C9|C9|G7|E7alt|A-7|D9|G7|D9'],
  road: ['c08-open-road-rock', 120, 38, 'A|A|G|D|A|A|G|D|F#-|D|A|E|F#-|D|E|E'],
  rock: ['c09-rock-dreams', 84, 42, 'Dadd9|Dadd9|B-7|B-7|G^7|G^7|A7sus|A7sus'],
  punk: ['c10-bubble-punk', 172, 40, 'D|A|B-|G|D|A|B-|G|D|A|B-|G|D|A|G|G'],
  bossa: ['l1-midnight-bossa', 132, 36, 'D-9|D-9|G13|G7b9|C^9|C^9|A7b9|A7b9|D-9|D-9|F-7|Bb9|E-7|A7b9|D-9|G13'],
  samba: ['l2-carnival-samba', 118, 40, 'C|A7b9|D-7|G13|C|C9|F^7|F-|E-7|A7b9|D-7|G13|C|A7b9|D-7|G13'],
  son: ['l3-son-montuno', 168, 40, 'C-7|C-7|F-7|F-7|G7|G7|C-7|C-7'],
  chacha: ['l4-cha-cha', 122, 38, 'G-7|C9|G-7|C9|C-7|F9|Bb^7|D7b9'],
  bolero: ['l5-bolero', 84, 41, 'A-9|D-9|G13|C^9|F^9|Bh7|E7b9|A-9|D-9|Bh7|E7b9|E7b9'],
  cumbia: ['l6-cumbia', 94, 46, 'A-|A-|E7|E7|E7|E7|A-|A-|D-|D-|A-|A-|E7|E7|A-|A-'],
  reggaeton: ['l7-reggaeton', 92, 46, 'A-7|F^7|C^7|G'],
  long: ['p1-long-notes', 66, 36, 'C^7|A-9|D-7|G9|E-7 A7|D-7|F^7 F-6|C^7 G7'],
  click: ['p2-click-on-2-and-4', 120, 22, 'C|C|C|C']
};
(async () => {
  const browser = await chromium.launch();
  const todo = only ? only.split(',') : Object.keys(TUNES);
  const render = async style => {
    const page = await browser.newPage();
    page.on('pageerror', e => console.log('ERROR', e.message));
    await page.goto('http://localhost:8765/index.html');
    const [file, bpm, secs, tune] = TUNES[style];
    const b64 = await page.evaluate(
      async ({ style, bpm, secs, tune, opts }) => {
        CT.setAllStyleOpts({});
        for (const k in opts) if (!['secs', 'only', 'meter', 'wait'].includes(k)) CT.setStyleOpt(style, k, opts[k]);
        if (opts.only) {
          const S = CT.STYLES[style],
            parts = S.stage ? ['drums', 'bass', 'first', 'second'] : ['drums', 'bass', 'comp'];
          parts.forEach(k => {
            if (k !== opts.only && !(S.stage && opts.only === 'comp' && /first|second/.test(k)))
              CT.setStyleOpt(style, k, k === 'comp' ? 'none' : false);
          });
        }
        await CT.loadRecorded(CT.recordedFor(style));
        const ctx = new OfflineAudioContext(2, 44100 * secs, 44100),
          band = new CT.Band(ctx),
          st = CT.settings(),
          M = CT.meterFor('44', opts.meter || '', style),
          spb = 60 / bpm,
          len = M.beats * spb;
        band.open({ style, levels: st.levels, brightness: st.brightness, reverb: st.reverb, vinyl: false, keysGain: 1, variety: 1 });
        const bars = tune.split('|').map(b => b.split(' ').map(x => CT.bandChord(CT.songs.parseChord(x))));
        band.barNo = band.drumBar = band.feelBar = opts.wait || 0;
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
    await page.close();
  };
  // three at a time
  await Promise.all(
    [0, 1, 2].map(async () => {
      while (todo.length) await render(todo.shift());
    })
  );
  await browser.close();
})();
