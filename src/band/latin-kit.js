// Plays the Latin drum and percussion parts (latin-grooves.js) on recorded percussion, at the levels Yash approved in
// the clips (2026-12-29). Also answers the ordinary drum calls, for odd meters.
(function () {
  const { gauss } = CT.util;
  const P = CT.Band.prototype;
  // row: [recording, its full stroke as recorded (dB), full stroke in the mix (dB), dB lost per ten times softer, pan,
  // who plays it, playback speed]
  const ROWS = {
    kick: ['kick', -26.1, -19, 20, 0, 'drums'],
    stick: ['xstick', -27.5, -27, 15, -0.12, 'drums'],
    foot: ['lx_foot', -41.4, -36, 14, -0.15, 'drums'],
    hat: ['kk_hat', -37, -32, 15, -0.15, 'drums'],
    snare: ['bk_snare', -25.5, -25, 26, 0, 'drums'],
    surdo: ['lx_surdo', -16.2, -18, 20, 0, 'surdo', 0.84],
    surdo2: ['lx_surdo', -16.2, -20, 20, 0.1, 'surdo', 1.06],
    open: ['lx_open', -29.7, -20, 18, 0.24, 'conga'],
    tumba: ['lx_tumba', -31.7, -20, 18, 0.34, 'conga'],
    tip: ['lx_tip', -51.7, -31, 13, 0.24, 'conga'],
    heel: ['lx_heel', -26.1, -27, 14, 0.28, 'conga'],
    slap: ['lx_slap', -40.5, -24, 16, 0.24, 'conga'],
    bhi: ['lx_bhi', -29, -25, 17, -0.28, 'bongo'],
    blo: ['lx_blo', -25.3, -23, 17, -0.22, 'bongo'],
    btip: ['lx_btip', -28.2, -33, 14, -0.28, 'bongo'],
    clave: ['lx_clave', -34.2, -31, 12, -0.12, 'clave'],
    cha: ['lx_cha', -23.8, -29, 14, 0.1, 'bell'],
    bell: ['lx_bell', -21.2, -26, 14, -0.24, 'bell'],
    neck: ['lx_neck', -31.3, -31, 14, -0.24, 'bell'],
    glong: ['lx_glong', -60.5, -40, 12, -0.4, 'guiro'],
    gshort: ['lx_gshort', -56.6, -32, 12, -0.4, 'guiro'],
    shake: ['lx_down', -29.6, -36, 13, 0.4, 'shake'],
    up: ['lx_up', -40.2, -36, 13, 0.4, 'shake'], // the shaker coming back
    agohi: ['lx_agohi', -34.1, -33, 13, -0.34, 'agogo'],
    agolo: ['lx_agolo', -39.9, -32, 13, -0.34, 'agogo'],
    tamb: ['lx_btip', -28.2, -27, 14, 0.3, 'tamb', 1.65],
    cuica: ['lx_cuica', -14.1, -34, 14, -0.45, 'cuica'],
    jingle: ['px_tamb', -35.7, -33, 14, 0.3, 'jingle'],
    timdamp: ['lx_timhi', -22.7, -29, 16, -0.2, 'timb', 0.92],
    timhi: ['lx_timhi', -22.7, -24, 18, -0.2, 'timb'],
    timlo: ['lx_timlo', -21.7, -23, 18, -0.14, 'timb']
  };
  // the rows that are extras in the band options, where the style's line-up lists them. The rest is the drums.
  const EXTRA = {
    conga: 'congas',
    bongo: 'bongos',
    clave: 'clave',
    bell: 'cowbell',
    guiro: 'guiro',
    shake: 'shaker',
    agogo: 'agogo',
    tamb: 'tamborim',
    cuica: 'cuica',
    timb: 'timbales',
    surdo: 'surdo'
  };
  const extraOf = (id, k) => {
    const x = EXTRA[ROWS[k][5]];
    return x && CT.LINEUP[id].extras.some(e => e.id === x) ? x : null;
  };
  // the MIDI kit's nearest sound, also while the recordings download
  const SYNTH = {
    kick: (b, t, v) => b.jazzKick(t, v * 0.5),
    surdo: (b, t, v) => b.jazzKick(t, v * 0.6),
    stick: (b, t, v) => b.xstick(t, v * 0.6),
    clave: (b, t, v) => b.xstick(t, v * 0.6),
    snare: (b, t, v) => b.snare(t, v * 0.6, v < 0.5),
    timhi: (b, t, v) => b.snare(t, v * 0.5),
    timlo: (b, t, v) => b.tom(t, v * 0.6),
    hat: (b, t, v) => b.hat(t, v * 0.5),
    foot: (b, t, v) => b.hat(t, v * 0.6, false, true),
    shake: (b, t, v) => b.shaker(t, v * 0.5),
    open: (b, t, v) => b.midiPerc('copen', t, v * 0.6),
    tumba: (b, t, v) => b.midiPerc('tumba', t, v * 0.6),
    slap: (b, t, v) => b.midiPerc('cmute', t, v * 0.5),
    bell: (b, t, v) => b.midiPerc('bell', t, v * 0.3)
  };
  Object.entries({
    surdo2: 'surdo',
    tip: 'slap',
    heel: 'slap',
    bhi: 'open',
    blo: 'tumba',
    btip: 'slap',
    cha: 'bell',
    neck: 'bell',
    agohi: 'bell',
    agolo: 'bell',
    glong: 'shake',
    gshort: 'shake',
    up: 'shake',
    tamb: 'clave',
    timdamp: 'timhi'
  }).forEach(([k, like]) => (SYNTH[k] = SYNTH[like]));

  // the synthesized drums, whatever this kit says
  P.plainKit = function (fn) {
    this.plain = true;
    fn();
    this.plain = false;
  };

  // one hit of a row. db turns it up or down
  P.latinHit = function (k, t, v, db) {
    const g = CT.LATIN[this.style.id] || {},
      extra = !CT.LATIN[this.style.id] || extraOf(this.style.id, k),
      [inst, top, full, fall, pan, , rate] = ROWS[k];
    if (extra ? !CT.hasRecorded(inst) : !this.hasDrum(inst)) {
      if ((!extra && this.midi('Drums')) || !['heel', 'btip', 'neck', 'cuica'].includes(k))
        this.plainKit(() => SYNTH[k] && SYNTH[k](this, t, v));
      return;
    }
    const hit = this.kitHit(t, inst, v, [full, fall], top - 3, {
      pan,
      rate,
      db: (db || 0) + ((g.db || {})[k] || 0),
      extra: extra ? 0.84 : 0
    });
    if (!hit) return;
    if (k === 'timdamp') hit.g.gain.setTargetAtTime(0, t + 0.035, 0.02); // a hand on the skin
    // one scraper, one stick: a new stroke ends the long one
    if (k[0] === 'g') {
      if (this.scrape) this.scrape.g.gain.setTargetAtTime(0, t, 0.012);
      this.scrape = k === 'glong' ? hit : null;
    }
  };

  // this bar's part of the groove, with the Timekeeping option where the style has one
  P.latinDrums = function (X) {
    const o = this.opts;
    const old = o.drums && this.midi('Drums') && this.style.midiGroove; // the older groove plays the drums
    if (old) this.drumRows(X, {});
    const G = CT.LATIN[this.style.id],
      bars = G.cycle / 4,
      half = X.n % bars,
      block = X.n - half + bars, // the bar after this cycle
      late = !!G.late && (X.n >> 2) % 2 === 1,
      end = block % 8 === 0 ? G.bar8 : block % 4 === 0 ? G.bar4 : null,
      rows = Object.assign({}, G.rows, late ? G.late : null);
    for (const k in end || {}) if (!(late && G.late[k] === '')) rows[k] = end[k];
    const cy = this.timekeeper(X),
      skip = { ride: ['hat'], none: ['hat', 'foot'] }[cy] || [],
      off = k => {
        const x = extraOf(this.style.id, k);
        return x ? !CT.extraOn(o, x) : !o.drums || old || skip.includes(k);
      };
    this.inFeel(X.info, this.style.feels && !this.style.feels.length ? 'four' : o.feel, d => {
      for (const k in rows) {
        if (off(k) || !rows[k]) continue;
        const all = rows[k].replace(/ /g, ''),
          n = all.length / bars,
          who = ROWS[k][5];
        [...all.slice(half * n, (half + 1) * n)].forEach((c, i) => {
          if (c === '.') return;
          const x = (i * 4) / n,
            push = G.sw ? G.sw[Math.round((x % 1) * 4)] : 0,
            t = d.t0 + (X.place(x) + push) * d.spb + this.lean('l' + who, (G.ms && G.ms[who]) || 0, 0.6);
          this.latinHit(k === 'shake' && i % 2 ? 'up' : k, t, (+c / 9) * (1 + gauss() * 0.04));
        });
      }
      if (cy === 'ride' && o.drums && !old)
        for (let i = 0; i < 8; i++) this.ride(d.t0 + X.place(i / 2) * d.spb + this.lean('ldrums', 0, 0.6), i % 2 ? 0.3 : 0.42);
    });
  };

  const filesOf = {}; // recording -> its sample file
  Object.keys(CT.RECORDED).forEach(f => Object.keys(CT.RECORDED[f].notes).forEach(inst => (filesOf[inst] = f)));
  const call = k =>
    function (t, v) {
      const S = this.style.oddDrums || {};
      if (this.midi('Drums') || this.plain) return false;
      if (S[k] && !extraOf(this.style.id, S[k])) this.latinHit(S[k], t, v); // the extras play their own part there (guests.js)
    };
  CT.addKit('latin', {
    files(o, id) {
      const G = CT.LATIN[id],
        rows = [G.rows, G.late, G.bar4, G.bar8].flatMap(r => Object.keys(r || {})).filter(k => !extraOf(id, k));
      return [...new Set(rows.map(k => filesOf[ROWS[k][0]]).concat(/ride|auto/.test(o.cymbal) ? 'drum-sticks' : []))];
    },
    level: () => 0.84,
    // odd meters use the shared groove (meters.js), so each style says which of its drums answer there
    calls: {
      kick: call('kick'),
      jazzKick: call('kick'),
      snare: call('snare'),
      hat: call('hat'),
      shaker: call('hat'),
      xstick: call('xstick'),
      ride(t, v) {
        return this.kitHit(t, 'flat', v, [-33, 20], -37.5);
      }
    },
    end(t) {
      if (this.midi('Drums')) return false;
      const G = CT.LATIN[this.style.id].rows;
      ['kick', 'surdo2', 'open', 'bhi', 'cha', 'shake'].forEach(
        k => G[k] && !extraOf(this.style.id, k) && this.latinHit(k, t, k === 'kick' ? 0.8 : 0.6)
      );
    }
  });

  // the rows of the style's own groove that belong to an extra
  const ownRows = (id, x) => {
    const G = CT.LATIN[id];
    return G ? [G.rows, G.late, G.bar4, G.bar8].flatMap(r => Object.keys(r || {})).filter(k => extraOf(id, k) === x) : [];
  };
  CT.latinOwns = (id, x) => ownRows(id, x).length > 0;
  // Sample files of an extra: its rows in the style's groove, or the ones a guest plays (guests.js)
  CT.percFiles = (id, x) => {
    if (x === 'organ' || x === 'vinyl') return [];
    if (id === 'afro' && x !== 'shaker') return ['perc'];
    if (x === 'tamb') return ['drum-tamb'];
    const own = ownRows(id, x);
    return [...new Set((own.length ? own : CT.guestRows(x)).map(k => filesOf[ROWS[k][0]]))];
  };
})();
