// The note test plays the band and hands over one stereo WAV: the mic, what the app played, and what it heard.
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
    const pcm = new Float32Array(b.slice(44, at)),
      loud = ch => pcm.reduce((m, x, i) => (i % 2 === ch ? Math.max(m, Math.abs(x)) : m), 0);
    return {
      riff: v.getUint32(4, true) === b.byteLength - 8,
      channels: v.getUint16(22, true),
      seconds: pcm.length / 2 / info.rate,
      mic: loud(0),
      app: loud(1),
      route: info.takes[0].route,
      heard: info.takes[0].heard.length,
      prompts: info.takes[0].prompts.map(p => p.note).join(' '),
      saved: A.settings.micRoute,
      running: A.mic.running
    };
  });
  console.log(JSON.stringify(res));
  const want = (ok, what) => ok || errs.push(what);
  want(res.riff && res.channels === 2, 'bad WAV');
  want(res.seconds > 36 && res.seconds < 42, 'wrong length');
  want(res.mic > 0.05, 'silent mic');
  want(res.app > 0.02, 'no band in the recording');
  want(res.route === 'voice', 'saved mic setting');
  want(res.heard > 10, 'notes heard');
  want(res.prompts === 'C D♭ E♭ F G A C D♭ E♭ F G A', 'prompts');
  want(res.saved === 'voice' && !res.running, 'setting kept and mic released');
  await page.click('[data-act=close-sheet]');
  console.log('ERRORS', errs.length ? errs.join('\n') : 'none');
  await browser.close();
  process.exit(errs.length ? 1 : 0);
})();
