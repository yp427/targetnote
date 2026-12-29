// The bold look keeps its own colours whatever theme is saved; the simple look still follows the theme.
// Needs: python3 -m http.server 8765 --directory dist
const { chromium } = require('/opt/node-tools/node_modules/playwright');
const URL = 'http://localhost:8765/index.html';
let fails = 0;
const ok = (c, m) => {
  console.log((c ? 'ok   ' : 'FAIL ') + m);
  if (!c) fails++;
};
(async () => {
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', headless: true, args: ['--no-sandbox'] });
  // every colour variable in the light theme, on each section, before and after a visit to the other look
  const colours = async (look, theme, scheme = 'dark') => {
    const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, colorScheme: scheme }),
      p = await ctx.newPage();
    await ctx.addInitScript(
      s => {
        sessionStorage.setItem('tn.splash', '1');
        localStorage.setItem('ct1.settings', JSON.stringify(s));
      },
      { look, theme }
    );
    await p.goto(URL);
    await p.waitForFunction(() => document.querySelector('.landing'));
    const read = () =>
      p.evaluate(() => {
        const root = document.documentElement,
          names = [...document.styleSheets].flatMap(s => [...s.cssRules]).find(r => r.selectorText === ':root[data-theme="light"]').style,
          out = {},
          was = root.dataset.sec;
        for (const sec of ['home', 'tap', 'play', 'songs']) {
          root.dataset.sec = sec;
          const v = getComputedStyle(root);
          for (const n of names) out[sec + n] = v.getPropertyValue(n);
          out[sec + 'edge'] = getComputedStyle(document.getElementById('topedge')).backgroundColor;
        }
        root.dataset.sec = was;
        out.bar = document.getElementById('themecolor').content;
        return out;
      });
    const first = await read();
    await p.evaluate(l => {
      A.settings.look = l === 'bold' ? 'simple' : 'bold';
      A.applyTheme();
      A.settings.look = l;
      A.applyTheme();
    }, look);
    ok(JSON.stringify(await read()) === JSON.stringify(first), `${look}, ${theme}: same colours after switching look and back`);
    await ctx.close();
    return first;
  };
  const [dark, light, auto, sdark, slight] = await Promise.all([
    colours('bold', 'dark'),
    colours('bold', 'light'),
    colours('bold', 'auto', 'light'),
    colours('simple', 'dark'),
    colours('simple', 'light')
  ]);
  const diff = (x, y) => Object.keys(x).filter(k => x[k] !== y[k]);
  ok(Object.keys(dark).length > 200, `colours read (${Object.keys(dark).length})`);
  ok(!diff(dark, light).length, `bold: light theme changes nothing ${diff(dark, light).join(' ')}`);
  ok(!diff(dark, auto).length, `bold: auto theme on a light phone changes nothing ${diff(dark, auto).join(' ')}`);
  ok(light.tapedge === 'rgb(240, 90, 40)', `bold: Tap's orange runs behind the status bar (${light.tapedge})`);
  ok(slight['tap--bg'] !== sdark['tap--bg'] && slight['tap--R'] !== sdark['tap--R'], 'simple: light theme still applies');
  await b.close();
  console.log(fails ? fails + ' FAILED' : 'ALL PASS');
  process.exit(fails ? 1 : 0);
})();
