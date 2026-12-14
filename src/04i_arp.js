'use strict';
var CT = (typeof CT !== 'undefined') ? CT : {};
// Arpeggios option for rock, lo-fi, R&B and bossa (Yash, 2026-12-14): Off, Some, Lots or Mix.
// Some and Lots set how many bars break the chord up instead of comping it. Mix plays full arpeggio bars
// and bars that strike the chord on 1 and break it up from beat 3. The style's own comping plays the rest.
(function () {
  const P = CT.Band.prototype;
  const mod = (n, m) => ((n % m) + m) % m;
  const pick = arr => arr[Math.floor(Math.random() * arr.length)];
  const chance = p => Math.random() < p;
  const RATE = { some: 0.22, lots: 0.6, mix: 0.4 };

  // 'full', 'half' (chord then arpeggio) or null, decided once per bar
  P.arpPick = function (info) {
    const o = this.opts || this.readOpts(), mode = o.arp;
    if (!mode || mode === 'off' || !RATE[mode] || info.sustain || o.comp === 'none') return null;
    const last = this.aLast || (this.aLast = []);
    let p = RATE[mode];
    // never three arpeggio bars running unless Lots asks for it
    if (mode !== 'lots' && last.length >= 2 && last[last.length - 1] && last[last.length - 2]) p = 0;
    let kind = chance(p) ? (mode === 'mix' && chance(0.5) ? 'half' : 'full') : null;
    if (kind === 'full' && this.isPhraseTop(info.t0)) kind = mode === 'mix' ? 'half' : null;   // the 1 of a phrase gets a chord
    last.push(kind); if (last.length > 4) last.shift();
    return kind;
  };
  // chord tones from the voicing up, with the ninth (or octave) on top
  P.arpNotes = function (ch, spb) {
    const gtr = this.opts.comp === 'guitar' && CT.gtrSamples && CT.gtrSamples();
    let notes = gtr ? this.shellVoicing(ch, 4 * spb).slice(0, 3) : CT.voicing(ch, this.prevVoicing, null).slice();
    if (!gtr) this.prevVoicing = notes;
    notes.sort((a, b) => a - b);
    const hi = notes[notes.length - 1], id = this.style.id;
    let top = hi + mod(ch.root + (id === 'rock' ? 0 : 14) - hi, 12); if (top <= hi) top += 12;
    if (top <= 74) notes.push(top);
    return { notes, gtr };
  };
  // pattern: [[beat, note index]] from `from` (beats); every note rings on
  P.arpPlay = function (info, pat, from, len) {
    const spb = info.spb, ch = info.chord, A = this.arpNotes(ch, spb), dest = A.gtr ? this.arpGtr : this.arpKeys;
    const off = CT.swingFrac(info.swing || 0, spb), end = from + len;
    pat.forEach(([b0, k], i) => {
      const b = CT.sw8(from + b0, off); if (b >= end - 0.01) return;
      const m = A.notes[Math.min(k, A.notes.length - 1)], t = info.t0 + b * spb + 0.008 + (Math.random() - 0.5) * 0.008;
      const v = (i === 0 ? 0.33 : 0.26) * (0.88 + Math.random() * 0.24), dur = Math.max(spb * 1.2, (end - b) * spb + 0.25);
      if (A.gtr) this.guitarNote(t, m, dur, v, null, dest); else this.rhodes(t, m, dur, v * 0.9, 0.015, dest);
    });
  };
  // rock: straight eighths up and down; the slower styles: a sparser broken chord
  const PATS = {
    rock: [[[0, 0], [0.5, 1], [1, 2], [1.5, 3], [2, 2], [2.5, 1], [3, 2], [3.5, 3]], [[0, 0], [0.5, 2], [1, 1], [1.5, 3], [2, 0], [2.5, 2], [3, 1], [3.5, 3]]],
    slow: [[[0, 0], [0.5, 1], [1, 2], [1.5, 3]], [[0, 0], [1, 1], [1.5, 2], [2.5, 3]], [[0.5, 0], [1, 1], [1.5, 2], [2, 4]], [[0, 1], [0.5, 2], [1, 3], [2, 4], [3, 2]]]
  };
  P.arpBar = function (info, kind) {
    const pats = PATS[this.style.id === 'rock' ? 'rock' : 'slow'];
    if (kind === 'half') {
      this.chordHit(info.t0 + 0.006, info.chord, info.spb * 1.8, 0.34 * (0.92 + Math.random() * 0.1), { roll: 0.012 });
      this.arpPlay(info, pick(pats).map(([b, k]) => [b / 2, k]), 2, 2);
    } else this.arpPlay(info, pick(pats), 0, 4);
  };
  // in front of each style's comping
  const compPart = P.compPart;
  P.compPart = function (info) {
    if (CT.ARP_STYLES && CT.ARP_STYLES.indexOf(this.style.id) >= 0) {
      const kind = this.arpPick(info);
      if (kind) { this.arpBar(info, kind); return kind === 'half' ? [{ b: 0, d: 1.8 }] : []; }
    }
    return compPart.call(this, info);
  };
  if (typeof module !== 'undefined') module.exports = CT;
})();
