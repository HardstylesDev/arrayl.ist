// de.bug smoke test + balance check. Run: node debug/tools/sim.js
// 1) every tower at every legal crosspath fights a heavy round (catches crashes / NaN)
// 2) a greedy bot plays each map on medium and reports how far it gets
const path = require('path');
for (const f of ['bugs', 'maps', 'towers', 'core']) require(path.join(__dirname, '../js', f + '.js'));
const { Game, canCrosspath } = DB, { TOWERS } = DBTowers, { MAPS } = DBMaps, { rnd32 } = DBBugs;

function coverage(g, x, y, r) { let n = 0; for (let s = 0; s < g.path.total; s += 12) { const p = DB.posAt(g.path, s); if ((p.x - x) ** 2 + (p.y - y) ** 2 < r * r) n += 1 + s / g.path.total * 0.3; } return n; }
function bestSpot(g, id, R) {
  const def = DBTowers.BY_ID[id], r = Math.min(def.range, 300); let best = null, bv = -1;
  for (let i = 0; i < 500; i++) { const xy = spot(g, id, R); if (!xy) break; const v = coverage(g, xy[0], xy[1], r); if (v > bv) { bv = v; best = xy; } }
  return best;
}
function spot(g, id, R) {
  for (let i = 0; i < 4000; i++) {
    const s = R() * g.path.total, p = DB.posAt(g.path, s), a = R() * Math.PI * 2, d = 40 + R() * 70;
    const x = p.x + Math.cos(a) * d, y = p.y + Math.sin(a) * d;
    if (!g.placeError(id, x, y)) return [x, y];
  }
  return null;
}
// --- 1. every crosspath ---
let combos = 0, errors = 0;
const tops = [[5, 2, 0], [5, 0, 2], [2, 5, 0], [0, 5, 2], [2, 0, 5], [0, 2, 5], [0, 0, 0]];
for (const def of TOWERS) for (const up of tops) {
  const g = new Game('lake', 'medium', { rnd: rnd32(7) }); g.cash = 1e9; g.round = 69;
  const xy = spot(g, def.id, rnd32(3)); if (!xy) { console.log('no spot for', def.id); continue; }
  const t = g.place(def.id, xy[0], xy[1]);
  for (let p = 0; p < 3; p++) for (let k = 0; k < up[p]; k++) if (!g.upgrade(t, p)) { console.log('upgrade failed', def.id, up, p); errors++; }
  try {
    g.startRound(); let used = false;
    for (let i = 0; i < 60 * 40; i++) { g.step(1 / 60); if (i === 300 && t.st.ability) used = g.useAbility(t); g.drain(); }
    if (!isFinite(g.cash) || g.bugs.some(b => !isFinite(b.x) || !isFinite(b.hp))) { console.log('NaN', def.id, up); errors++; }
    combos++;
    if (up.join('') !== '000' && up[0] + up[1] + up[2] === 7 && process.argv.includes('-v')) console.log(def.id.padEnd(10), up.join('-'), 'pops', String(t.pops).padStart(6), t.st.ability ? 'ability:' + used : '');
  } catch (e) { console.log('CRASH', def.id, up, e.stack); errors++; }
}
// crosspath rule
console.assert(canCrosspath([2, 0, 0], 1) && !canCrosspath([3, 1, 0], 2) && !canCrosspath([3, 2, 0], 1) && canCrosspath([2, 2, 0], 0), 'crosspath rule');
console.log(`${combos} tower builds ran, ${errors} errors`);

// --- 2. greedy bot player ---
const PLAN = ['dart', 'dart', 'bomb', 'dart', 'ninja', 'tack', 'alch', 'sniper', 'wizard', 'dartling', 'glue', 'super', 'spike', 'hub', 'bomb', 'mortar', 'druid', 'boat', 'super', 'super'];
function play(mapId, diff, seed) {
  const g = new Game(mapId, diff, { rnd: rnd32(seed) }), R = rnd32(seed + 1); let step = 0;
  while (!g.over && g.round < g.diff.rounds) {
    // spend: next planned tower, else upgrade the cheapest legal upgrade
    for (let guard = 0; guard < 30; guard++) {
      const id = PLAN[step % PLAN.length], def = DBTowers.BY_ID[id];
      if (step < PLAN.length && def.water === 'only' && !(g.map.water || []).length) { step++; continue; }
      if (g.towers.length < Math.min(PLAN.length, 3 + g.round / 3) && g.cash >= g.price(def.cost, 0, 0)) { const xy = bestSpot(g, id, R); if (xy && g.place(id, xy[0], xy[1])) { step++; continue; } step++; continue; }
      let best = null, bc = Infinity;
      for (const t of g.towers) for (let p = 0; p < 3; p++) { const c = g.upgradeCost(t, p); if (c !== null && c < bc && (t.up[p] < 4 || g.round > 50)) { bc = c; best = [t, p]; } }
      if (best && g.cash >= bc) g.upgrade(best[0], best[1]); else break;
    }
    for (const t of g.towers) if (t.st.ability && t.abilityCd <= 0 && g.bugs.length) g.useAbility(t);
    g.startRound();
    g.leakLog = g.leakLog || {}; const lb = g.lives; let n = 0; while (g.wave && !g.over && n++ < 60 * 400) { g.step(1 / 30); if (n % 30 === 0) for (const t of g.towers) if (t.st.ability && t.abilityCd <= 0 && g.bugs.length > 20) g.useAbility(t); g.drain(); }
    if (g.lives < lb) g.leakLog[g.round] = lb - g.lives;
  }
  return g;
}
for (const m of MAPS) for (const d of ['easy', 'medium', 'hard']) {
  const t0 = Date.now(), g = play(m.id, d, 11);
  console.log(`${m.id.padEnd(7)} ${d.padEnd(6)} ${g.over ? 'LOST at round ' + g.over.round : 'WON ' + g.round} lives ${g.lives} cash ${Math.floor(g.cash)} towers ${g.towers.length} pops ${g.stats.pops} (${Date.now() - t0}ms) leaks ${JSON.stringify(g.leakLog)}`);
}
