/* =====================================================
   Lógica de la invitación: datos, páginas, cuenta
   regresiva, calendario, sonido y fuegos artificiales.
   ===================================================== */
(function () {
  'use strict';

  /* ===================== CONFIGURACIÓN =====================
     Cambia aquí los datos y se actualiza toda la tarjeta. */
  const CONFIG = {
    novia: 'Juana',
    novio: 'Pedro',
    fecha: { anio: 2026, mes: 12, dia: 20, hora: 16, min: 30 }, // 4:30 p. m.
    zona: '-05:00',                       // Hora de Perú. Cámbiala si el evento es en otra zona.
    lugar: 'Centro de Convenciones Las Garzas',
    mapaUrl: '',                          // Pega aquí el enlace exacto de Google Maps (opcional)
    whatsapp: '',                         // Ej.: '51999999999' (código de país + número). Vacío = botón oculto
    duracionHoras: 6                      // Solo para el evento del calendario
  };

  const $ = (s, c) => (c || document).querySelector(s);
  const $$ = (s, c) => Array.from((c || document).querySelectorAll(s));
  const pad = (n) => String(n).padStart(2, '0');
  const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);

  /* ---------- Datos derivados ---------- */
  const d = CONFIG.fecha;
  const start = new Date(d.anio + '-' + pad(d.mes) + '-' + pad(d.dia) + 'T' + pad(d.hora) + ':' + pad(d.min) + ':00' + CONFIG.zona);
  const end = new Date(start.getTime() + CONFIG.duracionHoras * 3600 * 1000);
  const dateUTC = new Date(Date.UTC(d.anio, d.mes - 1, d.dia, 12));
  const fmt = (o) => new Intl.DateTimeFormat('es-PE', Object.assign({ timeZone: 'UTC' }, o)).format(dateUTC);
  const h12 = d.hora % 12 || 12;
  const names = CONFIG.novia + ' & ' + CONFIG.novio;

  const values = {
    novia: CONFIG.novia,
    novio: CONFIG.novio,
    lugar: CONFIG.lugar,
    dia: String(d.dia),
    mes: cap(fmt({ month: 'long' })),
    anio: String(d.anio),
    diaSemana: cap(fmt({ weekday: 'long' })),
    hora: h12 + ':' + pad(d.min) + ' ' + (d.hora >= 12 ? 'p. m.' : 'a. m.'),
    fechaCorta: pad(d.dia) + ' · ' + pad(d.mes) + ' · ' + d.anio
  };
  $$('[data-cfg]').forEach((el) => {
    const v = values[el.dataset.cfg];
    if (v != null) el.textContent = v;
  });
  document.title = names + ' · Invitación de boda';

  /* ---------- Fondo de estrellas ---------- */
  (function stars() {
    const box = $('#stars');
    const n = window.innerWidth < 600 ? 45 : 85;
    const frag = document.createDocumentFragment();
    for (let i = 0; i < n; i++) {
      const s = document.createElement('i');
      s.className = 'star';
      s.style.left = (Math.random() * 100).toFixed(2) + '%';
      s.style.top = (Math.random() * 100).toFixed(2) + '%';
      s.style.setProperty('--s', (1 + Math.random() * 1.8).toFixed(1) + 'px');
      s.style.setProperty('--t', (2.5 + Math.random() * 3.5).toFixed(1) + 's');
      s.style.setProperty('--dl', (Math.random() * 5).toFixed(1) + 's');
      frag.appendChild(s);
    }
    box.appendChild(frag);
  })();

  /* ---------- Navegación entre páginas ---------- */
  const pages = $$('.page');
  const dots = $$('.dot');
  const prevBtn = $('#prev');
  const nextBtn = $('#next');
  let current = 0;

  function render() {
    pages.forEach((p, i) => {
      p.classList.toggle('is-active', i === current);
      p.classList.toggle('is-prev', i < current);
      p.setAttribute('aria-hidden', i === current ? 'false' : 'true');
      if ('inert' in p) p.inert = i !== current;
    });
    dots.forEach((dt, i) => dt.classList.toggle('is-active', i === current));
    prevBtn.disabled = current === 0;
    nextBtn.disabled = current === pages.length - 1;
  }

  function go(i) {
    i = Math.max(0, Math.min(pages.length - 1, i));
    if (i === current) return;
    current = i;
    render();
    pages[i].scrollTop = 0;
    if (window.Fireworks) {
      // Los fuegos de fondo solo en la portada, para no tapar la información
      window.Fireworks.setAmbient(i === 0);
      if (i === 1) setTimeout(window.Fireworks.heart, 450);
    }
  }

  prevBtn.addEventListener('click', () => go(current - 1));
  nextBtn.addEventListener('click', () => go(current + 1));
  dots.forEach((dt) => dt.addEventListener('click', () => go(Number(dt.dataset.dot))));
  $$('[data-go]').forEach((b) => b.addEventListener('click', () => go(Number(b.dataset.go))));

  document.addEventListener('keydown', (e) => {
    if (!document.body.classList.contains('is-open')) return;
    if (e.key === 'ArrowRight' || e.key === 'PageDown') go(current + 1);
    if (e.key === 'ArrowLeft' || e.key === 'PageUp') go(current - 1);
  });

  // Deslizar con el dedo
  (function swipe() {
    const card = $('#card');
    let x0 = 0, y0 = 0, t0 = 0;
    card.addEventListener('touchstart', (e) => {
      const t = e.changedTouches[0];
      x0 = t.clientX; y0 = t.clientY; t0 = Date.now();
    }, { passive: true });
    card.addEventListener('touchend', (e) => {
      const t = e.changedTouches[0];
      const dx = t.clientX - x0, dy = t.clientY - y0;
      if (Date.now() - t0 > 800) return;
      if (Math.abs(dx) > 55 && Math.abs(dx) > Math.abs(dy) * 1.5) go(current + (dx < 0 ? 1 : -1));
    }, { passive: true });
  })();

  /* ---------- Apertura (sello) ---------- */
  let opened = false;
  const seal = $('#seal');
  seal.addEventListener('click', () => {
    if (opened) return;
    opened = true;
    document.body.classList.add('is-opening');
    // El audio debe iniciarse dentro del gesto del usuario
    try { if (window.Music) { window.Music.start(); window.Music.chime(); } } catch (err) { /* sin audio */ }
    setTimeout(() => {
      document.body.classList.add('is-open');
      if (window.Fireworks) window.Fireworks.finale();
    }, 650);
  });

  /* ---------- Sonido ---------- */
  const soundBtn = $('#soundBtn');
  soundBtn.addEventListener('click', () => {
    const isOn = window.Music ? window.Music.toggle() : false;
    soundBtn.classList.toggle('is-muted', !isOn);
    soundBtn.setAttribute('aria-pressed', String(isOn));
    soundBtn.setAttribute('aria-label', isOn ? 'Silenciar música' : 'Activar música');
  });
  document.addEventListener('visibilitychange', () => {
    if (!window.Music) return;
    if (document.hidden) window.Music.pause(); else window.Music.resume();
  });

  /* ---------- Fuegos artificiales ---------- */
  if (window.Fireworks) window.Fireworks.start();

  let lastTap = 0;
  document.addEventListener('click', (e) => {
    if (!document.body.classList.contains('is-open')) return;
    if (e.target.closest('button, a')) return;
    const now = Date.now();
    if (now - lastTap < 250) return;
    lastTap = now;
    if (window.Fireworks) window.Fireworks.launchAt(e.clientX, e.clientY);
  });
  $('#replay').addEventListener('click', () => { if (window.Fireworks) window.Fireworks.finale(); });

  /* ---------- Cuenta regresiva ---------- */
  const el = {
    d: $('#cdDays'), h: $('#cdHours'), m: $('#cdMins'), s: $('#cdSecs'),
    box: $('#count'), title: $('#countTitle'), done: $('#countDone')
  };
  function tickCount() {
    const diff = start.getTime() - Date.now();
    if (diff <= 0) {
      el.box.hidden = true;
      el.title.hidden = true;
      el.done.hidden = false;
      el.done.textContent = Date.now() < end.getTime()
        ? '¡Hoy es el gran día!'
        : 'Gracias por acompañarnos';
      return;
    }
    const t = Math.floor(diff / 1000);
    el.d.textContent = pad(Math.floor(t / 86400));
    el.h.textContent = pad(Math.floor((t % 86400) / 3600));
    el.m.textContent = pad(Math.floor((t % 3600) / 60));
    el.s.textContent = pad(t % 60);
  }
  tickCount();
  setInterval(tickCount, 1000);

  /* ---------- Cómo llegar ---------- */
  $('#mapBtn').href = CONFIG.mapaUrl ||
    'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(CONFIG.lugar);

  /* ---------- WhatsApp (opcional) ---------- */
  if (CONFIG.whatsapp) {
    const wa = $('#waBtn');
    const msg = '¡Hola! Confirmo mi asistencia a la boda de ' + names + ' el ' +
      values.diaSemana.toLowerCase() + ' ' + d.dia + ' de ' + values.mes.toLowerCase() + '.';
    wa.href = 'https://wa.me/' + CONFIG.whatsapp.replace(/\D/g, '') + '?text=' + encodeURIComponent(msg);
    wa.hidden = false;
  }

  /* ---------- Agregar al calendario (.ics) ---------- */
  const icsDate = (dt) =>
    dt.getUTCFullYear() + pad(dt.getUTCMonth() + 1) + pad(dt.getUTCDate()) + 'T' +
    pad(dt.getUTCHours()) + pad(dt.getUTCMinutes()) + pad(dt.getUTCSeconds()) + 'Z';
  const icsEsc = (s) => String(s).replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\n/g, '\\n');

  $('#calBtn').addEventListener('click', () => {
    const lines = [
      'BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Invitacion de boda//ES', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH',
      'BEGIN:VEVENT',
      'UID:boda-' + d.anio + pad(d.mes) + pad(d.dia) + '@invitacion',
      'DTSTAMP:' + icsDate(new Date()),
      'DTSTART:' + icsDate(start),
      'DTEND:' + icsDate(end),
      'SUMMARY:' + icsEsc('Boda de ' + names),
      'LOCATION:' + icsEsc(CONFIG.lugar),
      'DESCRIPTION:' + icsEsc('Te esperamos para celebrar nuestra boda a partir de las ' + values.hora + '.'),
      'BEGIN:VALARM', 'TRIGGER:-P1D', 'ACTION:DISPLAY', 'DESCRIPTION:' + icsEsc('Mañana es la boda de ' + names), 'END:VALARM',
      'END:VEVENT', 'END:VCALENDAR'
    ];
    const blob = new Blob([lines.join('\r\n')], { type: 'text/calendar;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'Boda-' + CONFIG.novia + '-y-' + CONFIG.novio + '.ics';
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 2000);
  });

  render();
})();
