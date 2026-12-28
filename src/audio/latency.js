'use strict';
var CT = typeof CT !== 'undefined' ? CT : {};
// Audio delay between the app, the speaker and the mic. With echo cancellation on, iOS adds delay on both sides.
(function () {
  // What is heard now left the app this many seconds ago. The screen follows it, not ctx.currentTime.
  function outDelay(ctx) {
    const d = ctx && ctx.outputLatency;
    return d > 0 ? Math.min(0.5, d) : 0;
  }
  // Beats after a landing before it is judged (s): the window closes at 0.6 of a beat, and a note played at the
  // edge still needs its measured offset and the pitch tracker's time to arrive.
  function judgeAfter(spb, st) {
    return Math.max(0.75 * spb, 0.6 * spb + 0.15 + Math.max(0, (st && st.micOffsetMs) || 0) / 1000);
  }
  // Why landings were missed: ls [{ t, spb, pcs, ok }], notes [{ t, midi }]
  function missReport(ls, notes) {
    const r = { n: 0, none: 0, late: 0, other: 0, lateMs: 0 },
      lates = [];
    ls.forEach(l => {
      if (l.ok) return;
      r.n++;
      const near = notes.filter(n => n.t > l.t - 0.35 * l.spb && n.t < l.t + 2 * l.spb);
      const right = near.find(n => l.pcs.indexOf(((n.midi % 12) + 12) % 12) >= 0);
      if (right) {
        r.late++;
        lates.push((right.t - l.t) * 1000);
      } else if (near.length) r.other++;
      else r.none++;
    });
    lates.sort((a, b) => a - b);
    if (lates.length) r.lateMs = Math.round(lates[lates.length >> 1]);
    return r;
  }
  function missText(r) {
    if (!r || !r.n) return '';
    return [r.none && r.none + ' not heard', r.late && r.late + ' late, about ' + r.lateMs + ' ms', r.other && r.other + ' other note']
      .filter(Boolean)
      .join(' · ');
  }
  Object.assign(CT, { outDelay, heardTime: ctx => ctx.currentTime - outDelay(ctx), judgeAfter, missReport, missText });
})();
