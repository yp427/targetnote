// Bass, electric piano and guitar sounds, and playing a whole chord on keys or guitar.
(function () {
  const { mod, clamp, chance } = CT.util;
  const { sevOf, TRIAD, hasNinth, voicing } = CT;

  Object.assign(CT.Band.prototype, {
    bassNote(t, midi, dur, v, style) {
      if (this.style.jazz) return this.upright(t, midi, dur, v);
      // round bass for every other style; ring = how long the note takes to fade, bright = pluck amount
      if (this.isPhraseTop(t, 0.03)) v = Math.min(1, v * 1.12); // the 1 of each 4-bar phrase is firm
      const P = {
        lofi: { ring: 0.9, bright: 0.6 },
        rnb: { ring: 1.2, bright: 0.4 },
        funk: { ring: 0.3, bright: 1.3 },
        bossa: { ring: 0.75, bright: 0.45 },
        rock: { ring: 0.45, bright: 0.8 }
      }[style] || { ring: 0.6, bright: 1 };
      this.roundBass(t, midi, dur, v, P.ring, P.bright);
    },

    roundBass(t, midi, dur, v, ring, bright) {
      // mostly sine with a quieter octave partial so it reads on small speakers without pushing the low end into distortion
      const c = this.ctx,
        f = 440 * Math.pow(2, (midi - 69) / 12),
        g = c.createGain(),
        lp = c.createBiquadFilter();
      lp.type = 'lowpass';
      lp.Q.value = 0.6;
      lp.frequency.setValueAtTime(260 + 520 * v * bright, t);
      lp.frequency.setTargetAtTime(240, t + 0.005, 0.06);
      const end = t + Math.max(0.12, dur * 0.85),
        pk = v * 0.5;
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(pk, t + 0.012);
      g.gain.setTargetAtTime(pk * 0.08, t + 0.02, ring * 0.45);
      g.gain.setTargetAtTime(0.0001, end, 0.03);
      const s = c.createOscillator();
      s.type = 'sine';
      s.frequency.value = f;
      const o2 = c.createOscillator(),
        g2 = c.createGain();
      o2.type = 'sine';
      o2.frequency.value = f * 2;
      g2.gain.value = 0.36;
      const tr = c.createOscillator(),
        tg = c.createGain();
      tr.type = 'triangle';
      tr.frequency.value = f;
      tg.gain.value = 0.3;
      s.connect(g);
      o2.connect(g2);
      g2.connect(g);
      tr.connect(tg);
      tg.connect(lp);
      lp.connect(g);
      g.connect(this.bass);
      const stop = end + 0.25;
      [s, o2, tr].forEach(o => {
        o.start(t);
        o.stop(stop);
      });
    },

    rhodes(t, midi, dur, vel, att, dest) {
      const c = this.ctx,
        f = 440 * Math.pow(2, (midi - 69) / 12),
        car = c.createOscillator(),
        mo = c.createOscillator(),
        mg = c.createGain(),
        vg = c.createGain();
      car.type = 'sine';
      car.frequency.value = f;
      mo.type = 'sine';
      mo.frequency.value = f;
      const br = this.cfg.brightness,
        idx = f * (0.6 + 1.1 * vel) * (0.4 + br);
      mg.gain.setValueAtTime(idx, t);
      mg.gain.exponentialRampToValueAtTime(Math.max(1, f * 0.12), t + 0.55);
      mo.connect(mg);
      mg.connect(car.frequency);
      // the damper lands at end: short notes are cut off quickly (staccato), held chords fade more gently
      const a = att || 0.009,
        end = t + Math.max(dur, 0.06),
        rel = dur < 0.3 ? 0.022 : dur < 0.8 ? 0.05 : 0.1;
      vg.gain.setValueAtTime(0.0001, t);
      vg.gain.linearRampToValueAtTime(vel * 0.2, t + a);
      vg.gain.setTargetAtTime(vel * 0.11, t + a, 0.3);
      if (end > t + a + 0.9) vg.gain.setTargetAtTime(vel * 0.03, t + a + 0.9, 1.3);
      vg.gain.setTargetAtTime(0.0001, end, rel);
      car.connect(vg);
      vg.connect(dest || this.keysIn);
      if (this.wobG) {
        this.wobG.connect(car.detune);
        this.wobG.connect(mo.detune);
      }
      // tine bark
      const ti = c.createOscillator(),
        tg = c.createGain();
      ti.type = 'sine';
      ti.frequency.value = Math.min(f * 7, 9000);
      tg.gain.setValueAtTime(vel * 0.02, t);
      tg.gain.exponentialRampToValueAtTime(0.0001, t + 0.09);
      ti.connect(tg);
      tg.connect(dest || this.keysIn);
      car.start(t);
      mo.start(t);
      ti.start(t);
      const stop = end + rel * 9;
      car.stop(stop);
      mo.stop(stop);
      ti.stop(t + 0.12);
    },

    chordHit(t, chord, dur, vel, o) {
      if (this.style.jazz) return this.jazzChord(t, chord, dur, vel, o);
      o = o || {};
      if (this.opts && this.opts.comp === 'guitar' && CT.gtrSamples && CT.gtrSamples())
        return this.strum(t, this.shellVoicing(chord, dur), dur, vel, o);
      const notes = voicing(chord, this.prevVoicing, this.cfg.variety === 0 ? this.form : null);
      this.prevVoicing = notes;
      // Yash (2026-12-14): rolling every chord sounds forced. Most hits land together (a few ms of human
      // spread, no bottom-up order); some roll lightly, a few roll the full amount, never two full rolls running.
      // Short stabs are nearly always together. o.rolled keeps a deliberate roll (the song's last chord).
      let roll = o.roll != null ? o.roll : 0.011,
        spread = 0.004;
      if (!o.rolled) {
        const r = Math.random(),
          stab = dur < 0.3;
        const kind = stab ? (r < 0.85 ? 'flat' : 'light') : r < 0.5 ? 'flat' : r < 0.8 || this.lastRoll === 'full' ? 'light' : 'full';
        if (kind === 'flat') {
          roll = 0;
          spread = 0.007;
        } else if (kind === 'light') roll *= 0.4;
        this.lastRoll = kind;
      }
      notes.forEach((m, i) =>
        this.rhodes(t + i * roll + (Math.random() - 0.5) * spread, m, dur, vel * (0.88 + Math.random() * 0.24), o.att)
      );
    },

    // (1-7-3 or 1-3-7), sometimes a 5th or 9th on top for longer chords, chosen for the smallest move.
    shellVoicing(chord, dur) {
      // triads (and add9) keep a plain 1-5-3 or 1-3-5 shell: no 6th or 7th the chart didn't write
      const R = chord.root,
        th = chord.third,
        sv = TRIAD[chord.q] ? chord.fifth : sevOf(chord.q),
        prev = this.prevShell;
      const forms = [
        [0, sv, th + 12],
        [0, th, sv]
      ];
      const cands = [];
      for (let r = 40; r <= 51; r++) {
        if (mod(r - R, 12)) continue;
        forms.forEach((f, fi) => {
          if (fi === 1 && r < 45) return;
          cands.push(f.map(x => r + x));
        });
      }
      let best = cands[0],
        bc = 1e9;
      cands.forEach(v => {
        let cost = Math.random() * 1.2 + Math.abs(v[0] - 44) * 0.3;
        if (prev) for (let i = 0; i < 3; i++) cost += Math.abs(v[i] - prev[i]) * (i ? 0.7 : 0.4);
        if (cost < bc) {
          bc = cost;
          best = v;
        }
      });
      this.prevShell = best;
      const v = best.slice();
      if (this.style.id === 'funk') for (let i = 0; i < v.length; i++) v[i] += 12; // funk sits an octave up
      if (dur > 0.6 && chance(0.35)) {
        const top = v[2] + mod(R + (chance(0.5) || !hasNinth(chord.q) ? chord.fifth : 14) - v[2], 12);
        if (top - v[2] >= 2 && top <= 67) v.push(top);
      }
      return v;
    },

    strum(t, notes, dur, vel, o) {
      // fingers or a soft pick: the root first, the upper notes a breath later and a little softer
      this.gtrChoke(t);
      const roll = clamp((o.roll != null ? o.roll : 0.009) * 1.2, 0.004, 0.016);
      notes.forEach((m, i) =>
        this.guitarNote(t + i * roll + (Math.random() - 0.5) * 0.003, m, dur, vel * (i === 0 ? 0.8 : 0.8 + Math.random() * 0.2), o.att)
      );
    },

    guitarNote(t, midi, dur, vel, att, dest) {
      // a recorded archtop note (Shinyguitar, the two softest velocity layers). The pick transient is
      // rounded off over about 20 ms and the sustain is damped like a palm resting near the bridge.
      // A new chord chokes whatever is still ringing, so one chord never smears into the next.
      const S = CT.gtrSamples();
      if (!S) return;
      const c = this.ctx,
        sl = CT.gtrSlot(midi, vel / 0.42),
        src = c.createBufferSource(),
        g = c.createGain(),
        end = t + Math.max(0.1, dur);
      src.buffer = S.buf;
      src.playbackRate.value = sl.rate;
      const pk = vel * 1.75,
        a = att != null ? att : 0.016 + Math.random() * 0.008;
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(pk, t + a);
      g.gain.setTargetAtTime(pk * 0.3, t + a, 0.22);
      g.gain.setTargetAtTime(0.0001, end, dur < 0.4 ? 0.025 : 0.05);
      src.connect(g);
      g.connect(dest || this.gtrIn);
      const len = Math.min(CT.GTR_SPRITE.slot - 0.05, (end - t + 0.35) * sl.rate);
      src.start(t, sl.start, len);
      this.gVoices.push({ g, src, t, stop: t + len / sl.rate });
      if (dur >= 0.35 && chance(0.35)) {
        const r = CT.gtrRelSlot(midi),
          rs = c.createBufferSource(),
          rg = c.createGain();
        rs.buffer = S.buf;
        rg.gain.value = pk * 0.5;
        rs.connect(rg);
        rg.connect(dest || this.gtrIn);
        rs.start(end, r.start, 0.3);
      }
    },

    gtrChoke(t) {
      // the fretting hand lifts off: every voice that started before t and is still sounding fades in ~15 ms
      const keep = [];
      for (const v of this.gVoices) {
        if (v.stop <= t) continue;
        if (v.t >= t - 0.005) {
          keep.push(v);
          continue;
        }
        try {
          v.g.gain.cancelScheduledValues(t);
          v.g.gain.setTargetAtTime(0, t, 0.012);
          v.src.stop(t + 0.12);
        } catch (e) {}
      }
      this.gVoices = keep;
    },

    muteStrum(t, vel) {
      // a dead-string scratch with the fretting hand resting on the strings
      const S = CT.gtrSamples();
      if (!S || !CT.gtrMuteSlot) return;
      this.gtrChoke(t);
      const c = this.ctx,
        m = CT.gtrMuteSlot(),
        src = c.createBufferSource(),
        g = c.createGain();
      src.buffer = S.buf;
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(vel * 1.6, t + 0.008);
      g.gain.setTargetAtTime(0, t + 0.06, 0.05);
      src.connect(g);
      g.connect(this.gtrIn);
      src.start(t, m.start, 0.4);
    }
  });
})();
