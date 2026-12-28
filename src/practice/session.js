'use strict';
var CT = typeof CT !== 'undefined' ? CT : {};
(function () {
  const nowMs = () => (typeof performance !== 'undefined' ? performance.now() : Date.now());
  const pick = a => a[Math.floor(Math.random() * a.length)];
  const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
  const mod = (n, m) => ((n % m) + m) % m;
  const uid = () => 's' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5);
  // prompts in a row that share one placement. Screen drills (task, name, build) move every prompt so a
  // repeated slice of neck can't be answered from memory.
  const BLOCK = { degree: 1, name: 1, build: 1, sweep: 1, land: 2, task: 1 };
  const SWEEP_BANNER = { up: '↑  Low to high', down: '↓  High to low', mix: '↕  Mixed directions' };
  const KNOB = { tapFlash: 380, between: 520, playTimeout: 9000, sweepTimeout: 14000 };
  // Screen (tap) prompts are timed: n notes get max(1, n + offset) seconds for full credit, up to 1 s more for half
  const SCREEN_KINDS = { task: 1, build: 1, name: 1, degree: 1 };
  const round2 = x => Math.round(x * 100) / 100;

  function degPC(root, deg, chordOrQ) {
    if (deg === 'R') return mod(root, 12);
    if (deg === '7')
      return mod(root + (chordOrQ && typeof chordOrQ === 'object' ? (chordOrQ.third === 3 ? 10 : 11) : CT.seventhInt(chordOrQ)), 12);
    if (deg === '5') return mod(root + (chordOrQ && chordOrQ.fifth ? chordOrQ.fifth : 7), 12);
    const third = chordOrQ && typeof chordOrQ === 'object' ? chordOrQ.third : CT.thirdInt(chordOrQ);
    return mod(root + third, 12);
  }

  function weightsFor(unitId, degs, speedMs) {
    const rec = CT.log
      .all()
      .filter(r => r.u === unitId && degs.indexOf(r.g) >= 0 && (r.d === 'find' || r.d === 'call' || r.d === 'name'))
      .slice(-90);
    return degs.map(dg => {
      const rs = rec.filter(r => r.g === dg);
      if (rs.length < 4) return 1;
      const acc = rs.filter(r => r.c).length / rs.length;
      const ms = CT.median(rs.map(r => r.ms / Math.max(1, r.n || 1)));
      return 1 + 0.8 * clamp(ms / speedMs - 1, 0, 2) + 3 * (1 - acc);
    });
  }
  function weightedPick(items, ws) {
    let tot = ws.reduce((a, b) => a + b, 0),
      r = Math.random() * tot;
    for (let i = 0; i < items.length; i++) {
      r -= ws[i];
      if (r <= 0) return items[i];
    }
    return items[items.length - 1];
  }

  // ---- simple metronome for the call-and-response drills ----
  class Metro {
    constructor(ctx) {
      this.ctx = ctx;
      this.timer = null;
    }
    start(bpm) {
      this.stop();
      const c = this.ctx,
        spb = 60 / bpm;
      let t = c.currentTime + 0.1,
        n = 0;
      this.gain = c.createGain();
      this.gain.gain.value = 0.5;
      this.gain.connect(c.destination);
      this.timer = setInterval(() => {
        while (t < c.currentTime + 0.25) {
          const o = c.createOscillator(),
            g = c.createGain();
          o.type = 'sine';
          o.frequency.value = n % 4 === 0 ? 1500 : 1000;
          g.gain.setValueAtTime(0.0001, t);
          g.gain.linearRampToValueAtTime(n % 4 === 0 ? 0.3 : 0.18, t + 0.002);
          g.gain.exponentialRampToValueAtTime(0.0001, t + 0.05);
          o.connect(g);
          g.connect(this.gain);
          o.start(t);
          o.stop(t + 0.07);
          t += spb;
          n++;
        }
      }, 40);
    }
    stop() {
      if (this.timer) clearInterval(this.timer);
      this.timer = null;
      try {
        this.gain && this.gain.disconnect();
      } catch (e) {}
    }
  }

  class Session {
    constructor(cfg, env) {
      // "Find, then play" was removed: a saved session of it carries on as a plain play prompt
      cfg.segments.forEach(sg => {
        if (sg.spec && sg.spec.mode === 'both') sg.spec.mode = 'play';
      });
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
        usedMs: 0,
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
      this.micOK = false;
      this.inputMode = cfg.input;
      this.notes = [];
      this.clockOff = 0;
      this.pausedFor = null;
      this.metro = null;
      this.tiersBefore = {};
      this.sessBand = {};
    }
    // ---------------------------------------------------------------- lifecycle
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
        return sp.mode === 'play' || sp.kind === 'sweep' || sp.kind === 'land' || sp.kind === 'jam';
      });
    }
    specOf(seg) {
      return seg.spec || CT.stepDef(seg.stepKey) || { kind: 'jam', mode: 'play', rung: 1 };
    }
    async start(resumeAt) {
      const env = this.env,
        st = this.settings;
      if (env.ctx && env.ctx.state !== 'running') {
        try {
          await env.ctx.resume();
        } catch (e) {}
      }
      if (this.needsPlay() && this.cfg.input === 'mic') {
        try {
          await env.mic.start();
          this.micOK = true;
          this.micOff = env.mic.onNote(n => this.onNote(n));
          env.mic.onFail = m => this.micFailed(m);
        } catch (e) {
          this.micOK = false;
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
        this.segState[this.segIdx].usedMs += dt;
        this.activeMs += dt;
      }
      const budget = this.seg ? this.seg.sec * 1000 : 0;
      if (this.seg && this.seg.count)
        this.view.countLeft = Math.max(0, this.seg.count - (this.segState[this.segIdx] ? this.segState[this.segIdx].n : 0));
      this.view.msLeft = Math.max(0, budget - (this.segState[this.segIdx] ? this.segState[this.segIdx].usedMs : 0));
      this.view.elapsed = this.activeMs;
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
      if (this.prompt && !this.prompt.resolved) this.prompt.interrupted = true;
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
      if (spec.kind === 'land' || spec.kind === 'jam') {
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
          n: s.n,
          sec: this.cfg.segments[i].sec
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
    // ---------------------------------------------------------------- segments
    beginSegment() {
      this.seg = this.cfg.segments[this.segIdx];
      const ss = this.segState[this.segIdx];
      if (!this.seg) return this.finish();
      const spec = this.specOf(this.seg);
      this.view = Object.assign({}, this.view, {
        segIdx: this.segIdx,
        segCount: this.cfg.segments.length,
        segTitle: this.seg.title || spec.title,
        role: this.seg.role,
        kind: spec.kind,
        mode: spec.mode,
        budgetMs: this.seg.sec * 1000,
        notice: this.view.notice
      });
      if (spec.mode === 'play' || spec.kind === 'sweep') {
        if (this.settings.metronomeCall && spec.kind !== 'land' && spec.kind !== 'jam' && this.env.ctx) {
          const bpm = clamp(60 + (this.settings.tempoAdj || 0), 40, 100);
          this.metro = this.metro || new Metro(this.env.ctx);
          this.metro.start(bpm);
        }
      } else if (this.metro) this.metro.stop();
      ss.keyBag = null;
      ss.block = null;
      if (spec.kind === 'land' || spec.kind === 'jam') {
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
    budgetDone() {
      const ss = this.segState[this.segIdx];
      return this.seg.count ? ss.n >= this.seg.count : ss.usedMs >= this.seg.sec * 1000;
    }

    // ---------------------------------------------------------------- placements
    pickPlacement(seg, kind) {
      const st = this.settings,
        ss = this.segState[this.segIdx];
      if (ss.block && ss.block.left > 0 && ss.block.pl) {
        ss.block.left--;
        return ss.block.pl;
      }
      const qs = this.cfg.quality === 'mix' ? ['major', 'minor'] : [this.cfg.quality];
      let pool = [];
      let unitIds = seg.unitId === 'ALL' ? CT.UNITS.map(u => u.id) : [seg.unitId];
      // sweeps: single CAGED shapes only, never a blended pair
      if (kind === 'sweep') {
        unitIds = unitIds.filter(CT.singleShape);
        if (!unitIds.length) unitIds = [CT.unitById(seg.unitId).shapes[0]];
      }
      qs.forEach(q =>
        unitIds.forEach(uid => {
          pool = pool.concat(CT.pool(uid, q, { limit: CT.limitFor(st), open: !!this.cfg.open }));
        })
      );
      if (!pool.length) return null;
      let pl;
      if (st.keyOrder === 'random' || seg.unitId === 'ALL') {
        if (!ss.keyBag || !ss.keyBag.length) {
          ss.keyBag = pool.slice().sort(() => Math.random() - 0.5);
          if (ss.last && ss.keyBag.length > 1 && ss.keyBag[ss.keyBag.length - 1].id === ss.last) ss.keyBag.unshift(ss.keyBag.pop());
        }
        pl = ss.keyBag.pop();
        // never the same key or the same shape twice in a row (Mixed and Mix quality can hold one key more than
        // once), and never three keys in a row a semitone apart, like A, Bb, B (Yash, 2026-12-14).
        // Prefer a placement that passes both; fall back to one that passes the key rule, then one that changes the key.
        const semi = (a, b) => a != null && b != null && (mod(a - b, 12) === 1 || mod(b - a, 12) === 1);
        const keyOK = x => (ss.lastKey == null || x.key !== ss.lastKey) && !(semi(ss.lastKey, ss.prevKey) && semi(x.key, ss.lastKey));
        const fresh = x => keyOK(x) && (ss.lastUnit == null || x.unit !== ss.lastUnit);
        if (!fresh(pl)) {
          let j = ss.keyBag.findIndex(fresh);
          if (j < 0 && !keyOK(pl)) j = ss.keyBag.findIndex(keyOK);
          if (j < 0 && pl.key === ss.lastKey) j = ss.keyBag.findIndex(x => x.key !== ss.lastKey);
          // the bag is down to repeats: refill it from the whole pool
          if (j < 0 && pool.some(fresh)) {
            ss.keyBag.push(pl);
            const extra = pool.filter(fresh).sort(() => Math.random() - 0.5);
            ss.keyBag.unshift(...extra);
            j = 0;
          }
          if (j < 0 && !keyOK(pl) && pool.some(keyOK)) {
            ss.keyBag.push(pl);
            const extra = pool.filter(keyOK).sort(() => Math.random() - 0.5);
            ss.keyBag.unshift(...extra);
            j = 0;
          }
          if (j >= 0) {
            const alt = ss.keyBag.splice(j, 1)[0];
            ss.keyBag.push(pl);
            pl = alt;
          }
        }
      } else {
        // with Mix quality, walk every major key, then every minor one, so a key never repeats back to back
        const sorted = pool
          .slice()
          .sort(
            st.keyOrder === 'fifths'
              ? (a, b) => (a.q < b.q ? -1 : a.q > b.q ? 1 : 0) || ((a.key * 7) % 12) - ((b.key * 7) % 12)
              : (a, b) => (a.q < b.q ? -1 : a.q > b.q ? 1 : 0) || a.key - b.key
          );
        ss.walk = (ss.walk == null ? -1 : ss.walk) + 1;
        pl = sorted[ss.walk % sorted.length];
      }
      ss.last = pl.id;
      ss.prevKey = ss.lastKey;
      ss.lastKey = pl.key;
      ss.lastUnit = pl.unit;
      ss.block = { left: (BLOCK[kind] || 3) - 1, pl };
      return pl;
    }
    // ---------------------------------------------------------------- prompts
    newPrompt() {
      if (this.status !== 'running') return;
      const seg = this.seg,
        spec = this.specOf(seg),
        ss = this.segState[this.segIdx];
      if ((ss.replay && !ss.prompts.length) || (!ss.replay && this.budgetDone() && ss.n >= 1)) return this.endSegment();
      // Sweeps run in three parts: low to high, then high to low, then mixed. A banner marks each switch.
      if (spec.kind === 'sweep' && !ss.replay && seg.count) {
        const third = Math.max(1, Math.round(seg.count / 3)),
          ph = ss.n < third ? 'up' : ss.n < 2 * third ? 'down' : 'mix';
        if (ss.sweepPhase !== ph) {
          ss.sweepPhase = ph;
          this.view.transition = SWEEP_BANNER[ph];
          this.emit();
          this.after(1500, () => {
            this.view.transition = null;
            this.newPrompt();
          });
          return;
        }
      }
      let pl,
        deg,
        desc = null;
      if (ss.replay) {
        desc = ss.prompts.shift();
        const blendSweep = spec.kind === 'sweep' && desc.u !== 'ALL' && !CT.singleShape(desc.u);
        pl =
          (!blendSweep &&
            CT.placement(desc.u === 'ALL' ? 'C' : desc.u, desc.k, desc.q, { limit: CT.limitFor(this.settings), open: !!this.cfg.open })) ||
          this.pickPlacement(seg, spec.kind);
        deg = desc.g;
      } else {
        pl = this.pickPlacement(seg, spec.kind);
        if (!pl) {
          this.view.notice = 'No usable positions for this setup. Try another instrument limit or shape.';
          this.emit();
          return;
        }
        const degs = spec.degs || ['R', '3', '5'];
        deg =
          spec.kind === 'task'
            ? spec.tasks.join('')
            : degs.length > 1
              ? weightedPick(degs, weightsFor(seg.unitId, degs, this.settings.speedMs))
              : degs[0];
        if (spec.kind === 'name') deg = null;
      }
      const p = (this.prompt = {
        kind: spec.kind,
        mode: spec.mode,
        pl,
        deg,
        t0: nowMs(),
        found: new Set(),
        wrong: 0,
        resolved: false,
        phase: 'tap',
        wrongCells: [],
        desc: null
      });
      if (spec.kind === 'task') {
        p.order = spec.tasks.slice();
        p.phaseIdx = 0;
        p.phaseWrong = 0;
        p.phaseT = nowMs();
        p.qn = ss.n + 1;
        p.targets = pl.tones.filter(t => p.order.indexOf(t.deg) >= 0);
        p.deg = p.order[0];
        p.desc = { u: pl.unit, k: pl.key, q: pl.q, g: deg, tk: spec.key };
      } else if (spec.kind === 'name') {
        const tone =
          desc && desc.tone
            ? pl.tones.find(t => t.s === desc.tone[0] && t.f === desc.tone[1])
            : weightedPick(
                pl.tones,
                pl.tones.map(t => weightsFor(seg.unitId, [t.deg], this.settings.speedMs)[0])
              );
        p.tone = tone;
        p.deg = tone.deg;
        p.targets = [tone];
        p.phase = 'answer';
        p.desc = { u: pl.unit, k: pl.key, q: pl.q, g: tone.deg, tone: [tone.s, tone.f] };
      } else if (spec.kind === 'build') {
        p.targets = pl.tones.slice();
        p.deg = 'M';
        p.desc = { u: pl.unit, k: pl.key, q: pl.q, g: 'M' };
      } else if (spec.kind === 'sweep') {
        p.targets = CT.tonesByDeg(pl, deg);
        p.phase = 'sweep';
        p.expected = CT.sortedUniqueMidi(p.targets);
        const dir = desc && desc.dir ? desc.dir : ss.sweepPhase === 'down' ? 'down' : ss.sweepPhase === 'mix' ? pick(['up', 'down']) : 'up';
        p.dirs = [dir];
        p.dirIdx = 0;
        p.seqIdx = 0;
        p.sweepErr = 0;
        p.sweepT = nowMs();
        p.noteMs = [];
        this.clockSync();
        this.startSweepTimer();
        p.desc = { u: pl.unit, k: pl.key, q: pl.q, g: deg, dir };
      } else {
        p.targets = CT.tonesByDeg(pl, deg);
        p.desc = { u: pl.unit, k: pl.key, q: pl.q, g: deg };
        if (spec.mode === 'play') {
          p.phase = 'play';
          this.startPlayPhase();
        }
      }
      p.targetPCs = deg && deg !== 'M' && spec.kind !== 'task' ? [degPC(pl.key, p.deg, pl.q)] : [];
      if (spec.mode === 'screen' && SCREEN_KINDS[spec.kind]) {
        p.timed = true;
        p.nNotes = p.targets.length;
        p.pend = [];
        p.allowMs = CT.screenAllowMs(p.nNotes, this.settings.screenTime);
        if (p.allowMs) p.tLimit = this.after(p.allowMs + CT.SCREEN_GRACE_MS + 20, () => this.screenTimeout());
      }
      ss.used.push(p.desc);
      this.setView();
      this.afterPromptShown();
    }
    setView() {
      const p = this.prompt,
        pl = p.pl,
        spec = this.specOf(this.seg),
        v = this.view;
      v.pl = pl;
      v.deg = p.deg;
      v.phase = p.phase;
      v.targets = p.targets;
      v.found = Array.from(p.found);
      v.wrongCells = p.wrongCells;
      v.kind = spec.kind;
      v.mode = spec.mode;
      v.tone = p.tone || null;
      v.promptNo = this.segState[this.segIdx].n + 1;
      v.feedback = null;
      v.selfGrade = false;
      v.listening = false;
      v.detected = v.detected || null;
      v.revealed = false;
      v.resolved = false;
      const q = pl.q,
        w = CT.degWord(p.deg, q),
        wp = CT.degWordPlural(p.deg, q);
      v.sub = pl.label + '  ·  ' + pl.shapeLabel;
      if (spec.kind === 'task') {
        const od = p.order,
          d0 = od[p.phaseIdx];
        v.text = 'Find all the ' + CT.degWordPlural(d0, q);
        v.task = { order: od, idx: p.phaseIdx, labels: od.map(d => CT.degWordPlural(d, q)) };
      } else if (spec.kind === 'degree') {
        if (spec.mode === 'screen') v.text = 'Find the ' + wp;
        else if (spec.mode === 'play') {
          v.text = 'Play a ' + w;
          v.listening = this.inputMode === 'mic';
          v.selfGrade = this.inputMode === 'self';
        }
      } else if (spec.kind === 'name') v.text = 'What is this note?';
      else if (spec.kind === 'build') v.text = 'Tap every chord tone';
      else if (spec.kind === 'sweep') {
        v.text = 'Play the ' + wp + (p.dirs[p.dirIdx] === 'up' ? ', low to high' : ', high to low');
        v.listening = this.inputMode === 'mic';
        v.selfGrade = this.inputMode === 'self';
        v.seq = this.sweepSeq(p).map(m => CT.noteNameFlat(m));
        v.seqIdx = p.seqIdx;
        v.dir = p.dirs[p.dirIdx];
      }
      v.noteCount = p.targets.length;
      v.allowMs = p.timed ? p.allowMs : null;
      this.emit();
    }
    afterPromptShown() {
      /* hook */
    }
    startPlayPhase() {
      const p = this.prompt;
      p.tPlay = nowMs();
      p.wrongNotes = [];
      p.phase = 'play';
      this.clockSync();
      p.to = this.after(KNOB.playTimeout, () => {
        if (!p.resolved) this.finishPlay(false, null);
      });
    }
    clockSync() {
      if (this.env.ctx) this.clockOff = nowMs() - this.env.ctx.currentTime * 1000;
    }
    // ---- screen taps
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
        this.view.lastTap = { s, f, ok: true, t: nowMs() };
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
        this.view.lastTap = { s, f, ok: false, t: nowMs() };
        this.view.wrongCells = p.wrongCells;
        // Screen: a wrong tap ends the prompt and moves on (Yash, 2026-12-16); notes found so far keep their points
        if (p.timed) return this.screenEnd(false);
      }
      this.emit();
    }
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
    }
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
    }
    completePhase(need) {
      const p = this.prompt,
        d0 = p.order[p.phaseIdx],
        ms = Math.round(nowMs() - p.phaseT);
      const tone = need[0];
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
    }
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
    }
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
    }
    // ---- mic notes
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
    }
    selfGrade(ok) {
      const p = this.prompt;
      if (this.land && this.land.ask) {
        return this.landSelfGrade(ok);
      }
      if (!p || p.resolved) return;
      if (p.kind === 'degree' && p.phase === 'play') this.finishPlay(ok, Math.round(nowMs() - p.tPlay), true);
      else if (p.kind === 'sweep') this.sweepSelf(ok);
    }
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
    }
    // ---- sweeps
    // One direction per prompt, every note of the degree once, in exact octaves.
    sweepSeq(p) {
      return p.dirs[p.dirIdx] === 'up' ? p.expected : p.expected.slice().reverse();
    }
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
    }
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
    }
    sweepSelf(ok) {
      this.finishSweepDir(ok, true);
    }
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
    }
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
    }
    // Past the allowance plus the grace second the prompt is worth nothing: log every degree group with 0 and move on.
    screenTimeout() {
      const p = this.prompt;
      if (!p || p.resolved || !p.timed || this.status !== 'running') return;
      this.screenEnd(true);
    }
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
    }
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
    persistSoft() {
      const ss = this.segState[this.segIdx];
      if (ss.n % 3 === 0) this.persist();
    }

    // Landing methods (land*, buildLoopFor) live in 06b_land.js.

    // ---------------------------------------------------------------- finish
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
        if (spec.kind === 'jam') {
          results.push({ title: seg.title || 'Jam', n: 0, jam: true, sec: Math.round(this.segState[i].usedMs / 1000) });
          return;
        }
        const ev = CT.evalSegment(spec, atts, st);
        const r = {
          unitId: seg.unitId,
          stepKey: seg.stepKey,
          title: seg.title || spec.title,
          role: seg.role,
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

  Object.assign(CT, { Session, Metro, degPC });
  if (typeof module !== 'undefined') module.exports = CT;
})();
