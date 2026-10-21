/* bot.brawl town: a side-scrolling street with every building drawn by hand (well, by code).
   Town units: the street is about 3600 long and the ground is at y = 0 (up is negative), scaled to the screen by the caller. */
(function () {
"use strict";
const R = BotDraw, C = BotCore, { INK, rr, ink, fillInk, shade } = R, TAU = Math.PI * 2;

// door = where your bot stands to go in (relative to x). id matches the building handlers in game.js
const BUILDINGS = [
  { id: 'garage',   x: 0,    w: 250, h: 230, door: 160, name: 'Your Garage',     icon: '🏠', sub: 'Your stats, gear and record' },
  { id: 'hardware', x: 310,  w: 270, h: 270, door: 135, name: 'Hardware Store',  icon: '🔧', sub: 'Blades, axes, hammers, spears and guns' },
  { id: 'plating',  x: 640,  w: 260, h: 250, door: 130, name: 'Plating Shop',    icon: '🛡️', sub: 'Armour for every part of you' },
  { id: 'firmware', x: 960,  w: 250, h: 290, door: 125, name: 'Firmware Shop',   icon: '💾', sub: 'Hacks and weapon mods' },
  { id: 'repair',   x: 1270, w: 290, h: 240, door: 110, name: 'Repair Bay',      icon: '🧰', sub: 'Repair kits and backups' },
  { id: 'arena',    x: 1640, w: 620, h: 360, door: 310, name: 'The Arena',       icon: '🏟️', sub: 'Pick a fight. Win gold and experience.' },
  { id: 'hall',     x: 2340, w: 320, h: 330, door: 160, name: 'Tournament Hall', icon: '🏆', sub: 'Three fights in a row, big prizes' },
  { id: 'tower',    x: 2740, w: 220, h: 470, door: 110, name: 'The Mainframe',   icon: '🗼', sub: 'Champions, your evil fork, and R00T' },
  { id: 'junk',     x: 3040, w: 380, h: 200, door: 190, name: 'The Junkyard',    icon: '🗑️', sub: 'Scavenge for scrap, once a day' },
];
const WORLD = { left: -160, right: 3560 };
const byId = {}; for (const b of BUILDINGS) byId[b.id] = b;

/* ---------------- little helpers ---------------- */
function wall(c, x, w, h, col, r = 8) { rr(c, x, -h, w, h + 4, r); fillInk(c, col, 4); }
function windowLit(c, x, y, w, h, on, col) { rr(c, x, y, w, h, 4); fillInk(c, on ? (col || '#ffe9a8') : '#3a2a6a', 3); if (on) { c.fillStyle = 'rgba(255,255,255,0.45)'; c.fillRect(x + 4, y + 4, w * 0.25, h - 8); } }
function door(c, cx, w, h, col) {
  rr(c, cx - w / 2, -h, w, h + 2, 8); fillInk(c, col || '#7a4a2a', 4);
  rr(c, cx - w / 2 + 7, -h + 7, w - 14, h - 7, 5); c.fillStyle = '#ffe9a8'; c.fill();
  const g = c.createLinearGradient(0, -h, 0, 0); g.addColorStop(0, 'rgba(255,200,90,0.0)'); g.addColorStop(1, 'rgba(255,170,60,0.35)'); c.fillStyle = g; c.fill();
}
function sign(c, cx, y, text, bg, fg, glow) {
  c.font = '400 26px "Lilita One", sans-serif'; const w = c.measureText(text).width + 30;
  if (glow) { c.shadowColor = glow; c.shadowBlur = 18; }
  rr(c, cx - w / 2, y - 20, w, 40, 12); fillInk(c, bg, 4); c.shadowBlur = 0;
  c.fillStyle = fg; c.textAlign = 'center'; c.textBaseline = 'middle'; if (glow) { c.shadowColor = glow; c.shadowBlur = 10; } c.fillText(text, cx, y + 1); c.shadowBlur = 0;
}
function awning(c, x, y, w, a, b) {
  const n = Math.max(4, Math.round(w / 34)), sw = w / n;
  for (let i = 0; i < n; i++) { c.beginPath(); c.moveTo(x + i * sw, y); c.lineTo(x + (i + 1) * sw, y); c.lineTo(x + (i + 1) * sw, y + 26); c.quadraticCurveTo(x + (i + 0.5) * sw, y + 40, x + i * sw, y + 26); c.closePath(); c.fillStyle = i % 2 ? b : a; c.fill(); }
  c.beginPath(); c.moveTo(x, y); c.lineTo(x + w, y); c.lineTo(x + w, y + 26); for (let i = n - 1; i >= 0; i--) c.quadraticCurveTo(x + (i + 0.5) * sw, y + 40, x + i * sw, y + 26); c.closePath(); ink(c, 4);
}
function emoji(c, e, x, y, size) { c.font = `${size}px "Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(e, x, y); }
const hash = n => { n = (n * 2654435761) >>> 0; return (n % 1000) / 1000; };

/* ---------------- the buildings ---------------- */
const DRAW = {
  garage(c, b, t, st) {
    wall(c, 0, b.w, 170, '#fff3dc');
    c.beginPath(); c.moveTo(-14, -168); c.lineTo(b.w / 2, -230); c.lineTo(b.w + 14, -168); c.closePath(); fillInk(c, '#e04848', 4);
    rr(c, 90, -126, 140, 126, 6); fillInk(c, '#b9b5cc', 4);                                                  // garage door, half open
    rr(c, 96, -70, 128, 70, 3); c.fillStyle = '#ffe9a8'; c.fill();
    c.strokeStyle = INK; c.lineWidth = 3; for (let y = -120; y < -72; y += 12) { c.beginPath(); c.moveTo(92, y); c.lineTo(228, y); c.stroke(); }
    windowLit(c, 22, -130, 50, 44, true);
    sign(c, b.w / 2, -186, 'GARAGE', '#fff8e8', INK);
    rr(c, 30, -40, 34, 26, 5); fillInk(c, '#3ec1ff', 3); c.beginPath(); c.moveTo(47, -14); c.lineTo(47, 0); ink(c, 4);   // mailbox
  },
  hardware(c, b, t) {
    wall(c, 0, b.w, 230, '#3ec1ff');
    rr(c, -8, -244, b.w + 16, 22, 6); fillInk(c, '#2a7fb8', 4);
    sign(c, b.w / 2, -260, '🔧 HARDWARE', '#ffd23f', INK);
    awning(c, 4, -170, b.w - 8, '#ffd23f', '#fff8e8');
    windowLit(c, 18, -128, 82, 76, true); windowLit(c, b.w - 100, -128, 82, 76, true);
    // weapons in the windows
    for (const [x, id, a] of [[34, 'blade3', -1.1], [70, 'axe2', -1.3], [b.w - 84, 'hammer3', -1.2], [b.w - 48, 'spear2', -1.4]]) { c.save(); c.translate(x, -60); c.rotate(a); c.scale(0.55, 0.55); R.drawWeapon(c, C.item(id), t); c.restore(); }
    door(c, b.door, 64, 104);
  },
  plating(c, b, t) {
    wall(c, 0, b.w, 210, '#b9b5cc');
    c.strokeStyle = 'rgba(42,20,80,0.18)'; c.lineWidth = 2; for (let y = -200; y < -10; y += 22) for (let x = (y / 22) % 2 ? 0 : 20; x < b.w; x += 40) c.strokeRect(x, y, 40, 22);
    rr(c, 190, -270, 34, 64, 4); fillInk(c, '#8a86a3', 4);                                                  // chimney + forge smoke
    for (let i = 0; i < 4; i++) { const k = ((t * 0.4 + i / 4) % 1); c.globalAlpha = 0.5 * (1 - k); c.beginPath(); c.arc(207 + Math.sin(k * 6 + i) * 10, -276 - k * 90, 10 + k * 18, 0, TAU); c.fillStyle = '#d6d0e6'; c.fill(); } c.globalAlpha = 1;
    sign(c, b.w / 2 - 20, -230, '🛡️ PLATING', '#fff8e8', INK);
    windowLit(c, 18, -150, 80, 80, true, '#ffcf8a');
    c.save(); c.translate(58, -110); c.beginPath(); c.moveTo(0, -26); c.quadraticCurveTo(22, -24, 20, 0); c.quadraticCurveTo(16, 22, 0, 30); c.quadraticCurveTo(-16, 22, -20, 0); c.quadraticCurveTo(-22, -24, 0, -26); c.closePath(); fillInk(c, '#8fa3b8', 3); c.restore();
    rr(c, 175, -48, 54, 18, 4); fillInk(c, '#4a4a5a', 3); rr(c, 188, -30, 28, 30, 3); fillInk(c, '#4a4a5a', 3);   // anvil
    door(c, b.door, 60, 100, '#5a3a2a');
  },
  firmware(c, b, t) {
    wall(c, 0, b.w, 250, '#1d1245');
    c.strokeStyle = '#2ff0c0'; c.lineWidth = 3; c.shadowColor = '#2ff0c0'; c.shadowBlur = 12; rr(c, 8, -242, b.w - 16, 236, 8); c.stroke(); c.shadowBlur = 0;
    sign(c, b.w / 2, -272, '💾 FIRMWARE', '#1d1245', '#2ff0c0', '#2ff0c0');
    for (const wx of [20, b.w - 104]) {
      rr(c, wx, -200, 84, 90, 6); fillInk(c, '#0b0620', 3);
      c.fillStyle = '#2ff0c0'; for (let i = 0; i < 7; i++) { const len = 10 + ((i * 13 + Math.floor(t * 3 + wx)) % 50); c.fillRect(wx + 8 + (i % 3) * 6, -192 + i * 11, len, 4); }
    }
    door(c, b.door, 60, 104, '#2a1a5e');
    c.fillStyle = Math.sin(t * 6) > 0 ? '#ff5fa2' : '#5a2a4a'; c.beginPath(); c.arc(b.door, -116, 6, 0, TAU); c.fill();
  },
  repair(c, b, t) {
    wall(c, 0, b.w, 200, '#fff8e8');
    c.fillStyle = '#e04848'; c.fillRect(2, -150, b.w - 4, 16); c.strokeStyle = INK; c.lineWidth = 3; c.strokeRect(2, -150, b.w - 4, 16);
    sign(c, b.w / 2, -222, '🧰 REPAIR BAY', '#e04848', '#fff');
    rr(c, 160, -128, 114, 128, 6); fillInk(c, '#3a2a6a', 4);                                                  // open bay with a robot arm
    c.fillStyle = '#ffe9a8'; c.fillRect(168, -120, 98, 120);
    const a = Math.sin(t * 1.5) * 0.4; c.save(); c.translate(250, -118); c.rotate(0.6 + a); rr(c, -6, 0, 12, 52, 5); fillInk(c, '#ffd23f', 3); c.translate(0, 52); c.rotate(-1.3 - a); rr(c, -5, 0, 10, 40, 4); fillInk(c, '#ffd23f', 3); c.beginPath(); c.arc(0, 42, 6, 0, TAU); fillInk(c, '#8a86a3', 3); c.restore();
    rr(c, 20, -120, 48, 92, 6); fillInk(c, '#2a1450', 3);                                                    // backup server
    for (let i = 0; i < 6; i++) { c.fillStyle = Math.sin(t * 4 + i * 1.7) > 0 ? '#2ee6a6' : '#1a5a4a'; c.fillRect(30, -110 + i * 13, 8, 5); c.fillStyle = '#4a3a8a'; c.fillRect(42, -110 + i * 13, 18, 5); }
    door(c, b.door, 56, 100);
  },
  arena(c, b, t, st) {
    const w = b.w;
    rr(c, 0, -300, w, 304, 26); fillInk(c, '#e9d8b4', 5);
    c.fillStyle = '#d4bf94'; c.fillRect(4, -150, w - 8, 10);
    for (let i = 0; i < 9; i++) { const ax = 26 + i * ((w - 52) / 9); rr(c, ax + 6, -266, (w - 52) / 9 - 12, 92, 30); fillInk(c, '#5a2470', 3); c.fillStyle = 'rgba(255,200,120,0.25)'; c.fill(); }   // upper arches
    for (let i = 0; i < 10; i++) { const ax = 18 + i * ((w - 36) / 10); rr(c, ax + 8, -122, (w - 36) / 10 - 16, 80, 26); fillInk(c, '#5a2470', 3); }
    // the crowd peeking out, bouncing harder when you're famous
    for (let i = 0; i < 9; i++) { const ax = 26 + i * ((w - 52) / 9) + (w - 52) / 18, j = Math.abs(Math.sin(t * 5 + i)) * 6; c.fillStyle = ['#ff5fa2', '#ffd23f', '#2ee6a6', '#3ec1ff', '#a06bff'][i % 5]; rr(c, ax - 12, -218 - j, 24, 20, 7); c.fill(); c.fillStyle = '#fff'; c.fillRect(ax - 6, -212 - j, 4, 4); c.fillRect(ax + 2, -212 - j, 4, 4); }
    // gate
    rr(c, b.door - 70, -150, 140, 152, 60); fillInk(c, '#2a1450', 5);
    c.strokeStyle = '#8a86a3'; c.lineWidth = 5; for (let x = b.door - 54; x <= b.door + 54; x += 18) { c.beginPath(); c.moveTo(x, -120); c.lineTo(x, -40); c.stroke(); }
    c.fillStyle = 'rgba(255,190,90,0.45)'; c.fillRect(b.door - 60, -40, 120, 40);
    // flags
    for (let i = 0; i < 5; i++) { const fx = 40 + i * (w - 80) / 4; c.beginPath(); c.moveTo(fx, -300); c.lineTo(fx, -356); ink(c, 4); const wv = Math.sin(t * 4 + i) * 6; c.beginPath(); c.moveTo(fx, -356); c.quadraticCurveTo(fx + 20, -352 + wv, fx + 40, -346); c.lineTo(fx, -330); c.closePath(); fillInk(c, ['#ff5fa2', '#ffd23f', '#3ec1ff', '#2ee6a6', '#a06bff'][i], 3); }
    sign(c, b.door, -170, '⚔️ ARENA', '#ffd23f', INK);
  },
  hall(c, b, t) {
    const w = b.w;
    rr(c, 10, -250, w - 20, 254, 6); fillInk(c, '#fff3dc', 4);
    c.beginPath(); c.moveTo(-6, -248); c.lineTo(w / 2, -300); c.lineTo(w + 6, -248); c.closePath(); fillInk(c, '#ffd23f', 4);
    rr(c, -4, -42, w + 8, 46, 4); fillInk(c, '#e9d8b4', 4); rr(c, 8, -22, w - 16, 26, 4); fillInk(c, '#d4bf94', 3);   // steps
    for (let i = 0; i < 5; i++) { const px = 26 + i * (w - 52) / 4; rr(c, px - 11, -236, 22, 196, 6); fillInk(c, '#fff8e8', 3); }
    for (const [i, col] of [[0.5, '#ff5fa2'], [1.5, '#3ec1ff'], [2.5, '#2ee6a6'], [3.5, '#a06bff']]) { const bx = 26 + i * (w - 52) / 4; c.beginPath(); c.moveTo(bx - 16, -228); c.lineTo(bx + 16, -228); c.lineTo(bx + 16, -150); c.lineTo(bx, -162); c.lineTo(bx - 16, -150); c.closePath(); fillInk(c, col, 3); }
    // the trophy on the roof
    const tb = Math.sin(t * 2) * 3; c.save(); c.translate(w / 2, -312 + tb);
    c.shadowColor = '#ffd23f'; c.shadowBlur = 20;
    c.beginPath(); c.moveTo(-28, -60); c.lineTo(28, -60); c.quadraticCurveTo(26, -20, 0, -14); c.quadraticCurveTo(-26, -20, -28, -60); c.closePath(); fillInk(c, '#ffd23f', 4); c.shadowBlur = 0;
    for (const s of [-1, 1]) { c.beginPath(); c.arc(s * 30, -48, 10, s > 0 ? -1.6 : 1.6, s > 0 ? 1.6 : 4.7, s < 0); ink(c, 4); }
    rr(c, -6, -16, 12, 12, 2); fillInk(c, '#e0b020', 3); rr(c, -20, -6, 40, 10, 3); fillInk(c, '#8a5a32', 3);
    c.restore();
    sign(c, w / 2, -270, 'TOURNAMENTS', '#2a1450', '#ffd23f');
    door(c, b.door, 70, 110, '#8a5a32');
  },
  tower(c, b, t) {
    const w = b.w;
    rr(c, 20, -440, w - 40, 444, 10); fillInk(c, '#2a1450', 5);
    rr(c, 0, -60, w, 64, 8); fillInk(c, '#3a2a6a', 4);
    for (let row = 0; row < 26; row++) for (let col = 0; col < 6; col++) {
      const on = Math.sin(t * (2 + hash(row * 7 + col) * 5) + row * col) > 0.2; c.fillStyle = on ? ['#2ee6a6', '#3ec1ff', '#ff5fa2', '#ffd23f'][(row + col) % 4] : '#1d1245';
      c.fillRect(38 + col * ((w - 76) / 6), -420 + row * 14, 10, 6);
    }
    c.beginPath(); c.moveTo(w / 2, -440); c.lineTo(w / 2, -500); ink(c, 5);
    c.fillStyle = Math.sin(t * 3) > 0 ? '#ff4040' : '#5a1a1a'; c.shadowColor = '#ff4040'; c.shadowBlur = Math.sin(t * 3) > 0 ? 20 : 0; c.beginPath(); c.arc(w / 2, -504, 8, 0, TAU); c.fill(); c.shadowBlur = 0;
    sign(c, w / 2, -86, 'MAINFRAME', '#ff5fa2', '#fff');
    door(c, b.door, 64, 56, '#1d1245');
  },
  dock(c, b, t) {
    wall(c, 20, b.w - 40, 170, '#ffd23f');
    for (let i = 0; i < 6; i++) { c.fillStyle = i % 2 ? '#2a1450' : '#ffd23f'; c.beginPath(); c.moveTo(20 + i * 35, -170); c.lineTo(20 + i * 35 + 35, -170); c.lineTo(20 + i * 35 + 20, -150); c.lineTo(20 + i * 35 - 15, -150); c.closePath(); c.fill(); }
    // a giant plug with a cable
    c.save(); c.translate(b.w - 30, -200); rr(c, -26, -40, 52, 56, 10); fillInk(c, '#fff8e8', 4); for (const px of [-12, 12]) { rr(c, px - 4, -64, 8, 26, 2); fillInk(c, '#b9b5cc', 3); } c.restore();
    c.beginPath(); c.moveTo(b.w - 30, -184); c.bezierCurveTo(b.w + 40, -140, b.w - 20, -40, b.w + 10, 0); c.lineWidth = 12; c.strokeStyle = INK; c.stroke(); c.lineWidth = 6; c.strokeStyle = '#4a4a5a'; c.stroke();
    // battery meter on the wall
    rr(c, 40, -130, 60, 86, 8); fillInk(c, '#fff8e8', 4); const lv = (t * 0.25) % 1; c.fillStyle = '#2ee6a6'; c.fillRect(48, -52 - 70 * lv, 44, 70 * lv); rr(c, 60, -140, 20, 10, 3); fillInk(c, '#fff8e8', 3);
    emoji(c, '⚡', 70, -88, 30);
    sign(c, b.w / 2 - 10, -196, 'CHARGING', '#2a1450', '#ffd23f');
    door(c, b.door + 20, 60, 100, '#2a1450');
  },
  junk(c, b, t) {
    const w = b.w;
    // crane with a magnet
    c.beginPath(); c.moveTo(40, 0); c.lineTo(40, -210); c.lineTo(200, -210); ink(c, 11); c.beginPath(); c.moveTo(40, 0); c.lineTo(40, -210); c.lineTo(200, -210); c.lineWidth = 6; c.strokeStyle = '#ffd23f'; c.stroke();
    const sw = Math.sin(t * 1.3) * 10; c.beginPath(); c.moveTo(186, -210); c.lineTo(186 + sw, -130); ink(c, 3); rr(c, 164 + sw, -132, 44, 18, 6); fillInk(c, '#e04848', 3);
    // scrap piles
    const pile = (px, ph, seed) => { c.beginPath(); c.moveTo(px - ph * 1.3, 0); for (let i = 0; i <= 8; i++) { const a = Math.PI - i / 8 * Math.PI; c.lineTo(px + Math.cos(a) * ph * 1.3, -Math.sin(a) * ph * (0.8 + hash(seed + i) * 0.4)); } c.closePath(); fillInk(c, '#8a86a3', 4);
      for (let i = 0; i < 6; i++) { const ix = px + (hash(seed * 3 + i) - 0.5) * ph * 1.6, iy = -hash(seed * 5 + i) * ph * 0.6 - 10; c.save(); c.translate(ix, iy); c.rotate(hash(seed + i * 9) * 6); rr(c, -10, -6, 20, 12, 3); fillInk(c, ['#b9b5cc', '#e58b4f', '#6a6a7a', '#c99a5a'][i % 4], 2.5); c.restore(); } };
    pile(150, 80, 3); pile(300, 70, 11);
    rr(c, 220, -34, 46, 34, 4); fillInk(c, '#c99a5a', 3); emoji(c, '💤', 242, -48 - Math.sin(t * 2) * 4, 18);                 // somebody's bed
    // fence
    c.strokeStyle = 'rgba(42,20,80,0.7)'; c.lineWidth = 2; for (let x = 0; x < w; x += 14) { c.beginPath(); c.moveTo(x, -70); c.lineTo(x + 14, -10); c.moveTo(x + 14, -70); c.lineTo(x, -10); c.stroke(); }
    for (let x = 0; x <= w; x += w / 4) { rr(c, x - 4, -80, 8, 82, 3); fillInk(c, '#6a6a7a', 3); }
    sign(c, w / 2 - 40, -104, 'JUNKYARD', '#e58b4f', INK);
  },
};

/* ---------------- background: sky, skyline, street ---------------- */
const SKY = [];
for (let i = 0; i < 70; i++) SKY.push({ x: hash(i * 3 + 1), y: hash(i * 7 + 2) * 0.55, s: 1 + hash(i * 11) * 2 });
function skyline(c, camX, k, W, gy, par, col, seed, maxH) {
  c.fillStyle = col;
  const off = camX * par * k, step = 70 * k;
  for (let i = Math.floor(off / step) - 1; i < (off + W) / step + 1; i++) {
    const h = (0.35 + hash(i * 13 + seed) * 0.65) * maxH * k, x = i * step - off, wid = step * (0.7 + hash(i + seed) * 0.5);
    c.fillRect(x, gy - h, wid, h);
    if (par > 0.3) { c.save(); c.fillStyle = 'rgba(255,233,168,0.5)'; for (let j = 0; j < 6; j++) if (hash(i * 31 + j + seed) > 0.55) c.fillRect(x + 8 * k + (j % 3) * 14 * k, gy - h + 12 * k + Math.floor(j / 3) * 18 * k, 6 * k, 8 * k); c.restore(); }
  }
}
function drawTown(c, st) {
  const { W, H, k, gy, camX, t } = st;
  const g = c.createLinearGradient(0, 0, 0, gy); g.addColorStop(0, '#1b0d36'); g.addColorStop(0.6, '#5a2470'); g.addColorStop(1, '#ff8a5c');
  c.fillStyle = g; c.fillRect(0, 0, W, H);
  for (const s of SKY) { c.globalAlpha = 0.4 + 0.4 * Math.sin(t * 1.3 + s.x * 40); c.fillStyle = '#fff'; c.fillRect(((s.x * W * 1.5 - camX * k * 0.05) % W + W) % W, s.y * gy, s.s, s.s); } c.globalAlpha = 1;
  c.beginPath(); c.arc(W * 0.8, gy * 0.22, 34 * k, 0, TAU); fillInk(c, '#fff3a0', 4); c.beginPath(); c.arc(W * 0.8 - 14 * k, gy * 0.22 - 4 * k, 30 * k, 0, TAU); c.fillStyle = '#3a1858'; c.fill();
  skyline(c, camX, k, W, gy, 0.15, '#3a1d63', 1, 260); skyline(c, camX, k, W, gy, 0.4, '#2e1650', 7, 190);
  // sidewalk + road
  c.fillStyle = '#8f8aa8'; c.fillRect(0, gy, W, 26 * k); c.fillStyle = INK; c.fillRect(0, gy - 2, W, 4); c.fillRect(0, gy + 26 * k, W, 4);
  c.fillStyle = '#3a3456'; c.fillRect(0, gy + 26 * k + 4, W, H); c.fillStyle = '#ffd23f';
  for (let x = -((camX * k) % (90 * k)); x < W; x += 90 * k) c.fillRect(x, gy + 60 * k, 44 * k, 6 * k);
  // the world, in town units
  c.save(); c.translate(-camX * k, gy); c.scale(k, k);
  for (const b of BUILDINGS) {
    if ((b.x + b.w + 80 - camX) * k < 0 || (b.x - 80 - camX) * k > W) continue;
    c.save(); c.translate(b.x, 0);
    if (st.hover === b.id || st.near === b.id) { c.shadowColor = '#fff3a0'; c.shadowBlur = 30; }
    DRAW[b.id](c, b, t, st); c.shadowBlur = 0;
    const badge = st.badges[b.id];
    if (badge) { c.font = '400 20px "Lilita One", sans-serif'; const bw = c.measureText(badge).width + 22, by = -b.h - 46 + Math.sin(t * 4) * 4; rr(c, b.door - bw / 2, by, bw, 32, 16); fillInk(c, '#ff5fa2', 4); c.fillStyle = '#fff'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(badge, b.door, by + 17); }
    c.restore();
  }
  // street lamps
  for (let x = -100; x < WORLD.right; x += 420) {
    if ((x - camX) * k < -60 || (x - camX) * k > W + 60) continue;
    c.beginPath(); c.moveTo(x, 6); c.lineTo(x, -170); c.quadraticCurveTo(x, -190, x + 22, -190); ink(c, 8); c.beginPath(); c.moveTo(x, 6); c.lineTo(x, -170); c.quadraticCurveTo(x, -190, x + 22, -190); c.lineWidth = 4; c.strokeStyle = '#6a6a7a'; c.stroke();
    const lg = c.createRadialGradient(x + 24, -180, 4, x + 24, -120, 130); lg.addColorStop(0, 'rgba(255,243,160,0.55)'); lg.addColorStop(1, 'rgba(255,243,160,0)'); c.fillStyle = lg; c.beginPath(); c.moveTo(x + 14, -182); c.lineTo(x + 34, -182); c.lineTo(x + 100, 0); c.lineTo(x - 52, 0); c.closePath(); c.fill();
    c.beginPath(); c.arc(x + 24, -184, 8, 0, TAU); fillInk(c, '#fff3a0', 3);
  }
  // people (well, robots)
  for (const n of st.npcs) R.drawBot(c, n.bot, n.x, 14, 0.5, n.face, { kind: n.moving ? 'walk' : 'idle' }, t + n.ph, { phase: n.ph, noBackGun: true });
  R.drawBot(c, st.bot, st.botX, 22, 0.78, st.botFace, { kind: st.botMoving ? 'walk' : 'idle' }, t, {});
  c.restore();
}
// which building is at a screen point (or null)
function hit(st, sx, sy) {
  const wx = sx / st.k + st.camX, wy = (sy - st.gy) / st.k;
  for (const b of BUILDINGS) if (wx >= b.x && wx <= b.x + b.w && wy <= 10 && wy >= -b.h - 60) return b;
  return null;
}
window.BotTown = { BUILDINGS, WORLD, byId, drawTown, hit };
})();
