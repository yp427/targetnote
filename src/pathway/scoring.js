// Turns the attempts of a session into a score and a pass or fail.
(function () {
  // Full credit within max(1, n + offset) seconds of the prompt appearing, half credit up to 1 s later, then none.
  const SCREEN_GRACE_MS = 1000,
    SCREEN_TIME_OFFSETS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];

  // null when the timer is off: the prompt is untimed and only note weighting applies
  function screenAllowMs(n, off) {
    if (off === 'off' || off == null) return null;
    const o = Math.max(1, Math.min(10, Math.round(+off) || 1));
    return (n + o) * 1000;
  }

  function timeCredit(ms, allowMs) {
    if (allowMs == null) return 1;
    return ms <= allowMs ? 1 : ms <= allowMs + SCREEN_GRACE_MS ? 0.5 : 0;
  }

  // Timed screen score: note points earned over notes asked for. Untimed records (older app versions) count n - e.
  function screenScore(rs) {
    let pts = 0,
      tot = 0;
    rs.forEach(a => {
      tot += a.n || 1;
      pts += a.pts != null ? a.pts : Math.max(0, (a.n || 1) - (a.e || 0));
    });
    return { pts: Math.round(pts * 100) / 100, tot, acc: tot ? pts / tot : 0 };
  }

  function median(a) {
    if (!a.length) return null;
    const s = a.slice().sort((x, y) => x - y),
      m = Math.floor(s.length / 2);
    return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
  }

  function evalSegment(step, attempts, st) {
    const out = { n: 0, acc: 0, speed: null, pass: false, keys: 0, valid: false, note: '' };
    if (!attempts.length) return out;
    const keys = new Set(attempts.map(a => a.k + a.q));
    out.keys = keys.size;
    const A = st.accPct / 100;
    if (step.kind === 'land') {
      const graded = attempts.filter(a => a.c === 0 || a.c === 1);
      out.n = graded.length;
      out.acc = graded.length ? graded.filter(a => a.c === 1).length / graded.length : 0;
      const offs = graded.filter(a => a.c === 1 && a.off != null).map(a => Math.abs(a.off));
      out.speed = median(offs);
      out.speedKind = 'off';
      out.valid = out.n >= 6;
      out.pass = out.valid && out.acc >= A && (out.speed == null || out.speed <= 170) && out.keys >= st.minKeys;
      if (out.valid && !out.pass) out.note = out.acc < A ? 'accuracy' : out.keys < st.minKeys ? 'keys' : 'timing';
      return out;
    }
    if (step.kind === 'task') {
      const fr = attempts.filter(a => a.d === 'find'),
        qs = new Set(fr.map(a => a.qn));
      const taps = fr.reduce((x, a) => x + a.n, 0),
        errs = fr.reduce((x, a) => x + (a.e || 0), 0);
      out.n = qs.size;
      out.acc = taps ? taps / (taps + errs) : 0;
      out.speed = median(fr.filter(a => !a.to).map(a => a.ms / Math.max(1, a.n)));
      out.speedKind = 'ms';
      if (fr.some(a => a.pts != null)) {
        const sc = screenScore(fr);
        out.acc = sc.acc;
        out.pts = sc.pts;
        out.tot = sc.tot;
        out.timed = true;
      }
      out.keys = new Set(fr.map(a => a.k + a.q)).size;
      out.valid = qs.size >= 10;
      out.pass = out.valid && out.acc >= A;
      if (out.valid && !out.pass) out.note = 'accuracy';
      return out;
    }
    if (step.mode === 'screen' && attempts.some(a => a.pts != null)) {
      // timed tap drills: time is inside the score, so there is no separate speed bar
      const rs = attempts.filter(a => a.d === 'find' || a.d === 'build' || a.d === 'name'),
        sc = screenScore(rs);
      out.n = rs.length;
      out.acc = sc.acc;
      out.pts = sc.pts;
      out.tot = sc.tot;
      out.timed = true;
      out.speed = median(rs.filter(a => !a.to).map(a => a.ms / Math.max(1, a.n || 1)));
      out.speedKind = 'ms';
      out.valid = out.n >= 8 || (step.kind === 'build' && out.n >= 5);
      out.pass = out.valid && out.acc >= A && out.keys >= st.minKeys;
      if (out.valid && !out.pass) out.note = out.acc < A ? 'accuracy' : 'keys';
      return out;
    }
    const finds = attempts.filter(a => a.d === 'find' || a.d === 'build');
    const calls = attempts.filter(a => a.d === 'call');
    const names = attempts.filter(a => a.d === 'name');
    const sweeps = attempts.filter(a => a.d === 'sweep');
    const parts = [];
    if (finds.length) {
      const taps = finds.reduce((s, a) => s + a.n, 0),
        errs = finds.reduce((s, a) => s + (a.e || 0), 0);
      const sp = median(finds.map(a => a.ms / Math.max(1, a.n)));
      parts.push({ n: finds.length, acc: taps / (taps + errs), sp, lim: step.kind === 'build' ? st.speedMs * 1.25 : st.speedMs });
    }
    if (names.length)
      parts.push({ n: names.length, acc: names.filter(a => a.c).length / names.length, sp: median(names.map(a => a.ms)), lim: st.speedMs });
    if (calls.length) {
      const ok = calls.filter(a => a.c);
      parts.push({ n: calls.length, acc: ok.length / calls.length, sp: median(ok.map(a => a.ms)), lim: st.speedMs + 500 });
    }
    if (sweeps.length) {
      const nn = sweeps.reduce((s, a) => s + a.n, 0),
        ee = sweeps.reduce((s, a) => s + (a.e || 0), 0);
      parts.push({ n: sweeps.length, acc: nn / (nn + ee), sp: median(sweeps.map(a => a.ms / Math.max(1, a.n))), lim: st.speedMs * 1.2 });
    }
    if (!parts.length) return out;
    out.n = Math.min.apply(
      null,
      parts.map(p => p.n)
    );
    out.acc = Math.min.apply(
      null,
      parts.map(p => p.acc)
    );
    out.speed = Math.max.apply(
      null,
      parts.map(p => (p.sp == null ? 99999 : p.sp))
    );
    out.speedKind = 'ms';
    out.valid = out.n >= 8 || (step.kind === 'sweep' && out.n >= 5) || (step.kind === 'build' && out.n >= 5);
    const speedOK = parts.every(p => p.sp != null && p.sp <= p.lim);
    out.pass = out.valid && out.acc >= A && speedOK && out.keys >= st.minKeys;
    if (out.valid && !out.pass) out.note = out.acc < A ? 'accuracy' : !speedOK ? 'speed' : 'keys';
    return out;
  }

  Object.assign(CT, { SCREEN_GRACE_MS, SCREEN_TIME_OFFSETS, screenAllowMs, timeCredit, screenScore, median, evalSegment });
})();
