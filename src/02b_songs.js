'use strict';
var CT = (typeof CT !== 'undefined') ? CT : {};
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
  const pcOf = s => { if (!s || !(s[0] in NAT)) return null; let p = NAT[s[0]]; if (s[1] === 'b') p--; else if (s[1] === '#') p++; return mod(p, 12); };

  // ------------------------------------------------------------------ chord symbols
  // Accepts chart spelling (C-7, C^7, Ch7, Co7, C7b9, C-^7, Bb/D) and common spelling (Cm7, Cmaj7, Cdim, Cø, CΔ7).
  function normQual(q) {
    return q.replace(/maj|Maj|MA|Δ|M(?=\d|$)/g, '^').replace(/min|mi|m(?!a)/g, '-').replace(/ø/g, 'h').replace(/dim|°/g, 'o').replace(/aug/g, '+').replace(/−|–/g, '-');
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
    let third = 4, fifth = 7, seventh = null;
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
    const root = m[1] === 'W' ? null : pcOf(m[1]), bass = m[3] ? pcOf(m[3]) : null;
    const t = tonesOf(q);
    return { raw: m[1] + q + (m[3] ? '/' + m[3] : ''), rootName: m[1], q, root: root == null ? bass : root, bass, bassName: m[3] || null, alt: m[4] || null,
      third: t.third, fifth: t.fifth, seventh: t.seventh, band: bandQual(q) };
  }
  // Display parts: root letter, accidental, quality (superscript) and bass. ^ is shown as Δ, - as −, h as ø, o as °.
  const ACC = { b: '♭', '#': '♯' };
  function prettyQual(q) {
    return q.replace(/\^/g, 'Δ').replace(/-/g, 'm').replace(/h/g, 'ø').replace(/o/g, '°').replace(/b(?=\d)/g, '♭').replace(/#/g, '♯').replace(/^Δ$/, 'Δ');
  }
  function chordParts(c) {
    if (!c) return null;
    const rn = c.rootName === 'W' ? '' : c.rootName;
    return { root: rn[0] || '', acc: ACC[rn[1]] || '', qual: prettyQual(c.q), bass: c.bassName ? c.bassName[0] + (ACC[c.bassName[1]] || '') : '' };
  }
  function chordText(c) { if (!c) return 'N.C.'; const p = chordParts(c); return p.root + p.acc + p.qual + (p.bass ? '/' + p.bass : ''); }
  // ------------------------------------------------------------------ transposing
  function spellPC(pc, flats) { return (flats ? FLAT : SHARP)[mod(pc, 12)]; }
  const FLAT_KEYS = new Set([5, 10, 3, 8, 1, 6]); // F Bb Eb Ab Db Gb (major); minor keys use their relative major
  function keyInfo(key) {
    const minor = /-$|m$/.test(key || ''), pc = pcOf(key || 'C');
    return { pc: pc == null ? 0 : pc, minor };
  }
  function flatsFor(pc, minor) { const rel = minor ? mod(pc + 3, 12) : pc; return FLAT_KEYS.has(rel) || rel === 5; }
  function keyName(pc, minor) { return spellPC(pc, flatsFor(pc, minor)) + (minor ? '-' : ''); }
  function transposeRaw(raw, semis, flats) {
    if (!semis) return raw;
    return raw.replace(/(^|\/)([A-G][b#]?)/g, (all, pre, n) => pre + spellPC(pcOf(n) + semis, flats));
  }

  // ------------------------------------------------------------------ chart text
  // Bar: { start:'|'|'['|'{', end:'|'|']'|'}'|'Z', cells:[cell], ts, section, ending, segno, coda, codaAt, fermata,
  //        text, ys, filler }. Cell: null (empty) | {c: chord} | {x:1} (repeat bar) | {r:1} (repeat two bars) |
  //        {n:1} (no chord) | {p:1} (slash). Chord cells may carry small:true.
  const CHORD_RE = /^([A-GW][b#]?)((?:sus|alt|add|maj|dim|aug|[+\-^\dhob#])*)(\*[^*]*\*)?(\/[A-G][#b]?)?(\([^)]*\))?/;
  function newBar() { return { start: '|', end: '|', cells: [] }; }
  const hasContent = b => b.cells.length || b.ts || b.section || b.ending || b.segno || b.coda || b.text || b.fermata;
  function parseChart(str) {
    const bars = []; let cur = newBar(), small = false, ys = 0, i = 0;
    const push = endCh => {
      if (hasContent(cur)) {
        cur.end = endCh || '|';
        if (!endCh && cur.cells.every(c => c == null) && !cur.ts && !cur.section && !cur.text && !cur.segno && !cur.coda && !cur.ending) cur.filler = true;
        bars.push(cur);
      } else if (endCh && endCh !== '|' && bars.length && !bars[bars.length - 1].filler) bars[bars.length - 1].end = endCh;
      cur = newBar(); if (ys) { cur.ys = ys; ys = 0; }
    };
    while (i < str.length) {
      const ch = str[i];
      if (ch === '{' || ch === '[') { push(null); cur.start = ch; if (ys) { cur.ys = ys; ys = 0; } i++; continue; }
      if (ch === '|' || ch === ']' || ch === '}' || ch === 'Z') { push(ch); i++; continue; }
      if (ch === 'T' && /^\d\d/.test(str.slice(i + 1, i + 3))) { cur.ts = str.slice(i + 1, i + 3); i += 3; continue; }
      if (ch === '*' && i + 1 < str.length) { const s = str[i + 1]; if (s !== ' ') cur.section = s; i += 2; continue; }
      if (ch === 'N' && /\d/.test(str[i + 1] || '')) { const n = +str[i + 1]; if (n > 0) cur.ending = n; i += 2; continue; }
      if (ch === '<') { const j = str.indexOf('>', i); const t = str.slice(i + 1, j < 0 ? str.length : j).replace(/^\*\d+/, '').trim(); if (t) cur.text = cur.text ? cur.text + ' ' + t : t; i = j < 0 ? str.length : j + 1; continue; }
      if (ch === 'S') { cur.segno = true; i++; continue; }
      if (ch === 'Q') { cur.coda = true; cur.codaAt = cur.cells.some(c => c != null) ? 'end' : 'start'; i++; continue; }
      if (ch === 'f') { cur.fermata = true; i++; continue; }
      if (ch === 'Y') { ys++; i++; continue; }
      if (ch === 's') { small = true; i++; continue; }
      if (ch === 'l') { small = false; i++; continue; }
      if (ch === ',' || ch === 'U') { i++; continue; }
      if (ch === ' ') { cur.cells.push(null); i++; continue; }
      if (ch === 'x') { cur.cells.push({ x: 1 }); i++; continue; }
      if (ch === 'r') { cur.cells.push({ r: 1 }); i++; continue; }
      if (ch === 'n') { cur.cells.push({ n: 1 }); i++; continue; }
      if (ch === 'p') { cur.cells.push({ p: 1 }); i++; continue; }
      const m = CHORD_RE.exec(str.slice(i));
      if (m && m[0].length) {
        const raw = m[1] + m[2] + (m[4] || ''), c = parseChord(raw);
        if (c) { if (m[5]) c.alt = m[5].slice(1, -1); cur.cells.push(small ? { c, small: true } : { c }); }
        i += m[0].length; continue;
      }
      i++; // unknown character
    }
    push(null);
    return bars;
  }
  function cellStr(cell) {
    if (!cell) return ' ';
    if (cell.x) return 'x'; if (cell.r) return 'r'; if (cell.n) return 'n'; if (cell.p) return 'p';
    return cell.c.raw + (cell.c.alt ? '(' + cell.c.alt + ')' : '');
  }
  function serializeChart(bars) {
    let out = '', prevEnd = null, small = false;
    bars.forEach((b, k) => {
      // opening bar line: shared with the previous bar's closing line unless this bar opens a repeat or section
      if (b.start === '{' || b.start === '[') out += b.start;
      else if (prevEnd == null || prevEnd === 'Z' || prevEnd === '}' || prevEnd === ']') { if (!b.filler && prevEnd == null) out += '|'; }
      if (b.ys) out += 'Y'.repeat(b.ys);
      if (b.ts) out += 'T' + b.ts;
      if (b.section) out += '*' + b.section;
      if (b.ending) out += 'N' + b.ending;
      if (b.segno) out += 'S';
      if (b.coda && b.codaAt !== 'end') out += 'Q';
      if (b.text) out += '<' + b.text + '>';
      b.cells.forEach((c, i) => {
        const isSmall = !!(c && c.small);
        if (c && c.c && isSmall !== small) { out += isSmall ? 's' : 'l'; small = isSmall; }
        out += cellStr(c);
        const nx = b.cells[i + 1];
        if (c && c.c && nx) out += ',';
      });
      if (b.coda && b.codaAt === 'end') out += 'Q';
      if (b.fermata) out += 'f';
      if (!b.filler) out += b.end || '|';
      prevEnd = b.filler ? prevEnd : (b.end || '|');
      if (k === bars.length - 1 && small) out += 'l';
    });
    return out;
  }

  // ------------------------------------------------------------------ beats and chords per bar
  const TS_BEATS = { '44': 4, '34': 3, '24': 2, '54': 5, '64': 6, '74': 7, '22': 4, '32': 6, '68': 3, '58': 3, '78': 4, '98': 5, '12': 6 };
  function tsLabel(ts) { return ts === '12' ? [12, 8] : [ts[0], ts[1]]; }
  // Each bar's beats and its chord changes [{b, chord}] in quarter-note beats, before repeats are resolved.
  function barSlots(bar, beats) {
    const cells = bar.cells, n = cells.length;
    const pts = []; cells.forEach((c, i) => { if (c && (c.c || c.n)) pts.push({ i, chord: c.n ? null : c.c }); });
    if (!pts.length) return null;
    let beatsAt;
    if (n === beats) beatsAt = pts.map(p => p.i);
    else {
      beatsAt = pts.map(p => Math.round(p.i * beats / Math.max(1, n)));
      const bad = beatsAt.some((b, k) => (k && b <= beatsAt[k - 1]) || b >= beats) || beatsAt[0] !== 0;
      if (bad) {
        const k = pts.length;
        if (k === 1) beatsAt = [0];
        else if (k === 2) beatsAt = [0, Math.ceil(beats / 2)];
        else if (k === 3 && beats === 4) beatsAt = [0, 2, 3];
        else beatsAt = pts.map((p, j) => Math.min(beats - 1, Math.floor(j * beats / k)));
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
    let ts = '44', last = null;
    const res = [];
    bars.forEach((bar, i) => {
      if (bar.ts) ts = bar.ts;
      const beats = TS_BEATS[ts] || 4;
      let slots = null;
      const only = bar.cells.filter(c => c != null);
      if (only.length && only.every(c => c.x)) slots = res[i - 1] ? res[i - 1].slots : null;
      else if (only.length && only.every(c => c.r)) { slots = res[i - 2] ? res[i - 2].slots : null; bar._r = true; }
      else if (!only.length && i > 0 && bars[i - 1]._r) slots = res[i - 2] ? res[i - 2].slots : null;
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
    bars.forEach(b => { delete b._r; });
    return res;
  }

  // ------------------------------------------------------------------ play order
  const DS_RE = /D\.?\s?S\.?|Dal Segno/i, DC_RE = /D\.?\s?C\.?|Da Capo/i;
  function repeatTimes(bars, from, to) {
    for (let j = from; j <= to; j++) { const m = /(\d+)\s*x\b|(\d+)\s*times/i.exec(bars[j].text || ''); if (m) return Math.max(2, +(m[1] || m[2])); }
    let maxEnd = 0; for (let j = from; j <= Math.min(bars.length - 1, to + 12); j++) if (bars[j].ending) maxEnd = Math.max(maxEnd, bars[j].ending);
    return Math.max(2, maxEnd);
  }
  // The bar indexes in the order a band plays them (fillers are skipped).
  function playOrder(bars) {
    const n = bars.length, order = [];
    const real = i => i < n && !bars[i].filler;
    const segnoIdx = bars.findIndex(b => b.segno);
    const qs = []; bars.forEach((b, i) => { if (b.coda) qs.push(i); });
    let toCoda = -1, codaIdx = -1;
    if (qs.length >= 2) { toCoda = qs[0]; codaIdx = qs[qs.length - 1]; }
    else if (qs.length === 1) {
      // one sign: a coda that starts a line after a final bar line, or a "to coda" point
      const i = qs[0]; if (i > 0 && (bars[i - 1].end === 'Z' || bars[i].ys)) codaIdx = i; else toCoda = i;
    }
    if (codaIdx < 0) { const k = bars.findIndex((b, i) => i > toCoda && /coda/i.test(b.text || '') && !/al coda/i.test(b.text || '')); if (k >= 0) codaIdx = k; }
    let i = 0, pass = 1, repStart = 0, jumped = false, alCoda = false, alFine = false, guard = 0, back = false;
    while (i < n && guard++ < 4000) {
      const b = bars[i];
      if (!real(i)) { i++; continue; }
      if (b.start === '{' && !back) { repStart = i; pass = 1; }
      back = false;
      if (b.ending && b.ending !== pass) {
        // skip this ending: to the bar after its closing repeat, or to the next ending
        let j = i; do { j++; } while (j < n && !(bars[j - 1].end === '}') && !bars[j].ending && !bars[j].section && bars[j].start !== '{' && bars[j].start !== '[');
        if (j === i + 1 && bars[i].end !== '}' && j < n && bars[j].ending === b.ending) j++;
        i = j; continue;
      }
      order.push(i);
      if (alCoda && i === toCoda && codaIdx > i) { alCoda = false; i = codaIdx; continue; }
      if (alFine && /fine/i.test(b.text || '') && !DS_RE.test(b.text) && !DC_RE.test(b.text)) break;
      if (b.end === '}' && !(jumped && i < (codaIdx < 0 ? n : codaIdx))) {
        const times = repeatTimes(bars, repStart, i);
        if (pass < times) { pass++; i = repStart; back = true; continue; }
        pass = 1;
      }
      const t = b.text || '';
      if (!jumped && (DS_RE.test(t) || DC_RE.test(t))) {
        jumped = true; alCoda = /coda/i.test(t); alFine = /fine/i.test(t);
        if (alCoda && toCoda < 0 && codaIdx >= 0) toCoda = bars.findIndex(x => /to coda/i.test(x.text || ''));
        pass = 1; back = true; i = DS_RE.test(t) && segnoIdx >= 0 ? segnoIdx : 0; repStart = i; continue;
      }
      if (b.end === 'Z') break;
      i++;
    }
    return order;
  }
  // Timeline of a song: one entry per played bar, with beats and chord segments.
  function songTimeline(song, o) {
    o = o || {};
    const bars = parseChart(song.music), res = resolveBars(bars), order = playOrder(bars);
    const semis = o.transpose || 0, flats = o.flats;
    const xp = c => { if (!c || !semis) return c; const t = parseChord(transposeRaw(c.raw, semis, flats)); if (t && c.alt) t.alt = c.alt; return t; };
    const reps = Math.max(1, o.repeats || 1), out = [];
    for (let r = 0; r < reps; r++) order.forEach(bi => {
      const rb = res[bi];
      out.push({ bar: bi, chorus: r, beats: rb.beats, segs: rb.segs.map(s => ({ b: s.b, d: s.d, chord: xp(s.chord) })) });
    });
    return { bars, res, order, list: out };
  }

  // ------------------------------------------------------------------ shared links
  function descramble(s) {
    const ob = p => { const a = p.split(''); for (let i = 0; i < 5; i++) { a[49 - i] = p[i]; a[i] = p[49 - i]; } for (let i = 10; i < 24; i++) { a[49 - i] = p[i]; a[i] = p[49 - i]; } return a.join(''); };
    let r = ''; while (s.length > 51) { r += ob(s.slice(0, 50)); s = s.slice(50); }
    return r + s;
  }
  function scramble(s) {
    // the 50-character block swap is its own inverse
    const ob = p => { const a = p.split(''); for (let i = 0; i < 5; i++) { a[49 - i] = p[i]; a[i] = p[49 - i]; } for (let i = 10; i < 24; i++) { a[49 - i] = p[i]; a[i] = p[49 - i]; } return a.join(''); };
    let r = ''; while (s.length > 51) { r += ob(s.slice(0, 50)); s = s.slice(50); }
    return r + s;
  }
  const PREFIX = '1r34LbKcu7';
  function unpackMusic(m) {
    if (m.startsWith(PREFIX)) m = descramble(m.slice(PREFIX.length));
    return m.replace(/Kcl/g, '| x').replace(/LZ/g, ' |').replace(/XyQ/g, '   ');
  }
  function packMusic(m) { return PREFIX + scramble(m.replace(/ \|/g, 'LZ').replace(/\| x/g, 'Kcl').replace(/   /g, 'XyQ')); }
  const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
  function decodeLink(url) {
    let s = String(url).trim();
    try { s = decodeURIComponent(s); } catch (e) { s = s.replace(/%20/g, ' '); }
    const m = /^(irealb|irealbook):\/\/(.*)$/s.exec(s); if (!m) return null;
    const scrambled = m[1] === 'irealb';
    let parts = m[2].split('===');
    let playlist = null;
    if (parts.length > 1) playlist = parts.pop();
    const songs = [];
    parts.forEach(p => {
      if (!p) return;
      const f = p.split('=');
      let song;
      if (scrambled) {
        // Title = Composer = (unused) = Style = Key = (unused) = Music = Band style = Tempo = Repeats
        song = { title: f[0], composer: f[1], style: f[3], key: f[4], music: unpackMusic(f[6] || ''), comp: f[7] || '', bpm: +f[8] || 0, repeats: +f[9] || 0 };
      } else {
        // Title = Composer = Style = Key = n = Music
        song = { title: f[0], composer: f[1], style: f[2], key: f[3], music: unpackMusic(f[5] || f[4] || ''), comp: '', bpm: 0, repeats: 0 };
      }
      if (song.title && song.music) songs.push(song);
    });
    return { playlist, songs };
  }
  function composerDisplay(c) {
    // charts store "Last First"; show "First Last" for two-word names
    c = (c || '').trim(); const w = c.split(/\s+/);
    return w.length === 2 && !/[()&,-]/.test(c) ? w[1] + ' ' + w[0] : c;
  }
  // Every song in a shared chart file (HTML export), a pasted link, or a text with several links.
  function importText(text) {
    const out = [], lists = [];
    const re = /(irealb(?:ook)?:\/\/[^"'<>\s]+)/g; let m;
    const t = String(text).replace(/&amp;/g, '&');
    while ((m = re.exec(t))) { const d = decodeLink(m[1]); if (d) { d.songs.forEach(s => out.push(s)); if (d.playlist) lists.push(d.playlist); } }
    return { songs: out.map(s => normSong(s)), playlists: lists };
  }
  // The song as first imported or created, kept so the editor can revert to it.
  const ORIG_KEYS = ['title', 'composer', 'style', 'key', 'music', 'comp', 'bpm', 'repeats'];
  function snapOrig(s) { const o = {}; ORIG_KEYS.forEach(k => { o[k] = s[k] == null ? '' : s[k]; }); return o; }
  function changedFromOrig(s) { return !!s.orig && ORIG_KEYS.some(k => String(s.orig[k] == null ? '' : s.orig[k]) !== String(s[k] == null ? '' : s[k])); }
  function revertToOrig(s) { if (s.orig) ORIG_KEYS.forEach(k => { s[k] = s.orig[k]; }); return s; }
  function normSong(s) {
    const n = {
      id: s.id || uid(), title: s.title || 'Untitled', composer: s.composer || '', style: s.style || '', key: s.key || 'C',
      music: s.music || '', comp: s.comp || '', bpm: s.bpm || 0, repeats: s.repeats || 0,
      band: s.band || null, tempo: s.tempo || 0, reps: s.reps || 0, tr: s.tr || 0, created: s.created || Date.now(), updated: s.updated || Date.now()
    };
    n.orig = s.orig && typeof s.orig === 'object' ? snapOrig(s.orig) : snapOrig(n);
    return n;
  }
  function encodeLink(songs, playlist) {
    const enc = s => [s.title, s.composer || 'Unknown', '', s.style || 'Medium Swing', s.key || 'C', '', packMusic(s.music), s.comp || '', s.bpm || 0, s.repeats || 0].join('=');
    let body = songs.map(enc).join('===');
    if (songs.length > 1 || playlist) body += '===' + (playlist || 'targetnote');
    return 'irealb://' + encodeURIComponent(body).replace(/%3D/g, '=').replace(/%2F/g, '/');
  }

  // ------------------------------------------------------------------ editing by beat
  // Cell index that holds a beat: one cell per beat when the counts match, otherwise the nearest cell
  // (the reverse of the mapping barSlots uses, so a chord placed on a beat is read back on that beat).
  function beatCell(n, beats, beat) { return n === beats ? beat : Math.min(n - 1, Math.round(beat * n / beats)); }
  // The beat a cell falls on, for drawing beat slots under a bar.
  function cellsForBar(bar, beats) { const n = bar.cells.length; return n >= beats && n ? n : (beats <= 4 ? 4 : beats); }
  // Rewrite a bar so each beat has its own cell: repeat signs and short bars become explicit chords.
  function spreadBar(bars, i) {
    const res = resolveBars(bars), b = bars[i], beats = res[i].beats;
    const only = b.cells.filter(c => c != null);
    const isRep = only.length && only.every(c => c.x || c.r);
    const twoBar = only.length && only.every(c => c.r);
    if (!isRep && b.cells.length >= beats) return beats;
    const fromSegs = (bar, r) => {
      const L = cellsForBar({ cells: [] }, r.beats), cells = new Array(L).fill(null);
      r.segs.forEach(sg => { cells[beatCell(L, r.beats, sg.b)] = sg.chord ? { c: parseChord(sg.chord.raw) } : { n: 1 }; });
      bar.cells = cells;
    };
    if (isRep) {
      fromSegs(b, res[i]);
      // the bar after a two-bar repeat sign is part of it
      if (twoBar && bars[i + 1] && !bars[i + 1].cells.some(c => c != null)) { fromSegs(bars[i + 1], res[i + 1]); delete bars[i + 1].filler; }
    } else {
      const L = cellsForBar(b, beats), cells = new Array(L).fill(null);
      (res[i].slots || []).forEach(sl => { if (!sl.hold) cells[beatCell(L, beats, sl.b)] = sl.chord ? { c: sl.chord } : { n: 1 }; });
      b.cells = cells;
    }
    delete b.filler;
    return beats;
  }
  // Put a cell (chord, N.C., or null to clear) on one beat of bar i.
  function setBeat(bars, i, beat, cell) {
    const beats = spreadBar(bars, i), b = bars[i];
    b.cells[beatCell(b.cells.length, beats, Math.max(0, Math.min(beats - 1, beat)))] = cell;
    return b;
  }
  // The cell on a beat (null when the beat has nothing written on it).
  function cellAt(bar, beats, beat) {
    const only = bar.cells.filter(c => c != null);
    if (only.length && only.every(c => c.x || c.r)) return beat === 0 ? only[0] : null;
    const n = bar.cells.length; if (!n) return null;
    if (n < beats) { const sl = barSlots(bar, beats) || []; const f = sl.find(x => x.b === beat && !x.hold); return f ? (f.chord ? { c: f.chord } : { n: 1 }) : null; }
    return bar.cells[beatCell(n, beats, beat)] || null;
  }

  // ------------------------------------------------------------------ our band style for a chart style
  function styleFor(song) {
    const s = ((song.comp || '') + ' ' + (song.style || '')).toLowerCase();
    if (/r&b|rnb|soul|neo|gospel|pop|ballad(?!.*swing)|slow rock/.test(s) && !/swing|jazz/.test(s)) return 'rnb';
    if (/funk|disco|rock|reggae|shuffle(?!.*swing)/.test(s)) return 'funk';
    if (/bossa|latin|samba|lo-?fi|hip|afro|cuban|salsa|bolero|calypso/.test(s)) return 'lofi';
    return 'jazz';
  }
  function defaultBpm(song) {
    if (song.bpm) return song.bpm;
    const s = (song.style || '').toLowerCase();
    if (/up|fast/.test(s)) return 200; if (/ballad|slow/.test(s)) return 66; if (/bossa|latin/.test(s)) return 130;
    return 120;
  }

  // ------------------------------------------------------------------ library store
  const store = () => CT.store;
  function all() { return (store().get('songs', []) || []).map(normSong); }
  function saveAll(list) { return store().set('songs', list); }
  function get(id) { return all().find(s => s.id === id) || null; }
  function save(song) {
    const list = all(); const i = list.findIndex(s => s.id === song.id);
    song.updated = Date.now();
    if (i >= 0) list[i] = song; else list.push(song);
    return saveAll(list);
  }
  function remove(id) { return saveAll(all().filter(s => s.id !== id)); }
  function addMany(songs) {
    // a song with the same title and chart as one already here is skipped
    const list = all(), have = new Set(list.map(s => s.title + '|' + s.music));
    let added = 0;
    songs.forEach(s => { if (have.has(s.title + '|' + s.music)) return; have.add(s.title + '|' + s.music); list.push(normSong(Object.assign({}, s, { id: uid() }))); added++; });
    return { added, ok: saveAll(list) };
  }

  CT.songs = {
    parseChord, chordParts, chordText, prettyQual, pcOf, keyInfo, keyName, flatsFor, spellPC, transposeRaw,
    parseChart, serializeChart, resolveBars, playOrder, songTimeline, TS_BEATS, tsLabel,
    decodeLink, encodeLink, importText, unpackMusic, packMusic, composerDisplay, normSong, styleFor, defaultBpm,
    all, get, save, remove, addMany, saveAll, uid,
    beatCell, cellsForBar, spreadBar, setBeat, cellAt, snapOrig, changedFromOrig, revertToOrig
  };
  if (typeof module !== 'undefined') module.exports = CT;
})();
