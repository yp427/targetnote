// Per-style backing options. Each style has its own defaults; the user's changes are stored
// per style, so restoring one style leaves the others alone. Tempo is stored and restored separately.
(function () {
  const KIT = [
    ['ride', 'Ride'],
    ['brushes', 'Brushes'],
    ['hat24', 'Hat 2 & 4']
  ];
  const CYMBALS = {
    jazz: [['auto', 'Mix']].concat(KIT),
    ballad: KIT,
    waltz: KIT,
    modern: KIT,
    gypsy: [],
    afro: [
      ['ride', 'Ride'],
      ['brushes', 'Brushes'],
      ['none', 'Bell only']
    ],
    lofi: [
      ['hat', 'Hi-hat'],
      ['ride', 'Ride'],
      ['none', 'None']
    ]
  };
  // shuffle: swung eighths on or off, shufAmt how far (0 straight to 1 the full tempo-scaled triplet feel).
  // compAmt: the comping slider, 0 sparse to 1 busy.
  // Yash (2026-12-14): shuffle is on by default for swung jazz only. Each other style has its own
  // starting amount for when shuffle is switched on.
  const BASE = {
    feel: 'four',
    drums: true,
    bass: true,
    comp: 'keys',
    compAmt: 0.5,
    vDrums: 1,
    vBass: 1,
    vComp: 1,
    shuffle: false,
    shufAmt: 0.7,
    // MIDI sounds in place of the recorded ones (midi.js)
    midiDrums: false,
    midiBass: false,
    midiKeys: false,
    midiGuitar: false,
    // the chord instruments of a stage style: on or off, the second one's volume, and which one the comping slider moves
    // ('first', 'second' or 'both')
    first: true,
    second: true,
    vComp2: 1,
    busyOn: 'first'
  };
  const STYLE_DEFAULTS = {
    jazz: Object.assign({}, BASE, { cymbal: 'ride', shuffle: true, shufAmt: 1 }),
    ballad: Object.assign({}, BASE, { cymbal: 'brushes', shuffle: true, shufAmt: 0.75 }),
    waltz: Object.assign({}, BASE, { cymbal: 'ride', shuffle: true, shufAmt: 1 }),
    modern: Object.assign({}, BASE, { cymbal: 'ride' }),
    gypsy: Object.assign({}, BASE, { cymbal: null, comp: 'guitar', shuffle: true, shufAmt: 1 }),
    afro: Object.assign({}, BASE, { cymbal: 'ride', shuffle: true, shufAmt: 0.8 }),
    lofi: Object.assign({}, BASE, { cymbal: 'hat', shufAmt: 0.45, arp: 'on' })
  };
  // the Contemporary, Latin and Practice styles describe their own choices (stage-styles.js)
  const STAGE = Object.values(CT.STYLES).filter(s => s.stage);
  STAGE.forEach(s => {
    CYMBALS[s.id] = s.cymbals;
    STYLE_DEFAULTS[s.id] = Object.assign({}, BASE, { cymbal: s.cymbals.length ? s.cymbals[0][0] : null }, s.defaults);
  });
  // arpeggios (rock, lo-fi, R&B, bossa): arp 'on' | 'off', arpAmt from less (0.05) to always (1).
  // Lo-fi's are on by default (Yash, 2026-12-16), at the slider's default amount. Older stored values (some/lots/mix) count as on.
  const ARP_STYLES = ['rock', 'lofi', 'bossa', 'rnb'];
  ARP_STYLES.forEach(id => {
    const d = STYLE_DEFAULTS[id];
    d.arp = d.arp ? 'on' : 'off';
    d.arpAmt = id === 'bossa' ? 0.4 : 0.35;
  });
  const KEYS = [
    'arp',
    'arpAmt',
    'feel',
    'drums',
    'bass',
    'comp',
    'compAmt',
    'cymbal',
    'vDrums',
    'vBass',
    'vComp',
    'shuffle',
    'shufAmt',
    'midiDrums',
    'midiBass',
    'midiKeys',
    'midiGuitar',
    'first',
    'second',
    'vComp2',
    'busyOn'
  ];
  // Options saved before a stage style had its instruments as separate switches: turn the old comping choice into them.
  const OLD_COMP = {
    rnb: { guitar: { first: false, second: true } },
    funk: { guitar: { first: false, second: true } },
    bossa: { keys: { first: false, second: true } }
  };
  function upgrade(a) {
    STAGE.forEach(s => {
      const o = a[s.id];
      if (!o || !('comp' in o)) return;
      if (o.comp === 'none') Object.assign(o, { first: false, second: false });
      else Object.assign(o, (OLD_COMP[s.id] || {})[o.comp]);
      delete o.comp;
    });
    return a;
  }
  let cache = null;
  function all() {
    if (!cache) {
      cache = CT.store.get('styleOpts', null);
      if (cache) upgrade(cache);
      if (!cache) {
        cache = {};
        // carry over the old global instrument mutes, once, into every style
        const s = CT.store.get('settings', {}),
          m = s.mute || {};
        if (m.drums || m.bass || m.keys)
          for (const id in STYLE_DEFAULTS) cache[id] = { drums: !m.drums, bass: !m.bass, comp: m.keys ? 'none' : 'keys' };
        upgrade(cache);
        CT.store.set('styleOpts', cache);
      }
    }
    return cache;
  }
  function styleOpts(id) {
    const o = Object.assign({}, STYLE_DEFAULTS[id] || BASE, all()[id] || {});
    if (!CYMBALS[id] || !CYMBALS[id].some(c => c[0] === o.cymbal)) o.cymbal = (STYLE_DEFAULTS[id] || {}).cymbal;
    if (o.bpm == null) o.bpm = null;
    const S = CT.STYLES[id];
    if (S && S.stage) o.comp = S.players.some((p, i) => o[i ? 'second' : 'first']) ? 'keys' : 'none';
    if (o.arp && o.arp !== 'off' && o.arp !== 'on') o.arp = 'on';
    return o;
  }
  function setStyleOpt(id, key, val) {
    const a = all();
    a[id] = a[id] || {};
    if (key !== 'bpm' && STYLE_DEFAULTS[id] && STYLE_DEFAULTS[id][key] === val) delete a[id][key];
    else a[id][key] = val;
    CT.store.set('styleOpts', a);
  }
  function resetStyleOpts(id) {
    const a = all(),
      bpm = a[id] && a[id].bpm;
    a[id] = bpm != null ? { bpm } : {};
    CT.store.set('styleOpts', a);
  }
  function resetStyleTempo(id) {
    const a = all();
    if (a[id]) delete a[id].bpm;
    CT.store.set('styleOpts', a);
  }
  function styleOptsChanged(id) {
    const o = all()[id] || {};
    return KEYS.some(k => k in o);
  }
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
    resetStyleTempo,
    styleOptsChanged,
    swingFor,
    ARP_STYLES,
    setAllStyleOpts
  });
})();
