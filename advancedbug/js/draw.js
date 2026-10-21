/* advanced.bug drawing, in 2.5D: the map is a diorama seen through a tilted camera (K0 < 1 would add perspective; we keep it a rectangle).
   The flat map (ground, sunken track, sunken water) is rendered once and projected strip by strip; props, robots and bugs
   are extruded solids with shadows, sorted back to front. Game logic stays in flat field units (1100 x 700).
   P(x, y, z) turns a field point at height z into stage pixels; unproject() goes back. Published as DBDraw. */
(function () {
"use strict";
const INK = '#2a1450', TAU = Math.PI * 2, SHADOW = 'rgba(20,10,40,.28)';
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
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
  brick:  { ground: '#6a3d3a', ground2: '#5e3532', path: '#d8b483', pathEdge: '#7a5230', water: '#3ea6ff', wall: '#3a1f1f', sky: ['#7a2a3a', '#1a0814'], block: '#c0503a', mortar: '#e8d6c0' },
  dark:   { ground: '#1d2236', ground2: '#181c2e', path: '#2ff0c0', pathEdge: '#127a6a', water: '#2ee6c6', wall: '#10131f', sky: ['#14204a', '#05060f'], block: '#3a4466', mortar: '#2ff0c0' },
  chip:   { ground: '#2a4a8a', ground2: '#24427a', path: '#e8c060', pathEdge: '#8a6a1e', water: '#3ec1ff', wall: '#16284f', sky: ['#2a3a8a', '#0c1030'], block: '#5a6a9a', mortar: '#ffd23f' },
  ice:    { ground: '#e4f4ff', ground2: '#d2eafb', path: '#a8c2e0', pathEdge: '#5a7aa8', water: '#7fd6ff', wall: '#8ab0d8', sky: ['#9fd8ff', '#2a3a6a'], block: '#bfe9ff', mortar: '#ffffff' },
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
  } else if (map.theme === 'brick') {
    // a scorched factory floor: big tiles, hazard stripes, scorch marks
    for (let x = 0; x < W; x += 60) for (let y = 0; y < H; y += 60) { c.fillStyle = (x + y) / 60 % 2 ? T.ground : T.ground2; c.fillRect(x, y, 60, 60); }
    c.strokeStyle = 'rgba(0,0,0,.18)'; c.lineWidth = 2; for (let x = 0; x <= W; x += 60) { c.beginPath(); c.moveTo(x, 0); c.lineTo(x, H); c.stroke(); } for (let y = 0; y <= H; y += 60) { c.beginPath(); c.moveTo(0, y); c.lineTo(W, y); c.stroke(); }
    for (let i = 0; i < 14; i++) { const g = c.createRadialGradient(0, 0, 0, 0, 0, 40); g.addColorStop(0, 'rgba(20,8,8,.35)'); g.addColorStop(1, 'rgba(20,8,8,0)'); c.save(); c.translate(R() * W, R() * H); c.fillStyle = g; c.fillRect(-40, -40, 80, 80); c.restore(); }
    for (let i = 0; i < 6; i++) { const x = R() * (W - 120), y = R() * (H - 20); c.save(); c.beginPath(); c.rect(x, y, 120, 14); c.clip(); for (let k = -2; k < 10; k++) { c.fillStyle = k % 2 ? '#ffd23f' : '#2a1450'; c.beginPath(); c.moveTo(x + k * 16, y + 14); c.lineTo(x + k * 16 + 14, y); c.lineTo(x + k * 16 + 22, y); c.lineTo(x + k * 16 + 8, y + 14); c.fill(); } c.restore(); }
  } else if (map.theme === 'dark') {
    // a dark data centre floor with glowing seams
    c.strokeStyle = 'rgba(47,240,192,.16)'; c.lineWidth = 2; for (let x = 0; x < W; x += 44) { c.beginPath(); c.moveTo(x, 0); c.lineTo(x, H); c.stroke(); } for (let y = 0; y < H; y += 44) { c.beginPath(); c.moveTo(0, y); c.lineTo(W, y); c.stroke(); }
    for (let i = 0; i < 40; i++) { c.fillStyle = `rgba(47,240,192,${0.05 + R() * 0.12})`; c.fillRect(Math.floor(R() * 25) * 44 + 2, Math.floor(R() * 16) * 44 + 2, 40, 40); }
    c.strokeStyle = 'rgba(160,107,255,.35)'; c.lineWidth = 3; c.lineCap = 'round';
    for (let i = 0; i < 18; i++) { let x = R() * W, y = R() * H; c.beginPath(); c.moveTo(x, y); for (let k = 0; k < 3; k++) { if (R() < 0.5) x += (R() - 0.5) * 200; else y += (R() - 0.5) * 200; c.lineTo(x, y); } c.stroke(); }
  } else if (map.theme === 'chip') {
    // a blue board covered in gold traces and solder pads
    c.fillStyle = T.ground2; for (let x = 0; x < W; x += 40) for (let y = 0; y < H; y += 40) if ((x + y) / 40 % 2 === 0) c.fillRect(x, y, 40, 40);
    c.strokeStyle = 'rgba(255,214,120,.5)'; c.lineWidth = 2.5; c.lineCap = 'round';
    for (let i = 0; i < 40; i++) { let x = Math.round(R() * W / 20) * 20, y = Math.round(R() * H / 20) * 20; c.beginPath(); c.moveTo(x, y); for (let k = 0; k < 5; k++) { if (R() < 0.5) x += Math.round((R() - 0.5) * 8) * 20; else y += Math.round((R() - 0.5) * 8) * 20; c.lineTo(x, y); } c.stroke(); circ(c, x, y, 4.5, 'rgba(255,214,120,.8)'); }
    for (let i = 0; i < 60; i++) circ(c, R() * W, R() * H, 2.5, 'rgba(255,255,255,.25)');
  } else if (map.theme === 'ice') {
    // snow with blue drifts and frost cracks
    for (let i = 0; i < 260; i++) { c.fillStyle = R() < 0.5 ? T.ground2 : '#f4fbff'; c.beginPath(); c.ellipse(R() * W, R() * H, 8 + R() * 22, 4 + R() * 9, 0, 0, TAU); c.fill(); }
    c.strokeStyle = 'rgba(90,122,168,.35)'; c.lineWidth = 1.5;
    for (let i = 0; i < 26; i++) { let x = R() * W, y = R() * H; c.beginPath(); c.moveTo(x, y); for (let k = 0; k < 4; k++) { x += (R() - 0.5) * 40; y += (R() - 0.5) * 40; c.lineTo(x, y); } c.stroke(); }
    for (let i = 0; i < 50; i++) circ(c, R() * W, R() * H, 1.6, '#fff');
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
  // the tracks are trenches
  const line = x => { x.beginPath(); for (const p of map.paths) p.forEach(([px, py], i) => i ? x.lineTo(px, py) : x.moveTo(px, py)); };
  c.lineJoin = 'round'; c.lineCap = 'round';
  line(c); c.lineWidth = PATH_W + 14; c.strokeStyle = INK; c.stroke();
  line(c); c.lineWidth = PATH_W + 6; c.strokeStyle = T.pathEdge; c.stroke();
  line(c); c.lineWidth = PATH_W - 6; c.strokeStyle = shade(T.path, -0.45); c.stroke();
  sunken(c, x => {
    x.lineJoin = x.lineCap = 'round'; line(x); x.lineWidth = PATH_W - 6; x.strokeStyle = T.path; x.stroke();
    x.setLineDash([14, 16]); line(x); x.lineWidth = 3; x.strokeStyle = 'rgba(255,255,255,.5)'; x.stroke();
  }, x => { x.lineJoin = x.lineCap = 'round'; line(x); x.lineWidth = PATH_W - 6; x.stroke(); }, 9);
  // tunnel mouths: the track darkens where it dives underground
  for (const tn of map.tunnels || []) {
    const pts = map.paths[tn.p || 0];
    for (const [i, j] of [[tn.from, tn.from - 1], [tn.to, tn.to + 1]]) {
      if (!pts[j]) continue; const [ax, ay] = pts[i], [bx, by] = pts[j], d = Math.hypot(bx - ax, by - ay) || 1, ux = (bx - ax) / d, uy = (by - ay) / d;
      const g = c.createLinearGradient(ax, ay, ax + ux * 50, ay + uy * 50); g.addColorStop(0, 'rgba(10,6,20,.75)'); g.addColorStop(1, 'rgba(10,6,20,0)');
      c.strokeStyle = g; c.lineWidth = PATH_W - 6; c.lineCap = 'butt'; c.beginPath(); c.moveTo(ax, ay); c.lineTo(ax + ux * 50, ay + uy * 50); c.stroke();
    }
  }
  return cv;
}
// scenery with height. It blocks building, so core.js reads map.props too.
function props(map) {
  if (map.props) return map.props;
  const R = rnd(map.id.length * 4241 + 7), out = [], tracks = map.paths.map(p => ({ ctrl: p }));
  const kinds = { pcb: [['chip', 32, 3], ['cap', 14, 2]], server: [['rack', 32, 3], ['spool', 16, 1]], lake: [['tree', 22, 3], ['rock', 15, 1]],
    brick: [['barrel', 14, 3], ['crate', 18, 2]], dark: [['rack', 32, 2], ['spool', 16, 1], ['cap', 14, 1]], chip: [['chip', 32, 3], ['cap', 14, 2], ['spool', 16, 1]], ice: [['crystal', 16, 3], ['rock', 15, 1]] }[map.theme] || [];
  const want = { pcb: 11, server: 10, lake: 16, brick: 9, dark: 9, chip: 10, ice: 12 }[map.theme] || 0;
  let total = 0; for (const k of kinds) total += k[2];
  for (let i = 0; i < 600 && out.length < want; i++) {
    let x = R() * total, kind = kinds[0]; for (const k of kinds) { x -= k[2]; if (x <= 0) { kind = k; break; } }
    const r = kind[1], px = 30 + R() * (W - 60), py = 30 + R() * (H - 60);
    if (tracks.some(path => window.DB.distToPath(path, px, py) < PATH_W / 2 + r + 18)) continue;
    if ((map.walls || []).some(w => window.DB.segDist(px, py, w) < r + 22)) continue;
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
    case 'rock': ball(c, o.x, o.y, 8, 14 + o.v * 4, o.ice ? '#c8e4f8' : '#9a9ab0'); break;
    case 'barrel': cyl(c, o.x, o.y, 13, 30, o.v < 0.5 ? '#ff8a3d' : '#e04848', '#ffb36b'); { const m = P(o.x, o.y, 15); c.fillStyle = '#ffd23f'; c.fillRect(m.x - 13 * m.k, m.y - 3, 26 * m.k, 6); c.fillStyle = INK; c.font = "400 11px 'Lilita One'"; c.textAlign = 'center'; c.fillText('☢', m.x, m.y + 4); } break;
    case 'crate': box(c, o.x, o.y, 34, 30, 26, '#c99a5a', '#8a6a4a', '#a57a40'); { const f0 = P(o.x - 17, o.y + 15, 0), f1 = P(o.x + 17, o.y + 15, 26); c.strokeStyle = INK; c.lineWidth = 2.5; c.beginPath(); c.moveTo(f0.x, f0.y); c.lineTo(f1.x, f1.y); c.moveTo(f0.x, f1.y); c.lineTo(f1.x, f0.y); c.stroke(); } break;
    case 'crystal': {
      ball(c, o.x, o.y, 4, 12, '#e8f8ff');
      for (let i = 0; i < 3; i++) { const q = P(o.x + (i - 1) * 8, o.y + (i % 2) * 4, 0), h = 28 + (i === 1 ? 14 : 0) + o.v * 8; c.beginPath(); c.moveTo(q.x - 6, q.y); c.lineTo(q.x - 3, q.y - h); c.lineTo(q.x, q.y - h - 8); c.lineTo(q.x + 3, q.y - h); c.lineTo(q.x + 6, q.y); c.closePath(); c.fillStyle = i === 1 ? '#bfe9ff' : '#8fd6ff'; c.fill(); c.lineWidth = 2.5; c.strokeStyle = INK; c.stroke(); c.fillStyle = 'rgba(255,255,255,.7)'; c.fillRect(q.x - 2, q.y - h + 4, 2, h * 0.6); }
      break;
    }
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
  // scenery, back to front, and an exit sign for every track
  const list = props(map).slice();
  if (map.theme === 'ice') for (const o of list) o.ice = true;
  for (const p of map.paths) {
    const [ex, ey] = p[p.length - 1], [px, py] = p[p.length - 2], ea = Math.atan2(ey - py, ex - px);
    list.push({ kind: 'exit', x: Math.max(30, Math.min(W - 30, ex - Math.cos(ea) * 40)) + Math.sin(ea) * 40, y: Math.max(30, Math.min(H - 30, ey - Math.sin(ea) * 40)) - Math.cos(ea) * 40 });
  }
  list.sort((u, v) => u.y - v.y);
  for (const o of list) {
    if (o.kind !== 'exit') { drawProp(c, o); continue; }
    cyl(c, o.x, o.y, 3, 30, '#c8c8d8', '#c8c8d8');
    c.save(); U(c, o.x, o.y, 36); rr(c, -26, -14, 52, 26, 6); c.fillStyle = '#ff5f6f'; c.fill(); c.lineWidth = 4; c.strokeStyle = INK; c.stroke();
    c.fillStyle = '#fff'; c.font = "400 17px 'Lilita One', sans-serif"; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('EXIT', 0, 0); c.restore();
  }
  return cv;
}

/* ---------------- walls and tunnels: standing scenery that has to be depth sorted with the bugs and bots ---------------- */
const WALL_H = 36;
// a wall is cut into short blocks so each block sorts properly against whatever stands next to it
function wallChunks(map) {
  if (map._chunks) return map._chunks;
  const out = [];
  for (const w of map.walls || []) {
    const [x0, y0, x1, y1] = w, L = Math.hypot(x1 - x0, y1 - y0), n = Math.max(1, Math.ceil(L / 36));
    for (let i = 0; i < n; i++) { const a = i / n, b = (i + 1) / n; out.push({ x0: x0 + (x1 - x0) * a, y0: y0 + (y1 - y0) * a, x1: x0 + (x1 - x0) * b, y1: y0 + (y1 - y0) * b, end: i === 0 || i === n - 1, i }); }
  }
  return (map._chunks = out);
}
function wallChunk(c, ch, T) {
  const ww = (window.DB.WALL_W || 18), cx = (ch.x0 + ch.x1) / 2, cy = (ch.y0 + ch.y1) / 2, vert = Math.abs(ch.x1 - ch.x0) < Math.abs(ch.y1 - ch.y0);
  const w = vert ? ww : Math.abs(ch.x1 - ch.x0) + 0.6, d = vert ? Math.abs(ch.y1 - ch.y0) + 0.6 : ww, h = WALL_H + (ch.i % 3 === 1 ? 4 : 0);
  const col = T.block || '#8a8fa0';
  box(c, cx, cy, w, d, h, shade(col, 0.25), shade(col, -0.3), col);
  // mortar lines and a cap, so it reads as a built wall
  c.strokeStyle = T.mortar || 'rgba(255,255,255,.5)'; c.globalAlpha = 0.55; c.lineWidth = 1.5;
  for (const z of [h * 0.33, h * 0.66]) { const a = P(cx - w / 2 + 2, cy + d / 2, z), b = P(cx + w / 2 - 2, cy + d / 2, z); c.beginPath(); c.moveTo(a.x, a.y); c.lineTo(b.x, b.y); c.stroke(); }
  if (vert) for (const z of [h * 0.33, h * 0.66]) { const sx = cx + (cx < W / 2 ? w / 2 : -w / 2), a = P(sx, cy - d / 2 + 2, z), b = P(sx, cy + d / 2 - 2, z); c.beginPath(); c.moveTo(a.x, a.y); c.lineTo(b.x, b.y); c.stroke(); }
  c.globalAlpha = 1;
  if (T.block === '#bfe9ff') { const q = P(cx - w / 4, cy, h); c.fillStyle = 'rgba(255,255,255,.75)'; c.fillRect(q.x - 2, q.y - 1, 4 + w * 0.3, 2.5); }
  if (T.mortar === '#2ff0c0' && ch.i % 2 === 0) { const q = P(cx, cy + d / 2, h * 0.5); c.save(); c.shadowColor = '#2ff0c0'; c.shadowBlur = 8; circ(c, q.x, q.y, 2.5, '#2ff0c0'); c.restore(); }
}
// a tunnel roof over a straight stretch of track
function tunnelBoxes(map) {
  if (map._tunnels) return map._tunnels;
  const out = [];
  for (const tn of map.tunnels || []) {
    const pts = map.paths[tn.p || 0], [ax, ay] = pts[tn.from], [bx, by] = pts[tn.to], pad = PATH_W / 2 + 10;
    out.push({ x0: Math.min(ax, bx) - (ax === bx ? pad : 0), x1: Math.max(ax, bx) + (ax === bx ? pad : 0), y0: Math.min(ay, by) - (ay === by ? pad : 0), y1: Math.max(ay, by) + (ay === by ? pad : 0), vert: ax === bx });
  }
  return (map._tunnels = out);
}
function tunnelRoof(c, tb, T) {
  const cx = (tb.x0 + tb.x1) / 2, cy = (tb.y0 + tb.y1) / 2, w = tb.x1 - tb.x0, d = tb.y1 - tb.y0, h = 24;
  box(c, cx, cy, w, d, h, shade(T.wall, 0.35), shade(T.wall, 0.05), shade(T.wall, 0.15));
  // the mouth on the camera side, and hazard stripes along the top
  const fy = tb.y1, a = P(cx - (tb.vert ? w / 2 - 6 : 0), fy, 0);
  if (tb.vert) { c.fillStyle = '#0a0614'; c.beginPath(); const l = P(cx - w / 2 + 8, fy, 0), r2 = P(cx + w / 2 - 8, fy, 0), top = P(cx, fy, h - 6); c.moveTo(l.x, l.y); c.quadraticCurveTo(l.x, top.y, (l.x + r2.x) / 2, top.y); c.quadraticCurveTo(r2.x, top.y, r2.x, r2.y); c.closePath(); c.fill(); }
  c.save(); poly(c, [P(tb.x0, tb.y0, h), P(tb.x1, tb.y0, h), P(tb.x1, tb.y1, h), P(tb.x0, tb.y1, h)]); c.clip();
  c.fillStyle = 'rgba(255,210,63,.55)'; for (let k = -20; k < 40; k++) { const q = P(tb.x0 + k * 16, tb.y0, h), q2 = P(tb.x0 + k * 16 + 8, tb.y1, h); c.beginPath(); c.moveTo(q.x, q.y); c.lineTo(q.x + 7, q.y); c.lineTo(q2.x + 7, q2.y); c.lineTo(q2.x, q2.y); c.fill(); }
  c.restore(); void a;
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
// bugs can be drawn bigger: scale the whole bug about the spot it stands on
function bug(c, b, t) {
  if (b.hid) return;                                   // underground
  const bs = BUGS[b.t].blimp ? 1 + (PREFS.bug - 1) * 0.4 : PREFS.bug;
  if (bs === 1) return bugBody(c, b, t);
  const g0 = P(b.x, b.y, 0); c.save(); c.translate(g0.x, g0.y); c.scale(bs, bs); c.translate(-g0.x, -g0.y); bugBody(c, b, t); c.restore();
}
function bugBody(c, b, t) {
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
  c.save(); place(c, th); if (big) blimpTop(c, b, def, t); else bugTop(c, b, def, s, t, fill);
  // golden bugs shine; a fresh hit flashes white
  if (b.golden) { c.globalAlpha = 0.55; c.beginPath(); if (big) c.ellipse(0, 0, s * 1.35, s * 0.78, 0, 0, TAU); else c.ellipse(0, 0, s * 1.1, s * 0.85, 0, 0, TAU); c.fillStyle = '#ffd23f'; c.fill(); c.globalAlpha = 1; const sh = (t * 1.5 + b.id * 0.3) % 1.6; if (sh < 1) { c.fillStyle = 'rgba(255,255,255,.85)'; c.fillRect(-s + sh * s * 2, -s * 0.8, 2.5, s * 1.6); } }
  if (b.hitT > 0) { c.globalAlpha = b.hitT / 0.12 * 0.6; c.beginPath(); if (big) c.ellipse(0, 0, s * 1.35, s * 0.78, 0, 0, TAU); else c.ellipse(0, 0, s * 1.1, s * 0.85, 0, 0, TAU); c.fillStyle = '#fff'; c.fill(); c.globalAlpha = 1; }
  c.restore();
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
  if (b.virus) {
    // a virus: little green pixels crawling over it
    for (let i = 0; i < 4; i++) { const a = t * 2 + i * 1.6 + b.id, q = P(b.x + Math.cos(a) * R * 0.9, b.y + Math.sin(a) * R * 0.7, topZ + 3 + Math.sin(t * 6 + i) * 3); c.fillStyle = i % 2 ? '#2ff0c0' : '#0a2028'; c.fillRect(q.x - 2.5, q.y - 2.5, 5, 5); }
    if (b.virus.jump) { const q = P(b.x, b.y, topZ + R + 8); c.font = "400 12px 'Lilita One'"; c.textAlign = 'center'; c.lineWidth = 3; c.strokeStyle = INK; c.strokeText('☣', q.x, q.y); c.fillStyle = '#2ff0c0'; c.fillText('☣', q.x, q.y); }
  }
  if (b.rev > 0) { const q = P(b.x, b.y, topZ + R + 10); c.font = "400 13px 'Lilita One'"; c.textAlign = 'center'; c.lineWidth = 3; c.strokeStyle = INK; c.strokeText('◀◀', q.x, q.y); c.fillStyle = '#2ff0c0'; c.fillText('◀◀', q.x, q.y); }
  if (b.unstable) { c.save(); G(c, b.x, b.y, 2); c.globalAlpha = 0.4 + 0.4 * Math.sin(t * 14); c.beginPath(); c.arc(0, 0, R * 1.6, 0, TAU); c.lineWidth = 4; c.strokeStyle = '#ff3d3d'; c.stroke(); c.restore(); }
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
/* ---------------- the robot crew: most bots are little standing robots now ----------------
   A shared rig: feet, legs, a torso, a head with a blinking visor, a back arm, and a front arm that aims at the target and
   kicks back when it fires. Each bot adds its own kit: a weapon in the hand, a backpack, a hat, things on the chest.
   Upgrades grow the kit: [a, b, cc] are the three path tiers. Drawn upright (U frame), facing +x; mirrored to face left. */
const ink = (c, w) => { c.lineWidth = w || 2.5; c.strokeStyle = INK; c.lineJoin = 'round'; c.stroke(); };
const fl = (c, col, w) => { c.fillStyle = col; c.fill(); ink(c, w); };
function blade(c, x, y, R, col, spin) { c.save(); c.translate(x, y); c.rotate(spin); c.beginPath(); for (let i = 0; i < 16; i++) { const an = i * TAU / 16, rr2 = i % 2 ? R : R * 0.76; c.lineTo(Math.cos(an) * rr2, Math.sin(an) * rr2); } c.closePath(); fl(c, col, 2); circ(c, 0, 0, R * 0.26, INK); c.restore(); }
function flask(c, col, s, t) {
  s = s || 1; c.save(); c.scale(s, s);
  c.beginPath(); c.moveTo(-2.5, -9); c.lineTo(-2.5, -4); c.lineTo(-7, 4); c.quadraticCurveTo(-7.5, 7, -4, 7); c.lineTo(4, 7); c.quadraticCurveTo(7.5, 7, 7, 4); c.lineTo(2.5, -4); c.lineTo(2.5, -9); c.closePath(); fl(c, 'rgba(232,248,255,.85)', 2);
  c.beginPath(); c.moveTo(-5.2, 1); c.lineTo(5.2, 1); c.lineTo(7, 4); c.quadraticCurveTo(7.5, 7, 4, 7); c.lineTo(-4, 7); c.quadraticCurveTo(-7.5, 7, -7, 4); c.closePath(); c.fillStyle = col; c.fill();
  rr(c, -3.5, -11, 7, 3, 1.5); fl(c, '#a57a40', 1.5);
  if (t != null) for (let i = 0; i < 2; i++) { const k = (t * 1.5 + i * 0.5) % 1; c.globalAlpha = 1 - k; circ(c, (i ? 1.5 : -1), -12 - k * 10, 1.8, col); c.globalAlpha = 1; }
  c.restore();
}
const HUMANS = {
  rivet: { col: '#3ec1ff',
    weapon(c, [a, b, cc], t, o) {
      const len = 16 + (a >= 3 ? 8 : 0) + cc * 1.5, gold = a >= 5, n = b >= 2 ? 2 : 1;
      rr(c, -3, -5, 13, 10, 3); fl(c, '#5a6a8a');
      for (let i = 0; i < n; i++) { const y = n > 1 ? (i ? 2.5 : -4.5) : -2; rr(c, 8, y, len, n > 1 ? 4 : 5, 2); fl(c, gold ? '#ffd23f' : a >= 4 ? '#5a6a8a' : '#c8c8d8', 2); }
      if (a >= 3) for (let k = 0; k < 3 + (a >= 5 ? 2 : 0); k++) { c.fillStyle = '#7ff6ff'; c.fillRect(12 + k * 4.5, -6, 2, 12); }
      if (cc >= 2) { rr(c, 2, -10, 10, 4, 2); fl(c, '#2a2a3a', 1.5); circ(c, 12, -8, 1.8, '#7ff6ff'); }
      if (o.rec > 0.5) muzzle(c, 8 + len, -2 + (n > 1 ? 0 : 0.5), '#ffd23f');
    },
    back(c, [a, b, cc]) { if (b >= 3) { rr(c, -6, -2, 9, 12, 2); fl(c, '#6a7a4a'); c.fillStyle = '#ffd23f'; c.fillRect(-4, 1, 5, 2); c.fillRect(-4, 5, 5, 2); } },
    hat(c, [a, b, cc], t) { if (cc >= 4) { c.beginPath(); c.moveTo(-2, -14); c.lineTo(-6, -22); ink(c, 2); circ(c, -6, -23, 2.4, Math.sin(t * 5) > 0 ? '#ff5f6f' : '#7a2a3a', 1.5); } if (b >= 4) { rr(c, -9, -16, 18, 4, 2); fl(c, '#ff5f6f', 1.5); } } },
  saw: { col: '#ff8a3d',
    weapon(c, [a, b, cc], t) { const R = 7 + a * 1.1 + (cc >= 5 ? 3 : 0), col = cc >= 3 ? '#c9a8ff' : a >= 2 ? '#e8f4ff' : '#c8c8d8'; rr(c, -2, -3, 8, 6, 2); fl(c, '#8a8fa0', 2); blade(c, 10, 0, R, col, t * 14); },
    back(c, [a, b, cc], t) { const n = 1 + Math.min(3, b); for (let i = 0; i < n; i++) blade(c, -2, -4 + i * 5, 5.5, '#c8c8d8', i); },
    aura(c, [a, b, cc], t) { if (a >= 3) for (let i = 0; i < (a >= 4 ? 4 : 2); i++) { const an = t * 3 + i * TAU / (a >= 4 ? 4 : 2); blade(c, Math.cos(an) * 20, -22 + Math.sin(an) * 7, 5, '#e8f4ff', t * 20); } } },
  fuse: { col: '#6a6a80',
    weapon(c, [a, b, cc], t, o) {
      if (b >= 2) { rr(c, -4, -5, 24, 10, 4); fl(c, b >= 3 ? '#7a7a8e' : '#5a5a6e'); circ(c, 20, 0, 4.5, INK); rr(c, 4, -8, 6, 3, 1); fl(c, '#ff5f6f', 1.5); return; }
      const R = 6 + a * 0.8; circ(c, 6, -2, R, '#2a2a3a', 2.5); circ(c, 4, -4, 1.6, '#fff');
      c.beginPath(); c.moveTo(6, -2 - R); c.quadraticCurveTo(9, -R - 6, 12, -R - 5); ink(c, 2); if (Math.sin(t * 30) > -0.3) circ(c, 12, -R - 5, 2.5, '#ffd23f');
    },
    chest(c, [a, b, cc]) { if (cc >= 1) { c.save(); c.rotate(-0.5); c.fillStyle = '#7a5235'; c.fillRect(-11, -26, 24, 4); c.restore(); for (let k = 0; k < Math.min(4, cc + 1); k++) circ(c, -7 + k * 4.5, -23 + k * 2.4, 2.4, '#2a2a3a', 1.2); } },
    back(c, [a, b, cc], t) { if (b >= 4) { rr(c, -7, -4, 12, 12, 3); fl(c, '#8a8fa0'); circ(c, -1, -6, 4, b >= 5 || Math.sin(t * 6) > 0 ? '#ff3d3d' : '#8a2a2a', 1.5); } },
    hat(c, [a, b, cc]) { if (a >= 3) { c.beginPath(); c.arc(0, -11, 10, Math.PI, 0); fl(c, '#6a7a4a', 2); rr(c, -11, -12, 22, 3, 1.5); fl(c, '#4a5a3a', 1.5); } } },
  cryo: { col: '#9fdcff', head: '#e8f8ff',
    weapon(c, [a, b, cc], t) {
      rr(c, -2, -2, 16 + (cc >= 3 ? 6 : 0), 4, 2); fl(c, '#8a8fa0', 2);
      const R = 4 + a * 0.6; c.save(); c.translate(17 + (cc >= 3 ? 6 : 0), 0); c.rotate(t); c.beginPath(); for (let i = 0; i < 6; i++) { const an = i * TAU / 6; c.lineTo(Math.cos(an) * R * 1.4, Math.sin(an) * R * 1.4); } c.closePath(); fl(c, '#e8f8ff', 2); c.restore();
      c.save(); c.globalAlpha = 0.4 + 0.3 * Math.sin(t * 4); circ(c, 17 + (cc >= 3 ? 6 : 0), 0, R * 2.4, '#bfe9ff'); c.restore();
    },
    back(c, [a, b, cc]) { rr(c, -6, -4, 9, 15, 4); fl(c, '#3ec1ff'); c.fillStyle = 'rgba(255,255,255,.6)'; c.fillRect(-4, -1, 2, 9); },
    hat(c, [a, b, cc], t) { if (a >= 3) for (let i = 0; i < 3; i++) { c.beginPath(); c.moveTo(-6 + i * 5, -13); c.lineTo(-4 + i * 5, -21 - (i === 1 ? 4 : 0) - a); c.lineTo(-2 + i * 5, -13); c.closePath(); fl(c, '#e8f8ff', 1.5); } },
    aura(c, [a, b, cc], t) { if (b >= 3) { c.save(); c.globalAlpha = 0.25; circ(c, 0, -20, 26 + b * 2, '#e8f8ff'); c.restore(); for (let k = 0; k < 5; k++) circ(c, Math.sin(t * 2 + k * 2) * 20, -20 + ((t * 14 + k * 9) % 36) - 18, 1.6, '#fff'); } } },
  goo: { col: '#2ee6a6',
    weapon(c, [a, b, cc], t) { const gc = cc >= 3 ? '#ffb13d' : a >= 3 ? '#c8ff3d' : '#2ee6a6'; rr(c, -3, -4, 12, 8, 3); fl(c, '#8a8fa0'); rr(c, 8, -2.5, 10 + b * 1.2, 5, 2); fl(c, '#5a5a6a', 2); circ(c, 19 + b * 1.2, 0, 3, gc, 1.5); if (Math.sin(t * 6) > 0.7) circ(c, 19 + b * 1.2, 5, 2, gc); },
    back(c, [a, b, cc], t) { const gc = cc >= 3 ? '#ffb13d' : a >= 3 ? '#c8ff3d' : '#2ee6a6', n = b >= 3 ? 2 : 1; for (let i = 0; i < n; i++) { rr(c, -8 + i * 5, -6, 8, 16 + a, 4); fl(c, gc); c.fillStyle = 'rgba(255,255,255,.55)'; c.fillRect(-6 + i * 5, -3, 2, 8); const k = (t + i * 0.4) % 1; circ(c, -4 + i * 5, -8 - k * 8, 1.6, gc); } } },
  magnet: { col: '#e04848',
    weapon(c, [a, b, cc], t, o) {
      // a big horseshoe magnet, field lines crackling when it pulses
      c.save(); c.translate(8, 0); c.rotate(Math.PI / 2);
      const R = 7 + a * 0.6; c.beginPath(); c.arc(0, 0, R, Math.PI, 0, true); c.lineTo(R, -9); c.lineTo(R - 5, -9); c.arc(0, 0, R - 5, 0, Math.PI); c.lineTo(-R + 5, -9); c.lineTo(-R, -9); c.closePath(); fl(c, a >= 5 ? '#ffd23f' : '#e04848', 2);
      rr(c, -R, -13, 5, 4, 1); fl(c, '#e8e8f2', 1.5); rr(c, R - 5, -13, 5, 4, 1); fl(c, '#e8e8f2', 1.5);
      c.restore();
      if (o.rec > 0.2 || o.fr) { c.strokeStyle = '#7ff6ff'; c.lineWidth = 1.5; c.globalAlpha = 0.8; for (let i = 0; i < 3; i++) { c.beginPath(); c.arc(20, 0, 5 + i * 5 + (t * 20 % 5), -0.9, 0.9); c.stroke(); } c.globalAlpha = 1; }
    },
    back(c, [a, b, cc], t) { rr(c, -6, -4, 9, 14, 3); fl(c, '#5a5a6e'); for (let k = 0; k < 3; k++) { c.beginPath(); c.ellipse(-1.5, -1 + k * 4, 5.5, 1.6, 0, 0, TAU); fl(c, '#c87a3a', 1.2); } if (b >= 1) { for (let k = 0; k < Math.min(4, b + 1); k++) { rr(c, -9 + k * 2, -8 - k * 1.5, 5, 4, 1); fl(c, ['#8a8fa0', '#6a6a7a', '#c8c8d8'][k % 3], 1.2); } } },
    hat(c, [a, b, cc]) { if (cc >= 2) { c.beginPath(); c.arc(0, -13, 4, Math.PI, 0); fl(c, '#c8c8d8', 1.5); c.beginPath(); c.moveTo(0, -17); c.lineTo(0, -22); ink(c, 2); circ(c, 0, -23, 2.2, '#7ff6ff', 1.2); } } },
  rail: { col: '#6a7a4a', legs: '#4a5a3a',
    weapon(c, [a, b, cc], t, o) {
      const len = 26 + a * 2; rr(c, -6, -4, 12, 8, 3); fl(c, '#4a4a3a'); rr(c, 4, -2, len, 4, 1.5); fl(c, a >= 5 ? '#ffd23f' : '#3a3a2a', 2);
      rr(c, 2, -9, 12, 4, 2); fl(c, '#2a2a3a', 1.5); circ(c, 14, -7, 2, b >= 1 ? '#ff5f6f' : '#7ff6ff');
      if (a >= 4) for (let k = 0; k < 4; k++) { c.fillStyle = '#7ff6ff'; c.fillRect(14 + k * 4, -4, 2, 8); }
      if (o.rec > 0.5) muzzle(c, 4 + len, 0, '#fff8a0');
    },
    hat(c, [a, b, cc]) { c.beginPath(); c.ellipse(-1, -13, 10, 4, -0.15, Math.PI, 0); fl(c, '#3a4a2a', 2); if (b >= 4) { c.beginPath(); c.moveTo(-6, -14); c.lineTo(-10, -26); ink(c, 1.5); circ(c, -10, -27, 1.8, '#ffd23f'); } },
    back(c, [a, b, cc]) { if (b >= 2) { rr(c, -6, -2, 8, 12, 2); fl(c, '#4a5a3a'); } } },
  arc: { col: '#a06bff',
    weapon(c, [a, b, cc], t, o) {
      // a tesla staff: a rod with a crackling orb on top, held upright
      c.save(); c.rotate(-o.armAng - 1.2); rr(c, -2, -26 - cc, 4, 30 + cc, 2); fl(c, '#8a8fa0', 2);
      for (let k = 0; k < 3; k++) { c.beginPath(); c.ellipse(0, -8 - k * 5, 5 - k * 0.6, 1.8, 0, 0, TAU); fl(c, '#c87a3a', 1.2); }
      orb(c, 0, -30 - cc, 5 + a * 0.8, a >= 4 ? '#e8e0ff' : '#a06bff', true);
      if (o.fr || o.rec > 0.3 || Math.sin(t * 7) > 0.6) { c.strokeStyle = '#ffd23f'; c.lineWidth = 2; c.beginPath(); c.moveTo(0, -30 - cc); for (let i = 1; i < 5; i++) c.lineTo(Math.sin(t * 50 + i) * 8, -30 - cc - i * 4); c.stroke(); }
      c.restore();
    },
    back(c, [a, b, cc], t) { rr(c, -6, -6, 9, 15, 3); fl(c, '#5a4a8a'); if (b >= 2) { c.save(); c.globalAlpha = 0.5 + 0.3 * Math.sin(t * 12); c.beginPath(); c.arc(-1.5, 0, 8, 0, TAU); c.setLineDash([2, 3]); c.lineWidth = 2; c.strokeStyle = '#ffd23f'; c.stroke(); c.restore(); } },
    hat(c, [a, b, cc], t) { c.beginPath(); c.moveTo(-2, -14); c.lineTo(-1, -20); c.lineTo(-4, -20); c.lineTo(-2, -26); ink(c, 2); } },
  pyro: { col: '#ff5f3d', head: '#ffd8b0',
    weapon(c, [a, b, cc], t, o) {
      rr(c, -3, -4, 12, 8, 3); fl(c, '#5a5a6a'); rr(c, 8, -2.5, 12 + b, 5, 2); fl(c, '#3a3a4a', 2);
      if (b >= 2) { rr(c, 8, 2.5, 10 + b, 3.5, 1.5); fl(c, '#3a3a4a', 1.5); }
      c.save(); c.globalAlpha = 0.6 + 0.4 * Math.sin(t * 20); circ(c, 21 + b, 0, 2.6, cc >= 3 ? '#7ff6ff' : '#ffd23f'); c.restore();
      if (o.rec > 0) for (let i = 0; i < 4; i++) { const k = (t * 6 + i / 4) % 1; c.globalAlpha = 1 - k; circ(c, 22 + b + k * 22, (Math.sin(i * 3 + t * 9)) * k * 6, 3 + k * 6, k < 0.4 ? '#ffd23f' : '#ff8a3d'); c.globalAlpha = 1; }
    },
    back(c, [a, b, cc]) { for (let i = 0; i < 2; i++) { rr(c, -9 + i * 5, -6, 6, 15 + a, 3); fl(c, a >= 3 ? '#ff3d3d' : '#ff8a3d', 2); rr(c, -8.5 + i * 5, -8, 5, 3, 1); fl(c, '#ffd23f', 1.2); } },
    hat(c, [a, b, cc]) { rr(c, -9, -12, 18, 4, 2); fl(c, '#3a3a4a', 1.5); circ(c, 3, -10, 2.6, '#ffd23f', 1.2); circ(c, -3, -10, 2.6, '#ffd23f', 1.2); },
    aura(c, [a, b, cc], t) { if (b >= 4) for (const s of [-1, 1]) { c.save(); c.translate(-4, -26); c.scale(s, 1); c.beginPath(); c.moveTo(0, 0); c.quadraticCurveTo(16, -16 - Math.sin(t * 8) * 4, 24, -4); c.quadraticCurveTo(12, -4, 0, 4); c.closePath(); c.globalAlpha = 0.85; fl(c, '#ff8a3d', 1.5); c.restore(); } } },
  prism: { col: '#ff7ac0',
    weapon(c, [a, b, cc], t) {
      c.save(); c.rotate(-0.9); rr(c, -1.5, -24, 3, 28, 1.5); fl(c, '#8a8fa0', 1.5);
      const s = 6 + a * 1.2; c.translate(0, -28 - s * 0.5 + Math.sin(t * 2) * 1.5);
      c.beginPath(); c.moveTo(0, -s); c.lineTo(s * 0.6, 0); c.lineTo(0, s * 0.8); c.lineTo(-s * 0.6, 0); c.closePath();
      const g = c.createLinearGradient(-s, -s, s, s); ['#ff5fa2', '#ffd23f', '#2ee6a6', '#3ec1ff', '#a06bff'].forEach((col, i) => g.addColorStop(i / 4, col)); c.fillStyle = g; c.fill(); ink(c, 2);
      for (let i = 0; i < b; i++) { const an = t * 2 + i * TAU / Math.max(1, b); circ(c, Math.cos(an) * (s + 5), Math.sin(an) * 3, 2.2, PCOL[i % 3], 1); }
      c.restore();
    },
    hat(c, [a, b, cc]) { if (cc >= 1) { c.beginPath(); c.moveTo(-8, -13); c.lineTo(0, -21 - cc); c.lineTo(8, -13); c.closePath(); fl(c, '#ff5fa2', 1.5); } } },
  phantom: { col: '#3a3a52', head: '#2a2a3a', eye: '#ff5f6f',
    weapon(c, [a, b, cc], t, o) {
      if (a >= 3) { rr(c, -2, -2, 6, 4, 1); fl(c, '#5a3a2a', 1.5); c.beginPath(); c.moveTo(4, -1.5); c.lineTo(26, -3); c.lineTo(28, 0); c.lineTo(4, 1.5); c.closePath(); fl(c, '#e8e8f8', 1.5); return; }
      c.save(); c.translate(6, 0); c.rotate(o.rec * 6); c.beginPath(); for (let i = 0; i < 8; i++) { const an = i * Math.PI / 4, r = i % 2 ? 1.8 : 6; c.lineTo(Math.cos(an) * r, Math.sin(an) * r); } c.closePath(); fl(c, '#c8c8d8', 1.5); c.restore();
    },
    hat(c, [a, b, cc], t) { c.fillStyle = '#ff5f6f'; rr(c, -9, -10, 18, 3.5, 1.5); c.fill(); c.strokeStyle = '#ff5f6f'; c.lineWidth = 3; c.lineCap = 'round'; c.beginPath(); c.moveTo(-8, -9); c.quadraticCurveTo(-16, -8 + Math.sin(t * 6) * 2, -22, -4 + Math.sin(t * 6 + 1) * 3); c.moveTo(-8, -8); c.quadraticCurveTo(-14, -4, -19, 0 + Math.sin(t * 6 + 2) * 3); c.stroke(); },
    aura(c, [a, b, cc], t) { if (b >= 3) { c.save(); c.globalAlpha = 0.22 + 0.08 * Math.sin(t * 3); circ(c, 0, -20, 28, '#2a2a3a'); c.restore(); } },
    back(c, [a, b, cc]) { if (cc >= 2) { c.save(); c.rotate(0.6); rr(c, -2, -14, 3, 22, 1.5); fl(c, '#5a3a2a', 1.5); c.restore(); } } },
  hacker: { col: '#2a3a4a', head: '#2ff0c0', eye: '#0a2028', legs: '#2a2a3a',
    weapon(c, [a, b, cc], t, o) {
      // a laptop: green code scrolling up the screen
      c.save(); c.rotate(-o.armAng * 0.7); rr(c, -2, -1, 18, 4, 1.5); fl(c, '#5a5a6e', 1.5);
      c.save(); c.translate(-1, -1); c.rotate(-1.25); rr(c, 0, -2, 16, 13, 2); fl(c, '#1a1c2e', 2);
      c.save(); rr(c, 1.5, -0.5, 13, 10, 1.5); c.clip(); c.fillStyle = '#2ff0c0'; for (let k = 0; k < 5; k++) { const y = ((k * 3 - t * 14) % 15 + 15) % 15 - 1; c.fillRect(3, y, 3 + ((k * 7) % 8), 1.4); } if (a >= 3) { c.fillStyle = '#ff5f6f'; c.font = "400 7px 'Lilita One'"; c.fillText('☣', 8, 8); } c.restore();
      c.restore(); c.restore();
    },
    hat(c, [a, b, cc]) { c.beginPath(); c.moveTo(-10, -2); c.quadraticCurveTo(-11, -17, 0, -17); c.quadraticCurveTo(10, -17, 10, -6); c.lineTo(6, -6); c.quadraticCurveTo(6, -13, 0, -13); c.quadraticCurveTo(-6, -13, -6, -2); c.closePath(); fl(c, '#3a4a5a', 2); },
    back(c, [a, b, cc], t) { if (cc >= 1) { c.beginPath(); c.moveTo(-2, -2); c.lineTo(-2, -14 - cc * 2); ink(c, 2); c.save(); c.translate(-2, -16 - cc * 2); c.rotate(Math.sin(t) * 0.3); c.beginPath(); c.arc(0, 0, 6, 0.3, Math.PI - 0.3); fl(c, '#c8c8d8', 1.5); c.restore(); } } },
  chem: { col: '#e8eef2', head: '#e8eef2', legs: '#5a5a6e',
    weapon(c, [a, b, cc], t, o) { c.save(); c.rotate(-o.armAng); c.translate(4, -4); flask(c, cc >= 3 ? '#ffd23f' : b >= 2 ? '#c8ff3d' : '#8ae04a', 1 + a * 0.06, t); c.restore(); },
    chest(c, [a, b, cc]) { c.fillStyle = '#8ae04a'; rr(c, -9, -27, 6, 9, 2); c.fill(); ink(c, 1.5); c.fillStyle = '#ff5fa2'; rr(c, -9, -20, 6, 2.5, 1); c.fill(); },
    back(c, [a, b, cc], t) { const cols = ['#ff5fa2', '#3ec1ff', '#ffd23f', '#a06bff'], n = 2 + Math.min(2, a); for (let i = 0; i < n; i++) { c.save(); c.translate(-6 + i * 3.5, -6 - (i % 2) * 4); flask(c, cols[i % 4], 0.45); c.restore(); } },
    hat(c, [a, b, cc]) { rr(c, -9, -11, 18, 5, 2.5); fl(c, '#5a5a6e', 1.5); circ(c, 4, -8.5, 3, 'rgba(127,246,255,.85)', 1.5); circ(c, -3, -8.5, 3, 'rgba(127,246,255,.85)', 1.5); if (a >= 5) { c.fillStyle = '#ffd23f'; c.fillRect(-9, -13, 18, 2); } } },
  builder: { col: '#ff8a3d',
    weapon(c, [a, b, cc], t, o) { const n = cc >= 3 ? 2 : 1; for (let i = 0; i < n; i++) { const y = n > 1 ? (i ? 3 : -5) : -2; rr(c, -2, y - 2, 12, 7, 2); fl(c, '#ffd23f', 2); rr(c, 9, y, 8, 3, 1); fl(c, '#c8c8d8', 1.5); } if (o.rec > 0.5) muzzle(c, 18, -1, '#fff'); },
    hat(c, [a, b, cc]) { c.beginPath(); c.arc(0, -11, 9.5, Math.PI, 0); fl(c, '#ffd23f', 2); rr(c, -12, -12, 24, 3.5, 1.5); fl(c, '#ffd23f', 1.5); c.fillStyle = '#ff8a3d'; c.fillRect(-1.5, -20, 3, 8); },
    back(c, [a, b, cc]) { if (b >= 1 || a >= 1) { rr(c, -9, -2, 12, 9, 2); fl(c, '#ff5f6f'); c.beginPath(); c.moveTo(-6, -2); c.lineTo(-6, -5); c.lineTo(0, -5); c.lineTo(0, -2); ink(c, 1.5); } } },
  swarm: { col: '#ffb13d', head: '#fff3c4',
    weapon(c, [a, b, cc], t) { rr(c, -2, -3, 12, 6, 2); fl(c, '#8a6a4a', 2); circ(c, 12, 0, 4, '#5a5a6a', 1.5); for (let i = 0; i < 2; i++) { const k = (t * 0.9 + i * 0.5) % 1; c.globalAlpha = 1 - k; circ(c, 15 + k * 12, -k * 10 + i * 3, 2 + k * 3, 'rgba(240,235,250,.8)'); c.globalAlpha = 1; } },
    back(c, [a, b, cc], t) {
      // the hive: a honeycomb box on its back
      rr(c, -12, -10, 13, 20, 4); fl(c, a >= 5 ? '#ffd23f' : '#ffb13d');
      c.strokeStyle = INK; c.lineWidth = 1; for (let i = 0; i < 4; i++) for (let j = 0; j < 2; j++) { const hx = -9 + j * 6 + (i % 2) * 3, hy = -7 + i * 4.2; c.beginPath(); for (let k = 0; k < 6; k++) { const an = k * Math.PI / 3; c.lineTo(hx + Math.cos(an) * 2, hy + Math.sin(an) * 2); } c.closePath(); c.stroke(); }
    },
    aura(c, [a, b, cc], t) { const n = 3 + Math.min(5, a + cc); for (let i = 0; i < n; i++) { const an = t * (2.4 + i * 0.3) + i * 1.7, x = -10 + Math.cos(an) * (12 + i * 2), y = -26 + Math.sin(an * 1.3) * 10; circ(c, x, y, 2.2, '#2a2a3a'); c.globalAlpha = 0.7; c.fillStyle = '#fff'; c.beginPath(); c.ellipse(x - 1, y - 2.5, 2, 1.2, 0.5, 0, TAU); c.ellipse(x + 1, y - 2.5, 2, 1.2, -0.5, 0, TAU); c.fill(); c.globalAlpha = 1; } },
    hat(c, [a, b, cc]) { c.beginPath(); c.moveTo(-3, -14); c.quadraticCurveTo(-6, -20, -9, -20); c.moveTo(3, -14); c.quadraticCurveTo(5, -20, 8, -21); ink(c, 1.8); circ(c, -9, -20, 2, '#ffb13d', 1.2); circ(c, 8, -21, 2, '#ffb13d', 1.2); } },
};
function muzzle(c, x, y, col) { c.save(); c.translate(x, y); c.beginPath(); for (let i = 0; i < 10; i++) { const an = i * TAU / 10, r = i % 2 ? 2.5 : 7; c.lineTo(Math.cos(an) * r + 2, Math.sin(an) * r * 0.7); } c.closePath(); c.fillStyle = col; c.fill(); circ(c, 1, 0, 2.2, '#fff'); c.restore(); }
// o: { aim: ground-plane angle, rec: 0..1 recoil, fr: frenzied, uid, monster, t0 }
function humanoid(c, def, up, t, o) {
  const H = HUMANS[def.look], [a, b, cc] = up, top = Math.max(a, b, cc), mon = !!o.monster;
  const dx = Math.cos(o.aim), dy = Math.sin(o.aim) * TILT, face = dx >= -0.05 ? 1 : -1;
  const armAng = clamp(Math.atan2(dy, Math.abs(dx) + 0.15), -1.15, 1.25); o.armAng = armAng;
  const col = mon ? '#8ae04a' : H.col || def.color, dark = shade(col, -0.35), headCol = mon ? '#b8ff3d' : H.head || '#e8e8f2';
  const breathe = Math.sin(t * 2.4 + (o.uid || 0)) * 0.9, lean = -o.rec * 2.2, hop = o.fr ? Math.abs(Math.sin(t * 10)) * 2 : 0;
  c.save(); c.translate(0, -hop); c.scale(face, 1); if (mon) c.scale(1.18, 1.18);
  if (H.aura) H.aura(c, up, t, o);
  // legs and feet
  for (const lx of [-5, 3]) { rr(c, lx - 2.8, -15, 5.6, 14, 2.8); fl(c, H.legs || '#5a5a6e'); rr(c, lx - 3.5, -3.5, 9, 4.5, 2); fl(c, shade(H.legs || '#5a5a6e', -0.3), 2); }
  // backpack and back arm sit behind the torso
  c.save(); c.translate(-9 + lean, -27 + breathe); if (H.back) H.back(c, up, t, o); c.restore();
  c.save(); c.translate(-3 + lean, -28 + breathe); c.rotate(0.5 + armAng * 0.3); rr(c, -2.5, -2.5, 11, 5, 2.5); fl(c, dark); c.restore();
  // torso
  c.save(); c.translate(lean, breathe);
  rr(c, -10, -33, 20, 20, 6); fl(c, col, 3);
  rr(c, -5, -30, 11, 10, 3); fl(c, shade(col, 0.32), 2);
  c.fillStyle = shade(col, -0.45); c.fillRect(-10, -16.5, 20, 3);
  if (H.chest) H.chest(c, up, t, o);
  // a shoulder pad in the colour of every path past tier 2
  let sp = 0; for (let p = 0; p < 3; p++) if (up[p] >= 3) { c.beginPath(); c.ellipse(6 - sp * 3, -32 + sp * 2.5, 5, 3.2, 0.2, 0, TAU); fl(c, PCOL[p], 2); sp++; }
  // head: a rounded box with a visor that blinks now and then
  c.translate(0, -33);
  rr(c, -8, -14, 16, 13, 5); fl(c, headCol, 3);
  const blink = ((t + (o.uid || 0) * 0.37) % 3.4) < 0.12;
  rr(c, 0.5, -11, 8, 5.5, 2.5); c.fillStyle = INK; c.fill();
  if (!blink) { circ(c, 5, -8.3, 1.7, mon ? '#ff3d3d' : H.eye === '#0a2028' ? '#2ff0c0' : H.eye || (o.fr ? '#ff5fa2' : '#7ff6ff')); c.fillStyle = 'rgba(255,255,255,.7)'; c.fillRect(2, -10.5, 2, 1.2); }
  if (!H.hat) { c.beginPath(); c.moveTo(-3, -14); c.lineTo(-4, -19); ink(c, 2); circ(c, -4, -20, 2, Math.sin(t * 3 + (o.uid || 0)) > 0.6 ? '#ff5f6f' : '#ffd23f', 1.2); }
  else H.hat(c, up, t, o);
  if (mon) { c.fillStyle = '#fff'; for (let k = 0; k < 3; k++) { c.beginPath(); c.moveTo(1 + k * 2.6, -5.5); c.lineTo(2.3 + k * 2.6, -2.5); c.lineTo(3.6 + k * 2.6, -5.5); c.fill(); } c.beginPath(); c.moveTo(-6, -13); c.lineTo(-10, -20); c.lineTo(-3, -14); fl(c, '#5a8a2a', 1.5); }
  if (top >= 5) { c.save(); c.translate(0, -16); c.fillStyle = '#ffd23f'; c.beginPath(); c.moveTo(-8, 0); c.lineTo(-8, -7); c.lineTo(-4, -3); c.lineTo(0, -9); c.lineTo(4, -3); c.lineTo(8, -7); c.lineTo(8, 0); c.closePath(); c.fill(); ink(c, 2); circ(c, 0, -3.5, 1.5, '#ff5fa2'); c.restore(); }
  c.restore();
  // the front arm, holding the kit, aimed at the target
  c.save(); c.translate(3 + lean, -27 + breathe); c.rotate(armAng); c.translate(-o.rec * 3.5, 0);
  rr(c, -2, -2.6, 11, 5.2, 2.6); fl(c, mon ? '#6ab03a' : shade(col, -0.15)); circ(c, 9.5, 0, 3, '#c8c8d8', 2);
  c.translate(9.5, 0); H.weapon(c, up, t, o);
  c.restore();
  c.restore();
}
const isHuman = def => !!HUMANS[def.look];
// player preferences: how big the robots and the bugs are drawn (set from the pause menu)
const PREFS = { robot: 1, bug: 1 };
const robotScale = up => PREFS.robot + (up[0] + up[1] + up[2]) * 0.012;
// where each standing robot's weapon ends, from its hand: [along the arm, up]. Shots leave from there
const MUZ = { rivet: [24, 0], saw: [10, 0], fuse: [8, -4], cryo: [18, 0], goo: [20, 0], magnet: [20, 0], rail: [32, 0], arc: [0, -34], pyro: [22, 0], prism: [10, -30], phantom: [10, 0], hacker: [10, -6], chem: [6, -10], builder: [18, 0], swarm: [14, 0] };
function gunTip(tw) {
  const m = MUZ[tw.def.look]; if (!m || tw.def.fly) return null;
  const dx = Math.cos(tw.ang), dy = Math.sin(tw.ang) * TILT, face = dx >= -0.05 ? 1 : -1;
  const armAng = clamp(Math.atan2(dy, Math.abs(dx) + 0.15), -1.15, 1.25), sc = robotScale(tw.up), L = 9.5 + m[0];
  const b = P(tw.x, tw.y, 4);
  return { x: b.x + face * (3 + Math.cos(armAng) * L) * sc, y: b.y + (-27 + Math.sin(armAng) * L + m[1]) * sc };
}
// the standing robot (if any) that fired from exactly this spot
function shooterAt(g, x, y) { if (!g) return null; for (const t of g.towers) if (t.x === x && t.y === y) return MUZ[t.def.look] && !t.def.fly ? t : null; return null; }
// the ground a bot can't shoot into: everything in the shadow of a wall, seen from (x, y), inside its range
const SEES = { shot: 1, hitscan: 1, beam: 1, line: 1, cone: 1 };
function wallShadows(c, walls, x, y, R) {
  if (!walls || !walls.length) return;
  c.save(); G(c, 0, 0, 1.5);
  c.beginPath(); if (R < 2000) c.arc(x, y, R, 0, TAU); else c.rect(0, 0, W, H); c.clip();
  c.beginPath();
  for (const [ax, ay, bx, by] of walls) {
    const far = 3000, ext = (px, py) => { const dx = px - x, dy = py - y, d = Math.hypot(dx, dy) || 1; return [px + dx / d * far, py + dy / d * far]; };
    let A = [ax, ay], B = [bx, by]; if ((ax - x) * (by - y) - (ay - y) * (bx - x) < 0) { A = [bx, by]; B = [ax, ay]; }     // same winding for every wall, so overlaps don't cancel out
    const A2 = ext(A[0], A[1]), B2 = ext(B[0], B[1]);
    c.moveTo(A[0], A[1]); c.lineTo(B[0], B[1]); c.lineTo(B2[0], B2[1]); c.lineTo(A2[0], A2[1]); c.closePath();
  }
  c.fillStyle = 'rgba(30,6,30,.5)'; c.fill();
  c.save(); c.clip(); c.strokeStyle = 'rgba(255,95,111,.55)'; c.lineWidth = 3; for (let k = -W; k < W + H; k += 18) { c.beginPath(); c.moveTo(k, 0); c.lineTo(k - H, H); c.stroke(); } c.restore();
  c.restore();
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
// a standing robot: shadow, a little round pedestal, then the robot itself upright on top
function human3d(c, def, up, t, place, stand, o) {
  const top = Math.max(up[0], up[1], up[2]);
  c.save(); place(c, 0); c.fillStyle = SHADOW; c.beginPath(); c.ellipse(3, 4, 19, 18, 0, 0, TAU); c.fill(); c.restore();
  if (top >= 5 || o.fr) { c.save(); place(c, 0); c.globalAlpha = 0.35 + 0.2 * Math.sin(t * (o.fr ? 12 : 4)); circ(c, 0, 0, 30, o.monster ? '#8ae04a' : o.fr ? '#ff5fa2' : '#ffd23f'); c.restore(); }
  extrude(c, (x, z) => place(x, z), 4, x => { x.beginPath(); x.arc(0, 0, 17, 0, TAU); }, shade(def.color, -0.45));
  c.save(); place(c, 4); c.beginPath(); c.arc(0, 0, 17, 0, TAU); c.fillStyle = shade(def.color, -0.15); c.fill(); c.lineWidth = 2.5; c.strokeStyle = INK; c.stroke();
  c.beginPath(); c.arc(0, 0, 10, 0, TAU); c.lineWidth = 1.5; c.strokeStyle = 'rgba(255,255,255,.35)'; c.stroke(); c.restore();
  c.save(); stand(c); humanoid(c, def, up, t, o); c.restore();
}
const FLY_Z = 64;
function drawTower(c, g, tw, t) {
  const fr = g.frenzied(tw), age = g.t - (tw.born || 0);
  // dropped in: a quick squash and stretch when a bot is placed
  const pop = age < 0.4 ? 1 + Math.sin(age / 0.4 * Math.PI) * 0.28 * (1 - age / 0.4) : 1;
  if (tw.def.fly) {
    for (const b of tw.bodies.length ? tw.bodies : [{ x: tw.x, y: tw.y, ang: tw.ang }]) bot3d(c, tw.def, tw.up, b.ang, t, (x2, z) => G(x2, b.x, b.y, z), FLY_Z + Math.sin(t * 3 + b.x * 0.01) * 4, !!fr);
  } else if (isHuman(tw.def)) {
    const rec = clamp(1 - (g.t - (tw.fireT == null ? -9 : tw.fireT)) * 7, 0, 1), sc = robotScale(tw.up) * pop;
    human3d(c, tw.def, tw.up, t, (x2, z) => G(x2, tw.x, tw.y, z), x2 => { U(x2, tw.x, tw.y, 4); x2.scale(sc, sc); },
      { aim: tw.ang, rec, fr: !!fr, uid: tw.uid, monster: !!(fr && fr.fx === 'monster') });
  } else bot3d(c, tw.def, tw.up, tw.ang, t, (x2, z) => { G(x2, tw.x, tw.y, z * pop); x2.scale(pop, pop); }, 0, !!fr);
  if (fr) sparks(c, tw.x, tw.y, t, fr.fx);
  if (tw.brew) brewed(c, tw, t);
  pips(c, tw.up, tw.x, tw.y);
}
// a bot on a potion: green bubbles fizz off it, and a ring shows how long it has left
function brewed(c, tw, t) {
  const left = tw.brew.perm ? 1 : clamp(tw.brew.left / (tw.brew.max || 5), 0, 1);
  c.save(); G(c, tw.x, tw.y, 1.5); c.beginPath(); c.arc(0, 0, 22, -Math.PI / 2, -Math.PI / 2 + TAU * left); c.lineWidth = 3.5; c.strokeStyle = tw.brew.perm ? '#ffd23f' : '#8ae04a'; c.stroke(); c.restore();
  for (let i = 0; i < 4; i++) { const k = (t * 0.9 + i / 4 + tw.uid * 0.13) % 1, q = P(tw.x + Math.sin(i * 2.3 + tw.uid) * 10, tw.y, 30 + k * 40); c.save(); c.globalAlpha = 1 - k; c.beginPath(); c.arc(q.x, q.y, 2.5 + k * 2.5, 0, TAU); c.lineWidth = 1.8; c.strokeStyle = tw.brew.perm ? '#ffd23f' : '#b8ff3d'; c.stroke(); c.restore(); }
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
  if (isHuman(def)) {
    const sc = size / 64; c.save(); c.translate(size / 2 - 1, size * 0.93); c.scale(sc, sc);
    c.beginPath(); c.ellipse(0, -1, 16, 5.5, 0, 0, TAU); c.fillStyle = shade(def.color, -0.3); c.fill(); c.lineWidth = 2.5; c.strokeStyle = INK; c.stroke();
    humanoid(c, def, up, t || 0, { aim: 0.45, rec: 0, uid: 1 }); c.restore(); return;
  }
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
  } else if (s.look === 'queen') {                // a big robot bee, buzzing round the hive
    const z = 46 + Math.sin(t * 6) * 4, q = P(s.x, s.y, z), fwd = s.aimAng != null ? s.aimAng : s.face, fx = Math.cos(fwd) >= 0 ? 1 : -1;
    c.save(); G(c, s.x, s.y, 0); c.fillStyle = SHADOW; c.beginPath(); c.ellipse(0, 0, 16, 12, 0, 0, TAU); c.fill(); c.restore();
    c.save(); c.translate(q.x, q.y); c.scale(fx, 1);
    c.globalAlpha *= 0.75; c.fillStyle = '#e8f4ff'; for (const s2 of [-1, 1]) { c.beginPath(); c.ellipse(-2, -12, 12, 5, s2 * (0.5 + Math.sin(t * 40) * 0.3), 0, TAU); c.fill(); ink(c, 2); } c.globalAlpha /= 0.75;
    c.beginPath(); c.ellipse(-8, 2, 13, 9, 0, 0, TAU); fl(c, '#ffb13d', 3); c.fillStyle = INK; c.fillRect(-14, -5, 3.5, 14); c.fillRect(-7, -6, 3.5, 16);
    c.beginPath(); c.moveTo(-21, 2); c.lineTo(-27, 4); c.lineTo(-21, 6); fl(c, '#2a2a3a', 1.5);
    circ(c, 7, -1, 8, '#2a2a3a', 3); circ(c, 10, -3, 2.2, '#ffd23f');
    c.fillStyle = '#ffd23f'; c.beginPath(); c.moveTo(1, -8); c.lineTo(3, -14); c.lineTo(6, -10); c.lineTo(9, -15); c.lineTo(11, -8); c.closePath(); c.fill(); ink(c, 1.5);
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
  flask(c, p) { c.rotate((p && p.spin) || 0); c.scale(0.8, 0.8); flask(c, '#8ae04a'); },
  scrap(c, p) { c.rotate(p.spin); c.beginPath(); for (let i = 0; i < 8; i++) { const a = i * TAU / 8, r = i % 2 ? 4 : 7; c.lineTo(Math.cos(a) * r, Math.sin(a) * r); } c.closePath(); fl(c, '#8a8fa0', 1.5); circ(c, 0, 0, 2, INK); },
  nano(c, p) { circ(c, 0, 0, 4, '#ffb13d', 1.5); c.fillStyle = INK; c.fillRect(-1.5, -4, 1.5, 8); c.globalAlpha = 0.7; c.fillStyle = '#fff'; const w = Math.sin(p.age * 60) * 2; c.beginPath(); c.ellipse(-1, -5, 3, 1.5 + w * 0.3, 0, 0, TAU); c.ellipse(-1, 5, 3, 1.5 - w * 0.3, 0, 0, TAU); c.fill(); c.globalAlpha = 1; },
};
const PZ = 16;
function proj(c, p, g) {
  // a shot from a standing robot starts at its gun and eases onto its real flight line
  if (p.tip === undefined) { p.tip = null; const o = p.a.owner; if (o && p.ox === o.x && p.oy === o.y && !p.air) { const tp = gunTip(o); if (tp) { const s = P(p.ox, p.oy, PZ); p.tip = { dx: tp.x - s.x, dy: tp.y - s.y }; } } }
  const ease = p.tip && p.age < 0.18 ? 1 - p.age / 0.18 : 0;
  c.save(); G(c, p.x, p.y, 0); circ(c, 2, 3, 3, 'rgba(20,10,40,.2)'); c.restore();
  c.save(); if (ease) c.translate(p.tip.dx * ease, p.tip.dy * ease); G(c, p.x, p.y, PZ); c.rotate(Math.atan2(p.vy, p.vx)); c.scale(1.15, 1.15 / TILT * 0.8); (PROJ[p.a.proj] || PROJ.dart)(c, p); c.restore();
}
function pile(c, p, t) {
  const k = p.a.proj; c.save(); c.globalAlpha = Math.min(1, p.life / 2);
  if (k === 'firewall') { U(c, p.x, p.y, 0); for (let i = -1; i <= 1; i++) { c.fillStyle = i ? '#ff8a3d' : '#ffd23f'; c.beginPath(); c.moveTo(i * 9 - 7, 4); c.quadraticCurveTo(i * 9, -22 - Math.sin(t * 15 + i) * 6, i * 9 + 7, 4); c.fill(); } c.restore(); return; }
  if (k === 'trap') { box(c, p.x, p.y, 28, 28, 10, '#5a5a6a', '#3a3a4a'); const tp = P(p.x, p.y, 10); c.fillStyle = '#ffd23f'; c.fillRect(tp.x - 10 * tp.k, tp.y - 2, 20 * tp.k, 4); c.restore(); return; }
  if (k === 'foam') { G(c, p.x, p.y, 1); c.fillStyle = 'rgba(255,255,255,.9)'; for (let i = 0; i < 4; i++) circ(c, Math.cos(i * 1.7) * 6, Math.sin(i * 1.7) * 5, 7); c.restore(); return; }
  if (k === 'acidpool') {
    G(c, p.x, p.y, 1); c.beginPath(); for (let i = 0; i < 14; i++) { const a = i * TAU / 14, w = 1 + 0.15 * Math.sin(t * 3 + i * 1.9); c.lineTo(Math.cos(a) * 20 * w, Math.sin(a) * 15 * w); } c.closePath(); c.fillStyle = 'rgba(138,224,74,.7)'; c.fill(); c.lineWidth = 2; c.strokeStyle = '#4a8a2a'; c.stroke();
    for (let i = 0; i < 3; i++) { const k2 = (t * 1.4 + i / 3) % 1; c.globalAlpha = Math.min(1, p.life / 2) * (1 - k2); c.beginPath(); c.arc(Math.cos(i * 2.1) * 9, Math.sin(i * 2.1) * 6, 2 + k2 * 4, 0, TAU); c.lineWidth = 1.5; c.strokeStyle = '#efffb0'; c.stroke(); }
    c.restore(); return;
  }
  const n = Math.min(7, 2 + Math.ceil(p.pierce / 3));
  for (let i = 0; i < n; i++) { const a = i * 2.4, q = P(p.x + Math.cos(a) * i * 1.6, p.y + Math.sin(a) * i * 1.6, 0); c.fillStyle = k === 'caltrop' ? '#5a5a6a' : p.a.mine ? '#8a3a3a' : '#c8c8d8'; c.beginPath(); c.moveTo(q.x, q.y - 9 * q.k); c.lineTo(q.x + 5 * q.k, q.y + 2); c.lineTo(q.x - 5 * q.k, q.y + 2); c.closePath(); c.fill(); c.lineWidth = 1.5; c.strokeStyle = INK; c.stroke(); }
  if (p.a.mine) { const q = P(p.x, p.y, 4); circ(c, q.x, q.y, 3, Math.sin(t * 8) > 0 ? '#ff3d3d' : '#5a1a1a'); }
  c.restore();
}

/* ---------------- effects ---------------- */
const DCOL = { cold: '#bfe9ff', fire: '#ff8a3d', energy: '#a06bff', plasma: '#ff5fa2', normal: '#2ee6a6', glue: '#2ee6a6', explosion: '#ff8a3d', sharp: '#fff', acid: '#b8ff3d', virus: '#2ff0c0' };
class FX {
  constructor() { this.list = []; this.ground = []; this.shake = 0; this.plane = null; }
  add(e) { if (this.list.length < 900) this.list.push(e); }
  ingest(ev, g) {
    for (const e of ev) switch (e.type) {
      case 'pop': {
        const col = (BUGS[e.t] || {}).color || '#fff';
        this.add({ k: 'pop', x: e.x, y: e.y, t: 0, d: e.blimp ? 0.6 : 0.3, r: e.blimp ? 50 : 14, col, z: e.blimp ? 24 : 6 });
        // bits of shell fly off, and now and then a splat stays on the ground for a moment
        if (this.list.length < 600) for (let i = 0; i < (e.blimp ? 10 : 2); i++) this.add({ k: 'chunk', x: e.x, y: e.y, vx: (Math.random() - 0.5) * (e.blimp ? 260 : 120), vy: (Math.random() - 0.5) * (e.blimp ? 200 : 90), vz: 80 + Math.random() * 120, t: 0, d: 0.6, col, s: e.blimp ? 6 : 3 });
        if (Math.random() < (e.blimp ? 1 : 0.18) && this.ground.length < 80) this.ground.push({ k: 'splat', x: e.x, y: e.y, t: 0, d: e.blimp ? 3 : 1.4, r: e.blimp ? 40 : 10, col, rot: Math.random() * TAU });
        if (e.golden && Math.random() < 0.5) this.add({ k: 'spark', x: e.x, y: e.y, an: Math.random() * TAU, t: 0, d: 0.5, col: '#ffd23f' });
        if (e.blimp) { this.add({ k: 'text', x: e.x, y: e.y, t: 0, d: 1, s: 'POP!', col: '#ffd23f' }); this.add({ k: 'wave', x: e.x, y: e.y, t: 0, d: 0.45, col: '#fff', max: 120 }); this.shake = Math.max(this.shake, 4 + e.blimp * 2); }
        break;
      }
      case 'brew': this.add({ k: 'potion', x0: e.x0, y0: e.y0, x: e.x, y: e.y, t: 0, d: 0.55, col: e.perm ? '#ffd23f' : '#8ae04a' }); this.add({ k: 'ring', x: e.x, y: e.y, t: -0.5, d: 0.4, r: 34, col: e.perm ? '#ffd23f' : '#b8ff3d' }); break;
      case 'infect': this.add({ k: 'line', x0: e.x0, y0: e.y0, z0: 10, x: e.x, y: e.y, t: 0, d: 0.3, col: '#2ff0c0', w: 2.5, glow: true }); break;
      case 'wallhit': if (Math.random() < 0.35) this.add({ k: 'spark', x: e.x, y: e.y, an: Math.random() * TAU, t: 0, d: 0.3, col: '#fff8a0' }); break;
      case 'reverse': this.add({ k: 'rewind', t: 0, d: Math.min(4, e.t) }); this.add({ k: 'flash', t: 0, d: 0.4, col: '#2ff0c0' }); break;
      case 'repel': this.add({ k: 'wave', x: e.x, y: e.y, t: 0, d: 0.8, col: '#ff5f6f' }); this.add({ k: 'wave', x: e.x, y: e.y, t: -0.15, d: 0.8, col: '#7ff6ff' }); this.shake = 8; break;
      case 'boom': this.add({ k: 'boom', x: e.x, y: e.y, t: 0, d: 0.35, r: e.r, col: DCOL[e.dtype] || '#ff8a3d' }); break;
      case 'pulse': if (e.id !== 'wind') this.add({ k: 'ring', x: e.x, y: e.y, t: 0, d: 0.35, r: e.r, col: DCOL[e.dtype] || '#fff' }); break;
      case 'zap': { const sh = e.first && shooterAt(g, e.x0, e.y0); this.add({ k: 'zap', x0: e.x0, y0: e.y0, z0: e.first ? 34 : 8, s0: sh ? gunTip(sh) : null, x: e.x, y: e.y, t: 0, d: 0.18 }); break; }
      case 'snipe': { const sh = e.first && shooterAt(g, e.x0, e.y0); this.add({ k: 'line', x0: e.x0, y0: e.y0, z0: e.first ? 24 : 8, s0: sh ? gunTip(sh) : null, x: e.x, y: e.y, t: 0, d: e.col ? 0.16 : 0.1, col: e.col || '#fff8a0', w: e.col ? 4 : 2 }); this.add({ k: 'pop', x: e.x, y: e.y, t: 0, d: 0.15, r: 10, col: e.col || '#fff', z: 8 }); break; }
      case 'rail': { const sh = shooterAt(g, e.x0, e.y0); this.add({ k: 'line', x0: e.x0, y0: e.y0, z0: 18, s0: sh ? gunTip(sh) : null, x: e.x, y: e.y, t: 0, d: 0.25, col: DCOL[e.dtype] === '#fff' ? '#7ff6ff' : DCOL[e.dtype] || '#7ff6ff', w: e.big ? 12 : 7, glow: true }); break; }
      case 'flame': { const sh = shooterAt(g, e.x, e.y), tp = sh && gunTip(sh), base = P(e.x, e.y, e.z || 14), off = tp ? { dx: tp.x - base.x, dy: tp.y - base.y } : null;
        for (let i = 0; i < 7; i++) { const a = e.ang + (Math.random() - 0.5) * e.spread * Math.PI / 180, d = e.r * (0.5 + Math.random() * 0.6); this.add({ k: 'flame', x: e.x, y: e.y, x1: e.x + Math.cos(a) * d, y1: e.y + Math.sin(a) * d, z: e.z || 14, off, t: 0, d: 0.35 + Math.random() * 0.15, col: e.dtype === 'normal' ? '#7ff6ff' : null }); } break; }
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
  step(dt) {
    for (const f of this.list) f.t += dt; this.list = this.list.filter(f => f.t < f.d); this.shake = Math.max(0, this.shake - dt * 30);
    for (const f of this.ground) f.t += dt; this.ground = this.ground.filter(f => f.t < f.d);
  }
  // splats lie on the ground, under everything that stands
  drawGround(c) {
    for (const f of this.ground) {
      const k = f.t / f.d; c.save(); G(c, f.x, f.y, 0.5); c.rotate(f.rot); c.globalAlpha = 0.55 * (1 - k * k);
      c.beginPath(); for (let i = 0; i < 9; i++) { const a = i * TAU / 9, r = f.r * (i % 2 ? 0.7 : 1.15) * (0.8 + Math.min(1, f.t * 8) * 0.2); c.lineTo(Math.cos(a) * r, Math.sin(a) * r); } c.closePath(); c.fillStyle = f.col; c.fill();
      c.restore();
    }
  }
  draw(c) {
    for (const f of this.list) {
      if (f.t < 0) continue;
      const k = f.t / f.d; c.save(); c.globalAlpha = Math.max(0, 1 - k);
      switch (f.k) {
        case 'pop': for (let i = 0; i < 6; i++) { const a = i * TAU / 6, d = f.r * (0.4 + k), q = P(f.x + Math.cos(a) * d, f.y + Math.sin(a) * d, f.z + k * 16 - k * k * 20); circ(c, q.x, q.y, (3 * (1 - k) + 1.5) * q.k, i % 2 ? f.col : '#fff'); } break;
        case 'boom': { c.save(); G(c, f.x, f.y, 1); circ(c, 0, 0, f.r * (0.5 + k * 0.6), f.col); c.restore(); const q = P(f.x, f.y, f.r * 0.35 + k * 20); c.globalAlpha *= 0.85; circ(c, q.x, q.y, f.r * (0.35 + k * 0.3) * q.k, '#ffd23f'); circ(c, q.x, q.y - f.r * 0.15 * q.k, f.r * 0.18 * q.k, '#fff'); break; }
        case 'ring': G(c, f.x, f.y, 2); c.beginPath(); c.arc(0, 0, f.r * (0.3 + k * 0.8), 0, TAU); c.lineWidth = 6 * (1 - k) + 1; c.strokeStyle = f.col; c.stroke(); break;
        case 'wave': G(c, f.x, f.y, 2); c.beginPath(); c.arc(0, 0, (f.max || 1400) * k, 0, TAU); c.lineWidth = 14 * (1 - k) + 2; c.strokeStyle = f.col; c.stroke(); break;
        case 'zap': { const a = f.s0 || P(f.x0, f.y0, f.z0), b = P(f.x, f.y, 8); c.strokeStyle = '#ffd23f'; c.lineWidth = 3; c.shadowColor = '#ffd23f'; c.shadowBlur = 8; c.beginPath(); c.moveTo(a.x, a.y); for (let i = 1; i < 6; i++) c.lineTo(a.x + (b.x - a.x) * i / 6 + (Math.random() - 0.5) * 12, a.y + (b.y - a.y) * i / 6 + (Math.random() - 0.5) * 12); c.lineTo(b.x, b.y); c.stroke(); break; }
        case 'line': { const a = f.s0 || P(f.x0, f.y0, f.z0 || 24), b = P(f.x, f.y, 8); if (f.glow) { c.shadowColor = f.col; c.shadowBlur = 14; } c.strokeStyle = f.col || '#fff8a0'; c.lineWidth = (f.w || 2) * (1 - k * 0.6); c.lineCap = 'round'; c.beginPath(); c.moveTo(a.x, a.y); c.lineTo(b.x, b.y); c.stroke(); if (f.glow) { c.strokeStyle = '#fff'; c.lineWidth = (f.w || 2) * 0.35; c.stroke(); } break; }
        case 'flame': { const x = f.x + (f.x1 - f.x) * k, y = f.y + (f.y1 - f.y) * k, q = P(x, y, f.z + k * 10), o = f.off ? 1 - k : 0; circ(c, q.x + (o ? f.off.dx * o : 0), q.y + (o ? f.off.dy * o : 0), (5 + k * 12) * q.k, f.col || (k < 0.4 ? '#ffd23f' : '#ff8a3d')); break; }
        case 'bolt': { const b = P(f.x, f.y, 0), a = P(f.x, f.y, 260); c.strokeStyle = '#fff'; c.lineWidth = 4; c.shadowColor = '#ffd23f'; c.shadowBlur = 16; c.beginPath(); c.moveTo(a.x, a.y); for (let i = 1; i < 8; i++) c.lineTo(a.x + (Math.random() - 0.5) * 30, a.y + (b.y - a.y) * i / 8); c.lineTo(b.x, b.y); c.stroke(); break; }
        case 'lance': { const b = P(f.x, f.y, 0), w = f.r * b.k * (1 - k * 0.7); const g = c.createLinearGradient(b.x - w, 0, b.x + w, 0); g.addColorStop(0, 'rgba(255,210,63,0)'); g.addColorStop(0.3, 'rgba(255,210,63,.9)'); g.addColorStop(0.5, '#fff'); g.addColorStop(0.7, 'rgba(255,210,63,.9)'); g.addColorStop(1, 'rgba(255,210,63,0)'); c.fillStyle = g; c.fillRect(b.x - w, -STAGE_H, w * 2, b.y + STAGE_H); break; }
        case 'debris': for (let i = 0; i < 10; i++) { const a = i * 2.4, d = 30 + k * 80, q = P(f.x + Math.cos(a) * d, f.y + Math.sin(a) * d, Math.sin(k * Math.PI) * 60); c.fillStyle = i % 2 ? '#5a4a3a' : '#8a7a6a'; c.fillRect(q.x - 3, q.y - 3, 6, 6); } break;
        case 'text': { const q = P(f.x, f.y, 40 + k * 26); c.font = `400 ${f.big ? 24 : 18}px 'Lilita One'`; c.textAlign = 'center'; c.lineWidth = 5; c.strokeStyle = INK; c.strokeText(f.s, q.x, q.y); c.fillStyle = f.col; c.fillText(f.s, q.x, q.y); break; }
        case 'flash': c.globalAlpha = 0.5 * (1 - k); c.fillStyle = f.col; c.fillRect(-STAGE_W, -STAGE_H, STAGE_W * 3, STAGE_H * 3); break;
        case 'coin': { const tt = f.t, q = P(f.x + f.vx * tt, f.y + f.vy * tt, Math.max(0, 20 + f.vz * tt - 300 * tt * tt)); c.beginPath(); c.ellipse(q.x, q.y, 5 * Math.abs(Math.cos(tt * 12)) + 1, 5, 0, 0, TAU); c.fillStyle = '#ffd23f'; c.fill(); c.lineWidth = 1.5; c.strokeStyle = INK; c.stroke(); break; }
        case 'crate': { c.globalAlpha = 1; const z = Math.max(0, 260 * (1 - k * 1.4)), q = P(f.x + 30, f.y, z); if (z > 0) { c.strokeStyle = INK; c.lineWidth = 1.5; c.beginPath(); c.moveTo(q.x - 10, q.y - 8); c.lineTo(q.x, q.y - 40); c.lineTo(q.x + 10, q.y - 8); c.stroke(); c.beginPath(); c.arc(q.x, q.y - 40, 22, Math.PI, 0); c.fillStyle = '#ff5fa2'; c.fill(); c.stroke(); } box(c, f.x + 30, f.y, 18, 18, 14, '#c99a5a', '#8a6a4a'); break; }
        case 'drop': { const z = 280 * (1 - k), q = P(f.x, f.y, z); c.globalAlpha = 1; c.fillStyle = '#c8c8d8'; c.beginPath(); c.moveTo(q.x, q.y + 6); c.lineTo(q.x + 4, q.y - 6); c.lineTo(q.x - 4, q.y - 6); c.closePath(); c.fill(); c.strokeStyle = INK; c.lineWidth = 1.5; c.stroke(); break; }
        case 'spark': { const q = P(f.x + Math.cos(f.an) * 30 * k, f.y + Math.sin(f.an) * 30 * k, 20 + k * 30); circ(c, q.x, q.y, 3 * q.k, f.col, 1); break; }
        case 'chunk': { const tt = f.t, q = P(f.x + f.vx * tt, f.y + f.vy * tt, Math.max(0, 8 + f.vz * tt - 420 * tt * tt)); c.globalAlpha = 1 - k * k; c.save(); c.translate(q.x, q.y); c.rotate(tt * 14); c.fillStyle = f.col; c.fillRect(-f.s, -f.s * 0.7, f.s * 2, f.s * 1.4); c.lineWidth = 1.2; c.strokeStyle = INK; c.strokeRect(-f.s, -f.s * 0.7, f.s * 2, f.s * 1.4); c.restore(); break; }
        case 'potion': { c.globalAlpha = 1; const x = f.x0 + (f.x - f.x0) * k, y = f.y0 + (f.y - f.y0) * k, q = P(x, y, 40 + Math.sin(k * Math.PI) * 60); c.save(); c.translate(q.x, q.y); c.rotate(k * 10); flask(c, f.col, 0.8); c.restore(); break; }
        case 'rewind': { c.globalAlpha = Math.min(1, (1 - k) * 3) * 0.9; for (let i = 0; i < 10; i++) { const y = (i * 61 - f.t * 300) % STAGE_H; c.fillStyle = i % 2 ? 'rgba(47,240,192,.12)' : 'rgba(255,255,255,.08)'; c.fillRect(0, (y + STAGE_H) % STAGE_H, STAGE_W, 4); } c.font = "400 46px 'Lilita One'"; c.textAlign = 'center'; c.lineWidth = 8; c.strokeStyle = INK; c.strokeText('◀◀ REWIND', STAGE_W / 2, 110); c.fillStyle = '#2ff0c0'; c.fillText('◀◀ REWIND', STAGE_W / 2, 110); break; }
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
  if (fx.drawGround) fx.drawGround(c);

  if (ui.sel && g.range(ui.sel) < 2000) ringOnGround(c, ui.sel.x, ui.sel.y, g.range(ui.sel), 'rgba(255,255,255,.16)', 'rgba(255,255,255,.85)', true);
  if (ui.ghost && ui.ghost.def.range < 2000) ringOnGround(c, ui.ghost.x, ui.ghost.y, ui.ghost.def.range, ui.ghost.err ? 'rgba(255,95,111,.22)' : 'rgba(255,255,255,.18)', ui.ghost.err ? '#ff5f6f' : '#fff');
  // where it couldn't shoot: the shadows of the walls
  if (ui.ghost && !ui.ghost.def.fly && ui.ghost.def.attacks.some(a => SEES[a.kind])) wallShadows(c, g.walls, ui.ghost.x, ui.ghost.y, ui.ghost.def.range);
  if (ui.sel && !ui.sel.def.fly && ui.sel.st.attacks.some(a => SEES[a.kind])) wallShadows(c, g.walls, ui.sel.x, ui.sel.y, g.range(ui.sel));
  for (const tw of g.towers) if (tw.def.aim === 'point' && tw !== ui.sel) aimMarker(c, tw, t, false);
  if (ui.sel) aimMarker(c, ui.sel, t, true);
  if (ui.aiming && ui.cursor) crosshair(c, ui.cursor.x, ui.cursor.y, '#ffd23f', t);
  if (ui.target && ui.cursor) { ringOnGround(c, ui.cursor.x, ui.cursor.y, ui.target.r, 'rgba(255,95,162,.2)', '#ff5fa2', true); crosshair(c, ui.cursor.x, ui.cursor.y, '#ff5fa2', t); }
  for (const tw of g.towers) if (tw.def.fly) { c.save(); G(c, tw.x, tw.y, 1); rr(c, -18, -18, 36, 36, 7); c.fillStyle = '#5a5a6a'; c.fill(); c.lineWidth = 3; c.strokeStyle = INK; c.stroke(); c.fillStyle = '#ffd23f'; c.font = "400 18px 'Lilita One'"; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('H', 0, 1); c.restore(); pips(c, tw.up, tw.x, tw.y); }
  // everything standing up, back to front
  const A = [];
  for (const tw of g.towers) if (!tw.def.fly) A.push([tw.y, () => drawTower(c, g, tw, t)]);
  const T = THEMES[g.map.theme] || THEMES.pcb;
  for (const ch of wallChunks(g.map)) A.push([Math.max(ch.y0, ch.y1) + 9, () => wallChunk(c, ch, T)]);
  for (const tb of tunnelBoxes(g.map)) A.push([tb.y1, () => tunnelRoof(c, tb, T)]);
  for (const b of g.bugs) A.push([b.y + (BUGS[b.t].blimp ? 2 : 0), () => bug(c, b, t)]);
  for (const s of g.sentries) A.push([s.y, () => { extrude(c, (x, z) => { G(x, s.x, s.y, z); x.rotate(s.ang); }, 8, x => rr(x, -9, -9, 18, 18, 5), '#b85a1e'); c.save(); G(c, s.x, s.y, 8); c.rotate(s.ang); rr(c, -9, -9, 18, 18, 5); c.fillStyle = '#ff8a3d'; c.fill(); c.lineWidth = 2.5; c.strokeStyle = INK; c.stroke(); arm(c, 15, 4); c.restore(); }]);
  for (const r of g.runners) A.push([r.y, () => { c.save(); c.globalAlpha = 0.85; extrude(c, (x, z) => G(x, r.x, r.y, z), 6, x => { x.beginPath(); x.arc(0, 0, 9, 0, TAU); }, '#5a5f70'); const q = P(r.x, r.y, 6); circ(c, q.x, q.y, 9 * q.k, '#8a8fa0', 2.5); c.restore(); }]);
  for (const p of g.piles) if (p.a.proj === 'trap' || p.a.proj === 'firewall') A.push([p.y, () => pile(c, p, t)]);
  for (const s of g.summons) if (s.look !== 'dragon') A.push([s.y, () => summon(c, s, t)]);
  if (ui.ghost) A.push([ui.ghost.y, () => { c.save(); c.globalAlpha = 0.75; const gx = ui.ghost.x, gy = ui.ghost.y, gd = ui.ghost.def;
    if (isHuman(gd)) human3d(c, gd, [0, 0, 0], t, (x, z) => G(x, gx, gy, z), x => { U(x, gx, gy, 4); x.scale(PREFS.robot, PREFS.robot); }, { aim: 0.4, rec: 0, uid: 1 });
    else bot3d(c, gd, [0, 0, 0], -Math.PI / 2, t, (x, z) => G(x, gx, gy, z), gd.fly ? 30 : 0); c.restore(); }]);
  A.sort((a, b) => a[0] - b[0]); for (const a of A) a[1]();
  // in the air
  for (const l of g.lobs) {
    if (l.delay > 0) continue;
    const k = l.t / l.dur;
    if (l.sky) { const q = P(l.x, l.y, 300 * (1 - k)); c.save(); G(c, l.x, l.y, 1); circ(c, 0, 0, 4 + k * 10, 'rgba(20,10,40,.25)'); c.restore(); c.save(); c.translate(q.x, q.y); c.scale(1.3, 1.6); PROJ.bomb(c); c.restore(); continue; }
    const x = l.x0 + (l.x - l.x0) * k, y = l.y0 + (l.y - l.y0) * k, z = 14 + Math.sin(k * Math.PI) * 110;
    // thrown by a standing robot: it leaves the hand, not the feet
    if (l.tip === undefined) { l.tip = null; const o = l.a.owner; if (o && l.x0 === o.x && l.y0 === o.y) { const tp = gunTip(o); if (tp) { const s = P(l.x0, l.y0, 14); l.tip = { dx: tp.x - s.x, dy: tp.y - s.y }; } } }
    const le = l.tip && k < 0.4 ? 1 - k / 0.4 : 0;
    c.save(); G(c, l.x, l.y, 1); c.beginPath(); c.arc(0, 0, 6 + k * 10, 0, TAU); c.fillStyle = 'rgba(255,95,111,.3)'; c.fill(); c.restore();
    c.save(); G(c, x, y, 0); circ(c, 2, 3, 5, 'rgba(20,10,40,.2)'); c.restore();
    c.save(); if (le) c.translate(l.tip.dx * le, l.tip.dy * le); U(c, x, y, z); if (l.a.proj === 'flask') { c.rotate(k * 9); c.scale(0.9, 0.9); flask(c, '#8ae04a'); } else PROJ.bomb(c); c.restore();
  }

  for (const p of g.projs) proj(c, p, g);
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

window.DBDraw = { background, frame, FX, icon, portrait, bug, thumb, backdrop, unproject, P, STAGE_W, STAGE_H, THEMES, PREFS };

})();
