/* advanced.war drawing: backgrounds and weather per age, both bases with their turret towers and farms, every unit, projectiles, specials and effects.
   World units: 1280 wide, the ground is at y = GY. Side 0 (you) is on the left, side 1 is mirrored on the right. */
(function () {
"use strict";
const { AGES, ALL, SLOTS, FRONT, FIELD, FARM_X } = EW;
const INK = '#2a1450', TAU = Math.PI * 2, GY = 520;
const TEAM = [{ main: '#3ec1ff', dark: '#1f7fb0', flag: '#2ee6a6' }, { main: '#ff5f6f', dark: '#b8303f', flag: '#ffd23f' }];
function rr(c, x, y, w, h, r) { r = Math.min(r, Math.abs(w) / 2, Math.abs(h) / 2); c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath(); }
function ink(c, w) { c.lineWidth = w; c.strokeStyle = INK; c.lineJoin = 'round'; c.lineCap = 'round'; c.stroke(); }
function fi(c, col, w) { c.fillStyle = col; c.fill(); ink(c, w || 2.5); }
function line(c, pts, w, col) { c.beginPath(); pts.forEach(([x, y], i) => i ? c.lineTo(x, y) : c.moveTo(x, y)); c.lineCap = 'round'; c.lineJoin = 'round'; c.lineWidth = w + 3; c.strokeStyle = INK; c.stroke(); c.lineWidth = w; c.strokeStyle = col; c.stroke(); }
const hash = n => { n = (n * 2654435761) >>> 0; return (n % 1000) / 1000; };
// lighten (amt > 0) or darken (amt < 0) a #rrggbb colour
function shade(hex, amt) {
  const n = parseInt(hex.slice(1), 16), f = v => Math.round(amt > 0 ? v + (255 - v) * amt : v * (1 + amt));
  return `rgb(${f(n >> 16)},${f((n >> 8) & 255)},${f(n & 255)})`;
}

/* ---------------- ground: a textured strip per age, painted once and cached ---------------- */
const groundCache = {};
function groundTex(age) {
  if (groundCache[age]) return groundCache[age];
  const A = AGES[age], w = FIELD + 400, h = 200, cv = document.createElement('canvas'); cv.width = w; cv.height = h;
  const g = cv.getContext('2d'), gr = g.createLinearGradient(0, 0, 0, h);
  gr.addColorStop(0, shade(A.ground, 0.15)); gr.addColorStop(0.18, A.ground); gr.addColorStop(1, shade(A.ground, -0.4));
  g.fillStyle = gr; g.fillRect(0, 0, w, h);
  // layers of soil
  for (let k = 0; k < 5; k++) { g.beginPath(); for (let x = 0; x <= w; x += 30) { const y = 22 + k * 28 + Math.sin(x * 0.011 + k * 2.1) * 6 + hash(x + k * 77) * 3; x ? g.lineTo(x, y) : g.moveTo(x, y); } g.lineWidth = 3; g.strokeStyle = 'rgba(42,20,80,0.11)'; g.stroke(); }
  // grit
  for (let i = 0; i < 700; i++) { g.fillStyle = i % 3 ? 'rgba(42,20,80,0.12)' : 'rgba(255,255,255,0.12)'; g.fillRect(hash(i * 13 + age) * w, 6 + hash(i * 7 + 3) * h, 2 + hash(i) * 3, 2); }
  // pebbles and rocks
  for (let i = 0; i < 46; i++) { const x = hash(i * 31 + age * 7) * w, y = 16 + hash(i * 17 + 5) * h * 0.85, r = 2.5 + hash(i * 5) * 5; g.beginPath(); g.ellipse(x, y, r * 1.5, r, 0, 0, TAU); g.fillStyle = shade(A.ground, A.night ? 0.12 : 0.22); g.fill(); g.lineWidth = 2; g.strokeStyle = 'rgba(42,20,80,0.4)'; g.stroke(); g.fillStyle = 'rgba(255,255,255,0.25)'; g.fillRect(x - r * 0.6, y - r * 0.5, r * 0.7, 1.5); }
  const top = A.scenery;
  if (top === 'volcano') { g.strokeStyle = 'rgba(255,120,40,0.55)'; g.lineWidth = 2; for (let i = 0; i < 14; i++) { const x = hash(i * 41) * w, y = 30 + hash(i * 3) * 120; g.beginPath(); g.moveTo(x, y); g.lineTo(x + 12, y + 6); g.lineTo(x + 20, y + 2); g.lineTo(x + 30, y + 10); g.stroke(); } }
  else if (top === 'factories') { for (let x = 0; x < w; x += 26) { g.fillStyle = 'rgba(42,20,80,0.3)'; g.fillRect(x, 10, 14, 5); } g.fillStyle = 'rgba(160,160,180,0.6)'; g.fillRect(0, 8, w, 2); g.fillRect(0, 16, w, 2); }
  else if (top === 'city') { g.fillStyle = 'rgba(42,20,80,0.3)'; g.fillRect(0, 6, w, 24); g.fillStyle = 'rgba(255,240,170,0.75)'; for (let x = 0; x < w; x += 60) g.fillRect(x, 17, 30, 3); }
  else if (top === 'grid') { g.strokeStyle = 'rgba(47,240,192,0.35)'; g.lineWidth = 2; for (let i = 0; i < 30; i++) { const x = hash(i * 23) * w, y = 14 + hash(i * 9) * 150, l = 30 + hash(i) * 80; g.beginPath(); g.moveTo(x, y); g.lineTo(x + l, y); g.lineTo(x + l + 14, y + 14); g.stroke(); g.beginPath(); g.arc(x + l + 14, y + 14, 3, 0, TAU); g.fillStyle = '#2ff0c0'; g.fill(); } }
  else if (top === 'neon') { g.strokeStyle = 'rgba(255,95,162,0.3)'; g.lineWidth = 2; for (let x = -400; x < w + 400; x += 70) { g.beginPath(); g.moveTo(w / 2 + (x - w / 2) * 0.4, 0); g.lineTo(x, h); g.stroke(); } for (let y = 10; y < h; y += 26) { g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke(); } }
  else if (top === 'space') { for (let i = 0; i < 18; i++) { const x = hash(i * 29) * w, y = 20 + hash(i * 11) * 150, r = 6 + hash(i * 3) * 14; g.beginPath(); g.ellipse(x, y, r * 1.6, r * 0.6, 0, 0, TAU); g.fillStyle = 'rgba(0,0,0,0.3)'; g.fill(); g.lineWidth = 2; g.strokeStyle = 'rgba(200,170,255,0.3)'; g.stroke(); } for (let i = 0; i < 60; i++) { g.fillStyle = 'rgba(201,168,255,0.7)'; g.fillRect(hash(i * 7) * w, hash(i * 19) * h, 2, 2); } }
  groundCache[age] = cv; return cv;
}

/* ---------------- clouds and weather: stateless, everything is a function of time ---------------- */
function cloud(c, x, y, s) {
  const puffs = [[0, 0, 26], [24, -10, 22], [48, 0, 24], [22, 8, 22], [-20, 6, 16], [68, 8, 16]];
  c.beginPath(); for (const [px, py, r] of puffs) { c.moveTo(x + px * s + r * s, y + py * s); c.arc(x + px * s, y + py * s, r * s, 0, TAU); }
  c.lineWidth = 7; c.strokeStyle = 'rgba(42,20,80,0.22)'; c.stroke(); c.fillStyle = 'rgba(255,255,255,0.88)'; c.fill();
}
function drawWeather(c, age, t) {
  const kind = AGES[age].weather, W2 = FIELD + 200;
  const flake = (i, vx, vy, n) => { const x = ((hash(i * 7 + 1) * W2 + t * vx) % W2 + W2) % W2 - 100, y = ((hash(i * 13 + 5) * 640 + t * vy) % 640 + 640) % 640 - 60; return [x, y]; };
  c.save();
  if (kind === 'ash') for (let i = 0; i < 40; i++) { const [x, y] = flake(i, 12, i % 5 ? 26 : -40); c.globalAlpha = 0.55; c.fillStyle = i % 5 ? '#8a7a7a' : '#ff8a3d'; c.fillRect(x + Math.sin(t + i) * 8, y, i % 5 ? 3 : 2.5, i % 5 ? 3 : 2.5); }
  else if (kind === 'leaves' || kind === 'petals') for (let i = 0; i < 18; i++) { const [x, y] = flake(i, 40, 34); c.save(); c.translate(x + Math.sin(t * 1.5 + i) * 22, y); c.rotate(t * 2 + i); c.scale(1, Math.sin(t * 3 + i)); c.beginPath(); c.ellipse(0, 0, 6, 3, 0, 0, TAU); c.globalAlpha = 0.85; c.fillStyle = kind === 'petals' ? ['#ffb3d1', '#fff', '#ff8ac0'][i % 3] : ['#e8a33a', '#6fcf5c', '#d0632e'][i % 3]; c.fill(); c.restore(); }
  else if (kind === 'soot') for (let i = 0; i < 34; i++) { const [x, y] = flake(i, 30, -14); c.globalAlpha = 0.35; c.fillStyle = '#4a3a3a'; c.beginPath(); c.arc(x, y, 2 + hash(i) * 3, 0, TAU); c.fill(); }
  else if (kind === 'rain' || kind === 'neonrain') { c.lineWidth = 2; for (let i = 0; i < 60; i++) { const [x, y] = flake(i, -120, 700); c.globalAlpha = kind === 'rain' ? 0.35 : 0.5; c.strokeStyle = kind === 'rain' ? '#bcd0ea' : i % 2 ? '#ff5fa2' : '#2ff0c0'; c.beginPath(); c.moveTo(x, y); c.lineTo(x - 5, y + 22); c.stroke(); } }
  else if (kind === 'bits') { c.font = '800 12px "JetBrains Mono", monospace'; c.textAlign = 'center'; for (let i = 0; i < 30; i++) { const [x, y] = flake(i, 0, 60 + hash(i) * 80); c.globalAlpha = 0.45; c.fillStyle = '#2ff0c0'; c.fillText(Math.sin(t * 2 + i * 3) > 0 ? '1' : '0', x, y); } }
  else if (kind === 'stardust') for (let i = 0; i < 46; i++) { const [x, y] = flake(i, 10, 8); c.globalAlpha = 0.4 + 0.5 * Math.abs(Math.sin(t * 2 + i)); c.fillStyle = i % 4 ? '#e9dcff' : '#ffd23f'; c.beginPath(); c.arc(x, y, 1.2 + (i % 4 ? 0 : 1), 0, TAU); c.fill(); }
  c.restore();
}

/* ---------------- background ---------------- */
function drawSky(c, age, t) {
  const A = AGES[age], g = c.createLinearGradient(0, 0, 0, GY); g.addColorStop(0, A.sky[0]); g.addColorStop(1, A.sky[1]);
  c.fillStyle = g; c.fillRect(-200, -200, FIELD + 400, GY + 200);
  if (A.night) { c.fillStyle = '#fff'; for (let i = 0; i < 70; i++) { c.globalAlpha = 0.4 + 0.4 * Math.sin(t * 1.4 + i); c.fillRect(hash(i) * FIELD, hash(i + 99) * GY * 0.6, 2, 2); } c.globalAlpha = 1; }
  const sc = A.scenery;
  if (sc === 'space') {                                                     // planets instead of a sun
    c.beginPath(); c.arc(980, 120, 60, 0, TAU); fi(c, '#a06bff', 4); c.beginPath(); c.ellipse(980, 120, 96, 16, -0.3, 0, TAU); c.lineWidth = 5; c.strokeStyle = '#ffd23f'; c.stroke();
    c.beginPath(); c.arc(300, 90, 22, 0, TAU); fi(c, '#2ee6a6', 3);
  } else if (sc === 'grid') { c.beginPath(); c.arc(1000, 110, 40, 0, TAU); fi(c, '#2ff0c0', 4); }
  else {
    if (!A.night) { c.save(); c.translate(1000, 110); c.rotate(t * 0.05); c.fillStyle = 'rgba(255,255,220,0.13)'; c.beginPath(); for (let k = 0; k < 12; k++) { const a = k * TAU / 12, s = 30 / 420; c.moveTo(0, 0); c.lineTo(Math.sin(a - s) * 420, -Math.cos(a - s) * 420); c.lineTo(Math.sin(a + s) * 420, -Math.cos(a + s) * 420); c.closePath(); } c.fill(); c.restore();
      const glow = c.createRadialGradient(1000, 110, 40, 1000, 110, 130); glow.addColorStop(0, 'rgba(255,250,200,0.55)'); glow.addColorStop(1, 'rgba(255,250,200,0)'); c.fillStyle = glow; c.fillRect(860, -30, 280, 280); }
    c.beginPath(); c.arc(1000, 110, 46, 0, TAU); fi(c, A.night ? '#e9f1ff' : sc === 'factories' ? '#ffd9a0' : '#fff3a0', 4);
    if (A.night) for (const [mx, my, mr] of [[988, 98, 9], [1014, 124, 6], [1010, 92, 4]]) { c.beginPath(); c.arc(mx, my, mr, 0, TAU); c.fillStyle = 'rgba(42,20,80,0.12)'; c.fill(); }
  }
  // clouds drift by on the daytime fields; the industrial sky gets smog instead
  if (!A.night) for (let i = 0; i < 5; i++) { const sp = 6 + hash(i * 3) * 10, x = ((hash(i * 11) * (FIELD + 400) + t * sp) % (FIELD + 400)) - 200, y = 50 + hash(i * 5) * 150; c.save(); if (sc === 'factories') c.globalAlpha = 0.55; cloud(c, x, y, 0.7 + hash(i * 7) * 0.6); c.restore(); }
  c.fillStyle = 'rgba(42,20,80,0.18)';
  if (sc === 'volcano') { c.beginPath(); c.moveTo(360, GY - 40); c.lineTo(520, GY - 250); c.lineTo(580, GY - 250); c.lineTo(760, GY - 40); c.closePath(); c.fill(); for (let i = 0; i < 3; i++) { c.globalAlpha = 0.3; c.beginPath(); c.arc(550 + Math.sin(t + i) * 10, GY - 270 - ((t * 20 + i * 30) % 90), 16 + i * 4, 0, TAU); c.fillStyle = '#7a6a7a'; c.fill(); } c.globalAlpha = 1; }
  else if (sc === 'hills' || sc === 'windmills') { for (let i = 0; i < 6; i++) { c.beginPath(); c.ellipse(120 + i * 230, GY - 30, 190, 90 + hash(i) * 40, 0, Math.PI, TAU); c.fill(); } if (sc === 'windmills') for (const wx of [420, 820]) { c.fillRect(wx - 8, GY - 160, 16, 120); c.save(); c.translate(wx, GY - 160); c.rotate(t * 0.8); for (let k = 0; k < 4; k++) { c.rotate(TAU / 4); c.fillRect(-4, 0, 8, 60); } c.restore(); } }
  else if (sc === 'factories') {
    for (let i = 0; i < 9; i++) { const x = 180 + i * 110, h = 70 + hash(i * 5) * 60; c.fillRect(x, GY - 40 - h, 90, h + 40); c.beginPath(); for (let k = 0; k < 3; k++) { c.moveTo(x + k * 30, GY - 40 - h); c.lineTo(x + k * 30 + 30, GY - 60 - h); c.lineTo(x + k * 30 + 30, GY - 40 - h); } c.fill(); }
    for (const [x, h] of [[300, 210], [560, 250], [860, 230]]) { c.fillRect(x, GY - h, 24, h); for (let k = 0; k < 4; k++) { c.save(); c.globalAlpha = 0.25; c.beginPath(); c.arc(x + 12 + Math.sin(t + k) * 12, GY - h - 20 - ((t * 24 + k * 30) % 120), 14 + k * 5, 0, TAU); c.fillStyle = '#5a4a4a'; c.fill(); c.restore(); } }
  } else if (sc === 'grid') {
    c.strokeStyle = 'rgba(47,240,192,0.25)'; c.lineWidth = 2;
    for (let x = -200; x < FIELD + 200; x += 60) { c.beginPath(); c.moveTo(x, GY); c.lineTo(640 + (x - 640) * 0.3, GY - 220); c.stroke(); }
    for (let y = GY - 220; y < GY; y += 30) { c.beginPath(); c.moveTo(-200, y); c.lineTo(FIELD + 200, y); c.stroke(); }
    for (let i = 0; i < 10; i++) { const x = 140 + i * 110, h = 100 + hash(i * 3) * 150; c.fillStyle = 'rgba(10,30,40,0.6)'; c.fillRect(x, GY - h, 50, h); c.fillStyle = '#2ff0c0'; for (let k = 0; k < 6; k++) if (Math.sin(t * 3 + i * k) > 0) c.fillRect(x + 8 + (k % 3) * 13, GY - h + 12 + Math.floor(k / 3) * 14, 6, 4); }
  } else if (sc === 'space') { for (let i = 0; i < 5; i++) { c.save(); c.translate(hash(i * 9) * FIELD, 160 + hash(i * 4) * 160); c.rotate(t * 0.2 + i); c.beginPath(); c.moveTo(-14, 0); c.lineTo(0, -10); c.lineTo(16, -2); c.lineTo(6, 12); c.closePath(); c.fillStyle = 'rgba(160,140,200,0.4)'; c.fill(); c.restore(); } }
  else { for (let i = 0; i < 16; i++) { const h = 80 + hash(i * 7) * (sc === 'neon' ? 200 : 140), x = 160 + i * 62; c.fillRect(x, GY - 40 - h, 50, h + 40); if (sc === 'neon') { c.fillStyle = 'rgba(46,240,192,0.35)'; c.fillRect(x + 10, GY - 30 - h, 4, h); c.fillStyle = 'rgba(42,20,80,0.18)'; } } }
  // ground
  // a soft haze where the sky meets the ground
  const hz = c.createLinearGradient(0, GY - 90, 0, GY); hz.addColorStop(0, 'rgba(255,255,255,0)'); hz.addColorStop(1, A.night ? 'rgba(160,120,255,0.18)' : 'rgba(255,255,255,0.3)'); c.fillStyle = hz; c.fillRect(-200, GY - 90, FIELD + 400, 90);
  // ground
  c.drawImage(groundTex(age), -200, GY); c.fillStyle = INK; c.fillRect(-200, GY - 2, FIELD + 400, 5);
  // grass and weeds along the edge, swaying
  if (!A.night && sc !== 'city' && sc !== 'factories') {
    c.strokeStyle = sc === 'volcano' ? '#6a5a2a' : shade(A.ground, -0.25); c.lineWidth = 2.5; c.lineCap = 'round';
    // one path for every blade, so it is a single stroke
    c.beginPath();
    for (let i = 0; i < 90; i++) { const x = hash(i * 17 + age) * (FIELD + 200) - 100, h = 6 + hash(i * 3) * 9, sw = Math.sin(t * 1.6 + x * 0.05) * 3; c.moveTo(x, GY + 2); c.quadraticCurveTo(x + sw * 0.5, GY - h * 0.5, x + sw, GY - h); c.moveTo(x + 4, GY + 2); c.quadraticCurveTo(x + 5 + sw * 0.5, GY - h * 0.4, x + 7 + sw, GY - h * 0.8); }
    const flowers = sc === 'volcano' ? 0 : 14;
    for (let i = 0; i < flowers; i++) { const x = hash(i * 53 + age) * FIELD, sw = Math.sin(t * 1.6 + x * 0.05) * 2; c.moveTo(x, GY + 1); c.lineTo(x + sw, GY - 12); }
    c.stroke();
    for (let k = 0; k < 3; k++) { c.beginPath(); for (let i = k; i < flowers; i += 3) { const x = hash(i * 53 + age) * FIELD, sw = Math.sin(t * 1.6 + x * 0.05) * 2; c.moveTo(x + sw + 3, GY - 12); c.arc(x + sw, GY - 12, 3, 0, TAU); } c.fillStyle = ['#fff', '#ffd23f', '#ff8ac0'][k]; c.fill(); }
  }
}

/* ---------------- bases (drawn for side 0; side 1 is mirrored) ---------------- */
const BASE_STYLE = {
  cave:    { tower: '#8a6a4a', slot: '#7a5235' }, castle: { tower: '#9fa6b8', slot: '#6a6a7a' }, fort: { tower: '#c8b48a', slot: '#a57a40' },
  factory: { tower: '#9a5a4a', slot: '#5a4a4a' }, bunker: { tower: '#7a8296', slot: '#4a4a5a' }, server: { tower: '#1d3a4a', slot: '#2a5a6a' },
  spire:   { tower: '#3a3a5a', slot: '#2a1a5e' }, crystal: { tower: '#4a2a7a', slot: '#6a4aa8' },
};
function drawBase(c, side, S, t, hi) {
  const tm = TEAM[side], A = AGES[S.age], st = A.base, BS = BASE_STYLE[st];
  c.save(); if (side === 1) { c.translate(FIELD, 0); c.scale(-1, 1); }
  const fx = FRONT[0], top = GY - 400;
  // the tower that holds the turrets (tall enough for 6)
  rr(c, fx - 80, top, 56, GY - top + 2, 6); fi(c, BS.tower, 4);
  if (st === 'cave' || st === 'factory') { c.strokeStyle = 'rgba(42,20,80,0.35)'; c.lineWidth = 2; for (let y = top + 12; y < GY; y += 24) { c.beginPath(); c.moveTo(fx - 80, y); c.lineTo(fx - 24, y); c.stroke(); } }
  if (st === 'server' || st === 'spire' || st === 'crystal') { c.fillStyle = tm.main; for (let y = top + 20; y < GY - 20; y += 34) { c.globalAlpha = 0.5 + 0.5 * Math.sin(t * 3 + y); c.fillRect(fx - 70, y, 36, 3); } c.globalAlpha = 1; }
  // the main building
  if (st === 'cave') {
    c.beginPath(); c.moveTo(-40, GY); c.quadraticCurveTo(-20, GY - 210, 70, GY - 200); c.quadraticCurveTo(130, GY - 190, fx - 30, GY); c.closePath(); fi(c, '#9a8a7a', 4);
    c.beginPath(); c.ellipse(40, GY, 34, 60, 0, Math.PI, TAU); fi(c, '#2a1a1a', 3);
    for (let x = -30; x < fx - 20; x += 16) { c.beginPath(); c.moveTo(x, GY); c.lineTo(x, GY - 62 - (x % 3) * 4); c.lineTo(x + 6, GY - 72); c.lineTo(x + 12, GY - 62); c.lineTo(x + 12, GY); fi(c, '#b07a45', 2); }
  } else if (st === 'castle') {
    rr(c, -30, GY - 190, 140, 192, 4); fi(c, '#b9b5cc', 4);
    for (let x = -30; x < 110; x += 28) { rr(c, x, GY - 212, 18, 24, 2); fi(c, '#b9b5cc', 3); }
    rr(c, 30, GY - 80, 44, 80, 22); fi(c, '#5a3a2a', 3); for (const wx of [0, 82]) { rr(c, wx, GY - 150, 16, 26, 8); fi(c, '#2a1450', 2); }
  } else if (st === 'fort') {
    rr(c, -30, GY - 170, 150, 172, 6); fi(c, '#e9d8b4', 4); c.beginPath(); c.arc(45, GY - 170, 58, Math.PI, TAU); fi(c, tm.main, 4);
    rr(c, 22, GY - 86, 46, 86, 22); fi(c, '#5a3a2a', 3); for (const wx of [-6, 96]) { rr(c, wx, GY - 140, 18, 30, 9); fi(c, '#5a2470', 2); }
  } else if (st === 'factory') {
    rr(c, -30, GY - 150, 150, 152, 4); fi(c, '#b0604a', 4);
    c.strokeStyle = 'rgba(42,20,80,0.3)'; c.lineWidth = 2; for (let y = GY - 140; y < GY; y += 16) { c.beginPath(); c.moveTo(-30, y); c.lineTo(120, y); c.stroke(); }
    for (const sx of [-10, 30]) { rr(c, sx, GY - 250, 26, 102, 3); fi(c, '#8a4a3a', 3); rr(c, sx - 4, GY - 256, 34, 10, 3); fi(c, '#4a3a3a', 3); for (let k = 0; k < 3; k++) { c.save(); c.globalAlpha = 0.35; c.beginPath(); c.arc(sx + 13 + Math.sin(t + k + sx) * 8, GY - 270 - ((t * 30 + k * 30) % 90), 12 + k * 4, 0, TAU); c.fillStyle = '#7a6a6a'; c.fill(); c.restore(); } }
    rr(c, 50, GY - 74, 50, 74, 4); fi(c, '#4a4a5a', 3); c.save(); c.translate(75, GY - 110); c.rotate(t * 1.5); for (let k = 0; k < 8; k++) { c.rotate(TAU / 8); rr(c, -4, -24, 8, 10, 2); fi(c, '#c9a050', 2); } c.restore(); c.beginPath(); c.arc(75, GY - 110, 18, 0, TAU); fi(c, '#c9a050', 3);
  } else if (st === 'bunker') {
    rr(c, -30, GY - 130, 160, 132, 10); fi(c, '#8a92a6', 4); rr(c, -30, GY - 130, 160, 18, 6); fi(c, '#6a7286', 3);
    rr(c, 10, GY - 52, 70, 12, 3); fi(c, '#1d1245', 2);
    c.save(); c.translate(40, GY - 150); c.rotate(Math.sin(t * 0.8) * 0.5); c.beginPath(); c.ellipse(0, 0, 30, 12, 0, Math.PI, TAU); fi(c, '#e6edf5', 3); c.restore(); c.beginPath(); c.moveTo(40, GY - 150); c.lineTo(40, GY - 130); ink(c, 4);
  } else if (st === 'server') {
    for (const [x, h] of [[-30, 230], [30, 180]]) { rr(c, x, GY - h, 56, h + 2, 6); fi(c, '#12303a', 4); for (let y = GY - h + 14; y < GY - 10; y += 16) { rr(c, x + 8, y, 40, 10, 2); fi(c, '#1d4a5a', 1.5); c.fillStyle = Math.sin(t * 5 + y + x) > 0 ? tm.main : '#0a2028'; c.fillRect(x + 12, y + 3, 5, 4); c.fillStyle = Math.sin(t * 3 + y) > 0.3 ? '#2ff0c0' : '#0a2028'; c.fillRect(x + 20, y + 3, 5, 4); } }
    c.beginPath(); c.moveTo(-2, GY - 230); c.lineTo(-2, GY - 280); ink(c, 4); c.beginPath(); c.arc(-2, GY - 284, 7, 0, TAU); fi(c, Math.sin(t * 4) > 0 ? tm.main : '#12303a', 3);
  } else if (st === 'spire') {
    c.beginPath(); c.moveTo(-30, GY); c.lineTo(10, GY - 230); c.lineTo(70, GY - 230); c.lineTo(fx - 50, GY); c.closePath(); fi(c, '#2a1a5e', 4);
    c.strokeStyle = tm.main; c.lineWidth = 3; c.shadowColor = tm.main; c.shadowBlur = 14; for (let y = GY - 200; y < GY; y += 40) { c.beginPath(); c.moveTo(14, y); c.lineTo(60, y); c.stroke(); } c.shadowBlur = 0;
    c.beginPath(); c.ellipse(40, GY - 250, 34 + Math.sin(t * 3) * 4, 8, 0, 0, TAU); c.lineWidth = 4; c.strokeStyle = tm.main; c.stroke();
  } else {                                                                   // crystal: floating shards around a glowing core
    c.save(); c.shadowColor = tm.main; c.shadowBlur = 24;
    c.beginPath(); c.moveTo(40, GY - 300); c.lineTo(100, GY - 120); c.lineTo(40, GY); c.lineTo(-20, GY - 120); c.closePath(); fi(c, '#7a5ac8', 4);
    c.beginPath(); c.moveTo(40, GY - 300); c.lineTo(52, GY - 120); c.lineTo(40, GY); c.lineTo(28, GY - 120); c.closePath(); c.fillStyle = 'rgba(255,255,255,0.35)'; c.fill(); c.restore();
    for (let k = 0; k < 4; k++) { const a = t * 0.8 + k * TAU / 4, x = 40 + Math.cos(a) * 80, y = GY - 170 + Math.sin(a) * 26; c.beginPath(); c.moveTo(x, y - 18); c.lineTo(x + 9, y); c.lineTo(x, y + 18); c.lineTo(x - 9, y); c.closePath(); fi(c, tm.main, 2.5); }
  }
  // Fortify: a wall in front of the building that grows with every level
  const fort = S.up ? S.up.fortify : 0;
  if (fort) {
    const wh = 14 + fort * 7, night = A.night, stone = night ? '#5a4a8a' : st === 'cave' ? '#a89a88' : st === 'castle' || st === 'fort' ? '#c9c2d8' : '#8a92a6';
    rr(c, -44, GY - wh, fx - 36, wh + 2, 3); fi(c, stone, 3);
    c.strokeStyle = 'rgba(42,20,80,0.3)'; c.lineWidth = 2;
    for (let y = GY - wh + 9, r = 0; y < GY; y += 9, r++) { c.beginPath(); c.moveTo(-44, y); c.lineTo(fx - 80, y); c.stroke(); for (let x = -40 + (r % 2) * 9; x < fx - 82; x += 18) { c.beginPath(); c.moveTo(x, y - 9); c.lineTo(x, y); c.stroke(); } }
    for (let x = -44; x < fx - 84; x += 16) { rr(c, x, GY - wh - 8, 10, 10, 2); fi(c, stone, 2.5); }
    if (fort >= 3) { c.beginPath(); c.moveTo(-34, GY - wh - 8); c.lineTo(-34, GY - wh - 36); ink(c, 3); c.beginPath(); c.moveTo(-34, GY - wh - 36); c.lineTo(-14 + Math.sin(t * 4) * 2, GY - wh - 30); c.lineTo(-34, GY - wh - 24); fi(c, tm.flag, 2); }
  }
  // Spiked Walls boon: stakes in front of the gate
  if (S.mods && S.mods.thorns) for (let k = 0; k < 4; k++) { const sx = fx - 22 + k * 6, sh = 26 - k * 3; c.beginPath(); c.moveTo(sx, GY); c.lineTo(sx + 16, GY - sh); c.lineTo(sx + 5, GY); fi(c, '#a57a40', 2.5); }
  // damage: cracks, then smoke, then fire
  const hpk = S.baseMax ? S.baseHp / S.baseMax : 1;
  if (hpk < 0.7) { c.strokeStyle = INK; c.lineWidth = 2.5; for (const [x0, y0, s] of [[10, 150, 1], [70, 110, -1], [-10, 80, 1], [100, 170, -1]].slice(0, hpk < 0.45 ? 4 : 2)) { c.beginPath(); c.moveTo(x0, GY - y0); c.lineTo(x0 + 8 * s, GY - y0 + 14); c.lineTo(x0 + 2 * s, GY - y0 + 24); c.lineTo(x0 + 12 * s, GY - y0 + 40); c.stroke(); } }
  if (hpk < 0.45) for (let k = 0; k < 5; k++) { const ph = (t * 0.5 + k / 5) % 1, sx = 10 + k * 24 + Math.sin(t + k) * 6; c.globalAlpha = 0.45 * (1 - ph); c.beginPath(); c.arc(sx + ph * 30, GY - 170 - ph * 140, 10 + ph * 24, 0, TAU); c.fillStyle = '#4a3a4a'; c.fill(); }
  c.globalAlpha = 1;
  if (hpk < 0.25) for (const fxx of [6, 54, 96]) { const fl = 1 + Math.sin(t * 18 + fxx) * 0.18; c.save(); c.translate(fxx, GY - 120 + (fxx % 3) * 10); c.scale(fl, fl); c.beginPath(); c.moveTo(-12, 0); c.quadraticCurveTo(-14, -20, 0, -36); c.quadraticCurveTo(14, -20, 12, 0); c.closePath(); c.fillStyle = '#ff8a3d'; c.fill(); c.beginPath(); c.moveTo(-6, 0); c.quadraticCurveTo(-6, -12, 0, -22); c.quadraticCurveTo(6, -12, 6, 0); c.fillStyle = '#ffd23f'; c.fill(); c.restore(); }
  // flag
  c.beginPath(); c.moveTo(fx - 52, top); c.lineTo(fx - 52, top - 60); ink(c, 4);
  const wv = Math.sin(t * 4) * 5; c.beginPath(); c.moveTo(fx - 52, top - 60); c.quadraticCurveTo(fx - 30, top - 55 + wv, fx - 6, top - 50); c.lineTo(fx - 52, top - 32); c.closePath(); fi(c, tm.main, 3);
  // turret slots
  SLOTS.forEach((sl, k) => {
    const x = fx - 60 + sl.dx, y = GY - sl.h;
    if (k >= S.slots) { if (side === 0 && k === S.slots) { c.globalAlpha = 0.5; rr(c, x - 22, y + 6, 44, 10, 3); c.setLineDash([4, 4]); ink(c, 2.5); c.setLineDash([]); c.globalAlpha = 1; } return; }
    rr(c, x - 24, y + 6, 48, 12, 3); fi(c, BS.slot, 3);
    if (sl.dx > 0) { c.beginPath(); c.moveTo(x - 24, y + 18); c.lineTo(fx - 80 + 56, y + 40); ink(c, 3); }
    if (hi && hi(k)) { c.shadowColor = '#fff3a0'; c.shadowBlur = 20; rr(c, x - 28, y - 40, 56, 60, 10); c.lineWidth = 4; c.strokeStyle = hi(k) === 'sell' ? '#ff5f6f' : '#fff3a0'; c.setLineDash([6, 5]); c.stroke(); c.setLineDash([]); c.shadowBlur = 0; }
    const tu = S.turrets[k];
    if (tu) {
      // a fresh turret pops into place; a busy one swings its barrel down at whatever it is shooting
      const pop = tu.bt == null || tu.bt > 0.5 ? 1 : 1 + Math.sin(tu.bt / 0.5 * Math.PI) * 0.35 * (1 - tu.bt / 0.5) - (tu.bt < 0.12 ? (0.12 - tu.bt) * 5 : 0);
      const ang = tu.tx == null ? null : Math.atan2(sl.h - 34, Math.max(30, Math.abs(tu.tx - B_slotX(side, k))));
      c.save(); c.translate(x, y + 4); c.scale(pop, pop); drawTurret(c, ALL[tu.id], tm, t, tu.aim, ang); c.restore();
    }
  });
  c.restore();
}
const B_slotX = (side, k) => side === 0 ? FRONT[0] - 60 + SLOTS[k].dx : FRONT[1] + 60 - SLOTS[k].dx;
// guns that fire straight turn toward their target; lobbers keep pointing up
const DIRECT = { gatling: 1, ballista: 1, cannon: 1, twin: 1, mg: 1, rocket: 1, laser: 1, ion: 1 };
const MUZZLE = { gatling: 38, ballista: 44, cannon: 42, twin: 42, mg: 46, rocket: 32, laser: 52, ion: 52 };
function drawTurret(c, T, tm, t, aim, ang) {
  const rec = aim > 0 ? aim * 12 : 0, L = T.look, gold = T.age >= 5;
  rr(c, -16, -14, 32, 18, 5); fi(c, gold ? '#3a3a5a' : '#6a6a7a', 3);
  c.fillStyle = 'rgba(255,255,255,0.25)'; c.fillRect(-12, -11, 24, 3);
  const rot = DIRECT[L] && ang != null ? Math.max(-0.3, Math.min(0.9, ang)) : -0.12;
  c.save(); c.translate(0, -12); c.rotate(rot); c.translate(-rec, 0);
  // muzzle flash right after a shot
  if (DIRECT[L] && aim > 0.12 && L !== 'laser' && L !== 'ion') { const m = MUZZLE[L], fl = (aim - 0.12) / 0.13; c.save(); c.translate(m + rec, 0); c.globalAlpha = Math.min(1, fl * 1.5); c.beginPath(); for (let i = 0; i < 10; i++) { const a = i * TAU / 10, r = i % 2 ? 6 : 14 * (0.7 + fl * 0.5); c.lineTo(Math.cos(a) * r + (i % 2 ? 0 : 4), Math.sin(a) * r * 0.7); } c.closePath(); c.fillStyle = '#ffd23f'; c.fill(); c.beginPath(); c.arc(2, 0, 5, 0, TAU); c.fillStyle = '#fff'; c.fill(); c.restore(); }
  if (L === 'catapult' || L === 'bigcatapult') { const big = L === 'bigcatapult' ? 1.3 : 1; c.save(); c.rotate(-0.6 + (aim > 0 ? -0.8 : 0)); rr(c, -4, -36 * big, 8, 40 * big, 3); fi(c, '#a57a40', 2.5); c.beginPath(); c.arc(0, -38 * big, 8 * big, 0, TAU); fi(c, '#7a5235', 2.5); c.restore(); }
  else if (L === 'gatling') { for (let i = -1; i <= 1; i++) { rr(c, 0, -5 + i * 6 + Math.sin(t * 30) * (aim > 0 ? 1.5 : 0), 36, 5, 2); fi(c, T.age === 0 ? '#e9e1cf' : '#8a86a3', 2); } rr(c, -10, -12, 18, 24, 5); fi(c, tm.main, 2.5); }
  else if (L === 'ballista') { rr(c, -6, -4, 46, 8, 3); fi(c, '#a57a40', 2.5); c.beginPath(); c.moveTo(4, -20); c.quadraticCurveTo(-8, 0, 4, 20); ink(c, 4); }
  else if (L === 'cannon' || L === 'twin') { for (const dy of L === 'twin' ? [-6, 6] : [0]) { rr(c, 0, -7 + dy, 40, 14, 6); fi(c, T.age === 3 ? '#5a6a4a' : '#3a3a4a', 2.5); } c.beginPath(); c.arc(0, 0, 12, 0, TAU); fi(c, tm.main, 2.5); }
  else if (L === 'mortar') { c.save(); c.rotate(-0.7); rr(c, 0, -10, 34, 20, 6); fi(c, '#3a3a4a', 2.5); c.restore(); c.beginPath(); c.arc(0, 0, 13, 0, TAU); fi(c, tm.main, 2.5); }
  else if (L === 'mg') { rr(c, -8, -8, 26, 16, 4); fi(c, gold ? '#c9d1dc' : '#4a5a3a', 2.5); rr(c, 16, -3, 30, 6, 2); fi(c, '#2a2a3a', 2); }
  else if (L === 'rocket') { rr(c, -10, -14, 40, 28, 5); fi(c, '#5a6a4a', 2.5); for (const dy of [-7, 0, 7]) { c.beginPath(); c.arc(30, dy, 3, 0, TAU); c.fillStyle = '#ff8a3d'; c.fill(); } }
  else if (L === 'tesla') {
    rr(c, -6, -34, 12, 34, 4); fi(c, '#b07a45', 2.5); for (let i = 0; i < 3; i++) { c.beginPath(); c.ellipse(0, -10 - i * 9, 12 - i * 2, 4, 0, 0, TAU); fi(c, '#c9a050', 2); }
    c.beginPath(); c.arc(0, -40, 9, 0, TAU); c.shadowColor = '#7fd6ff'; c.shadowBlur = aim > 0 ? 24 : 10; fi(c, '#bfe9ff', 2.5); c.shadowBlur = 0;
  }
  else if (L === 'laser' || L === 'ion') {
    const glow = L === 'ion' ? '#a06bff' : '#2ff0c0';
    rr(c, -8, -10, 50, 20, 8); fi(c, '#e9f1ff', 2.5); rr(c, 36, -5, 16, 10, 4); c.shadowColor = glow; c.shadowBlur = 16; fi(c, glow, 2); c.shadowBlur = 0;
    if (L === 'ion') for (let i = 0; i < 3; i++) { c.beginPath(); c.arc(10 + i * 10, 0, 12 - i * 2, 0, TAU); c.lineWidth = 2; c.strokeStyle = glow; c.stroke(); }
  }
  c.restore();
}

/* ---------------- units (drawn facing right; mirrored for side 1) ---------------- */
const SKIN = ['#f2c69a', '#e0a878', '#c98a5a', '#8a5a3a'];
function drawUnit(c, u, t, o = {}) {
  const b = ALL[u.id], L = b.look, tm = TEAM[u.side], face = u.side === 0 ? 1 : -1, a0 = c.globalAlpha;
  c.save(); c.translate(u.x, GY); c.scale(face * (L.big ? 1.45 : 1), L.big ? 1.45 : 1);
  if (!o.fall) { c.globalAlpha = 0.25 * a0; c.fillStyle = '#000'; c.beginPath(); c.ellipse(0, 2, b.w * 0.55, 5, 0, 0, TAU); c.fill(); c.globalAlpha = a0; }
  // knocked over: tip backwards around the feet and sink a little
  if (o.fall) { c.translate(-o.fall * 6, o.fall * 6); c.rotate(-o.fall * 1.45); }
  // flinch when hit: a quick squash and a nudge backwards (canvas filters would be far too slow here)
  if (u.hitT > 0) { const k = u.hitT / 0.12; c.translate(-k * 3, 0); c.scale(1 + k * 0.08, 1 - k * 0.08); }
  // breathing while standing still
  if (!u.walk && !o.fall && L.kind === 'foot') { const br = 1 + Math.sin(t * 3 + (u.uid || 0)) * 0.015; c.scale(1, br); }
  const walk = u.walk ? Math.sin(u.walk * 0.25) : 0, atk = u.atk > 0 ? Math.sin((1 - u.atk / 0.35) * Math.PI) : 0, skin = SKIN[(u.uid || 0) % 4];
  if (L.kind === 'foot') drawFoot(c, L, b, tm, walk, atk, skin, t);
  else if (L.kind === 'rider') {
    const bob = Math.abs(walk) * 2;
    if (L.mount === 'raptor') { // a green raptor
      for (const ph of [1, -1]) line(c, [[ph * 6, -24], [ph * 6 + walk * ph * 10, -12], [ph * 6 + walk * ph * 8 + 4, 0]], 5, '#3f9a4a');
      c.beginPath(); c.ellipse(0, -30 - bob, 24, 13, -0.1, 0, TAU); fi(c, '#6fcf5c', 3);
      c.beginPath(); c.moveTo(-20, -30 - bob); c.quadraticCurveTo(-40, -36 - bob, -46, -24 - bob); ink(c, 6); c.beginPath(); c.moveTo(-20, -30 - bob); c.quadraticCurveTo(-40, -36 - bob, -46, -24 - bob); c.lineWidth = 3; c.strokeStyle = '#6fcf5c'; c.stroke();
      c.beginPath(); c.moveTo(18, -36 - bob); c.quadraticCurveTo(30, -56 - bob, 40, -54 - bob); c.lineTo(42, -46 - bob); c.lineTo(26, -40 - bob); c.closePath(); fi(c, '#6fcf5c', 3); c.beginPath(); c.arc(34, -51 - bob, 2, 0, TAU); c.fillStyle = INK; c.fill();
    } else { // a horse
      for (const ph of [1, -1]) for (const lx of [-14, 14]) line(c, [[lx + ph * 2, -26], [lx + ph * 2 + walk * ph * 7, 0]], 5, '#7a4a2a');
      rr(c, -24, -40 - bob, 48, 20, 10); fi(c, '#a0683a', 3);
      c.beginPath(); c.moveTo(16, -36 - bob); c.lineTo(30, -62 - bob); c.lineTo(42, -58 - bob); c.lineTo(28, -30 - bob); c.closePath(); fi(c, '#a0683a', 3);
      rr(c, -26, -42 - bob, 26, 8, 3); fi(c, tm.main, 2);
      c.beginPath(); c.moveTo(-24, -36 - bob); c.quadraticCurveTo(-34, -28, -32, -16); ink(c, 4);
    }
    c.save(); c.translate(-2, -36 - bob); c.scale(0.85, 0.85); drawFoot(c, L, b, tm, 0, atk, skin, t, true); c.restore();
  } else drawVehicle(c, L.body, b, tm, walk, atk, t);
  c.restore();
  if (o.fall) return;
  const top = GY - (L.big ? 110 : L.kind === 'rider' ? 96 : L.kind === 'vehicle' ? 70 : 76);
  if (u.hp < u.max) { const w = b.w; rr(c, u.x - w / 2, top, w, 6, 3); c.fillStyle = '#2a1450'; c.fill(); c.fillStyle = u.side === 0 ? '#2ee6a6' : '#ff5f6f'; c.fillRect(u.x - w / 2 + 1, top + 1, Math.max(0, (w - 2) * u.hp / u.max), 4); }
  // veterans wear their rank: one gold chevron per rank
  if (u.rank) for (let r = 0; r < u.rank; r++) { const y = top - 6 - r * 5; c.beginPath(); c.moveTo(u.x - 7, y); c.lineTo(u.x, y - 5); c.lineTo(u.x + 7, y); c.lineWidth = 5; c.strokeStyle = INK; c.lineJoin = 'round'; c.stroke(); c.lineWidth = 2.5; c.strokeStyle = '#ffd23f'; c.stroke(); }
}
function drawFoot(c, L, b, tm, walk, atk, skin, t, mounted) {
  if (!mounted) for (const ph of [1, -1]) line(c, [[ph * 4, -24], [ph * 4 + walk * ph * 8, 0]], 5, '#4a3a5a');
  rr(c, -10, -46, 20, 24, 6); fi(c, L.weapon === 'plasma' || L.weapon === 'blaster' || L.big ? '#e9f1ff' : tm.main, 2.5);
  rr(c, -6.5, -42, 4.5, 15, 2.2); c.fillStyle = 'rgba(255,255,255,0.32)'; c.fill(); c.fillStyle = 'rgba(42,20,80,0.18)'; c.fillRect(-9, -31, 18, 2.5);
  if (L.big) { rr(c, -12, -46, 24, 10, 4); fi(c, tm.main, 2); }
  // head + hat
  c.beginPath(); c.arc(0, -55, 9, 0, TAU); fi(c, skin, 2.5);
  c.fillStyle = INK; c.fillRect(3, -57, 2.5, 3);
  const h = L.hat;
  if (h === 'hair') { c.beginPath(); c.arc(0, -58, 9, Math.PI * 1.05, TAU * 0.98); fi(c, '#5a3a2a', 2); }
  else if (h === 'bone') { c.beginPath(); c.arc(0, -58, 9, Math.PI, TAU); fi(c, '#5a3a2a', 2); rr(c, -8, -70, 16, 5, 2); fi(c, '#fff8e8', 1.5); }
  else if (h === 'kettle' || h === 'helmet') { c.beginPath(); c.arc(0, -57, 10, Math.PI, TAU); c.lineTo(12, -57); c.lineTo(-12, -57); fi(c, h === 'kettle' ? '#b9bec8' : '#5a6a4a', 2.5); }
  else if (h === 'hood') { c.beginPath(); c.arc(0, -56, 11, Math.PI * 0.9, TAU * 1.05); fi(c, '#3f7a3a', 2.5); }
  else if (h === 'greathelm') { rr(c, -10, -66, 20, 20, 4); fi(c, '#b9bec8', 2.5); c.fillStyle = INK; c.fillRect(0, -58, 9, 2.5); }
  else if (h === 'plume' || h === 'tricorn') { rr(c, -12, -66, 24, 6, 3); fi(c, '#2a2a3a', 2); if (h === 'plume') { c.beginPath(); c.ellipse(-6, -72, 10, 4, -0.5, 0, TAU); fi(c, tm.main, 1.5); } }
  else if (h === 'beret') { c.beginPath(); c.ellipse(-2, -63, 11, 5, -0.2, 0, TAU); fi(c, '#2a3a2a', 2); }
  else if (h === 'cap') { c.beginPath(); c.arc(0, -58, 9.5, Math.PI, TAU); fi(c, '#5a4a3a', 2); rr(c, 2, -60, 12, 4, 2); fi(c, '#5a4a3a', 1.5); }
  else if (h === 'goggles') { c.beginPath(); c.arc(0, -58, 9.5, Math.PI, TAU); fi(c, '#6a4a2a', 2); for (const gx of [-2, 6]) { c.beginPath(); c.arc(gx, -58, 3.5, 0, TAU); fi(c, '#ffd23f', 1.5); } }
  else if (h === 'robohead') { rr(c, -10, -66, 20, 20, 4); fi(c, '#9fb4cc', 2.5); rr(c, -2, -60, 11, 5, 2); c.fillStyle = tm.main; c.fill(); c.beginPath(); c.moveTo(0, -66); c.lineTo(0, -73); ink(c, 2); }
  else if (h === 'headset') { c.beginPath(); c.arc(0, -57, 10.5, Math.PI * 1.05, TAU * 0.97); c.lineWidth = 3; c.strokeStyle = '#2a2a3a'; c.stroke(); c.beginPath(); c.arc(-9, -55, 3.5, 0, TAU); fi(c, '#2a2a3a', 1.5); }
  else if (h === 'astro') { c.beginPath(); c.arc(0, -56, 12, 0, TAU); c.fillStyle = 'rgba(200,230,255,0.45)'; c.fill(); ink(c, 2.5); c.beginPath(); c.arc(4, -60, 3, 0, TAU); c.fillStyle = '#fff'; c.fill(); }
  else if (h === 'visor' || h === 'crown') { c.beginPath(); c.arc(0, -56, 11, 0, TAU); fi(c, '#e9f1ff', 2.5); rr(c, -2, -60, 13, 6, 3); c.shadowColor = tm.main; c.shadowBlur = 8; fi(c, tm.main, 1.5); c.shadowBlur = 0; if (h === 'crown') { c.beginPath(); c.moveTo(-8, -66); c.lineTo(-8, -76); c.lineTo(-3, -70); c.lineTo(0, -78); c.lineTo(3, -70); c.lineTo(8, -76); c.lineTo(8, -66); fi(c, '#ffd23f', 2); } }
  // weapon arm
  const w = L.weapon, swing = atk;
  c.save(); c.translate(6, -40);
  if (w === 'club' || w === 'sword' || w === 'rapier' || w === 'knife' || w === 'plasma' || w === 'spear' || w === 'lance' || w === 'wrench' || w === 'starlance') {
    c.rotate(-1.2 + swing * 1.8 + (w === 'spear' || w === 'lance' ? 1.1 - swing * 1.4 : 0));
    line(c, [[0, 0], [12, 0]], 4, '#4a3a5a');
    if (w === 'club') { rr(c, 10, -4, 26, 8, 4); fi(c, '#7a5235', 2); c.beginPath(); c.arc(34, 0, 7, 0, TAU); fi(c, '#7a5235', 2); }
    else if (w === 'sword') { rr(c, 10, -2.5, 30, 5, 2); fi(c, '#e6edf5', 2); rr(c, 10, -6, 3, 12, 1); fi(c, '#a57a40', 1.5); }
    else if (w === 'rapier') { line(c, [[10, 0], [44, 0]], 1.5, '#e6edf5'); c.beginPath(); c.arc(11, 0, 4, 0, TAU); fi(c, '#ffd23f', 1.5); }
    else if (w === 'knife') { rr(c, 10, -2, 14, 4, 2); fi(c, '#e6edf5', 1.5); }
    else if (w === 'wrench') { rr(c, 10, -3, 26, 6, 2); fi(c, '#9fa6b8', 2); c.beginPath(); c.arc(38, 0, 7, 0.6, TAU - 0.6); ink(c, 5); c.beginPath(); c.arc(38, 0, 7, 0.6, TAU - 0.6); c.lineWidth = 3; c.strokeStyle = '#9fa6b8'; c.stroke(); }
    else if (w === 'starlance') { c.save(); c.rotate(1.1 - swing * 1.4); c.shadowColor = '#ffd23f'; c.shadowBlur = 14; line(c, [[0, 0], [58, 0]], 3, '#fff3a0'); c.beginPath(); c.moveTo(56, -6); c.lineTo(68, 0); c.lineTo(56, 6); fi(c, '#ffd23f', 1.5); c.restore(); }
    else if (w === 'plasma') { c.shadowColor = tm.main; c.shadowBlur = 14; rr(c, 10, -3, 34, 6, 3); fi(c, tm.main, 1.5); c.shadowBlur = 0; }
    else { line(c, [[0, 0], [w === 'lance' ? 64 : 48, 0]], 3, '#a57a40'); c.beginPath(); c.moveTo(w === 'lance' ? 64 : 48, -4); c.lineTo(w === 'lance' ? 74 : 58, 0); c.lineTo(w === 'lance' ? 64 : 48, 4); fi(c, '#e6edf5', 1.5); }
  } else if (w === 'sling') { c.rotate(-0.4 - swing * 2.5); line(c, [[0, 0], [12, 0]], 4, '#4a3a5a'); line(c, [[12, 0], [22, 6]], 1.5, '#7a5235'); c.beginPath(); c.arc(22, 6, 3.5, 0, TAU); fi(c, '#8a86a3', 1.5); }
  else if (w === 'bow') { line(c, [[0, 0], [12, 0]], 4, '#4a3a5a'); c.beginPath(); c.arc(12, 0, 16, -1.2, 1.2); ink(c, 3); c.beginPath(); c.moveTo(12 + Math.cos(-1.2) * 16, Math.sin(-1.2) * 16); c.lineTo(12 - swing * 6, 0); c.lineTo(12 + Math.cos(1.2) * 16, Math.sin(1.2) * 16); c.lineWidth = 1; c.stroke(); }
  else if (w === 'fists') { c.rotate(-0.3 + swing * 0.6); line(c, [[0, 0], [14 + swing * 8, 0]], 5, '#9fb4cc'); rr(c, 12 + swing * 8, -6, 12, 12, 4); fi(c, '#6a7a8a', 2); }
  else if (w === 'remote') { line(c, [[0, 0], [10, 2]], 4, '#4a3a5a'); rr(c, 8, -4, 12, 9, 3); fi(c, '#2a2a3a', 1.5); c.fillStyle = tm.main; c.fillRect(11, -2, 3, 3); }
  else if (w === 'musket' || w === 'rifle' || w === 'blaster' || w === 'cannonarm' || w === 'steamgun' || w === 'voidgun') {
    c.translate(-swing * 4, 0); line(c, [[0, 0], [10, 0]], 4, '#4a3a5a');
    if (w === 'cannonarm') { rr(c, 2, -9, 40, 18, 7); fi(c, '#e9f1ff', 2.5); rr(c, 36, -6, 12, 12, 4); c.shadowColor = tm.main; c.shadowBlur = 16; fi(c, tm.main, 2); c.shadowBlur = 0; }
    else if (w === 'steamgun') { rr(c, 0, -4, 36, 8, 3); fi(c, '#b07a45', 2); c.beginPath(); c.arc(10, -8, 6, 0, TAU); fi(c, '#c9a050', 2); }
    else if (w === 'voidgun') { rr(c, 0, -5, 34, 10, 5); fi(c, '#2a1a4a', 2); c.save(); c.shadowColor = '#c9a8ff'; c.shadowBlur = 12; c.beginPath(); c.arc(32, 0, 5, 0, TAU); fi(c, '#c9a8ff', 1.5); c.restore(); }
    else { rr(c, 0, -4, w === 'blaster' ? 30 : 40, 7, 2); fi(c, w === 'musket' ? '#7a5235' : w === 'rifle' ? '#4a5a3a' : '#e9f1ff', 2); if (w === 'blaster') { rr(c, 26, -3, 8, 5, 2); fi(c, tm.main, 1.5); } }
    if (swing > 0.6) { c.fillStyle = w === 'blaster' || w === 'cannonarm' ? tm.main : '#ffd23f'; c.beginPath(); c.arc(w === 'blaster' ? 36 : 46, -1, 6, 0, TAU); c.fill(); }
  }
  if (L.shield) { c.restore(); c.save(); c.translate(-8, -36); rr(c, -6, -10, 10, 22, 4); fi(c, tm.main, 2.5); }
  if (L.drone) { c.restore(); c.save(); const hov = Math.sin(t * 6) * 3; c.translate(14, -80 + hov); rr(c, -10, -4, 20, 8, 4); fi(c, '#4a4a5a', 2); for (const px of [-12, 12]) { c.beginPath(); c.ellipse(px, -6, 8, 2, 0, 0, TAU); c.fillStyle = 'rgba(220,220,240,0.8)'; c.fill(); } c.fillStyle = tm.main; c.fillRect(-2, -1, 4, 3); }
  c.restore();
  void b; void t;
}
function drawVehicle(c, body, b, tm, walk, atk, t) {
  if (body === 'cannoncart') {
    for (const wx of [-14, 14]) { c.save(); c.translate(wx, -12); c.rotate(walk * 2); c.beginPath(); c.arc(0, 0, 12, 0, TAU); fi(c, '#7a5235', 3); c.beginPath(); c.moveTo(-12, 0); c.lineTo(12, 0); c.moveTo(0, -12); c.lineTo(0, 12); ink(c, 2); c.restore(); }
    c.save(); c.translate(-atk * 6, 0); rr(c, -16, -36, 46, 16, 7); fi(c, '#3a3a4a', 3); c.restore();
    rr(c, -22, -26, 30, 8, 3); fi(c, tm.main, 2.5);
    c.save(); c.translate(-30, -14); drawFoot(c, { hat: 'tricorn', weapon: 'none' }, b, tm, walk, 0, SKIN[1], t, false); c.restore();
  } else if (body === 'tank') {
    rr(c, -24, -16, 48, 16, 8); fi(c, '#3a3a4a', 3); for (let i = -18; i <= 18; i += 9) { c.beginPath(); c.arc(i, -8, 4, 0, TAU); fi(c, '#6a6a7a', 1.5); }
    rr(c, -22, -32, 44, 18, 6); fi(c, '#5a6a4a', 3); rr(c, -10, -44, 24, 14, 6); fi(c, tm.main, 3);
    c.save(); c.translate(-atk * 6, 0); rr(c, 12, -41, 32, 7, 3); fi(c, '#4a5a3a', 2.5); c.restore();
  } else if (body === 'steamwalker') {
    for (const ph of [1, -1]) line(c, [[ph * 10, -28], [ph * 14 + walk * ph * 7, -12], [ph * 10 + walk * ph * 8, 0]], 6, '#7a5235');
    rr(c, -22, -60, 44, 34, 8); fi(c, '#b07a45', 3); rr(c, 2, -70, 10, 14, 3); fi(c, '#4a3a3a', 2.5);
    c.save(); c.globalAlpha = 0.4; c.beginPath(); c.arc(7 + Math.sin(t * 3) * 3, -80 - (t * 30 % 20), 6, 0, TAU); c.fillStyle = '#ddd'; c.fill(); c.restore();
    c.beginPath(); c.arc(-6, -44, 8, 0, TAU); fi(c, '#ffd23f', 2.5); c.save(); c.translate(-atk * 5, 0); rr(c, 16, -50, 24, 10, 4); fi(c, '#4a3a3a', 2.5); c.restore();
  } else if (body === 'siegebot') {
    for (const ph of [1, -1]) { rr(c, ph * 12 - 8, -14, 16, 14, 4); fi(c, '#3a4a5a', 2.5); }
    rr(c, -22, -54, 44, 40, 8); fi(c, '#6a7a8a', 3); rr(c, -14, -48, 28, 10, 3); c.fillStyle = tm.main; c.fill(); ink(c, 2);
    c.save(); c.translate(-atk * 5, 0); rr(c, 18, -40, 26, 12, 4); fi(c, '#3a4a5a', 2.5); c.restore();
  } else if (body === 'saucer') {
    const hov = Math.sin(t * 3) * 4; c.save(); c.translate(0, hov);
    c.globalAlpha = 0.25; c.fillStyle = tm.main; c.beginPath(); c.moveTo(-14, -28); c.lineTo(14, -28); c.lineTo(22, 0); c.lineTo(-22, 0); c.closePath(); c.fill(); c.globalAlpha = 1;
    c.beginPath(); c.ellipse(0, -36, 34, 10, 0, 0, TAU); fi(c, '#b9bec8', 3); c.beginPath(); c.arc(0, -40, 14, Math.PI, TAU); c.fillStyle = 'rgba(200,230,255,0.6)'; c.fill(); ink(c, 2.5);
    for (let i = -2; i <= 2; i++) { c.beginPath(); c.arc(i * 12, -34, 2.5, 0, TAU); c.fillStyle = Math.sin(t * 8 + i) > 0 ? tm.main : '#fff'; c.fill(); }
    c.restore();
  } else { // mech walker
    for (const ph of [1, -1]) line(c, [[ph * 8, -30], [ph * 12 + walk * ph * 8, -14], [ph * 8 + walk * ph * 10, 0]], 7, '#8a86a3');
    rr(c, -20, -56, 40, 28, 8); fi(c, '#e9f1ff', 3); rr(c, -4, -50, 18, 8, 4); c.shadowColor = tm.main; c.shadowBlur = 12; fi(c, tm.main, 2); c.shadowBlur = 0;
    c.save(); c.translate(-atk * 5, 0); rr(c, 14, -46, 26, 10, 4); fi(c, '#8a86a3', 2.5); c.restore();
  }
}

/* ---------------- projectiles + special drops ---------------- */
const ARC = { rock: 1, boulder: 1, bomb: 1, ball: 0.6, egg: 0.3, fire: 1, blackhole: 0.8 };
function drawShot(c, s, t) {
  const k = Math.min(1, s.t / s.dur), x0 = s.from.x, y0 = GY - s.from.y, x1 = s.tx, y1 = GY - (s.target === 'base' ? 120 : 30);
  const arc = ARC[s.proj] || 0, x = x0 + (x1 - x0) * k, y = y0 + (y1 - y0) * k - Math.sin(k * Math.PI) * arc * Math.abs(x1 - x0) * 0.35;
  const dir = Math.sign(x1 - x0) || 1;
  switch (s.proj) {
    case 'beam': c.save(); c.globalAlpha = 1 - k * 0.6; c.shadowColor = '#a06bff'; c.shadowBlur = 24; line(c, [[x0, y0], [x1, y1]], 8, '#c9a8ff'); c.lineWidth = 3; c.strokeStyle = '#fff'; c.stroke(); c.restore(); break;
    case 'laser': c.save(); c.shadowColor = TEAM[s.side].main; c.shadowBlur = 10; c.fillStyle = TEAM[s.side].main; rr(c, x - 12, y - 2.5, 24, 5, 2.5); c.fill(); c.restore(); break;
    case 'arrow': case 'bolt': c.save(); c.translate(x, y); c.rotate(Math.atan2(y1 - y0, x1 - x0)); line(c, [[-14, 0], [10, 0]], 1.5, '#a57a40'); c.beginPath(); c.moveTo(10, -3); c.lineTo(16, 0); c.lineTo(10, 3); fi(c, '#e6edf5', 1); c.restore(); break;
    case 'zap': c.save(); c.globalAlpha = 1 - k * 0.5; c.shadowColor = '#7fd6ff'; c.shadowBlur = 16; c.beginPath(); c.moveTo(x0, y0); for (let i = 1; i <= 6; i++) { const q = i / 6; c.lineTo(x0 + (x1 - x0) * q * k + (i < 6 ? (Math.random() - 0.5) * 18 : 0), y0 + (y1 - y0) * q * k + (i < 6 ? (Math.random() - 0.5) * 18 : 0)); } c.lineWidth = 3; c.strokeStyle = '#bfe9ff'; c.stroke(); c.restore(); break;
    case 'pixel': c.fillStyle = TEAM[s.side].main; c.strokeStyle = INK; c.lineWidth = 2; for (let i = 0; i < 3; i++) { c.globalAlpha = 1 - i * 0.3; c.fillRect(x - i * 9 * dir - 4, y - 4, 8, 8); c.strokeRect(x - i * 9 * dir - 4, y - 4, 8, 8); } c.globalAlpha = 1; break;
    case 'void': c.save(); c.shadowColor = '#c9a8ff'; c.shadowBlur = 14; c.beginPath(); c.arc(x, y, 7, 0, TAU); fi(c, '#2a1a4a', 2); c.beginPath(); c.arc(x, y, 3, 0, TAU); c.fillStyle = '#c9a8ff'; c.fill(); c.restore(); break;
    case 'blackhole': c.save(); c.translate(x, y); c.rotate(t * 8); c.beginPath(); c.arc(0, 0, 12, 0, TAU); c.fillStyle = '#05030f'; c.fill(); c.lineWidth = 3; c.strokeStyle = '#a06bff'; c.beginPath(); c.arc(0, 0, 15, 0, 4); c.stroke(); c.restore(); break;
    case 'bullet': c.save(); c.globalAlpha = 0.4; line(c, [[x - dir * 26, y], [x, y]], 2, '#fff3a0'); c.restore(); c.fillStyle = '#ffd23f'; c.strokeStyle = '#2a1450'; c.lineWidth = 1.5; c.fillRect(x - 6, y - 2.5, 12, 5); c.strokeRect(x - 6, y - 2.5, 12, 5); break;
    case 'rocket': c.save(); c.translate(x, y); c.scale(dir, 1); rr(c, -10, -3, 20, 6, 3); fi(c, '#e6edf5', 1.5); c.fillStyle = '#ff8a3d'; c.beginPath(); c.arc(-12, 0, 4 + Math.random() * 2, 0, TAU); c.fill(); c.restore(); break;
    case 'egg': c.beginPath(); c.ellipse(x, y, 5, 6.5, 0, 0, TAU); fi(c, '#fff8e8', 1.5); break;
    case 'fire': c.save(); c.shadowColor = '#ff8a3d'; c.shadowBlur = 16; c.beginPath(); c.arc(x, y, 8, 0, TAU); fi(c, '#ff8a3d', 2); c.restore(); break;
    default: {
      const r = s.proj === 'boulder' ? 11 : s.proj === 'ball' || s.proj === 'bomb' || s.proj === 'shell' ? 7.5 : 6;
      // a short motion trail so fast shots read on screen
      const kb = Math.max(0, k - 0.08), xb = x0 + (x1 - x0) * kb, yb = y0 + (y1 - y0) * kb - Math.sin(kb * Math.PI) * arc * Math.abs(x1 - x0) * 0.35;
      c.globalAlpha = 0.35; line(c, [[xb, yb], [x, y]], r * 1.2, '#fff8e8'); c.globalAlpha = 1;
      c.beginPath(); c.arc(x, y, r, 0, TAU); fi(c, s.proj === 'rock' || s.proj === 'boulder' ? '#a8a4bf' : '#2a2a3a', 2.5);
    }
  }
}
function drawDrop(c, d, t) {
  const fall = 0.6; if (d.t > fall) return;
  const k = 1 - d.t / fall, y = -40 + (GY + 40) * k;
  if (d.fx === 'meteor') { const x = d.x - (1 - k) * 160; c.save(); c.shadowColor = '#ff8a3d'; c.shadowBlur = 20; line(c, [[x - 40, y - 60], [x, y]], 6, 'rgba(255,170,90,0.7)'); c.beginPath(); c.arc(x, y, 12, 0, TAU); fi(c, '#ff6a3d', 3); c.restore(); }
  else if (d.fx === 'arrows') { c.save(); c.translate(d.x - (1 - k) * 60, y); c.rotate(1.25); line(c, [[-16, 0], [10, 0]], 1.5, '#a57a40'); c.beginPath(); c.moveTo(10, -3); c.lineTo(16, 0); c.lineTo(10, 3); fi(c, '#e6edf5', 1); c.restore(); }
  else if (d.fx === 'glitch') { c.save(); c.globalAlpha = 0.9; c.shadowColor = '#2ff0c0'; c.shadowBlur = 18; c.beginPath(); let gx = d.x; c.moveTo(gx, 0); for (let yy = 0; yy < y; yy += 30) { gx = d.x + (Math.random() - 0.5) * 30; c.lineTo(gx, yy); } c.lineTo(d.x, y); c.lineWidth = 4; c.strokeStyle = '#2ff0c0'; c.stroke(); c.restore(); for (let i = 0; i < 3; i++) { c.fillStyle = ['#ff5fa2', '#2ff0c0', '#ffd23f'][i]; c.fillRect(d.x - 20 + Math.random() * 40, y - Math.random() * 80, 10, 6); } }
  else if (d.fx === 'supernova') { c.save(); c.shadowColor = '#fff3a0'; c.shadowBlur = 30; const r = 10 + k * 24; c.beginPath(); c.arc(d.x, y, r, 0, TAU); fi(c, '#ffd23f', 3); c.beginPath(); c.arc(d.x, y, r * 0.5, 0, TAU); c.fillStyle = '#fff'; c.fill(); c.restore(); }
  else if (d.fx === 'artillery' || d.fx === 'bombing' || d.fx === 'airship') { c.beginPath(); c.ellipse(d.x, y, 6, 10, 0, 0, TAU); fi(c, '#2a2a3a', 2); }
  else if (d.fx === 'orbital') { c.save(); c.globalAlpha = 0.85; c.shadowColor = '#c9a8ff'; c.shadowBlur = 30; c.fillStyle = 'rgba(201,168,255,0.8)'; c.fillRect(d.x - 10 * k, 0, 20 * k, GY); c.fillStyle = '#fff'; c.fillRect(d.x - 3 * k, 0, 6 * k, GY); c.restore(); }
}
function drawAirship(c, x, side, t) { c.save(); c.translate(x, 80 + Math.sin(t * 2) * 4); c.scale(side === 0 ? 1 : -1, 1); c.beginPath(); c.ellipse(0, 0, 70, 24, 0, 0, TAU); fi(c, '#c9a050', 3.5); for (const yy of [-12, 0, 12]) { c.beginPath(); c.moveTo(-66, yy); c.lineTo(66, yy); c.lineWidth = 1.5; c.strokeStyle = 'rgba(42,20,80,0.4)'; c.stroke(); } rr(c, -20, 22, 40, 14, 4); fi(c, '#7a5235', 3); c.beginPath(); c.moveTo(-70, 0); c.lineTo(-88, -16); c.lineTo(-88, 16); c.closePath(); fi(c, '#b07a45', 3); c.restore(); }
function drawPlane(c, x, side) { c.save(); c.translate(x, 70); c.scale(side === 0 ? 1 : -1, 1); rr(c, -40, -8, 80, 16, 8); fi(c, '#8a92a6', 3); c.beginPath(); c.moveTo(-6, 0); c.lineTo(-20, 26); c.lineTo(4, 26); c.lineTo(10, 0); fi(c, '#6a7286', 3); c.beginPath(); c.moveTo(-36, -4); c.lineTo(-44, -20); c.lineTo(-30, -6); fi(c, '#6a7286', 2); c.restore(); }

/* ---------------- farms (drawn for side 0; side 1 is mirrored) ---------------- */
// farms stand in the foreground strip below the battle line, a bit larger than life so they read
const FARM_Y = 102, FARM_S = 1.2;
const SOIL = ['#7a5235', '#8a5a2a', '#7a4a2a', '#3a3030', '#5a5a4a', '#12303a', '#2a1a4a', '#1a1036'];
function drawCrop(c, kind, x, y, t, i, col) {
  const sw = Math.sin(t * 2 + i) * 1.5;
  if (kind === 'berry') { c.beginPath(); c.arc(x, y - 6, 7, 0, TAU); fi(c, '#4f9a3a', 2); for (const [bx, by] of [[-3, -8], [3, -5], [0, -2]]) { c.beginPath(); c.arc(x + bx, y + by - 2, 2, 0, TAU); c.fillStyle = col; c.fill(); } }
  else if (kind === 'wheat') for (const d of [-3, 0, 3]) { c.beginPath(); c.moveTo(x + d, y); c.lineTo(x + d + sw, y - 14); ink(c, 1.5); c.beginPath(); c.ellipse(x + d + sw, y - 16, 2.2, 5, sw * 0.08, 0, TAU); fi(c, col, 1.2); }
  else if (kind === 'grape') { c.beginPath(); c.moveTo(x, y); c.lineTo(x, y - 18); ink(c, 2.5); c.beginPath(); c.moveTo(x - 6, y - 16); c.lineTo(x + 6, y - 16); ink(c, 2); for (const [gx, gy] of [[-2, -12], [2, -12], [0, -9], [-1, -6]]) { c.beginPath(); c.arc(x + gx + sw * 0.3, y + gy, 2.3, 0, TAU); fi(c, col, 1); } c.beginPath(); c.ellipse(x + 4, y - 16, 4, 2.5, 0.5, 0, TAU); fi(c, '#6fcf5c', 1); }
  else if (kind === 'coal') { c.beginPath(); c.moveTo(x - 8, y); c.lineTo(x - 4, y - 8); c.lineTo(x + 1, y - 10); c.lineTo(x + 6, y - 6); c.lineTo(x + 8, y); c.closePath(); fi(c, '#2a2a34', 2); c.fillStyle = 'rgba(255,255,255,0.4)'; c.fillRect(x - 2, y - 8, 3, 2); }
  else if (kind === 'oil') { rr(c, x - 5, y - 13, 10, 13, 2); fi(c, '#3a3a4a', 2); c.fillStyle = '#ff8a3d'; c.fillRect(x - 5, y - 9, 10, 2.5); }
  else if (kind === 'chip') { for (let p = -1; p <= 1; p++) { c.fillStyle = '#9fb4cc'; c.fillRect(x - 8, y - 8 + p * 3, 3, 1.5); c.fillRect(x + 5, y - 8 + p * 3, 3, 1.5); } rr(c, -5 + x, y - 13, 10, 10, 2); fi(c, '#1d4a5a', 1.5); c.fillStyle = Math.sin(t * 5 + i) > 0 ? col : '#0a2028'; c.fillRect(x - 2, y - 10, 4, 4); }
  else if (kind === 'cell') { c.save(); c.shadowColor = col; c.shadowBlur = 8; rr(c, x - 3.5, y - 16, 7, 15, 3.5); fi(c, col, 1.5); c.restore(); c.fillStyle = 'rgba(255,255,255,0.6)'; c.fillRect(x - 1.5, y - 14, 1.5, 9); }
  else { const by = y - 10 + Math.sin(t * 2.5 + i) * 2.5; c.save(); c.shadowColor = col; c.shadowBlur = 10; c.beginPath(); for (let k = 0; k < 10; k++) { const a = -Math.PI / 2 + k * TAU / 10, r = k % 2 ? 2.6 : 6; c.lineTo(x + Math.cos(a) * r, by + Math.sin(a) * r); } c.closePath(); fi(c, col, 1.5); c.restore(); }
}
function drawFarmHouse(c, age, t, tm) {
  if (age === 0) { c.beginPath(); c.moveTo(-40, -6); c.lineTo(-26, -40); c.lineTo(-12, -6); c.closePath(); fi(c, '#b07a45', 2.5); line(c, [[-30, -46], [-26, -38]], 1.5, '#7a5235'); line(c, [[-22, -46], [-26, -38]], 1.5, '#7a5235'); c.beginPath(); c.moveTo(-30, -6); c.lineTo(-26, -18); c.lineTo(-22, -6); c.fillStyle = '#2a1a1a'; c.fill(); }
  else if (age === 1) { rr(c, -42, -30, 28, 26, 2); fi(c, '#c0392b', 2.5); c.beginPath(); c.moveTo(-45, -28); c.lineTo(-28, -44); c.lineTo(-11, -28); c.closePath(); fi(c, '#e8b730', 2.5); rr(c, -33, -18, 10, 14, 2); fi(c, '#fff8e8', 2); c.beginPath(); c.moveTo(-33, -18); c.lineTo(-23, -4); c.moveTo(-23, -18); c.lineTo(-33, -4); ink(c, 1.5); }
  else if (age === 2) { rr(c, -40, -30, 24, 26, 3); fi(c, '#e9d8b4', 2.5); c.beginPath(); c.moveTo(-42, -28); c.lineTo(-28, -40); c.lineTo(-14, -28); c.closePath(); fi(c, '#b0604a', 2.5); c.save(); c.translate(-28, -38); c.rotate(t * 1.2); for (let k = 0; k < 4; k++) { c.rotate(TAU / 4); rr(c, -2, 0, 4, 16, 1.5); fi(c, '#fff8e8', 1.5); } c.restore(); c.beginPath(); c.arc(-28, -38, 2.5, 0, TAU); c.fillStyle = INK; c.fill(); }
  else if (age === 3) { c.beginPath(); c.moveTo(-42, -4); c.lineTo(-30, -44); c.lineTo(-18, -4); ink(c, 3); c.beginPath(); c.moveTo(-38, -18); c.lineTo(-22, -18); ink(c, 2.5); c.save(); c.translate(-30, -42); c.rotate(t * 3); c.beginPath(); c.arc(0, 0, 7, 0, TAU); c.lineWidth = 2.5; c.strokeStyle = INK; c.stroke(); for (let k = 0; k < 4; k++) { c.rotate(TAU / 8); c.beginPath(); c.moveTo(-7, 0); c.lineTo(7, 0); c.stroke(); } c.restore(); rr(c, -36, -12, 12, 10, 2); fi(c, '#1a1414', 2); }
  else if (age === 4) { const nod = Math.sin(t * 2.2) * 0.3; rr(c, -40, -8, 30, 6, 2); fi(c, '#5a5a6a', 2); c.beginPath(); c.moveTo(-34, -6); c.lineTo(-28, -30); c.lineTo(-22, -6); ink(c, 2.5); c.save(); c.translate(-28, -30); c.rotate(nod); rr(c, -16, -3, 30, 6, 2); fi(c, '#ffd23f', 2); c.beginPath(); c.arc(-16, 0, 5, -Math.PI / 2, Math.PI / 2, true); fi(c, '#3a3a4a', 2); c.restore(); }
  else if (age === 5) { rr(c, -40, -40, 24, 36, 3); fi(c, '#12303a', 2.5); for (let y = -36; y < -8; y += 7) { rr(c, -37, y, 18, 5, 1); fi(c, '#1d4a5a', 1); c.fillStyle = Math.sin(t * 6 + y) > 0 ? '#2ff0c0' : tm.main; c.fillRect(-34, y + 1.5, 3, 2); } }
  else if (age === 6) { c.save(); c.shadowColor = '#ff5fa2'; c.shadowBlur = 12; c.beginPath(); c.arc(-28, -6, 16, Math.PI, TAU); c.closePath(); c.fillStyle = 'rgba(200,170,255,0.45)'; c.fill(); ink(c, 2.5); c.restore(); c.beginPath(); c.moveTo(-28, -22); c.lineTo(-28, -6); c.moveTo(-42, -12); c.lineTo(-14, -12); c.lineWidth = 1.2; c.strokeStyle = 'rgba(42,20,80,0.5)'; c.stroke(); c.beginPath(); c.arc(-28, -10, 3, 0, TAU); c.fillStyle = '#ff5fa2'; c.fill(); }
  else { const fl = Math.sin(t * 2) * 3; c.save(); c.shadowColor = '#c9a8ff'; c.shadowBlur = 14; c.beginPath(); c.moveTo(-28, -46 + fl); c.lineTo(-20, -24 + fl); c.lineTo(-28, -10 + fl); c.lineTo(-36, -24 + fl); c.closePath(); fi(c, '#7a5ac8', 2.5); c.restore(); c.beginPath(); c.ellipse(-28, -4, 12, 3, 0, 0, TAU); fi(c, '#4a2a7a', 2); }
}
function drawFarm(c, x, side, f, age, t, sel) {
  const A = AGES[age], F = A.farm, a = f.p[0], b = f.p[1], tm = TEAM[side];
  c.save(); c.translate(x, GY + FARM_Y); c.scale(side === 1 ? -FARM_S : FARM_S, FARM_S);
  const pop = f.bt < 0.5 ? 1 + Math.sin(f.bt / 0.5 * Math.PI) * 0.3 * (1 - f.bt / 0.5) : 1; c.scale(pop, pop);
  if (sel) { c.save(); c.shadowColor = '#fff3a0'; c.shadowBlur = 16; c.beginPath(); c.ellipse(0, -16, 54, 34, 0, 0, TAU); c.lineWidth = 3; c.strokeStyle = '#fff3a0'; c.setLineDash([6, 5]); c.lineDashOffset = -t * 20; c.stroke(); c.restore(); }
  c.beginPath(); c.ellipse(0, -1, 48, 6, 0, 0, TAU); c.fillStyle = 'rgba(0,0,0,0.22)'; c.fill();
  // the silo stands at the back
  if (a >= 3) { rr(c, 24, -50, 15, 44, 4); fi(c, a >= 4 ? '#ffd23f' : '#c9c2d8', 2.5); c.beginPath(); c.arc(31.5, -50, 7.5, Math.PI, TAU); fi(c, a >= 4 ? '#ffb300' : '#9fa6b8', 2.5); c.strokeStyle = 'rgba(42,20,80,0.3)'; c.lineWidth = 1.5; for (let y = -40; y < -8; y += 9) { c.beginPath(); c.moveTo(24, y); c.lineTo(39, y); c.stroke(); } }
  // tilled plot
  rr(c, -44, -16, 88, 14, 6); fi(c, SOIL[age], 2.5);
  c.strokeStyle = 'rgba(0,0,0,0.25)'; c.lineWidth = 1.5; for (let k = 0; k < 3; k++) { c.beginPath(); c.moveTo(-38, -12 + k * 4); c.lineTo(38, -12 + k * 4); c.stroke(); }
  drawFarmHouse(c, age, t, tm);
  // crops: more of them with each Harvest tier
  const n = 3 + Math.min(a, 2);
  for (let i = 0; i < n; i++) drawCrop(c, F.crop, -6 + i * (40 / (n - 1)) * (a >= 3 ? 0.72 : 1), -8, t, i, a >= 4 && i % 2 ? '#ffd23f' : F.col);
  if (a >= 4) for (let k = 0; k < 3; k++) { const ph = (t * 0.8 + k / 3) % 1; c.globalAlpha = Math.sin(ph * Math.PI); c.fillStyle = '#fff3a0'; const sx = -20 + k * 22, sy = -24 - ph * 18; c.fillRect(sx - 1, sy - 4, 2, 8); c.fillRect(sx - 4, sy - 1, 8, 2); c.globalAlpha = 1; }
  // Market path: a cart, a stall, a bank sign, a banner
  if (b >= 1) { c.save(); c.translate(48, -4); rr(c, -9, -10, 18, 8, 2); fi(c, '#a57a40', 2); c.beginPath(); c.arc(0, -1, 3.5, 0, TAU); fi(c, '#5a3a2a', 1.5); line(c, [[9, -8], [14, -12]], 1.5, '#7a5235'); c.fillStyle = F.col; c.fillRect(-6, -13, 5, 3); c.fillRect(0, -14, 5, 4); c.restore(); }
  if (b >= 2) { c.save(); c.translate(-28, -40); for (let k = 0; k < 4; k++) { c.beginPath(); c.moveTo(-16 + k * 8, 0); c.lineTo(-8 + k * 8, 0); c.lineTo(-8 + k * 8, 6); c.quadraticCurveTo(-12 + k * 8, 9, -16 + k * 8, 6); c.closePath(); c.fillStyle = k % 2 ? '#fff8e8' : tm.main; c.fill(); } c.beginPath(); c.moveTo(-16, 0); c.lineTo(16, 0); ink(c, 2); c.restore(); }
  if (b >= 3) { line(c, [[44, -8], [44, -36]], 2, '#7a5235'); c.beginPath(); c.arc(44, -40, 7, 0, TAU); fi(c, '#ffd23f', 2); c.save(); c.translate(44, -39.5); if (side === 1) c.scale(-1, 1); c.fillStyle = INK; c.font = '400 10px "Lilita One"'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('$', 0, 0); c.restore(); }
  if (b >= 4) { line(c, [[-28, -46], [-28, -64]], 1.5, INK); c.beginPath(); c.moveTo(-28, -64); c.quadraticCurveTo(-20, -62 + Math.sin(t * 5) * 2, -12, -60); c.lineTo(-28, -55); c.closePath(); fi(c, '#ffd23f', 1.5); }
  // tier pips along the front edge: green for Harvest, gold for Market
  for (let i = 0; i < 4; i++) { c.beginPath(); c.arc(-36 + i * 6, -4, 2, 0, TAU); c.fillStyle = i < a ? '#2ee6a6' : 'rgba(255,255,255,0.25)'; c.fill(); c.beginPath(); c.arc(18 + i * 6, -4, 2, 0, TAU); c.fillStyle = i < b ? '#ffd23f' : 'rgba(255,255,255,0.25)'; c.fill(); }
  c.restore();
}
// the next empty plot on your side, so you can see where a farm would go
function drawFarmPlot(c, x, t, hot) {
  c.save(); c.translate(x, GY + FARM_Y); c.scale(FARM_S, FARM_S); c.globalAlpha = hot ? 0.75 + Math.sin(t * 5) * 0.2 : 0.3;
  rr(c, -40, -16, 80, 14, 6); c.setLineDash([5, 4]); c.lineWidth = 2.5; c.strokeStyle = hot ? '#fff3a0' : INK; c.stroke(); c.setLineDash([]);
  c.fillStyle = hot ? '#fff3a0' : INK; c.font = '400 13px "Lilita One"'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('+ farm', 0, -9);
  c.restore();
}
function drawCrate(c, cr, age, t, life) {
  const k = Math.min(1, cr.t / 0.35), x = cr.fx + (cr.x - cr.fx) * k, y0 = GY + 70, y1 = GY + cr.y, y = y0 + (y1 - y0) * k - Math.sin(k * Math.PI) * 46 + (k >= 1 ? Math.sin(t * 4 + cr.id) * 1.5 : 0);
  const left = life - cr.t; if (left < 3 && Math.sin(cr.t * (left < 1.2 ? 30 : 16)) > 0.3) return;
  const col = cr.golden ? '#ffd23f' : AGES[age].farm.col;
  c.save(); c.translate(x, y); c.rotate(k < 1 ? k * 6 : Math.sin(t * 2 + cr.id) * 0.08);
  c.shadowColor = cr.golden ? '#fff3a0' : 'rgba(255,255,255,0.8)'; c.shadowBlur = cr.golden ? 18 : 8;
  rr(c, -9, -8, 18, 15, 3); fi(c, cr.golden ? '#ffb300' : '#c9925a', 2.5); c.shadowBlur = 0;
  c.fillStyle = col; c.fillRect(-7, -3, 14, 4); c.strokeStyle = 'rgba(42,20,80,0.45)'; c.lineWidth = 1.5; c.beginPath(); c.moveTo(-7, -6); c.lineTo(7, 5); c.stroke();
  c.restore();
}

/* ---------------- effects ---------------- */
const fx = [], ground = [], shake = { v: 0 };
const busy = () => fx.length > 500;
function boom(x, y, r, col) {
  fx.push({ k: 'boom', x, y, r, col: col || '#ffb36b', t: 0, life: 0.45 });
  fx.push({ k: 'ring', x, y, r: r * 1.6, col: 'rgba(255,255,255,0.8)', t: 0, life: 0.35 });
  if (!busy()) for (let i = 0; i < r / 3; i++) { const a = Math.random() * TAU, v = 60 + Math.random() * 200; fx.push({ k: 'bit', x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 140, t: 0, life: 0.8, col: ['#5a4a3a', '#8a86a3', col || '#ffb36b'][i % 3] }); }
  if (r >= 20) { for (let i = 0; i < 3; i++) fx.push({ k: 'smoke', x: x + (Math.random() - 0.5) * r, y: y - Math.random() * 10, vy: -26 - Math.random() * 20, r: r * 0.35, t: 0, life: 1.2 + Math.random() * 0.5 }); ground.push({ x, r: r * 1.1, t: 0, life: 9 }); if (ground.length > 40) ground.shift(); shake.v = Math.min(14, shake.v + r / 8); }
}
function puff(x, y) { for (let i = 0; i < 6; i++) fx.push({ k: 'puff', x: x + (Math.random() - 0.5) * 20, y: y - Math.random() * 30, vy: -30 - Math.random() * 30, r: 6 + Math.random() * 8, t: 0, life: 0.7 }); }
function text(x, y, s, col, size) { fx.push({ k: 'text', x, y, s, col, size: size || 18, t: 0, life: 1, vy: -50 }); }
function corpse(u) { fx.push({ k: 'corpse', u: { id: u.id, side: u.side, x: u.x, uid: u.uid, hp: 1, max: 1, walk: 0, atk: 0, hitT: 0 }, t: 0, life: 1.5 }); }
function spark(x, y, col) { if (busy()) return; fx.push({ k: 'spark', x, y, col: col || '#fff3a0', a: Math.random() * TAU, t: 0, life: 0.22 }); }
function ring(x, y, r, col, life) { fx.push({ k: 'ring', x, y, r, col, t: 0, life: life || 0.6 }); }
function dust(x, dir) { if (busy()) return; fx.push({ k: 'dust', x, y: GY - 3, vx: -dir * (20 + Math.random() * 30), vy: -12 - Math.random() * 12, r: 4 + Math.random() * 4, t: 0, life: 0.55 }); }
function coin(x, y, tx, ty, col, delay) { fx.push({ k: 'coin', x, y, tx, ty, col: col || '#ffd23f', t: -(delay || 0), life: 0.75 }); }
function stars(x, y, col) { for (let i = 0; i < 10; i++) { const a = i * TAU / 10; fx.push({ k: 'bit', x, y, vx: Math.cos(a) * 160, vy: Math.sin(a) * 160 - 80, t: 0, life: 0.7, col: col || '#ffd23f' }); } }
function updateFx(dt) {
  shake.v = Math.max(0, shake.v - dt * 30);
  for (let i = ground.length - 1; i >= 0; i--) { ground[i].t += dt; if (ground[i].t > ground[i].life) ground.splice(i, 1); }
  for (let i = fx.length - 1; i >= 0; i--) {
    const f = fx[i]; f.t += dt; if (f.t > f.life) { fx.splice(i, 1); continue; }
    if (f.k === 'bit') { f.vy += 600 * dt; f.x += f.vx * dt; f.y = Math.min(GY, f.y + f.vy * dt); }
    else if (f.k === 'puff' || f.k === 'text' || f.k === 'smoke') { f.y += f.vy * dt; if (f.k === 'smoke') f.x += 10 * dt; }
    else if (f.k === 'dust') { f.x += f.vx * dt; f.y += f.vy * dt; }
  }
}
// scorch marks sit on the ground, under everything else
function drawGroundFx(c) { for (const g of ground) { const a = 1 - g.t / g.life; c.globalAlpha = 0.35 * Math.min(1, a * 2); c.beginPath(); c.ellipse(g.x, GY + 3, g.r, g.r * 0.18, 0, 0, TAU); c.fillStyle = '#1a1020'; c.fill(); } c.globalAlpha = 1; }
function drawFx(c) {
  for (const f of fx) {
    if (f.t < 0) continue;
    const k = f.t / f.life; c.globalAlpha = 1 - k;
    if (f.k === 'boom') { c.beginPath(); c.arc(f.x, f.y, f.r * (0.4 + k), 0, TAU); c.fillStyle = f.col; c.fill(); c.beginPath(); c.arc(f.x, f.y, f.r * (0.2 + k * 0.6), 0, TAU); c.fillStyle = '#fff3a0'; c.fill(); }
    else if (f.k === 'bit') { c.fillStyle = f.col; c.fillRect(f.x - 2.5, f.y - 2.5, 5, 5); }
    else if (f.k === 'puff') { c.beginPath(); c.arc(f.x, f.y, f.r * (1 + k), 0, TAU); c.fillStyle = 'rgba(240,235,250,0.8)'; c.fill(); }
    else if (f.k === 'smoke') { c.globalAlpha = 0.5 * (1 - k); c.beginPath(); c.arc(f.x, f.y, f.r * (1 + k * 1.5), 0, TAU); c.fillStyle = '#5a4a5a'; c.fill(); }
    else if (f.k === 'dust') { c.globalAlpha = 0.5 * (1 - k); c.beginPath(); c.arc(f.x, f.y, f.r * (1 + k), 0, TAU); c.fillStyle = '#d8c8a8'; c.fill(); }
    else if (f.k === 'ring') { c.beginPath(); c.arc(f.x, f.y, f.r * (0.3 + k * 0.9), 0, TAU); c.lineWidth = 5 * (1 - k) + 1; c.strokeStyle = f.col; c.stroke(); }
    else if (f.k === 'spark') { c.save(); c.translate(f.x, f.y); c.rotate(f.a); c.strokeStyle = f.col; c.lineWidth = 2.5; const r0 = 3 + k * 8, r1 = 6 + k * 14; for (let i = 0; i < 4; i++) { c.rotate(TAU / 4); c.beginPath(); c.moveTo(r0, 0); c.lineTo(r1, 0); c.stroke(); } c.restore(); }
    else if (f.k === 'corpse') { const fall = 1 - Math.pow(1 - Math.min(1, k * 3.2), 3); c.globalAlpha = k < 0.55 ? 1 : 1 - (k - 0.55) / 0.45; drawUnit(c, f.u, 0, { fall }); }
    else if (f.k === 'coin') { const e = k * k * (3 - 2 * k), x = f.x + (f.tx - f.x) * e, y = f.y + (f.ty - f.y) * e - Math.sin(k * Math.PI) * 80; c.globalAlpha = 1; c.beginPath(); c.ellipse(x, y, 7 * Math.abs(Math.cos(f.t * 12)) + 1.5, 7, 0, 0, TAU); fi(c, f.col, 2); }
    else if (f.k === 'text') { c.font = `400 ${f.size}px "Lilita One", sans-serif`; c.textAlign = 'center'; c.textBaseline = 'alphabetic'; c.lineWidth = 4; c.strokeStyle = INK; c.strokeText(f.s, f.x, f.y); c.fillStyle = f.col; c.fillText(f.s, f.x, f.y); }
    c.globalAlpha = 1;
  }
}
// a soft vignette, darker at night, so the middle of the field reads first
// painted once at quarter size and stretched: a big gradient every frame is surprisingly expensive
const vignette = {};
function drawLighting(c, age) {
  const night = !!AGES[age].night;
  if (!vignette[night]) {
    const v = document.createElement('canvas'); v.width = (FIELD + 400) / 4; v.height = 225; const g = v.getContext('2d'), gr = g.createRadialGradient(210, 125, 65, 210, 125, 205);
    gr.addColorStop(0, 'rgba(10,4,30,0)'); gr.addColorStop(1, night ? 'rgba(10,4,30,0.5)' : 'rgba(60,30,40,0.2)'); g.fillStyle = gr; g.fillRect(0, 0, v.width, v.height); vignette[night] = v;
  }
  c.drawImage(vignette[night], -200, -200, FIELD + 400, 900);
}
window.EWDraw = { GY, FARM_Y, FARM_S, TEAM, INK, rr, shade, drawSky, drawWeather, drawLighting, drawBase, drawTurret, drawUnit, drawShot, drawDrop, drawPlane, drawAirship, drawFarm, drawFarmPlot, drawCrate,
  fx, shake, boom, puff, text, corpse, spark, ring, dust, coin, stars, updateFx, drawFx, drawGroundFx };
})();
