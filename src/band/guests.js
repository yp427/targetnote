// The parts of the instruments a style didn't have to begin with (lineup.js): a guitar beside the piano, a piano beside the
// guitar, an organ pad, hand percussion. They stay out of the way of the style's own players: short and soft, or held.
(function () {
  const P = CT.Band.prototype;
  const { gauss } = CT.util;

  // Chords: a list of bars, played round and round, each [beat, length, touch, how busy the row must be, top note (keys) or
  // stroke (guitar)]. Styles in twelve pulses count pulses.
  const FOUR = [
      [0, 0.62, 0.4, 0.3],
      [1, 0.5, 0.52],
      [2, 0.62, 0.4, 0.3],
      [3, 0.5, 0.52],
      [3.5, 0.2, 0.3, 0.75, 'u']
    ],
    OFFBEATS = [
      [0.5, 0.24, 0.5],
      [1.5, 0.24, 0.54, 0.35],
      [2.5, 0.24, 0.5],
      [3.5, 0.24, 0.54, 0.6]
    ];
  const GUITAR = {
    // four to the bar, a little more on 2 and 4
    jazz: [FOUR],
    ballad: [
      [[2, 1.9, 0.36]],
      [[0, 3.6, 0.38, 0.3]],
      [[2, 1.4, 0.36]],
      [
        [1, 0.9, 0.32, 0.75],
        [2, 1.9, 0.38, 0.3]
      ]
    ],
    waltz: [
      [
        [1, 0.5, 0.46],
        [2, 0.5, 0.42, 0.3]
      ],
      [
        [0, 0.5, 0.36, 0.75],
        [1, 0.5, 0.46],
        [2, 0.5, 0.42, 0.3]
      ]
    ],
    modern: [
      [
        [1.5, 0.3, 0.44],
        [3, 0.9, 0.46, 0.4]
      ],
      [[2.5, 1.3, 0.46, 0.3]],
      [
        [0.5, 0.3, 0.42, 0.75],
        [1.5, 0.3, 0.44],
        [3.5, 0.3, 0.44, 0.4]
      ],
      [[2, 1.8, 0.44]]
    ],
    afro: [
      [
        [3, 0.8, 0.44],
        [5, 0.8, 0.4, 0.4],
        [9, 0.8, 0.44],
        [11, 0.8, 0.38, 0.75]
      ]
    ],
    lofi: [
      [[2.5, 1.3, 0.4]],
      [
        [0.5, 0.3, 0.34, 0.75],
        [1.5, 2.2, 0.4, 0.4]
      ],
      [],
      [[2, 1.8, 0.42, 0.3]]
    ],
    neosoul: [
      [[3, 0.3, 0.4, 0.3]],
      [
        [1, 0.3, 0.4],
        [2.75, 1, 0.42, 0.6]
      ],
      [[3, 0.3, 0.4, 0.3]],
      [
        [1.5, 0.3, 0.38, 0.75],
        [2.5, 0.4, 0.4],
        [3.25, 0.7, 0.44]
      ]
    ],
    gospel: [
      [
        [3, 1, 0.46],
        [5, 0.6, 0.34, 0.75, 'u'],
        [9, 1, 0.46],
        [11, 0.6, 0.34, 0.6, 'u']
      ]
    ],
    slowblues: [
      [
        [3, 0.9, 0.42],
        [9, 0.9, 0.42]
      ],
      [
        [3, 0.9, 0.42, 0.3],
        [8, 0.7, 0.36, 0.6],
        [9, 2.2, 0.46]
      ]
    ],
    son: [
      [
        [1, 0.3, 0.46],
        [2, 0.6, 0.5],
        [3.5, 0.4, 0.46, 0.4]
      ],
      [
        [0.5, 0.3, 0.46, 0.75],
        [1.5, 0.6, 0.5],
        [2.5, 0.3, 0.44, 0.6],
        [3, 0.6, 0.48]
      ]
    ],
    chacha: [
      [
        [1, 0.3, 0.48],
        [3, 0.3, 0.48],
        [3.5, 0.3, 0.42, 0.6, 'u']
      ]
    ],
    cumbia: [
      [
        [1, 0.3, 0.48],
        [1.5, 0.2, 0.36, 0.4, 'u'],
        [3, 0.3, 0.48],
        [3.5, 0.2, 0.36, 0.6, 'u']
      ]
    ],
    reggaeton: [
      [
        [0, 0.6, 0.44, 0.3],
        [0.75, 0.6, 0.42],
        [1.5, 0.4, 0.44],
        [2, 0.6, 0.42, 0.6],
        [2.75, 0.6, 0.42],
        [3.5, 0.4, 0.44, 0.4]
      ]
    ]
  };
  // an accompaniment to the guitar: a few chords, then room
  const KEYS = {
    soul: [
      [[0, 1.6, 0.52, null, 69]],
      [
        [2.5, 0.3, 0.5, 0.4, 72],
        [3.5, 0.4, 0.54, null, 71]
      ],
      [[0, 1.6, 0.5, 0.3, 67]],
      [
        [1.5, 0.3, 0.5, 0.75, 69],
        [2.5, 0.3, 0.52, null, 72],
        [3, 0.8, 0.54, null, 74]
      ]
    ],
    rock: [
      [
        [0, 3.6, 0.44, null, 67],
        [2.5, 1.3, 0.38, 0.75, 71]
      ],
      [
        [0, 1.9, 0.42, 0.3, 67],
        [2, 1.8, 0.42, null, 69]
      ]
    ],
    samba: [
      [
        [0.5, 0.25, 0.5, null, 69],
        [1.5, 0.25, 0.52, 0.4, 69],
        [2, 0.3, 0.46, 0.75, 67],
        [3.5, 0.45, 0.54, null, 72]
      ],
      [
        [1, 0.3, 0.48, 0.4, 71],
        [2.5, 0.9, 0.54, null, 69]
      ]
    ],
    cumbia: [OFFBEATS.map(e => e.concat(67)), OFFBEATS.map((e, i) => e.concat(i > 1 ? 71 : 67))]
  };

  // Percussion: rows of the hands in latin-kit.js, 1 to 9 for how hard, sixteen to a bar, or twelve where the style counts
  // pulses. Several strings are bars one after the other.
  const CONGAS = { heel: ['4.......4.......'], tip: ['..3...3...3.....'], slap: ['....5...........'], open: ['............6.6.'] };
  const PERC = {
    tamb: { 16: { jingle: ['....6.......6...'] }, 12: { jingle: ['...6.....6..'] } },
    shaker: { 16: { shake: ['5.3.6.3.5.3.6.3.'] }, 12: { shake: ['533633533633'] } },
    congas: { 16: CONGAS },
    bongos: { 16: { bhi: ['5...4...5.......', '5...4...5.3.....'], btip: ['..3...3...3...3.'], blo: ['............4...'] } },
    cowbell: { 16: { bell: ['6...5...6...5...'] } },
    clave: { 16: { clave: ['....6...6.......', '6.....6.....6...'] } },
    surdo: { 16: { surdo: ['....6.......6...'], surdo2: ['4...............'] } }
  };
  // the stroke of each that marks the backbeat in other meters
  const MAIN = {
    tamb: 'jingle',
    shaker: 'shake',
    congas: 'open',
    bongos: 'bhi',
    cowbell: 'bell',
    clave: 'clave',
    surdo: 'surdo',
    guiro: 'gshort',
    agogo: 'agohi',
    tamborim: 'tamb',
    cuica: 'cuica',
    timbales: 'timdamp'
  };
  // where a style asks for something else
  const OWN_PERC = {
    rnb: { shaker: { 16: { shake: ['5243524352435243'] } } },
    neosoul: { shaker: { 16: { shake: ['5243524352435243'] } } },
    funk: { congas: { 16: Object.assign({}, CONGAS, { slap: ['....5..3........'], tumba: ['..........4.....'] }) } },
    road: { cowbell: { 16: { bell: ['6...6...6...6...'] } } }
  };
  CT.guestRows = x => Object.keys(PERC[x][16]).concat(x === 'shaker' ? 'up' : [], x === 'congas' ? 'tumba' : []);

  const twelve = (band, M) => M.triplets || M.id === '12/8' || (band.style.id === 'afro' && M.id === '4/4');

  Object.assign(P, {
    // does this row need a part from here?
    isGuest(row) {
      const st = this.style,
        players = st.players || [];
      if (!CT.rowOn(this.opts, st.id, row)) return false;
      if (row === 'extras') return CT.extraOn(this.opts, 'organ') && !players.some(p => p.row === 'organ');
      if (st.stage) return !players.some(p => p.row === row);
      // jazz and Lo-fi comp on one instrument; beside the keys the guitar is a guest
      return row === 'guitar' && st.id !== 'gypsy' && !!this.opts.keys;
    },

    // everything the guests play in this bar. info: { t0, spb, meter, beats, segs, next, swing }
    guests(info) {
      const o = this.opts,
        id = this.style.id,
        M = info.meter || CT.METERS['4/4'],
        X = this.barContext(info, M, info.beats || M.beats),
        pulses = twelve(this, M),
        // where a position falls: pulses are even, beats take the swing
        unit = pulses ? M.beats / 12 : 1,
        at = p => (pulses ? info.t0 + p * unit * X.spb : X.at(p)),
        whole = pulses || M.id === '4/4' || (M.id === '3/4' && id === 'waltz');
      const chords = (row, list, play) => {
        const amt = o[CT.rowOpt('b', row)],
          bar = whole
            ? list[X.n % list.length]
            : // other meters: one chord a group, without the first
              M.starts.slice(row === 'guitar' ? 1 : 0).map(s => [s * M.q, 0.5 * M.q * 2, 0.44, null, row === 'guitar' ? 'd' : 67]);
        bar.forEach(([p, d, v, q, how]) => {
          const b = p * unit;
          if ((q != null && q > amt + 1e-6) || b >= X.beats - 1e-6) return;
          const late = pulses ? p % 3 > 1.9 : p % 1 > 0.4,
            here = X.chordAt(b),
            next = X.chordAt(b + 0.55),
            c = late && !CT.sameChord(here, next) ? next : here;
          if (!c) return;
          const t = at(p) + this.lean('guest-' + row, 3, 1.5),
            end = Math.min(p + d, X.lasts(b, c) / unit);
          play(t, c, Math.max(0.07, at(end) - at(p)), v * X.a * (1 + gauss() * 0.04), how);
        });
      };
      if (this.isGuest('guitar')) {
        let list = GUITAR[id];
        if (id === 'gospel' && !pulses) list = list.map(l => l.map(e => [Math.round((e[0] / 3) * 2) / 2, e[1] / 3].concat(e.slice(2))));
        chords('guitar', list, (t, c, secs, v, how) => this.guestStrum(t, c, secs, v, how === 'u' ? 'u' : 'd'));
      }
      if (this.isGuest('keys'))
        chords('keys', KEYS[id], (t, c, secs, v, top) => this.playKeys(this.soundOf('keys'), t, CT.shellUnder(c, top), secs, v));
      if (this.isGuest('extras')) this.guestOrgan(X);
      this.guestPerc(X, M, at, pulses);
    },
    guestStrum(t, c, secs, v, how, x) {
      const s = CT.nextShape(this.guestHand, c, true, 0),
        strings = s.strings || [4, 3, 2, 1].slice(-s.notes.length);
      this.hit(
        'guitar',
        null,
        t,
        s.notes.map((m, i) => [strings[i], m]),
        secs,
        v,
        how,
        x
      );
    },

    // The organ holds each chord. At the sparse end it leaves the first half of every eight bars alone, at the busy end it
    // strikes long chords again halfway.
    guestOrgan(X) {
      const amt = this.opts.bExtras;
      if (amt < 0.3 && X.n % 8 < 4) return;
      X.segs.forEach(s => {
        const len = Math.min(s.d, X.beats - s.b);
        if (!s.c || len <= 0) return;
        const N = CT.organPad(s.c, 67, true),
          halves = amt > 0.7 && len >= 4 ? [0, len / 2] : [0];
        halves.forEach((h, i) => {
          const t = X.at(s.b + h),
            secs = (len / halves.length) * X.spb;
          this.organ(t + 0.01, N, secs * (i || halves.length < 2 ? 0.95 : 0.8), 0.5 * X.a, '808000000', {
            swell: secs > 1.5 ? secs * 0.6 : 0
          });
        });
      });
    },

    guestPerc(X, M, at, pulses) {
      const id = this.style.id;
      CT.LINEUP[id].extras.forEach(({ id: x }) => {
        if (!MAIN[x] || !CT.extraOn(this.opts, x)) return;
        if (M.id === '4/4' && CT.latinOwns(id, x)) return; // part of the style's groove
        if (x === 'tamb' && (this.style.drumSet || {}).tamb && (pulses || M.id === '4/4') && (M.id !== '12/8' || this.style.triplets))
          return; // in its drum part
        if (id === 'afro' && x !== 'shaker') return;
        const n = pulses ? 12 : 16,
          rows = ((OWN_PERC[id] || {})[x] || PERC[x] || {})[n];
        const hit = (k, t, v) =>
          this.latinHit(k, t + this.lean('guest-' + x, 2, 0.8), v * X.a * (1 + gauss() * 0.05), CT.trimDb(id, 'extras', x));
        if (rows && (pulses || M.id === '4/4')) {
          for (const k in rows)
            [...rows[k][X.n % rows[k].length]].forEach((c, i) => {
              const b = pulses ? i : i / 4;
              if (c === '.' || (pulses ? (i * M.beats) / 12 : b) >= X.beats - 1e-6) return;
              const step = pulses || /[1-9]{2}/.test(rows[k][0]) ? 1 : 2;
              hit(k === 'shake' && (i / step) % 2 ? 'up' : k, at(b), +c / 9);
            });
          return;
        }
        // other meters: the shaker on every upbeat too, the rest where the backbeat falls
        if (x === 'shaker')
          for (let i = 0; i < (M.unit === 4 ? M.n * 2 : M.n); i++) {
            const b = M.unit === 4 ? i / 2 : i * M.q;
            if (b < X.beats - 1e-6) hit(i % 2 ? 'up' : 'shake', X.at(b), i % 2 ? 0.35 : 0.55);
          }
        else M.S.forEach(p => p * M.q < X.beats - 1e-6 && hit(MAIN[x], X.at(p * M.q), 0.6));
      });
    },

    // the last chord of a song
    guestEnd(t, c, ring) {
      const secs = Math.min(ring, 5);
      if (this.isGuest('guitar')) this.guestStrum(t + 0.03, c, secs, 0.42, 'd', { sp: 0.02, rel: 0.2 });
      if (this.isGuest('keys')) this.playKeys(this.soundOf('keys'), t + 0.02, CT.shellUnder(c, 67), secs, 0.46, { spread: 0.03, rel: 0.5 });
      if (this.isGuest('extras')) this.organ(t + 0.01, CT.organPad(c, 67, true), secs, 0.45, '808000000', { roll: 0.02 });
    }
  });
})();
