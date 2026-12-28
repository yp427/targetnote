'use strict';
// Playing a lead sheet: the band follows the song's form (repeats, endings, D.S./D.C., coda) bar by bar.
// In practice mode beat 1 of every bar (or of every other bar) is a landing: a chord tone to sound on that
// beat, heard through the mic. Lead sheet practice is Guitar only. The landing window and the
// 170 ms on-time rule are the same as the loop drills.
(function () {
  const S = CT.songs,
    mod = (n, m) => ((n % m) + m) % m;
  const pick = a => a[Math.floor(Math.random() * a.length)];
  const INT = (c, d) => (d === 'R' ? 0 : d === '3' ? c.third : d === '5' ? c.fifth : c.seventh);
  function tonesIn(c, lo, hi, degs) {
    const out = [];
    for (let s = 0; s < 6; s++)
      for (let f = Math.max(0, lo); f <= hi; f++) {
        const midi = CT.OPEN[s] + f,
          d = mod(midi - c.root, 12);
        const deg = degs.find(g => INT(c, g) != null && mod(INT(c, g), 12) === d);
        if (deg) out.push({ s, f, deg, midi });
      }
    return out;
  }
  class SongRun {
    // o: { mode: 'listen'|'practice', path: 'guitar', degs, plan: 'announced'|'live', landOn: 'bar'|'bar2',
    //      unit, follow, tempo, style, meter ('' = as written), repeats, transpose, flats, fromItem }
    constructor(song, o, env) {
      this.song = song;
      this.o = o;
      this.env = env;
      this.id = 'song-' + Date.now().toString(36);
      this.status = 'idle';
      this.notes = [];
      this.events = [];
      this.view = {};
      this.inputMode = o.mode === 'practice' ? 'mic' : 'none';
      this.build();
    }
    get st() {
      return this.env.getSettings();
    }
    build() {
      // Loop: the song keeps going chorus after chorus until stopped (tick() adds the next chorus in time)
      const o = this.o,
        tl = S.songTimeline(this.song, {
          transpose: o.transpose,
          flats: o.flats,
          repeats: o.loop ? Math.max(1, o.loopReps || 1) : o.repeats
        });
      this.tl = tl;
      this.items = tl.list;
      this.spb = 60 / o.tempo;
      // each bar plays in the time signature on the chart. A choice in the band pop-up for this song turns
      // every bar into one bar of that meter, chord changes kept in place.
      this.items.forEach(it => {
        const M = CT.meterFor(it.ts, o.meter);
        if (!o.meter && M.id === '4/4') return;
        it.segs = CT.remapSegs(it.segs, it.beats, M);
        it.beats = M.beats;
        it.meter = M;
      });
      this.cum = [0];
      this.items.forEach((it, k) => {
        this.cum.push(this.cum[k] + it.beats);
      });
      this.items.forEach(it =>
        it.segs.forEach(s => {
          s.band = CT.bandChord(s.chord);
        })
      );
      this.planEnding();
      this.lands = [];
      if (o.mode !== 'practice') return;
      const st = this.st,
        limit = CT.limitFor(st),
        ki = S.keyInfo(this.song.key);
      const keyPC = mod(ki.pc + (o.transpose || 0), 12),
        keyQ = ki.minor ? 'minor' : 'major';
      const keyPl = {};
      const unitsAll = CT.UNITS.map(u => u.id);
      // one landing per bar, on beat 1 (Yash: more than one target a bar is too much); 'bar2' lands every other bar
      let lastDeg = null;
      this.items.forEach((it, k) => {
        if (o.landOn === 'bar2' && k % 2) return;
        const sg = it.segs[0],
          c = sg && sg.chord,
          beat = this.cum[k];
        if (!c || c.root == null) return;
        const avail = o.degs.filter(d => d === 'R' || d === '5' || (d === '3' && c.third != null) || (d === '7' && c.seventh != null));
        if (!avail.length) return;
        let deg = pick(avail);
        if (avail.length > 1 && deg === lastDeg && Math.random() < 0.7) deg = pick(avail.filter(d => d !== deg));
        lastDeg = deg;
        const unit = o.unit === 'ALL' ? pick(unitsAll) : o.unit,
          q = c.third === 3 ? 'minor' : 'major';
        let win;
        if (o.follow) win = CT.movePlacement(unit, c.root, q, { limit });
        else
          win = keyPl[unit] = keyPl[unit] || CT.placement(unit, keyPC, keyQ, { limit }) || CT.movePlacement(unit, keyPC, keyQ, { limit });
        const showDegs = ['R', '3', '5'].concat(o.degs.indexOf('7') >= 0 ? ['7'] : []);
        const tones = tonesIn(c, win.lo, win.hi, showDegs);
        const pl = {
          key: c.root,
          q,
          lo: win.lo,
          hi: win.hi,
          parts: win.parts,
          tones,
          unit,
          shapeLabel: win.shapeLabel,
          label: S.chordText(c),
          follow: !!o.follow
        };
        this.lands.push({ k, b: 0, beat, chord: c, deg, pcs: [mod(c.root + INT(c, deg), 12)], pl, state: 'pending', name: S.chordText(c) });
      });
    }
    // The song ends on the tonic, left ringing. If the last chord already is the tonic it rings where it
    // starts; otherwise (a song that ends on a turnaround, like Satin Doll) the band adds a bar of I.
    planEnding() {
      const last = this.items.length - 1,
        it = this.items[last];
      this.ending = null;
      this.ringSec = 0;
      if (!it || this.o.loop) return;
      const first = this.items.map(x => x.segs.find(s => s.chord && s.chord.root != null)).find(Boolean);
      const tonic = CT.tonicChord(this.song, this.o.transpose, first && first.chord);
      if (!tonic) return;
      const seg = it.segs[it.segs.length - 1],
        lastC = seg && seg.chord;
      const inPlace = !!(lastC && lastC.root === tonic.root);
      this.ending = inPlace
        ? { k: last, b: seg.b, band: seg.band, inPlace: true }
        : { k: last, b: it.beats, band: CT.bandChord(tonic), inPlace: false };
      this.ringSec = Math.min(7, Math.max(4, 6 * this.spb));
      this.endBeat = this.cum[last] + this.ending.b;
    }
    timeOf(k) {
      return this.base + (this.cum[k] - this.cum[this.k0]) * this.spb;
    }
    tOfBeat(beat) {
      return this.base + (beat - this.cum[this.k0]) * this.spb;
    }
    async start(fromK) {
      const env = this.env,
        st = this.st,
        ctx = env.ctx,
        o = this.o;
      // iOS can leave a context 'interrupted' with a resume() that never settles; don't let that stop playback
      if (ctx.state !== 'running') {
        try {
          await Promise.race([ctx.resume(), new Promise(r => setTimeout(r, 300))]);
        } catch (e) {}
      }
      const mic = this.inputMode === 'mic';
      if (mic && !this.micOff) {
        try {
          await env.mic.start();
          this.micOff = env.mic.onNote(n => this.onNote(n));
          env.mic.onFail = () => this.micDown('Microphone stopped');
          env.mic.setMinGate(CT.bleedGate(st));
        } catch (e) {
          this.micDown('Microphone not working');
        }
      }
      this.openBand(env.band);
      this.k0 = Math.max(0, Math.min(this.items.length - 1, fromK || 0));
      this.next = this.k0;
      const cb = this.items[this.k0] ? this.items[this.k0].beats : 4;
      this.hasCountIn = st.countIn !== false;
      this.countInT = ctx.currentTime + 0.3;
      this.base = this.countInT + (this.hasCountIn ? cb * this.spb : 0);
      if (this.hasCountIn)
        env.band.songBar({
          countIn: true,
          t0: this.countInT,
          spb: this.spb,
          beats: cb,
          meter: this.items[this.k0] && this.items[this.k0].meter
        });
      if (this.hasCountIn && CT.countIn)
        CT.countIn.start({
          t0: this.countInT,
          spb: this.spb,
          beats: cb,
          meter: this.items[this.k0] && this.items[this.k0].meter,
          clock: () => CT.heardTime(ctx),
          alive: () => this.status === 'running'
        });
      this.lands.forEach(l => {
        if (l.k >= this.k0 && l.state !== 'done') {
          l.state = 'pending';
          l.result = null;
        }
      });
      this.status = 'running';
      this.swing = CT.swingFor(o.style);
      this.clockOff = performance.now() - ctx.currentTime * 1000;
      clearInterval(this.timer);
      this.timer = setInterval(() => this.tick(), 25);
      this.emit();
    }
    openBand(band) {
      const st = this.st;
      let keysGain = 1;
      if (this.inputMode === 'mic' && st.keysWithMic === 'quiet') keysGain = 0.4;
      if (this.inputMode === 'mic' && st.keysWithMic === 'off') keysGain = 0;
      band.open({
        style: this.o.style,
        levels: st.levels,
        mute: st.mute,
        brightness: st.brightness,
        reverb: st.reverb,
        vinyl: st.vinyl,
        keysGain,
        variety: 1
      });
    }
    // A change made while the song plays (tempo, times through, loop, key, band style, time signature) is
    // heard from the next bar not yet scheduled, with no count-in: the bars after it are rebuilt and the clock
    // is re-anchored so that bar starts exactly where it was going to.
    update(ch) {
      const styleCh = ch && ch.style && ch.style !== this.o.style;
      Object.assign(this.o, ch || {});
      if (this.status !== 'running') {
        this.build();
        if (this.resumeAt != null) this.resumeAt = Math.min(this.resumeAt, this.items.length - 1);
        return this.emit();
      }
      const k = this.next,
        tK = k < this.items.length ? this.timeOf(k) : null,
        keep = this.lands.filter(l => l.k < k);
      this.build();
      this.lands = keep.concat(this.lands.filter(l => l.k >= k));
      if (tK != null && k < this.items.length) this.base = tK - (this.cum[k] - this.cum[this.k0]) * this.spb;
      if (styleCh) {
        // a fresh band for the new style; the old one finishes what it already scheduled, then closes
        const env = this.env,
          old = env.band,
          nb = new CT.Band(env.ctx);
        this.openBand(nb);
        env.band = nb;
        if (env.setBand) env.setBand(nb);
        setTimeout(() => {
          try {
            old.close();
          } catch (e) {}
        }, 1200);
      }
      this.emit();
    }
    micDown(msg) {
      if (this.inputMode !== 'mic') return;
      this.inputMode = 'off';
      this.view.notice = msg + '. The band keeps playing, unscored.';
      this.emit();
    }
    tick() {
      if (this.status !== 'running') return;
      const now = this.env.ctx.currentTime;
      let guard = 0;
      if (this.o.loop && this.next >= this.items.length - 1) {
        this.o.loopReps = (this.o.loopReps || 1) + 1;
        this.update();
      }
      while (this.next < this.items.length && this.timeOf(this.next) - now < 0.45 && guard++ < 4) this.scheduleItem(this.next++);
      for (const l of this.lands)
        if (l.state === 'pending' && l.k >= this.k0 && now >= this.tOfBeat(l.beat) + CT.judgeAfter(this.spb, this.st)) this.evaluate(l);
      const end = this.ending ? this.tOfBeat(this.endBeat) + this.ringSec : this.timeOf(this.items.length);
      if (this.next >= this.items.length && now > end + 0.25) this.finish();
    }
    scheduleItem(k) {
      const it = this.items[k],
        nx = this.items[k + 1];
      let next = null;
      if (nx) {
        const s = nx.segs.find(x => x.band);
        next = s ? s.band : null;
      }
      // the chart's section letter for this bar, and whether the next bar opens a new section (or the end),
      // so the band can play its section figures and fills
      const B = this.tl.bars,
        secAt = bi => {
          for (let b = bi; b >= 0; b--) if (B[b] && B[b].section) return B[b].section;
          return '';
        };
      const section = secAt(it.bar),
        sectionEnd = !nx || !!(B[nx.bar] && B[nx.bar].section);
      const E = this.ending && k === this.ending.k ? this.ending : null;
      let beats = it.beats,
        segs = it.segs;
      if (E) {
        if (!E.inPlace) next = E.band;
        else {
          beats = E.b;
          segs = segs.filter(s => s.b < E.b);
        }
      }
      this.swing = CT.swingFor(this.o.style); // shuffle changes are heard from the next bar
      if (beats > 0)
        this.env.band.songBar({
          t0: this.timeOf(k),
          spb: this.spb,
          meter: it.meter,
          section,
          sectionEnd,
          beats,
          segs: segs.map(s => ({ b: s.b, d: s.d, chord: s.band })),
          next,
          swing: this.swing
        });
      if (E) this.env.band.songEnd({ t0: this.tOfBeat(this.endBeat), spb: this.spb, chord: E.band, ring: this.ringSec, swing: this.swing });
    }
    // where the music is now: item index, beat in it, whether the count-in is playing
    where(now) {
      if (now == null) now = CT.heardTime(this.env.ctx);
      if (this.base == null) return { k: this.k0 || 0, beat: 0, countIn: true, now };
      if (now < this.base) return { k: this.k0, beat: (now - this.countInT) / this.spb, countIn: true, now };
      const beats = (now - this.base) / this.spb + this.cum[this.k0];
      let k = this.k0;
      while (k + 1 < this.cum.length - 1 && this.cum[k + 1] <= beats) k++;
      return { k: Math.min(k, this.items.length - 1), beat: beats - this.cum[k], countIn: false, now, beats };
    }
    nextLanding(now) {
      const tol = this.spb * 0.8;
      return this.lands.find(l => l.k >= this.k0 && this.tOfBeat(l.beat) > now - tol) || null;
    }
    onNote(n) {
      if (this.status !== 'running') return;
      this.notes.push(n);
      if (this.notes.length > 400) this.notes.shift();
      this.view.heard = { midi: n.midi, t: performance.now() };
      this.emit();
    }
    evaluate(l) {
      const st = this.st,
        spb = this.spb,
        t = this.tOfBeat(l.beat),
        mode = st.timing || 'beat';
      l.state = 'done';
      if (this.inputMode === 'off') {
        l.result = { skipped: true };
        return;
      }
      const offFrac = CT.swingFrac(this.swing, spb),
        idealA = t - spb * (1 - offFrac);
      const winA = [idealA - 0.3 * spb, idealA + 0.3 * spb],
        winB = [t - 0.35 * spb, t + 0.6 * spb];
      const inWin = n =>
        (mode === 'beat' && n.t >= winB[0] && n.t <= winB[1]) ||
        (mode === 'anticip' && n.t >= winA[0] && n.t <= winA[1]) ||
        (mode === 'either' && n.t >= winA[0] && n.t <= winB[1]);
      const notes = this.notes.filter(inWin),
        good = notes.filter(n => l.pcs.indexOf(mod(n.midi, 12)) >= 0);
      if (good.length) {
        let best = null,
          bd = 1e9;
        good.forEach(n =>
          [
            [t, 'b'],
            [idealA, 'a']
          ].forEach(([ideal, an]) => {
            if (mode === 'beat' && an === 'a') return;
            if (mode === 'anticip' && an === 'b') return;
            const d = Math.abs(n.t - ideal);
            if (d < bd) {
              bd = d;
              best = { n, ideal, an };
            }
          })
        );
        l.result = { ok: true, off: Math.round((best.n.t - best.ideal) * 1000), note: CT.noteName(best.n.midi) };
      } else {
        const w = notes[0];
        l.result = { ok: false, note: w ? CT.noteName(w.midi) : null };
      }
      const r = l.result;
      CT.log.add({
        t: Date.now(),
        s: this.id,
        d: 'song',
        u: l.pl.unit,
        k: l.chord.root,
        q: l.chord.third === 3 ? 'm' : 'M',
        g: l.deg,
        i: this.inputMode,
        ins: st.instrument,
        st: this.o.style,
        tp: this.o.tempo,
        ch: l.name,
        song: this.song.title,
        c: r.ok ? 1 : 0,
        off: r.ok ? r.off : undefined,
        n: 1,
        e: r.ok ? 0 : 1
      });
      this.view.feedback = {
        ok: r.ok,
        text: r.ok
          ? CT.degWord(l.deg, l.pl.q) +
            ' ' +
            (Math.abs(r.off) <= 40 ? 'on time' : r.off < 0 ? Math.abs(r.off) + ' ms early' : r.off + ' ms late')
          : r.note
            ? 'Played ' + r.note
            : 'Missed',
        t: performance.now()
      };
      this.emit();
    }
    pause() {
      if (this.status !== 'running') return;
      const w = this.where();
      this.resumeAt = w.countIn ? this.k0 : w.k;
      // landings not yet judged in the bar we stop in are replayed
      this.status = 'paused';
      clearInterval(this.timer);
      this.env.band.close();
      this.emit();
    }
    resume() {
      if (this.status === 'paused') this.start(this.resumeAt);
    }
    teardown() {
      clearInterval(this.timer);
      this.timer = null;
      try {
        this.env.band.close();
      } catch (e) {}
      if (this.micOff) {
        this.micOff();
        this.micOff = null;
      }
      if (this.env.mic && this.inputMode !== 'none') {
        this.env.mic.setMinGate(0);
        if (this.env.mic.running) this.env.mic.stop();
      }
    }
    stop() {
      if (this.status === 'done' || this.status === 'stopped') return;
      this.status = 'stopped';
      this.teardown();
      CT.log.flush();
      this.emit();
    }
    finish() {
      if (this.status === 'done') return;
      this.status = 'done';
      this.teardown();
      CT.log.flush();
      this.results = this.summary();
      this.emit();
    }
    summary() {
      const done = this.lands.filter(l => l.result && !l.result.skipped),
        ok = done.filter(l => l.result.ok);
      const offs = ok.map(l => Math.abs(l.result.off)).sort((a, b) => a - b);
      const med = offs.length ? offs[Math.floor(offs.length / 2)] : null;
      const byDeg = {};
      done.forEach(l => {
        const b = (byDeg[l.deg] = byDeg[l.deg] || { n: 0, ok: 0 });
        b.n++;
        if (l.result.ok) b.ok++;
      });
      const byChord = {};
      done.forEach(l => {
        const b = (byChord[l.name] = byChord[l.name] || { n: 0, ok: 0 });
        b.n++;
        if (l.result.ok) b.ok++;
      });
      const onTime = ok.filter(l => Math.abs(l.result.off) <= 170).length;
      const why =
        this.inputMode === 'mic'
          ? CT.missText(
              CT.missReport(
                done.map(l => ({ t: this.tOfBeat(l.beat), spb: this.spb, pcs: l.pcs, ok: l.result.ok })),
                this.notes
              )
            )
          : '';
      return {
        why,
        n: done.length,
        ok: ok.length,
        acc: done.length ? ok.length / done.length : 0,
        med,
        onTime,
        byDeg,
        byChord,
        unscored: this.inputMode === 'off' && !done.length
      };
    }
    emit() {
      if (this.env.onChange) this.env.onChange(this);
    }
  }
  CT.SongRun = SongRun;
})();
