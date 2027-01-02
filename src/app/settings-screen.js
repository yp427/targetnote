// The Settings page, and exporting, importing and erasing data.
(function () {
  const A = CT.app;
  const { $ } = CT.ui;
  const { parseV, setS, applyTheme, getS, chip, seg, sw, range, RANGEFMT, COUNTS, micReady, MIC_NOTE, pathToggle, startOpenMode } = A;

  // Settings groups that can go back to their defaults with the revert button by their heading.
  // Mic calibration, the pathway, data and the per-style band options (which have their own restore) are left out.
  const SET_GROUPS = {
    appearance: ['look', 'theme'],
    instrument: ['instrument', 'electricLimit'],
    listening: ['micSens', 'micOffsetMs', 'keysWithMic', 'strictOctave'],
    practice: ['quality', 'promptCount', 'keyOrder', 'showRoots', 'shapeDiagram', 'fretSound', 'countIn', 'metronomeCall', 'wakeLock'],
    screen: ['screenTime'],
    mastery: ['accPct', 'speedMs', 'sessionsNeeded', 'minKeys'],
    landings: ['timing', 'loopBars', 'barsEach'],
    backing: ['style', 'tempoAdj', 'levels', 'brightness', 'reverb', 'richness', 'variety', 'vinyl'],
    display: ['board'],
    advanced: ['unlockAll']
  };

  const groupChanged = g => SET_GROUPS[g].some(k => JSON.stringify(A.settings[k]) !== JSON.stringify(CT.DEFAULTS[k]));

  // a group's heading, with its revert button when a setting in it was changed
  const groupHead = (title, g) =>
    `<h2 class="shead" data-g="${g}" data-title="${title}">${title}${groupChanged(g) ? `<button class="revert" data-act="revert" data-g="${g}" aria-label="Restore ${title} defaults" title="Restore defaults"><svg viewBox="0 0 24 24"><path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"/><path d="M3 3v5h5"/></svg></button>` : ''}</h2>`;

  function revertGroup(g) {
    for (const k of SET_GROUPS[g] || []) A.settings[k] = JSON.parse(JSON.stringify(CT.DEFAULTS[k]));
    CT.saveSettings(A.settings);
    if (g === 'appearance') applyTheme();
    if (g === 'listening' && A.mic) A.mic.refreshGate();
  }

  function settingsHTML() {
    const st = A.settings;
    let h = `<div class="hhead"><h1>Settings</h1><div class="grow"></div>${pathToggle(A.pathway || 'screen')}</div><div class="sub">${CT.store.ok() ? 'Saved on this device' : 'Storage is blocked here. Export your data to keep it.'}</div>`;
    h += `${groupHead('Appearance', 'appearance')}<div class="card"><div class="field" style="margin:0"><label>Look</label>${seg(
      'set',
      'look',
      [
        ['bold', 'Bold'],
        ['simple', 'Simple']
      ],
      st.look
    )}</div><div class="field themefield"><label>Theme</label>${seg(
      'set',
      'theme',
      [
        ['dark', 'Dark'],
        ['light', 'Light'],
        ['auto', 'Auto']
      ],
      st.theme
    )}</div></div>`;
    h += `${groupHead('Your instrument', 'instrument')}<div class="card"><div class="field" style="margin-top:0"><label>Guitar</label>${seg(
      'set',
      'instrument',
      [
        ['acoustic', 'Acoustic'],
        ['electric', 'Electric']
      ],
      st.instrument
    )}</div><div class="small">Acoustic keeps every position at or below fret ${st.acousticLimit}. Electric goes up to fret ${st.electricLimit}. Positions that touch open strings are left out.</div>${range('electricLimit', 'Electric highest fret', 12, 22, 1)}</div>`;
    h += `${groupHead('Listening', 'listening')}<div class="card">${micReady() ? '' : `<div class="notice">${MIC_NOTE}</div>`}
      <button class="btn block" data-act="calibrate">Calibrate microphone</button><div class="small" style="margin-top:8px">${st.calibrated ? 'Calibrated. Use headphones for the backing track so the mic hears only your guitar.' : 'Run the calibration once, with the guitar plugged in or the phone near the guitar.'}</div>
      <div class="field"><label>Mic sensitivity</label>${seg(
        'set',
        'micSens',
        [
          ['low', 'Low'],
          ['normal', 'Normal'],
          ['high', 'High'],
          ['max', 'Max']
        ],
        st.micSens
      )}</div><div class="small">Raise it if soft notes are missed. Lower it if the mic picks up notes you did not play.</div>
      ${range('micOffsetMs', 'Timing offset', -150, 500, 5, RANGEFMT.micOffsetMs)}
      <div class="field"><label>Backing keys while the mic is on</label>${seg(
        'set',
        'keysWithMic',
        [
          ['on', 'Full'],
          ['quiet', 'Quiet'],
          ['off', 'Muted']
        ],
        st.keysWithMic
      )}</div>
      ${sw('strictOctave', 'Strict octave', 'Landings must fall within the position pitch range. Sweeps always need exact octaves.')}</div>`;
    h += `${groupHead('Practice', 'practice')}<div class="card"><div class="field" style="margin-top:0"><label>Default chord quality</label>${seg(
      'set',
      'quality',
      [
        ['major', 'Major'],
        ['minor', 'Minor'],
        ['mix', 'Mix']
      ],
      st.quality
    )}</div>
      <div class="field"><label>Prompts per exercise</label>${seg(
        'set',
        'promptCount',
        COUNTS.map(c => [c, String(c)]),
        st.promptCount
      )}</div>
      <div class="field"><label>Key order</label>${seg(
        'set',
        'keyOrder',
        [
          ['random', 'Random'],
          ['fifths', 'Circle of 5ths'],
          ['chromatic', 'Chromatic']
        ],
        st.keyOrder
      )}</div>
      ${sw('showRoots', 'Show roots as anchors', 'Roots appear on the diagram while you hunt for 3rds and 5ths')}
      <div class="field"><label>Shape diagram</label>${seg(
        'set',
        'shapeDiagram',
        [
          ['always', 'Always'],
          ['after', 'After answer'],
          ['off', 'Off']
        ],
        st.shapeDiagram
      )}</div>
      ${sw('fretSound', 'Fret sounds', 'Tapping a fret on the diagram plays its note')}${sw('countIn', 'Count-in bar before backing tracks')}${sw('metronomeCall', 'Metronome click during guitar prompts')}${sw('wakeLock', 'Keep the screen awake in sessions')}</div>`;
    const timed = st.screenTime !== 'off';
    h += `${groupHead('Tap practice', 'screen')}<div class="card"><div class="switch" data-act="scr-timer" style="margin-top:0"><div><div>Timer</div></div><div class="tg${timed ? ' on' : ''}"></div></div>${timed ? range('screenTime', 'Extra seconds', 1, 10, 1, RANGEFMT.screenTime) : ''}</div>`;
    h += `${groupHead('Mastery', 'mastery')}<div class="card">${range('accPct', 'Accuracy needed', 70, 100, 1, RANGEFMT.accPct)}${range('speedMs', 'Response time per target', 1000, 4000, 100, RANGEFMT.speedMs)}
      <div class="field"><label>Clean sessions in a row</label>${seg(
        'set',
        'sessionsNeeded',
        [
          [1, '1'],
          [2, '2'],
          [3, '3']
        ],
        st.sessionsNeeded
      )}</div>
      <div class="field"><label>Keys per session</label>${seg(
        'set',
        'minKeys',
        [
          [1, '1'],
          [2, '2'],
          [3, '3'],
          [4, '4']
        ],
        st.minKeys
      )}</div>
      <div class="small">Tap levels pass with one set at the accuracy above. Play steps need that many passing sessions in a row, covering at least that many keys, with each note played within the response time (plus half a second for the guitar). Landings must average within 170 ms of the beat.</div></div>`;
    h += `${groupHead('Landings', 'landings')}<div class="card"><div class="field" style="margin-top:0"><label>Where to land</label>${seg(
      'set',
      'timing',
      [
        ['beat', 'On beat 1'],
        ['anticip', 'Just before'],
        ['either', 'Either']
      ],
      st.timing
    )}</div>
      <div class="small">Just before means playing the note on the swung "and" of beat 4, half a beat early, and letting it ring into the new chord.</div>
      <div class="field"><label>One-chord loop length</label>${seg(
        'set',
        'loopBars',
        [
          [2, '2 bars'],
          [4, '4 bars'],
          [8, '8 bars']
        ],
        st.loopBars
      )}</div>
      <div class="field"><label>Four-chord bars per chord</label>${seg(
        'set',
        'barsEach',
        [
          [1, '1 bar'],
          [2, '2 bars']
        ],
        st.barsEach
      )}</div></div>`;
    h += `${groupHead('Backing track', 'backing')}<div class="card"><div class="field" style="margin-top:0"><label>Style</label>${CT.styleUI.styleMenu(
      s => chip('set', `data-k="style" data-v="${s.id}"`, s.name, st.style === s.id),
      'chips'
    )}<div class="small" style="margin-top:6px">${CT.STYLES[st.style].desc}</div></div>
      <div class="field"><label>Feel and instruments</label>${CT.styleUI.summary(st.style)}</div>
      ${range('tempoAdj', 'Guided steps: tempo offset from each level', -40, 40, 1, RANGEFMT.tempoAdj)}
      ${['drums', 'bass', 'keys'].map(k => `<div class="field"><label>${k === 'keys' ? 'Comping' : k[0].toUpperCase() + k.slice(1)} level</label><input type="range" data-act="range" data-k="levels.${k}" min="0" max="1" step="0.05" value="${st.levels[k]}"></div>`).join('')}
      ${range('brightness', 'Rhodes brightness', 0, 1, 0.05, RANGEFMT.brightness)}${range('reverb', 'Reverb', 0, 1, 0.05, RANGEFMT.reverb)}
      <div class="field"><label>Chord richness</label>${seg(
        'set',
        'richness',
        [
          [0, 'Sevenths'],
          [1, 'Extended'],
          [2, 'Rich']
        ],
        st.richness
      )}</div>
      <div class="field"><label>Variety</label>${seg(
        'set',
        'variety',
        [
          ['auto', 'Auto'],
          [0, 'Fixed'],
          [1, 'Some'],
          [2, 'Lots']
        ],
        st.variety
      )}</div>${sw('vinyl', 'Vinyl crackle in lo-fi')}
      <button class="btn block" data-act="demo-band">Hear the backing track</button></div>`;
    h += `${groupHead('Display', 'display')}<div class="card"><div class="field" style="margin:0"><label>Fretboard orientation</label>${seg(
      'set',
      'board',
      [
        ['auto', 'Auto'],
        ['vertical', 'Vertical'],
        ['horizontal', 'Horizontal']
      ],
      st.board
    )}</div><div class="small" style="margin-top:6px">Auto follows the phone: vertical in portrait, horizontal in landscape.</div></div>`;
    h += `<h2>Data</h2><div class="card"><div class="row justify" style="flex-wrap:wrap"><button class="btn sm" data-act="export-json">Export JSON</button><button class="btn sm" data-act="export-csv">Export CSV</button><button class="btn sm" data-act="import">Import</button><button class="btn sm bad" data-act="wipe">Erase all</button></div><div class="small" style="margin-top:8px">${CT.log.all().length} attempts logged. The export can be pasted to Claude for a deeper read of your progress.</div></div>`;
    h += `${groupHead('Advanced', 'advanced')}<div class="card">${sw('unlockAll', 'Unlock every step', 'Skips the mastery order')}<button class="btn block" data-act="open-mode" style="margin-top:6px">Open-position practice</button><div class="small" style="margin-top:6px">Only the five open shapes in their own keys, open strings included. Logged separately from the main program.</div></div>`;
    h += `<div class="small" style="margin:18px 4px 0">Piano: Salamander Grand Piano by Alexander Holm, CC BY 3.0, edited. Rhodes: jRhodes3d - https://github.com/sfzinstruments/jlearman.jRhodes3d, CC BY 4.0, edited. Studio drums: DRSKit by the DrumGizmo team and Jes Eiler, CC BY 4.0, edited. Strat: nyanshell.strat, © 2022 Gestalt LUR, MIT license.</div>`;
    return h;
  }

  function download(name, text, mime) {
    try {
      const b = new Blob([text], { type: mime || 'text/plain' }),
        u = URL.createObjectURL(b),
        a = document.createElement('a');
      a.href = u;
      a.download = name;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(u), 2000);
      return true;
    } catch (e) {
      return false;
    }
  }

  Object.assign(A.actions, {
    set(d) {
      const v = parseV(d.v);
      setS(d.k, v);
      if (d.k === 'theme' || d.k === 'look') applyTheme();
      if (d.k === 'micSens' && A.mic) A.mic.refreshGate();
      A.render();
    },
    revert(d) {
      revertGroup(d.g);
      A.render();
    },
    'scr-timer'() {
      setS('screenTime', A.settings.screenTime === 'off' ? 1 : 'off');
      A.render();
    },
    toggle(d) {
      setS(d.k, !getS(d.k));
      if (A.sheet) A.renderSheet();
      A.render();
    },
    'export-json'() {
      const t = CT.exportAll(),
        saved = download('targetnote-export.json', t, 'application/json');
      A.showSheet({
        type: 'text',
        title: 'Export',
        sub: saved ? 'Saved as a file. The text is here too, if you want to copy it.' : 'Copy this and keep it somewhere safe.',
        text: t,
        readonly: true,
        filename: 'targetnote-export.json'
      });
    },
    'export-csv'() {
      const t = CT.exportCSV();
      A.showSheet({
        type: 'text',
        title: 'CSV export',
        sub: 'One row per attempt.',
        text: t,
        readonly: true,
        filename: 'targetnote-log.csv'
      });
    },
    import() {
      A.showSheet({
        type: 'text',
        title: 'Import',
        sub: 'Paste a targetnote JSON export. It replaces what is here.',
        text: '',
        import: true
      });
    },
    'do-import'() {
      try {
        CT.importAll($('#txt').value);
        A.settings = CT.settings();
        applyTheme();
        A.sheet = null;
        A.renderSheet();
        A.render();
      } catch (err) {
        alert('Could not import: ' + err.message);
      }
    },
    'copy-txt'() {
      const t = $('#txt');
      t.select();
      try {
        document.execCommand('copy');
      } catch (er) {}
      if (navigator.clipboard) navigator.clipboard.writeText(t.value).catch(() => {});
    },
    'save-txt'(d) {
      download(d.name, $('#txt').value);
    },
    wipe() {
      A.showSheet({
        type: 'confirm',
        title: 'Erase everything?',
        sub: 'Log, sessions, progress and tempo levels are removed. Settings stay.',
        label: 'Erase all data',
        act: 'do-wipe'
      });
    },
    'do-wipe'() {
      CT.wipe();
      A.sheet = null;
      A.renderSheet();
      A.render();
    },
    'open-mode'() {
      A.sheet = null;
      startOpenMode();
    }
  });

  Object.assign(A, { SET_GROUPS, groupHead, settingsHTML });
})();
