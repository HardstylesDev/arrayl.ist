/* craft.wars balance check: an autoplayer fights every level many times and reports how it went.
   usage: node tools/check.js [tier] [runs] [noise] [level numbers, comma separated]
   noise is how wobbly the autoplayer's aim is (0.05 is a sharp player, 0.12 a sloppy one).
   It buys everything up to the tier you give, and every upgrade and crewmate the game has. */
"use strict";
const path = require('path');
require(path.join(__dirname, '../js/core.js'));
require(path.join(__dirname, '../js/levels.js'));
const { Sim, LEVELS, mulberry, WEAPONS, PLAYER_WEAPONS } = globalThis.CraftWars;
const tier = process.argv[2] !== undefined ? +process.argv[2] : 3, runs = +(process.argv[3] || 20), noise = +(process.argv[4] || 0.07);
const only = process.argv[5] ? process.argv[5].split(',').map(Number) : null;
const all = {}; for (const w of PLAYER_WEAPONS) all[w] = true;
const mods = globalThis.CraftWars.UPGRADES ? Object.keys(globalThis.CraftWars.UPGRADES) : [];
const opts = rnd => ({ tier, owned: all, mods: Object.fromEntries(mods.map(k => [k, true])), crew: { gran: true }, rnd });

// the autoplayer: rockets at heavy targets, area ammo at clumps, rubber balls otherwise
function pickWeapon(s) {
  const foes = s.alive('foe'), has = w => s.ammo[w] > 0;
  if (has('rocket') && foes.some(f => f.def.boss || f.k === 'heavy')) return 'rocket';
  if (has('cluster') && foes.length >= 3) return 'cluster';
  if (has('grenade') && foes.length >= 2) return 'grenade';
  if (has('charge') && foes.length >= 2) return 'charge';
  return 'ball';
}
function fight(level, seed) {
  const rnd = mulberry(seed), s = new Sim(level, opts(rnd));
  let steps = 0;
  while (s.state !== 'won' && s.state !== 'lost' && steps < 120 * 60 * 15) {
    if (s.turn === 'player' && s.state === 'aim') {
      const w = pickWeapon(s), p = s.aim(s.shooter, noise, w);
      if (!p) break;
      s.fire(p.a, p.p, w);
    }
    // remote charges: set off when one is next to a bot, or after a while
    if (s.detonate) for (const sh of s.shots) if (sh.alive && sh.type === 'charge' && sh.team === 'crew' && (sh.t > 3 || s.alive('foe').some(f => Math.hypot(f.x - sh.x, f.y - sh.y) < 1.6))) s.detonate();
    s.step(); steps++;
    s.drain();
  }
  const hp = s.alive('crew').reduce((a, b) => a + b.hp, 0);
  return { win: s.state === 'won', shots: s.shotsTaken, rounds: s.round, hp, mins: steps / 120 / 60 };
}
console.log(`tier ${tier}, ${runs} runs a level, aim noise ${noise}`);
console.log('lvl  name                    win%   shots(avg)  par  rounds  crew hp left  minutes');
LEVELS.forEach((l, i) => {
  if (only && !only.includes(i + 1)) return;
  const res = []; for (let k = 0; k < runs; k++) res.push(fight(l, 1000 + k * 7919 + i));
  const w = res.filter(r => r.win), avg = (a, f) => a.length ? a.reduce((x, r) => x + f(r), 0) / a.length : 0;
  console.log(`${String(i + 1).padStart(3)}  ${l.name.padEnd(22)} ${String(Math.round(w.length / runs * 100)).padStart(4)}%   ${avg(w, r => r.shots).toFixed(1).padStart(8)}   ${String(l.par).padStart(4)}  ${avg(w, r => r.rounds).toFixed(1).padStart(6)}  ${avg(w, r => r.hp).toFixed(0).padStart(12)}  ${avg(res, r => r.mins).toFixed(1).padStart(7)}`);
});
