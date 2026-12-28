// Chords play as written (Yash, 2026-12-16): keys voicings, guitar shells and arpeggio tops hold only the tones
// the chord symbol names (Gm7 never sounds as Gm9). The jazz styles are checked in jazz-styles.js. Also: lo-fi has arpeggios on at the slider's default amount.
const { chromium } = require('/opt/node-tools/node_modules/playwright');
(async () => {
  const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', headless: true, args: ['--no-sandbox'] });
  const page = await browser.newPage();
  const errs = [];
  page.on('pageerror', e => errs.push(e.message));
  await page.goto('http://localhost:8765/index.html');
  await page.evaluate(() => localStorage.clear());
  await page.reload();
  await page.waitForTimeout(300);
  const bad = await page.evaluate(() => {
    const out = [],
      mod = (n, m) => ((n % m) + m) % m;
    // pitch classes (from the root) each quality may sound
    const OK = {
      maj: [0, 4, 7],
      m: [0, 3, 7],
      6: [0, 4, 7, 9],
      sus4: [0, 5, 7],
      aug: [0, 4, 8],
      dim7: [0, 3, 6, 9],
      add9: [0, 2, 4, 7],
      maj7: [0, 4, 7, 11],
      m7: [0, 3, 7, 10],
      m6: [0, 3, 7, 9],
      mmaj7: [0, 3, 7, 11],
      7: [0, 4, 7, 10],
      '7sus4': [0, 5, 7, 10],
      '7b9': [0, 1, 4, 7, 10],
      m7b5: [0, 3, 6, 10],
      '7b13': [0, 4, 8, 10]
    };
    const ctx = new OfflineAudioContext(2, 44100, 44100);
    for (const st of ['lofi', 'bossa', 'rnb']) {
      const b = new CT.Band(ctx);
      b.style = { id: st };
      b.opts = { comp: 'guitar' };
      const gs = CT.gtrSamples;
      for (const q in OK)
        for (let root = 0; root < 12; root++)
          for (let k = 0; k < 6; k++) {
            const ch = { root, q, third: CT.QUAL[q].third, fifth: CT.QUAL[q].fifth };
            const sets = [
              ['keys', CT.voicing(ch, null, k % 3)],
              ['shell', b.shellVoicing(ch, 4)]
            ];
            CT.gtrSamples = () => true;
            sets.push(['arp-gtr', b.arpNotes(ch, 0.6).notes]);
            CT.gtrSamples = () => false;
            sets.push(['arp-keys', b.arpNotes(ch, 0.6).notes]);
            CT.gtrSamples = gs;
            sets.forEach(([w, ns]) =>
              ns.forEach(n => {
                if (OK[q].indexOf(mod(n - root, 12)) < 0) out.push(st + ' ' + w + ' ' + q + ' pc ' + mod(n - root, 12));
              })
            );
          }
    }
    const lo = CT.styleOpts('lofi');
    if (lo.arp !== 'on' || lo.arpAmt !== 0.35) out.push('lofi arp ' + lo.arp + ' ' + lo.arpAmt);
    return [...new Set(out)];
  });
  console.log(bad.length ? 'FAIL ' + bad.join('; ') : 'PASS as_written');
  console.log('ERRORS', errs.length ? errs.join('\n') : 'none');
  await browser.close();
  if (bad.length || errs.length) process.exit(1);
})();
