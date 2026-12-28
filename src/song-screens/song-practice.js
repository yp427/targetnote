// Practising over a lead sheet: setup, the practice screen and its results.
(function () {
  const S = CT.songs;
  const U = CT.ui;
  const K = CT.kit;
  const A = CT.app;
  const G = CT.songState;
  const UI = CT.songUI;
  const { $, esc } = CT.ui;
  const { I } = CT.kit;
  const { cur, styleName, songView, toast, env, stopRun, wake, loop } = UI;

  function pset() {
    const st = A.settings;
    st.songPractice = Object.assign(
      { degs: ['R', '3', '5'], plan: 'announced', landOn: 'bar', unit: 'CA', follow: false },
      st.songPractice || {}
    );
    if (st.songPractice.landOn !== 'bar2') st.songPractice.landOn = 'bar';
    return st.songPractice;
  }

  function practiceSheet(song, v) {
    const p = pset(),
      st = A.settings;
    const chip = (act, attrs, label, on, extra) =>
      `<button class="chip${on ? ' on' : ''}${extra || ''}" data-act="${act}" ${attrs}>${label}</button>`;
    const seg = (act, opts, curV) =>
      `<div class="seg">${opts.map(o => `<button class="${String(o[0]) === String(curV) ? 'on' : ''}" data-act="${act}" data-v="${o[0]}">${o[1]}</button>`).join('')}</div>`;
    let h = `<h3>Practice over ${esc(song.title)}</h3><div class="small">Play the target on beat 1 as the song plays. The mic listens. ${v.tempo} bpm, ${CT.reps.label(v.reps, v.loop)} through, ${esc(styleName(v.style))}.</div>`;
    h += `<div class="field"><label>Targets</label><div class="chips">${['R', '3', '5', '7'].map(d => chip('sg-pdeg', `data-v="${d}"`, `<span class="dg-${d}">${d}</span>`, p.degs.indexOf(d) >= 0, d === '7' ? ' extra' : '')).join('')}</div></div>`;
    h += `<div class="field"><label>Targets show</label>${seg(
      'sg-pplan',
      [
        ['announced', 'Ahead'],
        ['live', 'Called live']
      ],
      p.plan
    )}</div>`;
    h += `<div class="field"><label>Land on</label>${seg(
      'sg-pland',
      [
        ['bar', 'Every bar'],
        ['bar2', 'Every other bar']
      ],
      p.landOn
    )}</div>`;
    h += `<div class="field"><label>Shape</label><div class="chips">${CT.UNITS.concat([{ id: 'ALL', name: 'Mixed' }])
      .map(u => chip('sg-punit', `data-v="${u.id}"`, u.name.replace(' shape', ''), p.unit === u.id))
      .join('')}</div></div>`;
    h += `<div class="field"><label>Position</label>${seg(
      'sg-pfollow',
      [
        ['0', 'Stay in the key'],
        ['1', 'Move with each chord']
      ],
      p.follow ? '1' : '0'
    )}</div>`;
    h += `<div class="field"><label>Where to land</label>${seg(
      'sg-ptiming',
      [
        ['beat', 'On the beat'],
        ['anticip', 'Just before'],
        ['either', 'Either']
      ],
      st.timing
    )}</div>`;
    if (!(window.isSecureContext && navigator.mediaDevices))
      h += `<div class="notice">The mic needs the app opened from its https address. Without it the band still plays, unscored.</div>`;
    h += `<div class="row" style="margin-top:14px"><button class="btn primary grow" data-act="sg-pstart">${I('play', 18)}Start</button><button class="btn ghost" data-act="sg-sheetx">Cancel</button></div>`;
    return h;
  }

  function startPractice(song, opts) {
    stopRun();
    A.ensureAudio(true);
    const v = songView(song),
      p = pset();
    const o = Object.assign(
      {
        mode: 'practice',
        path: 'guitar',
        degs: p.degs.slice(),
        plan: p.plan,
        landOn: p.landOn,
        unit: p.unit,
        follow: !!p.follow,
        tempo: v.tempo,
        style: v.style,
        meter: v.meter,
        repeats: v.reps,
        loop: v.loop,
        transpose: v.tr,
        flats: v.flats
      },
      opts || {},
      { path: 'guitar' }
    );
    if (o.landOn !== 'bar2') o.landOn = 'bar';
    if (!o.degs.length) o.degs = ['R'];
    const run = (G.run = new CT.SongRun(song, o, env()));
    if (!run.lands.length) {
      G.run = null;
      toast('No chords to land on with these targets.');
      return;
    }
    G.view = 'practice';
    G.sheet = null;
    G.practiceFrom = G.practiceFrom || 'chart';
    G.sig = '';
    UI.draw();
    run.start(0);
    wake(true);
    loop();
  }

  function practiceHTML(run) {
    const song = run.song,
      wide = window.innerWidth > window.innerHeight && window.innerHeight <= 520;
    const paused = run.status === 'paused';
    let h = `<div class="sess sgp${wide ? ' wide' : ''}"><div class="shead"><button class="iconbtn" data-act="sg-ppause" aria-label="Pause">${I('pause', 18)}</button><div class="grow sgptitle"><b>${esc(song.title)}</b><span id="sgpos"></span></div><button class="iconbtn gearbtn" data-act="sg-band" aria-label="Band options">${CT.styleUI.IC.gear}</button></div>`;
    if (run.view.notice) h += `<div class="toast">${I('micoff', 18)}<span>${esc(run.view.notice)}</span></div>`;
    h += `<div class="staffwrap" id="sgstaff"><div class="sgstrip" id="sgstrip"></div><div class="ph"></div></div>`;
    h += `<div id="sgpanel" class="sgpanel"></div><div id="sgboard" class="sgboard"></div>`;
    if (paused)
      h += `<div class="ov"><span class="pico">${I('pause', 30)}</span><button class="btn primary" data-act="sg-presume">${I('play', 18)}Resume</button><div class="ovgrid"><button class="btn" data-act="sg-pfinish">${I('check', 20)}<span>Score it</span></button><button class="btn bad" data-act="sg-pquit">${I('x', 20)}<span>Quit</span></button></div></div>`;
    return h + '</div>';
  }

  function staffData(run, now) {
    const spb = run.spb,
      w = run.where(now),
      bars = [],
      marks = [];
    const from = Math.max(run.k0, w.k - 2),
      to = Math.min(run.items.length - 1, w.k + 8);
    if (run.hasCountIn && (w.countIn || now < run.base + 8 * spb)) {
      if (from === run.k0)
        bars.push({
          t: run.countInT,
          countIn: true,
          beats: run.items[run.k0].beats,
          slashes: run.items[run.k0].meter && run.items[run.k0].meter.slashes
        });
    }
    for (let k = from; k <= to; k++) {
      const it = run.items[k],
        t = run.timeOf(k);
      const chords = [];
      let sym = '';
      it.segs.forEach((s, j) => {
        const name = s.chord ? S.chordText(s.chord) : j === 0 ? 'N.C.' : '';
        const prevName = j ? (it.segs[j - 1].chord ? S.chordText(it.segs[j - 1].chord) : 'N.C.') : null;
        if (j === 0) sym = name;
        else if (name && name !== prevName) chords.push({ beat: s.b, sym: name });
      });
      // repeat the symbol only where it changes
      if (k > from) {
        const pv = run.items[k - 1].segs[run.items[k - 1].segs.length - 1];
        const pn = pv.chord ? S.chordText(pv.chord) : 'N.C.';
        if (pn === sym) sym = '';
      }
      bars.push({ t, sym, chords, beats: it.beats, slashes: it.meter && it.meter.slashes });
    }
    // shrink a symbol that would run into the next one
    const B = G.staffB0 || 36,
      syms = [];
    bars.forEach(b => {
      if (b.countIn) return;
      if (b.sym) syms.push({ o: b, t: b.t });
      (b.chords || []).forEach(c => syms.push({ o: c, t: b.t + c.beat * spb }));
    });
    syms.forEach((x, i) => {
      const room = (((i + 1 < syms.length ? syms[i + 1].t : x.t + 4 * spb) - x.t) / spb) * B - 8,
        len = (x.o.sym || '').replace(/[♭♯]/g, 'b').length;
      x.o.fs = Math.max(12, Math.min(24, room / (len * 0.6)));
    });
    const offFrac = CT.swingFrac(run.swing || 0, spb),
      early = A.settings.timing === 'anticip' ? spb * (1 - offFrac) : 0;
    run.lands.forEach(l => {
      if (l.k < from || l.k > to) return;
      const t = run.tOfBeat(l.beat),
        hidden = run.o.plan === 'live' && now < t - 2 * spb;
      marks.push({
        t: t - early,
        deg: l.deg,
        label: CT.degLabel(l.deg, l.pl.q),
        hidden,
        res: l.result && !l.result.skipped ? (l.result.ok ? 'hit' : 'miss') : null
      });
    });
    const t0 = bars.length ? bars[0].t : now,
      last = bars[bars.length - 1],
      end = last ? last.t + last.beats * spb : now;
    const sig =
      bars.map(b => Math.round(b.t * 100) + b.sym).join(',') + '|' + marks.map(m => (m.hidden ? 'h' : m.deg) + (m.res || '')).join('');
    return { bars, marks, t0, end, spb, now, sig };
  }

  function framePractice(run) {
    const now = CT.heardTime(run.env.ctx);
    const wrap = $('#sgstaff'),
      strip = $('#sgstrip');
    if (wrap && strip && run.base != null && run.status === 'running') {
      const B = Math.max(28, Math.min(46, wrap.clientWidth / 12));
      G.staffB0 = B;
      const d = staffData(run, now);
      if (d.sig !== G.staffSig || B !== G.staffB) {
        G.staffSig = d.sig;
        G.staffB = B;
        const r = U.staffStrip({ bars: d.bars, marks: d.marks, t0: d.t0, end: d.end, spb: d.spb, B });
        strip.innerHTML = r.svg;
        G.staffT0 = d.t0;
        G.staffX0 = r.x0;
      }
      const ph = Math.round(wrap.clientWidth * 0.16);
      strip.style.transform = `translateX(${ph - G.staffX0 - ((now - G.staffT0) / d.spb) * G.staffB}px)`;
    }
    drawPracticeSig();
  }

  function drawPracticeSig() {
    const run = G.run;
    if (!run || G.view !== 'practice') return;
    const now = CT.heardTime(run.env.ctx),
      w = run.where(now),
      nt = run.nextLanding(now),
      st = A.settings;
    const fb = run.view.feedback && performance.now() - run.view.feedback.t < 2200 ? run.view.feedback : null;
    const hidden = nt && run.o.plan === 'live' && now < run.tOfBeat(nt.beat) - 2 * run.spb;
    const itw = run.items[w.k],
      SL = itw && itw.meter ? itw.meter.slashes : Array.from({ length: Math.ceil(itw ? itw.beats : 4) }, (_, i) => i);
    let beatN = -1;
    if (!w.countIn)
      SL.forEach((b, i) => {
        if (w.beat >= b - 1e-6) beatN = i;
      });
    const it = run.items[w.k],
      bar = it ? run.tl.bars[it.bar] : null;
    const sec = (() => {
      if (!it) return '';
      for (let b = it.bar; b >= 0; b--) if (run.tl.bars[b].section) return run.tl.bars[b].section;
      return '';
    })();
    const sig = [
      w.k,
      w.countIn,
      beatN,
      nt && nt.beat,
      hidden,
      fb && fb.t,
      run.status,
      run.view.heard && run.view.heard.t,
      run.view.notice
    ].join('|');
    if (sig === G.sig) return;
    G.sig = sig;
    const pos = $('#sgpos');
    if (pos) pos.textContent = (sec ? (sec === 'i' ? 'Intro' : sec) + ' · ' : '') + 'bar ' + (w.k + 1) + '/' + run.items.length;
    const panel = $('#sgpanel');
    if (panel) {
      let tgt = '';
      if (w.countIn) tgt = `<div class="target ltgt"><span class="ipill">${I('metro', 14)}${run.o.tempo} bpm</span></div>`;
      else if (nt)
        tgt = hidden
          ? `<div class="target ltgt"><span class="gl gl-q" style="--s:52px">?</span><span class="lchord">${esc(nt.name)}</span></div>`
          : `<div class="target ltgt">${K.glyph(nt.deg, nt.pl.q, 52)}<span class="lchord">${esc(nt.name)}</span><span class="ipill">${I('metro', 14)}${st.timing === 'anticip' ? '&amp; before' : st.timing === 'either' ? 'Beat or before' : 'On the beat'}</span></div>`;
      else tgt = `<div class="target"><div class="big">${esc(bar && it ? '' : '')}</div></div>`;
      let beats = '';
      for (let i = 0; i < SL.length; i++) beats += `<i class="${i === beatN ? 'on' : ''}${i === 0 ? ' one' : ''}"></i>`;
      let heard = '';
      if (run.inputMode === 'mic' && run.view.heard && performance.now() - run.view.heard.t < 1500)
        heard = `<span class="sgheard">${I('mic', 14)}${CT.noteName(run.view.heard.midi)}</span>`;
      panel.innerHTML = `<div class="chart">${tgt}<div class="beats">${beats}</div><div class="fb ${fb ? (fb.ok ? 'ok' : 'bad') : ''}">${fb ? (fb.ok ? '✓ ' : '✗ ') + esc(fb.text) : ''}${heard}</div></div>`;
    }
    const board = $('#sgboard');
    if (board) {
      const l =
        nt ||
        run.lands
          .slice()
          .reverse()
          .find(x => x.state === 'done');
      const bsig = [l && l.beat, hidden].join('|');
      if (l && bsig !== G.bsig) {
        G.bsig = bsig;
        const dm = st.shapeDiagram || 'always';
        board.innerHTML =
          dm === 'off'
            ? ''
            : `<div class="cagedwrap">${U.cagedDiagram(l.pl, { noVoicing: !l.pl.follow, scale: 1.6 })}</div><div class="sgshape small">${esc(l.pl.shapeLabel)} · ${l.pl.follow ? 'moves with the chord' : 'key position'}</div>`;
      }
    }
  }

  function resultHTML() {
    const r = G.result,
      run = G.lastRun;
    if (!r || !run) return '';
    const col = r.acc >= 0.9 ? 'var(--acc)' : 'var(--R)';
    let h = `<div class="sgtop"><div class="grow"></div><button class="xbtn" data-act="sg-resdone" aria-label="Close">${I('x', 22)}</button></div><div class="sgscroll">`;
    h += `<div class="rhead">${K.pill('guitar', esc(run.song.title))}</div>`;
    if (r.unscored || !r.n)
      h += `<div class="card"><b>Not scored</b><div class="small">${run.inputMode === 'off' ? "The mic wasn't working." : 'No landings were played.'}</div></div>`;
    else {
      h += `<div class="rring">${K.ring(r.acc, 170, 14, col, 0.9, `<div class="rbig">${Math.round(r.acc * 100)}%</div><span class="rstat">${r.ok}/${r.n} LANDED</span>`)}</div>`;
      h += `<div class="grid4"><div class="stat"><div class="l">On time (within 170 ms)</div><div class="big-n">${r.ok ? Math.round((r.onTime / r.ok) * 100) + '%' : '–'}</div></div><div class="stat"><div class="l">Median timing</div><div class="big-n">${r.med == null ? '–' : r.med + ' ms'}</div></div></div>`;
      if (r.why) h += `<div class="card small"><b>Missed</b> ${esc(r.why)}</div>`;
      h += `<h2>By target</h2><div class="card">${Object.keys(r.byDeg)
        .map(
          d =>
            `<div class="row sgrr">${K.glyph(d, 'major', 30)}<div class="grow meter"><i style="width:${Math.round((r.byDeg[d].ok / r.byDeg[d].n) * 100)}%"></i></div><b>${r.byDeg[d].ok}/${r.byDeg[d].n}</b></div>`
        )
        .join('')}</div>`;
      const weak = Object.keys(r.byChord)
        .map(c => Object.assign({ c }, r.byChord[c]))
        .filter(x => x.ok < x.n)
        .sort((a, b) => a.ok / a.n - b.ok / b.n)
        .slice(0, 6);
      if (weak.length)
        h += `<h2>Chords to work on</h2><div class="card">${weak.map(x => `<div class="row sgrr"><b class="grow">${esc(x.c)}</b><span class="small">${x.ok}/${x.n}</span></div>`).join('')}</div>`;
    }
    h += `<div class="row" style="margin-top:14px"><button class="btn primary grow" data-act="sg-again">${I('retry', 18)}Again</button><button class="btn grow" data-act="sg-resdone">Done</button></div></div>`;
    return h;
  }

  // Open mode: practise over a song from the library with the Open settings
  function startFromOpen(id, o) {
    const song = S.get(id);
    if (!song) return;
    G.id = id;
    G.practiceFrom = 'open';
    G.view = 'practice';
    const v = songView(song);
    startPractice(song, Object.assign({ path: 'guitar', tempo: v.tempo, style: A.settings.style }, o));
  }

  Object.assign(CT.songUI.actions, {
    'sg-again'() {
      const r = G.lastRun;
      if (r) {
        G.id = r.song.id;
        startPractice(r.song, r.o);
      }
    },
    'sg-resdone'() {
      G.result = null;
      G.view = G.practiceFrom === 'open' ? null : 'chart';
      UI.draw();
      if (!G.view && A.render) A.render();
    },
    'sg-practice'() {
      G.sheet = { type: 'practice' };
      G.practiceFrom = 'chart';
      UI.draw();
    },
    'sg-pdeg'(d) {
      const p = pset(),
        i = p.degs.indexOf(d.v);
      if (i >= 0) {
        if (p.degs.length > 1) p.degs.splice(i, 1);
      } else p.degs.push(d.v);
      CT.saveSettings(A.settings);
      UI.draw();
    },
    'sg-pplan'(d) {
      pset().plan = d.v;
      CT.saveSettings(A.settings);
      UI.draw();
    },
    'sg-pland'(d) {
      pset().landOn = d.v;
      CT.saveSettings(A.settings);
      UI.draw();
    },
    'sg-punit'(d) {
      pset().unit = d.v;
      CT.saveSettings(A.settings);
      UI.draw();
    },
    'sg-pfollow'(d) {
      pset().follow = d.v === '1';
      CT.saveSettings(A.settings);
      UI.draw();
    },
    'sg-ptiming'(d) {
      A.settings.timing = d.v;
      CT.saveSettings(A.settings);
      UI.draw();
    },
    'sg-pstart'() {
      const song = cur();

      startPractice(song);
    },
    'sg-ppause'() {
      if (G.run) {
        G.run.pause();
        UI.draw();
      }
    },
    'sg-presume'() {
      if (G.run) {
        A.ensureAudio();
        G.run.resume();
        UI.draw();
        loop();
      }
    },
    'sg-pfinish'() {
      if (G.run) G.run.finish();
    },
    'sg-pquit'() {
      stopRun();
      G.view = G.practiceFrom === 'open' ? null : 'chart';
      UI.draw();
      if (!G.view && A.render) A.render();
    }
  });

  Object.assign(UI, { practiceSheet, startPractice, practiceHTML, framePractice, drawPracticeSig, resultHTML, startFromOpen });
})();
