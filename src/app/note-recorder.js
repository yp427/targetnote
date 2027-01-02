// Note test (Calibrate microphone): plays the band as a drill would, asks for named notes over it, and records what
// the mic hears next to what the app was playing, with the saved mic setting. It shares one stereo WAV (left the
// mic, right the app) ending in a 'tnfo' chunk: JSON with the settings, what was asked and what the app heard, so
// the take can be run through the note finder again.
(function () {
  const A = window.A,
    NOTES = ['C', 'D♭', 'E♭', 'F', 'G', 'A'],
    ASK = [...NOTES, ...NOTES],
    EACH = 3000; // ms to play one note
  let T = null;
  const pause = ms => new Promise(r => setTimeout(r, ms));
  function draw() {
    if (A.sheet && A.sheet.type === 'rec') A.renderSheet();
  }
  function html() {
    if (!T) return '';
    const head = `<div class="sheet"><h3>Note test</h3>`;
    const close = `<div class="sep"></div><button class="btn ghost block" data-act="close-sheet">Close</button></div>`;
    if (T.error) return head + `<div class="notice">${CT.ui.esc(T.error)}</div>` + close;
    if (T.file)
      return (
        head +
        `<div class="sub">Recorded. Send the file to Claude.</div>
      <button class="btn primary block" data-act="nr-send">Send recording</button>` +
        close
      );
    if (T.note == null)
      return (
        head +
        `<div class="sub">Unplug headphones and speakers, and set your usual volume. The band plays. Play each note once, when asked. There are twelve.</div>
      <button class="btn primary block" data-act="nr-start" ${T.busy ? 'disabled' : ''}>Start</button>` +
        close
      );
    return (
      head +
      `<div class="sub">Note ${T.note + 1} of ${ASK.length}</div>
      <div style="font-size:64px;font-weight:800;text-align:center">Play ${ASK[T.note]}</div>` +
      close
    );
  }
  // Every sample the mic delivers and the app plays, side by side, until stop() hands them back
  function capture(mic) {
    const ctx = mic.ctx,
      both = ctx.createChannelMerger(2),
      node = ctx.createScriptProcessor(4096, 2, 1),
      mute = ctx.createGain(),
      parts = [],
      src = mic.src,
      out = CT.safeOut(ctx).last;
    mute.gain.value = 0;
    node.onaudioprocess = e => {
      const a = e.inputBuffer.getChannelData(0),
        b = e.inputBuffer.getChannelData(1),
        pair = new Float32Array(a.length * 2);
      for (let i = 0; i < a.length; i++) {
        pair[2 * i] = a[i];
        pair[2 * i + 1] = b[i];
      }
      parts.push(pair);
    };
    src.connect(both, 0, 0);
    out.connect(both, 0, 1);
    both.connect(node);
    node.connect(mute);
    mute.connect(ctx.destination);
    return () => {
      node.onaudioprocess = null;
      try {
        src.disconnect(both);
        out.disconnect(both);
      } catch (e) {}
      both.disconnect();
      node.disconnect();
      mute.disconnect();
      return parts;
    };
  }
  // The band in the saved style and mix, on one chord, for as long as the test lasts
  function playBand(seconds) {
    const st = A.settings,
      ctx = A.ctx,
      band = A.band,
      style = st.style,
      meter = CT.meterFor(null, null, style),
      spb = 60 / CT.tempoFor(style, 1, 2, st.tempoAdj),
      chord = CT.buildLoop({ rung: 1, quality: 'major', key: 3, richness: 1, variety: 1, loopBars: 2, sess: {} }).chords[0];
    band.open({
      style,
      levels: st.levels,
      brightness: st.brightness,
      reverb: st.reverb,
      vinyl: st.vinyl,
      keysGain: st.keysWithMic === 'quiet' ? 0.4 : st.keysWithMic === 'off' ? 0 : 1,
      variety: 1
    });
    for (let t = ctx.currentTime + 0.2; t < ctx.currentTime + seconds; t += meter.beats * spb)
      band.loopBar({ t0: t, spb, meter, chord, next: chord, swing: CT.swingFor(style), walking: true });
  }
  async function take(run) {
    const st = A.settings;
    await A.mic.start();
    A.mic.setMinGate(CT.bleedGate(st));
    await pause(700); // the route settles
    if (T !== run) return null;
    const ctx = A.ctx,
      track = A.mic.stream.getAudioTracks()[0],
      stop = capture(A.mic),
      t0 = ctx.currentTime,
      info = {
        route: A.mic.route,
        outside: A.mic.outside,
        track: track.getSettings ? track.getSettings() : {},
        gate: A.mic.effGate(),
        style: st.style,
        prompts: [],
        heard: []
      };
    const now = () => +(ctx.currentTime - t0).toFixed(3);
    A.mic.onNote(n =>
      info.heard.push({
        midi: n.midi,
        cents: n.cents,
        at: +(n.t + (st.micOffsetMs || 0) / 1000 - t0).toFixed(3),
        rms: +n.rms.toFixed(5)
      })
    );
    playBand((ASK.length * EACH) / 1000 + 1);
    await pause(1000); // the band first, alone
    for (let i = 0; i < ASK.length && T === run; i++) {
      run.note = i;
      info.prompts.push({ note: ASK[i], at: now() });
      draw();
      await pause(EACH);
    }
    const parts = stop();
    A.band.close();
    A.mic.stop();
    return { info, parts };
  }
  function wav(parts, rate, info) {
    const n = parts.reduce((a, p) => a + p.length, 0),
      text = new TextEncoder().encode(JSON.stringify(info)),
      size = text.length + (text.length % 2),
      head = new DataView(new ArrayBuffer(44)),
      tail = new DataView(new ArrayBuffer(8)),
      pad = new Uint8Array(size - text.length),
      word = (v, o, s) => [...s].forEach((c, i) => v.setUint8(o + i, c.charCodeAt(0)));
    word(head, 0, 'RIFF');
    head.setUint32(4, 36 + n * 4 + 8 + size, true);
    word(head, 8, 'WAVEfmt ');
    head.setUint32(16, 16, true);
    head.setUint16(20, 3, true); // 32-bit float: the samples exactly as the app got them
    head.setUint16(22, 2, true);
    head.setUint32(24, rate, true);
    head.setUint32(28, rate * 8, true);
    head.setUint16(32, 8, true);
    head.setUint16(34, 32, true);
    word(head, 36, 'data');
    head.setUint32(40, n * 4, true);
    word(tail, 0, 'tnfo');
    tail.setUint32(4, text.length, true);
    return new File([head, ...parts, tail, text, pad], 'targetnote-band-test.wav', { type: 'audio/wav' });
  }
  async function start() {
    const run = T;
    run.busy = true;
    draw();
    try {
      A.ensureAudio();
      const got = await take(run);
      if (!got || T !== run) return;
      run.file = wav(got.parts, A.ctx.sampleRate, {
        ua: navigator.userAgent,
        rate: A.ctx.sampleRate,
        settings: (({ gate, noiseRms, playRms, bleedRms, micSens, micOffsetMs, micRoute, keysWithMic, levels }) => ({
          gate,
          noiseRms,
          playRms,
          bleedRms,
          micSens,
          micOffsetMs,
          micRoute,
          keysWithMic,
          levels
        }))(A.settings),
        takes: [got.info]
      });
    } catch (e) {
      run.error = 'The mic did not start: ' + e.message;
      if (A.mic.running) A.mic.stop();
    }
    draw();
  }
  async function send() {
    const file = T.file;
    if (navigator.canShare && navigator.canShare({ files: [file] })) {
      try {
        await navigator.share({ files: [file] });
        return;
      } catch (e) {
        if (e.name === 'AbortError') return;
      }
    }
    const a = document.createElement('a');
    a.href = URL.createObjectURL(file);
    a.download = file.name;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  }
  function leave() {
    if (!T) return;
    const playing = T.busy && !T.file;
    T = null;
    if (playing && A.band) A.band.close();
    if (A.mic && A.mic.running) A.mic.stop();
  }
  document.addEventListener('click', e => {
    const b = e.target.closest && e.target.closest('[data-act]'),
      act = b && b.dataset.act;
    if (act === 'nr-open') {
      A.ensureAudio();
      if (A.mic.running) A.mic.stop();
      T = {};
      A.showSheet({ type: 'rec' });
    } else if (T && !T.busy && act === 'nr-start') start();
    else if (T && T.file && act === 'nr-send') send();
    else if (T)
      setTimeout(() => {
        if (!A.sheet || A.sheet.type !== 'rec') leave();
      }, 0);
  });
  CT.noteTest = { html };
})();
