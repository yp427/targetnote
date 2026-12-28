// The title screen and the home page of each pathway.
(function () {
  const A = CT.app;
  const { $, esc, pct } = CT.ui;
  const { setS, seg, COUNTS, startSession, startScreen, withCoach, startStep } = A;

  const PATHS = {
    screen: {
      name: 'Screen',
      line: 'Tap chord tones on a fretboard diagram. No guitar needed.',
      short: 'Tap tones on a fretboard diagram.'
    },
    guitar: {
      name: 'Guitar',
      line: 'Play chord tones on your guitar. The app listens through the mic.',
      short: 'Play tones on your guitar. The mic listens.'
    }
  };

  const micReady = () => !!(window.isSecureContext && navigator.mediaDevices && navigator.mediaDevices.getUserMedia);

  const MIC_NOTE = 'The mic needs the app opened from its https address. Without it the backing still plays, unscored.';

  function titleHTML() {
    const st = A.settings;
    let h = `<div class="title"><h1 class="tlogo">${brandSVG()}</h1></div>`;
    const act = CT.activeStore.get();
    if (act) h += pausedCard(act);
    const tile = k =>
      `<button class="ptile${st.pathway === k ? ' last' : ''}" data-act="pick-path" data-v="${k}"><span class="pico big">${CT.homeIcon(k)}</span><b>${PATHS[k].name}</b><span class="pdesc">${PATHS[k].short}</span></button>`;
    h += `<div class="pickwrap"><h2 class="pickh">Pick a pathway</h2><div class="ptiles">${tile('screen')}${tile('guitar')}</div><button class="ptile wide" data-act="sg-lib"><span class="pico big wide">${CT.homeStaff()}</span><b>Lead Sheets</b><span class="pdesc">Charts of real songs to play and practise over.</span></button></div>`;
    return `<div class="landing">${h}</div>`;
  }

  function pausedCard(act) {
    const I = CT.kit.I;
    return `<div class="card pausedc"><span class="pico sm">${I('pause', 18)}</span><div class="grow"><b>Paused</b><div class="small">${esc(act.cfg.title || 'Practice')}</div></div><button class="btn primary sm" data-act="resume-active">${I('play', 16)}Resume</button><button class="xbtn" data-act="drop-active" aria-label="Discard">${I('x', 18)}</button></div>`;
  }

  function pathToggle(path) {
    const I = CT.kit.I;
    return `<div class="ptoggle"><button class="${path === 'screen' ? 'on' : ''}" data-act="pick-path" data-v="screen" aria-label="Screen pathway">${I('phone', 18)}</button><button class="${path === 'guitar' ? 'on' : ''}" data-act="pick-path" data-v="guitar" aria-label="Guitar pathway">${I('guitar', 20)}</button><button class="${path === 'sheets' ? 'on' : ''}" data-act="sg-lib" aria-label="Lead sheets">${I('clef', 22)}</button></div>`;
  }

  function homeHTML() {
    const K = CT.kit,
      I = K.I;
    const st = A.settings,
      prog = CT.progressStore.get(),
      act = CT.activeStore.get();
    const path = A.pathway || 'screen';
    const S = CT.summarize({ log: CT.log.all(), sessions: CT.sessionsStore.all(), days: 7 });
    const q = st.quality === 'minor' ? 'minor' : 'major';
    let h = `<div class="hhead">${S.streak ? `<span class="streak">${I('flame', 16)}${S.streak}</span>` : ''}<div class="grow"></div>${pathToggle(path)}</div>`;
    if (act) h += pausedCard(act);
    const help = k => `<button class="xbtn" data-act="coach" data-k="${k}" aria-label="How it works">${I('help', 22)}</button>`;
    if (path === 'screen') {
      const su = CT.scrUnit(st.quality),
        fs = CT.screenFrontier(prog, st.quality);
      if (fs) {
        const s0 = CT.stepDef(fs.stepKey),
          done = CT.SCREEN.filter(x => CT.isMastered(prog, su, x.key)).length;
        h += `<div class="card hero"><div class="herotop">${K.ring(done / CT.SCREEN.length, 84, 7, 'var(--acc)', null, K.seqGlyph(s0.tasks, q, s0.tasks.length > 1 ? 26 : 48))}<div class="grow"><div class="caps small">Level ${done + 1} of ${CT.SCREEN.length}</div><div class="herot">${esc(s0.title)}</div><div class="pills">${K.pill('target', st.accPct + '%')}${K.pill(K.timeIcon(st.screenTime), K.timeLabel(st.screenTime))}</div></div>${help(s0.key)}</div>
          <div class="ctlrow">${K.stepper('count-step', st.promptCount, 'prompts')}${seg(
            'set',
            'quality',
            [
              ['major', 'Maj'],
              ['minor', 'min'],
              ['mix', 'Mix']
            ],
            st.quality
          )}</div>
          <button class="btn primary block" data-act="start-screen">${I('play', 18)}Start</button></div>`;
      } else
        h += `<div class="card hero"><div class="herotop"><span class="pico">${I('check', 30)}</span><div class="grow"><div class="herot">All levels passed</div><div class="small">Retake any level below.</div></div></div></div>`;
      h += `<h2>Levels</h2><div class="lvgrid">`;
      CT.SCREEN.forEach(s => {
        const t = CT.stepStatus(prog, su, s.key, st),
          isF = fs && fs.stepKey === s.key;
        const badge = t.mastered
          ? `<span class="lvb ok">${I('check', 14)}${t.best ? pct(t.best.acc) : ''}</span>`
          : isF
            ? '<span class="lvb now">Now</span>'
            : t.unlocked
              ? `<span class="lvb">${t.last ? pct(t.last.acc) : 'Open'}</span>`
              : `<span class="lvb">${I('lock', 14)}</span>`;
        h += `<button class="lvtile${isF ? ' cur' : ''}${t.unlocked ? '' : ' lock'}${s.tasks.length > 2 ? ' wide' : ''}" data-act="open-step" data-u="ALL" data-k="${s.key}" aria-label="${esc(s.title)}">${K.seqGlyph(s.tasks, q, 24)}${badge}</button>`;
      });
      h += `</div>`;
      return h + howHTML('screen');
    }
    // guitar
    const f = CT.frontier(prog, st);
    const sel = A.unitSel || (f ? f.unitId : CT.UNITS[0].id);
    h += `<div class="postrack">${CT.UNITS.map((u, i) => {
      const unl = CT.unitUnlocked(prog, i, st),
        up = CT.unitProgress(prog, u.id),
        nm = u.shapes.join('+');
      return (
        (i ? '<i class="pline"></i>' : '') +
        `<button class="pnode${u.id === sel ? ' on' : ''}${unl ? '' : ' lock'}" data-act="unit" data-u="${u.id}" aria-label="${esc(u.name)}">${K.ring(up.core, 44, 4, 'var(--acc)', null, `<span class="${nm.length > 1 ? 'two' : ''}">${nm}</span>`)}</button>`
      );
    }).join('')}</div>`;
    if (!micReady()) h += `<div class="notice">${I('micoff', 16)} ${MIC_NOTE}</div>`;
    const heroStep =
      f && f.unitId === sel
        ? f.stepKey
        : (
            CT.PLAY.find(s => {
              if (!CT.stepFits(sel, s.key)) return false;
              const t = CT.stepStatus(prog, sel, s.key, st);
              return t.unlocked && !t.mastered;
            }) || {}
          ).key;
    if (heroStep) {
      const s = CT.stepDef(heroStep),
        stt = CT.stepStatus(prog, sel, heroStep, st),
        face = K.stepFace(s, q),
        u = CT.unitById(sel);
      const pipsH = Array.from({ length: stt.need }, (_, i) => `<i class="${i < stt.recentPass ? 'p' : ''}"></i>`).join('');
      h += `<div class="card hero"><div class="herotop"><span class="heropic">${face.pic}</span><div class="grow"><div class="caps small">${esc(u.name)}</div><div class="herot">${esc(s.title)}</div><div class="pills">${K.pill('target', st.accPct + '%')}${s.kind === 'land' ? K.pill('metro', '170 ms') : K.pill('clock', ((st.speedMs + 500) / 1000).toFixed(1) + ' s')}<span class="bigpips" aria-label="Passing sessions">${pipsH}</span></div></div>${help(s.key)}</div>
        <div class="ctlrow">${K.stepper('count-step', st.promptCount, s.kind === 'land' ? 'landings' : 'prompts')}</div>
        <button class="btn primary block" data-act="start-step-now" data-u="${sel}" data-k="${s.key}">${I('play', 18)}Start</button></div>`;
    } else {
      // no open step: either the whole shape is mastered, or the shape itself is still locked
      const ui = CT.UNITS.findIndex(x => x.id === sel),
        locked = !CT.unitUnlocked(prog, ui, st);
      h += locked
        ? `<div class="card hero"><div class="herotop"><span class="pico">${I('lock', 30)}</span><div class="grow"><div class="herot">${CT.unitById(sel).name} locked</div></div></div></div>`
        : `<div class="card hero"><div class="herotop"><span class="pico">${I('check', 30)}</span><div class="grow"><div class="herot">${CT.unitById(sel).name} mastered</div><div class="small">Retake any step below.</div></div></div></div>`;
    }
    if (micReady())
      h += `<button class="micstrip" data-act="tab" data-v="settings"><i class="${st.calibrated ? 'ok' : 'warn'}"></i><span class="grow">${st.calibrated ? 'Mic calibrated' : 'Calibrate the mic in Settings'}</span>${I('mic', 18)}</button>`;
    let lastCat = '';
    CT.PLAY.filter(s => CT.stepFits(sel, s.key)).forEach(s => {
      const cat = s.cat === 'Land' ? 'land' : 'find';
      if (cat !== lastCat) {
        h +=
          (lastCat ? '</div>' : '') +
          `<h2>${cat === 'land' ? I('band', 14) + ' Land on the beat' : I('guitar', 14) + ' Find it on the guitar'}</h2><div class="stgrid">`;
        lastCat = cat;
      }
      const t = CT.stepStatus(prog, sel, s.key, st),
        face = K.stepFace(s, q),
        isCur = s.key === heroStep;
      const pp = Array.from({ length: t.need }, (_, i) => `<i class="${t.mastered || i < t.recentPass ? 'p' : ''}"></i>`).join('');
      h += `<button class="sttile${isCur ? ' cur' : ''}${t.unlocked ? '' : ' lock'}${t.mastered ? ' done' : ''}" data-act="open-step" data-u="${sel}" data-k="${s.key}" aria-label="${esc(s.title)}"><span class="stpic">${face.pic}</span><span class="stlab">${esc(face.label)}</span><span class="stpips">${t.unlocked ? pp : I('lock', 12)}</span></button>`;
    });
    h += '</div>';
    return h + howHTML('guitar');
  }

  const howHTML = path => `<h2>How it works</h2>${CT.kit.howStrip(path)}${CT.kit.legend()}`;

  // Brand lockup (mark + wordmark), inlined once in #brand by build.py.
  function brandSVG() {
    const el = document.querySelector('#brand svg');
    return el ? el.outerHTML : 'targetnote';
  }

  Object.assign(A.actions, {
    'pick-path'(d) {
      A.pathway = d.v;
      setS('pathway', d.v);
      A.tab = 'practice';
      A.free.drill = null;
      A.render();
      $('#view').scrollTop = 0;
    },
    home() {
      if (A.session) return;
      A.result = null;
      A.pathway = null;
      A.tab = 'practice';
      A.free.drill = null;
      A.closeSheet();
      A.render();
      $('#view').scrollTop = 0;
    },
    unit(d) {
      A.unitSel = d.u;
      A.render();
    },
    'open-step'(d) {
      A.showSheet({ type: 'step', u: d.u, k: d.k, count: A.settings.promptCount });
    },
    'start-screen'() {
      const fs = CT.screenFrontier(CT.progressStore.get(), A.settings.quality);
      withCoach(fs && fs.stepKey, () => startScreen(A.settings.promptCount));
    },
    'count-step'(d) {
      const i = COUNTS.indexOf(A.settings.promptCount),
        j = Math.max(0, Math.min(COUNTS.length - 1, (i < 0 ? 1 : i) + +d.dir));
      setS('promptCount', COUNTS[j]);
      A.render();
    },
    'start-step-now'(d) {
      const u = d.u,
        k = d.k;
      withCoach(k, () => startStep(u, k, A.settings.promptCount));
    },
    'resume-active'() {
      const sv = CT.activeStore.get();
      if (sv) {
        if (!A.pathway) {
          const sp = sv.cfg.segments[0].spec || CT.stepDef(sv.cfg.segments[0].stepKey) || {};
          A.pathway = sp.mode === 'screen' ? 'screen' : 'guitar';
        }
        startSession(null, sv);
      }
    },
    'drop-active'() {
      CT.activeStore.set(null);
      A.render();
    }
  });

  Object.assign(A, { micReady, MIC_NOTE, titleHTML, pathToggle, homeHTML });
})();
