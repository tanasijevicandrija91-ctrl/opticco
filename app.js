(function () {
  var root = document.documentElement;
  var bar = document.getElementById('bar');
  var btn = bar.querySelector('.menu-btn');
  var menu = document.getElementById('menu');
  var main = document.getElementById('main');
  var hero = document.querySelector('.hero');
  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var finePointer = window.matchMedia('(hover: hover) and (pointer: fine)').matches;
  var $$ = function (sel, el) { return Array.prototype.slice.call((el || document).querySelectorAll(sel)); };

  /* ---------- Full-screen menu ---------- */
  var links = $$('.menu-links a', menu), linkList = menu.querySelector('.menu-links');
  var lastFocus = null, closeTimer = null;
  var isOpen = function () { return menu.classList.contains('is-open'); };
  var setActive = function (i) {
    links.forEach(function (l, j) { l.classList.toggle('is-active', j === i); });
    linkList.classList.toggle('has-active', i > -1);
  };
  var open = function () {
    clearTimeout(closeTimer);
    lastFocus = document.activeElement;
    menu.hidden = false;
    menu.getBoundingClientRect();                       // commit the closed state before animating
    requestAnimationFrame(function () { menu.classList.add('is-open'); root.classList.add('menu-open'); syncBar(); });
    btn.setAttribute('aria-expanded', 'true');
    btn.setAttribute('aria-label', 'Close menu');
    main.inert = true;
    root.style.overflow = 'hidden';
    setTimeout(function () { if (links[0]) links[0].focus({ preventScroll: true }); }, reduce ? 0 : 600);
  };
  var close = function (instant, keepFocus) {
    menu.classList.remove('is-open');
    root.classList.remove('menu-open');
    btn.setAttribute('aria-expanded', 'false');
    btn.setAttribute('aria-label', 'Open menu');
    main.inert = false;
    root.style.overflow = '';
    closeTimer = setTimeout(function () { if (!isOpen()) { menu.hidden = true; setActive(-1); } }, instant || reduce ? 0 : 950);
    if (!keepFocus) (lastFocus && document.body.contains(lastFocus) ? lastFocus : btn).focus({ preventScroll: true });
    syncBar();
  };
  btn.addEventListener('click', function () { isOpen() ? close() : open(); });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && isOpen()) close(); });
  linkList.addEventListener('pointerleave', function () {
    var f = links.indexOf(document.activeElement);
    setActive(f > -1 && links[f].matches(':focus-visible') ? f : -1);
  });
  links.forEach(function (a, i) {
    a.addEventListener('pointerenter', function () { setActive(i); });
    a.addEventListener('focus', function () { if (a.matches(':focus-visible')) setActive(i); });
    a.addEventListener('blur', function () { if (!linkList.matches(':hover')) setActive(-1); });
  });
  /* a menu link closes the menu, then the page glides to the section while the curtains lift */
  var goTo = function (hash) {
    var t = hash && document.querySelector(hash);
    if (!t) return;
    t.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' });
    if (history.replaceState) history.replaceState(null, '', hash);
  };
  links.concat($$('.menu-cta', menu)).forEach(function (a) {
    a.addEventListener('click', function (e) {
      e.preventDefault();
      var hash = a.getAttribute('href');
      close(false, true);
      setTimeout(function () { goTo(hash); }, reduce ? 0 : 280);
    });
  });
  /* going back to desktop width with the menu open: just close it */
  var desk = window.matchMedia('(min-width: 1025px)');
  var onDesk = function () { if (desk.matches && isOpen()) close(true); };
  if (desk.addEventListener) desk.addEventListener('change', onDesk); else desk.addListener(onDesk);

  /* ---------- Bar: light glass over light sections, logo switches with it ---------- */
  var themed = $$('[data-theme]');
  var syncBar = function () {
    var y = bar.getBoundingClientRect().top + bar.offsetHeight / 2, light = false;
    themed.forEach(function (s) { var r = s.getBoundingClientRect(); if (r.top <= y && r.bottom > y) light = s.dataset.theme === 'light'; });
    bar.classList.toggle('on-light', light && !isOpen());
  };

  /* ---------- Bar links: sliding glass pill on hover, dot on the section in view ---------- */
  var navWrap = bar.querySelector('.bar-links'), pill = navWrap.querySelector('.hover-pill');
  var navLinks = $$('a', navWrap);
  var pillTo = function (a) {
    if (!a) { pill.classList.remove('on'); return; }
    if (!pill.classList.contains('on')) {             // first hover: appear in place, don't slide in from the left
      pill.style.transition = 'none';
      pill.style.left = a.offsetLeft + 'px'; pill.style.width = a.offsetWidth + 'px';
      pill.getBoundingClientRect(); pill.style.transition = '';
    }
    pill.style.left = a.offsetLeft + 'px'; pill.style.width = a.offsetWidth + 'px';
    pill.classList.add('on');
  };
  navLinks.forEach(function (a) {
    a.addEventListener('pointerenter', function () { pillTo(a); });
    a.addEventListener('focus', function () { pillTo(a); });
    a.addEventListener('blur', function () { if (!navWrap.matches(':hover')) pillTo(null); });
  });
  navWrap.addEventListener('pointerleave', function () { pillTo(null); });
  var spyTargets = navLinks.map(function (a) { return document.querySelector(a.getAttribute('href')); });
  var spy = function () {
    var line = window.innerHeight * 0.4, act = -1;
    spyTargets.forEach(function (s, i) { if (!s) return; var r = s.getBoundingClientRect(); if (r.top <= line && r.bottom > line) act = i; });
    navLinks.forEach(function (a, i) { a.classList.toggle('is-active', i === act); });
  };

  /* ---------- Smoothed scroll for scroll-linked animations ----------
     A mouse wheel moves the page in steps of ~100px; a trackpad moves it continuously. Anything that is
     tied to the scroll position (shot tilt, timeline line, progress bar) follows an eased copy of the
     scroll position instead of the raw one, so it glides the same way with both. The page itself
     scrolls natively; nothing is hijacked. Subscribers get `lag` = how far the eased value trails the
     real one, and add it to a getBoundingClientRect().top to get the eased position. */
  var smooth = (function () {
    var y = window.scrollY, subs = [], raf = 0, last = 0;
    var call = function () { var lag = window.scrollY - y; subs.forEach(function (fn) { fn(lag); }); };
    var frame = function (t) {
      var dt = last ? Math.min(64, t - last) : 16.7; last = t;
      var target = window.scrollY;
      y += (target - y) * (reduce ? 1 : 1 - Math.pow(1 - 0.16, dt / 16.7));   // same feel at 60 and 120 Hz
      if (Math.abs(target - y) < 0.4) y = target;
      call();
      if (y !== target) raf = requestAnimationFrame(frame); else { raf = 0; last = 0; }
    };
    var kick = function () { if (!raf) raf = requestAnimationFrame(frame); };
    window.addEventListener('scroll', kick, { passive: true });
    window.addEventListener('resize', function () { y = window.scrollY; call(); });
    return { add: function (fn) { subs.push(fn); fn(window.scrollY - y); }, refresh: call };
  })();

  /* Off-screen 3D scenes are set up only when they come near the viewport, so the first screen loads with less work */
  var whenNear = function (el, fn) {
    if (!('IntersectionObserver' in window)) { fn(); return; }
    var io = new IntersectionObserver(function (es) { if (es[0].isIntersecting) { io.disconnect(); fn(); } }, { rootMargin: '900px 0px' });
    io.observe(el);
  };

  /* ---------- Product shot: tilted back, straightens as it comes into view ---------- */
  var shot = document.getElementById('shot'), shotTag = shot.querySelector('.tag');
  var tagStatic = window.matchMedia('(max-width: 640px)');
  var tilt = function (lag) {
    if (reduce) return;
    var r = shot.getBoundingClientRect(), vh = window.innerHeight;
    var p = Math.min(1, Math.max(0, (vh - (r.top + lag)) / (vh * 0.85))), e = 1 - Math.pow(1 - p, 2);
    shot.style.transform = 'rotateX(' + (16 * (1 - e)).toFixed(2) + 'deg) scale(' + (0.94 + 0.06 * e).toFixed(4) + ')';
    shotTag.style.transform = tagStatic.matches ? '' : 'translate3d(0,' + (-16 * e).toFixed(1) + 'px,0)';
  };
  smooth.add(tilt);

  /* things that should react at once (no easing) */
  var onScrollFns = [syncBar, spy];
  var ticking = false;
  var onScroll = function () {
    if (ticking) return; ticking = true;
    requestAnimationFrame(function () { ticking = false; onScrollFns.forEach(function (fn) { fn(); }); });
  };
  window.addEventListener('scroll', onScroll, { passive: true });
  window.addEventListener('resize', onScroll);
  syncBar(); spy();

  /* ---------- Assemblies: sticky left column ----------
     The steps on the right are static. The only moving part is the small counter on the left:
     the number follows the step crossing the middle of the screen (with a dead zone so a wheel
     step on the boundary can't make it flicker), and the bar fills on the eased scroll position. */
  var sv = document.querySelector('.sv');
  if (sv) {
    var svItems = $$('.sv-item', sv), svNum = sv.querySelector('.sv-num'), svBar = sv.querySelector('.sv-bar');
    var SV_LINE = 0.55, SV_DEAD = 28, svCur = 0, n = svItems.length;
    var svPick = function () {
      var line = window.innerHeight * SV_LINE, idx = 0;
      svItems.forEach(function (el, j) { var top = el.getBoundingClientRect().top; if (top <= (j <= svCur ? line + SV_DEAD : line - SV_DEAD)) idx = j; });
      if (idx !== svCur) { svCur = idx; svNum.textContent = '0' + (idx + 1); }
    };
    smooth.add(function (lag) {
      var line = window.innerHeight * SV_LINE;
      var a = svItems[0].getBoundingClientRect().top + lag, b = svItems[n - 1].getBoundingClientRect().top + lag;
      var p = Math.max(0, Math.min(1, (line - a) / (b - a || 1)));
      svBar.style.setProperty('--sp', (1 / n + p * (1 - 1 / n)).toFixed(4));
    });
    onScrollFns.push(svPick);
    svPick();

    /* ---------- Assemblies 3D: an optical bench ----------
       Five lenses on posts over an optical breadboard, seen from slightly above. Light leaves a point
       source on the far left, is collimated by the first lens, focused by the fourth, and pulses travel
       along the rays toward the viewer. The camera sways very slowly on its own; no input is used.
       Drawn on a canvas that stays pinned to the screen while the section scrolls over it. */
    (function () {
      var host = sv.querySelector('.sv-bg-pin'), cv = sv.querySelector('.sv-3d');
      if (!host || !cv) return;
      var c = cv.getContext('2d');
      var W = 0, H = 0, D = 1, F = 1, CX = 0, CY = 0, t = 0, last = 0, running = false, inView = false;
      var DIST = 12, TABLE_Y = -1.85, PITCH = -0.4;
      var LENSES = [{ x: -3.5, r: 0.85 }, { x: -1.8, r: 1.1 }, { x: 0, r: 1.25 }, { x: 1.7, r: 1.05 }, { x: 3.1, r: 0.8 }];
      var SRC = [-5.6, 0, 0], FOCUS = [4.4, 0, 0], END_X = 6.2, RB = 0.6;
      var COLS = ['123,63,228', '59,91,255', '18,181,232', '34,197,94', '245,217,10', '255,138,31', '239,68,68', '154,168,255'];
      var rays = [], k, i;
      for (k = 0; k < 8; k++) {
        var th = k / 8 * Math.PI * 2 + 0.25, ry = Math.cos(th) * RB, rz = Math.sin(th) * RB;
        var p2 = [LENSES[3].x, ry, rz], kk = (END_X - FOCUS[0]) / (FOCUS[0] - p2[0]);
        var pts = [SRC, [LENSES[0].x, ry, rz], p2, FOCUS, [END_X, -ry * kk, -rz * kk]], L = [0];
        for (i = 1; i < pts.length; i++) L.push(L[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1], pts[i][2] - pts[i - 1][2]));
        rays.push({ pts: pts, L: L, col: COLS[k] });
      }
      var dots = [];
      for (var gx = -7; gx <= 7.001; gx += 0.5) for (var gz = -3.5; gz <= 3.501; gz += 0.5) dots.push([gx, TABLE_Y, gz]);
      var RING = 44, cosA = [], sinA = [];
      for (i = 0; i <= RING; i++) { cosA.push(Math.cos(i / RING * Math.PI * 2)); sinA.push(Math.sin(i / RING * Math.PI * 2)); }

      var cyw = 1, syw = 0, cp = Math.cos(PITCH), sp = Math.sin(PITCH);
      var P = function (x0, y0, z0) {
        var x = x0 * cyw + z0 * syw, z = -x0 * syw + z0 * cyw;
        var y2 = y0 * cp - z * sp, z2 = y0 * sp + z * cp + DIST, s = F / z2;
        return [CX + x * s, CY - y2 * s, z2, s];
      };
      var along = function (ray, d) {                 // point at distance d along a ray (3D)
        var L = ray.L, p = ray.pts, j = 1;
        if (d <= 0) return p[0];
        while (j < L.length - 1 && L[j] < d) j++;
        var a = p[j - 1], b = p[j], f = Math.min(1, (d - L[j - 1]) / (L[j] - L[j - 1]));
        return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, a[2] + (b[2] - a[2]) * f];
      };
      var ring = function (x, r, yC, zC, plane) {     // projected circle; plane 'yz' (lens) or 'xz' (post base)
        c.beginPath();
        for (var j = 0; j <= RING; j++) {
          var q = plane === 'xz' ? P(x + cosA[j] * r, yC, zC + sinA[j] * r) : P(x, yC + cosA[j] * r, zC + sinA[j] * r);
          if (j) c.lineTo(q[0], q[1]); else c.moveTo(q[0], q[1]);
        }
      };
      var size = function () {
        W = host.clientWidth; H = host.clientHeight;
        D = Math.min(window.devicePixelRatio || 1, 2);
        if (W * H * D * D > 4.5e6) D = Math.max(1, Math.sqrt(4.5e6 / (W * H)));
        cv.width = Math.round(W * D); cv.height = Math.round(H * D);
        var Wc = Math.min(W, 1400);                                           // size from the content width, not the screen
        F = W < 700 ? W * 1.15 : Math.min(Wc * 0.8, H * 1.2);
        CX = W / 2; CY = H * (W < 700 ? 0.62 : 0.56);                          // centred behind the content
      };
      var draw = function () {
        var yaw = 0.55 + Math.sin(t * 0.09) * 0.14;
        cyw = Math.cos(yaw); syw = Math.sin(yaw);
        c.setTransform(D, 0, 0, D, 0, 0);
        c.clearRect(0, 0, W, H);
        c.globalCompositeOperation = 'source-over';
        // breadboard: a field of mounting holes fading into the distance
        for (i = 0; i < dots.length; i++) {
          var d0 = dots[i], q = P(d0[0], d0[1], d0[2]);
          var edge = 1 - Math.pow(Math.max(Math.abs(d0[0]) / 7, Math.abs(d0[2]) / 3.5), 2);
          var a = 0.55 * edge * Math.max(0, Math.min(1, (20 - q[2]) / 12));
          if (a < 0.02) continue;
          c.fillStyle = 'rgba(154,168,255,' + a.toFixed(3) + ')';
          c.beginPath(); c.arc(q[0], q[1], Math.max(0.6, 0.012 * q[3]), 0, Math.PI * 2); c.fill();
        }
        // lenses on posts, far to near
        var order = LENSES.map(function (l) { return { l: l, z: P(l.x, 0, 0)[2] }; }).sort(function (a, b) { return b.z - a.z; });
        order.forEach(function (o) {
          var l = o.l, ctr = P(l.x, 0, 0), da = Math.max(0.35, Math.min(1, (18 - ctr[2]) / 8));
          // post and base
          var top = P(l.x, -l.r, 0), bot = P(l.x, TABLE_Y, 0);
          c.strokeStyle = 'rgba(170,185,255,' + (0.38 * da).toFixed(3) + ')'; c.lineWidth = 1.2;
          c.beginPath(); c.moveTo(top[0], top[1]); c.lineTo(bot[0], bot[1]); c.stroke();
          ring(l.x, 0.28, TABLE_Y, 0, 'xz'); c.stroke();
          // glass: faint fill, back and front rim, a highlight on the rim
          var g = c.createRadialGradient(ctr[0] - l.r * ctr[3] * 0.3, ctr[1] - l.r * ctr[3] * 0.35, 0, ctr[0], ctr[1], l.r * ctr[3]);
          g.addColorStop(0, 'rgba(190,200,255,' + (0.16 * da).toFixed(3) + ')'); g.addColorStop(1, 'rgba(110,130,255,' + (0.03 * da).toFixed(3) + ')');
          ring(l.x + 0.07, l.r, 0, 0, 'yz'); c.fillStyle = g; c.fill();
          c.strokeStyle = 'rgba(170,185,255,' + (0.3 * da).toFixed(3) + ')'; c.lineWidth = 1; c.stroke();
          ring(l.x - 0.07, l.r, 0, 0, 'yz');
          c.strokeStyle = 'rgba(200,210,255,' + (0.5 * da).toFixed(3) + ')'; c.lineWidth = 1.3; c.stroke();
          c.beginPath();
          for (var j = Math.round(RING * 0.56); j <= Math.round(RING * 0.74); j++) {
            var h = P(l.x - 0.07, cosA[j] * l.r, sinA[j] * l.r);
            if (j === Math.round(RING * 0.56)) c.moveTo(h[0], h[1]); else c.lineTo(h[0], h[1]);
          }
          c.strokeStyle = 'rgba(255,255,255,' + (0.55 * da).toFixed(3) + ')'; c.lineWidth = 1.8; c.stroke();
        });
        // light: faint rays, plus pulses travelling from the source toward the viewer
        c.globalCompositeOperation = 'lighter';
        var cycle = 7, head = 0;
        rays.forEach(function (ray, n) {
          c.beginPath();
          ray.pts.forEach(function (pt, j) { var q = P(pt[0], pt[1], pt[2]); if (j) c.lineTo(q[0], q[1]); else c.moveTo(q[0], q[1]); });
          c.strokeStyle = 'rgba(' + ray.col + ',.22)'; c.lineWidth = 1; c.stroke();
          var total = ray.L[ray.L.length - 1];
          var u = ((t / cycle) + n * 0.012) % 1 * 1.25;          // 1..1.25 is a short pause between pulses
          head = u * total;
          if (u > 1.02) return;
          var tail = 1.6, segs = 10;
          for (var sgi = 0; sgi < segs; sgi++) {
            var s0 = head - tail + tail * sgi / segs, s1 = head - tail + tail * (sgi + 1) / segs;
            if (s1 <= 0) continue;
            var a3 = along(ray, Math.max(0, s0)), b3 = along(ray, Math.min(total, s1));
            var qa = P(a3[0], a3[1], a3[2]), qb = P(b3[0], b3[1], b3[2]);
            c.strokeStyle = 'rgba(' + ray.col + ',' + (0.85 * (sgi + 1) / segs).toFixed(3) + ')';
            c.lineWidth = 1 + 1.4 * (sgi + 1) / segs;
            c.beginPath(); c.moveTo(qa[0], qa[1]); c.lineTo(qb[0], qb[1]); c.stroke();
          }
        });
        // glow at the focus, brightest when the pulses arrive
        var fq = P(FOCUS[0], FOCUS[1], FOCUS[2]), Lf = rays[0].L[3];
        var hit = Math.exp(-Math.pow((head - Lf) / 1.4, 2));
        var fr = (0.45 + 0.35 * hit) * fq[3];
        var fg = c.createRadialGradient(fq[0], fq[1], 0, fq[0], fq[1], fr);
        fg.addColorStop(0, 'rgba(235,240,255,' + (0.35 + 0.5 * hit).toFixed(3) + ')');
        fg.addColorStop(0.3, 'rgba(154,168,255,' + (0.18 + 0.25 * hit).toFixed(3) + ')');
        fg.addColorStop(1, 'rgba(59,91,255,0)');
        c.fillStyle = fg; c.beginPath(); c.arc(fq[0], fq[1], fr, 0, Math.PI * 2); c.fill();
        var sq = P(SRC[0], SRC[1], SRC[2]), sr = 0.22 * sq[3];
        var sg = c.createRadialGradient(sq[0], sq[1], 0, sq[0], sq[1], sr);
        sg.addColorStop(0, 'rgba(255,255,255,.5)'); sg.addColorStop(1, 'rgba(154,168,255,0)');
        c.fillStyle = sg; c.beginPath(); c.arc(sq[0], sq[1], sr, 0, Math.PI * 2); c.fill();
        c.globalCompositeOperation = 'source-over';
      };
      var tick = function (now) {
        if (!running) return;
        var dt = last ? Math.min(50, now - last) / 1000 : 0.016; last = now;
        t += dt; draw();
        requestAnimationFrame(tick);
      };
      var start = function () { if (running || reduce || !inView || document.hidden) return; running = true; last = 0; requestAnimationFrame(tick); };
      var stop = function () { running = false; };
      whenNear(sv, function () {
        size(); t = 2.4; draw();
        requestAnimationFrame(function () { cv.classList.add('on'); });
        if (window.ResizeObserver) { var key3 = ''; new ResizeObserver(function () { var kz = host.clientWidth + 'x' + host.clientHeight; if (kz !== key3) { key3 = kz; size(); draw(); } }).observe(host); }
        else window.addEventListener('resize', function () { size(); draw(); });
        if ('IntersectionObserver' in window) new IntersectionObserver(function (es) { inView = es[0].isIntersecting; inView ? start() : stop(); }, { rootMargin: '100px 0px' }).observe(sv);
        else { inView = true; start(); }
        document.addEventListener('visibilitychange', function () { document.hidden ? stop() : start(); });
      });
    })();
  }

  /* ---------- Low-CTE: the housing assembles itself as you scroll ----------
     p runs 0 → 4 across the pinned stretch (one unit per step), on the eased scroll position:
     0–1 frame drawn in · 1–2 mounts drop in one by one · 2–3 housing closes · 3–4 marks and scan. */
  var lc = document.querySelector('.lc');
  if (lc) {
    /* the four layer images load only when the section is getting close, not with the first screen */
    if ('IntersectionObserver' in window) {
      var lcr = new IntersectionObserver(function (es) { if (es[0].isIntersecting) { lc.classList.add('lc-ready'); lcr.disconnect(); } }, { rootMargin: '900px 0px' });
      lcr.observe(lc);
    } else lc.classList.add('lc-ready');
    var lcPin = lc.querySelector('.lc-pin');
    var q = function (sel) { return lc.querySelector(sel); };
    var L = { rodsClip: q('.lc-rods-clip'), rods: q('.lc-rods'), wipe: q('.lc-wipe'), full: q('.lc-full'),
              scan: q('.lc-scan'), scanBar: q('.lc-scan i'), railOut: q('.lc-rail i'), railIn: q('.lc-rail b') };
    var lcSteps = $$('.lc-steps li', lc), lcMnts = $$('.lc-mnt', lc), lcMarks = $$('.lc-mark', lc);
    var lcStatic = window.matchMedia('(max-height: 599px), (max-width: 900px)');
    var c01 = function (v) { return v < 0 ? 0 : v > 1 ? 1 : v; };
    var sm = function (v) { v = c01(v); return v * v * (3 - 2 * v); };
    var f4 = function (v) { return Math.round(v * 10000) / 10000; };
    var lcCur = 0, LC_DEAD = 0.06, lcLast = '';
    /* only transform and opacity are written, straight onto each layer, so the browser moves
       existing layers instead of repainting the big images */
    var lcSet = function (p) {
      var key = p.toFixed(4); if (key === lcLast) return; lcLast = key;
      var w = sm(p / 0.9), sc = c01((p - 3.05) / 0.85), f = sm((p - 2.05) / 0.75), rp = c01(p / 4);
      L.rodsClip.style.transform = L.wipe.style.transform = 'translate3d(' + f4((w - 1) * 100) + '%,0,0)';
      L.rods.style.transform = 'translate3d(' + f4((1 - w) * 100) + '%,0,0)';
      L.wipe.style.opacity = w > 0.002 && w < 0.998 ? '1' : '0';
      lcMnts.forEach(function (m, i) {
        var o = sm((p - 1 - i * 0.14) / 0.38);
        m.style.opacity = f4(o); m.style.transform = 'translate3d(0,' + f4((1 - o) * -30) + 'px,0)';
      });
      L.full.style.opacity = f4(f); L.full.style.transform = 'scale(' + f4(1.03 - f * 0.03) + ')';
      L.scan.style.opacity = sc > 0.002 && sc < 0.998 ? '1' : '0';
      L.scanBar.style.transform = 'translate3d(0,' + f4((sm(sc) - 1) * 100) + '%,0)';
      lcMarks.forEach(function (m, i) {
        var o = sm((p - 3.1 - i * 0.1) / 0.3);
        m.style.opacity = f4(o); m.style.transform = 'scale(' + f4(0.4 + o * 0.6) + ')';
      });
      L.railOut.style.transform = 'translate3d(0,' + f4((rp - 1) * 100) + '%,0)';
      L.railIn.style.transform = 'translate3d(0,' + f4((1 - rp) * 100) + '%,0)';
      var idx = 0;
      for (var i = 1; i < 4; i++) if (p >= (i <= lcCur ? i - LC_DEAD : i + LC_DEAD)) idx = i;
      if (idx !== lcCur) { lcCur = idx; lcSteps.forEach(function (li, j) { li.classList.toggle('on', j === idx); }); }
    };
    /* phones: nothing is tied to the scroll. The assembly plays once, on a timer, when the drawing comes into
       view, so the layout never moves while you scroll (the pinned version did, on short screens) */
    var lcPlayed = false, lcAnim = false;
    var lcPlay = function () {
      if (lcPlayed) return; lcPlayed = lcAnim = true;
      var t0 = null;
      var f = function (ts) { if (t0 === null) t0 = ts; var pp = Math.min(4, (ts - t0) / 1000 * 1.3); lcSet(pp); if (pp < 4) requestAnimationFrame(f); else lcAnim = false; };
      requestAnimationFrame(f);
    };
    if ('IntersectionObserver' in window) {
      var lio = new IntersectionObserver(function (es) {
        if (es[0].isIntersecting && lcStatic.matches && !reduce) { lcPlay(); lio.disconnect(); }
      }, { threshold: 0.35 });
      lio.observe(lc.querySelector('.lc-obj'));
    } else lcPlayed = true;
    var lcProgress = function (lag) {
      if (lcStatic.matches) { if (reduce || (lcPlayed && !lcAnim)) lcSet(4); else if (!lcPlayed) lcSet(0); return; }
      if (reduce) { lcSet(4); return; }
      var d = -(lcPin.getBoundingClientRect().top + lag);
      lcSet(d / (window.innerHeight * 0.58));
    };
    smooth.add(lcProgress);
    var lcRe = function () { lcLast = ''; if (lcStatic.matches && lcPlayed) lcSet(4); smooth.refresh(); };
    if (lcStatic.addEventListener) lcStatic.addEventListener('change', lcRe); else lcStatic.addListener(lcRe);
  }

  /* ---------- Orbit: Space + Technology. Cards and the feature panel come in as they appear ---------- */
  var orbit = document.querySelector('.orbit');
  if (orbit) {
    var reveal = $$('.spc-card, .tech-feature', orbit);
    if (reduce || !('IntersectionObserver' in window)) reveal.forEach(function (c) { c.classList.add('is-in'); });
    else {
      var oio = new IntersectionObserver(function (es) {
        es.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add('is-in'); oio.unobserve(e.target); } });
      }, { rootMargin: '0px 0px -12% 0px', threshold: 0.12 });
      reveal.forEach(function (c) { oio.observe(c); });
    }

    /* The scene, drawn on one canvas pinned to the screen behind both sections.
       A whole globe sits in the gap between Space and Technology: it rises behind the Space cards,
       is centred in the gap (the USA facing you, Illinois marked), then drifts up and away behind
       Technology, so it is gone before the CTA arrives. It moves at 0.6x the page speed, which reads
       as depth. Four CubeSats circle it on tilted orbits and pass behind it. */
    (function () {
      var pin = orbit.querySelector('.orbit-pin'), cv = orbit.querySelector('.orbit-3d'), c = cv.getContext('2d');
      var gapEl = orbit.querySelector('.orbit-gap');
      var W = 0, VH = 0, D = 1, R = 1, CX = 0, CY = -1e4, t = 0, last = 0, running = false, inView = false, focus = 0, sy = window.scrollY;
      var PARALLAX = 0.6;
      var TILT = 0.48, ct = Math.cos(TILT), st = Math.sin(TILT);           // the USA sits a little above the centre of the disc
      var LON0 = -96 * Math.PI / 180, SWAY = 7 * Math.PI / 180;             // centred on North America, slow sway
      var IL = [40.0 * Math.PI / 180, -89.2 * Math.PI / 180];               // Illinois
      var SPEC = ['123,63,228', '59,91,255', '18,181,232', '34,197,94', '245,217,10', '255,138,31', '239,68,68'];
      var toXYZ = function (la, lo) { return [Math.cos(la) * Math.sin(lo), Math.sin(la), Math.cos(la) * Math.cos(lo)]; };
      var dec = function (b64) {                    // land dots: Int16 pairs of lat*10, lon*10
        var bin = atob(b64), u8 = new Uint8Array(bin.length);
        for (var i = 0; i < bin.length; i++) u8[i] = bin.charCodeAt(i);
        var a16 = new Int16Array(u8.buffer), out = new Float32Array(a16.length / 2 * 3);
        for (var j = 0, k = 0; j < a16.length; j += 2, k += 3) {
          var v = toXYZ(a16[j] / 10 * Math.PI / 180, a16[j + 1] / 10 * Math.PI / 180);
          out[k] = v[0]; out[k + 1] = v[1]; out[k + 2] = v[2];
        }
        return out;
      };
      var LAND = dec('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UwB8/VMAif1TAJb9UwCk/VMAfP9TAIr/UwCX/1MApP9TALH/UwC+/1MAy/9TANj/UwDm/1MA8/9TAAAAUwANAFMAGgBTACcAUwA0AFMAQgBTAE8AUwBcAFMAaQBTAHYAUwCDAFMAkABTAJ4AUwCrAFMAuABTAMUAUwDSAFMA3wBTAOwAUwD5AFMABwFTABQBUwAhAVMALgFTADsBUwBIAVMAVQFTAGMBUwBwAVMAfQFTAIoBUwCXAVMApAFTALEBUwC/AVMAzAFTANkBUwDmAVMA8wFTAAcDUwAhA1MA5gNTANMEUwDgBFMA7QRgALr8YAAX/WAAJP1gAD79YABM/WAAWf1gAGb9YABz/WAAgP1gAI39YACb/WAAgv9gAJD/YACd/2AAqv9gALf/YADE/2AA0v9gAN//YADs/2AA+f9gAAYAYAATAGAAIQBgAC4AYAA7AGAASABgAFUAYABjAGAAcABgAH0AYACKAGAAlwBgAKUAYACyAGAAvwBgAMwAYADZAGAA5gBgAPQAYAABAWAADgFgABsBYAAoAWAANgFgAEMBYABQAWAAXQFgAGoBYAB3AWAAhQFgAJIBYACfAWAArAFgALkBYADHAWAA1AFgAOEBYADuAWAA+wFgAAMDYAAQA2AAJQRtALH8bQAb/W0AKP1tADb9bQBD/W0AUP1tAG//bQB8/20Aif9tAJf/bQCk/20Asf9tAL7/bQDM/20A2f9tAOb/bQDz/20AAABtAA4AbQAbAG0AKABtADUAbQBDAG0AUABtAF0AbQBqAG0AeABtAIUAbQCSAG0AnwBtAK0AbQC6AG0AxwBtANQAbQDiAG0A7wBtAPwAbQAJAW0AFgFtACQBbQAxAW0APgFtAEsBbQBZAW0AZgFtAHMBbQCAAW0AjgFtAJsBbQCoAW0AtQFtAN0BbQDqAW0A+AFtAAADbQAOA20AGwNtAOEDbQAWBG0AJARtADEEbQDQBHoAqPx6ALb8egBV/XoAmP16AGn/egB3/3oAhP96AJH/egCe/3oArP96ALn/egDG/3oA1P96AOH/egDu/3oA/P96AAkAegAWAHoAIwB6ADEAegA+AHoASwB6AFkAegBmAHoAcwB6AIEAegCOAHoAmwB6AKgAegC2AHoAwwB6ANAAegDeAHoA6wB6APgAegAGAXoAEwF6ACABegAtAXoAOwF6AEgBegBVAXoAYwF6AHABegB9AXoAiwF6AJgBegClAXoA8gJ6AP8CegAMA3oAGgN6AOEDegAJBHoAFgR6ACQEegAxBHoAPgR6ANAEegDeBIcAhfyHAJL8hwCg/IcArfyHALv8hwBk/4cAcv+HAH//hwCN/4cAmv+HAKf/hwC1/4cAwv+HAM//hwDd/4cA6v+HAPf/hwAFAIcAEgCHACAAhwAtAIcAOgCHAEgAhwBVAIcAYgCHAHAAhwB9AIcAiwCHAJgAhwClAIcAswCHAMAAhwDNAIcA2wCHAOgAhwD2AIcAAwGHABABhwAeAYcAKwGHADgBhwBGAYcAUwGHAGABhwBuAYcAewGHAIkBhwCWAYcAowGHALEBhwC+AYcAywGHAPIChwD/AocADAOHABoDhwDiA4cA8AOHAP0DhwAKBIcAGASHACUEhwAyBIcAQASHANMElABv/JQAffyUAIr8lACY/JQApfyUALP8lABT/5QAYP+UAG7/lAB7/5QAif+UAJb/lACk/5QAsf+UAL//lADM/5QA2f+UAOf/lAD0/5QAAgCUAA8AlAAdAJQAKgCUADgAlABFAJQAUgCUAGAAlABtAJQAewCUAIgAlACWAJQAowCUALEAlAC+AJQAywCUANkAlADmAJQA9ACUAAEBlAAPAZQAHAGUACoBlAA3AZQARAGUAFIBlABfAZQAbQGUAHoBlACIAZQAlQGUALABlAC9AZQAywGUANgBlADmAZQA8wKUAAADlAAOA5QAGwOUANcDlADlA5QA8gOUAAAElAANBJQAGwSUACgElAA1BJQAvAShADH8oQA//KEAWvyhAGf8oQB1/KEAg/yhAF3/oQBr/6EAeP+hAIb/oQCT/6EAof+hAK7/oQC8/6EAyf+hANf/oQDl/6EA8v+hAAAAoQANAKEAGwChACgAoQA2AKEAQwChAFEAoQBeAKEAbAChAHkAoQCHAKEAlAChAKIAoQCvAKEAvQChAMsAoQDYAKEA5gChAPMAoQABAaEADgGhABwBoQApAaEANwGhAEQBoQBSAaEAXwGhAG0BoQB6AaEAiAGhALEBoQC+AaEAzAGhANkBoQDnAaEA9AGhAAICoQDoAqEA9QKhAAMDoQAQA6EAHgOhACsDoQCzA6EA2wOhAOkDoQD2A6EABAShABEEoQAfBKEALQShALQEoQDBBK4ADvyuABz8rgAp/K4AN/yuAEX8rgBS/K4AYPyuAG78rgB7/K4AifyuAGj/rgB2/64AhP+uAJH/rgCf/64Arf+uALr/rgDI/64A1f+uAOP/rgDx/64A/v+uAAwArgAaAK4AJwCuADUArgBCAK4AUACuAF4ArgBrAK4AeQCuAIcArgCUAK4AogCuAK8ArgC9AK4AywCuANgArgDmAK4A9ACuAAEBrgAPAa4AHAGuACoBrgA4Aa4ARQGuAFMBrgBgAa4AbgGuAHwBrgCyAa4AwAGuAM0BrgDbAa4A6QGuAPYBrgAEAq4AEgKuAB8CrgDeAq4A7AKuAPkCrgAHA64AFAOuACIDrgAwA64AuAOuAMYDrgDTA64A4QOuAO4DrgD8A64ACgSuABcErgAlBK4AuwS7APn7uwAG/LsAFPy7ACL8uwAv/LsAPfy7AHT8uwCC/LsANP27AEL9uwBQ/bsAZ/+7AHX/uwCC/7sAkP+7AJ7/uwCs/7sAuf+7AMf/uwDV/7sA4v+7APD/uwD+/7sADAC7ABkAuwAnALsANQC7AEMAuwBQALsAXgC7AGwAuwB5ALsAhwC7AJUAuwCjALsAsAC7AL4AuwDMALsA2gC7AOcAuwD1ALsAAwG7ABABuwAeAbsALAG7ADoBuwBHAbsAVQG7AGMBuwBwAbsApwG7ALUBuwDDAbsA0QG7AN4BuwDsAbsA+gG7AAcCuwAVArsAIwK7ADECuwDjArsA8QK7AP4CuwAMA7sAGgO7ACgDuwA1A7sAQwO7ALEDuwC/A7sAzAO7ANoDuwDoA7sA9gO7AAMEuwARBLsAHwS7AEgEyADj+8gA8fvIAP/7yAAN/MgAGvzIACj8yAA2/MgAe/zIAIn8yAAG/cgAE/3IAGb/yAB0/8gAgv/IAJD/yACe/8gAq//IALn/yADH/8gA1f/IAOP/yADx/8gA/v/IAAwAyAAaAMgAKADIADYAyABEAMgAUQDIAF8AyABtAMgAewDIAIkAyACXAMgApADIALIAyADAAMgAzgDIANwAyADqAMgA9wDIAAUByAATAcgAIQHIAC8ByAA9AcgASgHIAFgByABmAcgAdAHIAJ0ByACrAcgAuQHIAMcByADVAcgA4wHIAPAByAD+AcgADALIABoCyAAoAsgANgLIANwCyADqAsgA9wLIAAUDyAATA8gAIQPIAC8DyAA9A8gASgPIAFgDyACrA8gAuQPIAMcDyADVA8gA4wPIAPADyAD+A8gADATIABoEyABRBNUA6fvVAPf71QAF/NUAE/zVACH81QAv/NUAg/zVAJH81QDz/NUAAf3VAFn/1QBm/9UAdP/VAIL/1QCQ/9UAnv/VAKz/1QC6/9UAyP/VANb/1QDk/9UA8v/VAAAA1QAOANUAHADVACoA1QA4ANUARgDVAFQA1QBiANUAcADVAH4A1QCLANUAmQDVAKcA1QC1ANUAwwDVANEA1QDfANUA7QDVAPsA1QAJAdUAFwHVACUB1QAzAdUAQQHVAE8B1QBdAdUAawHVAJUB1QCjAdUAsAHVAL4B1QDMAdUA2gHVAOgB1QD2AdUABALVABIC1QAgAtUALgLVADwC1QBKAtUAyALVAOMC1QDxAtUA/wLVAA0D1QAbA9UAKQPVADcD1QBFA9UAUwPVAGED1QCZA9UApwPVALUD1QDDA9UA0QPVAN8D1QDtA9UA+wPVAAgE1QAWBNUAJATVADIE1QBOBOIA4vviAPD74gD+++IADfziABv84gAp/OIA0vziAOD84gBo/+IAdv/iAIT/4gCS/+IAoP/iAK7/4gC8/+IAyv/iANj/4gDm/+IA9P/iAAIA4gAQAOIAHwDiAC0A4gA7AOIASQDiAFcA4gBlAOIAcwDiAIEA4gCPAOIAnQDiAKsA4gC5AOIAyADiANYA4gDkAOIA8gDiAAAB4gAOAeIAHAHiACoB4gA4AeIARgHiAFQB4gBiAeIAjQHiAJsB4gCpAeIAtwHiAMUB4gDTAeIA4QHiAO8B4gD9AeIACwLiABkC4gAoAuIANgLiAEQC4gBSAuIAwgLiANEC4gDfAuIA7QLiAPsC4gAJA+IAFwPiACUD4gAzA+IAQQPiAE8D4gBdA+IAawPiAHoD4gCIA+IAlgPiAKQD4gCyA+IAwAPiAM4D4gDcA+IA6gPiAPgD4gAGBOIAFATiACME4gAxBOIAPwTiAE0E4gBbBOIAaQTiAHcE7wCx++8A2/vvAOr77wD4++8ABvzvABT87wAi/O8A+PzvAGn/7wB4/+8Ahv/vAJT/7wCi/+8Asf/vAL//7wDN/+8A2//vAOn/7wD4/+8ABgDvABQA7wAiAO8AMQDvAD8A7wBNAO8AWwDvAGkA7wB4AO8AhgDvAJQA7wCiAO8AsADvAL8A7wDNAO8A2wDvAOkA7wD4AO8ABgHvABQB7wAiAe8AMAHvAD8B7wBNAe8AWwHvAIYB7wCUAe8AogHvALAB7wC/Ae8AzQHvANsB7wDpAe8A+AHvAAYC7wAUAu8AIgLvADAC7wCwAu8AvwLvAM0C7wDbAu8A6QLvAPcC7wAGA+8AFAPvACID7wAwA+8APwPvAE0D7wBbA+8AaQPvAHcD7wCGA+8AlAPvAKID7wCwA+8AvwPvAM0D7wDbA+8A6QPvAPcD7wAGBO8AFATvACIE7wAwBO8APwTvAE0E7wBbBO8AaQTvAHcE7wCGBO8AlATvAL4E/ACq+/wAxvv8ANX7/ADj+/wA8fv8AAD8/AAO/PwAHfz8ACv8/ABs//wAe//8AIn//ACX//wApv/8ALT//ADC//wA0f/8AN///ADu//wA/P/8AAoA/AAZAPwAJwD8ADUA/ABEAPwAUgD8AGAA/ABvAPwAfQD8AIwA/ACaAPwAqAD8ALcA/ADFAPwA0wD8AOIA/ADwAPwA/wD8AA0B/AAbAfwAKgH8ADgB/ABGAfwAVQH8AIAB/ACOAfwAnQH8AKsB/AC5AfwAyAH8ANYB/ADkAfwA8wH8AAEC/AAsAvwAZgL8AJ8C/ACuAvwAvAL8AMoC/ADZAvwA5wL8APUC/AAEA/wAEgP8ACAD/AAvA/wAPQP8AEwD/ABaA/wAaAP8AHcD/ACFA/wAkwP8AKID/ACwA/wAvwP8AM0D/ADbA/wA6gP8APgD/AAGBPwAFQT8ACME/AAxBPwAQAT8AE4E/ABdBPwAawT8AHkE/ACIBPwAlgT8AKQECQGj+wkBwPsJAc77CQHd+wkB6/sJAfr7CQEI/AkBF/wJAX//CQGN/wkBnP8JAar/CQG5/wkBx/8JAdb/CQHk/wkB8/8JAQEACQEQAAkBHgAJAS0ACQE7AAkBSgAJAVgACQFnAAkBdQAJAYQACQGTAAkBoQAJAbAACQG+AAkBzQAJAdsACQHqAAkB+AAJAQcBCQEVAQkBJAEJATIBCQFBAQkBTwEJAWwBCQF7AQkBiQEJAZgBCQGnAQkBtQEJAcQBCQHSAQkB4QEJAe8BCQFGAgkBVQIJAWMCCQFyAgkBgAIJAY8CCQGdAgkBrAIJAbsCCQHJAgkB2AIJAeYCCQH1AgkBAwMJARIDCQEgAwkBLwMJAT0DCQFMAwkBWgMJAWkDCQF3AwkBhgMJAZQDCQGjAwkBsQMJAcADCQHPAwkB3QMJAewDCQH6AwkBCQQJARcECQEmBAkBNAQJAUMECQFRBAkBYAQJAW4ECQF9BAkBiwQJAZoECQGoBAkBAAUWAY37FgG5+xYByPsWAdf7FgHm+xYB9PsWAQP8FgES/BYBg/8WAZL/FgGh/xYBr/8WAb7/FgHN/xYB3P8WAer/FgH5/xYBCAAWARYAFgElABYBNAAWAUIAFgFRABYBYAAWAW8AFgF9ABYBjAAWAZsAFgGpABYBuAAWAccAFgHVABYB5AAWAfMAFgEBARYBEAEWAR8BFgEuARYBPAEWAUsBFgFoARYBdwEWAYYBFgGUARYBowEWAbIBFgHBARYBzwEWAd4BFgEKAhYBGQIWAScCFgE2AhYBRQIWAVMCFgFiAhYBcQIWAYACFgGOAhYBnQIWAawCFgG6AhYByQIWAdgCFgHmAhYB9QIWAQQDFgETAxYBIQMWATADFgE/AxYBTQMWAVwDFgFrAxYBeQMWAYgDFgGXAxYBpQMWAbQDFgHDAxYB0gMWAeADFgHvAxYB/gMWAQwEFgEbBBYBKgQWATgEFgFHBBYBVgQWAWUEFgFzBBYBggQWAZEEFgGfBBYBrgQjAYf7IwGk+yMBs/sjAcL7IwHR+yMB4PsjAe/7IwH++yMBDfwjAZj/IwGn/yMBtv8jAcX/IwHU/yMB4v8jAfH/IwEAACMBDwAjAR4AIwEtACMBPAAjAUsAIwFaACMBaAAjAXcAIwGGACMBlQAjAaQAIwGzACMBwgAjAdEAIwHfACMB7gAjAf0AIwEMASMBGwEjASoBIwE5ASMBVgEjAWUBIwF0ASMBgwEjAZIBIwGhASMBsAEjAb8BIwHNASMB3AEjAQkCIwEYAiMBJwIjATYCIwFEAiMBUwIjAWICIwFxAiMBgAIjAY8CIwGeAiMBrQIjAbwCIwHKAiMB2QIjAegCIwH3AiMBBgMjARUDIwEkAyMBMwMjAUEDIwFQAyMBXwMjAW4DIwF9AyMBjAMjAZsDIwGqAyMBuAMjAccDIwHWAyMB5QMjAfQDIwEDBCMBEgQjASEEIwEvBCMBPgQjAU0EIwFcBCMBawQjAXoEIwGJBCMBmAQjAaYEIwG1BDABgPswAZ77MAGt+zABvPswAcv7MAHb+zABrv8wAb3/MAHM/zAB2/8wAev/MAH6/zABCQAwARgAMAEnADABNgAwAUUAMAFUADABYwAwAXIAMAGBADABkAAwAZ8AMAGuADABzQAwAdwAMAHrADAB+gAwAQkBMAEYATABJwEwATYBMAFFATABVAEwAWMBMAFyATABgQEwAZEBMAGgATABrwEwAb4BMAHNATAB3AEwAesBMAH6ATABCQIwARgCMAEnAjABNgIwAUUCMAFUAjABZAIwAXMCMAGCAjABkQIwAaACMAGvAjABvgIwAc0CMAHcAjAB6wIwAfoCMAEJAzABGAMwAScDMAE3AzABRgMwAVUDMAFkAzABcwMwAYIDMAGRAzABoAMwAa8DMAG+AzABzQMwAdwDMAHrAzAB+wMwAQoEMAEZBDABKAQwATcEMAFGBDABVQQwAWQEMAFzBDABggQwAZEEMAGgBDABrwQwARkFPQF6+z0Bifs9AZj7PQHG+z0B1fs9Aaf/PQG3/z0Bxv89AdX/PQHk/z0B9P89AQMAPQESAD0BIgA9ATEAPQFAAD0BTwA9AV8APQFuAD0BfQA9AY0APQHKAD0B2QA9AegAPQH3AD0BYgE9AXIBPQGBAT0BkAE9AaABPQGvAT0BvgE9Ac0BPQHdAT0B7AE9AfsBPQEKAj0BGgI9ASkCPQE4Aj0BSAI9AVcCPQFmAj0BdQI9AYUCPQGUAj0BowI9AbMCPQHCAj0B0QI9AeACPQHwAj0B/wI9AQ4DPQEeAz0BLQM9ATwDPQFLAz0BWwM9AWoDPQF5Az0BiAM9AZgDPQGnAz0BtgM9AcYDPQHVAz0B5AM9AfMDPQEDBD0BEgQ9ASEEPQExBD0BQAQ9AU8EPQFeBD0BbgQ9AX0EPQGMBD0BnAQ9AasEPQG6BEoBsf9KAcD/SgHQ/0oB3/9KAe//SgH+/0oBDgBKAR0ASgEtAEoBPABKAUwASgFbAEoBawBKAWMBSgFyAUoBggFKAZEBSgGhAUoBsAFKAcABSgHPAUoB3wFKAe4BSgH+AUoBDQJKAR0CSgEsAkoBPAJKAUsCSgFbAkoBagJKAXoCSgGJAkoBmQJKAagCSgG4AkoBxwJKAdcCSgHmAkoB9gJKAQUDSgEVA0oBJANKATQDSgFDA0oBUwNKAWIDSgFyA0oBgQNKAZEDSgGgA0oBsANKAb8DSgHPA0oB3gNKAe4DSgH9A0oBDQRKARwESgEsBEoBOwRKAUsESgFaBEoBagRKAXkESgGJBEoBmARKAagESgG3BEoBFAVKASQFVwHL/1cB2/9XAer/VwH6/1cBCgBXARkAVwEpAFcBOQBXAUkAVwFYAFcBdAFXAYMBVwGTAVcBowFXAbMBVwHCAVcB0gFXAeIBVwHyAVcBAQJXARECVwEhAlcBMAJXAUACVwFQAlcBYAJXAW8CVwF/AlcBjwJXAZ8CVwGuAlcBvgJXAc4CVwHeAlcB7QJXAf0CVwENA1cBHQNXASwDVwE8A1cBTANXAVsDVwFrA1cBewNXAYsDVwGaA1cBqgNXAboDVwHKA1cB2QNXAekDVwH5A1cBCQRXARgEVwEoBFcBOARXAUgEVwFXBFcBZwRXAXcEVwGGBFcBlgRXAaYEVwEkBVcBQwVXAVMFZAHH/2QB9/9kAQcAZAEXAGQBJwBkATcAZAFHAGQBVwBkAWcAZAFmAWQBdgFkAYYBZAGWAWQBpgFkAbYBZAHGAWQB1gFkAeYBZAH2AWQBBgJkARYCZAEmAmQBNgJkAUYCZAFWAmQBZgJkAXYCZAGGAmQBlgJkAaYCZAG2AmQBxgJkAdYCZAHmAmQB9gJkAQYDZAEWA2QBJgNkATYDZAFGA2QBVgNkAWYDZAF2A2QBhgNkAZYDZAGmA2QBtgNkAcYDZAHWA2QB5gNkAfYDZAEGBGQBFgRkASYEZAE2BGQBRgRkAVYEZAFmBGQBdgRkAYYEZAGWBGQBpgRkAfYEZAEGBWQBRgVkAVYFZAFmBWQBdgVxAcP/cQHU/3EB5P9xAUUAcQFWAHEBZgBxAZcAcQEZAXEBKQFxATkBcQFKAXEBWgFxAWoBcQF6AXEBiwFxAZsBcQGrAXEBuwFxAcwBcQHcAXEB7AFxAR0CcQEtAnEBPQJxAU4CcQFeAnEBbgJxAX4CcQGPAnEBnwJxAa8CcQG/AnEB0AJxAeACcQHwAnEBAQNxAREDcQEhA3EBMQNxAUIDcQFSA3EBYgNxAXIDcQGDA3EBkwNxAaMDcQGzA3EBxANxAdQDcQHkA3EB9ANxAQUEcQEVBHEBJQRxATUEcQFGBHEBVgRxAWYEcQF2BHEBhwRxAZcEcQGnBHEBtwRxAcgEcQH4BHEBCQVxAVoFcQFqBXEBewV+AbD/fgHB/34B0f9+AeL/fgHz/34B2gB+AesAfgEMAX4BHAF+AS0BfgE9AX4BTgF+AV8BfgFvAX4BgAF+AZABfgGhAX4BsQF+AcIBfgHSAX4B4wF+ASUCfgE2An4BRgJ+AVcCfgFnAn4BeAJ+AYgCfgGZAn4BqQJ+AboCfgHKAn4B2wJ+AewCfgH8An4BDQN+AR0DfgEuA34BPgN+AU8DfgFfA34BcAN+AYADfgGRA34BogN+AbIDfgHDA34B0wN+AeQDfgH0A34BBQR+ARUEfgEmBH4BNgR+AUcEfgFXBH4BaAR+AXkEfgGJBH4BmgR+AewEfgH9BH4BgQWLAa7/iwG//4sB0P+LAeH/iwHy/4sBVwCLAc0AiwHeAIsBEAGLASEBiwEyAYsBQwGLAVQBiwFkAYsBdQGLAYYBiwGXAYsBqAGLAbkBiwHKAYsB2gGLAesBiwEeAosBLwKLAUACiwFQAosBYQKLAXICiwGDAosBlAKLAaUCiwG1AosBxgKLAdcCiwHoAosB+QKLAQoDiwEbA4sBKwOLATwDiwFNA4sBXgOLAW8DiwGAA4sBkAOLAaEDiwGyA4sBwwOLAdQDiwHlA4sB9gOLAQYEiwEXBIsBKASLATkEiwFKBIsBWwSLAWsEiwF8BIsBjQSLAZ4EiwHABIsB8gSLAXkFiwGKBZgBrf+YAb7/mAHQ/5gB4f+YAfL/mAEDAJgBWQCYAZ4AmAGvAJgB0QCYAeIAmAEFAZgBJwGYATgBmAFJAZgBWwGYAWwBmAF9AZgBjgGYAZ8BmAGxAZgBwgGYAdMBmAHkAZgBGAKYASkCmAE6ApgBSwKYAVwCmAFtApgBfwKYAZACmAGhApgBsgKYAcMCmAHUApgB5gKYAfcCmAEIA5gBGQOYASoDmAE7A5gBTQOYAV4DmAFvA5gBgAOYAZEDmAGjA5gBtAOYAcUDmAHWA5gB5wOYAfgDmAEKBJgBGwSYASwEmAE9BJgBTgSYAV8EmAFxBJgBggSYAZMEmAGkBJgBtQSYAcYEmAHYBJgB6QSYAfoEmAELBZgBgwWlAc38pQGt/6UBv/+lAdD/pQHi/6UB8/+lAQUApQEWAKUBXAClAX8ApQGRAKUBxQClAdcApQHoAKUB+gClAQsBpQGpAaUBuwGlAcwBpQHeAaUBEgKlASQCpQE1AqUBRwKlAVgCpQFqAqUBewKlAY0CpQGeAqUBsAKlAcECpQHTAqUB5QKlAfYCpQEIA6UBGQOlASsDpQE8A6UBTgOlAV8DpQFxA6UBggOlAZQDpQGlA6UBtwOlAcgDpQHaA6UB6wOlAf0DpQEOBKUBIASlATEEpQFDBKUBVASlAWYEpQF3BKUBiQSlAZsEpQGsBKUBvgSlAc8EpQHhBKUB8gSlAQQFpQEVBaUBfgWyAdD8sgHi/LIBrv+yAcD/sgHR/7IB4/+yAfX/sgEHALIBGQCyAT0AsgFyALIBhACyAboAsgHMALIB3gCyAfAAsgECAbIBEwGyAZEBsgGjAbIBtQGyAcYBsgHYAbIBDgKyASACsgEyArIBRAKyAVYCsgFnArIBeQKyAYsCsgGdArIBrwKyAcECsgHTArIB5QKyAfcCsgEIA7IBGgOyASwDsgE+A7IBUAOyAWIDsgF0A7IBhgOyAZgDsgGqA7IBuwOyAc0DsgHfA7IB8QOyAQMEsgEVBLIBJwSyATkEsgFLBLIBXASyAW4EsgGABLIBkgSyAaQEsgG2BLIByASyAdoEsgHsBLIB/QSyAQ8FsgEhBbIBMwWyAY0FsgGeBb8B1Py/Aeb8vwH4/L8BCv2/AXj9vwH4/78BCwC/AR0AvwEvAL8BQgC/AVQAvwFmAL8BeAC/AZ0AvwGvAL8BwgC/AdQAvwHmAL8B+AC/AQsBvwEdAb8BVAG/AXgBvwGLAb8BnQG/Aa8BvwHCAb8B1AG/AQsCvwEdAr8BLwK/AUICvwFUAr8BZgK/AXgCvwGLAr8BnQK/Aa8CvwHCAr8B1AK/AeYCvwH4Ar8BCwO/AR0DvwEvA78BQgO/AVQDvwFmA78BeQO/AYsDvwGdA78BrwO/AcIDvwHUA78B5gO/AfkDvwELBL8BHQS/AS8EvwFCBL8BVAS/AWYEvwF5BL8BiwS/AZ0EvwGvBL8BwgS/AdQEvwHmBL8B+QS/AQsFvwEdBb8BLwW/AUIFvwGLBcwBxfzMAdj8zAHr/MwB/fzMARD9zAEj/cwBNf3MAVv9zAFu/cwBpv3MAf3/zAEPAMwBIgDMATUAzAFHAMwBWgDMAW0AzAGAAMwBkgDMAaUAzAG4AMwBygDMAd0AzAHwAMwBAwHMARUBzAEoAcwBhgHMAZgBzAGrAcwBvgHMAdABzAHjAcwBGwLMAS4CzAFBAswBUwLMAWYCzAF5AswBjALMAZ4CzAGxAswBxALMAdYCzAHpAswB/ALMAQ8DzAEhA8wBNAPMAUcDzAFZA8wBbAPMAX8DzAGSA8wBpAPMAbcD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'), USA = dec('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');
      var MER = [], PAR = [], k1, k2;
      for (k1 = 0; k1 < 24; k1++) { var lon = k1 / 24 * Math.PI * 2, mer = []; for (k2 = 0; k2 <= 44; k2++) mer.push(toXYZ(-Math.PI / 2 + k2 / 44 * Math.PI, lon)); MER.push(mer); }
      for (k1 = -5; k1 <= 5; k1++) { var lat = k1 * 15 / 180 * Math.PI, par = []; for (k2 = 0; k2 <= 72; k2++) par.push(toXYZ(lat, k2 / 72 * Math.PI * 2)); PAR.push(par); }
      var NB = 5, buckets = [];
      /* orbits: a ring of radius rad, seen from a little above (beta), rolled by gamma */
      var Q = Math.PI / 2;
      var SATS = [{ rad: 1.28, beta: 0.30, gamma: 0.18, ph: 0 }, { rad: 1.42, beta: 0.22, gamma: -0.32, ph: Q },
                  { rad: 1.34, beta: 0.38, gamma: 0.52, ph: 2 * Q }, { rad: 1.5, beta: 0.26, gamma: -0.08, ph: 3 * Q }];
      var SAT_W = 0.15;
      var ringPt = function (a, S) {
        var x = Math.cos(a) * S.rad, z0 = Math.sin(a) * S.rad;
        var y = -z0 * Math.sin(S.beta), z = z0 * Math.cos(S.beta);          // near side (z > 0) lower
        var cg = Math.cos(S.gamma), sg = Math.sin(S.gamma);
        return [x * cg - y * sg, x * sg + y * cg, z];
      };
      var stars = [];
      var cr = 1, sr = 0;
      var P = function (x, y, z) {                  // globe → camera → screen
        var x1 = x * cr + z * sr, z1 = -x * sr + z * cr;
        return [CX + x1 * R, CY - (y * ct - z1 * st) * R, y * st + z1 * ct];
      };
      var size = function () {
        W = pin.clientWidth; VH = pin.clientHeight;
        D = Math.min(window.devicePixelRatio || 1, 1.5);
        if (W * VH * D * D > 3e6) D = Math.max(1, Math.sqrt(3e6 / (W * VH)));
        cv.width = Math.round(W * D); cv.height = Math.round(VH * D);
        R = W < 700 ? W * 0.4 : Math.max(240, Math.min(VH * 0.3, W * 0.24, 440));
        CX = W / 2;
        stars = [];
        var NS = Math.round(Math.min(320, W * VH / 6500));
        for (var k = 0; k < NS; k++) stars.push({ x: Math.random() * W, y: Math.random() * VH, z: [0.25, 0.55, 1][k % 3], a: 0.25 + Math.random() * 0.6, ph: Math.random() * 6.3, sp: 0.6 + Math.random() * 1.6 });
      };
      var DB = 4, dBuck = [[], [], [], []];
      var dots = function (arr, rgb, aMax, sz0) {
        var i, k;
        for (k = 0; k < DB; k++) dBuck[k].length = 0;
        for (i = 0; i < arr.length; i += 3) {
          var x = arr[i], y = arr[i + 1], z = arr[i + 2];
          var x1 = x * cr + z * sr, z1 = -x * sr + z * cr, z2 = y * st + z1 * ct;
          if (z2 <= 0.04) continue;
          var px = CX + x1 * R, py = CY - (y * ct - z1 * st) * R;
          if (py > VH + 3 || py < -3 || px < -3 || px > W + 3) continue;
          dBuck[Math.min(DB - 1, Math.floor(z2 * 1.6 * DB))].push(px, py);
        }
        c.fillStyle = 'rgb(' + rgb + ')';
        for (k = 0; k < DB; k++) {
          var bk = dBuck[k]; if (!bk.length) continue;
          var f = (k + 0.5) / DB, d0 = sz0 + f * 0.9, h = d0 / 2;
          c.globalAlpha = aMax * Math.min(1, f);
          c.beginPath();
          for (i = 0; i < bk.length; i += 2) c.rect(bk[i] - h, bk[i + 1] - h, d0, d0);
          c.fill();
        }
        c.globalAlpha = 1;
      };
      /* orbit dots of one half (near or far), and the satellite if it is on that half */
      var orbitHalf = function (near) {
        SATS.forEach(function (S, n) {
          c.fillStyle = 'rgba(154,168,255,' + (near ? '.30' : '.16') + ')';
          for (var a = 0; a < 360; a += 1.5) {
            var q = ringPt(a / 180 * Math.PI, S);
            if ((q[2] >= 0) !== near) continue;
            if (!near && q[0] * q[0] + q[1] * q[1] < 1) continue;           // behind the globe
            c.fillRect(CX + q[0] * R - 0.8, CY - q[1] * R - 0.8, 1.6, 1.6);
          }
          var sa = t * SAT_W + S.ph, sq = ringPt(sa, S);
          if ((sq[2] >= 0) !== near) return;
          if (!near && sq[0] * sq[0] + sq[1] * sq[1] < 1.02) return;
          var sx = CX + sq[0] * R, sy2 = CY - sq[1] * R;
          if (near) {                                                         // beam to the point below it
            var nl = Math.sqrt(sq[0] * sq[0] + sq[1] * sq[1] + sq[2] * sq[2]);
            var gx = CX + sq[0] / nl * R, gy = CY - sq[1] / nl * R, fade = Math.min(1, sq[2] / nl * 3);
            var bg = c.createLinearGradient(sx, sy2, gx, gy);
            SPEC.forEach(function (col, k3) { bg.addColorStop(k3 / (SPEC.length - 1), 'rgba(' + col + ',' + (0.6 * fade).toFixed(3) + ')'); });
            c.strokeStyle = bg; c.lineWidth = 1.3;
            c.beginPath(); c.moveTo(sx, sy2); c.lineTo(gx, gy); c.stroke();
            var pr = 12 + 5 * (0.5 + 0.5 * Math.sin(t * 3 + n));
            var fg = c.createRadialGradient(gx, gy, 0, gx, gy, pr);
            fg.addColorStop(0, 'rgba(230,236,255,' + (0.8 * fade).toFixed(3) + ')'); fg.addColorStop(0.35, 'rgba(154,168,255,' + (0.35 * fade).toFixed(3) + ')'); fg.addColorStop(1, 'rgba(59,91,255,0)');
            c.fillStyle = fg; c.beginPath(); c.arc(gx, gy, pr, 0, Math.PI * 2); c.fill();
          }
          var nq = ringPt(sa + 0.02, S), ang = Math.atan2(-(nq[1] - sq[1]), nq[0] - sq[0]);
          var sc = near ? 1 : 0.8;
          c.save(); c.translate(sx, sy2); c.rotate(ang); c.scale(sc, sc); c.globalAlpha = near ? 1 : 0.6;
          var halo = c.createRadialGradient(0, 0, 0, 0, 0, 26);
          halo.addColorStop(0, 'rgba(154,168,255,.5)'); halo.addColorStop(1, 'rgba(154,168,255,0)');
          c.fillStyle = halo; c.beginPath(); c.arc(0, 0, 26, 0, Math.PI * 2); c.fill();
          c.fillStyle = 'rgba(59,91,255,.9)'; c.strokeStyle = 'rgba(210,218,255,.95)'; c.lineWidth = 1;
          c.fillRect(-21, -4, 12, 8); c.strokeRect(-21, -4, 12, 8);
          c.fillRect(9, -4, 12, 8); c.strokeRect(9, -4, 12, 8);
          c.beginPath(); c.moveTo(-15, -4); c.lineTo(-15, 4); c.moveTo(15, -4); c.lineTo(15, 4); c.stroke();
          c.fillStyle = '#E4E9FF'; c.fillRect(-5.5, -5.5, 11, 11);
          c.strokeStyle = 'rgba(5,6,26,.55)'; c.strokeRect(-5.5, -5.5, 11, 11);
          c.restore();
        });
      };
      var draw = function () {
        c.setTransform(D, 0, 0, D, 0, 0);
        c.clearRect(0, 0, W, VH);
        var k, i, p0;
        for (k = 0; k < stars.length; k++) {
          var s0 = stars[k], yy = ((s0.y - sy * 0.06 * s0.z) % VH + VH) % VH;
          c.fillStyle = 'rgba(210,218,255,' + (s0.a * (0.65 + 0.35 * Math.sin(t * s0.sp + s0.ph))).toFixed(3) + ')';
          var sz = s0.z === 1 ? 1.6 : s0.z > 0.5 ? 1.2 : 0.9;
          c.fillRect(s0.x, yy, sz, sz);
        }
        if (CY - R * 1.7 > VH || CY + R * 1.7 < 0) return;                // globe off screen: stars only
        var rot = -(LON0 + SWAY * Math.sin(t * 0.045));
        cr = Math.cos(rot); sr = Math.sin(rot);
        orbitHalf(false);
        // atmosphere, disc (lit from the upper left), spectrum along the lit limb
        var g = c.createRadialGradient(CX, CY, R * 0.96, CX, CY, R * 1.22);
        g.addColorStop(0, 'rgba(123,147,255,.36)'); g.addColorStop(0.3, 'rgba(59,91,255,.14)'); g.addColorStop(1, 'rgba(59,91,255,0)');
        c.fillStyle = g; c.beginPath(); c.arc(CX, CY, R * 1.22, 0, Math.PI * 2); c.fill();
        var dg = c.createRadialGradient(CX - R * 0.38, CY - R * 0.42, R * 0.05, CX, CY, R * 1.05);
        dg.addColorStop(0, '#1E2A8A'); dg.addColorStop(0.5, '#0D1450'); dg.addColorStop(1, '#050720');
        c.fillStyle = dg; c.beginPath(); c.arc(CX, CY, R, 0, Math.PI * 2); c.fill();
        c.lineWidth = 1.3;
        for (var sI = 0; sI < SPEC.length; sI++) {
          c.strokeStyle = 'rgba(' + SPEC[sI] + ',' + (0.44 - sI * 0.045).toFixed(3) + ')';
          c.beginPath(); c.arc(CX, CY, R * (1.003 + sI * 0.0045), Math.PI * 0.92, Math.PI * 1.78); c.stroke();
        }
        for (k = 0; k < NB; k++) buckets[k] = [];
        var addLine = function (line) {
          var prev = null;
          for (var j = 0; j < line.length; j++) {
            p0 = line[j]; var cur = P(p0[0], p0[1], p0[2]);
            if (prev && prev[2] > 0 && cur[2] > 0) buckets[Math.min(NB - 1, Math.floor((prev[2] + cur[2]) / 2 * NB))].push(prev[0], prev[1], cur[0], cur[1]);
            prev = cur;
          }
        };
        MER.forEach(addLine); PAR.forEach(addLine);
        for (k = 0; k < NB; k++) {
          var bl = buckets[k]; if (!bl.length) continue;
          c.strokeStyle = 'rgba(154,168,255,' + (0.05 + 0.15 * (k + 0.5) / NB).toFixed(3) + ')';
          c.lineWidth = 0.7;
          c.beginPath();
          for (i = 0; i < bl.length; i += 4) { c.moveTo(bl[i], bl[i + 1]); c.lineTo(bl[i + 2], bl[i + 3]); }
          c.stroke();
        }
        dots(LAND, '130,146,230', 0.55, 1.2);
        dots(USA, '236,240,255', 0.95, 1.6);
        // Illinois, strongest while the globe is in the middle of the screen
        if (focus > 0.02) {
          var il = toXYZ(IL[0], IL[1]), ip = P(il[0], il[1], il[2]);
          if (ip[2] > 0) {
            var pulse = (t * 0.6) % 1;
            c.globalAlpha = focus;
            c.strokeStyle = 'rgba(154,168,255,' + (0.8 * (1 - pulse)).toFixed(3) + ')'; c.lineWidth = 1.5;
            c.beginPath(); c.arc(ip[0], ip[1], 6 + pulse * 22, 0, Math.PI * 2); c.stroke();
            var gl = c.createRadialGradient(ip[0], ip[1], 0, ip[0], ip[1], 16);
            gl.addColorStop(0, 'rgba(255,255,255,.95)'); gl.addColorStop(0.4, 'rgba(154,168,255,.55)'); gl.addColorStop(1, 'rgba(59,91,255,0)');
            c.fillStyle = gl; c.beginPath(); c.arc(ip[0], ip[1], 16, 0, Math.PI * 2); c.fill();
            c.font = '500 ' + (W < 700 ? 10 : 11) + 'px "JetBrains Mono", ui-monospace, monospace';
            var label = 'Opticco LLC · Illinois, United States', tw = c.measureText(label).width, bw = tw + 20;
            var dir = ip[0] + 64 + bw > W - 12 ? -1 : 1;
            var lx = ip[0] + dir * 46, ly = ip[1] - 54, bx = dir > 0 ? lx + 18 : lx - 18 - bw;
            bx = Math.max(12, Math.min(W - 12 - bw, bx));
            c.strokeStyle = 'rgba(200,210,255,.7)'; c.lineWidth = 1;
            c.beginPath(); c.moveTo(ip[0] + dir * 5, ip[1] - 5); c.lineTo(lx, ly); c.lineTo(lx + dir * 14, ly); c.stroke();
            c.fillStyle = 'rgba(5,6,26,.78)'; c.fillRect(bx, ly - 13, bw, 26);
            c.strokeStyle = 'rgba(154,168,255,.35)'; c.strokeRect(bx + 0.5, ly - 12.5, bw - 1, 25);
            c.fillStyle = '#E4E9FF'; c.fillText(label, bx + 10, ly + 4);
            c.globalAlpha = 1;
          }
        }
        orbitHalf(true);
      };
      var tick = function (now) {
        if (!running) return;
        var dt = last ? Math.min(50, now - last) / 1000 : 0.016; last = now;
        t += dt; draw();
        requestAnimationFrame(tick);
      };
      var start = function () { if (running || reduce || !inView || document.hidden) return; running = true; last = 0; requestAnimationFrame(tick); };
      var stop = function () { running = false; };
      /* where the globe is: follows the gap at 0.6x speed, on the eased scroll */
      var place = function (lag) {
        sy = window.scrollY - lag;
        var gr = gapEl.getBoundingClientRect(), vh = window.innerHeight;
        var off = gr.top + lag + gr.height / 2 - vh / 2;
        CY = vh / 2 + off * PARALLAX;
        var f = Math.max(0, 1 - Math.abs(off) / (vh * 0.7));
        focus = f * f * (3 - 2 * f);
      };
      whenNear(orbit, function () {
        size(); t = 4; place(0); draw();
        requestAnimationFrame(function () { cv.classList.add('on'); });
        smooth.add(function (lag) { place(lag); if (!running) draw(); });
        if (window.ResizeObserver) { var ko = ''; new ResizeObserver(function () { var kz = pin.clientWidth + 'x' + pin.clientHeight; if (kz !== ko) { ko = kz; size(); smooth.refresh(); draw(); } }).observe(pin); }
        else window.addEventListener('resize', function () { size(); draw(); });
        if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { if (!running) draw(); });
        if (reduce) return;
        if ('IntersectionObserver' in window) new IntersectionObserver(function (es) { inView = es[0].isIntersecting; inView ? start() : stop(); }, { rootMargin: '80px 0px' }).observe(orbit);
        else { inView = true; start(); }
        document.addEventListener('visibilitychange', function () { document.hidden ? stop() : start(); });
      });
    })();
  }

  /* ---------- About card: tap opens the panel on touch screens ---------- */
  var abCard = document.querySelector('.ab-card');
  if (abCard && window.matchMedia('(hover: none)').matches) {
    abCard.addEventListener('click', function (e) { if (!e.target.closest('a')) abCard.classList.toggle('is-open'); });
  }
  /* ---------- Project inquiry: compose an email from the form (no server involved) ---------- */
  var MAILTO = 'aleksa.pjanic@opticco.tech';
  var iq = document.getElementById('inquiry');
  var composeInquiry = function (d) {
    var subject = 'Project inquiry' + (d.organization ? ' from ' + d.organization : d.name ? ' from ' + d.name : '');
    var body = 'Name: ' + (d.name || '') + '\n' + 'Email: ' + (d.email || '') + '\n' + (d.organization ? 'Organization: ' + d.organization + '\n' : '') + '\nProject details:\n' + (d.details || '');
    return 'mailto:' + MAILTO + '?subject=' + encodeURIComponent(subject) + '&body=' + encodeURIComponent(body);
  };
  if (iq) {
    var iqStatus = iq.querySelector('.ff-status');
    iq.addEventListener('submit', function (e) {
      e.preventDefault();
      if (!iq.checkValidity()) { iq.reportValidity(); return; }
      var d = {}; new FormData(iq).forEach(function (v, k) { d[k] = String(v).trim(); });
      var url = composeInquiry(d);
      var msg = 'Your email app should open with the inquiry filled in. If it does not, write to ' + MAILTO + '.';
      if (e.agentInvoked && typeof e.respondWith === 'function') e.respondWith(Promise.resolve('Email draft prepared for ' + MAILTO + '. The user sends it from their email app.'));
      iqStatus.textContent = msg;
      window.location.href = url;
    });
  }

  /* ---------- WebMCP: tools an AI agent can call on this page ----------
     Registered only where the browser supports WebMCP (document.modelContext). The text comes from the
     page itself, so the answers always match what is on the site. */
  (function () {
    var mc = document.modelContext || navigator.modelContext;
    if (!mc || typeof mc.registerTool !== 'function') return;
    var SECTIONS = {
      spectrometers: '#spectrometers', design_prototyping_manufacturing: '#custom-optical-assemblies',
      low_cte_assemblies: '#engineering', space_and_cubesat: '#space-cubesat',
      computational_hdr_spectroscopy: '#technology', about: '#about', faq: '#questions', contact: '#contact'
    };
    var NAMES = Object.keys(SECTIONS);
    var textOf = function (el) {
      var out = [], walk = function (n) {
        if (n.nodeType === 3) { out.push(n.nodeValue); return; }
        if (n.nodeType !== 1) return;
        var t = n.tagName;
        if (t === 'SCRIPT' || t === 'STYLE' || t === 'SVG' || t === 'CANVAS' || t === 'svg' || n.getAttribute('aria-hidden') === 'true' || t === 'FORM') return;
        for (var c = n.firstChild; c; c = c.nextSibling) walk(c);
        if (/^(P|H1|H2|H3|H4|LI|DIV|ARTICLE|SECTION)$/.test(t)) out.push('\n');
      };
      walk(el);
      return out.join(' ').replace(/[ \t]+/g, ' ').replace(/ *\n[ \n]*/g, '\n').trim();
    };
    var tools = [
      {
        name: 'get_opticco_overview',
        description: 'Summary of Opticco LLC: what the company builds (high-resolution echelle spectrometers and custom optical assemblies), who founded it, where it is based, and how to contact it.',
        inputSchema: { type: 'object', properties: {}, additionalProperties: false },
        annotations: { readOnlyHint: true },
        execute: function () {
          return [textOf(document.getElementById('hero-title')), textOf(document.querySelector('.hero .lead')),
                  textOf(document.querySelector('.ab-lead')), textOf(document.querySelector('.ab-copy > p:not(.ab-tag):not(.ab-lead)')),
                  'Contact: ' + MAILTO + ' (Aleksa Pjanic, Founder & CEO, Opticco LLC, Illinois, United States).'].join('\n\n');
        }
      },
      {
        name: 'get_section_details',
        description: 'Full text of one section of the Opticco site, for example the spectrometer platform, low-CTE assemblies, or CubeSat and space optics development.',
        inputSchema: {
          type: 'object',
          properties: { section: { type: 'string', enum: NAMES, description: 'Which section to read' } },
          required: ['section'], additionalProperties: false
        },
        annotations: { readOnlyHint: true },
        execute: function (input) {
          var el = document.querySelector(SECTIONS[input && input.section]);
          return el ? textOf(el) : 'Unknown section. Use one of: ' + NAMES.join(', ') + '.';
        }
      },
      {
        name: 'get_faq',
        description: 'Frequently asked questions about custom optical projects at Opticco, with answers: design and manufacturing scope, low-CTE assemblies, CubeSat availability, and what to send for a project.',
        inputSchema: { type: 'object', properties: {}, additionalProperties: false },
        annotations: { readOnlyHint: true },
        execute: function () {
          return $$('.fq-item').map(function (it) { return 'Q: ' + textOf(it.querySelector('.fq-btn span:nth-child(2)')) + '\nA: ' + textOf(it.querySelector('.fq-panel p')); }).join('\n\n');
        }
      },
      {
        name: 'show_section',
        description: 'Scroll the page to one section of the Opticco site so the user can see it.',
        inputSchema: {
          type: 'object',
          properties: { section: { type: 'string', enum: NAMES, description: 'Which section to show' } },
          required: ['section'], additionalProperties: false
        },
        annotations: { readOnlyHint: false },
        execute: function (input) {
          var el = document.querySelector(SECTIONS[input && input.section]);
          if (!el) return 'Unknown section. Use one of: ' + NAMES.join(', ') + '.';
          el.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' });
          return 'Showing the ' + input.section.replace(/_/g, ' ') + ' section.';
        }
      }
    ];
    tools.forEach(function (tool) {
      try { var r = mc.registerTool(tool); if (r && typeof r.catch === 'function') r.catch(function () {}); } catch (err) {}
    });
  })();

  /* ---------- FAQ accordions ---------- */
  $$('.fq-btn').forEach(function (btn) {
    btn.addEventListener('click', function () {
      var item = btn.closest('.fq-item'), open = !item.classList.contains('is-open');
      item.classList.toggle('is-open', open);
      btn.setAttribute('aria-expanded', open ? 'true' : 'false');
    });
  });

  /* ---------- CTA: the Opticco mark in glass, turning ----------
     The mark (Path2D from the logo's SVG path) is drawn as a stack of thin layers. Turning it around
     the vertical axis squeezes each layer horizontally and slides it sideways by its depth, which
     builds the solid. See the glass notes above mark(). */
  var cta = document.querySelector('.cta');
  if (cta) (function () {
    var cv = cta.querySelector('.cta-3d'), c = cv.getContext('2d');
    var MARK = new Path2D('M26.394 121.597c-1.66-.481-2.27-2.11-2.11-5.626.102-2.269.257-2.86.919-3.523l.796-.796 14.764-.175 14.765-.176.63-.876c.348-.482.68-1.174.74-1.537.083-.517-.293-.798-1.73-1.292-4.267-1.466-9.34-4.902-12.321-8.343-.975-1.125-2.386-3.055-3.136-4.289l-1.363-2.242-9.953-.175c-5.473-.097-10.207-.302-10.518-.458-.914-.456-1.362-1.873-1.362-4.308 0-1.951.123-2.401.86-3.138l.86-.86h41.803l1.025 1.024c.937.937 1.025 1.234 1.025 3.474 0 2.306-.064 2.504-1.079 3.358-1.064.895-1.153.907-6.836.907-5.43 0-5.757.04-5.757.669 0 .863 3.158 3.7 5.364 4.818.943.478 2.908 1.174 4.366 1.547 7.283 1.863 15.103-.244 20.86-5.62 1.44-1.345 3.285-3.47 4.1-4.72 1.818-2.79 3.41-6.806 4.074-10.273.657-3.437.633-8.583-.057-11.939-.6-2.924-2.212-7.09-3.275-8.47l-.663-.862-2.538 2.394c-1.603 1.512-3.38 2.788-4.827 3.465-1.926.901-2.712 1.07-4.944 1.067-3.371-.006-5.944-.966-8.861-3.307-1.18-.947-2.317-1.72-2.526-1.718-.21.001-1.515 1.855-2.9 4.119s-2.746 4.421-3.023 4.795c-.482.649-.837.465-8.085-4.16-4.17-2.662-7.58-5.018-7.58-5.237.002-.218 3.718-6.55 8.259-14.069 4.54-7.52 10.65-17.652 13.577-22.518s5.507-8.917 5.733-9.003c.361-.14 2.486 1.116 11.257 6.65 1.207.76 2.28 1.653 2.386 1.983.119.374-1.154 2.857-3.38 6.598-2.033 3.415-3.438 6.127-3.262 6.298.17.165 1.391.706 2.714 1.202 1.323.495 3.531 1.643 4.908 2.55 3.07 2.022 7.78 6.749 10.474 10.51 2.455 3.429 4.834 8.019 6.022 11.62 1.137 3.448 1.957 8.234 1.956 11.412-.003 5.163-1.764 12.568-4.072 17.127-2.611 5.159-7.797 11.148-12.222 14.115-1.15.771-3.515 2.12-5.255 2.997-3.003 1.514-3.159 1.648-3.05 2.63.062.568.363 1.31.667 1.647.495.548 1.356.614 8.048.614 7.964 0 9.472.25 10.248 1.7.208.389.379 2.05.379 3.69 0 2.649-.096 3.094-.846 3.967l-.846.984-32.02.06c-19.71.034-32.466-.07-33.183-.279zm47.152-64.83c1.324-.5 2.832-1.97 3.648-3.557.368-.716.669-1.943.669-2.728 0-1.563-.74-3.627-1.679-4.685-.785-.885-3.866-2.322-4.982-2.324-1.611-.003-3.513.724-4.76 1.819-.68.597-1.464 1.526-1.743 2.067-.28.54-.508 1.905-.508 3.034 0 1.657.194 2.357 1.007 3.64.654 1.03 1.544 1.853 2.541 2.346 1.675.83 4.194.997 5.807.388M42.244 77.886c-3.842-2.334-9.152-5.928-9.436-6.386-.129-.208.563-1.75 1.537-3.426 1.214-2.09 1.968-3.04 2.4-3.023.827.033 12.371 7.453 12.626 8.119.212.552-1.19 3.406-2.589 5.266-.47.627-1.058 1.14-1.306 1.14-.247 0-1.702-.76-3.232-1.69m33.434-64.595-5.513-3.534.5-1.194c.578-1.386 3.465-5.929 3.961-6.236.186-.114 2.528 1.146 5.205 2.801s5.144 3.253 5.481 3.551c.338.298.614.735.614.97 0 .692-3.93 7.176-4.35 7.176-.211 0-2.865-1.59-5.898-3.534');
    var BX = 16.5, BY = 2.3, BW = 82, BH = 119.6, MX = BX + BW / 2, MY = BY + BH / 2;
    var DEPTH = 18, CAM = 420;
    var SPEC = [[123, 63, 228], [59, 91, 255], [18, 181, 232], [34, 197, 94], [245, 217, 10], [255, 138, 31], [239, 68, 68]];
    var specAt = function (u) {
      u = Math.max(0, Math.min(0.9999, u)) * (SPEC.length - 1);
      var i = Math.floor(u), f = u - i, a = SPEC[i], b = SPEC[i + 1];
      return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, a[2] + (b[2] - a[2]) * f];
    };
    var SPH = [{ R: 78, r: 6, y: -34, ph: 0.4, sp: 0.5, col: 1 }, { R: 70, r: 3.6, y: 30, ph: 2.2, sp: 0.66, col: 2 },
               { R: 88, r: 4.6, y: 4, ph: 3.7, sp: 0.42, col: 4 }, { R: 64, r: 2.6, y: -52, ph: 5.1, sp: 0.78, col: 6 }, { R: 84, r: 2.4, y: 48, ph: 1.2, sp: 0.58, col: 0 }];
    var W = 0, H = 0, D = 1, K = 1, CX = 0, CY = 0, t = 0, ang = -0.6, boost = 0, last = 0, running = false, inView = false, introDone = false;
    var size = function () {
      W = cta.clientWidth; H = cta.clientHeight;
      D = Math.min(window.devicePixelRatio || 1, 1.5);
      if (W * H * D * D > 3e6) D = Math.max(1, Math.sqrt(3e6 / (W * H)));
      cv.width = Math.round(W * D); cv.height = Math.round(H * D);
      K = Math.min(H * 0.5, W * (W < 700 ? 0.8 : 0.4)) / BH;     // px per path unit; the mark fits inside the cube
      CX = W / 2; CY = H * 0.5;
    };
    /* a wireframe cube around the mark, turning slowly: thin edges, a faint grid on each face, softer
       on the far side. Drawn in two passes so the near edges pass in front of the glass mark. */
    var CV = [], CE = [], CG = [];
    (function () {
      var i, j, a, sgn, k;
      for (i = 0; i < 8; i++) CV.push([(i & 1) ? 1 : -1, (i & 2) ? 1 : -1, (i & 4) ? 1 : -1]);
      for (i = 0; i < 8; i++) for (j = i + 1; j < 8; j++) { var d = i ^ j; if (d === 1 || d === 2 || d === 4) CE.push([CV[i], CV[j]]); }
      for (a = 0; a < 3; a++) for (sgn = -1; sgn <= 1; sgn += 2) for (k = -0.5; k <= 0.51; k += 0.5) {
        var b1 = (a + 1) % 3, b2 = (a + 2) % 3, p0 = [0, 0, 0], p1 = [0, 0, 0], q0 = [0, 0, 0], q1 = [0, 0, 0];
        p0[a] = p1[a] = q0[a] = q1[a] = sgn;
        p0[b1] = p1[b1] = k; p0[b2] = -1; p1[b2] = 1;           // a line across the face, one way
        q0[b2] = q1[b2] = k; q0[b1] = -1; q1[b1] = 1;           // and the other way
        CG.push([p0, p1], [q0, q1]);
      }
    })();
    var cubeRot = { cy: 1, sy: 0, cx: 1, sx: 0, hE: 1, Dc: 1 };
    var cubeSetup = function () {
      var ay = t * 0.1 + 0.62, ax = -0.38 + Math.sin(t * 0.06) * 0.06;
      cubeRot.cy = Math.cos(ay); cubeRot.sy = Math.sin(ay); cubeRot.cx = Math.cos(ax); cubeRot.sx = Math.sin(ax);
      cubeRot.hE = Math.min(W * (W < 700 ? 0.24 : 0.2), H * 0.24); cubeRot.Dc = cubeRot.hE * 4.4;   // stays well inside the section
    };
    var cp = function (v) {
      var r = cubeRot, x = v[0] * r.cy + v[2] * r.sy, z = -v[0] * r.sy + v[2] * r.cy;
      var y = v[1] * r.cx - z * r.sx; z = v[1] * r.sx + z * r.cx;
      var s0 = r.Dc / (r.Dc + z * r.hE);
      return [CX + x * r.hE * s0, CY - y * r.hE * s0, z];
    };
    var cube = function (front) {
      var lines = function (list, aNear, aFar) {
        for (var i = 0; i < list.length; i++) {
          var A = cp(list[i][0]), B = cp(list[i][1]), zm = (A[2] + B[2]) / 2;
          if ((zm < 0) !== front) continue;                      // z < 0 is the near side
          var al = front ? aNear : aFar * (0.6 + 0.4 * (1 - Math.min(1, zm)));
          c.strokeStyle = 'rgba(154,168,255,' + al.toFixed(3) + ')';
          c.beginPath(); c.moveTo(A[0], A[1]); c.lineTo(B[0], B[1]); c.stroke();
        }
      };
      c.lineWidth = 1;
      lines(CG, 0.07, 0.04);
      lines(CE, 0.26, 0.11);
      if (front) {                                               // small lit corners on the near side
        for (var i = 0; i < CV.length; i++) {
          var q = cp(CV[i]); if (q[2] > 0.2) continue;
          c.fillStyle = 'rgba(200,210,255,.55)';
          c.beginPath(); c.arc(q[0], q[1], 1.8, 0, Math.PI * 2); c.fill();
        }
      }
    };
    var sphere = function (sp) {
      var th = t * sp.sp + sp.ph, x = Math.cos(th) * sp.R, z = Math.sin(th) * sp.R, y = sp.y + Math.sin(t * 0.9 + sp.ph) * 4;
      var s = CAM / (CAM + z), px = CX + x * K * s, py = CY + y * K * s, r = sp.r * K * s * 0.6;
      var col = SPEC[sp.col];
      var g = c.createRadialGradient(px - r * 0.35, py - r * 0.4, r * 0.05, px, py, r);
      g.addColorStop(0, 'rgba(255,255,255,.95)'); g.addColorStop(0.16, 'rgba(190,200,255,.5)'); g.addColorStop(0.42, '#0B0D22');
      g.addColorStop(0.85, '#05061A'); g.addColorStop(1, 'rgba(' + col.join(',') + ',.95)');
      c.fillStyle = g; c.beginPath(); c.arc(px, py, r, 0, Math.PI * 2); c.fill();
    };
    /* Glass mark. Light comes from a sun in the upper left. The body is frosted, translucent glass:
       thin edge lines for its thickness and a faint blue tint. The rainbow is only what the sun does
       to the glass: a spectral glint that sweeps the face as it turns into the light, and dispersion
       along the edges when the side catches the sun. */
    var SUN_A = -0.55;                                            // the angle at which the face meets the sun
    var mark = function () {
      var ca = Math.cos(ang), sa = Math.sin(ang);
      var rel = ang - SUN_A;
      var glint = Math.pow(Math.max(0, Math.cos(rel)), 10) + Math.pow(Math.max(0, -Math.cos(rel)), 10);   // either face
      var edgeLit = Math.pow(Math.abs(Math.sin(rel)), 5);        // side turned to the sun
      var span = DEPTH * Math.abs(sa) * K;
      var n = Math.max(3, Math.min(30, Math.ceil(span / 2)));
      var aLayer = 1 - Math.pow(1 - 0.22, 1 / n);                  // the whole stack adds up to ~22% tint
      var k, s, f, z, col, i;
      for (i = 0; i <= n; i++) {
        f = i / n; z = ca >= 0 ? DEPTH / 2 - f * DEPTH : -DEPTH / 2 + f * DEPTH;   // far → near
        s = CAM / (CAM + z * ca); k = K * s;
        c.setTransform(D * ca * k, 0, 0, D * k, D * (CX + z * sa * k - MX * ca * k), D * (CY - MY * k));
        if (i < n) {
          // body: a faint blue tint plus a thin edge; the edge splits into the spectrum when lit
          col = specAt((z + DEPTH / 2) / DEPTH);
          var m = edgeLit * 0.85;
          var er = Math.round(205 + (col[0] - 205) * m), eg = Math.round(215 + (col[1] - 215) * m), eb = Math.round(255 + (col[2] - 255) * m);
          c.fillStyle = 'rgba(130,150,255,' + aLayer.toFixed(4) + ')'; c.fill(MARK);
          c.strokeStyle = 'rgba(' + er + ',' + eg + ',' + eb + ',' + (0.07 + 0.3 * edgeLit).toFixed(3) + ')';
          c.lineWidth = 1 / k; c.stroke(MARK);
          continue;
        }
        // the face: frost (hides the tunnel lines behind it), a white sheen from the sun's side
        c.fillStyle = 'rgba(16,22,72,.42)'; c.fill(MARK);
        var fr = c.createLinearGradient(BX, BY, BX + BW, BY + BH);
        fr.addColorStop(0, 'rgba(255,255,255,.26)'); fr.addColorStop(0.45, 'rgba(200,212,255,.10)'); fr.addColorStop(1, 'rgba(160,175,255,.04)');
        c.fillStyle = fr; c.fill(MARK);
        // the sun's glint: a spectral band that sweeps across the face as it turns into the light
        var sweep = 0.5 + Math.sin(rel) * 0.9;                     // where the band crosses the face (0..1 across)
        var x0 = BX + BW * (sweep - 0.55), x1 = BX + BW * (sweep + 0.55);
        var gb = c.createLinearGradient(x0, BY, x1, BY + BH * 0.55);
        var ga = 0.08 + 0.55 * glint;
        gb.addColorStop(0, 'rgba(255,255,255,0)');
        for (var j = 0; j < SPEC.length; j++) gb.addColorStop(0.2 + 0.6 * j / (SPEC.length - 1), 'rgba(' + SPEC[j].join(',') + ',' + ga.toFixed(3) + ')');
        gb.addColorStop(1, 'rgba(255,255,255,0)');
        c.globalCompositeOperation = 'lighter';
        c.fillStyle = gb; c.fill(MARK);
        var wb = c.createLinearGradient(x0, BY, x1, BY + BH * 0.55);   // the white core of the glint
        wb.addColorStop(0.42, 'rgba(255,255,255,0)'); wb.addColorStop(0.5, 'rgba(255,255,255,' + (0.06 + 0.4 * glint).toFixed(3) + ')'); wb.addColorStop(0.58, 'rgba(255,255,255,0)');
        c.fillStyle = wb; c.fill(MARK);
        c.globalCompositeOperation = 'source-over';
        // rim: bright where the sun hits (upper left), fading away from it
        var rg = c.createLinearGradient(BX, BY, BX + BW, BY + BH);
        rg.addColorStop(0, 'rgba(255,255,255,.9)'); rg.addColorStop(0.5, 'rgba(215,225,255,.35)'); rg.addColorStop(1, 'rgba(180,195,255,.18)');
        c.strokeStyle = rg; c.lineWidth = 1.4 / (k * Math.max(0.2, Math.abs(ca))); c.lineJoin = 'round';
        c.stroke(MARK);
      }
      c.setTransform(D, 0, 0, D, 0, 0);
    };
    /* the sun: a soft light high on the left, with a faint spectral streak where it meets the mark */
    var sun = function () {
      var sx = CX - Math.min(W, 1400) * 0.36, sy = H * 0.06, rr = Math.min(Math.max(W, H), 1600) * 0.42;   // tied to the content, not the screen edge
      var g = c.createRadialGradient(sx, sy, 0, sx, sy, rr);
      g.addColorStop(0, 'rgba(255,250,240,.20)'); g.addColorStop(0.25, 'rgba(200,210,255,.08)'); g.addColorStop(1, 'rgba(200,210,255,0)');
      c.fillStyle = g; c.fillRect(0, 0, W, H);
    };
    var draw = function () {
      c.setTransform(D, 0, 0, D, 0, 0);
      c.clearRect(0, 0, W, H);
      cubeSetup();
      sun();
      cube(false);
      var back = [], front = [];
      SPH.forEach(function (sp) { (Math.sin(t * sp.sp + sp.ph) > 0 ? back : front).push(sp); });
      back.forEach(sphere);
      mark();
      front.forEach(sphere);
      cube(true);
    };
    var tick = function (now) {
      if (!running) return;
      var dt = last ? Math.min(50, now - last) / 1000 : 0.016; last = now;
      boost *= Math.exp(-dt / 0.9);
      ang += (0.5 + boost) * dt; t += dt;
      draw(); requestAnimationFrame(tick);
    };
    var start = function () {
      if (running || reduce || !inView || document.hidden) return;
      if (!introDone) { boost = 7; introDone = true; }              // spins in fast the first time it appears
      running = true; last = 0; requestAnimationFrame(tick);
    };
    var stop = function () { running = false; };
    whenNear(cta, function () {
      size(); draw();
      requestAnimationFrame(function () { cv.classList.add('on'); });
      if (window.ResizeObserver) { var kc = ''; new ResizeObserver(function () { var kk = cta.clientWidth + 'x' + cta.clientHeight; if (kk !== kc) { kc = kk; size(); draw(); } }).observe(cta); }
      else window.addEventListener('resize', function () { size(); draw(); });
      if (reduce) return;
      if ('IntersectionObserver' in window) new IntersectionObserver(function (es) { inView = es[0].isIntersecting; inView ? start() : stop(); }, { threshold: 0.2 }).observe(cta);
      else { inView = true; start(); }
      document.addEventListener('visibilitychange', function () { document.hidden ? stop() : start(); });
    });
  })();

  /* ---------- Hero depth: grid, light and halo follow the pointer a little ---------- */
  var heroBg = hero.querySelector('.hero-bg');
  var P = { x: 0, y: 0 };                               // eased pointer, shared with the waterfall
  if (!reduce && finePointer) {
    var tx = 0, ty = 0, raf = 0;
    var loop = function () {
      P.x += (tx - P.x) * 0.08; P.y += (ty - P.y) * 0.08;
      heroBg.style.setProperty('--mx', P.x.toFixed(4)); heroBg.style.setProperty('--my', P.y.toFixed(4));
      raf = Math.abs(tx - P.x) > 0.001 || Math.abs(ty - P.y) > 0.001 ? requestAnimationFrame(loop) : 0;
    };
    hero.addEventListener('pointermove', function (e) {
      var r = hero.getBoundingClientRect();
      tx = ((e.clientX - r.left) / r.width - 0.5) * 2; ty = ((e.clientY - r.top) / r.height - 0.5) * 2;
      if (!raf) raf = requestAnimationFrame(loop);
    });
    hero.addEventListener('pointerleave', function () { tx = 0; ty = 0; if (!raf) raf = requestAnimationFrame(loop); });
  }

  /* ---------- Spectral waterfall: rows of spectra on a floor, flowing toward the viewer ----------
     Each row is one spectrum (emission lines on a soft continuum), coloured by wavelength from violet
     to red. Rows are drawn back to front and each one hides what is behind its peaks, which gives the
     landscape its depth. Pointer moves the vanishing point a little. */
  var cv = hero.querySelector('.hero-wave'), cx = cv.getContext('2d');
  var LINES = [[0.07, 0.55, 0.011], [0.16, 0.9, 0.008], [0.29, 0.45, 0.012], [0.37, 1, 0.007], [0.5, 0.6, 0.010],
               [0.6, 0.85, 0.008], [0.73, 0.5, 0.012], [0.85, 0.95, 0.008], [0.93, 0.4, 0.010]];
  var STOPS = [[0, '123,63,228'], [0.18, '59,91,255'], [0.36, '18,181,232'], [0.52, '34,197,94'], [0.68, '245,217,10'], [0.84, '255,138,31'], [1, '239,68,68']];
  var Z0 = 1.15, Z1 = 9.5, HC = 1, AMP = 0.3, SPEED = 0.3;
  var W = 0, H = 0, D = 1, HY = 0, F = 1, XW = 1, ROWS = 40, PTS = 240, rows = [], xs = [], time = 0, last = 0, running = false, visible = true;
  var qLevel = 0, dtBuf = [], TY = 360, MR = 240, lastScrollT = -1e9;
  /* while the page is being scrolled the waterfall holds still, so the browser only has to move layers */
  window.addEventListener('scroll', function () { lastScrollT = performance.now(); }, { passive: true });                          // adaptive quality: 0 full, 1 lighter, 2 lightest
  var hash = function (n) { var x = Math.sin(n * 127.1) * 43758.5453; return x - Math.floor(x); };
  var makeRow = function (id, z) {
    var extra = [];
    for (var k = 0; k < 3; k++) extra.push([hash(id * 3.1 + k), 0.12 + 0.3 * hash(id * 7.7 + k * 2.3), 0.007 + 0.01 * hash(id * 1.9 + k)]);
    return { id: id, z: z, extra: extra };
  };
  var spectrum = function (u, row) {
    var y = 0.1 * Math.exp(-Math.pow((u - 0.48) / 0.32, 2)), i, d, L;
    for (i = 0; i < LINES.length; i++) {
      L = LINES[i]; d = (u - L[0]) / L[2];
      if (d > -5 && d < 5) y += L[1] * (0.35 + 0.65 * (0.5 + 0.5 * Math.sin(row.id * 0.45 + i * 1.9 + time * 0.6))) * Math.exp(-0.5 * d * d);
    }
    for (i = 0; i < 3; i++) { L = row.extra[i]; d = (u - L[0]) / L[2]; if (d > -5 && d < 5) y += L[1] * Math.exp(-0.5 * d * d); }
    return y;
  };
  var layout = function () {
    var hr = hero.getBoundingClientRect(), eb = hero.querySelector('.eyebrow').getBoundingClientRect(), h1 = hero.querySelector('h1').getBoundingClientRect(), ct = hero.querySelector('.ctas').getBoundingClientRect();
    W = hero.clientWidth; H = hero.clientHeight;
    D = Math.min(window.devicePixelRatio || 1, 1.5);
    if (W * H * D * D > 3e6) D = Math.max(1, Math.sqrt(3e6 / (W * H)));
    D *= [1, 0.75, 0.55][qLevel];                       // lower resolution on a slow machine (see tick)
    cv.width = Math.round(W * D); cv.height = Math.round(H * D);
    HY = eb.top - hr.top - 24;                           // horizon just above the eyebrow
    F = (H * 1.02 - HY) * Z0 / HC;                       // nearest row sits at the bottom edge
    XW = (W * 0.85) / (F / Z0);                          // nearest row is ~1.7x the screen width
    // where to soften the lines behind the text block
    TY = (h1.top + ct.bottom) / 2 - hr.top;
    MR = Math.max(60, (ct.bottom - eb.top) * 0.62);
    var small = W < 700;
    var qs = [1, 0.8, 0.62][qLevel];
    var nRows = Math.round((small ? 26 : 36) * qs), nPts = Math.round((small ? 140 : 200) * qs);
    if (nRows !== rows.length || nPts !== PTS) {
      ROWS = nRows; PTS = nPts; rows = [];
      for (var i = 0; i < ROWS; i++) rows.push(makeRow(i, Z0 + (Z1 - Z0) * (i + 0.5) / ROWS));
      xs = []; for (var j = 0; j <= PTS; j++) xs.push(j / PTS);
    }
  };
  var draw = function () {
    cx.setTransform(D, 0, 0, D, 0, 0);
    cx.clearRect(0, 0, W, H);
    var vx = W / 2 + P.x * 36, hy = HY + P.y * 12;
    rows.sort(function (a, b) { return b.z - a.z; });  // back to front
    for (var r = 0; r < rows.length; r++) {
      var row = rows[r], z = row.z, s = F / z;
      var depth = (z - Z0) / (Z1 - Z0);
      var a = Math.min(1, (Z1 - z) / 1.6) * Math.min(1, (z - Z0) / 1.3) * (0.3 + 0.7 * (1 - depth)) * 0.8;
      if (a <= 0.01) continue;
      var base = hy + HC * s, xl = vx - XW * s, xr = vx + XW * s, span = xr - xl;
      // only the part of the row that is on screen
      var u0 = Math.max(0, (-24 - xl) / span), u1 = Math.min(1, (W + 24 - xl) / span);
      if (u1 <= u0) continue;
      var nSeg = Math.max(8, Math.ceil(PTS * (u1 - u0)));
      cx.beginPath();
      cx.moveTo(xl + span * u0, base + 1);
      for (var j = 0; j <= nSeg; j++) { var u = u0 + (u1 - u0) * j / nSeg; cx.lineTo(xl + span * u, base - AMP * spectrum(u, row) * s); }
      cx.lineTo(xl + span * u1, base + 1);
      cx.fillStyle = 'rgba(5,6,26,' + (0.78 * Math.min(1, a * 2.2)).toFixed(3) + ')';
      cx.fill();
      var g = cx.createLinearGradient(xl, 0, xr, 0);
      for (var k = 0; k < STOPS.length; k++) g.addColorStop(STOPS[k][0], 'rgba(' + STOPS[k][1] + ',' + a.toFixed(3) + ')');
      cx.strokeStyle = g;
      cx.lineWidth = 0.6 + 1.1 * (1 - depth);
      cx.stroke();
    }
    /* fade the lines behind the text: erase 78% of them in an ellipse around the headline and buttons.
       Done here, once per frame, instead of a CSS mask over the whole canvas, which is far more expensive. */
    cx.save();
    cx.globalCompositeOperation = 'destination-out';
    cx.translate(W / 2, TY); cx.scale(W * 0.46 / MR, 1);
    var er = cx.createRadialGradient(0, 0, 0, 0, 0, MR);
    er.addColorStop(0, 'rgba(0,0,0,.78)'); er.addColorStop(0.3, 'rgba(0,0,0,.78)'); er.addColorStop(1, 'rgba(0,0,0,0)');
    cx.fillStyle = er; cx.fillRect(-MR, -MR, MR * 2, MR * 2);
    cx.restore();
  };
  var tick = function (t) {
    if (!running) return;
    if (t - lastScrollT < 140) { last = t; requestAnimationFrame(tick); return; }
    var dt = last ? Math.min(50, t - last) / 1000 : 0.016; last = t;
    time += dt;
    /* if the machine can't keep up (median frame > 21 ms over 90 frames), step quality down, at most twice */
    if (qLevel < 2 && !document.hidden) {
      dtBuf.push(dt * 1000);
      if (dtBuf.length >= 90) {
        dtBuf.sort(function (a, b) { return a - b; });
        var med = dtBuf[45]; dtBuf = [];
        if (med > 21) { qLevel++; rows = []; layout(); }
      }
    }
    for (var i = 0; i < rows.length; i++) {
      rows[i].z -= SPEED * dt;
      if (rows[i].z < Z0) { var nr = makeRow(rows[i].id + rows.length, rows[i].z + (Z1 - Z0)); rows[i] = nr; }
    }
    draw();
    requestAnimationFrame(tick);
  };
  /* phones, tablets, touch screens: one still frame, no animation loop */
  var heroStill = window.matchMedia('(max-width: 900px), (hover: none)');
  var start = function () { if (running || reduce || heroStill.matches || !visible || document.hidden) return; running = true; last = 0; requestAnimationFrame(tick); };
  var stop = function () { running = false; };
  /* load, fonts and the first resize callback all ask for a relayout at start-up: do it once per frame, and only if
     the hero's size or text position actually changed */
  var lkey = '', lraf = 0;
  var relayout = function () {
    if (lraf) return;
    lraf = requestAnimationFrame(function () {
      lraf = 0;
      var e1 = hero.querySelector('.eyebrow'), e2 = hero.querySelector('.ctas');
      var k = hero.clientWidth + 'x' + hero.clientHeight + ':' + (e1 ? e1.offsetTop : 0) + ':' + (e2 ? e2.offsetTop : 0);
      if (k === lkey) return;
      lkey = k; layout(); draw();
    });
  };
  var onStill = function () { heroStill.matches ? stop() : start(); };
  if (heroStill.addEventListener) heroStill.addEventListener('change', onStill); else heroStill.addListener(onStill);
  relayout();
  requestAnimationFrame(function () { cv.classList.add('on'); });
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(relayout);
  window.addEventListener('load', relayout);
  if (window.ResizeObserver) { var key = ''; new ResizeObserver(function () { var k = hero.clientWidth + 'x' + hero.clientHeight; if (k !== key) { key = k; relayout(); } }).observe(hero); }
  else window.addEventListener('resize', relayout);
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(function (es) { visible = es[0].isIntersecting; visible ? start() : stop(); }).observe(hero);
  }
  document.addEventListener('visibilitychange', function () { document.hidden ? stop() : start(); });
  start();

  /* ---------- Spectrometers timeline: the dashed line draws itself in spectrum colours as you scroll,
     cards slide in from their side, and each dot lights up in the colour of the line where it sits ---------- */
  var track = document.querySelector('.tl-track');
  if (track) {
    var tlHead = document.querySelector('.tl-head');
    var tlItems = $$('.tl-item, .tl-end', track);
    var tlEnd = track.querySelector('.tl-end');
    var lineDone = track.querySelector('.tl-line-done'), tip = track.querySelector('.tl-tip');
    var LIGHT_STOPS = [[0, [109, 40, 217]], [0.18, [48, 70, 224]], [0.36, [8, 145, 178]], [0.52, [22, 163, 74]], [0.68, [202, 138, 4]], [0.84, [234, 88, 12]], [1, [220, 38, 38]]];
    var specAt = function (t) {
      t = Math.max(0, Math.min(1, t));
      for (var i = 1; i < LIGHT_STOPS.length; i++) {
        if (t <= LIGHT_STOPS[i][0]) {
          var a = LIGHT_STOPS[i - 1], b = LIGHT_STOPS[i], k = (t - a[0]) / (b[0] - a[0]);
          return 'rgb(' + [0, 1, 2].map(function (c) { return Math.round(a[1][c] + (b[1][c] - a[1][c]) * k); }).join(',') + ')';
        }
      }
      return 'rgb(220,38,38)';
    };
    var len = 1, dotOff = [];
    var measure = function () {
      var endDot = tlEnd.querySelector('.tl-dot');
      len = tlEnd.offsetTop + endDot.offsetTop + endDot.offsetHeight / 2;   // the line stops at the status dot
      track.style.setProperty('--len', len + 'px');
      dotOff = tlItems.map(function (it) { var d = it.querySelector('.tl-dot'); return it.offsetTop + d.offsetTop + d.offsetHeight / 2; });
      tlItems.forEach(function (it, i) { it.style.setProperty('--dc', specAt(dotOff[i] / len)); });
    };
    measure();
    if (reduce || !('IntersectionObserver' in window)) {
      lineDone.style.setProperty('--p', 1); tip.style.setProperty('--p', 1); tip.style.transform = 'translate3d(0,' + len + 'px,0)'; tip.style.setProperty('--tc', specAt(1));
      tlHead.classList.add('is-in');
      tlItems.forEach(function (it) { it.classList.add('is-in', 'is-reached'); });
      window.addEventListener('resize', measure);
    } else {
      var tio = new IntersectionObserver(function (entries) {
        entries.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add('is-in'); tio.unobserve(e.target); } });
      }, { rootMargin: '0px 0px -18% 0px', threshold: 0.15 });
      tio.observe(tlHead);
      tlItems.forEach(function (it) { tio.observe(it); });
      var lastP = '';
      var tlDraw = function (lag) {
        var r = track.getBoundingClientRect();
        var p = Math.max(0, Math.min(1, (window.innerHeight * 0.62 - (r.top + (lag || 0))) / len));
        var pv = p.toFixed(3);
        if (pv !== lastP) {
          lastP = pv;
          lineDone.style.setProperty('--p', pv);
          tip.style.setProperty('--p', pv);
          tip.style.transform = 'translate3d(0,' + (p * len).toFixed(1) + 'px,0)';
          tip.style.setProperty('--tc', specAt(p));
        }
        var reach = p * len;
        tlItems.forEach(function (it, i) { it.classList.toggle('is-reached', dotOff[i] <= reach + 1); });
      };
      var tlRelayout = function () { measure(); smooth.refresh(); };
      window.addEventListener('resize', tlRelayout);
      window.addEventListener('load', tlRelayout);
      if (document.fonts && document.fonts.ready) document.fonts.ready.then(tlRelayout);
      smooth.add(tlDraw);   // the line follows the eased scroll, so it draws smoothly with a mouse wheel too
    }
  }
})();
