// The order in which the bars of a form are played: repeats, endings, segno and coda.
(function () {
  const { parseChord, transposeRaw, parseChart, resolveBars } = CT.songs;

  const DS_RE = /D\.?\s?S\.?|Dal Segno/i,
    DC_RE = /D\.?\s?C\.?|Da Capo/i;

  function repeatTimes(bars, from, to) {
    for (let j = from; j <= to; j++) {
      const m = /(\d+)\s*x\b|(\d+)\s*times/i.exec(bars[j].text || '');
      if (m) return Math.max(2, +(m[1] || m[2]));
    }
    let maxEnd = 0;
    for (let j = from; j <= Math.min(bars.length - 1, to + 12); j++) if (bars[j].ending) maxEnd = Math.max(maxEnd, bars[j].ending);
    return Math.max(2, maxEnd);
  }

  // The bar indexes in the order a band plays them (fillers are skipped).
  function playOrder(bars) {
    const n = bars.length,
      order = [];
    const real = i => i < n && !bars[i].filler;
    const segnoIdx = bars.findIndex(b => b.segno);
    const qs = [];
    bars.forEach((b, i) => {
      if (b.coda) qs.push(i);
    });
    let toCoda = -1,
      codaIdx = -1;
    if (qs.length >= 2) {
      toCoda = qs[0];
      codaIdx = qs[qs.length - 1];
    } else if (qs.length === 1) {
      // one sign: a coda that starts a line after a final bar line, or a "to coda" point
      const i = qs[0];
      if (i > 0 && (bars[i - 1].end === 'Z' || bars[i].ys)) codaIdx = i;
      else toCoda = i;
    }
    if (codaIdx < 0) {
      const k = bars.findIndex((b, i) => i > toCoda && /coda/i.test(b.text || '') && !/al coda/i.test(b.text || ''));
      if (k >= 0) codaIdx = k;
    }
    let i = 0,
      pass = 1,
      repStart = 0,
      jumped = false,
      alCoda = false,
      alFine = false,
      guard = 0,
      back = false;
    while (i < n && guard++ < 4000) {
      const b = bars[i];
      if (!real(i)) {
        i++;
        continue;
      }
      if (b.start === '{' && !back) {
        repStart = i;
        pass = 1;
      }
      back = false;
      if (b.ending && b.ending !== pass) {
        // skip this ending: to the bar after its closing repeat, or to the next ending
        let j = i;
        do {
          j++;
        } while (
          j < n &&
          !(bars[j - 1].end === '}') &&
          !bars[j].ending &&
          !bars[j].section &&
          bars[j].start !== '{' &&
          bars[j].start !== '['
        );
        if (j === i + 1 && bars[i].end !== '}' && j < n && bars[j].ending === b.ending) j++;
        i = j;
        continue;
      }
      order.push(i);
      if (alCoda && i === toCoda && codaIdx > i) {
        alCoda = false;
        i = codaIdx;
        continue;
      }
      if (alFine && /fine/i.test(b.text || '') && !DS_RE.test(b.text) && !DC_RE.test(b.text)) break;
      if (b.end === '}' && !(jumped && i < (codaIdx < 0 ? n : codaIdx))) {
        const times = repeatTimes(bars, repStart, i);
        if (pass < times) {
          pass++;
          i = repStart;
          back = true;
          continue;
        }
        pass = 1;
      }
      const t = b.text || '';
      if (!jumped && (DS_RE.test(t) || DC_RE.test(t))) {
        jumped = true;
        alCoda = /coda/i.test(t);
        alFine = /fine/i.test(t);
        if (alCoda && toCoda < 0 && codaIdx >= 0) toCoda = bars.findIndex(x => /to coda/i.test(x.text || ''));
        pass = 1;
        back = true;
        i = DS_RE.test(t) && segnoIdx >= 0 ? segnoIdx : 0;
        repStart = i;
        continue;
      }
      if (b.end === 'Z') break;
      i++;
    }
    return order;
  }

  // Timeline of a song: one entry per played bar, with beats and chord segments.
  function songTimeline(song, o) {
    o = o || {};
    const bars = parseChart(song.music),
      res = resolveBars(bars),
      order = playOrder(bars);
    const semis = o.transpose || 0,
      flats = o.flats;
    const xp = c => {
      if (!c || !semis) return c;
      const t = parseChord(transposeRaw(c.raw, semis, flats));
      if (t && c.alt) t.alt = c.alt;
      return t;
    };
    const reps = Math.max(1, o.repeats || 1),
      out = [];
    for (let r = 0; r < reps; r++)
      order.forEach(bi => {
        const rb = res[bi];
        out.push({ bar: bi, chorus: r, beats: rb.beats, ts: rb.ts, segs: rb.segs.map(s => ({ b: s.b, d: s.d, chord: xp(s.chord) })) });
      });
    return { bars, res, order, list: out };
  }

  Object.assign(CT.songs, { playOrder, songTimeline });
})();
