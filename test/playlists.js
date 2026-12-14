// Lead sheet playlists: playlist link import keeps names and order, playlist create/rename/duplicate/delete,
// add/move/remove/duplicate/reorder songs, bulk select, chart view membership, export/import JSON. Screenshots to /tmp/pl/
const { chromium } = require('/opt/node-tools/node_modules/playwright');
const fs = require('fs');
const abc = fs.readFileSync(__dirname + '/fixtures/abc.html', 'utf8');
const ok = (c, m) => { if (!c) throw new Error(m); };
(async () => {
  const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', headless: true, args: ['--no-sandbox'] });
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true });
  const page = await ctx.newPage(); const errs = [];
  page.on('pageerror', e => errs.push(e.message)); page.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
  await page.goto('http://localhost:8765/index.html'); await page.evaluate(() => { localStorage.clear(); sessionStorage.setItem('tn.splash', '1'); }); await page.reload(); await page.waitForTimeout(400);
  const shot = n => page.screenshot({ path: '/tmp/pl/' + n + '.png' });
  const ev = f => page.evaluate(f);
  // build an iReal-style export: one playlist link with three songs, plus a second playlist link
  const files = await page.evaluate(abc => {
    const S = CT.songs, base = S.importText(abc).songs[0];
    const mk = (t, c, k) => Object.assign({}, base, { title: t, composer: c, key: k });
    const a = S.encodeLink([mk('Zebra Blues', 'Doe John', 'F'), mk('Autumn Tune', 'Roe Jane', 'G-'), mk('Middle Song', 'Poe Ed', 'Bb')], 'Gig Set');
    const b = S.encodeLink([mk('Autumn Tune', 'Roe Jane', 'G-'), mk('Other One', 'Loe Al', 'D')], 'Practice List');
    const html = l => `<html><body><h3>Playlist</h3><a href="${l.replace(/&/g, '&amp;')}">link</a></body></html>`;
    return { gig: html(a), both: html(a) + html(b) };
  }, abc);
  await page.click('[data-act=sg-lib]'); await page.waitForTimeout(100);
  await page.click('#songroot [data-act=sg-import]'); await page.fill('#sgpaste', files.gig); await page.click('[data-act=sg-doimport]'); await page.waitForTimeout(150);
  let st = await ev(() => ({ pl: CT.songState.pl, lists: CT.songs.lists().map(p => p.name + ':' + CT.songs.listSongs(p.id).map(s => s.title).join('|')) }));
  ok(st.lists.length === 1 && st.lists[0] === 'Gig Set:Zebra Blues|Autumn Tune|Middle Song', 'gig import ' + JSON.stringify(st));
  ok(st.pl, 'opened playlist'); await shot('01-imported-playlist');
  // second file: Gig Set again (merges, no duplicates) + Practice List (new), shared song reused
  await page.click('#songroot [data-act=sg-import]'); await page.fill('#sgpaste', files.both); await page.click('[data-act=sg-doimport]'); await page.waitForTimeout(150);
  st = await ev(() => ({ n: CT.songs.all().length, lists: CT.songs.lists().map(p => p.name + ':' + CT.songs.listSongs(p.id).map(s => s.title).join('|')) }));
  ok(st.n === 4, 'songs ' + st.n); ok(st.lists.join(';') === 'Gig Set:Zebra Blues|Autumn Tune|Middle Song;Practice List:Autumn Tune|Other One', 'lists ' + st.lists.join(';'));
  // a loose song imported while a playlist is open joins it
  await page.click('[data-act=sg-pl] >> text=Practice List');
  await page.click('#songroot [data-act=sg-import]'); await page.fill('#sgpaste', abc); await page.click('[data-act=sg-doimport]'); await page.waitForTimeout(150);
  await page.click('[data-act=sg-back]');
  st = await ev(() => CT.songs.listSongs(CT.songs.listByName('Practice List').id).map(s => s.title).join('|'));
  ok(/ABC$/.test(st), 'loose import into open playlist ' + st);
  await shot('02-practice-list');
  // song menu: move down, add to, move to
  await page.click('[data-act=sg-pl] >> text=Gig Set');
  await page.click('.sgrow:has-text("Zebra Blues") [data-act=sg-songmenu]'); await page.waitForTimeout(80); await shot('03-song-menu');
  await page.click('[data-act=sg-smdown]'); await page.click('[data-act=sg-sheetx]');
  st = await ev(() => CT.songs.listSongs(CT.songState.pl).map(s => s.title).join('|')); ok(st === 'Autumn Tune|Zebra Blues|Middle Song', 'reorder ' + st);
  await page.click('.sgrow:has-text("Middle Song") [data-act=sg-songmenu]'); await page.click('[data-act=sg-smmove]'); await page.waitForTimeout(80); await shot('04-move-target');
  await page.click('[data-act=sg-target] >> text=Practice List'); await page.waitForTimeout(80);
  st = await ev(() => CT.songs.lists().map(p => p.ids.length).join(',')); ok(st === '2,4', 'move ' + st);
  // new playlist, then add songs to it with bulk select from All songs
  await page.click('[data-act=sg-plnew]'); await page.fill('#sgplname', 'Ballads'); await page.click('[data-act=sg-plsave]'); await page.waitForTimeout(80);
  await shot('05-empty-playlist');
  await page.click('[data-act=sg-pl][data-id=""]'); await page.click('[data-act=sg-pick]');
  await page.click('[data-act=sg-pickone] >> text=Autumn Tune'); await page.click('[data-act=sg-pickone] >> text=Other One'); await shot('06-select');
  await page.click('[data-act=sg-bulk][data-v=add]'); await page.click('[data-act=sg-target] >> text=Ballads');
  st = await ev(() => CT.songs.listSongs(CT.songs.listByName('Ballads').id).map(s => s.title).join('|')); ok(st === 'Autumn Tune|Other One', 'bulk add ' + st);
  // duplicate song inside a playlist lands right after it
  await page.click('[data-act=sg-pl] >> text=Ballads'); await page.click('.sgrow:has-text("Autumn Tune") [data-act=sg-songmenu]'); await page.click('[data-act=sg-smdup]');
  st = await ev(() => CT.songs.listSongs(CT.songState.pl).map(s => s.title).join('|')); ok(st === 'Autumn Tune|Autumn Tune (copy)|Other One', 'dup ' + st);
  // rename + duplicate playlist
  await page.click('[data-act=sg-plmenu]'); await shot('07-playlist-menu'); await page.click('[data-act=sg-plrename]'); await page.fill('#sgplname', 'Slow ones'); await page.press('#sgplname', 'Enter');
  await page.click('[data-act=sg-plmenu]'); await page.click('[data-act=sg-pldup]'); await page.waitForTimeout(80);
  st = await ev(() => CT.songs.lists().map(p => p.name + '(' + p.ids.length + ')').join(',')); ok(st === 'Gig Set(2),Practice List(4),Slow ones(3),Slow ones copy(3)', 'rename/dup ' + st);
  // bulk remove from playlist, then delete the playlist (songs stay)
  await page.click('[data-act=sg-pick]'); await page.click('[data-act=sg-pickall]'); await page.click('[data-act=sg-bulk][data-v=remove]');
  st = await ev(() => CT.songs.getList(CT.songState.pl).ids.length); ok(st === 0, 'remove ' + st);
  await page.click('[data-act=sg-plmenu]'); await page.click('[data-act=sg-pldel]'); await page.click('[data-act=sg-pldodel]');
  st = await ev(() => CT.songs.lists().length + '/' + CT.songs.all().length); ok(st === '3/6', 'delete list ' + st);
  // chart view: playlist toggles
  await page.click('.sgrow:has-text("Other One") .sgopen'); await page.click('[data-act=sg-lists]'); await page.waitForTimeout(80); await shot('08-chart-playlists');
  await page.click('[data-act=sg-target] >> text=Gig Set');
  st = await ev(() => CT.songs.listsOf(CT.songState.id).map(p => p.name).join(',')); ok(st === 'Gig Set,Practice List,Slow ones', 'toggle ' + st);
  await page.click('[data-act=sg-targetnew]'); await page.fill('#sgplname', 'Fresh'); await page.click('[data-act=sg-plsave]');
  st = await ev(() => CT.songs.listsOf(CT.songState.id).map(p => p.name).join(',')); ok(st === 'Gig Set,Practice List,Slow ones,Fresh', 'toggle new ' + st);
  await page.click('[data-act=sg-sheetx]'); await page.click('[data-act=sg-back]');
  // deleting a song takes it out of every playlist
  await page.click('[data-act=sg-pl][data-id=""]'); await page.click('.sgrow:has-text("Other One") [data-act=sg-songmenu]'); await page.click('[data-act=sg-smdel]'); await page.click('[data-act=sg-dodelmany]');
  st = await ev(() => CT.songs.lists().map(p => p.ids.length).join(',')); ok(st === '2,3,2,0', 'delete song ' + st);
  await page.click('[data-act=sg-pl] >> text=Practice List'); await shot('09-final');
  await page.evaluate(() => document.documentElement.setAttribute('data-theme', 'light')); await shot('10-light');
  // export/import JSON keeps playlists
  const ex = await ev(() => { const j = CT.exportAll(); const o = JSON.parse(j); localStorage.removeItem('ct1.playlists'); CT.importAll(j); return o.playlists.length + '/' + CT.songs.lists().map(p => p.name).join(','); });
  ok(ex === '4/Gig Set,Practice List,Slow ones,Fresh', 'export ' + ex);
  console.log('ERRORS', errs.length ? errs.join('\n') : 'none'); await browser.close();
  if (errs.length) process.exit(1);
  console.log('PASS');
})().catch(e => { console.error('FAIL', e.message); process.exit(1); });
