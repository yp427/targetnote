// The moving parts of a landing drill: the scrolling staff, the beat and the next target.
(function () {
  const U = CT.ui;
  const A = CT.app;
  const { $, esc } = CT.ui;

  function staffData(s) {
    const snap = s.landSnapshot ? s.landSnapshot() : null;
    if (!snap || !snap.loops) return null;
    const spb = snap.spb,
      bars = [],
      marks = [],
      st = A.settings;
    let t0 = Infinity,
      end = -Infinity;
    const BL = snap.barLen || 4 * spb,
      sl = snap.meter ? snap.meter.slashes : null;
    if (snap.countInT != null && s.land.curLoop && s.land.curLoop.idx === 0 && snap.now < snap.countInT + 2 * BL) {
      bars.push({ t: snap.countInT, countIn: true, slashes: sl });
      t0 = snap.countInT;
      end = snap.countInT + BL;
    }
    snap.loops.forEach(loop => {
      if (loop.viewBase == null) return;
      loop.chords.forEach(c => {
        for (let k = 0; k < c.bars; k++) {
          const t = snap.barT(loop, c.startBar + k);
          bars.push({ t, sym: k === 0 ? c.name : '', slashes: sl });
          t0 = Math.min(t0, t);
          end = Math.max(end, t + BL);
        }
      });
    });
    if (!bars.length) return null;
    const offFrac = 0.5 + (snap.swing || 0) / 6,
      early = st.timing === 'anticip' ? spb * (1 - offFrac) : 0;
    (snap.targets || []).forEach(tg => {
      const q = tg.chord.third === 3 ? 'minor' : 'major';
      marks.push({
        t: tg.t - early,
        deg: tg.deg,
        label: CT.degLabel(tg.deg, q),
        hidden: tg.hidden,
        res: tg.ev && tg.ev.result ? (tg.ev.result.ok ? 'hit' : 'miss') : null
      });
    });
    const sig = bars.map(b => Math.round(b.t * 100)).join(',') + '|' + marks.map(m => (m.hidden ? 'h' : m.deg) + (m.res || '')).join('');
    return { bars, marks, t0, end, spb, now: snap.now, sig };
  }

  function updateStaff(s) {
    const wrap = $('#staffwrap'),
      strip = $('#strip');
    if (!wrap || !strip) return;
    const d = staffData(s);
    if (!d) return;
    const B = Math.max(28, Math.min(46, wrap.clientWidth / 12));
    if (d.sig !== A.staffSig || B !== A.staffB) {
      A.staffSig = d.sig;
      A.staffB = B;
      const r = U.staffStrip({ bars: d.bars, marks: d.marks, t0: d.t0, end: d.end, spb: d.spb, B });
      strip.innerHTML = r.svg;
      A.staffT0 = d.t0;
      A.staffX0 = r.x0;
    }
    const ph = Math.round(wrap.clientWidth * 0.16);
    strip.style.transform = `translateX(${ph - A.staffX0 - ((d.now - A.staffT0) / d.spb) * A.staffB}px)`;
  }

  function landPanel(s) {
    const snap = s.landSnapshot();
    if (!snap || !snap.loop) return { html: '', sig: '' };
    const loop = snap.loop,
      cur = snap.cur;
    const SL = snap.meter ? snap.meter.slashes : [0, 1, 2, 3];
    let beat = -1;
    if (snap.beat != null)
      SL.forEach((b, i) => {
        if (snap.beat >= b - 1e-6) beat = i;
      });
    let beats = '';
    for (let i = 0; i < SL.length; i++) beats += `<i class="${i === beat ? 'on' : ''}${i === 0 ? ' one' : ''}"></i>`;
    const nt = snap.nextTarget;
    let tgt = '';
    if (snap.countIn) tgt = `<div class="target ltgt"><span class="ipill">${CT.kit.I('metro', 14)}${snap.tempo} bpm</span></div>`;
    else if (nt) {
      const q = nt.chord.third === 3 ? 'minor' : 'major';
      tgt = nt.hidden
        ? `<div class="target ltgt"><span class="gl gl-q" style="--s:52px">?</span><span class="lchord">${esc(nt.chord.name)}</span></div>`
        : `<div class="target ltgt">${CT.kit.glyph(nt.deg, q, 52)}<span class="lchord">${esc(nt.chord.name)}</span><span class="ipill">${CT.kit.I('metro', 14)}${A.settings.timing === 'anticip' ? '&amp; of 4' : A.settings.timing === 'either' ? '1 or &amp;4' : 'Beat 1'}</span></div>`;
    }
    const v = s.view;
    const fb =
      v.feedback && performance.now() - v.feedback.t < 2200
        ? `<div class="fb ${v.feedback.ok ? 'ok' : 'bad'}">${v.feedback.ok ? '✓' : '✗'} ${esc(v.feedback.text)}</div>`
        : '<div class="fb"></div>';
    let ask = '';
    if (snap.ask)
      ask = `<div class="ansrow"><button class="btn" style="color:var(--good)" data-act="got">Landed it</button><button class="btn" style="color:var(--bad)" data-act="miss">Missed</button></div>`;
    const html = `<div class="chart">${tgt}<div class="beats">${beats}</div>${fb}${ask}</div>`;
    const sig = [
      loop.idx,
      cur && cur.barInLoop,
      cur && cur.countIn,
      beat,
      nt && nt.deg,
      nt && nt.hidden,
      nt && nt.loopIdx + ':' + nt.bar,
      !!snap.ask,
      v.feedback && v.feedback.t,
      (snap.targets || []).map(t => (t.ev && t.ev.result ? 1 : 0) + (t.hidden ? 'h' : '')).join('')
    ].join('|');
    return { html, sig };
  }

  function updateLand() {
    const s = A.session;
    if (!s || !s.land) return;
    const p = landPanel(s);
    if (!p.html) return;
    const el = $('#landpanel');
    if (el && p.sig !== A.landSig) {
      A.landSig = p.sig;
      el.innerHTML = p.html;
      const sub = $('.prompt .sub'),
        sn = s.landSnapshot();
      if (sub && sn && sn.loop) sub.textContent = sn.loop.pl.label + ' \u00B7 ' + sn.loop.pl.shapeLabel;
    }
    updateStaff(s);
  }

  Object.assign(A, { updateLand });
})();
