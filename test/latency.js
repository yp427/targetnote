// Delay handling in landing drills: judge time follows the measured offset, the set ends with the bars on the
// staff, misses are explained, and the count-in card stays off the staff.
const { chromium } = require('/opt/node-tools/node_modules/playwright');
(async () => {
  const browser = await chromium.launch({
    executablePath: '/usr/bin/google-chrome',
    args: [
      '--no-sandbox',
      '--autoplay-policy=no-user-gesture-required',
      '--use-fake-ui-for-media-stream',
      '--use-fake-device-for-media-stream'
    ]
  });
  const errs = [];
  let fails = 0;
  const ok = (c, m) => {
    console.log((c ? 'ok   ' : 'FAIL ') + m);
    if (!c) fails++;
  };
  const open = async (w, h) => {
    const p = await browser.newPage({ viewport: { width: w, height: h } });
    p.on('pageerror', e => errs.push(e.message));
    await p.goto('http://localhost:8765/index.html');
    await p.evaluate(() => sessionStorage.setItem('tn.splash', '1'));
    await p.reload();
    await p.waitForTimeout(300);
    return p;
  };
  // offset ms, and when the note reaches the app after beat 1 (ms)
  const run = (p, rung, count, offset, arrive) =>
    p.evaluate(
      async ([rung, count, offset, arrive]) => {
        Object.assign(A.settings, { micOffsetMs: offset, timing: 'beat', loopBars: 2, barsEach: 1 });
        Object.assign(A.free, { drill: 'land', rung, plan: 'announced', unit: 'C', quality: 'major', count });
        CT.log.replace([]);
        A.result = null;
        const c = A.freeCfg();
        c.tempo = 240;
        A.startSession(c);
        let s,
          extra = 0,
          lastT = 0;
        const t0 = Date.now();
        while (!A.result && Date.now() - t0 < 40000) {
          await new Promise(r => setTimeout(r, 10));
          s = A.session;
          const L = s && s.land;
          if (!L || !L.running) continue;
          const now = A.ctx.currentTime;
          if (A.mic.running) {
            s.notes = s.notes.filter(n => n.bot);
          }
          L.events.forEach(e => {
            if (!e.bot && now >= e.t + arrive / 1000) {
              e.bot = 1;
              s.onNote({ t: now - offset / 1000, midi: 60 + e.pcs[0], bot: 1 });
            }
          });
          if (L.ending) {
            const sn = s.landSnapshot();
            extra = Math.max(extra, sn.targets.filter(t => t.t >= L.nextBarT - 0.01).length);
          }
        }
        const r = CT.log.all().filter(x => x.d === 'land');
        return { n: r.length, ok: r.filter(x => x.c).length, extra, why: A.result && A.result.session.missText };
      },
      [rung, count, offset, arrive]
    );
  const [a, b, c, p, l] = await Promise.all([open(390, 844), open(390, 844), open(390, 844), open(390, 844), open(844, 390)]);
  const card = async pg => {
    await pg.evaluate(() => {
      Object.assign(A.free, { drill: 'land', rung: 1, plan: 'announced', count: 5 });
      const c = A.freeCfg();
      c.tempo = 60;
      A.startSession(c);
    });
    await pg.waitForTimeout(2200);
    return pg.evaluate(() => {
      const C = document.querySelector('.cntcard').getBoundingClientRect(),
        S = document.querySelector('#staffwrap').getBoundingClientRect();
      return {
        clear: C.left >= S.right || C.right <= S.left || C.top >= S.bottom || C.bottom <= S.top,
        inside: C.top >= 0 && C.left >= 0 && C.bottom <= innerHeight && C.right <= innerWidth
      };
    });
  };
  const [r1, r2, r3, cp, cl] = await Promise.all([run(a, 1, 5, 0, 60), run(b, 1, 4, 300, 320), run(c, 3, 8, 0, 230), card(p), card(l)]);
  console.log(JSON.stringify([r1, r2, r3]));
  ok(r1.n === 5 && r1.ok === 5, 'on-time notes score, set stops at the count');
  ok(
    [r1, r2, r3].every(r => r.extra === 0),
    'no unplayed targets on the staff at the end'
  );
  ok(r2.ok === r2.n && r2.n === 4, 'notes delayed by the measured offset still score');
  ok(r3.ok === 0 && /late/.test(r3.why) && r3.n === 8, 'late notes are reported as late');
  ok(cp.clear && cp.inside, 'count-in clear of the staff, portrait');
  ok(cl.clear && cl.inside, 'count-in clear of the staff, landscape');
  console.log('ERRORS', errs.length ? errs.join('\n') : 'none');
  await browser.close();
  process.exit(fails || errs.length ? 1 : 0);
})();
