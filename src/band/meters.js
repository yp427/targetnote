// Time signatures for playback (Yash, 2026-12-14): the band pop-up can play drills and lead sheets in 2/4,
// 3/4, 4/4, 5/4, 5/8, 6/8, 7/8 or 12/8 without editing the song. Drills share one setting ('auto' is 4/4).
// Lead sheets play in the time signature written on the chart; a different choice is saved on that song only
// (song.meter), so it never carries over to other songs.
// Tempo always counts quarter notes, so an eighth in 6/8 lasts half a beat at the set bpm.
// 4/4 goes through each style's own groove. Every other meter uses the groove below: the style's own kit
// sounds, kick and snare placed by the meter's groups, the bass and comping on the group starts.
(function () {
  const { mod, pick, chance } = CT.util;
  // n pulses of 1/unit; groups = pulses per felt beat; K and S = kick and snare (backbeat) pulses
  const METERS = {
    '2/4': { n: 2, unit: 4, groups: [2], K: [0], S: [1] },
    '3/4': { n: 3, unit: 4, groups: [3], K: [0], S: [2] },
    '4/4': { n: 4, unit: 4, groups: [2, 2], K: [0, 2], S: [1, 3] },
    '5/4': { n: 5, unit: 4, groups: [3, 2], K: [0, 3], S: [2, 4] },
    '5/8': { n: 5, unit: 8, groups: [3, 2], K: [0], S: [3] },
    '6/8': { n: 6, unit: 8, groups: [3, 3], K: [0], S: [3] },
    '7/8': { n: 7, unit: 8, groups: [2, 2, 3], K: [0, 4], S: [2] },
    '12/8': { n: 12, unit: 8, groups: [3, 3, 3, 3], K: [0, 6], S: [3, 9] }
  };
  const IDS = Object.keys(METERS); // offered in the pop-up
  // written on some charts, played when a song asks for them
  Object.assign(METERS, {
    '6/4': { n: 6, unit: 4, groups: [3, 3], K: [0, 3], S: [2, 5] },
    '7/4': { n: 7, unit: 4, groups: [4, 3], K: [0, 4], S: [2, 6] },
    '3/2': { n: 6, unit: 4, groups: [2, 2, 2], K: [0], S: [2, 4] },
    '9/8': { n: 9, unit: 8, groups: [3, 3, 3], K: [0], S: [6] }
  });
  Object.keys(METERS).forEach(id => {
    const M = METERS[id];
    M.id = id;
    M.q = 4 / M.unit;
    M.beats = M.n * M.q;
    let p = 0;
    M.starts = M.groups.map(g => {
      const s = p;
      p += g;
      return s;
    });
    // where the staff draws a beat slash, in quarter beats: every quarter, or every group in eighth meters
    M.slashes = M.unit === 4 ? Array.from({ length: M.n }, (_, i) => i) : M.starts.map(s => s * M.q);
  });
  // a bar of four in twelve triplets, for the styles with a triplet feel (Sunday Gospel, Slow Blues) on a 4/4 chart: the
  // tempo still counts the four beats
  const TRIPLETS = Object.assign({}, METERS['12/8'], { q: 1 / 3, beats: 4, slashes: [0, 1, 2, 3], triplets: true });
  // a song's own meter by lead sheet time signature code (2/2 is a bar of four quarters)
  const NATIVE = {
    22: '4/4',
    32: '3/2',
    24: '2/4',
    34: '3/4',
    44: '4/4',
    54: '5/4',
    64: '6/4',
    74: '7/4',
    58: '5/8',
    68: '6/8',
    78: '7/8',
    98: '9/8',
    12: '12/8'
  };
  const setting = () => {
    const s = CT.settings ? CT.settings() : {};
    return METERS[s.meter] ? s.meter : 'auto';
  };
  // Jazz Waltz (oddMeters) plays odd meters only. Any other saved choice counts as 'auto' there and stays saved for
  // the other styles. noMeters: what a style leaves out.
  const fits = (id, style) => {
    const S = CT.STYLES[style] || {};
    return (!S.oddMeters || METERS[id].n % 2 === 1) && !(S.noMeters || []).includes(id);
  };
  const metersOf = style => IDS.filter(id => fits(id, style)); // the ones the pop-up offers
  const chosen = (choice, style) => (METERS[choice] && fits(choice, style) ? choice : 'auto');
  // the meter to play. Drills (no ts): the playback setting, 4/4 on 'auto'. Songs: the time signature on the
  // chart (ts), unless this song has its own playback choice.
  // A style with a meter of its own (Jazz Waltz) plays in it unless one was chosen.
  // One with a triplet feel plays four beats of triplets where the bar has four beats, unless 4/4 was chosen.
  function meterFor(ts, choice, style) {
    const S = CT.STYLES[style] || {},
      written = S.meter || (ts == null ? '4/4' : NATIVE[ts] || '4/4'),
      m = chosen(ts == null ? setting() : choice, style),
      id = METERS[m] ? m : written;
    if (S.triplets && written === '4/4' && (m === 'auto' || m === '12/8')) return TRIPLETS;
    return METERS[id];
  }
  // a lead sheet bar of `beats` quarter beats played as one bar of meter M: chord changes keep their place
  // in the bar, moved to the nearest beat (or group start in eighth meters)
  function remapSegs(segs, beats, M) {
    const grid = M.unit === 4 ? Array.from({ length: M.n }, (_, i) => i) : M.starts.map(s => s * M.q);
    const snap = x => grid.reduce((a, g) => (Math.abs(g - x) < Math.abs(a - x) ? g : a), 0);
    const out = [];
    segs.forEach(s => {
      const b = snap((s.b * M.beats) / (beats || 4));
      if (out.length && out[out.length - 1].b === b) out[out.length - 1] = Object.assign({}, s, { b });
      else out.push(Object.assign({}, s, { b }));
    });
    out.forEach((s, k) => {
      s.d = (k + 1 < out.length ? out[k + 1].b : M.beats) - s.b;
    });
    return out;
  }

  const P = CT.Band.prototype;
  const songBar = P.songBar,
    loopBar = P.loopBar;
  P.songBar = function (info) {
    const M = info.meter;
    if (!M || M.id === '4/4') return songBar.call(this, info);
    if (this.style.jazz && !info.countIn) return this.jazzBar(info);
    if (this.style.stage && !info.countIn) return this.stageBar(info);
    return this.meterBar(info);
  };
  P.loopBar = function (info) {
    const M = info.meter;
    if (!M || M.id === '4/4') return loopBar.call(this, info);
    this.songBar(Object.assign({}, info, { segs: info.countIn ? [] : [{ b: 0, d: M.beats, chord: info.chord }] }));
  };

  // info: { t0, spb (quarter), meter, segs [{b, d, chord}] in quarter beats, next, swing, countIn }
  P.meterBar = function (info) {
    const M = info.meter,
      spb = info.spb,
      p = spb * M.q,
      Tp = i => info.t0 + i * p,
      len = Math.min(M.beats, info.beats || M.beats) * spb;
    if (info.countIn) {
      this.barNo = 0;
      this.feelBar = 0;
      this.drumBar = 0;
      if (M.unit === 4) for (let i = 0; i < M.n; i++) this.click(Tp(i), i === 0);
      else M.starts.forEach((s, k) => this.click(Tp(s), k === 0));
      return;
    }
    const o = (this.opts = this.readOpts());
    this.applyMix();
    this.markPhrase(info.t0, len);
    this.guests(info);
    const segs = info.segs || [];
    const sw = M.unit === 4 ? info.swing || 0 : 0,
      off = CT.swingFrac(sw, spb);
    // eighth positions in quarter beats; in quarter meters the upbeat takes the shuffle
    const T = b => info.t0 + CT.sw8(b, off) * spb;
    this.compCell = null;
    const nextOf = k => {
      for (let j = k + 1; j < segs.length; j++) if (segs[j].chord) return segs[j].chord;
      return info.next || (segs[k] && segs[k].chord);
    };
    segs.forEach((s, k) => {
      if (!s.chord) return;
      const si = Object.assign({}, info, { t0: T(s.b), chord: s.chord, next: nextOf(k), b0: s.b, d: s.d, sliceIdx: k, swing: sw });
      this.gateWin = [info.t0 + s.b * spb - 0.3 * spb, info.t0 + (s.b + s.d) * spb - 0.01, spb * 0.15];
      try {
        if (o.comp !== 'none') this.meterComp(si, M, T, off);
        if (o.bass) this.meterBass(si, M, T);
      } finally {
        this.gateWin = null;
      }
    });
    if (o.drums) {
      this.gateWin = [info.t0 - 0.3 * spb, info.t0 + len - 0.01, spb * 0.3];
      try {
        this.meterDrums(info, M, T, o.cymbal);
      } finally {
        this.gateWin = null;
      }
      this.drumBar++;
    }
    if (this.vinylOn()) for (let i = 0; i < 4; i++) if (chance(0.5)) this.tick(info.t0 + Math.random() * len, 0.05 + Math.random() * 0.11);
    if (!this.style.jazz && !this.style.stage) this.flushGuitars();
    this.feelBar++;
    this.barNo++;
  };

  P.meterDrums = function (info, M, T, cy) {
    const id = this.style.id,
      q = M.q,
      human = () => (Math.random() - 0.5) * 0.008;
    const end = this.drumBar % 4 === 3,
      top = this.isPhraseTop(info.t0),
      jazz = !!this.style.jazz;
    const br = jazz ? this.br : false;
    const lag = id === 'lofi' ? 0.018 : 0;
    // time: eighths (quarter meters) or every pulse (eighth meters), louder on the group starts
    const steps = M.unit === 4 ? M.n * 2 : M.n,
      at = i => (M.unit === 4 ? i / 2 : i * q);
    const groupStart = b => M.starts.some(s => Math.abs(s * q - b) < 1e-6);
    const keep = jazz ? null : cy === 'auto' || cy === 'brushes' || (cy == null && this.style.stage) ? 'hat' : cy;
    if (jazz && cy !== 'hat24') M.starts.forEach((s, k) => this.stir(T(s * q), ((M.starts[k + 1] || M.n) - s) * q * info.spb));
    for (let i = 0; i < steps; i++) {
      const b = at(i),
        t = T(b) + lag + human(),
        strong = groupStart(b),
        onBeat = Math.abs(b - Math.round(b)) < 1e-6;
      const v = strong ? 1 : onBeat ? 0.8 : 0.62;
      if (jazz) {
        // ride on every beat with the skip note before the backbeats; eighth meters ride the pulse
        if (cy === 'hat24') continue;
        const skip = M.unit === 4 ? !onBeat && M.S.some(s => Math.abs(s - Math.ceil(b)) < 1e-6) && chance(0.9) : true;
        if (onBeat || skip) this.ride(t, (onBeat ? 0.62 : 0.4) * (strong ? 1.05 : 1), br);
      } else if (keep === 'hat') this.hat(t, 0.4 * v, false, false);
      else if (keep === 'ride') {
        if (onBeat || M.unit === 8) this.ride(t, 0.46 * v);
      }
    }
    const sn = (b, v) => {
      const t = T(b) + lag + human();
      if (jazz || (id === 'bossa' && cy !== 'none')) return this.hat(t, v, false, true);
      if (id === 'bossa') return this.xstick(t, v * 0.7);
      if (id === 'rnb') return this.snap(t + 0.012, v * 0.7);
      this.snare(t, v);
    };
    const kk = (b, v) => {
      const t = T(b) + human();
      if (jazz || id === 'bossa') this.jazzKick(t, v * (jazz ? 0.3 : 0.45));
      else this.kick(t, v);
    };
    M.K.forEach((pp, k) => {
      if (!jazz || (k === 0 && (top || chance(0.4)))) kk(pp * q, (k === 0 ? 0.85 : 0.72) * (top && k === 0 ? 1.08 : 1));
    });
    M.S.forEach((pp, k) => sn(pp * q, jazz ? 0.5 : id === 'funk' || id === 'rock' ? 0.78 : 0.62));
    if (jazz && cy === 'hat24') M.S.forEach(pp => this.hat(T(pp * q), 0.8, false, true));
    if (id === 'bossa')
      M.starts.forEach((s, k) => {
        if (k) this.xstick(T(s * q) + 0.004 + human(), 0.42);
      });
    // the last bar of each 4-bar phrase leads into the next 1 with a light pickup
    if (end && chance(0.45) && !jazz && id !== 'bossa') {
      const lastP = (M.n - 1) * q;
      this.snare(T(lastP) + human(), 0.5, false);
      if (M.unit === 4) this.snare(T(lastP + 0.5) + human(), 0.4, false);
    }
    if (jazz && end && chance(0.4)) this.snare(T((M.n - 1) * q) + human(), 0.34, false);
  };

  P.meterBass = function (si, M, T) {
    const id = this.style.id,
      spb = si.spb,
      ch = si.chord,
      nx = si.next || ch,
      q = M.q;
    const R = 33 + mod(ch.root - 33, 12),
      fifth = R + ch.fifth > 50 ? R + ch.fifth - 12 : R + ch.fifth,
      third = R + (ch.third || 4);
    const nextR = 33 + mod(nx.root - 33, 12),
      step = nextR > R ? nextR - 1 : nextR + 1,
      change = nx.root !== ch.root;
    const from = si.b0,
      to = si.b0 + si.d;
    const notes = []; // {b, m, d, v}
    if (this.style.jazz && M.unit === 4) {
      // walking quarters: root, chord tones, and a chromatic step into the next chord on the last beat
      const n = Math.round(si.d);
      for (let k = 0; k < n; k++) {
        let m = k === 0 ? R : k === n - 1 && change ? step : pick([third, fifth, R + 12 > 55 ? R : R + 12, fifth]);
        notes.push({ b: from + k, m, d: 0.92, v: k === 0 ? 0.85 : 0.72 });
      }
    } else {
      // the root on the chord's first beat, then the fifth or root on each group start; a step into a change
      const starts = M.starts.map(s => s * q).filter(b => b >= from - 1e-6 && b < to - 1e-6);
      if (!starts.length || starts[0] > from + 1e-6) starts.unshift(from);
      const rock = id === 'rock' || id === 'funk';
      starts.forEach((b, k) => {
        const nb = k + 1 < starts.length ? starts[k + 1] : to,
          last = k === starts.length - 1;
        const m = k === 0 ? R : k % 2 ? fifth : R;
        if (rock && M.unit === 4) {
          // straight quarters (eighths in the rock style) through the group
          for (let x = b; x < nb - 1e-6; x += id === 'rock' ? 0.5 : 1)
            notes.push({
              b: x,
              m: last && change && x + (id === 'rock' ? 0.5 : 1) >= nb - 1e-6 && x > b ? step : m,
              d: id === 'rock' ? 0.42 : 0.85,
              v: x === b ? 0.82 : 0.62
            });
        } else {
          notes.push({ b, m, d: (nb - b) * 0.9, v: k === 0 ? 0.85 : 0.7 });
          if (last && change && nb - b >= 1 && chance(0.6)) {
            notes[notes.length - 1].d = (nb - b - q) * 0.9;
            notes.push({ b: nb - q, m: step, d: q * 0.85, v: 0.55 });
          }
        }
      });
    }
    notes.forEach(x => this.bassNote(T(x.b) + (id === 'lofi' ? 0.018 : 0), x.m, x.d * spb, x.v, id));
  };

  // comping: one chord a group start (or one held chord), with a rest bar now and then for space
  P.meterComp = function (si, M, T, off) {
    const id = this.style.id,
      spb = si.spb,
      q = M.q,
      from = si.b0,
      to = si.b0 + si.d;
    // Arpeggios option: the chord broken up in eighths (quarter meters) or on every pulse (eighth meters)
    if (CT.ARP_STYLES.indexOf(id) >= 0 && this.arpPick(si)) return this.arpMeter(si, M);
    const starts = M.starts.map(s => s * q).filter(b => b >= from - 1e-6 && b < to - 1e-6);
    if (!starts.length || starts[0] > from + 1e-6) starts.unshift(from);
    const W = { rnb: [4, 1, 1], lofi: [3, 2, 1], bossa: [2, 2, 2], funk: [1, 3, 1], rock: [3, 3, 0.5] }[id] || [2, 2, 1];
    let r = Math.random() * (W[0] + W[1] + W[2]),
      kind = r < W[0] ? 'hold' : r < W[0] + W[1] ? 'groups' : 'stab';
    if (this.cfg.variety === 0) kind = (this.barNo || 0) % 2 ? 'groups' : 'hold';
    const rel = b => b - from,
      cell = [];
    if (kind === 'hold') cell.push({ b: 0, d: Math.max(0.3, si.d - 0.15), att: id === 'rnb' ? 0.06 : 0.02 });
    else if (kind === 'groups')
      starts.forEach((b, k) => {
        const nb = k + 1 < starts.length ? starts[k + 1] : to;
        cell.push({ b: rel(b), d: Math.max(0.25, (nb - b) * 0.85), v: k ? 0.9 : 1 });
      });
    else {
      // short chords: the first group start, then the upbeat before a later group (quarter meters only)
      cell.push({ b: 0, d: 0.3 });
      if (M.unit === 4 && starts.length > 1) cell.push({ b: rel(starts[1]) - 1 + off, d: 0.3, v: 1.05 });
      else if (starts.length > 1) cell.push({ b: rel(starts[starts.length - 1]), d: 0.3, v: 1.05 });
    }
    // the hits are placed by comp() at t0 + b * spb, so pass the slice start without its own swing shift
    const base = Object.assign({}, si, { t0: si.t0 - (T(from) - (T(0) + from * spb)) });
    const lag = id === 'lofi' ? 0.018 : this.style.jazz ? 0.014 : 0.006;
    return this.comp(base, [], lag, 0.35, { roll: kind === 'hold' ? 0.02 : 0.006, jit: 0.006, cell });
  };

  Object.assign(CT, { METERS, TRIPLETS, metersOf, meterChosen: chosen, meterFor, meterSetting: setting, remapSegs });
})();
