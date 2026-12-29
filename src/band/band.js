// The backing band. Band opens the mix (drums, bass, keys or guitar, room) and plays it a bar at a time.
// The files after this one add the instruments and the parts they play as methods of Band.
(function () {
  const { chance, rnd } = CT.util;
  const { STYLES, makeupDb, safeOut } = CT;

  class Band {
    constructor(ctx) {
      this.ctx = ctx;
      this.noiseBuf = null;
      this.prevVoicing = null;
      this.out = null;
      this.cfg = null;
      this.form = 0;
      // build the ride samples off the critical path (about 60 ms on a laptop)
      if (typeof setTimeout !== 'undefined' && !(typeof OfflineAudioContext !== 'undefined' && ctx instanceof OfflineAudioContext))
        setTimeout(() => {
          try {
            this.rideBufs();
          } catch (e) {}
        }, 0);
    }

    makeNoise() {
      const c = this.ctx,
        len = c.sampleRate * 2,
        b = c.createBuffer(1, len, c.sampleRate),
        d = b.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
      return b;
    }

    makeIR(sec, decay, pre) {
      const c = this.ctx,
        len = Math.floor(c.sampleRate * sec),
        b = c.createBuffer(2, len, c.sampleRate),
        p0 = Math.floor((pre || 0) * c.sampleRate);
      for (let ch = 0; ch < 2; ch++) {
        const d = b.getChannelData(ch);
        for (let i = p0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, decay);
      }
      return b;
    }

    // cfg: {style, levels:{drums,bass,keys}, brightness, reverb, vinyl, keysGain (mic duck 0..1)}
    open(cfg) {
      const c = this.ctx;
      this.cfg = cfg;
      const st = STYLES[cfg.style];
      if (!this.noiseBuf) this.noiseBuf = this.makeNoise();
      if (!this.ir) this.ir = this.makeIR(2.4, 2.8);
      const master = c.createGain();
      master.gain.value = 0.6 * Math.pow(10, (st.level || 0) / 20);
      // glue compressor, its makeup gain taken back off
      const comp = c.createDynamicsCompressor();
      comp.threshold.value = -10;
      comp.knee.value = 10;
      comp.ratio.value = 2.5;
      comp.attack.value = 0.03;
      comp.release.value = 0.25;
      const unmake = c.createGain();
      unmake.gain.value = Math.pow(10, -makeupDb(-10, 10, 2.5) / 20);
      master.connect(comp);
      comp.connect(unmake);
      unmake.connect(safeOut(c));
      // drums and bass lose only the sub-bass under about 40 Hz (below the lowest bass note): it adds level
      // and woofer excursion in a car without being heard as pitch
      const sub = () => {
        const f = c.createBiquadFilter();
        f.type = 'highpass';
        f.frequency.value = 40;
        f.Q.value = 0.6;
        // low shelf: the sine fundamentals under ~110 Hz carried 5 dB more energy than everything above
        // 200 Hz combined, which pushes phone, laptop and car speakers into their own distortion
        const sh = c.createBiquadFilter();
        sh.type = 'lowshelf';
        sh.frequency.value = 110;
        sh.gain.value = -6;
        f.connect(sh);
        sh.connect(master);
        return f;
      };
      const mkS = lvl => {
        const g = c.createGain();
        g.gain.value = lvl;
        g.connect(sub());
        return g;
      };
      this.drums = mkS(cfg.levels.drums);
      this.bass = mkS(cfg.levels.bass);
      const keysLevel = c.createGain();
      keysLevel.gain.value = cfg.levels.keys * (cfg.keysGain == null ? 1 : cfg.keysGain);
      keysLevel.connect(master);
      this.keysLevel = keysLevel;
      const lp = c.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = st.lp * (0.5 + cfg.brightness);
      lp.Q.value = 0.5;
      const trem = c.createGain();
      trem.gain.value = 1 - st.trem / 2;
      const lfo = c.createOscillator();
      lfo.frequency.value = st.tremRate;
      const lg = c.createGain();
      lg.gain.value = st.trem / 2;
      lfo.connect(lg);
      lg.connect(trem.gain);
      lfo.start();
      this.keysIn = c.createGain();
      this.keysIn.connect(lp);
      lp.connect(trem);
      trem.connect(keysLevel);
      const conv = c.createConvolver();
      conv.buffer = this.ir;
      this.hall = conv;
      this.midiGtr = {};
      this.crackle = null;
      const wet = c.createGain();
      wet.gain.value = st.wet * (cfg.reverb / 0.35);
      trem.connect(conv);
      conv.connect(wet);
      wet.connect(master);
      // comping guitar: same level control (and mic ducking) as the keys, no tremolo
      this.gtrIn = null;
      this.gtrLevels = {};
      ['two', 'guitar'].forEach(r => {
        this.gtrLevels[r] = c.createGain();
        this.gtrLevels[r].connect(master);
      });
      this.gtrs = {};
      this.hand = { top: 67 }; // where the fretting hand is (archtop.js)
      this.guestHand = { top: 67 };
      if (!st.jazz && !st.stage) this.openGuitar(st, cfg, this.gtrLevels.guitar, conv);
      const dr = c.createGain();
      dr.gain.value = 0.12;
      this.drums.connect(dr);
      dr.connect(conv);
      // direct hall send for the brushes, scaled with the drum level like roomIn
      this.hallIn = c.createGain();
      this.hallIn.connect(conv);
      // bossa arpeggios: their own quiet buses into the keys and guitar chains, with a heavier reverb
      // send, so the broken chords float behind the band instead of competing with the player
      this.arpKeys = c.createGain();
      this.arpKeys.gain.value = 0.8;
      this.arpKeys.connect(this.keysIn);
      this.arpGtr = c.createGain();
      this.arpGtr.gain.value = 0.8;
      if (this.gtrIn) this.arpGtr.connect(this.gtrIn);
      const as = c.createGain();
      as.gain.value = 0.9;
      this.arpKeys.connect(as);
      this.arpGtr.connect(as);
      as.connect(conv);
      this.roomIn = null;
      if (st.room) {
        // short, darkened room so the kit and bass sit in a space instead of dry in the speaker
        if (!this.roomIR) this.roomIR = this.makeIR(1.1, 3.6, 0.008);
        const room = c.createConvolver();
        room.buffer = this.roomIR;
        const rlp = c.createBiquadFilter();
        rlp.type = 'lowpass';
        rlp.frequency.value = 5200;
        const rhp = c.createBiquadFilter();
        rhp.type = 'highpass';
        rhp.frequency.value = 160;
        const rg = c.createGain();
        rg.gain.value = st.room * (cfg.reverb / 0.35);
        const ds = c.createGain();
        ds.gain.value = 1;
        this.drums.connect(ds);
        ds.connect(room);
        this.roomIn = c.createGain();
        this.roomIn.gain.value = cfg.levels.drums;
        this.roomIn.connect(room);
        const bs = c.createGain();
        bs.gain.value = 0.35;
        this.bass.connect(bs);
        bs.connect(room);
        room.connect(rhp);
        rhp.connect(rlp);
        rlp.connect(rg);
        rg.connect(master);
      }
      if (st.wobble) {
        this.wob = c.createOscillator();
        this.wob.frequency.value = 0.45;
        this.wobG = c.createGain();
        this.wobG.gain.value = st.wobble;
        this.wob.connect(this.wobG);
        this.wob.start();
      } else this.wobG = null;
      this.master = master;
      this.lfo = lfo;
      this.nodes = [lfo, this.wob];
      this.prevVoicing = null;
      this.style = st;
      this.rb = null;
      this.kitOut = null; // where a recorded kit goes when it has its own bus (stage-mix.js)
      this.jz = null;
      this.barNo = 0;
      this.brushes = null; // sticks or brushes, held for the whole tune
      this.br = false;
      this.lastCell = -1;
      this.feelBar = 0;
      this.drumBar = 0;
      this.fk = null;
      this.motif = null;
      this.gPlay = 0;
      this.gRest = 0;
      this.compCell = null;
      this.opts = this.readOpts();
      if (st.jazz || st.stage) this.openRecorded(cfg);
      this.keysGain = cfg.keysGain == null ? 1 : cfg.keysGain;
      // until the recordings have arrived the synthesized bass and keys cover
      CT.loadRecorded(CT.recordedFor(st.id)).catch(() => {});
      CT.warmMidi(c, st.id);
      if (this.opts.sKeys === 'clav') CT.warmClav(c);
      this.master = master;
      this.applyMix(true);
      if (st.vinyl && cfg.vinyl) {
        const n = c.createBufferSource();
        n.buffer = this.noiseBuf;
        n.loop = true;
        const bp = c.createBiquadFilter();
        bp.type = 'bandpass';
        bp.frequency.value = 2800;
        bp.Q.value = 0.4;
        const g = c.createGain();
        g.gain.value = 0;
        this.crackle = g;
        n.connect(bp);
        bp.connect(g);
        g.connect(master);
        n.start();
        this.nodes.push(n);
        this.applyMix(true);
      }
    }

    close() {
      const c = this.ctx;
      if (!this.master) return;
      const m = this.master;
      const t = c.currentTime;
      try {
        m.gain.cancelScheduledValues(t);
        m.gain.setTargetAtTime(0, t, 0.04);
      } catch (e) {}
      const nodes = this.nodes.slice();
      setTimeout(() => {
        nodes.forEach(n => {
          try {
            n && n.stop();
          } catch (e) {}
        });
        try {
          m.disconnect();
        } catch (e) {}
      }, 400);
      this.master = null;
    }

    // per-style mix (one level a row) from the options pop-up, on top of the global levels
    applyMix(now) {
      if (!this.master) return;
      const o = this.opts || this.readOpts(),
        L = this.cfg.levels,
        kg = this.keysGain == null ? 1 : this.keysGain,
        m = k => (o[k] == null ? 1 : o[k]);
      const set = (n, v) => {
        if (!n) return;
        if (now) n.gain.value = v;
        else n.gain.setTargetAtTime(v, this.ctx.currentTime, 0.05);
      };
      const drums = L.drums * (this.style.drumGain || 1) * m('vDrums');
      set(this.drums, drums);
      set(this.roomIn, drums);
      set(this.hallIn, drums);
      set(this.bass, L.bass * m('vBass'));
      set(this.keysLevel, L.keys * kg * m('vKeys'));
      for (const r in this.gtrLevels) set(this.gtrLevels[r], L.keys * kg * m(CT.rowOpt('v', r)));
      set(this.crackle, this.vinylOn() ? 0.003 * m('vExtras') : 0);
      for (const k in this.rb) this.balance(k, now);
    }

    vinylOn() {
      return !!this.style.vinyl && !!this.cfg.vinyl && CT.extraOn(this.opts, 'vinyl');
    }

    noiseSrc(t, dur) {
      const s = this.ctx.createBufferSource();
      s.buffer = this.noiseBuf;
      s.start(t, Math.random() * 1.5, dur + 0.02);
      return s;
    }

    env(g, t, peak, att, dec, floor) {
      g.gain.cancelScheduledValues(t);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(Math.max(peak, 0.0002), t + att);
      g.gain.exponentialRampToValueAtTime(floor || 0.0001, t + att + dec);
    }

    // The style's options (feel, instruments, cymbal, comping) are read every bar, so a change made
    // while the band plays is heard within about half a second.
    scheduleBar(info) {
      const st = this.style,
        T = b => info.t0 + b * info.spb;
      if (info.countIn) {
        this.barNo = 0;
        this.feelBar = 0;
        this.drumBar = 0;
        for (let b = 0; b < 4; b++) this.click(T(b), b === 0);
        return;
      }
      if (st.jazz) return this.jazzBar(Object.assign({}, info, { beats: 4, segs: [{ b: 0, d: 4, chord: info.chord }] }));
      if (st.stage) return this.stageBar(Object.assign({}, info, { beats: 4, segs: [{ b: 0, d: 4, chord: info.chord }] }));
      const o = (this.opts = this.readOpts());
      this.applyMix();
      this.markPhrase(info.t0, 4 * info.spb);
      this.guests(Object.assign({}, info, { beats: 4, segs: [{ b: 0, d: 4, chord: info.chord }] }));
      this.compCell = o.comp !== 'none' ? this.compPart(info) : null;
      if (o.drums) this.inFeel(info, o.feel, d => this.drumPart(d, o));
      if (o.bass) this.bassPart(info, o.feel);
      if (this.vinylOn()) for (let i = 0; i < 4; i++) if (chance(0.5)) this.tick(T(rnd(0, 4)), rnd(0.05, 0.16));
      this.flushGuitars();
      this.feelBar++;
      this.barNo++;
    }

    readOpts() {
      return CT.styleOpts(this.style.id);
    }

    // Run a groove part in the chosen feel. four: as written. half: the pattern stretched over two
    // bars, so the backbeat lands on 3. double: the pattern twice per bar, as if at twice the tempo.
    inFeel(info, feel, fn) {
      const spb = info.spb;
      if (feel === 'double') {
        fn(Object.assign({}, info, { spb: spb / 2, half1: true }));
        fn(Object.assign({}, info, { spb: spb / 2, t0: info.t0 + 2 * spb, barIn: 1 }));
      } else if (feel === 'half') {
        if (this.feelBar % 2 === 0) fn(Object.assign({}, info, { spb: spb * 2 }));
      } else fn(info);
    }

    // the first bar of each 4-bar phrase (counted from the count-in) is marked so every part can land on its 1
    markPhrase(t0, len) {
      const p = (this.barNo || 0) % 4;
      this.phraseT0 = p === 0 ? t0 : null;
      this.nextTopT = p === 3 ? t0 + len : null;
    }

    isNextTop(t) {
      return this.nextTopT != null && Math.abs(t - this.nextTopT) < 0.002;
    }

    isPhraseTop(t, tol) {
      return this.phraseT0 != null && Math.abs(t - this.phraseT0) < (tol || 0.002);
    }
  }

  Object.assign(CT, { Band });
})();
