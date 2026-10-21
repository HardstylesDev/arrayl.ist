/* craft.wars core: physics, turns, enemy aim and the level registry.
   No DOM in here, so the same file also runs in node (see tools/check.js).
   Everything is published on one global: CraftWars.
   World units are metres, y points up, the sea surface is y = 0. */
(function (root) {
"use strict";
const GRAV = 10, BOT_G = 18, FRIC = 9, WALK = 1.8, DT = 1 / 120;
// shots leave from the muzzle of the big gun: this many bot radii out from its middle
const MUZZLE = 2.1;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

// what you can throw. vmax is the launch speed at full power, g scales gravity (light things float, heavy things drop),
// rest is the bounce, slide how much speed survives a glancing hit, roll how fast it slows down while rolling
const WEAPONS = {
  ball:    { name: 'Rubber Ball', r: 0.2,  vmax: 18,   g: 0.72, rest: 0.72, slide: 0.92, roll: 1.4, dmg: 18, kb: 2.6, life: 7, cost: 0, per: Infinity, color: '#d7f34a',
             tip: 'Free and endless. Light, bouncy and loopy: check your aim, ricochet off things, or nudge a bot that is standing right on the edge.' },
  grenade: { name: 'Grenade',     r: 0.24, vmax: 19.5, g: 1.0,  rest: 0.36, slide: 0.85, roll: 1.1, dmg: 5, kb: 1.2, fuse: 1.3, life: 5, blast: { R: 2.7, dmg: 44, kb: 5 }, cost: 300, per: 3, color: '#4f8a3a',
             tip: 'Heavier, so it needs more power. Rolls a moment, then goes off: big splash damage for bots standing close together.' },
  rocket:  { name: 'Rocket',      r: 0.22, vmax: 25,   g: 1.1,  impact: true, dmg: 46, kb: 8, life: 6, blast: { R: 1.7, dmg: 18, kb: 4.5 }, cost: 500, per: 2, color: '#ff5f6f',
             tip: 'Heavy and fast, so it flies flat. Bursts on contact: huge damage and a shove that sends bots flying into the sea.' },
  // sticks to the first thing it touches and waits for you: tap again to set it off (even in mid-air)
  charge:  { name: 'Remote Charge', r: 0.22, vmax: 19, g: 1.0, sticky: true, remote: true, dmg: 4, kb: 0.6, life: 9.5, wait: 8, blast: { R: 2.9, dmg: 50, kb: 6.5 }, cost: 700, per: 2, color: '#ffb03f',
             tip: 'Sticks to whatever it hits, bots included. Tap anywhere (or press Space) to set it off, even in mid-air. Goes off by itself after 8 seconds.' },
  // splits into bomblets at the top of its arc (or when it hits something first)
  cluster: { name: 'Cluster Bomb', r: 0.25, vmax: 20, g: 1.0, rest: 0.3, slide: 0.8, roll: 1.2, dmg: 6, kb: 1, life: 6, split: 5, cost: 900, per: 2, color: '#a06bff',
             tip: 'Bursts into five bomblets at the top of its arc. Rains down on crowds, and on bots hiding behind walls.' },
  bomblet: { sub: true, name: 'Bomblet', r: 0.13, vmax: 10, g: 1.0, impact: true, dmg: 8, kb: 2, life: 4, blast: { R: 1.2, dmg: 16, kb: 3.4 }, color: '#c9a0ff' },
  // what the other side throws
  wrench:  { enemy: true, name: 'Wrench', r: 0.2, vmax: 18, g: 0.8, rest: 0.3, slide: 0.7, roll: 2, dmg: 9, kb: 2.2, life: 6 },
  bomb:    { enemy: true, name: 'Bomb', r: 0.24, vmax: 19.5, g: 1.0, rest: 0.34, slide: 0.85, roll: 1.1, dmg: 4, kb: 1, fuse: 1.3, life: 5, blast: { R: 2.4, dmg: 24, kb: 4.5 } },
  missile: { enemy: true, name: 'Missile', r: 0.22, vmax: 25, g: 1.1, impact: true, dmg: 24, kb: 7, life: 6, blast: { R: 1.6, dmg: 10, kb: 4 } },
  cannon:  { enemy: true, name: 'Cannonball', r: 0.26, vmax: 21, g: 1.15, rest: 0.25, slide: 0.75, roll: 2.2, dmg: 16, kb: 5.4, life: 6 },
  zap:     { enemy: true, name: 'Zap', r: 0.16, vmax: 22, g: 0.3, impact: true, dmg: 14, kb: 1.2, life: 4, blast: { R: 0.7, dmg: 5, kb: 1 }, color: '#7ff6ff' },
  ink:     { enemy: true, name: 'Ink Bomb', r: 0.26, vmax: 20, g: 1.0, impact: true, dmg: 16, kb: 4, life: 6, blast: { R: 2.0, dmg: 14, kb: 4.5 }, color: '#5a2a8a' },
};
const PLAYER_WEAPONS = ['ball', 'grenade', 'rocket', 'charge', 'cluster'];

// optional crewmates you can hire in the workshop (their robot is in BOTS)
const HIRES = {
  kai:  { name: 'Kai', cost: 950, tier: 3, tip: 'Gizmo’s best friend and a scrap-counting whizz. Joins the crew, and every battle pays 20% more credits.' },
  gran: { name: 'Granny Gigawatt', cost: 1100, tip: 'Sprocket’s grandma, a retired navy engineer. Joins the crew, and patches up whoever is most hurt at the start of each of your turns.' },
};
// workshop upgrades, bought once each. 'ammo' ones improve a weapon you own; 'boat' ones work on every craft
const UPGRADES = {
  ballMk2:    { kind: 'ammo', w: 'ball',    name: 'Super Bouncy Balls', cost: 450, add: { dmg: 7, kb: 1 },               tip: 'Rubber balls hit 40% harder and shove further.' },
  grenadeMk2: { kind: 'ammo', w: 'grenade', name: 'Big Bang Grenades',  cost: 650, blast: { R: 0.6, dmg: 14, kb: 1 },    tip: 'A bigger, meaner blast.' },
  rocketMk2:  { kind: 'ammo', w: 'rocket',  name: 'Twin-Fin Rockets',   cost: 800, add: { dmg: 14, kb: 2 },              tip: 'Harder hitting, with an extra-big shove.' },
  chargeMk2:  { kind: 'ammo', w: 'charge',  name: 'Mega Charges',       cost: 900, blast: { R: 0.7, dmg: 16, kb: 1.5 },  tip: 'Remote charges go off with an even bigger bang.' },
  armor:      { kind: 'boat', name: 'Armour Plating',  cost: 700, tip: 'Bolted-on plates: every crewmate gets +25 max health.' },
  launcher:   { kind: 'boat', name: 'Turbo Launchers', cost: 650, tip: 'Everything you throw flies 10% faster: more reach and flatter shots.' },
  locker:     { kind: 'boat', name: 'Ammo Locker',     cost: 750, tip: 'One extra of every limited ammo, every battle.' },
  bumpers:    { kind: 'boat', name: 'Rubber Bumpers',  cost: 850, tip: 'Squishy bumpers all round: your crew is 30% harder to shove.' },
};

// every robot. r is the size, mass resists knockback, acc scales how wobbly its aim is (lower is sharper)
const BOTS = {
  sprocket: { name: 'Sprocket', hp: 100, r: 0.5, mass: 1, color: '#3ec1ff', crew: true },
  widget:   { name: 'Widget',   hp: 100, r: 0.5, mass: 1, color: '#2ee6a6', crew: true },
  gizmo:    { name: 'Gizmo',    hp: 100, r: 0.5, mass: 1, color: '#ffd23f', crew: true },
  // Rivet sits on your craft: he can be hit and knocked overboard, but never takes a turn
  rivet:    { name: 'Rivet',    hp: 60,  r: 0.4, mass: 1.1, color: '#b87a55', crew: true, pet: true },
  // Granny Gigawatt: optional, hired in the Workshop. She shoots last, and patches someone up at the start of each of your turns
  gran:     { name: 'Granny',   hp: 90,  r: 0.5, mass: 1.3, color: '#b98ad8', crew: true, heal: 12 },
  // Kai: optional, hired in the Workshop once you have a boat. Gizmo's best friend; battles pay 20% more with Kai aboard
  kai:      { name: 'Kai',      hp: 100, r: 0.5, mass: 1, color: '#ff8a3d', crew: true },
  // only in the story: the parents the pirates kidnap
  dad:      { name: 'Dad-bot',  hp: 100, r: 0.5, mass: 1, color: '#6a7290', crew: true },
  mom:      { name: 'Mom-bot',  hp: 100, r: 0.5, mass: 1, color: '#ff8ac0', crew: true },
  grunt:    { name: 'Scrapper', hp: 50,  r: 0.5,  mass: 1,   color: '#ff5f6f', weapon: 'wrench',  acc: 1,    tip: 'Throws wrenches. Not very good at it.' },
  bomber:   { name: 'Boomer',   hp: 60,  r: 0.55, mass: 1.3, color: '#ff8a3d', weapon: 'bomb',    acc: 1.15, tip: 'Lobs bombs. Spread out!' },
  sniper:   { name: 'Spotter',  hp: 40,  r: 0.45, mass: 0.8, color: '#a06bff', weapon: 'wrench',  acc: 0.45, dmgK: 1.4, tip: 'Fragile, but its aim is scary good.' },
  heavy:    { name: 'Tin Tank', hp: 120, r: 0.65, mass: 2.2, color: '#8a86a3', weapon: 'missile', acc: 1.1,  tip: 'Armoured and heavy: hard to shove off anything.' },
  boss:     { name: 'Boss',     hp: 260, r: 0.85, mass: 3.4, color: '#ff5fa2', weapon: 'missile', acc: 0.75, dmgK: 0.8, boss: true, tip: 'The big one. Its armour falls off as it takes damage: the hurt it is, the easier it is to shove.' },
  gunner:   { name: 'Cannoneer', hp: 80, r: 0.55, mass: 1.6, color: '#3a9aa8', weapon: 'cannon',  acc: 0.95, tip: 'Fires cannonballs: not much damage, but a huge shove. Mind your edges!' },
  zapper:   { name: 'Zapper',   hp: 55,  r: 0.48, mass: 0.9, color: '#ffc21f', weapon: 'zap',     acc: 0.6,  tip: 'Shoots fast, flat lightning bolts. Hard to dodge, easy to tip over.' },
};
// bosses all use the 'boss' robot; a look gives each one its own colours, hat and weapon
const BOSS_LOOKS = {
  admiral: { color: '#ff5fa2' },
  corrode: { color: '#d9823e' },
  rustbeard:{ color: '#c0503a' },
  splash:  { color: '#3ec1ff' },
  frost:   { color: '#7fd8ff', weapon: 'bomb' },
  magma:   { color: '#ff6a2a', weapon: 'cannon' },
  kraken:  { color: '#8a4ae8', weapon: 'ink', r: 1.05, mass: 4.4 },
};

// the craft upgrades, in order. Each tier keeps every perk of the ones before it (pet, gizmo, heavy, armoured).
//   hull: how it is drawn and laid out; w and top: the size of the main deck; bridge: the top of a raised deck, if any
const CRAFTS = [
  { name: 'Scrap Raft',     cost: 0,    hull: 'raft', w: 5.4, top: 0.45, tip: 'Planks, rope and optimism. Sprocket and Widget, with nothing to hold on to.' },
  { name: 'Dog Raft',       cost: 400,  hull: 'raft', w: 5.4, top: 0.45, pet: true, tip: 'Adds Rivet the robo-dog. He anchors the crew: half the knockback, and they grip the edge instead of sliding off.' },
  { name: 'Bathtub Boat',   cost: 650,  hull: 'tub',  w: 6.2, top: 0.7,  rim: true, tip: 'A giant floating bathtub, rubber duck included. Roomier, and its tall rim at the front blocks low throws.' },
  { name: 'Friend Boat',    cost: 900,  hull: 'boat', w: 7,   top: 0.8,  gizmo: true, tip: 'A real little sailing boat with room for a third crew bot, Gizmo. One more health bar for the enemy to chew through.' },
  { name: 'Tugboat',        cost: 1250, hull: 'tug',  w: 7.2, top: 0.85, heavy: true, tip: 'A chunky tug with tyre fenders and a wheelhouse. Heavy and steady: your crew is 25% harder to shove.' },
  { name: 'Pro Ship',       cost: 1600, hull: 'ship', w: 7.4, top: 0.9,  bridge: 3.1, tip: 'A proper steel ship with a high bridge deck. Clean shots over walls, and low enemy throws smack into the cabin below you.' },
  { name: 'Battle Cruiser', cost: 2400, hull: 'cruiser', w: 7.6, top: 1.0, bridge: 3.7, armored: true, tip: 'The S.S. Sprocket II: an even higher, armoured bridge. Your crew takes 20% less damage.' },
];
// saves from before the in-between crafts: old tier number -> new
const OLD_TIERS = [0, 1, 3, 5];
// the perks a tier has, counting everything bought before it
function craftPerks(tier) { const f = {}; for (let i = 0; i <= tier; i++) for (const k of ['pet', 'gizmo', 'heavy', 'armored']) if (CRAFTS[i][k]) f[k] = true; return f; }
// where everything stands on your craft at each tier. hired: the hired crewmates aboard ({ gran, kai }; Kai needs a boat with room)
function craftLayout(tier, hired) {
  const C = CRAFTS[tier], f = craftPerks(tier), top = C.top, hull = C.hull;
  const gran = !!(hired && hired.gran), kai = !!(hired && hired.kai) && tier >= HIRES.kai.tier;
  const main = { x: 4.8, top, w: C.w, h: top + 0.65, k: 'craft', bob: 1, ph: 0, tier, hull };
  const plats = [main];
  const part = (k, x, w, t2, h) => plats.push({ x, top: t2, w, h, k, bob: 1, ph: 0, tier, hull });
  if (C.rim) part('rim', 4.8 + C.w / 2 - 0.16, 0.32, top + 0.55, 0.9);
  if (hull === 'tug') part('house', 2.2, 1.8, top + 1.5, 1.5);
  if (C.bridge) { const cw = hull === 'cruiser' ? 3.4 : 3.2; part('cabin', 4.4, cw, C.bridge - 0.45, C.bridge - 0.45 - top); part('deck', 5.0, hull === 'cruiser' ? 6.2 : 5.8, C.bridge, 0.45); }
  // listed in turn order: Widget (the baby) shoots first, then Sprocket, Gizmo, Kai and Granny
  let crew, pet = null;
  const P = (...a) => a;
  if (hull === 'raft' && !f.pet) crew = gran ? P(['widget', 5.6], ['sprocket', 3.7], ['gran', 2.6]) : P(['widget', 5.6], ['sprocket', 3.7]);
  else if (hull === 'raft') { crew = P(['widget', 6.1], ['sprocket', 4.6]); pet = gran ? 3.6 : 3.0; if (gran) crew.push(['gran', 2.65]); }
  else if (hull === 'tub') { crew = P(['widget', 6.3], ['sprocket', 4.8]); pet = 3.3; if (gran) crew.push(['gran', 2.35]); }
  else if (hull === 'boat') { crew = gran ? P(['widget', 5.15], ['sprocket', 3.7], ['gizmo', 6.6]) : P(['widget', 5.0], ['sprocket', 3.4], ['gizmo', 6.6]); pet = gran ? 2.75 : 2.3; if (kai) crew.push(['kai', 7.75]); if (gran) crew.push(['gran', 1.85]); }
  else if (hull === 'tug') { crew = kai ? P(['widget', 5.5], ['sprocket', 4.45], ['gizmo', 6.55], ['kai', 7.6]) : P(['widget', 5.9], ['sprocket', 4.5], ['gizmo', 7.2]); pet = 3.6; if (gran) crew.push(['gran', 2.2]); }   // Granny drives from the wheelhouse roof
  else if (kai) { crew = gran ? P(['widget', 4.3], ['sprocket', 3.3], ['gizmo', 5.3], ['kai', 6.3], ['gran', 7.35]) : P(['widget', 4.6], ['sprocket', 3.4], ['gizmo', 5.8], ['kai', 7.0]); pet = gran ? 2.4 : 2.3; }
  else { crew = P(['widget', 5.0], ['sprocket', 3.4], ['gizmo', 6.6]); pet = 2.3; if (gran) crew.push(['gran', 7.55]); }
  return { plats, crew, pet: f.pet ? { x: pet } : null, perks: f };
}

/* ---------------- geometry ---------------- */
// the deepest overlap of a circle with the scenery: boxes (platforms) and round obstacles
function contact(px, py, r, plats, rounds) {
  let best = null;
  for (const p of plats) {
    const x0 = p.x - p.w / 2, x1 = p.x + p.w / 2, y1 = p.top, y0 = p.top - p.h;
    if (px < x0 - r || px > x1 + r || py < y0 - r || py > y1 + r) continue;
    const cx = clamp(px, x0, x1), cy = clamp(py, y0, y1), dx = px - cx, dy = py - cy, d = Math.hypot(dx, dy);
    let nx, ny, depth;
    if (d > 1e-6) { if (d >= r) continue; nx = dx / d; ny = dy / d; depth = r - d; }
    else {                                    // the centre is inside: leave by the nearest side
      const l = px - x0, rr = x1 - px, t = y1 - py, b = py - y0, m = Math.min(l, rr, t, b);
      if (m === t) { nx = 0; ny = 1; } else if (m === l) { nx = -1; ny = 0; } else if (m === rr) { nx = 1; ny = 0; } else { nx = 0; ny = -1; }
      depth = m + r;
    }
    if (!best || depth > best.depth) best = { nx, ny, depth, obj: p };
  }
  for (const o of rounds) {
    const dx = px - o.x, dy = py - o.y, d = Math.hypot(dx, dy);
    if (d < r + o.r && d > 1e-6) { const depth = r + o.r - d; if (!best || depth > best.depth) best = { nx: dx / d, ny: dy / d, depth, obj: o }; }
  }
  return best;
}
// a robot is a capsule: its feet circle at (x, y) and its head circle a little above
const HEAD = 0.85;
function botDist(b, x, y) { const cy = clamp(y, b.y, b.y + b.r * HEAD); return Math.hypot(x - b.x, y - cy) - b.r; }
// one step of a shot's flight against the scenery; returns the contact it bounced off (or null)
function flyStep(s, dt, plats, rounds) {
  const d = s.def;
  s.vy -= GRAV * d.g * dt; s.x += s.vx * dt; s.y += s.vy * dt; s.t += dt;
  let hit = null;
  for (let k = 0; k < 2; k++) {
    const c = contact(s.x, s.y, d.r, plats, rounds); if (!c) break;
    s.x += c.nx * c.depth; s.y += c.ny * c.depth;
    const vn = s.vx * c.nx + s.vy * c.ny;
    if (vn < 0) {
      const soft = c.obj.k === 'hippo' || c.obj.k === 'duck' || c.obj.k === 'buoy';
      const rest = soft ? Math.max(d.rest || 0, 0.62) : d.rest || 0;
      const tx = s.vx - vn * c.nx, ty = s.vy - vn * c.ny, sl = 1 - (1 - (d.slide || 0.7)) * Math.min(1, -vn / 3);
      s.vx = tx * sl - vn * rest * c.nx; s.vy = ty * sl - vn * rest * c.ny;
      if (!hit || -vn > -hit.vn) hit = { c, vn };
    }
    // rolling along something slows it down
    if (c.ny > 0.5) { const k2 = Math.max(0, 1 - (d.roll || 1) * dt); s.vx *= k2; }
  }
  return hit;
}
function mulberry(seed) { return () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

/* =====================================================================
   SIM: one battle
   ===================================================================== */
class Sim {
  // opts: { tier, owned: { grenade, rocket, charge, cluster }, mods: { <UPGRADES key>: true }, crew: { gran }, rnd }
  constructor(level, opts = {}) {
    this.level = level; this.width = level.width || 36; this.tier = opts.tier || 0;
    this.rnd = opts.rnd || Math.random;
    this.t = 0; this.events = []; this.nextId = 1;
    this.plats = []; this.rounds = []; this.bots = []; this.shots = [];
    const owned = opts.owned || {}, mods = this.mods = opts.mods || {};
    // this battle's copy of the weapons, with your upgrades applied (the enemy's are never changed)
    this.W = {};
    for (const k in WEAPONS) {
      const d = this.W[k] = Object.assign({}, WEAPONS[k]); if (d.blast) d.blast = Object.assign({}, d.blast);
      if (d.enemy) continue;
      if (mods.launcher) d.vmax *= 1.1;
      for (const [n, u] of Object.entries(UPGRADES)) if (u.w === k && mods[n]) {
        if (u.add) for (const a in u.add) d[a] += u.add[a];
        if (u.blast) for (const a in u.blast) d.blast[a] += u.blast[a];
      }
    }
    this.ammo = { ball: Infinity };
    for (const w of PLAYER_WEAPONS) if (w !== 'ball') this.ammo[w] = owned[w] ? WEAPONS[w].per + (mods.locker ? 1 : 0) : 0;
    this.shotsTaken = 0; this.stats = { ko: 0, overboard: 0, foeShots: 0, dmgDealt: 0, dmgTaken: 0, healed: 0 };
    const craft = craftLayout(this.tier, opts.crew);
    this.perks = craft.perks;
    for (const p of craft.plats.concat(level.plats || [])) this.addPlat(p);
    for (const o of level.rounds || []) this.rounds.push(Object.assign({}, o));
    for (const [k, x] of craft.crew) this.addBot(k, x, 'crew');
    for (const f of level.foes || []) this.addBot(f.k, f.x, 'foe', f);
    this.pet = null;
    if (craft.pet) this.addBot('rivet', craft.pet.x, 'crew');
    this.waves = (level.waves || []).map(w => Object.assign({ done: false }, w));
    // let everyone settle onto their platforms before anything counts
    this.quiet = true; for (let i = 0; i < 60; i++) this.stepBots(); this.quiet = false;
    // where everyone stands: a bot that gets shoved walks back here (if it is still on the same platform)
    for (const b of this.bots) { b.vx = 0; b.vy = 0; if (b.ground && b.ground.w) { b.homePlat = b.ground; b.homeOff = b.x - b.ground.x; } }
    this.ci = -1; this.ei = -1; this.turn = 'player'; this.state = 'aim'; this.round = 1;
    this.shooter = this.nextOf('crew');
    this.events.length = 0;
  }
  emit(type, d) { if (this.quiet) return; d = d || {}; d.type = type; d.t = this.t; this.events.push(d); }
  drain() { const e = this.events; this.events = []; return e; }
  addPlat(p) { const q = Object.assign({ dx: 0, dy: 0 }, p); q.bx = q.x; q.bt = q.top; q.id = this.nextId++; this.plats.push(q); return q; }
  // the highest thing under x (to stand robots on)
  groundAt(x) { let g = null; for (const p of this.plats) if (Math.abs(x - p.x) <= p.w / 2 && (!g || p.top > g.top)) g = p; return g; }
  addBot(k, x, team, o = {}) {
    const look = BOSS_LOOKS[o.look || (k === 'boss' ? 'admiral' : '')] || {};
    const def = BOTS[k], g = this.groundAt(x), r = look.r || def.r;
    let y = (g ? g.top : 0) + r + 0.02 + (o.drop || 0);
    for (const ro of this.rounds) if (Math.abs(x - ro.x) < ro.r) y = Math.max(y, ro.y + Math.sqrt(ro.r * ro.r - (x - ro.x) ** 2) + r);
    const hp = (o.hp || def.hp) + (team === 'crew' && !def.pet && this.mods && this.mods.armor ? 25 : 0);
    const b = { id: this.nextId++, k, def, team, x, y, vx: 0, vy: 0, r, mass: look.mass || def.mass, hp, max: hp, name: o.name || def.name, dead: null,
                ground: o.drop ? null : g, on: o.drop ? null : g, zero: 1, aimA: 0.6, hitT: -9, airT: 0,
                weapon: look.weapon || def.weapon, look: o.look || (k === 'boss' ? 'admiral' : null), col: look.color, volley: o.volley || 1, spawned: !!o.drop };
    this.bots.push(b); return b;
  }
  // a boss sheds armour as it takes damage: at half health it is about 30% easier to shove, nearly scrapped about 55%
  massOf(b) { return b.def.boss ? b.mass * (0.45 + 0.55 * b.hp / b.max) : b.mass; }
  alive(team) { return this.bots.filter(b => !b.dead && b.team === team); }
  nextOf(team) {
    const list = this.bots.filter(b => b.team === team && !b.def.pet), key = team === 'crew' ? 'ci' : 'ei';
    // your crew keeps one shooter until it is knocked out: Widget, then Sprocket, then Gizmo. The enemy takes turns.
    if (team === 'crew') return list.find(b => !b.dead) || null;
    for (let k = 1; k <= list.length; k++) { const i = (this[key] + k) % list.length; if (!list[i].dead) { this[key] = i; return list[i]; } }
    return null;
  }
  // enemies fly a bit further than your crew; Rivet halves what your crew takes, a heavy craft and bumpers take off more
  kbK(b) {
    if (b.team !== 'crew') return 1.3;
    if (b.k === 'rivet') return 1;
    return (this.anchored() ? 0.5 : 1) * (this.perks.heavy ? 0.75 : 1) * (this.mods.bumpers ? 0.7 : 1);
  }
  anchored() { return this.bots.some(b => b.k === 'rivet' && !b.dead); }
  // the weapon a bot throws: your crew's are upgraded copies
  wdef(b, type) { return b.team === 'crew' ? this.W[type] : WEAPONS[type]; }

  // ---------- shots ----------
  launch(b, type, ang, pow) {
    const d = this.wdef(b, type), dir = b.team === 'crew' ? 1 : -1, v = clamp(pow, 0.05, 1) * d.vmax;
    const ca = Math.cos(ang) * dir, sa = Math.sin(ang), reach = b.r * MUZZLE;
    const x = b.x + ca * reach, y = b.y + b.r * 0.55 + sa * reach;
    const s = this.addShot(type, d, x, y, ca * v, sa * v, b);
    b.aimA = ang;
    this.state = 'fly'; this.flyT = 0; this.quietT = 0;
    this.emit('fire', { x, y, vx: s.vx, vy: s.vy, weapon: type, team: b.team, id: b.id });
    return s;
  }
  addShot(type, def, x, y, vx, vy, from) {
    const s = { id: this.nextId++, type, def, x, y, vx, vy, team: from.team, from, t: 0, fuse: -1, hits: new Set(), bounces: 0, alive: true, stuck: null };
    this.shots.push(s); return s;
  }
  // set off your remote charges (it works in mid-air too); true if there was one
  detonate() {
    let any = false;
    for (const s of this.shots) if (s.alive && s.def.remote && s.team === 'crew') { this.burst(s, null); any = true; }
    return any;
  }
  // a remote charge glues itself to a platform, an obstacle or a bot, and rides along with it
  stick(s, obj, bot) {
    if (s.stuck) return;
    s.vx = 0; s.vy = 0;
    s.stuck = bot ? { bot, ox: s.x - bot.x, oy: s.y - bot.y } : { obj, ox: s.x - obj.x, oy: s.y - (obj.top !== undefined ? obj.top : obj.y) };
    this.emit('stick', { x: s.x, y: s.y, id: bot ? bot.id : 0 });
  }
  // a cluster bomb pops into bomblets that fan out
  split(s) {
    if (!s.alive) return; s.alive = false;
    const n = s.def.split, d = this.W.bomblet;
    this.emit('split', { x: s.x, y: s.y, n });
    for (let i = 0; i < n; i++) { const k = i / (n - 1) - 0.5; this.addShot('bomblet', d, s.x, s.y, s.vx * 0.55 + k * 4.2 + (this.rnd() - 0.5) * 0.6, Math.max(0, s.vy) * 0.4 + 1.5 + this.rnd() * 1.4, s.from); }
  }
  // the player's shot
  fire(ang, pow, type) {
    if (this.state !== 'aim' || this.turn !== 'player' || !this.shooter) return false;
    type = type || 'ball'; if (!(this.ammo[type] > 0)) return false;
    if (this.ammo[type] !== Infinity) this.ammo[type]--;
    this.shotsTaken++;
    return this.launch(this.shooter, type, clamp(ang, -0.75, 1.5), pow);
  }
  stepShots() {
    for (const s of this.shots) {
      if (!s.alive) continue;
      const d = s.def;
      if (s.stuck) {                                   // a charge riding along on whatever it stuck to
        s.t += DT;
        const st = s.stuck;
        if (st.bot && st.bot.dead) { s.stuck = null; s.vy = -1; }
        else if (st.bot) { s.x = st.bot.x + st.ox; s.y = st.bot.y + st.oy; }
        else { s.x = st.obj.x + st.ox; s.y = (st.obj.top !== undefined ? st.obj.top : st.obj.y) + st.oy; }
        if (s.t > d.wait) this.burst(s, null);
        continue;
      }
      const hit = flyStep(s, DT, this.plats, this.rounds);
      if (hit) {
        if (-hit.vn > 1.6) { s.bounces++; this.emit('bounce', { x: s.x, y: s.y, v: -hit.vn, weapon: s.type, k: hit.c.obj.k }); }
        if (d.impact) { this.burst(s, null); continue; }
        if (d.sticky) { this.stick(s, hit.c.obj, null); continue; }
        if (d.split) { this.split(s); continue; }
        if (d.fuse && s.fuse < 0) s.fuse = d.fuse;
      }
      // cluster bombs pop at the top of their arc
      if (d.split && s.vy < 0 && s.t > 0.12) { this.split(s); continue; }
      // robots: shots bounce off them, and hurt the first time they touch each one
      for (const b of this.bots) {
        if (b.dead || !s.alive) continue;
        if (b.team === s.team) continue;              // no friendly fire: shots fly straight through your own side
        const dist = botDist(b, s.x, s.y) - d.r; if (dist >= 0) continue;
        const cy = clamp(s.y, b.y, b.y + b.r * HEAD), L = Math.hypot(s.x - b.x, s.y - cy) || 1, nx = (s.x - b.x) / L, ny = (s.y - cy) / L;
        s.x -= nx * dist; s.y -= ny * dist;
        const sp = Math.hypot(s.vx, s.vy), first = !s.hits.has(b.id);
        if (first) {
          s.hits.add(b.id);
          const dir = Math.sign(s.vx) || (s.team === 'crew' ? 1 : -1), k = clamp(sp / 13, 0.3, 1.25), dk = s.team === 'foe' ? (s.from.def.dmgK || 1) : 1;
          const kb = d.kb * (d.impact ? 1 : k);
          this.push(b, dir * kb, kb >= 4 ? kb * 0.3 : 0);
          this.damage(b, Math.round(d.dmg * (d.impact ? 1 : k) * dk), s.x, s.y, s);
          if (d.impact) { this.burst(s, b); continue; }
          if (d.sticky) { this.stick(s, null, b); break; }
          if (d.split) { this.split(s); continue; }
          if (d.fuse && s.fuse < 0) s.fuse = d.fuse;
        }
        const vn = s.vx * nx + s.vy * ny;
        if (vn < 0) { const rest = Math.max(0.45, d.rest || 0); s.vx -= (1 + rest) * vn * nx; s.vy -= (1 + rest) * vn * ny; }
      }
      if (!s.alive || s.stuck) continue;
      if (s.fuse >= 0) { s.fuse -= DT; if (s.fuse < 0) { this.burst(s, null); continue; } }
      if (d.fuse && s.t > d.life) { this.burst(s, null); continue; }
      if (d.remote && s.t > d.wait) { this.burst(s, null); continue; }
      // the sea swallows everything; and things that leave the arena are gone
      if (s.y < -0.1) { s.alive = false; this.emit('splash', { x: s.x, y: 0, big: false, weapon: s.type }); continue; }
      if (s.x < -8 || s.x > this.width + 8 || s.y > 60 || s.t > d.life) { s.alive = false; continue; }
      if (!d.fuse && !d.impact && !d.remote && hit && Math.hypot(s.vx, s.vy) < 1.1) { s.alive = false; this.emit('fizzle', { x: s.x, y: s.y, weapon: s.type }); }
    }
    if (this.shots.length > 8) this.shots = this.shots.filter(s => s.alive);
  }
  // rockets and grenades: a blast that hurts and shoves everyone nearby (the bot hit directly took its share already)
  burst(s, skip) {
    if (!s.alive) return; s.alive = false;
    const bl = s.def.blast, x = s.x, y = s.y;
    this.emit('boom', { x, y, R: bl.R, big: bl.R > 2, weapon: s.type });
    const dk = s.team === 'foe' ? (s.from.def.dmgK || 1) : 1;
    for (const b of this.bots) {
      if (b.dead || b === skip || b.team === s.team) continue;
      const cy = clamp(y, b.y, b.y + b.r * HEAD), dx = b.x - x, dy = cy - y, dd = Math.hypot(dx, dy), reach = bl.R + b.r;
      if (dd > reach || this.shielded(x, y, b.x, cy)) continue;
      const f = clamp(1 - Math.max(0, dd - b.r) / bl.R, 0, 1), L = dd || 1;
      this.push(b, dx / L * bl.kb * f, (0.5 + Math.max(0, dy / L) * 0.5) * bl.kb * f * 0.6);
      this.damage(b, Math.round(bl.dmg * (0.3 + 0.7 * f) * dk), b.x, cy, s);
    }
  }
  // is there something solid between a blast and a bot? Walls, decks and cabins soak it up
  shielded(x0, y0, x1, y1) {
    for (const p of this.plats) {
      const l = p.x - p.w / 2 + 0.05, r = p.x + p.w / 2 - 0.05, bo = p.top - p.h + 0.05, to = p.top - 0.05;
      let t0 = 0, t1 = 1;
      for (const [o, d, lo, hi] of [[x0, x1 - x0, l, r], [y0, y1 - y0, bo, to]]) {
        if (Math.abs(d) < 1e-9) { if (o < lo || o > hi) { t0 = 2; break; } continue; }
        let a = (lo - o) / d, c = (hi - o) / d; if (a > c) [a, c] = [c, a];
        t0 = Math.max(t0, a); t1 = Math.min(t1, c); if (t0 > t1) break;
      }
      if (t0 <= t1) return true;
    }
    return false;
  }
  push(b, vx, vy) { const k = this.kbK(b) / this.massOf(b); b.vx += vx * k; b.vy += vy * k; if (vy > 0.3) { b.ground = null; b.on = null; } }
  damage(b, n, x, y, s) {
    if (b.dead || n <= 0) return;
    if (b.team === 'crew' && this.perks.armored) n = Math.max(1, Math.round(n * 0.8));
    const was = b.hp / b.max;
    b.hp = Math.max(0, b.hp - n); b.hitT = this.t;
    if (b.team === 'foe') this.stats.dmgDealt += n; else this.stats.dmgTaken += n;
    this.emit('hit', { x, y, dmg: n, id: b.id, team: b.team, weapon: s && s.type });
    if (b.hp <= 0) return this.ko(b, 'scrap');
    if (b.def.boss) {
      // armour plates fly off at two thirds and one third
      const now = b.hp / b.max;
      for (const q of [2 / 3, 1 / 3]) if (was > q && now <= q) this.emit('shed', { x: b.x, y: b.y + b.r, id: b.id, left: q < 0.5 ? 1 : 2 });
      for (const w of this.waves) if (!w.done && now <= w.hp) { w.done = true; this.pendingWaves = (this.pendingWaves || []).concat([w]); }
    }
  }
  // a boss calls in help: new bots drop onto the stage from above (at the start of the next step, not mid-loop)
  spawnWaves() {
    const ws = this.pendingWaves; this.pendingWaves = null;
    if (!this.alive('foe').some(b => b.def.boss)) return;
    for (const w of ws) {
      for (const [k, x, o] of w.foes) this.addBot(k, x, 'foe', Object.assign({ drop: 5 + this.rnd() * 1.5 }, o));
      this.emit('wave', { text: w.say || 'Reinforcements!' });
    }
  }
  // Granny patches up whoever is most hurt, at the start of each of your turns
  heal() {
    const g = this.bots.find(b => b.k === 'gran' && !b.dead); if (!g) return;
    const hurt = this.alive('crew').filter(b => !b.def.pet && b.hp < b.max).sort((a, b) => a.hp / a.max - b.hp / b.max)[0]; if (!hurt) return;
    const n = Math.min(g.def.heal, hurt.max - hurt.hp); hurt.hp += n; this.stats.healed += n;
    this.emit('heal', { id: hurt.id, from: g.id, n, x: hurt.x, y: hurt.y + hurt.r });
  }
  ko(b, how) {
    if (b.dead) return; b.dead = how; b.deadT = this.t;
    if (b.team === 'foe') { this.stats.ko++; if (how === 'overboard') this.stats.overboard++; }
    this.emit(how === 'overboard' ? 'overboard' : 'ko', { x: b.x, y: how === 'overboard' ? 0 : b.y + b.r * 0.4, id: b.id, team: b.team, k: b.k, color: b.def.color, r: b.r, last: this.alive(b.team).length === 0 });
  }

  // ---------- robots ----------
  movePlats() {
    for (const p of this.plats) {
      const nx = p.bx + (p.move ? Math.sin(this.t * p.move.sp + (p.ph || 0)) * p.move.ax : 0);
      const nt = p.bt + (p.bob ? Math.sin(this.t * 1.7 + (p.ph || 0)) * 0.05 * p.bob * (this.level.swell || 1) : 0);
      p.dx = nx - p.x; p.dy = nt - p.top; p.x = nx; p.top = nt;
    }
    if (this.pet && this.pet.on) { this.pet.x += this.pet.on.dx; this.pet.y = this.pet.on.top; }
  }
  stepBots() {
    for (const b of this.bots) {
      if (b.dead) continue;
      if (b.on) { b.x += b.on.dx; b.y += b.on.dy; }          // carried along by a bobbing raft or a jet ski
      const was = b.ground;
      b.vy -= BOT_G * DT; b.x += b.vx * DT; b.y += b.vy * DT;
      let ground = null;
      for (let k = 0; k < 3; k++) {
        const c = contact(b.x, b.y, b.r, this.plats, this.rounds); if (!c) break;
        b.x += c.nx * c.depth; b.y += c.ny * c.depth;
        const vn = b.vx * c.nx + b.vy * c.ny; if (vn < 0) { b.vx -= vn * c.nx; b.vy -= vn * c.ny; }
        if (c.ny > 0.6) ground = c.obj;
      }
      // Rivet the robo-dog keeps the crew from sliding off the edge (a big enough shove still does it)
      if (b.team === 'crew' && b.k !== 'rivet' && was && was.w && this.anchored() && Math.abs(b.vx) < 3.2 && b.vy <= 0.5) {
        const x0 = was.x - was.w / 2 + 0.08, x1 = was.x + was.w / 2 - 0.08;
        if (b.x < x0 || b.x > x1) { b.x = clamp(b.x, x0, x1); b.vx = 0; b.y = Math.max(b.y, was.top + b.r); b.vy = Math.max(0, b.vy); ground = was; if (!this.quiet && this.t - (b.gripT || -9) > 0.6) { b.gripT = this.t; this.emit('grip', { x: b.x, y: b.y, id: b.id }); } }
      }
      // ice is slippery: a shove keeps sliding
      if (ground) { const f = FRIC * DT * (ground.slick ? 0.2 : 1); b.vx = Math.abs(b.vx) <= f ? 0 : b.vx - Math.sign(b.vx) * f; b.airT = 0; } else b.airT += DT;
      if (b.spawned && !b.homePlat && ground && ground.w && b.vy <= 0.01) { b.homePlat = ground; b.homeOff = b.x - ground.x; }
      if (ground && !was && !this.quiet && b.landV > 4) this.emit('land', { x: b.x, y: b.y - b.r, id: b.id, v: b.landV });
      b.landV = -b.vy;
      b.ground = ground; b.on = ground && ground.w ? ground : null;
      // walk back to your spot once the shove is over
      b.walk = 0;
      if (ground && ground === b.homePlat && this.t - b.hitT > 0.35 && Math.abs(b.vx) < 0.4 && !this.quiet) {
        const dx = ground.x + b.homeOff - b.x;
        if (Math.abs(dx) > 0.05) { b.x += Math.sign(dx) * Math.min(Math.abs(dx), WALK * DT); b.walk = Math.sign(dx); }
      }
      if (b.y < -0.15 || b.x < -12 || b.x > this.width + 12) this.ko(b, 'overboard');
    }
    // robots shove each other along (mostly sideways): a hit bot can knock its neighbour off
    const live = this.bots.filter(b => !b.dead);
    for (let i = 0; i < live.length; i++) for (let j = i + 1; j < live.length; j++) {
      const a = live[i], b = live[j], dx = b.x - a.x, dy = b.y - a.y, R = a.r + b.r - 0.08;
      if (Math.abs(dx) >= R || Math.abs(dy) > R) continue;
      const over = R - Math.abs(dx), s = Math.sign(dx) || 1, ma = a.mass, mb = b.mass;
      a.x -= s * over * mb / (ma + mb); b.x += s * over * ma / (ma + mb);
      const rel = (b.vx - a.vx) * s;
      if (rel < 0) { const p = -(1 + 0.25) * rel / (1 / ma + 1 / mb); a.vx -= s * p / ma; b.vx += s * p / mb; }
    }
  }
  settled() { for (const b of this.bots) if (!b.dead && (!b.ground || Math.abs(b.vx) > 0.05 || b.walk)) return false; return true; }

  // ---------- turns ----------
  step() {
    this.t += DT;
    if (this.pendingWaves) this.spawnWaves();
    this.movePlats(); this.stepShots(); this.stepBots();
    this.flow();
  }
  flow() {
    if (this.state === 'won' || this.state === 'lost') return;
    if (this.state === 'fly') {
      this.flyT += DT;
      // a boss with a volley fires again a moment after its first shot
      if (this.volleyLeft > 0) {
        this.volleyT -= DT;
        const b = this.shooter;
        if (!b || b.dead) this.volleyLeft = 0;
        else if (this.volleyT <= 0) { this.volleyLeft--; this.volleyT = 0.6; const p = this.aim(b, this.acc()); if (p) { this.stats.foeShots++; this.launch(b, p.type, p.a, p.p); } }
      }
      const quiet = !this.volleyLeft && !this.shots.some(s => s.alive) && this.settled();
      this.quietT = quiet ? this.quietT + DT : 0;
      if (this.quietT > 0.45 || this.flyT > 12) { for (const s of this.shots) if (s.alive && s.def.remote) this.burst(s, null); else s.alive = false; this.volleyLeft = 0; this.endTurn(); }
    } else if (this.state === 'think') {
      this.thinkT -= DT;
      if (this.plan) this.shooter.aimA += (this.plan.a - this.shooter.aimA) * Math.min(1, DT * 4);
      if (this.thinkT <= 0) {
        const b = this.shooter, p = this.plan;
        if (b && !b.dead && p) { this.stats.foeShots++; b.zero = Math.max(0.55, b.zero * 0.85); this.launch(b, p.type, p.a, p.p); this.volleyLeft = b.volley - 1; this.volleyT = 0.6; }
        else this.endTurn();
      }
    }
  }
  acc() { return this.level.acc === undefined ? 0.08 : this.level.acc; }
  endTurn() {
    if (!this.alive('foe').length) return this.finish(true);
    if (!this.alive('crew').some(b => !b.def.pet)) return this.finish(false);     // Rivet alone can't fight
    if (this.turn === 'player') {
      this.turn = 'enemy'; this.shooter = this.nextOf('foe'); this.state = 'think'; this.thinkT = 1.25;
      this.plan = this.aim(this.shooter, this.acc());
    } else {
      this.turn = 'player'; this.round++; this.shooter = this.nextOf('crew'); this.state = 'aim'; this.plan = null;
      this.heal();
    }
    this.emit('turn', { turn: this.turn, id: this.shooter.id, volley: this.turn === 'enemy' ? this.shooter.volley : 1 });
  }
  finish(win) {
    this.state = win ? 'won' : 'lost';
    const par = this.level.par || 5, n = this.shotsTaken;
    this.result = { win, shots: n, par, stars: win ? (n <= par ? 3 : n <= par + 2 ? 2 : 1) : 0, ko: this.stats.ko, overboard: this.stats.overboard };
    this.emit(win ? 'won' : 'lost', this.result);
  }
  run(seconds) { const n = Math.round(seconds / DT); for (let i = 0; i < n; i++) this.step(); }

  // ---------- aiming (the enemy's, and the autoplayer's in tools/check.js) ----------
  // fly a ghost shot through the scenery and return how close it comes to the target (<= 0 is a hit).
  trace(b, type, a, p, target) {
    const d = this.wdef(b, type), dir = b.team === 'crew' ? 1 : -1, v = p * d.vmax, ca = Math.cos(a) * dir, sa = Math.sin(a), reach = b.r * MUZZLE;
    const s = { def: d, x: b.x + ca * reach, y: b.y + b.r * 0.55 + sa * reach, vx: ca * v, vy: sa * v, t: 0 };
    let miss = 1e9, fuse = -1;
    const dtt = 1 / 60, near = R => Math.min(miss, Math.hypot(s.x - target.x, s.y - target.y) - R);
    for (let i = 0; i < 420; i++) {
      const hit = flyStep(s, dtt, this.plats, this.rounds);
      const m = botDist(target, s.x, s.y) - d.r;
      if (m < miss) miss = m;
      if (m <= 0) return d.blast || d.split ? -0.5 : 0;
      // roughly: a charge goes off where it sticks, a cluster sprays around where it pops
      if (d.sticky && hit) return near(d.blast.R * 0.6);
      if (d.split && (hit || (s.vy < 0 && i > 6))) return near(1.6);
      if (hit && d.impact) return d.blast ? Math.min(miss, Math.hypot(s.x - target.x, s.y - target.y) - d.blast.R * 0.6) : miss;
      if (hit && d.fuse && fuse < 0) fuse = d.fuse;
      if (fuse >= 0 && (fuse -= dtt) < 0) return Math.min(miss, Math.hypot(s.x - target.x, s.y - target.y) - d.blast.R * 0.55);
      if (s.y < -0.1 || s.x < -8 || s.x > this.width + 8) break;
    }
    return miss;
  }
  gauss() { let u = 0, v = 0; while (!u) u = this.rnd(); while (!v) v = this.rnd(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(6.2832 * v); }
  aim(b, noise, type) {
    if (!b) return null;
    const foes = this.alive(b.team === 'crew' ? 'foe' : 'crew'); if (!foes.length) return null;
    const weakest = foes.reduce((m, o) => o.hp < m.hp ? o : m, foes[0]);
    const target = this.rnd() < 0.55 ? weakest : foes[(this.rnd() * foes.length) | 0];
    type = type || b.weapon || 'ball';
    let best = null; const good = [];
    for (let a = -0.45; a <= 1.46; a += 0.035) for (let p = 0.3; p <= 1.0001; p += 0.028) {
      const m = this.trace(b, type, a, p, target);
      if (!best || m < best.m) best = { a, p, m };
      if (m <= 0) good.push({ a, p, m });
    }
    const pick = good.length ? good[(this.rnd() * good.length) | 0] : best;
    const sd = noise * (b.def.acc || 1) * b.zero;
    return { type, target: target.id, a: pick.a + this.gauss() * sd, p: clamp(pick.p + this.gauss() * sd * 0.5, 0.2, 1), sure: good.length > 0 };
  }
}

/* =====================================================================
   LEVELS: a tiny builder and the world registry.
   Level files call CraftWars.world(meta, [levels]). Your craft always sits on the left (x 1.5 to 8.5);
   the sea is y = 0 and every helper takes the top edge of what it builds.
   ===================================================================== */
class LB {
  constructor() { this.plats = []; this.rounds = []; this.foes = []; }
  raft(x, w = 5, o = {}) { this.plats.push(Object.assign({ x, top: 0.45, w, h: 1.1, k: 'raft', bob: 1, ph: x * 0.7 }, o)); return 0.45; }
  barge(x, w, top = 1.3) { this.plats.push({ x, top, w, h: top + 1.4, k: 'ship', bob: 0.4, ph: x }); return top; }
  cliff(x, top, w) { this.plats.push({ x, top, w, h: top + 3, k: 'cliff' }); return top; }
  wall(x, top, w = 0.8, base = -3) { this.plats.push({ x, top, w, h: top - base, k: 'wall' }); return top; }
  crate(x, yb, s = 1.2) { this.plats.push({ x, top: yb + s, w: s, h: s, k: 'crate' }); return yb + s; }
  // a deck on stilts standing in the water; slide: draw a water slide from it down to the sea
  tower(x, top, w = 3, slide = 0) { this.plats.push({ x, top, w, h: 0.5, k: 'tower', legs: true, slide }); return top; }
  // a hover jet ski that zips back and forth
  jet(x, ax = 3, sp = 0.6) { this.plats.push({ x, top: 0.6, w: 2.6, h: 0.6, k: 'jet', move: { ax, sp }, ph: x }); return 0.6; }
  // a slippery ice floe: shoved bots keep sliding
  floe(x, w = 4, top = 0.5) { this.plats.push({ x, top, w, h: top + 1.4, k: 'ice', slick: true, bob: 1.2, ph: x * 0.9 }); return top; }
  // an iceberg: a tall slippery cliff
  berg(x, top, w) { this.plats.push({ x, top, w, h: top + 3, k: 'berg', slick: true }); return top; }
  // a raft of cooled lava rock that drifts slowly back and forth
  lava(x, w = 4, ax = 0, sp = 0.4) { this.plats.push(Object.assign({ x, top: 0.5, w, h: 1.2, k: 'basalt', bob: 0.6, ph: x }, ax ? { move: { ax, sp } } : {})); return 0.5; }
  hippo(x, r = 1.7) { this.rounds.push({ x, y: r * 0.35, r, k: 'hippo' }); }
  duck(x, r = 0.9) { this.rounds.push({ x, y: r * 0.4, r, k: 'duck' }); }
  buoy(x, r = 0.55) { this.rounds.push({ x, y: r * 0.5, r, k: 'buoy' }); }
  foe(k, x, o) { this.foes.push(Object.assign({ k, x }, o)); }
  done(meta) { return Object.assign({ plats: this.plats, rounds: this.rounds, foes: this.foes, width: 36, par: 5, acc: 0.08 }, meta); }
}
const WORLDS = [], LEVELS = [];
// Level ids are positions in the whole list and saves are keyed by id: only ever add worlds at the end.
//   meta:   { name, sub, theme }
//   levels: [{ name, hint, par, acc, build(b) { ... } }]
function world(meta, levels) {
  const wi = WORLDS.length;
  WORLDS.push(Object.assign({ index: wi }, meta));
  levels.forEach((d, k) => {
    const b = new LB(); if (d.build) d.build(b);
    const m = Object.assign({}, d); delete m.build;
    LEVELS.push(b.done(Object.assign({ id: LEVELS.length + 1, world: wi, theme: meta.theme, boss: k === levels.length - 1 }, m)));
  });
}

root.CraftWars = { MUZZLE, GRAV, BOT_G, DT, clamp, WEAPONS, PLAYER_WEAPONS, UPGRADES, HIRES, BOTS, BOSS_LOOKS, CRAFTS, OLD_TIERS, craftPerks, craftLayout, contact, flyStep, botDist, HEAD, mulberry, Sim, LB, WORLDS, LEVELS, world };
})(typeof window !== 'undefined' ? window : globalThis);
