// Bass parts: walking and two-feel jazz, and one line per style for the rest.
(function () {
  const { mod, clamp, pick, chance, gauss } = CT.util;
  const { swingFrac, sw8, sevOf, s16b } = CT;

  Object.assign(CT.Band.prototype, {
    bassPart(info, feel) {
      const id = this.style.id,
        spb = info.spb;
      if (id === 'jazz') {
        const Tof = d => b => d.t0 + b * d.spb;
        if (feel === 'double') {
          const a = Object.assign({}, info, { spb: spb / 2, chordBarsLeft: 2 }),
            b = Object.assign({}, info, { spb: spb / 2, t0: info.t0 + 2 * spb, barIn: 1 });
          this.walkBass(a, Tof(a), swingFrac(info.swing, a.spb));
          this.walkBass(b, Tof(b), swingFrac(info.swing, b.spb));
        } else {
          const off = swingFrac(info.swing, spb);
          if (feel === 'four' && this.walkNow) this.walkBass(info, Tof(info), off);
          else this.twoFeel(info, Tof(info), off);
        }
        return;
      }
      if (feel === 'half') return this.halfBass(info);
      this.inFeel(info, feel, d => this.styleBass(d));
    },

    styleBass(d) {
      const id = this.style.id,
        spb = d.spb,
        T = b => d.t0 + b * spb,
        ch = d.chord,
        rootM = 36 + mod(ch.root, 12),
        off = swingFrac(d.swing, spb);
      if (id === 'lofi') {
        const lag = 0.018;
        this.bassNote(T(0) + lag, rootM, spb * 1.9, 0.85, 'lofi');
        if (chance(0.55)) this.bassNote(T(2 + off) + lag, chance(0.5) ? rootM + ch.fifth : rootM + 12, spb * 1.2, 0.7, 'lofi');
      } else if (id === 'bossa') {
        this.bossaBass(d, b => T(sw8(b, off)));
      } else if (id === 'rock') {
        this.rockBass(d, off);
      } else if (id === 'rnb') {
        this.bassNote(T(0), rootM, spb * 2.9, 0.95, 'rnb');
        if (chance(0.45)) this.bassNote(T(3), rootM + (chance(0.5) ? 12 : ch.fifth), spb * 0.9, 0.7, 'rnb');
      } else {
        const s16 = n => T(s16b(n, d.swing, spb));
        // locked to the kick, with the same note choices for the whole phrase
        const F = this.fk || this.funkSetup(),
          iv = { R: 0, 8: 12, 5: ch.fifth };
        F.kicks.forEach((n, i) => this.bassNote(s16(n), rootM + iv[F.bassNotes[i] || 'R'], spb * 0.2, 0.9, 'funk'));
        if (F.pickup) this.bassNote(s16(15), rootM + 10 > 50 ? rootM : rootM + 10, spb * 0.16, 0.6, 'funk');
      }
    },

    halfBass(info) {
      // one long root per bar with a pickup now and then, under the stretched groove
      const id = this.style.id,
        spb = info.spb,
        T = b => info.t0 + b * spb,
        ch = info.chord,
        rootM = 36 + mod(ch.root, 12),
        lag = id === 'lofi' ? 0.018 : 0;
      this.bassNote(T(0) + lag, rootM, spb * (id === 'funk' ? 1.2 : 2.8), 0.9, id);
      if (chance(0.5))
        this.bassNote(T(3 + swingFrac(info.swing, spb)) + lag, chance(0.5) ? rootM + ch.fifth : rootM + 12, spb * 0.45, 0.6, id);
    },

    bassAt(b, T) {
      return T(b) - 0.004 + this.drift('bass', 0.002) + gauss() * 0.0015;
    },

    // bassist sits slightly on top
    walkBass(info, T, off) {
      const spb = info.spb,
        ch = info.chord,
        nx = info.next || ch,
        R = ch.root;
      const LO = 31,
        HI = 53;
      const near = (pc, ref) => {
        let m = ref - 6 + mod(pc - (ref - 6), 12);
        while (m < LO) m += 12;
        while (m > HI) m -= 12;
        return m;
      };
      const prev = this.bassPrev == null ? 40 : this.bassPrev;
      const newChord = info.barIn === 0,
        nextNew = (info.chordBarsLeft || 1) <= 1;
      let n1 = this.bassPlanned;
      if (n1 == null || ((newChord || this.isPhraseTop(T(0))) && mod(n1, 12) !== mod(R, 12))) n1 = near(R, prev);
      const th = R + ch.third,
        fi = R + ch.fifth,
        se = R + sevOf(ch.q),
        two = R + 2,
        six = R + 9;
      const shapes = [
        [th, fi],
        [two, th],
        [fi, se],
        [se, fi],
        [fi, th],
        [th, two],
        [se, six]
      ];
      const s2 = pick(shapes);
      const n2 = near(s2[0], n1),
        n3 = near(s2[1], n2);
      const tgtPC = nextNew ? nx.root : pick([th, fi, R + 12]);
      const tgt = near(tgtPC, n3);
      const appr = [tgt - 1, tgt + 1, tgt + 1, tgt - 1, tgt + 7 > HI ? tgt - 5 : tgt + 7, tgt + 2].filter(
        m => m >= LO - 2 && m <= HI + 2 && m !== n3
      );
      const n4 = pick(appr);
      const line = [n1, n2, n3, n4];
      const rake = chance(0.15) ? (chance(0.5) ? 2 : 3) : -1; // triplet pickup into beat 3 or 4
      line.forEach((m, i) => {
        const v = clamp((i === 0 ? 0.86 : 0.8) * (1 + gauss() * 0.06), 0.5, 1);
        const d = rake === i + 1 ? 0.55 : chance(0.15) ? 0.65 : 0.85;
        this.bassNote(this.bassAt(i, T), m, spb * d, v, 'jazz');
      });
      if (rake > 0) this.bassNote(this.bassAt(rake - 1 / 3, T), chance(0.5) ? line[rake] : line[rake - 1], spb * 0.28, 0.42, 'jazz');
      this.bassPrev = n4;
      this.bassPlanned = tgt;
    },

    twoFeel(info, T, off) {
      const spb = info.spb,
        ch = info.chord,
        nx = info.next || ch,
        R = ch.root;
      const LO = 31,
        HI = 53;
      const near = (pc, ref) => {
        let m = ref - 6 + mod(pc - (ref - 6), 12);
        while (m < LO) m += 12;
        while (m > HI) m -= 12;
        return m;
      };
      const prev = this.bassPrev == null ? 40 : this.bassPrev;
      const nextNew = (info.chordBarsLeft || 1) <= 1;
      const n1 = info.barIn === 0 || this.bassPlanned == null || this.isPhraseTop(T(0)) ? near(R, prev) : this.bassPlanned;
      const nextRoot = near(nx.root, n1);
      const n3 =
        nextNew && chance(0.5)
          ? pick([nextRoot - 1, nextRoot + 1, nextRoot + 7 > HI ? nextRoot - 5 : nextRoot + 7])
          : near(R + ch.fifth, n1);
      const pick2 = chance(0.3),
        pick4 = chance(0.25);
      this.bassNote(this.bassAt(0, T), n1, spb * (pick2 ? 1 + off - 0.1 : 1.9), 0.88, 'jazz');
      if (pick2) this.bassNote(this.bassAt(1 + off, T), chance(0.5) ? n3 : n1, spb * (1 - off) * 0.9, 0.5, 'jazz');
      this.bassNote(this.bassAt(2, T), n3, spb * (pick4 ? 1 + off - 0.1 : 1.9), 0.82, 'jazz');
      if (pick4)
        this.bassNote(this.bassAt(3 + off, T), nextNew ? pick([nextRoot - 1, nextRoot + 1]) : n3, spb * (1 - off) * 0.9, 0.5, 'jazz');
      this.bassPrev = n3;
      this.bassPlanned = nextNew ? null : near(pick([R + ch.third, R + ch.fifth, R]), n3);
    }
  });
})();
