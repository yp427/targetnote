// The small CAGED shape diagram under the chord and shape chips.
(function () {
  const { esc, SVGNS, INLAYS } = CT.ui;

  // A small horizontal neck for the current position: low E at the bottom, each shape's R/3/5 in its
  // colour, joined string to string, roots as rings. Two shapes blend into each other where they meet.
  const SHAPECOL = { C: 'var(--shC)', A: 'var(--shA)', G: 'var(--shG)', E: 'var(--shE)', D: 'var(--shD)' };

  // The chord voicing that gives each shape its name: one note per string, frets relative to the root on the
  // shape's anchor string (from the open C, A, G, E and D chords). 3rds sit a fret lower on minor chords.
  const VOICING = {
    C: [
      [0, -3, '3'],
      [1, 0, 'R'],
      [2, -1, '3'],
      [3, -3, '5'],
      [4, -2, 'R'],
      [5, -3, '3']
    ],
    A: [
      [0, 0, '5'],
      [1, 0, 'R'],
      [2, 2, '5'],
      [3, 2, 'R'],
      [4, 2, '3'],
      [5, 0, '5']
    ],
    G: [
      [0, 0, 'R'],
      [1, -1, '3'],
      [2, -3, '5'],
      [3, -3, 'R'],
      [4, -3, '3'],
      [5, 0, 'R']
    ],
    E: [
      [0, 0, 'R'],
      [1, 2, '5'],
      [2, 2, 'R'],
      [3, 1, '3'],
      [4, 0, '5'],
      [5, 0, 'R']
    ],
    D: [
      [2, 0, 'R'],
      [3, 2, '5'],
      [4, 3, 'R'],
      [5, 2, '3']
    ]
  };

  let cagedN = 0;

  function cagedDiagram(pl, o) {
    o = o || {};
    const parts = (pl.parts || []).slice().sort((a, b) => a.lo - b.lo);
    if (!parts.length) return '';
    const lo = Math.max(
        0,
        Math.min.apply(
          null,
          parts.map(p => p.lo)
        )
      ),
      hi = Math.max.apply(
        null,
        parts.map(p => p.hi)
      );
    const c0 = Math.max(1, lo),
      cols = hi - c0 + 1,
      open = lo === 0;
    // o.wide: a length of neck this many units wide, with the strings and frets running on past both ends
    const cell = o.wide ? Math.max(30, Math.min(58, (o.wide - 60) / (cols + (open ? 0.55 : 0)))) : 30,
      sp = 12,
      left = 12 + (open ? cell * 0.55 : 0),
      top = 11,
      bot = top + 5 * sp,
      W = left + cols * cell + 12,
      H = bot + 23;
    const xb = f => left + (f - c0 + 1) * cell,
      xf = f => (f === 0 ? left - cell * 0.42 : xb(f) - cell / 2),
      ys = s => top + (5 - s) * sp;
    const id = 'cg' + ++cagedN,
      x0 = xb(c0 - 1),
      x1 = xb(hi);
    const ctr = p => (p.lo + p.hi) / 2;
    // background: each shape's colour over its window; across an overlap (or the boundary) one fades into the next
    const stops = [],
      at = (x, col, a) =>
        stops.push(`<stop offset="${Math.max(0, Math.min(1, (x - x0) / (x1 - x0))).toFixed(3)}" stop-color="${col}" stop-opacity="${a}"/>`);
    const A = 0.17,
      fade = cell * 0.45;
    at(x0, SHAPECOL[parts[0].shape], 0);
    at(x0 + fade, SHAPECOL[parts[0].shape], A);
    for (let i = 1; i < parts.length; i++) {
      const a = parts[i - 1],
        b = parts[i];
      let bx0 = xb(Math.max(c0, b.lo) - 1),
        bx1 = xb(a.hi);
      if (bx1 - bx0 < cell) {
        const m = (bx0 + bx1) / 2;
        bx0 = m - cell * 0.6;
        bx1 = m + cell * 0.6;
      }
      at(bx0, SHAPECOL[a.shape], A);
      at(bx1, SHAPECOL[b.shape], A);
    }
    const last = SHAPECOL[parts[parts.length - 1].shape];
    at(x1 - fade, last, A);
    at(x1, last, 0);
    let g = `<defs><linearGradient id="${id}" gradientUnits="userSpaceOnUse" x1="${x0}" x2="${x1}" y1="0" y2="0">${stops.join('')}</linearGradient></defs>`;
    g += `<rect x="${x0}" y="${top - 7}" width="${x1 - x0}" height="${bot - top + 14}" fill="url(#${id})"/>`;
    for (let f = c0; f <= hi; f++) {
      if (!INLAYS[f]) continue;
      const offs = INLAYS[f] === 2 ? [-sp, sp] : [0];
      offs.forEach(d => {
        g += `<circle cx="${xb(f) - cell / 2}" cy="${top + 2.5 * sp + d}" r="2.6" fill="var(--sv-cinlay)"/>`;
      });
    }
    for (let f = c0 - 1; f <= hi; f++) {
      const nut = f === 0;
      g += `<line x1="${xb(f)}" x2="${xb(f)}" y1="${top - (nut ? 2 : 0)}" y2="${bot + (nut ? 2 : 0)}" stroke="${nut ? 'var(--sv-slash)' : 'var(--sv-cfret)'}" stroke-width="${nut ? 3 : 1.2}"/>`;
    }
    if (o.wide)
      for (let i = 1; i < 20; i++)
        [x1 + i * cell, ...(open ? [] : [x0 - i * cell])].forEach(x => {
          g += `<line x1="${x}" x2="${x}" y1="${top}" y2="${bot}" stroke="var(--sv-cfret)" stroke-width="1.2"/>`;
        });
    for (let s = 0; s < 6; s++)
      g += `<line x1="${o.wide ? -900 : open ? left - cell * 0.75 : x0}" x2="${o.wide ? W + 900 : x1}" y1="${ys(s)}" y2="${ys(s)}" stroke="var(--sv-cstring)" stroke-width="${(1.5 - s * 0.12).toFixed(2)}"/>`;
    // each shape's chord voicing is joined string to string; a tone takes the colour of the voicing it belongs to,
    // otherwise of the shape whose window holds it (nearest centre where windows overlap)
    const tones = pl.tones || [],
      at2 = (s, f) => tones.find(t => t.s === s && t.f === f);
    const owner = new Map();
    if (!o.noVoicing)
      parts.forEach(p => {
        const pts = (VOICING[p.shape] || [])
          .map(([s, off, d]) => at2(s, p.r + off - (d === '3' && pl.q === 'minor' ? 1 : 0)))
          .filter(Boolean);
        pts.forEach(t => owner.set(t, p));
        if (pts.length > 1)
          g += `<polyline points="${pts.map(t => xf(t.f) + ',' + ys(t.s)).join(' ')}" fill="none" stroke="${SHAPECOL[p.shape]}" stroke-width="2.2" stroke-linejoin="round" stroke-linecap="round" stroke-opacity=".8"/>`;
      });
    const own = t => {
      if (owner.has(t)) return owner.get(t);
      const inn = parts.filter(p => t.f >= p.lo && t.f <= p.hi);
      const c = inn.length ? inn : parts;
      return c.reduce((b, p) => (Math.abs(ctr(p) - t.f) < Math.abs(ctr(b) - t.f) ? p : b), c[0]);
    };
    const byPart = parts.map(() => []);
    tones.forEach(t => byPart[parts.indexOf(own(t))].push(t));
    byPart.forEach((ts, i) => {
      const col = SHAPECOL[parts[i].shape];
      ts.forEach(t => {
        const x = xf(t.f),
          y = ys(t.s),
          lab = CT.degLabel(t.deg, pl.q);
        if (t.deg === 'R')
          g += `<circle cx="${x}" cy="${y}" r="5.6" fill="var(--sv-croot)" stroke="${col}" stroke-width="1.8"/><text x="${x}" y="${y + 2.6}" font-size="7.2" font-weight="800" text-anchor="middle" fill="${col}">R</text>`;
        else
          g += `<circle cx="${x}" cy="${y}" r="6.2" fill="${col}"/><text x="${x}" y="${y + 2.6}" font-size="${lab.length > 1 ? 6.4 : 7.4}" font-weight="800" text-anchor="middle" fill="var(--ink)">${esc(lab)}</text>`;
      });
    });
    // fret labels under each shape's root fret, as in the reference
    let lastX = -99;
    parts.forEach(p => {
      if (p.r == null || p.r < c0) return;
      const x = xb(p.r) - cell / 2;
      if (Math.abs(x - lastX) < cell * 1.2) return;
      lastX = x;
      g += `<text x="${x}" y="${bot + 17}" font-size="9" font-weight="700" text-anchor="middle" fill="${SHAPECOL[p.shape]}">${p.r}fr</text>`;
    });
    const scale = o.scale || 1.45;
    return `<svg class="caged" viewBox="0 0 ${W} ${H}" width="${Math.round(W * scale)}" height="${Math.round(H * scale)}" xmlns="${SVGNS}" role="img" aria-label="${esc(pl.shapeLabel)} diagram">${g}</svg>`;
  }

  Object.assign(CT.ui, { SHAPECOL, cagedDiagram });
})();
