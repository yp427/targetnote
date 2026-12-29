// Comping phrasing for keys in Lo-fi. Yash (2026-12-14): staccato rhythms mixed with longer held chords, so the keys aren't
// always ringing out. Each bar the keys pick one gesture: stabs, a held chord, a mix of the two, or a rest.
(function () {
  const P = CT.Band.prototype;
  const { pick, chance } = CT.util;

  // gesture cells; d is in beats, a stab is about a quarter of a beat and gets the fast damper
  function cells(off) {
    const O = off;
    return {
      stab: [
        [
          { b: O, d: 0.3 },
          { b: 1 + O, d: 0.3 }
        ],
        [
          { b: 1 + O, d: 0.3 },
          { b: 3, d: 0.3 }
        ],
        [
          { b: 0, d: 0.3 },
          { b: 2 + O, d: 0.3 },
          { b: 3 + O, d: 0.3, next: true }
        ]
      ],
      hold: [
        [{ b: 0, d: 3.8 }],
        [
          { b: 0, d: 2.6 },
          { b: 2 + O, d: 1.4 }
        ]
      ],
      mix: [
        [
          { b: 0, d: 1.8 },
          { b: 2 + O, d: 0.3 },
          { b: 3 + O, d: 0.3, next: true }
        ],
        [
          { b: O, d: 0.3 },
          { b: 1 + O, d: 2.3 }
        ],
        [
          { b: 0, d: 2.6 },
          { b: 3 + O, d: 0.35, next: true }
        ]
      ],
      W: { stab: 2, hold: 3, mix: 3, rest: 0.5 },
      lag: 0.018,
      vel: 0.34,
      roll: 0.022
    };
  }

  P.keysGesture = function (info, off) {
    const C = cells(off);
    const o = { roll: C.roll };
    if (info.sustain) return this.comp(info, [], C.lag, C.vel, o);
    let kind;
    if (this.cfg.variety === 0) kind = ['mix', 'stab', 'hold', 'mix'][(this.barNo || 0) % 4];
    else {
      const W = Object.assign({}, C.W),
        last = this.kLast || (this.kLast = []);
      const prev = last[last.length - 1];
      if (prev) W[prev] *= prev === 'rest' ? 0 : 0.4;
      if (last.length >= 2 && prev === last[last.length - 2]) W[prev] = 0;
      let r = Math.random() * (W.stab + W.hold + W.mix + W.rest);
      kind = 'rest';
      for (const k of ['stab', 'hold', 'mix', 'rest']) {
        if (r < W[k]) {
          kind = k;
          break;
        }
        r -= W[k];
      }
      if (kind === 'rest' && this.isPhraseTop(info.t0)) kind = 'mix';
      last.push(kind);
      if (last.length > 4) last.shift();
    }
    if (kind === 'rest') {
      this.lastCell = 'rest';
      return [];
    }
    // never the same cell two bars running
    const list = C[kind];
    let i = Math.floor(Math.random() * list.length);
    if (this.lastCell === kind + i && list.length > 1) i = (i + 1) % list.length;
    this.lastCell = kind + i;
    o.cell = list[i].map(h => Object.assign({}, h, { v: (h.v || 1) * (0.94 + Math.random() * 0.12), roll: h.d < 0.5 ? 0.004 : h.roll }));
    return this.comp(info, [], C.lag, C.vel, o);
  };
})();
