// Plays each row of the band options on the sound chosen for it. The parts are written for a style's own instruments; the
// methods here send them to another one: a mixer channel for it (soundBus) and the calls that play it.
(function () {
  const P = CT.Band.prototype;
  // guitar sounds -> the way stage-guitar.js plays them
  const KIND = {
    archtop: 'archtop',
    clean: 'clean',
    strat: 'strat',
    crunch: 'crunch',
    driven: 'heavy',
    nylon: 'nylon',
    steel: 'steel'
  };
  const INST = { archtop: 'sge', clean: 'sge', crunch: 'sge', strat: 'strat', driven: 'dg', nylon: 'nylon', steel: 'steel' };
  // a channel for a sound the style has none for: [kind in stage-mix.js, its settings]
  const CHANNEL = {
    rhodes: ['rhodes', 0.125, 2, 0.24, 0.2],
    clav: ['clav', 0.066],
    organ: ['organ', 0.08],
    archtop: ['archtop', 0.32],
    clean: ['clean', 0.1, 0, 0.2],
    strat: ['clean', 0.1, 0, 0.2],
    crunch: ['crunch', 0.13, 0, 1.6],
    driven: ['heavy', 0.036, 0, 13],
    nylon: ['nylon', 0.2],
    steel: ['steel', 0.2],
    ebass: ['ebass'],
    synth: ['synth', 0.07],
    perc: ['perc']
  };
  // dB that bring a sound to the loudness of the style's own on its row, and the guests under it, measured with
  // test/balance-sounds.js. beside/: the guitar next to the piano, in the styles that comp on one of them
  const TRIM = {
    waltz: {
      'bass/ebass': 2.5,
      'keys/rhodes': -1,
      'guitar/nylon': 10,
      'guitar/steel': 5.5,
      'extras/organ': -1,
      'beside/archtop': -11,
      'beside/nylon': -4,
      'beside/steel': -8
    },
    jazz: {
      'bass/ebass': 3.5,
      'keys/rhodes': -1,
      'guitar/nylon': 9,
      'extras/organ': 1,
      'extras/tamb': 1,
      'extras/congas': -11.5,
      'beside/archtop': -10.5,
      'beside/nylon': -4.5
    },
    ballad: {
      'bass/ebass': 1.5,
      'keys/rhodes': -2,
      'guitar/nylon': 5,
      'extras/organ': 2.5,
      'extras/bongos': -2,
      'beside/archtop': -5.5,
      'beside/nylon': -1
    },
    modern: {
      'bass/ebass': 1,
      'guitar/clean': 8,
      'guitar/strat': 8,
      'extras/organ': 2,
      'extras/shaker': -2,
      'extras/congas': -9,
      'beside/archtop': -8,
      'beside/clean': -3.5,
      'beside/strat': -3.5
    },
    gypsy: { 'two/nylon': 8, 'two/archtop': 1.5, 'guitar/nylon': 4.5, 'guitar/archtop': 9.5 },
    lofi: {
      'bass/upright': 5.5,
      'bass/ebass': 8,
      'keys/piano': 6.5,
      'guitar/nylon': 3.5,
      'guitar/clean': 2.5,
      'extras/shaker': 3,
      'extras/organ': 8.5,
      'beside/archtop': -2,
      'beside/nylon': 7.5,
      'beside/clean': 5.5
    },
    afro: {
      'bass/ebass': 2.5,
      'guitar/clean': 8.5,
      'guitar/nylon': 9,
      'extras/shaker': -4,
      'beside/archtop': -6,
      'beside/clean': -1,
      'beside/nylon': -1
    },
    rnb: { 'bass/synth': 1.5, 'keys/piano': 1.5, 'guitar/nylon': 3.5, 'extras/shaker': -7, 'extras/organ': 2.5 },
    neosoul: {
      'bass/synth': 3.5,
      'bass/upright': -3.5,
      'keys/piano': -1,
      'keys/clav': -4,
      'guitar/clean': -3.5,
      'guitar/strat': -3,
      'guitar/nylon': -1.5,
      'guitar/archtop': -9.5,
      'extras/tamb': -4.5,
      'extras/shaker': -10.5,
      'extras/congas': -17
    },
    soul: { 'bass/upright': -4.5, 'keys/piano': -1, 'keys/rhodes': -2, 'guitar/strat': 1.5, 'guitar/crunch': -4.5, 'extras/congas': -12 },
    gospel: { 'bass/upright': -4.5, 'keys/rhodes': -6, 'guitar/clean': -1, 'guitar/strat': -1, 'guitar/archtop': -6 },
    funk: {
      'bass/synth': 4.5,
      'keys/rhodes': 3,
      'keys/piano': 1,
      'extras/organ': 4.5,
      'extras/tamb': 1.5,
      'extras/congas': -11,
      'extras/cowbell': -3
    },
    shuffle: { 'bass/upright': -5.5, 'keys/rhodes': -4, 'guitar/strat': 4, 'guitar/archtop': -2, 'extras/organ': 5, 'extras/tamb': 3 },
    slowblues: { 'bass/upright': -4.5, 'keys/rhodes': -7, 'guitar/crunch': -9, 'guitar/strat': -4.5, 'guitar/archtop': -9 },
    road: {
      'two/crunch': -2,
      'two/strat': 1.5,
      'two/steel': -2.5,
      'guitar/crunch': 1,
      'guitar/strat': 4,
      'guitar/steel': 4,
      'extras/organ': 7.5,
      'extras/tamb': 4.5
    },
    punk: { 'two/crunch': -4.5, 'guitar/crunch': -4, 'extras/tamb': 4, 'extras/organ': 6.5 },
    rock: {
      'bass/synth': 2,
      'keys/piano': -2,
      'keys/rhodes': -2,
      'guitar/clean': -2,
      'guitar/steel': -1.5,
      'guitar/driven': -6.5,
      'extras/shaker': -4.5
    },
    bossa: { 'keys/rhodes': -5, 'guitar/archtop': -7, 'extras/congas': -9.5, 'extras/surdo': -11 },
    samba: { 'bass/ebass': 1, 'guitar/steel': -3.5 },
    son: { 'bass/ebass': 1, 'keys/rhodes': -4.5, 'guitar/nylon': -4.5, 'guitar/steel': -9.5 },
    bolero: { 'bass/ebass': 1.5, 'keys/rhodes': -1.5, 'guitar/archtop': -8, 'extras/clave': -4 },
    chacha: {
      'bass/ebass': 1.5,
      'keys/rhodes': -1.5,
      'guitar/nylon': -2,
      'guitar/clean': -3.5,
      'guitar/archtop': -8.5,
      'extras/shaker': -3.5
    },
    reggaeton: { 'bass/ebass': -2.5, 'keys/piano': 5.5, 'guitar/nylon': -3, 'guitar/clean': -6 },
    cumbia: { 'bass/upright': -2.5, 'keys/piano': 3.5, 'guitar/clean': -2, 'guitar/nylon': -1, 'guitar/strat': -2.5, 'extras/shaker': -2.5 }
  };
  const own = (style, row) => (((CT.LINEUP[style.id] || {})[row] || {}).sounds || [])[0];

  Object.assign(P, {
    // the sound a row plays now. MIDI plays the part as the style's own sound would.
    soundOf(row) {
      const s = this.opts[CT.rowOpt('s', row)];
      return !s || s === 'midi' ? own(this.style, row) : s;
    },
    ownSound(row) {
      return this.soundOf(row) === own(this.style, row);
    },
    // which row a channel belongs to
    rowOfBus(name) {
      const p = (this.style.players || []).find(p => (p.bus || p.kind) === name);
      if (p) return p.row === 'organ' ? 'extras' : p.row;
      if (name === 'g1') return this.style.id === 'gypsy' ? 'two' : 'guitar';
      return { bass: 'bass', ebass: 'bass', synth: 'bass', piano: 'keys', g2: 'guitar', kit: 'drums' }[name] || name.split('/')[0];
    },
    // the mixer channel a row's sound goes through, opened the first time it plays
    soundBus(row, sound) {
      if (!this.rb) this.openRecorded(this.cfg);
      const B = this.rb,
        st = this.style,
        player = (st.players || []).find(p => (p.row === 'organ' ? 'extras' : p.row) === row);
      let name = { piano: 'piano', upright: 'bass' }[sound];
      if (!name && player && (sound === own(st, row) || sound === player.kind)) name = player.bus || player.kind;
      if (!name && B[sound]) name = sound;
      if (!name && row === 'guitar' && sound === 'archtop' && B.g1) name = 'g1';
      if (!name || !B[name]) name = row + '/' + sound;
      if (!B[name]) {
        const [kind, ...set] = CHANNEL[sound];
        // a second guitar sits across from the first
        if (row === 'two' || row === 'guitar') set[1] = row === 'two' ? -0.55 : CT.LINEUP[st.id].two ? 0.55 : -0.25;
        B[name] = this.makeBus(kind, set);
        this.balance(name, true);
      }
      return B[name];
    },
    // how loud a channel plays: the Settings level, the row's slider, and what evens this sound out with the style's own
    balance(name, now) {
      const B = this.rb[name],
        L = this.cfg.levels,
        row = this.rowOfBus(name),
        organ = row === 'extras' && /organ/.test(name),
        kg = this.keysGain == null ? 1 : this.keysGain,
        base = row === 'bass' ? L.bass / 0.75 : row === 'drums' || (row === 'extras' && !organ) ? L.drums / 0.8 : (L.keys * kg) / 0.7,
        vol = this.opts[CT.rowOpt('v', row)],
        id = this.style.id,
        beside = row === 'guitar' && !this.style.stage && this.isGuest('guitar'),
        trim = row === 'extras' ? (organ ? trimDb(id, row, 'organ') : 0) : trimDb(id, beside ? 'beside' : row, this.soundOf(row)),
        v = base * (vol == null ? 1 : vol) * Math.pow(10, trim / 20);
      if (now) B.vol.gain.value = v;
      else B.vol.gain.setTargetAtTime(v, this.ctx.currentTime, 0.05);
    },

    // ---- keys: a chord on whichever keyboard is chosen, for the parts written for another
    playKeys(sound, t, notes, dur, v, o) {
      o = o || {};
      if (sound === 'piano') return this.pianoChord(t, notes, dur, v, { rel: o.rel, spread: o.spread || undefined });
      if (sound === 'rhodes') return this.epiano(t, notes, dur, v, { spread: o.spread > 0.011 ? o.spread : 0 });
      const low = notes.slice().sort((a, b) => a - b);
      low.slice(-4).forEach((m, i) => this.clav(t + i * 0.002, m, Math.min(dur, 1.2), Math.min(1, v * 1.15)));
    },

    // ---- guitar
    guitarKind(row) {
      return KIND[this.soundOf(row)];
    },
    guitarReady(row) {
      return this.midi('Guitar', row) || CT.hasRecorded(INST[this.soundOf(row)]);
    },
    // a chord given as notes only: neighbouring strings, highest note on the top one
    onStrings: notes => notes.map((m, i) => [notes.length - i + (notes.length < 4 && notes[notes.length - 1] < 62 ? 1 : 0), m])
  });
  const trimDb = (id, row, sound) => (TRIM[id] || {})[row + '/' + sound] || 0;
  Object.assign(CT, { TRIM, trimDb, guitarKinds: KIND });
})();
