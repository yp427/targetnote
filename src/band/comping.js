// Chord rhythms for keys and guitar.
(function () {
  const { clamp, pick, chance } = CT.util;
  const { swingFrac, sw8 } = CT;

  Object.assign(CT.Band.prototype, {
    compPart(info) {
      const id = this.style.id,
        spb = info.spb,
        off = swingFrac(info.swing, spb);
      const keys = !(this.opts && this.opts.comp === 'guitar');
      // keys in lo-fi and R&B: one gesture per bar mixing short stabs with held chords (keys-phrasing.js)
      if (keys && (id === 'lofi' || id === 'rnb')) return this.keysGesture(info, off);
      if (id === 'funk') return this.funkComp(info);
      if (id === 'lofi')
        return this.comp(
          info,
          [
            [
              { b: 0, d: 2.6 },
              { b: 2 + off, d: 1.4 }
            ],
            [
              { b: 0, d: 1.8 },
              { b: 2, d: 1.8 }
            ],
            [{ b: 0, d: 3.8 }],
            [
              { b: off, d: 1.5 },
              { b: 2 + off, d: 1.3 },
              { b: 3 + off, d: 0.5, next: true }
            ]
          ],
          0.018,
          0.34,
          { roll: 0.022 }
        );
      if (id === 'bossa') return this.bossaComp(info);
      if (id === 'rock') return this.rockComp(info, off);
      if (id === 'rnb')
        return this.comp(
          info,
          [
            [{ b: 0, d: 3.9, att: 0.07 }],
            [
              { b: 0, d: 2.2, att: 0.05 },
              { b: 2.5, d: 1.5 }
            ],
            [
              { b: 0, d: 3.9, att: 0.09 },
              { b: 3.5, d: 0.5, next: true }
            ]
          ],
          0.01,
          0.33,
          { roll: 0.03 }
        );
      return this.comp(info, [], 0, 0.36, {});
    },

    comp(info, cells, lag, vel, o) {
      // landing / sustained bars get a held chord
      o = o || {};
      const spb = info.spb;
      let cell;
      const variety = this.cfg.variety;
      if (info.sustain) cell = [{ b: 0, d: Math.min(3.8, info.chordBarsLeft * 4 - 0.2), att: o.sustainAtt }];
      else if (o.cell) cell = o.cell;
      else if (variety === 0) cell = cells[this.form % cells.length];
      else if (this.opts && this.opts.comp === 'guitar') cell = this.guitarCell(cells);
      else {
        let i = Math.floor(Math.random() * cells.length);
        if (i === this.lastCell && cells.length > 1) i = (i + 1 + Math.floor(Math.random() * (cells.length - 1))) % cells.length;
        this.lastCell = i;
        cell = cells[i];
      }
      const jit = o.jit != null ? o.jit : 0.02;
      const gtr = this.opts && this.opts.comp === 'guitar';
      // shuffle: straight upbeat eighths in a cell move to the swung spot (cells already written swung are left alone)
      const offC = swingFrac(info.swing, spb);
      let hits = cell.map(h => Object.assign({}, h, { b: this.style.id === 'funk' ? h.b : sw8(h.b, offC) }));
      // every style: the 1 of each 4-bar phrase gets a firm chord on the downbeat
      if (!info.sustain && !info.sliceIdx && this.isPhraseTop(info.t0)) {
        const first = hits.length ? Math.min(...hits.map(h => h.b)) : 4;
        if (first < 0.05)
          hits.forEach(h => {
            if (h.b < 0.05) h.v = Math.max(h.v || 1, 1.1);
          });
        else {
          const funk = this.style.id === 'funk';
          hits.unshift({
            b: 0,
            d: funk ? 0.13 : clamp(first - 0.12, 0.2, 1.8),
            v: 1.1,
            att: funk ? 0.004 : undefined,
            roll: funk ? 0.002 : undefined
          });
        }
      }
      if (gtr && !info.sustain && !o.cell) {
        // guitar: most chords ring into the next one (legato), a few are cut short
        hits.forEach((h, k) => {
          const gap = (k + 1 < hits.length ? hits[k + 1].b : 4.3) - h.b;
          if (chance(0.65)) h.d = Math.max(h.d, Math.min(1.9, gap * 0.9));
        });
      }
      if (!info.sustain) hits = this.compDensity(hits, info);
      hits.forEach(h => {
        const ch = h.next ? info.next || info.chord : info.chord;
        const t = info.t0 + h.b * spb + lag + (Math.random() - 0.5) * jit;
        const tt = Math.max(info.t0 - 0.2 * spb, t);
        // guitar: now and then a muted scratch on the swung upbeat just before the chord
        if (gtr && !info.sustain && !o.cell && h.b >= 1 && chance(0.16) && !hits.some(x => x !== h && x.b < h.b && x.b > h.b - 0.8))
          this.muteStrum(tt - spb * (this.style.id === 'funk' ? 0.25 : 0.34), vel * 0.6);
        this.chordHit(tt, ch, h.d * spb, vel * (h.v || 1) * (0.88 + Math.random() * 0.24), {
          roll: h.roll != null ? h.roll : o.roll,
          att: h.att
        });
      });
      return cell;
    },

    // The comping slider for the synthesized styles: 0.5 plays the pattern as written. Lower leaves chords out,
    // higher adds short ones on free upbeats. Funk repeats its groove, so there the choice holds for the phrase.
    compDensity(hits, info) {
      const amt = this.opts && this.opts.compAmt != null ? +this.opts.compAmt : 0.5;
      if (Math.abs(amt - 0.5) < 0.01) return hits;
      const beats = info.d || 4,
        top = this.isPhraseTop(info.t0);
      if (this.style.id !== 'funk' || top || !this.densDice) this.densDice = Array.from({ length: 10 }, Math.random);
      const dice = this.densDice;
      if (amt < 0.5) {
        const keep = 0.25 + 1.5 * amt; // a quarter of the chords at the sparse end
        return hits.filter((h, i) => (top && h.b < 0.05) || dice[i % 10] < keep);
      }
      const out = hits.slice(),
        off = swingFrac(info.swing, info.spb);
      [0.5, 1.5, 2.5, 3.5].forEach((b, i) => {
        const at = sw8(b, off);
        if (at > beats - 0.3 || dice[i] > (amt - 0.5) * 1.4 || out.some(h => Math.abs(h.b - at) < 0.4)) return;
        out.forEach(h => {
          if (h.b < at) h.d = Math.min(h.d, at - h.b - 0.08); // the chord before makes room
        });
        out.push({ b: at, d: 0.25, v: 0.8, roll: 0.004 });
      });
      return out.sort((a, b) => a.b - b.b);
    },

    // guitar comping states a rhythm and comes back to it: a motif holds for a 2 or 4 bar phrase,
    // with an occasional one-bar answer (another cell) before it returns, then a new motif
    // guitar phrasing: play a short phrase (1 to 3 bars), then lay out for a bar or two with at most a
    // single chord, so there is air between ideas. Busy cells are thinned to two or three hits.
    guitarCell(cells) {
      if (this.gRest > 0) {
        this.gRest--;
        if (!chance(0.3)) return [];
        const h = cells[this.motif || 0][0];
        return [Object.assign({}, h, { v: (h.v || 1) * 0.85, next: false })];
      }
      if (!(this.gPlay > 0)) {
        this.gPlay = pick([1, 1, 2, 2, 3]);
        this.motifLeft = 0;
      }
      const cell = this.motifCell(cells);
      if (--this.gPlay <= 0) this.gRest = pick([1, 1, 1, 2]);
      if (cell.length <= 1) return cell;
      if (cell.length === 2) return chance(0.3) ? [cell[0]] : cell;
      const keep = [cell[0]].concat(cell.slice(1).filter(() => chance(0.5)));
      if (keep.length < 2) keep.push(cell[1 + Math.floor(Math.random() * (cell.length - 1))]);
      return keep.sort((a, b) => a.b - b.b).slice(0, chance(0.7) ? 2 : 3);
    },

    motifCell(cells) {
      const n = cells.length;
      if (this.motif == null || this.motif >= n || this.motifLeft <= 0) {
        let i = Math.floor(Math.random() * n);
        if (i === this.motif && n > 1) i = (i + 1) % n;
        this.motif = i;
        this.motifLeft = chance(0.6) ? 4 : 2;
      }
      this.motifLeft--;
      if (this.motifLeft < 3 && n > 1 && chance(0.22)) return cells[(this.motif + 1 + Math.floor(Math.random() * (n - 1))) % n];
      return cells[this.motif];
    }
  });
})();
