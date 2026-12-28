// Pause and resume with real taps in both looks: on the pause screen, and from the home card after the app was closed.
const { chromium } = require('/opt/node-tools/node_modules/playwright');
const SIZES = [
  { width: 390, height: 844 },
  { width: 320, height: 568 },
  { width: 375, height: 667 },
  { width: 844, height: 390 }
];
(async () => {
  const browser = await chromium.launch({
    executablePath: '/usr/bin/google-chrome',
    headless: true,
    args: [
      '--autoplay-policy=no-user-gesture-required',
      '--use-fake-ui-for-media-stream',
      '--use-fake-device-for-media-stream',
      '--no-sandbox'
    ]
  });
  let fails = 0;
  const ok = (c, m) => {
    console.log((c ? 'ok   ' : 'FAIL ') + m);
    if (!c) fails++;
  };
  const errs = [];
  const run = async (look, path, viewport) => {
    const name = `${look} ${path} ${viewport.width}x${viewport.height}`;
    const ctx = await browser.newContext({ viewport, hasTouch: true, isMobile: true });
    await ctx.grantPermissions(['microphone']);
    const page = await ctx.newPage();
    page.on('pageerror', e => errs.push(name + ': ' + e.message));
    await page.addInitScript(() => sessionStorage.setItem('tn.splash', '1'));
    await page.goto('http://localhost:8765/index.html');
    await page.evaluate(l => CT.saveSettings(Object.assign(CT.settings(), { look: l })), look);
    await page.reload();
    const state = () =>
      page.evaluate(() => {
        const s = CT.app.session;
        return s && { id: s.id, status: s.status, n: s.segState[s.segIdx].n, ms: s.activeMs, prompt: !!s.prompt };
      });
    const running = () =>
      page.waitForFunction(() => CT.app.session && CT.app.session.status === 'running' && CT.app.session.prompt, null, { timeout: 15000 });
    await page.evaluate(p => (p === 'tap' ? CT.app.startScreen(10) : CT.app.startSession(CT.app.freeCfg())), path);
    await running();
    if (path === 'tap')
      await page.evaluate(() => {
        const s = CT.app.session;
        for (let i = 0; i < 3 && !s.prompt.resolved; i++) s.prompt.targets.slice().forEach(t => s.tap(t.s, t.f));
      });
    await page.waitForTimeout(400);
    await page.tap('[data-act=s-pause]');
    const a = await state();
    ok(a.status === 'paused', name + ': pause button pauses');
    await page.tap('[data-act=s-resume]');
    await running();
    const b = await state();
    ok(b.id === a.id && b.n >= a.n, name + ': Resume on the pause screen carries on');
    await page.tap('[data-act=s-pause]');
    const c = await state();
    await page.reload();
    await page.waitForSelector('.pausedc');
    // the card must not cover the section names
    const covered = await page.evaluate(() =>
      [...document.querySelectorAll('.landing .ptile b')]
        .filter(e => {
          const r = e.getBoundingClientRect();
          const hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
          return !hit || !e.parentNode.contains(hit);
        })
        .map(e => e.textContent)
    );
    ok(!covered.length, name + ': paused card leaves the section names clear ' + covered.join());
    await page.tap('[data-act=resume-active]');
    await page.waitForSelector('[data-act=s-resume]');
    const d = await state();
    ok(d && d.id === c.id && d.n === c.n, `${name}: home card reopens the same session (${c.n} done)`);
    await page.tap('[data-act=s-resume]');
    await running();
    ok((await state()).id === c.id, name + ': it runs again');
    await page.tap('[data-act=s-pause]');
    await page.reload();
    await page.tap('[data-act=drop-active]');
    ok(await page.evaluate(() => !CT.activeStore.get() && !document.querySelector('.pausedc')), name + ': X on the card drops it');
    await ctx.close();
  };
  for (const look of ['bold', 'simple']) for (const path of ['tap', 'play']) for (const v of SIZES) await run(look, path, v);
  console.log('ERRORS', errs.length ? errs.join('\n') : 'none');
  await browser.close();
  process.exit(fails || errs.length ? 1 : 0);
})();
