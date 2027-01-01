// Who can play in each style: the five rows of the band options (drums, bass, keys, guitar, extras), the sounds each row
// offers and what is on at the start. A style with two guitars has a second guitar row (`two`) in place of the keys.
(function () {
  const SOUNDS = {
    drums: { real: 'Real drums', midi: 'MIDI drums' },
    bass: { upright: 'Upright bass', ebass: 'Electric bass', synth: 'Synth bass', midi: 'MIDI bass' },
    keys: { piano: 'Grand piano', rhodes: 'Rhodes', clav: 'Clavinet', midi: 'MIDI keys' },
    guitar: {
      archtop: 'Archtop',
      clean: 'Clean electric',
      strat: 'Strat',
      crunch: 'Crunch electric',
      driven: 'Driven electric',
      nylon: 'Nylon',
      steel: 'Steel string',
      midi: 'MIDI guitar'
    }
  };
  SOUNDS.two = SOUNDS.guitar;
  const EXTRAS = {
    organ: 'B3 organ',
    tamb: 'Tambourine',
    shaker: 'Shaker',
    congas: 'Congas',
    bongos: 'Bongos',
    cowbell: 'Cowbell',
    clave: 'Clave',
    guiro: 'Guiro',
    agogo: 'Agogo',
    tamborim: 'Tamborim',
    cuica: 'Cuica',
    timbales: 'Timbales',
    bell: 'Bell',
    vinyl: 'Vinyl',
    surdo: 'Surdo'
  };
  const KEYS = { P: 'piano', R: 'rhodes', L: 'clav' },
    GUITARS = { a: 'archtop', c: 'clean', s: 'strat', r: 'crunch', d: 'driven', n: 'nylon', t: 'steel' },
    BASSES = { u: 'upright', e: 'ebass', y: 'synth' },
    ADD = {
      o: 'organ',
      t: 'tamb',
      s: 'shaker',
      c: 'congas',
      b: 'bongos',
      w: 'cowbell',
      v: 'clave',
      g: 'guiro',
      a: 'agogo',
      m: 'tamborim',
      q: 'cuica',
      l: 'timbales',
      i: 'bell',
      y: 'vinyl',
      u: 'surdo'
    };
  // keys | guitar | bass | extras. The first sound is the style's own. '-' in front: off until it is tapped. '+': a second
  // guitar instead of keys. Extras in capitals are on at the start.
  const LINES = {
    jazz: 'PR|-an|ue|otc',
    ballad: 'PR|-an|ue|ob',
    waltz: 'PR|-ant|ue|o',
    modern: 'PR|-acs|ue|osc',
    gypsy: '+tna|tna|u|',
    afro: 'PR|-acn|ue|ICs',
    lofi: 'RP|-anc|yue|Yso',
    rnb: 'RP|csn|ey|so',
    neosoul: 'RPL|-csna|eyu|otsc',
    soul: '-PR|csr|eu|OTc',
    gospel: 'PR|-csa|eu|OT',
    funk: 'LRP|sc|ey|otcw',
    shuffle: 'PR|rsa|eu|ot',
    slowblues: 'PR|-rsa|eu|O',
    road: '+drst|drst|e|otw',
    rock: '-PR|sctd|ey|Ots',
    punk: '+drs|drs|e|to',
    bossa: 'PR|na|ue|Scu',
    samba: '-PR|nt|ue|SMAQ',
    son: 'PR|-nt|ue|VBSW',
    chacha: 'PR|-nca|ue|WGLs',
    bolero: 'PR|na|ue|BSv',
    cumbia: '-PR|-cns|eu|OGWs',
    reggaeton: 'RP|-nc|ye|SLC',
    long: 'RP|||O',
    click: '|||'
  };
  const LINEUP = {};
  for (const id in LINES) {
    const [k, g, b, x] = LINES[id].split('|'),
      S = CT.STYLES[id],
      row = (t, map) => {
        const sounds = [...t.replace(/^[-+]/, '')].map(c => map[c]);
        return sounds.length ? { sounds: sounds.concat(id === 'lofi' && map !== GUITARS ? [] : 'midi'), on: t[0] !== '-' } : null; // Lo-fi's own bass and Rhodes are the synthesized ones
      };
    LINEUP[id] = {
      drums: S.noDrums ? null : { sounds: id === 'lofi' ? ['midi'] : id === 'click' ? ['real'] : ['real', 'midi'], on: true },
      bass: row(b, BASSES),
      keys: k[0] === '+' ? null : row(k, KEYS),
      two: k[0] === '+' ? row(k, GUITARS) : null,
      guitar: row(g, GUITARS),
      extras: [...x].map(c => ({ id: ADD[c.toLowerCase()], on: c !== c.toLowerCase() }))
    };
  }
  // the rows of a style, top to bottom
  const rowsOf = id => ['drums', 'bass', LINEUP[id].two ? 'two' : 'keys', 'guitar', 'extras'];
  // option names: sKeys (sound), vKeys (volume), bKeys (how busy)
  const opt = (kind, row) => kind + row[0].toUpperCase() + row.slice(1);
  const extraOn = (o, x) => !!o.extras && !!o['x_' + x];
  // is a row of these options playing?
  const rowOn = (o, id, row) => (row === 'extras' ? LINEUP[id].extras.some(x => extraOn(o, x.id)) : !!LINEUP[id][row] && !!o[row]);

  // the recordings behind each sound (names in audio/recorded-notes.js)
  const FILES = {
    upright: 'bass',
    ebass: 'ebass',
    piano: 'piano',
    rhodes: 'rhodes',
    archtop: 'archtop',
    clean: 'archtop',
    crunch: 'archtop',
    strat: 'strat',
    driven: 'driven',
    nylon: 'nylon',
    steel: 'steel'
  };
  // the recordings a style needs with its current options
  function recordedFor(id) {
    if (!LINEUP[id]) return [];
    const o = CT.styleOpts(id),
      need = ['bass', 'keys', 'two', 'guitar'].filter(r => rowOn(o, id, r)).map(r => FILES[o[opt('s', r)]]),
      extras = LINEUP[id].extras.filter(x => extraOn(o, x.id)).flatMap(x => CT.percFiles(id, x.id));
    return [...new Set(need.concat(CT.kitFiles(id), extras))].filter(Boolean);
  }

  Object.assign(CT, { SOUNDS, EXTRAS, LINEUP, rowsOf, rowOpt: opt, rowOn, extraOn, recordedFor });
})();
