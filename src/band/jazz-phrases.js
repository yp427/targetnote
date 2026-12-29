// Comping phrases for the jazz styles, four bars each, written out by hand after how these players comp.
// Each chord: [beat, length, touch, voicing (voicings.js), which way the top note goes]. Upbeats are written
// straight and swung by the player. L starts a right hand line on a chord tone, l moves it by scale steps,
// m moves the top voice of the chord that is still sounding, x is a flick from a half step above.
(function () {
  const PHRASES = {
    // Red Garland: light left hand on the and of 2 and the and of 4, a bar of air, block chords to finish
    garland1: [
      [1.5, 0.28, 0.62, 'A', 0],
      [3.5, 0.28, 0.74, 'A', 1],
      [5.5, 0.28, 0.6, 'A', 0],
      [7.5, 0.9, 0.7, 'A', -1],
      [11.5, 0.28, 0.72, 'A', 1],
      [13.5, 0.28, 0.6, 'A', 0],
      [15.5, 1.3, 0.74, 'A', -1]
    ],
    garland2: [
      [1.5, 0.28, 0.64, 'A', 1],
      [4, 0.8, 0.52, 'g', 0],
      [5.5, 0.28, 0.72, 'A', 1],
      [7.5, 0.28, 0.66, 'A', 0],
      [9.5, 1.5, 0.6, 'A', -1],
      [12, 0.6, 0.6, 'b', 0],
      [13, 0.28, 0.56, 'b', 0],
      [13.5, 0.7, 0.68, 'b', 1],
      [15.5, 1.1, 0.7, 'b', -1]
    ],
    // Oscar Peterson: a three-beat figure rolling over the four, then a blues answer in the right hand
    oscar: [
      [0, 0.3, 0.72, 'A', 0],
      [1.5, 0.3, 0.64, 'A', 1],
      [3, 0.3, 0.72, 'A', 1],
      [4.5, 0.3, 0.64, 'A', 1],
      [6, 0.3, 0.74, 'A', -1],
      [7.5, 1.2, 0.76, 'b', 1],
      [9.5, 0.5, 0.56, 'L', 4],
      [10, 0.33, 0.5, 'l', -1],
      [10.333, 0.33, 0.46, 'l', 1],
      [10.667, 0.33, 0.52, 'l', -2],
      [11, 0.5, 0.5, 'l', -1],
      [11.5, 0.8, 0.62, 'l', -2],
      [12.5, 0.28, 0.72, 'A', 0],
      [13.5, 0.28, 0.76, 'A', 1],
      [14.5, 1, 0.66, 'A', -1]
    ],
    // Wynton Kelly: pairs of short chords that answer each other
    kelly: [
      [0.5, 0.28, 0.72, 'u', 1],
      [1, 0.28, 0.56, 'u', 0],
      [2.5, 0.9, 0.66, 'A', 1],
      [5.5, 0.28, 0.6, 'A', 0],
      [6.5, 0.28, 0.72, 'A', 1],
      [7.5, 1.9, 0.66, 'A', -1],
      [10.5, 0.28, 0.6, 'g', 0],
      [11.5, 0.28, 0.74, 'A', 1],
      [13, 0.28, 0.54, 'g', -1],
      [13.5, 0.28, 0.7, 'A', 0],
      [15.5, 0.28, 0.78, 'A', 1]
    ],
    // Guitar, after Wes Montgomery and Jim Hall: chords that sound for a beat or two and short answers to them
    wes1: [
      [0, 1.35, 0.66, 'A', 0],
      [1.5, 0.45, 0.58, 'u', 0],
      [5.5, 1.8, 0.72, 'A', 1],
      [8, 0.9, 0.56, 'u', 0],
      [9.5, 0.45, 0.7, 'A', 1],
      [11.5, 1.4, 0.62, 'A', -1],
      [14, 0.5, 0.54, 'u', 0],
      [15.5, 1.2, 0.72, 'A', -1]
    ],
    wes2: [
      [1, 0.5, 0.58, 'u', 0],
      [2.5, 1.6, 0.72, 'A', 1],
      [6.5, 0.45, 0.62, 'A', 0],
      [7.5, 1.7, 0.68, 'A', -1],
      [10.5, 0.45, 0.6, 'u', 1],
      [11, 0.8, 0.66, 'A', 1],
      [13.5, 1.9, 0.7, 'A', -1]
    ],
    hall1: [
      [0.5, 2.2, 0.6, 'A', 0],
      [4, 0.9, 0.56, 'u', 1],
      [5.5, 0.5, 0.66, 'A', 1],
      [8, 1.9, 0.62, 'A', -1],
      [11.5, 0.5, 0.7, 'A', 1],
      [12.5, 0.5, 0.54, 'u', 0],
      [13.5, 1.6, 0.66, 'A', -1]
    ],
    hall2: [
      [1.5, 1.9, 0.68, 'A', 1],
      [5, 0.5, 0.56, 'u', 0],
      [5.5, 1.4, 0.64, 'A', 0],
      [9.5, 0.45, 0.72, 'A', 1],
      [10.5, 1.3, 0.62, 'A', -1],
      [14.5, 0.45, 0.6, 'u', 0],
      [15.5, 1.3, 0.72, 'A', 1]
    ],
    // Ballads, written at the default density, with about a fifth of the time left silent.
    // Bill Evans: a held shell in the left hand while the right hand's top voice keeps moving, chords that arrive
    // early and hang across the beat, quarter-note triplets coming down
    evansB: [
      [0, 1.95, 0.5, 's', 0],
      [0.03, 0.97, 0.5, 'r', 0],
      [1, 0.65, 0.42, 'm', 1],
      [1.667, 0.35, 0.38, 'm', 1],
      [2, 1.6, 0.48, 'A', 1],
      [3.667, 2.2, 0.56, 'A', 1],
      [5, 0.34, 0.4, 'm', 1],
      [5.333, 0.34, 0.38, 'm', -1],
      [5.667, 0.34, 0.42, 'm', -1],
      [6, 1.2, 0.48, 'd', 0],
      [8.667, 1.25, 0.54, 'A', 1],
      [10, 0.66, 0.5, 'A', -1],
      [10.667, 0.66, 0.45, 'A', -1],
      [11.333, 0.62, 0.4, 'A', -1],
      [14, 1.9, 0.5, 'A', 0],
      [15, 0.34, 0.42, 'm', 1],
      [15.333, 0.34, 0.44, 'm', 1],
      [15.667, 0.34, 0.48, 'm', 1]
    ],
    // Red Garland: the tune in soft block chords, a long lush chord with a triplet fill over it, then his left hand
    garlandB: [
      [0, 1.6, 0.54, 'B', 0],
      [1.667, 0.33, 0.42, 'B', 1],
      [2, 0.65, 0.54, 'B', 1],
      [2.667, 0.33, 0.42, 'B', -1],
      [3, 0.95, 0.5, 'B', 0],
      [4, 3, 0.46, 's', 0],
      [4.03, 2.9, 0.52, 'r', 1],
      [5.333, 0.34, 0.42, 'm', 1],
      [5.667, 0.34, 0.42, 'm', 1],
      [6, 0.9, 0.5, 'm', 1],
      [8, 3, 0.52, 'd', 0],
      [10, 0.34, 0.42, 'm', -1],
      [10.333, 0.34, 0.4, 'm', -1],
      [10.667, 0.34, 0.42, 'm', 1],
      [13.667, 0.3, 0.44, 'A', 0],
      [14, 1.35, 0.54, 'B', 1],
      [15.667, 0.33, 0.44, 'B', -1]
    ],
    // Oscar Peterson: a rich held chord with a bluesy run falling through it, block chords climbing on the beat
    oscarB: [
      [0, 3.8, 0.52, 's', 0],
      [0.03, 1.9, 0.6, 'r', 1],
      [2, 0.17, 0.5, 'L', 5],
      [2.167, 0.17, 0.44, 'l', -1],
      [2.333, 0.17, 0.46, 'l', -1],
      [2.5, 0.17, 0.44, 'l', 1],
      [2.667, 0.17, 0.48, 'l', -2],
      [2.833, 0.17, 0.44, 'l', -1],
      [3, 0.17, 0.46, 'l', -1],
      [3.167, 0.17, 0.42, 'l', -1],
      [3.333, 0.6, 0.52, 'l', -1],
      [4, 0.85, 0.52, 'B', 0],
      [5, 0.85, 0.56, 'B', 1],
      [6, 0.85, 0.6, 'B', 1],
      [7, 0.6, 0.64, 'B', 1],
      [7.667, 2.2, 0.62, 'A', 1],
      [12.667, 1.2, 0.5, 'A', 0],
      [14, 1.2, 0.48, 'A', -1]
    ],
    // three-four. Evans: dotted quarters that float over two bars, and hemiola; short pairs for contrast
    // Written at the default density, with a chord on the 1 in about three bars of ten.
    float: [
      [0, 1.4, 0.6, 'A', 0],
      [1.5, 1.3, 0.54, 'A', 1],
      [4.5, 1.3, 0.56, 'u', 1],
      [6, 1.7, 0.62, 'A', 0],
      [10.5, 1.3, 0.58, 'A', -1]
    ],
    airW: [
      [2.5, 3, 0.6, 'A', 1],
      [7.5, 0.35, 0.56, 'A', 0],
      [9, 2.2, 0.58, 'A', -1]
    ],
    lineW: [
      [0, 1.8, 0.6, 'A', 0],
      [4.5, 0.4, 0.58, 'A', 1],
      [5.5, 0.4, 0.48, 'u', 0],
      [8.5, 2.4, 0.6, 'A', -1]
    ],
    hemi: [
      [0, 1.7, 0.62, 'A', 0],
      [2, 1.7, 0.54, 'A', 1],
      [4, 1.6, 0.6, 'A', 1],
      [8, 0.4, 0.5, 'u', -1],
      [10, 1.6, 0.58, 'A', 0]
    ],
    // Herbie Hancock, straight eighths: fourths and small clusters, placed against the bar, with real holes
    herbie1: [
      [1.5, 0.3, 0.52, 'q', 0],
      [2, 2.4, 0.58, 'q', 1],
      [6.5, 0.25, 0.48, 'u', 1],
      [9.5, 0.25, 0.58, 'q', 0],
      [10.5, 0.25, 0.54, 'q', -1],
      [11.5, 3, 0.64, 'q', -1]
    ],
    herbie2: [
      [0.5, 0.25, 0.62, 'q', 1],
      [1, 0.25, 0.5, 'q', 0],
      [2.5, 1.2, 0.68, 'q', 1],
      [5.5, 0.25, 0.58, 'A', -1],
      [7.5, 2.2, 0.66, 'q', 1],
      [11, 0.25, 0.5, 'u', 0],
      [11.5, 0.25, 0.62, 'u', 1],
      [12.5, 0.5, 0.52, 'L', 0],
      [13, 0.5, 0.46, 'l', 2],
      [13.5, 0.5, 0.54, 'l', 1],
      [14, 0.5, 0.44, 'l', -3],
      [14.5, 0.8, 0.58, 'l', 4],
      [15.5, 0.25, 0.7, 'q', 0]
    ],
    // five eighths long, so it lands somewhere new each time while the top climbs
    herbie3: [
      [0, 0.25, 0.56, 'q', 0],
      [1.5, 0.7, 0.66, 'q', 1],
      [2.5, 0.25, 0.56, 'q', 0],
      [4, 0.7, 0.68, 'q', 1],
      [5, 0.25, 0.6, 'q', 0],
      [6.5, 0.7, 0.72, 'q', 1],
      [7.5, 0.25, 0.6, 'q', 0],
      [9, 0.7, 0.76, 'q', 1],
      [10, 0.25, 0.64, 'q', 0],
      [11.5, 0.7, 0.8, 'q', 1],
      [13.5, 0.4, 0.62, 'o', 0],
      [14, 0.4, 0.66, 'o', -1],
      [14.5, 0.9, 0.72, 'o', -1]
    ],
    herbie4: [
      [0, 0.25, 0.78, 'q', 0],
      [2, 0.22, 0.5, 'x', 0],
      [2.5, 1.6, 0.74, 'q', 0],
      [5.5, 0.25, 0.7, 'u', 1],
      [6, 0.25, 0.58, 'u', 0],
      [7.5, 0.25, 0.8, 'q', 1],
      [8.5, 0.45, 0.6, 'o', 0],
      [9, 0.45, 0.64, 'o', 1],
      [9.5, 1.3, 0.72, 'o', 1],
      [12.5, 0.25, 0.72, 'q', -1],
      [13.5, 0.22, 0.5, 'x', 0],
      [14, 1.9, 0.7, 'q', 0]
    ],
    herbie5: [
      [0.5, 4.5, 0.5, 'q', -1],
      [6.5, 0.3, 0.44, 'u', 1],
      [8.5, 2.6, 0.5, 'q', 0],
      [13.5, 2.2, 0.44, 'u', -1]
    ]
  };
  // which phrases a style plays, and whether they are written at the middle of the comping slider already
  const PHRASE_SETS = {
    swing: { list: ['garland1', 'garland2', 'oscar', 'kelly'] },
    swingGuitar: { list: ['wes1', 'hall1', 'wes2', 'hall2'] },
    ballad: { list: ['evansB', 'garlandB', 'oscarB'], written: true },
    waltz: { list: ['float', 'airW', 'lineW', 'hemi'], written: true, bpb: 3 },
    modern: { list: ['herbie1', 'herbie2', 'herbie3', 'herbie4', 'herbie5'], ordered: true }
  };

  // Sparser playing keeps a phrase's strongest chords, spread over its bars, and leaves the rest to the
  // soloist. Right hand lines and half step slips only appear near the busy end.
  // amt: 0 sparse, 0.5 the default, 1 busy (the phrases in full).
  function thinPhrase(ph, bpb, written, amt) {
    if (written && amt > 0.5) return fillPhrase(ph, bpb, amt);
    if (amt >= (written ? 0.5 : 0.99)) return ph;
    const P = ph.filter(h => amt > (written ? 0.25 : 0.7) || !'Llmx'.includes(h[3])),
      want = Math.max(2, Math.round(P.length * (amt < 0.5 ? 0.24 + 0.72 * amt : 0.6 + 0.8 * (amt - 0.5)))),
      kept = [];
    while (kept.length < Math.min(want, P.length)) {
      const w = h =>
        h[2] -
        kept.filter(k => Math.abs(k[0] - h[0]) < 1.6).length * 0.13 +
        (kept.some(k => Math.floor(k[0] / bpb) === Math.floor(h[0] / bpb)) ? 0 : 0.16);
      kept.push(P.filter(h => !kept.includes(h)).sort((x, y) => w(y) - w(x))[0]);
    }
    return kept.sort((x, y) => x[0] - y[0]);
  }
  // Busier than written: short light chords on the upbeats with the most room around them, up to one more a bar.
  // The chord before lets go for them, except a shell held under the right hand.
  function fillPhrase(ph, bpb, amt) {
    const out = ph.map(h => h.slice()),
      gap = b => Math.min(...out.map(h => Math.abs(h[0] - b)));
    for (let n = Math.round((amt - 0.5) * 8); n > 0; n--) {
      const free = [];
      for (let b = 0.5; b < 4 * bpb; b++) if (gap(b) >= 0.8) free.push(b);
      if (!free.length) break;
      const at = free.sort((x, y) => gap(y) - gap(x))[0];
      out.forEach(h => {
        if (h[0] < at && !'sr'.includes(h[3])) h[1] = Math.min(h[1], at - h[0] - 0.1);
      });
      out.push([at, 0.3, 0.46, 'u', at % 4 < 2 ? 1 : -1]);
    }
    return out.sort((x, y) => x[0] - y[0]);
  }
  Object.assign(CT, { PHRASES, PHRASE_SETS, thinPhrase });
})();
