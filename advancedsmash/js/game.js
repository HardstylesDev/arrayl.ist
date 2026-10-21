/* advanced.smash game: audio, the 3D diorama renderer, camera, input, settings, screens and the world map.
   Forked from stack.smash. Needs js/core.js and the level files in js/levels/ to be loaded first. */
(function(){
"use strict";
const { GRAVITY, DT, clamp, CUBES, LAUNCH_K, MAX_PULL, Sim, WORLDS, LEVELS } = StackSmash;
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
const pick = a => a[(Math.random() * a.length) | 0];
// Every game on arrayl.ist shares one browser storage (same domain), so each game owns ONE key named arrayl.ist:<game>:...
// The first time advanced.smash runs it copies your stars from stack.smash (read only: the original's save is never changed).
const SAVE_KEY = 'arrayl.ist:advancedsmash:save:v1';
const IMPORT_KEYS = ['arrayl.ist:stacksmash:save:v1', 'stacksmash:v1'];
const COARSE = typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches;
let SAVE = { stars: {}, best: {}, tips: {}, sound: true, last: 0, prefs: {} };
const PREF0 = { vol: 0.8, shake: true, motion: 'full', contrast: false, anywhere: COARSE, guide: 'normal', haptics: true, ghost: true };
function loadGame() {
  try {
    let raw = localStorage.getItem(SAVE_KEY), imported = false;
    if (raw === null) for (const k of IMPORT_KEYS) { const v = localStorage.getItem(k); if (v !== null) { raw = v; imported = true; break; } }
    const o = JSON.parse(raw || 'null');
    if (o && typeof o === 'object') {
      for (const k of ['stars', 'best', 'tips']) if (o[k] && typeof o[k] === 'object') SAVE[k] = o[k];
      SAVE.sound = o.sound !== false; SAVE.last = Number.isFinite(o.last) ? o.last : 0;
      if (o.prefs && typeof o.prefs === 'object') SAVE.prefs = o.prefs;
    }
    if (imported) saveGame();
  } catch (e) { /* private mode or corrupt: start fresh */ }
  SAVE.prefs = Object.assign({}, PREF0, SAVE.prefs);
}
function saveGame() { try { localStorage.setItem(SAVE_KEY, JSON.stringify(SAVE)); } catch (e) { /* storage unavailable */ } }
const PR = () => SAVE.prefs;
const calm = () => PR().motion === 'reduced';
const starsOf = i => SAVE.stars[i + 1] || 0;
const unlocked = i => i === 0 || starsOf(i - 1) > 0;
const totalStars = () => LEVELS.reduce((a, l, i) => a + starsOf(i), 0);
// a short buzz on phones that can, when the player wants it
const buzz = ms => { if (PR().haptics && navigator.vibrate && !(navigator.userActivation && !navigator.userActivation.hasBeenActive)) try { navigator.vibrate(ms); } catch (e) { /* not allowed */ } };
// screen reader announcements
let srT = 0; function say(text) { const el = $('#sr'); if (!el) return; el.textContent = ''; clearTimeout(srT); srT = setTimeout(() => { el.textContent = text; }, 40); }

/* =====================================================================
   AUDIO: tiny synth, no files
   ===================================================================== */
const AU = { ctx: null, on: true, master: null, nbuf: null };
function auInit() {
  if (AU.ctx === false) return;
  if (AU.ctx) { if (AU.ctx.state === 'suspended') AU.ctx.resume(); return; }
  try {
    AU.ctx = new (window.AudioContext || window.webkitAudioContext)();
    AU.master = AU.ctx.createGain(); AU.master.gain.value = 0.7 * PR().vol; AU.master.connect(AU.ctx.destination);
    const n = AU.ctx.sampleRate, b = AU.ctx.createBuffer(1, n, AU.ctx.sampleRate), d = b.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
    AU.nbuf = b;
  } catch (e) { AU.ctx = false; }
}
function setVolume() { if (AU.master) AU.master.gain.value = 0.7 * PR().vol; }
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
  swap() { tone(500, 0.06, 'triangle', 0.05, 1.4); tone(750, 0.07, 'triangle', 0.05, 1.3, 0.05); },
  combo(n) { tone(600 + n * 60, 0.12, 'triangle', 0.06, 1.2); tone(900 + n * 80, 0.14, 'triangle', 0.05, 1.2, 0.06); },
  fire() { noise(0.7, 0.3, 2200, 0, 2); tone(160, 0.5, 'sawtooth', 0.06, 2.2); for (let i = 0; i < 5; i++) noise(0.05, 0.08, 5000, 0.1 + i * 0.09); },
  crackle() { noise(0.04, 0.05, 4500); },
  ice() { for (let i = 0; i < 6; i++) tone(1900 + i * 380 + Math.random() * 200, 0.22, 'sine', 0.045, 0.7, i * 0.03); noise(0.3, 0.1, 8000); },
  hole() { tone(220, 1.8, 'sine', 0.1, 0.18); tone(110, 1.8, 'sawtooth', 0.04, 0.3); noise(1.2, 0.12, 400, 0, 3); },
  implode() { tone(60, 0.4, 'sine', 0.14, 3); noise(0.3, 0.2, 1200); },
};

/* =====================================================================
   RENDER: a little diorama seen from the front and a bit above.
   The physics happens in one plane (depth 0). Everything is drawn with depth: blocks are prisms 1 m deep, the ground is a
   stage that recedes to the hills, and round things (bugs, commits) sit in the middle of the lane. P3(x, y, d) is a point
   d metres behind the front plane. Blocks draw in two passes (all side faces first, then all front faces) so nothing pokes through.
   ===================================================================== */
const INK = '#2a1450';
const THEMES = {
  meadow: { sky: ['#6fd0ff', '#dff6ff'], hills: ['#9be07f', '#6fcf5c'], far: '#b9e6ff', dirt: ['#8a5a32', '#6e4524'], grass: '#5cc84c', top: ['#7fd862', '#5cc84c'], cloud: '#ffffff', sun: '#fff3a0', stars: 0, kind: 'dirt', amb: 'leaves' },
  sky:    { sky: ['#8e9bff', '#ffd9f7'], hills: ['#d9cbff', '#b9a8ff'], far: '#efe2ff', dirt: ['#a99ae0', '#8b7bd0'], grass: '#ffffff', top: ['#ffffff', '#e8e0ff'], cloud: '#ffffff', sun: '#fff0b0', stars: 0, kind: 'dirt', amb: 'sparkle' },
  canyon: { sky: ['#ff8f5a', '#ffe3a6'], hills: ['#e0804f', '#c1633c'], far: '#ffc28a', dirt: ['#a8512f', '#7f3a22'], grass: '#f0b062', top: ['#f6c27a', '#e0a058'], cloud: '#ffe9c8', sun: '#fff2c0', stars: 0, kind: 'rock', amb: 'dust' },
  night:  { sky: ['#12072f', '#3c1d82'], hills: ['#2d1b70', '#41279a'], far: '#251460', dirt: ['#1d1245', '#2a1a5e'], grass: '#2ff0c0', top: ['#2a1d66', '#22185a'], cloud: '#6a52c8', sun: '#e9f1ff', stars: 1, kind: 'neon', amb: 'fireflies' },
  ice:    { sky: ['#8fd3ff', '#effaff'], hills: ['#e4f4ff', '#bfe0f5'], far: '#d6efff', dirt: ['#7aa6c8', '#57809f'], grass: '#ffffff', top: ['#f4fbff', '#dceefa'], cloud: '#ffffff', sun: '#fffbe0', stars: 0, kind: 'dirt', float: 'dirt', amb: 'snow' },
  lava:   { sky: ['#3a0f24', '#ff7a45'], hills: ['#5c1d3c', '#401530'], far: '#7a2a3a', dirt: ['#86473a', '#3a1a1e'], grass: '#ff8a3d', top: ['#6a2e2e', '#552222'], cloud: '#9a5a66', sun: '#ffd23f', stars: 0, kind: 'dirt', float: 'dirt', amb: 'embers' },
  beach:  { sky: ['#5fc8ff', '#e6fbff'], hills: ['#ffe3a8', '#f5cf86'], far: '#bfefff', dirt: ['#e8c27a', '#c99a50'], grass: '#fff1c8', top: ['#ffeec4', '#f3d595'], cloud: '#ffffff', sun: '#fff3a0', stars: 0, kind: 'sand', float: 'sand', amb: 'gulls', sea: true },
  factory:{ sky: ['#7d8aa8', '#d6dbe6'], hills: ['#8a92a6', '#6a7286'], far: '#a9b1c4', dirt: ['#5a5f70', '#3a3e4c'], grass: '#ffd23f', top: ['#a3aabd', '#868da2'], cloud: '#c9ced8', sun: '#ffe9b0', stars: 0, kind: 'metal', float: 'metal', amb: 'steam', smog: true },
  forest: { sky: ['#ffb87a', '#ffe9c4'], hills: ['#c9772f', '#9a5a2a'], far: '#e6a96a', dirt: ['#7a4a2a', '#55301a'], grass: '#e8a33a', top: ['#d9a548', '#c08a36'], cloud: '#fff1dc', sun: '#fff0b0', stars: 0, kind: 'dirt', amb: 'autumn' },
  space:  { sky: ['#05030f', '#1c0f3a'], hills: ['#3a3358', '#2a2444'], far: '#4a3f7a', dirt: ['#5a5478', '#3a3458'], grass: '#c9c4e8', top: ['#9a94b8', '#7a7498'], cloud: null, sun: '#ff9a5a', stars: 1, kind: 'moon', float: 'moon', amb: 'meteors', planet: true },
};
const cvs = $('#game'), cx = cvs.getContext('2d');
let W = 800, H = 450, DPR = 1;
const cam = { x: 15, y: 6, z: 40 }, camT = { x: 15, y: 6, z: 40 };
const view = { shake: 0, mode: 'aim', flash: 0, flashCol: '#fff' };
const w2x = x => (x - cam.x) * cam.z + W / 2, w2y = y => H * 0.5 - (y - cam.y) * cam.z;
// depth: how far the screen moves per metre of depth, as a share of the zoom (up and to the right)
const DX = 0.26, DY = 0.5, BD = 1.0, LANE = 0.5, GD = 4.6, GF = -0.35;
const P3 = (x, y, d) => ({ x: w2x(x) + DX * d * cam.z, y: w2y(y) - DY * d * cam.z });
const rng = seed => () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
function shadeHex(hex, k) { if (hex[0] !== '#') return hex; const n = parseInt(hex.slice(1), 16); const f = v => Math.round(k < 0 ? v * (1 + k) : v + (255 - v) * k); return `rgb(${f(n >> 16)},${f((n >> 8) & 255)},${f(n & 255)})`; }
function resize() {
  DPR = Math.min(window.devicePixelRatio || 1, 2); W = window.innerWidth; H = window.innerHeight;
  cvs.width = Math.round(W * DPR); cvs.height = Math.round(H * DPR); cx.setTransform(DPR, 0, 0, DPR, 0, 0);
}
function baseZoom() { return clamp(Math.min(H / 15.5, W / 25), 15, 78); }
function groundCamY(z) { return (0.3 * H) / z; }            // cam.y that puts the ground line at 80% of the screen height
function clampCam(c, level) {
  const half = W / 2 / c.z, w = level.width || 50;
  const lo = Math.min(half - 4, w / 2), hi = Math.max(w - half + 6, w / 2);
  c.x = clamp(c.x, lo, hi);
}
function rrect(c, x, y, w, h, r) {
  r = Math.min(r, w / 2, h / 2); c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath();
}
const lineW = () => Math.max(1.4, cam.z * (PR().contrast ? 0.085 : 0.06));
function inkStroke(c, w) { c.lineWidth = w; c.strokeStyle = INK; c.lineJoin = 'round'; c.lineCap = 'round'; c.stroke(); }
function fillStroke(c, fill, lw) { c.fillStyle = fill; c.fill(); inkStroke(c, lw); }
// the side faces of a prism whose front outline is `pts` (screen points) and which reaches `depth` metres back.
// Only faces that turn towards the camera are drawn; faces looking up are lit, faces looking right are in shade.
function prismSides(c, pts, depth, light, dark, lw) {
  const ox = DX * depth * cam.z, oy = -DY * depth * cam.z, n = pts.length;
  let mx = 0, my = 0; for (const p of pts) { mx += p.x; my += p.y; } mx /= n; my /= n;
  for (let i = 0; i < n; i++) {
    const a = pts[i], b = pts[(i + 1) % n]; let nx = b.y - a.y, ny = a.x - b.x;
    if (nx * ((a.x + b.x) / 2 - mx) + ny * ((a.y + b.y) / 2 - my) < 0) { nx = -nx; ny = -ny; }
    if (nx * ox + ny * oy <= 0.01) continue;
    const L = Math.hypot(nx, ny) || 1, up = -ny / L;
    c.beginPath(); c.moveTo(a.x, a.y); c.lineTo(b.x, b.y); c.lineTo(b.x + ox, b.y + oy); c.lineTo(a.x + ox, a.y + oy); c.closePath();
    c.fillStyle = up > 0.35 ? light : dark; c.fill(); inkStroke(c, lw);
  }
}

/* ---------------- particles ---------------- */
const parts = [];
const cap = () => calm() ? 350 : 900;
const addP = p => { if (parts.length < cap()) { if (p.d === undefined) p.d = LANE; parts.push(p); } };
const many = n => calm() ? Math.ceil(n / 2) : n;
function puff(x, y, n, color, spd, size, life) { for (let i = 0; i < many(n); i++) { const a = Math.random() * 6.28, s = Math.random() * spd; addP({ k: 'puff', x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s + 0.3, r: size * (0.6 + Math.random() * 0.7), life: life * (0.6 + Math.random() * 0.6), t: 0, c: color, d: LANE + (Math.random() - 0.5) * 0.8 }); } }
function smoke(x, y, n, size) { for (let i = 0; i < many(n); i++) addP({ k: 'smoke', x: x + (Math.random() - 0.5) * size, y: y + Math.random() * size * 0.5, vx: (Math.random() - 0.5) * 1.2, vy: 1 + Math.random() * 1.8, r: size * (0.4 + Math.random() * 0.4), life: 1.4 + Math.random(), t: 0, d: LANE + Math.random() * 0.6 }); }
function fire(x, y, n, size) { for (let i = 0; i < many(n); i++) { const a = Math.random() * 6.28, s = Math.random() * size * 3; addP({ k: 'fire', x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s + 1, r: size * (0.5 + Math.random() * 0.6), life: 0.35 + Math.random() * 0.35, t: 0 }); } }
// material debris: little 3D chunks for wood and stone, splinters for wood, glinting shards for glass
function debris(x, y, n, mat, spd, size, up) {
  const cols = MAT_PART[mat] || MAT_PART.wood;
  for (let i = 0; i < many(n); i++) {
    const a = Math.random() * 6.28, s = spd * (0.3 + Math.random() * 0.9), k = mat === 'glass' ? 'shard' : mat === 'wood' && i % 3 === 0 ? 'splinter' : 'chunk';
    addP({ k, x: x + (Math.random() - .5) * 0.4, y: y + (Math.random() - .5) * 0.4, vx: Math.cos(a) * s, vy: Math.abs(Math.sin(a)) * s * 0.8 + (up || 2), a: Math.random() * 6.28, va: (Math.random() - .5) * 14, r: size * (0.5 + Math.random()), life: 1.3 + Math.random() * 1.2, t: 0, c: pick(cols), d: Math.random() * BD });
  }
}
function chunks(x, y, n, colors, spd, size, up) { for (let i = 0; i < many(n); i++) { const a = Math.random() * 6.28, s = spd * (0.3 + Math.random() * 0.9); addP({ k: 'chunk', x: x + (Math.random() - .5) * 0.4, y: y + (Math.random() - .5) * 0.4, vx: Math.cos(a) * s, vy: Math.abs(Math.sin(a)) * s * 0.8 + (up || 2), a: Math.random() * 6.28, va: (Math.random() - .5) * 14, r: size * (0.5 + Math.random()), life: 1.2 + Math.random() * 1.2, t: 0, c: pick(colors) }); } }
function sparks(x, y, n, color) { for (let i = 0; i < many(n); i++) { const a = Math.random() * 6.28, s = 2 + Math.random() * 7; addP({ k: 'star', x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, a: Math.random() * 3, va: 6, r: 0.1 + Math.random() * 0.16, life: 0.4 + Math.random() * 0.4, t: 0, c: color || '#ffe36b' }); } }
function ringFx(x, y, R, color) { addP({ k: 'ring', x, y, r: R, life: 0.5, t: 0, c: color }); }
function groundRing(x, R, color) { addP({ k: 'gring', x, y: 0, r: R, life: 0.7, t: 0, c: color }); }
function popText(x, y, text, color, size) { addP({ k: 'text', x, y, vx: 0, vy: 2.2, text, c: color || '#fff', r: size || 0.55, life: 1.1, t: 0 }); }
function ghostFx(x, y, r, king) { addP({ k: 'ghost', x, y, vx: 0, vy: 1.6, r, king, life: 1.6, t: 0, ph: Math.random() * 6 }); }
function confettiFx(x, y, n) { for (let i = 0; i < many(n); i++) { const a = -1.57 + (Math.random() - .5) * 2.2, s = 6 + Math.random() * 12; addP({ k: 'chunk', x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, a: Math.random() * 6, va: (Math.random() - .5) * 18, r: 0.1 + Math.random() * 0.12, life: 2 + Math.random() * 1.5, t: 0, c: pick(['#ff5fa2', '#ffd23f', '#2ee6a6', '#3ec1ff', '#a06bff', '#ff8a3d']), conf: true, d: Math.random() * 2 }); } }
function updateParts(dt) {
  for (let i = parts.length - 1; i >= 0; i--) {
    const p = parts[i]; p.t += dt;
    if (p.t >= p.life) { parts[i] = parts[parts.length - 1]; parts.pop(); continue; }
    if (p.k === 'chunk' || p.k === 'shard' || p.k === 'splinter') {
      p.vy -= (p.conf ? 9 : 16) * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.a += p.va * dt;
      if (p.y < 0.05 && !p.conf) { p.y = 0.05; p.vy *= -0.35; p.vx *= 0.7; p.va *= 0.6; }
      if (p.conf) p.vx *= 0.99;
    } else if (p.k === 'puff') { p.x += p.vx * dt; p.y += p.vy * dt; p.vx *= 0.94; p.vy = p.vy * 0.94 + 0.2 * dt; }
    else if (p.k === 'smoke') { p.x += p.vx * dt; p.y += p.vy * dt; p.vx *= 0.97; p.vy *= 0.985; }
    else if (p.k === 'fire') { p.x += p.vx * dt; p.y += p.vy * dt; p.vx *= 0.9; p.vy = p.vy * 0.9 + 3 * dt; }
    else if (p.k === 'star') { p.x += p.vx * dt; p.y += p.vy * dt; p.vy -= 12 * dt; p.a += p.va * dt; }
    else if (p.k === 'text' || p.k === 'ghost') { p.y += p.vy * dt; p.vy *= p.k === 'ghost' ? 0.995 : 0.96; }
  }
}
function drawParts(c) {
  const z = cam.z;
  for (const p of parts) {
    const t = p.t / p.life, q = P3(p.x, p.y, p.d), x = q.x, y = q.y;
    if (p.k === 'chunk') {
      c.save(); c.translate(x, y); c.rotate(-p.a); c.globalAlpha = t > 0.7 ? 1 - (t - 0.7) / 0.3 : 1;
      const s = p.r * z;
      if (!p.conf) { c.beginPath(); c.rect(-s, -s * 0.6 - s * 0.35, s * 2, s * 0.35); c.fillStyle = shadeHex(p.c, 0.3); c.fill(); }
      c.beginPath(); c.rect(-s, -s * 0.6, s * 2, s * 1.2); c.fillStyle = p.c; c.fill(); if (!p.conf) inkStroke(c, Math.max(1, z * 0.035)); c.restore();
    } else if (p.k === 'splinter') {
      c.save(); c.translate(x, y); c.rotate(-p.a); c.globalAlpha = t > 0.7 ? 1 - (t - 0.7) / 0.3 : 1; const s = p.r * z;
      c.beginPath(); c.moveTo(-s * 1.6, 0); c.lineTo(s * 1.6, -s * 0.18); c.lineTo(s * 1.2, s * 0.25); c.closePath(); c.fillStyle = p.c; c.fill(); inkStroke(c, Math.max(1, z * 0.03)); c.restore();
    } else if (p.k === 'shard') {
      c.save(); c.translate(x, y); c.rotate(-p.a); c.globalAlpha = t > 0.7 ? 1 - (t - 0.7) / 0.3 : 1; const s = p.r * z;
      c.beginPath(); c.moveTo(0, -s); c.lineTo(s * 0.8, s * 0.6); c.lineTo(-s * 0.6, s * 0.4); c.closePath(); c.fillStyle = 'rgba(190,240,255,0.8)'; c.fill(); c.lineWidth = Math.max(1, z * 0.025); c.strokeStyle = '#6cc3df'; c.stroke();
      if (Math.sin(p.t * 30 + p.a * 5) > 0.6) { c.fillStyle = '#fff'; c.fillRect(-s * 0.15, -s * 0.5, s * 0.3, s * 0.3); }
      c.restore();
    } else if (p.k === 'puff') {
      c.globalAlpha = (1 - t) * 0.75; c.beginPath(); c.arc(x, y, p.r * z * (0.6 + t * 1.2), 0, 6.3); c.fillStyle = p.c; c.fill(); c.globalAlpha = 1;
    } else if (p.k === 'smoke') {
      c.globalAlpha = (1 - t) * 0.55; c.beginPath(); c.arc(x, y, p.r * z * (0.7 + t * 1.6), 0, 6.3); c.fillStyle = t < 0.2 ? '#5a4a5a' : '#3a2e44'; c.fill(); c.globalAlpha = 1;
    } else if (p.k === 'fire') {
      const r = p.r * z * (1 - t * 0.6), g = c.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, 'rgba(255,250,200,0.95)'); g.addColorStop(0.4, 'rgba(255,190,60,0.85)'); g.addColorStop(1, 'rgba(255,90,40,0)');
      c.globalAlpha = 1 - t * 0.7; c.fillStyle = g; c.beginPath(); c.arc(x, y, r, 0, 6.3); c.fill(); c.globalAlpha = 1;
    } else if (p.k === 'star') {
      c.save(); c.translate(x, y); c.rotate(p.a); c.globalAlpha = 1 - t * t; const s = p.r * z; c.beginPath();
      for (let i = 0; i < 8; i++) { const r = i % 2 ? s * 0.4 : s; c.lineTo(Math.cos(i * 0.785) * r, Math.sin(i * 0.785) * r); } c.closePath(); c.fillStyle = p.c; c.fill(); c.restore();
    } else if (p.k === 'ring') {
      c.globalAlpha = 1 - t; c.beginPath(); c.arc(x, y, p.r * z * (1 - Math.pow(1 - t, 3)), 0, 6.3); c.lineWidth = Math.max(2, z * 0.25 * (1 - t)); c.strokeStyle = p.c; c.stroke(); c.globalAlpha = 1;
    } else if (p.k === 'gring') {
      const g0 = P3(p.x, 0, LANE), R = p.r * z * (1 - Math.pow(1 - t, 3)); c.globalAlpha = (1 - t) * 0.9; c.beginPath(); c.ellipse(g0.x, g0.y, R, R * 0.28, 0, 0, 6.3); c.lineWidth = Math.max(2, z * 0.2 * (1 - t)); c.strokeStyle = p.c; c.stroke(); c.globalAlpha = 1;
    } else if (p.k === 'ghost') {
      const s = p.r * z * (1 + t * 0.3), sw = Math.sin(p.t * 5 + p.ph) * s * 0.4; c.save(); c.translate(x + sw, y); c.globalAlpha = (1 - t) * 0.75;
      c.beginPath(); c.arc(0, 0, s, Math.PI, 0); c.lineTo(s, s * 0.9); for (let i = 0; i < 4; i++) c.quadraticCurveTo(s - (i + 0.5) * s / 2, s * (i % 2 ? 0.9 : 1.3), s - (i + 1) * s / 2, s * 0.9); c.closePath(); c.fillStyle = '#ffffff'; c.fill(); c.lineWidth = Math.max(1.5, z * 0.04); c.strokeStyle = 'rgba(42,20,80,0.6)'; c.stroke();
      c.fillStyle = INK; c.beginPath(); c.arc(-s * 0.32, -s * 0.1, s * 0.12, 0, 6.3); c.arc(s * 0.32, -s * 0.1, s * 0.12, 0, 6.3); c.fill();
      c.beginPath(); c.ellipse(0, -s * 1.25, s * 0.55, s * 0.16, 0, 0, 6.3); c.lineWidth = Math.max(1.5, z * 0.05); c.strokeStyle = p.king ? '#ffd23f' : '#fff3a0'; c.stroke(); c.restore();
    } else if (p.k === 'text') {
      const s = p.r * z * (t < 0.12 ? 0.6 + t / 0.12 * 0.5 : 1.1 - Math.min(0.1, (t - 0.12))); c.globalAlpha = t > 0.7 ? 1 - (t - 0.7) / 0.3 : 1;
      c.font = `400 ${s}px "Lilita One","Fredoka",sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineJoin = 'round'; c.lineWidth = Math.max(3, s * 0.25); c.strokeStyle = INK; c.strokeText(p.text, x, y); c.fillStyle = p.c; c.fillText(p.text, x, y); c.globalAlpha = 1;
    }
  }
}
// weather for each world, drawn as a pure function of time (nothing to keep track of)
function drawAmbient(c, th, t) {
  if (calm()) return;
  const kind = th.amb, n = kind === 'snow' ? 60 : kind === 'fireflies' ? 16 : kind === 'embers' ? 40 : 22;
  c.save();
  for (let i = 0; i < n; i++) {
    const h1 = ((i * 0.6180339887) % 1), h2 = ((i * 0.7548776662) % 1), h3 = ((i * 0.5698402910) % 1);
    let x, y;
    if (kind === 'snow') { x = ((h1 * (W + 80) + t * (12 + h3 * 18) + Math.sin(t + i) * 20) % (W + 80) + W + 80) % (W + 80) - 40; y = ((h2 * (H + 40) + t * (30 + h3 * 40)) % (H + 40)) - 20; c.globalAlpha = 0.85; c.fillStyle = '#fff'; c.beginPath(); c.arc(x, y, 1.5 + h3 * 2.5, 0, 6.3); c.fill(); }
    else if (kind === 'embers') { x = (h1 * W + Math.sin(t * 0.8 + i) * 30); y = H - ((h2 * (H + 40) + t * (40 + h3 * 60)) % (H + 40)); c.globalAlpha = 0.5 + 0.5 * Math.sin(t * 6 + i); c.fillStyle = i % 3 ? '#ff8a3d' : '#ffd23f'; c.fillRect(x, y, 2.5, 2.5); }
    else if (kind === 'fireflies') { x = h1 * W + Math.sin(t * 0.7 + i * 3) * 40; y = H * 0.25 + h2 * H * 0.6 + Math.cos(t * 0.9 + i) * 24; const a = 0.3 + 0.7 * Math.max(0, Math.sin(t * 2 + i * 1.7)); const gl = c.createRadialGradient(x, y, 0, x, y, 10); gl.addColorStop(0, `rgba(200,255,239,${a})`); gl.addColorStop(0.3, `rgba(120,255,200,${a * 0.5})`); gl.addColorStop(1, 'rgba(120,255,200,0)'); c.globalAlpha = 1; c.fillStyle = gl; c.fillRect(x - 10, y - 10, 20, 20); }
    else if (kind === 'dust') { x = ((h1 * (W + 100) + t * (25 + h3 * 30)) % (W + 100)) - 50; y = H * 0.35 + h2 * H * 0.5 + Math.sin(t + i) * 10; c.globalAlpha = 0.35; c.fillStyle = '#fff1d0'; c.beginPath(); c.arc(x, y, 1.5 + h3 * 2, 0, 6.3); c.fill(); }
    else if (kind === 'sparkle') { x = h1 * W; y = h2 * H * 0.7; const a = Math.max(0, Math.sin(t * 1.5 + i * 2.3)); c.globalAlpha = a; c.fillStyle = '#fff'; c.fillRect(x - 0.8, y - 4, 1.6, 8); c.fillRect(x - 4, y - 0.8, 8, 1.6); }
    else if (kind === 'gulls') { if (i > 5) continue; x = ((h1 * (W + 200) + t * (22 + h3 * 14)) % (W + 200)) - 100; y = H * (0.12 + h2 * 0.3) + Math.sin(t * 0.8 + i) * 10; const f = Math.sin(t * 6 + i * 2) * 4; c.globalAlpha = 0.85; c.strokeStyle = INK; c.lineWidth = 2.5; c.lineCap = 'round'; c.beginPath(); c.moveTo(x - 10, y - f); c.quadraticCurveTo(x - 5, y - 6, x, y); c.quadraticCurveTo(x + 5, y - 6, x + 10, y - f); c.stroke(); }
    else if (kind === 'steam') { if (i % 3 === 0) { x = h1 * W; y = H - ((h2 * H + t * (40 + h3 * 40)) % H); c.globalAlpha = 0.6 * Math.max(0, Math.sin(t * 5 + i)); c.fillStyle = '#ffcf4a'; c.fillRect(x, y, 2, 2); } else { const rise = (h2 * H * 0.35 + t * (12 + h3 * 8)) % (H * 0.35); x = h1 * W + Math.sin(t * 0.6 + i) * 30; y = H * 0.95 - rise; c.globalAlpha = 0.2 * (1 - rise / (H * 0.35)); c.fillStyle = '#ffffff'; c.beginPath(); c.arc(x, y, 5 + h3 * 8 + rise * 0.04, 0, 6.3); c.fill(); } }
    else if (kind === 'meteors') { if (i > 3) continue; const per = 5 + i * 2.3, ph = (t + i * 1.7) % per; if (ph > 0.9) continue; const k2 = ph / 0.9; x = h1 * W + k2 * 260; y = h2 * H * 0.4 + k2 * 120; c.globalAlpha = Math.sin(k2 * Math.PI); c.strokeStyle = '#fff'; c.lineWidth = 2; c.beginPath(); c.moveTo(x, y); c.lineTo(x - 60, y - 28); c.stroke(); }
    else { x = ((h1 * (W + 100) + t * (30 + h3 * 30)) % (W + 100)) - 50; y = ((h2 * (H * 0.8) + t * (14 + h3 * 10)) % (H * 0.8)) + Math.sin(t * 2 + i) * 14; c.save(); c.translate(x, y); c.rotate(t * 2 + i); c.scale(1, Math.sin(t * 3 + i)); c.globalAlpha = 0.8; c.fillStyle = (kind === 'autumn' ? ['#e8763a', '#d64a2a', '#f2b33d'] : ['#7bdc6b', '#ff8ac0', '#ffd23f'])[i % 3]; c.beginPath(); c.ellipse(0, 0, 5, 2.5, 0, 0, 6.3); c.fill(); c.restore(); }
  }
  c.restore();
}

/* ---------------- backgrounds ---------------- */
let bg = null;
function buildBg(level) {
  const r = rng((typeof level.id === 'number' ? level.id : 99) * 977 + 13), th = THEMES[level.theme] || THEMES.meadow;
  const clouds = [], stars = [], deco = [], far = [];
  for (let i = 0; i < 9; i++) clouds.push({ x: r() * 140, y: 7 + r() * 11, s: 1.4 + r() * 2.2, v: 0.15 + r() * 0.3 });
  if (th.stars) for (let i = 0; i < 90; i++) stars.push({ x: r(), y: r() * 0.75, s: 0.6 + r() * 1.6, p: r() * 6 });
  const w = level.width || 50;
  // things on the ground stage: their depth decides how far back they stand
  for (let x = -6; x < w + 24; x += 0.7 + r() * 1.6) deco.push({ x, d: 1.4 + r() * (GD - 1.6), k: r(), s: 0.6 + r() * 0.7, h: r() });
  for (let x = -10; x < w + 30; x += 3 + r() * 6) deco.push({ x, d: GF + 0.05 + r() * 0.2, k: r() * 0.5, s: 0.5 + r() * 0.5, h: r(), front: true });
  deco.sort((a, b) => b.d - a.d);
  for (let i = 0; i < 14; i++) far.push({ x: r() * 160 - 20, s: 0.7 + r() * 0.8, k: r() });
  bg = { clouds, stars, deco, far, th, t: 0 };
}
function hillsLayer(c, par, base, amp, freq, color, seed) {
  const off = cam.x * par * cam.z;
  c.beginPath(); c.moveTo(0, H);
  for (let sx = 0; sx <= W + 12; sx += 12) { const wx = (sx + off) / cam.z; const y = base - (Math.sin(wx * freq + seed) * 0.5 + Math.sin(wx * freq * 2.3 + seed * 2) * 0.28) * amp * cam.z; c.lineTo(sx, y); }
  c.lineTo(W + 12, H); c.closePath(); c.fillStyle = color; c.fill();
}
// far scenery per world: silhouettes sitting on the hills, with a little parallax
function farThing(c, th, kind, x, y, s, k) {
  c.save(); c.translate(x, y); c.scale(s, s); c.fillStyle = th.hills[1]; c.globalAlpha = 0.9;
  if (kind === 'meadow') { c.fillRect(-3, -26, 6, 26); c.beginPath(); c.arc(0, -34, 16, 0, 6.3); c.arc(-10, -28, 11, 0, 6.3); c.arc(10, -28, 11, 0, 6.3); c.fill(); }
  else if (kind === 'canyon') { c.beginPath(); c.moveTo(-40, 0); c.lineTo(-30, -60 - k * 30); c.lineTo(28, -60 - k * 30); c.lineTo(40, 0); c.fill(); }
  else if (kind === 'night') { c.fillRect(-14, -70 - k * 40, 28, 70 + k * 40); c.fillStyle = th.grass; c.globalAlpha = 0.6; for (let j = 0; j < 6; j++) c.fillRect(-8 + (j % 2) * 10, -60 - k * 40 + j * 10, 5, 3); }
  else if (kind === 'ice') { c.beginPath(); c.moveTo(-34, 0); c.lineTo(-6, -64 - k * 26); c.lineTo(8, -44); c.lineTo(30, 0); c.fill(); c.fillStyle = '#fff'; c.beginPath(); c.moveTo(-6, -64 - k * 26); c.lineTo(-14, -46); c.lineTo(2, -50); c.fill(); }
  else if (kind === 'lava') { c.beginPath(); c.moveTo(-50, 0); c.lineTo(-12, -54); c.lineTo(12, -54); c.lineTo(50, 0); c.fill(); c.fillStyle = '#ff8a3d'; c.globalAlpha = 0.5 + 0.3 * Math.sin(bg.t * 2 + k * 9); c.fillRect(-10, -56, 20, 5); }
  else if (kind === 'beach') {                     // a palm tree leaning in the wind
    c.fillStyle = '#b07a45'; c.globalAlpha = 1; c.beginPath(); c.moveTo(-3, 0); c.quadraticCurveTo(4 + k * 6, -30, 10 + k * 8, -58); c.lineTo(15 + k * 8, -56); c.quadraticCurveTo(8 + k * 6, -30, 4, 0); c.fill();
    c.fillStyle = '#3f9a5a'; const sw = Math.sin(bg.t * 1.5 + k * 9) * 0.08; c.save(); c.translate(12 + k * 8, -58); c.rotate(sw);
    for (let j = 0; j < 6; j++) { c.save(); c.rotate(-2.6 + j * 0.95); c.beginPath(); c.ellipse(16, 0, 18, 5, 0.25, 0, 6.3); c.fill(); c.restore(); }
    c.restore();
  }
  else if (kind === 'factory') {                   // a smokestack puffing away
    c.fillRect(-9, -70 - k * 30, 18, 70 + k * 30); c.fillStyle = '#c0503a'; c.fillRect(-9, -66 - k * 30, 18, 6); c.fillRect(-9, -50 - k * 30, 18, 6);
    for (let j = 0; j < 3; j++) { const ph = (bg.t * 0.25 + j / 3 + k) % 1; c.globalAlpha = 0.45 * (1 - ph); c.fillStyle = '#e6e8ee'; c.beginPath(); c.arc(ph * 26, -78 - k * 30 - ph * 60, 8 + ph * 16, 0, 6.3); c.fill(); }
  }
  else if (kind === 'forest') {                    // an autumn pine
    c.fillStyle = ['#c9572a', '#e8a33a', '#7a8a3a'][Math.floor(k * 3)]; c.globalAlpha = 0.95; for (let j = 0; j < 3; j++) { c.beginPath(); c.moveTo(-22 + j * 4, -10 - j * 18); c.lineTo(0, -42 - j * 18); c.lineTo(22 - j * 4, -10 - j * 18); c.closePath(); c.fill(); } c.fillStyle = '#5a3a2a'; c.fillRect(-3, -10, 6, 10);
  }
  else if (kind === 'space') {                     // a dome with a blinking antenna
    c.beginPath(); c.arc(0, 0, 22, Math.PI, 0); c.fill(); c.fillStyle = 'rgba(160,220,255,0.35)'; c.beginPath(); c.arc(0, 0, 16, Math.PI, 0); c.fill();
    c.fillStyle = th.hills[1]; c.fillRect(18, -46, 3, 46); c.fillStyle = Math.sin(bg.t * 4 + k * 9) > 0 ? '#ff5f6f' : '#5a2030'; c.beginPath(); c.arc(19.5, -48, 4, 0, 6.3); c.fill();
  }
  else { c.fillStyle = '#fff'; c.globalAlpha = 0.7; c.beginPath(); c.arc(0, -10, 18, 0, 6.3); c.arc(18, -6, 12, 0, 6.3); c.arc(-18, -6, 12, 0, 6.3); c.fill(); }
  c.restore();
}
function drawBackground(c, level) {
  const th = bg.th, g = c.createLinearGradient(0, 0, 0, H); g.addColorStop(0, th.sky[0]); g.addColorStop(1, th.sky[1]);
  c.fillStyle = g; c.fillRect(0, 0, W, H);
  if (th.stars) for (const s of bg.stars) { const a = 0.45 + 0.5 * Math.sin(bg.t * 1.5 + s.p); c.globalAlpha = a; c.fillStyle = '#fff'; c.fillRect(s.x * W, s.y * H, s.s, s.s); } c.globalAlpha = 1;
  // sun / moon, with a soft glow
  const sx = W * 0.82, sy = H * 0.2, sr = Math.min(W, H) * 0.075;
  const glow = c.createRadialGradient(sx, sy, sr * 0.8, sx, sy, sr * 3); glow.addColorStop(0, 'rgba(255,250,210,0.45)'); glow.addColorStop(1, 'rgba(255,250,210,0)'); c.fillStyle = glow; c.fillRect(sx - sr * 3, sy - sr * 3, sr * 6, sr * 6);
  c.beginPath(); c.arc(sx, sy, sr, 0, 6.3); c.fillStyle = th.sun; c.fill(); inkStroke(c, 3);
  if (th.planet) {
    // a ringed gas giant instead of a sun, and a little moon
    c.save(); c.beginPath(); c.arc(sx, sy, sr, 0, 6.3); c.clip(); c.fillStyle = '#ffb07a'; for (let k = -3; k <= 3; k++) { c.fillRect(sx - sr, sy + k * sr * 0.28 - sr * 0.06, sr * 2, sr * 0.12); } c.restore();
    c.beginPath(); c.ellipse(sx, sy, sr * 1.9, sr * 0.38, -0.35, 0, 6.3); c.lineWidth = Math.max(3, sr * 0.14); c.strokeStyle = 'rgba(255,220,170,0.8)'; c.stroke();
    c.beginPath(); c.arc(sx - sr * 2.6, sy + sr * 1.1, sr * 0.28, 0, 6.3); c.fillStyle = '#c9c4e8'; c.fill(); inkStroke(c, 2);
  } else if (th.stars) { const k = clamp(sy / H, 0, 1), m = (i) => { const a = parseInt(th.sky[0].substr(1 + i * 2, 2), 16), b = parseInt(th.sky[1].substr(1 + i * 2, 2), 16); return Math.round(a + (b - a) * k); }; c.beginPath(); c.arc(sx - sr * 0.42, sy - sr * 0.12, sr * 0.86, 0, 6.3); c.fillStyle = `rgb(${m(0)},${m(1)},${m(2)})`; c.fill(); }
  // clouds, shaded underneath
  if (th.cloud) for (const cl of bg.clouds) {
    const wx = ((cl.x + bg.t * cl.v - cam.x * 0.12) % 150 + 150) % 150 - 10, cz = Math.min(cam.z, 38), x = wx * cz * 0.9, y = H * 0.32 - (cl.y - 9) * cz * 0.55, s = cl.s * cz * 0.55;
    c.globalAlpha = th.stars ? 0.5 : 0.95;
    const blob = dy => { c.beginPath(); c.arc(x, y + dy, s, 0, 6.3); c.arc(x + s * 0.9, y + s * 0.15 + dy, s * 0.75, 0, 6.3); c.arc(x - s * 0.9, y + s * 0.2 + dy, s * 0.65, 0, 6.3); c.arc(x + s * 0.3, y - s * 0.4 + dy, s * 0.7, 0, 6.3); };
    blob(s * 0.18); c.fillStyle = shadeHex(th.cloud, -0.12); c.fill(); blob(0); c.fillStyle = th.cloud; c.fill(); c.globalAlpha = 1;
  }
  // the hills end where the ground stage begins
  const back = w2y(0) - DY * GD * cam.z;
  if (th.sea) {
    // the sea fills the horizon: bands of blue, rolling wave lines and the sun glinting off it
    const top = back - 2.2 * cam.z, sg = c.createLinearGradient(0, top, 0, back); sg.addColorStop(0, '#2fa6e6'); sg.addColorStop(1, '#7fd6ff');
    c.fillStyle = sg; c.fillRect(0, top, W, back - top + 2);
    c.strokeStyle = 'rgba(255,255,255,0.75)'; c.lineWidth = Math.max(1.5, cam.z * 0.05); c.lineCap = 'round';
    for (let k = 0; k < 5; k++) { const y = top + (k + 0.6) * (back - top) / 5.4, off = (bg.t * (8 + k * 4) + k * 37) % 60; for (let x = -60 + off; x < W + 60; x += 60 + k * 12) { c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x + 8 + k, y - 3 - k * 0.6, x + 16 + k * 2, y); c.stroke(); } }
    c.globalAlpha = 0.6; c.fillStyle = '#fffbe0'; for (let k = 0; k < 7; k++) { const gx = W * 0.82 + Math.sin(bg.t * 2 + k * 3) * 18 - 40 + k * 12; c.fillRect(gx, top + 6 + k * 5, 14 - k, 2.5); } c.globalAlpha = 1;
  } else {
    c.fillStyle = th.far; c.globalAlpha = 0.6; hillsLayer(c, 0.08, back - 2.4 * cam.z, 2.6, 0.07, th.far, 7.7); c.globalAlpha = 1;
    hillsLayer(c, 0.18, back - 1.2 * cam.z, 3.2, 0.11, th.hills[1], 1.3);
  }
  if (th.smog) { const sm = c.createLinearGradient(0, back - 3 * cam.z, 0, back); sm.addColorStop(0, 'rgba(120,110,100,0)'); sm.addColorStop(1, 'rgba(120,110,100,0.25)'); c.fillStyle = sm; c.fillRect(0, back - 3 * cam.z, W, 3 * cam.z); }
  const kind = level.theme === 'sky' ? 'sky' : level.theme;
  for (const f of bg.far) { const x = (f.x - cam.x * 0.3) * cam.z * 0.6 + W / 2; if (x < -80 || x > W + 80) continue; farThing(c, th, kind, x, back - 0.55 * cam.z + Math.sin(f.x) * 0.3 * cam.z, f.s * cam.z / 40, f.k); }
  hillsLayer(c, 0.38, back + (th.sea ? 0.35 : 0.2) * cam.z, th.sea ? 0.9 : 2.0, 0.17, th.hills[0], 4.1);
}
// the ground: a stage that recedes to the hills, with its front face cut away like a diorama
function drawGround(c, level) {
  const th = bg.th, z = cam.z, front = w2y(0) + DY * -GF * z, back = w2y(0) - DY * GD * z, lw = Math.max(2, z * 0.07);
  // top surface: lighter towards the back (haze), mown stripes running across
  const g = c.createLinearGradient(0, back, 0, front); g.addColorStop(0, th.top[1]); g.addColorStop(1, th.top[0]);
  c.fillStyle = g; c.fillRect(-4, back, W + 8, front - back);
  c.globalAlpha = 0.12; c.fillStyle = INK; for (let d = 0.5; d < GD; d += 0.9) { const y = w2y(0) - DY * d * z; c.fillRect(-4, y, W + 8, Math.max(1, DY * 0.3 * z)); } c.globalAlpha = 1;
  // the front face of the stage
  const g2 = c.createLinearGradient(0, front, 0, H); g2.addColorStop(0, th.dirt[0]); g2.addColorStop(1, th.dirt[1]);
  c.fillStyle = g2; c.fillRect(-4, front, W + 8, H - front + 4);
  c.globalAlpha = 0.18; c.strokeStyle = INK; c.lineWidth = Math.max(1, z * 0.04);
  for (let k = 1; k < 4; k++) { const y = front + k * z * 0.55; if (y > H) break; c.beginPath(); for (let sx = -4; sx <= W + 20; sx += 20) { const wx = (sx - W / 2) / z + cam.x; c.lineTo(sx, y + Math.sin(wx * 0.9 + k * 2) * z * 0.06); } c.stroke(); }
  c.globalAlpha = 1;
  for (const d of bg.deco) { if (!d.front) continue; const x = w2x(d.x); if (x < -40 || x > W + 40) continue; c.globalAlpha = 0.25; c.beginPath(); c.ellipse(x, front + z * (0.5 + d.h * 1.6), z * 0.22 * d.s, z * 0.11 * d.s, 0, 0, 6.3); c.fillStyle = INK; c.fill(); c.globalAlpha = 1; }
  // the lip where top meets front: a scalloped grass edge
  c.beginPath(); c.moveTo(-4, front + z * 0.22);
  for (let sx = -4; sx <= W + 24; sx += z * 0.5) c.quadraticCurveTo(sx + z * 0.25, front + z * 0.4, sx + z * 0.5, front + z * 0.22);
  c.lineTo(W + 24, front); c.lineTo(-4, front); c.closePath(); c.fillStyle = th.grass; c.fill();
  if (th.stars) { c.lineWidth = Math.max(2, z * 0.06); c.strokeStyle = '#baffee'; c.lineJoin = 'round'; c.stroke(); } else inkStroke(c, lw);
  // tufts, flowers, rocks and the odd cactus or crystal standing on the stage, back to front
  for (const d of bg.deco) {
    if (d.front) continue;
    const q = P3(d.x, 0, d.d), x = q.x, gy = q.y; if (x < -60 || x > W + 60) continue; const s = d.s * z * (1 - d.d * 0.06);
    c.globalAlpha = 1 - d.d * 0.12;
    const th2 = level.theme;
    if (th2 === 'factory' || th2 === 'space') {
      // no grass here: hazard plates and bolts on the factory floor, craters on the moon
      if (th2 === 'space') { if (d.k < 0.5) { c.beginPath(); c.ellipse(x, gy, s * 0.4, s * 0.12, 0, 0, 6.3); c.fillStyle = 'rgba(40,30,70,0.35)'; c.fill(); c.lineWidth = Math.max(1, z * 0.03); c.strokeStyle = 'rgba(255,255,255,0.35)'; c.beginPath(); c.ellipse(x, gy + s * 0.03, s * 0.4, s * 0.12, 0, 0.2, 3); c.stroke(); } }
      else if (d.k < 0.35) { c.fillStyle = 'rgba(42,20,80,0.35)'; c.beginPath(); c.arc(x, gy, s * 0.06, 0, 6.3); c.arc(x + s * 0.4, gy, s * 0.06, 0, 6.3); c.fill(); }
      else if (d.k > 0.85) { c.save(); c.beginPath(); c.rect(x - s * 0.4, gy - s * 0.06, s * 0.8, s * 0.12); c.clip(); for (let j = -4; j < 6; j++) { c.fillStyle = j % 2 ? '#ffd23f' : INK; c.fillRect(x - s * 0.4 + j * s * 0.12, gy - s * 0.06, s * 0.12, s * 0.12); } c.restore(); }
      c.globalAlpha = 1; continue;
    }
    if (th2 === 'beach' && d.k > 0.82) { c.save(); c.translate(x, gy - s * 0.06); if (d.h < 0.5) { c.fillStyle = '#ff8ac0'; c.beginPath(); for (let j = 0; j < 10; j++) { const a = -Math.PI / 2 + j * Math.PI / 5, r = j % 2 ? s * 0.07 : s * 0.17; c.lineTo(Math.cos(a) * r, Math.sin(a) * r * 0.5); } c.closePath(); c.fill(); inkStroke(c, Math.max(1, z * 0.03)); } else { c.fillStyle = '#fff3e6'; c.beginPath(); c.arc(0, 0, s * 0.14, Math.PI, 0); c.closePath(); c.fill(); inkStroke(c, Math.max(1, z * 0.03)); } c.restore(); c.globalAlpha = 1; continue; }
    if (d.k < 0.42) { c.beginPath(); c.moveTo(x - s * 0.28, gy + 1); c.quadraticCurveTo(x - s * 0.2, gy - s * 0.4, x - s * 0.08, gy - s * 0.55); c.quadraticCurveTo(x - s * 0.02, gy - s * 0.2, x, gy + 1); c.quadraticCurveTo(x + s * 0.06, gy - s * 0.5, x + s * 0.26, gy - s * 0.7); c.quadraticCurveTo(x + s * 0.24, gy - s * 0.2, x + s * 0.3, gy + 1); c.closePath(); c.fillStyle = th.grass; c.fill(); if (!th.stars) inkStroke(c, Math.max(1.2, z * 0.04)); }
    else if (d.k < 0.55 && level.theme !== 'canyon' && level.theme !== 'lava') { c.beginPath(); c.moveTo(x, gy); c.lineTo(x, gy - s * 0.6); c.strokeStyle = INK; c.lineWidth = Math.max(1.2, z * 0.04); c.stroke(); c.beginPath(); c.arc(x, gy - s * 0.66, s * 0.17, 0, 6.3); c.fillStyle = ['#ff5fa2', '#ffd23f', '#ffffff'][(d.h * 3) | 0]; c.fill(); inkStroke(c, Math.max(1.2, z * 0.04)); }
    else if (d.k < 0.66) { c.beginPath(); c.ellipse(x, gy - s * 0.08, s * 0.24, s * 0.14, 0, 0, 6.3); c.fillStyle = level.theme === 'ice' ? '#d6efff' : '#a8a4bf'; c.fill(); inkStroke(c, Math.max(1.2, z * 0.04)); }
    else if (d.k > 0.9 && level.theme === 'canyon') { rrect(c, x - s * 0.15, gy - s * 1.1, s * 0.3, s * 1.1, s * 0.15); fillStroke(c, '#6fa76a', Math.max(1.2, z * 0.05)); }
    else if (d.k > 0.9 && level.theme === 'night') { c.beginPath(); c.moveTo(x, gy - s * 0.9); c.lineTo(x + s * 0.2, gy); c.lineTo(x - s * 0.2, gy); c.closePath(); c.fillStyle = '#2ff0c0'; c.globalAlpha *= 0.7; c.fill(); }
    c.globalAlpha = 1;
  }
}
// soft contact shadows on the stage under everything that is near the ground
function drawShadows(c, sim) {
  const z = cam.z;
  const sh = (x, y, w) => { if (y > 6) return; const q = P3(x, 0, LANE), a = 0.28 * (1 - y / 6); c.globalAlpha = a; c.beginPath(); c.ellipse(q.x, q.y, w * z * 0.6, w * z * 0.16, 0, 0, 6.3); c.fill(); };
  c.save(); c.fillStyle = '#1a0c2a';
  for (const b of sim.blocks) { const p = b.body.getPosition(), d = b.def; sh(p.x, p.y - (d.h || (d.r || 0.4) * 2) / 2, d.w || (d.r || 0.4) * 2); }
  for (const b of sim.bugs) if (b.alive) { const p = b.body.getPosition(); sh(p.x, p.y - b.r, b.r * 2); }
  for (const cu of sim.cubes) if (cu.alive) { const p = cu.body.getPosition(); sh(p.x, p.y - cu.h, cu.h * 2); }
  c.restore(); c.globalAlpha = 1;
}
function drawStatic(c, e, level, pass) {
  const d = e.def, th = bg.th, z = cam.z, lw = lineW();
  const p = e.body.getPosition(), ang = e.body.getAngle ? e.body.getAngle() : 0;
  const kind = d.float ? (th.float || (level.theme === 'sky' ? 'cloud' : th.kind === 'neon' ? 'neon' : 'rock')) : th.kind;
  // platforms reach back further than blocks; ground hills reach all the way to the hills
  const d0 = d.float ? 0 : GF, depth = d.float ? BD + 0.5 : GD - GF;
  const local = d.shape === 'rtri' ? (d.flip ? [[-d.w / 2, -d.h / 2], [d.w / 2, -d.h / 2], [d.w / 2, d.h / 2]] : [[-d.w / 2, -d.h / 2], [d.w / 2, -d.h / 2], [-d.w / 2, d.h / 2]]) : [[-d.w / 2, -d.h / 2], [d.w / 2, -d.h / 2], [d.w / 2, d.h / 2], [-d.w / 2, d.h / 2]];
  const ca = Math.cos(ang), sa = Math.sin(ang), pts = local.map(([lx, ly]) => P3(p.x + lx * ca - ly * sa, p.y + lx * sa + ly * ca, d0));
  if (pass !== 2) {
    if (kind === 'cloud') { const q = P3(p.x, p.y, d0 + depth * 0.5); c.save(); c.globalAlpha = 0.9; c.translate(q.x - w2x(p.x), q.y - w2y(p.y)); cloudShape(c, p, d, z, lw, '#e8e0ff'); c.restore(); }
    else { const top = kind === 'neon' ? '#3a2a8a' : kind === 'rock' ? '#e6a05c' : kind === 'metal' ? '#b9bfcf' : th.grass, side = kind === 'neon' ? '#1a1040' : shadeHex(th.dirt[1], -0.1); prismSides(c, pts, depth, top, side, lw); }

  }
  if (pass === 1) return;
  if (kind === 'cloud') { cloudShape(c, p, d, z, lw, '#fff'); return; }
  c.save(); c.beginPath(); pts.forEach((q, i) => i ? c.lineTo(q.x, q.y) : c.moveTo(q.x, q.y)); c.closePath();
  const col = kind === 'neon' ? '#241552' : kind === 'rock' ? '#b8613a' : th.dirt[0], edge = kind === 'neon' ? th.grass : INK;
  const gg = c.createLinearGradient(0, Math.min(...pts.map(q => q.y)), 0, Math.max(...pts.map(q => q.y))); gg.addColorStop(0, shadeHex(col, 0.12)); gg.addColorStop(1, shadeHex(col, -0.18));
  c.fillStyle = gg; c.fill(); c.lineWidth = lw; c.strokeStyle = edge; c.lineJoin = 'round'; c.stroke();
  if (d.shape !== 'rtri') {
    c.clip();
    if (kind === 'rock' && d.h > 1.2) { c.beginPath(); for (let yy = 1.1; yy < d.h - 0.5; yy += 1.1) { const a = P3(p.x - d.w / 2, p.y - d.h / 2 + yy, d0), b = P3(p.x + d.w / 2, p.y - d.h / 2 + yy, d0); c.moveTo(a.x, a.y); c.lineTo(b.x, b.y); } c.lineWidth = lw * 0.7; c.strokeStyle = 'rgba(80,30,10,0.35)'; c.stroke(); }
    const a = P3(p.x - d.w / 2, p.y + d.h / 2, d0); c.fillStyle = kind === 'neon' ? th.grass : kind === 'rock' ? '#e6a05c' : th.grass; c.fillRect(a.x, a.y, d.w * z, 0.3 * z);
    if (kind === 'metal') { c.fillStyle = 'rgba(42,20,80,0.45)'; for (let xx = 0.3; xx < d.w; xx += 0.8) for (const yy of [0.35, d.h - 0.45]) { if (yy < 0.3) continue; const q = P3(p.x - d.w / 2 + xx, p.y + d.h / 2 - yy, d0); c.beginPath(); c.arc(q.x, q.y, Math.max(1.5, z * 0.05), 0, 6.3); c.fill(); } }
    if (kind === 'moon') { c.fillStyle = 'rgba(30,20,60,0.3)'; const r = rng(e.id * 7 || 3); for (let k = 0; k < d.w * d.h * 0.6; k++) { const q = P3(p.x - d.w / 2 + r() * d.w, p.y - d.h / 2 + r() * d.h * 0.85, d0); c.beginPath(); c.ellipse(q.x, q.y, z * (0.1 + r() * 0.2), z * (0.06 + r() * 0.1), 0, 0, 6.3); c.fill(); } }
  }
  c.restore();
}
function cloudShape(c, p, d, z, lw, fill) {
  const w = d.w, h = d.h, n = Math.max(3, Math.round(w / 1.1)), cxp = w2x(p.x), cyp = w2y(p.y);
  c.save(); c.translate(cxp, cyp); c.scale(z, -z);
  for (const pass of [0, 1]) {
    c.beginPath(); rrect(c, -w / 2, -h / 2, w, h, h / 2);
    for (let i = 0; i < n; i++) { const bx = -w / 2 + (i + 0.5) * w / n, by = h / 2 - 0.05, br = h * 0.46 + (i % 2) * 0.14; c.moveTo(bx + br, by); c.arc(bx, by, br, 0, 6.3); }
    if (pass === 0) { c.lineWidth = lw * 2 / z; c.strokeStyle = INK; c.lineJoin = 'round'; c.stroke(); } else { c.fillStyle = fill; c.fill(); }
  }
  c.restore();
}

/* ---------------- blocks, bugs, commits ---------------- */
const MAT_COL = {
  wood:  { fill: '#e0a860', dark: '#b07a35', light: '#f2c488', side: '#c48a45', top: '#f0c27e' },
  stone: { fill: '#b9b5cc', dark: '#8a86a3', light: '#dcd9ec', side: '#9a96b3', top: '#d6d3e6' },
  glass: { fill: 'rgba(170,236,255,0.62)', dark: '#6cc3df', light: '#ffffff', side: 'rgba(120,205,235,0.6)', top: 'rgba(215,248,255,0.75)' },
  tnt:   { fill: '#ff4d5e', dark: '#c01f35', light: '#ff8a96', side: '#d02a40', top: '#ff7a88' },
};
const MAT_PART = { wood: ['#e0a860', '#b07a35', '#f2c488'], stone: ['#b9b5cc', '#8a86a3', '#dcd9ec'], glass: ['#aaecff', '#6cc3df', '#ffffff'], tnt: ['#ff4d5e', '#c01f35', '#ffd0d6'] };
function cracks(c, e, w, h) {
  const ratio = clamp(e.dmg / e.T, 0, 1); if (ratio < 0.2) return;
  const r = rng(e.id * 31 + 7), n = ratio > 0.65 ? 3 : ratio > 0.4 ? 2 : 1;
  c.beginPath();
  for (let i = 0; i < n; i++) { let x = (r() - .5) * w * 0.7, y = (r() - .5) * h * 0.7; c.moveTo(x, y); for (let k = 0; k < 4; k++) { x += (r() - .5) * w * 0.35; y += (r() - .5) * h * 0.35; c.lineTo(x, y); } }
  c.lineWidth = 0.05; c.strokeStyle = INK; c.globalAlpha = 0.75; c.stroke(); c.globalAlpha = 1;
}
const blockOutline = d => d.shape === 'tri' ? [[-d.w / 2, -d.h / 2], [d.w / 2, -d.h / 2], [0, d.h / 2]] : [[-d.w / 2, -d.h / 2], [d.w / 2, -d.h / 2], [d.w / 2, d.h / 2], [-d.w / 2, d.h / 2]];
function drawBlock(c, e, pass) {
  const d = e.def, m = MAT_COL[e.mat], p = e.body.getPosition(), a = e.body.getAngle(), z = cam.z;
  const sx = w2x(p.x), sy = w2y(p.y), lw = lineW(), lwm = lw / z;
  if (sx < -200 || sx > W + 200) return;
  // a fresh hit makes the block jolt for a moment
  const jolt = e.hitT !== undefined && G.sim && G.sim.t - e.hitT < 0.12 ? (1 - (G.sim.t - e.hitT) / 0.12) * 0.04 : 0;
  if (pass !== 2) {
    if (d.shape === 'circle') {
      const ox = DX * BD * z, oy = -DY * BD * z, r = d.r * z, L = Math.hypot(ox, oy), px = -oy / L * r, py = ox / L * r;
      c.beginPath(); c.arc(sx + ox, sy + oy, r, 0, 6.3); c.fillStyle = m.side; c.fill(); inkStroke(c, lw);
      c.beginPath(); c.moveTo(sx + px, sy + py); c.lineTo(sx + px + ox, sy + py + oy); c.lineTo(sx - px + ox, sy - py + oy); c.lineTo(sx - px, sy - py); c.closePath(); c.fillStyle = m.side; c.fill();
      c.beginPath(); c.moveTo(sx + px, sy + py); c.lineTo(sx + px + ox, sy + py + oy); c.moveTo(sx - px, sy - py); c.lineTo(sx - px + ox, sy - py + oy); inkStroke(c, lw);
    } else {
      const ca = Math.cos(a), sa = Math.sin(a), pts = blockOutline(d).map(([lx, ly]) => ({ x: sx + (lx * ca - ly * sa) * z, y: sy - (lx * sa + ly * ca) * z }));
      prismSides(c, pts, BD, e.frozen ? '#e4f8ff' : e.burn ? shadeHex(MAT_COL.wood.top, -0.35) : m.top, e.frozen ? '#9fd8f0' : e.burn ? shadeHex(MAT_COL.wood.side, -0.4) : m.side, lw);
      if (e.mat === 'tnt') { const tp = pts[2] || pts[0]; c.fillStyle = '#ffd23f'; c.fillRect(tp.x + DX * BD * z * 0.4 - 2, tp.y - DY * BD * z * 0.4 - 6, 4, 6); }
    }
  }
  if (pass === 1) return;
  c.save(); c.translate(sx, sy); c.scale(z, -z); c.rotate(a); if (jolt) c.scale(1 + jolt, 1 - jolt);
  if (d.shape === 'circle') {
    const r = d.r, gr = c.createRadialGradient(-r * 0.35, r * 0.35, r * 0.1, 0, 0, r); gr.addColorStop(0, m.light); gr.addColorStop(0.5, m.fill); gr.addColorStop(1, m.dark);
    c.beginPath(); c.arc(0, 0, r, 0, 6.3); c.fillStyle = gr; c.fill(); c.lineWidth = lwm; c.strokeStyle = INK; c.stroke();
    c.beginPath(); c.arc(-r * 0.25, r * 0.28, r * 0.35, 0.4, 2.2); c.lineWidth = lwm * 0.8; c.strokeStyle = m.dark; c.stroke();
    c.beginPath(); c.arc(r * 0.2, -r * 0.2, r * 0.18, 0, 6.3); c.fillStyle = m.dark; c.fill();
    cracks(c, e, r * 2, r * 2); c.restore(); return;
  }
  if (d.shape === 'tri') {
    const w = d.w, h = d.h; c.beginPath(); c.moveTo(-w / 2, -h / 2); c.lineTo(w / 2, -h / 2); c.lineTo(0, h / 2); c.closePath();
    const gt = c.createLinearGradient(0, h / 2, 0, -h / 2); gt.addColorStop(0, m.light); gt.addColorStop(1, m.fill); c.fillStyle = e.mat === 'glass' ? m.fill : gt; c.fill(); c.lineWidth = lwm; c.strokeStyle = INK; c.lineJoin = 'round'; c.stroke();
    cracks(c, e, w, h); c.restore(); return;
  }
  const w = d.w, h = d.h, rad = Math.min(0.08, w / 3, h / 3);
  rrect(c, -w / 2, -h / 2, w, h, rad);
  if (e.mat === 'glass') c.fillStyle = m.fill; else { const gf = c.createLinearGradient(0, h / 2, 0, -h / 2); gf.addColorStop(0, shadeHex(m.fill, 0.12)); gf.addColorStop(1, shadeHex(m.fill, -0.1)); c.fillStyle = gf; }
  c.fill();
  if (e.mat === 'wood') {
    c.save(); rrect(c, -w / 2, -h / 2, w, h, rad); c.clip(); c.strokeStyle = m.dark; c.lineWidth = lwm * 0.55; c.globalAlpha = 0.7; c.beginPath();
    if (w >= h) { for (let i = 1; i < 3; i++) { const yy = -h / 2 + h * i / 3; c.moveTo(-w / 2, yy); c.lineTo(w / 2, yy); } c.moveTo(-w * 0.3, -h * 0.1); c.lineTo(-w * 0.2, h * 0.1); }
    else { for (let i = 1; i < 3; i++) { const xx = -w / 2 + w * i / 3; c.moveTo(xx, -h / 2); c.lineTo(xx, h / 2); } }
    c.stroke();
    // a knot or two, and nail heads at the ends
    const r = rng(e.id * 13); c.globalAlpha = 0.6; c.fillStyle = m.dark; c.beginPath(); c.ellipse((r() - 0.5) * w * 0.6, (r() - 0.5) * h * 0.4, Math.min(w, h) * 0.12, Math.min(w, h) * 0.07, 0, 0, 6.3); c.fill();
    c.globalAlpha = 0.9; c.fillStyle = '#6a5a6a'; const nr = Math.min(w, h) * 0.07; if (w >= h) { for (const sx2 of [-w / 2 + nr * 2.2, w / 2 - nr * 2.2]) { c.beginPath(); c.arc(sx2, 0, nr, 0, 6.3); c.fill(); } }
    c.restore();
  } else if (e.mat === 'stone') {
    c.save(); rrect(c, -w / 2, -h / 2, w, h, rad); c.clip(); c.fillStyle = m.dark; c.globalAlpha = 0.5;
    const r = rng(e.id * 17); for (let i = 0; i < Math.max(2, w * h * 3); i++) { c.beginPath(); c.arc((r() - .5) * w, (r() - .5) * h, 0.04 + r() * 0.05, 0, 6.3); c.fill(); }
    // mortar lines on big stones, so they read as masonry
    if (w * h > 0.5) { c.globalAlpha = 0.35; c.strokeStyle = m.dark; c.lineWidth = lwm * 0.6; c.beginPath(); const rows = Math.max(1, Math.round(h / 0.45)); for (let i = 1; i < rows; i++) { const yy = -h / 2 + h * i / rows; c.moveTo(-w / 2, yy); c.lineTo(w / 2, yy); } for (let i = 0; i < rows; i++) { const y0 = -h / 2 + h * i / rows, off = (i % 2) * 0.3; for (let xx = -w / 2 + 0.35 + off; xx < w / 2; xx += 0.6) { c.moveTo(xx, y0); c.lineTo(xx, y0 + h / rows); } } c.stroke(); }
    c.globalAlpha = 1; c.fillStyle = m.light; c.globalAlpha = 0.5; c.fillRect(-w / 2, h / 2 - Math.min(0.12, h * 0.3), w, Math.min(0.12, h * 0.3)); c.restore();
  } else if (e.mat === 'glass') {
    c.save(); rrect(c, -w / 2, -h / 2, w, h, rad); c.clip(); c.strokeStyle = m.light; c.lineWidth = Math.min(0.12, Math.min(w, h) * 0.35); c.globalAlpha = 0.85; c.beginPath();
    c.moveTo(-w / 2 - 0.1, -h * 0.1); c.lineTo(-w * 0.1, h / 2 + 0.1); c.stroke();
    c.lineWidth = Math.min(0.05, Math.min(w, h) * 0.15); c.beginPath(); c.moveTo(-w * 0.05, -h / 2 - 0.1); c.lineTo(w * 0.25, h / 2 + 0.1); c.stroke(); c.restore();
  } else if (e.mat === 'tnt') {
    c.save(); rrect(c, -w / 2, -h / 2, w, h, rad); c.clip(); c.fillStyle = m.dark; c.fillRect(-w / 2, -h * 0.12, w, h * 0.24); c.restore();
    c.save(); c.scale(1, -1); c.fillStyle = '#fff'; c.font = `800 ${w * 0.34}px "JetBrains Mono",monospace`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('TNT', 0, 0); c.restore();
  }
  // burning wood chars from the bottom up; frozen blocks get a coat of frost and a few icicles
  if (e.burn && e.mat !== 'tnt') { c.save(); rrect(c, -w / 2, -h / 2, w, h, rad); c.clip(); const k = clamp(e.dmg / e.T, 0, 1); c.fillStyle = `rgba(40,12,10,${0.25 + k * 0.55})`; c.fillRect(-w / 2, -h / 2, w, h); c.fillStyle = `rgba(255,120,40,${0.3 + 0.2 * Math.sin(G.time * 18 + e.id)})`; c.fillRect(-w / 2, -h / 2, w, h * 0.18); c.restore(); }
  if (e.frozen) {
    c.save(); rrect(c, -w / 2, -h / 2, w, h, rad); c.clip(); c.fillStyle = 'rgba(190,240,255,0.62)'; c.fillRect(-w / 2, -h / 2, w, h);
    c.strokeStyle = 'rgba(255,255,255,0.9)'; c.lineWidth = lwm * 0.7; c.beginPath(); const r = rng(e.id * 5 + 1); for (let k = 0; k < 3; k++) { let x = (r() - 0.5) * w, y = (r() - 0.5) * h; c.moveTo(x, y); for (let j = 0; j < 3; j++) { x += (r() - 0.5) * w * 0.4; y += (r() - 0.5) * h * 0.4; c.lineTo(x, y); } } c.stroke(); c.restore();
    c.fillStyle = '#e8fbff'; for (let x = -w / 2 + 0.12; x < w / 2 - 0.05; x += 0.28) { c.beginPath(); c.moveTo(x - 0.06, -h / 2); c.lineTo(x, -h / 2 - 0.12 - ((x * 7) % 0.1)); c.lineTo(x + 0.06, -h / 2); c.closePath(); c.fill(); }
  }
  if (PR().contrast) { c.save(); rrect(c, -w / 2, -h / 2, w, h, rad); c.clip(); c.globalAlpha = 0.35; c.strokeStyle = INK; c.lineWidth = lwm * 0.6; c.beginPath(); const step = e.mat === 'stone' ? 0.25 : e.mat === 'glass' ? 0.5 : 0; if (step) for (let k = -w - h; k < w + h; k += step) { c.moveTo(k, -h / 2); c.lineTo(k + h, h / 2); } c.stroke(); c.restore(); }
  rrect(c, -w / 2, -h / 2, w, h, rad); c.lineWidth = lwm; c.strokeStyle = INK; c.lineJoin = 'round'; c.stroke();
  cracks(c, e, w, h);
  c.restore();
}
function drawEyes(c, r, mood, look, t, blink) {
  // mood: 0 calm, 1 worried, 2 dizzy
  const ex = r * 0.36, ey = r * 0.18, er = r * 0.3;
  for (const s of [-1, 1]) {
    c.beginPath(); c.ellipse(s * ex, ey, er, er * (mood === 2 ? 0.8 : blink ? 0.12 : 1.05), 0, 0, 6.3); c.fillStyle = '#fff'; c.fill(); c.lineWidth = r * 0.07; c.strokeStyle = INK; c.stroke();
    if (blink) continue;
    if (mood === 2) { c.beginPath(); c.arc(s * ex, ey, er * 0.5, 0, 5); c.lineWidth = r * 0.06; c.stroke(); }
    else { c.beginPath(); c.arc(s * ex + look.x * er * 0.35, ey + look.y * er * 0.3, er * 0.45, 0, 6.3); c.fillStyle = INK; c.fill(); c.beginPath(); c.arc(s * ex + look.x * er * 0.35 - er * 0.12, ey + look.y * er * 0.3 + er * 0.14, er * 0.14, 0, 6.3); c.fillStyle = '#fff'; c.fill(); }
  }
  c.beginPath(); c.lineWidth = r * 0.08; c.strokeStyle = INK;
  if (mood === 1) { c.moveTo(-ex - er, ey + er * 1.2); c.lineTo(-ex + er * 0.6, ey + er * 1.0); c.moveTo(ex + er, ey + er * 1.2); c.lineTo(ex - er * 0.6, ey + er * 1.0); }
  c.stroke();
}
// what a bug looks at: the commit that is flying, or the slingshot
function lookAt(x, y) {
  const sim = G.sim; let tx = 0, ty = 2;
  if (sim) { const cu = sim.cubes.find(q => q.alive); if (cu) { const p = cu.body.getPosition(); tx = p.x; ty = p.y; } else { tx = sim.sling.x; ty = sim.sling.y; } }
  const dx = tx - x, dy = ty - y, L = Math.hypot(dx, dy) || 1; return { x: dx / L, y: dy / L };
}
const BUG_COL = { small: ['#8be26b', '#5fbf4a'], med: ['#4fc06a', '#2f9a4e'], king: ['#9a7ae8', '#6a4ac8'] };
// a beetle: a round shell split down the back, six little legs, a head with big eyes that watch your shot
function drawBug(c, e, t) {
  const p = e.body.getPosition(), a = e.body.getAngle(), r = e.r, z = cam.z, ratio = clamp(e.dmg / e.T, 0, 1);
  const q = P3(p.x, p.y, LANE), sx = q.x, sy = q.y; if (sx < -150 || sx > W + 150) return;
  const lwm = lineW() / z, mood = ratio > 0.65 ? 2 : ratio > 0.25 ? 1 : 0, king = e.size === 'king', col = BUG_COL[e.size] || BUG_COL.med;
  const flying = G.sim && G.sim.state === 'flying', hit = e.hitT !== undefined && G.sim ? clamp(1 - (G.sim.t - e.hitT) / 0.2, 0, 1) : 0;
  const blink = ((t + e.id * 0.73) % 3.7) < 0.12;
  c.save(); c.translate(sx, sy); c.scale(z, -z); c.rotate(a);
  const wob = 1 + Math.sin(t * (flying ? 9 : 3) + e.id) * (flying ? 0.04 : 0.02) + hit * 0.18;
  c.scale(wob, 1 / wob);
  // legs, behind the body
  c.lineWidth = lwm * 1.1; c.strokeStyle = INK; c.lineCap = 'round';
  for (let i = 0; i < 3; i++) for (const s of [-1, 1]) {
    const kx = (i - 1) * r * 0.55, step = Math.sin(t * (flying ? 14 : 4) + i * 2 + (s > 0 ? 1.5 : 0) + e.id) * r * 0.08;
    c.beginPath(); c.moveTo(kx, -r * 0.55); c.lineTo(kx + s * r * 0.25 + step, -r * 0.92); c.lineTo(kx + s * r * 0.42 + step, -r * 1.02); c.stroke();
  }
  // antennae
  c.beginPath(); c.moveTo(-r * 0.3, r * 0.85); c.quadraticCurveTo(-r * 0.5, r * 1.5, -r * 0.8, r * 1.55 + Math.sin(t * 5 + e.id) * r * 0.06); c.moveTo(r * 0.3, r * 0.85); c.quadraticCurveTo(r * 0.5, r * 1.5, r * 0.8, r * 1.55 + Math.cos(t * 5 + e.id) * r * 0.06); c.lineWidth = lwm; c.stroke();
  for (const s of [-1, 1]) { c.beginPath(); c.arc(s * r * 0.8, r * 1.55, r * 0.11, 0, 6.3); c.fillStyle = king ? '#ffd23f' : '#ff5fa2'; c.fill(); c.stroke(); }
  // the shell: a shaded sphere with a seam and spots
  const gr = c.createRadialGradient(-r * 0.35, r * 0.4, r * 0.1, 0, 0, r * 1.05); gr.addColorStop(0, shadeHex(col[0], 0.35)); gr.addColorStop(0.55, col[0]); gr.addColorStop(1, col[1]);
  c.beginPath(); c.arc(0, 0, r, 0, 6.3); c.fillStyle = gr; c.fill(); c.lineWidth = lwm; c.strokeStyle = INK; c.stroke();
  c.save(); c.beginPath(); c.arc(0, 0, r, 0, 6.3); c.clip();
  c.beginPath(); c.moveTo(0, r * 0.15); c.quadraticCurveTo(r * 0.06, -r * 0.4, 0, -r); c.lineWidth = lwm * 0.9; c.strokeStyle = shadeHex(col[1], -0.3); c.stroke();
  c.fillStyle = king ? 'rgba(255,210,63,0.75)' : 'rgba(0,0,0,0.14)'; for (const [dx, dy] of [[-0.55, -0.3], [0.55, -0.35], [-0.35, -0.75], [0.4, -0.72]]) { c.beginPath(); c.arc(dx * r, dy * r, r * 0.11, 0, 6.3); c.fill(); }
  c.beginPath(); c.ellipse(0, r * 0.32, r * 0.66, r * 0.42, 0, 0, 6.3); c.fillStyle = 'rgba(255,255,255,0.22)'; c.fill();
  c.restore();
  c.beginPath(); c.ellipse(-r * 0.38, r * 0.55, r * 0.22, r * 0.1, 0.6, 0, 6.3); c.fillStyle = 'rgba(255,255,255,0.75)'; c.fill();
  drawEyes(c, r, mood, lookAt(p.x, p.y), t, blink);
  c.beginPath(); c.lineWidth = r * 0.08; c.strokeStyle = INK;
  if (mood === 0 && !flying) c.arc(0, -r * 0.12, r * 0.3, 0.25, Math.PI - 0.25); else if (mood === 0) { c.ellipse(0, -r * 0.3, r * 0.12, r * 0.15, 0, 0, 6.3); } else if (mood === 1) { c.moveTo(-r * 0.25, -r * 0.4); c.quadraticCurveTo(0, -r * 0.2, r * 0.25, -r * 0.4); } else { c.moveTo(-r * 0.28, -r * 0.4); for (let i = 1; i <= 4; i++) c.lineTo(-r * 0.28 + i * r * 0.14, -r * (i % 2 ? 0.3 : 0.45)); }
  c.stroke();
  // shell cracks as it takes damage
  if (ratio > 0.3) { c.beginPath(); c.moveTo(r * 0.5, r * 0.6); c.lineTo(r * 0.25, r * 0.25); c.lineTo(r * 0.45, -r * 0.05); if (ratio > 0.6) { c.moveTo(-r * 0.6, -r * 0.2); c.lineTo(-r * 0.3, -r * 0.45); } c.lineWidth = lwm * 0.8; c.strokeStyle = INK; c.stroke(); }
  if (e.frozen) { c.beginPath(); c.arc(0, 0, r * 1.12, 0, 6.3); c.fillStyle = 'rgba(190,240,255,0.55)'; c.fill(); c.lineWidth = lwm; c.strokeStyle = '#ffffff'; c.stroke(); c.beginPath(); c.moveTo(-r * 0.6, r * 0.7); c.lineTo(-r * 0.2, r * 0.9); c.lineWidth = lwm * 1.4; c.stroke(); }
  if (king) {
    c.beginPath(); c.moveTo(-r * 0.55, r * 0.78); c.lineTo(-r * 0.62, r * 1.3); c.lineTo(-r * 0.25, r * 1.05); c.lineTo(0, r * 1.45); c.lineTo(r * 0.25, r * 1.05); c.lineTo(r * 0.62, r * 1.3); c.lineTo(r * 0.55, r * 0.78); c.closePath();
    const cg = c.createLinearGradient(0, r * 1.45, 0, r * 0.78); cg.addColorStop(0, '#fff3a0'); cg.addColorStop(1, '#ffb300'); c.fillStyle = cg; c.fill(); c.lineWidth = lwm; c.stroke();
    for (const gx of [-0.35, 0, 0.35]) { c.beginPath(); c.arc(gx * r, r * 0.95, r * 0.07, 0, 6.3); c.fillStyle = gx ? '#3ec1ff' : '#ff5fa2'; c.fill(); }
  }
  c.restore();
}
// the slingshot ammo: glossy little characters, each with a distinguishing accessory
function drawCubeShape(c, type, h, t, o) {
  o = o || {}; const def = CUBES[type], R = h * 1.04, lwm = lineW() / cam.z;
  const stroke = w => { c.lineWidth = w; c.strokeStyle = INK; c.lineJoin = 'round'; c.lineCap = 'round'; c.stroke(); };
  // accessories sit behind the body so they look attached
  if (type === 'zippy') {
    c.beginPath(); c.moveTo(R * 0.12, R * 2.25); c.lineTo(-R * 0.5, R * 1.35); c.lineTo(-R * 0.1, R * 1.38); c.lineTo(-R * 0.38, R * 0.85); c.lineTo(R * 0.5, R * 1.7); c.lineTo(R * 0.08, R * 1.66); c.closePath(); c.fillStyle = '#ff9f1c'; c.fill(); stroke(lwm);
  } else if (type === 'splitty') {
    c.beginPath(); c.moveTo(0, R * 0.9); c.lineTo(0, R * 1.35); c.moveTo(0, R * 1.35); c.lineTo(-R * 0.42, R * 1.8); c.moveTo(0, R * 1.35); c.lineTo(R * 0.42, R * 1.8); stroke(lwm * 1.6);
    for (const [x, y] of [[-0.42, 1.8], [0.42, 1.8], [0, 1.35]]) { c.beginPath(); c.arc(x * R, y * R, R * 0.17, 0, 6.3); c.fillStyle = '#fff'; c.fill(); stroke(lwm); }
  } else if (type === 'boomy') {
    c.beginPath(); c.moveTo(0, R * 0.92); c.quadraticCurveTo(R * 0.25, R * 1.4, R * 0.55, R * 1.35); stroke(lwm * 1.4);
    c.beginPath(); c.arc(R * 0.6, R * 1.38, R * (o.fuse ? 0.24 + 0.1 * Math.sin(t * 40) : 0.15), 0, 6.3); c.fillStyle = o.fuse ? '#ffd23f' : '#ff8a3d'; c.fill();
    if (o.fuse) { c.globalAlpha = 0.4; c.beginPath(); c.arc(R * 0.6, R * 1.38, R * 0.5, 0, 6.3); c.fillStyle = '#ffd23f'; c.fill(); c.globalAlpha = 1; }
  } else if (type === 'dropper') {
    for (const dx of [-0.34, 0.22]) { c.beginPath(); c.moveTo((dx - 0.32) * R, R * 1.4); c.lineTo((dx + 0.3) * R, R * 1.05); c.lineTo((dx + 0.3) * R, R * 1.75); c.closePath(); c.fillStyle = '#8f8fb5'; c.fill(); stroke(lwm * 0.9); }
  } else if (type === 'flamey') {
    // a bottle neck with a burning rag
    c.beginPath(); c.rect(-R * 0.22, R * 0.8, R * 0.44, R * 0.55); c.fillStyle = '#b9e6c8'; c.fill(); stroke(lwm);
    const fl = 1 + Math.sin(t * 22) * 0.12;
    c.beginPath(); c.moveTo(-R * 0.3, R * 1.32); c.quadraticCurveTo(-R * 0.45, R * (1.8 * fl), 0, R * 2.3 * fl); c.quadraticCurveTo(R * 0.45, R * (1.8 * fl), R * 0.3, R * 1.32); c.closePath(); c.fillStyle = '#ff8a3d'; c.fill(); stroke(lwm);
    c.beginPath(); c.moveTo(-R * 0.14, R * 1.36); c.quadraticCurveTo(-R * 0.2, R * 1.7, 0, R * 1.95 * fl); c.quadraticCurveTo(R * 0.2, R * 1.7, R * 0.14, R * 1.36); c.closePath(); c.fillStyle = '#ffe36b'; c.fill();
  } else if (type === 'icey') {
    // a crown of ice crystals
    for (const [x, h, a] of [[-0.45, 0.6, -0.4], [0, 0.95, 0], [0.45, 0.6, 0.4]]) { c.save(); c.translate(x * R, R * 0.8); c.rotate(-a); c.beginPath(); c.moveTo(-R * 0.13, 0); c.lineTo(0, R * h); c.lineTo(R * 0.13, 0); c.closePath(); c.fillStyle = '#e8fbff'; c.fill(); stroke(lwm * 0.9); c.restore(); }
  } else if (type === 'holey') {
    // a little accretion ring orbiting its head
    c.save(); c.translate(0, R * 1.15); c.rotate(t * 2.5); c.beginPath(); c.ellipse(0, 0, R * 0.7, R * 0.2, 0, 0, 6.3); c.lineWidth = lwm * 2.2; c.strokeStyle = '#ff8ac0'; c.stroke(); c.lineWidth = lwm * 0.9; c.strokeStyle = '#ffd23f'; c.stroke(); c.restore();
    c.beginPath(); c.arc(0, R * 1.15, R * 0.2, 0, 6.3); c.fillStyle = '#05030f'; c.fill(); stroke(lwm * 0.8);
  } else if (type === 'chonk') {
    for (const [x, y, s] of [[-0.42, 1.12, 0.34], [0.12, 1.12, 0.38], [-0.12, 1.62, 0.34]]) {
      c.beginPath(); c.rect((x - s / 2) * R, (y - s / 2) * R, s * R, s * R); c.fillStyle = '#d9a05b'; c.fill(); stroke(lwm * 0.9);
      c.beginPath(); c.moveTo((x - s / 2) * R, y * R); c.lineTo((x + s / 2) * R, y * R); c.lineWidth = lwm * 0.6; c.stroke();
    }
  }
  // body: a glossy sphere with a rim light
  const gr = c.createRadialGradient(-R * 0.38, R * 0.42, R * 0.08, 0, 0, R * 1.05); gr.addColorStop(0, shadeHex(def.color, 0.45)); gr.addColorStop(0.5, def.color); gr.addColorStop(1, shadeHex(def.color, -0.32));
  c.beginPath(); c.arc(0, 0, R, 0, 6.3); c.fillStyle = gr; c.fill();
  c.beginPath(); c.arc(0, 0, R * 0.93, 3.6, 5.2); c.lineWidth = R * 0.07; c.strokeStyle = 'rgba(255,255,255,0.35)'; c.stroke();
  c.beginPath(); c.ellipse(-R * 0.46, R * 0.52, R * 0.24, R * 0.12, 0.65, 0, 6.3); c.fillStyle = 'rgba(255,255,255,0.8)'; c.fill();
  c.beginPath(); c.arc(0, 0, R, 0, 6.3); stroke(lwm);
  if (type === 'cubey') { c.beginPath(); c.arc(0, 0, R * 0.8, 0, 6.3); c.lineWidth = lwm * 0.9; c.strokeStyle = 'rgba(255,255,255,0.55)'; c.stroke(); }
  if (type === 'icey') { c.save(); c.beginPath(); c.arc(0, 0, R, 0, 6.3); c.clip(); c.strokeStyle = 'rgba(255,255,255,0.8)'; c.lineWidth = lwm * 0.8; c.beginPath(); c.moveTo(R * 0.3, -R); c.lineTo(R * 0.5, -R * 0.3); c.lineTo(R * 0.85, -R * 0.2); c.moveTo(R * 0.5, -R * 0.3); c.lineTo(R * 0.35, R * 0.1); c.stroke(); c.restore(); }
  if (type === 'holey') { c.save(); c.beginPath(); c.arc(0, 0, R, 0, 6.3); c.clip(); c.rotate(-t * 1.5); c.strokeStyle = 'rgba(201,168,255,0.55)'; c.lineWidth = lwm * 1.2; for (let k = 0; k < 3; k++) { c.rotate(2.1); c.beginPath(); c.arc(R * 0.35, 0, R * 0.55, 2.4, 4.4); c.stroke(); } c.restore(); }
  if (type === 'flamey') { c.save(); c.beginPath(); c.arc(0, 0, R, 0, 6.3); c.clip(); c.fillStyle = 'rgba(255,230,120,0.5)'; c.fillRect(-R, -R, R * 2, R * 0.55); c.restore(); }
  drawEyes(c, R * 1.02, o.mood || 0, o.look || { x: 0.5, y: 0 }, t, o.blink);
  c.beginPath(); c.lineWidth = R * 0.09; c.strokeStyle = INK; c.lineCap = 'round'; c.moveTo(-R * 0.3, -R * 0.45); c.quadraticCurveTo(0, -R * (o.mood === 2 ? 0.3 : 0.62), R * 0.3, -R * 0.45); c.stroke();
  const brow = type === 'chonk' ? 0.34 : 0.26;
  c.beginPath(); c.moveTo(-R * 0.62, R * 0.52 + R * brow); c.lineTo(-R * 0.12, R * 0.52); c.moveTo(R * 0.62, R * 0.52 + R * brow); c.lineTo(R * 0.12, R * 0.52); c.lineWidth = R * 0.1; c.stroke();
}
// a commit in flight squashes and stretches with its speed
function drawCube(c, e, t) {
  const p = e.body.getPosition(), a = e.body.getAngle(), z = cam.z, q = P3(p.x, p.y, LANE), v = e.body.getLinearVelocity(), sp = Math.hypot(v.x, v.y);
  c.save(); c.translate(q.x, q.y); c.scale(z, -z);
  if (!e.hasHit && sp > 3 && !calm()) { const va = Math.atan2(v.y, v.x), k = Math.min(0.22, sp / 120); c.rotate(va); c.scale(1 + k, 1 - k * 0.7); c.rotate(-va); }
  c.rotate(a);
  drawCubeShape(c, e.type, e.h, t, { mood: e.hasHit ? 2 : 0, fuse: e.fuse >= 0, look: { x: 0.6, y: 0.1 } });
  c.restore();
}
// flames dancing along the top of burning wood, and black holes swirling
function drawBurning(c, sim, t) {
  const z = cam.z;
  for (const e of sim.blocks) {
    if (!e.alive || !e.burn) continue;
    const p = e.body.getPosition(), d = e.def, wv = d.w || (d.r || 0.4) * 2, top = blockBottom(e) + (d.h || (d.r || 0.4) * 2) + 0.02, n = Math.max(2, Math.round(wv / 0.35));
    for (let k = 0; k < n; k++) {
      const x = p.x - wv / 2 + (k + 0.5) * wv / n, q = P3(x, top - 0.08, LANE), fl = 0.75 + 0.35 * Math.sin(t * 17 + k * 2.3 + e.id), hgt = (e.burn.fuse !== undefined ? 0.35 : 0.55) * fl * z, wd = 0.17 * z;
      c.beginPath(); c.moveTo(q.x - wd, q.y); c.quadraticCurveTo(q.x - wd * 1.1, q.y - hgt * 0.6, q.x + Math.sin(t * 9 + k) * wd * 0.5, q.y - hgt); c.quadraticCurveTo(q.x + wd * 1.1, q.y - hgt * 0.6, q.x + wd, q.y); c.closePath(); c.fillStyle = '#ff7a2e'; c.fill();
      c.beginPath(); c.moveTo(q.x - wd * 0.5, q.y); c.quadraticCurveTo(q.x - wd * 0.5, q.y - hgt * 0.4, q.x, q.y - hgt * 0.65); c.quadraticCurveTo(q.x + wd * 0.5, q.y - hgt * 0.4, q.x + wd * 0.5, q.y); c.closePath(); c.fillStyle = '#ffe36b'; c.fill();
    }
  }
  for (const h of sim.holes) {
    const q = P3(h.x, h.y, LANE), life = h.t / h.max, grow = Math.min(1, (h.max - h.t) * 4, h.t * 3), R = h.R * z;
    // the reach of the pull, the accretion disk, and the dark middle
    const g = c.createRadialGradient(q.x, q.y, 0, q.x, q.y, R); g.addColorStop(0, `rgba(30,10,60,${0.55 * grow})`); g.addColorStop(0.55, `rgba(106,74,255,${0.18 * grow})`); g.addColorStop(1, 'rgba(106,74,255,0)');
    c.fillStyle = g; c.beginPath(); c.arc(q.x, q.y, R, 0, 6.3); c.fill();
    c.save(); c.translate(q.x, q.y); c.rotate(-t * 4); c.globalAlpha = grow;
    for (let k = 0; k < 4; k++) { c.rotate(Math.PI / 2); c.beginPath(); for (let j = 0; j < 24; j++) { const a = j * 0.16, rr = R * 0.75 * (1 - j / 26); c.lineTo(Math.cos(a) * rr, Math.sin(a) * rr * 0.6); } c.lineWidth = Math.max(2, z * 0.12); c.strokeStyle = k % 2 ? 'rgba(255,138,192,0.75)' : 'rgba(201,168,255,0.75)'; c.stroke(); }
    c.restore(); c.globalAlpha = 1;
    c.beginPath(); c.ellipse(q.x, q.y, z * 1.25 * grow, z * 0.35 * grow, -0.25, 0, 6.3); c.lineWidth = Math.max(3, z * 0.18); c.strokeStyle = '#ffd23f'; c.stroke();
    c.beginPath(); c.arc(q.x, q.y, z * 0.55 * grow, 0, 6.3); c.fillStyle = '#05030f'; c.fill(); c.lineWidth = Math.max(2, z * 0.06); c.strokeStyle = '#c9a8ff'; c.stroke();
    void life;
  }
}
// the lowest point of a block, for drawing side faces bottom-up
function blockBottom(e) { const p = e.body.getPosition(), d = e.def, a = e.body.getAngle(), h = d.shape === 'circle' ? d.r : Math.abs(d.h / 2 * Math.cos(a)) + Math.abs(d.w / 2 * Math.sin(a)); return p.y - h; }
function drawEgg(c, e) { const p = e.body.getPosition(), z = cam.z, q = P3(p.x, p.y, LANE); c.save(); c.translate(q.x, q.y); c.scale(z, -z); c.rotate(e.body.getAngle()); const gr = c.createRadialGradient(-0.08, 0.1, 0.02, 0, 0, 0.27); gr.addColorStop(0, '#6a6a8a'); gr.addColorStop(1, '#1a1a2a'); c.beginPath(); c.arc(0, 0, 0.26, 0, 6.3); c.fillStyle = gr; c.fill(); c.lineWidth = 0.06; c.strokeStyle = INK; c.stroke(); c.beginPath(); c.arc(-0.08, 0.1, 0.07, 0, 6.3); c.fillStyle = '#fff'; c.fill(); c.restore(); }
// colourful ribbons behind flying commits
const trails = new Map();
function recordTrails(sim) {
  for (const cu of sim.cubes) { if (!cu.alive) continue; let tr = trails.get(cu.id); if (!tr) trails.set(cu.id, tr = { pts: [], col: CUBES[cu.type].color, dead: 0 }); const p = cu.body.getPosition(); tr.pts.push({ x: p.x, y: p.y }); if (tr.pts.length > 22) tr.pts.shift(); }
  for (const [id, tr] of trails) if (!sim.cubes.some(cu => cu.id === id && cu.alive)) { tr.pts.shift(); if (!tr.pts.length) trails.delete(id); }
}
function drawTrails(c) {
  const z = cam.z;
  for (const tr of trails.values()) {
    const n = tr.pts.length; if (n < 2) continue;
    for (let i = 1; i < n; i++) { const a = P3(tr.pts[i - 1].x, tr.pts[i - 1].y, LANE), b = P3(tr.pts[i].x, tr.pts[i].y, LANE), k = i / n; c.globalAlpha = k * 0.75; c.beginPath(); c.moveTo(a.x, a.y); c.lineTo(b.x, b.y); c.lineWidth = z * 0.32 * k; c.lineCap = 'round'; c.strokeStyle = tr.col; c.stroke(); c.lineWidth = z * 0.1 * k; c.strokeStyle = '#fff'; c.stroke(); }
    c.globalAlpha = 1;
  }
}

/* ---------------- slingshot: a forked branch with one prong at the back of the lane and one at the front ---------------- */
function slingTips(sl) { return { l: { x: sl.x - 0.3, y: sl.y + 0.12, d: LANE + 0.42 }, r: { x: sl.x + 0.3, y: sl.y + 0.08, d: LANE - 0.42 } }; }
function branch(c, a, b, w, col) { c.beginPath(); c.moveTo(a.x, a.y); c.lineTo(b.x, b.y); c.lineCap = 'round'; c.lineWidth = w; c.strokeStyle = INK; c.stroke(); c.lineWidth = w - Math.max(3, cam.z * 0.1); c.strokeStyle = col; c.stroke(); c.lineWidth = Math.max(1, w * 0.18); c.strokeStyle = 'rgba(255,255,255,0.25)'; c.beginPath(); c.moveTo(a.x - w * 0.15, a.y); c.lineTo(b.x - w * 0.15, b.y); c.stroke(); }
function drawSlingBack(c, sl) {
  const z = cam.z, base = P3(sl.x, 0, LANE), fork = P3(sl.x, sl.y - 0.55, LANE), tp = slingTips(sl);
  // a little rock pile at the foot, then the trunk and the back prong
  c.beginPath(); c.ellipse(base.x, base.y, z * 0.55, z * 0.16, 0, 0, 6.3); c.fillStyle = 'rgba(20,10,40,0.25)'; c.fill();
  branch(c, base, fork, z * 0.36, '#8c5a2b');
  const bt = P3(tp.l.x, tp.l.y, tp.l.d); branch(c, fork, bt, z * 0.28, '#7a4a22');
  c.beginPath(); c.arc(bt.x, bt.y, z * 0.15, 0, 6.3); c.fillStyle = '#7a4a22'; c.fill(); inkStroke(c, Math.max(2, z * 0.06));
}
function drawSlingFront(c, sl) {
  const z = cam.z, fork = P3(sl.x, sl.y - 0.55, LANE), tp = slingTips(sl), ft = P3(tp.r.x, tp.r.y, tp.r.d);
  branch(c, fork, ft, z * 0.3, '#c0803f');
  c.beginPath(); c.arc(ft.x, ft.y, z * 0.17, 0, 6.3); c.fillStyle = '#c0803f'; c.fill(); inkStroke(c, Math.max(2, z * 0.06));
  c.beginPath(); c.ellipse(fork.x, fork.y + z * 0.1, z * 0.2, z * 0.08, 0, 0, 6.3); c.fillStyle = '#5a2d55'; c.fill(); inkStroke(c, Math.max(1.5, z * 0.04));
}
// bands: the back band is drawn before the commit, the front band after it
function drawBands(c, sl, px, py, which) {
  const tp = slingTips(sl), z = cam.z, pouch = P3(px, py, LANE);
  c.lineCap = 'round'; c.lineJoin = 'round';
  for (const [t, col, w] of [[tp.l, '#5a2d55', 'back'], [tp.r, '#7a3c70', 'front']]) {
    if (which && which !== w) continue;
    const a = P3(t.x, t.y, t.d); c.beginPath(); c.moveTo(a.x, a.y); c.lineTo(pouch.x, pouch.y); c.lineWidth = z * 0.17; c.strokeStyle = INK; c.stroke(); c.lineWidth = z * 0.09; c.strokeStyle = col; c.stroke();
  }
  if (!which || which === 'front') { c.beginPath(); c.ellipse(pouch.x - z * 0.12, pouch.y, z * 0.16, z * 0.3, 0, 0, 6.3); c.fillStyle = '#4a2440'; c.fill(); inkStroke(c, Math.max(1.5, z * 0.04)); }
}

/* =====================================================================
   GAME: ties the simulation, camera, input, effects and HUD together
   ===================================================================== */
const G = {
  idx: 0, level: null, sim: null, mode: 'idle', paused: false, acc: 0, time: 0,
  aiming: false, pull: { x: 0, y: 0 }, anchor: { x: 0, y: 0 }, snap: 0, snapFrom: null,
  pan: null, free: false, introT: 0, zoomMode: 0, endT: 0, ended: false, hintT: 0, trailT: 0, lastStretch: 0,
  onEnd: null, ff: false, slow: 0, combo: { n: 0, t: -9 }, lastPath: null, path: [], kb: null,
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
  const left = sl.x - (Math.min(W, H) < 500 ? 7 : 5.5), right = Math.max(structureEnd(level) + 3, sl.x + 15);
  const z = clamp(W / (right - left), Math.min(W, H) < 500 ? 19 : 15, Math.min(H / 11, 80));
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
  G.aiming = false; G.snap = 0; G.pan = null; G.free = false; G.ended = false; G.endT = 0; G.zoomMode = 0; G.ff = false; G.slow = 0; G.combo = { n: 0, t: -9 }; G.lastPath = null; G.path = []; G.kb = null;
  parts.length = 0; trails.clear(); buildBg(G.level);
  const sl = G.sim.sling; G.anchor = { x: sl.x, y: sl.y }; G.pull = { x: sl.x, y: sl.y };
  G.view = aimView(G.level, sl); const z = G.view.z; cam.z = camT.z = z; cam.y = camT.y = groundCamY(z);
  G.introX = Math.max(G.view.x, G.view.end - W / (2 * z) + 3); cam.x = camT.x = G.introX; clampCam(cam, G.level); G.introT = calm() ? 0.3 : 1.9;
  // hud() writes HTML and custom level names come from shared links: escape them
  const name = String(G.level.name).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
  hud('hudLevel', G.custom ? name : `${i + 1}. ${name}`);
  $('#btnQuit').textContent = G.custom ? G.custom.backLabel : 'Level map';
  showHint(G.level.hint, 6);
  $('#hud').classList.add('on'); if (G.level.hint) $('#hint').classList.add('on');
  ammoSig = ''; say(`${G.custom ? '' : 'Level ' + (i + 1) + ': '}${G.level.name}. ${G.level.bugs.length} bugs, ${G.level.cubes.length} commits.`);
}
function stopLevel() { G.mode = 'idle'; $('#hud').classList.remove('on'); showHint(''); $('#btnAbility').classList.remove('on'); $('#btnFF').classList.remove('on'); }

/* ---------------- events -> effects ---------------- */
function shake(v) { if (PR().shake && !calm()) view.shake = Math.max(view.shake, v); }
function comboHit(x, y) {
  const now = G.time, cb = G.combo;
  if (now - cb.t < 0.9) cb.n++; else cb.n = 1; cb.t = now;
  if (cb.n === 3 || cb.n === 5 || cb.n === 8 || cb.n === 12 || cb.n === 20) { popText(x, y + 1.6, `COMBO ×${cb.n}`, '#ff5fa2', 0.8 * clamp(42 / cam.z, 1, 1.9)); SFX.combo(cb.n); }
}
function handleEvent(e) {
  const f = clamp(42 / cam.z, 1, 1.9);          // keep effects readable when the camera is zoomed out
  switch (e.type) {
    case 'launch': puff(e.x, e.y, 6, '#ffffff', 3, 0.35, 0.5); SFX.twang(); SFX.launch(); buzz(12); G.path = []; break;
    case 'hit': {
      const k = clamp(e.e / 60, 0.3, 2.2), ground = !e.a || !e.b;
      sparks(e.x, e.y, Math.round(3 + k * 4), '#ffe36b'); puff(e.x, e.y, 2, '#ffffffcc', 1.5, 0.25, 0.4);
      // things slamming into the stage kick up dust
      if (ground && e.y < 1.2) puff(e.x, Math.max(0.15, e.y), Math.round(3 + k * 3), bg && bg.th.kind === 'neon' ? 'rgba(160,140,255,0.6)' : 'rgba(225,205,170,0.85)', 2.5, 0.4, 0.7);
      shake(Math.min(0.5, e.e / 600)); if (e.e > 150) buzz(15);
      SFX.thud(e.b === 'stone' || e.a === 'stone' ? 'stone' : e.b === 'glass' || e.a === 'glass' ? 'glass' : 'wood', e.e); break;
    }
    case 'break': {
      const n = e.mat === 'glass' ? 16 : 10; debris(e.x, e.y, n, e.mat, e.mat === 'glass' ? 7 : 5, (e.mat === 'stone' ? 0.2 : 0.14) * f, 3);
      puff(e.x, e.y, 5, e.mat === 'stone' ? 'rgba(220,215,235,0.85)' : 'rgba(255,255,255,0.8)', 2.5, e.mat === 'stone' ? 0.7 : 0.5, 0.8); popText(e.x, e.y + 0.6, String(e.pts), '#fff', 0.55 * f); SFX.crack(e.mat); shake(0.25); comboHit(e.x, e.y); break;
    }
    case 'chip': popText(e.x, e.y + 0.4, String(e.pts), '#ffe9a8', 0.38 * f); break;
    case 'bugdie': {
      chunks(e.x, e.y, 14, ['#7bd96b', '#58b84a', '#b6f0a8'], 6, 0.13 * f, 3); puff(e.x, e.y, 5, 'rgba(210,255,200,0.7)', 2.5, 0.3 + e.r * 0.6, 0.6); sparks(e.x, e.y, 8, '#ffffff');
      ghostFx(e.x, e.y + 0.3, e.r * 0.9, e.size === 'king');
      popText(e.x, e.y + 0.9, String(e.pts), '#ffd23f', 0.7 * f); ringFx(e.x, e.y, 1.8 + e.r, '#b6f0a8'); SFX.bug(); shake(0.3); buzz(25); comboHit(e.x, e.y);
      const left = G.sim.bugsLeft; say(left ? `Bug squashed. ${left} left.` : 'Last bug squashed!');
      if (left === 0 && !calm()) G.slow = 0.9;          // the finishing blow plays in slow motion
      break;
    }
    case 'boom': {
      ringFx(e.x, e.y, e.R * 0.9, '#ffd23f'); groundRing(e.x, e.R * 1.2, '#fff3a0'); fire(e.x, e.y, e.big ? 18 : 10, e.big ? 0.9 : 0.6);
      smoke(e.x, e.y, e.big ? 14 : 8, e.big ? 1.4 : 1); sparks(e.x, e.y, e.big ? 26 : 14, '#ffcf4a');
      if (e.big && !calm()) { view.flash = 0.35; view.flashCol = '#fff3c8'; }
      shake(e.big ? 1.0 : 0.6); SFX.boom(e.big); buzz(e.big ? 70 : 40); break;
    }
    case 'dash': puff(e.x, e.y, 6, '#fff7b0', 2, 0.3, 0.4); sparks(e.x, e.y, 8, '#fff7b0'); ringFx(e.x, e.y, 1.2, '#ffd23f'); SFX.dash(); break;
    case 'split': puff(e.x, e.y, 6, '#bfe9ff', 2, 0.3, 0.4); sparks(e.x, e.y, 8, '#8fdcff'); ringFx(e.x, e.y, 1.2, '#3ec1ff'); SFX.split(); break;
    case 'drop': puff(e.x, e.y, 5, '#ffffff', 2, 0.3, 0.4); SFX.drop(); break;
    case 'slam': puff(e.x, e.y, 8, '#aaffdd', 3, 0.4, 0.5); sparks(e.x, e.y, 10, '#7dffcf'); SFX.slam(); break;
    case 'cubegone': puff(e.x, e.y, 5, 'rgba(255,255,255,0.8)', 2, 0.35, 0.5); break;
    case 'fireburst': ringFx(e.x, e.y, e.R, '#ff8a3d'); groundRing(e.x, e.R, '#ffcf4a'); fire(e.x, e.y, 22, 0.8); sparks(e.x, e.y, 16, '#ffcf4a'); debris(e.x, e.y, 8, 'glass', 6, 0.12, 3); SFX.fire(); shake(0.4); buzz(40); say('Fire! Wood is burning.'); break;
    case 'ignite': fire(e.x, e.y, 4, 0.4); if (Math.random() < 0.5) SFX.crackle(); break;
    case 'iceburst': ringFx(e.x, e.y, e.R, '#bfe9ff'); groundRing(e.x, e.R, '#ffffff'); for (let i = 0; i < many(18); i++) { const a = Math.random() * 6.28, s = 3 + Math.random() * 7; addP({ k: 'shard', x: e.x, y: e.y, vx: Math.cos(a) * s, vy: Math.sin(a) * s + 2, a: Math.random() * 6, va: (Math.random() - .5) * 12, r: 0.12 + Math.random() * 0.12, life: 1.2, t: 0, c: '#e8fbff' }); } puff(e.x, e.y, 10, 'rgba(230,250,255,0.9)', 3, 0.6, 0.9); SFX.ice(); shake(0.3); buzz(30); say('Frozen! Frozen blocks are brittle.'); break;
    case 'freeze': sparks(e.x, e.y, 4, '#ffffff'); break;
    case 'holeopen': ringFx(e.x, e.y, e.R, '#a06bff'); SFX.hole(); shake(0.5); buzz(60); say('Black hole! Everything nearby is pulled in.'); break;
    case 'holeclose': ringFx(e.x, e.y, 2.5, '#ffd23f'); puff(e.x, e.y, 10, 'rgba(201,168,255,0.85)', 4, 0.5, 0.7); sparks(e.x, e.y, 14, '#c9a8ff'); SFX.implode(); shake(0.5); break;
    case 'allbugs': SFX.pop(); break;
    case 'load': {
      const t = e.cube; if (!G.seenTip) G.seenTip = {};
      if (t && CUBES[t].ability && !(G.seenTip[t] || SAVE.tips[t])) { G.seenTip[t] = true; SAVE.tips[t] = true; saveGame(); showHint(`${CUBES[t].name}: ${CUBES[t].tip}`, 6); }
      if (G.path && G.path.length > 4) G.lastPath = G.path; G.path = []; G.ff = false; ammoSig = '';
      break;
    }
  }
}

/* ---------------- camera ---------------- */
function updateCamera(dt) {
  const sim = G.sim, z = G.view.z, L = G.level;
  camT.z = G.zoomMode === 1 ? clamp(Math.min(W / (L.width + 6), H / 14), 8, z) : z;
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
    if (!main) { let sx = 0, n = 0; for (const b of sim.bugs) if (b.alive) { sx += b.body.getPosition().x; n++; } if (n) camT.x = sx / n; camT.y = groundCamY(camT.z); }
  } else if (!G.free) {
    camT.x = G.zoomMode === 1 ? L.width / 2 : G.view.x; camT.y = groundCamY(camT.z); G.followX = undefined;
  }
  const k = Math.min(1, dt * (sim.state === 'flying' ? 6 : 4));
  clampCam(camT, L);
  cam.x += (camT.x - cam.x) * k; cam.y += (camT.y - cam.y) * k; cam.z += (camT.z - cam.z) * Math.min(1, dt * 5);
  view.shake = Math.max(0, view.shake - dt * 2.4); view.flash = Math.max(0, view.flash - dt * 1.6);
}

/* ---------------- main update ---------------- */
let ammoSig = '';
function update(dt) {
  dt = Math.min(dt, 0.05);
  bg && (bg.t += dt);
  if (G.mode !== 'play') { updateParts(dt); return; }
  if (G.paused) return;
  // slow motion for the finishing blow, fast forward while things settle
  const s = G.sim, flying = s.state === 'flying' || s.state === 'winning';
  if (G.slow > 0) G.slow -= dt;
  const scale = G.slow > 0 ? 0.3 : G.ff && flying ? 3 : 1;
  G.time += dt * scale;
  updateParts(dt * scale);
  G.acc += dt * scale; let n = 0; while (G.acc >= DT && n < 12) { s.step(); G.acc -= DT; n++; recordTrails(s); if (G.path && flying) { const m = s.cubes.find(c => c.alive && c.main); if (m && !m.hasHit) { const p = m.body.getPosition(); G.path.push({ x: p.x, y: p.y }); } } } if (n === 12) G.acc = 0;
  for (const e of s.drain()) handleEvent(e);
  // embers off burning wood, and bits of the scenery being sucked into a black hole
  if (!calm()) {
    for (const e of s.blocks) if (e.alive && e.burn && Math.random() < dt * 6) { const p = e.body.getPosition(); addP({ k: 'star', x: p.x + (Math.random() - 0.5) * (e.def.w || 0.6), y: p.y + 0.3, vx: (Math.random() - 0.5) * 1.5, vy: 2 + Math.random() * 2, a: 0, va: 4, r: 0.06, life: 0.9, t: 0, c: Math.random() < 0.5 ? '#ff8a3d' : '#ffd23f' }); if (Math.random() < dt * 4) smoke(p.x, p.y + 0.4, 1, 0.5); }
    for (const h of s.holes) for (let k = 0; k < 2; k++) if (Math.random() < dt * 30) { const a = Math.random() * 6.28, rr = h.R * (0.7 + Math.random() * 0.3); addP({ k: 'puff', x: h.x + Math.cos(a) * rr, y: h.y + Math.sin(a) * rr, vx: -Math.cos(a) * rr * 1.6, vy: -Math.sin(a) * rr * 1.6, r: 0.12, life: 0.6, t: 0, c: k ? 'rgba(201,168,255,0.85)' : 'rgba(255,138,192,0.8)' }); }
  }

  if (G.snap > 0) G.snap = Math.max(0, G.snap - dt);
  updateCamera(dt);
  if (G.hintT > 0) { G.hintT -= dt; if (G.hintT <= 0) showHint(''); }
  // end of level
  if ((s.state === 'won' || s.state === 'lost') && !G.ended) {
    G.endT += dt;
    if (G.endT > (s.state === 'won' ? 0.5 : 1.0)) { G.ended = true; if (G.onEnd) G.onEnd(s.state === 'won', s); }
  }
  // hud
  hud('hudScore', Math.round(s.score).toLocaleString('en-US'));
  const left = s.bugsLeft, total = s.bugs.length;
  hud('hudBugs', total <= 8 ? s.bugs.map(b => `<i class="${b.alive ? '' : 'gone'} ${b.size}"></i>`).join('') : `🐛 ${left}`);
  $('#hudBugs').setAttribute('aria-label', `${left} of ${total} bugs left`);
  syncAmmo();
  // the ability button: only while the commit you just fired can still use its trick
  const main = s.cubes.find(c => c.alive && c.main && !c.used && c.def.ability && (!c.hasHit || c.def.ability === 'boom'));
  const ab = $('#btnAbility'); ab.classList.toggle('on', s.state === 'flying' && !!main);
  if (main && ab._t !== main.type) { ab._t = main.type; ab.innerHTML = `<b>⚡</b><span>${ABILITY_NAME[main.def.ability]}</span>`; ab.setAttribute('aria-label', `${main.def.name}: ${ABILITY_NAME[main.def.ability]}`); }
  const ff = $('#btnFF'); ff.classList.toggle('on', flying); ff.classList.toggle('ff', G.ff);
}
const ABILITY_NAME = { dash: 'Speed boost', split: 'Split', boom: 'Detonate', drop: 'Drop bomb', slam: 'Slam', fire: 'Ignite', ice: 'Freeze', hole: 'Black hole' };
// the ammo row in the HUD: icons you can tap to put a different commit in the sling
const iconCache = {};
function syncAmmo() {
  const s = G.sim, sig = s.queue.join(',') + '|' + s.state;
  if (sig === ammoSig) return; ammoSig = sig;
  const box = $('#hudCubes'); box.textContent = '';
  s.queue.forEach((t, i) => {
    const b = document.createElement('button'); b.className = 'ammo' + (i === 0 && s.state === 'aim' ? ' cur' : '');
    b.appendChild((iconCache[t] || (iconCache[t] = makeIcon(t, 34))).cloneNode ? cloneIcon(t) : makeIcon(t, 34));
    b.title = i === 0 ? `${CUBES[t].name} is in the sling` : `Put ${CUBES[t].name} in the sling next (${i + 1})`;
    b.setAttribute('aria-label', b.title);
    b.onclick = () => swapAmmo(i);
    box.appendChild(b);
  });
}
function cloneIcon(t) { const src = iconCache[t], cv = document.createElement('canvas'); cv.width = src.width; cv.height = src.height; cv.style.width = src.style.width; cv.style.height = src.style.height; cv.getContext('2d').drawImage(src, 0, 0); return cv; }
function swapAmmo(i) {
  const s = G.sim; if (!s || s.state !== 'aim' || i <= 0 || i >= s.queue.length || G.aiming) return;
  const q = s.queue; [q[0], q[i]] = [q[i], q[0]]; SFX.swap(); ammoSig = '';
  puff(s.sling.x, s.sling.y, 5, CUBES[q[0]].color, 1.5, 0.25, 0.4);
  say(`${CUBES[q[0]].name} loaded. ${CUBES[q[0]].tip}`);
  if (CUBES[q[0]].ability) showHint(`${CUBES[q[0]].name}: ${CUBES[q[0]].tip}`, 4);
}

/* ---------------- drawing ---------------- */
function trajectory(c, sl, px, py, vx, vy) {
  const z = cam.z, long = PR().guide === 'long'; let n = 0;
  for (let t = 0.05; t < (long ? 4 : 2.6) && n < (long ? 44 : 26); t += 0.085, n++) {
    const x = px + vx * t, yy = py + vy * t - 0.5 * (G.sim ? G.sim.g : GRAVITY) * t * t;
    if (yy < 0.1) break;
    const q = P3(x, yy, LANE), N = long ? 48 : 30;
    c.globalAlpha = 1 - n / N; c.beginPath(); c.arc(q.x, q.y, Math.max(3, z * (0.14 - n * 0.003)), 0, 6.3); c.fillStyle = '#fff'; c.fill(); inkStroke(c, 2);
  }
  c.globalAlpha = 1;
}
// where your last shot went, so you can adjust
function drawLastPath(c) {
  const lp = G.lastPath; if (!lp || !PR().ghost) return;
  c.save(); c.setLineDash([3, 7]); c.lineWidth = 3; c.strokeStyle = 'rgba(255,255,255,0.65)'; c.lineCap = 'round'; c.beginPath();
  lp.forEach((p, i) => { const q = P3(p.x, p.y, LANE); i ? c.lineTo(q.x, q.y) : c.moveTo(q.x, q.y); }); c.stroke(); c.restore();
}
function render() {
  const c = cx; c.setTransform(DPR, 0, 0, DPR, 0, 0);
  if (G.mode === 'edit' && StackSmash.editor) { StackSmash.editor.render(c); return; }
  if (G.mode === 'menu') { drawMenuScene(c); return; }
  if (G.mode !== 'play' || !G.level) { c.clearRect(0, 0, W, H); return; }
  const sim = G.sim, L = G.level, t = G.time;
  c.save();
  if (view.shake > 0.01) c.translate((Math.random() - .5) * view.shake * 14, (Math.random() - .5) * view.shake * 14);
  drawBackground(c, L); drawGround(c, L);
  drawShadows(c, sim);
  // depth order: every side face first (lowest blocks first, so a block's sides cover the top of the one under it),
  // then the round things that sit in the middle of the lane, then every front face, which is nearest the camera
  for (const s of sim.statics) drawStatic(c, s, L, 1);
  const sl = sim.sling;
  drawSlingBack(c, sl);
  // the commits waiting their turn hop about next to the sling (tap one to load it)
  const waiting = sim.queue.slice(sim.state === 'aim' ? 1 : 0);
  for (let i = Math.min(waiting.length, 4) - 1; i >= 0; i--) {
    const def = CUBES[waiting[i]], hop = calm() ? 0 : Math.max(0, Math.sin(t * 3 + i * 1.7)) * 0.12, q = P3(sl.x - 1.6 - i * 0.95, def.h + hop, LANE + 0.6);
    c.save(); c.translate(q.x, q.y); c.scale(cam.z, -cam.z); drawCubeShape(c, waiting[i], def.h, t, { look: { x: 0.7, y: 0 }, blink: ((t + i) % 3.1) < 0.1 }); c.restore();
  }
  const lowFirst = sim.blocks.slice().sort((a, b) => blockBottom(a) - blockBottom(b));
  for (const b of lowFirst) drawBlock(c, b, 1);
  drawTrails(c);
  for (const b of sim.bugs) if (b.alive) drawBug(c, b, t);
  for (const e of sim.eggs) drawEgg(c, e);
  for (const cu of sim.cubes) if (cu.alive) drawCube(c, cu, t);
  for (const s of sim.statics) drawStatic(c, s, L, 2);
  for (const b of sim.blocks) drawBlock(c, b, 2);
  drawBurning(c, sim, t);
  // the commit in the sling
  if (sim.state === 'aim' && sim.queue.length && G.introT <= 0.3) {
    const type = sim.queue[0], def = CUBES[type];
    let px = G.anchor.x, py = G.anchor.y;
    if (G.aiming) { px = G.pull.x; py = G.pull.y; } else if (G.snap > 0) { const k = 1 - G.snap / 0.12; px = G.snapFrom.x + (G.anchor.x - G.snapFrom.x) * k; py = G.snapFrom.y + (G.anchor.y - G.snapFrom.y) * k; }
    drawLastPath(c);
    drawBands(c, sl, px, py, 'back');
    const q = P3(px, py, LANE), pl = Math.hypot(px - G.anchor.x, py - G.anchor.y) / MAX_PULL;
    c.save(); c.translate(q.x, q.y); c.scale(cam.z, -cam.z); if (G.aiming && !calm()) c.scale(1 - pl * 0.12, 1 + pl * 0.08); drawCubeShape(c, type, def.h, t, { look: { x: 0.8, y: 0.1 }, mood: 0 }); c.restore();
    drawBands(c, sl, px, py, 'front');
    if (G.aiming) { const vx = (G.anchor.x - px) * LAUNCH_K, vy = (G.anchor.y - py) * LAUNCH_K; trajectory(c, sl, px, py, vx, vy); }
  } else if (G.snap > 0 && G.snapFrom) {
    const k = 1 - G.snap / 0.12, px = G.snapFrom.x + (G.anchor.x - G.snapFrom.x) * k, py = G.snapFrom.y + (G.anchor.y - G.snapFrom.y) * k; drawBands(c, sl, px, py);
  } else drawBands(c, sl, sl.x, sl.y);
  drawSlingFront(c, sl);
  drawParts(c);
  drawAmbient(c, bg.th, bg.t);
  c.restore();
  if (view.flash > 0) { c.globalAlpha = view.flash; c.fillStyle = view.flashCol; c.fillRect(0, 0, W, H); c.globalAlpha = 1; }
  if (G.slow > 0) { c.globalAlpha = Math.min(0.35, G.slow); const vg = c.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.3, W / 2, H / 2, Math.max(W, H) * 0.7); vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(20,6,40,0.9)'); c.fillStyle = vg; c.fillRect(0, 0, W, H); c.globalAlpha = 1; }
}

/* =====================================================================
   UI: screens, world map, settings, input
   ===================================================================== */
const SCREENS = ['title', 'map', 'levels', 'intro', 'pause', 'end', 'settings'];
let settingsBack = 'title';
function show(id) { for (const s of SCREENS) $('#' + s).classList.toggle('on', s === id); const scr = $('#' + id); if (scr) { const f = scr.querySelector('[autofocus], .btn.mint, button'); if (f && document.activeElement !== f && !COARSE) setTimeout(() => f.focus({ preventScroll: true }), 30); } }
function hideAll() { for (const s of SCREENS) $('#' + s).classList.remove('on'); }
const fmtN = n => Math.round(n).toLocaleString('en-US');
function starRow(n, big) { let h = ''; for (let i = 0; i < 3; i++) h += `<span class="st${i < n ? ' on' : ''}${big ? ' big' : ''}" aria-hidden="true">★</span>`; return `<span class="sr-only">${n} of 3 stars</span>` + h; }
function starsFor(level, total) { return total >= level.stars[1] ? 3 : total >= level.stars[0] ? 2 : 1; }

/* ---------------- worlds and levels ----------------
   Two screens over a live backdrop: the canvas keeps drawing the chosen world's scenery (slowly panning) behind them.
   Level and world cards carry little 3D previews drawn with the same renderer as the game. */
const MENU = { world: 0, shown: -1, justUnlocked: -1 };
const worldLevels = wi => LEVELS.map((l, i) => i).filter(i => LEVELS[i].world === wi);
const worldStars = wi => worldLevels(wi).reduce((a, i) => a + starsOf(i), 0);
const worldOpen = wi => unlocked(worldLevels(wi)[0]);
const currentStop = () => { for (let i = 0; i < LEVELS.length; i++) if (!starsOf(i)) return i; return LEVELS.length - 1; };
// draw into another canvas for a moment by swapping the screen size, camera, backdrop and simulation
function withView(w, h, fn) {
  const keep = { W, H, x: cam.x, y: cam.y, z: cam.z, bg, sim: G.sim };
  W = w; H = h; G.sim = null;
  try { fn(); } finally { W = keep.W; H = keep.H; cam.x = keep.x; cam.y = keep.y; cam.z = keep.z; bg = keep.bg; G.sim = keep.sim; }
}
const fakeBody = d => ({ getPosition: () => ({ x: d.x, y: d.y }), getAngle: () => d.a || 0 });
// a level as it stands before the first shot: scenery, structure and bugs, framed on the structure
function drawLevelScene(c, level, w, h) {
  buildBg(level); bg.t = 4;
  let x0 = 1e9, x1 = -1e9, y1 = 2;
  for (const d of level.blocks.concat(level.bugs, level.statics)) { const hw = d.w ? d.w / 2 : d.r || BUGR(d); x0 = Math.min(x0, d.x - hw); x1 = Math.max(x1, d.x + hw); y1 = Math.max(y1, d.y + (d.h ? d.h / 2 : d.r || BUGR(d))); }
  const z = Math.min(w / (x1 - x0 + 5), h * 0.6 / (y1 + 1)); cam.z = z; cam.x = (x0 + x1) / 2 + 0.6; cam.y = groundCamY(z);
  drawBackground(c, level); drawGround(c, level);
  const statics = level.statics.map((d, i) => ({ def: d, body: fakeBody(d), id: i + 1 }));
  for (const e of statics) drawStatic(c, e, level, 1); for (const e of statics) drawStatic(c, e, level, 2);
  const blocks = level.blocks.map((d, i) => ({ def: d, body: fakeBody(d), mat: d.m, dmg: 0, T: 1, id: i + 1 }));
  for (const e of blocks) drawBlock(c, e, 1); for (const e of blocks) drawBlock(c, e, 2);
  level.bugs.forEach((d, i) => drawBug(c, { def: d, body: fakeBody(d), r: BUGR(d), size: d.k || 'med', dmg: 0, T: 1, id: i + 1, alive: true }, 2 + i));
}
const BUGR = d => (StackSmash.BUGS[d.k || 'med'] || StackSmash.BUGS.med).r;
const thumbCache = {};
function levelThumb(level, w, h) {
  const key = level.id + ':' + w + 'x' + h, d = Math.min(window.devicePixelRatio || 1, 2);
  let src = thumbCache[key];
  if (!src) {
    src = document.createElement('canvas'); src.width = Math.round(w * d); src.height = Math.round(h * d);
    const c = src.getContext('2d'); c.scale(d, d);
    withView(w, h, () => drawLevelScene(c, level, w, h));
    thumbCache[key] = src;
  }
  const cv = document.createElement('canvas'); cv.width = src.width; cv.height = src.height; cv.getContext('2d').drawImage(src, 0, 0);
  cv.setAttribute('aria-hidden', 'true'); return cv;
}
// the world grid
function renderWorlds() {
  const box = $('#worlds'); box.textContent = '';
  $('#mapStars').textContent = `${totalStars()} / ${LEVELS.length * 3}`;
  WORLDS.forEach((w, wi) => {
    const ids = worldLevels(wi), open = worldOpen(wi), got = worldStars(wi), max = ids.length * 3, boss = LEVELS[ids[ids.length - 1]];
    const card = document.createElement('button'); card.className = 'wcard' + (open ? '' : ' locked') + (got === max ? ' done' : ''); card.dataset.w = wi;
    card.setAttribute('role', 'listitem');
    card.setAttribute('aria-label', `World ${wi + 1}: ${w.name}. ${open ? `${got} of ${max} stars` : 'locked'}`);
    card.style.setProperty('--a', (w.mapSky || [])[0] || '#bff0ff'); card.style.setProperty('--b', (w.mapSky || [])[1] || '#9be07f');
    const pic = document.createElement('div'); pic.className = 'wpic'; pic.appendChild(levelThumb(boss, 340, 180)); card.appendChild(pic);
    const dots = ids.map(i => `<i class="s${starsOf(i)}${unlocked(i) ? '' : ' lk'}"></i>`).join('');
    card.insertAdjacentHTML('beforeend', `<span class="wno">WORLD ${wi + 1}</span>${LEVELS[ids[0]].gravity ? '<span class="wtag">low gravity</span>' : ''}
      <span class="wtxt"><b>${w.name}</b><small>${w.sub || ''}</small></span>
      <span class="wprog"><span class="bar"><i style="width:${got / max * 100}%"></i></span><em>★ ${got}/${max}</em></span><span class="wdots">${dots}</span>
      ${open ? '' : `<span class="wlock">🔒<small>Clear world ${wi} to unlock</small></span>`}`);
    card.onmouseenter = card.onfocus = () => setBackdrop(wi);
    card.onclick = () => { auInit(); if (!open) { SFX.stretch(0); card.classList.remove('shake'); void card.offsetWidth; card.classList.add('shake'); say(`World ${wi + 1} is locked. Clear world ${wi} first.`); return; } SFX.click(); openWorld(wi); };
    box.appendChild(card);
  });
}
function setBackdrop(wi) { MENU.world = wi; }
// the level grid of one world
function openWorld(wi, focusI) {
  wi = clamp(wi, 0, WORLDS.length - 1); if (G.mode === 'play') stopLevel(); MENU.world = wi; G.mode = 'menu'; show('levels');
  const w = WORLDS[wi], ids = worldLevels(wi), got = worldStars(wi);
  $('#lvNo').textContent = `WORLD ${wi + 1} OF ${WORLDS.length}`; $('#lvName').textContent = w.name; $('#lvSub').textContent = (w.sub || '') + (LEVELS[ids[0]].gravity ? ' · low gravity' : '');
  $('#lvStars').textContent = `${got} / ${ids.length * 3}`;
  $('#lvPrev').disabled = wi === 0; $('#lvNext').disabled = wi === WORLDS.length - 1;
  const grid = $('#lvGrid'); grid.textContent = '';
  const next = currentStop();
  ids.forEach((i, k) => {
    const l = LEVELS[i], un = unlocked(i), st = starsOf(i), best = SAVE.best[l.id];
    const card = document.createElement('button'); card.className = 'lcard' + (l.boss ? ' boss' : '') + (un ? '' : ' locked') + (i === next && un && !st ? ' next' : '') + (i === MENU.justUnlocked ? ' fresh' : '');
    card.dataset.i = i; card.setAttribute('role', 'listitem');
    card.setAttribute('aria-label', `Level ${i + 1}: ${l.name}${l.boss ? ', boss level' : ''}. ${un ? (st ? `${st} of 3 stars, best ${fmtN(best || 0)}` : 'not cleared yet') : 'locked'}`);
    const pic = document.createElement('div'); pic.className = 'lpic'; pic.appendChild(levelThumb(l, 300, 165)); card.appendChild(pic);
    card.insertAdjacentHTML('beforeend', `<span class="lno">${i + 1}</span>${l.boss ? '<span class="crown">👑</span>' : ''}
      <span class="ltxt"><b>${l.name}</b><span class="lst">${[0, 1, 2].map(s => `<i class="${s < st ? 'on' : ''}">★</i>`).join('')}</span>
      <small>${un ? (best ? `best ${fmtN(best)}` : 'not played yet') : '🔒 locked'}</small></span>
      <span class="lammo">${l.cubes.length} commits · ${l.bugs.length} bugs</span>`);
    card.onclick = () => { auInit(); if (!un) { SFX.stretch(0); card.classList.remove('shake'); void card.offsetWidth; card.classList.add('shake'); say('Locked. Clear the level before it first.'); return; } SFX.click(); openIntro(i); };
    grid.appendChild(card);
  });
  // the road: an svg behind the cards, and your commit standing at the level you're on
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); svg.setAttribute('class', 'roadsvg'); svg.setAttribute('aria-hidden', 'true'); grid.prepend(svg);
  const av = document.createElement('div'); av.className = 'roadav'; av.setAttribute('aria-hidden', 'true'); av.appendChild(makeIcon('cubey', 54)); grid.appendChild(av);
  const fresh = MENU.justUnlocked; MENU.justUnlocked = -1;
  layoutRoad();
  const here = ids.indexOf(fresh >= 0 ? fresh : ids.includes(next) ? next : (focusI != null && ids.includes(focusI) ? focusI : -1));
  if (fresh >= 0 && here > 0) { placeAvatar(here - 1); setTimeout(() => walkAvatar(here - 1, here), 450); }
  else if (here >= 0 || unlocked(ids[ids.length - 1])) placeAvatar(here >= 0 ? here : ids.length - 1);
  else { av.hidden = true; ROAD.at = null; }
  const target = grid.querySelector(focusI != null ? `[data-i="${focusI}"]` : '.lcard.next') || grid.querySelector('.lcard:not(.locked)');
  if (target) { if (!COARSE) setTimeout(() => target.focus({ preventScroll: true }), 40); setTimeout(() => target.scrollIntoView({ block: 'center', behavior: calm() ? 'auto' : 'smooth' }), 60); }
}
// where the stops go: a left-to-right wave on wide screens, a zig-zag down the page on narrow ones
const ROAD = { pts: [], lens: null, path: null };
function layoutRoad() {
  const grid = $('#lvGrid'); if (!grid) return;
  const cards = $$('.lcard', grid), n = cards.length, w = grid.clientWidth, wide = w >= 700;
  const cw = wide ? clamp(w / n * 0.92, 150, 210) : clamp(w * 0.42, 130, 190);
  cards.forEach(cd => { cd.style.width = cw + 'px'; });
  const ch = Math.max(...cards.map(cd => cd.offsetHeight)) || cw * 0.55 + 90, step = wide ? 0 : ch * 0.86 + 20, top = ch / 2 + 50;
  const h = wide ? clamp(ch * 2 + 170, 460, 660) : top + (n - 1) * step + ch / 2 + 30;
  grid.style.height = h + 'px';
  ROAD.pts = cards.map((cd, i) => wide
    ? { x: w * (0.5 / n + i / n), y: (i % 2 ? h - ch / 2 - 20 : top) }
    : { x: w * (i % 2 ? 0.73 : 0.27), y: top + i * step });
  cards.forEach((cd, i) => { cd.style.left = ROAD.pts[i].x + 'px'; cd.style.top = ROAD.pts[i].y + 'px'; });
  ROAD.lift = ch / 2;
  // a smooth road through every stop, running in from the edge and out the other side
  const P = ROAD.pts, ext = wide ? [{ x: -40, y: P[0].y }].concat(P, [{ x: w + 40, y: P[n - 1].y }]) : [{ x: P[0].x, y: -40 }].concat(P, [{ x: P[n - 1].x, y: h + 40 }]);
  let d = `M ${ext[0].x} ${ext[0].y}`;
  for (let i = 0; i < ext.length - 1; i++) { const p0 = ext[Math.max(0, i - 1)], p1 = ext[i], p2 = ext[i + 1], p3 = ext[Math.min(ext.length - 1, i + 2)]; d += ` C ${p1.x + (p2.x - p0.x) / 6} ${p1.y + (p2.y - p0.y) / 6}, ${p2.x - (p3.x - p1.x) / 6} ${p2.y - (p3.y - p1.y) / 6}, ${p2.x} ${p2.y}`; }
  const svg = $('.roadsvg', grid); svg.setAttribute('viewBox', `0 0 ${w} ${h}`); svg.setAttribute('width', w); svg.setAttribute('height', h);
  svg.innerHTML = `<path d="${d}" fill="none" stroke="#2a1450" stroke-width="54" stroke-linecap="round" stroke-linejoin="round"/>
    <path d="${d}" fill="none" stroke="#f5deb0" stroke-width="40" stroke-linecap="round" stroke-linejoin="round"/>
    <path d="${d}" fill="none" stroke="#e8c88c" stroke-width="40" stroke-linecap="round" stroke-dasharray="1 30" opacity=".9"/>
    <path id="roadLine" d="${d}" fill="none" stroke="#c99a5a" stroke-width="4" stroke-linecap="round" stroke-dasharray="3 16"/>`;
  ROAD.path = $('#roadLine', svg); ROAD.lens = null;
  if (ROAD.at != null) placeAvatar(ROAD.at);
}
function roadLen(i) {
  if (!ROAD.path || !ROAD.path.getTotalLength) return 0;
  if (!ROAD.lens) { const total = ROAD.path.getTotalLength(); ROAD.lens = []; let from = 0; for (const p of ROAD.pts) { let best = from, bd = 1e9; for (let l = from; l <= total; l += 5) { const q = ROAD.path.getPointAtLength(l), dd = Math.hypot(q.x - p.x, q.y - p.y); if (dd < bd) { bd = dd; best = l; } } ROAD.lens.push(best); from = best; } }
  return ROAD.lens[i] || 0;
}
function avatarAt(x, y) { const av = $('#lvGrid .roadav'); if (av) { av.style.left = x + 'px'; av.style.top = (y - (ROAD.lift || 0)) + 'px'; } }
function placeAvatar(i) { ROAD.at = i; const p = ROAD.pts[i]; if (!p) return; const q = ROAD.path && ROAD.path.getPointAtLength ? ROAD.path.getPointAtLength(roadLen(i)) : p; avatarAt(q.x, q.y); }
function walkAvatar(from, to) {
  try {
    const l0 = roadLen(from), l1 = roadLen(to); if (calm() || l1 <= l0) throw 0;
    const t0 = performance.now(), dur = 900 + (l1 - l0) * 1.1;
    (function step(now) { const k = Math.min(1, (now - t0) / dur), e = k * k * (3 - 2 * k), q = ROAD.path.getPointAtLength(l0 + (l1 - l0) * e); avatarAt(q.x, q.y); if (k < 1) requestAnimationFrame(step); else { ROAD.at = to; SFX.pop(); } })(t0);
  } catch (e) { placeAvatar(to); }
}
addEventListener('resize', () => { if ($('#levels').classList.contains('on')) layoutRoad(); });
function openWorlds() { stopLevel(); G.mode = 'menu'; renderWorlds(); show('map'); const card = $(`#worlds .wcard[data-w="${MENU.world}"]`); if (card && !COARSE) setTimeout(() => card.focus({ preventScroll: true }), 40); if (card) card.scrollIntoView({ block: 'nearest' }); }
// back from a level: straight to that world's levels, with the next level popping in if you just unlocked it
function openMap(walkFrom) {
  stopLevel(); G.mode = 'menu';
  const cur = currentStop();
  if (walkFrom !== undefined && walkFrom < cur) MENU.justUnlocked = cur;
  const wi = walkFrom !== undefined ? LEVELS[Math.min(cur, LEVELS.length - 1)].world : G.idx != null && LEVELS[G.idx] ? LEVELS[G.idx].world : LEVELS[cur].world;
  openWorld(wi, walkFrom !== undefined ? cur : G.idx);
}
$('#btnMapBack').onclick = () => { SFX.click(); G.mode = 'idle'; show('title'); };
$('#btnLvBack').onclick = () => { SFX.click(); openWorlds(); };
$('#lvPrev').onclick = () => { SFX.click(); openWorld(MENU.world - 1); };
$('#lvNext').onclick = () => { SFX.click(); openWorld(MENU.world + 1); };
// keyboard: arrows move through a grid of cards, [ and ] change world, Esc goes back
function gridNav(e, sel) {
  const cards = $$(sel), i = cards.indexOf(document.activeElement); if (i < 0) return false;
  const cols = Math.max(1, Math.round(cards[0].parentNode.clientWidth / (cards[0].offsetWidth + 12)));
  const d = { ArrowRight: 1, ArrowLeft: -1, ArrowDown: cols, ArrowUp: -cols }[e.key]; if (!d) return false;
  const n = cards[clamp(i + d, 0, cards.length - 1)]; if (n) { e.preventDefault(); n.focus(); n.scrollIntoView({ block: 'nearest' }); } return true;
}
addEventListener('keydown', e => {
  if ($('#map').classList.contains('on')) { if (e.key === 'Escape') $('#btnMapBack').onclick(); else gridNav(e, '#worlds .wcard'); }
  else if ($('#levels').classList.contains('on')) {
    if (e.key === 'Escape') $('#btnLvBack').onclick();
    else if (e.key === '[' || e.key === 'PageUp') { if (MENU.world > 0) openWorld(MENU.world - 1); }
    else if (e.key === ']' || e.key === 'PageDown') { if (MENU.world < WORLDS.length - 1) openWorld(MENU.world + 1); }
    else { const cards = $$('#lvGrid .lcard'), i = cards.indexOf(document.activeElement), d = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key]; if (i >= 0 && d) { e.preventDefault(); const n = cards[clamp(i + d, 0, cards.length - 1)]; n.focus(); n.scrollIntoView({ block: 'nearest' }); } }

  }
});
// the live backdrop behind the menus: the world's scenery, slowly drifting past
function drawMenuScene(c) {
  const w = MENU.world, ids = worldLevels(w), level = LEVELS[ids[0]];
  if (MENU.shown !== w || !bg) { buildBg(level); MENU.shown = w; }
  const z = clamp(H / 12, 24, 70); cam.z = z; cam.y = groundCamY(z); cam.x = 8 + (bg.t * 0.7) % 40;
  drawBackground(c, level); drawGround(c, level);
  drawAmbient(c, bg.th, bg.t);
}

/* ---------------- level intro / pause / end ---------------- */
let introIdx = 0;
function openIntro(i) {
  G.custom = null; introIdx = i; const l = LEVELS[i];
  showIntro(l, `${i + 1}. ${l.name}`, () => play(introIdx), () => openWorld(l.world, i));
}
function showIntro(l, title, onPlay, onBack, extra) {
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
function resumeGame() { G.paused = false; hideAll(); cvs.focus({ preventScroll: true }); }
$('#btnPause').onclick = () => { SFX.click(); pauseGame(); };
$('#btnResume').onclick = () => { SFX.click(); resumeGame(); };
$('#btnRestart').onclick = () => { SFX.click(); hideAll(); startLevel(G.idx); };
$('#btnRestart2').onclick = () => { SFX.click(); hideAll(); startLevel(G.idx); };
$('#btnQuit').onclick = () => { SFX.click(); G.paused = false; if (G.custom) { stopLevel(); G.custom.back(); } else openMap(); };
$('#btnZoom').onclick = () => { SFX.click(); G.zoomMode = G.zoomMode === 1 ? 0 : 1; G.free = false; G.introT = 0; };
$('#btnSnd').onclick = () => { AU.on = !AU.on; SAVE.sound = AU.on; saveGame(); syncSound(); auInit(); if (AU.on) SFX.click(); };
$('#btnAbility').onclick = e => { e.stopPropagation(); if (G.sim && G.sim.tap()) buzz(15); };
$('#btnFF').onclick = e => { e.stopPropagation(); G.ff = !G.ff; SFX.click(); };
function syncSound() { for (const b of $$('.sndbtn')) { b.textContent = AU.on ? '🔊' : '🔇'; b.setAttribute('aria-pressed', String(AU.on)); } }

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
  $('#endBreak').innerHTML = win ? `<div>Smashing <b>${fmtN(sim.score)}</b></div><div>${sim.queue.length} spare commit${sim.queue.length === 1 ? '' : 's'} <b>+${fmtN(sim.bonus)}</b></div><div>${sim.stats.blocks} blocks broken · ${sim.shots} shot${sim.shots === 1 ? '' : 's'}</div>` : `<div>${sim.bugsLeft} bug${sim.bugsLeft === 1 ? '' : 's'} left</div>`;
  if (note) $('#endBreak').innerHTML += `<div class="endnote">${note}</div>`;
  const hasNext = win && !G.custom && G.idx < LEVELS.length - 1;
  $('#btnNext').style.display = hasNext ? '' : 'none';
  $('#btnNext').onclick = () => { SFX.click(); openIntro(G.idx + 1); };
  $('#btnRetry').onclick = () => { SFX.click(); hideAll(); startLevel(G.idx); };
  $('#btnMap').textContent = G.custom ? G.custom.backLabel : 'Map';
  $('#btnMap').onclick = () => { SFX.click(); if (G.custom) { stopLevel(); G.custom.back(); } else openMap(walkFrom); };
  show('end'); ($(hasNext ? '#btnNext' : '#btnRetry')).focus({ preventScroll: true });
  say(win ? `Level cleared with ${stars} star${stars === 1 ? '' : 's'}. Score ${fmtN(sim.total)}.${record ? ' New record!' : ''}` : `Out of commits. ${sim.bugsLeft} bugs survived.`);
  if (win) {
    const total = Math.round(sim.total), t0 = performance.now();
    (function count(now) { const k = Math.min(1, (now - t0) / 1100); $('#endScore').textContent = fmtN(total * (1 - Math.pow(1 - k, 3))); if (k < 1) requestAnimationFrame(count); })(t0);
    for (let i = 0; i < stars; i++) setTimeout(() => { $$('#endStars .st')[i].classList.add('on', 'pop'); SFX.star(i); }, 500 + i * 450);
  }
}

/* ---------------- settings ---------------- */
function openSettings(from) {
  settingsBack = from; const p = PR();
  $('#setVol').value = Math.round(p.vol * 100); $('#setVolOut').textContent = Math.round(p.vol * 100) + '%';
  for (const el of $$('#settings [data-pref]')) {
    const k = el.dataset.pref;
    if (el.type === 'checkbox') el.checked = el.dataset.val ? p[k] === el.dataset.val : !!p[k];
  }
  show('settings');
}
function closeSettings() { saveGame(); applyPrefs(); if (settingsBack === 'pause') show('pause'); else show('title'); }
function applyPrefs() { document.documentElement.classList.toggle('contrast', !!PR().contrast); document.documentElement.classList.toggle('calm', calm()); setVolume(); }
$('#setVol').oninput = e => { PR().vol = +e.target.value / 100; $('#setVolOut').textContent = e.target.value + '%'; setVolume(); };
$('#setVol').onchange = () => { auInit(); SFX.click(); saveGame(); };
for (const el of $$('#settings [data-pref]')) el.onchange = () => {
  const k = el.dataset.pref; PR()[k] = el.dataset.val ? (el.checked ? el.dataset.val : el.dataset.off) : el.checked;
  saveGame(); applyPrefs(); SFX.click();
};
$('#btnSettingsDone').onclick = () => { SFX.click(); closeSettings(); };
$('#btnSettings').onclick = () => { auInit(); SFX.click(); openSettings('title'); };
$('#btnSettings2').onclick = () => { SFX.click(); openSettings('pause'); };

/* ---------------- input ---------------- */
const ptr = { id: null, x: 0, y: 0, sx: 0, sy: 0, moved: false, mode: null, ax: 0, ay: 0 };
const s2wx = sx => (sx - W / 2) / cam.z + cam.x, s2wy = sy => (H * 0.5 - sy) / cam.z + cam.y;
// screen -> world on the plane the sling sits in (the middle of the lane)
const s2wl = (x, y) => ({ x: s2wx(x - DX * LANE * cam.z), y: s2wy(y + DY * LANE * cam.z) });
cvs.addEventListener('pointerdown', e => {
  if (G.mode !== 'play' || G.paused || G.ended) return;
  auInit(); e.preventDefault(); try { cvs.setPointerCapture(e.pointerId); } catch (err) { /* ok */ }
  const r = cvs.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top, sim = G.sim;
  ptr.id = e.pointerId; ptr.sx = ptr.x = x; ptr.sy = ptr.y = y; ptr.moved = false; ptr.mode = null; G.kb = null;
  if (sim.state === 'aim' && sim.queue.length && G.introT <= 0.4) {
    // tapping one of the commits waiting by the sling loads it
    const waiting = sim.queue.slice(1);
    for (let i = 0; i < Math.min(waiting.length, 4); i++) { const def = CUBES[waiting[i]], q = P3(sim.sling.x - 1.6 - i * 0.95, def.h, LANE + 0.6); if (Math.hypot(x - q.x, y - q.y) < Math.max(22, def.h * cam.z * 1.3)) { swapAmmo(i + 1); ptr.mode = 'none'; return; } }
    const a = P3(G.anchor.x, G.anchor.y, LANE);
    if (Math.hypot(x - a.x, y - a.y) < Math.max(70, cam.z * 2.6)) { ptr.mode = 'aim'; ptr.rel = false; G.aiming = true; movePull(x, y); return; }
    // drag anywhere: the pull follows your finger from wherever you started
    if (PR().anywhere) { ptr.mode = 'aim'; ptr.rel = true; ptr.ax = x; ptr.ay = y; G.aiming = true; movePull(x, y); return; }
  }
  ptr.mode = 'pan';
});
function movePull(x, y) {
  const an = G.anchor; let dx, dy;
  if (ptr.rel) { dx = (x - ptr.ax) / cam.z; dy = -(y - ptr.ay) / cam.z; const amp = Math.max(1, 110 / (MAX_PULL * cam.z)); dx *= amp; dy *= amp; }
  else { const w = s2wl(x, y), amp = Math.max(1, 110 / (MAX_PULL * cam.z)); dx = (w.x - an.x) * amp; dy = (w.y - an.y) * amp; }
  setPull(dx, dy);
}
function setPull(dx, dy) {
  const an = G.anchor, len = Math.hypot(dx, dy);
  if (len > MAX_PULL) { dx *= MAX_PULL / len; dy *= MAX_PULL / len; }
  let px = an.x + dx, py = an.y + dy;
  px = Math.min(px, an.x - 0.12); py = Math.max(py, 0.55);
  G.pull.x = px; G.pull.y = py;
  const pl = Math.hypot(px - an.x, py - an.y);
  if (pl - G.lastStretch > 0.25 || G.lastStretch - pl > 0.25) { G.lastStretch = pl; SFX.stretch(pl / MAX_PULL); }
}
function fire() {
  G.aiming = false; const an = G.anchor, pl = Math.hypot(G.pull.x - an.x, G.pull.y - an.y);
  G.snapFrom = { x: G.pull.x, y: G.pull.y }; G.snap = 0.12;
  if (pl > 0.4) {
    const vx = (an.x - G.pull.x) * LAUNCH_K, vy = (an.y - G.pull.y) * LAUNCH_K;
    G.free = false; G.sim.launch(G.pull.x, G.pull.y, vx, vy); G.hintDone = true; showHint(''); G.kb = null; return true;
  }
  return false;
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
    // a quick tap on a relative drag is not a shot
    if (cancel || (ptr.rel && !ptr.moved)) { G.aiming = false; G.snapFrom = { x: G.pull.x, y: G.pull.y }; G.snap = 0.12; }
    else fire();
  } else if (ptr.mode === 'pan' && !ptr.moved && !cancel) {
    if (G.sim.state === 'flying' && G.sim.tap()) buzz(15);
  }
  ptr.mode = null;
}
cvs.addEventListener('pointerup', e => endPtr(e, false));
cvs.addEventListener('pointercancel', e => endPtr(e, true));
cvs.addEventListener('wheel', e => { if (G.mode !== 'play') return; e.preventDefault(); G.zoomMode = e.deltaY > 0 ? 1 : 0; }, { passive: false });
// keyboard aiming: arrows set the angle and the power, Space or Enter fires; during a flight they trigger the commit's trick
function kbAim(dAng, dPow) {
  const s = G.sim; if (s.state !== 'aim' || !s.queue.length || G.introT > 0.4) return;
  if (!G.kb) { G.kb = { ang: 0.62, pow: 0.7 }; showHint('← → angle · ↑ ↓ power · Space to fire · Esc to cancel', 5); }
  G.kb.ang = clamp(G.kb.ang + dAng, -0.6, 1.45); G.kb.pow = clamp(G.kb.pow + dPow, 0.2, 1);
  G.aiming = true; setPull(-Math.cos(G.kb.ang) * G.kb.pow * MAX_PULL, -Math.sin(G.kb.ang) * G.kb.pow * MAX_PULL);
}
addEventListener('keydown', e => {
  if (G.mode !== 'play') return;
  if ($('#settings').classList.contains('on')) { if (e.key === 'Escape') closeSettings(); return; }
  const step = e.shiftKey ? 0.01 : 0.04;
  if (e.key === 'ArrowLeft') { e.preventDefault(); if (!G.paused) kbAim(step, 0); }
  else if (e.key === 'ArrowRight') { e.preventDefault(); if (!G.paused) kbAim(-step, 0); }
  else if (e.key === 'ArrowUp') { e.preventDefault(); if (!G.paused) kbAim(0, step); }
  else if (e.key === 'ArrowDown') { e.preventDefault(); if (!G.paused) kbAim(0, -step); }
  else if (e.key === ' ' || e.key === 'Enter') {
    if (G.paused || document.activeElement && document.activeElement.tagName === 'BUTTON' && document.activeElement !== cvs) return;
    e.preventDefault();
    if (G.sim.state === 'aim' && G.kb) fire(); else if (G.sim.state === 'flying' && G.sim.tap()) buzz(15);
  }
  else if (e.key === 'Escape') { if (G.kb) { G.kb = null; G.aiming = false; showHint(''); } else G.paused ? resumeGame() : pauseGame(); }
  else if (e.key === 'p' || e.key === 'P') { G.paused ? resumeGame() : pauseGame(); }
  else if (e.key === 'r' || e.key === 'R') { if (!G.paused) { hideAll(); startLevel(G.idx); } }
  else if (e.key === 'z' || e.key === 'Z') $('#btnZoom').onclick();
  else if (e.key === 'f' || e.key === 'F') { if (G.sim.state === 'flying' || G.sim.state === 'winning') { G.ff = !G.ff; } }
  else if (/^[2-9]$/.test(e.key)) swapAmmo(+e.key - 1);
});
addEventListener('resize', onResize);
addEventListener('blur', () => { pauseGame(); });
document.addEventListener('visibilitychange', () => { if (document.hidden) pauseGame(); });

/* ---------------- projectile icons, listed like an array: [ icon, icon, icon ] ---------------- */
function makeIcon(type, px) {
  const cv = document.createElement('canvas'), d = Math.min(window.devicePixelRatio || 1, 2), R = CUBES[type].h * 1.04;
  cv.width = cv.height = Math.round(px * d); cv.style.width = cv.style.height = px + 'px';
  const c = cv.getContext('2d'); c.scale(d, d);
  const z = 0.26 * px / R, keep = cam.z;
  cam.z = z; c.translate(px / 2, px * 0.69); c.scale(z, -z); drawCubeShape(c, type, CUBES[type].h, 0, { look: { x: 0.55, y: 0.1 } }); cam.z = keep;
  return cv;
}
function buildRoster(box, types, px, interactive) {
  box.textContent = '';
  const mk = (cls, txt) => { const s = document.createElement('span'); s.className = cls; s.textContent = txt; s.setAttribute('aria-hidden', 'true'); return s; };
  box.appendChild(mk('br', '['));
  types.forEach((t, i) => {
    const cv = makeIcon(t, px); cv.dataset.type = t; cv.title = CUBES[t].name;
    cv.setAttribute('aria-label', interactive ? `${CUBES[t].name}: ${CUBES[t].tip}` : CUBES[t].name); cv.setAttribute('role', interactive ? 'button' : 'img');
    if (interactive) cv.tabIndex = 0;
    box.appendChild(cv);
    if (i < types.length - 1) box.appendChild(mk('cm', ','));
  });
  box.appendChild(mk('br', ']'));
}
function initRoster() {
  const types = Object.keys(CUBES), cap = $('#rosterCap'), def = `ammo.size() = ${types.length}  ·  tap one to meet it`;
  buildRoster($('#roster'), types, window.innerWidth < 520 ? 60 : 96, true); cap.textContent = def;
  const sayCap = t => { cap.textContent = `${CUBES[t].name}: ${CUBES[t].tip}`; };
  for (const cv of $$('#roster canvas')) {
    const t = cv.dataset.type;
    cv.addEventListener('mouseenter', () => sayCap(t)); cv.addEventListener('focus', () => sayCap(t));
    cv.addEventListener('mouseleave', () => { cap.textContent = def; });
    cv.addEventListener('click', () => { sayCap(t); auInit(); SFX.pop(); cv.classList.remove('pulse'); void cv.offsetWidth; cv.classList.add('pulse'); });
    cv.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); cv.click(); } });
  }
}

/* ---------------- title + boot ---------------- */
$('#btnPlay').onclick = () => { auInit(); SFX.click(); MENU.world = LEVELS[currentStop()].world; openWorlds(); };
$('#btnReset').onclick = () => { if (confirm('Erase all advanced.smash progress? (stack.smash is not affected)')) { SAVE.stars = {}; SAVE.best = {}; SAVE.tips = {}; SAVE.last = 0; saveGame(); SFX.click(); $('#titleStars').textContent = ''; } };
for (const b of $$('.sndbtn')) b.onclick = $('#btnSnd').onclick;
let lastT = 0;
function frame(now) {
  const dt = (now - lastT) / 1000; lastT = now;
  update(dt > 0 && dt < 1 ? dt : 0.016); render();
  requestAnimationFrame(frame);
}
function boot() {
  loadGame(); AU.on = SAVE.sound; syncSound(); applyPrefs(); resize(); initRoster(); show('title');
  $('#titleStars').textContent = totalStars() ? `★ ${totalStars()} / ${LEVELS.length * 3}` : '';
  requestAnimationFrame(t => { lastT = t; requestAnimationFrame(frame); });
}

// what js/editor.js (and debugging from the console) gets to use
StackSmash.ui = {
  G, cam, camT, cvs, cx, W: () => W, H: () => H, w2x, w2y, THEMES, INK, rng, bgState: () => bg,
  buildBg, drawBackground, drawGround, drawStatic, drawBlock, drawBug, drawSlingBack, drawSlingFront, drawBands, drawCubeShape,
  makeIcon, buildRoster, groundCamY, clampCam, rrect, starRow, fmt: fmtN, show, hideAll, SCREENS,
  startLevel, stopLevel, play, showIntro, openMap, SAVE, saveGame, SFX, auInit,
};
window.__SS = Object.assign({ LEVELS, Sim, update, render, openIntro, parts, handleEvent, boot, openWorlds, openWorld, levelThumb, G, startLevel, MENU, CUBES, resize, swapAmmo, openSettings, kbAim, fire }, StackSmash.ui);
boot();
})();
