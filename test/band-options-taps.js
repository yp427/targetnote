// Tapping through the band options sheet on a phone: the sheet stays where it is scrolled, so a second tap in the same
// place undoes the first one, in every style and from every page that opens the sheet.
const { chromium } = require('/opt/node-tools/node_modules/playwright');
(async () => {
  const browser = await chromium.launch();
  const page = await (await browser.newContext({ viewport: { width: 390, height: 664 }, hasTouch: true, isMobile: true })).newPage();
  const errs = [],
    fails = [];
  page.on('pageerror', e => errs.push(e.message));
  await page.goto('http://localhost:8765/index.html');
  await page.reload(); // the splash plays once
  await page.waitForTimeout(400);
  const styles = await page.evaluate(() => Object.keys(CT.STYLES));
  const at = s =>
    page.evaluate(s => {
      const r = document.querySelector(s).getBoundingClientRect();
      return [r.x + r.width / 2, r.y + r.height / 2];
    }, s);
  let taps = 0;
  for (const where of ['free', 'session'])
    for (const id of styles) {
      await page.evaluate(
        ([where, id]) => {
          localStorage.clear();
          CT.setAllStyleOpts({});
          A.settings.style = id;
          A.showSheet({ type: 'style', where, style: id, song: null });
        },
        [where, id]
      );
      const rows = await page.evaluate(() => [...document.querySelectorAll('.sheet [data-act="so-mute"]')].map(e => e.dataset.k));
      const playing = r => page.evaluate(([id, r]) => CT.rowOn(CT.styleOpts(id), id, r), [id, r]);
      for (const r of rows) {
        const s = `.sheet [data-act="so-mute"][data-k="${r}"]`;
        await page.evaluate(s => document.querySelector(s).scrollIntoView({ block: 'center' }), s);
        const seen = [await playing(r)],
          p = await at(s);
        for (let i = 0; i < 2; i++) {
          await page.touchscreen.tap(...p);
          seen.push(await playing(r));
        }
        taps += 2;
        if (seen[1] === seen[0] || seen[2] !== seen[0]) fails.push(`${where} ${id} ${r}: ${seen}`);
      }
      const style = await page.evaluate(() => A.sheet && A.sheet.style);
      if (style !== id) fails.push(`${where} ${id}: a tap changed the style to ${style}`);
    }
  // a sheet opened again starts at the top
  const again = await page.evaluate(() => {
    A.showSheet({ type: 'style', where: 'free', style: 'jazz', song: null });
    return document.querySelector('.sheet').scrollTop;
  });
  if (again !== 0) fails.push('a new sheet opens scrolled down');
  console.log(styles.length + ' styles, ' + taps + ' taps');
  console.log('FAILS', fails.length ? fails.join('\n') : 'none');
  console.log('ERRORS', errs.length ? errs.join('\n') : 'none');
  await browser.close();
})();
