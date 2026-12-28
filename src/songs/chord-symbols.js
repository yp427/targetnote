// Chord symbols and keys in lead sheets: reading, spelling, transposing and showing them.
// Chart spelling: - minor, ^ major 7, o diminished, h half-diminished, + augmented.
(function () {
  const { mod } = CT.util;

  const NAT = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };

  const FLAT = ['C', 'Db', 'D', 'Eb', 'E', 'F', 'Gb', 'G', 'Ab', 'A', 'Bb', 'B'];

  const SHARP = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];

  const pcOf = s => {
    if (!s || !(s[0] in NAT)) return null;
    let p = NAT[s[0]];
    if (s[1] === 'b') p--;
    else if (s[1] === '#') p++;
    return mod(p, 12);
  };

  // Accepts chart spelling (C-7, C^7, Ch7, Co7, C7b9, C-^7, Bb/D) and common spelling (Cm7, Cmaj7, Cdim, Cø, CΔ7).
  function normQual(q) {
    return q
      .replace(/maj|Maj|MA|Δ|M(?=\d|$)/g, '^')
      .replace(/min|mi|m(?!a)/g, '-')
      .replace(/ø/g, 'h')
      .replace(/dim|°/g, 'o')
      .replace(/aug/g, '+')
      .replace(/−|–/g, '-');
  }

  // Band voicing family for a chart quality. The band has voicings for each key in CT.QUAL.
  function bandQual(q) {
    if (/^-\^/.test(q)) return 'mmaj7';
    if (/^h9/.test(q)) return 'm9b5';
    if (/^h/.test(q) || /^-7?b5/.test(q)) return 'm7b5';
    if (/^o/.test(q)) return 'dim7';
    if (/^-/.test(q)) {
      if (/^-6/.test(q)) return 'm6';
      if (/^-11/.test(q)) return 'm11';
      if (/^-9/.test(q)) return 'm9';
      if (/^-7/.test(q)) return 'm7';
      return 'm';
    }
    if (/^\^/.test(q)) {
      if (/#11/.test(q)) return 'maj7#11';
      if (/^\^13/.test(q)) return 'maj13';
      if (/^\^9/.test(q)) return 'maj9';
      return 'maj7';
    }
    if (/sus/.test(q)) return /7|9|11|13/.test(q) ? '7sus4' : 'sus4';
    if (/^\+(?!7)/.test(q) || q === '+') return 'aug';
    if (/alt|#9|7b9#|7#5b9|b9b13/.test(q)) return '7alt';
    if (/^(7|9|13)?.*b9/.test(q)) return '7b9';
    if (/b13|#5|\+7|7\+/.test(q)) return '7b13';
    if (/^13/.test(q)) return '13';
    if (/^9|^7.*9/.test(q)) return '9';
    if (/^(7|11)/.test(q)) return '7';
    if (/^69|^6\/9/.test(q)) return '69';
    if (/^6/.test(q)) return '6';
    if (/^(2|add)/.test(q)) return 'add9';
    return 'maj';
  }

  // chord tones: semitones above the root of the 3rd, 5th and 7th (null when the chord has none)
  function tonesOf(q) {
    let third = 4,
      fifth = 7,
      seventh = null;
    if (/^-/.test(q) || /^h/.test(q) || /^o/.test(q)) third = 3;
    if (/sus/.test(q)) third = null;
    if (/^h/.test(q) || /^o/.test(q) || /b5/.test(q)) fifth = 6;
    if (/^\+|#5|b13|alt|\+7|7\+/.test(q)) fifth = 8;
    if (/^o7/.test(q)) seventh = 9;
    else if (/\^/.test(q)) seventh = 11;
    else if (/7|9|11|13|^h|alt/.test(q)) seventh = 10;
    return { third, fifth, seventh };
  }

  function parseChord(raw) {
    const m = /^([A-GW][b#]?)([^/(]*)(?:\/([A-G][b#]?))?(?:\((.*)\))?$/.exec(String(raw).trim());
    if (!m) return null;
    const q = normQual(m[2] || '');
    const root = m[1] === 'W' ? null : pcOf(m[1]),
      bass = m[3] ? pcOf(m[3]) : null;
    const t = tonesOf(q);
    return {
      raw: m[1] + q + (m[3] ? '/' + m[3] : ''),
      rootName: m[1],
      q,
      root: root == null ? bass : root,
      bass,
      bassName: m[3] || null,
      alt: m[4] || null,
      third: t.third,
      fifth: t.fifth,
      seventh: t.seventh,
      band: bandQual(q)
    };
  }

  // Display parts: root letter, accidental, quality (superscript) and bass. ^ is shown as Δ, - as −, h as ø, o as °.
  const ACC = { b: '♭', '#': '♯' };

  function prettyQual(q) {
    return q
      .replace(/\^/g, 'Δ')
      .replace(/-/g, 'm')
      .replace(/h/g, 'ø')
      .replace(/o/g, '°')
      .replace(/b(?=\d)/g, '♭')
      .replace(/#/g, '♯')
      .replace(/^Δ$/, 'Δ');
  }

  function chordParts(c) {
    if (!c) return null;
    const rn = c.rootName === 'W' ? '' : c.rootName;
    return {
      root: rn[0] || '',
      acc: ACC[rn[1]] || '',
      qual: prettyQual(c.q),
      bass: c.bassName ? c.bassName[0] + (ACC[c.bassName[1]] || '') : ''
    };
  }

  function chordText(c) {
    if (!c) return 'N.C.';
    const p = chordParts(c);
    return p.root + p.acc + p.qual + (p.bass ? '/' + p.bass : '');
  }

  function spellPC(pc, flats) {
    return (flats ? FLAT : SHARP)[mod(pc, 12)];
  }

  const FLAT_KEYS = new Set([5, 10, 3, 8, 1, 6]); // F Bb Eb Ab Db Gb (major); minor keys use their relative major

  function keyInfo(key) {
    const minor = /-$|m$/.test(key || ''),
      pc = pcOf(key || 'C');
    return { pc: pc == null ? 0 : pc, minor };
  }

  function flatsFor(pc, minor) {
    const rel = minor ? mod(pc + 3, 12) : pc;
    return FLAT_KEYS.has(rel) || rel === 5;
  }

  function keyName(pc, minor) {
    return spellPC(pc, flatsFor(pc, minor)) + (minor ? '-' : '');
  }

  function transposeRaw(raw, semis, flats) {
    if (!semis) return raw;
    return raw.replace(/(^|\/)([A-G][b#]?)/g, (all, pre, n) => pre + spellPC(pcOf(n) + semis, flats));
  }

  CT.songs = { pcOf, parseChord, prettyQual, chordParts, chordText, spellPC, keyInfo, flatsFor, keyName, transposeRaw };
})();
