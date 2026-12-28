'use strict';
var CT = typeof CT !== 'undefined' ? CT : {};
// Visual count-in (Yash, 2026-12-16): a card of beat slashes over the screen while the count-in bar clicks.
// Each slash fills with the accent colour on its click; the card goes away when the band comes in.
// It drives itself from the audio clock, so callers only start it where they schedule the count-in bar.
(function () {
  let el = null,
    raf = 0,
    run = null;

  // offsets (s) of the count-in clicks, matching Band count-in: quarters in 4/4 and quarter meters,
  // group starts in eighth meters; `beats` is the lead sheet bar length when no meter applies
  function clickTimes(meter, spb, beats) {
    const M = meter;
    if (!M || M.id === '4/4') return Array.from({ length: Math.max(1, Math.round(beats || 4)) }, (_, i) => i * spb);
    const p = spb * M.q;
    return M.unit === 4 ? Array.from({ length: M.n }, (_, i) => i * p) : M.starts.map(s => s * p);
  }

  function slashSVG(on) {
    // the staff's beat slash, larger: filled when counted, hollow before
    const line = (c, w, op) =>
      `<line x1="8" y1="46" x2="30" y2="6" stroke="${c}" stroke-width="${w}" stroke-linecap="round"${op ? ` stroke-opacity="${op}"` : ''}/>`;
    return `<svg viewBox="0 0 38 52" width="38" height="52" aria-hidden="true">${on ? line('var(--acc)', 13) : line('var(--acc)', 13, 0.55) + line('var(--panel2)', 8)}</svg>`;
  }

  function html(n, k) {
    let h = '';
    for (let i = 0; i < n; i++) h += `<i class="${i <= k ? 'on' : ''}">${slashSVG(i <= k)}</i>`;
    return h;
  }

  function stop() {
    if (raf) cancelAnimationFrame(raf);
    raf = 0;
    run = null;
    if (el) {
      el.remove();
      el = null;
    }
  }

  // Over a guitar staff the card would hide the first chord and target: sit under the staff, or in the empty
  // panel beside it in landscape. Elsewhere it stays centred.
  function place() {
    const staff = document.querySelector('#staffwrap, #sgstaff'),
      panel = document.querySelector('#landpanel, #sgpanel'),
      card = el.firstChild;
    if (!staff || !panel || !staff.offsetParent) {
      card.style.position = '';
      return;
    }
    const S = staff.getBoundingClientRect(),
      P = panel.getBoundingClientRect(),
      C = card.getBoundingClientRect(),
      beside = P.right <= S.left + 1 || P.left >= S.right - 1;
    const x = beside ? (P.left + P.right) / 2 : innerWidth / 2,
      y = beside ? (P.top + P.bottom) / 2 : Math.min(S.bottom + 16 + C.height / 2, innerHeight - C.height / 2 - 8);
    Object.assign(card.style, { position: 'absolute', left: x - C.width / 2 + 'px', top: y - C.height / 2 + 'px' });
  }

  function frame() {
    raf = 0;
    const r = run;
    if (!r) return;
    const now = r.clock();
    if (!r.alive() || now >= r.end || now == null) {
      stop();
      return;
    }
    let k = -1;
    r.times.forEach((t, i) => {
      if (now >= r.t0 + t - 0.01) k = i;
    });
    if (!el) {
      el = document.createElement('div');
      el.className = 'cntin';
      el.setAttribute('role', 'status');
      document.body.appendChild(el);
    }
    if (k !== r.k) {
      r.k = k;
      el.innerHTML = `<div class="cntcard">${html(r.times.length, k)}</div>`;
      el.setAttribute('aria-label', k < 0 ? 'Count-in' : 'Count ' + (k + 1));
      place();
    }
    raf = requestAnimationFrame(frame);
  }

  // o: { t0 (audio time of the first click), spb, meter, beats, clock() -> audio time, alive() -> bool }
  function start(o) {
    stop();
    if (typeof document === 'undefined') return;
    const times = clickTimes(o.meter, o.spb, o.beats),
      len = (o.meter && o.meter.id !== '4/4' ? o.meter.beats : o.beats || 4) * o.spb;
    run = { t0: o.t0, times, end: o.t0 + len, clock: o.clock, alive: o.alive || (() => true), k: -2 };
    raf = requestAnimationFrame(frame); // after the caller marks itself running
  }

  CT.countIn = { start, stop, clickTimes };
})();
