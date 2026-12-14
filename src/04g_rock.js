'use strict';
var CT = (typeof CT !== 'undefined') ? CT : {};
// Rock Dreams (Yash, 2026-12-14): straight ahead, no real syncopation. Kick on 1 and 3, snare on 2 and 4,
// hi-hat eighths. Bass and comping stay on the beat; the "dreams" part is the wash: long chords, ringing
// broken chords and a wetter room than the other straight styles.
(function () {
  const P = CT.Band.prototype;
  const mod = (n, m) => ((n % m) + m) % m;
  const pick = arr => arr[Math.floor(Math.random() * arr.length)];
  const chance = p => Math.random() < p;

  P.rockDrums = function (d, cy) {
    const spb = d.spb, off = CT.swingFrac(d.swing, spb), T = b => d.t0 + CT.sw8(b, off) * spb;
    const human = () => (Math.random() - 0.5) * 0.006, pos = this.drumBar % 4, end = pos === 3;
    this.kick(T(0) + human(), this.isPhraseTop(d.t0) ? 0.9 : 0.82);
    this.kick(T(2) + human(), 0.74);
    this.snare(T(1) + human(), 0.72);
    // the last bar of a 4-bar phrase: now and then two eighths on the snare into the next 1, never busier
    if (end && chance(0.45)) { this.snare(T(3) + human(), 0.66); this.snare(T(3.5) + human(), 0.5); }
    else this.snare(T(3) + human(), 0.76);
    if (cy === 'hat') {
      for (let i = 0; i < 8; i++) {
        const b = i / 2, open = end && i === 7 && chance(0.4);
        this.hat(T(b) + human(), (i % 2 ? 0.24 : 0.4) * (0.94 + Math.random() * 0.12), open, false);
      }
    } else if (cy === 'ride') {
      for (let i = 0; i < 8; i++) this.ride(T(i / 2) + human(), i % 2 ? 0.3 : 0.44);
      [1, 3].forEach(b => this.hat(T(b) + human(), 0.35, false, true));
    }
  };

  // One bass figure per 4-bar phrase, all on the beat or straight eighths: driving eighths on the root,
  // quarters with the fifth, or half notes with a step into the next chord.
  P.rockBass = function (d, off) {
    const spb = d.spb, T = b => d.t0 + CT.sw8(b, off) * spb, ch = d.chord, nx = d.next || ch;
    const R = 33 + mod(ch.root - 33, 12), fifth = R + ch.fifth > 50 ? R + ch.fifth - 12 : R + ch.fifth;
    if (!this.rkBass || (this.barNo || 0) % 4 === 0) this.rkBass = pick(['eighths', 'eighths', 'quarters', 'halves']);
    const change = nx.root !== ch.root && (d.chordBarsLeft || 1) <= 1 && !d.half1;
    const nextR = 33 + mod(nx.root - 33, 12), step = nextR > R ? nextR - 1 : nextR + 1;
    const f = this.rkBass;
    if (f === 'eighths') {
      for (let i = 0; i < 8; i++) {
        const m = change && i === 7 ? step : R;
        this.bassNote(T(i / 2), m, spb * 0.42, i % 2 ? 0.58 : (i % 4 === 0 ? 0.82 : 0.7), 'rock');
      }
    } else if (f === 'quarters') {
      [R, R, fifth, change ? step : R].forEach((m, b) => this.bassNote(T(b), m, spb * 0.88, b % 2 ? 0.66 : 0.8, 'rock'));
    } else {
      this.bassNote(T(0), R, spb * 1.85, 0.85, 'rock');
      this.bassNote(T(2), chance(0.5) ? fifth : R, spb * (change ? 1.35 : 1.85), 0.74, 'rock');
      if (change) this.bassNote(T(3.5), step, spb * 0.45, 0.6, 'rock');
    }
  };

  // Comping: standard rock rhythms with a little syncopation (the push on 2&, the anticipation on 4&).
  // One rhythm holds for a 4-bar phrase, the 4th bar sometimes answers with a push into the next 1.
  // Arpeggio bars come from the Arpeggios option (04i_arp.js), not from here.
  const ROCK = [
    [{ b: 0, d: 1.4 }, { b: 1.5, d: 1.4, v: 1.05 }, { b: 3, d: 0.9 }],                       // 1, 2&, 4
    [{ b: 0, d: 1.4 }, { b: 1.5, d: 1.9, v: 1.05 }, { b: 3.5, d: 0.45, v: 1.05, next: true }], // 1, 2& (tied), push on 4&
    [{ b: 0, d: 1.4 }, { b: 1.5, d: 2.3, v: 1.05 }],                                         // dotted quarter, then ring
    [{ b: 0, d: 1.85 }, { b: 2, d: 1.35 }, { b: 3.5, d: 0.45, v: 1.05, next: true }],         // halves, push on 4&
    [{ b: 0, d: 0.9 }, { b: 1, d: 0.4, v: 0.85 }, { b: 1.5, d: 0.9, v: 1.05 }, { b: 2.5, d: 0.9 }, { b: 3.5, d: 0.45, next: true }]  // eighth drive with pushes
  ];
  const ANSWER = [[{ b: 0, d: 2.9 }, { b: 3.5, d: 0.45, v: 1.1, next: true }], [{ b: 0, d: 1.4 }, { b: 1.5, d: 1.9, v: 1.05 }, { b: 3.5, d: 0.45, v: 1.1, next: true }]];
  P.rockComp = function (info, off) {
    if (info.sustain) return this.comp(info, [], 0.008, 0.34, { roll: 0.02, sustainAtt: 0.05 });
    const pos = (this.barNo || 0) % 4;
    if (this.rkCell == null || pos === 0) {
      let i = this.cfg.variety === 0 ? 0 : Math.floor(Math.random() * ROCK.length);
      if (i === this.rkCell && ROCK.length > 1) i = (i + 1) % ROCK.length;
      this.rkCell = i; this.rkAnswer = chance(0.5);
    }
    const base = pos === 3 && this.rkAnswer ? pick(ANSWER) : ROCK[this.rkCell];
    const cell = base.map(h => Object.assign({}, h, { v: (h.v || 1) * (0.93 + Math.random() * 0.1) }));
    return this.comp(info, [], 0.006, 0.34, { roll: 0.012, jit: 0.005, cell });
  };
  if (typeof module !== 'undefined') module.exports = CT;
})();
