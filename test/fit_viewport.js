// Practice screens fit the viewport: every running drill and the results screen, at phone sizes in both
// orientations, with no page scroll and nothing clipped off-screen. Also checks the zoom/selection lock.
// Run: python3 -m http.server 8765 --directory dist; node test/fit_viewport.js [shotDir]
const { chromium } = require('/opt/node-tools/node_modules/playwright');
const SHOTS = process.argv[2] || '';
const SIZES = [
  [320, 568],
  [375, 667],
  [390, 844],
  [430, 932],
  [568, 320],
  [667, 375],
  [844, 390],
  [932, 430]
];
const CASES = ['find', 'find3', 'name', 'build', 'call', 'sweep', 'land1', 'land4', 'open', 'guided-play', 'guided-land', 'results'];
(async () => {
  const browser = await chromium.launch({
    executablePath: '/usr/bin/google-chrome',
    headless: true,
    args: [
      '--use-fake-ui-for-media-stream',
      '--use-fake-device-for-media-stream',
      '--autoplay-policy=no-user-gesture-required',
      '--no-sandbox'
    ]
  });
  let fails = 0;
  const errs = [];
  const fail = m => {
    fails++;
    console.log('FAIL', m);
  };
  for (const [w, h] of SIZES) {
    const ctx = await browser.newContext({
      viewport: { width: w, height: h },
      deviceScaleFactor: SHOTS ? 2 : 1,
      hasTouch: true,
      isMobile: true
    });
    await ctx.grantPermissions(['microphone']);
    const page = await ctx.newPage();
    page.on('pageerror', e => errs.push(`${w}x${h} ${e.message}`));
    await page.goto('http://localhost:8765/index.html');
    await page.evaluate(() => {
      localStorage.clear();
      sessionStorage.setItem('tn.splash', '1');
    });
    await page.reload();
    await page.waitForTimeout(300);
    if (w === 390) {
      const meta = await page.evaluate(() => document.querySelector('meta[name=viewport]').content);
      if (!/user-scalable=no/.test(meta) || !/maximum-scale=1\b/.test(meta)) fail('viewport meta allows zoom: ' + meta);
      const css = await page.evaluate(() => {
        const b = getComputedStyle(document.body),
          i = document.createElement('input');
        document.body.appendChild(i);
        const ic = getComputedStyle(i);
        const r = {
          ta: b.touchAction,
          us: b.userSelect || b.webkitUserSelect,
          ius: ic.userSelect || ic.webkitUserSelect,
          ifs: parseFloat(ic.fontSize)
        };
        i.remove();
        return r;
      });
      if (css.ta !== 'manipulation') fail('body touch-action ' + css.ta);
      if (css.us !== 'none') fail('body user-select ' + css.us);
      if (css.ius === 'none') fail('inputs not selectable');
      if (css.ifs < 16) fail('input font-size ' + css.ifs);
      const blocked = await page.evaluate(() => {
        const e = new Event('gesturestart', { cancelable: true });
        document.dispatchEvent(e);
        return e.defaultPrevented;
      });
      if (!blocked) fail('gesturestart not prevented');
    }
    for (const c of CASES) {
      const r = await page.evaluate(async c => {
        const wait = ms => new Promise(r => setTimeout(r, ms));
        if (A.session) {
          A.session.cancel(false);
          A.endSession();
        }
        A.result = null;
        A.sheet = null;
        A.render();
        const free = patch => {
          Object.assign(A.free, { unit: 'C', quality: 'major', count: 20 }, patch);
          A.startSession(A.freeCfg());
        };
        A.settings.coachSeen = new Proxy({}, { get: () => 1 });
        if (c === 'find') free({ drill: 'find', task: 'tR' });
        else if (c === 'find3') free({ drill: 'find', task: 'tR35' });
        else if (c === 'name') free({ drill: 'name' });
        else if (c === 'build') free({ drill: 'build' });
        else if (c === 'call') free({ drill: 'call', degs: ['R', '3', '5'] });
        else if (c === 'sweep') free({ drill: 'sweep', degs: ['3'] });
        else if (c === 'land1') free({ drill: 'land', rung: 1, plan: 'announced', unit: 'C' });
        else if (c === 'land4') free({ drill: 'land', rung: 4, plan: 'live', unit: 'C' });
        else if (c === 'open') {
          A.free.unit = 'C';
          A.startSession({
            kind: 'free',
            title: 'Open position · C',
            quality: 'major',
            style: A.settings.style,
            input: 'self',
            gated: false,
            open: true,
            segments: [
              {
                unitId: 'C',
                stepKey: null,
                spec: { kind: 'degree', mode: 'screen', degs: ['R', '3', '5'] },
                sec: 36000,
                count: 20,
                role: 'main',
                title: 'Open shape · C'
              }
            ]
          });
        } else if (c === 'guided-play') A.startGuitar(20);
        else if (c === 'guided-land')
          A.startSession({
            kind: 'guided',
            title: 'C · Four chords',
            quality: 'major',
            style: A.settings.style,
            input: 'mic',
            gated: true,
            segments: [{ unitId: 'C', stepKey: 'L4a', sec: 36000, count: 20, role: 'main', title: 'Four chords' }]
          });
        else if (c === 'results') {
          A.startScreen(3, 'tR');
          const t0 = Date.now();
          while (!A.result && Date.now() - t0 < 30000) {
            const s = A.session;
            if (s && s.status === 'running' && s.prompt && !s.prompt.resolved && s.prompt.phase === 'tap') {
              const p = s.prompt;
              p.targets.filter(t => t.deg === p.order[p.phaseIdx]).forEach(t => s.tap(t.s, t.f));
            }
            await wait(40);
          }
        }
        await wait(c === 'results' ? 400 : 4200); // past the count-in
        const de = document.documentElement,
          W = innerWidth,
          H = innerHeight;
        const out = { sh: de.scrollHeight, ch: de.clientHeight, sw: de.scrollWidth, cw: de.clientWidth, over: [], small: [] };
        const root = c === 'results' ? document.getElementById('view') : document.querySelector('.sess');
        if (!root) {
          out.err = 'no root';
          return out;
        }
        if (root.scrollHeight > root.clientHeight + 1) out.over.push('root scroll ' + root.scrollHeight + '>' + root.clientHeight);
        root.querySelectorAll('*').forEach(el => {
          const b = el.getBoundingClientRect();
          if (!b.width || !b.height) return;
          const cs = getComputedStyle(el);
          if (cs.visibility === 'hidden' || el.closest('.ov')) return;
          if (el.closest('.staffwrap') && !el.classList.contains('staffwrap')) return; // scrolling strip is clipped on purpose
          if (b.bottom > H + 1 || b.right > W + 1 || b.top < -1 || b.left < -1)
            out.over.push(
              (el.id || el.className.baseVal || el.className || el.tagName) +
                ' ' +
                [b.left, b.top, b.right, b.bottom].map(Math.round).join(',')
            );
          else {
            // clipped by an ancestor that hides overflow
            for (let p = el.parentElement; p && p !== root.parentElement; p = p.parentElement) {
              const ps = getComputedStyle(p);
              if (ps.overflowY !== 'visible' || ps.overflowX !== 'visible') {
                const pb = p.getBoundingClientRect();
                if (b.bottom > pb.bottom + 2 || b.top < pb.top - 2) {
                  if (!p.classList.contains('staffwrap'))
                    out.over.push('clip ' + (el.id || el.className.baseVal || el.className || el.tagName) + ' in ' + (p.id || p.className));
                }
                break;
              }
            }
          }
        });
        const board = root.querySelector('#boardbox svg, .staffwrap');
        if (board) {
          const b = board.getBoundingClientRect();
          out.board = [Math.round(b.width), Math.round(b.height)];
          if (board.classList.contains('staffcard') ? b.width < 200 : b.height < 90 || b.width < 120) out.small.push('board ' + out.board);
        }
        root.querySelectorAll('.btn, .iconbtn').forEach(el => {
          const b = el.getBoundingClientRect();
          if (b.width && (b.height < 34 || b.width < 34))
            out.small.push('button ' + (el.dataset.act || '') + ' ' + Math.round(b.width) + 'x' + Math.round(b.height));
        });
        out.over = [...new Set(out.over)].slice(0, 6);
        return out;
      }, c);
      const tag = `${w}x${h} ${c}`;
      if (r.err) fail(tag + ' ' + r.err);
      if (r.sh > r.ch || r.sw > r.cw) fail(`${tag} document scrolls ${r.sw}x${r.sh} > ${r.cw}x${r.ch}`);
      if (r.over.length) fail(`${tag} overflow: ${r.over.join(' | ')}`);
      if (r.small.length) fail(`${tag} too small: ${r.small.join(' | ')}`);
      if (c !== 'results') {
        const lock = await page.evaluate(() => [
          getComputedStyle(document.documentElement).overflow,
          getComputedStyle(document.body).overflow,
          getComputedStyle(document.body).overscrollBehaviorY
        ]);
        if (lock[0] !== 'hidden' || lock[1] !== 'hidden' || lock[2] !== 'none') fail(`${tag} scroll not locked ${lock}`);
      }
      if (SHOTS) await page.screenshot({ path: `${SHOTS}/${w}x${h}-${c}.png` });
    }
    await page.evaluate(() => {
      if (A.session) {
        A.session.cancel(false);
        A.endSession();
      }
      A.result = null;
      A.render();
    });
    const unlocked = await page.evaluate(() => getComputedStyle(document.body).overflow);
    if (unlocked === 'hidden' && w === 390) {
      /* menus scroll inside #view; body may stay hidden */
    }
    await ctx.close();
  }
  if (errs.length) {
    fails++;
    console.log('PAGE ERRORS\n' + [...new Set(errs)].join('\n'));
  }
  console.log(fails ? `${fails} failures` : 'ALL PASS');
  await browser.close();
  process.exit(fails ? 1 : 0);
})();
