// Forum browse import: link decoding edge cases (bare %, trailing playlist title, unencoded raw links),
// the browser stand-in sheet with clipboard paste, and the native bridges (WKWebView handler, Cordova
// InAppBrowser) handing a tapped irealb:// link to the importer. Screenshots to /tmp/browse/
const { chromium } = require('/opt/node-tools/node_modules/playwright');
const fs = require('fs');
const abc = fs.readFileSync(__dirname + '/fixtures/abc.html', 'utf8');
const ok = (c, m) => { if (!c) throw new Error(m); };
fs.mkdirSync('/tmp/browse', { recursive: true });
(async () => {
  const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', headless: true, args: ['--no-sandbox'] });
  const errs = [];
  const mkPage = async (init, perms) => {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true });
    if (perms) await ctx.grantPermissions(perms, { origin: 'http://localhost:8765' });
    const page = await ctx.newPage();
    page.on('pageerror', e => errs.push(e.message)); page.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
    if (init) await page.addInitScript(init);
    await page.goto('http://localhost:8765/index.html'); await page.evaluate(() => { localStorage.clear(); sessionStorage.setItem('tn.splash', '1'); }); await page.reload(); await page.waitForTimeout(400);
    return page;
  };
  let page = await mkPage(null, ['clipboard-read', 'clipboard-write']);
  const ev = (f, a) => page.evaluate(f, a);
  const links = await ev(abc => {
    const S = CT.songs, base = S.importText(abc).songs[0];
    const mk = (t, k) => Object.assign({}, base, { title: t, key: k, composer: '' });
    const two = S.encodeLink([mk('One Tune', 'F'), mk('Two Tune', 'G')], 'X');
    return {
      single: S.encodeLink([mk('Solo Tune', 'C')]),
      named: S.encodeLink([mk('One Tune', 'F'), mk('Two Tune', 'G')], 'Forum Set'),
      // multi-song link with no trailing title
      untitled: two.replace(/===X$/, ''),
      // a bare % in the composer field, unescaped, as some community charts have
      percent: S.encodeLink([mk('Pct Tune', 'D')]).replace('=Unknown=', '=50%25 Swing=').replace('%25', '%'),
      // a raw, unencoded irealbook link with spaces (title=composer=style=key=n=music)
      rawbook: 'irealbook://Raw Tune=Doe John=Medium Swing=C=n=[T44C^7   |A-7   |D-7   |G7   Z'
    };
  }, abc);

  // decoding
  let d = await ev(l => ['single', 'named', 'untitled', 'percent', 'rawbook'].map(k => { const r = CT.songs.importText(l[k]); return { k, n: r.songs.length, names: r.groups.map(g => g.name), t: r.songs.map(s => s.title + '/' + s.composer) }; }), links);
  const by = k => d.find(x => x.k === k);
  ok(by('single').n === 1 && by('single').names[0] === null, 'single ' + JSON.stringify(by('single')));
  ok(by('named').n === 2 && by('named').names[0] === 'Forum Set', 'named ' + JSON.stringify(by('named')));
  ok(by('untitled').n === 2 && by('untitled').names[0] === 'Imported Playlist', 'untitled ' + JSON.stringify(by('untitled')));
  ok(by('percent').n === 1 && by('percent').t[0] === 'Pct Tune/50% Swing', 'percent ' + JSON.stringify(by('percent')));
  ok(by('rawbook').n === 1 && by('rawbook').t[0] === 'Raw Tune/Doe John', 'rawbook ' + JSON.stringify(by('rawbook')));
  // .html export still works and its link matches
  ok(await ev(abc => CT.songs.importText(abc).songs.length === 1, abc), 'html export');

  // browser: Browse opens the stand-in sheet
  await page.click('[data-act=sg-lib]'); await page.waitForTimeout(100);
  await page.click('#songroot [data-act=sg-import]'); await page.waitForTimeout(80);
  await page.screenshot({ path: '/tmp/browse/01-import-sheet.png' });
  await page.click('[data-act=sg-browse]'); await page.waitForTimeout(80);
  ok(await ev(() => CT.songState.sheet && CT.songState.sheet.type === 'browse'), 'browse sheet open');
  const href = await page.getAttribute('[data-act=sg-browseopen]', 'href'); ok(href === 'https://www.irealb.com/forums/', 'forum href ' + href);
  await page.screenshot({ path: '/tmp/browse/02-browse-sheet.png' });
  // clipboard without a link
  await ev(() => navigator.clipboard.writeText('hello'));
  await page.click('[data-act=sg-browsepaste]'); await page.waitForTimeout(120);
  ok(/doesn't hold a chart link/.test(await ev(() => CT.songState.sheet.msg)), 'no-link msg');
  // clipboard with a playlist link
  await ev(l => navigator.clipboard.writeText(l), links.named);
  await page.click('[data-act=sg-browsepaste]'); await page.waitForTimeout(200);
  let st = await ev(() => ({ sheet: CT.songState.sheet, toast: CT.songState.toast && CT.songState.toast.t, lists: CT.songs.lists().map(p => p.name + ':' + CT.songs.listSongs(p.id).length) }));
  ok(!st.sheet, 'sheet closed'); ok(/Added 2 songs/.test(st.toast), 'toast ' + st.toast); ok(st.lists.join() === 'Forum Set:2', 'lists ' + st.lists);
  await page.screenshot({ path: '/tmp/browse/03-imported.png' });
  // Close goes back to the import sheet
  await page.click('#songroot [data-act=sg-import]'); await page.click('[data-act=sg-browse]'); await page.click('[data-act=sg-browsex]');
  ok(await ev(() => CT.songState.sheet.type === 'import'), 'close returns to import');
  // light theme look
  await ev(() => { document.documentElement.dataset.theme = 'light'; }); await page.click('[data-act=sg-browse]'); await page.waitForTimeout(60);
  await page.screenshot({ path: '/tmp/browse/04-browse-light.png' });
  await page.context().close();

  // native: WKWebView message handler
  page = await mkPage(() => { window.webkit = { messageHandlers: { targetnoteBrowse: { postMessage: m => { window._posted = m; } } } }; });
  await page.click('[data-act=sg-lib]'); await page.click('#songroot [data-act=sg-import]'); await page.click('[data-act=sg-browse]'); await page.waitForTimeout(60);
  st = await page.evaluate(() => ({ posted: window._posted, sheet: CT.songState.sheet, kind: CT.browse.kind() }));
  ok(st.kind === 'webkit' && st.posted && st.posted.url === 'https://www.irealb.com/forums/' && !st.sheet, 'webkit ' + JSON.stringify(st));
  // native hands back the tapped link; the app is on the home screen meanwhile
  await page.click('[data-act=sg-back]').catch(() => {}); await page.evaluate(() => CT.songUI.close());
  const took = await page.evaluate(l => window.targetnoteImportLink(l), links.untitled); ok(took, 'link taken');
  await page.waitForTimeout(150);
  st = await page.evaluate(() => ({ view: CT.songState.view, toast: CT.songState.toast && CT.songState.toast.t, lists: CT.songs.lists().map(p => p.name) }));
  ok(st.view === 'lib' && /Added 2 songs/.test(st.toast) && st.lists[0] === 'Imported Playlist', 'webkit import ' + JSON.stringify(st));
  ok(!(await page.evaluate(() => window.targetnoteImportLink('https://example.com'))), 'non-chart refused');
  await page.screenshot({ path: '/tmp/browse/05-native-imported.png' });
  await page.context().close();

  // native: Cordova InAppBrowser, beforeload cancels the chart link and passes others through
  page = await mkPage(() => {
    window.cordova = { InAppBrowser: { open: (url, target, opts) => {
      const h = {}; const ref = { opts, url, closed: false, addEventListener: (n, f) => { h[n] = f; }, close: () => { ref.closed = true; }, fire: (n, e, cb) => h[n] && h[n](e, cb) };
      window._iab = ref; return ref;
    } } };
  });
  await page.click('[data-act=sg-lib]'); await page.click('#songroot [data-act=sg-import]'); await page.click('[data-act=sg-browse]'); await page.waitForTimeout(60);
  st = await page.evaluate(l => {
    const r = window._iab, passed = [];
    r.fire('beforeload', { url: 'https://forums.irealpro.com/threads/x.1/' }, u => passed.push(u));
    const before = r.closed;
    r.fire('beforeload', { url: l }, u => passed.push(u));
    return { opts: r.opts, passed, before, closed: r.closed };
  }, links.single);
  await page.waitForTimeout(150);
  ok(st.passed.length === 1 && !st.before && st.closed && /beforeload=yes/.test(st.opts), 'iab ' + JSON.stringify(st));
  st = await page.evaluate(() => ({ view: CT.songState.view, n: CT.songs.all().length }));
  ok(st.n === 1 && st.view === 'chart', 'iab import ' + JSON.stringify(st));
  await page.context().close();

  await browser.close();
  console.log('ERRORS', errs.length ? errs.join('\n') : 'none');
  if (errs.length) process.exit(1);
  console.log('PASS');
})().catch(e => { console.error(e); process.exit(1); });
