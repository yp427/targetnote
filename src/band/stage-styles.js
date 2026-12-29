// The Contemporary, Latin and Practice styles (stage: true): their instruments, mix, drum kit and options. The parts they
// play are in stage-soul.js, stage-blues.js, stage-rock.js, stage-latin.js and stage-practice.js.
//   players   the chord instruments, the main one first: { name, icon, kind, bus (its buses), rec (recordings), midi (which
//             MIDI switch covers it) }. Each has a switch and a volume in the options pop-up.
//   bass      ebass (fingered electric), upright, synth or none
//   desk      the mix (stage-mix.js)
//   level     dB that bring the whole style to the loudness of the others
//   drumSet   its kit (stage-kits.js)
//   swing16   where the second sixteenth of each eighth falls, 0.5 is even
//   triplets  four beats of triplets on a 4/4 chart
//   midiGroove  the MIDI kit plays the older groove this style had
(function () {
  const RHODES = { name: 'Rhodes', icon: 'keys', kind: 'rhodes', rec: ['rhodes'], midi: 'midiKeys' },
    PIANO = { name: 'Piano', icon: 'keys', kind: 'piano', rec: ['piano'], midi: 'midiKeys' },
    ORGAN = { name: 'Organ', icon: 'organ', kind: 'organ', stops: '888520001' },
    NYLON = { name: 'Guitar', icon: 'guitar', kind: 'nylon', rec: ['nylon'], midi: 'midiGuitar' },
    GUITAR = { name: 'Guitar', icon: 'guitar', midi: 'midiGuitar' },
    CLEAN = Object.assign({ kind: 'clean', bus: ['gtr'], rec: ['archtop'] }, GUITAR),
    STRAT = Object.assign({ kind: 'strat', bus: ['gtr'], rec: ['strat'] }, GUITAR),
    HEAVY = Object.assign({ kind: 'heavy', bus: ['gtr', 'gtr2'], rec: ['driven'] }, GUITAR);
  const HATS = [
      ['hat', 'Hi-hat'],
      ['ride', 'Ride'],
      ['none', 'None']
    ],
    MIX = [['auto', 'Mix']].concat(HATS);
  // the synthesized sounds that cover while recordings download, and the MIDI ones
  const SYNTH = {
    stage: true,
    swing: 0,
    lp: 2400,
    trem: 0.15,
    tremRate: 3,
    wobble: 0,
    wet: 0.4,
    room: 0.22,
    drumGain: 1.1,
    vinyl: false,
    bass: 'ebass',
    cymbals: []
  };
  const LATIN = {
    group: 'Latin',
    kit: 'latin',
    bass: 'upright',
    feels: [],
    noShuffle: true,
    mix: { bass: 0.8, piano: 0.56 },
    oddDrums: { kick: 'tumba', snare: 'slap', hat: 'shake' }
  };
  const LIST = [
    {
      id: 'rnb',
      level: 1.5,
      group: 'Contemporary',
      name: 'Dreamy R&B',
      base: 56,
      step: 4,
      midiGroove: true,
      kit: 'stage',
      swing16: 0.54,
      players: [RHODES, CLEAN],
      desk: {
        drums: 1.5,
        bass: 0.92,
        hall: 1.9,
        kitHall: 0.31,
        buses: { rhodes: ['rhodes', 0.13, 2.3, 0.34, 0.35], gtr: ['clean', 0.085, 0.42, 0.42] }
      },
      drumSet: { base: 'bk', hats: 'kk', kickDb: -4, out: 0.944 },
      cymbals: HATS,
      desc: 'Slow and spacious, long Rhodes chords and a soft snare'
    },
    {
      id: 'neosoul',
      level: 0.5,
      group: 'Contemporary',
      name: 'Neo Soul',
      base: 76,
      step: 4,
      kit: 'stage',
      swing16: 0.6,
      shuffle16: true,
      players: [RHODES],
      desk: { drums: 1.75, bass: 1.02, buses: { rhodes: ['rhodes', 0.118, 3.1, 0.2, 0.12] } },
      drumSet: { base: 'bk', hats: 'kk', kickDb: -2, snare: { rate: 0.97 }, out: 0.631 },
      cymbals: HATS,
      desc: 'Late kick and bass, a snare that leans forward, warm Rhodes'
    },
    {
      id: 'soul',
      drumGain: 0.78,
      group: 'Contemporary',
      name: 'Vintage Soul',
      base: 96,
      step: 5,
      kit: 'stage',
      swing16: 0.54,
      players: [Object.assign({}, CLEAN, { sound: 'chop' }), Object.assign({}, ORGAN, { stops: '808000000' })],
      desk: { drums: 1.35, bass: 1.02, kitRoom: 0.675, buses: { gtr: ['clean', 0.115, -0.3, 0.1], organ: ['organ', 0.058] } },
      drumSet: { base: 'bk', hats: 'kk', tamb: true, kickDb: -2, snare: { rate: 1.07 }, out: 0.537 },
      cymbals: HATS,
      desc: 'Guitar chops on 2 and 4, busy bass, tambourine'
    },
    {
      id: 'gospel',
      group: 'Contemporary',
      name: 'Sunday Gospel',
      base: 76,
      step: 4,
      kit: 'stage',
      triplets: true,
      players: [ORGAN, PIANO],
      mix: { piano: 0.56 },
      desk: { drums: 1.35, hall: 1.7, kitRoom: 0.61, buses: { organ: ['organ', 0.125] } },
      drumSet: { base: 'sk', hats: 'kk', tamb: true, out: 0.556 },
      cymbals: HATS,
      desc: 'Rolling 12/8 with a rotary organ and touches of piano. Choose 4/4 for a straight groove'
    },
    {
      id: 'funk',
      group: 'Contemporary',
      name: 'Greasy Funk',
      base: 84,
      step: 5,
      midiGroove: true,
      kit: 'stage',
      swing16: 0.55,
      shuffle16: true,
      players: [{ name: 'Clavinet', icon: 'keys', kind: 'clav' }, STRAT],
      desk: { drums: 1.5, bass: 1.2, kitRoom: 0.3, buses: { clav: ['clav', 0.066], gtr: ['clean', 0.1, -0.45, 0.04] } },
      drumSet: { base: 'bk', hats: 'kk', crack: true, kickDb: -2, snare: { rate: 1.05 }, out: 0.624 },
      cymbals: HATS,
      desc: 'Clavinet, ghost notes on the snare, everything on the one'
    },
    {
      id: 'shuffle',
      drumGain: 0.78,
      group: 'Contemporary',
      name: 'Chicago Shuffle',
      base: 100,
      step: 6,
      kit: 'stage',
      players: [Object.assign({}, CLEAN, { kind: 'crunch' }), PIANO],
      mix: { piano: 0.82 },
      desk: { drums: 1.3, kitRoom: 0.57, buses: { gtr: ['crunch', 0.13, -0.28, 1.6] } },
      drumSet: { base: 'jk', hats: 'kk', out: 0.556 },
      cymbals: MIX,
      defaults: { cymbal: 'auto', shuffle: true, shufAmt: 0.8 },
      desc: 'Boogie guitar on the low strings, walking bass, double shuffle'
    },
    {
      id: 'slowblues',
      level: 1,
      group: 'Contemporary',
      name: 'Slow Blues',
      base: 54,
      step: 3,
      kit: 'stage',
      triplets: true,
      noMeters: ['4/4'],
      players: [ORGAN, PIANO],
      mix: { piano: 0.56 },
      desk: { drums: 1.35, hall: 1.8, kitRoom: 0.675, buses: { organ: ['organ', 0.11] } },
      drumSet: { base: 'jk', hats: 'kk', out: 0.646 },
      cymbals: HATS,
      desc: 'Slow 12/8, an organ that breathes and a few piano phrases'
    },
    {
      id: 'road',
      level: -1.5,
      group: 'Contemporary',
      name: 'Open Road Rock',
      base: 104,
      step: 6,
      kit: 'stage',
      players: [HEAVY],
      desk: {
        drums: 1.35,
        bass: 0.95,
        kitRoom: 0.81,
        kitHall: 0.21,
        buses: { gtr: ['heavy', 0.036, -0.6, 13], gtr2: ['heavy', 0.036, 0.6, 11] }
      },
      drumSet: { base: 'sk', hats: 'nb', loose: 0.6, snare: { db: -1.5 }, out: 0.556 },
      cymbals: MIX,
      defaults: { cymbal: 'auto' },
      desc: 'Two driven guitars, one ringing and one damped'
    },
    {
      id: 'rock',
      group: 'Contemporary',
      name: 'Rock Dreams',
      base: 92,
      step: 6,
      midiGroove: true,
      kit: 'stage',
      players: [STRAT, Object.assign({}, ORGAN, { stops: '868000000' })],
      desk: {
        drums: 1.35,
        bass: 0.95,
        hall: 2.4,
        kitRoom: 0.81,
        kitHall: 0.31,
        buses: { gtr: ['clean', 0.078, -0.12, 0.55, true], organ: ['organ', 0.05] }
      },
      drumSet: { base: 'sk', hats: 'nb', out: 0.616 },
      cymbals: MIX,
      defaults: { cymbal: 'auto' },
      desc: 'Straight eighths, ringing guitar with an echo, a soft organ behind. Plays 6/8 too'
    },
    {
      id: 'punk',
      level: -2,
      group: 'Contemporary',
      name: 'Bubble Punk',
      base: 144,
      step: 8,
      kit: 'stage',
      players: [HEAVY],
      desk: {
        drums: 1.35,
        bass: 0.95,
        growl: 1.5,
        kitRoom: 0.675,
        buses: { gtr: ['heavy', 0.034, -0.8], gtr2: ['heavy', 0.034, 0.8] }
      },
      drumSet: { base: 'sk', hats: 'nb', loose: 0.5, snare: { rate: 1.04, db: -1.5 }, out: 0.537 },
      cymbals: MIX,
      defaults: { cymbal: 'auto' },
      desc: 'Fast and bright: damped verses, wide open choruses'
    },
    Object.assign({}, LATIN, {
      id: 'bossa',
      level: 0.5,
      name: 'Midnight Bossa',
      base: 88,
      step: 6,
      midiGroove: true,
      feels: null,
      noShuffle: false,
      players: [NYLON, PIANO],
      mix: { bass: 0.8, piano: 0.6 },
      desk: { hall: 1.6, kitRoom: 0.42, kitHall: 0.15, buses: { nylon: ['nylon', 0.21] } },
      oddDrums: { kick: 'kick', snare: 'foot', hat: 'shake', xstick: 'stick' },
      cymbals: [
        ['auto', 'Mix'],
        ['shaker', 'Shaker']
      ].concat(HATS),
      defaults: { cymbal: 'auto' },
      desc: 'Nylon guitar over a soft cross-stick, a little piano'
    }),
    Object.assign({}, LATIN, {
      id: 'samba',
      name: 'Carnival Samba',
      base: 96,
      step: 6,
      players: [NYLON],
      mix: { bass: 0.78 },
      desk: { hall: 1.4, kitRoom: 0.42, kitHall: 0.15, buses: { nylon: ['nylon', 0.2] } },
      oddDrums: { kick: 'surdo2', snare: 'surdo', hat: 'shake' },
      desc: 'Surdo, tamborim and agogo, guitar cutting across'
    }),
    Object.assign({}, LATIN, {
      id: 'son',
      name: 'Son Montuno',
      base: 140,
      step: 8,
      players: [PIANO],
      mix: { bass: 0.82, piano: 0.8 },
      desk: { hall: 1.4, kitRoom: 0.42, kitHall: 0.15 },
      oddDrums: { kick: 'tumba', snare: 'slap', hat: 'shake', xstick: 'clave' },
      desc: 'Clave, bongos and congas, bass off the beat, piano montunos'
    }),
    Object.assign({}, LATIN, {
      id: 'chacha',
      level: 1,
      name: 'Cha Cha',
      base: 108,
      step: 5,
      players: [PIANO],
      mix: { bass: 0.82, piano: 0.9 },
      desk: { hall: 1.4, kitRoom: 0.42, kitHall: 0.15 },
      oddDrums: { kick: 'open', snare: 'slap', hat: 'cha' },
      desc: 'Cowbell on the beat, guiro, short piano chords'
    }),
    Object.assign({}, LATIN, {
      id: 'bolero',
      level: 2,
      name: 'Bolero',
      base: 76,
      step: 4,
      players: [PIANO, NYLON],
      mix: { bass: 0.95, piano: 0.85 },
      desk: { hall: 1.8, kitRoom: 0.42, kitHall: 0.2, buses: { nylon: ['nylon', 0.2] } },
      desc: 'Slow and romantic, held piano chords and broken guitar chords'
    }),
    Object.assign({}, LATIN, {
      id: 'cumbia',
      name: 'Cumbia',
      base: 86,
      step: 4,
      bass: 'ebass',
      players: [ORGAN],
      desk: { bass: 0.95, hall: 1.4, kitRoom: 0.42, kitHall: 0.15, buses: { organ: ['organ', 0.16] } },
      oddDrums: { kick: 'kick', snare: 'slap', hat: 'gshort' },
      desc: 'Scraper and congas, organ on every upbeat'
    }),
    Object.assign({}, LATIN, {
      id: 'reggaeton',
      level: 2,
      name: 'Reggaeton',
      base: 84,
      step: 4,
      bass: 'synth',
      players: [RHODES],
      desk: { hall: 1.4, kitRoom: 0.42, kitHall: 0.15, buses: { rhodes: ['rhodes', 0.13, 1.5, 0.22, 0.25], synth: ['synth', 0.07] } },
      oddDrums: { kick: 'kick', snare: 'snare', hat: 'hat' },
      desc: 'Dembow beat, long Rhodes chords, synth bass'
    }),
    {
      id: 'long',
      level: 8,
      group: 'Practice',
      name: 'Long Notes',
      base: 60,
      step: 4,
      feels: [],
      noShuffle: true,
      noDrums: true,
      noBusy: true,
      bass: null,
      players: [RHODES, Object.assign({}, ORGAN, { stops: '806000000' })],
      desk: { hall: 2.2, buses: { rhodes: ['rhodes', 0.13, 0.9, 0.18, 0.25], organ: ['organ', 0.075] } },
      desc: 'Every chord held over its root. No drums, no bass, no rhythm'
    },
    {
      id: 'click',
      level: 4,
      group: 'Practice',
      name: 'Click on 2 & 4',
      base: 80,
      step: 10,
      kit: 'click',
      feels: [],
      noShuffle: true,
      bass: null,
      players: [],
      desk: { kitRoom: 0.12, kitHall: 0 },
      desc: 'One click on 2 and 4, exactly in time'
    }
  ];
  LIST.forEach(s => (CT.STYLES[s.id] = Object.assign({}, SYNTH, s)));
})();
