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

  // Comping: one gesture a bar. hold = one chord left to ring, halves = 1 and 3, pulse = soft quarters,
  // arp = a broken chord in eighths that rings over itself. Never the same gesture three bars running.
  P.rockComp = function (info, off) {
    if (info.sustain) return this.comp(info, [], 0.008, 0.34, { roll: 0.02, sustainAtt: 0.05 });
    const gtr = this.opts && this.opts.comp === 'guitar';
    const W = gtr ? { hold: 2, halves: 3, pulse: 1, arp: 3 } : { hold: 4, halves: 3, pulse: 2, arp: 1.5 };
    const last = this.rkLast || (this.rkLast = []);
    if (last.length >= 2 && last[last.length - 1] === last[last.length - 2]) W[last[last.length - 1]] = 0;
    let r = Math.random() * (W.hold + W.halves + W.pulse + W.arp), kind = 'hold';
    for (const k of ['hold', 'halves', 'pulse', 'arp']) { if (r < W[k]) { kind = k; break; } r -= W[k]; }
    if (this.cfg.variety === 0) kind = ['hold', 'halves', 'hold', 'arp'][(this.barNo || 0) % 4];
    if (kind === 'arp' && this.isPhraseTop(info.t0)) kind = 'hold';
    last.push(kind); if (last.length > 4) last.shift();
    if (kind === 'arp') { this.rockArp(info, off); return []; }
    const CELLS = {
      hold: [[{ b: 0, d: 3.8, att: 0.04 }], [{ b: 0, d: 2.9, att: 0.03 }, { b: 3, d: 0.9 }]],
      halves: [[{ b: 0, d: 1.85 }, { b: 2, d: 1.85 }]],
      pulse: [[{ b: 0, d: 0.7 }, { b: 1, d: 0.6, v: 0.85 }, { b: 2, d: 0.7 }, { b: 3, d: 0.6, v: 0.85 }]]
    };
    const cell = pick(CELLS[kind]).map(h => Object.assign({}, h, { v: (h.v || 1) * (0.92 + Math.random() * 0.12) }));
    return this.comp(info, [], 0.006, 0.34, { roll: 0.016, jit: 0.006, cell });
  };
  P.rockArp = function (info, off) {
    const spb = info.spb, ch = info.chord, gtr = this.opts.comp === 'guitar' && CT.gtrSamples && CT.gtrSamples();
    let notes = gtr ? this.shellVoicing(ch, 4 * spb).slice(0, 3) : CT.voicing(ch, this.prevVoicing, null).slice();
    if (!gtr) this.prevVoicing = notes;
    notes.sort((a, b) => a - b);
    const hi = notes[notes.length - 1]; let top = hi + mod(ch.root - hi, 12); if (top <= hi) top += 12;
    if (top <= 74) notes.push(top);
    const n = notes.length, up = [0, 1, 2, 3, 2, 1, 2, 3].map(k => Math.min(k, n - 1));
    const order = chance(0.5) ? up : [0, 2, 1, 3, 0, 2, 1, 3].map(k => Math.min(k, n - 1));
    const dest = gtr ? this.arpGtr : this.arpKeys;
    order.forEach((k, i) => {
      const b = CT.sw8(i / 2, off), t = info.t0 + b * spb + 0.008 + (Math.random() - 0.5) * 0.008;
      const v = (i === 0 ? 0.34 : i % 2 ? 0.24 : 0.28) * (0.9 + Math.random() * 0.2), dur = Math.max(spb * 1.2, (4 - b) * spb + 0.2);
      if (gtr) this.guitarNote(t, notes[k], dur, v, null, dest); else this.rhodes(t, notes[k], dur, v * 0.9, 0.015, dest);
    });
  };
  if (typeof module !== 'undefined') module.exports = CT;
})();
