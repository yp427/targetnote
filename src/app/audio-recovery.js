// Notices when iOS has left the audio engine silent, so ensureAudio (audio-engine.js) can replace it on the next tap.
// After the app has been in the background or a call has come in, the context can stay 'interrupted', or say
// 'running' while its clock stands still, and resume() may never settle (WebKit bugs 263627, 273511, 281566).
(function () {
  const A = CT.app;
  const SETTLE = 150; // ms a healthy clock needs to be seen moving after the app returns
  let back = null; // the context's clock when the app last came back to the front

  document.addEventListener('visibilitychange', () => {
    if (!document.hidden && A.ctx) back = { ctx: A.ctx, clock: A.ctx.currentTime, at: performance.now() };
  });

  const songRun = () => CT.songState && CT.songState.run;
  const playing = () => [A.session, songRun()].some(x => x && x.status === 'running');

  function stuck() {
    const c = A.ctx;
    if (!c || playing()) return false;
    if (c.state === 'interrupted') return true;
    if (!back || back.ctx !== c || performance.now() - back.at < SETTLE) return false;
    return c.state !== 'running' || c.currentTime === back.clock;
  }

  // the mic belongs to the old context; whatever is resumed opens it again
  let onFail = null;
  function dropMic() {
    onFail = A.mic.onFail;
    if (A.mic.running) A.mic.stop();
  }
  // a paused drill or song carries on with the new engine
  function handOver() {
    A.mic.onFail = onFail;
    [A.session, songRun()].forEach(x => {
      if (!x || x.status !== 'paused') return;
      Object.assign(x.env, { ctx: A.ctx, band: A.band, mic: A.mic });
      x.micOff = null;
      x.metro = null;
    });
  }

  CT.audioRecovery = { stuck, dropMic, handOver };
})();
