// The recorded drum kits of the Contemporary styles, at the levels Yash approved in the clips (2026-12-28 and 29).
// A style names its kit 'stage' and describes it in `drumSet`: { base, hats, snare: { rate, soft, db }, kickDb, ... }.
// base: bk an old, dry kit, sk a studio kit, jk the jazz kit played hard. hats: kk dark, nb bright.
(function () {
  const P = CT.Band.prototype;
  // how loud a full stroke of each piece is (dB) and how many dB it loses for ten times softer
  const LEVEL = {
    kick: [-17, 22],
    snare: [-17.5, 24],
    rim: [-17.5, 24],
    stick: [-27, 16],
    hat: [-28, 17],
    loose: [-27, 17],
    open: [-26, 15],
    foot: [-34, 14],
    ride: [-30.5, 17],
    crash: [-23, 14],
    tom2: [-18.5, 20],
    tamb: [-33, 14]
  };
  // the loudness of a full stroke in each recording, on the scale it was recorded at
  const TOP = {
    bk_kick: -17.5,
    bk_snare: -25.5,
    bk_rim: -26.8,
    bk_stick: -26.1,
    sk_kick: -14.8,
    sk_snare: -21.2,
    sk_ride: -34.5,
    sk_crash: -32.7,
    sk_tom2: -16.4,
    jk_kick: -16.5,
    jk_snare: -20.9,
    jk_ride: -37.5,
    kk_hat: -37,
    kk_open: -32.6,
    kk_foot: -29.3,
    nb_hat: -34.6,
    nb_loose: -34,
    nb_open: -31.3,
    nb_foot: -26.7,
    px_tamb: -35.7
  };
  const FILES = { bk: 'drum-old', sk: 'drum-studio', jk: 'drum-blues', kk: 'drum-dark', nb: 'drum-bright' };

  Object.assign(P, {
    // One hit of `inst` with strength v. full: [dB of a full stroke in the mix, dB lost per ten times softer].
    // o: { soft (a gentler recording at the same level, dB), db (louder), rate, pan }
    kitHit(t, inst, v, full, top, o) {
      o = o || {};
      const rel = full[1] * Math.log10(Math.max(v, 0.05) / 0.89),
        want = top + rel - (o.soft || 0);
      return this.drumHit(t, inst, want, {
        rate: o.rate,
        pan: o.pan,
        extra: o.extra,
        gain: Math.pow(10, (full[0] + rel + (o.db || 0) - want) / 20)
      });
    },
    strike(t, inst, v, o) {
      return this.kitHit(t, inst, v, LEVEL[inst.split('_')[1]], TOP[inst], o);
    },
    // the hats closing stop an open one
    shutHat(t) {
      if (this.openHat) this.openHat.g.gain.setTargetAtTime(0, t, 0.018);
      this.openHat = null;
    }
  });
  const set = band => band.style.drumSet;

  CT.addKit('stage', {
    files(o, id) {
      const S = CT.STYLES[id].drumSet;
      return [FILES[S.base], FILES[S.hats]]
        .concat(
          S.crack ? 'drum-crack' : [],
          S.base === 'bk' && /ride|auto/.test(o.cymbal) ? 'drum-studio' : [],
          o.cymbal === 'brushes' ? 'drum-brushes' : []
        )
        .filter(Boolean);
    },
    level: band => band.style.drumSet.out,
    stirDb: () => -39,
    calls: {
      kick(t, v) {
        return this.strike(t, set(this).base + '_kick', v, { db: set(this).kickDb });
      },
      snare(t, v) {
        const S = set(this);
        if (this.br) return this.drumHit(t, 'btap', CT.loudness(v, 0.7, -27, 17));
        return this.strike(t, S.crack && v > 0.6 ? 'bk_rim' : S.base + '_snare', v, Object.assign({ soft: 4, db: -2.5 }, S.snare));
      },
      hat(t, v, open, pedal) {
        const S = set(this),
          h = S.hats;
        if (!this.hasDrum(h + '_hat')) return false;
        this.shutHat(t);
        if (pedal) return this.strike(t, h + '_foot', v);
        if (open || (S.loose && v > S.loose)) return (this.openHat = this.strike(t, h + (open ? '_open' : '_loose'), v));
        return this.strike(t, h + '_hat', v);
      },
      ride(t, v) {
        const b = set(this).base;
        return this.strike(t, (b === 'bk' ? 'sk' : b) + '_ride', v);
      },
      crash(t, v) {
        const b = set(this).base;
        return b === 'sk'
          ? this.strike(t, 'sk_crash', v)
          : b === 'jk'
            ? this.strike(t, 'jk_ride', Math.min(1, v * 1.6))
            : this.hasDrum('bk_kick')
              ? null
              : false; // the old kit has no crash, and the synthesized one stays out
      },
      xstick(t, v) {
        return set(this).base === 'bk' && this.strike(t, 'bk_stick', v);
      },
      // Dreamy R&B's slow backbeat: a soft snare with a little wood in it
      snap(t, v) {
        const k = v / 0.55;
        return (
          this.strike(t, 'bk_snare', 0.62 * k, { rate: 0.93, soft: 5, db: -1.5 }) && this.strike(t + 0.003, 'bk_stick', 0.4 * k, { db: -5 })
        );
      },
      tamb(t, v) {
        return this.strike(t, 'px_tamb', v, { extra: set(this).out });
      },
      tom(t, v) {
        const b = set(this).base;
        return b === 'sk' ? this.strike(t, 'sk_tom2', v) : this.strike(t, b + '_snare', v, { soft: 4, db: -4 });
      }
    },
    end(t) {
      if (!this.hasDrum(set(this).base + '_kick')) return false;
      this.kick(t, 0.75);
      this.crash(t, 0.45);
      if (set(this).tamb && CT.extraOn(this.opts, 'tamb')) this.tamb(t, 0.6);
    }
  });
})();
