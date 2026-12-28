// Playback changes while a song plays: heard from the next bar, no restart, no count-in; Loop keeps going.
// node test/live.js (needs the dist server on 8765)
const { chromium } = require('/opt/node-tools/node_modules/playwright');
(async () => {
  const browser = await chromium.launch({
    executablePath: '/usr/bin/google-chrome',
    headless: true,
    args: ['--autoplay-policy=no-user-gesture-required', '--no-sandbox']
  });
  const page = await (await browser.newContext({ viewport: { width: 390, height: 844 } })).newPage();
  const errs = [],
    fails = [];
  page.on('pageerror', e => errs.push(e.message + (e.stack || '').split('\n').slice(0, 3).join('|')));
  await page.goto('http://localhost:8765/index.html');
  await page.waitForTimeout(300);
  const r = await page.evaluate(async () => {
    const w = ms => new Promise(res => setTimeout(res, ms));
    localStorage.clear();
    A.ensureAudio();
    const song = CT.songs.normSong({ title: 'Live test', key: 'C', music: '{*AT44C^7 |A-7 |D-7 |G7 }' });
    CT.songs.save(song);
    A.pathway = 'guitar';
    CT.songUI.open('chart', song.id);
    await w(100);
    // count every click the band makes (count-in only)
    let clicks = 0;
    const P = CT.Band.prototype,
      click = P.click;
    P.click = function () {
      clicks++;
      return click.apply(this, arguments);
    };
    CT.songUI.click('sg-play', { dataset: {} }, {});
    await w(2500);
    const G = CT.songState,
      run = G.run,
      out = { status: run.status, clicksAtStart: clicks, items0: run.items.length };
    const keep = () => {
      const k = run.next;
      return { k, t: run.timeOf(k) };
    };
    // tempo
    let a = keep();
    song.tempo = 150;
    CT.songs.save(song);
    CT.songUI.click('sg-bpm', { dataset: { v: '0' } }, {});
    out.tempo = { spb: +run.spb.toFixed(3), sameBar: Math.abs(run.timeOf(a.k) - a.t) < 1e-6, run: CT.songState.run === run };
    await w(1500);
    // style: a new band takes over
    a = keep();
    const b0 = A.band;
    CT.songUI.click('sg-setstyle', { dataset: { v: 'rock' } }, {});
    out.style = { style: run.o.style, newBand: A.band !== b0 && run.env.band === A.band, sameBar: Math.abs(run.timeOf(a.k) - a.t) < 1e-6 };
    await w(1500);
    // time signature
    a = keep();
    song.meter = '3/4';
    CT.songs.save(song);
    CT.songUI.liveUpdate();
    out.meter = { beats: run.items[a.k].beats, sameBar: Math.abs(run.timeOf(a.k) - a.t) < 1e-6 };
    await w(2000);
    // loop on: more choruses keep coming
    CT.songUI.click('sg-loop', { dataset: {} }, {});
    await w(200);
    out.loop = { on: run.o.loop, ending: run.ending };
    const n0 = run.items.length;
    await w(9000);
    out.loop.grew = run.items.length > n0;
    out.loop.status = run.status;
    out.clicksAfter = clicks;
    out.same = CT.songState.run === run;
    // loop off: it ends at the end of the chorus
    CT.songUI.click('sg-loop', { dataset: {} }, {});
    out.loopOff = { reps: run.o.repeats, items: run.items.length, ending: !!run.ending };
    CT.songUI.click('sg-stop', { dataset: {} }, {});
    return out;
  });
  console.log(JSON.stringify(r));
  if (r.status !== 'running') fails.push('not running');
  if (r.clicksAfter !== r.clicksAtStart) fails.push('count-in on a change');
  if (!r.tempo.sameBar || !r.tempo.run) fails.push('tempo');
  if (!r.style.newBand || r.style.style !== 'rock' || !r.style.sameBar) fails.push('style');
  if (r.meter.beats !== 3 || !r.meter.sameBar) fails.push('meter');
  if (!r.loop.on || !r.loop.grew || r.loop.status !== 'running' || !r.same) fails.push('loop');
  if (!r.loopOff.ending) fails.push('loop off');
  console.log('FAILS', fails.length ? fails.join('; ') : 'none');
  console.log('ERRORS', errs.length ? errs.join('\n') : 'none');
  await browser.close();
})();
