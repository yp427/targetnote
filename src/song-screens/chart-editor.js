// The chart editor. The symbol is typed key by key into a field and written to the selected beat as soon as it
// reads as a chord.
(function () {
  const S = CT.songs;
  const G = CT.songState;
  const UI = CT.songUI;
  const { $, esc } = CT.ui;
  const { I } = CT.kit;
  const { songIcon, cur, songView, saveSong, toast, stopRun } = UI;

  const tsList = [
    ['', 'Same'],
    ['44', '4/4'],
    ['34', '3/4'],
    ['24', '2/4'],
    ['54', '5/4'],
    ['64', '6/4'],
    ['68', '6/8'],
    ['12', '12/8']
  ];

  const textList = [
    ['', 'None'],
    ['D.S. al Coda', 'D.S. al Coda'],
    ['D.C. al Coda', 'D.C. al Coda'],
    ['D.S. al Fine', 'D.S. al Fine'],
    ['D.C. al Fine', 'D.C. al Fine'],
    ['Fine', 'Fine']
  ];

  // The editor shows and takes chords in the key the song is played in; the chart keeps the written key.
  function shownKey(song) {
    const v = songView(song),
      ki = S.keyInfo(song.key);
    return { tr: v.tr, flats: v.flats, wflats: S.flatsFor(ki.pc, ki.minor) };
  }

  const toShown = (song, raw) => {
    const k = shownKey(song);
    return k.tr ? S.transposeRaw(raw, k.tr, k.flats) : raw;
  };

  const toWritten = (song, raw) => {
    const k = shownKey(song);
    return k.tr ? S.transposeRaw(raw, -k.tr, k.wflats) : raw;
  };

  // A well-formed chord symbol: root, accidental, minor/major 7/dim/half-dim/aug, extension, sus, add, alt,
  // alterations, then a slash and one bass note.
  const CHORD_OK =
    /^[A-G][b#]?(?:-\^|-|\^|o|h|\+)?(?:69|6|7|9|11|13|2|5)?\+?(?:sus[24]?)?(?:add(?:2|4|9|11|13))?(?:alt)?(?:[b#](?:5|9|11|13))*(?:\/[A-G][b#]?)?$/;

  const chordOK = t => CHORD_OK.test(t);

  // Best guess at a chord from a symbol typed out of order: keep the root, its accidental, the quality marks,
  // the largest extension, sus/add/alt, alterations and one bass note, and put them in chart order.
  function guessChord(t) {
    const m = /^([A-G])([b#]*)(.*)$/.exec(t);
    if (!m) return null;
    let rest = m[3],
      bass = '';
    const sl = rest.indexOf('/');
    if (sl >= 0) {
      const bm = /([A-G])([b#]?)/.exec(rest.slice(sl + 1));
      if (bm) bass = '/' + bm[1] + bm[2];
      rest = rest.slice(0, sl);
    }
    const acc = m[2] ? m[2].slice(-1) : '';
    const alts = [];
    rest = rest.replace(/[b#](5|9|11|13)/g, a => {
      if (alts.indexOf(a) < 0) alts.push(a);
      return ' ';
    });
    const has = re => re.test(rest);
    const sus = has(/sus/) ? 'sus' : '',
      add = has(/add/) ? 'add9' : '',
      alt = has(/alt/) ? 'alt' : '';
    rest = rest.replace(/sus|add|alt/g, ' ');
    let q = has(/h/) ? 'h' : has(/o/) ? 'o' : has(/-/) && has(/\^/) ? '-^' : has(/\^/) ? '^' : has(/-/) ? '-' : has(/\+/) ? '+' : '';
    const nums = (rest.match(/\d+/g) || []).join('');
    let ext = '';
    if (/69|96/.test(nums) && !/[79]{2}|1/.test(nums.replace(/69|96/, ''))) ext = '69';
    else
      ['13', '11', '9', '7', '6', '2', '5'].some(e => {
        if (nums.indexOf(e) >= 0) {
          ext = e;
          return true;
        }
        return false;
      });
    if (q === 'h' || q === 'o') {
      if (ext && ext !== '7') ext = '7';
    }
    let g = m[1] + acc + q + ext + sus + (add && !ext ? add : '') + alt + alts.join('') + bass;
    if (!chordOK(g)) g = m[1] + acc + q + ext + bass;
    if (!chordOK(g)) g = m[1] + acc + q;
    return chordOK(g) ? g : m[1] + acc;
  }

  const FORMAT_TIP = 'Write a chord as root, sharp or flat, quality, extension, then /bass. For example F♯m9, B♭7♭9, CΔ7/E.';

  function barText(b, song) {
    if (!b) return '';
    const toks = b.cells
      .filter(c => c != null)
      .map(c => (c.x ? '%' : c.r ? '%%' : c.n ? 'NC' : c.p ? '/' : toShown(song, c.c.raw) + (c.c.alt ? '(' + c.c.alt + ')' : '')));
    return toks.join(' ');
  }

  const normSym = t =>
    t
      .replace(/maj7?/i, m => (/7/.test(m) ? '^7' : '^'))
      .replace(/m(?!a)/, '-')
      .replace(/ø/g, 'h')
      .replace(/°/g, 'o')
      .replace(/[Δ△]/g, '^')
      .replace(/♭/g, 'b')
      .replace(/♯/g, '#')
      .replace(/−/g, '-');

  const specialTok = t => t === '%' || t === '%%' || /^n\.?c\.?$/i.test(t) || t === '/' || t === '_';

  function cellsFrom(text, beats, song) {
    const toks = text.trim().split(/\s+/).filter(Boolean);
    const cell = t =>
      t === '%'
        ? { x: 1 }
        : t === '%%'
          ? { r: 1 }
          : /^n\.?c\.?$/i.test(t)
            ? { n: 1 }
            : t === '/'
              ? { p: 1 }
              : t === '_'
                ? null
                : (() => {
                    const sym = normSym(t.replace(/\((.*)\)$/, ''));
                    if (!chordOK(sym)) return undefined;
                    const c = S.parseChord(toWritten(song, sym));
                    if (!c) return undefined;
                    const m = /\((.*)\)$/.exec(t);
                    if (m) c.alt = m[1];
                    return { c };
                  })();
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

  const prettyBuf = t =>
    t.replace(/b/g, '♭').replace(/#/g, '♯').replace(/-/g, 'm').replace(/h/g, 'ø').replace(/o/g, '°').replace(/\^/g, 'Δ');

  const SECS = ['', 'A', 'B', 'C', 'D', 'i', 'V'];

  const TSC = ['', '44', '34', '24', '54', '64', '68', '12'];

  function edCell(bars) {
    const i = G.sel;
    if (i == null || !bars[i]) return { cell: null, beats: 4 };
    const beats = S.resolveBars(bars)[i].beats;
    if (G.beat >= beats) G.beat = beats - 1;
    return { cell: S.cellAt(bars[i], beats, G.beat || 0), beats };
  }

  function editPanel(song) {
    const bars = S.parseChart(song.music),
      i = G.sel,
      b = i != null ? bars[i] : null;
    if (!b)
      return `<div class="sgedit"><div class="small" style="text-align:center;padding:14px 8px">Tap a beat in a bar to put a chord on it.</div></div>`;
    const res = S.resolveBars(bars)[i],
      { cell } = edCell(bars),
      beat = G.beat || 0;
    const tab = G.etab || 'chord';
    const buf = G.buf != null ? G.buf : cell && cell.c ? toShown(song, cell.c.raw) : '';
    const shown = buf ? esc(prettyBuf(buf)) : cell && cell.n ? 'N.C.' : cell && (cell.x || cell.r) ? '%' : '';
    let h = `<div class="sgedit"><div class="sgehead"><span class="sgbarno">${i + 1}<small>.${beat + 1}</small></span><div class="sgfield${buf && !chordOK(buf) ? ' part' : ''}${G.nope && Date.now() - G.nope < 400 ? ' nope' : ''}"><span class="sgbuf">${shown}<i class="sgcaret"></i></span>${shown ? `<button data-act="sg-clr" aria-label="Clear beat">${I('x', 14)}</button>` : ''}</div><button class="iconbtn sgmore${tab === 'bar' ? ' on' : ''}" data-act="sg-etab" data-v="${tab === 'bar' ? 'chord' : 'bar'}" aria-label="Bar options">⋯</button><button class="iconbtn" data-act="sg-barop" data-v="del" aria-label="Remove bar">−</button><button class="iconbtn" data-act="sg-barop" data-v="after" aria-label="Add bar after">${I('plus', 18)}</button></div>`;
    if (G.toast && G.toast.t.length > 40) h += `<div class="sgtip">${esc(G.toast.t)}</div>`;
    if (tab === 'chord') {
      const key = (v, label, cls, extra) =>
        `<button class="${cls || ''}" data-act="sg-kb" data-v="${esc(v)}" ${extra || ''}>${label}</button>`;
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
    const tg = (act, k, on, label, extra) =>
      `<button class="chip${on ? ' on' : ''}" data-act="${act}" data-k="${k}" ${extra || ''}>${label}</button>`;
    h += `<div class="sgerow"><span class="sgbarno">Type</span><input id="sgchords" value="${esc(barText(b, song))}" placeholder="C-7 F7" autocomplete="off" autocapitalize="characters" spellcheck="false"><button class="btn sm primary" data-act="sg-setchords">Set</button></div>`;
    h += `<div class="sgerow wrap">${tg('sg-flag', 'start', b.start === '{', '𝄆 Repeat')}${tg('sg-flag', 'end', b.end === '}', 'Repeat 𝄇')}${tg('sg-flag', 'dbl', b.start === '[', '‖ Start')}${tg('sg-flag', 'fin', b.end === 'Z', 'End ‖')}${tg('sg-flag', 'segno', b.segno, 'Segno')}${tg('sg-flag', 'coda', b.coda, 'Coda')}</div>`;
    h += `<div class="sgerow wrap"><label>Section</label>${['', 'A', 'B', 'C', 'D', 'V', 'i'].map(x => tg('sg-sec', x, (b.section || '') === x, x === '' ? '–' : x === 'i' ? 'Intro' : x === 'V' ? 'Verse' : x, `data-v="${x}"`)).join('')}</div>`;
    h += `<div class="sgerow wrap"><label>Ending</label>${[0, 1, 2, 3].map(x => tg('sg-end', x, (b.ending || 0) === x, x ? x + '.' : '–', `data-v="${x}"`)).join('')}<label style="margin-left:8px">Time</label><select id="sgts">${tsList.map(t => `<option value="${t[0]}"${(b.ts || '') === t[0] ? ' selected' : ''}>${t[1]}${!t[0] ? ' (' + S.tsLabel(res.ts).join('/') + ')' : ''}</option>`).join('')}</select></div>`;
    h += `<div class="sgerow wrap"><label>Text</label><select id="sgtext">${textList.map(t => `<option value="${esc(t[0])}"${(b.text || '') === t[0] ? ' selected' : ''}>${t[1]}</option>`).join('')}${b.text && !textList.some(t => t[0] === b.text) ? `<option selected>${esc(b.text)}</option>` : ''}</select></div>`;
    h += `<div class="sgerow ops"><button class="btn sm" data-act="sg-barop" data-v="before">${I('plus', 14)}Before</button><button class="btn sm" data-act="sg-barop" data-v="after">${I('plus', 14)}After</button><button class="btn sm" data-act="sg-barop" data-v="dup">${songIcon('dup', 14)}Copy</button><button class="btn sm bad" data-act="sg-barop" data-v="del">${songIcon('trash', 14)}</button></div></div>`;
    return h;
  }

  // Change the cell on the selected beat: fn gets the cell there now and returns the new one (undefined: no change).
  function editBeat(fn) {
    editBars(bars => {
      if (G.sel == null || !bars[G.sel]) return false;
      const { cell } = edCell(bars),
        nc = fn(cell);
      if (nc === undefined) return false;
      S.setBeat(bars, G.sel, G.beat || 0, nc);
    });
  }

  // One key of the chord keyboard (null: delete). The chord goes on the beat as soon as the field reads as one.
  function typeKey(v) {
    const song = cur();
    if (!song || G.sel == null) return;
    const { cell } = edCell(S.parseChart(song.music));
    let t = G.buf != null ? G.buf : cell && cell.c ? toShown(song, cell.c.raw) : '';
    if (v == null) t = t.replace(/(sus|add|alt|.)$/, '');
    else if (/^[A-G]$/.test(v)) t = /\/$/.test(t) || !t ? t + v : chordOK(t) || /^[A-G][b#]?$/.test(t) ? v : t + v;
    else if (!t) return;
    else {
      t = (v === 'b' || v === '#') && /[A-G][b#]$/.test(t) ? (t.slice(-1) === v ? t.slice(0, -1) : t.slice(0, -1) + v) : t + v;
    }
    G.buf = t;
    if (!t) {
      editBeat(c => (c ? null : undefined));
      UI.draw();
      return;
    }
    const c = chordOK(t) ? S.parseChord(toWritten(song, t)) : null;
    if (c) editBeat(() => ({ c }));
    else UI.draw();
  }

  // Leaving a beat with a symbol that isn't a chord yet: offer the best guess before going on.
  function leaveOK(go) {
    const t = G.buf;
    if (!G.edit || G.sel == null || !t || chordOK(t)) return true;
    G.sheet = { type: 'guess', typed: t, guess: guessChord(t), go };
    UI.draw();
    return false;
  }

  function moveBeat(dir) {
    const song = cur();
    if (!song) return;
    const bars = S.parseChart(song.music),
      res = S.resolveBars(bars);
    let i = G.sel == null ? 0 : G.sel,
      b = (G.beat || 0) + dir;
    const real = k => bars[k] && !bars[k].filler;
    while (true) {
      if (b < 0) {
        do {
          i--;
        } while (i >= 0 && !real(i));
        if (i < 0) return;
        b = res[i].beats - 1;
        break;
      }
      if (b >= res[i].beats) {
        do {
          i++;
        } while (i < bars.length && !real(i));
        if (i >= bars.length) return;
        b = 0;
        break;
      }
      break;
    }
    G.sel = i;
    G.beat = b;
    G.buf = null;
    UI.draw();
    scrollSel();
  }

  function scrollSel() {
    const el = document.querySelector(`#sgchart .lbar[data-bar="${G.sel}"]`),
      sc = $('#sgscroll');
    if (!el || !sc) return;
    const r = el.getBoundingClientRect(),
      sr = sc.getBoundingClientRect();
    if (r.top < sr.top + 10 || r.bottom > sr.bottom - 10) sc.scrollTop += r.top - sr.top - sr.height * 0.35;
  }

  function editBars(fn) {
    const song = cur();
    if (!song) return;
    const bars = S.parseChart(song.music);
    const r = fn(bars);
    song.music = S.serializeChart(bars.filter(b => !b.filler || b.cells.length));
    saveSong(song);
    if (r !== false) UI.draw();
  }

  Object.assign(CT.songUI.actions, {
    'sg-edit'(d, el, e) {
      if (G.edit && !leaveOK(() => UI.click('sg-edit', el, e))) return;
      if (G.run) stopRun();
      G.edit = !G.edit;
      G.sel = G.edit ? (G.sel == null ? 0 : G.sel) : null;
      G.beat = 0;
      G.buf = null;
      UI.draw();
    },
    'sg-bar'(d, el, e) {
      if (!leaveOK(() => UI.click('sg-bar', el, e))) return;
      G.sel = +d.i;
      G.beat = 0;
      G.buf = null;
      UI.draw();
    },
    'sg-beat'(d, el, e) {
      if (!leaveOK(() => UI.click('sg-beat', el, e))) return;
      G.sel = +d.i;
      G.beat = +d.b;
      G.buf = null;
      UI.draw();
    },
    'sg-bnav'(d, el, e) {
      if (!leaveOK(() => UI.click('sg-bnav', el, e))) return;
      moveBeat(+d.v);
    },
    'sg-etab'(d, el, e) {
      if (!leaveOK(() => UI.click('sg-etab', el, e))) return;
      G.etab = d.v;
      UI.draw();
    },
    'sg-kb'(d) {
      typeKey(d.v);
    },
    'sg-bk'() {
      typeKey(null);
    },
    'sg-cyc'(d) {
      editBars(bars => {
        const b = bars[G.sel];
        if (!b) return false;
        const k = d.k,
          nx = (list, v) => list[(list.indexOf(v || '') + 1) % list.length];
        if (k === 'ts') {
          const v = nx(TSC, b.ts);
          if (v) b.ts = v;
          else delete b.ts;
        } else if (k === 'sec') {
          const v = nx(SECS, b.section);
          if (v) b.section = v;
          else delete b.section;
        } else if (k === 'end') {
          const v = ((b.ending || 0) + 1) % 4;
          if (v) b.ending = v;
          else delete b.ending;
        }
      });
    },
    'sg-nc'() {
      G.buf = null;
      editBeat(() => ({ n: 1 }));
    },
    'sg-clr'() {
      G.buf = '';
      editBeat(c => (c ? null : undefined));
      UI.draw();
    },
    'sg-rep'() {
      G.buf = null;
      editBars(bars => {
        const b = bars[G.sel];
        if (!b) return false;
        b.cells = [null, { x: 1 }, null, null];
        delete b.filler;
        G.beat = 0;
      });
    },
    'sg-undo'() {
      const song = cur();

      if (song && G.undo.length) {
        song.music = G.undo.pop();
        saveSong(song, true);
        UI.draw();
      }
    },
    'sg-setchords'(d, el, e) {
      const song = cur();

      const inp = $('#sgchords');
      if (!inp || G.sel == null) return;
      const toks = inp.value.trim().split(/\s+/).filter(Boolean),
        fixed = toks.map(t => (specialTok(t) || chordOK(normSym(t.replace(/\((.*)\)$/, ''))) ? t : guessChord(normSym(t)) || t));
      if (fixed.some((t, k) => t !== toks[k])) {
        G.sheet = {
          type: 'guess',
          typed: inp.value,
          text: fixed.map(t => (specialTok(t) ? t : prettyBuf(normSym(t)))).join('  '),
          go: () => {
            const n = $('#sgchords');
            if (n) {
              n.value = fixed.join(' ');
              UI.click('sg-setchords', n, e);
            }
          },
          bar: true
        };
        UI.draw();
        return;
      }
      editBars(bars => {
        const b = bars[G.sel];
        const beats = S.resolveBars(bars)[G.sel].beats;
        const cells = cellsFrom(inp.value, beats, song);
        if (!cells) {
          toast('One of those is not a chord symbol');
          return false;
        }
        b.cells = cells;
        delete b.filler;
        if (G.sel + 1 < bars.length) G.sel++;
      });
      setTimeout(() => {
        const i = $('#sgchords');
        if (i) i.focus();
      }, 30);
    },
    'sg-flag'(d) {
      editBars(bars => {
        const b = bars[G.sel],
          k = d.k;
        if (!b) return false;
        if (k === 'start') b.start = b.start === '{' ? '|' : '{';
        else if (k === 'dbl') b.start = b.start === '[' ? '|' : '[';
        else if (k === 'end') b.end = b.end === '}' ? '|' : '}';
        else if (k === 'fin') b.end = b.end === 'Z' ? '|' : 'Z';
        else if (k === 'segno') b.segno = !b.segno;
        else if (k === 'coda') {
          b.coda = !b.coda;
          b.codaAt = b.coda && bars.some((x, j) => j < G.sel && x.coda) ? 'start' : 'end';
        }
      });
    },
    'sg-sec'(d) {
      editBars(bars => {
        const b = bars[G.sel];
        if (d.v) b.section = d.v;
        else delete b.section;
      });
    },
    'sg-end'(d) {
      editBars(bars => {
        const b = bars[G.sel];
        if (+d.v) b.ending = +d.v;
        else delete b.ending;
      });
    },
    'sg-barop'(d) {
      editBars(bars => {
        const i = G.sel;
        if (i == null) return false;
        const blank = () => ({ start: '|', end: '|', cells: [null, null, null, null] });
        if (d.v === 'before') bars.splice(i, 0, blank());
        else if (d.v === 'after') {
          bars.splice(i + 1, 0, blank());
          G.sel = i + 1;
        } else if (d.v === 'dup') {
          bars.splice(
            i + 1,
            0,
            JSON.parse(
              JSON.stringify(
                Object.assign({}, bars[i], {
                  section: undefined,
                  segno: undefined,
                  coda: undefined,
                  ending: undefined,
                  start: '|',
                  end: '|'
                })
              )
            )
          );
          bars[i + 1].cells = bars[i].cells.map(c => (c && c.c ? { c: S.parseChord(c.c.raw), small: c.small } : c));
          G.sel = i + 1;
        } else if (d.v === 'del') {
          if (bars.length <= 1) return false;
          bars.splice(i, 1);
          G.sel = Math.min(i, bars.length - 1);
        }
      });
    },
    'sg-addbars'(d) {
      editBars(bars => {
        const last = bars[bars.length - 1],
          endCh = last && last.end === 'Z' ? 'Z' : null;
        if (endCh) last.end = '|';
        for (let k = 0; k < +d.n; k++) bars.push({ start: '|', end: '|', cells: [null, null, null, null] });
        if (endCh) bars[bars.length - 1].end = 'Z';
        G.sel = bars.length - +d.n;
      });
    },
    'sg-guessyes'() {
      const song = cur();

      const sh = G.sheet;
      if (!sh || sh.type !== 'guess') return;
      G.sheet = null;
      if (sh.bar) {
        const typed = sh.typed;
        UI.draw();
        const n = $('#sgchords');
        if (n) n.value = typed;
        sh.go();
        return;
      }
      G.buf = sh.guess;
      const c = S.parseChord(toWritten(song, sh.guess));
      if (c) editBeat(() => ({ c }));
      G.buf = null;
      if (sh.go) sh.go();
      else UI.draw();
    },
    'sg-guessno'() {
      const sh = G.sheet;
      G.sheet = null;
      toast(FORMAT_TIP, 6000);
      if (sh && sh.bar) {
        const n = $('#sgchords');
        if (n) n.value = sh.typed;
      }
    },
    'sg-revert'() {
      const song = cur();

      if (song && S.changedFromOrig(song)) {
        G.sheet = { type: 'revert' };
        UI.draw();
      }
    },
    'sg-dorevert'() {
      const song = cur();

      if (!song) return;
      const old = song.music;
      S.revertToOrig(song);
      S.trial.clear();
      UI.liveUpdate();
      if (old !== song.music) {
        G.undo.push(old);
        if (G.undo.length > 60) G.undo.shift();
      }
      if (!S.save(song)) toast('Storage is full. The change was not saved.');
      const n = S.parseChart(song.music).length;
      if (G.sel != null && G.sel >= n) G.sel = n - 1;
      G.sheet = null;
      UI.draw();
      toast('Back to the original');
    }
  });

  Object.assign(UI, { prettyBuf, editPanel, leaveOK, editBars });
})();
