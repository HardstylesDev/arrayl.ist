#!/usr/bin/env node
/* bot.brawl balance simulator (dev tool, not deployed).
   Plays whole careers with the game's own AI on both sides: the "player" picks a build, fights the middle
   challenger, rests at the dock, buys the best gear it can afford and spends points like that build would.
   It prints, per level, how often the player wins and how long fights take, then tries the champions,
   the tournaments and the two final bosses.

   node tools/sim.js                 all builds, 40 careers each
   node tools/sim.js brute 200       one build, more careers   */
'use strict';
const path = require('path');
require(path.join(__dirname, '../js/data.js')); require(path.join(__dirname, '../js/core.js'));
const D = BotData, C = BotCore;
const [buildArg, nArg] = process.argv.slice(2);
const BUILDS = buildArg && D.ARCHETYPES[buildArg] ? [buildArg] : Object.keys(D.ARCHETYPES);
const RUNS = +nArg || 40;

function fight(p, o, rnd, hype) {
  const F = new C.Fight(p, o, rnd, { hype }); let guard = 0;
  while (!F.over && guard++ < 1000) F.act(C.choose(F, rnd));
  F.writeBack(p);
  return { won: F.over && F.over.winner === 0, turns: F.n, hype: F.hype };
}
function spend(c, arch, rnd) {
  const w = D.ARCHETYPES[arch].w;
  while (c.points > 0) { let s = 0; for (const k in w) s += w[k]; let r = rnd() * s; for (const k in w) { r -= w[k]; if (r <= 0) { c.stats[k]++; break; } } c.points--; }
}
function shop(c, arch) {
  const A = D.ARCHETYPES[arch], fam = A.fams[0];
  const t = C.bestTier(fam, c.stats[D.FAMILIES[fam].stat]);
  if (C.item(c.gear.weapon).tier < t) C.buy(c, `${fam}${t}`);
  if (A.ranged) { const r = C.bestTier('ranged', c.stats.speed); if (!c.gear.ranged || C.item(c.gear.ranged).tier < r) C.buy(c, `ranged${r}`); }
  // armour: upgrade the slot that gains the most armour per gold, while we keep a small reserve
  for (let guard = 0; guard < 6; guard++) {
    const mat = C.bestMaterial(c.level); let best = null, bv = 0;
    for (const s of D.SLOTS) { const cur = c.gear[s.id] ? C.item(c.gear[s.id]) : null, nx = C.item(`${s.id}${mat}`); if (cur && cur.tier >= mat) continue; const gain = nx.armor - (cur ? cur.armor : 0), cost = C.priceOf(c, nx) - C.tradeIn(cur); if (cost <= c.gold - 30 && gain / Math.max(1, cost) > bv) { bv = gain / cost; best = nx.id; } }
    if (!best) break; C.buy(c, best);
  }
  c.armor = C.maxArmor(c);                                       // pays for armour repair
  const kits = c.items.filter(i => i === 'kit' || i === 'bigkit').length;
  for (let k = kits; k < 2; k++) C.buy(c, c.level >= 9 ? 'bigkit' : 'kit');
  if (A.hacks) for (const h of ['plasma', 'zap', 'meltdown']) if (!C.lockReason(c, C.item(h)) && c.items.length < 5) C.buy(c, h);
}
const pct = (a, b) => b ? Math.round(100 * a / b) + '%' : '-';
for (const arch of BUILDS) {
  const lv = {}; let champs = {}, tourn = {}, finals = { fork: [0, 0], root: [0, 0] }, deaths = 0, days = 0;
  for (let run = 0; run < RUNS; run++) {
    const rnd = C.rngFrom(run * 7919 + 17);
    const c = C.newChar('Sim', C.randomLook(rnd)); c.points = D.START_POINTS; spend(c, arch, rnd); c.hp = C.maxHp(c);
    let fights = 0;
    while (c.level < D.MAX_LEVEL && fights < 600) {
      shop(c, arch);
      const opp = C.challengers(c, rnd)[1];
      const r = fight(c, opp, rnd, 0); fights++;
      const L = lv[c.level] || (lv[c.level] = { w: 0, n: 0, turns: 0, gold: 0, arm: 0, oarm: 0, wt: 0, owt: 0 });
      L.arm += C.maxArmor(c); L.oarm += C.maxArmor(opp); L.wt += C.weaponOf(c).tier; L.owt += C.weaponOf(opp).tier;
      L.n++; L.turns += r.turns; if (r.won) L.w++; else deaths++;
      if (r.won) { const rw = C.rewards(c, opp, r.hype, 'duel'); c.gold += rw.gold + rw.crowd; C.gainXp(c, rw.xp); spend(c, arch, rnd); }
      L.gold = c.gold;
      c.gold -= Math.min(c.gold, C.dockPrice(c)); C.rest(c); days++;
      // champions and tournaments at their level, with a copy so the career goes on either way
      for (const ch of D.CHAMPIONS) if (c.level === ch.level + 1 && !champs[ch.id + run]) {       // most players grind a level first
        champs[ch.id + run] = 1; const copy = JSON.parse(JSON.stringify(c)); shop(copy, arch); copy.hp = C.maxHp(copy);
        const res = fight(copy, C.champion(ch, rnd), rnd, 0); (champs[ch.id] || (champs[ch.id] = [0, 0]))[res.won ? 0 : 1]++;
      }
      for (const t of D.TOURNAMENTS) if (c.level === t.level + 1 && !tourn[t.id + run]) {
        tourn[t.id + run] = 1; const copy = JSON.parse(JSON.stringify(c)); shop(copy, arch); copy.hp = C.maxHp(copy); let ok = true;
        for (let round = 0; round < 3 && ok; round++) { const arc = Object.keys(D.ARCHETYPES)[(rnd() * 6) | 0]; ok = fight(copy, C.tourneyOpponent(t, round, rnd), rnd, 0).won; C.betweenRounds(copy); }
        (tourn[t.id] || (tourn[t.id] = [0, 0]))[ok ? 0 : 1]++;
      }
    }
    if (c.level >= D.FORK.level) {
      const copy = JSON.parse(JSON.stringify(c)); shop(copy, arch); copy.hp = C.maxHp(copy);
      finals.fork[fight(copy, C.fork(copy), rnd, 0).won ? 0 : 1]++;
      copy.hp = C.maxHp(copy); copy.armor = C.maxArmor(copy); shop(copy, arch);
      finals.root[fight(copy, C.rootBoss(rnd), rnd, 0).won ? 0 : 1]++;
    }
  }
  console.log(`\n=== ${arch} (${RUNS} careers, ${deaths} lost duels, ${Math.round(days / RUNS)} days per career) ===`);
  const rows = Object.entries(lv).map(([l, L]) => `L${l.padStart(2)} win ${pct(L.w, L.n).padStart(4)}  ${(L.turns / L.n).toFixed(0).padStart(3)} actions  ${String(Math.round(L.n / RUNS * 10) / 10).padStart(4)} fights  armour ${Math.round(L.arm / L.n)}/${Math.round(L.oarm / L.n)}  weapon ${(L.wt / L.n).toFixed(1)}/${(L.owt / L.n).toFixed(1)}`);
  for (let i = 0; i < rows.length; i += 2) console.log(rows.slice(i, i + 2).join('   |   '));
  console.log('champions: ' + D.CHAMPIONS.map(ch => `${ch.name} ${champs[ch.id] ? pct(champs[ch.id][0], champs[ch.id][0] + champs[ch.id][1]) : '-'}`).join(', '));
  console.log('tournaments: ' + D.TOURNAMENTS.map(t => `${t.name} ${tourn[t.id] ? pct(tourn[t.id][0], tourn[t.id][0] + tourn[t.id][1]) : '-'}`).join(', '));
  console.log(`fork ${pct(finals.fork[0], finals.fork[0] + finals.fork[1])}, root ${pct(finals.root[0], finals.root[0] + finals.root[1])}`);
}
