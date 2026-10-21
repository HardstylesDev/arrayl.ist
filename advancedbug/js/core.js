/* advanced.bug engine: the tracks, bugs and their pop chains, robots and every attack kind, aiming, aircraft, summons,
   ability zones, buffs and brews, walls and tunnels, rounds and cash. No DOM: tools/sim.js runs the same engine in node. Published as the global DB. */
(function (root) {
"use strict";
const { BUGS, RBE, LADDER, FORTIFIABLE, round: roundOf, popCash, roundBonus, freeplay } = root.DBBugs;
const { BY_ID } = root.DBTowers;
const { MAPS, DIFFS, W, H, PATH_W } = root.DBMaps;
const TAU = Math.PI * 2, BASE_SPEED = 62, SELL = 0.7, REGROW_T = 3;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
// attacks that need a clear line to their target (walls block them); lobs, auras and track spikes don't care
const LOS_KINDS = { shot: 1, hitscan: 1, beam: 1, line: 1, cone: 1 };
const dist2 = (ax, ay, bx, by) => (ax - bx) * (ax - bx) + (ay - by) * (ay - by);
const angDiff = (a, b) => { let d = a - b; while (d > Math.PI) d -= TAU; while (d < -Math.PI) d += TAU; return d; };

/* ---------------- the track ---------------- */
function buildPath(pts) {
  const P = [], L = [0];
  for (let i = 0; i < pts.length - 1; i++) {
    const [x0, y0] = pts[i], [x1, y1] = pts[i + 1], n = Math.max(1, Math.ceil(Math.hypot(x1 - x0, y1 - y0) / 6));
    for (let k = 0; k < n; k++) P.push([x0 + (x1 - x0) * k / n, y0 + (y1 - y0) * k / n]);
  }
  P.push(pts[pts.length - 1]);
  for (let i = 1; i < P.length; i++) L.push(L[i - 1] + Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]));
  const ctrlS = [0]; for (let i = 1; i < pts.length; i++) ctrlS.push(ctrlS[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
  return { pts: P, len: L, total: L[L.length - 1], ctrl: pts, ctrlS };
}
function posAt(path, s) {
  const L = path.len; s = clamp(s, 0, path.total);
  let lo = 0, hi = L.length - 1; while (hi - lo > 1) { const m = (lo + hi) >> 1; if (L[m] <= s) lo = m; else hi = m; }
  const k = (s - L[lo]) / Math.max(1e-6, L[hi] - L[lo]), a = path.pts[lo], b = path.pts[hi];
  return { x: a[0] + (b[0] - a[0]) * k, y: a[1] + (b[1] - a[1]) * k, ang: Math.atan2(b[1] - a[1], b[0] - a[0]) };
}
function distToPath(path, x, y) {
  let best = 1e9; const c = path.ctrl;
  for (let i = 0; i < c.length - 1; i++) {
    const [ax, ay] = c[i], [bx, by] = c[i + 1], dx = bx - ax, dy = by - ay, l2 = dx * dx + dy * dy;
    const t = clamp(((x - ax) * dx + (y - ay) * dy) / (l2 || 1), 0, 1), d = Math.hypot(x - (ax + dx * t), y - (ay + dy * t));
    if (d < best) best = d;
  }
  return best;
}
// walls: thick line segments. They block building and line of sight (lobbed shells and anything flying go over them)
const WALL_W = 18;
function segDist(x, y, w) { const [ax, ay, bx, by] = w, dx = bx - ax, dy = by - ay, l2 = dx * dx + dy * dy, t = clamp(((x - ax) * dx + (y - ay) * dy) / (l2 || 1), 0, 1); return Math.hypot(x - (ax + dx * t), y - (ay + dy * t)); }
// where segment p0-p1 first crosses wall w (as a fraction of p0-p1), or -1
function segCross(x0, y0, x1, y1, w) {
  const [ax, ay, bx, by] = w, rx = x1 - x0, ry = y1 - y0, sx = bx - ax, sy = by - ay, den = rx * sy - ry * sx;
  if (Math.abs(den) < 1e-9) return -1;
  const t = ((ax - x0) * sy - (ay - y0) * sx) / den, u = ((ax - x0) * ry - (ay - y0) * rx) / den;
  return t >= 0 && t <= 1 && u >= -0.02 && u <= 1.02 ? t : -1;
}
function inPoly(poly, x, y) { let inside = false; for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) { const [xi, yi] = poly[i], [xj, yj] = poly[j]; if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) inside = !inside; } return inside; }

/* ---------------- tower stats: base + bought upgrades ---------------- */
const MULT = { rate: 1, speed: 1, life: 1 };
function clone(o) { return JSON.parse(JSON.stringify(o)); }
function applyEff(st, eff) {
  for (const [k, v] of Object.entries(eff)) {
    if (k === 'on' || k === 'all') continue;
    if (k === 'range') { st.range += v; continue; }
    if (k === 'camo') { st.camo = st.camo || v; continue; }
    if (k === 'income' || k === 'units') { st[k] = (st[k] || 0) + v; continue; }
    if (k === 'add') { st.attacks.push(clone(v)); continue; }
    if (k === 'ability') { st.ability = Object.assign({}, st.ability || {}, clone(v)); continue; }
    if (k === 'buff') { st.buff = st.buff || {}; for (const [bk, bv] of Object.entries(v)) st.buff[bk] = typeof bv === 'number' ? (bk === 'rate' ? (st.buff[bk] || 1) * bv : (st.buff[bk] || 0) + bv) : bv; continue; }
    if (k === 'tight' || k === 'weakenBlimps' || k === 'pet') { st[k] = clone(v); continue; }
    const targets = eff.all ? st.attacks : st.attacks.filter(a => a.id === (eff.on || 'main'));
    for (const a of targets) {
      if (k in MULT) a[k] = (a[k] || 1) * v;
      else if (typeof v === 'number') a[k] = (a[k] || 0) + v;
      else a[k] = clone(v);
    }
  }
}
function towerStats(def, up) {
  const st = { range: def.range, camo: !!def.camo, attacks: clone(def.attacks), income: def.income || 0, units: 0, buff: def.buff ? clone(def.buff) : null, ability: null, pet: null };
  for (let p = 0; p < 3; p++) for (let t = 0; t < up[p]; t++) applyEff(st, def.paths[p][t].eff);
  return st;
}
// two paths at most, and only one of them past tier 2
function canCrosspath(up, p) {
  if (up[p] >= 5) return false;
  const u = up.slice(); u[p]++;
  return u.filter(x => x > 0).length <= 2 && u.filter(x => x > 2).length <= 1;
}

/* =====================================================================
   THE GAME
   ===================================================================== */
class Game {
  constructor(mapId, diffId, opts = {}) {
    this.map = MAPS.find(m => m.id === mapId) || MAPS[0]; this.diffId = diffId; this.diff = DIFFS[diffId] || DIFFS.medium;
    this.paths = (this.map.paths || [this.map.path]).map(buildPath); this.path = this.paths[0];
    this.walls = this.map.walls || [];
    // tunnels: stretches of a track (between two of its control points) where bugs are out of reach
    this.tunnels = (this.map.tunnels || []).map(tn => { const P = this.paths[tn.p || 0]; return { p: tn.p || 0, a: P.ctrlS[tn.from], b: P.ctrlS[tn.to] }; });
    this.cash = this.diff.cash + (this.map.bonus || 0); this.lives = this.diff.lives; this.round = 0;   // rounds finished
    this.bugs = []; this.towers = []; this.projs = []; this.lobs = []; this.piles = []; this.runners = []; this.sentries = [];
    this.frenzies = []; this.summons = []; this.zones = []; this.slowAll = [];
    this.queue = []; this.waveT = 0; this.wave = false; this.events = []; this.t = 0; this.nid = 1; this.over = null; this.won = false;
    this.stats = { pops: 0, leaked: 0 }; this.rnd = opts.rnd || Math.random; this.grid = new Map();
  }
  emit(e) { if (this.events.length < 3000) this.events.push(e); }
  drain() { const e = this.events; this.events = []; return e; }

  /* ---------------- placing, aiming, upgrading, selling ---------------- */
  inWater(x, y) { return (this.map.water || []).some(p => inPoly(p, x, y)); }
  towerR(def) { return def.fly ? 24 : 20; }
  placeError(defId, x, y) {
    const def = BY_ID[defId], r = this.towerR(def);
    if (x < r || y < r || x > W - r || y > H - r) return 'Off the map';
    if (this.paths.some(P => distToPath(P, x, y) < PATH_W / 2 + r - 6)) return 'Too close to the track';
    for (const w of this.walls) if (segDist(x, y, w) < WALL_W / 2 + r - 4) return 'A wall is in the way';
    for (const t of this.towers) if (Math.hypot(t.x - x, t.y - y) < r + this.towerR(t.def) - 4) return 'Overlaps another bot';
    for (const o of this.map.props || []) if (Math.hypot(o.x - x, o.y - y) < o.r + r - 6) return 'Something is in the way';
    const wet = this.inWater(x, y);
    if (def.water === 'only' && !wet) return 'Needs water';
    if (!def.water && wet) return 'Can\'t swim';
    return '';
  }
  price(base, x, y) { const disc = this.discountAt(x, y); return Math.round(base * this.diff.cost * (1 - disc) / 5) * 5; }
  discountAt(x, y) { let d = 0; for (const t of this.towers) if (t.st.buff && t.st.buff.disc && Math.hypot(t.x - x, t.y - y) <= t.st.range) d = Math.max(d, t.st.buff.disc); return Math.min(0.3, d); }
  newTower(def, x, y) { return { uid: this.nid++, id: def.id, def, x, y, up: [0, 0, 0], spent: 0, target: 'first', pops: 0, cds: {}, ang: -Math.PI / 2, abilityCd: 0, flyA: 0, fx: x, fy: y, bodies: [], aim: null, brew: null, fireT: -9, born: this.t }; }
  // is the straight line between two points clear of walls?
  clear(x0, y0, x1, y1) { for (const w of this.walls) if (segCross(x0, y0, x1, y1, w) >= 0) return false; return true; }
  // how far a ray gets before it hits a wall (len if it never does)
  rayLen(x, y, ang, len) { let best = 1; const x1 = x + Math.cos(ang) * len, y1 = y + Math.sin(ang) * len; for (const w of this.walls) { const k = segCross(x, y, x1, y1, w); if (k >= 0 && k < best) best = k; } return best * len; }
  inTunnel(b) { for (const tn of this.tunnels) if (tn.p === b.pi && b.s > tn.a && b.s < tn.b) return true; return false; }
  // a sensible first aim: the nearest bit of track (patrollers start over their pad)
  defaultAim(t) {
    if (t.def.aim === 'patrol') return { x: t.x, y: t.y };
    let best = null, bd = Infinity;
    for (const P of this.paths) for (let s = 0; s < P.total; s += 10) { const p = posAt(P, s); if (p.x < 0 || p.y < 0 || p.x > W || p.y > H) continue; const d = dist2(p.x, p.y, t.x, t.y); if (d < bd) { bd = d; best = { x: p.x, y: p.y }; } }
    return best || { x: W / 2, y: H / 2 };
  }
  setAim(t, x, y) { if (!t.def.aim) return false; t.aim = { x: clamp(x, 0, W), y: clamp(y, 0, H) }; this.emit({ type: 'aim', x: t.aim.x, y: t.aim.y }); return true; }
  place(defId, x, y) {
    const def = BY_ID[defId], cost = this.price(def.cost, x, y);
    if (this.placeError(defId, x, y) || this.cash < cost) return null;
    this.cash -= cost;
    const t = this.newTower(def, x, y); t.spent = cost; t.st = towerStats(def, t.up);
    if (def.aim) t.aim = this.defaultAim(t);
    this.towers.push(t); this.refreshBuffs(); this.syncPet(t);
    this.emit({ type: 'place', x, y }); return t;
  }
  upgradeCost(t, p) { if (!canCrosspath(t.up, p)) return null; return this.price(t.def.paths[p][t.up[p]].cost, t.x, t.y); }
  upgrade(t, p) {
    const c = this.upgradeCost(t, p); if (c === null || this.cash < c) return false;
    this.cash -= c; t.spent += c; t.up[p]++; t.st = towerStats(t.def, t.up); if (t.st.ability && t.abilityCd <= 0) t.abilityCd = 5;
    this.refreshBuffs(); this.syncPet(t); this.emit({ type: 'upgrade', x: t.x, y: t.y, tier: t.up[p], path: p }); return true;
  }
  sellValue(t) { return Math.round(t.spent * SELL); }
  sell(t) {
    this.cash += this.sellValue(t); this.towers = this.towers.filter(x => x !== t);
    this.summons = this.summons.filter(s => s.owner !== t); this.sentries = this.sentries.filter(s => s.owner !== t); this.frenzies = this.frenzies.filter(f => f.owner !== t);
    this.refreshBuffs(); this.emit({ type: 'sell', x: t.x, y: t.y });
  }
  // a permanent summon (the Dragon Forge dragon) lives as long as its bot has the upgrade
  syncPet(t) {
    const has = this.summons.find(s => s.owner === t && s.pet);
    if (t.st.pet && !has) this.summons.push(this.newSummon(t, t.st.pet, 0, 1, Infinity, true));
    else if (has && t.st.pet) has.attack = t.st.pet.attack;
  }
  // buffs: the strongest of each kind applies, they don't stack
  refreshBuffs() {
    for (const t of this.towers) {
      const b = { rate: 1, dmg: 0, pierce: 0, range: 0, camo: false, normal: false, degrow: false, cash: 0 };
      for (const s of this.towers) {
        if (s === t || !s.st.buff || Math.hypot(s.x - t.x, s.y - t.y) > s.st.range) continue;
        const B = s.st.buff;
        if (B.rate) b.rate = Math.min(b.rate, B.rate); if (B.dmg) b.dmg = Math.max(b.dmg, B.dmg); if (B.pierce) b.pierce = Math.max(b.pierce, B.pierce);
        if (B.range) b.range = Math.max(b.range, B.range); if (B.camo) b.camo = true; if (B.normal) b.normal = true; if (B.degrow) b.degrow = true; if (B.cash) b.cash = Math.max(b.cash, B.cash);
      }
      t.buffs = b;
    }
  }
  range(t) { return t.st.range * (1 + (t.buffs ? t.buffs.range : 0) + (t.brew ? t.brew.range : 0)); }
  seesCamo(t) { return t.st.camo || (t.buffs && t.buffs.camo); }
  frenzied(t) { return this.frenzies.find(f => f.covers(t)) || null; }
  // an attack with every buff and active frenzy folded in
  effAtk(t, a) {
    const e = Object.assign({}, a), b = t.buffs || {}, glue = a.dtype === 'glue';
    e.rate = a.rate * (b.rate || 1); e.dmg = (a.dmg || 0) > 0 ? a.dmg + (b.dmg || 0) : a.dmg; e.pierce = a.pierce + (b.pierce || 0);
    if (b.normal && !glue) e.dtype = 'normal';
    if (b.degrow) e.degrow = true;
    for (const f of this.frenzies) if (f.covers(t)) { e.rate *= f.rate; if (f.dmg) e.dmg += f.dmg; if (f.pierce) e.pierce += f.pierce; if (f.dtype && !glue) e.dtype = f.dtype; }
    if (t.brew && a.kind !== 'brew') { e.rate *= 1 - t.brew.haste; if (e.dmg > 0) e.dmg += t.brew.dmg; e.pierce += t.brew.pierce; }
    e.owner = t; e.cashB = b.cash || 0;
    return e;
  }

  /* ---------------- rounds ---------------- */
  startRound() {
    if (this.wave || this.over) return false;
    const r = this.round + 1, groups = roundOf(r), fp = freeplay(r);
    this.queue = [];
    const np = this.paths.length;
    groups.forEach((g, gi) => { for (let i = 0; i < g.n; i++) this.queue.push({ at: g.at + i * g.gap, t: g.t, camo: !!(g.camo || BUGS[g.t].camo), regrow: !!g.regrow, fort: !!g.fort, fp, pi: (gi + i) % np }); });
    this.queue.sort((a, b) => a.at - b.at);
    this.wave = true; this.waveT = 0; this.emit({ type: 'roundStart', round: r });
    return true;
  }
  endRound() {
    this.wave = false; this.round++;
    let income = roundBonus(this.round);
    for (const t of this.towers) if (t.st.income) { income += t.st.income; this.emit({ type: 'income', x: t.x, y: t.y, amount: t.st.income }); }
    this.cash += income;
    this.piles = this.piles.filter(p => (p.life -= 4) > 0);                // spikes wear out between rounds
    this.emit({ type: 'roundEnd', round: this.round, income });
    if (!this.won && this.round >= this.diff.rounds) { this.won = true; this.emit({ type: 'win' }); }
  }
  spawnBug(t, s, mods, fp, pi) {
    const def = BUGS[t], fort = mods.fort && FORTIFIABLE(t), weak = def.blimp && this.towers.some(x => x.st.weakenBlimps) ? 0.75 : 1;
    let hp = def.hp * (fort ? (t === 'armored' ? 4 : 2) : 1);
    if (def.blimp) hp *= (fp ? fp.hp : 1) * weak;
    const b = { id: this.nid++, t, s, hp, max: hp, camo: !!mods.camo, regrow: mods.regrow ? (mods.regrowMax || t) : null, fort, fp: fp || { hp: 1, speed: 1 },
      stun: 0, slow: null, glue: null, burn: null, virus: null, brittle: 0, regrowT: 0, rev: 0, golden: 0, unstable: null, pi: pi || 0, hid: false, hitT: 0,
      off: (this.rnd() - 0.5) * 10, x: 0, y: 0, dead: false };
    this.bugs.push(b); return b;
  }

  /* ---------------- hitting bugs ---------------- */
  hit(b, a) {
    if (b.dead) return 'miss';
    const def = BUGS[b.t];
    if (a.blimpOnly && !def.blimp) return 'miss';
    if (a.dtype !== 'normal' && a.dtype !== 'glue' && def.immune.includes(a.dtype)) { this.emit({ type: 'deflect', x: b.x, y: b.y }); return 'blocked'; }
    if (a.decamo) b.camo = false;
    if (a.degrow) b.regrow = null;
    // re-gluing or re-burning keeps the acid/fire already working on the bug
    if (a.glue && (!def.blimp || a.glueBlimp)) { b.glue = Object.assign({ acc: b.glue ? b.glue.acc : 0, soak: !!a.soak, owner: a.owner || null }, a.glue); b.glue.left = a.glue.t; }
    if (a.slow && !def.boss) b.slow = { m: a.slow.m, t: a.slow.t, kind: a.dtype === 'cold' ? 'frost' : a.dtype === 'normal' && a.knock ? 'grav' : 'frost' };
    if (a.burn) b.burn = { dps: a.burn.dps, t: a.burn.t, acc: b.burn ? b.burn.acc : 0, owner: a.owner || null };
    if (a.brittle) b.brittle = Math.max(b.brittle, a.brittle);
    if (a.virus) b.virus = Object.assign({ acc: b.virus ? b.virus.acc : 0, jumpT: 1, owner: a.owner || null }, a.virus, { left: a.virus.t });
    if (a.goldify && !def.blimp) b.golden = Math.max(b.golden, a.goldify);
    if (a.unstable && def.blimp) b.unstable = { dmg: a.unstable, owner: a.owner || null };
    b.hitT = 0.12;
    const stun = def.blimp ? (def.boss ? 0 : a.stunBlimp || 0) : (a.stun || 0); if (stun) { if (stun >= b.stun) b.stunKind = a.dtype === 'cold' ? 'ice' : 'daze'; b.stun = Math.max(b.stun, stun); }
    const knock = def.blimp ? (a.knockBlimp || 0) : (a.knock || 0); if (knock) b.s = Math.max(0, b.s - knock);
    if (a.dtype === 'glue' || !a.dmg) return 'hit';
    const d = a.dmg + (def.blimp ? (a.moab || 0) : 0) + (b.t === 'shellback' ? (a.shell || 0) : 0) + (b.fort ? (a.fortb || 0) : 0) + (b.stun > 0 || b.brittle ? b.brittle : 0) + (def.metal ? (a.metal || 0) : 0);
    this.damage(b, d, a);
    return 'hit';
  }
  damage(b, d, a) {
    if (b.dead || d <= 0) return;
    if (b.hp > d) { b.hp -= d; return; }
    d -= b.hp; const kids = this.pop(b, a);
    if (d >= 1 && kids.length) this.damage(kids[0], d, a);
  }
  pop(b, a) {
    b.dead = true; const def = BUGS[b.t];
    let cash = popCash(this.round + 1) * (1 + (a && a.cashB || 0));
    if (a && a.gold === 2) cash += 1; else if (a && a.gold === 1 && b.t === 'armored') cash += 10;
    if (b.golden) cash += b.golden; if (b.virus && b.virus.cash) cash += b.virus.cash;
    this.cash += cash; this.stats.pops++; if (a && a.owner) a.owner.pops++;
    this.emit({ type: 'pop', x: b.x, y: b.y, t: b.t, blimp: def.blimp || 0, golden: !!b.golden });
    const kids = [], mods = def.childMods || {};
    def.children.forEach((c, i) => {
      const k = this.spawnBug(c, Math.max(0, b.s - i * 7), { camo: b.camo || mods.camo, regrow: b.regrow || mods.regrow, regrowMax: b.regrow && LADDER.includes(c) ? b.regrow : null, fort: b.fort && FORTIFIABLE(c) }, b.fp, b.pi);
      if (k.regrow && !LADDER.includes(k.regrow)) k.regrow = c;
      if (b.glue && b.glue.soak) k.glue = Object.assign({}, b.glue);
      if (b.virus && b.virus.spread) k.virus = Object.assign({}, b.virus);
      k.golden = b.golden; k.rev = b.rev;
      k.x = b.x; k.y = b.y; k.ang = b.ang; kids.push(k);
    });
    // an unstable blimp goes up like a bomb and takes some of its own children with it
    if (b.unstable) this.explode(b.x, b.y, { dmg: b.unstable.dmg, pierce: 80, dtype: 'normal', owner: b.unstable.owner, cashB: 0 }, 80);
    return kids;
  }
  bugSpeed(b) {
    if (b.stun > 0) return 0;
    const def = BUGS[b.t]; let m = 1; if (b.glue) m *= b.glue.m; if (b.slow) m *= b.slow.m; for (const s of this.slowAll) m *= s.m;
    return BASE_SPEED * def.speed * b.fp.speed * m;
  }
  // traps take the whole bug in one go, paying out for every layer inside it
  swallow(b, a) {
    b.dead = true; const n = RBE[b.t];
    this.cash += popCash(this.round + 1) * n; this.stats.pops += n; if (a && a.owner) a.owner.pops += n;
    this.emit({ type: 'pop', x: b.x, y: b.y, t: b.t, blimp: BUGS[b.t].blimp || 0, trap: true });
  }
  // bugs near a point, using a coarse grid rebuilt every tick
  near(x, y, r) {
    const out = [], c0 = Math.floor((x - r - 70) / 64), c1 = Math.floor((x + r + 70) / 64), r0 = Math.floor((y - r - 70) / 64), r1 = Math.floor((y + r + 70) / 64);
    for (let cx = c0; cx <= c1; cx++) for (let cy = r0; cy <= r1; cy++) { const cell = this.grid.get(cx * 1000 + cy); if (cell) for (const b of cell) { const R = r + BUGS[b.t].size; if (!b.dead && !b.hid && dist2(b.x, b.y, x, y) <= R * R) out.push(b); } }
    return out;
  }
  pick(t, x, y, range, mode, blimpOnly, los) {
    let best = null, bv = -Infinity; const camo = this.seesCamo(t), r2 = range * range, walls = los && this.walls.length;
    for (const b of this.bugs) {
      if (b.dead || b.hid || (b.camo && !camo) || (blimpOnly && !BUGS[b.t].blimp)) continue;
      if (range < 5000 && dist2(b.x, b.y, x, y) > r2) continue;
      const v = mode === 'last' ? -b.s / this.paths[b.pi].total : mode === 'close' ? -dist2(b.x, b.y, x, y) : mode === 'strong' ? RBE[b.t] * 1000 + b.s / this.paths[b.pi].total : b.s / this.paths[b.pi].total;
      if (v > bv && (!walls || this.clear(x, y, b.x, b.y))) { bv = v; best = b; }
    }
    return best;
  }
  anyVisible(t) { const camo = this.seesCamo(t); return this.bugs.some(b => !b.dead && !b.hid && (!b.camo || camo)); }

  /* ---------------- the main tick ---------------- */
  step(dt) {
    if (this.over) return;
    this.t += dt;
    if (this.wave) {
      this.waveT += dt;
      while (this.queue.length && this.queue[0].at <= this.waveT) { const q = this.queue.shift(); this.spawnBug(q.t, 0, q, q.fp, q.pi); }
    }
    for (const b of this.bugs) {
      if (b.dead) continue; const def = BUGS[b.t];
      if (b.burn) { b.burn.t -= dt; b.burn.acc += dt * b.burn.dps; if (b.burn.acc >= 1 && !def.immune.includes('fire')) { const d = Math.floor(b.burn.acc); b.burn.acc -= d; this.damage(b, d, { owner: b.burn.owner, cashB: 0 }); } if (b.burn && b.burn.t <= 0) b.burn = null; if (b.dead) continue; }
      if (b.glue) { b.glue.left -= dt; if (b.glue.dps) { b.glue.acc += dt * b.glue.dps; if (b.glue.acc >= 1) { const d = Math.floor(b.glue.acc); b.glue.acc -= d; this.damage(b, d, { owner: b.glue.owner, cashB: 0 }); } } if (b.glue && b.glue.left <= 0) b.glue = null; if (b.dead) continue; }
      if (b.regrow && LADDER.includes(b.t)) { b.regrowT += dt; if (b.regrowT >= REGROW_T) { b.regrowT = 0; const i = LADDER.indexOf(b.t), m = LADDER.indexOf(b.regrow); if (i < m) { b.t = LADDER[i + 1]; this.emit({ type: 'regrow', x: b.x, y: b.y }); } } }
      if (b.virus) {
        const v = b.virus; v.left -= dt; v.acc += dt * v.dps;
        if (v.jump) { v.jumpT -= dt; if (v.jumpT <= 0) { v.jumpT = 1; for (const k of this.near(b.x, b.y, 60)) if (k !== b && !k.virus) { k.virus = Object.assign({}, v, { left: v.t, acc: 0 }); this.emit({ type: 'infect', x0: b.x, y0: b.y, x: k.x, y: k.y }); break; } } }
        if (v.acc >= 1) { const d = Math.floor(v.acc); v.acc -= d; this.damage(b, d, { owner: v.owner, cashB: 0 }); }
        if (b.virus && b.virus.left <= 0) b.virus = null; if (b.dead) continue;
      }
      if (b.slow) { b.slow.t -= dt; if (b.slow.t <= 0) b.slow = null; }
      if (b.brittle && b.stun <= 0) b.brittle = Math.max(0, b.brittle - dt * 0.2);
      if (b.hitT > 0) b.hitT -= dt;
      if (b.stun > 0) b.stun -= dt;
      else if (b.rev > 0) { b.rev -= dt; b.s = Math.max(0, b.s - this.bugSpeed(b) * dt * 0.8); }
      else b.s += this.bugSpeed(b) * dt;
      const path = this.paths[b.pi] || this.path;
      if (b.s >= path.total) { b.dead = true; const lost = RBE[b.t] * (b.fort ? 2 : 1); this.lives -= lost; this.stats.leaked += lost; this.emit({ type: 'leak', lost }); if (this.lives <= 0 && !this.over) { this.lives = 0; this.over = { round: this.round + 1 }; this.emit({ type: 'lose' }); } continue; }
      const p = posAt(path, b.s); b.x = p.x - Math.sin(p.ang) * b.off; b.y = p.y + Math.cos(p.ang) * b.off; b.ang = b.rev > 0 ? p.ang + Math.PI : p.ang;
      b.hid = this.tunnels.length ? this.inTunnel(b) : false;
    }
    this.slowAll = this.slowAll.filter(s => (s.t -= dt) > 0);
    this.bugs = this.bugs.filter(b => !b.dead);
    this.regrid();
    this.frenzies = this.frenzies.filter(f => (f.t -= dt) > 0);
    for (const t of this.towers) this.towerStep(t, dt);
    for (const s of this.sentries) { s.life -= dt; this.fire(s.owner, s.gun, s.x, s.y, dt, s, 110); }
    this.sentries = this.sentries.filter(s => s.life > 0);
    this.summonStep(dt); this.zoneStep(dt);
    this.projStep(dt); this.lobStep(dt); this.pileStep(dt); this.runnerStep(dt);
    if (this.wave && !this.queue.length && !this.bugs.length) this.endRound();
  }
  regrid() { this.grid.clear(); for (const b of this.bugs) { const k = Math.floor(b.x / 64) * 1000 + Math.floor(b.y / 64); let c = this.grid.get(k); if (!c) this.grid.set(k, c = []); c.push(b); } }
  towerStep(t, dt) {
    if (t.abilityCd > 0) t.abilityCd -= dt;
    if (t.brew && !t.brew.perm && (t.brew.left -= dt) <= 0) t.brew = null;
    if (!t.def.fly) { for (const a of t.st.attacks) this.fire(t, a, t.x, t.y, dt, t); return; }
    // aircraft: one or more bodies around the patrol point
    const n = 1 + (t.st.units || 0), aim = t.aim || { x: t.x, y: t.y };
    while (t.bodies.length < n) t.bodies.push({ x: t.x, y: t.y, ang: 0, cds: {}, i: t.bodies.length, air: true, fireT: -9 });
    t.bodies.length = n;
    t.flyA += dt * (t.st.tight ? 1.25 : 0.85);
    t.bodies.forEach((b, i) => {
      if (t.def.id === 'sky') {
        const a = t.flyA + i * TAU / n, R = t.st.tight ? 100 : t.def.fly;
        b.x = clamp(aim.x + Math.cos(a) * R, 10, W - 10); b.y = clamp(aim.y + Math.sin(a) * R * 0.8, 10, H - 10); b.ang = a + Math.PI / 2;
      } else {
        const leash = t.def.fly, tg = this.pick(t, aim.x, aim.y, leash + this.range(t) * 0.5, t.target);
        const off = n > 1 ? { x: Math.cos(i * TAU / n + t.flyA * 0.5) * 40, y: Math.sin(i * TAU / n + t.flyA * 0.5) * 40 } : { x: 0, y: 0 };
        const gx = (tg ? aim.x + clamp(tg.x - aim.x, -leash, leash) : aim.x) + off.x, gy = (tg ? aim.y + clamp(tg.y - aim.y, -leash, leash) : aim.y - 8) + off.y;
        const k = Math.min(1, dt * 1.8); b.x += (gx - b.x) * k; b.y += (gy - b.y) * k;
      }
      for (const a of t.st.attacks) this.fire(t, a, b.x, b.y, dt, b);
    });
    t.fx = t.bodies[0].x; t.fy = t.bodies[0].y; t.ang = t.bodies[0].ang;
  }
  // fire one attack from (x, y). `body` holds the cooldowns and the facing (the tower itself, a drone, a sentry or a summon)
  fire(t, a, x, y, dt, body, rangeOverride) {
    const key = a.id, cds = body.cds;
    cds[key] = (cds[key] || 0) - dt; if (cds[key] > 0) return;
    const e = this.effAtk(t, a);
    if (a.gunDmg) e.dmg += a.gunDmg; if (a.gunType) e.dtype = a.gunType;
    const range = e.global ? 9999 : rangeOverride || (e.kind === 'pulse' && e.radius ? e.radius : this.range(t));
    const mode = e.target || t.target, los = !body.air && LOS_KINDS[e.kind];
    this._air = !!body.air;
    switch (e.kind) {
      case 'brew': {
        // a chemist hands a potion to the strongest bots around it that aren't already buzzing
        const R = this.range(t), n = a.count || 1;
        const want = this.towers.filter(o => o !== t && o.st.attacks.length && !(o.brew && (o.brew.perm || o.brew.left > 1.5)) && Math.hypot(o.x - t.x, o.y - t.y) <= R).sort((p, q) => q.spent - p.spent);
        if (!want.length) { cds[key] = 0.5; return; }
        cds[key] = e.rate; body.fireT = this.t;
        for (const o of want.slice(0, n)) { o.brew = { left: a.life, max: a.life, dmg: a.dmg || 0, pierce: a.pierce || 0, haste: Math.min(0.6, a.haste || 0), range: a.brewRange || 0, perm: !!a.perm }; this.emit({ type: 'brew', x0: t.x, y0: t.y, x: o.x, y: o.y, perm: !!a.perm }); }
        return;
      }
      case 'sentry': {
        cds[key] = e.rate;
        for (let tries = 0; tries < 12; tries++) {
          const ang = this.rnd() * TAU, r = 30 + this.rnd() * (this.range(t) - 30), sx = t.x + Math.cos(ang) * r, sy = t.y + Math.sin(ang) * r;
          if (sx < 10 || sy < 10 || sx > W - 10 || sy > H - 10 || this.paths.some(P => distToPath(P, sx, sy) < PATH_W / 2 + 8) || this.walls.some(w => segDist(sx, sy, w) < WALL_W / 2 + 8) || this.inWater(sx, sy)) continue;
          const gun = Object.assign({}, a.gun, { gunDmg: a.gunDmg || 0, gunType: a.gunType || null });
          this.sentries.push({ id: this.nid++, owner: t, x: sx, y: sy, life: a.life, gun, cds: {}, ang: 0 }); this.emit({ type: 'place', x: sx, y: sy, small: true }); break;
        }
        return;
      }
      case 'spike': {
        let best = null;
        for (let tries = 0; tries < 16; tries++) { const P = this.paths[Math.floor(this.rnd() * this.paths.length)], s = this.rnd() * P.total, p = posAt(P, s); if (dist2(p.x, p.y, t.x, t.y) <= this.range(t) * this.range(t) && (!best || s / P.total > best.f)) best = { s, f: s / P.total, x: p.x, y: p.y }; }
        if (!best) { cds[key] = 0.5; return; }
        cds[key] = e.rate; body.fireT = this.t; this.addPile(best.x + (this.rnd() - 0.5) * 16, best.y + (this.rnd() - 0.5) * 16, best.s, e);
        return;
      }
      case 'runner': { cds[key] = e.rate; const pi = Math.floor(this.rnd() * this.paths.length); this.runners.push({ s: this.paths[pi].total, pi, a: e, pierce: e.pierce, hits: new Set(), speed: e.speed || 90 }); return; }
    }
    // aimed weapons fire at the spot the player picked, as long as there is something to shoot at
    if (e.aimed && t.aim) {
      if (!this.anyVisible(t)) { cds[key] = 0; return; }
      cds[key] = e.rate; body.fireT = this.t;
      const ang = Math.atan2(t.aim.y - y, t.aim.x - x); body.ang = ang;
      if (e.kind === 'lob') { this.lobAt(x, y, t.aim.x, t.aim.y, e); return; }
      if (e.kind === 'line') { const L = Math.min(range, 900); this.line(x, y, ang, e, los ? this.rayLen(x, y, ang, L) : L); return; }
      this.spray(x, y, ang, e, null, true); return;
    }
    const tg = this.pick(t, x, y, range, mode, e.blimpOnly, los);
    if (!tg) { cds[key] = 0; return; }
    cds[key] = e.rate; body.fireT = this.t;
    let ax = tg.x, ay = tg.y;
    if ((e.kind === 'shot' || e.kind === 'line') && !e.seek && tg.stun <= 0) {           // lead the target
      const v = this.bugSpeed(tg);
      for (let k = 0; k < 2; k++) { const p = posAt(this.paths[tg.pi], tg.s + (tg.rev > 0 ? -v : v) * Math.hypot(ax - x, ay - y) / (e.kind === 'line' ? 3000 : e.speed || 600)); ax = p.x; ay = p.y; }
    }
    const ang = Math.atan2(ay - y, ax - x); body.ang = ang;
    switch (e.kind) {
      case 'shot': this.spray(x, y, ang, e, tg, false); break;
      case 'ring': { const n = e.count || 8; for (let i = 0; i < n; i++) this.shoot(x, y, ang + i * TAU / n, e, null); this.emit({ type: 'shoot', x, y, proj: e.proj }); break; }
      case 'pulse': {
        const R = e.radius || range; let left = e.pierce;
        for (const b of this.near(x, y, R)) { if (left <= 0) break; if (b.camo && !this.seesCamo(t) && !e.decamo) continue; if (this.hit(b, e) !== 'miss') left--; }
        this.emit({ type: 'pulse', x, y, r: R, dtype: e.dtype, id: e.id }); break;
      }
      case 'cone': {
        const half = (e.spread || 50) * Math.PI / 360; let left = e.pierce;
        const hits = this.near(x, y, range).filter(b => Math.abs(angDiff(Math.atan2(b.y - y, b.x - x), ang)) <= half + 0.15 && (!los || this.clear(x, y, b.x, b.y))).sort((p, q) => dist2(p.x, p.y, x, y) - dist2(q.x, q.y, x, y));
        for (const b of hits) { if (left <= 0) break; if (b.camo && !this.seesCamo(t)) continue; if (this.hit(b, e) !== 'miss') left--; }
        this.emit({ type: 'flame', x, y, ang, r: range, spread: e.spread || 50, dtype: e.dtype }); break;
      }
      case 'line': { const L = Math.min(range, 900); this.line(x, y, ang, e, los ? this.rayLen(x, y, ang, L) : L); break; }
      case 'hitscan': case 'beam': {
        let cur = tg; const seen = new Set(); let px = x, py = y;
        for (let i = 0; i <= (e.chain || 0) && cur; i++) {
          seen.add(cur.id); this.emit({ type: e.kind === 'beam' ? 'zap' : 'snipe', x0: px, y0: py, first: !i, x: cur.x, y: cur.y, col: e.beam || null });
          px = cur.x; py = cur.y;
          if (e.frags) this.frags(cur.x, cur.y, e);
          this.hit(cur, e);
          let next = null, nd = 140 * 140; for (const b of this.near(cur.x, cur.y, 140)) if (!seen.has(b.id) && !b.dead && (!los || this.clear(cur.x, cur.y, b.x, b.y))) { const d2 = dist2(b.x, b.y, cur.x, cur.y); if (d2 < nd) { nd = d2; next = b; } }
          cur = next;
        }
        break;
      }
      case 'lob': { const lead = BASE_SPEED * BUGS[tg.t].speed * 0.7, p = posAt(this.paths[tg.pi], tg.s + (tg.rev > 0 ? -lead : lead)); this.lobAt(x, y, p.x, p.y, e); break; }
    }
  }
  spray(x, y, ang, e, tg, aimed) {
    const n = e.count || 1, sp = (e.spread || 0) * Math.PI / 180;
    for (let i = 0; i < n; i++) { const off = n > 1 ? ((i / (n - 1)) - 0.5) * sp : (aimed ? (this.rnd() - 0.5) * sp : 0); this.shoot(x, y, ang + off + (aimed && n > 1 ? (this.rnd() - 0.5) * sp * 0.3 : 0), e, tg); }
    this.emit({ type: 'shoot', x, y, proj: e.proj, ang });
  }
  lobAt(x, y, tx, ty, e) {
    const n = e.count || 1, sc = Math.max(0, e.scatter || 0);
    for (let i = 0; i < n; i++) this.lobs.push({ x0: x, y0: y, x: clamp(tx + (this.rnd() - 0.5) * sc * 2, 0, W), y: clamp(ty + (this.rnd() - 0.5) * sc * 2, 0, H), t: 0, dur: 0.7, delay: i * 0.12, a: e });
    this.emit({ type: 'shoot', x, y, proj: 'bomb' });
  }
  // a straight beam: everything along it, nearest first, up to pierce
  line(x, y, ang, e, len) {
    const cx = Math.cos(ang), cy = Math.sin(ang), hits = [];
    for (const b of this.near(x + cx * len / 2, y + cy * len / 2, len / 2 + 20)) {
      const dx = b.x - x, dy = b.y - y, along = dx * cx + dy * cy, perp = Math.abs(dx * cy - dy * cx);
      if (along > 0 && along < len && perp < 12 + BUGS[b.t].size) hits.push([along, b]);
    }
    hits.sort((p, q) => p[0] - q[0]); let left = e.pierce;
    for (const [, b] of hits) { if (left <= 0) break; const r = this.hit(b, e); if (r !== 'miss') left--; }
    this.emit({ type: 'rail', x0: x, y0: y, x: x + cx * len, y: y + cy * len, dtype: e.dtype, big: e.dmg >= 10 });
  }
  shoot(x, y, ang, a, target) {
    const sp = a.speed || 600;
    this.projs.push({ x, y, vx: Math.cos(ang) * sp, vy: Math.sin(ang) * sp, sp, life: a.life || 0.7, pierce: a.pierce, a, target, hits: new Set(), rad: a.rad || 6, spin: 0, boom: a.boom, age: 0, air: !!this._air, ox: x, oy: y });
    if (this.projs.length > 1500) this.projs.splice(0, 200);
  }
  frags(x, y, a) {
    const f = a.frags, base = { dmg: f.dmg, pierce: f.pierce, dtype: f.dtype, splash: f.splash || 0, speed: 380, life: 0.3, rad: 5, owner: a.owner, cashB: a.cashB, proj: f.dtype === 'explosion' ? 'bomb' : 'dart' };
    for (let i = 0; i < f.n; i++) this.shoot(x, y, i * TAU / f.n + this.rnd() * 0.3, base, null);
  }
  explode(x, y, a, rad) {
    let left = a.pierce;
    for (const b of this.near(x, y, rad)) { if (left <= 0) break; if (this.hit(b, a) !== 'miss') left--; }
    if (a.frags) this.frags(x, y, a);
    this.emit({ type: 'boom', x, y, r: rad, dtype: a.dtype });
  }
  addPile(x, y, s, e) {
    this.piles.push({ x, y, s, pierce: e.pierce, a: e, life: e.life || 12, tick: 0, hits: new Set() });
    if (this.piles.length > 400) this.piles.shift();
  }
  projStep(dt) {
    this._air = false;
    const walls = this.walls.length;
    for (const p of this.projs) {
      const ox = p.x, oy = p.y;
      p.age += dt; p.life -= dt;
      if (p.a.seek) {
        if (!p.target || p.target.dead) p.target = this.near(p.x, p.y, 220).find(b => !p.hits.has(b.id)) || null;
        if (p.target) { const want = Math.atan2(p.target.y - p.y, p.target.x - p.x), cur = Math.atan2(p.vy, p.vx), na = cur + clamp(angDiff(want, cur), -8 * dt, 8 * dt); p.vx = Math.cos(na) * p.sp; p.vy = Math.sin(na) * p.sp; }
      } else if (p.boom) { const cur = Math.atan2(p.vy, p.vx) + dt * 5.2 / (p.a.life || 1); p.vx = Math.cos(cur) * p.sp; p.vy = Math.sin(cur) * p.sp; }
      p.x += p.vx * dt; p.y += p.vy * dt; p.spin += dt * 20;
      // a wall stops anything fired from the ground (a bomb still goes off against it)
      if (walls && !p.air && !this.clear(ox, oy, p.x, p.y)) { p.life = 0; this.emit({ type: 'wallhit', x: ox, y: oy }); if (p.a.splash) this.explode(ox, oy, p.a, p.a.splash); continue; }
      for (const b of this.near(p.x, p.y, p.rad)) {
        if (p.pierce <= 0) break; if (p.hits.has(b.id)) continue; p.hits.add(b.id);
        if (p.a.splash) { this.explode(p.x, p.y, p.a, p.a.splash); p.pierce = 0; break; }
        const r = this.hit(b, p.a); if (r === 'miss') continue;
        p.pierce--; if (r === 'blocked') { p.pierce = 0; break; }
        if (p.a.frags && p.pierce <= 0) this.frags(p.x, p.y, p.a);
      }
      if (p.x < -40 || p.y < -40 || p.x > W + 40 || p.y > H + 40) p.life = 0;
    }
    this.projs = this.projs.filter(p => p.life > 0 && p.pierce > 0);
  }
  lobStep(dt) {
    for (const l of this.lobs) {
      if (l.delay > 0) { l.delay -= dt; continue; }
      l.t += dt; if (l.t >= l.dur) { l.done = true; this.explode(l.x, l.y, l.a, l.a.splash || 30); }
    }
    this.lobs = this.lobs.filter(l => !l.done);
  }
  pileStep(dt) {
    for (const p of this.piles) {
      p.life -= dt; p.tick -= dt;
      if (p.a.tick) { if (p.tick > 0) continue; p.tick = p.a.tick; p.hits.clear(); }        // fire walls burn everything inside, every tick
      for (const b of this.near(p.x, p.y, 16)) {
        if (p.pierce <= 0) break; if (p.hits.has(b.id)) continue;
        if (p.a.trap) { const bl = BUGS[b.t].blimp; if (bl && (p.a.trap < 2 || bl > 2)) continue; p.hits.add(b.id); p.pierce -= RBE[b.t]; this.swallow(b, p.a); continue; }
        p.hits.add(b.id); if (this.hit(b, p.a) !== 'miss') p.pierce--;
      }
      if (p.pierce <= 0 && p.a.mine) this.explode(p.x, p.y, Object.assign({}, p.a, { dmg: p.a.mine, pierce: 40, dtype: 'explosion', splash: 40 }), 40);
    }
    this.piles = this.piles.filter(p => p.life > 0 && p.pierce > 0);
  }
  runnerStep(dt) {
    for (const r of this.runners) {
      r.s -= r.speed * dt; const p = posAt(this.paths[r.pi || 0], r.s); r.x = p.x; r.y = p.y;
      for (const b of this.near(r.x, r.y, 14)) { if (r.pierce <= 0) break; if (r.hits.has(b.id)) continue; r.hits.add(b.id); if (this.hit(b, r.a) !== 'miss') r.pierce--; }
    }
    this.runners = this.runners.filter(r => r.s > 0 && r.pierce > 0);
  }

  /* ---------------- summons: things that circle a bot and fight on their own ---------------- */
  newSummon(t, A, i, n, life, pet) {
    return { id: this.nid++, owner: t, look: A.look, R: A.R || 120, speed: A.speed || 1, ang: i * TAU / n + (pet ? 0 : Math.PI), life, max: life, attack: A.attack, cds: {}, x: t.x, y: t.y, face: 0, pet: !!pet };
  }
  summonStep(dt) {
    for (const s of this.summons) {
      s.life -= dt; s.ang += s.speed * dt;
      const R = s.R * (s.life < 1 ? Math.max(0.2, s.life) : 1);
      s.x = clamp(s.owner.x + Math.cos(s.ang) * R, 10, W - 10); s.y = clamp(s.owner.y + Math.sin(s.ang) * R * 0.85, 10, H - 10);
      s.face = s.ang + Math.PI / 2;
      if (s.attack) { const body = { cds: s.cds, ang: s.face, air: true }; this.fire(s.owner, s.attack, s.x, s.y, dt, body, s.attack.range || s.attack.radius || 150); s.aimAng = body.ang; }
    }
    this.summons = this.summons.filter(s => s.life > 0);
  }

  /* ---------------- zones: black holes, cryo bombs, storms ---------------- */
  zoneStep(dt) {
    for (const z of this.zones) {
      z.t -= dt; z.acc = (z.acc || 0) + dt;
      if (z.type === 'storm') {
        while (z.acc >= z.every) {
          z.acc -= z.every;
          const pool = this.bugs.filter(b => !b.dead); if (!pool.length) break;
          const b = pool[Math.floor(this.rnd() * pool.length)];
          this.emit({ type: 'bolt', x: b.x, y: b.y });
          for (const k of this.near(b.x, b.y, 26)) this.hit(k, { dmg: z.power, dtype: 'normal', pierce: 1, owner: z.owner, cashB: 0 });
        }
        continue;
      }
      const inside = this.near(z.x, z.y, z.r);
      if (z.type === 'freeze') for (const b of inside) { if (BUGS[b.t].blimp) { if (!BUGS[b.t].boss) b.slow = { m: 0.4, t: 0.2, kind: 'frost' }; } else { b.stun = Math.max(b.stun, 0.15); b.stunKind = 'ice'; } }
      if (z.type === 'vortex') {
        for (const b of inside) if (!BUGS[b.t].boss) b.s = Math.max(0, b.s - (BUGS[b.t].blimp ? 12 : 45) * dt);
        if (z.acc >= 0.25) { z.acc -= 0.25; let left = 80; for (const b of inside) { if (left-- <= 0) break; this.hit(b, { dmg: z.power, dtype: 'normal', owner: z.owner, cashB: 0 }); } }
      }
    }
    this.zones = this.zones.filter(z => z.t > 0);
  }

  /* ---------------- abilities ---------------- */
  // targeted abilities need a spot (x, y); returns false if it can't be used right now
  useAbility(t, x, y) {
    const A = t.st.ability; if (!A || t.abilityCd > 0) return false;
    if (A.target === 'point' && (x == null || y == null)) return false;
    const ok = this.cast(t, A, x, y);
    if (!ok) return false;
    t.abilityCd = A.cd;
    this.emit({ type: 'ability', name: A.name, kind: A.type, x: t.x, y: t.y, tx: x, ty: y });
    return true;
  }
  cast(t, A, x, y) {
    const hitAll = (list, a) => { for (const b of list.slice()) if (!b.dead) this.hit(b, a); };
    const base = { dtype: 'normal', owner: t, cashB: 0 };
    switch (A.type) {
      case 'frenzy': {
        const R = this.range(t);
        this.frenzies.push({ owner: t, t: A.dur, max: A.dur, rate: A.rate, dmg: A.dmg || 0, pierce: A.pierce || 0, dtype: A.dtype || null, fx: A.fx || 'charge',
          covers: o => A.scope === 'global' || (A.scope === 'self' ? o === t : (Math.hypot(o.x - t.x, o.y - t.y) <= R && (!A.only || o.id === A.only))) });
        return true;
      }
      case 'nuke': for (const b of this.bugs.slice()) { if (b.dead) continue; if (A.stun && !BUGS[b.t].boss) { b.stun = Math.max(b.stun, A.stun); b.stunKind = 'daze'; } this.hit(b, Object.assign({ dmg: A.power }, base)); } this.emit({ type: 'nuke', x: t.x, y: t.y }); return true;
      case 'strike': {
        let best = null; for (const b of this.bugs) if (!b.dead && BUGS[b.t].blimp && (!best || b.hp > best.hp)) best = b;
        if (!best) return false;
        this.emit({ type: 'strike', x: best.x, y: best.y, x0: t.x, y0: t.y }); this.hit(best, Object.assign({ dmg: A.power }, base)); return true;
      }
      case 'blast':
        this.emit({ type: 'blast', x, y, r: A.radius, fx: A.fx || 'blast' });
        hitAll(this.near(x, y, A.radius), Object.assign({ dmg: A.power, moab: 0 }, base)); return true;
      case 'barrage':
        for (let i = 0; i < A.n; i++) { const a = this.rnd() * TAU, r = Math.sqrt(this.rnd()) * A.radius; this.lobs.push({ x0: t.x, y0: t.y, x: clamp(x + Math.cos(a) * r, 0, W), y: clamp(y + Math.sin(a) * r, 0, H), t: 0, dur: 0.8, delay: i * 0.07, a: { dmg: A.power, pierce: 30, dtype: 'explosion', splash: 40, owner: t, cashB: 0 } }); }
        return true;
      case 'carpet': {
        for (const PT of this.paths) { const step = 40, n = Math.ceil(PT.total / step);
        for (let i = 0; i <= n; i++) { const p = posAt(PT, i * step); if (p.x < -20 || p.y < -20 || p.x > W + 20 || p.y > H + 20) continue; this.lobs.push({ x0: p.x, y0: p.y, x: p.x, y: p.y, t: 0, dur: 0.55, delay: 0.3 + (i / n) * 2.4, sky: true, a: { dmg: A.power, pierce: 60, dtype: 'explosion', splash: 46, stun: A.stun || 0, owner: t, cashB: 0 } }); }
        } this.emit({ type: 'carpet' }); return true;
      }
      case 'zone': this.zones.push({ type: A.zone, x, y, r: A.radius, t: A.dur, max: A.dur, power: A.power || 0, owner: t }); return true;
      case 'storm': this.zones.push({ type: 'storm', x: W / 2, y: H / 2, r: 9999, t: A.dur, max: A.dur, power: A.power, every: A.every || 0.1, owner: t }); return true;
      case 'summon': for (let i = 0; i < (A.n || 1); i++) this.summons.push(this.newSummon(t, A, i, A.n || 1, A.dur, false)); return true;
      case 'freeze': for (const b of this.bugs) { if (BUGS[b.t].blimp) { if (!BUGS[b.t].boss) b.slow = { m: 0.5, t: A.dur, kind: 'frost' }; } else { b.stun = Math.max(b.stun, A.dur); b.stunKind = 'ice'; } } this.emit({ type: 'freezeAll' }); return true;
      case 'glueAll': for (const b of this.bugs) b.glue = { m: BUGS[b.t].blimp ? Math.sqrt(A.m) : A.m, left: A.t, t: A.t, acc: 0, dps: 0.5, owner: t }; this.emit({ type: 'glueAll' }); return true;
      case 'slowAll': this.slowAll.push({ m: A.m, t: A.t }); this.emit({ type: 'jam', t: A.t }); return true;
      // every bug turns round and crawls back the way it came for a while
      case 'reverse': for (const b of this.bugs) { const def = BUGS[b.t]; if (def.boss || (def.blimp && !A.blimps)) continue; b.rev = Math.max(b.rev, A.dur); } this.emit({ type: 'reverse', t: A.dur }); return true;
      // the magnets flip: everything is shoved back down the track
      case 'repel': for (const b of this.bugs) { const def = BUGS[b.t]; if (def.boss) continue; b.s = Math.max(0, b.s - (def.blimp ? A.blimp || 0 : A.power)); } this.emit({ type: 'repel', x: t.x, y: t.y }); return true;
      case 'cash': this.cash += A.amount; if (A.lives) this.lives += A.lives; this.emit({ type: 'coins', x: t.x, y: t.y, amount: A.amount, crate: A.fx === 'crate' }); return true;
      case 'spikeStorm': {
        const sp = t.st.attacks.find(a => a.kind === 'spike'); if (!sp) return false;
        const e = this.effAtk(t, sp);
        for (let i = 0; i < A.n; i++) { const PT = this.paths[i % this.paths.length], s = this.rnd() * PT.total, p = posAt(PT, s), px = p.x + (this.rnd() - 0.5) * 20, py = p.y + (this.rnd() - 0.5) * 20; this.addPile(px, py, s, e); this.emit({ type: 'drop', x: px, y: py, d: this.rnd() * 0.5 }); }
        return true;
      }
    }
    return false;
  }

  /* ---------------- saving between rounds ---------------- */
  snapshot() { return { map: this.map.id, diff: this.diffId, round: this.round, cash: Math.floor(this.cash), lives: this.lives, won: this.won, stats: this.stats, towers: this.towers.map(t => ({ id: t.id, x: t.x, y: t.y, up: t.up, spent: t.spent, target: t.target, pops: t.pops, aim: t.aim })) }; }
  static restore(s) {
    const g = new Game(s.map, s.diff); Object.assign(g, { round: s.round, cash: s.cash, lives: s.lives, won: s.won, stats: s.stats || g.stats });
    for (const o of s.towers || []) {
      const def = BY_ID[o.id]; if (!def) continue;
      const t = g.newTower(def, o.x, o.y); Object.assign(t, { up: o.up, spent: o.spent, target: o.target || 'first', pops: o.pops || 0 });
      t.st = towerStats(def, t.up); t.aim = def.aim ? (o.aim && isFinite(o.aim.x) ? { x: o.aim.x, y: o.aim.y } : g.defaultAim(t)) : null;
      g.towers.push(t); g.syncPet(t);
    }
    g.refreshBuffs(); return g;
  }
}

root.DB = { Game, towerStats, canCrosspath, buildPath, posAt, distToPath, segDist, BASE_SPEED, SELL, WALL_W };

})(typeof window !== 'undefined' ? window : globalThis);
