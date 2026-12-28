// Visual count-in card: shows over the song chart and a landing session during the count-in bar, fills one
// slash per click, follows the time signature, and goes away when the band comes in. Screenshots to /tmp/ci-*.png
const { chromium } = require('/opt/node-tools/node_modules/playwright');
const fs = require('fs');
const html = fs.readFileSync(__dirname + '/fixtures/abc.html', 'utf8');
(async () => {
  const browser = await chromium.launch({
    executablePath: '/usr/bin/google-chrome',
    headless: true,
    args: [
      '--autoplay-policy=no-user-gesture-required',
      '--no-sandbox',
      '--use-fake-ui-for-media-stream',
      '--use-fake-device-for-media-stream'
    ]
  });
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true });
  await ctx.grantPermissions(['microphone']);
  const page = await ctx.newPage();
  const errs = [];
  page.on('pageerror', e => errs.push(e.message));
  page.on('console', m => {
    if (m.type() === 'error') errs.push(m.text());
  });
  await page.goto('http://localhost:8765/index.html');
  await page.evaluate(() => {
    localStorage.clear();
    localStorage.setItem('ct1.stock', '99');
    sessionStorage.setItem('tn.splash', '1');
  });
  await page.reload();
  await page.waitForTimeout(400);
  const shot = n => page.screenshot({ path: '/tmp/ci-' + n + '.png' });
  const state = () =>
    page.evaluate(() => {
      const c = document.querySelector('.cntin');
      return c ? c.querySelectorAll('i').length + ':' + c.querySelectorAll('i.on').length : 'none';
    });
  // song chart playback at 60 bpm: a beat a second
  await page.click('[data-act=sg-lib]');
  await page.click('#songroot [data-act=sg-import]');
  await page.fill('#sgpaste', html);
  await page.click('[data-act=sg-doimport]');
  await page.waitForTimeout(200);
  await page.evaluate(() => {
    const s = CT.songs.all()[0];
    s.tempo = 60;
    CT.songs.save(s);
  });
  await page.click('[data-act=sg-play]');
  const seen = [];
  for (let k = 0; k < 11; k++) {
    await page.waitForTimeout(450);
    const s = await state();
    if (seen[seen.length - 1] !== s) seen.push(s);
    if (s === '4:2') await shot('song-dark');
  }
  console.log('song', seen.join(' '));
  if (!seen.includes('4:1') || !seen.includes('4:4') || seen[seen.length - 1] !== 'none')
    throw new Error('song count-in ' + seen.join(' '));
  await page.click('[data-act=sg-stop]');
  // stop during the count-in hides the card
  await page.evaluate(() => document.documentElement.setAttribute('data-theme', 'light'));
  await page.click('[data-act=sg-play]');
  await page.waitForTimeout(1300);
  await shot('song-light');
  if ((await state()) === 'none') throw new Error('no card in light');
  await page.click('[data-act=sg-stop]');
  await page.waitForTimeout(200);
  if ((await state()) !== 'none') throw new Error('card stayed after stop');
  await page.evaluate(() => document.documentElement.setAttribute('data-theme', 'dark'));
  // click times follow the meter
  const ct = await page.evaluate(() =>
    [null, '3/4', '6/8', '7/8'].map(m => CT.countIn.clickTimes(m && CT.METERS ? CT.METERS[m] : null, 1, 4).length).join(',')
  );
  console.log('clicks', ct);
  // a landing session (Open mode) at 60 bpm
  await page.click('[data-act=sg-back]').catch(() => {});
  await page.evaluate(() => {
    if (CT.songState && CT.songState.close) CT.songState.close();
    A.settings.input = 'none';
    Object.assign(A.free, { drill: 'land' });
    const cfg = A.freeCfg();
    cfg.tempo = 60;
    A.startSession(cfg);
  });
  const ls = [];
  for (let k = 0; k < 12; k++) {
    await page.waitForTimeout(450);
    const s = await state();
    if (ls[ls.length - 1] !== s) ls.push(s);
    if (s === '4:3') await shot('land');
  }
  console.log('land', ls.join(' '));
  if (!ls.includes('4:1') || !ls.includes('4:4') || ls[ls.length - 1] !== 'none') throw new Error('land count-in ' + ls.join(' '));
  if (errs.length) {
    console.log('ERRORS', errs.join('\n'));
    process.exit(1);
  }
  console.log('ERRORS none');
  await browser.close();
})().catch(e => {
  console.log('FAIL', e.message);
  process.exit(1);
});
