// Open practice. Its internal name is still "free", so saved sessions and exports keep working.
(function () {
  const A = CT.app;
  const { esc } = CT.ui;
  const { parseV, chip, seg, COUNTS, micReady, MIC_NOTE, startSession } = A;

  const screenDrill = d => d === 'find' || d === 'name' || d === 'build';

  const DRILLS = [
    ['find', 'Find tasks', 'screen', 'Tap the asked chord tones on the diagram. Pick which task below.'],
    ['name', 'Name the note', 'screen', 'One fret is marked with a ?. Tap Root, 3rd or 5th to say which chord tone it is.'],
    ['build', 'Rebuild the chord', 'screen', 'Tap every root, 3rd and 5th in the shape, in any order.'],
    ['call', 'Call and response', 'guitar', 'The screen names a chord tone. Play it on the guitar inside the shown shape.'],
    [
      'sweep',
      'Sweeps',
      'guitar',
      'Play every note of one degree in the shape, exact octaves, one direction per prompt: low to high, then high to low, then mixed.'
    ],
    ['land', 'Land on the beat', 'guitar', 'A backing band plays. Play the target chord tone so it sounds on beat 1 of the chord.']
  ];

  // the lead sheet picked as the Open landing backing, if any
  const freeSong = () => (A.free.drill === 'land' && A.free.rung === 'song' ? A.free.song : null);

  function freeHTML() {
    const f = A.free,
      st = A.settings,
      path = A.pathway || 'screen';
    const list = DRILLS.filter(d => d[2] === path);
    if (!f.drill || !list.some(d => d[0] === f.drill)) f.drill = list[0][0];
    const multi = ['call', 'sweep'].indexOf(f.drill) >= 0;
    // Sweeps take single shapes only: a blended pair falls back to its first shape.
    if (f.drill === 'sweep' && f.unit !== 'ALL' && !CT.singleShape(f.unit)) f.unit = CT.unitById(f.unit).shapes[0];
    const units = f.drill === 'sweep' ? CT.UNITS.filter(u => u.shapes.length === 1) : CT.UNITS;
    const scr = screenDrill(f.drill),
      eu = f.unit;
    let h = `<h1>Open practice</h1><div class="sub">Pick any drill, position and settings. Results are logged but don't unlock levels.</div>`;
    h += `<h2>Drill</h2><div class="card" style="padding:4px 12px">${list.map(d => `<button class="step" data-act="free-set" data-k="drill" data-v="${d[0]}"><div class="dot${f.drill === d[0] ? ' m' : ''}">${f.drill === d[0] ? '✓' : ''}</div><div class="grow"><div style="font-weight:600">${d[1]}</div><div class="small">${d[3]}</div></div></button>`).join('')}</div>`;
    if (f.drill === 'find')
      h += `<h2>Task</h2><div class="chips">${CT.SCREEN.map(t => chip('free-task', `data-v="${t.key}"`, esc(t.title), f.task === t.key)).join('')}</div>`;
    h += `<h2>Position</h2><div class="chips">${units
      .concat([{ id: 'ALL', name: 'Mixed' }])
      .map(u => chip('free-set', `data-k="unit" data-v="${u.id}"`, u.name, eu === u.id))
      .join('')}</div>`;
    h += `<div class="field"><label>Chord quality</label>${seg(
      'free-set',
      'quality',
      [
        ['major', 'Major'],
        ['minor', 'Minor'],
        ['mix', 'Mix']
      ],
      f.quality
    )}</div>`;
    if (multi)
      h += `<div class="field"><label>Degrees to ask for</label><div class="chips">${['R', '3', '5', '7'].map(d => chip('free-deg', `data-v="${d}"`, `<span class="dg-${d}">${(d === '3' || d === '7') && f.quality === 'minor' ? '♭' + d : d}</span>`, f.degs.indexOf(d) >= 0, d === '7' ? ' extra' : '')).join('')}</div></div>`;
    if (f.drill === 'land') {
      const songs = CT.songs ? CT.songs.all().sort((a, b) => a.title.localeCompare(b.title)) : [];
      h += `<h2>Backing track</h2><div class="field"><label>Loop</label><div class="chips">${[1, 2, 3, 4].map(r => chip('free-set', `data-k="rung" data-v="${r}"`, CT.RUNG_NAME[r], f.rung === r)).join('')}${chip('free-set', 'data-k="rung" data-v="song"', 'Song', f.rung === 'song')}</div></div>`;
      if (f.rung === 'song') {
        if (!songs.some(x => x.id === f.song))
          f.song = songs.length ? (CT.songs.sortSongs(CT.songs.visibleSongs(), 'title')[0] || songs[0]).id : null;
        h += songs.length
          ? `<div class="field"><label>Song</label>${CT.songPick.field(f.song)}</div><div class="field"><label>Times through</label>${CT.reps.html('free', f.songReps || CT.reps.DEF, !!f.songLoop, true)}</div>`
          : `<div class="notice">No songs yet. Add charts in Lead sheets on the title screen.</div><button class="btn block" data-act="sg-lib">Open Lead sheets</button>`;
      }
      h += `<div class="field"><label>Targets</label>${seg(
        'free-set',
        'plan',
        [
          ['fixed', 'One degree'],
          ['announced', 'Shown ahead'],
          ['live', 'Called live']
        ],
        f.plan
      )}</div>`;
      if (f.plan === 'fixed')
        h += `<div class="field"><label>Degree</label><div class="chips">${['R', '3', '5'].map(d => chip('free-set', `data-k="deg" data-v="${d}"`, `<span class="dg-${d}">${d}</span>`, f.deg === d)).join('')}</div></div>`;
      h += `<div class="field"><label>Style</label><div class="chips">${Object.values(CT.STYLES)
        .map(s => chip('set', `data-k="style" data-v="${s.id}"`, s.name, st.style === s.id))
        .join('')}</div></div>`;
      h += `<div class="field"><label>Band</label>${CT.styleUI.summary(st.style, freeBpm(), freeSong())}</div>`;
      h += `<div class="field"><label>Where to land</label>${seg(
        'set',
        'timing',
        [
          ['beat', 'On beat 1'],
          ['anticip', 'Just before'],
          ['either', 'Either']
        ],
        st.timing
      )}</div>`;
      if (f.rung === 'song')
        h += `<div class="field"><label>Land on</label>${seg(
          'free-set',
          'songLand',
          [
            ['bar', 'Every bar'],
            ['bar2', 'Every other bar']
          ],
          f.songLand === 'bar2' ? 'bar2' : 'bar'
        )}</div><div class="field"><label>Position</label>${seg(
          'free-set',
          'songFollow',
          [
            [0, 'Stay in the key'],
            [1, 'Move with each chord']
          ],
          f.songFollow ? 1 : 0
        )}</div>`;
      if (f.rung === 1)
        h += `<div class="field"><label>Loop length</label>${seg(
          'set',
          'loopBars',
          [
            [2, '2 bars'],
            [4, '4 bars'],
            [8, '8 bars']
          ],
          st.loopBars
        )}</div>`;
      if (f.rung === 4)
        h += `<div class="field"><label>Bars per chord</label>${seg(
          'set',
          'barsEach',
          [
            [1, '1 bar'],
            [2, '2 bars']
          ],
          st.barsEach
        )}</div>`;
    }
    const songMode = f.drill === 'land' && f.rung === 'song';
    if (!songMode)
      h += `<h2>Session</h2><div class="field"><label>${f.drill === 'land' ? 'Landings' : 'Prompts'}</label>${seg(
        'free-set',
        'count',
        COUNTS.map(c => [c, String(c)]),
        f.count
      )}</div>`;
    if (!scr) {
      if (!micReady()) h += `<div class="notice">${MIC_NOTE}</div>`;
    }
    h += `<div class="sep"></div><button class="btn primary block" data-act="free-start"${songMode && !f.song ? ' disabled' : ''}>${songMode ? 'Start song' : `Start ${f.count} ${f.drill === 'land' ? 'landings' : 'prompts'}`}</button><div class="sep"></div>`;
    return h;
  }

  function freeDefaultBpm(style) {
    const f = A.free,
      st = A.settings,
      unit = f.unit === 'ALL' ? 'C' : f.unit;
    return CT.tempoFor(style || st.style, f.rung, CT.tierOf(CT.progressStore.tiers(), unit, f.rung), st.tempoAdj);
  }

  // Free landing tempo: the style's saved tempo, or the level default
  const freeBpm = style => CT.styleOpts(style || A.settings.style).bpm || freeDefaultBpm(style);

  function freeCfg() {
    const f = A.free,
      st = A.settings;
    const specs = {
      find: { kind: 'task', mode: 'screen', tasks: (CT.stepDef(f.task) || CT.stepDef('t3')).tasks, key: f.task },
      call: { kind: 'degree', mode: 'play' },
      name: { kind: 'name', mode: 'screen' },
      build: { kind: 'build', mode: 'screen' },
      sweep: { kind: 'sweep', mode: 'play' },
      land: { kind: 'land', mode: 'play', rung: f.rung, plan: f.plan, deg: f.deg }
    };
    const drill = f.drill || 'find';
    const spec = Object.assign({ degs: f.degs.length ? f.degs.slice() : ['3'] }, specs[drill]);
    if (drill === 'name' || drill === 'build') spec.degs = ['R', '3', '5'];
    const title =
      (drill === 'find' ? (CT.stepDef(f.task) || CT.stepDef('t3')).title : DRILLS.find(d => d[0] === drill)[1]) +
      (drill === 'land' ? ' · ' + CT.RUNG_NAME[f.rung] : '');
    const scr = screenDrill(drill),
      unitId = f.unit;
    return {
      kind: 'free',
      title,
      quality: f.quality,
      style: st.style,
      input: scr ? 'self' : 'mic',
      gated: false,
      tempo: drill === 'land' ? freeBpm() : undefined,
      segments: [{ unitId, stepKey: null, spec, count: f.count || 20, title }]
    };
  }

  function startOpenMode() {
    const unit = A.free.unit;
    const u = CT.unitById(unit);
    if (u.shapes.length !== 1) {
      alert('Open-position practice uses single shapes. Pick C, A, G, E or D in Open practice first.');
      return;
    }
    const cfg = {
      kind: 'free',
      title: 'Open position · ' + u.name,
      quality: A.settings.quality === 'mix' ? 'major' : A.settings.quality,
      style: A.settings.style,
      input: 'self',
      gated: false,
      open: true,
      segments: [
        {
          unitId: unit,
          stepKey: null,
          spec: { kind: 'degree', mode: 'screen', degs: ['R', '3', '5'] },
          count: A.settings.promptCount,
          title: 'Open shape · ' + u.name
        }
      ]
    };
    startSession(cfg);
  }

  Object.assign(A.actions, {
    'free-task'(d) {
      A.free.task = d.v;
      A.render();
    },
    'open-in-free'(d) {
      A.sheet = null;
      A.renderSheet();
      const s = CT.stepDef(d.k);
      A.free.unit = d.u;
      A.free.drill =
        s.kind === 'task'
          ? 'find'
          : s.kind === 'land'
            ? 'land'
            : s.kind === 'degree'
              ? s.mode === 'screen'
                ? 'find'
                : 'call'
              : s.kind === 'name'
                ? 'name'
                : s.kind === 'build'
                  ? 'build'
                  : 'sweep';
      if (s.degs) A.free.degs = s.degs.slice();
      if (s.kind === 'task') {
        A.free.task = s.key;
      }
      if (s.kind === 'land') {
        A.free.rung = s.rung;
        A.free.plan = s.plan;
        A.free.deg = s.deg || '3';
      }
      A.tab = 'free';
      A.render();
    },
    'free-set'(d) {
      A.free[d.k] = parseV(d.v);
      A.render();
    },
    'free-reps-step'(d) {
      A.free.songReps = CT.reps.clamp((A.free.songReps || CT.reps.DEF) + +d.v);
      A.render();
    },
    'free-reps-reset'() {
      A.free.songReps = CT.reps.DEF;
      A.free.songLoop = false;
      A.render();
    },
    'free-loop'() {
      A.free.songLoop = !A.free.songLoop;
      A.render();
    },
    'free-deg'(d) {
      const i = A.free.degs.indexOf(d.v);
      if (i >= 0) {
        if (A.free.degs.length > 1) A.free.degs.splice(i, 1);
      } else A.free.degs.push(d.v);
      A.render();
    },
    'free-start'() {
      const f = A.free;
      if (f.drill === 'land' && f.rung === 'song') {
        if (!f.song) return;
        CT.songUI.startFromOpen(f.song, {
          path: 'guitar',
          degs: f.plan === 'fixed' ? [f.deg] : ['R', '3', '5'],
          plan: f.plan === 'live' ? 'live' : 'announced',
          unit: f.unit,
          follow: !!f.songFollow,
          landOn: f.songLand === 'bar2' ? 'bar2' : 'bar',
          repeats: f.songReps || CT.reps.DEF,
          loop: !!f.songLoop,
          style: A.settings.style,
          tempo: CT.styleOpts(A.settings.style).bpm || CT.songUI.songView(CT.songs.get(f.song)).tempo
        });
        return;
      }
      startSession(freeCfg());
    }
  });

  Object.assign(A, { freeSong, freeHTML, freeDefaultBpm, freeBpm, freeCfg, startOpenMode });
})();
