// A style or time signature picked while a song plays lasts until the song is left; Song details saves it,
// and Revert to original puts the song's own back.
// node test/song-trial.js (needs the dist server on 8765)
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
      UI = CT.songUI,
      out = {};
    const ids = S.addMany([
      { title: 'Trial', key: 'C', style: 'Medium Swing', music: '{*AT44C^7   |A-7   |D-7   |G7   }' },
      { title: 'Other', key: 'F', style: 'Medium Swing', music: '{*AT44F^7   |G-7 C7 }' }
    ]).ids;
    const song = { id: ids[0] },
      other = { id: ids[1] };
    const view = id => UI.songView(S.get(id));
    const now = id => [view(id).style, view(id).meter || 'auto', S.get(id).band || '-', S.get(id).meter || '-'].join(' ');
    UI.open('chart', song.id);
    await w(100);
    out.start = now(song.id);
    // playback picks: heard now, not saved, other songs untouched
    UI.click('sg-setstyle', { dataset: { v: 'punk' } }, {});
    UI.click('sg-band', { dataset: {} }, {});
    document.querySelector('[data-act="so-fold"][data-k="time"]').click();
    const mb = document.querySelector('.so-meters [data-v]:not([data-v="auto"])');
    out.pickedMeter = mb.dataset.v;
    mb.click();
    out.tried = now(song.id);
    out.other = now(other.id);
    A.closeSheet ? A.closeSheet() : (A.sheet = null);
    UI.click('sg-style', { dataset: {} }, {});
    out.back = !!document.querySelector('[data-act="sg-untry"]');
    UI.click('sg-untry', { dataset: {} }, {});
    out.untried = now(song.id);
    // leaving the song drops the picks
    UI.click('sg-setstyle', { dataset: { v: 'bossa' } }, {});
    UI.open('lib');
    UI.open('chart', song.id);
    out.left = now(song.id);
    // Song details starts from what plays now and saves it
    UI.click('sg-setstyle', { dataset: { v: 'bossa' } }, {});
    UI.click('sg-edit', { dataset: {} }, {});
    UI.click('sg-meta', { dataset: {} }, {});
    out.form = [document.querySelector('#sgm-band').value, document.querySelector('#sgm-meter').value].join(' ');
    document.querySelector('#sgm-meter').value = document.querySelector('#sgm-meter option:last-child').value;
    out.meterPick = document.querySelector('#sgm-meter').value;
    UI.click('sg-savemeta', { dataset: {} }, {});
    UI.open('lib');
    UI.open('chart', song.id);
    out.saved = now(song.id);
    // Revert to original puts back the chart's style
    UI.click('sg-revert', { dataset: {} }, {});
    UI.click('sg-dorevert', { dataset: {} }, {});
    out.reverted = now(song.id);
    UI.click('sg-edit', { dataset: {} }, {});
    UI.close();
    return out;
  });
  console.log(JSON.stringify(r));
  const d = r.start.split(' ')[0];
  if (r.start !== d + ' auto - -') fails.push('start');
  if (r.tried !== `punk ${r.pickedMeter} - -`) fails.push('tried');
  if (r.other !== d + ' auto - -') fails.push('other song');
  if (!r.back || r.untried !== r.start) fails.push('back button');
  if (r.left !== r.start) fails.push('leaving');
  if (r.form !== 'bossa auto') fails.push('form');
  if (r.saved !== `bossa ${r.meterPick} bossa ${r.meterPick}`) fails.push('save');
  if (r.reverted !== r.start) fails.push('revert');
  console.log('FAILS', fails.length ? fails.join('; ') : 'none');
  console.log('ERRORS', errs.length ? errs.join('\n') : 'none');
  await browser.close();
  if (fails.length || errs.length) process.exit(1);
})();
