'use strict';
var CT = typeof CT !== 'undefined' ? CT : {};
// Lead sheets: chord symbols, the chord chart text format, import of shared chart links, the song library
// and the play order of a form (repeats, endings, segno, coda).
//
// The chart text uses the cell syntax of the widely shared "irealb://" chart links, so imported charts keep
// their layout and an edited chart can be shared back. The link decoder (descrambling, field order) follows
// the publicly documented format; it was written for this app from that description, with the open-source
// readers ireal-reader (MIT) and pyRealParser (MIT) as references for the edge cases.
(function () {
  const mod = (n, m) => ((n % m) + m) % m;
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

  // ------------------------------------------------------------------ chord symbols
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
  // ------------------------------------------------------------------ transposing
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

  // ------------------------------------------------------------------ chart text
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

  // ------------------------------------------------------------------ beats and chords per bar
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

  // ------------------------------------------------------------------ play order
  const DS_RE = /D\.?\s?S\.?|Dal Segno/i,
    DC_RE = /D\.?\s?C\.?|Da Capo/i;
  function repeatTimes(bars, from, to) {
    for (let j = from; j <= to; j++) {
      const m = /(\d+)\s*x\b|(\d+)\s*times/i.exec(bars[j].text || '');
      if (m) return Math.max(2, +(m[1] || m[2]));
    }
    let maxEnd = 0;
    for (let j = from; j <= Math.min(bars.length - 1, to + 12); j++) if (bars[j].ending) maxEnd = Math.max(maxEnd, bars[j].ending);
    return Math.max(2, maxEnd);
  }
  // The bar indexes in the order a band plays them (fillers are skipped).
  function playOrder(bars) {
    const n = bars.length,
      order = [];
    const real = i => i < n && !bars[i].filler;
    const segnoIdx = bars.findIndex(b => b.segno);
    const qs = [];
    bars.forEach((b, i) => {
      if (b.coda) qs.push(i);
    });
    let toCoda = -1,
      codaIdx = -1;
    if (qs.length >= 2) {
      toCoda = qs[0];
      codaIdx = qs[qs.length - 1];
    } else if (qs.length === 1) {
      // one sign: a coda that starts a line after a final bar line, or a "to coda" point
      const i = qs[0];
      if (i > 0 && (bars[i - 1].end === 'Z' || bars[i].ys)) codaIdx = i;
      else toCoda = i;
    }
    if (codaIdx < 0) {
      const k = bars.findIndex((b, i) => i > toCoda && /coda/i.test(b.text || '') && !/al coda/i.test(b.text || ''));
      if (k >= 0) codaIdx = k;
    }
    let i = 0,
      pass = 1,
      repStart = 0,
      jumped = false,
      alCoda = false,
      alFine = false,
      guard = 0,
      back = false;
    while (i < n && guard++ < 4000) {
      const b = bars[i];
      if (!real(i)) {
        i++;
        continue;
      }
      if (b.start === '{' && !back) {
        repStart = i;
        pass = 1;
      }
      back = false;
      if (b.ending && b.ending !== pass) {
        // skip this ending: to the bar after its closing repeat, or to the next ending
        let j = i;
        do {
          j++;
        } while (
          j < n &&
          !(bars[j - 1].end === '}') &&
          !bars[j].ending &&
          !bars[j].section &&
          bars[j].start !== '{' &&
          bars[j].start !== '['
        );
        if (j === i + 1 && bars[i].end !== '}' && j < n && bars[j].ending === b.ending) j++;
        i = j;
        continue;
      }
      order.push(i);
      if (alCoda && i === toCoda && codaIdx > i) {
        alCoda = false;
        i = codaIdx;
        continue;
      }
      if (alFine && /fine/i.test(b.text || '') && !DS_RE.test(b.text) && !DC_RE.test(b.text)) break;
      if (b.end === '}' && !(jumped && i < (codaIdx < 0 ? n : codaIdx))) {
        const times = repeatTimes(bars, repStart, i);
        if (pass < times) {
          pass++;
          i = repStart;
          back = true;
          continue;
        }
        pass = 1;
      }
      const t = b.text || '';
      if (!jumped && (DS_RE.test(t) || DC_RE.test(t))) {
        jumped = true;
        alCoda = /coda/i.test(t);
        alFine = /fine/i.test(t);
        if (alCoda && toCoda < 0 && codaIdx >= 0) toCoda = bars.findIndex(x => /to coda/i.test(x.text || ''));
        pass = 1;
        back = true;
        i = DS_RE.test(t) && segnoIdx >= 0 ? segnoIdx : 0;
        repStart = i;
        continue;
      }
      if (b.end === 'Z') break;
      i++;
    }
    return order;
  }
  // Timeline of a song: one entry per played bar, with beats and chord segments.
  function songTimeline(song, o) {
    o = o || {};
    const bars = parseChart(song.music),
      res = resolveBars(bars),
      order = playOrder(bars);
    const semis = o.transpose || 0,
      flats = o.flats;
    const xp = c => {
      if (!c || !semis) return c;
      const t = parseChord(transposeRaw(c.raw, semis, flats));
      if (t && c.alt) t.alt = c.alt;
      return t;
    };
    const reps = Math.max(1, o.repeats || 1),
      out = [];
    for (let r = 0; r < reps; r++)
      order.forEach(bi => {
        const rb = res[bi];
        out.push({ bar: bi, chorus: r, beats: rb.beats, ts: rb.ts, segs: rb.segs.map(s => ({ b: s.b, d: s.d, chord: xp(s.chord) })) });
      });
    return { bars, res, order, list: out };
  }

  // ------------------------------------------------------------------ shared links
  function descramble(s) {
    const ob = p => {
      const a = p.split('');
      for (let i = 0; i < 5; i++) {
        a[49 - i] = p[i];
        a[i] = p[49 - i];
      }
      for (let i = 10; i < 24; i++) {
        a[49 - i] = p[i];
        a[i] = p[49 - i];
      }
      return a.join('');
    };
    let r = '';
    while (s.length > 51) {
      r += ob(s.slice(0, 50));
      s = s.slice(50);
    }
    return r + s;
  }
  function scramble(s) {
    // the 50-character block swap is its own inverse
    const ob = p => {
      const a = p.split('');
      for (let i = 0; i < 5; i++) {
        a[49 - i] = p[i];
        a[i] = p[49 - i];
      }
      for (let i = 10; i < 24; i++) {
        a[49 - i] = p[i];
        a[i] = p[49 - i];
      }
      return a.join('');
    };
    let r = '';
    while (s.length > 51) {
      r += ob(s.slice(0, 50));
      s = s.slice(50);
    }
    return r + s;
  }
  const PREFIX = '1r34LbKcu7';
  function unpackMusic(m) {
    if (m.startsWith(PREFIX)) m = descramble(m.slice(PREFIX.length));
    return m.replace(/Kcl/g, '| x').replace(/LZ/g, ' |').replace(/XyQ/g, '   ');
  }
  function packMusic(m) {
    return PREFIX + scramble(m.replace(/ \|/g, 'LZ').replace(/\| x/g, 'Kcl').replace(/   /g, 'XyQ'));
  }
  const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
  // Community charts sometimes carry a bare % ("50% swing"), which makes decodeURIComponent throw.
  // Escape the bare ones first; if a broken byte sequence still throws, decode each run of escapes on its own.
  function safeDecode(s) {
    try {
      return decodeURIComponent(s);
    } catch (e) {
      /* fall through */
    }
    s = s.replace(/%(?![0-9A-Fa-f]{2})/g, '%25');
    try {
      return decodeURIComponent(s);
    } catch (e) {
      /* fall through */
    }
    return s.replace(/(?:%[0-9A-Fa-f]{2})+/g, run => {
      try {
        return decodeURIComponent(run);
      } catch (e) {
        return run;
      }
    });
  }
  function decodeLink(url) {
    const s = safeDecode(String(url).trim());
    const m = /^(irealb|irealbook):\/\/(.*)$/is.exec(s);
    if (!m) return null;
    const scrambled = m[1].toLowerCase() === 'irealb';
    let parts = m[2].split('===');
    let playlist = null;
    // the segment after the last === is the playlist title when it has no = field separators
    if (parts.length > 1 && parts[parts.length - 1].indexOf('=') < 0) playlist = parts.pop().trim();
    const songs = [];
    parts.forEach(p => {
      if (!p) return;
      const f = p.split('=');
      let song;
      if (scrambled) {
        // Title = Composer = (unused) = Style = Key = (unused) = Music = Band style = Tempo = Repeats
        song = {
          title: f[0],
          composer: f[1],
          style: f[3],
          key: f[4],
          music: unpackMusic(f[6] || ''),
          comp: f[7] || '',
          bpm: +f[8] || 0,
          repeats: +f[9] || 0
        };
      } else {
        // Title = Composer = Style = Key = n = Music
        song = {
          title: f[0],
          composer: f[1],
          style: f[2],
          key: f[3],
          music: unpackMusic(f[5] || f[4] || ''),
          comp: '',
          bpm: 0,
          repeats: 0
        };
      }
      if (song.title && song.music) songs.push(song);
    });
    if (!playlist && songs.length > 1) playlist = 'Imported Playlist';
    return { playlist, songs };
  }
  // Chart links (iReal style) store a composer as "Last First"; the library stores "First Last", as typed in
  // Song details. flipName swaps a plain two-word name either way; anything else is left as it is.
  function flipName(c) {
    c = (c || '').trim();
    const w = c.split(/\s+/);
    return w.length === 2 && !/[()&,\/\d%]/.test(c) && !/^the$/i.test(w[0]) ? w[1] + ' ' + w[0] : c;
  }
  function composerDisplay(c) {
    return (c || '').trim();
  }
  // composers in a field: "A / B", "A & B", "A, B", "A and B"
  const splitComposers = c =>
    (c || '')
      .trim()
      .split(/\s*[\/&]\s*|\s*,\s*|\s+and\s+/i)
      .filter(Boolean);
  // "Miles Davis" -> "Davis, Miles"; a one-word name stays; a suffix (Jr., Sr., II, III) stays with the first names
  function lastFirst(name) {
    // bands and credits ("The Jackson 5 (Mizell-Perren)") stay as written
    const w = name.trim().split(/\s+/);
    if (w.length < 2 || /[()\d%]/.test(name) || /^the$/i.test(w[0])) return name.trim();
    let i = w.length - 1;
    if (i > 1 && /^(jr\.?|sr\.?|ii|iii|iv)$/i.test(w[i])) i--;
    return (
      w[i] +
      ', ' +
      w
        .slice(0, i)
        .concat(w.slice(i + 1))
        .join(' ')
    );
  }
  // the composer line shown when the list is sorted by composer
  function composerSorted(c) {
    return splitComposers(c).map(lastFirst).join(' / ');
  }
  // Every song in a shared chart file (HTML export), a pasted link, or a text with several links.
  function importText(text) {
    // a targetnote file carries every song's own settings in a data block; its link is for chart apps
    const tn = readTN(text);
    if (tn) return tn;
    // groups keep each link's playlist name with its songs, in the link's order
    const out = [],
      lists = [],
      groups = [];
    const t = String(text).replace(/&amp;/g, '&');
    // a raw link on its own (as a forum browser hands it over) may hold unencoded spaces, so take all of it;
    // anything else (an .html export, a page of text) is searched for each href-style link
    const raw = t.trim(),
      one = /^irealb(?:ook)?:\/\//i.test(raw) && (raw.match(/irealb(?:ook)?:\/\//gi) || []).length === 1;
    const links = one ? [raw] : t.match(/irealb(?:ook)?:\/\/[^"'<>\s]+/gi) || [];
    for (const link of links) {
      const d = decodeLink(link);
      if (!d || !d.songs.length) continue;
      const songs = d.songs.map(s => normSong(s));
      songs.forEach(s => out.push(s));
      const name = d.playlist && d.playlist.trim() ? d.playlist.trim() : null;
      if (name) lists.push(name);
      const g = groups.find(x => x.name === name);
      if (g) songs.forEach(s => g.songs.push(s));
      else groups.push({ name, songs });
    }
    return { songs: out, playlists: lists, groups };
  }
  const TN_RE = /<script type="application\/json" id="targetnote-data">([\s\S]*?)<\/script>/;
  function readTN(text) {
    const m = TN_RE.exec(String(text));
    if (!m) return null;
    let o;
    try {
      o = JSON.parse(m[1].replace(/<\\\//g, '</'));
    } catch (e) {
      return null;
    }
    if (!o || o.app !== 'targetnote' || !Array.isArray(o.songs)) return null;
    const songs = o.songs.filter(x => x && x.title && x.music).map(x => normSong(Object.assign({}, x, { id: null })));
    const name = o.playlist && String(o.playlist).trim() ? String(o.playlist).trim() : null;
    return { songs, playlists: name ? [name] : [], groups: songs.length ? [{ name, songs }] : [] };
  }
  // targetnote file: an HTML page with one chart link (read by chart apps such as iReal Pro) and a data block
  // with the full songs (tempo, band style, key, repeats) that targetnote reads back on import
  function exportHTML(songs, playlist) {
    const e = t =>
      String(t == null ? '' : t)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;');
    const name = playlist || (songs.length === 1 ? songs[0].title : songs.length + ' songs');
    const link = encodeLink(songs, songs.length > 1 ? playlist || 'targetnote' : playlist);
    const keep = songs.map(x => ({
      title: x.title,
      composer: x.composer,
      cn: 1,
      style: x.style,
      key: x.key,
      music: x.music,
      comp: x.comp,
      bpm: x.bpm,
      repeats: x.repeats,
      band: x.band,
      tempo: x.tempo,
      reps: x.reps,
      loop: x.loop,
      tr: x.tr,
      meter: x.meter
    }));
    const data = JSON.stringify({
      app: 'targetnote',
      format: 1,
      exported: new Date().toISOString(),
      playlist: playlist || null,
      songs: keep
    }).replace(/<\//g, '<\\/');
    const rows = songs.map(x => `<li><b>${e(x.title)}</b>${x.composer ? ' · ' + e(composerDisplay(x.composer)) : ''}</li>`).join('');
    return `<!DOCTYPE html>
<html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="generator" content="targetnote"><title>${e(name)}</title></head>
<body style="font-family:-apple-system,system-ui,sans-serif;padding:20px;max-width:640px;margin:auto">
<h2><a href="${e(link)}">${e(name)}</a></h2>
<ul>${rows}</ul>
<p style="color:#777;font-size:13px">targetnote file. Import it in targetnote (Lead sheets, Import), or tap the title to open ${songs.length === 1 ? 'the chart' : 'the charts'} in a chart app that reads irealb:// links, such as iReal Pro.</p>
<script type="application/json" id="targetnote-data">${data}</script>
</body></html>`;
  }
  // library order: title, composer (by last name), or newest added first
  function sortSongs(list, by) {
    const idx = new Map(all().map((x, i) => [x.id, i])),
      t = (a, b) => a.title.localeCompare(b.title, undefined, { sensitivity: 'base' });
    const l = list.slice();
    const ck = new Map(l.map(x => [x, composerSorted(x.composer)]));
    if (by === 'composer')
      l.sort((a, b) => !ck.get(a) - !ck.get(b) || ck.get(a).localeCompare(ck.get(b), undefined, { sensitivity: 'base' }) || t(a, b));
    else if (by === 'added') l.sort((a, b) => (b.created || 0) - (a.created || 0) || (idx.get(b.id) || 0) - (idx.get(a.id) || 0));
    else if (by === 'title') l.sort(t);
    else if (by === 'recent') {
      const m = new Map(list.map(x => [x.id, x]));
      return recent()
        .map(id => m.get(id))
        .filter(Boolean);
    }
    return l;
  }
  // Recent songs: opened in Lead sheets or picked in Open mode, newest first, at most RECENT_MAX
  const RECENT_MAX = 30;
  const recent = () => (store().get('songRecent', []) || []).filter(x => typeof x === 'string');
  function remember(id) {
    if (id) store().set('songRecent', [id].concat(recent().filter(x => x !== id)).slice(0, RECENT_MAX));
  }
  // The song as first imported or created, kept so the editor can revert to it.
  const ORIG_KEYS = ['title', 'composer', 'style', 'key', 'music', 'comp', 'bpm', 'repeats'];
  function snapOrig(s) {
    const o = {};
    ORIG_KEYS.forEach(k => {
      o[k] = s[k] == null ? '' : s[k];
    });
    return o;
  }
  function changedFromOrig(s) {
    return !!s.orig && ORIG_KEYS.some(k => String(s.orig[k] == null ? '' : s.orig[k]) !== String(s[k] == null ? '' : s[k]));
  }
  function revertToOrig(s) {
    if (s.orig)
      ORIG_KEYS.forEach(k => {
        s[k] = s.orig[k];
      });
    return s;
  }
  // cn marks a song whose composer is stored "First Last"; songs from chart links and older saves are flipped once
  function normSong(s) {
    const fix = c => (s.cn ? c || '' : flipName(c));
    const n = {
      id: s.id || uid(),
      title: s.title || 'Untitled',
      composer: fix(s.composer),
      cn: 1,
      style: s.style || '',
      key: s.key || 'C',
      music: s.music || '',
      comp: s.comp || '',
      bpm: s.bpm || 0,
      repeats: s.repeats || 0,
      band: s.band || null,
      tempo: s.tempo || 0,
      reps: s.reps || 0,
      loop: !!s.loop,
      tr: s.tr || 0,
      meter: s.meter || '',
      created: s.created || Date.now(),
      updated: s.updated || Date.now()
    };
    n.orig = s.orig && typeof s.orig === 'object' ? snapOrig(s.orig) : snapOrig(n);
    if (!s.cn && s.orig && typeof s.orig === 'object') n.orig.composer = fix(n.orig.composer);
    return n;
  }
  function encodeLink(songs, playlist) {
    const enc = s =>
      [
        s.title,
        flipName(s.composer) || 'Unknown',
        '',
        s.style || 'Medium Swing',
        s.key || 'C',
        '',
        packMusic(s.music),
        s.comp || '',
        s.bpm || 0,
        s.repeats || 0
      ].join('=');
    let body = songs.map(enc).join('===');
    if (songs.length > 1 || playlist) body += '===' + (playlist || 'targetnote');
    return 'irealb://' + encodeURIComponent(body).replace(/%3D/g, '=').replace(/%2F/g, '/');
  }

  // ------------------------------------------------------------------ editing by beat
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

  // ------------------------------------------------------------------ our band style for a chart style
  function styleFor(song) {
    const s = ((song.comp || '') + ' ' + (song.style || '')).toLowerCase();
    if (/r&b|rnb|soul|neo|gospel|pop|ballad(?!.*swing)|slow rock/.test(s) && !/swing|jazz/.test(s)) return 'rnb';
    if (/rock|shuffle(?!.*swing)/.test(s)) return 'rock';
    if (/funk|disco|reggae/.test(s)) return 'funk';
    if (/bossa|samba|brazil/.test(s)) return 'bossa';
    if (/latin|lo-?fi|hip|afro|cuban|salsa|bolero|calypso/.test(s)) return 'lofi';
    return 'jazz';
  }
  function defaultBpm(song) {
    if (song.bpm) return song.bpm;
    const s = (song.style || '').toLowerCase();
    if (/up|fast/.test(s)) return 200;
    if (/ballad|slow/.test(s)) return 66;
    if (/bossa|latin/.test(s)) return 130;
    return 120;
  }

  // ------------------------------------------------------------------ library store
  const store = () => CT.store;
  function all() {
    return (store().get('songs', []) || []).map(normSong);
  }
  function saveAll(list) {
    return store().set('songs', list);
  }
  function get(id) {
    return all().find(s => s.id === id) || null;
  }
  function save(song) {
    const list = all();
    const i = list.findIndex(s => s.id === song.id);
    song.updated = Date.now();
    if (i >= 0) list[i] = song;
    else list.push(song);
    return saveAll(list);
  }
  function remove(id) {
    const ids = [].concat(id),
      drop = new Set(ids);
    const ok = saveAll(all().filter(s => !drop.has(s.id)));
    const pl = lists();
    let ch = false;
    pl.forEach(p => {
      const n = p.ids.filter(x => !drop.has(x));
      if (n.length !== p.ids.length) {
        p.ids = n;
        ch = true;
      }
    });
    if (ch) saveLists(pl);
    return ok;
  }
  function addMany(songs) {
    // a song with the same title and chart as one already here is skipped; ids maps each input to its library song
    const list = all(),
      have = new Map(list.map(s => [s.title + '|' + s.music, s.id]));
    let added = 0;
    const ids = [];
    songs.forEach(s => {
      const k = s.title + '|' + s.music;
      if (have.has(k)) {
        ids.push(have.get(k));
        return;
      }
      const n = normSong(Object.assign({}, s, { id: uid(), created: Date.now() }));
      list.push(n);
      have.set(k, n.id);
      ids.push(n.id);
      added++;
    });
    return { added, ids, ok: saveAll(list) };
  }
  function duplicate(id, listId) {
    // a copy of the song, placed right after the original in the playlist it was copied from
    const s = get(id);
    if (!s) return null;
    const titles = new Set(all().map(x => x.title)),
      base = s.title.replace(/ \(copy(?: \d+)?\)$/, '');
    let t = base + ' (copy)',
      n = 2;
    while (titles.has(t)) t = base + ' (copy ' + n++ + ')';
    const c = normSong(Object.assign({}, s, { id: uid(), title: t, created: Date.now() }));
    if (!save(c)) return null;
    if (listId) {
      const pl = lists(),
        p = pl.find(x => x.id === listId);
      if (p) {
        const i = p.ids.indexOf(id);
        p.ids.splice(i < 0 ? p.ids.length : i + 1, 0, c.id);
        saveLists(pl);
      }
    }
    return c;
  }

  // ------------------------------------------------------------------ playlists
  // Stored as ct1.playlists: [{ id, name, ids: [song ids in order], created }]. A song can sit in many playlists;
  // the library (All songs) holds every song once.
  function normList(p) {
    if (!p || typeof p !== 'object') return null;
    return {
      id: p.id || uid(),
      name: String(p.name || 'Playlist'),
      ids: Array.isArray(p.ids) ? p.ids.filter((x, i, a) => typeof x === 'string' && a.indexOf(x) === i) : [],
      created: p.created || Date.now()
    };
  }
  function lists() {
    return (store().get('playlists', []) || []).map(normList).filter(Boolean);
  }
  function saveLists(pl) {
    return store().set('playlists', pl);
  }
  function getList(id) {
    return lists().find(p => p.id === id) || null;
  }
  function listByName(name) {
    const n = String(name).trim().toLowerCase();
    return lists().find(p => p.name.trim().toLowerCase() === n) || null;
  }
  function listSongs(id) {
    const p = getList(id);
    if (!p) return [];
    const m = new Map(all().map(s => [s.id, s]));
    return p.ids.map(x => m.get(x)).filter(Boolean);
  }
  function createList(name, ids) {
    const pl = lists(),
      p = normList({ name: String(name || '').trim() || 'New playlist', ids: ids || [] });
    pl.push(p);
    return saveLists(pl) ? p : null;
  }
  function editList(id, fn) {
    const pl = lists(),
      p = pl.find(x => x.id === id);
    if (!p) return null;
    const r = fn(p, pl);
    saveLists(pl);
    return r === undefined ? p : r;
  }
  function renameList(id, name) {
    return editList(id, p => {
      p.name = String(name || '').trim() || p.name;
    });
  }
  function deleteList(id) {
    return saveLists(lists().filter(p => p.id !== id));
  }
  function dupList(id) {
    const src = getList(id);
    if (!src) return null;
    const names = new Set(lists().map(p => p.name));
    let t = src.name + ' copy',
      n = 2;
    while (names.has(t)) t = src.name + ' copy ' + n++;
    const pl = lists(),
      c = normList({ name: t, ids: src.ids.slice() }),
      i = pl.findIndex(p => p.id === id);
    pl.splice(i + 1, 0, c);
    return saveLists(pl) ? c : null;
  }
  // add songs to a playlist (end), skipping ones already there; returns how many were added
  function addToList(id, songIds) {
    let n = 0;
    editList(id, p => {
      [].concat(songIds).forEach(x => {
        if (p.ids.indexOf(x) < 0) {
          p.ids.push(x);
          n++;
        }
      });
    });
    return n;
  }
  function removeFromList(id, songIds) {
    const drop = new Set([].concat(songIds));
    return editList(id, p => {
      p.ids = p.ids.filter(x => !drop.has(x));
    });
  }
  function moveToList(from, to, songIds) {
    if (from === to) return 0;
    const n = addToList(to, songIds);
    removeFromList(from, songIds);
    return n;
  }
  function moveInList(id, songId, delta) {
    return editList(id, p => {
      const i = p.ids.indexOf(songId);
      if (i < 0) return;
      const j = delta === -Infinity ? 0 : delta === Infinity ? p.ids.length - 1 : Math.max(0, Math.min(p.ids.length - 1, i + delta));
      p.ids.splice(i, 1);
      p.ids.splice(j, 0, songId);
    });
  }
  function listsOf(songId) {
    return lists().filter(p => p.ids.indexOf(songId) >= 0);
  }
  // import: each named group becomes a playlist (a playlist with the same name gets the new songs added)
  function importGroups(groups, fallbackList) {
    let added = 0,
      total = 0,
      ok = true;
    const made = [],
      into = [],
      allIds = [];
    groups.forEach(g => {
      const r = addMany(g.songs);
      added += r.added;
      total += g.songs.length;
      ok = ok && r.ok;
      r.ids.forEach(x => allIds.push(x));
      if (g.name) {
        const ex = listByName(g.name);
        if (ex) {
          addToList(ex.id, r.ids);
          into.push(ex);
        } else {
          const p = createList(g.name, r.ids);
          if (p) made.push(p);
        }
      } else if (fallbackList) addToList(fallbackList, r.ids);
    });
    return { added, total, ok, made, into, ids: allIds };
  }

  CT.songs = {
    parseChord,
    chordParts,
    chordText,
    prettyQual,
    pcOf,
    keyInfo,
    keyName,
    flatsFor,
    spellPC,
    transposeRaw,
    parseChart,
    serializeChart,
    resolveBars,
    playOrder,
    songTimeline,
    TS_BEATS,
    tsLabel,
    decodeLink,
    encodeLink,
    importText,
    exportHTML,
    sortSongs,
    unpackMusic,
    packMusic,
    composerDisplay,
    composerSorted,
    recent,
    remember,
    normSong,
    styleFor,
    defaultBpm,
    all,
    get,
    save,
    remove,
    addMany,
    saveAll,
    uid,
    duplicate,
    beatCell,
    cellsForBar,
    spreadBar,
    setBeat,
    cellAt,
    snapOrig,
    changedFromOrig,
    revertToOrig,
    lists,
    saveLists,
    getList,
    listByName,
    listSongs,
    createList,
    renameList,
    deleteList,
    dupList,
    addToList,
    removeFromList,
    moveToList,
    moveInList,
    listsOf,
    importGroups
  };
  if (typeof module !== 'undefined') module.exports = CT;
})();
