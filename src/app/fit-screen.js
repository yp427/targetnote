// Scales a session or its results to fit the screen without scrolling.
(function () {
  const A = CT.app;
  const { $ } = CT.ui;

  // Session and results screens never scroll. When their content is taller than the screen, the prompt block
  // (chips, shape diagram, goal glyphs) shrinks with CSS zoom; the board takes the rest. Buttons keep their size.
  function shrinkTo(el, need, minZ) {
    const z = +el.style.zoom || 1,
      h = el.getBoundingClientRect().height;
    if (need <= 1 || h <= 0) return false;
    const nz = Math.max(minZ, (z * (h - need - 2)) / h);
    if (nz >= z - 0.004) return false;
    el.style.zoom = nz.toFixed(3);
    el.style.setProperty('--z', nz.toFixed(3)); // lets a full-width part undo the zoom on its margins
    return true;
  }

  function fitSession() {
    const root = $('.sess'),
      pr = root && root.querySelector('.prompt');
    if (!pr) return;
    pr.style.zoom = '';
    pr.style.removeProperty('--z');
    const wide = getComputedStyle(root).display === 'grid',
      lcol = root.querySelector('.lcol'),
      bw = $('#boardbox');
    for (let i = 0; i < 4; i++) {
      let need;
      if (wide) need = lcol.scrollHeight - lcol.clientHeight;
      else {
        // in portrait the fretboard keeps at least 42% of the screen and the staff card at least 17%
        const svg = bw && bw.querySelector('svg'),
          card = svg && svg.classList.contains('staffcard'),
          fret = svg && !card && !bw.querySelector('.staffwrap');
        const min = fret ? Math.min(root.clientHeight * 0.42, 340) : card ? Math.min(root.clientHeight * 0.17, 110) : 0;
        need = Math.max(0, min - (bw ? bw.clientHeight : 0)) + Math.max(0, root.scrollHeight - root.clientHeight);
      }
      if (!shrinkTo(pr, need, 0.45)) break;
    }
  }

  function fitResult() {
    const v = $('#view'),
      r = v.querySelector('.res');
    if (!r) return;
    r.style.zoom = '';
    for (let i = 0; i < 4; i++) if (!shrinkTo(r, v.scrollHeight - v.clientHeight, 0.5)) break;
  }

  Object.assign(A, { fitSession, fitResult });
})();
