// How the mic opens for where the sound goes: call mode only on the phone's own speaker, the plain mic otherwise.
const { chromium } = require('/opt/node-tools/node_modules/playwright');
(async () => {
  const browser = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] });
  const page = await browser.newPage();
  const errs = [];
  page.on('pageerror', e => errs.push(e.message));
  await page.addInitScript(() => {
    const D = (kind, deviceId, label) => ({ kind, deviceId, label });
    window.PHONE = [
      D('audioinput', 'default', 'Default - iPhone Microphone'),
      D('audioinput', 'im', 'iPhone Microphone'),
      D('audiooutput', 'spk', 'Speaker'),
      D('audiooutput', 'rcv', 'Receiver')
    ];
    window.JBL = [D('audioinput', 'jm', 'JBL Flip 6'), D('audiooutput', 'jbl', 'JBL Flip 6')];
    window.__devs = PHONE;
    window.__named = true; // false: no names until the mic opens, as on a first visit
    window.__opens = [];
    window.__live = 0;
    navigator.mediaDevices.enumerateDevices = async () => __devs.map(d => (__named ? d : Object.assign({}, d, { label: '' })));
    navigator.mediaDevices.getUserMedia = async c => {
      __opens.push({ ec: c.audio.echoCancellation, mic: c.audio.deviceId || '' });
      __named = true;
      const s = A.ctx.createMediaStreamDestination().stream;
      __live++;
      s.getTracks().forEach(t => {
        const stop = t.stop.bind(t);
        t.stop = () => {
          __live--;
          stop();
        };
      });
      return s;
    };
  });
  await page.goto('http://localhost:8765/index.html');
  await page.waitForTimeout(1500);
  let fails = 0;
  const ok = (c, m) => {
    console.log((c ? 'ok   ' : 'FAIL ') + m);
    if (!c) fails++;
  };
  const ev = (f, a) => page.evaluate(f, a);
  const run = (route, setup) =>
    ev(
      async ({ route, setup }) => {
        A.ensureAudio();
        if (A.mic.running) A.mic.stop();
        A.settings.micRoute = route;
        __opens = [];
        eval(setup);
        await A.mic.start();
        return { opens: __opens, route: A.mic.route, live: __live, fed: A.mic.src && A.mic.src.mediaStream === A.mic.stream };
      },
      { route, setup }
    );
  let r = await run('voice', '__devs = PHONE');
  ok(r.opens.length === 1 && r.opens[0].ec === true && r.route === 'voice', 'phone speaker: call mode as the speaker test chose');
  r = await run('voice', '__devs = PHONE.concat(JBL)');
  ok(r.opens.length === 1 && r.opens[0].ec === false && r.opens[0].mic === 'im', 'Bluetooth speaker: plain mic, from the phone');
  r = await run('pair', "__devs = PHONE.concat([{ kind: 'audiooutput', deviceId: 'hp', label: 'Headphones' }])");
  ok(r.opens.length === 1 && r.opens[0].ec === false && r.route === 'raw', 'headphones: no second call-mode stream');
  r = await run('voice', '__devs = PHONE.concat(JBL); __named = false');
  ok(
    r.opens.length === 2 && r.opens[1].ec === false && r.live === 1 && r.fed,
    'first visit: opens again once the speaker shows, and lets the first go'
  );
  r = await run('voice', '__devs = PHONE');
  const swap = async (devs, want) => {
    await ev(`__devs = ${devs}; navigator.mediaDevices.dispatchEvent(new Event('devicechange'))`);
    await page.waitForTimeout(300);
    return ev(() => ({ route: A.mic.route, live: __live, fed: A.mic.src.mediaStream === A.mic.stream, running: A.mic.running }));
  };
  let s = await swap('PHONE.concat(JBL)');
  ok(s.route === 'raw' && s.live === 1 && s.fed && s.running, 'speaker connected mid-song: plain mic, still listening');
  s = await swap('PHONE');
  ok(s.route === 'voice' && s.live === 1 && s.fed, 'speaker gone: back to call mode for the phone speaker');
  await ev(() => A.mic.stop());
  ok((await ev(() => __live)) === 0, 'stop releases the mic');
  ok(
    !(await ev(() => CT.micRoute.outside([{ kind: 'audiooutput', deviceId: 'default', label: 'Default - Speaker' }]))),
    'the default entry is not an outside speaker'
  );
  console.log('ERRORS', errs.length ? errs.join('\n') : 'none');
  console.log(fails ? 'FAIL ' + fails : 'PASS');
  await browser.close();
  process.exit(fails || errs.length ? 1 : 0);
})();
