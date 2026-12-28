// Judging answers: taps on the diagram, notes from the mic, sweeps, and the timed Screen score.
(function () {
  const { mod, nowMs } = CT.util;

  const KNOB = { between: 520, playTimeout: 9000, sweepTimeout: 14000 };

  const round2 = x => Math.round(x * 100) / 100;

  Object.assign(CT.Session.prototype, {
    startPlayPhase() {
      const p = this.prompt;
      p.tPlay = nowMs();
      p.wrongNotes = [];
      p.phase = 'play';
      this.clockSync();
      p.to = this.after(KNOB.playTimeout, () => {
        if (!p.resolved) this.finishPlay(false, null);
      });
    },

    clockSync() {
      if (this.env.ctx) this.clockOff = nowMs() - this.env.ctx.currentTime * 1000;
    },

    tap(s, f) {
      const p = this.prompt;
      if (!p || p.resolved || this.status !== 'running') return;
      if (p.kind === 'name' || p.phase !== 'tap') return;
      const key = s + ':' + f;
      if (p.found.has(key)) return;
      let hit = p.targets.find(t => t.s === s && t.f === f);
      if (hit && p.kind === 'task' && hit.deg !== p.order[p.phaseIdx]) hit = null;
      if (hit) {
        p.found.add(key);
        this.view.found = Array.from(p.found);
        if (p.kind === 'task') {
          const d0 = p.order[p.phaseIdx],
            need = p.targets.filter(t => t.deg === d0);
          if (need.every(t => p.found.has(t.s + ':' + t.f))) this.completePhase(need);
        } else if (p.found.size === p.targets.length) this.completeFind();
      } else {
        p.wrong++;
        if (p.kind === 'task') p.phaseWrong++;
        p.wrongCells.push({ s, f, t: nowMs() });
        if (p.wrongCells.length > 6) p.wrongCells.shift();
        this.view.wrongCells = p.wrongCells;
        // Screen: a wrong tap ends the prompt and moves on (Yash, 2026-12-16); notes found so far keep their points
        if (p.timed) return this.screenEnd(false);
      }
      this.emit();
    },

    reveal() {
      const p = this.prompt;
      if (!p || p.resolved) return;
      if (p.kind === 'degree' && p.phase === 'play') return this.finishPlay(false, null, this.inputMode === 'self');
      if (p.kind === 'sweep') {
        p.dirIdx = p.dirs.length - 1;
        return this.finishSweepDir(false, this.inputMode === 'self');
      }
      p.wrong += 2;
      if (p.kind === 'task') p.phaseWrong += 2;
      this.view.revealed = true;
      this.emit();
      this.after(1600, () => {
        this.view.revealed = false;
        this.emit();
      });
    },

    rec(extra) {
      const seg = this.seg,
        p = this.prompt,
        st = this.settings;
      const base = {
        t: Date.now(),
        s: this.id,
        sg: this.segIdx,
        u: p ? p.pl.unit : seg.unitId,
        k: p ? p.pl.key : 0,
        q: p && p.pl.q === 'minor' ? 'm' : 'M',
        ins: st.instrument,
        step: seg.stepKey || null,
        i: 'screen'
      };
      const r = Object.assign(base, extra);
      if (this.inputMode === 'off' && (r.d === 'call' || r.d === 'sweep')) return r;
      CT.log.add(r);
      return r;
    },

    completePhase(need) {
      const p = this.prompt,
        d0 = p.order[p.phaseIdx],
        ms = Math.round(nowMs() - p.phaseT);
      const r = {
        d: 'find',
        g: d0,
        c: p.phaseWrong === 0 ? 1 : 0,
        ms,
        e: p.phaseWrong,
        n: need.length,
        qn: p.qn,
        tk: this.specOf(this.seg).key,
        u: p.pl.unit
      };
      if (p.timed) p.pend.push(r);
      else this.rec(r);
      p.phaseIdx++;
      p.phaseWrong = 0;
      p.phaseT = nowMs();
      if (p.phaseIdx >= p.order.length) {
        const total = Math.round(nowMs() - p.t0);
        if (p.timed) {
          const cr = this.screenCredit(total);
          this.resolve(p.wrong === 0, cr.text, total, cr);
          return;
        }
        this.resolve(p.wrong === 0, p.wrong === 0 ? 'Clean' : p.wrong + (p.wrong === 1 ? ' miss' : ' misses'), total);
        return;
      }
      p.deg = p.order[p.phaseIdx];
      this.view.deg = p.deg;
      this.view.task.idx = p.phaseIdx;
      this.view.text = 'Now all the ' + CT.degWordPlural(p.deg, p.pl.q);
      this.view.feedback = null;
      this.emit();
    },

    completeFind() {
      const p = this.prompt,
        spec = this.specOf(this.seg),
        ms = Math.round(nowMs() - p.t0);
      const isBuild = spec.kind === 'build';
      const r = { d: isBuild ? 'build' : 'find', g: p.deg, c: p.wrong === 0 ? 1 : 0, ms, e: p.wrong, n: p.targets.length };
      if (p.timed) {
        p.pend.push(r);
        const cr = this.screenCredit(ms);
        this.resolve(p.wrong === 0, cr.text, ms, cr);
        return;
      }
      this.rec(r);
      this.resolve(p.wrong === 0, p.wrong === 0 ? 'Clean' : p.wrong + (p.wrong === 1 ? ' miss' : ' misses'), ms);
    },

    answer(deg) {
      const p = this.prompt;
      if (!p || p.resolved || p.kind !== 'name') return;
      const ms = Math.round(nowMs() - p.t0),
        ok = deg === p.tone.deg;
      const r = { d: 'name', g: p.tone.deg, c: ok ? 1 : 0, ms, e: ok ? 0 : 1, n: 1, p: ok ? undefined : deg };
      this.view.answered = deg;
      if (p.timed) {
        p.pend.push(r);
        const cr = this.screenCredit(ms);
        this.resolve(ok, cr.text, ms, cr);
        return;
      }
      this.rec(r);
      this.resolve(ok, ok ? 'Right' : 'It was the ' + CT.degWord(p.tone.deg, p.pl.q), ms);
    },

    onNote(n) {
      if (this.status !== 'running') return;
      this.notes.push(n);
      if (this.notes.length > 400) this.notes.shift();
      this.view.detected = { name: CT.noteName(n.midi), midi: n.midi, cents: n.cents, t: nowMs() };
      const p = this.prompt;
      if (this.land && this.land.running) {
        this.emit();
        return;
      }
      if (!p || p.resolved) {
        this.emit();
        return;
      }
      const tPerf = n.t * 1000 + this.clockOff;
      if (p.kind === 'sweep' && p.phase === 'sweep') return this.sweepNote(n, tPerf);
      if (p.kind === 'degree' && p.phase === 'play') {
        if (tPerf < p.tPlay + 140) return;
        const strict = this.settings.strictOctave && !this.cfg.open;
        const ok = p.targets.some(t => t.midi % 12 === n.midi % 12 && (!strict || t.midi === n.midi));
        if (ok) return this.finishPlay(true, Math.round(tPerf - p.tPlay));
        this.view.detected.ok = false;
        // A wrong note fails the prompt at once (Yash, 2026-12-14). The right note in the wrong octave
        // (strict octave on) only keeps listening, so a pitch tracker's octave slip can't sink a prompt.
        if (!p.targets.some(t => t.midi % 12 === n.midi % 12)) {
          p.wrongNotes.push(mod(n.midi - p.pl.key, 12));
          return this.finishPlay(false, Math.round(tPerf - p.tPlay), false, true);
        }
        this.emit();
      }
    },

    selfGrade(ok) {
      const p = this.prompt;
      if (this.land && this.land.ask) {
        return this.landSelfGrade(ok);
      }
      if (!p || p.resolved) return;
      if (p.kind === 'degree' && p.phase === 'play') this.finishPlay(ok, Math.round(nowMs() - p.tPlay), true);
      else if (p.kind === 'sweep') this.sweepSelf(ok);
    },

    finishPlay(ok, ms, self, wrongNote) {
      const p = this.prompt;
      if (!p || p.resolved) return;
      if (p.to) {
        clearTimeout(p.to);
        this.timers.delete(p.to);
      }
      const used = ms == null || (!ok && !wrongNote) ? KNOB.playTimeout : ms;
      this.rec({
        d: 'call',
        g: p.deg,
        c: ok ? 1 : 0,
        ms: used,
        e: (p.wrongNotes || []).length,
        n: 1,
        i: self ? 'self' : 'mic',
        p: (p.wrongNotes || []).length ? p.wrongNotes : undefined
      });
      this.view.revealed = !ok;
      this.view.found = ok ? [] : p.targets.map(t => t.s + ':' + t.f);
      this.resolve(
        ok,
        ok ? (used / 1000).toFixed(1) + ' s' : wrongNote ? 'Wrong note' : this.inputMode === 'off' ? 'Not scored' : 'Not heard in time',
        used
      );
    },

    // One direction per prompt, every note of the degree once, in exact octaves.
    sweepSeq(p) {
      return p.dirs[p.dirIdx] === 'up' ? p.expected : p.expected.slice().reverse();
    },

    startSweepTimer() {
      const p = this.prompt;
      if (!p) return;
      if (p.to) {
        clearTimeout(p.to);
        this.timers.delete(p.to);
      }
      p.to = this.after(KNOB.sweepTimeout, () => {
        if (this.prompt === p && !p.resolved) {
          p.timedOut = true;
          this.finishSweepDir(false);
        }
      });
    },

    sweepNote(n, tPerf) {
      const p = this.prompt;
      const seq = this.sweepSeq(p);
      if (tPerf < p.sweepT + 120) return;
      const want = seq[p.seqIdx];
      const ok = n.midi === want;
      if (ok) {
        p.seqIdx++;
        p.noteMs.push(tPerf);
        this.view.seqIdx = p.seqIdx;
        this.view.detected.ok = true;
        if (p.seqIdx >= seq.length) return this.finishSweepDir(true);
      } else {
        // the right note in the wrong octave (or the last one again) doesn't move you on and isn't an error,
        // so a pitch tracker's octave slip can't sink a sweep. Any other note fails the sweep at once.
        this.view.detected.ok = false;
        if (mod(n.midi, 12) !== mod(want, 12)) {
          p.sweepErr++;
          p.wrongNote = true;
          return this.finishSweepDir(false);
        }
      }
      this.emit();
    },

    sweepSelf(ok) {
      this.finishSweepDir(ok, true);
    },

    finishSweepDir(ok, self) {
      const p = this.prompt,
        dir = p.dirs[p.dirIdx],
        total = this.sweepSeq(p).length;
      if (p.to) {
        clearTimeout(p.to);
        this.timers.delete(p.to);
        p.to = null;
      }
      const ms = Math.round(nowMs() - p.sweepT);
      this.rec({
        d: 'sweep',
        g: p.deg,
        c: p.sweepErr === 0 && ok ? 1 : 0,
        ms: ok ? ms : KNOB.sweepTimeout,
        e: p.sweepErr + (ok || p.wrongNote ? 0 : 1),
        n: total,
        i: self ? 'self' : 'mic',
        dir
      });
      p.dirIdx++;
      p.allOk = p.allOk !== false && ok && p.sweepErr === 0;
      if (!ok) p.dirIdx = p.dirs.length;
      if (p.dirIdx >= p.dirs.length) {
        this.resolve(
          p.allOk,
          p.allOk
            ? 'Sweep done'
            : p.wrongNote
              ? 'Wrong note'
              : p.timedOut
                ? "Time's up"
                : this.inputMode === 'off'
                  ? 'Not scored'
                  : 'Missed',
          ms
        );
        return;
      }
      p.seqIdx = 0;
      p.sweepErr = 0;
      p.sweepT = nowMs();
      p.noteMs = [];
      this.startSweepTimer();
      this.clockSync();
      this.setView();
    },

    // Timed screen prompt: points = (notes - wrong taps, never below 0) x time credit, per degree group.
    // Logs the held records with pts so the session score is points over notes asked for.
    screenCredit(ms) {
      const p = this.prompt,
        f = CT.timeCredit(ms, p.allowMs);
      let pts = 0;
      p.pend.forEach(r => {
        r.pts = round2(Math.max(0, r.n - (r.e || 0)) * f);
        r.al = p.allowMs;
        r.tc = f;
        pts += r.pts;
        this.rec(r);
      });
      p.pend = [];
      pts = round2(pts);
      // untimed: full = every note clean, half icon = some points, zero = none
      const tier = p.allowMs == null ? (pts >= p.nNotes ? 'full' : pts > 0 ? 'half' : 'zero') : f === 1 ? 'full' : f > 0 ? 'half' : 'zero';
      return { f, pts, n: p.nNotes, tier, text: Math.round(pts * 10) / 10 + '/' + p.nNotes };
    },

    // Past the allowance plus the grace second the prompt is worth nothing: log every degree group with 0 and move on.
    screenTimeout() {
      const p = this.prompt;
      if (!p || p.resolved || !p.timed || this.status !== 'running') return;
      this.screenEnd(true);
    },

    // Ends a timed screen prompt early. Timeout: every open group scores 0. Wrong tap: each open group
    // keeps credit for the notes already found in it, at the time credit of the moment of the tap.
    screenEnd(timedOut) {
      const p = this.prompt,
        ms = Math.round(nowMs() - p.t0),
        base = timedOut ? { c: 0, ms, to: 1 } : { c: 0, ms };
      const miss = need => (timedOut ? need.length : need.filter(t => !p.found.has(t.s + ':' + t.f)).length);
      if (p.kind === 'task') {
        for (let i = p.phaseIdx; i < p.order.length; i++) {
          const dg = p.order[i],
            need = p.targets.filter(t => t.deg === dg);
          p.pend.push(
            Object.assign(
              {
                d: 'find',
                g: dg,
                e: timedOut ? (i === p.phaseIdx ? p.phaseWrong : 0) : miss(need),
                n: need.length,
                qn: p.qn,
                tk: this.specOf(this.seg).key,
                u: p.pl.unit
              },
              base
            )
          );
        }
      } else if (p.kind === 'name') p.pend.push(Object.assign({ d: 'name', g: p.tone.deg, e: 1, n: 1 }, base));
      else
        p.pend.push(
          Object.assign(
            { d: p.kind === 'build' ? 'build' : 'find', g: p.deg, e: timedOut ? p.wrong : miss(p.targets), n: p.targets.length },
            base
          )
        );
      const cr = this.screenCredit(timedOut ? p.allowMs + CT.SCREEN_GRACE_MS + 1 : ms);
      if (!timedOut) cr.tier = cr.pts > 0 ? 'half' : 'zero';
      this.resolve(false, cr.text, ms, cr);
    },

    resolve(ok, text, ms, cr) {
      const p = this.prompt;
      p.resolved = true;
      p.phase = 'result';
      const ss = this.segState[this.segIdx];
      ss.n++;
      if (p.tLimit) {
        clearTimeout(p.tLimit);
        this.timers.delete(p.tLimit);
      }
      if (cr) {
        const t = (ss.cr = ss.cr || { full: 0, half: 0, zero: 0, pts: 0, n: 0 });
        t[cr.tier]++;
        t.pts = round2(t.pts + cr.pts);
        t.n += cr.n;
      }
      this.view.feedback = { ok, text, ms, cr: cr || null, t: nowMs() };
      this.view.resolved = true;
      this.view.phase = 'result';
      this.view.revealed = this.view.revealed || !ok;
      this.view.found = ok && p.kind !== 'name' && p.kind !== 'sweep' ? p.targets.map(t => t.s + ':' + t.f) : this.view.found;
      if (!ok && p.kind !== 'sweep') this.view.found = p.targets.map(t => t.s + ':' + t.f);
      this.emit();
      this.persistSoft();
      this.after(ok ? KNOB.between : KNOB.between + 700, () => {
        this.view.revealed = false;
        this.newPrompt();
      });
    }
  });
})();
