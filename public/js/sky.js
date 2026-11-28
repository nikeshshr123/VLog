/* The star field: three depths of stars that drift apart as you move or scroll, and now and then a meteor. */
(function () {
  'use strict';
  extras();
  sky();

  function sky() {
  var c = document.getElementById('sky');
  if (!c || !c.getContext) return;
  var cosmos = c.dataset.cosmos === '1', links = [];
  var ctx = c.getContext('2d');
  var still = c.dataset.motion === '0' || window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var per = { sparse: 0.00009, medium: 0.00018, dense: 0.00034 }[c.dataset.density] || 0.00018;
  var css = getComputedStyle(document.documentElement);
  var light = document.documentElement.hasAttribute('data-light');
  var tint = (css.getPropertyValue('--glow') || '255,255,255').trim();
  var W = 0, H = 0, dpr = 1, stars = [], px = 0, py = 0, tx = 0, ty = 0, meteor = null, nextMeteor = 6000, last = 0, raf = 0;

  // A small seeded generator so the sky is the same sky on every visit.
  var seed = 20261128;
  function rnd() { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; }

  function build() {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    W = window.innerWidth; H = window.innerHeight;
    c.width = Math.round(W * dpr); c.height = Math.round(H * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    seed = 20261128; stars = [];
    var n = Math.min(cosmos ? 1300 : 900, Math.round(W * H * per * (cosmos ? 1.35 : 1)));
    for (var i = 0; i < n; i++) {
      var z = 0.25 + rnd() * rnd() * 0.75; // most stars are far away
      stars.push({ x: rnd(), y: rnd(), z: z, r: 0.35 + z * 1.15 * (0.5 + rnd() * 0.7), a: 0.25 + rnd() * 0.6, tw: rnd() * 6.28, sp: 0.4 + rnd() * 1.3, warm: rnd() < (cosmos ? 0.4 : 0.18), px: 0, py: 0 });
    }
    links = [];
    if (cosmos) constellations();
  }

  // Join a few bright neighbours into made-up constellations. They share a depth so they drift together.
  function constellations() {
    var bright = [];
    for (var i = 0; i < stars.length; i++) if (stars[i].z > 0.62) bright.push(i);
    var groups = Math.max(3, Math.round(W / 300));
    for (var g = 0; g < groups && bright.length > 6; g++) {
      var cur = bright[Math.floor(rnd() * bright.length)], z = stars[cur].z, used = [cur], len = 4 + Math.floor(rnd() * 3);
      stars[cur].r = Math.max(stars[cur].r, 1.5); stars[cur].a = 0.95;
      for (var k = 0; k < len; k++) {
        var best = -1, bd = 1e9;
        for (var m = 0; m < bright.length; m++) {
          var id = bright[m]; if (used.indexOf(id) >= 0) continue;
          var dx = (stars[id].x - stars[cur].x) * W, dy = (stars[id].y - stars[cur].y) * H, d = dx * dx + dy * dy;
          if (d > 1600 && d < bd) { bd = d; best = id; }
        }
        if (best < 0 || bd > 200 * 200) break;
        stars[best].z = z; stars[best].r = Math.max(stars[best].r, 1.4); stars[best].a = 0.9;
        links.push([cur, best]); used.push(best); cur = best;
      }
    }
  }

  function draw(t) {
    ctx.clearRect(0, 0, W, H);
    px += (tx - px) * 0.04; py += (ty - py) * 0.04;
    var sy = window.scrollY || 0;
    for (var i = 0; i < stars.length; i++) {
      var s = stars[i];
      var x = (s.x * W + px * 26 * s.z) % W; if (x < 0) x += W;
      var y = (s.y * H + py * 18 * s.z - sy * 0.09 * s.z) % H; if (y < 0) y += H;
      var a = s.a * (still ? 1 : 0.72 + 0.28 * Math.sin(s.tw + t * 0.001 * s.sp));
      ctx.fillStyle = light ? 'rgba(255,255,255,' + a.toFixed(3) + ')' : (s.warm ? 'rgba(' + tint + ',' + a.toFixed(3) + ')' : 'rgba(255,255,255,' + a.toFixed(3) + ')');
      s.px = x; s.py = y;
      ctx.beginPath(); ctx.arc(x, y, s.r, 0, 6.2832); ctx.fill();
      if (s.z > 0.82 && !light) { ctx.fillStyle = 'rgba(' + tint + ',' + (a * 0.12).toFixed(3) + ')'; ctx.beginPath(); ctx.arc(x, y, s.r * 3.4, 0, 6.2832); ctx.fill(); }
    }
    if (links.length) {
      ctx.strokeStyle = 'rgba(' + tint + ',0.16)'; ctx.lineWidth = 0.7; ctx.beginPath();
      for (var j = 0; j < links.length; j++) {
        var a1 = stars[links[j][0]], b1 = stars[links[j][1]];
        if (Math.abs(a1.px - b1.px) > W * 0.4 || Math.abs(a1.py - b1.py) > H * 0.4) continue; // a star wrapped round the edge
        ctx.moveTo(a1.px, a1.py); ctx.lineTo(b1.px, b1.py);
      }
      ctx.stroke();
    }
    if (meteor) {
      var m = meteor, k = (t - m.t0) / m.dur;
      if (k >= 1) meteor = null;
      else {
        var hx = m.x + m.dx * k, hy = m.y + m.dy * k, fade = Math.sin(Math.PI * k);
        var g = ctx.createLinearGradient(hx, hy, hx - m.dx * 0.16, hy - m.dy * 0.16);
        g.addColorStop(0, 'rgba(255,255,255,' + (0.85 * fade).toFixed(3) + ')'); g.addColorStop(1, 'rgba(255,255,255,0)');
        ctx.strokeStyle = g; ctx.lineWidth = 1.3; ctx.beginPath(); ctx.moveTo(hx, hy); ctx.lineTo(hx - m.dx * 0.16, hy - m.dy * 0.16); ctx.stroke();
      }
    }
  }

  function frame(t) {
    raf = requestAnimationFrame(frame);
    if (t - last < 33) return; // 30 frames a second is plenty for starlight
    last = t;
    if (!meteor && !light && t > nextMeteor) {
      meteor = { t0: t, dur: 900 + Math.random() * 500, x: W * (0.15 + Math.random() * 0.7), y: H * Math.random() * 0.4, dx: W * (0.22 + Math.random() * 0.2) * (Math.random() < 0.5 ? -1 : 1), dy: H * (0.16 + Math.random() * 0.14) };
      nextMeteor = t + (cosmos ? 5000 : 14000) + Math.random() * (cosmos ? 9000 : 22000);
    }
    draw(t);
  }

  build(); draw(0);
  var rt;
  window.addEventListener('resize', function () { clearTimeout(rt); rt = setTimeout(function () { build(); draw(performance.now()); }, 120); });
  if (still) return;
  window.addEventListener('pointermove', function (e) { tx = e.clientX / W - 0.5; ty = e.clientY / H - 0.5; }, { passive: true });
  document.addEventListener('visibilitychange', function () {
    cancelAnimationFrame(raf);
    if (!document.hidden) raf = requestAnimationFrame(frame);
  });
  raf = requestAnimationFrame(frame);
  }

  // Small things that move outside the star canvas: orbiting moonlets and picture cards that lean toward the pointer.
  function extras() {
    var quiet = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    var host = document.querySelector('.hero-moon'), orbs = document.querySelectorAll('.orbit');
    if (host && orbs.length) {
      var cfg = [{ r: 0.50, sp: 0.00016, ph: 0.6, tilt: 0.30 }, { r: 0.60, sp: -0.00009, ph: 3.4, tilt: 0.22 }];
      var place = function (t) {
        var w = host.clientWidth;
        for (var i = 0; i < orbs.length; i++) {
          var o = cfg[i % cfg.length], a = o.ph + t * o.sp, depth = Math.sin(a);
          var x = Math.cos(a) * o.r * w, y = depth * o.r * w * o.tilt - Math.cos(a) * w * 0.05;
          orbs[i].style.transform = 'translate(' + x.toFixed(1) + 'px,' + y.toFixed(1) + 'px) translate(-50%,-50%) scale(' + (0.8 + 0.3 * depth).toFixed(3) + ')';
          orbs[i].style.zIndex = depth > 0 ? 3 : 0; // in front of the big moon on the near half of the orbit, behind it on the far half
        }
      };
      place(0);
      if (!quiet && host.dataset.motion !== '0') (function spin(t) { place(t); requestAnimationFrame(spin); })(0);
    }
    if (quiet || !window.matchMedia('(hover: hover)').matches) return;
    document.querySelectorAll('[data-tilt]').forEach(function (el) {
      el.addEventListener('pointermove', function (e) {
        var b = el.getBoundingClientRect(), x = (e.clientX - b.left) / b.width - 0.5, y = (e.clientY - b.top) / b.height - 0.5;
        el.style.transform = 'perspective(700px) rotateY(' + (x * 9).toFixed(2) + 'deg) rotateX(' + (-y * 9).toFixed(2) + 'deg) translateZ(6px)';
      });
      el.addEventListener('pointerleave', function () { el.style.transform = ''; });
    });
  }
})();
