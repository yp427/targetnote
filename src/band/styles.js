// The backing styles: sound settings, tempo, and how far the eighths swing.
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
    jazz: {
      id: 'jazz',
      name: 'Jazz',
      base: 62,
      step: 7,
      swing: 1.0,
      lp: 2500,
      trem: 0.18,
      tremRate: 4.2,
      wobble: 0,
      wet: 0.4,
      room: 0.26,
      vinyl: false,
      desc: 'Swing ride, walking bass, Rhodes comping'
    },
    lofi: {
      id: 'lofi',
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
    },
    rnb: {
      id: 'rnb',
      name: 'Dreamy R&B',
      base: 56,
      step: 4,
      swing: 0.2,
      lp: 2100,
      trem: 0.28,
      tremRate: 2.4,
      wobble: 5,
      wet: 0.52,
      room: 0.26,
      vinyl: false,
      desc: 'Slow, spacious, long Rhodes'
    },
    funk: {
      id: 'funk',
      name: 'Funk',
      base: 84,
      step: 5,
      swing: 0.1,
      lp: 3000,
      trem: 0.05,
      tremRate: 5,
      wobble: 0,
      wet: 0.24,
      room: 0.2,
      vinyl: false,
      desc: 'Tight 16ths, syncopated kick, stabs'
    },
    bossa: {
      id: 'bossa',
      name: 'Midnight Bossa',
      base: 88,
      step: 6,
      swing: 0,
      lp: 1800,
      trem: 0.16,
      tremRate: 2.8,
      wobble: 3,
      wet: 0.6,
      room: 0.22,
      vinyl: false,
      desc: 'Soft bossa nova groove with quiet, drifting arpeggios'
    },
    rock: {
      id: 'rock',
      name: 'Rock Dreams',
      base: 92,
      step: 6,
      swing: 0,
      lp: 2200,
      trem: 0.12,
      tremRate: 3.2,
      wobble: 2,
      wet: 0.58,
      room: 0.24,
      vinyl: false,
      desc: 'Straight eighths: kick on 1 and 3, snare on 2 and 4, washy chords'
    }
  };

  const RUNG_TEMPO_OFFSET = { 1: 0, 2: -4, 3: -4, 4: -6 };

  function tempoFor(styleId, rung, tier, adj) {
    const s = STYLES[styleId];
    return Math.round(s.base + (RUNG_TEMPO_OFFSET[rung] || 0) + tier * s.step + (adj || 0));
  }

  Object.assign(CT, { swingFrac, sw8, s16b, STYLES, RUNG_TEMPO_OFFSET, tempoFor });
})();
