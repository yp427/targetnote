// Light and dark theme, for the simple look. The bold look has one set of colours and stays on the dark base.
(function () {
  const A = CT.app;

  // Theme: data-theme on <html> switches the CSS variables (the inline head script does the same before first paint)
  const lightMQ = window.matchMedia ? matchMedia('(prefers-color-scheme: light)') : null;

  function applyTheme() {
    const t = A.settings.theme || 'dark',
      simple = A.settings.look === 'simple',
      light = simple && (t === 'light' || (t === 'auto' && !!lightMQ && lightMQ.matches));
    document.documentElement.setAttribute('data-theme', light ? 'light' : 'dark');
    const h = document.documentElement;
    h.dataset.tc = !simple ? '#f05a28' : light ? '#f5f1e8' : '#0a0c0f';
    h.dataset.look = simple ? 'simple' : 'bold';
    h.dataset.sb = 'default';
    if (h.classList.contains('splash')) return; // the splash has its own bar colour and restores these when it ends
    const tc = document.getElementById('themecolor');
    if (tc) tc.setAttribute('content', h.dataset.tc);
    const sb = document.getElementById('statusbar');
    if (sb) sb.setAttribute('content', h.dataset.sb);
  }

  if (lightMQ) {
    const f = () => {
      if (A.settings.theme === 'auto') applyTheme();
    };
    if (lightMQ.addEventListener) lightMQ.addEventListener('change', f);
    else if (lightMQ.addListener) lightMQ.addListener(f);
  }

  Object.assign(A, { applyTheme });
})();
