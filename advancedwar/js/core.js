/* advanced.war core: ages, units, turrets, farms, base upgrades, doctrines and boons, the battle simulation and the computer opponent.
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
  { name: 'Stone Age', sky: ['#ffb36b', '#ffe3b0'], ground: '#9a6a3a', scenery: 'volcano', base: 'cave', weather: 'ash',
    farm: { name: 'Berry Patch', crop: 'berry', col: '#d6336c' },
    units: [{ name: 'Clubber', role: 'light', look: { kind: 'foot', weapon: 'club', hat: 'hair' } },
            { name: 'Slinger', role: 'ranged', proj: 'rock', look: { kind: 'foot', weapon: 'sling', hat: 'hair' } },
            { name: 'Raptor Rider', role: 'heavy', look: { kind: 'rider', mount: 'raptor', weapon: 'spear', hat: 'bone' } }],
    turrets: [{ name: 'Rock Flinger', look: 'catapult', proj: 'rock' }, { name: 'Egg Gatling', look: 'gatling', proj: 'egg' }, { name: 'Boulder Sling', look: 'bigcatapult', proj: 'boulder' }],
    special: { name: 'Meteor Shower', fx: 'meteor', icon: '☄️' } },
  { name: 'Castle Age', sky: ['#6fd0ff', '#dff6ff'], ground: '#5cc84c', scenery: 'hills', base: 'castle', weather: 'leaves',
    farm: { name: 'Wheat Field', crop: 'wheat', col: '#e8b730' },
    units: [{ name: 'Swordsman', role: 'light', look: { kind: 'foot', weapon: 'sword', hat: 'kettle', shield: true } },
            { name: 'Archer', role: 'ranged', proj: 'arrow', range: 190, look: { kind: 'foot', weapon: 'bow', hat: 'hood' } },
            { name: 'Knight', role: 'heavy', look: { kind: 'rider', mount: 'horse', weapon: 'lance', hat: 'greathelm' } }],
    turrets: [{ name: 'Small Catapult', look: 'catapult', proj: 'rock' }, { name: 'Ballista', look: 'ballista', proj: 'bolt' }, { name: 'Fire Catapult', look: 'bigcatapult', proj: 'fire' }],
    special: { name: 'Arrow Rain', fx: 'arrows', icon: '🏹' } },
  { name: 'Renaissance', sky: ['#ffd27a', '#fff3d6'], ground: '#8fbf5a', scenery: 'windmills', base: 'fort', weather: 'petals',
    farm: { name: 'Vineyard', crop: 'grape', col: '#7b3fbf' },
    units: [{ name: 'Duelist', role: 'light', look: { kind: 'foot', weapon: 'rapier', hat: 'plume' } },
            { name: 'Musketeer', role: 'ranged', proj: 'bullet', range: 200, look: { kind: 'foot', weapon: 'musket', hat: 'tricorn' } },
            { name: 'Cannoneer', role: 'heavy', proj: 'ball', range: 150, speed: 40, look: { kind: 'vehicle', body: 'cannoncart' } }],
    turrets: [{ name: 'Small Cannon', look: 'cannon', proj: 'ball' }, { name: 'Volley Gun', look: 'gatling', proj: 'bullet' }, { name: 'Explosive Mortar', look: 'mortar', proj: 'bomb' }],
    special: { name: 'Artillery Strike', fx: 'artillery', icon: '💥' } },
  { name: 'Industrial Age', sky: ['#b8a89a', '#efe2cf'], ground: '#6a5a4a', scenery: 'factories', base: 'factory', weather: 'soot',
    farm: { name: 'Coal Mine', crop: 'coal', col: '#3a3a4a' },
    units: [{ name: 'Rivet Brawler', role: 'light', look: { kind: 'foot', weapon: 'wrench', hat: 'cap' } },
            { name: 'Steam Rifleman', role: 'ranged', proj: 'bullet', range: 210, look: { kind: 'foot', weapon: 'steamgun', hat: 'goggles' } },
            { name: 'Steam Walker', role: 'heavy', proj: 'ball', range: 140, look: { kind: 'vehicle', body: 'steamwalker' } }],
    turrets: [{ name: 'Gatling Gun', look: 'gatling', proj: 'bullet' }, { name: 'Steam Cannon', look: 'cannon', proj: 'ball' }, { name: 'Tesla Coil', look: 'tesla', proj: 'zap' }],
    special: { name: 'Airship Raid', fx: 'airship', icon: '🎈' } },
  { name: 'Modern Age', sky: ['#9fb4cc', '#e6edf5'], ground: '#7a8a6a', scenery: 'city', base: 'bunker', weather: 'rain',
    farm: { name: 'Oil Derrick', crop: 'oil', col: '#2a2a3a' },
    units: [{ name: 'Commando', role: 'light', look: { kind: 'foot', weapon: 'knife', hat: 'beret' } },
            { name: 'Rifleman', role: 'ranged', proj: 'bullet', range: 220, look: { kind: 'foot', weapon: 'rifle', hat: 'helmet' } },
            { name: 'Tank', role: 'heavy', proj: 'shell', range: 160, look: { kind: 'vehicle', body: 'tank' } }],
    turrets: [{ name: 'Machine Gun', look: 'mg', proj: 'bullet' }, { name: 'Rocket Pod', look: 'rocket', proj: 'rocket' }, { name: 'Twin Cannon', look: 'twin', proj: 'shell' }],
    special: { name: 'Bombing Run', fx: 'bombing', icon: '✈️' } },
  { name: 'Digital Age', sky: ['#0e2a3a', '#1f6a7a'], ground: '#1a3a4a', night: true, scenery: 'grid', base: 'server', weather: 'bits',
    farm: { name: 'Crypto Farm', crop: 'chip', col: '#2ff0c0' },
    units: [{ name: 'Robo Brawler', role: 'light', look: { kind: 'foot', weapon: 'fists', hat: 'robohead' } },
            { name: 'Drone Pilot', role: 'ranged', proj: 'pixel', range: 230, look: { kind: 'foot', weapon: 'remote', hat: 'headset', drone: true } },
            { name: 'Siege Bot', role: 'heavy', proj: 'pixel', range: 150, look: { kind: 'vehicle', body: 'siegebot' } }],
    turrets: [{ name: 'Pixel Blaster', look: 'mg', proj: 'pixel' }, { name: 'Drone Hive', look: 'rocket', proj: 'rocket' }, { name: 'Firewall Beam', look: 'laser', proj: 'laser' }],
    special: { name: 'System Crash', fx: 'glitch', icon: '⚡' } },
  { name: 'Future Age', sky: ['#1b0d36', '#5a2470'], ground: '#3a2a6a', night: true, scenery: 'neon', base: 'spire', weather: 'neonrain',
    farm: { name: 'Fusion Farm', crop: 'cell', col: '#ff5fa2' },
    units: [{ name: 'Plasma Blade', role: 'light', look: { kind: 'foot', weapon: 'plasma', hat: 'visor' } },
            { name: 'Blaster', role: 'ranged', proj: 'laser', range: 240, look: { kind: 'foot', weapon: 'blaster', hat: 'visor' } },
            { name: 'War Mech', role: 'heavy', proj: 'laser', range: 170, look: { kind: 'vehicle', body: 'mech' } }],
    turrets: [{ name: 'Titanium Shooter', look: 'mg', proj: 'laser' }, { name: 'Laser Cannon', look: 'laser', proj: 'laser' }, { name: 'Ion Ray', look: 'ion', proj: 'beam', range: 985, cd: 2.6, dmg: 3.2 }],
    special: { name: 'Orbital Laser', fx: 'orbital', icon: '🛰️' } },
  { name: 'Cosmic Age', sky: ['#05030f', '#2a1060'], ground: '#241a4a', night: true, scenery: 'space', base: 'crystal', weather: 'stardust',
    farm: { name: 'Star Garden', crop: 'star', col: '#ffd23f' },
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
// farms: how many farms it is happy to run. Higher difficulties fight harder rather than wider
const DIFFICULTY = {
  normal:     { name: 'Normal',     mult: 1,   econ: 1.5, edge: 3, farms: 0, ups: ['armor', 'weapons'] },
  harder:     { name: 'Harder',     mult: 1.3, econ: 0.5, edge: 1, farms: 0, ups: ['armor', 'weapons'] },
  impossible: { name: 'Impossible', mult: 2,   econ: 0.5, edge: 0, farms: 2, ups: ['armor', 'weapons', 'fortify', 'engineer'] },
};

/* =====================================================================
   THE BASE: repair, and a tree of permanent upgrades. Costs scale with your age and the level you're buying
   ===================================================================== */
const UPGRADES = {
  weapons:  { name: 'Weapons',     icon: '⚔️', max: 5, cost: 200, per: 0.10, desc: 'troop damage' },
  armor:    { name: 'Armor',       icon: '🛡️', max: 5, cost: 200, per: 0.10, desc: 'troop health' },
  fortify:  { name: 'Fortify',     icon: '🧱', max: 5, cost: 260, per: 0.12, desc: 'base health' },
  barracks: { name: 'Barracks',    icon: '⛺', max: 4, cost: 220, per: 0.12, desc: 'training speed' },
  engineer: { name: 'Engineering', icon: '⚙️', max: 5, cost: 240, per: 0.12, desc: 'turret damage' },
  bounty:   { name: 'Bounty',      icon: '💰', max: 4, cost: 260, per: 0.08, desc: 'gold from kills' },
  command:  { name: 'Command',     icon: '📡', max: 3, cost: 320, per: 0.15, desc: 'special recharge' },
};
const UPGRADE_IDS = Object.keys(UPGRADES);
const upgradeCost = (S, k) => Math.round(UPGRADES[k].cost * COST_M[S.age] * (S.up[k] + 1));
const REPAIR = { share: 0.15, cd: 30 };
const repairCost = S => Math.round(150 * COST_M[S.age]);

/* =====================================================================
   FARMS: up to four, each with two upgrade paths (BTD6 style: only one path may go past tier 2).
   A farm drops crates; tap or swipe over them to collect, or they spoil and pay out half on their own.
   Income always counts in your current age's money, so an early farm keeps paying its way.
   ===================================================================== */
const FARM = {
  max: 4, cost: [200, 450, 900, 1800], period: 6, value: 6, life: 12, spoil: 0.5, sell: 0.5,
  paths: [
    { name: 'Harvest', icon: '🌾', tiers: [
      { name: 'Bigger Crops',   cost: 150,  desc: 'Crates are worth 50% more' },
      { name: 'Irrigation',     cost: 450,  desc: 'Crates come 40% faster' },
      { name: 'Plantation',     cost: 1400, desc: 'Two crates at a time' },
      { name: 'Golden Harvest', cost: 4800, desc: 'Crates worth 2.5x, and one in ten is solid gold (5x)' }] },
    { name: 'Market', icon: '🛒', tiers: [
      { name: 'Hand Cart',      cost: 180,  desc: 'Crates collect themselves at full value' },
      { name: 'Trading Post',   cost: 700,  desc: '+10% gold from every kill' },
      { name: 'Bank',           cost: 2400, desc: 'Every 10s pays 2% interest on your gold (capped)' },
      { name: 'Trade Empire',   cost: 6500, desc: 'All your farms +25%, and +15% more kill gold' }] },
  ],
};
const farmCost = S => Math.round(FARM.cost[S.farms.filter(Boolean).length] * COST_M[S.age]);
const farmUpCost = (S, p, tier) => Math.round(FARM.paths[p].tiers[tier].cost * COST_M[S.age]);
// can farm f take path p one tier further?
function farmCanGo(f, p) { const lv = f.p[p]; if (lv >= 4) return false; return lv + 1 <= 2 || f.p[1 - p] <= 2; }

/* =====================================================================
   DOCTRINES (pick one before the match) and BOONS (pick one of three every time you evolve).
   Both just add to a side's modifiers; `now` runs once when picked.
   ===================================================================== */
const MOD0 = { hp: 1, dmg: 1, speed: 1, train: 1, turretDmg: 1, turretRate: 1, turretRange: 1, farm: 1, kill: 1, special: 1, xp: 1, baseHp: 1, refund: 0, regen: 0, rank: 0, thorns: 0 };
const DOCTRINES = [
  { id: 'agrarian', icon: '🌾', name: 'Agrarian', desc: 'Start with a free farm. Farms make 20% more.', mod: { farm: 0.2 }, now: (B, S) => B.giveFarm(S.i) },
  { id: 'warlord',  icon: '⚔️', name: 'Warlord',  desc: 'Troops have 12% more health and damage.', mod: { hp: 0.12, dmg: 0.12 } },
  { id: 'engineer', icon: '🛠️', name: 'Engineer', desc: 'Start with a second turret slot. Turrets hit 15% harder.', mod: { turretDmg: 0.15 }, now: (B, S) => { S.slots = Math.max(S.slots, 2); } },
  { id: 'scholar',  icon: '📚', name: 'Scholar',  desc: '30% more experience: reach new ages sooner.', mod: { xp: 0.3 } },
  { id: 'merchant', icon: '💰', name: 'Merchant', desc: '+150 starting gold and 15% more gold from kills.', mod: { kill: 0.15 }, now: (B, S) => { S.gold += 150; } },
  { id: 'blitz',    icon: '⚡', name: 'Blitz',    desc: 'Train 20% faster; troops march 12% faster.', mod: { train: 0.2, speed: 0.12 } },
];
const BOONS = [
  { id: 'iron',     icon: '🥩', name: 'Iron Rations',     desc: 'Troops +15% health', mod: { hp: 0.15 } },
  { id: 'steel',    icon: '🗡️', name: 'Whetstones',       desc: 'Troops +15% damage', mod: { dmg: 0.15 } },
  { id: 'drill',    icon: '📯', name: 'Drill Sergeant',   desc: 'Train 25% faster', mod: { train: 0.25 } },
  { id: 'drums',    icon: '🥁', name: 'War Drums',        desc: 'Troops march 15% faster and hit 8% harder', mod: { speed: 0.15, dmg: 0.08 } },
  { id: 'vets',     icon: '🎖️', name: 'Veterans',         desc: 'New troops arrive one rank higher', mod: { rank: 1 }, max: 2 },
  { id: 'medic',    icon: '⛑️', name: 'Field Medics',     desc: 'Troops heal 2% of their health every second', mod: { regen: 0.02 } },
  { id: 'scav',     icon: '♻️', name: 'Scavengers',       desc: 'Get 30% of the cost back when one of your troops falls', mod: { refund: 0.3 }, max: 1 },
  { id: 'festival', icon: '🌻', name: 'Harvest Festival', desc: 'Farms make 35% more', mod: { farm: 0.35 } },
  { id: 'hunters',  icon: '🏴‍☠️', name: 'Bounty Hunters',   desc: '+25% gold from kills', mod: { kill: 0.25 } },
  { id: 'bonds',    icon: '📜', name: 'War Bonds',        desc: 'A chest of gold right now', now: (B, S) => { S.gold += 900 * COST_M[S.age]; } },
  { id: 'masons',   icon: '🏯', name: 'Master Masons',    desc: 'Base +20% health, and fully repaired', mod: { baseHp: 0.2 }, now: (B, S) => { B.refreshBase(S); S.baseHp = S.baseMax; } },
  { id: 'overclock',icon: '🔥', name: 'Overclock',        desc: 'Turrets fire 25% faster', mod: { turretRate: 0.25 } },
  { id: 'barrels',  icon: '🔭', name: 'Long Barrels',     desc: 'Turrets +15% range and +10% damage', mod: { turretRange: 0.15, turretDmg: 0.1 }, max: 2 },
  { id: 'wit',      icon: '🧠', name: 'Quick Wit',        desc: 'Your special recharges 30% faster', mod: { special: 0.3 } },
  { id: 'scholars', icon: '🎓', name: 'Academy',          desc: '+30% experience', mod: { xp: 0.3 } },
  { id: 'homestead',icon: '🏡', name: 'Homestead',        desc: 'A free farm, and farms +10%', mod: { farm: 0.1 }, ok: S => S.farms.some(f => !f), now: (B, S) => B.giveFarm(S.i) },
  { id: 'scaffold', icon: '🏗️', name: 'Scaffolding',      desc: 'A free turret slot', ok: S => S.slots < SLOTS.length, now: (B, S) => { S.slots++; } },
  { id: 'spikes',   icon: '🌵', name: 'Spiked Walls',     desc: 'Enemies that strike your base take 60% of it back', mod: { thorns: 0.6 }, max: 1 },
];
const BOON = {}; for (const b of BOONS) BOON[b.id] = b; for (const d of DOCTRINES) BOON['doc:' + d.id] = d;
const RANK_KILLS = [2, 5, 10], RANK_MAX = 3, rankMult = r => 1 + 0.15 * r;

/* =====================================================================
   BATTLE
   x runs from 0 (your base) to FIELD (theirs). Side 0 walks right, side 1 walks left.
   ===================================================================== */
const FIELD = 1280, FRONT = [150, 1130], HOLD_X = 520;
// turret slots, bottom to top: the lowest one sticks out furthest (that's the ion ray trick)
const SLOTS = [{ dx: 70, h: 92 }, { dx: 40, h: 156 }, { dx: 20, h: 214 }, { dx: 0, h: 268 }, { dx: 0, h: 322 }, { dx: 0, h: 376 }];
// farms sit in the foreground strip in front of each base
const FARM_X = [56, 168, 280, 392];
const SPECIAL_CD = 60, QUEUE_MAX = 5;
// the computer's economy. It needs to keep sending troops (killing them is where your gold comes from), just never a flood
const AI = { income: 3.0, gap: 1.3, mine: 1.0 };
function tuneAI(o) { Object.assign(AI, o); }
// how fast each kind of projectile flies (units per second): slow enough to see
const PROJ_SPEED = { rock: 330, egg: 420, boulder: 300, fire: 320, arrow: 520, bolt: 560, bullet: 820, ball: 340, bomb: 300, shell: 520, rocket: 440, laser: 700, zap: 900, pixel: 640, void: 520, blackhole: 260 };
function newSide(i) {
  const up = {}; for (const k of UPGRADE_IDS) up[k] = 0;
  return { i, age: 0, gold: 175, xp: 0, baseHp: BASE_HP[0], baseMax: BASE_HP[0], slots: 1, turrets: SLOTS.map(() => null), queue: [], trainT: 0, special: 0, repair: 0,
    up, farms: FARM_X.map(() => null), mods: Object.assign({}, MOD0), boons: [], doctrine: null, offer: null, hold: false,
    kills: 0, lost: 0, spent: 0, farmed: 0, bestRank: 0 };
}
class Battle {
  // opts: { doctrine: your doctrine id, ai: which sides the computer plays (default [1]; [0, 1] for the title-screen demo) }
  constructor(diff, rnd, opts) {
    opts = opts || {};
    this.rnd = rnd || Math.random; this.diff = DIFFICULTY[diff] || DIFFICULTY.normal; this.diffId = diff;
    this.s = [newSide(0), newSide(1)]; this.units = []; this.shots = []; this.drops = []; this.crates = []; this.events = []; this.t = 0; this.over = null; this.nextId = 1;
    this.aiSides = opts.ai || [1]; this.ai = [{ t: 0, ageT: 0 }, { t: 0, ageT: 0 }];
    for (const side of [0, 1]) {
      const id = side === 0 && opts.doctrine ? opts.doctrine : this.aiSides.includes(side) ? DOCTRINES[Math.floor(this.rnd() * DOCTRINES.length)].id : null;
      if (id) this.applyBoon(side, 'doc:' + id);
    }
  }
  emit(e) { this.events.push(e); }
  drain() { const e = this.events; this.events = []; return e; }
  dir(side) { return side === 0 ? 1 : -1; }
  slotX(side, k) { return side === 0 ? FRONT[0] - 60 + SLOTS[k].dx : FRONT[1] + 60 - SLOTS[k].dx; }
  farmX(side, k) { return side === 0 ? FARM_X[k] : FIELD - FARM_X[k]; }
  /* ---------------- modifiers ---------------- */
  applyBoon(side, id) {
    const S = this.s[side], b = BOON[id]; if (!b) return false;
    if (id.startsWith('doc:')) S.doctrine = id.slice(4); else S.boons.push(id);
    if (b.mod) for (const k in b.mod) S.mods[k] += b.mod[k];
    if (b.now) b.now(this, S);
    this.refreshBase(S);
    return true;
  }
  boonOk(S, id) { const b = BOON[id]; if (b.ok && !b.ok(S)) return false; return S.boons.filter(x => x === id).length < (b.max || 3); }
  rollOffer(side) {
    const S = this.s[side], pool = BOONS.filter(b => this.boonOk(S, b.id)).map(b => b.id), out = [];
    while (out.length < 3 && pool.length) out.push(pool.splice(Math.floor(this.rnd() * pool.length), 1)[0]);
    S.offer = out;
  }
  chooseBoon(side, id) {
    const S = this.s[side]; if (!S.offer || !S.offer.includes(id)) return false;
    S.offer = null; this.applyBoon(side, id); this.emit({ type: 'boon', side, id }); return true;
  }
  // base health follows the age, Fortify and boons; whatever is gained is healed too
  refreshBase(S) {
    const max = Math.round(BASE_HP[S.age] * (1 + UPGRADES.fortify.per * S.up.fortify) * S.mods.baseHp);
    if (max > S.baseMax) S.baseHp = Math.min(max, S.baseHp + max - S.baseMax);
    S.baseMax = max; S.baseHp = Math.min(S.baseHp, max);
  }
  killMult(S) { let m = S.mods.kill + UPGRADES.bounty.per * S.up.bounty; for (const f of S.farms) if (f) m += (f.p[1] >= 2 ? 0.1 : 0) + (f.p[1] >= 4 ? 0.15 : 0); return m; }
  farmMult(S) { let m = S.mods.farm; for (const f of S.farms) if (f && f.p[1] >= 4) m += 0.25; return m; }
  trainTime(S, b) { return b.train / ((S.mods.train) * (1 + UPGRADES.barracks.per * S.up.barracks)); }
  specialMax(S) { return SPECIAL_CD / (S.mods.special * (1 + UPGRADES.command.per * S.up.command)); }
  turretStats(S, t) { return { dmg: t.dmg * S.mods.turretDmg * (1 + UPGRADES.engineer.per * S.up.engineer), cd: t.cd / S.mods.turretRate, range: t.range * S.mods.turretRange }; }
  // gold per second the farms make right now (an estimate for the HUD and the AI)
  farmRate(side) {
    const S = this.s[side]; let r = 0;
    for (const f of S.farms) if (f) { const v = this.crateValue(S, f) * (f.p[0] >= 3 ? 2 : 1) * (f.p[0] >= 4 ? 1.4 : 1); r += v / this.farmPeriod(f); }
    return r;
  }
  farmPeriod(f) { return FARM.period * (f.p[0] >= 2 ? 0.6 : 1); }
  crateValue(S, f) { return FARM.value * COST_M[S.age] * (f.p[0] >= 1 ? 1.5 : 1) * (f.p[0] >= 4 ? 2.5 : 1) * this.farmMult(S); }
  /* ---------------- player actions (the AI uses the same ones) ---------------- */
  canTrain(side, id) { const S = this.s[side], u = ALL[id]; return u && u.age === S.age && S.gold >= u.cost && S.queue.length < QUEUE_MAX; }
  train(side, id) { if (!this.canTrain(side, id)) return false; const S = this.s[side]; S.gold -= ALL[id].cost; S.spent += ALL[id].cost; S.queue.push(id); if (S.queue.length === 1) S.trainT = 0; return true; }
  canEvolve(side) { const S = this.s[side]; return S.age < LAST && S.xp >= XP_NEXT[S.age] && !S.offer; }
  evolve(side) {
    if (!this.canEvolve(side)) return false; const S = this.s[side];
    S.age++; this.refreshBase(S);
    for (const id of S.queue) S.gold += ALL[id].cost;                   // whatever was still training belongs to the old age: refund it
    S.queue = []; S.trainT = 0;
    this.rollOffer(side);
    this.emit({ type: 'evolve', side, age: S.age });
    if (this.aiSides.includes(side) && S.offer) this.chooseBoon(side, S.offer[Math.floor(this.rnd() * S.offer.length)]);
    return true;
  }
  buySlot(side) { const S = this.s[side]; if (S.slots >= SLOTS.length || S.gold < SLOT_COST[S.slots]) return false; S.gold -= SLOT_COST[S.slots]; S.spent += SLOT_COST[S.slots]; S.slots++; this.emit({ type: 'slot', side }); return true; }
  placeTurret(side, k, id) {
    const S = this.s[side], t = ALL[id];
    if (!t || t.age !== S.age || k >= S.slots || S.turrets[k] || S.gold < t.cost) return false;
    S.gold -= t.cost; S.spent += t.cost; S.turrets[k] = { id, cd: 0.5, aim: 0, tx: null, bt: 0 }; this.emit({ type: 'build', side, k }); return true;
  }
  sellTurret(side, k) { const S = this.s[side], tu = S.turrets[k]; if (!tu) return false; S.gold += Math.floor(ALL[tu.id].cost / 2); S.turrets[k] = null; this.emit({ type: 'sell', side, k }); return true; }
  canRepair(side) { const S = this.s[side]; return S.repair <= 0 && S.baseHp < S.baseMax && S.gold >= repairCost(S); }
  repair(side) {
    if (!this.canRepair(side)) return false; const S = this.s[side];
    S.gold -= repairCost(S); S.spent += repairCost(S); S.repair = REPAIR.cd;
    const h = Math.min(S.baseMax - S.baseHp, Math.round(S.baseMax * REPAIR.share)); S.baseHp += h;
    this.emit({ type: 'repair', side, hp: h }); return true;
  }
  canUpgrade(side, k) { const S = this.s[side]; return S.up[k] < UPGRADES[k].max && S.gold >= upgradeCost(S, k); }
  upgrade(side, k) {
    if (!this.canUpgrade(side, k)) return false; const S = this.s[side], c = upgradeCost(S, k);
    S.gold -= c; S.spent += c; S.up[k]++; if (k === 'fortify') this.refreshBase(S);
    this.emit({ type: 'upgrade', side, kind: k }); return true;
  }
  /* farms */
  canBuyFarm(side) { const S = this.s[side]; return S.farms.some(f => !f) && S.gold >= farmCost(S); }
  buyFarm(side) {
    if (!this.canBuyFarm(side)) return false; const S = this.s[side], c = farmCost(S), k = S.farms.findIndex(f => !f);
    S.gold -= c; S.spent += c; S.farms[k] = { p: [0, 0], t: this.rnd() * 2, bank: 0, spent: c, bt: 0 };
    this.emit({ type: 'farm', side, k }); return k;
  }
  giveFarm(side) { const S = this.s[side], k = S.farms.findIndex(f => !f); if (k < 0) return false; S.farms[k] = { p: [0, 0], t: 0, bank: 0, spent: 0, bt: 0 }; this.emit({ type: 'farm', side, k }); return k; }
  canFarmUp(side, k, p) { const S = this.s[side], f = S.farms[k]; return !!f && farmCanGo(f, p) && S.gold >= farmUpCost(S, p, f.p[p]); }
  farmUp(side, k, p) {
    if (!this.canFarmUp(side, k, p)) return false; const S = this.s[side], f = S.farms[k], c = farmUpCost(S, p, f.p[p]);
    S.gold -= c; S.spent += c; f.spent += c; f.p[p]++; f.bt = 0;
    this.emit({ type: 'farmup', side, k, p, tier: f.p[p] }); return true;
  }
  sellFarm(side, k) {
    const S = this.s[side], f = S.farms[k]; if (!f) return false;
    S.gold += Math.floor(f.spent * FARM.sell); S.farms[k] = null;
    this.crates = this.crates.filter(c => !(c.side === side && c.k === k));
    this.emit({ type: 'sellfarm', side, k }); return true;
  }
  collect(id) {
    const i = this.crates.findIndex(c => c.id === id); if (i < 0) return 0;
    const c = this.crates[i]; if (c.t < 0.35) return 0;                    // still in the air
    this.crates.splice(i, 1); const S = this.s[c.side]; S.gold += c.value; S.farmed += c.value;
    this.emit({ type: 'collect', side: c.side, x: c.x, y: c.y, value: c.value, golden: c.golden }); return c.value;
  }
  setHold(side, on) { this.s[side].hold = !!on; }
  canSpecial(side) { return this.s[side].special <= 0; }
  special(side) {
    const S = this.s[side]; if (S.special > 0) return false; S.special = this.specialMax(S);
    const A = AGES[S.age], fx = A.special.fx, sweep = fx === 'orbital' || fx === 'supernova', n = sweep ? 14 : 30;
    for (let i = 0; i < n; i++) {
      const k = sweep ? i / (n - 1) : this.rnd();                                  // lasers and the supernova sweep; the rest rain at random
      const x = side === 0 ? FRONT[0] + 80 + k * (FRONT[1] - FRONT[0] - 80) : FRONT[1] - 80 - k * (FRONT[1] - FRONT[0] - 80);
      this.drops.push({ side, x, t: (fx === 'bombing' || fx === 'airship' ? k * 1.8 : sweep ? k * 1.4 : this.rnd() * 2.2) + 0.6, dmg: A.special.dmg, r: fx === 'supernova' ? 75 : 55, fx });
    }
    this.emit({ type: 'special', side, fx }); return true;
  }
  /* ---------------- simulation ---------------- */
  mults(side) { const S = this.s[side], m = side === 1 ? this.diff.mult : 1; return { hp: m * (1 + UPGRADES.armor.per * S.up.armor) * S.mods.hp, dmg: m * (1 + UPGRADES.weapons.per * S.up.weapons) * S.mods.dmg }; }
  spawn(side, id) {
    const b = ALL[id], m = this.mults(side), S = this.s[side], rank = Math.min(RANK_MAX, S.mods.rank), rm = rankMult(rank);
    const u = { uid: this.nextId++, id, side, x: FRONT[side] + this.dir(side) * 10, hp: b.hp * m.hp * rm, max: b.hp * m.hp * rm, dmgB: m.dmg, dmgM: m.dmg * rm, cd: 0.3, atk: 0, walk: 0, rank, kills: 0, hitT: 0, lastBy: null, born: this.t };
    this.units.push(u); this.emit({ type: 'spawn', side, id, uid: u.uid }); return u;
  }
  promote(u) {
    if (u.rank >= RANK_MAX || u.kills < RANK_KILLS[u.rank]) return;
    const before = rankMult(u.rank); u.rank++; const k = rankMult(u.rank) / before;
    u.max *= k; u.hp = Math.min(u.max, u.hp * k + u.max * 0.25); u.dmgM = u.dmgB * rankMult(u.rank);
    const S = this.s[u.side]; S.bestRank = Math.max(S.bestRank, u.rank);
    this.emit({ type: 'rank', side: u.side, uid: u.uid, x: u.x, rank: u.rank });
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
        if (S.trainT >= this.trainTime(S, b) && !blocked) { S.queue.shift(); S.trainT = 0; this.spawn(S.i, id); }
      }
      this.farmStep(S, dt);
    }
    // order each side's units front to back
    const lines = [0, 1].map(side => this.units.filter(u => u.side === side).sort((a, b) => (b.x - a.x) * this.dir(side)));
    for (const side of [0, 1]) {
      const own = lines[side], foe = lines[1 - side], d = this.dir(side), enemyFront = foe[0], S = this.s[side], hold = S.hold, spd = S.mods.speed, regen = S.mods.regen;
      own.forEach((u, idx) => {
        const b = ALL[u.id]; u.cd -= dt; u.atk = Math.max(0, u.atk - dt); u.hitT = Math.max(0, u.hitT - dt);
        if (regen && u.hp < u.max) u.hp = Math.min(u.max, u.hp + u.max * regen * dt);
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
        if (room > 0) { const mv = Math.min(room, b.speed * spd * dt); u.x += d * mv; u.walk += mv; } else u.walk = 0;
      });
    }
    // turrets
    for (const S of this.s) S.turrets.forEach((tu, k) => {
      if (!tu) return; const t = ALL[tu.id], ts = this.turretStats(S, t); tu.cd -= dt; tu.aim = Math.max(0, tu.aim - dt); tu.bt += dt;
      const sx = this.slotX(S.i, k), d = this.dir(S.i);
      let best = null, bd = 1e9;
      for (const u of this.units) if (u.side !== S.i) { const dd = (u.x - sx) * d; if (dd > 0 && dd <= ts.range && dd < bd) { bd = dd; best = u; } }
      const baseD = (FRONT[1 - S.i] - sx) * d;
      if (!best && ts.range >= baseD) best = 'base';                       // only something with a very long reach gets this far
      if (best) tu.tx = best === 'base' ? FRONT[1 - S.i] : best.x; else tu.tx = null;
      if (best && tu.cd <= 0) { tu.cd = ts.cd; tu.aim = 0.25; this.fire({ side: S.i, dmg: ts.dmg, splash: t.splash, proj: t.proj, beam: t.beam, turret: true, from: { x: sx, y: SLOTS[k].h }, target: best }); }
    });
    // projectiles, special drops, farm crates
    for (let i = this.shots.length - 1; i >= 0; i--) {
      const s = this.shots[i]; s.t += dt;
      if (s.t >= s.dur) { this.shots.splice(i, 1); this.land(s); }
    }
    for (let i = this.drops.length - 1; i >= 0; i--) {
      const d = this.drops[i]; d.t -= dt;
      if (d.t <= 0) { this.drops.splice(i, 1); this.emit({ type: 'impact', x: d.x, fx: d.fx, big: true }); this.area(d.side, d.x, d.r, d.dmg, 0); }
    }
    for (let i = this.crates.length - 1; i >= 0; i--) {
      const c = this.crates[i]; c.t += dt;
      if (c.t >= FARM.life) { this.crates.splice(i, 1); const S = this.s[c.side], v = c.value * FARM.spoil; S.gold += v; S.farmed += v; this.emit({ type: 'spoil', side: c.side, x: c.x, y: c.y, value: v }); }
    }
    // the dead
    for (let i = this.units.length - 1; i >= 0; i--) {
      const u = this.units[i]; if (u.hp > 0) continue;
      this.units.splice(i, 1); const b = ALL[u.id], killer = this.s[1 - u.side], owner = this.s[u.side], gold = Math.round(b.cost * 1.3 * this.killMult(killer));
      killer.gold += gold; killer.xp += b.cost * 4 * killer.mods.xp; killer.kills++; owner.xp += b.cost * owner.mods.xp; owner.lost++;
      if (owner.mods.refund) owner.gold += b.cost * owner.mods.refund;
      if (u.lastBy && u.lastBy.hp > 0) { u.lastBy.kills++; this.promote(u.lastBy); }
      this.emit({ type: 'die', side: u.side, id: u.id, uid: u.uid, x: u.x, gold, rank: u.rank });
    }
    for (const S of this.s) if (S.baseHp <= 0 && !this.over) { S.baseHp = 0; this.over = { winner: 1 - S.i, t: this.t }; this.emit({ type: 'over', winner: 1 - S.i }); }
    this.s[0].gold += AI.mine * COST_M[this.s[0].age] * dt;          // you get a small trickle too, so a bad start can recover
    for (const side of this.aiSides) this.aiStep(side, dt);
  }
  farmStep(S, dt) {
    const auto = this.aiSides.includes(S.i);
    S.farms.forEach((f, k) => {
      if (!f) return; f.t += dt; f.bt += dt;
      const per = this.farmPeriod(f);
      if (f.t >= per) {
        f.t -= per;
        for (let n = 0; n < (f.p[0] >= 3 ? 2 : 1); n++) {
          const golden = f.p[0] >= 4 && this.rnd() < 0.1, value = this.crateValue(S, f) * (golden ? 5 : 1), x = this.farmX(S.i, k);
          if (auto || f.p[1] >= 1) { S.gold += value; S.farmed += value; this.emit({ type: 'harvest', side: S.i, k, x, value, golden }); }
          else {
            // crates hop out of the farm and land on the ground in front of it
            const tx = x + (this.rnd() - 0.5) * 90, ty = 58 + this.rnd() * 40;
            this.crates.push({ id: this.nextId++, side: S.i, k, x: tx, y: ty, fx: x, value, golden, t: 0 });
            this.emit({ type: 'crate', side: S.i, k });
          }
        }
      }
      if (f.p[1] >= 3) {
        f.bank += dt;
        if (f.bank >= 10) { f.bank -= 10; const v = Math.min(S.gold * 0.02, 60 * COST_M[S.age]); S.gold += v; S.farmed += v; this.emit({ type: 'interest', side: S.i, k, x: this.farmX(S.i, k), value: v }); }
      }
    });
  }
  attack(u, target) {
    const b = ALL[u.id], dmg = b.dmg * u.dmgM;
    if (!b.ranged) { this.hit(u.side, target, dmg, u); this.emit({ type: 'melee', side: u.side, id: u.id, x: u.x }); return; }
    this.fire({ side: u.side, dmg, splash: b.role === 'heavy' ? 30 : 0, proj: b.proj, src: u, from: { x: u.x + this.dir(u.side) * b.w / 2, y: b.role === 'heavy' ? 30 : b.look.drone ? 78 : 46 }, target });
  }
  fire(o) {
    const tx = o.target === 'base' ? FRONT[1 - o.side] : o.target.x;
    const dist = Math.abs(tx - o.from.x), dur = o.beam ? 0.14 : Math.max(0.2, dist / (PROJ_SPEED[o.proj] || 600));
    this.shots.push(Object.assign(o, { t: 0, dur, tx }));
    this.emit({ type: 'shoot', side: o.side, proj: o.proj, x: o.from.x, y: o.from.y, turret: !!o.turret });
  }
  land(s) {
    const alive = s.target === 'base' || this.units.includes(s.target);
    const vsBase = s.turret ? s.dmg * 0.3 : s.dmg;                      // turrets only chip at bases
    if (s.splash) this.area(s.side, alive && s.target !== 'base' ? s.target.x : s.tx, s.splash, s.dmg, s.target === 'base' ? vsBase : 0, s.src);
    else if (alive) this.hit(s.side, s.target, s.target === 'base' ? vsBase : s.dmg, s.src);
    this.emit({ type: 'impact', x: s.target === 'base' || !alive ? s.tx : s.target.x, proj: s.proj, side: s.side });
  }
  hit(side, target, dmg, src) {
    if (target === 'base') {
      const S = this.s[1 - side]; S.baseHp = Math.max(0, S.baseHp - dmg); this.emit({ type: 'basehit', side: 1 - side, dmg });
      // spiked walls bite back at whoever is hacking at them up close
      if (S.mods.thorns && src && !ALL[src.id].ranged) { src.hp -= dmg * S.mods.thorns; src.hitT = 0.12; }
      return;
    }
    target.hp -= dmg; target.hitT = 0.12; if (src) target.lastBy = src;
    this.emit({ type: 'hit', x: target.x, side: target.side, dmg });
  }
  area(side, x, r, dmg, baseDmg, src) {
    for (const u of this.units) if (u.side !== side && Math.abs(u.x - x) <= r + ALL[u.id].w / 2) { u.hp -= dmg; u.hitT = 0.12; if (src) u.lastBy = src; this.emit({ type: 'hit', x: u.x, side: u.side, dmg }); }
    if (baseDmg) this.hit(side, 'base', baseDmg);
  }

  /* =====================================================================
     THE COMPUTER: same rules and buttons as you, plus a steady trickle of gold so it never stalls
     ===================================================================== */
  aiStep(side, dt) {
    const S = this.s[side], A = AGES[S.age], ai = this.ai[side], diff = side === 1 ? this.diff : DIFFICULTY.normal;
    S.gold += AI.income * diff.econ * COST_M[S.age] * dt; ai.t -= dt; ai.ageT += dt;
    // evolve on experience, or when it has been in this age long enough
    if (S.age < LAST && (S.xp >= XP_NEXT[S.age] || ai.ageT > 360 + 30 * S.age)) { S.xp = Math.max(S.xp, XP_NEXT[S.age]); this.evolve(side); ai.ageT = 0; }
    if (ai.t > 0) return;
    ai.t = AI.gap * (0.7 + this.rnd() * 0.6);
    // patch the base when it is hurting
    if (S.baseHp < S.baseMax * 0.6 && this.canRepair(side)) { this.repair(side); return; }
    const ours = this.units.filter(u => u.side === side).length, theirs = this.units.filter(u => u.side !== side).length;
    // troops first: a steady stream, capped at your army size plus a few
    const cap = Math.min(14, Math.max(3 + S.age, theirs + diff.edge));
    if (ours + S.queue.length < cap && S.queue.length < 2) {
      const r = this.rnd(), heavy = A.units[2], heavyOk = ai.ageT > 60 && S.gold > heavy.cost * 1.5;   // no heavies in the first minute of an age
      const pickU = A.units[3] && S.gold > A.units[3].cost * 2 ? A.units[3] : heavyOk && r < 0.3 ? heavy : r < 0.55 ? A.units[1] : A.units[0];
      if (this.train(side, pickU.id)) return;
    }
    // spare gold: farms, armory, then turrets (replace obsolete ones, fill slots), then more slots
    const nf = S.farms.filter(Boolean).length;
    if (diff.farms && nf < Math.min(FARM.max, diff.farms + (S.age >> 1)) && S.gold > farmCost(S) * 3 && this.buyFarm(side) !== false) return;
    for (let k = 0; k < FARM.max; k++) { const f = S.farms[k]; if (f && f.p[0] < 3 && S.gold > farmUpCost(S, 0, f.p[0]) * 5 && this.farmUp(side, k, 0)) return; }
    for (const kind of diff.ups) if (S.gold > upgradeCost(S, kind) * (kind === 'armor' || kind === 'weapons' ? 4 : 6) && this.upgrade(side, kind)) return;
    S.turrets.forEach((tu, k) => { if (tu && ALL[tu.id].age < S.age && S.gold > A.turrets[1].cost * 2) this.sellTurret(side, k); });
    const free = S.turrets.findIndex((t, i) => !t && i < S.slots);
    if (free >= 0 && S.gold > A.turrets[1].cost * 3) this.placeTurret(side, free, A.turrets[this.rnd() < 0.6 ? 1 : 0].id);
    else if (free < 0 && S.slots < 4 && S.gold > SLOT_COST[S.slots] * 3) this.buySlot(side);
  }
}
root.EW = { tuneAI, AGES, ALL, LAST, COST_M, POW_M, XP_NEXT, BASE_HP, SLOT_COST, SLOTS, FIELD, FRONT, HOLD_X, SPECIAL_CD, QUEUE_MAX, DIFFICULTY,
  UPGRADES, UPGRADE_IDS, upgradeCost, REPAIR, repairCost, FARM, FARM_X, farmCost, farmUpCost, farmCanGo, DOCTRINES, BOONS, BOON, RANK_KILLS, RANK_MAX, Battle, clamp };
})(typeof window !== 'undefined' ? window : globalThis);
