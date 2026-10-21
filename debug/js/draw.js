/* de.bug drawing, in 2.5D: the map is a diorama seen through a tilted camera (K0 < 1 would add perspective; we keep it a rectangle).
   The flat map (ground, sunken track, sunken water) is rendered once and projected strip by strip; props, robots and bugs
   are extruded solids with shadows, sorted back to front. Game logic stays in flat field units (1100 x 700).
   P(x, y, z) turns a field point at height z into stage pixels; unproject() goes back. Published as DBDraw. */
(function () {
"use strict";
const INK = '#2a1450', TAU = Math.PI * 2, SHADOW = 'rgba(20,10,40,.28)';
const { BUGS } = window.DBBugs, { W, H, PATH_W } = window.DBMaps;

/* ---------------- the camera ---------------- */
const TILT = 0.74, K0 = 1, K1 = 1, TOP = 46, BASE = 24, RES = 2;
const kAt = y => K0 + (K1 - K0) * y / H;
const syAt = y => TOP + TILT * (K0 * y + (K1 - K0) * y * y / (2 * H));
function P(x, y, z) { const k = kAt(y); return { x: W / 2 + (x - W / 2) * k, y: syAt(y) - (z || 0) * k, k }; }
const STAGE_W = W, STAGE_H = Math.ceil(syAt(H) + BASE + 10);
function unproject(sx, sy) {
  const a = TILT * (K1 - K0) / (2 * H), b = TILT * K0, c = TOP - sy, y = a ? (-b + Math.sqrt(Math.max(0, b * b - 4 * a * c))) / (2 * a) : -c / b;
  return { x: W / 2 + (sx - W / 2) / kAt(y), y };
}
// local frames: G lies flat on the ground at height z, U stands upright facing the camera
function G(c, x, y, z) { const p = P(x, y, z); c.translate(p.x, p.y); c.scale(p.k, p.k * TILT); }
function U(c, x, y, z) { const p = P(x, y, z); c.translate(p.x, p.y); c.scale(p.k, p.k); }

function rr(c, x, y, w, h, r) { c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath(); }
function circ(c, x, y, r, fill, lw) { c.beginPath(); c.arc(x, y, r, 0, TAU); if (fill) { c.fillStyle = fill; c.fill(); } if (lw) { c.lineWidth = lw; c.strokeStyle = INK; c.stroke(); } }
function shade(hex, k) { const n = parseInt(hex.slice(1), 16); let r = n >> 16, g = (n >> 8) & 255, b = n & 255; const f = v => Math.round(k < 0 ? v * (1 + k) : v + (255 - v) * k); return '#' + ((1 << 24) | (f(r) << 16) | (f(g) << 8) | f(b)).toString(16).slice(1); }
function rnd(seed) { return () => (seed = (seed * 16807) % 2147483647) / 2147483647; }
function inPoly(poly, x, y) { let inside = false; for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) { const [xi, yi] = poly[i], [xj, yj] = poly[j]; if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) inside = !inside; } return inside; }
function poly(c, pts) { c.beginPath(); pts.forEach((p, i) => i ? c.lineTo(p.x, p.y) : c.moveTo(p.x, p.y)); c.closePath(); }
// a solid: stack the silhouette from 0 to h. First an ink pass (the outline of the whole solid), then the side colour.
function extrude(c, place, h, sil, side) {
  for (let pass = 0; pass < 2; pass++) for (let z = 0; z <= h; z += 2) {
    c.save(); place(c, z); sil(c);
    if (pass) { c.fillStyle = side; c.fill(); } else { c.lineWidth = 4; c.strokeStyle = INK; c.stroke(); }
    c.restore();
  }
}

/* ---------------- the map ---------------- */
const THEMES = {
  pcb:    { ground: '#2f8f5a', ground2: '#287a4d', path: '#d9a34a', pathEdge: '#8a5a1e', water: '#3ec1ff', wall: '#1f5a3a', sky: ['#4a2a8a', '#1a0c33'] },
  server: { ground: '#3a3f5c', ground2: '#333752', path: '#5ad1ff', pathEdge: '#1f5f86', water: '#2ee6c6', wall: '#23263c', sky: ['#2a3a6a', '#120a26'] },
  lake:   { ground: '#7ccf5a', ground2: '#6dbf4d', path: '#e8c98a', pathEdge: '#9a7a3a', water: '#3ea6ff', wall: '#7a5235', sky: ['#5ab8ff', '#2a1450'] },
};
// draw `floor` shifted down by `depth`, keeping only what still lies inside `mask`: the far wall of a pit shows above it
function sunken(c, floor, mask, depth) {
  const t = document.createElement('canvas'); t.width = W * RES; t.height = H * RES;
  const x = t.getContext('2d'); x.scale(RES, RES);
  x.save(); x.translate(0, depth); floor(x); x.restore();
  x.globalCompositeOperation = 'destination-in'; mask(x);
  c.drawImage(t, 0, 0, W, H);
}
function flatLayer(map) {
  const cv = document.createElement('canvas'); cv.width = W * RES; cv.height = H * RES;
  const c = cv.getContext('2d'), T = THEMES[map.theme] || THEMES.pcb, R = rnd(map.id.length * 977 + 13);
  c.scale(RES, RES);
  c.fillStyle = T.ground; c.fillRect(0, 0, W, H);
  if (map.theme === 'pcb') {
    c.fillStyle = T.ground2; for (let x = 0; x < W; x += 50) for (let y = 0; y < H; y += 50) if ((x + y) / 50 % 2 === 0) c.fillRect(x, y, 50, 50);
    c.strokeStyle = 'rgba(255,214,120,.4)'; c.lineWidth = 3; c.lineCap = 'round';
    for (let i = 0; i < 26; i++) { let x = R() * W, y = R() * H; c.beginPath(); c.moveTo(x, y); for (let k = 0; k < 4; k++) { if (R() < 0.5) x += (R() - 0.5) * 220; else y += (R() - 0.5) * 220; c.lineTo(x, y); } c.stroke(); circ(c, x, y, 5, 'rgba(255,214,120,.55)'); }
  } else if (map.theme === 'server') {
    c.strokeStyle = T.ground2; c.lineWidth = 3; for (let x = 0; x < W; x += 70) { c.beginPath(); c.moveTo(x, 0); c.lineTo(x, H); c.stroke(); } for (let y = 0; y < H; y += 70) { c.beginPath(); c.moveTo(0, y); c.lineTo(W, y); c.stroke(); }
    c.fillStyle = 'rgba(90,209,255,.08)'; for (let i = 0; i < 20; i++) c.fillRect(Math.floor(R() * 16) * 70, Math.floor(R() * 10) * 70, 70, 70);
  } else {
    for (let i = 0; i < 300; i++) { c.fillStyle = R() < 0.5 ? T.ground2 : '#8bdc66'; c.beginPath(); c.ellipse(R() * W, R() * H, 6 + R() * 16, 4 + R() * 8, 0, 0, TAU); c.fill(); }
    for (let i = 0; i < 40; i++) circ(c, R() * W, R() * H, 3, ['#ff5fa2', '#ffd23f', '#fff'][i % 3]);
  }
  // water sits in a pit
  for (const pl of map.water || []) {
    const shape = x => { x.beginPath(); pl.forEach(([px, py], i) => i ? x.lineTo(px, py) : x.moveTo(px, py)); x.closePath(); };
    shape(c); c.fillStyle = shade(T.wall, 0.05); c.fill();
    sunken(c, x => { shape(x); x.fillStyle = T.water; x.fill(); x.strokeStyle = 'rgba(255,255,255,.5)'; x.lineWidth = 3; const r2 = rnd(pl.length * 31); for (let i = 0; i < 16; i++) { const wx = r2() * W, wy = r2() * H; x.beginPath(); x.moveTo(wx, wy); x.quadraticCurveTo(wx + 10, wy - 6, wx + 20, wy); x.quadraticCurveTo(wx + 30, wy + 6, wx + 40, wy); x.stroke(); } }, x => { shape(x); x.fill(); }, 12);
    shape(c); c.lineWidth = 6; c.strokeStyle = INK; c.lineJoin = 'round'; c.stroke();
  }
  // the track is a trench
  const p = map.path, line = x => { x.beginPath(); p.forEach(([px, py], i) => i ? x.lineTo(px, py) : x.moveTo(px, py)); };
  c.lineJoin = 'round'; c.lineCap = 'round';
  line(c); c.lineWidth = PATH_W + 14; c.strokeStyle = INK; c.stroke();
  line(c); c.lineWidth = PATH_W + 6; c.strokeStyle = T.pathEdge; c.stroke();
  line(c); c.lineWidth = PATH_W - 6; c.strokeStyle = shade(T.path, -0.45); c.stroke();
  sunken(c, x => {
    x.lineJoin = x.lineCap = 'round'; line(x); x.lineWidth = PATH_W - 6; x.strokeStyle = T.path; x.stroke();
    x.setLineDash([14, 16]); line(x); x.lineWidth = 3; x.strokeStyle = 'rgba(255,255,255,.5)'; x.stroke();
  }, x => { x.lineJoin = x.lineCap = 'round'; line(x); x.lineWidth = PATH_W - 6; x.stroke(); }, 9);
  return cv;
}
// scenery with height. It blocks building, so core.js reads map.props too.
function props(map) {
  if (map.props) return map.props;
  const R = rnd(map.id.length * 4241 + 7), out = [], path = { ctrl: map.path };
  const kinds = { pcb: [['chip', 32, 3], ['cap', 14, 2]], server: [['rack', 32, 3], ['spool', 16, 1]], lake: [['tree', 22, 3], ['rock', 15, 1]] }[map.theme] || [];
  const want = { pcb: 11, server: 10, lake: 16 }[map.theme] || 0;
  let total = 0; for (const k of kinds) total += k[2];
  for (let i = 0; i < 600 && out.length < want; i++) {
    let x = R() * total, kind = kinds[0]; for (const k of kinds) { x -= k[2]; if (x <= 0) { kind = k; break; } }
    const r = kind[1], px = 30 + R() * (W - 60), py = 30 + R() * (H - 60);
    if (window.DB.distToPath(path, px, py) < PATH_W / 2 + r + 18) continue;
    if ((map.water || []).some(pl => [[0, 0], [r, 0], [-r, 0], [0, r], [0, -r]].some(([dx, dy]) => inPoly(pl, px + dx, py + dy)))) continue;
    if (out.some(o => Math.hypot(o.x - px, o.y - py) < o.r + r + 26)) continue;
    out.push({ kind: kind[0], x: px, y: py, r, v: R() });
  }
  map.props = out; return out;
}
function box(c, x, y, w, d, h, top, side, front) {
  const x0 = x - w / 2, x1 = x + w / 2, y0 = y - d / 2, y1 = y + d / 2;
  c.lineWidth = 3; c.strokeStyle = INK; c.lineJoin = 'round';
  c.save(); G(c, x, y, 0); c.fillStyle = SHADOW; rr(c, -w / 2 + 4, -d / 2 + 6, w, d, 6); c.fill(); c.restore();
  if (x1 < W / 2) { poly(c, [P(x1, y0, 0), P(x1, y1, 0), P(x1, y1, h), P(x1, y0, h)]); c.fillStyle = side; c.fill(); c.stroke(); }
  if (x0 > W / 2) { poly(c, [P(x0, y0, 0), P(x0, y1, 0), P(x0, y1, h), P(x0, y0, h)]); c.fillStyle = side; c.fill(); c.stroke(); }
  poly(c, [P(x0, y1, 0), P(x1, y1, 0), P(x1, y1, h), P(x0, y1, h)]); c.fillStyle = front || side; c.fill(); c.stroke();
  poly(c, [P(x0, y0, h), P(x1, y0, h), P(x1, y1, h), P(x0, y1, h)]); c.fillStyle = top; c.fill(); c.stroke();
}
function cyl(c, x, y, r, h, side, top, z0) {
  z0 = z0 || 0;
  const b = P(x, y, z0), t = P(x, y, z0 + h), rx = r * b.k, ry = r * b.k * TILT;
  if (!z0) { c.save(); G(c, x, y, 0); c.fillStyle = SHADOW; c.beginPath(); c.ellipse(4, 6, r, r, 0, 0, TAU); c.fill(); c.restore(); }
  c.beginPath(); c.moveTo(t.x - rx, t.y); c.lineTo(b.x - rx, b.y); c.ellipse(b.x, b.y, rx, ry, 0, Math.PI, 0, true); c.lineTo(t.x + rx, t.y); c.closePath();
  c.fillStyle = side; c.fill(); c.lineWidth = 3; c.strokeStyle = INK; c.stroke();
  c.beginPath(); c.ellipse(t.x, t.y, rx, ry, 0, 0, TAU); c.fillStyle = top; c.fill(); c.stroke();
}
function ball(c, x, y, z, r, col) {
  const p = P(x, y, z), R = r * p.k, g = c.createRadialGradient(p.x - R * 0.35, p.y - R * 0.4, R * 0.1, p.x, p.y, R);
  g.addColorStop(0, shade(col, 0.35)); g.addColorStop(1, shade(col, -0.25));
  c.beginPath(); c.arc(p.x, p.y, R, 0, TAU); c.fillStyle = g; c.fill(); c.lineWidth = 3.5; c.strokeStyle = INK; c.stroke();
}
function drawProp(c, o) {
  switch (o.kind) {
    case 'chip': {
      box(c, o.x, o.y, 64, 42, 10, '#2f2f4a', '#1a1a2e');
      const f = P(o.x, o.y + 21, 0); c.fillStyle = '#c8c8d8'; for (let k = -26; k <= 22; k += 9) { const q = P(o.x + k, o.y + 21, 0); c.fillRect(q.x, q.y - 2, 4 * q.k, 6); }
      const tp = P(o.x - 18, o.y - 8, 10); c.fillStyle = 'rgba(255,255,255,.3)'; c.fillRect(tp.x, tp.y, 22 * tp.k, 3); void f; break;
    }
    case 'cap': cyl(c, o.x, o.y, 13, 30, o.v < 0.5 ? '#3e7cff' : '#2a2a3a', '#c8c8d8'); { const t = P(o.x, o.y, 30); c.strokeStyle = INK; c.lineWidth = 2; c.beginPath(); c.moveTo(t.x - 6 * t.k, t.y); c.lineTo(t.x + 6 * t.k, t.y); c.moveTo(t.x, t.y - 4); c.lineTo(t.x, t.y + 4); c.stroke(); } break;
    case 'rack': {
      box(c, o.x, o.y, 58, 36, 54, '#3a3f5c', '#1a1c2e', '#23263c');
      for (let k = 0; k < 6; k++) { const q = P(o.x - 22, o.y + 18, 46 - k * 8); c.fillStyle = '#12131f'; c.fillRect(q.x, q.y, 36 * q.k, 5); c.fillStyle = ['#2ee6a6', '#ffd23f', '#ff5f6f', '#2ee6a6'][(k + Math.floor(o.v * 4)) % 4]; c.fillRect(q.x + 40 * q.k, q.y, 4, 4); }
      break;
    }
    case 'spool': cyl(c, o.x, o.y, 16, 18, '#ff8a3d', '#ffb36b'); { const t = P(o.x, o.y, 18); circ(c, t.x, t.y, 4 * t.k, INK); } break;
    case 'tree': cyl(c, o.x, o.y, 6, 20, '#7a5235', '#9a7250'); ball(c, o.x, o.y, 38, 22 + o.v * 6, o.v < 0.5 ? '#3f9a3a' : '#4fb03f'); break;
    case 'rock': ball(c, o.x, o.y, 8, 14 + o.v * 4, '#9a9ab0'); break;
  }
}
function background(map) {
  const flat = flatLayer(map), T = THEMES[map.theme] || THEMES.pcb;
  const cv = document.createElement('canvas'); cv.width = STAGE_W * RES; cv.height = STAGE_H * RES;
  const c = cv.getContext('2d'); c.scale(RES, RES);
  // the board's front edge
  const a = P(0, H), b = P(W, H);
  c.fillStyle = T.wall; c.fillRect(a.x, a.y, b.x - a.x, BASE);
  c.fillStyle = 'rgba(0,0,0,.18)'; for (let x = a.x + 20; x < b.x; x += 46) c.fillRect(x, a.y + 6, 22, BASE - 12);
  c.lineWidth = 5; c.strokeStyle = INK; c.strokeRect(a.x, a.y, b.x - a.x, BASE);
  // the ground, projected one strip at a time
  for (let y = 0; y < H; y += 2) { const p = P(0, y), q = P(0, y + 2); c.drawImage(flat, 0, y * RES, W * RES, 2 * RES, p.x, p.y, W * p.k, q.y - p.y + 0.7); }
  poly(c, [P(0, 0), P(W, 0), P(W, H), P(0, H)]); c.lineWidth = 5; c.strokeStyle = INK; c.lineJoin = 'round'; c.stroke();
  // haze in the distance
  const hz = c.createLinearGradient(0, P(0, 0).y, 0, P(0, H * 0.45).y); hz.addColorStop(0, 'rgba(255,255,255,.16)'); hz.addColorStop(1, 'rgba(255,255,255,0)');
  c.save(); poly(c, [P(0, 0), P(W, 0), P(W, H), P(0, H)]); c.clip(); c.fillStyle = hz; c.fillRect(0, 0, STAGE_W, STAGE_H); c.restore();
  // scenery, back to front, and the exit
  const list = props(map).slice();
  const p = map.path, [ex, ey] = p[p.length - 1], [px, py] = p[p.length - 2], ea = Math.atan2(ey - py, ex - px);
  list.push({ kind: 'exit', x: Math.max(30, Math.min(W - 30, ex - Math.cos(ea) * 40)) + Math.sin(ea) * 40, y: Math.max(30, Math.min(H - 30, ey - Math.sin(ea) * 40)) - Math.cos(ea) * 40 });
  list.sort((u, v) => u.y - v.y);
  for (const o of list) {
    if (o.kind !== 'exit') { drawProp(c, o); continue; }
    cyl(c, o.x, o.y, 3, 30, '#c8c8d8', '#c8c8d8');
    c.save(); U(c, o.x, o.y, 36); rr(c, -26, -14, 52, 26, 6); c.fillStyle = '#ff5f6f'; c.fill(); c.lineWidth = 4; c.strokeStyle = INK; c.stroke();
    c.fillStyle = '#fff'; c.font = "400 17px 'Lilita One', sans-serif"; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('EXIT', 0, 0); c.restore();
  }
  return cv;
}

/* ---------------- bugs ---------------- */
function bugTop(c, b, def, s, t, fill) {
  const wob = Math.sin(t * 14 + b.id) * 0.25;
  if (def.wings) { c.fillStyle = 'rgba(255,255,255,.75)'; c.strokeStyle = INK; for (const side of [-1, 1]) { c.save(); c.rotate(side * (0.5 + wob)); c.beginPath(); c.ellipse(-s * 0.4, side * s * 0.8, s * 0.8, s * 0.38, 0, 0, TAU); c.fill(); c.lineWidth = 2; c.stroke(); c.restore(); } }
  c.beginPath(); c.ellipse(0, 0, s * 1.1, s * 0.85, 0, 0, TAU); c.fillStyle = fill; c.fill(); c.lineWidth = 3; c.strokeStyle = INK; c.stroke();
  // a shine so the body reads as round
  c.fillStyle = 'rgba(255,255,255,.35)'; c.beginPath(); c.ellipse(-s * 0.15, -s * 0.38, s * 0.5, s * 0.16, 0, 0, TAU); c.fill();
  if (def.stripes) { c.save(); c.beginPath(); c.ellipse(0, 0, s * 1.1, s * 0.85, 0, 0, TAU); c.clip(); c.fillStyle = '#2a2a3a'; for (let k = -2; k <= 2; k++) c.fillRect(k * s * 0.45 - 2, -s, 4, s * 2); c.restore(); }
  if (def.metal) { c.strokeStyle = '#5a5f70'; c.lineWidth = 2; c.beginPath(); c.moveTo(-s * 0.3, -s * 0.8); c.lineTo(-s * 0.3, s * 0.8); c.moveTo(s * 0.2, -s * 0.8); c.lineTo(s * 0.2, s * 0.8); c.stroke(); circ(c, -s * 0.6, 0, 1.6, '#ddd'); }
  if (def.shell) { c.beginPath(); c.ellipse(-s * 0.15, 0, s * 0.85, s * 0.72, 0, 0, TAU); c.fillStyle = '#8a4f22'; c.fill(); c.lineWidth = 2.5; c.strokeStyle = INK; c.stroke(); c.strokeStyle = '#d9975a'; c.lineWidth = 2; c.beginPath(); c.moveTo(-s * 0.9, 0); c.lineTo(s * 0.6, 0); c.stroke(); if (1 - b.hp / b.max > 0.3) { c.strokeStyle = INK; c.beginPath(); c.moveTo(-s * 0.4, -s * 0.5); c.lineTo(-s * 0.1, -s * 0.1); c.lineTo(-s * 0.3, s * 0.4); c.stroke(); } }
  if (b.t === 'frost') { c.strokeStyle = '#3ec1ff'; c.lineWidth = 2; for (let k = 0; k < 3; k++) { c.save(); c.rotate(k * Math.PI / 3); c.beginPath(); c.moveTo(-s * 0.55, 0); c.lineTo(s * 0.55, 0); c.stroke(); c.restore(); } }
  if (b.t === 'static') { c.strokeStyle = '#ffd23f'; c.lineWidth = 2; c.beginPath(); c.moveTo(-s * 0.4, -s * 0.3); c.lineTo(0, s * 0.1); c.lineTo(-s * 0.1, -s * 0.1); c.lineTo(s * 0.4, s * 0.3); c.stroke(); }
  if (b.t === 'firefly') { const a = c.globalAlpha; c.globalAlpha = a * (0.5 + 0.5 * Math.sin(t * 8 + b.id)); circ(c, -s * 0.8, 0, s * 0.45, '#fff9a0'); c.globalAlpha = a; }
  circ(c, s * 0.95, 0, s * 0.45, shade(typeof fill === 'string' ? fill : '#ff5fa2', -0.3), 2.5);
  circ(c, s * 1.1, -s * 0.2, 2, '#fff'); circ(c, s * 1.1, s * 0.2, 2, '#fff');
  c.strokeStyle = INK; c.lineWidth = 1.5; c.beginPath(); c.moveTo(s * 1.25, -s * 0.2); c.lineTo(s * 1.7, -s * 0.5); c.moveTo(s * 1.25, s * 0.2); c.lineTo(s * 1.7, s * 0.5); c.stroke();
  if (b.fort) { c.strokeStyle = '#c8c8d8'; c.lineWidth = 3; c.beginPath(); c.ellipse(0, 0, s * 1.2, s * 0.95, 0, -1, 1); c.stroke(); c.beginPath(); c.ellipse(0, 0, s * 1.2, s * 0.95, 0, Math.PI - 1, Math.PI + 1); c.stroke(); }
}
function blimpTop(c, b, def, t) {
  const s = def.size, wing = 0.25 + Math.sin(t * 30) * 0.15;
  c.fillStyle = 'rgba(230,245,255,.7)'; c.strokeStyle = INK; c.lineWidth = 3;
  for (const side of [-1, 1]) { c.save(); c.rotate(side * wing); c.beginPath(); c.ellipse(-s * 0.3, side * s * 0.75, s * 0.9, s * 0.35, side * 0.2, 0, TAU); c.fill(); c.stroke(); c.restore(); }
  c.beginPath(); c.ellipse(0, 0, s * 1.35, s * 0.78, 0, 0, TAU); c.fillStyle = def.color; c.fill(); c.lineWidth = 4; c.stroke();
  c.fillStyle = 'rgba(255,255,255,.3)'; c.beginPath(); c.ellipse(-s * 0.2, -s * 0.4, s * 0.8, s * 0.18, 0, 0, TAU); c.fill();
  c.strokeStyle = shade(def.color, -0.35); c.lineWidth = 3;
  for (let k = -2; k <= 1; k++) { c.beginPath(); c.ellipse(k * s * 0.32, 0, s * 0.12, s * 0.7, 0, -1.3, 1.3); c.stroke(); }
  if (def.boss) { c.fillStyle = '#fff'; c.font = `${s * 0.8}px serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.save(); c.rotate(Math.PI / 2); c.fillText('☠', 0, s * 0.1); c.restore(); }
  else { c.fillStyle = shade(def.color, 0.35); for (let k = 0; k < 3; k++) { c.beginPath(); for (let j = 0; j < 6; j++) { const a = j * Math.PI / 3, x = -s * 0.5 + k * s * 0.38 + Math.cos(a) * s * 0.14, y = (k % 2 ? 0.18 : -0.18) * s + Math.sin(a) * s * 0.14; j ? c.lineTo(x, y) : c.moveTo(x, y); } c.closePath(); c.fill(); } }
  c.beginPath(); c.ellipse(s * 1.35, 0, s * 0.42, s * 0.48, 0, 0, TAU); c.fillStyle = shade(def.color, -0.3); c.fill(); c.strokeStyle = INK; c.lineWidth = 4; c.stroke();
  circ(c, s * 1.5, -s * 0.2, s * 0.12, '#ff5f6f', 2); circ(c, s * 1.5, s * 0.2, s * 0.12, '#ff5f6f', 2);
  c.lineWidth = 4; c.beginPath(); c.moveTo(s * 1.7, -s * 0.2); c.quadraticCurveTo(s * 2.0, -s * 0.15, s * 1.95, 0); c.moveTo(s * 1.7, s * 0.2); c.quadraticCurveTo(s * 2.0, s * 0.15, s * 1.95, 0); c.stroke();
  if (b.fort) { c.strokeStyle = '#c8c8d8'; c.lineWidth = 5; c.beginPath(); c.ellipse(0, 0, s * 1.35, s * 0.78, 0, 0, TAU); c.stroke(); }
}
function bug(c, b, t) {
  const def = BUGS[b.t], s = def.size, big = !!def.blimp, ang = b.ang || 0;
  const lift = big ? 18 + Math.sin(t * 3 + b.id) * 3 : def.wings ? 6 + Math.sin(t * 12 + b.id) * 1.5 : 0, th = big ? 10 : Math.max(3, s * 0.4);
  let fill = def.color;
  if (def.rainbow) { const g = c.createLinearGradient(-s, -s, s, s); ['#ff5f6f', '#ffd23f', '#2ee6a6', '#3ec1ff', '#a06bff'].forEach((col, i) => g.addColorStop(i / 4, col)); fill = g; }
  c.save(); if (b.camo) c.globalAlpha = 0.6;
  // shadow, glue puddle, legs on the ground
  c.save(); G(c, b.x, b.y, 0); c.rotate(ang); c.fillStyle = SHADOW; c.beginPath(); c.ellipse(3, 4, s * (big ? 1.5 : 1.2), s * (big ? 0.95 : 0.9), 0, 0, TAU); c.fill();
  if (!big) { c.strokeStyle = INK; c.lineWidth = 2.5; c.lineCap = 'round'; for (let i = -1; i <= 1; i++) for (const side of [-1, 1]) { c.beginPath(); c.moveTo(i * s * 0.45, side * s * 0.5); c.lineTo(i * s * 0.45 + Math.sin(t * 20 + i + side) * 3, side * (s + 5)); c.stroke(); } }
  c.restore();
  const place = (x, z) => { G(x, b.x, b.y, lift + z); x.rotate(ang); };
  const side = shade(typeof fill === 'string' ? fill : '#ff5fa2', -0.45);
  extrude(c, place, th, x => { x.beginPath(); if (big) x.ellipse(0, 0, s * 1.35, s * 0.78, 0, 0, TAU); else { x.ellipse(0, 0, s * 1.1, s * 0.85, 0, 0, TAU); x.moveTo(s * 1.4, 0); x.arc(s * 0.95, 0, s * 0.45, 0, TAU); } }, side);
  c.save(); place(c, th); if (big) blimpTop(c, b, def, t); else bugTop(c, b, def, s, t, fill); c.restore();
  c.restore();
  const topZ = lift + th;
  if (b.camo) { c.save(); G(c, b.x, b.y, 1); c.setLineDash([4, 4]); c.strokeStyle = '#2ee6a6'; c.lineWidth = 2.5; c.beginPath(); c.arc(0, 0, s + 7, 0, TAU); c.stroke(); c.restore(); }
  status(c, b, def, s, big, place, th, t, topZ);
  if (b.regrow) { const p = P(b.x, b.y, topZ + s * 0.9); c.fillStyle = '#ff5fa2'; c.font = "400 12px 'Lilita One'"; c.textAlign = 'center'; c.fillText('♥', p.x + s * 0.8 * p.k, p.y); }
  if (big && b.hp < b.max) { const p = P(b.x, b.y, topZ + s * 0.8 + 10), w = s * 1.6 * p.k; rr(c, p.x - w / 2, p.y - 4, w, 8, 3); c.fillStyle = '#fff'; c.fill(); c.lineWidth = 2; c.strokeStyle = INK; c.stroke(); c.fillStyle = '#ff5f6f'; c.fillRect(p.x - w / 2 + 1.5, p.y - 2.5, (w - 3) * Math.max(0, b.hp / b.max), 5); }
}

// what is happening to a bug, drawn on and around it: goo, ice, stars, frost, gravity, fire, cracks
function status(c, b, def, s, big, place, th, t, topZ) {
  const ang = b.ang || 0, R = big ? s * 1.3 : s;
  if (b.glue) {
    const acid = (b.glue.dps || 0) > 0.6, col = acid ? '#b8ff3d' : '#2ee6a6', dark = shade(col, -0.45);
    c.save(); G(c, b.x, b.y, 0.5); c.rotate(ang); c.globalAlpha = 0.7; c.fillStyle = col; c.beginPath(); c.ellipse(-R * 0.7, 0, R * 1.8, R * 1.1, 0, 0, TAU); c.fill(); c.restore();
    c.save(); place(c, th + 0.6); c.beginPath();
    for (let i = 0; i < 16; i++) { const a = i * TAU / 16, w = 1 + 0.14 * Math.sin(t * 4 + i * 1.7 + b.id); c.lineTo(Math.cos(a) * R * 1.2 * w, Math.sin(a) * R * 0.95 * w); }
    c.closePath(); c.globalAlpha = 0.72; c.fillStyle = col; c.fill(); c.globalAlpha = 1; c.lineWidth = 2.5; c.strokeStyle = dark; c.stroke();
    c.fillStyle = 'rgba(255,255,255,.6)'; c.beginPath(); c.ellipse(-R * 0.2, -R * 0.45, R * 0.5, R * 0.14, -0.2, 0, TAU); c.fill();
    c.restore();
    for (let i = 0; i < 3; i++) {                              // drips running down the sides
      const a = ang + Math.PI / 2 + (i - 1) * 0.9, dx = Math.cos(a) * R * 0.9, dy = Math.sin(a) * R * 0.7, k = (t * 0.8 + i * 0.37 + b.id * 0.13) % 1;
      const p0 = P(b.x + dx, b.y + dy, topZ), p1 = P(b.x + dx, b.y + dy, topZ * (1 - k));
      c.strokeStyle = col; c.lineWidth = 3.5 * p0.k; c.lineCap = 'round'; c.beginPath(); c.moveTo(p0.x, p0.y); c.lineTo(p1.x, p1.y); c.stroke(); circ(c, p1.x, p1.y + 1, 2.6 * p0.k, col);
    }
    if (acid) for (let i = 0; i < 4; i++) { const k = (t * 1.3 + i / 4 + b.id * 0.07) % 1, q = P(b.x + Math.cos(i * 2 + b.id) * R * 0.5, b.y + Math.sin(i * 2 + b.id) * R * 0.4, topZ + 2 + k * 16); c.save(); c.globalAlpha = 1 - k; c.beginPath(); c.arc(q.x, q.y, (2 + k * 3) * q.k, 0, TAU); c.lineWidth = 1.5; c.strokeStyle = '#efffb0'; c.stroke(); c.restore(); }
  }
  if (b.stun > 0 && b.stunKind === 'ice') {
    if (!big) {
      c.save(); c.globalAlpha = 0.5; box(c, b.x, b.y, R * 2.7, R * 2.4, topZ + R * 1.1, '#f2fbff', '#8fd6ff', '#bfe9ff'); c.restore();
      const f0 = P(b.x - R * 0.9, b.y + R * 1.2, topZ * 0.9), f1 = P(b.x - R * 0.3, b.y + R * 1.2, topZ + R * 0.9);
      c.strokeStyle = 'rgba(255,255,255,.9)'; c.lineWidth = 2.5; c.beginPath(); c.moveTo(f0.x, f0.y); c.lineTo(f1.x, f1.y); c.stroke();
    } else { c.save(); place(c, th + 1); c.fillStyle = 'rgba(232,248,255,.8)'; for (let i = 0; i < 5; i++) { c.beginPath(); c.ellipse(Math.cos(i * 1.3) * R * 0.7, Math.sin(i * 1.3) * R * 0.4, R * 0.35, R * 0.2, i, 0, TAU); c.fill(); } c.restore(); }
  } else if (b.stun > 0) {
    const p = P(b.x, b.y, topZ + (big ? 18 : 12));
    for (let k = 0; k < 3; k++) { const a = t * 5 + k * 2.1, x = p.x + Math.cos(a) * R * 0.9 * p.k, y = p.y + Math.sin(a) * R * 0.3 * p.k; c.font = `400 ${big ? 18 : 13}px 'Lilita One'`; c.textAlign = 'center'; c.lineWidth = 3; c.strokeStyle = INK; c.strokeText('★', x, y); c.fillStyle = '#ffd23f'; c.fillText('★', x, y); }
  }
  if (b.slow && !(b.stun > 0)) {
    if (b.slow.kind === 'grav') {
      for (let i = 0; i < 2; i++) { const k = (t * 1.2 + i * 0.5) % 1; c.save(); G(c, b.x, b.y, 2 + k * topZ); c.globalAlpha = 1 - k; c.beginPath(); c.arc(0, 0, R * (1.5 - k * 0.6), 0, TAU); c.lineWidth = 3; c.strokeStyle = '#a06bff'; c.stroke(); c.restore(); }
    } else {
      c.save(); place(c, th + 0.5); c.globalAlpha = 0.45; c.fillStyle = '#e8f8ff'; c.beginPath(); c.ellipse(0, 0, R * 1.05, R * 0.82, 0, 0, TAU); c.fill(); c.restore();
      for (let i = 0; i < 2; i++) { const a = t * 2.5 + i * Math.PI + b.id, q = P(b.x + Math.cos(a) * R * 1.2, b.y + Math.sin(a) * R, topZ + 6); c.save(); c.translate(q.x, q.y); c.rotate(t * 3); c.strokeStyle = '#fff'; c.lineWidth = 1.8; for (let k = 0; k < 3; k++) { c.rotate(Math.PI / 3); c.beginPath(); c.moveTo(-4, 0); c.lineTo(4, 0); c.stroke(); } c.restore(); }
    }
  }
  if (b.burn) {
    for (let i = 0; i < 3; i++) {
      const fl = Math.sin(t * 22 + i * 2 + b.id), q = P(b.x + (i - 1) * R * 0.5, b.y, topZ), h = (14 + fl * 4 + (i === 1 ? 6 : 0)) * q.k, w = 5 * q.k;
      c.fillStyle = '#ff5f3d'; c.beginPath(); c.moveTo(q.x - w, q.y); c.quadraticCurveTo(q.x - w, q.y - h * 0.6, q.x + fl * 2, q.y - h); c.quadraticCurveTo(q.x + w, q.y - h * 0.6, q.x + w, q.y); c.closePath(); c.fill();
      c.fillStyle = '#ffd23f'; c.beginPath(); c.moveTo(q.x - w * 0.5, q.y); c.quadraticCurveTo(q.x, q.y - h * 0.7, q.x + w * 0.5, q.y); c.closePath(); c.fill();
    }
    const k = (t * 1.6 + b.id * 0.3) % 1, e = P(b.x + Math.sin(b.id + t) * R * 0.6, b.y, topZ + 8 + k * 26); c.save(); c.globalAlpha = 1 - k; circ(c, e.x, e.y, 2, '#ff8a3d'); c.restore();
  }
  if (b.brittle > 0.3) { c.save(); place(c, th + 0.8); c.strokeStyle = 'rgba(255,255,255,.95)'; c.lineWidth = 2; c.beginPath(); c.moveTo(-R * 0.7, -R * 0.4); c.lineTo(-R * 0.2, 0); c.lineTo(-R * 0.5, R * 0.45); c.moveTo(-R * 0.2, 0); c.lineTo(R * 0.4, -R * 0.2); c.lineTo(R * 0.6, R * 0.3); c.stroke(); c.restore(); }
}

/* ---------------- robots ----------------
   Every robot is an extruded chassis with its kit on top. Kit is drawn lying on the chassis roof (rotating with the bot),
   and "upright" parts (masts, coils, crystals, tubes) stand up out of it, facing the camera. Upgrades add and grow parts. */
const PCOL = ['#ff5fa2', '#3ec1ff', '#2ee6a6'];
// stand something up at local point (lx, ly) of the current ground frame
function upright(c, lx, ly, fn) {
  const m = c.getTransform(), u = Math.sqrt(Math.abs(m.a * m.d - m.b * m.c) / TILT), p = m.transformPoint(new DOMPoint(lx, ly));
  c.save(); c.setTransform(u, 0, 0, u, p.x, p.y); fn(c); c.restore();
}
function pole(c, h, w, col) { rr(c, -w / 2, -h, w, h, w / 2); c.fillStyle = col; c.fill(); c.lineWidth = 2.5; c.strokeStyle = INK; c.stroke(); }
function orb(c, x, y, r, col, glow) {
  if (glow) { c.save(); c.globalAlpha = 0.35; circ(c, x, y, r * 1.8, col); c.restore(); }
  const g = c.createRadialGradient(x - r * 0.35, y - r * 0.35, r * 0.1, x, y, r); g.addColorStop(0, '#fff'); g.addColorStop(0.35, shade(col, 0.3)); g.addColorStop(1, shade(col, -0.2));
  c.beginPath(); c.arc(x, y, r, 0, TAU); c.fillStyle = g; c.fill(); c.lineWidth = 2.5; c.strokeStyle = INK; c.stroke();
}
function tube(c, w, h, col, top) {        // an upright cylinder, seen from a little above
  rr(c, -w / 2, -h, w, h, 3); c.fillStyle = col; c.fill(); c.lineWidth = 2.5; c.strokeStyle = INK; c.stroke();
  c.beginPath(); c.ellipse(0, -h, w / 2, w * 0.22, 0, 0, TAU); c.fillStyle = top || shade(col, 0.3); c.fill(); c.stroke();
}
function chassis(c, col, r) {
  rr(c, -r, -r, r * 2, r * 2, r * 0.55); c.fillStyle = col; c.fill(); c.lineWidth = 3.5; c.strokeStyle = INK; c.stroke();
  rr(c, -r * 0.55, -r * 0.62, r * 1.15, r * 1.24, r * 0.35); c.fillStyle = shade(col, 0.3); c.fill(); c.lineWidth = 2.5; c.stroke();
}
function visor(c, r, eye) { c.fillStyle = INK; rr(c, r * 0.08, -r * 0.42, r * 0.42, r * 0.84, 4); c.fill(); circ(c, r * 0.3, -r * 0.2, r * 0.12, eye || '#7ff6ff'); circ(c, r * 0.3, r * 0.2, r * 0.12, eye || '#7ff6ff'); }
function arm(c, len, w, col, x, y) { rr(c, x || 0, (y || 0) - w / 2, len, w, w / 2); c.fillStyle = col || '#c8c8d8'; c.fill(); c.lineWidth = 2.5; c.strokeStyle = INK; c.stroke(); }
// stripes in the colour of every path past tier 2, a crown for tier 5
function trims(c, r, up) {
  let k = 0;
  for (let p = 0; p < 3; p++) if (up[p] >= 3) { c.fillStyle = PCOL[p]; rr(c, -r * 0.95, -r * 0.9 + k * 7, 6, 5, 2); c.fill(); c.lineWidth = 1.5; c.strokeStyle = INK; c.stroke(); k++; }
}
function crown(c, up, h) {
  if (Math.max(up[0], up[1], up[2]) < 5) return;
  upright(c, -6, 0, x => { x.translate(0, -(h || 28)); x.fillStyle = '#ffd23f'; x.beginPath(); x.moveTo(-9, 0); x.lineTo(-9, -8); x.lineTo(-4.5, -3); x.lineTo(0, -10); x.lineTo(4.5, -3); x.lineTo(9, -8); x.lineTo(9, 0); x.closePath(); x.fill(); x.lineWidth = 2; x.strokeStyle = INK; x.stroke(); circ(x, 0, -4, 1.6, '#ff5fa2'); });
}
const LOOKS = {
  rivet(c, r, t, [a, b, cc]) {
    chassis(c, '#3ec1ff', r);
    const len = r * (1.05 + cc * 0.12 + (a >= 3 ? 0.3 : 0)), w = a >= 3 ? 10 : 6, n = b >= 2 ? 2 : 1;
    for (let i = 0; i < n; i++) {
      const y = n > 1 ? (i ? 5 : -5) : 0;
      arm(c, len, w, a >= 5 ? '#ffd23f' : a >= 4 ? '#5a6a8a' : '#c8c8d8', r * 0.2, y);
      if (a >= 4) for (let k = 0; k < 3 + (a >= 5 ? 2 : 0); k++) { c.fillStyle = '#7ff6ff'; c.fillRect(r * 0.5 + k * 6, y - w / 2 - 2, 3, w + 4); }
    }
    if (b >= 3) circ(c, -r * 0.55, r * 0.6, 7, '#ffd23f', 2.5);
    if (b >= 4) { c.fillStyle = '#ff5f6f'; c.fillRect(-r * 0.9, -r * 0.5, 4, r); }
    visor(c, r);
    if (cc >= 2) upright(c, 0, -r * 0.5, x => { tube(x, 6, 10, '#2a2a3a', '#7ff6ff'); });
    if (cc >= 4) upright(c, -r * 0.5, r * 0.3, x => { pole(x, 22, 3, '#c8c8d8'); circ(x, 0, -22, 3.5, '#ff5f6f', 1.5); });
  },
  saw(c, r, t, [a, b, cc]) {
    chassis(c, '#ff8a3d', r);
    const blade = (x, y, R, col) => { c.save(); c.translate(x, y); c.rotate(t * 14); c.beginPath(); for (let i = 0; i < 16; i++) { const an = i * TAU / 16; c.lineTo(Math.cos(an) * (i % 2 ? R : R * 0.78), Math.sin(an) * (i % 2 ? R : R * 0.78)); } c.closePath(); c.fillStyle = col; c.fill(); c.lineWidth = 2; c.strokeStyle = INK; c.stroke(); circ(c, 0, 0, R * 0.25, INK); c.restore(); };
    const col = cc >= 3 ? '#c9a8ff' : a >= 2 ? '#e8f4ff' : '#c8c8d8', R = 8 + a * 1.2 + (cc >= 5 ? 4 : 0);
    arm(c, r * 0.9, 5, '#8a8fa0', r * 0.2, r * 0.55); blade(r * 1.2, r * 0.55, R, col);
    if (b >= 2) { arm(c, r * 0.9, 5, '#8a8fa0', r * 0.2, -r * 0.55); blade(r * 1.2, -r * 0.55, R * 0.85, col); }
    if (a >= 3) for (let i = 0; i < (a >= 4 ? 4 : 2); i++) { const an = t * 3 + i * TAU / (a >= 4 ? 4 : 2); blade(Math.cos(an) * r * 1.5, Math.sin(an) * r * 1.5, 6, col); }
    visor(c, r);
    if (b >= 4) upright(c, -r * 0.4, 0, x => { pole(x, 14, 4, '#8a8fa0'); x.save(); x.translate(0, -16); x.scale(1, 0.4); x.rotate(t * 10); x.beginPath(); for (let i = 0; i < 12; i++) { const an = i * TAU / 12; x.lineTo(Math.cos(an) * (i % 2 ? 11 : 8), Math.sin(an) * (i % 2 ? 11 : 8)); } x.closePath(); x.fillStyle = col; x.fill(); x.stroke(); x.restore(); });
  },
  fuse(c, r, t, [a, b, cc]) {
    chassis(c, '#5a5a6e', r);
    const w = r * (0.75 + a * 0.08);
    arm(c, r * 1.5, w, b >= 2 ? '#7a7a8e' : '#4a4a5a', 0, 0); circ(c, r * 1.5, 0, w * 0.45, INK);
    if (b >= 2) for (const y of [-r * 0.85, r * 0.85]) { rr(c, -r * 0.2, y - 5, r * 1.1, 10, 3); c.fillStyle = '#c8c8d8'; c.fill(); c.lineWidth = 2; c.strokeStyle = INK; c.stroke(); for (let k = 0; k < 3; k++) circ(c, r * 0.9, y - 3 + k * 3, 1.6, '#ff5f6f'); }
    if (cc >= 2) for (let k = 0; k < Math.min(5, cc + 1); k++) circ(c, -r * 0.7 + (k % 3) * 6, -r * 0.5 + Math.floor(k / 3) * 8, 4, '#2a2a3a', 1.5);
    visor(c, r * 0.8);
    if (b >= 4) upright(c, -r * 0.4, r * 0.4, x => { tube(x, 12, 6, '#8a8fa0'); orb(x, 0, -9, 5, '#ff3d3d', b >= 5); });
  },
  spinner(c, r, t, [a, b, cc]) {
    const n = 8 + Math.min(16, cc * 2), col = a >= 3 ? '#ff8a3d' : '#c8c8d8', spin = t * (2 + a);
    c.save(); c.rotate(spin);
    for (let i = 0; i < n; i++) { c.save(); c.rotate(i * TAU / n); c.fillStyle = b >= 3 ? '#e8e8f8' : col; c.beginPath(); if (b >= 3) { c.moveTo(r * 0.9, -5); c.lineTo(r * 1.45, 0); c.lineTo(r * 0.9, 5); } else { c.moveTo(r * 0.9, -3); c.lineTo(r * 1.35, 0); c.lineTo(r * 0.9, 3); } c.fill(); c.lineWidth = 2; c.strokeStyle = INK; c.stroke(); c.restore(); }
    c.restore();
    chassis(c, '#ff5fa2', r);
    if (a >= 4) { c.save(); c.globalAlpha = 0.5 + 0.3 * Math.sin(t * 10); c.beginPath(); c.arc(0, 0, r * 1.2, 0, TAU); c.lineWidth = 5; c.strokeStyle = '#ff8a3d'; c.stroke(); c.restore(); }
    visor(c, r);
    if (cc >= 4 || a >= 5) upright(c, 0, 0, x => { x.save(); x.translate(0, -16); x.scale(1, 0.35); x.rotate(t * 8); for (let i = 0; i < 6; i++) { x.rotate(TAU / 6); x.fillStyle = a >= 5 ? '#ffd23f' : '#c8c8d8'; x.fillRect(4, -2, 9, 4); } x.restore(); pole(x, 14, 4, '#8a8fa0'); });
  },
  cryo(c, r, t, [a, b, cc]) {
    chassis(c, '#bfe9ff', r);
    circ(c, 0, 0, r * 0.62, a >= 2 ? '#8fd6ff' : '#e8f8ff', 2.5);
    c.strokeStyle = '#3ec1ff'; c.lineWidth = 2.5; for (let i = 0; i < 3; i++) { c.save(); c.rotate(i * Math.PI / 3 + t * 0.5); c.beginPath(); c.moveTo(-r * 0.45, 0); c.lineTo(r * 0.45, 0); c.stroke(); c.restore(); }
    if (cc >= 3) arm(c, r * 1.4, 9, '#8fd6ff', r * 0.3, 0);
    if (a >= 3) for (let i = 0; i < 4; i++) { const an = i * TAU / 4 + 0.4; upright(c, Math.cos(an) * r * 0.85, Math.sin(an) * r * 0.85, x => { x.fillStyle = '#e8f8ff'; x.beginPath(); x.moveTo(-3, 0); x.lineTo(0, -10 - a * 2); x.lineTo(3, 0); x.closePath(); x.fill(); x.lineWidth = 1.5; x.strokeStyle = INK; x.stroke(); }); }
    if (b >= 3) upright(c, 0, 0, x => { x.save(); x.globalAlpha = 0.45; circ(x, 0, -14, 12 + b * 2, '#e8f8ff'); x.restore(); circ(x, 0, -14, 12 + b * 2, null); x.lineWidth = 2; x.strokeStyle = '#fff'; x.stroke(); for (let k = 0; k < 4; k++) circ(x, Math.sin(t * 2 + k * 2) * 8, -14 + ((t * 10 + k * 6) % 20) - 10, 1.5, '#fff'); });
  },
  goo(c, r, t, [a, b, cc]) {
    chassis(c, '#2ee6a6', r);
    const gc = cc >= 3 ? '#ffb13d' : a >= 3 ? '#c8ff3d' : '#2ee6a6';
    arm(c, r * (1.3 + b * 0.08), b >= 2 ? 8 : 6, '#8a8fa0', 0, 0); circ(c, r * (1.3 + b * 0.08), 0, 4, gc);
    visor(c, r * 0.8);
    const tank = x => { tube(x, 12 + a * 1.5, 14 + a * 2, gc, shade(gc, 0.4)); x.fillStyle = 'rgba(255,255,255,.5)'; x.fillRect(-3, -12 - a * 2, 2.5, 8 + a); };
    upright(c, -r * 0.55, b >= 3 ? -r * 0.45 : 0, tank);
    if (b >= 3) upright(c, -r * 0.55, r * 0.45, tank);
  },
  rail(c, r, t, [a, b, cc]) {
    chassis(c, '#6a7a4a', r);
    const len = r * (2.0 + a * 0.15);
    arm(c, len, 5 + (a >= 3 ? 3 : 0), a >= 5 ? '#ffd23f' : '#4a4a3a', 0, 0);
    if (cc >= 1) rr(c, r * 0.2, 3, r * 0.5, 8 + cc, 2), c.fillStyle = '#2a2a3a', c.fill();
    if (a >= 4) for (let k = 0; k < 4; k++) { c.fillStyle = '#7ff6ff'; c.fillRect(r * 0.9 + k * 7, -5, 3, 10); }
    visor(c, r);
    if (b >= 1) upright(c, r * 0.6, 0, x => { tube(x, 6, 8, '#2a2a3a', b >= 3 ? '#ff5f6f' : '#7ff6ff'); });
    if (b >= 4) upright(c, -r * 0.6, r * 0.5, x => { pole(x, 26, 3, '#c8c8d8'); circ(x, 0, -26, 4, '#ffd23f', 1.5); x.save(); x.globalAlpha = 0.4 + 0.4 * Math.sin(t * 6); circ(x, 0, -26, 8, '#ffd23f'); x.restore(); });
  },
  turret(c, r, t, [a, b, cc], fr) {
    chassis(c, '#5a5a7a', r);
    const spin = t * (fr ? 30 : 6), n = b >= 2 ? 6 : 3, col = a >= 5 ? '#fff' : a >= 3 ? '#a06bff' : a >= 2 ? '#ff5f6f' : '#c8c8d8';
    arm(c, r * 1.2, r * 0.7, '#5a5a6a', 0, 0);
    for (let i = 0; i < n; i++) { const y = Math.sin(spin + i * TAU / n) * r * 0.25; c.fillStyle = col; c.fillRect(r * 1.1, y - 1.5, r * (0.6 + (cc >= 3 ? 0 : 0.2)), 3); }
    if (cc >= 3) { rr(c, r * 1.2, -7, r * 0.5, 14, 4); c.fillStyle = '#8a6a4a'; c.fill(); c.lineWidth = 2; c.strokeStyle = INK; c.stroke(); }
    if (b >= 3) for (const y of [-r * 0.95, r * 0.95]) { rr(c, -r * 0.3, y - 6, r * 0.9, 12, 3); c.fillStyle = '#6a7a4a'; c.fill(); c.lineWidth = 2; c.strokeStyle = INK; c.stroke(); for (let k = 0; k < 2; k++) circ(c, r * 0.55, y - 3 + k * 6, 2, '#ff8a3d'); }
    visor(c, r * 0.7, a >= 2 ? '#ff5f6f' : null);
  },
  artillery(c, r, t, [a, b, cc]) {
    chassis(c, '#7a6a4a', r);
    visor(c, r * 0.7);
    const n = b >= 5 ? 2 : 1;
    for (let i = 0; i < n; i++) upright(c, -r * 0.1, n > 1 ? (i ? 6 : -6) : 0, x => { x.save(); x.rotate(-0.35); tube(x, 12 + a * 1.5, 22 + a * 2, a >= 5 ? '#ffd23f' : '#5a4a2a', INK); x.restore(); });
    if (cc >= 2) upright(c, -r * 0.6, r * 0.6, x => tube(x, 9, 12, '#ff8a3d'));
  },
  drone(c, r, t, [a, b, cc]) {     // the drone itself (drawn per body)
    for (const [x, y] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { arm(c, r * 0.9, 4, '#5a5a6a', 0, 0); c.save(); c.translate(x * r * 0.85, y * r * 0.85); circ(c, 0, 0, 4, INK); c.save(); c.rotate(t * 40); c.globalAlpha = 0.45; c.fillStyle = INK; c.fillRect(-r * (0.55 + (a >= 3 ? 0.25 : 0)), -2, r * (1.1 + (a >= 3 ? 0.5 : 0)), 4); c.restore(); c.restore(); }
    rr(c, -r * 0.6, -r * 0.5, r * 1.2, r, 7); c.fillStyle = '#5a8a6a'; c.fill(); c.lineWidth = 3; c.strokeStyle = INK; c.stroke();
    visor(c, r * 0.55, b >= 2 ? '#ff5f6f' : null);
    if (a >= 4 || cc >= 5) for (const y of [-r * 0.45, r * 0.45]) arm(c, r * 0.8, 4, '#2a2a3a', r * 0.1, y);
  },
  sky(c, r, t, [a, b, cc]) {
    const big = 1 + (Math.max(a, b, cc) >= 5 ? 0.25 : 0);
    c.save(); c.scale(big, big);
    c.beginPath(); c.moveTo(r * 1.6, 0); c.lineTo(-r * 0.2, -r * 1.5); c.lineTo(-r * 0.6, -r * 1.5); c.lineTo(-r * 0.3, -r * 0.3); c.lineTo(-r * 1.3, -r * 0.6); c.lineTo(-r * 1.3, r * 0.6); c.lineTo(-r * 0.3, r * 0.3); c.lineTo(-r * 0.6, r * 1.5); c.lineTo(-r * 0.2, r * 1.5); c.closePath();
    c.fillStyle = cc >= 5 ? '#6a7a8a' : '#9fb4cc'; c.fill(); c.lineWidth = 3; c.strokeStyle = INK; c.stroke();
    if (a >= 3) for (const y of [-r * 0.9, r * 0.9]) { rr(c, -r * 0.1, y - 2.5, r * 0.6, 5, 2.5); c.fillStyle = '#ff5f6f'; c.fill(); c.lineWidth = 1.5; c.stroke(); }
    if (b >= 1) for (const y of [-r * 0.55, r * 0.55]) circ(c, -r * 0.2, y, 3.5, '#2a2a3a', 1.5);
    if (cc >= 4) for (const y of [-r * 0.3, r * 0.3]) arm(c, r * 0.5, 3, '#2a2a3a', r * 0.4, y);
    circ(c, r * 0.6, 0, r * 0.25, '#7ff6ff', 2);
    c.restore();
  },
  torpedo(c, r, t, [a, b, cc]) {
    c.beginPath(); c.ellipse(0, 0, r * 1.5, r * 0.75, 0, 0, TAU); c.fillStyle = '#3a5a8a'; c.fill(); c.lineWidth = 3.5; c.strokeStyle = INK; c.stroke();
    rr(c, -r * 0.3, -r * 0.35, r * 0.7, r * 0.7, 5); c.fillStyle = '#5a7aaa'; c.fill(); c.stroke(); circ(c, r * 0.2, 0, r * 0.15, '#7ff6ff');
    for (let k = 0; k < 1 + (cc >= 1 ? 1 : 0) + (cc >= 3 ? 1 : 0); k++) circ(c, r * 1.2, (k - (cc >= 3 ? 1 : cc >= 1 ? 0.5 : 0)) * 5, 2.2, INK);
    if (b >= 3) for (const x of [-r * 0.9, -r * 0.6]) { rr(c, x, -4, 6, 8, 2); c.fillStyle = '#c8c8d8'; c.fill(); c.lineWidth = 1.5; c.stroke(); }
    if (a >= 4) { c.save(); c.globalAlpha = 0.5 + 0.4 * Math.sin(t * 5); circ(c, -r * 0.9, 0, 6, '#7ff6ff'); c.restore(); }
    if (a >= 1) upright(c, 0, 0, x => { pole(x, 14 + a * 2, 3, '#5a5a6a'); x.fillStyle = '#5a5a6a'; x.fillRect(0, -16 - a * 2, 7, 4); });
  },
  arc(c, r, t, [a, b, cc], fr) {
    chassis(c, '#a06bff', r);
    if (b >= 2) { c.save(); c.globalAlpha = 0.4 + 0.2 * Math.sin(t * 12); c.beginPath(); c.arc(0, 0, r * 1.25, 0, TAU); c.setLineDash([4, 4]); c.lineWidth = 3; c.strokeStyle = '#ffd23f'; c.stroke(); c.restore(); }
    visor(c, r * 0.6, '#ffd23f');
    const h = 22 + cc * 4 + a * 2, col = a >= 4 ? '#fff' : '#ffd23f';
    upright(c, -r * 0.2, 0, x => {
      for (let k = 0; k < 4 + Math.floor(h / 10); k++) { x.beginPath(); x.ellipse(0, -6 - k * 5, 7 - k * 0.3, 2.5, 0, 0, TAU); x.fillStyle = '#c87a3a'; x.fill(); x.lineWidth = 1.5; x.strokeStyle = INK; x.stroke(); }
      pole(x, h, 4, '#8a8fa0');
      orb(x, 0, -h - 4, 7 + a, a >= 4 ? '#e8e0ff' : '#a06bff', true);
      if (fr || Math.sin(t * 7) > 0.6) { x.strokeStyle = col; x.lineWidth = 2; x.beginPath(); x.moveTo(0, -h - 4); for (let i = 1; i < 5; i++) x.lineTo(Math.sin(t * 50 + i) * 9, -h - 4 + i * 5); x.stroke(); }
    });
  },
  pyro(c, r, t, [a, b, cc]) {
    chassis(c, '#ff5f3d', r);
    arm(c, r * (1.2 + b * 0.1), 7, '#5a5a6a', 0, 0);
    if (b >= 2) arm(c, r * (1.1 + b * 0.1), 5, '#5a5a6a', 0, -6);
    c.save(); c.globalAlpha = 0.6 + 0.4 * Math.sin(t * 20); circ(c, r * (1.25 + b * 0.1), 0, 3, cc >= 3 ? '#7ff6ff' : '#ffd23f'); c.restore();
    visor(c, r * 0.7, '#ffd23f');
    const tank = x => { tube(x, 9 + a, 16 + a * 2, a >= 3 ? '#ff3d3d' : '#ff8a3d', '#ffd23f'); };
    upright(c, -r * 0.6, -r * 0.35, tank); upright(c, -r * 0.6, r * 0.35, tank);
    if (b >= 4) for (const s of [-1, 1]) { c.save(); c.scale(1, s); c.fillStyle = '#ff8a3d'; c.beginPath(); c.moveTo(-r * 0.2, r * 0.8); c.lineTo(-r * 1.3, r * 1.6); c.lineTo(-r * 0.9, r * 0.9); c.closePath(); c.fill(); c.lineWidth = 2; c.strokeStyle = INK; c.stroke(); c.restore(); }
  },
  prism(c, r, t, [a, b, cc]) {
    chassis(c, '#ff7ac0', r);
    if (cc >= 1) circ(c, r * 0.9, 0, 4 + cc, '#7ff6ff', 2);
    visor(c, r * 0.6, '#ff5fa2');
    const s = 9 + a * 2;
    upright(c, -r * 0.1, 0, x => {
      x.save(); x.translate(0, -16 - s + Math.sin(t * 2) * 2);
      x.beginPath(); x.moveTo(0, -s); x.lineTo(s * 0.6, 0); x.lineTo(0, s * 0.8); x.lineTo(-s * 0.6, 0); x.closePath();
      const g = x.createLinearGradient(-s, -s, s, s); ['#ff5fa2', '#ffd23f', '#2ee6a6', '#3ec1ff', '#a06bff'].forEach((col, i) => g.addColorStop(i / 4, col));
      x.fillStyle = g; x.fill(); x.lineWidth = 2.5; x.strokeStyle = INK; x.stroke(); x.fillStyle = 'rgba(255,255,255,.6)'; x.beginPath(); x.moveTo(0, -s); x.lineTo(-s * 0.3, 0); x.lineTo(0, -s * 0.2); x.fill();
      for (let i = 0; i < b; i++) { const an = t * 2 + i * TAU / Math.max(1, b); const px = Math.cos(an) * (s + 8), py = Math.sin(an) * 4; x.beginPath(); x.moveTo(px, py - 5); x.lineTo(px + 3, py); x.lineTo(px, py + 5); x.lineTo(px - 3, py); x.closePath(); x.fillStyle = PCOL[i % 3]; x.fill(); x.lineWidth = 1.5; x.stroke(); }
      x.restore(); pole(x, 14, 3, '#8a8fa0');
    });
  },
  phantom(c, r, t, [a, b, cc]) {
    chassis(c, '#3a3a52', r);
    c.fillStyle = '#2a2a3a'; c.beginPath(); c.arc(-r * 0.1, 0, r * 0.75, Math.PI / 2, Math.PI * 1.5); c.fill();
    c.strokeStyle = '#ff5f6f'; c.lineWidth = 4; c.beginPath(); c.moveTo(-r * 0.9, -r * 0.3); c.lineTo(-r * 1.6, -r * (0.6 + Math.sin(t * 6) * 0.15)); c.moveTo(-r * 0.9, r * 0.3); c.lineTo(-r * 1.6, r * 0.5); c.stroke();
    visor(c, r, '#ff5f6f');
    if (a >= 3) for (const s of [-1, 1]) { c.save(); c.translate(-r * 0.4, s * r * 0.6); c.rotate(s * 0.6); c.fillStyle = '#e8e8f8'; c.fillRect(0, -2, r * 1.1, 4); c.lineWidth = 1.5; c.strokeStyle = INK; c.strokeRect(0, -2, r * 1.1, 4); c.restore(); }
    if (b >= 3) { c.save(); c.globalAlpha = 0.25 + 0.1 * Math.sin(t * 3); circ(c, 0, 0, r * 1.5, '#2a2a3a'); c.restore(); }
    if (cc >= 2) circ(c, -r * 0.5, r * 0.7, 5, '#5a5a6a', 2);
  },
  gravity(c, r, t, [a, b, cc]) {
    chassis(c, '#6a4aff', r); visor(c, r * 0.6, '#c9a8ff');
    const R = 7 + a * 1.6, H2 = 26 + a * 2 + Math.sin(t * 2) * 3;
    upright(c, 0, 0, x => {
      x.save(); x.globalAlpha = 0.3; x.beginPath(); x.ellipse(0, 0, 10, 3, 0, 0, TAU); x.fillStyle = '#6a4aff'; x.fill(); x.restore();
      const g = x.createRadialGradient(0, -H2, 1, 0, -H2, R); g.addColorStop(0, a >= 4 ? '#fff' : '#2a1450'); g.addColorStop(0.6, '#6a4aff'); g.addColorStop(1, '#c9a8ff');
      x.beginPath(); x.arc(0, -H2, R, 0, TAU); x.fillStyle = g; x.fill(); x.lineWidth = 2.5; x.strokeStyle = INK; x.stroke();
      for (let i = 0; i < 1 + b; i++) { x.save(); x.translate(0, -H2); x.rotate(i * 0.9 + t * (0.8 + i * 0.3)); x.beginPath(); x.ellipse(0, 0, R + 6 + i * 3, 3 + i, 0, 0, TAU); x.lineWidth = 2; x.strokeStyle = PCOL[(i + 1) % 3]; x.stroke(); x.restore(); }
      if (cc >= 3) { x.save(); x.translate(0, -H2); x.rotate(-t); x.setLineDash([3, 4]); x.beginPath(); x.arc(0, 0, R + 16, 0, TAU); x.lineWidth = 1.5; x.strokeStyle = '#7ff6ff'; x.stroke(); x.restore(); }
    });
  },
  mint(c, r, t, [a, b, cc]) {
    chassis(c, '#ffd23f', r); visor(c, r * 0.6, '#2ee6a6');
    const coins = 2 + Math.min(8, a + b + cc);
    upright(c, r * 0.3, r * 0.4, x => { for (let k = 0; k < coins; k++) { x.beginPath(); x.ellipse(0, -k * 3, 7, 2.5, 0, 0, TAU); x.fillStyle = k % 2 ? '#ffd23f' : '#f2b200'; x.fill(); x.lineWidth = 1.5; x.strokeStyle = INK; x.stroke(); } });
    if (a >= 1) upright(c, -r * 0.5, -r * 0.4, x => { tube(x, 8, 16 + a * 4, '#8a6a4a', '#2a2a3a'); x.save(); x.globalAlpha = 0.4; circ(x, Math.sin(t * 2) * 3, -24 - a * 4 - (t * 12 % 10), 5, '#fff'); x.restore(); });
    if (b >= 2) { circ(c, -r * 0.4, r * 0.45, 7, '#c8c8d8', 2.5); c.strokeStyle = INK; c.lineWidth = 2; c.beginPath(); c.moveTo(-r * 0.4 - 4, r * 0.45); c.lineTo(-r * 0.4 + 4, r * 0.45); c.stroke(); }
    if (cc >= 2) upright(c, r * 0.6, -r * 0.5, x => { x.fillStyle = '#ff5fa2'; x.fillRect(-8, -18, 16, 5); x.fillStyle = '#fff'; x.fillRect(-8, -13, 16, 3); pole(x, 13, 2.5, '#c8c8d8'); });
  },
  mines(c, r, t, [a, b, cc]) {
    chassis(c, '#c99a5a', r);
    rr(c, -r * 0.6, -r * 0.6, r * 1.2, r * 1.2, 3); c.fillStyle = '#8a6a4a'; c.fill(); c.lineWidth = 2.5; c.strokeStyle = INK; c.stroke();
    c.fillStyle = a >= 2 ? '#ff8a3d' : '#c8c8d8'; for (let i = 0; i < 4; i++) { c.save(); c.rotate(i * Math.PI / 2 + 0.78); c.beginPath(); c.moveTo(r * 0.3, -3); c.lineTo(r * (0.75 + a * 0.05), 0); c.lineTo(r * 0.3, 3); c.fill(); c.stroke(); c.restore(); }
    if (a >= 4) circ(c, 0, 0, 4, Math.sin(t * 8) > 0 ? '#ff3d3d' : '#5a1a1a', 1.5);
    if (cc >= 1) upright(c, -r * 0.5, r * 0.5, x => { pole(x, 18 + cc * 3, 3, '#ffd23f'); x.strokeStyle = INK; x.lineWidth = 3; x.beginPath(); x.moveTo(0, -18 - cc * 3); x.lineTo(14, -14 - cc * 3); x.stroke(); });
  },
  relay(c, r, t, [a, b, cc]) {
    chassis(c, '#2ee6c6', r); visor(c, r * 0.6);
    const h = 26 + (a + b + cc) * 3;
    upright(c, 0, 0, x => {
      x.strokeStyle = INK; x.lineWidth = 2; x.beginPath(); x.moveTo(-7, 0); x.lineTo(0, -h); x.lineTo(7, 0); for (let k = 1; k < 4; k++) { x.moveTo(-7 + k * 1.7, -k * h / 4); x.lineTo(7 - k * 1.7, -k * h / 4); } x.stroke();
      orb(x, 0, -h, 4, '#2ee6a6', true);
      for (let k = 0; k < 3; k++) { x.save(); x.globalAlpha = Math.max(0, 1 - ((t * 0.8 + k / 3) % 1)); x.beginPath(); x.arc(0, -h, 6 + ((t * 0.8 + k / 3) % 1) * 20, -2.4, -0.7); x.lineWidth = 2; x.strokeStyle = '#2ee6a6'; x.stroke(); x.restore(); }
      if (b >= 2) { x.save(); x.translate(0, -h * 0.55); x.scale(Math.cos(t * 2), 1); x.beginPath(); x.arc(0, 0, 8, -Math.PI / 2, Math.PI / 2); x.fillStyle = '#c8c8d8'; x.fill(); x.stroke(); x.restore(); }
    });
    if (cc >= 3) for (let k = 0; k < Math.min(4, cc); k++) upright(c, r * 0.6, -r * 0.6 + k * 8, x => { rr(x, -4, -10 - k * 3, 8, 10 + k * 3, 1); x.fillStyle = '#7a8aaa'; x.fill(); x.lineWidth = 1.5; x.strokeStyle = INK; x.stroke(); });
  },
  builder(c, r, t, [a, b, cc]) {
    chassis(c, '#ff8a3d', r);
    arm(c, r * 1.4, 7, '#c8c8d8', 0, cc >= 3 ? -5 : 0); if (cc >= 3) arm(c, r * 1.4, 7, '#c8c8d8', 0, 5);
    if (b >= 1) { rr(c, -r * 0.9, r * 0.4, r * 0.8, r * 0.5, 2); c.fillStyle = '#ff5f6f'; c.fill(); c.lineWidth = 2; c.strokeStyle = INK; c.stroke(); }
    visor(c, r * 0.6);
    upright(c, 0, 0, x => { x.beginPath(); x.ellipse(0, -6, 12, 4, 0, 0, TAU); x.fillStyle = '#ffd23f'; x.fill(); x.lineWidth = 2; x.strokeStyle = INK; x.stroke(); x.beginPath(); x.arc(0, -7, 8, Math.PI, 0); x.fill(); x.stroke(); });
    if (a >= 1) upright(c, -r * 0.6, -r * 0.5, x => { rr(x, -5, -12, 10, 10, 2); x.fillStyle = '#5a5a6a'; x.fill(); x.lineWidth = 1.5; x.strokeStyle = INK; x.stroke(); arm(x, 8, 3, '#c8c8d8', 0, -9); });
  },
};
function silhouette(c, def, r) {
  c.beginPath();
  switch (def.look) {
    case 'torpedo': c.ellipse(0, 0, r * 1.5, r * 0.75, 0, 0, TAU); break;
    case 'sky': c.moveTo(r * 1.6, 0); c.lineTo(-r * 0.2, -r * 1.5); c.lineTo(-r * 0.6, -r * 1.5); c.lineTo(-r * 0.3, -r * 0.3); c.lineTo(-r * 1.3, -r * 0.6); c.lineTo(-r * 1.3, r * 0.6); c.lineTo(-r * 0.3, r * 0.3); c.lineTo(-r * 0.6, r * 1.5); c.lineTo(-r * 0.2, r * 1.5); c.closePath(); break;
    case 'drone': rr(c, -r * 0.6, -r * 0.5, r * 1.2, r, 7); break;
    default: rr(c, -r, -r, r * 2, r * 2, r * 0.55);
  }
}
// a robot as a solid: shadow, extruded body, the kit on top. place(c, z) sets up a ground frame at height z.
function bot3d(c, def, up, ang, t, place, z0, frenzy) {
  const r = def.fly ? 15 : 17, tiers = up[0] + up[1] + up[2], h = def.fly ? 5 : def.water === 'only' ? 6 : 11 + tiers * 0.9, top = Math.max(up[0], up[1], up[2]);
  c.save(); place(c, 0); c.fillStyle = SHADOW; c.rotate(ang); silhouette(c, def, r * (z0 ? 0.8 : 1.08)); c.fill(); c.restore();
  if (top >= 5 || frenzy) { c.save(); place(c, 0); c.globalAlpha = 0.35 + 0.2 * Math.sin(t * (frenzy ? 12 : 4)); circ(c, 0, 0, r * 1.9, frenzy ? '#ff5fa2' : '#ffd23f'); c.restore(); }
  if (!def.fly && def.look !== 'torpedo') extrude(c, (x, z) => { place(x, z0 + z); x.rotate(ang); }, h, x => silhouette(x, def, r), shade(def.color, -0.42));
  c.save(); place(c, z0 + h); c.rotate(ang);
  (LOOKS[def.look] || LOOKS.rivet)(c, r, t, up, frenzy);
  trims(c, r, up); crown(c, up, def.fly ? 14 : 20);
  c.restore();
}
const FLY_Z = 64;
function drawTower(c, g, tw, t) {
  const fr = g.frenzied(tw);
  if (tw.def.fly) {
    for (const b of tw.bodies.length ? tw.bodies : [{ x: tw.x, y: tw.y, ang: tw.ang }]) bot3d(c, tw.def, tw.up, b.ang, t, (x2, z) => G(x2, b.x, b.y, z), FLY_Z + Math.sin(t * 3 + b.x * 0.01) * 4, !!fr);
  } else bot3d(c, tw.def, tw.up, tw.ang, t, (x2, z) => G(x2, tw.x, tw.y, z), 0, !!fr);
  if (fr) sparks(c, tw.x, tw.y, t, fr.fx);
  pips(c, tw.up, tw.x, tw.y);
}
// a frenzied bot throws off sparks
function sparks(c, x, y, t, kind) {
  const col = kind === 'cyclone' ? '#e8e8f8' : '#ffd23f';
  for (let i = 0; i < 6; i++) { const k = (t * 1.5 + i / 6) % 1, an = i * 2.1 + t, q = P(x + Math.cos(an) * 14, y + Math.sin(an) * 14, 10 + k * 40); c.save(); c.globalAlpha = 1 - k; circ(c, q.x, q.y, 2.5 * q.k, col); c.restore(); }
  if (kind === 'cyclone') { c.save(); G(c, x, y, 18); c.rotate(t * 20); c.globalAlpha = 0.5; for (let i = 0; i < 3; i++) { c.rotate(TAU / 3); c.beginPath(); c.arc(0, 0, 36, 0, 1.2); c.lineWidth = 6; c.strokeStyle = '#e8e8f8'; c.stroke(); } c.restore(); }
}
function pips(c, up, x, y) {
  if (!up[0] && !up[1] && !up[2]) return;
  const p = P(x, y, 0); let px = p.x - 14 * p.k, n = 0;
  for (let q = 0; q < 3; q++) for (let k = 0; k < up[q]; k++) { if (n++ > 6) break; circ(c, px, p.y + 21 * p.k, 3.2 * p.k, PCOL[q], 1.5); px += 6.5 * p.k; }
}
function portrait(c, def, up, size, t) {
  const tall = up[0] + up[1] + up[2] > 2 ? 4 : 0, sc = size / ((def.fly ? 58 : 54) + tall);
  bot3d(c, def, up, 0.9, t || 0, (x, z) => { x.translate(size / 2, size * 0.76 - z * sc); x.scale(sc, sc * TILT); }, 0);
}
function icon(def, size) {
  const cv = document.createElement('canvas'), dpr = Math.min(2, window.devicePixelRatio || 1); cv.width = cv.height = size * dpr;
  const c = cv.getContext('2d'); c.scale(dpr, dpr); portrait(c, def, [0, 0, 0], size); return cv;
}

/* ---------------- summons ---------------- */
function summon(c, s, t) {
  const fade = Math.min(1, s.life, (s.max - s.life) * 3 + 0.2);
  c.save(); c.globalAlpha = Math.min(1, fade);
  if (s.look === 'dragon') {
    // a mechanical dragon: segmented body trailing around its loop, big flapping wings, a snout that breathes fire
    const Z = 86 + Math.sin(t * 2) * 6, segs = [];
    for (let i = 0; i < 11; i++) { const an = s.ang - i * 0.075; segs.push({ x: s.owner.x + Math.cos(an) * s.R, y: s.owner.y + Math.sin(an) * s.R * 0.85, z: Z + Math.sin(t * 5 - i * 0.6) * 6, an }); }
    for (const q of segs) { c.save(); G(c, q.x, q.y, 0); c.fillStyle = 'rgba(20,10,40,.14)'; c.beginPath(); c.arc(0, 0, 14, 0, TAU); c.fill(); c.restore(); }
    const flap = Math.sin(t * 7), q = segs[2], nx = Math.cos(q.an), ny = Math.sin(q.an) * 0.85, tx = -Math.sin(q.an), ty = Math.cos(q.an) * 0.85;
    for (const side of [-1, 1]) {
      const at = (along, out, up) => P(q.x + tx * along + nx * out * side, q.y + ty * along + ny * out * side, q.z + up);
      const root1 = at(10, 0, 0), root2 = at(-16, 0, 0), elbow = at(0, 40, 10 + flap * 22), tip = at(-6, 78, 34 + flap * 50), f1 = at(-26, 64, 20 + flap * 38), f2 = at(-30, 40, 4 + flap * 18);
      c.beginPath(); c.moveTo(root1.x, root1.y); c.lineTo(elbow.x, elbow.y); c.lineTo(tip.x, tip.y); c.quadraticCurveTo((tip.x + f1.x) / 2 + 4, (tip.y + f1.y) / 2 + 8, f1.x, f1.y); c.quadraticCurveTo((f1.x + f2.x) / 2, (f1.y + f2.y) / 2 + 8, f2.x, f2.y); c.quadraticCurveTo((f2.x + root2.x) / 2, (f2.y + root2.y) / 2 + 8, root2.x, root2.y); c.closePath();
      c.fillStyle = 'rgba(255,95,61,.92)'; c.fill(); c.lineWidth = 3; c.strokeStyle = INK; c.lineJoin = 'round'; c.stroke();
      c.lineWidth = 2.5; c.beginPath(); c.moveTo(elbow.x, elbow.y); c.lineTo(f1.x, f1.y); c.moveTo(elbow.x, elbow.y); c.lineTo(f2.x, f2.y); c.stroke();
      c.lineWidth = 4.5; c.strokeStyle = '#8a8fa0'; c.beginPath(); c.moveTo(root1.x, root1.y); c.lineTo(elbow.x, elbow.y); c.lineTo(tip.x, tip.y); c.stroke();
    }
    for (let i = segs.length - 1; i >= 1; i--) {
      const sq = segs[i], p = P(sq.x, sq.y, sq.z), r = Math.max(4, 15 - i * 1.1) * p.k;
      orb(c, p.x, p.y, r, i % 2 ? '#ff5f3d' : '#ff8a3d');
      if (i < 9) { c.fillStyle = '#ffd23f'; c.beginPath(); c.moveTo(p.x - 3, p.y - r + 1); c.lineTo(p.x, p.y - r - 7); c.lineTo(p.x + 3, p.y - r + 1); c.fill(); c.lineWidth = 1.5; c.strokeStyle = INK; c.stroke(); }
      if (i === segs.length - 1) { c.fillStyle = '#ffd23f'; c.beginPath(); c.moveTo(p.x, p.y - 8); c.lineTo(p.x + 8, p.y); c.lineTo(p.x, p.y + 8); c.lineTo(p.x - 8, p.y); c.closePath(); c.fill(); c.lineWidth = 2; c.strokeStyle = INK; c.stroke(); }
    }
    // the head, facing the way it flies (or where it breathes)
    const h0 = P(segs[0].x, segs[0].y, segs[0].z), h1 = P(segs[1].x, segs[1].y, segs[1].z), fwd = s.aimAng != null ? s.aimAng : Math.atan2(h0.y - h1.y, h0.x - h1.x);
    const hx = Math.cos(fwd), hy = Math.sin(fwd) * TILT;
    c.save(); c.translate(h0.x, h0.y);
    c.strokeStyle = INK; c.lineWidth = 4; c.beginPath(); c.moveTo(-hx * 6 - 6, -10); c.lineTo(-hx * 16 - 10, -26); c.moveTo(-hx * 6 + 6, -10); c.lineTo(-hx * 16 + 6, -27); c.stroke();
    c.beginPath(); c.ellipse(hx * 16, hy * 16 + 2, 16, 9, Math.atan2(hy, hx), 0, TAU); c.fillStyle = '#ff8a3d'; c.fill(); c.lineWidth = 3; c.strokeStyle = INK; c.stroke();
    orb(c, 0, 0, 16, '#ff5f3d');
    c.fillStyle = '#ffd23f'; c.beginPath(); c.ellipse(hx * 6 - 5, -5, 4, 3, 0, 0, TAU); c.ellipse(hx * 6 + 5, -5, 4, 3, 0, 0, TAU); c.fill(); circ(c, hx * 7 - 5, -5, 1.6, INK); circ(c, hx * 7 + 5, -5, 1.6, INK);
    c.fillStyle = INK; circ(c, hx * 28, hy * 28 + 1, 2, INK);
    if (s.attack && t % 0.3 < 0.15) { c.globalAlpha *= 0.8; circ(c, hx * 34, hy * 34 + 3, 7, '#ffd23f'); }
    c.restore();
  } else {                                        // an orbiting saw
    c.save(); G(c, s.x, s.y, 0); c.fillStyle = SHADOW; c.beginPath(); c.arc(0, 0, 12, 0, TAU); c.fill(); c.restore();
    c.save(); G(c, s.x, s.y, 16); c.rotate(t * 25); c.beginPath(); for (let i = 0; i < 16; i++) { const an = i * TAU / 16, R = i % 2 ? 14 : 10; c.lineTo(Math.cos(an) * R, Math.sin(an) * R); } c.closePath(); c.fillStyle = '#e8f4ff'; c.fill(); c.lineWidth = 2.5; c.strokeStyle = INK; c.stroke(); circ(c, 0, 0, 4, INK); c.restore();
  }
  c.restore();
}

/* ---------------- ability zones ---------------- */
function zone(c, z, t) {
  const k = Math.min(1, z.t, (z.max - z.t) * 4);
  c.save(); c.globalAlpha = Math.max(0, k);
  if (z.type === 'freeze') {
    c.save(); G(c, z.x, z.y, 1); const g = c.createRadialGradient(0, 0, 0, 0, 0, z.r); g.addColorStop(0, 'rgba(232,248,255,.85)'); g.addColorStop(1, 'rgba(143,214,255,.35)'); c.beginPath(); c.arc(0, 0, z.r, 0, TAU); c.fillStyle = g; c.fill(); c.lineWidth = 4; c.strokeStyle = '#fff'; c.stroke(); c.restore();
    for (let i = 0; i < 12; i++) { const an = i * TAU / 12, q = P(z.x + Math.cos(an) * z.r * 0.9, z.y + Math.sin(an) * z.r * 0.9, 0); c.fillStyle = '#e8f8ff'; c.beginPath(); c.moveTo(q.x - 5, q.y); c.lineTo(q.x, q.y - 22 - (i % 3) * 8); c.lineTo(q.x + 5, q.y); c.closePath(); c.fill(); c.lineWidth = 2; c.strokeStyle = INK; c.stroke(); }
    for (let i = 0; i < 20; i++) { const an = i * 2.4, rr2 = (i * 37 % 100) / 100 * z.r, h = (100 - ((t * 40 + i * 13) % 100)), q = P(z.x + Math.cos(an) * rr2, z.y + Math.sin(an) * rr2, h); circ(c, q.x, q.y, 2.2, '#fff'); }
  } else if (z.type === 'vortex') {
    c.save(); G(c, z.x, z.y, 1);
    const g = c.createRadialGradient(0, 0, 0, 0, 0, z.r); g.addColorStop(0, '#000'); g.addColorStop(0.25, '#2a1450'); g.addColorStop(0.7, 'rgba(106,74,255,.55)'); g.addColorStop(1, 'rgba(106,74,255,0)');
    c.beginPath(); c.arc(0, 0, z.r, 0, TAU); c.fillStyle = g; c.fill();
    c.rotate(-t * 3); c.lineWidth = 4;
    for (let i = 0; i < 5; i++) { c.rotate(TAU / 5); c.beginPath(); for (let k2 = 0; k2 < 30; k2++) { const a2 = k2 * 0.18, rad = z.r * (1 - k2 / 30); c.lineTo(Math.cos(a2) * rad, Math.sin(a2) * rad); } c.strokeStyle = i % 2 ? 'rgba(201,168,255,.8)' : 'rgba(255,95,162,.6)'; c.stroke(); }
    c.restore();
    const core = P(z.x, z.y, 18); c.save(); c.globalAlpha *= 0.9; circ(c, core.x, core.y, 13, '#000'); c.beginPath(); c.ellipse(core.x, core.y, 26, 7, 0, 0, TAU); c.lineWidth = 3; c.strokeStyle = '#ffd23f'; c.stroke(); c.restore();
  } else if (z.type === 'storm') {
    c.fillStyle = 'rgba(20,10,40,.25)'; c.fillRect(-STAGE_W, -STAGE_H, STAGE_W * 3, STAGE_H * 3);
    for (let i = 0; i < 7; i++) { const x = ((i * 190 + t * 30) % (W + 300)) - 150, q = P(x, 60 + (i % 3) * 120, 200); for (let k2 = 0; k2 < 4; k2++) circ(c, q.x + k2 * 34 - 50, q.y + (k2 % 2) * 10, 30, k2 % 2 ? '#3a2a5a' : '#4a3a6a'); }
  }
  c.restore();
}

/* ---------------- shots ---------------- */
const PROJ = {
  dart(c) { c.fillStyle = '#ffd23f'; c.beginPath(); c.moveTo(8, 0); c.lineTo(-6, -3); c.lineTo(-6, 3); c.closePath(); c.fill(); c.lineWidth = 1.5; c.strokeStyle = INK; c.stroke(); },
  rivet(c) { rr(c, -6, -2.5, 12, 5, 2.5); c.fillStyle = '#ffb36b'; c.fill(); c.lineWidth = 1.5; c.strokeStyle = INK; c.stroke(); c.fillStyle = '#fff'; c.fillRect(-5, -1, 4, 1.5); },
  slug(c) { circ(c, 0, 0, 7, '#8a8fa0', 2); circ(c, -2, -2, 2, '#fff'); },
  saw(c, p) { c.rotate(p.spin); c.beginPath(); for (let i = 0; i < 12; i++) { const an = i * TAU / 12, R = i % 2 ? 10 : 7; c.lineTo(Math.cos(an) * R, Math.sin(an) * R); } c.closePath(); c.fillStyle = '#e8f4ff'; c.fill(); c.lineWidth = 2; c.strokeStyle = INK; c.stroke(); circ(c, 0, 0, 2.5, INK); },
  bomb(c) { circ(c, 0, 0, 7, '#2a2a3a', 2); circ(c, -2, -2, 2, '#fff'); },
  missile(c) { c.fillStyle = '#c8c8d8'; rr(c, -8, -3, 16, 6, 3); c.fill(); c.lineWidth = 1.5; c.strokeStyle = INK; c.stroke(); c.fillStyle = '#ff8a3d'; c.beginPath(); c.moveTo(-8, -2); c.lineTo(-15, 0); c.lineTo(-8, 2); c.fill(); },
  torp(c) { c.fillStyle = '#5a7aaa'; rr(c, -9, -3, 18, 6, 3); c.fill(); c.lineWidth = 1.5; c.strokeStyle = INK; c.stroke(); c.fillStyle = 'rgba(255,255,255,.7)'; circ(c, -12, 0, 2.5, 'rgba(255,255,255,.7)'); },
  spike(c) { c.fillStyle = '#c8c8d8'; c.beginPath(); c.moveTo(6, 0); c.lineTo(-4, -2.5); c.lineTo(-4, 2.5); c.fill(); },
  blade(c, p) { c.rotate(p.spin); c.fillStyle = '#e8e8f8'; c.beginPath(); c.moveTo(8, 0); c.lineTo(0, -3); c.lineTo(-8, 0); c.lineTo(0, 3); c.fill(); c.strokeStyle = INK; c.lineWidth = 1.5; c.stroke(); },
  fire(c) { circ(c, 0, 0, 8, '#ff8a3d'); circ(c, 1, 0, 4.5, '#ffd23f'); },
  goo(c) { circ(c, 0, 0, 6, '#2ee6a6', 2); circ(c, -2, -2, 1.8, '#fff'); },
  iceball(c) { circ(c, 0, 0, 8, '#bfe9ff', 2); },
  laser(c) { c.fillStyle = '#ff5f6f'; c.fillRect(-10, -2, 20, 4); c.fillStyle = '#fff'; c.fillRect(-8, -0.8, 16, 1.6); },
  shuriken(c, p) { c.rotate(p.spin); c.fillStyle = '#c8c8d8'; c.beginPath(); for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4, r = i % 2 ? 2 : 7; c.lineTo(Math.cos(a) * r, Math.sin(a) * r); } c.closePath(); c.fill(); c.lineWidth = 1.5; c.strokeStyle = INK; c.stroke(); },
  nail(c) { c.fillStyle = '#c8c8d8'; c.fillRect(-6, -1.2, 12, 2.4); c.fillRect(-6, -3, 2, 6); },
  bullet(c) { c.fillStyle = '#ffd23f'; c.fillRect(-5, -1.5, 10, 3); },
  zap(c) { circ(c, 0, 0, 10, 'rgba(255,210,63,.5)'); circ(c, 0, 0, 5, '#fff'); },
};
const PZ = 16;
function proj(c, p) {
  c.save(); G(c, p.x, p.y, 0); circ(c, 2, 3, 3, 'rgba(20,10,40,.2)'); c.restore();
  c.save(); G(c, p.x, p.y, PZ); c.rotate(Math.atan2(p.vy, p.vx)); c.scale(1.15, 1.15 / TILT * 0.8); (PROJ[p.a.proj] || PROJ.dart)(c, p); c.restore();
}
function pile(c, p, t) {
  const k = p.a.proj; c.save(); c.globalAlpha = Math.min(1, p.life / 2);
  if (k === 'firewall') { U(c, p.x, p.y, 0); for (let i = -1; i <= 1; i++) { c.fillStyle = i ? '#ff8a3d' : '#ffd23f'; c.beginPath(); c.moveTo(i * 9 - 7, 4); c.quadraticCurveTo(i * 9, -22 - Math.sin(t * 15 + i) * 6, i * 9 + 7, 4); c.fill(); } c.restore(); return; }
  if (k === 'trap') { box(c, p.x, p.y, 28, 28, 10, '#5a5a6a', '#3a3a4a'); const tp = P(p.x, p.y, 10); c.fillStyle = '#ffd23f'; c.fillRect(tp.x - 10 * tp.k, tp.y - 2, 20 * tp.k, 4); c.restore(); return; }
  if (k === 'foam') { G(c, p.x, p.y, 1); c.fillStyle = 'rgba(255,255,255,.9)'; for (let i = 0; i < 4; i++) circ(c, Math.cos(i * 1.7) * 6, Math.sin(i * 1.7) * 5, 7); c.restore(); return; }
  const n = Math.min(7, 2 + Math.ceil(p.pierce / 3));
  for (let i = 0; i < n; i++) { const a = i * 2.4, q = P(p.x + Math.cos(a) * i * 1.6, p.y + Math.sin(a) * i * 1.6, 0); c.fillStyle = k === 'caltrop' ? '#5a5a6a' : p.a.mine ? '#8a3a3a' : '#c8c8d8'; c.beginPath(); c.moveTo(q.x, q.y - 9 * q.k); c.lineTo(q.x + 5 * q.k, q.y + 2); c.lineTo(q.x - 5 * q.k, q.y + 2); c.closePath(); c.fill(); c.lineWidth = 1.5; c.strokeStyle = INK; c.stroke(); }
  if (p.a.mine) { const q = P(p.x, p.y, 4); circ(c, q.x, q.y, 3, Math.sin(t * 8) > 0 ? '#ff3d3d' : '#5a1a1a'); }
  c.restore();
}

/* ---------------- effects ---------------- */
const DCOL = { cold: '#bfe9ff', fire: '#ff8a3d', energy: '#a06bff', plasma: '#ff5fa2', normal: '#2ee6a6', glue: '#2ee6a6', explosion: '#ff8a3d', sharp: '#fff' };
class FX {
  constructor() { this.list = []; this.shake = 0; this.plane = null; }
  add(e) { if (this.list.length < 900) this.list.push(e); }
  ingest(ev) {
    for (const e of ev) switch (e.type) {
      case 'pop': this.add({ k: 'pop', x: e.x, y: e.y, t: 0, d: e.blimp ? 0.6 : 0.3, r: e.blimp ? 50 : 14, col: (BUGS[e.t] || {}).color || '#fff', z: e.blimp ? 24 : 6 }); if (e.blimp) { this.add({ k: 'text', x: e.x, y: e.y, t: 0, d: 1, s: 'POP!', col: '#ffd23f' }); this.shake = Math.max(this.shake, 4); } break;
      case 'boom': this.add({ k: 'boom', x: e.x, y: e.y, t: 0, d: 0.35, r: e.r, col: DCOL[e.dtype] || '#ff8a3d' }); break;
      case 'pulse': if (e.id !== 'wind') this.add({ k: 'ring', x: e.x, y: e.y, t: 0, d: 0.35, r: e.r, col: DCOL[e.dtype] || '#fff' }); break;
      case 'zap': this.add({ k: 'zap', x0: e.x0, y0: e.y0, z0: e.first ? 34 : 8, x: e.x, y: e.y, t: 0, d: 0.18 }); break;
      case 'snipe': this.add({ k: 'line', x0: e.x0, y0: e.y0, z0: e.first ? 24 : 8, x: e.x, y: e.y, t: 0, d: e.col ? 0.16 : 0.1, col: e.col || '#fff8a0', w: e.col ? 4 : 2 }); this.add({ k: 'pop', x: e.x, y: e.y, t: 0, d: 0.15, r: 10, col: e.col || '#fff', z: 8 }); break;
      case 'rail': this.add({ k: 'line', x0: e.x0, y0: e.y0, z0: 18, x: e.x, y: e.y, t: 0, d: 0.25, col: DCOL[e.dtype] === '#fff' ? '#7ff6ff' : DCOL[e.dtype] || '#7ff6ff', w: e.big ? 12 : 7, glow: true }); break;
      case 'flame': for (let i = 0; i < 7; i++) { const a = e.ang + (Math.random() - 0.5) * e.spread * Math.PI / 180, d = e.r * (0.5 + Math.random() * 0.6); this.add({ k: 'flame', x: e.x, y: e.y, x1: e.x + Math.cos(a) * d, y1: e.y + Math.sin(a) * d, z: e.z || 14, t: 0, d: 0.35 + Math.random() * 0.15, col: e.dtype === 'normal' ? '#7ff6ff' : null }); } break;
      case 'bolt': this.add({ k: 'bolt', x: e.x, y: e.y, t: 0, d: 0.25 }); this.add({ k: 'boom', x: e.x, y: e.y, t: 0, d: 0.25, r: 30, col: '#ffd23f' }); this.shake = Math.max(this.shake, 2); break;
      case 'deflect': if (Math.random() < 0.3) this.add({ k: 'text', x: e.x, y: e.y, t: 0, d: 0.5, s: '✕', col: '#c8c8d8' }); break;
      case 'income': this.add({ k: 'text', x: e.x, y: e.y, t: 0, d: 1.4, s: '+$' + e.amount, col: '#ffd23f' }); break;
      case 'coins':
        for (let i = 0; i < 24; i++) this.add({ k: 'coin', x: e.x, y: e.y, vx: (Math.random() - 0.5) * 140, vy: (Math.random() - 0.5) * 140, vz: 120 + Math.random() * 120, t: 0, d: 1.2 });
        if (e.crate) this.add({ k: 'crate', x: e.x, y: e.y, t: 0, d: 1.4 });
        this.add({ k: 'text', x: e.x, y: e.y, t: 0, d: 1.6, s: '+$' + e.amount.toLocaleString('en-US'), col: '#ffd23f', big: true }); break;
      case 'nuke': this.add({ k: 'flash', t: 0, d: 0.6, col: '#fff' }); this.add({ k: 'wave', x: e.x, y: e.y, t: 0, d: 0.9, col: '#ffd23f' }); this.shake = 14; break;
      case 'freezeAll': this.add({ k: 'flash', t: 0, d: 0.9, col: '#bfe9ff' }); this.add({ k: 'snow', t: 0, d: 3 }); this.add({ k: 'wave', x: W / 2, y: H / 2, t: 0, d: 0.8, col: '#e8f8ff' }); break;
      case 'glueAll': this.add({ k: 'flash', t: 0, d: 0.8, col: '#2ee6a6' }); this.add({ k: 'drip', t: 0, d: 2, col: '#2ee6a6' }); break;
      case 'jam': this.add({ k: 'jam', t: 0, d: 1.2 }); this.add({ k: 'wave', x: W / 2, y: H / 2, t: 0, d: 1, col: '#a06bff' }); break;
      case 'strike': this.add({ k: 'line', x0: e.x0, y0: e.y0, z0: 30, x: e.x, y: e.y, t: 0, d: 0.4, w: 8, col: '#ffd23f', glow: true }); this.add({ k: 'boom', x: e.x, y: e.y, t: 0, d: 0.5, r: 70, col: '#ff8a3d' }); this.shake = 8; break;
      case 'blast':
        if (e.fx === 'lance') { this.add({ k: 'lance', x: e.x, y: e.y, r: e.r, t: 0, d: 0.7 }); this.add({ k: 'flash', t: 0, d: 0.35, col: '#fff8a0' }); }
        this.add({ k: 'boom', x: e.x, y: e.y, t: 0, d: 0.6, r: e.r, col: e.fx === 'lance' ? '#ffd23f' : '#ff8a3d' }); this.add({ k: 'wave', x: e.x, y: e.y, t: 0, d: 0.6, col: '#fff', max: e.r * 2.2 }); this.add({ k: 'debris', x: e.x, y: e.y, t: 0, d: 1 }); this.shake = 12; break;
      case 'carpet': this.add({ k: 'plane', t: 0, d: 3.4 }); break;
      case 'drop': this.add({ k: 'drop', x: e.x, y: e.y, t: -e.d, d: 0.5 }); break;
      case 'aim': this.add({ k: 'ring', x: e.x, y: e.y, t: 0, d: 0.4, r: 26, col: '#ff5f6f' }); break;
      case 'place': case 'upgrade': this.add({ k: 'ring', x: e.x, y: e.y, t: 0, d: 0.35, r: e.small ? 20 : 40, col: e.path != null ? PCOL[e.path] : '#ffd23f' }); if (e.type === 'upgrade') for (let i = 0; i < 10; i++) this.add({ k: 'spark', x: e.x, y: e.y, an: i * TAU / 10, t: 0, d: 0.6, col: PCOL[e.path] || '#ffd23f' }); break;
      case 'sell': this.add({ k: 'text', x: e.x, y: e.y, t: 0, d: 1, s: 'SOLD', col: '#ffd23f' }); break;
      case 'ability': this.add({ k: 'text', x: e.x, y: e.y, t: 0, d: 1.4, s: e.name + '!', col: '#ff5fa2', big: true }); if (e.kind === 'summon' || e.kind === 'frenzy') this.add({ k: 'wave', x: e.x, y: e.y, t: 0, d: 0.5, col: '#ff5fa2', max: 120 }); break;
    }
  }
  step(dt) { for (const f of this.list) f.t += dt; this.list = this.list.filter(f => f.t < f.d); this.shake = Math.max(0, this.shake - dt * 30); }
  draw(c) {
    for (const f of this.list) {
      if (f.t < 0) continue;
      const k = f.t / f.d; c.save(); c.globalAlpha = Math.max(0, 1 - k);
      switch (f.k) {
        case 'pop': for (let i = 0; i < 6; i++) { const a = i * TAU / 6, d = f.r * (0.4 + k), q = P(f.x + Math.cos(a) * d, f.y + Math.sin(a) * d, f.z + k * 16 - k * k * 20); circ(c, q.x, q.y, (3 * (1 - k) + 1.5) * q.k, i % 2 ? f.col : '#fff'); } break;
        case 'boom': { c.save(); G(c, f.x, f.y, 1); circ(c, 0, 0, f.r * (0.5 + k * 0.6), f.col); c.restore(); const q = P(f.x, f.y, f.r * 0.35 + k * 20); c.globalAlpha *= 0.85; circ(c, q.x, q.y, f.r * (0.35 + k * 0.3) * q.k, '#ffd23f'); circ(c, q.x, q.y - f.r * 0.15 * q.k, f.r * 0.18 * q.k, '#fff'); break; }
        case 'ring': G(c, f.x, f.y, 2); c.beginPath(); c.arc(0, 0, f.r * (0.3 + k * 0.8), 0, TAU); c.lineWidth = 6 * (1 - k) + 1; c.strokeStyle = f.col; c.stroke(); break;
        case 'wave': G(c, f.x, f.y, 2); c.beginPath(); c.arc(0, 0, (f.max || 1400) * k, 0, TAU); c.lineWidth = 14 * (1 - k) + 2; c.strokeStyle = f.col; c.stroke(); break;
        case 'zap': { const a = P(f.x0, f.y0, f.z0), b = P(f.x, f.y, 8); c.strokeStyle = '#ffd23f'; c.lineWidth = 3; c.shadowColor = '#ffd23f'; c.shadowBlur = 8; c.beginPath(); c.moveTo(a.x, a.y); for (let i = 1; i < 6; i++) c.lineTo(a.x + (b.x - a.x) * i / 6 + (Math.random() - 0.5) * 12, a.y + (b.y - a.y) * i / 6 + (Math.random() - 0.5) * 12); c.lineTo(b.x, b.y); c.stroke(); break; }
        case 'line': { const a = P(f.x0, f.y0, f.z0 || 24), b = P(f.x, f.y, 8); if (f.glow) { c.shadowColor = f.col; c.shadowBlur = 14; } c.strokeStyle = f.col || '#fff8a0'; c.lineWidth = (f.w || 2) * (1 - k * 0.6); c.lineCap = 'round'; c.beginPath(); c.moveTo(a.x, a.y); c.lineTo(b.x, b.y); c.stroke(); if (f.glow) { c.strokeStyle = '#fff'; c.lineWidth = (f.w || 2) * 0.35; c.stroke(); } break; }
        case 'flame': { const x = f.x + (f.x1 - f.x) * k, y = f.y + (f.y1 - f.y) * k, q = P(x, y, f.z + k * 10); circ(c, q.x, q.y, (5 + k * 12) * q.k, f.col || (k < 0.4 ? '#ffd23f' : '#ff8a3d')); break; }
        case 'bolt': { const b = P(f.x, f.y, 0), a = P(f.x, f.y, 260); c.strokeStyle = '#fff'; c.lineWidth = 4; c.shadowColor = '#ffd23f'; c.shadowBlur = 16; c.beginPath(); c.moveTo(a.x, a.y); for (let i = 1; i < 8; i++) c.lineTo(a.x + (Math.random() - 0.5) * 30, a.y + (b.y - a.y) * i / 8); c.lineTo(b.x, b.y); c.stroke(); break; }
        case 'lance': { const b = P(f.x, f.y, 0), w = f.r * b.k * (1 - k * 0.7); const g = c.createLinearGradient(b.x - w, 0, b.x + w, 0); g.addColorStop(0, 'rgba(255,210,63,0)'); g.addColorStop(0.3, 'rgba(255,210,63,.9)'); g.addColorStop(0.5, '#fff'); g.addColorStop(0.7, 'rgba(255,210,63,.9)'); g.addColorStop(1, 'rgba(255,210,63,0)'); c.fillStyle = g; c.fillRect(b.x - w, -STAGE_H, w * 2, b.y + STAGE_H); break; }
        case 'debris': for (let i = 0; i < 10; i++) { const a = i * 2.4, d = 30 + k * 80, q = P(f.x + Math.cos(a) * d, f.y + Math.sin(a) * d, Math.sin(k * Math.PI) * 60); c.fillStyle = i % 2 ? '#5a4a3a' : '#8a7a6a'; c.fillRect(q.x - 3, q.y - 3, 6, 6); } break;
        case 'text': { const q = P(f.x, f.y, 40 + k * 26); c.font = `400 ${f.big ? 24 : 18}px 'Lilita One'`; c.textAlign = 'center'; c.lineWidth = 5; c.strokeStyle = INK; c.strokeText(f.s, q.x, q.y); c.fillStyle = f.col; c.fillText(f.s, q.x, q.y); break; }
        case 'flash': c.globalAlpha = 0.5 * (1 - k); c.fillStyle = f.col; c.fillRect(-STAGE_W, -STAGE_H, STAGE_W * 3, STAGE_H * 3); break;
        case 'coin': { const tt = f.t, q = P(f.x + f.vx * tt, f.y + f.vy * tt, Math.max(0, 20 + f.vz * tt - 300 * tt * tt)); c.beginPath(); c.ellipse(q.x, q.y, 5 * Math.abs(Math.cos(tt * 12)) + 1, 5, 0, 0, TAU); c.fillStyle = '#ffd23f'; c.fill(); c.lineWidth = 1.5; c.strokeStyle = INK; c.stroke(); break; }
        case 'crate': { c.globalAlpha = 1; const z = Math.max(0, 260 * (1 - k * 1.4)), q = P(f.x + 30, f.y, z); if (z > 0) { c.strokeStyle = INK; c.lineWidth = 1.5; c.beginPath(); c.moveTo(q.x - 10, q.y - 8); c.lineTo(q.x, q.y - 40); c.lineTo(q.x + 10, q.y - 8); c.stroke(); c.beginPath(); c.arc(q.x, q.y - 40, 22, Math.PI, 0); c.fillStyle = '#ff5fa2'; c.fill(); c.stroke(); } box(c, f.x + 30, f.y, 18, 18, 14, '#c99a5a', '#8a6a4a'); break; }
        case 'drop': { const z = 280 * (1 - k), q = P(f.x, f.y, z); c.globalAlpha = 1; c.fillStyle = '#c8c8d8'; c.beginPath(); c.moveTo(q.x, q.y + 6); c.lineTo(q.x + 4, q.y - 6); c.lineTo(q.x - 4, q.y - 6); c.closePath(); c.fill(); c.strokeStyle = INK; c.lineWidth = 1.5; c.stroke(); break; }
        case 'spark': { const q = P(f.x + Math.cos(f.an) * 30 * k, f.y + Math.sin(f.an) * 30 * k, 20 + k * 30); circ(c, q.x, q.y, 3 * q.k, f.col, 1); break; }
        case 'snow': c.globalAlpha = Math.min(1, (1 - k) * 2); for (let i = 0; i < 70; i++) { const x = (i * 97 + Math.sin(f.t + i) * 20) % W, y = ((i * 53) % H + f.t * 60) % H, q = P(x, y, 40 + (i % 5) * 20); circ(c, q.x, q.y, 2.5, '#fff'); } break;
        case 'drip': for (let i = 0; i < 40; i++) { const x = (i * 131) % W, q = P(x, 0, 0); const y = q.y + ((f.t * 200 + i * 37) % STAGE_H); c.fillStyle = f.col; c.beginPath(); c.ellipse(x, y, 4, 9, 0, 0, TAU); c.fill(); } break;
        case 'jam': for (let i = 0; i < 18; i++) { const y = (i * 41 + f.t * 400) % STAGE_H; c.fillStyle = i % 2 ? 'rgba(160,107,255,.35)' : 'rgba(255,255,255,.15)'; c.fillRect(0, y, STAGE_W, 3 + (i % 3) * 2); } break;
        case 'plane': { c.globalAlpha = 1; const x = -200 + (W + 400) * k, q = P(x, H / 2, 220); c.save(); c.translate(q.x, q.y); c.scale(2.2, 2.2); c.beginPath(); c.moveTo(30, 0); c.lineTo(-5, -32); c.lineTo(-14, -32); c.lineTo(-8, -6); c.lineTo(-28, -10); c.lineTo(-28, 10); c.lineTo(-8, 6); c.lineTo(-14, 32); c.lineTo(-5, 32); c.closePath(); c.fillStyle = '#6a7a8a'; c.fill(); c.lineWidth = 2; c.strokeStyle = INK; c.stroke(); c.restore(); const s = P(x, H / 2, 0); c.save(); c.globalAlpha = 0.18; c.beginPath(); c.ellipse(s.x, s.y, 60, 20, 0, 0, TAU); c.fillStyle = INK; c.fill(); c.restore(); break; }
      }
      c.restore();
    }
  }
}

/* ---------------- a whole frame ---------------- */
function ringOnGround(c, x, y, R, fill, stroke, dash) {
  c.save(); G(c, x, y, 1); c.beginPath(); c.arc(0, 0, R, 0, TAU); if (fill) { c.fillStyle = fill; c.fill(); } c.lineWidth = 3; if (dash) c.setLineDash([10, 8]); c.strokeStyle = stroke; c.stroke(); c.restore();
}
function crosshair(c, x, y, col, t) {
  c.save(); G(c, x, y, 2); c.rotate(t * 1.5); c.strokeStyle = col; c.lineWidth = 3;
  c.beginPath(); c.arc(0, 0, 16, 0, TAU); c.stroke(); for (let i = 0; i < 4; i++) { c.rotate(Math.PI / 2); c.beginPath(); c.moveTo(10, 0); c.lineTo(24, 0); c.stroke(); }
  c.restore();
}
function aimMarker(c, tw, t, strong) {
  if (!tw.aim) return;
  const col = strong ? '#ff5f6f' : 'rgba(255,95,111,.55)';
  if (tw.def.aim === 'dir') { const a = P(tw.x, tw.y, 20), b = P(tw.aim.x, tw.aim.y, 2); c.save(); c.setLineDash([8, 8]); c.strokeStyle = col; c.lineWidth = 2.5; c.beginPath(); c.moveTo(a.x, a.y); c.lineTo(b.x, b.y); c.stroke(); c.restore(); }
  if (tw.def.aim === 'patrol') ringOnGround(c, tw.aim.x, tw.aim.y, tw.def.id === 'sky' ? (tw.st.tight ? 100 : tw.def.fly) : tw.def.fly, null, col, true);
  crosshair(c, tw.aim.x, tw.aim.y, col, t);
}
function frame(c, g, bg, fx, t, ui) {
  c.save();
  if (fx.shake) c.translate((Math.random() - 0.5) * fx.shake, (Math.random() - 0.5) * fx.shake);
  c.drawImage(bg, 0, 0, STAGE_W, STAGE_H);
  // on the ground
  for (const z of g.zones) if (z.type !== 'storm') zone(c, z, t);
  for (const p of g.piles) if (p.a.proj !== 'trap' && p.a.proj !== 'firewall') pile(c, p, t);
  if (ui.sel && g.range(ui.sel) < 2000) ringOnGround(c, ui.sel.x, ui.sel.y, g.range(ui.sel), 'rgba(255,255,255,.16)', 'rgba(255,255,255,.85)', true);
  if (ui.ghost && ui.ghost.def.range < 2000) ringOnGround(c, ui.ghost.x, ui.ghost.y, ui.ghost.def.range, ui.ghost.err ? 'rgba(255,95,111,.22)' : 'rgba(255,255,255,.18)', ui.ghost.err ? '#ff5f6f' : '#fff');
  for (const tw of g.towers) if (tw.def.aim === 'point' && tw !== ui.sel) aimMarker(c, tw, t, false);
  if (ui.sel) aimMarker(c, ui.sel, t, true);
  if (ui.aiming && ui.cursor) crosshair(c, ui.cursor.x, ui.cursor.y, '#ffd23f', t);
  if (ui.target && ui.cursor) { ringOnGround(c, ui.cursor.x, ui.cursor.y, ui.target.r, 'rgba(255,95,162,.2)', '#ff5fa2', true); crosshair(c, ui.cursor.x, ui.cursor.y, '#ff5fa2', t); }
  for (const tw of g.towers) if (tw.def.fly) { c.save(); G(c, tw.x, tw.y, 1); rr(c, -18, -18, 36, 36, 7); c.fillStyle = '#5a5a6a'; c.fill(); c.lineWidth = 3; c.strokeStyle = INK; c.stroke(); c.fillStyle = '#ffd23f'; c.font = "400 18px 'Lilita One'"; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('H', 0, 1); c.restore(); pips(c, tw.up, tw.x, tw.y); }
  // everything standing up, back to front
  const A = [];
  for (const tw of g.towers) if (!tw.def.fly) A.push([tw.y, () => drawTower(c, g, tw, t)]);
  for (const b of g.bugs) A.push([b.y + (BUGS[b.t].blimp ? 2 : 0), () => bug(c, b, t)]);
  for (const s of g.sentries) A.push([s.y, () => { extrude(c, (x, z) => { G(x, s.x, s.y, z); x.rotate(s.ang); }, 8, x => rr(x, -9, -9, 18, 18, 5), '#b85a1e'); c.save(); G(c, s.x, s.y, 8); c.rotate(s.ang); rr(c, -9, -9, 18, 18, 5); c.fillStyle = '#ff8a3d'; c.fill(); c.lineWidth = 2.5; c.strokeStyle = INK; c.stroke(); arm(c, 15, 4); c.restore(); }]);
  for (const r of g.runners) A.push([r.y, () => { c.save(); c.globalAlpha = 0.85; extrude(c, (x, z) => G(x, r.x, r.y, z), 6, x => { x.beginPath(); x.arc(0, 0, 9, 0, TAU); }, '#5a5f70'); const q = P(r.x, r.y, 6); circ(c, q.x, q.y, 9 * q.k, '#8a8fa0', 2.5); c.restore(); }]);
  for (const p of g.piles) if (p.a.proj === 'trap' || p.a.proj === 'firewall') A.push([p.y, () => pile(c, p, t)]);
  for (const s of g.summons) if (s.look !== 'dragon') A.push([s.y, () => summon(c, s, t)]);
  if (ui.ghost) A.push([ui.ghost.y, () => { c.save(); c.globalAlpha = 0.75; const gx = ui.ghost.x, gy = ui.ghost.y; bot3d(c, ui.ghost.def, [0, 0, 0], -Math.PI / 2, t, (x, z) => G(x, gx, gy, z), ui.ghost.def.fly ? 30 : 0); c.restore(); }]);
  A.sort((a, b) => a[0] - b[0]); for (const a of A) a[1]();
  // in the air
  for (const l of g.lobs) {
    if (l.delay > 0) continue;
    const k = l.t / l.dur;
    if (l.sky) { const q = P(l.x, l.y, 300 * (1 - k)); c.save(); G(c, l.x, l.y, 1); circ(c, 0, 0, 4 + k * 10, 'rgba(20,10,40,.25)'); c.restore(); c.save(); c.translate(q.x, q.y); c.scale(1.3, 1.6); PROJ.bomb(c); c.restore(); continue; }
    const x = l.x0 + (l.x - l.x0) * k, y = l.y0 + (l.y - l.y0) * k, z = 14 + Math.sin(k * Math.PI) * 110;
    c.save(); G(c, l.x, l.y, 1); c.beginPath(); c.arc(0, 0, 6 + k * 10, 0, TAU); c.fillStyle = 'rgba(255,95,111,.3)'; c.fill(); c.restore();
    c.save(); G(c, x, y, 0); circ(c, 2, 3, 5, 'rgba(20,10,40,.2)'); c.restore();
    c.save(); U(c, x, y, z); PROJ.bomb(c); c.restore();
  }
  for (const p of g.projs) proj(c, p);
  for (const tw of g.towers) if (tw.def.fly) drawTower(c, g, tw, t);
  for (const s of g.summons) if (s.look === 'dragon') summon(c, s, t);
  for (const z of g.zones) if (z.type === 'storm') zone(c, z, t);
  fx.draw(c);
  if (ui.ghost && ui.ghost.err) { const q = P(ui.ghost.x, ui.ghost.y, 56); c.font = "400 17px 'Lilita One'"; c.textAlign = 'center'; c.lineWidth = 5; c.strokeStyle = INK; c.strokeText(ui.ghost.err, q.x, q.y); c.fillStyle = '#ff5f6f'; c.fillText(ui.ghost.err, q.x, q.y); }
  c.restore();
}
function backdrop(c, w, h, map) {
  const T = THEMES[map.theme] || THEMES.pcb, g = c.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, T.sky[0]); g.addColorStop(1, T.sky[1]); c.fillStyle = g; c.fillRect(0, 0, w, h);
}
function thumb(map, w) { const bg = background(map), cv = document.createElement('canvas'); cv.width = w; cv.height = Math.round(w * STAGE_H / STAGE_W); const c = cv.getContext('2d'); backdrop(c, cv.width, cv.height, map); c.drawImage(bg, 0, 0, cv.width, cv.height); return cv; }

window.DBDraw = { background, frame, FX, icon, portrait, bug, thumb, backdrop, unproject, P, STAGE_W, STAGE_H, THEMES };
})();
