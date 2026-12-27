// iPhone loudspeaker while the mic is open: a stand-in for Safari's setSinkId that needs a live tap.
const { chromium } = require('/opt/node-tools/node_modules/playwright');
(async () => {
  const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', headless: true, args: ['--autoplay-policy=no-user-gesture-required', '--no-sandbox', '--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream'] });
  const ctx = await browser.newContext({ permissions: ['microphone'], viewport: { width: 390, height: 844 } }); const page = await ctx.newPage(); const errs = [];
  page.on('pageerror', e => errs.push(e.message));
  await page.addInitScript(() => {
    let t = 'auto'; Object.defineProperty(navigator, 'audioSession', { value: { get type() { return t; }, set type(v) { t = v; } } });
    const D = (deviceId, label) => ({ kind: 'audiooutput', deviceId, label });
    window.PHONE = [D('default', 'Default - Speaker'), D('spk', 'Speaker'), D('rcv', 'Receiver')];
    window.__outs = PHONE; window.__sinks = []; window.__gesture = false;
    navigator.mediaDevices.enumerateDevices = async () => window.__outs;
    HTMLMediaElement.prototype.setSinkId = function (id) { if (!window.__gesture) return Promise.reject(new DOMException('no tap', 'NotAllowedError')); window.__sinks.push(id); return Promise.resolve(); };
  });
  await page.goto('http://localhost:8765/index.html'); await page.waitForTimeout(3500);
  let fails = 0; const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) fails++; };
  const ev = f => page.evaluate(f), wait = () => page.waitForTimeout(150), pill = () => ev(() => !!document.querySelector('.spkpill'));
  ok(await ev(() => CT.speaker.pick(PHONE) === 'spk'), 'bare phone picks the speaker');
  ok(await ev(() => ['AirPods', 'Headphones', 'JBL Speaker', 'CarPlay'].every(l => CT.speaker.pick(PHONE.concat({ kind: 'audiooutput', deviceId: 'x', label: l })) === '')), 'other outputs leave the choice to iOS');
  ok(await ev(() => CT.speaker.pick([]) === ''), 'no outputs listed: no change');
  await ev(async () => { A.ensureAudio(); await A.mic.start(); }); await wait();
  ok(await ev(() => __sinks.length === 0) && await pill(), 'expired tap: asks for one');
  await page.screenshot({ path: '/tmp/speaker.png' });
  await ev(() => { window.__gesture = true; document.body.dispatchEvent(new Event('touchend', { bubbles: true })); }); await wait();
  ok(await ev(() => __sinks.join() === 'spk') && !(await pill()), 'next tap sets the speaker');
  await ev(async () => { window.__gesture = false; A.mic.stop(); await A.mic.start(); }); await wait();
  ok(await ev(() => __sinks.length === 1) && !(await pill()), 'second mic start needs no tap');
  await ev(() => { window.__gesture = true; window.__outs = PHONE.concat({ kind: 'audiooutput', deviceId: 'ap', label: 'AirPods' }); navigator.mediaDevices.dispatchEvent(new Event('devicechange')); }); await wait();
  ok(await ev(() => __sinks.join() === 'spk,'), 'headphones connected: back to iOS choice');
  await ev(() => A.mic.stop());
  // calibration releases the mic when a check ends
  await ev(() => { A.pathway = 'guitar'; A.tab = 'settings'; A.render(); document.querySelector('[data-act=calibrate]').click(); }); await wait();
  await page.click('[data-act=cal-noise]'); await page.waitForTimeout(500);
  ok(await ev(() => A.mic.running), 'mic on during a check');
  await page.waitForTimeout(2200);
  ok(await ev(() => !A.mic.running && navigator.audioSession.type === 'playback'), 'mic released after the check');
  await page.click('[data-act=cal-noise]'); await page.click('[data-act=cal-bleed]'); await page.waitForTimeout(2600);
  ok(await ev(() => A.mic.running), 'overlapping check keeps the mic');
  await page.waitForTimeout(2800);
  ok(await ev(() => !A.mic.running), 'mic released after the last check');
  console.log('ERRORS', errs.length ? errs.join('\n') : 'none'); await browser.close(); process.exit(fails || errs.length ? 1 : 0);
})();
