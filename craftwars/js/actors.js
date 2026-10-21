/* craft.wars: everyone on stage: guns, the kids, Rivet, the robots, health bars and shots.
   Every js/ file is a plain script sharing one top-level scope; index.html loads them in order. */
"use strict";
/* ---------------- the big guns: whoever's turn it is hefts one ---------------- */
// where a free arm points: a raised pose (above about 57 degrees, for cheering or shouting) waves; anything else rests by the side
const armPose = (ang, t, seed) => ang > 1.0 ? ang + Math.sin(t * 9 + (seed || 0)) * 0.18 : -1.3 + Math.sin(t * 2 + (seed || 0)) * 0.06;
const GUN_COL = { sprocket: '#ff4d5e', widget: '#ff8ac0', gizmo: '#2ee6a6', kai: '#ff8a3d', gran: '#b98ad8' };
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

/* ---------------- the crew (and their parents): big round heads, googly eyes, and one metal ear-bolt ---------------- */
const KIDS = {
  sprocket: { skin: '#ecd08a', suit: '#3b47c4', cape: '#ff4d5e', bald: true, brows: true },
  widget:   { skin: '#ecd896', baby: true, curl: true, tooth: 1 },
  gizmo:    { skin: '#6b4a2b', curls: true, shorts: '#3b47c4', tooth: 1 },
  dad:      { skin: '#d9b98a', suit: '#6a7290', adult: true, bald: true, stache: true },
  mom:      { skin: '#ecc9a0', suit: '#ff8ac0', adult: true, bun: true },
  kai:      { skin: '#f2d0a4', fringe: true, shorts: '#ff8a3d', tooth: 1 },
  gran:     { skin: '#efcfae', suit: '#b98ad8', adult: true, bun: true, hair: '#e6e2f0', specs: true, pearls: true },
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
  if (K.bun) { c.beginPath(); c.arc(hx - 0.14, hy + hr + 0.02, 0.14, 0, 6.3); c.fillStyle = K.hair || '#7a4a2a'; c.fill(); st(lw); }
  c.beginPath(); c.arc(hx, hy, hr, 0, 6.3); c.fillStyle = skin; c.fill(); st(lw);
  if (K.bun) { c.save(); c.beginPath(); c.arc(hx, hy, hr, 0, 6.3); c.clip(); c.fillStyle = K.hair || '#7a4a2a'; c.beginPath(); c.ellipse(hx - 0.05, hy + hr * 0.8, hr * 1.05, hr * 0.42, 0, 0, 6.3); c.fill(); c.restore(); c.beginPath(); c.arc(hx, hy, hr, 0, 6.3); st(lw); }
  c.beginPath(); c.arc(hx - hr * 0.92, hy - 0.03, 0.075, 0, 6.3); c.fillStyle = '#b9b5cc'; c.fill(); st(lw * 0.7);
  c.beginPath(); c.moveTo(hx - hr * 0.92 - 0.04, hy - 0.03); c.lineTo(hx - hr * 0.92 + 0.04, hy - 0.03); c.moveTo(hx - hr * 0.92, hy - 0.07); c.lineTo(hx - hr * 0.92, hy + 0.01); st(lw * 0.45);
  if (K.adult) { const sw = Math.sin(t * 3 + (o.seed || 0)) * 0.04; c.beginPath(); c.moveTo(hx - 0.1, hy + hr - 0.02); c.lineTo(hx - 0.14 + sw, hy + hr + 0.2); st(lw * 0.8); c.beginPath(); c.arc(hx - 0.14 + sw, hy + hr + 0.24, 0.05, 0, 6.3); c.fillStyle = '#ffd23f'; c.fill(); st(lw * 0.6); }
  // straight black hair with a fringe across the forehead, and a tuft on top
  if (K.fringe) {
    c.save(); c.beginPath(); c.arc(hx, hy, hr, 0, 6.3); c.clip(); c.fillStyle = '#1a1210'; c.beginPath(); c.moveTo(hx - hr - 0.05, hy - 0.02);
    for (let i = 0; i <= 6; i++) c.lineTo(hx - hr + i * hr / 3, hy + (i % 2 ? 0.2 : 0.25));
    c.lineTo(hx + hr + 0.05, hy + 0.12); c.lineTo(hx + hr + 0.05, hy + hr + 0.1); c.lineTo(hx - hr - 0.05, hy + hr + 0.1); c.closePath(); c.fill(); c.restore();
    c.beginPath(); c.arc(hx, hy, hr, 0, 6.3); st(lw);
    c.beginPath(); c.moveTo(hx - 0.04, hy + hr - 0.02); c.quadraticCurveTo(hx - 0.02, hy + hr + 0.14, hx + 0.1, hy + hr + 0.12); c.quadraticCurveTo(hx + 0.02, hy + hr + 0.08, hx + 0.04, hy + hr - 0.02); c.fillStyle = '#1a1210'; c.fill(); st(lw * 0.6);
  }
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
  // Granny's round specs and her pearls
  if (K.specs) { c.beginPath(); for (const ex of [0.04, 0.24]) { c.moveTo(hx + ex + 0.13, hy + 0.05); c.arc(hx + ex, hy + 0.05, 0.13, 0, 6.3); } c.moveTo(hx + 0.11, hy + 0.08); c.lineTo(hx + 0.17, hy + 0.08); st(lw * 0.9); }
  if (K.pearls) { c.fillStyle = '#fff8e8'; for (let i = 0; i < 5; i++) { c.beginPath(); c.arc(-0.14 + i * 0.07, 0.68 - Math.sin(i / 4 * Math.PI) * 0.06, 0.035, 0, 6.3); c.fill(); st(lw * 0.4); } }
  if (K.stache) { c.beginPath(); c.ellipse(hx + 0.16, hy - 0.15, 0.14, 0.05, 0, 0, 6.3); c.fillStyle = '#5a3a2a'; c.fill(); st(lw * 0.6); }
  c.beginPath(); if (o.mood === 2 || o.shout) c.ellipse(hx + 0.16, hy - 0.2, 0.05, 0.06, 0, 0, 6.3); else { c.moveTo(hx + 0.1, hy - 0.2); c.lineTo(hx + 0.2, hy - 0.2); } st(lw * 0.7);
  if (K.tooth && !o.shout) { c.fillStyle = '#ffffff'; c.fillRect(hx + 0.12, hy - 0.27, 0.05, 0.06); c.strokeStyle = INK; c.lineWidth = lw * 0.4; c.strokeRect(hx + 0.12, hy - 0.27, 0.05, 0.06); }
  // the free arm (no gun): hanging down by their side, or waving when the pose is raised
  const sleeve = K.suit && k !== 'mom' ? suit : skin;
  if (o.gun) gunInHands(c, k, true, o, { x: 0.16, y: 0.48 }, sleeve, skin, lw);
  else if (!o.noArm) {
    const aa = armPose(ang, t, o.seed), sx = 0.16, sy = 0.48, L = 0.36, ax = sx + Math.cos(aa) * L, ay = sy + Math.sin(aa) * L;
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
  const bodyCol = o.flash ? '#ffffff' : col, look = boss ? o.look || 'admiral' : null, wpn = o.weapon || def.weapon;
  const armor = o.armor === undefined ? 2 : o.armor;
  // the Kraken King's tentacles curl out from under him
  if (look === 'kraken') for (let i = 0; i < 6; i++) {
    const sd = i % 2 ? 1 : -1, n = (i >> 1) + 1, w = Math.sin(t * 2.2 + i * 1.3) * 0.12;
    c.beginPath(); c.moveTo(sd * 0.2, 0.15); c.bezierCurveTo(sd * (0.45 + n * 0.12), 0.3 + n * 0.08 + w, sd * (0.6 + n * 0.18), -0.05 + w, sd * (0.7 + n * 0.2) + w * 0.4, 0.22 + n * 0.12 + w);
    c.lineWidth = 0.16 - n * 0.02 + lw * 2; c.strokeStyle = INK; c.stroke(); c.lineWidth = 0.16 - n * 0.02; c.strokeStyle = shadeHex(col, -0.1); c.stroke();
    c.fillStyle = '#ffd6f0'; for (let j = 1; j <= 2; j++) { c.beginPath(); c.arc(sd * (0.38 + n * 0.1 + j * 0.1), 0.22 + n * 0.04 + w * 0.5, 0.025, 0, 6.3); c.fill(); }
  }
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
  else if (k === 'gunner') { c.fillStyle = '#ffd23f'; for (const dx of [-0.16, 0.16]) { c.beginPath(); c.arc(dx, by0 + 0.12, 0.04, 0, 6.3); c.fill(); } c.fillStyle = 'rgba(42,20,80,0.5)'; c.fillRect(-bw, by0 + 0.24, bw * 2, 0.06); }
  else if (k === 'zapper') { c.beginPath(); c.moveTo(-0.08, by0 + 0.34); c.lineTo(0.02, by0 + 0.2); c.lineTo(-0.04, by0 + 0.2); c.lineTo(0.06, by0 + 0.04); c.strokeStyle = '#2a1450'; c.lineWidth = 0.04; c.stroke(); }
  // shoulder armour: a boss loses one plate at two thirds health and the other at one third
  if (heavy || boss) for (const s of [-1, 1]) {
    if (boss && (s < 0 ? armor < 2 : armor < 1)) { c.fillStyle = '#4a4a5e'; c.beginPath(); c.arc(s * (bw + 0.02), by1 - 0.09, 0.05, 0, 6.3); c.fill(); continue; }
    rrect(c, s * (bw + 0.02) - 0.13, by1 - 0.2, 0.26, 0.22, 0.08); c.fillStyle = boss ? '#ffd23f' : '#b9b5cc'; c.fill(); st(lw);
  }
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
  else if (k === 'gunner') {
    // a little bicorne hat with a cockade
    c.beginPath(); c.moveTo(-hw - 0.1, hy1 + 0.02); c.quadraticCurveTo(-0.1, hy1 + 0.34, 0, hy1 + 0.3); c.quadraticCurveTo(0.1, hy1 + 0.34, hw + 0.1, hy1 + 0.02); c.closePath(); c.fillStyle = '#1d1236'; c.fill(); st(lw * 0.8);
    c.beginPath(); c.arc(0.04, hy1 + 0.14, 0.05, 0, 6.3); c.fillStyle = '#ff5f6f'; c.fill();
  }
  else if (k === 'zapper') {
    // a tesla coil on its head, crackling
    c.fillStyle = '#b9b5cc'; c.fillRect(-0.04, hy1, 0.08, 0.16);
    for (let i = 0; i < 3; i++) { c.beginPath(); c.ellipse(0, hy1 + 0.05 + i * 0.05, 0.1 - i * 0.02, 0.025, 0, 0, 6.3); c.fillStyle = '#e6a020'; c.fill(); st(lw * 0.5); }
    c.beginPath(); c.arc(0, hy1 + 0.22, 0.07, 0, 6.3); c.fillStyle = '#7ff6ff'; c.fill(); st(lw * 0.6);
    if (Math.sin(t * 13 + (o.seed || 0)) > 0.2) { c.beginPath(); c.moveTo(0.05, hy1 + 0.24); c.lineTo(0.16, hy1 + 0.3); c.lineTo(0.12, hy1 + 0.36); c.lineTo(0.24, hy1 + 0.42); c.moveTo(-0.05, hy1 + 0.24); c.lineTo(-0.15, hy1 + 0.34); c.lineTo(-0.1, hy1 + 0.38); c.strokeStyle = '#bffcff'; c.lineWidth = 0.025; c.stroke(); }
  }
  else if (look === 'frost') {
    // icicles hanging off the chin, a fluffy fur hat with a bobble
    c.fillStyle = '#e8f6ff'; for (let i = 0; i < 6; i++) { c.beginPath(); c.moveTo(-0.24 + i * 0.1, hy0 + 0.04); c.lineTo(-0.2 + i * 0.1, hy0 - 0.12 - (i % 2) * 0.06); c.lineTo(-0.16 + i * 0.1, hy0 + 0.04); c.closePath(); c.fill(); st(lw * 0.5); }
    rrect(c, -hw - 0.04, hy1 - 0.02, hw * 2 + 0.08, 0.34, 0.12); c.fillStyle = '#3e7ab8'; c.fill(); st(lw);
    rrect(c, -hw - 0.1, hy1 - 0.06, hw * 2 + 0.2, 0.14, 0.07); c.fillStyle = '#ffffff'; c.fill(); st(lw * 0.8);
    c.beginPath(); c.arc(0, hy1 + 0.36, 0.08, 0, 6.3); c.fillStyle = '#ffffff'; c.fill(); st(lw * 0.7);
  }
  else if (look === 'magma') {
    // a horned helmet with a flame plume
    c.beginPath(); c.arc(0, hy1 - 0.02, hw + 0.04, Math.PI, 0); c.fillStyle = '#3a2430'; c.fill(); st(lw);
    for (const sd of [-1, 1]) { c.beginPath(); c.moveTo(sd * (hw - 0.02), hy1 + 0.06); c.quadraticCurveTo(sd * (hw + 0.26), hy1 + 0.1, sd * (hw + 0.2), hy1 + 0.36); c.quadraticCurveTo(sd * (hw + 0.08), hy1 + 0.18, sd * (hw - 0.12), hy1 + 0.16); c.closePath(); c.fillStyle = '#fff1d0'; c.fill(); st(lw * 0.8); }
    const fl = Math.sin(t * 14) * 0.03;
    c.beginPath(); c.moveTo(-0.12, hy1 + hw - 0.04); c.quadraticCurveTo(-0.14, hy1 + hw + 0.24 + fl, 0.02, hy1 + hw + 0.36 - fl); c.quadraticCurveTo(0.02, hy1 + hw + 0.18, 0.14, hy1 + hw + 0.28 + fl); c.quadraticCurveTo(0.14, hy1 + hw + 0.06, 0.12, hy1 + hw - 0.04); c.closePath();
    c.fillStyle = '#ffb03f'; c.fill(); st(lw * 0.7);
  }
  else if (look === 'kraken') {
    // a golden crown with three jewels
    c.beginPath(); c.moveTo(-hw, hy1 - 0.02); c.lineTo(-hw, hy1 + 0.24); c.lineTo(-hw * 0.5, hy1 + 0.1); c.lineTo(0, hy1 + 0.3); c.lineTo(hw * 0.5, hy1 + 0.1); c.lineTo(hw, hy1 + 0.24); c.lineTo(hw, hy1 - 0.02); c.closePath(); c.fillStyle = '#ffd23f'; c.fill(); st(lw);
    for (const [dx, cc] of [[-hw * 0.5, '#2ee6a6'], [0, '#ff5f6f'], [hw * 0.5, '#3ec1ff']]) { c.beginPath(); c.arc(dx, hy1 + 0.06, 0.045, 0, 6.3); c.fillStyle = cc; c.fill(); st(lw * 0.4); }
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
  // the front arm, holding whatever it throws: down by its side unless the pose is raised
  const aa = armPose(ang, t, o.seed), sx0 = bw * 0.6, sy0 = by1 - 0.14, L = 0.42, ax = sx0 + Math.cos(aa) * L, ay = sy0 + Math.sin(aa) * L;
  c.beginPath(); c.moveTo(sx0, sy0); c.lineTo(ax, ay); st(0.15); c.beginPath(); c.moveTo(sx0, sy0); c.lineTo(ax, ay); st(0.08, shadeHex(col, -0.1));
  c.save(); c.translate(ax, ay); c.rotate(aa);
  if (crew) { rrect(c, -0.04, -0.08, 0.28, 0.16, 0.05); c.fillStyle = '#b9b5cc'; c.fill(); st(lw * 0.8); c.fillStyle = col; c.fillRect(0.12, -0.08, 0.05, 0.16); c.beginPath(); c.arc(0.25, 0, 0.05, 0, 6.3); c.fillStyle = INK; c.fill(); }
  else if (wpn === 'missile' || wpn === 'ink') { rrect(c, -0.05, -0.12, 0.34, 0.24, 0.06); c.fillStyle = '#4a4a5e'; c.fill(); st(lw * 0.8); c.fillStyle = '#ff5f6f'; c.beginPath(); c.arc(0.27, 0, 0.06, 0, 6.3); c.fill(); }
  else if (wpn === 'bomb') { c.beginPath(); c.arc(0.08, 0, 0.1, 0, 6.3); c.fillStyle = look === 'frost' ? '#ffffff' : '#2a2a3a'; c.fill(); st(lw * 0.7); }
  else if (wpn === 'cannon') { rrect(c, -0.04, -0.1, 0.36, 0.2, 0.04); c.fillStyle = '#2a2a3a'; c.fill(); st(lw * 0.8); c.fillStyle = '#d9a440'; c.fillRect(0.24, -0.11, 0.05, 0.22); }
  else if (wpn === 'zap') { rrect(c, -0.04, -0.06, 0.24, 0.12, 0.04); c.fillStyle = '#e6a020'; c.fill(); st(lw * 0.8); c.beginPath(); c.arc(0.24, 0, 0.06, 0, 6.3); c.fillStyle = '#7ff6ff'; c.fill(); }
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
  drawBotShape(c, b.k, { t, ang, happy: b.k === 'rivet' && G.petHappy > 0, gun: armed, lit: armed && sim.state === 'think', recoil: clamp(1 - (G.time - (b.recoilT === undefined ? -9 : b.recoilT)) / 0.3, 0, 1), lw: lineW() / (z * s), flash: hit > 0.5, mood: b.hp / b.max < 0.3 ? 2 : 0, blink: ((t + b.id * 0.73) % 3.7) < 0.12, seed: b.id, spin: air, walk: air || !!b.walk,
    col: b.col, look: b.look, weapon: b.weapon, armor: b.hp / b.max > 2 / 3 ? 2 : b.hp / b.max > 1 / 3 ? 1 : 0 });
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
  } else if (type === 'charge') {
    // a sticky puck with an antenna and a light that blinks faster as it is about to go
    const on = Math.sin(t * (o.left !== undefined && o.left < 2 ? 40 : 14)) > 0;
    c.beginPath(); c.moveTo(r * 0.1, r * 0.55); c.lineTo(r * 0.5, r * 1.35); st(lw * 0.8); c.beginPath(); c.arc(r * 0.5, r * 1.4, r * 0.16, 0, 6.3); c.fillStyle = on ? '#ff5f6f' : '#7a2030'; c.fill(); st(lw * 0.5);
    rrect(c, -r, -r * 0.6, r * 2, r * 1.2, r * 0.4); c.fillStyle = '#ffb03f'; c.fill(); st(lw);
    c.fillStyle = INK; c.fillRect(-r, -r * 0.1, r * 2, r * 0.2);
    c.beginPath(); c.arc(0, 0, r * 0.32, 0, 6.3); c.fillStyle = on ? '#fff3a0' : '#3a2a40'; c.fill(); st(lw * 0.6);
    if (o.stuck) { c.fillStyle = '#7ff6c8'; for (const sd of [-1, 1]) { c.beginPath(); c.arc(sd * r * 0.9, -r * 0.7, r * 0.18, 0, 6.3); c.fill(); } }
  } else if (type === 'cluster' || type === 'bomblet') {
    const g = c.createRadialGradient(-r * 0.3, r * 0.3, r * 0.1, 0, 0, r); g.addColorStop(0, '#d9c0ff'); g.addColorStop(1, '#6a3ac8');
    c.save(); c.rotate(o.spin || 0); c.beginPath(); c.arc(0, 0, r, 0, 6.3); c.fillStyle = g; c.fill(); st(lw);
    if (type === 'cluster') { c.fillStyle = '#ffd23f'; for (let i = 0; i < 5; i++) { const a = i * 1.257; c.beginPath(); c.arc(Math.cos(a) * r * 0.55, Math.sin(a) * r * 0.55, r * 0.17, 0, 6.3); c.fill(); st(lw * 0.5); } }
    else { c.fillStyle = '#ffd23f'; c.beginPath(); c.arc(0, 0, r * 0.35, 0, 6.3); c.fill(); }
    c.restore();
  } else if (type === 'cannon') {
    const g = c.createRadialGradient(-r * 0.35, r * 0.35, r * 0.05, 0, 0, r); g.addColorStop(0, '#8a8aa6'); g.addColorStop(1, '#1a1a2a');
    c.beginPath(); c.arc(0, 0, r, 0, 6.3); c.fillStyle = g; c.fill(); st(lw);
    c.beginPath(); c.arc(-r * 0.35, r * 0.35, r * 0.18, 0, 6.3); c.fillStyle = 'rgba(255,255,255,0.6)'; c.fill();
  } else if (type === 'zap') {
    // a fizzing ball of lightning
    c.globalAlpha = 0.35; c.beginPath(); c.arc(0, 0, r * 2.2, 0, 6.3); c.fillStyle = '#7ff6ff'; c.fill(); c.globalAlpha = 1;
    c.beginPath(); for (let i = 0; i < 8; i++) { const a = i * 0.785 + t * 20, rr = i % 2 ? r * 0.6 : r * 1.5; c.lineTo(Math.cos(a) * rr, Math.sin(a) * rr); } c.closePath(); c.fillStyle = '#e8fdff'; c.fill(); st(lw * 0.7);
  } else if (type === 'ink') {
    const wob = Math.sin(t * 12) * 0.08;
    c.beginPath(); c.ellipse(0, 0, r * (1 + wob), r * (1 - wob), 0, 0, 6.3); c.fillStyle = '#3a1a5a'; c.fill(); st(lw);
    c.beginPath(); c.arc(-r * 0.3, r * 0.3, r * 0.22, 0, 6.3); c.fillStyle = '#a07ae8'; c.fill();
    for (const sd of [-1, 1]) { c.beginPath(); c.arc(sd * r * 0.6, -r * 1.0, r * 0.2, 0, 6.3); c.fillStyle = '#3a1a5a'; c.fill(); }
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
  drawShotShape(c, s.type, s.def.r * (fly ? 1 : 1.15), t, { lw: lineW() / z, spin: s.stuck ? 0 : -s.t * s.vx * 0.9, fuse: s.fuse >= 0, fuseLeft: s.fuse, stuck: !!s.stuck, left: s.def.wait ? s.def.wait - s.t : undefined });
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
