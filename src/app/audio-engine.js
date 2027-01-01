// Opening the audio engine (context, mic, band, fret sounds) and keeping the screen awake.
(function () {
  const A = CT.app;

  // iOS treats Web Audio as "ambient" sound by default, which the silent switch mutes (headphones still play).
  // Declaring media playback makes it follow the volume buttons like a music app. While the mic is on the
  // session is play-and-record, which also ignores the switch. iOS 17+ has navigator.audioSession; older
  // versions get the same effect from a silent looping <audio> element started inside a tap.
  let silentEl = null;

  function audioSession(type) {
    try {
      if (navigator.audioSession) {
        if (navigator.audioSession.type !== type) navigator.audioSession.type = type;
        return;
      }
      if (!/iP(hone|ad|od)|Macintosh/.test(navigator.userAgent) || !('ontouchend' in document)) return;
      if (!silentEl) {
        // 0.5 s of 8 kHz silence as a WAV
        const n = 4000,
          b = new ArrayBuffer(44 + n),
          v = new DataView(b),
          w = (o, t) => {
            for (let i = 0; i < t.length; i++) v.setUint8(o + i, t.charCodeAt(i));
          };
        w(0, 'RIFF');
        v.setUint32(4, 36 + n, true);
        w(8, 'WAVEfmt ');
        v.setUint32(16, 16, true);
        v.setUint16(20, 1, true);
        v.setUint16(22, 1, true);
        v.setUint32(24, 8000, true);
        v.setUint32(28, 8000, true);
        v.setUint16(32, 1, true);
        v.setUint16(34, 8, true);
        w(36, 'data');
        v.setUint32(40, n, true);
        for (let i = 0; i < n; i++) v.setUint8(44 + i, 128);
        silentEl = document.createElement('audio');
        silentEl.src = URL.createObjectURL(new Blob([b], { type: 'audio/wav' }));
        silentEl.loop = true;
        silentEl.setAttribute('playsinline', '');
        silentEl.setAttribute('x-webkit-airplay', 'deny');
      }
      if (type === 'playback') {
        const p = silentEl.play();
        if (p && p.catch) p.catch(() => {});
      }
    } catch (e) {}
  }

  function audioIdle() {
    if (silentEl)
      try {
        silentEl.pause();
      } catch (e) {}
  }

  const swap = () => {
    if (A.demo) {
      clearInterval(A.demo.timer);
      A.demo = null;
    }
    try {
      A.band.close();
    } catch (e) {}
    const old = A.ctx;
    setTimeout(() => {
      try {
        old.close();
      } catch (e) {}
    }, 500);
    A.ctx = null;
  };

  // fresh: called as a drill, song or demo starts. Safari keeps the sample rate the output had when the
  // context was made; after the output changes (CarPlay, Bluetooth) to another rate its conversion puts small
  // breaks in the waveform, heard as crackle on bass and held chords until the app restarts (WebKit bugs
  // 258864, 259899). A new context takes the output's current rate, so if that differs, rebuild the engine.
  // An engine that iOS left stuck (audio-recovery.js) is rebuilt on any call.
  function ensureAudio(fresh) {
    const stuck = CT.audioRecovery.stuck();
    if (stuck) {
      CT.audioRecovery.dropMic();
      swap();
    }
    if (!(A.mic && A.mic.running)) audioSession('playback');
    const AC = window.AudioContext || window.webkitAudioContext;
    if (A.ctx && fresh && !(A.mic && A.mic.running) && !(A.session && A.session.status === 'running')) {
      try {
        const probe = new AC({ latencyHint: 'interactive' });
        if (probe.sampleRate !== A.ctx.sampleRate || A.ctx.state === 'closed') {
          swap();
          A.ctxFresh = probe;
        } else probe.close();
      } catch (e) {}
    }
    if (!A.ctx) {
      A.ctx = A.ctxFresh || new AC({ latencyHint: 'interactive' });
      A.ctxFresh = null;
      A.mic = new CT.MicInput(A.ctx, () => A.settings);
      A.band = new CT.Band(A.ctx);
      A.fret = new CT.FretSound(A.ctx);
      // build the shared output limiter now: a fresh compressor fades in over about 100 ms, which would
      // swallow the first splash note if it were created on the first tap
      CT.safeOut(A.ctx);
      if (stuck) CT.audioRecovery.handOver();
    }
    if (A.ctx.state !== 'running') {
      try {
        A.ctx.resume();
      } catch (e) {}
    }
  }

  async function wakeLock(on) {
    try {
      if (on && A.settings.wakeLock && navigator.wakeLock) A.wake = await navigator.wakeLock.request('screen');
      else if (A.wake) {
        await A.wake.release();
        A.wake = null;
      }
    } catch (e) {}
  }

  Object.assign(A, { audioIdle, ensureAudio, wakeLock });
  CT.audioSession = audioSession;
})();
