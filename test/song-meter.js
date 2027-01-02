// Lead sheets play in the time signature on the chart, whatever the drill setting is; the pop-up's choice is per song
// and lasts while the song is open (test/song-trial.js covers saving it).
// node test/song-meter.js (needs the dist server on 8765)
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
  page.on('pageerror', e => errs.push(e.message));
  await page.goto('http://localhost:8765/index.html');
  await page.evaluate(() => {
    localStorage.clear();
    localStorage.setItem('ct1.stock', '99');
    sessionStorage.setItem('tn.splash', '1');
  });
  await page.reload();
  await page.waitForTimeout(400);
  const r = await page.evaluate(async () => {
    const w = ms => new Promise(res => setTimeout(res, ms)),
      S = CT.songs,
      out = { bars: {} };
    // a 4/4 picked for drills must not reach songs
    A.settings.meter = '4/4';
    CT.saveSettings(A.settings);
    const items = (music, meter) =>
      new CT.SongRun(
        { title: 'x', key: 'C', music },
        { mode: 'listen', tempo: 120, style: 'jazz', repeats: 1, meter },
        { getSettings: () => A.settings }
      ).items;
    const beats = (m, c) =>
      items(m, c)
        .map(i => i.beats)
        .join(' ');
    for (const ts of Object.keys(S.TS_BEATS)) out.bars[ts] = beats('[T' + ts + 'C^7   |D-7 G7 Z');
    out.section = beats('*A{T34C^7   |F^7   }');
    out.mixed = beats('[T44C^7   |T34F^7   |T44C^7   Z');
    out.choice = beats('[T34C^7   |F^7   Z', '4/4');
    // import a 3/4 chart from a link, play it, count the clicks and the bar length
    const link = S.encodeLink([
      S.normSong({ title: 'Waltz', composer: 'Test Person', style: 'Medium Swing', key: 'C', music: '[T34C^7   |A-7   |D-7   |G7   Z' })
    ]);
    const song = S.importText(link).songs[0];
    S.save(song);
    const other = S.normSong({ title: 'Other', key: 'C', music: song.music });
    S.save(other);
    let clicks = 0;
    const P = CT.Band.prototype,
      click = P.click;
    P.click = function () {
      clicks++;
      return click.apply(this, arguments);
    };
    A.pathway = 'guitar';
    CT.songUI.open('chart', song.id);
    await w(100);
    song.tempo = 200;
    S.save(song);
    A.ensureAudio();
    CT.songUI.click('sg-play', { dataset: {} }, {});
    await w(2000);
    const run = CT.songState.run;
    out.play = { status: run.status, clicks, bar: +((run.timeOf(1) - run.timeOf(0)) / run.spb).toFixed(3) };
    // the pop-up changes this song only, live
    CT.songUI.click('sg-band', { dataset: {} }, {});
    document.querySelector('[data-act="so-fold"][data-k="time"]').click();
    const on = () => document.querySelector('.so-meters .on').dataset.v;
    out.pop = [on()];
    document.querySelector('.so-meters [data-v="5/4"]').click();
    out.pop.push(on(), run.items[run.items.length - 1].beats);
    out.saved = [S.get(song.id).meter, S.playMeter(S.get(song.id)), S.playMeter(S.get(other.id)), A.settings.meter];
    document.querySelector('.so-meters [data-v="auto"]').click();
    out.pop.push(on(), run.items[run.items.length - 1].beats);
    CT.songUI.click('sg-stop', { dataset: {} }, {});
    return out;
  });
  console.log(JSON.stringify(r));
  const want = { 44: 4, 34: 3, 24: 2, 54: 5, 64: 6, 74: 7, 22: 4, 32: 6, 68: 3, 58: 2.5, 78: 3.5, 98: 4.5, 12: 6 };
  for (const ts in r.bars) if (r.bars[ts] !== want[ts] + ' ' + want[ts]) fails.push('ts ' + ts);
  if (r.section !== '3 3 3 3' || r.mixed !== '4 3 4' || r.choice !== '4 4') fails.push('charts');
  if (r.play.status !== 'running' || r.play.clicks !== 3 || r.play.bar !== 3) fails.push('play');
  if (r.pop.join() !== 'auto,5/4,5,auto,3' || r.saved.join() !== ',5/4,,4/4') fails.push('pop-up');
  console.log('FAILS', fails.length ? fails.join('; ') : 'none');
  console.log('ERRORS', errs.length ? errs.join('\n') : 'none');
  await browser.close();
  if (fails.length || errs.length) process.exit(1);
})();
