// Choosing the next prompt: which position, key and chord tone to ask for.
(function () {
  const { mod, clamp, pick, nowMs } = CT.util;

  // prompts in a row that share one placement. Screen drills (task, name, build) move every prompt so a
  // repeated slice of neck can't be answered from memory.
  const BLOCK = { degree: 1, name: 1, build: 1, sweep: 1, land: 2, task: 1 };

  const SWEEP_BANNER = { up: '↑  Low to high', down: '↓  High to low', mix: '↕  Mixed directions' };

  // Screen (tap) prompts are timed: n notes get max(1, n + offset) seconds for full credit, up to 1 s more for half
  const SCREEN_KINDS = { task: 1, build: 1, name: 1, degree: 1 };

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

  Object.assign(CT.Session.prototype, {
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
    },

    newPrompt() {
      if (this.status !== 'running') return;
      const seg = this.seg,
        spec = this.specOf(seg),
        ss = this.segState[this.segIdx];
      if ((ss.replay && !ss.prompts.length) || (!ss.replay && this.countDone() && ss.n >= 1)) return this.endSegment();
      // Sweeps run in three parts: low to high, then high to low, then mixed. A banner marks each switch.
      if (spec.kind === 'sweep' && !ss.replay) {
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
    },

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
      v.detected = null; // the note heard for the last prompt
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
      v.allowMs = p.timed ? p.allowMs : null;
      this.emit();
    },

    afterPromptShown() {
      /* hook */
    }
  });

  Object.assign(CT, { degPC });
})();
