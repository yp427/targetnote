// Open mode song picker: 3,000 songs, type-to-filter on title and composer, capped rows, playlist scope,
// recent picks, Enter picks the top match, the pick starts the song. Screenshots to /tmp/spk/
const { chromium } = require('/opt/node-tools/node_modules/playwright');
const fs = require('fs');
const ok = (c, m) => {
  if (!c) throw new Error(m);
};
(async () => {
  fs.mkdirSync('/tmp/spk', { recursive: true });
  const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', headless: true, args: ['--no-sandbox'] });
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true });
  const page = await ctx.newPage();
  const errs = [];
  page.on('pageerror', e => errs.push(e.message));
  page.on('console', m => {
    if (m.type() === 'error') errs.push(m.text());
  });
  await page.goto('http://localhost:8765/index.html');
  await page.evaluate(() => {
    localStorage.clear();
    sessionStorage.setItem('tn.splash', '1');
  });
  await page.reload();
  await page.waitForTimeout(400);
  const ev = (f, a) => page.evaluate(f, a);
  const shot = n => page.screenshot({ path: '/tmp/spk/' + n + '.png' });
  // the 30 stock songs plus 3,000 generated ones; a playlist of 3
  const n0 = await ev(() => {
    const S = CT.songs,
      base = S.all()[0],
      W = ['Blue', 'Night', 'Sun', 'River', 'Moon', 'Street', 'Rain', 'Tune', 'Waltz', 'Dream', 'Train', 'Bird', 'Song', 'Lady', 'Groove'];
    const C = [
      'Davis Miles',
      'Monk Thelonious',
      'Parker Charlie',
      'Evans Bill',
      'Shorter Wayne',
      'Jobim Antonio-Carlos',
      'Ellington Duke',
      'Rollins Sonny'
    ];
    const extra = [];
    for (let i = 0; i < 3000; i++)
      extra.push(
        S.normSong(Object.assign({}, base, { id: null, title: W[i % 15] + ' ' + W[(i * 7 + 3) % 15] + ' ' + i, composer: C[i % 8] }))
      );
    S.saveAll(S.all().concat(extra));
    S.createList(
      'Gig',
      S.all()
        .filter(s => /^(Autumn Leaves|Blue Bossa|Satin Doll)$/.test(s.title))
        .map(s => s.id)
    );
    return S.all().length;
  });
  ok(n0 > 3000, 'seeded ' + n0);
  await ev(() => {
    A.pathway = 'guitar';
    A.tab = 'free';
    A.free.drill = 'land';
    A.free.rung = 'song';
    A.render();
  });
  await page.waitForTimeout(100);
  ok((await page.$('.spkfield')) && !(await page.$('#sgfree')), 'field replaces the dropdown');
  await page.locator('.spkfield').scrollIntoViewIfNeeded();
  await shot('01-field');
  await page.click('.spkfield');
  await page.waitForTimeout(100);
  ok(await ev(() => document.activeElement && document.activeElement.id === 'spkq'), 'search focused');
  let rows = await page.$$eval('#spklist .spkrow', r => r.length);
  ok(rows === 60, 'capped rows ' + rows);
  ok(/Showing 60 of 3,03\d/.test(await page.textContent('#spklist .sgcount')), 'cap note');
  await shot('02-open');
  // title match, timed
  const t0 = Date.now();
  await page.fill('#spkq', 'autumn');
  const dt = Date.now() - t0;
  let titles = await page.$$eval('#spklist .spkrow b', r => r.map(x => x.textContent));
  ok(titles[0] === 'Autumn Leaves', 'autumn ' + titles.slice(0, 3));
  const ms = await ev(() => {
    const t = performance.now();
    for (let i = 0; i < 20; i++) CT.songPick.search('ni tr');
    return (performance.now() - t) / 20;
  });
  console.log('fill ms', dt, 'search ms', ms.toFixed(2));
  ok(ms < 20, 'search speed ' + ms);
  // apostrophes and accents ignored; composer words match in any order
  await page.fill('#spkq', 'round midnight');
  titles = await page.$$eval('#spklist .spkrow b', r => r.map(x => x.textContent));
  ok(/Round Midnight/.test(titles[0] || ''), 'round midnight ' + titles[0]);
  await page.fill('#spkq', 'jobim');
  titles = await page.$$eval('#spklist .spkrow b', r => r.map(x => x.textContent));
  ok(titles.length >= 3, 'composer jobim ' + titles.length);
  await page.fill('#spkq', 'ellington satin');
  titles = await page.$$eval('#spklist .spkrow b', r => r.map(x => x.textContent));
  ok(
    titles.length === 1 && titles[0] === 'Satin Doll',
    'composer+title ' +
      titles +
      ' ' +
      (await ev(() =>
        CT.songs
          .all()
          .filter(s => /Satin/.test(s.title))
          .map(s => s.composer)
          .join()
      ))
  );
  await page.fill('#spkq', 'bird 10');
  await shot('03-typed');
  await page.fill('#spkq', 'zzzz');
  ok(/No songs match/.test(await page.textContent('#spklist')), 'empty state');
  // playlist scope
  await page.fill('#spkq', '');
  await page.click('[data-act=spk-scope] >> text=Gig');
  titles = await page.$$eval('#spklist .spkrow b', r => r.map(x => x.textContent));
  ok(titles.join('|') === 'Autumn Leaves|Blue Bossa|Satin Doll', 'scope ' + titles);
  await shot('04-playlist');
  await page.click('.spkrow >> text=Blue Bossa');
  await page.waitForTimeout(100);
  ok(await ev(() => document.getElementById('spkroot').hidden), 'closed after pick');
  ok((await ev(() => CT.songs.get(A.free.song).title)) === 'Blue Bossa', 'picked');
  ok(/Blue Bossa/.test(await page.textContent('.spkfield')), 'field shows pick');
  // recent section, Enter picks the top match
  await page.click('.spkfield');
  await page.click('[data-act=spk-scope][data-v=all]');
  ok(/Recent/.test(await page.textContent('#spklist .spkh')), 'recent shown');
  await shot('05-recent');
  await page.fill('#spkq', 'satin');
  await page.press('#spkq', 'Enter');
  await page.waitForTimeout(100);
  ok((await ev(() => CT.songs.get(A.free.song).title)) === 'Satin Doll', 'enter picks');
  await page.click('.spkfield');
  await page.press('#spkq', 'Escape');
  ok(await ev(() => document.getElementById('spkroot').hidden), 'escape closes');
  // hidden playlists: their songs show only under their own chip, which is grayed out
  await ev(() =>
    CT.songs
      .listsOf(A.free.song)
      .concat(CT.songs.listByName('Gig'))
      .forEach(p => CT.songs.setListHidden(p.id, true))
  );
  await page.click('.spkfield');
  ok(!/Satin Doll|Blue Bossa/.test(await page.textContent('#spklist')), 'hidden songs left out of recent and all');
  await page.fill('#spkq', 'satin doll');
  ok(/No songs match/.test(await page.textContent('#spklist')), 'hidden songs left out of search');
  await page.click('.spkchips .chip.off >> text=Gig');
  ok(/Satin Doll/.test(await page.textContent('#spklist')), 'hidden playlist chip shows its songs');
  await shot('06-hidden');
  await page.click('[data-act=spk-scope][data-v=all]');
  await page.press('#spkq', 'Escape');
  // the pick drives the song run
  await page.click('[data-act=free-start]');
  await page.waitForTimeout(1500);
  const st = await ev(() => CT.songState.view + ' ' + CT.songs.get(CT.songState.id).title);
  ok(st === 'practice Satin Doll', 'start ' + st);
  console.log('ERRORS', errs.length ? errs.join('\n') : 'none');
  await browser.close();
})().catch(e => {
  console.error('FAIL', e.message);
  process.exit(1);
});
