// The practice screen: prompt, diagram, controls and pause menu.
(function () {
  const U = CT.ui;
  const A = CT.app;
  const { $, esc, DEGCOL, boardSVG, boardOrient } = CT.ui;
  const { showSheet, fitSession, updateLand, endSession } = A;

  function sessChange(v, s) {
    if (A.session !== s) return;
    const sig = [
      v.status,
      v.segIdx,
      v.promptNo,
      v.phase,
      (v.found || []).length,
      (v.wrongCells || []).length,
      v.feedback && v.feedback.text,
      v.revealed,
      v.text,
      v.seqIdx,
      v.selfGrade,
      v.listening,
      v.notice,
      v.micOff,
      v.detected && v.detected.t,
      v.detected && v.detected.ok,
      v.countdown,
      v.transition,
      v.ask,
      v.intro
    ].join('|');
    if (sig !== A.lastSig) {
      A.lastSig = sig;
      renderSession(v, s);
    } else {
      const t = $('#timer');
      if (t) t.textContent = timerText(s);
      const pr = $('#prog');
      if (pr) {
        const ph = progHTML(s);
        if (pr.innerHTML !== ph) pr.innerHTML = ph;
      }
    }
  }

  function timerText(s) {
    const seg = s.cfg.segments[s.segIdx];
    return seg ? Math.min(s.segState[s.segIdx].n + 1, seg.count) + '/' + seg.count : '';
  }

  function boardHTML(v, s) {
    const st = A.settings,
      pl = v.pl;
    if (!pl) return '';
    const orient = boardOrient(st);
    let dots = [],
      interactive = false;
    const q = pl.q,
      kind = v.kind;
    if (kind === 'land') return '<div class="staffwrap" id="staffwrap"><div id="strip"></div><div class="ph"></div></div>';
    const spec0 = s.specOf(s.seg);
    if ((kind === 'degree' && spec0.mode === 'play') || kind === 'sweep') {
      const root = CT.pcName(pl.key, q),
        deg = v.deg,
        third = q === 'minor' ? 3 : 4;
      return U.staffCard({
        sym: root + (q === 'minor' ? 'm' : ''),
        mark: {
          deg,
          label: CT.degLabel(deg, q),
          res: v.resolved && v.feedback ? (v.feedback.ok ? 'hit' : 'miss') : null,
          answer: v.resolved ? U.toneName(root, deg, third, 7) : null
        }
      });
    }
    const rootsOn = st.showRoots && kind !== 'build' && kind !== 'name' && kind !== 'task' && v.deg !== 'R';
    if (rootsOn) CT.tonesByDeg(pl, 'R').forEach(t => dots.push({ s: t.s, f: t.f, kind: 'root' }));
    if (kind === 'name') {
      const t = v.tone;
      if (t)
        dots.push(
          v.resolved ? { s: t.s, f: t.f, kind: 'found', deg: t.deg, label: CT.degLabel(t.deg, q) } : { s: t.s, f: t.f, kind: 'target' }
        );
    } else {
      const foundSet = new Set(v.found || []);
      (v.targets || []).forEach(t => {
        const key = t.s + ':' + t.f;
        if (foundSet.has(key) && v.phase !== 'result')
          dots.push({ s: t.s, f: t.f, kind: 'found', deg: t.deg, label: CT.degLabel(t.deg, q) });
        else if (v.phase === 'result' && foundSet.has(key))
          dots.push({ s: t.s, f: t.f, kind: v.feedback && v.feedback.ok ? 'found' : 'hint', deg: t.deg, label: CT.degLabel(t.deg, q) });
        else if (v.revealed && v.kind !== 'sweep') dots.push({ s: t.s, f: t.f, kind: 'hint', deg: t.deg, label: CT.degLabel(t.deg, q) });
      });
      if ((kind === 'degree' || kind === 'build' || kind === 'task') && v.phase === 'tap') interactive = true;
      (v.wrongCells || []).forEach(w => {
        if (performance.now() - w.t < 700) dots.push({ s: w.s, f: w.f, kind: 'wrong' });
      });
    }
    return boardSVG({ pl, orient, dots, interactive });
  }

  function renderSession(v, s) {
    const root = $('#sessroot');
    if (!A.session) {
      root.innerHTML = '';
      return;
    }
    const K = CT.kit,
      I = K.I;
    const seg = s.cfg.segments[Math.max(0, s.segIdx)] || s.cfg.segments[0];
    const spec = s.specOf(seg),
      land = v.kind === 'land';
    const q = v.pl ? v.pl.q : 'major';
    const wide = window.innerWidth > window.innerHeight && window.innerHeight <= 520;
    const cr = v.feedback && v.feedback.cr;
    const fbTxt = cr
      ? `<div class="fb cr cr-${cr.tier}" data-tier="${cr.tier}">${I(cr.tier === 'full' ? 'check' : cr.tier === 'half' ? 'half' : 'x', 20)}<b>${esc(v.feedback.text)}</b></div>`
      : v.feedback
        ? `<div class="fb ${v.feedback.ok ? 'ok' : 'bad'}">${esc(v.feedback.text)}</div>`
        : '<div class="fb"></div>';
    const tbar =
      v.allowMs && !land
        ? `<div class="ptime${v.resolved ? ' done' : ''}"><i id="ptbar"${cr ? ` class="cr-${cr.tier}"` : ''}></i></div>`
        : '';
    const showBtn = v.resolved ? '' : `<button class="btn sm ghost" data-act="reveal">${I('eye', 18)}Show</button>`;
    const playing = (spec.kind === 'degree' && (spec.mode === 'play' || v.phase === 'play')) || spec.kind === 'sweep';
    let ctl = '';
    if (spec.kind === 'name')
      ctl = `${fbTxt}<div class="ansrow">${['R', '3', '5'].map(d => `<button class="btn gbtn" data-act="answer" data-v="${d}" aria-label="${CT.degWord(d, q)}">${K.glyph(d, q, 40)}</button>`).join('')}</div>`;
    else if (land) ctl = '<div id="landpanel"></div>';
    else if (playing) {
      if (spec.kind === 'sweep')
        ctl = `<div class="seq"><span class="sdir" aria-label="${v.dir === 'down' ? 'High to low' : 'Low to high'}">${I(v.dir === 'down' ? 'down' : 'up', 18)}</span>${(v.seq || []).map((n, i) => `<span class="${i < (v.seqIdx || 0) ? 'd' : ''}">${i < (v.seqIdx || 0) ? n : '·'}</span>`).join('')}</div>`;
      ctl += (spec.kind === 'sweep' ? '' : fbTxt) + micRow(v, s, showBtn);
    } else ctl = `${fbTxt}<div class="row" style="justify-content:center;gap:10px">${showBtn}</div>`;
    // what to find: degree glyphs in place of sentences
    let goal = '';
    if (v.task && v.task.order) {
      const d0 = v.task.order[v.task.idx],
        need = (v.targets || []).filter(t => t.deg === d0),
        got = need.filter(t => (v.found || []).indexOf(t.s + ':' + t.f) >= 0).length;
      goal = `<div class="goal">${K.seqGlyph(v.task.order, q, v.task.order.length > 2 ? 44 : 52, v.task.idx)}</div><div class="found">${need.map((t, i) => `<i class="${i < got ? 'p gl-' + d0 : ''}"></i>`).join('')}</div>`;
    } else if (spec.kind === 'build') goal = `<div class="goal">${K.seqGlyph(['R', '3', '5'], q, 44)}</div>`;
    else if (spec.kind === 'name') goal = `<div class="goal"><span class="gl gl-q" style="--s:56px">?</span></div>`;
    else if (land) goal = '';
    else if (v.deg) {
      const g = K.glyph(v.deg, q, playing ? 76 : 56);
      goal =
        playing && spec.kind === 'degree'
          ? `<div class="goal">${K.ring(1, 124, 8, DEGCOL[v.deg], null, g, 'tring')}</div>`
          : `<div class="goal">${g}</div>`;
    }
    const chordChips = v.pl
      ? `<div class="cchips"><span class="cchip"><b>${esc(CT.pcName(v.pl.key, q).replace('b', '♭').replace('#', '♯'))}</b>${q === 'minor' ? 'minor' : 'major'}</span><span class="cchip"><b>${esc(v.pl.shapeLabel.replace(/ shapes?$/, ''))}</b>shape</span></div>`
      : '';
    const dmode = A.settings.shapeDiagram || 'always';
    const diagram =
      v.pl && !land && dmode !== 'off'
        ? `<div class="cagedwrap${dmode === 'after' && !v.resolved ? ' hold' : ''}">${U.cagedDiagram(v.pl, A.settings.look === 'simple' ? null : { wide: Math.min(innerWidth, 560) / 1.45 })}</div>`
        : '';
    let ov = '';
    if (v.status === 'paused')
      ov = `<div class="ov"><span class="pico">${I('pause', 30)}</span>${v.notice ? `<div class="notice">${esc(v.notice)}</div>` : ''}<button class="btn primary" data-act="s-resume">${I('play', 18)}Resume</button><div class="ovgrid"><button class="btn" data-act="s-finish">${I('check', 20)}<span>Score it</span></button><button class="btn" data-act="s-save">${I('home', 20)}<span>Save, leave</span></button><button class="btn bad" data-act="s-discard">${I('x', 20)}<span>Discard</span></button></div></div>`;
    else if (v.countdown) ov = `<div class="ov"><div class="num">${v.countdown}</div></div>`;
    else if (v.transition) ov = `<div class="ov"><div class="big-n" style="font-size:26px">${esc(v.transition)}</div></div>`;
    const stepKey = seg.stepKey || (spec.key && CT.stepDef(spec.key) ? spec.key : null);
    const toast =
      v.notice && v.status !== 'paused'
        ? `<div class="toast">${I(v.micOff ? 'micoff' : 'help', 18)}<span>${esc(v.notice)}</span></div>`
        : '';
    root.innerHTML = `<div class="sess"><div class="shead"><button class="iconbtn" data-act="s-pause" aria-label="Pause">${I('pause', 18)}</button><div class="prog" id="prog">${progHTML(s)}</div><div id="timer">${timerText(s)}</div>${land ? `<button class="iconbtn gearbtn" data-act="style-opts" aria-label="Band options">${CT.styleUI.IC.gear}</button>` : ''}${stepKey ? `<button class="iconbtn" data-act="s-help" data-k="${stepKey}" aria-label="How it works">${I('help', 18)}</button>` : ''}</div>${toast}
      <div class="lcol"><div class="prompt">${land ? '' : chordChips}${diagram}${goal}${tbar}</div>${land && !wide ? '' : `<div class="ctl-slot">${ctl}</div>`}</div>
      <div class="rcol"><div class="boardwrap" id="boardbox">${boardHTML(v, s)}</div>${land && !wide ? `<div class="controls">${ctl}</div>` : ''}</div>${ov}</div>`;
    if (land) {
      A.landSig = '';
      A.staffSig = '';
      updateLand();
    }
    paintLevels();
    fitSession();
  }

  // one tick per prompt, or a bar when a session is too long for ticks
  function progHTML(s) {
    const seg = s.cfg.segments[s.segIdx];
    if (!seg) return '';
    const n = s.segState[s.segIdx].n;
    if (seg.count > 30) return `<div class="budget"><i style="width:${Math.min(100, (n / seg.count) * 100)}%"></i></div>`;
    let h = '';
    for (let i = 0; i < seg.count; i++) h += `<i class="${i < n ? 'd' : i === n ? 'c' : ''}"></i>`;
    return `<div class="ticks">${h}</div>`;
  }

  function micRow(v, s, showBtn) {
    const I = CT.kit.I,
      d = v.detected,
      age = d ? performance.now() - d.t : 9e9,
      off = s.inputMode !== 'mic';
    const note =
      d && age < 1800 && !off
        ? `<b class="heard${d.ok === false ? ' bad' : d.ok ? ' ok' : ''}">${CT.noteName(d.midi)}</b>`
        : '<b class="heard"></b>';
    let bars = '';
    for (let i = 0; i < 18; i++) bars += '<i></i>';
    return `<div class="microw${off ? ' off' : ''}"><span class="micic">${I(off ? 'micoff' : 'mic', 22)}</span><div class="lvbars" id="lvbars">${bars}</div>${note}${showBtn}</div>`;
  }

  function paintLevels() {
    const el = $('#lvbars');
    if (!el) return;
    const h = A.lvlHist || [],
      kids = el.children,
      n = kids.length;
    for (let i = 0; i < n; i++) {
      const v = h[h.length - n + i] || 0;
      kids[i].style.height = Math.max(3, Math.round(v * 0.3)) + 'px';
      kids[i].className = v > 40 ? 'hi' : '';
    }
  }

  function paintTimer() {
    const s = A.session,
      el = $('#tring');
    if (!s || !el || !s.prompt) return;
    const p = s.prompt,
      lim = A.settings.speedMs + 500,
      C = +el.dataset.c;
    if (p.resolved || p.tPlay == null) return;
    const used = performance.now() - p.tPlay,
      frac = Math.max(0, 1 - used / lim);
    el.style.strokeDashoffset = (C * (1 - frac)).toFixed(1);
    if (frac === 0) el.style.stroke = 'var(--bad)';
  }

  // thin countdown under a timed screen prompt: full-credit time in the accent colour, then the half-credit second in amber
  function paintPromptTime() {
    const s = A.session,
      el = $('#ptbar');
    if (!s || !el || !s.prompt || !s.prompt.timed) return;
    const p = s.prompt;
    if (p.resolved || s.status !== 'running') return;
    const used = performance.now() - p.t0,
      al = p.allowMs;
    const half = used > al,
      frac = half ? Math.max(0, 1 - (used - al) / CT.SCREEN_GRACE_MS) : 1 - used / al;
    el.style.width = (frac * 100).toFixed(1) + '%';
    if (half !== el.classList.contains('late')) el.classList.toggle('late', half);
  }

  function frame() {
    A.raf = null;
    if (A.session) {
      if (A.session.land && A.session.status === 'running') updateLand();
      else if (A.session.view && A.session.view.wrongCells && A.session.view.wrongCells.length) {
        const bb = $('#boardbox');
        if (bb && A.session.view.kind !== 'land') bb.innerHTML = boardHTML(A.session.view, A.session);
      }
      paintLevels();
      paintTimer();
      paintPromptTime();
      A.raf = requestAnimationFrame(frame);
    }
  }

  Object.assign(A.actions, {
    's-help'(d) {
      if (A.session) {
        A.session.pause();
        showSheet({ type: 'coach', k: d.k, page: 0, then: 'resume' });
      }
    },
    's-pause'() {
      A.session && A.session.pause();
    },
    's-resume'() {
      A.ensureAudio();
      A.session && A.session.resume();
    },
    's-finish'() {
      if (A.session) {
        const s = A.session;
        s.status = 'running';
        s.finish();
      }
    },
    's-save'() {
      if (A.session) {
        A.session.cancel(true);
        endSession();
      }
    },
    's-discard'() {
      if (A.session) {
        A.session.cancel(false);
        endSession();
      }
    },
    answer(d) {
      A.session && A.session.answer(d.v);
    },
    got() {
      A.session && A.session.selfGrade(true);
    },
    miss() {
      A.session && A.session.selfGrade(false);
    },
    reveal() {
      A.session && A.session.reveal();
    }
  });

  Object.assign(A, { sessChange, renderSession, frame });
})();
