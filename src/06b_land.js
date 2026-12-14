'use strict';
// Landing drills (backing-track loop): Session methods split from 06_session.js
// and mixed into CT.Session.prototype. Build order (06 then 06b) matters.
var CT = (typeof CT !== 'undefined') ? CT : {};
(function () {
  const nowMs = () => (typeof performance !== 'undefined' ? performance.now() : Date.now());
  const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
  const mod = (n, m) => ((n % m) + m) % m;
  const pick = a => a[Math.floor(Math.random() * a.length)];
  const degPC = CT.degPC;
  Object.assign(CT.Session.prototype, {
    landInit() {
      const spec = this.specOf(this.seg), st = this.settings, ss = this.segState[this.segIdx];
      const rung = spec.rung || 1, style = this.cfg.style;
      const tiers = CT.progressStore.tiers();
      const tier = this.cfg.tierOverride != null ? this.cfg.tierOverride : CT.tierOf(tiers, this.seg.unitId, rung);
      this.tiersBefore[CT.tierKey(this.seg.unitId, rung)] = tier;
      const tempo = this.cfg.tempo ? this.cfg.tempo : CT.tempoFor(style, rung, tier, st.tempoAdj);
      const variety = st.variety === 'auto' ? (this.cfg.gated && rung === 1 && spec.plan === 'fixed' ? 0 : 1) : +st.variety;
      this.land = {
        rung, spec, tempo, tier, spb: 60 / tempo, running: false, loopIdx: ss.loops || 0, bars: [], events: [], curLoop: null, nextLoop: null,
        variety, richness: st.richness, swing: st.swing >= 0 ? st.swing : CT.STYLES[style].swing, jam: spec.kind === 'jam', targetLoops: 0, ask: null, evalQ: [], lastDeg: null, endAt: null
      };
      const loopSec = this.land.spb * 4 * (rung === 1 ? st.loopBars : (rung === 2 ? 4 : (rung === 3 ? 4 : 4 * st.barsEach)));
      this.land.loopSec = loopSec;
      this.land.targetLoops = Math.max(3, Math.round(this.seg.sec / loopSec));
      if (this.seg.loops) this.land.targetLoops = this.seg.loops;
      this.land.loopsBudget = this.land.targetLoops;
    },
    buildLoopFor(idx) {
      const L = this.land, st = this.settings, ss = this.segState[this.segIdx];
            // key block: new placement every 2 loops
      let pl;
      if (idx % 2 === 0 || !L.curPl) { ss.block = null; pl = this.pickPlacement(this.seg, 'land'); L.curPl = pl; }
      else pl = L.curPl;
      if (!pl) return null;
      const loop = CT.buildLoop({ rung: L.rung, quality: pl.q, key: pl.key, variety: L.variety, richness: L.richness, loopBars: st.loopBars, barsEach: st.barsEach, sess: this.sessBand });
      loop.pl = pl; loop.idx = idx;
      // landings and their targets
      let bar = 0; loop.landings = [];
      loop.chords.forEach((c, ci) => {
        c.startBar = bar; if (c.land) loop.landings.push({ chordIdx: ci, bar });
        bar += c.bars;
      });
      let degs = [];
      loop.landings.forEach(l => {
        let d;
        if (L.spec.plan === 'fixed') d = L.spec.deg;
        else { do { d = pick(['R', '3', '5']); } while (d === L.lastDeg && Math.random() < 0.7); }
        L.lastDeg = d; l.deg = d; degs.push(d);
      });
      loop.plan = degs;
      return loop;
    },
    landStart(isResume) {
      const L = this.land, env = this.env, st = this.settings, ctx = env.ctx;
      if (!ctx) return;
      const style = this.cfg.style;
      const micMode = this.inputMode === 'mic';
      let keysGain = 1;
      if (micMode && st.keysWithMic === 'quiet') keysGain = 0.4; if (micMode && st.keysWithMic === 'off') keysGain = 0;
      const band = env.band; band.open({ style, levels: st.levels, mute: st.mute, brightness: st.brightness, reverb: st.reverb, vinyl: st.vinyl, keysGain, variety: L.variety });
      band.form = Math.floor(Math.random() * 4);
      if (micMode && env.mic) env.mic.setMinGate(CT.bleedGate(st));
      L.running = true; L.events = []; L.bars = []; L.evalQ = []; L.ask = null; L.curLoop = null; L.nextLoop = null; L.prevLoop = null; L.curPl = isResume ? L.curPl : null;
      L.nextBarT = ctx.currentTime + 0.35; L.countIn = this.settings.countIn; L.barCounter = 0; L.loopStartBar = 0; L.loopBarIdx = 0;
      L.curLoop = this.buildLoopFor(L.loopIdx);
      if (!L.curLoop) { this.view.notice = 'No usable positions for this setup.'; L.running = false; return this.emit(); }
      L.nextLoop = L.loopIdx + 1 < L.loopsBudget ? this.buildLoopFor(L.loopIdx + 1) : null; this.clockSync();
      this.view.kind = L.jam ? 'jam' : 'land'; this.view.phase = 'land'; this.view.pl = L.curLoop.pl;
      this.view.land = { tempo: L.tempo, rung: L.rung, plan: L.spec.plan };
      if (this.landTimer) clearInterval(this.landTimer);
      this.landTimer = setInterval(() => this.landTick(), 25);
      this.emit();
    },
    landPause() {
      const L = this.land; if (!L) return;
      L.running = false; if (this.landTimer) clearInterval(this.landTimer); this.landTimer = null;
      this.env.band.close();
      // the loop in progress is replayed from its start
      this.segState[this.segIdx].loops = L.loopIdx;
    },
    landStop() {
      const L = this.land; if (!L) return;
      L.running = false; if (this.landTimer) clearInterval(this.landTimer); this.landTimer = null;
      if (this.env.band) this.env.band.close(); this.land = null;
    },
    landTick() {
      const L = this.land, ctx = this.env.ctx; if (!L || !L.running || this.status !== 'running') return;
      const now = ctx.currentTime;
      // schedule bars ahead
      let guard = 0;
      while (L.nextBarT - now < 0.4 && guard++ < 4) {
        if (L.ending) break;
        this.landScheduleBar();
      }
      // reveals + evaluation
      for (const ev of L.events) {
        if (ev.state === 'pending' && now >= ev.evalAt) this.landEvaluate(ev);
      }
      // advance view
      const cur = this.landCurrentBar(now);
      this.view.land.cur = cur ? { loopIdx: cur.loopIdx, bar: cur.barInLoop, countIn: cur.countIn, chordIdx: cur.chordIdx } : null;
      if (L.ending && !L.events.some(e => e.state === 'pending') && now > L.endAt) { this.landFinishSegment(); }
    },
    landScheduleBar() {
      const L = this.land, st = this.settings, ctx = this.env.ctx, band = this.env.band, spb = L.spb;
      const t0 = L.nextBarT;
      if (L.countIn) {
        band.scheduleBar({ t0, spb, chord: L.curLoop.chords[0], next: L.curLoop.chords[0], countIn: true, swing: L.swing });
        L.countInT = t0; L.bars.push({ t0, countIn: true, loopIdx: L.loopIdx, barInLoop: -1 });
        L.countIn = false; L.nextBarT = t0 + 4 * spb; return;
      }
      const loop = L.curLoop, b = L.loopBarIdx;
      if (b === 0) { loop.startT = t0; if (!L.nextLoop && L.loopIdx + 1 < L.loopsBudget) L.nextLoop = this.buildLoopFor(L.loopIdx + 1); }
      // find chord for this bar
      let ci = 0; for (let i = 0; i < loop.chords.length; i++) if (b >= loop.chords[i].startBar) ci = i;
      const chord = loop.chords[ci], barIn = b - chord.startBar, left = chord.bars - barIn;
      let nextChord;
      if (b + 1 < loop.bars) { const nb = b + 1; let nci = 0; for (let i = 0; i < loop.chords.length; i++) if (nb >= loop.chords[i].startBar) nci = i; nextChord = loop.chords[nci]; }
      else {
        if (!L.nextLoop && L.loopIdx + 1 < L.loopsBudget) L.nextLoop = this.buildLoopFor(L.loopIdx + 1);
        nextChord = L.nextLoop ? L.nextLoop.chords[0] : loop.chords[0];
      }
      // landing event at chord start
      const landing = loop.landings.find(l => l.bar === b);
      if (landing && !L.jam) {
        const target = L.spec.plan === 'fixed' ? landing.deg : landing.deg;
        const idealB = t0, offFrac = CT.swingFrac(L.swing, spb), idealA = t0 - spb * (1 - offFrac);
        const ev = { t: t0, idealA, deg: target, chord, loopIdx: L.loopIdx, bar: b, state: 'pending', pl: loop.pl, evalAt: t0 + spb * 0.75, mode: st.timing, spb, plan: L.spec.plan, key: loop.pl.key, q: loop.pl.q, revealAt: L.spec.plan === 'live' ? t0 - 2 * spb : -1 };
        ev.pcs = [degPC(chord.root, target, chord)];
        L.events.push(ev);
        // sustain landing chord
      }
      const sustain = !!landing || (chord.land && barIn === 0 && chord.bars > 1);
      band.cfg.variety = L.variety;
      band.scheduleBar({ t0, spb, chord, next: nextChord, barIn, chordBarsLeft: left, sustain: !!landing && chord.bars >= 1 && L.rung !== 4 ? true : (L.rung === 4 ? barIn === 0 && Math.random() < 0.3 : false), swing: L.swing, brush: Math.random() < 0.25, walking: L.tempo < 200 && (L.variety > 0 ? Math.random() < 0.6 : (this.sessBand.walk = this.sessBand.walk == null ? Math.random() < 0.5 : this.sessBand.walk)) });
      L.bars.push({ t0, loopIdx: L.loopIdx, barInLoop: b, chordIdx: ci, countIn: false });
      if (L.bars.length > 24) L.bars.shift();
      L.loopBarIdx++; L.nextBarT = t0 + 4 * spb;
      if (L.loopBarIdx >= loop.bars) {
        // loop complete
        this.segState[this.segIdx].loops = L.loopIdx + 1;
        L.loopIdx++; L.loopBarIdx = 0; L.prevLoop = L.curLoop;
        if (L.loopIdx >= L.loopsBudget || (this.budgetDone() && L.loopIdx >= 3 && !L.jam) || (L.jam && this.budgetDone())) {
          L.ending = true; L.endAt = L.nextBarT + 0.2; return;
        }
        L.curLoop = L.nextLoop || this.buildLoopFor(L.loopIdx); L.nextLoop = null;
        if (!L.curLoop) { L.ending = true; L.endAt = L.nextBarT; }
        else this.persistSoft();
      }
    },
    landCurrentBar(now) {
      const L = this.land; let cur = null;
      for (const b of L.bars) if (now >= b.t0) cur = b;
      return cur;
    },
    landSnapshot() {
      const L = this.land, ctx = this.env.ctx; if (!L) return null;
      const now = ctx.currentTime, cur = this.landCurrentBar(now), spb = L.spb;
      const beat = cur ? clamp((now - cur.t0) / spb, 0, 3.999) : null;
      const loops = [L.prevLoop, L.curLoop, L.nextLoop].filter(Boolean), targets = [];
      let prevEnd = null;
      loops.forEach(loop => {
        let base = loop.startT;
        if (base == null) base = prevEnd != null ? prevEnd : (loop === L.curLoop && L.countInT != null ? L.countInT + 4 * spb : null);
        prevEnd = base == null ? null : base + loop.bars * 4 * spb;
        loop.viewBase = base;
        if (base == null) return;
        loop.landings.forEach(l => {
          const t = base + l.bar * 4 * spb, ev = L.events.find(e => e.loopIdx === loop.idx && e.bar === l.bar);
          targets.push({ loopIdx: loop.idx, bar: l.bar, t, deg: l.deg, chord: loop.chords[l.chordIdx], ev, hidden: L.spec.plan === 'live' && now < t - 2 * spb });
        });
      });
      targets.sort((a, b) => a.t - b.t);
      const nextTarget = targets.find(t => t.t > now - spb * 0.8) || null;
      let loop = L.curLoop;
      if (cur && !cur.countIn) loop = loops.find(l => l.idx === cur.loopIdx) || L.curLoop;
      return { now, cur, beat, spb, tempo: L.tempo, loop, loops, countInT: L.countInT, swing: L.swing, targets, nextTarget, countIn: !!(cur && cur.countIn), ask: L.ask, jam: L.jam, plan: L.spec.plan, rung: L.rung, loopIdx: L.loopIdx, loopsTotal: L.loopsBudget };
    },
    landEvaluate(ev) {
      const L = this.land, spb = ev.spb;
      ev.state = 'done';
      const mode = ev.mode;
      const winA = [ev.idealA - 0.3 * spb, ev.idealA + 0.3 * spb], winB = [ev.t - 0.35 * spb, ev.t + 0.6 * spb];
      const inWin = n => (mode === 'beat' && n.t >= winB[0] && n.t <= winB[1]) || (mode === 'anticip' && n.t >= winA[0] && n.t <= winA[1]) || (mode === 'either' && n.t >= winA[0] && n.t <= winB[1]);
      const notes = this.notes.filter(inWin);
      const strict = this.settings.strictOctave;
      const matchRange = ev.pl.tones.map(t => t.midi);
      const okNote = n => ev.pcs.indexOf(mod(n.midi, 12)) >= 0 && (!strict || (n.midi >= Math.min.apply(null, matchRange) && n.midi <= Math.max.apply(null, matchRange)));
      const good = notes.filter(okNote);
      const micMode = this.inputMode === 'mic';
      const spec = this.seg;
      if (this.inputMode === 'off') { ev.state = 'skipped'; this.segState[this.segIdx].n++; this.segState[this.segIdx].used.push({ u: this.seg.unitId, k: ev.key, q: ev.q, g: ev.deg }); return; }
      if (!micMode) {
        // self grading: ask once the landing has passed
        L.ask = ev; ev.state = 'ask'; ev.askUntil = ev.t + spb * 5; this.view.ask = true; this.emit();
        this.after(spb * 4.2 * 1000, () => { if (ev.state === 'ask') { ev.state = 'skipped'; L.ask = null; this.view.ask = false; this.emit(); } });
        return;
      }
      let rec;
      if (good.length) {
        let best = null, bd = 1e9;
        good.forEach(n => { [ev.t, ev.idealA].forEach((ideal, k) => { if (mode === 'beat' && k === 1) return; if (mode === 'anticip' && k === 0) return; const d = Math.abs(n.t - ideal); if (d < bd) { bd = d; best = { n, ideal, k }; } }); });
        const off = Math.round((best.n.t - best.ideal) * 1000);
        ev.result = { ok: true, off, an: best.k === 1 ? 'a' : 'b', note: CT.noteName(best.n.midi) };
        rec = { c: 1, off, an: ev.result.an };
      } else {
        const wrong = notes.length ? notes[0] : null;
        ev.result = { ok: false, note: wrong ? CT.noteName(wrong.midi) : null };
        rec = { c: 0, p: wrong ? mod(wrong.midi - ev.chord.root, 12) : undefined, an: mode === 'anticip' ? 'a' : 'b' };
      }
      this.landRecord(ev, rec, 'mic');
    },
    landSelfGrade(ok) {
      const L = this.land, ev = L && L.ask; if (!ev) return;
      ev.state = 'done'; L.ask = null; this.view.ask = false;
      ev.result = { ok, self: true };
      this.landRecord(ev, { c: ok ? 1 : 0, an: this.settings.timing === 'anticip' ? 'a' : 'b' }, 'self');
    },
    landRecord(ev, rec, how) {
      const L = this.land, ss = this.segState[this.segIdx];
      CT.log.add(Object.assign({ t: Date.now(), s: this.id, sg: this.segIdx, d: 'land', u: this.seg.unitId, k: ev.key, q: ev.q === 'minor' ? 'm' : 'M', g: ev.deg, i: how, ins: this.settings.instrument, step: this.seg.stepKey || null, st: this.cfg.style, tp: L.tempo, rung: L.rung, ch: ev.chord.roman, lp: ev.loopIdx, n: 1, e: rec.c ? 0 : 1 }, rec));
      ss.n++;
      ss.used.push({ u: this.seg.unitId, k: ev.key, q: ev.q, g: ev.deg });
      this.view.feedback = { ok: !!rec.c, text: ev.result && ev.result.ok ? (CT.degWord(ev.deg, ev.q) + ' ' + (ev.result.off == null ? '' : (Math.abs(ev.result.off) <= 40 ? 'on time' : (ev.result.off < 0 ? Math.abs(ev.result.off) + ' ms early' : ev.result.off + ' ms late')))) : (ev.result && ev.result.note ? 'Played ' + ev.result.note : 'Missed'), t: nowMs() };
      this.emit();
    },
    landFinishSegment() {
      const L = this.land; if (!L || L.finishing) return; L.finishing = true;
      this.landStop(); this.endSegment();
    }
  });
})();
