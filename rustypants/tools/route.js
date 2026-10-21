/* rusty.pants route bot: plays a whole level, start to door.
   The builder leaves a trail of waypoints (the end of every flat stretch, in the order they were laid; see Builder.finish).
   To get from one to the next the bot searches: it tries short moves (run, jump, hop, wait, pull, slide, shoot) on the
   sim, rewinding with snapshot()/restore(), best-first by distance to the waypoint, skipping states it has already been
   in (same spot, same switches). Whatever it finds, it then plays for real. Enemies are switched off (god mode): this is
   about the route, and the par time it takes (tools/par.js).
   usage: node tools/route.js [level ids, comma separated] [--verbose]
   Not deployed (deploy.sh excludes rustypants/tools). */
"use strict";
const path = require('path');
require(path.join(__dirname, '../js/core.js'));
require(path.join(__dirname, '../js/bosses.js'));
require(path.join(__dirname, '../js/levels.js'));
const { Sim, LEVELS, DT } = globalThis.RustyPants;

const N = 12;   // sim steps per move (a tenth of a second)
// the moves: what is held for those N steps. jump: held the whole time (j) or a tap only (h: a short hop)
const MOVES = [
  { right: 1 }, { left: 1 }, { right: 1, j: 1 }, { left: 1, j: 1 }, { j: 1 }, { right: 1, h: 1 }, { left: 1, h: 1 },
  {}, { up: 1 }, { down: 1 }, { right: 1, down: 1 }, { shoot: 1 }, { down: 1, j: 1 }, { up: 1, right: 1 }, { up: 1, left: 1 },
];
function blank() { return { left: false, right: false, up: false, down: false, jump: false, fire: false, aim: 0, tap: {} }; }
// the nearest thing to shoot: an unshot target, an unlit lantern out of reach, or a foe
function shootAim(s) {
  const P = s.P; let best = null, bd = 1e9;
  for (const it of s.items) {
    if (!((it.k === 'lever' && it.shot && !it.on) || (it.k === 'beacon' && !it.on))) continue;
    const d = Math.hypot(it.x - P.x, it.y - P.y); if (d < bd && d < 1300) { bd = d; best = it; }
  }
  if (!best) for (const f of s.foes) {
    // nothing to switch: a foe in the way (a mech holding a gate shut, say)
    if (f.dead || f.boss) continue; const fx = f.k === 'mech' ? f.x : f.x, fy = f.k === 'mech' ? f.y - 80 : f.y, d = Math.hypot(fx - P.x, fy - P.y);
    if (d < bd && d < 900 && !s.ray(P.x, P.y - 20, fx, fy)) { bd = d; best = { x: fx, y: fy }; }
  }
  return best ? Math.atan2(best.y - (P.y - 20), best.x - P.x) : null;
}
// play one move; returns whether jump was held at the end (so the next move knows whether its jump is a new press)
function play(s, m, held) {
  let aim = null; if (m.shoot) aim = shootAim(s);
  for (let i = 0; i < N; i++) {
    const c = blank(); c.left = !!m.left; c.right = !!m.right; c.down = !!m.down; c.up = !!m.up;
    c.jump = m.j ? true : m.h ? i < 3 : false;
    if (c.jump && !held) c.tap.jump = true;
    if (m.up && i === 0) c.tap.up = true;
    if (m.shoot && aim !== null) { c.fire = true; c.aim = aim; }
    held = c.jump; s.step(c); s.ev.length = 0;
    if (s.state !== 'play') break;
  }
  return held;
}
// what makes two states "the same place" for the search
function key(s, timed) {
  const P = s.P, sw = Object.keys(s.sw).filter(k => s.sw[k]).sort().join(',');
  const hurt = s.foes.reduce((n, f) => n + (f.dead ? 10 : Math.ceil(f.hp || 0)), 0);
  const lit = s.items.reduce((n, it) => n + (it.k === 'beacon' && it.on ? 1 : 0) + (it.k === 'key' && it.got ? 1 : 0), 0);
  const ph = timed ? '|' + Math.floor((s.t % 6.4) * 2) : '';
  return `${Math.round(P.x / 24)},${Math.round(P.y / 24)},${P.g ? 1 : P.rope ? 2 : 0},${sw},${JSON.stringify(s.seqK)},${lit},${hurt}${ph}`;
}
// best-first search from where the sim is now to a goal; returns the list of moves, or null
function search(s, goal, h, budget, timed) {
  const root = s.snapshot(), seen = new Set([key(s, timed)]);
  // a little binary heap on h
  const heap = [], push = n => { heap.push(n); let i = heap.length - 1; while (i) { const p = (i - 1) >> 1; if (heap[p].f <= heap[i].f) break; [heap[p], heap[i]] = [heap[i], heap[p]]; i = p; } };
  const pop = () => { const top = heap[0], last = heap.pop(); if (heap.length) { heap[0] = last; let i = 0; for (;;) { const l = i * 2 + 1, r = l + 1; let m = i; if (l < heap.length && heap[l].f < heap[m].f) m = l; if (r < heap.length && heap[r].f < heap[m].f) m = r; if (m === i) break; [heap[m], heap[i]] = [heap[i], heap[m]]; i = m; } } return top; };
  push({ snap: root, path: [], held: false, f: h(s) });
  let expanded = 0, found = null, bestN = null;
  while (heap.length && expanded < budget && !found) {
    const n = pop(); expanded++;
    for (let mi = 0; mi < MOVES.length; mi++) {
      const m = MOVES[mi]; if (m.shoot && (s.restore(n.snap), shootAim(s) === null)) continue;
      s.restore(n.snap); const held = play(s, m, n.held);
      if (s.state === 'dead') continue;
      const path = n.path.concat(mi);
      if (goal(s)) { found = path; break; }
      const k = key(s, timed); if (seen.has(k)) continue; seen.add(k);
      const f = h(s) + path.length * 4;
      const node = { snap: s.snapshot(), path, held, f };
      if (!bestN || h(s) < bestN.hv) bestN = { path, hv: h(s) };
      push(node);
    }
  }
  s.restore(root);
  return { path: found, expanded, best: bestN };
}
// play a level; returns { won, time, reached, of }
function playLevel(lv, o) {
  o = o || {};
  const s = new Sim(lv, { cheats: { god: true }, seed: 3, up: o.up || {} }), L = s.L;
  const timed = L.zones.some(z => z.k === 'wind') || L.chains.some(c => c.mover || c.phase) || s.items.some(i => i.k === 'lever' && i.time);
  const wps = L.route.slice(); if (L.door) wps.push({ x: L.door.x, y: L.door.y, door: true });
  let held = false, k = 0; const t0 = Date.now(), limit = (o.limit || 300) * 1000;
  const log = o.verbose ? (...a) => console.log('   ', ...a) : () => {};
  while (k < wps.length && s.state === 'play' && Date.now() - t0 < limit) {
    const w = wps[k];
    // already past it (some are on a lower path that the jumps skip): move on
    if (!w.door && s.P.g && s.P.x > w.x + 40 && Math.abs(s.P.y + 16 - w.y) < 260) { k++; continue; }
    const goal = w.door ? (t => t.state === 'won') : (t => t.P.g && Math.abs(t.P.x - w.x) < 50 && Math.abs(t.P.y + 16 - w.y) < 40);
    const h = t => Math.abs(t.P.x - w.x) + 1.6 * Math.abs(t.P.y + 16 - w.y) - (t.P.g ? 0 : -20);
    let r = null;
    for (const budget of [400, 3000, 12000]) { r = search(s, goal, h, budget, timed); if (r.path) break; }
    if (!r.path) {
      // could not reach this one: skip it if a later waypoint is reachable, otherwise give up
      log('stuck before waypoint', k, 'at', w.x | 0, w.y | 0, 'bot at', s.P.x | 0, s.P.y | 0);
      if (o.skip !== false && k + 1 < wps.length && !w.door) { k++; continue; }
      return { won: false, time: s.stats.time, reached: k, of: wps.length, at: [s.P.x | 0, s.P.y | 0], s };
    }
    for (const mi of r.path) held = play(s, MOVES[mi], held);
    log('waypoint', k, '/', wps.length, 'at', w.x | 0, w.y | 0, 't', s.stats.time.toFixed(1), 'searched', r.expanded);
    k++;
  }
  return { won: s.state === 'won', time: s.stats.time, reached: k, of: wps.length, s };
}
module.exports = { playLevel, search, MOVES, play };

if (require.main === module) {
  const ids = process.argv[2] && !process.argv[2].startsWith('--') ? process.argv[2].split(',') : null, verbose = process.argv.includes('--verbose');
  let won = 0, n = 0;
  for (const lv of LEVELS) {
    if (lv.boss || (ids && !ids.includes(lv.id))) continue;
    const t0 = Date.now(), r = playLevel(lv, { verbose }); n++; if (r.won) won++;
    console.log(`${lv.id.padEnd(4)} ${r.won ? 'WON ' : 'lost'} ${r.time.toFixed(1)} s game time, waypoints ${r.reached}/${r.of}${r.won ? '' : ' stuck at ' + r.at}  (${((Date.now() - t0) / 1000).toFixed(1)} s to plan)`);
  }
  console.log(`${won} / ${n} levels finished`);
}
