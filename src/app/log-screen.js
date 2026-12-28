// The Log tab: practice summary, trend and past sessions.
(function () {
  const A = CT.app;
  const { esc, fmtMs, pct, fmtDate } = CT.ui;
  const { seg, redoFrom } = A;

  function heatColor(score) {
    if (score == null) return '';
    const hue = Math.round(8 + score * 140);
    return `background:hsl(${hue} 52% ${22 + score * 4}%);border-color:hsl(${hue} 45% 32%)`;
  }

  function sparkSVG(series) {
    if (!series || series.length < 2)
      return '<div class="small" style="padding:8px 2px">The trend line appears once you have two practice days in range.</div>';
    const W = 320,
      H = 72,
      pad = 6,
      n = series.length,
      maxN = Math.max.apply(
        null,
        series.map(s => s.n)
      );
    const x = i => pad + (W - 2 * pad) * (n === 1 ? 0.5 : i / (n - 1));
    let g = '';
    series.forEach((s, i) => {
      const bh = Math.max(2, (s.n / maxN) * 22);
      g += `<rect x="${x(i) - 4}" y="${H - bh - 2}" width="8" height="${bh}" rx="2" fill="var(--sv-spark)"/>`;
    });
    const pts = series
      .map((s, i) => (s.acc == null ? null : [x(i), pad + (1 - Math.max(0, (s.acc - 0.5) / 0.5)) * (H - 2 * pad - 8)]))
      .filter(Boolean);
    g += `<polyline fill="none" stroke="var(--acc)" stroke-width="2.2" stroke-linejoin="round" points="${pts.map(p => p.join(',')).join(' ')}"/>`;
    pts.forEach(p => {
      g += `<circle cx="${p[0]}" cy="${p[1]}" r="3" fill="var(--acc)"/>`;
    });
    return `<svg class="spark" viewBox="0 0 ${W} ${H}">${g}</svg><div class="small">Line: accuracy per day (50 to 100%). Bars: attempts.</div>`;
  }

  function logHTML() {
    const st = A.settings;
    const S = CT.summarize({ log: CT.log.all(), sessions: CT.sessionsStore.all(), days: A.logDays, speedMs: st.speedMs });
    let h = `<h1>Log</h1><div class="sub">What the numbers say</div><div class="sep"></div>`;
    h += seg(
      'log-days',
      'd',
      [
        [1, 'Today'],
        [7, 'Week'],
        [30, 'Month'],
        ['all', 'All']
      ],
      A.logDays
    );
    const dl = (a, b, unit, goodUp) => {
      if (a == null || b == null) return '';
      const d = a - b;
      if (Math.abs(d) < (unit === '%' ? 0.01 : 100)) return '<span class="d">level</span>';
      const up = d > 0;
      const good = goodUp ? up : !up;
      return `<span class="d ${good ? 'up' : 'down'}">${up ? '▲' : '▼'} ${unit === '%' ? Math.abs(Math.round(d * 100)) + ' pts' : fmtMs(Math.abs(d))}</span>`;
    };
    h += `<div class="sep"></div><div class="grid4"><div class="stat"><div class="l">Practice</div><div class="big-n">${S.minutes}<span class="small"> min</span></div><div class="d">${S.sessions} sessions · ${S.daysPracticed} days</div></div>
      <div class="stat"><div class="l">Accuracy</div><div class="big-n">${pct(S.acc)}</div>${dl(S.acc, S.pacc, '%', true)}</div>
      <div class="stat"><div class="l">Median response</div><div class="big-n">${fmtMs(S.speed)}</div>${dl(S.speed, S.pspeed, 's', false)}</div>
      <div class="stat"><div class="l">Landings</div><div class="big-n">${pct(S.land.acc)}</div><div class="d">${S.land.n} attempts${S.land.off != null && S.land.offN >= 5 ? ' · ' + (S.land.off > 0 ? '+' : '') + Math.round(S.land.off) + ' ms avg' : ''}</div></div></div>`;
    h += `<h2>Read-out</h2><div class="card read">${CT.interpret(S)
      .map(l => `<p>${esc(l)}</p>`)
      .join('')}</div>`;
    h += `<h2>Position by degree</h2><div class="card"><div class="heat"><div></div><div class="h dg-R">Root</div><div class="h dg-3">3rd</div><div class="h dg-5">5th</div>`;
    CT.UNITS.forEach(u => {
      h += `<div class="u">${u.name}</div>`;
      ['R', '3', '5'].forEach(d => {
        const c = S.units[u.id][d];
        h += `<div class="c" style="${heatColor(c.score)}">${c.n >= 3 && c.speed != null ? `<b>${(c.speed / 1000).toFixed(1)}s</b>${pct(c.acc)}` : '·'}</div>`;
      });
    });
    h += `</div><div class="small" style="margin-top:8px">Response time and accuracy per shape and chord tone. Green is quick and accurate, red is slow or error-prone. Cells fill in after 3 attempts.</div></div>`;
    h += `<h2>Trend</h2><div class="card">${sparkSVG(S.series)}</div>`;
    // history
    const hist = CT.sessionsStore.all().slice().reverse().slice(0, 30);
    h += `<h2>Sessions</h2><div class="card" style="padding:4px 12px">`;
    if (!hist.length) h += '<div class="small" style="padding:12px 2px">No sessions yet.</div>';
    hist.forEach(s => {
      const r = (s.results || []).filter(x => x.valid)[0];
      h += `<div class="hist"><div class="grow"><div style="font-weight:600">${esc(s.title || 'Practice')}</div><div class="small">${fmtDate(s.ts)} · ${Math.round((s.activeMs || 0) / 60000)} min ${s.incomplete ? '<span class="pill warn">partial</span>' : r ? (r.pass ? '<span class="pill ok">passed</span>' : '<span class="pill">scored</span>') : ''}${r ? ' · ' + pct(r.acc) : ''}</div></div>
        <button class="btn sm" data-act="hist-redo" data-id="${s.id}">Redo</button><button class="btn sm ghost" data-act="hist-replay" data-id="${s.id}">Replay</button><button class="btn sm ghost bad" data-act="hist-del" data-id="${s.id}">✕</button></div>`;
    });
    h += `</div>`;
    return h;
  }

  Object.assign(A.actions, {
    'log-days'(d) {
      A.logDays = d.v === 'all' ? 'all' : +d.v;
      A.render();
    },
    'hist-redo'(d) {
      redoFrom(d.id, false);
    },
    'hist-replay'(d) {
      redoFrom(d.id, true);
    },
    'hist-del'(d) {
      A.showSheet({
        type: 'confirm',
        title: 'Delete this session?',
        sub: 'Its attempts leave the log and the summaries.',
        label: 'Delete',
        act: 'do-hist-del',
        id: d.id
      });
    },
    'do-hist-del'(d) {
      CT.sessionsStore.remove(d.id);
      A.sheet = null;
      A.renderSheet();
      A.render();
    }
  });

  Object.assign(A, { logHTML });
})();
