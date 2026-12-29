// The backing styles: sound settings, tempo, and how far the eighths swing. The jazz styles and Lo-fi are here, the other
// Contemporary, Latin and Practice styles in stage-styles.js. group: the heading a style sits under in the menus.
(function () {
  const { clamp } = CT.util;

  // Where the swung eighth falls, as a fraction of the beat. Drummers swing
  // harder at slow tempos (about 2.6:1 at 100 bpm and below) and flatten
  // toward even eighths as tempo rises (about 1.9:1 at 200, 1.5:1 at 270).
  // sw (0..1) scales from straight eighths to that full ratio.
  function swingFrac(sw, spb) {
    const bpm = 60 / spb;
    const full = clamp(0.72 - (bpm - 100) * 0.0007, 0.6, 0.72);
    return 0.5 + clamp(sw, 0, 1) * (full - 0.5);
  }

  // a beat position with its straight upbeat eighth (x.5) moved to the swung spot; anything else as is.
  // Lets the styles written in straight eighths take the shuffle option.
  const sw8 = (b, off) => (Math.abs(b - Math.floor(b) - 0.5) < 1e-6 ? Math.floor(b) + off : b);

  // a 16th-note position in beats; with shuffle the second 16th of each eighth leans late, the funk way
  const s16b = (n, sw, spb) => Math.floor(n / 2) * 0.5 + (n % 2 ? 0.5 * swingFrac(sw, spb) : 0);

  const STYLES = {
    // The jazz styles play recorded instruments (audio/recorded.js) and a recorded drum kit (drum-kit.js). The Rhodes settings
    // below (lp, trem, wet) only sound while the recordings download. drumGain: the kit against the quiet band.
    // kit: its drums (jazz-kit.js). feels, comps, noShuffle: what the options pop-up leaves out.
    jazz: {
      id: 'jazz',
      group: 'Jazz',
      kit: 'jazz',
      name: 'Down the Middle',
      jazz: true,
      midiGroove: true, // the old Jazz drum part (midi-grooves.js)
      recorded: ['bass', 'piano'],
      base: 62,
      step: 7,
      swing: 1.0,
      drumGain: 1.35,
      lp: 2500,
      trem: 0.18,
      tremRate: 4.2,
      wobble: 0,
      wet: 0.4,
      room: 0.26,
      vinyl: false,
      mix: { bass: 0.8 },
      desc: 'Swinging ride, walking bass, short piano chords'
    },
    ballad: {
      id: 'ballad',
      group: 'Jazz',
      kit: 'jazz',
      name: 'Ballad',
      jazz: true,
      recorded: ['bass', 'piano'],
      feels: ['four', 'double'],
      base: 54,
      step: 4,
      swing: 0.76,
      drumGain: 1.75,
      mix: { gtr: 0.39 }, // the ballad's bass and drums are quiet, so the guitar sits lower too
      lp: 2500,
      trem: 0.18,
      tremRate: 4.2,
      wobble: 0,
      wet: 0.4,
      room: 0.26,
      vinyl: false,
      desc: 'Brushes, half-note bass, held chords with room between them'
    },
    waltz: {
      id: 'waltz',
      group: 'Jazz',
      kit: 'jazz',
      name: 'Jazz Waltz',
      jazz: true,
      recorded: ['bass', 'piano'],
      feels: [],
      base: 84,
      step: 12,
      swing: 1.0,
      meter: '3/4',
      oddMeters: true,
      drumGain: 1.35,
      lp: 2500,
      trem: 0.18,
      tremRate: 4.2,
      wobble: 0,
      wet: 0.4,
      room: 0.26,
      vinyl: false,
      mix: { bass: 0.8 },
      desc: 'Three in a bar, light on the downbeat'
    },
    modern: {
      id: 'modern',
      group: 'Jazz',
      kit: 'jazz',
      name: 'Modern Straight',
      jazz: true,
      recorded: ['bass', 'piano'],
      feels: [],
      noShuffle: true,
      base: 84,
      step: 10,
      swing: 0,
      drumGain: 1.35,
      lp: 2500,
      trem: 0.18,
      tremRate: 4.2,
      wobble: 0,
      wet: 0.4,
      room: 0.26,
      vinyl: false,
      mix: { bass: 0.8 },
      desc: 'Even eighths, open fourths, a bass line that builds'
    },
    gypsy: {
      id: 'gypsy',
      group: 'Jazz',
      name: 'Gypsy Shuffle',
      jazz: true,
      recorded: ['bass', 'steel'],
      feels: [],
      base: 120,
      step: 14,
      swing: 1.0,
      noDrums: true,
      comps: ['guitar', 'none'],
      mix: { hall: 1.0, wet: 0.35, bass: 0.95, gtr: 0.4, gtrRoom: 0.32, gtrHall: 0.16, steel: true },
      lp: 2500,
      trem: 0.18,
      tremRate: 4.2,
      wobble: 0,
      wet: 0.4,
      room: 0.26,
      vinyl: false,
      desc: 'Two acoustic guitars and a bass, no drums'
    },
    afro: {
      id: 'afro',
      group: 'Jazz',
      kit: 'jazz',
      name: 'Afro 12/8',
      jazz: true,
      recorded: ['bass', 'piano', 'perc'],
      feels: [],
      noShuffle: true,
      base: 72,
      step: 8,
      swing: 0.78,
      drumGain: 1.35,
      lp: 2500,
      trem: 0.18,
      tremRate: 4.2,
      wobble: 0,
      wet: 0.4,
      room: 0.26,
      vinyl: false,
      mix: { bass: 0.8 },
      desc: 'Bell and congas in triplets, piano across the beat'
    },
    lofi: {
      id: 'lofi',
      group: 'Contemporary',
      gtrLevel: 0.46,
      name: 'Lo-fi',
      base: 62,
      step: 5,
      swing: 0.45,
      lp: 1600,
      trem: 0.1,
      tremRate: 3.1,
      wobble: 9,
      wet: 0.42,
      room: 0.24,
      vinyl: true,
      desc: 'Dusty, laid back, tape wobble'
    }
  };

  // the recordings of a stage style's chord instruments: the ones switched on and not set to MIDI
  const playerFiles = (S, o) => S.players.flatMap((p, i) => (o[i ? 'second' : 'first'] === false || o[p.midi] ? [] : p.rec || []));
  // the recordings a style needs with its current options (names in audio/recorded-notes.js)
  function recordedFor(id) {
    if (!STYLES[id]) return [];
    const o = CT.styleOpts(id),
      gtr = o.comp === 'guitar',
      S = STYLES[id],
      need = S.recorded || (gtr && !S.stage ? [CT.guitarOf(id).sprite] : []);
    if (S.stage)
      return (S.bass === 'upright' || S.bass === 'ebass') && !o.midiBass
        ? [S.bass === 'upright' ? 'bass' : 'ebass'].concat(playerFiles(S, o), CT.kitFiles(id))
        : playerFiles(S, o).concat(CT.kitFiles(id));
    const midi = { perc: o.midiDrums, bass: o.midiBass, piano: o.midiKeys };
    return need
      .map(x => (gtr && x === 'piano' ? 'archtop' : x))
      .filter(x => !(x in midi ? midi[x] : o.midiGuitar))
      .concat(CT.kitFiles(id));
  }
  const RUNG_TEMPO_OFFSET = { 1: 0, 2: -4, 3: -4, 4: -6 };

  function tempoFor(styleId, rung, tier, adj) {
    const s = STYLES[styleId];
    return Math.round(s.base + (RUNG_TEMPO_OFFSET[rung] || 0) + tier * s.step + (adj || 0));
  }

  Object.assign(CT, { swingFrac, sw8, s16b, STYLES, RUNG_TEMPO_OFFSET, tempoFor, recordedFor });
})();
