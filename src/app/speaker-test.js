'use strict';
// Speaker test (Calibrate microphone). A page can't read which speaker iOS uses, so this opens the mic each way
// the app knows, plays notes, and asks. The first way heard from the loudspeaker is saved as settings.micRoute.
// Ordered from the cleanest guitar signal to the most filtered.
(function () {
  const A = window.A,
    ROUTES = ['raw', 'nudge', 'pair', 'voice'];
  let T = null;
  const pause = ms => new Promise(r => setTimeout(r, ms));
  function draw() {
    if (A.sheet && A.sheet.type === 'spk') A.showSheet(A.sheet);
  }
  function save(route) {
    A.settings.micRoute = route;
    CT.saveSettings(A.settings);
  }
  function report() {
    const i = CT.speaker.info(),
      v = (navigator.userAgent.match(/(?:Version\/|OS )(\d+[._]\d+)/) || [])[1] || '?';
    return [
      `iOS ${v.replace('_', '.')}`,
      i.supported ? 'picker ' + (T.picker || i.last || '-') : 'no picker',
      i.labels.join(', ') || 'no outputs',
      ...T.log.map(l => `${l.route}: ${l.heard}`)
    ].join(' · ');
  }
  function html() {
    const esc = CT.ui.esc;
    if (!T) return '';
    const head = `<div class="sheet"><h3>Speaker test</h3>`;
    if (T.done)
      return (
        head +
        `<div class="sub">${T.done === 'ok' ? 'Speaker setting saved.' : 'None of the settings used the speaker.'}</div>
      <div class="small" id="spkreport">${esc(report())}</div><div class="sep"></div><button class="btn primary block" data-act="close-sheet">Done</button></div>`
      );
    return (
      head +
      `<div class="sub">${T.i + 1} of ${ROUTES.length}. Unplug headphones and turn the volume up.</div>
      <button class="btn block" data-act="rt-play" ${T.busy ? 'disabled' : ''}>${T.busy ? 'Playing…' : T.played ? 'Play again' : 'Play'}</button>
      <div class="field"><label>Where did you hear it?</label><div class="row">
        <button class="btn grow" data-act="rt-ear" ${T.played ? '' : 'disabled'}>Earpiece</button>
        <button class="btn primary grow" data-act="rt-main" ${T.played ? '' : 'disabled'}>Main speaker</button></div></div></div>`
    );
  }
  function notes() {
    const c = A.ctx,
      t0 = c.currentTime + 0.1;
    [392, 494, 587, 784, 587, 494].forEach((f, i) => {
      const t = t0 + i * 0.3,
        o = c.createOscillator(),
        g = c.createGain();
      o.type = 'triangle';
      o.frequency.value = f;
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(0.4, t + 0.01);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.28);
      o.connect(g);
      g.connect(CT.safeOut(c));
      o.start(t);
      o.stop(t + 0.3);
    });
  }
  async function play() {
    const run = T;
    run.busy = true;
    draw();
    A.ensureAudio();
    try {
      if (!A.mic.running) {
        save(ROUTES[run.i]);
        await A.mic.start();
      }
      await pause(700); // the route settles
      if (T !== run) {
        A.mic.stop();
        return;
      }
      if (ROUTES[run.i] === 'raw' || ROUTES[run.i] === 'nudge') run.picker = CT.speaker.info().last;
      notes();
      await pause(2000);
      // two streams at once may leave the guitar stream silent; then this way is no use
      run.silent = !A.mic.alive;
    } catch (e) {
      run.silent = true;
    }
    if (T !== run) return;
    run.busy = false;
    run.played = true;
    draw();
  }
  function answer(main) {
    if (A.mic.running) A.mic.stop();
    const route = ROUTES[T.i];
    T.log.push({ route, heard: (main ? 'speaker' : 'earpiece') + (T.silent ? ', mic silent' : '') });
    T.played = false;
    if (main && !T.silent) {
      if (route !== T.before) A.settings.micOffsetMs = 0;
      save(route);
      T.done = 'ok';
    } else if (++T.i >= ROUTES.length) {
      save(T.before);
      T.done = 'none';
    }
    draw();
  }
  function leave() {
    const t = T;
    T = null;
    if (!t) return;
    if (A.mic && A.mic.running) A.mic.stop();
    if (!t.done) save(t.before);
  }
  document.addEventListener('click', e => {
    const b = e.target.closest && e.target.closest('[data-act]'),
      act = b && b.dataset.act;
    if (act === 'rt-open') {
      A.ensureAudio();
      if (A.mic.running) A.mic.stop();
      T = { i: 0, log: [], before: A.settings.micRoute || 'raw' };
      A.showSheet({ type: 'spk' });
    } else if (T && !T.busy && act === 'rt-play') play();
    else if (T && T.played && !T.busy && (act === 'rt-ear' || act === 'rt-main')) answer(act === 'rt-main');
    else if (T)
      setTimeout(() => {
        if (!A.sheet || A.sheet.type !== 'spk') leave();
      }, 0);
  });
  CT.speakerTest = { html };
})();
