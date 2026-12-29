// Drum and percussion parts of the seven Latin styles, as data. 1 to 9 is how hard, '.' is a rest, spaces are only for
// reading. A row is `cycle` beats long, one bar or two, and its characters divide it evenly. bar4 and bar8 replace rows
// in the last cycle of every four or eight bars; late replaces them in the second half of every eight bars.
// db turns a row up or down. sw moves the sixteenths of each beat, ms is where a player sits against the beat.
// Sources for the parts: latin-brief.md in the project's drum-sounds handover folder. Two-bar rows are in 2-3 clave;
// bossa has its own.
CT.LATIN = {
  bossa: {
    cycle: 8,
    db: { kick: -2, stick: 1 },
    rows: {
      kick: '4..3 6..3 4..3 6..3',
      stick: '7..6 ..7. ..6. .6..',
      hat: '5354 5354 5354 5354',
      foot: '..4. ..4. ..4. ..4.',
      shake: '3536 3536 3536 3536'
    },
    bar8: { stick: '7..6 ..7. ..6. .6.4' }
  },
  samba: {
    cycle: 4,
    sw: [0, -0.01, -0.025, -0.03],
    rows: {
      surdo: '.... 8... .... 8...',
      surdo2: '6... .... 6... ....',
      snare: '7336 3373 7336 3373',
      shake: '7436 7436 7436 7436',
      tamb: '7.6. 76.6 .7.6 7.6.',
      agohi: '6.5. .... .5.. ..5.',
      agolo: '.... 65.5 .... 5...'
    },
    bar4: { surdo: '.... 8... .... 8.66' },
    bar8: { surdo: '.... 8..6 .7.. 8.66', snare: '7336 3373 7575 7788', cuica: '..5. .4.. 5..4 ....' }
  },
  son: {
    cycle: 8,
    ms: { conga: 3, bongo: -1, clave: 0, bell: 1 },
    rows: {
      clave: '..7. 7... 7..7 ..7.',
      heel: '5... 5... 5... 5...',
      tip: '.4.3 .4.. .4.3 .4..',
      slap: '..7. .... ..7. ....',
      open: '.... ..78 .... ..78',
      tumba: '.... .... ...7 ....',
      bhi: '6.4. 6... 6.4. 6...',
      btip: '.3.4 .3.3 .3.4 .3.3',
      blo: '.... ..6. .... ..6.',
      shake: '6353 6353 6353 6353'
    },
    // the montuno: the bongo player picks up the hand bell
    late: { bhi: '', btip: '', blo: '', bell: '8... 7... 8... 7...', neck: '..65 ..65 ..65 ..65' },
    bar8: { bhi: '6.4. 6.45 6.66 6.67', blo: '.... .... .... ...6', btip: '.3.4 .3.. .... ....' }
  },
  chacha: {
    cycle: 8,
    ms: { conga: 3, guiro: 2 },
    rows: {
      cha: '7.6. 7.6. 7.6. 7.6.',
      glong: '7... 7... 7... 7...',
      gshort: '..56 ..56 ..56 ..56',
      heel: '5... 5... 5... 5...',
      tip: '.4.3 .4.. .4.3 .4..',
      slap: '..7. .... ..7. ....',
      open: '.... ..78 .... ..78',
      timlo: '.... ..5. .... ..5.',
      timdamp: '..5. .... ..5. ....'
    },
    bar8: { timhi: '........ .... .... ...6 5667', timlo: '.... ..4. .... ....', cha: '7.6. 7.6. 7.6. ....' }
  },
  bolero: {
    cycle: 4,
    ms: { conga: 6, bongo: 3, shake: 2 },
    rows: {
      shake: '6.35 5.3. 5.3. 5.3.',
      heel: '5... .... 5... ....',
      tip: '..3. ..3. ..3. ....',
      slap: '.... 4... .... ....',
      open: '.... .... .... 6.6.',
      bhi: '5... 3... 5... ....',
      btip: '..33 ..3. ..3. ..3.',
      blo: '.... .... .... 4...'
    },
    bar4: { tumba: '.... ..5. 6... ....', heel: '5... .... .... ....' },
    bar8: { bhi: '5... 3... 5.4. 4456', blo: '.... .... .... ....', tumba: '.... ..5. 6... ....', heel: '5... .... .... ....' }
  },
  cumbia: {
    cycle: 4,
    db: { kick: -1, stick: -3, slap: 2 },
    ms: { guiro: 2, conga: 3 },
    sw: [0, 0, 0, 0.02],
    rows: {
      kick: '7... .... 7... ....',
      glong: '6... 6... 6... 6...',
      gshort: '..65 ..65 ..65 ..65',
      slap: '..6. .... ..6. ....',
      open: '.... ..7. .... ..7.',
      stick: '..4. ..4. ..4. ..4.',
      tip: '3... 3... 3... 3...',
      cha: '4... 4... 4... 4...'
    },
    bar4: { tumba: '.... .... .... 6.6.', open: '.... ..7. .... ....', tip: '3... 3... 3... ....' },
    bar8: { tumba: '.... .... .... 6.67', open: '.... ..7. ..5. ....', slap: '..6. .... .... ....', tip: '3... 3... 3... ....' }
  },
  reggaeton: {
    cycle: 4,
    db: { kick: -2, snare: 5, stick: 4 },
    rows: {
      kick: '8... 7... 8... 7...',
      snare: '...7 ..6. ...7 ..7.',
      timhi: '...5 ..4. ...5 ..5.',
      hat: '..5. ..5. ..5. ..5.',
      shake: '3435 3435 3435 3435'
    },
    // bars 5 to 8 of each eight move the backbeat to a dry cross-stick
    late: {
      snare: '...4 ..3. ...4 ..4.',
      stick: '...7 ..6. ...7 ..7.',
      timhi: '',
      open: '.... .... .... ..5.',
      tumba: '.... .... .... 5...'
    },
    bar4: { timlo: '.... .... .... .56.' },
    bar8: { timlo: '.... .... ..5. 56.7', stick: '...7 ..6. ...7 ....', snare: '...4 ..3. ...4 ....' }
  }
};
