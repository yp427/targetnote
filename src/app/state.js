// The state of the app outside a drill: open tab, settings, current session, audio objects.
// A also carries the functions that the files in app/ share, and A.actions maps each data-act name in the page to
// what a tap on it does.
(function () {
  const A = {
    tab: 'practice',
    pathway: null,
    settings: CT.settings(),
    unitSel: null,
    sheet: null,
    session: null,
    ctx: null,
    mic: null,
    band: null,
    free: { drill: null, task: 't3', degs: ['3'], unit: 'ALL', quality: 'major', count: 20, rung: 1, plan: 'announced', deg: '3' },
    logDays: 7,
    result: null,
    wake: null,
    lastSig: '',
    landSig: '',
    cal: {},
    actions: {}
  };
  CT.app = window.A = A;

  function setS(path, val) {
    const p = path.split('.');
    let o = A.settings;
    for (let i = 0; i < p.length - 1; i++) o = o[p[i]];
    o[p[p.length - 1]] = val;
    CT.saveSettings(A.settings);
    if (path === 'style') CT.loadRecorded(CT.recordedFor(val)).catch(() => {}); // ready before the band starts
  }

  const getS = path => path.split('.').reduce((o, k) => o[k], A.settings);

  const COUNTS = [10, 20, 30];

  Object.assign(A, { setS, getS, COUNTS });
})();
