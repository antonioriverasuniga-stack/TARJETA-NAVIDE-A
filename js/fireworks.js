/* =====================================================
   Fuegos artificiales en <canvas>
   Cohetes con estela + explosiones: peonía, anillo,
   corazón, sauce dorado y doble. Incluye gran final.
   ===================================================== */
(function (global) {
  'use strict';

  const canvas = document.getElementById('sky');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');

  const reduceMotion = global.matchMedia && global.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const lowPower = (navigator.hardwareConcurrency || 4) <= 4 || global.innerWidth < 600;
  const MAX_PARTICLES = lowPower ? 650 : 1400;
  let DENSITY = lowPower ? 0.7 : 1;

  let W = 0, H = 0, DPR = 1, scale = 1;
  const rockets = [];
  const parts = [];
  let running = false, last = 0;
  let ambientOn = true, nextAmbient = 0;
  const timeouts = [];

  // Paletas (tono, saturación, luminosidad)
  const PALETTES = [
    { h: [40, 48], s: 95, l: 62 },   // oro
    { h: [40, 48], s: 95, l: 62 },   // oro (más frecuente)
    { h: [340, 352], s: 85, l: 72 }, // rosa
    { h: [45, 45], s: 15, l: 94 },   // blanco perla
    { h: [28, 34], s: 100, l: 66 },  // ámbar
    { h: [196, 208], s: 85, l: 76 }, // azul hielo
    { h: [268, 285], s: 80, l: 76 }  // violeta
  ];

  const rand = (a, b) => a + Math.random() * (b - a);
  const pick = (arr) => arr[(Math.random() * arr.length) | 0];

  function resize() {
    DPR = Math.min(global.devicePixelRatio || 1, 2);
    W = global.innerWidth; H = global.innerHeight;
    canvas.width = Math.round(W * DPR);
    canvas.height = Math.round(H * DPR);
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    scale = Math.max(0.6, Math.min(1.25, Math.min(W, H) / 650));
  }

  function spawn(x, y, vx, vy, hue, sat, lig, life, size, grav, fric, flicker) {
    if (parts.length >= MAX_PARTICLES) return;
    parts.push({ x: x, y: y, px: x, py: y, vx: vx, vy: vy, h: hue, s: sat, l: lig, life: life, age: 0, size: size, grav: grav, fric: fric, fl: flicker });
  }

  /* ---------- Tipos de explosión ---------- */
  function color() {
    const p = pick(PALETTES);
    return { h: rand(p.h[0], p.h[1]), s: p.s, l: p.l };
  }

  function peony(x, y, c) {
    c = c || color();
    const n = Math.round(95 * DENSITY), sp = 4.6 * scale;
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2, v = rand(0.6, 1) * sp;
      spawn(x, y, Math.cos(a) * v, Math.sin(a) * v, c.h + rand(-6, 6), c.s, c.l + rand(-6, 8), rand(1.0, 1.7), rand(1.2, 2.2), 0.035, 0.962, Math.random() < 0.25);
    }
  }

  function ring(x, y, c) {
    c = c || color();
    const n = Math.round(70 * DENSITY), sp = 4.4 * scale, tilt = rand(0.45, 1);
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2;
      spawn(x, y, Math.cos(a) * sp, Math.sin(a) * sp * tilt, c.h, c.s, c.l, rand(1.2, 1.6), 1.9, 0.03, 0.964, false);
    }
  }

  function heartBurst(x, y, c) {
    c = c || { h: rand(338, 352), s: 88, l: 70 };
    const n = Math.round(110 * DENSITY), s = 0.31 * scale;
    for (let i = 0; i < n; i++) {
      const t = (i / n) * Math.PI * 2;
      const hx = 16 * Math.pow(Math.sin(t), 3);
      const hy = -(13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t));
      spawn(x, y, hx * s, hy * s, c.h, c.s, c.l, 1.9, 2.1, 0.012, 0.955, false);
    }
    // Destello dorado en el centro
    for (let i = 0; i < Math.round(18 * DENSITY); i++) {
      const a = Math.random() * Math.PI * 2, v = rand(0.4, 1.8) * scale;
      spawn(x, y, Math.cos(a) * v, Math.sin(a) * v, 45, 95, 75, rand(0.8, 1.3), 1.6, 0.02, 0.95, true);
    }
  }

  function willow(x, y) {
    const n = Math.round(80 * DENSITY);
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2, v = rand(0.5, 1) * 3.4 * scale;
      spawn(x, y, Math.cos(a) * v, Math.sin(a) * v, rand(40, 46), 95, rand(60, 72), rand(2.2, 3.1), 1.5, 0.05, 0.978, true);
    }
  }

  function double(x, y) {
    const c = color();
    peony(x, y, c);
    ring(x, y, { h: 45, s: 15, l: 94 });
  }

  const TYPES = { peony: peony, ring: ring, heart: heartBurst, willow: willow, double: double };

  function explode(x, y, type, quiet) {
    const base = DENSITY;
    if (quiet) DENSITY = base * 0.6; // los ambientales son más discretos
    (TYPES[type] || peony)(x, y);
    DENSITY = base;
    if (global.Music) Music.pop(quiet ? 0.28 : 0.55);
  }

  /* ---------- Cohetes ---------- */
  function launch(tx, ty, type, quiet) {
    const x0 = Math.max(W * 0.1, Math.min(W * 0.9, tx + rand(-W * 0.12, W * 0.12)));
    rockets.push({ x0: x0, y0: H + 10, tx: tx, ty: ty, age: 0, T: rand(0.85, 1.35), type: type || pick(['peony', 'peony', 'ring', 'double', 'heart', 'willow']), quiet: !!quiet });
    if (global.Music) Music.whoosh(quiet ? 0.3 : 0.6);
    kick();
  }

  function randomTarget() {
    return { x: rand(W * 0.12, W * 0.88), y: rand(H * 0.12, H * 0.5) };
  }

  /* ---------- Bucle ---------- */
  function step(now) {
    if (!running) return;
    const dt = Math.min(0.05, (now - last) / 1000 || 0.016);
    last = now;
    const k = dt * 60;

    // Desvanecer cuadro anterior (estelas)
    ctx.globalCompositeOperation = 'destination-out';
    ctx.fillStyle = 'rgba(0,0,0,0.22)';
    ctx.fillRect(0, 0, W, H);
    ctx.globalCompositeOperation = 'lighter';
    ctx.lineCap = 'round';

    // Cohetes
    for (let i = rockets.length - 1; i >= 0; i--) {
      const r = rockets[i];
      r.age += dt;
      const p = Math.min(1, r.age / r.T), e = 1 - Math.pow(1 - p, 3);
      const x = r.x0 + (r.tx - r.x0) * p, y = r.y0 + (r.ty - r.y0) * e;
      if (r.px !== undefined) {
        ctx.strokeStyle = 'rgba(255,224,150,0.7)';
        ctx.lineWidth = 1.6;
        ctx.beginPath(); ctx.moveTo(r.px, r.py); ctx.lineTo(x, y); ctx.stroke();
      }
      r.px = x; r.py = y;
      if (Math.random() < 0.8) spawn(x, y, rand(-0.4, 0.4), rand(0.2, 0.9), 42, 95, 70, rand(0.3, 0.6), 1.2, 0.03, 0.95, false);
      if (p >= 1) { rockets.splice(i, 1); explode(x, y, r.type, r.quiet); }
    }

    // Partículas
    for (let i = parts.length - 1; i >= 0; i--) {
      const q = parts[i];
      q.age += dt;
      if (q.age >= q.life) { parts.splice(i, 1); continue; }
      const f = Math.pow(q.fric, k);
      q.vx *= f; q.vy = q.vy * f + q.grav * k;
      q.px = q.x; q.py = q.y;
      q.x += q.vx * k; q.y += q.vy * k;
      let a = Math.pow(1 - q.age / q.life, 1.4);
      if (q.fl && Math.random() < 0.35) a *= 0.3;
      ctx.strokeStyle = 'hsla(' + q.h + ',' + q.s + '%,' + q.l + '%,' + a.toFixed(3) + ')';
      ctx.lineWidth = q.size;
      ctx.beginPath(); ctx.moveTo(q.px, q.py); ctx.lineTo(q.x, q.y); ctx.stroke();
    }

    // Fuegos ambientales
    if (ambientOn && !reduceMotion && !document.hidden && now > nextAmbient) {
      const t = randomTarget();
      launch(t.x, t.y, null, true);
      nextAmbient = now + rand(2600, 4800);
    }

    // Parar cuando no hay nada que dibujar
    if (!rockets.length && !parts.length) {
      ctx.globalCompositeOperation = 'source-over';
      ctx.clearRect(0, 0, W, H);
      if (!ambientOn || reduceMotion) { running = false; return; }
    }
    global.requestAnimationFrame(step);
  }

  function kick() {
    if (running) return;
    running = true;
    last = performance.now();
    global.requestAnimationFrame(step);
  }

  function later(fn, ms) { timeouts.push(setTimeout(fn, ms)); }

  /* ---------- API pública ---------- */
  function start() {
    resize();
    nextAmbient = performance.now() + 700;
    kick();
  }

  // Gran final: ráfagas escalonadas durante ~7 s
  function finale() {
    timeouts.splice(0).forEach(clearTimeout);
    const cx = W / 2;
    if (reduceMotion) {
      launch(cx, H * 0.28, 'heart');
      later(function () { launch(cx, H * 0.2, 'double'); }, 500);
      return;
    }
    const seq = [
      [0, cx, H * 0.26, 'heart'],
      [350, W * 0.22, H * 0.3, 'peony'], [550, W * 0.78, H * 0.3, 'peony'],
      [1000, cx, H * 0.18, 'double'],
      [1500, W * 0.15, H * 0.42, 'ring'], [1650, W * 0.85, H * 0.42, 'ring'],
      [2100, W * 0.35, H * 0.22, 'willow'], [2250, W * 0.65, H * 0.22, 'willow'],
      [2900, W * 0.5, H * 0.3, 'heart'],
      [3300, W * 0.25, H * 0.2, 'double'], [3450, W * 0.75, H * 0.2, 'double'],
      [3800, W * 0.1, H * 0.35, 'peony'], [3950, W * 0.9, H * 0.35, 'peony'],
      [4400, W * 0.4, H * 0.16, 'ring'], [4550, W * 0.6, H * 0.16, 'ring'],
      [5200, W * 0.2, H * 0.28, 'willow'], [5300, W * 0.5, H * 0.14, 'willow'], [5400, W * 0.8, H * 0.28, 'willow'],
      [6000, W * 0.5, H * 0.22, 'double']
    ];
    seq.forEach(function (s) { later(function () { launch(s[1], s[2], s[3]); }, s[0]); });
  }

  function launchAt(x, y, type) { launch(x, y, type); }
  function heart() { launch(W / 2, H * 0.26, 'heart'); }
  function setAmbient(v) { ambientOn = !!v; if (v) kick(); }

  global.addEventListener('resize', resize);
  document.addEventListener('visibilitychange', function () {
    if (!document.hidden && ambientOn) { last = performance.now(); kick(); }
  });

  global.Fireworks = { start: start, finale: finale, launchAt: launchAt, heart: heart, setAmbient: setAmbient };
})(window);
