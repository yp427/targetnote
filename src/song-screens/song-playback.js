// Listening to a lead sheet: play, stop, follow the chart, and tempo, key and style changes while it plays.
(function () {
  const S = CT.songs;
  const A = CT.app;
  const G = CT.songState;
  const UI = CT.songUI;
  const { $ } = CT.ui;
  const { cur, songView } = UI;

  function env() {
    return {
      ctx: A.ctx,
      band: A.band,
      mic: A.mic,
      getSettings: () => A.settings,
      onChange: runChange,
      setBand: b => {
        A.band = b;
      }
    };
  }

  function stopRun() {
    if (G.run) {
      G.run.stop();
      G.run = null;
    }
    if (G.raf) {
      cancelAnimationFrame(G.raf);
      G.raf = null;
    }
    wake(false);
  }

  async function wake(on) {
    try {
      if (on && A.settings.wakeLock && navigator.wakeLock) G.wake = await navigator.wakeLock.request('screen');
      else if (!on && G.wake) {
        await G.wake.release();
        G.wake = null;
      }
    } catch (e) {}
  }

  function listen(song, fromBar) {
    stopRun();
    A.ensureAudio(true);
    const v = songView(song);
    const run = (G.run = new CT.SongRun(
      song,
      { mode: 'listen', tempo: v.tempo, style: v.style, meter: v.meter, repeats: v.reps, loop: v.loop, transpose: v.tr, flats: v.flats },
      env()
    ));
    let k = 0;
    if (fromBar != null) {
      const f = run.items.findIndex(it => it.bar === fromBar);
      if (f >= 0) k = f;
    }
    run.start(k);
    wake(true);
    loop();
  }

  function runChange(run) {
    if (run !== G.run) return;
    if (run.status === 'done' && run.o.mode === 'practice') {
      G.view = 'result';
      G.result = run.results;
      G.lastRun = run;
      G.run = null;
      wake(false);
      UI.draw();
      return;
    }
    if (run.status === 'done') {
      G.run = null;
      wake(false);
      UI.draw();
      return;
    }
    if (G.view === 'practice') UI.drawPracticeSig();
    else if (G.view === 'chart') drawBarOnly();
  }

  function loop() {
    G.raf = null;
    const run = G.run;
    if (!run) return;
    if (run.status === 'running') {
      if (G.view === 'chart') followChart(run);
      else if (G.view === 'practice') UI.framePractice(run);
    }
    G.raf = requestAnimationFrame(loop);
  }

  function followChart(run) {
    const w = run.where(),
      bar = w.countIn ? null : run.items[w.k].bar;
    if (bar === G.hlBar) return;
    G.hlBar = bar;
    const box = $('#sgchart');
    if (!box) return;
    box.querySelectorAll('.lbar.cur').forEach(e => e.classList.remove('cur'));
    if (bar == null) return;
    const el = box.querySelector(`.lbar[data-bar="${bar}"]`);
    if (!el) return;
    el.classList.add('cur');
    const sc = $('#sgscroll');
    if (!sc) return;
    const r = el.getBoundingClientRect(),
      sr = sc.getBoundingClientRect();
    if (r.top < sr.top + 40 || r.bottom > sr.bottom - 20)
      sc.scrollTo({ top: sc.scrollTop + r.top - sr.top - sr.height * 0.3, behavior: 'smooth' });
  }

  function drawBarOnly() {
    const bar = $('.sgbar');
    const song = cur();
    if (!bar || !song) return;
    const run = G.run;
    const v = songView(song);
    bar.outerHTML = UI.playBar(song, v, run && run.status === 'running', run);
  }

  function setTempo(v) {
    const song = cur();
    song.tempo = Math.max(30, Math.min(320, Math.round(v)));
    S.save(song);
    liveUpdate();
    UI.draw();
  }

  // a playback change while the song plays is heard from the next bar, with no restart and no count-in
  function liveUpdate() {
    const run = G.run;
    if (!run) return;
    const song = (run.song && S.get(run.song.id)) || cur();
    if (!song) return run.update({});
    const v = songView(song);
    if (run.o.mode !== 'listen') return run.update({ meter: v.meter });
    const ch = { tempo: v.tempo, style: v.style, meter: v.meter, transpose: v.tr, flats: v.flats, repeats: v.reps, loop: v.loop };
    if (run.o.loop && !v.loop && run.status === 'running') {
      // Loop off: finish the chorus playing now, or play on to the set number if that is further
      const w = run.where(),
        it = run.items[w.k];
      ch.repeats = Math.max(v.reps, (it ? it.chorus : 0) + 1);
    }
    if (!v.loop) ch.loopReps = 0;
    else if (!run.o.loop) {
      const last = run.items[Math.max(0, Math.min(run.items.length, run.next) - 1)];
      ch.loopReps = (last ? last.chorus : 0) + 1;
    }
    run.update(ch);
  }

  Object.assign(CT.songUI.actions, {
    'sg-tapbar'(d) {
      const song = cur();

      if (G.run && G.run.o.mode === 'listen' && G.run.status === 'running' && song) {
        listen(song, +d.i);
        UI.draw();
      }
    },
    'sg-play'() {
      const song = cur();

      if (!song) return;
      const run = G.run;
      if (run && run.o.mode === 'listen' && run.status === 'running') {
        run.pause();
      } else if (run && run.o.mode === 'listen' && run.status === 'paused') {
        A.ensureAudio();
        run.resume();
        loop();
      } else listen(song);
      drawBarOnly();
    },
    'sg-stop'() {
      stopRun();
      G.hlBar = undefined;
      UI.draw();
    },
    'sg-tempo'() {
      G.sheet = { type: 'tempo' };
      UI.draw();
    },
    'sg-reps'() {
      G.sheet = { type: 'reps' };
      UI.draw();
    },
    'sg-key'() {
      G.sheet = { type: 'key' };
      UI.draw();
    },
    'sg-style'() {
      G.sheet = { type: 'style' };
      UI.draw();
    },
    'sg-bpm'(d) {
      const song = cur();

      setTempo(songView(song).tempo + +d.v);
    },
    'sg-bpmreset'() {
      const song = cur();

      setTempo(song.bpm);
    },
    'sg-reps-step'(d) {
      const song = cur();

      song.reps = CT.reps.clamp(songView(song).reps + +d.v);
      S.save(song);
      liveUpdate();
      UI.draw();
    },
    'sg-reps-reset'() {
      const song = cur();

      song.reps = CT.reps.DEF;
      song.loop = false;
      S.save(song);
      liveUpdate();
      UI.draw();
    },
    'sg-loop'() {
      const song = cur();

      song.loop = !song.loop;
      S.save(song);
      liveUpdate();
      UI.draw();
    },
    'sg-settr'(d) {
      const song = cur();

      song.tr = +d.v;
      S.save(song);
      liveUpdate();
      UI.draw();
    },
    'sg-setstyle'(d) {
      const song = cur();

      S.trial.set(song, 'band', d.v);
      CT.loadRecorded(CT.recordedFor(d.v)).catch(() => {});
      liveUpdate();
      UI.draw();
    },
    // back to the style and time signature saved on the song
    'sg-untry'() {
      const song = cur();

      S.trial.clear();
      CT.loadRecorded(CT.recordedFor(songView(song).style)).catch(() => {});
      liveUpdate();
      UI.draw();
    },
    'sg-band'() {
      const song = cur();

      const st = G.run ? G.run.o.style : songView(song).style;
      G.sheet = null;
      UI.draw();
      A.showSheet({ type: 'style', where: 'session', style: st, song: (G.run && G.run.song.id) || song.id });
    }
  });

  Object.assign(UI, { env, stopRun, wake, loop, setTempo, liveUpdate });
})();
