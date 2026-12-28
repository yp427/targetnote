// Stock songs: a fresh install seeds the Jazz 30 and Exercises playlists once; a v1 device gets only Exercises; deleted songs stay deleted; every chart builds a
// timeline and a hard one (Round Midnight) plays. Screenshots to /tmp/stock/
const { chromium } = require('/opt/node-tools/node_modules/playwright');
const fs = require('fs');
fs.mkdirSync('/tmp/stock', { recursive: true });
const ok = (c, m) => {
  if (!c) throw new Error(m);
};
(async () => {
  const browser = await chromium.launch({
    executablePath: '/usr/bin/google-chrome',
    headless: true,
    args: ['--no-sandbox', '--autoplay-policy=no-user-gesture-required']
  });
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
  const ev = (f, a) => page.evaluate(f, a),
    shot = n => page.screenshot({ path: '/tmp/stock/' + n + '.png' });
  let st = await ev(() => ({
    n: CT.songs.all().length,
    v: CT.store.get('stock'),
    lists: CT.songs.lists().map(p => [p.name, CT.songs.listSongs(p.id).length])
  }));
  ok(st.n === 39 && st.v === 3 && st.lists.map(l => l.join(':')).join() === 'Jazz 30:30,Exercises:8', 'seed ' + JSON.stringify(st));
  // Spider ships loose (no playlist) with Yash's lo-fi band and 98 bpm
  const sp = await ev(() => {
    const s = CT.songs.all().find(x => x.title === 'Spider');
    return s && [s.composer, s.band, s.bpm, CT.songs.lists().some(p => p.ids.includes(s.id))].join();
  });
  ok(sp === 'Fay Defazio Ebert,lofi,98,false', 'spider ' + sp);
  const comp = await ev(() => {
    const S = CT.songs,
      l = S.lists().find(p => p.name === 'Exercises');
    return [...new Set(S.listSongs(l.id).map(s => s.composer))];
  });
  ok(comp.join() === 'Practice', 'composer ' + comp.join());
  const bad = await ev(() =>
    CT.songs
      .all()
      .filter(s => {
        try {
          const t = CT.songs.songTimeline(s);
          return !t || !t.order || !t.order.length;
        } catch (e) {
          return true;
        }
      })
      .map(s => s.title)
  );
  ok(!bad.length, 'timelines ' + bad.join(', '));
  // no blank bars (the bar after a two-bar repeat sign is part of it): a section mark before the bar line belongs to the bar it opens (regression: blank bar at each section)
  const blank = await ev(() =>
    CT.songs
      .all()
      .flatMap(s =>
        (bs =>
          bs
            .filter(
              (b, i) =>
                !b.filler && !b.cells.some(c => c && (c.c || c.x || c.r || c.n || c.p)) && !(i && bs[i - 1].cells.some(c => c && c.r))
            )
            .map(() => s.title))(CT.songs.parseChart(s.music))
      )
  );
  ok(!blank.length, 'blank bars in ' + blank.join(', '));
  // every bossa nova chart plays on Midnight Bossa by default, and nothing else does
  const bossa = await ev(() =>
    CT.songs
      .all()
      .filter(s => CT.songUI.songView(s).style === 'bossa')
      .map(s => s.title)
      .sort()
      .join('|')
  );
  ok(bossa === 'Blue Bossa|Girl From Ipanema, The', 'bossa style ' + bossa);
  for (const [t, f] of [
    ['All The Things You Are', '03-attya'],
    ['Girl From Ipanema, The', '04-ipanema'],
    ['Night And Day', '05-night-and-day']
  ]) {
    const id = await ev(t => CT.songs.all().find(s => s.title === t).id, t);
    await page.goto('http://localhost:8765/index.html');
    await page.waitForTimeout(400);
    await page.click('[data-act=sg-lib]');
    await page.waitForTimeout(150);
    await page.click(`[data-act=sg-open][data-id="${id}"]`);
    await page.waitForTimeout(200);
    await shot(f);
  }
  await page.goto('http://localhost:8765/index.html');
  await page.waitForTimeout(400);
  await page.click('[data-act=sg-lib]');
  await page.waitForTimeout(150);
  await shot('01-library');
  const rm = await ev(() => CT.songs.all().find(s => s.title === 'Round Midnight').id);
  await page.click(`[data-act=sg-open][data-id="${rm}"]`);
  await page.waitForTimeout(200);
  await shot('02-round-midnight');
  await page.click('[data-act=sg-play]');
  await page.waitForTimeout(7000);
  const w = await ev(() => {
    const r = CT.songState.run;
    return r && r.where();
  });
  ok(w && !w.countIn, 'not playing ' + JSON.stringify(w));
  await page.click('[data-act=sg-stop]');
  // delete one, reload: no re-seed
  await ev(id => CT.songs.remove(id), rm);
  await page.reload();
  await page.waitForTimeout(400);
  st = await ev(() => ({ n: CT.songs.all().length, pl: CT.songs.listSongs(CT.songs.lists()[0].id).length }));
  ok(st.n === 38 && st.pl === 29, 'reseeded ' + JSON.stringify(st));
  // a device that already imported Jazz 30 before this version: no duplicates, playlist still made
  await ev(() => {
    const S = CT.songs,
      r = S.importText(S.STOCK_LINKS[0]);
    localStorage.clear();
    localStorage.setItem('ct1.songs', JSON.stringify(r.songs.map(s => Object.assign({}, s, { id: S.uid() }))));
  });
  await page.reload();
  await page.waitForTimeout(400);
  st = await ev(() => ({ n: CT.songs.all().length, l: CT.songs.lists().map(p => p.name + ':' + p.ids.length) }));
  ok(st.n === 39 && st.l.join() === 'Jazz 30:30,Exercises:8', 'existing ' + JSON.stringify(st));
  // a v1 device (Jazz 30 seeded, one song deleted): the update adds Exercises only
  await ev(() => {
    const S = CT.songs;
    S.remove(S.all().find(s => s.title === 'Round Midnight').id);
    S.lists()
      .filter(p => p.name === 'Exercises')
      .forEach(p => S.listSongs(p.id).forEach(s => S.remove(s.id)));
    S.deleteList(S.listByName('Exercises').id);
    localStorage.setItem('ct1.stock', '1');
  });
  await page.reload();
  await page.waitForTimeout(400);
  st = await ev(() => ({ n: CT.songs.all().length, l: CT.songs.lists().map(p => p.name + ':' + p.ids.length), v: CT.store.get('stock') }));
  ok(st.n === 38 && st.l.join() === 'Jazz 30:29,Exercises:8' && st.v === 3, 'v1 upgrade ' + JSON.stringify(st));
  ok(!errs.length, 'errors ' + errs.join(' | '));
  console.log('PASS stock');
  await browser.close();
})().catch(e => {
  console.log('FAIL', e.message);
  process.exit(1);
});
