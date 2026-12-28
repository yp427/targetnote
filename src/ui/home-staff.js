'use strict';
// Home screen Lead Sheets tile: treble staff with the first two bars of "Satin Doll"
// (Ellington/Strayhorn, C major, melody only). Notes checked against independent transcriptions (abc and LilyPond
// lead sheets). Glyph outlines from the Bravura font (SIL Open Font License),
// scaled so one staff space = 10 units. Drawn in currentColor so the tile's theme colour applies.
(function () {
  const G = {
    clef: 'M15 -16.6C15 -17.1 15 -17.1 15.3 -17.4C15.9 -18 16.8 -18.8 17.5 -19.6C20.9 -23.3 22.9 -28.1 22.9 -32.6C22.9 -36.1 21.9 -39.5 20.3 -41.9C19.7 -42.8 18.6 -43.9 18.2 -43.9C17.6 -43.9 16.4 -42.9 15.6 -42C12.6 -38.7 11.7 -33.7 11.7 -29.6C11.7 -27.2 12 -24.6 12.2 -23C12.3 -22.5 12.4 -22.4 11.9 -22C9.3 -19.9 6.6 -17.5 4.5 -14.9C1.7 -11.5 0 -7.8 0 -3.5C0 3.5 4.8 10.1 14.6 10.1C15.5 10.1 16.5 10 17.3 9.8C17.8 9.8 17.8 9.7 17.9 10.2C18.4 12.9 19 16.4 19 18.2C19 24.2 15 24.9 12.6 24.9C10.5 24.9 9.4 24.2 9.4 23.7C9.4 23.4 9.8 23.3 10.7 23C12 22.7 13.4 21.6 13.4 19.3C13.4 17.1 12 15.2 9.6 15.2C6.9 15.2 5.3 17.3 5.3 19.8C5.3 22.4 6.8 26.3 12.9 26.3C15.6 26.3 20.8 25.1 20.8 18.3C20.8 16 20 12.2 19.6 9.8C19.5 9.3 19.6 9.3 20.1 9.1C24.2 7.5 26.8 4.1 26.8 -0.4C26.8 -5.6 23.1 -10.1 17.2 -10.1C16.2 -10.1 16.2 -10.1 16 -10.8ZM18.8 -37.7C20.1 -37.7 21.2 -36.6 21.2 -34.4C21.2 -31.7 19.9 -29.1 16.8 -26C16.1 -25.4 15.2 -24.4 14.2 -23.6C14 -23.4 13.8 -23.4 13.7 -24C13.6 -25 13.5 -26.4 13.5 -27.6C13.5 -33.9 16.4 -37.7 18.8 -37.7ZM14.4 -10.5C14.6 -9.7 14.6 -9.8 13.8 -9.5C10.3 -8.3 8 -5.2 8 -1.8C8 1.8 9.9 4.4 12.6 5.3C13 5.4 13.4 5.6 13.7 5.6C14 5.6 14.2 5.4 14.2 5.1C14.2 4.8 13.9 4.7 13.6 4.6C11.9 3.9 10.7 2.2 10.7 0.3C10.7 -2 12.3 -3.7 14.7 -4.4C15.4 -4.5 15.4 -4.5 15.5 -4L17.5 7.9C17.6 8.3 17.6 8.3 17 8.4C16.3 8.6 15.5 8.6 14.7 8.6C7.7 8.6 3.2 4.8 3.2 -0.8C3.2 -3.2 3.6 -6.3 6.9 -10.1C9.3 -12.8 11.2 -14.2 13 -15.8C13.4 -16.1 13.5 -16 13.6 -15.6ZM17.2 -4.1C17.1 -4.6 17.2 -4.7 17.6 -4.7C20.9 -4.4 23.6 -1.7 23.6 1.8C23.6 4.4 22 6.4 19.8 7.5C19.3 7.8 19.2 7.8 19.2 7.3Z',
    flat: 'M0.5 6.8C0.6 7 0.7 7 0.8 7C1 7 1.1 6.9 1.1 6.9C2.3 6.2 3.2 5.2 4.2 4.5C7.8 2 9 -0.4 9 -2.3C9 -4.6 7.3 -6 5.4 -6.1C5.2 -6.1 4.9 -6.1 4.6 -6C4.2 -5.9 3.7 -5.7 3.2 -5.4C3 -5.2 2.6 -4.9 2.4 -4.9C2.3 -4.9 2.2 -4.9 2.2 -4.9C1.9 -5 1.7 -5.3 1.7 -5.6C1.8 -6.5 2 -16.1 2 -16.9C2 -17.3 1.6 -17.6 1.2 -17.6C0.7 -17.6 0 -17.2 0 -16.4C0 -16.4 0.2 6.4 0.5 6.8ZM1.9 3.2C1.9 3.2 1.8 0.8 1.8 -0.8C1.8 -1.4 1.8 -1.9 1.8 -2C2 -2.5 3 -3.4 3.6 -3.7C4 -3.9 4.3 -4 4.6 -4C5 -4 5.4 -3.8 5.6 -3.6C6 -3.1 6.3 -2.4 6.3 -1.7C6.3 -1 6.1 -0.1 5.6 0.7C5.1 1.7 3.9 3 2.7 3.7C2.6 3.8 2.4 3.8 2.3 3.8C2 3.8 1.9 3.4 1.9 3.2Z',
    natural:
      'M5.6 -7.2C5.6 -7.2 5.5 -7.2 5.5 -7.2C5.5 -7.2 2.9 -6.3 1.9 -6.3C1.6 -6.3 1.5 -6.3 1.5 -6.5V-13.2C1.5 -13.4 1.2 -13.6 1 -13.6H0.5C0.2 -13.6 0 -13.4 0 -13.2V7.4C0 7.7 0.1 7.8 0.3 7.8C0.4 7.8 0.4 7.8 0.5 7.8C0.5 7.8 0.6 7.8 0.6 7.7C1.2 7.5 3.4 6.5 4.6 6.5C5 6.5 5.2 6.6 5.2 7V12.9C5.2 13.2 5.4 13.4 5.7 13.4H6.2C6.5 13.4 6.7 13.2 6.7 12.9V-7.2C6.7 -7.4 6.6 -7.5 6.4 -7.5C6.4 -7.5 6.3 -7.5 6.2 -7.4ZM1.5 -1.6C1.5 -2.1 3.9 -3.2 4.9 -3.2C5.1 -3.2 5.2 -3.1 5.2 -3V1.2C5.2 1.9 3 2.8 2 2.8C1.7 2.8 1.5 2.7 1.5 2.6Z',
    rq: 'M3.1 1.5C3.8 2.3 4.3 3.1 4.8 3.9C4.9 4.1 5.1 4.4 5.1 4.5C5.1 4.5 5.1 4.6 5 4.6C5 4.8 4.8 4.8 4.6 4.8C4.4 4.8 4.1 4.8 4 4.7C3.8 4.7 3.5 4.6 3.3 4.6C1.6 4.6 0 6.3 0 8.4C0 10.4 1.8 12.4 4.7 14.6C5 14.9 5.4 15 5.7 15C6 15 6.3 14.9 6.3 14.8C6.4 14.6 6.4 14.6 6.4 14.5C6.4 14.1 6.1 13.8 5.8 13.5C5.2 13.5 4.8 12.4 4.7 12.1C4.6 11.8 4.6 11.4 4.6 11C4.6 9.8 5.2 8.4 6.4 8.2C6.6 8.1 6.8 8.1 7.1 8.1C8.2 8.1 9.6 8.6 10.2 8.8C10.2 8.8 10.3 8.8 10.3 8.8C10.4 8.9 10.5 8.9 10.6 8.9C10.7 8.9 10.8 8.8 10.8 8.7C10.8 8.2 9.8 6.9 9.3 6.4C7.8 4.6 6.6 3.1 6.6 0.9C6.6 0.7 6.6 0.5 6.6 0.4C6.8 -2 8.2 -3.9 9.2 -5.5C9.4 -5.7 9.4 -5.9 9.4 -6.1C9.4 -6.5 9.2 -6.9 9.2 -6.9C9.2 -6.9 3.3 -13.9 2.6 -14.6C2.4 -14.8 2.2 -14.9 1.9 -14.9C1.5 -14.9 1.1 -14.6 1.1 -14.1C1.1 -13.9 1.2 -13.7 1.3 -13.4C1.4 -13 3.7 -11 3.7 -8.1C3.7 -6.6 3.1 -4.9 1.3 -3C0.9 -2.6 0.8 -2.2 0.8 -1.8C0.8 -1.3 1.2 -0.9 1.2 -0.9Z',
    head: 'M3.9 5C7.4 5 11.8 1.7 11.8 -1.7C11.8 -3.7 10.2 -5 7.9 -5C3.5 -5 0 -1.8 0 1.7C0 3.8 1.7 5 3.9 5Z',
    flagU:
      'M9.5 31.6C9.5 31.6 10.6 27.8 10.6 24.7C10.6 19.7 8.5 15 6 11C3.9 7.8 2.2 4.4 1.6 0.5C1.5 -0.1 1.2 -0.4 0.8 -0.4C0.3 -0.4 0 -0.2 0 0.2V9.8C2.6 10.3 6.4 15.7 7.9 19.1C8.5 20.5 8.8 22.8 8.8 25.1C8.8 26.9 8.6 28.8 7.9 30.6C7.8 30.8 7.8 31 7.8 31.2C7.8 31.8 8.2 32.2 8.4 32.4C8.4 32.4 8.5 32.4 8.6 32.4C8.9 32.4 9.4 32.2 9.5 31.6Z',
    dot: 'M4 0C4 -1.1 3.1 -2 2 -2C0.9 -2 0 -1.1 0 0C0 1.1 0.9 2 2 2C3.1 2 4 1.1 4 0Z',
    r8: 'M5.4 -4.3C5.4 -5.8 4.2 -7 2.7 -7C1.2 -7 0 -5.8 0 -4.3C0 -3.4 0.5 -2.7 1.1 -2.2C1.4 -2 1.8 -1.8 2.2 -1.7C2.5 -1.6 2.9 -1.6 3.2 -1.6C3.8 -1.6 4.4 -1.7 4.8 -1.8C5.4 -2 5.7 -2.2 6.2 -2.4C6.3 -2.5 6.4 -2.5 6.4 -2.5C6.6 -2.5 6.6 -2.3 6.6 -2.1C6.6 -2 6.6 -1.8 6.6 -1.7C6.5 -1.1 3.6 6.9 2.9 9.5C2.9 10 3.8 10 4 10C4.5 10 5 10 5.4 9.6C5.6 9.6 9.5 -4.5 9.5 -4.5C9.6 -5.2 9.8 -5.8 9.9 -6C9.9 -6.4 9.5 -6.6 9.4 -6.7C9.3 -6.7 9.2 -6.7 9 -6.5C8.7 -6.3 6.7 -3.9 5.4 -3.9Z'
  };
  // Events: {r:1} quarter rest; {q:note, dot:1} dotted quarter; {e:note} single flagged eighth;
  // {b:[notes], d:8|16} beamed group. A note is [letter, octave, accidental shown: 'n' natural or ''].
  const BARS = [
    [
      {
        b: [
          ['A', 4, ''],
          ['G', 4, ''],
          ['A', 4, ''],
          ['G', 4, '']
        ],
        d: 8
      },
      { e: ['G', 4, ''], tie: 1 },
      { q: ['A', 4, ''], dot: 1 }
    ],
    [{ r: 8 }, { q: ['A', 4, ''], dot: 1 }, { e: ['G', 4, ''] }, { q: ['A', 4, ''], dot: 1 }]
  ];
  const KEY = []; // C major
  const LET = 'CDEFGAB',
    TOP = 22,
    SP = 10,
    NW = 11.8,
    STEM = 33,
    BEAM = 4.6,
    BGAP = 3.4;
  const pos = (l, o) => o * 7 + LET.indexOf(l) - 30; // 0 = bottom line (E4)
  const yOf = p => TOP + ((8 - p) * SP) / 2;
  const f1 = v => v.toFixed(1);
  const use = (k, x, y) => `<path d="${G[k]}" transform="translate(${f1(x)} ${f1(y)})"/>`;
  const ledgers = (p, nx) => {
    let o = '';
    for (let q = -2; q >= p; q -= 2) o += `<path d="M${f1(nx - 3.5)} ${yOf(q)}h${NW + 7}" class="hsl"/>`;
    for (let q = 10; q <= p; q += 2) o += `<path d="M${f1(nx - 3.5)} ${yOf(q)}h${NW + 7}" class="hsl"/>`;
    return o;
  };
  let memo = null;
  function svg() {
    if (memo) return memo;
    let s = use('clef', 2, yOf(2)),
      x = 36,
      last = null;
    KEY.forEach(([l, o], i) => {
      s += use('flat', x + i * 8.5, yOf(pos(l, o)));
    });
    x += KEY.length * 8.5 + 10;
    // one note with its own stem (up when below the middle line); returns the stem x and end y
    const head = (n, nx) => {
      const p = pos(n[0], n[1]),
        y = yOf(p);
      last = { x: nx, y };
      let o = ledgers(p, nx);
      if (n[2]) o += use(n[2] === 'n' ? 'natural' : 'flat', nx - 10.5, y);
      return o + use('head', nx, y);
    };
    const single = (n, kind) => {
      if (n[2]) x += 8;
      const p = pos(n[0], n[1]),
        y = yOf(p),
        up = p < 4,
        sx = up ? x + NW - 0.6 : x + 0.6;
      const ey = up ? Math.min(y - STEM, yOf(4)) : Math.max(y + STEM, yOf(4));
      let o = head(n, x) + `<path d="M${f1(sx)} ${f1(y + (up ? -1.5 : 1.5))}V${f1(ey)}" class="hst"/>`;
      if (kind === 'dot') o += use('dot', x + NW + 3, yOf(p % 2 === 0 ? p + 1 : p));
      if (kind === 'flag') o += use('flagU', sx - 0.6, ey);
      x += kind === 'dot' ? 32 : kind === 'flag' ? 22 : 24;
      return o;
    };
    const group = (notes, d) => {
      const gap = d === 16 ? 12.5 : 15,
        xs = [],
        ps = notes.map(n => pos(n[0], n[1]));
      notes.forEach(n => {
        if (n[2]) x += 8;
        xs.push(x);
        x += gap;
      });
      x += 4;
      const up = ps.reduce((a, b) => a + b, 0) / ps.length < 4;
      const sx = xs.map(v => (up ? v + NW - 0.6 : v + 0.6)),
        hy = ps.map(yOf);
      let slope = (hy[hy.length - 1] - hy[0]) / (sx[sx.length - 1] - sx[0]);
      slope = Math.max(-0.14, Math.min(0.14, slope));
      let b0 = up
        ? Math.min(...hy.map((y, i) => y - STEM - slope * (sx[i] - sx[0])))
        : Math.max(...hy.map((y, i) => y + STEM - slope * (sx[i] - sx[0])));
      const by = xx => b0 + slope * (xx - sx[0]);
      let o = '';
      notes.forEach((n, i) => {
        o += head(n, xs[i]) + `<path d="M${f1(sx[i])} ${f1(hy[i] + (up ? -1.5 : 1.5))}V${f1(by(sx[i]))}" class="hst"/>`;
      });
      const a = sx[0] - 0.6,
        b = sx[sx.length - 1] + 0.6,
        t = up ? BEAM : -BEAM;
      for (let k = 0; k < (d === 16 ? 2 : 1); k++) {
        const off = k * (BEAM + BGAP) * (up ? 1 : -1);
        o += `<path d="M${f1(a)} ${f1(by(sx[0]) + off)}L${f1(b)} ${f1(by(sx[sx.length - 1]) + off)}l0 ${t}L${f1(a)} ${f1(by(sx[0]) + off + t)}z"/>`;
      }
      return o;
    };
    BARS.forEach(bar => {
      x += 6;
      bar.forEach(ev => {
        if (ev.r === 8) {
          s += use('r8', x + 2, yOf(4));
          x += 16;
        } else if (ev.r) {
          s += use('rq', x + 2, yOf(4));
          x += 20;
        } else if (ev.q) s += single(ev.q, ev.dot ? 'dot' : '');
        else if (ev.e) {
          const from = last;
          s += single(ev.e, 'flag');
          if (ev.tie && from) {
            const x1 = from.x + NW * 0.7,
              x2 = last.x + NW * 0.3,
              ty = from.y + 6.5,
              mx = (x1 + x2) / 2;
            s += `<path d="M${f1(x1)} ${f1(ty)}Q${f1(mx)} ${f1(ty + 6)} ${f1(x2)} ${f1(ty)}Q${f1(mx)} ${f1(ty + 4)} ${f1(x1)} ${f1(ty)}z"/>`;
          }
        } else s += group(ev.b, ev.d);
      });
      x += 2;
      s += `<path d="M${f1(x)} ${yOf(8)}V${yOf(0)}" class="hsb"/>`;
    });
    const W = Math.ceil(x + 1);
    let lines = '';
    for (let p = 0; p <= 8; p += 2) lines += `M0 ${yOf(p)}H${W}`;
    memo = `<svg class="hstaff" viewBox="0 0 ${W} 92" aria-hidden="true" fill="currentColor"><path d="${lines}" class="hsl"/>${s}</svg>`;
    return memo;
  }
  CT.homeStaff = svg;
})();
