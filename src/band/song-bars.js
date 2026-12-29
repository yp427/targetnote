// The band over a lead sheet: bars of any length, several chords in a bar, slash bass notes and no-chord bars.
// Whole 4-beat bars with one chord go through the normal scheduleBar. Anything else plays each chord's slice
// of the usual one-bar patterns, cut off where the next chord starts (a time gate around the instrument calls).
(function () {
  const { mod } = CT.util;
  // triads and other lead-sheet qualities the progression drills never use
  Object.assign(CT.QUAL, {
    maj: {
      sfx: '',
      third: 4,
      fifth: 7,
      land: true,
      v: [
        ['R', '3', '5', 'R+'],
        ['3', '5', 'R+', '3+'],
        ['5', 'R+', '3+', '5+']
      ]
    },
    m: {
      sfx: 'm',
      third: 3,
      fifth: 7,
      land: true,
      v: [
        ['R', 'b3', '5', 'R+'],
        ['b3', '5', 'R+', 'b3+'],
        ['5', 'R+', 'b3+', '5+']
      ]
    },
    6: {
      sfx: '6',
      third: 4,
      fifth: 7,
      land: true,
      v: [
        ['3', '5', '6', 'R+'],
        ['6', 'R+', '3+', '5+']
      ]
    },
    sus4: {
      sfx: 'sus4',
      third: 5,
      fifth: 7,
      land: false,
      v: [
        ['R', '4', '5', 'R+'],
        ['4', '5', 'R+', '4+']
      ]
    },
    dim7: {
      sfx: '°7',
      third: 3,
      fifth: 6,
      land: false,
      v: [
        ['R', 'b3', 'b5', '6'],
        ['b3', 'b5', '6', 'R+']
      ]
    },
    aug: {
      sfx: '+',
      third: 4,
      fifth: 8,
      land: false,
      v: [
        ['R', '3', '#5', 'R+'],
        ['3', '#5', 'R+', '3+']
      ]
    },
    add9: {
      sfx: 'add9',
      third: 4,
      fifth: 7,
      land: true,
      v: [
        ['R', '3', '5', '9'],
        ['3', '5', '9', 'R+']
      ]
    }
  });
  // a lead-sheet chord (CT.songs.parseChord) as the band's chord object
  function bandChord(c) {
    if (!c || c.root == null) return null;
    const Q = CT.QUAL[c.band] || CT.QUAL.maj;
    return {
      root: c.root,
      q: CT.QUAL[c.band] ? c.band : 'maj',
      third: Q.third,
      fifth: Q.fifth,
      bass: c.bass,
      bars: 1,
      name: CT.songs ? CT.songs.chordText(c) : ''
    };
  }
  const asBass = c => (c && c.bass != null && c.bass !== c.root ? Object.assign({}, c, { root: c.bass }) : c);
  // instrument calls that a gate can cut: first argument is the start time, durations are clipped
  const TIMED = [
    'kick',
    'snare',
    'rim',
    'hat',
    'ride',
    'crash',
    'jazzKick',
    'brushSweep',
    'stir',
    'drumHit',
    'cymbalHit',
    'brush',
    'shaker',
    'snap',
    'tick',
    'bassNote',
    'chordHit',
    'muteStrum'
  ];
  const DUR_ARG = { bassNote: 2, chordHit: 2, brushSweep: 1, stir: 1 };
  const P = CT.Band.prototype;
  TIMED.forEach(name => {
    const orig = P[name];
    if (!orig) return;
    P[name] = function (t) {
      const g = this.gateWin;
      if (g) {
        if (t < g[0] - 1e-4 || t >= g[1]) return;
        const k = DUR_ARG[name];
        if (k != null && typeof arguments[k] === 'number' && t + arguments[k] > g[1] + g[2]) {
          const a = Array.prototype.slice.call(arguments);
          a[k] = Math.max(0.05, g[1] + g[2] - t);
          return orig.apply(this, a);
        }
      }
      return orig.apply(this, arguments);
    };
  });
  // info: { t0, spb, beats, segs:[{b, d, chord (band chord or null)}], next (band chord), swing, countIn }
  P.songBar = function (info) {
    const spb = info.spb,
      beats = info.beats || 4,
      T = b => info.t0 + b * spb;
    if (info.countIn) {
      this.barNo = 0;
      this.feelBar = 0;
      this.drumBar = 0;
      for (let b = 0; b < beats; b++) this.click(T(b), b === 0);
      return;
    }
    if (this.style.jazz) return this.jazzBar(info);
    if (this.style.stage) return this.stageBar(info);
    const segs = info.segs,
      whole = beats === 4 && segs.length === 1;
    const first = segs.find(s => s.chord) || null;
    const o = (this.opts = this.readOpts());
    this.markPhrase(info.t0, beats * spb);
    if (this.style.id === 'funk') this.funkSetup();
    this.compCell = null;
    const nextOf = k => {
      for (let j = k + 1; j < segs.length; j++) if (segs[j].chord) return segs[j].chord;
      return info.next || (segs[k] && segs[k].chord);
    };
    segs.forEach((s, k) => {
      if (!s.chord) return;
      const t0 = T(s.b),
        end = T(s.b + s.d);
      const si = Object.assign({}, info, {
        t0,
        chord: s.chord,
        next: nextOf(k),
        barIn: 0,
        sliceIdx: k,
        chordBarsLeft: Math.max(0.5, s.d / 4)
      });
      this.gateWin = whole ? null : [t0 - 0.3 * spb, end - 0.01, spb * 0.15];
      try {
        const cell = o.comp !== 'none' ? this.compPart(si) : null;
        if (k === 0 || !this.compCell) this.compCell = cell;
        if (o.bass) this.bassPart(Object.assign({}, si, { chord: asBass(s.chord), next: asBass(si.next) }), o.feel);
      } finally {
        this.gateWin = null;
      }
    });
    if (o.drums) {
      this.gateWin = beats === 4 ? null : [info.t0 - 0.3 * spb, T(beats) - 0.01, spb * 0.3];
      try {
        this.inFeel(Object.assign({}, info, { chord: first ? first.chord : null, barIn: 0 }), o.feel, d => this.drumPart(d, o));
      } finally {
        this.gateWin = null;
      }
    }
    if (this.style.id === 'lofi' && this.cfg.vinyl)
      for (let i = 0; i < 4; i++) if (Math.random() < 0.5) this.tick(T(Math.random() * beats), 0.05 + Math.random() * 0.11);
    this.feelBar++;
    this.barNo++;
  };
  // One whole bar of a drill loop (Open and pathway landings, the style demo) played exactly as a lead sheet bar.
  // info: { t0, spb, chord, next, swing, walking, countIn }. No held "sustain" chord on landing bars: the band
  // comps, accents the phrase top and lets the drums answer the comping the same way it does under a song.
  P.loopBar = function (info) {
    if (info.countIn) return this.songBar({ countIn: true, t0: info.t0, spb: info.spb, beats: 4 });
    const i = Object.assign({}, info, { beats: 4, segs: [{ b: 0, d: 4, chord: info.chord }], sustain: false });
    delete i.barIn;
    delete i.chordBarsLeft;
    delete i.brush;
    this.songBar(i);
  };
  // The tonic of a song in its played key: 6/9 for major keys, m6 for minor. Without a key, the first chord's root.
  function tonicChord(song, transpose, firstChord) {
    const S = CT.songs,
      ki = song.key ? S.keyInfo(song.key) : null;
    let pc, minor;
    if (ki) {
      pc = mod(ki.pc + (transpose || 0), 12);
      minor = ki.minor;
    } else if (firstChord && firstChord.root != null) {
      pc = firstChord.root;
      minor = firstChord.third === 3;
    } else return null;
    return S.parseChord(S.spellPC(pc, S.flatsFor(pc, minor)) + (minor ? '-6' : '69'));
  }
  // Last chord of the song: one rolled chord, a long bass note and a dark cymbal that swells into the
  // downbeat and then washes out over `ring` seconds. Every sound decays on its own (no looped samples).
  // info: { t0, spb, chord (band chord), ring }
  P.songEnd = function (info) {
    if (this.style.stage) return this.stageEnd(info);
    const c = this.ctx,
      t = info.t0,
      spb = info.spb,
      ring = info.ring,
      ch = info.chord;
    if (!this.master || !ch) return;
    const o = this.opts || this.readOpts(),
      id = this.style.id,
      soft = !!this.br || id === 'bossa';
    if (o.drums && !this.style.noDrums && !this.kitEnd(t)) {
      // mallet-style swell over the last beat or two, bandpass rising so it opens into the hit
      const s0 = Math.max(t - Math.min(2 * spb, 1.3), c.currentTime + 0.02),
        sw = t - s0;
      if (sw > 0.3) {
        const n = this.noiseSrc(s0, sw + 0.05),
          bp = c.createBiquadFilter(),
          g = c.createGain();
        bp.type = 'bandpass';
        bp.Q.value = 0.7;
        bp.frequency.setValueAtTime(1400, s0);
        bp.frequency.exponentialRampToValueAtTime(3200, t);
        g.gain.setValueAtTime(0.0001, s0);
        g.gain.exponentialRampToValueAtTime(soft ? 0.016 : 0.022, t - 0.01);
        g.gain.linearRampToValueAtTime(0.0001, t + 0.03);
        n.connect(bp);
        bp.connect(g);
        g.connect(this.drums);
      }
      if (this.style.jazz || id === 'bossa') this.jazzKick(t, 0.55);
      else this.kick(t, 0.7);
      this.ride(t, 0.85, soft);
      // the cymbal left ringing: dark filtered noise with a slow exponential tail
      const len = ring + 0.2,
        n = c.createBufferSource(),
        hp = c.createBiquadFilter(),
        lp = c.createBiquadFilter(),
        g = c.createGain();
      hp.type = 'highpass';
      hp.frequency.value = 1100;
      lp.type = 'lowpass';
      lp.Q.value = 0.4;
      lp.frequency.setValueAtTime(soft ? 4200 : 5600, t);
      lp.frequency.exponentialRampToValueAtTime(2400, t + ring);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(soft ? 0.02 : 0.028, t + 0.02);
      g.gain.setTargetAtTime(0.0001, t + 0.05, ring * 0.32);
      if (!this.longNoise || this.longNoise.duration < len || this.longNoise.sampleRate !== c.sampleRate) {
        const b = c.createBuffer(1, Math.ceil(c.sampleRate * Math.max(8, len)), c.sampleRate),
          d = b.getChannelData(0);
        for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
        this.longNoise = b;
      }
      n.buffer = this.longNoise;
      n.start(t, 0, len);
      n.connect(hp);
      hp.connect(lp);
      lp.connect(g);
      g.connect(this.drums);
      if (this.roomIn) {
        const s = c.createGain();
        s.gain.value = 1.5;
        g.connect(s);
        s.connect(this.roomIn);
      }
    }
    if (o.bass) {
      const b = asBass(ch);
      const m = 28 + mod(b.root - 4, 12);
      if (this.style.jazz) this.upright(t, m, ring * 0.6, 0.8, { rel: 0.4 });
      else this.roundBass(t, m, ring, 0.8, ring * 0.9, 0.6);
    }
    if (o.comp !== 'none') {
      this.compCell = null;
      this.chordHit(t + 0.01, ch, ring, 0.55, { roll: 0.035, att: 0.02, rolled: true });
    }
  };
  CT.bandChord = bandChord;
  CT.tonicChord = tonicChord;
})();
