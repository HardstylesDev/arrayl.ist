/* rusty.pants: the robot's animation: it reads the sim and decides how the stick figure moves.
   Every js/ file is a plain script sharing one top-level scope; index.html loads them in order.
   The sim knows nothing of this: poses blend smoothly toward a target each frame, flips spin on top of the body angle,
   and the wire hair is a little spring simulation of its own, so it swings with every move. */
"use strict";
const VIS = 1.2;     // the figure is drawn a little bigger than its collision body
const ANIM = { cur: null, rot: 0, flip: null, face: 1, idle: 0, zT: 0, wake: 0, hurtT: 0, stretch: 0, hair: null, state: 'stand', snore: 0, wallSpark: 0 };
function animReset() { CAPE.pts = null; ANIM.cur = standPose(); ANIM.rot = 0; ANIM.flip = null; ANIM.idle = 0; ANIM.wake = 0; ANIM.hair = null; ANIM.stretch = 0; }

// events from the sim (called by handleEvents)
function animEvent(e, s) {
  if (e.p2) return;          // Nutsy's moves are Nutsy's
  const P = s.P;
  if (e.k === 'jump' || e.k === 'walljump' || e.k === 'bounce' || e.k === 'spring') {
    animWake(false);
    ANIM.stretch = 1;
    const flip = e.k === 'jump' ? e.flip : 'front';
    if (flip === 'none' || (e.k === 'bounce' && Math.random() < 0.4)) return;
    const air = clamp(2 * Math.abs(e.vy || 800) / PH.G, 0.4, 1.0), turns = e.chain === 2 ? 2 : 1;
    const face = e.face || P.face || 1;
    ANIM.flip = { t: 0, dur: Math.min(air * 0.82, turns === 2 ? 0.85 : 0.62), turns, dir: (flip === 'back' ? -1 : 1) * face, face, back: flip === 'back', landing: false };
    if (flip === 'back') say('Backflip!');
  } else if (e.k === 'land') {
    if (ANIM.flip) ANIM.flip.landing = true;
  } else if (e.k === 'hurt' || e.k === 'die') { ANIM.flip = null; ANIM.rot = 0; ANIM.hurtT = 0.45; animWake(false); }
  else if (e.k === 'respawn') animReset();
}
function animWake(startle) {
  if (ANIM.state === 'sleep' && startle) { ANIM.wake = 0.55; SFX.wake(); }
  ANIM.idle = 0;
}
// is the floor about to end right next to the feet? (for teetering on ledges)
function nearEdge(s) {
  const P = s.P; if (!P.g || P.ny > -0.9 || !s.segs) return 0;
  for (const d of [1, -1]) { const g = { seg: P.g.seg, s: P.g.s }; const r = s.follow(g, d * 13, 0.62, null); if (r === 'end' || r === 'edge') return d; }
  return 0;
}
const mix = (a, b, u) => a + (b - a) * u;
function animUpdate(dt, s, anyInput) {
  const P = s.P, t = G.t;
  if (!ANIM.cur) animReset();
  ANIM.hurtT -= dt; ANIM.wake -= dt; ANIM.stretch = Math.max(0, ANIM.stretch - dt * 5);
  // flips spin on top of the body angle; on landing they snap to the nearest full turn
  const F = ANIM.flip;
  if (F) {
    F.t += dt;
    if (P.g && !F.landing) F.landing = true;
    if (F.landing) {
      const tgt = Math.round(ANIM.rot / TAU) * TAU; ANIM.rot += (tgt - ANIM.rot) * (1 - Math.exp(-dt * 28));
      if (Math.abs(tgt - ANIM.rot) < 0.04) { ANIM.flip = null; ANIM.rot = 0; }
    } else {
      const u = Math.min(1, F.t / F.dur), e = u < 0.5 ? 2 * u * u : 1 - Math.pow(-2 * u + 2, 2) / 2;
      ANIM.rot = F.dir * F.turns * TAU * e;
      if (u >= 1) { ANIM.flip = null; ANIM.rot = 0; }
    }
  }
  const flipping = !!ANIM.flip && !ANIM.flip.landing;
  ANIM.face = ANIM.flip ? ANIM.flip.face : (P.face || 1);
  // idle: fidget, yawn, then sit down and nod off
  const still = P.g && Math.abs(P.gs) < 6 && P.mode === 'run' && !anyInput && s.state === 'play' && !G.demo;
  if (still) ANIM.idle += dt; else { if (ANIM.state === 'sleep' || ANIM.state === 'yawn') animWake(true); ANIM.idle = 0; }
  const sp = s.state === 'play' ? (P.speed || 0) : 0, k = clamp(sp / 760, 0, 1.6), ph = P.dist / 24;
  const T = standPose();
  let rate = 16, st = 'stand';
  const edge = P.g && Math.abs(P.gs) < 12 && P.mode === 'run' ? (G.edge || nearEdge(s)) : 0;
  if (P.rope) {
    // swinging. w: how fast the swing is going (+ = the way you face), a: how far out. A few moves blend by those:
    // the Tarzan kick (legs thrown forward on the downswing), legs trailing on the backswing, a reach with the free hand
    // at the top of the swing, hand-over-hand when climbing, and a lazy dangle when hanging still.
    const o = P.rope.o, w = (o.w || 0) * (ANIM.face || 1), a = (o.a || 0) * (ANIM.face || 1), sp = Math.abs(o.w || 0);
    const climb = (s.inp.up || s.inp.down) && !P.rope.grapple, apex = sp < 0.45 && Math.abs(o.a || 0) > 0.35;
    st = 'rope'; rate = 16;
    if (climb) {
      const c = Math.sin(t * 11);
      Object.assign(T, { lean: 0.02, hipY: -8, arms: [[3.0 + c * 0.25, 0.25 - c * 0.2], [3.2 - c * 0.25, 0.25 + c * 0.2]], legs: [[0.7 + c * 0.2, 1.3], [0.35 - c * 0.2, 1.2]], head: -0.2 }); rate = 26;
    } else if (P.rope.grapple) {
      // one hand on the line, the other thrown out the way you are going
      const k = clamp(w * 0.3, -0.6, 0.6);
      Object.assign(T, { lean: -k * 0.4, hipY: -10, arms: [[3.1, 0.1], [1.4 + k, 0.2]], legs: [[0.9 + k, 1.1], [0.2 + k, 0.5]], head: -0.1 - k * 0.2 }); rate = 18;
    } else if (apex) {
      // the top of a swing: hang there a moment, reach out with the free hand, legs split
      const out = a > 0 ? 1 : -1;
      Object.assign(T, { lean: 0.15 * out, hipY: -10, arms: [[3.1, 0.12], [out > 0 ? 1.7 : 2.5, 0.15]], legs: [[0.55 * out + 0.2, 0.25], [-0.45 * out, 0.5]], head: -0.25 }); rate = 12;
    } else if (sp > 0.45) {
      // swinging hard: forward = the Tarzan kick, back = legs trailing behind, knees bent
      const fwd = clamp(w / 2.2, -1, 1);
      if (fwd > 0) Object.assign(T, { lean: -0.25 * fwd, hipY: -10, arms: [[3.15, 0.1], [2.95, 0.15]], legs: [[0.4 + 0.9 * fwd, 0.1], [0.2 + 0.75 * fwd, 0.2]], head: 0.1 * fwd });
      else Object.assign(T, { lean: 0.2 * -fwd, hipY: -10, arms: [[3.05, 0.15], [3.25, 0.1]], legs: [[-0.2 + 0.5 * fwd, 0.9], [-0.45 + 0.5 * fwd, 1.2]], head: -0.3 });
      rate = 14;
    } else {
      // dangling: legs swaying lazily, looking about
      const d = Math.sin(t * 2.2);
      Object.assign(T, { lean: 0.03, hipY: -10, arms: [[3.05, 0.15], [3.2, 0.1]], legs: [[0.12 + d * 0.18, 0.35], [-0.08 - d * 0.18, 0.25]], head: Math.sin(t * 0.9) * 0.3 - 0.1 }); rate = 8;
    }
  } else if (P.ledge) {
    st = 'ledge'; Object.assign(T, { lean: 0.2, hipY: -8, arms: [[2.75, 0.3], [2.95, 0.25]], legs: [[0.45, 0.9], [0.15, 0.6]], head: -0.3 }); rate = 24;
  } else if (P.mantle) {
    st = 'mantle'; Object.assign(T, { lean: 0.65, hipX: -4, hipY: 0, arms: [[1.6, 0.9], [1.35, 0.7]], legs: [[1.7, 1.9], [0.7, 0.5]], head: 0.1 }); rate = 30;
  } else if (P.dashT > 0) {
    st = 'dash'; Object.assign(T, { lean: 0.95, hipX: -2, arms: [[-1.25, 0.2], [-1.0, 0.3]], legs: [[-0.55, 0.25], [-0.9, 0.35]], head: 0.25 }); rate = 40;
  } else if (ANIM.hurtT > 0) {
    st = 'hurt'; Object.assign(T, { lean: -0.35, arms: [[2.5, 0.3], [-2.3, -0.3]], legs: [[0.6, 0.9], [-0.5, 0.4]], head: -0.4, wide: 1 }); rate = 22;
  } else if (P.ride) {
    // riding: no running in a cart. Knees bent and holding on (arms up on the coaster, out for balance on a sandboard,
    // sat down in a bumper car)
    const r = P.ride, bob = Math.sin(t * 18) * 0.04;
    if (r === 'board') { st = 'ride'; Object.assign(T, { lean: -0.25, hipX: -2, hipY: 4, legs: [[0.7, 0.55], [-0.55, 0.5]], arms: [[-1.4 + bob, 0.2], [1.6 - bob, 0.3]], head: 0.15 }); }
    else if (r === 'bumper') { st = 'ride'; Object.assign(T, { lean: 0.1, hipY: 14, legs: [[1.4, 1.5], [1.3, 1.45]], arms: [[0.9, 0.9], [0.7, 0.95]], head: 0.05 }); }
    else if (r === 'coaster') { st = 'ride'; Object.assign(T, { lean: -0.1, hipY: 6, legs: [[0.35, 0.6], [0.2, 0.55]], arms: [[-2.6 + bob, -0.2], [-2.3 - bob, -0.3]], head: -0.2, wide: 1 }); }
    else { st = 'ride'; Object.assign(T, { lean: 0.2 + bob, hipY: 6, legs: [[0.35, 0.6], [0.2, 0.55]], arms: [[1.0, 0.9], [0.8, 1.0]], head: 0.05 }); }
    rate = 30;
  } else if (P.g && P.mode === 'slide') {
    // feet first, leaning back, one hand trailing on the ground
    st = 'slide'; Object.assign(T, { lean: -1.12, hipX: -4, hipY: 2, legs: [[1.45, 0.08], [1.3, 0.45]], arms: [[1.0, 0.5], [-0.75, -0.2]], head: 0.55 }); rate = 20;
  } else if (P.g && P.mode === 'crouch') {
    const c = Math.abs(P.gs) > 20 ? Math.sin(ph * 1.6) : 0;
    st = 'crouch'; Object.assign(T, { lean: 0.5, hipX: -6, hipY: 8, legs: [[1.75 + c * 0.2, 1.92 + c * 0.15], [1.6 - c * 0.2, 1.8 - c * 0.15]], arms: [[1.05 + c * 0.25, 0.55], [0.8 - c * 0.25, 0.6]], head: -0.3 });
  } else if (P.g && P.brake && s.state === 'play') {
    // the skid: heels dug in, leaning back, arms going round
    st = 'skid'; Object.assign(T, { lean: -0.42, hipX: -2, legs: [[0.95, 0.05], [-0.15, 0.9]], arms: [[Math.sin(t * 16) * 2.4, 0.2], [Math.sin(t * 16 + Math.PI) * 2.4, 0.2]], head: -0.3, wide: 1 }); rate = 40;
  } else if (P.g && sp > 20) {
    // the run: a stride phase that speeds up with you (about 3 strides a second at top speed). The knee lifts as the
    // leg swings forward, the heel kicks up behind, the body bobs, and the arms pump against the legs
    // (only flying out behind at a flat-out sprint).
    st = 'run';
    ANIM.phase = (ANIM.phase || 0) + dt * (4 + sp / 55);
    const q = ANIM.phase, legs = [], arms = [], km = Math.min(k, 1.2), w = clamp((k - 1.15) / 0.35, 0, 1);
    for (let i = 0; i < 2; i++) {
      const p = q + i * Math.PI, sw = Math.sin(p), cw = Math.cos(p);
      legs.push([sw * (0.4 + 0.55 * km), 0.15 + Math.max(0, cw) * (0.6 + 1.1 * km) + Math.max(0, -sw) * Math.max(0, -cw) * 0.5 * km]);
      arms.push([mix(-sw * (0.55 + 0.5 * km) + 0.15 * km, -1.9 + Math.sin(q * 2 + i) * 0.12 - i * 0.2, w), mix(1.25 - 0.35 * cw * km, -0.2, w)]);
    }
    Object.assign(T, { lean: 0.08 + 0.24 * Math.min(k, 1.3), hipY: -12 - 3.5 * km * Math.pow(Math.sin(q), 2) + 1.2, legs, arms, head: -0.1 * k });
    rate = 45;
  } else if (P.g && edge) {
    // teetering on a ledge: windmilling, leaning out over the drop
    st = 'teeter'; const e = edge * ANIM.face, wob = Math.sin(t * 9);
    Object.assign(T, { lean: e * (0.22 + wob * 0.12), legs: [[0.05, 0.05], [-0.2 + (e > 0 ? 0 : 0.6), 0.6]], arms: [[Math.sin(t * 13) * 2.6, 0.2], [Math.sin(t * 13 + 2) * 2.6, 0.2]], head: e * 0.3, wide: 1 }); rate = 30;
  } else if (P.g) {
    // standing about
    const id = ANIM.idle;
    if (ANIM.wake > 0) { st = 'startle'; Object.assign(T, { lean: -0.1, hipY: -16, legs: [[0.3, 0.1], [-0.3, 0.1]], arms: [[2.6, 0.3], [-2.6, -0.3]], head: -0.3, wide: 1 }); rate = 30; }
    else if (id > 10) {
      st = 'sleep'; const br = Math.sin(t * 1.6);
      Object.assign(T, { lean: 0.55 + br * 0.03, hipX: -4, hipY: 18, legs: [[2.15, 1.85], [2.05, 1.8]], arms: [[1.25, 0.95], [1.1, 1.0]], head: 0.45 + br * 0.04, eyes: 1 }); rate = 5;
      ANIM.zT -= dt; if (ANIM.zT <= 0) { ANIM.zT = 1.3; const hp = animHeadWorld(s); puff(hp.x + 10, hp.y - 14, { k: 'text', txt: 'z', r: 16, col: '#e8f6ff', life: 1.8, vx: 22, vy: -34 }); SFX.snore(); }
    } else if (id > 8) { st = 'yawn'; const u = Math.min(1, (id - 8) / 0.6); Object.assign(T, { lean: -0.28 * u, hipY: -13, arms: [[2.45, 0.35], [-2.45, -0.35]], head: -0.45, eyes: 1 }); rate = 6; }
    else if (id > 3) {
      // fidgeting: tapping a foot, hands on hips, looking around
      st = 'fidget'; const tap = Math.max(0, Math.sin(t * 9)) * (Math.sin(t * 0.7) > 0 ? 1 : 0);
      Object.assign(T, { legs: [[0.18 + tap * 0.15, 0.08 + tap * 0.35], [-0.12, 0.04]], arms: [[-0.55, 2.3], [-0.45, 2.2]], head: Math.sin(t * 1.3) * 0.25 - 0.05, lean: 0.02, eyes: (t % 2.7) < 0.12 ? 1 : 0 });
      rate = 10;
    } else { T.hipY = -12 + Math.sin(t * 2.4) * 0.7; T.arms = [[0.32 + Math.sin(t * 2.4) * 0.05, 0.35], [-0.28, 0.3]]; T.eyes = (t % 3.1) < 0.12 ? 1 : 0; rate = 12; }
  } else if (flipping) {
    // tucked into a ball, hugging the knees
    st = 'flip'; Object.assign(T, { lean: 0.35, hipY: -8, legs: [[1.75, 2.5], [1.55, 2.4]], arms: [[1.3, 1.3], [1.05, 1.4]], head: 0.45 }); rate = 26;
  } else if (P.sliding) {
    // sliding down a wall: a hand on it, a foot braced
    st = 'wall'; Object.assign(T, { lean: -0.15, legs: [[1.15, 1.6], [0.2, 0.4]], arms: [[2.35, -0.3], [1.4, 0.6]], head: -0.2 }); rate = 18;
    ANIM.wallSpark -= dt; if (ANIM.wallSpark <= 0 && P.vy > 100) { ANIM.wallSpark = 0.06; sparks(P.x + ANIM.face * 16, P.y - 30, 1, -Math.PI / 2, 1.2, 160); }
  } else if (P.vy < -80) {
    st = 'rise'; Object.assign(T, { lean: 0.12, legs: [[1.0, 1.4], [-0.3, 0.6]], arms: [[2.4, 0.4], [-0.9, 0.5]], head: -0.2 }); rate = 14;
  } else if (P.vy > 650) {
    // falling a long way: flailing
    st = 'flail'; Object.assign(T, { lean: -0.05, legs: [[Math.sin(t * 18) * 0.5, 0.6], [Math.sin(t * 18 + 2) * 0.5, 0.6]], arms: [[2.2 + Math.sin(t * 22) * 0.5, 0.4], [-2.2 + Math.sin(t * 22 + 1) * 0.5, -0.4]], head: -0.3, wide: 1 }); rate = 24;
  } else { st = 'fall'; Object.assign(T, { lean: 0.05, legs: [[0.45, 0.5], [-0.15, 0.3]], arms: [[1.6, 0.3], [-1.4, -0.3]], head: 0 }); rate = 12; }
  if (st !== 'stand' && st !== 'fidget' && st !== 'yawn' && st !== 'sleep' && st !== 'startle') ANIM.idle = 0;
  ANIM.state = st;
  // landing squash, jump stretch
  const sq = P.squish || 0;
  if (sq > 0 && P.g && st !== 'slide') { T.hipY += sq * 8; T.legs = T.legs.map(([a, b]) => [a + sq * 0.4, b + sq * 1.1]); T.arms = T.arms.map(([a, b]) => [a + sq * 0.6, b]); }
  T.sx = 1 + sq * 0.1 - ANIM.stretch * 0.06; T.sy = 1 - sq * 0.12 + ANIM.stretch * 0.1;
  // blend toward the target
  const u = 1 - Math.exp(-rate * dt), C = ANIM.cur;
  for (const key of ['lean', 'hipX', 'hipY', 'head', 'eyes', 'wide', 'sx', 'sy']) C[key] += (T[key] - C[key]) * (key === 'eyes' ? Math.max(u, 0.5) : u);
  for (const part of ['legs', 'arms']) for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) C[part][i][j] += (T[part][i][j] - C[part][i][j]) * u;
  updHair(dt, s);
}
// the pose to draw this frame (with the gun arm aimed)
function animPose(s) {
  const P = s.P, C = ANIM.cur, f = ANIM.face;
  const aiming = P.gun && ANIM.state !== 'sleep' && ANIM.state !== 'yawn' && ANIM.state !== 'flip' && ANIM.state !== 'hurt';
  let la = null;
  if (aiming) { la = P.aim - (P.ang + ANIM.rot); if (f < 0) la = Math.PI - la; while (la > Math.PI) la -= TAU; while (la < -Math.PI) la += TAU; }
  const W = WEAPONS[P.gun], swing = W && W.melee && P.swingT > 0 ? 1 - P.swingT / Math.min(0.2, W.rate * 0.8) : null;
  const kick = W && !W.melee && P.shootT > 0 ? Math.pow(P.shootT / 0.18, 2) * (W.recoil || W.pellets ? 1.6 : 1) : 0;
  // reloading: the gun dips down and comes back up over the reload
  const rt = W && W.mag && P.reloadT && P.reloadT[P.gun] > 0 ? P.reloadT[P.gun] / W.reload : 0, reload = rt > 0 ? Math.sin(clamp(1 - rt, 0, 1) * Math.PI) : 0;
  return Object.assign({}, C, { legs: C.legs, arms: C.arms, face: f, hairOff: ANIM.hairOff, aim: la, gun: P.gun, swing, kick, reload, pants: SAVE.wear, hurt: P.inv > 1.1, flash: G.muzzle > 0 });
}
// local robot frame -> world
function animToWorld(s, lx, ly) {
  const P = s.P, a = P.ang + ANIM.rot, f = ANIM.face, C = ANIM.cur;
  const x = f * lx * C.sx * VIS, y = 16 + (ly - 16) * C.sy * VIS;
  return { x: P.x + x * Math.cos(a) - y * Math.sin(a), y: P.y + x * Math.sin(a) + y * Math.cos(a) };
}
function animHeadWorld(s) { const h = headLocal(ANIM.cur); return animToWorld(s, h.x, h.y); }
// where the gun is: the shoulder of the aiming arm and the muzzle at the end of the gun, as offsets from the body,
// so the sim can fire from the barrel you see (drawBot draws the arm straight out along the aim, then the gun)
const GUN_LEN = { kungfu: 10, pistol: 15, deagle: 24, revolver: 25, uzi: 23, shotgun: 31, laser: 31, knife: 19, machete: 30, sword: 45, rifle: 32, repeater: 42, minigun: 36, rpg: 38 };
function animGun(s, aim) {
  const P = s.P, C = ANIM.cur; if (!C) return null;
  const H = headLocal(C), shx = H.nx - Math.sin(C.lean) * 3, shy = H.ny + Math.cos(C.lean) * 3;
  let la = aim - (P.ang + ANIM.rot); if (ANIM.face < 0) la = Math.PI - la;
  const len = L_UARM + L_FARM + (GUN_LEN[P.gun] || 15);
  const sh = animToWorld(s, shx, shy), mz = animToWorld(s, shx + Math.cos(la) * len, shy + Math.sin(la) * len);
  return { ox: sh.x - P.x, oy: sh.y - P.y, dx: mz.x - P.x, dy: mz.y - P.y };
}

/* ---------------- the cape: a chain of points hanging from the shoulders ----------------
   Verlet: each point keeps its own momentum and is pulled back to a fixed distance from the one above it. So it trails
   behind when you run, streams up when you fall, and whips round when you flip. Updated as it is drawn, in world units. */
const CAPE = { pts: null, t: 0, N: 8, SEG: 7.5 };
function capeUpdate(s, t) {
  const P = s.P, C = ANIM.cur, H = headLocal(C), a = animToWorld(s, H.nx - 3, H.ny + 3), dt = clamp(t - CAPE.t, 0, 1 / 30); CAPE.t = t;
  let pts = CAPE.pts;
  if (!pts || Math.hypot(pts[0].x - a.x, pts[0].y - a.y) > 160) {   // first time, or a teleport: just hang
    pts = CAPE.pts = []; for (let i = 0; i < CAPE.N; i++) pts.push({ x: a.x - ANIM.face * i * 2, y: a.y + i * CAPE.SEG, px: a.x - ANIM.face * i * 2, py: a.y + i * CAPE.SEG });
  }
  pts[0].x = a.x; pts[0].y = a.y; pts[0].px = a.x; pts[0].py = a.y;
  // forces in px/s², all scaled by the frame time so it moves the same at 60 Hz or 144: gravity, a light breeze from the
  // front that drapes it behind you even standing still, and a flutter that grows with speed
  const flutter = Math.min(1, (P.speed || 0) / 900), damp = Math.pow(0.97, dt * 60), dt2 = dt * dt;
  for (let i = 1; i < pts.length; i++) {
    const q = pts[i], u = i / pts.length, vx = (q.x - q.px) * damp, vy = (q.y - q.py) * damp;
    q.px = q.x; q.py = q.y;
    // ...and the air rushing past pushes it the other way to where you are going, so it streams out behind at speed
    q.x += vx + (Math.sin(t * 17 + i * 1.3) * flutter * 2600 - ANIM.face * 380 - (P.vx || 0) * 2.6) * u * dt2;
    q.y += vy + (1500 + Math.cos(t * 13 + i) * flutter * 1700 * u - (P.vy || 0) * 1.6 * u) * dt2;
  }
  for (let it = 0; it < 4; it++) for (let i = 1; i < pts.length; i++) {
    const p = pts[i - 1], q = pts[i], dx = q.x - p.x, dy = q.y - p.y, d = Math.hypot(dx, dy) || 1, k = (d - CAPE.SEG) / d;
    if (i === 1) { q.x -= dx * k; q.y -= dy * k; } else { p.x += dx * k * 0.5; p.y += dy * k * 0.5; q.x -= dx * k * 0.5; q.y -= dy * k * 0.5; }
  }
  pts[0].x = a.x; pts[0].y = a.y;
}
function drawCape(s, t) {
  const kind = SAVE.look.cape; if (!kind || kind === 'none' || !ANIM.cur) { CAPE.pts = null; return false; }
  capeUpdate(s, t);
  drawCapeStrip(ctx, kind, CAPE.pts.map(q => [q.x, q.y]), 12 * VIS, 21 * VIS, SAVE.look);
  return true;
}

/* ---------------- the hair: three tips on springs ---------------- */
// Each tip is a little mass pulled toward where the head says it should be; whatever it lags behind by
// (turned back into the head's own frame) bends that point of the tuft. Capped so it never looks broken.
// the hair is part of the head now: no springs, it just turns and tilts with it
function updHair() { ANIM.hairOff = null; }

/* ---------------- debug: #gallery draws every state side by side ---------------- */
function drawGallery() {
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0); ctx.fillStyle = '#f4e8d8'; ctx.fillRect(0, 0, W, H);
  const states = [
    ['stand', { g: 1, gs: 0 }], ['fidget', { g: 1, gs: 0 }, a => { ANIM.idle = 5; }], ['yawn', { g: 1, gs: 0 }, a => { ANIM.idle = 8.4; }], ['sleep', { g: 1, gs: 0 }, a => { ANIM.idle = 12; }],
    ['jog', { g: 1, gs: 300, speed: 300 }], ['run 1', { g: 1, gs: 760, speed: 760 }, () => { ANIM.phase = 0.2; }], ['run 2', { g: 1, gs: 760, speed: 760 }, () => { ANIM.phase = 1.0; }], ['run 3', { g: 1, gs: 760, speed: 760 }, () => { ANIM.phase = 1.8; }], ['run 4', { g: 1, gs: 760, speed: 760 }, () => { ANIM.phase = 2.6; }], ['sprint', { g: 1, gs: 1100, speed: 1100 }], ['skid', { g: 1, gs: 600, speed: 600, brake: true }], ['slide', { g: 1, gs: 700, speed: 700, mode: 'slide' }],
    ['crouch', { g: 1, gs: 0, mode: 'crouch' }], ['rise', { vy: -600 }], ['fall', { vy: 200 }], ['flail', { vy: 900 }],
    ['flip', { vy: -500 }, a => { ANIM.flip = { t: 0.25, dur: 0.6, turns: 1, dir: 1, face: 1, landing: false }; }], ['backflip', { vy: -500 }, a => { ANIM.flip = { t: 0.2, dur: 0.6, turns: 1, dir: -1, face: 1, landing: false }; }],
    ['wall slide', { vy: 200, sliding: true }], ['hurt', { g: 1, gs: 0 }, a => { ANIM.hurtT = 0.4; }], ['teeter', { g: 1, gs: 0 }, a => { G.edge = 1; }], ['aiming', { g: 1, gs: 0, gun: 'deagle', aim: -0.5 }],
  ];
  const z = G.galZ || 1, cols = Math.min(6, Math.max(2, Math.floor(W / (200 * z)))), cw = W / cols, ch = 200 * z;
  states.forEach(([name, o, pre], i) => {
    const cx = (i % cols) * cw + cw / 2, cy = Math.floor(i / cols) * ch + 140 * z;
    G.edge = 0; G.demo = false; animReset(); ANIM.idle = 0;
    const P = Object.assign({ x: cx, y: cy, vx: 0, vy: 0, g: null, gs: 0, mode: 'run', face: 1, ang: 0, nx: 0, ny: -1, dist: 0, speed: 0, aim: 0, gun: null, inv: 0, squish: 0, wall: { side: -1 } }, o);
    if (P.g) P.g = { seg: 0, s: 0 };
    const fake = { P, state: 'play', follow: () => (G.edge ? 'end' : 0) };
    for (let k = 0; k < 90; k++) { if (pre) { pre(); if (ANIM.phase !== undefined && name.startsWith('run')) ANIM.phase -= (4 + P.speed / 55) / 60; } P.dist += P.gs / 60; if (ANIM.flip) ANIM.flip.t = Math.min(ANIM.flip.t, 0.28); animUpdate(1 / 60, fake, false); }
    ctx.fillStyle = 'rgba(28,18,38,.15)'; ctx.fillRect(cx - 70, cy + 16 * VIS, 140, 3);
    ctx.save(); ctx.translate(cx, cy); ctx.rotate(ANIM.rot); ctx.translate(0, 16); ctx.scale(VIS * (G.galZ || 1), VIS * (G.galZ || 1)); ctx.translate(0, -16);
    drawBot(ctx, animPose(fake)); ctx.restore();
    ctx.fillStyle = INK; ctx.font = '600 15px Fredoka, sans-serif'; ctx.textAlign = 'center'; ctx.fillText(name, cx, cy + 50); ctx.textAlign = 'left';
  });
  G.edge = 0;
}
