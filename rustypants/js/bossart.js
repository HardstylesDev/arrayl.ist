/* rusty.pants: drawing the bosses, their junk and shockwaves, bounce pads, and the hub's chapter doors.
   Every js/ file is a plain script sharing one top-level scope; index.html loads them in order. */
"use strict";
function ink(g, w) { g.strokeStyle = INK; g.lineWidth = w || 4; g.lineJoin = 'round'; g.lineCap = 'round'; g.stroke(); }
function fillInk(g, col, w) { g.fillStyle = col; g.fill(); ink(g, w); }
function dizzy(g, x, y, t) { for (let i = 0; i < 3; i++) { const a = t * 5 + i * 2.1; g.save(); g.translate(x + Math.cos(a) * 34, y + Math.sin(a) * 9); g.fillStyle = '#ffd23f'; g.beginPath(); for (let k = 0; k < 10; k++) { const r = k % 2 ? 4 : 9, aa = k / 10 * TAU; g.lineTo(Math.cos(aa) * r, Math.sin(aa) * r); } g.closePath(); g.fill(); ink(g, 2); g.restore(); } }

/* ---------------- Mower Max: a grumpy ride-on mower ---------------- */
function drawMower(g, f, t) {
  const shake = f.st === 'rev' ? Math.sin(t * 80) * 3 : 0, flash = f.flash > 0;
  g.save(); g.translate(f.x + shake, f.y); g.scale(f.face, 1);
  // wheels
  for (const [wx, r] of [[-62, 34], [66, 24]]) { g.save(); g.translate(wx, -r); g.rotate(f.st === 'charge' ? t * 30 : 0); g.beginPath(); g.arc(0, 0, r, 0, TAU); fillInk(g, '#2b2632'); g.beginPath(); g.arc(0, 0, r * 0.45, 0, TAU); fillInk(g, '#8a8296', 3); g.beginPath(); g.moveTo(-r * 0.4, 0); g.lineTo(r * 0.4, 0); ink(g, 3); g.restore(); }
  // the deck and the blade housing in front
  g.beginPath(); g.moveTo(-95, -40); g.lineTo(80, -40); g.lineTo(100, -14); g.lineTo(-95, -14); g.closePath(); fillInk(g, flash ? '#fff' : '#3fae5a');
  g.save(); g.translate(92, -16); g.rotate(f.st === 'charge' || f.st === 'rev' ? t * 40 : t * 3);
  for (let i = 0; i < 6; i++) { g.rotate(TAU / 6); g.beginPath(); g.moveTo(0, 0); g.lineTo(22, -5); g.lineTo(24, 3); g.closePath(); fillInk(g, '#d8d6e0', 2); }
  g.restore();
  // the body, a big grille face and the hatch on top
  g.beginPath(); g.moveTo(-80, -40); g.lineTo(-70, -104); g.lineTo(40, -104); g.lineTo(70, -40); g.closePath(); fillInk(g, flash ? '#fff' : '#5cc84c');
  g.fillStyle = '#2b2632'; roundRect(g, 18, -88, 44, 34, 6); g.fill(); ink(g, 3);
  g.strokeStyle = '#8a8296'; g.lineWidth = 2; for (let i = 0; i < 4; i++) { g.beginPath(); g.moveTo(22 + i * 10, -84); g.lineTo(22 + i * 10, -58); g.stroke(); }
  const angry = f.st === 'rev' || f.st === 'charge';
  for (const ex of [26, 48]) { g.fillStyle = f.st === 'dazed' ? '#fff' : '#ff3a3a'; g.beginPath(); g.arc(ex, -96, 6, 0, TAU); g.fill(); ink(g, 2.5); }
  if (angry) { g.beginPath(); g.moveTo(18, -108); g.lineTo(34, -100); g.moveTo(56, -108); g.lineTo(40, -100); ink(g, 4); }
  // exhaust stack
  g.fillStyle = '#8a8296'; g.fillRect(-64, -132, 14, 30); g.strokeRect(-64, -132, 14, 30);
  if (f.st === 'rev' || f.st === 'charge') { g.fillStyle = 'rgba(80,70,90,.5)'; for (let i = 0; i < 3; i++) { g.beginPath(); g.arc(-57 - i * 10, -140 - i * 14 - (t * 60 % 14), 7 + i * 3, 0, TAU); g.fill(); } }
  // the hatch: flips open when dazed, showing the core
  g.save(); g.translate(-30, -104);
  if (f.st === 'dazed') { g.rotate(-1.1); }
  g.fillStyle = '#3fae5a'; g.fillRect(-26, -8, 56, 8); g.strokeRect(-26, -8, 56, 8); g.restore();
  if (f.st === 'dazed') { const p = 0.6 + Math.sin(t * 10) * 0.4; g.fillStyle = `rgba(255,220,60,${0.4 + p * 0.4})`; g.beginPath(); g.arc(-2, -104, 18, Math.PI, 0); g.fill(); g.fillStyle = '#fff6b0'; g.beginPath(); g.arc(-2, -104, 9, Math.PI, 0); g.fill(); }
  g.restore();
  if (f.st === 'dazed') dizzy(g, f.x, f.y - 150, t);
}
/* ---------------- The Junk King: a crowned magnet on a crane ---------------- */
function drawMagnet(g, f, t, s) {
  const x0 = f.ax0, x1 = f.ax1, ry = f.rail;
  g.fillStyle = '#5a5468'; g.fillRect(x0, ry - 14, x1 - x0, 20); g.strokeStyle = INK; g.lineWidth = 4; g.strokeRect(x0, ry - 14, x1 - x0, 20);
  g.fillStyle = '#ffd23f'; for (let x = x0 + 10; x < x1; x += 40) g.fillRect(x, ry - 10, 18, 12);
  // trolley and cable
  g.fillStyle = '#3a3448'; roundRect(g, f.x - 34, ry - 2, 68, 26, 6); g.fill(); ink(g, 3);
  g.beginPath(); g.moveTo(f.x, ry + 24); g.lineTo(f.x, f.my - 40); g.setLineDash([8, 5]); ink(g, 5); g.setLineDash([]);
  const shake = f.st === 'aim' ? Math.sin(t * 70) * 3 : 0;
  g.save(); g.translate(f.x + shake, f.my);
  // the horseshoe magnet
  g.beginPath(); g.moveTo(-62, 36); g.lineTo(-62, -6); g.arc(0, -6, 62, Math.PI, 0); g.lineTo(62, 36); g.lineTo(30, 36); g.lineTo(30, -6); g.arc(0, -6, 30, 0, Math.PI, true); g.lineTo(-30, 36); g.closePath();
  fillInk(g, f.flash > 0 ? '#fff' : '#e8403a', 4);
  g.fillStyle = '#d8d6e0'; g.fillRect(-62, 22, 32, 14); g.fillRect(30, 22, 32, 14); g.strokeRect(-62, 22, 32, 14); g.strokeRect(30, 22, 32, 14);
  // a crown and a face
  g.beginPath(); g.moveTo(-34, -64); g.lineTo(-30, -92); g.lineTo(-14, -74); g.lineTo(0, -98); g.lineTo(14, -74); g.lineTo(30, -92); g.lineTo(34, -64); g.closePath(); fillInk(g, '#ffd23f', 3);
  for (const ex of [-18, 18]) { g.fillStyle = f.open ? '#fff' : '#ffd23f'; g.beginPath(); g.arc(ex, -34, 6, 0, TAU); g.fill(); ink(g, 2); }
  g.beginPath(); g.moveTo(-14, -18); g.quadraticCurveTo(0, f.open ? -10 : -24, 14, -18); ink(g, 3);
  // the core between the prongs, glowing when it is stuck in the floor
  const p = f.open ? 0.6 + Math.sin(t * 10) * 0.4 : 0.15;
  g.fillStyle = `rgba(73,240,255,${0.25 + p * 0.6})`; g.beginPath(); g.arc(0, 10, 18, 0, TAU); g.fill(); ink(g, 3);
  if (!f.open) { g.fillStyle = '#5a5468'; g.fillRect(-16, 2, 32, 16); }
  g.restore();
  if (f.st === 'stuck') dizzy(g, f.x, f.my - 110, t);
  if (f.st === 'aim') { g.fillStyle = 'rgba(255,60,60,.18)'; g.fillRect(f.x - 62, f.my + 40, 124, f.ay - f.my - 40); }
}
/* ---------------- Foreman Press: a hard-hatted machine with one big eye ---------------- */
function drawPress(g, f, t, s) {
  for (const h of f.hammers) {
    const sh = h.st === 'shake' ? Math.sin(t * 80) * 4 : 0;
    g.fillStyle = '#c9c3cf'; g.fillRect(h.x - 12 + sh, f.ay - 900, 24, h.y - (f.ay - 900)); g.strokeStyle = INK; g.lineWidth = 3; g.strokeRect(h.x - 12 + sh, f.ay - 900, 24, h.y - (f.ay - 900));
    g.fillStyle = h.st === 'shake' ? (Math.sin(t * 40) > 0 ? '#ff6a3a' : '#8a8296') : '#8a8296'; g.fillRect(h.x - 60 + sh, h.y, 120, 54); g.lineWidth = 4; g.strokeRect(h.x - 60 + sh, h.y, 120, 54);
    g.fillStyle = '#ffd23f'; g.fillRect(h.x - 60 + sh, h.y + 40, 120, 14); g.fillStyle = INK; for (let x = -60; x < 60; x += 20) g.fillRect(h.x + x + sh, h.y + 40, 10, 14);
    if (h.st === 'move' || h.st === 'shake') { g.fillStyle = 'rgba(255,40,40,.18)'; g.fillRect(h.x - 60, f.ay - 8, 120, 8); }
  }
  for (const v of f.vents) {
    g.fillStyle = '#3a3448'; g.fillRect(v.x - 22, f.ay - 6, 44, 8); g.strokeStyle = INK; g.lineWidth = 3; g.strokeRect(v.x - 22, f.ay - 6, 44, 8);
    if (v.on > 0 && v.on < 0.55) { const gr = g.createLinearGradient(0, f.ay - 240, 0, f.ay); gr.addColorStop(0, 'rgba(255,255,255,0)'); gr.addColorStop(1, 'rgba(255,255,255,.85)'); g.fillStyle = gr; g.fillRect(v.x - 18, f.ay - 240, 36, 240); }
    else if (v.on > 1.3) { g.fillStyle = 'rgba(255,255,255,.4)'; g.beginPath(); g.arc(v.x, f.ay - 12 - (t * 40 % 20), 6, 0, TAU); g.fill(); }
  }
  g.save(); g.translate(f.x, f.hy);
  g.beginPath(); roundRect(g, -100, -60, 200, 120, 22); fillInk(g, f.flash > 0 ? '#fff' : '#f0b030', 5);
  g.fillStyle = '#d8902a'; g.fillRect(-100, 30, 200, 12);
  // hard hat
  g.beginPath(); g.moveTo(-90, -58); g.quadraticCurveTo(0, -130, 90, -58); g.closePath(); fillInk(g, '#ffd23f', 4); g.fillStyle = '#ffd23f'; g.fillRect(-110, -64, 220, 12); g.strokeRect(-110, -64, 220, 12);
  // the eye
  const open = f.open ? 1 : f.st === 'lower' ? 0.3 : 0;
  g.beginPath(); g.ellipse(0, -2, 46, 32, 0, 0, TAU); fillInk(g, '#ffffff', 4);
  if (open > 0) { const P = s.P, a = Math.atan2(P.y - f.hy, P.x - f.x); g.fillStyle = '#e8403a'; g.beginPath(); g.arc(Math.cos(a) * 14, -2 + Math.sin(a) * 10, 16, 0, TAU); g.fill(); g.fillStyle = INK; g.beginPath(); g.arc(Math.cos(a) * 16, -2 + Math.sin(a) * 11, 7, 0, TAU); g.fill(); }
  const lid = 1 - open; if (lid > 0) { g.fillStyle = '#d8902a'; g.beginPath(); g.ellipse(0, -2, 46, 32, 0, Math.PI, 0); g.lineTo(46, -2 + lid * 30); g.lineTo(-46, -2 + lid * 30); g.closePath(); g.fill(); ink(g, 4); }
  // a grumpy mustache
  g.beginPath(); g.moveTo(-40, 40); g.quadraticCurveTo(-20, 26, 0, 38); g.quadraticCurveTo(20, 26, 40, 40); g.quadraticCurveTo(20, 50, 0, 44); g.quadraticCurveTo(-20, 50, -40, 40); fillInk(g, '#5a3a28', 3);
  g.restore();
  if (f.open) dizzy(g, f.x, f.hy - 120, t);
}
/* ---------------- Chrome Dome: the CEO in his hover-pod ---------------- */
function drawCeo(g, f, t, s) {
  g.save(); g.translate(f.x, f.y + (f.st === 'fly' ? Math.sin(t * 3) * 4 : 0));
  // jets
  if (f.st !== 'stunned') for (const jx of [-30, 30]) { g.fillStyle = 'rgba(73,200,255,.6)'; g.beginPath(); g.moveTo(jx - 10, 44); g.lineTo(jx + 10, 44); g.lineTo(jx, 70 + Math.sin(t * 40) * 8); g.closePath(); g.fill(); }
  // the pod
  g.beginPath(); g.moveTo(-70, 0); g.quadraticCurveTo(-60, 50, 0, 50); g.quadraticCurveTo(60, 50, 70, 0); g.closePath(); fillInk(g, f.flash > 0 ? '#fff' : '#3a3448', 4);
  g.fillStyle = '#ff4fa8'; g.fillRect(-54, 10, 108, 6);
  g.fillStyle = '#ffffff'; g.font = '400 13px "Lilita One", sans-serif'; g.textAlign = 'center'; g.fillText('MEGACORP', 0, 36); g.textAlign = 'left';
  // the suit, the tie and the big chrome dome
  g.beginPath(); g.moveTo(-34, 0); g.lineTo(-30, -26); g.lineTo(30, -26); g.lineTo(34, 0); g.closePath(); fillInk(g, '#2b2638', 3);
  g.beginPath(); g.moveTo(0, -26); g.lineTo(-6, -14); g.lineTo(0, 0); g.lineTo(6, -14); g.closePath(); fillInk(g, '#ff4fa8', 2);
  const gr = g.createRadialGradient(-12, -66, 4, 0, -54, 40); gr.addColorStop(0, '#ffffff'); gr.addColorStop(0.4, '#d8e2ee'); gr.addColorStop(1, '#8a96aa');
  g.beginPath(); g.arc(0, -54, 34, 0, TAU); g.fillStyle = gr; g.fill(); ink(g, 4);
  // monocle, eye, mustache
  g.fillStyle = INK; g.beginPath(); g.arc(-12, -52, 3.5, 0, TAU); g.fill();
  g.beginPath(); g.arc(12, -52, 9, 0, TAU); g.fillStyle = 'rgba(200,240,255,.6)'; g.fill(); ink(g, 3); g.fillStyle = INK; g.beginPath(); g.arc(12, -52, 3.5, 0, TAU); g.fill();
  g.beginPath(); g.moveTo(21, -50); g.quadraticCurveTo(28, -30, 22, -22); ink(g, 1.5);
  g.beginPath(); g.moveTo(-18, -38); g.quadraticCurveTo(-8, -46, 0, -40); g.quadraticCurveTo(8, -46, 18, -38); g.quadraticCurveTo(8, -34, 0, -37); g.quadraticCurveTo(-8, -34, -18, -38); fillInk(g, '#4a3a5a', 2);
  if (f.st === 'stunned') { g.strokeStyle = INK; g.lineWidth = 3; g.beginPath(); g.moveTo(-17, -57); g.lineTo(-7, -47); g.moveTo(-7, -57); g.lineTo(-17, -47); g.stroke(); }
  // the shield (down while stunned)
  if (!f.open) { g.fillStyle = 'rgba(73,240,255,.14)'; g.strokeStyle = `rgba(73,240,255,${0.5 + Math.sin(t * 6) * 0.2})`; g.lineWidth = 3; g.beginPath(); g.arc(0, -10, 84, 0, TAU); g.fill(); g.stroke(); }
  g.restore();
  if (f.st === 'stunned') dizzy(g, f.x, f.y - 110, t);
  if (f.st === 'hover') { g.fillStyle = 'rgba(255,60,60,.2)'; g.fillRect(f.x - 60, f.y + 50, 120, f.ay - f.y - 50); }
}
/* ---------------- Harvester Hank: a big red combine harvester with a spinning reel ---------------- */
function drawHarvester(g, f, t) {
  const shake = f.st === 'rev' ? Math.sin(t * 80) * 3 : 0, flash = f.flash > 0, spin = f.st === 'charge' || f.st === 'rev' ? t * 18 : t * 2;
  g.save(); g.translate(f.x + shake, f.y); g.scale(f.face, 1);
  for (const [wx, r] of [[-70, 40], [74, 28]]) { g.save(); g.translate(wx, -r); g.rotate(f.st === 'charge' ? t * 26 : 0); g.beginPath(); g.arc(0, 0, r, 0, TAU); fillInk(g, '#2b2632'); g.beginPath(); g.arc(0, 0, r * 0.5, 0, TAU); fillInk(g, '#ffd23f', 3); g.restore(); }
  // the body and the grain chute at the back
  g.beginPath(); g.moveTo(-110, -36); g.lineTo(-110, -96); g.lineTo(60, -96); g.lineTo(90, -36); g.closePath(); fillInk(g, flash ? '#fff' : '#d8402e');
  g.beginPath(); g.moveTo(-104, -96); g.lineTo(-124, -150); g.lineTo(-104, -156); g.lineTo(-86, -100); g.closePath(); fillInk(g, '#b8302a', 3);
  g.fillStyle = '#ffd23f'; g.fillRect(-100, -70, 150, 8);
  // the cab, with angry eyes behind the glass
  g.beginPath(); roundRect(g, -10, -146, 64, 52, 8); fillInk(g, flash ? '#fff' : '#d8402e');
  g.fillStyle = '#9ee6ff'; roundRect(g, 0, -138, 46, 32, 5); g.fill(); ink(g, 3);
  for (const ex of [12, 34]) { g.fillStyle = f.st === 'dazed' ? '#fff' : '#ff3a3a'; g.beginPath(); g.arc(ex, -122, 5, 0, TAU); g.fill(); ink(g, 2); }
  if (f.st === 'rev' || f.st === 'charge') { g.beginPath(); g.moveTo(4, -134); g.lineTo(18, -128); g.moveTo(42, -134); g.lineTo(28, -128); ink(g, 3.5); }
  // the reel up front: a spinning drum of bats
  g.save(); g.translate(108, -58);
  g.beginPath(); g.arc(0, 0, 34, 0, TAU); g.fillStyle = 'rgba(255,210,63,.25)'; g.fill(); ink(g, 3);
  for (let i = 0; i < 6; i++) { const a = spin + i * TAU / 6; g.beginPath(); g.moveTo(0, 0); g.lineTo(Math.cos(a) * 32, Math.sin(a) * 32); ink(g, 4); g.beginPath(); g.arc(Math.cos(a) * 32, Math.sin(a) * 32, 5, 0, TAU); fillInk(g, '#ffd23f', 2); }
  g.restore();
  g.beginPath(); g.moveTo(84, -20); g.lineTo(150, -20); g.lineTo(150, -8); g.lineTo(84, -8); g.closePath(); fillInk(g, '#8a8296', 3);
  // the hatch on top: open (and glowing) while it is dazed
  g.save(); g.translate(-60, -96); if (f.st === 'dazed') g.rotate(-1.1); g.fillStyle = '#b8302a'; g.fillRect(-26, -8, 56, 8); g.strokeRect(-26, -8, 56, 8); g.restore();
  if (f.st === 'dazed') { const p = 0.6 + Math.sin(t * 10) * 0.4; g.fillStyle = `rgba(255,220,60,${0.4 + p * 0.4})`; g.beginPath(); g.arc(-32, -96, 18, Math.PI, 0); g.fill(); g.fillStyle = '#fff6b0'; g.beginPath(); g.arc(-32, -96, 9, Math.PI, 0); g.fill(); }
  g.restore();
  if (f.st === 'dazed') dizzy(g, f.x, f.y - 180, t);
}
/* ---------------- Yeti-9000: a furry security mech on a jetpack ---------------- */
function drawYeti(g, f, t) {
  const flash = f.flash > 0, flying = f.st !== 'stunned';
  g.save(); g.translate(f.x, f.y);
  // jet flames
  if (flying) for (const jx of [-26, 26]) { const fl = 22 + Math.sin(t * 40 + jx) * 6; g.fillStyle = '#ffb03a'; g.beginPath(); g.moveTo(jx - 9, 40); g.lineTo(jx, 40 + fl); g.lineTo(jx + 9, 40); g.closePath(); g.fill(); g.fillStyle = '#fff6b0'; g.beginPath(); g.moveTo(jx - 4, 40); g.lineTo(jx, 40 + fl * 0.6); g.lineTo(jx + 4, 40); g.closePath(); g.fill(); }
  g.fillStyle = '#5a5468'; for (const jx of [-26, 26]) { roundRect(g, jx - 11, 14, 22, 28, 5); g.fill(); ink(g, 3); }
  // shaggy body
  g.beginPath(); for (let i = 0; i <= 20; i++) { const a = i / 20 * TAU, r = (i % 2 ? 50 : 58); g.lineTo(Math.cos(a) * r, Math.sin(a) * r * 0.85 + 2); } g.closePath(); fillInk(g, flash ? '#ffe' : '#eef4fb', 4);
  // arms
  const sw = Math.sin(t * 5) * 0.3;
  for (const s of [-1, 1]) { g.save(); g.translate(s * 50, -4); g.rotate(s * (0.6 + sw)); g.beginPath(); g.ellipse(0, 24, 14, 28, 0, 0, TAU); fillInk(g, '#dfe9f4', 3); g.beginPath(); g.arc(0, 52, 10, 0, TAU); fillInk(g, '#8a96aa', 3); g.restore(); }
  // the face plate and visor
  g.beginPath(); roundRect(g, -30, -40, 60, 40, 12); fillInk(g, '#2b2638', 3);
  const glow = f.st === 'stunned' ? '#ffffff' : '#49d6ff';
  g.fillStyle = glow; roundRect(g, -22, -30, 44, 12, 6); g.fill();
  if (f.st === 'stunned') { g.beginPath(); g.moveTo(-14, -30); g.lineTo(-6, -18); g.moveTo(-6, -30); g.lineTo(-14, -18); g.moveTo(6, -30); g.lineTo(14, -18); g.moveTo(14, -30); g.lineTo(6, -18); ink(g, 2.5); }
  g.fillStyle = '#ffffff'; for (let i = -2; i <= 2; i++) { g.beginPath(); g.moveTo(i * 8 - 4, -8); g.lineTo(i * 8, 0); g.lineTo(i * 8 + 4, -8); g.closePath(); g.fill(); }
  // horns and the Megacorp badge
  for (const s of [-1, 1]) { g.beginPath(); g.moveTo(s * 26, -42); g.quadraticCurveTo(s * 44, -60, s * 38, -78); g.quadraticCurveTo(s * 32, -60, s * 16, -46); g.closePath(); fillInk(g, '#c9c3cf', 3); }
  g.fillStyle = '#ff4fa8'; g.beginPath(); g.arc(0, 22, 8, 0, TAU); g.fill(); ink(g, 2.5);
  // its icy shield (down while it is stunned)
  if (!f.open) { g.fillStyle = 'rgba(160,230,255,.14)'; g.strokeStyle = `rgba(160,230,255,${0.55 + Math.sin(t * 6) * 0.2})`; g.lineWidth = 3; g.beginPath(); g.arc(0, 0, 84, 0, TAU); g.fill(); g.stroke(); }
  g.restore();
  if (f.st === 'stunned') dizzy(g, f.x, f.y - 100, t);
  if (f.st === 'hover') { g.fillStyle = 'rgba(160,230,255,.22)'; g.fillRect(f.x - 60, f.y + 50, 120, f.ay - f.y - 50); }
}
/* ---------------- Admiral Kraken: an octopus mech in an admiral's hat; its tentacles slam like the press's hammers ---------------- */
function drawKraken(g, f, t, s) {
  for (const h of f.hammers) {
    const sh = h.st === 'shake' ? Math.sin(t * 80) * 4 : 0, top = f.ay - 900, x = h.x + sh, len = h.y - top;
    // the tentacle: a fat curve from above, tapering to a club with suckers
    g.beginPath(); g.moveTo(x - 30, top); g.bezierCurveTo(x - 40 + Math.sin(t * 2 + h.x) * 20, top + len * 0.4, x - 26, top + len * 0.7, x - 30, h.y + 40);
    g.quadraticCurveTo(x, h.y + 70, x + 30, h.y + 40); g.bezierCurveTo(x + 26, top + len * 0.7, x + 40 + Math.sin(t * 2 + h.x) * 20, top + len * 0.4, x + 30, top); g.closePath();
    fillInk(g, h.st === 'shake' && Math.sin(t * 40) > 0 ? '#ff7a5a' : '#c8507a', 4);
    g.fillStyle = '#ffc0d4'; for (let y = h.y - 20; y > top + 40; y -= 46) { g.beginPath(); g.arc(x + 14, y, 7, 0, TAU); g.fill(); ink(g, 2); }
    if (h.st === 'move' || h.st === 'shake') { g.fillStyle = 'rgba(255,40,40,.18)'; g.fillRect(h.x - 60, f.ay - 8, 120, 8); }
  }
  for (const v of f.vents) {   // water spouts in the floor
    g.fillStyle = '#2b3448'; g.fillRect(v.x - 22, f.ay - 6, 44, 8); g.strokeStyle = INK; g.lineWidth = 3; g.strokeRect(v.x - 22, f.ay - 6, 44, 8);
    if (v.on > 0 && v.on < 0.55) { const gr = g.createLinearGradient(0, f.ay - 240, 0, f.ay); gr.addColorStop(0, 'rgba(160,220,255,0)'); gr.addColorStop(1, 'rgba(160,220,255,.9)'); g.fillStyle = gr; g.fillRect(v.x - 18, f.ay - 240, 36, 240); }
  }
  g.save(); g.translate(f.x, f.hy);
  g.beginPath(); g.ellipse(0, 0, 110, 80, 0, 0, TAU); fillInk(g, f.flash > 0 ? '#fff' : '#d85a86', 5);
  g.fillStyle = '#b8406a'; for (const [x, y, rr] of [[-60, -30, 12], [50, -44, 9], [70, 20, 10]]) { g.beginPath(); g.arc(x, y, rr, 0, TAU); g.fill(); }
  // the admiral's hat
  g.beginPath(); g.moveTo(-100, -54); g.quadraticCurveTo(0, -150, 100, -54); g.quadraticCurveTo(0, -80, -100, -54); fillInk(g, '#1c2850', 4);
  g.fillStyle = '#ffd23f'; g.beginPath(); g.arc(0, -92, 12, 0, TAU); g.fill(); ink(g, 3);
  const open = f.open ? 1 : f.st === 'lower' ? 0.3 : 0;
  g.beginPath(); g.ellipse(0, 4, 44, 32, 0, 0, TAU); fillInk(g, '#fff6e0', 4);
  if (open > 0) { const P = s.P, a = Math.atan2(P.y - f.hy, P.x - f.x); g.fillStyle = '#ffb03a'; g.beginPath(); g.arc(Math.cos(a) * 14, 4 + Math.sin(a) * 10, 16, 0, TAU); g.fill(); g.fillStyle = INK; g.fillRect(Math.cos(a) * 16 - 3, 4 + Math.sin(a) * 11 - 10, 6, 20); }
  const lid = 1 - open; if (lid > 0) { g.fillStyle = '#b8406a'; g.beginPath(); g.ellipse(0, 4, 44, 32, 0, Math.PI, 0); g.lineTo(44, 4 + lid * 30); g.lineTo(-44, 4 + lid * 30); g.closePath(); g.fill(); ink(g, 4); }
  g.restore();
  if (f.st === 'open') dizzy(g, f.x, f.hy - 150, t);
}
/* ---------------- The Storm Baron: a war blimp on a rail of cloud, dropping thunder orbs, its gondola diving to slam ---------------- */
function drawStormBlimp(g, f, t, s) {
  const x0 = f.ax0, x1 = f.ax1, ry = f.rail;
  g.fillStyle = 'rgba(80,90,140,.5)'; for (let x = x0; x < x1; x += 70) { g.beginPath(); g.arc(x + 35, ry - 30 + Math.sin(x + t) * 4, 46, 0, TAU); g.fill(); }
  const shake = f.st === 'aim' ? Math.sin(t * 70) * 3 : 0, bx = f.x + shake, by = ry - 60;
  // the envelope
  g.beginPath(); g.ellipse(bx, by, 150, 56, 0, 0, TAU); fillInk(g, f.flash > 0 ? '#fff' : '#5a6aa8', 5);
  g.strokeStyle = 'rgba(28,18,38,.35)'; g.lineWidth = 3; for (const k of [-0.5, 0, 0.5]) { g.beginPath(); g.ellipse(bx, by, 150 * Math.cos(k), 56, 0, -Math.PI / 2, Math.PI / 2); g.stroke(); }
  g.beginPath(); g.moveTo(bx - 140, by); g.lineTo(bx - 190, by - 40); g.lineTo(bx - 180, by + 30); g.closePath(); fillInk(g, '#3a4a88', 4);
  g.fillStyle = '#ffd23f'; g.font = '400 22px "Lilita One", sans-serif'; g.textAlign = 'center'; g.fillText('⚡ BARON ⚡', bx, by + 8); g.textAlign = 'left';
  // the cables and the gondola (the part that dives)
  g.beginPath(); g.moveTo(bx - 40, by + 50); g.lineTo(f.x - 30, f.my - 36); g.moveTo(bx + 40, by + 50); g.lineTo(f.x + 30, f.my - 36); g.setLineDash([8, 5]); ink(g, 4); g.setLineDash([]);
  g.save(); g.translate(f.x + shake, f.my);
  g.beginPath(); roundRect(g, -62, -36, 124, 64, 14); fillInk(g, '#2b2638', 4);
  for (const ex of [-22, 22]) { g.fillStyle = f.open ? '#fff' : '#ffd23f'; g.beginPath(); g.arc(ex, -12, 7, 0, TAU); g.fill(); ink(g, 2); }
  g.fillStyle = '#8a8296'; g.fillRect(-4, 28, 8, 26); g.strokeRect(-4, 28, 8, 26);
  const p = f.open ? 0.6 + Math.sin(t * 10) * 0.4 : 0.15; g.fillStyle = `rgba(160,230,255,${0.25 + p * 0.6})`; g.beginPath(); g.arc(0, 10, 16, 0, TAU); g.fill(); ink(g, 3);
  if (!f.open) { g.strokeStyle = `rgba(160,230,255,${0.5 + Math.sin(t * 9) * 0.3})`; g.lineWidth = 2; for (let k = 0; k < 3; k++) { g.beginPath(); let a = t * 5 + k * 2; g.moveTo(Math.cos(a) * 70, Math.sin(a) * 40); g.lineTo(Math.cos(a + 0.3) * 50, Math.sin(a + 0.3) * 50); g.lineTo(Math.cos(a + 0.5) * 74, Math.sin(a + 0.5) * 44); g.stroke(); } }
  g.restore();
  if (f.st === 'stuck') dizzy(g, f.x, f.my - 80, t);
}
/* ---------------- Drill Sergeant: a tracked drill rig that charges and burrows ----------------
   Drawn round the middle of the drill (f.y) so it can turn nose-up out of the floor and nose-down into it. The cooling
   vent on its back glows white-hot while it is overheated: the only soft spot. */
function drawDrill(g, f, t) {
  const flash = f.flash > 0, hot = f.st === 'vent' || f.st === 'stuck', spinning = f.st === 'charge' || f.st === 'rev' || f.st === 'erupt' || f.st === 'pull' || f.st === 'sink';
  const spin = spinning ? t * 30 : t * 2, shake = f.st === 'rev' || f.st === 'pull' ? Math.sin(t * 80) * 3 : 0;
  // underground: a ridge of churned-up dirt chasing you along the floor, then a glowing crack where it will burst out
  if (f.st === 'under' || f.st === 'warn') {
    const y = f.ay, bob = Math.sin(t * 30) * 3;
    g.beginPath(); g.moveTo(f.x - 100, y + 2); g.quadraticCurveTo(f.x - 46, y - 28 - bob, f.x, y - 32 - bob); g.quadraticCurveTo(f.x + 46, y - 28 + bob, f.x + 100, y + 2); g.closePath(); fillInk(g, '#5a4434', 3);
    g.fillStyle = '#3a2a20'; for (let k = 0; k < 7; k++) { const x = f.x - 70 + k * 23 + Math.sin(t * 20 + k) * 4, yy = y - 12 - Math.abs(Math.sin(k * 1.7)) * 14; g.fillRect(x - 4, yy - 3, 8, 6); }
    if (f.st === 'warn') {
      const p = 0.5 + 0.5 * Math.sin(t * 40);
      g.save(); g.globalCompositeOperation = 'lighter'; const gr = g.createRadialGradient(f.x, y, 0, f.x, y, 130); gr.addColorStop(0, `rgba(255,200,90,${0.5 + p * 0.4})`); gr.addColorStop(1, 'rgba(255,120,30,0)'); g.fillStyle = gr; g.fillRect(f.x - 130, y - 130, 260, 140); g.restore();
      g.strokeStyle = `rgba(255,220,120,${0.6 + p * 0.4})`; g.lineWidth = 3; g.beginPath(); for (const s of [-1, 1]) { g.moveTo(f.x, y - 2); g.lineTo(f.x + s * 30, y - 6); g.lineTo(f.x + s * 52, y - 1); g.lineTo(f.x + s * 80, y - 5); } g.stroke();
    }
    return;
  }
  g.save(); g.beginPath(); g.rect(f.x - 700, f.ay - 2400, 1400, 2400 + 1); g.clip();   // (nothing shows below the floor)
  g.translate(f.x + shake, f.y); g.rotate(f.rot || 0); g.scale(f.face, 1); g.translate(0, 64);
  // tracks
  g.beginPath(); roundRect(g, -100, -36, 170, 36, 18); fillInk(g, '#2b2632'); g.fillStyle = '#5a5468'; for (let k = 0; k < 8; k++) { const x = -92 + ((k * 22 + (f.st === 'charge' ? t * 300 : 0)) % 160); g.fillRect(x, -34, 8, 6); g.fillRect(x, -6, 8, 5); }
  for (const wx of [-78, -30, 18, 50]) { g.save(); g.translate(wx, -18); g.rotate(f.st === 'charge' ? t * 20 : 0); g.beginPath(); g.arc(0, 0, 12, 0, TAU); fillInk(g, '#8a8296', 3); g.beginPath(); g.moveTo(-8, 0); g.lineTo(8, 0); ink(g, 2); g.restore(); }
  // body and the cab
  g.beginPath(); g.moveTo(-96, -36); g.lineTo(-86, -100); g.lineTo(40, -100); g.lineTo(66, -36); g.closePath(); fillInk(g, flash ? '#fff' : '#e8a020');
  g.fillStyle = '#1c1226'; for (let x = -80; x < 50; x += 26) { g.beginPath(); g.moveTo(x, -50); g.lineTo(x + 13, -50); g.lineTo(x + 3, -62); g.closePath(); g.fill(); }
  g.beginPath(); roundRect(g, -40, -150, 64, 52, 8); fillInk(g, flash ? '#fff' : '#d89018'); g.fillStyle = '#3a2a1a'; roundRect(g, -30, -142, 44, 30, 5); g.fill(); ink(g, 3);
  for (const ex of [-18, 2]) { g.fillStyle = hot ? '#fff' : '#ff3a3a'; g.beginPath(); g.arc(ex, -126, 5, 0, TAU); g.fill(); ink(g, 2); }
  if (f.st === 'rev' || f.st === 'charge' || f.st === 'erupt') { g.beginPath(); g.moveTo(-26, -138); g.lineTo(-12, -132); g.moveTo(10, -138); g.lineTo(-4, -132); ink(g, 3.5); }
  // exhaust stack, puffing
  g.beginPath(); g.rect(-70, -128, 12, 30); fillInk(g, '#4a4458', 3);
  // headlamp
  g.beginPath(); g.arc(22, -156, 9, 0, TAU); fillInk(g, '#fff6b0', 3);
  // the drill: a cone of spiral grooves, spinning, red hot at the tip after a crash
  g.save(); g.translate(66, -64); g.beginPath(); g.moveTo(0, -36); g.lineTo(96, 0); g.lineTo(0, 36); g.closePath(); fillInk(g, '#c9c3cf', 4);
  if (hot) { const gr = g.createLinearGradient(30, 0, 96, 0); gr.addColorStop(0, 'rgba(255,90,30,0)'); gr.addColorStop(1, 'rgba(255,150,60,.9)'); g.fillStyle = gr; g.beginPath(); g.moveTo(30, -25); g.lineTo(96, 0); g.lineTo(30, 25); g.closePath(); g.fill(); }
  g.strokeStyle = '#6a6478'; g.lineWidth = 3; for (let k = 0; k < 5; k++) { const u = ((k / 5 + spin * 0.05) % 1); g.beginPath(); g.moveTo(u * 96, -36 * (1 - u)); g.lineTo(u * 96 + 14, 36 * (1 - u - 0.14)); g.stroke(); }
  g.restore();
  // the cooling vent on its back: a grille, white-hot while it is overheated
  g.save(); g.translate(-106, -72);
  g.beginPath(); roundRect(g, -14, -24, 26, 48, 6); fillInk(g, '#3a3448', 3.5);
  if (hot) {
    const p = 0.65 + Math.sin(t * 14) * 0.35;
    g.save(); g.globalCompositeOperation = 'lighter'; const gr = g.createRadialGradient(0, 0, 0, 0, 0, 46); gr.addColorStop(0, `rgba(255,250,220,${0.9 * p})`); gr.addColorStop(0.35, `rgba(255,170,60,${0.7 * p})`); gr.addColorStop(1, 'rgba(255,80,20,0)'); g.fillStyle = gr; g.fillRect(-46, -46, 92, 92); g.restore();
    g.fillStyle = `rgba(255,${200 + p * 50 | 0},${120 + p * 100 | 0},1)`; g.fillRect(-9, -19, 16, 38);
  } else { g.fillStyle = '#1c1226'; g.fillRect(-9, -19, 16, 38); }
  g.strokeStyle = INK; g.lineWidth = 2.5; for (let y = -14; y <= 14; y += 7) { g.beginPath(); g.moveTo(-10, y); g.lineTo(8, y); g.stroke(); }
  g.restore();
  g.restore();
  // steam off the vent, sparks off the drill
  if (hot && Math.random() < 0.5 && G.sim) { const v = G.sim.drillXY(f, -112, -8); steam(v.x, v.y, 1, -f.face * 80, -70); }
  if (f.st === 'charge' && Math.random() < 0.5) sparks(f.x + f.face * 150, f.y, 2, f.face > 0 ? Math.PI : 0, 1.4, 400, '#ffb03a');
  if (f.st === 'pull' && Math.random() < 0.4) sparks(f.x, f.ay - 4, 2, -Math.PI / 2, 1.6, 340, '#ffb03a');
  if (f.st === 'stuck') dizzy(g, f.x, f.y - 160, t);
}
/* ---------------- Nocturna: a mechanical owl up in the dark ----------------
   Two broken chandeliers are her perches. She screeches with her wings thrown wide and her eyes blazing white:
   the only time they can be hurt. */
function drawOwl(g, f, t) {
  const flash = f.flash > 0, scr = f.st === 'screech', blind = f.st === 'fall' || f.st === 'down', py = f.ay - 470;
  // the perches: iron chandeliers hanging on chains, a few candles still lit
  for (const px of [f.ax0 + 230, f.ax1 - 230]) {
    g.strokeStyle = INK; g.lineWidth = 4; g.setLineDash([9, 5]); g.beginPath(); g.moveTo(px, py - 700); g.lineTo(px, py + 40); g.stroke(); g.strokeStyle = '#6a6478'; g.lineWidth = 2; g.stroke(); g.setLineDash([]);
    g.beginPath(); g.ellipse(px, py + 72, 90, 14, 0, 0, TAU); fillInk(g, '#4a4458', 4);
    for (const s of [-1, 1]) { g.beginPath(); g.moveTo(px, py + 40); g.lineTo(px + s * 80, py + 70); ink(g, 4); }
    for (const dx of [-70, -24, 24, 70]) { g.fillStyle = '#e8e0d0'; g.fillRect(px + dx - 4, py + 46, 8, 22); g.strokeStyle = INK; g.lineWidth = 2; g.strokeRect(px + dx - 4, py + 46, 8, 22); if ((dx * 7 + 3) % 5 > 1) { g.fillStyle = '#ffd23f'; g.beginPath(); g.ellipse(px + dx, py + 40 + Math.sin(t * 9 + dx) * 1.5, 3, 6, 0, 0, TAU); g.fill(); } }
  }
  // the screech: rings of sound
  for (const r of f.rings || []) { const a = Math.max(0, 1 - r.r / 1100); g.strokeStyle = `rgba(255,236,200,${0.55 * a})`; g.lineWidth = 10 * a + 2; g.beginPath(); g.arc(f.x, f.y, r.r, 0, TAU); g.stroke(); g.strokeStyle = `rgba(200,160,255,${0.4 * a})`; g.lineWidth = 3; g.beginPath(); g.arc(f.x, f.y, r.r - 12, 0, TAU); g.stroke(); }
  const sw = f.st === 'swoop' ? clamp((f.tx - f.sx) * Math.cos(f.u * Math.PI) * 0.0006, -0.5, 0.5) : 0;
  const flap = scr ? -1.0 : blind ? 0.5 : f.st === 'swoop' ? 0.65 : f.st === 'down' ? 0.3 : Math.sin(t * 9) * 0.6;
  g.save(); g.translate(f.x, f.y + (f.st === 'perch' ? Math.sin(t * 3) * 4 : 0)); g.rotate(sw + (blind ? Math.sin(t * 7) * 0.2 : 0));
  // wings: thrown wide and up in a screech, swept back in a dive
  for (const s of [-1, 1]) {
    g.save(); g.scale(s, 1); g.rotate(-flap * 0.6);
    g.beginPath(); g.moveTo(30, -20); g.quadraticCurveTo(110, -60 - flap * 40, 150, 10); g.quadraticCurveTo(120, 0, 110, 20); g.quadraticCurveTo(90, 10, 80, 30); g.quadraticCurveTo(60, 14, 30, 30); g.closePath(); fillInk(g, flash ? '#fff' : '#3a3a5a', 4);
    g.strokeStyle = scr ? 'rgba(255,220,160,.6)' : 'rgba(160,200,255,.4)'; g.lineWidth = 2; for (const k of [0.4, 0.65, 0.85]) { g.beginPath(); g.moveTo(40, 0); g.lineTo(40 + k * 100, 10 - k * 30); g.stroke(); }
    // steel flight feathers along the edge
    g.fillStyle = '#9aa0c0'; for (const k of [0.55, 0.7, 0.85, 1]) { g.beginPath(); g.moveTo(30 + k * 115, 12 - k * 6); g.lineTo(38 + k * 118, 30 - k * 4); g.lineTo(26 + k * 112, 22 - k * 6); g.closePath(); g.fill(); ink(g, 1.5); }
    g.restore();
  }
  // body and the face disc
  g.beginPath(); g.ellipse(0, 6, 54, 64, 0, 0, TAU); fillInk(g, flash ? '#fff' : '#4a4a6a', 5);
  g.fillStyle = '#6a6a8a'; for (let y = 10; y < 60; y += 14) for (let x = -30; x <= 30; x += 20) { g.beginPath(); g.arc(x + (y % 28 ? 10 : 0), y, 7, 0, Math.PI); g.fill(); }
  for (const s of [-1, 1]) { g.beginPath(); g.moveTo(s * 20, -50); g.lineTo(s * (scr ? 46 : 40), scr ? -96 : -86); g.lineTo(s * 46, -46); g.closePath(); fillInk(g, '#3a3a5a', 3); }
  g.beginPath(); g.ellipse(0, -24, 50, 34, 0, 0, TAU); fillInk(g, '#d8d6e0', 4);
  // the eyes: amber embers in deep sockets; blazing white in a screech; crossed out once blinded
  for (const s of [-1, 1]) {
    const R = scr ? 21 : 18; g.beginPath(); g.arc(s * 22, -26, R, 0, TAU); fillInk(g, '#1c1226', 3);
    if (blind) { g.beginPath(); g.moveTo(s * 22 - 8, -34); g.lineTo(s * 22 + 8, -18); g.moveTo(s * 22 + 8, -34); g.lineTo(s * 22 - 8, -18); g.strokeStyle = '#ffb03a'; g.lineWidth = 3.5; g.stroke(); continue; }
    const hot = scr ? 0.75 + Math.sin(t * 30) * 0.25 : 0, er = scr ? 15 : 10;
    g.save(); g.shadowColor = scr ? '#fff6d0' : '#ffb03a'; g.shadowBlur = scr ? 30 : 16; g.fillStyle = scr ? `rgba(255,${240 + hot * 15 | 0},${200 + hot * 55 | 0},1)` : '#ffb03a'; g.beginPath(); g.arc(s * 22, -26, er, 0, TAU); g.fill(); g.restore();
    g.fillStyle = scr ? '#ff7a2a' : '#1c1226'; g.beginPath(); g.arc(s * 22, -26, scr ? 5 : 4, 0, TAU); g.fill();
    if (f.st === 'aim') { const p = 1 - f.tt / 0.6; g.fillStyle = `rgba(255,255,255,${p})`; g.beginPath(); for (let k = 0; k < 8; k++) { const r = k % 2 ? 3 : 18 * p, a = k * Math.PI / 4; g.lineTo(s * 22 + Math.cos(a) * r, -26 + Math.sin(a) * r); } g.closePath(); g.fill(); }
  }
  // the beak, gaping in a screech
  if (scr) { g.beginPath(); g.moveTo(-9, -10); g.lineTo(0, -2); g.lineTo(9, -10); g.closePath(); fillInk(g, '#ffd23f', 2.5); g.beginPath(); g.moveTo(-7, 0); g.lineTo(0, 14); g.lineTo(7, 0); g.closePath(); fillInk(g, '#e8b020', 2.5); g.fillStyle = '#5a1020'; g.beginPath(); g.moveTo(-6, -4); g.lineTo(6, -4); g.lineTo(0, 4); g.fill(); }
  else { g.beginPath(); g.moveTo(-8, -10); g.lineTo(0, 6); g.lineTo(8, -10); g.closePath(); fillInk(g, '#ffd23f', 2.5); }
  // talons
  for (const s of [-1, 1]) { g.beginPath(); g.moveTo(s * 18, 66); g.lineTo(s * 14, 82); g.moveTo(s * 18, 66); g.lineTo(s * 24, 82); g.moveTo(s * 18, 66); g.lineTo(s * 18, 84); ink(g, 4); g.strokeStyle = '#c9c3cf'; g.lineWidth = 1.6; g.stroke(); }
  g.restore();
  if (f.st === 'down') dizzy(g, f.x, f.y - 110, t);
  if (blind && Math.random() < 0.15) puff(f.x + rand(-40, 40), f.y + rand(-40, 20), { vx: rand(-60, 60), vy: rand(-40, 40), g: 300, life: 1.2, r: 4, k: 'leaf', rot: rand(0, 6), vr: rand(-6, 6), col: '#9aa0c0', drag: 1.5 });
}
/* ---------------- Sir Rustalot: a walking suit of armour with a greatsword and a tower shield ----------------
   Drawn from his feet (f.x, f.ay), facing f.face. The power core on his back always glows; his visor flies up when
   his sword sticks in the floor. */
function drawKnight(g, f, t, s) {
  const fl = f.flash > 0, mad = (f.hp <= f.max / 2) || f.shield <= 0, st = f.st, F = f.face;
  const metal = fl ? '#ffffff' : '#a8a4b8', dark = fl ? '#ffffff' : '#6a6680';
  const walk = st === 'walk' ? Math.sin((f.stride || 0) * 7) : 0, bob = Math.abs(walk) * 4, crouch = st === 'crouch' || st === 'bash' ? 18 : st === 'stuck' ? 10 : 0;
  // the sword: [blade angle (0 = forward, + = down), how far along]
  let a = 0.9;
  if (st === 'windup') a = Math.PI - 0.5;
  else if (st === 'sweep') { const u = 1 - Math.max(0, f.tt) / 0.24, e = 1 - Math.pow(1 - u, 3); a = (Math.PI - 0.5) + (0.15 - (Math.PI - 0.5)) * e; }
  else if (st === 'recover') a = 0.35;
  else if (st === 'raise') a = -Math.PI / 2 - 0.6 - Math.sin(t * 30) * 0.03;
  else if (st === 'strike') { const u = 1 - Math.max(0, f.tt) / 0.12; a = -2.17 + (0.8 + 2.17) * u; }
  else if (st === 'stuck') a = 0.81;
  else if (st === 'crouch' || st === 'bash') a = Math.PI - 0.35;
  else if (st === 'daze') a = 1.35;
  g.save(); g.translate(f.x, f.ay); g.scale(F, 1);
  const by = -bob + crouch;
  // legs: greaves and sabatons, striding
  for (const k of [-1, 1]) {
    const sx = k * 22 + walk * 26 * k, kx = k * 18 + walk * 12 * k;
    g.beginPath(); g.moveTo(k * 18, -110 + by); g.lineTo(kx, -56 + by * 0.5); g.lineTo(sx, -8); g.strokeStyle = INK; g.lineWidth = 30; g.lineCap = 'round'; g.stroke(); g.strokeStyle = k < 0 ? dark : metal; g.lineWidth = 22; g.stroke();
    g.beginPath(); g.arc(kx, -56 + by * 0.5, 12, 0, TAU); fillInk(g, metal, 3);
    g.beginPath(); roundRect(g, sx - 18, -14, 44, 14, 6); fillInk(g, dark, 3);
  }
  // the power core on his back: a glowing cell in an iron cage
  g.save(); g.translate(-78, -150 + by);
  g.beginPath(); roundRect(g, -20, -34, 38, 68, 8); fillInk(g, '#3a3448', 4);
  const pc = 0.6 + Math.sin(t * (mad ? 9 : 5)) * 0.4; g.save(); g.globalCompositeOperation = 'lighter'; const cg = g.createRadialGradient(0, 0, 0, 0, 0, 40); cg.addColorStop(0, `rgba(160,255,255,${0.8 * pc})`); cg.addColorStop(1, 'rgba(60,200,255,0)'); g.fillStyle = cg; g.fillRect(-40, -40, 80, 80); g.restore();
  g.fillStyle = `rgba(${150 + pc * 100 | 0},250,255,1)`; g.beginPath(); g.ellipse(0, 0, 11, 22, 0, 0, TAU); g.fill(); ink(g, 2.5);
  g.strokeStyle = INK; g.lineWidth = 3; for (const y of [-12, 0, 12]) { g.beginPath(); g.moveTo(-13, y); g.lineTo(13, y); g.stroke(); }
  g.restore();
  // the back arm and the sword (behind the body when it is swung back)
  const sh = [12, -196 + by], hand = [sh[0] + Math.cos(a) * 58, sh[1] + Math.sin(a) * 58], L = st === 'stuck' ? Math.hypot(210 - hand[0], -hand[1]) : 200;
  const sword = () => {
    g.save(); g.translate(hand[0], hand[1]); g.rotate(a);
    if (mad) { g.save(); g.globalCompositeOperation = 'lighter'; const fg = g.createLinearGradient(0, 0, L, 0); fg.addColorStop(0, 'rgba(255,120,30,.2)'); fg.addColorStop(1, 'rgba(255,200,80,.6)'); g.fillStyle = fg; g.beginPath(); g.moveTo(20, -16 - Math.sin(t * 30) * 3); g.lineTo(L + 14, 0); g.lineTo(20, 16 + Math.sin(t * 27) * 3); g.closePath(); g.fill(); g.restore(); }
    g.beginPath(); g.moveTo(16, -8); g.lineTo(L - 22, -6); g.lineTo(L, 0); g.lineTo(L - 22, 6); g.lineTo(16, 8); g.closePath(); fillInk(g, mad ? '#ffd8a0' : '#e0e4ee', 3.5);
    g.strokeStyle = 'rgba(120,120,150,.6)'; g.lineWidth = 2; g.beginPath(); g.moveTo(20, 0); g.lineTo(L - 26, 0); g.stroke();
    g.beginPath(); roundRect(g, 8, -20, 10, 40, 3); fillInk(g, '#ffc93a', 3);
    g.beginPath(); roundRect(g, -26, -5, 36, 10, 4); fillInk(g, '#5a3a22', 3);
    g.beginPath(); g.arc(-28, 0, 7, 0, TAU); fillInk(g, '#ffc93a', 3);
    g.restore();
  };
  const behind = Math.cos(a) < -0.2 || st === 'raise';
  if (behind) sword();
  g.beginPath(); g.moveTo(sh[0], sh[1]); g.lineTo(hand[0], hand[1]); g.strokeStyle = INK; g.lineWidth = 24; g.lineCap = 'round'; g.stroke(); g.strokeStyle = dark; g.lineWidth = 16; g.stroke();
  g.beginPath(); g.arc(hand[0], hand[1], 11, 0, TAU); fillInk(g, dark, 3);
  // the body: a breastplate over a blue tabard with a gold cog on it
  g.beginPath(); g.moveTo(-46, -112 + by); g.lineTo(-52, -206 + by); g.quadraticCurveTo(0, -226 + by, 50, -206 + by); g.lineTo(44, -112 + by); g.quadraticCurveTo(0, -100 + by, -46, -112 + by); g.closePath(); fillInk(g, metal, 5);
  g.fillStyle = 'rgba(255,255,255,.25)'; g.fillRect(-36, -196 + by, 12, 70);
  g.beginPath(); g.moveTo(-34, -130 + by); g.lineTo(34, -130 + by); g.lineTo(30, -64 + by * 0.5); g.lineTo(0, -54 + by * 0.5); g.lineTo(-30, -64 + by * 0.5); g.closePath(); fillInk(g, fl ? '#fff' : '#2a4ab0', 3.5);
  g.save(); g.translate(0, -98 + by * 0.7); g.beginPath(); for (let k = 0; k < 16; k++) { const r = k % 2 ? 9 : 13, aa = k * Math.PI / 8 + t * (mad ? 1.5 : 0.3); g.lineTo(Math.cos(aa) * r, Math.sin(aa) * r); } g.closePath(); fillInk(g, '#ffc93a', 2.5); g.beginPath(); g.arc(0, 0, 4, 0, TAU); g.fillStyle = INK; g.fill(); g.restore();
  g.beginPath(); roundRect(g, -50, -118 + by, 100, 14, 5); fillInk(g, '#5a3a22', 3); g.beginPath(); roundRect(g, -8, -120 + by, 16, 18, 3); fillInk(g, '#ffc93a', 2.5);
  // pauldrons
  for (const k of [-1, 1]) { g.beginPath(); g.ellipse(k * 40, -204 + by, 26, 18, k * 0.3, Math.PI, TAU); g.closePath(); fillInk(g, metal, 4); }
  // the great helm: plume, visor slit (or the eye, with the visor flung up)
  g.save(); g.translate(6, -238 + by);
  g.beginPath(); g.moveTo(-10, -30); g.quadraticCurveTo(-40 + Math.sin(t * 4) * 8, -70, -86, -54 - Math.sin(t * 5) * 6); g.quadraticCurveTo(-50, -44, -24, -26); g.closePath(); fillInk(g, mad ? '#ff7a2a' : '#c8302a', 3);
  g.beginPath(); g.moveTo(-30, 30); g.lineTo(-32, -18); g.quadraticCurveTo(0, -42, 32, -18); g.lineTo(30, 30); g.closePath(); fillInk(g, metal, 4.5);
  g.fillStyle = 'rgba(255,255,255,.25)'; g.fillRect(-24, -14, 8, 36);
  const up = st === 'stuck' ? 1 : 0;
  g.fillStyle = '#1c1226'; g.fillRect(-26, -6, 56, 16);
  if (up) {
    const P = s.P, ea = Math.atan2(P.y - (f.ay - 238), (P.x - f.x) * F), pr = 0.75 + Math.sin(t * 20) * 0.25;
    g.save(); g.shadowColor = '#ff4a2a'; g.shadowBlur = 24; g.fillStyle = `rgba(255,${90 + pr * 60 | 0},40,1)`; g.beginPath(); g.arc(6 + Math.cos(ea) * 7, 2 + Math.sin(ea) * 3, 9, 0, TAU); g.fill(); g.restore();
    g.fillStyle = '#fff3c0'; g.beginPath(); g.arc(6 + Math.cos(ea) * 7, 2 + Math.sin(ea) * 3, 3.5, 0, TAU); g.fill();
    // the visor, flung up on its hinge
    g.save(); g.translate(-24, -18); g.rotate(-1.1); g.beginPath(); g.moveTo(0, 0); g.lineTo(54, 0); g.lineTo(50, 22); g.lineTo(4, 22); g.closePath(); fillInk(g, dark, 3.5); g.restore();
  } else {
    g.fillStyle = mad ? '#ff7a2a' : '#ff5a2a'; g.fillRect(-14, 0, 12, 3); g.fillRect(10, 0, 12, 3);
    g.beginPath(); g.moveTo(-30, -10); g.lineTo(32, -10); g.lineTo(30, 14); g.lineTo(-28, 14); g.closePath(); g.save(); g.clip(); g.fillStyle = dark; g.globalAlpha = 0.25; g.fillRect(-30, -10, 62, 24); g.restore();
    g.strokeStyle = INK; g.lineWidth = 3; g.beginPath(); g.moveTo(-28, -8); g.lineTo(30, -8); g.moveTo(-28, 12); g.lineTo(30, 12); g.stroke();
    for (let x = -18; x <= 22; x += 10) { g.fillStyle = INK; g.fillRect(x, 16, 3, 8); }
  }
  g.restore();
  // the tower shield on the front arm (cracking as it takes hits)
  if (f.shield > 0) {
    const sx = st === 'bash' || st === 'crouch' ? 84 : st === 'stuck' ? 54 : 70, sy = (st === 'stuck' ? -96 : -122) + by;
    g.save(); g.translate(sx, sy); g.rotate(st === 'stuck' ? 0.25 : st === 'sweep' ? -0.15 : 0);
    g.beginPath(); g.moveTo(-30, -70); g.quadraticCurveTo(0, -80, 30, -70); g.lineTo(30, 40); g.quadraticCurveTo(0, 80, -30, 40); g.closePath(); fillInk(g, f.flashS > 0 ? '#ffffff' : '#2a4ab0', 5);
    g.strokeStyle = '#ffc93a'; g.lineWidth = 4; g.beginPath(); g.moveTo(-24, -64); g.quadraticCurveTo(0, -72, 24, -64); g.lineTo(24, 36); g.quadraticCurveTo(0, 70, -24, 36); g.closePath(); g.stroke();
    g.beginPath(); g.moveTo(0, -60); g.lineTo(0, 56); g.moveTo(-24, -14); g.lineTo(24, -14); g.stroke();
    const dmg = 1 - f.shield / 14; g.strokeStyle = INK; g.lineWidth = 2.5;
    if (dmg > 0.2) { g.beginPath(); g.moveTo(-28, -30); g.lineTo(-10, -20); g.lineTo(-14, 0); g.lineTo(4, 10); g.stroke(); }
    if (dmg > 0.5) { g.beginPath(); g.moveTo(28, -50); g.lineTo(12, -36); g.lineTo(18, -16); g.moveTo(12, -36); g.lineTo(-4, -44); g.stroke(); }
    if (dmg > 0.75) { g.beginPath(); g.moveTo(-26, 30); g.lineTo(-6, 26); g.lineTo(8, 46); g.lineTo(26, 30); g.stroke(); }
    g.restore();
  } else {
    // just the bare front arm
    g.beginPath(); g.moveTo(30, -196 + by); g.lineTo(60, -140 + by); g.strokeStyle = INK; g.lineWidth = 24; g.stroke(); g.strokeStyle = metal; g.lineWidth = 16; g.stroke();
  }
  if (!behind) sword();
  g.restore();
  if (f.flashS > 0) f.flashS -= G.frameDt || 0.016;
  // embers off the burning sword, and dust off the stuck blade
  if (mad && Math.random() < 0.5) { const aa = a, hx = f.x + F * (hand[0] + Math.cos(aa) * 120), hy = f.ay + hand[1] + Math.sin(aa) * 120; puff(hx + rand(-30, 30), hy + rand(-10, 10), { vx: rand(-30, 30), vy: rand(-140, -60), life: 0.4 + Math.random() * 0.3, r: 4 + Math.random() * 4, k: 'flame', drag: 1.5, tr: 1 }); }
  if (st === 'stuck' && Math.random() < 0.3) steam(f.x + F * 210, f.ay - 4, 1, 0, -30);
  if (st === 'daze') dizzy(g, f.x, f.ay - 300, t);
}
// what to hit, over a boss's head while its weak point is open (drawn over the lighting, so it reads in the dark)
function drawBossCue(f, t, s) {
  {
    const c = s.bossHit(f) || f, p = 1 + Math.sin(t * 8) * 0.06;
    ctx.font = '400 22px "Lilita One", sans-serif'; const hw = ctx.measureText(f.cue).width / 2 + 20;
    const y = clamp(Math.min(c.y - (c.r || 60) - 90, f.ay - 330), view.y0 + 150, view.y1 - 60), x = clamp(c.x, view.x0 + hw, view.x1 - hw);
    ctx.save(); ctx.translate(x, y); ctx.scale(p, p); ctx.font = '400 22px "Lilita One", sans-serif'; ctx.textAlign = 'center'; ctx.lineWidth = 5; ctx.strokeStyle = INK; ctx.strokeText(f.cue, 0, 0); ctx.fillStyle = '#ffd23f'; ctx.fillText(f.cue, 0, 0); ctx.restore();
  }
}
/* ---------------- Magmaw: a lava golem, waist-deep at the end of the arena ----------------
   Rock plates over glowing lava, two huge fists with a crystal on each (the heat sinks), and a chest plate over the
   core that falls away once both crystals are gone. */
function drawGolem(g, f, t, s) {
  const gx = f.gx, ay = f.ay, open = f.st === 'open', roar = f.st === 'roar', ph2 = f.hp <= f.max / 2, fl = f.flash > 0;
  const sh = roar ? Math.sin(t * 60) * 4 : 0, breathe = Math.sin(t * 1.6) * 6;
  // the lava pool he stands in
  g.save(); g.globalCompositeOperation = 'lighter'; const pg = g.createRadialGradient(gx, ay, 10, gx, ay, 320); pg.addColorStop(0, 'rgba(255,170,60,.7)'); pg.addColorStop(1, 'rgba(255,80,20,0)'); g.fillStyle = pg; g.fillRect(gx - 320, ay - 200, 640, 230); g.restore();
  // the arms, from the shoulders out to the fists (drawn first: behind the body)
  const rock = (x, y, r, glow) => { g.beginPath(); for (let k = 0; k < 9; k++) { const a = k / 9 * TAU, rr = r * (k % 2 ? 0.86 : 1.05); g.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); } g.closePath(); fillInk(g, fl ? '#fff' : '#3a2620', 4);
    if (glow) { g.strokeStyle = `rgba(255,${120 + glow * 80 | 0},40,${0.5 + glow * 0.4})`; g.lineWidth = 2.5; g.beginPath(); g.moveTo(x - r * 0.5, y - r * 0.2); g.lineTo(x - r * 0.1, y + r * 0.1); g.lineTo(x + r * 0.3, y - r * 0.3); g.moveTo(x - r * 0.1, y + r * 0.1); g.lineTo(x, y + r * 0.5); g.stroke(); } };
  for (const h of f.hands) {
    const sx = gx - 110 + h.i * 30, sy = ay - 420 + h.i * 20 + breathe, mx = (sx + h.x) / 2, my = Math.min(sy, h.y) - 60 + h.i * 40;
    // a sinew of lava holds the rocks of the arm together
    g.lineCap = 'round'; g.beginPath(); g.moveTo(sx, sy); g.quadraticCurveTo(mx, my, h.x, h.y); g.strokeStyle = INK; g.lineWidth = 34; g.stroke();
    g.strokeStyle = h.broke ? '#4a2418' : `rgba(255,${120 + Math.sin(t * 4 + h.i) * 30 | 0},40,1)`; g.lineWidth = 24; g.stroke();
    for (const u of [0.15, 0.4, 0.65]) { const x = (1 - u) * (1 - u) * sx + 2 * u * (1 - u) * mx + u * u * h.x, y = (1 - u) * (1 - u) * sy + 2 * u * (1 - u) * my + u * u * h.y; rock(x, y, 34, 0.6); }
  }
  // the body: a mountain of rock plates with lava showing between them
  g.save(); g.translate(gx + sh, ay + breathe * 0.3);
  g.beginPath(); g.moveTo(-200, 10); g.lineTo(-170, -300); g.quadraticCurveTo(-150, -440, 0, -450); g.quadraticCurveTo(150, -440, 170, -300); g.lineTo(200, 10); g.closePath(); fillInk(g, fl ? '#fff' : '#2e1e1a', 6);
  g.save(); g.clip(); g.strokeStyle = `rgba(255,130,40,${0.55 + Math.sin(t * 3) * 0.2})`; g.lineWidth = 5; for (const [x0, y0, x1, y1] of [[-150, -100, -60, -200], [-60, -200, -120, -330], [90, -60, 140, -220], [140, -220, 60, -380], [-40, -40, 40, -120]]) { g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.stroke(); } g.restore();
  for (const [x, y, r] of [[-120, -200, 54], [110, -160, 60], [-90, -360, 50], [100, -360, 48], [0, -60, 70]]) rock(x, y, r, 0.3);
  // the chest: a plate over the core, or the core itself, blazing
  const cy = -330;
  if (open || f.st === 'regrow') {
    const p = 0.7 + Math.sin(t * 14) * 0.3, k = f.st === 'regrow' ? 1 - f.tt / 1.4 : 0;
    g.save(); g.globalCompositeOperation = 'lighter'; const cg = g.createRadialGradient(0, cy, 0, 0, cy, 140); cg.addColorStop(0, `rgba(255,250,220,${p})`); cg.addColorStop(0.3, `rgba(255,170,60,${0.8 * p})`); cg.addColorStop(1, 'rgba(255,60,10,0)'); g.fillStyle = cg; g.fillRect(-140, cy - 140, 280, 280); g.restore();
    g.beginPath(); g.arc(0, cy, 44, 0, TAU); fillInk(g, `rgba(255,${200 + p * 50 | 0},${120 + p * 90 | 0},1)`, 4);
    for (let i = 0; i < 3; i++) { g.strokeStyle = `rgba(255,240,180,${0.6 - i * 0.18})`; g.lineWidth = 3; g.beginPath(); g.arc(0, cy, 50 + ((t * 60 + i * 20) % 60), 0, TAU); g.stroke(); }
    if (k > 0) { g.globalAlpha = k; g.beginPath(); roundRect(g, -80, cy - 70, 160, 140, 24); fillInk(g, '#4a3028', 5); g.globalAlpha = 1; }
  } else {
    g.beginPath(); roundRect(g, -80, cy - 70, 160, 140, 24); fillInk(g, fl ? '#fff' : '#4a3028', 5);
    g.strokeStyle = `rgba(255,150,50,${0.5 + Math.sin(t * 4) * 0.3})`; g.lineWidth = 3; g.beginPath(); g.moveTo(-40, cy - 50); g.lineTo(-10, cy); g.lineTo(-30, cy + 40); g.moveTo(-10, cy); g.lineTo(30, cy - 10); g.stroke();
    const n = f.hands.filter(h => h.broke).length; if (n) { g.strokeStyle = INK; g.lineWidth = 3; g.beginPath(); g.moveTo(-70, cy - 20); g.lineTo(-20, cy + 10); g.lineTo(10, cy - 30); g.lineTo(60, cy + 20); g.stroke(); }
  }
  // the head: a craggy brow, two furnace eyes, a jaw that drops when he roars
  g.save(); g.translate(0, -480);
  g.beginPath(); g.moveTo(-70, 30); g.lineTo(-80, -30); g.lineTo(-40, -70); g.lineTo(40, -70); g.lineTo(80, -30); g.lineTo(70, 30); g.closePath(); fillInk(g, fl ? '#fff' : '#3a2620', 5);
  const eye = ph2 ? '#fff0b0' : '#ffb03a';
  for (const ex of [-30, 30]) { g.save(); g.shadowColor = eye; g.shadowBlur = 22; g.fillStyle = eye; g.beginPath(); g.moveTo(ex - 18, -16); g.lineTo(ex + 18, -16 + (ex < 0 ? 8 : -8) * 0); g.lineTo(ex + 12, -2); g.lineTo(ex - 12, -2); g.closePath(); g.fill(); g.restore(); }
  g.beginPath(); g.moveTo(-60, -26); g.lineTo(-8, -14); g.moveTo(60, -26); g.lineTo(8, -14); ink(g, 6);
  const jaw = roar ? 26 : 6; g.fillStyle = '#ff7a2a'; g.fillRect(-40, 14, 80, jaw); g.beginPath(); roundRect(g, -50, 14 + jaw, 100, 26, 8); fillInk(g, fl ? '#fff' : '#2e1e1a', 4);
  g.restore();
  g.restore();
  // the fists: crystals on their backs, cooling dark while stuck in the floor
  for (const h of f.hands) {
    const cool = h.st === 'stuck' ? 1 - Math.max(0, h.tt) / 2.2 * 0 : 0, hot = h.st === 'drop' || h.st === 'sweep' || h.st === 'reach' || h.st === 'track';
    g.save(); g.translate(h.x, h.y);
    if (h.st === 'track') { g.fillStyle = 'rgba(255,60,30,.25)'; g.beginPath(); g.ellipse(0, ay - h.y, 70, 12, 0, 0, TAU); g.fill(); }
    g.beginPath(); for (let k = 0; k < 10; k++) { const a = k / 10 * TAU, rr = 52 * (k % 2 ? 0.88 : 1.04); g.lineTo(Math.cos(a) * rr, Math.sin(a) * rr); } g.closePath();
    fillInk(g, h.flash > 0 ? '#fff' : h.broke ? '#241614' : h.st === 'stuck' ? '#3a2a2a' : '#3e2620', 5);
    g.strokeStyle = h.broke ? 'rgba(80,40,30,.8)' : `rgba(255,${hot ? 200 : 120},50,${hot ? 0.95 : 0.55})`; g.lineWidth = 3; for (const s2 of [-1, 1]) { g.beginPath(); g.moveTo(s2 * 30, 10); g.lineTo(s2 * 10, 20); g.lineTo(s2 * 22, 36); g.stroke(); }
    for (const kx of [-24, -8, 8, 24]) { g.beginPath(); g.arc(kx, 34, 9, 0, Math.PI); ink(g, 3); }
    if (!h.broke) {
      // the crystal: a cluster of blue-white shards, blazing while it is soft
      const soft = h.st === 'stuck', gr = f.st === 'regrow' ? Math.max(0.2, 1 - f.tt / 1.4) : 1, p = soft ? 0.7 + Math.sin(t * 16) * 0.3 : 0.4;
      g.save(); g.translate(0, -40); g.scale(gr, gr);
      if (soft) { g.save(); g.globalCompositeOperation = 'lighter'; const cg = g.createRadialGradient(0, 0, 0, 0, 0, 50); cg.addColorStop(0, `rgba(200,250,255,${0.8 * p})`); cg.addColorStop(1, 'rgba(80,200,255,0)'); g.fillStyle = cg; g.fillRect(-50, -50, 100, 100); g.restore(); }
      for (const [dx, hh, a] of [[-10, 26, -0.4], [0, 36, 0], [11, 24, 0.45]]) { g.save(); g.rotate(a); g.beginPath(); g.moveTo(dx - 7, 6); g.lineTo(dx, -hh); g.lineTo(dx + 7, 6); g.closePath(); fillInk(g, h.flash > 0 ? '#fff' : soft ? '#d8faff' : '#6ac8e8', 3); g.restore(); }
      const dmg = 1 - h.hp / 6; if (dmg > 0.3) { g.strokeStyle = INK; g.lineWidth = 1.8; g.beginPath(); g.moveTo(-4, -20); g.lineTo(2, -8); g.lineTo(-2, 2); g.stroke(); }
      g.restore();
    }
    g.restore();
    if (h.st === 'stuck' && Math.random() < 0.3) steam(h.x + rand(-40, 40), h.y - 30, 1, 0, -60);
  }
  for (const h of f.hands) if (h.st === 'reach') { g.strokeStyle = 'rgba(255,90,40,.5)'; g.lineWidth = 6; g.setLineDash([18, 12]); g.beginPath(); g.moveTo(h.x, ay - 6); g.lineTo(gx - 200, ay - 6); g.stroke(); g.setLineDash([]); }
  if (roar && Math.random() < 0.6) sparks(gx + rand(-80, 80), ay - 520, 2, -Math.PI / 2, 1.4, 300, '#ffb03a');
}
/* ---------------- The Drowned Idol: a great stone face in the temple wall ---------------- */
function drawIdol(g, f, t, s) {
  const cx = f.cx, cy = f.cy, bad = f.st === 'wrong', open = f.jaw, sh = bad ? Math.sin(t * 50) * 3 : 0;
  g.save(); g.translate(cx + sh, cy); g.scale(0.85, 0.85);
  // the face: a carved stone slab, vines over it, water running from the corners of the mouth
  g.beginPath(); g.moveTo(-210, 220); g.lineTo(-230, -80); g.quadraticCurveTo(-220, -260, 0, -270); g.quadraticCurveTo(220, -260, 230, -80); g.lineTo(210, 220); g.closePath(); fillInk(g, f.flash > 0 ? '#fff' : '#2e4448', 6);
  g.save(); g.clip(); g.fillStyle = 'rgba(255,255,255,.05)'; for (let y = -260; y < 220; y += 46) g.fillRect(-240, y, 480, 3); g.restore();
  // brow and nose
  g.beginPath(); g.moveTo(-170, -96); g.quadraticCurveTo(-100, -120, -30, -92); g.lineTo(0, -60); g.lineTo(30, -92); g.quadraticCurveTo(100, -120, 170, -96); ink(g, 7);
  g.beginPath(); g.moveTo(0, -60); g.lineTo(-24, 30); g.lineTo(24, 30); g.closePath(); fillInk(g, '#26383c', 4);
  // the mouth: a dark slot, the jaw dropping to show the gem
  const jy = 70 + open * 70;
  g.fillStyle = '#041014'; g.beginPath(); roundRect(g, -110, 64, 220, 12 + open * 92, 10); g.fill(); ink(g, 4);
  if (open > 0.15) {
    const p = 0.7 + Math.sin(t * 10) * 0.3; g.save(); g.globalCompositeOperation = 'lighter'; const gg = g.createRadialGradient(0, 120, 0, 0, 120, 110); gg.addColorStop(0, `rgba(200,255,240,${0.9 * p * open})`); gg.addColorStop(1, 'rgba(60,220,200,0)'); g.fillStyle = gg; g.fillRect(-110, 10, 220, 220); g.restore();
    g.save(); g.translate(0, 120); g.scale(open, open); g.beginPath(); g.moveTo(0, -32); g.lineTo(28, -8); g.lineTo(18, 28); g.lineTo(-18, 28); g.lineTo(-28, -8); g.closePath(); fillInk(g, f.flash > 0 ? '#fff' : '#7affe0', 4);
    g.strokeStyle = 'rgba(255,255,255,.7)'; g.lineWidth = 2; g.beginPath(); g.moveTo(0, -32); g.lineTo(0, 28); g.moveTo(-28, -8); g.lineTo(28, -8); g.stroke(); g.restore();
  }
  g.beginPath(); g.moveTo(-130, jy); g.lineTo(130, jy); g.lineTo(110, jy + 70); g.quadraticCurveTo(0, jy + 100, -110, jy + 70); g.closePath(); fillInk(g, '#2a3e42', 5);
  for (let x = -90; x <= 90; x += 30) { g.fillStyle = '#d8e4d8'; g.fillRect(x - 8, jy - 2, 16, 12); }
  for (const s2 of [-1, 1]) { const wx = s2 * 112, gl = g.createLinearGradient(0, 70, 0, 230); gl.addColorStop(0, 'rgba(160,255,240,.6)'); gl.addColorStop(1, 'rgba(160,255,240,0)'); g.fillStyle = gl; g.fillRect(wx - 6, 70, 12, 160); }
  // the three rune eyes
  const RN = [[-100, -40], [100, -40], [0, -160]];
  RN.forEach(([dx, dy], i) => {
    const lit = f.lit === i, done = f.st === 'answer' && f.seq.slice(0, f.got).includes(i) && f.seq.indexOf(i) < f.got, ready = f.st === 'answer';
    const col = bad ? '#ff4a3a' : lit ? '#ffffff' : done ? '#7aff8a' : ready ? '#7affe0' : '#3a7a6a', glow = bad ? 0.8 : lit ? 1 : ready ? 0.45 + Math.sin(t * 5 + i) * 0.15 : 0.15;
    g.save(); g.translate(dx, dy);
    if (glow > 0.2) { g.save(); g.globalCompositeOperation = 'lighter'; const rg = g.createRadialGradient(0, 0, 0, 0, 0, 90); rg.addColorStop(0, `rgba(${bad ? '255,90,60' : lit ? '220,255,250' : '120,255,220'},${glow})`); rg.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = rg; g.fillRect(-90, -90, 180, 180); g.restore(); }
    g.beginPath(); g.arc(0, 0, 34, 0, TAU); fillInk(g, '#16282a', 5);
    g.strokeStyle = col; g.lineWidth = lit ? 6 : 4; g.lineCap = 'round'; g.beginPath();
    if (i === 0) { g.moveTo(-14, -14); g.lineTo(14, 14); g.moveTo(14, -14); g.lineTo(-14, 14); }
    else if (i === 1) { g.arc(0, 0, 15, 0, TAU); g.moveTo(0, -22); g.lineTo(0, 22); }
    else { g.moveTo(0, -18); g.lineTo(16, 12); g.lineTo(-16, 12); g.closePath(); }
    g.stroke(); g.restore();
  });
  // how far through the answer you are: pips over the brow
  if (f.st === 'answer' || f.st === 'show') for (let k = 0; k < f.seq.length; k++) { g.beginPath(); g.arc((k - (f.seq.length - 1) / 2) * 26, -232, 8, 0, TAU); fillInk(g, f.st === 'answer' && k < f.got ? '#7aff8a' : '#16282a', 3); }
  // vines
  g.strokeStyle = '#2a6a4a'; g.lineWidth = 6; for (const [x0, l] of [[-180, 240], [150, 180], [-60, 120]]) { g.beginPath(); g.moveTo(x0, -250); g.quadraticCurveTo(x0 + Math.sin(t + x0) * 16, -250 + l * 0.5, x0 + 10, -250 + l); g.stroke(); }
  g.restore();
}
/* ---------------- Queen Bzzz: a mechanical queen bee, and her flower ---------------- */
function drawBee(g, f, t, s) {
  const cx = (f.ax0 + f.ax1) / 2, ay = f.ay, sip = f.st === 'sip', fl = f.flash > 0;
  // the great flower she drinks from
  g.save(); g.translate(cx, ay);
  g.strokeStyle = INK; g.lineWidth = 12; g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(20, -90, 0, -170); g.stroke(); g.strokeStyle = '#5cc84c'; g.lineWidth = 7; g.stroke();
  for (const s2 of [-1, 1]) { g.beginPath(); g.moveTo(4, -70); g.quadraticCurveTo(s2 * 60, -110, s2 * 80, -70); g.quadraticCurveTo(s2 * 40, -60, 4, -70); fillInk(g, '#7ad86a', 3); }
  for (let k = 0; k < 8; k++) { g.save(); g.translate(0, -175); g.rotate(k * Math.PI / 4 + Math.sin(t) * 0.05); g.beginPath(); g.ellipse(0, -34, 18, 34, 0, 0, TAU); fillInk(g, sip ? '#ffe0ee' : '#ff9ac8', 3); g.restore(); }
  g.beginPath(); g.arc(0, -175, 22, 0, TAU); fillInk(g, '#ffd23f', 3);
  g.restore();
  // honey puddle when she is stuck
  if (f.st === 'stuck') { g.fillStyle = 'rgba(255,190,40,.85)'; g.beginPath(); g.ellipse(f.x, ay - 2, 130, 16, 0, 0, TAU); g.fill(); ink(g, 3); }
  g.save(); g.translate(f.x, f.y + (f.st === 'fly' ? Math.sin(t * 4) * 6 : 0)); g.scale(f.face, 1);
  const tilt = f.st === 'dive' ? Math.atan2(f.vy, Math.abs(f.vx)) * 0.5 : f.st === 'stuck' ? 0.3 : 0; g.rotate(tilt);
  // wings: a blur of beats (stuck: limp)
  const wb = f.st === 'stuck' ? 0.2 : Math.sin(t * 60) * 0.5;
  for (const s2 of [-1, 1]) { g.save(); g.translate(-6, -40); g.rotate(-0.4 + wb * s2 * 0.6); g.globalAlpha = 0.65; g.beginPath(); g.ellipse(-20, -40, 30, 56, -0.3, 0, TAU); fillInk(g, '#e8f6ff', 3); g.globalAlpha = 1; g.restore(); }
  // the abdomen: striped, with three honey pods
  g.save(); g.translate(-46, 20); g.rotate(0.3); g.beginPath(); g.ellipse(0, 0, 58, 42, 0, 0, TAU); fillInk(g, fl ? '#fff' : '#ffc93a', 4);
  g.save(); g.clip(); g.fillStyle = '#2b2238'; for (const x of [-30, -6, 18]) g.fillRect(x, -50, 12, 100); g.restore(); g.beginPath(); g.ellipse(0, 0, 58, 42, 0, 0, TAU); ink(g, 4);
  g.beginPath(); g.moveTo(-56, -6); g.lineTo(-84, 4); g.lineTo(-56, 12); g.closePath(); fillInk(g, '#c9c3cf', 3);   // the stinger
  g.restore();
  POD_XY.forEach(([dx, dy], i) => {
    if (f.pods[i] <= 0) { g.beginPath(); g.arc(dx, dy, 8, 0, TAU); fillInk(g, '#5a3a1a', 2.5); return; }
    const p = sip ? 0.7 + Math.sin(t * 12 + i) * 0.3 : 0.3;
    if (sip) { g.save(); g.globalCompositeOperation = 'lighter'; const hg = g.createRadialGradient(dx, dy, 0, dx, dy, 34); hg.addColorStop(0, `rgba(255,220,100,${p})`); hg.addColorStop(1, 'rgba(255,170,30,0)'); g.fillStyle = hg; g.fillRect(dx - 34, dy - 34, 68, 68); g.restore(); }
    g.beginPath(); g.arc(dx, dy, 14 * (f.pods[i] < 2 ? 0.85 : 1), 0, TAU); fillInk(g, sip ? '#ffd860' : '#d89a20', 3); g.fillStyle = 'rgba(255,255,255,.7)'; g.beginPath(); g.arc(dx - 4, dy - 5, 3.5, 0, TAU); g.fill();
  });
  // thorax and head, with a crown
  g.beginPath(); g.ellipse(10, -6, 36, 32, 0, 0, TAU); fillInk(g, fl ? '#fff' : '#2b2238', 4);
  g.fillStyle = 'rgba(255,220,120,.6)'; for (let k = 0; k < 5; k++) { g.beginPath(); g.arc(-4 + k * 7, -26 + (k % 2) * 4, 3, 0, TAU); g.fill(); }
  g.beginPath(); g.arc(46, -14, 26, 0, TAU); fillInk(g, fl ? '#fff' : '#ffc93a', 4);
  const eyeC = f.st === 'aim' || f.st === 'dive' ? '#ff4a3a' : f.st === 'stuck' ? '#ffffff' : '#2b2238';
  g.beginPath(); g.ellipse(58, -18, 9, 12, 0.2, 0, TAU); fillInk(g, eyeC, 2.5); g.fillStyle = '#fff'; g.beginPath(); g.arc(60, -22, 3, 0, TAU); g.fill();
  for (const s2 of [0, 1]) { g.beginPath(); g.moveTo(40 + s2 * 12, -36); g.quadraticCurveTo(50 + s2 * 20, -70, 70 + s2 * 16, -66); ink(g, 3); g.beginPath(); g.arc(70 + s2 * 16, -66, 4, 0, TAU); fillInk(g, '#ffd23f', 2); }
  g.beginPath(); g.moveTo(30, -36); g.lineTo(32, -52); g.lineTo(40, -42); g.lineTo(46, -56); g.lineTo(52, -42); g.lineTo(60, -52); g.lineTo(60, -34); g.closePath(); fillInk(g, '#ffd23f', 2.5);
  // legs
  for (const lx of [-4, 12, 26]) { g.beginPath(); g.moveTo(lx, 20); g.lineTo(lx - 6, 44); g.lineTo(lx + 2, 52); ink(g, 3); }
  g.restore();
  if (f.st === 'stuck') dizzy(g, f.x, f.y - 90, t);
}
/* ---------------- The Angler: a great mechanical anglerfish in the dark ---------------- */
function drawAngler(g, f, t, s) {
  const { lx, ly } = s.anglerXY(f), st = f.st, fl = f.flash > 0, jaw = st === 'lunge' ? 1 : st === 'dazzle' ? 0.9 : st === 'eyes' ? 0.4 : 0.15 + Math.sin(t * 2) * 0.05;
  const lit = st === 'charge' ? 0.7 + Math.sin(t * 20) * 0.3 : st === 'flash' ? 1.5 : 0.5;
  // in hiding only the eyes show, two coals far off in the dark
  if (st === 'hide' || st === 'eyes') {
    const a = st === 'eyes' ? 1 : 0.3; for (const dy of [-30, -20]) { g.save(); g.shadowColor = '#ffe06a'; g.shadowBlur = 20; g.fillStyle = `rgba(255,230,120,${a})`; g.beginPath(); g.arc(f.x + f.face * 60, f.y + dy, st === 'eyes' ? 9 : 5, 0, TAU); g.fill(); g.restore(); }
    if (st !== 'eyes') return;
  }
  g.save(); g.translate(f.x, f.y); g.scale(f.face, 1);
  // tail and fins
  const sw = Math.sin(t * 4) * 0.25;
  g.save(); g.translate(-150, 0); g.rotate(sw); g.beginPath(); g.moveTo(0, 0); g.lineTo(-90, -60); g.quadraticCurveTo(-70, 0, -90, 60); g.closePath(); fillInk(g, fl ? '#fff' : '#1a2a44', 4); g.restore();
  g.beginPath(); g.moveTo(-60, -80); g.quadraticCurveTo(-20, -150, 40, -96); fillInk(g, '#1a2a44', 4);
  // body
  g.beginPath(); g.ellipse(0, 0, 170, 100, 0, 0, TAU); fillInk(g, fl ? '#fff' : '#22344e', 6);
  g.fillStyle = 'rgba(90,232,255,.25)'; for (let k = 0; k < 7; k++) { g.beginPath(); g.arc(-110 + k * 30, 40 + (k % 2) * 10, 6, 0, TAU); g.fill(); }
  g.strokeStyle = 'rgba(160,200,240,.35)'; g.lineWidth = 3; for (const x of [-90, -50, -10]) { g.beginPath(); g.arc(x, 0, 60, -0.8, 0.8); g.stroke(); }
  // the jaw: hinged, with a forest of teeth, and the glow of the gullet behind when it hangs open
  g.save(); g.translate(110, 10);
  if (jaw > 0.3) { const gp = st === 'dazzle' ? 0.7 + Math.sin(t * 12) * 0.3 : 0.4; g.save(); g.globalCompositeOperation = 'lighter'; const gg = g.createRadialGradient(0, 0, 0, 0, 0, 70); gg.addColorStop(0, `rgba(255,140,90,${gp})`); gg.addColorStop(1, 'rgba(255,60,40,0)'); g.fillStyle = gg; g.fillRect(-70, -70, 140, 140); g.restore(); g.beginPath(); g.ellipse(0, 0, 36, 36 * jaw, 0, 0, TAU); fillInk(g, '#5a0a1a', 3); }
  g.beginPath(); g.moveTo(-40, -20); g.lineTo(70, -40 - jaw * 30); g.lineTo(70, -30 - jaw * 30); g.lineTo(-30, -10); fillInk(g, '#22344e', 4);
  g.fillStyle = '#e8eef8'; for (let k = 0; k < 6; k++) { const x = -20 + k * 16; g.beginPath(); g.moveTo(x, -16 - jaw * 4 - k * 4 * jaw); g.lineTo(x + 5, 4 - jaw * 4 - k * 4 * jaw); g.lineTo(x + 10, -16 - jaw * 4 - k * 4 * jaw); g.fill(); }
  g.save(); g.rotate(jaw * 0.6); g.beginPath(); g.moveTo(-40, 10); g.lineTo(80, 20); g.quadraticCurveTo(70, 50, -20, 50); g.closePath(); fillInk(g, fl ? '#fff' : '#1a2a44', 4);
  g.fillStyle = '#e8eef8'; for (let k = 0; k < 6; k++) { const x = -20 + k * 16; g.beginPath(); g.moveTo(x, 14); g.lineTo(x + 5, -6); g.lineTo(x + 10, 14); g.fill(); } g.restore();
  g.restore();
  // eye
  g.beginPath(); g.arc(60, -30, 18, 0, TAU); fillInk(g, '#0a0a14', 3); g.save(); g.shadowColor = '#ffe06a'; g.shadowBlur = 14; g.fillStyle = st === 'dazzle' ? '#ffffff' : '#ffe06a'; g.beginPath(); g.arc(64, -30, 8, 0, TAU); g.fill(); g.restore();
  if (st === 'dazzle') { g.beginPath(); g.moveTo(54, -40); g.lineTo(72, -20); g.moveTo(72, -40); g.lineTo(54, -20); g.strokeStyle = '#0a0a14'; g.lineWidth = 3; g.stroke(); }
  // the lure on its stalk
  g.lineCap = 'round'; g.beginPath(); g.moveTo(40, -90); g.quadraticCurveTo(140, -200, 190, -120 + Math.sin(f.t * 2) * 10); g.strokeStyle = INK; g.lineWidth = 8; g.stroke(); g.strokeStyle = '#3a4e6e'; g.lineWidth = 4; g.stroke();
  g.restore();
  const R = st === 'charge' ? 22 : 14;
  g.save(); g.globalCompositeOperation = 'lighter'; const lg = g.createRadialGradient(lx, ly, 0, lx, ly, R * 4 * lit); lg.addColorStop(0, `rgba(255,250,200,${Math.min(1, lit)})`); lg.addColorStop(0.4, `rgba(140,240,255,${0.6 * Math.min(1, lit)})`); lg.addColorStop(1, 'rgba(60,200,255,0)'); g.fillStyle = lg; g.fillRect(lx - R * 6, ly - R * 6, R * 12, R * 12); g.restore();
  g.beginPath(); g.arc(lx, ly, R, 0, TAU); fillInk(g, st === 'charge' ? '#ffffff' : '#bff8ff', 3);
  if (st === 'dazzle') dizzy(g, f.x + f.face * 60, f.y - 130, t);
}
/* ---------------- Count Flicker: a ghost, and the hall's three lamps ---------------- */
function drawFlicker(g, f, t, s) {
  for (const l of f.lamps) {
    g.strokeStyle = INK; g.lineWidth = 3; g.beginPath(); g.moveTo(l.x, l.y - 400); g.lineTo(l.x, l.y - 24); g.stroke();
    const on = l.on > 0, k = on ? Math.min(1, l.on) : 0;
    if (on) { g.save(); g.globalCompositeOperation = 'lighter'; const lg = g.createRadialGradient(l.x, l.y, 0, l.x, l.y, 330); lg.addColorStop(0, `rgba(255,220,150,${0.35 * k})`); lg.addColorStop(1, 'rgba(255,200,120,0)'); g.fillStyle = lg; g.beginPath(); g.arc(l.x, l.y, 330, 0, TAU); g.fill(); g.restore(); g.strokeStyle = `rgba(255,220,150,${0.35 * k})`; g.lineWidth = 2; g.setLineDash([8, 8]); g.beginPath(); g.arc(l.x, l.y, 330, 0, TAU); g.stroke(); g.setLineDash([]); }
    g.beginPath(); g.moveTo(l.x - 18, l.y - 24); g.lineTo(l.x + 18, l.y - 24); g.lineTo(l.x + 22, l.y + 18); g.lineTo(l.x - 22, l.y + 18); g.closePath(); fillInk(g, on ? '#ffe6a0' : '#3a3044', 3);
    g.fillStyle = '#2a2430'; g.fillRect(l.x - 24, l.y + 16, 48, 8); g.fillRect(l.x - 20, l.y - 30, 40, 7);
    if (on && l.on < 1.5 && Math.sin(t * 30) > 0) { g.fillStyle = 'rgba(40,20,40,.6)'; g.fillRect(l.x - 18, l.y - 22, 36, 38); }
  }
  if (f.st === 'gone') return;
  const sol = f.solid, a = f.st === 'appear' ? 0.25 + (1 - f.tt / 0.75) * 0.5 : 0.22 + sol * 0.78, fl = f.flash > 0;
  g.save(); g.globalAlpha = a; g.translate(f.x + (f.st === 'appear' ? Math.sin(t * 60) * 3 : 0), f.y + Math.sin(t * 2.5) * 8);
  // the sheet: a tall wavy ghost, a tattered hem, a top hat and a monocle
  g.beginPath(); g.moveTo(-48, 40); g.quadraticCurveTo(-56, -60, 0, -70); g.quadraticCurveTo(56, -60, 48, 40);
  for (let k = 0; k <= 6; k++) { const x = 48 - k * 16, y = 52 + (k % 2 ? -12 : 6) + Math.sin(t * 6 + k) * 5; g.lineTo(x, y); } g.closePath(); fillInk(g, fl ? '#fff' : sol > 0.5 ? '#e8e4f4' : '#b8b0e0', 4);
  g.beginPath(); g.ellipse(0, -76, 34, 7, 0, 0, TAU); fillInk(g, '#2b2238', 3); g.beginPath(); roundRect(g, -20, -116, 40, 40, 4); fillInk(g, '#2b2238', 3); g.fillStyle = '#c8302a'; g.fillRect(-20, -86, 40, 6);
  for (const ex of [-14, 14]) { g.beginPath(); g.ellipse(ex, -32, 8, 12, 0, 0, TAU); fillInk(g, '#1c1226', 2); }
  g.strokeStyle = '#ffc93a'; g.lineWidth = 2; g.beginPath(); g.arc(14, -32, 11, 0, TAU); g.stroke();
  g.beginPath(); g.ellipse(0, -6, 10, 6 + Math.sin(t * 3) * 3, 0, 0, TAU); fillInk(g, '#1c1226', 2);
  for (const sx of [-1, 1]) { g.beginPath(); g.moveTo(sx * 40, -10); g.quadraticCurveTo(sx * (70 + (f.st === 'swipe' ? 40 : 0)), -30, sx * (66 + (f.st === 'swipe' ? 50 : 0)), 10); ink(g, 5); }
  // the heart-lantern in his chest: what the light lets you hit
  const hp = 0.6 + Math.sin(t * 6) * 0.4; g.save(); g.globalCompositeOperation = 'lighter'; const hg = g.createRadialGradient(0, 12, 0, 0, 12, 40); hg.addColorStop(0, `rgba(255,120,160,${0.5 + sol * 0.5 * hp})`); hg.addColorStop(1, 'rgba(255,80,120,0)'); g.fillStyle = hg; g.fillRect(-40, -28, 80, 80); g.restore();
  g.beginPath(); g.moveTo(0, 26); g.bezierCurveTo(-22, 10, -14, -6, 0, 4); g.bezierCurveTo(14, -6, 22, 10, 0, 26); fillInk(g, sol > 0.5 ? '#ff5f8a' : '#c88aa8', 2.5);
  g.restore();
}
/* ---------------- Ringmaster Rex: the dunk tank, the targets, and the man himself ---------------- */
function drawRing(g, f, t, s) {
  const cx = (f.ax0 + f.ax1) / 2, ay = f.ay, fl = f.flash > 0, dunked = f.st === 'dunked' || f.st === 'drop' || f.st === 'climb';
  // the rail the targets ride on
  g.strokeStyle = INK; g.lineWidth = 8; g.beginPath(); g.moveTo(f.ax0 + 120, f.ay - 520); g.lineTo(f.ax1 - 120, f.ay - 520); g.stroke(); g.strokeStyle = '#ffd23f'; g.lineWidth = 4; g.stroke();
  const target = (x, y, skull) => { g.save(); g.translate(x, y); for (const [r, c] of [[28, skull ? '#2b2238' : '#ff4f5f'], [20, '#fff'], [12, skull ? '#2b2238' : '#ff4f5f'], [5, '#fff']]) { g.beginPath(); g.arc(0, 0, r, 0, TAU); g.fillStyle = c; g.fill(); } g.beginPath(); g.arc(0, 0, 28, 0, TAU); ink(g, 3);
    if (skull) { g.fillStyle = '#fff'; g.beginPath(); g.arc(0, -3, 9, 0, TAU); g.fill(); g.fillStyle = INK; g.fillRect(-5, -5, 3, 3); g.fillRect(2, -5, 3, 3); g.fillRect(-3, 4, 6, 3); }
    g.restore(); };
  target(f.tx, f.ty, false); if (f.hp <= f.max / 2) target(f.dx, f.ty, true);
  // the dunk tank: glass, water, a seat on an arm, and a little bell
  const top = ay - 190;
  g.fillStyle = 'rgba(120,200,255,.45)'; g.fillRect(cx - 120, top + 30, 240, 160); g.strokeStyle = 'rgba(255,255,255,.6)'; g.lineWidth = 2; for (let k = 0; k < 5; k++) { g.beginPath(); g.moveTo(cx - 110 + k * 50, top + 40 + Math.sin(t * 3 + k) * 4); g.lineTo(cx - 80 + k * 50, top + 40 + Math.sin(t * 3 + k + 1) * 4); g.stroke(); }
  g.beginPath(); g.rect(cx - 120, top, 240, 190); ink(g, 5); g.fillStyle = 'rgba(255,255,255,.25)'; g.fillRect(cx - 108, top + 10, 12, 160);
  g.fillStyle = '#c8302a'; g.fillRect(cx - 130, top - 8, 260, 14); g.strokeRect(cx - 130, top - 8, 260, 14);
  g.save(); g.translate(cx + 110, ay - 290); g.rotate(f.st === 'seat' ? 0 : 1.2); g.fillStyle = '#ffd23f'; g.fillRect(-150, -6, 150, 12); g.strokeStyle = INK; g.lineWidth = 3; g.strokeRect(-150, -6, 150, 12); g.restore();
  g.fillStyle = '#5a3a2a'; g.fillRect(cx + 106, ay - 300, 12, 110); g.strokeRect(cx + 106, ay - 300, 12, 110);
  // Rex: round body in a red coat, a big moustache, a top hat (off when he is dunked: then the glass dome shows)
  g.save(); g.translate(f.x, f.y); g.scale(f.face, 1);
  if (f.st === 'dunked') { g.save(); g.beginPath(); g.rect(-200, -400, 400, 400 + (top + 30 - f.y)); g.clip(); }
  g.beginPath(); g.ellipse(0, 6, 44, 50, 0, 0, TAU); fillInk(g, fl ? '#fff' : '#c8302a', 4);
  g.fillStyle = '#ffd23f'; for (const y of [-14, 6, 26]) { g.beginPath(); g.arc(0, y, 4, 0, TAU); g.fill(); }
  g.beginPath(); g.moveTo(-30, -26); g.lineTo(0, 0); g.lineTo(30, -26); ink(g, 3);
  g.beginPath(); g.arc(0, -46, 28, 0, TAU); fillInk(g, fl ? '#fff' : '#f2c8a0', 4);
  for (const ex of [-10, 12]) { g.beginPath(); g.arc(ex, -50, 4, 0, TAU); g.fillStyle = INK; g.fill(); }
  g.fillStyle = INK; g.beginPath(); g.moveTo(0, -38); g.quadraticCurveTo(-18, -44, -30, -32); g.quadraticCurveTo(-16, -34, 0, -32); g.quadraticCurveTo(16, -34, 30, -32); g.quadraticCurveTo(18, -44, 0, -38); g.fill();
  if (dunked) {
    const p = 0.6 + Math.sin(t * 10) * 0.4; g.save(); g.globalCompositeOperation = 'lighter'; const dg = g.createRadialGradient(0, -74, 0, 0, -74, 40); dg.addColorStop(0, `rgba(160,255,255,${p})`); dg.addColorStop(1, 'rgba(60,200,255,0)'); g.fillStyle = dg; g.fillRect(-40, -114, 80, 80); g.restore();
    g.beginPath(); g.arc(0, -66, 22, Math.PI, 0); g.closePath(); fillInk(g, 'rgba(200,250,255,.7)', 3); g.strokeStyle = '#ff5fa2'; g.lineWidth = 3; g.beginPath(); g.moveTo(-10, -72); g.quadraticCurveTo(-4, -84, 2, -72); g.quadraticCurveTo(8, -84, 12, -72); g.stroke();
  } else { g.beginPath(); g.ellipse(0, -72, 34, 7, 0, 0, TAU); fillInk(g, '#2b2238', 3); g.beginPath(); roundRect(g, -20, -118, 40, 46, 4); fillInk(g, '#2b2238', 3); g.fillStyle = '#ffd23f'; g.fillRect(-20, -84, 40, 7); }
  if (f.st === 'seat') { const j = t * 6; for (let k = 0; k < 3; k++) { const a = j + k * TAU / 3; g.beginPath(); g.arc(Math.cos(a) * 40 + 30, -110 + Math.sin(a) * 22, 7, 0, TAU); fillInk(g, ['#2b2238', '#ff4f5f', '#ffd23f'][k], 2); } }
  if (f.st === 'dunked') g.restore();
  g.restore();
  if (f.st === 'dunked') { const hx = f.x + 60 + Math.sin(t) * 20; g.save(); g.translate(hx, top + 36 + Math.sin(t * 3) * 4); g.rotate(0.3); g.beginPath(); g.ellipse(0, 0, 34, 7, 0, 0, TAU); fillInk(g, '#2b2238', 3); g.beginPath(); roundRect(g, -20, -46, 40, 46, 4); fillInk(g, '#2b2238', 3); g.restore(); }
}
/* ---------------- Sheriff Sixgun: a tin-star robot cowboy (and his steam horse) ---------------- */
function drawSheriff(g, f, t, s) {
  const st = f.st, F = f.face, fl = f.flash > 0, ay = f.ay, riding = st === 'mount' || st === 'gallop' || st === 'crash';
  const walk = st === 'walk' || st === 'pace' ? Math.sin(f.t * 9) : 0, rise = riding ? 70 : 0;
  g.save(); g.translate(f.x, ay); g.scale(F, 1);
  if (riding) {
    // the steam horse: a barrel body with a boiler on its flank, piston legs going like the clappers
    const gal = st === 'gallop' ? f.t * 22 : 0, crash = st === 'crash';
    for (const [lx, ph] of [[-60, 0], [-40, 1.6], [40, 3.1], [60, 4.7]]) { const a = Math.sin(gal + ph) * 0.6; g.save(); g.translate(lx, -70); g.rotate(a); g.beginPath(); roundRect(g, -6, 0, 12, 64, 5); fillInk(g, '#6a6478', 3); g.beginPath(); roundRect(g, -10, 58, 20, 10, 3); fillInk(g, '#2b2238', 3); g.restore(); }
    g.beginPath(); g.ellipse(0, -90, 92, 36, 0, 0, TAU); fillInk(g, fl ? '#fff' : '#8a5a3a', 5);
    g.beginPath(); g.moveTo(70, -110); g.lineTo(110, -170); g.lineTo(150, -160); g.lineTo(140, -130); g.lineTo(96, -96); g.closePath(); fillInk(g, '#8a5a3a', 4);
    g.fillStyle = '#ff5a2a'; g.beginPath(); g.arc(132, -156, 4, 0, TAU); g.fill(); g.fillStyle = '#2b2238'; for (let k = 0; k < 4; k++) g.fillRect(84 + k * 8, -170 + k * 4, 6, 10);
    // the boiler, glowing when it has crashed
    const p = crash ? 0.7 + Math.sin(t * 16) * 0.3 : 0.2; g.save(); g.translate(-70, -70);
    if (crash) { g.save(); g.globalCompositeOperation = 'lighter'; const gg = g.createRadialGradient(0, 0, 0, 0, 0, 50); gg.addColorStop(0, `rgba(255,220,140,${p})`); gg.addColorStop(1, 'rgba(255,100,30,0)'); g.fillStyle = gg; g.fillRect(-50, -50, 100, 100); g.restore(); }
    g.beginPath(); g.arc(0, 0, 24, 0, TAU); fillInk(g, crash ? '#ffd27a' : '#c9a24a', 4); g.strokeStyle = INK; g.lineWidth = 2; for (const k of [-10, 0, 10]) { g.beginPath(); g.moveTo(-18, k); g.lineTo(18, k); g.stroke(); } g.restore();
    g.beginPath(); g.rect(-30, -150, 14, 40); fillInk(g, '#4a4458', 3);
    if (Math.random() < 0.4) steam(f.x - F * 23, ay - 150, 1, -F * 40, -80);
  }
  g.translate(0, -rise);
  // legs, boots with spurs
  for (const k of [-1, 1]) { const sx = k * 16 + walk * 14 * k; g.beginPath(); g.moveTo(k * 14, -96); g.lineTo(sx, -12); g.strokeStyle = INK; g.lineWidth = 20; g.lineCap = 'round'; g.stroke(); g.strokeStyle = '#4a3a6a'; g.lineWidth = 13; g.stroke();
    g.beginPath(); roundRect(g, sx - 12, -16, 30, 16, 5); fillInk(g, '#6a3e22', 3); g.beginPath(); g.arc(sx - 14, -6, 5, 0, TAU); fillInk(g, '#c9c3cf', 2); }
  // the duster coat and the body
  g.beginPath(); g.moveTo(-40, -90); g.lineTo(-46, -190); g.quadraticCurveTo(0, -206, 46, -190); g.lineTo(40, -90); g.lineTo(28, -70); g.lineTo(-28, -70); g.closePath(); fillInk(g, fl ? '#fff' : '#a8784a', 5);
  g.beginPath(); g.moveTo(-14, -192); g.lineTo(0, -150); g.lineTo(14, -192); g.closePath(); fillInk(g, '#d8d6e0', 3);
  g.beginPath(); roundRect(g, -40, -100, 80, 12, 4); fillInk(g, '#4a2a1a', 3); g.beginPath(); roundRect(g, -8, -102, 16, 16, 3); fillInk(g, '#ffc93a', 2.5);
  // the holster and the gun hand
  const drawn = st === 'draw' ? clamp(1 - Math.max(0, f.tt) / 0.75, 0, 1) : 0;
  g.beginPath(); roundRect(g, 26, -104, 16, 30, 4); fillInk(g, '#4a2a1a', 3);
  const hx = 38 + drawn * 20, hy = -100 - drawn * 26 + (st === 'standoff' ? Math.sin(t * 30) * 1.5 : 0);
  g.beginPath(); g.moveTo(34, -180); g.lineTo(hx, hy); g.strokeStyle = INK; g.lineWidth = 16; g.stroke(); g.strokeStyle = '#a8784a'; g.lineWidth = 10; g.stroke();
  if (drawn > 0.3 || st === 'walk' && f.tt < 0.3) { g.save(); g.translate(hx, hy); g.beginPath(); roundRect(g, -4, -6, 34, 10, 3); fillInk(g, '#8a8296', 2.5); g.beginPath(); roundRect(g, -6, -2, 10, 16, 3); fillInk(g, '#6a3e22', 2.5); g.restore(); }
  // the tin star: blazing when he draws
  const sx = 16, sy = -118, hot = st === 'draw' || st === 'reel', p = hot ? 0.7 + Math.sin(t * 24) * 0.3 : 0.25, R = st === 'draw' ? 16 : 11;
  if (hot) { g.save(); g.globalCompositeOperation = 'lighter'; const sg = g.createRadialGradient(sx, sy, 0, sx, sy, 50); sg.addColorStop(0, `rgba(255,250,200,${p})`); sg.addColorStop(1, 'rgba(255,200,60,0)'); g.fillStyle = sg; g.fillRect(sx - 50, sy - 50, 100, 100); g.restore(); }
  g.beginPath(); for (let k = 0; k < 10; k++) { const rr = k % 2 ? R * 0.45 : R, a = -Math.PI / 2 + k * Math.PI / 5; g.lineTo(sx + Math.cos(a) * rr, sy + Math.sin(a) * rr); } g.closePath(); fillInk(g, hot ? '#fff6b0' : '#ffd23f', 2.5);
  // the head: a riveted bucket with a squint, a big moustache, and the ten-gallon hat (off and spinning when he reels)
  g.save(); g.translate(0, -232);
  g.beginPath(); roundRect(g, -26, -22, 52, 46, 10); fillInk(g, fl ? '#fff' : '#c9c3cf', 4);
  g.fillStyle = st === 'standoff' || st === 'draw' ? '#ff4a2a' : '#2b2238'; g.fillRect(4, -8, 16, 4); g.fillRect(-14, -8, 12, 4);
  g.fillStyle = '#4a2a1a'; g.beginPath(); g.moveTo(2, 6); g.quadraticCurveTo(-14, 2, -24, 14); g.quadraticCurveTo(-10, 12, 2, 12); g.quadraticCurveTo(16, 12, 30, 14); g.quadraticCurveTo(20, 2, 2, 6); g.fill();
  if (st !== 'reel') { g.beginPath(); g.ellipse(0, -22, 46, 9, 0, 0, TAU); fillInk(g, '#8a5a3a', 4); g.beginPath(); g.moveTo(-24, -24); g.quadraticCurveTo(-26, -56, -8, -54); g.quadraticCurveTo(0, -46, 8, -54); g.quadraticCurveTo(26, -56, 24, -24); g.closePath(); fillInk(g, '#8a5a3a', 4); g.fillStyle = '#4a2a1a'; g.fillRect(-24, -32, 48, 6); }
  g.restore();
  g.restore();
  if (st === 'reel') { const k = 1 - f.tt / 2.8; g.save(); g.translate(f.x - F * 80 * k, ay - 300 - Math.sin(k * Math.PI) * 120 - rise); g.rotate(t * 10); g.beginPath(); g.ellipse(0, 0, 46, 9, 0, 0, TAU); fillInk(g, '#8a5a3a', 4); g.beginPath(); g.moveTo(-24, -2); g.quadraticCurveTo(-26, -34, -8, -32); g.quadraticCurveTo(0, -24, 8, -32); g.quadraticCurveTo(26, -34, 24, -2); g.closePath(); fillInk(g, '#8a5a3a', 4); g.restore(); dizzy(g, f.x, ay - 290, t); }
  if (st === 'standoff') { const u = 1 - f.tt / 1.5, tx = f.ax0 + (f.ax1 - f.ax0) * u; g.save(); g.translate(tx, ay - 26); g.rotate(t * 8); g.strokeStyle = '#a8784a'; g.lineWidth = 3; for (let k = 0; k < 7; k++) { g.beginPath(); g.arc(0, 0, 10 + k * 3, k, k + 2.5); g.stroke(); } g.restore(); }
}
function drawBossFoe(f, t, s) {
  if (f.k === 'sheriff') return drawSheriff(ctx, f, t, s);
  if (f.k === 'ghost') return drawFlicker(ctx, f, t, s);
  if (f.k === 'ring') return drawRing(ctx, f, t, s);
  if (f.k === 'bee') return drawBee(ctx, f, t, s);
  if (f.k === 'angler') return drawAngler(ctx, f, t, s);
  if (f.k === 'golem') return drawGolem(ctx, f, t, s);
  if (f.k === 'idol') return drawIdol(ctx, f, t, s);
  if (f.k === 'drill') return drawDrill(ctx, f, t);
  if (f.k === 'owl') return drawOwl(ctx, f, t);
  if (f.k === 'knight') return drawKnight(ctx, f, t, s);
  if (f.k === 'kraken') return drawKraken(ctx, f, t, s);
  if (f.k === 'stormblimp') return drawStormBlimp(ctx, f, t, s);
  if (f.k === 'harvester') drawHarvester(ctx, f, t);
  else if (f.k === 'yeti') drawYeti(ctx, f, t);
  else if (f.k === 'mower') drawMower(ctx, f, t);
  else if (f.k === 'magnet') drawMagnet(ctx, f, t, s);
  else if (f.k === 'press') drawPress(ctx, f, t, s);
  else if (f.k === 'ceo') drawCeo(ctx, f, t, s);
}
function drawBossExtras(s, t) {
  // where the falling rocks will land: a shadow that firms up as they come down
  const B = s.boss;
  if (B) for (const j of s.junk) if ((j.rock || j.lava) && j.vx === 0 && j.y < B.ay - 40) { const k = clamp(1 - (B.ay - j.y) / 900, 0.15, 1); ctx.fillStyle = `rgba(20,10,30,${0.5 * k})`; ctx.beginPath(); ctx.ellipse(j.x, B.ay - 2, j.r * (0.6 + k), 5 + k * 3, 0, 0, TAU); ctx.fill(); }
  for (const j of s.junk) {
    if (j.lava) { // a blob of lava, glowing, with a fiery tail
      ctx.save(); ctx.translate(j.x, j.y); ctx.globalCompositeOperation = 'lighter'; const gr = ctx.createRadialGradient(0, 0, 0, 0, 0, j.r * 2.4); gr.addColorStop(0, 'rgba(255,240,180,1)'); gr.addColorStop(0.4, 'rgba(255,150,50,.9)'); gr.addColorStop(1, 'rgba(255,60,10,0)'); ctx.fillStyle = gr; ctx.beginPath(); ctx.arc(0, 0, j.r * 2.4, 0, TAU); ctx.fill(); ctx.restore();
      if (Math.random() < 0.4) puff(j.x + rand(-6, 6), j.y - 8, { vx: rand(-20, 20), vy: rand(-80, -20), life: 0.3, r: 5, k: 'flame', drag: 2 }); continue;
    }
    if (j.bomb) { // a round bomb with a fizzing fuse
      ctx.save(); ctx.translate(j.x, j.y); ctx.rotate(j.x * 0.03); ctx.beginPath(); ctx.arc(0, 0, j.r, 0, TAU); fillInk(ctx, '#2b2238', 3); ctx.fillStyle = 'rgba(255,255,255,.4)'; ctx.beginPath(); ctx.arc(-5, -5, 4, 0, TAU); ctx.fill(); ctx.fillStyle = '#6a6478'; ctx.fillRect(-4, -j.r - 6, 8, 7); ctx.restore();
      if (Math.random() < 0.6) sparks(j.x, j.y - j.r - 6, 1, -Math.PI / 2, 2, 120, '#ffd23f'); continue;
    }
    if (j.pie) { ctx.save(); ctx.translate(j.x, j.y); ctx.rotate(j.x * 0.02); ctx.beginPath(); ctx.ellipse(0, 4, j.r + 4, 7, 0, 0, TAU); fillInk(ctx, '#c88a4a', 3); ctx.beginPath(); ctx.ellipse(0, 0, j.r, 8, 0, Math.PI, 0); fillInk(ctx, '#fff6f0', 3); ctx.fillStyle = '#ff4f5f'; ctx.beginPath(); ctx.arc(0, -8, 3.5, 0, TAU); ctx.fill(); ctx.restore(); continue; }
    if (j.plate) { ctx.save(); ctx.translate(j.x, j.y); ctx.rotate(t * 12); ctx.scale(1, 0.5); ctx.beginPath(); ctx.arc(0, 0, j.r, 0, TAU); fillInk(ctx, '#f2f0f8', 3); ctx.strokeStyle = '#4a6ac8'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(0, 0, j.r * 0.7, 0, TAU); ctx.stroke(); ctx.restore(); continue; }
    if (j.honey) { // a glob of honey
      ctx.save(); ctx.translate(j.x, j.y); ctx.beginPath(); ctx.arc(0, 0, j.r, 0, TAU); ctx.fillStyle = '#ffbe30'; ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = 3; ctx.stroke(); ctx.fillStyle = 'rgba(255,255,255,.7)'; ctx.beginPath(); ctx.arc(-j.r * 0.35, -j.r * 0.35, j.r * 0.25, 0, TAU); ctx.fill(); ctx.beginPath(); ctx.moveTo(-4, j.r); ctx.quadraticCurveTo(0, j.r + 10 + Math.sin(t * 8 + j.x) * 3, 4, j.r); ctx.fillStyle = '#ffbe30'; ctx.fill(); ctx.restore(); continue;
    }
    if (j.water) { // a ball of water, wobbling
      ctx.save(); ctx.translate(j.x, j.y); const w = 1 + Math.sin(t * 20 + j.x) * 0.08; ctx.scale(w, 2 - w); ctx.beginPath(); ctx.arc(0, 0, j.r, 0, TAU); ctx.fillStyle = 'rgba(120,230,220,.75)'; ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = 3; ctx.stroke(); ctx.fillStyle = 'rgba(255,255,255,.8)'; ctx.beginPath(); ctx.arc(-j.r * 0.35, -j.r * 0.35, j.r * 0.25, 0, TAU); ctx.fill(); ctx.restore(); continue;
    }
    if (j.orb) { // a thunder orb, crackling
      ctx.save(); ctx.translate(j.x, j.y); ctx.globalCompositeOperation = 'lighter';
      const gr = ctx.createRadialGradient(0, 0, 0, 0, 0, j.r * 2); gr.addColorStop(0, 'rgba(200,240,255,.9)'); gr.addColorStop(1, 'rgba(120,200,255,0)'); ctx.fillStyle = gr; ctx.fillRect(-j.r * 2, -j.r * 2, j.r * 4, j.r * 4);
      ctx.strokeStyle = '#fff'; ctx.lineWidth = 2; for (let k = 0; k < 3; k++) { const a = Math.random() * TAU; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(Math.cos(a) * j.r * 0.6 + rand(-4, 4), Math.sin(a) * j.r * 0.6); ctx.lineTo(Math.cos(a) * j.r * 1.3, Math.sin(a) * j.r * 1.3); ctx.stroke(); }
      ctx.restore(); continue;
    }
    if (j.bale) { // a round hay bale, rolling
      ctx.save(); ctx.translate(j.x, j.y); ctx.rotate(j.x * 0.05);
      ctx.beginPath(); ctx.arc(0, 0, j.r, 0, TAU); fillInk(ctx, '#e8c25a', 3);
      ctx.strokeStyle = '#b8902e'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(0, 0, j.r * 0.6, 0, TAU); ctx.moveTo(j.r * 0.3, 0); ctx.arc(0, 0, j.r * 0.3, 0, TAU); ctx.stroke();
      ctx.restore(); continue;
    }
    ctx.save(); ctx.translate(j.x, j.y); ctx.rotate(j.x * 0.05);
    ctx.beginPath(); for (let i = 0; i < 9; i++) { const a = i / 9 * TAU, r = j.r * (i % 2 ? 0.8 : 1.1); ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r); } ctx.closePath(); fillInk(ctx, '#6a6478', 3);
    ctx.fillStyle = '#c87a3a'; ctx.fillRect(-6, -4, 10, 6); ctx.restore();
  }
  for (const w of s.waves) {
    const a = Math.min(1, w.life * 2);
    if (w.fire) {
      // a wave of fire: licks of flame running along the floor
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      for (let k = 0; k < 5; k++) { const x = w.x - w.dir * k * 12, h = (46 - k * 7) * (0.8 + Math.sin(t * 30 + k) * 0.2); const gr = ctx.createLinearGradient(0, w.y - h, 0, w.y); gr.addColorStop(0, 'rgba(255,220,120,0)'); gr.addColorStop(0.4, `rgba(255,170,60,${0.8 * a})`); gr.addColorStop(1, `rgba(255,90,20,${0.9 * a})`); ctx.fillStyle = gr; ctx.beginPath(); ctx.moveTo(x - 14, w.y); ctx.quadraticCurveTo(x - 8, w.y - h * 0.6, x, w.y - h); ctx.quadraticCurveTo(x + 8, w.y - h * 0.6, x + 14, w.y); ctx.closePath(); ctx.fill(); }
      ctx.restore(); continue;
    }
    ctx.fillStyle = `rgba(255,240,200,${0.7 * a})`; ctx.strokeStyle = `rgba(28,18,38,${a})`; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(w.x - w.dir * 30, w.y); ctx.quadraticCurveTo(w.x - w.dir * 8, w.y - 40, w.x + w.dir * 6, w.y - 34); ctx.quadraticCurveTo(w.x + w.dir * 16, w.y - 14, w.x + w.dir * 22, w.y); ctx.closePath(); ctx.fill(); ctx.stroke();
  }
}

/* ---------------- bounce pads ---------------- */
function drawSpring(it, t) {
  const sq = it.sq || 0, h = 26 - sq * 14;
  ctx.save(); ctx.translate(it.x, it.y);
  ctx.fillStyle = '#4a4458'; ctx.fillRect(-26, -6, 52, 6); ctx.strokeStyle = INK; ctx.lineWidth = 3; ctx.strokeRect(-26, -6, 52, 6);
  ctx.beginPath(); for (let i = 0; i <= 6; i++) ctx.lineTo(i % 2 ? 14 : -14, -6 - i / 6 * h); ctx.lineWidth = 7; ctx.strokeStyle = INK; ctx.stroke(); ctx.lineWidth = 3.5; ctx.strokeStyle = '#c9c3cf'; ctx.stroke();
  ctx.beginPath(); roundRect(ctx, -30, -6 - h - 9, 60, 10, 4); ctx.fillStyle = '#ff4f5f'; ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = 3; ctx.stroke();
  ctx.fillStyle = '#ffd6d9'; ctx.fillRect(-22, -6 - h - 7, 24, 3);
  ctx.restore();
}

/* ---------------- the hub's doors: a label over each, locked ones in chains ---------------- */
function drawHubDoorSign(it, t) {
  const x = it.x, y = it.y;
  ctx.font = '400 22px "Lilita One", sans-serif'; ctx.textAlign = 'center';
  const label = (it.n ? it.n + ' · ' : '') + it.label, w = ctx.measureText(label).width + 30;
  ctx.fillStyle = it.locked ? '#c9c3cf' : '#fff4e2'; ctx.strokeStyle = INK; ctx.lineWidth = 4; roundRect(ctx, x - w / 2, y - 196, w, 38, 10); ctx.fill(); ctx.stroke();
  ctx.fillStyle = INK; ctx.fillText(label, x, y - 169);
  // a chapter: a pip per level (gold once done; the boss a skull, red until beaten)
  if (it.pips && !it.locked && !it.near) {   // (standing at the door, its card lists the levels instead)
    const n = it.pips.length, x0 = x - (n - 1) * 9;
    it.pips.forEach((p, i) => { const px = x0 + i * 18, boss = p[0] === 'b', done = p[1] === '1'; ctx.fillStyle = done ? (boss ? '#ff4f5f' : '#ffd23f') : '#3a314a'; ctx.strokeStyle = INK; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(px, y - 210, boss ? 7.5 : 6, 0, TAU); ctx.fill(); ctx.stroke();
      if (boss) { ctx.fillStyle = done ? INK : '#c9c3cf'; ctx.fillRect(px - 3.5, y - 212, 2.5, 2.5); ctx.fillRect(px + 1, y - 212, 2.5, 2.5); } });
  } else if (it.sub && (!it.near || it.locked)) { /* (at an open door, "W to go in" goes there instead) */ ctx.font = '600 15px Fredoka, sans-serif'; ctx.lineWidth = 4; ctx.strokeStyle = INK; ctx.strokeText(it.sub, x, y - 206); ctx.fillStyle = '#fff'; ctx.fillText(it.sub, x, y - 206); }
  ctx.textAlign = 'left';
  if (it.locked) {
    ctx.strokeStyle = '#8a8296'; ctx.lineWidth = 6; ctx.setLineDash([10, 6]);
    ctx.beginPath(); ctx.moveTo(x - 42, y - 130); ctx.lineTo(x + 42, y - 20); ctx.moveTo(x + 42, y - 130); ctx.lineTo(x - 42, y - 20); ctx.stroke(); ctx.setLineDash([]);
    ctx.fillStyle = '#ffd23f'; roundRect(ctx, x - 16, y - 88, 32, 26, 5); ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = 3; ctx.stroke();
    ctx.beginPath(); ctx.arc(x, y - 88, 10, Math.PI, 0); ctx.lineWidth = 5; ctx.stroke();
  }
}
