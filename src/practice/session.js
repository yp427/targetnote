// A practice session: start, pause, save, resume and finish, for every kind of drill.
// The drills themselves are methods of Session in prompts.js, answers.js and landings.js.
(function () {
  const { clamp, nowMs } = CT.util;
  const { Metro } = CT;

  const uid = () => 's' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5);

  class Session {
    constructor(cfg, env) {
      this.cfg = cfg;
      this.env = env;
      this.id = cfg.id || uid();
      cfg.id = this.id;
      this.settings = env.getSettings();
      this.segIdx = -1;
      this.seg = null;
      this.prompt = null;
      this.status = 'ready';
      this.segState = cfg.segments.map(s => ({
        n: 0,
        loops: 0,
        prompts: s.prompts ? s.prompts.slice() : [],
        replay: !!s.prompts,
        used: []
      }));
      this.activeMs = 0;
      this.startedAt = Date.now();
      this.lastTick = 0;
      this.timers = new Set();
      this.view = {};
      this.inputMode = cfg.input;
      this.notes = [];
      this.clockOff = 0;
      this.metro = null;
      this.tiersBefore = {};
      this.sessBand = {};
    }

    after(ms, fn) {
      const id = setTimeout(() => {
        this.timers.delete(id);
        fn();
      }, ms);
      this.timers.add(id);
      return id;
    }

    clearTimers() {
      this.timers.forEach(t => clearTimeout(t));
      this.timers.clear();
    }

    needsPlay() {
      return this.cfg.segments.some(s => {
        const sp = this.specOf(s);
        return sp.mode === 'play' || sp.kind === 'sweep' || sp.kind === 'land';
      });
    }

    specOf(seg) {
      return seg.spec || CT.stepDef(seg.stepKey) || CT.stepDef('L1r');
    }

    async start(resumeAt) {
      const env = this.env;
      if (env.ctx && env.ctx.state !== 'running') {
        try {
          await env.ctx.resume();
        } catch (e) {}
      }
      if (this.needsPlay() && this.cfg.input === 'mic') {
        try {
          await env.mic.start();
          this.micOff = env.mic.onNote(n => this.onNote(n));
          env.mic.onFail = m => this.micFailed(m);
        } catch (e) {
          this.goMicOff('Microphone not working');
        }
      } else if (this.cfg.input === 'self') this.inputMode = this.needsPlay() ? 'off' : 'self';
      this.status = 'running';
      this.segIdx = resumeAt != null ? resumeAt : 0;
      this.lastTick = nowMs();
      this.tick = setInterval(() => this.onTick(), 200);
      this.beginSegment();
    }

    micFailed(msg) {
      if (this.status === 'running' && this.inputMode === 'mic') {
        this.goMicOff(msg);
        this.emit();
      }
    }

    // Guitar answers are only checked by the mic. Without it the session keeps running (backing included) unscored.
    goMicOff(msg) {
      this.inputMode = 'off';
      this.view.notice = (msg || 'Microphone not working') + '. Not scored.';
      this.view.micOff = true;
      this.view.listening = false;
    }

    onTick() {
      const t = nowMs(),
        dt = t - this.lastTick;
      this.lastTick = t;
      if (this.status !== 'running') return;
      const live = (this.prompt && !this.prompt.resolved) || (this.land && this.land.running);
      if (live && this.seg) {
        this.activeMs += dt;
      }
      // keep the mic honest
      if (
        this.inputMode === 'mic' &&
        this.cfg.input === 'mic' &&
        this.env.mic &&
        this.land &&
        this.land.running &&
        !this.env.mic.alive &&
        !this.view.notice
      )
        this.micFailed('Microphone stopped');
      this.emit();
    }

    emit() {
      this.view.status = this.status;
      this.view.id = this.id;
      if (this.env.onChange) this.env.onChange(this.view, this);
    }

    pause() {
      if (this.status !== 'running') return;
      this.status = 'paused';
      this.clearTimers();
      if (this.land && this.land.running) this.landPause();
      if (this.metro) this.metro.stop();
      this.persist();
      this.emit();
    }

    async resume() {
      if (this.status !== 'paused') return;
      if (this.env.ctx && this.env.ctx.state !== 'running') {
        try {
          await this.env.ctx.resume();
        } catch (e) {}
      }
      if (this.inputMode === 'mic' && this.env.mic && !this.env.mic.alive) {
        try {
          this.env.mic.stop();
          await this.env.mic.start();
          this.micOff = this.env.mic.onNote(n => this.onNote(n));
        } catch (e) {
          this.goMicOff('Microphone not working');
        }
      }
      if (this.inputMode !== 'off') this.view.notice = null;
      this.status = 'running';
      this.lastTick = nowMs();
      const spec = this.specOf(this.seg);
      if (spec.kind === 'land') {
        this.landStart(true);
      } else {
        this.view.countdown = 3;
        this.emit();
        this.after(900, () => {
          this.view.countdown = null;
          this.newPrompt();
        });
      }
      this.emit();
    }

    cancel(save) {
      this.status = 'cancelled';
      this.clearTimers();
      this.teardown();
      const meta = this.meta(true);
      if (save && this.segState.some(s => s.n > 0)) {
        meta.status = 'partial';
        CT.sessionsStore.save(meta);
        CT.log.flush();
      } else {
        CT.log.replace(CT.log.all().filter(r => r.s !== this.id));
        CT.sessionsStore.remove(this.id);
      }
      CT.activeStore.set(null);
      this.emit();
    }

    teardown() {
      if (this.tick) clearInterval(this.tick);
      this.tick = null;
      if (this.metro) this.metro.stop();
      if (this.land) {
        this.landStop();
      }
      if (this.micOff) {
        this.micOff();
        this.micOff = null;
      }
      if (this.env.mic) {
        this.env.mic.setMinGate(0);
        if (this.env.mic.running) this.env.mic.stop();
      }
    }

    meta(incomplete) {
      return {
        id: this.id,
        ts: this.startedAt,
        end: Date.now(),
        kind: this.cfg.kind,
        title: this.cfg.title,
        incomplete: !!incomplete,
        status: incomplete ? 'incomplete' : 'done',
        activeMs: Math.round(this.activeMs),
        cfg: this.cleanCfg(),
        style: this.cfg.style,
        input: this.inputMode,
        quality: this.cfg.quality,
        instrument: this.settings.instrument,
        segs: this.segState.map((s, i) => ({
          unitId: this.cfg.segments[i].unitId,
          stepKey: this.cfg.segments[i].stepKey,
          n: s.n
        }))
      };
    }

    cleanCfg() {
      const c = JSON.parse(JSON.stringify(this.cfg));
      delete c.id;
      c.segments.forEach((s, i) => {
        s.prompts = undefined;
        s.recorded = this.segState[i].used;
      });
      return c;
    }

    persist() {
      CT.log.flush();
      CT.activeStore.set({
        cfg: this.cfg,
        segIdx: this.segIdx,
        segState: this.segState,
        activeMs: this.activeMs,
        startedAt: this.startedAt,
        id: this.id,
        inputMode: this.inputMode,
        tiersBefore: this.tiersBefore,
        sessBand: this.sessBand
      });
    }

    static restore(saved, env) {
      const s = new Session(saved.cfg, env);
      s.id = saved.id;
      s.cfg.id = saved.id;
      s.segState = saved.segState;
      s.activeMs = saved.activeMs;
      s.startedAt = saved.startedAt;
      s.segIdx = saved.segIdx;
      s.tiersBefore = saved.tiersBefore || {};
      s.inputMode = saved.inputMode || s.cfg.input;
      if (s.inputMode === 'self' && s.needsPlay()) s.inputMode = 'mic';
      s.sessBand = saved.sessBand || {};
      s.status = 'paused';
      s.seg = s.cfg.segments[s.segIdx];
      s.restored = true;
      return s;
    }

    beginSegment() {
      this.seg = this.cfg.segments[this.segIdx];
      const ss = this.segState[this.segIdx];
      if (!this.seg) return this.finish();
      const spec = this.specOf(this.seg);
      this.view = Object.assign({}, this.view, {
        segIdx: this.segIdx,
        kind: spec.kind,
        mode: spec.mode,
        notice: this.view.notice
      });
      if (spec.mode === 'play' || spec.kind === 'sweep') {
        if (this.settings.metronomeCall && spec.kind !== 'land' && this.env.ctx) {
          const bpm = clamp(60 + (this.settings.tempoAdj || 0), 40, 100);
          this.metro = this.metro || new Metro(this.env.ctx);
          this.metro.start(bpm);
        }
      } else if (this.metro) this.metro.stop();
      ss.keyBag = null;
      ss.block = null;
      if (spec.kind === 'land') {
        this.landInit();
        this.landStart(false);
      } else {
        this.view.intro = true;
        this.emit();
        this.after(this.view.noIntro ? 0 : 400, () => {
          this.view.intro = false;
          this.newPrompt();
        });
      }
    }

    endSegment() {
      this.clearTimers();
      this.prompt = null;
      if (this.metro) this.metro.stop();
      if (this.land) this.landStop();
      this.segIdx++;
      if (this.segIdx >= this.cfg.segments.length) return this.finish();
      this.view.transition = this.cfg.segments[this.segIdx].title || '';
      this.emit();
      this.after(1200, () => {
        this.view.transition = null;
        this.beginSegment();
      });
    }

    countDone() {
      return this.segState[this.segIdx].n >= this.seg.count;
    }

    persistSoft() {
      const ss = this.segState[this.segIdx];
      if (ss.n % 3 === 0) this.persist();
    }

    finish() {
      this.clearTimers();
      this.teardown();
      this.status = 'done';
      const st = this.settings,
        prog = CT.progressStore.get(),
        tiers = CT.progressStore.tiers();
      CT.log.flush();
      const all = CT.log.all().filter(r => r.s === this.id);
      const results = [];
      this.cfg.segments.forEach((seg, i) => {
        const spec = this.specOf(seg),
          atts = all.filter(r => r.sg === i);
        const ev = CT.evalSegment(spec, atts, st);
        const r = {
          unitId: seg.unitId,
          stepKey: seg.stepKey,
          title: seg.title || spec.title,
          ev,
          spec: { kind: spec.kind },
          credits: this.segState[i].cr || null
        };
        const unscored = this.inputMode === 'off' && spec.track !== 'screen' && spec.mode !== 'screen';
        if (unscored) {
          r.unscored = true;
          r.ev = Object.assign({}, ev, { valid: false, pass: false });
        }
        if (this.cfg.gated && seg.stepKey && CT.stepDef(seg.stepKey) && !unscored) {
          const e = CT.recordResult(
            prog,
            seg.unitId === CT.SCR ? CT.scrUnit(this.cfg.quality) : seg.unitId,
            CT.stepDef(seg.stepKey),
            ev,
            this.id,
            st
          );
          const need = CT.needFor(CT.stepDef(seg.stepKey), st);
          r.need = need;
          r.mastered = e.mastered;
          r.recentPass = e.sessions.slice(-need).filter(x => x.pass).length;
          if (spec.kind === 'land' && ev.valid && ev.pass) {
            const k = CT.tierKey(seg.unitId, spec.rung),
              cur = CT.tierOf(tiers, seg.unitId, spec.rung);
            if (cur < 4) {
              tiers[k] = cur + 1;
              r.tierUp = cur + 1;
            }
          }
        }
        results.push(r);
      });
      CT.progressStore.save(prog);
      CT.progressStore.saveTiers(tiers);
      const meta = this.meta(false);
      meta.results = results.map(r => ({
        title: r.title,
        unitId: r.unitId,
        stepKey: r.stepKey,
        n: r.ev ? r.ev.n : 0,
        acc: r.ev ? r.ev.acc : 0,
        speed: r.ev ? r.ev.speed : null,
        pass: r.ev ? r.ev.pass : false,
        valid: r.ev ? r.ev.valid : false,
        pts: r.ev && r.ev.timed ? r.ev.pts : undefined,
        tot: r.ev && r.ev.timed ? r.ev.tot : undefined
      }));
      CT.sessionsStore.save(meta);
      CT.activeStore.set(null);
      this.results = results;
      this.view.results = results;
      this.emit();
      if (this.env.onDone) this.env.onDone(results, this);
    }
  }

  Object.assign(CT, { Session });
})();
