/* bot.brawl core: characters, shops, rewards, opponents, and the turn-based fight engine + AI.
   No DOM in here: the same file runs in node for tools/sim.js. Published as the global BotCore. */
(function (root) {
"use strict";
const D = root.BotData;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const rngFrom = seed => () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const byId = {}; for (const x of [D.FISTS, ...D.WEAPONS, ...D.ARMOUR, ...D.HACKS, ...D.KITS, ...D.MODS]) byId[x.id] = x;
const item = id => byId[id] || null;
const ARENA = 12;                         // cells 0..11

/* =====================================================================
   characters (the player and every opponent use the same shape)
   ===================================================================== */
function newChar(name, look, stats) {
  const c = { name, look, level: 1, xp: 0, gold: 100, points: 0, stats: {}, arch: null,
    gear: { weapon: 'blade1', ranged: null, head: null, chest: null, arms: null, legs: null, feet: null, shield: null },
    mod: null, items: ['kit'], hp: null, armor: null, wins: 0, losses: 0, champions: [], tourneys: [], titles: [], day: 1, done: false };
  for (const s of D.STATS) c.stats[s.id] = stats && stats[s.id] || 1;
  c.hp = maxHp(c); c.armor = maxArmor(c);
  return c;
}
const maxHp = c => 20 + c.stats.hull * 8 + c.level * 3;
const maxEnergy = c => 30 + c.stats.battery * 5;
const maxArmor = c => D.SLOTS.reduce((a, s) => a + (c.gear[s.id] ? item(c.gear[s.id]).armor : 0), 0);
const shieldDef = c => c.gear.shield ? item(c.gear.shield).def : 0;
const weaponOf = c => item(c.gear.weapon) || D.FISTS;
const rangedOf = c => c.gear.ranged ? item(c.gear.ranged) : null;
const xpToNext = lvl => Math.round(50 + lvl * 40 + lvl * lvl * 3);
const pointsSpent = c => Object.values(c.stats).reduce((a, b) => a + b, 0) - D.STATS.length;

/* ---------------- shops ---------------- */
const discount = c => 1 - clamp((c.stats.swagger - 1) * 0.007, 0, 0.35);
const priceOf = (c, it) => Math.max(1, Math.round(it.price * discount(c)));
const tradeIn = it => it ? Math.floor(it.price * 0.4) : 0;
// can this character use / buy it? returns '' or the reason why not
function lockReason(c, it) {
  if (it.req) for (const [k, v] of Object.entries(it.req)) if (c.stats[k] < v) return `Needs ${v} ${D.STATS.find(s => s.id === k).name}`;
  if (it.level && c.level < it.level) return `Needs level ${it.level}`;
  if (it.fw && c.stats.firmware < it.fw) return `Needs ${it.fw} Firmware`;
  return '';
}
function slotOf(it) { return it.fam ? (D.FAMILIES[it.fam].ranged ? 'ranged' : 'weapon') : it.slot || null; }
// buy gear (weapon / armour, with trade-in of what it replaces) or a one-use item. Returns '' or an error
function buy(c, id) {
  const it = item(id); if (!it) return 'Unknown item';
  const why = lockReason(c, it); if (why) return why;
  const slot = slotOf(it);
  if (slot) {
    if (c.gear[slot] === id) return 'Already equipped';
    const old = item(c.gear[slot]), cost = priceOf(c, it) - tradeIn(old);
    if (c.gold < cost) return 'Not enough gold';
    c.gold -= Math.max(0, cost); const before = maxArmor(c);
    c.gear[slot] = id;
    if (slot === 'weapon') c.mod = null;                              // mods are bolted onto the old weapon
    if (it.armor) c.armor = clamp(c.armor + (maxArmor(c) - before), 0, maxArmor(c));   // new plating arrives polished
    return '';
  }
  if (D.MODS.includes(it)) {
    if (c.gear.weapon === null || weaponOf(c) === D.FISTS) return 'Buy a weapon first';
    if (c.mod === id) return 'Already installed';
    if (c.gold < priceOf(c, it)) return 'Not enough gold';
    c.gold -= priceOf(c, it); c.mod = id; return '';
  }
  if (c.items.length >= D.INVENTORY_SLOTS) return 'Inventory full';
  if (c.gold < priceOf(c, it)) return 'Not enough gold';
  c.gold -= priceOf(c, it); c.items.push(id); return '';
}
function sellItem(c, index) { const it = item(c.items[index]); if (!it) return; c.items.splice(index, 1); c.gold += Math.floor(priceOf(c, it) * 0.5); }
// you come out of every fight repaired, re-armoured and with your inventory back, so nothing here heals.
// after a fight: a new day (new challengers, and the junkyard has fresh scrap)
function afterFight(c, items) { c.hp = maxHp(c); c.armor = maxArmor(c); if (items) c.items = items.slice(); c.day++; }
// the junkyard: dig through the scrap once a day. Usually worth it, sometimes not
function scavenge(c, rnd) {
  if (c.scavenged === c.day) return { kind: 'none', text: 'You already picked this pile clean today. Win a fight and come back tomorrow.' };
  c.scavenged = c.day;
  const r = rnd();
  if (r < 0.45) { const g = 8 + Math.floor(rnd() * 14 * c.level); c.gold += g; return { kind: 'good', text: `You dug ${g} gold out of a broken vending machine!` }; }
  if (r < 0.65 && c.items.length < D.INVENTORY_SLOTS) {
    const pool = D.KITS.filter(k => c.level >= k.level), k = pool[(rnd() * pool.length) | 0]; c.items.push(k.id);
    return { kind: 'good', text: `You found a ${k.name} that still works. Into the inventory it goes!` };
  }
  if (r < 0.88) return { kind: 'none', text: 'Just rusty bolts and a very old keyboard. Better luck tomorrow.' };
  const lost = Math.floor(c.gold * 0.15); c.gold -= lost;
  return { kind: 'bad', text: `A gang of scrap bots jumped you while you were digging. They ran off with ${lost} gold.` };
}
function gainXp(c, xp) {
  c.xp += xp; let ups = 0;
  while (c.level < D.MAX_LEVEL && c.xp >= xpToNext(c.level)) { c.xp -= xpToNext(c.level); c.level++; c.points += D.POINTS_PER_LEVEL; ups++; }
  if (c.level >= D.MAX_LEVEL) c.xp = Math.min(c.xp, xpToNext(c.level));
  return ups;
}
function rewards(c, opp, hype, kind) {
  const mult = kind === 'champion' ? 3 : kind === 'boss' ? 4 : 1;
  const diff = clamp(1 + (opp.level - c.level) * 0.12, 0.5, 1.6);
  const xp = Math.round((30 + opp.level * 14) * diff * mult);
  const gold = Math.round((30 + opp.level * 30) * mult);
  const crowd = Math.round(gold * hype / 100 * (hype >= 100 ? 1 : 0.6));
  return { xp, gold, crowd };
}

/* ---------------- opponents ---------------- */
function pickWeighted(rnd, w) { let s = 0; for (const k in w) s += w[k]; let r = rnd() * s; for (const k in w) { r -= w[k]; if (r <= 0) return k; } return Object.keys(w)[0]; }
function randomName(rnd) { const p = a => a[(rnd() * a.length) | 0]; return `${p(D.NAME_A)} ${p(D.NAME_B)}${p(D.NAME_C)}`; }
function randomLook(rnd) {
  const p = a => a[(rnd() * a.length) | 0];
  return { head: p(['box', 'dome', 'tv', 'can', 'bulb']), eyes: p(['dots', 'visor', 'cyclops', 'screen']), antenna: rnd() < 0.5 ? 1 : 0,
    c1: p(['#ff5fa2', '#ffd23f', '#2ee6a6', '#3ec1ff', '#a06bff', '#ff8a3d', '#b9b5cc', '#e04848', '#6fcf5c']), c2: p(['#2a1450', '#fff8e8', '#ffd23f', '#3ec1ff', '#ff5fa2']) };
}
const bestTier = (fam, stat) => clamp(1 + Math.floor((stat - 1) / 5), 1, 9);
const bestMaterial = level => { let t = 1; D.MATERIALS.forEach((m, i) => { if (level >= m.level) t = i + 1; }); return t; };
// a computer-controlled bot of a level, built like a player of that level would be
function genChar(level, archId, rnd, o = {}) {
  const A = D.ARCHETYPES[archId], c = newChar(o.name || randomName(rnd), o.look || randomLook(rnd));
  c.arch = archId; c.level = level; c.items = [];
  let pts = Math.round((D.START_POINTS + (level - 1) * D.POINTS_PER_LEVEL) * (o.boost || 0.9));     // regular bots are not min-maxed
  while (pts-- > 0) c.stats[pickWeighted(rnd, A.w)]++;
  const fam = A.fams[(rnd() * A.fams.length) | 0], fs = c.stats[D.FAMILIES[fam].stat];
  const slack = o.full ? 0 : (rnd() < 0.5 ? 1 : rnd() < 0.15 ? 2 : 0);                     // not everyone can afford the best
  c.gear.weapon = `${fam}${Math.max(1, bestTier(fam, fs) - slack)}`;
  if (A.ranged || (level >= 4 && rnd() < 0.2) || o.full && rnd() < 0.5) c.gear.ranged = `ranged${Math.max(1, bestTier('ranged', c.stats.speed) - slack)}`;
  const mat = bestMaterial(level);
  for (const s of D.SLOTS) {
    if (!o.full && rnd() > 0.05 + level * 0.09) continue;
    c.gear[s.id] = `${s.id}${Math.max(1, mat - (o.full ? 0 : (rnd() < 0.6 ? 1 : 0)))}`;
  }
  const nKits = Math.min(4, (level >= 2) + (level >= 7) + (level >= 15) + (o.full ? 1 : 0));
  for (let i = 0; i < nKits; i++) c.items.push(level >= 9 && rnd() < 0.5 ? 'bigkit' : 'kit');
  if (level >= 8 && rnd() < 0.4) c.items.push(level >= 14 ? 'bigpatch' : 'patch');
  const hacks = D.HACKS.filter(h => h.fw <= c.stats.firmware && ['zap', 'plasma', 'meltdown', 'shock', 'repair', 'corrode', 'remote', 'rage'].includes(h.id));
  const nHacks = A.hacks ? 3 : (hacks.length && level >= 6 && rnd() < 0.4 ? 1 : 0);
  for (let i = 0; i < nHacks && hacks.length && c.items.length < D.INVENTORY_SLOTS; i++) c.items.push(hacks[hacks.length - 1 - Math.floor(rnd() * Math.min(3, hacks.length))].id);
  const mods = D.MODS.filter(m => m.fw <= c.stats.firmware);
  if (mods.length && level >= 8 && (o.full || rnd() < 0.3)) c.mod = mods[(rnd() * mods.length) | 0].id;
  c.hp = maxHp(c); c.armor = maxArmor(c);
  return c;
}
// three challengers to pick from in the arena, around the player's level
function challengers(c, rnd) {
  const archs = Object.keys(D.ARCHETYPES), out = [];
  for (const dl of [-1, 0, 1]) out.push(genChar(clamp(c.level + dl, 1, D.MAX_LEVEL), archs[(rnd() * archs.length) | 0], rnd));
  return out;
}
// tournaments: 3 rounds, opponents two levels below the entry level and climbing; half your health and armour back between rounds
function tourneyOpponent(t, round, rnd) { const archs = Object.keys(D.ARCHETYPES); return genChar(Math.max(1, t.level - 2 + round), archs[(rnd() * archs.length) | 0], rnd); }
function betweenRounds(c) { c.hp = Math.min(maxHp(c), c.hp + Math.round(maxHp(c) * 0.5)); c.armor = Math.min(maxArmor(c), c.armor + Math.round(maxArmor(c) * 0.5)); }
function champion(ch, rnd) { return Object.assign(genChar(ch.level, ch.arch, rnd, { name: ch.name, look: ch.look, boost: ch.boost || 1, full: true }), { boss: ch.id }); }
function fork(c) {
  const f = JSON.parse(JSON.stringify(c));
  f.name = c.name + '.fork'; f.arch = 'fencer'; f.boss = 'fork'; f.level = Math.max(c.level, D.FORK.level);
  for (const k in f.stats) f.stats[k] += 1;
  f.look = Object.assign({}, c.look, { c1: '#2a1450', c2: '#e04848', eyes: 'visor' });
  if (!f.items.includes('kit')) f.items.push('kit');
  f.hp = maxHp(f); f.armor = maxArmor(f);
  return f;
}
function rootBoss(rnd) {
  const r = genChar(D.ROOT.level, D.ROOT.arch, rnd, { name: D.ROOT.name, look: D.ROOT.look, boost: 1.0, full: true });
  r.gear.weapon = 'hammer9'; r.gear.ranged = 'ranged8'; r.mod = 'shockmod'; r.items = ['bigkit', 'meltdown', 'bigpatch'];
  for (const s of D.SLOTS) r.gear[s.id] = `${s.id}10`;
  r.boss = 'root'; r.hp = maxHp(r); r.armor = maxArmor(r);
  return r;
}

/* =====================================================================
   FIGHT ENGINE
   fight.options() lists what the current fighter may do; fight.act(id) does it and returns events for the screen.
   ===================================================================== */
const COST = { fwd: 4, back: 4, charge: 12, quick: 6, normal: 10, power: 16, shoot: 7, taunt: 0, rest: 0 };
const BASE_HIT = { quick: 88, normal: 74, power: 56, charge: 58, shoot: 76 };
const MULT = { quick: 0.6, normal: 1, power: 1.55, charge: 0.55, shoot: 1 };
const ABSORB = 0.5;                        // share of each hit that armour soaks up while it lasts
function fighter(c, side) {
  const w = weaponOf(c), r = rangedOf(c);
  return { side, c, name: c.name, level: c.level, s: Object.assign({}, c.stats), look: c.look,
    hp: c.hp, maxHp: maxHp(c), energy: maxEnergy(c), maxEnergy: maxEnergy(c), armor: c.armor, maxArmor: maxArmor(c), shield: shieldDef(c),
    weapon: w, fam: D.FAMILIES[w.fam], ranged: r, ammo: r ? r.ammo : 0, mod: c.mod, items: c.items.slice(), arch: c.arch,
    pos: side === 0 ? 2 : ARENA - 3, fx: { stun: 0, rage: 0, over: 0, burn: 0, burnDmg: 0 } };
}
class Fight {
  constructor(player, opp, rnd, opts = {}) {
    this.rnd = rnd || Math.random; this.f = [fighter(player, 0), fighter(opp, 1)];
    this.hype = opts.hype || 0; this.turn = this.f[0].s.speed >= this.f[1].s.speed ? 0 : 1; this.over = null; this.n = 0;
  }
  get cur() { return this.f[this.turn]; }
  other(f) { return this.f[1 - f.side]; }
  dist() { return Math.abs(this.f[0].pos - this.f[1].pos); }
  dir(f) { return f.pos < this.other(f).pos ? 1 : -1; }
  step(f) { return clamp(1 + Math.floor(f.s.speed / 12), 1, 3); }
  chargeRange(f) { return clamp(2 + Math.floor(f.s.speed / 10), 2, 5); }
  reach(f) { return f.fam.reach || 1; }
  hitChance(a, kind) {
    const d = this.other(a), shoot = kind === 'shoot';
    const atk = shoot ? (a.s.accuracy + a.s.speed) / 2 : a.s.accuracy;
    const dodge = d.s.defense * 0.65 + d.s.speed * 0.3 + d.shield;
    let ch = BASE_HIT[kind] + (shoot ? 0 : a.fam.hit) + (atk - dodge) * 1.6 + (a.fx.over ? 20 : 0);
    if (shoot) ch -= Math.max(0, this.dist() - 4) * 3;
    return Math.round(clamp(ch, 5, 97));
  }
  dmgRange(a, kind) {
    const s = a.s, shoot = kind === 'shoot', w = shoot ? a.ranged : a.weapon, fam = shoot ? 'ranged' : a.weapon.fam;
    const bonus = fam === 'ranged' ? s.speed * 0.4 + s.accuracy * 0.3 : fam === 'blade' ? (s.power + s.speed) * 0.42 : fam === 'spear' ? s.power * 0.55 + s.accuracy * 0.4 : s.power * 1.1;
    const k = MULT[kind] * (!shoot && a.fx.rage ? 1.5 : 1);
    return [Math.max(1, Math.round((w.min + bonus) * k)), Math.max(1, Math.round((w.max + bonus) * k))];
  }
  // everything the fighter whose turn it is could do now
  options() {
    const f = this.cur, o = this.other(f), d = this.dist(), out = [];
    const add = (id, label, ok, why, extra) => out.push(Object.assign({ id, label, cost: COST[id] || 0, ok: ok && f.energy >= (COST[id] || 0), why: !ok ? why : f.energy < (COST[id] || 0) ? 'Not enough energy' : '' }, extra || {}));
    const inReach = d <= this.reach(f);
    add('fwd', 'Forward', d > 1, 'Already face to face');
    add('back', 'Back', f.pos - this.dir(f) >= 0 && f.pos - this.dir(f) < ARENA, 'Back against the wall');
    add('charge', 'Charge', !inReach && d <= this.chargeRange(f) + 1, inReach ? 'Too close' : 'Too far away', { chance: this.hitChance(f, 'charge'), dmg: this.dmgRange(f, 'charge') });
    for (const k of ['quick', 'normal', 'power']) add(k, { quick: 'Quick', normal: 'Attack', power: 'Power' }[k], inReach, 'Out of reach', { chance: this.hitChance(f, k), dmg: this.dmgRange(f, k) });
    if (f.ranged) add('shoot', `Shoot (${f.ammo})`, f.ammo > 0 && d >= 2, f.ammo <= 0 ? 'Out of ammo' : 'Too close to aim', { chance: this.hitChance(f, 'shoot'), dmg: this.dmgRange(f, 'shoot') });
    add('taunt', 'Trash talk', true, '');
    add('rest', 'Rest', f.energy < f.maxEnergy, 'Energy is full');
    f.items.forEach((id, i) => out.push({ id: 'use:' + i, item: id, label: item(id).name, cost: 0, ok: true, why: '' }));
    void o; return out;
  }
  act(id) {
    if (this.over) return [];
    const f = this.cur, o = this.other(f), ev = [], opt = this.options().find(x => x.id === id);
    if (!opt || !opt.ok) return [{ type: 'invalid', who: f.side, why: opt ? opt.why : 'unknown action' }];
    f.energy -= opt.cost; this.n++;
    if (id === 'fwd' || id === 'back') this.move(f, id === 'fwd' ? this.step(f) : -this.step(f), ev);
    else if (id === 'charge') { this.move(f, this.dist() - 1, ev, true); if (this.dist() <= this.reach(f)) this.attack(f, 'charge', ev); }
    else if (id === 'quick' || id === 'normal' || id === 'power' || id === 'shoot') this.attack(f, id, ev);
    else if (id === 'taunt') this.taunt(f, ev);
    else if (id === 'rest') { const g = Math.max(15, Math.round(f.maxEnergy * 0.5)); f.energy = Math.min(f.maxEnergy, f.energy + g); ev.push({ type: 'rest', who: f.side, gain: g }); if (f.side === 0) this.crowd(-3, ev); }
    else if (id.startsWith('use:')) this.use(f, +id.slice(4), ev);
    this.endTurn(f, ev);
    return ev;
  }
  move(f, n, ev, charge) {
    const o = this.other(f), dir = this.dir(f), from = f.pos;
    let to = f.pos + dir * n;
    if (dir > 0) to = Math.min(to, o.pos - 1); else to = Math.max(to, o.pos + 1);
    to = clamp(to, 0, ARENA - 1); f.pos = to;
    ev.push({ type: charge ? 'charge' : 'move', who: f.side, from, to });
  }
  crowd(n, ev) { const before = this.hype; this.hype = clamp(this.hype + n, 0, 100); if (this.hype !== before) ev.push({ type: 'hype', value: this.hype }); }
  damage(t, dmg, ev, src) {
    const toArmor = src === 'taunt' ? 0 : Math.min(t.armor, Math.round(dmg * ABSORB)), toHp = dmg - toArmor;     // trash talk ignores armour
    t.armor -= toArmor; t.hp = Math.max(0, t.hp - toHp);
    ev.push({ type: 'damage', who: t.side, dmg, armor: toArmor, hp: toHp, src, hpLeft: t.hp, armorLeft: t.armor });
    if (t.hp <= 0 && !this.over) { this.over = { winner: 1 - t.side }; ev.push({ type: 'ko', who: t.side }); if (t.side === 1) this.crowd(20, ev); }
  }
  attack(f, kind, ev) {
    const o = this.other(f), ch = this.hitChance(f, kind), [lo, hi] = this.dmgRange(f, kind);
    if (kind === 'shoot') f.ammo--;
    const hit = this.rnd() * 100 < ch;
    if (!hit) { ev.push({ type: 'attack', who: f.side, kind, hit: false }); if (f.side === 0) this.crowd(-2, ev); return; }
    const crit = this.rnd() * 100 < clamp(4 + f.s.speed * 0.2, 4, 25);
    const dmg = Math.round((lo + this.rnd() * (hi - lo)) * (crit ? 1.6 : 1));
    ev.push({ type: 'attack', who: f.side, kind, hit: true, crit });
    this.damage(o, dmg, ev, kind);
    if (f.side === 0) this.crowd(crit ? 10 : kind === 'power' ? 7 : 4, ev);
    if (this.over) return;
    if (kind !== 'shoot') {
      const stun = (f.mod === 'shockmod' ? 12 : 0) + (f.fam.stun || 0);
      if (stun && this.rnd() * 100 < stun) { o.fx.stun = Math.max(o.fx.stun, 1); ev.push({ type: 'status', who: o.side, text: 'Stunned!' }); }
      if (f.mod === 'flamemod') { o.fx.burn = 3; o.fx.burnDmg = Math.max(2, Math.round(dmg * 0.15)); ev.push({ type: 'status', who: o.side, text: 'On fire!' }); }
      if (f.mod === 'leechmod') { const h = Math.min(f.maxHp - f.hp, Math.round(dmg * 0.25)); f.hp += h; ev.push({ type: 'heal', who: f.side, hp: h, hpLeft: f.hp, armorLeft: f.armor }); }
    }
  }
  taunt(f, ev) {
    const o = this.other(f), line = D.TAUNTS[(this.rnd() * D.TAUNTS.length) | 0];
    const gain = Math.round(6 + f.s.swagger * 1.2); f.energy = Math.min(f.maxEnergy, f.energy + gain);
    const pDmg = clamp(25 + (f.s.swagger - o.s.swagger) * 1.2, 8, 70), r = this.rnd() * 100;
    if (r < pDmg) {
      ev.push({ type: 'taunt', who: f.side, line, outcome: 'hurt', energy: gain });
      this.damage(o, Math.max(1, Math.round((f.s.swagger * 2.2 + f.level) * (0.7 + this.rnd() * 0.6))), ev, 'taunt');
      if (f.side === 0) this.crowd(12, ev);
    } else if (r < pDmg + (100 - pDmg) / 2 && this.dist() > 1) {
      ev.push({ type: 'taunt', who: f.side, line, outcome: 'lure', energy: gain });
      const from = o.pos, to = clamp(o.pos + this.dir(o) * Math.min(this.dist() - 1, 3), 0, ARENA - 1);
      o.pos = to; ev.push({ type: 'charge', who: o.side, from, to, lured: true });
      if (f.side === 0) this.crowd(6, ev);
    } else {
      ev.push({ type: 'taunt', who: f.side, line, outcome: 'shrug', reply: D.SHRUGS[(this.rnd() * D.SHRUGS.length) | 0], energy: gain });
      if (f.side === 0) this.crowd(3, ev);
    }
  }
  use(f, i, ev) {
    const id = f.items[i], it = item(id), o = this.other(f), fw = f.s.firmware; if (!it) return;
    f.items.splice(i, 1);
    ev.push({ type: 'use', who: f.side, item: id });
    const heal = n => { const h = Math.min(f.maxHp - f.hp, Math.round(n)); f.hp += h; ev.push({ type: 'heal', who: f.side, hp: h, hpLeft: f.hp, armorLeft: f.armor }); };
    const fix = n => { const a = Math.min(f.maxArmor - f.armor, Math.round(n)); f.armor += a; ev.push({ type: 'heal', who: f.side, armor: a, hpLeft: f.hp, armorLeft: f.armor }); };
    switch (id) {
      case 'kit': heal(f.maxHp * 0.22); break;
      case 'bigkit': heal(f.maxHp * 0.4); break;
      case 'patch': fix(f.maxArmor * 0.35); break;
      case 'bigpatch': fix(f.maxArmor); break;
      case 'battery': f.energy = f.maxEnergy; ev.push({ type: 'status', who: f.side, text: 'Energy full!' }); break;
      case 'blink': { const from = f.pos, to = o.pos > ARENA / 2 ? 0 : ARENA - 1; f.pos = to; ev.push({ type: 'blink', who: f.side, from, to }); break; }
      case 'hype': this.crowd(f.side === 0 ? 40 : 0, ev); heal(10 + f.s.swagger * 1.5); break;
      case 'shock': { const from = o.pos, to = clamp(o.pos - this.dir(o) * 4, 0, ARENA - 1); o.pos = to; ev.push({ type: 'push', who: o.side, from, to }); this.damage(o, Math.round(5 + fw * 1.5), ev, 'shock'); break; }
      case 'zap': this.damage(o, Math.round(15 + fw * 4.5), ev, 'zap'); break;
      case 'repair': heal(f.maxHp * 0.2 + fw * 3); break;
      case 'corrode': { const a = Math.round(o.armor * 0.4); o.armor -= a; ev.push({ type: 'damage', who: o.side, dmg: a, armor: a, hp: 0, src: 'corrode', hpLeft: o.hp, armorLeft: o.armor }); break; }
      case 'leech': { const e = Math.min(o.energy, 20 + fw * 2); o.energy -= e; f.energy = Math.min(f.maxEnergy, f.energy + e); ev.push({ type: 'status', who: o.side, text: `-${e} energy` }); break; }
      case 'plasma': if (this.rnd() < 0.9) this.damage(o, Math.round(30 + fw * 7), ev, 'plasma'); else ev.push({ type: 'attack', who: f.side, kind: 'plasma', hit: false }); break;
      case 'overclock': f.energy = f.maxEnergy; f.fx.over = 3; ev.push({ type: 'status', who: f.side, text: 'Overclocked!' }); break;
      case 'rage': f.fx.rage = 3; ev.push({ type: 'status', who: f.side, text: 'RAGE!' }); break;
      case 'remote': o.fx.stun = 2; ev.push({ type: 'status', who: o.side, text: 'Hacked!' }); break;
      case 'meltdown': if (this.rnd() < 0.85) this.damage(o, Math.round(60 + fw * 11), ev, 'meltdown'); else ev.push({ type: 'attack', who: f.side, kind: 'meltdown', hit: false }); break;
    }
    if (f.side === 0 && it.fw) this.crowd(8, ev);
  }
  endTurn(f, ev) {
    for (const k of ['rage', 'over']) if (f.fx[k] > 0) f.fx[k]--;
    if (this.over) return;
    if (this.n > 400) { const a = this.f[0], b = this.f[1]; this.over = { winner: a.hp / a.maxHp >= b.hp / b.maxHp ? 0 : 1, decision: true }; ev.push({ type: 'decision' }); return; }
    let next = 1 - f.side;
    for (let guard = 0; guard < 4; guard++) {
      const n = this.f[next];
      if (n.fx.burn > 0) { n.fx.burn--; this.damage(n, n.fx.burnDmg, ev, 'burn'); if (this.over) return; }
      if (n.fx.stun > 0) { n.fx.stun--; ev.push({ type: 'skip', who: n.side }); next = 1 - next; continue; }
      break;
    }
    this.turn = next;
  }
  // copy what changed back onto the player's character
  writeBack(c, side = 0) { const f = this.f[side]; c.hp = Math.max(1, f.hp); c.armor = f.armor; c.items = f.items.slice(); }
}

/* =====================================================================
   AI: picks an action for the fighter whose turn it is
   ===================================================================== */
function choose(fight, rnd) {
  rnd = rnd || fight.rnd;
  const f = fight.cur, o = fight.other(f), opts = fight.options(), ok = id => opts.find(x => x.id === id && x.ok);
  const style = (D.ARCHETYPES[f.arch] || D.ARCHETYPES.fencer).style, d = fight.dist();
  const useItem = id => { const i = f.items.indexOf(id); return i >= 0 ? 'use:' + i : null; };
  const avg = x => x.dmg ? x.chance / 100 * (x.dmg[0] + x.dmg[1]) / 2 : 0;
  // survival first
  if (f.hp < f.maxHp * 0.35) { const h = useItem('bigkit') || useItem('kit') || useItem('repair'); if (h) return h; }
  if (f.maxArmor && f.armor < f.maxArmor * 0.2 && rnd() < 0.6) { const p = useItem('bigpatch') || useItem('patch'); if (p) return p; }
  // finishing blows and big hacks
  for (const h of ['meltdown', 'plasma', 'zap']) { const u = useItem(h); if (u && (o.hp < 120 || rnd() < 0.35)) return u; }
  if (rnd() < 0.25) for (const h of ['remote', 'rage', 'corrode', 'overclock', 'shock']) { const u = useItem(h); if (u) return u; }
  if (f.energy < 16 && rnd() < 0.7) { const b = useItem('battery'); if (b) return b; }
  if (f.energy < 12) return f.s.swagger >= f.s.battery || style === 'taunt' ? 'taunt' : (ok('rest') ? 'rest' : 'taunt');
  if (style === 'taunt' && rnd() < (f.s.swagger > f.s.power * 2 ? 0.8 : 0.45)) return 'taunt';
  if (rnd() < 0.06) return 'taunt';
  const melee = ['quick', 'normal', 'power'].map(ok).filter(Boolean);
  const shoot = ok('shoot');
  if (style === 'ranged' && shoot && (d >= 3 || !melee.length)) return 'shoot';
  if (style === 'ranged' && d <= 2 && ok('back') && f.ammo > 0 && rnd() < 0.5) return 'back';
  if (melee.length) {
    const bias = { power: style === 'power' ? 1.25 : 1, quick: style === 'normal' ? 1.1 : 1, normal: 1 };
    let best = null, bv = -1;
    for (const m of melee) { const v = avg(m) * (bias[m.id] || 1) * (0.85 + rnd() * 0.3); if (v > bv) { bv = v; best = m.id; } }
    return best;
  }
  if (shoot && rnd() < 0.8) return 'shoot';
  if (ok('charge') && rnd() < 0.7) return 'charge';
  if (ok('fwd')) return 'fwd';
  return ok('rest') ? 'rest' : 'taunt';
}

root.BotCore = { ARENA, clamp, rngFrom, item, newChar, maxHp, maxEnergy, maxArmor, shieldDef, weaponOf, rangedOf, xpToNext, pointsSpent,
  discount, priceOf, tradeIn, lockReason, slotOf, buy, sellItem, afterFight, scavenge, gainXp, rewards,
  randomName, randomLook, genChar, challengers, tourneyOpponent, betweenRounds, champion, fork, rootBoss, bestTier, bestMaterial, Fight, choose, COST };
})(typeof window !== 'undefined' ? window : globalThis);
