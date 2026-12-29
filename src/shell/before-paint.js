/* Theme before first paint: dark (default), light or auto (follows the system). Only the simple look has a light theme. */
(function () {
  var t = 'dark',
    k = 'bold';
  try {
    var S = JSON.parse(localStorage.getItem('ct1.settings') || '{}') || {};
    t = S.theme || 'dark';
    if (S.look === 'simple') k = 'simple';
  } catch (e) {}
  if (t === 'auto') t = window.matchMedia && matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark';
  var L = k === 'simple' && t === 'light',
    h = document.documentElement;
  h.setAttribute('data-theme', L ? 'light' : 'dark');
  h.dataset.tc = k === 'bold' ? '#f05a28' : L ? '#f5f1e8' : '#0a0c0f';
  h.dataset.look = k;
  h.dataset.sb = 'default';
  /* Splash: once per app launch. sessionStorage lives as long as the tab or home-screen app process, so a reload,
   a bfcache restore or a resume from the background skips it; closing and reopening the app starts a new session. */
  var show = true;
  try {
    var n = performance.getEntriesByType && performance.getEntriesByType('navigation')[0];
    if (n && n.type === 'back_forward') show = false;
  } catch (e) {}
  if (document.visibilityState === 'hidden') show = false;
  try {
    if (sessionStorage.getItem('tn.splash')) show = false;
    sessionStorage.setItem('tn.splash', '1');
  } catch (e) {}
  if (show) h.classList.add('splash');
  document.getElementById('themecolor').setAttribute('content', show ? '#f05a28' : h.dataset.tc);
  document.getElementById('statusbar').setAttribute('content', h.dataset.sb);
})();
