// After iOS interrupts the audio engine, Play and Resume get a working one: a context stuck on 'interrupted', one that
// says 'running' with its clock stopped, and one left suspended. Needs the dist server on 8765.
const { chromium } = require('/opt/node-tools/node_modules/playwright');
(async () => {
  const b = await chromium.launch({
    args: ['--autoplay-policy=no-user-gesture-required', '--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream']
  });
  const page = await (await b.newContext({ permissions: ['microphone'], viewport: { width: 390, height: 844 } })).newPage();
  let fails = 0;
  const ok = (c, m) => {
    console.log((c ? 'ok   ' : 'FAIL ') + m);
    if (!c) fails++;
  };
  page.on('pageerror', e => ok(false, 'page error: ' + e.message));
  await page.goto('http://localhost:8765/index.html');
  await page.waitForTimeout(800);
  await page.evaluate(() => {
    window.wait = ms => new Promise(r => setTimeout(r, ms));
    // stop the context the way iOS does, then bring the app back to the front
    window.breakAudio = async state => {
      const c = A.ctx;
      await c.suspend();
      Object.defineProperty(c, 'state', { get: () => state });
      c.resume = () => new Promise(() => {});
      document.dispatchEvent(new Event('visibilitychange'));
      await wait(250);
      return c;
    };
    window.tap = act => A.actions[act] || CT.songUI.actions[act];
    window.loud = async () => {
      const an = A.ctx.createAnalyser(),
        d = new Float32Array((an.fftSize = 32768));
      CT.safeOut(A.ctx).connect(an);
      await wait(1800);
      an.getFloatTimeDomainData(d);
      return Math.sqrt(d.reduce((a, x) => a + x * x, 0) / d.length);
    };
  });

  for (const state of ['interrupted', 'running', 'suspended']) {
    const r = await page.evaluate(async state => {
      A.ensureAudio();
      CT.songState.id = CT.songs.all()[0].id;
      CT.songState.view = 'chart';
      const old = await breakAudio(state);
      tap('sg-play')({});
      const play = await loud(),
        fresh = A.ctx !== old;
      tap('sg-play')({}); // pause
      const paused = CT.songState.run.status,
        at = CT.songState.run.resumeAt,
        old2 = await breakAudio(state);
      tap('sg-play')({}); // resume
      await wait(100);
      const kept = CT.songState.run.k0 === at,
        resume = await loud(),
        fresh2 = A.ctx !== old2 && CT.songState.run.env.ctx === A.ctx;
      tap('sg-stop')({});
      return { play, fresh, paused, resume, fresh2, kept };
    }, state);
    ok(r.fresh && r.play > 0.005, `${state}: Play is heard`);
    ok(r.paused === 'paused' && r.fresh2 && r.kept && r.resume > 0.005, `${state}: a paused song resumes where it was`);
  }

  // a landing drill with the mic open
  const s = await page.evaluate(async () => {
    CT.songState.view = null;
    A.settings.input = 'mic';
    Object.assign(A.free, { drill: 'land' });
    A.startSession(A.freeCfg());
    await wait(1500);
    const mic = A.mic.alive;
    A.session.pause();
    const old = await breakAudio('running');
    tap('s-resume')({});
    const level = await loud();
    return {
      mic,
      level,
      fresh: A.ctx !== old,
      alive: A.mic.alive,
      heard: A.mic.listeners.length,
      status: A.session.status,
      notice: A.session.view.notice
    };
  });
  ok(s.mic && s.fresh && s.status === 'running' && s.level > 0.005, 'a paused drill resumes with the band');
  ok(s.alive && s.heard === 1 && !s.notice, 'and the mic listens again');

  const same = await page.evaluate(async () => {
    A.session.pause();
    const c = A.ctx;
    document.dispatchEvent(new Event('visibilitychange'));
    await wait(250);
    A.ensureAudio(true);
    return A.ctx === c;
  });
  ok(same, 'a healthy engine is kept');
  console.log('ERRORS', fails || 'none');
  await b.close();
  process.exit(fails ? 1 : 0);
})();
