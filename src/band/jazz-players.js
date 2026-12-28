// The players on the recorded instruments: the pianist's and guitarists' touch, and how a written phrase is comped.
(function () {
  const { clamp, chance, gauss } = CT.util;
  const gs = () => gauss() * 0.7;
  const { pcsOf, scaleOf, pianoVoicing, archtopGrip } = CT;
  const mod = CT.util.mod;
  const up = (pc, from) => from + mod(pc - from, 12);
  const same = (a, b) => a === b || !!(a && b && a.root === b.root && a.q === b.q);

  Object.assign(CT.Band.prototype, {
    // each player has a place against the beat (ms) and wanders slowly around it. Seconds.
    lean(who, ms, sd) {
      const D = this.leans || (this.leans = {});
      D[who] = clamp((D[who] || 0) * 0.85 + gs() * (sd == null ? 1.6 : sd), -7, 7);
      return (ms + D[who] + gs() * 1.2) / 1000;
    },

    // One key: harder means a different recording (brighter), not just louder. The damper falls slowly, with the
    // small thud the key makes on the way up.
    pianoKey(t, m, dur, v, rel) {
      if (!CT.hasRecorded('piano')) return this.rhodes(t, m, dur, v * 0.45);
      const dest = this.rb.piano.inp;
      CT.playRecorded(this.ctx, 'piano', m, clamp(Math.round((v - 0.2) / 0.13 + gs() * 0.3), 0, 4), t, dur, 0.55 + 0.75 * v, dest, {
        rel: rel || 0.1,
        lp: 2300 + 2500 * v,
        dull: 450
      });
      if (dur < 1.6) CT.playRecorded(this.ctx, 'prel', m, 0, t + dur, 0.3, 0.02 + Math.random() * 0.012, dest);
    },

    // A chord the way two hands play it: the top note sings, the outer notes support, the inner ones are touched
    // lightly, and each extra note makes every note softer. Fingers never land together. o: { rel, spread }
    pianoChord(t, notes, dur, v, o) {
      o = o || {};
      notes = notes.slice().sort((a, b) => a - b);
      const n = notes.length,
        full = Math.pow(3 / Math.max(3, n), 0.45),
        sp = o.spread == null ? 0.003 + Math.random() * 0.007 : o.spread,
        left = Math.max(1, Math.floor(n / 2)),
        hand = gs() * 0.005;
      notes.forEach((m, i) => {
        const low = i > 0 && m - notes[i - 1] < 3 ? 0.88 : 1,
          role = i === n - 1 ? 1.06 : i === 0 ? 0.84 : 0.7,
          off = o.spread > 0.011 ? i * sp * (0.7 + Math.random() * 0.6) : (i < left ? hand : 0) + Math.random() * sp * 1.6;
        this.pianoKey(t + off, m, dur * (1 + gs() * 0.05), v * full * role * low * (1 + gs() * 0.07), o.rel);
      });
    },

    // Archtop chord with one left hand: the last chord stops when the fingers leave it, a moment before this grip
    // lands, so only the room lingers (Yash, 2026-12-28). o: { sp, rel }
    archtopChord(t, notes, dur, v, o) {
      o = o || {};
      const lift = t - 0.05 - Math.random() * 0.025;
      (this.grip || []).forEach(n => {
        if (n.stop <= lift || n.t >= lift) return;
        n.g.gain.cancelScheduledValues(lift);
        n.g.gain.setTargetAtTime(0, lift, 0.011);
        n.src.stop(lift + 0.12);
      });
      this.grip = [];
      let x = t;
      notes.forEach((m, i) => {
        const e = clamp(v * (i === notes.length - 1 ? 1.1 : 0.86) * (1 + gs() * 0.06), 0.1, 1);
        // the softer takes only, eased in so the thumb is heard and the pick isn't
        const n = CT.playRecorded(
          this.ctx,
          'sge',
          m,
          e < 0.55 ? 0 : 1,
          x,
          t + dur - x + Math.random() * 0.006,
          0.2 + 0.45 * e,
          this.rb.g1.inp,
          {
            soft: 0.011,
            rel: o.rel || 0.011,
            cents: gs() * 1.5
          }
        );
        if (n) this.grip.push(n);
        x += (o.sp || 0.007) * (0.6 + Math.random() * 0.8);
      });
    },
    onArchtop() {
      return this.opts.comp === 'guitar' && !!this.rb.g1 && CT.hasRecorded('sge');
    },

    // chords asked for by the shared code: odd meters and a song's last chord
    jazzChord(t, chord, dur, vel, o) {
      const J = this.jazzState(),
        end = !!(o && o.rolled),
        v = end ? 0.52 : vel * 1.7;
      if (this.style.id === 'gypsy') return this.pompeEnd(t, chord, Math.min(dur, 2.2));
      if (this.onArchtop()) return this.archtopChord(t, archtopGrip(J, chord, false, 0), dur, v, end ? { sp: 0.024, rel: 0.25 } : null);
      this.pianoChord(
        t,
        pianoVoicing(J, chord, end ? 'd' : 'A', 0),
        end ? Math.min(dur, 4.6) : dur,
        v,
        end ? { spread: 0.035, rel: 0.6 } : null
      );
    },

    // Plays this bar's part of a written phrase. X is the bar (jazz.js); o: { lean, loose, roll, rel, arc(beat) }.
    // Returns the chords played, so the drums can answer them.
    compPhrase(X, ph, bpb, o) {
      const J = this.jazzState(),
        from = X.pos * bpb,
        gtr = this.onArchtop(),
        hits = [];
      ph.forEach(([pb, d, v, type, dir]) => {
        const b = pb - from;
        if (b < 0 || b >= X.beats - 1e-6 || (gtr && 'Llmxs'.includes(type))) return;
        const here = X.chordAt(b),
          next = X.chordAt(b + 0.55),
          c = !same(next, here) && (d > 0.6 || b % 1 > 0.4) ? next : here; // struck just before a change: the new chord
        if (!c) return;
        const a = o.arc ? o.arc(b) : 1,
          t = X.at(b) + this.lean('pno', o.lean == null ? 11 : o.lean, o.loose || 2),
          secs = Math.max(0.09, X.at(Math.min(b + d, X.lasts(b, c))) - X.at(b));
        dir = dir || 0;
        if (gtr) {
          const g = archtopGrip(J, c, v < 0.55 || 'gu'.includes(type), dir);
          this.archtopChord(t, g, Math.max(secs, 0.14), v * a * 0.86, { sp: v < 0.55 ? 0.012 : 0.007 });
        } else if ('Llm'.includes(type)) {
          if (type === 'm') J.lineAt = J.top;
          if (type === 'L')
            J.lineAt = pcsOf(c)
              .map(p => [up(p, 62), up(p, 62) + 12])
              .flat()
              .sort((x, y) => Math.abs(x - 70 - dir) - Math.abs(y - 70 - dir))[0];
          else {
            const sc = scaleOf(c).map(x => mod(c.root + x, 12));
            for (let k = Math.abs(dir); k > 0; k--)
              do J.lineAt += Math.sign(dir);
              while (!sc.includes(mod(J.lineAt, 12)));
          }
          if (type === 'm') J.top = J.lineAt;
          return this.pianoKey(t, J.lineAt, secs * 1.04, v * a * (1 + gs() * 0.06), o.rel);
        } else if (type === 'x') {
          const keep = J.top,
            n = pianoVoicing(J, c, 'q', 0).map(m => m + 1);
          J.top = keep;
          this.pianoChord(t, n, secs, v * a, { rel: 0.05 });
        } else
          this.pianoChord(t, pianoVoicing(J, c, type, dir), secs, v * a, {
            rel: o.rel,
            spread: o.roll && d > 1 && chance(o.roll) ? 0.016 + Math.random() * 0.014 : undefined
          });
        hits.push({ b, v });
      });
      return hits;
    },

    // Gypsy strum. ring: seconds the hand holds the chord down; when it lifts the strings die in about 30 ms.
    // o: { up, sp (s between strings), near }
    strumSteel(t, grip, ring, v, bus, o) {
      const l = o.up ? grip.slice().reverse() : grip;
      if (!CT.hasRecorded('steel')) return l.forEach(([, m]) => this.rhodes(t, m, ring, v * 0.3));
      let x = t - (o.up ? 0 : o.sp * 1.2);
      l.forEach(([st, m], i) => {
        const e = clamp(v * (o.up ? 1 - 0.1 * i : 0.86 + 0.06 * i) * (1 + gs() * 0.08), 0.1, 1);
        CT.playRecorded(
          this.ctx,
          'steel',
          m,
          e < 0.45 ? 0 : e < 0.78 ? 1 : 2,
          x,
          ring + Math.random() * 0.012,
          (0.35 + 0.75 * e) * 0.8,
          bus.inp,
          {
            str: st,
            near: o.near || 0,
            rel: 0.028 + Math.random() * 0.012,
            lp: 3500 + 6500 * e,
            dull: 380,
            cents: gs() * 3
          }
        );
        x += o.sp * (0.7 + Math.random() * 0.6);
      });
    },
    pompeEnd(t, chord, ring) {
      this.strumSteel(t, CT.gypsyGrip(chord), ring, 0.8, this.rb.g1, { sp: 0.016 });
      this.strumSteel(t + 0.009, CT.gypsyGrip(chord, true), ring, 0.66, this.rb.g2, { sp: 0.014 });
    }
  });
  CT.sameChord = same;
})();
