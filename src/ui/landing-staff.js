// The scrolling slash-chart staff for landings, and the one-bar card for play prompts.
(function () {
  const { esc, DEGHEX, SVGNS } = CT.ui;

  const LET = 'CDEFGAB',
    NAT = [0, 2, 4, 5, 7, 9, 11];

  function spell(rootName, steps, semis) {
    const li = LET.indexOf(rootName[0]);
    const acc0 = rootName.slice(1);
    const rootPc = (NAT[li] + (acc0 === '#' ? 1 : acc0 === 'b' ? -1 : 0) + 12) % 12;
    const tl = (li + steps) % 7,
      tpc = (rootPc + semis) % 12;
    const d = ((tpc - NAT[tl] + 18) % 12) - 6;
    return LET[tl] + (d === 1 ? '♯' : d === 2 ? '𝄪' : d === -1 ? '♭' : d === -2 ? '♭♭' : '');
  }

  function toneName(rootName, deg, third, fifth) {
    if (deg === 'R') return spell(rootName, 0, 0);
    if (deg === '3') return spell(rootName, 2, third);
    if (deg === '7') return spell(rootName, 6, third === 3 ? 10 : 11);
    return spell(rootName, 4, fifth || 7);
  }

  const prettyChord = n => {
    n = String(n);
    const r = n[0] + (n[1] === 'b' ? '♭' : n[1] === '#' ? '♯' : ''),
      rest = n.slice(n[1] === 'b' || n[1] === '#' ? 2 : 1);
    return r + rest.replace(/b(?=\d)/g, '♭').replace(/#/g, '♯');
  };

  const ST = { top: 66, gap: 11, sym: 34 };

  function staffLines(x0, x1) {
    let g = '';
    for (let i = 0; i < 5; i++) {
      const y = ST.top + i * ST.gap;
      g += `<line x1="${x0}" x2="${x1}" y1="${y}" y2="${y}" stroke="var(--sv-staff)" stroke-width="1.4"/>`;
    }
    return g;
  }

  function slash(x, dim) {
    const m = ST.top + 2 * ST.gap;
    return `<line x1="${x - 6}" y1="${m + 9}" x2="${x + 6}" y2="${m - 9}" stroke="${dim ? 'var(--sv-slashdim)' : 'var(--sv-slash)'}" stroke-width="6" stroke-linecap="round"/>`;
  }

  function badge(x, mk, r) {
    r = r || 19;
    const m = ST.top + 2 * ST.gap,
      col = mk.hidden ? 'var(--sv-hidden)' : DEGHEX[mk.deg] || 'var(--qbg)';
    let g = '';
    if (mk.res)
      g += `<circle cx="${x}" cy="${m}" r="${r + 5}" fill="none" stroke="${mk.res === 'hit' ? 'var(--good)' : 'var(--bad)'}" stroke-width="4"/>`;
    g += `<circle cx="${x}" cy="${m}" r="${r}" fill="${col}"/><text x="${x}" y="${m + r * 0.36}" font-size="${Math.round(r)}" font-weight="800" text-anchor="middle" fill="var(--ink)">${esc(mk.hidden ? '?' : mk.label)}</text>`;
    if (mk.answer)
      g += `<text x="${x}" y="${ST.top + 4 * ST.gap + 34}" font-size="18" font-weight="700" text-anchor="middle" fill="${col}">${esc(mk.answer)}</text>`;
    return g;
  }

  // o: { bars:[{t, sym, countIn}], marks:[{t, deg, label, hidden, res}], t0, spb, B, end }
  function staffStrip(o) {
    const B = o.B,
      X = t => ((t - o.t0) / o.spb) * B + 20,
      W = Math.ceil(X(o.end)) + 40,
      H = 170;
    let g = staffLines(0, W);
    o.bars.forEach(b => {
      const x = X(b.t);
      // the bar line sits exactly on beat 1; each beat fills the cell that follows its start
      g += `<line x1="${x}" x2="${x}" y1="${ST.top - 6}" y2="${ST.top + 4 * ST.gap + 6}" stroke="var(--sv-string)" stroke-width="2.5"/>`;
      if (b.sym)
        g += `<text x="${x + 4}" y="${ST.sym}" font-size="${b.fs || 24}" font-weight="700" fill="var(--text)">${esc(prettyChord(b.sym))}</text>`;
      if (b.countIn) g += `<text x="${x + 4}" y="${ST.sym}" font-size="16" font-weight="600" fill="var(--dim)">count-in</text>`;
      // lead sheets: chords that change inside the bar sit over their beat; bars may be shorter or longer than 4
      (b.chords || []).forEach(c => {
        g += `<text x="${X(b.t + c.beat * o.spb) + 4}" y="${ST.sym}" font-size="${c.fs || 24}" font-weight="700" fill="var(--text)">${esc(prettyChord(c.sym))}</text>`;
      });
      // slashes on each beat (b.slashes: quarter-beat positions, e.g. the group starts of 6/8 or 7/8)
      const sl = b.slashes || Array.from({ length: Math.ceil(b.beats || 4) }, (_, i) => i);
      for (const i of sl) {
        const tb = b.t + i * o.spb;
        if (!o.marks.some(m => Math.abs(m.t - tb) < o.spb * 0.1)) g += slash(X(tb) + B / 2, b.countIn);
      }
    });
    const r = Math.min(19, B / 2 + 2);
    o.marks.forEach(m => {
      g += badge(X(m.t) + B / 2, m, r);
    });
    return { svg: `<svg width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" xmlns="${SVGNS}">${g}</svg>`, W, x0: 20 };
  }

  function staffCard(o) {
    const W = 360,
      B = 70,
      x0 = 50;
    let g =
      staffLines(10, W - 10) +
      `<line x1="10" x2="10" y1="${ST.top}" y2="${ST.top + 4 * ST.gap}" stroke="var(--dim2)" stroke-width="2"/><line x1="${W - 10}" x2="${W - 10}" y1="${ST.top}" y2="${ST.top + 4 * ST.gap}" stroke="var(--dim2)" stroke-width="2"/>`;
    g += `<text x="${x0 - 18}" y="${ST.sym}" font-size="28" font-weight="700" fill="var(--text)">${esc(prettyChord(o.sym))}</text>`;
    g += badge(x0, o.mark);
    for (let i = 1; i < 4; i++) g += slash(x0 + i * B + 20, true);
    return `<svg class="staffcard" viewBox="0 0 ${W} 170" xmlns="${SVGNS}">${g}</svg>`;
  }

  Object.assign(CT.ui, { spell, toneName, staffStrip, staffCard });
})();
