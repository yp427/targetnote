// The last stage before the speaker, shared by everything the app plays.
(function () {
  // Shared output stage for everything the app plays (band, fret taps, splash). The band used to end in a
  // single DynamicsCompressor, which adds about +1.8 dB of automatic makeup gain and lets fast low-end peaks
  // through, so funk and R&B sat within 3 dB of full scale and went over with the mix sliders up. Now:
  // a limiter (makeup gain cancelled) holds peaks near -7 dBFS, then a 4x oversampled soft clip, linear up
  // to -3 dBFS, rounds off anything that still gets past it under -1 dBFS, so nothing can hit 0 dBFS.
  const OUT_LIM = -9,
    OUT_KNEE = 3;

  // Web Audio's compressor makeup gain: (1 / gain at 0 dBFS) ^ 0.6, see the spec's DynamicsCompressorNode
  function makeupDb(thr, knee, ratio) {
    const top = thr + knee / 2,
      g0 = top + (0 - top) / ratio;
    return -0.6 * g0;
  }

  function safeOut(ctx) {
    if (ctx.__tnOut) return ctx.__tnOut;
    const lim = ctx.createDynamicsCompressor();
    lim.threshold.value = OUT_LIM;
    lim.knee.value = OUT_KNEE;
    lim.ratio.value = 20;
    lim.attack.value = 0.001;
    lim.release.value = 0.12;
    const trim = ctx.createGain();
    trim.gain.value = Math.pow(10, -makeupDb(OUT_LIM, OUT_KNEE, 20) / 20);
    const clip = ctx.createWaveShaper(),
      n = 2049,
      curve = new Float32Array(n),
      knee = 0.7,
      ceil = 0.89;
    for (let i = 0; i < n; i++) {
      const x = (i / (n - 1)) * 2 - 1,
        a = Math.abs(x);
      curve[i] = Math.sign(x) * (a <= knee ? a : knee + (ceil - knee) * Math.tanh((a - knee) / (ceil - knee)));
    }
    clip.curve = curve;
    clip.oversample = '4x';
    lim.connect(trim);
    trim.connect(clip);
    clip.connect(ctx.destination);
    // a silent source keeps the limiter running between sounds, so it has settled before the first note
    if (ctx.createConstantSource) {
      const keep = ctx.createConstantSource();
      keep.offset.value = 0;
      keep.connect(lim);
      keep.start();
    }
    ctx.__tnOut = lim;
    return lim;
  }

  Object.assign(CT, { makeupDb, safeOut });
})();
