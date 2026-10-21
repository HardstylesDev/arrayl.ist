/* craft.wars: your craft: it grows with every upgrade.
   Every js/ file is a plain script sharing one top-level scope; index.html loads them in order. */
"use strict";
/* ---------------- your craft: it grows with every upgrade ----------------
   Each part of the craft carries its hull kind (see CRAFTS in js/core.js):
   raft    a whacky scrap raft (mismatched planks, barrels, a tyre, a patched bedsheet sail); with Rivet, tidied up with his kennel
   tub     a giant bathtub: bubbly water inside, a shower-curtain sail, a tap at the back and a rubber duck on the front rim
   boat    a little painted sailing boat
   tug     a red tugboat with tyre fenders and a wheelhouse (Granny drives from its roof)
   ship    a steel ship with a cabin, a bridge deck and a funnel
   cruiser the same, bigger and darker: two funnels, a radar dish and a bow turret */
function polyPath(c, pts) { c.beginPath(); pts.forEach((q, i) => i ? c.lineTo(q.x, q.y) : c.moveTo(q.x, q.y)); c.closePath(); }
const hullOf = p => p.hull || ['raft', 'raft', 'boat', 'ship'][p.tier] || 'raft';
const BOATY = { boat: 1, tug: 1, ship: 1, cruiser: 1 };
// the front outline of a craft part, d metres back; boat hulls get a raked bow (towards the enemy) and a sloped stern, the tub rounded ends
function hullPts(p, d) {
  const x0 = p.x - p.w / 2, x1 = p.x + p.w / 2, y1 = p.top, yb = Math.max(p.top - p.h, -0.12), hull = hullOf(p);
  let w;
  if (p.k === 'craft' && BOATY[hull]) w = [[x0 + 0.35, yb], [x1 - 0.9, yb], [x1 + 0.45, y1 + 0.18], [x0, y1]];
  else if (p.k === 'craft' && hull === 'tub') {
    w = []; const r = 0.75, ry = y1 + 0.12 - yb;
    for (let i = 0; i <= 6; i++) { const a = Math.PI / 2 * i / 6; w.push([x0 + r - Math.cos(a) * r, y1 + 0.12 - Math.sin(a) * ry]); }
    for (let i = 6; i >= 0; i--) { const a = Math.PI / 2 * i / 6; w.push([x1 - r + Math.cos(a) * r, y1 + 0.12 - Math.sin(a) * ry]); }
  } else w = [[x0, yb], [x1, yb], [x1, y1], [x0, y1]];
  return w.map(([x, y]) => P3(x, y, d));
}
// the tub's shower curtain on a curved rod, with rings
function curtain(c, x, y, d, h, t) {
  const z = cam.z, bil = calm() ? 0 : Math.sin(t * 1.8) * 0.1, at = (u, v) => P3(x + u, y + v, d);
  stick(c, at(0, 0), at(0, h), Math.max(4, z * 0.14), '#d6d3e6'); stick(c, at(0, h), at(1.7, h), Math.max(4, z * 0.12), '#d6d3e6');
  const pts = [at(0.08, h - 0.08)]; for (let i = 0; i <= 6; i++) pts.push(at(0.08 + i * 0.27 + (i % 2 ? 0.06 : 0) + bil * i * 0.1, h - 0.08 - (i === 6 ? 0 : 0)));
  pts.push(at(1.75 + bil * 1.2, 1.0)); for (let i = 6; i >= 0; i--) pts.push(at(0.08 + i * 0.27 + bil * i * 0.15 + (i % 2 ? -0.08 : 0.04), 0.9 + (i % 2) * 0.12));
  polyPath(c, pts); c.fillStyle = '#ffb3d9'; c.fill(); inkStroke(c, Math.max(1.5, z * 0.05));
  c.save(); polyPath(c, pts); c.clip(); c.fillStyle = '#ffffff'; for (let i = 0; i < 9; i++) { const q = at(0.3 + (i % 3) * 0.55 + bil * 0.5, h - 0.5 - Math.floor(i / 3) * 0.75); c.beginPath(); c.arc(q.x, q.y, z * 0.1, 0, 6.3); c.fill(); } c.restore();
  for (let i = 0; i <= 6; i++) { const q = at(0.08 + i * 0.27, h); c.beginPath(); c.arc(q.x, q.y, z * 0.07, 0, 6.3); c.lineWidth = Math.max(1.5, z * 0.04); c.strokeStyle = INK; c.stroke(); }
}
// a rubber duck figurehead (or anywhere else a duck is needed)
function rubberDuck(c, x, y, d, s, t) {
  const z = cam.z, q = P3(x, y, d), r = s * z, bob = calm() ? 0 : Math.sin(t * 3) * r * 0.06, lw = Math.max(1.5, z * 0.045);
  c.save(); c.translate(q.x, q.y + bob);
  c.beginPath(); c.ellipse(0, -r * 0.45, r * 0.75, r * 0.45, 0, 0, 6.3); c.fillStyle = '#ffd23f'; c.fill(); inkStroke(c, lw);
  c.beginPath(); c.arc(r * 0.35, -r * 1.05, r * 0.38, 0, 6.3); c.fillStyle = '#ffe36b'; c.fill(); inkStroke(c, lw);
  c.beginPath(); c.moveTo(r * 0.65, -r * 1.05); c.quadraticCurveTo(r * 1.05, -r * 1.02, r * 1.0, -r * 0.88); c.quadraticCurveTo(r * 0.8, -r * 0.86, r * 0.64, -r * 0.92); c.closePath(); c.fillStyle = '#ff8a3d'; c.fill(); inkStroke(c, lw * 0.8);
  c.beginPath(); c.arc(r * 0.45, -r * 1.15, r * 0.08, 0, 6.3); c.fillStyle = INK; c.fill();
  c.restore();
}
// a tyre fender hanging on a rope
function fender(c, x, y, d) {
  const z = cam.z, q = P3(x, y, d), lw = lineW();
  c.beginPath(); c.moveTo(q.x, q.y - z * 0.45); c.lineTo(q.x, q.y - z * 0.18); c.lineWidth = Math.max(1.5, z * 0.04); c.strokeStyle = '#c9a070'; c.stroke();
  c.beginPath(); c.ellipse(q.x, q.y, z * 0.24, z * 0.24, 0, 0, 6.3); c.ellipse(q.x, q.y, z * 0.1, z * 0.1, 0, 0, 6.3, true); c.fillStyle = '#2f2f3f'; c.fill('evenodd'); inkStroke(c, lw * 0.8);
}
// a little radar dish that turns
function radar(c, x, y, d, t) {
  const z = cam.z, b = P3(x, y, d), tp = P3(x, y + 0.9, d), sp = calm() ? 0.6 : Math.sin(t * 1.4);
  stick(c, b, tp, Math.max(3, z * 0.1), '#c8c4dc');
  c.beginPath(); c.ellipse(tp.x, tp.y, z * 0.45 * Math.abs(sp) + 2, z * 0.3, 0, 0, 6.3); c.fillStyle = '#e8e6f4'; c.fill(); inkStroke(c, Math.max(1.5, z * 0.04));
  c.beginPath(); c.arc(tp.x, tp.y, z * 0.07, 0, 6.3); c.fillStyle = '#ff5f6f'; c.fill();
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
  const hull = hullOf(p);
  // the bathtub's raised front end, with the duck sitting on it
  if (p.k === 'rim') {
    const pts = [P3(x0, p.top - p.h, 0), P3(x1, p.top - p.h, 0), P3(x1, p.top - 0.1, 0), P3(p.x, p.top, 0), P3(x0, p.top - 0.1, 0)];
    if (pass === 1) { prismSides(c, pts, 1.5, '#ffffff', '#cfd8e8', lw); return; }
    polyPath(c, pts); fillStroke(c, '#f4f8ff', lw);
    rubberDuck(c, p.x, p.top, 0.75, 0.55, t);
    return;
  }
  // the tug's wheelhouse: round windows, a door, and a stubby funnel behind
  if (p.k === 'house') {
    const pts = hullPts(p, 0.3);
    if (pass === 1) { funnel(c, x0 + 0.35, p.top, 1.0, 1.1, t); prismSides(c, pts, 0.9, '#ff8a96', '#c8306e', lw); return; }
    polyPath(c, pts); fillStroke(c, '#fff8e8', lw);
    const a = P3(x0, p.top, 0.3), b = P3(x1, p.top - 0.22, 0.3); c.fillStyle = '#ff5f6f'; c.fillRect(a.x, a.y, b.x - a.x, b.y - a.y);
    for (const wx of [x0 + 0.5, x0 + 1.25]) { const q = P3(wx, p.top - 0.7, 0.3); c.beginPath(); c.arc(q.x, q.y, u * 0.22, 0, 6.3); fillStroke(c, '#9fe0ff', lw * 0.8); c.fillStyle = 'rgba(255,255,255,0.7)'; c.fillRect(q.x - u * 0.1, q.y - u * 0.1, u * 0.06, u * 0.14); }
    polyPath(c, pts); inkStroke(c, lw);
    return;
  }
  // the hull itself
  const boat = !!BOATY[hull], steel = hull === 'ship' || hull === 'cruiser', depth = 1.5, pts = hullPts(p, 0);
  if (pass === 1) {
    if (steel) funnel(c, x0 + 0.8, p.top, 0.75, hull === 'cruiser' ? 4.6 : 3.9, t);
    if (hull === 'cruiser') funnel(c, x0 + 1.9, p.top, 0.6, 4.3, t + 1.3);
    const sides = { raft: ['#f0c27e', '#b8813f'], tub: ['#9fe6ff', '#cfd8e8'], boat: ['#f0c27e', '#1f86c8'], tug: ['#d8b07a', '#8a2a2a'], ship: ['#c9d0e6', '#2a3a6a'], cruiser: ['#a9b2c8', '#232c44'] }[hull];
    prismSides(c, pts, depth, sides[0], sides[1], lw);
    if (hull === 'tub') {
      // bubbly bath water, a tap at the back and a back-scrubber leaning on the side
      const r = rng(9 + Math.floor(t * 2)); c.fillStyle = '#ffffff';
      for (let i = 0; i < 9; i++) { const q = P3(x0 + 0.5 + ((i * 0.618) % 1) * (p.w - 1), p.top + 0.03, 0.2 + ((i * 0.382) % 1) * 1.1); c.beginPath(); c.arc(q.x, q.y, u * (0.08 + r() * 0.08), 0, 6.3); c.fill(); inkStroke(c, Math.max(1, z * 0.02)); }
      const tp = P3(x0 + 0.3, p.top + 0.7, depth - 0.3); stick(c, P3(x0 + 0.3, p.top, depth - 0.3), tp, Math.max(4, z * 0.14), '#e8e6f4'); stick(c, tp, P3(x0 + 0.75, p.top + 0.55, depth - 0.3), Math.max(4, z * 0.13), '#e8e6f4');
      stick(c, P3(x1 - 1.0, p.top, depth - 0.1), P3(x1 - 0.5, p.top + 1.1, depth - 0.1), Math.max(3, z * 0.1), '#ffd23f');
    }
    if (hull === 'cruiser') { radar(c, x1 - 1.1, p.top, depth - 0.4, t); const q = P3(x1 - 0.6, p.top, 0.75); c.beginPath(); c.arc(q.x, q.y, u * 0.42, Math.PI, 0); fillStroke(c, '#6a7290', lw); stick(c, P3(x1 - 0.5, p.top + 0.28, 0.75), P3(x1 + 0.4, p.top + 0.5, 0.75), Math.max(5, z * 0.16), '#4a5270'); }
    if (hull === 'raft' && tier === 0) {
      // mismatched scrap planks, a couple of them painted, one sticking out, and a bucket
      const r = rng(5);
      for (let x = x0, i = 0; x < x1 - 0.01; x += 0.45, i++) { const xe = Math.min(x1, x + 0.45); polyPath(c, [P3(x, p.top, 0), P3(xe, p.top, 0), P3(xe, p.top, depth), P3(x, p.top, depth)]); c.fillStyle = i === 3 ? '#ff8ac0' : i === 8 ? '#6fd0ff' : ['#f0c27e', '#e2ad66', '#d49b55', '#f6d39a'][(r() * 4) | 0]; c.fill(); inkStroke(c, Math.max(1, z * 0.025)); }
      stick(c, P3(x1 - 0.7, p.top, depth - 0.2), P3(x1 + 0.35, p.top + 0.55, depth - 0.2), Math.max(5, z * 0.22), '#e2ad66');
      const bk = P3(x1 - 1.1, p.top, depth - 0.3); polyPath(c, [{ x: bk.x - u * 0.2, y: bk.y }, { x: bk.x + u * 0.2, y: bk.y }, { x: bk.x + u * 0.26, y: bk.y - u * 0.38 }, { x: bk.x - u * 0.26, y: bk.y - u * 0.38 }]); fillStroke(c, '#b9b5cc', lw * 0.8);
    } else if (hull !== 'tub') planks(depth, steel ? '#8f9ab8' : '#9a6630');
    if (hull === 'raft' && tier === 1) kennel(c, x0 + 0.65, p.top, 1.05);
    if (boat) railing(c, x0 + 0.25, x1 - 0.35, p.top, depth - 0.08, hull === 'tug' ? 0.35 : 0.45, steel ? '#ffffff' : hull === 'tug' ? '#ffd23f' : '#c98a4a');
    if (hull === 'raft' || hull === 'boat') sail(c, tier === 1 ? x1 - 0.6 : x0 + 0.5, p.top, depth - 0.25, hull === 'boat' ? 3.6 : 2.7, hull === 'boat' ? 2 : tier, t);
    if (hull === 'tub') curtain(c, x0 + 1.0, p.top, depth - 0.25, 3.0, t);
    return;
  }
  const ys = pts.map(q => q.y), xs = pts.map(q => q.x), yt = Math.min(...ys), yb2 = Math.max(...ys), xa = Math.min(...xs), xb = Math.max(...xs);
  const band = (y0, y1, col) => { const a = P3(0, y0, 0).y, b = P3(0, y1, 0).y; c.fillStyle = col; c.fillRect(xa - 4, Math.min(a, b), xb - xa + 8, Math.abs(b - a)); };
  c.save(); polyPath(c, pts); c.clip();
  if (hull === 'tub') {
    // shiny white enamel with a gold stripe and a duck sticker
    const g = c.createLinearGradient(0, yt, 0, yb2); g.addColorStop(0, '#ffffff'); g.addColorStop(1, '#c9d4e6'); c.fillStyle = g; c.fillRect(xa - 4, yt - 4, xb - xa + 8, yb2 - yt + 8);
    band(p.top - 0.02, p.top - 0.14, '#ffd23f');
    c.fillStyle = 'rgba(255,255,255,0.9)'; const sh = P3(x0 + 1.0, p.top - 0.35, 0); c.beginPath(); c.ellipse(sh.x, sh.y, u * 0.6, u * 0.08, -0.05, 0, 6.3); c.fill();
    const nm = P3(p.x + 0.6, p.top - 0.5, 0); c.font = `400 ${Math.max(8, u * 0.3)}px "Lilita One",sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = '#3ec1ff'; c.fillText('SPLISH', nm.x, nm.y);
  } else if (hull === 'tug') {
    band(p.top + 0.3, -0.2, '#2a2a3a'); band(p.top + 0.3, p.top - 0.2, '#fff8e8'); band(0.2, -0.2, '#ff5f6f');
    const nm = P3(p.x + 1.0, p.top - 0.42, 0); c.font = `400 ${Math.max(8, u * 0.28)}px "Lilita One",sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = '#ffd23f'; c.fillText('TUGGY', nm.x, nm.y);
  } else if (hull === 'cruiser') {
    band(p.top + 0.3, -0.2, '#3a4664'); band(p.top + 0.3, p.top - 0.3, '#232c44'); band(p.top - 0.3, p.top - 0.38, '#ffd23f'); band(0.12, -0.2, '#ff5f6f');
    for (let x = x0 + 1.2; x < x1 - 1.2; x += 0.9) { const q = P3(x, 0.38, 0); c.beginPath(); c.arc(q.x, q.y, u * 0.11, 0, 6.3); c.fillStyle = '#9fe0ff'; c.fill(); c.lineWidth = Math.max(1.5, z * 0.04); c.strokeStyle = '#c9d0e6'; c.stroke(); }
    const nm = P3(p.x + 1.1, p.top - 0.15, 0); c.font = `400 ${Math.max(8, u * 0.24)}px "Lilita One",sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = '#ffd23f'; c.fillText('S.S. SPROCKET II', nm.x, nm.y);
  } else if (!boat) {
    // two logs lashed together with rope (the bottom one grey driftwood on the scrap raft)
    band(p.top, p.top - 0.29, '#d8a05a'); band(p.top - 0.29, -0.2, tier === 0 ? '#b5a898' : '#c98a4a');
    c.strokeStyle = 'rgba(42,20,80,0.35)'; c.lineWidth = Math.max(1, z * 0.03); c.beginPath(); for (let x = x0 + 0.3; x < x1; x += 0.9) { const q = P3(x, p.top - 0.12, 0), q2 = P3(x + 0.5, p.top - 0.42, 0); c.moveTo(q.x, q.y); c.lineTo(q.x + u * 0.35, q.y); c.moveTo(q2.x, q2.y); c.lineTo(q2.x + u * 0.35, q2.y); } c.stroke();
    const yl = P3(0, p.top - 0.29, 0).y; c.beginPath(); c.moveTo(xa, yl); c.lineTo(xb, yl); inkStroke(c, Math.max(1.2, z * 0.04));
    for (let x = x0 + 0.7; x < x1 - 0.3; x += 1.5) { const q = P3(x, p.top, 0); c.fillStyle = '#e8d6a8'; c.fillRect(q.x - u * 0.1, yt, u * 0.2, yb2 - yt); c.globalAlpha = 0.5; c.fillStyle = '#9a6630'; for (let y = yt + u * 0.08; y < yb2; y += u * 0.16) c.fillRect(q.x - u * 0.1, y, u * 0.2, u * 0.04); c.globalAlpha = 1; }
    if (tier === 0) stick(c, P3(x0 + 1.5, p.top - 0.05, 0), P3(x0 + 2.6, -0.1, 0), Math.max(4, z * 0.16), '#f6d39a');   // a plank nailed on crooked
  } else if (hull === 'boat') {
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
  if (hull === 'raft') { barrel(c, x0 + 0.15, -0.15, '#c98a4a', t); barrel(c, x1 - 0.2, -0.15, tier === 0 ? '#3ec1ff' : '#c98a4a', t); }
  if (hull === 'tug') for (let x = x0 + 1.0; x < x1 - 1.0; x += 1.3) fender(c, x, p.top - 0.45, -0.04);
  if (hull === 'raft' && tier === 0) { const q = P3(x0 + 3.3, p.top - 0.3, -0.02); c.beginPath(); c.ellipse(q.x, q.y, u * 0.3, u * 0.3, 0, 0, 6.3); c.ellipse(q.x, q.y, u * 0.14, u * 0.14, 0, 0, 6.3, true); c.fillStyle = '#3a3a4a'; c.fill('evenodd'); inkStroke(c, lw * 0.8); }   // a tyre fender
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
