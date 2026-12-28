'use strict';
var CT = typeof CT !== 'undefined' ? CT : {};
// Comping phrasing for keys in jazz, lo-fi and R&B, and the locked funk groove (keys, guitar, bass, drums).
// Yash (2026-12-14): keys were always ringing out. He wants staccato rhythms mixed with longer held chords,
// and funk crisp, precise and not busy. Each bar the keys pick one gesture: stabs, a held chord, a mix of
// the two, or a rest. Funk picks one pattern per 4-bar phrase and repeats it exactly.
(function () {
  const P = CT.Band.prototype;
  const pick = arr => arr[Math.floor(Math.random() * arr.length)];
  const chance = p => Math.random() < p;

  // gesture cells per style; d is in beats, a stab is about a quarter of a beat and gets the fast damper
  function cells(id, off) {
    const O = id === 'jazz' ? 0.5 + (off - 0.5) * 0.85 : off,
      S = 0.22;
    if (id === 'jazz')
      return {
        stab: [
          [
            { b: 0, d: S, v: 0.9 },
            { b: 1 + O, d: S, v: 1.05 }
          ],
          [
            { b: O, d: S, v: 1.05 },
            { b: 2, d: S, v: 0.95 }
          ],
          [
            { b: 1, d: S, v: 0.95 },
            { b: 2 + O, d: S, v: 1.05 }
          ],
          [
            { b: 1 + O, d: S, v: 1.0 },
            { b: 3 + O, d: 0.3, v: 1.05, next: true }
          ],
          [{ b: 3 + O, d: 0.3, v: 1.05, next: true }]
        ],
        hold: [[{ b: 0, d: 3.5, v: 0.8 }], [{ b: 1 + O, d: 2.3, v: 0.9 }], [{ b: O, d: 3.0, v: 0.9, roll: 0.004 }]],
        mix: [
          [
            { b: 0, d: S, v: 0.9 },
            { b: 1 + O, d: 2.2, v: 0.95 }
          ],
          [
            { b: 0, d: 1.8, v: 0.85 },
            { b: 2 + O, d: S, v: 1.05 },
            { b: 3 + O, d: 0.3, v: 1.0, next: true }
          ],
          [
            { b: 1, d: S, v: 0.95 },
            { b: 2 + O, d: 1.4, v: 0.95 }
          ],
          [
            { b: 0, d: 2.5, v: 0.85 },
            { b: 3 + O, d: 0.3, v: 1.05, next: true }
          ]
        ],
        W: { stab: 3, hold: 2, mix: 3, rest: 1 },
        lag: 0.014,
        vel: 0.36,
        roll: 0.009
      };
    if (id === 'lofi')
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
    return {
      // rnb: slow and spacious, so mostly held chords with short pickups
      stab: [
        [
          { b: 0, d: 0.35 },
          { b: 1.5, d: 0.3 },
          { b: 3, d: 0.35 }
        ],
        [
          { b: 0.5, d: 0.3 },
          { b: 2, d: 0.35 },
          { b: 3.5, d: 0.3, next: true }
        ]
      ],
      hold: [
        [{ b: 0, d: 3.9, att: 0.07 }],
        [
          { b: 0, d: 2.2, att: 0.05 },
          { b: 2.5, d: 1.5 }
        ]
      ],
      mix: [
        [
          { b: 0, d: 2.4, att: 0.06 },
          { b: 2.75, d: 0.3 },
          { b: 3.5, d: 0.35, next: true }
        ],
        [
          { b: 0, d: 0.35 },
          { b: 1.5, d: 2.3, att: 0.05 }
        ]
      ],
      W: { stab: 1.5, hold: 3.5, mix: 3, rest: 0 },
      lag: 0.01,
      vel: 0.33,
      roll: 0.03
    };
  }

  P.keysGesture = function (info, off) {
    const id = this.style.id,
      C = cells(id, off);
    const o = { roll: C.roll, sustainAtt: id === 'rnb' ? 0.09 : undefined };
    if (id === 'jazz') {
      o.jit = 0.008;
      o.drift = () => this.drift('keys', 0.003);
    }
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

  // ---- funk: one groove per 4-bar phrase, called once per bar before the parts
  const KICKS = [
    [0, 7, 10],
    [0, 3, 10],
    [0, 6, 10],
    [0, 3, 8, 10]
  ];
  // keys and guitar stabs on 16th positions with accents; two or three hits, never a run of 16ths
  const STABS = [
    [
      [2, 1],
      [7, 0.85],
      [10, 1]
    ],
    [
      [3, 0.9],
      [6, 1],
      [10, 0.9]
    ],
    [
      [6, 1],
      [14, 1]
    ],
    [
      [0, 1],
      [3, 0.8],
      [6, 1]
    ],
    [
      [2, 1],
      [10, 1],
      [13, 0.8]
    ]
  ];
  P.funkSetup = function () {
    const pos = (this.barNo || 0) % 4;
    if (!this.fk || pos === 0) {
      const prev = this.fk;
      let stab = pick(STABS);
      if (prev && stab === prev.stab) stab = STABS[(STABS.indexOf(stab) + 1) % STABS.length];
      const kicks = pick(KICKS);
      this.fk = {
        kicks,
        stab,
        ghosts: pick([[], [6], [9], [6, 14], [9, 15]]),
        openHat: pick([14, 6, 10]),
        pickup: chance(0.5),
        bassNotes: kicks.map((n, i) => (i === 0 ? 'R' : pick(['R', 'R', '8', '5']))),
        answer: chance(0.5) ? pick(STABS) : null,
        last: false
      };
    }
    this.fk.last = pos === 3;
    return this.fk;
  };
  P.funkComp = function (info) {
    const F = this.fk || this.funkSetup(),
      spb = info.spb,
      sw = info.swing || 0;
    if (info.sustain) return this.comp(info, [], 0, 0.36, { roll: 0.01 });
    const pat = F.last && F.answer ? F.answer : F.stab;
    // the 16ths sit where the hats and kick sit: comp() adds t0 + b * spb, no lag, no jitter, no drift
    const cell = pat.map(([n, v]) => ({
      b: Math.floor(n / 2) * 0.5 + (n % 2 ? 0.5 * CT.swingFrac(sw, spb) : 0),
      d: 0.13,
      v: v * (0.97 + Math.random() * 0.06),
      att: 0.004,
      roll: 0.002,
      next: n >= 14
    }));
    return this.comp(info, [], 0, 0.44, { jit: 0.002, cell });
  };
})();
