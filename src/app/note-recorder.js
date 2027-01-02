// Note test (Calibrate microphone): asks for six named notes, records exactly what the mic hears while the app
// names them, once with the saved mic setting and once with call mode flipped, and shares it all as one WAV file.
// The file ends in a 'tnfo' chunk: JSON with the settings, what was asked and what the app heard, so a take can be
// run through the note finder again.
(function () {
  const A = window.A,
    NOTES = ['C', 'D♭', 'E♭', 'F', 'G', 'A'],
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
        `<div class="sub">Unplug headphones and speakers. Play each note once, when asked. There are six, twice over.</div>
      <button class="btn primary block" data-act="nr-start" ${T.busy ? 'disabled' : ''}>Start</button>` +
        close
      );
    return (
      head +
      `<div class="sub">Round ${T.take + 1} of 2, note ${T.note + 1} of ${NOTES.length}</div>
      <div style="font-size:64px;font-weight:800;text-align:center">Play ${NOTES[T.note]}</div>` +
      close
    );
  }
  // Every sample the mic delivers, in order, until stop() hands them back
  function capture(mic) {
    const ctx = mic.ctx,
      node = ctx.createScriptProcessor(4096, 1, 1),
      mute = ctx.createGain(),
      parts = [],
      src = mic.src;
    mute.gain.value = 0;
    node.onaudioprocess = e => parts.push(e.inputBuffer.getChannelData(0).slice());
    src.connect(node);
    node.connect(mute);
    mute.connect(ctx.destination);
    return () => {
      node.onaudioprocess = null;
      try {
        src.disconnect(node);
      } catch (e) {}
      node.disconnect();
      mute.disconnect();
      return parts;
    };
  }
  async function take(run, route) {
    const st = A.settings,
      saved = st.micRoute;
    st.micRoute = route;
    try {
      await A.mic.start();
    } finally {
      st.micRoute = saved;
    }
    await pause(700); // the route settles
    if (T !== run) return null;
    const ctx = A.ctx,
      t0 = ctx.currentTime,
      stop = capture(A.mic),
      track = A.mic.stream.getAudioTracks()[0],
      info = {
        asked: route,
        route: A.mic.route,
        outside: A.mic.outside,
        track: track.getSettings ? track.getSettings() : {},
        gate: A.mic.effGate(),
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
    for (let i = 0; i < NOTES.length && T === run; i++) {
      run.note = i;
      info.prompts.push({ note: NOTES[i], at: now() });
      draw();
      await pause(EACH);
    }
    const parts = stop();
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
    head.setUint16(22, 1, true);
    head.setUint32(24, rate, true);
    head.setUint32(28, rate * 4, true);
    head.setUint16(32, 4, true);
    head.setUint16(34, 32, true);
    word(head, 36, 'data');
    head.setUint32(40, n * 4, true);
    word(tail, 0, 'tnfo');
    tail.setUint32(4, text.length, true);
    return new File([head, ...parts, tail, text, pad], 'targetnote-mic-test.wav', { type: 'audio/wav' });
  }
  async function start() {
    const run = T;
    run.busy = true;
    draw();
    const parts = [],
      takes = [];
    try {
      A.ensureAudio();
      const first = A.settings.micRoute || 'raw';
      for (const route of [first, first === 'raw' ? 'voice' : 'raw']) {
        run.take = takes.length;
        const got = await take(run, route);
        if (!got || T !== run) return;
        got.info.start = parts.reduce((a, p) => a + p.length, 0);
        parts.push(...got.parts);
        takes.push(got.info);
      }
      run.file = wav(parts, A.ctx.sampleRate, {
        ua: navigator.userAgent,
        rate: A.ctx.sampleRate,
        settings: (({ gate, noiseRms, playRms, micSens, micOffsetMs, micRoute }) => ({
          gate,
          noiseRms,
          playRms,
          micSens,
          micOffsetMs,
          micRoute
        }))(A.settings),
        takes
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
    T = null;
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
