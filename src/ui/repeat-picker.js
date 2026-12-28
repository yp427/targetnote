'use strict';
var CT = typeof CT !== 'undefined' ? CT : {};
// Times through a song (Yash, 2026-12-14, after his chart app's Repeats sheet): a big number, minus,
// reset and plus round buttons, 1 to 10, default 3, and a Loop switch that plays until stopped.
// p = data-act prefix: p-reps-step (data-v ±1), p-reps-reset, p-loop
(function () {
  const DEF = 3,
    MIN = 1,
    MAX = 10;
  const sv = b => `<svg viewBox="0 0 48 48" aria-hidden="true">${b}</svg>`;
  const IC = {
    minus: sv('<circle cx="24" cy="24" r="21"/><path d="M14 24h20"/>'),
    plus: sv('<circle cx="24" cy="24" r="21"/><path d="M14 24h20M24 14v20"/>'),
    reset: sv('<path d="M7 24a17 17 0 1 0 5-12l-5 5"/><path d="M7 8v9h9"/>')
  };
  const clamp = n => Math.max(MIN, Math.min(MAX, Math.round(n) || DEF));
  function html(p, reps, loop, compact) {
    reps = clamp(reps);
    return `<div class="reps${compact ? ' compact' : ''}${loop ? ' looping' : ''}">
      <div class="reps-n" aria-live="polite">${loop ? '∞' : reps}</div>
      <div class="reps-btns"><button class="reps-b" data-act="${p}-reps-step" data-v="-1" aria-label="Fewer"${loop || reps <= MIN ? ' disabled' : ''}>${IC.minus}</button>
      <button class="reps-b reset" data-act="${p}-reps-reset" aria-label="Back to ${DEF}"${!loop && reps === DEF ? ' disabled' : ''}>${IC.reset}</button>
      <button class="reps-b" data-act="${p}-reps-step" data-v="1" aria-label="More"${loop || reps >= MAX ? ' disabled' : ''}>${IC.plus}</button></div>
      <div class="switch reps-loop" data-act="${p}-loop"><div>Loop<div class="small">Plays until you stop it</div></div><div class="tg${loop ? ' on' : ''}"></div></div></div>`;
  }
  CT.reps = { html, clamp, DEF, MIN, MAX, label: (reps, loop) => (loop ? '∞' : clamp(reps) + '×') };
})();
