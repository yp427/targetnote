// Lead sheets: import, chart, playback, editor, practice (Screen taps), Open mode song. Screenshots to /tmp/sg-*.png
const { chromium } = require('/opt/node-tools/node_modules/playwright');
const fs = require('fs');
const html = fs.readFileSync(__dirname + '/fixtures/abc.html', 'utf8');
(async () => {
  const browser = await chromium.launch({
    executablePath: '/usr/bin/google-chrome',
    headless: true,
    args: [
      '--autoplay-policy=no-user-gesture-required',
      '--no-sandbox',
      '--use-fake-ui-for-media-stream',
      '--use-fake-device-for-media-stream'
    ]
  });
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true });
  const page = await ctx.newPage();
  const errs = [];
  page.on('pageerror', e => errs.push(e.message + ' ' + (e.stack || '').split('\n').slice(0, 3).join('|')));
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
  const shot = async (n, full) => page.screenshot({ path: '/tmp/sg-' + n + '.png', fullPage: !!full });
  await shot('landing');
  await page.click('[data-act=sg-lib]');
  await page.waitForTimeout(150);
  await shot('lib-empty');
  // import through the sheet: paste the exported file's text
  await page.click('#songroot [data-act=sg-import]');
  await page.fill('#sgpaste', html);
  await page.click('[data-act=sg-doimport]');
  await page.waitForTimeout(200);
  const n = await page.evaluate(() => CT.songs.all().length);
  if (n !== 1) throw new Error('import failed ' + n);
  await shot('chart');
  // order check
  const ord = await page.evaluate(() => CT.songs.songTimeline(CT.songs.all()[0]).order.join(','));
  if (
    ord !==
    '0,1,2,3,4,5,6,7,8,9,10,11,12,13,14,15,16,17,18,19,0,1,2,3,4,5,6,7,8,9,10,11,12,13,14,15,20,21,22,23,24,25,26,27,28,29,30,31,32,8,9,10,11,12,13,14,15,16,17,34,35,36,37,38,39,34,35,36,37,38,39'
  )
    throw new Error('order ' + ord);
  // playback
  await page.click('[data-act=sg-play]');
  await page.waitForTimeout(3500);
  const w = await page.evaluate(() => {
    const r = CT.songState.run;
    return r && r.where();
  });
  if (!w || w.countIn) throw new Error('not playing ' + JSON.stringify(w));
  await shot('playing');
  await page.click('[data-act=sg-stop]');
  // light theme
  await page.evaluate(() => {
    document.documentElement.setAttribute('data-theme', 'light');
  });
  await shot('chart-light');
  await page.evaluate(() => {
    document.documentElement.setAttribute('data-theme', 'dark');
  });
  // key, tempo sheets
  await page.click('[data-act=sg-key]');
  await page.waitForTimeout(100);
  await shot('key');
  await page.click('[data-act=sg-settr][data-v="-1"]');
  await page.click('[data-act=sg-sheetx]');
  await page.waitForTimeout(100);
  await shot('chart-G');
  await page.click('[data-act=sg-key]');
  await page.click('[data-act=sg-settr][data-v="0"]');
  await page.click('[data-act=sg-sheetx]');
  // editor
  await page.click('.sgbrow.tr [data-act=sg-edit]');
  await page.waitForTimeout(100);
  await page.click('.lbar[data-bar="4"]');
  await page.click('[data-act=sg-etab][data-v=bar]');
  await page.fill('#sgchords', 'Ab^7 Db/Ab');
  await page.click('[data-act=sg-setchords]');
  await page.waitForTimeout(100);
  await shot('edit');
  const raw = await page.evaluate(() =>
    CT.songs
      .parseChart(CT.songs.all()[0].music)[4]
      .cells.filter(Boolean)
      .map(c => c.c.raw)
      .join(' ')
  );
  if (raw !== 'Ab^7 Db/Ab') throw new Error('edit ' + raw);
  await page.click('[data-act=sg-undo]');
  await page.click('[data-act=sg-etab][data-v=chord]');
  // editing by beat: Eb-7/G on beat 3 of bar 5, then F7 on beat 4 of the repeat bar after it
  const cellsOf = i =>
    page.evaluate(
      i =>
        CT.songs
          .parseChart(CT.songs.all()[0].music)
          [i].cells.map(c => (c ? (c.c ? c.c.raw : Object.keys(c)[0]) : '_'))
          .join(' '),
      i
    );
  await page.click('.lbt[data-i="4"][data-b="2"]');
  for (const k of ['E', 'b', '-', '7']) await page.click(`[data-act=sg-kb][data-v="${k}"]`);
  await page.click('[data-act=sg-kb][data-v="/"]');
  await page.click('[data-act=sg-kb][data-v=G]');
  if ((await cellsOf(4)) !== 'Ab _ Eb-7/G _') throw new Error('beat edit ' + (await cellsOf(4)));
  await page.click('.lbt[data-i="5"][data-b="3"]');
  await page.click('[data-act=sg-kb][data-v=F]');
  await page.click('[data-act=sg-kb][data-v="7"]');
  if ((await cellsOf(5)) !== 'Ab _ Eb-7/G F7') throw new Error('repeat bar edit ' + (await cellsOf(5)));
  await page.click('[data-act=sg-clr]');
  if ((await cellsOf(5)) !== 'Ab _ Eb-7/G _') throw new Error('clear ' + (await cellsOf(5)));
  await shot('edit-beats');
  // blank bars added after a closing repeat stay separate bars; a chord on a long bar's last beat reads back on that beat
  const fx = await page.evaluate(() => {
    const S = CT.songs;
    let m = '{Ab^7 |x }';
    for (let k = 0; k < 3; k++) {
      const b = S.parseChart(m);
      b.push({ start: '|', end: '|', cells: [null, null, null, null] });
      m = S.serializeChart(b);
    }
    const lens = S.parseChart(m)
        .map(b => b.cells.length + (b.filler ? 'F' : ''))
        .join(','),
      lb = S.parseChart('{Ab^7 |x }' + ' '.repeat(13) + 'G  |')[2],
      c = S.cellAt(lb, 4, 3);
    return lens + ' ' + (c && c.c ? c.c.raw : '_');
  });
  if (fx !== '2,2,4,4,4 G') throw new Error('blank bars after a repeat ' + fx);
  // revert to original from the song details
  await page.click('[data-act=sg-meta]');
  await page.click('[data-act=sg-revert]');
  await page.click('[data-act=sg-dorevert]');
  const rv = await page.evaluate(() => {
    const s = CT.songs.all()[0];
    return s.music === s.orig.music && !CT.songs.changedFromOrig(s);
  });
  if (!rv) throw new Error('revert');
  await page.click('[data-act=sg-edit]');
  // new song
  await page.click('[data-act=sg-back]');
  await page.click('[data-act=sg-addmenu]');
  await page.click('.sgmenu [data-act=sg-new]');
  await page.waitForTimeout(100);
  await shot('new-meta');
  await page.fill('#sgm-title', 'Blues in F');
  await page.click('[data-act=sg-savemeta]');
  await page.click('[data-act=sg-etab][data-v=bar]');
  const bl = ['F7', 'Bb7', 'F7', 'F7', 'Bb7', 'Bb7', 'F7', 'D7', 'G-7', 'C7', 'F7 D7', 'G-7 C7'];
  for (let i = 0; i < 12; i++) {
    await page.click(`.lbar[data-bar="${i}"]`);
    await page.fill('#sgchords', bl[i]);
    await page.click('[data-act=sg-setchords]');
  }
  await page.click('[data-act=sg-edit]');
  await page.waitForTimeout(100);
  await shot('blues');
  // practice: notes fed straight to the run on each landing (as if heard by the mic)
  await page.click('[data-act=sg-back]');
  await page.click('.sgrow:has-text("ABC")');
  await page.click('[data-act=sg-tempo]');
  await page.fill('#sgbpm', '240');
  await page.dispatchEvent('#sgbpm', 'change');
  await page.click('[data-act=sg-sheetx]');
  // once through (the default is now 3): the minus button twice on the Repeats sheet
  await page.click('[data-act=sg-reps]');
  await page.click('[data-act=sg-reps-step][data-v="-1"]');
  await page.click('[data-act=sg-reps-step][data-v="-1"]');
  await shot('repeats');
  await page.click('[data-act=sg-sheetx]');
  await page.click('[data-act=sg-practice]');
  await page.waitForTimeout(100);
  await shot('practice-sheet');
  if (await page.$('[data-act=sg-pp]')) throw new Error('screen option still there');
  await page.click('[data-act=sg-pland][data-v=bar2]');
  await page.click('[data-act=sg-pstart]');
  const chk = await page.evaluate(() => {
    const r = CT.songState.run;
    return {
      n: r.lands.length,
      items: r.items.length,
      beat1: r.lands.every(l => l.b === 0 && l.k % 2 === 0),
      perBar: new Set(r.lands.map(l => l.k)).size === r.lands.length
    };
  });
  console.log('landings', JSON.stringify(chk));
  if (!chk.beat1 || !chk.perBar) throw new Error('landing rule');
  await page.evaluate(async () => {
    const w = ms => new Promise(r => setTimeout(r, ms));
    const t0 = Date.now();
    const done = new Set();
    while (Date.now() - t0 < 150000) {
      const r = CT.songState.run;
      if (!r || r.status === 'done') break;
      r.inputMode = 'mic';
      r.view.notice = null;
      const now = r.env.ctx.currentTime;
      for (const l of r.lands) {
        if (done.has(l) || l.state !== 'pending') continue;
        const t = r.tOfBeat(l.beat);
        if (now >= t - 0.02) {
          done.add(l);
          if (Math.random() < 0.85) {
            const tn = l.pl.tones.find(x => x.deg === l.deg);
            if (tn) {
              r.notes.push({ t: now, midi: tn.midi });
            }
          }
        }
      }
      await w(10);
    }
  });
  await shot('result');
  const res = await page.evaluate(() => CT.songState.result);
  console.log('result', JSON.stringify({ n: res.n, ok: res.ok, med: res.med }));
  if (!res.n || res.ok / res.n < 0.6) throw new Error('practice scoring');
  // guitar pathway practice screen (fake mic)
  await page.click('[data-act=sg-resdone]');
  await page.click('[data-act=sg-practice]');
  await page.click('[data-act=sg-pland][data-v=bar]');
  await page.click('[data-act=sg-pstart]');
  await page.waitForTimeout(4500);
  await shot('practice-guitar');
  await page.click('[data-act=sg-ppause]');
  await page.waitForTimeout(100);
  await shot('practice-paused');
  await page.click('[data-act=sg-pquit]');
  // Open mode with a song
  await page.click('[data-act=sg-back]');
  await page.click('#songroot .ptoggle [data-v=guitar]');
  await page.evaluate(() => {
    A.pathway = 'guitar';
    A.tab = 'free';
    A.free.drill = 'land';
    A.free.rung = 'song';
    A.render();
  });
  await page.waitForTimeout(100);
  await shot('open-song', true);
  await page.click('[data-act=free-start]');
  await page.waitForTimeout(3000);
  const st = await page.evaluate(() => CT.songState.view + ' ' + (CT.songState.run && CT.songState.run.status));
  if (!/practice running/.test(st)) throw new Error('open start ' + st);
  await page.click('[data-act=sg-ppause]');
  await page.click('[data-act=sg-pquit]');
  // export carries the songs
  const ex = await page.evaluate(() => JSON.parse(CT.exportAll()).songs.length);
  if (ex !== 2) throw new Error('export ' + ex);
  console.log('ERRORS', errs.length ? errs.join('\n') : 'none');
  await browser.close();
  if (errs.length) process.exit(1);
})().catch(e => {
  console.error('FAIL', e.message);
  process.exit(1);
});
