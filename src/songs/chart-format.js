// The chord chart text format: reading a chart into bars, writing bars back as text, and editing the beats of a bar.
(function () {
  const { parseChord } = CT.songs;

  // Bar: { start:'|'|'['|'{', end:'|'|']'|'}'|'Z', cells:[cell], ts, section, ending, segno, coda, codaAt, fermata,
  //        text, ys, filler }. Cell: null (empty) | {c: chord} | {x:1} (repeat bar) | {r:1} (repeat two bars) |
  //        {n:1} (no chord) | {p:1} (slash). Chord cells may carry small:true.
  const CHORD_RE = /^([A-GW][b#]?)((?:sus|alt|add|maj|dim|aug|[+\-^\dhob#])*)(\*[^*]*\*)?(\/[A-G][#b]?)?(\([^)]*\))?/;

  function newBar() {
    return { start: '|', end: '|', cells: [] };
  }

  const hasContent = b => b.cells.length || b.ts || b.section || b.ending || b.segno || b.coda || b.text || b.fermata;

  function parseChart(str) {
    const bars = [];
    let cur = newBar(),
      small = false,
      ys = 0,
      i = 0,
      opened = false;
    const push = endCh => {
      // a bar line right after a closing repeat, section or final line opens a real bar (blank or not); spaces alone there are layout filler
      const open = opened;
      opened = false;
      // a note written after the final bar line belongs under the last bar
      if (!endCh && !cur.cells.length && cur.text && bars.length && !cur.section && !cur.ts && !cur.segno && !cur.coda && !cur.ending) {
        const p = bars[bars.length - 1];
        p.text = p.text ? p.text + ' ' + cur.text : cur.text;
        cur = newBar();
        return;
      }
      if (hasContent(cur)) {
        cur.end = endCh || '|';
        if (
          (!endCh || (bars.length && /[}\]Z]/.test(bars[bars.length - 1].end))) &&
          cur.cells.every(c => c == null) &&
          !open &&
          !cur.ts &&
          !cur.section &&
          !cur.text &&
          !cur.segno &&
          !cur.coda &&
          !cur.ending
        )
          cur.filler = true;
        bars.push(cur);
      } else if (endCh && endCh !== '|' && bars.length && !bars[bars.length - 1].filler) bars[bars.length - 1].end = endCh;
      else if (endCh === '|' && bars.length && /[}\]Z]/.test(bars[bars.length - 1].end)) opened = true;
      cur = newBar();
      if (ys) {
        cur.ys = ys;
        ys = 0;
      }
    };
    while (i < str.length) {
      const ch = str[i];
      if (ch === '{' || ch === '[') {
        if (cur.cells.length || cur.text) push(null);
        cur.start = ch;
        /* section, time and segno marks written before the bar line belong to the bar it opens */ if (ys) {
          cur.ys = ys;
          ys = 0;
        }
        i++;
        continue;
      }
      if (ch === '|' || ch === ']' || ch === '}' || ch === 'Z') {
        push(ch);
        i++;
        continue;
      }
      if (ch === 'T' && /^\d\d/.test(str.slice(i + 1, i + 3))) {
        cur.ts = str.slice(i + 1, i + 3);
        i += 3;
        continue;
      }
      if (ch === '*' && i + 1 < str.length) {
        const s = str[i + 1];
        if (s !== ' ') cur.section = s;
        i += 2;
        continue;
      }
      if (ch === 'N' && /\d/.test(str[i + 1] || '')) {
        const n = +str[i + 1];
        if (n > 0) cur.ending = n;
        i += 2;
        continue;
      }
      if (ch === '<') {
        const j = str.indexOf('>', i);
        const t = str
          .slice(i + 1, j < 0 ? str.length : j)
          .replace(/^\*\d+/, '')
          .trim();
        if (t) cur.text = cur.text ? cur.text + ' ' + t : t;
        i = j < 0 ? str.length : j + 1;
        continue;
      }
      if (ch === 'S') {
        cur.segno = true;
        i++;
        continue;
      }
      if (ch === 'Q') {
        cur.coda = true;
        cur.codaAt = cur.cells.some(c => c != null) ? 'end' : 'start';
        i++;
        continue;
      }
      if (ch === 'f') {
        cur.fermata = true;
        i++;
        continue;
      }
      if (ch === 'Y') {
        ys++;
        i++;
        continue;
      }
      if (ch === 's') {
        small = true;
        i++;
        continue;
      }
      if (ch === 'l') {
        small = false;
        i++;
        continue;
      }
      if (ch === ',' || ch === 'U') {
        i++;
        continue;
      }
      if (ch === ' ') {
        cur.cells.push(null);
        i++;
        continue;
      }
      if (ch === 'x') {
        cur.cells.push({ x: 1 });
        i++;
        continue;
      }
      if (ch === 'r') {
        cur.cells.push({ r: 1 });
        i++;
        continue;
      }
      if (ch === 'n') {
        cur.cells.push({ n: 1 });
        i++;
        continue;
      }
      if (ch === 'p') {
        cur.cells.push({ p: 1 });
        i++;
        continue;
      }
      const m = CHORD_RE.exec(str.slice(i));
      if (m && m[0].length) {
        const raw = m[1] + m[2] + (m[4] || ''),
          c = parseChord(raw);
        if (c) {
          if (m[5]) c.alt = m[5].slice(1, -1);
          cur.cells.push(small ? { c, small: true } : { c });
        }
        i += m[0].length;
        continue;
      }
      i++; // unknown character
    }
    push(null);
    return bars;
  }

  function cellStr(cell) {
    if (!cell) return ' ';
    if (cell.x) return 'x';
    if (cell.r) return 'r';
    if (cell.n) return 'n';
    if (cell.p) return 'p';
    return cell.c.raw + (cell.c.alt ? '(' + cell.c.alt + ')' : '');
  }

  function serializeChart(bars) {
    let out = '',
      prevEnd = null,
      small = false;
    bars.forEach((b, k) => {
      // opening bar line: shared with the previous bar's closing line unless this bar opens a repeat or section
      if (b.start === '{' || b.start === '[') out += b.start;
      else if (prevEnd == null || prevEnd === 'Z' || prevEnd === '}' || prevEnd === ']') {
        if (!b.filler && (prevEnd == null || !b.cells.some(c => c != null))) out += '|';
      }
      if (b.ys) out += 'Y'.repeat(b.ys);
      if (b.ts) out += 'T' + b.ts;
      if (b.section) out += '*' + b.section;
      if (b.ending) out += 'N' + b.ending;
      if (b.segno) out += 'S';
      if (b.coda && b.codaAt !== 'end') out += 'Q';
      if (b.text) out += '<' + b.text + '>';
      b.cells.forEach((c, i) => {
        const isSmall = !!(c && c.small);
        if (c && c.c && isSmall !== small) {
          out += isSmall ? 's' : 'l';
          small = isSmall;
        }
        out += cellStr(c);
        const nx = b.cells[i + 1];
        if (c && c.c && nx) out += ',';
      });
      if (b.coda && b.codaAt === 'end') out += 'Q';
      if (b.fermata) out += 'f';
      if (!b.filler) out += b.end || '|';
      prevEnd = b.filler ? prevEnd : b.end || '|';
      if (k === bars.length - 1 && small) out += 'l';
    });
    return out;
  }

  const TS_BEATS = { 44: 4, 34: 3, 24: 2, 54: 5, 64: 6, 74: 7, 22: 4, 32: 6, 68: 3, 58: 3, 78: 4, 98: 5, 12: 6 };

  function tsLabel(ts) {
    return ts === '12' ? [12, 8] : [ts[0], ts[1]];
  }

  // Each bar's beats and its chord changes [{b, chord}] in quarter-note beats, before repeats are resolved.
  function barSlots(bar, beats) {
    const cells = bar.cells,
      n = cells.length;
    const pts = [];
    cells.forEach((c, i) => {
      if (c && (c.c || c.n)) pts.push({ i, chord: c.n ? null : c.c });
    });
    if (!pts.length) return null;
    let beatsAt;
    if (n === beats) beatsAt = pts.map(p => p.i);
    else if (n > beats) {
      // more cells than beats: a cell belongs to the beat whose span holds it (the spans the editor draws)
      beatsAt = pts.map(p => {
        let b = 0;
        while (b + 1 < beats && beatCell(n, beats, b + 1) <= p.i) b++;
        return b;
      });
      if (beatsAt.some((b, k) => k && b <= beatsAt[k - 1]))
        beatsAt = pts.map((p, j) => Math.min(beats - 1, Math.floor((j * beats) / pts.length)));
    } else {
      beatsAt = pts.map(p => Math.round((p.i * beats) / Math.max(1, n)));
      const bad = beatsAt.some((b, k) => (k && b <= beatsAt[k - 1]) || b >= beats) || beatsAt[0] !== 0;
      if (bad) {
        const k = pts.length;
        if (k === 1) beatsAt = [0];
        else if (k === 2) beatsAt = [0, Math.ceil(beats / 2)];
        else if (k === 3 && beats === 4) beatsAt = [0, 2, 3];
        else beatsAt = pts.map((p, j) => Math.min(beats - 1, Math.floor((j * beats) / k)));
      }
    }
    // a bar that starts on a slash or a rest holds the previous chord until its first symbol
    // a no-chord mark covers its whole bar when nothing comes before it
    if (pts[0].chord === null && !cells.slice(0, pts[0].i).some(c => c && c.p)) beatsAt[0] = 0;
    const out = beatsAt.map((b, k) => ({ b, chord: pts[k].chord }));
    if (out[0].b > 0) out.unshift({ b: 0, hold: true });
    return out;
  }

  // Resolve repeat signs and held bars: every bar gets beats and segs [{b, d, chord}].
  function resolveBars(bars) {
    let ts = '44',
      last = null;
    const res = [];
    bars.forEach((bar, i) => {
      if (bar.ts) ts = bar.ts;
      const beats = TS_BEATS[ts] || 4;
      let slots = null;
      const only = bar.cells.filter(c => c != null);
      if (only.length && only.every(c => c.x)) slots = res[i - 1] ? res[i - 1].slots : null;
      else if (only.length && only.every(c => c.r)) {
        slots = res[i - 2] ? res[i - 2].slots : null;
        bar._r = true;
      } else if (!only.length && i > 0 && bars[i - 1]._r) slots = res[i - 2] ? res[i - 2].slots : null;
      else slots = barSlots(bar, beats);
      if (!slots) slots = [{ b: 0, hold: true }];
      const segs = slots.map((s, k) => {
        const end = k + 1 < slots.length ? slots[k + 1].b : beats;
        const chord = s.hold ? last : s.chord;
        if (!s.hold) last = s.chord;
        return { b: Math.min(s.b, beats - 1), d: Math.max(1, Math.min(beats, end) - Math.min(s.b, beats - 1)), chord };
      });
      if (slots.length && !slots[slots.length - 1].hold) last = slots[slots.length - 1].chord;
      else if (slots.length) last = segs[segs.length - 1].chord;
      res.push({ beats, ts, slots, segs });
    });
    bars.forEach(b => {
      delete b._r;
    });
    return res;
  }

  // Cell index that holds a beat: one cell per beat when the counts match, otherwise the nearest cell
  // (the reverse of the mapping barSlots uses, so a chord placed on a beat is read back on that beat).
  function beatCell(n, beats, beat) {
    return n === beats ? beat : Math.min(n - 1, Math.round((beat * n) / beats));
  }

  // The beat a cell falls on, for drawing beat slots under a bar.
  function cellsForBar(bar, beats) {
    const n = bar.cells.length;
    return n >= beats && n ? n : beats <= 4 ? 4 : beats;
  }

  // Rewrite a bar so each beat has its own cell: repeat signs and short bars become explicit chords.
  function spreadBar(bars, i) {
    const res = resolveBars(bars),
      b = bars[i],
      beats = res[i].beats;
    const only = b.cells.filter(c => c != null);
    const isRep = only.length && only.every(c => c.x || c.r);
    const twoBar = only.length && only.every(c => c.r);
    // already one cell per beat (or the editor's 4-cell grid): nothing to rewrite; any other count is put on the beat grid
    if (!isRep && (b.cells.length === beats || b.cells.length === cellsForBar({ cells: [] }, beats))) return beats;
    const fromSegs = (bar, r) => {
      const L = cellsForBar({ cells: [] }, r.beats),
        cells = new Array(L).fill(null);
      r.segs.forEach(sg => {
        cells[beatCell(L, r.beats, sg.b)] = sg.chord ? { c: parseChord(sg.chord.raw) } : { n: 1 };
      });
      bar.cells = cells;
    };
    if (isRep) {
      fromSegs(b, res[i]);
      // the bar after a two-bar repeat sign is part of it
      if (twoBar && bars[i + 1] && !bars[i + 1].cells.some(c => c != null)) {
        fromSegs(bars[i + 1], res[i + 1]);
        delete bars[i + 1].filler;
      }
    } else {
      const L = cellsForBar({ cells: [] }, beats),
        cells = new Array(L).fill(null);
      (res[i].slots || []).forEach(sl => {
        if (!sl.hold) cells[beatCell(L, beats, sl.b)] = sl.chord ? { c: sl.chord } : { n: 1 };
      });
      b.cells = cells;
    }
    delete b.filler;
    return beats;
  }

  // Put a cell (chord, N.C., or null to clear) on one beat of bar i.
  function setBeat(bars, i, beat, cell) {
    const beats = spreadBar(bars, i),
      b = bars[i];
    b.cells[beatCell(b.cells.length, beats, Math.max(0, Math.min(beats - 1, beat)))] = cell;
    return b;
  }

  // The cell on a beat (null when the beat has nothing written on it).
  function cellAt(bar, beats, beat) {
    const only = bar.cells.filter(c => c != null);
    if (only.length && only.every(c => c.x || c.r)) return beat === 0 ? only[0] : null;
    const n = bar.cells.length;
    if (!n) return null;
    if (n === beats) return bar.cells[beat] || null;
    const sl = barSlots(bar, beats) || [];
    const f = sl.find(x => x.b === beat && !x.hold);
    return f ? (f.chord ? { c: f.chord } : { n: 1 }) : null;
  }

  Object.assign(CT.songs, {
    parseChart,
    serializeChart,
    TS_BEATS,
    tsLabel,
    resolveBars,
    beatCell,
    cellsForBar,
    spreadBar,
    setBeat,
    cellAt
  });
})();
