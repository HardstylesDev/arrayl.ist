/* craft.wars: platforms and round obstacles.
   Every js/ file is a plain script sharing one top-level scope; index.html loads them in order. */
"use strict";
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
  ice:   { front: '#bfeaff', top: '#ffffff', side: '#8cc8e8', seam: '#5aa0c8' },
  berg:  { front: '#a8dcf4', top: '#ffffff', side: '#78b4d8', seam: '#4a8ab8' },
  basalt:{ front: '#4a3a44', top: '#6a5664', side: '#2f2430', seam: '#ff7a2a' },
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
  if (p.k === 'jet') return drawJet(c, p, pass, t);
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
  } else if (p.k === 'ice' || p.k === 'berg') {
    // cracks and glints in the ice, and a lumpy snow cap along the top
    const r = rng(p.id * 13 + 5); c.globalAlpha = 0.6; c.lineWidth = Math.max(1, z * 0.035); c.strokeStyle = col.seam; c.beginPath();
    for (let k = 0; k < p.w * 0.9; k++) { let q = P3(x0 + r() * p.w, p.top - 0.3 - r() * Math.min(p.h - 0.4, 2.5), 0); c.moveTo(q.x, q.y); for (let j = 0; j < 3; j++) { q = { x: q.x + (r() - 0.5) * u * 0.6, y: q.y + r() * u * 0.4 }; c.lineTo(q.x, q.y); } }
    c.stroke(); c.globalAlpha = 0.5; c.fillStyle = '#ffffff'; for (let k = 0; k < p.w * 0.5; k++) { const q = P3(x0 + 0.3 + r() * (p.w - 0.6), p.top - 0.4 - r() * 0.8, 0); c.fillRect(q.x, q.y, u * 0.07, u * 0.35); } c.globalAlpha = 1;
    c.fillStyle = '#ffffff'; c.beginPath(); c.moveTo(fx0, fy0); for (let x = x0; x <= x1 + 0.01; x += 0.35) { const q = P3(x, p.top - 0.16 - Math.abs(Math.sin(x * 4.1 + p.x)) * 0.16, 0); c.lineTo(q.x, q.y); } c.lineTo(fx1, fy0); c.closePath(); c.fill();
  } else if (p.k === 'basalt') {
    // cooled lava: dark rock with glowing cracks that pulse
    const r = rng(p.id * 17 + 3), glow = 0.55 + 0.35 * Math.sin(t * 2.4 + p.x);
    c.lineWidth = Math.max(1.5, z * 0.06); c.strokeStyle = '#ff7a2a'; c.globalAlpha = glow; c.beginPath();
    for (let k = 0; k < p.w * 0.8; k++) { let q = P3(x0 + 0.2 + r() * (p.w - 0.4), p.top - 0.15, 0); c.moveTo(q.x, q.y); for (let j = 0; j < 3; j++) { q = { x: q.x + (r() - 0.5) * u * 0.5, y: q.y + u * (0.15 + r() * 0.2) }; c.lineTo(q.x, q.y); } }
    c.stroke(); c.globalAlpha = 1;
  } else if (p.k === 'cliff') {
    c.globalAlpha = 0.35; c.beginPath(); for (let yy = p.top - 0.9; yy > -0.2; yy -= 0.9) { const a = P3(x0, yy, 0), b = P3(x1, yy + Math.sin(yy * 3 + p.x) * 0.12, 0); c.moveTo(a.x, a.y); c.quadraticCurveTo((a.x + b.x) / 2, a.y - u * 0.15, b.x, b.y); } c.stroke(); c.globalAlpha = 1;
    const r = rng(p.id * 7 + 3); c.fillStyle = 'rgba(42,20,80,0.18)'; for (let k = 0; k < p.w * p.top * 0.4; k++) { const q = P3(x0 + r() * p.w, r() * p.top, 0); c.beginPath(); c.ellipse(q.x, q.y, u * (0.08 + r() * 0.12), u * (0.05 + r() * 0.06), 0, 0, 6.3); c.fill(); }
    if (bg.th.neon) { c.fillStyle = bg.th.neon; c.globalAlpha = 0.85; c.fillRect(fx0, fy0, fx1 - fx0, Math.max(2, u * 0.08)); c.globalAlpha = 1; }
    else { c.fillStyle = col.top; c.fillRect(fx0, fy0, fx1 - fx0, u * 0.18); }
  } else if (p.k === 'tower') {
    c.fillStyle = '#ff5fa2'; c.fillRect(fx0, (fy0 + fy1) / 2 - u * 0.05, fx1 - fx0, u * 0.1);
  }
  c.restore();
  c.beginPath(); pts.forEach((q, i) => i ? c.lineTo(q.x, q.y) : c.moveTo(q.x, q.y)); c.closePath(); c.lineWidth = lw; c.strokeStyle = INK; c.lineJoin = 'round'; c.stroke();
  // foam where it meets the sea
  if (p.top - p.h < 0.05) {
    const a = P3(x0 - 0.1, 0, -0.05), b = P3(x1 + 0.1, 0, -0.05); c.beginPath();
    for (let x = a.x; x <= b.x; x += Math.max(6, u * 0.3)) c.lineTo(x, a.y + Math.sin(x * 0.2 + t * 4) * u * 0.05);
    c.lineWidth = Math.max(2, u * 0.12); c.strokeStyle = 'rgba(255,255,255,0.9)'; c.lineCap = 'round'; c.stroke();
  }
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

/* ---------------- a jet ski: a sleek hull with a pointed nose, a seat, a hood with a windscreen, and handlebars ----------------
   It points the way it is going. The physics is still a 2.6 m box; the hull is drawn narrower (1 m deep) around the bots' lane. */
function drawJet(c, p, pass, t) {
  const z = cam.z, lw = lineW(), d0 = LANE - 0.5, dep = 1.0, top = p.top;
  if (p.dx) p.face = p.dx < 0 ? -1 : 1;
  const s = p.face || -1, P = (u, v, d) => P3(p.x + s * u, v, d === undefined ? d0 : d);
  if (w2x(p.x + 1.6) + dep * DX * z < -40 || w2x(p.x - 1.6) > W + 40) return;
  // the side of the hull, from the flat stern (u = -1.3) round the keel up to the nose (u = 1.5)
  const hull = [[-1.3, top], [-1.3, 0.12], [-1.1, 0.0], [0.6, -0.04], [1.15, 0.12], [1.5, 0.46], [1.28, top + 0.04]].map(([u, v]) => P(u, v));
  if (pass === 1) {
    prismSides(c, hull, dep, '#ff9cc6', '#c8306e', lw);
    // the seat runs along the top, towards the back
    const seat = [P(-1.1, top, d0 + 0.2), P(0.05, top, d0 + 0.2), P(0.05, top, d0 + 0.8), P(-1.1, top, d0 + 0.8)]; polyPath(c, seat); fillStroke(c, '#2a2a3a', lw * 0.8);
    return;
  }
  polyPath(c, hull);
  const yA = P(0, top + 0.1).y, yB = P(0, -0.05).y, g = c.createLinearGradient(0, yA, 0, yB); g.addColorStop(0, '#ff8ac0'); g.addColorStop(1, '#d83a7a'); c.fillStyle = g; c.fill();
  c.save(); polyPath(c, hull); c.clip();
  const band = (v0, v1, col) => { const a = P(-1.4, v1), b = P(1.6, v0); c.fillStyle = col; c.fillRect(Math.min(a.x, b.x), a.y, Math.abs(b.x - a.x), b.y - a.y); };
  band(-0.1, 0.2, '#fff8e8'); band(0.32, 0.4, '#ffd23f');
  const n = P(-0.4, 0.38); c.font = `400 ${Math.max(9, z * 0.26)}px "Lilita One",sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = INK; c.fillText('77', n.x, n.y);
  c.restore();
  polyPath(c, hull); inkStroke(c, lw);
  // the seat cushion's front edge, then the hood, windscreen and handlebars ahead of it
  polyPath(c, [P(-1.15, top), P(0.05, top), P(0.0, top + 0.17), P(-1.08, top + 0.17)]); fillStroke(c, '#2a2a3a', lw * 0.8);
  polyPath(c, [P(0.1, top), P(1.3, top + 0.04), P(0.75, top + 0.3), P(0.15, top + 0.32)]); fillStroke(c, '#ff9cc6', lw);
  polyPath(c, [P(0.42, top + 0.31), P(0.72, top + 0.3), P(0.55, top + 0.62), P(0.38, top + 0.6)]); c.fillStyle = 'rgba(190,240,255,0.85)'; c.fill(); inkStroke(c, lw * 0.8);
  stick(c, P(0.22, top + 0.3), P(0.12, top + 0.7), Math.max(3, z * 0.09), '#4a4a5e');
  stick(c, P(0.12, top + 0.7, d0 + 0.05), P(0.12, top + 0.7, d0 + 0.95), Math.max(3, z * 0.08), '#2a2a3a');
  // foam along the waterline
  const a = P(-1.4, 0, d0 - 0.05), b = P(1.3, 0, d0 - 0.05), x0 = Math.min(a.x, b.x), x1 = Math.max(a.x, b.x);
  c.beginPath(); for (let x = x0; x <= x1; x += Math.max(6, z * 0.3)) c.lineTo(x, a.y + Math.sin(x * 0.2 + t * 6) * z * 0.05);
  c.lineWidth = Math.max(2, z * 0.12); c.strokeStyle = 'rgba(255,255,255,0.9)'; c.lineCap = 'round'; c.stroke();
}
