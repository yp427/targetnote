// The degree circles beside a step's title, on the Practice card and in the step sheet, for every step:
// inside the card, clear of each other and of the title. Portrait phone sizes.
// Run: python3 -m http.server 8765 --directory dist; node test/step-pictures.js [shotDir]
const { chromium } = require('/opt/node-tools/node_modules/playwright');
const SHOTS = process.argv[2] || '';
(async () => {
  const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', headless: true, args: ['--no-sandbox'] });
  let fails = 0;
  let seen = 0;
  for (const width of [320, 390]) {
    const ctx = await browser.newContext({ viewport: { width, height: 844 }, deviceScaleFactor: 2, colorScheme: 'dark' });
    const page = await ctx.newPage();
    await page.addInitScript(() => sessionStorage.setItem('tn.splash', '1'));
    await page.goto('http://localhost:8765/index.html');
    await page.waitForTimeout(300);
    const cases = await page.evaluate(() => [
      ...CT.PLAY.map(s => ['card', s.key]),
      ...CT.PLAY.map(s => ['sheet', s.key]),
      ...CT.SCREEN.map(s => ['sheet', s.key])
    ]);
    for (const [where, key] of cases) {
      const problems = await page.evaluate(
        ([where, key]) => {
          const screen = CT.SCREEN.some(s => s.key === key);
          A.tab = 'practice';
          A.pathway = screen ? 'screen' : 'guitar';
          A.unitSel = 'C';
          CT.frontier = () => ({ unitId: 'C', stepKey: key });
          A.sheet = where === 'sheet' ? { type: 'step', u: screen ? CT.SCR : 'C', k: key } : null;
          A.render();
          A.renderSheet();
          const top = document.querySelector(where === 'sheet' ? '.sheet .herotop' : '.card.hero .herotop');
          if (!top) return ['not drawn'];
          const area = top.getBoundingClientRect();
          const text = top.querySelector('.grow').getBoundingClientRect();
          const out = [];
          let edge = area.left - 0.5;
          top.querySelectorAll('.heropic .gl').forEach(el => {
            const b = el.getBoundingClientRect();
            if (b.left < edge) out.push(`${el.textContent} starts at ${b.left}, before ${edge}`);
            if (b.right > text.left) out.push(`${el.textContent} runs under the title`);
            edge = b.right;
          });
          if (top.scrollWidth > top.clientWidth) out.push('row wider than the card');
          return out;
        },
        [where, key]
      );
      seen++;
      if (problems.length) {
        fails++;
        console.log(`FAIL ${width} ${where} ${key}: ${problems.join('; ')}`);
      }
      if (SHOTS) await page.screenshot({ path: `${SHOTS}/${width}-${where}-${key}.png` });
    }
    await ctx.close();
  }
  console.log(fails ? `${fails} of ${seen} failed` : `ALL PASS (${seen})`);
  await browser.close();
  process.exit(fails ? 1 : 0);
})();
