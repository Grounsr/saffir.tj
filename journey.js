// ============================================================
// ZARRIN & SAFFIR — the scroll journey
// One pinned, full-screen stage. Scrolling moves a camera
// forward: field → boll → harvest → the plant, then through each
// hall's far doorway (ginning → spinning → weaving) and out into
// the light, where the fabric itself is drawn on a canvas.
// ============================================================
(function () {
  'use strict';

  var section = document.querySelector('.journey');
  if (!section) return;
  var stage = section.querySelector('.jr-stage');
  var canvas = section.querySelector('.jr-canvas');
  var ctx = canvas.getContext('2d');
  var flash = section.querySelector('.jr-flash');
  var hint = section.querySelector('.jr-hint');
  var anchor = section.querySelector('.jr-anchor');
  var photos = Array.prototype.slice.call(section.querySelectorAll('.jr-photo'));
  var photoImgs = photos.map(function (p) { return p.querySelector('img'); });
  var copies = Array.prototype.slice.call(section.querySelectorAll('.jr-copy'));
  var railBtns = Array.prototype.slice.call(section.querySelectorAll('.jr-rail button'));
  var railFill = section.querySelector('.jr-rail-fill');
  var root = document.documentElement;
  var reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
  var phoneMQ = matchMedia('(max-width: 767px)');

  // chapter positions in scroll units
  var CH = [0, 1, 2, 3, 4, 5, 6, 7, 8];
  var U = 8.3;
  var N = CH.length;

  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function smooth(t) { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); }
  function ramp(v, a, b) { return smooth((v - a) / (b - a)); }
  function lerp(a, b, t) { return a + (b - a) * t; }
  function easeInOut(t) { t = clamp(t, 0, 1); return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; }

  // scroll units → chapter index with a pause on each chapter
  function chapterAt(u) {
    if (u >= CH[N - 1]) return { s: N - 1, raw: N - 1 + (u - CH[N - 1]) };
    var i = 0;
    while (i < N - 2 && u >= CH[i + 1]) i++;
    var f = (u - CH[i]) / (CH[i + 1] - CH[i]);
    return { s: i + smooth((f - 0.2) / 0.6), raw: i + f };
  }

  // ---------------- canvas: the finished fabric, close up ----------------
  var W = 1, H = 1, dpr = 1;
  function resize() {
    var r = stage.getBoundingClientRect();
    W = Math.max(1, r.width); H = Math.max(1, r.height);
    dpr = Math.min(window.devicePixelRatio || 1, phoneMQ.matches ? 1.75 : 2);
    canvas.width = Math.round(W * dpr);
    canvas.height = Math.round(H * dpr);
    var range = section.offsetHeight - innerHeight;
    if (anchor) anchor.style.top = Math.round((CH[5] / U) * range) + 'px';
  }
  function rgba(c, a) { return 'rgba(' + c[0] + ',' + c[1] + ',' + c[2] + ',' + a.toFixed(3) + ')'; }

  function drawWeave(time) {
    var k = 1;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);
    ctx.fillStyle = 'rgba(14,11,8,' + k.toFixed(3) + ')';
    ctx.fillRect(0, 0, W, H);
    var g = ctx.createRadialGradient(W / 2, H * 0.48, 0, W / 2, H * 0.48, Math.max(W, H) * 0.65);
    g.addColorStop(0, rgba([120, 86, 40], 0.55 * k));
    g.addColorStop(1, rgba([10, 8, 6], 0));
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);
    var gap = Math.max(14, Math.min(W, H) / 26);
    var amp = gap * 0.22;
    ctx.lineWidth = Math.max(1, gap * 0.08);
    for (var pass = 0; pass < 2; pass++) {
      ctx.beginPath();
      if (pass === 0) {
        for (var y = -gap; y < H + gap; y += gap) {
          for (var x = 0; x <= W; x += 8) {
            var yy = y + Math.sin((x / gap) * Math.PI + time * 0.6) * amp;
            if (x) ctx.lineTo(x, yy); else ctx.moveTo(x, yy);
          }
        }
        ctx.strokeStyle = rgba([243, 218, 154], 0.32 * k);
      } else {
        for (var x2 = -gap; x2 < W + gap; x2 += gap) {
          for (var y2 = 0; y2 <= H; y2 += 8) {
            var xx = x2 + Math.sin((y2 / gap) * Math.PI + time * 0.6 + Math.PI) * amp;
            if (y2) ctx.lineTo(xx, y2); else ctx.moveTo(xx, y2);
          }
        }
        ctx.strokeStyle = rgba([244, 236, 220], 0.18 * k);
      }
      ctx.stroke();
    }
    var v = ctx.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.2, W / 2, H / 2, Math.max(W, H) * 0.75);
    v.addColorStop(0, 'rgba(8,6,4,0.35)');
    v.addColorStop(1, 'rgba(5,4,3,0.95)');
    ctx.fillStyle = v;
    ctx.fillRect(0, 0, W, H);
  }

  // ---------------- scroll state ----------------
  var range = 1, top0 = 0;
  function measure() {
    top0 = section.getBoundingClientRect().top + scrollY;
    range = Math.max(1, section.offsetHeight - innerHeight);
    resize();
  }
  measure();
  addEventListener('resize', measure, { passive: true });
  addEventListener('load', measure);
  
  var cur = null, pointer = { x: 0, y: 0 }, pv = { x: 0, y: 0 };
  addEventListener('pointermove', function (e) {
    if (e.pointerType !== 'mouse') return;
    pointer.x = e.clientX / innerWidth * 2 - 1;
    pointer.y = e.clientY / innerHeight * 2 - 1;
  }, { passive: true });

  railBtns.forEach(function (b) {
    b.addEventListener('click', function () {
      var i = +b.getAttribute('data-go');
      var u = CH[i] + (i ? 0.02 : 0);
      scrollTo({ top: top0 + (u / U) * range + 1, behavior: reduceMotion ? 'auto' : 'smooth' });
    });
  });

  var lastActive = -1, last = performance.now();
  function frame(now) {
    requestAnimationFrame(frame);
    var dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    var y = scrollY;
    var inView = y < top0 + section.offsetHeight && y + innerHeight > top0;
    var onJ = y < top0 + range + innerHeight * 0.3;
    if (onJ !== root.classList.contains('on-journey')) { root.classList.toggle('on-journey', onJ); dispatchEvent(new Event('scroll')); }
    if (!inView) return;

    var u = clamp((y - top0) / range, 0, 1) * U;
    var target = chapterAt(u);
    if (!cur || reduceMotion) cur = { s: target.s, raw: target.raw };
    else {
      var k = 1 - Math.pow(0.0025, dt);
      cur.s = lerp(cur.s, target.s, k);
      cur.raw = lerp(cur.raw, target.raw, k);
      if (Math.abs(cur.s - target.s) < 0.0004) cur.s = target.s;
    }
    var s = cur.s;

    // pointer parallax (mouse) or a slow breath (touch)
    if (pointer.x || pointer.y) { pv.x = lerp(pv.x, pointer.x, 1 - Math.pow(0.05, dt)); pv.y = lerp(pv.y, pointer.y, 1 - Math.pow(0.05, dt)); }
    else if (!reduceMotion) { pv.x = Math.sin(now / 4200) * 0.35; pv.y = Math.cos(now / 5200) * 0.2; }

    // photos: each scene drifts forward; leaving it, the camera flies on
    // into its vanishing point (the doorway, inside the plant)
    var flashA = 0, flashAt = null;
    for (var i = 0; i < photos.length; i++) {
      var door = i >= 4;
      var isLast = i === photos.length - 1;
      var inA = i === 0 ? 1 : door ? ramp(s, i - 0.32, i - 0.12) : ramp(s, i - 0.55, i - 0.12);
      var out = ramp(s, i + 0.3, i + 0.9);
      var outA = door ? ramp(s, i + 0.62, i + 0.86) : ramp(s, i + 0.45, i + 0.88);
      var o = inA * (1 - outA);
      var el = photos[i];
      if (o <= 0.001) { if (el._o !== 0) { el.style.opacity = '0'; el.style.visibility = 'hidden'; el._o = 0; } continue; }
      el.style.visibility = 'visible';
      el.style.opacity = o.toFixed(3);
      el._o = o;
      var life = clamp(cur.raw - i + 0.6, 0, 1.6);
      var zoom = door ? 1 + Math.pow(out, 2.2) * 5.5 : 1 + out * out * (i === 3 ? 0.7 : 1.6);
      var sc = (1.02 + life * 0.06) * zoom;
      var near = Math.pow(sc, 1.45) * (1 + life * 0.025);
      var tx = (-pv.x * 0.7).toFixed(2) + '%,' + (-pv.y * 0.45).toFixed(2) + '%';
      el._b = el._b || el.querySelector('.jr-base');
      el._n = el._n || el.querySelector('.jr-near');
      el._b.style.transform = 'translate(' + tx + ') scale(' + sc.toFixed(4) + ')';
      el._n.style.transform = 'translate(' + (-pv.x * 1.3).toFixed(2) + '%,' + (-pv.y * 0.8).toFixed(2) + '%) scale(' + near.toFixed(4) + ')';
      el._b.style.setProperty('--blur', door ? '0' : (out * 6).toFixed(2));
      el.style.setProperty('--dark', i === 3 ? (ramp(s, 3.35, 3.8) * 0.45).toFixed(3) : '0');
      if (door) {
        var f = ramp(s, i + 0.45, i + 0.78) * (1 - ramp(s, i + 0.8, i + 1.05));
        if (isLast) f = ramp(s, i + 0.45, i + 0.8) * (1 - ramp(s, i + 0.82, i + 1.0) * 0.95);
        if (f > flashA) { flashA = f; flashAt = el; }
      }
    }
    if (flashAt) {
      flash.style.setProperty('--fx', flashAt.style.getPropertyValue('--ox'));
      flash.style.setProperty('--fy', flashAt.style.getPropertyValue('--oy'));
    }
    flash.style.opacity = flashA.toFixed(3);

    // the fabric, at the end of the journey
    var cA = ramp(s, N - 1.25, N - 1.02);
    canvas.style.opacity = cA.toFixed(3);
    if (cA > 0.001) drawWeave(reduceMotion ? 0 : now / 1000);

    // chapter copy
    for (var c = 0; c < copies.length; c++) {
      var d = s - c;
      var ad = Math.abs(d);
      var co = c === N - 1 ? ramp(s, N - 1.28, N - 1.02) : 1 - ramp(ad, 0.16, 0.42);
      if (c === 0) co = 1 - ramp(s, 0.18, 0.42);
      var ce = copies[c];
      if (co <= 0.001) { if (ce._o !== 0) { ce.classList.remove('on'); ce.style.opacity = '0'; ce._o = 0; } continue; }
      ce.classList.add('on');
      ce.style.opacity = co.toFixed(3);
      ce._o = co;
      var ty = -d * 60, tz = (1 - co) * 0.06;
      ce.style.transform = (c === N - 1 ? 'translate(-50%, -50%) ' : '') + 'translate3d(0,' + ty.toFixed(1) + 'px,0) scale(' + (1 - tz).toFixed(3) + ')';
      ce.style.filter = co < 0.98 ? 'blur(' + ((1 - co) * 6).toFixed(2) + 'px)' : 'none';
    }
    if (phoneMQ.matches) {
      // keep the final copy centred horizontally on phones
      var fe = copies[N - 1];
      if (fe._o) fe.style.transform = fe.style.transform.replace('translate(-50%, -50%) ', 'translate(0, -50%) ');
    }

    if (hint) hint.style.opacity = (1 - ramp(s, 0.03, 0.2)).toFixed(3);

    // rail
    var active = Math.round(s);
    if (railFill) railFill.style.transform = (phoneMQ.matches ? 'scaleX(' : 'scaleY(') + (s / (N - 1)).toFixed(4) + ')';
    if (active !== lastActive) {
      railBtns.forEach(function (b, idx) {
        b.classList.toggle('on', idx === active);
        b.classList.toggle('past', idx < active);
      });
      if (lastActive >= 0 && window.saffirBuzz) window.saffirBuzz(8);
      lastActive = active;
    }
  }
  requestAnimationFrame(frame);
})();
