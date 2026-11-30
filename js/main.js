(function () {
  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var lenis = null;
  if (!reduce && window.Lenis) {
    lenis = new window.Lenis({ lerp: 0.12, smoothWheel: true });
    var raf = function (t) { lenis.raf(t); requestAnimationFrame(raf); };
    requestAnimationFrame(raf);
  }
  // In-page anchors (incl. "/#work" while on home)
  document.querySelectorAll('a[href^="#"], a[href^="/#"]').forEach(function (a) {
    a.addEventListener('click', function (e) {
      var href = a.getAttribute('href');
      if (href.indexOf('/#') === 0 && location.pathname !== '/') return;
      var hash = href.replace(/^\//, '');
      var el = document.querySelector(hash);
      if (!el) return;
      e.preventDefault();
      if (lenis) lenis.scrollTo(el); else el.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth' });
      history.replaceState(null, '', hash);
    });
  });

  // Reveal on scroll
  var revealEls = document.querySelectorAll('[data-reveal]');
  if (window.IntersectionObserver) {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) { if (en.isIntersecting) { en.target.classList.add('in'); io.unobserve(en.target); } });
    }, { rootMargin: '0px 0px -8% 0px', threshold: 0.08 });
    revealEls.forEach(function (el) { io.observe(el); });
  } else {
    revealEls.forEach(function (el) { el.classList.add('in'); });
  }
  requestAnimationFrame(function () { document.body.classList.add('is-ready'); });
  window.tbReady = true; // tells the <head> watchdog that animations are wired up

  // Preview videos: hover on desktop, in-view on touch
  var fine = window.matchMedia('(hover: hover) and (pointer: fine)').matches;
  document.querySelectorAll('video[data-preview]').forEach(function (v) {
    if (reduce) return;
    var card = v.closest('a') || v;
    if (fine) {
      card.addEventListener('mouseenter', function () { v.play().catch(function () {}); });
      card.addEventListener('mouseleave', function () { v.pause(); });
    } else {
      new IntersectionObserver(function (en) { en[0].isIntersecting ? v.play().catch(function () {}) : v.pause(); }, { threshold: 0.5 }).observe(v);
    }
  });
})();

// ───────── Hero intro: canvas port of motion/hero.jsx (5 s, plays on each load, ends on the poster frame) ─────────
// Drawn with code instead of a <video>, so autoplay rules, Low Power Mode, data saver and in-app browsers can't block it.
(function () {
  var DUR = 5.0;
  var C = { paper: '#EFECE6', cobalt: '#2C62D6', sky: '#8DB7F0', pink: '#F59AC6', rose: '#EC5A92', yellow: '#F8CD45', orange: '#F39A16', ink: '#141414' };
  var WORKS = ['prozorini', 'oakley', 'intercos', 'woof', 'moncler-aman', 'gessi', 'colnago'];

  // AE keyframe with zero speed + influences  =>  cubic-bezier(out, 0, 1 - in, 1)
  function bez(x1, x2) {
    return function (x) {
      var lo = 0, hi = 1, t = x;
      for (var i = 0; i < 24; i++) {
        var cx = 3 * (1 - t) * (1 - t) * t * x1 + 3 * (1 - t) * t * t * x2 + t * t * t;
        if (Math.abs(cx - x) < 1e-5) break;
        if (cx < x) lo = t; else hi = t;
        t = (lo + hi) / 2;
      }
      return 3 * (1 - t) * t * t + t * t * t;
    };
  }
  // track([[time, value, inInfluence, outInfluence], ...]) -> f(t)
  function track(keys) {
    var segs = [];
    for (var i = 0; i < keys.length - 1; i++) segs.push(bez(keys[i][3] / 100, 1 - keys[i + 1][2] / 100));
    return function (t) {
      if (t <= keys[0][0]) return keys[0][1];
      var last = keys[keys.length - 1];
      if (t >= last[0]) return last[1];
      for (var i = 0; i < keys.length - 1; i++) {
        var a = keys[i], b = keys[i + 1];
        if (t < b[0]) {
          var e = segs[i]((t - a[0]) / (b[0] - a[0]));
          if (typeof a[1] === 'number') return a[1] + (b[1] - a[1]) * e;
          return [a[1][0] + (b[1][0] - a[1][0]) * e, a[1][1] + (b[1][1] - a[1][1]) * e];
        }
      }
      return last[1];
    };
  }
  function popScale(t0, dur) { return track([[t0, 0, 20, 85], [t0 + dur * 0.7, 103, 70, 70], [t0 + dur, 100, 85, 20]]); }
  function popRot(t0, rot, dur) { return track([[t0, rot - 30, 20, 85], [t0 + dur, rot, 90, 20]]); }

  // Shape painters (comp px, centred on 0,0)
  function paintRound(ctx, size, col, n) {
    var pw = size * 0.42, ph = size * 0.56;
    ctx.fillStyle = col; ctx.beginPath();
    for (var i = 0; i < n; i++) {
      var a = i * 2 * Math.PI / n, cx = Math.sin(a) * ph / 2, cy = -Math.cos(a) * ph / 2;
      ctx.moveTo(cx + Math.cos(a) * pw / 2, cy + Math.sin(a) * pw / 2);
      ctx.ellipse(cx, cy, pw / 2, ph / 2, a, 0, Math.PI * 2);
    }
    ctx.fill(); // the AE centre disc sits under the petals, so it is never visible
  }
  function paintStar(ctx, size, col, n) {
    var h = size, r = size * 0.1;
    ctx.fillStyle = col;
    for (var i = 0; i < n; i++) {
      ctx.save(); ctx.rotate(i * Math.PI / n); ctx.beginPath();
      ctx.moveTo(-r, -h / 2 + r); ctx.arc(0, -h / 2 + r, r, Math.PI, 0); ctx.lineTo(r, h / 2 - r); ctx.arc(0, h / 2 - r, r, 0, Math.PI); ctx.closePath();
      ctx.fill(); ctx.restore();
    }
  }
  function paintBlob(ctx, size, col) {
    ctx.fillStyle = col; ctx.beginPath();
    ctx.ellipse(0, 0, size / 2, size * 0.43, 0, 0, Math.PI * 2);
    ctx.moveTo(size * 0.58, size * 0.06);
    ctx.ellipse(size * 0.18, size * 0.06, size * 0.4, size * 0.45, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  function paintCircle(ctx, d, col) { ctx.fillStyle = col; ctx.beginPath(); ctx.arc(0, 0, d / 2, 0, Math.PI * 2); ctx.fill(); }

  // Scene = layers bottom -> top: { in, out, pos(t), rot(t), scale(t), draw(ctx, t) }
  function buildScene(W, H, land, img) {
    var u = Math.min(W, H) / 100, L = [];
    function K(v) { return function () { return v; }; }
    function add(o) { o.rot = o.rot || K(0); o.scale = o.scale || K(100); L.push(o); }
    function shapeFn(kind, size, col, n) {
      if (kind === 'round') return function (c) { paintRound(c, size, col, n); };
      if (kind === 'star') return function (c) { paintStar(c, size, col, n); };
      return function (c) { paintBlob(c, size, col); };
    }
    function spun(rotF, speed) { return function (t) { return rotF(t) + t * speed; }; }
    function trimF(t0, t1) { return track([[t0, 0, 20, 80], [t1, 100, 85, 20]]); }
    function strokeArc(r, a0, a1, width, trim) {
      return function (c, t) {
        var p = trim(t) / 100; if (p <= 0) return;
        c.strokeStyle = C.ink; c.lineWidth = width; c.lineCap = 'round'; c.beginPath();
        c.arc(0, 0, r, a0 * Math.PI / 180, (a0 + (a1 - a0) * p) * Math.PI / 180); c.stroke();
      };
    }
    function strokeLine(len, width, trim) {
      return function (c, t) {
        var p = trim(t) / 100; if (p <= 0) return;
        c.strokeStyle = C.ink; c.lineWidth = width; c.lineCap = 'round'; c.beginPath();
        c.moveTo(-len / 2, 0); c.lineTo(-len / 2 + len * p, 0); c.stroke();
      };
    }
    function card(name, h) {
      return function (c) { var im = img[name]; if (!im || !im.ok) return; var w = h * im.naturalWidth / im.naturalHeight; c.drawImage(im, -w / 2, -h / 2, w, h); };
    }
    function at(fx, fy) { return K([W * fx, H * fy]); }

    // Scene A: flowers burst (0 - 1.75)
    var A = land ? [
      ['round', 0.12, 0.26, 40, C.cobalt, 6, 0.00], ['star', 0.86, 0.74, 40, C.orange, 4, 0.08],
      ['round', 0.50, 0.55, 32, C.pink, 5, 0.16], ['star', 0.78, 0.20, 26, C.sky, 5, 0.22],
      ['round', 0.26, 0.86, 30, C.yellow, 6, 0.12], ['blob', 0.63, 0.92, 22, C.rose, 0, 0.26],
      ['round', 0.38, 0.30, 15, C.cobalt, 5, 0.30], ['blob', 0.95, 0.40, 16, C.pink, 0, 0.34]
    ] : [
      ['round', 0.18, 0.14, 40, C.cobalt, 6, 0.00], ['star', 0.82, 0.86, 44, C.orange, 4, 0.08],
      ['round', 0.55, 0.48, 36, C.pink, 5, 0.16], ['star', 0.82, 0.22, 28, C.sky, 5, 0.22],
      ['round', 0.22, 0.78, 32, C.yellow, 6, 0.12], ['blob', 0.60, 0.95, 24, C.rose, 0, 0.26],
      ['round', 0.30, 0.38, 16, C.cobalt, 5, 0.30], ['blob', 0.92, 0.55, 16, C.pink, 0, 0.34]
    ];
    A.forEach(function (d, i) {
      var t0 = d[6] * 1.3, rot = (i % 2 ? 1 : -1) * 15;
      add({ in: 0, out: 1.75, pos: at(d[1], d[2]), scale: popScale(t0, 0.85), rot: spun(popRot(t0, rot, 0.85), i % 2 ? 9 : -7), draw: shapeFn(d[0], d[3] * u, d[4], d[5]) });
    });
    add({ in: 0, out: 1.75, pos: at(land ? 0.30 : 0.36, land ? 0.42 : 0.30), draw: strokeArc(9 * u, 200, 330, 1.6 * u, trimF(0.3, 1.1)) });
    for (var j = 0; j < 3; j++)
      add({ in: 0, out: 1.75, pos: at((land ? 0.70 : 0.74) + j * 0.02, (land ? 0.46 : 0.62) - j * 0.012), rot: K(-60 + j * 25), draw: strokeLine(5 * u, 1.6 * u, trimF(0.55 + j * 0.08, 0.9 + j * 0.08)) });

    // Wipe 1: pink fills, paper reveals
    var big = Math.sqrt(W * W + H * H) * 1.15;
    function wipe(t0, t1) { return track([[t0, 0, 30, 75], [t1, 100, 75, 30]]); }
    add({ in: 1.15, out: 2.2, pos: at(0.55, 0.6), scale: wipe(1.15, 1.7), draw: shapeFn('blob', big, C.pink) });
    add({ in: 1.7, out: 3.95, pos: at(0.45, 0.45), scale: wipe(1.7, 2.2), draw: function (c) { paintCircle(c, big, C.paper); } });

    // Scene B: works float among flowers
    var Bf = land ? [['star', 0.08, 0.80, 30, C.sky, 5], ['round', 0.93, 0.14, 26, C.yellow, 6], ['round', 0.46, 0.92, 22, C.rose, 5], ['star', 0.60, 0.10, 20, C.orange, 4]]
      : [['star', 0.10, 0.62, 30, C.sky, 5], ['round', 0.90, 0.40, 26, C.yellow, 6], ['round', 0.50, 0.06, 22, C.rose, 5], ['star', 0.12, 0.98, 24, C.orange, 4]];
    Bf.forEach(function (e, b) {
      var t0 = 1.8 + b * 0.09;
      add({ in: 1.7, out: 3.95, pos: at(e[1], e[2]), scale: popScale(t0, 0.8), rot: spun(popRot(t0, 0, 0.8), b % 2 ? 8 : -8), draw: shapeFn(e[0], e[3] * u, e[4], e[5]) });
    });
    var cards = land ? [[0.10, 0.30, -12], [0.29, 0.70, 8], [0.44, 0.27, -5], [0.60, 0.72, 9], [0.75, 0.30, -10], [0.91, 0.68, 6], [0.50, 0.50, 3]]
      : [[0.26, 0.14, -10], [0.74, 0.24, 8], [0.30, 0.40, 6], [0.72, 0.53, -7], [0.28, 0.68, -5], [0.74, 0.82, 9], [0.48, 0.93, -4]];
    var cardH = land ? H * 0.40 : H * 0.20;
    WORKS.forEach(function (name, c) {
      var p = cards[c], tx = W * p[0], ty = H * p[1];
      var dx = (p[0] - 0.5) * W * 0.9 + (p[0] < 0.5 ? -W * 0.25 : W * 0.25), dy = (p[1] - 0.5) * H * 0.6, t0 = 1.75 + c * 0.09;
      add({
        in: t0, out: 3.95,
        pos: track([[t0, [tx + dx, ty + dy], 20, 90], [t0 + 0.9, [tx, ty], 90, 45], [3.95, [tx + (p[0] - 0.5) * W * 0.05, ty - H * 0.025], 45, 20]]),
        rot: track([[t0, p[2] * 2.5, 20, 90], [t0 + 0.9, p[2], 90, 45], [3.95, p[2] * 1.2, 45, 20]]),
        draw: card(name, cardH)
      });
    });
    for (var m = 0; m < 2; m++)
      add({ in: 1.7, out: 3.95, pos: at(land ? (m ? 0.83 : 0.20) : (m ? 0.86 : 0.16), land ? (m ? 0.50 : 0.52) : (m ? 0.34 : 0.50)), rot: K(m ? -50 : 40), draw: strokeLine(5 * u, 1.6 * u, trimF(2.3 + m * 0.12, 2.65 + m * 0.12)) });

    // Wipe 2: yellow flower fills, paper reveals
    add({ in: 3.4, out: 4.45, pos: at(0.5, 0.5), scale: wipe(3.4, 3.95), rot: track([[3.4, -45, 30, 75], [3.95, 0, 75, 30]]), draw: shapeFn('round', big * 1.1, C.yellow, 6) });
    add({ in: 3.95, out: DUR + 1, pos: at(land ? 0.3 : 0.5, land ? 0.5 : 0.75), scale: wipe(3.95, 4.45), draw: function (c) { paintCircle(c, big, C.paper); } });

    // Final: back flowers, two works, squiggle, front flowers (text side stays empty)
    var F = land ? [
      ['round', 0.80, 0.27, 38, C.cobalt, 6, 3.95, 0], ['star', 0.84, 0.74, 36, C.orange, 4, 4.00, 0],
      ['round', 0.60, 0.82, 24, C.yellow, 6, 4.05, 0], ['star', 0.56, 0.16, 18, C.sky, 5, 4.08, 0],
      ['round', 0.70, 0.60, 17, C.pink, 5, 4.20, 1], ['blob', 0.90, 0.43, 12, C.rose, 0, 4.16, 1],
      ['round', 0.90, 0.12, 11, C.pink, 5, 4.24, 1]
    ] : [
      ['round', 0.24, 0.115, 34, C.cobalt, 6, 3.95, 0], ['star', 0.76, 0.30, 36, C.orange, 4, 4.00, 0],
      ['round', 0.80, 0.085, 22, C.yellow, 6, 4.05, 0], ['star', 0.14, 0.36, 18, C.sky, 5, 4.08, 0],
      ['round', 0.42, 0.355, 16, C.pink, 5, 4.20, 1], ['blob', 0.87, 0.175, 12, C.rose, 0, 4.16, 1]
    ];
    var finals = land ? [['woof', 0.66, 0.43, -8, 0.44], ['moncler-aman', 0.81, 0.55, 7, 0.44]] : [['woof', 0.36, 0.205, -8, 0.20], ['moncler-aman', 0.64, 0.245, 7, 0.20]];
    function flower(g, q) { return { in: 3.95, out: DUR + 1, pos: at(g[1], g[2]), scale: popScale(g[6], 0.6), rot: popRot(g[6], (q % 2 ? 1 : -1) * 12, 0.6), draw: shapeFn(g[0], g[3] * u, g[4], g[5]) }; }
    F.forEach(function (g, q) { if (!g[7]) add(flower(g, q)); });
    finals.forEach(function (fc, k) {
      var x = W * fc[1], y = H * fc[2], t0 = 4.05 + k * 0.08;
      add({ in: t0, out: DUR + 1, pos: track([[t0, [x + W * 0.2, y + H * 0.3], 20, 90], [4.6, [x, y], 92, 20]]), rot: track([[t0, fc[3] + 20, 20, 90], [4.6, fc[3], 92, 20]]), draw: card(fc[0], H * fc[4]) });
    });
    add({ in: 3.95, out: DUR + 1, pos: at(land ? 0.61 : 0.58, land ? 0.31 : 0.12), draw: strokeArc(7 * u, 160, 300, 1.5 * u, trimF(4.2, 4.6)) });
    F.forEach(function (g, q) { if (g[7]) add(flower(g, q)); });
    return L;
  }

  function render(ctx, scene, W, H, t) {
    ctx.fillStyle = C.paper; ctx.fillRect(0, 0, W, H);
    for (var i = 0; i < scene.length; i++) {
      var l = scene[i];
      if (t < l.in || t >= l.out) continue;
      var s = l.scale(t) / 100; if (s <= 0) continue;
      var p = l.pos(t);
      ctx.save(); ctx.translate(p[0], p[1]); ctx.rotate(l.rot(t) * Math.PI / 180); ctx.scale(s, s);
      l.draw(ctx, t);
      ctx.restore();
    }
  }

  function loadImages(base) {
    var img = {};
    var all = WORKS.map(function (n) {
      return new Promise(function (res) {
        var im = new Image(); img[n] = im;
        im.onload = function () { im.ok = true; res(); };
        im.onerror = function () { res(); };
        im.src = base + n + '.webp';
      });
    });
    return { img: img, ready: Promise.all(all) };
  }

  // Dev hook (scripts/intro-poster.mjs): full-res still of any moment -> PNG data URL
  window.tbIntroFrame = function (t, port, base) {
    var W = port ? 1080 : 1920, H = port ? 2160 : 1080, imgs = loadImages(base);
    return imgs.ready.then(function () {
      var c = document.createElement('canvas'); c.width = W; c.height = H;
      var x = c.getContext('2d'); x.imageSmoothingQuality = 'high';
      render(x, buildScene(W, H, !port, imgs.img), W, H, t);
      return c.toDataURL('image/png');
    });
  };

  var hero = document.querySelector('[data-hero]');
  if (!hero) return;
  var cv = hero.querySelector('canvas.hero-video');
  var replay = hero.querySelector('.hero-replay');
  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  function release() { hero.classList.remove('hold'); }
  function showPoster() { hero.classList.remove('intro'); if (cv) cv.classList.remove('on'); }
  var ctx = null;
  try { ctx = cv && cv.getContext('2d'); } catch (e) {}
  // Skip only when the visitor asked for less motion, or landed on a #section further down
  if (!ctx || reduce || location.hash) { release(); return; }

  var port = window.matchMedia('(max-aspect-ratio: 4/5)').matches;
  var W = port ? 1080 : 1920, H = port ? 2160 : 1080;
  var imgs = loadImages(cv.getAttribute('data-src'));
  var scene = buildScene(W, H, !port, imgs.img);
  hero.classList.add('hold', 'intro');

  function play() {
    // Backing store sized to what is on screen (object-fit: cover), capped at comp size and 2x DPR
    var r = cv.getBoundingClientRect(), dpr = Math.min(window.devicePixelRatio || 1, 2);
    var k = Math.min(1, Math.max(r.width / W, r.height / H) * dpr) || 0.5;
    cv.width = Math.round(W * k); cv.height = Math.round(H * k);
    ctx.setTransform(k, 0, 0, k, 0, 0); ctx.imageSmoothingQuality = 'high';
    hero.classList.add('hold', 'intro');
    var t = 0, last = null, started = false, done = false, released = false;
    function abort() { done = true; release(); showPoster(); }
    var failsafe = setTimeout(function () { if (!started) abort(); }, 2500); // no frame drawn (e.g. background tab) -> just show the page
    function frame(now) {
      if (done) return;
      try {
        // Real-time clock, but at most 50 ms per frame: a hiccup slows the intro down instead of skipping it
        t += last === null ? 0 : Math.min((now - last) / 1000, 0.05); last = now;
        render(ctx, scene, W, H, Math.min(t, DUR));
        if (!started) { started = true; clearTimeout(failsafe); cv.classList.add('on'); }
        if (!released && t > DUR - 0.45) { released = true; release(); }
        if (t >= DUR) { done = true; showPoster(); if (replay) replay.hidden = false; return; }
        requestAnimationFrame(frame);
      } catch (e) { abort(); }
    }
    requestAnimationFrame(frame);
  }

  // Card images (~140 KB) appear at 1.75 s: wait for them up to 1.2 s, then start regardless
  var go = false;
  function start() { if (!go) { go = true; play(); } }
  imgs.ready.then(start);
  setTimeout(start, 1200);
  if (replay) replay.addEventListener('click', function () { replay.hidden = true; play(); });
})();

// ───────── Email links: Gmail compose on desktop (no mail app needed), mailto on phones; copy address ─────────
(function () {
  var toast;
  function say(msg) {
    if (!toast) { toast = document.createElement('div'); toast.className = 'toast'; toast.setAttribute('role', 'status'); document.body.appendChild(toast); }
    toast.textContent = msg; toast.classList.add('on');
    clearTimeout(say.t); say.t = setTimeout(function () { toast.classList.remove('on'); }, 2600);
  }
  var desktop = window.matchMedia('(hover: hover) and (pointer: fine)').matches && !/Android|iPhone|iPad|iPod/i.test(navigator.userAgent);
  document.querySelectorAll('a[data-email]').forEach(function (a) {
    a.addEventListener('click', function (e) {
      var email = a.getAttribute('data-email');
      try { navigator.clipboard && navigator.clipboard.writeText(email); } catch (err) {}
      if (!desktop) return; // phones: mailto opens the mail app (Gmail etc.)
      e.preventDefault();
      var url = 'https://mail.google.com/mail/?view=cm&fs=1&to=' + encodeURIComponent(email);
      window.open(url, '_blank', 'noopener');
      say('Opening Gmail · ' + email + ' copied');
    });
  });
})();

// ───────── Reel (Design Drop × Gessi): autoplay muted in view; button shows the CURRENT sound state ─────────
(function () {
  document.querySelectorAll('video.reel').forEach(function (v) {
    var btn = v.parentElement.querySelector('.reel-sound');
    function sync() {
      if (!btn) return;
      var on = !v.muted && v.volume > 0;
      btn.textContent = on ? '🔊 Sound on' : '🔇 Sound off';
      btn.setAttribute('aria-pressed', String(on));
      btn.setAttribute('aria-label', on ? 'Sound is on. Mute the reel' : 'Sound is off. Turn on sound');
    }
    v.muted = true; sync();
    new IntersectionObserver(function (en) { en[0].isIntersecting ? v.play().catch(function () {}) : v.pause(); }, { threshold: 0.35 }).observe(v);
    if (btn) btn.addEventListener('click', function () {
      v.muted = !v.muted;
      if (!v.muted && v.volume === 0) v.volume = 1;
      if (!v.muted) v.play().catch(function () {});
      sync();
    });
    v.addEventListener('volumechange', sync);
  });
})();

// ───────── Arriving with a hash (e.g. "All work" → /#work): land on the section reliably on phones ─────────
(function () {
  if (!location.hash) return;
  var id = decodeURIComponent(location.hash.slice(1));
  var go = function () { var el = document.getElementById(id); if (el) window.scrollTo(0, el.getBoundingClientRect().top + window.scrollY); };
  if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
  go(); requestAnimationFrame(go); setTimeout(go, 250); window.addEventListener('load', function () { setTimeout(go, 50); });
})();
