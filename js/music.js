/* =====================================================
   Música de boda sintetizada con Web Audio (sin archivos).
   Progresión clásica en Re mayor (D-A-Bm-F#m-G-D-G-A):
   arpegio tipo arpa + cuerdas suaves + bajo + melodía.
   También genera los sonidos de los fuegos artificiales.
   ===================================================== */
(function (global) {
  'use strict';

  const AC = global.AudioContext || global.webkitAudioContext;
  const BPM = 66;
  const BEAT = 60 / BPM;
  const BAR = BEAT * 4;
  const EIGHTH = BEAT / 2;
  const MASTER_LEVEL = 0.9;

  // Acordes: bajo + tríada (notas MIDI)
  const CHORDS = [
    { bass: 50, triad: [62, 66, 69] }, // D
    { bass: 45, triad: [57, 61, 64] }, // A
    { bass: 47, triad: [59, 62, 66] }, // Bm
    { bass: 42, triad: [54, 57, 61] }, // F#m
    { bass: 43, triad: [55, 59, 62] }, // G
    { bass: 50, triad: [57, 62, 66] }, // D
    { bass: 43, triad: [55, 59, 62] }, // G
    { bass: 45, triad: [57, 61, 64] }  // A
  ];
  const MELODY = [78, 76, 74, 73, 71, 69, 71, 73]; // F#5 E5 D5 C#5 B4 A4 B4 C#5
  const ARP = [0, 1, 2, 3, 4, 3, 2, 1];

  let ctx = null, master = null, dry = null, wet = null, noiseBuf = null;
  let on = false, started = false, timer = null, suspendTimer = null;
  let nextBarTime = 0, barIndex = 0, lastPop = 0;

  const mtof = (m) => 440 * Math.pow(2, (m - 69) / 12);

  function makeImpulse(seconds, decay) {
    const rate = ctx.sampleRate, len = Math.floor(rate * seconds);
    const buf = ctx.createBuffer(2, len, rate);
    for (let c = 0; c < 2; c++) {
      const d = buf.getChannelData(c);
      for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, decay);
    }
    return buf;
  }

  function init() {
    if (ctx) return true;
    if (!AC) return false;
    try {
      ctx = new AC();
    } catch (e) { return false; }

    master = ctx.createGain();
    master.gain.value = 0;
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -20;
    comp.ratio.value = 3;
    dry = ctx.createGain(); dry.gain.value = 0.85;
    wet = ctx.createGain(); wet.gain.value = 0.5;
    const reverb = ctx.createConvolver();
    reverb.buffer = makeImpulse(3.0, 2.3);
    dry.connect(master);
    wet.connect(reverb); reverb.connect(master);
    master.connect(comp); comp.connect(ctx.destination);

    noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const nd = noiseBuf.getChannelData(0);
    for (let i = 0; i < nd.length; i++) nd[i] = Math.random() * 2 - 1;
    return true;
  }

  // Conecta un nodo a la salida seca y, con "send", a la reverb
  function route(node, send) {
    node.connect(dry);
    if (send > 0) {
      const s = ctx.createGain();
      s.gain.value = send;
      node.connect(s); s.connect(wet);
    }
  }

  /* ---------- Voces musicales ---------- */
  function pluck(freq, t, dur, vol, send) {
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    const o1 = ctx.createOscillator(); o1.type = 'triangle'; o1.frequency.value = freq;
    const o2 = ctx.createOscillator(); o2.type = 'sine'; o2.frequency.value = freq * 2;
    const g2 = ctx.createGain(); g2.gain.value = 0.28;
    o1.connect(g); o2.connect(g2); g2.connect(g);
    route(g, send);
    o1.start(t); o2.start(t);
    o1.stop(t + dur + 0.05); o2.stop(t + dur + 0.05);
  }

  function pad(notes, t, dur, vol) {
    notes.forEach((m) => {
      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass'; lp.frequency.value = 850; lp.Q.value = 0.4;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(vol, t + 1.1);
      g.gain.setValueAtTime(vol, t + dur - 0.2);
      g.gain.linearRampToValueAtTime(0.0001, t + dur + 1.3);
      [-7, 7].forEach((cents) => {
        const o = ctx.createOscillator();
        o.type = 'sawtooth'; o.frequency.value = mtof(m); o.detune.value = cents;
        o.connect(lp); o.start(t); o.stop(t + dur + 1.4);
      });
      lp.connect(g);
      route(g, 0.7);
    });
  }

  function bass(freq, t, dur, vol) {
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + 0.04);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    const o = ctx.createOscillator(); o.type = 'sine'; o.frequency.value = freq;
    o.connect(g); route(g, 0.15);
    o.start(t); o.stop(t + dur + 0.05);
  }

  function melody(freq, t, dur, vol) {
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + 0.35);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur + 0.6);
    const o = ctx.createOscillator(); o.type = 'sine'; o.frequency.value = freq;
    const o2 = ctx.createOscillator(); o2.type = 'sine'; o2.frequency.value = freq * 2;
    const g2 = ctx.createGain(); g2.gain.value = 0.22;
    const lfo = ctx.createOscillator(); lfo.frequency.value = 5;
    const lfoG = ctx.createGain(); lfoG.gain.value = 6; // cents
    lfo.connect(lfoG); lfoG.connect(o.detune);
    o.connect(g); o2.connect(g2); g2.connect(g);
    route(g, 0.8);
    [o, o2, lfo].forEach((n) => { n.start(t); n.stop(t + dur + 0.7); });
  }

  function bell(freq, t, vol) {
    [[1, 1], [2.76, 0.35], [5.4, 0.12]].forEach((p) => {
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(vol * p[1], t + 0.008);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 2.8 / p[0]);
      const o = ctx.createOscillator(); o.type = 'sine'; o.frequency.value = freq * p[0];
      o.connect(g); route(g, 0.8);
      o.start(t); o.stop(t + 3);
    });
  }

  function noise(t, dur, freq, vol, type, q) {
    const s = ctx.createBufferSource(); s.buffer = noiseBuf;
    const f = ctx.createBiquadFilter(); f.type = type || 'bandpass';
    f.frequency.value = freq; f.Q.value = q || 0.8;
    const g = ctx.createGain();
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(f); f.connect(g); route(g, 0.4);
    s.start(t, Math.random()); s.stop(t + dur + 0.02);
  }

  /* ---------- Secuenciador ---------- */
  function scheduleBar(i, t) {
    const c = CHORDS[i % CHORDS.length];
    const cycle = Math.floor(i / CHORDS.length);

    bass(mtof(c.bass), t, BAR * 0.98, 0.2);
    pad(c.triad.map((n) => n - 12), t, BAR, 0.045);

    const notes = [c.triad[0], c.triad[1], c.triad[2], c.triad[0] + 12, c.triad[1] + 12, c.triad[2] + 12];
    ARP.forEach((idx, k) => {
      pluck(mtof(notes[idx]), t + k * EIGHTH, 2.3, k === 0 ? 0.16 : 0.105, 0.55);
    });

    if (cycle >= 1) melody(mtof(MELODY[i % MELODY.length]), t, BAR * 0.98, 0.1);
    if (cycle >= 2 && i % 2 === 0) pluck(mtof(c.triad[2] + 24), t + BEAT * 2.5, 1.8, 0.05, 0.9);
  }

  function tick() {
    if (!ctx) return;
    while (nextBarTime < ctx.currentTime + 1.6) {
      scheduleBar(barIndex, nextBarTime);
      nextBarTime += BAR;
      barIndex++;
    }
  }

  /* ---------- API pública ---------- */
  function fadeTo(value, seconds) {
    const t = ctx.currentTime;
    master.gain.cancelScheduledValues(t);
    master.gain.setValueAtTime(master.gain.value, t);
    master.gain.linearRampToValueAtTime(value, t + seconds);
  }

  function start() {
    if (!init()) return false;
    clearTimeout(suspendTimer);
    if (ctx.state === 'suspended') ctx.resume();
    if (!started) {
      started = true;
      nextBarTime = ctx.currentTime + 0.15;
      timer = setInterval(tick, 300);
      tick();
    }
    on = true;
    fadeTo(MASTER_LEVEL, 2.5);
    return true;
  }

  function stop() {
    if (!ctx) return;
    on = false;
    fadeTo(0, 0.4);
    clearTimeout(suspendTimer);
    suspendTimer = setTimeout(() => { if (!on) ctx.suspend(); }, 500);
  }

  function toggle() {
    if (on) { stop(); return false; }
    return start();
  }

  function pause() { if (ctx && on && ctx.state === 'running') ctx.suspend(); }
  function resume() { if (ctx && on && ctx.state === 'suspended') ctx.resume(); }

  function chime() {
    if (!init()) return;
    if (ctx.state === 'suspended') ctx.resume();
    const t = ctx.currentTime + 0.05;
    [86, 90, 93, 98].forEach((m, i) => bell(mtof(m), t + i * 0.11, 0.11));
  }

  function pop(vol) {
    if (!on || !ctx) return;
    const t = ctx.currentTime;
    if (t - lastPop < 0.07) return;
    lastPop = t;
    vol = vol == null ? 0.5 : vol;
    const o = ctx.createOscillator(); o.type = 'sine';
    o.frequency.setValueAtTime(150, t);
    o.frequency.exponentialRampToValueAtTime(38, t + 0.28);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.45 * vol, t + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.4);
    o.connect(g); route(g, 0.35);
    o.start(t); o.stop(t + 0.45);
    noise(t, 0.22, 1800, 0.3 * vol, 'bandpass', 0.7);
    for (let i = 0; i < 5; i++) noise(t + 0.14 + Math.random() * 0.55, 0.035, 4200 + Math.random() * 2400, 0.07 * vol, 'highpass', 0.5);
  }

  function whoosh(vol) {
    if (!on || !ctx) return;
    const t = ctx.currentTime;
    vol = vol == null ? 0.5 : vol;
    const s = ctx.createBufferSource(); s.buffer = noiseBuf;
    const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.Q.value = 1.2;
    f.frequency.setValueAtTime(350, t);
    f.frequency.exponentialRampToValueAtTime(2400, t + 0.7);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(0.07 * vol, t + 0.35);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.8);
    s.connect(f); f.connect(g); route(g, 0.2);
    s.start(t, Math.random()); s.stop(t + 0.85);
  }

  global.Music = {
    start: start, stop: stop, toggle: toggle,
    pause: pause, resume: resume,
    isOn: function () { return on; },
    chime: chime, pop: pop, whoosh: whoosh
  };
})(window);
