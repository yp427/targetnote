// The chord loops of the landing drills, from one chord up to four.
(function () {
  const { mod, pick } = CT.util;
  const { QUAL } = CT;

  const ROMAN = { I: 0, ii: 2, iii: 4, IV: 5, V: 7, vi: 9, bVII: 10, bVI: 8, bIII: 3, i: 0, iv: 5, iiO: 2 };

  const ROLE_NAME = {
    I: 'I',
    ii: 'ii',
    iii: 'iii',
    IV: 'IV',
    V: 'V',
    vi: 'vi',
    bVII: '♭VII',
    bVI: '♭VI',
    bIII: '♭III',
    i: 'i',
    iv: 'iv',
    iiO: 'iiø'
  };

  // quality pools per role and richness (0 simple, 1 mid, 2 rich)
  const POOLS = {
    I: [['maj7'], ['maj7', 'maj9', '69'], ['maj9', '69', 'maj13', 'maj7#11']],
    IV: [['maj7'], ['maj7', 'maj9', '69'], ['maj9', '69', 'maj7#11', 'maj13']],
    ii: [['m7'], ['m7', 'm9'], ['m9', 'm11', 'm7']],
    iii: [['m7'], ['m7', 'm9'], ['m9', 'm11']],
    vi: [['m7'], ['m7', 'm9'], ['m9', 'm11', 'm7']],
    V: [['7'], ['7', '9', '7sus4'], ['13', '9', '7sus4', '7b9']],
    bVII: [['7'], ['9', '7'], ['9', '13', '7']],
    bVI: [['maj7'], ['maj7', 'maj9'], ['maj9', 'maj7#11']],
    bIII: [['maj7'], ['maj7', 'maj9'], ['maj9', '69']],
    i: [['m7'], ['m7', 'm9', 'm6'], ['m9', 'mmaj7', 'm6', 'm11']],
    iv: [['m7'], ['m7', 'm9'], ['m9', 'm11']],
    iiO: [['m7b5'], ['m7b5', 'm9b5'], ['m9b5', 'm7b5']]
  };

  const POOLS_MINOR_V = [['7b9'], ['7b9', '7', '7b13'], ['7b9', '7alt', '7b13']];

  const SHARP_NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];

  const FLAT_NAMES = ['C', 'Db', 'D', 'Eb', 'E', 'F', 'Gb', 'G', 'Ab', 'A', 'Bb', 'B'];

  let sharpKey = false; // set per loop from the key signature

  function chordName(root, q) {
    return (sharpKey ? SHARP_NAMES : FLAT_NAMES)[mod(root, 12)] + QUAL[q].sfx;
  }

  function mkChord(keyPC, role, q, bars, land) {
    const root = mod(keyPC + ROMAN[role], 12),
      Q = QUAL[q];
    return {
      root,
      q,
      third: Q.third,
      fifth: Q.fifth,
      bars,
      land: !!land,
      role,
      roman: ROLE_NAME[role] + (q.startsWith('m') && role === role.toLowerCase() ? '' : ''),
      name: chordName(root, q)
    };
  }

  function qualityFor(role, minorKey, richness, variety, sess, mustLand) {
    let pools = minorKey && role === 'V' ? POOLS_MINOR_V : POOLS[role];
    let r = Math.max(0, Math.min(2, richness));
    if (variety >= 2) r = Math.min(2, r + 1);
    let pool = pools[r].slice();
    if (mustLand) {
      const f = pool.filter(x => QUAL[x].land);
      pool = f.length ? f : ['7'];
    }
    if (variety === 0) {
      sess.fixed = sess.fixed || {};
      const key = role + (mustLand ? 'L' : '');
      if (!sess.fixed[key]) sess.fixed[key] = pick(pool);
      return sess.fixed[key];
    }
    return pick(pool);
  }

  // Progression ladder. rung 1: one chord, 2: I-IV, 3: ii-V-I, 4: four chords
  const FOUR_MAJOR = [
    ['I', 'vi', 'ii', 'V'],
    ['I', 'V', 'vi', 'IV'],
    ['I', 'bVII', 'bVI', 'V']
  ];

  const FOUR_MINOR = [
    ['i', 'bVI', 'iv', 'V'],
    ['i', 'bIII', 'bVII', 'bVI'],
    ['i', 'bVII', 'bVI', 'V']
  ];

  const RUNG_NAME = { 1: 'One chord', 2: 'I–IV', 3: 'ii–V–I', 4: 'Four chords' };

  function buildLoop(o) {
    const minor = o.quality === 'minor',
      rich = o.richness == null ? 1 : o.richness,
      v = o.variety == null ? 1 : o.variety;
    const sess = o.sess || {};
    const key = o.key;
    let spec;
    sharpKey = minor ? [7, 2, 9, 4, 11].indexOf(mod(key + 3, 12)) >= 0 : [7, 2, 9, 4, 11, 6].indexOf(mod(key, 12)) >= 0;
    const Q = (role, land) => qualityFor(role, minor, rich, v, sess, land);
    if (o.rung === 1) {
      const role = minor ? 'i' : 'I',
        b = o.loopBars || 4;
      spec = [mkChord(key, role, Q(role, true), b, true)];
    } else if (o.rung === 2) {
      const a = minor ? 'i' : 'I',
        b = minor ? 'iv' : 'IV';
      spec = [mkChord(key, a, Q(a, true), 2, true), mkChord(key, b, Q(b, true), 2, true)];
    } else if (o.rung === 3) {
      if (minor)
        spec = [
          mkChord(key, 'iiO', Q('iiO', false), 1, false),
          mkChord(key, 'V', Q('V', false), 1, false),
          mkChord(key, 'i', Q('i', true), 2, true)
        ];
      else
        spec = [
          mkChord(key, 'ii', Q('ii', false), 1, false),
          mkChord(key, 'V', Q('V', false), 1, false),
          mkChord(key, 'I', Q('I', true), 2, true)
        ];
    } else {
      const set = minor ? FOUR_MINOR : FOUR_MAJOR;
      const idx = o.progIdx == null ? Math.floor(Math.random() * set.length) : o.progIdx % set.length;
      const be = o.barsEach || 1;
      spec = set[idx].map(role => mkChord(key, role, Q(role, true), be, true));
    }
    const bars = spec.reduce((a, c) => a + c.bars, 0);
    return { chords: spec, bars, rung: o.rung, key, quality: o.quality, label: spec.map(c => c.name).join('  ') };
  }

  Object.assign(CT, { chordName, RUNG_NAME, buildLoop });
})();
