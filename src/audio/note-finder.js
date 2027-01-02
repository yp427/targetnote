// Turns the mic signal into guitar notes, also while the backing plays from the same phone. The app knows what it
// is playing, so it learns how much of that reaches the mic, takes it off the spectrum, and names the note that was
// added since the moment before the pluck. Strings and chords that were already ringing don't count.
(function () {
  const N = 4096, // samples per look, about 85 ms
    HOP = 0.016, // seconds between looks
    TOP = 5200, // Hz, enough for the harmonics of the highest frets
    LOW = 38, // lowest and highest note looked for: dropped D to the 24th fret
    HIGH = 88,
    MAX_LAG = 26, // looks between a sound leaving the app and reaching the mic, about 0.4 s
    FADE = 0.84, // how much less each harmonic counts than the one below
    PARTIALS = [19, 28, 31], // semitones from a note to its 3rd, 5th and 6th harmonics, the ones with other names
    ROOT = 0.75; // a note this close behind one of those owns it

  // FFT of two real signals at once: x in the real part, y in the imaginary part
  function makeFFT(n) {
    const cos = new Float64Array(n / 2),
      sin = new Float64Array(n / 2),
      rev = new Uint32Array(n),
      re = new Float64Array(n),
      im = new Float64Array(n),
      bits = Math.log2(n);
    for (let i = 0; i < n / 2; i++) {
      cos[i] = Math.cos((2 * Math.PI * i) / n);
      sin[i] = Math.sin((2 * Math.PI * i) / n);
    }
    for (let i = 0; i < n; i++) for (let j = 0; j < bits; j++) rev[i] |= ((i >> j) & 1) << (bits - 1 - j);
    return (x, y) => {
      for (let i = 0; i < n; i++) {
        re[rev[i]] = x[i];
        im[rev[i]] = y[i];
      }
      for (let len = 2; len <= n; len <<= 1) {
        const half = len >> 1,
          step = n / len;
        for (let i = 0; i < n; i += len)
          for (let j = 0, k = 0; j < half; j++, k += step) {
            const a = i + j,
              b = a + half,
              tr = re[b] * cos[k] + im[b] * sin[k],
              ti = im[b] * cos[k] - re[b] * sin[k];
            re[b] = re[a] - tr;
            im[b] = im[a] - ti;
            re[a] += tr;
            im[a] += ti;
          }
      }
      return [re, im];
    };
  }
  const quantile = (list, p) => list.sort((a, b) => a - b)[Math.floor(list.length * p)];
  const rise = (now, before) => Math.min(1.5, Math.max(0, Math.log((now + 1e-9) / (before + 1e-9))));

  // process(mic, backing, t) takes the newest N samples of both every HOP seconds. backing may be null.
  class NoteFinder {
    constructor(o) {
      this.sr = o.sampleRate;
      this.gate = o.gate || 0.02;
      this.onNote = o.onNote || (() => {});
      this.onLevel = o.onLevel || null;
      this.fft = makeFFT(N);
      this.bins = Math.floor((TOP / this.sr) * N);
      this.first = Math.ceil((70 / this.sr) * N);
      this.win = new Float64Array(N);
      let power = 0;
      for (let i = 0; i < N; i++) {
        this.win[i] = 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / N);
        power += this.win[i] ** 2;
      }
      this.scale = 2 / (N * power);
      this.x = new Float64Array(N);
      this.y = new Float64Array(N);
      // bands a third of an octave wide
      this.band = new Uint8Array(this.bins);
      this.bandSize = [];
      for (let k = 0, b = 0, lim = 140; k < this.bins; k++) {
        if ((k * this.sr) / N > lim) {
          b++;
          lim *= 1.26;
        }
        this.band[k] = b;
        this.bandSize[b] = (this.bandSize[b] || 0) + 1;
      }
      this.bands = this.bandSize.length;
      this.leak = new Float64Array(this.bands); // share of the backing's power that the mic hears
      this.noise = new Float64Array(this.bands);
      this.levels = []; // band powers of mic and backing over the last 3 s
      this.backing = []; // recent backing spectra
      this.clean = []; // recent mic spectra with the backing taken off
      this.match = new Float64Array(MAX_LAG + 1);
      this.lag = 6;
      this.looks = 0;
      this.last = -9;
      this.pluck = null;
    }

    setGate(g) {
      this.gate = g;
    }

    process(mic, backing, t) {
      let sum = 0;
      for (let i = N - 512; i < N; i++) sum += mic[i] * mic[i];
      const rms = Math.sqrt(sum / 512);
      if (this.onLevel) this.onLevel(rms, t);
      const [M, R] = this.spectra(mic, backing);
      this.looks++;
      this.learn(M, R, !!backing);
      const now = this.takeOff(M, !!backing);
      this.clean.push(now);
      if (this.clean.length > 10) this.clean.shift();
      const n = this.clean.length;
      if (n < 8) return;
      if (!this.pluck && t - this.last > 0.1 && now.level > this.gate * 0.7 && this.jump() > 0.35) {
        this.last = t;
        // the look only shows a pluck once it fills part of the window
        this.pluck = { t: t - 0.026, rms, looks: 0, before: [this.clean[n - 6].P, this.clean[n - 5].P], votes: null, sum: null };
      }
      if (this.pluck) this.listen(now);
    }

    spectra(mic, backing) {
      const { x, y, win, bins, scale } = this;
      for (let i = 0; i < N; i++) {
        x[i] = mic[i] * win[i];
        y[i] = backing ? backing[i] * win[i] : 0;
      }
      const [re, im] = this.fft(x, y),
        M = new Float64Array(bins),
        R = new Float64Array(bins);
      for (let k = 1; k < bins; k++) {
        const j = N - k,
          a = (re[k] + re[j]) / 2,
          b = (im[k] - im[j]) / 2,
          c = (im[k] + im[j]) / 2,
          d = (re[j] - re[k]) / 2;
        M[k] = (a * a + b * b) * scale;
        R[k] = (c * c + d * d) * scale;
      }
      return [M, R];
    }

    // How late, and how loud in each band, the backing arrives at the mic
    learn(M, R, playing) {
      const m = new Float64Array(this.bands),
        r = new Float64Array(this.bands),
        L = this.levels;
      for (let k = 1; k < this.bins; k++) {
        m[this.band[k]] += M[k];
        r[this.band[k]] += R[k];
      }
      this.backing.push(R);
      if (this.backing.length > MAX_LAG + 6) this.backing.shift();
      L.push({ m, r });
      if (L.length > 190) L.shift();
      const n = L.length;
      if (playing && n > MAX_LAG + 3) {
        // the delay at which attacks in the backing line up with attacks at the mic
        for (let lag = 0; lag <= MAX_LAG; lag++) {
          let s = 0;
          for (let b = 2; b < this.bands; b++) s += rise(m[b], L[n - 3].m[b]) * rise(L[n - 1 - lag].r[b], L[n - 3 - lag].r[b]);
          this.match[lag] = this.match[lag] * 0.997 + s;
        }
        this.lag = this.match.indexOf(Math.max(...this.match));
      }
      if (this.looks % 8 || n <= 20) return;
      for (let b = 0; b < this.bands; b++) {
        const heard = [],
          ratio = [];
        for (let i = this.lag; i < n; i++) {
          const played = L[i - this.lag].r[b];
          heard.push(L[i].m[b]);
          if (played > 1e-7) ratio.push(L[i].m[b] / played);
        }
        this.noise[b] = heard.length ? quantile(heard, 0.05) : 0;
        // the guitar only adds to the mic, so the lower ratios are the backing alone
        this.leak[b] = ratio.length > 20 ? quantile(ratio, 0.3) : 0;
      }
    }

    // The mic's spectrum without the backing and the room noise
    takeOff(M, playing) {
      const P = new Float64Array(this.bins),
        n = this.backing.length,
        near = [];
      if (playing)
        for (let d = -1; d <= 2; d++) {
          const s = this.backing[n - 1 - this.lag - d];
          if (s) near.push(s);
        }
      let total = 0;
      for (let k = this.first; k < this.bins; k++) {
        const b = this.band[k];
        let r = 0;
        for (const s of near) r = Math.max(r, s[k], s[k - 1] * 0.5, (s[k + 1] || 0) * 0.5);
        P[k] = Math.max(0, M[k] - 2.2 * this.leak[b] * r - (3 * this.noise[b]) / this.bandSize[b]);
        total += P[k];
      }
      return { P, level: Math.sqrt(total) };
    }

    // How much was added to the sound over the last three looks, next to what was there
    jump() {
      const c = this.clean,
        n = c.length,
        P = c[n - 1].P,
        a = c[n - 4].P,
        b = c[n - 3].P;
      let added = 0,
        had = 1e-5;
      for (let k = this.first; k < this.bins; k++) {
        const now = Math.sqrt(P[k]),
          was = Math.sqrt(Math.max(a[k], b[k]));
        if (now > was) added += now - was;
        had += was;
      }
      return added / had;
    }

    // After a pluck: add up the votes of five looks, then name the note
    listen(now) {
      const p = this.pluck;
      if (++p.looks < 3) return;
      const D = new Float64Array(this.bins);
      for (let k = this.first; k < this.bins; k++) D[k] = Math.sqrt(Math.max(0, now.P[k] - Math.max(p.before[0][k], p.before[1][k])));
      p.sum = p.sum ? p.sum.map((v, k) => v + D[k]) : D;
      if (p.looks < 7) return;
      this.pluck = null;
      const votes = this.votes(p.sum);
      let best = 0,
        second = 0;
      votes.forEach((v, i) => {
        if (v > votes[best]) best = i;
      });
      // A phone mic barely hears a low string's fundamental, so a harmonic can outvote the note: a D♭ came out as F
      const strongest = best;
      for (const d of PARTIALS) if (votes[strongest - d] >= votes[strongest] * ROOT) best = strongest - d;
      votes.forEach((v, i) => {
        if ((i - best) % 12 && Math.abs(i - best) > 1 && !PARTIALS.includes(i - best)) second = Math.max(second, v);
      });
      const top = votes[best];
      // too weak, or no clear winner: say nothing rather than guess
      if (!(top / 7 > this.gate * 0.55) || second > top * 0.88) return;
      const midi = LOW + best;
      this.onNote({ t: p.t, midi, cents: this.cents(p.sum, midi), rms: p.rms, pc: midi % 12 });
    }

    // Bin of harmonic h; a stiff string's harmonics run slightly sharp
    bin(midi, h) {
      return ((440 * Math.pow(2, (midi - 69) / 12) * h * Math.sqrt(1 + 0.00006 * h * h)) / this.sr) * N;
    }

    // For every note, how well its harmonics are there and the gaps between them empty
    votes(D) {
      const out = [];
      for (let midi = LOW; midi <= HIGH; midi++) {
        let v = 0;
        for (let h = 1; h <= 10; h++) {
          const at = this.bin(midi, h);
          if (at > this.bins - 2) break;
          const half = Math.max(0.6, at * 0.018);
          let peak = 0;
          for (let k = Math.max(1, Math.floor(at - half)); k <= Math.ceil(at + half); k++)
            peak = Math.max(peak, D[k] * Math.min(1, Math.max(0, 1 - (Math.abs(k - at) - half))));
          v += peak * Math.pow(FADE, h - 1);
        }
        for (let h = 1; h <= 6; h++) {
          const gap = Math.round(this.bin(midi, h + 0.5));
          if (gap > this.bins - 2) break;
          v -= 0.5 * D[gap] * Math.pow(FADE, h - 1);
        }
        out.push(Math.max(0, v));
      }
      return out;
    }

    // How far off pitch, from the strongest of the first six harmonics
    cents(D, midi) {
      let best = 0,
        cents = 0;
      for (let h = 1; h <= 6; h++) {
        const at = this.bin(midi, h);
        if (at > this.bins - 3) break;
        const half = Math.max(1, at * 0.03);
        let k = Math.round(at);
        for (let i = Math.max(2, Math.floor(at - half)); i <= Math.ceil(at + half); i++) if (D[i] > D[k]) k = i;
        if (!(D[k] * h > best)) continue;
        const a = D[k - 1],
          c = D[k + 1],
          den = a + c - 2 * D[k];
        best = D[k] * h; // higher harmonics show the pitch more finely
        cents = 1200 * Math.log2((k + (den ? (0.5 * (a - c)) / den : 0)) / at);
      }
      return Math.max(-50, Math.min(50, Math.round(cents)));
    }
  }

  Object.assign(CT, { NoteFinder, NOTE_LOOK: N, NOTE_HOP: HOP });
})();
