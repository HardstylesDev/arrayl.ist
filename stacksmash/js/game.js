/* stack.smash game: audio, rendering, camera, input, screens and the world map.
   Needs js/core.js and the level files in js/levels/ to be loaded first. */
(function(){
"use strict";
const { GRAVITY, DT, clamp, CUBES, LAUNCH_K, MAX_PULL, Sim, WORLDS, LEVELS } = StackSmash;
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
const pick = a => a[(Math.random() * a.length) | 0];
// Every game on arrayl.ist shares one browser storage (same domain), so each game owns ONE key named arrayl.ist:<game>:...
// Nothing else in this file ever touches another key, and there is no localStorage.clear().
const SAVE_KEY = 'arrayl.ist:stacksmash:save:v1';
const LEGACY_KEYS = ['stacksmash:v1'];   // used before the domain had more than one game
let SAVE = { stars: {}, best: {}, tips: {}, sound: true, last: 0 };
function loadGame() {
  try {
    let raw = localStorage.getItem(SAVE_KEY), migrated = false;
    if (raw === null) for (const k of LEGACY_KEYS) { const v = localStorage.getItem(k); if (v !== null) { raw = v; migrated = true; break; } }
    const o = JSON.parse(raw || 'null');
    if (o && typeof o === 'object') {
      for (const k of ['stars', 'best', 'tips']) if (o[k] && typeof o[k] === 'object') SAVE[k] = o[k];
      SAVE.sound = o.sound !== false; SAVE.last = Number.isFinite(o.last) ? o.last : 0;
    }
    if (migrated) { saveGame(); if (localStorage.getItem(SAVE_KEY) !== null) for (const k of LEGACY_KEYS) localStorage.removeItem(k); }
  } catch (e) { /* private mode or corrupt: start fresh */ }
}
function saveGame() { try { localStorage.setItem(SAVE_KEY, JSON.stringify(SAVE)); } catch (e) { /* storage unavailable */ } }
const starsOf = i => SAVE.stars[i + 1] || 0;
const unlocked = i => i === 0 || starsOf(i - 1) > 0;
const totalStars = () => LEVELS.reduce((a, l, i) => a + starsOf(i), 0);

/* =====================================================================
   AUDIO: tiny synth, no files
   ===================================================================== */
const AU = { ctx: null, on: true, master: null, nbuf: null };
function auInit() {
  if (AU.ctx === false) return;
  if (AU.ctx) { if (AU.ctx.state === 'suspended') AU.ctx.resume(); return; }
  try {
    AU.ctx = new (window.AudioContext || window.webkitAudioContext)();
    AU.master = AU.ctx.createGain(); AU.master.gain.value = 0.55; AU.master.connect(AU.ctx.destination);
    const n = AU.ctx.sampleRate, b = AU.ctx.createBuffer(1, n, AU.ctx.sampleRate), d = b.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
    AU.nbuf = b;
  } catch (e) { AU.ctx = false; }
}
function tone(f, d, type, v, slide, delay) {
  if (!AU.on || !AU.ctx) return;
  const t = AU.ctx.currentTime + (delay || 0), o = AU.ctx.createOscillator(), g = AU.ctx.createGain();
  o.type = type || 'square'; o.frequency.setValueAtTime(f, t);
  if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, f * slide), t + d);
  g.gain.setValueAtTime(v || 0.07, t); g.gain.exponentialRampToValueAtTime(0.0001, t + d);
  o.connect(g); g.connect(AU.master); o.start(t); o.stop(t + d + 0.03);
}
function noise(d, v, freq, delay, q) {
  if (!AU.on || !AU.ctx) return;
  const t = AU.ctx.currentTime + (delay || 0), s = AU.ctx.createBufferSource(), f = AU.ctx.createBiquadFilter(), g = AU.ctx.createGain();
  s.buffer = AU.nbuf; f.type = 'lowpass'; f.frequency.setValueAtTime(freq || 1500, t); f.frequency.exponentialRampToValueAtTime(Math.max(80, (freq || 1500) * 0.15), t + d); if (q) f.Q.value = q;
  g.gain.setValueAtTime(v || 0.2, t); g.gain.exponentialRampToValueAtTime(0.0001, t + d);
  s.connect(f); f.connect(g); g.connect(AU.master); s.start(t); s.stop(t + d + 0.05);
}
const SFX = {
  click() { tone(660, 0.06, 'square', 0.05); tone(990, 0.07, 'square', 0.04, 0, 0.05); },
  stretch(p) { tone(180 + p * 220, 0.05, 'triangle', 0.03); },
  twang() { tone(420, 0.22, 'sawtooth', 0.07, 0.35); tone(210, 0.3, 'triangle', 0.08, 0.5); },
  launch() { noise(0.25, 0.14, 2600); },
  thud(mat, e) {
    const k = clamp(e / 80, 0.2, 1);
    if (mat === 'glass') { tone(1600 + Math.random() * 600, 0.12, 'triangle', 0.05 * k + 0.02, 0.6); noise(0.1, 0.1 * k, 6000); }
    else if (mat === 'stone') { noise(0.16, 0.24 * k, 900); tone(110, 0.14, 'sine', 0.12 * k, 0.5); }
    else { noise(0.14, 0.2 * k, 1400); tone(170 + Math.random() * 40, 0.1, 'triangle', 0.1 * k, 0.6); }
  },
  crack(mat) {
    if (mat === 'glass') { for (let i = 0; i < 4; i++) tone(1800 + i * 500 + Math.random() * 300, 0.18, 'triangle', 0.05, 0.5, i * 0.025); noise(0.25, 0.12, 7000); }
    else if (mat === 'stone') { noise(0.4, 0.34, 700); tone(80, 0.3, 'sine', 0.2, 0.4); }
    else { noise(0.3, 0.3, 1800); tone(140, 0.12, 'square', 0.06, 0.5); tone(90, 0.2, 'square', 0.05, 0.5, 0.05); }
  },
  bug() { tone(520, 0.1, 'square', 0.07, 1.8); tone(260, 0.2, 'square', 0.06, 0.4, 0.09); noise(0.15, 0.08, 3000); },
  boom(big) { noise(big ? 0.9 : 0.5, big ? 0.55 : 0.4, 900, 0, 1); tone(70, big ? 0.7 : 0.4, 'sawtooth', 0.22, 0.3); },
  star(i) { [523, 659, 784, 1046].forEach((f, j) => tone(f * (1 + i * 0.12), 0.16, 'triangle', 0.07, 0, j * 0.07)); },
  win() { [523, 659, 784, 1046, 1318].forEach((f, i) => tone(f, 0.22, 'triangle', 0.08, 0, i * 0.1)); },
  lose() { [392, 330, 277, 196].forEach((f, i) => tone(f, 0.3, 'sawtooth', 0.05, 0.9, i * 0.18)); },
  dash() { tone(300, 0.25, 'sawtooth', 0.07, 4); noise(0.2, 0.12, 5000); },
  split() { tone(800, 0.1, 'square', 0.05, 1.5); tone(1000, 0.1, 'square', 0.05, 1.5, 0.05); tone(1200, 0.1, 'square', 0.05, 1.5, 0.1); },
  drop() { tone(700, 0.3, 'triangle', 0.07, 0.3); },
  slam() { tone(400, 0.25, 'sawtooth', 0.09, 0.2); noise(0.2, 0.15, 3500); },
  pop() { tone(900, 0.06, 'sine', 0.06, 1.6); },
};

/* =====================================================================
   RENDER: camera, backgrounds, drawing, particles (canvas 2D)
   ===================================================================== */
const INK = '#2a1450';
const THEMES = {
  meadow: { sky: ['#6fd0ff', '#dff6ff'], hills: ['#9be07f', '#6fcf5c'], dirt: ['#8a5a32', '#6e4524'], grass: '#5cc84c', cloud: '#ffffff', sun: '#fff3a0', stars: 0, kind: 'dirt' },
  sky:    { sky: ['#8e9bff', '#ffd9f7'], hills: ['#d9cbff', '#b9a8ff'], dirt: ['#a99ae0', '#8b7bd0'], grass: '#ffffff', cloud: '#ffffff', sun: '#fff0b0', stars: 0, kind: 'dirt' },
  canyon: { sky: ['#ff8f5a', '#ffe3a6'], hills: ['#e0804f', '#c1633c'], dirt: ['#a8512f', '#7f3a22'], grass: '#f0b062', cloud: '#ffe9c8', sun: '#fff2c0', stars: 0, kind: 'rock' },
  night:  { sky: ['#12072f', '#3c1d82'], hills: ['#2d1b70', '#41279a'], dirt: ['#1d1245', '#2a1a5e'], grass: '#2ff0c0', cloud: '#6a52c8', sun: '#e9f1ff', stars: 1, kind: 'neon' },
  ice:    { sky: ['#8fd3ff', '#effaff'], hills: ['#e4f4ff', '#bfe0f5'], dirt: ['#7aa6c8', '#57809f'], grass: '#ffffff', cloud: '#ffffff', sun: '#fffbe0', stars: 0, kind: 'dirt', float: 'dirt' },
  lava:   { sky: ['#3a0f24', '#ff7a45'], hills: ['#5c1d3c', '#401530'], dirt: ['#86473a', '#3a1a1e'], grass: '#ff8a3d', cloud: '#9a5a66', sun: '#ffd23f', stars: 0, kind: 'dirt', float: 'dirt' },
};
const cvs = $('#game'), cx = cvs.getContext('2d');
let W = 800, H = 450, DPR = 1;
const cam = { x: 15, y: 6, z: 40 }, camT = { x: 15, y: 6, z: 40 };
const view = { shake: 0, mode: 'aim' };
const w2x = x => (x - cam.x) * cam.z + W / 2, w2y = y => H * 0.5 - (y - cam.y) * cam.z;
const rng = seed => () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
function resize() {
  DPR = Math.min(window.devicePixelRatio || 1, 2); W = window.innerWidth; H = window.innerHeight;
  cvs.width = Math.round(W * DPR); cvs.height = Math.round(H * DPR); cx.setTransform(DPR, 0, 0, DPR, 0, 0);
}
function baseZoom() { return clamp(Math.min(H / 15.5, W / 25), 15, 78); }
function groundCamY(z) { return (0.34 * H) / z; }            // cam.y that puts the ground line at 84% of the screen height
function clampCam(c, level) {
  const half = W / 2 / c.z, w = level.width || 50;
  const lo = Math.min(half - 4, w / 2), hi = Math.max(w - half + 6, w / 2);
  c.x = clamp(c.x, lo, hi);
}
function rrect(c, x, y, w, h, r) {
  r = Math.min(r, w / 2, h / 2); c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath();
}
function inkStroke(c, w) { c.lineWidth = w; c.strokeStyle = INK; c.lineJoin = 'round'; c.lineCap = 'round'; c.stroke(); }
function fillStroke(c, fill, lw) { c.fillStyle = fill; c.fill(); inkStroke(c, lw); }

/* ---------------- particles ---------------- */
const parts = [];
const addP = p => { if (parts.length < 900) parts.push(p); };
function puff(x, y, n, color, spd, size, life) { for (let i = 0; i < n; i++) { const a = Math.random() * 6.28, s = Math.random() * spd; addP({ k: 'puff', x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s + 0.3, r: size * (0.6 + Math.random() * 0.7), life: life * (0.6 + Math.random() * 0.6), t: 0, c: color }); } }
function chunks(x, y, n, colors, spd, size, up) { for (let i = 0; i < n; i++) { const a = Math.random() * 6.28, s = spd * (0.3 + Math.random() * 0.9); addP({ k: 'chunk', x: x + (Math.random() - .5) * 0.4, y: y + (Math.random() - .5) * 0.4, vx: Math.cos(a) * s, vy: Math.abs(Math.sin(a)) * s * 0.8 + (up || 2), a: Math.random() * 6.28, va: (Math.random() - .5) * 14, r: size * (0.5 + Math.random()), life: 1.2 + Math.random() * 1.2, t: 0, c: pick(colors) }); } }
function sparks(x, y, n, color) { for (let i = 0; i < n; i++) { const a = Math.random() * 6.28, s = 2 + Math.random() * 7; addP({ k: 'star', x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, a: Math.random() * 3, va: 6, r: 0.1 + Math.random() * 0.16, life: 0.4 + Math.random() * 0.4, t: 0, c: color || '#ffe36b' }); } }
function ringFx(x, y, R, color) { addP({ k: 'ring', x, y, r: R, life: 0.5, t: 0, c: color }); }
function popText(x, y, text, color, size) { addP({ k: 'text', x, y, vx: 0, vy: 2.2, text, c: color || '#fff', r: size || 0.55, life: 1.1, t: 0 }); }
function confettiFx(x, y, n) { for (let i = 0; i < n; i++) { const a = -1.57 + (Math.random() - .5) * 2.2, s = 6 + Math.random() * 12; addP({ k: 'chunk', x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, a: Math.random() * 6, va: (Math.random() - .5) * 18, r: 0.1 + Math.random() * 0.12, life: 2 + Math.random() * 1.5, t: 0, c: pick(['#ff5fa2', '#ffd23f', '#2ee6a6', '#3ec1ff', '#a06bff', '#ff8a3d']), conf: true }); } }
function updateParts(dt) {
  for (let i = parts.length - 1; i >= 0; i--) {
    const p = parts[i]; p.t += dt;
    if (p.t >= p.life) { parts[i] = parts[parts.length - 1]; parts.pop(); continue; }
    if (p.k === 'chunk') {
      p.vy -= (p.conf ? 9 : 16) * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.a += p.va * dt;
      if (p.y < 0.05 && !p.conf) { p.y = 0.05; p.vy *= -0.35; p.vx *= 0.7; p.va *= 0.6; }
      if (p.conf) { p.vx *= 0.99; }
    } else if (p.k === 'puff') { p.x += p.vx * dt; p.y += p.vy * dt; p.vx *= 0.94; p.vy = p.vy * 0.94 + 0.2 * dt; }
    else if (p.k === 'star') { p.x += p.vx * dt; p.y += p.vy * dt; p.vy -= 12 * dt; p.a += p.va * dt; }
    else if (p.k === 'text') { p.y += p.vy * dt; p.vy *= 0.96; }
  }
}
function drawParts(c) {
  for (const p of parts) {
    const t = p.t / p.life, x = w2x(p.x), y = w2y(p.y), z = cam.z;
    if (p.k === 'chunk') {
      c.save(); c.translate(x, y); c.rotate(-p.a); c.globalAlpha = t > 0.7 ? 1 - (t - 0.7) / 0.3 : 1;
      const s = p.r * z; c.beginPath(); c.rect(-s, -s * 0.6, s * 2, s * 1.2); c.fillStyle = p.c; c.fill(); if (!p.conf) inkStroke(c, Math.max(1, z * 0.04)); c.restore();
    } else if (p.k === 'puff') {
      c.globalAlpha = (1 - t) * 0.75; c.beginPath(); c.arc(x, y, p.r * z * (0.6 + t * 1.2), 0, 6.3); c.fillStyle = p.c; c.fill(); c.globalAlpha = 1;
    } else if (p.k === 'star') {
      c.save(); c.translate(x, y); c.rotate(p.a); c.globalAlpha = 1 - t * t; const s = p.r * z; c.beginPath();
      for (let i = 0; i < 8; i++) { const r = i % 2 ? s * 0.4 : s; c.lineTo(Math.cos(i * 0.785) * r, Math.sin(i * 0.785) * r); } c.closePath(); c.fillStyle = p.c; c.fill(); c.restore();
    } else if (p.k === 'ring') {
      c.globalAlpha = 1 - t; c.beginPath(); c.arc(x, y, p.r * z * (1 - Math.pow(1 - t, 3)), 0, 6.3); c.lineWidth = Math.max(2, z * 0.25 * (1 - t)); c.strokeStyle = p.c; c.stroke(); c.globalAlpha = 1;
    } else if (p.k === 'text') {
      const s = p.r * z * (t < 0.12 ? 0.6 + t / 0.12 * 0.5 : 1.1 - Math.min(0.1, (t - 0.12))); c.globalAlpha = t > 0.7 ? 1 - (t - 0.7) / 0.3 : 1;
      c.font = `400 ${s}px "Lilita One","Fredoka",sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineJoin = 'round'; c.lineWidth = Math.max(3, s * 0.25); c.strokeStyle = INK; c.strokeText(p.text, x, y); c.fillStyle = p.c; c.fillText(p.text, x, y); c.globalAlpha = 1;
    }
  }
}

/* ---------------- backgrounds ---------------- */
let bg = null;
function buildBg(level) {
  const r = rng((typeof level.id === 'number' ? level.id : 99) * 977 + 13), th = THEMES[level.theme] || THEMES.meadow;
  const clouds = [], stars = [], deco = [];
  for (let i = 0; i < 9; i++) clouds.push({ x: r() * 140, y: 7 + r() * 11, s: 1.4 + r() * 2.2, v: 0.15 + r() * 0.3 });
  if (th.stars) for (let i = 0; i < 90; i++) stars.push({ x: r(), y: r() * 0.75, s: 0.6 + r() * 1.6, p: r() * 6 });
  const w = level.width || 50;
  for (let x = -4; x < w + 20; x += 1.4 + r() * 2.4) deco.push({ x, k: r(), s: 0.6 + r() * 0.7, h: r() });
  bg = { clouds, stars, deco, th, t: 0 };
}
function hillsLayer(c, par, base, amp, freq, color, seed) {
  const off = cam.x * par * cam.z;
  c.beginPath(); c.moveTo(0, H);
  for (let sx = 0; sx <= W + 12; sx += 12) { const wx = (sx + off) / cam.z; const y = H * base - (Math.sin(wx * freq + seed) * 0.5 + Math.sin(wx * freq * 2.3 + seed * 2) * 0.28) * amp * cam.z; c.lineTo(sx, y); }
  c.lineTo(W + 12, H); c.closePath(); c.fillStyle = color; c.fill();
}
function drawBackground(c, level) {
  const th = bg.th, g = c.createLinearGradient(0, 0, 0, H); g.addColorStop(0, th.sky[0]); g.addColorStop(1, th.sky[1]);
  c.fillStyle = g; c.fillRect(0, 0, W, H);
  if (th.stars) for (const s of bg.stars) { const a = 0.45 + 0.5 * Math.sin(bg.t * 1.5 + s.p); c.globalAlpha = a; c.fillStyle = '#fff'; c.fillRect(s.x * W, s.y * H, s.s, s.s); } c.globalAlpha = 1;
  // sun / moon
  const sx = W * 0.82, sy = H * 0.2, sr = Math.min(W, H) * 0.075;
  c.beginPath(); c.arc(sx, sy, sr, 0, 6.3); c.fillStyle = th.sun; c.fill(); inkStroke(c, 3);
  if (th.stars) { const k = clamp(sy / H, 0, 1), m = (i) => { const a = parseInt(th.sky[0].substr(1 + i * 2, 2), 16), b = parseInt(th.sky[1].substr(1 + i * 2, 2), 16); return Math.round(a + (b - a) * k); }; c.beginPath(); c.arc(sx - sr * 0.42, sy - sr * 0.12, sr * 0.86, 0, 6.3); c.fillStyle = `rgb(${m(0)},${m(1)},${m(2)})`; c.fill(); }
  // clouds
  for (const cl of bg.clouds) {
    const wx = ((cl.x + bg.t * cl.v - cam.x * 0.12) % 150 + 150) % 150 - 10, x = wx * cam.z * 0.9, y = H * 0.5 - (cl.y - cam.y * 0.4) * cam.z * 0.55, s = cl.s * cam.z * 0.55;
    c.fillStyle = th.cloud; c.globalAlpha = th.stars ? 0.5 : 0.95; c.beginPath();
    c.arc(x, y, s, 0, 6.3); c.arc(x + s * 0.9, y + s * 0.15, s * 0.75, 0, 6.3); c.arc(x - s * 0.9, y + s * 0.2, s * 0.65, 0, 6.3); c.arc(x + s * 0.3, y - s * 0.4, s * 0.7, 0, 6.3); c.fill(); c.globalAlpha = 1;
  }
  hillsLayer(c, 0.18, 0.62, 3.2, 0.11, th.hills[1], 1.3);
  hillsLayer(c, 0.38, 0.72, 2.0, 0.17, th.hills[0], 4.1);
}
function drawGround(c, level) {
  const th = bg.th, gy = w2y(0), z = cam.z;
  const g = c.createLinearGradient(0, gy, 0, H); g.addColorStop(0, th.dirt[0]); g.addColorStop(1, th.dirt[1]);
  c.fillStyle = g; c.fillRect(-4, gy, W + 8, H - gy + 4);
  // pebbles
  for (const d of bg.deco) { const x = w2x(d.x); if (x < -40 || x > W + 40) continue; c.globalAlpha = 0.25; c.beginPath(); c.ellipse(x, gy + z * (0.6 + d.h * 1.6), z * 0.22 * d.s, z * 0.11 * d.s, 0, 0, 6.3); c.fillStyle = INK; c.fill(); c.globalAlpha = 1; }
  // grass strip with scallops
  c.beginPath(); c.moveTo(-4, gy + z * 0.34);
  for (let sx = -4; sx <= W + 24; sx += z * 0.5) { c.quadraticCurveTo(sx + z * 0.25, gy + z * 0.55, sx + z * 0.5, gy + z * 0.34); }
  c.lineTo(W + 24, gy); c.lineTo(-4, gy); c.closePath(); c.fillStyle = th.grass; c.fill(); if (th.stars) { c.lineWidth = Math.max(2, z * 0.08); c.strokeStyle = '#baffee'; c.lineJoin = 'round'; c.stroke(); } else inkStroke(c, Math.max(2, z * 0.08));
  // decorations standing on the ground
  for (const d of bg.deco) {
    const x = w2x(d.x); if (x < -60 || x > W + 60) continue; const s = d.s * z;
    if (d.k >= 0.3 && d.x > 4 && d.x < (level.width || 50) - 4) continue;   // keep the play area clear of bushes
    if (d.k < 0.3) { c.beginPath(); c.moveTo(x - s * 0.28, gy + 1); c.quadraticCurveTo(x - s * 0.2, gy - s * 0.4, x - s * 0.08, gy - s * 0.55); c.quadraticCurveTo(x - s * 0.02, gy - s * 0.2, x, gy + 1); c.quadraticCurveTo(x + s * 0.06, gy - s * 0.5, x + s * 0.26, gy - s * 0.7); c.quadraticCurveTo(x + s * 0.24, gy - s * 0.2, x + s * 0.3, gy + 1); c.closePath(); c.fillStyle = th.grass; c.fill(); inkStroke(c, Math.max(1.5, z * 0.05)); }
    else if (d.k < 0.5) { c.beginPath(); c.arc(x, gy - s * 0.18, s * 0.28, 0, 6.3); c.fillStyle = th.grass; c.fill(); inkStroke(c, Math.max(1.5, z * 0.06)); }
    else if (d.k < 0.62 && level.theme !== 'canyon' && level.theme !== 'lava') { c.beginPath(); c.moveTo(x, gy); c.lineTo(x, gy - s * 0.6); c.strokeStyle = INK; c.lineWidth = Math.max(1.5, z * 0.05); c.stroke(); c.beginPath(); c.arc(x, gy - s * 0.66, s * 0.17, 0, 6.3); c.fillStyle = ['#ff5fa2', '#ffd23f', '#ffffff'][(d.h * 3) | 0]; c.fill(); inkStroke(c, Math.max(1.5, z * 0.05)); }
    else if (d.k > 0.92 && level.theme === 'canyon') { c.fillStyle = '#6fa76a'; rrect(c, x - s * 0.15, gy - s * 1.1, s * 0.3, s * 1.1, s * 0.15); fillStroke(c, '#6fa76a', Math.max(1.5, z * 0.06)); }
  }
}
function drawStatic(c, e, level) {
  const d = e.def, th = bg.th, z = cam.z, lw = Math.max(2, z * 0.08);
  const p = e.body.getPosition();
  c.save(); c.translate(w2x(p.x), w2y(p.y)); c.scale(z, -z);
  const kind = d.float ? (th.float || (level.theme === 'sky' ? 'cloud' : th.kind === 'neon' ? 'neon' : 'rock')) : th.kind;
  const lwm = lw / z;
  if (d.shape === 'rtri') {
    c.beginPath(); const w = d.w, h = d.h; if (d.flip) { c.moveTo(-w / 2, -h / 2); c.lineTo(w / 2, -h / 2); c.lineTo(w / 2, h / 2); } else { c.moveTo(-w / 2, -h / 2); c.lineTo(w / 2, -h / 2); c.lineTo(-w / 2, h / 2); } c.closePath();
    c.fillStyle = th.dirt[0]; c.fill(); c.lineWidth = lwm; c.strokeStyle = INK; c.lineJoin = 'round'; c.stroke();
    c.restore(); return;
  }
  const w = d.w, h = d.h;
  if (kind === 'cloud') {
    const n = Math.max(3, Math.round(w / 1.1)), bumps = [];
    for (let i = 0; i < n; i++) bumps.push([-w / 2 + (i + 0.5) * w / n, h / 2 - 0.05, h * 0.46 + (i % 2) * 0.14]);
    for (const pass of [0, 1]) {
      c.beginPath(); rrect(c, -w / 2, -h / 2, w, h, h / 2);
      for (const [bx, by, br] of bumps) { c.moveTo(bx + br, by); c.arc(bx, by, br, 0, 6.3); }
      if (pass === 0) { c.lineWidth = lwm * 2; c.strokeStyle = INK; c.lineJoin = 'round'; c.stroke(); } else { c.fillStyle = '#fff'; c.fill(); }
    }
  } else {
    const col = kind === 'neon' ? '#241552' : kind === 'rock' ? '#b8613a' : th.dirt[0], edge = kind === 'neon' ? th.grass : INK;
    c.beginPath(); rrect(c, -w / 2, -h / 2, w, h, 0.12); c.fillStyle = col; c.fill(); c.lineWidth = lwm; c.strokeStyle = edge; c.lineJoin = 'round'; c.stroke();
    if (kind === 'rock' && h > 1.2) { c.beginPath(); for (let yy = -h / 2 + 1.1; yy < h / 2 - 0.5; yy += 1.1) { c.moveTo(-w / 2, yy); c.lineTo(w / 2, yy); } c.lineWidth = lwm * 0.7; c.strokeStyle = 'rgba(80,30,10,0.35)'; c.stroke(); }
    c.beginPath(); rrect(c, -w / 2, h / 2 - 0.34, w, 0.34, 0.12); c.fillStyle = kind === 'neon' ? th.grass : kind === 'rock' ? '#e6a05c' : th.grass; c.fill(); c.lineWidth = lwm; c.strokeStyle = edge; c.stroke();
  }
  c.restore();
}

/* ---------------- blocks, bugs, cubes ---------------- */
const MAT_COL = {
  wood:  { fill: '#e0a860', dark: '#b07a35', light: '#f2c488' },
  stone: { fill: '#b9b5cc', dark: '#8a86a3', light: '#dcd9ec' },
  glass: { fill: 'rgba(170,236,255,0.62)', dark: '#6cc3df', light: '#ffffff' },
  tnt:   { fill: '#ff4d5e', dark: '#c01f35', light: '#ff8a96' },
};
function cracks(c, e, w, h) {
  const ratio = clamp(e.dmg / e.T, 0, 1); if (ratio < 0.2) return;
  const r = rng(e.id * 31 + 7), n = ratio > 0.65 ? 3 : ratio > 0.4 ? 2 : 1;
  c.beginPath();
  for (let i = 0; i < n; i++) { let x = (r() - .5) * w * 0.7, y = (r() - .5) * h * 0.7; c.moveTo(x, y); for (let k = 0; k < 4; k++) { x += (r() - .5) * w * 0.35; y += (r() - .5) * h * 0.35; c.lineTo(x, y); } }
  c.lineWidth = 0.05; c.strokeStyle = INK; c.globalAlpha = 0.75; c.stroke(); c.globalAlpha = 1;
}
function drawBlock(c, e) {
  const d = e.def, m = MAT_COL[e.mat], p = e.body.getPosition(), a = e.body.getAngle(), z = cam.z;
  const sx = w2x(p.x), sy = w2y(p.y), lwm = Math.max(1.6, z * 0.07) / z;
  if (sx < -200 || sx > W + 200) return;
  c.save(); c.translate(sx, sy); c.scale(z, -z); c.rotate(a);
  if (d.shape === 'circle') {
    const r = d.r; c.beginPath(); c.arc(0, 0, r, 0, 6.3); c.fillStyle = m.fill; c.fill(); c.lineWidth = lwm; c.strokeStyle = INK; c.stroke();
    c.beginPath(); c.arc(-r * 0.25, r * 0.28, r * 0.35, 0.4, 2.2); c.lineWidth = lwm * 0.8; c.strokeStyle = m.dark; c.stroke();
    c.beginPath(); c.arc(r * 0.2, -r * 0.2, r * 0.18, 0, 6.3); c.fillStyle = m.dark; c.fill();
    cracks(c, e, r * 2, r * 2); c.restore(); return;
  }
  if (d.shape === 'tri') {
    const w = d.w, h = d.h; c.beginPath(); c.moveTo(-w / 2, -h / 2); c.lineTo(w / 2, -h / 2); c.lineTo(0, h / 2); c.closePath(); c.fillStyle = m.fill; c.fill(); c.lineWidth = lwm; c.strokeStyle = INK; c.lineJoin = 'round'; c.stroke();
    cracks(c, e, w, h); c.restore(); return;
  }
  const w = d.w, h = d.h, rad = Math.min(0.1, w / 3, h / 3);
  rrect(c, -w / 2, -h / 2, w, h, rad); c.fillStyle = m.fill; c.fill();
  if (e.mat === 'wood') {
    c.save(); rrect(c, -w / 2, -h / 2, w, h, rad); c.clip(); c.strokeStyle = m.dark; c.lineWidth = lwm * 0.55; c.globalAlpha = 0.7; c.beginPath();
    if (w >= h) { for (let i = 1; i < 3; i++) { const yy = -h / 2 + h * i / 3; c.moveTo(-w / 2, yy); c.lineTo(w / 2, yy); } c.moveTo(-w * 0.3, -h * 0.1); c.lineTo(-w * 0.2, h * 0.1); }
    else { for (let i = 1; i < 3; i++) { const xx = -w / 2 + w * i / 3; c.moveTo(xx, -h / 2); c.lineTo(xx, h / 2); } }
    c.stroke(); c.restore();
  } else if (e.mat === 'stone') {
    c.save(); rrect(c, -w / 2, -h / 2, w, h, rad); c.clip(); c.fillStyle = m.dark; c.globalAlpha = 0.5;
    const r = rng(e.id * 17); for (let i = 0; i < Math.max(2, w * h * 3); i++) { c.beginPath(); c.arc((r() - .5) * w, (r() - .5) * h, 0.04 + r() * 0.05, 0, 6.3); c.fill(); } c.globalAlpha = 1;
    c.fillStyle = m.light; c.globalAlpha = 0.5; c.fillRect(-w / 2, h / 2 - Math.min(0.12, h * 0.3), w, Math.min(0.12, h * 0.3)); c.restore();
  } else if (e.mat === 'glass') {
    c.save(); rrect(c, -w / 2, -h / 2, w, h, rad); c.clip(); c.strokeStyle = m.light; c.lineWidth = Math.min(0.12, Math.min(w, h) * 0.35); c.globalAlpha = 0.85; c.beginPath();
    c.moveTo(-w / 2 - 0.1, -h * 0.1); c.lineTo(-w * 0.1, h / 2 + 0.1); c.stroke(); c.restore();
  } else if (e.mat === 'tnt') {
    c.save(); rrect(c, -w / 2, -h / 2, w, h, rad); c.clip(); c.fillStyle = m.dark; c.fillRect(-w / 2, -h * 0.12, w, h * 0.24); c.restore();
    c.save(); c.scale(1, -1); c.fillStyle = '#fff'; c.font = `800 ${w * 0.34}px "JetBrains Mono",monospace`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('TNT', 0, 0); c.restore();
  }
  rrect(c, -w / 2, -h / 2, w, h, rad); c.lineWidth = lwm; c.strokeStyle = INK; c.lineJoin = 'round'; c.stroke();
  cracks(c, e, w, h);
  c.restore();
}
function drawEyes(c, r, mood, look, t) {
  // mood: 0 calm, 1 worried, 2 dizzy
  const ex = r * 0.36, ey = r * 0.18, er = r * 0.3;
  for (const s of [-1, 1]) {
    c.beginPath(); c.ellipse(s * ex, ey, er, er * (mood === 2 ? 0.8 : 1.05), 0, 0, 6.3); c.fillStyle = '#fff'; c.fill(); c.lineWidth = r * 0.07; c.strokeStyle = INK; c.stroke();
    if (mood === 2) { c.beginPath(); c.arc(s * ex, ey, er * 0.5, 0, 5); c.lineWidth = r * 0.06; c.stroke(); }
    else { c.beginPath(); c.arc(s * ex + look.x * er * 0.35, ey + look.y * er * 0.3, er * 0.45, 0, 6.3); c.fillStyle = INK; c.fill(); c.beginPath(); c.arc(s * ex + look.x * er * 0.35 - er * 0.12, ey + look.y * er * 0.3 + er * 0.14, er * 0.14, 0, 6.3); c.fillStyle = '#fff'; c.fill(); }
  }
  c.beginPath(); c.lineWidth = r * 0.08; c.strokeStyle = INK;
  if (mood === 1) { c.moveTo(-ex - er, ey + er * 1.2); c.lineTo(-ex + er * 0.6, ey + er * 1.0); c.moveTo(ex + er, ey + er * 1.2); c.lineTo(ex - er * 0.6, ey + er * 1.0); }
  c.stroke();
}
function drawBug(c, e, t) {
  const p = e.body.getPosition(), a = e.body.getAngle(), r = e.r, z = cam.z, ratio = clamp(e.dmg / e.T, 0, 1);
  const sx = w2x(p.x), sy = w2y(p.y); if (sx < -150 || sx > W + 150) return;
  const lwm = Math.max(1.6, z * 0.07) / z, mood = ratio > 0.65 ? 2 : ratio > 0.25 ? 1 : 0, king = e.size === 'king';
  c.save(); c.translate(sx, sy); c.scale(z, -z); c.rotate(a);
  const wob = 1 + Math.sin(t * 3 + e.id) * 0.02;
  c.scale(wob, 1 / wob);
  // antennae
  c.beginPath(); c.moveTo(-r * 0.3, r * 0.85); c.quadraticCurveTo(-r * 0.5, r * 1.5, -r * 0.8, r * 1.55); c.moveTo(r * 0.3, r * 0.85); c.quadraticCurveTo(r * 0.5, r * 1.5, r * 0.8, r * 1.55); c.lineWidth = lwm; c.strokeStyle = INK; c.stroke();
  for (const s of [-1, 1]) { c.beginPath(); c.arc(s * r * 0.8, r * 1.55, r * 0.11, 0, 6.3); c.fillStyle = '#ff5fa2'; c.fill(); c.stroke(); }
  c.beginPath(); c.arc(0, 0, r, 0, 6.3); c.fillStyle = king ? '#58b84a' : '#7bd96b'; c.fill(); c.lineWidth = lwm; c.strokeStyle = INK; c.stroke();
  c.beginPath(); c.ellipse(0, -r * 0.35, r * 0.62, r * 0.4, 0, 0, 6.3); c.fillStyle = '#b6f0a8'; c.fill();
  c.fillStyle = 'rgba(0,0,0,0.12)'; for (const [dx, dy] of [[-0.55, 0.4], [0.6, 0.35], [0.0, -0.8]]) { c.beginPath(); c.arc(dx * r, dy * r, r * 0.1, 0, 6.3); c.fill(); }
  drawEyes(c, r, mood, { x: 0.3, y: -0.2 }, t);
  c.beginPath(); c.lineWidth = r * 0.08; c.strokeStyle = INK;
  if (mood === 0) c.arc(0, -r * 0.12, r * 0.3, 0.25, Math.PI - 0.25); else if (mood === 1) { c.moveTo(-r * 0.25, -r * 0.4); c.quadraticCurveTo(0, -r * 0.2, r * 0.25, -r * 0.4); } else { c.moveTo(-r * 0.28, -r * 0.4); for (let i = 1; i <= 4; i++) c.lineTo(-r * 0.28 + i * r * 0.14, -r * (i % 2 ? 0.3 : 0.45)); }
  c.stroke();
  if (king) { c.beginPath(); c.moveTo(-r * 0.55, r * 0.78); c.lineTo(-r * 0.62, r * 1.3); c.lineTo(-r * 0.25, r * 1.05); c.lineTo(0, r * 1.45); c.lineTo(r * 0.25, r * 1.05); c.lineTo(r * 0.62, r * 1.3); c.lineTo(r * 0.55, r * 0.78); c.closePath(); c.fillStyle = '#ffd23f'; c.fill(); c.lineWidth = lwm; c.stroke(); }
  c.restore();
}
// the slingshot ammo: round little characters, each with a distinguishing accessory
function drawCubeShape(c, type, h, t, o) {
  o = o || {}; const def = CUBES[type], R = h * 1.04, lwm = Math.max(1.6, cam.z * 0.07) / cam.z;
  const stroke = w => { c.lineWidth = w; c.strokeStyle = INK; c.lineJoin = 'round'; c.lineCap = 'round'; c.stroke(); };
  // accessories sit behind the body so they look attached
  if (type === 'zippy') {                                   // lightning-bolt tuft
    c.beginPath(); c.moveTo(R * 0.12, R * 2.25); c.lineTo(-R * 0.5, R * 1.35); c.lineTo(-R * 0.1, R * 1.38); c.lineTo(-R * 0.38, R * 0.85); c.lineTo(R * 0.5, R * 1.7); c.lineTo(R * 0.08, R * 1.66); c.closePath(); c.fillStyle = '#ff9f1c'; c.fill(); stroke(lwm);
  } else if (type === 'splitty') {                          // git-branch antenna
    c.beginPath(); c.moveTo(0, R * 0.9); c.lineTo(0, R * 1.35); c.moveTo(0, R * 1.35); c.lineTo(-R * 0.42, R * 1.8); c.moveTo(0, R * 1.35); c.lineTo(R * 0.42, R * 1.8); stroke(lwm * 1.6);
    for (const [x, y] of [[-0.42, 1.8], [0.42, 1.8], [0, 1.35]]) { c.beginPath(); c.arc(x * R, y * R, R * 0.17, 0, 6.3); c.fillStyle = '#fff'; c.fill(); stroke(lwm); }
  } else if (type === 'boomy') {                            // bomb fuse
    c.beginPath(); c.moveTo(0, R * 0.92); c.quadraticCurveTo(R * 0.25, R * 1.4, R * 0.55, R * 1.35); stroke(lwm * 1.4);
    c.beginPath(); c.arc(R * 0.6, R * 1.38, R * (o.fuse ? 0.24 + 0.1 * Math.sin(t * 40) : 0.15), 0, 6.3); c.fillStyle = o.fuse ? '#ffd23f' : '#ff8a3d'; c.fill();
  } else if (type === 'dropper') {                          // rewind symbol
    for (const dx of [-0.34, 0.22]) { c.beginPath(); c.moveTo((dx - 0.32) * R, R * 1.4); c.lineTo((dx + 0.3) * R, R * 1.05); c.lineTo((dx + 0.3) * R, R * 1.75); c.closePath(); c.fillStyle = '#8f8fb5'; c.fill(); stroke(lwm * 0.9); }
  } else if (type === 'chonk') {                            // a heavy pile of packages
    for (const [x, y, s] of [[-0.42, 1.12, 0.34], [0.12, 1.12, 0.38], [-0.12, 1.62, 0.34]]) {
      c.beginPath(); c.rect((x - s / 2) * R, (y - s / 2) * R, s * R, s * R); c.fillStyle = '#d9a05b'; c.fill(); stroke(lwm * 0.9);
      c.beginPath(); c.moveTo((x - s / 2) * R, y * R); c.lineTo((x + s / 2) * R, y * R); c.lineWidth = lwm * 0.6; c.stroke();
    }
  }
  // body
  c.beginPath(); c.arc(0, 0, R, 0, 6.3); c.fillStyle = def.color; c.fill();
  c.save(); c.beginPath(); c.arc(0, 0, R, 0, 6.3); c.clip();
  c.fillStyle = 'rgba(0,0,0,0.15)'; c.fillRect(-R, -R, R * 2, R * 2);
  c.beginPath(); c.arc(R * 0.06, R * 0.11, R * 0.96, 0, 6.3); c.fillStyle = def.color; c.fill();
  c.restore();
  c.beginPath(); c.ellipse(-R * 0.46, R * 0.52, R * 0.22, R * 0.11, 0.65, 0, 6.3); c.fillStyle = 'rgba(255,255,255,0.7)'; c.fill();
  c.beginPath(); c.arc(0, 0, R, 0, 6.3); stroke(lwm);
  if (type === 'cubey') { c.beginPath(); c.arc(0, 0, R * 0.8, 0, 6.3); c.lineWidth = lwm * 0.9; c.strokeStyle = 'rgba(255,255,255,0.55)'; c.stroke(); }   // commit-node ring
  drawEyes(c, R * 1.02, o.mood || 0, o.look || { x: 0.5, y: 0 }, t);
  c.beginPath(); c.lineWidth = R * 0.09; c.strokeStyle = INK; c.lineCap = 'round'; c.moveTo(-R * 0.3, -R * 0.45); c.quadraticCurveTo(0, -R * (o.mood === 2 ? 0.3 : 0.62), R * 0.3, -R * 0.45); c.stroke();
  const brow = type === 'chonk' ? 0.34 : 0.26;
  c.beginPath(); c.moveTo(-R * 0.62, R * 0.52 + R * brow); c.lineTo(-R * 0.12, R * 0.52); c.moveTo(R * 0.62, R * 0.52 + R * brow); c.lineTo(R * 0.12, R * 0.52); c.lineWidth = R * 0.1; c.stroke();
}
function drawCube(c, e, t) {
  const p = e.body.getPosition(), a = e.body.getAngle(), z = cam.z, sx = w2x(p.x), sy = w2y(p.y);
  c.save(); c.translate(sx, sy); c.scale(z, -z); c.rotate(a);
  drawCubeShape(c, e.type, e.h, t, { mood: e.hasHit ? 2 : 0, fuse: e.fuse >= 0, look: { x: 0.6, y: 0.1 } });
  c.restore();
}
function drawEgg(c, e) { const p = e.body.getPosition(), z = cam.z; c.save(); c.translate(w2x(p.x), w2y(p.y)); c.scale(z, -z); c.rotate(e.body.getAngle()); c.beginPath(); c.arc(0, 0, 0.26, 0, 6.3); c.fillStyle = '#2a2a3a'; c.fill(); c.lineWidth = 0.06; c.strokeStyle = INK; c.stroke(); c.beginPath(); c.arc(-0.08, 0.1, 0.07, 0, 6.3); c.fillStyle = '#fff'; c.fill(); c.restore(); }

/* ---------------- slingshot ---------------- */
function slingTips(sl) { return { l: { x: sl.x - 0.38, y: sl.y + 0.1 }, r: { x: sl.x + 0.38, y: sl.y + 0.1 } }; }
function drawSlingBack(c, sl) {
  const z = cam.z, x = w2x(sl.x), gy = w2y(0), top = w2y(sl.y - 0.55), lw = Math.max(3, z * 0.12);
  c.beginPath(); c.moveTo(x, gy); c.lineTo(x, top); c.lineWidth = z * 0.34; c.strokeStyle = INK; c.lineCap = 'round'; c.stroke(); c.lineWidth = z * 0.34 - lw; c.strokeStyle = '#8c5a2b'; c.stroke();
  const tp = slingTips(sl);
  c.beginPath(); c.moveTo(x, top); c.lineTo(w2x(tp.l.x), w2y(tp.l.y)); c.lineWidth = z * 0.3; c.strokeStyle = INK; c.stroke(); c.lineWidth = z * 0.3 - lw; c.strokeStyle = '#a06a35'; c.stroke();
  c.beginPath(); c.arc(w2x(tp.l.x), w2y(tp.l.y), z * 0.17, 0, 6.3); c.fillStyle = '#a06a35'; c.fill(); inkStroke(c, lw * 0.8);
}
function drawSlingFront(c, sl, pull) {
  const z = cam.z, x = w2x(sl.x), top = w2y(sl.y - 0.55), lw = Math.max(3, z * 0.12), tp = slingTips(sl);
  c.beginPath(); c.moveTo(x, top); c.lineTo(w2x(tp.r.x), w2y(tp.r.y)); c.lineWidth = z * 0.3; c.strokeStyle = INK; c.lineCap = 'round'; c.stroke(); c.lineWidth = z * 0.3 - lw; c.strokeStyle = '#c0803f'; c.stroke();
  c.beginPath(); c.arc(w2x(tp.r.x), w2y(tp.r.y), z * 0.17, 0, 6.3); c.fillStyle = '#c0803f'; c.fill(); inkStroke(c, lw * 0.8);
}
function drawBands(c, sl, px, py) {
  const tp = slingTips(sl), z = cam.z;
  c.lineCap = 'round'; c.lineJoin = 'round';
  for (const [t, col] of [[tp.l, '#5a2d55'], [tp.r, '#7a3c70']]) { c.beginPath(); c.moveTo(w2x(t.x), w2y(t.y)); c.lineTo(w2x(px), w2y(py)); c.lineWidth = z * 0.17; c.strokeStyle = INK; c.stroke(); c.lineWidth = z * 0.09; c.strokeStyle = col; c.stroke(); }
}

/* =====================================================================
   GAME: ties the simulation, camera, input, effects and HUD together
   ===================================================================== */
const G = {
  idx: 0, level: null, sim: null, mode: 'idle', paused: false, acc: 0, time: 0,
  aiming: false, pull: { x: 0, y: 0 }, anchor: { x: 0, y: 0 }, snap: 0, snapFrom: null,
  pan: null, free: false, introT: 0, zoomMode: 0, endT: 0, ended: false, hintT: 0, trailT: 0, lastStretch: 0,
  onEnd: null,
};
const hudEls = {};
function hud(id, v) { const el = hudEls[id] || (hudEls[id] = $('#' + id)); if (el._v !== v) { el._v = v; el.innerHTML = v; } }
function showHint(text, secs) {
  const el = $('#hint'); if (!text) { el.classList.remove('on'); return; }
  el.textContent = text; el.classList.add('on'); G.hintT = secs || 5;
}
// how the camera frames a level while you aim: sling on the left, the whole structure on the right
function structureEnd(level) { let e = 0; for (const b of level.blocks.concat(level.bugs)) e = Math.max(e, b.x + (b.w ? b.w / 2 : (b.r || 0.5))); return e; }
function aimView(level, sl) {
  const left = sl.x - (Math.min(W, H) < 500 ? 7 : 5.5), right = Math.max(structureEnd(level) + 2.4, sl.x + 15);
  const z = clamp(W / (right - left), Math.min(W, H) < 500 ? 19 : 15, Math.min(H / 11, 80));   // small phones get a closer view (drag to look around)
  return { z, x: left + W / (2 * z), y: groundCamY(z), end: structureEnd(level) };
}
function onResize() { resize(); if (G.level && G.sim) G.view = aimView(G.level, G.sim.sling); }
function structureCenter(level) {
  let x0 = 1e9, x1 = -1e9;
  for (const b of level.blocks.concat(level.bugs)) { x0 = Math.min(x0, b.x); x1 = Math.max(x1, b.x); }
  return (x0 + x1) / 2;
}
// G.custom is set while playing a level from outside the campaign (my levels, a shared link, an editor test):
// { level, backLabel, back(), onEnd(win, sim) -> optional note for the end screen }
function startLevel(i) {
  G.idx = i; G.level = G.custom ? G.custom.level : LEVELS[i]; G.sim = new Sim(G.level); G.mode = 'play'; G.paused = false; G.acc = 0; G.time = 0;
  G.aiming = false; G.snap = 0; G.pan = null; G.free = false; G.ended = false; G.endT = 0; G.zoomMode = 0;
  parts.length = 0; buildBg(G.level);
  const sl = G.sim.sling; G.anchor = { x: sl.x, y: sl.y }; G.pull = { x: sl.x, y: sl.y };
  G.view = aimView(G.level, sl); const z = G.view.z; cam.z = camT.z = z; cam.y = camT.y = groundCamY(z);
  G.introX = Math.max(G.view.x, G.view.end - W / (2 * z) + 3); cam.x = camT.x = G.introX; clampCam(cam, G.level); G.introT = 1.9;
  // hud() writes HTML and custom level names come from shared links: escape them
  const name = String(G.level.name).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
  hud('hudLevel', G.custom ? name : `${i + 1}. ${name}`);
  $('#btnQuit').textContent = G.custom ? G.custom.backLabel : 'Level map';
  showHint(G.level.hint, 6);
  $('#hud').classList.add('on'); if (G.level.hint) $('#hint').classList.add('on');
}
function stopLevel() { G.mode = 'idle'; $('#hud').classList.remove('on'); showHint(''); }

/* ---------------- events -> effects ---------------- */
const MAT_PART = { wood: ['#e0a860', '#b07a35', '#f2c488'], stone: ['#b9b5cc', '#8a86a3', '#dcd9ec'], glass: ['#aaecff', '#6cc3df', '#ffffff'], tnt: ['#ff4d5e', '#c01f35', '#ffd0d6'] };
function handleEvent(e) {
  const f = clamp(42 / cam.z, 1, 1.9);          // keep effects readable when the camera is zoomed out
  switch (e.type) {
    case 'launch': puff(e.x, e.y, 6, '#ffffff', 3, 0.35, 0.5); SFX.twang(); SFX.launch(); break;
    case 'hit': {
      const k = clamp(e.e / 60, 0.3, 2.2);
      sparks(e.x, e.y, Math.round(3 + k * 4), '#ffe36b'); puff(e.x, e.y, 2, '#ffffffcc', 1.5, 0.25, 0.4);
      view.shake = Math.max(view.shake, Math.min(0.5, e.e / 600)); SFX.thud(e.b === 'stone' || e.a === 'stone' ? 'stone' : e.b === 'glass' || e.a === 'glass' ? 'glass' : 'wood', e.e); break;
    }
    case 'break': {
      const cols = MAT_PART[e.mat], n = e.mat === 'glass' ? 14 : 9; chunks(e.x, e.y, n, cols, e.mat === 'glass' ? 7 : 5, (e.mat === 'stone' ? 0.2 : 0.14) * f, 3);
      puff(e.x, e.y, 5, 'rgba(255,255,255,0.8)', 2.5, 0.5, 0.7); popText(e.x, e.y + 0.6, String(e.pts), '#fff', 0.55 * f); SFX.crack(e.mat); view.shake = Math.max(view.shake, 0.25); break;
    }
    case 'chip': popText(e.x, e.y + 0.4, String(e.pts), '#ffe9a8', 0.38 * f); break;
    case 'bugdie': {
      chunks(e.x, e.y, 14, ['#7bd96b', '#58b84a', '#b6f0a8'], 6, 0.13 * f, 3); puff(e.x, e.y, 8, 'rgba(210,255,200,0.85)', 3, 0.5 + e.r, 0.8); sparks(e.x, e.y, 8, '#ffffff');
      popText(e.x, e.y + 0.9, String(e.pts), '#ffd23f', 0.7 * f); ringFx(e.x, e.y, 1.8 + e.r, '#b6f0a8'); SFX.bug(); view.shake = Math.max(view.shake, 0.3); break;
    }
    case 'boom': {
      ringFx(e.x, e.y, e.R * 0.9, '#ffd23f'); ringFx(e.x, e.y, e.R * 0.6, '#ff8a3d');
      puff(e.x, e.y, e.big ? 22 : 12, '#3a2a48', e.big ? 7 : 5, 0.9, 1.0); puff(e.x, e.y, e.big ? 16 : 8, '#ff9a3d', e.big ? 6 : 4, 0.8, 0.5); sparks(e.x, e.y, e.big ? 26 : 14, '#ffcf4a');
      view.shake = Math.max(view.shake, e.big ? 1.0 : 0.6); SFX.boom(e.big); break;
    }
    case 'dash': puff(e.x, e.y, 6, '#fff7b0', 2, 0.3, 0.4); sparks(e.x, e.y, 8, '#fff7b0'); SFX.dash(); break;
    case 'split': puff(e.x, e.y, 6, '#bfe9ff', 2, 0.3, 0.4); sparks(e.x, e.y, 8, '#8fdcff'); SFX.split(); break;
    case 'drop': puff(e.x, e.y, 5, '#ffffff', 2, 0.3, 0.4); SFX.drop(); break;
    case 'slam': puff(e.x, e.y, 8, '#aaffdd', 3, 0.4, 0.5); sparks(e.x, e.y, 10, '#7dffcf'); SFX.slam(); break;
    case 'cubegone': puff(e.x, e.y, 5, 'rgba(255,255,255,0.8)', 2, 0.35, 0.5); break;
    case 'allbugs': SFX.pop(); break;
    case 'load': {
      const t = e.cube; if (!G.seenTip) G.seenTip = {};
      if (t && CUBES[t].ability && !(G.seenTip[t] || SAVE.tips[t])) { G.seenTip[t] = true; SAVE.tips[t] = true; saveGame(); showHint(`${CUBES[t].name}: ${CUBES[t].tip}`, 6); }
      break;
    }
  }
}

/* ---------------- camera ---------------- */
function updateCamera(dt) {
  const sim = G.sim, z = G.view.z, L = G.level;
  camT.z = G.zoomMode === 1 ? clamp(Math.min(W / (L.width + 6), H / 14), 8, z) : z;
  const half = W / 2 / camT.z;
  if (G.introT > 0) {
    G.introT -= dt;
    const t = clamp(1 - G.introT / 1.9, 0, 1), s = G.introX, a = G.view.x;
    const k = t < 0.45 ? 0 : (t - 0.45) / 0.55, e = k * k * (3 - 2 * k);
    camT.x = s + (a - s) * e; camT.y = groundCamY(camT.z);
  } else if (sim.state === 'flying' || sim.state === 'winning') {
    G.free = false;
    const main = sim.cubes.find(c => c.alive);
    if (main) { const p = main.body.getPosition(); G.followX = p.x; G.followY = p.y; }
    if (G.followX === undefined) G.followX = sim.sling.x;
    camT.x = G.followX + 0.12 * W / camT.z; camT.y = Math.max(groundCamY(camT.z), (G.followY || 0) * 0.55 + 1);
    if (!main) { // watching the aftermath: look at what is left standing
      let sx = 0, n = 0; for (const b of sim.bugs) if (b.alive) { sx += b.body.getPosition().x; n++; }
      if (n) camT.x = sx / n; camT.y = groundCamY(camT.z);
    }
  } else if (!G.free) {
    camT.x = G.zoomMode === 1 ? L.width / 2 : G.view.x; camT.y = groundCamY(camT.z); G.followX = undefined;
  }
  const k = Math.min(1, dt * (sim.state === 'flying' ? 6 : 4));
  clampCam(camT, L);
  cam.x += (camT.x - cam.x) * k; cam.y += (camT.y - cam.y) * k; cam.z += (camT.z - cam.z) * Math.min(1, dt * 5);
  view.shake = Math.max(0, view.shake - dt * 2.4);
}

/* ---------------- main update ---------------- */
function update(dt) {
  dt = Math.min(dt, 0.05);
  bg && (bg.t += dt);
  updateParts(dt);
  if (G.mode !== 'play') return;
  if (G.paused) return;
  G.time += dt;
  if (G.introT <= 0 || true) { G.acc += dt; let n = 0; while (G.acc >= DT && n < 4) { G.sim.step(); G.acc -= DT; n++; } if (n === 4) G.acc = 0; }
  for (const e of G.sim.drain()) handleEvent(e);
  if (G.snap > 0) G.snap = Math.max(0, G.snap - dt);
  // trails
  G.trailT -= dt;
  if (G.trailT <= 0) { G.trailT = 0.045; for (const c of G.sim.cubes) { if (!c.alive || c.age < 0.05) continue; const p = c.body.getPosition(); addP({ k: 'puff', x: p.x, y: p.y, vx: 0, vy: 0, r: 0.12, life: 0.45, t: 0, c: 'rgba(255,255,255,0.8)' }); } }
  updateCamera(dt);
  if (G.hintT > 0) { G.hintT -= dt; if (G.hintT <= 0) showHint(''); }
  // end of level
  const s = G.sim;
  if ((s.state === 'won' || s.state === 'lost') && !G.ended) {
    G.endT += dt;
    if (G.endT > (s.state === 'won' ? 0.5 : 1.0)) { G.ended = true; if (G.onEnd) G.onEnd(s.state === 'won', s); }
  }
  // hud
  hud('hudScore', Math.round(s.score).toLocaleString('en-US'));
  hud('hudBugs', `🐛 ${s.bugsLeft}`);
  let h = ''; const q = s.queue; for (let i = 0; i < q.length; i++) h += `<i style="background:${CUBES[q[i]].color}" class="${i === 0 && s.state === 'aim' ? 'cur' : ''}"></i>`;
  hud('hudCubes', h);
}

/* ---------------- drawing ---------------- */
function trajectory(c, sl, px, py, vx, vy) {
  const z = cam.z; let n = 0;
  for (let t = 0.05; t < 2.6 && n < 26; t += 0.085, n++) {
    const x = px + vx * t;
    const yy = py + vy * t - 0.5 * GRAVITY * t * t;
    if (yy < 0.1) break;
    c.globalAlpha = 1 - n / 30; c.beginPath(); c.arc(w2x(x), w2y(yy), Math.max(3, z * (0.14 - n * 0.003)), 0, 6.3); c.fillStyle = '#fff'; c.fill(); inkStroke(c, 2);
  }
  c.globalAlpha = 1;
}
function render() {
  const c = cx; c.setTransform(DPR, 0, 0, DPR, 0, 0);
  if (G.mode === 'edit' && StackSmash.editor) { StackSmash.editor.render(c); return; }
  if (G.mode !== 'play' || !G.level) { c.clearRect(0, 0, W, H); return; }
  const sim = G.sim, L = G.level, t = G.time;
  c.save();
  if (view.shake > 0.01) c.translate((Math.random() - .5) * view.shake * 14, (Math.random() - .5) * view.shake * 14);
  drawBackground(c, L); drawGround(c, L);
  for (const s of sim.statics) drawStatic(c, s, L);
  const sl = sim.sling;
  drawSlingBack(c, sl);
  // waiting cubes on the ground
  const waiting = sim.queue.slice(sim.state === 'aim' ? 1 : 0);
  for (let i = 0; i < Math.min(waiting.length, 3); i++) {
    const def = CUBES[waiting[i]], x = sl.x - 1.8 - i * 0.95, hop = Math.max(0, Math.sin(t * 3 + i * 1.7)) * 0.12;
    c.save(); c.translate(w2x(x), w2y(def.h + hop)); c.scale(cam.z, -cam.z); drawCubeShape(c, waiting[i], def.h, t, { look: { x: 0.7, y: 0 } }); c.restore();
  }
  for (const b of sim.blocks) drawBlock(c, b);
  for (const b of sim.bugs) if (b.alive) drawBug(c, b, t);
  for (const e of sim.eggs) drawEgg(c, e);
  // the cube in the sling
  if (sim.state === 'aim' && sim.queue.length && G.introT <= 0.3) {
    const type = sim.queue[0], def = CUBES[type];
    let px = G.anchor.x, py = G.anchor.y;
    if (G.aiming) { px = G.pull.x; py = G.pull.y; } else if (G.snap > 0) { const k = 1 - G.snap / 0.12; px = G.snapFrom.x + (G.anchor.x - G.snapFrom.x) * k; py = G.snapFrom.y + (G.anchor.y - G.snapFrom.y) * k; }
    drawBands(c, sl, px, py);
    c.save(); c.translate(w2x(px), w2y(py)); c.scale(cam.z, -cam.z); c.rotate(Math.atan2(G.anchor.y - py, G.anchor.x - px) * 0.0); drawCubeShape(c, type, def.h, t, { look: { x: 0.8, y: 0.1 }, mood: 0 }); c.restore();
    if (G.aiming) { const vx = (G.anchor.x - px) * LAUNCH_K, vy = (G.anchor.y - py) * LAUNCH_K; trajectory(c, sl, px, py, vx, vy); }
  } else if (G.snap > 0 && G.snapFrom) {
    const k = 1 - G.snap / 0.12, px = G.snapFrom.x + (G.anchor.x - G.snapFrom.x) * k, py = G.snapFrom.y + (G.anchor.y - G.snapFrom.y) * k; drawBands(c, sl, px, py);
  } else drawBands(c, sl, sl.x, sl.y);
  for (const cu of sim.cubes) if (cu.alive) drawCube(c, cu, t);
  drawSlingFront(c, sl);
  drawParts(c);
  c.restore();
}

/* =====================================================================
   UI: screens, world map, input
   ===================================================================== */
const SCREENS = ['title', 'map', 'intro', 'pause', 'end'];
function show(id) { for (const s of SCREENS) $('#' + s).classList.toggle('on', s === id); }
function hideAll() { for (const s of SCREENS) $('#' + s).classList.remove('on'); }
const fmtN = n => Math.round(n).toLocaleString('en-US');
function starRow(n, big) { let h = ''; for (let i = 0; i < 3; i++) h += `<span class="st${i < n ? ' on' : ''}${big ? ' big' : ''}">★</span>`; return h; }
function starsFor(level, total) { return total >= level.stars[1] ? 3 : total >= level.stars[0] ? 2 : 1; }

/* ---------------- world map ---------------- */
const MAP = { W: 600, STEP: 150, GAP: 280, pts: [], H: 0, path: null, avatar: null };
// worlds stack bottom-up; each band is as tall as its number of levels needs
function mapLayout() {
  const count = WORLDS.map((w, wi) => LEVELS.filter(l => l.world === wi).length);
  MAP.bands = []; let off = 0;
  for (const n of count) { const h = n * MAP.STEP + MAP.GAP; MAP.bands.push({ off, h, n }); off += h; }
  MAP.H = 240 + off;
  const first = LEVELS.map(l => l.world).map((w, i, a) => a.indexOf(w));
  MAP.pts = LEVELS.map((l, i) => {
    const k = i - first[i];
    const y = MAP.H - 200 - MAP.bands[l.world].off - k * MAP.STEP;
    const x = 300 + Math.sin(i * 1.15 + 0.6) * 175;
    return { x, y };
  });
}
function smoothPath(pts) {
  let d = `M ${pts[0].x} ${pts[0].y + 120}  L ${pts[0].x} ${pts[0].y}`;
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[Math.max(0, i - 1)], p1 = pts[i], p2 = pts[i + 1], p3 = pts[Math.min(pts.length - 1, i + 2)];
    d += ` C ${p1.x + (p2.x - p0.x) / 6} ${p1.y + (p2.y - p0.y) / 6}, ${p2.x - (p3.x - p1.x) / 6} ${p2.y - (p3.y - p1.y) / 6}, ${p2.x} ${p2.y}`;
  }
  const e = pts[pts.length - 1]; d += ` L ${e.x} ${e.y - 90}`;
  return d;
}
function worldScenery(wi, top, bottom) {
  const r = rng(wi * 4001 + 5), out = [], th = WORLDS[wi].theme;
  for (let i = 0; i < 26; i++) {
    const x = r() < 0.5 ? 20 + r() * 110 : 470 + r() * 110, y = top + 90 + r() * (bottom - top - 140), s = 0.7 + r() * 0.9;
    if (th === 'meadow') out.push(r() < 0.6
      ? `<g transform="translate(${x} ${y}) scale(${s})"><rect x="-5" y="0" width="10" height="26" rx="3" fill="#8a5a32" stroke="${INK}" stroke-width="3"/><circle cx="0" cy="-8" r="22" fill="#4fbf4a" stroke="${INK}" stroke-width="3"/><circle cx="-8" cy="-12" r="6" fill="#7bdc6b"/></g>`
      : `<g transform="translate(${x} ${y}) scale(${s})"><path d="M-22 14 Q0 -22 22 14Z" fill="#ffffff" stroke="${INK}" stroke-width="3"/><circle cx="0" cy="-2" r="4" fill="#ff5fa2"/></g>`);
    else if (th === 'sky') out.push(`<g transform="translate(${x} ${y}) scale(${s})" opacity="0.95"><path d="M-34 12 a14 14 0 0 1 10-24 a18 18 0 0 1 34-4 a14 14 0 0 1 20 14 a10 10 0 0 1 -4 14Z" fill="#fff" stroke="${INK}" stroke-width="3"/></g>`);
    else if (th === 'canyon') out.push(r() < 0.6
      ? `<g transform="translate(${x} ${y}) scale(${s})"><path d="M-30 30 L-22 -20 L-8 -26 L10 -26 L22 -18 L30 30Z" fill="#c8693f" stroke="${INK}" stroke-width="3"/><path d="M-22 -4 H24 M-26 12 H27" stroke="#8f4326" stroke-width="3"/></g>`
      : `<g transform="translate(${x} ${y}) scale(${s})"><rect x="-6" y="-24" width="12" height="50" rx="6" fill="#6fa76a" stroke="${INK}" stroke-width="3"/><rect x="-22" y="-8" width="10" height="22" rx="5" fill="#6fa76a" stroke="${INK}" stroke-width="3"/><rect x="12" y="-14" width="10" height="22" rx="5" fill="#6fa76a" stroke="${INK}" stroke-width="3"/></g>`);
    else if (th === 'ice') out.push(r() < 0.65
      ? `<g transform="translate(${x} ${y}) scale(${s})"><rect x="-4" y="16" width="8" height="12" fill="#8a5a32" stroke="${INK}" stroke-width="3"/><path d="M0 -34 L18 -6 L9 -6 L24 18 L-24 18 L-9 -6 L-18 -6Z" fill="#3f9a7a" stroke="${INK}" stroke-width="3" stroke-linejoin="round"/><path d="M0 -34 L9 -20 L3 -17 L-3 -21 L-9 -20Z M-12 -6 L12 -6 L15 -1 L4 2 L-4 -1 L-15 -1Z" fill="#fff"/></g>`
      : `<g transform="translate(${x} ${y}) scale(${s})" stroke="#fff" stroke-width="3.5" stroke-linecap="round"><path d="M0 -14 V14 M-12 -7 L12 7 M-12 7 L12 -7"/></g>`);
    else if (th === 'lava') out.push(r() < 0.5
      ? `<g transform="translate(${x} ${y}) scale(${s})"><path d="M-34 26 L-10 -18 L10 -18 L34 26Z" fill="#5a2a2e" stroke="${INK}" stroke-width="3" stroke-linejoin="round"/><path d="M-10 -18 L-4 -4 L2 -12 L6 0 L10 -18Z" fill="#ff8a3d" stroke="${INK}" stroke-width="3" stroke-linejoin="round"/><circle cx="-4" cy="-30" r="6" fill="#7a5a66" opacity="0.8"/><circle cx="6" cy="-42" r="8" fill="#7a5a66" opacity="0.6"/></g>`
      : `<g transform="translate(${x} ${y}) scale(${s})"><path d="M0 -26 C10 -12 14 -4 10 6 C8 14 -8 14 -10 6 C-14 -4 -6 -10 0 -26Z" fill="#ff8a3d" stroke="${INK}" stroke-width="3"/><path d="M0 -6 C5 0 5 6 2 9 C0 11 -3 10 -4 7 C-5 2 -2 -1 0 -6Z" fill="#ffd23f"/></g>`);
    else out.push(r() < 0.55
      ? `<g transform="translate(${x} ${y}) scale(${s})"><rect x="-14" y="-30" width="28" height="56" rx="4" fill="#1d1245" stroke="#2ff0c0" stroke-width="3"/><circle cx="-4" cy="-18" r="2.5" fill="#2ff0c0"/><circle cx="-4" cy="-8" r="2.5" fill="#ff5fa2"/><rect x="-8" y="6" width="16" height="3" fill="#2ff0c0"/><rect x="-8" y="13" width="16" height="3" fill="#2ff0c0"/></g>`
      : `<g transform="translate(${x} ${y}) scale(${s})"><circle r="3" fill="#fff"/><circle cx="14" cy="-18" r="2" fill="#fff"/><circle cx="-16" cy="12" r="2" fill="#2ff0c0"/></g>`);
  }
  return out.join('');
}
function buildMap() {
  mapLayout();
  let defs = '', bands = '', labels = '', stops = '', scenery = '';
  WORLDS.forEach((w, wi) => {
    const band = MAP.bands[wi], bandH = band.h;
    const top = MAP.H - 200 - band.off - (band.n - 1) * MAP.STEP - 190, bottom = top + bandH;
    const c = w.mapSky || ['#bff0ff', '#9be07f'];
    defs += `<linearGradient id="wg${wi}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${c[0]}"/><stop offset="1" stop-color="${c[1]}"/></linearGradient>`;
    const y0 = wi === WORLDS.length - 1 ? 0 : top;   // the last world also fills the strip above it
    bands += `<rect x="0" y="${y0}" width="${MAP.W}" height="${bottom - y0 + 2}" fill="url(#wg${wi})"/>`;
    scenery += worldScenery(wi, top, bottom);
    labels += `<g transform="translate(300 ${top + 52})"><rect x="-210" y="-36" width="420" height="78" rx="22" fill="#fff8e8" stroke="${INK}" stroke-width="5"/><text y="-4" text-anchor="middle" font-family="Lilita One, sans-serif" font-size="28" fill="${INK}">WORLD ${wi + 1}</text><text y="26" text-anchor="middle" font-family="Fredoka, sans-serif" font-weight="600" font-size="19" fill="#6b4a9e">${w.name}</text></g>`;
  });
  const path = smoothPath(MAP.pts);
  LEVELS.forEach((l, i) => {
    const p = MAP.pts[i], un = unlocked(i), st = starsOf(i), boss = !!l.boss, R = boss ? 44 : 36;
    const fill = !un ? '#b9b0cc' : st ? '#2ee6a6' : '#ffd23f';
    stops += `<g class="stop${un ? '' : ' locked'}${un && !st ? ' next' : ''}" data-i="${i}" transform="translate(${p.x} ${p.y})" tabindex="${un ? 0 : -1}" role="button" aria-label="Level ${i + 1}: ${l.name}">
      <circle r="${R + 6}" fill="${INK}" opacity="0.25" cy="8"/><circle r="${R}" fill="${fill}" stroke="${INK}" stroke-width="6"/>
      <circle r="${R - 9}" fill="none" stroke="#ffffff" stroke-width="3" opacity="0.55" stroke-dasharray="6 8"/>
      ${un ? `<text y="${boss ? 12 : 11}" text-anchor="middle" font-family="Lilita One, sans-serif" font-size="${boss ? 40 : 34}" fill="${INK}">${i + 1}</text>` : `<text y="12" text-anchor="middle" font-size="30">🔒</text>`}
      ${boss ? `<text y="-${R + 6}" text-anchor="middle" font-size="26">👑</text>` : ''}
      ${un ? `<g transform="translate(0 ${R + 24})">${[0, 1, 2].map(k => `<text x="${(k - 1) * 26}" y="${k === 1 ? 4 : 10}" text-anchor="middle" font-size="26" fill="${k < st ? '#ffd23f' : '#6b5a8e'}" stroke="${INK}" stroke-width="2.5" paint-order="stroke">★</text>`).join('')}</g>
      <text y="${R + 62}" text-anchor="middle" font-family="Fredoka, sans-serif" font-weight="600" font-size="17" fill="${INK}" stroke="#fff8e8" stroke-width="5" paint-order="stroke">${l.name}</text>` : ''}
    </g>`;
  });
  const avatar = `<g id="mapAvatar" class="avatar"><g class="bob"><circle cx="0" cy="-24" r="24" fill="#ff5fa2" stroke="${INK}" stroke-width="5"/><ellipse cx="-10" cy="-38" rx="7" ry="3.5" fill="#fff" opacity="0.7" transform="rotate(-35 -10 -38)"/><circle cx="-8" cy="-26" r="6.5" fill="#fff" stroke="${INK}" stroke-width="3"/><circle cx="9" cy="-26" r="6.5" fill="#fff" stroke="${INK}" stroke-width="3"/><circle cx="-6" cy="-25" r="3" fill="${INK}"/><circle cx="11" cy="-25" r="3" fill="${INK}"/><path d="M-9 -12 Q0 -5 9 -12" fill="none" stroke="${INK}" stroke-width="4" stroke-linecap="round"/></g></g>`;
  $('#mapSvg').setAttribute('viewBox', `0 0 ${MAP.W} ${MAP.H}`);
  $('#mapSvg').innerHTML = `<defs>${defs}</defs>${bands}${scenery}
    <path id="roadPath" d="${path}" fill="none" stroke="${INK}" stroke-width="52" stroke-linecap="round" stroke-linejoin="round"/>
    <path d="${path}" fill="none" stroke="#f5deb0" stroke-width="40" stroke-linecap="round" stroke-linejoin="round"/>
    <path d="${path}" fill="none" stroke="#c99a5a" stroke-width="4" stroke-linecap="round" stroke-dasharray="3 16"/>
    ${labels}${stops}${avatar}`;
  MAP.path = $('#roadPath'); MAP.lens = null;
  $('#mapStars').textContent = `${totalStars()} / ${LEVELS.length * 3}`;
  placeAvatar(currentStop());
}
const currentStop = () => { for (let i = 0; i < LEVELS.length; i++) if (!starsOf(i)) return i; return LEVELS.length - 1; };
function stopLen(i) {
  if (!MAP.path || !MAP.path.getTotalLength) return 0;
  if (!MAP.lens) {
    const total = MAP.path.getTotalLength(); MAP.lens = []; let from = 0;
    for (const p of MAP.pts) { let best = from, bd = 1e9; for (let l = from; l <= total; l += 6) { const q = MAP.path.getPointAtLength(l); const d = Math.hypot(q.x - p.x, q.y - p.y); if (d < bd) { bd = d; best = l; } } MAP.lens.push(best); from = best; }
  }
  return MAP.lens[i];
}
function placeAvatar(i) { const p = MAP.pts[i], a = $('#mapAvatar'); if (p && a) a.setAttribute('transform', `translate(${p.x + 46} ${p.y + 6})`); MAP.avatarAt = i; }
function walkAvatar(from, to, done) {
  const a = $('#mapAvatar');
  try {
    const l0 = stopLen(from), l1 = stopLen(to); if (!a || !MAP.path.getPointAtLength || l1 <= l0) throw 0;
    const t0 = performance.now(), dur = 900 + (l1 - l0) * 0.8;
    (function step(now) {
      const k = Math.min(1, (now - t0) / dur), e = k * k * (3 - 2 * k), q = MAP.path.getPointAtLength(l0 + (l1 - l0) * e);
      a.setAttribute('transform', `translate(${q.x + 46} ${q.y + 6})`); scrollMapTo(q.y, false);
      if (k < 1) requestAnimationFrame(step); else { MAP.avatarAt = to; done && done(); }
    })(t0);
  } catch (e) { placeAvatar(to); done && done(); }
}
function scrollMapTo(y, smooth) {
  const sc = $('#mapScroll'), svg = $('#mapSvg'), k = svg.clientWidth / MAP.W || 1;
  const top = y * k - sc.clientHeight * 0.55;
  if (smooth && sc.scrollTo) sc.scrollTo({ top, behavior: 'smooth' }); else sc.scrollTop = top;
}
function openMap(walkFrom) {
  stopLevel(); show('map'); buildMap();
  const cur = currentStop();
  if (walkFrom !== undefined && walkFrom < cur) { placeAvatar(walkFrom); scrollMapTo(MAP.pts[walkFrom].y, false); setTimeout(() => walkAvatar(walkFrom, cur), 500); }
  else scrollMapTo(MAP.pts[cur].y, false);
}
$('#mapSvg').addEventListener('click', e => {
  const g = e.target.closest && e.target.closest('.stop'); if (!g) return;
  const i = +g.dataset.i; auInit(); if (!unlocked(i)) { SFX.stretch(0); g.classList.remove('shake'); void g.getBoundingClientRect(); g.classList.add('shake'); return; }
  SFX.click(); openIntro(i);
});
$('#mapSvg').addEventListener('keydown', e => { if ((e.key === 'Enter' || e.key === ' ') && e.target.classList && e.target.classList.contains('stop')) { e.preventDefault(); e.target.dispatchEvent(new Event('click', { bubbles: true })); } });

/* ---------------- level intro / pause / end ---------------- */
let introIdx = 0;
function openIntro(i) {
  G.custom = null; introIdx = i; const l = LEVELS[i];
  showIntro(l, `${i + 1}. ${l.name}`, () => play(introIdx), () => { buildMap(); show('map'); });
}
function showIntro(l, title, onPlay, onBack, extra) {      // extra: optional { label, fn } for a third button
  const best = SAVE.best[l.id];
  $('#introTitle').textContent = title;
  $('#introGoal').innerHTML = `Squash all <b>${l.bugs.length}</b> bug${l.bugs.length > 1 ? 's' : ''} using <b>${l.cubes.length}</b> commit${l.cubes.length > 1 ? 's' : ''}.`;
  buildRoster($('#introCubes'), l.cubes, 46, false);
  $('#introStars').innerHTML = l.stars && isFinite(l.stars[0]) ? `<div>${starRow(1)} win</div><div>${starRow(2)} ${fmtN(l.stars[0])}</div><div>${starRow(3)} ${fmtN(l.stars[1])}</div>` : '<div>No star scores yet</div>';
  $('#introBest').innerHTML = best ? `Best: <b>${fmtN(best)}</b> ${starRow(SAVE.stars[l.id] || 0)}` : 'Not played yet';
  $('#btnIntroPlay').onclick = () => { SFX.click(); onPlay(); };
  $('#btnIntroBack').onclick = () => { SFX.click(); onBack(); };
  const ex = $('#btnIntroExtra'); ex.style.display = extra ? '' : 'none';
  if (extra) { ex.textContent = extra.label; ex.onclick = () => { SFX.click(); extra.fn(); }; }
  show('intro');
}
function play(i) { auInit(); hideAll(); startLevel(i); if (!G.custom) SAVE.last = i; }
function pauseGame() { if (G.mode !== 'play' || G.ended || G.paused) return; G.paused = true; show('pause'); }
function resumeGame() { G.paused = false; hideAll(); }
$('#btnPause').onclick = () => { SFX.click(); pauseGame(); };
$('#btnResume').onclick = () => { SFX.click(); resumeGame(); };
$('#btnRestart').onclick = () => { SFX.click(); hideAll(); startLevel(G.idx); };
$('#btnRestart2').onclick = () => { SFX.click(); hideAll(); startLevel(G.idx); };
$('#btnQuit').onclick = () => { SFX.click(); G.paused = false; if (G.custom) { stopLevel(); G.custom.back(); } else openMap(); };
$('#btnZoom').onclick = () => { SFX.click(); G.zoomMode = G.zoomMode === 1 ? 0 : 1; G.free = false; G.introT = 0; };
$('#btnSnd').onclick = () => { AU.on = !AU.on; SAVE.sound = AU.on; saveGame(); syncSound(); auInit(); if (AU.on) SFX.click(); };
function syncSound() { for (const b of $$('.sndbtn')) b.textContent = AU.on ? '🔊' : '🔇'; }

G.onEnd = (win, sim) => {
  const l = G.level, note = G.custom && G.custom.onEnd ? G.custom.onEnd(win, sim) || '' : '';
  if (!win) { SFX.lose(); endScreen(false, sim, 0, false, undefined, note); return; }
  const stars = starsFor(l, sim.total), prevStars = SAVE.stars[l.id] || 0, prevBest = SAVE.best[l.id] || 0, record = sim.total > prevBest;
  const walkFrom = !G.custom && prevStars === 0 ? G.idx : undefined;
  SAVE.stars[l.id] = Math.max(prevStars, stars); SAVE.best[l.id] = Math.max(prevBest, Math.round(sim.total)); saveGame();
  SFX.win(); confettiFx(sim.sling.x + 14, 8, 60); confettiFx(sim.sling.x + 22, 8, 40);
  endScreen(true, sim, stars, record, walkFrom, note);
};
function endScreen(win, sim, stars, record, walkFrom, note) {
  const l = G.level;
  $('#endTitle').textContent = win ? 'Level cleared!' : 'Out of commits!';
  $('#endTitle').className = win ? 'win' : 'lose';
  $('#endSub').textContent = win ? l.name : 'Some bugs survived. They are very smug about it.';
  $('#endStars').innerHTML = win ? starRow(0, true) : '<span class="sad">🐛</span>';
  $('#endScore').textContent = '0';
  $('#endRecord').style.display = win && record ? '' : 'none';
  $('#endBreak').innerHTML = win ? `<div>Smashing <b>${fmtN(sim.score)}</b></div><div>${sim.queue.length} spare commit${sim.queue.length === 1 ? '' : 's'} <b>+${fmtN(sim.bonus)}</b></div>` : `<div>${sim.bugsLeft} bug${sim.bugsLeft === 1 ? '' : 's'} left</div>`;
  if (note) $('#endBreak').innerHTML += `<div class="endnote">${note}</div>`;
  $('#btnNext').style.display = win && !G.custom && G.idx < LEVELS.length - 1 ? '' : 'none';
  $('#btnNext').onclick = () => { SFX.click(); openIntro(G.idx + 1); };
  $('#btnRetry').onclick = () => { SFX.click(); hideAll(); startLevel(G.idx); };
  $('#btnMap').textContent = G.custom ? G.custom.backLabel : 'Map';
  $('#btnMap').onclick = () => { SFX.click(); if (G.custom) { stopLevel(); G.custom.back(); } else openMap(walkFrom); };
  show('end');
  if (win) {
    const total = Math.round(sim.total), t0 = performance.now();
    (function count(now) { const k = Math.min(1, (now - t0) / 1100); $('#endScore').textContent = fmtN(total * (1 - Math.pow(1 - k, 3))); if (k < 1) requestAnimationFrame(count); })(t0);
    for (let i = 0; i < stars; i++) setTimeout(() => { $$('#endStars .st')[i].classList.add('on', 'pop'); SFX.star(i); }, 500 + i * 450);
  }
}

/* ---------------- input ---------------- */
const ptr = { id: null, x: 0, y: 0, sx: 0, sy: 0, moved: false, mode: null };
const s2wx = sx => (sx - W / 2) / cam.z + cam.x, s2wy = sy => (H * 0.5 - sy) / cam.z + cam.y;
cvs.addEventListener('pointerdown', e => {
  if (G.mode !== 'play' || G.paused || G.ended) return;
  auInit(); e.preventDefault(); try { cvs.setPointerCapture(e.pointerId); } catch (err) { /* ok */ }
  const r = cvs.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top, sim = G.sim;
  ptr.id = e.pointerId; ptr.sx = ptr.x = x; ptr.sy = ptr.y = y; ptr.moved = false; ptr.mode = null;
  if (sim.state === 'aim' && sim.queue.length && G.introT <= 0.4) {
    const ax = w2x(G.anchor.x), ay = w2y(G.anchor.y);
    if (Math.hypot(x - ax, y - ay) < Math.max(70, cam.z * 2.6)) { ptr.mode = 'aim'; G.aiming = true; movePull(x, y); return; }
  }
  ptr.mode = 'pan';
});
function movePull(x, y) {
  const wx = s2wx(x), wy = s2wy(y), an = G.anchor;
  const amp = Math.max(1, 110 / (MAX_PULL * cam.z));   // full pull needs ~110px of finger travel at most
  let dx = (wx - an.x) * amp, dy = (wy - an.y) * amp; const len = Math.hypot(dx, dy);
  if (len > MAX_PULL) { dx *= MAX_PULL / len; dy *= MAX_PULL / len; }
  let px = an.x + dx, py = an.y + dy;
  px = Math.min(px, an.x - 0.12); py = Math.max(py, 0.55);
  G.pull.x = px; G.pull.y = py;
  const pl = Math.hypot(px - an.x, py - an.y);
  if (pl - G.lastStretch > 0.25 || G.lastStretch - pl > 0.25) { G.lastStretch = pl; SFX.stretch(pl / MAX_PULL); }
}
cvs.addEventListener('pointermove', e => {
  if (e.pointerId !== ptr.id) return;
  const r = cvs.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top, dx = x - ptr.x, dy = y - ptr.y;
  if (Math.hypot(x - ptr.sx, y - ptr.sy) > 8) ptr.moved = true;
  ptr.x = x; ptr.y = y;
  if (ptr.mode === 'aim') movePull(x, y);
  else if (ptr.mode === 'pan' && ptr.moved) { G.free = true; G.introT = 0; camT.x -= dx / cam.z; camT.y += dy / cam.z; camT.y = Math.max(groundCamY(cam.z) - 2, camT.y); clampCam(camT, G.level); cam.x = camT.x; cam.y = camT.y; }
});
function endPtr(e, cancel) {
  if (e.pointerId !== ptr.id) return; ptr.id = null;
  if (ptr.mode === 'aim') {
    G.aiming = false; const an = G.anchor, pl = Math.hypot(G.pull.x - an.x, G.pull.y - an.y);
    if (!cancel && pl > 0.4) {
      const vx = (an.x - G.pull.x) * LAUNCH_K, vy = (an.y - G.pull.y) * LAUNCH_K;
      G.snapFrom = { x: G.pull.x, y: G.pull.y }; G.snap = 0.12; G.free = false;
      G.sim.launch(G.pull.x, G.pull.y, vx, vy); G.hintDone = true; showHint('');
    } else { G.snapFrom = { x: G.pull.x, y: G.pull.y }; G.snap = 0.12; }
  } else if (ptr.mode === 'pan' && !ptr.moved && !cancel) {
    if (G.sim.state === 'flying') { if (!G.sim.tap()) { /* nothing to trigger */ } }
  }
  ptr.mode = null;
}
cvs.addEventListener('pointerup', e => endPtr(e, false));
cvs.addEventListener('pointercancel', e => endPtr(e, true));
cvs.addEventListener('wheel', e => { if (G.mode !== 'play') return; e.preventDefault(); G.zoomMode = e.deltaY > 0 ? 1 : 0; }, { passive: false });
addEventListener('keydown', e => {
  if (G.mode !== 'play') return;
  if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); if (!G.paused && G.sim.state === 'flying') G.sim.tap(); }
  else if (e.key === 'Escape' || e.key === 'p') { G.paused ? resumeGame() : pauseGame(); }
  else if (e.key === 'r') { hideAll(); startLevel(G.idx); }
});
addEventListener('resize', onResize);
addEventListener('blur', () => { pauseGame(); });
document.addEventListener('visibilitychange', () => { if (document.hidden) pauseGame(); });

/* ---------------- projectile icons, listed like an array: [ icon, icon, icon ] ---------------- */
function makeIcon(type, px) {
  const cv = document.createElement('canvas'), d = Math.min(window.devicePixelRatio || 1, 2), R = CUBES[type].h * 1.04;
  cv.width = cv.height = Math.round(px * d); cv.style.width = cv.style.height = px + 'px';
  const c = cv.getContext('2d'); c.scale(d, d);
  const z = 0.26 * px / R, keep = cam.z;                    // accessories reach about 2.3 radii above the body
  cam.z = z; c.translate(px / 2, px * 0.69); c.scale(z, -z); drawCubeShape(c, type, CUBES[type].h, 0, { look: { x: 0.55, y: 0.1 } }); cam.z = keep;
  return cv;
}
function buildRoster(box, types, px, interactive) {
  box.textContent = '';
  const mk = (cls, txt) => { const s = document.createElement('span'); s.className = cls; s.textContent = txt; return s; };
  box.appendChild(mk('br', '['));
  types.forEach((t, i) => {
    const cv = makeIcon(t, px); cv.dataset.type = t; cv.title = CUBES[t].name;
    cv.setAttribute('aria-label', interactive ? `${CUBES[t].name}: ${CUBES[t].tip}` : CUBES[t].name);
    if (interactive) { cv.tabIndex = 0; cv.setAttribute('role', 'button'); }
    box.appendChild(cv);
    if (i < types.length - 1) box.appendChild(mk('cm', ','));
  });
  box.appendChild(mk('br', ']'));
}
function initRoster() {
  const types = Object.keys(CUBES), cap = $('#rosterCap'), def = `ammo.size() = ${types.length}  ·  tap one to meet it`;
  buildRoster($('#roster'), types, window.innerWidth < 520 ? 60 : 96, true); cap.textContent = def;
  const say = t => { cap.textContent = `${CUBES[t].name}: ${CUBES[t].tip}`; };
  for (const cv of $$('#roster canvas')) {
    const t = cv.dataset.type;
    cv.addEventListener('mouseenter', () => say(t)); cv.addEventListener('focus', () => say(t));
    cv.addEventListener('mouseleave', () => { cap.textContent = def; });
    cv.addEventListener('click', () => { say(t); auInit(); SFX.pop(); cv.classList.remove('pulse'); void cv.offsetWidth; cv.classList.add('pulse'); });
    cv.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); cv.click(); } });
  }
}

/* ---------------- title + boot ---------------- */
$('#btnPlay').onclick = () => { auInit(); SFX.click(); openMap(); };
$('#btnReset').onclick = () => { if (confirm('Erase all progress?')) { SAVE.stars = {}; SAVE.best = {}; SAVE.tips = {}; SAVE.last = 0; saveGame(); SFX.click(); } };
for (const b of $$('.sndbtn')) b.onclick = $('#btnSnd').onclick;
let lastT = 0;
function frame(now) {
  const dt = (now - lastT) / 1000; lastT = now;
  update(dt > 0 && dt < 1 ? dt : 0.016); render();
  requestAnimationFrame(frame);
}
function boot() {
  loadGame(); AU.on = SAVE.sound; syncSound(); resize(); initRoster(); show('title');
  $('#titleStars').textContent = totalStars() ? `★ ${totalStars()}` : '';
  requestAnimationFrame(t => { lastT = t; requestAnimationFrame(frame); });
}

// what js/editor.js (and debugging from the console) gets to use
StackSmash.ui = {
  G, cam, camT, cvs, cx, W: () => W, H: () => H, w2x, w2y, THEMES, INK, rng, bgState: () => bg,
  buildBg, drawBackground, drawGround, drawStatic, drawBlock, drawBug, drawSlingBack, drawSlingFront, drawBands, drawCubeShape,
  makeIcon, buildRoster, groundCamY, clampCam, rrect, starRow, fmt: fmtN, show, hideAll, SCREENS,
  startLevel, stopLevel, play, showIntro, openMap, SAVE, saveGame, SFX, auInit,
};
window.__SS = Object.assign({ LEVELS, Sim, update, render, openIntro, parts, handleEvent, boot, buildMap, MAP, CUBES, resize }, StackSmash.ui);
boot();
})();
