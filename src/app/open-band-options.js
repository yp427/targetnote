// Opens the band options sheet and connects it to the app.
(function () {
  const A = CT.app;
  const { setS, ensureAudio, freeSong, freeDefaultBpm, freeBpm, showSheet, renderSheet, demoBand } = A;

  const styleAPI = {
    sheet: () => A.sheet,
    redraw: () => {
      renderSheet();
      if (!A.session) A.render();
    },
    setStyle: id => setS('style', id),
    defaultBpm: id => freeDefaultBpm(id),
    tempoChanged: () => {
      const s = A.session;
      if (s && s.land && s.cfg.kind === 'free') s.landSetTempo(freeBpm());
    },
    meterChanged: () => {
      if (CT.songUI && CT.songUI.liveUpdate) CT.songUI.liveUpdate();
    },
    mixChanged: () => {
      if (A.band && A.band.master) A.band.applyMix();
    },
    demoOn: () => !!A.demo,
    demo: on => {
      if (!!A.demo !== on) demoBand();
    },
    // download what the style needs now, so it is there when the band starts
    warmBand: () => {
      const id = A.sheet.style;
      ensureAudio();
      if (CT.STYLES[id].recorded) CT.loadRecorded(CT.recordedFor(id)).catch(() => {});
      else if (CT.styleOpts(id).comp === 'guitar') CT.loadGuitar(A.ctx).catch(() => {});
    }
  };

  function openStyleOpts() {
    const s = A.session;
    if (s) {
      // the band keeps playing and picks up each change from the next bar
      showSheet({ type: 'style', where: 'session', style: s.cfg.style, liveTempo: s.cfg.kind === 'free' && !!s.land });
    } else {
      const free = A.tab === 'free' && A.free.drill === 'land';
      showSheet({ type: 'style', where: free ? 'free' : 'settings', style: A.settings.style, song: free ? freeSong() : null });
    }
  }

  Object.assign(A, { styleAPI, openStyleOpts });
})();
