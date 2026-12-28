// The song library and playlists: lists, sorting, selecting, and their menus.
(function () {
  const S = CT.songs;
  const A = CT.app;
  const G = CT.songState;
  const UI = CT.songUI;
  const { $, esc } = CT.ui;
  const { I } = CT.kit;
  const { songIcon, styleName, songView, toast, snapshot, plural, swipeRow } = UI;

  function sortKey() {
    return G.pl ? 'songSortList' : 'songSort';
  }

  function sortBy() {
    const v = CT.store.get(sortKey(), null);
    return v || (G.pl ? 'order' : 'title');
  }

  function curList() {
    if (G.pl && !S.getList(G.pl)) G.pl = null;
    return G.pl ? S.getList(G.pl) : null;
  }

  const SORTS = [
    ['order', 'Playlist order'],
    ['title', 'Title'],
    ['composer', 'Composer'],
    ['added', 'Added'],
    ['recent', 'Recent']
  ];

  function songRows(shown, picked) {
    const inPl = !!G.pl;
    return `<div class="sglist${G.picking ? ' picking' : ''}">${shown
      .map(s => {
        const v = songView(s),
          on = picked.has(s.id);
        const main = `<div class="grow"><b>${esc(s.title)}</b><div class="small">${esc(S.composerDisplay(s.composer))}</div></div><div class="sgmeta"><span>${esc(v.keyText.replace(' major', '').replace(' minor', 'm'))}</span><span class="small">${esc(styleName(v.style))}</span></div>`;
        return G.picking
          ? `<button class="sgrow${on ? ' on' : ''}" data-act="sg-pickone" data-id="${esc(s.id)}"><span class="sgck">${songIcon(on ? 'check' : 'circle', 22)}</span>${main}</button>`
          : swipeRow(
              `<button class="sgopen" data-act="sg-open" data-id="${esc(s.id)}">${main}</button><button class="sgmore" data-act="sg-songmenu" data-id="${esc(s.id)}" aria-label="Song options">${songIcon('more', 18)}</button>`,
              s.id,
              [inPl ? { act: 'sg-swremove', label: 'Remove' } : { act: 'sg-swdel', label: 'Delete' }]
            );
      })
      .join('')}</div>`;
  }

  function libHTML() {
    const all = S.all(),
      visible = S.visibleSongs(),
      pl = curList(),
      q = G.q.trim().toLowerCase();
    if (pl) G.tab = 'lists';
    const top = (title, back) =>
      `<div class="sgtop"><button class="iconbtn" data-act="${G.picking ? 'sg-pickx' : back}" aria-label="${G.picking ? 'Cancel' : 'Back'}">${G.picking ? I('x', 20) : I('back', 20)}</button><h1 class="grow">${G.picking ? (G.picked.length ? G.picked.length + ' selected' : 'Select songs') : title}</h1>`;
    // same logo banner as the Screen and Guitar pages; tapping it goes to the title screen
    const brand = document.querySelector('#brand svg'),
      bar = brand
        ? `<header class="sgbrand"><button data-act="home" aria-label="targetnote home">${brand.outerHTML}</button>${A.gearBtn ? A.gearBtn(false) : ''}</header>`
        : '';
    // home-style row with the Screen | Guitar | Lead sheets toggle on the right; adding things goes through the floating +
    const head = () => `${bar}<div class="hhead sghh"><div class="grow"></div>${A.pathToggle ? A.pathToggle('sheets') : ''}</div>`;
    const fab = `<button class="sgfab" data-act="sg-addmenu" aria-label="Add">${I('plus', 26)}</button>`;
    let h;
    // ---- playlists tab
    if (G.tab === 'lists' && !pl) {
      const lists = S.lists();
      h = head();
      h += `<div class="sgtabs"><div class="seg"><button data-act="sg-tab" data-v="songs">Songs</button><button class="on" data-act="sg-tab" data-v="lists">Playlists</button></div></div><div class="sgscroll">`;
      if (!lists.length)
        h += `<div class="sgempty sm"><span class="pico big">${songIcon('list', 40)}</span><b>No playlists yet</b><div class="small">Import a playlist from a chart app, or make one and add songs to it.</div><div class="row" style="justify-content:center;margin-top:14px"><button class="btn primary" data-act="sg-plnew">${I('plus', 18)}New playlist</button></div></div>`;
      else
        h += `<div class="sglist">${lists
          .map(p => {
            const n = S.listSongs(p.id).length;
            return swipeRow(
              `<button class="sgopen" data-act="sg-pl" data-id="${esc(p.id)}"><span class="sgplic">${songIcon(p.hidden ? 'eyeoff' : 'list', 20)}</span><div class="grow"><b>${esc(p.name)}</b><div class="small">${plural(n, 'song')}${p.hidden ? ' · hidden' : ''}</div></div>${I('chev', 18)}</button>`,
              p.id,
              [
                {
                  act: 'sg-plhide',
                  label: p.hidden ? 'Unhide' : 'Hide',
                  icon: songIcon(p.hidden ? 'eye' : 'eyeoff', 22),
                  cls: 'sghide'
                },
                { act: 'sg-swpldel', label: 'Delete' }
              ],
              p.hidden
            );
          })
          .join('')}</div><div class="small sgcount">${plural(lists.length, 'playlist')} · swipe left to hide or delete</div>`;
      return h + '</div>' + fab;
    }
    // ---- songs (whole library or one playlist)
    const by = sortBy(),
      base = pl ? S.listSongs(pl.id) : visible;
    const list = by === 'order' && pl ? base : S.sortSongs(base, by === 'order' ? 'title' : by);
    const shown = q ? list.filter(s => (s.title + ' ' + s.composer + ' ' + s.style).toLowerCase().indexOf(q) >= 0) : list;
    const picked = new Set(G.picked);
    if (!pl && !G.picking) h = head();
    else {
      h = bar + top(pl ? esc(pl.name) : 'Lead sheets', pl ? 'sg-pl' : 'sg-close');
      if (G.picking)
        h += `<button class="btn sm ghost" data-act="sg-pickall">${shown.length && shown.every(s => picked.has(s.id)) ? 'None' : 'All'}</button>`;
      else
        h += `${list.length ? `<button class="iconbtn" data-act="sg-pick" aria-label="Select songs">${songIcon('check', 20)}</button>` : ''}${pl ? `<button class="iconbtn" data-act="sg-plmenu" aria-label="Playlist options">${songIcon('more', 20)}</button>` : `<button class="iconbtn" data-act="sg-import" aria-label="Import">${songIcon('import', 20)}</button>`}<button class="iconbtn" data-act="sg-new" aria-label="New song">${I('plus', 20)}</button>`;
      h += `</div>`;
    }
    if (!pl && !G.picking)
      h += `<div class="sgtabs"><div class="seg"><button class="on" data-act="sg-tab" data-v="songs">Songs</button><button data-act="sg-tab" data-v="lists">Playlists</button></div></div>`;
    h += `<div class="sgscroll">`;
    // sort chips spread across the row; in the library, Select is the circled check at the end
    const selBtn =
      !pl && !G.picking && list.length
        ? `<button class="sgselb" data-act="sg-pick" aria-label="Select songs">${songIcon('check', 22)}</button>`
        : '';
    if (base.length > 1 || selBtn)
      h += `<div class="sgsort">${
        base.length > 1
          ? `<span class="small">Sort</span>${SORTS.filter(x => pl || x[0] !== 'order')
              .map(x => `<button class="chip${by === x[0] ? ' on' : ''}" data-act="sg-sort" data-v="${x[0]}">${x[1]}</button>`)
              .join('')}`
          : '<span class="grow"></span>'
      }${selBtn}</div>`;
    if (list.length > 6)
      h += `<label class="sgsearch">${songIcon('search', 18)}<input id="sgq" type="search" placeholder="Search" value="${esc(G.q)}" autocomplete="off"></label>`;
    if (!all.length)
      h += `<div class="sgempty"><span class="pico big">${songIcon('sheet', 44)}</span><b>No songs yet</b><div class="small">Import a chart file or link, or write a new chart.</div><div class="row" style="justify-content:center;margin-top:14px"><button class="btn primary" data-act="sg-import">${songIcon('import', 18)}Import</button><button class="btn" data-act="sg-new">${I('plus', 18)}New</button></div></div>`;
    else if (pl && !list.length)
      h += `<div class="sgempty sm"><b>This playlist is empty</b><div class="small">In Songs, tap ⋯ on a song or select several, then Add to playlist.</div><div class="row" style="justify-content:center;margin-top:14px"><button class="btn" data-act="sg-tab" data-v="songs">Songs</button><button class="btn" data-act="sg-new">${I('plus', 18)}New song</button></div></div>`;
    else if (!pl && !visible.length)
      h += `<div class="sgempty sm"><b>Every song is in a hidden playlist</b><div class="small">In Playlists, swipe left on one and tap Unhide.</div></div>`;
    else if (by === 'recent' && !list.length) h += `<div class="sgempty sm"><b>No recent songs</b></div>`;
    else h += songRows(shown, picked);
    if (list.length && !G.picking)
      h += `<div class="small sgcount">${plural(list.length, by === 'recent' ? 'recent song' : 'song')} · swipe left to ${pl ? 'remove' : 'delete'}</div>`;
    h += '</div>';
    if (G.picking) {
      const n = G.picked.length,
        dis = n ? '' : ' disabled',
        b = (v, ic, label, cls) =>
          `<button${cls ? ' class="' + cls + '"' : ''} data-act="sg-bulk" data-v="${v}"${dis}>${ic}<span>${label}</span></button>`;
      h += `<div class="sgselbar">${b('export', songIcon('share', 22), 'Export')}${b('add', songIcon('listadd', 22), 'Add to')}${pl ? b('move', songIcon('move', 22), 'Move to') : ''}${b('dup', songIcon('dup', 22), 'Duplicate')}${pl ? b('remove', I('x', 22), 'Remove') : ''}${b('delete', songIcon('trash', 22), 'Delete', 'bad')}</div>`;
    }
    if (!pl && !G.picking) h += fab;
    return h;
  }

  function listSheet(sh) {
    const close = `<button class="btn ghost" data-act="sg-sheetx">Cancel</button>`;
    const msg = sh.msg ? `<div class="small sgmsg">${esc(sh.msg)}</div>` : '';
    if (sh.type === 'plname') {
      const p = sh.id ? S.getList(sh.id) : null;
      return `<h3>${p ? 'Rename playlist' : 'New playlist'}</h3>${sh.ids && sh.ids.length ? `<div class="small">${sh.op === 'move' ? 'Moves' : 'Adds'} ${plural(sh.ids.length, 'song')} to it.</div>` : ''}<div class="field"><input class="sgin" id="sgplname" value="${esc(p ? p.name : '')}" placeholder="Playlist name" autocomplete="off" maxlength="60"></div>${msg}<div class="row" style="margin-top:12px"><button class="btn primary grow" data-act="sg-plsave">${p ? 'Save' : 'Create'}</button>${close}</div>`;
    }
    if (sh.type === 'addmenu') {
      const row = (act, ic, label) => `<button class="sgmrow" data-act="${act}">${ic}<span>${label}</span></button>`;
      return `<h3>Add</h3><div class="sgmenu">${row('sg-new', I('plus', 20), 'New song')}${row('sg-import', songIcon('import', 20), 'Import songs or playlists')}${row('sg-plnew', songIcon('list', 20), 'New playlist')}</div><div class="row" style="margin-top:10px"><button class="btn ghost grow" data-act="sg-sheetx">Close</button></div>`;
    }
    if (sh.type === 'plmenu') {
      const p = S.getList(sh.id);
      if (!p) return '';
      const row = (act, ic, label, cls) =>
        `<button class="sgmrow${cls ? ' ' + cls : ''}" data-act="${act}">${ic}<span>${label}</span></button>`;
      return `<h3>${esc(p.name)}</h3><div class="small">${plural(S.listSongs(p.id).length, 'song')}</div><div class="sgmenu">${row('sg-plrename', songIcon('edit', 20), 'Rename')}${row('sg-pldup', songIcon('dup', 20), 'Duplicate playlist')}${row('sg-import', songIcon('import', 20), 'Import songs into it')}${row('sg-plhide', songIcon(p.hidden ? 'eye' : 'eyeoff', 20), p.hidden ? 'Unhide in Songs' : 'Hide from Songs')}${row('sg-plshare', songIcon('share', 20), 'Export playlist (targetnote file)')}${row('sg-pick', songIcon('check', 20), 'Select songs')}${row('sg-pldel', songIcon('trash', 20), 'Delete playlist', 'bad')}</div><div class="row" style="margin-top:10px"><button class="btn ghost grow" data-act="sg-sheetx">Close</button></div>`;
    }
    if (sh.type === 'pldelete') {
      const p = S.getList(sh.id);
      if (!p) return '';
      const n = S.listSongs(p.id).length;
      return `<h3>Delete playlist “${esc(p.name)}”?</h3><div class="small">Delete only the playlist and keep its songs in Songs, or delete the playlist and its ${plural(n, 'song')} everywhere, including any other playlist they're in.</div><div class="sgmenu"><button class="sgmrow bad" data-act="sg-pldodel" data-v="list">${songIcon('list', 20)}<span>Delete playlist only</span></button>${n ? `<button class="sgmrow bad" data-act="sg-pldodel" data-v="all">${songIcon('trash', 20)}<span>Delete playlist and its ${plural(n, 'song')}</span></button>` : ''}</div><div class="row" style="margin-top:10px"><button class="btn grow" data-act="sg-sheetx">Cancel</button></div>`;
    }
    if (sh.type === 'songmenu') {
      const s = S.get(sh.id),
        pl = curList();
      if (!s) return '';
      const row = (act, ic, label, cls, dis) =>
        `<button class="sgmrow${cls ? ' ' + cls : ''}" data-act="${act}" data-id="${esc(s.id)}"${dis ? ' disabled' : ''}>${ic}<span>${label}</span></button>`;
      const inl = S.listsOf(s.id),
        at = pl ? pl.ids.indexOf(s.id) : -1;
      let h = `<h3>${esc(s.title)}</h3><div class="small">${inl.length ? 'In ' + inl.map(p => esc(p.name)).join(', ') : 'Not in a playlist'}</div><div class="sgmenu">`;
      h += row('sg-smadd', songIcon('listadd', 20), 'Add to playlist…');
      if (pl) h += row('sg-smmove', songIcon('move', 20), 'Move to playlist…');
      h += row('sg-smdup', songIcon('dup', 20), 'Duplicate song');
      h += row('sg-smexport', songIcon('share', 20), 'Export…');
      if (pl && pl.ids.length > 1)
        h += `<div class="sgmpair">${row('sg-smup', songIcon('up', 20), 'Up', '', at <= 0)}${row('sg-smdown', songIcon('down', 20), 'Down', '', at >= pl.ids.length - 1)}</div>`;
      if (pl) h += row('sg-smremove', I('x', 20), 'Remove from “' + esc(pl.name) + '”');
      h += row('sg-smdel', songIcon('trash', 20), 'Delete song', 'bad');
      return h + `</div><div class="row" style="margin-top:10px"><button class="btn ghost grow" data-act="sg-sheetx">Close</button></div>`;
    }
    if (sh.type === 'target') {
      // pick the playlist to add to or move to; op toggle (chart view) switches membership for one song
      const pl = curList(),
        lists = S.lists().filter(p => sh.op !== 'move' || !pl || p.id !== pl.id),
        ids = sh.ids;
      const title = sh.op === 'move' ? 'Move to playlist' : sh.op === 'toggle' ? 'Playlists' : 'Add to playlist';
      const sub = sh.op === 'toggle' ? 'Tap a playlist to add or remove this song.' : plural(ids.length, 'song');
      let h = `<h3>${title}</h3><div class="small">${sub}</div><div class="sgmenu">`;
      h += lists
        .map(p => {
          const has = ids.every(x => p.ids.indexOf(x) >= 0);
          return `<button class="sgmrow${has ? ' on' : ''}" data-act="sg-target" data-id="${esc(p.id)}">${songIcon(has ? 'check' : 'list', 20)}<span class="grow">${esc(p.name)}</span><span class="small">${p.ids.length}</span></button>`;
        })
        .join('');
      h += `<button class="sgmrow" data-act="sg-targetnew">${I('plus', 20)}<span>New playlist…</span></button></div>${msg}<div class="row" style="margin-top:10px"><button class="btn ghost grow" data-act="sg-sheetx">${sh.op === 'toggle' ? 'Done' : 'Cancel'}</button></div>`;
      return h;
    }
    if (sh.type === 'delmany') {
      const n = sh.ids.length,
        one = n === 1 ? S.get(sh.ids[0]) : null;
      return `<h3>Delete ${one ? '“' + esc(one.title) + '”' : plural(n, 'song')}?</h3><div class="small">${n === 1 ? 'The chart is' : 'The charts are'} removed from this phone and from every playlist.</div><div class="row" style="margin-top:14px"><button class="btn bad grow" data-act="sg-dodelmany">${songIcon('trash', 18)}Delete</button><button class="btn grow" data-act="sg-sheetx">Keep</button></div>`;
    }
    return '';
  }

  function endPick() {
    G.picking = false;
    G.picked = [];
  }

  function applyTarget(listId, sh) {
    const p = S.getList(listId);
    if (!p) return;
    if (sh.op === 'toggle') {
      const id = sh.ids[0];
      if (p.ids.indexOf(id) >= 0) S.removeFromList(p.id, id);
      else S.addToList(p.id, id);
      UI.draw();
      return;
    }
    const from = curList();
    const n = sh.op === 'move' && from ? S.moveToList(from.id, p.id, sh.ids) : S.addToList(p.id, sh.ids);
    const skip = sh.ids.length - n;
    G.sheet = null;
    endPick();
    toast(
      `${sh.op === 'move' ? 'Moved' : 'Added'} ${plural(sh.op === 'move' ? sh.ids.length : n, 'song')} to ${p.name}${skip && sh.op !== 'move' ? ', ' + skip + ' already there' : ''}`
    );
  }

  Object.assign(CT.songUI.actions, {
    'sg-smexport'(d) {
      G.id = d.id;
      G.sheet = { type: 'share' };
      UI.draw();
    },
    'sg-tab'(d) {
      G.tab = d.v;
      G.pl = null;
      G.q = '';
      endPick();
      G.keepScroll = false;
      UI.draw();
    },
    'sg-sort'(d) {
      CT.store.set(sortKey(), d.v);
      G.keepScroll = false;
      UI.draw();
    },
    'sg-swdel'(d) {
      const s = S.get(d.id);
      if (!s) return;
      const u = snapshot();
      S.remove(d.id);
      toast('Deleted ' + s.title, u);
    },
    'sg-swremove'(d) {
      const p = curList();
      if (!p) return;
      const u = snapshot();
      S.removeFromList(p.id, d.id);
      toast('Removed from ' + p.name, u);
    },
    'sg-swpldel'(d) {
      G.sheet = { type: 'pldelete', id: d.id };
      UI.draw();
    },
    'sg-pl'(d) {
      G.pl = d.id || null;
      G.tab = 'lists';
      G.q = '';
      endPick();
      G.keepScroll = false;
      UI.draw();
    },
    'sg-plnew'() {
      G.sheet = { type: 'plname' };
      UI.draw();
      UI.focusSoon('#sgplname');
    },
    'sg-addmenu'() {
      G.sheet = { type: 'addmenu' };
      UI.draw();
    },
    'sg-plmenu'() {
      G.sheet = { type: 'plmenu', id: G.pl };
      UI.draw();
    },
    'sg-plrename'() {
      G.sheet = { type: 'plname', id: G.pl };
      UI.draw();
      UI.focusSoon('#sgplname', true);
    },
    'sg-plsave'() {
      const sh = G.sheet,
        name = (($('#sgplname') || {}).value || '').trim();
      if (!name) {
        sh.msg = 'Give the playlist a name.';
        UI.draw();
        UI.focusSoon('#sgplname');
        return;
      }
      if (sh.id) {
        S.renameList(sh.id, name);
        G.sheet = null;
        UI.draw();
        return;
      }
      const p = S.createList(name);
      if (!p) {
        sh.msg = 'Storage is full.';
        UI.draw();
        return;
      }
      if (sh.ids && sh.ids.length) {
        applyTarget(p.id, { op: sh.op, ids: sh.ids });
        if (sh.op === 'toggle') {
          G.sheet = { type: 'target', op: 'toggle', ids: sh.ids };
          UI.draw();
        }
        return;
      }
      G.sheet = null;
      G.pl = p.id;
      G.keepScroll = false;
      UI.draw();
    },
    'sg-pldup'() {
      const c = S.dupList(G.pl);
      G.sheet = null;
      if (c) {
        G.pl = c.id;
        toast('Made ' + c.name);
      } else UI.draw();
    },
    'sg-plshare'() {
      const p = curList(),
        songs = p ? S.listSongs(p.id) : [];
      G.sheet = null;
      if (!songs.length) {
        toast('The playlist is empty');
        return;
      }
      UI.draw();
      UI.saveFile(UI.fileName(p.name) + '.html', S.exportHTML(songs, p.name), 'text/html');
    },
    'sg-plhide'(d) {
      const p = S.getList(d.id || G.pl);
      if (!p) return;
      S.setListHidden(p.id, !p.hidden);
      G.sheet = null;
      UI.draw();
    },
    'sg-pldel'() {
      G.sheet = { type: 'pldelete', id: G.pl };
      UI.draw();
    },
    'sg-pldodel'(d) {
      const p = S.getList(G.sheet.id);
      if (!p) return;
      const u = snapshot();
      if (d.v === 'all') S.remove(p.ids.slice());
      S.deleteList(p.id);
      G.sheet = null;
      if (G.pl === p.id) G.pl = null;
      G.tab = 'lists';
      toast(d.v === 'all' ? `Deleted ${p.name} and ${plural(p.ids.length, 'song')}` : 'Deleted playlist ' + p.name, u);
    },
    'sg-pick'() {
      G.sheet = null;
      G.picking = true;
      G.picked = [];
      UI.draw();
    },
    'sg-pickx'() {
      endPick();
      UI.draw();
    },
    'sg-pickone'(d) {
      const i = G.picked.indexOf(d.id);
      if (i >= 0) G.picked.splice(i, 1);
      else G.picked.push(d.id);
      UI.draw();
    },
    'sg-pickall'() {
      const pl = curList(),
        list = pl ? S.listSongs(pl.id) : S.visibleSongs(),
        q = G.q.trim().toLowerCase();
      const shown = (q ? list.filter(s => (s.title + ' ' + s.composer + ' ' + s.style).toLowerCase().indexOf(q) >= 0) : list).map(
        s => s.id
      );
      G.picked = shown.every(x => G.picked.indexOf(x) >= 0) ? [] : shown;
      UI.draw();
    },
    'sg-bulk'(d) {
      const ids = G.picked.slice();
      if (!ids.length) return;
      if (d.v === 'add' || d.v === 'move') {
        G.sheet = { type: 'target', op: d.v, ids };
        UI.draw();
        return;
      }
      if (d.v === 'export') {
        const pl = curList(),
          m = new Map(S.all().map(x => [x.id, x])),
          whole = pl && pl.ids.length === ids.length;
        const songs = (
          pl
            ? S.listSongs(pl.id)
                .map(x => x.id)
                .filter(x => ids.indexOf(x) >= 0)
            : ids
        )
          .map(x => m.get(x))
          .filter(Boolean);
        endPick();
        UI.draw();
        UI.saveFile(
          songs.length === 1
            ? UI.fileName(songs[0].title) + '.html'
            : whole
              ? UI.fileName(pl.name) + '.html'
              : `targetnote ${songs.length} songs.html`,
          S.exportHTML(songs, whole ? pl.name : null),
          'text/html'
        );
        return;
      }
      if (d.v === 'dup') {
        ids.forEach(x => S.duplicate(x, G.pl));
        endPick();
        toast('Duplicated ' + plural(ids.length, 'song'));
        return;
      }
      if (d.v === 'remove') {
        const p = curList();
        if (p) S.removeFromList(p.id, ids);
        endPick();
        toast(`Removed ${plural(ids.length, 'song')} from ${p ? p.name : 'the playlist'}`);
        return;
      }
      if (d.v === 'delete') {
        G.sheet = { type: 'delmany', ids };
        UI.draw();
        return;
      }
    },
    'sg-dodelmany'() {
      const ids = G.sheet.ids,
        u = snapshot();
      S.remove(ids);
      G.sheet = null;
      endPick();
      toast('Deleted ' + plural(ids.length, 'song'), u);
    },
    'sg-songmenu'(d) {
      G.sheet = { type: 'songmenu', id: d.id };
      UI.draw();
    },
    'sg-smadd'(d) {
      G.sheet = { type: 'target', op: 'add', ids: [d.id] };
      UI.draw();
    },
    'sg-smmove'(d) {
      G.sheet = { type: 'target', op: 'move', ids: [d.id] };
      UI.draw();
    },
    'sg-smdup'(d) {
      const c = S.duplicate(d.id, G.pl);
      G.sheet = null;
      if (c) toast('Made ' + c.title);
      else toast('Storage is full. The copy was not saved.');
    },
    'sg-smup'(d) {
      if (G.pl) S.moveInList(G.pl, d.id, -1);
      UI.draw();
    },
    'sg-smdown'(d) {
      if (G.pl) S.moveInList(G.pl, d.id, 1);
      UI.draw();
    },
    'sg-smremove'(d) {
      const p = curList();
      if (p) S.removeFromList(p.id, d.id);
      G.sheet = null;
      toast('Removed from ' + (p ? p.name : 'the playlist'));
    },
    'sg-smdel'(d) {
      G.sheet = { type: 'delmany', ids: [d.id] };
      UI.draw();
    },
    'sg-lists'() {
      G.sheet = { type: 'target', op: 'toggle', ids: [G.id] };
      UI.draw();
    },
    'sg-target'(d) {
      applyTarget(d.id, G.sheet);
    },
    'sg-targetnew'() {
      const sh = G.sheet;
      G.sheet = { type: 'plname', op: sh.op, ids: sh.ids };
      UI.draw();
      UI.focusSoon('#sgplname');
    }
  });

  Object.assign(UI, { curList, libHTML, listSheet, endPick });
})();
