// The band options sheet by taps: every control of a row, reverting, tempo, reloading and the sheet inside a session.
const { chromium } = require('/opt/node-tools/node_modules/playwright');
(async () => {
  const browser = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] });
  const page = await (
    await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true })
  ).newPage();
  const errs = [],
    ok = (yes, what) => yes || errs.push('WRONG: ' + what);
  page.on('pageerror', e => errs.push(e.message));
  page.on('console', m => {
    if (m.type() === 'error') errs.push(m.text());
  });
  await page.goto('http://localhost:8765/index.html');
  await page.evaluate(() => localStorage.clear());
  await page.reload();
  await page.waitForTimeout(300);
  await page.click('[data-act="pick-path"][data-v="guitar"]');
  await page.click('[data-act="tab"][data-v="free"]');
  await page.click('[data-act="free-set"][data-k="drill"][data-v="land"]');
  await page.waitForTimeout(100);
  await page.locator('.so-sum').scrollIntoViewIfNeeded();
  await page.screenshot({ path: '/tmp/so-free.png' });
  await page.click('.so-sum');
  await page.waitForTimeout(150);
  const r = {};
  await page.click('[data-act="so-fold"][data-k="groove"]');
  r.def = await page.locator('.so-bpm').inputValue();
  await page.screenshot({ path: '/tmp/so-sheet-jazz.png' });
  // jazz tweaks
  await page.click('[data-act="so-set"][data-k="feel"][data-v="double"]');
  await page.click('[data-act="so-open"][data-k="drums"]');
  await page.click('[data-act="so-set"][data-k="cymbal"][data-v="hat24"]');
  await page.click('[data-act="so-mute"][data-k="guitar"]'); // the guitar joins the piano
  await page.click('[data-act="so-menu"][data-k="guitar"]');
  await page.click('[data-act="so-sound"][data-k="guitar"][data-v="nylon"]');
  await page.click('[data-act="so-menu"][data-k="extras"]');
  await page.click('[data-act="so-extra"][data-v="organ"]');
  await page.click('[data-act="so-extra"][data-v="congas"]');
  await page.mouse.click(5, 5); // above the sheet: closes the menu and leaves the sheet
  ok(!(await page.$('.so-pop')), 'a tap beside the menu closes it');
  ok(await page.$('.sheet.so'), 'and only the menu');
  await page.click('[data-act="so-open"][data-k="keys"]');
  await page.locator('[data-act="so-busy"][data-k="bKeys"]').fill('0.9');
  await page.locator('[data-act="so-vol"][data-k="vBass"]').fill('0.5');
  const j = await page.evaluate(() => CT.styleOpts('jazz'));
  ok(j.keys && j.guitar && j.sGuitar === 'nylon' && j.x_organ && j.x_congas && !j.x_tamb, 'piano, nylon, organ and congas together');
  ok(j.bKeys === 0.9 && j.vBass === 0.5 && j.bGuitar === 0.5, 'each row has its own busyness and volume');
  ok((await page.textContent('[data-row="keys"] .so-set')) === 'Packed', 'the word follows the slider');
  ok((await page.textContent('[data-row="extras"] .so-nm')) === 'B3 organ + 1', 'the extras row counts what is on');
  await page.click('[data-act="so-bpm-step"][data-v="1"]');
  await page.click('[data-act="so-bpm-step"][data-v="1"]');
  r.jazzBpm = await page.locator('.so-bpm').inputValue();
  await page.screenshot({ path: '/tmp/so-sheet-jazz-changed.png' });
  // R&B tweaks then restore
  await page.click('[data-act="so-fold"][data-k="style"]');
  await page.click('[data-act="so-style"][data-v="rnb"]');
  await page.click('[data-act="so-mute"][data-k="drums"]');
  await page.click('[data-act="so-fold"][data-k="groove"]');
  await page.click('[data-act="so-set"][data-k="feel"][data-v="half"]');
  await page.locator('.so-bpm').fill('70');
  await page.locator('.so-bpm').press('Enter');
  await page.waitForTimeout(50);
  await page.screenshot({ path: '/tmp/so-sheet-rnb-changed.png' });
  await page.click('[data-act="so-restore"]');
  ok(
    !(await page.evaluate(() => CT.styleOptsChanged('rnb'))) && (await page.evaluate(() => CT.styleOpts('jazz').guitar)),
    'one style reverts alone'
  );
  await page.click('[data-act="so-bpm-step"][data-v="1"]');
  await page.click('[data-act="so-bpm-reset"]');
  ok((await page.evaluate(() => CT.styleOpts('rnb').bpm)) == null, 'the tempo resets');
  await page.click('[data-act="so-fold"][data-k="style"]');
  await page.click('[data-act="so-style"][data-v="jazz"]');
  await page.click('[data-act="so-play"]');
  await page.waitForTimeout(600);
  r.demo = await page.evaluate(() => !!A.demo);
  await page.click('[data-act="close-sheet"]');
  r.demoAfterClose = await page.evaluate(() => !!A.demo);
  r.cfgTempo = await page.evaluate(() => A.freeCfg().tempo);
  await page.screenshot({ path: '/tmp/so-free-after.png' });
  // persistence across reload
  await page.reload();
  await page.waitForTimeout(300);
  ok(await page.evaluate(() => CT.styleOpts('jazz').guitar && CT.styleOpts('jazz').sGuitar === 'nylon'), 'the choices survive a reload');
  // session gear
  await page.evaluate(() => {
    A.settings.input = 'self';
    A.pathway = 'guitar';
    A.tab = 'free';
    A.free.drill = 'land';
    A.render();
  });
  await page.click('[data-act="free-start"]');
  await page.waitForTimeout(1500);
  r.bandOpts = await page.evaluate(() => A.band.opts);
  await page.click('.gearbtn');
  await page.waitForTimeout(150);
  r.statusWithPopup = await page.evaluate(() => A.session.status);
  if (r.statusWithPopup !== 'running') errs.push('session stopped when the pop-up opened');
  await page.screenshot({ path: '/tmp/so-sheet-session.png' });
  await page.click('[data-act="so-fold"][data-k="groove"]');
  await page.click('[data-act="so-set"][data-k="feel"][data-v="four"]');
  await page.click('[data-act="close-sheet"]');
  await page.waitForTimeout(4500); // the band plays on while the pop-up is open
  r.bandOptsAfter = await page.evaluate(() => A.band.opts.feel);
  r.liveTempo = await page.evaluate(() => A.session.land.tempo);
  // revert all asks first
  await page.click('.gearbtn');
  await page.click('[data-act="so-all"]');
  ok(await page.evaluate(() => CT.styleOptsChanged('jazz')), 'the first tap only asks');
  await page.click('[data-act="so-all"]');
  ok(!(await page.evaluate(() => CT.changedStyles().length)), 'the second tap reverts every style');
  console.log(JSON.stringify(r, null, 1));
  console.log('ERRORS', errs.length ? errs.join('\n') : 'none');
  await browser.close();
})();
