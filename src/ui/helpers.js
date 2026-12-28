// Page helpers: finding elements, escaping text, degree colours, number and date formats, screen orientation.
(function () {
  const $ = (s, r) => (r || document).querySelector(s);

  const $$ = (s, r) => Array.from((r || document).querySelectorAll(s));

  const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

  const DEGCOL = { R: 'var(--R)', 3: 'var(--T)', 5: 'var(--F)', 7: 'var(--S)' };

  const SVGNS = 'http://www.w3.org/2000/svg';

  function isLandscape() {
    return window.matchMedia && window.matchMedia('(orientation: landscape)').matches;
  }

  function boardOrient(settings) {
    if (settings.board === 'vertical') return 'v';
    if (settings.board === 'horizontal') return 'h';
    return isLandscape() ? 'h' : 'v';
  }

  const fmtMs = ms => (ms == null ? '–' : (ms / 1000).toFixed(1) + ' s');

  const pct = x => (x == null ? '–' : Math.round(x * 100) + '%');

  const mmss = ms => {
    const s = Math.max(0, Math.round(ms / 1000));
    return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0');
  };

  const fmtDate = t => {
    const d = new Date(t);
    return (
      d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' }) +
      ' ' +
      d.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' })
    );
  };

  CT.ui = { $, $$, esc, DEGCOL, SVGNS, isLandscape, boardOrient, fmtMs, pct, mmss, fmtDate };
})();
