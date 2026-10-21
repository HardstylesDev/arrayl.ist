/* craft.wars game: audio, the diorama renderer, camera, input, effects, screens and the workshop.
   Needs js/core.js and js/levels.js loaded first. The look follows advanced.smash: ink outlines, chunky shapes,
   and a little stage seen from the front and slightly above. */
(function () {
"use strict";
const { DT, clamp, WEAPONS, PLAYER_WEAPONS, BOTS, CRAFTS, Sim, WORLDS, LEVELS, HEAD } = CraftWars;
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
const pick = a => a[(Math.random() * a.length) | 0];
const COARSE = typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches;

/* =====================================================================
   SAVE: every game on arrayl.ist shares the domain's storage, so this one owns ONE key
   ===================================================================== */
const SAVE_KEY = 'arrayl.ist:craftwars:save:v1';
const PREF0 = { vol: 0.8, shake: true, motion: 'full', contrast: false, guide: 'short', ghost: true, haptics: true, quality: 'auto', autoQ: '', gfx: null, showFps: false };
// graphics: a preset fills in the individual switches (res: sharp/normal/low, fps cap, effects on or off, parts 0-3).
// 'auto' starts from a preset and steps down by itself if the frame rate stays low; touching a switch makes it 'custom'.
const PRESETS = {
  high:   { res: 'sharp',  fps: 60, bg: 0,  rays: true,  shadows: true,  sealife: true,  scenery: true,  weather: true,  parts: 3 },
  medium: { res: 'normal', fps: 60, bg: 30, rays: false, shadows: true,  sealife: true,  scenery: true,  weather: true,  parts: 2 },
  low:    { res: 'normal', fps: 60, bg: 20, rays: false, shadows: false, sealife: false, scenery: true,  weather: false, parts: 1 },
  perf:   { res: 'low',    fps: 30, bg: 10, rays: false, shadows: false, sealife: false, scenery: false, weather: false, parts: 0 },
};
const QORDER = ['perf', 'low', 'medium', 'high'];
const fresh = () => ({ credits: 0, stars: {}, best: {}, owned: { grenade: false, rocket: false }, tier: 0, tips: {}, seen: {}, sound: true, prefs: {}, stats: { ko: 0, overboard: 0, earned: 0, wins: 0 } });
let SAVE = fresh();
function loadGame() {
  try {
    const o = JSON.parse(localStorage.getItem(SAVE_KEY) || 'null');
    if (o && typeof o === 'object') {
      SAVE.credits = Number.isFinite(o.credits) ? Math.max(0, Math.round(o.credits)) : 0;
      for (const k of ['stars', 'best', 'tips', 'stats', 'seen']) if (o[k] && typeof o[k] === 'object') SAVE[k] = Object.assign(SAVE[k], o[k]);
      if (o.owned && typeof o.owned === 'object') SAVE.owned = { grenade: !!o.owned.grenade, rocket: !!o.owned.rocket };
      SAVE.tier = clamp(o.tier | 0, 0, CRAFTS.length - 1);
      SAVE.sound = o.sound !== false;
      if (o.prefs && typeof o.prefs === 'object') SAVE.prefs = o.prefs;
    }
  } catch (e) { /* private mode or a broken save: start fresh */ }
  SAVE.prefs = Object.assign({}, PREF0, SAVE.prefs);
}
function saveGame() { try { localStorage.setItem(SAVE_KEY, JSON.stringify(SAVE)); } catch (e) { /* storage unavailable */ } }
const PR = () => SAVE.prefs;
const calm = () => PR().motion === 'reduced';
const autoStart = () => COARSE ? 'medium' : 'high';
const qName = () => PR().quality === 'auto' ? (PR().autoQ || autoStart()) : PR().quality;
const F = () => PR().quality === 'custom' && PR().gfx ? PR().gfx : PRESETS[qName()] || PRESETS.medium;
const starsOf = i => SAVE.stars[i + 1] || 0;
const unlocked = i => i === 0 || starsOf(i - 1) > 0;
const totalStars = () => LEVELS.reduce((a, l, i) => a + starsOf(i), 0);
const buzz = ms => { if (PR().haptics && navigator.vibrate && !(navigator.userActivation && !navigator.userActivation.hasBeenActive)) try { navigator.vibrate(ms); } catch (e) { /* not allowed */ } };
let srT = 0; function say(text) { const el = $('#sr'); if (!el) return; el.textContent = ''; clearTimeout(srT); srT = setTimeout(() => { el.textContent = text; }, 40); }
const fmtN = n => Math.round(n).toLocaleString('en-US');

/* =====================================================================
   AUDIO: a tiny synth, no sound files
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
  deny() { tone(220, 0.12, 'square', 0.05, 0.7); tone(170, 0.16, 'square', 0.05, 0.7, 0.08); },
  stretch(p) { tone(200 + p * 320, 0.04, 'triangle', 0.025); },
  swap() { tone(500, 0.06, 'triangle', 0.05, 1.4); tone(750, 0.07, 'triangle', 0.05, 1.3, 0.05); },
  throw(w) {
    if (w === 'rocket' || w === 'missile') { noise(0.7, 0.26, 3200, 0, 1); tone(160, 0.55, 'sawtooth', 0.06, 2.6); }
    else if (w === 'grenade' || w === 'bomb') { noise(0.2, 0.12, 1800); tone(300, 0.14, 'triangle', 0.06, 0.6); tone(1400, 0.05, 'square', 0.02, 1, 0.05); }
    else { noise(0.18, 0.12, 2600); tone(560, 0.12, 'triangle', 0.05, 0.5); }
  },
  bounce(k, v) {
    const a = clamp(v / 14, 0.2, 1);
    if (k === 'hippo' || k === 'duck' || k === 'buoy') { tone(160, 0.28, 'sine', 0.14 * a, 2.8); tone(320, 0.18, 'triangle', 0.05 * a, 2, 0.02); }
    else if (k === 'raft' || k === 'craft' || k === 'crate') { noise(0.1, 0.2 * a, 1200); tone(150 + Math.random() * 40, 0.08, 'triangle', 0.09 * a, 0.6); }
    else if (k === 'cliff') { noise(0.14, 0.22 * a, 700); tone(90, 0.1, 'sine', 0.08 * a, 0.5); }
    else { tone(900 + Math.random() * 400, 0.12, 'triangle', 0.06 * a, 0.7); noise(0.06, 0.1 * a, 5000); }
  },
  clank(big) { tone(1100 + Math.random() * 500, 0.14, 'square', 0.05, 0.6); tone(300, 0.18, 'triangle', 0.09, 0.5); noise(0.12, big ? 0.3 : 0.16, 4200); },
  splash(big) { noise(big ? 0.9 : 0.45, big ? 0.4 : 0.2, big ? 2400 : 1700, 0, 1.4); tone(big ? 220 : 380, 0.3, 'sine', 0.05, 0.45); if (big) for (let i = 0; i < 5; i++) tone(500 + Math.random() * 700, 0.08, 'sine', 0.03, 1.4, 0.15 + i * 0.07); },
  boom(big) { noise(big ? 0.9 : 0.6, big ? 0.55 : 0.4, 900, 0, 1); tone(70, big ? 0.7 : 0.45, 'sawtooth', 0.22, 0.3); },
  ko() { [660, 520, 390, 260].forEach((f, i) => tone(f, 0.12, 'square', 0.06, 0.8, i * 0.07)); noise(0.35, 0.25, 2500, 0.05); },
  turn(mine) { if (mine) [523, 784].forEach((f, i) => tone(f, 0.12, 'triangle', 0.07, 0, i * 0.09)); else [392, 311].forEach((f, i) => tone(f, 0.14, 'square', 0.045, 0, i * 0.1)); },
  beep() { tone(880, 0.05, 'square', 0.03); tone(1320, 0.05, 'square', 0.025, 0, 0.06); },
  bark() { tone(520, 0.06, 'square', 0.06, 0.6); tone(620, 0.08, 'square', 0.06, 0.5, 0.1); },
  horn() { tone(110, 0.9, 'sawtooth', 0.07, 0.98); tone(147, 0.9, 'sawtooth', 0.05, 0.98); tone(220, 0.9, 'square', 0.025, 0.98); },
  whistle() { tone(1500, 0.18, 'sine', 0.06, 1.3); tone(1300, 0.3, 'sine', 0.06, 1.5, 0.22); },
  voice(who) { if (who === 'rivet') return SFX.bark(); const f = VOICE[who] || 500; tone(f * (0.9 + Math.random() * 0.25), 0.05, who === 'boss' ? 'sawtooth' : 'square', 0.022); },
  fuse() { tone(1900, 0.025, 'square', 0.018); },
  coin(i) { tone(988 + (i % 4) * 120, 0.07, 'square', 0.035); tone(1319 + (i % 4) * 120, 0.1, 'square', 0.03, 0, 0.05); },
  buy() { [784, 988, 1175, 1568].forEach((f, i) => tone(f, 0.12, 'triangle', 0.07, 0, i * 0.06)); noise(0.2, 0.08, 6000, 0.2); },
  star(i) { [523, 659, 784, 1046].forEach((f, j) => tone(f * (1 + i * 0.12), 0.16, 'triangle', 0.07, 0, j * 0.07)); },
  win() { [523, 659, 784, 1046, 1318].forEach((f, i) => tone(f, 0.22, 'triangle', 0.08, 0, i * 0.1)); },
  lose() { [392, 330, 277, 196].forEach((f, i) => tone(f, 0.3, 'sawtooth', 0.05, 0.9, i * 0.18)); },
};

/* =====================================================================
   RENDER: a diorama of the sea seen from the front and a bit above.
   The physics is one plane. P3(x, y, d) is the point d metres behind it: platforms are prisms reaching back,
   robots stand in the middle of their deck (LANE), and the sea runs from the cut-away front (SEA_F) to the horizon (SEA_B).
   ===================================================================== */
const INK = '#2a1450';
const THEMES = {
  tropic: { sky: ['#3fbcff', '#ffe7c4'], sea: ['#2ee0d2', '#15a2c8'], front: ['#12b2c6', '#0a4f8a'], far: '#4fae8e', far2: '#9fe0c0', sun: '#fff3a0', cloud: '#ffffff', amb: 'gulls', skyline: 'tropic', rock: ['#c9a06a', '#a07a4a', '#f0d29a'], rays: true, fish: true, isles: true },
  harbor: { sky: ['#6fd0ff', '#dff6ff'], sea: ['#39c3ef', '#1f86c8'], front: ['#1d8fd6', '#0c4a8e'], far: '#8fc6e6', far2: '#b9e2f6', sun: '#fff3a0', cloud: '#ffffff', amb: 'gulls', skyline: 'harbor', rock: ['#a99a8a', '#867565', '#c9bba8'], rays: true, fish: true },
  canyon: { sky: ['#ff8f5a', '#ffe3a6'], sea: ['#3cb6c0', '#23809a'], front: ['#2490a6', '#124a64'], far: '#e0804f', far2: '#ffc28a', sun: '#fff2c0', cloud: '#ffe9c8', amb: 'dust', skyline: 'canyon', rock: ['#b8613a', '#8a4428', '#e6a05c'], rays: true },
  park:   { sky: ['#7fd8ff', '#ffeefa'], sea: ['#4fe6e8', '#22b2d8'], front: ['#25bcd8', '#1270a8'], far: '#ffa8d0', far2: '#ffd6ea', sun: '#fff3a0', cloud: '#ffffff', amb: 'bubbles', skyline: 'park', rock: ['#9a8ab8', '#7a6a9a', '#c9bde6'], rays: true, fish: true },
  night:  { sky: ['#12072f', '#3c1d82'], sea: ['#2a3796', '#141a5c'], front: ['#1d2780', '#090b30'], far: '#2a1a62', far2: '#3a2a80', sun: '#e9f1ff', cloud: '#6a52c8', amb: 'fireflies', skyline: 'night', stars: 1, neon: '#2ff0c0', rock: ['#3a3466', '#2a2450', '#5a5490'] },
};
const cvs = $('#game'), cx = cvs.getContext('2d');
let W = 800, H = 450, DPR = 1;
const cam = { x: 18, y: 4, z: 30 }, camT = { x: 18, y: 4, z: 30 };
const view = { shake: 0, flash: 0, flashCol: '#fff' };
const w2x = x => (x - cam.x) * cam.z + W / 2, w2y = y => H * 0.5 - (y - cam.y) * cam.z;
const DX = 0.26, DY = 0.5, LANE = 0.75, SEA_B = 6, SEA_F = -0.6;
const P3 = (x, y, d) => ({ x: w2x(x) + DX * d * cam.z, y: w2y(y) - DY * d * cam.z });
const DEPTH = { pier: 1.5, raft: 1.5, craft: 1.5, deck: 1.5, crate: 1.5, wall: 1.5, tower: 1.5, jet: 1.5, cliff: 2.2, ship: 1.9 };
const rng = seed => () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
function shadeHex(hex, k) { if (hex[0] !== '#') return hex; const n = parseInt(hex.slice(1), 16); const f = v => Math.round(k < 0 ? v * (1 + k) : v + (255 - v) * k); return `rgb(${f(n >> 16)},${f((n >> 8) & 255)},${f(n & 255)})`; }
function resize() {
  const res = F().res; DPR = res === 'sharp' ? Math.min(window.devicePixelRatio || 1, 2) : res === 'low' ? 0.7 : 1; W = window.innerWidth; H = window.innerHeight;
  cvs.width = Math.round(W * DPR); cvs.height = Math.round(H * DPR); cx.setTransform(DPR, 0, 0, DPR, 0, 0);
}
function rrect(c, x, y, w, h, r) {
  r = Math.max(0, Math.min(r, Math.abs(w) / 2, Math.abs(h) / 2)); c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath();
}
const lineW = () => Math.max(1.4, cam.z * (PR().contrast ? 0.085 : 0.06));
function inkStroke(c, w) { c.lineWidth = w; c.strokeStyle = INK; c.lineJoin = 'round'; c.lineCap = 'round'; c.stroke(); }
function fillStroke(c, fill, lw) { c.fillStyle = fill; c.fill(); inkStroke(c, lw); }
// side faces of a prism whose front outline is `pts` (screen points), reaching `depth` metres back; only faces that turn to the camera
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
const waterY = d => w2y(0) - DY * d * cam.z;            // where the sea surface is on screen, d metres back

/* ---------------- particles ---------------- */
const parts = [];
const cap = () => Math.min(calm() ? 350 : 900, [150, 350, 600, 900][F().parts]);
const addP = p => { if (parts.length < cap()) { if (p.d === undefined) p.d = LANE; parts.push(p); } };
const many = n => calm() ? Math.ceil(n / 2) : n;
function puff(x, y, n, color, spd, size, life) { for (let i = 0; i < many(n); i++) { const a = Math.random() * 6.28, s = Math.random() * spd; addP({ k: 'puff', x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s + 0.3, r: size * (0.6 + Math.random() * 0.7), life: life * (0.6 + Math.random() * 0.6), t: 0, c: color, d: LANE + (Math.random() - 0.5) * 0.8 }); } }
function smoke(x, y, n, size) { for (let i = 0; i < many(n); i++) addP({ k: 'smoke', x: x + (Math.random() - 0.5) * size, y: y + Math.random() * size * 0.5, vx: (Math.random() - 0.5) * 1.2, vy: 1 + Math.random() * 1.8, r: size * (0.4 + Math.random() * 0.4), life: 1.4 + Math.random(), t: 0, d: LANE + Math.random() * 0.6 }); }
function fire(x, y, n, size) { for (let i = 0; i < many(n); i++) { const a = Math.random() * 6.28, s = Math.random() * size * 3; addP({ k: 'fire', x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s + 1, r: size * (0.5 + Math.random() * 0.6), life: 0.35 + Math.random() * 0.35, t: 0 }); } }
function sparks(x, y, n, color) { for (let i = 0; i < many(n); i++) { const a = Math.random() * 6.28, s = 2 + Math.random() * 7; addP({ k: 'star', x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, a: Math.random() * 3, va: 6, r: 0.1 + Math.random() * 0.16, life: 0.4 + Math.random() * 0.4, t: 0, c: color || '#ffe36b' }); } }
// robot bits: little plates, gears and hex nuts that bounce off the decks and sink in the sea
function scrap(x, y, n, color, spd, up) {
  for (let i = 0; i < many(n); i++) {
    const a = Math.random() * 6.28, s = spd * (0.3 + Math.random() * 0.9), k = i % 3 === 0 ? 'gear' : i % 3 === 1 ? 'nut' : 'chunk';
    addP({ k, x: x + (Math.random() - .5) * 0.4, y: y + (Math.random() - .5) * 0.4, vx: Math.cos(a) * s, vy: Math.abs(Math.sin(a)) * s * 0.8 + (up || 3), a: Math.random() * 6.28, va: (Math.random() - .5) * 14, r: 0.09 + Math.random() * 0.1, life: 1.4 + Math.random() * 1.1, t: 0, c: k === 'chunk' ? color : pick(['#b9b5cc', '#d6d3e6', '#8a86a3', '#ffd23f']), d: LANE + (Math.random() - 0.5) * 0.9 });
  }
}
function splashFx(x, n, big, sink) {
  aquaSplash(x, sink);
  for (let i = 0; i < many(n); i++) { const a = Math.PI / 2 + (Math.random() - 0.5) * 1.5, s = (big ? 5 : 3) + Math.random() * (big ? 7 : 4); addP({ k: 'drop', x: x + (Math.random() - 0.5) * 0.5, y: 0.05, vx: Math.cos(a) * s, vy: Math.sin(a) * s, r: 0.07 + Math.random() * (big ? 0.12 : 0.08), life: 2, t: 0, d: LANE + (Math.random() - 0.5) * 0.8 }); }
  addP({ k: 'crown', x, y: 0, r: big ? 1.2 : 0.85, life: big ? 0.8 : 0.55, t: 0 });
  addP({ k: 'foam', x, y: 0, r: big ? 1.7 : 0.9, life: big ? 2.4 : 1.6, t: 0 });
  addP({ k: 'wring', x, y: 0, r: big ? 2.6 : 1.3, life: big ? 1.1 : 0.8, t: 0 });
  addP({ k: 'wring', x, y: 0, r: big ? 1.8 : 0.9, life: 0.9, t: -0.18 });
  addP({ k: 'wring', x, y: 0, r: big ? 3.4 : 1.7, life: 1.3, t: -0.4 });
  if (bg) { ripples.push({ x, t: bg.t, a: big ? 1 : 0.45 }); if (ripples.length > 14) ripples.shift(); }
  if (layers.front) layers.front.at = -9;
}
function ringFx(x, y, R, color) { addP({ k: 'ring', x, y, r: R, life: 0.5, t: 0, c: color }); }
function popText(x, y, text, color, size, life) { addP({ k: 'text', x, y, vx: 0, vy: 2.2, text, c: color || '#fff', r: size || 0.55, life: life || 1.1, t: 0 }); }
function confettiFx(x, y, n) { for (let i = 0; i < many(n); i++) { const a = -1.57 + (Math.random() - .5) * 2.2, s = 6 + Math.random() * 12; addP({ k: 'chunk', x, y, vx: Math.cos(a) * s, vy: -Math.sin(a) * s, a: Math.random() * 6, va: (Math.random() - .5) * 18, r: 0.1 + Math.random() * 0.12, life: 2.4 + Math.random() * 1.5, t: 0, c: pick(['#ff5fa2', '#ffd23f', '#2ee6a6', '#3ec1ff', '#a06bff', '#ff8a3d']), conf: true, d: Math.random() * 2 }); } }
function updateParts(dt) {
  for (let i = parts.length - 1; i >= 0; i--) {
    const p = parts[i]; p.t += dt;
    if (p.t >= p.life) { parts[i] = parts[parts.length - 1]; parts.pop(); continue; }
    if (p.t < 0) continue;
    if (p.k === 'chunk' || p.k === 'gear' || p.k === 'nut' || p.k === 'head') {
      p.vy -= (p.conf ? 9 : 16) * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.a += p.va * dt;
      if (p.conf) p.vx *= 0.99;
      else if (p.y < 0 && !p.wet) {
        p.wet = true; p.vy *= 0.15; p.vx *= 0.3; addP({ k: 'wring', x: p.x, y: 0, r: p.k === 'head' ? 0.9 : 0.45, life: 0.6, t: 0, d: p.d });
        if (bg && bg.aq && F().sealife) { aquaSplash(p.x, { k: 'part', pk: p.k, col: p.c, s: p.r }, true); p.t = p.life; }
      }
      else if (p.wet) { p.vy = Math.max(p.vy, -1.2); }
    } else if (p.k === 'drop') { p.vy -= 16 * dt; p.x += p.vx * dt; p.y += p.vy * dt; if (p.y < 0 && p.vy < 0) p.t = p.life; }
    else if (p.k === 'bubble') { p.y += p.vy * dt; p.x += Math.sin(p.t * 6 + p.ph) * 0.3 * dt; }
    else if (p.k === 'puff') { p.x += p.vx * dt; p.y += p.vy * dt; p.vx *= 0.94; p.vy = p.vy * 0.94 + 0.2 * dt; }
    else if (p.k === 'smoke') { p.x += p.vx * dt; p.y += p.vy * dt; p.vx *= 0.97; p.vy *= 0.985; }
    else if (p.k === 'fire') { p.x += p.vx * dt; p.y += p.vy * dt; p.vx *= 0.9; p.vy = p.vy * 0.9 + 3 * dt; }
    else if (p.k === 'star') { p.x += p.vx * dt; p.y += p.vy * dt; p.vy -= 12 * dt; p.a += p.va * dt; }
    else if (p.k === 'text') { p.y += p.vy * dt; p.vy *= 0.96; }
  }
}
function gearPath(c, r, teeth) {
  c.beginPath();
  for (let i = 0; i < teeth * 2; i++) { const a = i * Math.PI / teeth, rr = i % 2 ? r * 0.72 : r; c.lineTo(Math.cos(a - 0.2) * rr, Math.sin(a - 0.2) * rr); c.lineTo(Math.cos(a + 0.2) * rr, Math.sin(a + 0.2) * rr); }
  c.closePath();
}
function drawParts(c) {
  const z = cam.z;
  for (const p of parts) {
    if (p.t < 0) continue;
    const t = p.t / p.life, q = P3(p.x, p.y, p.d), x = q.x, y = q.y, fade = t > 0.7 ? 1 - (t - 0.7) / 0.3 : 1;
    if (p.wet && y > waterY(p.d) + 4) continue;     // sunk out of sight
    if (p.k === 'chunk' || p.k === 'gear' || p.k === 'nut' || p.k === 'head') {
      c.save(); c.translate(x, y); c.rotate(-p.a); c.globalAlpha = fade * (p.wet ? 0.6 : 1); const s = p.r * z, lw = Math.max(1, z * 0.03);
      if (p.k === 'gear') { gearPath(c, s, 7); c.fillStyle = p.c; c.fill(); inkStroke(c, lw); c.beginPath(); c.arc(0, 0, s * 0.3, 0, 6.3); c.fillStyle = INK; c.fill(); }
      else if (p.k === 'nut') { c.beginPath(); for (let i = 0; i < 6; i++) c.lineTo(Math.cos(i * 1.047) * s * 0.8, Math.sin(i * 1.047) * s * 0.8); c.closePath(); c.fillStyle = p.c; c.fill(); inkStroke(c, lw); c.beginPath(); c.arc(0, 0, s * 0.3, 0, 6.3); c.fillStyle = INK; c.fill(); }
      else if (p.k === 'head') { rrect(c, -s, -s * 0.75, s * 2, s * 1.5, s * 0.35); c.fillStyle = p.c; c.fill(); inkStroke(c, lw * 1.4); rrect(c, -s * 0.72, -s * 0.48, s * 1.44, s * 0.96, s * 0.2); c.fillStyle = '#1d1236'; c.fill(); c.strokeStyle = '#ff6b6b'; c.lineWidth = s * 0.14; c.beginPath(); c.moveTo(-s * 0.45, -s * 0.2); c.lineTo(-s * 0.15, s * 0.1); c.moveTo(-s * 0.15, -s * 0.2); c.lineTo(-s * 0.45, s * 0.1); c.moveTo(s * 0.15, -s * 0.2); c.lineTo(s * 0.45, s * 0.1); c.moveTo(s * 0.45, -s * 0.2); c.lineTo(s * 0.15, s * 0.1); c.stroke(); }
      else { c.beginPath(); c.rect(-s, -s * 0.6, s * 2, s * 1.2); c.fillStyle = p.c; c.fill(); if (!p.conf) inkStroke(c, lw); }
      c.restore();
    } else if (p.k === 'drop') { c.beginPath(); c.arc(x, y, Math.max(1.5, p.r * z), 0, 6.3); c.fillStyle = '#e8fbff'; c.fill(); c.lineWidth = Math.max(1, z * 0.025); c.strokeStyle = bg ? bg.th.sea[1] : '#1f86c8'; c.stroke(); }
    else if (p.k === 'crown') {
      const g0 = P3(p.x, 0, p.d), R = p.r * z, h = Math.sin(Math.min(1, t * 1.15) * Math.PI) * R * 1.5, n = 11, spread = 1 + t * 0.5;
      c.beginPath(); c.moveTo(g0.x - R * spread, g0.y);
      for (let i = 0; i <= n; i++) { const u = i / n, sp = (i % 2 ? 0.4 : 1) * h * (1 - Math.abs(u - 0.5) * 1.1); c.lineTo(g0.x + (u - 0.5) * 2 * R * spread, g0.y - Math.max(0, sp)); }
      c.lineTo(g0.x + R * spread, g0.y); c.closePath();
      c.globalAlpha = 1 - t * 0.5; c.fillStyle = '#e8fbff'; c.fill(); c.lineWidth = Math.max(1.5, z * 0.04); c.strokeStyle = bg ? bg.th.sea[1] : '#1f86c8'; c.stroke();
      if (p.r > 1) { const ch = Math.sin(Math.min(1, t * 1.3) * Math.PI) * R * 2.6; rrect(c, g0.x - R * 0.18, g0.y - ch, R * 0.36, ch, R * 0.18); c.fill(); c.stroke(); c.beginPath(); c.arc(g0.x, g0.y - ch, R * 0.24, 0, 6.3); c.fill(); c.stroke(); }
      c.globalAlpha = 1;
    }
    else if (p.k === 'foam') {
      const g0 = P3(p.x, 0, p.d), R = p.r * z * (0.6 + t * 0.7); c.globalAlpha = (1 - t) * 0.75; c.beginPath(); c.ellipse(g0.x, g0.y, R, R * 0.28, 0, 0, 6.3); c.fillStyle = '#ffffff'; c.fill();
      c.globalAlpha = (1 - t) * 0.6; c.fillStyle = bg ? bg.th.sea[0] : '#39c3ef'; for (let i = 0; i < 5; i++) { const a = i * 1.26 + p.x; c.beginPath(); c.ellipse(g0.x + Math.cos(a) * R * 0.5, g0.y + Math.sin(a) * R * 0.12, R * 0.12, R * 0.04, 0, 0, 6.3); c.fill(); }
      c.globalAlpha = 1;
    }
    else if (p.k === 'bubble') { c.globalAlpha = 0.7 * fade; c.beginPath(); c.arc(x, y, Math.max(1.5, p.r * z), 0, 6.3); c.lineWidth = Math.max(1, z * 0.03); c.strokeStyle = '#e8fbff'; c.stroke(); c.globalAlpha = 1; }
    else if (p.k === 'wring') { const g0 = P3(p.x, 0, p.d), e = 1 - Math.pow(1 - t, 3), R = p.r * z * e; c.globalAlpha = (1 - t) * 0.9; c.beginPath(); c.ellipse(g0.x, g0.y, R, R * 0.3, 0, 0, 6.3); c.lineWidth = Math.max(2, z * 0.12 * (1 - t)); c.strokeStyle = '#ffffff'; c.stroke(); c.globalAlpha = 1; }
    else if (p.k === 'puff') { c.globalAlpha = (1 - t) * 0.75; c.beginPath(); c.arc(x, y, p.r * z * (0.6 + t * 1.2), 0, 6.3); c.fillStyle = p.c; c.fill(); c.globalAlpha = 1; }
    else if (p.k === 'smoke') { c.globalAlpha = (1 - t) * 0.55; c.beginPath(); c.arc(x, y, p.r * z * (0.7 + t * 1.6), 0, 6.3); c.fillStyle = t < 0.2 ? '#5a4a5a' : '#3a2e44'; c.fill(); c.globalAlpha = 1; }
    else if (p.k === 'fire') {
      const r = p.r * z * (1 - t * 0.6), g = c.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, 'rgba(255,250,200,0.95)'); g.addColorStop(0.4, 'rgba(255,190,60,0.85)'); g.addColorStop(1, 'rgba(255,90,40,0)');
      c.globalAlpha = 1 - t * 0.7; c.fillStyle = g; c.beginPath(); c.arc(x, y, r, 0, 6.3); c.fill(); c.globalAlpha = 1;
    } else if (p.k === 'star') {
      c.save(); c.translate(x, y); c.rotate(p.a); c.globalAlpha = 1 - t * t; const s = p.r * z; c.beginPath();
      for (let i = 0; i < 8; i++) { const r = i % 2 ? s * 0.4 : s; c.lineTo(Math.cos(i * 0.785) * r, Math.sin(i * 0.785) * r); } c.closePath(); c.fillStyle = p.c; c.fill(); c.restore();
    } else if (p.k === 'ring') { c.globalAlpha = 1 - t; c.beginPath(); c.arc(x, y, p.r * z * (1 - Math.pow(1 - t, 3)), 0, 6.3); c.lineWidth = Math.max(2, z * 0.25 * (1 - t)); c.strokeStyle = p.c; c.stroke(); c.globalAlpha = 1; }
    else if (p.k === 'text') {
      const s = p.r * z * (t < 0.12 ? 0.6 + t / 0.12 * 0.5 : 1.1 - Math.min(0.1, (t - 0.12))); c.globalAlpha = fade;
      c.font = `400 ${s}px "Lilita One","Fredoka",sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineJoin = 'round'; c.lineWidth = Math.max(3, s * 0.25); c.strokeStyle = INK; c.strokeText(p.text, x, y); c.fillStyle = p.c; c.fillText(p.text, x, y); c.globalAlpha = 1;
    }
  }
}
// weather for each world, a pure function of time
function drawAmbient(c, th, t) {
  if (calm() || !F().weather) return;
  const kind = th.amb, n = kind === 'fireflies' ? 16 : kind === 'bubbles' ? 18 : 22;
  c.save();
  for (let i = 0; i < n; i++) {
    const h1 = ((i * 0.6180339887) % 1), h2 = ((i * 0.7548776662) % 1), h3 = ((i * 0.5698402910) % 1);
    let x, y;
    if (kind === 'gulls') { if (i > 4) continue; x = ((h1 * (W + 200) + t * (22 + h3 * 14)) % (W + 200)) - 100; y = H * (0.08 + h2 * 0.22) + Math.sin(t * 0.8 + i) * 10; const f = Math.sin(t * 6 + i * 2) * 4; c.globalAlpha = 0.85; c.strokeStyle = INK; c.lineWidth = 2.5; c.lineCap = 'round'; c.beginPath(); c.moveTo(x - 10, y - f); c.quadraticCurveTo(x - 5, y - 6, x, y); c.quadraticCurveTo(x + 5, y - 6, x + 10, y - f); c.stroke(); }
    else if (kind === 'dust') { x = ((h1 * (W + 100) + t * (25 + h3 * 30)) % (W + 100)) - 50; y = H * 0.25 + h2 * H * 0.5 + Math.sin(t + i) * 10; c.globalAlpha = 0.35; c.fillStyle = '#fff1d0'; c.beginPath(); c.arc(x, y, 1.5 + h3 * 2, 0, 6.3); c.fill(); }
    else if (kind === 'bubbles') { const rise = (h2 * H + t * (18 + h3 * 20)) % (H * 0.8); x = h1 * W + Math.sin(t + i * 2) * 14; y = H * 0.85 - rise; c.globalAlpha = 0.55 * (1 - rise / (H * 0.8)); c.strokeStyle = '#ffffff'; c.lineWidth = 2; c.beginPath(); c.arc(x, y, 4 + h3 * 7, 0, 6.3); c.stroke(); c.globalAlpha *= 0.8; c.fillStyle = '#fff'; c.fillRect(x - 2 - h3 * 2, y - 2 - h3 * 2, 2.5, 2.5); }
    else { x = h1 * W + Math.sin(t * 0.7 + i * 3) * 40; y = H * 0.12 + h2 * H * 0.5 + Math.cos(t * 0.9 + i) * 24; const a = 0.3 + 0.7 * Math.max(0, Math.sin(t * 2 + i * 1.7)); const gl = c.createRadialGradient(x, y, 0, x, y, 10); gl.addColorStop(0, `rgba(200,255,239,${a})`); gl.addColorStop(0.3, `rgba(120,255,200,${a * 0.5})`); gl.addColorStop(1, 'rgba(120,255,200,0)'); c.globalAlpha = 1; c.fillStyle = gl; c.fillRect(x - 10, y - 10, 20, 20); }
  }
  c.restore();
}

/* ---------------- sky, skyline and the sea ---------------- */
let bg = null;
function buildBg(theme, seed) {
  const r = rng(seed * 977 + 13), th = THEMES[theme] || THEMES.harbor, clouds = [], stars = [], far = [];
  for (let i = 0; i < 8; i++) clouds.push({ x: r() * 140, y: 7 + r() * 9, s: 1.4 + r() * 2.2, v: 0.15 + r() * 0.3 });
  if (th.stars) for (let i = 0; i < 90; i++) stars.push({ x: r(), y: r() * 0.6, s: 0.6 + r() * 1.6, p: r() * 6 });
  for (let x = -8; x < 60; x += 3 + r() * 5) far.push({ x, s: 0.7 + r() * 0.7, k: r() });
  const isles = [];
  if (th.isles) { let x = -6 + r() * 4; while (x < 64) { const w = 2.6 + r() * 3.4; isles.push({ x: x + w / 2, w, d: 2.7 + r() * 2.6, h: 0.35 + r() * 0.35, palms: 1 + ((r() * 3) | 0), hut: r() < 0.3, seed: r() * 9 }); x += w + 5 + r() * 9; } isles.sort((a, b) => b.d - a.d); }
  bg = { clouds, stars, far, isles, aq: buildAqua(r, th), th, theme, t: bg ? bg.t : 0 };
}
// skyline pieces standing on the horizon, one look per world
function farThing(c, th, x, y, s, k) {
  c.save(); c.translate(x, y); c.scale(s, s); c.fillStyle = th.far;
  const kind = th.skyline, t = bg.t;
  if (kind === 'harbor') {
    if (k < 0.35) { c.fillRect(-26, -16, 52, 16); c.fillStyle = th.far2; c.fillRect(-26, -30, 30, 14); c.fillStyle = th.far; c.fillRect(-20, -42, 24, 12); }       // container stacks
    else if (k < 0.7) { c.fillRect(-3, -70, 6, 70); c.fillRect(-3, -70, 46, 6); c.fillRect(32, -64, 2, 26); c.fillRect(28, -40, 10, 6); c.beginPath(); c.moveTo(-3, -70); c.lineTo(0, -82); c.lineTo(3, -70); c.fill(); } // a gantry crane
    else { c.beginPath(); c.moveTo(-8, 0); c.lineTo(-5, -52); c.lineTo(5, -52); c.lineTo(8, 0); c.fill(); c.fillStyle = '#fff3a0'; c.globalAlpha = 0.5 + 0.5 * Math.sin(t * 2 + k * 9); c.fillRect(-4, -60, 8, 8); }     // lighthouse
  } else if (kind === 'tropic') {
    if (k < 0.3) {                                // a volcano island, smoking gently
      c.beginPath(); c.moveTo(-64, 0); c.lineTo(-14, -56); c.lineTo(10, -56); c.lineTo(64, 0); c.fill(); c.fillStyle = th.far2; c.globalAlpha = 0.5; c.beginPath(); c.moveTo(-14, -56); c.lineTo(-30, -36); c.lineTo(-8, -44); c.lineTo(10, -56); c.fill();
      for (let j = 0; j < 3; j++) { const ph = (t * 0.12 + j / 3 + k) % 1; c.globalAlpha = 0.45 * (1 - ph); c.fillStyle = '#ffffff'; c.beginPath(); c.arc(ph * 22 - 2, -62 - ph * 44, 6 + ph * 14, 0, 6.3); c.fill(); }
    } else {                                      // a low green island with palm silhouettes
      c.beginPath(); c.ellipse(0, 0, 50, 13 + k * 8, 0, Math.PI, 0); c.fill();
      for (let j = 0; j < 2; j++) { const px = -14 + j * 22, ph = Math.sin(t + k * 9 + j) * 2; c.strokeStyle = th.far; c.lineWidth = 3; c.beginPath(); c.moveTo(px, -10); c.quadraticCurveTo(px + 4, -26, px + 6 + ph, -40); c.stroke(); for (let f = 0; f < 5; f++) { const a = f / 4 * Math.PI; c.beginPath(); c.ellipse(px + 6 + ph + Math.cos(a) * 9, -40 + Math.sin(a) * -2 + 3, 10, 3, Math.cos(a) * 0.6, 0, 6.3); c.fill(); } }
    }
  } else if (kind === 'canyon') { c.beginPath(); c.moveTo(-44, 0); c.lineTo(-32, -50 - k * 34); c.lineTo(30, -50 - k * 34); c.lineTo(42, 0); c.fill(); c.fillStyle = th.far2; c.globalAlpha = 0.6; c.fillRect(-28, -40 - k * 34, 52, 4); }
  else if (kind === 'park') {
    if (k < 0.3) { c.save(); c.translate(0, -46); c.strokeStyle = th.far; c.lineWidth = 4; c.beginPath(); c.arc(0, 0, 38, 0, 6.3); c.stroke(); for (let i = 0; i < 8; i++) { const a = t * 0.3 + i * 0.785; c.beginPath(); c.moveTo(0, 0); c.lineTo(Math.cos(a) * 38, Math.sin(a) * 38); c.stroke(); c.fillStyle = ['#ff5fa2', '#ffd23f', '#3ec1ff', '#2ee6a6'][i % 4]; c.fillRect(Math.cos(a) * 38 - 5, Math.sin(a) * 38 - 2, 10, 9); } c.restore(); c.fillStyle = th.far; c.beginPath(); c.moveTo(-14, 0); c.lineTo(0, -46); c.lineTo(14, 0); c.fill(); }
    else if (k < 0.65) { c.lineWidth = 4; c.strokeStyle = th.far; c.beginPath(); c.moveTo(-50, 0); c.bezierCurveTo(-30, -90, -10, -90, 0, -30); c.bezierCurveTo(10, 10, 30, -60, 50, -20); c.stroke(); for (let i = -40; i <= 40; i += 14) { c.fillRect(i, -20, 3, 20); } }
    else { c.fillRect(-2, -54, 4, 54); c.fillStyle = ['#ff5fa2', '#ffd23f', '#2ee6a6'][Math.floor(k * 9) % 3]; c.beginPath(); c.moveTo(2, -54); c.lineTo(22 + Math.sin(t * 4 + k * 9) * 3, -48); c.lineTo(2, -42); c.fill(); }
  } else {
    c.fillRect(-14, -60 - k * 50, 28, 60 + k * 50);
    c.fillStyle = th.neon; c.globalAlpha = 0.65; for (let j = 0; j < 6; j++) if (((j * 7 + Math.floor(k * 13)) % 3)) c.fillRect(-8 + (j % 2) * 10, -50 - k * 50 + j * 9, 5, 3);
    c.globalAlpha = 1; c.fillStyle = Math.sin(t * 3 + k * 9) > 0 ? '#ff5f6f' : '#5a2030'; c.beginPath(); c.arc(0, -64 - k * 50, 3.5, 0, 6.3); c.fill();
  }
  c.restore();
}
function drawSky(c) {
  const th = bg.th, g = c.createLinearGradient(0, 0, 0, H); g.addColorStop(0, th.sky[0]); g.addColorStop(1, th.sky[1]);
  c.fillStyle = g; c.fillRect(0, 0, W, H);
  if (th.stars) { for (const s of bg.stars) { c.globalAlpha = 0.45 + 0.5 * Math.sin(bg.t * 1.5 + s.p); c.fillStyle = '#fff'; c.fillRect(s.x * W, s.y * H, s.s, s.s); } c.globalAlpha = 1; }
  const sx = W * 0.82, sy = H * 0.16, sr = Math.min(W, H) * 0.07;
  const glow = c.createRadialGradient(sx, sy, sr * 0.8, sx, sy, sr * 3); glow.addColorStop(0, 'rgba(255,250,210,0.45)'); glow.addColorStop(1, 'rgba(255,250,210,0)'); c.fillStyle = glow; c.fillRect(sx - sr * 3, sy - sr * 3, sr * 6, sr * 6);
  sunRays(c, sx, sy, sr);
  c.beginPath(); c.arc(sx, sy, sr, 0, 6.3); c.fillStyle = th.sun; c.fill(); inkStroke(c, 3);
  if (th.stars) { c.beginPath(); c.arc(sx - sr * 0.42, sy - sr * 0.12, sr * 0.86, 0, 6.3); c.fillStyle = th.sky[0]; c.fill(); }
  for (const cl of bg.clouds) {
    const wx = ((cl.x + bg.t * cl.v - cam.x * 0.1) % 150 + 150) % 150 - 10, cz = Math.min(cam.z, 38), x = wx * cz * 0.9, y = H * 0.2 - (cl.y - 9) * cz * 0.5, s = cl.s * cz * 0.5;
    c.globalAlpha = th.stars ? 0.45 : 0.95;
    const blob = dy => { c.beginPath(); c.arc(x, y + dy, s, 0, 6.3); c.arc(x + s * 0.9, y + s * 0.15 + dy, s * 0.75, 0, 6.3); c.arc(x - s * 0.9, y + s * 0.2 + dy, s * 0.65, 0, 6.3); c.arc(x + s * 0.3, y - s * 0.4 + dy, s * 0.7, 0, 6.3); };
    blob(s * 0.18); c.fillStyle = shadeHex(th.cloud, -0.12); c.fill(); blob(0); c.fillStyle = th.cloud; c.fill(); c.globalAlpha = 1;
  }
  const hz = waterY(SEA_B);
  if (F().scenery) for (const f of bg.far) { const x = (f.x - cam.x * 0.3) * cam.z * 0.7 + W / 2; if (x < -90 || x > W + 90) continue; farThing(c, th, x, hz + 1, f.s * cam.z / 34, f.k); }
}
function drawSea(c) {
  const th = bg.th, z = cam.z, hz = waterY(SEA_B), fr = waterY(SEA_F), t = bg.t;
  const g = c.createLinearGradient(0, hz, 0, fr); g.addColorStop(0, th.sea[1]); g.addColorStop(1, th.sea[0]);
  c.fillStyle = g; c.fillRect(0, hz, W, fr - hz + 1);
  c.beginPath(); c.moveTo(0, hz); c.lineTo(W, hz); c.lineWidth = 3; c.strokeStyle = INK; c.stroke();
  // rolling wave crescents, smaller towards the horizon
  c.strokeStyle = 'rgba(255,255,255,0.7)'; c.lineCap = 'round';
  for (let d = SEA_B - 0.4; d > SEA_F; d -= 0.7) {
    const y = waterY(d), k = 1 - d / SEA_B * 0.6, sp = 2.6 * k, off = (t * (0.5 + k * 0.4) + d * 1.7) % sp;
    c.lineWidth = Math.max(1.2, z * 0.05 * k); c.globalAlpha = 0.35 + 0.45 * k;
    const x0 = (W / 2 - (cam.x + 4) * z), step = sp * z;
    c.beginPath(); for (let x = ((x0 + off * z) % step) - step + DX * d * z; x < W + step; x += step) { const bob = Math.sin(t * 1.6 + x * 0.05 + d) * z * 0.04; c.moveTo(x, y + bob); c.quadraticCurveTo(x + step * 0.18, y - z * 0.1 * k + bob, x + step * 0.36, y + bob); } c.stroke();
  }
  c.globalAlpha = 1;
  // the sun (or moon) glittering on the water
  c.globalAlpha = th.stars ? 0.35 : 0.55; c.fillStyle = '#fffbe0';
  for (let k = 0; k < 7; k++) { const gx = W * 0.82 + Math.sin(t * 2 + k * 3) * 18 - 40 + k * 10, gy = hz + 6 + k * Math.max(4, (fr - hz) * 0.06); c.fillRect(gx, gy, 16 - k * 1.5, 2.5); }
  c.globalAlpha = 1;
  if (bg.isles && F().scenery) for (const is of bg.isles) drawIsle(c, is, t);
  if (th.fish && F().weather) drawFish(c, t);
}
// big splashes send a bump travelling along the front lip of the sea
const ripples = [];
function lipY(x, top, amp, wl, t) {
  let y = top + Math.sin(x / wl * 6.28 + t * 2.2) * amp;
  if (ripples.length) {
    const wx = (x - W / 2) / cam.z + cam.x;
    for (const r of ripples) { const age = t - r.t; if (age < 0 || age > 3) continue; const dist = Math.abs(wx - r.x) - age * 3.2; y -= r.a * cam.z * 0.34 * Math.exp(-age * 1.2) * Math.exp(-dist * dist * 0.5) * Math.cos(dist * 2.4); }
  }
  return y;
}
// the cut-away front of the sea: a wavy lip, then deep water going down to the bottom of the screen
function drawSeaFront(c) {
  while (ripples.length && bg.t - ripples[0].t > 3.5) ripples.shift();
  const th = bg.th, z = cam.z, t = bg.t, top = waterY(SEA_F);
  if (top > H) return;
  const g = c.createLinearGradient(0, top, 0, H); g.addColorStop(0, th.front[0]); g.addColorStop(1, th.front[1]);
  c.beginPath(); c.moveTo(-4, H + 4);
  const amp = z * 0.07, wl = Math.max(30, z * 1.4);
  for (let x = -4; x <= W + 20; x += 8) c.lineTo(x, lipY(x, top, amp, wl, t));
  c.lineTo(W + 20, H + 4); c.closePath(); c.fillStyle = g; c.fill(); inkStroke(c, Math.max(2, z * 0.07));
  // the life down there, then light bands and a foam edge
  c.save(); c.clip();
  drawUnderwater(c, top, t);
  c.globalAlpha = 0.12; c.fillStyle = '#ffffff';
  for (let k = 0; k < 4; k++) { const y = top + z * (0.35 + k * 0.5); c.beginPath(); for (let x = -4; x <= W + 20; x += 20) c.lineTo(x, y + Math.sin(x / (wl * 1.7) * 6.28 - t * 1.3 + k) * amp * 1.4); c.lineTo(W + 20, y + z * 0.12); c.lineTo(-4, y + z * 0.12); c.fill(); }
  if (th.rays && !calm() && F().rays) { c.fillStyle = '#ffffff'; for (let k = 0; k < 6; k++) { const x = ((k * 0.19 + t * 0.012) % 1.2 - 0.1) * W, w = z * (0.4 + (k % 3) * 0.25); c.globalAlpha = 0.05 + 0.04 * Math.sin(t * 0.7 + k * 2); c.beginPath(); c.moveTo(x, top); c.lineTo(x + w, top); c.lineTo(x + w - H * 0.35, H); c.lineTo(x - H * 0.35, H); c.closePath(); c.fill(); } }
  c.globalAlpha = 0.85; c.strokeStyle = '#ffffff'; c.lineWidth = Math.max(2, z * 0.06); c.beginPath();
  for (let x = -4; x <= W + 20; x += 8) c.lineTo(x, lipY(x, top, amp, wl, t) + z * 0.1);
  c.stroke(); c.globalAlpha = 1;
  c.restore();
}

/* ---------------- tropical islets, palm trees and jumping fish ---------------- */
// a palm tree standing at (x, y), d metres back: a curved ringed trunk and drooping fronds that sway
function palm(c, x, y, d, h, lean, t, seed) {
  const z = cam.z, sway = calm() ? 0 : Math.sin(t * 1.3 + seed) * 0.14, base = P3(x, y, d), top = P3(x + lean * h + sway * 0.4, y + h, d), mid = P3(x + lean * h * 0.15, y + h * 0.55, d);
  const trunk = () => { c.beginPath(); c.moveTo(base.x, base.y); c.quadraticCurveTo(mid.x, mid.y, top.x, top.y); };
  trunk(); c.lineCap = 'round'; c.lineWidth = z * 0.2 + 3; c.strokeStyle = INK; c.stroke();
  trunk(); c.lineWidth = z * 0.2; c.strokeStyle = '#b07a45'; c.stroke();
  trunk(); c.setLineDash([Math.max(1.5, z * 0.05), Math.max(3, z * 0.2)]); c.lineCap = 'butt'; c.strokeStyle = '#7a4f28'; c.stroke(); c.setLineDash([]);
  const L = z * 1.15;
  for (let i = 0; i < 7; i++) {
    const a = i / 6 * Math.PI, dx = Math.cos(a), up = Math.sin(a), w = (calm() ? 0 : Math.sin(t * 2.1 + seed + i) * 0.06) + sway * 0.6;
    const tip = { x: top.x + (dx + w) * L, y: top.y - up * L * 0.3 + (1 - up) * L * 0.5 + L * 0.12 };
    c.beginPath(); c.moveTo(top.x, top.y);
    c.quadraticCurveTo(top.x + dx * L * 0.45, top.y - L * 0.38 - up * L * 0.25, tip.x, tip.y);
    c.quadraticCurveTo(top.x + dx * L * 0.55, top.y - L * 0.08, top.x, top.y + L * 0.02);
    c.fillStyle = i % 2 ? '#3fae5a' : '#5cc86a'; c.fill(); inkStroke(c, Math.max(1.2, z * 0.035));
  }
  c.fillStyle = '#8a5a30'; for (const [ox, oy] of [[-0.14, 0.12], [0.1, 0.14], [0, 0.22]]) { c.beginPath(); c.arc(top.x + ox * z, top.y + oy * z, z * 0.1, 0, 6.3); c.fill(); inkStroke(c, Math.max(1, z * 0.03)); }
}
// a little sandbar out in the lagoon, with palms (and sometimes a beach umbrella)
function drawIsle(c, is, t) {
  const z = cam.z, x0 = is.x - is.w / 2, n = 16, pts = [];
  const L = P3(x0 - 0.4, 0, is.d), R = P3(x0 + is.w + 0.4, 0, is.d);
  if (R.x < -80 || L.x > W + 80) return;
  c.beginPath(); c.ellipse((L.x + R.x) / 2, L.y, (R.x - L.x) / 2, z * 0.14 * (1 + 0.15 * Math.sin(t * 2 + is.seed)), 0, 0, 6.3); c.fillStyle = 'rgba(255,255,255,0.75)'; c.fill();
  c.beginPath(); c.ellipse((L.x + R.x) / 2, L.y + z * 0.02, (R.x - L.x) / 2 * 0.9, z * 0.09, 0, 0, 6.3); c.fillStyle = '#7fe8e0'; c.fill();
  const hAt = u => is.h * Math.pow(Math.sin(u * Math.PI), 0.6);
  for (let i = 0; i <= n; i++) { const u = i / n; pts.push(P3(x0 + u * is.w, hAt(u), is.d)); }
  c.beginPath(); pts.forEach((q, i) => i ? c.lineTo(q.x, q.y) : c.moveTo(q.x, q.y)); c.closePath();
  const g = c.createLinearGradient(0, pts[n >> 1].y, 0, L.y); g.addColorStop(0, '#fbe6b0'); g.addColorStop(1, '#e9c47e'); c.fillStyle = g; c.fill(); inkStroke(c, Math.max(1.5, z * 0.045));
  if (is.hut) { const u = 0.3, px = x0 + u * is.w, b = P3(px, hAt(u), is.d), tp = P3(px, hAt(u) + 1.1, is.d); stick(c, b, tp, Math.max(3, z * 0.07), '#fff8e8'); c.beginPath(); c.moveTo(tp.x - z * 0.6, tp.y + z * 0.25); c.quadraticCurveTo(tp.x, tp.y - z * 0.35, tp.x + z * 0.6, tp.y + z * 0.25); c.closePath(); c.fillStyle = '#ff5f6f'; c.fill(); inkStroke(c, 2); c.save(); c.clip(); c.fillStyle = '#fff8e8'; for (let k = -2; k <= 2; k += 2) c.fillRect(tp.x + k * z * 0.2 - z * 0.1, tp.y - z * 0.4, z * 0.2, z * 0.7); c.restore(); c.beginPath(); c.moveTo(tp.x - z * 0.6, tp.y + z * 0.25); c.quadraticCurveTo(tp.x, tp.y - z * 0.35, tp.x + z * 0.6, tp.y + z * 0.25); c.closePath(); inkStroke(c, 2); }
  for (let j = 0; j < is.palms; j++) { const u = 0.5 + (j - (is.palms - 1) / 2) * 0.24; palm(c, x0 + u * is.w, hAt(u) - 0.05, is.d, 1.9 + ((j * 7 + is.seed * 3) % 1) * 0.9, (j - (is.palms - 1) / 2) * 0.22 + 0.06, t, is.seed + j * 2); }
}
// fish hopping out of the water now and then (a pure function of time)
function drawFish(c, t) {
  if (calm()) return;
  for (let i = 0; i < 3; i++) {
    const per = 5.5 + i * 2.3, ph = (t + i * 3.1) % per, cyc = Math.floor((t + i * 3.1) / per);
    if (ph > 1.0) continue;
    const k = ph, d = 2 + i * 1.1, x0 = cam.x - 10 + ((i * 7.7 + cyc * 5.3) % 20), x = x0 + k * 1.8, y = Math.sin(k * Math.PI) * 1.1 - 0.1, q = P3(x, y, d);
    const vy = Math.cos(k * Math.PI) * 1.1 * Math.PI, ang = Math.atan2(-vy, 1.8), s = cam.z * 0.32;
    c.save(); c.beginPath(); c.rect(-10, -10, W + 20, waterY(d) + 10); c.clip();
    c.translate(q.x, q.y); c.rotate(ang);
    c.beginPath(); c.moveTo(-s * 0.9, 0); c.lineTo(-s * 1.4, -s * 0.4); c.lineTo(-s * 1.4, s * 0.4); c.closePath(); c.fillStyle = '#ff8a3d'; c.fill(); inkStroke(c, 2);
    c.beginPath(); c.ellipse(0, 0, s, s * 0.48, 0, 0, 6.3); c.fillStyle = ['#ffb03f', '#ff8ac0', '#ffd23f'][i]; c.fill(); inkStroke(c, 2);
    c.beginPath(); c.arc(s * 0.5, -s * 0.1, s * 0.12, 0, 6.3); c.fillStyle = INK; c.fill();
    c.restore();
    for (const kk of [0, 1]) { const age = Math.abs(k - kk); if (age > 0.25) continue; const r = P3(x0 + kk * 1.8, 0, d), R = cam.z * (0.2 + age * 2); c.globalAlpha = 1 - age * 4; c.beginPath(); c.ellipse(r.x, r.y, R, R * 0.3, 0, 0, 6.3); c.lineWidth = 2; c.strokeStyle = '#fff'; c.stroke(); c.globalAlpha = 1; }
  }
}

/* ---------------- under the sea: plants on the seabed, fish, a squid, a jellyfish, a crab, and whatever sinks ----------------
   Lives in the cut-away front of the sea. Creatures swim in world x (so they scroll with the camera) at a depth that is a share
   of the visible water. Stray shots sink, and a fish that gets bonked by one spins with little stars. */
function buildAqua(r, th) {
  const night = !!th.stars, fish = [], plants = [];
  const cols = night ? ['#7ff6ff', '#c9a8ff', '#2ff0c0', '#ff8ac0'] : ['#ff8a3d', '#ffd23f', '#ff5fa2', '#3ec1ff', '#a06bff', '#2ee6a6'];
  const C = () => cols[(r() * cols.length) | 0];
  for (let i = 0; i < 10; i++) fish.push({ k: i < 6 ? 'fish' : i < 8 ? 'school' : 'turtle', x: -8 + r() * 56, v: (0.5 + r() * 0.9) * (r() < 0.5 ? -1 : 1), u: 0.08 + r() * 0.7, s: 0.24 + r() * 0.2, col: C(), seed: r() * 9, bonk: -9, flee: 0, fleeT: -9 });
  fish.push({ k: 'squid', x: r() * 40, v: 0.25, u: 0.45, s: 0.5, col: '#ff8ac0', seed: r() * 9, bonk: -9, flee: 0, fleeT: -9 });
  fish.push({ k: 'jelly', x: r() * 40, v: -0.15, u: 0.3, s: 0.42, col: night ? '#7ff6ff' : '#e6d0ff', seed: r() * 9, bonk: -9, flee: 0, fleeT: -9 });
  fish.push({ k: 'crab', x: r() * 40, v: 0.4, u: 1, s: 0.34, col: '#ff5f6f', seed: r() * 9, bonk: -9, flee: 0, fleeT: -9 });
  const coral = night ? ['#c9a8ff', '#2ff0c0', '#ff8ac0'] : ['#ff8ac0', '#ff8a3d', '#ffd23f', '#a06bff'];
  for (let x = -12; x < 58; x += 0.7 + r() * 1.6) { const k = r(); plants.push({ x, k: k < 0.4 ? 'kelp' : k < 0.6 ? 'coral' : k < 0.76 ? 'rock' : k < 0.9 ? 'shell' : 'star', h: 0.9 + r() * 1.8, col: coral[(r() * coral.length) | 0], seed: r() * 9 }); }
  plants.push({ x: 10 + r() * 24, k: 'chest', h: 1, seed: 1 });
  if (r() < 0.6) plants.push({ x: r() * 40, k: 'anchor', h: 1, seed: 2 });
  return { fish, plants, sinkers: [], fx: [], last: null };
}
// something just hit the water at x: nearby fish dart away, and (sink) starts sinking where everyone can see it
function aquaSplash(x, sink, quiet) {
  const aq = bg && bg.aq; if (!aq) return;
  if (!quiet) for (const f of aq.fish) if (f.k !== 'crab' && Math.abs(f.x - x) < 2.6 && f.u < 0.5) { f.flee = Math.sign(f.x - x) || 1; f.fleeT = bg.t; }
  if (sink) { aq.sinkers.push(Object.assign({ x, m: 0, t: bg.t, vx: (Math.random() - 0.5) * 0.6, rot: Math.random() * 6 }, sink)); if (aq.sinkers.length > 40) aq.sinkers.shift(); }
}
// an explosion under the water: a flash, a ring, a rush of bubbles, sand if it was on the bottom; fish nearby go POP
function underBlast(aq, x, m, bedHit) {
  const t = bg.t, z = cam.z; aq.fx.push({ k: 'blast', x, m, t, bed: bedHit });
  for (const f of aq.fish) { if (f.gone != null || f.k === 'crab' && !bedHit) continue; const fm = f.m === undefined ? m : f.m; if (Math.abs(f.x - x) < 2.2 && Math.abs(fm - m) < 2.2) { f.gone = t; aq.fx.push({ k: 'pop', x: f.x, m: fm, t, col: f.col }); } }
  ripples.push({ x, t, a: 0.8 });
  noise(0.6, 0.32, 450, 0, 1); tone(55, 0.5, 'sine', 0.18, 0.5); tone(220, 0.25, 'sine', 0.05, 2.5, 0.1); shake(0.35); buzz(30);
}
function bonkFish(f, dir) {
  f.bonk = bg.t; f.flee = dir || 1; f.fleeT = bg.t;
  if (G.mode === 'play' || G.mode === 'story') { tone(420, 0.16, 'sine', 0.07, 2.4); tone(900, 0.08, 'triangle', 0.03, 1.5, 0.08); }
}
function drawUnderwater(c, top, t) {
  const aq = bg.aq; if (!aq) return;
  const z = cam.z, night = !!bg.th.stars, dt = aq.last === null ? 0 : clamp(t - aq.last, 0, 0.1); aq.last = t;
  const bed = Math.max(top + z * 1.6, H - Math.min(z * 0.7, (H - top) * 0.28)), X = x => w2x(x) + DX * SEA_F * z;
  const depthY = u => top + z * 0.45 + u * (bed - top - z * 0.9), half = W / 2 / z + 3;
  const st = w => { c.lineWidth = w; c.strokeStyle = INK; c.lineJoin = 'round'; c.lineCap = 'round'; c.stroke(); };
  // the seabed: a sandy wave of ground
  c.beginPath(); c.moveTo(-4, H + 4);
  for (let x = -4; x <= W + 20; x += 16) { const wx = (x - W / 2) / z + cam.x; c.lineTo(x, bed + Math.sin(wx * 0.7) * z * 0.12 + Math.sin(wx * 1.9) * z * 0.05); }
  c.lineTo(W + 20, H + 4); c.closePath(); c.fillStyle = night ? '#2a2458' : bg.theme === 'tropic' ? '#f0d29a' : '#d9c79a'; c.globalAlpha = 0.85; c.fill(); c.globalAlpha = 1; st(Math.max(1.5, z * 0.04));
  if (!F().sealife) return;                     // just sand, no plants or swimmers
  // plants and junk on the bottom
  const kInk = new Path2D(), kA = new Path2D(), kB = new Path2D(), cInk = [new Path2D(), new Path2D(), new Path2D()], cCol = {};
  for (const p of aq.plants) {
    const sx = X(p.x); if (sx < -60 || sx > W + 60) continue;
    const by = bed + Math.sin(p.x * 0.7) * z * 0.12 + z * 0.05, sw = calm() ? 0 : Math.sin(t * 1.2 + p.seed) * z * 0.12;
    if (p.k === 'kelp') { for (let j = 0; j < 3; j++) { const ox = (j - 1) * z * 0.16, hh = p.h * z * (0.7 + j * 0.2); for (const path of [kInk, j % 2 ? kA : kB]) { path.moveTo(sx + ox, by); path.bezierCurveTo(sx + ox + sw * 0.5 - z * 0.2, by - hh * 0.35, sx + ox + sw + z * 0.2, by - hh * 0.7, sx + ox + sw * 1.4, by - hh); } } }
    else if (p.k === 'coral') { const br = (x0, y0, a, L, d) => { const x1 = x0 + Math.cos(a) * L, y1 = y0 - Math.sin(a) * L, key = p.col + d, cp = cCol[key] || (cCol[key] = { path: new Path2D(), col: p.col, d }); cInk[d].moveTo(x0, y0); cInk[d].lineTo(x1, y1); cp.path.moveTo(x0, y0); cp.path.lineTo(x1, y1); if (d < 2) { br(x1, y1, a + 0.5, L * 0.7, d + 1); br(x1, y1, a - 0.45, L * 0.65, d + 1); } }; br(sx, by, Math.PI / 2 + sw * 0.01, p.h * z * 0.35, 0); if (night) { c.globalAlpha = 0.25 + 0.2 * Math.sin(t * 2 + p.seed); c.fillStyle = p.col; c.beginPath(); c.arc(sx, by - p.h * z * 0.4, z * 0.6, 0, 6.3); c.fill(); c.globalAlpha = 1; } }
    else if (p.k === 'rock') { c.beginPath(); c.ellipse(sx, by, z * 0.45 * p.h * 0.6, z * 0.28 * p.h * 0.5, 0, Math.PI, 0); c.closePath(); c.fillStyle = night ? '#4a4478' : '#a8a4bf'; c.fill(); st(Math.max(1.5, z * 0.04)); }
    else if (p.k === 'shell') { c.beginPath(); c.arc(sx, by, z * 0.16, Math.PI, 0); c.closePath(); c.fillStyle = '#fff3e6'; c.fill(); st(1.5); c.beginPath(); for (let k = -2; k <= 2; k++) { c.moveTo(sx, by); c.lineTo(sx + k * z * 0.07, by - z * 0.14); } c.lineWidth = 1; c.strokeStyle = '#d9a07a'; c.stroke(); }
    else if (p.k === 'star') { c.save(); c.translate(sx, by - z * 0.08); c.rotate(p.seed); c.beginPath(); for (let k = 0; k < 10; k++) { const a = k * Math.PI / 5, rr = k % 2 ? z * 0.07 : z * 0.18; c.lineTo(Math.cos(a) * rr, Math.sin(a) * rr); } c.closePath(); c.fillStyle = '#ff8a3d'; c.fill(); st(1.5); c.restore(); }
    else if (p.k === 'chest') {
      const w = z * 0.9, h = z * 0.55; rrect(c, sx - w / 2, by - h, w, h, z * 0.08); c.fillStyle = '#9a6630'; c.fill(); st(2);
      c.save(); c.translate(sx - w / 2, by - h); c.rotate(-0.35); rrect(c, 0, -h * 0.5, w, h * 0.5, z * 0.08); c.fillStyle = '#b8813f'; c.fill(); st(2); c.restore();
      c.fillStyle = '#ffd23f'; for (let k = 0; k < 5; k++) { c.beginPath(); c.arc(sx - w * 0.3 + k * w * 0.15, by - h - z * 0.04, z * 0.08, 0, 6.3); c.fill(); st(1.2); }
      if (Math.sin(t * 3) > 0.7) { c.fillStyle = '#fff'; const gx = sx + w * 0.2, gy = by - h - z * 0.15; c.fillRect(gx - 1, gy - z * 0.12, 2, z * 0.24); c.fillRect(gx - z * 0.12, gy - 1, z * 0.24, 2); }
    }
    else if (p.k === 'anchor') { c.save(); c.translate(sx, by); c.rotate(0.35); c.lineCap = 'round'; const a = (x0, y0, x1, y1) => { c.beginPath(); c.moveTo(x0, y0); c.lineTo(x1, y1); c.lineWidth = z * 0.13 + 3; c.strokeStyle = INK; c.stroke(); c.lineWidth = z * 0.13; c.strokeStyle = '#8a86a3'; c.stroke(); }; a(0, 0, 0, -z * 1.3); a(-z * 0.4, -z * 1.0, z * 0.4, -z * 1.0); c.beginPath(); c.arc(0, -z * 0.2, z * 0.45, 0.2, Math.PI - 0.2); c.lineWidth = z * 0.13 + 3; c.strokeStyle = INK; c.stroke(); c.lineWidth = z * 0.13; c.strokeStyle = '#8a86a3'; c.stroke(); c.beginPath(); c.arc(0, -z * 1.4, z * 0.14, 0, 6.3); c.lineWidth = z * 0.08; c.stroke(); c.restore(); }
  }
  // the batched kelp and coral strokes
  c.lineCap = 'round'; c.lineJoin = 'round';
  c.lineWidth = z * 0.16 + 3; c.strokeStyle = INK; c.stroke(kInk);
  c.lineWidth = z * 0.16; c.strokeStyle = night ? '#2a8a6a' : '#3fae5a'; c.stroke(kA); c.strokeStyle = night ? '#2a8a6a' : '#5cc86a'; c.stroke(kB);
  for (let d = 0; d < 3; d++) { c.lineWidth = z * 0.12 * (1 - d * 0.25) + 3; c.strokeStyle = INK; c.stroke(cInk[d]); for (const k in cCol) { const cp = cCol[k]; if (cp.d !== d) continue; c.lineWidth = z * 0.12 * (1 - d * 0.25); c.strokeStyle = cp.col; c.stroke(cp.path); } }
  // the swimmers
  for (const f of aq.fish) {
    if (f.gone != null) { if (t - f.gone < 3.5) continue; f.gone = null; f.x = cam.x + (f.v > 0 ? -half : half) * 0.98; f.fleeT = -9; f.bonk = -9; }
    const fleeing = t - f.fleeT < 1.6, sp = fleeing ? 3.6 : 1;
    if (fleeing) f.v = Math.abs(f.v) * f.flee;
    if (f.k === 'crab') { f.v = (Math.sin(t * 0.35 + f.seed) > 0 ? 1 : -1) * 0.45; }
    f.x += f.v * sp * dt;
    if (f.x > cam.x + half) f.x -= half * 2; else if (f.x < cam.x - half) f.x += half * 2;
    const sx = X(f.x), dir = f.v >= 0 ? 1 : -1, bk = t - f.bonk, bonked = bk < 1.4, s = f.s * z;
    let sy = f.k === 'crab' ? bed + Math.sin(f.x * 0.7) * z * 0.12 - s * 0.35 : depthY(f.u + Math.sin(t * 0.8 + f.seed) * 0.03);
    if (f.k === 'squid') sy = depthY(0.45 + 0.22 * Math.sin(t * 0.6 + f.seed));
    f.m = (sy - top) / z;
    c.save(); c.translate(sx, sy); c.scale(dir, 1); if (bonked) c.rotate((1 - bk / 1.4) * Math.PI * 4);
    if (f.k === 'fish' || f.k === 'school') {
      const n = f.k === 'school' ? 5 : 1;
      for (let i = 0; i < n; i++) {
        const ox = n > 1 ? ((i * 37) % 5 - 2) * s * 1.6 : 0, oy = n > 1 ? ((i * 23) % 5 - 2) * s * 0.8 : 0, ss = n > 1 ? s * 0.55 : s, wig = Math.sin(t * 9 + i + f.seed) * 0.25;
        c.save(); c.translate(ox, oy);
        c.beginPath(); c.moveTo(-ss * 0.8, 0); c.lineTo(-ss * 1.45, -ss * (0.5 + wig * 0.3)); c.lineTo(-ss * 1.45, ss * (0.5 - wig * 0.3)); c.closePath(); c.fillStyle = shadeHex(f.col, -0.15); c.fill(); st(1.5);
        c.beginPath(); c.ellipse(0, 0, ss, ss * 0.55, 0, 0, 6.3); c.fillStyle = f.col; c.fill(); st(1.8);
        c.beginPath(); c.moveTo(-ss * 0.1, -ss * 0.5); c.quadraticCurveTo(ss * 0.1, -ss * 0.85, ss * 0.3, -ss * 0.5); c.fillStyle = shadeHex(f.col, -0.15); c.fill();
        c.beginPath(); c.arc(ss * 0.5, -ss * 0.1, ss * 0.18, 0, 6.3); c.fillStyle = '#fff'; c.fill(); st(1);
        if (bonked) { c.lineWidth = 1.5; c.beginPath(); c.moveTo(ss * 0.42, -ss * 0.18); c.lineTo(ss * 0.58, -ss * 0.02); c.moveTo(ss * 0.58, -ss * 0.18); c.lineTo(ss * 0.42, -ss * 0.02); c.strokeStyle = INK; c.stroke(); }
        else { c.beginPath(); c.arc(ss * 0.54, -ss * 0.1, ss * 0.08, 0, 6.3); c.fillStyle = INK; c.fill(); }
        c.restore();
      }
    } else if (f.k === 'turtle') {
      const fl = Math.sin(t * 3 + f.seed) * 0.4;
      for (const [fx, fy, a] of [[s * 0.5, s * 0.4, 0.6 + fl], [-s * 0.5, s * 0.4, -0.6 - fl]]) { c.save(); c.translate(fx, fy); c.rotate(a); c.beginPath(); c.ellipse(0, s * 0.25, s * 0.18, s * 0.4, 0, 0, 6.3); c.fillStyle = '#7bd96b'; c.fill(); st(1.5); c.restore(); }
      c.beginPath(); c.arc(s * 1.05, -s * 0.05, s * 0.3, 0, 6.3); c.fillStyle = '#7bd96b'; c.fill(); st(1.8); c.beginPath(); c.arc(s * 1.15, -s * 0.12, s * 0.07, 0, 6.3); c.fillStyle = INK; c.fill();
      c.beginPath(); c.ellipse(0, 0, s * 0.95, s * 0.6, 0, Math.PI, 0); c.lineTo(s * 0.95, s * 0.12); c.lineTo(-s * 0.95, s * 0.12); c.closePath(); c.fillStyle = '#3f9a5a'; c.fill(); st(2);
      c.fillStyle = 'rgba(255,255,255,0.25)'; for (const hx of [-0.45, 0, 0.45]) { c.beginPath(); c.arc(hx * s, -s * 0.25, s * 0.17, 0, 6.3); c.fill(); }
    } else if (f.k === 'squid') {
      const rising = Math.cos(t * 0.6 + f.seed) > 0, sq = rising ? 0.85 : 1.1;
      for (let k = 0; k < 5; k++) { const tx = (k - 2) * s * 0.18; c.beginPath(); c.moveTo(tx, s * 0.4); c.quadraticCurveTo(tx + Math.sin(t * 5 + k) * s * 0.25, s * 0.9, tx + Math.sin(t * 4 + k * 2) * s * 0.2, s * (rising ? 1.5 : 1.15)); c.lineWidth = s * 0.12 + 2; c.strokeStyle = INK; c.lineCap = 'round'; c.stroke(); c.lineWidth = s * 0.12; c.strokeStyle = f.col; c.stroke(); }
      c.save(); c.scale(1 / sq, sq); c.beginPath(); c.moveTo(0, -s * 1.1); c.quadraticCurveTo(s * 0.62, -s * 0.5, s * 0.45, s * 0.45); c.lineTo(-s * 0.45, s * 0.45); c.quadraticCurveTo(-s * 0.62, -s * 0.5, 0, -s * 1.1); c.fillStyle = f.col; c.fill(); st(2); c.restore();
      for (const ex of [-0.18, 0.18]) { c.beginPath(); c.arc(ex * s, s * 0.15, s * 0.12, 0, 6.3); c.fillStyle = '#fff'; c.fill(); st(1); c.beginPath(); c.arc(ex * s + s * 0.03, s * 0.17, s * 0.05, 0, 6.3); c.fillStyle = INK; c.fill(); }
    } else if (f.k === 'jelly') {
      const pulse = 1 + Math.sin(t * 2.4 + f.seed) * 0.12;
      for (let k = 0; k < 4; k++) { const tx = (k - 1.5) * s * 0.3; c.beginPath(); c.moveTo(tx, 0); c.quadraticCurveTo(tx + Math.sin(t * 3 + k) * s * 0.3, s * 0.7, tx, s * 1.3); c.lineWidth = 2; c.strokeStyle = night ? f.col : 'rgba(42,20,80,0.6)'; c.stroke(); }
      if (night) { c.globalAlpha = 0.35; c.fillStyle = f.col; c.beginPath(); c.arc(0, -s * 0.2, s * 1.4, 0, 6.3); c.fill(); c.globalAlpha = 1; }
      c.beginPath(); c.ellipse(0, 0, s * 0.75 * pulse, s * 0.65 / pulse, 0, Math.PI, 0); c.closePath(); c.fillStyle = f.col; c.globalAlpha = 0.85; c.fill(); c.globalAlpha = 1; st(2);
      c.beginPath(); c.arc(-s * 0.25, -s * 0.35, s * 0.12, 0, 6.3); c.fillStyle = 'rgba(255,255,255,0.8)'; c.fill();
    } else if (f.k === 'crab') {
      const step = Math.sin(t * 12) * s * 0.1;
      for (const sd of [-1, 1]) for (let k = 0; k < 3; k++) { c.beginPath(); c.moveTo(sd * s * 0.3, 0); c.lineTo(sd * s * (0.6 + k * 0.08), s * 0.35 + (k % 2 ? step : -step)); c.lineWidth = 2; c.strokeStyle = INK; c.stroke(); }
      for (const sd of [-1, 1]) { c.beginPath(); c.arc(sd * s * 0.75, -s * 0.45, s * 0.2, 0, 6.3); c.fillStyle = f.col; c.fill(); st(1.5); }
      c.beginPath(); c.ellipse(0, 0, s * 0.6, s * 0.38, 0, 0, 6.3); c.fillStyle = f.col; c.fill(); st(2);
      for (const sd of [-1, 1]) { c.beginPath(); c.moveTo(sd * s * 0.15, -s * 0.3); c.lineTo(sd * s * 0.18, -s * 0.6); st(1.5); c.beginPath(); c.arc(sd * s * 0.18, -s * 0.62, s * 0.08, 0, 6.3); c.fillStyle = '#fff'; c.fill(); st(1); }
    }
    c.restore();
    // a bonked fish sees stars (and says so)
    if (bonked) {
      for (let k = 0; k < 3; k++) { const a = t * 6 + k * 2.1, qx = sx + Math.cos(a) * s * 1.1, qy = sy - s * 0.9 + Math.sin(a) * s * 0.3; c.save(); c.translate(qx, qy); c.rotate(a); c.beginPath(); for (let i = 0; i < 10; i++) { const rr = i % 2 ? s * 0.12 : s * 0.3; c.lineTo(Math.cos(i * 0.628) * rr, Math.sin(i * 0.628) * rr); } c.closePath(); c.fillStyle = '#ffd23f'; c.fill(); c.restore(); }
      c.globalAlpha = Math.min(1, (1.4 - bk) * 2); c.font = `400 ${Math.max(12, z * 0.38)}px "Lilita One",sans-serif`; c.textAlign = 'center'; c.lineJoin = 'round'; c.lineWidth = 4; c.strokeStyle = INK; const tx = f.k === 'squid' ? 'squish!' : f.k === 'turtle' ? 'bonk!' : 'blub!'; c.strokeText(tx, sx, sy - s * 1.6 - bk * z * 0.4); c.fillStyle = '#fff'; c.fillText(tx, sx, sy - s * 1.6 - bk * z * 0.4); c.globalAlpha = 1;
    }
  }
  // things sinking: stray shots and bots knocked overboard, trailing bubbles, settling on the bottom
  for (const k of aq.sinkers) {
    const age = t - k.t, rest = bed - top - z * 0.25;
    k.m = Math.min(rest / z, k.m + (k.k === 'bot' ? 1.0 : 1.5) * dt); k.x += k.vx * dt; k.rot += dt * (k.m * z < rest ? 1.5 : 0);
    const sx = X(k.x), sy = top + k.m * z + z * 0.2, fade = age > 6 ? Math.max(0, 1 - (age - 6) / 1.5) : 1;
    if (fade <= 0 || k.dead) continue;
    const boom = k.k === 'grenade' || k.k === 'bomb' || k.k === 'rocket' || k.k === 'missile';
    if (boom && k.m * z >= rest - 1) { k.dead = true; underBlast(aq, k.x, (sy - top) / z, true); continue; }
    if (k.m * z < rest - 2) for (const f of aq.fish) { if (f.gone != null || f.k === 'crab' || t - f.bonk < 1.4) continue;
      if (boom) { const fy = top + (f.m || 0) * z; if (Math.hypot(X(f.x) - sx, fy - sy) < (f.s + 0.35) * z * (f.k === 'school' ? 2 : 1)) { k.dead = true; underBlast(aq, k.x, (sy - top) / z, false); break; } continue; } const fy = f.k === 'squid' ? depthY(0.45 + 0.22 * Math.sin(t * 0.6 + f.seed)) : depthY(f.u + Math.sin(t * 0.8 + f.seed) * 0.03); if (Math.hypot(X(f.x) - sx, fy - sy) < (f.s + 0.3) * z * (f.k === 'school' ? 2 : 1)) bonkFish(f, Math.sign(X(f.x) - sx)); }
    c.save(); c.globalAlpha = fade; c.translate(sx, sy); c.rotate(k.rot);
    if (k.dead) { c.restore(); continue; }
    if (k.k === 'part' && k.pk !== 'head') { const sz = Math.max(4, k.s * z * 1.2); if (k.pk === 'gear') { gearPath(c, sz, 7); c.fillStyle = k.col; c.fill(); st(1.5); c.beginPath(); c.arc(0, 0, sz * 0.3, 0, 6.3); c.fillStyle = INK; c.fill(); } else if (k.pk === 'nut') { c.beginPath(); for (let i = 0; i < 6; i++) c.lineTo(Math.cos(i * 1.047) * sz * 0.8, Math.sin(i * 1.047) * sz * 0.8); c.closePath(); c.fillStyle = k.col; c.fill(); st(1.5); c.beginPath(); c.arc(0, 0, sz * 0.3, 0, 6.3); c.fillStyle = INK; c.fill(); } else { c.beginPath(); c.rect(-sz, -sz * 0.6, sz * 2, sz * 1.2); c.fillStyle = k.col; c.fill(); st(1.5); } }
    else if (k.k === 'bot' || k.pk === 'head') { const w = k.pk === 'head' ? Math.max(z * 0.5, k.s * z * 2.2) : z * 0.7; rrect(c, -w / 2, -w * 0.4, w, w * 0.8, w * 0.2); c.fillStyle = k.col || '#ff5f6f'; c.fill(); st(2); rrect(c, -w * 0.36, -w * 0.25, w * 0.72, w * 0.5, w * 0.1); c.fillStyle = '#1d1236'; c.fill(); c.strokeStyle = '#ff6b6b'; c.lineWidth = 2; c.beginPath(); for (const ex of [-0.17, 0.17]) { c.moveTo(ex * w - w * 0.08, -w * 0.08); c.lineTo(ex * w + w * 0.08, w * 0.08); c.moveTo(ex * w + w * 0.08, -w * 0.08); c.lineTo(ex * w - w * 0.08, w * 0.08); } c.stroke(); }
    else { c.scale(z, -z); drawShotShape(c, WEAPONS[k.k] ? k.k : 'ball', 0.2, t, { lw: 2.5 / z, flame: false, spin: k.rot }); }
    c.restore();
    if (fade > 0.5 && !calm()) for (let b = 0; b < 3; b++) { const ph = ((t * 0.9 + b / 3 + k.x) % 1); c.globalAlpha = (1 - ph) * 0.8 * (k.m * z < rest ? 1 : 0.3); c.beginPath(); c.arc(sx + Math.sin(ph * 6 + b) * z * 0.15, sy - ph * z * 1.4 - z * 0.3, z * (0.05 + b * 0.025), 0, 6.3); c.lineWidth = 1.5; c.strokeStyle = '#e8fbff'; c.stroke(); }
    c.globalAlpha = 1;
  }
  aq.sinkers = aq.sinkers.filter(k => t - k.t < 7.5 && !k.dead);
  for (const e of aq.fx) {
    const age = t - e.t, sx = X(e.x), sy = top + e.m * z;
    if (e.k === 'blast') {
      if (age < 0.3) { c.globalAlpha = 0.65 * (1 - age / 0.3); c.beginPath(); c.arc(sx, sy, z * 1.9 * Math.min(1, age / 0.12 + 0.2), 0, 6.3); c.fillStyle = '#fff6c8'; c.fill(); }
      if (age < 0.9) { c.globalAlpha = 1 - age / 0.9; c.beginPath(); c.arc(sx, sy, z * (0.5 + age * 3.2), 0, 6.3); c.lineWidth = Math.max(2, z * 0.12 * (1 - age)); c.strokeStyle = '#ffffff'; c.stroke(); }
      if (e.bed && age < 1.8) { c.globalAlpha = 0.7 * (1 - age / 1.8); c.beginPath(); c.ellipse(sx, sy + z * 0.2, z * (0.6 + age * 1.6), z * (0.4 + age * 0.8), 0, Math.PI, 0); c.fillStyle = bg.th.stars ? '#4a4478' : '#e9c88a'; c.fill(); }
      for (let i = 0; i < 18; i++) { if (age > 1.8) break; const a = i * 2.4, sp = 0.5 + (i % 3) * 0.3; c.globalAlpha = Math.max(0, 1 - age / 1.8); c.beginPath(); c.arc(sx + Math.cos(a) * z * (0.25 + age * 1.1) * sp, sy - age * z * 2.4 * (0.6 + (i % 4) * 0.2) + Math.sin(a) * z * 0.35, z * (0.05 + (i % 3) * 0.04), 0, 6.3); c.lineWidth = 1.5; c.strokeStyle = '#e8fbff'; c.stroke(); }
    } else if (e.k === 'pop' && age < 1.3) {
      c.globalAlpha = Math.max(0, 1 - age / 1.3);
      for (let i = 0; i < 8; i++) { const a = i * 0.785, d = z * (0.2 + age * 1.6); c.fillStyle = i % 2 ? e.col : '#ffffff'; c.save(); c.translate(sx + Math.cos(a) * d, sy + Math.sin(a) * d * 0.7 - age * z * 0.6); c.rotate(a + age * 6); c.fillRect(-z * 0.07, -z * 0.04, z * 0.14, z * 0.08); c.restore(); }
      c.font = `400 ${Math.max(13, z * 0.45)}px "Lilita One",sans-serif`; c.textAlign = 'center'; c.lineJoin = 'round'; c.lineWidth = 4; c.strokeStyle = INK; c.strokeText('POP!', sx, sy - z * 0.5 - age * z * 0.5); c.fillStyle = '#ffd23f'; c.fillText('POP!', sx, sy - z * 0.5 - age * z * 0.5);
    }
    c.globalAlpha = 1;
  }
  aq.fx = aq.fx.filter(e => t - e.t < 2);
}

/* ---------------- light and shadow: the sun is up and to the right, so shadows fall left and towards you ---------------- */
const SHX = 0.42, SHD = 0.26;
function platShadows(c, plats, rounds) {
  if ((bg && bg.th.stars) || !F().shadows) return;
  c.save(); c.fillStyle = 'rgba(6,28,70,0.2)';
  for (const p of plats) {
    if (p.top < 0.2 || p.top < -0.1) continue;
    const dd = DEPTH[p.k] || 1.5, x0 = p.x - p.w / 2 - p.top * SHX, dk = Math.min(p.top * SHD, 1.2);
    polyPath(c, [P3(x0, 0, Math.max(SEA_F, -dk)), P3(x0 + p.w, 0, Math.max(SEA_F, -dk)), P3(x0 + p.w + 0.1, 0, dd - dk), P3(x0 + 0.1, 0, dd - dk)]); c.fill();
  }
  for (const o of rounds) { const q = P3(o.x - (o.y + o.r) * SHX * 0.5, 0, LANE - 0.3); c.beginPath(); c.ellipse(q.x, q.y, o.r * cam.z * 1.15, o.r * cam.z * 0.3, 0, 0, 6.3); c.fill(); }
  c.restore();
}
function surfaceBelow(sim, x, y) { let g = 0; for (const p of sim.plats) if (Math.abs(x - p.x) <= p.w / 2 && p.top <= y + 0.08 && p.top > g) g = p.top; return g; }
// a soft shadow under something (a robot, a shot) on whatever is below it: it slides away and fades as it rises
function dropShadow(c, sim, x, y, r) {
  if (!F().shadows) return;
  const g = surfaceBelow(sim, x, y), h = Math.max(0, y - g);
  if (h > 16) return;
  const q = P3(x - h * SHX * 0.35, g, LANE - Math.min(0.5, h * 0.04)), s = r * cam.z * (1 + h * 0.05);
  c.globalAlpha = (bg && bg.th.stars ? 0.16 : 0.26) * (1 - h / 16); c.beginPath(); c.ellipse(q.x, q.y, s * 1.1, s * 0.3, 0, 0, 6.3); c.fillStyle = '#0a1238'; c.fill(); c.globalAlpha = 1;
}
// soft god rays out of the sun
function sunRays(c, sx, sy, sr) {
  if (!bg.th.rays || calm() || !F().rays) return;
  const L = Math.max(W, H) * 1.25;
  c.save();
  for (let i = 0; i < 10; i++) {
    const a = 0.25 + i * 0.32 + Math.sin(bg.t * 0.08 + i) * 0.04, w = 0.035 + (i % 3) * 0.02;
    c.beginPath(); c.moveTo(sx, sy); c.lineTo(sx + Math.cos(a - w) * L, sy + Math.sin(a - w) * L); c.lineTo(sx + Math.cos(a + w) * L, sy + Math.sin(a + w) * L); c.closePath();
    const g = c.createRadialGradient(sx, sy, sr, sx, sy, L * 0.8); g.addColorStop(0, 'rgba(255,250,215,0.3)'); g.addColorStop(1, 'rgba(255,250,215,0)');
    c.globalAlpha = 0.55 + 0.45 * Math.sin(bg.t * 0.6 + i * 1.7); c.fillStyle = g; c.fill();
  }
  c.restore();
}

/* ---------------- the big guns: whoever's turn it is hefts one ---------------- */
const GUN_COL = { sprocket: '#ff4d5e', widget: '#ff8ac0', gizmo: '#2ee6a6' };
// drawn in the gun's own frame: the grip at the origin side, the muzzle 1.05 out along +x
function drawGun(c, k, crew, recoil, lw, lit, t) {
  const st = (w, col) => { c.lineWidth = w; c.strokeStyle = col || INK; c.lineJoin = 'round'; c.lineCap = 'round'; c.stroke(); };
  c.save(); c.translate(-recoil * 0.18, 0); c.scale(1, 1.5);         // big chunky guns
  if (crew) {
    const col = GUN_COL[k] || '#3ec1ff';
    rrect(c, -0.4, -0.1, 0.32, 0.2, 0.06); c.fillStyle = '#8a86a3'; c.fill(); st(lw);
    rrect(c, 0.06, -0.34, 0.11, 0.24, 0.04); c.fillStyle = '#4a4a5e'; c.fill(); st(lw);
    rrect(c, -0.14, -0.15, 0.86, 0.3, 0.1); const g = c.createLinearGradient(0, 0.15, 0, -0.15); g.addColorStop(0, shadeHex(col, 0.3)); g.addColorStop(1, shadeHex(col, -0.2)); c.fillStyle = g; c.fill(); st(lw);
    c.fillStyle = '#ffd23f'; c.fillRect(0.12, -0.15, 0.07, 0.3); c.fillRect(0.3, -0.15, 0.07, 0.3);
    rrect(c, 0.04, 0.15, 0.3, 0.1, 0.04); c.fillStyle = '#4a4a5e'; c.fill(); st(lw * 0.8); c.beginPath(); c.arc(0.34, 0.2, 0.045, 0, 6.3); c.fillStyle = '#7ff6ff'; c.fill(); st(lw * 0.5);
    c.beginPath(); c.moveTo(0.7, -0.13); c.lineTo(1.05, -0.21); c.lineTo(1.05, 0.21); c.lineTo(0.7, 0.13); c.closePath(); c.fillStyle = '#4a4a5e'; c.fill(); st(lw);
    c.beginPath(); c.ellipse(1.05, 0, 0.035, 0.16, 0, 0, 6.3); c.fillStyle = lit ? '#fff3a0' : INK; c.fill();
  } else {
    c.beginPath(); c.moveTo(-0.44, -0.16); c.lineTo(-0.06, -0.08); c.lineTo(-0.06, 0.08); c.lineTo(-0.44, 0.03); c.closePath(); c.fillStyle = '#8a5a30'; c.fill(); st(lw);
    rrect(c, -0.1, -0.12, 0.86, 0.24, 0.08); const g = c.createLinearGradient(0, 0.12, 0, -0.12); g.addColorStop(0, '#5a5a74'); g.addColorStop(1, '#2a2a3c'); c.fillStyle = g; c.fill(); st(lw);
    c.fillStyle = '#d9a440'; for (const bx of [0.04, 0.38, 0.66]) c.fillRect(bx, -0.13, 0.06, 0.26);
    c.beginPath(); c.moveTo(0.74, -0.12); c.quadraticCurveTo(0.94, -0.13, 1.05, -0.25); c.lineTo(1.05, 0.25); c.quadraticCurveTo(0.94, 0.13, 0.74, 0.12); c.closePath(); c.fillStyle = '#3a3a52'; c.fill(); st(lw);
    c.beginPath(); c.ellipse(1.05, 0, 0.035, 0.2, 0, 0, 6.3); c.fillStyle = INK; c.fill();
    if (lit) { c.beginPath(); c.moveTo(0.1, 0.12); c.quadraticCurveTo(0.14, 0.24, 0.06, 0.3); st(lw * 0.7); const on = Math.sin(t * 30) > 0; c.beginPath(); c.arc(0.06, 0.32, on ? 0.07 : 0.045, 0, 6.3); c.fillStyle = on ? '#ffd23f' : '#ff8a3d'; c.fill(); }
  }
  c.restore();
}
// put the gun in a bot's hands: o.ang is the aim, the gun pivots at the launch point (0, 0.775 in bot units)
function gunInHands(c, k, crew, o, shoulder, armCol, handCol, lw) {
  const ang = o.ang, ca = Math.cos(ang), sa = Math.sin(ang), rec = o.recoil || 0, cy = 0.775;
  const at = (u, v) => ({ x: ca * (u - rec * 0.18) - sa * v, y: cy + sa * (u - rec * 0.18) + ca * v });
  c.save(); c.translate(0, cy); c.rotate(ang); drawGun(c, k, crew, rec, lw, o.lit, o.t || 0); c.restore();
  const g1 = at(0.11, -0.4), g2 = at(0.5, -0.24);
  const arm = (a, b) => { c.beginPath(); c.moveTo(a.x, a.y); c.lineTo(b.x, b.y); c.lineWidth = 0.15; c.strokeStyle = INK; c.lineCap = 'round'; c.stroke(); c.lineWidth = 0.08; c.strokeStyle = armCol; c.stroke(); };
  arm(shoulder, g1); arm({ x: shoulder.x - 0.05, y: shoulder.y + 0.02 }, g2);
  for (const p of [g1, g2]) { c.beginPath(); c.arc(p.x, p.y, 0.085, 0, 6.3); c.fillStyle = handCol; c.fill(); c.lineWidth = lw; c.strokeStyle = INK; c.stroke(); }
}

/* ---------------- cached background layers ----------------
   The sky + sea (and the cut-away sea front) barely change from one frame to the next, but they are the most
   expensive things to paint. With 'bg' set (repaints per second), each lives in a hidden canvas that repaints at
   that rate, or straight away when the camera or screen changes, and is simply copied onto the screen otherwise. */
const layers = {};
function cached(c, name, draw) {
  const rate = F().bg;
  if (c !== cx || !rate) { draw(c); return; }
  const L = layers[name] || (layers[name] = { cv: document.createElement('canvas'), at: -9, key: '' });
  const key = `${cvs.width}x${cvs.height}:${cam.x.toFixed(2)}:${cam.y.toFixed(2)}:${cam.z.toFixed(2)}:${bg && bg.theme}:${bg && bg.seed}`;
  const now = performance.now() / 1000;
  if (L.key !== key || now - L.at >= 1 / rate) {
    if (L.cv.width !== cvs.width || L.cv.height !== cvs.height) { L.cv.width = cvs.width; L.cv.height = cvs.height; }
    const g = L.cv.getContext('2d'); g.setTransform(DPR, 0, 0, DPR, 0, 0); g.clearRect(0, 0, W, H);
    draw(g); L.at = now; L.key = key;
  }
  c.drawImage(L.cv, 0, 0, W, H);
}
const drawBackdrop = c => cached(c, 'back', g => { drawSky(g); drawSea(g); });
const drawFront = c => cached(c, 'front', g => drawSeaFront(g));

/* ---------------- platforms ---------------- */
const KIND_COL = {
  raft:  { front: '#d8a05a', top: '#f0c27e', side: '#b8813f', seam: '#9a6630' },
  craft: { front: '#d8a05a', top: '#f0c27e', side: '#b8813f', seam: '#9a6630' },
  crate: { front: '#e0a860', top: '#f2c488', side: '#c48a45', seam: '#9a6630' },
  deck:  { front: '#8f9ab8', top: '#c9d0e6', side: '#6a7290', seam: '#4a5270' },
  wall:  { front: '#8a92a6', top: '#c4cad8', side: '#666e84', seam: '#4f566a' },
  ship:  { front: '#6f7a96', top: '#b9bfcf', side: '#525a74', seam: '#3c4258' },
  tower: { front: '#ffd23f', top: '#ffe58a', side: '#d9a820', seam: '#a07a10' },
  jet:   { front: '#ff5fa2', top: '#ff9cc6', side: '#c8306e', seam: '#8a1748' },
  pier:  { front: '#d8a05a', top: '#f0c27e', side: '#b8813f', seam: '#9a6630' },
};
function platCol(p) {
  if (p.k === 'cliff') { const r = bg.th.rock; return { front: r[0], top: r[2], side: r[1], seam: shadeHex(r[1], -0.3) }; }
  return KIND_COL[p.k] || KIND_COL.raft;
}
function platPts(p, d0) {
  const x0 = p.x - p.w / 2, x1 = p.x + p.w / 2, y1 = p.top, y0 = Math.max(p.top - p.h, -0.12);
  return [P3(x0, y0, d0), P3(x1, y0, d0), P3(x1, y1, d0), P3(x0, y1, d0)];
}
// pass 1: the parts behind the robots (side faces, legs, slides, flags); pass 2: the front face
function drawPlat(c, p, pass, t) {
  if (p.tier !== undefined) return drawCraft(c, p, pass, t);
  const z = cam.z, lw = lineW(), col = platCol(p), depth = DEPTH[p.k] || 1.5, x0 = p.x - p.w / 2, x1 = p.x + p.w / 2;
  if (w2x(x1) + depth * DX * z < -40 || w2x(x0) > W + 40) return;
  if (pass === 1) {
    if (p.legs) {
      // stilts down to whatever is below: the raft for your deck, the sea for a tower
      const foot = p.k === 'deck' ? 0.45 : -0.1, top = p.top - p.h;
      for (const d of [depth - 0.18, 0.18]) for (const lx of [x0 + 0.3, x1 - 0.3]) {
        const a = P3(lx, top, d), b = P3(lx, foot, d); c.beginPath(); c.moveTo(a.x, a.y); c.lineTo(b.x, b.y); c.lineWidth = z * 0.2; c.strokeStyle = INK; c.lineCap = 'round'; c.stroke(); c.lineWidth = z * 0.2 - Math.max(3, z * 0.09); c.strokeStyle = p.k === 'deck' ? '#8f9ab8' : '#6a7290'; c.stroke();
      }
      for (const d of [depth - 0.18, 0.18]) { const a = P3(x0 + 0.3, top, d), b = P3(x1 - 0.3, foot + 0.3, d), e = P3(x1 - 0.3, top, d), f = P3(x0 + 0.3, foot + 0.3, d); c.beginPath(); c.moveTo(a.x, a.y); c.lineTo(b.x, b.y); c.moveTo(e.x, e.y); c.lineTo(f.x, f.y); c.lineWidth = Math.max(2, z * 0.07); c.strokeStyle = INK; c.stroke(); }
    }
    if (p.slide) {
      const s = Math.sign(p.slide), xe = s > 0 ? x1 : x0, d = depth * 0.5, a = P3(xe, p.top - 0.1, d), m1 = P3(xe + s * 2.2, p.top * 0.7, d), m2 = P3(xe + s * 0.8, p.top * 0.12, d), e = P3(xe + s * 3.4, 0.1, d);
      const path = () => { c.beginPath(); c.moveTo(a.x, a.y); c.bezierCurveTo(m1.x, m1.y, m2.x, m2.y, e.x, e.y); };
      c.lineCap = 'round'; path(); c.lineWidth = z * 0.7; c.strokeStyle = INK; c.stroke(); path(); c.lineWidth = z * 0.7 - Math.max(4, z * 0.12); c.strokeStyle = '#3ec1ff'; c.stroke(); path(); c.lineWidth = z * 0.18; c.strokeStyle = '#bff4ff'; c.stroke();
    }
    const pts = platPts(p, 0);
    prismSides(c, pts, depth, col.top, col.side, lw);
    // planks running back across the top of rafts and decks
    if (p.k === 'raft' || p.k === 'craft' || p.k === 'deck' || p.k === 'tower') {
      c.beginPath(); for (let x = x0 + 0.45; x < x1 - 0.1; x += 0.45) { const a = P3(x, p.top, 0), b = P3(x, p.top, depth); c.moveTo(a.x, a.y); c.lineTo(b.x, b.y); }
      c.lineWidth = Math.max(1, z * 0.03); c.strokeStyle = col.seam; c.globalAlpha = 0.55; c.stroke(); c.globalAlpha = 1;
    }
    if (p.k === 'ship') {           // a deck rail at the back
      const ya = p.top + 0.55; c.beginPath(); for (let x = x0 + 0.3; x <= x1 - 0.2; x += 0.9) { const a = P3(x, p.top, depth - 0.1), b = P3(x, ya, depth - 0.1); c.moveTo(a.x, a.y); c.lineTo(b.x, b.y); } const r0 = P3(x0 + 0.3, ya, depth - 0.1), r1 = P3(x1 - 0.2, ya, depth - 0.1); c.moveTo(r0.x, r0.y); c.lineTo(r1.x, r1.y); inkStroke(c, Math.max(2, z * 0.07));
    }
    return;
  }
  // the front face
  const pts = platPts(p, 0), fy0 = pts[2].y, fy1 = pts[0].y, fx0 = pts[0].x, fx1 = pts[1].x;
  c.save(); c.beginPath(); pts.forEach((q, i) => i ? c.lineTo(q.x, q.y) : c.moveTo(q.x, q.y)); c.closePath();
  const gg = c.createLinearGradient(0, fy0, 0, fy1); gg.addColorStop(0, shadeHex(col.front, 0.12)); gg.addColorStop(1, shadeHex(col.front, -0.18));
  c.fillStyle = gg; c.fill(); c.clip();
  const sl = Math.max(1, z * 0.035), u = z;
  c.strokeStyle = col.seam; c.lineWidth = sl;
  if (p.k === 'raft' || p.k === 'craft') {
    // two logs, lashed with rope
    c.globalAlpha = 0.6; c.beginPath(); const ym = (fy0 + fy1) / 2; c.moveTo(fx0, ym); c.lineTo(fx1, ym); c.stroke(); c.globalAlpha = 1;
    for (let x = x0 + 0.7; x < x1 - 0.3; x += 1.5) { const q = P3(x, p.top, 0); c.fillStyle = '#e8d6a8'; c.fillRect(q.x - u * 0.1, fy0, u * 0.2, fy1 - fy0); c.globalAlpha = 0.5; c.fillStyle = col.seam; for (let y = fy0 + u * 0.08; y < fy1; y += u * 0.16) c.fillRect(q.x - u * 0.1, y, u * 0.2, u * 0.04); c.globalAlpha = 1; }
    if (p.k === 'craft') {
      // scrap patches bolted on: the upgrades show up on the hull
      const rr = rng(7 + (p.tier || 0)); for (let i = 0; i < 1 + (p.tier || 0); i++) { const px = x0 + 0.8 + rr() * (p.w - 2), q = P3(px, p.top - 0.25, 0); rrect(c, q.x, q.y, u * 0.7, u * 0.4, u * 0.06); c.fillStyle = ['#b9b5cc', '#3ec1ff', '#ffd23f', '#2ee6a6'][i % 4]; c.fill(); inkStroke(c, sl); c.fillStyle = INK; for (const [dx, dy] of [[0.1, 0.1], [0.6, 0.1], [0.1, 0.3], [0.6, 0.3]]) { c.beginPath(); c.arc(q.x + u * dx, q.y + u * dy, Math.max(1, u * 0.03), 0, 6.3); c.fill(); } }
    }
  } else if (p.k === 'crate') {
    const m = u * 0.14; c.lineWidth = Math.max(1.5, z * 0.05); c.strokeStyle = col.seam; c.strokeRect(fx0 + m, fy0 + m, fx1 - fx0 - 2 * m, fy1 - fy0 - 2 * m);
    c.beginPath(); c.moveTo(fx0 + m, fy0 + m); c.lineTo(fx1 - m, fy1 - m); c.moveTo(fx1 - m, fy0 + m); c.lineTo(fx0 + m, fy1 - m); c.stroke();
  } else if (p.k === 'wall' || p.k === 'ship' || p.k === 'deck') {
    c.globalAlpha = 0.5; c.beginPath(); for (let x = x0 + 0.9; x < x1; x += 0.9) { const q = P3(x, 0, 0); c.moveTo(q.x, fy0); c.lineTo(q.x, fy1); } c.stroke(); c.globalAlpha = 1;
    c.fillStyle = 'rgba(42,20,80,0.5)'; for (let x = x0 + 0.2; x < x1; x += 0.45) for (const yy of [p.top - 0.18, Math.max(0.25, p.top - p.h + 0.2)]) { const q = P3(x, yy, 0); c.beginPath(); c.arc(q.x, q.y, Math.max(1.2, z * 0.045), 0, 6.3); c.fill(); }
    if (p.k === 'wall') { c.save(); c.beginPath(); c.rect(fx0, fy0, fx1 - fx0, u * 0.28); c.clip(); c.fillStyle = '#ffd23f'; c.fillRect(fx0, fy0, fx1 - fx0, u * 0.28); for (let x = fx0 - u; x < fx1 + u; x += u * 0.4) { c.beginPath(); c.moveTo(x, fy0); c.lineTo(x + u * 0.2, fy0); c.lineTo(x + u * 0.48, fy0 + u * 0.28); c.lineTo(x + u * 0.28, fy0 + u * 0.28); c.closePath(); c.fillStyle = INK; c.fill(); } c.restore(); }
    if (p.k === 'ship') { const a = P3(x0, 0.5, 0), b = P3(x0, 0.2, 0); c.fillStyle = '#ff5f6f'; c.fillRect(fx0, a.y, fx1 - fx0, b.y - a.y); c.fillStyle = '#e8eef8'; for (let x = x0 + 0.8; x < x1 - 0.4; x += 1.6) { const q = P3(x, p.top - 0.55, 0); c.beginPath(); c.arc(q.x, q.y, u * 0.2, 0, 6.3); c.fill(); inkStroke(c, sl * 1.2); c.fillStyle = '#9fe0ff'; c.beginPath(); c.arc(q.x, q.y, u * 0.12, 0, 6.3); c.fill(); c.fillStyle = '#e8eef8'; } }
  } else if (p.k === 'cliff') {
    c.globalAlpha = 0.35; c.beginPath(); for (let yy = p.top - 0.9; yy > -0.2; yy -= 0.9) { const a = P3(x0, yy, 0), b = P3(x1, yy + Math.sin(yy * 3 + p.x) * 0.12, 0); c.moveTo(a.x, a.y); c.quadraticCurveTo((a.x + b.x) / 2, a.y - u * 0.15, b.x, b.y); } c.stroke(); c.globalAlpha = 1;
    const r = rng(p.id * 7 + 3); c.fillStyle = 'rgba(42,20,80,0.18)'; for (let k = 0; k < p.w * p.top * 0.4; k++) { const q = P3(x0 + r() * p.w, r() * p.top, 0); c.beginPath(); c.ellipse(q.x, q.y, u * (0.08 + r() * 0.12), u * (0.05 + r() * 0.06), 0, 0, 6.3); c.fill(); }
    if (bg.th.neon) { c.fillStyle = bg.th.neon; c.globalAlpha = 0.85; c.fillRect(fx0, fy0, fx1 - fx0, Math.max(2, u * 0.08)); c.globalAlpha = 1; }
    else { c.fillStyle = col.top; c.fillRect(fx0, fy0, fx1 - fx0, u * 0.18); }
  } else if (p.k === 'tower') {
    c.fillStyle = '#ff5fa2'; c.fillRect(fx0, (fy0 + fy1) / 2 - u * 0.05, fx1 - fx0, u * 0.1);
  } else if (p.k === 'jet') {
    c.fillStyle = '#ffd23f'; c.fillRect(fx0, (fy0 + fy1) / 2 - u * 0.07, fx1 - fx0, u * 0.14);
    c.fillStyle = INK; c.globalAlpha = 0.25; c.fillRect(fx0, fy1 - u * 0.14, fx1 - fx0, u * 0.14); c.globalAlpha = 1;
  }
  c.restore();
  c.beginPath(); pts.forEach((q, i) => i ? c.lineTo(q.x, q.y) : c.moveTo(q.x, q.y)); c.closePath(); c.lineWidth = lw; c.strokeStyle = INK; c.lineJoin = 'round'; c.stroke();
  if (p.k === 'jet') {          // a windscreen and the hover glow
    const a = P3(p.x + (p.dx < 0 ? -0.6 : 0.6), p.top, LANE);
    c.beginPath(); c.moveTo(a.x - u * 0.3, a.y); c.lineTo(a.x - u * 0.1, a.y - u * 0.45); c.lineTo(a.x + u * 0.3, a.y - u * 0.45); c.lineTo(a.x + u * 0.35, a.y); c.closePath(); c.fillStyle = 'rgba(190,240,255,0.8)'; c.fill(); inkStroke(c, sl * 1.3);
  }
  // foam where it meets the sea
  if (p.top - p.h < 0.05) {
    const a = P3(x0 - 0.1, 0, -0.05), b = P3(x1 + 0.1, 0, -0.05); c.beginPath();
    for (let x = a.x; x <= b.x; x += Math.max(6, u * 0.3)) c.lineTo(x, a.y + Math.sin(x * 0.2 + t * 4) * u * 0.05);
    c.lineWidth = Math.max(2, u * 0.12); c.strokeStyle = 'rgba(255,255,255,0.9)'; c.lineCap = 'round'; c.stroke();
  }
}
/* ---------------- your craft: it grows with every upgrade ----------------
   tier 0 a whacky scrap raft (mismatched planks, barrels, a tyre, a patched bedsheet sail), tier 1 the same raft tidied up with
   Rivet's kennel, tier 2 a little painted sailing boat, tier 3 a steel ship with a cabin, a bridge deck and a funnel */
function polyPath(c, pts) { c.beginPath(); pts.forEach((q, i) => i ? c.lineTo(q.x, q.y) : c.moveTo(q.x, q.y)); c.closePath(); }
// the front outline of a craft part, d metres back; boat hulls get a raked bow (towards the enemy) and a sloped stern
function hullPts(p, d) {
  const x0 = p.x - p.w / 2, x1 = p.x + p.w / 2, y1 = p.top, yb = Math.max(p.top - p.h, -0.12);
  const w = p.k === 'craft' && p.tier >= 2 ? [[x0 + 0.35, yb], [x1 - 0.9, yb], [x1 + 0.45, y1 + 0.18], [x0, y1]] : [[x0, yb], [x1, yb], [x1, y1], [x0, y1]];
  return w.map(([x, y]) => P3(x, y, d));
}
function stick(c, a, b, w, col) { c.beginPath(); c.moveTo(a.x, a.y); c.lineTo(b.x, b.y); c.lineCap = 'round'; c.lineWidth = w; c.strokeStyle = INK; c.stroke(); c.lineWidth = Math.max(1, w - Math.max(3, cam.z * 0.09)); c.strokeStyle = col; c.stroke(); }
function railing(c, x0, x1, y, d, h, col) {
  const w = Math.max(3, cam.z * 0.1), n = Math.max(1, Math.round((x1 - x0) / 0.8));
  for (let i = 0; i <= n; i++) { const x = x0 + (x1 - x0) * i / n; stick(c, P3(x, y, d), P3(x, y + h, d), w, col); }
  stick(c, P3(x0, y + h, d), P3(x1, y + h, d), w, col);
}
// a mast and sail: style 0 a patched bedsheet on a crooked pole, 1 a tidy striped triangle, 2 a big sail with the crew's gear
function sail(c, x, y, d, h, style, t) {
  const z = cam.z, lean = style === 0 ? 0.3 : 0, bil = calm() ? 0 : Math.sin(t * 1.8) * 0.08;
  const at = (u, v) => P3(x + lean * v / h + u, y + v, d), top = at(0, h);
  stick(c, at(0, 0), top, Math.max(4, z * 0.16), style === 0 ? '#a07040' : '#d6d3e6');
  const pts = style === 0 ? [at(0.08, h - 0.15), at(1.5 + bil, h - 0.35), at(1.3 + bil, 0.95), at(0.08, 0.8)] : [at(0.08, h - 0.1), at((style === 2 ? 2.2 : 1.6) + bil, 0.85), at(0.08, 0.85)];
  polyPath(c, pts); c.fillStyle = style === 0 ? '#f2e6c8' : '#ffffff'; c.fill(); inkStroke(c, Math.max(1.5, z * 0.05));
  c.save(); polyPath(c, pts); c.clip();
  if (style === 0) for (const [u, v, col] of [[0.3, h - 0.75, '#ff8ac0'], [0.75, 1.45, '#6fd0ff']]) {
    const a = at(u, v), sz = z * 0.45; c.fillStyle = col; c.fillRect(a.x, a.y, sz, sz * 0.8); c.setLineDash([3, 3]); c.lineWidth = 1.5; c.strokeStyle = INK; c.strokeRect(a.x, a.y, sz, sz * 0.8); c.setLineDash([]);
  } else if (style === 1) { const a = at(0, 1.35), b = at(1.6, 1.35); c.fillStyle = '#3ec1ff'; c.fillRect(a.x, a.y - z * 0.16, b.x - a.x, z * 0.32); }
  else { const m = at(0.62, 1.55); c.translate(m.x, m.y); c.rotate(t * 0.6); gearPath(c, z * 0.38, 7); c.fillStyle = '#ffd23f'; c.fill(); inkStroke(c, Math.max(1.5, z * 0.04)); c.beginPath(); c.arc(0, 0, z * 0.12, 0, 6.3); c.fillStyle = '#fff'; c.fill(); inkStroke(c, 1.5); }
  c.restore();
  const fw = z * 0.6, wv = calm() ? 0 : Math.sin(t * 6) * z * 0.06;
  c.beginPath(); c.moveTo(top.x, top.y); c.quadraticCurveTo(top.x + fw * 0.5, top.y - wv, top.x + fw, top.y + z * 0.14 + wv); c.lineTo(top.x, top.y + z * 0.3); c.closePath(); c.fillStyle = '#ff5f6f'; c.fill(); inkStroke(c, Math.max(1.5, z * 0.04));
}
// a barrel bobbing at the waterline, holding the raft up
function barrel(c, x, d, col, t) {
  const z = cam.z, bob = calm() ? 0 : Math.sin(t * 2 + x) * 0.03, q = P3(x, 0.08 + bob, d), w = 0.55 * z, h = 0.85 * z, wl = waterY(d);
  c.save(); c.beginPath(); c.rect(q.x - w, q.y - h, w * 2, wl - (q.y - h)); c.clip();
  rrect(c, q.x - w / 2, q.y - h / 2, w, h, w * 0.3); c.fillStyle = col; c.fill(); inkStroke(c, lineW());
  c.fillStyle = 'rgba(42,20,80,0.4)'; for (const k of [-0.25, 0.25]) c.fillRect(q.x - w / 2, q.y + k * h - z * 0.035, w, z * 0.07);
  c.restore();
  c.beginPath(); c.ellipse(q.x, wl, w * 0.65, w * 0.16, 0, 0, 6.3); c.lineWidth = Math.max(2, z * 0.08); c.strokeStyle = 'rgba(255,255,255,0.9)'; c.stroke();
}
// Rivet's kennel, with a bone over the door
function kennel(c, x, y, d) {
  const z = cam.z, lw = lineW(), x0 = x - 0.5, x1 = x + 0.5, dd = 0.4;
  const box = [P3(x0, y, d), P3(x1, y, d), P3(x1, y + 0.7, d), P3(x0, y + 0.7, d)];
  prismSides(c, box, dd, '#ff8a96', '#c8306e', lw); polyPath(c, box); fillStroke(c, '#ff5f6f', lw);
  const roof = [P3(x0 - 0.14, y + 0.7, d), P3(x1 + 0.14, y + 0.7, d), P3(x, y + 1.15, d)];
  prismSides(c, roof, dd, '#d6d3e6', '#8a86a3', lw); polyPath(c, roof); fillStroke(c, '#b9b5cc', lw);
  const dr = P3(x, y, d); c.beginPath(); c.moveTo(dr.x - z * 0.2, dr.y); c.lineTo(dr.x - z * 0.2, dr.y - z * 0.3); c.arc(dr.x, dr.y - z * 0.3, z * 0.2, Math.PI, 0); c.lineTo(dr.x + z * 0.2, dr.y); c.closePath(); fillStroke(c, '#1d1236', lw * 0.8);
  const b = P3(x, y + 0.82, d); c.fillStyle = '#fff8e8'; c.fillRect(b.x - z * 0.15, b.y - z * 0.03, z * 0.3, z * 0.06);
  for (const s of [-1, 1]) for (const v of [-1, 1]) { c.beginPath(); c.arc(b.x + s * z * 0.15, b.y + v * z * 0.04, z * 0.045, 0, 6.3); c.fill(); }
}
// the ship's funnel, puffing smoke
function funnel(c, x, y, d, h, t) {
  const z = cam.z, lw = lineW(), w = 0.45, P = (u, v) => P3(x + u, y + v, d);
  if (!calm()) { for (let i = 0; i < 4; i++) { const ph = (t * 0.35 + i / 4) % 1, q = P(-0.2 + ph * 1.8, h + 0.3 + ph * 2.2); c.globalAlpha = 0.6 * (1 - ph); c.beginPath(); c.arc(q.x, q.y, z * (0.25 + ph * 0.5), 0, 6.3); c.fillStyle = '#eef0f6'; c.fill(); } c.globalAlpha = 1; }
  const pts = [P(-w, 0), P(w, 0), P(w * 1.15, h), P(-w * 1.15, h)];
  prismSides(c, pts, 0.7, '#3a3a52', '#b8303f', lw); polyPath(c, pts); fillStroke(c, '#ff5f6f', lw);
  polyPath(c, [P(-w * 1.1, h - 0.75), P(w * 1.1, h - 0.75), P(w * 1.12, h - 0.45), P(-w * 1.12, h - 0.45)]); c.fillStyle = '#fff8e8'; c.fill();
  polyPath(c, [P(-w * 1.13, h - 0.22), P(w * 1.13, h - 0.22), P(w * 1.15, h), P(-w * 1.15, h)]); c.fillStyle = '#2a2a3a'; c.fill();
  polyPath(c, pts); inkStroke(c, lw);
}
function drawCraft(c, p, pass, t) {
  const z = cam.z, u = z, lw = lineW(), tier = p.tier, x0 = p.x - p.w / 2, x1 = p.x + p.w / 2;
  const planks = (depth, col) => { c.beginPath(); for (let x = x0 + 0.45; x < x1 - 0.1; x += 0.45) { const a = P3(x, p.top, 0), b = P3(x, p.top, depth); c.moveTo(a.x, a.y); c.lineTo(b.x, b.y); } c.lineWidth = Math.max(1, z * 0.03); c.strokeStyle = col; c.globalAlpha = 0.55; c.stroke(); c.globalAlpha = 1; };
  if (p.k === 'cabin') {
    const pts = hullPts(p, 0.25);
    if (pass === 1) { prismSides(c, pts, 1.0, '#e8e6f4', '#b9b5cc', lw); return; }
    polyPath(c, pts); fillStroke(c, '#f4f4ff', lw);
    for (const wx of [p.x - 0.3, p.x + 0.85]) { const a = P3(wx - 0.4, p.top - 0.35, 0.25); rrect(c, a.x, a.y, u * 0.8, u * 0.55, u * 0.12); fillStroke(c, '#9fe0ff', lw * 0.8); c.fillStyle = 'rgba(255,255,255,0.75)'; c.fillRect(a.x + u * 0.1, a.y + u * 0.08, u * 0.1, u * 0.35); }
    const dr = P3(x0 + 0.25, p.top - p.h, 0.25); rrect(c, dr.x, dr.y - u * 1.2, u * 0.6, u * 1.2, u * 0.1); fillStroke(c, '#3ec1ff', lw * 0.8);
    c.beginPath(); c.arc(dr.x + u * 0.46, dr.y - u * 0.6, u * 0.05, 0, 6.3); c.fillStyle = INK; c.fill();
    return;
  }
  if (p.k === 'deck') {
    const pts = hullPts(p, 0);
    if (pass === 1) { prismSides(c, pts, 1.5, '#c9d0e6', '#4a5a8a', lw); planks(1.5, '#8f9ab8'); railing(c, x0 + 0.1, x1 - 0.1, p.top, 1.42, 0.5, '#ffffff'); flagPole(c, x1 - 0.25, p.top, 1.4, 1.8, t); return; }
    polyPath(c, pts); fillStroke(c, '#2a3a6a', lw);
    const a = P3(x0, p.top - 0.12, 0), b = P3(x1, p.top - 0.22, 0); c.fillStyle = '#fff8e8'; c.fillRect(a.x, a.y, b.x - a.x, b.y - a.y);
    railing(c, x0 + 0.1, x1 - 0.1, p.top, 0.06, 0.3, '#ffffff');
    return;
  }
  // the hull itself
  const boat = tier >= 2, depth = 1.5, pts = hullPts(p, 0);
  if (pass === 1) {
    if (tier >= 3) funnel(c, x0 + 0.8, p.top, 0.75, 3.9, t);
    prismSides(c, pts, depth, tier >= 3 ? '#c9d0e6' : '#f0c27e', tier >= 3 ? '#2a3a6a' : boat ? '#1f86c8' : '#b8813f', lw);
    if (tier === 0) {
      // mismatched scrap planks, a couple of them painted, one sticking out, and a bucket
      const r = rng(5);
      for (let x = x0, i = 0; x < x1 - 0.01; x += 0.45, i++) { const xe = Math.min(x1, x + 0.45); polyPath(c, [P3(x, p.top, 0), P3(xe, p.top, 0), P3(xe, p.top, depth), P3(x, p.top, depth)]); c.fillStyle = i === 3 ? '#ff8ac0' : i === 8 ? '#6fd0ff' : ['#f0c27e', '#e2ad66', '#d49b55', '#f6d39a'][(r() * 4) | 0]; c.fill(); inkStroke(c, Math.max(1, z * 0.025)); }
      stick(c, P3(x1 - 0.7, p.top, depth - 0.2), P3(x1 + 0.35, p.top + 0.55, depth - 0.2), Math.max(5, z * 0.22), '#e2ad66');
      const bk = P3(x1 - 1.1, p.top, depth - 0.3); polyPath(c, [{ x: bk.x - u * 0.2, y: bk.y }, { x: bk.x + u * 0.2, y: bk.y }, { x: bk.x + u * 0.26, y: bk.y - u * 0.38 }, { x: bk.x - u * 0.26, y: bk.y - u * 0.38 }]); fillStroke(c, '#b9b5cc', lw * 0.8);
    } else planks(depth, tier >= 3 ? '#8f9ab8' : '#9a6630');
    if (tier === 1) kennel(c, x0 + 0.65, p.top, 1.05);
    if (boat) railing(c, x0 + 0.25, x1 - 0.35, p.top, depth - 0.08, 0.45, tier >= 3 ? '#ffffff' : '#c98a4a');
    if (tier < 3) sail(c, tier === 1 ? x1 - 0.6 : x0 + 0.5, p.top, depth - 0.25, tier === 2 ? 3.6 : 2.7, tier, t);
    return;
  }
  const yt = pts[3].y, yb2 = pts[0].y, xa = Math.min(pts[0].x, pts[3].x), xb = Math.max(pts[1].x, pts[2].x);
  const band = (y0, y1, col) => { const a = P3(0, y0, 0).y, b = P3(0, y1, 0).y; c.fillStyle = col; c.fillRect(xa - 4, Math.min(a, b), xb - xa + 8, Math.abs(b - a)); };
  c.save(); polyPath(c, pts); c.clip();
  if (!boat) {
    // two logs lashed together with rope (the bottom one grey driftwood on the scrap raft)
    band(p.top, p.top - 0.29, '#d8a05a'); band(p.top - 0.29, -0.2, tier === 0 ? '#b5a898' : '#c98a4a');
    c.strokeStyle = 'rgba(42,20,80,0.35)'; c.lineWidth = Math.max(1, z * 0.03); c.beginPath(); for (let x = x0 + 0.3; x < x1; x += 0.9) { const q = P3(x, p.top - 0.12, 0), q2 = P3(x + 0.5, p.top - 0.42, 0); c.moveTo(q.x, q.y); c.lineTo(q.x + u * 0.35, q.y); c.moveTo(q2.x, q2.y); c.lineTo(q2.x + u * 0.35, q2.y); } c.stroke();
    const yl = P3(0, p.top - 0.29, 0).y; c.beginPath(); c.moveTo(xa, yl); c.lineTo(xb, yl); inkStroke(c, Math.max(1.2, z * 0.04));
    for (let x = x0 + 0.7; x < x1 - 0.3; x += 1.5) { const q = P3(x, p.top, 0); c.fillStyle = '#e8d6a8'; c.fillRect(q.x - u * 0.1, yt, u * 0.2, yb2 - yt); c.globalAlpha = 0.5; c.fillStyle = '#9a6630'; for (let y = yt + u * 0.08; y < yb2; y += u * 0.16) c.fillRect(q.x - u * 0.1, y, u * 0.2, u * 0.04); c.globalAlpha = 1; }
    if (tier === 0) stick(c, P3(x0 + 1.5, p.top - 0.05, 0), P3(x0 + 2.6, -0.1, 0), Math.max(4, z * 0.16), '#f6d39a');   // a plank nailed on crooked
  } else if (tier === 2) {
    band(p.top + 0.3, -0.2, '#3ec1ff'); band(p.top + 0.3, p.top - 0.1, '#ffd23f'); band(p.top - 0.22, p.top - 0.34, '#ffffff');
    c.strokeStyle = 'rgba(42,20,80,0.3)'; c.lineWidth = Math.max(1, z * 0.03); c.beginPath(); for (const y of [0.25, 0]) { const a = P3(0, y, 0).y; c.moveTo(xa, a); c.lineTo(xb, a); } c.stroke();
    const lr = P3(x0 + 1.3, p.top - 0.55, 0), R = u * 0.24; c.beginPath(); c.arc(lr.x, lr.y, R, 0, 6.3); c.arc(lr.x, lr.y, R * 0.5, 0, 6.3, true); c.fillStyle = '#ffffff'; c.fill('evenodd'); inkStroke(c, lw * 0.8);
    c.strokeStyle = '#ff5f6f'; c.lineWidth = R * 0.5; for (let k = 0; k < 4; k++) { c.beginPath(); c.arc(lr.x, lr.y, R * 0.75, k * 1.57 + 0.3, k * 1.57 + 0.9); c.stroke(); }
  } else {
    band(p.top + 0.3, -0.2, '#2a3a6a'); band(p.top + 0.3, p.top - 0.36, '#ffffff'); band(0.1, -0.2, '#ff5f6f');
    for (let x = x0 + 1.2; x < x1 - 1.2; x += 1.1) { const q = P3(x, 0.32, 0); c.beginPath(); c.arc(q.x, q.y, u * 0.13, 0, 6.3); c.fillStyle = '#9fe0ff'; c.fill(); c.lineWidth = Math.max(1.5, z * 0.05); c.strokeStyle = '#ffffff'; c.stroke(); }
    const nm = P3(p.x + 1.2, p.top - 0.18, 0); c.font = `400 ${Math.max(8, u * 0.26)}px "Lilita One",sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = INK; c.fillText('S.S. SPROCKET', nm.x, nm.y);
  }
  c.restore();
  polyPath(c, pts); inkStroke(c, lw);
  if (!boat) { barrel(c, x0 + 0.15, -0.15, '#c98a4a', t); barrel(c, x1 - 0.2, -0.15, tier === 0 ? '#3ec1ff' : '#c98a4a', t); }
  if (tier === 0) { const q = P3(x0 + 3.3, p.top - 0.3, -0.02); c.beginPath(); c.ellipse(q.x, q.y, u * 0.3, u * 0.3, 0, 0, 6.3); c.ellipse(q.x, q.y, u * 0.14, u * 0.14, 0, 0, 6.3, true); c.fillStyle = '#3a3a4a'; c.fill('evenodd'); inkStroke(c, lw * 0.8); }   // a tyre fender
  const a = P3(x0 - 0.1, 0, -0.05), b = P3(x1 + (boat ? -0.6 : 0.1), 0, -0.05); c.beginPath();
  for (let x = a.x; x <= b.x; x += Math.max(6, u * 0.3)) c.lineTo(x, a.y + Math.sin(x * 0.2 + t * 4) * u * 0.05);
  c.lineWidth = Math.max(2, u * 0.12); c.strokeStyle = 'rgba(255,255,255,0.9)'; c.lineCap = 'round'; c.stroke();
}
function flagPole(c, x, y, d, h, t) {
  const z = cam.z, tip = P3(x, y + h, d);
  stick(c, P3(x, y, d), tip, Math.max(3, z * 0.12), '#c8c4dc');
  const fw = z * 1.1, fh = z * 0.7, wv = calm() ? 0 : Math.sin(t * 5) * z * 0.08;
  c.beginPath(); c.moveTo(tip.x, tip.y); c.quadraticCurveTo(tip.x + fw * 0.5, tip.y - wv, tip.x + fw, tip.y + wv); c.lineTo(tip.x + fw, tip.y + fh + wv); c.quadraticCurveTo(tip.x + fw * 0.5, tip.y + fh - wv, tip.x, tip.y + fh); c.closePath();
  c.fillStyle = '#3ec1ff'; c.fill(); inkStroke(c, Math.max(1.5, z * 0.05));
  c.save(); c.translate(tip.x + fw * 0.5, tip.y + fh * 0.5); c.rotate(t * 0.8); gearPath(c, fh * 0.28, 6); c.fillStyle = '#ffd23f'; c.fill(); inkStroke(c, Math.max(1, z * 0.03)); c.restore();
}

/* ---------------- round obstacles: Hippo-tron, rubber ducks and buoys (half sunk, so clipped at the waterline) ---------------- */
function drawRound(c, o, t) {
  const z = cam.z, q = P3(o.x, o.y, LANE), lw = lineW(), r = o.r * z;
  const hit = o.hitT !== undefined ? clamp(1 - (t - o.hitT) / 0.25, 0, 1) : 0, sq = 1 + Math.sin(hit * 9) * hit * 0.12;
  c.save(); c.beginPath(); c.rect(-10, -10, W + 20, waterY(LANE) + 10 + 2); c.clip();
  c.translate(q.x, q.y); c.scale(1 / sq, sq);
  if (o.k === 'hippo') {
    const g = c.createRadialGradient(-r * 0.3, -r * 0.35, r * 0.1, 0, 0, r); g.addColorStop(0, '#d9cbff'); g.addColorStop(0.55, '#a06bff'); g.addColorStop(1, '#6a4ac8');
    for (const s of [-1, 1]) { c.beginPath(); c.ellipse(s * r * 0.5, -r * 0.88, r * 0.17, r * 0.22, s * 0.4, 0, 6.3); c.fillStyle = '#8a5ae8'; c.fill(); inkStroke(c, lw); }
    c.beginPath(); c.ellipse(0, 0, r, r * 0.95, 0, 0, 6.3); c.fillStyle = g; c.fill(); inkStroke(c, lw);
    c.beginPath(); c.ellipse(-r * 0.42, r * 0.12, r * 0.62, r * 0.48, 0, 0, 6.3); c.fillStyle = '#c9b0ff'; c.fill(); inkStroke(c, lw);
    for (const dx of [-0.66, -0.3]) { c.beginPath(); c.ellipse(dx * r, -r * 0.02, r * 0.07, r * 0.1, 0, 0, 6.3); c.fillStyle = INK; c.fill(); }
    // a visor with one big scanning eye
    rrect(c, -r * 0.55, -r * 0.62, r * 1.0, r * 0.32, r * 0.14); c.fillStyle = '#1d1236'; c.fill(); inkStroke(c, lw * 0.8);
    const ex = -r * 0.05 + Math.sin(t * 1.3) * r * 0.32; c.beginPath(); c.ellipse(ex, -r * 0.46, r * 0.1, r * 0.08, 0, 0, 6.3); c.fillStyle = '#ff6b6b'; c.fill();
    c.fillStyle = INK; for (const [dx, dy] of [[0.55, -0.3], [0.62, 0.05], [0.5, 0.38]]) { c.beginPath(); c.arc(dx * r, dy * r, r * 0.05, 0, 6.3); c.fill(); }
  } else if (o.k === 'duck') {
    c.beginPath(); c.ellipse(r * 0.1, r * 0.1, r, r * 0.8, 0, 0, 6.3); c.fillStyle = '#ffd23f'; c.fill(); inkStroke(c, lw);
    c.beginPath(); c.arc(-r * 0.35, -r * 0.62, r * 0.52, 0, 6.3); c.fillStyle = '#ffe36b'; c.fill(); inkStroke(c, lw);
    c.beginPath(); c.moveTo(-r * 0.8, -r * 0.62); c.quadraticCurveTo(-r * 1.25, -r * 0.6, -r * 1.2, -r * 0.42); c.quadraticCurveTo(-r * 0.95, -r * 0.38, -r * 0.78, -r * 0.48); c.closePath(); c.fillStyle = '#ff8a3d'; c.fill(); inkStroke(c, lw * 0.9);
    c.beginPath(); c.arc(-r * 0.45, -r * 0.75, r * 0.12, 0, 6.3); c.fillStyle = '#1d1236'; c.fill(); c.beginPath(); c.arc(-r * 0.48, -r * 0.78, r * 0.05, 0, 6.3); c.fillStyle = '#7ff6ff'; c.fill();
    c.beginPath(); c.moveTo(r * 0.5, -r * 0.05); c.quadraticCurveTo(r * 0.3, r * 0.2, r * 0.75, r * 0.25); c.lineWidth = lw; c.strokeStyle = '#e8b730'; c.stroke();
  } else {
    c.save(); c.beginPath(); c.arc(0, 0, r, 0, 6.3); c.clip(); for (let k = -3; k <= 3; k++) { c.fillStyle = k % 2 ? '#ff5f6f' : '#fff8e8'; c.fillRect(-r + (k + 3) * r / 3.5, -r, r / 3.5 + 1, r * 2); } c.restore();
    c.beginPath(); c.arc(0, 0, r, 0, 6.3); inkStroke(c, lw);
    c.beginPath(); c.moveTo(0, -r); c.lineTo(0, -r * 1.5); inkStroke(c, lw); c.beginPath(); c.arc(0, -r * 1.55, r * 0.16, 0, 6.3); c.fillStyle = Math.sin(t * 4) > 0 ? '#ffd23f' : '#8a6a20'; c.fill(); inkStroke(c, lw * 0.7);
  }
  c.restore();
  // foam ring where it sits in the water
  const f = P3(o.x, 0, LANE), fr = Math.sqrt(Math.max(0, o.r * o.r - o.y * o.y)) * z;
  c.beginPath(); c.ellipse(f.x, f.y, fr * 1.08, fr * 0.22, 0, 0, 6.3); c.lineWidth = Math.max(2, z * 0.1); c.strokeStyle = 'rgba(255,255,255,0.85)'; c.stroke();
}

/* ---------------- the crew (and their parents): big round heads, googly eyes, and one metal ear-bolt ---------------- */
const KIDS = {
  sprocket: { skin: '#ecd08a', suit: '#3b47c4', cape: '#ff4d5e', bald: true, brows: true },
  widget:   { skin: '#ecd896', baby: true, curl: true, tooth: 1 },
  gizmo:    { skin: '#6b4a2b', curls: true, shorts: '#3b47c4', tooth: 1 },
  dad:      { skin: '#d9b98a', suit: '#6a7290', adult: true, bald: true, stache: true },
  mom:      { skin: '#ecc9a0', suit: '#ff8ac0', adult: true, bun: true },
};
function drawKid(c, k, o) {
  const K = KIDS[k], lw = o.lw || 0.06, t = o.t || 0, ang = o.ang === undefined ? 0.5 : o.ang;
  const st = (w, col) => { c.lineWidth = w; c.strokeStyle = col || INK; c.lineJoin = 'round'; c.lineCap = 'round'; c.stroke(); };
  const skin = o.flash ? '#ffffff' : K.skin, suit = o.flash ? '#ffffff' : K.suit, A = K.adult ? 1.2 : 1;
  c.save(); c.scale(A, A);
  if (K.cape) { const fl = Math.sin(t * 6) * 0.04 + (o.walk ? 0.1 : 0); c.beginPath(); c.moveTo(-0.1, 0.7); c.quadraticCurveTo(-0.46 - fl, 0.5, -0.44 - fl * 2, 0.04); c.lineTo(-0.06, 0.12); c.closePath(); c.fillStyle = K.cape; c.fill(); st(lw); }
  c.beginPath(); c.arc(-0.3, 0.4, 0.1, 0, 6.3); c.fillStyle = skin; c.fill(); st(lw);
  const step = o.walk ? Math.sin(t * 14) * 0.06 : 0;
  for (const sd of [-1, 1]) { c.beginPath(); c.ellipse(sd * 0.14 + 0.03 + sd * step, 0.05, 0.13, 0.07, 0, 0, 6.3); c.fillStyle = k === 'sprocket' ? K.cape : K.adult ? '#4a4a5e' : skin; c.fill(); st(lw * 0.8); }
  // a round little body: a superhero suit, a diaper, swim shorts, overalls or a dress
  const body = () => { c.beginPath(); c.ellipse(0, 0.4, 0.34, 0.34, 0, 0, 6.3); };
  body(); c.fillStyle = suit || skin; c.fill();
  c.save(); body(); c.clip();
  if (K.baby) { c.fillStyle = '#ffffff'; c.fillRect(-0.4, 0.02, 0.8, 0.27); c.fillStyle = '#ffd23f'; c.fillRect(0.14, 0.22, 0.06, 0.06); }
  if (K.shorts) { c.fillStyle = K.shorts; c.fillRect(-0.4, 0.02, 0.8, 0.24); }
  if (k === 'dad') { c.fillStyle = '#ffd23f'; c.fillRect(-0.4, 0.5, 0.8, 0.05); }
  c.restore(); body(); st(lw);
  if (K.baby) { c.beginPath(); c.moveTo(-0.33, 0.29); c.quadraticCurveTo(0, 0.22, 0.33, 0.29); st(lw * 0.7); }
  if (k === 'sprocket') {
    c.beginPath(); c.moveTo(0.1, 0.62); c.lineTo(0.24, 0.5); c.lineTo(0.1, 0.32); c.lineTo(-0.04, 0.5); c.closePath(); c.fillStyle = o.flash ? '#fff' : '#ffd23f'; c.fill(); st(lw * 0.7);
    c.save(); c.translate(0.1, 0.48); c.scale(0.01, -0.01); c.font = '400 17px "Lilita One",sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = '#ff3b4e'; c.fillText('S', 0, 0); c.restore();
  }
  // the big round head
  const hx = 0.02, hy = 1.0, hr = 0.36;
  if (K.bun) { c.beginPath(); c.arc(hx - 0.14, hy + hr + 0.02, 0.14, 0, 6.3); c.fillStyle = '#7a4a2a'; c.fill(); st(lw); }
  c.beginPath(); c.arc(hx, hy, hr, 0, 6.3); c.fillStyle = skin; c.fill(); st(lw);
  if (K.bun) { c.save(); c.beginPath(); c.arc(hx, hy, hr, 0, 6.3); c.clip(); c.fillStyle = '#7a4a2a'; c.beginPath(); c.ellipse(hx - 0.05, hy + hr * 0.8, hr * 1.05, hr * 0.42, 0, 0, 6.3); c.fill(); c.restore(); c.beginPath(); c.arc(hx, hy, hr, 0, 6.3); st(lw); }
  c.beginPath(); c.arc(hx - hr * 0.92, hy - 0.03, 0.075, 0, 6.3); c.fillStyle = '#b9b5cc'; c.fill(); st(lw * 0.7);
  c.beginPath(); c.moveTo(hx - hr * 0.92 - 0.04, hy - 0.03); c.lineTo(hx - hr * 0.92 + 0.04, hy - 0.03); c.moveTo(hx - hr * 0.92, hy - 0.07); c.lineTo(hx - hr * 0.92, hy + 0.01); st(lw * 0.45);
  if (K.adult) { const sw = Math.sin(t * 3 + (o.seed || 0)) * 0.04; c.beginPath(); c.moveTo(hx - 0.1, hy + hr - 0.02); c.lineTo(hx - 0.14 + sw, hy + hr + 0.2); st(lw * 0.8); c.beginPath(); c.arc(hx - 0.14 + sw, hy + hr + 0.24, 0.05, 0, 6.3); c.fillStyle = '#ffd23f'; c.fill(); st(lw * 0.6); }
  if (K.curls) { c.fillStyle = '#1a1210'; for (let i = 0; i < 7; i++) { const a = 0.55 + i * 0.33; c.beginPath(); c.arc(hx + Math.cos(a) * hr * 0.92, hy + Math.sin(a) * hr * 0.92, 0.085, 0, 6.3); c.fill(); st(lw * 0.5); } }
  if (K.curl) { c.beginPath(); c.moveTo(hx - 0.02, hy + hr - 0.01); c.bezierCurveTo(hx - 0.04, hy + hr + 0.14, hx + 0.12, hy + hr + 0.12, hx + 0.08, hy + hr + 0.05); st(lw * 0.7); }
  // googly eyes looking along the aim
  const lookX = Math.cos(ang) * 0.035, lookY = Math.sin(ang) * 0.03;
  for (const ex of [0.04, 0.24]) {
    c.beginPath(); c.ellipse(hx + ex, hy + 0.05, 0.12, 0.14, 0, 0, 6.3); c.fillStyle = '#ffffff'; c.fill(); st(lw * 0.8);
    c.beginPath(); c.ellipse(hx + ex + 0.03 + lookX, hy + 0.03 + lookY, 0.045, 0.035, 0, 0, 6.3); c.fillStyle = INK; c.fill();
    if (o.blink || o.mood === 2) { c.save(); c.beginPath(); c.ellipse(hx + ex, hy + 0.05, 0.12, 0.14, 0, 0, 6.3); c.clip(); c.fillStyle = skin; c.fillRect(hx + ex - 0.13, o.blink ? hy - 0.1 : hy + 0.05, 0.26, 0.2); c.restore(); c.beginPath(); c.ellipse(hx + ex, hy + 0.05, 0.12, 0.14, 0, 0, 6.3); st(lw * 0.8); }
  }
  if (K.brows) { c.beginPath(); c.moveTo(hx - 0.06, hy + 0.24); c.lineTo(hx + 0.1, hy + 0.2); c.moveTo(hx + 0.17, hy + 0.2); c.lineTo(hx + 0.33, hy + 0.24); st(lw * 0.9); }
  if (K.stache) { c.beginPath(); c.ellipse(hx + 0.16, hy - 0.15, 0.14, 0.05, 0, 0, 6.3); c.fillStyle = '#5a3a2a'; c.fill(); st(lw * 0.6); }
  c.beginPath(); if (o.mood === 2 || o.shout) c.ellipse(hx + 0.16, hy - 0.2, 0.05, 0.06, 0, 0, 6.3); else { c.moveTo(hx + 0.1, hy - 0.2); c.lineTo(hx + 0.2, hy - 0.2); } st(lw * 0.7);
  if (K.tooth && !o.shout) { c.fillStyle = '#ffffff'; c.fillRect(hx + 0.12, hy - 0.27, 0.05, 0.06); c.strokeStyle = INK; c.lineWidth = lw * 0.4; c.strokeRect(hx + 0.12, hy - 0.27, 0.05, 0.06); }
  // the throwing arm, out along the aim, with a round hand
  const sleeve = K.suit && k !== 'mom' ? suit : skin;
  if (o.gun) gunInHands(c, k, true, o, { x: 0.16, y: 0.48 }, sleeve, skin, lw);
  else if (!o.noArm) {
    const sx = 0.16, sy = 0.48, L = 0.36, ax = sx + Math.cos(ang) * L, ay = sy + Math.sin(ang) * L;
    c.beginPath(); c.moveTo(sx, sy); c.lineTo(ax, ay); st(0.15); c.beginPath(); c.moveTo(sx, sy); c.lineTo(ax, ay); st(0.08, sleeve);
    c.beginPath(); c.arc(ax, ay, 0.09, 0, 6.3); c.fillStyle = skin; c.fill(); st(lw);
  }
  c.restore();
}
// Rivet: a scruffy brown dog with floppy red ears (and a bolt on his collar)
function drawPetShape(c, t, happy, lw) {
  const st = w => { c.lineWidth = w; c.strokeStyle = INK; c.lineJoin = 'round'; c.lineCap = 'round'; c.stroke(); };
  const wag = Math.sin(t * (happy ? 22 : 8)) * 0.35, brown = '#b87a55', ear = '#8a1a1a', hb = Math.sin(t * 2) * 0.02;
  const tail = () => { c.beginPath(); c.moveTo(-0.3, 0.32); c.quadraticCurveTo(-0.45, 0.4 + Math.sin(wag) * 0.1, -0.52 - Math.cos(wag) * 0.05, 0.5 + Math.sin(wag) * 0.14); };
  tail(); st(lw * 3); tail(); c.lineWidth = lw * 1.4; c.strokeStyle = brown; c.stroke();
  for (const lx of [-0.2, -0.06, 0.08, 0.2]) { c.beginPath(); c.ellipse(lx, 0.1, 0.06, 0.11, 0, 0, 6.3); c.fillStyle = brown; c.fill(); st(lw * 0.8); }
  c.beginPath(); c.ellipse(-0.02, 0.28, 0.34, 0.17, 0, 0, 6.3); c.fillStyle = brown; c.fill(); st(lw);
  c.beginPath(); c.arc(0.34, 0.56 + hb, 0.22, 0, 6.3); c.fillStyle = brown; c.fill(); st(lw);
  const flop = Math.sin(t * 3) * 0.06;
  c.beginPath(); c.moveTo(0.22, 0.74 + hb); c.lineTo(0.06, 0.62 + hb - flop); c.lineTo(0.14, 0.48 + hb - flop); c.closePath(); c.fillStyle = ear; c.fill(); st(lw * 0.8);
  c.beginPath(); c.moveTo(0.34, 0.78 + hb); c.lineTo(0.3, 0.98 + hb + flop); c.lineTo(0.44, 0.84 + hb); c.closePath(); c.fillStyle = ear; c.fill(); st(lw * 0.8);
  c.beginPath(); c.ellipse(0.5, 0.5 + hb, 0.12, 0.08, 0, 0, 6.3); c.fillStyle = '#d9a07a'; c.fill(); st(lw * 0.7);
  c.beginPath(); c.ellipse(0.47, 0.42 + hb, 0.045, 0.07, 0, 0, 6.3); c.fillStyle = '#ff5f6f'; c.fill(); st(lw * 0.5);
  c.beginPath(); c.ellipse(0.6, 0.53 + hb, 0.06, 0.045, 0, 0, 6.3); c.fillStyle = '#111'; c.fill();
  for (const ex of [0.3, 0.42]) { c.beginPath(); c.arc(ex, 0.64 + hb, 0.055, 0, 6.3); c.fillStyle = '#fff'; c.fill(); st(lw * 0.6); c.beginPath(); c.arc(ex + 0.015, 0.635 + hb, 0.025, 0, 6.3); c.fillStyle = INK; c.fill(); }
  c.beginPath(); c.moveTo(0.16, 0.42); c.quadraticCurveTo(0.3, 0.36, 0.42, 0.4); c.lineWidth = lw * 1.6; c.strokeStyle = '#ffd23f'; c.stroke();
  c.beginPath(); c.arc(0.3, 0.33, 0.04, 0, 6.3); c.fillStyle = '#b9b5cc'; c.fill(); st(lw * 0.5);
}
/* ---------------- robots ---------------- */
const EYE = { crew: '#7ff6ff', foe: '#ff6b6b' };
// a robot stands on its feet at (x, y - r). Local units are metres scaled by size (s = r / 0.5), y up, facing right.
function drawBotShape(c, k, o) {
  o = o || {};
  if (k === 'rivet') { c.scale(1.25, 1.25); drawPetShape(c, o.t || 0, o.happy, (o.lw || 0.06) / 1.25); return; }
  if (KIDS[k]) return drawKid(c, k, o);
  const def = BOTS[k], col = o.col || def.color, crew = !!def.crew, lw = o.lw || 0.06, t = o.t || 0, face = o.face || 1, ang = o.ang === undefined ? 0.5 : o.ang;
  const st = (w, sc) => { c.lineWidth = w; c.strokeStyle = sc || INK; c.lineJoin = 'round'; c.lineCap = 'round'; c.stroke(); };
  const heavy = k === 'heavy', boss = k === 'boss', sniper = k === 'sniper';
  const bw = heavy || boss ? 0.44 : sniper ? 0.3 : 0.36;
  const bodyCol = o.flash ? '#ffffff' : col;
  // the back arm and gear
  if (k === 'bomber') { c.beginPath(); c.arc(-0.36, 0.6, 0.24, 0, 6.3); c.fillStyle = '#2a2a3a'; c.fill(); st(lw); c.beginPath(); c.moveTo(-0.42, 0.84); c.quadraticCurveTo(-0.5, 1.0, -0.36, 1.06); st(lw * 0.8); c.beginPath(); c.arc(-0.36, 1.07, 0.05 + (Math.sin(t * 20) > 0 ? 0.02 : 0), 0, 6.3); c.fillStyle = '#ffd23f'; c.fill(); }
  c.beginPath(); c.moveTo(-bw * 0.7, 0.62); c.lineTo(-bw - 0.12, 0.42); st(0.13); c.beginPath(); c.moveTo(-bw * 0.7, 0.62); c.lineTo(-bw - 0.12, 0.42); st(0.07, shadeHex(col, -0.25));
  // legs (tracks for the heavies)
  if (heavy || boss) {
    rrect(c, -0.42, 0, 0.84, 0.26, 0.12); c.fillStyle = '#4a4a5e'; c.fill(); st(lw);
    for (let i = 0; i < 4; i++) { c.beginPath(); c.arc(-0.27 + i * 0.18, 0.13, 0.06, 0, 6.3); c.fillStyle = '#b9b5cc'; c.fill(); st(lw * 0.6); }
  } else {
    const step = o.walk ? Math.sin(t * 14) * 0.05 : 0;
    for (const s of [-1, 1]) { rrect(c, s * 0.15 - 0.05, 0.06 + (s > 0 ? step : -step), 0.1, 0.24, 0.04); c.fillStyle = '#6a6a82'; c.fill(); st(lw * 0.8); c.beginPath(); c.ellipse(s * 0.15 + 0.04, 0.05, 0.13, 0.07, 0, 0, 6.3); c.fillStyle = '#4a4a5e'; c.fill(); st(lw * 0.8); }
  }
  // body
  const by0 = heavy || boss ? 0.24 : 0.26, by1 = sniper ? 0.74 : 0.8;
  rrect(c, -bw, by0, bw * 2, by1 - by0, 0.12);
  const g = c.createLinearGradient(0, by1, 0, by0); g.addColorStop(0, shadeHex(bodyCol, 0.25)); g.addColorStop(1, shadeHex(bodyCol, -0.15)); c.fillStyle = g; c.fill(); st(lw);
  rrect(c, -bw * 0.55, by0 + 0.08, bw * 1.1, (by1 - by0) * 0.5, 0.06); c.fillStyle = 'rgba(255,255,255,0.35)'; c.fill();
  if (k === 'sprocket') { c.save(); c.translate(0, by0 + 0.22); c.rotate(t * 1.5); gearPath(c, 0.1, 6); c.fillStyle = '#ffd23f'; c.fill(); st(lw * 0.6); c.restore(); }
  else if (crew) { c.fillStyle = INK; for (const dx of [-0.12, 0, 0.12]) { c.beginPath(); c.arc(dx, by0 + 0.2, 0.025, 0, 6.3); c.fill(); } }
  else if (k === 'grunt') { c.fillStyle = '#c0682e'; c.globalAlpha = 0.8; c.beginPath(); c.ellipse(-0.14, by0 + 0.12, 0.09, 0.06, 0.3, 0, 6.3); c.fill(); c.globalAlpha = 1; }
  if (heavy || boss) for (const s of [-1, 1]) { rrect(c, s * (bw + 0.02) - 0.13, by1 - 0.2, 0.26, 0.22, 0.08); c.fillStyle = boss ? '#ffd23f' : '#b9b5cc'; c.fill(); st(lw); }
  // neck and head
  const hy0 = by1 + 0.04, hy1 = hy0 + (sniper ? 0.44 : 0.48), hw = boss ? 0.38 : 0.34;
  c.fillStyle = '#6a6a82'; c.fillRect(-0.07, by1 - 0.02, 0.14, 0.08);
  rrect(c, -hw, hy0, hw * 2, hy1 - hy0, 0.12); c.fillStyle = o.flash ? '#ffffff' : shadeHex(col, 0.1); c.fill(); st(lw);
  // the screen face: eyes look along the aim, angry brows on the other side, X eyes when nearly scrapped
  rrect(c, -hw + 0.08, hy0 + 0.08, hw * 2 - 0.12, hy1 - hy0 - 0.16, 0.08); c.fillStyle = '#1d1236'; c.fill(); st(lw * 0.6);
  const ec = o.eye || (crew ? EYE.crew : EYE.foe), ey = (hy0 + hy1) / 2, lookX = Math.cos(ang) * 0.04 + 0.03, lookY = Math.sin(ang) * 0.03;
  c.fillStyle = ec; c.strokeStyle = ec;
  for (const s of [-1, 1]) {
    const ex = s * 0.11 + lookX, yy = ey + lookY;
    if (o.mood === 2) { c.lineWidth = 0.035; c.beginPath(); c.moveTo(ex - 0.045, yy - 0.045); c.lineTo(ex + 0.045, yy + 0.045); c.moveTo(ex + 0.045, yy - 0.045); c.lineTo(ex - 0.045, yy + 0.045); c.stroke(); }
    else if (o.blink) c.fillRect(ex - 0.05, yy - 0.01, 0.1, 0.02);
    else { rrect(c, ex - 0.04, yy - 0.06, 0.08, 0.12, 0.04); c.fill(); }
  }
  if (!crew) { c.lineWidth = 0.03; c.beginPath(); c.moveTo(0.02 + lookX, ey + 0.1); c.lineTo(0.17 + lookX, ey + 0.07); c.moveTo(-0.02 + lookX, ey + 0.1); c.lineTo(-0.17 + lookX, ey + 0.07); c.strokeStyle = ec; c.stroke(); }
  else if (!o.mood) { c.lineWidth = 0.025; c.beginPath(); c.arc(lookX, ey - 0.06, 0.05, 0.3, Math.PI - 0.3); c.strokeStyle = ec; c.stroke(); }
  if (sniper) { c.beginPath(); c.arc(0.11 + lookX, ey + lookY, 0.09, 0, 6.3); c.lineWidth = 0.03; c.strokeStyle = '#ffd23f'; c.stroke(); }
  // hats and antennas
  const sway = Math.sin(t * 3 + (o.seed || 0)) * 0.04;
  if (k === 'widget') { c.beginPath(); c.arc(0, hy1, 0.2, Math.PI, 0); c.fillStyle = '#ff5fa2'; c.fill(); st(lw * 0.8); c.beginPath(); c.moveTo(0, hy1 + 0.2); c.lineTo(0, hy1 + 0.28); st(lw * 0.8); const sp = o.spin ? t * 30 : t * 3; c.save(); c.translate(0, hy1 + 0.29); c.scale(Math.cos(sp), 1); c.beginPath(); c.ellipse(0, 0, 0.22, 0.04, 0, 0, 6.3); c.fillStyle = '#ffd23f'; c.fill(); st(lw * 0.6); c.restore(); }
  else if (k === 'gizmo') { c.beginPath(); c.arc(0, hy0 + 0.2, hw + 0.04, Math.PI * 1.05, -Math.PI * 0.05); st(0.06); for (const s of [-1, 1]) { rrect(c, s * (hw + 0.04) - 0.07, hy0 + 0.08, 0.14, 0.22, 0.06); c.fillStyle = '#ff5fa2'; c.fill(); st(lw * 0.8); } }
  else if (k === 'grunt') {
    // a pirate: a spotted bandana knotted at the back, and an eyepatch
    c.beginPath(); c.moveTo(-hw - 0.03, hy1 - 0.1); c.quadraticCurveTo(0, hy1 + 0.2, hw + 0.03, hy1 - 0.1); c.closePath(); c.fillStyle = '#ff3b4e'; c.fill(); st(lw * 0.8);
    c.fillStyle = '#fff'; for (const dx of [-0.15, 0, 0.15]) { c.beginPath(); c.arc(dx, hy1 - 0.02, 0.025, 0, 6.3); c.fill(); }
    c.beginPath(); c.moveTo(-hw, hy1 - 0.06); c.lineTo(-hw - 0.16, hy1 - 0.16); c.moveTo(-hw, hy1 - 0.06); c.lineTo(-hw - 0.12, hy1 - 0.25); st(0.05, '#ff3b4e');
    c.beginPath(); c.moveTo(-hw, hy1 - 0.08); c.lineTo(hw, ey - 0.01); st(0.02); c.beginPath(); c.ellipse(0.11 + lookX, ey + lookY, 0.075, 0.085, 0, 0, 6.3); c.fillStyle = '#111'; c.fill();
  }
  else if (boss) {
    c.beginPath(); c.moveTo(-hw - 0.14, hy1 + 0.02); c.quadraticCurveTo(0, hy1 + 0.5, hw + 0.14, hy1 + 0.02); c.quadraticCurveTo(0, hy1 + 0.12, -hw - 0.14, hy1 + 0.02); c.fillStyle = '#2a1450'; c.fill(); st(lw);
    c.save(); c.translate(0, hy1 + 0.2); c.rotate(t); gearPath(c, 0.08, 6); c.fillStyle = '#ffd23f'; c.fill(); c.restore();
  } else {
    const tall = sniper ? 0.34 : 0.22; c.beginPath(); c.moveTo(0, hy1); c.lineTo(sway, hy1 + tall); st(lw * 0.8);
    c.beginPath(); c.arc(sway, hy1 + tall + 0.05, sniper ? 0.08 : 0.06, 0, 6.3); c.fillStyle = crew ? '#ffd23f' : (Math.sin(t * 5 + (o.seed || 0)) > 0 ? '#ff5f6f' : '#8a2030'); c.fill(); st(lw * 0.6);
    if (sniper) { c.beginPath(); c.ellipse(sway, hy1 + tall + 0.05, 0.14, 0.05, -0.4, 0, 6.3); st(lw * 0.6); }
  }
  if (o.gun) { gunInHands(c, k, false, o, { x: bw * 0.6, y: by1 - 0.14 }, shadeHex(col, -0.1), '#b9b5cc', lw); return; }
  // the front arm, pointing along the aim, holding whatever it throws
  const sx0 = bw * 0.6, sy0 = by1 - 0.14, L = 0.42, ax = sx0 + Math.cos(ang) * L, ay = sy0 + Math.sin(ang) * L;
  c.beginPath(); c.moveTo(sx0, sy0); c.lineTo(ax, ay); st(0.15); c.beginPath(); c.moveTo(sx0, sy0); c.lineTo(ax, ay); st(0.08, shadeHex(col, -0.1));
  c.save(); c.translate(ax, ay); c.rotate(ang);
  if (crew) { rrect(c, -0.04, -0.08, 0.28, 0.16, 0.05); c.fillStyle = '#b9b5cc'; c.fill(); st(lw * 0.8); c.fillStyle = col; c.fillRect(0.12, -0.08, 0.05, 0.16); c.beginPath(); c.arc(0.25, 0, 0.05, 0, 6.3); c.fillStyle = INK; c.fill(); }
  else if (def.weapon === 'missile') { rrect(c, -0.05, -0.12, 0.34, 0.24, 0.06); c.fillStyle = '#4a4a5e'; c.fill(); st(lw * 0.8); c.fillStyle = '#ff5f6f'; c.beginPath(); c.arc(0.27, 0, 0.06, 0, 6.3); c.fill(); }
  else if (def.weapon === 'bomb') { c.beginPath(); c.arc(0.08, 0, 0.1, 0, 6.3); c.fillStyle = '#2a2a3a'; c.fill(); st(lw * 0.7); }
  else { c.beginPath(); c.moveTo(-0.02, 0); c.lineTo(0.2, 0); st(0.06); c.beginPath(); c.arc(0.22, 0, 0.06, 0.6, 5.7); st(0.05); }
  c.restore();
}
function drawBot(c, b, t, sim) {
  const z = cam.z, s = b.r / 0.5, q = P3(b.x, b.y - b.r, LANE);
  if (q.x < -80 || q.x > W + 80) return;
  const hit = clamp(1 - (sim.t - b.hitT) / 0.18, 0, 1), air = !b.ground && b.airT > 0.05;
  const breathe = calm() ? 0 : Math.sin(t * 3 + b.id) * 0.015, sq = hit * 0.14;
  const tilt = air ? clamp(-b.vx * 0.07 * (b.team === 'crew' ? 1 : -1), -0.6, 0.6) : 0;
  // a soft shadow on whatever it stands on
  dropShadow(c, sim, b.x, b.y - b.r, b.r * 0.75);
  c.save(); c.translate(q.x, q.y); c.scale(z * s, -z * s);
  c.scale(b.walk || (b.team === 'crew' ? 1 : -1), 1); c.rotate(tilt); c.scale(1 + sq, 1 - sq + breathe);
  const mine = sim.shooter === b && sim.turn === 'player';
  const ang = mine && G.aiming ? G.aim.a : b.aimA;
  const armed = sim.shooter === b && (sim.state === 'aim' || sim.state === 'think' || sim.state === 'fly');
  drawBotShape(c, b.k, { t, ang, happy: b.k === 'rivet' && G.petHappy > 0, gun: armed, lit: armed && sim.state === 'think', recoil: clamp(1 - (G.time - (b.recoilT === undefined ? -9 : b.recoilT)) / 0.3, 0, 1), lw: lineW() / (z * s), flash: hit > 0.5, mood: b.hp / b.max < 0.3 ? 2 : 0, blink: ((t + b.id * 0.73) % 3.7) < 0.12, seed: b.id, spin: air, walk: air || !!b.walk });
  c.restore();
}
// Rivet, on the craft
function drawPet(c, pet, t) {
  const z = cam.z, q = P3(pet.x, pet.y, LANE + 0.25);
  c.save(); c.translate(q.x, q.y); c.scale(z, -z); drawPetShape(c, t, G.petHappy > 0, lineW() / z); c.restore();
}
// health bars float above everyone; the bot whose turn it is gets a bouncing arrow
function drawHud3D(c, sim, t) {
  const z = cam.z;
  for (const b of sim.bots) {
    if (b.dead) continue;
    const top = b.y + b.r * (HEAD + 1) + 0.25, q = P3(b.x, top, LANE), w = Math.max(30, Math.min(64, z * 1.2)), h = Math.max(7, Math.min(11, z * 0.2));
    const f = b.hp / b.max, shown = b.shownHp === undefined ? (b.shownHp = f) : (b.shownHp += (f - b.shownHp) * 0.12);
    rrect(c, q.x - w / 2, q.y - h, w, h, h / 2); c.fillStyle = 'rgba(42,20,80,0.55)'; c.fill();
    if (shown > f + 0.01) { rrect(c, q.x - w / 2, q.y - h, w * shown, h, h / 2); c.fillStyle = '#ffffff'; c.fill(); }
    if (f > 0) { rrect(c, q.x - w / 2, q.y - h, Math.max(h, w * f), h, h / 2); c.fillStyle = f > 0.55 ? '#2ee6a6' : f > 0.28 ? '#ffd23f' : '#ff5f6f'; c.fill(); }
    rrect(c, q.x - w / 2, q.y - h, w, h, h / 2); c.lineWidth = 2.5; c.strokeStyle = INK; c.stroke();
    if (sim.shooter === b && (sim.state === 'aim' || sim.state === 'think') && !G.ended) {
      const bob = calm() ? 0 : Math.abs(Math.sin(t * 5)) * 6, ay = q.y - h - 8 - bob, s = 9;
      c.beginPath(); c.moveTo(q.x - s, ay - s * 1.2); c.lineTo(q.x + s, ay - s * 1.2); c.lineTo(q.x, ay); c.closePath(); c.fillStyle = sim.turn === 'player' ? '#ffd23f' : '#ff5f6f'; c.fill(); inkStroke(c, 2.5);
    }
  }
  // speech bubbles
  for (const bb of G.bubbles) {
    const b = sim.bots.find(o => o.id === bb.id); if (!b || b.dead) continue;
    const q = P3(b.x, b.y + b.r * (HEAD + 1) + 1.15, LANE), k = Math.min(1, bb.t / 0.15, (bb.life - bb.t) / 0.2);
    if (k <= 0) continue;
    c.save(); c.globalAlpha = k; c.font = '600 15px "Fredoka",sans-serif'; const tw = c.measureText(bb.text).width + 20, th = 28, x = clamp(q.x - tw / 2, 6, W - tw - 6), y = q.y - th - 14;
    rrect(c, x, y, tw, th, 12); c.fillStyle = '#fff8e8'; c.fill(); inkStroke(c, 3);
    c.beginPath(); c.moveTo(q.x - 7, y + th - 1); c.lineTo(q.x, y + th + 10); c.lineTo(q.x + 7, y + th - 1); c.fillStyle = '#fff8e8'; c.fill(); c.beginPath(); c.moveTo(q.x - 7, y + th); c.lineTo(q.x, y + th + 10); c.lineTo(q.x + 7, y + th); inkStroke(c, 3);
    c.fillStyle = INK; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(bb.text, x + tw / 2, y + th / 2 + 1); c.restore();
  }
}

/* ---------------- shots ---------------- */
function drawShotShape(c, type, r, t, o) {
  o = o || {}; const lw = o.lw || 0.05;
  const st = w => { c.lineWidth = w; c.strokeStyle = INK; c.lineJoin = 'round'; c.lineCap = 'round'; c.stroke(); };
  if (type === 'ball') {
    const g = c.createRadialGradient(-r * 0.35, r * 0.35, r * 0.1, 0, 0, r); g.addColorStop(0, '#f4ffb0'); g.addColorStop(0.55, '#d7f34a'); g.addColorStop(1, '#a8c42a');
    c.save(); c.rotate(o.spin || 0); c.beginPath(); c.arc(0, 0, r, 0, 6.3); c.fillStyle = g; c.fill(); st(lw);
    c.save(); c.beginPath(); c.arc(0, 0, r, 0, 6.3); c.clip(); c.beginPath(); c.arc(-r * 1.3, 0, r * 0.9, 0, 6.3); c.moveTo(r * 2.2, 0); c.arc(r * 1.3, 0, r * 0.9, 0, 6.3); c.lineWidth = lw * 1.1; c.strokeStyle = '#ffffff'; c.stroke(); c.restore(); c.restore();
  } else if (type === 'grenade' || type === 'bomb') {
    if (type === 'grenade') {
      c.beginPath(); c.ellipse(0, -r * 0.1, r * 0.85, r, 0, 0, 6.3); const g = c.createRadialGradient(-r * 0.3, r * 0.3, r * 0.1, 0, 0, r); g.addColorStop(0, '#8fd06a'); g.addColorStop(1, '#3f7a2e'); c.fillStyle = g; c.fill(); st(lw);
      c.save(); c.beginPath(); c.ellipse(0, -r * 0.1, r * 0.85, r, 0, 0, 6.3); c.clip(); c.beginPath(); for (const yy of [-0.45, 0.05]) { c.moveTo(-r, yy * r); c.lineTo(r, yy * r); } c.moveTo(0, -r * 1.1); c.lineTo(0, r); c.lineWidth = lw * 0.7; c.strokeStyle = 'rgba(42,20,80,0.5)'; c.stroke(); c.restore();
      rrect(c, -r * 0.3, r * 0.8, r * 0.6, r * 0.32, r * 0.08); c.fillStyle = '#b9b5cc'; c.fill(); st(lw * 0.8);
      if (!o.fuse) { c.beginPath(); c.arc(r * 0.45, r * 1.05, r * 0.2, 0, 6.3); c.lineWidth = lw * 0.8; c.strokeStyle = '#ffd23f'; c.stroke(); }
    } else {
      const g = c.createRadialGradient(-r * 0.3, r * 0.3, r * 0.1, 0, 0, r); g.addColorStop(0, '#6a6a8a'); g.addColorStop(1, '#1a1a2a'); c.beginPath(); c.arc(0, 0, r, 0, 6.3); c.fillStyle = g; c.fill(); st(lw);
      c.beginPath(); c.moveTo(0, r); c.quadraticCurveTo(r * 0.3, r * 1.4, r * 0.55, r * 1.35); st(lw);
    }
    if (o.fuse) { const on = Math.sin(t * (o.fuseLeft < 0.5 ? 60 : 26)) > 0; c.beginPath(); c.arc(type === 'bomb' ? r * 0.55 : 0, type === 'bomb' ? r * 1.35 : r * 0.95, r * (on ? 0.3 : 0.18), 0, 6.3); c.fillStyle = on ? '#ff5f6f' : '#ffd23f'; c.fill(); }
  } else if (type === 'rocket' || type === 'missile') {
    const L = r * 2.6, body = type === 'rocket' ? '#f4f4ff' : '#5a5a72', nose = type === 'rocket' ? '#ff5f6f' : '#ff8a3d';
    if (o.flame !== false) { const fl = 1 + Math.sin(t * 50) * 0.25; c.beginPath(); c.moveTo(-L * 0.5, r * 0.35); c.lineTo(-L * (0.5 + 0.55 * fl), 0); c.lineTo(-L * 0.5, -r * 0.35); c.closePath(); c.fillStyle = '#ffd23f'; c.fill(); c.beginPath(); c.moveTo(-L * 0.5, r * 0.2); c.lineTo(-L * (0.5 + 0.3 * fl), 0); c.lineTo(-L * 0.5, -r * 0.2); c.closePath(); c.fillStyle = '#fff8e8'; c.fill(); }
    for (const s of [-1, 1]) { c.beginPath(); c.moveTo(-L * 0.45, 0); c.lineTo(-L * 0.62, s * r * 0.95); c.lineTo(-L * 0.28, s * r * 0.4); c.closePath(); c.fillStyle = nose; c.fill(); st(lw * 0.8); }
    c.beginPath(); c.moveTo(-L * 0.5, -r * 0.5); c.lineTo(L * 0.25, -r * 0.5); c.quadraticCurveTo(L * 0.55, 0, L * 0.25, r * 0.5); c.lineTo(-L * 0.5, r * 0.5); c.closePath(); c.fillStyle = body; c.fill(); st(lw);
    c.save(); c.clip(); c.fillStyle = nose; c.fillRect(L * 0.2, -r, L, r * 2); c.restore(); c.beginPath(); c.moveTo(-L * 0.5, -r * 0.5); c.lineTo(L * 0.25, -r * 0.5); c.quadraticCurveTo(L * 0.55, 0, L * 0.25, r * 0.5); c.lineTo(-L * 0.5, r * 0.5); c.closePath(); st(lw);
    c.beginPath(); c.arc(0, 0, r * 0.18, 0, 6.3); c.fillStyle = '#3ec1ff'; c.fill(); st(lw * 0.6);
  } else {                                  // the wrench
    c.save(); c.rotate(o.spin || 0);
    c.beginPath(); c.moveTo(-r * 1.4, 0); c.lineTo(r * 0.9, 0); c.lineWidth = r * 0.65; c.strokeStyle = INK; c.lineCap = 'round'; c.stroke(); c.lineWidth = r * 0.35; c.strokeStyle = '#c8c4dc'; c.stroke();
    c.beginPath(); c.arc(r * 1.2, 0, r * 0.55, 0.7, 5.6); c.lineWidth = r * 0.55; c.strokeStyle = INK; c.stroke(); c.lineWidth = r * 0.28; c.strokeStyle = '#c8c4dc'; c.stroke();
    c.restore();
  }
}
function drawShot(c, s, t) {
  const z = cam.z, q = P3(s.x, s.y, LANE);
  c.save(); c.translate(q.x, q.y); c.scale(z, -z);
  const fly = s.type === 'rocket' || s.type === 'missile';
  if (fly) c.rotate(Math.atan2(s.vy, s.vx));
  drawShotShape(c, s.type, s.def.r * (fly ? 1 : 1.15), t, { lw: lineW() / z, spin: -s.t * s.vx * 0.9, fuse: s.fuse >= 0, fuseLeft: s.fuse });
  c.restore();
}
const trails = new Map();
function recordTrails(sim) {
  for (const s of sim.shots) { if (!s.alive) continue; let tr = trails.get(s.id); if (!tr) trails.set(s.id, tr = { pts: [], col: WEAPONS[s.type].color || (s.team === 'foe' ? '#ff8a96' : '#ffffff') }); tr.pts.push({ x: s.x, y: s.y }); if (tr.pts.length > 20) tr.pts.shift(); }
  for (const [id, tr] of trails) if (!sim.shots.some(s => s.id === id && s.alive)) { tr.pts.shift(); if (!tr.pts.length) trails.delete(id); }
}
function drawTrails(c) {
  const z = cam.z;
  for (const tr of trails.values()) {
    const n = tr.pts.length; if (n < 2) continue;
    for (let i = 1; i < n; i++) { const a = P3(tr.pts[i - 1].x, tr.pts[i - 1].y, LANE), b = P3(tr.pts[i].x, tr.pts[i].y, LANE), k = i / n; c.globalAlpha = k * 0.7; c.beginPath(); c.moveTo(a.x, a.y); c.lineTo(b.x, b.y); c.lineWidth = z * 0.26 * k; c.lineCap = 'round'; c.strokeStyle = tr.col; c.stroke(); c.lineWidth = z * 0.08 * k; c.strokeStyle = '#fff'; c.stroke(); }
    c.globalAlpha = 1;
  }
}

/* ---------------- the whole stage ---------------- */
function drawScene(c, sim, t) {
  drawBackdrop(c);
  const plats = sim.plats.slice().sort((a, b) => (a.top - a.h) - (b.top - b.h));
  platShadows(c, sim.plats, sim.rounds);
  for (const p of plats) drawPlat(c, p, 1, t);
  for (const s of sim.shots) if (s.alive) dropShadow(c, sim, s.x, s.y - s.def.r, s.def.r * 1.2);
  for (const o of sim.rounds) drawRound(c, o, t);
  if (sim.pet) drawPet(c, sim.pet, t);
  for (const b of sim.bots) if (!b.dead) drawBot(c, b, t, sim);
  drawTrails(c);
  for (const s of sim.shots) if (s.alive) drawShot(c, s, t);
  for (const p of plats) drawPlat(c, p, 2, t);
  drawFront(c);
}

/* =====================================================================
   GAME: ties the battle, camera, input, effects and HUD together
   ===================================================================== */
const G = {
  idx: 0, level: null, sim: null, mode: 'idle', paused: false, acc: 0, time: 0, ended: false, endT: 0,
  aiming: false, aim: { a: 0.6, p: 0.6 }, press: null, weapon: 'ball', banner: null, bubbles: [], slow: 0, stop: 0,
  zoom: 0, follow: false, lastPath: null, path: [], kb: false, hintT: 0, petHappy: 0, menuSim: null,
};
const hudEls = {};
function hud(id, v) { const el = hudEls[id] || (hudEls[id] = $('#' + id)); if (el._v !== v) { el._v = v; el.innerHTML = v; } }
function showHint(text, secs) { const el = $('#hint'); if (!text) { el.classList.remove('on'); return; } el.textContent = text; el.classList.add('on'); G.hintT = secs || 5; }
function bubble(id, text, life) { G.bubbles = G.bubbles.filter(b => b.id !== id); G.bubbles.push({ id, text, t: 0, life: life || 1.6 }); }
const TAUNTS = ['Target acquired.', 'Beep boop. Duck!', 'Calculating… 404 mercy', 'Wrench incoming!', 'Rust in peace!', 'Hold still, meatbot.', 'Firmware: angry', 'Bolt from the blue!'];
const OUCH = ['Ow, my bolts!', 'Rude.', 'That dented me!', 'Error 418', 'Not the paint!'];

// the right-hand end of everything in a level (the sea past it is just sea)
function actionRight(sim) {
  let r = 12;
  for (const p of sim.plats) r = Math.max(r, p.x + p.w / 2 + (p.move ? p.move.ax : 0) + (p.slide > 0 ? 3.4 : 0));
  for (const o of sim.rounds) r = Math.max(r, o.x + o.r);
  for (const b of sim.bots) r = Math.max(r, b.x + b.r);
  return Math.min(sim.width, r + 1.8);
}
function topOf(sim) { let top = 4; for (const p of sim.plats) top = Math.max(top, p.top); for (const b of sim.bots) top = Math.max(top, b.y + b.r * 2); return top; }
// how the camera frames the battle: the whole fight when it fits, else it follows the action
function framing(level, sim) {
  const top = topOf(sim), w = actionRight(sim), padT = 64, padB = 98, above = top + 2.4 + DY * LANE, below = 1.0 + DY * -SEA_F;
  const zv = (H - padT - padB) / (above + below), zh = W / (w + 1.2 + DX * LANE);
  let z = Math.min(zv, zh), follow = false;
  if (z < 17 && G.zoom === 0) { z = Math.min(zv, Math.max(17, W / 18)); follow = W / z < w; }
  const sy0 = padT + (H - padT - padB) / 2 + (above - below) * z / 2;
  return { z, y: (sy0 - H / 2) / z, x: (w + DX * LANE) / 2, follow, half: W / 2 / z, w };
}
function focusX() {
  const s = G.sim, fr = G.frame;
  if (!fr.follow) return fr.x;
  const live = s.shots.find(o => o.alive);
  if (live) return live.x;
  if (s.state === 'think' || (s.turn === 'enemy' && s.state === 'fly')) return s.shooter ? s.shooter.x - fr.half * 0.4 : fr.x;
  return (s.shooter ? s.shooter.x : 5) + fr.half * 0.55;
}
function updateCamera(dt) {
  const fr = G.frame; camT.z = fr.z; camT.y = fr.y;
  camT.x = fr.follow ? clamp(focusX(), fr.half - 1.4, fr.w - fr.half + 1) : fr.x;
  const k = Math.min(1, dt * 3.5);
  cam.x += (camT.x - cam.x) * k; cam.y += (camT.y - cam.y) * k; cam.z += (camT.z - cam.z) * Math.min(1, dt * 5);
  view.shake = Math.max(0, view.shake - dt * 2.4); view.flash = Math.max(0, view.flash - dt * 1.6);
}
function opts() { return { tier: SAVE.tier, owned: SAVE.owned }; }
function startLevel(i) {
  hideAll(); G.idx = i; G.level = LEVELS[i]; G.sim = new Sim(G.level, opts()); G.mode = 'play'; G.paused = false; G.acc = 0; G.time = 0; G.ended = false; G.endT = 0;
  G.aiming = false; G.press = null; G.kb = false; G.weapon = 'ball'; G.bubbles = []; G.slow = 0; G.stop = 0; G.lastPath = null; G.path = []; G.petHappy = 0;
  parts.length = 0; trails.clear(); buildBg(G.level.theme, G.level.id);
  G.frame = framing(G.level, G.sim); cam.z = camT.z = G.frame.z; cam.y = camT.y = G.frame.y; cam.x = camT.x = G.frame.follow ? clamp(focusX(), G.frame.half - 1.4, G.frame.w - G.frame.half + 1) : G.frame.x;
  hud('hudLevel', `${i + 1}. ${G.level.name}`);
  $('#hud').classList.add('on'); $('#wbar').classList.add('on'); wbarSig = '';
  banner('YOUR TURN', `${G.sim.shooter.name} is up`, '#2ee6a6');
  if (G.level.hint && !SAVE.tips['lv' + G.level.id]) { showHint(G.level.hint, 7); SAVE.tips['lv' + G.level.id] = true; saveGame(); }
  else if (i === 0) showHint(G.level.hint, 6);
  say(`Level ${i + 1}: ${G.level.name}. ${G.level.foes.length} enemy bots. Par ${G.level.par}.`);
  $('#rotate').classList.toggle('on', G.frame.follow && H > W);
}
function stopLevel() { G.mode = 'idle'; $('#hud').classList.remove('on'); $('#wbar').classList.remove('on'); showHint(''); $('#rotate').classList.remove('on'); }
function banner(text, sub, col) { G.banner = { text, sub, col, t: 0 }; }

/* ---------------- events -> effects ---------------- */
function shake(v) { if (PR().shake && !calm()) view.shake = Math.max(view.shake, v); }
function botById(id) { return G.sim.bots.find(b => b.id === id); }
function handleEvent(e) {
  const f = clamp(36 / cam.z, 1, 1.9), sim = G.sim;
  switch (e.type) {
    case 'fire': { const fb = botById(e.id); if (fb) fb.recoilT = G.time; } fire(e.x, e.y, 6, 0.35); sparks(e.x, e.y, 6, '#fff3a0'); ringFx(e.x, e.y, 0.7, '#fff3a0'); smoke(e.x, e.y, 2, 0.4); puff(e.x, e.y, 6, '#ffffff', 2.5, 0.3, 0.45); shake(0.15); SFX.throw(e.weapon); buzz(10); if (e.team === 'crew') G.path = []; break;
    case 'bounce': {
      const soft = e.k === 'hippo' || e.k === 'duck' || e.k === 'buoy';
      sparks(e.x, e.y, Math.round(2 + Math.min(6, e.v / 3)), soft ? '#ffffff' : '#ffe36b'); SFX.bounce(e.k, e.v);
      if (soft) { const o = sim.rounds.find(r => Math.hypot(r.x - e.x, r.y - e.y) < r.r + 0.6); if (o) o.hitT = G.time; popText(e.x, e.y + 0.6, 'BOING', '#ffd23f', 0.42 * f, 0.7); }
      break;
    }
    case 'hit': {
      const b = botById(e.id), big = e.dmg >= 30;
      sparks(e.x, e.y, big ? 14 : 7, '#ffe36b'); scrap(e.x, e.y, big ? 6 : 3, b ? b.def.color : '#b9b5cc', 4, 2.5);
      popText(e.x, e.y + 0.9, `-${e.dmg}`, e.team === 'crew' ? '#ff8a96' : '#ffd23f', (big ? 0.62 : 0.48) * f);
      SFX.clank(big); shake(big ? 0.45 : 0.22); buzz(big ? 30 : 15);
      if (big && !calm()) G.stop = 0.07;
      if (b && !b.dead && b.k === 'rivet') { bubble(b.id, pick(['Yelp!', 'Arf?!', '*whimper*']), 1.2); SFX.bark(); }
      else if (b && !b.dead && Math.random() < 0.45) bubble(b.id, pick(OUCH), 1.3);
      break;
    }
    case 'boom': {
      ringFx(e.x, e.y, e.R * 0.9, '#ffd23f'); fire(e.x, e.y, e.big ? 18 : 12, e.big ? 0.9 : 0.7);
      smoke(e.x, e.y, e.big ? 12 : 8, e.big ? 1.3 : 1); sparks(e.x, e.y, e.big ? 24 : 16, '#ffcf4a');
      if (e.y < 1.2) splashFx(e.x, 12, false);
      if (!calm()) { view.flash = e.big ? 0.32 : 0.2; view.flashCol = '#fff3c8'; }
      shake(e.big ? 0.9 : 0.7); SFX.boom(e.big); buzz(e.big ? 70 : 50); break;
    }
    case 'splash': splashFx(e.x, 10, false, { k: e.weapon }); SFX.splash(false); break;
    case 'fizzle': puff(e.x, e.y, 4, 'rgba(255,255,255,0.8)', 1.5, 0.25, 0.45); break;
    case 'land': puff(e.x, e.y + 0.1, 5, 'rgba(255,255,255,0.75)', 2, 0.3, 0.5); SFX.bounce('raft', e.v); break;
    case 'grip': { const rv = sim.bots.find(o => o.k === 'rivet' && !o.dead); if (rv) { G.petHappy = 1.2; bubble(rv.id, 'Woof! Grip!', 1.2); SFX.bark(); sparks(e.x, e.y - 0.4, 5, '#7ff6ff'); } } break;
    case 'overboard': {
      splashFx(e.x, 26, true, { k: 'bot', col: e.color }); SFX.splash(true); SFX.ko(); shake(0.5); buzz(60);
      for (let i = 0; i < many(10); i++) addP({ k: 'bubble', x: e.x + (Math.random() - 0.5) * 0.8, y: -0.2 - Math.random() * 0.5, vy: 0.6 + Math.random(), r: 0.06 + Math.random() * 0.1, life: 1.5, t: -Math.random() * 0.6, ph: Math.random() * 6, d: LANE });
      popText(e.x, 2.6, e.team === 'foe' ? 'BOT OVERBOARD!' : 'MAN OVERBOARD!', e.team === 'foe' ? '#ff5fa2' : '#ff8a96', 0.75 * f, 1.6);
      if (e.team === 'foe' && e.last && !calm()) G.slow = 1.1;
      say(e.team === 'foe' ? 'Enemy bot knocked overboard!' : 'One of your crew went overboard!');
      break;
    }
    case 'ko': {
      ringFx(e.x, e.y, 2.2, '#ffd23f'); scrap(e.x, e.y, 16, e.color, 6, 4); sparks(e.x, e.y, 18, '#ffffff'); smoke(e.x, e.y, 8, 0.9); puff(e.x, e.y, 6, 'rgba(255,255,255,0.8)', 3, 0.5, 0.7);
      addP({ k: 'head', x: e.x, y: e.y + 0.6, vx: (Math.random() - 0.5) * 3, vy: 9, a: 0, va: (Math.random() - 0.5) * 16, r: e.r * 0.62, life: 2.4, t: 0, c: e.color, d: LANE });
      popText(e.x, e.y + 1.7, 'KO!', '#ffd23f', 0.8 * f, 1.4); SFX.ko(); SFX.boom(false); shake(0.6); buzz(60);
      if (!calm()) G.stop = 0.1;
      if (e.team === 'foe' && e.last && !calm()) G.slow = 1.1;
      say(e.team === 'foe' ? 'Enemy bot scrapped!' : 'One of your crew was scrapped!');
      break;
    }
    case 'turn': {
      const mine = e.turn === 'player', b = botById(e.id);
      banner(mine ? 'YOUR TURN' : 'ENEMY TURN', b ? (mine ? `${b.name} is up` : `${b.name} takes aim`) : '', mine ? '#2ee6a6' : '#ff5f6f');
      SFX.turn(mine); wbarSig = '';
      if (!mine && b && Math.random() < 0.6) bubble(b.id, pick(TAUNTS), 1.4);
      if (mine) { G.weapon = sim.ammo[G.weapon] > 0 ? G.weapon : 'ball'; say(`Your turn: ${b.name}. Shot ${sim.shotsTaken + 1}, par ${sim.level.par}.`); }
      else say(`Enemy turn: ${b ? b.name : ''}.`);
      if (G.path.length > 4) G.lastPath = G.path; G.path = [];
      break;
    }
  }
}

/* ---------------- main update ---------------- */
let wbarSig = '';
function update(dt) {
  dt = Math.min(dt, 0.05);
  if (G.mode === 'story') { updateStory(dt); return; }
  if (bg) bg.t += dt;
  if (G.mode === 'menu' && G.menuSim) { const s = G.menuSim; for (let i = 0; i < 2; i++) { s.t += DT; s.movePlats(); s.stepBots(); } updateParts(dt); return; }
  if (G.mode !== 'play') { updateParts(dt); return; }
  if (G.paused) return;
  const s = G.sim;
  if (G.slow > 0) G.slow -= dt;
  if (G.stop > 0) { G.stop -= dt; dt = 0; }
  const scale = G.slow > 0 ? 0.3 : 1, sd = dt * scale;
  G.time += sd; updateParts(sd);
  G.acc += sd; let n = 0;
  while (G.acc >= DT && n < 24) {
    s.step(); G.acc -= DT; n++;
    if (n % 2 === 0) recordTrails(s);
    const mine = s.shots.find(o => o.alive && o.team === 'crew'); if (mine && G.path.length < 400 && n % 2 === 0) G.path.push({ x: mine.x, y: mine.y });
  }
  if (n === 24) G.acc = 0;
  for (const e of s.drain()) handleEvent(e);
  // smoke behind rockets, spray off jet skis, a ticking fuse
  if (!calm()) {
    for (const o of s.shots) if (o.alive) {
      if ((o.type === 'rocket' || o.type === 'missile') && Math.random() < sd * 40) addP({ k: 'smoke', x: o.x - o.vx * 0.02, y: o.y - o.vy * 0.02, vx: 0, vy: 0.4, r: 0.18, life: 0.8, t: 0 });
      if (o.fuse >= 0 && Math.random() < sd * 8) SFX.fuse();
    }
    for (const p of s.plats) if (p.k === 'jet' && Math.random() < sd * 18) { const dir = -Math.sign(p.dx) || 1; addP({ k: 'drop', x: p.x + dir * p.w / 2, y: 0.1, vx: dir * (2 + Math.random() * 2), vy: 2 + Math.random() * 2, r: 0.06 + Math.random() * 0.05, life: 1.2, t: 0, d: LANE + (Math.random() - 0.5) }); }
  }
  for (const b of G.bubbles) b.t += sd; G.bubbles = G.bubbles.filter(b => b.t < b.life);
  if (G.petHappy > 0) G.petHappy -= sd;
  if (G.banner) { G.banner.t += dt; if (G.banner.t > 1.6) G.banner = null; }
  updateCamera(dt);
  if (G.hintT > 0) { G.hintT -= dt; if (G.hintT <= 0) showHint(''); }
  if ((s.state === 'won' || s.state === 'lost') && !G.ended) { G.endT += dt; if (G.endT > (s.state === 'won' ? 1.2 : 1.4)) { G.ended = true; if (s.state === 'won' && G.idx === LEVELS.length - 1 && !SAVE.seen.ending) playStory('ending', () => { SAVE.seen.ending = true; saveGame(); onEnd(s); }); else onEnd(s); } }
  // hud
  hud('hudShots', `<b>${s.shotsTaken}</b><small>/ par ${s.level.par}</small>`);
  $('#hudShots').classList.toggle('over', s.shotsTaken > s.level.par);
  hud('hudCredits', `⚙ ${fmtN(SAVE.credits)}`);
  syncWbar();
}

/* ---------------- the weapon bar ---------------- */
function syncWbar() {
  const s = G.sim, mine = s.turn === 'player' && s.state === 'aim', sig = PLAYER_WEAPONS.map(w => s.ammo[w]).join(',') + '|' + G.weapon + '|' + mine;
  if (sig === wbarSig) return; wbarSig = sig;
  const box = $('#wbar'); box.textContent = ''; box.classList.toggle('wait', !mine);
  PLAYER_WEAPONS.forEach((w, i) => {
    const d = WEAPONS[w], owned = w === 'ball' || SAVE.owned[w], n = s.ammo[w];
    const b = document.createElement('button'); b.className = 'wbtn' + (G.weapon === w ? ' on' : '') + (owned ? '' : ' locked') + (owned && !(n > 0) ? ' empty' : '');
    b.appendChild(shotIcon(w, 40));
    b.insertAdjacentHTML('beforeend', `<span class="key">${i + 1}</span><b>${d.name}</b><small>${!owned ? `🔒 ${d.cost} ⚙` : n === Infinity ? '∞' : `× ${n}`}</small>`);
    b.setAttribute('aria-label', `${d.name}: ${!owned ? 'locked, buy it in the Workshop' : n === Infinity ? 'unlimited' : n + ' left'}${G.weapon === w ? ', selected' : ''}`);
    b.setAttribute('aria-pressed', String(G.weapon === w));
    b.onclick = () => selectWeapon(w);
    box.appendChild(b);
  });
}
function selectWeapon(w) {
  const s = G.sim; if (!s || G.mode !== 'play') return;
  auInit();
  if (w !== 'ball' && !SAVE.owned[w]) { SFX.deny(); showHint(`${WEAPONS[w].name}s are sold in the Workshop for ${WEAPONS[w].cost} ⚙. Win battles to earn credits.`, 4); return; }
  if (!(s.ammo[w] > 0)) { SFX.deny(); showHint(`No ${WEAPONS[w].name.toLowerCase()}s left this battle.`, 3); return; }
  if (G.weapon !== w) { G.weapon = w; SFX.swap(); wbarSig = ''; say(`${WEAPONS[w].name} ready.`); if (!SAVE.tips['w_' + w]) { SAVE.tips['w_' + w] = true; saveGame(); showHint(`${WEAPONS[w].name}: ${WEAPONS[w].tip}`, 6); } }
}
const iconCache = {};
function shotIcon(w, px) {
  const key = w + px, d = Math.min(window.devicePixelRatio || 1, 2);
  let src = iconCache[key];
  if (!src) {
    src = document.createElement('canvas'); src.width = src.height = Math.round(px * d);
    const c = src.getContext('2d'); c.scale(d, d); c.translate(px / 2, px / 2);
    const r = WEAPONS[w].r, k = (w === 'rocket' || w === 'missile' ? 0.2 : 0.3) * px / r; c.scale(k, -k); if (w === 'rocket' || w === 'missile') c.rotate(0.6);
    drawShotShape(c, w, r, 0.3, { lw: 2.4 / k, flame: false, spin: 0.4 });
    iconCache[key] = src;
  }
  const cv = document.createElement('canvas'); cv.width = src.width; cv.height = src.height; cv.style.width = cv.style.height = px + 'px'; cv.getContext('2d').drawImage(src, 0, 0); cv.setAttribute('aria-hidden', 'true');
  return cv;
}
function botIcon(k, px) {
  const cv = document.createElement('canvas'), d = Math.min(window.devicePixelRatio || 1, 2); cv.width = cv.height = Math.round(px * d); cv.style.width = cv.style.height = px + 'px';
  const c = cv.getContext('2d'), sc = px / 1.7; c.scale(d, d); c.translate(px / 2, px * 0.94); c.scale(sc, -sc); if (!BOTS[k].crew) c.scale(-1, 1);
  drawBotShape(c, k, { t: 0.4, ang: 0.35, lw: 2.6 / sc }); cv.setAttribute('aria-hidden', 'true'); return cv;
}

/* ---------------- drawing ---------------- */
// the aim: an arrow out of the shooter's launcher, a short dotted guide, and the numbers
function drawAim(c, s, t) {
  const b = s.shooter; if (!b) return;
  const z = cam.z, d = WEAPONS[G.weapon], a = G.aim.a, p = G.aim.p, ca = Math.cos(a), sa = Math.sin(a), reach = b.r * CraftWars.MUZZLE;
  const ox = b.x + ca * reach, oy = b.y + b.r * 0.55 + sa * reach, v = p * d.vmax;
  // the guide: just the start of the arc (or more of it, in settings)
  const long = PR().guide === 'long', T = long ? 1.0 : 0.38;
  for (let tt = 0.04, n = 0; tt < T; tt += 0.045, n++) {
    const x = ox + ca * v * tt, y = oy + sa * v * tt - 0.5 * 10 * d.g * tt * tt, q = P3(x, y, LANE);
    c.globalAlpha = 1 - tt / T * 0.85; c.beginPath(); c.arc(q.x, q.y, Math.max(2.5, z * (0.12 - n * 0.002)), 0, 6.3); c.fillStyle = '#fff'; c.fill(); inkStroke(c, 2);
  }
  c.globalAlpha = 1;
  // the power arrow
  const L = 0.8 + p * 2.4, sp = P3(ox, oy, LANE), ep = P3(ox + ca * L, oy + sa * L, LANE), ang = Math.atan2(ep.y - sp.y, ep.x - sp.x), len = Math.hypot(ep.x - sp.x, ep.y - sp.y), hw = Math.max(7, z * 0.22);
  c.save(); c.translate(sp.x, sp.y); c.rotate(ang);
  c.beginPath(); c.moveTo(0, -hw * 0.45); c.lineTo(len - hw, -hw * 0.45); c.lineTo(len - hw, -hw); c.lineTo(len, 0); c.lineTo(len - hw, hw); c.lineTo(len - hw, hw * 0.45); c.lineTo(0, hw * 0.45); c.closePath();
  const g = c.createLinearGradient(0, 0, len, 0); g.addColorStop(0, '#2ee6a6'); g.addColorStop(0.6, '#ffd23f'); g.addColorStop(1, p > 0.85 ? '#ff5f6f' : '#ffb03f');
  c.globalAlpha = 0.92; c.fillStyle = g; c.fill(); c.globalAlpha = 1; inkStroke(c, 3); c.restore();
  // numbers, by the arrow
  const deg = Math.round(a * 180 / Math.PI), txt = `${deg}°  ${Math.round(p * 100)}%`;
  c.font = '400 18px "Lilita One",sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineJoin = 'round';
  const tx = ep.x + Math.cos(ang) * 30, ty = ep.y + Math.sin(ang) * 22 - 6; c.lineWidth = 5; c.strokeStyle = INK; c.strokeText(txt, tx, ty); c.fillStyle = '#fff'; c.fillText(txt, tx, ty);
  // where your finger started and where it is
  if (G.press) { c.save(); c.setLineDash([4, 6]); c.beginPath(); c.moveTo(G.press.x, G.press.y); c.lineTo(G.press.cx, G.press.cy); c.lineWidth = 3; c.strokeStyle = 'rgba(255,255,255,0.75)'; c.stroke(); c.restore(); c.beginPath(); c.arc(G.press.x, G.press.y, 9, 0, 6.3); c.fillStyle = 'rgba(255,255,255,0.6)'; c.fill(); inkStroke(c, 2.5); }
}
function drawLastPath(c) {
  const lp = G.lastPath; if (!lp || !PR().ghost) return;
  c.save(); c.setLineDash([3, 8]); c.lineWidth = 3; c.strokeStyle = 'rgba(255,255,255,0.6)'; c.lineCap = 'round'; c.beginPath();
  lp.forEach((p, i) => { const q = P3(p.x, p.y, LANE); i ? c.lineTo(q.x, q.y) : c.moveTo(q.x, q.y); }); c.stroke(); c.restore();
}
function drawBanner(c) {
  const b = G.banner; if (!b) return;
  const t = b.t, k = t < 0.25 ? t / 0.25 : t > 1.25 ? 1 - (t - 1.25) / 0.35 : 1, s = Math.min(W, H) < 500 ? 0.7 : 1;
  if (k <= 0) return;
  c.save(); c.globalAlpha = clamp(k, 0, 1); c.translate(W / 2 + (1 - k) * (t < 0.5 ? -60 : 60), H * 0.34); c.rotate(-0.04); c.scale(s * (0.8 + 0.2 * Math.min(1, t / 0.25)), s * (0.8 + 0.2 * Math.min(1, t / 0.25)));
  c.font = '400 64px "Lilita One",sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineJoin = 'round';
  c.lineWidth = 14; c.strokeStyle = INK; c.strokeText(b.text, 0, 4); c.strokeText(b.text, 0, 0); c.fillStyle = b.col; c.fillText(b.text, 0, 0);
  if (b.sub) { c.font = '600 22px "Fredoka",sans-serif'; c.lineWidth = 6; c.strokeText(b.sub, 0, 46); c.fillStyle = '#fff'; c.fillText(b.sub, 0, 46); }
  c.restore();
}
function render() {
  const c = cx; c.setTransform(DPR, 0, 0, DPR, 0, 0);
  if (G.mode === 'story') { drawStory(c); return; }
  if (G.mode === 'menu') { drawMenuScene(c); return; }
  if (G.mode !== 'play' || !G.sim) { c.fillStyle = '#2a1450'; c.fillRect(0, 0, W, H); return; }
  const s = G.sim, t = G.time;
  c.save();
  if (view.shake > 0.01) c.translate((Math.random() - .5) * view.shake * 14, (Math.random() - .5) * view.shake * 14);
  drawScene(c, s, t);
  if (s.turn === 'player' && s.state === 'aim') { drawLastPath(c); if (G.aiming) drawAim(c, s, t); }
  drawParts(c);
  drawAmbient(c, bg.th, bg.t);
  drawHud3D(c, s, t);
  c.restore();
  drawBanner(c);
  if (view.flash > 0) { c.globalAlpha = view.flash; c.fillStyle = view.flashCol; c.fillRect(0, 0, W, H); c.globalAlpha = 1; }
  if (G.slow > 0) { c.globalAlpha = Math.min(0.35, G.slow); const vg = c.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.3, W / 2, H / 2, Math.max(W, H) * 0.7); vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(20,6,40,0.9)'); c.fillStyle = vg; c.fillRect(0, 0, W, H); c.globalAlpha = 1; }
}
// behind the menus: your own craft bobbing on the sea, a raft of bad bots across the water
function menuSim() {
  const key = SAVE.tier; if (G.menuSim && G.menuSim._tier === key) return G.menuSim;
  const s = new Sim(LEVELS[0], opts()); s._tier = key; G.menuSim = s; buildBg('tropic', 3); return s;
}
function drawMenuScene(c) {
  const s = menuSim(); if (!bg || bg.theme !== 'tropic') buildBg('tropic', 3);
  const fr = framing(LEVELS[0], s); cam.z = fr.z * 1.05; cam.y = fr.y; cam.x = fr.follow ? 5 + fr.half * 0.9 : fr.x;
  drawScene(c, s, bg.t); drawParts(c); drawAmbient(c, bg.th, bg.t);
  c.fillStyle = 'rgba(42,20,80,0.18)'; c.fillRect(0, 0, W, H);
}

/* =====================================================================
   UI: screens, map, workshop, settings, input
   ===================================================================== */
const SCREENS = ['title', 'map', 'shop', 'intro', 'pause', 'end', 'settings', 'story'];
let settingsBack = 'title', shopBack = 'title';
function show(id) {
  for (const s of SCREENS) $('#' + s).classList.toggle('on', s === id);
  const scr = $('#' + id); if (scr && !COARSE) { const f = scr.querySelector('[autofocus], .btn.mint:not(:disabled), button:not(:disabled)'); if (f) setTimeout(() => f.focus({ preventScroll: true }), 30); }
  syncCredits();
}
function hideAll() { for (const s of SCREENS) $('#' + s).classList.remove('on'); }
function syncCredits() { for (const el of $$('.credits')) el.textContent = `⚙ ${fmtN(SAVE.credits)}`; }
function starRow(n, big) { let h = ''; for (let i = 0; i < 3; i++) h += `<span class="st${i < n ? ' on' : ''}${big ? ' big' : ''}" aria-hidden="true">★</span>`; return `<span class="sr-only">${n} of 3 stars</span>` + h; }

// a picture of a level (or of your craft) drawn with the game's own renderer into a small canvas
function withView(w, h, fn) {
  const keep = { W, H, x: cam.x, y: cam.y, z: cam.z, bg };
  W = w; H = h;
  try { fn(); } finally { W = keep.W; H = keep.H; cam.x = keep.x; cam.y = keep.y; cam.z = keep.z; bg = keep.bg; }
}
const thumbCache = {};
function snapshot(key, w, h, draw) {
  const d = Math.min(window.devicePixelRatio || 1, 2);
  let src = thumbCache[key];
  if (!src) { src = document.createElement('canvas'); src.width = Math.round(w * d); src.height = Math.round(h * d); const c = src.getContext('2d'); c.scale(d, d); withView(w, h, () => draw(c)); thumbCache[key] = src; }
  const cv = document.createElement('canvas'); cv.width = src.width; cv.height = src.height; cv.getContext('2d').drawImage(src, 0, 0); cv.setAttribute('aria-hidden', 'true'); return cv;
}
function levelThumb(l, w, h) {
  return snapshot(`lv${l.id}:${SAVE.tier}:${w}`, w, h, c => {
    const s = new Sim(l, opts()); buildBg(l.theme, l.id); bg.t = 3;
    const top = topOf(s), x0 = 1, x1 = actionRight(s) - 0.8;
    cam.z = Math.min(w / (x1 - x0 + 0.6), h / (top + 2.4)); cam.x = (x0 + x1) / 2 + 0.25; cam.y = (h / 2 - 0.7 * cam.z) / cam.z;
    drawScene(c, s, 3);
  });
}
function craftThumb(tier, w, h) {
  return snapshot(`craft${tier}:${w}`, w, h, c => {
    const s = new Sim({ plats: [], rounds: [], foes: [], width: 10, par: 1 }, { tier }); buildBg('tropic', 11); bg.t = 2;
    const top = [3.4, 3.4, 4.6, 5.8][tier]; cam.z = Math.min(w / 10, h / (top + 1.6)); cam.x = 4.9; cam.y = (top - 0.9) / 2;
    drawScene(c, s, 2);
  });
}

/* ---------------- the map ---------------- */
const MENU = { justUnlocked: -1 };
const worldLevels = wi => LEVELS.map((l, i) => i).filter(i => LEVELS[i].world === wi);
const currentStop = () => { for (let i = 0; i < LEVELS.length; i++) if (!starsOf(i)) return i; return LEVELS.length - 1; };
function openMap(focusI) {
  stopLevel(); G.mode = 'menu'; show('map');
  $('#mapStars').textContent = `★ ${totalStars()} / ${LEVELS.length * 3}`;
  const box = $('#worlds'); box.textContent = '';
  const next = currentStop();
  WORLDS.forEach((w, wi) => {
    const ids = worldLevels(wi), got = ids.reduce((a, i) => a + starsOf(i), 0), open = unlocked(ids[0]);
    const sec = document.createElement('section'); sec.className = 'world' + (open ? '' : ' locked') + ' th-' + w.theme;
    sec.innerHTML = `<div class="whead"><span class="wno mono">WORLD ${wi + 1}</span><div><b>${w.name}</b><small>${w.sub}</small></div><em>★ ${got}/${ids.length * 3}</em></div>`;
    const row = document.createElement('div'); row.className = 'lvrow'; row.setAttribute('role', 'list');
    for (const i of ids) {
      const l = LEVELS[i], un = unlocked(i), st = starsOf(i), best = SAVE.best[l.id];
      const card = document.createElement('button');
      card.className = 'lcard' + (l.boss ? ' boss' : '') + (un ? '' : ' locked') + (i === next && un && !st ? ' next' : '') + (i === MENU.justUnlocked ? ' fresh' : '');
      card.dataset.i = i; card.setAttribute('role', 'listitem');
      card.setAttribute('aria-label', `Level ${i + 1}: ${l.name}${l.boss ? ', boss' : ''}. ${un ? (st ? `${st} of 3 stars, best ${best} shots` : 'not won yet') : 'locked'}. Par ${l.par}.`);
      const pic = document.createElement('div'); pic.className = 'lpic'; pic.appendChild(levelThumb(l, 240, 130)); card.appendChild(pic);
      card.insertAdjacentHTML('beforeend', `<span class="lno">${i + 1}</span>${l.boss ? '<span class="crown" aria-hidden="true">👑</span>' : ''}${un ? '' : '<span class="lock" aria-hidden="true">🔒</span>'}
        <span class="ltxt"><b>${l.name}</b><span class="lst">${[0, 1, 2].map(k => `<i class="${k < st ? 'on' : ''}">★</i>`).join('')}</span>
        <small class="mono">par ${l.par}${best ? ` · best ${best}` : ''}</small></span>`);
      card.onclick = () => { auInit(); if (!un) { SFX.deny(); card.classList.remove('shake'); void card.offsetWidth; card.classList.add('shake'); say('Locked. Win the level before it first.'); return; } SFX.click(); openIntro(i); };
      row.appendChild(card);
    }
    sec.appendChild(row); box.appendChild(sec);
  });
  MENU.justUnlocked = -1;
  const target = box.querySelector(focusI != null ? `[data-i="${focusI}"]` : '.lcard.next') || box.querySelector('.lcard:not(.locked)');
  if (target) { if (!COARSE) setTimeout(() => target.focus({ preventScroll: true }), 40); setTimeout(() => target.scrollIntoView({ block: 'center', behavior: calm() ? 'auto' : 'smooth' }), 60); }
}
$('#btnMapBack').onclick = () => { SFX.click(); G.mode = 'menu'; showTitle(); };
$('#btnMapShop').onclick = () => { SFX.click(); openShop('map'); };

/* ---------------- intro / pause / end ---------------- */
function openIntro(i) {
  const l = LEVELS[i], best = SAVE.best[l.id];
  $('#introTitle').textContent = `${i + 1}. ${l.name}`;
  $('#introGoal').innerHTML = `Scrap all <b>${l.foes.length}</b> enemy bots. Knock them into the sea for an instant KO.`;
  const ros = $('#introFoes'); ros.textContent = '';
  for (const f of l.foes) { const d = BOTS[f.k], chip = document.createElement('div'); chip.className = 'foe' + (d.boss ? ' boss' : ''); chip.appendChild(botIcon(f.k, 54)); chip.insertAdjacentHTML('beforeend', `<b>${f.name || d.name}</b><small>${f.hp || d.hp} hp</small>`); chip.title = d.tip || ''; ros.appendChild(chip); }
  $('#introPar').innerHTML = `Par <b>${l.par}</b> shots · ${starRow(3)} at par or under, ${starRow(2)} within 2`;
  $('#introBest').innerHTML = best ? `Best: <b>${best}</b> shots ${starRow(SAVE.stars[l.id] || 0)}` : 'Not won yet';
  const cr = CRAFTS[SAVE.tier], ammo = PLAYER_WEAPONS.filter(w => w === 'ball' || SAVE.owned[w]).map(w => WEAPONS[w].name + (WEAPONS[w].per === Infinity ? '' : ` ×${WEAPONS[w].per}`)).join(', ');
  $('#introLoad').textContent = `${cr.name} · ${ammo}`;
  $('#btnIntroPlay').onclick = () => { SFX.click(); play(i); };
  $('#btnIntroBack').onclick = () => { SFX.click(); openMap(i); };
  $('#btnIntroShop').onclick = () => { SFX.click(); openShop('intro', i); };
  G.mode = 'menu'; show('intro');
}
function play(i) { auInit(); hideAll(); startLevel(i); }
function pauseGame() { if (G.mode !== 'play' || G.ended || G.paused) return; G.paused = true; G.aiming = false; G.press = null; show('pause'); }
function resumeGame() { G.paused = false; hideAll(); cvs.focus({ preventScroll: true }); }
$('#btnPause').onclick = () => { SFX.click(); pauseGame(); };
$('#btnResume').onclick = () => { SFX.click(); resumeGame(); };
$('#btnRestart').onclick = () => { SFX.click(); hideAll(); startLevel(G.idx); };
$('#btnRestart2').onclick = () => { SFX.click(); hideAll(); startLevel(G.idx); };
$('#btnQuit').onclick = () => { SFX.click(); G.paused = false; openMap(G.idx); };
$('#btnZoom').onclick = () => { SFX.click(); G.zoom = G.zoom ? 0 : 1; if (G.sim) G.frame = framing(G.level, G.sim); };
$('#btnSnd').onclick = () => { AU.on = !AU.on; SAVE.sound = AU.on; saveGame(); syncSound(); auInit(); if (AU.on) SFX.click(); };
function syncSound() { for (const b of $$('.sndbtn')) { b.textContent = AU.on ? '🔊' : '🔇'; b.setAttribute('aria-pressed', String(AU.on)); } }

// credits for a battle: a win pays its base, every scrapped bot pays, overboard pays extra, and beating par pays a lot.
// Replays pay half, and a loss still salvages half of the KO money.
function payout(sim, first) {
  const r = sim.result, l = sim.level, lines = [];
  if (r.win) {
    lines.push(['Battle won', 100 + 25 * l.world]);
    if (r.ko) lines.push([`${r.ko} bot${r.ko === 1 ? '' : 's'} scrapped`, r.ko * 20]);
    if (r.overboard) lines.push([`${r.overboard} overboard`, r.overboard * 30]);
    if (r.shots <= r.par) lines.push([r.shots < r.par ? `Under par (${r.shots} of ${r.par})` : `On par (${r.par})`, 150 + (r.par - r.shots) * 50]);
  } else if (r.ko) lines.push([`Salvage: ${r.ko} bot${r.ko === 1 ? '' : 's'} scrapped`, r.ko * 10]);
  let total = lines.reduce((a, x) => a + x[1], 0);
  if (r.win && !first) { lines.push(['Replay: half pay', -Math.round(total / 2 / 5) * 5]); total += lines[lines.length - 1][1]; }
  return { lines, total };
}
function onEnd(sim) {
  const r = sim.result, l = sim.level, first = !SAVE.stars[l.id], prevStars = SAVE.stars[l.id] || 0, prevBest = SAVE.best[l.id] || 0;
  const pay = payout(sim, first);
  SAVE.credits += pay.total; SAVE.stats.earned += pay.total; SAVE.stats.ko += r.ko; SAVE.stats.overboard += r.overboard;
  let record = false;
  if (r.win) {
    SAVE.stats.wins++; SAVE.stars[l.id] = Math.max(prevStars, r.stars); record = !prevBest || r.shots < prevBest; SAVE.best[l.id] = prevBest ? Math.min(prevBest, r.shots) : r.shots;
    if (first && G.idx + 1 < LEVELS.length) MENU.justUnlocked = G.idx + 1;
    SFX.win(); confettiFx(cam.x - 4, 9, 60); confettiFx(cam.x + 6, 9, 50);
  } else SFX.lose();
  saveGame();
  $('#endTitle').textContent = r.win ? 'Victory!' : 'Sunk!'; $('#endTitle').className = r.win ? 'win' : 'lose';
  $('#endSub').textContent = r.win ? `${l.name} · ${r.shots} shot${r.shots === 1 ? '' : 's'}, par ${r.par}` : 'Your crew got scrapped. Upgrade in the Workshop and try again.';
  $('#endStars').innerHTML = r.win ? starRow(0, true) : '<span class="sad" aria-hidden="true">🛟</span>';
  $('#endRecord').style.display = r.win && record && prevBest ? '' : 'none';
  $('#endBreak').innerHTML = pay.lines.map(([k, v]) => `<div><span>${k}</span><b>${v >= 0 ? '+' : '−'}${fmtN(Math.abs(v))}</b></div>`).join('') || '<div><span>Nothing salvaged</span><b>0</b></div>';
  $('#endCredits').textContent = '+0 ⚙';
  const hasNext = r.win && G.idx < LEVELS.length - 1;
  $('#btnNext').style.display = hasNext ? '' : 'none';
  $('#btnNext').onclick = () => { SFX.click(); openIntro(G.idx + 1); };
  $('#btnRetry').onclick = () => { SFX.click(); hideAll(); startLevel(G.idx); };
  $('#btnMap').onclick = () => { SFX.click(); openMap(G.idx); };
  $('#btnEndShop').onclick = () => { SFX.click(); openShop('end'); };
  $('#btnEndShop').classList.toggle('glow', affordable());
  show('end');
  say(r.win ? `Victory with ${r.stars} star${r.stars === 1 ? '' : 's'}. ${r.shots} shots, par ${r.par}. Earned ${pay.total} credits.` : `Sunk. ${pay.total ? `Salvaged ${pay.total} credits.` : ''}`);
  const t0 = performance.now(), total = pay.total; let lastC = -1;
  (function count(now) { const k = Math.min(1, (now - t0) / 1100), v = Math.round(total * (1 - Math.pow(1 - k, 3))); $('#endCredits').textContent = `+${fmtN(v)} ⚙`; const step = Math.floor(v / 25); if (step !== lastC && v > 0 && k < 1) { lastC = step; if (step % 2 === 0) SFX.coin(step); } if (k < 1) requestAnimationFrame(count); else syncCredits(); })(t0);
  if (r.win) for (let i = 0; i < r.stars; i++) setTimeout(() => { const st = $$('#endStars .st')[i]; if (st) st.classList.add('on', 'pop'); SFX.star(i); }, 600 + i * 420);
}
const affordable = () => PLAYER_WEAPONS.some(w => w !== 'ball' && !SAVE.owned[w] && SAVE.credits >= WEAPONS[w].cost) || (SAVE.tier < CRAFTS.length - 1 && SAVE.credits >= CRAFTS[SAVE.tier + 1].cost);

/* ---------------- the workshop ---------------- */
let shopArg = null;
function openShop(from, arg) { shopBack = from; shopArg = arg; G.mode = 'menu'; renderShop(); show('shop'); }
function renderShop() {
  syncCredits();
  const wbox = $('#shopAmmo'); wbox.textContent = '';
  for (const w of PLAYER_WEAPONS) {
    const d = WEAPONS[w], owned = w === 'ball' || SAVE.owned[w], can = SAVE.credits >= d.cost;
    const card = document.createElement('div'); card.className = 'scard' + (owned ? ' owned' : '');
    const pic = document.createElement('div'); pic.className = 'spic'; pic.appendChild(shotIcon(w, 70)); card.appendChild(pic);
    card.insertAdjacentHTML('beforeend', `<b>${d.name}</b><small>${d.tip}</small><em class="mono">${d.per === Infinity ? 'unlimited' : `${d.per} per battle`}</em>`);
    const btn = document.createElement('button'); btn.className = 'btn ' + (owned ? 'done' : can ? 'mint' : ''); btn.disabled = owned;
    btn.textContent = w === 'ball' ? 'Free' : owned ? 'Owned ✓' : `Buy · ${d.cost} ⚙`;
    btn.onclick = () => buy(() => { SAVE.owned[w] = true; }, d.cost, d.name, btn);
    card.appendChild(btn); wbox.appendChild(card);
  }
  const cbox = $('#shopCraft'); cbox.textContent = '';
  CRAFTS.forEach((cr, i) => {
    const owned = SAVE.tier >= i, nextUp = i === SAVE.tier + 1, can = nextUp && SAVE.credits >= cr.cost;
    const card = document.createElement('div'); card.className = 'scard craft' + (owned ? ' owned' : '') + (SAVE.tier === i ? ' cur' : '');
    const pic = document.createElement('div'); pic.className = 'spic wide'; pic.appendChild(craftThumb(i, 220, 120)); card.appendChild(pic);
    card.insertAdjacentHTML('beforeend', `<span class="tierno mono">TIER ${i + 1}</span><b>${cr.name}</b><small>${cr.tip}</small>`);
    const btn = document.createElement('button'); btn.className = 'btn ' + (owned ? 'done' : can ? 'mint' : ''); btn.disabled = owned || !nextUp;
    btn.textContent = owned ? (SAVE.tier === i ? 'Sailing ✓' : 'Owned ✓') : nextUp ? `Upgrade · ${fmtN(cr.cost)} ⚙` : `Needs ${CRAFTS[i - 1].name}`;
    btn.onclick = () => {
      auInit(); SFX.click();
      const back = () => { G.mode = 'menu'; renderShop(); show('shop'); };
      if (SAVE.credits < cr.cost) { playStory('poor' + i, back); return; }
      SAVE.credits -= cr.cost; SAVE.tier = i; G.menuSim = null; saveGame(); say(`Bought ${cr.name}. ${SAVE.credits} credits left.`);
      playStory('up' + i, back);
    };
    card.appendChild(btn); cbox.appendChild(card);
  });
}
function buy(apply, cost, name, btn) {
  auInit();
  if (SAVE.credits < cost) { SFX.deny(); btn.classList.remove('shake'); void btn.offsetWidth; btn.classList.add('shake'); say(`Not enough credits. ${name} costs ${cost}, you have ${SAVE.credits}.`); return; }
  SAVE.credits -= cost; apply(); saveGame(); SFX.buy(); buzz(30);
  renderShop(); say(`Bought ${name}. ${SAVE.credits} credits left.`);
  const fl = $('#shopFlash'); fl.textContent = `${name}: yours!`; fl.classList.remove('on'); void fl.offsetWidth; fl.classList.add('on');
}
$('#btnShopBack').onclick = () => {
  SFX.click();
  if (shopBack === 'intro') openIntro(shopArg); else if (shopBack === 'map') openMap(); else if (shopBack === 'end') openMap(G.idx); else showTitle();
};

/* ---------------- settings ---------------- */
function openSettings(from) {
  settingsBack = from; const p = PR();
  $('#setVol').value = Math.round(p.vol * 100); $('#setVolOut').textContent = Math.round(p.vol * 100) + '%';
  for (const el of $$('#settings [data-pref]')) { const k = el.dataset.pref; if (el.type === 'checkbox') el.checked = el.dataset.val ? p[k] === el.dataset.val : !!p[k]; }
  syncQuality();
  show('settings');
}
function closeSettings() { saveGame(); applyPrefs(); if (settingsBack === 'pause') show('pause'); else showTitle(); }
function applyPrefs() { document.documentElement.classList.toggle('contrast', !!PR().contrast); document.documentElement.classList.toggle('calm', calm()); setVolume(); }
$('#setVol').oninput = e => { PR().vol = +e.target.value / 100; $('#setVolOut').textContent = e.target.value + '%'; setVolume(); };
$('#setVol').onchange = () => { auInit(); SFX.click(); saveGame(); };
for (const el of $$('#settings [data-pref]')) el.onchange = () => { const k = el.dataset.pref; PR()[k] = el.dataset.val ? (el.checked ? el.dataset.val : el.dataset.off) : el.checked; saveGame(); applyPrefs(); SFX.click(); };
$('#btnSettingsDone').onclick = () => { SFX.click(); closeSettings(); };
function syncQuality() {
  const p = PR(), f = F();
  for (const b of $$('#setQuality button')) { const on = b.dataset.q === p.quality; b.classList.toggle('on', on); b.setAttribute('aria-pressed', String(on)); }
  $('#setQualityNote').textContent = p.quality === 'auto' ? `Auto is using ${QLABEL[qName()]} right now. It lowers itself if the game runs slowly.` : p.quality === 'custom' ? 'Custom: set with the switches below.' : '';
  for (const b of $$('#gfx [data-gfx-seg] button')) { const k = b.parentNode.dataset.gfxSeg, v = k === 'parts' || k === 'fps' || k === 'bg' ? +b.dataset.v : b.dataset.v, on = f[k] === v; b.classList.toggle('on', on); b.setAttribute('aria-pressed', String(on)); }
  for (const el of $$('#gfx input[data-gfx]')) el.checked = !!f[el.dataset.gfx];
  $('#setShowFps').checked = !!p.showFps;
}
function gfxChanged() { saveGame(); syncQuality(); resize(); if (G.sim && G.mode === 'play') G.frame = framing(G.level, G.sim); FPS.low = 0; SFX.click(); }
for (const b of $$('#setQuality button')) b.onclick = () => { const p = PR(); p.quality = b.dataset.q; if (p.quality === 'auto') p.autoQ = ''; gfxChanged(); };
// touching any single switch turns the current preset into a custom set
function toCustom() { const p = PR(); if (p.quality !== 'custom') { p.gfx = Object.assign({}, F()); p.quality = 'custom'; } return p.gfx; }
for (const b of $$('#gfx [data-gfx-seg] button')) b.onclick = () => { const k = b.parentNode.dataset.gfxSeg; toCustom()[k] = k === 'parts' || k === 'fps' || k === 'bg' ? +b.dataset.v : b.dataset.v; gfxChanged(); };
for (const el of $$('#gfx input[data-gfx]')) el.onchange = () => { toCustom()[el.dataset.gfx] = el.checked; gfxChanged(); };
$('#setShowFps').onchange = e => { PR().showFps = e.target.checked; $('#fps').hidden = !e.target.checked; saveGame(); SFX.click(); };
$('#btnSettings').onclick = () => { auInit(); SFX.click(); openSettings('title'); };
$('#btnSettings2').onclick = () => { SFX.click(); openSettings('pause'); };

/* ---------------- input: drag back from anywhere, let go to throw ---------------- */
const ptr = { id: null };
const canAim = () => G.mode === 'play' && !G.paused && !G.ended && G.sim.turn === 'player' && G.sim.state === 'aim';
function maxDrag() { return clamp(Math.min(W, H) * 0.32, 110, 230); }
function setAimFromDrag(px, py, cx2, cy2) {
  const vx = px - cx2, vy = -(py - cy2), len = Math.hypot(vx, vy);
  // you always throw towards the enemy: pulling past straight up (or down) just pins the angle
  const a = vx < 0 ? (vy > 0 ? 1.5 : -0.75) : clamp(Math.atan2(vy, vx), -0.75, 1.5);
  const p = clamp(len / maxDrag(), 0, 1);
  if (Math.abs(p - G.aim.p) > 0.08) SFX.stretch(p);
  G.aim.a = a; G.aim.p = p;
}
cvs.addEventListener('pointerdown', e => {
  if (!canAim()) return;
  auInit(); e.preventDefault(); try { cvs.setPointerCapture(e.pointerId); } catch (err) { /* ok */ }
  const r = cvs.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top;
  ptr.id = e.pointerId; G.press = { x, y, cx: x, cy: y }; G.aiming = true; G.kb = false; G.aim.p = 0; showHint('');
});
cvs.addEventListener('pointermove', e => {
  if (e.pointerId !== ptr.id || !G.press) return;
  const r = cvs.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top;
  G.press.cx = x; G.press.cy = y; setAimFromDrag(G.press.x, G.press.y, x, y);
});
function endPtr(e, cancel) {
  if (e.pointerId !== ptr.id) return; ptr.id = null;
  const ok = !cancel && G.press && G.aim.p > 0.08 && canAim();
  G.press = null; G.aiming = false;
  if (ok) shoot();
}
cvs.addEventListener('pointerup', e => endPtr(e, false));
cvs.addEventListener('pointercancel', e => endPtr(e, true));
function shoot() {
  const s = G.sim; if (!canAim()) return;
  if (!(s.ammo[G.weapon] > 0)) G.weapon = 'ball';
  if (s.fire(G.aim.a, G.aim.p, G.weapon)) { G.aiming = false; G.kb = false; wbarSig = ''; if (!(s.ammo[G.weapon] > 0)) G.weapon = 'ball'; }
}
// keyboard: arrows set the angle and power, Space or Enter throws, 1 to 3 pick the ammo
function kbAim(da, dp) {
  if (!canAim()) return;
  if (!G.kb) { G.kb = true; if (G.aim.p < 0.2) { G.aim.a = 0.7; G.aim.p = 0.65; } if (!G.kbHint) { G.kbHint = true; showHint('← → angle · ↑ ↓ power · Space to throw · Esc to cancel', 4); } }
  G.aiming = true; G.aim.a = clamp(G.aim.a + da, -0.75, 1.5); G.aim.p = clamp(G.aim.p + dp, 0.1, 1);
}
addEventListener('keydown', e => {
  if (G.mode === 'story') { if (e.key === 'Escape') { e.preventDefault(); endStory(); } else if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); nextLine(); } return; }
  if ($('#settings').classList.contains('on')) { if (e.key === 'Escape') closeSettings(); return; }
  if ($('#map').classList.contains('on') || $('#shop').classList.contains('on') || $('#intro').classList.contains('on')) {
    if (e.key === 'Escape') { if ($('#map').classList.contains('on')) $('#btnMapBack').onclick(); else if ($('#shop').classList.contains('on')) $('#btnShopBack').onclick(); else $('#btnIntroBack').onclick(); }
    else if ($('#map').classList.contains('on')) { const cards = $$('#worlds .lcard'), i = cards.indexOf(document.activeElement), d = { ArrowRight: 1, ArrowDown: 5, ArrowLeft: -1, ArrowUp: -5 }[e.key]; if (i >= 0 && d) { e.preventDefault(); const n = cards[clamp(i + d, 0, cards.length - 1)]; n.focus(); n.scrollIntoView({ block: 'nearest' }); } }
    return;
  }
  if (G.mode !== 'play') return;
  if (e.key === 'Escape') { if (G.aiming && G.kb) { G.kb = false; G.aiming = false; showHint(''); } else G.paused ? resumeGame() : pauseGame(); return; }
  if (G.paused) return;
  const step = e.shiftKey ? 0.01 : 0.035;
  if (e.key === 'ArrowLeft') { e.preventDefault(); kbAim(step, 0); }
  else if (e.key === 'ArrowRight') { e.preventDefault(); kbAim(-step, 0); }
  else if (e.key === 'ArrowUp') { e.preventDefault(); kbAim(0, step * 0.7); }
  else if (e.key === 'ArrowDown') { e.preventDefault(); kbAim(0, -step * 0.7); }
  else if (e.key === ' ' || e.key === 'Enter') {
    if (document.activeElement && document.activeElement.tagName === 'BUTTON') return;
    e.preventDefault(); if (G.kb && G.aiming) shoot(); else kbAim(0, 0);
  }
  else if (e.key === 'p' || e.key === 'P') pauseGame();
  else if (e.key === 'r' || e.key === 'R') { hideAll(); startLevel(G.idx); }
  else if (e.key === 'z' || e.key === 'Z') $('#btnZoom').onclick();
  else if (/^[1-3]$/.test(e.key)) selectWeapon(PLAYER_WEAPONS[+e.key - 1]);
});
addEventListener('resize', () => { resize(); if (G.sim && G.mode === 'play') { G.frame = framing(G.level, G.sim); $('#rotate').classList.toggle('on', G.frame.follow && H > W); } });
addEventListener('blur', () => pauseGame());
document.addEventListener('visibilitychange', () => { if (document.hidden) pauseGame(); });

/* =====================================================================
   STORY: little cutscenes, drawn live with the game's own renderer.
   A story is { len, lines: [[start, who, text]], title: [start, text, sub], draw(c, t) }.
   Tap, click, Space or Enter skips to the next line; Skip (or Esc) ends it.
   ===================================================================== */
const WHO = { sprocket: 'Sprocket', widget: 'Widget', gizmo: 'Gizmo', dad: 'Dad-bot', mom: 'Mom-bot', boss: 'Admiral Overclock', rivet: 'Rivet' };
const VOICE = { sprocket: 520, widget: 900, gizmo: 400, dad: 260, mom: 700, boss: 150, rivet: 620 };
const STORY = { def: null, t: 0, done: null, back: 'menu', pos: {}, fx: {}, said: -1, chars: 0, flash: 0 };
const ease = (a, b, t0, t1, t) => { const k = clamp((t - t0) / (t1 - t0), 0, 1); return a + (b - a) * k * k * (3 - 2 * k); };
// a jump from a to b with an arc h metres high, between t0 and t1
const hop = (a, b, h, t0, t1, t) => { const k = clamp((t - t0) / (t1 - t0), 0, 1); return { x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k + Math.sin(k * Math.PI) * h, k }; };
// true once, the first frame the story reaches t0 (for sounds and bursts of particles)
function at(name, t0) { if (STORY.t >= t0 && !STORY.fx[name]) { STORY.fx[name] = true; return true; } return false; }
function storyCam(x0, x1, top) { cam.z = Math.min(W / (x1 - x0), H * 0.46 / (top + 0.6)); cam.x = (x0 + x1) / 2; cam.y = (H * 0.6 - H / 2) / cam.z; }
function actor(c, k, x, y, o) {
  o = o || {};
  const def = BOTS[k], s = o.s || def.r / 0.5, z = cam.z, d = o.d === undefined ? LANE : o.d, q = P3(x, y, d);
  if (o.who) STORY.pos[o.who] = { x, y: y + s * (KIDS[k] && KIDS[k].adult ? 1.8 : 1.5) + 0.15, d };
  c.save();
  if (o.clip) { c.beginPath(); c.rect(-10, -10, W + 20, waterY(d) + 10); c.clip(); }
  c.translate(q.x, q.y); c.scale(z * s, -z * s); c.scale(o.face || (def.crew ? 1 : -1), 1); if (o.rot) c.rotate(o.rot);
  drawBotShape(c, k, Object.assign({ t: STORY.t, lw: lineW() / (z * s), blink: ((STORY.t + x) % 3.3) < 0.12, seed: x }, o));
  c.restore();
}
function dog(c, x, y, o) {
  o = o || {};
  const z = cam.z, d = o.d === undefined ? LANE + 0.25 : o.d, q = P3(x, y, d);
  STORY.pos.rivet = { x: x + 0.3, y: y + 1.2, d };
  c.save();
  if (o.clip) { c.beginPath(); c.rect(-10, -10, W + 20, waterY(d) + 10); c.clip(); }
  c.translate(q.x, q.y); c.scale(z * (o.face || 1), -z); if (o.rot) c.rotate(o.rot);
  drawPetShape(c, STORY.t, !!o.happy, lineW() / z); c.restore();
}
// your craft at a tier, bobbing, plus where its crew and dog stand
function craftStage(tier, t) {
  const L = CraftWars.craftLayout(tier), bob = Math.sin(t * 1.7) * 0.05;
  const plats = L.plats.map((p, i) => Object.assign({ id: 100 + i, dx: 0 }, p, { top: p.top + bob }));
  const topAt = x => { let g = null; for (const p of plats) if (Math.abs(x - p.x) <= p.w / 2 && (!g || p.top > g.top)) g = p; return g ? g.top : 0.45; };
  return { plats, crew: L.crew, pet: L.pet, topAt, high: plats[plats.length - 1] };
}
// sky, sea, the back of every platform, the actors, then the fronts and the cut-away sea
function stage(c, plats, t, actors) {
  drawBackdrop(c);
  const ps = plats.filter(p => p.top > -0.1).sort((a, b) => (a.top - a.h) - (b.top - b.h));
  platShadows(c, ps, []);
  for (const p of ps) drawPlat(c, p, 1, t);
  actors();
  for (const p of ps) drawPlat(c, p, 2, t);
  drawFront(c);
}
function pirateShip(x, sink) {
  return [{ k: 'ship', x, top: 1.6 - sink, w: 10, h: 3, id: 91, dx: 0 }, { k: 'wall', x: x + 2.5, top: 4.2 - sink, w: 2.4, h: 2.6, id: 92, dx: 0 }];
}
function pirateFlag(c, x, y, h, t) {
  const z = cam.z, d = 1.2, tip = P3(x, y + h, d);
  stick(c, P3(x, y, d), tip, Math.max(4, z * 0.14), '#8a6a4a');
  const fw = z * 1.5, fh = z * 0.95, wv = calm() ? 0 : Math.sin(t * 4) * z * 0.1;
  c.beginPath(); c.moveTo(tip.x, tip.y); c.quadraticCurveTo(tip.x - fw * 0.5, tip.y - wv, tip.x - fw, tip.y + wv); c.lineTo(tip.x - fw, tip.y + fh + wv); c.quadraticCurveTo(tip.x - fw * 0.5, tip.y + fh - wv, tip.x, tip.y + fh); c.closePath();
  c.fillStyle = '#1d1236'; c.fill(); inkStroke(c, 2.5);
  const m = { x: tip.x - fw * 0.5, y: tip.y + fh * 0.45 };
  c.strokeStyle = '#fff8e8'; c.lineWidth = Math.max(2, fh * 0.09); c.lineCap = 'round';
  c.beginPath(); c.moveTo(m.x - fh * 0.36, m.y + fh * 0.36); c.lineTo(m.x + fh * 0.36, m.y - fh * 0.2); c.moveTo(m.x + fh * 0.36, m.y + fh * 0.36); c.lineTo(m.x - fh * 0.36, m.y - fh * 0.2); c.stroke();
  c.beginPath(); c.arc(m.x, m.y - fh * 0.04, fh * 0.22, 0, 6.3); c.fillStyle = '#fff8e8'; c.fill(); c.fillRect(m.x - fh * 0.12, m.y + fh * 0.1, fh * 0.24, fh * 0.12);
  c.fillStyle = '#1d1236'; for (const s of [-1, 1]) { c.beginPath(); c.arc(m.x + s * fh * 0.085, m.y - fh * 0.06, fh * 0.055, 0, 6.3); c.fill(); }
}
function cage(c, x, y, w, h, open) {
  const z = cam.z, a = P3(x - w / 2, y, LANE), b = P3(x + w / 2, y + h, LANE), lw = Math.max(3, z * 0.09);
  const bar = (x0, y0, x1, y1, wd, col) => { c.beginPath(); c.moveTo(x0, y0); c.lineTo(x1, y1); c.lineCap = 'round'; c.lineWidth = wd + 3; c.strokeStyle = INK; c.stroke(); c.lineWidth = wd; c.strokeStyle = col; c.stroke(); };
  for (let i = 0; i <= 6; i++) { if (open && i > 0 && i < 6) continue; const xx = a.x + (b.x - a.x) * i / 6; bar(xx, a.y, xx, b.y, lw, '#8a86a3'); }
  for (const yy of [a.y, b.y]) bar(a.x - lw, yy, b.x + lw, yy, lw * 1.6, '#6a6a82');
}
function crane(c, base, tip, open) {
  const z = cam.z, A = P3(base.x, base.y, LANE), B = P3(tip.x, tip.y, LANE), s = z * 0.5, o = open ? 0.6 : 0.15;
  stick(c, A, B, Math.max(5, z * 0.2), '#ffd23f');
  c.save(); c.translate(B.x, B.y);
  for (const sd of [-1, 1]) { c.beginPath(); c.moveTo(0, 0); c.quadraticCurveTo(sd * s * (0.6 + o), s * 0.5, sd * s * (0.25 + o * 0.4), s * 1.1); c.lineWidth = Math.max(4, z * 0.14) + 3; c.strokeStyle = INK; c.lineCap = 'round'; c.stroke(); c.lineWidth = Math.max(4, z * 0.14); c.strokeStyle = '#b9b5cc'; c.stroke(); }
  c.beginPath(); c.arc(0, 0, s * 0.28, 0, 6.3); fillStroke(c, '#6a6a82', 3); c.restore();
}
function priceTag(c, x, y, text) {
  const z = cam.z, d = LANE + 0.5, top = P3(x, y + 1.5, d);
  stick(c, P3(x, y, d), top, Math.max(4, z * 0.12), '#a07040');
  c.font = `400 ${Math.max(13, z * 0.42)}px "Lilita One",sans-serif`; const tw = c.measureText(text).width + z * 0.45, th = z * 0.62;
  rrect(c, top.x - tw / 2, top.y - th, tw, th, z * 0.12); fillStroke(c, '#fff1b8', 3);
  c.fillStyle = INK; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(text, top.x, top.y - th / 2 + 1);
}
function transformFx(cs) {
  const p = cs.high; STORY.flash = 0.8; SFX.buy(); buzz(40);
  sparks(p.x, p.top + 1, 30, '#ffe36b'); confettiFx(p.x, p.top + 1, 40); puff(p.x, p.top + 0.5, 14, 'rgba(255,255,255,0.9)', 4, 0.8, 0.9); splashFx(p.x - p.w / 2, 10, false); splashFx(p.x + p.w / 2, 10, false);
}

/* ---------------- the intro: pirates take Mom-bot and Dad-bot ---------------- */
function drawIntro(c, t) {
  if (!bg || bg.theme !== 'tropic') buildBg('tropic', 7);
  storyCam(-0.5, 27, 6.6);
  const R = { x: 7.4, top: 0.45 + Math.sin(t * 1.7) * 0.05, w: 7.6, h: 1.1, k: 'craft', tier: 0, id: 90, dx: 0 };
  const sx = t < 12.6 ? ease(36, 21, 3.4, 6.8, t) : ease(21, 44, 12.6, 17.5, t), cageX = sx - 1.4, deck = 1.6;
  const base = { x: sx - 4.3, y: 6.2 }, homes = [['mom', 8.9], ['dad', 10.3]];
  let claw = null, carried = false;
  if (t >= 9.2 && t < 12.3) {
    if (t < 10.1) claw = { x: ease(base.x - 1.5, 9.6, 9.2, 10.1, t), y: ease(base.y, R.top + 2.9, 9.2, 10.1, t) };
    else { claw = { x: ease(9.6, cageX, 10.1, 12.2, t), y: ease(R.top + 2.9, deck + 4.4, 10.1, 11.1, t) - ease(0, 1.2, 11.1, 12.2, t) }; carried = true; }
  }
  const caged = t >= 12.2;
  if (at('horn', 3.6)) { SFX.horn(); shake(0.3); }
  if (at('grab', 10.1)) { sparks(9.6, R.top + 2.4, 14, '#ffe36b'); SFX.clank(true); shake(0.5); buzz(40); }
  if (at('clang', 12.2)) { SFX.clank(false); sparks(cageX, deck + 1.2, 12, '#ffffff'); }
  if (at('stomp', 15.0)) { SFX.bounce('raft', 8); puff(5.4, R.top + 0.1, 6, 'rgba(255,255,255,0.8)', 2, 0.3, 0.5); }
  if (at('title', 17.8)) SFX.win();
  if (!calm() && sx < 35 && Math.abs(sx - 21) > 0.05 && Math.random() < 0.5) addP({ k: 'drop', x: sx + 5.2, y: 0.1, vx: 2 + Math.random() * 2, vy: 2 + Math.random() * 2.5, r: 0.08 + Math.random() * 0.06, life: 1.2, t: 0, d: LANE + (Math.random() - 0.5) });
  stage(c, [R].concat(pirateShip(sx, 0)), t, () => {
    pirateFlag(c, sx + 4.3, deck, 4.8, t);
    stick(c, P3(base.x, deck, LANE), P3(base.x, base.y, LANE), Math.max(5, cam.z * 0.22), '#ffd23f');
    if (!caged) cage(c, cageX, deck, 2.4, 2.4, false);
    dog(c, 4.0, R.top, { happy: t > 18, face: t > 4 && t < 17 ? 1 : 1 });
    const tantrum = t > 15 && t < 17.6, cheer = t > 17.8;
    actor(c, 'widget', 5.3 + (tantrum ? Math.sin(t * 18) * 0.06 : 0), R.top + (tantrum || cheer ? Math.abs(Math.sin(t * (tantrum ? 12 : 6))) * 0.25 : 0), { who: 'widget', ang: tantrum ? 1.4 : 0.3, shout: tantrum });
    actor(c, 'sprocket', 6.7, R.top, { who: 'sprocket', gun: cheer, ang: cheer ? 0.9 : t > 7 ? 0.15 : 0.6, shout: (t > 7 && t < 9.3) || cheer, walk: cheer });
    homes.forEach(([k, hx], i) => {
      let x = hx, y = R.top, o = { who: k, ang: 0.4 };
      if (t > 9.2 && !carried && !caged) { o.ang = 1.45; o.shout = true; }
      if (carried) { x = claw.x + (i ? 0.5 : -0.5); y = claw.y - 2.1; o.rot = Math.sin(t * 9 + i * 2) * 0.25; o.ang = 1.5; o.shout = true; }
      if (caged) { x = cageX + (i ? 0.55 : -0.55); y = deck; o.ang = 1.3; o.shout = Math.sin(t * 4 + i) > 0.3; }
      actor(c, k, x, y, o);
    });
    if (caged) cage(c, cageX, deck, 2.4, 2.4, false);
    for (const gx of [-3.5, 0.6]) actor(c, 'grunt', sx + gx, deck, { ang: 0.3 + Math.sin(t * 3 + gx) * 0.2 });
    actor(c, 'boss', sx + 2.5, 4.2, { who: 'boss', ang: t > 3.8 && t < 7 ? 1.1 : t > 12.2 && t < 15 ? 1.3 : 0.4, shout: (t > 3.8 && t < 6.8) || (t > 12.3 && t < 14.8) });
    if (claw) crane(c, base, claw, !carried); else if (t < 9.2) crane(c, base, { x: base.x - 1.5, y: base.y }, true); else crane(c, base, { x: cageX, y: deck + 3.2 }, true);
  });
}

/* ---------------- the ending: the parents come home ---------------- */
function drawEnding(c, t) {
  if (!bg || bg.theme !== 'park') buildBg('park', 21);
  storyCam(-0.5, 27, 6.6);
  const cs = craftStage(SAVE.tier, t), sink = ease(0, 4.8, 7.4, 12.5, t), sx = 20, deck = 1.6 - sink, cageX = sx - 1.4;
  const land = [cs.high.x - cs.high.w / 2 + 0.45, cs.high.x + cs.high.w / 2 - 0.45].map(x => ({ x, y: cs.topAt(x) }));
  if (at('burst', 1.5)) { SFX.boom(false); scrap(cageX, deck + 1.2, 14, '#8a86a3', 6, 3); sparks(cageX, deck + 1.2, 16, '#ffe36b'); shake(0.5); }
  if (at('land', 3.2)) { SFX.bounce('raft', 9); confettiFx(cs.high.x, 4, 40); }
  if (at('glub', 8.2)) SFX.splash(true);
  if (at('title', 10.6)) SFX.win();
  if (!calm() && t > 7.4 && Math.random() < 0.6) addP({ k: 'bubble', x: sx + (Math.random() - 0.5) * 9, y: -0.2, vy: 0.8 + Math.random(), r: 0.08 + Math.random() * 0.12, life: 1.2, t: 0, ph: Math.random() * 6, d: LANE });
  stage(c, cs.plats.concat(pirateShip(sx, sink)), t, () => {
    c.save(); c.beginPath(); c.rect(-10, -10, W + 20, waterY(1.2) + 10); c.clip(); pirateFlag(c, sx + 4.3, deck, 4.8, t); c.restore();
    [['mom', -0.55, 1.8], ['dad', 0.55, 2.0]].forEach(([k, off, t0], i) => {
      const from = { x: cageX + off, y: deck }, p = t < t0 ? from : hop(from, land[i], 3.2, t0, t0 + 1.2, t);
      actor(c, k, p.x, p.y, { who: k, d: LANE + 0.5, ang: t > t0 ? 1.45 : 1.2, shout: t < 5 });
    });
    if (cs.pet) dog(c, cs.pet.x, cs.topAt(cs.pet.x), { happy: true });
    cs.crew.forEach(([k, x], i) => actor(c, k, x, cs.topAt(x) + (t > 3.2 ? Math.abs(Math.sin(t * 6 + i)) * 0.22 : 0), { who: k, ang: t > 3.2 ? 1.4 : 0.4, shout: t > 3.2 && t < 5 }));
    c.save(); c.beginPath(); c.rect(-10, -10, W + 20, waterY(LANE) + 10); c.clip(); cage(c, cageX, deck, 2.4, 2.4, t >= 1.5); c.restore();
    actor(c, 'boss', sx + 2.5, 4.2 - sink, { who: 'boss', clip: true, mood: 2, ang: 1.4, shout: t > 7.6, rot: Math.min(0.3, sink * 0.08) });
  });
}

/* ---------------- the craft upgrades (and what happens when you can't afford them) ---------------- */
function drawUpgrade(c, t, n, poor, sign) {
  if (!bg || bg.theme !== 'tropic' || bg.seed !== 40 + n) { buildBg('tropic', 40 + n); bg.seed = 40 + n; }
  storyCam(-0.5, 17.5, 5.2);
  const switchT = poor ? 1e9 : [0, 4.1, 5.2, 4.4][n], tier = t >= switchT ? n : n - 1, cs = craftStage(tier, t);
  if (at('switch', switchT)) { transformFx(cs); if (n === 3) SFX.horn(); }
  if (at('whistle', 0.4) && n < 3) SFX.whistle();
  const pier = { k: 'pier', x: 13.6, top: 1.1, w: 3.4, h: 0.35, legs: true, id: 300, dx: 0 };
  const plats = cs.plats.concat(n === 2 || (n === 1 && poor) ? [pier] : []);
  stage(c, plats, t, () => {
    if (poor) priceTag(c, n === 3 ? 12.5 : 14.9, n === 3 ? 0 : pier.top, sign);
    if (n === 3 && poor) { c.save(); const q = P3(12.5, 0, LANE + 0.5); c.beginPath(); c.ellipse(q.x, q.y, cam.z * 0.5, cam.z * 0.15, 0, 0, 6.3); c.lineWidth = 3; c.strokeStyle = '#fff'; c.stroke(); c.restore(); }
    // Rivet: already aboard, swimming over, or sitting on the pier
    if (cs.pet) dog(c, cs.pet.x, cs.topAt(cs.pet.x), { happy: true });
    else if (n === 1 && poor) dog(c, 13.4, pier.top, { face: -1 });
    else if (n === 1) {
      const dest = CraftWars.craftLayout(1).pet.x;
      if (t < 3.3) dog(c, ease(18, 8.8, 0.6, 3.3, t), -0.35 + Math.sin(t * 8) * 0.05, { clip: true, face: -1 });
      else { const p = hop({ x: 8.8, y: -0.3 }, { x: dest, y: cs.topAt(dest) }, 2.6, 3.3, 4.1, t); dog(c, p.x, p.y, { face: -1, rot: p.k < 1 ? -0.3 : 0, happy: true }); if (at('leap', 3.3)) { splashFx(8.8, 14, false); SFX.splash(false); } }
    }
    const calling = t < 2.3;
    for (const [k, x] of cs.crew) {
      const cheer = !poor && t > switchT;
      actor(c, k, x, cs.topAt(x) + (cheer ? Math.abs(Math.sin(t * 6 + x)) * 0.2 : 0), { who: k, ang: calling && k === 'sprocket' ? 1.4 : cheer ? 1.3 : 0.35, shout: (k === 'sprocket' && calling) || (k === 'widget' && cheer) });
    }
    // Gizmo, on the pier until he jumps aboard
    if (n === 2) {
      const dest = CraftWars.craftLayout(2).crew[2][1];
      if (poor || t < 4.4) actor(c, 'gizmo', 13.4, pier.top, { who: 'gizmo', face: -1, ang: poor && t > 2.6 ? 1.2 : 0.4, noArm: poor && t > 2.6 });
      else if (t < switchT) { const p = hop({ x: 13.4, y: pier.top }, { x: dest, y: cs.topAt(dest) }, 2.4, 4.4, 5.2, t); actor(c, 'gizmo', p.x, p.y, { who: 'gizmo', face: -1, ang: 1.4, shout: true }); }
    }
  });
}
function upgradeStory(n, poor) {
  const cost = fmtN(CRAFTS[n].cost);
  const S = {
    1: { len: 7.6, lines: [[0.2, 'sprocket', 'Rivet! Here, boy! *whistles*'], [2.3, 'rivet', 'Woof! Woof woof!'], [4.6, 'widget', 'DOGGO!!']], title: [4.3, 'Dog Raft!', 'Rivet anchors the crew: half the knockback'] },
    2: { len: 8.2, lines: [[0.2, 'sprocket', "Gizmo! We're off to fight robot pirates. You in?"], [2.8, 'gizmo', "Robot pirates? Say less. I'm in!"], [5.5, 'widget', 'Ga! Ga!']], title: [5.4, 'Friend Boat!', 'Gizmo joins the crew, on a proper little boat'] },
    3: { len: 7.8, lines: [[0.2, 'gizmo', 'This boat is cute. But the Admiral has a battleship.'], [2.9, 'sprocket', 'Then we need something bigger. Hit it!'], [5.2, 'widget', 'GA GA GA!']], title: [4.6, 'Pro Ship!', 'A high bridge deck over a solid cabin'] },
  }[n];
  const less = fmtN(CRAFTS[n].cost - 3);
  const P = {
    1: [
      { sign: `${cost} ⚙`, lines: [[0.2, 'sprocket', 'Rivet! Here, boy! *whistles*'], [2.3, 'rivet', 'Woof. *taps his price tag*'], [4.5, 'sprocket', `${cost} credits of dog treats?! We'll be back.`]] },
      { sign: `TREATS: ${cost} ⚙`, lines: [[0.2, 'sprocket', 'Rivet! Want to come on an adventure?'], [2.3, 'rivet', '*nudges an empty food bowl* …woof.'], [4.5, 'widget', 'He wants snacks. Expensive snacks. Goo.']] },
      { sign: 'NO MUNNIE, NO WOOF', lines: [[0.2, 'widget', 'Doggo! Doggo come!'], [2.1, 'rivet', '*points at the sign with his paw*'], [4.4, 'sprocket', `Fine. ${cost} credits, coming right up. Eventually.`]] },
    ],
    2: [
      { sign: `${cost} ⚙`, lines: [[0.2, 'sprocket', 'Gizmo! Wanna come fight robot pirates?'], [2.6, 'gizmo', `I need munnie first. ${cost} credits, no less.`], [5.0, 'widget', '…goo.']] },
      { sign: 'MUNNIE PLZ', lines: [[0.2, 'sprocket', 'Gizmo! Pirates! Adventure! Glory!'], [2.6, 'gizmo', `*rubs fingers together* Munnie. ${cost} of 'em.`], [5.0, 'gizmo', "Glory doesn't buy snacks, Sprocket."]] },
      { sign: `${cost} ⚙ (ASK MOM)`, lines: [[0.2, 'sprocket', 'Gizmo! We need a third bot!'], [2.6, 'gizmo', `My mom says no pirate adventures under ${cost} credits.`], [5.0, 'widget', 'Ga… *sad diaper noises*']] },
    ],
    3: [
      { sign: `${cost} ⚙`, lines: [[0.2, 'sprocket', `A real ship costs ${cost} credits.`], [2.5, 'gizmo', "Don't look at me. I need munnie too."], [4.6, 'widget', '…goo.']] },
      { sign: `SHIP: ${cost} ⚙`, lines: [[0.2, 'gizmo', "Ships don't grow on palm trees, Sprocket."], [2.5, 'sprocket', '*pats pockets* We have… a button. And some lint.'], [4.6, 'widget', 'Goo goo.']] },
      { sign: 'FOR SALE', lines: [[0.2, 'sprocket', 'One battleship, please!'], [2.4, 'widget', '*empties piggy bank* …3 credits!'], [4.6, 'gizmo', `So we only need ${less} more. Easy.`]] },
    ],
  }[n];
  const d = poor ? Object.assign({ len: 6.9 }, pick(P)) : S;
  return Object.assign({ draw: (c, t) => drawUpgrade(c, t, n, poor, d.sign || `${cost} ⚙`) }, d);
}
const STORIES = {
  intro: () => ({ len: 21.5, draw: drawIntro, title: [17.8, 'Rescue Mom & Dad!', 'Sink the pirate fleet, one rubber ball at a time'], lines: [
    [0.3, 'dad', 'Ahh. Sun out, sea calm. Nothing could possibly go wrong today.'],
    [3.9, 'boss', 'Arr! Look at those shiny parts! Bag \'em, ye rustbuckets!'],
    [7.0, 'sprocket', 'Pirate bots?! Mom, Dad, get behind me!'],
    [9.4, 'mom', 'Kids! HEEELP!'],
    [12.3, 'boss', 'Yo-ho-ho! Want \'em back? Get through my whole fleet first!'],
    [15.0, 'widget', 'Goo… GOO GOO GAAA!!'],
    [17.8, 'sprocket', "You heard him, Widget. Grab the rubber balls. We're getting them back!"],
  ] }),
  ending: () => ({ len: 13.6, draw: drawEnding, title: [10.6, 'The End', '…for now. Thanks for playing!'], lines: [
    [0.3, 'mom', 'Kids?! You came for us!'],
    [2.9, 'dad', 'You took on a whole pirate fleet… with RUBBER BALLS?'],
    [5.5, 'sprocket', 'And grenades. And rockets. But mostly rubber balls.'],
    [8.0, 'boss', "Curse ye, little bolts! I'll be baaack… *glub*"],
    [10.6, 'widget', 'Goo goo GA!'],
  ] }),
};
for (const n of [1, 2, 3]) { STORIES['up' + n] = () => upgradeStory(n, false); STORIES['poor' + n] = () => upgradeStory(n, true); }

const lineAt = t => { const L = STORY.def.lines; let i = -1; for (let k = 0; k < L.length; k++) if (L[k][0] <= t) i = k; return i; };
const CPS = 42;                                   // typewriter speed, characters per second
function playStory(id, done) {
  STORY.def = STORIES[id](); STORY.t = 0; STORY.done = done; STORY.back = G.mode === 'story' ? 'menu' : G.mode; STORY.fx = {}; STORY.said = -1; STORY.chars = 0; STORY.flash = 0;
  parts.length = 0; bg = null; auInit();
  G.mode = 'story'; show('story'); $('#hud').classList.remove('on'); $('#wbar').classList.remove('on'); showHint('');
  $('#dlg').classList.remove('on');
}
function endStory() {
  if (G.mode !== 'story') return;
  const d = STORY.done; STORY.done = null; G.mode = STORY.back; hideAll(); parts.length = 0; bg = null;
  if (d) d();
}
// tap: finish typing the line, else jump to the next line, else end
function nextLine() {
  const L = STORY.def.lines, i = lineAt(STORY.t);
  if (i >= 0) { const full = L[i][0] + L[i][2].length / CPS + 0.05; if (STORY.t < full) { STORY.t = full; return; } }
  if (L[i + 1]) STORY.t = L[i + 1][0];
  else if (STORY.def.title && STORY.t < STORY.def.title[0]) STORY.t = STORY.def.title[0];
  else endStory();
}
function updateStory(dt) {
  STORY.t += dt; if (bg) bg.t += dt; updateParts(dt);
  view.shake = Math.max(0, view.shake - dt * 2.4); STORY.flash = Math.max(0, STORY.flash - dt * 1.5);
  const L = STORY.def.lines, i = lineAt(STORY.t);
  if (i !== STORY.said) {
    STORY.said = i; STORY.chars = 0;
    if (i >= 0) {
      const who = L[i][1], box = $('#dlgWho'); box.textContent = '';
      box.appendChild(who === 'rivet' ? petIcon(62) : botIcon(who, 62));
      $('#dlgName').textContent = WHO[who]; $('#dlg').classList.add('on'); $('#dlg').dataset.who = who;
      say(`${WHO[who]}: ${L[i][2]}`);
    }
  }
  if (i >= 0) {
    const txt = L[i][2], n = Math.min(txt.length, Math.floor((STORY.t - L[i][0]) * CPS));
    if (n !== STORY.chars) { if (n > STORY.chars && n % 3 === 0 && n < txt.length) SFX.voice(L[i][1]); STORY.chars = n; $('#dlgText').textContent = txt.slice(0, n); }
  }
  if (STORY.t >= STORY.def.len) endStory();
}
function drawStory(c) {
  const d = STORY.def, t = STORY.t; STORY.pos = {};
  c.save();
  if (view.shake > 0.01) c.translate((Math.random() - .5) * view.shake * 14, (Math.random() - .5) * view.shake * 14);
  d.draw(c, t);
  drawParts(c); drawAmbient(c, bg.th, bg.t);
  // a bouncing arrow over whoever is talking
  const i = lineAt(t), who = i >= 0 ? d.lines[i][1] : null, p = who && STORY.pos[who];
  if (p) { const q = P3(p.x, p.y, p.d), bob = calm() ? 0 : Math.abs(Math.sin(t * 5)) * 6, s = 10; c.beginPath(); c.moveTo(q.x - s, q.y - s * 1.3 - bob); c.lineTo(q.x + s, q.y - s * 1.3 - bob); c.lineTo(q.x, q.y - bob); c.closePath(); c.fillStyle = '#ffd23f'; c.fill(); inkStroke(c, 3); }
  c.restore();
  if (d.title && t >= d.title[0]) {
    const k = clamp((t - d.title[0]) / 0.35, 0, 1), s = (Math.min(W, H) < 500 ? 0.6 : 1) * (0.6 + 0.4 * k + Math.sin(k * Math.PI) * 0.15);
    c.save(); c.translate(W / 2, H * 0.2); c.rotate(-0.04); c.scale(s, s); c.globalAlpha = k;
    c.font = '400 66px "Lilita One",sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineJoin = 'round';
    c.lineWidth = 14; c.strokeStyle = INK; c.strokeText(d.title[1], 0, 4); c.strokeText(d.title[1], 0, 0); c.fillStyle = '#ffd23f'; c.fillText(d.title[1], 0, 0);
    if (d.title[2]) { c.font = '600 22px "Fredoka",sans-serif'; c.lineWidth = 6; c.strokeText(d.title[2], 0, 48); c.fillStyle = '#fff'; c.fillText(d.title[2], 0, 48); }
    c.restore();
  }
  if (STORY.flash > 0) { c.globalAlpha = Math.min(1, STORY.flash); c.fillStyle = '#fffbe0'; c.fillRect(0, 0, W, H); c.globalAlpha = 1; }
}
function petIcon(px) {
  const cv = document.createElement('canvas'), d = Math.min(window.devicePixelRatio || 1, 2); cv.width = cv.height = Math.round(px * d); cv.style.width = cv.style.height = px + 'px';
  const c = cv.getContext('2d'), sc = px / 1.25; c.scale(d, d); c.translate(px * 0.42, px * 0.92); c.scale(sc, -sc); drawPetShape(c, 0.4, true, 2.6 / sc); cv.setAttribute('aria-hidden', 'true'); return cv;
}
$('#story').addEventListener('click', e => { if (e.target.closest('#btnSkip')) return; auInit(); nextLine(); });
$('#btnSkip').onclick = () => { SFX.click(); endStory(); };

/* ---------------- title + boot ---------------- */
function showTitle() {
  G.mode = 'menu'; show('title');
  const st = totalStars(); $('#titleStars').textContent = st ? `★ ${st} / ${LEVELS.length * 3}` : '';
  $('#btnPlay').textContent = st ? 'Continue' : 'Play';
  $('#btnShop').classList.toggle('glow', affordable());
  const crew = $('#titleCrew'); crew.textContent = '';
  for (const k of ['sprocket', 'widget'].concat(SAVE.tier >= 2 ? ['gizmo'] : [])) { const d = document.createElement('div'); d.className = 'crewchip'; d.appendChild(botIcon(k, 64)); d.insertAdjacentHTML('beforeend', `<b>${BOTS[k].name}</b>`); crew.appendChild(d); }
  $('#titleCraft').textContent = CRAFTS[SAVE.tier].name;
  $('#btnEnding').hidden = !SAVE.seen.ending;
}
$('#btnPlay').onclick = () => { auInit(); SFX.click(); if (SAVE.seen.intro) openMap(); else playStory('intro', () => { SAVE.seen.intro = true; saveGame(); openMap(); }); };
$('#btnStory').onclick = () => { auInit(); SFX.click(); playStory('intro', () => { SAVE.seen.intro = true; saveGame(); showTitle(); }); };
$('#btnEnding').onclick = () => { auInit(); SFX.click(); playStory('ending', showTitle); };
$('#btnShop').onclick = () => { auInit(); SFX.click(); openShop('title'); };
$('#btnReset').onclick = () => { if (confirm('Erase all craft.wars progress, credits and upgrades?')) { const keep = { sound: SAVE.sound, prefs: SAVE.prefs }; SAVE = Object.assign(fresh(), keep); saveGame(); G.menuSim = null; for (const k in thumbCache) delete thumbCache[k]; SFX.click(); showTitle(); } };
for (const b of $$('.sndbtn')) b.onclick = $('#btnSnd').onclick;
let lastT = 0;
const FPS = { n: 0, t0: 0, fps: 60, low: 0, shown: -1 };
function frame(now) {
  requestAnimationFrame(frame);
  if (F().fps === 30 && now - lastT < 30) return;                  // a 30 fps cap: skip every other screen refresh
  const dt = (now - lastT) / 1000; lastT = now;
  update(dt > 0 && dt < 1 ? dt : 0.016); render();
  meter(now, dt);
}
// count frames; every two seconds update the counter, and in auto mode drop a level after two slow stretches in a row
function meter(now, dt) {
  if (dt > 0.25 || document.hidden) { FPS.n = 0; FPS.t0 = now; return; }
  FPS.n++; if (now - FPS.t0 < 2000) return;
  FPS.fps = FPS.n * 1000 / (now - FPS.t0); FPS.n = 0; FPS.t0 = now;
  const el = $('#fps'); el.hidden = !PR().showFps; if (PR().showFps) el.textContent = `${Math.round(FPS.fps)} fps · ${qName() === 'custom' ? 'custom' : qName()}`;
  const target = F().fps === 30 ? 26 : 45;
  if (PR().quality !== 'auto' || G.mode === 'idle') { FPS.low = 0; return; }
  FPS.low = FPS.fps < target ? FPS.low + 1 : 0;
  const i = QORDER.indexOf(qName());
  if (FPS.low >= 2 && i > 0) {
    FPS.low = 0; PR().autoQ = QORDER[i - 1]; saveGame(); resize(); if (G.sim && G.mode === 'play') G.frame = framing(G.level, G.sim);
    if (G.mode === 'play') showHint(`Graphics lowered to ${QLABEL[PR().autoQ]} to keep things smooth. Change it in Settings.`, 4);
    syncQuality();
  }
}
const QLABEL = { auto: 'Auto', high: 'Highest', medium: 'Medium', low: 'Low', perf: 'Performance', custom: 'Custom' };
function boot() {
  loadGame(); AU.on = SAVE.sound; syncSound(); applyPrefs(); resize(); showTitle();
  requestAnimationFrame(t => { lastT = t; requestAnimationFrame(frame); });
}
// for debugging from the console
window.__CW = { G, SAVE: () => SAVE, bgState: () => bg, story: () => STORY, playStory, LEVELS, startLevel, openMap, openShop, openIntro, cam, parts, render, update, levelThumb, craftThumb };
boot();
})();
