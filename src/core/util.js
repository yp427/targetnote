'use strict';
// CT is the one global: every other file adds its part to it.
var CT = {};
// Small helpers shared by the whole app.
CT.util = {
  mod: (n, m) => ((n % m) + m) % m,
  clamp: (x, min, max) => Math.max(min, Math.min(max, x)),
  nowMs: () => performance.now(),
  // random choices, used by the drills and the band
  pick: list => list[Math.floor(Math.random() * list.length)],
  chance: p => Math.random() < p,
  rnd: (a, b) => a + Math.random() * (b - a),
  gauss: () => (Math.random() + Math.random() + Math.random() - 1.5) * 2 // approx N(0,1)
};
