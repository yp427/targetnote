// The results after a session.
(function () {
  const A = CT.app;
  const { esc, pct } = CT.ui;
  const { startScreen, startGuitar, redoFrom } = A;

  function resultHTML() {
    const K = CT.kit,
      I = K.I;
    const R = A.result,
      st = A.settings,
      s = R.session,
      prog = CT.progressStore.get();
    const main = R.results[0];
    const S = CT.summarize({ log: CT.log.all(), sessions: CT.sessionsStore.all(), days: 7 });
    const guitar = main.spec && main.spec.kind !== 'task' && !(s.cfg.segments[0].spec && s.cfg.segments[0].spec.mode === 'screen');
    let h = `<div class="rhead">${K.pill(guitar ? 'guitar' : 'phone', esc(s.cfg.title || ''))}<button class="xbtn" data-act="res-done" aria-label="Close">${I('x', 22)}</button></div>`;
    {
      const ev = main.ev,
        land = main.spec.kind === 'land';
      const col = main.unscored || !ev.valid ? 'var(--dim2)' : ev.pass ? 'var(--acc)' : 'var(--R)';
      const status = main.unscored
        ? `<span class="rstat">${I('micoff', 14)}NOT SCORED</span>`
        : !ev.valid
          ? `<span class="rstat">TOO SHORT</span>`
          : ev.pass
            ? `<span class="rstat ok">${I('check', 14)}PASSED</span>`
            : `<span class="rstat warn">NOT YET</span>`;
      h += `<div class="rring">${K.ring(main.unscored ? 0 : ev.acc, 170, 14, col, st.accPct / 100, `<div class="rbig">${main.unscored ? '–' : pct(ev.acc)}</div>${status}`)}<div class="small rmark"><i></i>${st.accPct}% line</div></div>`;
      if (main.unscored) h += `<div class="notice">${I('micoff', 16)} The mic wasn't working, so nothing was scored.</div>`;
      const spd = ev.speed == null ? '–' : ev.speedKind === 'off' ? Math.round(ev.speed) + ' ms' : (ev.speed / 1000).toFixed(1) + 's';
      const ptsTile = ev.timed
        ? `<div class="rpts"><span>${I('target', 18)}</span><b>${Math.round(ev.pts * 10) / 10}<small>/${ev.tot}</small></b><small>notes</small></div>`
        : `<div><span>${I('target', 18)}</span><b>${ev.n}</b><small>${land ? 'landings' : 'prompts'}</small></div>`;
      h += `<div class="rstats">${ptsTile}<div><span>${I(land ? 'metro' : 'clock', 18)}</span><b>${spd}</b><small>${land ? 'off the beat' : 'per note'}</small></div><div><span class="fl">${I('flame', 18)}</span><b>${S.streak || 0}</b><small>day streak</small></div></div>`;
      const crs = main.credits;
      if (ev.timed && crs)
        h += `<div class="card rcred">${[
          ['full', 'check'],
          ['half', 'half'],
          ['zero', 'x']
        ]
          .map(([k, ic]) => `<span class="cr-${k}" data-k="${k}">${I(ic, 18)}<b>${crs[k]}</b></span>`)
          .join('')}</div>`;
      if (land && s.missText) h += `<div class="card small"><b>Missed</b> ${esc(s.missText)}</div>`;
      // per-shape accuracy
      const atts = CT.log.all().filter(r => r.s === s.id),
        byU = {};
      atts.forEach(r => {
        if (!r.u || r.u === 'ALL') return;
        const b = (byU[r.u] = byU[r.u] || { ok: 0, n: 0 });
        if (r.pts != null) {
          b.ok += r.pts;
          b.n += r.n || 1;
        } else if (r.d === 'find') {
          b.ok += r.n;
          b.n += r.n + (r.e || 0);
        } else {
          b.ok += r.c ? 1 : 0;
          b.n += 1;
        }
      });
      const us = CT.UNITS.filter(u => byU[u.id]);
      if (us.length > 1)
        h += `<div class="card rbars"><div class="caps tiny vert">Shapes</div>${us
          .map(u => {
            const a = byU[u.id].ok / Math.max(1, byU[u.id].n);
            return `<div class="rb"><div class="rbt"><i style="height:${Math.round(a * 100)}%;background:${a >= st.accPct / 100 ? 'var(--acc)' : 'var(--R)'}"></i></div><span>${u.shapes.join('+')}</span></div>`;
          })
          .join('')}</div>`;
      if (main.recentPass != null && ev.valid && main.spec.kind !== 'task' && !main.mastered)
        h += `<div class="card rrow"><span class="grow">Passes in a row</span><span class="bigpips">${Array.from({ length: main.need || st.sessionsNeeded }, (_, i) => `<i class="${i < main.recentPass ? 'p' : ''}"></i>`).join('')}</span></div>`;
      if (main.mastered && s.cfg.gated) {
        let nx = '';
        if (main.spec.kind === 'task') {
          const fs = CT.screenFrontier(prog, s.cfg.quality);
          if (fs) nx = K.seqGlyph(CT.stepDef(fs.stepKey).tasks, 'major', 26);
        }
        h += `<div class="card unl">${I('unlock', 22)}<b class="grow">${main.spec.kind === 'task' ? 'Unlocked' : 'Mastered'}</b>${nx}</div>`;
      }
      if (main.tierUp != null)
        h += `<div class="card rrow">${I('metro', 18)}<span class="grow">Tempo up</span><b>${CT.tempoFor(st.style, main.spec.rung || CT.stepDef(main.stepKey).rung, main.tierUp, st.tempoAdj)} bpm</b></div>`;
      if (ev.valid && !ev.pass && !main.unscored) {
        const why =
          ev.note === 'speed'
            ? K.pill('clock', 'Under ' + ((st.speedMs + 500) / 1000).toFixed(1) + ' s')
            : ev.note === 'timing'
              ? K.pill('metro', 'Within 170 ms')
              : ev.note === 'keys'
                ? K.pill('list', st.minKeys + '+ keys')
                : K.pill('target', st.accPct + '%');
        h += `<div class="rneed"><span class="small">Next time</span>${why}</div>`;
      }
    }
    const hasNext =
      s.cfg.kind === 'guided' && (s.cfg.segments[0].unitId === 'ALL' ? CT.screenFrontier(prog, s.cfg.quality) : CT.frontier(prog, st));
    h += `<div class="rbtns">${hasNext ? `<button class="btn primary block" data-act="res-next">${I('play', 18)}${main.mastered ? 'Next level' : 'Go again'}</button>` : `<button class="btn primary block" data-act="res-done">${I('check', 18)}Done</button>`}
      <div class="r3"><button class="btn" data-act="res-redo">${I('retry', 20)}<span>Redo</span></button><button class="btn" data-act="res-replay">${I('list', 20)}<span>Same prompts</span></button><button class="btn" data-act="res-done">${I('home', 20)}<span>Home</span></button></div></div>`;
    return h;
  }

  Object.assign(A.actions, {
    'res-done'() {
      A.result = null;
      A.tab = A.returnTab || A.tab;
      A.render();
    },
    'res-redo'() {
      const id = A.result.session.id;
      A.result = null;
      redoFrom(id, false);
    },
    'res-replay'() {
      const id = A.result.session.id;
      A.result = null;
      redoFrom(id, true);
    },
    'res-next'() {
      const sc = A.result.session.cfg.segments[0];
      A.result = null;
      if (sc.unitId === 'ALL') startScreen(sc.count || A.settings.promptCount);
      else startGuitar(sc.count || A.settings.promptCount);
    }
  });

  Object.assign(A, { resultHTML });
})();
