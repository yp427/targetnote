// Lead sheet playlists: playlist link import keeps names and order, playlist create/rename/duplicate/delete,
// add/move/remove/duplicate/reorder songs, bulk select, chart view membership, export/import JSON. Screenshots to /tmp/pl/
const { chromium } = require('/opt/node-tools/node_modules/playwright');
const fs = require('fs');
const abc = fs.readFileSync(__dirname + '/fixtures/abc.html', 'utf8');
const ok = (c, m) => {
  if (!c) throw new Error(m);
};
(async () => {
  const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', headless: true, args: ['--no-sandbox'] });
  const ctx = await browser.newContext({
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 2,
    hasTouch: true,
    isMobile: true,
    acceptDownloads: true
  });
  const page = await ctx.newPage();
  const errs = [];
  page.on('pageerror', e => errs.push(e.message));
  page.on('console', m => {
    if (m.type() === 'error') errs.push(m.text());
  });
  await page.goto('http://localhost:8765/index.html');
  await page.evaluate(() => {
    localStorage.clear();
    localStorage.setItem('ct1.stock', '99');
    sessionStorage.setItem('tn.splash', '1');
  });
  await page.reload();
  await page.waitForTimeout(400);
  const shot = n => page.screenshot({ path: '/tmp/pl/' + n + '.png' });
  const ev = (f, a) => page.evaluate(f, a);
  const tab = async v => {
    if (await ev(() => !!CT.songState.pl)) await page.click('.sgtop [data-act=sg-pl]');
    if (await ev(v => CT.songState.tab !== v, v)) await page.click(`[data-act=sg-tab][data-v=${v}]`);
  };
  // build an iReal-style export: one playlist link with three songs, plus a second playlist link
  const files = await page.evaluate(abc => {
    const S = CT.songs,
      base = S.importText(abc).songs[0];
    const mk = (t, c, k) => Object.assign({}, base, { title: t, composer: c, key: k });
    const a = S.encodeLink(
      [mk('Zebra Blues', 'John Doe', 'F'), mk('Autumn Tune', 'Jane Roe', 'G-'), mk('Middle Song', 'Ed Poe', 'Bb')],
      'Gig Set'
    );
    const b = S.encodeLink([mk('Autumn Tune', 'Jane Roe', 'G-'), mk('Other One', 'Al Loe', 'D')], 'Practice List');
    const html = l => `<html><body><h3>Playlist</h3><a href="${l.replace(/&/g, '&amp;')}">link</a></body></html>`;
    return { gig: html(a), both: html(a) + html(b) };
  }, abc);
  await page.click('[data-act=sg-lib]');
  await page.waitForTimeout(100);
  await page.click('#songroot [data-act=sg-import]');
  await page.fill('#sgpaste', files.gig);
  await page.click('[data-act=sg-doimport]');
  await page.waitForTimeout(150);
  let st = await ev(() => ({
    pl: CT.songState.pl,
    lists: CT.songs.lists().map(
      p =>
        p.name +
        ':' +
        CT.songs
          .listSongs(p.id)
          .map(s => s.title)
          .join('|')
    )
  }));
  ok(st.lists.length === 1 && st.lists[0] === 'Gig Set:Zebra Blues|Autumn Tune|Middle Song', 'gig import ' + JSON.stringify(st));
  ok(st.pl, 'opened playlist');
  await shot('01-imported-playlist');
  // second file: Gig Set again (merges, no duplicates) + Practice List (new), shared song reused
  await tab('songs');
  await page.click('[data-act=sg-addmenu]');
  await page.click('.sgmenu [data-act=sg-import]');
  await page.fill('#sgpaste', files.both);
  await page.click('[data-act=sg-doimport]');
  await page.waitForTimeout(150);
  st = await ev(() => ({
    n: CT.songs.all().length,
    lists: CT.songs.lists().map(
      p =>
        p.name +
        ':' +
        CT.songs
          .listSongs(p.id)
          .map(s => s.title)
          .join('|')
    )
  }));
  ok(st.n === 4, 'songs ' + st.n);
  ok(
    st.lists.join(';') === 'Gig Set:Zebra Blues|Autumn Tune|Middle Song;Practice List:Autumn Tune|Other One',
    'lists ' + st.lists.join(';')
  );
  // a loose song imported while a playlist is open joins it
  await tab('lists');
  await page.click('[data-act=sg-pl] >> text=Practice List');
  await page.click('[data-act=sg-plmenu]');
  await page.click('.sgmenu [data-act=sg-import]');
  await page.fill('#sgpaste', abc);
  await page.click('[data-act=sg-doimport]');
  await page.waitForTimeout(150);
  await page.click('[data-act=sg-back]');
  st = await ev(() =>
    CT.songs
      .listSongs(CT.songs.listByName('Practice List').id)
      .map(s => s.title)
      .join('|')
  );
  ok(/ABC$/.test(st), 'loose import into open playlist ' + st);
  await shot('02-practice-list');
  // song menu: move down, add to, move to
  await tab('lists');
  await page.click('[data-act=sg-pl] >> text=Gig Set');
  await page.click('.sgrow:has-text("Zebra Blues") [data-act=sg-songmenu]');
  await page.waitForTimeout(80);
  await shot('03-song-menu');
  await page.click('[data-act=sg-smdown]');
  await page.click('[data-act=sg-sheetx]');
  st = await ev(() =>
    CT.songs
      .listSongs(CT.songState.pl)
      .map(s => s.title)
      .join('|')
  );
  ok(st === 'Autumn Tune|Zebra Blues|Middle Song', 'reorder ' + st);
  await page.click('.sgrow:has-text("Middle Song") [data-act=sg-songmenu]');
  await page.click('[data-act=sg-smmove]');
  await page.waitForTimeout(80);
  await shot('04-move-target');
  await page.click('[data-act=sg-target] >> text=Practice List');
  await page.waitForTimeout(80);
  st = await ev(() =>
    CT.songs
      .lists()
      .map(p => p.ids.length)
      .join(',')
  );
  ok(st === '2,4', 'move ' + st);
  // new playlist, then add songs to it with bulk select from All songs
  await tab('lists');
  await page.click('[data-act=sg-addmenu]');
  await page.click('.sgmenu [data-act=sg-plnew]');
  await page.fill('#sgplname', 'Ballads');
  await page.click('[data-act=sg-plsave]');
  await page.waitForTimeout(80);
  await shot('05-empty-playlist');
  await tab('songs');
  await page.click('[data-act=sg-pick]');
  await page.click('[data-act=sg-pickone] >> text=Autumn Tune');
  await page.click('[data-act=sg-pickone] >> text=Other One');
  await shot('06-select');
  await page.click('[data-act=sg-bulk][data-v=add]');
  await page.click('[data-act=sg-target] >> text=Ballads');
  st = await ev(() =>
    CT.songs
      .listSongs(CT.songs.listByName('Ballads').id)
      .map(s => s.title)
      .join('|')
  );
  ok(st === 'Autumn Tune|Other One', 'bulk add ' + st);
  // duplicate song inside a playlist lands right after it
  await tab('lists');
  await page.click('[data-act=sg-pl] >> text=Ballads');
  await page.click('.sgrow:has-text("Autumn Tune") [data-act=sg-songmenu]');
  await page.click('[data-act=sg-smdup]');
  st = await ev(() =>
    CT.songs
      .listSongs(CT.songState.pl)
      .map(s => s.title)
      .join('|')
  );
  ok(st === 'Autumn Tune|Autumn Tune (copy)|Other One', 'dup ' + st);
  // rename + duplicate playlist
  await page.click('[data-act=sg-plmenu]');
  await shot('07-playlist-menu');
  await page.click('[data-act=sg-plrename]');
  await page.fill('#sgplname', 'Slow ones');
  await page.press('#sgplname', 'Enter');
  await page.click('[data-act=sg-plmenu]');
  await page.click('[data-act=sg-pldup]');
  await page.waitForTimeout(80);
  st = await ev(() =>
    CT.songs
      .lists()
      .map(p => p.name + '(' + p.ids.length + ')')
      .join(',')
  );
  ok(st === 'Gig Set(2),Practice List(4),Slow ones(3),Slow ones copy(3)', 'rename/dup ' + st);
  // bulk remove from playlist, then delete the playlist (songs stay)
  await page.click('[data-act=sg-pick]');
  await page.click('[data-act=sg-pickall]');
  await page.click('[data-act=sg-bulk][data-v=remove]');
  st = await ev(() => CT.songs.getList(CT.songState.pl).ids.length);
  ok(st === 0, 'remove ' + st);
  await page.click('[data-act=sg-plmenu]');
  await page.click('[data-act=sg-pldel]');
  await page.click('[data-act=sg-pldodel][data-v=list]');
  st = await ev(() => CT.songs.lists().length + '/' + CT.songs.all().length);
  ok(st === '3/6', 'delete list ' + st);
  // chart view: playlist toggles
  await tab('songs');
  await page.click('.sgrow:has-text("Other One") .sgopen');
  await page.click('[data-act=sg-lists]');
  await page.waitForTimeout(80);
  await shot('08-chart-playlists');
  await page.click('[data-act=sg-target] >> text=Gig Set');
  st = await ev(() =>
    CT.songs
      .listsOf(CT.songState.id)
      .map(p => p.name)
      .join(',')
  );
  ok(st === 'Gig Set,Practice List,Slow ones', 'toggle ' + st);
  await page.click('[data-act=sg-targetnew]');
  await page.fill('#sgplname', 'Fresh');
  await page.click('[data-act=sg-plsave]');
  st = await ev(() =>
    CT.songs
      .listsOf(CT.songState.id)
      .map(p => p.name)
      .join(',')
  );
  ok(st === 'Gig Set,Practice List,Slow ones,Fresh', 'toggle new ' + st);
  await page.click('[data-act=sg-sheetx]');
  await page.click('[data-act=sg-back]');
  // deleting a song takes it out of every playlist
  await tab('songs');
  await page.click('.sgrow:has-text("Other One") [data-act=sg-songmenu]');
  await page.click('[data-act=sg-smdel]');
  await page.click('[data-act=sg-dodelmany]');
  st = await ev(() =>
    CT.songs
      .lists()
      .map(p => p.ids.length)
      .join(',')
  );
  ok(st === '2,3,2,0', 'delete song ' + st);
  await tab('lists');
  await shot('09-lists');
  await tab('lists');
  await page.click('[data-act=sg-pl] >> text=Practice List');
  await shot('09-final'); //F
  await page.evaluate(() => document.documentElement.setAttribute('data-theme', 'light'));
  await shot('10-light');
  // sorting
  await tab('songs');
  const order = async () => ev(() => [...document.querySelectorAll('#songroot .sgopen b')].map(b => b.textContent).join('|'));
  await page.click('[data-act=sg-sort][data-v=composer]');
  let o1 = await order();
  ok(o1.startsWith('Zebra Blues|Middle Song|Autumn Tune'), 'composer sort ' + o1);
  // composers read "First Last" everywhere, the composer sort included; it orders by last name
  let cl = await ev(() =>
    [...document.querySelectorAll('#songroot .sgopen .grow .small')]
      .map(x => x.textContent)
      .slice(0, 2)
      .join('|')
  );
  ok(cl === 'John Doe|Ed Poe', 'sorted composer line ' + cl);
  ok(
    await ev(
      () =>
        CT.songs.composerSorted('The Jackson 5 (Mizell-Perren)') === 'The Jackson 5 (Mizell-Perren)' &&
        CT.songs.composerSorted('Richard Rodgers / Lorenz Hart') === 'Rodgers, Richard / Hart, Lorenz'
    ),
    'composerSorted rules'
  );
  // a song saved before this change ("Last First", no cn flag) is read as "First Last", its original too
  ok(
    await ev(() => {
      const n = CT.songs.normSong({ title: 'Old', composer: 'Davis Miles', orig: { composer: 'Davis Miles' } });
      const m = CT.songs.normSong(n);
      return n.composer === 'Miles Davis' && n.orig.composer === 'Miles Davis' && m.composer === 'Miles Davis';
    }),
    'legacy composer flip'
  );
  // link export writes the iReal order back
  ok(
    await ev(() =>
      /=Davis%20Miles=/.test(CT.songs.encodeLink([CT.songs.normSong({ title: 'T', composer: 'Miles Davis', cn: 1, music: 'x' })]))
    ),
    'link composer order'
  );
  // Recent: empty until a song is opened, newest first, capped at 30
  await page.click('[data-act=sg-sort][data-v=recent]');
  ok(await ev(() => /No recent songs/.test(document.getElementById('songroot').textContent)), 'recent empty');
  await shot('11-recent-empty');
  for (const t of ['Middle Song', 'Zebra Blues']) {
    await page.click('[data-act=sg-sort][data-v=title]');
    await page.click(`.sgopen:has-text("${t}")`);
    await page.click('[data-act=sg-back]');
  }
  await page.click('[data-act=sg-sort][data-v=recent]');
  o1 = await order();
  ok(o1 === 'Zebra Blues|Middle Song', 'recent order ' + o1);
  await shot('11-recent');
  ok(
    await ev(() => {
      for (let i = 0; i < 40; i++) CT.songs.remember('x' + i);
      return CT.songs.recent().length === 30 && CT.songs.recent()[0] === 'x39';
    }),
    'recent cap 30'
  );
  await page.click('[data-act=sg-sort][data-v=added]');
  o1 = await order();
  ok(o1.startsWith('Autumn Tune (copy)'), 'added sort ' + o1);
  await shot('11-sort-added');
  await page.click('[data-act=sg-sort][data-v=title]');
  o1 = await order();
  ok(o1.startsWith('ABC|Autumn Tune|Autumn Tune (copy)'), 'title sort ' + o1);
  // swipe left on a song shows Delete; Delete then Undo
  const tapDel = async () => {
    const b = await page.locator('.sgrow.open .sgdel').boundingBox();
    await page.mouse.click(b.x + b.width / 2, b.y + b.height / 2);
  };
  const swipe = async sel => {
    const b = await page.locator(sel).boundingBox();
    const y = b.y + b.height / 2;
    await page.mouse.move(b.x + b.width - 30, y);
    await page.mouse.down();
    for (let i = 1; i <= 8; i++) await page.mouse.move(b.x + b.width - 30 - i * 20, y);
    await page.mouse.up();
    await page.waitForTimeout(300);
  };
  await swipe('.sgrow:has-text("Middle Song")');
  await shot('12-swipe');
  ok(await ev(() => !!document.querySelector('.sgrow.open')), 'swipe open');
  await tapDel();
  await page.waitForTimeout(100);
  ok(await ev(() => !CT.songs.all().some(s => s.title === 'Middle Song')), 'swipe delete');
  await page.click('[data-act=sg-undodel]');
  ok(await ev(() => CT.songs.all().some(s => s.title === 'Middle Song') && CT.songs.listByName('Practice List').ids.length === 3), 'undo');
  // swipe a playlist: three-way prompt, delete with its songs, then undo
  console.log('pl swipe');
  await tab('lists');
  await swipe('.sgrow:has-text("Gig Set")');
  await tapDel();
  await page.waitForTimeout(100);
  await shot('13-delete-playlist');
  await page.click('[data-act=sg-pldodel][data-v=all]');
  st = await ev(() => CT.songs.lists().length + '/' + CT.songs.all().length);
  ok(st === '3/3', 'delete with songs ' + st);
  await page.click('[data-act=sg-undodel]');
  st = await ev(() => CT.songs.lists().length + '/' + CT.songs.all().length);
  ok(st === '4/5', 'undo list ' + st);
  // hide a playlist from its swipe buttons: it stays in Playlists, grayed out, and its songs leave Songs
  // unless a playlist that shows has them too
  const tapHide = async () => {
    const b = await page.locator('.sgrow.open .sghide').boundingBox();
    await page.mouse.click(b.x + b.width / 2, b.y + b.height / 2);
    await page.waitForTimeout(80);
  };
  const titles = () => ev(() => [...document.querySelectorAll('#songroot .sgrow .grow b')].map(b => b.textContent));
  await tab('songs');
  await page.click('[data-act=sg-sort][data-v=title]');
  const before = await titles();
  const only = await ev(() =>
    CT.songs
      .listSongs(CT.songs.listByName('Practice List').id)
      .filter(s => CT.songs.listsOf(s.id).length === 1)
      .map(s => s.title)
  );
  ok(only.length > 0 && only.length < 3, 'one shared and one unshared song in the fixture ' + only);
  await tab('lists');
  await swipe('.sgrow:has-text("Practice List")');
  await shot('13-hide-swipe');
  await tapHide();
  await shot('13-hidden-playlist');
  ok((await titles()).includes('Practice List'), 'hidden playlist still listed');
  ok(await ev(() => /Practice List/.test(document.querySelector('.sgrow.off').textContent)), 'hidden playlist grayed out');
  await tab('songs');
  await shot('13-songs-without-hidden');
  let now = await titles();
  ok(now.join('|') === before.filter(t => !only.includes(t)).join('|'), 'songs with a hidden playlist ' + now);
  // Select all leaves the hidden songs alone
  await page.click('[data-act=sg-pick]');
  await page.click('[data-act=sg-pickall]');
  ok(await ev(n => CT.songState.picked.length === n, now.length), 'select all skips hidden songs');
  await page.click('[data-act=sg-pickx]');
  // kept after a reload; the playlist opens as usual, and its menu can unhide it
  await page.reload();
  await page.waitForTimeout(400);
  await page.click('[data-act=sg-lib]');
  ok((await ev(() => CT.songs.visibleSongs().length)) === now.length, 'hidden after reload');
  await tab('lists');
  await page.click('[data-act=sg-pl] >> text=Practice List');
  ok((await titles()).length === 3, 'hidden playlist opens');
  await page.click('[data-act=sg-plmenu]');
  await page.click('.sgmenu [data-act=sg-plhide]');
  await tab('songs');
  now = await titles();
  ok(now.join('|') === before.join('|'), 'songs after unhide ' + now);
  // playlist sorting: custom is the stored order, then A to Z and newest first
  await tab('lists');
  const custom = 'Gig Set|Practice List|Slow ones|Fresh';
  ok((await titles()).join('|') === custom, 'custom order ' + (await titles()));
  await page.click('[data-act=sg-plsort][data-v=name]');
  ok((await titles()).join('|') === 'Fresh|Gig Set|Practice List|Slow ones', 'A to Z ' + (await titles()));
  await shot('13-playlist-sort');
  await page.click('[data-act=sg-plsort][data-v=added]');
  ok((await titles()).join('|') === 'Fresh|Slow ones|Practice List|Gig Set', 'date added ' + (await titles()));
  // tap and hold lifts a playlist, by touch, and letting go stores the new order
  const cdp = await ctx.newCDPSession(page);
  const touch = (type, x, y) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y }] });
  const dragRow = async (name, to, holdMs = 550, mid) => {
    const a = await page.locator(`.sgrow:has-text("${name}")`).boundingBox(),
      b = await page.locator(`.sgrow:has-text("${to}")`).boundingBox();
    const x = a.x + 120,
      y = a.y + a.height / 2,
      end = b.y + b.height / 2;
    await touch('touchStart', x, y);
    await page.waitForTimeout(holdMs);
    for (let i = 1; i <= 10; i++) {
      await touch('touchMove', x, y + ((end - y) * i) / 10);
      await page.waitForTimeout(16);
    }
    if (mid) await mid();
    await touch('touchEnd');
    await page.waitForTimeout(300);
  };
  await page.click('[data-act=sg-plsort][data-v=custom]');
  await dragRow('Fresh', 'Gig Set', 550, () => shot('13-playlist-drag'));
  ok((await titles()).join('|') === 'Fresh|Gig Set|Practice List|Slow ones', 'drag up ' + (await titles()));
  ok(await ev(() => !CT.songState.pl), 'a drag does not open the playlist');
  await dragRow('Fresh', 'Slow ones');
  ok((await titles()).join('|') === custom, 'drag down ' + (await titles()));
  await dragRow('Fresh', 'Gig Set', 30);
  ok((await titles()).join('|') === custom, 'a quick swipe up does not drag ' + (await titles()));
  // a drag in another sort becomes the custom order; Undo brings back the sort and the old order
  await page.click('[data-act=sg-plsort][data-v=name]');
  await dragRow('Slow ones', 'Fresh');
  ok((await titles()).join('|') === 'Slow ones|Fresh|Gig Set|Practice List', 'drag from A to Z ' + (await titles()));
  ok(await ev(() => CT.store.get('playlistSort') === 'custom'), 'the drag switches to custom');
  await page.click('[data-act=sg-undodel]');
  ok(await ev(() => CT.store.get('playlistSort') === 'name'), 'undo restores the sort');
  await page.click('[data-act=sg-plsort][data-v=custom]');
  ok((await titles()).join('|') === custom, 'undo restores the custom order ' + (await titles()));
  // a tap still opens a playlist
  await page.tap('.sgrow:has-text("Fresh") .sgopen');
  ok(await ev(() => !!CT.songState.pl), 'tap opens');
  // bulk export as a targetnote file, then read it back
  await tab('songs');
  await page.click('[data-act=sg-pick]');
  await page.click('[data-act=sg-pickone] >> text=ABC');
  await page.click('[data-act=sg-pickone] >> text=Zebra Blues');
  const dl = page.waitForEvent('download');
  await page.click('[data-act=sg-bulk][data-v=export]');
  const file = await dl;
  const html = fs.readFileSync(await file.path(), 'utf8');
  fs.writeFileSync('/tmp/pl/export.html', html);
  ok(/irealb:\/\//.test(html) && /targetnote-data/.test(html), 'export html');
  const back = await ev(h => {
    const r = CT.songs.importText(h);
    const l = CT.songs.importText(h.replace(/<script type="application\/json"[\s\S]*?<\/script>/, ''));
    return [r.songs.map(s => s.title).join('|'), r.groups.map(g => g.name).join(), l.songs.length, l.groups[0].name];
  }, html);
  ok(back[0] === 'ABC|Zebra Blues' && back[1] === '' && back[2] === 2 && back[3] === 'targetnote', 'roundtrip ' + JSON.stringify(back));
  const kept = await ev(() => {
    const s = CT.songs.all().find(x => x.title === 'ABC');
    s.tempo = 99;
    s.band = 'funk';
    CT.songs.save(s);
    const r = CT.songs.importText(CT.songs.exportHTML([s])).songs[0];
    return r.tempo + r.band;
  });
  ok(kept === '99funk', 'kept ' + kept);
  // single song: export sheet and the lead sheet PDF
  await page.click('.sgrow:has-text("Zebra Blues") [data-act=sg-songmenu]');
  await page.click('[data-act=sg-smexport]');
  await page.waitForTimeout(80);
  await shot('14-export');
  await page.click('[data-act=sg-pdf]');
  await page.waitForSelector('.sgpdf img', { timeout: 8000 });
  await page.waitForTimeout(200);
  await shot('15-pdf');
  const pdl = page.waitForEvent('download');
  await page.click('[data-act=sg-pdfsave]');
  const pf = await pdl;
  const pb = fs.readFileSync(await pf.path());
  fs.writeFileSync('/tmp/pl/zebra.pdf', pb);
  ok(pb.slice(0, 5).toString() === '%PDF-' && pb.length > 50000, 'pdf ' + pb.length);
  await page.click('[data-act=sg-sheetx]');
  // export/import JSON keeps playlists
  const ex = await ev(() => {
    const j = CT.exportAll();
    const o = JSON.parse(j);
    localStorage.removeItem('ct1.playlists');
    CT.importAll(j);
    return (
      o.playlists.length +
      '/' +
      CT.songs
        .lists()
        .map(p => p.name)
        .join(',')
    );
  });
  ok(ex === '4/Gig Set,Practice List,Slow ones,Fresh', 'export ' + ex);
  console.log('ERRORS', errs.length ? errs.join('\n') : 'none');
  await browser.close();
  if (errs.length) process.exit(1);
  console.log('PASS');
})().catch(e => {
  console.error('FAIL', e.message);
  process.exit(1);
});
