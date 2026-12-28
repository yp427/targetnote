// The launch splash: starts its sound, or waits for a tap where the phone blocks sound.
(function () {
  const A = CT.app;
  const { ensureAudio } = A;

  // Launch splash: a slow C major 7 arpeggio in open position (C on the A string 3rd fret, then open G, B and
  // high E), 400 ms apart, each ringing out at its natural length. The ripple starts on the second note. Phones block sound until a tap, so
  // when the audio context can't start by itself the splash shows "Tap to start" and waits for one.
  const SPLASH_ARP = [
      [1, 3],
      [3, 0],
      [4, 0],
      [5, 0]
    ],
    SPLASH_GAP = 400;

  function splashChord() {
    const S = window.tnSplash;
    S.waiting = true;
    if (CT.loadGuitar) CT.loadGuitar().catch(() => null);
    const rec = CT.loadSplash ? CT.loadSplash().catch(() => null) : Promise.resolve(null);
    let begun = false,
      hintT = null;
    const begin = () => {
      if (begun) return;
      begun = true;
      ['touchend', 'click', 'keydown'].forEach(t => document.removeEventListener(t, onTap, true));
      // give the recording a moment if it is still decoding, otherwise plain fret taps play
      Promise.race([rec, new Promise(r => setTimeout(r, 700))]).then(() => {
        // the recorded arpeggio (04j_splash_sound.js). The ripple starts now and the first note SPLASH_LEAD
        // later, so the pick moves from the first note to just past the last.
        A.splashT0 = performance.now();
        const room = CT.splashArp && CT.splashArp(A.ctx, A.ctx.currentTime + CT.SPLASH_LEAD);
        if (room) S.go();
        else
          SPLASH_ARP.forEach(([st, f], i) =>
            setTimeout(() => {
              A.fret.play(st, f);
              if (i === 1) S.go();
            }, i * SPLASH_GAP)
          );
        A.splashVia = room ? 'recording' : 'fret';
        A.splashNotes = SPLASH_ARP.map(([st, f]) => CT.OPEN[st] + f);
      });
    };
    let ctxOK = false;
    try {
      ensureAudio();
      ctxOK = true;
    } catch (e) {}
    if (!ctxOK) {
      S.go();
      return;
    }
    if (A.ctx.state === 'running') {
      begin();
      return;
    }
    // the browser may allow it a moment later (desktop); otherwise wait for a tap
    hintT = setTimeout(() => {
      if (!begun) S.hint();
    }, 500);
    function onTap(e) {
      if (begun) return;
      clearTimeout(hintT);
      if (e && e.cancelable) e.preventDefault();
      ensureAudio();
      const p = A.ctx.resume ? A.ctx.resume() : null;
      (p && p.then ? p : Promise.resolve()).then(begin, begin);
    }
    ['touchend', 'click', 'keydown'].forEach(t => document.addEventListener(t, onTap, true));
    A.ctx.onstatechange = () => {
      if (A.ctx.state === 'running' && !begun && !S.started) {
        clearTimeout(hintT);
        begin();
      }
    };
  }

  Object.assign(A, { splashChord });
})();
