'use strict';
// Lead sheet PDF in the look of the Real Book: hand-lettered title, style at the top left, composer at the top
// right, treble staves with clef and key signature, beat slashes in place of a melody, handwritten chord symbols,
// boxed section letters, repeats, endings, segno and coda. Drawn on a canvas (Letter page) with Petaluma Script
// (lettering) and a subset of Petaluma (music signs), both SIL Open Font License, then wrapped in a PDF.
(function () {
  const S = CT.songs;
  const PW = 612,
    PH = 792,
    K = 3; // page in points, pixels per point
  const L = 46,
    R = PW - 40,
    SP = 6.4,
    PITCH = 64,
    INK = '#161616';
  const TOP1 = 150,
    TOP2 = 78,
    BOTTOM = PH - 36;
  const MUS = { clef: '', flat: '', natural: '', sharp: '', segno: '', coda: '', slash: '', rep1: '', rep2: '', tri: '' };
  const ts = n =>
    String(n)
      .split('')
      .map(d => String.fromCharCode(0xe080 + +d))
      .join('');
  let fontsP = null;
  function loadFonts() {
    if (fontsP) return fontsP;
    const list = [
      ['TN Script', 'fonts/petaluma-script.woff2'],
      ['TN Music', 'fonts/petaluma-music.woff2']
    ];
    fontsP = Promise.all(
      list.map(([n, u]) =>
        new FontFace(n, `url(${u})`).load().then(f => {
          document.fonts.add(f);
        })
      )
    ).catch(e => {
      fontsP = null;
      throw new Error('The lettering fonts did not load.');
    });
    return fontsP;
  }
  // key signature: number of sharps (+) or flats (-) for a major key pitch class
  const KEYSIG = { 0: 0, 7: 1, 2: 2, 9: 3, 4: 4, 11: 5, 5: -1, 10: -2, 3: -3, 8: -4, 1: -5, 6: -6 };
  const SHARP_STEPS = [8, 5, 9, 6, 3, 7, 4],
    FLAT_STEPS = [4, 7, 3, 6, 2, 5, 1];
  const mod = (n, m) => ((n % m) + m) % m;

  function render(song, o) {
    o = o || {};
    return loadFonts().then(() => draw(song, o));
  }
  function draw(song, o) {
    const bars = S.parseChart(song.music || ''),
      res = S.resolveBars(bars),
      rows = CT.songChart.layout(bars);
    const ki = S.keyInfo(song.key),
      pc = mod(ki.pc + (o.transpose || 0), 12),
      major = ki.minor ? mod(pc + 3, 12) : pc,
      sig = KEYSIG[major] || 0;
    const xp = c => {
      if (!c || !o.transpose) return c;
      const t = S.parseChord(S.transposeRaw(c.raw, o.transpose, o.flats));
      return t || c;
    };
    const pages = [];
    let ctx = null,
      y = 0,
      lineOnPage = 0;
    const newPage = () => {
      const cv = document.createElement('canvas');
      cv.width = PW * K;
      cv.height = PH * K;
      ctx = cv.getContext('2d');
      ctx.scale(K, K);
      ctx.fillStyle = '#fff';
      ctx.fillRect(0, 0, PW, PH);
      ctx.fillStyle = INK;
      ctx.strokeStyle = INK;
      ctx.lineCap = 'butt';
      pages.push(cv);
      lineOnPage = 0;
      if (pages.length === 1) header(ctx, song, o);
      else {
        setFont(ctx, 'TN Script', 12);
        ctx.textAlign = 'right';
        ctx.fillText(up(song.title) + ' (' + pages.length + ')', R, 44);
        ctx.textAlign = 'left';
      }
      y = pages.length === 1 ? TOP1 : TOP2;
    };
    newPage();
    let curTs = null;
    rows.forEach((row, ri) => {
      if (y + 4 * SP > BOTTOM) newPage();
      const first = bars[row.bars[0]];
      if (first && first.ys && lineOnPage) y += 10; // extra space the chart asked for
      curTs = line(ctx, { bars, res, row, y, sig, firstLine: ri === 0, xp, curTs, last: ri === rows.length - 1 });
      y += PITCH;
      lineOnPage++;
    });
    return { pages, pdf: () => pdf(pages) };
  }
  const up = t => String(t || '').toUpperCase();
  function setFont(ctx, fam, size) {
    ctx.font = `${size}px "${fam}"`;
  }
  // header laid out like a Real Book page: title in the middle, tempo/style top left in parentheses,
  // composers top right, one per line, each after a dash
  function header(ctx, song, o) {
    ctx.textBaseline = 'alphabetic';
    const comps = up(S.composerDisplay(song.composer || ''))
      .split(/\s*[\/&,]\s*|\s+AND\s+/)
      .filter(Boolean);
    setFont(ctx, 'TN Script', 12);
    const lines = [];
    comps.forEach((c, i) => {
      let w = '';
      ('- '.repeat(i ? 0 : 1) + c).split(' ').forEach(word => {
        const t = w ? w + ' ' + word : word;
        if (ctx.measureText(t).width > 170 && w) {
          lines.push(w);
          w = word;
        } else w = t;
      });
      if (w) lines.push(w);
      if (i && lines.length) lines[lines.length - 1 - (w ? 0 : 0)];
    });
    ctx.textAlign = 'right';
    lines.slice(0, 4).forEach((t, i) => ctx.fillText(t + (i < lines.length - 1 && /\/$/.test(t) ? '' : ''), R, 66 + i * 14));
    const compW = lines.reduce((m, t) => Math.max(m, ctx.measureText(t).width), 0);
    const room = (PW / 2 - Math.max(80, compW) - 16) * 2;
    ctx.textAlign = 'center';
    let fs = 36;
    setFont(ctx, 'TN Script', fs);
    while (ctx.measureText(up(song.title)).width > room && fs > 18) setFont(ctx, 'TN Script', --fs);
    ctx.fillText(up(song.title), PW / 2, 74);
    const style = up(song.style || '')
      .replace(/\bMEDIUM\b/, 'MED.')
      .replace(/\bUP TEMPO\b/, 'UP')
      .replace(/\bSLOW\b/, 'SLOW');
    if (style) {
      ctx.save();
      ctx.translate(L - 10, 112);
      ctx.rotate(-0.06);
      setFont(ctx, 'TN Script', 11.5);
      ctx.textAlign = 'left';
      ctx.fillText('(' + style + ')', 0, 0);
      ctx.restore();
    }
    ctx.textAlign = 'left';
  }
  // a glyph centred on cy (uses the glyph's own ink box)
  function glyph(ctx, ch, x, cy, size, align) {
    setFont(ctx, 'TN Music', size);
    ctx.textBaseline = 'alphabetic';
    const m = ctx.measureText(ch),
      a = m.actualBoundingBoxAscent,
      d = m.actualBoundingBoxDescent;
    const w = m.width,
      dx = align === 'center' ? -w / 2 : align === 'right' ? -w : 0;
    ctx.fillText(ch, x + dx, cy + (a - d) / 2);
    return w;
  }
  function digit(ctx, n, x, cy) {
    setFont(ctx, 'TN Music', 2.05 * SP); // Petaluma's digits are drawn twice the usual height
    ctx.textBaseline = 'alphabetic';
    const t = ts(n),
      w = ctx.measureText(t).width;
    ctx.fillText(t, x + (14 - w) / 2, cy);
    return 14;
  }
  const hline = (ctx, x0, x1, yy, w) => {
    ctx.lineWidth = w;
    ctx.beginPath();
    ctx.moveTo(x0, yy);
    ctx.lineTo(x1, yy);
    ctx.stroke();
  };
  const vline = (ctx, x, y0, y1, w) => {
    ctx.lineWidth = w;
    ctx.beginPath();
    ctx.moveTo(x, y0);
    ctx.lineTo(x, y1);
    ctx.stroke();
  };
  function barline(ctx, type, x, top) {
    const bot = top + 4 * SP,
      dot = yy => {
        ctx.beginPath();
        ctx.arc(x + (type === 'rs' ? 7.5 : -7.5), yy, 1.25, 0, 7);
        ctx.fill();
      };
    if (type === 's') vline(ctx, x, top, bot, 0.9);
    else if (type === 'd') {
      vline(ctx, x - 1.6, top, bot, 0.8);
      vline(ctx, x + 1.6, top, bot, 0.8);
    } else if (type === 'z') {
      vline(ctx, x - 3.6, top, bot, 0.8);
      vline(ctx, x - 0.4, top, bot, 2.8);
    } else if (type === 'rs') {
      vline(ctx, x + 1.4, top, bot, 2.8);
      vline(ctx, x + 4.6, top, bot, 0.8);
      dot(top + 1.5 * SP);
      dot(top + 2.5 * SP);
    } else if (type === 're') {
      vline(ctx, x - 1.4, top, bot, 2.8);
      vline(ctx, x - 4.6, top, bot, 0.8);
      dot(top + 1.5 * SP);
      dot(top + 2.5 * SP);
    }
  }
  const startType = b => (b.start === '{' ? 'rs' : b.start === '[' ? 'd' : 's');
  const endType = b => (b.end === '}' ? 're' : b.end === ']' ? 'd' : b.end === 'Z' ? 'z' : 's');

  function line(ctx, a) {
    const { bars, res, row, y: top, sig, xp } = a;
    const bot = top + 4 * SP,
      stepY = st => bot - (st * SP) / 2;
    const items = row.bars.filter(i => !bars[i].filler);
    const wt = i => res[i].beats || 4,
      cells = items.reduce((n, i) => n + wt(i), 0);
    // staff
    const full = cells >= 12 || a.last === false;
    let x = L + 2;
    setFont(ctx, 'TN Music', 4 * SP);
    ctx.textBaseline = 'alphabetic';
    ctx.fillText(MUS.clef, x, stepY(2));
    x += ctx.measureText(MUS.clef).width + 4;
    const n = Math.abs(sig),
      steps = sig > 0 ? SHARP_STEPS : FLAT_STEPS,
      acc = sig > 0 ? MUS.sharp : MUS.flat;
    for (let k = 0; k < n; k++) {
      x += glyph(ctx, acc, x, stepY(steps[k]), 4 * SP) + 1;
    }
    x += 6;
    const b0 = bars[items[0]];
    let curTs = a.curTs;
    if (a.firstLine || (b0 && b0.ts && b0.ts !== curTs)) {
      const t = S.tsLabel((b0 && b0.ts) || res[items[0]].ts || '44');
      const w = Math.max(digit(ctx, t[0], x, top + SP), digit(ctx, t[1], x, top + 3 * SP));
      x += w + 6;
      curTs = (b0 && b0.ts) || curTs;
    }
    const x0 = x,
      avail = R - x0,
      cellW = full ? avail / cells : avail / 16;
    const xEnd = full ? R : x0 + cells * cellW + 2;
    for (let i = 0; i < 5; i++) hline(ctx, L, xEnd, top + i * SP, 0.6);
    // bars
    let bx = x0,
      twoBarAt = null;
    const pos = [];
    items.forEach(bi => {
      pos.push({ bi, x: bx, w: wt(bi) * cellW });
      bx += wt(bi) * cellW;
    });
    // endings: brackets over the ending bars
    pos.forEach((p, k) => {
      const b = bars[p.bi];
      if (!b.ending) return;
      let e = k;
      while (e + 1 < pos.length && !bars[pos[e + 1].bi].ending && !bars[pos[e + 1].bi].section && !/[}\]Z]/.test(bars[pos[e].bi].end)) e++;
      const x1 = pos[e].x + pos[e].w - 3,
        yb = top - 30,
        closed = /[}]/.test(bars[pos[e].bi].end);
      ctx.lineWidth = 0.9;
      ctx.beginPath();
      ctx.moveTo(p.x + 2, top - 16);
      ctx.lineTo(p.x + 2, yb);
      ctx.lineTo(x1, yb);
      if (closed) ctx.lineTo(x1, yb + 6);
      ctx.stroke();
      setFont(ctx, 'TN Script', 10);
      ctx.fillText(b.ending + '.', p.x + 5, yb + 10);
    });
    pos.forEach((p, k) => {
      const b = bars[p.bi],
        r = res[p.bi],
        prev = k ? bars[pos[k - 1].bi] : null;
      // left edge
      if (k === 0) {
        if (b.start === '{' || b.start === '[') barline(ctx, startType(b), p.x, top);
      } else {
        const pe = endType(prev),
          st = startType(b);
        barline(ctx, pe !== 's' ? pe : st, p.x, top);
      }
      if (k === pos.length - 1) barline(ctx, endType(b) === 's' ? 's' : endType(b), p.x + p.w, top);
      let pad = b.start === '{' ? 10 : 4,
        reserve = 0;
      if (k > 0 && b.ts && b.ts !== curTs) {
        const t = S.tsLabel(b.ts);
        const w = Math.max(digit(ctx, t[0], p.x + pad, top + SP), digit(ctx, t[1], p.x + pad, top + 3 * SP));
        pad += w + 4;
        curTs = b.ts;
      }
      // section letter: in the margin at a line start, above the staff elsewhere
      if (b.section) {
        const lab = b.section === 'i' ? 'INTRO' : b.section === 'V' ? 'VERSE' : b.section;
        setFont(ctx, 'TN Script', 12);
        const w = ctx.measureText(lab).width + 7,
          bxL = k === 0 ? L + 1 : p.x + 2,
          by = k === 0 ? top - 21 : top - 34;
        ctx.lineWidth = 1;
        ctx.strokeRect(bxL, by, w, 15);
        ctx.fillText(lab, bxL + 3.5, by + 12);
        if (k !== 0) reserve += w + 2;
      }
      if (b.segno) {
        reserve += glyph(ctx, MUS.segno, p.x + pad + reserve, top - 12, 3 * SP) + 4;
      }
      if (b.coda && b.codaAt !== 'end') {
        reserve += glyph(ctx, MUS.coda, p.x + pad + reserve, top - 12, 3 * SP) + 4;
      }
      if (b.coda && b.codaAt === 'end') glyph(ctx, MUS.coda, p.x + p.w - 4, top - 12, 3 * SP, 'right');
      if (b.ending) reserve = Math.max(reserve, 12);
      if (b.text) {
        setFont(ctx, 'TN Script', 9.5);
        ctx.textAlign = 'right';
        ctx.fillText(up(b.text), p.x + p.w - 3, bot + 13);
        ctx.textAlign = 'left';
      }
      const ix = p.x + pad,
        iw = p.w - pad - 4,
        beats = r.beats || 4,
        nc = Math.max(1, b.cells.length || 4);
      const hasX = b.cells.some(c => c && c.x),
        hasR = b.cells.some(c => c && c.r);
      if (hasR) twoBarAt = k + 1;
      const skipSlash = hasX || hasR || twoBarAt === k;
      if (hasX) glyph(ctx, MUS.rep1, p.x + p.w / 2, top + 2 * SP, 4 * SP, 'center');
      if (hasR) glyph(ctx, MUS.rep2, p.x + p.w, top + 2 * SP, 4 * SP, 'center');
      if (!skipSlash) for (let j = 0; j < beats; j++) glyph(ctx, MUS.slash, ix + (j / beats) * iw + 2, top + 2 * SP, 4 * SP);
      // chord symbols over their beats
      const pts = [];
      b.cells.forEach((c, i) => {
        if (c && (c.c || c.n)) pts.push({ i, c });
      });
      pts.forEach((q, j) => {
        let cx = ix + (q.i / nc) * iw + 1;
        if (q.i === 0) cx += reserve;
        const nx = j + 1 < pts.length ? ix + (pts[j + 1].i / nc) * iw : p.x + p.w + (k + 1 < pos.length ? 0 : 0);
        const room = Math.max(14, nx - cx - 3);
        if (q.c.n) {
          setFont(ctx, 'TN Script', 12);
          ctx.fillText('N.C.', cx, top - 7);
          return;
        }
        chord(ctx, xp(q.c.c), cx, top - 7, q.c.small ? 11.5 : 15.5, room);
      });
    });
    return curTs;
  }
  // a chord symbol: big root, raised accidental and quality, slash bass
  function chord(ctx, c, x, y, size, room) {
    const p = S.chordParts(c);
    if (!p) return;
    const parts = () => {
      const out = [];
      out.push({ t: p.root, f: 'TN Script', s: 1, dy: 0 });
      if (p.acc) out.push({ t: p.acc, f: 'TN Script', s: 0.72, dy: -0.42 });
      if (p.qual) {
        // the quality as the chart writes it, in raised smaller letters; Δ as a drawn triangle
        p.qual
          .replace('−', '-')
          .split(/(Δ)/)
          .forEach(seg => {
            if (!seg) return;
            out.push(seg === 'Δ' ? { tri: 1, s: 0.62, dy: -0.36 } : { t: seg.replace(/−/g, '-'), f: 'TN Script', s: 0.62, dy: -0.36 });
          });
      }
      if (p.bass) {
        out.push({ t: '/' + p.bass[0], f: 'TN Script', s: 0.74, dy: 0.08 });
        if (p.bass.length > 1) out.push({ t: p.bass.slice(1), f: 'TN Script', s: 0.55, dy: -0.2 });
      }
      return out;
    };
    const measure = sz =>
      parts().reduce((w, q) => {
        if (q.tri) return w + sz * q.s * 0.78;
        setFont(ctx, q.f, sz * q.s);
        return w + ctx.measureText(q.t).width + 0.3;
      }, 0);
    let sz = size;
    while (measure(sz) > room && sz > size * 0.62) sz -= 0.5;
    let cx = x;
    parts().forEach(q => {
      const fs = sz * q.s,
        yy = y + q.dy * sz;
      if (q.tri) {
        const w = fs * 0.62,
          h = fs * 0.6;
        ctx.lineWidth = 0.9;
        ctx.beginPath();
        ctx.moveTo(cx + 0.5, yy);
        ctx.lineTo(cx + w / 2 + 0.5, yy - h);
        ctx.lineTo(cx + w + 0.5, yy);
        ctx.closePath();
        ctx.stroke();
        cx += fs * 0.78;
        return;
      }
      setFont(ctx, q.f, fs);
      ctx.fillText(q.t, cx, yy);
      cx += ctx.measureText(q.t).width + 0.3;
    });
  }

  // ------------------------------------------------------------------ PDF: one JPEG image per Letter page
  function pdf(pages) {
    const enc = new TextEncoder(),
      parts = [];
    let len = 0;
    const offs = [];
    const push = x => {
      const b = typeof x === 'string' ? enc.encode(x) : x;
      parts.push(b);
      len += b.length;
    };
    const jpeg = cv => {
      const s = atob(cv.toDataURL('image/jpeg', 0.86).split(',')[1]);
      const b = new Uint8Array(s.length);
      for (let i = 0; i < s.length; i++) b[i] = s.charCodeAt(i);
      return b;
    };
    push('%PDF-1.4\n');
    push(new Uint8Array([37, 226, 227, 207, 211, 10]));
    const n = pages.length,
      total = 3 + 3 * n;
    const obj = (id, body) => {
      offs[id] = len;
      push(`${id} 0 obj\n${body}\nendobj\n`);
    };
    obj(1, '<< /Type /Catalog /Pages 2 0 R >>');
    obj(2, `<< /Type /Pages /Count ${n} /Kids [${pages.map((_, i) => 3 + 3 * i + ' 0 R').join(' ')}] >>`);
    pages.forEach((cv, i) => {
      const pid = 3 + 3 * i,
        cid = pid + 1,
        iid = pid + 2,
        img = jpeg(cv),
        content = `q ${PW} 0 0 ${PH} 0 0 cm /Im0 Do Q`;
      obj(
        pid,
        `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${PW} ${PH}] /Resources << /XObject << /Im0 ${iid} 0 R >> >> /Contents ${cid} 0 R >>`
      );
      obj(cid, `<< /Length ${content.length} >>\nstream\n${content}\nendstream`);
      offs[iid] = len;
      push(
        `${iid} 0 obj\n<< /Type /XObject /Subtype /Image /Width ${cv.width} /Height ${cv.height} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${img.length} >>\nstream\n`
      );
      push(img);
      push('\nendstream\nendobj\n');
    });
    const xref = len;
    let x = `xref\n0 ${total}\n0000000000 65535 f \n`;
    for (let i = 1; i < total; i++) x += String(offs[i]).padStart(10, '0') + ' 00000 n \n';
    push(x + `trailer\n<< /Size ${total} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`);
    return new Blob(parts, { type: 'application/pdf' });
  }
  CT.songPDF = { render, pdf, loadFonts };
})();
