/* craft.wars: the diorama renderer: themes, camera, sky, sea, sea life, shadows and cached layers.
   Every js/ file is a plain script sharing one top-level scope; index.html loads them in order. */
"use strict";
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
  ice:    { sky: ['#8fd8ff', '#f2fbff'], sea: ['#5fd0e0', '#2a8ab8'], front: ['#2a9ac8', '#0d3f78'], far: '#cfeeff', far2: '#ffffff', sun: '#fffbe0', cloud: '#ffffff', amb: 'snow', skyline: 'ice', rock: ['#bfe6f6', '#8cc4e0', '#f4fcff'], bed: '#c8dcea', rays: true, fish: true, aurora: true },
  volcano:{ sky: ['#5a1a3a', '#ff9a4a'], sea: ['#2f6a6a', '#173a48'], front: ['#1f4f5a', '#0a1a26'], far: '#3a1f2f', far2: '#7a2f2f', sun: '#ffd27a', cloud: '#8a5a6a', amb: 'embers', skyline: 'volcano', rock: ['#4a3a44', '#2f2430', '#6a5664'], bed: '#3a2c30', lava: true },
  storm:  { sky: ['#1f2440', '#5a6a8a'], sea: ['#2f5a7a', '#14304a'], front: ['#1a4060', '#060f22'], far: '#242a44', far2: '#3a4466', sun: '#d8e2ff', cloud: '#3a4262', amb: 'rain', skyline: 'storm', rock: ['#4a5470', '#323a54', '#6a7490'], bed: '#30384e', nosun: true, storm: true },
};
const cvs = $('#game'), cx = cvs.getContext('2d');
let W = 800, H = 450, DPR = 1;
const cam = { x: 18, y: 4, z: 30 }, camT = { x: 18, y: 4, z: 30 };
const view = { shake: 0, flash: 0, flashCol: '#fff' };
const w2x = x => (x - cam.x) * cam.z + W / 2, w2y = y => H * 0.5 - (y - cam.y) * cam.z;
const DX = 0.26, DY = 0.5, LANE = 0.75, SEA_B = 6, SEA_F = -0.6;
const P3 = (x, y, d) => ({ x: w2x(x) + DX * d * cam.z, y: w2y(y) - DY * d * cam.z });
const DEPTH = { pier: 1.5, raft: 1.5, craft: 1.5, deck: 1.5, crate: 1.5, wall: 1.5, tower: 1.5, jet: 1.5, cliff: 2.2, ship: 1.9, ice: 1.7, berg: 2.2, basalt: 1.6 };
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

// weather for each world, a pure function of time
function drawAmbient(c, th, t) {
  if (calm() || !F().weather) return;
  const kind = th.amb, n = kind === 'fireflies' ? 16 : kind === 'bubbles' ? 18 : kind === 'rain' ? 70 : kind === 'snow' ? 50 : kind === 'embers' ? 30 : 22;
  c.save();
  for (let i = 0; i < n; i++) {
    const h1 = ((i * 0.6180339887) % 1), h2 = ((i * 0.7548776662) % 1), h3 = ((i * 0.5698402910) % 1);
    let x, y;
    if (kind === 'gulls') { if (i > 4) continue; x = ((h1 * (W + 200) + t * (22 + h3 * 14)) % (W + 200)) - 100; y = H * (0.08 + h2 * 0.22) + Math.sin(t * 0.8 + i) * 10; const f = Math.sin(t * 6 + i * 2) * 4; c.globalAlpha = 0.85; c.strokeStyle = INK; c.lineWidth = 2.5; c.lineCap = 'round'; c.beginPath(); c.moveTo(x - 10, y - f); c.quadraticCurveTo(x - 5, y - 6, x, y); c.quadraticCurveTo(x + 5, y - 6, x + 10, y - f); c.stroke(); }
    else if (kind === 'dust') { x = ((h1 * (W + 100) + t * (25 + h3 * 30)) % (W + 100)) - 50; y = H * 0.25 + h2 * H * 0.5 + Math.sin(t + i) * 10; c.globalAlpha = 0.35; c.fillStyle = '#fff1d0'; c.beginPath(); c.arc(x, y, 1.5 + h3 * 2, 0, 6.3); c.fill(); }
    else if (kind === 'bubbles') { const rise = (h2 * H + t * (18 + h3 * 20)) % (H * 0.8); x = h1 * W + Math.sin(t + i * 2) * 14; y = H * 0.85 - rise; c.globalAlpha = 0.55 * (1 - rise / (H * 0.8)); c.strokeStyle = '#ffffff'; c.lineWidth = 2; c.beginPath(); c.arc(x, y, 4 + h3 * 7, 0, 6.3); c.stroke(); c.globalAlpha *= 0.8; c.fillStyle = '#fff'; c.fillRect(x - 2 - h3 * 2, y - 2 - h3 * 2, 2.5, 2.5); }
    else if (kind === 'snow') { const fall = (h2 * H + t * (22 + h3 * 26)) % (H + 20); x = (h1 * W + Math.sin(t * 0.9 + i) * 30 + W) % W; y = fall - 10; c.globalAlpha = 0.85; c.fillStyle = '#ffffff'; c.beginPath(); c.arc(x, y, 1.5 + h3 * 2.5, 0, 6.3); c.fill(); }
    else if (kind === 'embers') { const rise = (h2 * H + t * (30 + h3 * 40)) % H; x = (h1 * W + Math.sin(t * 1.3 + i * 2) * 26 + W) % W; y = H - rise; c.globalAlpha = (0.4 + 0.6 * Math.abs(Math.sin(t * 4 + i))) * (1 - rise / H); c.fillStyle = h3 > 0.5 ? '#ffb03f' : '#ff6a2a'; c.fillRect(x, y, 2 + h3 * 2, 2 + h3 * 2); }
    else if (kind === 'rain') { const fall = (h2 * (H + 60) + t * (520 + h3 * 200)) % (H + 60); x = (h1 * (W + 80) - fall * 0.25 + W * 2) % (W + 80) - 40; y = fall - 30; c.globalAlpha = 0.35 + h3 * 0.25; c.strokeStyle = '#cfe0ff'; c.lineWidth = 1.5; c.beginPath(); c.moveTo(x, y); c.lineTo(x - 5, y + 18); c.stroke(); }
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
  } else if (kind === 'ice') {
    if (k < 0.4) { c.beginPath(); c.moveTo(-50, 0); c.lineTo(-30, -38 - k * 60); c.lineTo(-12, -30 - k * 40); c.lineTo(4, -60 - k * 50); c.lineTo(26, -26); c.lineTo(48, 0); c.fill(); c.fillStyle = th.far2; c.beginPath(); c.moveTo(-30, -38 - k * 60); c.lineTo(-22, -22 - k * 40); c.lineTo(-12, -30 - k * 40); c.lineTo(4, -60 - k * 50); c.lineTo(12, -40 - k * 30); c.lineTo(-4, -34); c.closePath(); c.fill(); }   // jagged icebergs
    else if (k < 0.7) { c.beginPath(); c.moveTo(-34, 0); c.lineTo(-26, -18); c.lineTo(24, -20); c.lineTo(34, 0); c.fill(); c.fillStyle = th.far2; c.fillRect(-26, -20, 50, 5); }    // a flat ice shelf
    else { c.beginPath(); c.moveTo(-12, 0); c.lineTo(0, -44); c.lineTo(12, 0); c.fill(); c.fillStyle = th.far2; c.beginPath(); c.moveTo(-4, -30); c.lineTo(0, -44); c.lineTo(4, -30); c.fill(); }
  } else if (kind === 'volcano') {
    if (k < 0.45) {                              // a volcano, glowing and puffing
      c.beginPath(); c.moveTo(-70, 0); c.lineTo(-16, -64 - k * 30); c.lineTo(14, -64 - k * 30); c.lineTo(70, 0); c.fill();
      c.fillStyle = '#ff7a2a'; c.globalAlpha = 0.75 + 0.25 * Math.sin(t * 3 + k * 9); c.beginPath(); c.moveTo(-16, -64 - k * 30); c.lineTo(-6, -50 - k * 30); c.lineTo(-10, -30); c.lineTo(-2, -46 - k * 30); c.lineTo(14, -64 - k * 30); c.closePath(); c.fill();
      for (let j = 0; j < 4; j++) { const ph = (t * 0.15 + j / 4 + k) % 1; c.globalAlpha = 0.55 * (1 - ph); c.fillStyle = j % 2 ? '#5a3a4a' : '#7a5a6a'; c.beginPath(); c.arc(ph * 26 - 2, -72 - k * 30 - ph * 60, 8 + ph * 18, 0, 6.3); c.fill(); }
    } else { c.beginPath(); c.moveTo(-40, 0); c.lineTo(-28, -24 - k * 20); c.lineTo(-6, -30 - k * 18); c.lineTo(20, -18); c.lineTo(40, 0); c.fill(); c.fillStyle = '#ff7a2a'; c.globalAlpha = 0.5; c.fillRect(-24, -6, 30, 3); }
  } else if (kind === 'storm') {
    c.beginPath(); c.moveTo(-18, 0); c.lineTo(-10, -50 - k * 40); c.lineTo(-2, -58 - k * 44); c.lineTo(8, -40 - k * 30); c.lineTo(18, 0); c.fill();   // sea stacks
    if (k > 0.7) { c.fillStyle = th.far2; c.fillRect(-4, -70 - k * 44, 8, 14); c.fillStyle = '#fff3a0'; c.globalAlpha = 0.4 + 0.6 * Math.max(0, Math.sin(t * 1.5 + k * 9)); c.fillRect(-3, -68 - k * 44, 6, 6); }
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
  // the northern lights over the fjord
  if (th.aurora && !calm()) for (let k = 0; k < 3; k++) {
    c.beginPath(); for (let x = -20; x <= W + 20; x += 20) c.lineTo(x, H * (0.1 + k * 0.05) + Math.sin(x * 0.006 + bg.t * 0.3 + k * 2) * H * 0.04);
    for (let x = W + 20; x >= -20; x -= 20) c.lineTo(x, H * (0.18 + k * 0.05) + Math.sin(x * 0.006 + bg.t * 0.3 + k * 2 + 0.6) * H * 0.05);
    c.globalAlpha = 0.18 + 0.08 * Math.sin(bg.t * 0.7 + k); c.fillStyle = ['#7ff6c8', '#a0e8ff', '#c9a8ff'][k]; c.fill(); c.globalAlpha = 1;
  }
  const sx = W * 0.82, sy = H * 0.16, sr = Math.min(W, H) * 0.07;
  if (!th.nosun) {
    const glow = c.createRadialGradient(sx, sy, sr * 0.8, sx, sy, sr * 3); glow.addColorStop(0, th.lava ? 'rgba(255,170,90,0.5)' : 'rgba(255,250,210,0.45)'); glow.addColorStop(1, 'rgba(255,250,210,0)'); c.fillStyle = glow; c.fillRect(sx - sr * 3, sy - sr * 3, sr * 6, sr * 6);
    sunRays(c, sx, sy, sr);
    c.beginPath(); c.arc(sx, sy, sr, 0, 6.3); c.fillStyle = th.sun; c.fill(); inkStroke(c, 3);
    if (th.stars) { c.beginPath(); c.arc(sx - sr * 0.42, sy - sr * 0.12, sr * 0.86, 0, 6.3); c.fillStyle = th.sky[0]; c.fill(); }
  }
  // a lightning bolt, for a moment (set off by the storm in js/battle.js and js/story.js)
  if (th.storm && bg.bolt && bg.t - bg.bolt.t < 0.35) {
    const b = bg.bolt, a = 1 - (bg.t - b.t) / 0.35, r = rng(b.seed); let x = b.x * W, y = 0;
    c.save(); c.globalAlpha = a; c.beginPath(); c.moveTo(x, y);
    while (y < H * 0.42) { y += H * (0.03 + r() * 0.04); x += (r() - 0.5) * W * 0.05; c.lineTo(x, y); }
    c.lineWidth = 7; c.strokeStyle = 'rgba(200,220,255,0.5)'; c.stroke(); c.lineWidth = 3; c.strokeStyle = '#ffffff'; c.stroke(); c.restore();
  }
  for (const cl of bg.clouds) {
    const wx = ((cl.x + bg.t * cl.v - cam.x * 0.1) % 150 + 150) % 150 - 10, cz = Math.min(cam.z, 38), x = wx * cz * 0.9, y = H * 0.2 - (cl.y - 9) * cz * 0.5, s = cl.s * cz * (th.storm ? 0.75 : 0.5);
    c.globalAlpha = th.stars ? 0.45 : th.storm ? 0.9 : 0.95;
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
  c.lineTo(W + 20, H + 4); c.closePath(); c.fillStyle = night ? '#2a2458' : bg.th.bed || (bg.theme === 'tropic' ? '#f0d29a' : '#d9c79a'); c.globalAlpha = 0.85; c.fill(); c.globalAlpha = 1; st(Math.max(1.5, z * 0.04));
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
