// The recorded band instruments: loads their MP3s (layout in recorded-notes.js) and plays single notes from them.
// A style asks only for the instruments it uses. Until they arrive the band plays its synthesized sounds.
(function () {
  const { pick } = CT.util;
  const sprites = {}; // name -> { loading, buf, off }
  const homeOf = {}; // instrument -> sprite name
  Object.keys(CT.RECORDED).forEach(name => Object.keys(CT.RECORDED[name].notes).forEach(inst => (homeOf[inst] = name)));
  const CLICK = 0.25;

  function decode(ab, S) {
    const OAC = window.OfflineAudioContext || window.webkitOfflineAudioContext;
    let ctx;
    try {
      ctx = new OAC(S.ch, 1, S.rate); // the file's own low rate keeps the decoded sound small in memory
    } catch (e) {
      ctx = new OAC(S.ch, 1, 44100);
    }
    return new Promise((res, rej) => {
      const p = ctx.decodeAudioData(ab, res, rej);
      if (p && p.then) p.then(res, rej);
    });
  }
  function loadOne(name) {
    const st = (sprites[name] = sprites[name] || {});
    if (st.buf) return Promise.resolve();
    if (st.loading) return st.loading;
    const S = CT.RECORDED[name];
    return (st.loading = fetch(S.url)
      .then(r => {
        if (!r.ok) throw new Error(S.url + ' ' + r.status);
        return r.arrayBuffer();
      })
      .then(ab => decode(ab, S))
      .then(buf => {
        // decoders pad the start by different amounts: the click tells where time zero went
        const d = buf.getChannelData(0),
          lim = Math.min(d.length, Math.floor(buf.sampleRate * 0.45));
        let at = 0;
        while (at < lim && Math.abs(d[at]) < 0.3) at++;
        st.off = at < lim ? at / buf.sampleRate - CLICK : 0;
        st.buf = buf;
      })
      .catch(e => {
        st.loading = null;
        throw e;
      }));
  }
  const loadRecorded = names => Promise.all((names || []).map(loadOne));
  const recordedSprite = inst => sprites[homeOf[inst]] || {}; // { buf, off }
  const hasRecorded = inst => !!recordedSprite(inst).buf;

  // One note: the nearest recorded pitch in the asked loudness set, never the take that just played.
  // t is when the note itself sounds; the hammer or pick noise recorded before it starts earlier.
  // o: { str, near (semitones a take may be away for variety), cents, soft (s), lp, dull, rel }. dur null rings out.
  // Also in seconds: fade (a palm resting by the bridge takes the note down to a third), dec (a damped string dies by
  // itself), open (the string's top comes in after the fingertip leaves).
  const last = {};
  function playRecorded(ctx, inst, midi, layer, t, dur, vel, dest, o) {
    const sp = sprites[homeOf[inst]];
    if (!sp || !sp.buf) return null;
    o = o || {};
    let set = CT.RECORDED[homeOf[inst]].notes[inst];
    if (o.str != null) set = set.filter(m => m[2] === o.str);
    const cost = m => Math.abs(m[0] - midi) + 2.2 * Math.abs(m[1] - layer);
    const best = Math.min(...set.map(cost));
    set = set.filter(m => cost(m) <= best + (o.near || 0) && (m[1] === layer || cost(m) === best));
    const id = inst + midi + (o.str || '');
    const m = pick(set.length > 1 ? set.filter(x => x !== last[id]) : set);
    last[id] = m;
    const [key, , , start, secs, gain, pre] = m,
      rate = Math.pow(2, (midi - key + (o.cents || 0) / 100) / 12),
      s = ctx.createBufferSource(),
      g = ctx.createGain(),
      a = vel * gain,
      now = ctx.currentTime,
      t0 = Math.max(now + 0.002, t - pre / rate),
      rel = o.rel || 0.05,
      end = dur == null ? null : Math.max(t, t0) + Math.max(dur, 0.02);
    s.buffer = sp.buf;
    s.playbackRate.value = rate;
    g.gain.setValueAtTime(o.soft ? a * 0.25 : a, t0);
    if (o.soft) g.gain.setTargetAtTime(a, t0 + 0.001, o.soft); // flesh of the finger: the first moments ease in
    if (o.fade) g.gain.setTargetAtTime(a * 0.35, t + 0.03, o.fade);
    if (o.dec) g.gain.setTargetAtTime(0, t + 0.004, o.dec);
    if (end != null) g.gain.setTargetAtTime(0, end, o.dec ? Math.min(rel, o.dec) : rel);
    s.connect(g);
    let out = g;
    if (o.lp) {
      const f = ctx.createBiquadFilter();
      f.type = 'lowpass';
      f.Q.value = 0.4;
      f.frequency.setValueAtTime(o.open ? o.lp * 0.3 : o.lp, t0);
      if (o.open) f.frequency.setTargetAtTime(o.lp, t, o.open);
      if (o.dull && end != null) f.frequency.setTargetAtTime(o.dull, end, rel * 0.5); // a damper takes the highs first
      g.connect(f);
      out = f;
    }
    out.connect(dest);
    s.start(t0, sp.off + start, secs);
    const stop = end == null ? t0 + secs / rate : end + rel * 8;
    if (end != null) s.stop(stop);
    return { g, src: s, t: t0, stop };
  }

  Object.assign(CT, { loadRecorded, hasRecorded, playRecorded, recordedSprite });
})();
