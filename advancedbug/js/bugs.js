/* de.bug content: the bugs and the rounds.
   Every bug pops into its children, just like bloons. Runs in the browser and in node (tools/sim.js). */
(function (root) {
"use strict";

// speed is relative (1 = a gnat). hp > 1 means it takes several hits before it pops.
// immune: damage types that bounce off. blimp: the big ones (can't be stunned or knocked back by most things).
const BUGS = {
  gnat:      { name: 'Gnat',      color: '#e04848', speed: 1.0,  hp: 1, size: 9,  children: [] },
  mite:      { name: 'Mite',      color: '#3ec1ff', speed: 1.4,  hp: 1, size: 10, children: ['gnat'] },
  beetle:    { name: 'Beetle',    color: '#4fbf4a', speed: 1.8,  hp: 1, size: 11, children: ['mite'] },
  wasp:      { name: 'Wasp',      color: '#ffd23f', speed: 3.2,  hp: 1, size: 11, children: ['beetle'], wings: true },
  firefly:   { name: 'Firefly',   color: '#ff7ac0', speed: 3.5,  hp: 1, size: 11, children: ['wasp'], wings: true },
  tar:       { name: 'Tar Bug',   color: '#2a2a3a', speed: 1.8,  hp: 1, size: 8,  children: ['firefly', 'firefly'], immune: ['explosion'] },
  frost:     { name: 'Frost Bug', color: '#f2f6ff', speed: 2.0,  hp: 1, size: 8,  children: ['firefly', 'firefly'], immune: ['cold'] },
  static:    { name: 'Static Bug', color: '#a06bff', speed: 3.0, hp: 1, size: 10, children: ['firefly', 'firefly'], immune: ['energy', 'fire', 'plasma'] },
  armored:   { name: 'Armored Bug', color: '#8a8fa0', speed: 1.0, hp: 1, size: 11, children: ['tar', 'tar'], immune: ['sharp'], metal: true },
  zebra:     { name: 'Tarfrost',  color: '#f2f6ff', speed: 1.8,  hp: 1, size: 11, children: ['tar', 'frost'], immune: ['explosion', 'cold'], stripes: true },
  prism:     { name: 'Prism Bug', color: '#ff5fa2', speed: 2.2,  hp: 1, size: 12, children: ['zebra', 'zebra'], rainbow: true },
  shellback: { name: 'Shellback', color: '#b8723a', speed: 2.5,  hp: 10, size: 14, children: ['prism', 'prism'], shell: true },
  hive:      { name: 'Hive',      color: '#3ec1ff', speed: 1.0,  hp: 200, size: 34, children: ['shellback', 'shellback', 'shellback', 'shellback'], blimp: 1 },
  queen:     { name: 'Queen Hive', color: '#e04848', speed: 0.25, hp: 700, size: 44, children: ['hive', 'hive', 'hive', 'hive'], blimp: 2 },
  mothership:{ name: 'Mothership', color: '#4fbf4a', speed: 0.18, hp: 4000, size: 56, children: ['queen', 'queen', 'queen', 'queen'], blimp: 3 },
  drone:     { name: 'Stealth Drone', color: '#2a2a3a', speed: 2.75, hp: 400, size: 30, children: ['shellback', 'shellback', 'shellback', 'shellback', 'shellback', 'shellback'], blimp: 2, immune: ['sharp', 'explosion'], camo: true, childMods: { camo: true, regrow: true } },
  panic:     { name: 'Kernel Panic', color: '#a06bff', speed: 0.18, hp: 20000, size: 66, children: ['mothership', 'mothership', 'drone', 'drone', 'drone'], blimp: 4, boss: true },
};
// fortified: armored, shellbacks and blimps get double health
const FORTIFIABLE = t => t === 'armored' || t === 'shellback' || !!BUGS[t].blimp;
for (const [id, b] of Object.entries(BUGS)) { b.id = id; b.immune = b.immune || []; }
// red bug equivalent: how many pops a bug is worth in total (lives lost when it gets through)
const RBE = {};
function rbe(t) { if (RBE[t]) return RBE[t]; const b = BUGS[t]; RBE[t] = b.hp + b.children.reduce((a, c) => a + rbe(c), 0) - (b.hp > 1 ? 0 : 0); return RBE[t]; }
for (const t in BUGS) rbe(t);
// regrow climbs back up this ladder, one step every few seconds, never above where it started
const LADDER = ['gnat', 'mite', 'beetle', 'wasp', 'firefly'];

/* =====================================================================
   ROUNDS. A round is a list of groups: { t: type, n: count, gap: seconds apart, at: start time, camo, regrow, fort }
   The first 40 are hand made; after that they are built from a budget that grows every round.
   ===================================================================== */
const g = (t, n, gap, at, mods) => Object.assign({ t, n, gap, at: at || 0 }, mods || {});
const HAND = [
  [g('gnat', 20, 0.9)],
  [g('gnat', 32, 0.7)],
  [g('gnat', 20, 0.7), g('mite', 6, 1, 6)],
  [g('gnat', 30, 0.6), g('mite', 15, 0.8, 5)],
  [g('mite', 25, 0.6), g('gnat', 10, 0.5, 3)],
  [g('beetle', 4, 1.2), g('mite', 15, 0.6, 2), g('gnat', 15, 0.5, 4)],
  [g('beetle', 10, 0.8), g('mite', 20, 0.5, 4)],
  [g('beetle', 14, 0.7), g('mite', 20, 0.5, 3), g('gnat', 10, 0.4, 6)],
  [g('beetle', 30, 0.5)],
  [g('mite', 40, 0.35)],
  [g('wasp', 3, 1.5), g('beetle', 12, 0.6, 2), g('mite', 10, 0.5, 5)],
  [g('wasp', 5, 1.2), g('beetle', 15, 0.5, 3)],
  [g('mite', 50, 0.25), g('beetle', 23, 0.4, 6)],
  [g('firefly', 5, 1), g('wasp', 10, 0.8, 3), g('beetle', 15, 0.5, 5), g('gnat', 30, 0.3, 8)],
  [g('wasp', 15, 0.6), g('firefly', 8, 0.8, 4), g('beetle', 10, 0.5, 6)],
  [g('beetle', 40, 0.2), g('wasp', 8, 0.5, 6)],
  [g('wasp', 12, 0.6, 0, { regrow: true })],
  [g('beetle', 80, 0.15)],
  [g('firefly', 15, 0.5), g('wasp', 10, 0.5, 4, { regrow: true }), g('beetle', 10, 0.4, 7)],
  [g('tar', 6, 0.8), g('firefly', 15, 0.4, 4)],
  [g('firefly', 40, 0.25)],
  [g('frost', 16, 0.5)],
  [g('tar', 5, 0.8), g('frost', 5, 0.8, 4), g('firefly', 10, 0.4, 8)],
  [g('beetle', 1, 0, 0, { camo: true }), g('mite', 30, 0.3, 1), g('wasp', 10, 0.5, 5)],
  [g('static', 10, 0.6), g('wasp', 25, 0.3, 3, { regrow: true })],
  [g('zebra', 3, 1), g('firefly', 25, 0.3, 2), g('tar', 6, 0.5, 6)],
  [g('gnat', 100, 0.08), g('mite', 60, 0.1, 3), g('beetle', 45, 0.12, 6), g('wasp', 45, 0.15, 9)],
  [g('armored', 6, 1)],
  [g('wasp', 16, 0.4, 0, { regrow: true }), g('firefly', 12, 0.4, 3, { camo: true })],
  [g('armored', 9, 0.8), g('zebra', 4, 0.8, 4)],
  [g('zebra', 8, 0.6), g('prism', 2, 1, 4), g('static', 8, 0.5, 6)],
  [g('tar', 15, 0.45), g('frost', 15, 0.45, 6), g('firefly', 20, 0.3, 12, { regrow: true })],
  [g('wasp', 20, 0.3, 0, { camo: true }), g('firefly', 20, 0.3, 4)],
  [g('zebra', 20, 0.35), g('wasp', 100, 0.08, 4)],
  [g('firefly', 35, 0.2), g('tar', 30, 0.25, 4), g('frost', 25, 0.25, 8), g('prism', 5, 0.8, 11)],
  [g('firefly', 140, 0.08)],
  [g('tar', 20, 0.3), g('frost', 15, 0.3, 3), g('prism', 10, 0.5, 6, { camo: true }), g('armored', 6, 0.8, 9)],
  [g('shellback', 8, 1.2), g('prism', 8, 0.6, 5), g('zebra', 12, 0.4, 9)],
  [g('prism', 10, 0.5), g('zebra', 20, 0.3, 4), g('shellback', 6, 1, 8, { regrow: true })],
  [g('hive', 1, 0), g('shellback', 6, 1, 6)],
];
// what may appear from which round on (procedural rounds)
const POOL = [
  { t: 'prism', from: 36, w: 3 }, { t: 'zebra', from: 30, w: 2 }, { t: 'armored', from: 28, w: 1.5 }, { t: 'static', from: 25, w: 1 },
  { t: 'shellback', from: 38, w: 4 }, { t: 'hive', from: 42, w: 2 }, { t: 'queen', from: 60, w: 1.2 }, { t: 'mothership', from: 80, w: 0.8 }, { t: 'drone', from: 90, w: 0.8 },
];
const budget = r => Math.round(900 * Math.pow(1.075, r - 40));
function rnd32(seed) { return () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
function round(r) {                                                      // r is 1-based
  if (r <= HAND.length) return HAND[r - 1];
  if (r === 100) return [g('panic', 1, 0), g('shellback', 30, 0.3, 4, { fort: true })];
  const R = rnd32(r * 7919), out = []; let left = budget(r), at = 0;
  // milestone rounds bring the next big one
  if (r === 60) { out.push(g('queen', 1, 0)); left -= RBE.queen; at = 4; }
  if (r === 80) { out.push(g('mothership', 1, 0)); left -= RBE.mothership; at = 5; }
  if (r === 90) { out.push(g('drone', 1, 0)); left -= RBE.drone; at = 3; }
  const pool = POOL.filter(p => r >= p.from && RBE[p.t] <= Math.max(left * 0.7, RBE.shellback * 2));
  for (let guard = 0; left > RBE.prism * 4 && guard < 40; guard++) {
    let sum = 0; for (const p of pool) sum += p.w; let x = R() * sum, p = pool[0];
    for (const q of pool) { x -= q.w; if (x <= 0) { p = q; break; } }
    const big = BUGS[p.t].blimp, n = Math.max(1, Math.min(big ? 12 : 60, Math.floor(left * (0.2 + R() * 0.3) / RBE[p.t])));
    const mods = {};
    if (r >= 45 && R() < 0.25 && !big) mods.camo = true;
    if (r >= 40 && R() < 0.3 && !big) mods.regrow = true;
    if (r >= 55 && R() < Math.min(0.5, (r - 50) * 0.02) && FORTIFIABLE(p.t)) mods.fort = true;
    out.push(g(p.t, n, big ? Math.max(0.6, 3 - r * 0.02) : Math.max(0.06, 0.5 - r * 0.004), at, mods));
    left -= n * RBE[p.t] * (mods.fort ? 1.6 : 1); at += 2 + R() * 4;
  }
  return out;
}
// cash per pop drops in the late game, like the original
const popCash = r => r > 100 ? 0.05 : r > 85 ? 0.1 : r > 60 ? 0.2 : r > 50 ? 0.5 : 1;
const roundBonus = r => 100 + r;
// past round 80 the big ones get tougher and faster
const freeplay = r => ({ hp: r <= 80 ? 1 : 1 + (r - 80) * 0.02 + Math.max(0, r - 100) * 0.03, speed: r <= 80 ? 1 : 1 + Math.min(1.5, (r - 80) * 0.01) });

root.DBBugs = { BUGS, RBE, LADDER, FORTIFIABLE, round, popCash, roundBonus, freeplay, rnd32 };
})(typeof window !== 'undefined' ? window : globalThis);
