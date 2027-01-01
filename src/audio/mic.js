// The microphone: opening it, the noise gate, and passing its sound (with what the app plays) to note-finder.js.
(function () {
  // ---- microphone input (browser) -----------------------------------------
  const SENS = { low: 1.6, normal: 1, high: 0.55, max: 0.3 };
  // level meter position on a -60..0 dBFS scale, so a quiet phone mic still moves it
  // minimum gate while the backing plays: above speaker bleed, never so high that a measured guitar note is ignored
  function bleedGate(st) {
    if (!st.bleedRms) return 0;
    const g = st.bleedRms * 1.8;
    return Math.min(g, st.playRms ? st.playRms * 0.35 : 0.03);
  }
  function levelPct(rms) {
    if (!(rms > 0)) return 0;
    return Math.max(0, Math.min(100, ((20 * Math.log10(rms) + 60) / 60) * 100));
  }
  class MicInput {
    constructor(ctx, getSettings) {
      this.ctx = ctx;
      this.getSettings = getSettings;
      this.stream = null;
      this.src = null;
      this.an = null;
      this.out = null;
      this.timer = null;
      this.listeners = [];
      this.levelListeners = [];
      this.running = false;
      this.minGate = 0;
      this.buf = null;
    }
    async start() {
      if (this.running) return true;
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) throw new Error('Microphone is not available in this browser');
      if (CT.audioSession) CT.audioSession('play-and-record');
      this.an = this.ctx.createAnalyser();
      this.an.fftSize = 8192;
      const where = await CT.micRoute.look();
      await this.openStream(where);
      // the first time in a page the devices have no names until the mic is open, so look again
      if (!where.known) {
        const now = await CT.micRoute.look();
        if (now.outside) await this.openStream(now);
      }
      this.watchRoute();
      // what the app itself plays, so the note finder can tell it from the guitar
      this.out = this.ctx.createAnalyser();
      this.out.fftSize = 8192;
      CT.safeOut(this.ctx).last.connect(this.out);
      this.buf = new Float32Array(this.an.fftSize);
      this.outBuf = new Float32Array(this.an.fftSize);
      this.tracker = new CT.NoteFinder({
        sampleRate: this.ctx.sampleRate,
        gate: this.effGate(),
        onNote: n => {
          n.t = n.t - (this.getSettings().micOffsetMs || 0) / 1000;
          this.listeners.forEach(f => f(n));
        },
        onLevel: (r, t) => this.levelListeners.forEach(f => f(r, t))
      });
      this.running = true;
      this.heardTo = this.ctx.currentTime;
      this.timer = setInterval(() => this.listen(), 16);
      return true;
    }
    // iOS picks the output from how the mic is opened. raw: echo cancellation off, cleanest guitar. nudge: raw,
    // with the output switched to the earpiece and back. pair: raw, with a second echo-cancelled stream held
    // open for its loudspeaker route. voice: echo cancellation on, so iOS filters the guitar too.
    // Away from the phone's own speaker (mic-route.js) it is always raw.
    async openStream(where) {
      const route = where.outside ? 'raw' : this.getSettings().micRoute || 'raw';
      const audio = { echoCancellation: false, noiseSuppression: false, autoGainControl: false, channelCount: 1 };
      if (where.outside && where.mic) audio.deviceId = where.mic;
      const open = ec => navigator.mediaDevices.getUserMedia({ audio: Object.assign({}, audio, { echoCancellation: ec }) });
      // iOS keeps one way of listening at a time, so the old stream goes first
      this.dropStream();
      try {
        if (route === 'pair') this.helper = await open(true);
        this.stream = await open(route === 'voice');
      } catch (e) {
        this.dropHelper();
        throw e;
      }
      this.route = route;
      this.outside = !!where.outside;
      if (CT.speaker && !where.outside && (route === 'raw' || route === 'nudge')) CT.speaker.micOn(route === 'nudge');
      this.src = this.ctx.createMediaStreamSource(this.stream);
      this.src.connect(this.an);
      // watch for a dead stream (permission revoked, tab audio focus lost)
      const tr = this.stream.getAudioTracks()[0];
      if (tr) {
        tr.onended = () => this.fail('Microphone stopped');
        tr.onmute = () => this.fail('Microphone muted');
      }
    }
    dropStream() {
      this.dropHelper();
      if (this.stream)
        this.stream.getTracks().forEach(t => {
          t.onended = t.onmute = null;
          t.stop();
        });
      try {
        this.src && this.src.disconnect();
      } catch (e) {}
      this.stream = null;
      this.src = null;
    }
    // Speakers or headphones connected or removed while listening: open the mic again the way that fits
    watchRoute() {
      if (!navigator.mediaDevices.addEventListener) return;
      this.onRoute = async () => {
        if (!this.running || this.rerouting) return;
        const where = await CT.micRoute.look();
        if (!where.known || where.outside === this.outside || !this.running) return;
        this.rerouting = true;
        try {
          await this.openStream(where);
        } catch (e) {
          this.fail('Microphone stopped');
        }
        this.rerouting = false;
      };
      navigator.mediaDevices.addEventListener('devicechange', this.onRoute);
    }
    // Looks at the sound in even steps, however unevenly the timer fires, by reading further back when it is late
    listen() {
      if (!this.running) return;
      const now = this.ctx.currentTime,
        sr = this.ctx.sampleRate,
        size = this.buf.length,
        look = CT.NOTE_LOOK,
        hop = CT.NOTE_HOP;
      if (now - this.heardTo < hop) return;
      this.heardTo = Math.max(this.heardTo, now - (size - look) / sr);
      this.an.getFloatTimeDomainData(this.buf);
      this.out.getFloatTimeDomainData(this.outBuf);
      while (now - this.heardTo >= hop) {
        this.heardTo += hop;
        const end = size - Math.round((now - this.heardTo) * sr);
        this.tracker.process(this.buf.subarray(end - look, end), this.outBuf.subarray(end - look, end), this.heardTo);
      }
    }
    fail(msg) {
      if (this.onFail) this.onFail(msg);
    }
    // gate actually used: calibrated gate scaled by the sensitivity setting, raised only for backing bleed
    effGate() {
      const st = this.getSettings();
      return Math.max(st.gate * (SENS[st.micSens] || 1), this.minGate, Math.min(st.gate, (st.noiseRms || 0) * 1.4));
    }
    refreshGate() {
      if (this.tracker) this.tracker.setGate(this.effGate());
    }
    setMinGate(g) {
      this.minGate = g;
      this.refreshGate();
    }
    onNote(f) {
      this.listeners.push(f);
      return () => {
        this.listeners = this.listeners.filter(x => x !== f);
      };
    }
    onLevel(f) {
      this.levelListeners.push(f);
      return () => {
        this.levelListeners = this.levelListeners.filter(x => x !== f);
      };
    }
    get alive() {
      const tr = this.stream && this.stream.getAudioTracks()[0];
      return !!(this.running && tr && tr.readyState === 'live' && !tr.muted);
    }
    dropHelper() {
      if (this.helper) this.helper.getTracks().forEach(t => t.stop());
      this.helper = null;
    }
    stop() {
      this.running = false;
      if (this.onRoute) navigator.mediaDevices.removeEventListener('devicechange', this.onRoute);
      this.onRoute = null;
      if (this.timer) clearInterval(this.timer);
      this.timer = null;
      this.dropStream();
      try {
        this.out && CT.safeOut(this.ctx).last.disconnect(this.out);
      } catch (e) {}
      this.an = null;
      this.out = null;
      this.listeners = [];
      this.levelListeners = [];
      if (CT.speaker) CT.speaker.micOff();
      if (CT.audioSession) CT.audioSession('playback');
    }
    // Measure noise floor for ~1.2 s; returns rms
    measureNoise(ms) {
      return new Promise(res => {
        const vals = [];
        const off = this.onLevel(r => vals.push(r));
        // median, so a single bump or breath during the quiet window does not push the gate up
        setTimeout(() => {
          off();
          vals.sort((a, b) => a - b);
          res(vals.length ? vals[Math.floor(vals.length * 0.5)] : 0);
        }, ms || 1200);
      });
    }
  }

  Object.assign(CT, { MicInput, levelPct, bleedGate });
})();
