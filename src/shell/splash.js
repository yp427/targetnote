/* Splash timing: the app plays Yash's recorded arpeggio (splash-sound.js) and calls tnSplash.go()
   CT.SPLASH_LEAD before its first note (second note in the plain fret-tap fallback), which starts the ripple; the
   splash fades once the ripple finishes while the chord fades under the main screen. The pick visibly bends from
   about 7% to 75% of RUN, which spans the first note to just past the last. Phones only allow sound after a tap, so
   the app may first ask for one (tnSplash.hint). If the app never calls go(), the splash ends on its own. */
(function () {
  var h = document.documentElement,
    el = document.getElementById('splash');
  if (!h.classList.contains('splash')) return;
  var FADE = 450,
    RUN0 = 3200,
    ended = false;
  var SP = (window.tnSplash = { shown: true, done: false, started: false, start: 1e12 });
  function end() {
    if (ended) return;
    ended = true;
    el.classList.add('out');
    setTimeout(function () {
      h.classList.remove('splash');
      el.classList.remove('out');
      document.getElementById('themecolor').setAttribute('content', h.dataset.tc);
      document.getElementById('statusbar').setAttribute('content', h.dataset.sb);
      SP.done = true;
    }, FADE);
  }
  SP.go = function () {
    if (SP.started) return;
    SP.started = true;
    SP.start = performance.now();
    var t = el.querySelector('.spl-tap');
    if (t) t.classList.remove('on');
    setTimeout(end, RUN0);
  };
  SP.hint = function () {
    var t = el.querySelector('.spl-tap');
    if (t && !SP.started) t.classList.add('on');
  };
  SP.end = end;
  /* safety net: no app script (or it failed) -> behave like the silent splash */
  setTimeout(function () {
    if (!SP.started && !SP.waiting) SP.go();
  }, 1500);
  /* Ripple: a train of water waves runs through the pick from upper left to lower right and bends its outline
   (refraction-style displacement). The wordmark is a separate SVG and is left alone.
   The pick is drawn to a canvas from the same path and in the CSS colours of the SVG, which stays as the fallback:
   the bars, and the paper pick under them (.spl-paper, with a stroke as its margin). */
  try {
    if (window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    var box = el.querySelector('.spl-mark'),
      svg = box.querySelector('svg'),
      vb = svg.getAttribute('viewBox').split(/\s+/).map(Number);
    var cv = document.createElement('canvas'),
      cx = cv.getContext('2d');
    if (!cx || !window.Path2D) return;
    var PAD = 0.12,
      dpr = Math.min(window.devicePixelRatio || 1, 2),
      cw = box.clientWidth || 180,
      ch = (cw * vb[3]) / vb[2];
    var W = Math.round(cw * (1 + 2 * PAD) * dpr),
      H = Math.round((ch + 2 * PAD * cw) * dpr),
      sc = (cw * dpr) / vb[2],
      pad = PAD * cw * dpr;
    cv.width = W;
    cv.height = H;
    cv.style.cssText = 'display:block;width:' + W / dpr + 'px;height:' + H / dpr + 'px;margin:' + -PAD * cw + 'px';
    cx.setTransform(sc, 0, 0, sc, pad - vb[0] * sc, pad - vb[1] * sc);
    var N = W * H;
    /* one path of the pick: its coverage per pixel, and its colour */
    function layer(path) {
      var css = getComputedStyle(path),
        shape = new Path2D(path.getAttribute('d'));
      cx.clearRect(vb[0] - vb[2], vb[1] - vb[3], 3 * vb[2], 3 * vb[3]);
      cx.fillStyle = css.fill;
      cx.fill(shape);
      if (css.stroke !== 'none') {
        cx.strokeStyle = css.stroke;
        cx.lineWidth = parseFloat(css.strokeWidth);
        cx.lineJoin = 'round';
        cx.stroke(shape);
      }
      var d = cx.getImageData(0, 0, W, H).data,
        a = new Uint8ClampedArray(N),
        m = 0;
      for (var i = 0; i < N; i++) {
        a[i] = d[i * 4 + 3];
        if (a[i] > a[m]) m = i;
      }
      return { a: a, rgb: [d[m * 4], d[m * 4 + 1], d[m * 4 + 2]] };
    }
    var bars = layer(svg.querySelector('.spl-bars')),
      under = layer(svg.querySelector('.spl-paper'));
    cx.setTransform(1, 0, 0, 1, 0, 0);
    var A0 = under.a,
      B0 = bars.a,
      P = under.rgb,
      D = [bars.rgb[0] - P[0], bars.rgb[1] - P[1], bars.rgb[2] - P[2]],
      img = cx.createImageData(W, H),
      o = img.data;
    function put(k, a, b) {
      var q = k * 4;
      b /= 255;
      o[q] = P[0] + D[0] * b;
      o[q + 1] = P[1] + D[1] * b;
      o[q + 2] = P[2] + D[2] * b;
      o[q + 3] = a;
    }
    function still() {
      for (var k = 0; k < N; k++) put(k, A0[k], B0[k]);
      cx.putImageData(img, 0, 0);
    }
    var L = W + H,
      TX = new Float32Array(L),
      TY = new Float32Array(L),
      R2 = Math.SQRT1_2,
      S = Math.max(W, H);
    var RUN = 3200,
      LAM = 0.17 * S,
      WID = 0.11 * S,
      AMP = 0.02 * S,
      span = (W + H) * R2,
      from = -0.5 * WID,
      to = span + 0.5 * WID;
    box.replaceChild(cv, svg);
    function frame() {
      if (window.tnSplash.done) return;
      var t = (performance.now() - window.tnSplash.start) / RUN;
      if (t >= 0 && t <= 1) {
        var c = from + (to - from) * t;
        for (var s = 0; s < L; s++) {
          var u = s * R2 - c,
            g = Math.exp(-(u / WID) * (u / WID));
          if (g < 0.004) {
            TX[s] = TY[s] = 0;
            continue;
          }
          var ph = (6.2832 * u) / LAM,
            d = AMP * g * Math.cos(ph);
          TX[s] = TY[s] = d * R2;
        }
        for (var y = 0; y < H; y++) {
          var row = y * W;
          for (var x = 0; x < W; x++) {
            var k = row + x,
              dx = TX[x + y],
              dy = TY[x + y],
              a,
              b = 0;
            if (dx === 0 && dy === 0) {
              a = A0[k];
              b = B0[k];
            } else {
              var sx = x - dx,
                sy = y - dy,
                x0 = sx | 0,
                y0 = sy | 0;
              if (sx < 0 || sy < 0 || x0 >= W - 1 || y0 >= H - 1) a = 0;
              else {
                var fx = sx - x0,
                  fy = sy - y0,
                  j = y0 * W + x0;
                a = (A0[j] * (1 - fx) + A0[j + 1] * fx) * (1 - fy) + (A0[j + W] * (1 - fx) + A0[j + W + 1] * fx) * fy;
                b = (B0[j] * (1 - fx) + B0[j + 1] * fx) * (1 - fy) + (B0[j + W] * (1 - fx) + B0[j + W + 1] * fx) * fy;
              }
            }
            put(k, a, b);
          }
        }
        cx.putImageData(img, 0, 0);
        window.tnSplash.frames = (window.tnSplash.frames || 0) + 1;
      } else if (t > 1 && !window.tnSplash.settled) {
        still();
        window.tnSplash.settled = true;
      } else if (t < 0 && !window.tnSplash.drawn) {
        still();
        window.tnSplash.drawn = true;
      }
      requestAnimationFrame(frame);
    }
    frame();
  } catch (e) {}
})();
