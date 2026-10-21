/* epoch.war core: ages, units, turrets, the battle simulation and the computer opponent.
   No DOM here, so tools/sim.js can play whole matches in node. Published as the global EW. */
(function (root) {
"use strict";
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

/* =====================================================================
   CONTENT: 8 ages. Every age scales the same templates; per-unit overrides add flavour.
   Fighting power (hp x dmg) grows a little faster than cost, so evolving is always worth it
   ===================================================================== */
const COST_M = [1, 5, 20, 70, 220, 650, 1800, 5000];
const POW_M = COST_M.map((c, i) => Math.sqrt(c) * (1 + 0.02 * i));
const XP_NEXT = COST_M.slice(0, -1).map(c => 13000 * c);                 // roughly 110 kills to leave an age
const BASE_HP = POW_M.map(p => Math.round(5400 * Math.pow(p, 0.95) / 100) * 100);
const SLOT_COST = [0, 1000, 3000, 7500, 20000, 60000];
const UNIT_T = {
  light:  { cost: 15,  hp: 55,  dmg: 16, range: 22,  cd: 1.0,  speed: 46, train: 1.0, w: 26 },
  ranged: { cost: 25,  hp: 42,  dmg: 11, range: 170, cd: 1.15, speed: 46, train: 1.3, w: 26 },
  heavy:  { cost: 100, hp: 180, dmg: 42, range: 26,  cd: 1.3,  speed: 58, train: 2.8, w: 44 },
};
const TURRET_T = [
  { cost: 100, dmg: 14, cd: 1.5,  range: 330, splash: 0 },
  { cost: 250, dmg: 6,  cd: 0.32, range: 280, splash: 0 },
  { cost: 500, dmg: 34, cd: 2.3,  range: 400, splash: 55 },
];
const AGES = [
  { name: 'Stone Age', sky: ['#ffb36b', '#ffe3b0'], ground: '#9a6a3a', scenery: 'volcano', base: 'cave',
    units: [{ name: 'Clubber', role: 'light', look: { kind: 'foot', weapon: 'club', hat: 'hair' } },
            { name: 'Slinger', role: 'ranged', proj: 'rock', look: { kind: 'foot', weapon: 'sling', hat: 'hair' } },
            { name: 'Raptor Rider', role: 'heavy', look: { kind: 'rider', mount: 'raptor', weapon: 'spear', hat: 'bone' } }],
    turrets: [{ name: 'Rock Flinger', look: 'catapult', proj: 'rock' }, { name: 'Egg Gatling', look: 'gatling', proj: 'egg' }, { name: 'Boulder Sling', look: 'bigcatapult', proj: 'boulder' }],
    special: { name: 'Meteor Shower', fx: 'meteor', icon: '☄️' } },
  { name: 'Castle Age', sky: ['#6fd0ff', '#dff6ff'], ground: '#5cc84c', scenery: 'hills', base: 'castle',
    units: [{ name: 'Swordsman', role: 'light', look: { kind: 'foot', weapon: 'sword', hat: 'kettle', shield: true } },
            { name: 'Archer', role: 'ranged', proj: 'arrow', range: 190, look: { kind: 'foot', weapon: 'bow', hat: 'hood' } },
            { name: 'Knight', role: 'heavy', look: { kind: 'rider', mount: 'horse', weapon: 'lance', hat: 'greathelm' } }],
    turrets: [{ name: 'Small Catapult', look: 'catapult', proj: 'rock' }, { name: 'Ballista', look: 'ballista', proj: 'bolt' }, { name: 'Fire Catapult', look: 'bigcatapult', proj: 'fire' }],
    special: { name: 'Arrow Rain', fx: 'arrows', icon: '🏹' } },
  { name: 'Renaissance', sky: ['#ffd27a', '#fff3d6'], ground: '#8fbf5a', scenery: 'windmills', base: 'fort',
    units: [{ name: 'Duelist', role: 'light', look: { kind: 'foot', weapon: 'rapier', hat: 'plume' } },
            { name: 'Musketeer', role: 'ranged', proj: 'bullet', range: 200, look: { kind: 'foot', weapon: 'musket', hat: 'tricorn' } },
            { name: 'Cannoneer', role: 'heavy', proj: 'ball', range: 150, speed: 40, look: { kind: 'vehicle', body: 'cannoncart' } }],
    turrets: [{ name: 'Small Cannon', look: 'cannon', proj: 'ball' }, { name: 'Volley Gun', look: 'gatling', proj: 'bullet' }, { name: 'Explosive Mortar', look: 'mortar', proj: 'bomb' }],
    special: { name: 'Artillery Strike', fx: 'artillery', icon: '💥' } },
  { name: 'Industrial Age', sky: ['#b8a89a', '#efe2cf'], ground: '#6a5a4a', scenery: 'factories', base: 'factory',
    units: [{ name: 'Rivet Brawler', role: 'light', look: { kind: 'foot', weapon: 'wrench', hat: 'cap' } },
            { name: 'Steam Rifleman', role: 'ranged', proj: 'bullet', range: 210, look: { kind: 'foot', weapon: 'steamgun', hat: 'goggles' } },
            { name: 'Steam Walker', role: 'heavy', proj: 'ball', range: 140, look: { kind: 'vehicle', body: 'steamwalker' } }],
    turrets: [{ name: 'Gatling Gun', look: 'gatling', proj: 'bullet' }, { name: 'Steam Cannon', look: 'cannon', proj: 'ball' }, { name: 'Tesla Coil', look: 'tesla', proj: 'zap' }],
    special: { name: 'Airship Raid', fx: 'airship', icon: '🎈' } },
  { name: 'Modern Age', sky: ['#9fb4cc', '#e6edf5'], ground: '#7a8a6a', scenery: 'city', base: 'bunker',
    units: [{ name: 'Commando', role: 'light', look: { kind: 'foot', weapon: 'knife', hat: 'beret' } },
            { name: 'Rifleman', role: 'ranged', proj: 'bullet', range: 220, look: { kind: 'foot', weapon: 'rifle', hat: 'helmet' } },
            { name: 'Tank', role: 'heavy', proj: 'shell', range: 160, look: { kind: 'vehicle', body: 'tank' } }],
    turrets: [{ name: 'Machine Gun', look: 'mg', proj: 'bullet' }, { name: 'Rocket Pod', look: 'rocket', proj: 'rocket' }, { name: 'Twin Cannon', look: 'twin', proj: 'shell' }],
    special: { name: 'Bombing Run', fx: 'bombing', icon: '✈️' } },
  { name: 'Digital Age', sky: ['#0e2a3a', '#1f6a7a'], ground: '#1a3a4a', night: true, scenery: 'grid', base: 'server',
    units: [{ name: 'Robo Brawler', role: 'light', look: { kind: 'foot', weapon: 'fists', hat: 'robohead' } },
            { name: 'Drone Pilot', role: 'ranged', proj: 'pixel', range: 230, look: { kind: 'foot', weapon: 'remote', hat: 'headset', drone: true } },
            { name: 'Siege Bot', role: 'heavy', proj: 'pixel', range: 150, look: { kind: 'vehicle', body: 'siegebot' } }],
    turrets: [{ name: 'Pixel Blaster', look: 'mg', proj: 'pixel' }, { name: 'Drone Hive', look: 'rocket', proj: 'rocket' }, { name: 'Firewall Beam', look: 'laser', proj: 'laser' }],
    special: { name: 'System Crash', fx: 'glitch', icon: '⚡' } },
  { name: 'Future Age', sky: ['#1b0d36', '#5a2470'], ground: '#3a2a6a', night: true, scenery: 'neon', base: 'spire',
    units: [{ name: 'Plasma Blade', role: 'light', look: { kind: 'foot', weapon: 'plasma', hat: 'visor' } },
            { name: 'Blaster', role: 'ranged', proj: 'laser', range: 240, look: { kind: 'foot', weapon: 'blaster', hat: 'visor' } },
            { name: 'War Mech', role: 'heavy', proj: 'laser', range: 170, look: { kind: 'vehicle', body: 'mech' } }],
    turrets: [{ name: 'Titanium Shooter', look: 'mg', proj: 'laser' }, { name: 'Laser Cannon', look: 'laser', proj: 'laser' }, { name: 'Ion Ray', look: 'ion', proj: 'beam', range: 985, cd: 2.6, dmg: 3.2 }],
    special: { name: 'Orbital Laser', fx: 'orbital', icon: '🛰️' } },
  { name: 'Cosmic Age', sky: ['#05030f', '#2a1060'], ground: '#241a4a', night: true, scenery: 'space', base: 'crystal',
    units: [{ name: 'Star Knight', role: 'light', look: { kind: 'foot', weapon: 'starlance', hat: 'astro' } },
            { name: 'Void Gunner', role: 'ranged', proj: 'void', range: 250, look: { kind: 'foot', weapon: 'voidgun', hat: 'astro' } },
            { name: 'Saucer', role: 'heavy', proj: 'void', range: 180, look: { kind: 'vehicle', body: 'saucer' } },
            { name: 'Titan', role: 'super', look: { kind: 'foot', weapon: 'cannonarm', hat: 'crown', big: true } }],
    turrets: [{ name: 'Gravity Cannon', look: 'cannon', proj: 'void' }, { name: 'Nova Repeater', look: 'mg', proj: 'void' }, { name: 'Black Hole Lobber', look: 'mortar', proj: 'blackhole' }],
    special: { name: 'Supernova', fx: 'supernova', icon: '🌟' } },
];
// build the final stat lines
AGES.forEach((A, ai) => {
  A.units = A.units.map((u, i) => {
    const T = UNIT_T[u.role === 'super' ? 'heavy' : u.role], cm = COST_M[ai], pm = POW_M[ai];
    const s = { id: `u${ai}${i}`, age: ai, name: u.name, role: u.role, look: u.look, proj: u.proj || null,
      cost: Math.round(T.cost * cm), hp: Math.round(T.hp * pm), dmg: Math.round(T.dmg * pm), range: u.range || T.range, cd: T.cd, speed: u.speed || T.speed, train: T.train, w: T.w };
    if (u.role === 'super') Object.assign(s, { cost: s.cost * 6, hp: s.hp * 7, dmg: s.dmg * 4, cd: 1.1, speed: 38, train: 6, w: 56 });
    s.ranged = s.range > 60;
    return s;
  });
  A.turrets = A.turrets.map((t, i) => { const T = TURRET_T[i]; return { id: `t${ai}${i}`, age: ai, name: t.name, look: t.look, proj: t.proj,
    cost: Math.round(T.cost * COST_M[ai]), dmg: Math.round(T.dmg * POW_M[ai] * (t.dmg || 1)), cd: t.cd || T.cd, range: t.range || T.range, splash: T.splash, beam: t.proj === 'beam' }; });
  A.special.dmg = Math.round(60 * POW_M[ai]);
});
const LAST = AGES.length - 1;
const ALL = {}; for (const A of AGES) { for (const u of A.units) ALL[u.id] = u; for (const t of A.turrets) ALL[t.id] = t; }
// mult: enemy troop health and damage. econ: the computer's income, and edge: how many more troops than you it may field.
// Both shrink as its troops get stronger, so higher difficulties fight harder rather than wider
const DIFFICULTY = { normal: { name: 'Normal', mult: 1, econ: 1.5, edge: 3 }, harder: { name: 'Harder', mult: 1.3, econ: 0.6, edge: 1 }, impossible: { name: 'Impossible', mult: 2, econ: 0.5, edge: 0 } };

/* ---------------- the armory, base repair and the rest of the base ---------------- */
const ARMORY = { weapons: { name: 'Weapons', icon: '⚔️', per: 0.1 }, armor: { name: 'Armor', icon: '🛡️', per: 0.1 }, max: 5 };
const armoryCost = (S, kind) => Math.round(200 * COST_M[S.age] * (S.armory[kind] + 1));
const REPAIR = { share: 0.15, cd: 30 };
const repairCost = S => Math.round(150 * COST_M[S.age]);

/* =====================================================================
   BATTLE
   x runs from 0 (your base) to FIELD (theirs). Side 0 walks right, side 1 walks left.
   ===================================================================== */
const FIELD = 1280, FRONT = [150, 1130], HOLD_X = 520;
// turret slots, bottom to top: the lowest one sticks out furthest (that's the ion ray trick)
const SLOTS = [{ dx: 70, h: 92 }, { dx: 40, h: 156 }, { dx: 20, h: 214 }, { dx: 0, h: 268 }, { dx: 0, h: 322 }, { dx: 0, h: 376 }];
const SPECIAL_CD = 60, QUEUE_MAX = 5;
// the computer's economy. It needs to keep sending troops (killing them is where your gold comes from), just never a flood
const AI = { income: 3.0, gap: 1.3, mine: 1.0 };
function tuneAI(o) { Object.assign(AI, o); }
// how fast each kind of projectile flies (units per second): slow enough to see
const PROJ_SPEED = { rock: 330, egg: 420, boulder: 300, fire: 320, arrow: 520, bolt: 560, bullet: 820, ball: 340, bomb: 300, shell: 520, rocket: 440, laser: 700, zap: 900, pixel: 640, void: 520, blackhole: 260 };
function newSide(i) { return { i, age: 0, gold: 175, xp: 0, baseHp: BASE_HP[0], baseMax: BASE_HP[0], slots: 1, turrets: SLOTS.map(() => null), queue: [], trainT: 0, special: 0, repair: 0, armory: { weapons: 0, armor: 0 }, hold: false, kills: 0, lost: 0, spent: 0 }; }
class Battle {
  constructor(diff, rnd) {
    this.rnd = rnd || Math.random; this.diff = DIFFICULTY[diff] || DIFFICULTY.normal; this.diffId = diff;
    this.s = [newSide(0), newSide(1)]; this.units = []; this.shots = []; this.drops = []; this.events = []; this.t = 0; this.over = null; this.nextId = 1;
    this.ai = { t: 0, ageT: 0 };
  }
  emit(e) { this.events.push(e); }
  drain() { const e = this.events; this.events = []; return e; }
  dir(side) { return side === 0 ? 1 : -1; }
  slotX(side, k) { return side === 0 ? FRONT[0] - 60 + SLOTS[k].dx : FRONT[1] + 60 - SLOTS[k].dx; }
  /* ---------------- player actions (the AI uses the same ones) ---------------- */
  canTrain(side, id) { const S = this.s[side], u = ALL[id]; return u && u.age === S.age && S.gold >= u.cost && S.queue.length < QUEUE_MAX; }
  train(side, id) { if (!this.canTrain(side, id)) return false; const S = this.s[side]; S.gold -= ALL[id].cost; S.spent += ALL[id].cost; S.queue.push(id); if (S.queue.length === 1) S.trainT = 0; return true; }
  canEvolve(side) { const S = this.s[side]; return S.age < LAST && S.xp >= XP_NEXT[S.age]; }
  evolve(side) {
    if (!this.canEvolve(side)) return false; const S = this.s[side];
    S.age++; const gain = BASE_HP[S.age] - S.baseMax; S.baseMax = BASE_HP[S.age]; S.baseHp = Math.min(S.baseMax, S.baseHp + gain);
    for (const id of S.queue) S.gold += ALL[id].cost;                   // whatever was still training belongs to the old age: refund it
    S.queue = []; S.trainT = 0;
    this.emit({ type: 'evolve', side, age: S.age }); return true;
  }
  buySlot(side) { const S = this.s[side]; if (S.slots >= SLOTS.length || S.gold < SLOT_COST[S.slots]) return false; S.gold -= SLOT_COST[S.slots]; S.spent += SLOT_COST[S.slots]; S.slots++; this.emit({ type: 'slot', side }); return true; }
  placeTurret(side, k, id) {
    const S = this.s[side], t = ALL[id];
    if (!t || t.age !== S.age || k >= S.slots || S.turrets[k] || S.gold < t.cost) return false;
    S.gold -= t.cost; S.spent += t.cost; S.turrets[k] = { id, cd: 0.5, aim: 0 }; this.emit({ type: 'build', side, k }); return true;
  }
  sellTurret(side, k) { const S = this.s[side], tu = S.turrets[k]; if (!tu) return false; S.gold += Math.floor(ALL[tu.id].cost / 2); S.turrets[k] = null; this.emit({ type: 'sell', side, k }); return true; }
  canRepair(side) { const S = this.s[side]; return S.repair <= 0 && S.baseHp < S.baseMax && S.gold >= repairCost(S); }
  repair(side) {
    if (!this.canRepair(side)) return false; const S = this.s[side];
    S.gold -= repairCost(S); S.spent += repairCost(S); S.repair = REPAIR.cd;
    const h = Math.min(S.baseMax - S.baseHp, Math.round(S.baseMax * REPAIR.share)); S.baseHp += h;
    this.emit({ type: 'repair', side, hp: h }); return true;
  }
  canUpgrade(side, kind) { const S = this.s[side]; return S.armory[kind] < ARMORY.max && S.gold >= armoryCost(S, kind); }
  upgrade(side, kind) { if (!this.canUpgrade(side, kind)) return false; const S = this.s[side], c = armoryCost(S, kind); S.gold -= c; S.spent += c; S.armory[kind]++; this.emit({ type: 'upgrade', side, kind }); return true; }
  setHold(side, on) { this.s[side].hold = !!on; }
  canSpecial(side) { return this.s[side].special <= 0; }
  special(side) {
    const S = this.s[side]; if (S.special > 0) return false; S.special = SPECIAL_CD;
    const A = AGES[S.age], fx = A.special.fx, sweep = fx === 'orbital' || fx === 'supernova', n = sweep ? 14 : 30;
    for (let i = 0; i < n; i++) {
      const k = sweep ? i / (n - 1) : this.rnd();                                  // lasers and the supernova sweep; the rest rain at random
      const x = side === 0 ? FRONT[0] + 80 + k * (FRONT[1] - FRONT[0] - 80) : FRONT[1] - 80 - k * (FRONT[1] - FRONT[0] - 80);
      this.drops.push({ side, x, t: (fx === 'bombing' || fx === 'airship' ? k * 1.8 : sweep ? k * 1.4 : this.rnd() * 2.2) + 0.6, dmg: A.special.dmg, r: fx === 'supernova' ? 75 : 55, fx });
    }
    this.emit({ type: 'special', side, fx }); return true;
  }
  /* ---------------- simulation ---------------- */
  mults(side) { const S = this.s[side], m = side === 1 ? this.diff.mult : 1; return { hp: m * (1 + ARMORY.armor.per * S.armory.armor), dmg: m * (1 + ARMORY.weapons.per * S.armory.weapons) }; }
  spawn(side, id) {
    const b = ALL[id], m = this.mults(side);
    const u = { uid: this.nextId++, id, side, x: FRONT[side] + this.dir(side) * 10, hp: b.hp * m.hp, max: b.hp * m.hp, dmgM: m.dmg, cd: 0.3, atk: 0, walk: 0 };
    this.units.push(u); this.emit({ type: 'spawn', side, id }); return u;
  }
  step(dt) {
    if (this.over) return;
    this.t += dt;
    for (const S of this.s) {
      S.special = Math.max(0, S.special - dt); S.repair = Math.max(0, S.repair - dt);
      if (S.queue.length) {
        S.trainT += dt;
        const id = S.queue[0], b = ALL[id];
        // a fresh unit waits until there is room at the gate
        const blocked = this.units.some(u => u.side === S.i && Math.abs(u.x - FRONT[S.i]) < b.w + 6);
        if (S.trainT >= b.train && !blocked) { S.queue.shift(); S.trainT = 0; this.spawn(S.i, id); }
      }
    }
    // order each side's units front to back
    const lines = [0, 1].map(side => this.units.filter(u => u.side === side).sort((a, b) => (b.x - a.x) * this.dir(side)));
    for (const side of [0, 1]) {
      const own = lines[side], foe = lines[1 - side], d = this.dir(side), enemyFront = foe[0], hold = this.s[side].hold;
      own.forEach((u, idx) => {
        const b = ALL[u.id]; u.cd -= dt; u.atk = Math.max(0, u.atk - dt);
        // what is the closest thing to hit: their front unit, or their base
        let target = null, dist;
        if (enemyFront) { target = enemyFront; dist = (enemyFront.x - u.x) * d - (b.w + ALL[enemyFront.id].w) / 2; }
        const baseDist = (FRONT[1 - side] - u.x) * d - b.w / 2;
        if (!target || baseDist < dist) { target = 'base'; dist = baseDist; }
        // shoot whenever something is in range; ranged troops keep closing in while they shoot, so the lines actually meet
        if (dist <= b.range && u.cd <= 0) { u.cd = b.cd; u.atk = 0.35; this.attack(u, target); }
        const stopAt = b.ranged ? Math.min(b.range, 34) : b.range;
        if (dist <= stopAt) { u.walk = 0; return; }
        // otherwise walk, unless a friend is in the way (or you told them to hold the line)
        const ahead = idx > 0 ? own[idx - 1] : null;
        const gap = ahead ? (ahead.x - u.x) * d - (b.w + ALL[ahead.id].w) / 2 : 1e9;
        let room = Math.min(gap - 4, dist - stopAt + 1);
        if (hold) room = Math.min(room, (side === 0 ? HOLD_X - u.x : u.x - (FIELD - HOLD_X)));
        if (room > 0) { const mv = Math.min(room, b.speed * dt); u.x += d * mv; u.walk += mv; } else u.walk = 0;
      });
    }
    // turrets
    for (const S of this.s) S.turrets.forEach((tu, k) => {
      if (!tu) return; const t = ALL[tu.id]; tu.cd -= dt; tu.aim = Math.max(0, tu.aim - dt);
      const sx = this.slotX(S.i, k), d = this.dir(S.i);
      let best = null, bd = 1e9;
      for (const u of this.units) if (u.side !== S.i) { const dd = (u.x - sx) * d; if (dd > 0 && dd <= t.range && dd < bd) { bd = dd; best = u; } }
      const baseD = (FRONT[1 - S.i] - sx) * d;
      if (!best && t.range >= baseD) best = 'base';                       // only something with a very long reach gets this far
      if (best && tu.cd <= 0) { tu.cd = t.cd; tu.aim = 0.25; this.fire({ side: S.i, dmg: t.dmg, splash: t.splash, proj: t.proj, beam: t.beam, turret: true, from: { x: sx, y: SLOTS[k].h }, target: best }); }
    });
    // projectiles + special drops
    for (let i = this.shots.length - 1; i >= 0; i--) {
      const s = this.shots[i]; s.t += dt;
      if (s.t >= s.dur) { this.shots.splice(i, 1); this.land(s); }
    }
    for (let i = this.drops.length - 1; i >= 0; i--) {
      const d = this.drops[i]; d.t -= dt;
      if (d.t <= 0) { this.drops.splice(i, 1); this.emit({ type: 'impact', x: d.x, fx: d.fx, big: true }); this.area(d.side, d.x, d.r, d.dmg, 0); }
    }
    // the dead
    for (let i = this.units.length - 1; i >= 0; i--) {
      const u = this.units[i]; if (u.hp > 0) continue;
      this.units.splice(i, 1); const b = ALL[u.id], killer = this.s[1 - u.side], owner = this.s[u.side];
      killer.gold += Math.round(b.cost * 1.3); killer.xp += b.cost * 4; killer.kills++; owner.xp += b.cost; owner.lost++;
      this.emit({ type: 'die', side: u.side, id: u.id, x: u.x, gold: Math.round(b.cost * 1.3) });
    }
    for (const S of this.s) if (S.baseHp <= 0 && !this.over) { S.baseHp = 0; this.over = { winner: 1 - S.i, t: this.t }; this.emit({ type: 'over', winner: 1 - S.i }); }
    this.aiStep(dt);
  }
  attack(u, target) {
    const b = ALL[u.id], dmg = b.dmg * u.dmgM;
    if (!b.ranged) { this.hit(u.side, target, dmg, u.x + this.dir(u.side) * b.w / 2); this.emit({ type: 'melee', side: u.side, id: u.id, x: u.x }); return; }
    this.fire({ side: u.side, dmg, splash: b.role === 'heavy' ? 30 : 0, proj: b.proj, from: { x: u.x + this.dir(u.side) * b.w / 2, y: b.role === 'heavy' ? 30 : b.look.drone ? 78 : 46 }, target });
  }
  fire(o) {
    const tx = o.target === 'base' ? FRONT[1 - o.side] : o.target.x;
    const dist = Math.abs(tx - o.from.x), dur = o.beam ? 0.14 : Math.max(0.2, dist / (PROJ_SPEED[o.proj] || 600));
    this.shots.push(Object.assign(o, { t: 0, dur, tx }));
    this.emit({ type: 'shoot', side: o.side, proj: o.proj });
  }
  land(s) {
    const alive = s.target === 'base' || this.units.includes(s.target);
    const vsBase = s.turret ? s.dmg * 0.3 : s.dmg;                      // turrets only chip at bases
    if (s.splash) this.area(s.side, alive && s.target !== 'base' ? s.target.x : s.tx, s.splash, s.dmg, s.target === 'base' ? vsBase : 0);
    else if (alive) this.hit(s.side, s.target, s.target === 'base' ? vsBase : s.dmg, s.tx);
    this.emit({ type: 'impact', x: s.target === 'base' || !alive ? s.tx : s.target.x, proj: s.proj, side: s.side });
  }
  hit(side, target, dmg) {
    if (target === 'base') { const S = this.s[1 - side]; S.baseHp = Math.max(0, S.baseHp - dmg); this.emit({ type: 'basehit', side: 1 - side, dmg }); return; }
    target.hp -= dmg; this.emit({ type: 'hit', x: target.x, side: target.side, dmg });
  }
  area(side, x, r, dmg, baseDmg) {
    for (const u of this.units) if (u.side !== side && Math.abs(u.x - x) <= r + ALL[u.id].w / 2) { u.hp -= dmg; this.emit({ type: 'hit', x: u.x, side: u.side, dmg }); }
    if (baseDmg) this.hit(side, 'base', baseDmg);
  }

  /* =====================================================================
     THE COMPUTER: same rules and buttons as you, plus a steady trickle of gold so it never stalls
     ===================================================================== */
  aiStep(dt) {
    const S = this.s[1], A = AGES[S.age], ai = this.ai;
    S.gold += AI.income * this.diff.econ * COST_M[S.age] * dt; ai.t -= dt; ai.ageT += dt;
    this.s[0].gold += AI.mine * COST_M[this.s[0].age] * dt;          // you get a small trickle too, so a bad start can recover
    // evolve on experience, or when it has been in this age long enough
    if (S.age < LAST && (S.xp >= XP_NEXT[S.age] || ai.ageT > 360 + 30 * S.age)) { S.xp = Math.max(S.xp, XP_NEXT[S.age]); this.evolve(1); ai.ageT = 0; }
    if (ai.t > 0) return;
    ai.t = AI.gap * (0.7 + this.rnd() * 0.6);
    // patch the base when it is hurting
    if (S.baseHp < S.baseMax * 0.6 && this.canRepair(1)) { this.repair(1); return; }
    const ours = this.units.filter(u => u.side === 1).length, theirs = this.units.filter(u => u.side === 0).length;
    // troops first: a steady stream, capped at your army size plus a few
    const cap = Math.min(14, Math.max(3 + S.age, theirs + this.diff.edge));
    if (ours + S.queue.length < cap && S.queue.length < 2) {
      const r = this.rnd(), heavy = A.units[2], heavyOk = ai.ageT > 60 && S.gold > heavy.cost * 1.5;   // no heavies in the first minute of an age
      const pickU = A.units[3] && S.gold > A.units[3].cost * 2 ? A.units[3] : heavyOk && r < 0.3 ? heavy : r < 0.55 ? A.units[1] : A.units[0];
      if (this.train(1, pickU.id)) return;
    }
    // spare gold: armory, then turrets (replace obsolete ones, fill slots), then more slots
    for (const kind of ['armor', 'weapons']) if (S.gold > armoryCost(S, kind) * 4 && this.upgrade(1, kind)) return;
    S.turrets.forEach((tu, k) => { if (tu && ALL[tu.id].age < S.age && S.gold > A.turrets[1].cost * 2) this.sellTurret(1, k); });
    const free = S.turrets.findIndex((t, i) => !t && i < S.slots);
    if (free >= 0 && S.gold > A.turrets[1].cost * 3) this.placeTurret(1, free, A.turrets[this.rnd() < 0.6 ? 1 : 0].id);
    else if (free < 0 && S.slots < 4 && S.gold > SLOT_COST[S.slots] * 3) this.buySlot(1);
  }
}
root.EW = { tuneAI, AGES, ALL, LAST, COST_M, POW_M, XP_NEXT, BASE_HP, SLOT_COST, SLOTS, FIELD, FRONT, HOLD_X, SPECIAL_CD, QUEUE_MAX, DIFFICULTY, ARMORY, REPAIR, armoryCost, repairCost, Battle, clamp };
})(typeof window !== 'undefined' ? window : globalThis);
