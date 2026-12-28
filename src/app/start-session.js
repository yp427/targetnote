// Starting, repeating and ending practice sessions.
(function () {
  const A = CT.app;
  const { $ } = CT.ui;
  const { setS, audioIdle, ensureAudio, wakeLock } = A;

  function packetCfg(plan) {
    const st = A.settings;
    const segs = plan.segs.map(s => {
      return { unitId: s.unitId, stepKey: s.stepKey, count: s.count, title: CT.stepDef(s.stepKey).title };
    });
    return {
      kind: 'guided',
      title: (plan.screen ? 'Screen' : CT.unitById(plan.unitId).name) + ' · ' + CT.stepDef(plan.main).title,
      quality: st.quality,
      style: st.style,
      input: plan.screen ? 'self' : 'mic',
      gated: true,
      segments: segs
    };
  }

  function startSession(cfg, resumeSaved) {
    ensureAudio(true);
    A.result = null;
    const kind = resumeSaved ? resumeSaved.cfg.kind : cfg.kind;
    A.returnTab = kind === 'free' ? 'free' : 'practice';
    const env = { ctx: A.ctx, mic: A.mic, band: A.band, getSettings: () => A.settings, onChange: A.sessChange, onDone: sessDone };
    const s = resumeSaved ? CT.Session.restore(resumeSaved, env) : new CT.Session(cfg, env);
    A.session = s;
    A.lastSig = '';
    A.landSig = '';
    wakeLock(true);
    A.render();
    A.renderSession(s.view, s);
    if (resumeSaved) {
      s.emit();
      return;
    }
    s.start().then(() => {
      if (A.lvlOff) A.lvlOff();
      A.lvlOff = A.mic.onLevel(rms => {
        const h = (A.lvlHist = A.lvlHist || []);
        h.push(CT.levelPct(rms));
        if (h.length > 40) h.shift();
      });
      s.emit();
    });
    if (!A.raf) A.raf = requestAnimationFrame(A.frame);
  }

  function sessDone(results, s) {
    A.result = { results, session: s };
    wakeLock(false);
    audioIdle();
    A.session = null;
    A.render();
    window.scrollTo(0, 0);
    $('#view').scrollTop = 0;
  }

  function startScreen(count, key) {
    const prog = CT.progressStore.get();
    const plan = CT.planScreen(prog, A.settings, count, key);
    const cfg = packetCfg(plan);
    cfg.input = 'self';
    startSession(cfg);
  }

  function startGuitar(count, unitOverride) {
    const prog = CT.progressStore.get(),
      plan = CT.planGuitar(prog, A.settings, count, unitOverride);
    if (!plan) return;
    const cfg = packetCfg(plan);
    startSession(cfg);
  }

  function redoFrom(id, exact) {
    const m = CT.sessionsStore.all().find(x => x.id === id);
    if (!m) return;
    const cfg = JSON.parse(JSON.stringify(m.cfg));
    delete cfg.id;
    cfg.segments.forEach(sg => {
      if (exact && sg.recorded && sg.recorded.length) sg.prompts = sg.recorded.slice();
      else sg.prompts = undefined;
      delete sg.recorded;
    });
    if (exact) cfg.title = (cfg.title || '') + ' (replay)';
    if (
      cfg.input === 'self' &&
      cfg.segments.some(sg => {
        const sp = sg.spec || CT.stepDef(sg.stepKey) || {};
        return sp.mode !== 'screen' && sp.track !== 'screen';
      })
    )
      cfg.input = 'mic';
    A.tab = cfg.kind === 'free' ? 'free' : 'practice';
    startSession(cfg);
  }

  function coachSeen(k) {
    const m = Object.assign({}, A.settings.coachSeen || {});
    m[k] = 1;
    setS('coachSeen', m);
  }

  function withCoach(k, run) {
    if (!k || (A.settings.coachSeen || {})[k]) return run();
    A.showSheet({ type: 'coach', k, page: 0, then: 'start', run });
  }

  function startStep(u, k, n) {
    if (u === 'ALL') return startScreen(n, k);
    const s = CT.stepDef(k);
    startSession({
      kind: 'guided',
      title: CT.unitById(u).name + ' · ' + s.title,
      quality: A.settings.quality,
      style: A.settings.style,
      input: 'mic',
      gated: true,
      segments: [{ unitId: u, stepKey: k, count: n, title: s.title }]
    });
  }

  function endSession() {
    A.session = null;
    wakeLock(false);
    audioIdle();
    A.tab = A.returnTab || 'practice';
    A.render();
  }

  Object.assign(A, { packetCfg, startSession, startScreen, startGuitar, redoFrom, coachSeen, withCoach, startStep, endSession });
})();
