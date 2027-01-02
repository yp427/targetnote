// Open mode song picker: a field that opens a full-screen search over the lead sheet library.
// Matches title and composer, scopes to a playlist (songs of hidden playlists show only there), keeps recent picks, and draws at most CAP rows
// so a library of thousands stays fast.
(function () {
  const S = CT.songs,
    { $, esc } = CT.ui,
    I = CT.kit.I;
  const CAP = 60;
  const SEARCH =
    '<svg class="ic" aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><circle cx="11" cy="11" r="6.5"/><path d="M16 16l4.5 4.5"/></svg>';
  const P = { open: false, q: '', scope: 'all', idx: null, lists: [] };

  // lower case, accents and apostrophes dropped, other punctuation as spaces
  const norm = t =>
    String(t || '')
      .normalize('NFD')
      .replace(/[̀-ͯ]/g, '')
      .toLowerCase()
      .replace(/['’`]/g, '')
      .replace(/[^a-z0-9]+/g, ' ')
      .trim();
  const recent = () => S.recent(),
    remember = id => S.remember(id);

  function build() {
    const songs = S.sortSongs(S.all(), 'title');
    P.idx = songs.map(s => {
      const t = norm(s.title),
        c = norm(s.composer);
      return { s, t, tw: ' ' + t, c, all: t + ' | ' + c };
    });
    P.shown = new Set(S.visibleSongs().map(s => s.id));
    P.byId = new Map(P.idx.map(x => [x.s.id, x]));
    P.lists = S.lists()
      .map(p => ({ id: p.id, name: p.name, hidden: p.hidden, ids: new Set(p.ids) }))
      .filter(p => p.ids.size)
      .sort((a, b) => a.hidden - b.hidden);
  }
  // every typed word must appear; title starts rank first, then title word starts, title anywhere, composer only
  function search(q) {
    const sc = P.lists.find(p => p.id === P.scope),
      ids = sc ? sc.ids : P.shown,
      pool = P.idx.filter(x => ids.has(x.s.id));
    const nq = norm(q);
    if (!nq) return pool;
    const toks = nq.split(' '),
      out = [];
    for (const x of pool) {
      let hit = true;
      for (const k of toks)
        if (x.all.indexOf(k) < 0) {
          hit = false;
          break;
        }
      if (!hit) continue;
      const r = x.t.startsWith(nq) ? 0 : x.tw.indexOf(' ' + toks[0]) >= 0 ? 1 : x.t.indexOf(toks[0]) >= 0 ? 2 : 3;
      out.push([r, x]);
    }
    out.sort((a, b) => a[0] - b[0]);
    return out.map(a => a[1]);
  }

  const row = (x, on) =>
    `<button class="sgrow spkrow${on ? ' on' : ''}" data-act="spk-pick" data-id="${esc(x.s.id)}"><div class="grow"><b>${esc(x.s.title)}</b><div class="small">${esc(S.composerDisplay(x.s.composer))}</div></div>${on ? `<span class="spkck">${I('check', 18)}</span>` : ''}</button>`;
  function listHTML() {
    const cur = window.A.free.song,
      res = search(P.q);
    let h = '';
    if (!P.q.trim() && P.scope === 'all') {
      const rec = recent()
        .map(id => P.byId.get(id))
        .filter(x => x && P.shown.has(x.s.id))
        .slice(0, 5);
      if (rec.length)
        h += `<div class="spkh">Recent</div><div class="sglist">${rec.map(x => row(x, x.s.id === cur)).join('')}</div><div class="spkh">All songs</div>`;
    }
    if (!res.length)
      return (
        h + `<div class="sgempty sm"><b>No songs match</b><div class="small">Try part of the title or the composer's name.</div></div>`
      );
    h += `<div class="sglist">${res
      .slice(0, CAP)
      .map(x => row(x, x.s.id === cur))
      .join('')}</div>`;
    h += `<div class="small sgcount">${res.length > CAP ? `Showing ${CAP} of ${res.length.toLocaleString()}. Keep typing to narrow.` : res.length + (res.length === 1 ? ' song' : ' songs')}</div>`;
    return h;
  }
  function chipsHTML() {
    if (!P.lists.length) return '';
    const c = (id, label, off) =>
      `<button class="chip${P.scope === id ? ' on' : ''}${off ? ' off' : ''}" data-act="spk-scope" data-v="${esc(id)}">${esc(label)}</button>`;
    return `<div class="sgsort spkchips">${c('all', 'All songs')}${P.lists.map(p => c(p.id, p.name, p.hidden)).join('')}</div>`;
  }
  function rootEl() {
    let r = $('#spkroot');
    if (!r) {
      r = document.createElement('div');
      r.id = 'spkroot';
      r.hidden = true;
      $('#app').appendChild(r);
    }
    return r;
  }
  function draw() {
    const r = rootEl();
    r.hidden = !P.open;
    if (!P.open) {
      r.innerHTML = '';
      return;
    }
    r.innerHTML = `<div class="sgtop spktop"><button class="iconbtn" data-act="spk-close" aria-label="Back">${I('back', 20)}</button><label class="sgsearch spkq">${SEARCH}<input id="spkq" type="search" placeholder="Search title or composer" value="${esc(P.q)}" autocomplete="off" autocorrect="off" autocapitalize="off" spellcheck="false" enterkeyhint="go">${CT.ui.clearX()}</label></div>${chipsHTML()}<div class="sgscroll" id="spklist">${listHTML()}</div>`;
  }
  function redrawList() {
    const l = $('#spklist');
    if (l) {
      l.innerHTML = listHTML();
      l.scrollTop = 0;
    }
  }

  function open() {
    build();
    P.open = true;
    P.q = '';
    if (P.scope !== 'all' && !P.lists.some(p => p.id === P.scope)) P.scope = 'all';
    draw();
    setTimeout(() => {
      const i = $('#spkq');
      if (i) i.focus();
    }, 30);
  }
  function close() {
    P.open = false;
    P.idx = null;
    P.byId = null;
    draw();
  }
  function pick(id) {
    if (!S.get(id)) return;
    window.A.free.song = id;
    remember(id);
    close();
    if (window.A.render) window.A.render();
  }

  // the Open mode field: current song title and composer, tap to search
  function field(id) {
    const s = id ? S.get(id) : null;
    return `<button class="spkfield" data-act="spk-open" aria-label="Choose song">${SEARCH}<span class="grow"><b>${s ? esc(s.title) : 'Choose a song'}</b>${s && s.composer ? `<span class="small">${esc(S.composerDisplay(s.composer))}</span>` : ''}</span>${I('chev', 18)}</button>`;
  }

  function init() {
    document.addEventListener(
      'click',
      e => {
        const el = e.target.closest && e.target.closest('[data-act^="spk-"]');
        if (!el) return;
        e.stopPropagation();
        e.preventDefault();
        const act = el.dataset.act;
        if (act === 'spk-open') open();
        else if (act === 'spk-close') close();
        else if (act === 'spk-pick') pick(el.dataset.id);
        else if (act === 'spk-scope') {
          P.scope = el.dataset.v;
          document.querySelectorAll('.spkchips .chip').forEach(c => c.classList.toggle('on', c.dataset.v === P.scope));
          redrawList();
        }
      },
      true
    );
    document.addEventListener('input', e => {
      if (e.target.id === 'spkq') {
        P.q = e.target.value;
        redrawList();
      }
    });
    document.addEventListener('keydown', e => {
      if (!P.open) return;
      if (e.key === 'Escape') {
        e.preventDefault();
        close();
      } else if (e.key === 'Enter' && e.target.id === 'spkq') {
        e.preventDefault();
        const r = search(P.q);
        if (r.length) pick(r[0].s.id);
      }
    });
  }
  CT.songPick = {
    field,
    open,
    close,
    search: q => {
      if (!P.idx) build();
      return search(q).map(x => x.s.id);
    },
    state: P
  };
  if (typeof document !== 'undefined') {
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
    else init();
  }
})();
