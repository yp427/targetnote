// Draws the open lead sheet screen and its sheets, and routes taps to the actions above.
(function () {
  const S = CT.songs;
  const A = CT.app;
  const G = CT.songState;
  const UI = CT.songUI;
  const { $, esc } = CT.ui;
  const { I } = CT.kit;
  const { mod } = CT.util;
  const {
    songIcon,
    styleName,
    KEYS,
    cur,
    songView,
    root,
    curList,
    libHTML,
    prettyBuf,
    editPanel,
    leaveOK,
    editBars,
    listSheet,
    endPick,
    practiceSheet,
    stopRun,
    practiceHTML,
    framePractice,
    drawPracticeSig,
    resultHTML,
    doImport,
    setTempo,
    SW,
    swSet,
    swDown,
    swMove,
    swUp
  } = UI;

  function chartWidth() {
    const r = $('#songroot');
    return Math.min(760, (r && r.clientWidth) || window.innerWidth) - 16;
  }

  function chartView(song) {
    const v = songView(song),
      run = G.run && G.run.o.mode === 'listen' ? G.run : null,
      playing = run && run.status === 'running';
    let h = `<div class="sgtop"><button class="iconbtn" data-act="sg-back" aria-label="Back">${I('back', 20)}</button><div class="grow">${G.edit ? '<b class="sgedtitle">Editor</b>' : ''}</div>`;
    if (G.edit)
      h += `<button class="iconbtn" data-act="sg-undo" aria-label="Undo" ${G.undo.length ? '' : 'disabled'}>${songIcon('undo', 20)}</button><button class="iconbtn" data-act="sg-meta" aria-label="Song details">${songIcon('info', 20)}</button><button class="btn sm primary" data-act="sg-edit">Done</button>`;
    else
      h += `<div class="sgpills"><button data-act="sg-edit" aria-label="Edit chart">${songIcon('edit', 20)}</button><button data-act="sg-lists" aria-label="Playlists">${songIcon('listadd', 20)}</button><button data-act="sg-share" aria-label="Share">${songIcon('share', 20)}</button><button data-act="sg-delete" aria-label="Delete">${songIcon('trash', 20)}</button></div>`;
    h += `</div><div class="sgscroll" id="sgscroll"><div class="sghead"><div class="sgst">${esc(song.style || '')}${song.style ? '<br>' : ''}<span>${esc(styleName(v.style))}</span></div><div class="sgt"><b>${esc(song.title)}</b><span>${esc(S.composerDisplay(song.composer))}</span></div></div>`;
    const w = run && G.view === 'chart' ? run.where() : null;
    h += `<div id="sgchart">${CT.songChart.chartHTML(song, { width: chartWidth(), transpose: v.tr, flats: v.flats, edit: G.edit, sel: G.sel, beat: G.beat || 0, cur: w && !w.countIn ? run.items[w.k].bar : null })}</div>`;
    if (G.edit)
      h += `<div class="sgaddrow"><button class="btn sm" data-act="sg-addbars" data-n="4">${I('plus', 16)}4 bars</button><button class="btn sm" data-act="sg-addbars" data-n="1">${I('plus', 16)}1 bar</button></div>`;
    h += `</div>`;
    h += G.edit ? editPanel(song) : playBar(song, v, playing, run);
    return h;
  }

  function playBar(song, v, playing, run) {
    return `<div class="sgbar"><div class="sgbrow"><button data-act="sg-tempo">${v.tempo} bpm</button><button data-act="sg-reps">${CT.reps.label(v.reps, v.loop)}</button><button data-act="sg-key">${esc(v.keyText)}</button></div>
      <div class="sgbrow"><button data-act="sg-style">${esc(styleName(v.style))}</button></div>
      <div class="sgbrow tr"><button data-act="sg-practice" aria-label="Practice over this song">${I('target', 26)}</button><button data-act="sg-stop" aria-label="Stop" ${run ? '' : 'class="dim"'}>${songIcon('stop', 26)}</button><button class="play" data-act="sg-play" aria-label="${playing ? 'Pause' : 'Play'}">${I(playing ? 'pause' : 'play', 30)}</button><button data-act="sg-band" aria-label="Band options">${songIcon('mixer', 26)}</button><button data-act="sg-edit" aria-label="Edit chart">${songIcon('edit', 24)}</button></div></div>`;
  }

  // Style sheet: while a style or time signature picked during playback is on, a button goes back to the saved ones
  function untryButton(song) {
    const t = S.trial.get(song);
    if (!t) return '';
    const m = 'meter' in t ? ', ' + (song.meter || 'as written') : '';
    return `<button class="btn sm ghost block" data-act="sg-untry" style="margin-top:12px">${songIcon('undo', 16)}Back to ${esc(styleName(S.savedStyle(song)) + m)}</button><div class="small" style="text-align:center">Lasts until you leave the song. Save it in the editor's Song details.</div>`;
  }

  // Song details: the band style and time signature saved on the song, starting from what it plays now
  function bandFields(song, v) {
    const auto = S.styleFor(song),
      pick = S.trial.get(song) && S.trial.get(song).band ? v.style : song.band || '',
      groups = {};
    Object.values(CT.STYLES).forEach(s => (groups[s.group] = groups[s.group] || []).push(s));
    const opts =
      `<option value=""${pick ? '' : ' selected'}>From chart style (${esc(styleName(auto))})</option>` +
      Object.keys(groups)
        .map(
          g =>
            `<optgroup label="${esc(g)}">${groups[g].map(s => `<option value="${s.id}"${pick === s.id ? ' selected' : ''}>${esc(s.name)}</option>`).join('')}</optgroup>`
        )
        .join('');
    const m = CT.meterChosen(v.meter, v.style),
      meters = ['auto'].concat(CT.metersOf(v.style));
    return `<div class="field"><label>Band style</label><select id="sgm-band">${opts}</select></div><div class="field"><label>Time signature</label><select id="sgm-meter">${meters.map(x => `<option value="${x}"${m === x ? ' selected' : ''}>${x === 'auto' ? 'As written' : x}</option>`).join('')}</select></div>`;
  }

  function sheetHTML() {
    const sh = G.sheet,
      song = cur();
    if (!sh) return '';
    const v = song ? songView(song) : null;
    let h = '';
    if (sh.type === 'import') {
      h = `<h3>Import songs</h3><div class="small">Open a chart file (.html) exported from a chart app, or paste its link (irealb:// or irealbook://). Playlists with many songs come in together.</div>
        <div class="row" style="margin-top:12px"><label class="btn primary grow sgfile">${songIcon('file', 18)}Choose file<input type="file" id="sgfile" accept=".html,.htm,.txt,text/html,text/plain" hidden></label>${CT.browse && CT.browse.kind() ? `<button class="btn grow" data-act="sg-browse">${songIcon('globe', 18)}Browse</button>` : ''}</div>
        <textarea id="sgpaste" class="sgta" placeholder="Paste a link or the file's text"></textarea><div class="row" style="margin-top:10px"><button class="btn grow" data-act="sg-doimport">Import pasted</button><button class="btn ghost" data-act="sg-sheetx">Close</button></div>${sh.msg ? `<div class="small sgmsg">${esc(sh.msg)}</div>` : ''}`;
    } else if (sh.type === 'tempo') {
      h = `<h3>Tempo</h3><div class="so-tempo" style="justify-content:center"><button class="iconbtn" data-act="sg-bpm" data-v="-5">−5</button><button class="iconbtn" data-act="sg-bpm" data-v="-1">−</button><input class="so-bpm" id="sgbpm" type="number" inputmode="numeric" min="30" max="320" value="${v.tempo}"><span class="small">bpm</span><button class="iconbtn" data-act="sg-bpm" data-v="1">+</button><button class="iconbtn" data-act="sg-bpm" data-v="5">+5</button></div><input type="range" id="sgbpmr" min="30" max="320" value="${v.tempo}" style="width:100%;margin-top:12px">${song.bpm && song.bpm !== v.tempo ? `<button class="btn sm ghost" data-act="sg-bpmreset">Chart tempo ${song.bpm}</button>` : ''}<div class="row" style="margin-top:10px"><button class="btn primary grow" data-act="sg-sheetx">Done</button></div>`;
    } else if (sh.type === 'reps') {
      h = `<h3 style="text-align:center">Repeats</h3>${CT.reps.html('sg', v.reps, v.loop)}<div class="row" style="margin-top:14px"><button class="btn primary grow" data-act="sg-sheetx">Done</button></div>`;
    } else if (sh.type === 'key') {
      const ki = S.keyInfo(song.key);
      h = `<h3>Key</h3><div class="small">Written in ${esc(S.spellPC(ki.pc, S.flatsFor(ki.pc, ki.minor)) + (ki.minor ? ' minor' : ' major'))}. Pick a key to transpose the chart and the band.</div><div class="sgkeygrid">${KEYS.map(
        (k, i) => {
          const tr = mod(i - ki.pc, 12),
            lab = S.spellPC(i, S.flatsFor(i, ki.minor)).replace('b', '♭').replace('#', '♯') + (ki.minor ? 'm' : '');
          return `<button class="chip${mod(v.tr, 12) === tr ? ' on' : ''}" data-act="sg-settr" data-v="${tr > 6 ? tr - 12 : tr}">${lab}</button>`;
        }
      ).join('')}</div><div class="row" style="margin-top:14px"><button class="btn primary grow" data-act="sg-sheetx">Done</button></div>`;
    } else if (sh.type === 'style') {
      h = `<h3>Band style</h3>${CT.styleUI.styleMenu(
        s => `<button class="so-st${v.style === s.id ? ' on' : ''}" data-act="sg-setstyle" data-v="${s.id}">${s.name}</button>`
      )}${untryButton(song)}<div class="row" style="margin-top:14px"><button class="btn grow" data-act="sg-band">${songIcon('mixer', 18)}Band options</button><button class="btn primary grow" data-act="sg-sheetx">Done</button></div>`;
    } else if (sh.type === 'share') {
      const row = (act, ic, label, sub) =>
        `<button class="sgmrow" data-act="${act}">${ic}<span class="grow">${label}<span class="small">${sub}</span></span></button>`;
      h = `<h3>Export “${esc(song.title)}”</h3><div class="sgmenu">${row('sg-savehtml', songIcon('file', 20), 'targetnote file', 'An .html file. Imports into targetnote with tempo, key and band, and opens in iReal Pro.')}${row('sg-pdf', songIcon('sheet', 20), 'Lead sheet PDF', 'A printable page in the style of the Real Book.')}${row('sg-copylink', songIcon('copy', 20), 'Copy chart link', 'An irealb:// link for chart apps and messages.')}</div><div class="row" style="margin-top:10px"><button class="btn ghost grow" data-act="sg-sheetx">Close</button></div>`;
    } else if (sh.type === 'pdf') {
      h = `<h3>Lead sheet PDF</h3>${sh.img ? `<div class="sgpdf">${sh.img.map(u => `<img src="${u}" alt="Page">`).join('')}</div>` : `<div class="small" style="padding:30px 0;text-align:center">${sh.err ? esc(sh.err) : 'Drawing the page…'}</div>`}<div class="row" style="margin-top:10px"><button class="btn primary grow" data-act="sg-pdfsave"${sh.blob ? '' : ' disabled'}>${songIcon('share', 18)}Save PDF</button><button class="btn ghost" data-act="sg-sheetx">Close</button></div>`;
    } else if (sh.type === 'delete') {
      h = `<h3>Delete “${esc(song.title)}”?</h3><div class="small">The chart is removed from this phone.</div><div class="row" style="margin-top:14px"><button class="btn bad grow" data-act="sg-dodelete">${songIcon('trash', 18)}Delete</button><button class="btn grow" data-act="sg-sheetx">Keep</button></div>`;
    } else if (sh.type === 'meta') {
      const ki = S.keyInfo(song.key);
      h = `<h3>Song details</h3><div class="field"><label>Title</label><input class="sgin" id="sgm-title" value="${esc(song.title)}"></div><div class="field"><label>Composer</label><input class="sgin" id="sgm-comp" value="${esc(song.composer)}"></div>
        <div class="field"><label>Key</label><div class="row"><select id="sgm-key">${KEYS.map((k, i) => `<option value="${i}"${ki.pc === i ? ' selected' : ''}>${S.spellPC(i, S.flatsFor(i, ki.minor))}</option>`).join('')}</select>${`<div class="seg" style="flex:1"><button class="${ki.minor ? '' : 'on'}" data-act="sg-mq" data-v="M">Major</button><button class="${ki.minor ? 'on' : ''}" data-act="sg-mq" data-v="m">Minor</button></div>`}</div></div>
        ${bandFields(song, v)}
        <div class="field"><label>Chart style</label><input class="sgin" id="sgm-style" value="${esc(song.style)}" placeholder="Medium Swing"></div><div class="field"><label>Chart tempo</label><input class="sgin" id="sgm-bpm" type="number" inputmode="numeric" value="${song.bpm || ''}" placeholder="${S.defaultBpm(song)}"></div>
        <div class="row" style="margin-top:12px"><button class="btn primary grow" data-act="sg-savemeta">Save</button><button class="btn ghost" data-act="sg-sheetx">Cancel</button></div>
        <div class="sgrevert"><button class="btn sm grow" data-act="sg-revert" ${S.changedFromOrig(song) ? '' : 'disabled'}>${songIcon('undo', 16)}Revert to original</button><div class="small">${S.changedFromOrig(song) ? 'Puts back the chords and details as they were when this song was added.' : 'No changes since this song was added.'}</div></div>`;
    } else if (sh.type === 'guess') {
      h = `<h3>Did you mean ${sh.bar ? esc(sh.text) : CT.songChart.chordHTML(S.parseChord(sh.guess), 26)}?</h3><div class="small">You typed ${esc(sh.bar ? sh.typed : prettyBuf(sh.typed))}.</div><div class="row" style="margin-top:14px"><button class="btn primary grow" data-act="sg-guessyes">Yes</button><button class="btn grow" data-act="sg-guessno">No</button></div>`;
    } else if (sh.type === 'revert') {
      h = `<h3>Revert “${esc(song.title)}” to the original?</h3><div class="small">The chords, title, composer, key, chart style and chart tempo go back to how they were when the song was added, along with the band style and time signature. Your tempo, key and repeats for playback stay. Undo brings the chords back.</div><div class="row" style="margin-top:14px"><button class="btn primary grow" data-act="sg-dorevert">${songIcon('undo', 18)}Revert</button><button class="btn grow" data-act="sg-meta">Cancel</button></div>`;
    } else if (sh.type === 'practice') h = practiceSheet(song, v);
    else h = listSheet(sh);
    return `<div class="sheet-bg" data-act="sg-sheetbg"><div class="sheet sgsheet">${h}</div></div>`;
  }

  function draw() {
    const r = root();
    if (!G.view) {
      r.hidden = true;
      r.innerHTML = '';
      return;
    }
    r.hidden = false;
    const song = cur();
    let body = '';
    if (G.view === 'lib') body = libHTML();
    else if (G.view === 'chart' && song) body = chartView(song);
    else if (G.view === 'practice' && G.run) body = practiceHTML(G.run);
    else if (G.view === 'result') body = resultHTML();
    else {
      G.view = 'lib';
      body = libHTML();
    }
    const sc = $('#songroot .sgscroll'),
      top = sc ? sc.scrollTop : 0;
    r.className = 'sgv-' + G.view + (G.edit ? ' editing' : '');
    const T = G.toast,
      longT = T && T.t.length > 40;
    r.innerHTML = `<div class="sgwrap">${body}</div>${sheetHTML()}${T && !(longT && G.edit && G.view === 'chart' && !G.sheet) ? `<div class="sgtoast${T.undo ? ' act' : ''}${longT ? ' long' : ''}"><span>${esc(T.t)}</span>${T.undo ? '<button data-act="sg-undodel">Undo</button>' : ''}</div>` : ''}`;
    const sc2 = $('#songroot .sgscroll');
    if (sc2 && G.keepScroll !== false) sc2.scrollTop = top;
    G.keepScroll = true;
    G.hlBar = undefined;
    G.sig = '';
    G.bsig = '';
    G.staffSig = '';
    SW.open = null;
    if (G.view === 'practice' && G.run) {
      drawPracticeSig();
      framePractice(G.run);
    }
  }

  function open(view, id) {
    G.view = view;
    if (id != null) G.id = id;
    if (view === 'lib') S.trial.clear(); // leaving a song drops the style picked while it played
    const song = view === 'lib' ? null : S.get(G.id);
    if (song) CT.loadRecorded(CT.recordedFor(songView(song).style)).catch(() => {}); // ready before Play is tapped
    G.keepScroll = false;
    draw();
  }

  // A song made with + and closed from its first details sheet without Save: delete it and show the list again.
  function dropFresh() {
    if (!G.fresh || G.fresh !== G.id || !G.sheet || G.sheet.type !== 'meta') return false;
    S.remove(G.fresh);
    G.fresh = null;
    G.sheet = null;
    G.edit = false;
    G.sel = null;
    G.id = null;
    open('lib');
    return true;
  }

  function close() {
    stopRun();
    G.view = null;
    G.sheet = null;
    G.edit = false;
    draw();
    if (A.render) A.render();
  }

  // Runs the action of a tapped element (its data-act name). Returns false when there is none.
  function click(act, el, e) {
    const run = UI.actions[act];
    if (!run) return false;
    run(el.dataset, el, e);
    return true;
  }

  function focusSoon(sel, selectAll) {
    setTimeout(() => {
      const i = $(sel);
      if (i) {
        i.focus();
        if (selectAll)
          try {
            i.select();
          } catch (e) {}
      }
    }, 30);
  }

  function onInput(e) {
    const t = e.target;
    if (t.id === 'sgq') {
      G.q = t.value;
      const pos = t.selectionStart;
      G.keepScroll = false;
      draw();
      const n = $('#sgq');
      if (n) {
        n.focus();
        try {
          n.setSelectionRange(pos, pos);
        } catch (x) {}
      }
      return;
    }
    if (t.id === 'sgbpmr') {
      const b = $('#sgbpm');
      if (b) b.value = t.value;
    }
  }

  function onChange(e) {
    const t = e.target;
    if (t.id === 'sgfile' && t.files && t.files[0]) {
      const fr = new FileReader();
      fr.onload = () => doImport(String(fr.result));
      fr.readAsText(t.files[0]);
      return;
    }
    if (t.id === 'sgbpm' || t.id === 'sgbpmr') {
      setTempo(+t.value);
      return;
    }
    if (t.id === 'sgts') {
      editBars(bars => {
        const b = bars[G.sel];
        if (t.value) b.ts = t.value;
        else delete b.ts;
      });
      return;
    }
    if (t.id === 'sgtext') {
      editBars(bars => {
        const b = bars[G.sel];
        if (t.value) b.text = t.value;
        else delete b.text;
      });
      return;
    }
  }

  function onKey(e) {
    if (e.target.id === 'sgchords' && e.key === 'Enter') {
      e.preventDefault();
      click('sg-setchords', e.target, e);
    }
    if (e.target.id === 'sgplname' && e.key === 'Enter') {
      e.preventDefault();
      click('sg-plsave', e.target, e);
    }
  }

  function init() {
    root();
    document.addEventListener('pointerdown', swDown, true);
    document.addEventListener('pointermove', swMove, { passive: false });
    document.addEventListener('pointerup', swUp);
    document.addEventListener('pointercancel', () => {
      if (SW.el) {
        swSet(SW.el, 0, true);
        SW.el = null;
      }
    });
    window.addEventListener(
      'click',
      e => {
        if (SW.swallow) {
          SW.swallow = false;
          if (e.target.closest && e.target.closest('#songroot')) {
            e.stopPropagation();
            e.preventDefault();
          }
        }
      },
      true
    );
    document.addEventListener(
      'click',
      e => {
        const el = e.target.closest('#songroot [data-act]');
        if (!el) return;
        const act = el.dataset.act;
        if (act.startsWith('sg-') && click(act, el, e)) {
          e.stopPropagation();
          return;
        }
        // logo, pathway toggle and settings gear: leave Lead sheets, then the app's own handler runs
        if (act === 'home' || act === 'pick-path' || act === 'tab') {
          endPick();
          stopRun();
          G.view = null;
          G.sheet = null;
          G.edit = false;
          draw();
        }
      },
      true
    );
    document.addEventListener('input', onInput);
    document.addEventListener('change', onChange);
    document.addEventListener('keydown', onKey);
    document.addEventListener('visibilitychange', () => {
      if (document.hidden && G.run && G.run.status === 'running') {
        G.run.pause();
        draw();
      }
    });
    window.addEventListener('resize', () => {
      if (G.view && G.view !== 'practice') draw();
      else if (G.view === 'practice') {
        G.staffSig = '';
        G.bsig = '';
        draw();
      }
    });
  }

  Object.assign(CT.songUI.actions, {
    'sg-lib'() {
      open('lib');
    },
    'sg-close'() {
      endPick();
      close();
    },
    'sg-open'(d) {
      S.remember(d.id);
      G.edit = false;
      G.sel = null;
      G.undo = [];
      open('chart', d.id);
    },
    'sg-back'(d, el, e) {
      if (G.edit && !leaveOK(() => click('sg-back', el, e))) return;
      if (G.edit) {
        G.edit = false;
        G.sel = null;
        draw();
        return;
      }
      stopRun();
      open('lib');
    },
    'sg-new'() {
      G.beat = 0;
      G.etab = 'chord';
      const s = S.normSong({
        title: 'New song',
        composer: '',
        style: 'Medium Swing',
        key: 'C',
        music: '{*AT44' + '    |'.repeat(7) + '    }' + '[*B' + '    |'.repeat(7) + '    Z',
        band: 'jazz'
      });
      S.save(s);
      if (curList()) S.addToList(G.pl, s.id);
      G.edit = true;
      G.sel = 0;
      G.undo = [];
      G.fresh = s.id; // Cancel on its details removes it and goes back to the list
      open('chart', s.id);
      G.sheet = { type: 'meta' };
      draw();
    },
    'sg-sheetx'() {
      if (dropFresh()) return;
      G.sheet = null;
      draw();
    },
    'sg-sheetbg'(d, el, e) {
      if (e.target === el) {
        if (G.sheet && G.sheet.type === 'guess') return click('sg-guessno', el, e);
        if (dropFresh()) return;
        G.sheet = null;
        draw();
      }
    },
    'sg-meta'(d, el, e) {
      if (G.sheet == null && !leaveOK(() => click('sg-meta', el, e))) return;
      G.sheet = { type: 'meta' };
      draw();
    },
    'sg-mq'(d) {
      const s = cur();
      const ki = S.keyInfo(s.key);
      s.key = S.spellPC(ki.pc, S.flatsFor(ki.pc, d.v === 'm')) + (d.v === 'm' ? '-' : '');
      S.save(s);
      draw();
    },
    'sg-savemeta'() {
      const s = cur(),
        g = id => ($('#' + id) || {}).value;
      s.title = (g('sgm-title') || '').trim() || 'Untitled';
      s.composer = (g('sgm-comp') || '').trim();
      s.style = (g('sgm-style') || '').trim();
      const ki = S.keyInfo(s.key),
        pc = +g('sgm-key');
      s.key = S.spellPC(pc, S.flatsFor(pc, ki.minor)) + (ki.minor ? '-' : '');
      const bpm = parseInt(g('sgm-bpm'), 10);
      s.bpm = bpm > 20 && bpm < 400 ? bpm : 0;
      s.band = g('sgm-band') || null;
      const m = CT.meterChosen(g('sgm-meter') || 'auto', S.savedStyle(s));
      s.meter = m === 'auto' ? '' : m;
      S.trial.clear();
      S.save(s);
      CT.loadRecorded(CT.recordedFor(S.playStyle(s))).catch(() => {});
      UI.liveUpdate();
      G.fresh = null;
      G.sheet = null;
      draw();
    },
    'sg-undodel'() {
      const t = G.toast;
      G.toast = null;
      if (t && t.undo) {
        t.undo();
      }
      draw();
    },
    'sg-delete'() {
      G.sheet = { type: 'delete' };
      draw();
    },
    'sg-dodelete'() {
      stopRun();
      S.remove(G.id);
      G.sheet = null;
      G.id = null;
      open('lib');
    }
  });

  Object.assign(UI, { playBar, draw, open, close, click, focusSoon });

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
