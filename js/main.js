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
  var io = new IntersectionObserver(function (entries) {
    entries.forEach(function (en) { if (en.isIntersecting) { en.target.classList.add('in'); io.unobserve(en.target); } });
  }, { rootMargin: '0px 0px -8% 0px', threshold: 0.08 });
  document.querySelectorAll('[data-reveal]').forEach(function (el) { io.observe(el); });
  requestAnimationFrame(function () { document.body.classList.add('is-ready'); });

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

// ───────── Hero intro video (≈4.6 s, plays once, ends on the poster frame) ─────────
(function () {
  var hero = document.querySelector('[data-hero]');
  if (!hero) return;
  var v = hero.querySelector('.hero-video');
  var replay = hero.querySelector('.hero-replay');
  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var saveData = navigator.connection && (navigator.connection.saveData || /2g/.test(navigator.connection.effectiveType || ''));
  var seen = false;
  try { seen = sessionStorage.getItem('tb-intro') === '1'; } catch (e) {}
  function release() { hero.classList.remove('hold'); }
  function showPoster() { hero.classList.remove('intro'); }
  if (!v || reduce || saveData || seen) { release(); return; }

  hero.classList.add('hold', 'intro');
  var failsafe = setTimeout(function () { release(); showPoster(); }, 6000); // never keep text hidden longer than 6 s
  var port = window.matchMedia('(max-aspect-ratio: 4/5)').matches;
  var base = port ? v.dataset.port : v.dataset.land;
  var canWebm = v.canPlayType('video/webm; codecs="vp9"');
  v.src = base + (canWebm ? '.webm' : '.mp4');
  v.preload = 'auto';
  v.addEventListener('playing', function () { v.classList.add('on'); });
  v.addEventListener('timeupdate', function () {
    if (v.currentTime > v.duration - 0.45) { clearTimeout(failsafe); release(); }
  });
  v.addEventListener('ended', function () {
    release(); showPoster();
    v.classList.remove('on'); // hand over to the identical poster frame
    try { sessionStorage.setItem('tb-intro', '1'); } catch (e) {}
    if (replay) replay.hidden = false;
  });
  v.addEventListener('error', function () { clearTimeout(failsafe); release(); showPoster(); });
  var p = v.play();
  if (p && p.catch) p.catch(function () { clearTimeout(failsafe); release(); showPoster(); });
  if (replay) replay.addEventListener('click', function () {
    replay.hidden = true; hero.classList.add('intro'); v.currentTime = 0; v.play().then(function () { v.classList.add('on'); });
  });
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
