'use strict';
// Lead sheet chart drawing: bars in rows of 16 cells (four 4-cell bars), chord symbols with raised
// accidentals and extensions, slash bass, repeat bar lines, section letters, endings, segno and coda,
// time signatures, comments, one- and two-bar repeat signs. Colours come from the theme variables.
(function () {
  const S = CT.songs,
    esc = CT.ui.esc;
  const svg = (w, h, body, cls) => `<svg class="${cls}" viewBox="0 0 ${w} ${h}" aria-hidden="true">${body}</svg>`;
  const G = {
    segno: svg(
      20,
      26,
      '<path d="M14 7.5c-.8-2.6-6-3-6.3 0-.3 2.9 6.6 3.6 6.2 7.6-.3 3.3-5.6 3.4-6.6.5" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/><path d="M16 3L4 23" stroke="currentColor" stroke-width="1.6"/><circle cx="5" cy="11" r="1.6" fill="currentColor"/><circle cx="15" cy="15.5" r="1.6" fill="currentColor"/>',
      'gsegno'
    ),
    coda: svg(
      24,
      24,
      '<ellipse cx="12" cy="12" rx="6" ry="8" fill="none" stroke="currentColor" stroke-width="2.2"/><path d="M12 1v22M1 12h22" stroke="currentColor" stroke-width="1.7"/>',
      'gcoda'
    ),
    rep1: svg(
      32,
      26,
      '<path d="M7 22L25 4" stroke="currentColor" stroke-width="3.6" stroke-linecap="round"/><circle cx="8.5" cy="8" r="2.6" fill="currentColor"/><circle cx="23.5" cy="18" r="2.6" fill="currentColor"/>',
      'grep1'
    ),
    rep2: svg(
      42,
      26,
      '<path d="M6 22L22 4M17 22L33 4" stroke="currentColor" stroke-width="3.6" stroke-linecap="round"/><path d="M19.5 0v26" stroke="currentColor" stroke-width="1.5"/><circle cx="7.5" cy="8" r="2.6" fill="currentColor"/><circle cx="32" cy="18" r="2.6" fill="currentColor"/>',
      'grep2'
    ),
    slash: svg(14, 26, '<path d="M3 22L11 4" stroke="currentColor" stroke-width="3.2" stroke-linecap="round"/>', 'gslash'),
    fermata: svg(
      22,
      12,
      '<path d="M2 11a9 9 0 0 1 18 0" fill="none" stroke="currentColor" stroke-width="1.8"/><circle cx="11" cy="9" r="1.7" fill="currentColor"/>',
      'gferm'
    )
  };
  function chordHTML(c, fs, small) {
    const p = S.chordParts(c);
    if (!p) return '';
    const alt = c.alt ? `<span class="calt">(${esc(S.chordText(S.parseChord(c.alt) || { rootName: c.alt, q: '' }))})</span>` : '';
    return `<span class="ch${small ? ' sm' : ''}" style="font-size:${fs}px">${alt}<span class="cr">${esc(p.root)}</span>${p.acc || p.qual ? `<span class="csup${p.acc ? '' : ' na'}">${p.acc ? `<span class="ca">${esc(p.acc)}</span>` : ''}${p.qual ? `<span class="cq">${esc(p.qual)}</span>` : ''}</span>` : ''}${p.bass ? `<span class="cb">/${esc(p.bass)}</span>` : ''}</span>`;
  }
  // rough width of a symbol, in ems of the root letter
  function symUnits(c) {
    if (!c) return 2;
    const p = S.chordParts(c);
    return 0.66 + (p.acc ? 0.34 : 0) + p.qual.length * 0.36 + (p.bass ? 0.3 + p.bass.length * 0.34 : 0);
  }
  const barline = (type, side) => {
    // s single, d double, rs repeat start, re repeat end, z final
    if (type === 's') return `<span class="lbl s ${side}"></span>`;
    if (type === 'd') return `<span class="lbl d ${side}"><b class="t"></b><b class="t"></b></span>`;
    if (type === 'z') return `<span class="lbl z ${side}"><b class="t"></b><b class="k"></b></span>`;
    if (type === 'rs') return `<span class="lbl rs ${side}"><b class="k"></b><b class="t"></b><i></i></span>`;
    if (type === 're') return `<span class="lbl re ${side}"><i></i><b class="t"></b><b class="k"></b></span>`;
    return '';
  };
  const startType = b => (b.start === '{' ? 'rs' : b.start === '[' ? 'd' : 's');
  const endType = b => (b.end === '}' ? 're' : b.end === ']' ? 'd' : b.end === 'Z' ? 'z' : 's');
  // rows: arrays of bar indexes; a row holds 16 cells, a section letter or extra space starts a new row
  function layout(bars) {
    const rows = [];
    let row = [],
      acc = 0;
    bars.forEach((b, i) => {
      const n = Math.max(1, b.cells.length || 4);
      if (row.length && (acc + n > 16 || b.ys || (b.section && !b.filler && acc % 16 !== 0 && i > 0 && !bars[i - 1].filler && acc >= 4))) {
        rows.push({ bars: row, cells: acc });
        row = [];
        acc = 0;
      }
      if (!row.length && b.filler) return; // nothing at the start of a row
      row.push(i);
      acc += n;
      if (acc >= 16) {
        rows.push({ bars: row, cells: acc });
        row = [];
        acc = 0;
      }
    });
    if (row.length) rows.push({ bars: row, cells: acc });
    return rows;
  }
  // o: { width, cur (bar index), sel (bar index), edit, transpose, flats }
  function chartHTML(song, o) {
    o = o || {};
    const bars = S.parseChart(song.music || '');
    if (!bars.length)
      return `<div class="lsheet empty"><div class="small">${o.edit ? 'Tap + to add bars.' : 'This chart has no bars.'}</div></div>`;
    const W = Math.max(280, o.width || 360),
      cellPx = (W - 12) / 16;
    const xp = c => {
      if (!c || !o.transpose) return c;
      const t = S.parseChord(S.transposeRaw(c.raw, o.transpose, o.flats));
      if (t && c.alt) t.alt = S.transposeRaw(c.alt, o.transpose, o.flats);
      return t;
    };
    let ts = '44',
      h = '';
    const rows = layout(bars),
      res = o.edit ? S.resolveBars(bars) : null;
    rows.forEach(r => {
      let rh = '',
        hasText = false,
        hasTop = false;
      r.bars.forEach((bi, k) => {
        const b = bars[bi],
          prev = k > 0 ? bars[r.bars[k - 1]] : null,
          last = k === r.bars.length - 1 || (bars[r.bars[k + 1]] && bars[r.bars[k + 1]].filler);
        if (b.ts) ts = b.ts;
        const n = Math.max(1, b.cells.length || 4);
        if (b.filler) {
          rh += `<div class="lbar fill" style="flex:${n} 1 0"></div>`;
          return;
        }
        if (b.text) hasText = true;
        if (b.section || b.ending || b.segno || b.coda) hasTop = true;
        let inner = '';
        // left bar line, unless the bar before already drew a special one at this edge
        const pe = prev && !prev.filler ? endType(prev) : null;
        if (!(pe && pe !== 's' && b.start === '|')) inner += barline(startType(b), 'l');
        if (last || endType(b) !== 's') inner += barline(endType(b), 'r');
        const rep = b.start === '{' ? 12 : 0,
          pad = (b.ts ? 18 : 6) + rep;
        if (b.ts) {
          const [a, d] = S.tsLabel(b.ts);
          inner += `<span class="lts" style="left:${4 + rep}px"><b>${a}</b><b>${d}</b></span>`;
        }
        let top = 2;
        if (b.section) {
          inner += `<span class="lsec">${esc(b.section === 'i' ? 'In' : b.section === 'V' ? 'V' : b.section)}</span>`;
          top += b.section === 'i' ? 22 : 16;
        }
        if (b.segno) {
          inner += `<span class="lsign" style="left:${top}px">${G.segno}</span>`;
          top += 18;
        }
        if (b.coda && b.codaAt !== 'end') {
          inner += `<span class="lsign" style="left:${top}px">${G.coda}</span>`;
          top += 20;
        }
        if (b.coda && b.codaAt === 'end') inner += `<span class="lsign end">${G.coda}</span>`;
        if (b.ending) inner += `<span class="lend" style="left:${b.section || b.segno ? top : 4}px"><span>${b.ending}.</span></span>`;
        if (b.fermata) inner += `<span class="lferm">${G.fermata}</span>`;
        if (b.text) inner += `<span class="ltext">${esc(b.text)}</span>`;
        // chord cells
        const bw = n * cellPx - pad - 4,
          cpx = bw / n;
        const pts = [];
        b.cells.forEach((c, i) => {
          if (c) pts.push({ i, c });
        });
        let cells = '';
        pts.forEach((p, j) => {
          const left = ((p.i / n) * 100).toFixed(2) + '%';
          const c = p.c;
          if (c.x) cells += `<span class="lc mid">${G.rep1}</span>`;
          else if (c.r) inner += `<span class="lr2">${G.rep2}</span>`;
          else if (c.p) cells += `<span class="lc" style="left:${left}">${G.slash}</span>`;
          else if (c.n) cells += `<span class="lc nc" style="left:${left}">N.C.</span>`;
          else {
            const nextI = j + 1 < pts.length ? pts[j + 1].i : n,
              room = (nextI - p.i) * cpx - 3;
            const cc = xp(c.c),
              fs = Math.max(12, Math.min(o.big || 27, room / symUnits(cc))) * (c.small ? 0.74 : 1);
            cells += `<span class="lc" style="left:${left}">${chordHTML(cc, Math.round(fs), c.small)}</span>`;
          }
        });
        inner += `<div class="lcells" style="left:${pad}px">${cells}</div>`;
        // editor: one tap target per beat, lined up with the cells that hold the beats
        if (res) {
          const beats = res[bi].beats;
          let bt = '';
          const pos = k => (k >= beats ? 1 : n >= beats ? S.beatCell(n, beats, k) / n : k / beats);
          for (let k = 0; k < beats; k++) {
            const a = pos(k),
              z = pos(k + 1),
              on = o.sel === bi && (o.beat || 0) === k;
            bt += `<span class="lbt${on ? ' on' : ''}" style="left:${(a * 100).toFixed(2)}%;width:${((z - a) * 100).toFixed(2)}%" data-act="sg-beat" data-i="${bi}" data-b="${k}"></span>`;
          }
          inner += `<div class="lbeats" style="left:${pad}px">${bt}</div>`;
        }
        const cls = 'lbar' + (o.cur === bi ? ' cur' : '') + (o.sel === bi ? ' sel' : '');
        rh += `<div class="${cls}" style="flex:${n} 1 0" data-bar="${bi}"${o.edit ? ` data-act="sg-bar" data-i="${bi}"` : ` data-act="sg-tapbar" data-i="${bi}"`}>${inner}</div>`;
      });
      if (r.cells < 16) rh += `<div class="lbar fill" style="flex:${16 - r.cells} 1 0"></div>`;
      const first = bars[r.bars[0]];
      h += `<div class="lrow${hasText ? ' tx' : ''}${hasTop ? ' tp' : ''}${first && first.ys ? ' gap' : ''}">${rh}</div>`;
    });
    return `<div class="lsheet">${h}</div>`;
  }
  CT.songChart = { chartHTML, chordHTML, layout, G };
})();
