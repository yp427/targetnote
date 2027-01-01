// Draws the open page and its tabs, routes taps to A.actions, and starts the app.
(function () {
  const A = CT.app;
  const { $ } = CT.ui;
  const {
    setS,
    applyTheme,
    fmtFor,
    titleHTML,
    homeHTML,
    freeHTML,
    logHTML,
    SET_GROUPS,
    groupHead,
    settingsHTML,
    fitResult,
    resultHTML,
    styleAPI,
    openStyleOpts,
    splashChord
  } = A;

  const ICON = {
    practice:
      '<svg class="pickico" viewBox="0 0 48 46"><path d="M5 9C13 1 35 0 43 8C47 13 42 25 37 33C33 40 28 45 24 45C19 45 14 39 10 32C5 24 1 14 5 9z" fill="currentColor" stroke="none" transform="rotate(-7 24 23)"/></svg>',
    free: '<svg viewBox="0 0 24 24"><path d="M12.00 11.40 L12.14 11.31 L12.32 11.27 L12.52 11.26 L12.73 11.32 L12.94 11.43 L13.13 11.59 L13.29 11.82 L13.40 12.09 L13.45 12.40 L13.43 12.73 L13.33 13.06 L13.15 13.39 L12.89 13.68 L12.56 13.92 L12.16 14.09 L11.72 14.18 L11.25 14.18 L10.78 14.07 L10.32 13.85 L9.90 13.53 L9.54 13.11 L9.27 12.61 L9.10 12.05 L9.05 11.44 L9.14 10.81 L9.35 10.20 L9.70 9.63 L10.18 9.13 L10.76 8.73 L11.44 8.44 L12.17 8.30 L12.95 8.32 L13.72 8.50 L14.45 8.84 L15.12 9.34 L15.68 9.98 L16.11 10.74 L16.38 11.59 L16.47 12.49 L16.37 13.42 L16.08 14.33 L15.60 15.17 L14.94 15.92 L14.13 16.52 L13.19 16.96 L12.16 17.20 L11.09 17.22 L10.01 17.02 L8.98 16.60 L8.04 15.96 L7.24 15.13 L6.61 14.14 L6.19 13.01 L6.00 11.81 L6.07 10.58 L6.39 9.36 L6.96 8.22 L7.77 7.20 L8.78 6.35 L9.96 5.72 L11.26 5.34 L12.64 5.23 L14.03 5.41 L15.37 5.87 L16.61 6.60 L17.69 7.59 L18.56 8.79 L19.17 10.16 L19.49 11.65 L19.51 13.19 L19.20 14.72 L18.59 16.18 L17.67 17.50 L16.50 18.62 L15.10 19.48 L13.54 20.05 L11.87 20.30 L10.17 20.20 L8.50 19.75 L6.95 18.96"/></svg>',
    log: '<svg viewBox="0 0 24 24"><path d="M4 19V9M10 19V5M16 19v-7M21 19H3"/></svg>',
    settings:
      '<svg viewBox="0 0 24 24"><path d="M4 7h10M18 7h2M4 17h2M10 17h10"/><circle cx="16" cy="7" r="2"/><circle cx="8" cy="17" r="2"/></svg>'
  };

  const TABS = [
    ['practice', 'Practice'],
    ['free', 'Open'],
    ['log', 'Log']
  ]; // Settings opens from the gear by the wordmark

  // small plain gear at the right end of the wordmark row (Settings has no tab)
  const gearBtn = on => `<button class="hgear${on ? ' on' : ''}" data-act="tab" data-v="settings" aria-label="Settings">${GEAR}</button>`;

  const GEAR =
    '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12.22 2h-.44a2 2 0 0 0-2 2v.18a2 2 0 0 1-1 1.73l-.43.25a2 2 0 0 1-2 0l-.15-.08a2 2 0 0 0-2.73.73l-.22.38a2 2 0 0 0 .73 2.73l.15.1a2 2 0 0 1 1 1.72v.51a2 2 0 0 1-1 1.74l-.15.09a2 2 0 0 0-.73 2.73l.22.38a2 2 0 0 0 2.73.73l.15-.08a2 2 0 0 1 2 0l.43.25a2 2 0 0 1 1 1.73V20a2 2 0 0 0 2 2h.44a2 2 0 0 0 2-2v-.18a2 2 0 0 1 1-1.73l.43-.25a2 2 0 0 1 2 0l.15.08a2 2 0 0 0 2.73-.73l.22-.39a2 2 0 0 0-.73-2.73l-.15-.08a2 2 0 0 1-1-1.74v-.5a2 2 0 0 1 1-1.74l.15-.09a2 2 0 0 0 .73-2.73l-.22-.38a2 2 0 0 0-2.73-.73l-.15.08a2 2 0 0 1-2 0l-.43-.25a2 2 0 0 1-1-1.73V4a2 2 0 0 0-2-2z"/><circle cx="12" cy="12" r="3"/></svg>';

  function render() {
    if (A.session) {
      $('#sessroot').hidden = false;
      $('#app').classList.add('insess');
    } else {
      $('#sessroot').hidden = true;
      $('#app').classList.remove('insess');
    }
    document.documentElement.classList.toggle('fit', !!(A.session || A.result));
    if (A.result) {
      $('#view').innerHTML = `<div class="res">${resultHTML()}</div>`;
      $('#view').scrollTop = 0;
      $('#tabs').hidden = true;
      fitResult();
      return;
    }
    if (!A.pathway && !A.session) {
      $('#view').innerHTML = titleHTML();
      $('#view').scrollTop = 0;
      $('#tabs').hidden = true;
      return;
    }
    $('#tabs').hidden = !!A.session;
    const body = A.tab === 'practice' ? homeHTML() : A.tab === 'free' ? freeHTML() : A.tab === 'log' ? logHTML() : settingsHTML();
    const sc = $('#view').scrollTop;
    $('#view').innerHTML = body;
    $('#view').scrollTop = sc;
    const br = $('#brand'),
      g = br && br.querySelector('.hgear'),
      gh = gearBtn(A.tab === 'settings');
    if (br) {
      if (g) g.outerHTML = gh;
      else br.insertAdjacentHTML('beforeend', gh);
    }
    $('#tabs').innerHTML = TABS.map(
      t => `<button class="${A.tab === t[0] ? 'on' : ''}" data-act="tab" data-v="${t[0]}">${ICON[t[0]]}${t[1]}</button>`
    ).join('');
  }

  function onClick(e) {
    const el = e.target.closest('[data-act]');
    if (!el) return;
    const act = el.dataset.act;
    if (act === 'bg') {
      if (e.target !== el) return;
      // an open menu of sounds closes first
      if (A.sheet && A.sheet.menu) CT.styleUI.click('so-away', el, A.styleAPI);
      else A.closeSheet();
      return;
    }
    if (act.startsWith('so-') && CT.styleUI.click(act, el, A.styleAPI)) return;
    const run = A.actions[act];
    if (run) run(el.dataset, el, e);
  }

  function onInput(e) {
    const el = e.target;
    if (CT.styleUI.input(el, styleAPI)) return;
    if (el.dataset.act !== 'range') return;
    const v = parseFloat(el.value);
    setS(el.dataset.k, v);
    const f = fmtFor(el.dataset.k),
      lab = $('#rv-' + el.dataset.k.replace('.', '-'));
    if (lab) lab.textContent = f ? f(v) : v;
    // a slider moved: show or hide its group's revert button without redrawing the page under the finger
    const top = el.dataset.k.split('.')[0],
      g = Object.keys(SET_GROUPS).find(x => SET_GROUPS[x].includes(top)),
      hd = g && $(`h2.shead[data-g="${g}"]`);
    if (hd) hd.outerHTML = groupHead(hd.dataset.title, g);
  }

  function onPointer(e) {
    const hit = e.target.closest && e.target.closest('.hit');
    if (!hit || !A.session) return;
    e.preventDefault();
    // sound first so the note starts as the finger lands; right and wrong taps both play
    if (A.settings.fretSound && A.fret) A.fret.play(+hit.dataset.s, +hit.dataset.f);
    A.session.tap(+hit.dataset.s, +hit.dataset.f);
  }

  function init() {
    A.settings = CT.settings();
    applyTheme();
    document.addEventListener('click', onClick);
    document.addEventListener('input', onInput);
    document.addEventListener('change', e => {
      if (e.target.dataset && e.target.dataset.act) CT.styleUI.change(e.target, styleAPI);
    });
    document.addEventListener('pointerdown', onPointer, { passive: false });
    // iOS Safari shows :active styles only on pages that listen for touches
    document.addEventListener('touchstart', () => {}, { passive: true });
    document.addEventListener('visibilitychange', () => {
      if (document.hidden && A.session && A.session.status === 'running') A.session.pause();
    });
    window.addEventListener('orientationchange', () => {
      setTimeout(() => {
        if (A.session) {
          A.lastSig = '';
          A.session.emit();
        } else render();
      }, 200);
    });
    window.addEventListener('resize', () => {
      if (A.session) {
        A.lastSig = '';
        A.landSig = '';
        A.session.emit();
      } else if (A.result) fitResult();
    });
    // iOS Safari ignores user-scalable=no: block pinch and spread through its gesture events, and double-tap zoom
    // through touch-action in CSS. Pinch with two touches is also cancelled for other WebKit builds.
    ['gesturestart', 'gesturechange', 'gestureend'].forEach(t => document.addEventListener(t, e => e.preventDefault(), { passive: false }));
    document.addEventListener(
      'touchmove',
      e => {
        if (e.touches && e.touches.length > 1) e.preventDefault();
      },
      { passive: false }
    );
    document.addEventListener('selectstart', e => {
      const t = e.target && e.target.nodeType === 3 ? e.target.parentElement : e.target;
      if (!(t && t.closest && t.closest('input,textarea,[contenteditable]'))) e.preventDefault();
    });
    window.addEventListener('pagehide', () => CT.log.flush());
    render();
    // download the comping guitar samples right away so guitar is ready the moment it is picked
    // (and for the splash arpeggio)
    if (window.tnSplash && window.tnSplash.shown && !window.tnSplash.started) splashChord();
    else
      setTimeout(() => {
        if (CT.loadGuitar) CT.loadGuitar().catch(() => {});
        CT.loadRecorded(CT.recordedFor(A.settings.style)).catch(() => {});
      }, 300);
    try {
      if ('serviceWorker' in navigator && /^https?:/.test(location.protocol)) navigator.serviceWorker.register('sw.js').catch(() => {});
    } catch (e) {}
  }

  Object.assign(A.actions, {
    tab(d) {
      A.tab = d.v;
      if (!A.pathway) A.pathway = A.settings.pathway || 'screen';
      render();
      $('#view').scrollTop = 0;
    },
    'style-opts'() {
      openStyleOpts();
    },
    'sg-lib'() {
      CT.songUI.open('lib');
    }
  });

  Object.assign(A, { gearBtn, render });

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
