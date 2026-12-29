// The Playlists tab's list: its sort chips, and tap and hold to drag a playlist to a new place.
(function () {
  const S = CT.songs;
  const G = CT.songState;
  const UI = CT.songUI;
  const { $, $$, esc } = CT.ui;
  const { I } = CT.kit;
  const { songIcon, toast, snapshot, plural, swipeRow, SW } = UI;

  const SORTS = [
    ['custom', 'Custom'],
    ['name', 'A to Z'],
    ['added', 'Date added']
  ];
  const HOLD_MS = 400;
  const EDGE = 70; // px from the top or bottom of the list where a drag scrolls it

  const sortBy = () => CT.store.get('playlistSort', 'custom');

  // playlists in the order the tab shows them; the stored order is the custom one
  const sortedLists = () => S.sortLists(S.lists(), sortBy());

  function row(p) {
    return swipeRow(
      `<button class="sgopen" data-act="sg-pl" data-id="${esc(p.id)}"><span class="sgplic">${songIcon(p.hidden ? 'eyeoff' : 'list', 20)}</span><div class="grow"><b>${esc(p.name)}</b><div class="small">${plural(S.listSongs(p.id).length, 'song')}${p.hidden ? ' · hidden' : ''}</div></div>${I('chev', 18)}</button>`,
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
  }

  function playlistsHTML() {
    const lists = sortedLists(),
      by = sortBy();
    const chips =
      lists.length > 1
        ? `<div class="sgsort sgplsort"><span class="small">Sort</span>${SORTS.map(
            x => `<button class="chip${by === x[0] ? ' on' : ''}" data-act="sg-plsort" data-v="${x[0]}">${x[1]}</button>`
          ).join('')}</div>`
        : '';
    return `${chips}<div class="sglist sgplists">${lists.map(row).join('')}</div><div class="small sgcount">${plural(lists.length, 'playlist')}</div>`;
  }

  // ---- tap and hold, then drag
  let hold = null, // { row, x, y, timer } while waiting for the hold
    drag = null; // { row, rows, tops, h, from, to, y0, y, scroller, scroll0, raf } once a row is lifted

  function dropHold() {
    if (hold) clearTimeout(hold.timer);
    hold = null;
  }

  function down(e) {
    dropHold();
    if (drag) return;
    const r = e.target.closest && e.target.closest('.sgplists .sgrow');
    // SW.swallow: this touch closed a swiped row
    if (!r || !e.isPrimary || e.button || SW.swallow || e.target.closest('.sgacts') || r.parentNode.children.length < 2) return;
    hold = { row: r, x: e.clientX, y: e.clientY, timer: setTimeout(lift, HOLD_MS) };
  }

  function lift() {
    const { row: r, y } = hold;
    hold = null;
    if (!r.isConnected || SW.on) return;
    SW.el = null;
    // a toast that ends mid-drag would redraw the list
    G.toast = null;
    const t = $('#songroot .sgtoast');
    if (t) t.remove();
    const rows = $$('.sgrow', r.parentNode),
      scroller = r.closest('.sgscroll'),
      from = rows.indexOf(r);
    drag = {
      row: r,
      rows,
      tops: rows.map(x => x.offsetTop),
      h: r.offsetHeight,
      from,
      to: from,
      y0: y,
      y,
      scroller,
      scroll0: scroller.scrollTop
    };
    r.parentNode.classList.add('dragging');
    r.classList.add('drag');
    drag.raf = requestAnimationFrame(edgeScroll);
  }

  function place() {
    const { row: r, rows, tops, h, from, scroller } = drag,
      last = rows.length - 1,
      end = tops[last] + rows[last].offsetHeight - h;
    const top = Math.max(tops[0], Math.min(end, tops[from] + drag.y - drag.y0 + scroller.scrollTop - drag.scroll0));
    let to = from;
    rows.forEach((x, i) => {
      const c = tops[i] + x.offsetHeight / 2;
      if (i < from && top < c) to = Math.min(to, i);
      if (i > from && top + h > c) to = Math.max(to, i);
    });
    drag.to = to;
    rows.forEach((x, i) => {
      const by = x === r ? top - tops[from] : i > from && i <= to ? -h : i < from && i >= to ? h : 0;
      x.style.transform = by ? `translateY(${by}px)` : '';
    });
  }

  function edgeScroll() {
    if (!drag) return;
    if (!drag.row.isConnected) {
      drag = null;
      return;
    }
    const b = drag.scroller.getBoundingClientRect(),
      over = Math.min(0, drag.y - b.top - EDGE) + Math.max(0, drag.y - b.bottom + EDGE);
    if (over && drag.y !== drag.y0) {
      const was = drag.scroller.scrollTop;
      drag.scroller.scrollTop += Math.max(-12, Math.min(12, over / 5));
      if (drag.scroller.scrollTop !== was) place();
    }
    drag.raf = requestAnimationFrame(edgeScroll);
  }

  function move(e) {
    if (hold && Math.hypot(e.clientX - hold.x, e.clientY - hold.y) > 8) dropHold();
    if (!drag || !e.isPrimary) return;
    drag.y = e.clientY;
    place();
  }

  function finish(keep) {
    dropHold();
    if (!drag) return;
    const d = drag;
    drag = null;
    cancelAnimationFrame(d.raf);
    if (!d.row.isConnected) return;
    SW.swallow = true; // the tap that ends a drag doesn't open the playlist
    const id = r => r.querySelector('.sgopen').dataset.id,
      moved = id(d.row),
      at = d.row.getBoundingClientRect().top;
    if (keep && d.to !== d.from) {
      const ids = d.rows.map(id),
        by = sortBy(),
        undo = snapshot();
      ids.splice(d.to, 0, ids.splice(d.from, 1)[0]);
      S.orderLists(ids);
      CT.store.set('playlistSort', 'custom');
      // from another sort, the order on screen replaces the custom one, so offer the old one back
      if (by !== 'custom')
        toast('Saved as your custom order', () => {
          undo();
          CT.store.set('playlistSort', by);
        });
      else UI.draw();
    } else UI.draw();
    // slide from where it was let go into its place
    const r = $$('.sgplists .sgrow').find(x => id(x) === moved);
    if (!r) return;
    const gap = at - r.getBoundingClientRect().top;
    r.classList.add('drag');
    r.style.transform = `translateY(${gap}px)`;
    r.getBoundingClientRect();
    r.classList.add('settle');
    r.style.transform = '';
    setTimeout(() => r.classList.remove('drag', 'settle'), 180);
  }

  document.addEventListener('pointerdown', down);
  document.addEventListener('pointermove', move);
  document.addEventListener('pointerup', () => finish(true));
  document.addEventListener('pointercancel', () => finish(false));
  // keeps the page still under a lifted row; the listener has to be there before the touch starts
  document.addEventListener('touchmove', e => drag && e.cancelable && e.preventDefault(), { passive: false });
  document.addEventListener('contextmenu', e => (drag || hold) && e.preventDefault());

  Object.assign(UI.actions, {
    'sg-plsort'(d) {
      CT.store.set('playlistSort', d.v);
      G.keepScroll = false;
      UI.draw();
    }
  });

  Object.assign(UI, { playlistsHTML, sortedLists });
})();
