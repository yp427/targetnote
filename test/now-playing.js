// Control Center now-playing card: metadata names the app and activity, play/pause drive the session.
const { chromium } = require('/opt/node-tools/node_modules/playwright');
(async () => {
  const browser = await chromium.launch({
    executablePath: '/usr/bin/google-chrome',
    headless: true,
    args: ['--autoplay-policy=no-user-gesture-required', '--no-sandbox']
  });
  const page = await browser.newPage();
  const errs = [];
  page.on('pageerror', e => errs.push(e.message));
  await page.addInitScript(() => {
    const h = {};
    window.__h = h;
    const orig = navigator.mediaSession.setActionHandler.bind(navigator.mediaSession);
    navigator.mediaSession.setActionHandler = (a, f) => {
      h[a] = f;
      try {
        orig(a, f);
      } catch (e) {}
    };
  });
  await page.goto('http://localhost:8765/index.html');
  await page.evaluate(() => localStorage.clear());
  await page.reload();
  let fails = 0;
  const ok = (c, m) => {
    console.log((c ? 'ok   ' : 'FAIL ') + m);
    if (!c) fails++;
  };
  const md = () =>
    page.evaluate(() => {
      const m = navigator.mediaSession.metadata;
      return m && { title: m.title, artist: m.artist, art: m.artwork.map(a => a.src), state: navigator.mediaSession.playbackState };
    });
  let m = await md();
  ok(m && m.artist === 'targetnote' && m.art.some(s => /icon-512\.png$/.test(s)), 'idle card names the app with the logo');
  ok(
    await page.evaluate(
      () => typeof __h.play === 'function' && typeof __h.pause === 'function' && __h.nexttrack === null && __h.seekto === null
    ),
    'play/pause wired, skip and seek cleared'
  );
  await page.evaluate(() => {
    A.result = null;
    A.startScreen(10);
  });
  await page.waitForTimeout(1300);
  m = await md();
  ok(m.state === 'playing' && m.title !== 'targetnote', 'session shows its title, playing: ' + m.title);
  await page.evaluate(() => __h.pause());
  await page.waitForTimeout(200);
  ok(await page.evaluate(() => A.session && A.session.status === 'paused'), 'card pause pauses the session');
  ok((await md()).state === 'paused', 'card shows paused');
  await page.evaluate(() => __h.play());
  await page.waitForTimeout(300);
  ok(await page.evaluate(() => A.session && A.session.status === 'running'), 'card play resumes the session');
  console.log('ERRORS', errs.length ? errs.join('\n') : 'none');
  await browser.close();
  process.exit(fails || errs.length ? 1 : 0);
})();
