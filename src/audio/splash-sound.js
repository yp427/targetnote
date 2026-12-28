'use strict';
var CT = typeof CT !== 'undefined' ? CT : {};
(function () {
  // Splash sound: Yash's own phone recording of the arpeggio (Eb Bb D F Bb), denoised, light room reverb, and a
  // 2 s fade baked in (assets/splash.mp3, about 43 KB, 3.5 s). Notes at 0, 0.21, 0.40, 0.625, 0.865 s from the
  // first one; the chord rings to 2.3 s, then fades over 2 s, so it carries on under the main screen.
  // The ripple (template.html RUN 3200 ms) only bends the pick from about 7% to 75% of its run (strong motion to
  // about 70%), so it starts LEAD s before the first note: the pick starts moving as note 1 sounds and settles
  // about 1 s after the last note.
  const URL = 'splash.mp3',
    LEAD = 0.24,
    AT = [0, 0.21, 0.4, 0.625, 0.865];
  const st = { buf: null, off: 0, p: null };
  function loadSplash(ctx) {
    if (st.p) return st.p;
    if (!ctx && typeof window !== 'undefined') {
      const OAC = window.OfflineAudioContext || window.webkitOfflineAudioContext;
      if (OAC) ctx = new OAC(1, 1, 44100);
    }
    if (typeof fetch === 'undefined' || !ctx) return Promise.reject(new Error('no fetch'));
    st.p = fetch(URL)
      .then(r => {
        if (!r.ok) throw new Error('splash ' + r.status);
        return r.arrayBuffer();
      })
      .then(
        ab =>
          new Promise((res, rej) => {
            const p = ctx.decodeAudioData(ab, res, rej);
            if (p && p.then) p.then(res, rej);
          })
      )
      .then(buf => {
        // decoders pad the start by different amounts: find the first note and start 30 ms before it
        const d = buf.getChannelData(0),
          sr = buf.sampleRate,
          lim = Math.min(d.length, sr);
        let at = 0;
        for (let i = 0; i < lim; i++)
          if (Math.abs(d[i]) > 0.02) {
            at = i;
            break;
          }
        st.off = Math.max(0, at / sr - 0.03);
        st.buf = buf;
        return st;
      })
      .catch(e => {
        st.p = null;
        throw e;
      });
    return st.p;
  }
  // t0: when the first note sounds (audio clock). False when the recording isn't decoded yet.
  function splashArp(c, t0) {
    if (!st.buf) return false;
    const src = c.createBufferSource(),
      g = c.createGain();
    src.buffer = st.buf;
    g.gain.value = 1;
    src.connect(g);
    g.connect(CT.safeOut ? CT.safeOut(c) : c.destination);
    const at = Math.max(c.currentTime, t0 - 0.03);
    src.start(at, st.off + (at - (t0 - 0.03)));
    return true;
  }
  Object.assign(CT, { splashArp, loadSplash, splashReady: () => !!st.buf, SPLASH_AT: AT, SPLASH_LEAD: LEAD });
  if (typeof module !== 'undefined') module.exports = CT;
})();
