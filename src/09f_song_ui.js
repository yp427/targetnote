'use strict';
// Lead sheets screens: library, chart view with a play bar, chart editor, import and share, song practice.
// Lives in its own full-screen layer (#songroot) over the app; the shared sheet layer shows the band options.
(function () {
  const S = CT.songs, U = CT.ui, { $, esc } = U, K = CT.kit, I = K.I, mod = (n, m) => ((n % m) + m) % m;
  const A = window.A;
  const P = {
    note: '<path d="M4 4h16v16H4z"/><path d="M4 9h16M4 14h16M9 4v16M14 4v16"/>',
    sheet: '<path d="M6 3h9l4 4v14H6z"/><path d="M14 3v5h5"/><path d="M9 12h7M9 16h5"/>',
    import: '<path d="M12 3v12M7 10l5 5 5-5"/><path d="M4 17v3h16v-3"/>',
    share: '<path d="M12 15V3M7 8l5-5 5 5"/><path d="M5 12v8h14v-8"/>',
    edit: '<path d="M4 20h4L19 9l-4-4L4 16z"/><path d="M13.5 6.5l4 4"/>',
    trash: '<path d="M4 7h16M10 7V4h4v3M6 7l1 13h10l1-13"/>',
    stop: '<rect x="6" y="6" width="12" height="12" rx="2" fill="currentColor" stroke="none"/>',
    mixer: '<path d="M4 6h9M17 6h3M4 12h3M11 12h9M4 18h11M19 18h1"/><circle cx="15" cy="6" r="2"/><circle cx="9" cy="12" r="2"/><circle cx="17" cy="18" r="2"/>',
    undo: '<path d="M9 14L4 9l5-5"/><path d="M4 9h10a6 6 0 0 1 0 12h-3"/>',
    search: '<circle cx="11" cy="11" r="6.5"/><path d="M16 16l4.5 4.5"/>',
    copy: '<rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V4H4v12h4"/>',
    file: '<path d="M6 3h9l4 4v14H6z"/><path d="M14 3v5h5"/>',
    info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v6"/><circle cx="12" cy="7.5" r=".8" fill="currentColor"/>',
    dup: '<rect x="8" y="8" width="12" height="12" rx="2"/><path d="M14 11v6M11 14h6M16 8V4H4v12h4"/>'
  };
  const Ic = (n, s) => P[n] ? `<svg class="ic" aria-hidden="true" width="${s || 22}" height="${s || 22}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${P[n]}</svg>` : I(n, s);
  const STYLE_NAME = id => (CT.STYLES[id] || CT.STYLES.jazz).name;
  const KEYS = ['C', 'Db', 'D', 'Eb', 'E', 'F', 'Gb', 'G', 'Ab', 'A', 'Bb', 'B'];
  const G = { view: null, id: null, edit: false, sel: null, undo: [], q: '', sheet: null, run: null, mode: null, toast: null };
  CT.songState = G;

  // ------------------------------------------------------------------ helpers
  const cur = () => G.id ? S.get(G.id) : null;
  function songView(song) {
    const ki = S.keyInfo(song.key), tr = song.tr || 0, pc = mod(ki.pc + tr, 12);
    return { tr, minor: ki.minor, keyPC: pc, flats: S.flatsFor(pc, ki.minor), keyText: S.spellPC(pc, S.flatsFor(pc, ki.minor)).replace('b', '♭').replace('#', '♯') + (ki.minor ? ' minor' : ' major'),
      style: song.band || S.styleFor(song), tempo: song.tempo || S.defaultBpm(song), reps: song.reps || 1 };
  }
  function saveSong(song, keepUndo) {
    const old = S.get(song.id);
    if (!keepUndo && old && old.music !== song.music) { G.undo.push(old.music); if (G.undo.length > 60) G.undo.shift(); }
    if (!S.save(song)) toast('Storage is full. The change was not saved.');
  }
  function toast(t, ms) { ms = ms || 3000; G.toast = { t, at: Date.now() }; draw(); setTimeout(() => { if (G.toast && Date.now() - G.toast.at >= ms - 100) { G.toast = null; draw(); } }, ms); }
  function root() {
    let r = $('#songroot');
    if (!r) { r = document.createElement('div'); r.id = 'songroot'; r.hidden = true; $('#app').appendChild(r); }
    return r;
  }

  // ------------------------------------------------------------------ library
  function libHTML() {
    const list = S.all().sort((a, b) => a.title.localeCompare(b.title)), q = G.q.trim().toLowerCase();
    const shown = q ? list.filter(s => (s.title + ' ' + s.composer + ' ' + s.style).toLowerCase().indexOf(q) >= 0) : list;
    let h = `<div class="sgtop"><button class="iconbtn" data-act="sg-close" aria-label="Back">${I('back', 20)}</button><h1 class="grow">Lead sheets</h1><button class="iconbtn" data-act="sg-import" aria-label="Import">${Ic('import', 20)}</button><button class="iconbtn" data-act="sg-new" aria-label="New song">${I('plus', 20)}</button></div>`;
    h += `<div class="sgscroll">`;
    if (list.length > 6) h += `<label class="sgsearch">${Ic('search', 18)}<input id="sgq" type="search" placeholder="Search" value="${esc(G.q)}" autocomplete="off"></label>`;
    if (!list.length) h += `<div class="sgempty"><span class="pico big">${Ic('sheet', 44)}</span><b>No songs yet</b><div class="small">Import a chart file or link, or write a new chart.</div><div class="row" style="justify-content:center;margin-top:14px"><button class="btn primary" data-act="sg-import">${Ic('import', 18)}Import</button><button class="btn" data-act="sg-new">${I('plus', 18)}New</button></div></div>`;
    else h += `<div class="sglist">${shown.map(s => { const v = songView(s); return `<button class="sgrow" data-act="sg-open" data-id="${esc(s.id)}"><div class="grow"><b>${esc(s.title)}</b><div class="small">${esc(S.composerDisplay(s.composer))}</div></div><div class="sgmeta"><span>${esc(v.keyText.replace(' major', '').replace(' minor', 'm'))}</span><span class="small">${esc(STYLE_NAME(v.style))}</span></div></button>`; }).join('')}</div>`;
    if (list.length) h += `<div class="small sgcount">${list.length} song${list.length === 1 ? '' : 's'}</div>`;
    return h + '</div>';
  }

  // ------------------------------------------------------------------ chart view
  function chartWidth() { const r = $('#songroot'); return Math.min(760, (r && r.clientWidth) || window.innerWidth) - 16; }
  function chartView(song) {
    const v = songView(song), run = G.run && G.run.o.mode === 'listen' ? G.run : null, playing = run && run.status === 'running';
    let h = `<div class="sgtop"><button class="iconbtn" data-act="sg-back" aria-label="Back">${I('back', 20)}</button><div class="grow">${G.edit ? '<b class="sgedtitle">Editor</b>' : ''}</div>`;
    if (G.edit) h += `<button class="iconbtn" data-act="sg-undo" aria-label="Undo" ${G.undo.length ? '' : 'disabled'}>${Ic('undo', 20)}</button><button class="iconbtn" data-act="sg-meta" aria-label="Song details">${Ic('info', 20)}</button><button class="btn sm primary" data-act="sg-edit">Done</button>`;
    else h += `<div class="sgpills"><button data-act="sg-edit" aria-label="Edit chart">${Ic('edit', 20)}</button><button data-act="sg-share" aria-label="Share">${Ic('share', 20)}</button><button data-act="sg-delete" aria-label="Delete">${Ic('trash', 20)}</button></div>`;
    h += `</div><div class="sgscroll" id="sgscroll"><div class="sghead"><div class="sgst">${esc(song.style || '')}${song.style ? '<br>' : ''}<span>${esc(STYLE_NAME(v.style))}</span></div><div class="sgt"><b>${esc(song.title)}</b><span>${esc(S.composerDisplay(song.composer))}</span></div></div>`;
    const w = run && G.view === 'chart' ? run.where() : null;
    h += `<div id="sgchart">${CT.songChart.chartHTML(song, { width: chartWidth(), transpose: v.tr, flats: v.flats, edit: G.edit, sel: G.sel, beat: G.beat || 0, cur: w && !w.countIn ? run.items[w.k].bar : null })}</div>`;
    if (G.edit) h += `<div class="sgaddrow"><button class="btn sm" data-act="sg-addbars" data-n="4">${I('plus', 16)}4 bars</button><button class="btn sm" data-act="sg-addbars" data-n="1">${I('plus', 16)}1 bar</button></div>`;
    h += `</div>`;
    h += G.edit ? editPanel(song) : playBar(song, v, playing, run);
    return h;
  }
  function playBar(song, v, playing, run) {
    const paused = run && run.status === 'paused';
    return `<div class="sgbar"><div class="sgbrow"><button data-act="sg-tempo">${v.tempo} bpm</button><button data-act="sg-reps">${v.reps}×</button><button data-act="sg-key">${esc(v.keyText)}</button></div>
      <div class="sgbrow"><button data-act="sg-style">${esc(STYLE_NAME(v.style))}</button></div>
      <div class="sgbrow tr"><button data-act="sg-practice" aria-label="Practice over this song">${I('target', 26)}</button><button data-act="sg-stop" aria-label="Stop" ${run ? '' : 'class="dim"'}>${Ic('stop', 26)}</button><button class="play" data-act="sg-play" aria-label="${playing ? 'Pause' : 'Play'}">${I(playing ? 'pause' : 'play', 30)}</button><button data-act="sg-band" aria-label="Band options">${Ic('mixer', 26)}</button><button data-act="sg-edit" aria-label="Edit chart">${Ic('edit', 24)}</button></div></div>`;
  }

  // ------------------------------------------------------------------ editor
  const tsList = [['', 'Same'], ['44', '4/4'], ['34', '3/4'], ['24', '2/4'], ['54', '5/4'], ['64', '6/4'], ['68', '6/8'], ['12', '12/8']];
  const textList = [['', 'None'], ['D.S. al Coda', 'D.S. al Coda'], ['D.C. al Coda', 'D.C. al Coda'], ['D.S. al Fine', 'D.S. al Fine'], ['D.C. al Fine', 'D.C. al Fine'], ['Fine', 'Fine']];
  // The editor shows and takes chords in the key the song is played in; the chart keeps the written key.
  function shownKey(song) { const v = songView(song), ki = S.keyInfo(song.key); return { tr: v.tr, flats: v.flats, wflats: S.flatsFor(ki.pc, ki.minor) }; }
  const toShown = (song, raw) => { const k = shownKey(song); return k.tr ? S.transposeRaw(raw, k.tr, k.flats) : raw; };
  const toWritten = (song, raw) => { const k = shownKey(song); return k.tr ? S.transposeRaw(raw, -k.tr, k.wflats) : raw; };
  // A well-formed chord symbol: root, accidental, minor/major 7/dim/half-dim/aug, extension, sus, add, alt,
  // alterations, then a slash and one bass note.
  const CHORD_OK = /^[A-G][b#]?(?:-\^|-|\^|o|h|\+)?(?:69|6|7|9|11|13|2|5)?\+?(?:sus[24]?)?(?:add(?:2|4|9|11|13))?(?:alt)?(?:[b#](?:5|9|11|13))*(?:\/[A-G][b#]?)?$/;
  const chordOK = t => CHORD_OK.test(t);
  // Best guess at a chord from a symbol typed out of order: keep the root, its accidental, the quality marks,
  // the largest extension, sus/add/alt, alterations and one bass note, and put them in chart order.
  function guessChord(t) {
    const m = /^([A-G])([b#]*)(.*)$/.exec(t); if (!m) return null;
    let rest = m[3], bass = '';
    const sl = rest.indexOf('/');
    if (sl >= 0) { const bm = /([A-G])([b#]?)/.exec(rest.slice(sl + 1)); if (bm) bass = '/' + bm[1] + bm[2]; rest = rest.slice(0, sl); }
    const acc = m[2] ? m[2].slice(-1) : '';
    const alts = []; rest = rest.replace(/[b#](5|9|11|13)/g, a => { if (alts.indexOf(a) < 0) alts.push(a); return ' '; });
    const has = re => re.test(rest);
    const sus = has(/sus/) ? 'sus' : '', add = has(/add/) ? 'add9' : '', alt = has(/alt/) ? 'alt' : '';
    rest = rest.replace(/sus|add|alt/g, ' ');
    let q = has(/h/) ? 'h' : has(/o/) ? 'o' : has(/-/) && has(/\^/) ? '-^' : has(/\^/) ? '^' : has(/-/) ? '-' : has(/\+/) ? '+' : '';
    const nums = (rest.match(/\d+/g) || []).join('');
    let ext = '';
    if (/69|96/.test(nums) && !/[79]{2}|1/.test(nums.replace(/69|96/, ''))) ext = '69';
    else ['13', '11', '9', '7', '6', '2', '5'].some(e => { if (nums.indexOf(e) >= 0) { ext = e; return true; } return false; });
    if (q === 'h' || q === 'o') { if (ext && ext !== '7') ext = '7'; }
    let g = m[1] + acc + q + ext + sus + (add && !ext ? add : '') + alt + alts.join('') + bass;
    if (!chordOK(g)) g = m[1] + acc + q + ext + bass;
    if (!chordOK(g)) g = m[1] + acc + q;
    return chordOK(g) ? g : m[1] + acc;
  }
  const FORMAT_TIP = 'Write a chord as root, sharp or flat, quality, extension, then /bass. For example F♯m9, B♭7♭9, CΔ7/E.';
  function barText(b, song) {
    if (!b) return '';
    const toks = b.cells.filter(c => c != null).map(c => c.x ? '%' : c.r ? '%%' : c.n ? 'NC' : c.p ? '/' : toShown(song, c.c.raw) + (c.c.alt ? '(' + c.c.alt + ')' : ''));
    return toks.join(' ');
  }
  const normSym = t => t.replace(/maj7?/i, m => /7/.test(m) ? '^7' : '^').replace(/m(?!a)/, '-').replace(/ø/g, 'h').replace(/°/g, 'o').replace(/[Δ△]/g, '^').replace(/♭/g, 'b').replace(/♯/g, '#').replace(/−/g, '-');
  const specialTok = t => t === '%' || t === '%%' || /^n\.?c\.?$/i.test(t) || t === '/' || t === '_';
  function cellsFrom(text, beats, song) {
    const toks = text.trim().split(/\s+/).filter(Boolean);
    const cell = t => t === '%' ? { x: 1 } : t === '%%' ? { r: 1 } : /^n\.?c\.?$/i.test(t) ? { n: 1 } : t === '/' ? { p: 1 } : t === '_' ? null : (() => { const sym = normSym(t.replace(/\((.*)\)$/, '')); if (!chordOK(sym)) return undefined; const c = S.parseChord(toWritten(song, sym)); if (!c) return undefined; const m = /\((.*)\)$/.exec(t); if (m) c.alt = m[1]; return { c }; })();
    const cs = toks.map(cell);
    if (cs.some(c => c === undefined)) return null;
    const n = cs.length;
    if (!n) return [null, null, null, null];
    if (n === 1) return [cs[0], null, null, null];
    if (n === 2) return beats === 3 ? [cs[0], null, null, cs[1]] : [cs[0], null, cs[1], null];
    if (n === 3) return beats === 3 ? [cs[0], cs[1], cs[2], null] : [cs[0], null, cs[1], cs[2]];
    return cs;
  }
  // Chord keypad: roots, accidentals, qualities. Qualities are written in chart spelling.
  // Chord keyboard, laid out like a chart app's editor: the symbol is typed key by key into a field and
  // written to the selected beat as soon as it reads as a chord. Chart spelling: - minor, o dim, h half-dim, ^ major 7.
  const ROOTS = ['C', 'D', 'E', 'F', 'G', 'A', 'B'];
  const prettyBuf = t => t.replace(/b/g, '♭').replace(/#/g, '♯').replace(/-/g, 'm').replace(/h/g, 'ø').replace(/o/g, '°').replace(/\^/g, 'Δ');
  const SECS = ['', 'A', 'B', 'C', 'D', 'i', 'V'];
  const TSC = ['', '44', '34', '24', '54', '64', '68', '12'];
  function edCell(bars) {
    const i = G.sel; if (i == null || !bars[i]) return { cell: null, beats: 4 };
    const beats = S.resolveBars(bars)[i].beats;
    if (G.beat >= beats) G.beat = beats - 1;
    return { cell: S.cellAt(bars[i], beats, G.beat || 0), beats };
  }
  function editPanel(song) {
    const bars = S.parseChart(song.music), i = G.sel, b = i != null ? bars[i] : null;
    if (!b) return `<div class="sgedit"><div class="small" style="text-align:center;padding:14px 8px">Tap a beat in a bar to put a chord on it.</div></div>`;
    const res = S.resolveBars(bars)[i], { cell } = edCell(bars), beat = G.beat || 0, ch = cell && cell.c ? cell.c : null;
    const tab = G.etab || 'chord';
    const buf = G.buf != null ? G.buf : (cell && cell.c ? toShown(song, cell.c.raw) : '');
    const shown = buf ? esc(prettyBuf(buf)) : cell && cell.n ? 'N.C.' : cell && (cell.x || cell.r) ? '%' : '';
    let h = `<div class="sgedit"><div class="sgehead"><span class="sgbarno">${i + 1}<small>.${beat + 1}</small></span><div class="sgfield${buf && !chordOK(buf) ? ' part' : ''}${G.nope && Date.now() - G.nope < 400 ? ' nope' : ''}"><span class="sgbuf">${shown}<i class="sgcaret"></i></span>${shown ? `<button data-act="sg-clr" aria-label="Clear beat">${I('x', 14)}</button>` : ''}</div><button class="iconbtn sgmore${tab === 'bar' ? ' on' : ''}" data-act="sg-etab" data-v="${tab === 'bar' ? 'chord' : 'bar'}" aria-label="Bar options">⋯</button><button class="iconbtn" data-act="sg-barop" data-v="del" aria-label="Remove bar">−</button><button class="iconbtn" data-act="sg-barop" data-v="after" aria-label="Add bar after">${I('plus', 18)}</button></div>`;
    if (G.toast && G.toast.t.length > 40) h += `<div class="sgtip">${esc(G.toast.t)}</div>`;
    if (tab === 'chord') {
      const key = (v, label, cls, extra) => `<button class="${cls || ''}" data-act="sg-kb" data-v="${esc(v)}" ${extra || ''}>${label}</button>`;
      const act = (a, label, cls, attrs) => `<button class="${cls || ''}" data-act="${a}" ${attrs || ''}>${label}</button>`;
      const ts = b.ts ? S.tsLabel(b.ts) : S.tsLabel(res.ts);
      h += `<div class="sgkb">`;
      h += `<div class="sgkeys k1">${ROOTS.map(r => key(r, r)).join('')}${key('b', '♭')}${key('#', '♯')}${key('-', 'm')}</div>`;
      h += `<div class="sgkeys k2">${['1', '2', '3', '4', '5', '6', '7', '9'].map(n => key(n, n)).join('')}${key('o', '°')}${key('h', 'ø')}${key('^', 'Δ')}</div>`;
      h += `<div class="sgkeys k3">${act('sg-nc', 'N.C.', 'tx')}${act('sg-cyc', `<span class="sgtsk${b.ts ? ' on' : ''}"><b>${ts[0]}</b><b>${ts[1]}</b></span>`, b.ts ? 'on' : '', 'data-k="ts" aria-label="Time signature"')}${act('sg-rep', CT.songChart.G.rep1, 'gl', 'aria-label="Repeat the bar before"')}${key('sus', 'sus', 'tx')}${key('add', 'add', 'tx')}${key('alt', 'alt', 'tx')}${key('+', '+')}${key('/', '/')}${act('sg-bk', '⌫', '', 'aria-label="Delete"')}</div>`;
      h += `<div class="sgkeys k4">${act('sg-flag', CT.songChart.G.segno, 'gl' + (b.segno ? ' on' : ''), 'data-k="segno" aria-label="Segno"')}${act('sg-cyc', b.section ? `<span class="sgsk">${esc(b.section === 'i' ? 'In' : b.section)}</span>` : '<span class="sgsk off">A</span>', b.section ? 'on' : '', 'data-k="sec" aria-label="Section letter"')}${act('sg-cyc', `<span class="sgek">${b.ending ? b.ending : 1}.</span>`, b.ending ? 'on' : '', 'data-k="end" aria-label="Ending"')}${act('sg-flag', CT.songChart.G.coda, 'gl' + (b.coda ? ' on' : ''), 'data-k="coda" aria-label="Coda"')}${act('sg-flag', '<span class="sgbl rs"><b></b><b class="t"></b><i></i></span>', b.start === '{' ? 'on' : '', 'data-k="start" aria-label="Start repeat"')}${act('sg-flag', '<span class="sgbl re"><i></i><b class="t"></b><b></b></span>', b.end === '}' ? 'on' : '', 'data-k="end" aria-label="End repeat"')}${act('sg-bnav', 'Next', 'next', 'data-v="1"')}</div>`;
      h += `</div>`;
      return h + '</div>';
    }
    const tg = (act, k, on, label, extra) => `<button class="chip${on ? ' on' : ''}" data-act="${act}" data-k="${k}" ${extra || ''}>${label}</button>`;
    h += `<div class="sgerow"><span class="sgbarno">Type</span><input id="sgchords" value="${esc(barText(b, song))}" placeholder="C-7 F7" autocomplete="off" autocapitalize="characters" spellcheck="false"><button class="btn sm primary" data-act="sg-setchords">Set</button></div>`;
    h += `<div class="sgerow wrap">${tg('sg-flag', 'start', b.start === '{', '𝄆 Repeat')}${tg('sg-flag', 'end', b.end === '}', 'Repeat 𝄇')}${tg('sg-flag', 'dbl', b.start === '[', '‖ Start')}${tg('sg-flag', 'fin', b.end === 'Z', 'End ‖')}${tg('sg-flag', 'segno', b.segno, 'Segno')}${tg('sg-flag', 'coda', b.coda, 'Coda')}</div>`;
    h += `<div class="sgerow wrap"><label>Section</label>${['', 'A', 'B', 'C', 'D', 'V', 'i'].map(x => tg('sg-sec', x, (b.section || '') === x, x === '' ? '–' : x === 'i' ? 'Intro' : x === 'V' ? 'Verse' : x, `data-v="${x}"`)).join('')}</div>`;
    h += `<div class="sgerow wrap"><label>Ending</label>${[0, 1, 2, 3].map(x => tg('sg-end', x, (b.ending || 0) === x, x ? x + '.' : '–', `data-v="${x}"`)).join('')}<label style="margin-left:8px">Time</label><select id="sgts">${tsList.map(t => `<option value="${t[0]}"${(b.ts || '') === t[0] ? ' selected' : ''}>${t[1]}${!t[0] ? ' (' + S.tsLabel(res.ts).join('/') + ')' : ''}</option>`).join('')}</select></div>`;
    h += `<div class="sgerow wrap"><label>Text</label><select id="sgtext">${textList.map(t => `<option value="${esc(t[0])}"${(b.text || '') === t[0] ? ' selected' : ''}>${t[1]}</option>`).join('')}${b.text && !textList.some(t => t[0] === b.text) ? `<option selected>${esc(b.text)}</option>` : ''}</select></div>`;
    h += `<div class="sgerow ops"><button class="btn sm" data-act="sg-barop" data-v="before">${I('plus', 14)}Before</button><button class="btn sm" data-act="sg-barop" data-v="after">${I('plus', 14)}After</button><button class="btn sm" data-act="sg-barop" data-v="dup">${Ic('dup', 14)}Copy</button><button class="btn sm bad" data-act="sg-barop" data-v="del">${Ic('trash', 14)}</button></div></div>`;
    return h;
  }
  // Change the cell on the selected beat: fn gets the cell there now and returns the new one (undefined: no change).
  function editBeat(fn) {
    editBars(bars => {
      if (G.sel == null || !bars[G.sel]) return false;
      const { cell } = edCell(bars), nc = fn(cell);
      if (nc === undefined) return false;
      S.setBeat(bars, G.sel, G.beat || 0, nc);
    });
  }
  // One key of the chord keyboard (null: delete). The chord goes on the beat as soon as the field reads as one.
  function typeKey(v) {
    const song = cur(); if (!song || G.sel == null) return;
    const { cell } = edCell(S.parseChart(song.music));
    let t = G.buf != null ? G.buf : (cell && cell.c ? toShown(song, cell.c.raw) : '');
    if (v == null) t = t.replace(/(sus|add|alt|.)$/, '');
    else if (/^[A-G]$/.test(v)) t = /\/$/.test(t) || !t ? t + v : chordOK(t) || /^[A-G][b#]?$/.test(t) ? v : t + v;
    else if (!t) return;
    else {
      t = (v === 'b' || v === '#') && /[A-G][b#]$/.test(t) ? (t.slice(-1) === v ? t.slice(0, -1) : t.slice(0, -1) + v) : t + v;
    }
    G.buf = t;
    if (!t) { editBeat(c => c ? null : undefined); draw(); return; }
    const c = chordOK(t) ? S.parseChord(toWritten(song, t)) : null;
    if (c) editBeat(() => ({ c })); else draw();
  }
  // Leaving a beat with a symbol that isn't a chord yet: offer the best guess before going on.
  function leaveOK(go) {
    const t = G.buf;
    if (!G.edit || G.sel == null || !t || chordOK(t)) return true;
    G.sheet = { type: 'guess', typed: t, guess: guessChord(t), go }; draw(); return false;
  }
  function moveBeat(dir) {
    const song = cur(); if (!song) return;
    const bars = S.parseChart(song.music), res = S.resolveBars(bars);
    let i = G.sel == null ? 0 : G.sel, b = (G.beat || 0) + dir;
    const real = k => bars[k] && !bars[k].filler;
    while (true) {
      if (b < 0) { do { i--; } while (i >= 0 && !real(i)); if (i < 0) return; b = res[i].beats - 1; break; }
      if (b >= res[i].beats) { do { i++; } while (i < bars.length && !real(i)); if (i >= bars.length) return; b = 0; break; }
      break;
    }
    G.sel = i; G.beat = b; G.buf = null; draw(); scrollSel();
  }
  function scrollSel() {
    const el = document.querySelector(`#sgchart .lbar[data-bar="${G.sel}"]`), sc = $('#sgscroll'); if (!el || !sc) return;
    const r = el.getBoundingClientRect(), sr = sc.getBoundingClientRect();
    if (r.top < sr.top + 10 || r.bottom > sr.bottom - 10) sc.scrollTop += r.top - sr.top - sr.height * 0.35;
  }
  function editBars(fn) {
    const song = cur(); if (!song) return;
    const bars = S.parseChart(song.music);
    const r = fn(bars);
    song.music = S.serializeChart(bars.filter(b => !b.filler || b.cells.length));
    saveSong(song); if (r !== false) draw();
  }

  // ------------------------------------------------------------------ sheets (own layer, above the song screens)
  function sheetHTML() {
    const sh = G.sheet, song = cur(); if (!sh) return '';
    const v = song ? songView(song) : null;
    let h = '';
    if (sh.type === 'import') {
      h = `<h3>Import songs</h3><div class="small">Open a chart file (.html) exported from a chart app, or paste its link (irealb:// or irealbook://). Playlists with many songs come in together.</div>
        <div class="row" style="margin-top:12px"><label class="btn primary grow sgfile">${Ic('file', 18)}Choose file<input type="file" id="sgfile" accept=".html,.htm,.txt,text/html,text/plain" hidden></label></div>
        <textarea id="sgpaste" class="sgta" placeholder="Paste a link or the file's text"></textarea><div class="row" style="margin-top:10px"><button class="btn grow" data-act="sg-doimport">Import pasted</button><button class="btn ghost" data-act="sg-sheetx">Close</button></div>${sh.msg ? `<div class="small sgmsg">${esc(sh.msg)}</div>` : ''}`;
    } else if (sh.type === 'tempo') {
      h = `<h3>Tempo</h3><div class="so-tempo" style="justify-content:center"><button class="iconbtn" data-act="sg-bpm" data-v="-5">−5</button><button class="iconbtn" data-act="sg-bpm" data-v="-1">−</button><input class="so-bpm" id="sgbpm" type="number" inputmode="numeric" min="30" max="320" value="${v.tempo}"><span class="small">bpm</span><button class="iconbtn" data-act="sg-bpm" data-v="1">+</button><button class="iconbtn" data-act="sg-bpm" data-v="5">+5</button></div><input type="range" id="sgbpmr" min="30" max="320" value="${v.tempo}" style="width:100%;margin-top:12px">${song.bpm && song.bpm !== v.tempo ? `<button class="btn sm ghost" data-act="sg-bpmreset">Chart tempo ${song.bpm}</button>` : ''}<div class="row" style="margin-top:10px"><button class="btn primary grow" data-act="sg-sheetx">Done</button></div>`;
    } else if (sh.type === 'reps') {
      h = `<h3>Times through</h3><div class="chips">${[1, 2, 3, 4, 5, 6, 8].map(n => `<button class="chip${v.reps === n ? ' on' : ''}" data-act="sg-setreps" data-v="${n}">${n}×</button>`).join('')}</div><div class="row" style="margin-top:14px"><button class="btn primary grow" data-act="sg-sheetx">Done</button></div>`;
    } else if (sh.type === 'key') {
      const ki = S.keyInfo(song.key);
      h = `<h3>Key</h3><div class="small">Written in ${esc(S.spellPC(ki.pc, S.flatsFor(ki.pc, ki.minor)) + (ki.minor ? ' minor' : ' major'))}. Pick a key to transpose the chart and the band.</div><div class="sgkeygrid">${KEYS.map((k, i) => { const tr = mod(i - ki.pc, 12), lab = S.spellPC(i, S.flatsFor(i, ki.minor)).replace('b', '♭').replace('#', '♯') + (ki.minor ? 'm' : ''); return `<button class="chip${mod(v.tr, 12) === tr ? ' on' : ''}" data-act="sg-settr" data-v="${tr > 6 ? tr - 12 : tr}">${lab}</button>`; }).join('')}</div><div class="row" style="margin-top:14px"><button class="btn primary grow" data-act="sg-sheetx">Done</button></div>`;
    } else if (sh.type === 'style') {
      h = `<h3>Band style</h3><div class="small">${song.style ? 'The chart says ' + esc(song.style) + '. ' : ''}The band plays it in one of targetnote's styles.</div><div class="so-styles" style="margin-top:12px">${Object.values(CT.STYLES).map(s => `<button class="so-st${v.style === s.id ? ' on' : ''}" data-act="sg-setstyle" data-v="${s.id}">${s.name}</button>`).join('')}</div><div class="row" style="margin-top:14px"><button class="btn grow" data-act="sg-band">${Ic('mixer', 18)}Band options</button><button class="btn primary grow" data-act="sg-sheetx">Done</button></div>`;
    } else if (sh.type === 'share') {
      const link = S.encodeLink([song]);
      h = `<h3>Share chart</h3><div class="small">A chart link opens in targetnote (Import) and in chart apps that read irealb:// links.</div><textarea class="sgta" readonly>${esc(link)}</textarea><div class="row" style="margin-top:10px"><button class="btn primary grow" data-act="sg-copylink">${Ic('copy', 18)}Copy link</button><button class="btn grow" data-act="sg-savehtml">${Ic('file', 18)}Save file</button></div><div class="row" style="margin-top:8px"><button class="btn ghost grow" data-act="sg-shareall">Whole library as one link</button><button class="btn ghost" data-act="sg-sheetx">Close</button></div>`;
    } else if (sh.type === 'delete') {
      h = `<h3>Delete “${esc(song.title)}”?</h3><div class="small">The chart is removed from this phone.</div><div class="row" style="margin-top:14px"><button class="btn bad grow" data-act="sg-dodelete">${Ic('trash', 18)}Delete</button><button class="btn grow" data-act="sg-sheetx">Keep</button></div>`;
    } else if (sh.type === 'meta') {
      const ki = S.keyInfo(song.key);
      h = `<h3>Song details</h3><div class="field"><label>Title</label><input class="sgin" id="sgm-title" value="${esc(song.title)}"></div><div class="field"><label>Composer</label><input class="sgin" id="sgm-comp" value="${esc(song.composer)}"></div>
        <div class="field"><label>Key</label><div class="row"><select id="sgm-key">${KEYS.map((k, i) => `<option value="${i}"${ki.pc === i ? ' selected' : ''}>${S.spellPC(i, S.flatsFor(i, ki.minor))}</option>`).join('')}</select>${`<div class="seg" style="flex:1"><button class="${ki.minor ? '' : 'on'}" data-act="sg-mq" data-v="M">Major</button><button class="${ki.minor ? 'on' : ''}" data-act="sg-mq" data-v="m">Minor</button></div>`}</div></div>
        <div class="field"><label>Chart style</label><input class="sgin" id="sgm-style" value="${esc(song.style)}" placeholder="Medium Swing"></div><div class="field"><label>Chart tempo</label><input class="sgin" id="sgm-bpm" type="number" inputmode="numeric" value="${song.bpm || ''}" placeholder="${S.defaultBpm(song)}"></div>
        <div class="row" style="margin-top:12px"><button class="btn primary grow" data-act="sg-savemeta">Save</button><button class="btn ghost" data-act="sg-sheetx">Cancel</button></div>
        <div class="sgrevert"><button class="btn sm grow" data-act="sg-revert" ${S.changedFromOrig(song) ? '' : 'disabled'}>${Ic('undo', 16)}Revert to original</button><div class="small">${S.changedFromOrig(song) ? 'Puts back the chords and details as they were when this song was added.' : 'No changes since this song was added.'}</div></div>`;
    } else if (sh.type === 'guess') {
      h = `<h3>Did you mean ${sh.bar ? esc(sh.text) : CT.songChart.chordHTML(S.parseChord(sh.guess), 26)}?</h3><div class="small">You typed ${esc(sh.bar ? sh.typed : prettyBuf(sh.typed))}.</div><div class="row" style="margin-top:14px"><button class="btn primary grow" data-act="sg-guessyes">Yes</button><button class="btn grow" data-act="sg-guessno">No</button></div>`;
    } else if (sh.type === 'revert') {
      h = `<h3>Revert “${esc(song.title)}” to the original?</h3><div class="small">The chords, title, composer, key, chart style and chart tempo go back to how they were when the song was added. Your tempo, key and band choices for playback stay. Undo brings the chords back.</div><div class="row" style="margin-top:14px"><button class="btn primary grow" data-act="sg-dorevert">${Ic('undo', 18)}Revert</button><button class="btn grow" data-act="sg-meta">Cancel</button></div>`;
    } else if (sh.type === 'practice') h = practiceSheet(song, v);
    return `<div class="sheet-bg" data-act="sg-sheetbg"><div class="sheet sgsheet">${h}</div></div>`;
  }
  // ------------------------------------------------------------------ practice setup
  function pset() {
    const st = A.settings;
    st.songPractice = Object.assign({ degs: ['R', '3', '5'], plan: 'announced', landOn: 'change', unit: 'CA', follow: false }, st.songPractice || {});
    return st.songPractice;
  }
  function practiceSheet(song, v) {
    const p = pset(), st = A.settings, path = G.path || A.pathway || st.pathway || 'guitar';
    const chip = (act, attrs, label, on, extra) => `<button class="chip${on ? ' on' : ''}${extra || ''}" data-act="${act}" ${attrs}>${label}</button>`;
    const seg = (act, opts, curV) => `<div class="seg">${opts.map(o => `<button class="${String(o[0]) === String(curV) ? 'on' : ''}" data-act="${act}" data-v="${o[0]}">${o[1]}</button>`).join('')}</div>`;
    let h = `<h3>Practice over ${esc(song.title)}</h3><div class="small">Land a chord tone on each chord as the song plays. ${v.tempo} bpm, ${v.reps}× through, ${esc(STYLE_NAME(v.style))}.</div>`;
    h += `<div class="field"><label>Pathway</label><div class="seg"><button class="${path === 'screen' ? 'on' : ''}" data-act="sg-pp" data-k="path" data-v="screen">${I('phone', 16)} Screen</button><button class="${path === 'guitar' ? 'on' : ''}" data-act="sg-pp" data-k="path" data-v="guitar">${I('guitar', 16)} Guitar</button></div></div>`;
    h += `<div class="field"><label>Targets</label><div class="chips">${['R', '3', '5', '7'].map(d => chip('sg-pdeg', `data-v="${d}"`, `<span class="dg-${d}">${d}</span>`, p.degs.indexOf(d) >= 0, d === '7' ? ' extra' : '')).join('')}</div></div>`;
    h += `<div class="field"><label>Targets show</label>${seg('sg-pplan', [['announced', 'Ahead'], ['live', 'Called live']], p.plan)}</div>`;
    h += `<div class="field"><label>Land on</label>${seg('sg-pland', [['change', 'Each chord change'], ['bar', 'Every bar']], p.landOn)}</div>`;
    h += `<div class="field"><label>Shape</label><div class="chips">${CT.UNITS.concat([{ id: 'ALL', name: 'Mixed' }]).map(u => chip('sg-punit', `data-v="${u.id}"`, u.name.replace(' shape', ''), p.unit === u.id)).join('')}</div></div>`;
    h += `<div class="field"><label>Position</label>${seg('sg-pfollow', [['0', 'Stay in the key'], ['1', 'Move with each chord']], p.follow ? '1' : '0')}</div>`;
    h += `<div class="field"><label>Where to land</label>${seg('sg-ptiming', [['beat', 'On the beat'], ['anticip', 'Just before'], ['either', 'Either']], st.timing)}</div>`;
    if (path === 'guitar' && !(window.isSecureContext && navigator.mediaDevices)) h += `<div class="notice">The mic needs the app opened from its https address. Without it the band still plays, unscored.</div>`;
    h += `<div class="row" style="margin-top:14px"><button class="btn primary grow" data-act="sg-pstart">${I('play', 18)}Start</button><button class="btn ghost" data-act="sg-sheetx">Cancel</button></div>`;
    return h;
  }

  // ------------------------------------------------------------------ playback (listen)
  function env() { return { ctx: A.ctx, band: A.band, mic: A.mic, getSettings: () => A.settings, onChange: runChange }; }
  function stopRun() { if (G.run) { G.run.stop(); G.run = null; } if (G.raf) { cancelAnimationFrame(G.raf); G.raf = null; } wake(false); }
  async function wake(on) { try { if (on && A.settings.wakeLock && navigator.wakeLock) G.wake = await navigator.wakeLock.request('screen'); else if (!on && G.wake) { await G.wake.release(); G.wake = null; } } catch (e) { } }
  function listen(song, fromBar) {
    A.ensureAudio(); const v = songView(song);
    stopRun();
    const run = G.run = new CT.SongRun(song, { mode: 'listen', tempo: v.tempo, style: v.style, repeats: v.reps, transpose: v.tr, flats: v.flats }, env());
    let k = 0; if (fromBar != null) { const f = run.items.findIndex(it => it.bar === fromBar); if (f >= 0) k = f; }
    run.start(k); wake(true); loop();
  }
  function runChange(run) {
    if (run !== G.run) return;
    if (run.status === 'done' && run.o.mode === 'practice') { G.view = 'result'; G.result = run.results; G.lastRun = run; G.run = null; wake(false); draw(); return; }
    if (run.status === 'done') { G.run = null; wake(false); draw(); return; }
    if (G.view === 'practice') drawPracticeSig(); else if (G.view === 'chart') drawBarOnly();
  }
  function loop() {
    G.raf = null;
    const run = G.run; if (!run) return;
    if (run.status === 'running') {
      if (G.view === 'chart') followChart(run);
      else if (G.view === 'practice') framePractice(run);
    }
    G.raf = requestAnimationFrame(loop);
  }
  function followChart(run) {
    const w = run.where(), bar = w.countIn ? null : run.items[w.k].bar;
    if (bar === G.hlBar) return; G.hlBar = bar;
    const box = $('#sgchart'); if (!box) return;
    box.querySelectorAll('.lbar.cur').forEach(e => e.classList.remove('cur'));
    if (bar == null) return;
    const el = box.querySelector(`.lbar[data-bar="${bar}"]`); if (!el) return;
    el.classList.add('cur');
    const sc = $('#sgscroll'); if (!sc) return;
    const r = el.getBoundingClientRect(), sr = sc.getBoundingClientRect();
    if (r.top < sr.top + 40 || r.bottom > sr.bottom - 20) sc.scrollTo({ top: sc.scrollTop + r.top - sr.top - sr.height * 0.3, behavior: 'smooth' });
  }
  function drawBarOnly() { const bar = $('.sgbar'); const song = cur(); if (!bar || !song) return; const run = G.run; const v = songView(song); bar.outerHTML = playBar(song, v, run && run.status === 'running', run); }

  // ------------------------------------------------------------------ practice screen
  function startPractice(song, opts) {
    A.ensureAudio(); stopRun();
    const v = songView(song), p = pset(), path = opts && opts.path || G.path || A.pathway || A.settings.pathway || 'guitar';
    const o = Object.assign({ mode: 'practice', path, degs: p.degs.slice(), plan: p.plan, landOn: p.landOn, unit: p.unit, follow: !!p.follow, tempo: v.tempo, style: v.style, repeats: v.reps, transpose: v.tr, flats: v.flats }, opts || {});
    if (!o.degs.length) o.degs = ['R'];
    const run = G.run = new CT.SongRun(song, o, env());
    if (!run.lands.length) { G.run = null; toast('No chords to land on with these targets.'); return; }
    G.view = 'practice'; G.sheet = null; G.practiceFrom = G.practiceFrom || 'chart'; G.sig = '';
    draw(); run.start(0); wake(true); loop();
  }
  function practiceHTML(run) {
    const song = run.song, wide = window.innerWidth > window.innerHeight && window.innerHeight <= 520;
    const paused = run.status === 'paused';
    let h = `<div class="sess sgp${wide ? ' wide' : ''}"><div class="shead"><button class="iconbtn" data-act="sg-ppause" aria-label="Pause">${I('pause', 18)}</button><div class="grow sgptitle"><b>${esc(song.title)}</b><span id="sgpos"></span></div><button class="iconbtn gearbtn" data-act="sg-band" aria-label="Band options">${CT.styleUI.IC.gear}</button></div>`;
    if (run.view.notice) h += `<div class="toast">${I('micoff', 18)}<span>${esc(run.view.notice)}</span></div>`;
    h += `<div class="staffwrap" id="sgstaff"><div class="sgstrip" id="sgstrip"></div><div class="ph"></div></div>`;
    h += `<div id="sgpanel" class="sgpanel"></div><div id="sgboard" class="sgboard"></div>`;
    if (paused) h += `<div class="ov"><span class="pico">${I('pause', 30)}</span><button class="btn primary" data-act="sg-presume">${I('play', 18)}Resume</button><div class="ovgrid"><button class="btn" data-act="sg-pfinish">${I('check', 20)}<span>Score it</span></button><button class="btn bad" data-act="sg-pquit">${I('x', 20)}<span>Quit</span></button></div></div>`;
    return h + '</div>';
  }
  function staffData(run, now) {
    const spb = run.spb, w = run.where(now), bars = [], marks = [];
    const from = Math.max(run.k0, w.k - 2), to = Math.min(run.items.length - 1, w.k + 8);
    if (run.hasCountIn && (w.countIn || now < run.base + 8 * spb)) { if (from === run.k0) bars.push({ t: run.countInT, countIn: true, beats: run.items[run.k0].beats }); }
    for (let k = from; k <= to; k++) {
      const it = run.items[k], t = run.timeOf(k);
      const chords = []; let sym = '';
      it.segs.forEach((s, j) => { const name = s.chord ? S.chordText(s.chord) : (j === 0 ? 'N.C.' : ''); const prevName = j ? (it.segs[j - 1].chord ? S.chordText(it.segs[j - 1].chord) : 'N.C.') : null; if (j === 0) sym = name; else if (name && name !== prevName) chords.push({ beat: s.b, sym: name }); });
      // repeat the symbol only where it changes
      if (k > from) { const pv = run.items[k - 1].segs[run.items[k - 1].segs.length - 1]; const pn = pv.chord ? S.chordText(pv.chord) : 'N.C.'; if (pn === sym) sym = ''; }
      bars.push({ t, sym, chords, beats: it.beats });
    }
    // shrink a symbol that would run into the next one
    const B = G.staffB0 || 36, syms = [];
    bars.forEach(b => { if (b.countIn) return; if (b.sym) syms.push({ o: b, t: b.t }); (b.chords || []).forEach(c => syms.push({ o: c, t: b.t + c.beat * spb })); });
    syms.forEach((x, i) => { const room = ((i + 1 < syms.length ? syms[i + 1].t : x.t + 4 * spb) - x.t) / spb * B - 8, len = (x.o.sym || '').replace(/[♭♯]/g, 'b').length; x.o.fs = Math.max(12, Math.min(24, room / (len * 0.6))); });
    const offFrac = CT.swingFrac(run.swing || 0, spb), early = A.settings.timing === 'anticip' ? spb * (1 - offFrac) : 0;
    run.lands.forEach(l => {
      if (l.k < from || l.k > to) return;
      const t = run.tOfBeat(l.beat), hidden = run.o.plan === 'live' && now < t - 2 * spb;
      marks.push({ t: t - early, deg: l.deg, label: CT.degLabel(l.deg, l.pl.q), hidden, res: l.result && !l.result.skipped ? (l.result.ok ? 'hit' : 'miss') : null });
    });
    const t0 = bars.length ? bars[0].t : now, last = bars[bars.length - 1], end = last ? last.t + last.beats * spb : now;
    const sig = bars.map(b => Math.round(b.t * 100) + b.sym).join(',') + '|' + marks.map(m => (m.hidden ? 'h' : m.deg) + (m.res || '')).join('');
    return { bars, marks, t0, end, spb, now, sig };
  }
  function framePractice(run) {
    const now = run.env.ctx.currentTime;
    const wrap = $('#sgstaff'), strip = $('#sgstrip');
    if (wrap && strip && run.base != null && run.status === 'running') {
      const B = Math.max(28, Math.min(46, wrap.clientWidth / 12)); G.staffB0 = B; const d = staffData(run, now);
      if (d.sig !== G.staffSig || B !== G.staffB) { G.staffSig = d.sig; G.staffB = B; const r = U.staffStrip({ bars: d.bars, marks: d.marks, t0: d.t0, end: d.end, spb: d.spb, B }); strip.innerHTML = r.svg; G.staffT0 = d.t0; G.staffX0 = r.x0; }
      const ph = Math.round(wrap.clientWidth * 0.16);
      strip.style.transform = `translateX(${ph - G.staffX0 - (now - G.staffT0) / d.spb * G.staffB}px)`;
    }
    drawPracticeSig();
  }
  function drawPracticeSig() {
    const run = G.run; if (!run || G.view !== 'practice') return;
    const now = run.env.ctx.currentTime, w = run.where(now), nt = run.nextLanding(now), st = A.settings;
    const fb = run.view.feedback && performance.now() - run.view.feedback.t < 2200 ? run.view.feedback : null;
    const hidden = nt && run.o.plan === 'live' && now < run.tOfBeat(nt.beat) - 2 * run.spb;
    const beatN = w.countIn ? -1 : Math.floor(w.beat);
    const it = run.items[w.k], bar = it ? run.tl.bars[it.bar] : null;
    const sec = (() => { if (!it) return ''; for (let b = it.bar; b >= 0; b--) if (run.tl.bars[b].section) return run.tl.bars[b].section; return ''; })();
    const tap = run.view.lastTap && performance.now() - run.view.lastTap.t < 600 ? run.view.lastTap : null;
    const sig = [w.k, w.countIn, beatN, nt && nt.beat, hidden, fb && fb.t, run.status, tap && tap.t, run.view.heard && run.view.heard.t, run.view.notice].join('|');
    if (sig === G.sig) return; G.sig = sig;
    const pos = $('#sgpos'); if (pos) pos.textContent = (sec ? (sec === 'i' ? 'Intro' : sec) + ' · ' : '') + 'bar ' + (w.k + 1) + '/' + run.items.length;
    const panel = $('#sgpanel');
    if (panel) {
      let tgt = '';
      if (w.countIn) tgt = `<div class="target ltgt"><span class="ipill">${I('metro', 14)}${run.o.tempo} bpm</span></div>`;
      else if (nt) tgt = hidden ? `<div class="target ltgt"><span class="gl gl-q" style="--s:52px">?</span><span class="lchord">${esc(nt.name)}</span></div>` : `<div class="target ltgt">${K.glyph(nt.deg, nt.pl.q, 52)}<span class="lchord">${esc(nt.name)}</span><span class="ipill">${I('metro', 14)}${st.timing === 'anticip' ? '&amp; before' : st.timing === 'either' ? 'Beat or before' : 'On the beat'}</span></div>`;
      else tgt = `<div class="target"><div class="big">${esc(bar && it ? '' : '')}</div></div>`;
      const nb = it ? it.beats : 4; let beats = ''; for (let i = 0; i < nb; i++) beats += `<i class="${i === beatN ? 'on' : ''}${i === 0 ? ' one' : ''}"></i>`;
      let heard = '';
      if (run.inputMode === 'mic' && run.view.heard && performance.now() - run.view.heard.t < 1500) heard = `<span class="sgheard">${I('mic', 14)}${CT.noteName(run.view.heard.midi)}</span>`;
      panel.innerHTML = `<div class="chart">${tgt}<div class="beats">${beats}</div><div class="fb ${fb ? (fb.ok ? 'ok' : 'bad') : ''}">${fb ? (fb.ok ? '✓ ' : '✗ ') + esc(fb.text) : ''}${heard}</div></div>`;
    }
    const board = $('#sgboard');
    if (board) {
      const l = nt || run.lands.slice().reverse().find(x => x.state === 'done');
      const bsig = [l && l.beat, hidden, run.o.path, tap && tap.t, l && l.result && l.result.ok].join('|');
      if (l && bsig !== G.bsig) {
        G.bsig = bsig;
        if (run.o.path === 'screen') {
          const dots = [];
          if (st.showRoots && l.deg !== 'R' && !hidden) l.pl.tones.filter(t => t.deg === 'R').forEach(t => dots.push({ s: t.s, f: t.f, kind: 'root' }));
          if (l.result && l.result.ok && l.result.s != null) dots.push({ s: l.result.s, f: l.result.f, kind: 'found', deg: l.deg, label: CT.degLabel(l.deg, l.pl.q) });
          if (tap && !(l.result && l.result.s === tap.s && l.result.f === tap.f)) { const pc = mod(CT.OPEN[tap.s] + tap.f, 12), okT = nt && nt.pcs.indexOf(pc) >= 0; dots.push(okT ? { s: tap.s, f: tap.f, kind: 'hint', deg: nt.deg, label: '•' } : { s: tap.s, f: tap.f, kind: 'wrong' }); }
          board.innerHTML = `<div class="sgshape small">${esc(l.pl.shapeLabel)} · ${l.pl.follow ? 'moves with the chord' : 'key position'}</div>` + U.boardSVG({ pl: l.pl, orient: 'h', dots, interactive: true });
        } else {
          const dm = st.shapeDiagram || 'always';
          board.innerHTML = dm === 'off' ? '' : `<div class="cagedwrap">${U.cagedDiagram(l.pl, { noVoicing: !l.pl.follow, scale: 1.6 })}</div><div class="sgshape small">${esc(l.pl.shapeLabel)} · ${l.pl.follow ? 'moves with the chord' : 'key position'}</div>`;
        }
      }
    }
  }
  function resultHTML() {
    const r = G.result, run = G.lastRun; if (!r || !run) return '';
    const col = r.acc >= 0.9 ? 'var(--acc)' : 'var(--R)';
    let h = `<div class="sgtop"><div class="grow"></div><button class="xbtn" data-act="sg-resdone" aria-label="Close">${I('x', 22)}</button></div><div class="sgscroll">`;
    h += `<div class="rhead">${K.pill(run.o.path === 'screen' ? 'phone' : 'guitar', esc(run.song.title))}</div>`;
    if (r.unscored || !r.n) h += `<div class="card"><b>Not scored</b><div class="small">${run.inputMode === 'off' ? "The mic wasn't working." : 'No landings were played.'}</div></div>`;
    else {
      h += `<div class="rring">${K.ring(r.acc, 170, 14, col, 0.9, `<div class="rbig">${Math.round(r.acc * 100)}%</div><span class="rstat">${r.ok}/${r.n} LANDED</span>`)}</div>`;
      h += `<div class="grid4"><div class="stat"><div class="l">On time (within 170 ms)</div><div class="big-n">${r.ok ? Math.round(r.onTime / r.ok * 100) + '%' : '–'}</div></div><div class="stat"><div class="l">Median timing</div><div class="big-n">${r.med == null ? '–' : r.med + ' ms'}</div></div></div>`;
      h += `<h2>By target</h2><div class="card">${Object.keys(r.byDeg).map(d => `<div class="row sgrr">${K.glyph(d, 'major', 30)}<div class="grow meter"><i style="width:${Math.round(r.byDeg[d].ok / r.byDeg[d].n * 100)}%"></i></div><b>${r.byDeg[d].ok}/${r.byDeg[d].n}</b></div>`).join('')}</div>`;
      const weak = Object.keys(r.byChord).map(c => Object.assign({ c }, r.byChord[c])).filter(x => x.ok < x.n).sort((a, b) => a.ok / a.n - b.ok / b.n).slice(0, 6);
      if (weak.length) h += `<h2>Chords to work on</h2><div class="card">${weak.map(x => `<div class="row sgrr"><b class="grow">${esc(x.c)}</b><span class="small">${x.ok}/${x.n}</span></div>`).join('')}</div>`;
    }
    h += `<div class="row" style="margin-top:14px"><button class="btn primary grow" data-act="sg-again">${I('retry', 18)}Again</button><button class="btn grow" data-act="sg-resdone">Done</button></div></div>`;
    return h;
  }

  // ------------------------------------------------------------------ drawing
  function draw() {
    const r = root();
    if (!G.view) { r.hidden = true; r.innerHTML = ''; return; }
    r.hidden = false;
    const song = cur();
    let body = '';
    if (G.view === 'lib') body = libHTML();
    else if (G.view === 'chart' && song) body = chartView(song);
    else if (G.view === 'practice' && G.run) body = practiceHTML(G.run);
    else if (G.view === 'result') body = resultHTML();
    else { G.view = 'lib'; body = libHTML(); }
    const sc = $('#sgscroll'), top = sc ? sc.scrollTop : 0;
    r.className = 'sgv-' + G.view + (G.edit ? ' editing' : '');
    r.innerHTML = `<div class="sgwrap">${body}</div>${sheetHTML()}${G.toast && !(G.toast.t.length > 40 && G.edit && G.view === 'chart' && !G.sheet) ? `<div class="sgtoast${G.toast.t.length > 40 ? ' long' : ''}">${esc(G.toast.t)}</div>` : ''}`;
    const sc2 = $('#sgscroll'); if (sc2 && G.keepScroll !== false) sc2.scrollTop = top; G.keepScroll = true;
    G.hlBar = undefined; G.sig = ''; G.bsig = ''; G.staffSig = '';
    if (G.view === 'practice' && G.run) { drawPracticeSig(); framePractice(G.run); }
  }
  function open(view, id) { G.view = view; if (id != null) G.id = id; G.keepScroll = false; draw(); }
  function close() { stopRun(); G.view = null; G.sheet = null; G.edit = false; draw(); if (A.render) A.render(); }

  // ------------------------------------------------------------------ import
  function doImport(text) {
    const r = S.importText(text || '');
    if (!r.songs.length) { G.sheet.msg = 'No chart links found in that text.'; draw(); return; }
    const a = S.addMany(r.songs);
    if (!a.ok) { G.sheet.msg = 'Storage is full. Some songs were not saved.'; draw(); return; }
    G.sheet = null;
    const skipped = r.songs.length - a.added;
    toast(a.added ? `Added ${a.added} song${a.added === 1 ? '' : 's'}${skipped ? ', ' + skipped + ' already here' : ''}` : 'Those songs are already in the library');
    if (r.songs.length === 1 && a.added) { const s = S.all().find(x => x.title === r.songs[0].title && x.music === r.songs[0].music); if (s) { open('chart', s.id); return; } }
    G.view = 'lib'; draw();
  }
  function download(name, text, type) {
    try { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], { type })); a.download = name; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 500); return true; } catch (e) { return false; }
  }
  function shareHTML(songs, link) {
    const rows = songs.map(s => `<li><a href="${esc(link)}">${esc(s.title)}</a> · ${esc(S.composerDisplay(s.composer))}</li>`).join('');
    return `<!DOCTYPE html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(songs.length === 1 ? songs[0].title : 'Charts')}</title></head><body style="font-family:-apple-system,system-ui,sans-serif;padding:20px"><h3>${songs.length === 1 ? esc(songs[0].title) : songs.length + ' charts'}</h3><ul>${rows}</ul><p style="color:#888;font-size:13px">Chart link from targetnote. Import this file in targetnote, or open the link in a chart app.</p></body></html>`;
  }
  async function copy(text) { try { await navigator.clipboard.writeText(text); toast('Copied'); } catch (e) { toast('Could not copy. Select the text and copy it.'); } }

  // ------------------------------------------------------------------ events
  function click(act, el, e) {
    const d = el.dataset, song = cur();
    switch (act) {
      case 'sg-lib': open('lib'); return true;
      case 'sg-close': close(); return true;
      case 'sg-open': G.edit = false; G.sel = null; G.undo = []; open('chart', d.id); return true;
      case 'sg-back': if (G.edit && !leaveOK(() => click(act, el, e))) return true; if (G.edit) { G.edit = false; G.sel = null; draw(); return true; } stopRun(); open('lib'); return true;
      case 'sg-new': {
        G.beat = 0; G.etab = 'chord';
        const s = S.normSong({ title: 'New song', composer: '', style: 'Medium Swing', key: 'C', music: '{*AT44' + '    |'.repeat(7) + '    }' + '[*B' + '    |'.repeat(7) + '    Z', band: 'jazz' });
        S.save(s); G.edit = true; G.sel = 0; G.undo = []; open('chart', s.id); G.sheet = { type: 'meta' }; draw(); return true;
      }
      case 'sg-import': G.sheet = { type: 'import' }; draw(); return true;
      case 'sg-doimport': doImport(($('#sgpaste') || {}).value); return true;
      case 'sg-sheetx': G.sheet = null; draw(); return true;
      case 'sg-sheetbg': if (e.target === el) { if (G.sheet && G.sheet.type === 'guess') return click('sg-guessno', el, e); G.sheet = null; draw(); } return true;
      case 'sg-edit': if (G.edit && !leaveOK(() => click(act, el, e))) return true; if (G.run) stopRun(); G.edit = !G.edit; G.sel = G.edit ? (G.sel == null ? 0 : G.sel) : null; G.beat = 0; G.buf = null; draw(); return true;
      case 'sg-bar': if (!leaveOK(() => click(act, el, e))) return true; G.sel = +d.i; G.beat = 0; G.buf = null; draw(); return true;
      case 'sg-beat': if (!leaveOK(() => click(act, el, e))) return true; G.sel = +d.i; G.beat = +d.b; G.buf = null; draw(); return true;
      case 'sg-bnav': if (!leaveOK(() => click(act, el, e))) return true; moveBeat(+d.v); return true;
      case 'sg-etab': if (!leaveOK(() => click(act, el, e))) return true; G.etab = d.v; draw(); return true;
      case 'sg-kb': typeKey(d.v); return true;
      case 'sg-bk': typeKey(null); return true;
      case 'sg-cyc': editBars(bars => {
        const b = bars[G.sel]; if (!b) return false; const k = d.k, nx = (list, v) => list[(list.indexOf(v || '') + 1) % list.length];
        if (k === 'ts') { const v = nx(TSC, b.ts); if (v) b.ts = v; else delete b.ts; }
        else if (k === 'sec') { const v = nx(SECS, b.section); if (v) b.section = v; else delete b.section; }
        else if (k === 'end') { const v = ((b.ending || 0) + 1) % 4; if (v) b.ending = v; else delete b.ending; }
      }); return true;
      case 'sg-nc': G.buf = null; editBeat(() => ({ n: 1 })); return true;
      case 'sg-clr': G.buf = ''; editBeat(c => c ? null : undefined); draw(); return true;
      case 'sg-rep': G.buf = null; editBars(bars => { const b = bars[G.sel]; if (!b) return false; b.cells = [null, { x: 1 }, null, null]; delete b.filler; G.beat = 0; }); return true;
      case 'sg-tapbar': if (G.run && G.run.o.mode === 'listen' && G.run.status === 'running' && song) { listen(song, +d.i); draw(); } return true;
      case 'sg-undo': if (song && G.undo.length) { song.music = G.undo.pop(); saveSong(song, true); draw(); } return true;
      case 'sg-setchords': {
        const inp = $('#sgchords'); if (!inp || G.sel == null) return true;
        const toks = inp.value.trim().split(/\s+/).filter(Boolean), fixed = toks.map(t => specialTok(t) || chordOK(normSym(t.replace(/\((.*)\)$/, ''))) ? t : guessChord(normSym(t)) || t);
        if (fixed.some((t, k) => t !== toks[k])) {
          G.sheet = { type: 'guess', typed: inp.value, text: fixed.map(t => specialTok(t) ? t : prettyBuf(normSym(t))).join('  '), go: () => { const n = $('#sgchords'); if (n) { n.value = fixed.join(' '); click('sg-setchords', n, e); } }, bar: true }; draw(); return true;
        }
        editBars(bars => { const b = bars[G.sel]; const beats = S.resolveBars(bars)[G.sel].beats; const cells = cellsFrom(inp.value, beats, song); if (!cells) { toast('One of those is not a chord symbol'); return false; } b.cells = cells; delete b.filler; if (G.sel + 1 < bars.length) G.sel++; });
        setTimeout(() => { const i = $('#sgchords'); if (i) i.focus(); }, 30);
        return true;
      }
      case 'sg-ins': { const inp = $('#sgchords'); if (!inp) return true; let v = d.v; if (!inp.value.trim() && v[0] === ' ') v = v.slice(1); inp.value += v; return true; }
      case 'sg-bksp': { const inp = $('#sgchords'); if (inp) inp.value = inp.value.replace(/\s*\S$/, m => m.length > 1 && /\s/.test(m[0]) ? '' : '').replace(/\s+$/, ''); return true; }
      case 'sg-flag': editBars(bars => { const b = bars[G.sel], k = d.k; if (!b) return false;
        if (k === 'start') b.start = b.start === '{' ? '|' : '{';
        else if (k === 'dbl') b.start = b.start === '[' ? '|' : '[';
        else if (k === 'end') b.end = b.end === '}' ? '|' : '}';
        else if (k === 'fin') b.end = b.end === 'Z' ? '|' : 'Z';
        else if (k === 'segno') b.segno = !b.segno;
        else if (k === 'coda') { b.coda = !b.coda; b.codaAt = b.coda && bars.some((x, j) => j < G.sel && x.coda) ? 'start' : 'end'; } }); return true;
      case 'sg-sec': editBars(bars => { const b = bars[G.sel]; if (d.v) b.section = d.v; else delete b.section; }); return true;
      case 'sg-end': editBars(bars => { const b = bars[G.sel]; if (+d.v) b.ending = +d.v; else delete b.ending; }); return true;
      case 'sg-barop': editBars(bars => {
        const i = G.sel; if (i == null) return false;
        const blank = () => ({ start: '|', end: '|', cells: [null, null, null, null] });
        if (d.v === 'before') bars.splice(i, 0, blank());
        else if (d.v === 'after') { bars.splice(i + 1, 0, blank()); G.sel = i + 1; }
        else if (d.v === 'dup') { bars.splice(i + 1, 0, JSON.parse(JSON.stringify(Object.assign({}, bars[i], { section: undefined, segno: undefined, coda: undefined, ending: undefined, start: '|', end: '|' })))); bars[i + 1].cells = bars[i].cells.map(c => c && c.c ? { c: S.parseChord(c.c.raw), small: c.small } : c); G.sel = i + 1; }
        else if (d.v === 'del') { if (bars.length <= 1) return false; bars.splice(i, 1); G.sel = Math.min(i, bars.length - 1); }
      }); return true;
      case 'sg-addbars': editBars(bars => { const last = bars[bars.length - 1], endCh = last && last.end === 'Z' ? 'Z' : null; if (endCh) last.end = '|'; for (let k = 0; k < +d.n; k++) bars.push({ start: '|', end: '|', cells: [null, null, null, null] }); if (endCh) bars[bars.length - 1].end = 'Z'; G.sel = bars.length - +d.n; }); return true;
      case 'sg-meta': if (G.sheet == null && !leaveOK(() => click(act, el, e))) return true; G.sheet = { type: 'meta' }; draw(); return true;
      case 'sg-guessyes': {
        const sh = G.sheet; if (!sh || sh.type !== 'guess') return true;
        G.sheet = null;
        if (sh.bar) { const typed = sh.typed; draw(); const n = $('#sgchords'); if (n) n.value = typed; sh.go(); return true; }
        G.buf = sh.guess; const c = S.parseChord(toWritten(song, sh.guess)); if (c) editBeat(() => ({ c }));
        G.buf = null; if (sh.go) sh.go(); else draw(); return true;
      }
      case 'sg-guessno': { const sh = G.sheet; G.sheet = null; toast(FORMAT_TIP, 6000); if (sh && sh.bar) { const n = $('#sgchords'); if (n) n.value = sh.typed; } return true; }
      case 'sg-revert': if (song && S.changedFromOrig(song)) { G.sheet = { type: 'revert' }; draw(); } return true;
      case 'sg-dorevert': {
        if (!song) return true;
        const old = song.music; S.revertToOrig(song);
        if (old !== song.music) { G.undo.push(old); if (G.undo.length > 60) G.undo.shift(); }
        if (!S.save(song)) toast('Storage is full. The change was not saved.');
        const n = S.parseChart(song.music).length; if (G.sel != null && G.sel >= n) G.sel = n - 1;
        G.sheet = null; draw(); toast('Back to the original'); return true;
      }
      case 'sg-mq': { const s = cur(); const ki = S.keyInfo(s.key); s.key = S.spellPC(ki.pc, S.flatsFor(ki.pc, d.v === 'm')) + (d.v === 'm' ? '-' : ''); S.save(s); draw(); return true; }
      case 'sg-savemeta': {
        const s = cur(), g = id => ($('#' + id) || {}).value;
        s.title = (g('sgm-title') || '').trim() || 'Untitled'; s.composer = (g('sgm-comp') || '').trim(); s.style = (g('sgm-style') || '').trim();
        const ki = S.keyInfo(s.key), pc = +g('sgm-key'); s.key = S.spellPC(pc, S.flatsFor(pc, ki.minor)) + (ki.minor ? '-' : '');
        const bpm = parseInt(g('sgm-bpm'), 10); s.bpm = bpm > 20 && bpm < 400 ? bpm : 0;
        S.save(s); G.sheet = null; draw(); return true;
      }
      case 'sg-play': {
        if (!song) return true;
        const run = G.run;
        if (run && run.o.mode === 'listen' && run.status === 'running') { run.pause(); }
        else if (run && run.o.mode === 'listen' && run.status === 'paused') { A.ensureAudio(); run.resume(); loop(); }
        else listen(song);
        drawBarOnly(); return true;
      }
      case 'sg-stop': stopRun(); G.hlBar = undefined; draw(); return true;
      case 'sg-tempo': G.sheet = { type: 'tempo' }; draw(); return true;
      case 'sg-reps': G.sheet = { type: 'reps' }; draw(); return true;
      case 'sg-key': G.sheet = { type: 'key' }; draw(); return true;
      case 'sg-style': G.sheet = { type: 'style' }; draw(); return true;
      case 'sg-bpm': setTempo(songView(song).tempo + +d.v); return true;
      case 'sg-bpmreset': setTempo(song.bpm); return true;
      case 'sg-setreps': song.reps = +d.v; S.save(song); restartIfPlaying(); draw(); return true;
      case 'sg-settr': song.tr = +d.v; S.save(song); restartIfPlaying(); draw(); return true;
      case 'sg-setstyle': song.band = d.v; S.save(song); restartIfPlaying(); draw(); return true;
      case 'sg-band': {
        const st = G.run ? G.run.o.style : songView(song).style;
        if (G.run && G.run.o.mode === 'practice' && G.run.status === 'running') { G.run.pause(); draw(); }
        G.sheet = null; draw(); A.showSheet({ type: 'style', where: 'session', style: st }); return true;
      }
      case 'sg-share': G.sheet = { type: 'share' }; draw(); return true;
      case 'sg-copylink': copy(S.encodeLink([song])); return true;
      case 'sg-savehtml': { const link = S.encodeLink([song]); if (!download(song.title.replace(/[^\w -]+/g, '') + '.html', shareHTML([song], link), 'text/html')) copy(link); return true; }
      case 'sg-shareall': { const all = S.all(); const link = S.encodeLink(all, 'targetnote'); if (!download('targetnote-charts.html', shareHTML(all, link), 'text/html')) copy(link); return true; }
      case 'sg-delete': G.sheet = { type: 'delete' }; draw(); return true;
      case 'sg-dodelete': stopRun(); S.remove(G.id); G.sheet = null; G.id = null; open('lib'); return true;
      case 'sg-practice': G.path = G.path || A.pathway || A.settings.pathway || 'guitar'; G.sheet = { type: 'practice' }; G.practiceFrom = 'chart'; draw(); return true;
      case 'sg-pp': G.path = d.v; draw(); return true;
      case 'sg-pdeg': { const p = pset(), i = p.degs.indexOf(d.v); if (i >= 0) { if (p.degs.length > 1) p.degs.splice(i, 1); } else p.degs.push(d.v); CT.saveSettings(A.settings); draw(); return true; }
      case 'sg-pplan': pset().plan = d.v; CT.saveSettings(A.settings); draw(); return true;
      case 'sg-pland': pset().landOn = d.v; CT.saveSettings(A.settings); draw(); return true;
      case 'sg-punit': pset().unit = d.v; CT.saveSettings(A.settings); draw(); return true;
      case 'sg-pfollow': pset().follow = d.v === '1'; CT.saveSettings(A.settings); draw(); return true;
      case 'sg-ptiming': A.settings.timing = d.v; CT.saveSettings(A.settings); draw(); return true;
      case 'sg-pstart': startPractice(song); return true;
      case 'sg-ppause': if (G.run) { G.run.pause(); draw(); } return true;
      case 'sg-presume': if (G.run) { A.ensureAudio(); G.run.resume(); draw(); loop(); } return true;
      case 'sg-pfinish': if (G.run) G.run.finish(); return true;
      case 'sg-pquit': { stopRun(); G.view = G.practiceFrom === 'open' ? null : 'chart'; draw(); if (!G.view && A.render) A.render(); return true; }
      case 'sg-again': { const r = G.lastRun; if (r) { G.id = r.song.id; startPractice(r.song, r.o); } return true; }
      case 'sg-resdone': { G.result = null; G.view = G.practiceFrom === 'open' ? null : 'chart'; draw(); if (!G.view && A.render) A.render(); return true; }
    }
    return false;
  }
  function setTempo(v) { const song = cur(); song.tempo = Math.max(30, Math.min(320, Math.round(v))); S.save(song); restartIfPlaying(); draw(); }
  function restartIfPlaying() {
    const run = G.run, song = cur(); if (!run || run.o.mode !== 'listen' || !song) return;
    const w = run.where(), bar = w.countIn ? null : run.items[w.k].bar, was = run.status === 'running';
    stopRun(); if (was) listen(song, bar);
  }
  function onInput(e) {
    const t = e.target;
    if (t.id === 'sgq') { G.q = t.value; const r = root(), list = r.querySelector('.sglist'); const pos = t.selectionStart; draw(); const n = $('#sgq'); if (n) { n.focus(); try { n.setSelectionRange(pos, pos); } catch (x) { } } return; }
    if (t.id === 'sgbpmr') { const b = $('#sgbpm'); if (b) b.value = t.value; }
  }
  function onChange(e) {
    const t = e.target, song = cur();
    if (t.id === 'sgfile' && t.files && t.files[0]) { const fr = new FileReader(); fr.onload = () => doImport(String(fr.result)); fr.readAsText(t.files[0]); return; }
    if (t.id === 'sgbpm' || t.id === 'sgbpmr') { setTempo(+t.value); return; }
    if (t.id === 'sgts') { editBars(bars => { const b = bars[G.sel]; if (t.value) b.ts = t.value; else delete b.ts; }); return; }
    if (t.id === 'sgtext') { editBars(bars => { const b = bars[G.sel]; if (t.value) b.text = t.value; else delete b.text; }); return; }
    if (t.id === 'sgfree') { A.free.song = t.value; return; }
  }
  function onKey(e) { if (e.target.id === 'sgchords' && e.key === 'Enter') { e.preventDefault(); click('sg-setchords', e.target, e); } }
  function onPointer(e) {
    if (G.view !== 'practice' || !G.run) return;
    const hit = e.target.closest && e.target.closest('#songroot .hit'); if (!hit) return;
    e.preventDefault();
    const s = +hit.dataset.s, f = +hit.dataset.f;
    if (A.settings.fretSound && A.fret) A.fret.play(s, f);
    G.run.tap(s, f); drawPracticeSig();
  }
  function init() {
    root();
    document.addEventListener('click', e => { const el = e.target.closest('#songroot [data-act]'); if (!el) return; const act = el.dataset.act; if (act.startsWith('sg-') && click(act, el, e)) { e.stopPropagation(); } }, true);
    document.addEventListener('input', onInput); document.addEventListener('change', onChange); document.addEventListener('keydown', onKey);
    document.addEventListener('pointerdown', onPointer, { passive: false });
    document.addEventListener('visibilitychange', () => { if (document.hidden && G.run && G.run.status === 'running') { G.run.pause(); draw(); } });
    window.addEventListener('resize', () => { if (G.view && G.view !== 'practice') draw(); else if (G.view === 'practice') { G.staffSig = ''; G.bsig = ''; draw(); } });
  }
  // Open mode: practise over a song from the library with the Open settings
  function startFromOpen(id, o) {
    const song = S.get(id); if (!song) return;
    G.id = id; G.practiceFrom = 'open'; G.view = 'practice';
    const v = songView(song);
    startPractice(song, Object.assign({ path: 'guitar', tempo: v.tempo, style: A.settings.style }, o));
  }
  CT.songUI = { open, close, draw, click, startFromOpen, state: G, songView };
  if (typeof document !== 'undefined') { if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init(); }
})();
