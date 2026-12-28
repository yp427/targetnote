// Mic calibration (room noise, notes, backing bleed, timing) and the backing track preview.
(function () {
  const A = CT.app;
  const { $ } = CT.ui;
  const { ensureAudio, freeBpm, showSheet, renderSheet } = A;

  const GATE_MIN = 0.0008,
    GATE_MAX = 0.05;

  function gateText() {
    return 'Note gate ' + (A.settings.gate * 1000).toFixed(1) + '.';
  }

  function gateMark(id) {
    const m = $(id);
    if (m) m.style.left = CT.levelPct(A.mic.effGate()) + '%';
  }

  // Each check releases the mic when the last one running is done, so later playback leaves iOS call mode
  let calRuns = 0;

  async function calMic() {
    calRuns++;
    try {
      await A.mic.start();
    } catch (e) {
      calRuns--;
      throw e;
    }
  }

  function calDone() {
    if (--calRuns <= 0) {
      calRuns = 0;
      if (A.mic.running && !A.session) A.mic.stop();
    }
  }

  async function calNoise() {
    ensureAudio();
    const el = () => $('#cal1');
    try {
      await calMic();
      el().textContent = 'Measuring…';
      const floor = await A.mic.measureNoise(1600);
      A.settings.noiseRms = floor;
      A.settings.gate = Math.max(GATE_MIN, Math.min(GATE_MAX, floor * 3));
      if (A.settings.playRms) A.settings.gate = Math.min(A.settings.gate, A.settings.playRms * 0.3);
      A.settings.calibrated = true;
      CT.saveSettings(A.settings);
      A.mic.refreshGate();
      A.cal.noise = 'Noise floor ' + (floor * 1000).toFixed(1) + '. ' + gateText();
      el().textContent = A.cal.noise;
      gateMark('#calgate');
      calDone();
    } catch (e) {
      el().textContent = 'Microphone not available: ' + e.message;
    }
  }

  async function calNote() {
    ensureAudio();
    try {
      await calMic();
    } catch (e) {
      $('#calnote').textContent = '!';
      return;
    }
    const hits = [];
    let peak = 0;
    gateMark('#calgate');
    if ($('#cal2')) $('#cal2').textContent = 'Listening. Play single notes at your normal strength, on low and high strings.';
    const off = A.mic.onNote(n => {
      hits.push(n.rms);
      const a = $('#calnote');
      if (a) {
        a.textContent = CT.noteName(n.midi);
        $('#calcents').textContent = (n.cents > 0 ? '+' : '') + n.cents + '¢';
      }
    });
    const off2 = A.mic.onLevel(r => {
      peak = Math.max(peak, r);
      const l = $('#callvl');
      if (l) l.style.width = CT.levelPct(r) + '%';
    });
    setTimeout(() => {
      off();
      off2();
      calDone();
      const st = A.settings;
      let msg;
      if (hits.length >= 2) {
        hits.sort((a, b) => a - b);
        const play = hits[Math.floor(hits.length / 2)];
        st.playRms = play;
        // gate sits well under your playing level and above the room
        const want = Math.max((st.noiseRms || 0) * 2, Math.min(st.gate, play * 0.25));
        st.gate = Math.max(GATE_MIN, Math.min(want, GATE_MAX, play * 0.4));
        st.calibrated = true;
        CT.saveSettings(st);
        A.mic.refreshGate();
        msg = 'Heard ' + hits.length + ' notes. Playing level ' + (play * 1000).toFixed(0) + '. ' + gateText();
      } else if (peak > 0) {
        // sound reached the mic but no notes registered: drop the gate under what was heard
        st.playRms = peak;
        st.gate = Math.max(GATE_MIN, Math.min(st.gate, peak * 0.2));
        CT.saveSettings(st);
        A.mic.refreshGate();
        msg = hits.length
          ? 'Only one note heard. Gate lowered to ' + (st.gate * 1000).toFixed(1) + '. Run this again.'
          : 'No notes heard. Gate lowered to ' +
            (st.gate * 1000).toFixed(1) +
            '. Move the phone closer to the sound hole and run this again.';
      } else msg = 'The mic sent no sound. Check Safari microphone permission.';
      A.cal.note = msg;
      if ($('#cal2')) $('#cal2').textContent = msg;
      gateMark('#calgate');
    }, 10000);
  }

  async function calBleed() {
    ensureAudio();
    const el = $('#cal3');
    try {
      await calMic();
    } catch (e) {
      el.textContent = 'Microphone not available';
      return;
    }
    el.textContent = 'Playing… stay quiet.';
    const st = A.settings,
      band = A.band;
    band.open({
      style: st.style,
      levels: st.levels,
      brightness: st.brightness,
      reverb: st.reverb,
      vinyl: st.vinyl,
      keysGain: st.keysWithMic === 'quiet' ? 0.4 : st.keysWithMic === 'off' ? 0 : 1,
      variety: 1
    });
    const loop = CT.buildLoop({ rung: 1, quality: 'major', key: 2, richness: 1, variety: 1, loopBars: 2, sess: {} }),
      spb = 60 / CT.tempoFor(st.style, 1, 2, 0);
    let t = A.ctx.currentTime + 0.2;
    for (let b = 0; b < 2; b++) {
      band.scheduleBar({
        t0: t,
        spb,
        chord: loop.chords[0],
        next: loop.chords[0],
        barIn: b,
        chordBarsLeft: 2 - b,
        swing: CT.swingFor(st.style),
        sustain: b === 0,
        walking: true
      });
      t += 4 * spb;
    }
    let mx = 0;
    const tStart = A.ctx.currentTime + 0.6;
    const off = A.mic.onLevel(r => {
      if (A.ctx.currentTime > tStart) mx = Math.max(mx, r);
    });
    setTimeout(() => {
      off();
      band.close();
      calDone();
      A.settings.bleedRms = mx;
      CT.saveSettings(A.settings);
      A.cal.bleed =
        mx > 0.03
          ? 'The mic hears the backing clearly (' + (mx * 1000).toFixed(0) + '). Headphones are strongly advised.'
          : 'Little bleed detected (' + (mx * 1000).toFixed(0) + '). Good to go.';
      if ($('#cal3')) $('#cal3').textContent = A.cal.bleed;
    }, 4200);
  }

  async function calTiming() {
    ensureAudio();
    const el = $('#cal4');
    try {
      await calMic();
    } catch (e) {
      el.textContent = 'Microphone not available';
      return;
    }
    const spb = 60 / 72,
      t0 = A.ctx.currentTime + 1.2,
      clicks = [];
    const notes = [];
    A.settings.micOffsetMs = 0;
    const off = A.mic.onNote(n => notes.push(n.t));
    for (let i = 0; i < 12; i++) {
      const t = t0 + i * spb;
      const o = A.ctx.createOscillator(),
        g = A.ctx.createGain();
      o.frequency.value = i % 4 === 0 ? 1500 : 1000;
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(0.35, t + 0.002);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.05);
      o.connect(g);
      g.connect(A.ctx.destination);
      o.start(t);
      o.stop(t + 0.07);
      clicks.push(t);
    }
    el.textContent = 'Click, click… play a note on each one.';
    setTimeout(
      () => {
        off();
        calDone();
        const diffs = [];
        // a delayed mic makes notes read late, never early, so allow more room after the click than before it
        notes.forEach(n => {
          const c = clicks.slice(4).find(c => n - c > -0.25 * spb && n - c <= 0.7 * spb);
          if (c != null) diffs.push((n - c) * 1000);
        });
        if (diffs.length < 4) {
          el.textContent = 'Not enough notes heard. Try again, a little louder.';
          return;
        }
        diffs.sort((a, b) => a - b);
        const med = diffs[Math.floor(diffs.length / 2)];
        A.settings.micOffsetMs = Math.round(Math.max(-150, Math.min(500, med)));
        CT.saveSettings(A.settings);
        A.cal.timing =
          'You average ' +
          Math.round(med) +
          ' ms ' +
          (med >= 0 ? 'behind' : 'ahead of') +
          ' the click. Offset set to ' +
          A.settings.micOffsetMs +
          ' ms.';
        el.textContent = A.cal.timing;
      },
      (1.2 + 12 * spb + 0.8) * 1000
    );
  }

  function demoBand() {
    if (A.demo) {
      ensureAudio();
      clearInterval(A.demo.timer);
      A.band.close();
      A.demo = null;
      return;
    }
    ensureAudio(true);
    const st = A.settings;
    A.band.open({
      style: st.style,
      levels: st.levels,
      brightness: st.brightness,
      reverb: st.reverb,
      vinyl: st.vinyl,
      keysGain: 1,
      variety: 2
    });
    const sess = {},
      tempo = A.sheet && A.sheet.type === 'style' && A.sheet.where === 'free' ? freeBpm() : CT.tempoFor(st.style, 3, 2, st.tempoAdj),
      spb = 60 / tempo;
    let t = A.ctx.currentTime + 0.2,
      loop = null,
      bi = 0;
    const tick = () => {
      while (t < A.ctx.currentTime + 0.5) {
        if (!loop || bi >= loop.bars) {
          loop = CT.buildLoop({ rung: 3, quality: 'major', key: Math.floor(Math.random() * 12), richness: st.richness, variety: 2, sess });
          bi = 0;
          loop.chords.forEach((c, i) => {
            c.startBar = loop.chords.slice(0, i).reduce((a, x) => a + x.bars, 0);
          });
        }
        let ci = 0;
        loop.chords.forEach((c, i) => {
          if (bi >= c.startBar) ci = i;
        });
        const c = loop.chords[ci];
        const M = CT.styleUI.meterOf(A.sheet).M; // read every bar, so a new time signature is heard from the next bar
        A.band.loopBar({
          t0: t,
          spb,
          meter: M,
          chord: c,
          next:
            bi + 1 >= loop.bars ? loop.chords[0] : loop.chords[ci + 1] && bi + 1 >= loop.chords[ci + 1].startBar ? loop.chords[ci + 1] : c,
          swing: CT.swingFor(st.style),
          walking: Math.random() < 0.6
        });
        t += M.beats * spb;
        bi++;
      }
    };
    const demo = (A.demo = { timer: setInterval(tick, 50) });
    tick();
    setTimeout(() => {
      if (A.demo === demo) {
        demoBand();
        if (A.sheet && A.sheet.type === 'style') renderSheet();
      }
    }, 24000);
  }

  Object.assign(A.actions, {
    calibrate() {
      A.cal = {};
      showSheet({ type: 'cal' });
    },
    'cal-noise'() {
      calNoise();
    },
    'cal-note'() {
      calNote();
    },
    'cal-bleed'() {
      calBleed();
    },
    'cal-timing'() {
      calTiming();
    },
    'demo-band'() {
      demoBand();
    }
  });

  Object.assign(A, { demoBand });
})();
