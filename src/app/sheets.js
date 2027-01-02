// Sheets that slide up over the page: step details, instructions, calibration, text and confirmations.
(function () {
  const A = CT.app;
  const { $, esc, pct } = CT.ui;
  const { COUNTS, coachSeen, withCoach, startStep } = A;

  const unitName = id => (id === 'ALL' ? 'Mixed shapes' : CT.unitById(id).name);

  function sheetHTML() {
    const sh = A.sheet;
    if (!sh) return '';
    if (sh.type === 'style') return CT.styleUI.html(sh, A.styleAPI);
    const st = A.settings,
      prog = CT.progressStore.get();
    if (sh.type === 'step') {
      const K = CT.kit,
        I = K.I;
      const pu = sh.u === CT.SCR ? CT.scrUnit(st.quality) : sh.u,
        s = CT.stepDef(sh.k),
        t = CT.stepStatus(prog, pu, sh.k, st),
        e = (prog[pu] && prog[pu][sh.k]) || { sessions: [] };
      const cnt = sh.count || st.promptCount,
        q = st.quality === 'minor' ? 'minor' : 'major',
        face = K.stepFace(s, q),
        scr = s.track === 'screen';
      let h = `<div class="sheet"><div class="herotop"><span class="heropic">${face.pic}</span><div class="grow"><div class="caps small">${esc(scr ? 'Tap level' : unitName(sh.u))}</div><div class="herot">${esc(s.title)}</div><div class="pills">${K.pill('target', st.accPct + '%')}${scr ? K.pill(K.timeIcon(st.screenTime), K.timeLabel(st.screenTime)) : s.kind === 'land' ? K.pill('metro', '170 ms') : K.pill('clock', ((st.speedMs + 500) / 1000).toFixed(1) + ' s')}</div></div><button class="xbtn" data-act="coach" data-k="${sh.k}" aria-label="How it works">${I('help', 22)}</button></div>`;
      if (!scr && t.unlocked)
        h += `<div class="rrow" style="margin-top:12px"><span class="grow small">Passes in a row</span><span class="bigpips">${Array.from({ length: t.need }, (_, i) => `<i class="${t.mastered || i < t.recentPass ? 'p' : ''}"></i>`).join('')}</span></div>`;
      if (e.sessions.length)
        h += `<div class="hbars">${e.sessions
          .slice(-8)
          .map(
            x =>
              `<div class="hb"><div class="hbt"><i style="height:${Math.round(x.acc * 100)}%;background:${x.pass ? 'var(--acc)' : 'var(--R)'}"></i></div><span>${pct(x.acc)}</span></div>`
          )
          .join('')}</div>`;
      if (s.kind === 'land') {
        const tier = CT.tierOf(CT.progressStore.tiers(), sh.u, s.rung);
        h += `<div class="rrow" style="margin-top:10px">${I('metro', 18)}<span class="grow small">Tempo ${tier + 1} of 5</span><b>${CT.tempoFor(st.style, s.rung, tier, st.tempoAdj)} bpm</b></div>`;
      }
      h += `<div class="ctlrow" style="margin-top:14px">${K.stepper('sheet-count', cnt, s.kind === 'land' ? 'landings' : 'prompts')}</div>`;
      if (t.unlocked)
        h += `<button class="btn primary block" data-act="start-step" data-u="${sh.u}" data-k="${sh.k}">${I(t.mastered ? 'retry' : 'play', 18)}${t.mastered ? 'Retake' : 'Start'}</button>`;
      else
        h += `<div class="notice">${I('lock', 16)} Locked</div><button class="btn block" data-act="open-in-free" data-u="${sh.u}" data-k="${sh.k}">Try it in Open practice</button>`;
      h += `</div>`;
      return h;
    }
    if (sh.type === 'coach') return CT.kit.coachHTML(sh, st);
    if (sh.type === 'spk') return CT.speakerTest.html();
    if (sh.type === 'rec') return CT.noteTest.html();
    if (sh.type === 'cal') {
      const c = A.cal;
      return `<div class="sheet"><h3>Calibrate microphone</h3><div class="sub">Four quick checks. Use headphones if you want the backing track in your ears.</div><div class="hr"></div>
        <div class="small">Hold the phone where it will sit while you practise, ideally 20 to 40 cm from the sound hole or amp, mic end facing the guitar.</div>
        <div class="field"><label>Speaker</label><button class="btn block" data-act="rt-open">Find the setting that uses the speaker</button></div>
        <div class="field"><label>Wrong notes?</label><button class="btn block" data-act="nr-open">Record a note test</button></div>
        <div class="field"><label>1. Room noise</label><button class="btn block" data-act="cal-noise">Measure (stay quiet)</button><div class="small" id="cal1" style="margin-top:6px">${c.noise || ''}</div></div>
        <div class="field"><label>2. Play notes</label><button class="btn block" data-act="cal-note">Listen for 10 seconds</button><div class="det" style="margin-top:6px"><b id="calnote">–</b><span id="calcents"></span><div class="lvl gated"><i id="callvl"></i><u id="calgate"></u></div></div><div class="small" id="cal2" style="margin-top:6px">${c.note || 'The white tick on the meter is the note gate. Notes must reach past it.'}</div></div>
        <div class="field"><label>3. Backing bleed</label><button class="btn block" data-act="cal-bleed">Play backing and measure</button><div class="small" id="cal3" style="margin-top:6px">${c.bleed || ''}</div></div>
        <div class="field"><label>4. Timing, tap-along</label><button class="btn block" data-act="cal-timing">Play any note on each click (8 clicks)</button><div class="small" id="cal4" style="margin-top:6px">${c.timing || ''}</div></div>
        <button class="btn primary block" data-act="close-sheet">Done</button></div>`;
    }
    if (sh.type === 'text')
      return `<div class="sheet"><h3>${esc(sh.title)}</h3><div class="small">${esc(sh.sub || '')}</div><textarea id="txt" style="width:100%;height:220px;margin-top:10px;background:var(--panel2);color:var(--text);border:1px solid var(--line);border-radius:12px;padding:10px;font:12px/1.4 ui-monospace,Menlo,monospace" ${sh.readonly ? 'readonly' : ''}>${esc(sh.text || '')}</textarea><div class="row" style="margin-top:10px">${sh.import ? '<button class="btn primary grow" data-act="do-import">Import</button>' : '<button class="btn primary grow" data-act="copy-txt">Copy</button><button class="btn grow" data-act="save-txt" data-name="' + esc(sh.filename || 'export.txt') + '">Save file</button>'}<button class="btn ghost" data-act="close-sheet">Close</button></div></div>`;
    if (sh.type === 'confirm')
      return `<div class="sheet"><h3>${esc(sh.title)}</h3><div class="sub">${esc(sh.sub || '')}</div><div class="sep"></div><button class="btn bad block" data-act="${sh.act}" data-id="${sh.id || ''}">${esc(sh.label)}</button><div class="sep"></div><button class="btn ghost block" data-act="close-sheet">Cancel</button></div>`;
    return '';
  }

  function showSheet(s) {
    A.sheet = s;
    renderSheet();
  }

  // Redrawing the open sheet after a tap keeps it scrolled where it was, so its buttons stay under the finger.
  let drawn = null;
  function renderSheet() {
    const r = $('#sheetroot'),
      scroller = () => r.querySelector('.sheet'),
      same = A.sheet && drawn && drawn.sheet === A.sheet && drawn.page === A.sheet.page,
      top = same && scroller() ? scroller().scrollTop : 0;
    r.innerHTML = A.sheet ? `<div class="sheet-bg" data-act="bg">${sheetHTML()}</div>` : '';
    if (top && scroller()) scroller().scrollTop = top;
    drawn = A.sheet ? { sheet: A.sheet, page: A.sheet.page } : null;
  }

  function closeSheet() {
    if (A.sheet && A.sheet.type === 'style' && A.demo) A.demoBand();
    A.sheet = null;
    renderSheet();
    if (!A.session) A.render();
  }

  Object.assign(A.actions, {
    'close-sheet'() {
      closeSheet();
    },
    'sheet-count'(d) {
      const i = COUNTS.indexOf(A.sheet.count || A.settings.promptCount),
        j = Math.max(0, Math.min(COUNTS.length - 1, (i < 0 ? 1 : i) + +d.dir));
      A.sheet.count = COUNTS[j];
      renderSheet();
    },
    coach(d) {
      showSheet({ type: 'coach', k: d.k, page: 0 });
    },
    'coach-page'(d) {
      A.sheet.page = +d.v;
      renderSheet();
    },
    'coach-go'() {
      const sh = A.sheet;
      A.sheet = null;
      renderSheet();
      if (sh && sh.then === 'start') {
        coachSeen(sh.k);
        sh.run();
      } else if (sh && sh.then === 'resume' && A.session) {
        A.ensureAudio();
        A.session.resume();
      }
    },
    'start-step'(d) {
      const n = (A.sheet && A.sheet.count) || A.settings.promptCount;
      A.sheet = null;
      renderSheet();
      const u = d.u,
        k = d.k;
      withCoach(k, () => startStep(u, k, n));
    }
  });

  Object.assign(A, { showSheet, renderSheet, closeSheet });
})();
