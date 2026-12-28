/* Splash timing: the app plays Yash's recorded arpeggio (splash-sound.js) and calls tnSplash.go()
   CT.SPLASH_LEAD before its first note (second note in the plain fret-tap fallback). That starts the strings and the
   ripple, which follow the notes of the recording (NOTES). The splash turns into the home screen once both are still,
   while the chord fades. Phones only allow sound after a tap, so the app may first ask for one (tnSplash.hint). If the
   app never calls go(), the splash ends on its own. */
(function () {
  var h0 = document.documentElement,
    el = document.getElementById('splash');
  if (!h0.classList.contains('splash')) return;
  var FADE = 450,
    EXIT = 2000,
    RUN0 = 2750,
    REST = 2700 /* strings and pick are still again */,
    /* when each string is plucked, low E first (not in the chord): ms after go(), CT.SPLASH_LEAD plus the note times in splash-sound.js */
    NOTES = [null, 240, 450, 640, 865, 1105],
    ended = false;
  var SP = (window.tnSplash = { shown: true, done: false, started: false, start: 1e12 });
  /* The guitar is drawn in the units of the home screen art (390 x 844) round its sound hole, at 307.5, 432. It starts
     large in the middle of the splash. */
  var CX = 307.5,
    CY = 432,
    guitar = el.querySelector('.spl-guitar'),
    unit = 1;
  /* where the home screen shows its sound hole, and its size: from the page, or worked out as look.css does */
  function home() {
    var W = el.clientWidth,
      H = el.clientHeight,
      arts = document.querySelectorAll('.landing .homeart');
    for (var i = 0; i < arts.length; i++) {
      var m = arts[i].getBoundingClientRect().height && arts[i].getScreenCTM();
      if (m) return { x: m.a * CX + m.e, y: m.d * CY + m.f, s: m.a };
    }
    if (W / H >= 0.6) return { x: W - ((390 - CX) * H) / 844, y: (CY * H) / 844, s: H / 844 };
    var s = Math.max(W / 390, H / 844);
    return { x: W / 2 + (CX - 195) * s, y: H / 2 + (CY - 422) * s, s: s };
  }
  /* size the drawing, and cut it to what shows between here and the home screen: a smaller picture to move */
  function place() {
    if (ended) return;
    var W = el.clientWidth,
      H = el.clientHeight,
      h = home();
    unit = (1.4 * H) / 844;
    var x0 = Math.max(-1560, CX - Math.max(W / 2 / unit, h.x / h.s) - 8),
      x1 = Math.min(1170, CX + Math.max(W / 2 / unit, (W - h.x) / h.s) + 8);
    fit('.spl-base', x0, CY - h.y / h.s - 8, x1, CY + (H - h.y) / h.s + 8);
    fit('.spl-strings', 226, -5, 390, 580);
    fit('.spl-late', 212, 80, 404, 756);
    if (SP.strings) SP.strings();
  }
  function fit(name, x0, y0, x1, y1) {
    var s = guitar.querySelector(name);
    s.setAttribute('viewBox', [x0, y0, x1 - x0, y1 - y0].join(' '));
    s.style.cssText =
      'left:' + (x0 - CX) * unit + 'px;top:' + (y0 - CY) * unit + 'px;width:' + (x1 - x0) * unit + 'px;height:' + (y1 - y0) * unit + 'px';
  }
  place();
  window.addEventListener('resize', place);
  /* The way out (timings in splash.css): the guitar moves to its place on the home screen while the pick and the
     name fade, then the ring, the chord and the bridge fade in, then the splash fades off the same picture underneath. */
  function end() {
    if (ended) return;
    var h = home(),
      r = guitar.getBoundingClientRect(),
      calm = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
    ended = true;
    window.removeEventListener('resize', place);
    if (!calm) guitar.style.transform = 'translate(' + (h.x - r.left) + 'px,' + (h.y - r.top) + 'px) scale(' + h.s / unit + ')';
    el.classList.add('out');
    setTimeout(
      function () {
        h0.classList.remove('splash');
        el.classList.remove('out');
        document.getElementById('themecolor').setAttribute('content', h0.dataset.tc);
        document.getElementById('statusbar').setAttribute('content', h0.dataset.sb);
        SP.done = true;
      },
      calm ? FADE : EXIT
    );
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
  /* The strum: each string from A up is plucked on its note of the recording and rings down before the guitar moves;
     the low E is not in the chord and stays still. A plucked string is a sum of standing waves between nut and bridge.
     Drawn on a canvas from the paths of the strings picture, which stays as the fallback. */
  (function () {
    var HZ = [0, 6.2, 6.9, 7.6, 8.4, 9.2] /* slow enough to see */,
      SIZE = 2.6 /* the chord is played softly */,
      RING = 760,
      NUT = -300,
      LEN = 990,
      PLUCK = 0.68;
    if (window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    var pic = guitar.querySelector('.spl-strings'),
      edge = new Path2D(pic.querySelector('clipPath path').getAttribute('d')),
      lines = [].map.call(pic.querySelectorAll('g path'), function (p) {
        return {
          x: +p.getAttribute('d').slice(1).split(' ')[0],
          w: +p.getAttribute('stroke-width'),
          c: p.getAttribute('stroke'),
          o: +p.getAttribute('opacity')
        };
      }),
      cv = document.createElement('canvas'),
      cx = cv.getContext('2d'),
      wave = [];
    if (!cx) return;
    for (var n = 1; n < 5; n++) wave.push((Math.sin(n * Math.PI * PLUCK) / (n * n)) * SIZE);
    cv.className = 'spl-strings';
    function size() {
      var k = unit * Math.min(window.devicePixelRatio || 1, 3);
      cv.width = Math.round(164 * k);
      cv.height = Math.round(585 * k);
      cx.setTransform(k, 0, 0, k, -226 * k, 5 * k);
      cx.clip(edge);
      draw(SP.started ? performance.now() - SP.start : 0);
    }
    /* sideways offset of string i at height y */
    function off(i, y, t) {
      var s = (t - NOTES[i]) / 1000,
        u = (Math.PI * (y - NUT)) / LEN,
        d = 0;
      for (var n = 1; n < 5; n++) d += wave[n - 1] * Math.sin(n * u) * Math.cos(6.2832 * HZ[i] * n * s) * Math.exp((-n * s * 1000) / RING);
      /* the pluck itself takes a moment, and everything is at rest before the guitar moves */
      return d * Math.min(1, s / 0.03) * Math.min(1, Math.max(0, (REST - t) / 500));
    }
    /* the blur the eye sees round a moving string: as wide as its swing */
    function blur(i, L, t) {
      var a = wave[0] * Math.exp((NOTES[i] - t) / RING) * Math.min(1, (t - NOTES[i]) / 30) * Math.min(1, (REST - t) / 500),
        y;
      cx.globalAlpha = 0.16;
      cx.fillStyle = L.c;
      cx.beginPath();
      for (y = -5; y <= 580; y += 15) cx.lineTo(L.x - L.w / 2 - a * Math.sin((Math.PI * (y - NUT)) / LEN), y);
      for (y = 580; y >= -5; y -= 15) cx.lineTo(L.x + L.w / 2 + a * Math.sin((Math.PI * (y - NUT)) / LEN), y);
      cx.fill();
    }
    function draw(t) {
      cx.clearRect(200, -10, 220, 600);
      for (var l = 0; l < lines.length; l++) {
        var L = lines[l],
          i = l >> 1 /* shadow, then string */,
          moving = NOTES[i] !== null && t > NOTES[i] && t < REST;
        if (moving && l % 2) blur(i, L, t);
        cx.globalAlpha = L.o;
        cx.strokeStyle = L.c;
        cx.lineWidth = L.w;
        cx.beginPath();
        cx.moveTo(L.x + (moving ? off(i, -5, t) : 0), -5);
        if (moving) for (var y = 10; y <= 580; y += 15) cx.lineTo(L.x + off(i, y, t), y);
        else cx.lineTo(L.x, 580);
        cx.stroke();
      }
    }
    guitar.replaceChild(cv, pic);
    SP.strings = size;
    place();
    (function frame() {
      var t = performance.now() - SP.start;
      if (t > NOTES[1]) draw(t);
      if (t < REST && !ended) requestAnimationFrame(frame);
    })();
  })();
  /* Ripple: a water wave runs through the pick from upper left to lower right, in step with the strum, and bends its
   outline (refraction-style displacement). The wordmark is a separate SVG and is left alone.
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
    var N = W * H;
    /* one path of the pick: its coverage per pixel, and its colour */
    function layer(path) {
      var css = getComputedStyle(path),
        shape = new Path2D(path.getAttribute('d')),
        own = document.createElement('canvas'),
        c = own.getContext('2d');
      own.width = W;
      own.height = H;
      c.setTransform(sc, 0, 0, sc, pad - vb[0] * sc, pad - vb[1] * sc);
      c.fillStyle = css.fill;
      c.fill(shape);
      if (css.stroke !== 'none') {
        c.strokeStyle = css.stroke;
        c.lineWidth = parseFloat(css.strokeWidth);
        c.lineJoin = 'round';
        c.stroke(shape);
      }
      var d = c.getImageData(0, 0, W, H).data,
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
    var LAM = 0.17 * S,
      WID = 0.11 * S,
      AMP = 0.02 * S;
    /* Where the wave is at time t, along the diagonal: it reaches the place where each string runs under the top of the
       pick as that string is plucked, and leaves at the speed of the strum. */
    function front(t) {
      var i = t < NOTES[2] ? 1 : t < NOTES[3] ? 2 : t < NOTES[4] ? 3 : 4,
        k = (t - NOTES[i]) / (NOTES[i + 1] - NOTES[i]);
      if (t > NOTES[5]) {
        i = 5;
        k = ((t - NOTES[5]) * 4) / (NOTES[5] - NOTES[1]);
      }
      return ((W + H) / 2 - (ch * dpr) / 2 + (246 + 24.6 * (i + k) - CX) * unit * dpr) * R2;
    }
    /* how strong it is: each pluck gives it a push */
    function push(t) {
      var p = 0;
      for (var i = 1; i < 6; i++) if (t > NOTES[i]) p = Math.max(p, Math.min(1, (t - NOTES[i]) / 40) * Math.exp((NOTES[i] - t) / 160));
      return Math.min(1, (t - NOTES[1]) / 50) * (0.8 + 0.6 * p) * Math.min(1, Math.max(0, (REST - t) / 200));
    }
    box.replaceChild(cv, svg);
    function frame() {
      if (window.tnSplash.settled) return;
      var t = performance.now() - window.tnSplash.start;
      if (t >= NOTES[1] && t <= REST) {
        var c = front(t),
          amp = AMP * push(t);
        for (var s = 0; s < L; s++) {
          var u = s * R2 - c,
            g = Math.exp(-(u / WID) * (u / WID));
          if (g < 0.004) {
            TX[s] = TY[s] = 0;
            continue;
          }
          var ph = (6.2832 * u) / LAM,
            d = amp * g * Math.cos(ph);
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
      } else if (t > REST && !window.tnSplash.settled) {
        still();
        window.tnSplash.settled = true;
      } else if (t < NOTES[1] && !window.tnSplash.drawn) {
        still();
        window.tnSplash.drawn = true;
      }
      requestAnimationFrame(frame);
    }
    frame();
  } catch (e) {}
})();
