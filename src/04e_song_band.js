'use strict';
var CT = (typeof CT !== 'undefined') ? CT : {};
// The band over a lead sheet: bars of any length, several chords in a bar, slash bass notes and no-chord bars.
// Whole 4-beat bars with one chord go through the normal scheduleBar. Anything else plays each chord's slice
// of the usual one-bar patterns, cut off where the next chord starts (a time gate around the instrument calls).
(function () {
  const mod = (n, m) => ((n % m) + m) % m;
  // triads and other lead-sheet qualities the progression drills never use
  Object.assign(CT.QUAL, {
    maj: { sfx: '', third: 4, fifth: 7, land: true, v: [['R', '3', '5', 'R+'], ['3', '5', 'R+', '3+'], ['5', 'R+', '3+', '5+']] },
    m: { sfx: 'm', third: 3, fifth: 7, land: true, v: [['R', 'b3', '5', 'R+'], ['b3', '5', 'R+', 'b3+'], ['5', 'R+', 'b3+', '5+']] },
    '6': { sfx: '6', third: 4, fifth: 7, land: true, v: [['3', '5', '6', 'R+'], ['6', 'R+', '3+', '5+']] },
    sus4: { sfx: 'sus4', third: 5, fifth: 7, land: false, v: [['R', '4', '5', 'R+'], ['4', '5', 'R+', '4+']] },
    dim7: { sfx: '°7', third: 3, fifth: 6, land: false, v: [['R', 'b3', 'b5', '6'], ['b3', 'b5', '6', 'R+']] },
    aug: { sfx: '+', third: 4, fifth: 8, land: false, v: [['R', '3', '#5', 'R+'], ['3', '#5', 'R+', '3+']] },
    add9: { sfx: 'add9', third: 4, fifth: 7, land: true, v: [['R', '3', '5', '9'], ['3', '5', '9', 'R+']] }
  });
  // a lead-sheet chord (CT.songs.parseChord) as the band's chord object
  function bandChord(c) {
    if (!c || c.root == null) return null;
    const Q = CT.QUAL[c.band] || CT.QUAL.maj;
    return { root: c.root, q: CT.QUAL[c.band] ? c.band : 'maj', third: Q.third, fifth: Q.fifth, bass: c.bass, bars: 1, name: CT.songs ? CT.songs.chordText(c) : '' };
  }
  const asBass = c => (c && c.bass != null && c.bass !== c.root) ? Object.assign({}, c, { root: c.bass }) : c;
  // instrument calls that a gate can cut: first argument is the start time, durations are clipped
  const TIMED = ['kick', 'snare', 'rim', 'hat', 'ride', 'crash', 'jazzKick', 'brushSweep', 'brush', 'shaker', 'snap', 'tick', 'bassNote', 'chordHit', 'muteStrum'];
  const DUR_ARG = { bassNote: 2, chordHit: 2, brushSweep: 1 };
  const P = CT.Band.prototype;
  TIMED.forEach(name => {
    const orig = P[name]; if (!orig) return;
    P[name] = function (t) {
      const g = this.gateWin;
      if (g) {
        if (t < g[0] - 1e-4 || t >= g[1]) return;
        const k = DUR_ARG[name];
        if (k != null && typeof arguments[k] === 'number' && t + arguments[k] > g[1] + g[2]) {
          const a = Array.prototype.slice.call(arguments); a[k] = Math.max(0.05, g[1] + g[2] - t); return orig.apply(this, a);
        }
      }
      return orig.apply(this, arguments);
    };
  });
  // info: { t0, spb, beats, segs:[{b, d, chord (band chord or null)}], next (band chord), swing, countIn }
  P.songBar = function (info) {
    const spb = info.spb, beats = info.beats || 4, T = b => info.t0 + b * spb;
    if (info.countIn) { this.barNo = 0; this.feelBar = 0; this.drumBar = 0; for (let b = 0; b < beats; b++) this.click(T(b), b === 0); return; }
    const segs = info.segs, whole = beats === 4 && segs.length === 1;
    const first = segs.find(s => s.chord) || null;
    const o = this.opts = this.readOpts();
    this.markPhrase(info.t0, beats * spb);
    if (this.style.id === 'jazz') this.jazzSetup(Object.assign({}, info, { chord: first ? first.chord : null }));
    if (this.style.id === 'funk') this.funkSetup();
    this.compCell = null;
    const nextOf = k => { for (let j = k + 1; j < segs.length; j++) if (segs[j].chord) return segs[j].chord; return info.next || (segs[k] && segs[k].chord); };
    segs.forEach((s, k) => {
      if (!s.chord) return;
      const t0 = T(s.b), end = T(s.b + s.d);
      const si = Object.assign({}, info, { t0, chord: s.chord, next: nextOf(k), barIn: 0, sliceIdx: k, chordBarsLeft: Math.max(0.5, s.d / 4) });
      this.gateWin = whole ? null : [t0 - 0.3 * spb, end - 0.01, spb * 0.15];
      try {
        const cell = o.comp !== 'none' ? this.compPart(si) : null;
        if (k === 0 || !this.compCell) this.compCell = cell;
        if (o.bass) this.bassPart(Object.assign({}, si, { chord: asBass(s.chord), next: asBass(si.next) }), o.feel);
      } finally { this.gateWin = null; }
    });
    if (o.drums) {
      this.gateWin = beats === 4 ? null : [info.t0 - 0.3 * spb, T(beats) - 0.01, spb * 0.3];
      try { this.inFeel(Object.assign({}, info, { chord: first ? first.chord : null, barIn: 0 }), o.feel, d => this.drumPart(d, o)); }
      finally { this.gateWin = null; }
    }
    if (this.style.id === 'lofi' && this.cfg.vinyl) for (let i = 0; i < 4; i++) if (Math.random() < 0.5) this.tick(T(Math.random() * beats), 0.05 + Math.random() * 0.11);
    this.feelBar++; this.barNo++;
  };
  CT.bandChord = bandChord;
  if (typeof module !== 'undefined') module.exports = CT;
})();
