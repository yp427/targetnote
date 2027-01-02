// The song library and playlists, kept on the device.
(function () {
  const { flipName, composerSorted } = CT.songs;

  const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);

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
  const ORIG_KEYS = ['title', 'composer', 'style', 'key', 'music', 'comp', 'bpm', 'repeats', 'band', 'meter'];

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

  // Stored as ct1.playlists: [{ id, name, ids: [song ids in order], created, hidden }]. A song can sit in many playlists;
  // the library (All songs) holds every song once. hidden keeps the playlist's songs out of the Songs view.
  function normList(p) {
    if (!p || typeof p !== 'object') return null;
    return {
      id: p.id || uid(),
      name: String(p.name || 'Playlist'),
      ids: Array.isArray(p.ids) ? p.ids.filter((x, i, a) => typeof x === 'string' && a.indexOf(x) === i) : [],
      created: p.created || Date.now(),
      hidden: !!p.hidden
    };
  }

  function lists() {
    return (store().get('playlists', []) || []).map(normList).filter(Boolean);
  }

  function saveLists(pl) {
    return store().set('playlists', pl);
  }

  // playlists by name, newest added first, or as stored (custom)
  function sortLists(pl, by) {
    const name = (a, b) => a.name.localeCompare(b.name, undefined, { sensitivity: 'base', numeric: true });
    if (by === 'name') return pl.slice().sort(name);
    if (by === 'added')
      return pl
        .slice()
        .reverse()
        .sort((a, b) => b.created - a.created);
    return pl;
  }

  // stores the playlists in the order of these ids
  function orderLists(ids) {
    const at = p => ids.indexOf(p.id) + 1 || ids.length + 1;
    return saveLists(lists().sort((a, b) => at(a) - at(b)));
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

  function setListHidden(id, hidden) {
    return editList(id, p => {
      p.hidden = !!hidden;
    });
  }

  // the library without songs that are only in hidden playlists; a song also in a playlist that shows stays
  function visibleSongs() {
    const off = new Set(),
      on = new Set();
    lists().forEach(p => p.ids.forEach(x => (p.hidden ? off : on).add(x)));
    return all().filter(s => !off.has(s.id) || on.has(s.id));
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
      c = normList({ name: t, ids: src.ids.slice(), hidden: src.hidden }),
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

  Object.assign(CT.songs, {
    uid,
    sortSongs,
    recent,
    remember,
    snapOrig,
    changedFromOrig,
    revertToOrig,
    normSong,
    styleFor,
    defaultBpm,
    all,
    saveAll,
    get,
    save,
    remove,
    addMany,
    duplicate,
    lists,
    saveLists,
    sortLists,
    orderLists,
    getList,
    listByName,
    listSongs,
    createList,
    renameList,
    setListHidden,
    visibleSongs,
    deleteList,
    dupList,
    addToList,
    removeFromList,
    moveToList,
    moveInList,
    listsOf,
    importGroups
  });
})();
