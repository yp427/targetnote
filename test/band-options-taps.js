// Tapping through the band options sheet on a phone: the sheet stays where it is scrolled, so a second tap in the same
// place hits the button next to the first one, in every style and from every page that opens the sheet.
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
  const sel = (k, v) => `.sheet [data-k="${k}"]${v ? `[data-v="${v}"]` : ''}`;
  const at = s =>
    page.evaluate(s => {
      const r = document.querySelector(s).getBoundingClientRect();
      return [r.x + r.width / 2, r.y + r.height / 2];
    }, s);
  const value = (id, k) => page.evaluate(([id, k]) => CT.styleOpts(id)[k], [id, k]);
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
      // jazz styles and Lo-fi choose piano or guitar; the others switch each instrument on and off
      const pairs = await page.evaluate(() => {
        const comps = [...document.querySelectorAll('.sheet [data-k="comp"]')].map(e => e.dataset.v);
        if (comps.length)
          return comps.includes('guitar') && comps.includes('keys') ? [['comp', 'guitar', 'keys']] : [['comp', ...comps.slice().reverse()]];
        return ['first', 'second'].filter(k => document.querySelector(`.sheet [data-k="${k}"]`)).map(k => [k]);
      });
      for (const [k, a, b] of pairs) {
        await page.evaluate(s => document.querySelector(s).scrollIntoView({ block: 'center' }), sel(k, a));
        const start = await value(id, k),
          pa = await at(sel(k, a)),
          pb = b ? await at(sel(k, b)) : pa;
        await page.touchscreen.tap(...pa);
        const mid = await value(id, k);
        await page.touchscreen.tap(...pb);
        const end = await value(id, k);
        taps += 2;
        if (a ? mid !== a || (b && end !== b) : mid === start || end !== start) fails.push(`${where} ${id} ${k}: ${start} ${mid} ${end}`);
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
