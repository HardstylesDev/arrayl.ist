/* bot.brawl drawing: robots (with their gear), the arena, and effects. Canvas 2D, same chunky ink style as stack.smash.
   Robots are drawn in "bot units" (about 175 tall, feet at 0, facing right) and scaled by the caller. */
(function () {
"use strict";
const C = BotCore, D = BotData;
const INK = '#2a1450', TAU = Math.PI * 2;
// colour of a weapon by tier: scrap, steel, then glowing energy weapons
const TIER = [null, '#a98559', '#b9bec8', '#d6dce6', '#e58b4f', '#9fb4cc', '#eef3ff', '#5fd3ff', '#ff5fa2', '#b98cff'];
const GLOW = t => t >= 7;

function ink(c, w) { c.lineWidth = w; c.strokeStyle = INK; c.lineJoin = 'round'; c.lineCap = 'round'; c.stroke(); }
function fillInk(c, fill, w) { c.fillStyle = fill; c.fill(); ink(c, w); }
function rr(c, x, y, w, h, r) { r = Math.min(r, w / 2, h / 2); c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath(); }
function shade(hex, k) {   // k < 0 darker, > 0 lighter
  const n = parseInt(hex.slice(1), 16), f = v => Math.round(k < 0 ? v * (1 + k) : v + (255 - v) * k);
  return `rgb(${f(n >> 16 & 255)},${f(n >> 8 & 255)},${f(n & 255)})`;
}
const matColor = id => { const it = id && C.item(id); return it ? D.MATERIALS[it.tier - 1] : null; };

/* ---------------- weapons, drawn in the hand: +x points along the forearm ---------------- */
function drawWeapon(c, w, glowT) {
  if (!w || !w.tier) return;
  const col = TIER[w.tier], dark = shade(col, -0.35), L = 1 + w.tier * 0.04;
  if (GLOW(w.tier)) { c.shadowColor = col; c.shadowBlur = 12 + Math.sin(glowT * 6) * 4; }
  if (w.fam === 'blade') {
    rr(c, -6, -4, 16, 8, 3); fillInk(c, '#5a3a2a', 2.5);                          // grip
    rr(c, 9, -9, 5, 18, 2); fillInk(c, dark, 2.5);                                // guard
    c.beginPath(); c.moveTo(14, -5); c.lineTo(14 + 52 * L, -3); c.lineTo(22 + 52 * L, 0); c.lineTo(14 + 52 * L, 4); c.lineTo(14, 5); c.closePath(); fillInk(c, col, 2.5);
    c.beginPath(); c.moveTo(18, 0); c.lineTo(10 + 52 * L, 0); c.lineWidth = 2; c.strokeStyle = 'rgba(255,255,255,0.7)'; c.stroke();
  } else if (w.fam === 'axe') {
    rr(c, -8, -3.5, 66 * L, 7, 3); fillInk(c, '#7a5235', 2.5);
    c.beginPath(); c.moveTo(48 * L, -4); c.quadraticCurveTo(54 * L, -26, 70 * L, -24); c.quadraticCurveTo(64 * L, 0, 70 * L, 24); c.quadraticCurveTo(54 * L, 26, 48 * L, 4); c.closePath(); fillInk(c, col, 2.5);
  } else if (w.fam === 'hammer') {
    rr(c, -8, -3.5, 62 * L, 7, 3); fillInk(c, '#7a5235', 2.5);
    rr(c, 46 * L, -17, 22, 34, 5); fillInk(c, col, 2.5);
    rr(c, 49 * L, -17, 6, 34, 2); c.fillStyle = dark; c.fill();
  } else if (w.fam === 'spear') {
    rr(c, -30, -3, 112 * L, 6, 3); fillInk(c, '#7a5235', 2.5);
    c.beginPath(); c.moveTo(80 * L, -8); c.lineTo(104 * L, 0); c.lineTo(80 * L, 8); c.closePath(); fillInk(c, col, 2.5);
  } else if (w.fam === 'ranged') {
    rr(c, -4, 0, 10, 16, 3); fillInk(c, '#3a3a4a', 2.5);                          // grip
    rr(c, -8, -12, 40 + w.tier * 2, 15, 5); fillInk(c, col, 2.5);                  // body
    rr(c, 30 + w.tier * 2, -9, 18, 8, 3); fillInk(c, dark, 2.5);                   // barrel
    c.beginPath(); c.arc(8, -5, 3.5, 0, TAU); c.fillStyle = GLOW(w.tier) ? '#fff' : dark; c.fill();
  }
  c.shadowBlur = 0;
}

/* ---------------- one limb: two segments with round joints ---------------- */
function limb(c, x, y, a1, a2, l1, l2, w, col) {
  const ex = x + Math.cos(a1) * l1, ey = y + Math.sin(a1) * l1, hx = ex + Math.cos(a1 + a2) * l2, hy = ey + Math.sin(a1 + a2) * l2;
  c.beginPath(); c.moveTo(x, y); c.lineTo(ex, ey); c.lineTo(hx, hy);
  c.lineCap = 'round'; c.lineJoin = 'round'; c.lineWidth = w + 6; c.strokeStyle = INK; c.stroke(); c.lineWidth = w; c.strokeStyle = col; c.stroke();
  c.beginPath(); c.arc(ex, ey, w * 0.55, 0, TAU); fillInk(c, shade(col, -0.2), 2.5);
  return { ex, ey, hx, hy, a: a1 + a2 };
}

/* ---------------- the robot ----------------
   bot:  { look: { head, eyes, antenna, c1, c2 }, gear: { weapon, ranged, head, chest, ... } }
   pose: { kind: idle | walk | swing | thrust | shoot | taunt | cast | hit | dead | cheer, p: 0..1 }      */
function drawBot(c, bot, x, y, s, face, pose, t, o = {}) {
  const L = bot.look || {}, g = bot.gear || {}, c1 = L.c1 || '#b9b5cc', c2 = L.c2 || '#2a1450';
  const k = pose && pose.kind || 'idle', p = pose ? pose.p || 0 : 0;
  const w = o.ranged ? C.item(g.ranged) : C.item(g.weapon), rw = C.item(g.ranged);
  c.save(); c.translate(x, y); c.scale(s * face, s);
  if (o.flash) c.filter = `brightness(${1 + o.flash * 2.5})`;           // got hit
  // shadow
  c.save(); c.globalAlpha = 0.25; c.beginPath(); c.ellipse(0, 2, 46, 9, 0, 0, TAU); c.fillStyle = '#000'; c.fill(); c.restore();
  if (k === 'dead') { c.translate(-20, 0); c.rotate(-Math.min(1, p * 1.6) * 1.45); c.translate(20, 0); }
  const bob = k === 'idle' || k === 'taunt' || k === 'cheer' ? Math.sin(t * 3.2 + (o.phase || 0)) * 2.2 : k === 'walk' ? Math.abs(Math.sin(t * 13)) * -4 : 0;
  const lean = k === 'swing' || k === 'thrust' ? Math.sin(p * Math.PI) * 0.12 : k === 'hit' ? -Math.sin(p * Math.PI) * 0.22 : 0;
  c.rotate(lean);
  // ---- legs ----
  const walk = k === 'walk' ? Math.sin(t * 13) * 0.45 : 0, legCol = shade(c1, -0.25);
  for (const [sx, ph] of [[-12, 1], [12, -1]]) {
    const lg = limb(c, sx, -62 + bob, Math.PI / 2 + walk * ph, -walk * ph * 0.5 + (ph > 0 ? 0.08 : -0.08), 32, 30, 12, legCol);
    const ft = matColor(g.feet);
    rr(c, lg.hx - 12, lg.hy - 6, 30, 12, 6); fillInk(c, ft ? ft.color : shade(c1, -0.45), 3);
    if (matColor(g.legs)) { const m = matColor(g.legs); rr(c, lg.ex - 9, lg.ey - 4, 18, 22, 6); fillInk(c, m.color, 2.5); }
  }
  c.translate(0, bob);
  // ---- back arm (shield arm) ----
  const armCol = shade(c1, -0.15), backA = k === 'cast' || k === 'cheer' ? -2.1 + Math.sin(t * 8) * 0.2 : k === 'taunt' ? -0.4 : 1.25 + Math.sin(t * 2) * 0.05;
  const back = limb(c, -16, -116, backA, k === 'cast' || k === 'cheer' ? -0.3 : -0.5, 26, 24, 10, armCol);
  const sh = matColor(g.shield);
  if (sh) {
    c.save(); c.translate(back.hx, back.hy);
    c.beginPath(); c.moveTo(0, -26); c.quadraticCurveTo(22, -24, 20, 0); c.quadraticCurveTo(16, 22, 0, 30); c.quadraticCurveTo(-16, 22, -20, 0); c.quadraticCurveTo(-22, -24, 0, -26); c.closePath();
    fillInk(c, sh.color, 3); c.beginPath(); c.arc(0, 0, 7, 0, TAU); fillInk(c, c2, 2.5); c.restore();
  } else { c.beginPath(); c.arc(back.hx, back.hy, 7, 0, TAU); fillInk(c, shade(c1, -0.3), 2.5); }
  // ---- torso ----
  rr(c, -28, -130, 56, 70, 14); fillInk(c, c1, 3.5);
  rr(c, -28, -86, 56, 9, 3); c.fillStyle = c2; c.fill();                                    // belt stripe
  const ch = matColor(g.chest);
  if (ch) { rr(c, -24, -126, 48, 38, 10); fillInk(c, ch.color, 3); for (const rx of [-16, 16]) { c.beginPath(); c.arc(rx, -118, 2.5, 0, TAU); c.fillStyle = ch.dark; c.fill(); } }
  else { rr(c, -15, -122, 30, 22, 5); fillInk(c, '#1d1245', 2.5); c.fillStyle = '#2ff0c0'; for (let i = 0; i < 3; i++) c.fillRect(-10, -117 + i * 6, 8 + ((i * 7 + Math.floor(t * 2)) % 12), 2.5); }   // little code screen
  // ---- head ----
  c.save(); c.translate(0, -133);
  const tilt = k === 'taunt' ? Math.sin(t * 10) * 0.12 : k === 'hit' ? -0.2 * Math.sin(p * Math.PI) : 0; c.rotate(tilt);
  rr(c, -7, -8, 14, 10, 3); fillInk(c, shade(c1, -0.3), 2.5);                              // neck
  drawHead(c, L, c1, c2, t, k);
  const hm = matColor(g.head);
  if (hm) { c.beginPath(); c.moveTo(-30, -26); c.quadraticCurveTo(-30, -58, 0, -60); c.quadraticCurveTo(30, -58, 30, -26); c.lineTo(34, -22); c.lineTo(-34, -22); c.closePath(); fillInk(c, hm.color, 3); rr(c, -5, -62, 10, 8, 3); fillInk(c, hm.dark, 2.5); }
  c.restore();
  // ---- pauldrons ----
  const am = matColor(g.arms);
  // ---- front arm with the weapon ----
  let a1 = 0.9, a2 = -0.6;
  if (k === 'idle' || k === 'walk') { a1 = 1.0 + Math.sin(t * 2.4) * 0.06; a2 = -1.3; }
  else if (k === 'swing') { const e = p < 0.45 ? p / 0.45 : 1 - (p - 0.45) / 0.55 * 0.4; a1 = -2.3 + e * 3.0; a2 = -0.3; }
  else if (k === 'thrust') { const e = Math.sin(p * Math.PI); a1 = 0.6 - e * 0.6; a2 = -0.9 + e * 0.9; }
  else if (k === 'shoot') { a1 = 0.05 - (p < 0.2 ? p : 0) * 1.2; a2 = -0.05; }
  else if (k === 'taunt') { a1 = 1.6; a2 = -2.6; }
  else if (k === 'cast' || k === 'cheer') { a1 = -1.9 + Math.sin(t * 8 + 1) * 0.2; a2 = 0.2; }
  else if (k === 'hit') { a1 = 1.4; a2 = -0.8; }
  else if (k === 'dead') { a1 = 2.2; a2 = 0.3; }
  const front = limb(c, 16, -116, a1, a2, 26, 24, 10, armCol);
  c.save(); c.translate(front.hx, front.hy); c.rotate(front.a);
  if (k === 'shoot') drawWeapon(c, rw, t); else if (k !== 'cast' && k !== 'cheer') drawWeapon(c, w, t);
  c.beginPath(); c.arc(0, 0, 7.5, 0, TAU); fillInk(c, shade(c1, -0.3), 2.5);              // hand
  c.restore();
  if (am) for (const sx of [-18, 18]) { c.beginPath(); c.ellipse(sx, -120, 15, 11, 0, Math.PI, TAU); c.closePath(); fillInk(c, am.color, 3); }
  // the gun rides on the back while the melee weapon is out
  if (rw && k !== 'shoot' && !o.noBackGun) { c.save(); c.translate(-26, -96); c.rotate(-1.9); c.scale(0.7, 0.7); drawWeapon(c, rw, t); c.restore(); }
  c.restore();
}
function drawHead(c, L, c1, c2, t, k) {
  const hd = L.head || 'box';
  if (hd === 'box') { rr(c, -25, -46, 50, 42, 10); fillInk(c, c1, 3.5); }
  else if (hd === 'dome') { c.beginPath(); c.moveTo(-27, -6); c.lineTo(-27, -26); c.arc(0, -26, 27, Math.PI, TAU); c.lineTo(27, -6); c.closePath(); fillInk(c, c1, 3.5); }
  else if (hd === 'tv') { rr(c, -31, -44, 62, 40, 8); fillInk(c, c1, 3.5); for (const sx of [-1, 1]) { c.beginPath(); c.moveTo(sx * 8, -44); c.lineTo(sx * 18, -60); ink(c, 3); } rr(c, -25, -39, 44, 30, 6); fillInk(c, '#1d1245', 2.5); }
  else if (hd === 'can') { rr(c, -21, -52, 42, 48, 8); fillInk(c, c1, 3.5); for (const yy of [-42, -14]) { c.beginPath(); c.moveTo(-21, yy); c.lineTo(21, yy); c.lineWidth = 2.5; c.strokeStyle = shade(c1, -0.3); c.stroke(); } }
  else { c.beginPath(); c.arc(0, -28, 25, 0, TAU); fillInk(c, c1, 3.5); c.beginPath(); c.arc(-8, -38, 7, 0, TAU); c.fillStyle = 'rgba(255,255,255,0.55)'; c.fill(); }
  if (L.antenna) { const sw = Math.sin(t * 5) * 4; c.beginPath(); c.moveTo(0, hd === 'can' ? -52 : -48); c.quadraticCurveTo(sw, -62, sw * 1.5, -70); ink(c, 3); c.beginPath(); c.arc(sw * 1.5, -72, 5, 0, TAU); fillInk(c, c2, 2.5); }
  // eyes: always look to +x (the way the bot faces)
  const ey = hd === 'tv' ? -24 : hd === 'can' ? -30 : -27, blink = (t % 4) < 0.12;
  const ex = hd === 'tv' ? -3 : 3;
  if ((L.eyes || 'dots') === 'dots') {
    for (const sx of [-10, 10]) { c.beginPath(); c.ellipse(ex + sx, ey, 7, blink ? 1.5 : 8, 0, 0, TAU); fillInk(c, '#fff', 2.5); if (!blink) { c.beginPath(); c.arc(ex + sx + 2.5, ey + 1, 3.5, 0, TAU); c.fillStyle = INK; c.fill(); } }
  } else if (L.eyes === 'visor') {
    rr(c, ex - 19, ey - 6, 38, 12, 6); fillInk(c, c2 === INK ? '#ff5fa2' : c2, 2.5);
    c.globalAlpha = 0.8; c.fillStyle = '#fff'; c.fillRect(ex + 2 + Math.sin(t * 2) * 10, ey - 3, 6, 4); c.globalAlpha = 1;
  } else if (L.eyes === 'cyclops') {
    c.beginPath(); c.arc(ex, ey, blink ? 2 : 11, 0, TAU); fillInk(c, '#fff', 2.5);
    if (!blink) { c.beginPath(); c.arc(ex + 3, ey, 5, 0, TAU); c.fillStyle = '#e04848'; c.fill(); c.beginPath(); c.arc(ex + 4, ey - 1, 2, 0, TAU); c.fillStyle = '#fff'; c.fill(); }
  } else {      // pixel eyes on a little screen
    if (hd !== 'tv') { rr(c, ex - 18, ey - 9, 36, 18, 5); fillInk(c, '#1d1245', 2.5); }
    c.strokeStyle = '#2ff0c0'; c.lineWidth = 3; c.lineCap = 'square';
    for (const sx of [-8, 8]) { c.beginPath(); if (k === 'hit' || k === 'dead') { c.moveTo(ex + sx - 4, ey - 4); c.lineTo(ex + sx + 4, ey + 4); c.moveTo(ex + sx + 4, ey - 4); c.lineTo(ex + sx - 4, ey + 4); } else if (k === 'taunt' || k === 'cheer') { c.moveTo(ex + sx - 4, ey + 2); c.lineTo(ex + sx, ey - 3); c.lineTo(ex + sx + 4, ey + 2); } else { c.moveTo(ex + sx - 3, ey); c.lineTo(ex + sx + 3, ey); } c.stroke(); }
  }
  if (k === 'hit' || k === 'dead') { c.beginPath(); c.moveTo(ex - 6, ey + 14); c.quadraticCurveTo(ex, ey + 10, ex + 6, ey + 14); ink(c, 3); }
}

/* ---------------- the arena ---------------- */
const crowd = [];
function buildCrowd() {
  crowd.length = 0;
  const cols = ['#ff5fa2', '#ffd23f', '#2ee6a6', '#3ec1ff', '#a06bff', '#ff8a3d', '#b9b5cc', '#e04848'];
  for (let row = 0; row < 4; row++) for (let i = 0; i < 34; i++) crowd.push({ row, u: (i + (row % 2) * 0.5) / 33.5, col: cols[(i * 7 + row * 3) % cols.length], ph: Math.random() * 6, sign: Math.random() < 0.06 ? ['GG', '01', '<3', 'K.O.', '++'][(Math.random() * 5) | 0] : null });
}
buildCrowd();
function drawArena(c, W, H, t, hype, floorY) {
  const g = c.createLinearGradient(0, 0, 0, floorY); g.addColorStop(0, '#1b0d36'); g.addColorStop(0.55, '#5a2470'); g.addColorStop(1, '#ff8a5c');
  c.fillStyle = g; c.fillRect(0, 0, W, H);
  // stars + moon
  c.fillStyle = 'rgba(255,255,255,0.6)'; for (let i = 0; i < 40; i++) { const sx = (i * 997 % 1000) / 1000 * W, sy = (i * 571 % 1000) / 1000 * floorY * 0.35; c.globalAlpha = 0.3 + 0.3 * Math.sin(t * 1.5 + i); c.fillRect(sx, sy, 2, 2); } c.globalAlpha = 1;
  // stands: a dark block with rows of little bots
  const top = floorY * 0.34, wallY = floorY * 0.74;
  c.fillStyle = '#2e1650'; c.fillRect(0, top, W, wallY - top);
  const rowH = (wallY - top) / 4.3, cheer = hype / 100;
  for (const b of crowd) {
    const x = b.u * W, base = top + (b.row + 0.9) * rowH, jump = Math.max(0, Math.sin(t * (4 + cheer * 6) + b.ph)) * rowH * (0.08 + cheer * 0.35);
    const sz = rowH * 0.42;
    c.fillStyle = shade(b.col, -0.15 - (3 - b.row) * 0.12); rr(c, x - sz, base - sz * 1.6 - jump, sz * 2, sz * 1.7, sz * 0.45); c.fill();
    c.fillStyle = '#fff'; c.fillRect(x - sz * 0.5, base - sz * 1.1 - jump, sz * 0.3, sz * 0.3); c.fillRect(x + sz * 0.2, base - sz * 1.1 - jump, sz * 0.3, sz * 0.3);
    if (b.sign && cheer > 0.5) { c.fillStyle = '#fff8e8'; rr(c, x - sz * 1.4, base - sz * 3.4 - jump, sz * 2.8, sz * 1.3, 3); c.fill(); c.fillStyle = INK; c.font = `800 ${Math.round(sz * 0.9)}px "JetBrains Mono",monospace`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(b.sign, x, base - sz * 2.75 - jump); }
  }
  // wall with banners and bulbs
  c.fillStyle = '#3a1d63'; c.fillRect(0, wallY, W, floorY - wallY);
  c.fillStyle = INK; c.fillRect(0, wallY - 3, W, 6);
  for (let i = 0; i < 3; i++) {
    const bx = W * (0.17 + i * 0.33), bw = Math.min(170, W * 0.22), bh = (floorY - wallY) * 0.62;
    rr(c, bx - bw / 2, wallY + (floorY - wallY) * 0.18, bw, bh, 8); fillInk(c, ['#ff5fa2', '#ffd23f', '#2ee6a6'][i], 3);
    c.fillStyle = INK; c.font = `800 ${Math.round(bh * 0.42)}px "JetBrains Mono",monospace`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(['arrayl.ist', 'bot.brawl', 'arrayl.ist'][i], bx, wallY + (floorY - wallY) * 0.18 + bh / 2 + 1);
  }
  for (let x = 12; x < W; x += 26) { c.beginPath(); c.arc(x, wallY + 5, 3.5, 0, TAU); c.fillStyle = Math.sin(t * 4 + x * 0.1) > 0.2 - cheer ? '#fff3a0' : '#7a5a2a'; c.fill(); }
  // floodlight cones
  for (const fx of [0.06, 0.94]) {
    const lg = c.createLinearGradient(W * fx, 0, W * 0.5, floorY); lg.addColorStop(0, 'rgba(255,243,160,0.35)'); lg.addColorStop(1, 'rgba(255,243,160,0)');
    c.fillStyle = lg; c.beginPath(); c.moveTo(W * fx, top * 0.4); c.lineTo(W * (fx < 0.5 ? 0.62 : 0.38), floorY); c.lineTo(W * (fx < 0.5 ? 0.18 : 0.82), floorY); c.closePath(); c.fill();
    c.beginPath(); c.arc(W * fx, top * 0.4, 10, 0, TAU); fillInk(c, '#fff3a0', 3);
  }
  // floor: metal plates
  const fg = c.createLinearGradient(0, floorY, 0, H); fg.addColorStop(0, '#8f8aa8'); fg.addColorStop(1, '#4a4466');
  c.fillStyle = fg; c.fillRect(0, floorY, W, H - floorY);
  c.fillStyle = INK; c.fillRect(0, floorY - 2, W, 5);
  c.strokeStyle = 'rgba(42,20,80,0.35)'; c.lineWidth = 2;
  for (let x = 0; x < W; x += 80) { c.beginPath(); c.moveTo(x, floorY); c.lineTo(x - 30, H); c.stroke(); }
  c.fillStyle = 'rgba(42,20,80,0.35)'; for (let x = 20; x < W; x += 80) for (const yy of [0.25, 0.7]) { c.beginPath(); c.arc(x + 20 - yy * 40, floorY + (H - floorY) * yy, 3, 0, TAU); c.fill(); }
}

/* ---------------- effects ---------------- */
const fx = [];
const addFx = f => { if (fx.length < 400) fx.push(f); };
function sparks(x, y, n, col, spd) { for (let i = 0; i < n; i++) { const a = Math.random() * TAU, v = (0.3 + Math.random()) * (spd || 260); addFx({ k: 'spark', x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 120, life: 0.5 + Math.random() * 0.4, t: 0, c: col || '#ffd23f', r: 2 + Math.random() * 3 }); } }
function bolts(x, y, n) { for (let i = 0; i < n; i++) { const a = -Math.PI / 2 + (Math.random() - 0.5) * 2.4, v = 150 + Math.random() * 250; addFx({ k: 'bolt', x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, a: Math.random() * 6, va: (Math.random() - 0.5) * 20, life: 1.2, t: 0, c: ['#b9b5cc', '#8a86a3', '#ffd23f'][i % 3] }); } }
function smoke(x, y, n, col) { for (let i = 0; i < n; i++) addFx({ k: 'smoke', x: x + (Math.random() - 0.5) * 30, y, vx: (Math.random() - 0.5) * 40, vy: -40 - Math.random() * 60, r: 8 + Math.random() * 12, life: 0.9 + Math.random() * 0.6, t: 0, c: col || 'rgba(60,40,80,0.6)' }); }
function text(x, y, s, col, size) { addFx({ k: 'text', x, y, vy: -70, s, c: col || '#fff', size: size || 30, life: 1.2, t: 0 }); }
function ring(x, y, R, col) { addFx({ k: 'ring', x, y, R, c: col, life: 0.5, t: 0 }); }
function lightning(x0, y0, x1, y1) { const pts = []; for (let i = 0; i <= 10; i++) { const k = i / 10; pts.push([x0 + (x1 - x0) * k + (i && i < 10 ? (Math.random() - 0.5) * 40 : 0), y0 + (y1 - y0) * k + (i && i < 10 ? (Math.random() - 0.5) * 30 : 0)]); } addFx({ k: 'zap', pts, life: 0.35, t: 0 }); }
function updateFx(dt) {
  for (let i = fx.length - 1; i >= 0; i--) {
    const f = fx[i]; f.t += dt; if (f.t >= f.life) { fx.splice(i, 1); continue; }
    if (f.k === 'spark' || f.k === 'bolt') { f.vy += 700 * dt; f.x += f.vx * dt; f.y += f.vy * dt; if (f.a !== undefined) f.a += f.va * dt; }
    else if (f.k === 'smoke') { f.x += f.vx * dt; f.y += f.vy * dt; }
    else if (f.k === 'text') { f.y += f.vy * dt; f.vy *= 0.94; }
  }
}
function drawFx(c, floorY) {
  for (const f of fx) {
    const k = f.t / f.life;
    if (f.k === 'spark') { c.globalAlpha = 1 - k; c.fillStyle = f.c; c.beginPath(); c.arc(f.x, Math.min(f.y, floorY), f.r, 0, TAU); c.fill(); }
    else if (f.k === 'bolt') { c.save(); c.globalAlpha = 1 - k * k; c.translate(f.x, Math.min(f.y, floorY - 4)); c.rotate(f.a); rr(c, -6, -3, 12, 6, 2); fillInk(c, f.c, 2); c.restore(); }
    else if (f.k === 'smoke') { c.globalAlpha = (1 - k) * 0.7; c.fillStyle = f.c; c.beginPath(); c.arc(f.x, f.y, f.r * (1 + k), 0, TAU); c.fill(); }
    else if (f.k === 'ring') { c.globalAlpha = 1 - k; c.beginPath(); c.arc(f.x, f.y, f.R * (1 - Math.pow(1 - k, 3)), 0, TAU); c.lineWidth = 8 * (1 - k) + 2; c.strokeStyle = f.c; c.stroke(); }
    else if (f.k === 'zap') { c.globalAlpha = 1 - k; c.beginPath(); f.pts.forEach(([x, y], i) => i ? c.lineTo(x, y) : c.moveTo(x, y)); c.lineWidth = 9; c.strokeStyle = '#7fd6ff'; c.shadowColor = '#7fd6ff'; c.shadowBlur = 18; c.stroke(); c.lineWidth = 3; c.strokeStyle = '#fff'; c.stroke(); c.shadowBlur = 0; }
    else if (f.k === 'text') {
      const sz = f.size * (k < 0.12 ? 0.6 + k / 0.12 * 0.5 : 1.1 - Math.min(0.1, k - 0.12)); c.globalAlpha = k > 0.7 ? 1 - (k - 0.7) / 0.3 : 1;
      c.font = `400 ${sz}px "Lilita One","Fredoka",sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineJoin = 'round'; c.lineWidth = Math.max(4, sz * 0.22); c.strokeStyle = INK; c.strokeText(f.s, f.x, f.y); c.fillStyle = f.c; c.fillText(f.s, f.x, f.y);
    }
    c.globalAlpha = 1;
  }
}
function bubble(c, x, y, textStr, W, flip) {
  c.font = '600 17px Fredoka, sans-serif';
  const maxW = Math.min(260, W * 0.4), words = textStr.split(' '), lines = []; let line = '';
  for (const wd of words) { const tst = line ? line + ' ' + wd : wd; if (c.measureText(tst).width > maxW && line) { lines.push(line); line = wd; } else line = tst; } lines.push(line);
  const bw = Math.max(...lines.map(l => c.measureText(l).width)) + 26, bh = lines.length * 21 + 16;
  let bx = x - bw / 2; bx = Math.max(8, Math.min(W - bw - 8, bx)); const by = y - bh - 16;
  rr(c, bx, by, bw, bh, 14); c.fillStyle = '#fff8e8'; c.fill(); ink(c, 3.5);
  c.beginPath(); const tx = Math.max(bx + 18, Math.min(bx + bw - 18, x)); c.moveTo(tx - 9, by + bh - 2); c.lineTo(tx + (flip ? -6 : 6), by + bh + 14); c.lineTo(tx + 9, by + bh - 2); c.closePath(); c.fillStyle = '#fff8e8'; c.fill(); c.beginPath(); c.moveTo(tx - 9, by + bh); c.lineTo(tx + (flip ? -6 : 6), by + bh + 14); c.lineTo(tx + 9, by + bh); ink(c, 3.5);
  c.fillStyle = INK; c.textAlign = 'left'; c.textBaseline = 'top'; lines.forEach((l, i) => c.fillText(l, bx + 13, by + 9 + i * 21));
}
// a bot alone on a small canvas (shop previews, challenger cards, character creation)
function portrait(cv, bot, o = {}) {
  const dpr = Math.min(window.devicePixelRatio || 1, 2), w = cv.clientWidth || +cv.getAttribute('width'), h = cv.clientHeight || +cv.getAttribute('height');
  if (cv.width !== Math.round(w * dpr)) { cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr); }
  const c = cv.getContext('2d'); c.setTransform(dpr, 0, 0, dpr, 0, 0); c.clearRect(0, 0, w, h);
  drawBot(c, bot, w * (o.x || 0.45), h * 0.93, h / (o.zoom || 215), o.face || 1, o.pose || { kind: 'idle' }, o.t || 0, o);
}

window.BotDraw = { INK, TIER, shade, rr, ink, fillInk, drawBot, drawArena, drawWeapon, portrait, fx, updateFx, drawFx, sparks, bolts, smoke, text, ring, lightning, bubble, buildCrowd };
})();
