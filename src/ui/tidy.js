// Keeps pages looking even (Yash, 2027-01-02). Two jobs, run whenever a screen or sheet is drawn:
// 1. Button rows are justified: every row spans the width, and the buttons are shared out so that no row is left
//    with a lone one. Equal columns when the count divides (9 positions make 3 x 3).
// 2. A page that would scroll by only a little is tightened, then scaled, until it fits.
(function () {
  const ROWS = '.chips, .so-styles, .justify';
  const OVER = 0.18; // the most a page may overflow (share of its height) and still be squeezed to fit
  const MINZ = 0.84;

  // Split widths into k rows that fit: the most even counts first, then the most even fill. null when none fits.
  function split(w, k, W, gap) {
    const n = w.length,
      best = [[{ cost: 0, cuts: [] }]];
    for (let r = 1; r <= k; r++) {
      best[r] = [];
      for (let end = r; end <= n; end++) {
        let sum = -gap;
        for (let from = end - 1; from >= r - 1; from--) {
          sum += w[from] + gap;
          if (sum > W && from < end - 1) break;
          const prev = best[r - 1][from];
          if (!prev) continue;
          const count = end - from,
            cost = prev.cost + 1e7 * (count - n / k) ** 2 + (count === 1 && n > 1 ? 1e9 : 0) + (W - sum) ** 2;
          if (!best[r][end] || cost < best[r][end].cost) best[r][end] = { cost, cuts: prev.cuts.concat(end) };
        }
      }
    }
    return best[k][n] || null;
  }

  function plan(w, W, gap) {
    let k = 1,
      x = -gap;
    w.forEach(v => {
      if (x + gap + v > W && x > 0) {
        k++;
        x = v;
      } else x += gap + v;
    });
    const a = split(w, k, W, gap),
      lone = p => p && w.length > 1 && p.cuts.some((c, i) => c - (p.cuts[i - 1] || 0) === 1);
    if (!lone(a)) return a;
    const b = k < w.length ? split(w, k + 1, W, gap) : null;
    return b && !lone(b) ? b : a;
  }

  function justify(box) {
    const items = [...box.children].filter(c => c.tagName === 'BUTTON' || c.tagName === 'LABEL');
    items.forEach(c => (c.style.width = c.style.flex = c.style.paddingLeft = c.style.paddingRight = c.style.whiteSpace = ''));
    box.classList.remove('tidied');
    if (!items.length || !box.clientWidth) return;
    box.classList.add('tidied');
    const W = box.clientWidth,
      gap = parseFloat(getComputedStyle(box).columnGap) || 0,
      // each button's own width on one line
      widths = () =>
        items.map(c => {
          c.style.flex = 'none';
          c.style.whiteSpace = 'nowrap';
          return Math.min(W, c.offsetWidth + 1); // offsetWidth rounds, and a hair short cuts the label
        });
    let w = widths(),
      p = plan(w, W, gap);
    const lone = () => !p || (items.length > 2 && p.cuts.some((c, i) => c - (p.cuts[i - 1] || 0) === 1));
    // a lone button: try slimmer padding before giving it a row of its own
    if (lone()) {
      items.forEach(c => (c.style.paddingLeft = c.style.paddingRight = '6px'));
      w = widths();
      p = plan(w, W, gap);
    }
    if (!p) return items.forEach(c => (c.style.flex = c.style.whiteSpace = ''));
    const rows = p.cuts.map((c, i) => [p.cuts[i - 1] || 0, c]),
      cols = rows[0][1],
      col = (W - gap * (cols - 1)) / cols,
      grid = rows.every(([a, b]) => b - a === cols) && Math.max(...w) <= col;
    rows.forEach(([a, b]) => {
      const spare = (W - gap * (b - a - 1) - w.slice(a, b).reduce((s, v) => s + v, 0)) / (b - a);
      for (let i = a; i < b; i++) {
        items[i].style.flex = 'none';
        items[i].style.width = Math.floor((grid ? col : w[i] + spare) * 10) / 10 - 0.1 + 'px';
      }
    });
  }

  const rowsIn = el => el.querySelectorAll(ROWS).forEach(justify);

  // #view, the sheets and the song screens' scrolling pages.
  function fit(page) {
    // the results screen is sized by app/fit-screen.js
    if (page.id === 'view' && document.documentElement.classList.contains('fit')) return rowsIn(page);
    const kids = [...page.children];
    page.classList.remove('snug');
    kids.forEach(k => (k.style.zoom = ''));
    rowsIn(page);
    // not the lists (rows are dragged and swiped), nor Band options: its switches must not move under the finger
    if (page.matches('.so') || page.querySelector('.sglist, .landing')) return;
    const h = page.clientHeight,
      over = () => page.scrollHeight - page.clientHeight;
    if (!h || over() <= 1 || over() > h * OVER) return;
    page.classList.add('snug');
    rowsIn(page);
    let z = 1;
    for (let i = 0; i < 5 && over() > 1 && z > MINZ; i++) {
      z = Math.max(MINZ, z * (1 - (over() + 2) / page.scrollHeight));
      kids.forEach(k => (k.style.zoom = z.toFixed(3)));
      rowsIn(page);
    }
    // still too tall: leave it at full size and let it scroll
    if (over() > 1) {
      page.classList.remove('snug');
      kids.forEach(k => (k.style.zoom = ''));
      rowsIn(page);
    }
  }

  const PAGES = '#view, .sheet, .sgscroll';
  function tidy(pages) {
    pages.forEach(p => p.isConnected && fit(p));
  }
  const all = () => tidy([...document.querySelectorAll(PAGES)]);

  function init() {
    new MutationObserver(muts => {
      const dirty = new Set();
      muts.forEach(m => {
        if (![...m.addedNodes].some(n => n.nodeType === 1)) return;
        const page = m.target.closest(PAGES);
        if (page) dirty.add(page);
        m.addedNodes.forEach(n => {
          if (n.nodeType !== 1) return;
          if (n.matches(PAGES)) dirty.add(n);
          n.querySelectorAll(PAGES).forEach(x => dirty.add(x));
        });
      });
      if (dirty.size) tidy([...dirty]);
    }).observe(document.body, { childList: true, subtree: true });
    window.addEventListener('resize', () => requestAnimationFrame(all));
    if (document.fonts) document.fonts.ready.then(all);
    all();
  }
  CT.tidy = { all, plan };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
