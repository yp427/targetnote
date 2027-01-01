// Arpeggios option for rock, lo-fi, R&B and bossa. A switch, then a slider from Less to Always: the share
// of bars broken up instead of comped; all the way to Always, every bar is an arpeggio.
// Yash (2026-12-14): an arpeggio is distinct single notes, often with a rhythm (like the bossa ones), never
// a fast roll. So notes sit at least an eighth apart and each one rings only a little into the next.
(function () {
  const P = CT.Band.prototype;
  const { mod, chance } = CT.util;
  const on = o => !!o && o.arp && o.arp !== 'off' && o.comp !== 'none';

  // true when this bar is an arpeggio
  P.arpPick = function (info) {
    const o = this.opts || this.readOpts();
    if (!on(o) || info.sustain) return false;
    const amt = Math.max(0, Math.min(1, o.arpAmt == null ? 0.35 : +o.arpAmt));
    if (amt >= 0.99) return true;
    const last = this.aLast || (this.aLast = []);
    let p = amt;
    // below the top of the scale, never three arpeggio bars running, and the 1 of a phrase gets a chord
    if (amt < 0.6 && last.length >= 2 && last[last.length - 1] && last[last.length - 2]) p = 0;
    if (this.isPhraseTop(info.t0)) p = 0;
    const k = chance(p);
    last.push(k);
    if (last.length > 4) last.shift();
    return k;
  };
  // chord tones from the voicing up, with the ninth on top when the chord has one (else the octave; always for rock)
  P.arpNotes = function (ch, spb) {
    const gtr = this.style.stage ? this.style.players[0].kind !== 'rhodes' : this.hasGuitar();
    let notes = gtr ? CT.nextShape(this.hand, ch, false, 0).notes.slice() : CT.voicing(ch, this.prevVoicing, null).slice();
    if (!gtr) this.prevVoicing = notes;
    notes = Array.from(new Set(notes)).sort((a, b) => a - b);
    const hi = notes[notes.length - 1];
    let top = hi + mod(ch.root + (this.style.id === 'rock' || !CT.hasNinth(ch.q) ? 0 : 14) - hi, 12);
    if (top <= hi) top += 12;
    if (top <= 74) notes.push(top);
    return { notes, gtr };
  };
  // pat: [[beat, note index]] within len beats. Each note rings to the next one plus a short overlap, the last
  // to the end of the bar, so the notes are heard one by one.
  P.arpPlay = function (info, pat, len) {
    const spb = info.spb,
      A = this.arpNotes(info.chord, spb),
      dest = A.gtr ? this.arpGtr : this.arpKeys;
    const off = CT.swingFrac(info.swing || 0, spb);
    const hits = pat.filter(([b]) => b < len - 0.01).map(([b, k]) => [CT.sw8(b, off), k]);
    hits.forEach(([b, k], i) => {
      const nb = i + 1 < hits.length ? hits[i + 1][0] : len;
      const m = A.notes[Math.min(k, A.notes.length - 1)],
        t = info.t0 + b * spb + 0.008 + (Math.random() - 0.5) * 0.006;
      const v = (i === 0 ? 0.34 : 0.28) * (0.88 + Math.random() * 0.2);
      const dur = (i + 1 < hits.length ? Math.min(nb - b + 0.35, 1.6) : Math.max(0.6, len - b + 0.15)) * spb;
      if (this.style.stage) {
        const p = this.style.players[0];
        if (A.gtr)
          this.hit(p.bus, p.kind, t, [[Math.max(1, 5 - A.notes.indexOf(m)), m]], dur, v * 1.5, 'p', {
            rel: 0.09
          });
        else this.epiano(t, [m], dur, v * 1.5, {});
      } else if (A.gtr) this.guitarNote(t, m, dur, v, dest);
      else if (!this.ownSound('keys')) this.playKeys(this.soundOf('keys'), t, [m], dur, v * 1.6);
      else this.rhodes(t, m, dur, v * 0.9, 0.012, dest);
    });
  };
  // rhythmic shapes, notes at least an eighth apart. Rock moves more; the slower styles leave space.
  const PATS = {
    rock: [
      [
        [0, 0],
        [0.5, 1],
        [1, 2],
        [1.5, 3],
        [2, 0],
        [2.5, 1],
        [3, 2],
        [3.5, 3]
      ],
      [
        [0, 0],
        [1, 1],
        [1.5, 2],
        [2.5, 3],
        [3, 2]
      ],
      [
        [0, 0],
        [0.5, 2],
        [1, 1],
        [2, 3],
        [2.5, 2],
        [3, 1]
      ],
      [
        [0, 0],
        [1.5, 1],
        [2, 2],
        [3, 3],
        [3.5, 2]
      ],
      [
        [0, 0],
        [0.5, 1],
        [1, 2],
        [2, 3],
        [3, 2]
      ]
    ],
    slow: [
      [
        [0, 0],
        [0.5, 1],
        [1, 2],
        [1.5, 3]
      ],
      [
        [0, 0],
        [1, 1],
        [1.5, 2],
        [2.5, 3]
      ],
      [
        [0.5, 0],
        [1, 1],
        [1.5, 2],
        [2, 4]
      ],
      [
        [0, 1],
        [0.5, 2],
        [1, 3],
        [2, 4],
        [3, 2]
      ],
      [
        [0, 0],
        [1, 2],
        [2, 1],
        [3, 3]
      ],
      [
        [0, 0],
        [1.5, 1],
        [2, 2],
        [3, 3]
      ]
    ]
  };
  P.arpBar = function (info) {
    const list = PATS[this.style.id === 'rock' ? 'rock' : 'slow'];
    let i = Math.floor(Math.random() * list.length);
    if (i === this.aPat && list.length > 1) i = (i + 1) % list.length;
    this.aPat = i;
    this.arpPlay(info, list[i], 4);
  };
  // in front of each style's comping
  const compPart = P.compPart;
  P.compPart = function (info) {
    if (CT.ARP_STYLES && CT.ARP_STYLES.indexOf(this.style.id) >= 0 && this.arpPick(info)) {
      this.arpBar(info);
      return [];
    }
    return compPart.call(this, info);
  };
  // a bar of a stage style (stage.js) broken up on the style's main instrument. False when it stays chords.
  P.stageArp = function (X) {
    if (X.arp == null) {
      X.arp = this.arpPick(X.info);
      const list = PATS[this.style.id === 'rock' ? 'rock' : 'slow'];
      if (X.arp)
        X.segs.forEach(s => {
          if (!s.c || s.b >= X.beats - 1e-6) return;
          const info = Object.assign({}, X.info, { t0: X.info.t0 + CT.sw8(s.b, X.off) * X.spb, chord: s.c }),
            d = Math.min(s.d, X.beats - s.b);
          if (X.u !== 1) return this.arpMeter(Object.assign(info, { b0: s.b, d }), X.M);
          this.arpPlay(info, list[Math.floor(Math.random() * list.length)], d);
        });
    }
    return X.arp;
  };
  // the time-signature groove (meters.js): eighths in quarter meters, every pulse in eighth meters, with a gap now and then
  P.arpMeter = function (si, M) {
    const step = M.unit === 4 ? 0.5 : M.q,
      n = Math.max(1, Math.round(si.d / step)),
      ord = [0, 1, 2, 3, 2, 1];
    const pat = [];
    for (let i = 0; i < n; i++) if (i === 0 || !chance(0.25)) pat.push([i * step, ord[i % ord.length]]);
    this.arpPlay(si, pat, si.d);
  };
})();
