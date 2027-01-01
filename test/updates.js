// A newly published version loads when the app comes back to the front, keeps the open page, and never interrupts
// a drill, Settings or a lead sheet. Run: python3 -m http.server 8765 --directory dist; node test/updates.js
const { chromium } = require('/opt/node-tools/node_modules/playwright');
(async () => {
  const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', headless: true, args: ['--no-sandbox'] });
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' });
  const page = await ctx.newPage();
  let version = null; // null: the built one
  await page.route('**/version.txt', r => (version ? r.fulfill({ body: version }) : r.continue()));
  await page.goto('http://localhost:8765/index.html');
  await page.waitForTimeout(300);
  let fails = 0;
  // comes back to the front in the given state; true when the page reloaded
  const comeBack = async setUp => {
    await page.evaluate(setUp);
    await page.evaluate(() => {
      window.oldPage = true;
      document.dispatchEvent(new Event('visibilitychange'));
    });
    await page.waitForTimeout(700);
    return page.evaluate(() => !window.oldPage);
  };
  const check = (name, got, want) => {
    if (got !== want) fails++;
    console.log(got === want ? 'ok  ' : 'FAIL', name);
  };
  const guitar = () => {
    A.pathway = 'guitar';
    A.tab = 'practice';
    A.unitSel = 'C';
    A.render();
  };
  check('same version: stays', await comeBack(guitar), false);
  version = 'not a version';
  check('unreadable version: stays', await comeBack(guitar), false);
  version = '0123456789ab';
  check(
    'in Settings: stays',
    await comeBack(() => {
      A.tab = 'settings';
      A.render();
    }),
    false
  );
  check(
    'in lead sheets: stays',
    await comeBack(() => {
      A.tab = 'practice';
      CT.songUI.open('lib');
    }),
    false
  );
  check(
    'in a drill: stays',
    await comeBack(() => {
      CT.songState.view = null;
      A.startScreen(10, 'tR');
    }),
    false
  );
  await page.reload();
  await page.waitForTimeout(300);
  check('new version: loads', await comeBack(guitar), true);
  check('same page after it loads', await page.evaluate(() => A.pathway + A.tab + A.unitSel), 'guitarpracticeC');
  console.log(fails ? `${fails} failed` : 'ALL PASS');
  await browser.close();
  process.exit(fails ? 1 : 0);
})();
