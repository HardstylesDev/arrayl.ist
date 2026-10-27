/* rusty.pants: the renderer: camera, terrain, hazards, things, the robot, particles, and what every sim event looks and sounds like.
   Every js/ file is a plain script sharing one top-level scope; index.html loads them in order. */
"use strict";
const G = { mode: 'menu', sim: null, level: null, idx: 0, paused: false, t: 0, shake: 0, flash: 0, slowmo: 0, aimX: 0, aimY: 0, mouse: null, hintT: 0, hint: '' };
const cam = { x: 0, y: 0, z: 1, tx: 0, ty: 0 };
const parts = [];
const trail = [];

/* ---------------- per-level render data: paths built once ---------------- */
// a line from a to b, but if it is a tall upright cliff face, a rough one: wobbles, the odd notch. The roughness only ever
// cuts INTO the rock (dir: the side the rock is on), never out over the open air, so it never looks like you are inside
// the wall; and only above stopY (below that the face is up against lower ground next door, and does not show).
function roughTo(path, a, b, dir, stopY) {
  const dx = b[0] - a[0], dy = b[1] - a[1], len = Math.abs(dy);
  if (Math.abs(dx) > 2 || len < 40) return path.lineTo(b[0], b[1]);
  const top = Math.min(a[1], b[1]), lim = stopY === undefined ? Infinity : stopY, seed = a[0] * 0.173, n = Math.ceil(len / 14);
  for (let i = 1; i < n; i++) {
    const y = a[1] + dy * i / n, ramp = clamp((y - top - 18) / 40, 0, 1) * clamp((lim - y) / 30, 0, 1);
    let o = 4 + Math.sin(y * 0.071 + seed) * 3 + Math.sin(y * 0.023 + seed * 1.7) * 4;
    const k = Math.floor((y + seed * 50) / 90), h = Math.abs(Math.sin(k * 12.9898 + seed) * 43758.5453 % 1);
    if (h > 0.7) o += (h - 0.7) * 30;              // a deeper notch
    // (below where the neighbour's ground comes up, overlap it by a hair so no seam shows between the two)
    path.lineTo(a[0] + dir * Math.max(0, o) * ramp - (y > lim ? dir * 2.5 : 0), y);
  }
  path.lineTo(b[0], b[1]);
}
// the underside of a slab, from a to b (right to left): a lumpy edge that only ever cuts up into the rock (so nothing
// you can bump into hangs below it), and a list of what dangles off it: roots and moss, icicles, drips of stone...
function undersideTo(fill, under, a, b, hang, th) {
  const n = Math.max(2, Math.round(Math.abs(b[0] - a[0]) / 22)), seed = a[0] * 0.091;
  under.moveTo(a[0], a[1]);
  for (let i = 1; i < n; i++) {
    const u = i / n, x = a[0] + (b[0] - a[0]) * u, edge = Math.min(1, Math.min(u, 1 - u) * 6);
    const lump = (Math.sin(x * 0.031 + seed) * 0.5 + 0.5) * 16 + (Math.sin(x * 0.11 + seed * 3) * 0.5 + 0.5) * 6, y = a[1] - lump * edge;
    fill.lineTo(x, y); under.lineTo(x, y);
    const h = Math.abs(Math.sin(x * 12.9898 + seed) * 43758.5453 % 1);
    if (h > 0.55 && edge > 0.5) hang.push([x, y, h]);
  }
  fill.lineTo(b[0], b[1]); under.lineTo(b[0], b[1]);
}
const HANG = { nightdesert: 'roots', manor: 'stone', carnival: 'roots', blossom: 'roots', abyss: 'shrooms', magma: 'drips', temple: 'roots', meadow: 'roots', autumn: 'roots', sky: 'roots', forest: 'shrooms', winter: 'icicles', cave: 'drips', mine: 'drips', castle: 'stone', factory: 'drips', yard: 'roots', desert: 'roots', harbor: 'drips', lab: 'drips', city: 'drips' };
function drawHangings(list, T) {
  if (!list.length || gfxQ() === 'low') return;
  const kind = HANG[G.level.theme] || 'roots', t = G.t, M = MOSS[G.level.theme];
  ctx.save(); ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  for (const [x, y, h] of list) {
    if (x < view.x0 - 60 || x > view.x1 + 60 || y < view.y0 - 120 || y > view.y1 + 80) continue;
    const len = 14 + (h - 0.55) * 120, sway = Math.sin(t * 1.3 + x * 0.05) * 3;
    if (kind === 'roots') {
      ctx.strokeStyle = 'rgba(20,10,30,.75)'; ctx.lineWidth = 3.4; ctx.beginPath(); ctx.moveTo(x, y - 2); ctx.quadraticCurveTo(x + sway + 6, y + len * 0.5, x + sway * 2, y + len); ctx.stroke();
      ctx.strokeStyle = '#7a5a3a'; ctx.lineWidth = 1.6; ctx.stroke();
      if (M && h > 0.8) { ctx.fillStyle = M[0]; ctx.beginPath(); ctx.ellipse(x, y + 2, 10, 6, 0, 0, TAU); ctx.fill(); }
    } else if (kind === 'icicles' || kind === 'drips' || kind === 'stone') {
      const w = kind === 'stone' ? 12 : 6 + (h - 0.55) * 12, l = kind === 'stone' ? 16 : len * 0.8;
      ctx.fillStyle = kind === 'icicles' ? 'rgba(220,240,255,.9)' : T.edge || '#6a6478'; ctx.strokeStyle = 'rgba(20,10,30,.7)'; ctx.lineWidth = 2;
      ctx.beginPath(); if (kind === 'stone') { ctx.rect(x - w, y - 2, w * 2, l); } else { ctx.moveTo(x - w, y - 2); ctx.lineTo(x, y + l); ctx.lineTo(x + w, y - 2); ctx.closePath(); } ctx.fill(); ctx.stroke();
      if (kind === 'stone' && h > 0.85) { ctx.strokeStyle = '#8a8296'; ctx.lineWidth = 2; ctx.setLineDash([5, 4]); ctx.beginPath(); ctx.moveTo(x, y + l); ctx.lineTo(x + sway, y + l + 60); ctx.stroke(); ctx.setLineDash([]); }
      if (kind === 'drips' && h > 0.8) { const ph = (t * 0.7 + h * 9) % 1; ctx.fillStyle = 'rgba(160,200,255,.6)'; ctx.beginPath(); ctx.arc(x, y + l + ph * 60, 2.2, 0, TAU); ctx.fill(); }
    } else {
      // glowing mushrooms growing upside down off the slab
      ctx.fillStyle = '#d8e8e0'; ctx.fillRect(x - 1.5, y - 2, 3, len * 0.5); ctx.fillStyle = h > 0.75 ? '#7affd0' : '#8ae8ff'; ctx.beginPath(); ctx.ellipse(x, y + len * 0.5, 9, 5, 0, 0, Math.PI); ctx.fill();
    }
  }
  ctx.restore();
}
function prepLevel(sim) {
  // (one per place: the same town can be drawn as any place, two at once while it changes over)
  const L = sim.L, rds = L.rds || (L.rds = {}); if (rds[sim.level.theme]) return rds[sim.level.theme];
  const rd = { ground: [], blocks: [], girders: [], loops: [], conv: [], ice: [], props: [] };
  // the dark places get lights of their own along the ground: lanterns in the mine, glowing mushrooms in the forest,
  // braziers in the castle (every 420 px or so, on the flat-ish bits)
  const PROP = { mine: 'lantern', forest: 'shroom', castle: 'brazier', magma: 'magvent', temple: 'runestone', abyss: 'anemone', manor: 'candle', nightdesert: 'campfire' }[sim.level.theme];
  if (PROP) for (const c of L.chains) { if (c.kind !== 'ground') continue; let acc = 210;
    for (let i = 2; i < c.pts.length - 1; i++) { const a = c.pts[i - 1], b = c.pts[i], l = Math.hypot(b[0] - a[0], b[1] - a[1]); if (!l || Math.abs(b[1] - a[1]) / l > 0.25) { acc = Math.max(acc, 120); continue; }
      acc -= l; if (acc <= 0 && !L.items.some(it => Math.abs(it.x - b[0]) < 90 && Math.abs(it.y - b[1]) < 200)) { rd.props.push({ k: PROP, x: b[0], y: b[1], ph: b[0] * 0.013 }); acc = 380 + (b[0] * 7 % 160); } } }
  // where a cliff face stands on lower ground next door, it only shows down to that ground (below, the two join up)
  const grounds = L.chains.filter(c => c.kind === 'ground');
  const nextTo = (self, x, end) => { let y = Infinity; for (const o of grounds) { if (o === self) continue; const p = end ? o.pts[1] : o.pts[o.pts.length - 2]; if (Math.abs(p[0] - x) < 3) y = Math.min(y, p[1]); } return y; };
  for (const c of L.chains) {
    let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
    for (const p of c.pts) { x0 = Math.min(x0, p[0]); x1 = Math.max(x1, p[0]); y0 = Math.min(y0, p[1]); y1 = Math.max(y1, p[1]); }
    const box = { x0, x1, y0, y1 };
    if (c.kind === 'ground') {
      // cliff faces are drawn rough (the collision stays a straight wall): any long upright edge gets a wobble
      // faces next to water stay straight below the highest the water can get, so the water meets the rock cleanly
      const wTop = x => { let y = Infinity; for (const z of L.zones) if (z.k === 'water' && x > z.x0 - 30 && x < z.x1 + 30) y = Math.min(y, z.y0, z.y1, z.yOn === undefined ? Infinity : z.yOn); return y - 6; };
      const nn = c.pts.length, sL = nextTo(c, c.pts[1][0], false), sR = nextTo(c, c.pts[nn - 2][0], true);
      const slab = c.closed && c.base !== undefined, under = slab ? new Path2D() : null, hang = [];
      const fill = new Path2D(); c.fill.forEach((p, i) => { if (!i) return fill.moveTo(p[0], p[1]);
        const q = c.fill[i - 1];
        if (slab && Math.abs(p[1] - c.base) < 1 && Math.abs(q[1] - c.base) < 1 && Math.abs(p[0] - q[0]) > 40) return undersideTo(fill, under, q, p, hang, sim.level.theme);
        roughTo(fill, q, p, p[1] > q[1] ? -1 : 1, p[1] > q[1] ? sR : sL); });
      roughTo(fill, c.fill[c.fill.length - 1], c.fill[0], 1, sL); fill.closePath();
      // the walkable top: the chain without its two cliff faces; and a band just under it
      const top = c.pts.slice(1, -1), edge = new Path2D(), band = new Path2D();
      top.forEach((p, i) => i ? edge.lineTo(p[0], p[1]) : edge.moveTo(p[0], p[1]));
      const off = offsetPts(top, -11, true);
      off.forEach((p, i) => i ? band.lineTo(p[0], p[1]) : band.moveTo(p[0], p[1]));
      // the outline of each face, only as far down as it shows
      const sides = new Path2D(), n = nn, l0 = [c.pts[0][0], Math.min(c.pts[0][1], Math.max(sL, c.pts[1][1]))], r1 = [c.pts[n - 1][0], Math.min(c.pts[n - 1][1], Math.max(sR, c.pts[n - 2][1]))];
      if (l0[1] - c.pts[1][1] > 4) { sides.moveTo(l0[0], l0[1]); roughTo(sides, l0, c.pts[1], 1); }
      if (r1[1] - c.pts[n - 2][1] > 4) { sides.moveTo(c.pts[n - 2][0], c.pts[n - 2][1]); roughTo(sides, c.pts[n - 2], r1, -1); }
      let tufts = null, flowers = null;
      const th = sim.level.theme, leafy = th === 'autumn';
      // the painted lip: a band under the top edge whose lower side wanders (and drips here and there)
      const lip = new Path2D(), lipLow = new Path2D(), low = [];
      top.forEach((p, i) => i ? lip.lineTo(p[0], p[1]) : lip.moveTo(p[0], p[1]));
      for (let i = top.length - 1; i >= 0; i--) {
        const a = top[Math.max(0, i - 1)], b = top[Math.min(top.length - 1, i + 1)]; let tx = b[0] - a[0], ty = b[1] - a[1]; const l = Math.hypot(tx, ty) || 1; tx /= l; ty /= l;
        const d = 13 + Math.sin(i * 1.7 + top[i][0] * 0.01) * 3 + (i % 7 === 3 ? 7 : 0); low.push([top[i][0] - ty * d, top[i][1] + tx * d]);
      }
      for (const p of low) lip.lineTo(p[0], p[1]); lip.closePath();
      low.forEach((p, i) => i ? lipLow.lineTo(p[0], p[1]) : lipLow.moveTo(p[0], p[1]));
      // clumps of moss (or snow, or crystal) hanging over the edge
      const clumps = [], moss = MOSS[th];
      if (moss) for (let i = 1; i < top.length; i++) { const a = top[i - 1], b = top[i], l = Math.hypot(b[0] - a[0], b[1] - a[1]); if (l < 8 || (b[1] - a[1]) / l > 0.5 || (b[1] - a[1]) / l < -0.5) continue; for (let d = 0; d < l; d += 40) { const u = d / l, h = (Math.sin((a[0] + d) * 0.37) + 1) * 0.5; if (h > 0.55) clumps.push([a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u + 3, 6 + h * 9]); } }
      let blades = null;
      if (th === 'meadow' || leafy || th === 'sky') {
        tufts = new Path2D(); flowers = []; blades = [];
        let acc = 0, k = 0;
        for (let i = 1; i < top.length; i++) {
          const a = top[i - 1], b = top[i], dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy); if (!l) continue;
          const tx = dx / l, ty = dy / l, nx = ty, ny = -tx;
          if (ny > -0.6) { acc = 0; continue; }       // walls and ceilings stay bare
          for (let d = 22 - acc; d < l; d += 22) {
            const x = a[0] + tx * d, y = a[1] + ty * d, h = 7 + ((k * 7) % 5);
            blades.push([x, y, tx, ty, nx, ny, h + 3]);
            if (k % 5 === 2 || (leafy && k % 3 === 1)) flowers.push([x + nx * 4, y + ny * 4, (leafy ? THEMES.autumn.leaves : ['#ffd23f', '#ff5fa2', '#ffffff', '#a06bff'])[k % 4], k]);
            k++;
          }
          acc = (l - (22 - acc)) % 22;
        }
      }
      rd.ground.push({ fill, edge, band, sides, box, tufts, flowers, lip, lipLow, clumps, blades, moss, under, hang, base: slab ? c.base : null });
      // ice stretches (a glossy coat over the top)
      let ir = null;
      for (let j = 0; j < (c.ice || []).length; j++) { if (c.ice[j]) { const a = c.pts[j], b = c.pts[j + 1]; if (ir && ir[ir.length - 1] === a) ir.push(b); else { ir = [a, b]; rd.ice.push(ir); } } else ir = null; }
      // conveyor stretches
      let run = null;
      for (let j = 0; j < c.conv.length; j++) { const v = c.conv[j]; if (v) { const a = c.pts[j], b = c.pts[j + 1]; if (run && run.v === v && run.x1 === a[0]) { run.x1 = b[0]; } else { run = { v, x0: a[0], x1: b[0], y: a[1] }; rd.conv.push(run); } } else run = null; }
    } else if (c.kind === 'block') {
      const p = new Path2D(); c.pts.forEach((q, i) => i ? p.lineTo(q[0], q[1]) : p.moveTo(q[0], q[1])); p.closePath();
      if (c.style !== 'hidden') rd.blocks.push({ c, path: p, box, style: c.style });
    } else if (c.kind === 'oneway') {
      // a moving platform's box covers its whole track
      if (c.mover) { box.x0 = Math.min(box.x0, box.x0 + c.mover.dx); box.x1 = Math.max(box.x1, box.x1 + c.mover.dx); box.y0 = Math.min(box.y0, box.y0 + c.mover.dy); box.y1 = Math.max(box.y1, box.y1 + c.mover.dy); }
      rd.girders.push({ c, box, x0: c.pts[0][0], x1: c.pts[1][0], y: c.pts[0][1], seg: sim.segs[c.seg0] });
    }
  }
  for (const b of L.bands) {
    const p = new Path2D(), off = offsetPts(b.pts, -15, false);
    off.forEach((q, i) => i ? p.lineTo(q[0], q[1]) : p.moveTo(q[0], q[1]));
    const inner = new Path2D(); b.pts.forEach((q, i) => i ? inner.lineTo(q[0], q[1]) : inner.moveTo(q[0], q[1]));
    rd.loops.push({ path: p, inner, box: { x0: b.cx - b.r - 60, x1: b.cx + b.r + 60, y0: b.cy - b.r - 40, y1: b.cy + b.r + 40 }, b });
  }
  return (rds[sim.level.theme] = rd);
}
// shift a polyline along its normals (normal = right of travel = up for a floor drawn left to right; d < 0 goes into the solid)
function offsetPts(pts, d) {
  const out = [];
  for (let i = 0; i < pts.length; i++) {
    const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)];
    let tx = b[0] - a[0], ty = b[1] - a[1]; const l = Math.hypot(tx, ty) || 1; tx /= l; ty /= l;
    out.push([pts[i][0] + ty * d, pts[i][1] - tx * d]);
  }
  return out;
}
const vis = (b, m) => b.x1 > view.x0 - m && b.x0 < view.x1 + m && b.y1 > view.y0 - m && b.y0 < view.y1 + m;
const view = { x0: 0, x1: 0, y0: 0, y1: 0 };

/* ---------------- the camera ---------------- */
function viewH() { return (H > W ? 860 : 680); }
function nearTarget(s, reach) {
  let best = null, bd = reach; const P = s.P;
  for (const it of s.items) if ((it.k === 'lever' && it.shot || it.k === 'beacon') && !it.on) { const d = Math.hypot(it.x - P.x, it.y - P.y); if (d < bd) { bd = d; best = it; } }
  return best;
}
// a target you cannot see yet gets an arrow at the edge of the screen, pointing at it
/* ---------------- atmosphere: mist, light shafts, shadows, a foreground layer, colour grading ----------------
   The things that make a scene feel deep: a layer of dark silhouettes in front of everything (moving faster than the
   world, so it reads as close to the camera), mist between the backdrop and the world, soft beams of light, blob
   shadows that sit things on the ground, and a gentle colour grade per place. Medium quality: no shafts or grade. */
const ATMO = {
  meadow:  { mist: '235,250,255', fg: '#1d3a1e', grade: ['255,236,180', '60,120,90'], motes: 'fireflies' },
  autumn:  { mist: '255,226,190', fg: '#3a1a10', shafts: '255,214,150', grade: ['255,200,130', '120,50,40'], motes: 'fireflies' },
  winter:  { mist: '240,248,255', fg: '#203048', shafts: '235,245,255', grade: ['220,236,255', '70,90,140'] },
  yard:    { mist: '255,170,120', fg: '#1a0e1c', grade: ['255,150,100', '60,20,70'] },
  factory: { mist: '255,120,60', fg: '#120808', grade: ['255,140,70', '40,10,20'] },
  lab:     { mist: '220,250,255', fg: '#16303c', shafts: '230,252,255', grade: ['220,250,255', '40,90,120'] },
  cave:    { mist: '150,120,255', fg: '#06040e', rim: '150,120,255', shafts: '170,140,255', grade: ['150,120,255', '20,10,50'], motes: 'spores' },
  desert:  { mist: '255,226,170', fg: '#4a2814', shafts: '255,240,200', grade: ['255,220,150', '140,70,40'] },
  harbor:  { mist: '255,170,140', fg: '#0c1020', rim: '255,170,130', grade: ['255,160,120', '20,30,70'] },
  sky:     { mist: '255,240,255', fg: '#8a78b8', rim: '255,230,200', shafts: '255,240,220', grade: ['255,220,240', '80,90,180'], motes: 'fireflies' },
  city:    { mist: '255,90,170', fg: '#08061a', rim: '255,110,200', grade: ['255,90,180', '20,10,60'] },
  mine:    { mist: '255,170,90', fg: '#080503', rim: '255,170,90', shafts: '255,190,120', grade: ['255,170,90', '30,15,5'], motes: 'spores' },
  forest:  { mist: '120,230,200', fg: '#020806', rim: '140,255,210', shafts: '170,220,255', grade: ['140,230,210', '5,20,30'], motes: 'fireflies' },
  castle:  { mist: '200,170,255', fg: '#06040a', rim: '255,170,100', shafts: '200,215,255', grade: ['255,170,110', '20,10,40'], motes: 'spores' },
  manor:   { mist: '200,170,255', fg: '#04020a', rim: '255,200,140', shafts: '210,200,255', grade: ['220,180,255', '20,5,30'], motes: 'spores' },
  carnival: { mist: '255,220,180', fg: '#3a1a3a', shafts: '255,230,190', grade: ['255,200,160', '90,40,120'] },
  blossom: { mist: '255,235,245', fg: '#5a3a4a', shafts: '255,240,230', grade: ['255,220,235', '120,80,140'], motes: 'fireflies' },
  abyss:   { mist: '80,200,255', fg: '#00040a', rim: '90,232,255', shafts: '120,220,255', grade: ['80,200,255', '0,10,30'], motes: 'spores' },
  nightdesert: { mist: '170,180,255', fg: '#06060e', rim: '255,190,120', shafts: '190,200,255', grade: ['170,180,255', '10,10,40'], motes: 'fireflies' },
  magma:   { mist: '255,110,40', fg: '#0a0201', rim: '255,120,50', shafts: '255,150,80', grade: ['255,120,50', '40,8,0'], motes: 'spores' },
  temple:  { mist: '110,240,210', fg: '#010808', rim: '120,255,220', shafts: '170,255,235', grade: ['120,240,210', '0,20,30'], motes: 'fireflies' },
};
const gfxQ = () => PR().quality;
function drawMist(th, t) {
  const A = ATMO[th]; if (!A || gfxQ() === 'low') return;
  // two banks of mist drifting across, low on the screen where the far world meets the near one
  for (const [yy, sp, al] of [[0.62, 6, 0.22], [0.78, 11, 0.16]]) {
    const r = srnd(th.length * 13 + yy * 100), g = ctx.createLinearGradient(0, H * (yy - 0.16), 0, H * (yy + 0.12));
    g.addColorStop(0, `rgba(${A.mist},0)`); g.addColorStop(0.55, `rgba(${A.mist},${al})`); g.addColorStop(1, `rgba(${A.mist},0)`);
    ctx.fillStyle = g; ctx.fillRect(0, H * (yy - 0.16), W, H * 0.28);
    for (let i = 0; i < 5; i++) {
      const x = ((r() * W * 1.6 + t * sp - cam.x * 0.15 * cam.z) % (W * 1.6) + W * 1.6) % (W * 1.6) - W * 0.3, y = H * yy + (r() - 0.5) * H * 0.08, rad = W * (0.18 + r() * 0.15);
      const bg = ctx.createRadialGradient(x, y, 0, x, y, rad); bg.addColorStop(0, `rgba(${A.mist},${al * 0.8})`); bg.addColorStop(1, `rgba(${A.mist},0)`);
      ctx.fillStyle = bg; ctx.fillRect(x - rad, y - rad, rad * 2, rad * 2);
    }
  }
}
// soft beams of light slanting down from above, swaying a little
function drawLightShafts(th, t) {
  const A = ATMO[th]; if (!A || !A.shafts || gfxQ() !== 'high' || calm()) return;
  const r = srnd(th.length * 7);
  ctx.save(); ctx.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 3; i++) {
    const base = ((r() * W * 1.8 - cam.x * 0.25 * cam.z) % (W * 1.8) + W * 1.8) % (W * 1.8) - W * 0.4, w = 60 + r() * 140, lean = W * 0.25, al = Math.max(0, 0.03 + r() * 0.035 + Math.sin(t * 0.5 + i * 1.7) * 0.015);
    const g = ctx.createLinearGradient(0, 0, 0, H); g.addColorStop(0, `rgba(${A.shafts},${al})`); g.addColorStop(0.35, `rgba(${A.shafts},${al * 0.6})`); g.addColorStop(0.6, `rgba(${A.shafts},0)`);
    ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(base, 0); ctx.lineTo(base + w, 0); ctx.lineTo(base + w + lean + w * 0.6, H); ctx.lineTo(base + lean, H); ctx.closePath(); ctx.fill();
  }
  ctx.restore();
}
// blob shadows on the ground under you and walking foes (a little smaller and fainter the higher up you are)
function drawShadows(s) {
  if (gfxQ() === 'low') return;
  const one = (x, y, w) => { const b = s.below(x, y - 10, 400); if (!b) return; const h = b.y - y, k = Math.max(0, 1 - h / 400); if (k <= 0) return; ctx.fillStyle = `rgba(10,5,20,${0.28 * k})`; ctx.beginPath(); ctx.ellipse(x, b.y + 2, w * (0.6 + 0.4 * k), 6 * (0.6 + 0.4 * k), 0, 0, TAU); ctx.fill(); };
  const P = s.P; if (s.state !== 'dead' && Math.abs(P.ny + 1) < 0.5) one(P.x, P.y + 16, 26);
  for (const f of s.foes) if (!f.dead && !f.boss && (f.k === 'hopper' || f.k === 'swooper' || f.k === 'drone')) one(f.x, f.y + f.r, f.r * 1.3);
}
// dark silhouettes right in front of the camera, along the bottom of the screen (and hanging from the top in the
// caves, the city, the factory, the scrapyard and the lab), moving faster than the world so they read as close.
// Each place has its own set of pieces (FG, FG_TOP). A piece is a Path2D drawn twice: once nudged up in a pale tint,
// then dark on top, which leaves a thin back-lit edge; some also have little lit bits (a lamp, a crystal, a drip).
// A piece is a little see-through (FG_ALPHA), and fades right down whenever it covers something you need to see: you,
// Nutsy, a foe or anything you can pick up or use (tested against the piece's real shape, not its box). The fade
// eases in and out and holds a moment, so a piece does not flicker as you run between the blades of grass.
const FG_ALPHA = 0.86, FG_SEE = 0.22, FGA = new Map();
function fgTargets(s) {
  const out = []; if (!s) return out;
  const add = (x, y, r) => { const sx = (x - cam.x) * cam.z + W / 2, sy = (y - cam.y) * cam.z + H / 2, rr = r * cam.z; if (sx > -rr && sx < W + rr && sy > -rr && sy < H + rr) out.push([sx, sy, rr]); };
  if (s.state !== 'dead') add(s.P.x, s.P.y - 18, 40); if (s.P2) add(s.P2.x, s.P2.y - 10, 30);
  for (const it of s.items) if (!it.got && !it.hidden) add(it.x, it.y, 30);
  for (const f of s.foes) if (!f.dead && !f.boss) add(f.x, f.y, (f.r || 20) + 8);
  return out;
}
function drawForeground(th, t) {
  const A = ATMO[th]; if (!A || gfxQ() === 'low') return;
  const z = cam.z * 1.25, tw = 820, off = cam.x * 1.4, tops = FG_TOP[th], B = G.sim && G.sim.boss;
  const fight = B && B.awake && !B.dead, tg = fgTargets(G.sim), dt = G.frameDt || 1 / 60;   // in a boss fight they keep out of the way
  if (FGA.size > 120) FGA.clear();
  ctx.save();
  for (let k = Math.floor((off - W / 2 / z) / tw) - 1; k <= Math.ceil((off + W / 2 / z) / tw); k++) {
    const r = srnd(k * 977 + th.length * 31); if (r() < 0.28) continue;
    const x = W / 2 + (k * tw + r() * tw * 0.55 - off) * z, s = z * (0.75 + r() * 0.7), sway = Math.sin(t * 0.8 + k) * 4;
    fgPiece(th, FG[th] || FG.meadow, x, H + 4 * s, s, sway, r, false, t, th + k, tg, dt, fight);
    // (pieces from the top stay small, in the upper edge of the screen, out of the way of play)
    if (tops && r() < 0.55) fgPiece(th, tops, x + (260 + r() * 200) * z, -4 * s, s * (0.42 + r() * 0.16), sway, r, true, t, th + k + 't', tg, dt, fight);
  }
  ctx.restore();
}
// does piece p (drawn with the current transform, screen anchor x, y, scale s) cover any of the targets?
function fgCovers(p, x, y, s, top, tg) {
  for (const [tx, ty, rr] of tg) {
    if (Math.abs(tx - x) > 270 * s + rr || (top ? ty > 440 * s + rr : ty < H - 440 * s - rr)) continue;
    for (const [dx, dy] of [[0, 0], [rr, 0], [-rr, 0], [0, rr], [0, -rr], [rr * 0.7, rr * 0.7], [-rr * 0.7, -rr * 0.7], [rr * 0.7, -rr * 0.7], [-rr * 0.7, rr * 0.7]])
      if (ctx.isPointInPath(p, (tx + dx) * DPR, (ty + dy) * DPR)) return true;
  }
  return false;
}
// the silhouette's fill: dark at the screen edge, lifting a little toward its tip, so it reads as a shape in the light
const FG_GRAD = {};
function fgShade(th, A) {
  if (FG_GRAD[th]) return FG_GRAD[th];
  const h = A.fg.replace('#', ''), c = [0, 2, 4].map(i => parseInt(h.slice(i, i + 2), 16)), m = (A.rim || A.mist).split(',').map(Number);
  const mix = (k, a) => `rgba(${c.map((v, i) => Math.round(v + (m[i] - v) * k)).join(',')},${a})`;
  return (FG_GRAD[th] = [mix(0, 1), mix(0.1, 1), mix(0.26, 1)]);
}
function fgPiece(th, set, x, y, s, sway, r, top, t, key, tg, dt, fight) {
  const A = ATMO[th], p = new Path2D(), lit = set[(r() * set.length) | 0](p, r, sway, t);
  ctx.save(); ctx.translate(x, y); ctx.scale(r() < 0.5 ? s : -s, top ? -s : s);
  let st = FGA.get(key); if (!st) FGA.set(key, st = { a: FG_ALPHA, hold: 0 });
  st.hold = tg.length && fgCovers(p, x, y, s, top, tg) ? 0.35 : Math.max(0, st.hold - dt);
  const want = fight ? 0.3 : st.hold > 0 ? FG_SEE : FG_ALPHA;
  st.a += (want - st.a) * (1 - Math.exp(-dt * (want < st.a ? 12 : 5)));
  ctx.globalAlpha = st.a;
  ctx.save(); ctx.translate(0, -3); ctx.fillStyle = `rgba(${A.rim || A.mist},0.4)`; ctx.fill(p); ctx.restore();
  const [c0, c1, c2] = fgShade(th, A), g = ctx.createLinearGradient(0, 30, 0, -320);
  g.addColorStop(0, c0); g.addColorStop(0.45, c1); g.addColorStop(1, c2);
  ctx.fillStyle = g; ctx.fill(p);
  if (lit && gfxQ() === 'high') { ctx.globalCompositeOperation = 'lighter'; lit(ctx, t); }
  ctx.restore();
}
// a little glowing dot (used for lamps, crystals, drips, blinking lights)
function fgGlow(g, x, y, rad, col, a) {
  const gr = g.createRadialGradient(x, y, 0, x, y, rad); gr.addColorStop(0, `rgba(${col},${a})`); gr.addColorStop(1, `rgba(${col},0)`);
  g.fillStyle = gr; g.fillRect(x - rad, y - rad, rad * 2, rad * 2);
}
/* ---- shape helpers: everything stands on y = 0 (the screen edge) and grows up (negative y) ---- */
const fgBlades = (p, x0, x1, n, h0, h1, sw, r) => { for (let i = 0; i < n; i++) { const bx = x0 + (x1 - x0) * (i + r() * 0.7) / n, h = h0 + r() * (h1 - h0), w = 4 + r() * 5, lean = (r() - 0.5) * 34 + sw * h / 90; p.moveTo(bx - w, 30); p.quadraticCurveTo(bx + lean * 0.3, -h * 0.55, bx + lean, -h); p.quadraticCurveTo(bx + lean * 0.3 + w * 0.4, -h * 0.5, bx + w, 30); } };
const fgLeaf = (p, x, y, len, a, w) => { const tx = x + Math.cos(a) * len, ty = y + Math.sin(a) * len, nx = -Math.sin(a) * w, ny = Math.cos(a) * w, mx = (x + tx) / 2, my = (y + ty) / 2; p.moveTo(x, y); p.quadraticCurveTo(mx + nx, my + ny, tx, ty); p.quadraticCurveTo(mx - nx, my - ny, x, y); };
const fgStem = (p, x0, y0, x1, y1, bend, w) => { const mx = (x0 + x1) / 2 + bend, my = (y0 + y1) / 2; p.moveTo(x0 - w, y0); p.quadraticCurveTo(mx - w * 0.6, my, x1, y1); p.quadraticCurveTo(mx + w * 0.6, my, x0 + w, y0); };
const fgBlob = (p, pts) => { p.moveTo(pts[0][0], 30); for (const [x, y, rad] of pts) p.arc(x, y, rad, Math.PI, 0); p.lineTo(pts[pts.length - 1][0] + pts[pts.length - 1][2], 30); p.closePath(); };
const fgRock = (p, x, w, h) => { p.moveTo(x - w, 30); p.quadraticCurveTo(x - w, -h * 0.7, x - w * 0.3, -h); p.quadraticCurveTo(x + w * 0.2, -h * 1.1, x + w * 0.6, -h * 0.7); p.quadraticCurveTo(x + w, -h * 0.3, x + w, 30); p.closePath(); };
const fgSpike = (p, x, w, h, bend) => { p.moveTo(x - w, 30); p.quadraticCurveTo(x - w * 0.3 + bend, -h * 0.6, x + bend, -h); p.quadraticCurveTo(x + w * 0.3 + bend, -h * 0.6, x + w, 30); p.closePath(); };
const fgRect = (p, x, y, w, h) => p.rect(x, y, w, h);
const fgEll = (p, x, y, rx, ry, rot, a0, a1, ccw) => { p.moveTo(x + Math.cos(rot) * rx * Math.cos(a0) - Math.sin(rot) * ry * Math.sin(a0), y + Math.sin(rot) * rx * Math.cos(a0) + Math.cos(rot) * ry * Math.sin(a0)); p.ellipse(x, y, rx, ry, rot, a0, a1, ccw); };
const fgRing = (p, x, y, ro, ri) => { p.moveTo(x + ro, y); p.arc(x, y, ro, 0, TAU); p.moveTo(x + ri, y); p.arc(x, y, ri, 0, TAU, true); };
const FG = {
  meadow: [
    (p, r, sw) => { fgBlades(p, -150, 150, 16, 70, 170, sw, r); for (let i = 0; i < 3; i++) { const x = -90 + i * 80 + r() * 30, h = 150 + r() * 70; fgStem(p, x, 30, x + sw, -h, 10, 2); fgEll(p, x + sw, -h - 10, 6, 16, 0.1, 0, TAU); } },                     // grass with seed heads
    (p, r, sw) => { for (let f = 0; f < 3; f++) { const bx = -80 + f * 70, len = 150 + r() * 60, a0 = -Math.PI / 2 + (f - 1) * 0.5 + sw * 0.01; let x = bx, y = 30; fgStem(p, bx, 30, bx + Math.cos(a0) * len, 30 + Math.sin(a0) * len, 20 * (f - 1), 3); for (let i = 1; i < 9; i++) { const k = i / 9; x = bx + Math.cos(a0) * len * k + 20 * (f - 1) * Math.sin(Math.PI * k); y = 30 + Math.sin(a0) * len * k; const l = 34 * (1 - k * 0.7); fgLeaf(p, x, y, l, a0 - 1.1, 5); fgLeaf(p, x, y, l, a0 + 1.1, 5); } } },   // ferns
    (p, r, sw) => { fgBlades(p, -120, 120, 10, 50, 110, sw, r); for (let i = 0; i < 4; i++) { const x = -90 + i * 60 + r() * 20, h = 90 + r() * 80; fgStem(p, x, 30, x + sw * 1.5, -h, 8, 2); for (let k = 0; k < 7; k++) fgLeaf(p, x + sw * 1.5, -h, 13, k / 7 * TAU, 4); } },   // daisies
    (p, r) => { for (const [x, h, w] of [[-60, 70, 34], [10, 110, 46], [70, 50, 26]]) { fgRect(p, x - w * 0.2, -h, w * 0.4, h + 30); p.moveTo(x - w, -h); p.quadraticCurveTo(x, -h - w * 1.1, x + w, -h); p.closePath(); } fgBlades(p, -110, 110, 8, 30, 60, 0, r); },   // mushrooms
    (p, r) => { fgBlob(p, [[-110, 10, 60], [-40, -30, 80], [50, -10, 70], [120, 15, 50]]); for (let i = 0; i < 14; i++) fgLeaf(p, -150 + i * 22, -40 - Math.sin(i / 13 * Math.PI) * 70, 26, -Math.PI / 2 + (r() - 0.5) * 1.4, 7); },   // a leafy bush
  ],
  autumn: [
    (p, r) => { for (const [x, w, h] of [[-50, 90, 76], [60, 60, 50]]) { for (const k of [-0.42, 0, 0.42]) fgEll(p, x + k * w, -h * 0.5 + 4, w * 0.5, h * 0.55, 0, 0, TAU); fgStem(p, x, -h + 6, x + 12, -h - 22, 8, 5); } fgBlades(p, -150, 150, 10, 30, 80, 0, r); },   // pumpkins
    (p, r) => { p.moveTo(-180, 30); p.lineTo(-180, -40); p.quadraticCurveTo(0, -60, 170, -30); fgEll(p, 170, -5, 18, 35, 0, -Math.PI / 2, Math.PI / 2); p.lineTo(-180, 30); for (const [x, w] of [[-80, 30], [-30, 22], [60, 26]]) fgEll(p, x, -50, w, 8, 0, Math.PI, 0); fgBlades(p, -190, 190, 6, 20, 50, 0, r); },   // a log with bracket fungus
    (p, r, sw) => { fgStem(p, 0, 30, 20 + sw, -230, -20, 7); fgStem(p, 8, -90, -80, -170, 10, 4); fgStem(p, 14, -150, 100 + sw, -210, -10, 3); for (const [x, y] of [[-80, -175], [100 + sw, -215], [20 + sw, -238], [-40, -140]]) for (let k = 0; k < 5; k++) fgLeaf(p, x, y, 18, -Math.PI / 2 + (k - 2) * 0.55, 5); },   // a maple twig
    (p, r) => { p.moveTo(-170, 30); p.quadraticCurveTo(-120, -50, -10, -60); p.quadraticCurveTo(110, -60, 170, 30); for (let i = 0; i < 16; i++) fgLeaf(p, -150 + r() * 300, -20 - r() * 45, 22, -Math.PI / 2 + (r() - 0.5) * 2.2, 7); },   // a pile of leaves
    (p, r, sw) => { fgBlades(p, -160, 160, 18, 60, 150, sw * 1.3, r); fgRect(p, 90, -150, 16, 180); fgRect(p, 80, -150, 36, 10); },   // dry grass and a fence post
  ],
  winter: [
    (p, r) => { fgRect(p, -8, -40, 16, 70); for (const [w, top, bot] of [[90, -170, -30], [72, -250, -110], [52, -320, -190], [30, -370, -260]]) { p.moveTo(-w, bot); p.lineTo(-w * 0.3, bot - 14); p.lineTo(0, top); p.lineTo(w * 0.3, bot - 14); p.lineTo(w, bot); p.closePath(); } },   // a pine
    (p, r) => { fgRock(p, -60, 90, 90); fgRock(p, 70, 70, 60); p.moveTo(-170, 30); p.quadraticCurveTo(-60, -110, 40, -80); p.quadraticCurveTo(120, -70, 160, 30); },   // snowy rocks
    (p, r, sw) => { for (let i = 0; i < 5; i++) { const x = -90 + i * 40 + r() * 10, h = 60 + r() * 60; fgStem(p, x, 30, x + sw, -h, 6, 2.5); if (i % 2 === 0) fgEll(p, x + sw, -h + 16, 6, 18, 0, 0, TAU); } p.moveTo(-160, 30); p.quadraticCurveTo(0, -30, 160, 30); },   // frozen cattails in a drift
    (p, r) => { for (const x of [-140, -50, 40, 130]) { fgRect(p, x, -140, 18, 170); p.moveTo(x - 4, -140); p.quadraticCurveTo(x + 9, -162, x + 22, -140); } fgRect(p, -150, -110, 300, 12); fgRect(p, -150, -60, 300, 12); p.moveTo(-170, 30); p.quadraticCurveTo(0, -40, 170, 30); },   // a snowy fence
    (p, r) => { fgStem(p, 0, 30, -10, -260, 15, 10); fgStem(p, -4, -120, -110, -200, 10, 5); fgStem(p, -6, -180, 80, -250, -15, 4); fgStem(p, -60, -165, -90, -250, 0, 3); fgStem(p, 40, -215, 60, -290, 0, 2.5); p.moveTo(-120, 30); p.quadraticCurveTo(0, -30, 120, 30); },   // a dead tree
  ],
  cave: [
    (p, r) => { for (const [x, h, a] of [[-40, 110, -0.35], [0, 170, 0], [40, 120, 0.3], [-80, 60, -0.6]]) { const c = Math.cos(a), s = Math.sin(a), w = 18; p.moveTo(x - w * c, 30); p.lineTo(x - w * c + s * h * 0.8, 30 - h * 0.8 * c); p.lineTo(x + s * h, -h * c + 30); p.lineTo(x + w * c + s * h * 0.8, 30 - h * 0.8 * c); p.lineTo(x + w * c, 30); p.closePath(); } p.moveTo(-140, 30); p.quadraticCurveTo(0, -30, 140, 30); return (g, t) => fgGlow(g, 0, -80, 140, '160,120,255', 0.25 + Math.sin(t * 2) * 0.08); },   // a crystal cluster, glowing
    (p, r) => { for (const [x, h, w] of [[-70, 160, 30], [10, 240, 40], [80, 120, 26]]) fgSpike(p, x, w, h, 0); p.moveTo(-160, 30); p.quadraticCurveTo(0, -40, 160, 30); },   // stalagmites
    (p, r) => { for (const [x, h, w] of [[-60, 80, 36], [20, 120, 50], [85, 60, 28]]) { fgStem(p, x, 30, x + 4, -h, 6, 6); p.moveTo(x - w, -h); p.quadraticCurveTo(x, -h - w * 1.2, x + w, -h); p.closePath(); } return (g, t) => { for (const [x, h] of [[-60, 80], [20, 120], [85, 60]]) fgGlow(g, x, -h - 14, 50, '120,255,220', 0.35 + Math.sin(t * 3 + x) * 0.12); }; },   // glowing mushrooms
    (p, r) => { fgRock(p, -40, 120, 110); fgRock(p, 100, 60, 60); fgRock(p, -150, 40, 40); },   // rubble
  ],
  desert: [
    (p, r) => { p.moveTo(-22, 30); p.lineTo(-22, -260); p.arc(0, -260, 22, Math.PI, 0); p.lineTo(22, 30); p.closePath(); p.moveTo(-22, -110); p.lineTo(-70, -110); p.lineTo(-70, -190); p.arc(-58, -190, 12, Math.PI, 0); p.lineTo(-46, -130); p.lineTo(-22, -130); p.closePath(); p.moveTo(22, -150); p.lineTo(64, -150); p.lineTo(64, -220); p.arc(76, -220, 12, Math.PI, 0); p.lineTo(88, -170); p.lineTo(22, -170); p.closePath(); },   // a saguaro
    (p, r) => { p.moveTo(-170, 30); p.quadraticCurveTo(0, -30, 170, 30); p.moveTo(-38, -70); p.quadraticCurveTo(-44, -20, -16, 14); p.lineTo(16, 14); p.quadraticCurveTo(44, -20, 38, -70); p.quadraticCurveTo(0, -92, -38, -70); p.closePath();
      for (const s of [-1, 1]) { p.moveTo(s * 34, -70); p.quadraticCurveTo(s * 110, -80, s * 130, -150); p.quadraticCurveTo(s * 100, -100, s * 30, -54); p.closePath(); }
      for (const s of [-1, 1]) { p.moveTo(s * 16 + 9, -48); p.ellipse(s * 16, -48, 9, 11, 0, 0, TAU, true); } p.moveTo(-4, -6); p.ellipse(-6, -6, 4, 6, 0, 0, TAU, true); p.moveTo(10, -6); p.ellipse(6, -6, 4, 6, 0, 0, TAU, true); },   // a horned skull in the sand
    (p, r) => { fgRing(p, -10, -20, 80, 54); for (let k = 0; k < 6; k++) { const a = k / 6 * TAU; p.moveTo(-10, -20); p.lineTo(-10 + Math.cos(a) * 56, -20 + Math.sin(a) * 56); p.lineTo(-10 + Math.cos(a + 0.12) * 56, -20 + Math.sin(a + 0.12) * 56); } fgEll(p, -10, -20, 14, 14, 0, 0, TAU); p.moveTo(-170, 30); p.quadraticCurveTo(-10, -10, 160, 30); },   // a half-buried wheel
    (p, r, sw, t) => { const x = Math.sin(t * 0.3) * 30; for (let k = 0; k < 9; k++) fgRing(p, x + Math.cos(k) * 14, -60 + Math.sin(k * 1.7) * 14, 56 - k * 3, 52 - k * 3); },   // tumbleweed
    (p, r) => { fgRock(p, -40, 110, 150); fgRock(p, 90, 70, 80); },   // red rocks
  ],
  city: [
    (p, r) => { fgRect(p, -200, -70, 400, 10); for (let x = -190; x <= 190; x += 38) fgRect(p, x, -70, 6, 100); fgRect(p, 120, -330, 10, 360); p.moveTo(125, -330); p.quadraticCurveTo(125, -360, 90, -360); p.lineTo(80, -350); p.lineTo(100, -345); return (g, t) => fgGlow(g, 88, -340, 90, '255,220,150', 0.5); },   // railing and a street lamp
    (p, r) => { fgRect(p, -110, -110, 160, 140); fgRing(p, -30, -45, 46, 38); for (let k = 0; k < 4; k++) { const a = k / 4 * TAU; fgStem(p, -30, -45, -30 + Math.cos(a) * 38, -45 + Math.sin(a) * 38, 0, 3); } fgRect(p, 50, -40, 120, 12); fgRect(p, 158, -200, 12, 172); },   // an AC unit and pipes
    (p, r) => { fgRect(p, -6, -380, 12, 410); for (let k = 0; k < 4; k++) fgRect(p, -40 + k * 6, -300 + k * 60, 80 - k * 12, 6); p.moveTo(-60, 30); p.lineTo(0, -120); p.lineTo(60, 30); p.lineTo(48, 30); p.lineTo(0, -95); p.lineTo(-48, 30); p.closePath(); return (g, t) => { if (Math.sin(t * 3) > 0) fgGlow(g, 0, -384, 40, '255,60,60', 0.8); }; },   // an antenna, blinking
    (p, r) => { for (let k = 0; k < 4; k++) { const y = -60 - k * 80; fgRect(p, -150, y, 300, 8); fgStem(p, k % 2 ? 130 : -130, y, k % 2 ? -130 : 130, y - 80, 0, 4); } fgRect(p, -150, -380, 8, 410); fgRect(p, 142, -380, 8, 410); },   // a fire escape
    (p, r) => { for (const x of [-70, 30]) { p.moveTo(x - 30, 30); p.lineTo(x - 26, -70); p.lineTo(x + 26, -70); p.lineTo(x + 30, 30); p.closePath(); fgRect(p, x - 34, -80, 68, 10); } fgEll(p, 110, 0, 50, 40, 0, Math.PI, 0); p.closePath(); p.moveTo(104, -40); p.lineTo(100, -56); p.lineTo(116, -56); p.lineTo(112, -40); p.closePath(); },   // bins and a bag
  ],
  factory: [
    (p, r) => { fgRect(p, -200, -70, 400, 40); fgRect(p, -40, -260, 40, 200); fgRect(p, -52, -270, 64, 18); fgRing(p, 60, -80, 40, 32); fgRect(p, 56, -120, 8, 80); fgRect(p, 20, -84, 80, 8); },   // pipes and a valve wheel
    (p, r, sw, t) => { p.moveTo(130, -90); for (let i = 0; i <= 24; i++) { const a = i / 24 * TAU + t * 0.2, rad = i % 2 ? 130 : 105; p.lineTo(Math.cos(a) * rad, -90 + Math.sin(a) * rad); } p.closePath(); p.moveTo(40, -90); p.arc(0, -90, 40, 0, TAU, true); },   // a big turning gear
    (p, r) => { fgRect(p, -210, -90, 420, 12); fgRect(p, -210, -40, 420, 8); for (let x = -200; x <= 200; x += 50) fgRect(p, x, -90, 8, 120); },   // a catwalk railing
  ],
  yard: [
    (p, r) => { for (const [x, y] of [[-60, -30], [40, -30], [-10, -110], [80, -110], [30, -190]]) fgRing(p, x, y, 46, 22); },   // a stack of tyres
    (p, r) => { p.moveTo(-200, 30); p.lineTo(-200, -60); p.lineTo(-120, -70); p.lineTo(-70, -140); p.lineTo(60, -140); p.lineTo(120, -70); p.lineTo(200, -55); p.lineTo(200, 30); p.closePath(); fgRing(p, -110, 0, 40, 18); fgRing(p, 120, 0, 40, 18); },   // a wrecked car
    (p, r) => { for (const x of [-160, 0, 160]) fgRect(p, x, -200, 12, 230); for (let k = 0; k < 3; k++) { const y = -180 + k * 55; for (let x = -160; x < 160; x += 20) { p.moveTo(x, y); p.lineTo(x + 10, y - 7); p.lineTo(x + 20, y); p.lineTo(x + 10, y + 7); p.closePath(); } } },   // a barbed-wire fence
    (p, r) => { p.moveTo(-180, 30); p.quadraticCurveTo(-100, -120, 0, -130); p.quadraticCurveTo(120, -120, 180, 30); fgRect(p, -60, -220, 14, 110); fgRing(p, -53, -230, 20, 9); fgRect(p, 50, -190, 80, 12); },   // a junk pile with a wrench
  ],
  lab: [
    (p, r, sw) => { for (let k = 0; k < 5; k++) { const y = -20 - k * 16; p.moveTo(-200, y); p.bezierCurveTo(-80, y - 80 + k * 10, 60, y + 40, 200, y - 30); p.lineTo(200, y - 22); p.bezierCurveTo(60, y + 48, -80, y - 72 + k * 10, -200, y + 8); p.closePath(); } },   // cable bundles
    (p, r, sw) => { p.moveTo(-50, 30); p.lineTo(-40, -70); p.lineTo(40, -70); p.lineTo(50, 30); p.closePath(); for (let k = 0; k < 9; k++) fgLeaf(p, 0, -70, 90 + (k % 3) * 20, -Math.PI / 2 + (k - 4) * 0.33 + sw * 0.01, 14); },   // a potted plant
    (p, r) => { fgRect(p, -60, -40, 120, 70); fgStem(p, 0, -40, -60, -200, 0, 14); fgStem(p, -60, -200, 60, -280, 0, 10); fgEll(p, -60, -200, 22, 22, 0, 0, TAU); fgRect(p, 50, -300, 30, 12); fgRect(p, 76, -310, 10, 32); },   // a robot arm
    (p, r) => { fgRect(p, -120, -170, 240, 140); fgRect(p, -20, -30, 40, 60); return (g, t) => { g.fillStyle = 'rgba(80,240,255,.25)'; g.fillRect(-104, -156, 208, 110); fgGlow(g, 0, -100, 160, '80,240,255', 0.25 + Math.sin(t * 4) * 0.05); }; },   // a glowing console
  ],
  mine: [
    (p, r) => { fgRect(p, -120, -260, 22, 290); fgRect(p, 100, -260, 22, 290); fgRect(p, -140, -280, 280, 26); p.moveTo(-100, -254); p.lineTo(-60, -254); p.lineTo(-100, -214); p.closePath(); p.moveTo(100, -254); p.lineTo(60, -254); p.lineTo(100, -214); p.closePath();
      return (g, t) => fgGlow(g, 0, -200, 90, '255,180,90', 0.45 + Math.sin(t * 3) * 0.05); },   // timber shoring with a lantern
    (p, r) => { fgRect(p, -200, 0, 400, 12); for (let x = -190; x < 200; x += 46) fgRect(p, x, -6, 26, 10); p.moveTo(-60, -6); p.lineTo(60, -6); p.lineTo(46, -80); p.lineTo(-46, -80); p.closePath(); for (const w of [-30, 30]) fgEll(p, w, -6, 14, 14, 0, 0, TAU); },   // rails and a minecart
    (p, r) => { fgRock(p, -60, 100, 120); fgRock(p, 80, 70, 70); fgStem(p, 20, 30, 60, -150, 0, 4); p.moveTo(30, -150); p.lineTo(110, -170); p.lineTo(100, -150); p.closePath(); },   // rubble and a pickaxe
  ],
  forest: [
    (p, r, sw) => { p.moveTo(-180, 30); p.bezierCurveTo(-120, -60, -40, -30, -10, -120); p.bezierCurveTo(10, -220, 60, -260, 40, -330); p.lineTo(60, -330); p.bezierCurveTo(90, -250, 40, -200, 40, -110); p.bezierCurveTo(60, -40, 140, -20, 180, 30); p.closePath();
      fgStem(p, 40, -250, 160 + sw, -330, -20, 6); fgStem(p, 20, -180, -100 + sw, -260, 10, 5); },   // a gnarled root and trunk
    (p, r, sw) => { fgBlades(p, -170, 170, 14, 50, 140, sw, r); for (const [x, h, w] of [[-60, 70, 22], [40, 50, 16], [100, 90, 26]]) { fgStem(p, x, 30, x, -h, 0, 4); p.moveTo(x - w, -h); p.quadraticCurveTo(x, -h - w * 1.1, x + w, -h); p.closePath(); }
      return (g, t) => { for (const [x, h] of [[-60, 70], [40, 50], [100, 90]]) fgGlow(g, x, -h - 8, 50, '120,255,210', 0.4 + Math.sin(t * 2 + x) * 0.12); }; },   // ferns and glowing mushrooms
    (p, r) => { fgStem(p, 0, 30, -14, -300, 20, 14); for (const [x0, y0, x1, y1] of [[-6, -120, -120, -210], [-8, -200, 90, -280], [-10, -260, -70, -340]]) fgStem(p, x0, y0, x1, y1, 10, 4); p.moveTo(-140, 30); p.quadraticCurveTo(0, -30, 140, 30); },   // a dead tree
  ],
  castle: [
    (p, r) => { fgRect(p, -200, -60, 400, 16); for (let x = -190; x <= 190; x += 40) { fgRect(p, x, -60, 14, 90); fgEll(p, x + 7, -66, 9, 9, 0, 0, TAU); } },   // a stone balustrade
    (p, r) => { fgRect(p, -24, -220, 48, 110); fgEll(p, 0, -240, 26, 26, 0, 0, TAU); fgRect(p, -20, -110, 16, 140); fgRect(p, 4, -110, 16, 140); fgRect(p, 40, -330, 8, 360); p.moveTo(36, -330); p.lineTo(44, -380); p.lineTo(52, -330); p.closePath(); },   // a suit of armour with a halberd
    (p, r) => { fgRect(p, -6, -200, 12, 230); fgRect(p, -70, -200, 140, 10); for (const x of [-64, 0, 64]) fgRect(p, x - 5, -232, 10, 32);
      return (g, t) => { for (const x of [-64, 0, 64]) fgGlow(g, x, -240, 40, '255,190,90', 0.55 + Math.sin(t * 13 + x) * 0.1); }; },   // a candelabra
  ],
};
FG.nightdesert = FG.desert;
FG.manor = [
  (p, r) => { fgRect(p, -30, -280, 60, 310); p.moveTo(-34, -280); p.arc(0, -280, 34, Math.PI, 0); p.closePath(); fgRect(p, -40, 10, 80, 20); return (g, t) => fgGlow(g, 0, -250, 30, '255,220,140', 0.3); },   // a grandfather clock
  (p, r) => { p.moveTo(-90, 30); p.lineTo(-90, -60); p.quadraticCurveTo(-90, -130, -40, -130); p.lineTo(40, -130); p.quadraticCurveTo(90, -130, 90, -60); p.lineTo(90, 30); p.closePath(); fgRect(p, -110, -50, 30, 80); fgRect(p, 80, -50, 30, 80); },   // an armchair under a dust sheet
  (p, r) => { fgRect(p, -6, -200, 12, 230); fgRect(p, -60, -200, 120, 10); for (const x of [-54, 0, 54]) fgRect(p, x - 5, -232, 10, 32); return (g, t) => { for (const x of [-54, 0, 54]) fgGlow(g, x, -240, 40, '255,200,120', 0.5 + Math.sin(t * 11 + x) * 0.12); }; },   // a candelabra
  (p, r) => { fgRect(p, -110, -300, 12, 330); fgRect(p, 98, -300, 12, 330); fgRect(p, -120, -312, 240, 14);
    for (const y of [-220, -130, -40]) { fgRect(p, -110, y, 220, 10); let x = -100; while (x < 90) { const w = 10 + r() * 12, h = 50 + r() * 26, lean = r() < 0.15 ? 0.25 : 0; p.moveTo(x, y); p.lineTo(x + Math.sin(lean) * h, y - h); p.lineTo(x + w + Math.sin(lean) * h, y - h); p.lineTo(x + w, y); p.closePath(); x += w + 3 + (lean ? 10 : 0); } } },   // a tall bookcase, a few books leaning
];
FG.carnival = [
  (p, r, sw) => { for (const [x, y, c] of [[-40, -280, 22], [0, -320, 24], [40, -290, 22], [-10, -250, 20]]) { fgStem(p, 0, 30, x + sw, y + c, 0, 1.5); fgEll(p, x + sw, y, c, c * 1.2, 0, 0, TAU); } },   // a bunch of balloons
  (p, r) => { fgRect(p, -70, -120, 140, 150); p.moveTo(-90, -120); p.lineTo(0, -190); p.lineTo(90, -120); p.closePath(); fgRect(p, -50, -100, 100, 40); },   // a popcorn stand
  (p, r, sw) => { fgRect(p, -4, -320, 8, 350); fgEll(p, 0, -330, 14, 14, 0, 0, TAU); fgEll(p, -6, -150, 58, 24, 0, 0, TAU);
    fgStem(p, 34, -158, 58, -218, -10, 13); fgEll(p, 76, -212, 28, 12, 0.5, 0, TAU); p.moveTo(52, -226); p.lineTo(58, -246); p.lineTo(66, -226); p.closePath();   // neck, head, ear
    const leg = (pts, w) => { for (let i = 1; i < pts.length; i++) { const [ax, ay] = pts[i - 1], [bx, by] = pts[i], l = Math.hypot(bx - ax, by - ay), nx = -(by - ay) / l * w, ny = (bx - ax) / l * w;
      // wound clockwise like the ellipses, so where they overlap the nonzero fill adds up instead of cancelling into a hole
      const q = [[ax + nx, ay + ny], [bx + nx, by + ny], [bx - nx, by - ny], [ax - nx, ay - ny]]; let ar = 0; for (let k = 0; k < 4; k++) { const [x0, y0] = q[k], [x1, y1] = q[(k + 1) % 4]; ar += x0 * y1 - x1 * y0; } if (ar < 0) q.reverse();
      q.forEach(([x, y], k) => k ? p.lineTo(x, y) : p.moveTo(x, y)); p.closePath(); fgEll(p, bx, by, w, w, 0, 0, TAU); } };
    leg([[-46, -140], [-50, -104], [-54, -68]], 5); leg([[-26, -138], [-28, -100], [-28, -68]], 5);   // hind legs
    for (const [x, y] of [[28, -138], [42, -140]]) leg([[x, y], [x + 28, y + 18], [x + 20, y + 46]], 5);   // front legs, prancing
    p.moveTo(-58, -144); p.quadraticCurveTo(-90, -138, -98, -100); p.lineTo(-112, -100); p.quadraticCurveTo(-104, -150, -60, -160); p.closePath(); },   // a carousel horse on its pole
  (p, r, sw) => { fgRect(p, -150, -230, 10, 260); fgRect(p, 140, -230, 10, 260); for (let i = 0; i < 9; i++) { const u = (i + 0.5) / 9, x = -145 + u * 290, y = -226 + Math.sin(u * Math.PI) * 50 + sw * Math.sin(u * Math.PI); p.moveTo(x - 13, y); p.lineTo(x + 13, y + 1); p.lineTo(x, y + 30); p.closePath(); }
    fgStem(p, -145, -228, 145, -228, -100 - sw * 2, 1.5); fgRect(p, -40, -40, 80, 70); fgRing(p, 0, -70, 30, 22); },   // bunting between two posts, and a ring-toss crate
];
FG.blossom = [
  (p, r, sw) => { fgBlades(p, -170, 170, 14, 40, 110, sw, r); for (const x of [-90, -20, 60, 120]) { fgStem(p, x, 30, x + sw, -70 - (x % 40), 0, 3); fgEll(p, x + sw, -76 - (x % 40), 12, 12, 0, 0, TAU); } },   // tall grass and flowers
  (p, r) => { fgRect(p, -90, -20, 180, 14); fgRect(p, -80, -20, 10, 50); fgRect(p, 70, -20, 10, 50); fgRect(p, -100, -140, 200, 16); fgRect(p, -70, -126, 10, 110); fgRect(p, 60, -126, 10, 110); },   // a garden gate
  (p, r, sw) => { fgStem(p, -160, 30, -20 + sw, -210, 30, 9); fgStem(p, -70, -90, 90 + sw, -170, -20, 5); fgStem(p, -40, -160, -130 + sw, -250, 10, 4);
    for (const [x, y, n] of [[-20, -214, 7], [90, -172, 6], [-130, -252, 6], [20, -140, 4], [-90, -200, 4]]) for (let k = 0; k < n + 3; k++) { const a = k / (n + 3) * TAU + r(), d = 6 + r() * 26, b = 9 + r() * 5; fgEll(p, x + sw + Math.cos(a) * d, y + Math.sin(a) * d * 0.7, b, b, 0, 0, TAU); } },   // a cherry branch in bloom
  (p, r) => { fgRect(p, -34, -20, 68, 50); fgRect(p, -12, -110, 24, 90); fgRect(p, -40, -130, 80, 20); fgRect(p, -30, -190, 60, 60); p.moveTo(-70, -190); p.quadraticCurveTo(-30, -200, 0, -240); p.quadraticCurveTo(30, -200, 70, -190); p.closePath(); fgEll(p, 0, -250, 9, 12, 0, 0, TAU);
    return (g, t) => { g.fillStyle = 'rgba(255,210,140,.35)'; g.fillRect(-20, -180, 40, 40); fgGlow(g, 0, -160, 70, '255,200,130', 0.45 + Math.sin(t * 2.2) * 0.06); }; },   // a stone lantern, lit
];
FG.abyss = [
  (p, r, sw) => { for (let k = 0; k < 5; k++) { const x = -140 + k * 70; fgStem(p, x, 30, x + sw * 3 + (r() - 0.5) * 40, -200 - r() * 200, 30 * (r() - 0.5), 8); } return (g, t) => fgGlow(g, 0, -60, 80, '90,232,255', 0.25 + Math.sin(t * 1.5) * 0.1); },   // kelp
  (p, r) => { fgRock(p, -40, 110, 130); fgRock(p, 80, 70, 80); for (const [x, h] of [[-80, 60], [-30, 90], [40, 70]]) { fgStem(p, x, -40, x, -40 - h, 0, 5); fgEll(p, x, -40 - h, 14, 14, 0, 0, TAU); } return (g, t) => { for (const [x, h] of [[-80, 60], [-30, 90], [40, 70]]) fgGlow(g, x, -40 - h, 34, '200,140,255', 0.5 + Math.sin(t * 2 + x) * 0.2); }; },   // rocks with glowing anemones
  (p, r, sw) => { const fan = (x0, y0, a, len, d) => { const x1 = x0 + Math.cos(a) * len + sw * 0.5, y1 = y0 + Math.sin(a) * len; fgStem(p, x0, y0, x1, y1, 0, 3 + d * 3); fgEll(p, x1, y1, 3 + d * 2, 3 + d * 2, 0, 0, TAU); if (d > 0) for (const da of [-0.55, 0, 0.5]) fan(x1, y1, a + da, len * 0.66, d - 1); }; fan(-10, 30, -Math.PI / 2, 100, 3); fan(-70, 30, -Math.PI / 2 - 0.45, 60, 2); fgRock(p, 60, 60, 40); },   // a branching coral fan
  (p, r, sw, t) => { const o = 0.18 + Math.sin(t * 0.7) * 0.12; fgEll(p, 0, 0, 110, 36, 0, 0, Math.PI); p.closePath(); p.moveTo(-110, 0); p.quadraticCurveTo(-90, -120 * o - 30, 0, -150 * o - 30); p.quadraticCurveTo(90, -120 * o - 30, 110, 0); p.closePath(); fgRock(p, -120, 50, 30); fgRock(p, 130, 40, 24);
    return (g, t) => fgGlow(g, 0, -12, 46, '220,240,255', 0.35 + o); },   // a giant clam, opening and closing on a glowing pearl
];
FG.magma = [
  (p, r) => { for (let k = 0; k < 4; k++) { const x = -150 + k * 90 + r() * 20, h = 120 + r() * 220; p.moveTo(x, 30); p.lineTo(x, -h); p.lineTo(x + 24, -h - 14); p.lineTo(x + 48, -h); p.lineTo(x + 48, 30); p.closePath(); } },   // basalt columns
  (p, r) => { fgRock(p, -40, 120, 140); fgRock(p, 90, 80, 90); return (g, t) => fgGlow(g, -30, -40, 90, '255,120,40', 0.35 + Math.sin(t * 2) * 0.1); },   // a boulder, glowing underneath
  (p, r) => { fgStem(p, -20, 30, -40, -260, 10, 10); fgStem(p, -40, -260, 60, -300, 0, 6); p.moveTo(40, -300); p.lineTo(90, -300); p.lineTo(80, -230); p.lineTo(50, -230); p.closePath();
    return (g, t) => fgGlow(g, 65, -220, 70, '255,140,50', 0.6 + Math.sin(t * 7) * 0.1); },   // a crane arm with a pot of molten metal
  (p, r) => { for (const [x, h, w, b] of [[-70, 170, 26, -20], [-20, 250, 34, 10], [40, 140, 22, 20], [90, 90, 18, 14]]) fgSpike(p, x, w, h, b); p.moveTo(-150, 30); p.quadraticCurveTo(0, -40, 150, 30);
    return (g, t) => { g.strokeStyle = `rgba(255,${130 + Math.sin(t * 3) * 30 | 0},40,.8)`; g.lineWidth = 3; g.beginPath(); g.moveTo(-26, 20); g.lineTo(-14, -60); g.lineTo(-22, -120); g.moveTo(-14, -60); g.lineTo(-2, -90); g.moveTo(-70, 20); g.lineTo(-66, -70); g.stroke(); }; },   // obsidian shards with glowing cracks
];
FG.temple = [
  (p, r) => { fgRect(p, -40, -340, 80, 370); fgRect(p, -60, -360, 120, 30); fgRect(p, -60, 10, 120, 24); return (g, t) => fgGlow(g, 0, -180, 50, '120,255,220', 0.3 + Math.sin(t * 1.3) * 0.1); },   // a carved pillar with a glowing rune
  (p, r, sw) => { fgBlades(p, -170, 170, 12, 60, 160, sw, r); for (let k = 0; k < 4; k++) fgLeaf(p, -120 + k * 80, 30, 120 + r() * 60, -Math.PI / 2 + (r() - 0.5) * 0.8 + sw * 0.01, 18); },   // reeds and big leaves
  (p, r) => { p.moveTo(-90, 30); p.lineTo(-80, -130); p.quadraticCurveTo(0, -200, 80, -130); p.lineTo(90, 30); p.closePath(); return (g, t) => { for (const x of [-30, 30]) fgGlow(g, x, -110, 26, '120,255,220', 0.5 + Math.sin(t * 2 + x) * 0.15); }; },   // a fallen stone head
  (p, r, sw) => { fgRect(p, -50, 0, 100, 30); p.moveTo(-30, 0); p.quadraticCurveTo(-80, -60, -40, -130); p.lineTo(40, -130); p.quadraticCurveTo(80, -60, 30, 0); p.closePath(); fgRect(p, -52, -146, 104, 16); fgRing(p, -60, -80, 18, 10); fgRing(p, 60, -80, 18, 10);
    for (let k = 0; k < 3; k++) { const x = -30 + k * 30; fgStem(p, x, -146, x + sw * 2 + (k - 1) * 20, -146 + 90 + k * 30, 12, 2.5); } },   // a stone urn with vines spilling out
];
const FG_TOP = {
  manor: [
    (p, r) => { fgRect(p, -200, 0, 400, 30); for (const x of [-120, 100]) fgRect(p, x - 2, 20, 4, 110); p.moveTo(-150, 130); p.lineTo(150, 130); p.lineTo(120, 150); p.lineTo(-120, 150); p.closePath(); return (g, t) => { for (let x = -120; x <= 120; x += 48) fgGlow(g, x, 160, 30, '255,200,120', 0.55 + Math.sin(t * 13 + x) * 0.12); }; },   // a dusty chandelier
    (p, r) => { fgRect(p, -200, 0, 400, 30); for (let k = 0; k < 3; k++) { const x = -140 + k * 140; for (let a = 0; a < 6; a++) fgStem(p, x, 30, x + Math.cos(a * 0.6 + 0.4) * 80, 30 - Math.sin(a * 0.6 + 0.4) * -80, 0, 1); } },   // cobwebs
  ],
  abyss: [
    (p, r, sw) => { fgRect(p, -200, 0, 400, 30); for (let k = 0; k < 6; k++) { const x = -160 + k * 64, h = 100 + r() * 180; fgStem(p, x, 30, x + sw * 2, -h, 20 * (r() - 0.5), 3); } return (g, t) => { for (let k = 0; k < 3; k++) fgGlow(g, -120 + k * 120, -140, 26, '90,232,255', 0.5 + Math.sin(t * 2 + k) * 0.2); }; },   // hanging tendrils with glowing tips
  ],
  magma: [
    (p, r) => { fgRect(p, -200, 0, 400, 30); for (let k = 0; k < 5; k++) fgSpike(p, -160 + k * 75 + r() * 20, 16 + r() * 16, 70 + r() * 110, 0); return (g, t) => { const ph = (t * 0.8) % 1; fgGlow(g, 10, -160 - ph * 300, 14, '255,150,60', 0.8 * (1 - ph)); }; },   // stalactites dripping lava
  ],
  temple: [
    (p, r, sw) => { fgRect(p, -200, 0, 400, 30); for (let k = 0; k < 8; k++) { const x = -170 + k * 48, h = 90 + r() * 180; fgStem(p, x, 30, x + sw * 2 + (r() - 0.5) * 20, -h, 10 * (r() - 0.5), 3); } },   // vines hanging down
    (p, r) => { fgRect(p, -200, 0, 400, 34); for (let x = -180; x <= 180; x += 60) fgRect(p, x, -20, 40, 20); },   // a carved lintel
  ],
  mine: [
    (p, r) => { fgRect(p, -200, 0, 400, 30); fgRect(p, -200, 26, 400, 20); for (const x of [-120, 40]) { fgRect(p, x, 40, 3, 70); fgRect(p, x - 8, 108, 18, 22); } return (g, t) => { for (const x of [-120, 40]) fgGlow(g, x + 1, 120, 60, '255,180,90', 0.55 + Math.sin(t * 2.3 + x) * 0.08); }; },
    (p, r) => { fgRect(p, -200, 0, 400, 30); for (let k = 0; k < 5; k++) fgSpike(p, -160 + k * 75 + r() * 20, 16 + r() * 16, 60 + r() * 90, 0); },
  ],
  forest: [
    (p, r, sw) => { fgRect(p, -200, 0, 400, 30); for (let k = 0; k < 7; k++) { const x = -170 + k * 55, h = 80 + r() * 160; fgStem(p, x, 30, x + sw * 2 + (r() - 0.5) * 30, -h, 15 * (r() - 0.5), 3); } },   // roots hanging down
    (p, r) => { fgRect(p, -200, 0, 400, 30); for (let k = 0; k < 9; k++) fgLeaf(p, -180 + k * 45, 10, 60 + r() * 50, -Math.PI / 2 + (r() - 0.5) * 1.2, 12); },
  ],
  castle: [
    (p, r) => { fgRect(p, -200, 0, 400, 26); for (const x of [-100, 100]) { fgRect(p, x - 2, 20, 4, 90); } p.moveTo(-140, 120); p.lineTo(140, 120); p.lineTo(110, 140); p.lineTo(-110, 140); p.closePath();
      return (g, t) => { for (let x = -120; x <= 120; x += 40) fgGlow(g, x, 150, 34, '255,190,90', 0.6 + Math.sin(t * 15 + x) * 0.12); }; },   // a chandelier
    (p, r) => { fgRect(p, -200, 0, 400, 30); for (let k = 0; k < 4; k++) { const x = -150 + k * 100; p.moveTo(x - 40, 30); p.quadraticCurveTo(x, 90, x + 40, 30); } },   // vaulting
  ],
  cave: [
    (p, r) => { for (let k = 0; k < 5; k++) fgSpike(p, -160 + k * 75 + r() * 20, 20 + r() * 20, 90 + r() * 140, 0); fgRect(p, -200, 0, 400, 30); return (g, t) => { const ph = (t * 0.6) % 1; fgGlow(g, -10, -200 - ph * 300, 16, '170,240,255', 0.7 * (1 - ph)); }; },   // stalactites, dripping
    (p, r, sw) => { fgRect(p, -200, 0, 400, 30); for (let k = 0; k < 6; k++) { const x = -150 + k * 60, h = 120 + r() * 160; fgStem(p, x, 30, x + sw * 2, -h, 20 * (r() - 0.5), 3); fgStem(p, x + 8, -h * 0.5, x + 40 + sw, -h * 0.5 - 50, 0, 1.6); } },   // hanging roots
    (p, r) => { fgRect(p, -200, 0, 400, 30); for (const [x, h, a] of [[-30, 120, -0.3], [10, 180, 0], [50, 110, 0.35]]) { const c = Math.cos(a), s = Math.sin(a); p.moveTo(x - 16 * c, 30); p.lineTo(x + s * h * 0.8 - 16 * c, 30 - h * 0.8 * c); p.lineTo(x + s * h, 30 - h * c); p.lineTo(x + s * h * 0.8 + 16 * c, 30 - h * 0.8 * c); p.lineTo(x + 16 * c, 30); p.closePath(); } return (g, t) => fgGlow(g, 10, -90, 130, '255,140,220', 0.25 + Math.sin(t * 2.4) * 0.08); },   // a hanging crystal cluster
  ],
  city: [
    (p, r, sw, t) => { for (let k = 0; k < 3; k++) { const y = -60 - k * 30; p.moveTo(-260, y - 40); p.quadraticCurveTo(0, y + 80 + sw * 3, 260, y - 40); p.lineTo(260, y - 36); p.quadraticCurveTo(0, y + 84 + sw * 3, -260, y - 36); p.closePath(); } for (const x of [-60, 30]) { fgEll(p, x, -24 + 3, 10, 7, 0, 0, TAU); p.moveTo(x + 8, -26); p.lineTo(x + 18, -24); p.lineTo(x + 8, -22); } },   // sagging wires, with birds on them
    (p, r) => { fgRect(p, -4, -60, 8, 90); fgRect(p, -110, -150, 220, 90); return (g, t) => { const on = Math.sin(t * 5) > -0.8; g.fillStyle = on ? 'rgba(255,80,180,.5)' : 'rgba(255,80,180,.1)'; g.fillRect(-96, -136, 192, 62); if (on) fgGlow(g, 0, -105, 170, '255,80,180', 0.3); }; },   // a hanging neon sign
  ],
  factory: [
    (p, r, sw) => { for (const x of [-100, 20, 110]) { const h = 160 + r() * 140; for (let y = 30; y > -h; y -= 22) fgEll(p, x + sw * (30 - y) / 200, y, 8, 12, 0, 0, TAU); p.moveTo(x - 12, -h); p.quadraticCurveTo(x - 20, -h - 40, x + 14, -h - 44); p.lineTo(x + 14, -h - 34); p.quadraticCurveTo(x - 8, -h - 30, x - 4, -h); p.closePath(); } },   // chains with hooks
    (p, r) => { for (const x of [-80, 90]) { fgRect(p, x - 3, -120, 6, 150); p.moveTo(x - 40, -120); p.lineTo(x + 40, -120); p.lineTo(x + 20, -150); p.lineTo(x - 20, -150); p.closePath(); } return (g, t) => { for (const x of [-80, 90]) fgGlow(g, x, -128, 110, '255,170,90', 0.4); }; },   // hanging lamps
  ],
  yard: [
    (p, r, sw) => { const x = sw * 3; for (let y = 30; y > -220; y -= 22) fgEll(p, x * (30 - y) / 250, y, 8, 12, 0, 0, TAU); p.moveTo(x - 30, -220); p.quadraticCurveTo(x - 50, -300, x + 20, -310); p.lineTo(x + 22, -290); p.quadraticCurveTo(x - 25, -290, x - 12, -230); p.closePath(); fgRect(p, x - 24, -230, 48, 20); },   // a crane hook
    (p, r, sw) => { for (let k = 0; k < 2; k++) { const y = -40 - k * 40; p.moveTo(-260, y - 30); p.quadraticCurveTo(0, y + 90 + sw * 3, 260, y - 30); p.lineTo(260, y - 25); p.quadraticCurveTo(0, y + 95 + sw * 3, -260, y - 25); p.closePath(); } },   // sagging cables
  ],
  lab: [
    (p, r, sw) => { for (let k = 0; k < 4; k++) { const x = -120 + k * 70; p.moveTo(x - 5, 30); p.bezierCurveTo(x - 30, -60, x + 40 + sw * 3, -120, x + 10, -200 - k * 20); p.lineTo(x + 18, -200 - k * 20); p.bezierCurveTo(x + 48 + sw * 3, -120, x - 22, -60, x + 5, 30); p.closePath(); } },   // hanging cables
    (p, r) => { for (const x of [-90, 80]) { fgRect(p, x - 2, -100, 4, 130); p.moveTo(x - 36, -100); p.lineTo(x + 36, -100); p.lineTo(x + 24, -124); p.lineTo(x - 24, -124); p.closePath(); } return (g, t) => { for (const x of [-90, 80]) fgGlow(g, x, -106, 100, '220,250,255', 0.4); }; },   // hanging lamps
  ],
};
FG.harbor = [
  (p, r) => { fgRect(p, -30, -90, 60, 120); p.moveTo(-40, -90); p.quadraticCurveTo(0, -120, 40, -90); p.closePath(); for (let k = 0; k < 3; k++) { p.moveTo(30, -60 + k * 12); p.bezierCurveTo(90, -40 + k * 12, 140, 0, 190, 20 + k * 4); p.lineTo(190, 26 + k * 4); p.bezierCurveTo(140, 6, 90, -34 + k * 12, 30, -54 + k * 12); p.closePath(); } },   // a bollard with ropes
  (p, r) => { fgRect(p, -150, -110, 120, 140); fgRect(p, -120, -200, 90, 90); for (const x of [40, 110]) { fgEll(p, x, -50, 34, 80, 0, 0, TAU); } return (g, t) => fgGlow(g, -75, -170, 60, '255,200,120', 0.25); },   // crates and barrels
  (p, r, sw) => { fgRect(p, -6, -220, 12, 250); p.moveTo(0, -220); p.lineTo(-90, -40); p.lineTo(90, -40); p.closePath(); fgRing(p, 0, -10 + sw, 36, 24); },   // a net post and a lifebuoy
  (p, r) => { fgRect(p, -8, -200, 16, 200); fgRect(p, -40, -190, 80, 12); p.moveTo(-90, -40); p.quadraticCurveTo(0, 40, 90, -40); p.lineTo(80, -40); p.quadraticCurveTo(0, 20, -80, -40); p.closePath(); fgRing(p, 0, -214, 18, 9); },   // an anchor
];
FG.sky = [
  (p, r) => { fgBlob(p, [[-130, 10, 50], [-60, -20, 70], [30, -30, 80], [120, 0, 60]]); },   // a cloud puff
  (p, r) => { fgRect(p, -40, -260, 80, 290); fgRect(p, -56, -280, 112, 24); fgRect(p, -56, 0, 112, 30); for (let x = -28; x <= 28; x += 18) fgRect(p, x - 3, -250, 6, 240); },   // a broken marble column
  (p, r, sw) => { for (const x of [-60, 60]) { fgStem(p, x, 30, x * 0.4 + sw * 2, -260, 0, 2); } fgEll(p, sw * 2, -320, 70, 80, 0, 0, TAU); fgRect(p, -20 + sw * 2, -244, 40, 30); },   // a balloon, tied down
  (p, r, sw, t) => { fgRect(p, -5, -230, 10, 260); fgRect(p, -40, 0, 80, 30); const a = Math.sin(t * 0.6) * 0.5 + sw * 0.03; p.moveTo(-5, -232); p.lineTo(Math.cos(a) * 90, -240 + Math.sin(a) * 20); p.lineTo(Math.cos(a) * 70, -262 + Math.sin(a) * 20); p.lineTo(Math.cos(a) * 64, -238 + Math.sin(a) * 20); p.lineTo(5, -224); p.closePath();
    for (const k of [-1, 1]) fgStem(p, 0, -180, k * 40, -180, 0, 2); fgEll(p, 0, -240, 10, 10, 0, 0, TAU); fgBlob(p, [[-110, 20, 40], [-60, 5, 50], [60, 10, 46], [120, 22, 34]]); },   // a weathervane in a bank of cloud
];
FG_TOP.harbor = [
  (p, r, sw) => { for (const x of [-80, 60]) { fgStem(p, x, 30, x + sw * 2, -140, 0, 2); fgRect(p, x - 14 + sw * 2, -180, 28, 40); } return (g, t) => { for (const x of [-80, 60]) fgGlow(g, x + 2 * Math.sin(t), -160, 110, '255,200,120', 0.45); }; },   // hanging lanterns
  (p, r, sw) => { for (let k = 0; k < 4; k++) { p.moveTo(-220 + k * 20, 30); p.lineTo(120 + k * 30 + sw * 2, -180 - k * 20); p.lineTo(126 + k * 30 + sw * 2, -176 - k * 20); p.lineTo(-214 + k * 20, 30); p.closePath(); } },   // ship rigging
];
FG_TOP.sky = [
  (p, r, sw) => { fgBlob(p, [[-120, -10, 60], [-30, -30, 80], [70, -15, 70]]); for (let k = 0; k < 5; k++) { const x = -100 + k * 45; fgStem(p, x, -20, x + sw * 2, -150 - (k % 3) * 40, 10, 2.5); } },   // the underside of an island, vines trailing
];
// the colour grade: a soft-light wash, warm or cool to suit the place, lighter at the top than the bottom
function drawGrade(th) {
  const A = ATMO[th]; if (!A || gfxQ() !== 'high') return;
  const g = ctx.createLinearGradient(0, 0, 0, H); g.addColorStop(0, `rgba(${A.grade[0]},0.28)`); g.addColorStop(1, `rgba(${A.grade[1]},0.32)`);
  ctx.save(); ctx.globalCompositeOperation = 'soft-light'; ctx.fillStyle = g; ctx.fillRect(0, 0, W, H); ctx.restore();
}

/* ---------------- lighting ----------------
   Dark places (caves, the city at night, the factory) get a darkness layer with light cut out of it around everything
   bright: you, shots, lasers, slag, lifts, doors, levers, explosions. On high quality those lights also add coloured glow.
   The darkness is drawn small (a third of the screen) and stretched: it is all soft gradients anyway. */
const DARK = { cave: 0.8, city: 0.55, factory: 0.45, harbor: 0.32, yard: 0.12, mine: 0.84, forest: 0.74, castle: 0.78, magma: 0.7, temple: 0.76, abyss: 0.86, manor: 0.82, nightdesert: 0.66 };
const LIGHT = { c: null, g: null };
const rgbOf = hex => { const n = parseInt(hex.slice(1), 16); return `${n >> 16 & 255},${n >> 8 & 255},${n & 255}`; };
function gatherLights(s, t) {
  const out = [], P = s.P, m = 300, add = (x, y, r, col, a) => { if (x > view.x0 - r - m && x < view.x1 + r + m && y > view.y0 - r - m && y < view.y1 + r + m) out.push({ x, y, r, col, a }); };
  add(P.x, P.y - 24, 300, rgbOf(LOOKS.eyes[SAVE.look.eyes] || '#3fe8ff'), 0.32);           // you (and your eyes)
  if (G.burnT > 0) add(P.x, P.y - 30, 260, '255,130,40', Math.min(0.8, G.burnT * 0.6));
  if (G.muzzle > 0) add(P.x + Math.cos(P.aim) * 50, P.y - 30 + Math.sin(P.aim) * 50, 200, '255,220,140', 0.8);
  for (const b of s.bullets) add(b.x, b.y, 80, '255,210,90', 0.55);
  for (const b of s.bolts) if (!b.feather) add(b.x, b.y, b.snow ? 50 : 100, b.snow ? '220,240,255' : '255,60,60', 0.65);
  // a boss's glowing bits light the arena: the drill's lamp and vent, the owl's eyes, the knight's core and eye
  const B = s.boss;
  if (B && B.awake && !B.dead) {
    if (B.ai === 'drill' && B.st !== 'under' && B.st !== 'warn') { const v = s.drillXY(B, -108, -8), l = s.drillXY(B, 30, -92); add(l.x, l.y, 260, '255,240,190', 0.5); if (B.open) add(v.x, v.y, 260, '255,170,70', 0.9); }
    if (B.ai === 'drill' && B.st === 'warn') add(B.x, B.ay, 280, '255,170,70', 0.8);
    if (B.ai === 'owl' && B.st !== 'fall' && B.st !== 'down') add(B.x, B.y - 26, B.st === 'screech' ? 420 : 170, B.st === 'screech' ? '255,240,210' : '255,176,58', B.st === 'screech' ? 0.95 : 0.55);
    if (B.ai === 'owl') for (const px of [B.ax0 + 230, B.ax1 - 230]) add(px, B.ay - 430, 200, '255,210,120', 0.45);
    if (B.ai === 'knight') { const c = s.knightXY(B, -78, -150); add(c.x, c.y, 200, '120,240,255', 0.6); if (B.st === 'stuck') add(B.x + B.face * 6, B.ay - 238, 220, '255,90,40', 0.8); if (B.hp <= B.max / 2 || B.shield <= 0) add(B.x + B.face * 80, B.ay - 160, 220, '255,140,50', 0.5); }
    for (const w of s.waves) if (w.fire) add(w.x, w.y - 20, 160, '255,140,50', 0.7);
    if (B.ai === 'ghost') { for (const l of B.lamps) add(l.x, l.y, l.on > 0 ? 380 : 60, '255,220,150', l.on > 0 ? 0.9 : 0.3); if (B.st !== 'gone') add(B.x, B.y + 10, 120, '255,120,160', 0.3 + B.solid * 0.4); }
    if (B.ai === 'bee' && B.st === 'sip') add(B.x, B.y, 260, '255,210,90', 0.7);
    if (B.ai === 'angler' && B.st !== 'hide') { const L = s.anglerXY(B); add(L.lx, L.ly, B.st === 'charge' ? 420 : B.st === 'flash' ? 900 : 280, '170,240,255', B.st === 'flash' ? 1 : 0.75); if (B.st === 'dazzle') add(B.x + B.face * 110, B.y + 10, 260, '255,140,90', 0.7); }
    if (B.ai === 'angler' && (B.st === 'hide' || B.st === 'eyes')) add(B.x + B.face * 60, B.y - 25, B.st === 'eyes' ? 160 : 80, '255,230,120', 0.6);
    if (B.ai === 'golem') { add(B.gx, B.ay - 470, 300, '255,150,60', 0.6); add(B.gx, B.ay, 380, '255,110,40', 0.6); if (B.open) add(B.gx, B.ay - 330, 480, '255,220,150', 0.95); for (const h of B.hands) if (!h.broke) add(h.x, h.y - 40, h.st === 'stuck' ? 240 : 130, h.st === 'stuck' ? '180,240,255' : '255,130,50', h.st === 'stuck' ? 0.8 : 0.45); }
    if (B.ai === 'idol') { RUNE_XY.forEach(([dx, dy], i) => add(B.cx + dx, B.cy + dy, B.lit === i ? 360 : 150, B.st === 'wrong' ? '255,90,60' : '120,255,220', B.lit === i ? 0.95 : B.st === 'answer' ? 0.5 : 0.25)); add(B.cx, B.cy - 40, 420, '120,220,200', 0.35); if (B.jaw > 0.2) add(B.cx, B.cy + 102, 320, '150,255,230', 0.8 * B.jaw); }
    for (const j of s.junk) if (j.lava) add(j.x, j.y, 140, '255,140,50', 0.7);
  }
  if (s.pet && s.up && s.up.pet) add(s.pet.x - 10, s.pet.y + 6, 240, '255,240,190', 0.45);   // Bolt's little lamp
  if (SAVE.look.hat === 'miner') {
    // the lamp on the miner's helmet: a beam of light out ahead of you
    const f = ANIM.face || 1, a = P.ang || 0, hx = P.x + Math.sin(a) * -40, hy = P.y - Math.cos(a) * 40;
    for (const [d, r, al] of [[30, 120, 0.7], [140, 170, 0.55], [280, 210, 0.42], [430, 240, 0.3]]) add(hx + Math.cos(a) * d * f, hy + Math.sin(a) * d * f + d * 0.05, r, '255,236,190', al);
  }
  for (const p of parts) {
    const u = p.t / p.life;
    if (p.k === 'tb' && p.glow) add(p.x, p.y, p.shape === 'wisps' ? 110 : 80, p.glow, (p.shape === 'wisps' ? 0.3 : 0.35) * (1 - u));
    else if (p.k === 'flame' && p.tr) add(p.x, p.y, 70, '255,140,50', 0.45 * (1 - u));
    else if (p.k === 'ring') add(p.x, p.y, p.r * 4, '255,230,160', 0.7 * (1 - u));
    else if (p.k === 'beam') { for (let k = 0; k <= 4; k++) add(p.x + (p.x1 - p.x) * k / 4, p.y + (p.y1 - p.y) * k / 4, 140, '80,240,255', 0.7 * (1 - u)); }
    else if (p.k === 'slash') add(p.x + Math.cos(p.a) * p.r * 0.6, p.y + Math.sin(p.a) * p.r * 0.6, p.r * 2.2, SLASH[p.w] || SLASH.knife, 0.6 * (1 - u));
  }
  for (const h of s.L.haz) {
    if (h.k === 'molten') for (let x = h.x0 + 60; x < h.x1; x += 140) add(x, h.y, 260, '255,120,40', 0.55);
    else if (h.k === 'laser' && laserOn(h, s.t) > 0) for (let y = h.y0; y <= h.y1; y += 120) add(h.x, y, 130, '255,50,60', 0.5);
  }
  for (const it of s.items) {
    if (it.got) continue;
    if (it.k === 'door' && !it.secret) add(it.x, it.y - 70, 220, '73,240,255', 0.45);
    else if (it.k === 'lever') add(it.x, it.y - (it.shot ? 0 : 30), 120, rgbOf(swc(it.col)), 0.4);
    else if (it.k === 'gear') add(it.x, it.y, 70, '255,210,80', 0.22);
    else if (it.k === 'cog') add(it.x, it.y, 220, '255,210,80', 0.55);
    else if (it.k === 'bp' || it.k === 'key' || it.k === 'gun' || it.k === 'oil') add(it.x, it.y, 120, '160,220,255', 0.4);
    else if (it.k === 'cp' && it.on) add(it.x, it.y - 80, 160, '46,230,166', 0.4);
    else if (it.k === 'beacon') add(it.x, it.y - 30, it.on ? 420 : 60, '255,160,60', it.on ? 0.75 + Math.sin(t * 11 + it.x) * 0.06 : 0.25);
  }
  for (const p of prepLevel(s).props) { const fl = 0.85 + Math.sin(t * 9 + p.ph) * 0.06 + Math.sin(t * 23 + p.ph) * 0.04; if (p.k === 'lantern') add(p.x, p.y - 120, 300, '255,180,90', 0.6 * fl); else if (p.k === 'brazier') add(p.x, p.y - 70, 340, '255,140,50', 0.7 * fl); else if (p.k === 'magvent') add(p.x, p.y - 20, 300, '255,110,40', 0.65 * fl); else if (p.k === 'campfire') add(p.x, p.y - 30, 360, '255,150,60', 0.75 * fl); else if (p.k === 'candle') add(p.x, p.y - 64, 260, '255,200,120', 0.6 * fl); else if (p.k === 'anemone') add(p.x, p.y - 30, 240, '200,140,255', 0.5 + Math.sin(t * 2 + p.ph) * 0.12); else if (p.k === 'runestone') add(p.x, p.y - 50, 260, '120,255,220', 0.5 + Math.sin(t * 1.5 + p.ph) * 0.1); else add(p.x, p.y - 20, 200, '120,255,210', 0.45 + Math.sin(t * 2 + p.ph) * 0.08); }
  for (const z of s.L.zones) if (z.k === 'lift' && (!z.sw || s.swOn(z))) add((z.x0 + z.x1) / 2, z.y1 - 60, 220, '73,200,255', 0.4);
  for (const f of s.foes) if (!f.dead && (f.k === 'drone' || f.k === 'turret' || f.k === 'swooper' || f.boss)) add(f.x, f.y, f.boss ? 260 : 90, '255,80,80', f.boss ? 0.35 : 0.3);
  return out;
}
function drawLighting(s, th, t) {
  if (PR().quality === 'low') return;
  const lights = gatherLights(s, t), dark = Math.min(0.95, (DARK[th] || 0) + wxDark(th) + (s.boss && s.boss.dark ? s.boss.dark * 0.14 : 0)) * (1 - (G.lightning || 0) * 0.85), toS = (x, y) => [(x - cam.x) * cam.z + W / 2, (y - cam.y) * cam.z + H / 2];
  if (dark > 0) {
    const k = 3, cw = Math.ceil(W / k), ch = Math.ceil(H / k);
    if (!LIGHT.c) { LIGHT.c = document.createElement('canvas'); LIGHT.g = LIGHT.c.getContext('2d'); }
    if (LIGHT.c.width !== cw || LIGHT.c.height !== ch) { LIGHT.c.width = cw; LIGHT.c.height = ch; }
    const g = LIGHT.g;
    g.globalCompositeOperation = 'source-over'; g.clearRect(0, 0, cw, ch); g.fillStyle = `rgba(6,3,18,${dark})`; g.fillRect(0, 0, cw, ch);
    g.globalCompositeOperation = 'destination-out';
    for (const l of lights) {
      const [sx, sy] = toS(l.x, l.y), r = l.r * cam.z / k, gr = g.createRadialGradient(sx / k, sy / k, 0, sx / k, sy / k, r);
      gr.addColorStop(0, `rgba(0,0,0,${Math.min(1, l.a * 2.4)})`); gr.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = gr; g.fillRect(sx / k - r, sy / k - r, r * 2, r * 2);
    }
    ctx.drawImage(LIGHT.c, 0, 0, W, H);
  }
  if (PR().quality !== 'high') return;
  // coloured glow, added on top (stronger where it is dark)
  ctx.save(); ctx.globalCompositeOperation = 'lighter';
  const boost = 0.45 + dark * 0.6;
  for (const l of lights) {
    const [sx, sy] = toS(l.x, l.y), r = l.r * cam.z * 0.75, gr = ctx.createRadialGradient(sx, sy, 0, sx, sy, r);
    gr.addColorStop(0, `rgba(${l.col},${l.a * 0.4 * boost})`); gr.addColorStop(1, `rgba(${l.col},0)`);
    ctx.fillStyle = gr; ctx.fillRect(sx - r, sy - r, r * 2, r * 2);
  }
  ctx.restore();
  // a soft vignette
  const vg = ctx.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.45, W / 2, H / 2, Math.max(W, H) * 0.75);
  vg.addColorStop(0, 'rgba(10,5,20,0)'); vg.addColorStop(1, `rgba(10,5,20,${0.22 + dark * 0.2})`); ctx.fillStyle = vg; ctx.fillRect(0, 0, W, H);
}
// speed lines streaking past when you are really moving
// Their strength (SPD.k, 0..1) eases toward what your speed calls for, in quickly and out a little slower, so they never
// pop on or off; turn around and they fade right out before coming back the other way.
const SPD = { k: 0, dir: 1, t: 0 };
function drawSpeedLines(P, t) {
  const dt = clamp(t - SPD.t, 0, 0.1); SPD.t = t;
  const sp = G.mode === 'play' && !G.paused && !calm() ? P.speed || 0 : 0, dir = Math.sign(P.vx) || SPD.dir;
  const want = dir !== SPD.dir ? 0 : clamp((sp - 850) / 900, 0, 1);
  SPD.k += (want - SPD.k) * (1 - Math.exp(-dt * (want > SPD.k ? 4 : 2.5)));
  if (SPD.k < 0.02 && dir !== SPD.dir) SPD.dir = dir;
  if (SPD.k < 0.01) return;
  const k = SPD.k, r = srnd(77), d = SPD.dir;
  ctx.save(); ctx.lineCap = 'round';
  for (let i = 0; i < 18; i++) {
    const y = r() * H, len = (80 + r() * 180) * (0.35 + 0.65 * k), x = W - (((r() * W + t * (1400 + r() * 900)) % (W + len))), a = 0.45 * k * (0.5 + r() * 0.5);
    ctx.strokeStyle = `rgba(255,255,255,${a})`; ctx.lineWidth = 1 + r() * 2;
    ctx.beginPath(); ctx.moveTo(d > 0 ? x : W - x, y); ctx.lineTo(d > 0 ? x + len : W - x - len, y); ctx.stroke();
  }
  ctx.restore();
}
// a gear you pick up flies up into the counter in the corner, which gives a little bump when it lands
const FLY = [];
function drawFlyers(dt) {
  if (!FLY.length) { FLY.r = null; return; }
  // where the counter is: read once per batch of flyers (a layout read every frame stalls the frame)
  if (!FLY.r || FLY.rW !== innerWidth || FLY.rH !== innerHeight) { FLY.r = $('#hudGears').getBoundingClientRect(); FLY.rW = innerWidth; FLY.rH = innerHeight; }
  const r = FLY.r, tx = r.left + 18, ty = r.top + r.height / 2;
  for (let i = FLY.length - 1; i >= 0; i--) {
    const f = FLY[i]; f.t += dt; const u = Math.min(1, f.t / 0.5), e = u * u * (3 - 2 * u);
    const x = f.x + (tx - f.x) * e, y = f.y + (ty - f.y) * e - Math.sin(u * Math.PI) * 80;
    drawGear3D(ctx, x, y, f.a + f.t * 14, 0.5 * (1 - u * 0.4));
    if (u >= 1) { FLY.splice(i, 1); const el = $('#hudGears'); el.classList.remove('bump'); void el.offsetWidth; el.classList.add('bump'); }
  }
}
function drawTargetArrow(s, t) {
  const tg = nearTarget(s, 2200); if (!tg) return;
  const sx = (tg.x - cam.x) * cam.z + W / 2, sy = (tg.y - cam.y) * cam.z + H / 2, m = 46;
  if (sx > m && sx < W - m && sy > m && sy < H - m) return;
  const cx = clamp(sx, m, W - m), cy = clamp(sy, m + 30, H - m), a = Math.atan2(sy - cy, sx - cx) || Math.atan2(sy - H / 2, sx - W / 2), bob = Math.sin(t * 6) * 4;
  ctx.save(); ctx.translate(cx + Math.cos(a) * bob, cy + Math.sin(a) * bob);
  ctx.fillStyle = '#fff'; ctx.strokeStyle = INK; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(0, 0, 20, 0, TAU); ctx.fill(); ctx.stroke();
  ctx.fillStyle = swc(tg.col); ctx.beginPath(); ctx.arc(0, 0, 12, 0, TAU); ctx.fill(); ctx.stroke(); ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(0, 0, 5, 0, TAU); ctx.fill(); ctx.stroke();
  ctx.rotate(a); ctx.fillStyle = '#ffd23f'; ctx.beginPath(); ctx.moveTo(34, 0); ctx.lineTo(22, -9); ctx.lineTo(22, 9); ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.restore();
}
function camUpdate(dt, snap) {
  const s = G.sim, P = s.P, L = s.L;
  const sp = P.speed || 0;
  let zt = Math.min(W, H * 1.9) / (viewH() * 1.6) * (calm() ? 1 : 1 / (1 + clamp((sp - 500) / 1600, 0, 0.35)));
  if (W < 700 || H < 450) zt *= 0.86;
  // stand still and hold W or S for a moment to look up or down (handy for working out a climb)
  const still = P.g && Math.abs(P.gs) < 30 && G.mode === 'play' && !G.paused, up = still && s.inp.up, dn = still && s.inp.down;
  G.lookT = up || dn ? (G.lookT || 0) + dt : 0;
  const want = G.lookT > 0.35 ? (up ? -300 : 240) : 0;
  G.look = snap ? 0 : (G.look || 0) + (want - (G.look || 0)) * (1 - Math.exp(-dt * 4));
  // lean the way you are going; only lean down for real falls, so a hop does not bob the whole screen
  const lookX = clamp(P.vx * 0.32, -260, 260), lookY = clamp(P.vy > 300 ? (P.vy - 300) * 0.16 : P.vy * 0.06, -90, 200);
  cam.tx = P.x + lookX; cam.ty = P.y - 40 + lookY + G.look;
  // co-op: frame both of you (zooming out as you spread apart)
  if (s.P2) { const Q = s.P2; cam.tx = (cam.tx + Q.x) / 2; cam.ty = (cam.ty + Q.y - 40) / 2; zt = Math.min(zt, W / (Math.abs(Q.x - P.x) + 700), H / (Math.abs(Q.y - P.y) + 520)); }
  // a boss fight: frame the whole arena (leaning a little toward you) so you can see what is coming
  // an unshot target nearby: lean toward it and zoom out a little, so you can see what there is to shoot
  const tg = nearTarget(s, 1300);
  if (tg) { const k = 0.45; cam.tx += ((tg.x + P.x) / 2 - cam.tx) * k; cam.ty += ((tg.y + P.y) / 2 - 40 - cam.ty) * k; zt = Math.max(zt * 0.62, Math.min(zt, W / (Math.abs(tg.x - P.x) + 520), H / (Math.abs(tg.y - P.y) + 420))); }
  const B = s.boss;
  if (B && B.awake && !B.dead) { const aw = B.ax1 - B.ax0; zt = Math.min(W / (aw + 160), H / 760); cam.tx = (B.ax0 + B.ax1) / 2 * 0.75 + P.x * 0.25; cam.ty = B.ay - 300; }
  const k = snap ? 1 : 1 - Math.exp(-dt * 6), kz = snap ? 1 : 1 - Math.exp(-dt * 2);
  cam.x += (cam.tx - cam.x) * k; cam.y += (cam.ty - cam.y) * (snap ? 1 : 1 - Math.exp(-dt * 4.5)); cam.z += (zt - cam.z) * kz;
  // keep inside the level
  const hw = W / 2 / cam.z, hh = H / 2 / cam.z;
  cam.x = clamp(cam.x, L.bounds.x0 + hw - 40, L.bounds.x1 - hw + 40);
  cam.y = Math.min(cam.y, L.bottom - hh - 40);
}

/* ---------------- particles ---------------- */
function puff(x, y, o) {
  if (parts.length > (PR().quality === 'low' ? 160 : 420)) return;
  parts.push(Object.assign({ x, y, vx: 0, vy: 0, g: 0, life: 0.6, t: 0, r: 6, col: '#fff', k: 'dot', drag: 0 }, o));
}
function sparks(x, y, n, a, spread, sp, col) {
  if (calm()) n = Math.ceil(n / 3);
  for (let i = 0; i < n; i++) { const aa = a + (Math.random() - 0.5) * spread, v = sp * (0.4 + Math.random() * 0.8); puff(x, y, { vx: Math.cos(aa) * v, vy: Math.sin(aa) * v, g: 1400, life: 0.25 + Math.random() * 0.35, k: 'spark', col: col || (Math.random() < 0.5 ? '#ffd23f' : '#fff6b0'), r: 2 }); }
}
function steam(x, y, n, vx, vy) {
  if (calm()) n = Math.ceil(n / 2);
  for (let i = 0; i < n; i++) puff(x + rand(-6, 6), y + rand(-4, 4), { vx: (vx || 0) + rand(-60, 60), vy: (vy || -40) + rand(-40, 20), life: 0.5 + Math.random() * 0.4, r: 5 + Math.random() * 6, grow: 22, col: 'rgba(235,235,245,', k: 'smoke', drag: 2 });
}
function boom(x, y, big) {
  const n = big ? 26 : 14;
  sparks(x, y, n, -Math.PI / 2, TAU, big ? 700 : 450);
  for (let i = 0; i < (big ? 10 : 5); i++) puff(x, y, { vx: rand(-300, 300), vy: rand(-500, -100), g: 1600, life: 1 + Math.random(), k: 'chunk', r: 3 + Math.random() * 5, rot: rand(0, 6), vr: rand(-12, 12), col: pick(['#4e4a5a', '#8a3a1c', '#6a6478', '#c8602a']) });
  for (let i = 0; i < (big ? 8 : 4); i++) puff(x + rand(-10, 10), y + rand(-10, 10), { vx: rand(-80, 80), vy: rand(-120, -20), life: 0.8 + Math.random() * 0.6, r: 10 + Math.random() * 10, grow: 30, col: 'rgba(60,50,70,', k: 'smoke', drag: 1.5 });
  puff(x, y, { k: 'ring', life: 0.35, r: big ? 80 : 44, col: '#fff6b0' });
  G.flash = Math.max(G.flash, big ? 0.35 : 0.12); shake(big ? 14 : 6);
}
function shake(n) { if (PR().shake && !calm()) G.shake = Math.max(G.shake, n); }
function updParts(dt) {
  for (const p of parts) {
    p.t += dt; p.vy += p.g * dt; if (p.drag) { p.vx *= Math.exp(-p.drag * dt); p.vy *= Math.exp(-p.drag * dt); }
    p.x += p.vx * dt; p.y += p.vy * dt; if (p.vr) p.rot += p.vr * dt;
  }
  for (let i = parts.length - 1; i >= 0; i--) if (parts[i].t >= parts[i].life) parts.splice(i, 1);
}
// a blade's slash: a glowing crescent that sweeps with the swing, brightest at its leading edge, then thins away
const SLASH = { knife: '235,245,255', machete: '255,196,110', sword: '80,225,255' };
function drawSlash(p, u) {
  const rgb = SLASH[p.w] || SLASH.knife, lead = 1 - Math.pow(1 - Math.min(1, u / 0.45), 3), fade = u < 0.45 ? 1 : 1 - (u - 0.45) / 0.55;
  const a0 = p.a - p.dir * 1.6, a1 = a0 + p.dir * 2.7 * lead, at = a0 + (a1 - a0) * Math.max(0, (u - 0.2) / 0.8), ccw = p.dir < 0, big = p.w === 'sword' ? 1.15 : 1;
  ctx.save(); ctx.globalCompositeOperation = 'lighter';
  const n = 12;
  for (let i = 0; i < n; i++) {
    const q0 = i / n, q1 = (i + 1) / n, b0 = at + (a1 - at) * q0, b1 = at + (a1 - at) * q1, th = (0.18 + 0.4 * q1) * big;
    ctx.fillStyle = `rgba(${rgb},${0.55 * q1 * fade})`;
    ctx.beginPath(); ctx.arc(p.x, p.y, p.r, b0, b1, ccw); ctx.arc(p.x, p.y, p.r * (1 - th), b1, b0, !ccw); ctx.closePath(); ctx.fill();
  }
  ctx.lineCap = 'round'; ctx.strokeStyle = `rgba(255,255,255,${0.95 * fade})`; ctx.lineWidth = 3 * big;
  ctx.beginPath(); ctx.arc(p.x, p.y, p.r * 0.98, at + (a1 - at) * 0.45, a1, ccw); ctx.stroke();
  if (p.w === 'sword') { ctx.strokeStyle = `rgba(${rgb},${0.5 * fade})`; ctx.lineWidth = 10; ctx.stroke(); }
  ctx.restore();
}
function drawParts() {
  for (const p of parts) {
    const u = p.t / p.life;
    if (p.k === 'spark') { ctx.strokeStyle = p.col; ctx.globalAlpha = 1 - u; ctx.lineWidth = p.r; ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(p.x - p.vx * 0.02, p.y - p.vy * 0.02); ctx.stroke(); }
    else if (p.k === 'smoke') { ctx.fillStyle = p.col + (0.5 * (1 - u)) + ')'; ctx.beginPath(); ctx.arc(p.x, p.y, p.r + (p.grow || 0) * u, 0, TAU); ctx.fill(); }
    else if (p.k === 'chunk') { ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.rot); ctx.globalAlpha = Math.min(1, (1 - u) * 3); ctx.fillStyle = p.col; ctx.strokeStyle = INK; ctx.lineWidth = 1.5; ctx.fillRect(-p.r, -p.r * 0.6, p.r * 2, p.r * 1.2); ctx.strokeRect(-p.r, -p.r * 0.6, p.r * 2, p.r * 1.2); ctx.restore(); }
    else if (p.k === 'ring') { ctx.strokeStyle = p.col; ctx.globalAlpha = 1 - u; ctx.lineWidth = 6 * (1 - u) + 1; ctx.beginPath(); ctx.arc(p.x, p.y, p.r * (0.3 + u), 0, TAU); ctx.stroke(); }
    else if (p.k === 'text') { ctx.globalAlpha = Math.min(1, (1 - u) * 2); ctx.font = `400 ${p.r}px "Lilita One", sans-serif`; ctx.textAlign = 'center'; ctx.lineWidth = 5; ctx.strokeStyle = INK; ctx.strokeText(p.txt, p.x, p.y); ctx.fillStyle = p.col; ctx.fillText(p.txt, p.x, p.y); ctx.textAlign = 'left'; }
    else if (p.k === 'slash') drawSlash(p, u);
    else if (p.k === 'flame') { const r = p.r * (1 - u * 0.6); ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = (1 - u) * 0.9; const gg = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, r * 1.6); gg.addColorStop(0, u < 0.4 ? 'rgba(255,240,170,1)' : 'rgba(255,170,60,1)'); gg.addColorStop(0.5, 'rgba(255,110,30,.7)'); gg.addColorStop(1, 'rgba(200,40,10,0)'); ctx.fillStyle = gg; ctx.beginPath(); ctx.moveTo(p.x - r, p.y); ctx.quadraticCurveTo(p.x - r * 0.6, p.y - r * 2.2, p.x, p.y - r * 2.6); ctx.quadraticCurveTo(p.x + r * 0.6, p.y - r * 2.2, p.x + r, p.y); ctx.arc(p.x, p.y, r, 0, Math.PI); ctx.fill(); ctx.restore(); }
    else if (p.k === 'leaf') { ctx.save(); ctx.translate(p.x + Math.sin(p.t * 5 + p.rot) * 6, p.y); ctx.rotate(p.rot + p.t * p.vr * 0.3); ctx.scale(Math.cos(p.t * 6 + p.rot), 1); ctx.globalAlpha = Math.min(1, (1 - u) * 3); ctx.fillStyle = p.col; ctx.strokeStyle = INK; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.ellipse(0, 0, p.r * 1.6, p.r * 0.8, 0, 0, TAU); ctx.fill(); ctx.stroke(); ctx.restore(); }
    else if (p.k === 'beam') { ctx.lineCap = 'round'; ctx.globalAlpha = (1 - u) * 0.5; ctx.strokeStyle = p.col; ctx.lineWidth = 16 * (1 - u) + 2; ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(p.x1, p.y1); ctx.stroke(); ctx.globalAlpha = 1 - u; ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 4 * (1 - u) + 1; ctx.stroke(); }
    else if (p.k === 'tb') drawTrailBit(ctx, p.shape, p.x + (p.wob ? Math.sin(p.t * 6 + p.rot) * p.wob : 0), p.y, p.r, u, p.rot + p.t * (p.vr || 0), p.col);
    else if (p.k === 'glint') { ctx.globalAlpha = 1 - u; ctx.fillStyle = p.col; const s = p.r * (1 - u * 0.5); ctx.beginPath(); ctx.moveTo(p.x, p.y - s); ctx.lineTo(p.x + s * 0.25, p.y); ctx.lineTo(p.x, p.y + s); ctx.lineTo(p.x - s * 0.25, p.y); ctx.closePath(); ctx.fill(); ctx.beginPath(); ctx.moveTo(p.x - s, p.y); ctx.lineTo(p.x, p.y + s * 0.25); ctx.lineTo(p.x + s, p.y); ctx.lineTo(p.x, p.y - s * 0.25); ctx.fill(); }
    else { ctx.globalAlpha = 1 - u; ctx.fillStyle = p.col; ctx.beginPath(); ctx.arc(p.x, p.y, p.r * (1 - u * 0.5), 0, TAU); ctx.fill(); }
    ctx.globalAlpha = 1;
  }
}

/* ---------------- what the sim's events look and sound like ---------------- */
// was that hit from a blade? (blades get a tiny freeze on impact, so they feel heavy)
const meleeHit = () => { const s = G.sim, w = s && WEAPONS[s.P.gun]; return !!(w && w.melee && s.P.swingT > 0); };
function handleEvents(s) {
  const P = s.P;
  for (const e of s.ev) {
    animEvent(e, s);
    switch (e.k) {
      case 'jump': SFX.jump(); steam(e.x, e.y, 5, 0, 30); if (e.flip !== 'none') SFX.flip(e.flip === 'back' || e.chain === 2); break;
      case 'bounce': SFX.jump(); break;
      case 'boom': SFX.rocketBoom(); boom(e.x, e.y, true); puff(e.x, e.y, { k: 'ring', life: 0.4, r: e.r * 0.9, col: '#ffb03a' }); for (let i = 0; i < 14; i++) puff(e.x, e.y, { vx: rand(-260, 260), vy: rand(-300, 60), life: 0.5 + Math.random() * 0.4, r: 8 + Math.random() * 10, k: 'flame', drag: 2.5 }); rumble(300, 1); break;
      case 'cog': { SFX.bp(); setTimeout(() => SFX.buy(), 120); G.flash = 0.25; sparks(e.x, e.y, 20, -Math.PI / 2, 3, 480, '#ffd23f'); const n = [0, 1, 2].filter(k => s.stats.cogs & (1 << k)).length; puff(e.x, e.y - 40, { k: 'text', txt: 'GOLDEN COG ' + n + '/' + s.stats.cogsTotal, r: 26, col: '#ffd23f', life: 1.8, vy: -40 }); syncHud(true); break; }
      case 'alert': SFX.alert && SFX.alert(); break;
      case 'sus': SFX.sus && SFX.sus(); break;
      case 'ropefling': SFX.dash && SFX.dash(); for (let i = 0; i < 10 * e.power; i++) puff(e.x, e.y, { vx: -e.vx * rand(0.05, 0.2) + rand(-40, 40), vy: -e.vy * rand(0.05, 0.2) + rand(-40, 40), life: 0.4, r: 3, grow: 12, col: 'rgba(255,255,255,', k: 'smoke', drag: 3 }); if (e.power > 0.6) shake(3); break;
      case 'flamejump': SFX.flamejump(); for (let i = 0; i < 10; i++) puff(e.x + rand(-14, 14), e.y, { vx: rand(-90, 90), vy: rand(40, 200), life: 0.4, r: rand(4, 8), grow: -8, col: i % 2 ? '#ffd23f' : '#ff6a1e', drag: 3 }); break;
      case 'dive': SFX.dive(); break;
      case 'flamestomp': SFX.flamestomp(); shake(8); sparks(e.x, e.y, 18, -Math.PI / 2, 2.6, 520, e.fire ? '#ff8a2e' : '#fff4e2'); for (let i = 0; i < 16; i++) { const d = i % 2 ? 1 : -1; puff(e.x + d * rand(10, 120), e.y - 6, { vx: d * rand(120, 380), vy: rand(-180, -40), life: 0.5, r: rand(6, 12), grow: -10, col: e.fire ? (i % 3 ? '#ff6a1e' : '#ffd23f') : (i % 3 ? '#c8b89a' : '#fff4e2'), drag: 3 }); } break;   // (Cinder's is fire; Rusty's is dust)
      case 'pop2': puff(e.x, e.y, { vx: 0, vy: -40, life: 0.6, r: 18, grow: 30, col: 'rgba(255,255,255,', k: 'smoke', drag: 2 }); break;
      case 'gotgun': SFX.bp(); SAVE.guns[e.w] = true; carry(e.w); saveGame(); G.flash = 0.25; puff(e.x, e.y - 30, { k: 'text', txt: 'PISTOL!', r: 30, col: '#ffd23f', life: 1.6, vy: -40 }); hint(IN.touchMode ? 'You found a pistol! Drag the FIRE stick to aim and shoot.' : 'You found a pistol! Arrow keys aim (8 ways), J shoots. The mouse works too.', 4); syncGunbar(true); break;
      case 'walljump': SFX.walljump(); steam(e.x, e.y, 6, -P.wall.side * 30, 0); sparks(e.x, e.y, 5, Math.atan2(0, P.vx > 0 ? 1 : -1) + Math.PI, 1, 200); break;
      case 'land': SFX.land(e.v); if (e.v > 500) steam(e.x, e.y, e.v > 1000 ? 10 : 4, 0, -20); if (e.v > 1000) shake(5);
        if (e.v > 260 && !calm() && (G.level.theme === 'autumn' || G.level.theme === 'meadow' || G.level.theme === 'sky' || G.level.theme === 'blossom')) for (let i = 0; i < Math.min(12, e.v / 60); i++) puff(e.x + rand(-20, 20), e.y - 4, { vx: rand(-160, 160), vy: rand(-320, -120), g: 380, drag: 1.4, life: 1.2 + Math.random(), r: 4 + Math.random() * 2, k: 'leaf', rot: rand(0, 6), vr: rand(-8, 8), col: G.level.theme === 'autumn' || G.level.theme === 'blossom' ? pick(THEMES[G.level.theme].leaves) : pick(['#5cc84c', '#8ade6a', '#3fae5a']) });
        if (e.v > 420 && !calm()) { const d = DUST[G.level.theme] || '200,190,170', n = Math.min(10, (e.v / 140) | 0); for (let i = 0; i < n; i++) { const sd = i % 2 ? 1 : -1; puff(e.x + sd * 8, e.y - 4, { vx: sd * (120 + Math.random() * 220), vy: -20 - Math.random() * 60, life: 0.5 + Math.random() * 0.3, r: 4 + Math.random() * 4, grow: 16, col: `rgba(${d},`, k: 'smoke', drag: 3 }); } }
        break;
      case 'splash': { const z = waterAt(s, e.x); if (z) poke(z, e.x, e.out ? -e.v * 0.25 : e.v * (e.shot ? 0.6 : 0.35)); if (e.shot) { for (let i = 0; i < 7; i++) puff(e.x, e.y - 2, { vx: rand(-90, 90), vy: rand(-320, -140), g: 1200, life: 0.5, r: 2 + Math.random() * 2, col: 'rgba(220,240,255,.9)' }); puff(e.x, e.y, { k: 'ring', r: 10, life: 0.35, col: 'rgba(230,245,255,.9)' }); SFX.splash && SFX.splash(90); break; } SFX.splash(e.v); const n = Math.min(22, 6 + (e.v / 50) | 0);
        for (let i = 0; i < n; i++) { const a = -Math.PI / 2 + (Math.random() - 0.5) * 1.6, v = 160 + Math.random() * e.v * 0.6; puff(e.x + rand(-14, 14), e.y, { vx: Math.cos(a) * v, vy: Math.sin(a) * v, g: 1800, life: 0.5 + Math.random() * 0.4, r: 2 + Math.random() * 3, col: 'rgba(220,240,255,.9)' }); }
        puff(e.x, e.y, { k: 'ring', life: 0.45, r: 26, col: 'rgba(230,245,255,.9)' }); break; }
      case 'wade': { const z = waterAt(s, e.x); if (z) poke(z, e.x, 40); if (Math.random() < 0.5) SFX.wade(); for (let i = 0; i < 4; i++) puff(e.x - Math.sign(e.v) * 10, e.y, { vx: -Math.sign(e.v) * (60 + Math.random() * 120), vy: -120 - Math.random() * 160, g: 1600, life: 0.35, r: 2 + Math.random() * 2, col: 'rgba(220,240,255,.85)' }); break; }
      case 'stroke': SFX.bloop(); for (let i = 0; i < 5; i++) puff(e.x + rand(-10, 10), e.y + rand(-5, 15), { vx: rand(-20, 20), vy: -60 - Math.random() * 80, g: -120, life: 0.8, r: 2 + Math.random() * 3, col: 'rgba(230,250,255,.7)' }); break;
      case 'beacon': SFX.oil(); SFX.gate(); puff(e.x, e.y - 30, { k: 'ring', life: 0.5, r: 50, col: '#ffb03a' }); for (let i = 0; i < 12; i++) puff(e.x, e.y - 30, { vx: rand(-80, 80), vy: rand(-260, -80), g: -40, life: 0.8 + Math.random() * 0.6, r: 2 + Math.random() * 2, col: Math.random() < 0.5 ? '#ffd23f' : '#ff8a3a' }); break;
      case 'slide': SFX.slide(); steam(e.x, e.y, 6, 0, -20); break;
      case 'bump': SFX.bump(); sparks(e.x, e.y, 6, Math.PI, 1.5, 250); shake(4); break;
      case 'shot': SFX[e.w](); G.muzzle = 0.06; if (e.w === 'deagle' || e.w === 'repeater') { shake(e.w === 'repeater' ? 7 : 5); steam(e.x, e.y, 3, Math.cos(e.a) * 120, Math.sin(e.a) * 120); }
        puff(e.x, e.y, { k: 'chunk', vx: -Math.cos(e.a) * 80 + rand(-40, 40), vy: -220, g: 1500, life: 0.6, r: 1.6, rot: 0, vr: 20, col: '#ffd23f' }); break;
      case 'swap': SFX.swap(); syncGunbar(true); break;
      case 'shieldbreak': SFX.shieldbreak(); shake(4); sparks(e.x, e.y, 14, e.face > 0 ? 0 : Math.PI, 1.6, 420, '#cfe6f6'); for (let i = 0; i < 5; i++) puff(e.x, e.y + rand(-20, 20), { k: 'chunk', vx: e.face * rand(60, 240), vy: rand(-380, -120), g: 1500, life: 0.9, r: 3, rot: rand(0, 6), vr: rand(-12, 12), col: '#aabed7' }); break;
      case 'reload': SFX.reload(); break;
      case 'reloaded': SFX.reloaded(); if (e.w === G.sim.P.gun) puff(e.x, e.y - 70, { k: 'text', txt: 'RELOADED', r: 14, col: '#ffd23f', life: 0.7, vy: -50 }); break;
      case 'swing': {
        if (e.w === 'fists' || e.w === 'kungfu') { const fire = e.w === 'fists'; SFX.punch(); for (let i = 0; i < 4; i++) puff(e.x + Math.cos(e.a) * e.reach * 0.8, e.y + Math.sin(e.a) * e.reach * 0.8, { vx: Math.cos(e.a) * rand(80, 220) + rand(-40, 40), vy: Math.sin(e.a) * rand(80, 220) - rand(20, 80), life: 0.25, r: rand(4, 7), grow: -10, col: fire ? (i % 2 ? '#ffd23f' : '#ff6a1e') : (i % 2 ? '#fff4e2' : '#c8b89a'), drag: 4 }); break; }
        SFX.swing(); const dir = Math.cos(e.a) >= 0 ? 1 : -1;
        puff(e.x, e.y, { k: 'slash', a: e.a, r: e.reach, dir, w: e.w, life: e.w === 'knife' ? 0.2 : 0.28 });
        if (e.w === 'sword' && !calm()) for (let i = 0; i < 7; i++) { const a = e.a - dir * 1.6 + dir * 2.7 * Math.random(), v = 200 + Math.random() * 260; puff(e.x + Math.cos(a) * e.reach, e.y + Math.sin(a) * e.reach, { vx: Math.cos(a + dir * Math.PI / 2) * v, vy: Math.sin(a + dir * Math.PI / 2) * v, g: 600, life: 0.3 + Math.random() * 0.2, k: 'spark', col: Math.random() < 0.5 ? '#9ff4ff' : '#ffffff', r: 2 }); }
        break;
      }
      case 'beam': puff(e.x0, e.y0, { k: 'beam', x1: e.x1, y1: e.y1, life: 0.16, r: 1, col: '#49f0ff' }); shake(3); break;
      case 'deflect': SFX.ping(); break;
      case 'grab': SFX.grab(); break;
      case 'ledge': SFX.grab(); break;
      case 'mantle': SFX.jump(); break;
      case 'grapple': SFX.zip(); sparks(e.x, e.y, 6, Math.PI / 2, 2, 220, '#fff'); break;
      case 'grapplemiss': SFX.empty(); hint('No hook point in reach.', 1); break;
      case 'dash': SFX.dash(); shake(3); puff(e.x, e.y - 20, { k: 'ring', life: 0.3, r: 34, col: '#49f0ff' });
        for (let i = 0; i < 10; i++) puff(e.x - e.dx * i * 8, e.y - 20 - e.dy * i * 8, { vx: -e.dx * 200 + rand(-40, 40), vy: -e.dy * 200 + rand(-40, 40), life: 0.35, r: 6 - i * 0.4, grow: 6, col: 'rgba(120,240,255,', k: 'smoke', drag: 3 });
        break;
      case 'key': SFX.bp(); puff(e.x, e.y - 30, { k: 'text', txt: 'KEY!', r: 30, col: '#ffd23f', life: 1.2, vy: -50 }); hint('Got a key: its door will open for you.', 2); break;
      case 'crumble': SFX.bump(); for (let i = 0; i < 6; i++) puff(e.x + rand(-e.w / 2, e.w / 2), e.y + 8, { vx: rand(-60, 60), vy: rand(-80, 40), g: 1600, life: 0.9, k: 'chunk', r: 3 + Math.random() * 4, rot: rand(0, 6), vr: rand(-10, 10), col: '#a89a8a' }); break;
      case 'wrong': SFX.deny(); shake(4); hint('Wrong order! The levers reset. Check the symbols on the door.', 2.5); break;
      case 'solved': SFX.buy(); hint('Combination accepted!', 1.5); break;
      case 'spark': sparks(e.x, e.y, 4, e.a, 1.4, 220); break;
      case 'ping': SFX.ping(); sparks(e.x, e.y, 7, e.a, 1.2, 380, '#fff'); break;
      case 'hit': SFX.hit(); sparks(e.x, e.y, 5, e.a + Math.PI, 1.6, 260); if (meleeHit()) { G.hitstop = Math.max(G.hitstop || 0, 0.05); puff(e.x, e.y, { k: 'ring', life: 0.2, r: 30, col: '#ffffff' }); shake(3); } break;
      case 'kill': if (meleeHit()) G.hitstop = Math.max(G.hitstop || 0, 0.08); SFX.kill(e.foe === 'mech'); boom(e.x, e.y, e.foe === 'mech'); if (e.foe === 'mech') { G.slowmo = 0.5; hint('Mech scrapped!', 2); } break;
      case 'gear': SFX.gear(); for (let i = 0; i < 3; i++) puff(e.x + rand(-12, 12), e.y + rand(-12, 12), { k: 'glint', life: 0.4, r: 10, col: '#fff6b0', vy: -40 });
        FLY.push({ x: (e.x - cam.x) * cam.z + W / 2, y: (e.y - cam.y) * cam.z + H / 2, t: 0, a: Math.random() * 6 }); break;
      case 'relic': SFX.bp(); setTimeout(() => SFX.buy(), 150); puff(e.x, e.y - 30, { k: 'text', txt: 'RELIC!', r: 30, col: '#ffd23f', life: 1.8, vy: -40 }); G.flash = 0.35; sparks(e.x, e.y, 24, -Math.PI / 2, 3, 520); hint('A relic! Take it back through the door for the museum.', 3); break;
      case 'bp': SFX.bp(); puff(e.x, e.y - 30, { k: 'text', txt: 'BLUEPRINT!', r: 30, col: '#7fd8ff', life: 1.6, vy: -40 }); G.flash = 0.25; hint('A blueprint! New pants can be made in the Scrapyard Shop.', 3); break;
      case 'oil': SFX.oil(); puff(e.x, e.y - 20, { k: 'text', txt: '+1', r: 26, col: '#ffb066', life: 1, vy: -60 }); syncHud(true); break;
      case 'ammo': SFX.ammo(); puff(e.x, e.y - 20, { k: 'text', txt: e.any ? 'AMMO' : '+ammo (no guns yet)', r: e.any ? 24 : 16, col: '#ffd23f', life: 1, vy: -60 }); syncGunbar(true); break;
      case 'cp': SFX.cp(); puff(e.x, e.y - 120, { k: 'text', txt: 'CHECKPOINT', r: 24, col: '#2ee6a6', life: 1.4, vy: -40 }); sparks(e.x, e.y - 110, 10, -Math.PI / 2, 2, 300, '#2ee6a6'); break;
      case 'hurt': if (e.why === 'molten') { SFX.hurt(); SFX.sizzle(); shake(7); G.burnT = 1.6; steam(e.x, e.y, 10, 0, -140); syncHud(true); rumble(220, 0.9); break; }
        SFX.hurt(); shake(9); G.hurtT = 0.4; sparks(e.x, e.y, 10, -Math.PI / 2, TAU, 380); syncHud(true); rumble(180, 0.8); break;
      case 'die': SFX.die(); boom(e.x, e.y, true); syncHud(true); rumble(450, 1); break;
      case 'fall': SFX.fall(); syncHud(true); break;
      case 'laser': SFX.laser(); break;
      case 'track': SFX.track(); break;
      case 'zap': SFX.zap(); sparks(e.x, e.y, 4, -Math.PI / 2, TAU, 200, '#ff6b6b'); break;
      case 'clang': SFX.clang(); sparks(e.x, e.y, 8, -Math.PI / 2, 2, 300); break;
      case 'mturn': SFX.mturn(); break;
      case 'gate': SFX.gate(); shake(e.quiet ? 3 : 6); if (!e.quiet) hint('The shutter is open!', 2); break;
      case 'lever': SFX.swap(); SFX.click(); sparks(e.x, e.y - (e.shot ? 0 : 30), 6, -Math.PI / 2, 2, 260, e.on ? '#2ee6a6' : '#ff6b6b'); if (e.time) hint(`Go! ${e.time} seconds before it shuts.`, 1.6); break;
      case 'sizzle': SFX.sizzle(); steam(e.x, e.y, 12, 0, -120); sparks(e.x, e.y, 10, -Math.PI / 2, 1.2, 500, '#ff8a2e'); break;
      case 'respawn': cam.x = P.x; cam.y = P.y; syncHud(true); syncGunbar(true); break;
      case 'win': SFX.win(); break;
      case 'spring': SFX.spring(); steam(e.x, e.y - 20, 4, 0, -30); break;
      case 'locked': SFX.deny(); hint(G.sim.items.find(i => i.id === e.id).sub ? 'Locked: ' + G.sim.items.find(i => i.id === e.id).sub : 'Locked', 2); break;
      case 'enterdoor': break;
      case 'bosswake': SFX.roar(); shake(10); hint(''); MUS.busy = 1; syncBossBar(); if (!calm()) G.bossIntro = { t: 0, name: e.name, title: (BOSSES[e.foe] || {}).title || '', foe: e.foe }; break;
      case 'bosshit': SFX.hit(); SFX.clang(); G.flash = Math.max(G.flash, 0.12); sparks(e.x, e.y, e.crit ? 18 : 12, -Math.PI / 2, TAU, e.crit ? 520 : 420, e.crit ? '#fff6b0' : null); puff(e.x, e.y - 30, { k: 'text', txt: '-' + e.dmg + (e.crit ? '!' : ''), r: e.crit ? 32 : 26, col: e.crit ? '#ff8a5f' : '#ffd23f', life: 0.8, vy: -80 }); if (e.crit) { puff(e.x, e.y, { k: 'ring', life: 0.3, r: 30, col: '#fff6b0' }); shake(4); } break;
      case 'bossdown': SFX.kill(true); boom(e.x, e.y, true); setTimeout(() => boom(e.x + 60, e.y - 40, true), 250); setTimeout(() => boom(e.x - 50, e.y + 20, true), 500); G.slowmo = 1.2; hint('Boss down! The exit is open.', 3); break;
      case 'shutter': SFX.gate(); shake(8); break;
      case 'rev': SFX.rev(); break;
      case 'standoff': hint('…', 1); for (const [f, d] of [[392, 0], [523, 0.18], [440, 0.42], [330, 0.7]]) tone(f, 0.35, 'sine', 0.05, 1, d, 0.5); break;
      case 'draw': SFX.alert && SFX.alert(); puff(e.x, e.y, { k: 'text', txt: 'DRAW!', r: 46, col: '#ff4f5f', life: 0.8, vy: -30 }); G.flash = Math.max(G.flash, 0.12); break;
      case 'gunshot': SFX.deagle(); shake(5); sparks(e.x, e.y, 10, 0, TAU, 360, '#fff2b0'); break;
      case 'hatoff': SFX.clang(); puff(e.x, e.y, { k: 'text', txt: 'TOO SLOW, PARTNER!', r: 26, col: '#ffd23f', life: 1.4, vy: -50 }); G.flash = Math.max(G.flash, 0.2); break;
      case 'neigh': SFX.roar(); break;
      case 'lampon': SFX.cp(); puff(e.x, e.y, { k: 'ring', life: 0.4, r: 50, col: '#ffe6a0' }); break;
      case 'snuff': SFX.sizzle(); steam(e.x, e.y - 10, 4, 0, -40); hint('He blew a lamp out!', 1.2); break;
      case 'vanish': SFX.secret(); for (let i = 0; i < 6; i++) puff(e.x + rand(-30, 30), e.y + rand(-40, 40), { vx: rand(-40, 40), vy: rand(-60, -10), life: 0.6, r: 10, grow: 20, col: 'rgba(200,190,255,', k: 'smoke', drag: 2 }); break;
      case 'dunk': SFX.bp(); puff(e.x, e.y - 80, { k: 'text', txt: 'DUNK!', r: 36, col: '#49a6ff', life: 1.2, vy: -50 }); G.flash = Math.max(G.flash, 0.2); break;
      case 'smash': SFX.clang(); for (let i = 0; i < 6; i++) puff(e.x, e.y - 4, { vx: rand(-220, 220), vy: rand(-320, -100), g: 1500, life: 0.7, k: 'chunk', r: 2 + Math.random() * 3, rot: rand(0, 6), vr: rand(-14, 14), col: '#f2f0f8' }); break;
      case 'podhit': SFX.bloop && SFX.bloop(); sparks(e.x, e.y, 5, -Math.PI / 2, TAU, 240, '#ffd860'); break;
      case 'podpop': SFX.splash && SFX.splash(160); for (let i = 0; i < 10; i++) puff(e.x, e.y, { vx: rand(-240, 240), vy: rand(-360, -60), g: 1300, life: 0.8, r: 3 + Math.random() * 3, col: '#ffbe30' }); puff(e.x, e.y - 30, { k: 'text', txt: 'POP!', r: 26, col: '#ffd23f', life: 0.9, vy: -60 }); break;
      case 'honeysplash': SFX.bloop && SFX.bloop(); for (let i = 0; i < 6; i++) puff(e.x, e.y - 4, { vx: rand(-160, 160), vy: rand(-260, -80), g: 1300, life: 0.6, r: 3, col: '#ffbe30' }); break;
      case 'sip': SFX.bloop && SFX.bloop(); hint('She is drinking! Burst the honey pods!', 1.6); break;
      case 'heal': SFX.oil && SFX.oil(); puff(e.x, e.y, { k: 'text', txt: '+3', r: 28, col: '#7aff8a', life: 1, vy: -60 }); break;
      case 'flashbang': SFX.zap(); G.flash = Math.max(G.flash, 0.6); shake(6); break;
      case 'gasp': SFX.bloop && SFX.bloop(); for (let i = 0; i < 5; i++) puff(e.x + rand(-10, 10), e.y, { vx: rand(-20, 20), vy: rand(-90, -40), life: 0.6, r: 3, col: 'rgba(220,250,255,.9)' }); break;
      case 'zipon': SFX.zip && SFX.zip(); break;
      case 'zipoff': SFX.jump(); break;
      case 'cannonin': SFX.bloop && SFX.bloop(); break;
      case 'cannon': SFX.rocketBoom ? SFX.rocketBoom() : SFX.crash(); shake(6); for (let i = 0; i < 8; i++) puff(e.x, e.y, { vx: Math.cos(e.a) * rand(100, 300) + rand(-60, 60), vy: Math.sin(e.a) * rand(100, 300) + rand(-60, 60), life: 0.6, r: 8, grow: 22, col: 'rgba(230,230,240,', k: 'smoke', drag: 2 }); break;
      case 'bouldersmash': for (let i = 0; i < 14; i++) puff(e.x, e.y, { vx: rand(-400, 400), vy: rand(-600, -150), g: 1600, life: 1.1, k: 'chunk', r: 4 + Math.random() * 6, rot: rand(0, 6), vr: rand(-12, 12), col: pick(['#7a6a5a', '#5a4a3a', '#9a8a7a']) }); break;
      case 'lavarise': SFX.roar(); shake(8); hint('The lava is RISING! Climb!', 2.5); break;
      case 'ambush': SFX.alert && SFX.alert(); break;
      case 'boing': SFX.spring(); if (e.big) { shake(5); puff(e.x, e.y - 40, { k: 'text', txt: 'BONK!', r: 30, col: '#ffd23f', life: 0.9, vy: -60 }); } break;
      case 'rideon': SFX.rev(); hint(e.kind === 'raft' ? 'Lava raft! JUMP the gaps!' : e.kind === 'coaster' ? 'Wheee! JUMP the gaps!' : e.kind === 'board' ? 'Sandboard! Downhill is fast. JUMP off the lips!' : e.kind === 'bumper' ? 'Bumper car! Ram them hard!' : 'Minecart! JUMP the gaps!', 1.6); break;
      case 'rideoff': SFX.land && SFX.land(600); steam(e.x, e.y + 10, 6, 0, -40); break;
      case 'petzap': SFX.zap(); puff(e.x0, e.y0, { k: 'beam', x1: e.x1, y1: e.y1, life: 0.18, col: 'rgba(120,255,255,1)' }); sparks(e.x1, e.y1, 6, -Math.PI / 2, TAU, 300, '#7affff'); break;
      case 'roar': SFX.roar(); shake(12); rumble(500, 0.8); break;
      case 'crystalhit': SFX.clang(); sparks(e.x, e.y, 8, -Math.PI / 2, TAU, 360, '#bff8ff'); break;
      case 'crystalbreak': SFX.crash(); G.flash = Math.max(G.flash, 0.2); for (let i = 0; i < 12; i++) puff(e.x, e.y, { vx: rand(-360, 360), vy: rand(-520, -120), g: 1500, life: 1, k: 'chunk', r: 3 + Math.random() * 4, rot: rand(0, 6), vr: rand(-14, 14), col: pick(['#bff8ff', '#6ac8e8', '#ffffff']) }); puff(e.x, e.y - 50, { k: 'text', txt: 'CRYSTAL CRACKED!', r: 26, col: '#bff8ff', life: 1.3, vy: -50 }); break;
      case 'chestopen': SFX.crash(); boom(e.x, e.y, true); puff(e.x, e.y - 120, { k: 'text', txt: 'THE CORE!', r: 34, col: '#ffd23f', life: 1.6, vy: -40 }); break;
      case 'regrow': SFX.mturn(); break;
      case 'lavasplash': SFX.sizzle(); for (let i = 0; i < 6; i++) puff(e.x, e.y - 4, { vx: rand(-200, 200), vy: rand(-380, -120), g: 1400, life: 0.6, r: 3, col: '#ffb03a' }); for (let i = 0; i < 3; i++) puff(e.x + rand(-14, 14), e.y - 6, { vx: 0, vy: -60, life: 0.5, r: 8, k: 'flame', drag: 2 }); break;
      case 'watersplash': SFX.splash && SFX.splash(120); for (let i = 0; i < 8; i++) puff(e.x, e.y - 4, { vx: rand(-200, 200), vy: rand(-380, -120), g: 1300, life: 0.6, r: 2.5, col: 'rgba(200,250,240,.9)' }); break;
      case 'spit': SFX.bloop && SFX.bloop(); break;
      case 'rune': tone([523, 659, 784][e.i], 0.5, 'sine', 0.08, 1, 0, 0.5); puff(e.x, e.y, { k: 'ring', life: 0.5, r: 40, col: '#bffff0' }); break;
      case 'answer': SFX.cp(); break;
      case 'runestrike': SFX.deny(); shake(4); puff(e.x, e.y, { k: 'ring', life: 0.4, r: 36, col: '#ff5a4a' }); break;
      case 'runeok': tone([523, 659, 784][e.i] * 2, 0.3, 'triangle', 0.07, 1, 0, 0.4); puff(e.x, e.y, { k: 'ring', life: 0.4, r: 36, col: '#7aff8a' }); break;
      case 'runebad': SFX.deny(); SFX.crash(); shake(14); rumble(600, 0.8); G.flash = Math.max(G.flash, 0.15); break;
      case 'jaw': SFX.slam(1); shake(8); puff(e.x, e.y - 80, { k: 'text', txt: 'IT OPENS!', r: 32, col: '#7affe0', life: 1.4, vy: -40 }); break;
      case 'dig': SFX.crash(); shake(8); steam(e.x, e.y - 6, 14, 0, -60); for (let i = 0; i < 8; i++) puff(e.x + rand(-60, 60), e.y - 6, { vx: rand(-260, 260), vy: rand(-520, -200), g: 1600, life: 0.9, k: 'chunk', r: 3 + Math.random() * 4, rot: rand(0, 6), vr: rand(-12, 12), col: pick(['#5a4434', '#3a2a20', '#6a6478']) }); break;
      case 'rumble': SFX.mturn(); shake(6); rumble(400, 0.5); break;
      case 'erupt': SFX.crash(); boom(e.x, e.y - 20, true); shake(18); rumble(300, 1); break;
      case 'vent': SFX.sizzle(); for (let i = 0; i < 3; i++) steam(e.x, e.y, 5, e.dir * 140, -80); break;
      case 'rockfall': SFX.bump(); shake(4); for (let i = 0; i < 5; i++) puff(e.x, e.y - 6, { vx: rand(-200, 200), vy: rand(-360, -120), g: 1600, life: 0.7, k: 'chunk', r: 2 + Math.random() * 4, rot: rand(0, 6), vr: rand(-12, 12), col: pick(['#5a4434', '#6a6478']) }); break;
      case 'screech': SFX.roar(); shake(8); G.flash = Math.max(G.flash, 0.08); break;
      case 'glint': SFX.track(); puff(e.x, e.y, { k: 'glint', r: 26, col: '#fff6d0', life: 0.45 }); break;
      case 'swoop': SFX.dash && SFX.dash(); break;
      case 'feathers': SFX.swing(); break;
      case 'blind': SFX.crash(); G.flash = Math.max(G.flash, 0.3); sparks(e.x, e.y - 26, 24, -Math.PI / 2, TAU, 520, '#fff6d0'); puff(e.x, e.y - 90, { k: 'text', txt: 'BLINDED!', r: 32, col: '#ffd23f', life: 1.4, vy: -50 }); shake(10); break;
      case 'turn': SFX.mturn(); break;
      case 'swish': SFX.swing(); shake(3); break;
      case 'visor': SFX.clang(); sparks(e.x, e.y - 20, 6, -Math.PI / 2, 1.2, 260, '#fff'); break;
      case 'shieldhit': SFX.clang(); sparks(e.x, e.y, 5, -Math.PI / 2, TAU, 300, '#ffc93a'); break;
      case 'shieldbreak': SFX.crash(); boom(e.x, e.y, false); shake(12); for (let i = 0; i < 8; i++) puff(e.x, e.y, { vx: rand(-360, 360), vy: rand(-520, -160), g: 1600, life: 1.2, k: 'chunk', r: 5 + Math.random() * 6, rot: rand(0, 6), vr: rand(-12, 12), col: pick(['#2a4ab0', '#ffc93a', '#3a5ac8']) }); puff(e.x, e.y - 60, { k: 'text', txt: 'SHIELD BROKEN!', r: 30, col: '#ffd23f', life: 1.6, vy: -50 }); break;
      case 'crash': SFX.crash(); shake(14); boom(e.x, e.y, false); rumble(200, 0.7); break;
      case 'hop': SFX.jump(); break;
      case 'pound': SFX.slam(1); shake(12); rumble(160, 0.6); steam(e.x, e.y - 10, 10, 0, -40); break;
      case 'drop': SFX.drop(); break;
      case 'thud': SFX.bump(); break;
      case 'aim': SFX.track(); break;
      case 'slam': SFX.slam(1); shake(9); sparks(e.x, e.y - 4, 10, -Math.PI / 2, 2.4, 380); break;
      case 'lower': SFX.mturn(); break;
      case 'summon': SFX.laser(); hint('Drones incoming!', 1.5); break;
    }
  }
  s.ev.length = 0;
}

/* ---------------- drawing the world ---------------- */
/* ---------------- the town changing from one place to another ----------------
   G.hubX = { lvl, t0, dur }: the place the town was (its level object). For dur seconds the old place is drawn again
   into a canvas of its own and laid over the new one, fading out evenly. Only the parts that belong to the place are
   drawn twice: the back (sky, backdrop, mist, ground, props: renderBack) and the front (light, foreground, weather,
   grade: renderFront, laid over a copy of the frame so it lights the same robot). The robot, the doors and the rest
   are drawn once. G.ghost is set during the second drawing, so nothing that moves things along runs twice. */
const XF = { back: null, front: null, snap: null };
function xfCanvas(k) {
  const c = XF[k] || (XF[k] = document.createElement('canvas')); if (c.width !== cvs.width || c.height !== cvs.height) { c.width = cvs.width; c.height = cvs.height; c.g = null; }
  return c;
}
// (the back is only drawn again every other frame: it is fading away behind the robot, who is drawn fresh on top)
function ghostDraw(k, base, X, fn) {
  const c = xfCanvas(k);
  if (k === 'back' && c.of === X && X.f & 1) { ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalAlpha = 1 - X.u; ctx.drawImage(c, 0, 0); ctx.restore(); return; }
  c.of = X;
  const g = c.g || (c.g = c.getContext('2d')), s = G.sim, lv = s.level, glv = G.level;
  g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'; g.clearRect(0, 0, c.width, c.height);
  if (base) g.drawImage(base, 0, 0);
  g.setTransform(DPR, 0, 0, DPR, 0, 0);
  s.level = G.level = X.lvl; G.ghost = true;
  try { drawInto(g, fn); } finally { s.level = lv; G.level = glv; G.ghost = false; }
  ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalAlpha = 1 - X.u; ctx.drawImage(c, 0, 0); ctx.restore();
}
/* The spread (Medium and Low graphics, which phones start on): instead of fading the whole screen, the new place opens
   out from the door you passed, a window widening evenly to the screen's edges over the same time, with a soft glow on
   its edges. The new place is drawn inside the window and the old one outside it, straight onto the screen: each pixel
   once, no extra canvases or copies, so it costs about what a normal frame does. (A phone's GPU is short of pixels
   to fill more than anything; the full crossfade fills the screen several times over.) */
function spreadAt(X) {
  if (PR().quality === 'high' || X.x === undefined) return null;
  const cx = (X.x - cam.x) * cam.z + W / 2, far = Math.max(cx, W - cx) + 60;
  return { cx, r: X.u * far, far };
}
// Only plain rectangle clips (anything else makes the GPU build a mask for every draw): the back is the old place
// whole with the new one on top in the window; the front is the new place in the window and the old in the strips
// either side of it.
let SPR = null;   // while drawing one part of the spread: { a, b } (screen x), so the ground skips the tiles outside it
function spreadDraw(old, a, b, fn) {
  a = Math.max(a, -60); b = Math.min(b, W + 60); if (b - a < 1) return;
  SPR = { a, b };
  const s = G.sim, lv = s.level, glv = G.level;
  ctx.save(); ctx.setTransform(DPR, 0, 0, DPR, 0, 0); ctx.beginPath(); ctx.rect(a, -10, b - a, H + 20); ctx.clip();
  if (old) { s.level = G.level = G.hubX.lvl; G.ghost = true; }
  try { fn(); } finally { ctx.restore(); s.level = lv; G.level = glv; G.ghost = false; SPR = null; }
}
function spreadSeam(sp, T) {   // a soft glow running along both edges of the window
  ctx.save(); ctx.setTransform(DPR, 0, 0, DPR, 0, 0); ctx.globalCompositeOperation = 'lighter';
  const hx = [T.edge2, T.edge].find(c => /^#[0-9a-f]{6}$/i.test(c || '')), col = hx ? rgbOf(hx) : '255,255,255';
  for (const d of [-1, 1]) { const x = sp.cx + d * sp.r; if (x < -30 || x > W + 30) continue;
    const g = ctx.createLinearGradient(x - 26, 0, x + 26, 0); g.addColorStop(0, `rgba(${col},0)`); g.addColorStop(0.5, `rgba(${col},0.55)`); g.addColorStop(1, `rgba(${col},0)`); ctx.fillStyle = g; ctx.fillRect(x - 26, 0, 52, H); }
  ctx.restore();
}
function hubFade() {
  const X = G.hubX; if (!X) return null;
  X.u = clamp((G.t - X.t0) / X.dur, 0, 1); X.f = (X.f || 0) + 1; if (X.u >= 1 || !G.hub) { G.hubX = null; return null; }
  return X;
}
function renderBack(s, th, T, t, shx, shy) {
  drawBackdrop(th, { x: cam.x, y: cam.y, z: cam.z }, t);
  wxBackdrop(th, t);
  drawMist(th, t);
  ctx.save();
  ctx.translate(W / 2 + shx, H / 2 + shy); ctx.scale(cam.z, cam.z); ctx.translate(-cam.x, -cam.y);
  view.x0 = cam.x - W / 2 / cam.z; view.x1 = cam.x + W / 2 / cam.z; view.y0 = cam.y - H / 2 / cam.z; view.y1 = cam.y + H / 2 / cam.z;
  const rd = prepLevel(s), L = s.L;
  drawDeco(L, T, t);
  // gravity lifts behind everything solid
  for (const z of L.zones) if (z.k === 'lift' && vis({ x0: z.x0, x1: z.x1, y0: z.y0, y1: z.y1 }, 40)) drawLift(z, t, s);
  for (const sg of L.signs) if (sg.x > view.x0 - 300 && sg.x < view.x1 + 300) drawSign(sg);
  // checkpoints and the door sit behind the robot
  for (const it of s.items) if ((it.k === 'cp' || it.k === 'door') && it.x > view.x0 - 200 && it.x < view.x1 + 200) it.k === 'cp' ? drawCp(it, t) : drawDoor(it, t, s);
  // terrain
  for (const lp of rd.loops) if (vis(lp.box, 20)) drawLoop(lp, T);
  const tex = pattern(T.tex);
  drawWaterBack(s, th);
  drawGroundTiles(rd, T, tex, shx, shy);
  for (const gr of rd.ground) if (vis(gr.box, 40)) groundLive(gr, T, s);
  for (const cv of rd.conv) if (cv.x1 > view.x0 && cv.x0 < view.x1) drawConveyor(cv, t);
  for (const ic of rd.ice) if (ic[ic.length - 1][0] > view.x0 && ic[0][0] < view.x1) drawIce(ic, t);
  for (const z of L.zones) if (z.k === 'wind' && vis({ x0: z.x0, x1: z.x1, y0: z.y0, y1: z.y1 }, 40)) drawWind(z, t, s);
  for (const b of rd.blocks) if (vis(b.box, 20)) drawBlock(b, T, t, s);
  for (const gd of rd.girders) if (vis(gd.box, 20)) drawGirder(gd, T, t, s);
  for (const h of L.haz) drawHaz(h, t, s, T);
  drawTunnels(s, t);
  for (const p of rd.props) if (p.x > view.x0 - 120 && p.x < view.x1 + 120) drawProp(p, t);
  ctx.restore();
}
function renderFront(s, th, t, live) {
  drawLightShafts(th, t);
  drawLighting(s, th, t);
  drawForeground(th, t);
  drawWeather(th, cam, t);
  wxDrawRain(th, cam, t);
  if (live && G.mode === 'play') weatherEvents(s, th, G.frameDt || 1 / 60);
  drawGrade(th);
}
function render() {
  const s = G.sim;
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  if (!s) { ctx.fillStyle = '#1c1226'; ctx.fillRect(0, 0, W, H); return; }
  const th = s.level.theme, T = THEMES[th], t = G.t, X = hubFade();
  const sh = G.shake > 0.3 ? G.shake : 0, shx = sh ? rand(-sh, sh) : 0, shy = sh ? rand(-sh, sh) : 0;
  const sp = X && spreadAt(X);
  if (sp) { for (const [a, b] of [[-60, sp.cx - sp.r], [sp.cx + sp.r, W + 60]]) spreadDraw(true, a, b, () => renderBack(s, X.lvl.theme, THEMES[X.lvl.theme], t, shx, shy)); spreadDraw(false, sp.cx - sp.r, sp.cx + sp.r, () => renderBack(s, th, T, t, shx, shy)); }
  else renderBack(s, th, T, t, shx, shy);
  if (X && !sp) ghostDraw('back', null, X, () => renderBack(s, X.lvl.theme, THEMES[X.lvl.theme], t, shx, shy));
  ctx.save();
  ctx.translate(W / 2 + shx, H / 2 + shy); ctx.scale(cam.z, cam.z); ctx.translate(-cam.x, -cam.y);
  const L = s.L;
  // things
  for (const it of s.items) if (!it.got && it.k !== 'cp' && it.k !== 'door' && it.x > view.x0 - 60 && it.x < view.x1 + 60 && it.y > view.y0 - 60 && it.y < view.y1 + 60 && (!it.hidden || hiddenSeen(it, s))) drawItem(it, t);
  for (const f of s.foes) if (!f.dead && !f.boss && (f.k === 'turret' || f.k === 'drone') && f.x > view.x0 - 900 && f.x < view.x1 + 900) drawSearchlight(f, t);
  for (const f of s.foes) if (!f.dead && (f.boss || (f.x > view.x0 - 300 && f.x < view.x1 + 300))) drawFoe(f, t, s);
  if (s.boss) drawBossExtras(s, t);
  drawTrail();
  drawShadows(s);
  drawRopes(s, t);
  drawGhost(s, t);
  drawRides(s, t);
  drawPieces(s, t);
  drawPlayer(s, t);
  if (s.P2) drawCinder(s, t);
  wxWorld(s, t);
  drawWater(s, t, th);
  if (G.keyAim && s.P.gun && G.mode === 'play' && s.state === 'play') drawAimGuide(s.P);
  // shots
  ctx.lineCap = 'round';
  // the tracer never reaches back past the muzzle it left
  // rockets: a little missile with a flame behind it, trailing smoke
  for (const b of s.bullets) if (b.rocket) { const a = Math.atan2(b.vy, b.vx); ctx.save(); ctx.translate(b.x, b.y); ctx.rotate(a); ctx.fillStyle = 'rgba(255,170,60,.9)'; ctx.beginPath(); ctx.moveTo(-10, -4); ctx.lineTo(-24 - Math.random() * 10, 0); ctx.lineTo(-10, 4); ctx.fill(); ctx.fillStyle = '#c9c3cf'; ctx.strokeStyle = INK; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(-10, -4); ctx.lineTo(6, -4); ctx.quadraticCurveTo(14, 0, 6, 4); ctx.lineTo(-10, 4); ctx.closePath(); ctx.fill(); ctx.stroke(); ctx.fillStyle = '#c8302a'; ctx.fillRect(2, -4, 4, 8); ctx.restore();
    if (!calm() && Math.random() < 0.7) puff(b.x - Math.cos(a) * 18, b.y - Math.sin(a) * 18, { vx: rand(-20, 20), vy: rand(-30, 0), life: 0.6, r: 5, grow: 18, col: 'rgba(200,200,210,', k: 'smoke', drag: 1 }); }
  for (const b of s.bullets) if (!b.rocket) { const big = b.w === 'deagle' || b.w === 'repeater', k = Math.min(big ? 0.02 : 0.014, Math.hypot(b.x - b.ox, b.y - b.oy) / (Math.hypot(b.vx, b.vy) || 1)); ctx.strokeStyle = big ? '#fff6b0' : '#ffd23f'; ctx.lineWidth = big ? 5 : 3; ctx.beginPath(); ctx.moveTo(b.x - b.vx * k, b.y - b.vy * k); ctx.lineTo(b.x, b.y); ctx.stroke(); }
  for (const b of s.bolts) if (b.snow) { ctx.fillStyle = '#ffffff'; ctx.strokeStyle = INK; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(b.x, b.y, 10, 0, TAU); ctx.fill(); ctx.stroke(); ctx.fillStyle = '#cfe6f6'; ctx.beginPath(); ctx.arc(b.x + 3, b.y + 3, 4, 0, TAU); ctx.fill(); }
  for (const b of s.bolts) if (b.feather) { const a = Math.atan2(b.vy, b.vx); ctx.save(); ctx.translate(b.x, b.y); ctx.rotate(a); ctx.fillStyle = '#c6cce0'; ctx.strokeStyle = INK; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(10, 0); ctx.quadraticCurveTo(0, -7, -22, -4); ctx.lineTo(-18, 0); ctx.lineTo(-22, 4); ctx.quadraticCurveTo(0, 7, 10, 0); ctx.closePath(); ctx.fill(); ctx.stroke(); ctx.strokeStyle = '#6a6e88'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(10, 0); ctx.lineTo(-26, 0); ctx.stroke(); ctx.restore(); }
  for (const b of s.bolts) if (b.bullet) { ctx.strokeStyle = '#fff2b0'; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(b.x - b.vx * 0.02, b.y - b.vy * 0.02); ctx.lineTo(b.x, b.y); ctx.stroke(); }
  for (const b of s.bolts) if (!b.snow && !b.feather && !b.bullet) { ctx.strokeStyle = 'rgba(255,40,40,.4)'; ctx.lineWidth = 9; ctx.beginPath(); ctx.moveTo(b.x - b.vx * 0.04, b.y - b.vy * 0.04); ctx.lineTo(b.x, b.y); ctx.stroke(); ctx.strokeStyle = '#ffd0d0'; ctx.lineWidth = 3; ctx.stroke(); }
  drawParts();
  for (const h of L.haz) if (h.k === 'molten') drawMoltenFront(h, t);
  ctx.restore();
  if (sp) {
    spreadDraw(false, sp.cx - sp.r, sp.cx + sp.r, () => renderFront(s, th, t, true));
    for (const [a, b] of [[-60, sp.cx - sp.r], [sp.cx + sp.r, W + 60]]) spreadDraw(true, a, b, () => renderFront(s, X.lvl.theme, t, false));
    spreadSeam(sp, T);
  }
  else {
    let snap = null;
    if (X) { snap = xfCanvas('snap'); const g = snap.g || (snap.g = snap.getContext('2d')); g.setTransform(1, 0, 0, 1, 0, 0); g.drawImage(cvs, 0, 0); }
    renderFront(s, th, t, true);
    if (X) ghostDraw('front', snap, X, () => renderFront(s, X.lvl.theme, t, false));
  }
  // what the foes are thinking, over the top of the lighting (so you can see a ? in the dark)
  ctx.save(); ctx.translate(W / 2, H / 2); ctx.scale(cam.z, cam.z); ctx.translate(-cam.x, -cam.y);
  for (const f of s.foes) if (!f.dead && !f.boss && f.aware && f.aware !== 'calm' && f.x > view.x0 - 100 && f.x < view.x1 + 100) drawAware(f, t);
  if (s.boss && s.boss.cue && !s.boss.dead) drawBossCue(s.boss, t, s);
  if (G.hub && G.mode === 'play') for (const it of s.items) if (it.k === 'door' && it.near) drawDoorCard(it, t);   // (what a door is, readable even in the dark)
  ctx.restore();
  drawFlyers(G.frameDt || 1 / 60);
  drawSpeedLines(s.P, t);
  if (G.mode === 'play') drawTargetArrow(s, t);
  // screen overlays
  if (G.flash > 0) { ctx.fillStyle = `rgba(255,250,220,${Math.min(0.6, G.flash)})`; ctx.fillRect(0, 0, W, H); }
  if (G.bossIntro) drawBossIntro(G.frameDt || 1 / 60);
  if (G.burnT > 0) { const g = ctx.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.25, W / 2, H / 2, Math.max(W, H) * 0.7); g.addColorStop(0, 'rgba(255,120,30,0)'); g.addColorStop(1, `rgba(255,110,20,${Math.min(0.5, G.burnT * 0.35)})`); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H); }
  if (G.hurtT > 0) { const g = ctx.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.3, W / 2, H / 2, Math.max(W, H) * 0.7); g.addColorStop(0, 'rgba(255,40,60,0)'); g.addColorStop(1, `rgba(255,40,60,${G.hurtT})`); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H); }
  if (G.mode === 'play' && G.mouse && !IN.touchMode && s.P.gun && !G.keyAim) drawCrosshair();
}
function drawDeco(L, T, t) { /* reserved for props */ }
// what hangs over the ground's edge, by place: [main colour, highlight]
const MOSS = { nightdesert: ['#4a5a3a', '#6a7a4a'], manor: ['#3a3a3a', '#6a5a7a'], carnival: ['#5cc84c', '#ffd23f'], blossom: ['#7ac86a', '#ffc4dc'], abyss: ['#1a3a5a', '#5ae8ff'], magma: ['#3a1a10', '#ff7a3a'], temple: ['#2a6a5a', '#7affe0'], forest: ['#2a6a42', '#7affd0'], mine: ['#5a4a30', '#8a7048'], castle: ['#3a4a3a', '#6a8a5a'], meadow: ['#4aa848', '#8ade6a'], autumn: ['#b8652e', '#e8a050'], sky: ['#8ac07a', '#c8f0b0'], winter: ['#ffffff', '#dff0ff'], cave: ['#6a58c8', '#b8a8ff'], yard: ['#6e4a2a', '#a8723c'] };
// behind the ground: deep water reaching a little into the walls, so the rough rock edges sit in water, not sky
function drawWaterBack(s, th) {
  const C = WATERCOL[th] || WATERCOL.meadow;
  for (const z of s.waters) { const ws = s.waterY(z); if (ws >= z.y1 - 4 || !vis({ x0: z.x0, x1: z.x1, y0: ws - 60, y1: z.y1 }, 60)) continue;
    const g = ctx.createLinearGradient(0, ws, 0, Math.min(z.y1, ws + 420)); g.addColorStop(0, `rgba(${C[0]},0.8)`); g.addColorStop(1, `rgba(${C[1]},0.95)`); ctx.fillStyle = g; ctx.fillRect(z.x0 - 36, ws + 2, z.x1 - z.x0 + 72, z.y1 - ws + 30); }
}
/* ---------------- ground tiles ----------------
   The ground hardly ever changes, but it is a lot of long paths, clips and strokes, and redrawing it every frame was the
   biggest share of the GPU's work. So the still part of it is drawn once into tiles of GT_TILE x GT_TILE world px, and
   each frame just stamps the tiles down. A zoom level is a step of 12%; when the zoom moves to a new step, a few tiles a
   frame are redrawn sharp, and until then the tiles of the old step are stretched to fit.
   The bits that move (grass, swaying roots, rock wet from water that can rise) are drawn live on top: groundLive. */
// (a set of tiles per prepared level: the town drawn as two places at once while it changes over keeps both)
const GT = { sets: new Map(), cells: null, px: 0, frame: 0 }, GT_TILE = 256, GT_PAD = 60, GT_MAXPX = 40e6;
function dropCaches() { GT.sets.clear(); GT.px = 0; BGC.th = {}; }
function drawGroundTiles(rd, T, tex, shx, shy) {
  let set = GT.sets.get(rd);
  if (!set) { if (GT.sets.size >= 3) { for (const [k, o] of GT.sets) if (k !== rd) { GT.sets.delete(k); GT.px -= o.px; break; } } GT.sets.set(rd, set = { cells: new Map(), px: 0 }); }
  GT.set = set; GT.cells = set.cells;
  const fr = ++GT.frame, lv = Math.ceil(Math.log2(cam.z * DPR) * 6), sc = 2 ** (lv / 6);   // drawn at least as sharp as the screen
  const S = GT_TILE, i0 = Math.floor((view.x0 - 20) / S), i1 = Math.floor((view.x1 + 20) / S), j0 = Math.floor((view.y0 - 20) / S), j1 = Math.floor((view.y1 + 20) / S);
  const sx = x => Math.round(((x - cam.x) * cam.z + W / 2 + shx) * DPR), sy = y => Math.round(((y - cam.y) * cam.z + H / 2 + shy) * DPR);
  let budget = 3;
  ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0);
  for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
    const key = i + ',' + j; let cell = GT.cells.get(key);
    if (!cell) {
      const x0 = i * S - GT_PAD, x1 = (i + 1) * S + GT_PAD, y0 = j * S - GT_PAD, y1 = (j + 1) * S + GT_PAD;
      cell = { i, j, grounds: rd.ground.filter(gr => gr.box.x1 > x0 && gr.box.x0 < x1 && gr.box.y1 > y0 && gr.box.y0 < y1), tiles: new Map() };
      GT.cells.set(key, cell);
    }
    if (!cell.grounds.length) continue;
    if (SPR) { const a = (i * S - cam.x) * cam.z + W / 2, b = a + S * cam.z; if (b <= SPR.a || a >= SPR.b) continue; }   // (outside this part of the spread)
    let tile = cell.tiles.get(lv);
    if (!tile) {
      let near = null; for (const t of cell.tiles.values()) if (!near || Math.abs(t.lv - lv) < Math.abs(near.lv - lv)) near = t;
      if (near && budget <= 0) tile = near;
      else if (budget <= 0 && G.hubX && !G.ghost && !SPR) continue;   // the town changing over: the new place is hidden under the old at first, so its tiles can come a few at a time
      else { budget--; tile = groundTile(cell, lv, sc, T, tex); }
    }
    tile.used = fr;
    const x0 = sx(i * S), y0 = sy(j * S);
    ctx.drawImage(tile.cv, x0, y0, sx((i + 1) * S) - x0, sy((j + 1) * S) - y0);
  }
  ctx.restore();
  if (GT.px > GT_MAXPX) {   // too much memory in tiles: let go of the ones not seen for longest
    const all = []; for (const c of GT.cells.values()) for (const t of c.tiles.values()) all.push([t, c]);
    all.sort((a, b) => a[0].used - b[0].used);
    for (const [t, c] of all) { if (GT.px <= GT_MAXPX * 0.75 || t.used === fr) break; c.tiles.delete(t.lv); GT.px -= t.cv.width * t.cv.height; GT.set.px -= t.cv.width * t.cv.height; t.cv.width = t.cv.height = 0; }
  }
}
function groundTile(cell, lv, sc, T, tex) {
  const S = GT_TILE, n = Math.ceil(S * sc), cv = document.createElement('canvas'); cv.width = cv.height = n;
  const g = cv.getContext('2d'), k = n / S, was = { ...view };
  g.setTransform(k, 0, 0, k, -cell.i * S * k, -cell.j * S * k);
  Object.assign(view, { x0: cell.i * S, x1: (cell.i + 1) * S, y0: cell.j * S, y1: (cell.j + 1) * S });
  try { drawInto(g, () => { for (const gr of cell.grounds) drawGround(gr, T, tex); }); } finally { Object.assign(view, was); }
  const tile = { cv, lv, used: 0 }; cell.tiles.set(lv, tile); GT.px += n * n; GT.set.px += n * n;
  return tile;
}
// the moving bits of a stretch of ground, drawn each frame over its tiles
function groundLive(gr, T, s) {
  if (s && PR().quality !== 'low') for (const z of s.waters) {
    const ws = s.waterY(z); if (ws >= z.y1 - 4 || z.x1 < gr.box.x0 - 80 || z.x0 > gr.box.x1 + 80 || ws < gr.box.y0 - 40 || ws > gr.box.y1 + 40) continue;
    ctx.save(); ctx.clip(gr.fill);
    const wet = ctx.createLinearGradient(0, ws - 26, 0, ws + 20); wet.addColorStop(0, 'rgba(10,20,40,0)'); wet.addColorStop(1, 'rgba(10,20,40,.35)');
    for (const [side, d] of [[z.x0, -1], [z.x1, 1]]) { ctx.fillStyle = wet; ctx.fillRect(Math.min(side, side + d * 60), ws - 26, 60, 46); }
    for (const [side, d] of [[z.x0, -1], [z.x1, 1]]) {   // soaked rock along each wall, fading away from it and with depth
      const hg = ctx.createLinearGradient(side, 0, side + d * 70, 0); hg.addColorStop(0, 'rgba(20,50,50,.4)'); hg.addColorStop(1, 'rgba(20,50,50,0)');
      ctx.fillStyle = hg; ctx.fillRect(Math.min(side, side + d * 70), ws + 10, 70, Math.min(220, z.y1 - ws)); }
    ctx.strokeStyle = 'rgba(60,120,80,.45)'; ctx.lineWidth = 3; ctx.beginPath();
    for (const side of [z.x0, z.x1]) for (let k = 0; k < 5; k++) { const x = side + (side === z.x0 ? -1 : 1) * (6 + k * 11), l = 18 + ((x * 7) % 26); ctx.moveTo(x, ws + 6); ctx.quadraticCurveTo(x + 3, ws + 6 + l * 0.5, x - 1, ws + 6 + l); }
    ctx.stroke();
    ctx.restore();
  }
  if (gr.under) drawHangings(gr.hang, T);
  if (gr.blades) {
    // grass: each blade sways in the breeze, and leans away as you run through it
    const P = G.sim && G.sim.P, t = G.t, path = new Path2D();
    for (const [x, y, tx, ty, nx, ny, h] of gr.blades) {
      if (x < view.x0 - 20 || x > view.x1 + 20 || y < view.y0 - 20 || y > view.y1 + 20) continue;
      let bend = Math.sin(t * 1.7 + x * 0.05) * 1.6;
      if (P) { const dx = x - P.x, dy = P.y + 16 - y; if (Math.abs(dx) < 70 && Math.abs(dy) < 50) bend += Math.sign(dx || 1) * (1 - Math.abs(dx) / 70) * 10 + clamp(P.vx * 0.008, -5, 5); }
      for (const o of [-4, 0, 4]) { const hh = h - Math.abs(o); path.moveTo(x + tx * o, y + ty * o); path.quadraticCurveTo(x + tx * o * 1.3 + nx * hh * 0.6, y + ty * o * 1.3 + ny * hh * 0.6, x + tx * (o * 1.6 + bend) + nx * hh, y + ty * (o * 1.6 + bend) + ny * hh); }
    }
    ctx.lineCap = 'round'; ctx.strokeStyle = 'rgba(20,10,30,.7)'; ctx.lineWidth = 4.2; ctx.stroke(path); ctx.strokeStyle = T.tuft || '#7fd862'; ctx.lineWidth = 2.2; ctx.stroke(path);
    // flowers (or fallen leaves), batched into one path per colour: one fill per colour and one inked outline for all
    const byCol = new Map(), ink = new Path2D(), mid = new Path2D();
    for (const [x, y, c, k] of gr.flowers) {
      if (x < view.x0 - 20 || x > view.x1 + 20) continue;
      let p = byCol.get(c); if (!p) byCol.set(c, p = new Path2D());
      if (T.leaves) { const a = (k * 1.7) % 3; for (const q of [p, ink]) { q.moveTo(x + Math.cos(a) * 6, y + Math.sin(a) * 6); q.ellipse(x, y, 6, 3, a, 0, TAU); } continue; }
      for (const q of [p, ink]) { q.moveTo(x + 4.5, y); q.arc(x, y, 4.5, 0, TAU); }
      mid.moveTo(x + 1.6, y); mid.arc(x, y, 1.6, 0, TAU);
    }
    if (byCol.size) {
      for (const [c, p] of byCol) { ctx.fillStyle = c; ctx.fill(p); }
      ctx.strokeStyle = INK; ctx.lineWidth = 2; ctx.stroke(ink);
      if (!T.leaves) { ctx.fillStyle = '#ffb03f'; ctx.fill(mid); }
    }
  }
}
// the still part of a stretch of ground (drawn into the tiles)
function drawGround(gr, T, tex) {
  ctx.fillStyle = tex; ctx.fill(gr.fill);
  // a dark fade with depth so the deep ground does not shout
  // rock strata at fixed heights in the world, so they run on unbroken from one stretch of ground to the next
  if (PR().quality !== 'low') {
    ctx.save(); ctx.clip(gr.fill); const x0 = Math.max(gr.box.x0 - 40, view.x0 - 40), x1 = Math.min(gr.box.x1 + 40, view.x1 + 40);
    for (let k = Math.floor(Math.max(gr.box.y0, view.y0) / 170); k * 170 < Math.min(gr.box.y1, view.y1) + 170; k++) {
      const yb = k * 170 + 40; ctx.beginPath();
      for (let x = Math.floor(x0 / 40) * 40; x <= x1 + 40; x += 40) { const y = yb + Math.sin(x * 0.004 + k * 1.3) * 22 + Math.sin(x * 0.013 + k * 2.1) * 7; x === Math.floor(x0 / 40) * 40 ? ctx.moveTo(x, y) : ctx.lineTo(x, y); }
      ctx.strokeStyle = `rgba(0,0,0,${0.1 + (k % 3) * 0.04})`; ctx.lineWidth = 34 + (k % 2) * 22; ctx.stroke();
    }
    ctx.restore();
  }
  // painted, not inked: a soft lip of the top colour with a wandering lower edge, a shadow under it, a lit rim on top
  ctx.lineJoin = 'round'; ctx.lineCap = 'round';
  ctx.fillStyle = T.edge; ctx.fill(gr.lip);
  ctx.strokeStyle = 'rgba(20,10,30,.28)'; ctx.lineWidth = 7; ctx.save(); ctx.translate(0, 3); ctx.stroke(gr.lipLow); ctx.restore();
  ctx.strokeStyle = 'rgba(20,10,30,.55)'; ctx.lineWidth = 2; ctx.stroke(gr.lipLow);
  ctx.strokeStyle = 'rgba(20,10,30,.6)'; ctx.lineWidth = 2.5; ctx.stroke(gr.sides);
  if (gr.under) {
    // the underside of a slab: in its own shadow, with an inked edge
    ctx.save(); ctx.clip(gr.fill); const sh = ctx.createLinearGradient(0, gr.base - 110, 0, gr.base); sh.addColorStop(0, 'rgba(10,5,20,0)'); sh.addColorStop(1, 'rgba(10,5,20,.55)'); ctx.fillStyle = sh; ctx.fillRect(gr.box.x0 - 40, gr.base - 110, gr.box.x1 - gr.box.x0 + 80, 112); ctx.restore();
    ctx.strokeStyle = 'rgba(20,10,30,.7)'; ctx.lineWidth = 3; ctx.stroke(gr.under);
  }
  ctx.strokeStyle = 'rgba(20,10,30,.55)'; ctx.lineWidth = 4; ctx.save(); ctx.translate(0, -1.5); ctx.stroke(gr.edge); ctx.restore();
  ctx.strokeStyle = T.edge2; ctx.lineWidth = 3; ctx.stroke(gr.edge);
  ctx.strokeStyle = T.neon; ctx.globalAlpha = 0.2; ctx.lineWidth = 8; ctx.stroke(gr.edge); ctx.globalAlpha = 1;
  // moss, snow or crystal moss hanging over the edge
  if (gr.clumps.length) {
    const M = gr.moss;
    for (const [x, y, r] of gr.clumps) { if (x < view.x0 - 30 || x > view.x1 + 30) continue; ctx.fillStyle = M[0]; ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI); ctx.arc(x - r * 0.6, y, r * 0.6, Math.PI * 0.5, Math.PI * 1.5); ctx.fill(); ctx.fillStyle = M[1]; ctx.beginPath(); ctx.arc(x - r * 0.2, y + r * 0.35, r * 0.35, 0, TAU); ctx.fill(); }
  }
}
function drawLoop(lp, T) {
  ctx.lineJoin = 'round';
  // struts down to the ground
  const b = lp.b; ctx.strokeStyle = INK; ctx.lineWidth = 12;
  for (const dx of [-0.7, 0.7]) { ctx.beginPath(); ctx.moveTo(b.cx + dx * b.r, b.cy + Math.sqrt(1 - dx * dx) * b.r * 0.2); ctx.lineTo(b.cx + dx * b.r * 1.15, b.cy + b.r + 10); ctx.stroke(); }
  ctx.strokeStyle = '#6a6478'; ctx.lineWidth = 6; for (const dx of [-0.7, 0.7]) { ctx.beginPath(); ctx.moveTo(b.cx + dx * b.r, b.cy + Math.sqrt(1 - dx * dx) * b.r * 0.2); ctx.lineTo(b.cx + dx * b.r * 1.15, b.cy + b.r + 10); ctx.stroke(); }
  ctx.strokeStyle = INK; ctx.lineWidth = 36; ctx.stroke(lp.path);
  ctx.strokeStyle = T.ring || '#4a4458'; ctx.lineWidth = 29; ctx.stroke(lp.path);
  ctx.strokeStyle = T.edge; ctx.lineWidth = 12; ctx.save(); ctx.stroke(lp.inner); ctx.restore();
  ctx.setLineDash([4, 26]); ctx.strokeStyle = '#2b2238'; ctx.lineWidth = 6; ctx.stroke(lp.path); ctx.setLineDash([]);
  ctx.strokeStyle = T.neon; ctx.lineWidth = 2; ctx.stroke(lp.inner);
}
// ice: a glossy blue coat on the ground, with a shine that slides along it
function drawIce(pts, t) {
  ctx.save(); ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  ctx.beginPath(); pts.forEach((p, i) => i ? ctx.lineTo(p[0], p[1] + 3) : ctx.moveTo(p[0], p[1] + 3));
  ctx.strokeStyle = INK; ctx.lineWidth = 15; ctx.stroke(); ctx.strokeStyle = '#a8e2fb'; ctx.lineWidth = 10; ctx.stroke();
  ctx.strokeStyle = 'rgba(255,255,255,.9)'; ctx.lineWidth = 3; ctx.setLineDash([26, 60]); ctx.lineDashOffset = -t * 40; ctx.stroke(); ctx.setLineDash([]);
  ctx.restore();
}
// a wind gust zone: streaks blowing across while it gusts, faint while it is calm
function drawWind(z, t, s) {
  const on = s.windOn(z), dir = Math.sign(z.force) || 1, w = z.x1 - z.x0, h = z.y1 - z.y0, r = srnd(z.x0 | 0);
  ctx.save(); ctx.beginPath(); ctx.rect(z.x0, z.y0, w, h); ctx.clip();
  ctx.lineCap = 'round';
  for (let i = 0; i < 14; i++) {
    const y = z.y0 + r() * h, len = 40 + r() * 80, sp = on ? 700 + r() * 300 : 60, x = z.x0 + (((r() * w + t * sp * dir) % w) + w) % w;
    ctx.strokeStyle = on ? 'rgba(255,255,255,.7)' : 'rgba(255,255,255,.18)'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(x, y); ctx.quadraticCurveTo(x - dir * len * 0.5, y - 6, x - dir * len, y); ctx.stroke();
    if (on && i % 3 === 0) { ctx.fillStyle = THEMES.autumn.leaves[i % 4]; ctx.beginPath(); ctx.ellipse(x, y + 4, 6, 3, t * 6 + i, 0, TAU); ctx.fill(); }
  }
  ctx.restore();
}
// a moving platform: its track (a dotted line between the ends), then the platform with hazard stripes and a motor
function drawMover(gd, t, s) {
  const m = gd.c.mover, sg = gd.seg, w = m.w, on = !m.sw || s.swOn(m);
  ctx.save(); ctx.strokeStyle = 'rgba(28,18,38,.35)'; ctx.lineWidth = 3; ctx.setLineDash([4, 10]); ctx.beginPath(); ctx.moveTo(m.x0 + w / 2, m.y0 + 7); ctx.lineTo(m.x0 + m.dx + w / 2, m.y0 + m.dy + 7); ctx.stroke(); ctx.setLineDash([]);
  for (const [px, py] of [[m.x0 + w / 2, m.y0 + 7], [m.x0 + m.dx + w / 2, m.y0 + m.dy + 7]]) { ctx.fillStyle = '#4a4458'; ctx.beginPath(); ctx.arc(px, py, 5, 0, TAU); ctx.fill(); }
  const x = sg.ax, y = sg.ay;
  if (G.level.theme === 'mine') {   // a minecart
    ctx.setLineDash([]); ctx.strokeStyle = INK; ctx.lineWidth = 3; ctx.fillStyle = '#5a4030'; ctx.beginPath(); ctx.moveTo(x + 4, y); ctx.lineTo(x + w - 4, y); ctx.lineTo(x + w - 16, y + 34); ctx.lineTo(x + 16, y + 34); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#8a8296'; ctx.fillRect(x + 2, y - 2, w - 4, 6); ctx.strokeRect(x + 2, y - 2, w - 4, 6); for (const wx of [x + 30, x + w - 30]) { ctx.fillStyle = '#2b2632'; ctx.beginPath(); ctx.arc(wx, y + 38, 9, 0, TAU); ctx.fill(); ctx.stroke(); }
    ctx.restore(); return;
  }
  ctx.fillStyle = '#3a3448'; ctx.strokeStyle = INK; ctx.lineWidth = 3; ctx.fillRect(x, y, w, 16); ctx.strokeRect(x, y, w, 16);
  ctx.save(); ctx.beginPath(); ctx.rect(x, y + 3, w, 6); ctx.clip(); ctx.fillStyle = '#ffd23f'; ctx.fillRect(x, y + 3, w, 6); ctx.fillStyle = INK; for (let k = x - 20; k < x + w; k += 16) { ctx.beginPath(); ctx.moveTo(k, y + 9); ctx.lineTo(k + 8, y + 9); ctx.lineTo(k + 14, y + 3); ctx.lineTo(k + 6, y + 3); ctx.fill(); } ctx.restore();
  ctx.fillStyle = m.sw ? swc(gd.c.col) : '#8a8296'; ctx.beginPath(); ctx.arc(x + w / 2, y + 20, 7, 0, TAU); ctx.fill(); ctx.stroke();
  ctx.fillStyle = on ? '#2ee6a6' : '#ff3a3a'; ctx.beginPath(); ctx.arc(x + w / 2, y + 20, 2.5, 0, TAU); ctx.fill();
  ctx.restore();
}
// a crumbling slab: cracks show, it shakes while it is about to go, and it is just a dotted outline while it is gone
function drawCrumble(gd, t, s) {
  const st = s.crumb.get(gd.c) || { t: 0, down: 0 }, x0 = gd.x0, w = gd.x1 - gd.x0, y = gd.y;
  if (st.down > 0) { ctx.strokeStyle = 'rgba(28,18,38,.3)'; ctx.setLineDash([5, 8]); ctx.lineWidth = 2; ctx.strokeRect(x0, y, w, 16); ctx.setLineDash([]); return; }
  const sh = st.t > 0 ? Math.sin(t * 70) * 2.5 * (st.t / 0.55 + 0.2) : 0;
  ctx.save(); ctx.translate(sh, Math.abs(sh) * 0.4);
  ctx.fillStyle = '#a89a8a'; ctx.strokeStyle = INK; ctx.lineWidth = 3; roundRect(ctx, x0, y, w, 16, 4); ctx.fill(); ctx.stroke();
  ctx.strokeStyle = 'rgba(28,18,38,.55)'; ctx.lineWidth = 1.6; ctx.beginPath();
  for (let k = 1; k < 4; k++) { const cx = x0 + w * k / 4; ctx.moveTo(cx, y); ctx.lineTo(cx - 5, y + 7); ctx.lineTo(cx + 3, y + 16); } ctx.stroke();
  ctx.restore();
}
/* ---------------- water ----------------
   Each body of water has a springy surface: a row of points every 12 px, each pulled back to rest and tugging at its
   neighbours, so a splash sends waves rolling out along it. You stir it as you wade and swim; rain pocks it. */
const WAVES = new Map(), WSTEP = 12;
const WATERCOL = { nightdesert: ['50,80,140', '5,10,30'], manor: ['80,60,120', '10,5,20'], carnival: ['90,190,235', '30,90,170'], blossom: ['120,200,240', '40,110,170'], abyss: ['40,120,200', '0,8,30'], magma: ['120,60,40', '30,8,4'], temple: ['60,190,170', '4,30,36'], mine: ['70,90,90', '10,14,12'], forest: ['60,140,120', '5,25,25'], castle: ['80,90,160', '10,10,40'], meadow: ['90,190,235', '20,80,140'], autumn: ['110,170,190', '30,60,90'], winter: ['140,210,240', '40,90,150'], cave: ['80,110,230', '15,15,70'],
  desert: ['70,190,200', '20,90,120'], city: ['120,80,190', '20,10,60'], harbor: ['70,130,170', '10,40,70'], sky: ['80,150,230', '30,60,170'], lab: ['120,230,240', '20,100,140'] };
function waveOf(z) {
  let w = WAVES.get(z);
  if (!w || w.sim !== G.sim) { const n = Math.max(2, Math.ceil((z.x1 - z.x0) / WSTEP) + 1); w = { h: new Float32Array(n), v: new Float32Array(n), sim: G.sim }; WAVES.set(z, w); }
  return w;
}
function poke(z, x, v) { const w = waveOf(z), i = Math.round((x - z.x0) / WSTEP); for (let k = -3; k <= 3; k++) { const j = i + k; if (j >= 0 && j < w.v.length) w.v[j] += v * (1 - Math.abs(k) * 0.25); } }
const waterAt = (s, x) => s.waters.find(z => x >= z.x0 && x <= z.x1);
function updWaves(s, dt, th) {
  const P = s.P, rain = th === 'city' || th === 'harbor' || wxRain(th) > 0;
  for (const z of s.waters) {
    const w = waveOf(z), n = w.h.length, sub = 3, h = Math.min(dt, 0.05) / sub;
    for (let st = 0; st < sub; st++) {
      for (let i = 0; i < n; i++) { const l = i > 0 ? w.h[i - 1] : w.h[i], r = i < n - 1 ? w.h[i + 1] : w.h[i]; w.v[i] += (-w.h[i] * 60 - w.v[i] * 1.6 + (l + r - 2 * w.h[i]) * 420) * h; }
      for (let i = 0; i < n; i++) w.h[i] += w.v[i] * h;
    }
    const ws = s.waterY(z);
    if (P.x > z.x0 && P.x < z.x1 && Math.abs(P.y + 16 - ws) < 50 && Math.abs(P.vx) > 60) poke(z, P.x + Math.sign(P.vx) * 20, (Math.random() - 0.5) * Math.abs(P.vx) * 0.12);
    if (rain && Math.random() < (z.x1 - z.x0) / 4000) { const x = z.x0 + Math.random() * (z.x1 - z.x0); poke(z, x, 30); puff(x, ws, { k: 'ring', life: 0.4, r: 8, col: 'rgba(220,240,255,.8)' }); }
  }
}
function drawWater(s, t, th) {
  if (!s.waters.length) return;
  updWaves(s, G.frameDt || 1 / 60, th);
  const C = WATERCOL[th] || WATERCOL.meadow;
  for (const z of s.waters) {
    const ws = s.waterY(z); if (ws >= z.y1 - 4 || !vis({ x0: z.x0, x1: z.x1, y0: ws - 60, y1: z.y1 }, 30)) continue;
    const w = waveOf(z), n = w.h.length, xs = i => Math.min(z.x1, z.x0 + i * WSTEP);
    const body = new Path2D(); body.moveTo(z.x0, z.y1); for (let i = 0; i < n; i++) body.lineTo(xs(i), ws + w.h[i]); body.lineTo(z.x1, z.y1); body.closePath();
    const g = ctx.createLinearGradient(0, ws, 0, Math.min(z.y1, ws + 420)); g.addColorStop(0, `rgba(${C[0]},0.5)`); g.addColorStop(1, `rgba(${C[1]},0.85)`);
    ctx.fillStyle = g; ctx.fill(body);
    // light shimmering inside: wavy bright bands, and a soft band just under the surface
    ctx.save(); ctx.clip(body); ctx.globalCompositeOperation = 'lighter';
    const sh = ctx.createLinearGradient(0, ws, 0, ws + 40); sh.addColorStop(0, 'rgba(255,255,255,.14)'); sh.addColorStop(1, 'rgba(255,255,255,0)'); ctx.fillStyle = sh; ctx.fillRect(z.x0, ws - 10, z.x1 - z.x0, 50);
    ctx.strokeStyle = `rgba(${C[0]},0.14)`; ctx.lineWidth = 3;
    for (let k = 0; k < 6; k++) { const yy = ws + 30 + k * 40; if (yy > z.y1) break; ctx.beginPath(); for (let x = z.x0; x <= z.x1; x += 16) { const y = yy + Math.sin(x * 0.03 + t * 2 + k) * 6 + Math.sin(x * 0.011 - t * 1.3) * 5; x === z.x0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y); } ctx.stroke(); }
    ctx.restore();
    // the surface line, with glints sliding along it
    ctx.lineJoin = 'round'; ctx.beginPath(); for (let i = 0; i < n; i++) i ? ctx.lineTo(xs(i), ws + w.h[i]) : ctx.moveTo(xs(i), ws + w.h[i]);
    ctx.strokeStyle = 'rgba(255,255,255,.18)'; ctx.lineWidth = 8; ctx.stroke(); ctx.strokeStyle = 'rgba(255,255,255,.85)'; ctx.lineWidth = 2.5; ctx.stroke();
    // foam lapping against the walls, and reeds where the water meets the rock
    for (const [side, d] of [[z.x0, 1], [z.x1, -1]]) {
      const i = side === z.x0 ? 0 : n - 1, y = ws + (w.h[i] || 0);
      ctx.fillStyle = 'rgba(255,255,255,.75)'; for (let k = 0; k < 4; k++) { const fx = side + d * (6 + k * 9), fy = y + Math.sin(t * 3 + k * 1.7) * 2; ctx.beginPath(); ctx.ellipse(fx, fy, 6 - k, 3, 0, 0, TAU); ctx.fill(); }
      if (th !== 'winter' && th !== 'factory' && th !== 'lab' && th !== 'city') { ctx.strokeStyle = 'rgba(20,10,30,.7)'; ctx.lineWidth = 3; ctx.beginPath(); for (let k = 0; k < 3; k++) { const rx = side + d * (8 + k * 8), h = 26 + k * 9, sw = Math.sin(t * 1.4 + k) * 3; ctx.moveTo(rx, y + 4); ctx.quadraticCurveTo(rx + sw, y - h * 0.5, rx + sw * 2 + d * 4, y - h); } ctx.stroke(); ctx.strokeStyle = th === 'forest' ? '#3a8a5a' : '#6aa84a'; ctx.lineWidth = 1.6; ctx.stroke(); }
    }
    ctx.fillStyle = 'rgba(255,255,255,.8)';
    for (let k = 0; k < (z.x1 - z.x0) / 90; k++) { const x = z.x0 + ((k * 90 + t * 30 * (k % 2 ? 1 : -1)) % (z.x1 - z.x0) + (z.x1 - z.x0)) % (z.x1 - z.x0), i = Math.round((x - z.x0) / WSTEP); ctx.fillRect(x, ws + (w.h[i] || 0) + 4, 10, 2); }
  }
}
// ropes and chains: from the anchor to the tip, bowing with the swing; the one you hold bends at your hands.
// Hook points for the grapple: a bolted ring (glowing when one is in reach and you have the hook), and the line to it.
function drawRopes(s, t) {
  const P = s.P, held = P.rope && P.rope.o;
  for (const o of s.ropes) {
    const r = o.r, ax = r.x, ay = r.y; if (ax < view.x0 - r.len - 100 || ax > view.x1 + r.len + 100 || ay > view.y1 + 50 || ay + r.len < view.y0 - 50) continue;
    // the links (js/core.js swingRopes); held, the link at your hands follows the drawn (in-between) robot
    let pts = o.pts ? o.pts.map(p => [p[0], p[1]]) : null;
    if (!pts) { pts = []; for (let k = 0; k <= 8; k++) pts.push([ax + Math.sin(o.a) * r.len * k / 8, ay + Math.cos(o.a) * r.len * k / 8]); }
    if (held === o && o.seg) { const hk = clamp(Math.round(P.rope.d / o.seg), 1, pts.length - 1), hx = P.x - Math.sin(o.a) * 40, hy = P.y - Math.cos(o.a) * 40, ex = hx - pts[hk][0], ey = hy - pts[hk][1];
      for (let i = 1; i < pts.length; i++) { const u = i <= hk ? i / hk : 1; pts[i][0] += ex * u; pts[i][1] += ey * u; } }
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    if (G.level.theme === 'forest' && !r.chain) { ctx.beginPath(); ctx.moveTo(pts[0][0], pts[0][1]); for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]); ctx.strokeStyle = INK; ctx.lineWidth = 9; ctx.stroke(); ctx.strokeStyle = '#3a7a3a'; ctx.lineWidth = 5; ctx.stroke();
      ctx.fillStyle = '#5aaa4a'; for (let i = 1; i < pts.length; i++) { const [px, py] = pts[i], s2 = i % 2 ? 1 : -1; ctx.beginPath(); ctx.ellipse(px + s2 * 8, py, 9, 4, s2 * 0.6, 0, TAU); ctx.fill(); ctx.lineWidth = 1.5; ctx.strokeStyle = INK; ctx.stroke(); } }
    else if (r.chain) { let lk = 0; for (let i = 0; i < pts.length - 1; i++) { const [x0, y0] = pts[i], [x1, y1] = pts[i + 1], l = Math.hypot(x1 - x0, y1 - y0), n = Math.max(1, Math.round(l / 13)), a = Math.atan2(y1 - y0, x1 - x0);
        for (let k = 0; k < n; k++, lk++) { const u = (k + 0.5) / n; ctx.save(); ctx.translate(x0 + (x1 - x0) * u, y0 + (y1 - y0) * u); ctx.rotate(a); ctx.strokeStyle = INK; ctx.lineWidth = 6; ctx.beginPath(); ctx.ellipse(0, 0, 9, lk % 2 ? 2.2 : 5, 0, 0, TAU); ctx.stroke(); ctx.strokeStyle = lk % 2 ? '#8a8296' : '#b8b2c4'; ctx.lineWidth = 3; ctx.stroke(); ctx.restore(); } } }
    else { ctx.beginPath(); ctx.moveTo(pts[0][0], pts[0][1]); for (let i = 1; i < pts.length - 1; i++) ctx.quadraticCurveTo(pts[i][0], pts[i][1], (pts[i][0] + pts[i + 1][0]) / 2, (pts[i][1] + pts[i + 1][1]) / 2); ctx.lineTo(pts[pts.length - 1][0], pts[pts.length - 1][1]); ctx.strokeStyle = INK; ctx.lineWidth = 9; ctx.stroke(); ctx.strokeStyle = '#b07a45'; ctx.lineWidth = 5; ctx.stroke(); ctx.strokeStyle = 'rgba(60,30,10,.5)'; ctx.lineWidth = 5; ctx.setLineDash([3, 6]); ctx.stroke(); ctx.setLineDash([]);
      const [tx, ty] = pts[pts.length - 1]; ctx.fillStyle = '#b07a45'; ctx.strokeStyle = INK; ctx.lineWidth = 3; ctx.beginPath(); ctx.ellipse(tx, ty + 4, 6, 10, 0, 0, TAU); ctx.fill(); ctx.stroke(); }
    // what it hangs from: a bolted beam on two cables running up out of sight
    ctx.strokeStyle = INK; ctx.lineWidth = 4; ctx.beginPath(); for (const s of [-1, 1]) { ctx.moveTo(ax + s * 24, ay - 10); ctx.lineTo(ax + s * 60, ay - 1400); } ctx.stroke();
    ctx.strokeStyle = '#8a8296'; ctx.lineWidth = 1.6; ctx.stroke();
    ctx.fillStyle = '#5a5468'; ctx.strokeStyle = INK; ctx.lineWidth = 3; ctx.beginPath(); ctx.roundRect(ax - 30, ay - 16, 60, 12, 3); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#c9c3cf'; for (const s of [-1, 1]) { ctx.beginPath(); ctx.arc(ax + s * 22, ay - 10, 2.5, 0, TAU); ctx.fill(); }
    ctx.strokeStyle = INK; ctx.lineWidth = 3; ctx.fillStyle = '#8a8296'; ctx.beginPath(); ctx.arc(ax, ay - 2, 6, 0, TAU); ctx.fill(); ctx.stroke();
  }
  const has = s.up && s.up.grapple;
  for (const h of s.hooks) {
    if (h.x < view.x0 - 60 || h.x > view.x1 + 60 || h.y < view.y0 - 60 || h.y > view.y1 + 60) continue;
    const inReach = has && !P.rope && Math.hypot(h.x - P.x, h.y - P.y + 42) < 480 && h.y < P.y - 70;
    if (inReach) { ctx.fillStyle = `rgba(73,240,255,${0.25 + Math.sin(t * 6) * 0.1})`; ctx.beginPath(); ctx.arc(h.x, h.y, 26, 0, TAU); ctx.fill(); }
    ctx.strokeStyle = INK; ctx.lineWidth = 7; ctx.beginPath(); ctx.arc(h.x, h.y, 12, 0, TAU); ctx.stroke(); ctx.strokeStyle = has ? '#ffd23f' : '#8a8296'; ctx.lineWidth = 4; ctx.stroke();
    ctx.fillStyle = '#3a3448'; ctx.beginPath(); ctx.arc(h.x, h.y - 16, 5, 0, TAU); ctx.fill();
  }
  if (P.rope && P.rope.grapple) { const o = P.rope.o, hx = P.x - Math.sin(o.a) * 40, hy = P.y - Math.cos(o.a) * 40; ctx.strokeStyle = INK; ctx.lineWidth = 5; ctx.beginPath(); ctx.moveTo(o.r.x, o.r.y); ctx.lineTo(hx, hy); ctx.stroke(); ctx.strokeStyle = '#c9c3cf'; ctx.lineWidth = 2.5; ctx.stroke(); }
}
function drawConveyor(cv, t) {
  const y = cv.y, x0 = cv.x0, x1 = cv.x1, dir = Math.sign(cv.v), off = (t * cv.v) % 40;
  ctx.save(); ctx.beginPath(); ctx.rect(x0, y - 4, x1 - x0, 24); ctx.clip();
  ctx.fillStyle = '#2b2632'; ctx.fillRect(x0, y - 2, x1 - x0, 20);
  ctx.strokeStyle = '#ffd23f'; ctx.lineWidth = 3;
  for (let x = x0 - 40 + off; x < x1 + 40; x += 40) { ctx.beginPath(); ctx.moveTo(x - dir * 6, y + 2); ctx.lineTo(x + dir * 4, y + 8); ctx.lineTo(x - dir * 6, y + 14); ctx.stroke(); }
  ctx.restore();
  ctx.fillStyle = '#6a6478'; ctx.strokeStyle = INK; ctx.lineWidth = 2.5;
  for (let x = x0 + 14; x < x1; x += 56) { ctx.save(); ctx.translate(x, y + 9); ctx.rotate(t * cv.v / 9); ctx.beginPath(); ctx.arc(0, 0, 7, 0, TAU); ctx.fill(); ctx.stroke(); ctx.beginPath(); ctx.moveTo(-6, 0); ctx.lineTo(6, 0); ctx.stroke(); ctx.restore(); }
  ctx.strokeStyle = INK; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(x0, y); ctx.lineTo(x1, y); ctx.stroke();
}
function drawBlock(b, T, t, s) {
  const c = b.c, box = b.box;
  ctx.lineJoin = 'round';
  if (b.style === 'gate') {
    if (c.open) { // rolled up into its housing
      ctx.fillStyle = '#2b2632'; ctx.fillRect(box.x0 - 6, box.y0 - 30, box.x1 - box.x0 + 12, 34); ctx.strokeStyle = INK; ctx.lineWidth = 3; ctx.strokeRect(box.x0 - 6, box.y0 - 30, box.x1 - box.x0 + 12, 34);
      ctx.fillStyle = c.sw ? swc(c.col) : '#2ee6a6'; ctx.beginPath(); ctx.arc((box.x0 + box.x1) / 2, box.y0 - 13, 6, 0, TAU); ctx.fill(); return;
    }
    ctx.fillStyle = '#5a5468'; ctx.fill(b.path);
    ctx.strokeStyle = 'rgba(28,18,38,.6)'; ctx.lineWidth = 2; for (let y = box.y0 + 14; y < box.y1; y += 18) { ctx.beginPath(); ctx.moveTo(box.x0, y); ctx.lineTo(box.x1, y); ctx.stroke(); }
    ctx.save(); ctx.clip(b.path); ctx.fillStyle = '#ffd23f'; for (let y = box.y1 - 40; y < box.y1; y += 1) {} ctx.fillRect(box.x0, box.y1 - 30, box.x1 - box.x0, 30); ctx.fillStyle = INK; for (let x = box.x0 - 30; x < box.x1; x += 16) { ctx.beginPath(); ctx.moveTo(x, box.y1); ctx.lineTo(x + 8, box.y1); ctx.lineTo(x + 38, box.y1 - 30); ctx.lineTo(x + 30, box.y1 - 30); ctx.fill(); } ctx.restore();
    ctx.strokeStyle = INK; ctx.lineWidth = 4; ctx.stroke(b.path);
    if (c.lock) { ctx.save(); ctx.translate((box.x0 + box.x1) / 2, box.y1 - 100); ctx.rotate(-Math.PI / 2); drawKey(ctx, swc(c.col)); ctx.restore(); }
    if (c.order) {   // the combination, lit up as you get it right
      const k = s.seqK[c.sw[0]] || 0; ctx.font = '400 22px "Lilita One", sans-serif'; ctx.textAlign = 'center';
      c.order.forEach((sym, i) => { const yy = box.y0 + 40 + i * 34; ctx.fillStyle = i < k ? '#2ee6a6' : '#fff4e2'; ctx.strokeStyle = INK; ctx.lineWidth = 3; roundRect(ctx, box.x0 - 4, yy - 22, box.x1 - box.x0 + 8, 30, 6); ctx.fill(); ctx.stroke(); ctx.fillStyle = INK; ctx.fillText(sym, (box.x0 + box.x1) / 2, yy); });
      ctx.textAlign = 'left';
    }
    if (c.sw) {   // one stripe per lever it needs
      c.cols.forEach((k, i) => { ctx.fillStyle = swc(k); ctx.fillRect(box.x0 + 4, box.y0 + 12 + i * 16, box.x1 - box.x0 - 8, 10); ctx.strokeRect(box.x0 + 4, box.y0 + 12 + i * 16, box.x1 - box.x0 - 8, 10); });
      c.cols.forEach((k, i) => swSym((box.x0 + box.x1) / 2, box.y0 + 17 + i * 16, k, 11));
      ctx.fillStyle = swc(c.col); ctx.beginPath(); ctx.arc((box.x0 + box.x1) / 2, box.y1 - 60, 7, 0, TAU); ctx.fill(); ctx.stroke(); return; }
    const blink = Math.sin(t * 6) > 0; ctx.fillStyle = blink ? '#ff3a3a' : '#7a1a1a'; ctx.beginPath(); ctx.arc((box.x0 + box.x1) / 2, box.y1 - 60, 7, 0, TAU); ctx.fill(); ctx.stroke();
    return;
  }
  if (b.style === 'crate') { ctx.fillStyle = pattern('crate'); ctx.fill(b.path); ctx.strokeStyle = INK; ctx.lineWidth = 4; ctx.stroke(b.path); ctx.strokeStyle = 'rgba(28,18,38,.6)'; ctx.lineWidth = 5; ctx.beginPath(); ctx.moveTo(box.x0 + 6, box.y0 + 6); ctx.lineTo(box.x1 - 6, box.y1 - 6); ctx.moveTo(box.x1 - 6, box.y0 + 6); ctx.lineTo(box.x0 + 6, box.y1 - 6); ctx.stroke(); ctx.strokeStyle = T.neon; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(box.x0, box.y0); ctx.lineTo(box.x1, box.y0); ctx.stroke(); return; }
  if (b.style === 'pipe') {
    // a fat pipe housing: the tunnel you slide under
    const g = ctx.createLinearGradient(0, box.y1 - 70, 0, box.y1); g.addColorStop(0, '#4a4458'); g.addColorStop(0.5, '#8a8296'); g.addColorStop(1, '#3a3448');
    ctx.fillStyle = pattern(T.btex || (T.tex === 'tile' ? 'tile' : 'steel')); ctx.fill(b.path);
    ctx.fillStyle = g; ctx.fillRect(box.x0, box.y1 - 70, box.x1 - box.x0, 70);
    ctx.fillStyle = '#ffd23f'; ctx.fillRect(box.x0, box.y1 - 12, box.x1 - box.x0, 6);
    ctx.fillStyle = INK; for (let x = box.x0; x < box.x1; x += 20) ctx.fillRect(x, box.y1 - 12, 10, 6);
    for (let x = box.x0 + 30; x < box.x1 - 10; x += 90) { ctx.fillStyle = '#2b2238'; ctx.fillRect(x, box.y1 - 72, 14, 74); }
    ctx.strokeStyle = INK; ctx.lineWidth = 4; ctx.stroke(b.path);
    ctx.fillStyle = 'rgba(255,255,255,.85)'; ctx.font = '400 22px "Lilita One", sans-serif'; ctx.fillText('▼ SLIDE', box.x0 + 12, box.y1 - 30);
    return;
  }
  ctx.fillStyle = pattern(T.btex || (T.tex === 'rust' ? 'rustplate' : T.tex)); ctx.fill(b.path);
  if (b.style === 'edge') { ctx.fillStyle = 'rgba(20,12,26,.55)'; ctx.fill(b.path); ctx.strokeStyle = INK; ctx.lineWidth = 5; ctx.stroke(b.path); return; }
  ctx.save(); ctx.clip(b.path); ctx.strokeStyle = 'rgba(0,0,0,.3)'; ctx.lineWidth = 16; ctx.stroke(b.path); ctx.restore();
  ctx.strokeStyle = INK; ctx.lineWidth = 4; ctx.stroke(b.path);
  ctx.strokeStyle = T.neon; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(box.x0, box.y0); ctx.lineTo(box.x1, box.y0); ctx.stroke();
}
function drawGirder(gd, T, t, s) {
  if (gd.c.mover) return drawMover(gd, t, s);
  if (gd.c.crumble) return drawCrumble(gd, t, s);
  const x0 = gd.x0, x1 = gd.x1, y = gd.y, ph = gd.c.phase;
  if (gd.c.sw) {
    const c = swc(gd.c.col);
    if (!s.swOn(gd.c)) { // switched off: a ghost of it, so you can see what the lever would bring back
      ctx.fillStyle = 'rgba(28,18,38,.18)'; ctx.fillRect(x0, y, x1 - x0, 14);
      ctx.strokeStyle = INK; ctx.lineWidth = 5; ctx.setLineDash([10, 8]); ctx.strokeRect(x0, y, x1 - x0, 14);
      ctx.strokeStyle = c; ctx.lineWidth = 2.5; ctx.strokeRect(x0, y, x1 - x0, 14); ctx.setLineDash([]); return;
    }
    ctx.fillStyle = '#2b2632'; ctx.strokeStyle = INK; ctx.lineWidth = 3; ctx.fillRect(x0, y, x1 - x0, 14); ctx.strokeRect(x0, y, x1 - x0, 14);
    ctx.fillStyle = c; ctx.fillRect(x0 + 3, y + 3, x1 - x0 - 6, 4); swSym((x0 + x1) / 2, y + 7, gd.c.col, 12);
    ctx.fillStyle = 'rgba(255,255,255,.5)'; for (let x = x0 + 10; x < x1 - 10; x += 26) ctx.fillRect(x, y + 9, 12, 2);
    return;
  }
  if (ph) {
    const on = s.active(gd.seg), p = (s.t + (ph.off || 0)) % ph.period, warn = on && p > ph.on - 0.5;
    if (!on) { ctx.strokeStyle = 'rgba(255,79,168,.35)'; ctx.setLineDash([6, 8]); ctx.lineWidth = 2; ctx.strokeRect(x0, y, x1 - x0, 14); ctx.setLineDash([]); return; }
    const a = warn ? (Math.sin(t * 40) > 0 ? 0.35 : 0.85) : 0.85;
    ctx.fillStyle = `rgba(255,79,168,${a * 0.5})`; ctx.fillRect(x0, y, x1 - x0, 14);
    ctx.strokeStyle = `rgba(255,170,220,${a})`; ctx.lineWidth = 3; ctx.strokeRect(x0, y, x1 - x0, 14);
    ctx.fillStyle = `rgba(255,255,255,${a * 0.6})`; for (let x = x0 + 8; x < x1 - 8; x += 22) ctx.fillRect(x, y + 5, 10, 3);
    return;
  }
  if (T.tex === 'dirt' || T.wood) {
    ctx.fillStyle = '#c48a45'; ctx.strokeStyle = INK; ctx.lineWidth = 3; roundRect(ctx, x0, y, x1 - x0, 13, 4); ctx.fill(); ctx.stroke();
    ctx.strokeStyle = 'rgba(28,18,38,.45)'; ctx.lineWidth = 2; ctx.beginPath(); for (let x = x0 + 46; x < x1 - 10; x += 46) { ctx.moveTo(x, y + 2); ctx.lineTo(x, y + 11); } ctx.stroke();
    ctx.fillStyle = '#e0a860'; ctx.fillRect(x0 + 4, y + 2, x1 - x0 - 8, 3);
    ctx.fillStyle = INK; for (const x of [x0 + 10, x1 - 10]) { ctx.beginPath(); ctx.arc(x, y + 7, 2, 0, TAU); ctx.fill(); }
    return;
  }
  ctx.fillStyle = '#6a6478'; ctx.strokeStyle = INK; ctx.lineWidth = 3;
  ctx.fillRect(x0, y, x1 - x0, 6); ctx.strokeRect(x0, y, x1 - x0, 6);
  ctx.fillRect(x0, y + 14, x1 - x0, 5); ctx.strokeRect(x0, y + 14, x1 - x0, 5);
  ctx.beginPath(); for (let x = x0; x < x1 - 4; x += 18) { ctx.moveTo(x, y + 6); ctx.lineTo(x + 9, y + 14); ctx.lineTo(x + 18, y + 6); } ctx.lineWidth = 2.5; ctx.stroke();
  ctx.strokeStyle = T.edge; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(x0, y); ctx.lineTo(x1, y); ctx.stroke();
}
function drawHaz(h, t, s, T) {
  if (h.k === 'molten') {
    if (h.x1 < view.x0 || h.x0 > view.x1) return;
    const g = ctx.createLinearGradient(0, h.y, 0, h.y + 300); g.addColorStop(0, '#ffde5a'); g.addColorStop(0.15, '#ff8a1e'); g.addColorStop(1, '#8a1e0a');
    ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(h.x0, h.y1);
    for (let x = h.x0; x <= h.x1; x += 16) ctx.lineTo(x, h.y + Math.sin(x * 0.04 + t * 3) * 4);
    ctx.lineTo(h.x1, h.y1); ctx.closePath(); ctx.fill();
    // the rock basin under it: in the theme's ground, with a lumpy underside, so from the storey below it is a slab
    // of hillside and not a slab of lava hanging in the air
    const top = h.y + 60, bot = (h.base || h.y1 || h.y + 220) + 6, x0 = h.x0 - 6, x1 = h.x1 + 6;
    ctx.save(); ctx.beginPath(); ctx.moveTo(x0, top); ctx.quadraticCurveTo((x0 + x1) / 2, top + 26, x1, top); ctx.lineTo(x1, bot);
    for (let x = x1; x >= x0; x -= 22) { const u = (x - x0) / (x1 - x0), edge = Math.min(1, Math.min(u, 1 - u) * 5); ctx.lineTo(x, bot - ((Math.sin(x * 0.031) * 0.5 + 0.5) * 14 + (Math.sin(x * 0.13) * 0.5 + 0.5) * 6) * edge); }
    ctx.lineTo(x0, bot); ctx.closePath();
    ctx.fillStyle = T && T.tex ? pattern(T.tex) : '#5a3a2a'; ctx.fill();
    const sg = ctx.createLinearGradient(0, top, 0, bot); sg.addColorStop(0, 'rgba(255,110,30,.45)'); sg.addColorStop(0.35, 'rgba(10,5,20,.05)'); sg.addColorStop(1, 'rgba(10,5,20,.45)'); ctx.fillStyle = sg; ctx.fill();
    ctx.strokeStyle = 'rgba(20,10,30,.75)'; ctx.lineWidth = 3; ctx.stroke(); ctx.restore();
    // glow above
    const gl = ctx.createLinearGradient(0, h.y - 120, 0, h.y); gl.addColorStop(0, 'rgba(255,120,30,0)'); gl.addColorStop(1, 'rgba(255,140,40,.35)'); ctx.fillStyle = gl; ctx.fillRect(h.x0, h.y - 120, h.x1 - h.x0, 120);
    // bubbles
    const r = srnd((h.x0 | 0) + 3); for (let i = 0; i < (h.x1 - h.x0) / 50; i++) { const bx = h.x0 + r() * (h.x1 - h.x0), ph = (t * (0.6 + r()) + r()) % 1; ctx.fillStyle = `rgba(255,240,150,${1 - ph})`; ctx.beginPath(); ctx.arc(bx, h.y + 6 - ph * 10, 3 + ph * 6, 0, TAU); ctx.fill(); }
    if (Math.random() < 0.08 && !calm()) puff(h.x0 + Math.random() * (h.x1 - h.x0), h.y, { vx: rand(-30, 30), vy: rand(-200, -80), g: 600, life: 0.6, r: 2.5, col: '#ffcf5a' });
  } else if (h.k === 'piston') {
    if (h.x < view.x0 - 200 || h.x > view.x1 + 200) return;
    const st = pistonY(h, s.t), x0 = h.x - h.w / 2;
    // housing up top
    ctx.fillStyle = '#3a3448'; ctx.strokeStyle = INK; ctx.lineWidth = 4; ctx.fillRect(x0 - 16, h.top - 420, h.w + 32, 360); ctx.strokeRect(x0 - 16, h.top - 420, h.w + 32, 360);
    ctx.fillStyle = '#ffd23f'; ctx.fillRect(x0 - 16, h.top - 74, h.w + 32, 14); ctx.fillStyle = INK; for (let x = x0 - 16; x < x0 + h.w + 16; x += 18) ctx.fillRect(x, h.top - 74, 9, 14);
    // rod
    ctx.fillStyle = '#c9c3cf'; ctx.fillRect(h.x - 14, h.top - 60, 28, st.y - h.top + 60); ctx.strokeRect(h.x - 14, h.top - 60, 28, st.y - h.top + 60);
    ctx.fillStyle = 'rgba(255,255,255,.5)'; ctx.fillRect(h.x - 8, h.top - 60, 5, st.y - h.top + 60);
    // the head
    ctx.fillStyle = st.warn > 0 ? (Math.sin(t * 50) > 0 ? '#ff6a3a' : '#8a8296') : '#8a8296'; ctx.fillRect(x0, st.y, h.w, 44); ctx.strokeRect(x0, st.y, h.w, 44);
    ctx.fillStyle = '#4a4458'; ctx.fillRect(x0 + 6, st.y + 30, h.w - 12, 10);
    // a warning shadow on the ground
    if (st.warn > 0 || st.danger) { ctx.fillStyle = `rgba(255,40,40,${0.15 + (st.warn || 1) * 0.25})`; ctx.fillRect(x0, h.yg - 6, h.w, 6); }
    if (st.slam && !h.slammed && !G.ghost) { h.slammed = true; const d = Math.abs(h.x - s.P.x); if (d < 900) { SFX.slam(clamp(1 - d / 900, 0.1, 1)); if (d < 500) shake(5); sparks(h.x - h.w / 2, h.yg - 4, 5, Math.PI, 1, 300); sparks(h.x + h.w / 2, h.yg - 4, 5, 0, 1, 300); steam(h.x, h.yg - 10, 4, 0, -40); } }
    if (!st.slam) h.slammed = false;
  } else if (h.k === 'laser') {
    if (h.x < view.x0 - 50 || h.x > view.x1 + 50) return;
    const on = laserOn(h, s.t);
    ctx.fillStyle = '#3a3448'; ctx.strokeStyle = INK; ctx.lineWidth = 3;
    ctx.fillRect(h.x - 12, h.y0 - 22, 24, 22); ctx.strokeRect(h.x - 12, h.y0 - 22, 24, 22);
    ctx.fillRect(h.x - 14, h.y1 - 10, 28, 10); ctx.strokeRect(h.x - 14, h.y1 - 10, 28, 10);
    ctx.fillStyle = on > 0 ? '#ff3a3a' : on < 0 ? (Math.sin(t * 40) > 0 ? '#ff3a3a' : '#5a1a1a') : '#5a1a1a'; ctx.fillRect(h.x - 5, h.y0 - 6, 10, 6);
    if (on > 0) {
      const w = 6 + Math.sin(t * 60) * 1.5;
      ctx.fillStyle = 'rgba(255,40,60,.25)'; ctx.fillRect(h.x - w * 2.2, h.y0, w * 4.4, h.y1 - h.y0 - 10);
      ctx.fillStyle = '#ff3a4a'; ctx.fillRect(h.x - w / 2, h.y0, w, h.y1 - h.y0 - 10);
      ctx.fillStyle = '#ffe0e0'; ctx.fillRect(h.x - 1.5, h.y0, 3, h.y1 - h.y0 - 10);
    } else if (on < 0) { ctx.strokeStyle = 'rgba(255,60,60,.45)'; ctx.setLineDash([6, 10]); ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(h.x, h.y0); ctx.lineTo(h.x, h.y1 - 10); ctx.stroke(); ctx.setLineDash([]); }
  }
}
function drawMoltenFront(h, t) {
  if (h.x1 < view.x0 || h.x0 > view.x1) return;
  ctx.strokeStyle = '#fff1a0'; ctx.lineWidth = 3; ctx.beginPath();
  for (let x = h.x0; x <= h.x1; x += 16) { const y = h.y + Math.sin(x * 0.04 + t * 3) * 4; x === h.x0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y); }
  ctx.stroke();
}
function drawLift(z, t, s) {
  const w = z.x1 - z.x0, h = z.y1 - z.y0;
  if (z.sw && !s.swOn(z)) {   // switched off: just the base and a dotted outline
    ctx.strokeStyle = 'rgba(150,230,255,.25)'; ctx.setLineDash([6, 10]); ctx.lineWidth = 2; ctx.strokeRect(z.x0, z.y0, w, h - 14); ctx.setLineDash([]);
    ctx.fillStyle = '#3a3448'; ctx.strokeStyle = INK; ctx.fillRect(z.x0 - 8, z.y1 - 14, w + 16, 14); ctx.strokeRect(z.x0 - 8, z.y1 - 14, w + 16, 14);
    ctx.fillStyle = swc(z.col); ctx.fillRect(z.x0, z.y1 - 10, w, 4); return;
  }
  const g = ctx.createLinearGradient(0, z.y0, 0, z.y1); g.addColorStop(0, 'rgba(73,200,255,0)'); g.addColorStop(1, 'rgba(73,200,255,.35)');
  ctx.fillStyle = g; ctx.fillRect(z.x0, z.y0, w, h);
  ctx.strokeStyle = 'rgba(150,230,255,.7)'; ctx.lineWidth = 3;
  for (let i = 0; i < 6; i++) { const y = z.y1 - ((t * 260 + i * h / 6) % h), a = Math.min(1, (y - z.y0) / 80); ctx.globalAlpha = a; ctx.beginPath(); ctx.moveTo(z.x0 + w * 0.3, y + 10); ctx.lineTo(z.x0 + w / 2, y); ctx.lineTo(z.x0 + w * 0.7, y + 10); ctx.stroke(); }
  ctx.globalAlpha = 1;
  ctx.fillStyle = '#3a3448'; ctx.strokeStyle = INK; ctx.fillRect(z.x0 - 8, z.y1 - 14, w + 16, 14); ctx.strokeRect(z.x0 - 8, z.y1 - 14, w + 16, 14);
  ctx.fillStyle = z.sw ? swc(z.col) : '#49c8ff'; ctx.fillRect(z.x0, z.y1 - 10, w, 4);
}
/* ---------------- levers, targets and the things they switch ---------------- */
function drawBeacon(it, t) {
  const x = it.x, y = it.y;
  ctx.save(); ctx.translate(x, y); ctx.strokeStyle = INK; ctx.lineWidth = 3; ctx.lineJoin = 'round';
  ctx.fillStyle = '#3a3448'; ctx.fillRect(-4, 0, 8, 26); ctx.strokeRect(-4, 0, 8, 26);
  ctx.beginPath(); ctx.moveTo(-24, -14); ctx.lineTo(24, -14); ctx.lineTo(14, 2); ctx.lineTo(-14, 2); ctx.closePath(); ctx.fillStyle = '#6a6478'; ctx.fill(); ctx.stroke();
  ctx.fillStyle = swc(it.col); ctx.fillRect(-14, -10, 28, 4);
  if (!it.on) { ctx.fillStyle = '#ff6a2e'; ctx.globalAlpha = 0.4 + Math.sin(t * 4 + x) * 0.2; ctx.beginPath(); ctx.arc(0, -16, 3, 0, TAU); ctx.fill(); ctx.restore(); return; }
  for (const [s, col] of [[1, '#ff6a2e'], [0.7, '#ffb03a'], [0.4, '#fff6b0']]) {
    const f = Math.sin(t * 13 + s * 7) * 3, h = 44 * s + Math.sin(t * 9 + s) * 5;
    ctx.fillStyle = col; ctx.beginPath(); ctx.moveTo(-16 * s, -14); ctx.quadraticCurveTo(-18 * s, -14 - h * 0.5, f, -14 - h); ctx.quadraticCurveTo(18 * s, -14 - h * 0.5, 16 * s, -14); ctx.closePath(); ctx.fill();
  }
  ctx.restore();
}
function drawKey(g, col) {
  g.strokeStyle = INK; g.lineWidth = 3; g.fillStyle = col;
  g.beginPath(); g.arc(-10, 0, 9, 0, TAU); g.fill(); g.stroke(); g.fillStyle = '#fff4e2'; g.beginPath(); g.arc(-10, 0, 3.5, 0, TAU); g.fill(); g.stroke();
  g.fillStyle = col; g.fillRect(-2, -3, 22, 6); g.strokeRect(-2, -3, 22, 6); g.fillRect(12, 3, 4, 6); g.strokeRect(12, 3, 4, 6); g.fillRect(17, 3, 3, 5); g.strokeRect(17, 3, 3, 5);
}
const SWC = ['#49f0ff', '#ffd23f', '#ff5fa2', '#7fd862', '#b08cff'];
// Okabe-Ito: colours that stay apart for every kind of colour blindness; and a symbol per switch, so colour is never the only clue
const SWC_CB = ['#56B4E9', '#E69F00', '#CC79A7', '#009E73', '#F0E442'], SWSYM = ['●', '▲', '■', '◆', '★'];
const swc = i => (PR().cb ? SWC_CB : SWC)[(i || 0) % SWC.length];
function swSym(x, y, i, size) { if (!PR().cb) return; ctx.font = `400 ${size || 14}px "Lilita One", sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.lineWidth = 3; ctx.strokeStyle = INK; ctx.strokeText(SWSYM[(i || 0) % SWSYM.length], x, y); ctx.fillStyle = '#fff'; ctx.fillText(SWSYM[(i || 0) % SWSYM.length], x, y); ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic'; }
function drawLever(it, t) {
  const x = it.x, y = it.y, c = swc(it.col);
  ctx.lineJoin = 'round'; ctx.lineCap = 'round';
  if (it.shot) {
    // a target on a bracket: shoot it
    ctx.strokeStyle = INK; ctx.lineWidth = 6; ctx.beginPath(); ctx.moveTo(x, y + 20); ctx.lineTo(x, y + 44); ctx.stroke();
    ctx.strokeStyle = '#6a6478'; ctx.lineWidth = 3; ctx.stroke();
    const rings = it.on ? ['#2ee6a6', '#0c0812', '#2ee6a6'] : ['#fff', c, '#fff'];
    if (!it.on) { ctx.fillStyle = 'rgba(255,255,255,.15)'; ctx.beginPath(); ctx.arc(x, y, 30 + Math.sin(t * 6) * 3, 0, TAU); ctx.fill(); }
    [22, 15, 8].forEach((r, i) => { ctx.fillStyle = rings[i]; ctx.strokeStyle = INK; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill(); ctx.stroke(); });
    ctx.fillStyle = INK; ctx.beginPath(); ctx.arc(x, y, 3, 0, TAU); ctx.fill();
    return;
  }
  // a combination lever has its symbol on a plate above it
  if (it.seq) { ctx.font = '400 26px "Lilita One", sans-serif'; ctx.textAlign = 'center'; ctx.fillStyle = it.on ? '#2ee6a6' : '#fff4e2'; ctx.strokeStyle = INK; ctx.lineWidth = 3; roundRect(ctx, x - 20, y - 98, 40, 34, 8); ctx.fill(); ctx.stroke(); ctx.fillStyle = INK; ctx.fillText(it.seq.sym, x, y - 72); ctx.textAlign = 'left'; }
  // the stick leans left when off, right when on
  const a = it.on ? 0.65 : -0.65, tx = x + Math.sin(a) * 34, ty = y - 10 - Math.cos(a) * 34;
  ctx.strokeStyle = INK; ctx.lineWidth = 8; ctx.beginPath(); ctx.moveTo(x, y - 10); ctx.lineTo(tx, ty); ctx.stroke();
  ctx.strokeStyle = '#b8b0c8'; ctx.lineWidth = 4; ctx.stroke();
  ctx.fillStyle = c; ctx.strokeStyle = INK; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(tx, ty, 8, 0, TAU); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#3a3448'; roundRect(ctx, x - 22, y - 14, 44, 14, 4); ctx.fill(); ctx.stroke();
  ctx.fillStyle = it.on ? '#2ee6a6' : '#ff3a3a'; ctx.beginPath(); ctx.arc(x + 13, y - 7, 3.5, 0, TAU); ctx.fill();
  ctx.fillStyle = c; ctx.fillRect(x - 17, y - 9, 18, 4); swSym(x - 32, y - 8, it.col);
  if (it.time && !it.on) { ctx.font = '400 15px "Lilita One", sans-serif'; ctx.textAlign = 'center'; ctx.lineWidth = 4; ctx.strokeStyle = INK; ctx.strokeText('⏱ ' + it.time + 's', x, y - 56); ctx.fillStyle = '#fff'; ctx.fillText('⏱ ' + it.time + 's', x, y - 56); ctx.textAlign = 'left'; }
  if (it.left > 0) {
    const f = it.left / it.time;
    ctx.strokeStyle = INK; ctx.lineWidth = 8; ctx.beginPath(); ctx.arc(x, y - 66, 13, 0, TAU); ctx.stroke();
    ctx.strokeStyle = f < 0.3 && Math.sin(t * 20) > 0 ? '#ff3a3a' : c; ctx.lineWidth = 5; ctx.beginPath(); ctx.arc(x, y - 66, 13, -Math.PI / 2, -Math.PI / 2 + TAU * f); ctx.stroke();
  }
  if (it.near && G.mode === 'play' && !(it.on && (it.once || it.time))) {
    const tip = IN.touchMode ? 'push ▲ to pull' : 'W to pull';
    ctx.font = '400 18px "Lilita One", sans-serif'; ctx.textAlign = 'center'; ctx.lineWidth = 5; ctx.strokeStyle = INK; ctx.strokeText(tip, x, y - 90 - Math.abs(Math.sin(t * 5)) * 5); ctx.fillStyle = '#fff'; ctx.fillText(tip, x, y - 90 - Math.abs(Math.sin(t * 5)) * 5); ctx.textAlign = 'left';
  }
}
function drawSign(sg) {
  // (set the alignment too: something drawn before can leave the text centred, which shoves it off the board)
  ctx.font = '600 17px Fredoka, sans-serif'; ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
  // the wrapped lines are kept on the sign (measuring text every frame adds up); redone if the controls change
  // or the font finishes loading
  const mode = (IN.touchMode ? 1 : 0) + (document.fonts && document.fonts.status === 'loaded' ? 2 : 0);
  if (!sg.lines || sg.linesMode !== mode) { const txt = (sg.text.split('|')[IN.touchMode ? 1 : 0] || sg.text.split('|')[0]); sg.lines = wrap(txt, 250); sg.linesMode = mode; }
  const lines = sg.lines, w = 280, h = lines.length * 21 + 18;
  const x = sg.x - w / 2, y = sg.y - h;
  ctx.strokeStyle = INK; ctx.lineWidth = 6; ctx.beginPath(); ctx.moveTo(sg.x, sg.y); ctx.lineTo(sg.x, sg.y + 400); ctx.stroke();
  ctx.strokeStyle = '#6a6478'; ctx.lineWidth = 3; ctx.stroke();
  ctx.fillStyle = 'rgba(255,244,226,.95)'; ctx.strokeStyle = INK; ctx.lineWidth = 4; roundRect(ctx, x, y, w, h, 12); ctx.fill(); ctx.stroke();
  ctx.fillStyle = INK; lines.forEach((l, i) => ctx.fillText(l, x + 14, y + 26 + i * 21));
}
function wrap(text, max) {
  const words = text.split(' '), out = []; let line = '';
  for (const w of words) { const tst = line ? line + ' ' + w : w; if (ctx.measureText(tst).width > max && line) { out.push(line); line = w; } else line = tst; }
  if (line) out.push(line); return out;
}
function drawCp(it, t) {
  ctx.strokeStyle = INK; ctx.lineWidth = 7; ctx.beginPath(); ctx.moveTo(it.x, it.y); ctx.lineTo(it.x, it.y - 110); ctx.stroke();
  ctx.strokeStyle = '#8a8296'; ctx.lineWidth = 3; ctx.stroke();
  ctx.fillStyle = it.on ? '#2ee6a6' : '#ff4f5f'; ctx.strokeStyle = INK; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(it.x, it.y - 116, 10, 0, TAU); ctx.fill(); ctx.stroke();
  if (it.on) { ctx.fillStyle = 'rgba(46,230,166,.25)'; ctx.beginPath(); ctx.arc(it.x, it.y - 116, 22 + Math.sin(t * 5) * 3, 0, TAU); ctx.fill();
    const wv = Math.sin(t * 6) * 4; ctx.fillStyle = '#2ee6a6'; ctx.beginPath(); ctx.moveTo(it.x + 3, it.y - 100); ctx.quadraticCurveTo(it.x + 24, it.y - 98 + wv, it.x + 42, it.y - 92); ctx.lineTo(it.x + 3, it.y - 80); ctx.closePath(); ctx.fill(); ctx.stroke(); }
  ctx.fillStyle = '#3a3448'; ctx.fillRect(it.x - 14, it.y - 8, 28, 8); ctx.strokeRect(it.x - 14, it.y - 8, 28, 8);
}

/* ---------------- secret tunnels ----------------
   From outside: plain rock, give or take a few cracks round the foot of the cliff and a little dust drifting out.
   Step in and the rock fades away to show the tunnel (and you, in it). */
function tunnelIn(z, P) { return P.x > z.x0 - 6 && P.x < z.x1 + 20 && P.y > z.y0 - 30 && P.y < z.y1 + 20; }
function hiddenSeen(it, s) { for (const z of s.L.zones) if (z.k === 'hidden' && it.x >= z.x0 && it.x <= z.x1 + 40 && it.y >= z.y0 - 60 && it.y <= z.y1 + 10) return (z.rev || 0) > 0.4; return true; }
function drawProp(p, t) {
  const x = p.x, y = p.y; ctx.save(); ctx.lineJoin = 'round'; ctx.strokeStyle = INK; ctx.lineWidth = 3;
  if (p.k === 'lantern') {
    // a timber post with an arm and a lantern swinging gently on it
    ctx.fillStyle = '#5a3c22'; ctx.fillRect(x - 6, y - 150, 12, 152); ctx.strokeRect(x - 6, y - 150, 12, 152); ctx.fillRect(x - 6, y - 150, 46, 10); ctx.strokeRect(x - 6, y - 150, 46, 10);
    const a = Math.sin(t * 1.4 + p.ph) * 0.12; ctx.translate(x + 34, y - 140); ctx.rotate(a); ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, 16); ctx.stroke();
    ctx.fillStyle = '#2a2420'; ctx.fillRect(-9, 14, 18, 6); ctx.fillStyle = '#ffd890'; ctx.fillRect(-7, 20, 14, 18); ctx.strokeRect(-7, 20, 14, 18); ctx.fillStyle = '#2a2420'; ctx.fillRect(-9, 38, 18, 5);
  } else if (p.k === 'brazier') {
    // an iron bowl on a stand, full of fire
    ctx.fillStyle = '#2a2430'; ctx.fillRect(x - 4, y - 60, 8, 62); ctx.beginPath(); ctx.moveTo(x - 22, y); ctx.lineTo(x, y - 20); ctx.lineTo(x + 22, y); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(x - 26, y - 70); ctx.lineTo(x + 26, y - 70); ctx.lineTo(x + 16, y - 52); ctx.lineTo(x - 16, y - 52); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.globalCompositeOperation = 'lighter';
    for (let k = 0; k < 4; k++) { const fx = x - 14 + k * 9, h = 22 + Math.sin(t * 11 + k * 2 + p.ph) * 8 + Math.sin(t * 23 + k) * 4; const g = ctx.createLinearGradient(0, y - 70 - h, 0, y - 66); g.addColorStop(0, 'rgba(255,200,80,0)'); g.addColorStop(1, 'rgba(255,140,40,.95)'); ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(fx - 7, y - 68); ctx.quadraticCurveTo(fx - 4, y - 70 - h * 0.6, fx, y - 70 - h); ctx.quadraticCurveTo(fx + 4, y - 70 - h * 0.6, fx + 7, y - 68); ctx.fill(); }
    if (Math.random() < 0.08 && !calm()) sparks(x + rand(-12, 12), y - 80, 1, -Math.PI / 2, 0.8, 120, '#ffb03a');
  } else if (p.k === 'magvent') {
    // a crack in the floor breathing out heat: a glowing mound, shimmering, now and then spitting sparks
    const pu = 0.7 + Math.sin(t * 3 + p.ph) * 0.3;
    ctx.fillStyle = '#2a1410'; ctx.beginPath(); ctx.moveTo(x - 30, y + 2); ctx.quadraticCurveTo(x, y - 26, x + 30, y + 2); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.globalCompositeOperation = 'lighter'; const g = ctx.createRadialGradient(x, y - 10, 0, x, y - 10, 40); g.addColorStop(0, `rgba(255,200,90,${0.8 * pu})`); g.addColorStop(1, 'rgba(255,80,20,0)'); ctx.fillStyle = g; ctx.fillRect(x - 40, y - 50, 80, 56);
    ctx.strokeStyle = `rgba(255,220,120,${pu})`; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.moveTo(x - 12, y - 4); ctx.lineTo(x - 3, y - 14); ctx.lineTo(x + 5, y - 8); ctx.lineTo(x + 12, y - 16); ctx.stroke();
    if (Math.random() < 0.05 && !calm()) sparks(x, y - 14, 2, -Math.PI / 2, 0.8, 220, '#ffb03a');
  } else if (p.k === 'campfire') {
    // a little campfire: crossed logs, a ring of stones, flames, and sparks going up
    ctx.fillStyle = '#5a5468'; for (let k = -2; k <= 2; k++) { ctx.beginPath(); ctx.ellipse(x + k * 11, y - 3, 7, 5, 0, 0, TAU); ctx.fill(); ctx.stroke(); }
    ctx.fillStyle = '#6a4228'; ctx.save(); ctx.translate(x, y - 8); for (const a of [-0.4, 0.4]) { ctx.save(); ctx.rotate(a); ctx.fillRect(-18, -4, 36, 8); ctx.strokeRect(-18, -4, 36, 8); ctx.restore(); } ctx.restore();
    ctx.globalCompositeOperation = 'lighter';
    for (let k = 0; k < 4; k++) { const fx = x - 10 + k * 7, h = 26 + Math.sin(t * 12 + k * 2 + p.ph) * 8; const g = ctx.createLinearGradient(0, y - 10 - h, 0, y - 8); g.addColorStop(0, 'rgba(255,220,100,0)'); g.addColorStop(1, 'rgba(255,140,40,.95)'); ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(fx - 7, y - 8); ctx.quadraticCurveTo(fx - 3, y - 10 - h * 0.6, fx, y - 10 - h); ctx.quadraticCurveTo(fx + 3, y - 10 - h * 0.6, fx + 7, y - 8); ctx.fill(); }
    if (Math.random() < 0.1 && !calm()) sparks(x + rand(-8, 8), y - 30, 1, -Math.PI / 2, 0.6, 140, '#ffb03a');
  } else if (p.k === 'candle') {
    // a tall iron candle stand, wax dripping, flame wobbling
    ctx.fillStyle = '#2a2430'; ctx.fillRect(x - 3, y - 50, 6, 52); ctx.beginPath(); ctx.moveTo(x - 16, y); ctx.lineTo(x, y - 14); ctx.lineTo(x + 16, y); ctx.stroke(); ctx.fillRect(x - 12, y - 54, 24, 6);
    ctx.fillStyle = '#f2ead6'; ctx.fillRect(x - 6, y - 78, 12, 26); ctx.strokeRect(x - 6, y - 78, 12, 26); ctx.beginPath(); ctx.moveTo(x + 6, y - 72); ctx.quadraticCurveTo(x + 9, y - 66, x + 7, y - 60); ctx.lineWidth = 3; ctx.strokeStyle = '#f2ead6'; ctx.stroke();
    const fl = Math.sin(t * 13 + p.ph) * 2; ctx.fillStyle = '#ffd27a'; ctx.beginPath(); ctx.moveTo(x - 4, y - 78); ctx.quadraticCurveTo(x + fl, y - 96, x + 4, y - 78); ctx.fill();
  } else if (p.k === 'anemone') {
    // a glowing sea anemone, its fronds waving
    for (let k = 0; k < 9; k++) { const a = -Math.PI / 2 + (k - 4) * 0.24, l = 30 + (k % 3) * 8, w = Math.sin(t * 2 + k + p.ph) * 0.2; ctx.strokeStyle = INK; ctx.lineWidth = 5; ctx.beginPath(); ctx.moveTo(x, y - 6); ctx.quadraticCurveTo(x + Math.cos(a + w) * l * 0.6, y - 6 + Math.sin(a + w) * l * 0.6, x + Math.cos(a + w * 2) * l, y - 6 + Math.sin(a + w * 2) * l); ctx.stroke(); ctx.strokeStyle = k % 2 ? '#c88aff' : '#e8b8ff'; ctx.lineWidth = 2.5; ctx.stroke(); }
    ctx.fillStyle = '#5a2a6a'; ctx.beginPath(); ctx.ellipse(x, y - 4, 16, 8, 0, 0, TAU); ctx.fill(); ctx.lineWidth = 3; ctx.stroke();
  } else if (p.k === 'runestone') {
    // a standing stone with a rune that glows and fades like breathing
    const pu = 0.55 + Math.sin(t * 1.5 + p.ph) * 0.35;
    ctx.fillStyle = '#26363a'; ctx.beginPath(); ctx.moveTo(x - 16, y + 2); ctx.lineTo(x - 13, y - 64); ctx.quadraticCurveTo(x, y - 76, x + 13, y - 64); ctx.lineTo(x + 16, y + 2); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.strokeStyle = `rgba(140,255,225,${pu})`; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(x - 6, y - 52); ctx.lineTo(x + 6, y - 52); ctx.moveTo(x, y - 52); ctx.lineTo(x, y - 24); ctx.moveTo(x - 7, y - 36); ctx.lineTo(x + 7, y - 28); ctx.stroke();
    ctx.fillStyle = '#3a7a5a'; ctx.beginPath(); ctx.ellipse(x - 8, y - 4, 12, 5, 0, 0, TAU); ctx.fill();
  } else {
    // glowing mushrooms
    for (const [dx, h, w, col] of [[-14, 22, 13, '#7affd0'], [6, 34, 18, '#8ae8ff'], [22, 16, 10, '#c8ff7a']]) { ctx.fillStyle = '#d8e8e0'; ctx.fillRect(x + dx - 2, y - h, 4, h); ctx.fillStyle = col; ctx.beginPath(); ctx.ellipse(x + dx, y - h, w, w * 0.55, 0, Math.PI, 0); ctx.closePath(); ctx.fill(); ctx.lineWidth = 2; ctx.stroke(); }
  }
  ctx.restore();
}
function drawTunnels(s, t) {
  const P = s.P, T = THEMES[G.level.theme] || THEMES.meadow;
  for (const z of s.L.zones) {
    if (z.k !== 'hidden' || z.x1 < view.x0 - 100 || z.x0 > view.x1 + 100 || z.y1 < view.y0 - 100 || z.y0 > view.y1 + 100) continue;
    if (!G.ghost) z.rev = (z.rev || 0) + ((tunnelIn(z, P) ? 1 : 0) - (z.rev || 0)) * Math.min(1, G.frameDt * 6);
    const { x0, x1, y0, y1 } = z;
    // the clues: hairline cracks round the opening, and the odd mote of dust drifting out of the rock
    ctx.save(); ctx.strokeStyle = 'rgba(20,10,30,.6)'; ctx.lineWidth = 2.2; ctx.lineCap = 'round'; ctx.beginPath();
    for (const [a, b, c, d] of [[2, -150, 14, -128], [14, -128, 6, -104], [3, -60, 16, -42], [16, -42, 9, -18], [6, -104, 18, -92]]) { ctx.moveTo(x0 + a, y1 + b); ctx.lineTo(x0 + c, y1 + d); }
    ctx.stroke(); ctx.restore();
    if (!calm() && Math.random() < G.frameDt * 1.6 && Math.abs(P.x - x0) < 1000) puff(x0 - 4, y1 - 20 - Math.random() * 110, { vx: -rand(20, 60), vy: rand(-12, 6), life: 2.2, r: 2 + Math.random() * 2, grow: 6, col: 'rgba(230,220,200,', k: 'smoke', drag: 0.3 });
    if (z.rev < 0.01) continue;
    // inside: dark rock, a rough roof, roots and the odd crystal, lit from the door (if there is one)
    ctx.save(); ctx.globalAlpha = z.rev;
    ctx.beginPath(); ctx.moveTo(x0 - 4, y1 + 2); ctx.lineTo(x0 - 4, y0 + 6);
    for (let x = x0; x <= x1; x += 24) ctx.lineTo(x, y0 - 4 + Math.sin(x * 0.13) * 6 + Math.sin(x * 0.37) * 3);
    ctx.lineTo(x1 + 4, y0); ctx.lineTo(x1 + 4, y1 + 2); ctx.closePath();
    const g = ctx.createLinearGradient(x0, 0, x1, 0); g.addColorStop(0, '#2a2236'); g.addColorStop(1, z.kind === 'door' ? '#4a3a40' : '#2e2840'); ctx.fillStyle = g; ctx.fill();
    ctx.strokeStyle = INK; ctx.lineWidth = 4; ctx.stroke();
    ctx.strokeStyle = '#6a4a2a'; ctx.lineWidth = 2.5; ctx.beginPath(); for (let x = x0 + 40; x < x1 - 20; x += 70) { ctx.moveTo(x, y0 + 4); ctx.quadraticCurveTo(x + 8, y0 + 26, x - 4, y0 + 40 + (x % 3) * 8); } ctx.stroke();
    ctx.fillStyle = 'rgba(160,140,255,.75)'; for (let x = x0 + 60; x < x1 - 30; x += 110) { ctx.beginPath(); ctx.moveTo(x, y1); ctx.lineTo(x + 6, y1 - 18); ctx.lineTo(x + 12, y1); ctx.closePath(); ctx.fill(); }
    if (z.kind === 'door') { const gl = ctx.createRadialGradient(x1 - 90, y1 - 60, 10, x1 - 90, y1 - 60, 220); gl.addColorStop(0, 'rgba(255,220,140,.35)'); gl.addColorStop(1, 'rgba(255,220,140,0)'); ctx.fillStyle = gl; ctx.fillRect(x0, y0, x1 - x0, y1 - y0); }
    ctx.restore();
    // what is in there (the door was drawn behind the rock; draw it again over the tunnel)
    ctx.save(); ctx.globalAlpha = z.rev;
    for (const it of s.items) if (it.k === 'door' && it.hidden && it.x > x0 && it.x < x1 + 10) drawSecretDoor(it, t, s);
    ctx.restore();
  }
}
// the secret door in a tunnel: an old stone arch with light behind it
function drawTunnelDoor(it, t) {
  const x = it.x, y = it.y, got = SAVE.relics[G.level.id];
  if (!G.ghost) it.openT = clamp((it.openT || 0) + (it.near && !it.locked ? 0.06 : -0.04), 0, 1);   // (a locked door stays shut)
  ctx.save(); ctx.lineJoin = 'round';
  ctx.fillStyle = '#5a5468'; ctx.strokeStyle = INK; ctx.lineWidth = 4;
  ctx.beginPath(); ctx.moveTo(x - 48, y); ctx.lineTo(x - 48, y - 80); ctx.quadraticCurveTo(x - 48, y - 128, x, y - 130); ctx.quadraticCurveTo(x + 48, y - 128, x + 48, y - 80); ctx.lineTo(x + 48, y);
  ctx.lineTo(x + 32, y); ctx.lineTo(x + 32, y - 78); ctx.quadraticCurveTo(x + 32, y - 112, x, y - 114); ctx.quadraticCurveTo(x - 32, y - 112, x - 32, y - 78); ctx.lineTo(x - 32, y); ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(x - 32, y); ctx.lineTo(x - 32, y - 78); ctx.quadraticCurveTo(x - 32, y - 112, x, y - 114); ctx.quadraticCurveTo(x + 32, y - 112, x + 32, y - 78); ctx.lineTo(x + 32, y); ctx.closePath();
  const gl = ctx.createLinearGradient(0, y - 114, 0, y); gl.addColorStop(0, `rgba(255,230,150,${0.5 + it.openT * 0.4})`); gl.addColorStop(1, 'rgba(255,170,80,.9)'); ctx.fillStyle = gl; ctx.fill();
  ctx.fillStyle = '#fff6b0'; ctx.globalAlpha = 0.6 + Math.sin(t * 3) * 0.2; for (let k = 0; k < 4; k++) { const a = t * 1.3 + k * 1.7; ctx.beginPath(); ctx.arc(x + Math.cos(a) * 14, y - 50 + Math.sin(a * 1.3) * 34, 2, 0, TAU); ctx.fill(); }
  ctx.globalAlpha = 1;
  if (got) { const R = RustyPants.RELICS[G.level.id]; if (R) { ctx.translate(x, y - 150); ctx.scale(0.55, 0.55); drawRelic(ctx, R[2], R[3], t); } }
  ctx.restore();
  if (it.near && G.mode === 'play') { ctx.font = '400 20px "Lilita One", sans-serif'; ctx.textAlign = 'center'; ctx.lineWidth = 5; ctx.strokeStyle = INK; const tip = IN.touchMode ? 'push ▲: a secret!' : 'W: a secret!'; const ty = y - 150 - Math.abs(Math.sin(t * 5)) * 6; ctx.strokeText(tip, x, ty); ctx.fillStyle = '#fff6b0'; ctx.fillText(tip, x, ty); ctx.textAlign = 'left'; }
}
// a pile of mossy rubble. Some are just rubble; one in every level hides the secret door.
function drawRubble(x, y, a) {
  const T = THEMES[G.level.theme] || THEMES.meadow, M = MOSS[G.level.theme];
  ctx.save(); ctx.globalAlpha = a; ctx.lineJoin = 'round'; ctx.strokeStyle = INK; ctx.lineWidth = 3;
  for (const [bx, by, r, c] of [[-46, -18, 24, 0], [38, -16, 26, 1], [-14, -40, 30, 0], [24, -58, 22, 1], [-34, -64, 18, 1], [2, -84, 20, 0], [50, -44, 16, 0]]) {
    ctx.fillStyle = c ? '#5a5468' : '#6e6878'; ctx.beginPath(); ctx.ellipse(x + bx, y + by, r, r * 0.82, bx * 0.01, 0, TAU); ctx.fill(); ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,.12)'; ctx.beginPath(); ctx.ellipse(x + bx - r * 0.3, y + by - r * 0.35, r * 0.4, r * 0.22, -0.4, 0, TAU); ctx.fill();
  }
  if (M) { ctx.fillStyle = M[0]; for (const [mx, my, r] of [[-20, -66, 14], [12, -100, 11], [40, -70, 10], [-52, -34, 9]]) { ctx.beginPath(); ctx.arc(x + mx, y + my, r, Math.PI, TAU); ctx.fill(); } }
  ctx.strokeStyle = T.tuft || '#5cc84c'; ctx.lineWidth = 2.5; ctx.beginPath(); for (const gx of [-64, -58, 60, 66, 70]) { ctx.moveTo(x + gx, y); ctx.quadraticCurveTo(x + gx - 3, y - 14, x + gx + 4, y - 24); } ctx.stroke();
  ctx.restore();
}
// the secret door: from a distance just another pile of rubble. Up close the rubble shifts aside, a draught of light
// comes through the cracks, and the arch behind it shows.
// what a foe is thinking: ? (it heard something) or ! (it has seen you); the ! pops when it goes up
function drawAware(f, t) {
  const al = f.aware === 'alert'; f.awT = f.awPrev === f.aware ? (f.awT || 0) + G.frameDt : 0; f.awPrev = f.aware;
  const pop = al ? 1 + Math.max(0, 0.6 - f.awT) * 1.2 : 1, y = f.y - (f.k === 'mech' ? 190 : f.k === 'turret' ? 70 : 46) + Math.sin(t * 6) * 2;
  if (al && f.awT > 3) return;                         // after a while it just gets on with it
  ctx.save(); ctx.translate(f.x, y); ctx.scale(pop, pop); ctx.font = '400 26px "Lilita One", sans-serif'; ctx.textAlign = 'center'; ctx.lineWidth = 6; ctx.strokeStyle = INK;
  ctx.strokeText(al ? '!' : '?', 0, 0); ctx.fillStyle = al ? '#ff4a4a' : '#ffd23f'; ctx.fillText(al ? '!' : '?', 0, 0); ctx.restore(); ctx.textAlign = 'left';
}
// turrets and drones sweep a beam of light: white while calm, yellow when suspicious, red once they have seen you
function drawSearchlight(f, t) {
  const a = f.aim || 0, x = f.x, y = f.k === 'turret' ? f.y - 10 : f.y, len = f.k === 'turret' ? 520 : 380, w = 0.2;
  const col = f.aware === 'alert' ? '255,70,70' : f.aware === 'sus' ? '255,210,63' : '220,240,255';
  const g = ctx.createRadialGradient(x, y, 10, x, y, len); g.addColorStop(0, `rgba(${col},.22)`); g.addColorStop(1, `rgba(${col},0)`);
  ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(x, y); ctx.arc(x, y, len, a - w, a + w); ctx.closePath(); ctx.fill(); ctx.restore();
}
function drawSecretDoor(it, t, s) {
  if (it.hidden) return drawTunnelDoor(it, t);
  const x = it.x, y = it.y, P = s.P, d = Math.hypot(P.x - x, P.y - 40 - y), near = clamp(1 - (d - 70) / 150, 0, 1), got = SAVE.relics[G.level.id];
  if (!G.ghost) it.openT = clamp((it.openT || 0) + (it.near && !it.locked ? 0.06 : -0.04), 0, 1);   // (a locked door stays shut)
  if (near > 0 && !it.chimed) { it.chimed = true; if (SFX.secret) SFX.secret(); }
  if (near <= 0) { it.chimed = false; drawRubble(x, y, 1); return; }
  ctx.save(); ctx.lineJoin = 'round';
  // the arch, half buried, fading in behind the rubble
  ctx.globalAlpha = near;
  ctx.fillStyle = '#4a4458'; ctx.strokeStyle = INK; ctx.lineWidth = 4;
  ctx.beginPath(); ctx.moveTo(x - 58, y); ctx.lineTo(x - 58, y - 92); ctx.quadraticCurveTo(x - 58, y - 150, x, y - 152); ctx.quadraticCurveTo(x + 58, y - 150, x + 58, y - 92); ctx.lineTo(x + 58, y);
  ctx.lineTo(x + 38, y); ctx.lineTo(x + 38, y - 88); ctx.quadraticCurveTo(x + 38, y - 130, x, y - 132); ctx.quadraticCurveTo(x - 38, y - 130, x - 38, y - 88); ctx.lineTo(x - 38, y); ctx.closePath(); ctx.fill(); ctx.stroke();
  const gl = ctx.createRadialGradient(x, y - 50, 4, x, y - 50, 90); gl.addColorStop(0, `rgba(255,220,120,${0.2 + near * 0.6})`); gl.addColorStop(1, 'rgba(20,10,30,.9)');
  ctx.beginPath(); ctx.moveTo(x - 38, y); ctx.lineTo(x - 38, y - 88); ctx.quadraticCurveTo(x - 38, y - 130, x, y - 132); ctx.quadraticCurveTo(x + 38, y - 130, x + 38, y - 88); ctx.lineTo(x + 38, y); ctx.closePath(); ctx.fillStyle = gl; ctx.fill();
  ctx.strokeStyle = '#3fae5a'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(x - 30, y - 148); ctx.quadraticCurveTo(x - 64, y - 120, x - 50, y - 60); ctx.moveTo(x + 44, y - 136); ctx.quadraticCurveTo(x + 62, y - 100, x + 50, y - 70); ctx.stroke();
  ctx.globalAlpha = 1; ctx.restore();
  // the rubble slides aside as you come near (and right open when you are at it)
  const sh = near * 14 + it.openT * 34;
  ctx.save(); ctx.beginPath(); ctx.rect(x - 400, y - 400, 800, 400); ctx.clip();
  ctx.save(); ctx.translate(-sh, 0); ctx.beginPath(); ctx.rect(x - 200, y - 300, 200, 300); ctx.clip(); drawRubble(x, y, 1); ctx.restore();
  ctx.save(); ctx.translate(sh, 0); ctx.beginPath(); ctx.rect(x, y - 300, 200, 300); ctx.clip(); drawRubble(x, y, 1); ctx.restore();
  ctx.restore();
  // light leaking through the gap, a few motes
  ctx.save(); ctx.globalAlpha = near * (0.55 + Math.sin(t * 3) * 0.2); ctx.fillStyle = '#fff6b0';
  for (let k = 0; k < 4; k++) { const a = t * 1.3 + k * 1.7; ctx.beginPath(); ctx.arc(x + Math.cos(a) * 14, y - 60 + Math.sin(a * 1.3) * 40, 2.2, 0, TAU); ctx.fill(); }
  ctx.restore();
  if (got && near > 0.5) { const R = RustyPants.RELICS[G.level.id]; if (R) { ctx.save(); ctx.globalAlpha = near; ctx.translate(x, y - 172); ctx.scale(0.6, 0.6); drawRelic(ctx, R[2], R[3], t); ctx.restore(); } }
  if (it.near && G.mode === 'play') { ctx.font = '400 20px "Lilita One", sans-serif'; ctx.textAlign = 'center'; ctx.lineWidth = 5; ctx.strokeStyle = INK; const tip = IN.touchMode ? 'push ▲: a secret!' : 'W: a secret!'; const ty = y - 196 - Math.abs(Math.sin(t * 5)) * 6; ctx.strokeText(tip, x, ty); ctx.fillStyle = '#fff6b0'; ctx.fillText(tip, x, ty); ctx.textAlign = 'left'; }
}
function drawDoor(it, t, s) {
  if (it.secret) return drawSecretDoor(it, t, s);
  if (it.id === 'tent') return drawTent(it, t);
  if (it.needBoss && !(s.boss && s.boss.dead)) return;           // the exit appears once the boss is scrap
  const x = it.x, y = it.y, open = clamp((it.openT || 0), 0, 1);
  if (!G.ghost) it.openT = clamp((it.openT || 0) + (it.near && !it.locked ? 0.06 : -0.04), 0, 1);   // (a locked door stays shut)
  const z = doorZone(it), T = z && THEMES[z.theme], town = TOWN_DOORS[it.id];
  ctx.fillStyle = '#2b2632'; ctx.strokeStyle = INK; ctx.lineWidth = 5; ctx.fillRect(x - 56, y - 150, 112, 150); ctx.strokeRect(x - 56, y - 150, 112, 150);
  if (T) {   // a chapter's door looks into its place: its sky and its far hills
    const g = ctx.createLinearGradient(0, y - 132, 0, y); g.addColorStop(0, T.sky[0]); g.addColorStop(1, T.sky[2]); ctx.fillStyle = g; ctx.fillRect(x - 42, y - 132, 84, 132);
    ctx.fillStyle = T.far; ctx.beginPath(); ctx.moveTo(x - 42, y); for (let k = 0; k <= 6; k++) ctx.lineTo(x - 42 + k * 14, y - 52 - ((k * 37 + it.x) % 23)); ctx.lineTo(x + 42, y); ctx.fill();
    ctx.fillStyle = T.mid; ctx.beginPath(); ctx.moveTo(x - 42, y); for (let k = 0; k <= 4; k++) ctx.lineTo(x - 42 + k * 21, y - 22 - ((k * 53 + it.x) % 14)); ctx.lineTo(x + 42, y); ctx.fill();
  } else {
    ctx.fillStyle = '#0c0812'; ctx.fillRect(x - 42, y - 132, 84, 132);
    const g = ctx.createLinearGradient(0, y - 132, 0, y); g.addColorStop(0, 'rgba(73,240,255,.0)'); g.addColorStop(1, 'rgba(73,240,255,.5)'); ctx.fillStyle = g; ctx.fillRect(x - 42, y - 132, 84, 132);
  }
  // sliding halves (in the place's colours, or the town door's own)
  const sl = open * 40;
  ctx.fillStyle = it.locked ? '#6a6478' : T ? T.mid : town ? town[1] : '#6a6478'; ctx.fillRect(x - 42 - sl, y - 132, 42, 132); ctx.fillRect(x + sl, y - 132, 42, 132);
  ctx.strokeStyle = INK; ctx.lineWidth = 3; ctx.strokeRect(x - 42 - sl, y - 132, 42, 132); ctx.strokeRect(x + sl, y - 132, 42, 132);
  ctx.fillStyle = T ? T.edge2 || '#ffd23f' : '#ffd23f'; ctx.fillRect(x - 36 - sl, y - 70, 30, 6); ctx.fillRect(x + 6 + sl, y - 70, 30, 6);
  if (T || town) { ctx.strokeStyle = T ? T.edge : town[1]; ctx.lineWidth = 4; ctx.strokeRect(x - 50, y - 144, 100, 144); }
  if (it.id === 'jukebox') drawJukeboxArt(x + 104, y, t);
  // EXIT sign
  if (it.id) { ctx.textAlign = 'center'; drawHubDoorSign(it, t); }
  // the door's emblem, on a medallion under its sign
  const em = T ? DOOR_EMBLEM[z.theme] : town && town[0];
  if (em) { ctx.fillStyle = '#fff4e2'; ctx.strokeStyle = INK; ctx.lineWidth = 3.5; ctx.beginPath(); ctx.arc(x, y - 140, 15, 0, TAU); ctx.fill(); ctx.stroke();
    ctx.font = '17px "Segoe UI Emoji", "Apple Color Emoji", "Noto Color Emoji", sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = INK; ctx.fillText(em, x, y - 139); ctx.textBaseline = 'alphabetic'; }
  else { ctx.fillStyle = '#0c0812'; ctx.fillRect(x - 40, y - 190, 80, 32); ctx.strokeRect(x - 40, y - 190, 80, 32);
  ctx.font = '400 24px "Lilita One", sans-serif'; ctx.textAlign = 'center'; ctx.fillStyle = Math.sin(t * 4) > -0.9 ? '#2ee6a6' : '#145a40'; ctx.fillText('EXIT', x, y - 165); }
  // (a locked door with a reason on its sign, "beat ... to open", says it already: no "locked" on top of it)
  if (it.near && G.mode === 'play' && !(it.locked && it.sub)) { ctx.font = '400 20px "Lilita One", sans-serif'; ctx.lineWidth = 5; ctx.strokeStyle = INK; const tip = it.locked ? 'locked' : IN.touchMode ? 'push ▲ to go in' : 'W to go in'; ctx.strokeText(tip, x, y - 206 - Math.abs(Math.sin(t * 5)) * 6); ctx.fillStyle = '#fff'; ctx.fillText(tip, x, y - 206 - Math.abs(Math.sin(t * 5)) * 6); }
  ctx.textAlign = 'left';
}
/* ---------------- the hub's doors, each its own ----------------
   A chapter's door looks into its place, wears its colours and emblem, and has a pip for each of its levels (gold once
   done, the boss a skull); the town's doors have a colour and an emblem of their own. Standing at a door shows a card
   over the top of the lighting: what a town door is for, or a chapter's levels with a tick for each one done. */
const DOOR_EMBLEM = { meadow: '🌻', yard: '🔩', factory: '🏭', lab: '🧪', autumn: '🍁', winter: '❄️', harbor: '⚓', sky: '☁️', mine: '⛏️', forest: '🍄', castle: '🏰', magma: '🌋',
  temple: '🔱', blossom: '🌸', abyss: '🐙', manor: '🕯️', carnival: '🎪', desert: '🌵', cave: '💎', city: '🌃', nightdesert: '🌙' };
const TOWN_DOORS = {   // emblem, colour, what it is for
  tent: ['⛺', '#5a7a3a', 'The campsite. Sleep in the tent until nightfall, or until morning, and the weather starts over.'],
  shop: ['🛒', '#e07a35', 'Penny’s Parts: upgrades, guns, pants and the wardrobe.'],
  locker: ['🎒', '#8a5a32', 'Choose which guns you carry into a level.'],
  museum: ['🏺', '#2f7a5a', 'Every relic you have found, and the gifts they earn you.'],
  rush: ['💀', '#c8302a', 'Every boss you have beaten, back to back, against the clock.'],
  daily: ['📅', '#49a6ff', 'A new climb every day. How fast can you do it?'],
  editor: ['🔧', '#c98a1c', 'Build levels of your own, and play them.'],
  race: ['🏁', '#3a314a', 'Two players on one screen: race each other to the top.'],
  theater: ['🎬', '#7a3ac8', 'Watch the story so far again.'],
  jukebox: ['🎵', '#ff5fa2', 'Every song in three versions, and what the town plays and looks like.'],
  down: ['⬇', '#6a6478', 'The express lift, straight back down to the street.'],
};
const doorZone = it => it.id && ZONES.find(z => z.door === it.id);
function cardLines(text, w) {   // word-wrap text to w px in the current font
  const out = []; let line = '';
  for (const word of text.split(' ')) { const tryL = line ? line + ' ' + word : word; if (ctx.measureText(tryL).width > w && line) { out.push(line); line = word; } else line = tryL; }
  if (line) out.push(line); return out;
}
function drawDoorCard(it, t) {
  const z = doorZone(it), town = TOWN_DOORS[it.id]; if (!z && !town) return;
  const W0 = 290, rows = [];   // [text, font, colour]
  if (z) {
    rows.push([z.name, '400 21px "Lilita One", sans-serif', INK]);
    ctx.font = '600 13px Fredoka, sans-serif'; for (const l of cardLines(z.sub, W0)) rows.push([l, '600 13px Fredoka, sans-serif', '#5a3a6a']);
    if (it.locked) rows.push(['🔒 ' + it.sub, '700 13px Fredoka, sans-serif', '#9a4a22']);
    else z.levels.forEach((lv, i) => rows.push([`${lvDone(lv) ? '✓' : lv.boss ? '💀' : '·'}  ${lv.boss ? 'Boss: ' : (i + 1) + '. '}${lv.name}${' ' + ((MEDALS.find(m => m[0] === SAVE.medals[lv.id]) || [])[2] || '')}`, '600 14px Fredoka, sans-serif', lvDone(lv) ? '#0b7a55' : INK]));
  } else { ctx.font = '600 14px Fredoka, sans-serif'; for (const l of cardLines(town[2], W0)) rows.push([l, '600 14px Fredoka, sans-serif', INK]); }
  // above the door if it fits on screen, otherwise beside it (kept on screen either way)
  const lh = r => r[1].includes('21px') ? 25 : 18, h = rows.reduce((a, r) => a + lh(r), 0) + 18, top = view.y0 + 12 / cam.z;
  let x0 = it.x - W0 / 2 - 12, y0 = it.y - 236 - h;
  if (y0 < top) { x0 = it.x + 70; y0 = clamp(it.y - 150 - h / 2, top, view.y1 - h - 12 / cam.z); if (x0 + W0 + 24 > view.x1) x0 = it.x - 70 - W0 - 24; }
  ctx.save(); ctx.globalAlpha = 0.96;
  ctx.fillStyle = '#fff4e2'; ctx.strokeStyle = INK; ctx.lineWidth = 4; roundRect(ctx, x0, y0, W0 + 24, h, 12); ctx.fill(); ctx.stroke();
  ctx.textAlign = 'left'; let yy = y0 + 9;
  for (const r of rows) { yy += lh(r); ctx.font = r[1]; ctx.fillStyle = r[2]; ctx.fillText(r[0], x0 + 12, yy - 5); }
  ctx.restore();
}
// the jukebox beside its door: a wooden arch with bubble tubes cycling through the colours, a chrome grille, and notes
// drifting up out of it in time with the song
function drawJukeboxArt(x, y, t) {
  ctx.save(); ctx.translate(x, y); ctx.lineJoin = 'round'; ctx.strokeStyle = INK; ctx.lineWidth = 4;
  const arch = (w, h) => { ctx.beginPath(); ctx.moveTo(-w, 0); ctx.lineTo(-w, -h + w); ctx.arc(0, -h + w, w, Math.PI, 0); ctx.lineTo(w, 0); ctx.closePath(); };
  ctx.fillStyle = '#8a3a2a'; arch(38, 118); ctx.fill(); ctx.stroke();
  const hue = (t * 60) % 360; ctx.lineWidth = 7;
  for (const [w, h, k] of [[30, 110, 0], [22, 102, 120]]) { ctx.strokeStyle = `hsl(${(hue + k) % 360},90%,62%)`; arch(w, h); ctx.stroke(); }
  ctx.lineWidth = 3; ctx.strokeStyle = INK; ctx.fillStyle = '#ffe9b0'; arch(16, 94); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#c9c3cf'; ctx.fillRect(-26, -46, 52, 34); ctx.strokeRect(-26, -46, 52, 34);
  ctx.strokeStyle = '#6a6478'; ctx.lineWidth = 2; ctx.beginPath(); for (let k = -20; k <= 20; k += 6) { ctx.moveTo(k, -42); ctx.lineTo(k, -16); } ctx.stroke();
  ctx.fillStyle = '#ffd23f'; ctx.strokeStyle = INK; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.arc(0, -66, 7, 0, TAU); ctx.fill(); ctx.stroke();
  if (MUS.song && AU.on && PR().mvol > 0) {
    ctx.fillStyle = INK; ctx.font = '400 22px "Lilita One", sans-serif'; ctx.textAlign = 'center';
    for (let k = 0; k < 3; k++) { const u = (t * 0.45 + k / 3) % 1; ctx.globalAlpha = Math.sin(u * Math.PI); ctx.fillText(k % 2 ? '♪' : '♫', Math.sin(u * 6 + k) * 18 + (k - 1) * 10, -130 - u * 80); }
    ctx.globalAlpha = 1;
  }
  ctx.restore();
}
function drawItem(it, t) {
  const bob = Math.sin(t * 3 + it.ph) * 4;
  if (it.k === 'spring') { drawSpring(it, t); return; }
  if (it.k === 'lever') { drawLever(it, t); return; }
  if (it.k === 'beacon') { drawBeacon(it, t); return; }
  if (it.k === 'relic') {
    const R = RustyPants.RELICS[(G.parent && G.parent.level.id) || ''] || ['', '', 'gem', '#ffd23f'];
    ctx.save(); ctx.translate(it.x, it.y + bob); const gl = ctx.createRadialGradient(0, 0, 4, 0, 0, 60); gl.addColorStop(0, 'rgba(255,236,160,.6)'); gl.addColorStop(1, 'rgba(255,236,160,0)'); ctx.fillStyle = gl; ctx.beginPath(); ctx.arc(0, 0, 60, 0, TAU); ctx.fill();
    ctx.strokeStyle = 'rgba(255,246,176,.5)'; ctx.lineWidth = 3; for (let k = 0; k < 8; k++) { const a = k / 8 * TAU + t * 0.6, r = 44 + Math.sin(t * 4 + k) * 5; ctx.beginPath(); ctx.moveTo(Math.cos(a) * 34, Math.sin(a) * 34); ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r); ctx.stroke(); }
    drawRelic(ctx, R[2], R[3], t); ctx.restore(); return;
  }
  if (it.k === 'key') { ctx.save(); ctx.translate(it.x, it.y + bob); ctx.rotate(Math.sin(t * 2) * 0.2); ctx.fillStyle = 'rgba(255,255,255,.3)'; ctx.beginPath(); ctx.arc(0, 0, 28 + Math.sin(t * 5) * 3, 0, TAU); ctx.fill(); drawKey(ctx, swc(it.col)); ctx.restore(); return; }
  if (it.k === 'cog') {
    // a golden cog: big, slow-spinning, glowing
    const gl = ctx.createRadialGradient(it.x, it.y + bob, 4, it.x, it.y + bob, 70); gl.addColorStop(0, 'rgba(255,220,90,.55)'); gl.addColorStop(1, 'rgba(255,200,60,0)'); ctx.fillStyle = gl; ctx.beginPath(); ctx.arc(it.x, it.y + bob, 70, 0, TAU); ctx.fill();
    drawGear3D(ctx, it.x, it.y + bob, t * 1.6 + it.ph, 1.7);
    ctx.save(); ctx.globalAlpha = 0.6 + Math.sin(t * 4) * 0.3; ctx.fillStyle = '#fff6b0'; for (let k = 0; k < 4; k++) { const a = t * 1.2 + k * 1.57; ctx.beginPath(); ctx.arc(it.x + Math.cos(a) * 46, it.y + bob + Math.sin(a) * 46, 3, 0, TAU); ctx.fill(); } ctx.restore();
  } else if (it.k === 'gear') {
    drawGear3D(ctx, it.x, it.y + (it.pull ? 0 : bob), t * 3 + it.ph, 0.75);
  } else if (it.k === 'bp') {
    ctx.save(); ctx.translate(it.x, it.y + bob); ctx.rotate(Math.sin(t * 2) * 0.1);
    ctx.fillStyle = 'rgba(127,216,255,.3)'; ctx.beginPath(); ctx.arc(0, 0, 34 + Math.sin(t * 5) * 4, 0, TAU); ctx.fill();
    ctx.fillStyle = '#2a6ac8'; ctx.strokeStyle = INK; ctx.lineWidth = 3; ctx.fillRect(-22, -16, 44, 32); ctx.strokeRect(-22, -16, 44, 32);
    ctx.strokeStyle = '#cfefff'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(-8, -9); ctx.lineTo(8, -9); ctx.lineTo(11, 11); ctx.lineTo(3, 11); ctx.lineTo(0, -1); ctx.lineTo(-3, 11); ctx.lineTo(-11, 11); ctx.closePath(); ctx.stroke();
    ctx.strokeStyle = 'rgba(207,239,255,.4)'; ctx.lineWidth = 1; for (let i = -16; i < 22; i += 8) { ctx.beginPath(); ctx.moveTo(-22, i); ctx.lineTo(22, i); ctx.stroke(); }
    ctx.restore();
  } else if (it.k === 'oil') {
    ctx.save(); ctx.translate(it.x, it.y + bob);
    ctx.fillStyle = '#c8302a'; ctx.strokeStyle = INK; ctx.lineWidth = 3; roundRect(ctx, -12, -14, 24, 28, 5); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#ffd23f'; ctx.fillRect(-12, -4, 24, 8); ctx.strokeRect(-12, -4, 24, 8);
    ctx.beginPath(); ctx.moveTo(6, -14); ctx.lineTo(16, -24); ctx.stroke();
    ctx.fillStyle = '#e07a35'; ctx.beginPath(); ctx.moveTo(0, -1); ctx.quadraticCurveTo(4, 3, 0, 4); ctx.quadraticCurveTo(-4, 3, 0, -1); ctx.fill();
    ctx.restore();
  } else if (it.k === 'gun') {
    ctx.save(); ctx.translate(it.x, it.y + bob); ctx.rotate(Math.sin(t * 2) * 0.15);
    ctx.fillStyle = 'rgba(255,210,63,.3)'; ctx.beginPath(); ctx.arc(0, 0, 30 + Math.sin(t * 5) * 4, 0, TAU); ctx.fill();
    ctx.scale(2, 2); ctx.translate(-7, 0); drawGun(ctx, it.w, false); ctx.restore();
  } else if (it.k === 'ammo') {
    ctx.save(); ctx.translate(it.x, it.y + bob * 0.5);
    ctx.fillStyle = '#5d6b3a'; ctx.strokeStyle = INK; ctx.lineWidth = 3; ctx.fillRect(-18, -12, 36, 24); ctx.strokeRect(-18, -12, 36, 24);
    ctx.fillStyle = '#ffd23f'; for (let i = 0; i < 4; i++) { ctx.fillRect(-13 + i * 8, -20, 5, 10); ctx.strokeRect(-13 + i * 8, -20, 5, 10); }
    ctx.fillStyle = '#ffe9a0'; ctx.font = '800 9px "JetBrains Mono", monospace'; ctx.fillText('AMMO', -13, 5);
    ctx.restore();
  }
}
function drawFoe(f, t, s) {
  if (f.k === 'beetle') {
    ctx.save(); ctx.translate(f.x, f.y); ctx.rotate(Math.atan2(f.nx || 0, -(f.ny || -1))); ctx.scale(f.dir > 0 ? -1 : 1, 1); drawBeetle(ctx, f, t); ctx.restore();
  } else if (f.k === 'hopper' || f.k === 'turret' || f.k === 'roller' || f.k === 'swooper') {
    if (f.k === 'turret' && (f.st === 'track' || f.st === 'lock')) {
      const len = 900, x0 = f.x, y0 = f.y - 10, hit = s.ray(x0, y0, x0 + Math.cos(f.aim) * len, y0 + Math.sin(f.aim) * len);
      ctx.strokeStyle = f.st === 'lock' ? (Math.sin(t * 60) > 0 ? 'rgba(255,60,60,.95)' : 'rgba(255,200,200,.9)') : 'rgba(255,60,60,.45)'; ctx.lineWidth = f.st === 'lock' ? 2.5 : 1.5;
      if (f.st === 'track') ctx.setLineDash([10, 8]); ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(hit ? hit.x : x0 + Math.cos(f.aim) * len, hit ? hit.y : y0 + Math.sin(f.aim) * len); ctx.stroke(); ctx.setLineDash([]);
    }
    if (f.k === 'swooper' && f.st === 'warn') { ctx.fillStyle = 'rgba(255,60,60,.25)'; ctx.beginPath(); ctx.arc(f.x, f.y, 34 + Math.sin(t * 40) * 4, 0, TAU); ctx.fill(); }
    ctx.save(); ctx.translate(f.x, f.y); drawCritter(ctx, f, t); ctx.restore();
  } else if (f.k === 'drone') {
    if (f.st === 'track' || f.st === 'lock') {
      const len = 900, ex = f.x + Math.cos(f.aim) * len, ey = f.y + Math.sin(f.aim) * len, hit = s.ray(f.x, f.y, ex, ey);
      const lx = hit ? hit.x : ex, ly = hit ? hit.y : ey;
      ctx.strokeStyle = f.st === 'lock' ? (Math.sin(t * 60) > 0 ? 'rgba(255,60,60,.95)' : 'rgba(255,200,200,.9)') : 'rgba(255,60,60,.45)';
      ctx.lineWidth = f.st === 'lock' ? 2.5 : 1.5; if (f.st === 'track') ctx.setLineDash([10, 8]);
      ctx.beginPath(); ctx.moveTo(f.x, f.y); ctx.lineTo(lx, ly); ctx.stroke(); ctx.setLineDash([]);
    }
    ctx.save(); ctx.translate(f.x, f.y); drawDrone(ctx, f, t); ctx.restore();
  } else if (f.k === 'bumper') {
    drawBumperCar(f.x, f.y - 4, ['#ff4f5f', '#5cc84c', '#ffd23f', '#a06bff'][Math.abs(Math.round(f.hx)) % 4], t, f.vx < 0 ? -1 : 1, f.fly ? f.spin : 0);
  } else if (f.boss) {
    drawBossFoe(f, t, s);
  } else if (f.k === 'trooper') {
    // a marksman's laser sight while it lines up (solid and flickering just before the shot)
    if (f.st === 'aim' && RustyPants.TROOP[f.arm].sight) {
      const x0 = f.x + f.face * 6, y0 = f.y - 46, len = 1200, hit = s.ray(x0, y0, x0 + Math.cos(f.aim) * len, y0 + Math.sin(f.aim) * len), late = f.tt < 0.35;
      ctx.strokeStyle = late ? (Math.sin(t * 60) > 0 ? 'rgba(255,60,60,.95)' : 'rgba(255,200,200,.9)') : 'rgba(255,60,60,.45)'; ctx.lineWidth = late ? 2.5 : 1.5;
      if (!late) ctx.setLineDash([10, 8]); ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(hit ? hit.x : x0 + Math.cos(f.aim) * len, hit ? hit.y : y0 + Math.sin(f.aim) * len); ctx.stroke(); ctx.setLineDash([]);
    }
    ctx.save(); ctx.translate(f.x, f.y); drawTrooper(ctx, f, t, (G.level && G.level.theme) || 'yard'); ctx.restore();
  } else if (f.k === 'mech') {
    drawWreckingBall(ctx, f, t);
    ctx.save(); ctx.translate(f.x, f.y); drawMech(ctx, f, t); ctx.restore();
    if (s.P.x - f.x !== 0 && Math.sign(s.P.x - f.x) === -f.face && Math.abs(s.P.x - f.x) < 500) {
      ctx.font = '400 18px "Lilita One", sans-serif'; ctx.textAlign = 'center'; ctx.lineWidth = 4; ctx.strokeStyle = INK; ctx.strokeText('SHOOT THE CORE!', f.x, f.y - 140); ctx.fillStyle = '#49f0ff'; ctx.fillText('SHOOT THE CORE!', f.x, f.y - 140); ctx.textAlign = 'left';
    }
  }
}

/* ---------------- the robot ---------------- */
let spin = 0;
function drawPlayer(s, t) {
  const P = s.P;
  if (s.state === 'dead' || !ANIM.cur || P.cannon) return;   // (in a barrel cannon you are inside it)
  if (P.inv > 0 && Math.floor(t * 20) % 2 && P.inv < 1.2) return;   // blink while invulnerable
  const keys = Object.keys(s.sw).filter(k => k.startsWith('key:') && s.sw[k]);
  keys.forEach((k, i) => { const it = s.items.find(q => q.k === 'key' && 'key:' + q.name === k); if (!it) return; ctx.save(); ctx.translate(P.x - (keys.length - 1) * 14 + i * 28, P.y - 92 + Math.sin(t * 3 + i) * 3); ctx.scale(0.7, 0.7); drawKey(ctx, swc(it.col)); ctx.restore(); });
  const cape = drawCape(s, t);   // the cape swings in world space, behind the robot
  ctx.save(); ctx.translate(P.x, P.y); ctx.rotate(P.ang + ANIM.rot); ctx.translate(0, 16); ctx.scale(VIS, VIS); ctx.translate(0, -16);
  // scorched: dark and smoky for a moment after a dip in the lava
  const burn = G.burnT > 0 ? Math.min(1, G.burnT / 0.8) : 0;
  if (burn > 0.02) ctx.filter = `brightness(${(1 - burn * 0.55).toFixed(2)}) sepia(${(burn * 0.6).toFixed(2)})`;
  drawBot(ctx, Object.assign(animPose(s), { noCape: cape }));
  ctx.filter = 'none';
  ctx.restore();
  if (P.ride === 'bumper') drawBumperCar(P.x, P.y + 26, '#49a6ff', t, P.vx < -10 ? -1 : 1);
  else if (P.ride === 'board') { ctx.save(); ctx.translate(P.x, P.y + 17); ctx.rotate(P.ang || 0); ctx.fillStyle = '#ff7a3a'; ctx.strokeStyle = INK; ctx.lineWidth = 3; ctx.beginPath(); ctx.ellipse(0, 0, 36, 6, 0, 0, TAU); ctx.fill(); ctx.stroke(); ctx.fillStyle = '#ffd23f'; ctx.fillRect(-20, -2, 40, 3); ctx.restore(); if (P.g && Math.random() < 0.7 && !calm()) puff(P.x - 30, P.y + 18, { vx: rand(-160, -60), vy: rand(-120, -40), g: 300, life: 0.5, r: 3, col: '#e8c890' }); }
  else if (P.ride) drawRide(P, P.ride, t);
  if (P.umbrella && P.glide) drawUmbrella(P, t);
  if (s.airOn && P.air !== undefined && P.air < 9) {
    // the air left: a row of bubbles over your head, popping one by one (red and shaking when nearly gone)
    const n = 9, left = P.air, low = left < 3;
    for (let i = 0; i < n; i++) { const full = left - i, x = P.x - (n - 1) * 7 + i * 14 + (low ? Math.sin(t * 40 + i) * 1.5 : 0), y = P.y - 74;
      ctx.beginPath(); ctx.arc(x, y, 5.5, 0, TAU); ctx.lineWidth = 2; ctx.strokeStyle = INK; ctx.fillStyle = full >= 1 ? (low ? '#ff8a8a' : 'rgba(200,245,255,.95)') : full > 0 ? 'rgba(200,245,255,.45)' : 'rgba(0,0,0,0)'; ctx.fill(); if (full > 0) ctx.stroke(); }
  }
  if (s.pet && s.up && s.up.pet) drawPet(ctx, s.pet.x, s.pet.y, t, s.up.pet, P.vx < -20 ? -1 : 1);
  if (G.burnT > 0) {
    // on fire: flames licking up off you, embers flying
    G.burnT -= G.frameDt;
    if (!calm()) for (let i = 0; i < 3; i++) puff(P.x + rand(-14, 14), P.y + rand(-50, 10), { vx: rand(-30, 30) - P.vx * 0.1, vy: rand(-220, -120), life: 0.35 + Math.random() * 0.3, r: 6 + Math.random() * 8, k: 'flame', drag: 1.5 });
    if (Math.random() < 0.3) sparks(P.x, P.y - 20, 1, -Math.PI / 2, 1.4, 260, '#ffb03a');
  }
}
// a boss's entrance: black bars slide in, its name slams down with a shockwave, its title types out under it, and the
// whole thing holds a moment before it all slides away (the sim is frozen meanwhile: js/main.js)
function drawBossIntro(dt) {
  const B = G.bossIntro; B.t += dt; const t = B.t, out = t > 2.1 ? Math.min(1, (t - 2.1) / 0.35) : 0;
  if (t > 2.5 || G.mode !== 'play') { G.bossIntro = null; return; }
  const bar = Math.min(1, t / 0.25) * (1 - out) * H * 0.13;
  ctx.fillStyle = '#0a0612'; ctx.fillRect(0, 0, W, bar); ctx.fillRect(0, H - bar, W, bar);
  const slam = t < 0.35 ? 0 : Math.min(1, (t - 0.35) / 0.12), sc = slam < 1 ? 2.4 - 1.4 * slam : 1 + Math.max(0, 0.08 - (t - 0.47) * 0.4);
  if (slam > 0) {
    if (!B.boomed) { B.boomed = true; SFX.slam(1); shake(12); }
    const y = H * 0.5, fs = Math.min(W * 0.08, 86);
    ctx.save(); ctx.globalAlpha = 1 - out; ctx.translate(W / 2 - out * W * 0.3, y); ctx.scale(sc, sc);
    // a slash of colour behind the name
    ctx.fillStyle = '#ff4f5f'; ctx.beginPath(); ctx.moveTo(-W * 0.4, -fs * 0.62); ctx.lineTo(W * 0.42, -fs * 0.8); ctx.lineTo(W * 0.4, fs * 0.55); ctx.lineTo(-W * 0.42, fs * 0.7); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = INK; ctx.lineWidth = 6; ctx.stroke();
    ctx.font = `400 ${fs}px "Lilita One", sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.lineWidth = 12; ctx.strokeStyle = INK; ctx.strokeText(B.name.toUpperCase(), 0, -4); ctx.fillStyle = '#fff6d0'; ctx.fillText(B.name.toUpperCase(), 0, -4);
    ctx.restore();
    const n = Math.max(0, Math.floor((t - 0.6) * 40)), sub = B.title.slice(0, n);
    ctx.save(); ctx.globalAlpha = 1 - out; ctx.font = `400 ${Math.min(W * 0.03, 28)}px "Lilita One", sans-serif`; ctx.textAlign = 'center'; ctx.lineWidth = 6; ctx.strokeStyle = INK; ctx.strokeText(sub, W / 2, y + fs * 0.95); ctx.fillStyle = '#ffd23f'; ctx.fillText(sub, W / 2, y + fs * 0.95); ctx.restore();
    if (t < 0.6) { ctx.strokeStyle = `rgba(255,240,200,${1 - (t - 0.35) / 0.25})`; ctx.lineWidth = 10; ctx.beginPath(); ctx.arc(W / 2, y, (t - 0.35) * W * 2, 0, TAU); ctx.stroke(); }
    ctx.font = `400 ${Math.min(W * 0.022, 20)}px "Lilita One", sans-serif`; ctx.fillStyle = `rgba(255,255,255,${0.8 * (1 - out)})`; ctx.textAlign = 'center'; ctx.fillText('— BOSS —', W / 2, y - fs * 1.05);
  }
}
/* ---------------- rides: rails under the track, and the vehicle under Rusty ---------------- */
function drawRides(s, t) {
  for (const z of s.L.zones) {
    if (z.k !== 'ride' || z.x1 < view.x0 - 100 || z.x0 > view.x1 + 100) continue;
    const xs = Math.max(z.x0, view.x0 - 40), xe = Math.min(z.x1, view.x1 + 40); let prev = null;
    ctx.save(); ctx.lineCap = 'round';
    for (let x = Math.floor(xs / 36) * 36; x <= xe; x += 36) {
      const h = s.ray(x, z.ty, x, z.y1); if (!h) { prev = null; continue; }
      if (z.kind === 'raft') { prev = null; continue; }
      ctx.fillStyle = z.kind === 'coaster' ? '#c8302a' : '#5a3c22'; ctx.fillRect(x - 12, h.y - 4, 24, 6);
      if (prev && Math.abs(prev.y - h.y) < 60) { ctx.strokeStyle = INK; ctx.lineWidth = 6; ctx.beginPath(); ctx.moveTo(prev.x, prev.y - 7); ctx.lineTo(h.x, h.y - 7); ctx.stroke(); ctx.strokeStyle = z.kind === 'coaster' ? '#ffd23f' : '#c9c3cf'; ctx.lineWidth = 3; ctx.stroke(); }
      prev = h;
    }
    ctx.restore();
  }
}
function drawRide(P, kind, t) {
  ctx.save(); ctx.translate(P.x, P.y + 10); ctx.rotate(P.ang || 0); ctx.lineJoin = 'round'; ctx.strokeStyle = INK; ctx.lineWidth = 3;
  if (kind === 'raft') {
    for (let k = -2; k <= 2; k++) { ctx.fillStyle = k % 2 ? '#5a4a40' : '#6a5a4e'; ctx.fillRect(k * 14 - 7, -2, 14, 14); ctx.strokeRect(k * 14 - 7, -2, 14, 14); }
    ctx.globalCompositeOperation = 'lighter'; for (let k = 0; k < 3; k++) { ctx.fillStyle = `rgba(255,${120 + k * 40},40,.5)`; ctx.beginPath(); ctx.ellipse(-20 + k * 20 + Math.sin(t * 10 + k) * 3, 16, 10, 5, 0, 0, TAU); ctx.fill(); }
  } else {
    const col = kind === 'coaster' ? '#ff4f5f' : '#6a6478';
    ctx.fillStyle = col; ctx.beginPath(); ctx.moveTo(-34, -16); ctx.lineTo(34, -16); ctx.lineTo(28, 10); ctx.lineTo(-28, 10); ctx.closePath(); ctx.fill(); ctx.stroke();
    if (kind === 'coaster') { ctx.fillStyle = '#ffd23f'; ctx.fillRect(-28, -10, 56, 5); ctx.beginPath(); ctx.moveTo(34, -16); ctx.quadraticCurveTo(44, -30, 36, -36); ctx.lineWidth = 3; ctx.stroke(); }
    else { ctx.fillStyle = 'rgba(255,200,80,.5)'; for (let k = 0; k < 3; k++) { ctx.beginPath(); ctx.arc(-14 + k * 14, -18, 5, 0, TAU); ctx.fill(); } }
    for (const wx of [-18, 18]) { ctx.save(); ctx.translate(wx, 12); ctx.rotate(t * 20); ctx.fillStyle = '#2b2238'; ctx.beginPath(); ctx.arc(0, 0, 7, 0, TAU); ctx.fill(); ctx.strokeStyle = '#8a8296'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(-5, 0); ctx.lineTo(5, 0); ctx.stroke(); ctx.restore(); }
  }
  ctx.restore();
  if (P.g && Math.random() < 0.5 && !calm()) sparks(P.x - 20, P.y + 22, 1, Math.PI * 0.85, 0.6, 260, kind === 'raft' ? '#ffb03a' : '#ffd23f');
}
// now and then, something happens in the weather: lightning over the manor (the dark lifts for a moment), the mountain
// rumbling in the Molten Core (embers rain down), a gust of petals in the gardens, fireworks over the carnival, a slow
// pulse of light drifting through the abyss
const WX = { manor: [9, 16], magma: [12, 20], blossom: [10, 16], carnival: [4, 8], abyss: [8, 14] };
function weatherEvents(s, th, dt) {
  G.lightning = Math.max(0, (G.lightning || 0) - dt * 3);
  const W = WX[th]; if (!W || calm()) return;
  if (G.wxTheme !== th) { G.wxTheme = th; G.wxT = W[0] * 0.5; }
  G.wxT -= dt; if (G.wxT > 0) return; G.wxT = W[0] + Math.random() * (W[1] - W[0]);
  const P = s.P, vx0 = view.x0, vx1 = view.x1, vy0 = view.y0;
  if (th === 'manor') { G.lightning = 1; G.flash = Math.max(G.flash, 0.25); setTimeout(() => { if (G.wxTheme === 'manor') { SFX.slam && SFX.slam(0.4); shake(4); } }, 350 + Math.random() * 500); }
  else if (th === 'magma') { shake(7); rumble(500, 0.4); SFX.mturn && SFX.mturn(); for (let i = 0; i < 30; i++) puff(vx0 + Math.random() * (vx1 - vx0), vy0 - 20 - Math.random() * 200, { vx: rand(-40, 40), vy: rand(80, 220), g: 200, life: 2.5 + Math.random(), r: 3 + Math.random() * 3, k: 'flame', drag: 0.4, tr: 1 }); }
  else if (th === 'blossom') { for (let i = 0; i < 60; i++) puff(vx0 - 100 - Math.random() * 300, vy0 + Math.random() * (view.y1 - vy0), { vx: rand(500, 900), vy: rand(-60, 80), g: 40, drag: 0.3, life: 3, r: 4 + Math.random() * 2, k: 'leaf', rot: rand(0, 6), vr: rand(-8, 8), col: pick(THEMES.blossom.leaves) }); }
  else if (th === 'carnival') { const x = vx0 + Math.random() * (vx1 - vx0), y = vy0 + 60 + Math.random() * 160, col = pick(['#ff4f5f', '#ffd23f', '#49a6ff', '#5cc84c', '#ff8ad8']); SFX.pop && SFX.pop(); for (let i = 0; i < 26; i++) { const a = i / 26 * TAU, v = 260 + Math.random() * 80; puff(x, y, { vx: Math.cos(a) * v, vy: Math.sin(a) * v, g: 260, drag: 1.4, life: 1.2, r: 2.5, k: 'spark', col }); } puff(x, y, { k: 'ring', life: 0.4, r: 40, col }); }
  else if (th === 'abyss') { for (let i = 0; i < 14; i++) puff(vx0 - 50, vy0 + 80 + i * ((view.y1 - vy0 - 160) / 14), { vx: 420 + Math.random() * 60, vy: rand(-10, 10), life: 4, r: 3, k: 'tb', shape: 'comet', col: pick(['#5ae8ff', '#c88aff', '#7affc8']), glow: '120,220,255' }); }
}
/* ---------------- set pieces: wires, cannons, the boulder, warm air, the umbrella, bumper cars, boards ---------------- */
function drawPieces(s, t) {
  const P = s.P;
  for (const z of s.L.zones) {
    if (z.k === 'zip') {
      if (z.x1 < view.x0 - 100 || z.x0 > view.x1 + 100) continue;
      for (const [x, y] of [[z.ax, z.ay], [z.ex, z.ey]]) { ctx.fillStyle = '#5a3c22'; ctx.strokeStyle = INK; ctx.lineWidth = 3; ctx.fillRect(x - 6, y - 20, 12, 170 + 20); ctx.strokeRect(x - 6, y - 20, 12, 170 + 20); ctx.beginPath(); ctx.arc(x, y, 8, 0, TAU); ctx.fillStyle = '#c9c3cf'; ctx.fill(); ctx.stroke(); }
      ctx.strokeStyle = INK; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(z.ax, z.ay); ctx.lineTo(z.ex, z.ey); ctx.stroke(); ctx.strokeStyle = '#c9c3cf'; ctx.lineWidth = 1.6; ctx.stroke();
      if (P.zip === z) { const hx = P.x, hy = P.y - 48; ctx.fillStyle = '#ffd23f'; ctx.strokeStyle = INK; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.arc(hx, hy - 4, 7, 0, TAU); ctx.fill(); ctx.stroke(); ctx.beginPath(); ctx.moveTo(hx - 10, hy + 10); ctx.lineTo(hx, hy - 2); ctx.lineTo(hx + 10, hy + 10); ctx.stroke(); }
    } else if (z.k === 'cannon') {
      if (z.x < view.x0 - 100 || z.x > view.x1 + 100) continue;
      const a = P.cannon === z ? z.a : z.a0 + (z.a1 - z.a0) * (0.5 + 0.5 * Math.sin(t * z.spd * 0.6));
      ctx.save(); ctx.translate(z.x, z.y); ctx.rotate(a); ctx.lineJoin = 'round';
      ctx.fillStyle = '#8a5a3a'; ctx.strokeStyle = INK; ctx.lineWidth = 4; ctx.beginPath(); roundRect(ctx, -34, -26, 72, 52, 12); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#4a3a2a'; for (const x of [-20, 14]) ctx.fillRect(x, -26, 7, 52);
      ctx.fillStyle = '#2b2238'; ctx.beginPath(); ctx.ellipse(38, 0, 8, 22, 0, 0, TAU); ctx.fill(); ctx.stroke();
      if (P.cannon === z) { ctx.fillStyle = '#ffd23f'; ctx.beginPath(); ctx.moveTo(54, 0); ctx.lineTo(44, -7); ctx.lineTo(44, 7); ctx.closePath(); ctx.fill(); }
      ctx.restore();
      if (P.cannon === z) { ctx.strokeStyle = 'rgba(255,210,63,.6)'; ctx.setLineDash([8, 10]); ctx.lineWidth = 3; ctx.beginPath(); let x = z.x, y = z.y, vx = Math.cos(z.a) * z.pow, vy = Math.sin(z.a) * z.pow; ctx.moveTo(x, y); for (let k = 0; k < 14; k++) { vy += 2300 * 0.04; x += vx * 0.04; y += vy * 0.04; ctx.lineTo(x, y); } ctx.stroke(); ctx.setLineDash([]); }
    } else if (z.k === 'boulder' && z.on) {
      ctx.save(); ctx.translate(z.bx, z.by); ctx.rotate(z.rot); ctx.lineJoin = 'round';
      ctx.fillStyle = '#7a6a5a'; ctx.strokeStyle = INK; ctx.lineWidth = 5; ctx.beginPath(); for (let k = 0; k < 11; k++) { const a = k / 11 * TAU, r = z.r * (k % 2 ? 0.92 : 1.02); ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r); } ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.strokeStyle = 'rgba(20,10,30,.45)'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(-30, -20); ctx.lineTo(0, 0); ctx.lineTo(20, -30); ctx.moveTo(0, 0); ctx.lineTo(10, 34); ctx.stroke();
      ctx.fillStyle = 'rgba(255,255,255,.18)'; ctx.beginPath(); ctx.arc(-22, -24, 16, 0, TAU); ctx.fill(); ctx.restore();
      if (Math.random() < 0.6 && !calm()) puff(z.bx - z.r * 0.8, z.by + z.r - 6, { vx: rand(-80, -20), vy: rand(-90, -30), life: 0.6, r: 6, grow: 18, col: 'rgba(200,180,150,', k: 'smoke', drag: 2 });
    } else if (z.k === 'updraft') {
      if (z.x1 < view.x0 || z.x0 > view.x1) continue;
      ctx.save(); ctx.strokeStyle = 'rgba(255,240,210,.35)'; ctx.lineWidth = 3; ctx.lineCap = 'round';
      for (let k = 0; k < 10; k++) { const x = z.x0 + ((k * 53) % (z.x1 - z.x0)), ph = (t * 0.8 + k * 0.37) % 1, y = z.y1 - 200 - ph * (z.y1 - z.y0 - 200); ctx.globalAlpha = Math.sin(ph * Math.PI); ctx.beginPath(); ctx.moveTo(x, y + 60); ctx.quadraticCurveTo(x + Math.sin(t * 3 + k) * 12, y + 30, x, y); ctx.stroke(); }
      ctx.restore();
    }
  }
}
function drawUmbrella(P, t) {
  ctx.save(); ctx.translate(P.x + 4, P.y - 60); ctx.rotate(Math.sin(t * 3) * 0.08 + clamp(P.vx / 2000, -0.3, 0.3)); ctx.lineJoin = 'round';
  ctx.strokeStyle = INK; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, -46); ctx.stroke();
  ctx.fillStyle = '#ff5fa2'; ctx.beginPath(); ctx.moveTo(-50, -40); ctx.quadraticCurveTo(0, -96, 50, -40); for (let k = 4; k >= 0; k--) ctx.quadraticCurveTo(-50 + (k + 0.5) * 20, -50, -50 + k * 20, -40); ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.strokeStyle = '#fff'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(-20, -44); ctx.quadraticCurveTo(-6, -80, 0, -84); ctx.moveTo(20, -44); ctx.quadraticCurveTo(6, -80, 0, -84); ctx.stroke();
  ctx.restore();
}
function drawBumperCar(x, y, col, t, face, spin) {
  ctx.save(); ctx.translate(x, y); if (spin) ctx.rotate(spin); ctx.scale(face || 1, 1); ctx.lineJoin = 'round'; ctx.strokeStyle = INK; ctx.lineWidth = 3;
  ctx.fillStyle = '#2b2238'; ctx.beginPath(); roundRect(ctx, -40, -10, 80, 16, 8); ctx.fill(); ctx.stroke();
  ctx.fillStyle = col; ctx.beginPath(); ctx.moveTo(-36, -10); ctx.quadraticCurveTo(-34, -38, -6, -38); ctx.lineTo(26, -38); ctx.quadraticCurveTo(38, -30, 36, -10); ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.strokeStyle = INK; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.moveTo(-26, -38); ctx.lineTo(-30, -78); ctx.stroke(); ctx.fillStyle = '#ffd23f'; ctx.beginPath(); ctx.arc(-30, -80, 4, 0, TAU); ctx.fill(); ctx.stroke();
  ctx.restore();
}
function drawTrail() {
  if (!trail.length) return;
  if (SAVE.look.trail === 'rainbow') {
    // six bands, each offset across the direction of travel, thinning out towards the tail
    const R = ['#ff4f5f', '#ffb03a', '#ffd23f', '#5cc84c', '#49a6ff', '#a06bff'];
    ctx.save(); ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    R.forEach((col, k) => {
      ctx.strokeStyle = col; ctx.beginPath();
      for (let i = 0; i < trail.length; i++) {
        const a = trail[Math.max(0, i - 1)], b = trail[Math.min(trail.length - 1, i + 1)], dx = b.x - a.x, dy = b.y - a.y, l = Math.hypot(dx, dy) || 1, u = i / trail.length;
        const off = (k - 2.5) * 4.2 * (0.4 + u * 0.6), x = trail[i].x - dy / l * off, y = trail[i].y - 20 + dx / l * off + Math.sin(G.t * 8 - i * 0.5) * 2 * (1 - u);
        i ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
      }
      ctx.globalAlpha = 0.85; ctx.lineWidth = 4.4; ctx.stroke();
    });
    ctx.restore(); return;
  }
  const neon = SAVE.wear === 'neon';
  for (let i = 1; i < trail.length; i++) {
    const a = trail[i - 1], b = trail[i], u = i / trail.length;
    ctx.strokeStyle = neon ? `rgba(73,240,255,${u * 0.5})` : `rgba(255,190,120,${u * 0.25})`; ctx.lineWidth = neon ? 14 * u : 8 * u; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
  }
}
function drawAimGuide(P) {
  const a = P.aim, m = animGun(G.sim, a), sx = P.x + m.dx, sy = P.y + m.dy;
  ctx.save(); ctx.lineCap = 'round';
  for (let i = 0; i < 6; i++) { const d = 16 + i * 22; ctx.globalAlpha = 0.75 - i * 0.11; ctx.fillStyle = '#49f0ff'; ctx.strokeStyle = INK; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(sx + Math.cos(a) * d, sy + Math.sin(a) * d, 4 - i * 0.4, 0, TAU); ctx.fill(); ctx.stroke(); }
  ctx.restore();
}
function drawCrosshair() {
  const x = G.mouse.x, y = G.mouse.y;
  ctx.strokeStyle = INK; ctx.lineWidth = 5; ctx.beginPath(); ctx.arc(x, y, 11, 0, TAU); ctx.moveTo(x - 18, y); ctx.lineTo(x - 6, y); ctx.moveTo(x + 6, y); ctx.lineTo(x + 18, y); ctx.moveTo(x, y - 18); ctx.lineTo(x, y - 6); ctx.moveTo(x, y + 6); ctx.lineTo(x, y + 18); ctx.stroke();
  ctx.strokeStyle = '#49f0ff'; ctx.lineWidth = 2; ctx.stroke();
  ctx.fillStyle = '#ff4f5f'; ctx.beginPath(); ctx.arc(x, y, 2, 0, TAU); ctx.fill();
}

/* ---------------- level thumbnails for the map ---------------- */
const thumbCache = {};
function levelThumb(i, w, h) {
  const key = i + ':' + w; if (thumbCache[key]) return thumbCache[key];
  const lv = LEVELS[i], L = lv.geo || (lv.geo = lv.build());
  if (!L.segs) Object.assign(L, RustyPants.compile(L));
  const c = document.createElement('canvas'), d = 2; c.width = w * d; c.height = h * d;
  const g = c.getContext('2d'); g.scale(d, d);
  const T = THEMES[lv.theme], gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, T.sky[1]); gr.addColorStop(1, T.sky[3]); g.fillStyle = gr; g.fillRect(0, 0, w, h);
  const bx = L.bounds, sx = (w - 12) / (bx.x1 - bx.x0), top = Math.min(...L.chains.filter(c => c.kind !== 'block' || c.style !== 'edge').flatMap(c => c.pts.map(p => p[1]))) - 100, bot = top + (bx.x1 - bx.x0) * h / w;
  const s = Math.min(sx, (h - 10) / Math.max(400, (Math.max(...L.chains.filter(c => c.kind === 'ground').flatMap(c => c.pts.slice(1, -1).map(p => p[1]))) + 150) - top));
  const gmax = Math.max(...L.chains.filter(c => c.kind === 'ground').flatMap(c => c.pts.slice(1, -1).map(p => p[1])));
  const oy = Math.max(5, h * 0.82 - (gmax - top) * s);
  g.save(); g.translate(6, oy); g.scale(s, s); g.translate(-bx.x0, -top);
  for (const ch of L.chains) {
    if (ch.kind === 'ground') { g.beginPath(); ch.fill.forEach((p, k) => k ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1])); g.closePath(); g.fillStyle = T.near; g.fill(); g.strokeStyle = T.edge; g.lineWidth = 3 / s; g.beginPath(); ch.pts.slice(1, -1).forEach((p, k) => k ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1])); g.stroke(); }
    else if (ch.kind === 'block' && ch.style !== 'edge') { g.beginPath(); ch.pts.forEach((p, k) => k ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1])); g.closePath(); g.fillStyle = T.mid; g.fill(); }
    else if (ch.kind === 'oneway') { g.strokeStyle = T.edge; g.lineWidth = 3 / s; g.beginPath(); g.moveTo(ch.pts[0][0], ch.pts[0][1]); g.lineTo(ch.pts[1][0], ch.pts[1][1]); g.stroke(); }
  }
  for (const b of L.bands) { g.strokeStyle = T.edge; g.lineWidth = 6 / s; g.beginPath(); b.pts.forEach((p, k) => k ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1])); g.stroke(); }
  for (const hz of L.haz) if (hz.k === 'molten') { g.fillStyle = '#ff8a1e'; g.fillRect(hz.x0, hz.y, hz.x1 - hz.x0, 200); }
  g.fillStyle = '#ffc93a'; for (const it of L.items) if (it.k === 'gear') { g.beginPath(); g.arc(it.x, it.y, 2 / s, 0, TAU); g.fill(); }
  if (L.door) { g.fillStyle = '#2ee6a6'; g.fillRect(L.door.x - 40, L.door.y - 150, 80, 150); }
  g.restore();
  return (thumbCache[key] = c);
}
