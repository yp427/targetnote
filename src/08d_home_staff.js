'use strict';
// Home screen Lead Sheets tile: treble staff with the first four bars of Charlie Parker's "Donna Lee"
// (Ab major, melody only). Notes checked against four independent transcriptions (Real Book style
// lead sheets in abc and LilyPond). Glyph outlines from the Bravura font (SIL Open Font License),
// scaled so one staff space = 10 units. Drawn in currentColor so the tile's theme colour applies.
(function () {
  const G = {"clef": "M15 -16.6C15 -17.1 15 -17.1 15.3 -17.4C15.9 -18 16.8 -18.8 17.5 -19.6C20.9 -23.3 22.9 -28.1 22.9 -32.6C22.9 -36.1 21.9 -39.5 20.3 -41.9C19.7 -42.8 18.6 -43.9 18.2 -43.9C17.6 -43.9 16.4 -42.9 15.6 -42C12.6 -38.7 11.7 -33.7 11.7 -29.6C11.7 -27.2 12 -24.6 12.2 -23C12.3 -22.5 12.4 -22.4 11.9 -22C9.3 -19.9 6.6 -17.5 4.5 -14.9C1.7 -11.5 0 -7.8 0 -3.5C0 3.5 4.8 10.1 14.6 10.1C15.5 10.1 16.5 10 17.3 9.8C17.8 9.8 17.8 9.7 17.9 10.2C18.4 12.9 19 16.4 19 18.2C19 24.2 15 24.9 12.6 24.9C10.5 24.9 9.4 24.2 9.4 23.7C9.4 23.4 9.8 23.3 10.7 23C12 22.7 13.4 21.6 13.4 19.3C13.4 17.1 12 15.2 9.6 15.2C6.9 15.2 5.3 17.3 5.3 19.8C5.3 22.4 6.8 26.3 12.9 26.3C15.6 26.3 20.8 25.1 20.8 18.3C20.8 16 20 12.2 19.6 9.8C19.5 9.3 19.6 9.3 20.1 9.1C24.2 7.5 26.8 4.1 26.8 -0.4C26.8 -5.6 23.1 -10.1 17.2 -10.1C16.2 -10.1 16.2 -10.1 16 -10.8ZM18.8 -37.7C20.1 -37.7 21.2 -36.6 21.2 -34.4C21.2 -31.7 19.9 -29.1 16.8 -26C16.1 -25.4 15.2 -24.4 14.2 -23.6C14 -23.4 13.8 -23.4 13.7 -24C13.6 -25 13.5 -26.4 13.5 -27.6C13.5 -33.9 16.4 -37.7 18.8 -37.7ZM14.4 -10.5C14.6 -9.7 14.6 -9.8 13.8 -9.5C10.3 -8.3 8 -5.2 8 -1.8C8 1.8 9.9 4.4 12.6 5.3C13 5.4 13.4 5.6 13.7 5.6C14 5.6 14.2 5.4 14.2 5.1C14.2 4.8 13.9 4.7 13.6 4.6C11.9 3.9 10.7 2.2 10.7 0.3C10.7 -2 12.3 -3.7 14.7 -4.4C15.4 -4.5 15.4 -4.5 15.5 -4L17.5 7.9C17.6 8.3 17.6 8.3 17 8.4C16.3 8.6 15.5 8.6 14.7 8.6C7.7 8.6 3.2 4.8 3.2 -0.8C3.2 -3.2 3.6 -6.3 6.9 -10.1C9.3 -12.8 11.2 -14.2 13 -15.8C13.4 -16.1 13.5 -16 13.6 -15.6ZM17.2 -4.1C17.1 -4.6 17.2 -4.7 17.6 -4.7C20.9 -4.4 23.6 -1.7 23.6 1.8C23.6 4.4 22 6.4 19.8 7.5C19.3 7.8 19.2 7.8 19.2 7.3Z", "flat": "M0.5 6.8C0.6 7 0.7 7 0.8 7C1 7 1.1 6.9 1.1 6.9C2.3 6.2 3.2 5.2 4.2 4.5C7.8 2 9 -0.4 9 -2.3C9 -4.6 7.3 -6 5.4 -6.1C5.2 -6.1 4.9 -6.1 4.6 -6C4.2 -5.9 3.7 -5.7 3.2 -5.4C3 -5.2 2.6 -4.9 2.4 -4.9C2.3 -4.9 2.2 -4.9 2.2 -4.9C1.9 -5 1.7 -5.3 1.7 -5.6C1.8 -6.5 2 -16.1 2 -16.9C2 -17.3 1.6 -17.6 1.2 -17.6C0.7 -17.6 0 -17.2 0 -16.4C0 -16.4 0.2 6.4 0.5 6.8ZM1.9 3.2C1.9 3.2 1.8 0.8 1.8 -0.8C1.8 -1.4 1.8 -1.9 1.8 -2C2 -2.5 3 -3.4 3.6 -3.7C4 -3.9 4.3 -4 4.6 -4C5 -4 5.4 -3.8 5.6 -3.6C6 -3.1 6.3 -2.4 6.3 -1.7C6.3 -1 6.1 -0.1 5.6 0.7C5.1 1.7 3.9 3 2.7 3.7C2.6 3.8 2.4 3.8 2.3 3.8C2 3.8 1.9 3.4 1.9 3.2Z", "natural": "M5.6 -7.2C5.6 -7.2 5.5 -7.2 5.5 -7.2C5.5 -7.2 2.9 -6.3 1.9 -6.3C1.6 -6.3 1.5 -6.3 1.5 -6.5V-13.2C1.5 -13.4 1.2 -13.6 1 -13.6H0.5C0.2 -13.6 0 -13.4 0 -13.2V7.4C0 7.7 0.1 7.8 0.3 7.8C0.4 7.8 0.4 7.8 0.5 7.8C0.5 7.8 0.6 7.8 0.6 7.7C1.2 7.5 3.4 6.5 4.6 6.5C5 6.5 5.2 6.6 5.2 7V12.9C5.2 13.2 5.4 13.4 5.7 13.4H6.2C6.5 13.4 6.7 13.2 6.7 12.9V-7.2C6.7 -7.4 6.6 -7.5 6.4 -7.5C6.4 -7.5 6.3 -7.5 6.2 -7.4ZM1.5 -1.6C1.5 -2.1 3.9 -3.2 4.9 -3.2C5.1 -3.2 5.2 -3.1 5.2 -3V1.2C5.2 1.9 3 2.8 2 2.8C1.7 2.8 1.5 2.7 1.5 2.6Z", "rh": "M11.3 -1V-4.6C11.3 -5.2 10.8 -5.7 10.2 -5.7H1C0.4 -5.7 0 -5.2 0 -4.6V-1C0 -0.4 0.4 0.1 1 0.1H10.2C10.8 0.1 11.3 -0.4 11.3 -1Z", "rq": "M3.1 1.5C3.8 2.3 4.3 3.1 4.8 3.9C4.9 4.1 5.1 4.4 5.1 4.5C5.1 4.5 5.1 4.6 5 4.6C5 4.8 4.8 4.8 4.6 4.8C4.4 4.8 4.1 4.8 4 4.7C3.8 4.7 3.5 4.6 3.3 4.6C1.6 4.6 0 6.3 0 8.4C0 10.4 1.8 12.4 4.7 14.6C5 14.9 5.4 15 5.7 15C6 15 6.3 14.9 6.3 14.8C6.4 14.6 6.4 14.6 6.4 14.5C6.4 14.1 6.1 13.8 5.8 13.5C5.2 13.5 4.8 12.4 4.7 12.1C4.6 11.8 4.6 11.4 4.6 11C4.6 9.8 5.2 8.4 6.4 8.2C6.6 8.1 6.8 8.1 7.1 8.1C8.2 8.1 9.6 8.6 10.2 8.8C10.2 8.8 10.3 8.8 10.3 8.8C10.4 8.9 10.5 8.9 10.6 8.9C10.7 8.9 10.8 8.8 10.8 8.7C10.8 8.2 9.8 6.9 9.3 6.4C7.8 4.6 6.6 3.1 6.6 0.9C6.6 0.7 6.6 0.5 6.6 0.4C6.8 -2 8.2 -3.9 9.2 -5.5C9.4 -5.7 9.4 -5.9 9.4 -6.1C9.4 -6.5 9.2 -6.9 9.2 -6.9C9.2 -6.9 3.3 -13.9 2.6 -14.6C2.4 -14.8 2.2 -14.9 1.9 -14.9C1.5 -14.9 1.1 -14.6 1.1 -14.1C1.1 -13.9 1.2 -13.7 1.3 -13.4C1.4 -13 3.7 -11 3.7 -8.1C3.7 -6.6 3.1 -4.9 1.3 -3C0.9 -2.6 0.8 -2.2 0.8 -1.8C0.8 -1.3 1.2 -0.9 1.2 -0.9Z", "head": "M3.9 5C7.4 5 11.8 1.7 11.8 -1.7C11.8 -3.7 10.2 -5 7.9 -5C3.5 -5 0 -1.8 0 1.7C0 3.8 1.7 5 3.9 5Z"};
  // Notes: [letter, octave, accidental shown ('b' flat, 'n' natural, '' none), eighths], or ['r', dur].
  // Triplet groups are marked with t:1 (three triplet eighths fill one beat).
  const BARS = [
    [['r', 4], { t: 1, n: [['G', 5, ''], ['A', 5, ''], ['G', 5, '']] }, [['F', 5, ''], ['E', 5, 'n']]],
    [[['E', 5, ''], ['D', 5, '']], [['C', 5, ''], ['B', 4, '']], [['A', 4, 'n'], ['C', 4, '']], [['E', 4, ''], ['F', 4, '']]],
    [{ t: 1, n: [['G', 4, 'b'], ['A', 4, ''], ['G', 4, '']] }, [['F', 4, ''], ['E', 4, '']], [['D', 4, 'n'], ['F', 4, '']], [['A', 4, ''], ['C', 5, '']]],
    [[['G', 4, ''], ['F', 4, '']], ['r', 2], ['r', 2], [['E', 4, 'n'], ['D', 4, 'n']]]
  ];
  const LET = 'CDEFGAB', TOP = 26, SP = 10;
  const pos = (l, o) => o * 7 + LET.indexOf(l) - 30;     // 0 = bottom line (E4)
  const yOf = p => TOP + (8 - p) * SP / 2;
  const use = (k, x, y) => `<path d="${G[k]}" transform="translate(${x.toFixed(1)} ${y.toFixed(1)})"/>`;
  let memo = null;
  function svg() {
    if (memo) return memo;
    let s = '', x = 0;
    const NW = 11.8, STEM = 31, BEAM = 4.6, GAP = 14.5;
    s += use('clef', 2, yOf(2));
    x = 38;
    [['B', 4], ['E', 5], ['A', 4], ['D', 5]].forEach(([l, o], i) => { s += use('flat', x + i * 9, yOf(pos(l, o))); });
    x += 4 * 9 + 10;
    const ledgers = (p, nx) => {
      let o = '';
      for (let q = -2; q >= p; q -= 2) o += `<path d="M${(nx - 3.5).toFixed(1)} ${yOf(q)}h${NW + 7}" class="hsl"/>`;
      for (let q = 10; q <= p; q += 2) o += `<path d="M${(nx - 3.5).toFixed(1)} ${yOf(q)}h${NW + 7}" class="hsl"/>`;
      return o;
    };
    const group = (notes, trip) => {
      const xs = [], ps = notes.map(n => pos(n[0], n[1]));
      notes.forEach(n => { if (n[2]) x += 8; xs.push(x); x += GAP; });
      x += 3;
      const up = ps.reduce((a, b) => a + b, 0) / ps.length < 4;
      const sx = xs.map(v => up ? v + NW - 0.6 : v + 0.6);
      const hy = ps.map(yOf);
      // straight beam with a gentle slope, then pushed clear so every stem is at least STEM long
      let slope = (hy[hy.length - 1] - hy[0]) / (sx[sx.length - 1] - sx[0]);
      slope = Math.max(-0.12, Math.min(0.12, slope));
      let b0 = up ? Math.min(...hy.map((y, i) => y - STEM - slope * (sx[i] - sx[0])))
                  : Math.max(...hy.map((y, i) => y + STEM - slope * (sx[i] - sx[0])));
      // keep the beam near the staff for notes far outside it
      const mid = yOf(4);
      if (up && b0 + slope * 0 > mid) b0 = Math.min(b0, mid);
      if (!up && b0 < mid) b0 = Math.max(b0, mid);
      const by = xx => b0 + slope * (xx - sx[0]);
      let o = '';
      notes.forEach((n, i) => {
        o += ledgers(ps[i], xs[i]);
        if (n[2]) o += use(n[2] === 'b' ? 'flat' : 'natural', xs[i] - 10.5, hy[i]);
        o += use('head', xs[i], hy[i]);
        o += `<path d="M${sx[i].toFixed(1)} ${(hy[i] + (up ? -1.5 : 1.5)).toFixed(1)}V${by(sx[i]).toFixed(1)}" class="hst"/>`;
      });
      const a = sx[0] - 0.6, b = sx[sx.length - 1] + 0.6, d = up ? BEAM : -BEAM;
      o += `<path d="M${a.toFixed(1)} ${by(sx[0]).toFixed(1)}L${b.toFixed(1)} ${by(sx[sx.length - 1]).toFixed(1)}l0 ${d}L${a.toFixed(1)} ${(by(sx[0]) + d).toFixed(1)}z"/>`;
      if (trip) {
        const cx = (a + b) / 2, cy = by((sx[0] + sx[sx.length - 1]) / 2) + (up ? -5 : 14);
        o += `<text x="${cx.toFixed(1)}" y="${cy.toFixed(1)}" class="hs3">3</text>`;
      }
      return o;
    };
    BARS.forEach((bar, bi) => {
      x += 6;
      bar.forEach(ev => {
        if (ev.t) s += group(ev.n, true);
        else if (ev[0] === 'r') {
          if (ev[1] === 4) { s += use('rh', x + 8, yOf(4)); x += 2 * GAP + 6; }
          else { s += use('rq', x + 2, yOf(4)); x += GAP + 2; }
        } else s += group(ev, false);
      });
      x += 4;
      s += `<path d="M${x.toFixed(1)} ${yOf(8)}V${yOf(0)}" class="hsb"/>`;
    });
    const W = Math.ceil(x + 1);
    let lines = '';
    for (let p = 0; p <= 8; p += 2) lines += `M0 ${yOf(p)}H${W}`;
    memo = `<svg class="hstaff" viewBox="0 4 ${W} 88" aria-hidden="true" fill="currentColor"><path d="${lines}" class="hsl"/>${s}</svg>`;
    return memo;
  }
  CT.homeStaff = svg;
})();
