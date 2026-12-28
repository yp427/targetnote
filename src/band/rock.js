'use strict';
var CT = typeof CT !== 'undefined' ? CT : {};
// Rock Dreams (Yash, 2026-12-14): straight ahead, no real syncopation. Kick on 1 and 3, snare on 2 and 4,
// hi-hat eighths. Bass and comping stay on the beat; the "dreams" part is the wash: long chords, ringing
// broken chords and a wetter room than the other straight styles.
(function () {
  const P = CT.Band.prototype;
  const mod = (n, m) => ((n % m) + m) % m;
  const pick = arr => arr[Math.floor(Math.random() * arr.length)];
  const chance = p => Math.random() < p;

  P.rockDrums = function (d, cy) {
    const spb = d.spb,
      off = CT.swingFrac(d.swing, spb),
      T = b => d.t0 + CT.sw8(b, off) * spb;
    const human = () => (Math.random() - 0.5) * 0.006,
      pos = this.drumBar % 4,
      end = pos === 3;
    this.kick(T(0) + human(), this.isPhraseTop(d.t0) ? 0.9 : 0.82);
    this.kick(T(2) + human(), 0.74);
    this.snare(T(1) + human(), 0.72);
    // the last bar of a 4-bar phrase: now and then two eighths on the snare into the next 1, never busier
    if (end && chance(0.45)) {
      this.snare(T(3) + human(), 0.66);
      this.snare(T(3.5) + human(), 0.5);
    } else this.snare(T(3) + human(), 0.76);
    if (cy === 'hat') {
      for (let i = 0; i < 8; i++) {
        const b = i / 2,
          open = end && i === 7 && chance(0.4);
        this.hat(T(b) + human(), (i % 2 ? 0.24 : 0.4) * (0.94 + Math.random() * 0.12), open, false);
      }
    } else if (cy === 'ride') {
      for (let i = 0; i < 8; i++) this.ride(T(i / 2) + human(), i % 2 ? 0.3 : 0.44);
      [1, 3].forEach(b => this.hat(T(b) + human(), 0.35, false, true));
    }
  };

  // Rock bass (Yash, 2026-12-14: the first one was too close to a walking bass). Fixed rhythms: one main
  // groove, a few others for bridge sections, and a fill in the last bar of a section.
  // Songs use the chart's section letters (A and the intro are main, other letters are bridges, a fill
  // before each new section). Drills: 8-bar sections, every 4th one a bridge.
  // Yash's rules (2026-12-15): grooves are root all the way, root-fifth or root-octave. Fills are rhythmic
  // and use only root, fifth and octave (doubling one is fine). At most one chromatic note a bar, and only
  // on the & of 4, a half step into the next bar's root.
  // [beat, length in beats, note] with note R root, F fifth, O octave, A = & of 4 (chromatic or root)
  const MAIN = [
    [0, 1.4, 'R'],
    [1.5, 0.4, 'R'],
    [2, 1.4, 'R'],
    [3.5, 0.4, 'A']
  ]; // 1 . 2& 3 . 4&
  const BRIDGE = [
    [
      [0, 0.42, 'R'],
      [0.5, 0.42, 'R'],
      [1, 0.42, 'R'],
      [1.5, 0.42, 'R'],
      [2, 0.42, 'R'],
      [2.5, 0.42, 'R'],
      [3, 0.42, 'R'],
      [3.5, 0.42, 'A']
    ], // root eighths
    [
      [0, 1.4, 'R'],
      [1.5, 0.4, 'R'],
      [2, 1.4, 'F'],
      [3.5, 0.4, 'F']
    ], // root-fifth
    [
      [0, 0.9, 'R'],
      [1, 0.9, 'O'],
      [2, 0.9, 'R'],
      [3, 0.42, 'O'],
      [3.5, 0.42, 'A']
    ] // root-octave
  ];
  const FILLS = [
    [
      [0, 1.4, 'R'],
      [1.5, 0.4, 'R'],
      [2, 0.42, 'O'],
      [2.5, 0.42, 'O'],
      [3, 0.42, 'F'],
      [3.5, 0.42, 'A']
    ],
    [
      [0, 1.4, 'R'],
      [1.5, 0.4, 'R'],
      [2, 0.9, 'F'],
      [3, 0.22, 'F'],
      [3.25, 0.22, 'O'],
      [3.5, 0.42, 'O']
    ],
    [
      [0, 1.4, 'R'],
      [1.5, 0.4, 'R'],
      [2, 0.42, 'R'],
      [2.5, 0.42, 'F'],
      [3, 0.42, 'O'],
      [3.5, 0.42, 'A']
    ],
    [
      [0, 0.9, 'R'],
      [1, 0.42, 'R'],
      [1.5, 0.42, 'F'],
      [2, 0.9, 'O'],
      [3, 0.42, 'F'],
      [3.5, 0.42, 'R']
    ]
  ];
  P.rockBass = function (d, off) {
    const spb = d.spb,
      T = b => d.t0 + CT.sw8(b, off) * spb,
      ch = d.chord,
      nx = d.next || ch;
    const R = 33 + mod(ch.root - 33, 12),
      nR = 33 + mod(nx.root - 33, 12),
      bar = this.barNo || 0;
    const song = d.section != null;
    const bridge = song ? !/^(A|i|)$/.test(d.section || '') : Math.floor(bar / 8) % 4 === 3;
    const fill = song ? !!d.sectionEnd : bar % 8 === 7;
    const key = song ? 's' + d.section : 'd' + Math.floor(bar / 8);
    if (bridge && this.rkSec !== key) {
      this.rkSec = key;
      this.rkBridge = Math.floor(Math.random() * BRIDGE.length);
    }
    let pat = bridge ? BRIDGE[this.rkBridge || 0] : MAIN;
    if (fill && !d.half1) {
      let i = Math.floor(Math.random() * FILLS.length);
      if (i === this.rkFill) i = (i + 1) % FILLS.length;
      this.rkFill = i;
      pat = FILLS[i];
    }
    // the & of 4 leans into a new chord a half step away, more often in a fill
    const change = (d.chordBarsLeft || 1) <= 1 && mod(nx.root - ch.root, 12) !== 0 && !d.half1;
    const chrom = change && Math.random() < (fill ? 0.6 : 0.25);
    const iv = { R: 0, O: 12, F: ch.fifth };
    pat.forEach(([b, len, n], k) => {
      let m;
      if (n === 'A') m = chrom ? nR + (Math.random() < 0.7 ? -1 : 1) : R;
      else m = R + iv[n];
      while (m > 52) m -= 12;
      while (m < 28) m += 12;
      this.bassNote(T(b), m, spb * len, k === 0 ? 0.84 : b % 1 ? 0.62 : 0.72, 'rock');
    });
  };

  // Comping: tasteful rock rhythms with space. Mostly one or two chords a bar that ring, a single push
  // (on 2& or 4&) at most, and an empty bar now and then. One rhythm holds for a 4-bar phrase.
  // Yash (2026-12-14): the first version was too busy and crowded (keys and guitar only; drums and bass stay).
  const ROCK = [
    [{ b: 0, d: 3.6 }], // whole note
    [
      { b: 0, d: 1.4 },
      { b: 1.5, d: 2.3, v: 1.05 }
    ], // 1, then the push on 2& rings
    [
      { b: 0, d: 3.2 },
      { b: 3.5, d: 0.45, v: 1.05, next: true }
    ], // ring, anticipate the next chord
    [
      { b: 0, d: 1.85 },
      { b: 2, d: 1.75 }
    ] // halves
  ];
  const ANSWER = [
    [{ b: 0, d: 1.4 }],
    [
      { b: 0, d: 3.2 },
      { b: 3.5, d: 0.45, v: 1.05, next: true }
    ]
  ];
  P.rockComp = function (info, off) {
    if (info.sustain) return this.comp(info, [], 0.008, 0.34, { roll: 0.02, sustainAtt: 0.05 });
    const pos = (this.barNo || 0) % 4;
    if (this.rkCell == null || pos === 0) {
      let i = this.cfg.variety === 0 ? 0 : Math.floor(Math.random() * ROCK.length);
      if (i === this.rkCell && ROCK.length > 1) i = (i + 1) % ROCK.length;
      this.rkCell = i;
      this.rkAnswer = chance(0.4);
    }
    // a bar of space now and then (never the 1 of a phrase)
    if (pos === 2 && this.cfg.variety !== 0 && chance(0.18)) return [];
    const base = pos === 3 && this.rkAnswer ? pick(ANSWER) : ROCK[this.rkCell];
    const cell = base.map(h => Object.assign({}, h, { v: (h.v || 1) * (0.93 + Math.random() * 0.1) }));
    return this.comp(info, [], 0.006, 0.33, { roll: 0.012, jit: 0.005, cell });
  };
  if (typeof module !== 'undefined') module.exports = CT;
})();
