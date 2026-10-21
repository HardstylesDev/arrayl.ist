/* advanced.smash core (forked from stack.smash): physics, rules and the level builder.
   No DOM in here, so the same file also runs in node (see tools/solve.js).
   Everything is published on one global: StackSmash. */
(function (root) {
"use strict";
/* =====================================================================
   CORE: physics + rules
   World units are metres, y points up, ground surface is y = 0.
   ===================================================================== */
const PL = root.planck, V = PL.Vec2;
const GRAVITY = 10, DT = 1 / 60;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

// block materials. T = energy (joules) a 0.7 m^2 block can absorb before it breaks
const MATS = {
  wood:  { dens: 0.8, fric: 0.6,  rest: 0.08, T: 48,  pts: 500 },
  stone: { dens: 2.0, fric: 0.7,  rest: 0.04, T: 240, pts: 800 },
  glass: { dens: 0.5, fric: 0.35, rest: 0.10, T: 15,  pts: 300 },
  tnt:   { dens: 0.9, fric: 0.5,  rest: 0.10, T: 45,  pts: 1000 },
};
const BUGS = { small: { r: 0.38, T: 2, pts: 2500 }, med: { r: 0.52, T: 3, pts: 5000 }, king: { r: 0.85, T: 15, pts: 10000 } };
// the slingshot cubes. h = half-size, ability is triggered by tapping in mid-air
const CUBES = {
  cubey:   { name: 'Commit',   h: 0.42, dens: 1.6, color: '#ff5fa2', ability: null,    tip: 'A plain commit. Reliable.' },
  zippy:   { name: 'Hotfix',   h: 0.36, dens: 1.6, color: '#ffd23f', ability: 'dash',  tip: 'Tap in mid-air to ship it faster.' },
  splitty: { name: 'Fork',      h: 0.40, dens: 1.4, color: '#3ec1ff', ability: 'split', tip: 'Tap in mid-air to split into three.' },
  boomy:   { name: 'Force Push', h: 0.42, dens: 2.0, color: '#4b4b63', ability: 'boom', tip: 'Explodes after impact. Tap to detonate early.' },
  dropper: { name: 'Rollback',  h: 0.42, dens: 1.2, color: '#f2f2ff', ability: 'drop', tip: 'Tap in mid-air to drop a bomb straight down.' },
  chonk:   { name: 'node_modules', h: 0.68, dens: 2.2, color: '#2ee6a6', ability: 'slam', tip: 'Heavy! Tap to slam straight down.' },
  // the elemental three: they burst when they hit something (or when you tap), with no blast of their own
  flamey:  { name: 'Flame War',  h: 0.40, dens: 1.4, color: '#ff7a2e', ability: 'fire', tip: 'Bursts into flames on impact (or tap): all wood nearby catches fire.' },
  icey:    { name: 'Code Freeze', h: 0.40, dens: 1.4, color: '#9fe6ff', ability: 'ice', tip: 'Shatters into frost on impact (or tap): frozen blocks turn as brittle as glass.' },
  holey:   { name: '/dev/null',  h: 0.42, dens: 1.8, color: '#3a1d6e', ability: 'hole', tip: 'Tap (or hit something) to open a black hole that pulls everything in.' },
};
// the elemental bursts: how far they reach, and how long a black hole pulls
const ELEMENT = { fireR: 3.4, iceR: 3.4, holeR: 5.2, holeT: 2.4, holePull: 34, burnRate: 0.42, spreadT: 0.6 };
const LAUNCH_K = 11.5, MAX_PULL = 2.5;
const ELEM = { fire: 1, ice: 1, hole: 1 };

function octagon(h, c) {
  const a = h, b = h - c;
  return [V(b, -a), V(a, -b), V(a, b), V(b, a), V(-b, a), V(-a, b), V(-a, -b), V(-b, -a)];
}

class Sim {
  constructor(level, opts = {}) {
    this.level = level;
    // some worlds (Zero Gravity) set their own gravity; everything else falls at the usual 10 m/s²
    this.g = level.gravity || GRAVITY;
    this.world = new PL.World({ gravity: V(0, -this.g), allowSleep: true });
    this.t = 0; this.score = 0; this.events = [];
    this.statics = []; this.blocks = []; this.bugs = []; this.cubes = []; this.eggs = []; this.dead = []; this.holes = [];
    this.queue = level.cubes.slice();
    this.shots = 0; this.state = 'loading'; this.damageOn = false;
    this.flyT = 0; this.quietT = 0; this.winT = 0; this.nextId = 1;
    this.sling = level.sling || { x: 0, y: 2.0 };
    this.stats = { blocks: 0, bugs: 0, hits: 0 };
    this._removals = []; this._explosions = [];
    const sc = level.scale || 1;
    // ground + side walls
    const w = level.width || 50;
    this.ground = this.world.createBody({ type: 'static', position: V(w / 2, -6) });
    this.ground.createFixture(new PL.Box(w / 2 + 40, 6), { friction: 0.9, restitution: 0.05 });
    this.walls = this.world.createBody({ type: 'static', position: V(-8, 20) });
    this.walls.createFixture(new PL.Box(1, 30), { friction: 0.2 });
    for (const s of level.statics || []) this.addStatic(s);
    for (const b of level.blocks || []) this.addBlock(b);
    for (const g of level.bugs || []) this.addBug(g);
    this.world.on('pre-solve', c => this.onPre(c));
    // let everything settle without taking damage, then freeze it
    for (let i = 0; i < 200; i++) this.world.step(DT, 8, 3);
    for (let b = this.world.getBodyList(); b; b = b.getNext()) if (b.isDynamic()) { b.setLinearVelocity(V(0, 0)); b.setAngularVelocity(0); }
    for (const e of this.blocks.concat(this.bugs)) e.dmg = 0;
    this.damageOn = true; this.events.length = 0;
    this.loadNext();
  }
  emit(type, d) { d = d || {}; d.type = type; d.t = this.t; this.events.push(d); }
  drain() { const e = this.events; this.events = []; return e; }
  get bugsLeft() { let n = 0; for (const b of this.bugs) if (b.alive) n++; return n; }

  // ---------- building ----------
  polyFor(def) {
    const w = def.w, h = def.h;
    if (def.shape === 'tri') return [V(-w / 2, -h / 2), V(w / 2, -h / 2), V(0, h / 2)];
    if (def.shape === 'rtri') return def.flip ? [V(-w / 2, -h / 2), V(w / 2, -h / 2), V(w / 2, h / 2)] : [V(-w / 2, -h / 2), V(w / 2, -h / 2), V(-w / 2, h / 2)];
    return null;
  }
  addStatic(d) {
    const body = this.world.createBody({ type: 'static', position: V(d.x, d.y), angle: d.a || 0 });
    const poly = this.polyFor(d);
    const shape = poly ? new PL.Polygon(poly) : new PL.Box(d.w / 2, d.h / 2);
    body.createFixture(shape, { friction: 0.8, restitution: 0.05 });
    const e = { kind: 'static', body, def: d, id: this.nextId++ };
    body.setUserData(e); this.statics.push(e);
  }
  addBlock(d) {
    const m = MATS[d.m];
    const body = this.world.createBody({ type: 'dynamic', position: V(d.x, d.y), angle: d.a || 0, linearDamping: 0.1, angularDamping: d.shape === 'circle' ? 4 : 1.5 });
    let shape, area;
    if (d.shape === 'circle') { shape = new PL.Circle(d.r); area = Math.PI * d.r * d.r; }
    else { const poly = this.polyFor(d); shape = poly ? new PL.Polygon(poly) : new PL.Box(d.w / 2, d.h / 2); area = poly ? d.w * d.h / 2 : d.w * d.h; }
    body.createFixture(shape, { density: m.dens, friction: m.fric, restitution: m.rest });
    const T = m.T * clamp(Math.sqrt(area / 0.7), 0.55, 2.4);
    const e = { kind: 'block', body, def: d, mat: d.m, T, dmg: 0, alive: true, pts: m.pts, id: this.nextId++, area };
    body.setUserData(e); this.blocks.push(e); return e;
  }
  addBug(d) {
    const def = BUGS[d.k || 'med'], r = d.r || def.r;
    const body = this.world.createBody({ type: 'dynamic', position: V(d.x, d.y), angularDamping: 0.6 });
    body.createFixture(new PL.Circle(r), { density: 0.45, friction: 0.6, restitution: 0.1 });
    const e = { kind: 'bug', body, def: d, size: d.k || 'med', r, T: def.T, dmg: 0, alive: true, pts: def.pts, id: this.nextId++ };
    body.setUserData(e); this.bugs.push(e); return e;
  }
  spawnCube(type, x, y, vx, vy, opts = {}) {
    const def = CUBES[type], h = (opts.h || def.h);
    const body = this.world.createBody({ type: 'dynamic', position: V(x, y), bullet: true, angularDamping: 1.1 });
    body.createFixture(new PL.Circle(h * 1.04), { density: (opts.dens || def.dens) * 0.95, friction: 0.6, restitution: 0.22 });
    body.setLinearVelocity(V(vx, vy)); body.setAngularVelocity(opts.spin !== undefined ? opts.spin : -vx * 0.15);
    const e = { kind: 'cube', type, body, def, h, alive: true, used: !!opts.child, hasHit: false, fuse: -1, main: !opts.child, id: this.nextId++, age: 0 };
    body.setUserData(e); this.cubes.push(e); return e;
  }

  // ---------- damage ----------
  onPre(contact) {
    if (!this.damageOn) return;
    const A = contact.getFixtureA().getBody().getUserData(), B = contact.getFixtureB().getBody().getUserData();
    const bA = contact.getFixtureA().getBody(), bB = contact.getFixtureB().getBody();
    const wm = contact.getWorldManifold(null);
    if (!wm || !wm.points || !wm.points[0]) return;
    const p = wm.points[0], n = wm.normal;
    const va = bA.getLinearVelocityFromWorldPoint(p), vb = bB.getLinearVelocityFromWorldPoint(p);
    const vn = -((vb.x - va.x) * n.x + (vb.y - va.y) * n.y);     // > 0 when the bodies approach each other
    for (const E of [A, B]) if (E && E.kind === 'cube' && !E.hasHit) E.hasHit = true;
    if (A && A.kind === 'cube' && A.fuse < 0 && A.def.ability === 'boom' && vn > 1.5) A.fuse = 1.1;
    if (B && B.kind === 'cube' && B.fuse < 0 && B.def.ability === 'boom' && vn > 1.5) B.fuse = 1.1;
    // fire, ice and the black hole go off the moment they hit something (unless you already used them)
    for (const E of [A, B]) if (E && E.kind === 'cube' && !E.used && E.fuse < 0 && ELEM[E.def.ability] && vn > 0.8) E.fuse = 0.02;
    for (const E of [A, B]) if (E && E.kind === 'egg' && !E.boom && vn > 1.2) E.boom = true;
    if (vn < 1.8) return;
    const mA = bA.isDynamic() ? bA.getMass() : 1e6, mB = bB.isDynamic() ? bB.getMass() : 1e6;
    const mu = mA * mB / (mA + mB);
    const gen = 0.5 * mu * Math.max(0, vn * vn - 2.6 * 2.6);             // energy lost in the collision (blocks, cubes)
    // bugs are squashed by the full punch of whatever hits them: a heavy block or a fast cube kills them,
    // a feather-light plank barely tickles. Falling onto the ground uses their own weight.
    const bugE = (mine, other) => 0.5 * (other < 1e5 ? Math.min(other, 6) : mine) * Math.max(0, vn * vn - 1.8 * 1.8) * 1.15;
    const EA = A && A.kind === 'bug' ? bugE(mA, mB) : gen, EB = B && B.kind === 'bug' ? bugE(mB, mA) : gen;
    if (EA <= 0 && EB <= 0) return;
    this.hurt(A, EA, p, B); this.hurt(B, EB, p, A);
    const E = Math.max(gen, EA, EB);
    if (E > 6) this.emit('hit', { x: p.x, y: p.y, e: E, a: A && (A.mat || A.kind), b: B && (B.mat || B.kind) });
  }
  hurt(e, E, p, other) {
    if (!e || !e.alive || e.T === undefined) return;
    const dealt = E * (other && other.kind === 'cube' ? 1.0 : 0.85);
    const before = e.dmg;
    e.dmg += dealt; e.hitT = this.t;              // the renderer squashes whatever was just hit
    const ratio = Math.min(1, e.dmg / e.T);
    const chip = Math.round((ratio - Math.min(1, before / e.T)) * 100) * 10;
    if (chip >= 30 && this.damageOn) { this.score += chip; this.emit('chip', { x: p.x, y: p.y, pts: chip }); }
    if (e.dmg >= e.T) this.kill(e);
  }
  kill(e) {
    if (!e.alive) return;
    e.alive = false; this._removals.push(e);
    const pos = e.body.getPosition();
    this.score += e.pts;
    if (e.kind === 'bug') { this.stats.bugs++; this.emit('bugdie', { x: pos.x, y: pos.y, size: e.size, pts: e.pts, r: e.r }); }
    else {
      this.stats.blocks++;
      this.emit('break', { x: pos.x, y: pos.y, mat: e.mat, pts: e.pts, w: e.def.w, h: e.def.h, r: e.def.r, a: e.body.getAngle(), id: e.id });
      if (e.mat === 'tnt') this._explosions.push({ x: pos.x, y: pos.y, R: 4.2, power: 7.5, energy: 620, big: true });
    }
  }
  explode(x, y, R, power, energy, big) {
    this.emit('boom', { x, y, R, big: !!big });
    const all = this.blocks.concat(this.bugs, this.cubes, this.eggs);
    for (const e of all) {
      if (!e.alive) continue;
      const c = e.body.getWorldCenter(), dx = c.x - x, dy = c.y - y, d = Math.hypot(dx, dy);
      if (d > R) continue;
      const f = 1 - d / R, nx = d > 1e-4 ? dx / d : 0, ny = d > 1e-4 ? dy / d : 1;
      const m = e.body.getMass();
      e.body.applyLinearImpulse(V(nx * power * f * Math.pow(m, 0.75) * 1.6, (ny * power * f + 0.35 * power * f) * Math.pow(m, 0.75) * 1.6), c, true);
      if (e.T !== undefined) this.hurt(e, energy * f * f + energy * 0.1 * f, c, null);
    }
  }

  // ---------- flow ----------
  loadNext() { this.state = 'aim'; this.flyT = 0; this.quietT = 0; this.emit('load', { cube: this.queue[0] }); }
  launch(px, py, vx, vy) {
    if (this.state !== 'aim' || !this.queue.length) return false;
    const type = this.queue.shift();
    const c = this.spawnCube(type, px, py, vx, vy);
    this.shots++; this.state = 'flying'; this.flyT = 0; this.quietT = 0;
    this.emit('launch', { x: px, y: py, vx, vy, cube: type });
    return c;
  }
  tap() {
    if (this.state !== 'flying') return false;
    for (const c of this.cubes) {
      if (!c.alive || c.used || !c.main) continue;
      const ab = c.def.ability; if (!ab) continue;
      if (c.hasHit && ab !== 'boom') continue;
      c.used = true; this.ability(c, ab); return true;
    }
    return false;
  }
  ability(c, ab) {
    const p = c.body.getPosition(), v = c.body.getLinearVelocity();
    if (ab === 'dash') {
      const sp = Math.hypot(v.x, v.y), k = Math.min(2.3, 38 / Math.max(sp, 1));
      c.body.setLinearVelocity(V(v.x * k, v.y * k)); this.emit('dash', { x: p.x, y: p.y, vx: v.x, vy: v.y });
    } else if (ab === 'split') {
      const sp = Math.hypot(v.x, v.y), ang = Math.atan2(v.y, v.x);
      this.removeCube(c, true);
      for (const da of [-0.26, 0, 0.26]) {
        const a = ang + da;
        this.spawnCube(c.type, p.x + Math.cos(a) * 0.1, p.y + Math.sin(a) * 0.1, Math.cos(a) * sp, Math.sin(a) * sp, { child: true, h: c.h * 0.68, dens: c.def.dens * 1.15, spin: -v.x * 0.2 });
      }
      this.emit('split', { x: p.x, y: p.y });
    } else if (ab === 'boom') {
      this.detonateCube(c);
    } else if (ab === 'drop') {
      const egg = this.world.createBody({ type: 'dynamic', position: V(p.x, p.y - 0.5), bullet: true });
      egg.createFixture(new PL.Circle(0.26), { density: 3, friction: 0.5, restitution: 0.05 });
      egg.setLinearVelocity(V(v.x * 0.15, -13));
      const e = { kind: 'egg', body: egg, alive: true, boom: false, id: this.nextId++, age: 0 };
      egg.setUserData(e); this.eggs.push(e);
      c.body.setLinearVelocity(V(v.x * 1.25 + 1.5, Math.max(v.y, 0) + 9));
      this.emit('drop', { x: p.x, y: p.y });
    } else if (ab === 'slam') {
      c.body.setLinearVelocity(V(v.x * 0.2, -31)); this.emit('slam', { x: p.x, y: p.y });
    } else if (ELEM[ab]) this.elemental(c, ab);
  }
  // ---------- the elemental three ----------
  elemental(c, ab) {
    if (!c.alive) return;
    const p = c.body.getPosition(), x = p.x, y = p.y;
    c.used = true; this.removeCube(c, true);
    if (ab === 'fire') {
      this.emit('fireburst', { x, y, R: ELEMENT.fireR });
      for (const e of this.blocks) if (e.alive && this.near(e, x, y, ELEMENT.fireR)) this.ignite(e);
      for (const b of this.bugs) if (b.alive && this.near(b, x, y, ELEMENT.fireR * 0.6)) this.hurt(b, b.T * 0.4, b.body.getPosition(), null);
    } else if (ab === 'ice') {
      this.emit('iceburst', { x, y, R: ELEMENT.iceR });
      for (const e of this.blocks.concat(this.bugs)) if (e.alive && this.near(e, x, y, ELEMENT.iceR)) this.freeze(e);
    } else {
      this.holes.push({ x, y, t: ELEMENT.holeT, R: ELEMENT.holeR, max: ELEMENT.holeT });
      this.emit('holeopen', { x, y, R: ELEMENT.holeR });
    }
  }
  near(e, x, y, R) { const c = e.body.getWorldCenter(); return Math.hypot(c.x - x, c.y - y) <= R + (e.def.w ? Math.max(e.def.w, e.def.h) / 2 : e.r || e.def.r || 0.4); }
  ignite(e) {
    if (!e.alive || e.burn || e.kind !== 'block') return;
    if (e.frozen) { this.thaw(e); return; }                       // fire just melts the frost
    if (e.mat === 'tnt') { e.burn = { t: 0, fuse: 0.8 }; this.emit('ignite', { id: e.id, x: e.body.getPosition().x, y: e.body.getPosition().y, mat: e.mat }); return; }
    if (e.mat !== 'wood') return;
    e.burn = { t: 0, spread: ELEMENT.spreadT }; const p = e.body.getPosition();
    this.emit('ignite', { id: e.id, x: p.x, y: p.y, mat: e.mat });
  }
  freeze(e) {
    if (!e.alive || e.frozen) return;
    e.burn = null; e.frozen = true;
    // frozen things go brittle: stone and wood break about as easily as glass, bugs crack under a tap
    const glassT = 15 * Math.max(0.55, Math.min(2.4, Math.sqrt((e.area || 0.7) / 0.7)));
    e.T = e.kind === 'bug' ? e.T * 0.35 : e.mat === 'glass' ? e.T * 0.8 : Math.min(e.T, glassT * 1.4);
    for (let f = e.body.getFixtureList(); f; f = f.getNext()) f.setFriction(0.08);
    const p = e.body.getPosition(); this.emit('freeze', { id: e.id, x: p.x, y: p.y, kind: e.kind });
    if (e.dmg >= e.T) this.kill(e);
  }
  thaw(e) { e.frozen = false; this.emit('thaw', { id: e.id }); }
  elementStep() {
    // burning wood eats itself away and lights the wood it touches; bugs touching it get singed
    for (const e of this.blocks) {
      if (!e.alive || !e.burn) continue;
      const b = e.burn; b.t += DT;
      if (b.fuse !== undefined) { b.fuse -= DT; if (b.fuse <= 0) this.kill(e); continue; }
      e.dmg += e.T * ELEMENT.burnRate * DT;
      if ((b.spread -= DT) <= 0) {
        b.spread = ELEMENT.spreadT;
        for (let ce = e.body.getContactList(); ce; ce = ce.next) {
          if (!ce.contact.isTouching()) continue; const o = ce.other.getUserData(); if (!o || !o.alive) continue;
          if (o.kind === 'block') this.ignite(o); else if (o.kind === 'bug') this.hurt(o, o.T * 0.35 + 0.4, o.body.getPosition(), null);
        }
      }
      if (e.dmg >= e.T) this.kill(e);
    }
    // black holes: everything nearby is pulled to the middle, and whatever reaches it is crushed
    for (const h of this.holes) {
      h.t -= DT;
      for (const e of this.blocks.concat(this.bugs, this.cubes, this.eggs)) {
        if (!e.alive) continue;
        const c = e.body.getWorldCenter(), dx = h.x - c.x, dy = h.y - c.y, d = Math.hypot(dx, dy);
        if (d > h.R || d < 1e-3) continue;
        const m = e.body.getMass(), k = ELEMENT.holePull * (1 - d / h.R * 0.7);
        e.body.applyForceToCenter(V(dx / d * k * m, dy / d * k * m + m * this.g * 0.6), true);
        if (d < 1.1 && e.T !== undefined) { e.dmg += (e.kind === 'bug' ? e.T * 0.9 : e.T * 0.35) * DT; if (e.dmg >= e.T) this.kill(e); }
      }
      if (h.t <= 0) this.emit('holeclose', { x: h.x, y: h.y });
    }
    if (this.holes.length) this.holes = this.holes.filter(h => h.t > 0);
  }
  detonateCube(c) {
    const p = c.body.getPosition();
    this.removeCube(c, false);
    this._explosions.push({ x: p.x, y: p.y, R: 3.9, power: 8, energy: 560, big: true });
  }
  removeCube(c, silent) {
    if (!c.alive) return; c.alive = false; this._removals.push(c);
    if (!silent) this.emit('cubegone', { x: c.body.getPosition().x, y: c.body.getPosition().y, cube: c.type });
  }

  step() {
    this.world.step(DT, 8, 3); this.t += DT;
    for (const c of this.cubes) if (c.alive) {
      c.age += DT;
      // rolling resistance only while touching something; after a bounce the cube flies freely again
      if (c.hasHit) {
        let touching = false;
        for (let ce = c.body.getContactList(); ce; ce = ce.next) if (ce.contact.isTouching()) { touching = true; break; }
        if (touching !== c.grounded) { c.grounded = touching; c.body.setLinearDamping(touching ? 1.4 : 0); c.body.setAngularDamping(touching ? 5 : 1.1); }
      }
      if (c.fuse >= 0) { c.fuse -= DT; if (c.fuse < 0) { if (ELEM[c.def.ability]) this.elemental(c, c.def.ability); else { c.used = true; this.detonateCube(c); } } }
    }
    for (const e of this.eggs) if (e.alive) {
      e.age += DT;
      if (e.boom) { const p = e.body.getPosition(); e.alive = false; this._removals.push(e); this._explosions.push({ x: p.x, y: p.y, R: 2.6, power: 6, energy: 300, big: false }); }
    }
    // things that fall out of the world
    for (const e of this.blocks.concat(this.bugs, this.cubes, this.eggs)) if (e.alive) {
      const p = e.body.getPosition();
      if (p.y < -12 || p.x > (this.level.width || 50) + 30 || p.x < -14) {
        if (e.kind === 'bug') this.kill(e); else { e.alive = false; this._removals.push(e); }
      }
    }
    this.elementStep();
    this.flush();
    this.flow();
  }
  flush() {
    for (let guard = 0; guard < 6 && (this._explosions.length || this._removals.length); guard++) {
      const ex = this._explosions; this._explosions = [];
      for (const x of ex) this.explode(x.x, x.y, x.R, x.power, x.energy, x.big);
      const rm = this._removals; this._removals = [];
      for (const e of rm) { try { this.world.destroyBody(e.body); } catch (err) { /* already gone */ } e.gone = true; }
    }
    if (this.dead.length > 400) this.dead.length = 0;
    this.blocks = this.blocks.filter(e => e.alive); this.cubes = this.cubes.filter(e => e.alive); this.eggs = this.eggs.filter(e => e.alive);
  }
  activity() {
    let m = 0;
    for (const e of this.blocks.concat(this.bugs, this.cubes, this.eggs)) {
      if (!e.alive || !e.body.isAwake()) continue;
      const v = e.body.getLinearVelocity(); m = Math.max(m, Math.hypot(v.x, v.y) + Math.abs(e.body.getAngularVelocity()) * 0.25);
    }
    return m;
  }
  flow() {
    if (this.state === 'won' || this.state === 'lost') return;
    if (this.state === 'flying' || this.state === 'winning') {
      this.flyT += DT;
      const quiet = this.activity() < 0.7 && this.flyT > 0.8 && !this.holes.length && !this.blocks.some(e => e.alive && e.burn);
      this.quietT = quiet ? this.quietT + DT : 0;
    }
    if (this.state === 'flying' && this.bugsLeft === 0) { this.state = 'winning'; this.winT = 0; this.emit('allbugs'); }
    if (this.state === 'winning') {
      this.winT += DT;
      if (this.winT > 1.6 && (this.quietT > 0.5 || this.winT > 4)) this.finish(true);
      return;
    }
    if (this.state === 'flying' && (this.quietT > 0.5 || this.flyT > 12)) {
      for (const c of this.cubes) if (c.alive) this.removeCube(c, false);
      for (const e of this.eggs) if (e.alive) { e.alive = false; this._removals.push(e); }
      this.flush();
      if (this.bugsLeft === 0) this.finish(true);
      else if (this.queue.length) this.loadNext();
      else this.finish(false);
    }
  }
  finish(win) {
    this.state = win ? 'won' : 'lost';
    if (win) { this.bonus = this.queue.length * 10000; this.total = this.score + this.bonus; }
    else this.total = this.score;
    this.emit(win ? 'won' : 'lost', { total: this.total, bonus: this.bonus || 0 });
  }
  run(seconds) { const n = Math.round(seconds / DT); for (let i = 0; i < n; i++) this.step(); }
}

/* =====================================================================
   LEVELS: a tiny builder + the world registry.
   Level files in js/levels/ call StackSmash.world(meta, [levels]).
   Builder positions use (x = centre, yb = bottom edge); every helper returns the top edge.
   ===================================================================== */
class LB {
  constructor() { this.blocks = []; this.bugs = []; this.statics = []; }
  box(m, x, yb, w, h, a = 0) { this.blocks.push({ m, shape: 'box', x, y: yb + h / 2, w, h, a }); return yb + h; }
  post(m, x, yb, h = 1.2, w = 0.3) { return this.box(m, x, yb, w, h); }
  beam(m, x, yb, w = 2.4, h = 0.3) { return this.box(m, x, yb, w, h); }
  tri(m, x, yb, w = 2, h = 0.8) { this.blocks.push({ m, shape: 'tri', x, y: yb + h / 2, w, h, a: 0 }); return yb + h; }
  ball(m, x, yb, r = 0.5) { this.blocks.push({ m, shape: 'circle', x, y: yb + r, r }); return yb + 2 * r; }
  bug(x, yb, k = 'med') { this.bugs.push({ x, y: yb + BUGS[k].r + 0.01, k }); return yb + 2 * BUGS[k].r; }
  tnt(x, yb, s = 0.7) { return this.box('tnt', x, yb, s, s); }
  // solid ground platform (draws down to the ground)
  hill(x, top, w, kind = 'dirt') { this.statics.push({ shape: 'box', x, y: top / 2, w, h: top, kind }); return top; }
  // floating platform
  float(x, yb, w, h = 0.8, kind = 'cloud') { this.statics.push({ shape: 'box', x, y: yb + h / 2, w, h, kind, float: true }); return yb + h; }
  // static slope: rising to the right (flip=true) or to the left
  slope(x, top, w, flip, kind = 'dirt') { this.statics.push({ shape: 'rtri', x, y: top / 2, w, h: top, flip: !!flip, kind }); return top; }
  // ---- composites ----
  house(x, yb, o = {}) {
    const { post = 'wood', beam = 'wood', w = 2.4, h = 1.2 } = o, px = w / 2 - 0.15;
    this.post(post, x - px, yb, h); this.post(post, x + px, yb, h);
    return this.beam(beam, x, yb + h, w);
  }
  tower(m, x, yb, n, w = 0.8, h = 0.8) { let y = yb; for (let i = 0; i < n; i++) y = this.box(m, x, y, w, h); return y; }
  pyramid(m, x, yb, rows, s = 0.8) {
    let y = yb;
    for (let r = 0; r < rows; r++) { const n = rows - r; for (let i = 0; i < n; i++) this.box(m, x + (i - (n - 1) / 2) * s, y, s, s); y += s; }
    return y;
  }
  done(meta) { return Object.assign({ blocks: this.blocks, bugs: this.bugs, statics: this.statics, width: 50, sling: { x: 0, y: 2.2 } }, meta); }
}

const WORLDS = [], LEVELS = [];
// Register a world and its levels. Level ids are their position in the whole list (1, 2, 3, ...)
// and saved progress is keyed by id, so only ever ADD worlds at the end, never insert or reorder.
//   meta:   { name, sub, theme, mapSky: [top, bottom] }
//   levels: [{ name, hint, cubes, stars: [2-star, 3-star], par, width?, build(b) { ... } }]
//           build() can be replaced by plain arrays { blocks, bugs, statics } (that is what the level editor exports)
function world(meta, levels) {
  const wi = WORLDS.length;
  WORLDS.push(Object.assign({ index: wi }, meta));
  levels.forEach((d, k) => {
    const b = new LB(); if (d.build) d.build(b);
    const meta2 = Object.assign({}, d); delete meta2.build;
    const l = b.done(Object.assign({ id: LEVELS.length + 1, world: wi, theme: meta.theme, boss: k === levels.length - 1 }, meta.gravity ? { gravity: meta.gravity } : {}, meta2));
    if (!Array.isArray(l.stars)) {
      if (typeof console !== 'undefined') console.warn(`stack.smash: level ${l.id} "${l.name}" has no star thresholds yet (run tools/solve.js)`);
      l.stars = [Infinity, Infinity];
    }
    LEVELS.push(l);
  });
}

root.StackSmash = { PL, V, GRAVITY, DT, clamp, MATS, BUGS, CUBES, ELEMENT, LAUNCH_K, MAX_PULL, Sim, LB, WORLDS, LEVELS, world };

})(typeof window !== 'undefined' ? window : globalThis);
