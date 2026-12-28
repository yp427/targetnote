// The fretboard diagram for Screen drills.
(function () {
  const { esc, DEGCOL, SVGNS } = CT.ui;

  const DEGHEX = DEGCOL; // theme colours come from CSS variables (see style.css, light and dark)

  const STRING_NAMES = ['E', 'A', 'D', 'G', 'B', 'e'];

  const INLAYS = { 3: 1, 5: 1, 7: 1, 9: 1, 12: 2, 15: 1, 17: 1, 19: 1, 21: 1 };

  // o: {pl, orient:'v'|'h', dots:[{s,f,kind,deg,label}], interactive, fretNums}
  function boardSVG(o) {
    const pl = o.pl,
      lo = Math.max(1, pl.lo),
      hi = pl.hi,
      rows = hi - lo + 1;
    const vert = o.orient !== 'h';
    const dots = o.dots || [];
    let W, H, left, top, cell, sp, xOf, yOf;
    if (vert) {
      W = 340;
      left = 54;
      top = 56;
      const right = 24;
      sp = (W - left - right) / 5;
      cell = rows > 8 ? 44 : rows > 6 ? 52 : 64;
      H = top + rows * cell + 18;
      xOf = s => left + s * sp;
      yOf = f => top + (f - lo) * cell + cell / 2;
    } else {
      left = 50;
      top = 34;
      cell = rows > 8 ? 58 : 70;
      sp = 36;
      W = left + rows * cell + 20;
      H = top + 5 * sp + 30;
      xOf = f => left + (f - lo) * cell + cell / 2;
      yOf = s => top + (5 - s) * sp;
    }
    const P = (s, f) => (vert ? [xOf(s), yOf(f)] : [xOf(f), yOf(s)]);
    let g = '';
    g += `<rect x="1" y="1" width="${W - 2}" height="${H - 2}" rx="18" fill="var(--sv-board)" stroke="var(--sv-edge)"/>`;
    // frets
    for (let i = 0; i <= rows; i++) {
      const nut = i === 0 && lo <= 1;
      if (vert) {
        const y = top + i * cell;
        g += `<line x1="${left - 6}" x2="${left + 5 * sp + 6}" y1="${y}" y2="${y}" stroke="${nut ? 'var(--sv-nut)' : 'var(--sv-fret)'}" stroke-width="${nut ? 5 : 2}"/>`;
      } else {
        const x = left + i * cell;
        g += `<line y1="${top - 6}" y2="${top + 5 * sp + 6}" x1="${x}" x2="${x}" stroke="${nut ? 'var(--sv-nut)' : 'var(--sv-fret)'}" stroke-width="${nut ? 5 : 2}"/>`;
      }
    }
    // inlays
    for (let f = lo; f <= hi; f++) {
      if (!INLAYS[f]) continue;
      const mid = vert ? [left + 2.5 * sp, yOf(f)] : [xOf(f), top + 2.5 * sp];
      const offs = INLAYS[f] === 2 ? [-sp * 0.9, sp * 0.9] : [0];
      offs.forEach(d => {
        const c = vert ? [mid[0] + d, mid[1]] : [mid[0], mid[1] + d];
        g += `<circle cx="${c[0]}" cy="${c[1]}" r="5" fill="var(--sv-inlay)"/>`;
      });
    }
    // strings
    const sw = [3.4, 2.9, 2.4, 1.9, 1.5, 1.2];
    for (let s = 0; s < 6; s++) {
      if (vert) {
        const x = xOf(s);
        g += `<line x1="${x}" x2="${x}" y1="${top - 2}" y2="${top + rows * cell + 2}" stroke="var(--sv-string)" stroke-width="${sw[s]}" stroke-linecap="round"/>`;
        g += `<text x="${x}" y="${top - 26}" fill="var(--sv-label)" font-size="12" font-weight="600" text-anchor="middle">${STRING_NAMES[s]}</text>`;
      } else {
        const y = yOf(s);
        g += `<line y1="${y}" y2="${y}" x1="${left - 2}" x2="${left + rows * cell + 2}" stroke="var(--sv-string)" stroke-width="${sw[s]}" stroke-linecap="round"/>`;
        g += `<text x="${left - 30}" y="${y + 4}" fill="var(--sv-label)" font-size="12" font-weight="600" text-anchor="middle">${STRING_NAMES[s]}</text>`;
      }
    }
    // fret numbers
    for (let f = lo; f <= hi; f++) {
      const hl = o.hlFret === f,
        fx = vert ? 20 : xOf(f),
        fy = vert ? yOf(f) : top + 5 * sp + 19;
      if (hl) g += `<circle cx="${fx}" cy="${fy}" r="13" fill="${DEGHEX.R}"/>`;
      g += `<text x="${fx}" y="${fy + 5}" fill="${hl ? 'var(--ink)' : 'var(--sv-label)'}" font-size="13" font-weight="${hl ? 800 : 600}" text-anchor="middle">${f}</text>`;
    }
    // dots
    dots.forEach(d => {
      const [x, y] = P(d.s, d.f),
        col = DEGHEX[d.deg] || 'var(--qbg)';
      if (d.kind === 'found')
        g += `<circle cx="${x}" cy="${y}" r="17" fill="${col}"/><text x="${x}" y="${y + 5}" font-size="14" font-weight="800" text-anchor="middle" fill="var(--ink)">${esc(d.label || '')}</text>`;
      else if (d.kind === 'root')
        g += `<circle cx="${x}" cy="${y}" r="13" fill="var(--sv-rootbg)" stroke="${DEGHEX.R}" stroke-width="2"/><text x="${x}" y="${y + 4.5}" font-size="12" font-weight="800" text-anchor="middle" fill="${DEGHEX.R}">R</text>`;
      else if (d.kind === 'hint')
        g += `<circle cx="${x}" cy="${y}" r="16" fill="none" stroke="${col}" stroke-width="2.4" stroke-dasharray="4 3"/><text x="${x}" y="${y + 5}" font-size="13" font-weight="800" text-anchor="middle" fill="${col}">${esc(d.label || '')}</text>`;
      else if (d.kind === 'target')
        g += `<circle class="bt" cx="${x}" cy="${y}" r="19" fill="var(--qbg)"/><text x="${x}" y="${y + 6}" font-size="17" font-weight="800" text-anchor="middle" fill="var(--qink)">?</text>`;
      else if (d.kind === 'wrong')
        g += `<circle class="flash" cx="${x}" cy="${y}" r="16" fill="var(--sv-badbg)" stroke="var(--bad)" stroke-width="2"/><text x="${x}" y="${y + 5}" font-size="16" font-weight="800" text-anchor="middle" fill="var(--bad)">×</text>`;
    });
    if (o.interactive) {
      for (let s = 0; s < 6; s++)
        for (let f = lo; f <= hi; f++) {
          const [x, y] = P(s, f);
          g += `<circle class="hit" data-s="${s}" data-f="${f}" cx="${x}" cy="${y}" r="${vert ? Math.min(sp, cell) / 2 + 1 : Math.min(sp, cell) / 2}" fill="transparent"/>`;
        }
    }
    return `<svg viewBox="0 0 ${W} ${H}" xmlns="${SVGNS}" preserveAspectRatio="xMidYMid meet" style="aspect-ratio:${W}/${H}">${g}</svg>`;
  }

  Object.assign(CT.ui, { DEGHEX, INLAYS, boardSVG });
})();
