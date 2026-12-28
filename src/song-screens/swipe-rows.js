// Swipe left on a list row to show its buttons: Delete, and Hide or Unhide on a playlist.
(function () {
  const UI = CT.songUI;
  const { esc } = CT.ui;

  // btns: [{ act, label, icon, cls }], left to right; off grays the row out
  const swipeRow = (inner, id, btns, off) =>
    `<div class="sgrow sw${off ? ' off' : ''}" data-swipe="1"><div class="sgsw">${inner}</div><div class="sgacts">${btns
      .map(
        b => `<button class="${b.cls || 'sgdel'}" data-act="${b.act}" data-id="${esc(id)}">${b.icon || ''}<span>${b.label}</span></button>`
      )
      .join('')}</div></div>`;

  const SW = { el: null, x0: 0, y0: 0, dx: 0, on: false, open: null, moved: false };

  const swW = row => {
    const b = row.querySelector('.sgacts');
    return b ? b.offsetWidth : 88;
  };

  function swSet(row, x, anim) {
    const c = row.querySelector('.sgsw');
    if (!c) return;
    c.style.transition = anim ? 'transform .2s ease' : 'none';
    c.style.transform = x ? `translateX(${x}px)` : '';
    row.classList.toggle('open', x < 0);
  }

  function swClose(anim) {
    if (SW.open && SW.open.isConnected) swSet(SW.open, 0, anim !== false);
    SW.open = null;
  }

  function swDown(e) {
    SW.swallow = false;
    const row = e.target.closest && e.target.closest('#songroot .sgrow.sw');
    if (SW.open && (!row || row !== SW.open || !e.target.closest('.sgacts'))) {
      const was = SW.open;
      swClose();
      if (row === was || !e.target.closest('.sgacts')) {
        SW.swallow = true;
      }
    }
    if (!row || e.target.closest('.sgacts')) return;
    SW.el = row;
    SW.x0 = e.clientX;
    SW.y0 = e.clientY;
    SW.dx = 0;
    SW.on = false;
    SW.moved = false;
  }

  function swMove(e) {
    if (!SW.el) return;
    const dx = e.clientX - SW.x0,
      dy = e.clientY - SW.y0;
    if (!SW.on) {
      if (Math.abs(dy) > 10 && Math.abs(dy) > Math.abs(dx)) {
        SW.el = null;
        return;
      }
      if (dx < -8 && Math.abs(dx) > Math.abs(dy) * 1.2) SW.on = true;
      else return;
    }
    SW.moved = true;
    SW.dx = Math.max(-swW(SW.el) - 40, Math.min(0, dx));
    swSet(SW.el, SW.dx);
    if (e.cancelable) e.preventDefault();
  }

  function swUp() {
    const row = SW.el;
    SW.el = null;
    if (!row || !SW.on) return;
    const w = swW(row);
    if (SW.dx < -w * 0.45) {
      swSet(row, -w, true);
      SW.open = row;
    } else swSet(row, 0, true);
    SW.swallow = true;
  }

  Object.assign(UI, { swipeRow, SW, swSet, swDown, swMove, swUp });
})();
