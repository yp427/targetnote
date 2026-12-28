// Chord qualities, the tones each one holds, and the voicings the keys and guitar play.
(function () {
  // seventh (or sixth) above the root for a quality
  // (triads from lead sheets: major-type take the 6th, diminished the double-flat 7th)
  const sevOf = q =>
    q === 'maj' || q === '6' || q === 'add9' || q === 'aug' || q === 'sus4' || q === 'dim7'
      ? 9
      : q.startsWith('maj') || q === 'mmaj7'
        ? 11
        : q === '69' || q === 'm6'
          ? 9
          : 10;

  // Yash (2026-12-16): play chords as written. A voicing holds only the tones its symbol names (Gm7 never
  // sounds as Gm9); a 9th, 11th or 13th appears only when the chart writes it. Keep it that way.
  const D = {
    R: 0,
    b9: 13,
    9: 14,
    '#9': 15,
    b3: 3,
    3: 4,
    4: 5,
    11: 17,
    '#11': 18,
    b5: 6,
    5: 7,
    '#5': 8,
    b13: 20,
    13: 21,
    6: 9,
    b7: 10,
    7: 11
  };

  const TRIAD = { maj: 1, m: 1, sus4: 1, aug: 1, add9: 1 };

  // the chord symbol names a 9th (so a 9th on top is as written)
  const hasNinth = q => !!(QUAL[q] && QUAL[q].v.some(f => f.indexOf('9') >= 0 || f.indexOf('9+') >= 0));

  function parseDeg(s) {
    let plus = 0;
    if (s.endsWith('+')) {
      plus = 12;
      s = s.slice(0, -1);
    }
    return D[s] + plus;
  }

  // third/fifth are the chord tones the exercises target
  const QUAL = {
    maj7: {
      sfx: 'maj7',
      third: 4,
      fifth: 7,
      land: true,
      v: [
        ['3', '5', '7', 'R+'],
        ['7', 'R+', '3+', '5+'],
        ['R', '7', '3+', '5+']
      ]
    },
    maj9: {
      sfx: 'maj9',
      third: 4,
      fifth: 7,
      land: true,
      v: [
        ['3', '5', '7', '9'],
        ['7', '9', '3+', '5+'],
        ['3', '7', '9', '5+']
      ]
    },
    69: {
      sfx: '6/9',
      third: 4,
      fifth: 7,
      land: true,
      v: [
        ['3', '6', '9', '5+'],
        ['6', '9', '3+', '5+'],
        ['3', '5', '6', '9']
      ]
    },
    maj13: {
      sfx: 'maj13',
      third: 4,
      fifth: 7,
      land: true,
      v: [
        ['3', '7', '9', '13'],
        ['7', '9', '13', '3+']
      ]
    },
    'maj7#11': {
      sfx: 'maj7♯11',
      third: 4,
      fifth: 7,
      land: true,
      v: [
        ['3', '7', '9', '#11'],
        ['7', '9', '#11', '3+']
      ]
    },
    m7: {
      sfx: 'm7',
      third: 3,
      fifth: 7,
      land: true,
      v: [
        ['b3', '5', 'b7', 'R+'],
        ['b7', 'R+', 'b3+', '5+'],
        ['R', 'b7', 'b3+', '5+']
      ]
    },
    m9: {
      sfx: 'm9',
      third: 3,
      fifth: 7,
      land: true,
      v: [
        ['b3', '5', 'b7', '9'],
        ['b7', '9', 'b3+', '5+']
      ]
    },
    m11: {
      sfx: 'm11',
      third: 3,
      fifth: 7,
      land: true,
      v: [
        ['b3', 'b7', '9', '11'],
        ['b7', '9', '11', 'b3+']
      ]
    },
    m6: {
      sfx: 'm6',
      third: 3,
      fifth: 7,
      land: true,
      v: [
        ['b3', '5', '6', 'R+'],
        ['6', 'R+', 'b3+', '5+']
      ]
    },
    mmaj7: {
      sfx: 'm(maj7)',
      third: 3,
      fifth: 7,
      land: true,
      v: [
        ['b3', '5', '7', 'R+'],
        ['7', 'R+', 'b3+', '5+']
      ]
    },
    7: {
      sfx: '7',
      third: 4,
      fifth: 7,
      land: true,
      v: [
        ['3', 'b7', 'R+', '5+'],
        ['b7', 'R+', '3+', '5+'],
        ['3', '5', 'b7', 'R+']
      ]
    },
    9: {
      sfx: '9',
      third: 4,
      fifth: 7,
      land: true,
      v: [
        ['3', '5', 'b7', '9'],
        ['b7', '9', '3+', '5+']
      ]
    },
    13: {
      sfx: '13',
      third: 4,
      fifth: 7,
      land: true,
      v: [
        ['3', 'b7', '9', '13'],
        ['b7', '9', '13', '3+']
      ]
    },
    '7sus4': {
      sfx: '7sus4',
      third: 5,
      fifth: 7,
      land: false,
      v: [
        ['b7', 'R+', '4+', '5+'],
        ['5', 'b7', 'R+', '4+']
      ]
    },
    '7b9': {
      sfx: '7♭9',
      third: 4,
      fifth: 7,
      land: true,
      v: [
        ['3', '5', 'b7', 'b9'],
        ['b7', 'b9', '3+', '5+']
      ]
    },
    '7alt': {
      sfx: '7alt',
      third: 4,
      fifth: 8,
      land: false,
      v: [
        ['3', 'b7', '#9', 'b13'],
        ['b7', '#9', '3+', 'b13']
      ]
    },
    '7b13': {
      sfx: '7♭13',
      third: 4,
      fifth: 8,
      land: false,
      v: [
        ['3', 'b7', 'R+', 'b13'],
        ['b7', 'R+', '3+', 'b13']
      ]
    },
    m7b5: {
      sfx: 'm7♭5',
      third: 3,
      fifth: 6,
      land: false,
      v: [
        ['R', 'b5', 'b7', 'b3+'],
        ['b3', 'b5', 'b7', 'R+']
      ]
    },
    m9b5: {
      sfx: 'm9♭5',
      third: 3,
      fifth: 6,
      land: false,
      v: [
        ['b3', 'b5', 'b7', '9'],
        ['b7', '9', 'b3+', 'b5+']
      ]
    }
  };

  function voicing(chord, prev, formIdx) {
    const Q = QUAL[chord.q];
    const forms = Q.v;
    const cands = [];
    forms.forEach((f, fi) => {
      if (formIdx != null && fi !== formIdx % forms.length) return;
      const offs = f.map(parseDeg).sort((a, b) => a - b);
      for (let base = 40; base <= 70; base += 12) {
        const lowestPC = chord.root + offs[0];
        let m = lowestPC;
        while (m < base) m += 12;
        while (m >= base + 12) m -= 12;
        const shift = m - lowestPC;
        const notes = offs.map(o => chord.root + o + shift).sort((a, b) => a - b);
        cands.push({ notes, fi });
      }
    });
    let best = null,
      bc = 1e9;
    for (const c of cands) {
      const avg = c.notes.reduce((a, b) => a + b, 0) / c.notes.length;
      let cost = Math.abs(avg - 60) * 0.6;
      if (c.notes[0] < 47) cost += 20;
      if (prev) {
        const n = Math.min(prev.length, c.notes.length);
        for (let i = 0; i < n; i++) cost += Math.abs(c.notes[i] - prev[i]);
        cost += Math.abs(c.notes[c.notes.length - 1] - prev[prev.length - 1]) * 0.5;
      }
      cost += Math.random() * 1.5;
      if (cost < bc) {
        bc = cost;
        best = c;
      }
    }
    return best ? best.notes : [chord.root + 48];
  }

  Object.assign(CT, { sevOf, TRIAD, hasNinth, QUAL, voicing });
})();
