// The Contemporary, Latin and Practice styles: every chord quality in every meter with every instrument plays without an
// error, only with tones the symbol names; the comping slider goes from sparse to busy and moves one instrument;
// options saved before these styles existed carry over; meters and downloads are the right ones.
const { chromium } = require('/opt/node-tools/node_modules/playwright');
(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage();
  const errs = [];
  page.on('pageerror', e => errs.push(e.stack.split('\n').slice(0, 3).join(' ')));
  await page.goto('http://localhost:8765/index.html');
  const res = await page.evaluate(async () => {
    const out = new Set(),
      mod = (n, m) => ((n % m) + m) % m,
      ids = Object.keys(CT.STYLES).filter(id => CT.STYLES[id].stage),
      DEG = { R: 0, b9: 1, 9: 2, '#9': 3, b3: 3, 3: 4, 4: 5, 11: 5, '#11': 6, b5: 6, 5: 7, '#5': 8, b13: 8, 13: 9, 6: 9, b7: 10, 7: 11 };
    CT.setAllStyleOpts({});
    const want = 'rnb,neosoul,soul,gospel,funk,shuffle,slowblues,road,rock,punk,bossa,samba,son,chacha,bolero,cumbia,reggaeton,long,click';
    if (ids.join() !== want) out.add('styles ' + ids);
    await CT.loadRecorded(Object.keys(CT.RECORDED));
    const tonesOf = c =>
      new Set(
        [0, CT.QUAL[c.q].third, CT.QUAL[c.q].fifth]
          .concat(...CT.QUAL[c.q].v.map(f => f.map(d => DEG[d.replace('+', '')])))
          .map(x => mod(c.root + x, 12))
      );
    const chord = (root, q) => ({ root, q, third: CT.QUAL[q].third, fifth: CT.QUAL[q].fifth });

    // the playing is checked without sound (render-styles.js renders it), one band a style
    CT.playRecorded = (ctx, inst, midi, set, t, dur, vel, dest, o) => {
      if (o && o.str != null && !Object.values(CT.RECORDED).some(r => (r.notes[inst] || []).some(n => n[2] === o.str)))
        out.add('no ' + inst + ' recording on string ' + o.str);
      if (![midi, t, vel].every(isFinite) || (dur != null && !(dur >= 0))) out.add('bad ' + inst + ' note ' + [midi, t, dur, vel]);
      return null;
    };
    CT.playHit = (ctx, inst, t, db, level) => {
      if (![t, db, level].every(isFinite)) out.add('bad ' + inst + ' hit ' + [t, db, level]);
      drums++;
      return null;
    };
    let drums = 0;
    const bands = {},
      ctx = new OfflineAudioContext(2, 44100, 44100);
    function openBand(id) {
      const band = new CT.Band(ctx),
        st = CT.settings();
      band.open({ style: id, levels: st.levels, brightness: 0.6, reverb: 0.35, vinyl: true, keysGain: 1, variety: 1 });
      return band;
    }
    // plays bars and logs the chords and the bass. bars: [[{b, d, chord}], ...]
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
        gtrs: {},
        hand: { top: 67 },
        guestHand: { top: 67 },
        tumbao: null
      });
      let k = 0;
      const tap = (name, who, read) => {
        band[name] = function (...a) {
          const [t, notes, dur, skip] = read(a);
          if (!skip) log.push({ who: typeof who === 'function' ? who(a) : who, k, t: t - 1 - k * M.beats * spb, dur, notes });
          return CT.Band.prototype[name].apply(this, a);
        };
      };
      ['pianoChord', 'epiano'].forEach(f => tap(f, 'keys', a => [a[0], a[1], a[2]]));
      tap('organ', 'extras', a => [a[0], a[1], a[2]]);
      // a shuffle guitar adds the sixth, a hammered note starts a step below, soul's sixths walk through the scale, a scratch has no pitch
      tap(
        'hit',
        a => (CT.LINEUP[id][a[0]] ? a[0] : band.rowOfBus(a[0])),
        a => [
          a[2],
          a[3].map(x => x[1]),
          a[4],
          a[6] === 'c' || id === 'shuffle' || a[4] <= 0.081 || (id === 'soul' && a[3].length === 2 && a[4] < 0.3)
        ]
      );
      tap('clav', 'keys', a => [a[0], [a[1]], a[2]]);
      tap('stageBass', 'bass', a => [a[0], [a[1]], a[2]]);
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
    const quals = Object.keys(CT.QUAL),
      meters = Object.values(CT.METERS).concat(CT.TRIPLETS),
      // the rows of the instruments a style came with, and options that switch one or set how busy it is
      rowsOf = id => [...new Set(CT.STYLES[id].players.map(p => (p.row === 'organ' ? 'extras' : p.row)))],
      put = (id, i, on) => (rowsOf(id)[i] ? { [rowsOf(id)[i] === 'extras' ? 'x_organ' : rowsOf(id)[i]]: on } : {}),
      busy = (id, i, v) => (rowsOf(id)[i] ? { [CT.rowOpt('b', rowsOf(id)[i])]: v } : {}),
      setups = id => [
        {},
        put(id, 0, false),
        put(id, 1, false),
        Object.assign(busy(id, 0, 1), busy(id, 1, 1)),
        Object.assign(put(id, 0, false), put(id, 1, false))
      ],
      twoPlayers = id => rowsOf(id).length > 1;
    for (const id of ids)
      for (const M of meters)
        for (const o of setups(id)) {
          const own = M.triplets || M.id === '4/4' || M.id === '6/8';
          if (!own && Object.keys(o).length) continue;
          // every quality held for a whole bar, so all notes of a bar must belong to it or to the next chord
          const bars = quals.map((q, i) => [{ b: 0, d: M.beats, chord: chord((i * 5) % 12, q) }]),
            name = [id, JSON.stringify(o), M.triplets ? 'triplets' : M.id].join(' ');
          run(id, o, M, bars, 0.5).forEach(h => {
            if (h.notes.some(n => !(n > 20 && n < 100)) || !(h.dur > 0)) out.add(name + ' bad note ' + h.notes + ' ' + h.dur);
            if (h.who === 'bass') return;
            const near = [h.k, h.k + 1].map(i => tonesOf(bars[i % bars.length][0].chord));
            if (!near.some(s => h.notes.every(n => s.has(mod(n, 12)))))
              out.add(
                name + ' plays ' + h.notes + ' outside ' + bars[h.k % bars.length][0].chord.root + ' ' + bars[h.k % bars.length][0].chord.q
              );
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
        for (const amt of [0, 0.5, 1]) {
          const M = CT.meterFor('44', '', id);
          run(id, Object.assign({ feel, arp: 'on' }, busy(id, 0, amt), busy(id, 1, amt)), M, mix.concat(mix, mix), 0.4).forEach(h => {
            const L = 4 * 0.4;
            // a tumbao note held over the barline rings into the empty bar
            if (h.k % 4 === 1 && h.t >= 0 && h.t < L * 0.8) out.add(id + ' plays over a no-chord bar: ' + h.who);
          });
        }
    // the slider: more on its own instrument, and the other one stays put
    const F = ['m7', '7', 'maj7', 'maj7'],
      loop = M => Array.from({ length: 96 }, (_, i) => [{ b: 0, d: M.beats, chord: chord([2, 7, 0, 0][i % 4], F[i % 4]) }]),
      count = {};
    const strokes = (id, o) => {
      const M = CT.meterFor('44', '', id),
        L = run(id, o, M, loop(M), 0.6);
      return [0, 1].map(i => L.filter(h => h.who === rowsOf(id)[i]).length / 96);
    };
    for (const id of ids) {
      if (id === 'click' || id === 'long' || id === 'shuffle') continue;
      const n = [0, 0.5, 1].map(amt => strokes(id, busy(id, 0, amt)));
      count[id] = n.map(x => x.map(y => +y.toFixed(2)).join('/')).join(' ');
      if (!(n[0][0] < n[1][0] && n[1][0] < n[2][0])) out.add(id + ' slider ' + count[id]);
      if (twoPlayers(id)) {
        if (Math.abs(n[0][1] - n[2][1]) > 0.15) out.add(id + ' slider moves both ' + count[id]);
        const s = [0, 1].map(amt => strokes(id, busy(id, 1, amt)));
        if (!(s[0][1] <= s[1][1]) || Math.abs(s[0][0] - s[1][0]) > 0.15) out.add(id + ' slider on the second ' + s.join(' '));
        if (id !== 'cumbia' && strokes(id, put(id, 0, false))[0]) out.add(id + ' plays an instrument that is off');
      }
    }
    // every style with drums plays its recorded kit, and none when the MIDI kit is chosen
    for (const id of ids) {
      if (CT.STYLES[id].noDrums) continue;
      const M = CT.meterFor('44', '', id);
      drums = 0;
      run(id, {}, M, loop(M).slice(0, 8), 0.6);
      if (!drums) out.add(id + ' has no recorded drums');
      drums = 0;
      run(id, { extras: false, sDrums: 'midi', sBass: 'midi', sKeys: 'midi', sTwo: 'midi', sGuitar: 'midi' }, M, loop(M).slice(0, 8), 0.6);
      if (drums && id !== 'click') out.add(id + ' plays recorded drums as MIDI');
    }
    // meters
    CT.setAllStyleOpts({});
    [
      ['44', '', 'gospel', 'triplets'],
      ['44', '12/8', 'gospel', 'triplets'],
      ['44', '4/4', 'gospel', '4/4'],
      ['12', '', 'gospel', '12/8'],
      ['34', '', 'gospel', '3/4'],
      ['44', '', 'slowblues', 'triplets'],
      ['44', '4/4', 'slowblues', 'triplets'],
      ['44', '6/8', 'rock', '6/8'],
      ['68', '', 'rock', '6/8'],
      ['44', '', 'rock', '4/4']
    ].forEach(([ts, choice, id, want]) => {
      const M = CT.meterFor(ts, choice, id),
        got = M.triplets ? 'triplets' : M.id;
      if (got !== want) out.add(id + ' ' + ts + ' with ' + choice + ' plays ' + got);
    });
    if (CT.metersOf('slowblues').includes('4/4')) out.add('slow blues offers 4/4');
    // options saved by the versions before
    CT.setAllStyleOpts({
      rnb: { comp: 'none', cymbal: 'shaker', bpm: 70 },
      bossa: { comp: 'keys' },
      funk: { comp: 'guitar', vComp: 0.5 },
      rock: { comp: 'keys' }
    });
    const o = id => CT.styleOpts(id);
    if (o('rnb').keys || o('rnb').guitar || o('rnb').comp !== 'none' || o('rnb').cymbal !== 'hat' || o('rnb').bpm !== 70)
      out.add('rnb upgrade');
    if (o('bossa').guitar || !o('bossa').keys) out.add('bossa upgrade');
    if (o('funk').keys || !o('funk').guitar || o('funk').vKeys !== 0.5) out.add('funk upgrade');
    if (!o('rock').guitar || !o('rock').x_organ || CT.styleOptsChanged('rock')) out.add('rock upgrade');
    // downloads: only what is switched on
    CT.setAllStyleOpts({});
    const need = (id, opts) => {
      CT.setAllStyleOpts({ _v: 2, [id]: opts || {} });
      return CT.recordedFor(id).sort().join();
    };
    const files = {};
    ids.forEach(id => {
      files[id] = need(id);
      files[id].split(',').forEach(f => f && !CT.RECORDED[f] && out.add(id + ' needs unknown ' + f));
    });
    if (need('rnb', { guitar: false, sBass: 'midi' }) !== 'drum-dark,drum-old,rhodes')
      out.add('rnb downloads ' + need('rnb', { guitar: false, sBass: 'midi' }));
    if (need('funk', { extras: false, sDrums: 'midi', sBass: 'midi', guitar: false }) !== '') out.add('funk downloads');
    CT.setAllStyleOpts({});
    return { out: [...out].slice(0, 30), count: out.size, slider: count, files };
  });
  for (const id in res.slider) console.log(id, 'chords a bar, first/second:', res.slider[id]);
  if (process.argv[2]) console.log(res.files);
  const fails = res.out.concat(errs);
  console.log(fails.length ? 'FAIL ' + res.count + '\n' + fails.join('\n') : 'PASS stage_styles');
  await browser.close();
  if (fails.length) process.exit(1);
})().catch(e => {
  console.log('FAIL ' + e.message);
  process.exit(1);
});
