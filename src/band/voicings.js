// Two-hand piano voicings and guitar grips for the jazz styles, chosen as a line: each chord is picked by where
// its top note should go next. Chords hold only the tones their symbol names (Yash, 2026-12-16).
// J is the band's jazz state: J.top is the last top note.
(function () {
  const { mod } = CT.util;
  const DEG = { R: 0, b9: 1, 9: 2, '#9': 3, b3: 3, 3: 4, 4: 5, 11: 5, '#11': 6, b5: 6, 5: 7, '#5': 8, b13: 8, 13: 9, 6: 9, b7: 10, 7: 11 };
  const uniq = a => [...new Set(a)];
  const up = (pc, from) => from + mod(pc - from, 12);
  const Q = c => CT.QUAL[c.q];
  const pcsOf = c => uniq(Q(c).v[0].map(d => mod(c.root + DEG[d.replace('+', '')], 12)));
  const allPcs = c => uniq(pcsOf(c).concat([c.root, mod(c.root + Q(c).fifth, 12)])); // everything the symbol names

  const MAJ = [0, 2, 4, 5, 7, 9, 11],
    DOM = [0, 2, 4, 5, 7, 9, 10],
    HALF = [0, 2, 3, 5, 6, 8, 10],
    MEL = [0, 2, 3, 5, 7, 9, 11];
  const SCALES = {
    maj: MAJ,
    6: MAJ,
    69: MAJ,
    add9: MAJ,
    aug: [0, 2, 4, 6, 8, 9, 11],
    'maj7#11': [0, 2, 4, 6, 7, 9, 11],
    '7b9': [0, 1, 4, 5, 7, 8, 10],
    '7alt': [0, 1, 3, 4, 6, 8, 10],
    '7b13': [0, 2, 4, 5, 7, 8, 10],
    m7b5: HALF,
    m9b5: HALF,
    dim7: [0, 2, 3, 5, 6, 8, 9, 11],
    m6: MEL,
    mmaj7: MEL
  };
  const scaleOf = c => SCALES[c.q] || (/^maj/.test(c.q) ? MAJ : /^m/.test(c.q) ? [0, 2, 3, 5, 7, 9, 10] : DOM);

  // every close-position stack of these pitch classes with its bottom note from lo to hi
  function closed(P, lo, hi) {
    const out = [];
    for (let b = lo; b <= hi; b++)
      if (P.includes(mod(b, 12))) {
        const v = [b];
        while (v.length < P.length) v.push(Math.min(...P.filter(p => !v.some(x => mod(x, 12) === p)).map(p => up(p, v[v.length - 1] + 1))));
        out.push(v);
      }
    return out;
  }
  const best = (list, tgt) =>
    list
      .map(v => [
        Math.abs(v[v.length - 1] - tgt) +
          (v[v.length - 1] - v[v.length - 2] === 1 ? 6 : 0) +
          (v[0] < 48 ? (48 - v[0]) * 1.5 : 0) +
          Math.random() * 0.6,
        v
      ])
      .sort((a, b) => a[0] - b[0])[0][1];
  const sevenOf = (c, P) => {
    const s = P.find(p => [9, 10, 11].includes(mod(p - c.root, 12)));
    return s == null ? P[P.length - 1] : s;
  };

  // type: A close position, d drop two, g shell plus a top note, u light upper notes, q stacked fourths, o an octave,
  // b Garland's block chord (B its lighter form), s left hand shell, r right hand over a held shell
  function pianoVoicing(J, c, type, dir) {
    // the top moves by step where it can and turns round at the edges of the comping register
    let tgt = J.top + dir * (2 + (Math.random() < 0.3 ? 1 : 0));
    if (tgt > 73) tgt = J.top - 2;
    if (tgt < 60) tgt = J.top + 3;
    const third = mod(c.root + Q(c).third, 12),
      fifth = mod(c.root + Q(c).fifth, 12),
      P = pcsOf(c),
      shell = () => best(closed(uniq([third, sevenOf(c, P)]), 48, 58), 58),
      tops = () =>
        P.map(p => [up(p, 58), up(p, 58) + 12])
          .flat()
          .filter(m => m > 58)
          .sort((x, y) => Math.abs(x - tgt) - Math.abs(y - tgt))[0];
    let v;
    if (type === 's') return shell();
    if (type === 'r') {
      // the colours the shell leaves out, with the third on top or inside
      const sh = shell().map(m => mod(m, 12)),
        R = uniq(P.filter(p => !sh.includes(p)).concat([third]));
      v = best(closed(R.length > 2 ? R : uniq(R.concat([fifth])), 60, 70), tgt);
    } else if (type === 'g') v = shell().concat([tops()]);
    else if (type === 'u') v = best(closed(P, 49, 63), tgt).slice(1);
    else if (type === 'd') {
      v = best(closed(P, 52, 65), tgt).slice();
      v[v.length - 2] -= 12;
      v.sort((x, y) => x - y);
    } else if (type === 'b' || type === 'B') {
      // left hand in the middle, right hand an octave with a chord tone inside. The tune really moves: the next
      // chord tone up or down, turning back an octave at the edges
      const near = P.map(p => [up(p, 48), up(p, 60), up(p, 72)])
          .flat()
          .sort((x, y) => x - y),
        t = !dir ? tops() : (dir > 0 ? near.find(m => m > J.top) : near.reverse().find(m => m < J.top)) || J.top,
        hi = t > 71 ? t - 12 : t < 59 ? t + 12 : t,
        inner = P.map(p => up(p, hi + 4)).filter(m => m < hi + 9)[0];
      J.top = hi;
      return uniq(
        (type === 'B' ? shell().filter(m => m < hi) : best(closed(P, 45, 54), hi - 4)).concat([hi], inner ? [inner] : [], [hi + 12])
      );
    } else if (type === 'q') {
      const A = allPcs(c),
        L = [];
      const go = st => {
        if (st.length === 4) return L.push(st);
        const l = st[st.length - 1];
        for (const iv of [5, 4, 6, 3]) if (A.includes(mod(l + iv, 12)) && !st.some(x => mod(x - l - iv, 12) === 0)) go(st.concat([l + iv]));
      };
      for (let s = 48; s <= 58; s++) if (A.includes(mod(s, 12))) go([s]);
      const cost = x => x.slice(1).reduce((s, y, i) => s + Math.abs(y - x[i] - 5) * 1.3, 0) + Math.abs(x[3] - tgt);
      v = L.length ? L.sort((x, y) => cost(x) - cost(y))[0] : best(closed(P, 52, 64), tgt);
    } else if (type === 'o') {
      const t = tops();
      J.top = t;
      return t > 66 ? [t - 12, t] : [t, t + 12];
    } else v = best(closed(P, 48, 63), tgt);
    J.top = v[v.length - 1];
    return v;
  }

  // Archtop: three or four notes on the middle strings, close together or with the second voice dropped
  function archtopGrip(J, c, light, dir) {
    let tgt = J.top + dir * 2;
    if (tgt > 74) tgt = 71;
    if (tgt < 62) tgt = 65;
    const P = pcsOf(c),
      list = closed(P, 51, 62);
    closed(P, 57, 66).forEach(v => {
      const d = v.slice();
      d[d.length - 2] -= 12;
      d.sort((x, y) => x - y);
      if (d[0] >= 50 && d[d.length - 1] <= 76) list.push(d);
    });
    let v = best(
      list.filter(x => x[x.length - 1] <= 76),
      tgt
    );
    J.top = v[v.length - 1];
    return lowGrip(c, v, light);
  }
  // The same grip an octave down, where close notes turn to mud. The third, the seventh and the top note stay. A
  // fourth note goes if it crowds a neighbour, or if the chord should be light.
  function lowGrip(c, v, light) {
    const keep = [mod(c.root + Q(c).third, 12), sevenOf(c, pcsOf(c))],
      g = uniq(v.map(m => (m - 12 < 40 ? m : m - 12))).sort((x, y) => x - y), // the low E string is 40
      top = v[v.length - 1] - 12,
      room = i => Math.min(i ? g[i] - g[i - 1] : 99, i < g.length - 1 ? g[i + 1] - g[i] : 99),
      spare = g.map((m, i) => i).filter(i => g[i] !== top && !keep.includes(mod(g[i], 12)));
    const i = spare.sort((x, y) => room(x) - room(y))[0];
    if (g.length > 3 && i != null && (light || room(i) < 4)) g.splice(i, 1);
    return g;
  }

  // Gypsy grips, as [string, note]: found on the neck so that a hand can hold them. The first guitar has the root
  // on a low string; the second plays higher up, so the two never double each other.
  const OPEN = { 6: 40, 5: 45, 4: 50, 3: 55, 2: 59, 1: 64 };
  const SHAPES = [
    [
      [6, 4, 3, 2],
      [5, 4, 3, 2]
    ],
    [
      [5, 4, 3, 2],
      [4, 3, 2, 1]
    ]
  ];
  const grips = {};
  function gypsyGrip(c, second) {
    const id = c.root + c.q + (second ? 2 : 1);
    if (grips[id]) return grips[id];
    const P = allPcs(c),
      third = mod(c.root + Q(c).third, 12),
      must = uniq([third, sevenOf(c, pcsOf(c))]);
    let win = null,
      cost = 1e9;
    SHAPES[second ? 1 : 0].forEach(strings => {
      for (let pos = second ? 4 : 0; pos <= (second ? 10 : 9); pos++) {
        // every way to put chord tones under four frets
        (function go(i, g) {
          if (i === strings.length) {
            const pcs = g.map(x => mod(x[1], 12)),
              frets = g.map(x => x[1] - OPEN[x[0]]),
              top = g[g.length - 1][1];
            let k =
              must.filter(p => !pcs.includes(p)).length * 20 + (g.length - uniq(pcs).length) * 3 + Math.max(...frets) - Math.min(...frets);
            if (g.some((x, n) => n && x[1] <= g[n - 1][1])) k += 30;
            k += second ? Math.abs(top - 68) * 0.8 : pos * 0.7;
            if (k < cost) {
              cost = k;
              win = g;
            }
            return;
          }
          for (let f = pos; f < pos + 4; f++) {
            const m = OPEN[strings[i]] + f,
              pc = mod(m, 12);
            if (P.includes(pc) && (i || second || pc === c.root)) go(i + 1, g.concat([[strings[i], m]]));
          }
        })(0, []);
      }
    });
    return (grips[id] = win || [[5, 45 + mod(c.root - 45, 12)]]);
  }

  Object.assign(CT, { pcsOf, scaleOf, pianoVoicing, archtopGrip, gypsyGrip });
})();
