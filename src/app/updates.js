// Loads a newly published version when the app comes back to the front. iOS keeps the app in memory for days, so
// without this the old page stays until the app is force-closed. The build writes the page's own version into it
// and the newest one into version.txt.
(function () {
  const A = CT.app;
  const VERSION = '/*VERSION*/';
  const PLACE = 'tn.place'; // the open page, kept across the reload

  try {
    Object.assign(A, JSON.parse(sessionStorage.getItem(PLACE) || '{}'));
    sessionStorage.removeItem(PLACE);
  } catch (e) {}

  // Settings is left out: a mic calibration may be running there. A lead sheet may hold unsaved typing or a playing song.
  const idle = () => !document.hidden && !A.session && !A.result && !A.sheet && !CT.songState.view && A.tab !== 'settings';

  async function checkForUpdate() {
    if (!idle()) return;
    try {
      const res = await fetch('version.txt', { cache: 'no-store' });
      if (!res.ok) return;
      const newest = (await res.text()).trim();
      if (!/^[0-9a-f]{12}$/.test(newest) || newest === VERSION || !idle()) return;
      sessionStorage.setItem(PLACE, JSON.stringify({ tab: A.tab, pathway: A.pathway, unitSel: A.unitSel }));
      location.reload();
    } catch (e) {} // offline: try again next time
  }

  document.addEventListener('visibilitychange', checkForUpdate);
})();
