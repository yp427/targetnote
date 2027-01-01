// The line-up of every style: each sound of each row and each extra plays its own instrument in every kind of meter, only
// with notes of the chord, and nothing that is off is heard. Options saved before the rows existed carry over.
const { chromium } = require('/opt/node-tools/node_modules/playwright');
(async () => {
  const browser = await chromium.launch();
  const open = async () => {
    const page = await browser.newPage();
    page.on('pageerror', e => bad.push(e.stack.split('\n').slice(0, 3).join(' ')));
    await page.goto('http://localhost:8765/index.html');
    return page;
  };
  const bad = [],
    first = await open(),
    todo = process.argv[2] ? process.argv[2].split(',') : await first.evaluate(() => Object.keys(CT.STYLES));
  bad.push(
    ...(await first.evaluate(() => {
      const out = [],
        is = (id, want) => {
          const o = CT.styleOpts(id);
          for (const k in want) if (o[k] !== want[k]) out.push(`${id} upgrade: ${k} is ${o[k]}, not ${want[k]}`);
        };
      CT.setAllStyleOpts({
        jazz: { comp: 'guitar', vComp: 0.6, compAmt: 0.8, midiGuitar: true, bpm: 120 },
        ballad: { comp: 'none', cymbal: 'ride' },
        gypsy: { compAmt: 0.2 },
        road: { first: false, vComp: 0.7 },
        gospel: { second: false, busyOn: 'second', compAmt: 0.9 },
        bossa: { cymbal: 'ride', midiKeys: true },
        son: { drums: false, midiBass: true },
        lofi: { arp: 'off' }
      });
      is('jazz', { keys: false, guitar: true, vGuitar: 0.6, bGuitar: 0.8, sGuitar: 'midi', bpm: 120, sKeys: 'piano' });
      is('ballad', { keys: false, guitar: false, cymbal: 'ride' });
      is('gypsy', { two: true, guitar: true, bTwo: 0.2, bGuitar: 0.2 });
      is('road', { two: false, guitar: false, vTwo: 0.7, vGuitar: 0.7 });
      is('gospel', { keys: false, x_organ: true });
      is('bossa', { cymbal: 'ride', x_shaker: false, sKeys: 'midi', guitar: true, sGuitar: 'nylon' });
      is('son', { drums: false, x_clave: false, sBass: 'midi', keys: true });
      is('lofi', { arp: 'off', keys: true });
      if (CT.styleOptsChanged('funk')) out.push('an untouched style changed');
      const kept = JSON.stringify(CT.styleOpts('jazz'));
      CT.setAllStyleOpts(JSON.parse(JSON.stringify(CT.store.get('styleOpts'))));
      if (JSON.stringify(CT.styleOpts('jazz')) !== kept) out.push('a second upgrade changes the options');
      return out;
    }))
  );
  await first.close();
  const check = async id => {
    const page = await open();
    bad.push(
      ...(await page.evaluate(async id => {
        const out = new Set(),
          mod = (n, m) => ((n % m) + m) % m,
          DEG = {
            R: 0,
            b9: 1,
            9: 2,
            '#9': 3,
            b3: 3,
            3: 4,
            4: 5,
            11: 5,
            '#11': 6,
            b5: 6,
            5: 7,
            '#5': 8,
            b13: 8,
            13: 9,
            6: 9,
            b7: 10,
            7: 11
          },
          L = CT.LINEUP[id],
          ROWS = CT.rowsOf(id).filter(r => (r === 'extras' ? L.extras.length : L[r])),
          tones = c =>
            new Set(
              [0, CT.QUAL[c.q].third, CT.QUAL[c.q].fifth]
                .concat(...CT.QUAL[c.q].v.map(f => f.map(d => DEG[d.replace('+', '')])))
                .map(x => mod(c.root + x, 12))
            );
        await CT.loadRecorded(Object.keys(CT.RECORDED));
        let used = new Set();
        CT.playRecorded = (ctx, inst, midi, set, t, dur, vel, dest, o) => {
          if (o && o.str != null && !Object.values(CT.RECORDED).some(r => (r.notes[inst] || []).some(n => n[2] === o.str)))
            out.add('no ' + inst + ' recording on string ' + o.str);
          if (![midi, t, vel].every(isFinite) || (dur != null && !(dur >= 0))) out.add('bad ' + inst + ' note ' + [midi, t, dur, vel]);
          used.add(inst);
          return null;
        };
        CT.playHit = (ctx, inst, t, db, level) => {
          if (![t, db, level].every(isFinite)) out.add('bad ' + inst + ' hit ' + [t, db, level]);
          used.add('hit:' + inst);
          return null;
        };
        const ctx = new OfflineAudioContext(2, 44100, 44100),
          band = new CT.Band(ctx),
          st = CT.settings();
        band.open({ style: id, levels: st.levels, brightness: 0.6, reverb: 0.35, vinyl: false, keysGain: 1, variety: 1 });
        let rec = [];
        // the chords, bar by bar. A single note is a voice moving inside one
        const tap = (f, read) => {
          const own = band[f];
          band[f] = function (...a) {
            rec.push(Object.assign({ f, k: bar }, read(a)));
            return own.apply(this, a);
          };
        };
        let bar = 0;
        tap('guestStrum', a => ({ dur: a[2] }));
        ['pianoChord', 'epiano', 'organ'].forEach(f => tap(f, a => ({ notes: a[1], dur: a[2] })));
        function play(opts, M, quals) {
          CT.setAllStyleOpts({ _v: 2 });
          for (const k in opts) CT.setStyleOpt(id, k, opts[k]);
          // one band for the whole style: many in one page crash the tab
          Object.assign(band, {
            jz: null,
            barNo: 0,
            drumBar: 0,
            feelBar: 0,
            brushes: null,
            ringing: null,
            grip: [],
            gtrs: {},
            tumbao: null
          });
          Object.assign(band, { hand: { top: 67 }, guestHand: { top: 67 } });
          rec = [];
          used = new Set();
          const bars = quals.map((q, i) => ({ root: (i * 5) % 12, q, third: CT.QUAL[q].third, fifth: CT.QUAL[q].fifth })),
            spb = 0.5;
          for (bar = 0; bar < bars.length; bar++)
            band.songBar({
              t0: 1 + bar * M.beats * spb,
              spb,
              meter: M,
              beats: M.beats,
              segs: [{ b: 0, d: M.beats, chord: bars[bar] }],
              next: bars[(bar + 1) % bars.length],
              swing: CT.swingFor(id)
            });
          band.songEnd({ t0: 1 + bar * M.beats * spb, spb, chord: bars[0], ring: 5 });
          rec.forEach(h => {
            if (!(h.dur > 0)) out.add([id, JSON.stringify(opts), M.id, h.f, 'length', h.dur].join(' '));
            const near = [h.k, h.k + 1].map(i => tones(bars[i % bars.length]));
            if (h.notes && h.notes.length > 1 && !near.some(s => h.notes.every(n => s.has(mod(n, 12)))))
              out.add([id, JSON.stringify(opts), M.id, h.f, h.notes, 'outside', bars[h.k % bars.length].q].join(' '));
          });
          return used;
        }
        const quals = Object.keys(CT.QUAL),
          few = ['m7', '7', 'maj7', '7', 'm7', '7', 'maj7', 'maj7'],
          own = CT.meterFor('44', '', id),
          meters = [own].concat(CT.metersOf(id).map(m => CT.METERS[m])),
          alone = r => Object.fromEntries(ROWS.map(x => [x, x === r])),
          INST = {
            upright: /^bass$/,
            ebass: /^(fb|ebg)$/,
            piano: /^(piano|prel)$/,
            rhodes: /^rh$/,
            archtop: /^(sge|srel|gmute)$/,
            clean: /^(sge|srel|gmute)$/,
            crunch: /^(sge|srel|gmute)$/,
            strat: /^(strat|gmute)$/,
            driven: /^(dg|gmute)/,
            nylon: /^(nylon|gmute)$/,
            steel: /^(steel|gmute)/
          };
        const everything = {};
        for (const r of ROWS) {
          if (r === 'extras') continue;
          for (const s of L[r].sounds) {
            const o = Object.assign(alone(r), { arp: 'off', [CT.rowOpt('s', r)]: s });
            meters.forEach((M, i) => {
              const u = [...play(o, M, i ? few : quals)],
                name = [id, r, s, M.triplets ? 'triplets' : M.id].join(' '),
                notes = u.filter(x => !/^hit/.test(x));
              if (r === 'drums') {
                if (notes.length) out.add(name + ' plays ' + notes);
              } else if (id === 'lofi' && s === L[r].sounds[0] && r !== 'bass') {
                // Lo-fi's own keys and guitar are not in the recorded set
              } else if (INST[s] ? !notes.length || !notes.every(x => INST[s].test(x)) : notes.length)
                out.add(name + ' plays ' + (u.join() || 'nothing'));
            });
          }
          everything[r] = true;
        }
        for (const { id: x } of L.extras) {
          everything['x_' + x] = true;
          if (x === 'vinyl') continue;
          const o = Object.assign(alone('extras'), Object.fromEntries(L.extras.map(y => ['x_' + y.id, y.id === x])));
          meters.forEach((M, i) => {
            const u = play(o, M, i ? few : quals),
              name = [id, x, M.triplets ? 'triplets' : M.id].join(' ');
            if (id === 'afro' && x !== 'shaker' && i && M.id !== '12/8') return; // bell and congas belong to twelve pulses
            if (x === 'organ' ? !rec.length || u.size : !u.size) out.add(name + ' plays ' + ([...u].join() || 'nothing'));
          });
        }
        meters.forEach(M => play(Object.assign({ extras: true, bKeys: 1, bGuitar: 1, bTwo: 1, bExtras: 1 }, everything), M, few));
        play(alone(''), own, few);
        if (used.size) out.add(id + ' with everything off plays ' + [...used]);
        return [...out].slice(0, 12);
      }, id))
    );
    await page.close();
  };
  await Promise.all(
    [0, 1, 2].map(async () => {
      while (todo.length) await check(todo.shift());
    })
  );
  console.log(bad.length ? 'FAIL ' + bad.length + '\n' + bad.join('\n') : 'PASS lineup');
  await browser.close();
  process.exit(bad.length ? 1 : 0);
})();
