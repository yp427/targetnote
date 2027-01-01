// Per-style backing options. Each style has its own defaults; the user's changes are stored
// per style, so restoring one style leaves the others alone.
(function () {
  // the drums setting: which cymbals keep time. hat24 is the jazz hat on 2 and 4, auto the mix
  const JAZZ = ['hat24', 'ride', 'brushes', 'auto'];
  const CYMBALS = {
    jazz: JAZZ,
    ballad: JAZZ,
    waltz: JAZZ,
    modern: JAZZ,
    gypsy: [],
    afro: ['ride', 'brushes', 'auto', 'none'],
    lofi: ['hat', 'ride', 'auto', 'none']
  };
  // shuffle: swung eighths on or off, shufAmt how far (0 straight to 1 the full tempo-scaled triplet feel).
  // Yash (2026-12-14): shuffle is on by default for swung jazz only. Each other style has its own
  // starting amount for when shuffle is switched on.
  // Every row of the line-up (lineup.js) adds: on or off, its sound (sKeys), volume (vKeys) and how busy it is (bKeys,
  // 0 sparse to 1 busy). x_organ and so on: the extras.
  const BASE = { feel: 'four', shuffle: false, shufAmt: 0.7, extras: true, vExtras: 1, bExtras: 0.5 };
  const OWN = {
    jazz: { cymbal: 'ride', shuffle: true, shufAmt: 1 },
    ballad: { cymbal: 'brushes', shuffle: true, shufAmt: 0.75 },
    waltz: { cymbal: 'ride', shuffle: true, shufAmt: 1 },
    modern: { cymbal: 'ride' },
    gypsy: { shuffle: true, shufAmt: 1 },
    afro: { cymbal: 'ride', shuffle: true, shufAmt: 0.8 },
    lofi: { cymbal: 'hat', shufAmt: 0.45, arp: 'on' }
  };
  const STYLE_DEFAULTS = {};
  Object.values(CT.STYLES).forEach(s => {
    if (s.stage) CYMBALS[s.id] = s.cymbals; // stage-styles.js
    const d = (STYLE_DEFAULTS[s.id] = Object.assign({}, BASE, { cymbal: CYMBALS[s.id][0] || null }, OWN[s.id] || s.defaults)),
      L = CT.LINEUP[s.id];
    ['drums', 'bass', 'keys', 'two', 'guitar'].forEach(r => {
      if (!L[r]) return;
      d[r] = L[r].on;
      d[CT.rowOpt('s', r)] = L[r].sounds[0];
      d[CT.rowOpt('v', r)] = 1;
      d[CT.rowOpt('b', r)] = 0.5;
    });
    L.extras.forEach(x => (d['x_' + x.id] = x.on));
  });
  // arpeggios (rock, lo-fi, R&B, bossa): arp 'on' | 'off', arpAmt from less (0.05) to always (1).
  // Lo-fi's are on by default (Yash, 2026-12-16), at the slider's default amount. Older stored values (some/lots/mix) count as on.
  const ARP_STYLES = ['rock', 'lofi', 'bossa', 'rnb'];
  ARP_STYLES.forEach(id => {
    const d = STYLE_DEFAULTS[id];
    d.arp = d.arp ? 'on' : 'off';
    d.arpAmt = id === 'bossa' ? 0.4 : 0.35;
  });

  // Options saved before every instrument had its own row (_v below 2): first and second were the chord instruments of a
  // stage style, comp the one of a jazz style.
  const OLD_COMP = {
    rnb: { guitar: { first: false, second: true } },
    funk: { guitar: { first: false, second: true } },
    bossa: { keys: { first: false, second: true } }
  };
  const PAIRS = {
    rnb: ['keys', 'guitar'],
    neosoul: ['keys'],
    soul: ['guitar', 'extras'],
    gospel: ['extras', 'keys'],
    funk: ['keys', 'guitar'],
    shuffle: ['guitar', 'keys'],
    slowblues: ['extras', 'keys'],
    road: ['two'],
    rock: ['guitar', 'extras'],
    punk: ['two'],
    bossa: ['guitar', 'keys'],
    samba: ['guitar'],
    son: ['keys'],
    chacha: ['keys'],
    bolero: ['keys', 'guitar'],
    cumbia: ['extras'],
    reggaeton: ['keys'],
    long: ['keys', 'extras']
  };
  function upgradeStyle(id, old) {
    const S = CT.STYLES[id],
      o = {},
      rows = r => (r === 'two' ? ['two', 'guitar'] : [r]), // the two guitars were one switch
      put = (r, on, v, b, midi) =>
        rows(r).forEach(k => {
          if (on != null) o[k === 'extras' ? 'x_organ' : k] = on;
          if (v != null) o[CT.rowOpt('v', k)] = v;
          if (b != null) o[CT.rowOpt('b', k)] = b;
          if (midi && k !== 'extras') o[CT.rowOpt('s', k)] = 'midi';
        });
    old = Object.assign({}, old);
    ['feel', 'cymbal', 'shuffle', 'shufAmt', 'arp', 'arpAmt', 'bpm', 'vDrums', 'vBass', 'drums', 'bass'].forEach(k => {
      if (k in old) o[k] = old[k];
    });
    if (old.midiDrums) o.sDrums = 'midi';
    if (old.midiBass) o.sBass = 'midi';
    const midi = r => (r === 'keys' ? old.midiKeys : old.midiGuitar);
    if (S.stage) {
      if (old.comp === 'none') Object.assign(old, { first: false, second: false });
      else if ('comp' in old) Object.assign(old, (OLD_COMP[id] || {})[old.comp]);
      const [a, b] = PAIRS[id] || [],
        on = old.busyOn || 'first',
        only = old.first === false ? b : old.second === false ? a : null,
        busy = r => (r === only || on === 'both' || (on === 'second') === (r === b) ? old.compAmt : null);
      if (a) put(a, old.first, old.vComp, busy(a), midi(a));
      if (b) put(b, old.second, old.vComp2, busy(b), midi(b));
    } else if (id === 'gypsy') put('two', old.comp === 'none' ? false : null, old.vComp, old.compAmt, old.midiGuitar);
    else {
      put('keys', old.comp ? old.comp === 'keys' : null, old.vComp, old.compAmt, old.midiKeys);
      put('guitar', old.comp === 'guitar' ? true : null, old.vComp, old.compAmt, old.midiGuitar);
    }
    // the percussion was part of the drums
    if (old.drums === false) CT.LINEUP[id].extras.forEach(x => x.on && !/organ|vinyl/.test(x.id) && (o['x_' + x.id] = false));
    if (id === 'bossa' && old.cymbal) {
      if (/hat|ride|none/.test(old.cymbal)) o.x_shaker = false;
      o.cymbal = { auto: 'hat', shaker: 'none' }[old.cymbal] || old.cymbal;
    }
    for (const k in o) if (o[k] === STYLE_DEFAULTS[id][k]) delete o[k];
    return o;
  }
  const VERSION = 2;
  function upgrade(a) {
    if (a._v === VERSION) return a;
    const out = { _v: VERSION };
    for (const id in a) if (CT.STYLES[id] && a[id]) out[id] = upgradeStyle(id, a[id]);
    return out;
  }
  let cache = null;
  function all() {
    if (!cache) {
      const saved = CT.store.get('styleOpts', null) || {};
      cache = saved;
      if (!Object.keys(saved).length) {
        // carry over the old global instrument mutes, once, into every style
        const m = CT.store.get('settings', {}).mute || {};
        if (m.drums || m.bass || m.keys)
          for (const id in STYLE_DEFAULTS) cache[id] = { drums: !m.drums, bass: !m.bass, comp: m.keys ? 'none' : 'keys' };
      }
      cache = upgrade(cache);
      if (cache !== saved) CT.store.set('styleOpts', cache);
    }
    return cache;
  }
  // A style's options. comp and compAmt are worked out from the rows, for the styles that comp on one instrument at a time
  // (jazz and Lo-fi): the keys when they play, else the guitar.
  function styleOpts(id) {
    const o = Object.assign({}, STYLE_DEFAULTS[id], all()[id] || {}),
      L = CT.LINEUP[id];
    if (!L) return o;
    if (!CYMBALS[id].includes(o.cymbal)) o.cymbal = STYLE_DEFAULTS[id].cymbal;
    ['drums', 'bass', 'keys', 'two', 'guitar'].forEach(r => {
      const k = CT.rowOpt('s', r);
      if (L[r] && !L[r].sounds.includes(o[k])) o[k] = L[r].sounds[0];
    });
    if (o.bpm == null) o.bpm = null;
    o.comp = o.keys ? 'keys' : o.guitar || o.two ? 'guitar' : 'none';
    o.compAmt = o.keys ? o.bKeys : o.two ? o.bTwo : o.bGuitar;
    if (o.arp && o.arp !== 'off' && o.arp !== 'on') o.arp = 'on';
    return o;
  }
  function setStyleOpt(id, key, val) {
    const a = all();
    a[id] = a[id] || {};
    if (STYLE_DEFAULTS[id] && STYLE_DEFAULTS[id][key] === val) delete a[id][key];
    else a[id][key] = val;
    CT.store.set('styleOpts', a);
  }
  // back to the style as it came, tempo included
  function resetStyleOpts(id) {
    const a = all();
    delete a[id];
    CT.store.set('styleOpts', a);
  }
  const resetAllStyles = () => setAllStyleOpts({ _v: VERSION });
  function resetStyleTempo(id) {
    const a = all();
    if (a[id]) delete a[id].bpm;
    CT.store.set('styleOpts', a);
  }
  const styleOptsChanged = id => Object.keys(all()[id] || {}).length > 0;
  const changedStyles = () => Object.keys(CT.STYLES).filter(styleOptsChanged);
  // how much the band swings for a style right now (0 = straight eighths)
  function swingFor(id) {
    const o = styleOpts(id);
    return o.shuffle ? Math.max(0, Math.min(1, +o.shufAmt || 0)) : 0;
  }
  function setAllStyleOpts(v) {
    cache = upgrade(v && typeof v === 'object' ? v : {});
    CT.store.set('styleOpts', cache);
  }

  Object.assign(CT, {
    CYMBALS,
    STYLE_DEFAULTS,
    styleOpts,
    setStyleOpt,
    resetStyleOpts,
    resetAllStyles,
    changedStyles,
    resetStyleTempo,
    styleOptsChanged,
    swingFor,
    ARP_STYLES,
    setAllStyleOpts
  });
})();
