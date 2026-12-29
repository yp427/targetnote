// The jazz styles: every chord quality in every meter with every instrument plays without an error, only with tones
// the symbol names, inside the bar; the comping slider goes from sparse to busy; the default ballad and waltz keep
// the shares Yash asked for; and each style loads its recordings.
const { chromium } = require('/opt/node-tools/node_modules/playwright');
(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage();
  const errs = [];
  page.on('pageerror', e => errs.push(e.message));
  await page.goto('http://localhost:8765/index.html');
  const bad = await page.evaluate(async () => {
    const out = new Set(),
      mod = (n, m) => ((n % m) + m) % m,
      ids = Object.keys(CT.STYLES).filter(id => CT.STYLES[id].jazz),
      DEG = { R: 0, b9: 1, 9: 2, '#9': 3, b3: 3, 3: 4, 4: 5, 11: 5, '#11': 6, b5: 6, 5: 7, '#5': 8, b13: 8, 13: 9, 6: 9, b7: 10, 7: 11 };
    CT.setAllStyleOpts({});
    if (ids.join() !== 'jazz,ballad,waltz,modern,gypsy,afro') out.add('styles ' + ids);
    await CT.loadRecorded(Object.keys(CT.RECORDED));
    ['piano', 'bass', 'steel', 'sge', 'bell'].forEach(i => CT.hasRecorded(i) || out.add('not loaded: ' + i));
    const tonesOf = c =>
      new Set(
        [0, CT.QUAL[c.q].third, CT.QUAL[c.q].fifth]
          .concat(...CT.QUAL[c.q].v.map(f => f.map(d => DEG[d.replace('+', '')])))
          .map(x => mod(c.root + x, 12))
      );
    // one chord instrument playing, and how busy they all are
    const only = r => ({ keys: r === 'keys', two: r === 'guitar', guitar: r === 'guitar' }),
      busy = v => ({ bKeys: v, bTwo: v, bGuitar: v });
    const chord = (root, q) => ({ root, q, third: CT.QUAL[q].third, fifth: CT.QUAL[q].fifth });

    // the playing is checked without sound (render-styles.js and band-options-audio.js render it), one band a style
    CT.playRecorded = (ctx, inst, midi, layer, t, dur, vel) => {
      if (![midi, t, vel].every(isFinite) || (dur != null && !isFinite(dur))) out.add('bad ' + inst + ' note ' + [midi, t, dur, vel]);
      return null;
    };
    const bands = {},
      ctx = new OfflineAudioContext(2, 44100, 44100);
    function openBand(id) {
      const band = new CT.Band(ctx),
        st = CT.settings();
      band.open({ style: id, levels: st.levels, brightness: 0.6, reverb: 0.35, vinyl: true, keysGain: 1, variety: 1 });
      ['ride', 'hat', 'snare', 'jazzKick', 'kick', 'xstick'].forEach(k => (band[k] = t => isFinite(t) || out.add(id + ' bad ' + k)));
      return band;
    }

    // plays bars and logs the comped chords. bars: [[{b, d, chord}], ...]
    function run(id, opts, M, bars, spb) {
      CT.setAllStyleOpts({});
      for (const k in opts) CT.setStyleOpt(id, k, opts[k]);
      const band = bands[id] || (bands[id] = openBand(id)),
        log = [];
      Object.assign(band, {
        jz: null,
        barNo: 0,
        drumBar: 0,
        feelBar: 0,
        brushes: null,
        grip: [],
        hand: { top: 67 },
        guestHand: { top: 67 }
      });
      let k = 0;
      const tap = (name, notes) => {
        band[name] = function (t, n, dur) {
          log.push({ k, t: t - 1 - k * M.beats * spb, dur, notes: notes(n) });
          return CT.Band.prototype[name].apply(this, arguments);
        };
      };
      tap('pianoChord', n => n);
      tap('archtopChord', n => n);
      tap('strumSteel', n => n.map(x => x[1]));
      for (; k < bars.length; k++) {
        const nx = bars[(k + 1) % bars.length].find(s => s.chord);
        band.songBar({
          t0: 1 + k * M.beats * spb,
          spb,
          meter: M,
          beats: M.beats,
          segs: bars[k],
          next: nx && nx.chord,
          swing: CT.swingFor(id)
        });
      }
      band.songEnd({ t0: 1 + k * M.beats * spb, spb, chord: bars[0][0].chord, ring: 5 });
      return log;
    }
    const quals = Object.keys(CT.QUAL);
    for (const id of ids)
      for (const comp of id === 'gypsy' ? ['guitar', 'none'] : ['keys', 'guitar', 'none'])
        for (const mid of Object.keys(CT.METERS)) {
          const M = CT.METERS[mid];
          // every quality held for a whole bar, so all notes of a bar must belong to it or to the next chord
          const bars = quals.map((q, i) => [{ b: 0, d: M.beats, chord: chord((i * 5) % 12, q) }]);
          const name = [id, comp, mid].join(' ');
          run(id, only(comp), M, bars, 0.5).forEach(h => {
            if (h.notes.some(n => !(n > 20 && n < 100)) || !(h.dur > 0)) out.add(name + ' bad note ' + h.notes + ' ' + h.dur);
            const ok = [h.k, h.k + 1].map(i => tonesOf(bars[i % bars.length][0].chord));
            if (!ok.some(s => h.notes.every(n => s.has(mod(n, 12)))))
              out.add(name + ' plays outside ' + bars[h.k % bars.length][0].chord.q);
          });
        }
    // two chords in a bar, slash bass, no chord, and the other feels
    const mix = [
      [
        { b: 0, d: 2, chord: chord(0, 'm7') },
        { b: 2, d: 2, chord: Object.assign(chord(5, '7'), { bass: 9 }) }
      ],
      [{ b: 0, d: 4, chord: null }],
      [0, 1, 2, 3].map(b => ({ b, d: 1, chord: chord(b * 3, 'maj7') })),
      [
        { b: 0, d: 3, chord: chord(2, 'm7') },
        { b: 3, d: 1, chord: null }
      ]
    ];
    for (const id of ids)
      for (const feel of ['four', 'half', 'double'])
        for (const amt of [0, 0.5, 1])
          run(id, Object.assign({ feel }, busy(amt)), CT.METERS['4/4'], mix.concat(mix), 0.4).forEach(h => {
            if (h.k % 4 === 1 && h.t >= 0 && h.t < 4 * 0.4 * 0.8 && id !== 'afro') out.add(id + ' comps over a no-chord bar');
          });

    const F = ['m7', '7', 'maj7', 'maj7'],
      loop = M => Array.from({ length: 96 }, (_, i) => [{ b: 0, d: M.beats, chord: chord([2, 7, 0, 0][i % 4], F[i % 4]) }]);
    const n = {};
    for (const id of ids) {
      const M = CT.meterFor(null, null, id);
      n[id] = [0, 0.25, 0.5, 0.75, 1].map(amt => run(id, busy(amt), M, loop(M), 0.6).length / 96);
      if (!(n[id][0] < n[id][2] && n[id][2] < n[id][4])) out.add(id + ' slider ' + n[id].map(x => x.toFixed(2)));
    }
    if (n.jazz[2] < 1 || n.jazz[2] > 1.5) out.add('Down the Middle default is ' + n.jazz[2].toFixed(2) + ' chords a bar');
    const W = CT.meterFor(null, null, 'waltz');
    if (W.id !== '3/4') out.add('waltz meter ' + W.id);
    // Jazz Waltz offers odd meters only, and a 4/4 saved for the other styles or on a song doesn't reach it
    if (CT.metersOf('waltz').join() !== '3/4,5/4,5/8,7/8') out.add('waltz offers ' + CT.metersOf('waltz'));
    if (CT.metersOf('jazz').length !== 8) out.add('jazz offers ' + CT.metersOf('jazz'));
    [
      ['44', '4/4', 'waltz', '3/4'],
      ['44', '6/8', 'waltz', '3/4'],
      ['44', '5/4', 'waltz', '5/4'],
      ['34', '4/4', 'jazz', '4/4']
    ].forEach(([ts, choice, style, want]) => {
      const got = CT.meterFor(ts, choice, style).id;
      if (got !== want) out.add(style + ' with ' + choice + ' plays ' + got);
    });
    const before = CT.settings();
    CT.saveSettings(Object.assign({}, before, { meter: '4/4' }));
    if (CT.meterSetting() !== '4/4' || CT.meterFor(null, null, 'waltz').id !== '3/4') out.add('waltz drill in 4/4');
    CT.saveSettings(before);
    const ones =
      new Set(
        run('waltz', {}, W, loop(W), 0.6)
          .filter(h => h.k < 96 && Math.abs(h.t) < 0.1)
          .map(h => h.k)
      ).size / 96;
    if (ones < 0.18 || ones > 0.42) out.add('waltz has a chord on beat 1 in ' + Math.round(ones * 100) + '% of bars');
    let end = 0,
      sound = 0;
    const B = CT.METERS['4/4'];
    run('ballad', {}, B, loop(B), 1)
      .filter(h => h.k < 96)
      .map(h => [h.t + h.k * 4, h.t + h.k * 4 + h.dur])
      .sort((a, b) => a[0] - b[0])
      .forEach(([a, b]) => {
        if (b > end) sound += b - Math.max(a, end);
        end = Math.max(end, b);
      });
    const rest = 1 - sound / 384;
    if (rest < 0.12 || rest > 0.32) out.add('ballad rests ' + Math.round(rest * 100) + '%');
    return { out: [...out].slice(0, 20), count: out.size, n, ones, rest };
  });
  console.log(JSON.stringify(bad.n), 'waltz on 1:', bad.ones.toFixed(2), 'ballad rests:', bad.rest.toFixed(2));
  const fails = bad.out.concat(errs);
  console.log(fails.length ? 'FAIL ' + bad.count + '\n' + fails.join('\n') : 'PASS jazz_styles');
  await browser.close();
  if (fails.length) process.exit(1);
})();
