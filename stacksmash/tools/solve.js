#!/usr/bin/env node
/* stack.smash level checker + par solver (dev tool, not deployed).

   node tools/solve.js                 check + solve every level, print a report
   node tools/solve.js 25 26           only these level numbers
   node tools/solve.js 25 --check      only the stability check (fast)
   node tools/solve.js 25 --write      also write cubes / stars / par back into the level file
   options: --spare N (default 2)  --beam N (default 5)  --tries N (shots sampled per step, default 70)  --seed N

   For every level it
     1. builds it and lets it settle, and complains if blocks slid or bugs died before the first shot
        (an unstable structure means the level plays differently every time),
     2. searches for a winning sequence of shots with a small beam search over (angle, power, tap time),
     3. suggests a loadout: the shots the solver needed + 2 spares (--spare N) (taken from the front of `cubes`),
        and star thresholds of 50% / 80% of the solver's total with that loadout (rounded to 100).
   The solver is a decent player, not a perfect one: if it cannot win, the level is probably too hard. */
'use strict';
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..');
globalThis.planck = require(path.join(ROOT, 'js/vendor/planck.min.js'));
require(path.join(ROOT, 'js/core.js'));
const LEVEL_DIR = path.join(ROOT, 'js/levels');
const levelFiles = fs.readdirSync(LEVEL_DIR).filter(f => /^\d+-.*\.js$/.test(f)).sort((a, b) => parseInt(a) - parseInt(b));
const fileOfWorld = [];
for (const f of levelFiles) { const before = StackSmash.WORLDS.length; require(path.join(LEVEL_DIR, f)); for (let w = before; w < StackSmash.WORLDS.length; w++) fileOfWorld[w] = f; }
const { Sim, LEVELS, CUBES, LAUNCH_K, MAX_PULL, DT } = StackSmash;

const args = process.argv.slice(2);
const opt = (k, d) => { const i = args.indexOf(k); return i >= 0 ? +args[i + 1] : d; };
const SPARE = opt('--spare', 2), BEAM = opt('--beam', 5), TRIES = opt('--tries', 70), WRITE = args.includes('--write'), CHECK = args.includes('--check');
let seed = opt('--seed', 12345);
const rand = () => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed / 0x7fffffff; };
const ids = args.filter((a, i) => /^\d+$/.test(a) && !/^--/.test(args[i - 1] || '')).map(Number);
const todo = ids.length ? ids.map(id => LEVELS[id - 1]).filter(Boolean) : LEVELS;

// ---------- simulation helpers ----------
function shoot(sim, s) {
  const an = sim.sling;
  let px = an.x - Math.cos(s.a) * s.d, py = an.y - Math.sin(s.a) * s.d;
  px = Math.min(px, an.x - 0.12); py = Math.max(py, 0.55);       // same limits as the in-game slingshot
  sim.launch(px, py, (an.x - px) * LAUNCH_K, (an.y - py) * LAUNCH_K);
  let t = 0, tapped = s.tap == null;
  while ((sim.state === 'flying' || sim.state === 'winning') && t < 30) {
    sim.step(); t += DT;
    if (!tapped && t >= s.tap) { sim.tap(); tapped = true; }
  }
  sim.drain();
}
function play(level, shots, cubes) {
  const sim = new Sim(Object.assign({}, level, { cubes: cubes || level.cubes }));
  sim.drain();
  for (const s of shots) { if (sim.state !== 'aim') break; shoot(sim, s); }
  return sim;
}
const killed = sim => sim.bugs.length - sim.bugsLeft;
const value = sim => (sim.state === 'won' ? 1e9 : 0) + killed(sim) * 1e6 + sim.score;
function randomShot(type) {
  const s = { a: -0.45 + rand() * 1.75, d: 0.9 + rand() * (MAX_PULL - 0.9), tap: null };
  if (CUBES[type].ability && rand() < 0.8) s.tap = 0.25 + rand() * 1.9;
  return s;
}

// ---------- 1. stability ----------
function stability(level) {
  const sim = new Sim(level), issues = [];
  let worst = 0;
  for (const b of sim.blocks) { const p = b.body.getPosition(); worst = Math.max(worst, Math.hypot(p.x - b.def.x, p.y - b.def.y)); }
  if (worst > 0.2) issues.push(`a block moved ${worst.toFixed(2)} m while settling`);
  const lostBlocks = level.blocks.length - sim.blocks.length; if (lostBlocks) issues.push(`${lostBlocks} block(s) broke while settling`);
  if (sim.bugsLeft !== level.bugs.length) issues.push(`${level.bugs.length - sim.bugsLeft} bug(s) died while settling`);
  for (const g of sim.bugs) { const p = g.body.getPosition(); if (Math.hypot(p.x - g.def.x, p.y - g.def.y) > 0.3) issues.push(`a bug rolled away from x=${g.def.x}`); }
  return { worst, issues };
}

// ---------- 2. beam search ----------
function solve(level) {
  let beam = [{ shots: [], v: 0 }], best = null;
  for (let depth = 0; depth < level.cubes.length; depth++) {
    const type = level.cubes[depth], cand = [];
    for (const node of beam) {
      for (let k = 0; k < TRIES; k++) {
        const shots = node.shots.concat([randomShot(type)]);
        const sim = play(level, shots);
        const c = { shots, v: value(sim), sim };
        cand.push(c);
        if (sim.state === 'won' && (!best || c.shots.length < best.shots.length || (c.shots.length === best.shots.length && sim.total > best.sim.total))) best = c;
      }
    }
    if (best) break;                                    // fewest shots wins; keep the best total at that depth
    cand.sort((a, b) => b.v - a.v);
    const seen = new Set(); beam = [];
    for (const c of cand) { const key = Math.round(c.v / 500); if (seen.has(key)) continue; seen.add(key); beam.push(c); if (beam.length >= BEAM) break; }
    if (!beam.length || beam.every(c => c.sim.state === 'lost')) break;
  }
  return best;
}

// ---------- 3. write back ----------
function writeBack(level, cubes, stars, par) {
  const file = path.join(LEVEL_DIR, fileOfWorld[level.world]);
  let src = fs.readFileSync(file, 'utf8');
  const nameAt = src.indexOf(`name: ${JSON.stringify(level.name).replace(/^"|"$/g, "'")}`);
  const at = nameAt >= 0 ? nameAt : src.indexOf(`name: ${JSON.stringify(level.name)}`);
  if (at < 0) return console.log(`   ! could not find "${level.name}" in ${fileOfWorld[level.world]}, update it by hand`);
  const re = /cubes: \[[^\]]*\](?:, stars: \[[^\]]*\])?(?:, par: [\d.]+)?/g; re.lastIndex = at;
  const m = re.exec(src); if (!m) return console.log('   ! no cubes: line found');
  const line = `cubes: [${cubes.map(c => `'${c}'`).join(', ')}], stars: [${stars.join(', ')}], par: ${par}`;
  src = src.slice(0, m.index) + line + src.slice(m.index + m[0].length);
  fs.writeFileSync(file, src); console.log(`   wrote ${fileOfWorld[level.world]}`);
}

// ---------- run ----------
let failed = 0;
for (const level of todo) {
  const t0 = Date.now(), st = stability(level);
  const head = `#${level.id} ${level.name}`.padEnd(30);
  if (CHECK) { console.log(`${head} ${st.issues.length ? 'UNSTABLE: ' + st.issues.join('; ') : `stable (max drift ${st.worst.toFixed(2)} m)`}`); continue; }
  const best = solve(level);
  const secs = ((Date.now() - t0) / 1000).toFixed(0) + 's';
  if (st.issues.length) console.log(`${head} UNSTABLE: ${st.issues.join('; ')}`);
  if (!best) { failed++; console.log(`${head} NOT SOLVED with [${level.cubes.join(', ')}] (${secs})`); continue; }
  const n = best.shots.length, cubes = level.cubes.slice(0, Math.min(level.cubes.length, n + SPARE));
  const sim = play(level, best.shots, cubes), total = Math.round(sim.total);
  const stars = [Math.round(total * 0.5 / 100) * 100, Math.round(total * 0.8 / 100) * 100];
  const cur = level.stars && isFinite(level.stars[0]) ? ` | current: ${level.cubes.length} cubes, stars ${level.stars.join('/')}` : '';
  console.log(`${head} solved in ${n} shot(s), ${killed(sim)}/${level.bugs.length} bugs, total ${total} -> cubes ${cubes.length}, stars ${stars.join('/')}${cur} (${secs})`);
  if (WRITE) writeBack(level, cubes, stars, total);
}
process.exitCode = failed ? 1 : 0;
