/* skull.bot: a small robot in a huge demon-skull mask takes the stairs through Synergy Corp.
   Floor 1: chainsaw everything. Floor 2: duck-and-shoot past security and fire the CEO. */
(function () {
"use strict";
const $ = s => document.querySelector(s), $$ = s => Array.from(document.querySelectorAll(s));
const AU = SBAudio, SFX = AU.SFX, TAU = Math.PI * 2, INK = '#2a1450';
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), rnd = (a, b) => a + Math.random() * (b - a), pick = a => a[(Math.random() * a.length) | 0];
const fmt = n => Math.round(n).toLocaleString('en-US');

/* ---------------- save: one key, like every game on arrayl.ist ---------------- */
const SAVE_KEY = 'arrayl.ist:skullbot:save:v1';
let SAVE = { wins: 0, best: null, sound: true, music: true };
try { const o = JSON.parse(localStorage.getItem(SAVE_KEY) || 'null'); if (o && typeof o === 'object') SAVE = Object.assign(SAVE, o); } catch (e) { /* fresh */ }
const store = () => { try { localStorage.setItem(SAVE_KEY, JSON.stringify(SAVE)); } catch (e) { /* blocked */ } };

/* ---------------- canvas: the world is 540 units tall, the floor is at y = 470 ---------------- */
const cv = $('#game'), cx = cv.getContext('2d');
const VH = 540, GY = 470;
let W = 960, H = 540, DPR = 1, S = 1, OY = 0, viewW = 960, camX = 0, shake = 0;
function resize() {
  DPR = Math.min(window.devicePixelRatio || 1, 2); W = innerWidth; H = innerHeight; cv.width = Math.round(W * DPR); cv.height = Math.round(H * DPR);
  S = Math.min(H / VH, W / 960);       // always show a whole floor-2 room (960 wide); letterbox the rest
  OY = Math.max(0, (H - VH * S) / 2); viewW = W / S;
}
addEventListener('resize', resize); resize();

/* ---------------- input: keyboard + touch buttons ---------------- */
const keys = { l: false, r: false, down: false, act: false };
const KEYMAP = { ArrowLeft: 'l', a: 'l', A: 'l', ArrowRight: 'r', d: 'r', D: 'r', ArrowDown: 'down', s: 'down', S: 'down', ' ': 'act' };
addEventListener('keydown', e => {
  if (e.key === 'Escape' || e.key === 'p' || e.key === 'P') { if (G.mode === 'stage1' || G.mode === 'stage2') togglePause(); return; }
  const k = KEYMAP[e.key]; if (!k) { if (e.key === 'Enter' && G.onEnter) { e.preventDefault(); G.onEnter(); } return; }
  e.preventDefault(); AU.init(); keys[k] = true;
  if (k === 'act' && !e.repeat && G.onEnter && G.mode !== 'stage1' && G.mode !== 'stage2') G.onEnter();
});
addEventListener('keyup', e => { const k = KEYMAP[e.key]; if (k) keys[k] = false; });
addEventListener('blur', () => { for (const k in keys) keys[k] = false; if (G.mode === 'stage1' || G.mode === 'stage2') pause(true); });
for (const b of $$('#touch [data-k]')) {
  const k = b.dataset.k, on = e => { e.preventDefault(); AU.init(); keys[k] = true; b.classList.add('on'); }, off = e => { e.preventDefault(); keys[k] = false; b.classList.remove('on'); };
  b.addEventListener('pointerdown', on); b.addEventListener('pointerup', off); b.addEventListener('pointercancel', off); b.addEventListener('pointerleave', off);
}
addEventListener('touchstart', () => document.body.classList.add('touch'), { once: true, passive: true });

/* =====================================================================
   PARTICLES + DECALS
   ===================================================================== */
const parts = [], decals = [];
const P_ = p => { if (parts.length < 700) parts.push(p); };
function debris(x, y, n, cols, spd, size) { for (let i = 0; i < n; i++) { const a = rnd(-Math.PI, 0), v = rnd(0.3, 1) * (spd || 380); P_({ k: 'bit', x: x + rnd(-14, 14), y: y + rnd(-14, 14), vx: Math.cos(a) * v, vy: Math.sin(a) * v - 120, a: rnd(0, 6), va: rnd(-12, 12), w: rnd(4, 10) * (size || 1), h: rnd(3, 7) * (size || 1), c: pick(cols), life: rnd(1.6, 3), t: 0 }); } }
function oil(x, y, n) { for (let i = 0; i < n; i++) { const a = rnd(-Math.PI * 0.95, -0.05), v = rnd(120, 520); P_({ k: 'oil', x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, r: rnd(2.5, 6), life: 3, t: 0 }); } }
function sparks(x, y, n, col) { for (let i = 0; i < n; i++) { const a = rnd(0, TAU), v = rnd(150, 520); P_({ k: 'spark', x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 80, life: rnd(0.25, 0.6), t: 0, c: col || '#ffd23f' }); } }
function smoke(x, y, n, col) { for (let i = 0; i < n; i++) P_({ k: 'smoke', x: x + rnd(-20, 20), y: y + rnd(-10, 10), vx: rnd(-30, 30), vy: rnd(-70, -30), r: rnd(10, 22), life: rnd(0.7, 1.3), t: 0, c: col || 'rgba(70,60,90,0.6)' }); }
function water(x, y, n) { for (let i = 0; i < n; i++) { const a = rnd(-Math.PI, 0), v = rnd(100, 380); P_({ k: 'oil', water: true, x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, r: rnd(2, 5), life: 2, t: 0 }); } }
function paper(x, y, n) { for (let i = 0; i < n; i++) P_({ k: 'paper', x: x + rnd(-20, 20), y: y + rnd(-30, 0), vx: rnd(-90, 90), vy: rnd(-260, -80), a: rnd(0, 6), life: rnd(2.5, 4), t: 0, ph: rnd(0, 6) }); }
function bills(x, y, n) { for (let i = 0; i < n; i++) P_({ k: 'paper', bill: true, x: x + rnd(-60, 60), y: y + rnd(-60, 20), vx: rnd(-220, 220), vy: rnd(-520, -150), a: rnd(0, 6), life: rnd(3, 5), t: 0, ph: rnd(0, 6) }); }
function popText(x, y, s, col, size) { P_({ k: 'text', x, y, vy: -60, s, c: col || '#fff', size: size || 24, life: 1.1, t: 0 }); }
function flyHead(x, y, dir, kind) { P_({ k: 'head', x, y, vx: dir * rnd(120, 300), vy: rnd(-520, -380), a: 0, va: dir * rnd(6, 12), life: 4, t: 0, kind, bounces: 0 }); }
function splat(x, y, wall) { if (decals.length > 260) decals.shift(); decals.push({ x, y, r: rnd(6, 16), rx: rnd(1, 2.4), wall, a: rnd(0, 6) }); }
function updateParts(dt) {
  for (let i = parts.length - 1; i >= 0; i--) {
    const p = parts[i]; p.t += dt; if (p.t >= p.life) { parts.splice(i, 1); continue; }
    if (p.k === 'bit' || p.k === 'head') {
      p.vy += 1300 * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.a += p.va * dt;
      if (p.y > GY - 2) { p.y = GY - 2; p.vy *= -0.35; p.vx *= 0.6; p.va *= 0.5; if (p.k === 'head' && p.bounces++ < 2) SFX.ping(); }
    } else if (p.k === 'oil') {
      p.vy += 1300 * dt; p.x += p.vx * dt; p.y += p.vy * dt;
      if (p.y > GY - 1) { if (!p.water) splat(p.x, GY + rnd(0, 40), false); parts.splice(i, 1); }
      else if (!p.water && p.y < GY - 150 && Math.random() < 0.005) { splat(p.x, p.y, true); parts.splice(i, 1); }
    } else if (p.k === 'spark') { p.vy += 900 * dt; p.x += p.vx * dt; p.y += p.vy * dt; }
    else if (p.k === 'smoke') { p.x += p.vx * dt; p.y += p.vy * dt; }
    else if (p.k === 'paper') { p.vy = Math.min(p.vy + 500 * dt, 70); p.x += (p.vx + Math.sin(p.t * 4 + p.ph) * 60) * dt; p.vx *= 0.98; p.y += p.vy * dt; p.a += dt * 2; if (p.y > GY - 2) { p.y = GY - 2; p.vy = 0; p.vx = 0; } }
    else if (p.k === 'text') { p.y += p.vy * dt; p.vy *= 0.95; }
  }
}
function drawParts(c) {
  for (const p of parts) {
    const k = p.t / p.life, fade = k > 0.75 ? 1 - (k - 0.75) / 0.25 : 1;
    c.globalAlpha = fade;
    if (p.k === 'bit') { c.save(); c.translate(p.x, p.y); c.rotate(p.a); c.fillStyle = p.c; c.fillRect(-p.w / 2, -p.h / 2, p.w, p.h); c.lineWidth = 1.5; c.strokeStyle = INK; c.strokeRect(-p.w / 2, -p.h / 2, p.w, p.h); c.restore(); }
    else if (p.k === 'oil') { c.fillStyle = p.water ? 'rgba(140,210,255,0.85)' : '#1c1226'; c.beginPath(); c.arc(p.x, p.y, p.r, 0, TAU); c.fill(); }
    else if (p.k === 'spark') { c.fillStyle = p.c; c.fillRect(p.x - 2, p.y - 2, 4, 4); }
    else if (p.k === 'smoke') { c.globalAlpha = fade * (1 - k) * 0.8; c.fillStyle = p.c; c.beginPath(); c.arc(p.x, p.y, p.r * (1 + k), 0, TAU); c.fill(); }
    else if (p.k === 'paper') { c.save(); c.translate(p.x, p.y); c.rotate(Math.sin(p.a) * 0.8); c.fillStyle = p.bill ? '#7bd96b' : '#fff'; c.fillRect(-9, -6, 18, 12); c.lineWidth = 1.5; c.strokeStyle = p.bill ? '#2f7a2a' : '#9a9ab0'; c.strokeRect(-9, -6, 18, 12); if (p.bill) { c.fillStyle = '#2f7a2a'; c.font = '700 9px Fredoka'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('$', 0, 0); } c.restore(); }
    else if (p.k === 'head') { c.save(); c.translate(p.x, p.y - 16); c.rotate(p.a); drawMonitorHead(c, p.kind, 'dead', 0); c.restore(); }
    else if (p.k === 'text') { c.font = `400 ${p.size}px "Lilita One", sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineJoin = 'round'; c.lineWidth = Math.max(4, p.size * 0.24); c.strokeStyle = INK; c.strokeText(p.s, p.x, p.y); c.fillStyle = p.c; c.fillText(p.s, p.x, p.y); }
    c.globalAlpha = 1;
  }
}
function drawDecals(c, wall) { c.fillStyle = 'rgba(28,18,38,0.85)'; for (const d of decals) if (d.wall === wall) { c.beginPath(); c.ellipse(d.x, d.y, d.r * (wall ? 0.6 : d.rx), d.r * (wall ? 0.6 : 0.45), 0, 0, TAU); c.fill(); if (wall) c.fillRect(d.x - 1, d.y, 2, d.r * 1.2); } }

/* =====================================================================
   DRAWING: the characters
   ===================================================================== */
function rr(c, x, y, w, h, r) { r = Math.min(r, w / 2, h / 2); c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath(); }
function ink(c, w) { c.lineWidth = w; c.strokeStyle = INK; c.lineJoin = 'round'; c.lineCap = 'round'; c.stroke(); }
function fillInk(c, col, w) { c.fillStyle = col; c.fill(); ink(c, w); }
function limb(c, x0, y0, x1, y1, w, col) { c.beginPath(); c.moveTo(x0, y0); c.lineTo(x1, y1); c.lineCap = 'round'; c.lineWidth = w + 4; c.strokeStyle = INK; c.stroke(); c.lineWidth = w; c.strokeStyle = col; c.stroke(); }

// the hero: a small black bot in a huge demon skull. pose: { walk, duck, weapon: 'saw' | 'gun', rev, fire, hurt, win }
function drawSkullbot(c, x, face, pose, t) {
  c.save(); c.translate(x, GY); c.scale(face, 1);
  c.globalAlpha = 0.3; c.fillStyle = '#000'; c.beginPath(); c.ellipse(0, 2, 34, 6, 0, 0, TAU); c.fill(); c.globalAlpha = pose.hurt ? 0.55 + 0.45 * Math.sin(t * 50) : 1;
  const duck = pose.duck ? 1 : 0, sw = pose.walk ? Math.sin(t * 16) : 0, bob = pose.walk ? -Math.abs(Math.sin(t * 16)) * 3 : Math.sin(t * 3) * 1.2, vib = pose.rev ? rnd(-1.2, 1.2) : 0;
  const hip = -38 + duck * 16 + bob;
  // legs
  for (const [s, ph] of [[-7, 1], [7, -1]]) {
    if (duck) { limb(c, s, hip, s + 12, -10, 7, '#141018'); limb(c, s + 12, -10, s + 4, 0, 7, '#141018'); }
    else { limb(c, s, hip, s + sw * ph * 10, -2, 7, '#141018'); }
    rr(c, s + (duck ? 0 : sw * ph * 10) - 6, -6, 16, 7, 3); fillInk(c, '#141018', 2);
  }
  c.translate(vib, hip);
  // body
  rr(c, -17, -40, 34, 44, 12); fillInk(c, '#1a1420', 3);
  c.fillStyle = '#e04848'; c.globalAlpha *= 0.9; c.beginPath(); c.arc(0, -20, 4, 0, TAU); c.fill(); c.globalAlpha = pose.hurt ? 0.6 : 1;   // a little red core light
  // back arm
  limb(c, -10, -32, -16 + (pose.win ? -6 : 0), pose.win ? -60 : -10, 6, '#141018');
  // the weapon arm
  if (pose.weapon === 'saw') {
    const up = pose.win ? -1.0 : pose.rev ? 0.05 + Math.sin(t * 20) * 0.05 : 0.35;
    c.save(); c.translate(8, -26); c.rotate(up);
    limb(c, 0, 0, 22, 4, 6, '#141018');
    // chainsaw: motor + bar with a running chain
    rr(c, 14, -12, 34, 24, 6); fillInk(c, '#ff8a3d', 2.5); rr(c, 18, -20, 18, 10, 4); fillInk(c, '#3a3040', 2);
    rr(c, 46, -6, 70, 13, 6); fillInk(c, '#b9bec8', 2.5);
    c.save(); rr(c, 46, -6, 70, 13, 6); c.clip(); c.fillStyle = '#4a4a5a'; const off = pose.rev ? (t * 300) % 10 : 0; for (let xx = 44 - off; xx < 120; xx += 10) { c.fillRect(xx, -8, 5, 3); c.fillRect(xx + 5, 6, 5, 3); } c.restore();
    if (pose.rev && Math.random() < 0.4) { c.fillStyle = 'rgba(80,70,90,0.45)'; c.beginPath(); c.arc(16, -16, rnd(4, 8), 0, TAU); c.fill(); }
    c.restore();
  } else {
    const aim = pose.duck ? 0.9 : 0;
    c.save(); c.translate(8, -28); c.rotate(aim - (pose.fire > 0 ? pose.fire * 1.2 : 0));
    limb(c, 0, 0, 24, 0, 6, '#141018');
    rr(c, 20, -8, 30, 11, 3); fillInk(c, '#4a4a5a', 2.5); rr(c, 22, -2, 9, 14, 3); fillInk(c, '#2a2a3a', 2.5);
    if (pose.fire > 0.6) { c.fillStyle = '#ffd23f'; c.beginPath(); c.moveTo(52, -3); c.lineTo(72, -10); c.lineTo(66, -2); c.lineTo(76, 4); c.lineTo(52, 2); c.closePath(); c.fill(); }
    c.restore();
  }
  // the mask: way too big for this little body
  c.save(); c.translate(4, -62);
  for (const s of [-1, 1]) { c.beginPath(); c.moveTo(s * 18, -26); c.bezierCurveTo(s * 34, -44, s * 38, -64, s * 22, -78); c.bezierCurveTo(s * 30, -60, s * 26, -46, s * 8, -34); c.closePath(); fillInk(c, '#7a2030', 3); }
  c.beginPath(); c.moveTo(-30, -12); c.bezierCurveTo(-34, -52, 34, -52, 30, -12); c.lineTo(24, 10); c.lineTo(-24, 10); c.closePath(); fillInk(c, '#f4ecd8', 3.5);
  rr(c, -20, 4, 40, 16, 5); fillInk(c, '#e8dcc0', 3); c.strokeStyle = INK; c.lineWidth = 2; for (let i = -14; i <= 14; i += 7) { c.beginPath(); c.moveTo(i, 5); c.lineTo(i, 19); c.stroke(); }
  for (const s of [-1, 1]) { c.beginPath(); c.moveTo(s * 4, -18); c.lineTo(s * 22, -24); c.lineTo(s * 20, -6); c.lineTo(s * 6, -6); c.closePath(); c.fillStyle = '#0d0810'; c.fill();
    c.shadowColor = '#ff3030'; c.shadowBlur = 12; c.fillStyle = '#ff4040'; c.beginPath(); c.arc(s * 13, -13, 3.2 + (pose.rev ? 1 : 0), 0, TAU); c.fill(); c.shadowBlur = 0; }
  c.beginPath(); c.moveTo(0, -4); c.lineTo(-4, 3); c.lineTo(4, 3); c.closePath(); c.fillStyle = '#0d0810'; c.fill();
  c.beginPath(); c.moveTo(-10, -36); c.lineTo(-4, -28); c.lineTo(-8, -22); ink(c, 2);
  c.restore();
  c.restore();
}
// office bots wear old CRT monitors as heads
function drawMonitorHead(c, kind, mood, t) {
  const col = kind === 'boss' ? '#ffd23f' : kind === 'guard' ? '#2a2a3a' : '#e9e1cf';
  rr(c, -20, -18, 40, 34, 6); fillInk(c, col, 3);
  rr(c, -15, -13, 30, 22, 4); c.fillStyle = kind === 'guard' ? '#141018' : mood === 'dead' ? '#3a3a4a' : mood === 'panic' ? '#ff5f6f' : '#7fd6ff'; c.fill(); c.lineWidth = 2; c.strokeStyle = INK; c.stroke();
  c.fillStyle = INK; c.strokeStyle = INK; c.lineWidth = 2;
  if (kind === 'guard') { c.fillStyle = '#ff3030'; c.fillRect(-12, -6, 24, 4); }
  else if (kind === 'boss') { c.font = '700 13px "JetBrains Mono",monospace'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('$ $', 0, -4); c.beginPath(); c.moveTo(-6, 4); c.lineTo(6, 4); c.stroke(); }
  else if (mood === 'dead') { for (const s of [-6, 6]) { c.beginPath(); c.moveTo(s - 3, -7); c.lineTo(s + 3, -1); c.moveTo(s + 3, -7); c.lineTo(s - 3, -1); c.stroke(); } }
  else if (mood === 'panic') { for (const s of [-6, 6]) { c.beginPath(); c.arc(s, -4, 3.5, 0, TAU); c.stroke(); } c.beginPath(); c.ellipse(0, 4, 3, 3.5, 0, 0, TAU); c.fill(); }
  else { for (const s of [-6, 6]) c.fillRect(s - 2, -6, 4, 4); c.beginPath(); c.arc(0, 0, 5, 0.2, Math.PI - 0.2); c.stroke(); }
  rr(c, -8, 16, 16, 6, 2); fillInk(c, shadeOf(col), 2);
}
const shadeOf = col => col === '#ffd23f' ? '#c99a1a' : col === '#2a2a3a' ? '#141018' : '#b9b09a';
function drawWorker(c, w, t) {
  const panic = w.state === 'panic' || w.state === 'cower', run = w.state === 'panic' && w.moving, face = w.face;
  c.save(); c.translate(w.x, GY); c.scale(face, 1);
  c.globalAlpha = 0.3; c.fillStyle = '#000'; c.beginPath(); c.ellipse(0, 2, 24, 5, 0, 0, TAU); c.fill(); c.globalAlpha = 1;
  const sw = run ? Math.sin(t * 18 + w.ph) : 0, cower = w.state === 'cower' ? 1 : 0, shiver = cower ? rnd(-1.5, 1.5) : 0;
  for (const ph of [1, -1]) limb(c, ph * 6, -34 + cower * 10, ph * 6 + sw * ph * 9, -2, 6, '#6a6a7a');
  c.translate(shiver, cower * 10);
  rr(c, -16, -72, 32, 40, 8); fillInk(c, w.shirt, 3);
  c.beginPath(); c.moveTo(0, -70); c.lineTo(-4, -60); c.lineTo(0, -42); c.lineTo(4, -60); c.closePath(); fillInk(c, w.tie, 2);
  if (panic) { const up = run ? Math.sin(t * 18 + w.ph) * 0.4 : 0.3; for (const s of [-1, 1]) limb(c, s * 13, -66, s * 22, -96 + up * 10 * s, 5, w.shirt); }
  else { limb(c, 12, -64, 26, -52 + Math.sin(t * 14 + w.ph) * 2, 5, w.shirt); limb(c, -12, -64, -4, -50, 5, w.shirt); }
  c.save(); c.translate(0, -94); if (cower) c.rotate(-0.2); drawMonitorHead(c, 'worker', panic ? 'panic' : 'calm', t); c.restore();
  c.restore();
  if (w.say && w.sayT > 0) bubble(c, w.x, GY - 128, w.say);
}
function drawGuard(c, g, t) {
  c.save(); c.translate(g.x, GY); c.scale(-1, 1);
  c.globalAlpha = 0.3; c.fillStyle = '#000'; c.beginPath(); c.ellipse(0, 2, 26, 5, 0, 0, TAU); c.fill(); c.globalAlpha = g.hurt > 0 ? 0.5 : 1;
  const duck = g.ducked ? 34 : 0;
  for (const ph of [1, -1]) limb(c, ph * 7, -36 + duck * 0.5, ph * 7 + (duck ? 10 : 0), -2, 7, '#1d2a4a');
  c.translate(0, duck);
  rr(c, -18, -76, 36, 44, 8); fillInk(c, '#2a3d6a', 3); c.fillStyle = '#ffd23f'; c.fillRect(-12, -66, 8, 6);
  const aiming = g.state === 'aim' || g.state === 'fire';
  if (aiming) { limb(c, 10, -66, 40, -66, 6, '#2a3d6a'); rr(c, 36, -73, 24, 10, 3); fillInk(c, '#2a2a3a', 2.5); if (g.flash > 0) { c.fillStyle = '#ffd23f'; c.beginPath(); c.moveTo(60, -71); c.lineTo(80, -78); c.lineTo(74, -68); c.lineTo(82, -62); c.lineTo(60, -66); c.fill(); } }
  else limb(c, 12, -66, 18, -40, 6, '#2a3d6a');
  c.save(); c.translate(0, -98); drawMonitorHead(c, 'guard', 'calm', t); rr(c, -22, -26, 44, 10, 4); fillInk(c, '#1d2a4a', 2.5); c.restore();
  c.restore();
}
function drawBoss(c, b, t) {
  c.save(); c.translate(b.x, GY); c.scale(-1.35, 1.35);
  c.globalAlpha = 0.3; c.fillStyle = '#000'; c.beginPath(); c.ellipse(0, 2, 28, 5, 0, 0, TAU); c.fill(); c.globalAlpha = b.hurt > 0 ? 0.5 + 0.5 * Math.sin(t * 60) : 1;
  const duck = b.ducked ? 40 : 0;
  for (const ph of [1, -1]) limb(c, ph * 8, -38 + duck * 0.5, ph * 8 + (duck ? 10 : 0), -2, 8, '#141018');
  c.translate(0, duck);
  rr(c, -21, -80, 42, 48, 9); fillInk(c, '#1a1420', 3);
  c.beginPath(); c.moveTo(-8, -80); c.lineTo(0, -60); c.lineTo(8, -80); c.closePath(); c.fillStyle = '#fff'; c.fill();
  c.beginPath(); c.moveTo(0, -76); c.lineTo(-3, -66); c.lineTo(0, -46); c.lineTo(3, -66); c.closePath(); fillInk(c, '#e04848', 1.5);
  const aiming = b.state === 'burst' || b.state === 'spray';
  if (aiming) { limb(c, 12, -70, 42, -70, 7, '#1a1420'); rr(c, 38, -77, 28, 11, 3); fillInk(c, '#ffd23f', 2.5); if (b.flash > 0) { c.fillStyle = '#ffd23f'; c.beginPath(); c.moveTo(66, -74); c.lineTo(88, -82); c.lineTo(80, -71); c.lineTo(90, -64); c.lineTo(66, -68); c.fill(); } }
  else if (b.state === 'lob') limb(c, 12, -70, 20, -108, 7, '#1a1420');
  else { limb(c, 14, -70, 20, -42, 7, '#1a1420'); rr(c, 10, -46, 28, 20, 4); fillInk(c, '#7a4a2a', 2.5); }      // briefcase
  c.save(); c.translate(0, -102); drawMonitorHead(c, 'boss', 'calm', t);
  rr(c, -16, -50, 32, 32, 3); fillInk(c, '#141018', 2.5); rr(c, -26, -22, 52, 7, 3); fillInk(c, '#141018', 2.5); c.fillStyle = '#e04848'; c.fillRect(-16, -27, 32, 5);   // top hat
  c.restore();
  c.restore();
  if (b.say && b.sayT > 0) bubble(c, b.x, GY - 190, b.say);
}
function bubble(c, x, y, s) {
  c.font = '600 16px Fredoka, sans-serif'; const w = c.measureText(s).width + 22;
  rr(c, x - w / 2, y - 30, w, 30, 12); c.fillStyle = '#fff8e8'; c.fill(); ink(c, 3);
  c.beginPath(); c.moveTo(x - 6, y - 1); c.lineTo(x, y + 10); c.lineTo(x + 6, y - 1); c.fillStyle = '#fff8e8'; c.fill(); c.beginPath(); c.moveTo(x - 6, y); c.lineTo(x, y + 10); c.lineTo(x + 6, y); ink(c, 3);
  c.fillStyle = INK; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(s, x, y - 14);
}

/* ---------------- furniture ---------------- */
const PROPS = {
  desk:    { w: 130, h: 50, hp: 3, value: 800,  cols: ['#c99a5a', '#a57a40', '#e0b878'], kind: 'wood' },
  pc:      { w: 46,  h: 42, hp: 1, value: 1500, cols: ['#e9e1cf', '#7fd6ff', '#3a3a4a'], kind: 'screen' },
  chair:   { w: 40,  h: 62, hp: 1, value: 150,  cols: ['#3a3a4a', '#6a6a7a', '#ff5fa2'], kind: 'metal' },
  cooler:  { w: 40,  h: 112, hp: 2, value: 300, cols: ['#bfe8ff', '#ffffff', '#3ec1ff'], kind: 'water' },
  plant:   { w: 44,  h: 84, hp: 1, value: 90,   cols: ['#6fcf5c', '#3f9a4a', '#c8693f', '#7a4a2a'], kind: 'plant' },
  cabinet: { w: 52,  h: 98, hp: 3, value: 400,  cols: ['#9fa6b8', '#7a8296', '#ffffff'], kind: 'metal' },
  printer: { w: 74,  h: 62, hp: 2, value: 900,  cols: ['#e9e1cf', '#3a3a4a', '#ffffff'], kind: 'paper' },
  portrait:{ w: 78,  h: 92, hp: 1, value: 1,    cols: ['#c99a1a', '#7bd96b', '#fff8e8'], kind: 'glass', wall: 136 },
};
function drawProp(c, p, t) {
  const d = PROPS[p.type], sx = p.shake > 0 ? rnd(-3, 3) : 0, base = GY - (p.on || 0) - (d.wall || 0);
  c.save(); c.translate(p.x + sx, base);
  if (p.broken) { drawBroken(c, p); c.restore(); return; }
  switch (p.type) {
    case 'desk': rr(c, -65, -50, 130, 12, 3); fillInk(c, '#c99a5a', 3); for (const s of [-1, 1]) { rr(c, s * 52 - 6, -40, 12, 40, 2); fillInk(c, '#a57a40', 2.5); } rr(c, 18, -38, 40, 28, 3); fillInk(c, '#b8894c', 2.5); c.fillStyle = INK; c.fillRect(34, -26, 8, 3); break;
    case 'pc': rr(c, -23, -42, 46, 36, 5); fillInk(c, '#e9e1cf', 3); rr(c, -18, -37, 36, 26, 3); c.fillStyle = '#1d1245'; c.fill(); c.fillStyle = '#7fd6ff'; for (let i = 0; i < 4; i++) c.fillRect(-14, -33 + i * 6, 6 + ((i * 7 + Math.floor(t * 3 + p.x)) % 22), 3); rr(c, -6, -6, 12, 6, 2); fillInk(c, '#b9b09a', 2); rr(c, -22, -2, 30, 4, 1); fillInk(c, '#cfc4ad', 1.5); break;
    case 'chair': rr(c, -16, -62, 32, 34, 8); fillInk(c, '#3a3a4a', 3); rr(c, -18, -32, 36, 9, 3); fillInk(c, '#3a3a4a', 3); c.beginPath(); c.moveTo(0, -23); c.lineTo(0, -6); ink(c, 4); c.beginPath(); c.moveTo(-14, -2); c.lineTo(14, -2); ink(c, 4); break;
    case 'cooler': rr(c, -18, -60, 36, 60, 5); fillInk(c, '#f2f2f2', 3); rr(c, -16, -112, 32, 54, 14); fillInk(c, 'rgba(140,210,255,0.8)', 3); c.fillStyle = '#3ec1ff'; c.fillRect(-12, -40, 8, 6); c.fillStyle = '#e04848'; c.fillRect(4, -40, 8, 6); break;
    case 'plant': c.beginPath(); c.moveTo(-18, -32); c.lineTo(18, -32); c.lineTo(13, 0); c.lineTo(-13, 0); c.closePath(); fillInk(c, '#c8693f', 3); for (const [a, l] of [[-0.6, 50], [-0.2, 58], [0.3, 54], [0.7, 44], [0, 40]]) { c.save(); c.translate(0, -32); c.rotate(a + Math.sin(t * 1.5 + p.x) * 0.04); c.beginPath(); c.ellipse(0, -l / 2, 8, l / 2, 0, 0, TAU); fillInk(c, '#6fcf5c', 2.5); c.restore(); } break;
    case 'cabinet': rr(c, -26, -98, 52, 98, 4); fillInk(c, '#9fa6b8', 3); for (let i = 0; i < 3; i++) { rr(c, -21, -92 + i * 31, 42, 26, 3); fillInk(c, '#b9c0d0', 2); rr(c, -7, -82 + i * 31, 14, 4, 2); c.fillStyle = INK; c.fill(); } break;
    case 'printer': rr(c, -37, -62, 74, 40, 6); fillInk(c, '#e9e1cf', 3); rr(c, -37, -24, 74, 24, 4); fillInk(c, '#cfc4ad', 3); rr(c, -24, -70, 48, 10, 2); fillInk(c, '#fff', 2); c.fillStyle = Math.sin(t * 4) > 0 ? '#2ee6a6' : '#1a5a4a'; c.fillRect(22, -54, 6, 6); break;
    case 'portrait': rr(c, -39, -92, 78, 92, 4); fillInk(c, '#c99a1a', 4); rr(c, -31, -84, 62, 62, 2); fillInk(c, '#fff8e8', 2.5);
      c.beginPath(); c.arc(0, -50, 18, 0, TAU); fillInk(c, '#7bd96b', 2.5); for (const s of [-1, 1]) { c.beginPath(); c.moveTo(s * 6, -66); c.lineTo(s * 12, -78); ink(c, 2); c.beginPath(); c.arc(s * 6, -54, 4.5, 0, TAU); fillInk(c, '#fff', 1.5); c.beginPath(); c.arc(s * 7, -54, 2, 0, TAU); c.fillStyle = INK; c.fill(); }
      c.beginPath(); c.arc(0, -44, 6, 0.2, Math.PI - 0.2); ink(c, 2); rr(c, -30, -18, 60, 13, 2); fillInk(c, '#fff8e8', 1.5); c.fillStyle = INK; c.font = '700 7.5px Fredoka'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('EMPLOYEE OF THE MONTH', 0, -11); break;
  }
  c.restore();
}
function drawBroken(c, p) {
  const d = PROPS[p.type]; c.globalAlpha = 0.95;
  if (p.type === 'portrait') { rr(c, -39, -92, 78, 92, 4); ink(c, 3); c.beginPath(); c.moveTo(-30, -80); c.lineTo(10, -40); c.lineTo(-10, -20); c.moveTo(20, -85); c.lineTo(0, -50); ink(c, 2); return; }
  // a sad little heap
  c.beginPath(); c.moveTo(-d.w / 2, 0); c.lineTo(-d.w / 3, -10); c.lineTo(-d.w / 8, -16); c.lineTo(d.w / 6, -8); c.lineTo(d.w / 2.5, -12); c.lineTo(d.w / 2, 0); c.closePath(); fillInk(c, d.cols[1], 2.5);
  if (p.type === 'cooler') { c.fillStyle = 'rgba(140,210,255,0.5)'; c.beginPath(); c.ellipse(0, 4, 60, 6, 0, 0, TAU); c.fill(); }
  c.globalAlpha = 1;
}

/* ---------------- the office ---------------- */
const POSTERS = ['SYNERGY', 'Q3 TARGETS', 'TEAMWORK', 'THINK OUTSIDE THE BOX', 'CASE OF THE MONDAYS', 'HANG IN THERE', 'DISRUPT'];
function drawOffice(c, x0, x1, t, alarm, door) {
  const from = Math.floor(camX / 300) * 300 - 300, to = camX + viewW + 300;
  c.fillStyle = alarm ? '#d9cfc0' : '#e9e1cf'; c.fillRect(camX - 10, 40, viewW + 20, GY - 40);
  c.fillStyle = alarm ? '#b9ad98' : '#cfc4ad'; c.fillRect(camX - 10, GY - 92, viewW + 20, 92);
  c.fillStyle = INK; c.fillRect(camX - 10, GY - 94, viewW + 20, 4);
  for (let x = from; x < to; x += 300) {
    if (x < x0 - 300 || x > x1 + 300) continue;
    const n = Math.abs(Math.round(x / 300));
    if (n % 3 === 1) {                                                                // window: night city
      rr(c, x + 60, 110, 180, 170, 6); fillInk(c, '#1b0d36', 5);
      c.save(); rr(c, x + 60, 110, 180, 170, 6); c.clip(); for (let i = 0; i < 6; i++) { const bh = 40 + ((n * 37 + i * 53) % 100); c.fillStyle = '#2e1650'; c.fillRect(x + 60 + i * 32, 280 - bh, 28, bh); c.fillStyle = '#ffe9a8'; for (let j = 0; j < 4; j++) if ((n + i * j) % 3) c.fillRect(x + 66 + i * 32, 290 - bh + j * 14, 5, 6); } c.restore();
      c.fillStyle = INK; c.fillRect(x + 147, 110, 6, 170); c.fillRect(x + 60, 192, 180, 5);
    } else if (n % 3 === 2) {                                                         // poster
      rr(c, x + 100, 150, 100, 120, 4); fillInk(c, '#fff8e8', 4); c.fillStyle = ['#3ec1ff', '#ff5fa2', '#2ee6a6', '#ffd23f'][n % 4]; c.fillRect(x + 110, 160, 80, 62);
      c.fillStyle = INK; c.font = '400 13px "Lilita One"'; c.textAlign = 'center'; c.textBaseline = 'middle'; const words = POSTERS[n % POSTERS.length].split(' '); words.forEach((wd, i) => c.fillText(wd, x + 150, 238 + i * 14 - (words.length - 1) * 4));
    }
    // ceiling + lights
    c.fillStyle = '#b9b0a0'; c.fillRect(x, 0, 300, 40); c.fillStyle = INK; c.fillRect(x, 38, 300, 4);
    const flick = alarm ? (Math.sin(t * 6) > 0 ? '#ff5f6f' : '#7a2a3a') : ((n * 7 + Math.floor(t * 9)) % 47 === 0 ? '#c9c4b0' : '#fffbe0');
    rr(c, x + 90, 34, 120, 12, 3); fillInk(c, flick, 3);
    const lg = c.createLinearGradient(0, 46, 0, GY); lg.addColorStop(0, alarm ? 'rgba(255,90,110,0.22)' : 'rgba(255,251,224,0.28)'); lg.addColorStop(1, 'rgba(255,251,224,0)');
    c.fillStyle = lg; c.beginPath(); c.moveTo(x + 95, 46); c.lineTo(x + 205, 46); c.lineTo(x + 260, GY); c.lineTo(x + 40, GY); c.closePath(); c.fill();
  }
  if (door) {                                                                            // the stairwell door at the end
    rr(c, door - 50, GY - 190, 100, 192, 6); fillInk(c, '#7a8296', 5); rr(c, door - 38, GY - 178, 76, 178, 4); fillInk(c, '#3a4a6a', 3);
    c.fillStyle = '#ffd23f'; c.beginPath(); c.arc(door + 26, GY - 92, 5, 0, TAU); c.fill();
    rr(c, door - 34, GY - 236, 68, 30, 6); c.shadowColor = '#2ee6a6'; c.shadowBlur = 16 + Math.sin(t * 5) * 6; fillInk(c, '#2ee6a6', 3); c.shadowBlur = 0;
    c.fillStyle = INK; c.font = '400 20px "Lilita One"'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('EXIT', door, GY - 220);
  }
  // carpet
  const cg = c.createLinearGradient(0, GY, 0, VH); cg.addColorStop(0, alarm ? '#5a5070' : '#6b6f8a'); cg.addColorStop(1, '#3a3456');
  c.fillStyle = cg; c.fillRect(camX - 10, GY, viewW + 20, VH - GY + 200); c.fillStyle = INK; c.fillRect(camX - 10, GY - 2, viewW + 20, 4);
  c.fillStyle = 'rgba(255,255,255,0.06)'; for (let x = Math.floor(camX / 40) * 40; x < camX + viewW; x += 40) for (let y = GY + 14; y < VH; y += 22) c.fillRect(x + ((y / 22) % 2) * 20, y, 4, 4);
}

/* =====================================================================
   GAME STATE + PLAYER
   ===================================================================== */
const G = { mode: 'title', t: 0, onEnter: null, paused: false, stats: null, stage: null };
const P = { x: 120, face: 1, walk: false, duck: false, rev: false, sawTick: 0, fire: 0, cd: 0, hp: 6, inv: 0, dead: false };
function newRun() { G.stats = { kills: 0, total: 0, damage: 0, shots: 0, hits: 0, deaths: 0, start: performance.now(), floor1: 0 }; }

/* =====================================================================
   FLOOR 1: THE CHAINSAW FLOOR
   ===================================================================== */
const F1 = { LEN: 5400, DOOR: 5280, props: [], workers: [], combo: 0, comboT: 0, idleT: 0 };
const SHIRTS = ['#fff', '#cfe8ff', '#ffd6e8', '#e0ffd6', '#fff3c4'], TIES = ['#e04848', '#3ec1ff', '#a06bff', '#2a1450', '#ff8a3d'];
const PANIC = ['AAAH!', 'NOT IN THE FACE!', 'I HAVE A FAMILY... OF PRINTERS!', 'HR! HR!!', 'I\'M JUST AN INTERN!', 'CTRL+Z! CTRL+Z!', 'TELL MY ROUTER I LOVE IT', 'IT\'S NOT EVEN FRIDAY!'];
const COWER = ['please...', 'I quit! I quit!', 'take the stapler!', '*beeps nervously*'];
function buildFloor1() {
  F1.props = []; F1.workers = []; parts.length = 0; decals.length = 0; F1.combo = 0;
  let x = 380, n = 0, portraitDone = false;
  while (x < F1.DOOR - 260) {
    const r = Math.random(); n++;
    if (r < 0.48) {                                                       // a cubicle: desk, computer, chair and somebody working
      F1.props.push({ type: 'desk', x }, { type: 'pc', x: x - 22, on: 50 }, { type: 'chair', x: x + 82 });
      if (Math.random() < 0.8) F1.workers.push({ x: x + 40, home: x + 40 });
      x += rnd(250, 320);
    } else if (r < 0.62) { F1.props.push({ type: 'cooler', x }); if (Math.random() < 0.5) F1.workers.push({ x: x + 50, home: x + 50 }); x += rnd(150, 210); }
    else if (r < 0.75) { F1.props.push({ type: 'plant', x }); x += rnd(110, 170); }
    else if (r < 0.87) { F1.props.push({ type: 'cabinet', x }, { type: 'cabinet', x: x + 56 }); x += rnd(180, 230); }
    else { F1.props.push({ type: 'printer', x }); if (Math.random() < 0.6) F1.workers.push({ x: x + 60, home: x + 60 }); x += rnd(190, 240); }
    if (!portraitDone && x > 1600) { F1.props.push({ type: 'portrait', x: x - 120 }); portraitDone = true; }
  }
  for (const p of F1.props) { const d = PROPS[p.type]; p.hp = d.hp; p.broken = false; p.shake = 0; }
  for (const w of F1.workers) Object.assign(w, { state: 'work', face: Math.random() < 0.5 ? 1 : -1, ph: rnd(0, 6), speed: rnd(115, 165), trip: 0, shirt: pick(SHIRTS), tie: pick(TIES), say: '', sayT: 0, moving: false });
  G.stats.total = F1.workers.length;
  Object.assign(P, { x: 120, face: 1, duck: false, rev: false, hp: 6, inv: 0, dead: false });
  camX = 0;
}
function updateFloor1(dt) {
  // move
  const sp = P.rev ? 225 : 260; let dir = (keys.r ? 1 : 0) - (keys.l ? 1 : 0);
  P.x = clamp(P.x + dir * sp * dt, 40, F1.LEN - 40); P.walk = !!dir; if (dir) P.face = dir;
  // chainsaw
  const revving = keys.act;
  if (revving !== P.rev) { P.rev = revving; SFX.saw(revving); }
  if (!revving) { F1.idleT -= dt; if (F1.idleT <= 0) { SFX.idle(); F1.idleT = 0.11; } }
  P.sawTick -= dt;
  if (revving && P.sawTick <= 0) {
    P.sawTick = 0.09;
    const x0 = P.x + (P.face > 0 ? 30 : -130), x1 = P.x + (P.face > 0 ? 130 : -30);
    let hit = false;
    for (const p of F1.props) {
      if (p.broken) continue; const d = PROPS[p.type];
      if (p.x + d.w / 2 < x0 || p.x - d.w / 2 > x1) continue;
      if (d.wall && GY - d.wall - d.h > GY - 150) continue;
      hit = true; p.hp -= 0.34; p.shake = 0.15; sparks(clamp(p.x, x0, x1), GY - 50 - (p.on || 0), 3, '#ffd23f');
      if (p.hp <= 0) breakProp(p);
    }
    for (const w of F1.workers) if (w.state !== 'dead' && w.x > x0 && w.x < x1) { hit = true; killWorker(w); }
    if (hit) { SFX.grind(); shake = Math.max(shake, 3); }
  }
  // workers: carry on working until the noise gets close, then run for it
  for (const w of F1.workers) {
    if (w.state === 'dead') continue;
    w.sayT -= dt;
    const dx = w.x - P.x, dist = Math.abs(dx);
    if (w.state === 'work' && (dist < 420 || (P.rev && dist < 620))) { w.state = 'panic'; w.say = pick(PANIC); w.sayT = 1.6; SFX.scream(); }
    if (w.state === 'panic' || w.state === 'cower') {
      // they are slower than you, and every now and then somebody trips over their own cable
      if (w.trip > 0) { w.trip -= dt; w.moving = false; continue; }
      if (w.state === 'panic' && Math.random() < dt * 0.25) { w.trip = rnd(0.4, 0.8); w.say = '*trips*'; w.sayT = 0.7; continue; }
      const away = dx === 0 ? 1 : Math.sign(dx), nx = w.x + away * w.speed * dt;
      if (nx < 50 || nx > F1.DOOR - 70) { if (w.state !== 'cower') { w.state = 'cower'; w.say = pick(COWER); w.sayT = 2; } w.moving = false; w.face = -away; }
      else { w.state = 'panic'; w.x = nx; w.moving = true; w.face = away; }
    }
  }
  F1.comboT -= dt; if (F1.comboT <= 0) F1.combo = 0;
  for (const p of F1.props) p.shake = Math.max(0, p.shake - dt);
  camX = clamp(P.x - viewW * 0.38, 0, Math.max(0, F1.LEN - viewW));
  if (P.x > F1.DOOR - 30) floorCleared();
}
function breakProp(p) {
  const d = PROPS[p.type], cx0 = p.x, cy = GY - (p.on || 0) - (d.wall || 0) - d.h / 2;
  p.broken = true; G.stats.damage += d.value;
  debris(cx0, cy, p.type === 'desk' ? 18 : 12, d.cols, 420, p.type === 'desk' ? 1.4 : 1);
  if (d.kind === 'water') water(cx0, cy - 20, 40); if (d.kind === 'paper') paper(cx0, cy, 14); if (d.kind === 'screen') sparks(cx0, cy, 16, '#7fd6ff');
  if (d.kind === 'plant') debris(cx0, cy, 10, ['#5a3a2a', '#7a4a2a'], 260, 0.7);
  smoke(cx0, cy, 4); SFX.smash(d.kind);
  popText(cx0, cy - 40, p.type === 'portrait' ? 'EMPLOYEE OF THE MONTH?!' : `+$${fmt(d.value)}`, p.type === 'portrait' ? '#7bd96b' : '#ffd23f', p.type === 'portrait' ? 22 : 22);
  if (p.type === 'desk') for (const q of F1.props) if (q.type === 'pc' && !q.broken && Math.abs(q.x - p.x) < 60) { q.on = 0; }
  shake = Math.max(shake, 6);
}
function killWorker(w) {
  w.state = 'dead'; G.stats.kills++;
  const y = GY - 60; oil(w.x, y, 26); sparks(w.x, y, 18); debris(w.x, y, 14, [w.shirt, w.tie, '#6a6a7a', '#b9bec8'], 460); smoke(w.x, y, 5);
  flyHead(w.x, GY - 94, P.face, 'worker'); SFX.scrap(); shake = Math.max(shake, 8);
  F1.combo++; F1.comboT = 1.6;
  const words = ['SCRAPPED!', 'FIRED!', 'DOWNSIZED!', 'TERMINATED!', 'LET GO!', 'RESTRUCTURED!'];
  popText(w.x, GY - 150, F1.combo > 1 ? `${F1.combo}x COMBO!` : pick(words), F1.combo > 1 ? '#ff5fa2' : '#fff', F1.combo > 1 ? 30 : 26);
}
function drawFloor1(c, t) {
  drawOffice(c, 0, F1.LEN, t, false, F1.DOOR);
  drawDecals(c, true);
  for (const p of F1.props) if (PROPS[p.type].wall) drawProp(c, p, t);
  drawDecals(c, false);
  for (const p of F1.props) if (!PROPS[p.type].wall && p.type !== 'pc') drawProp(c, p, t);
  for (const p of F1.props) if (p.type === 'pc') drawProp(c, p, t);
  for (const w of F1.workers) if (w.state !== 'dead') drawWorker(c, w, t);
  drawSkullbot(c, P.x, P.face, { walk: P.walk, weapon: 'saw', rev: P.rev }, t);
}
function floorCleared() {
  G.mode = 'between'; SFX.saw(false); P.rev = false; SFX.door(); G.stats.floor1 = (performance.now() - G.stats.start) / 1000;
  showCard('Floor 1 cleared', `<p>${G.stats.kills} of ${G.stats.total} office bots scrapped<br>$${fmt(G.stats.damage)} of company property destroyed</p><p class="next">Floor 2: <b>Security</b>. They shoot back. Hold <kbd>↓</kbd> to duck behind a desk, stand up and hit <kbd>Space</kbd> to fire.</p>`, 'Take the stairs ▶', () => startFloor2());
}

/* =====================================================================
   FLOOR 2: THE PISTOL FLOOR
   ===================================================================== */
const SEGW = 960;
const SEGS = [
  { covers: [200, 470], guards: [{ x: 780 }, { x: 880 }] },
  { covers: [150, 420, 640], guards: [{ x: 740, cover: 690 }, { x: 860 }, { x: 920 }] },
  { covers: [220, 520], guards: [{ x: 760, cover: 712 }, { x: 870, cover: 822 }, { x: 930 }] },
  { covers: [200, 470], boss: true },
];
const F2 = { seg: 0, covers: [], guards: [], bullets: [], boss: null, cleared: false, goT: 0, deadT: 0, endT: 0 };
const BOSS_LINES = ['You\'re FIRED!', 'Let\'s circle back... to your FUNERAL!', 'Synergize THIS!', 'Per my last email: DIE!', 'This meeting could have been a bullet!', 'I\'ll leverage your SCRAP!'];
function startFloor2() { G.mode = 'stage2'; hideCard(); F2.seg = 0; parts.length = 0; decals.length = 0; P.hp = 6; buildSeg(0, true); }
function buildSeg(i, placePlayer) {
  const s = SEGS[i], x0 = i * SEGW; F2.seg = i; F2.bullets = []; F2.cleared = false; F2.goT = 0; F2.deadT = 0;
  F2.covers = s.covers.map(x => ({ x: x0 + x, hp: 14, broken: false, shake: 0, mine: true }));
  F2.guards = (s.guards || []).map(g => ({ x: x0 + g.x, hp: 3, state: 'wait', t: rnd(0.8, 2), shots: 0, ducked: !!g.cover, hasCover: !!g.cover, flash: 0, hurt: 0, dead: false }));
  for (const g of s.guards || []) if (g.cover) F2.covers.push({ x: x0 + g.cover, hp: 999, broken: false, shake: 0, mine: false });
  F2.boss = s.boss ? { x: x0 + 830, hp: 40, max: 40, state: 'enter', t: 1.6, ducked: false, flash: 0, hurt: 0, shots: 0, say: '', sayT: 0, lobs: [] } : null;
  if (s.boss) F2.covers.push({ x: x0 + 760, hp: 999, broken: false, shake: 0, mine: false, gold: true });
  if (placePlayer) { P.x = x0 + 90; P.face = 1; }
  P.hp = Math.max(P.hp, placePlayer ? 6 : P.hp); P.inv = 0; P.dead = false; P.duck = false;
  $('#bossbar').classList.toggle('on', !!s.boss);
}
const STAND_TOP = GY - 108, DUCK_TOP = GY - 62;
function playerTop() { return P.duck ? DUCK_TOP : STAND_TOP; }
function enemyFire(fromX, y, speed) { F2.bullets.push({ x: fromX, y, vx: -(speed || 760), mine: false }); SFX.enemyShot(); }
function updateFloor2(dt) {
  const segX = F2.seg * SEGW;
  if (P.dead) { F2.deadT += dt; return; }
  // player: duck, move, shoot
  P.duck = keys.down;
  let dir = P.duck ? 0 : (keys.r ? 1 : 0) - (keys.l ? 1 : 0);
  const maxX = F2.cleared ? segX + SEGW + 40 : segX + 600;
  P.x = clamp(P.x + dir * 230 * dt, segX + 40, maxX); P.walk = !!dir; P.face = 1;
  P.cd -= dt; P.fire = Math.max(0, P.fire - dt * 5); P.inv -= dt;
  if (keys.act && !P.duck && P.cd <= 0) {
    P.cd = 0.28; P.fire = 1; G.stats.shots++; SFX.shot();
    F2.bullets.push({ x: P.x + 60, y: GY - 84, vx: 1500, mine: true });
    P_({ k: 'bit', x: P.x + 30, y: GY - 84, vx: rnd(-80, -20), vy: rnd(-260, -160), a: 0, va: 14, w: 5, h: 3, c: '#ffd23f', life: 1.2, t: 0 });
  }
  // bullets
  for (let i = F2.bullets.length - 1; i >= 0; i--) {
    const b = F2.bullets[i]; b.x += b.vx * dt;
    let gone = b.x < segX - 50 || b.x > segX + SEGW + 100;
    if (!b.mine) {
      // low shots hit a desk that stands between the shooter and you
      for (const cv2 of F2.covers) if (!cv2.broken && cv2.mine && b.y > GY - 52 && Math.abs(b.x - cv2.x) < 64 && cv2.x > P.x - 30) { cv2.hp--; cv2.shake = 0.12; sparks(b.x, b.y, 4, '#e0b878'); SFX.ping(); if (cv2.hp <= 0) { cv2.broken = true; debris(cv2.x, GY - 30, 16, ['#c99a5a', '#a57a40'], 380, 1.3); SFX.smash('wood'); } gone = true; break; }
      if (!gone && Math.abs(b.x - P.x) < 18 && b.y > playerTop() && b.y < GY) { gone = true; hurtPlayer(); }
    } else {
      for (const g of F2.guards) if (!g.dead && Math.abs(b.x - g.x) < 22 && b.y > (g.ducked ? GY - 62 : GY - 120)) { gone = true; hitGuard(g); break; }
      const B = F2.boss; if (!gone && B && B.hp > 0 && B.state !== 'enter' && Math.abs(b.x - B.x) < 30 && b.y > (B.ducked ? GY - 70 : GY - 170)) { gone = true; hitBoss(B); }
      for (const cv2 of F2.covers) if (!gone && !cv2.mine && Math.abs(b.x - cv2.x) < 60 && b.y > GY - 52) { gone = true; sparks(b.x, b.y, 4); }
    }
    if (gone) F2.bullets.splice(i, 1);
  }
  // guards: wait (ducked if they have a desk) -> aim (red laser) -> fire 1-3 shots -> reload (standing: your window) -> wait
  for (const g of F2.guards) {
    if (g.dead) continue; g.t -= dt; g.flash -= dt; g.hurt -= dt;
    if (g.state === 'wait' && g.t <= 0) { g.state = 'aim'; g.t = 0.7; g.ducked = false; SFX.aim(); }
    else if (g.state === 'aim' && g.t <= 0) { g.state = 'fire'; g.shots = 1 + ((Math.random() * 3) | 0); g.t = 0; }
    else if (g.state === 'fire' && g.t <= 0) {
      if (g.shots-- > 0) { enemyFire(g.x - 50, P.duck ? GY - 34 : GY - 84); g.flash = 0.08; g.t = 0.22; }
      else { g.state = 'reload'; g.t = rnd(0.6, 0.9); }
    }
    else if (g.state === 'reload' && g.t <= 0) { g.state = 'wait'; g.t = rnd(1.0, 2.0); g.ducked = g.hasCover;
    }
  }
  if (F2.boss) updateBoss(F2.boss, dt);
  // segment cleared?
  if (!F2.cleared && F2.guards.every(g => g.dead) && (!F2.boss || F2.boss.hp <= 0)) { F2.cleared = true; F2.goT = 0; }
  if (F2.cleared) {
    F2.goT += dt;
    if (F2.boss && F2.boss.hp <= 0) { F2.endT += dt; if (F2.endT > 2.6 && G.mode === 'stage2') victory(); }
    else if (P.x > segX + SEGW - 20) buildSeg(F2.seg + 1, false);
  }
  for (const cv2 of F2.covers) cv2.shake = Math.max(0, cv2.shake - dt);
  const want = segX + SEGW / 2 - viewW / 2;
  camX += (want - camX) * Math.min(1, dt * 5);
}
function hurtPlayer() {
  if (P.inv > 0) return;
  P.hp--; P.inv = 0.7; SFX.hurt(); shake = 10; oil(P.x, GY - 70, 10); sparks(P.x, GY - 70, 10, '#ff5f6f');
  if (P.hp <= 0) { P.dead = true; G.stats.deaths++; SFX.die(); debris(P.x, GY - 60, 20, ['#1a1420', '#f4ecd8', '#7a2030'], 420); setTimeout(() => showCard('Scrapped!', '<p>Security got you. Don\'t worry, you have a backup on the stairs.</p>', 'Try this room again ▶', () => { hideCard(); P.hp = 6; buildSeg(F2.seg, true); G.mode = 'stage2'; }), 900); G.mode = 'dead'; }
}
function hitGuard(g) {
  g.hp--; g.hurt = 0.15; G.stats.hits++; sparks(g.x, GY - 80, 10); oil(g.x, GY - 80, 6); SFX.ping();
  if (g.hp <= 0) { g.dead = true; G.stats.kills++; oil(g.x, GY - 70, 24); debris(g.x, GY - 70, 14, ['#2a3d6a', '#1d2a4a', '#ffd23f'], 440); flyHead(g.x, GY - 98, 1, 'guard'); smoke(g.x, GY - 60, 6); SFX.scrap(); shake = 8; popText(g.x, GY - 150, pick(['SECURITY BREACH!', 'OFF DUTY!', 'CLOCKED OUT!']), '#fff', 24); }
}
function hitBoss(B) {
  B.hp--; B.hurt = 0.12; G.stats.hits++; sparks(B.x, GY - 120, 8); oil(B.x, GY - 110, 4); SFX.ping();
  if (B.hp <= 0) {
    B.state = 'dead'; G.stats.kills++; SFX.boom(); shake = 22; F2.endT = 0;
    for (let i = 0; i < 4; i++) setTimeout(() => { sparks(B.x + rnd(-40, 40), GY - rnd(40, 160), 20); smoke(B.x, GY - 100, 8); SFX.boom(); }, i * 240);
    oil(B.x, GY - 120, 40); debris(B.x, GY - 100, 30, ['#1a1420', '#ffd23f', '#e04848', '#fff'], 520, 1.3); bills(B.x, GY - 140, 60); flyHead(B.x, GY - 150, 1, 'boss');
    popText(B.x, GY - 220, 'CEO TERMINATED!', '#ffd23f', 34);
  }
  $('#bossbar i').style.width = Math.max(0, B.hp / B.max * 100) + '%';
}
function updateBoss(B, dt) {
  B.t -= dt; B.flash -= dt; B.hurt -= dt; B.sayT -= dt;
  for (let i = B.lobs.length - 1; i >= 0; i--) {            // briefcases: you have to get out of the way, ducking won't help
    const L = B.lobs[i]; L.t += dt; const k = Math.min(1, L.t / L.dur);
    L.x = L.x0 + (L.x1 - L.x0) * k; L.y = GY - 140 - Math.sin(k * Math.PI) * 220 + k * 140;
    if (k >= 1) { B.lobs.splice(i, 1); sparks(L.x1, GY - 10, 30, '#ff8a3d'); smoke(L.x1, GY - 20, 10, 'rgba(255,140,60,0.6)'); bills(L.x1, GY - 20, 6); SFX.boom(); shake = 12; if (Math.abs(P.x - L.x1) < 70 && !P.dead) hurtPlayer(); }
  }
  if (B.hp <= 0) return;
  const fast = B.hp < B.max / 2 ? 0.65 : 1, say = () => { B.say = pick(BOSS_LINES); B.sayT = 1.8; };
  // after every attack he stands there reloading for a moment: that is your window
  const reload = () => { B.state = 'reload'; B.t = rnd(1.0, 1.4) * (fast < 1 ? 0.8 : 1); if (Math.random() < 0.35) { B.say = '*reloading*'; B.sayT = 0.9; } };
  if (B.state === 'enter' && B.t <= 0) { B.state = 'hide'; B.t = 1; say(); }
  else if (B.state === 'hide') { B.ducked = true; if (B.t <= 0) { B.ducked = false; const r = Math.random(); B.state = r < 0.45 ? 'burst' : r < 0.75 ? 'spray' : 'lob'; B.shots = B.state === 'burst' ? 3 : B.state === 'spray' ? 6 : 1; B.t = 0.6 * fast; SFX.aim(); if (Math.random() < 0.4) say(); } }
  else if (B.state === 'burst' && B.t <= 0) { if (B.shots-- > 0) { enemyFire(B.x - 70, P.duck ? GY - 34 : GY - 84, 820); B.flash = 0.08; B.t = 0.24 * fast; } else reload(); }
  else if (B.state === 'spray' && B.t <= 0) { if (B.shots-- > 0) { enemyFire(B.x - 70, B.shots % 2 ? GY - 84 : GY - 34, 700); B.flash = 0.08; B.t = 0.2 * fast; } else reload(); }
  else if (B.state === 'lob' && B.t <= 0) { B.lobs.push({ x0: B.x - 20, x1: P.x, t: 0, dur: 1.1, x: B.x, y: GY - 140 }); reload(); }
  else if (B.state === 'reload' && B.t <= 0) { B.state = 'hide'; B.t = rnd(0.7, 1.3) * fast; }
}
function drawFloor2(c, t) {
  const x0 = F2.seg * SEGW;
  drawOffice(c, x0 - SEGW, x0 + SEGW * 2, t, true, null);
  for (let i = Math.max(0, F2.seg - 1); i <= Math.min(SEGS.length - 1, F2.seg + 1); i++) {        // "SECURITY" signs and the arrow between rooms
    c.fillStyle = '#ff5f6f'; rr(c, i * SEGW + 400, 64, 160, 34, 6); c.fill(); ink(c, 3); c.fillStyle = '#fff'; c.font = '400 20px "Lilita One"'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(SEGS[i].boss ? 'C-SUITE' : 'SECURITY', i * SEGW + 480, 82);
  }
  drawDecals(c, true); drawDecals(c, false);
  for (const cv2 of F2.covers) {
    const sx = cv2.shake > 0 ? rnd(-2, 2) : 0;
    c.save(); c.translate(cv2.x + sx, GY);
    if (cv2.broken) { c.beginPath(); c.moveTo(-60, 0); c.lineTo(-30, -14); c.lineTo(10, -8); c.lineTo(50, -16); c.lineTo(62, 0); c.closePath(); fillInk(c, '#a57a40', 2.5); }
    else { const top = cv2.gold ? '#ffd23f' : '#c99a5a'; rr(c, -64, -54, 128, 54, 4); fillInk(c, cv2.gold ? '#e0b020' : '#a57a40', 3); rr(c, -68, -58, 136, 12, 3); fillInk(c, top, 3); if (cv2.mine && cv2.hp < 14) { c.strokeStyle = INK; c.lineWidth = 2; for (let k = 0; k < 14 - cv2.hp; k++) { c.beginPath(); c.arc(-50 + (k * 37) % 100, -30 + (k * 13) % 24, 3, 0, TAU); c.stroke(); } } }
    c.restore();
  }
  const B = F2.boss;
  // you, then the desks in front of you (so you hide behind them)
  if (!P.dead) drawSkullbot(c, P.x, 1, { walk: P.walk, duck: P.duck, weapon: 'gun', fire: P.fire, hurt: P.inv > 0 }, t);
  for (const cv2 of F2.covers) if (!cv2.broken && cv2.mine && P.duck && Math.abs(cv2.x - P.x) < 70) { c.save(); c.translate(cv2.x, GY); rr(c, -64, -54, 128, 54, 4); fillInk(c, '#a57a40', 3); rr(c, -68, -58, 136, 12, 3); fillInk(c, '#c99a5a', 3); c.restore(); }
  for (const g of F2.guards) if (!g.dead) {
    drawGuard(c, g, t);
    if (g.state === 'aim') { c.strokeStyle = `rgba(255,40,40,${0.4 + 0.4 * Math.sin(t * 30)})`; c.lineWidth = 2; c.beginPath(); c.moveTo(g.x - 50, GY - 70); c.lineTo(P.x, P.duck ? GY - 34 : GY - 84); c.stroke(); }
  }
  if (B && B.hp > 0) drawBoss(c, B, t);
  if (B) for (const L of B.lobs) { c.save(); c.translate(L.x, L.y); c.rotate(L.t * 8); rr(c, -16, -11, 32, 22, 4); fillInk(c, '#7a4a2a', 3); c.fillStyle = '#ffd23f'; c.fillRect(-4, -14, 8, 4); c.restore(); c.globalAlpha = 0.35; c.fillStyle = '#ff3030'; c.beginPath(); c.ellipse(L.x1, GY + 2, 64, 8, 0, 0, TAU); c.fill(); c.globalAlpha = 1; }
  // guard desks are in front of the guards
  for (const cv2 of F2.covers) if (!cv2.mine) { c.save(); c.translate(cv2.x, GY); rr(c, -64, -54, 128, 54, 4); fillInk(c, cv2.gold ? '#e0b020' : '#5a6a8a', 3); rr(c, -68, -58, 136, 12, 3); fillInk(c, cv2.gold ? '#ffd23f' : '#7a8aa8', 3); if (cv2.gold) { c.fillStyle = INK; c.font = '400 16px "Lilita One"'; c.textAlign = 'center'; c.fillText('CEO', 0, -24); } c.restore(); }
  for (const b of F2.bullets) { c.fillStyle = b.mine ? '#ffd23f' : '#ff5f6f'; c.shadowColor = c.fillStyle; c.shadowBlur = 8; rr(c, b.x - 9, b.y - 3, 18, 6, 3); c.fill(); c.shadowBlur = 0; }
  if (F2.cleared && !F2.boss && Math.sin(t * 6) > -0.3) { c.fillStyle = '#ffd23f'; c.font = '400 40px "Lilita One"'; c.textAlign = 'center'; c.lineWidth = 7; c.strokeStyle = INK; c.strokeText('GO ▶', camX + viewW - 110, GY - 220); c.fillText('GO ▶', camX + viewW - 110, GY - 220); }
}

/* =====================================================================
   VICTORY + screens
   ===================================================================== */
function victory() {
  G.mode = 'victory'; SFX.saw(true); $('#bossbar').classList.remove('on'); bills(camX + viewW / 2, GY - 300, 80);
  P.x = camX + viewW / 2 - 40; P.duck = false; smoke(P.x, GY - 40, 8);
  setTimeout(() => { SFX.saw(false); SFX.win(); victoryCard(); }, 2200);
}
function victoryCard() {
  const s = G.stats, time = (performance.now() - s.start) / 1000, acc = s.shots ? Math.round(s.hits / s.shots * 100) : 0;
  const run = { time, kills: s.kills, damage: s.damage, acc, deaths: s.deaths };
  const best = SAVE.best, isBest = !best || time < best.time;
  SAVE.wins++; if (isBest) SAVE.best = run; store();
  $('#card').classList.add('top');
  showCard('Hostile takeover complete', `<div class="bigstat">${fmtTime(time)}</div>${isBest ? '<div class="record">New best time!</div>' : ''}
    <p>${s.kills} bots scrapped · $${fmt(s.damage)} in damages<br>${acc}% accuracy · ${s.deaths} ${s.deaths === 1 ? 'death' : 'deaths'}</p><p class="next">Synergy Corp is under new management.</p>`, 'Clock in again ▶', () => start(), true);
}
const fmtTime = s => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}.${String(Math.floor(s * 10 % 10))}`;
function showCard(title, html, btn, fn, home) {
  $('#cardTitle').textContent = title; $('#cardBody').innerHTML = html;
  const row = $('#cardBtns'); row.textContent = '';
  const b = document.createElement('button'); b.className = 'btn mint big'; b.textContent = btn; b.onclick = () => { AU.init(); fn(); }; row.appendChild(b);
  if (home) { const a = document.createElement('a'); a.className = 'btn'; a.href = '../'; a.textContent = 'arrayl.ist'; row.appendChild(a); const t = document.createElement('button'); t.className = 'btn'; t.textContent = 'Title'; t.onclick = () => title2(); row.appendChild(t); }
  $('#card').classList.add('on'); G.onEnter = () => { G.onEnter = null; fn(); };
}
function hideCard() { $('#card').classList.remove('on', 'top'); G.onEnter = null; }
function start() { AU.init(); AU.startMusic(); newRun(); hideCard(); $('#title').classList.remove('on'); $('#hud').classList.add('on'); buildFloor1(); G.mode = 'stage1'; G.paused = false; }
function title2() { hideCard(); G.mode = 'title'; $('#title').classList.add('on'); $('#hud').classList.remove('on'); $('#bossbar').classList.remove('on'); renderTitle(); }
function renderTitle() { const b = SAVE.best; $('#bestNote').textContent = b ? `Best: ${fmtTime(b.time)} · ${b.kills} scrapped · $${fmt(b.damage)}` : ''; G.onEnter = () => start(); }
function pause(on) { if (G.paused === on) return; G.paused = on; $('#pause').classList.toggle('on', on); if (on) { SFX.saw(false); P.rev = false; } }
function togglePause() { pause(!G.paused); }
$('#btnPlay').onclick = () => start();
$('#btnResume').onclick = () => pause(false);
$('#btnQuit').onclick = () => { pause(false); SFX.saw(false); title2(); };
$('#btnPause').onclick = () => togglePause();
function syncToggles() { for (const b of $$('.sndbtn')) b.textContent = SAVE.sound ? '🔊' : '🔇'; for (const b of $$('.musbtn')) b.classList.toggle('off', !SAVE.music); }
for (const b of $$('.sndbtn')) b.onclick = () => { AU.init(); SAVE.sound = !SAVE.sound; AU.setSound(SAVE.sound); store(); syncToggles(); };
for (const b of $$('.musbtn')) b.onclick = () => { AU.init(); SAVE.music = !SAVE.music; AU.setMusic(SAVE.music); AU.startMusic(); store(); syncToggles(); };
AU.A.musicOn = SAVE.music; AU.A.on = SAVE.sound; syncToggles();

/* ---------------- HUD ---------------- */
function hud() {
  const s = G.stats; if (!s) return;
  const f1 = G.mode === 'stage1' || (G.mode === 'between');
  $('#hudFloor').textContent = f1 ? 'FLOOR 1 · OPEN PLAN' : F2.boss ? 'FLOOR 2 · C-SUITE' : `FLOOR 2 · SECURITY ${F2.seg + 1}/3`;
  $('#hudKills').textContent = `${s.kills} scrapped`; $('#hudDamage').textContent = `$${fmt(s.damage)}`;
  const hearts = $('#hudHp'); hearts.style.display = f1 ? 'none' : '';
  hearts.textContent = '♥'.repeat(Math.max(0, P.hp)) + '♡'.repeat(Math.max(0, 6 - P.hp));
}

/* ---------------- main loop ---------------- */
let last = 0;
function frame(now) {
  const dt = Math.min(0.033, (now - last) / 1000 || 0.016); last = now; G.t += dt; const t = G.t;
  if (!G.paused) {
    if (G.mode === 'stage1') updateFloor1(dt); else if (G.mode === 'stage2' || G.mode === 'dead' || G.mode === 'victory') { if (G.mode !== 'victory') updateFloor2(dt); else { F2.endT += dt; } }
    if (G.mode !== 'title') updateParts(dt);
    shake = Math.max(0, shake - dt * 30);
  }
  // draw
  cx.setTransform(DPR, 0, 0, DPR, 0, 0); cx.fillStyle = '#1b0d36'; cx.fillRect(0, 0, W, H);
  cx.save(); cx.translate(shake ? rnd(-shake, shake) * S * 0.4 : 0, OY + (shake ? rnd(-shake, shake) * S * 0.4 : 0)); cx.scale(S, S); cx.translate(-camX, 0);
  cx.beginPath(); cx.rect(camX - 20, -10, viewW + 40, VH + 20); cx.clip();
  if (G.mode === 'title') drawTitle(cx, t);
  else if (G.mode === 'stage1' || (G.mode === 'between' && !F2.covers.length)) drawFloor1(cx, t);
  else if (G.mode === 'between') drawFloor1(cx, t);
  else { drawFloor2(cx, t); if (G.mode === 'victory') drawSkullbot(cx, P.x, 1, { weapon: 'saw', rev: true, win: true }, t); }
  drawParts(cx);
  cx.restore();
  if (G.mode !== 'title') hud();
  requestAnimationFrame(frame);
}
// title screen: a quiet office, right before it isn't
const TITLE_W = { x: 560, state: 'work', face: -1, ph: 0, shirt: '#cfe8ff', tie: '#e04848', say: '', sayT: 0 };
function drawTitle(c, t) {
  camX = 0; drawOffice(c, 0, 1200, t, false, null);
  drawProp(c, { type: 'desk', x: 640 }, t); drawProp(c, { type: 'pc', x: 618, on: 50 }, t); drawProp(c, { type: 'plant', x: 820 }, t); drawProp(c, { type: 'cooler', x: 120 }, t);
  drawWorker(c, Object.assign(TITLE_W, { x: 690 }), t);
  drawSkullbot(c, 300 + Math.sin(t * 0.8) * 30, 1, { walk: true, weapon: 'saw', rev: Math.sin(t * 2) > 0.6 }, t);
}
renderTitle();
requestAnimationFrame(t => { last = t; requestAnimationFrame(frame); });
window.__SB = { G, P, F1, F2, keys, start, startFloor2, buildSeg, SAVE };
})();
