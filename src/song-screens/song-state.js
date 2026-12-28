// State and helpers shared by the lead sheet screens. They live in their own full-screen layer (#songroot).
(function () {
  const S = CT.songs;
  // UI: the functions the lead sheet screens share, and what a tap on each data-act name does (UI.actions)
  const UI = (CT.songUI = { actions: {} });
  const { $ } = CT.ui;
  const { I } = CT.kit;
  const { mod } = CT.util;

  const P = {
    note: '<path d="M4 4h16v16H4z"/><path d="M4 9h16M4 14h16M9 4v16M14 4v16"/>',
    sheet: '<path d="M6 3h9l4 4v14H6z"/><path d="M14 3v5h5"/><path d="M9 12h7M9 16h5"/>',
    import: '<path d="M12 3v12M7 10l5 5 5-5"/><path d="M4 17v3h16v-3"/>',
    share: '<path d="M12 15V3M7 8l5-5 5 5"/><path d="M5 12v8h14v-8"/>',
    edit: '<path d="M4 20h4L19 9l-4-4L4 16z"/><path d="M13.5 6.5l4 4"/>',
    trash: '<path d="M4 7h16M10 7V4h4v3M6 7l1 13h10l1-13"/>',
    stop: '<rect x="6" y="6" width="12" height="12" rx="2" fill="currentColor" stroke="none"/>',
    mixer:
      '<path d="M4 6h9M17 6h3M4 12h3M11 12h9M4 18h11M19 18h1"/><circle cx="15" cy="6" r="2"/><circle cx="9" cy="12" r="2"/><circle cx="17" cy="18" r="2"/>',
    undo: '<path d="M9 14L4 9l5-5"/><path d="M4 9h10a6 6 0 0 1 0 12h-3"/>',
    search: '<circle cx="11" cy="11" r="6.5"/><path d="M16 16l4.5 4.5"/>',
    copy: '<rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V4H4v12h4"/>',
    file: '<path d="M6 3h9l4 4v14H6z"/><path d="M14 3v5h5"/>',
    globe:
      '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c2.6 2.6 3.8 5.6 3.8 9s-1.2 6.4-3.8 9c-2.6-2.6-3.8-5.6-3.8-9s1.2-6.4 3.8-9z"/>',
    info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v6"/><circle cx="12" cy="7.5" r=".8" fill="currentColor"/>',
    more: '<circle cx="5" cy="12" r="1.6" fill="currentColor" stroke="none"/><circle cx="12" cy="12" r="1.6" fill="currentColor" stroke="none"/><circle cx="19" cy="12" r="1.6" fill="currentColor" stroke="none"/>',
    list: '<path d="M9 6h11M9 12h11M9 18h7"/><circle cx="4.5" cy="6" r="1" fill="currentColor"/><circle cx="4.5" cy="12" r="1" fill="currentColor"/><circle cx="4.5" cy="18" r="1" fill="currentColor"/>',
    listadd: '<path d="M4 6h12M4 12h12M4 18h7"/><path d="M18 15v6M15 18h6"/>',
    move: '<path d="M4 12h14M13 7l5 5-5 5"/><path d="M4 5v14"/>',
    up: '<path d="M12 19V5M6 11l6-6 6 6"/>',
    down: '<path d="M12 5v14M6 13l6 6 6-6"/>',
    check: '<circle cx="12" cy="12" r="9"/><path d="M8 12.5l2.8 2.8L16.5 9.5"/>',
    eyeoff:
      '<path d="M10 5.2A10.6 10.6 0 0 1 12 5c6.5 0 10 7 10 7a17 17 0 0 1-3 3.9M6.3 6.8A16.6 16.6 0 0 0 2 12s3.5 7 10 7a10 10 0 0 0 4.6-1.1"/><path d="M9.9 9.9a3 3 0 0 0 4.2 4.2M4 4l16 16"/>',
    circle: '<circle cx="12" cy="12" r="9"/>',
    dup: '<rect x="8" y="8" width="12" height="12" rx="2"/><path d="M14 11v6M11 14h6M16 8V4H4v12h4"/>'
  };

  const songIcon = (n, s) =>
    P[n]
      ? `<svg class="ic" aria-hidden="true" width="${s || 22}" height="${s || 22}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${P[n]}</svg>`
      : I(n, s);

  const styleName = id => (CT.STYLES[id] || CT.STYLES.jazz).name;

  const KEYS = ['C', 'Db', 'D', 'Eb', 'E', 'F', 'Gb', 'G', 'Ab', 'A', 'Bb', 'B'];

  const G = {
    view: null,
    id: null,
    edit: false,
    sel: null,
    undo: [],
    q: '',
    sheet: null,
    run: null,
    mode: null,
    toast: null,
    pl: null,
    picking: false,
    picked: [],
    tab: 'songs'
  };
  CT.songState = G;

  const cur = () => (G.id ? S.get(G.id) : null);

  function songView(song) {
    const ki = S.keyInfo(song.key),
      tr = song.tr || 0,
      pc = mod(ki.pc + tr, 12);
    return {
      tr,
      minor: ki.minor,
      keyPC: pc,
      flats: S.flatsFor(pc, ki.minor),
      keyText: S.spellPC(pc, S.flatsFor(pc, ki.minor)).replace('b', '♭').replace('#', '♯') + (ki.minor ? ' minor' : ' major'),
      style: song.band || S.styleFor(song),
      tempo: song.tempo || S.defaultBpm(song),
      reps: CT.reps.clamp(song.reps || CT.reps.DEF),
      loop: !!song.loop,
      meter: song.meter || ''
    };
  }

  function saveSong(song, keepUndo) {
    const old = S.get(song.id);
    if (!keepUndo && old && old.music !== song.music) {
      G.undo.push(old.music);
      if (G.undo.length > 60) G.undo.shift();
    }
    if (!S.save(song)) toast('Storage is full. The change was not saved.');
  }

  // toast(text, ms) or toast(text, undoFn): an undo toast stays 6 s and shows an Undo button
  function toast(t, opt) {
    const undo = typeof opt === 'function' ? opt : null,
      ms = typeof opt === 'number' ? opt : undo ? 6000 : 3000,
      at = Date.now();
    G.toast = { t, at, undo };
    UI.draw();
    setTimeout(() => {
      if (G.toast && G.toast.at === at) {
        G.toast = null;
        UI.draw();
      }
    }, ms);
  }

  // songs and playlists as they are now, for Undo after a delete
  function snapshot() {
    const st = CT.store,
      a = st.get('songs', []),
      b = st.get('playlists', []);
    return () => {
      st.set('songs', a);
      st.set('playlists', b);
    };
  }

  function root() {
    let r = $('#songroot');
    if (!r) {
      r = document.createElement('div');
      r.id = 'songroot';
      r.hidden = true;
      $('#app').appendChild(r);
    }
    return r;
  }

  const plural = (n, w) => n + ' ' + w + (n === 1 ? '' : 's');

  Object.assign(UI, { songIcon, styleName, KEYS, state: G, cur, songView, saveSong, toast, snapshot, root, plural });
})();
