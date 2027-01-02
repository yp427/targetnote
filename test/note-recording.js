// The note test records both mic settings and hands over one WAV that holds the sound and what the app heard.
const { chromium } = require('/opt/node-tools/node_modules/playwright');
require('./helpers/guitar-wav');
(async () => {
  const browser = await chromium.launch({
    args: [
      '--use-fake-ui-for-media-stream',
      '--use-fake-device-for-media-stream',
      '--use-file-for-fake-audio-capture=/tmp/notes.wav',
      '--autoplay-policy=no-user-gesture-required'
    ]
  });
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
  await ctx.grantPermissions(['microphone']);
  const page = await ctx.newPage();
  const errs = [];
  page.on('pageerror', e => errs.push(e.message));
  await page.goto('http://localhost:8765/index.html');
  await page.waitForTimeout(500);
  await page.evaluate(() => {
    A.ensureAudio();
    CT.micRoute.look = async () => ({ known: true, outside: false, mic: '' }); // as on the phone's own speaker
    A.settings.micRoute = 'voice';
    A.settings.gate = 0.003;
    A.pathway = 'guitar';
    A.tab = 'settings';
    A.render();
    document.querySelector('[data-act=calibrate]').click();
    navigator.canShare = () => true;
    navigator.share = async d => (window.__file = d.files[0]);
  });
  await page.click('[data-act=nr-open]');
  await page.click('[data-act=nr-start]');
  await page.waitForTimeout(2000);
  await page.screenshot({ path: '/tmp/note-test.png' });
  await page.waitForSelector('[data-act=nr-send]', { timeout: 60000 });
  await page.click('[data-act=nr-send]');
  const res = await page.evaluate(async () => {
    const b = await __file.arrayBuffer(),
      v = new DataView(b),
      data = v.getUint32(40, true),
      at = 44 + data,
      info = JSON.parse(new TextDecoder().decode(new Uint8Array(b, at + 8, v.getUint32(at + 4, true))));
    const pcm = new Float32Array(b.slice(44, at));
    return {
      riff: v.getUint32(4, true) === b.byteLength - 8,
      seconds: pcm.length / info.rate,
      peak: pcm.reduce((m, x) => Math.max(m, Math.abs(x)), 0),
      routes: info.takes.map(t => t.route),
      heard: info.takes.map(t => t.heard.length),
      prompts: info.takes.map(t => t.prompts.map(p => p.note).join(' ')),
      saved: A.settings.micRoute,
      running: A.mic.running
    };
  });
  console.log(JSON.stringify(res));
  const want = (ok, what) => ok || errs.push(what);
  want(res.riff, 'bad WAV size');
  want(res.seconds > 34 && res.seconds < 42, 'wrong length');
  want(res.peak > 0.05, 'silent recording');
  want(res.routes.join() === 'voice,raw', 'both settings in turn');
  want(
    res.heard.every(n => n > 10),
    'notes heard'
  );
  want(
    res.prompts.every(p => p === 'C D♭ E♭ F G A'),
    'prompts'
  );
  want(res.saved === 'voice' && !res.running, 'setting restored and mic released');
  await page.click('[data-act=close-sheet]');
  console.log('ERRORS', errs.length ? errs.join('\n') : 'none');
  await browser.close();
  process.exit(errs.length ? 1 : 0);
})();
