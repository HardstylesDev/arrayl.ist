/* rusty.pants check: physics tests on little test tracks, then a sanity pass and a dumb autoplayer over every level.
   usage: node tools/check.js [level numbers, comma separated] [--verbose]
   Not deployed (deploy.sh excludes rustypants/tools). */
"use strict";
const path = require('path');
require(path.join(__dirname, '../js/core.js'));
require(path.join(__dirname, '../js/levels.js'));
require(path.join(__dirname, '../js/bosses.js'));
const { Sim, Builder, LEVELS, DT, WEAPONS, GUNS: GUNS_T } = globalThis.RustyPants;
const { flipTower: flipTowerT, timedClimb: timedClimbT, targetBridge: targetBridgeT, twoLevers: twoLeversT, liftLever: liftLeverT, TIMED } = globalThis.RustyPants.pieces;
const verbose = process.argv.includes('--verbose');
const only = process.argv[2] && /^[\d,]+$/.test(process.argv[2]) ? process.argv[2].split(',').map(Number) : null;
let fails = 0;
const ok = (cond, msg) => { console.log((cond ? '  ok   ' : '  FAIL ') + msg); if (!cond) fails++; };

function track(fn, start) { return { name: 'test', build: () => { const b = new Builder(); b.spawn(start || 60); fn(b); return b.finish(); } }; }
function inp(o) { return Object.assign({ left: false, right: false, up: false, down: false, jump: false, fire: false, aim: 0, tap: {} }, o); }
// run a sim with a controller(sim, t) -> input for some seconds; returns a trace summary
function run(level, secs, ctl, opts) {
  const s = new Sim(level, opts || {}); let minY = Infinity, maxX = -Infinity, maxSp = 0, prevJump = false;
  for (let i = 0; i < secs / DT; i++) {
    const t = i * DT, c = inp(ctl(s, t));
    if (c.jump && !prevJump) c.tap.jump = true; prevJump = c.jump;
    if (c.upTap) c.tap.up = true;
    s.step(c); s.ev.length = 0;
    minY = Math.min(minY, s.P.y); maxX = Math.max(maxX, s.P.x); maxSp = Math.max(maxSp, s.P.speed || 0);
    if (s.state !== 'play') break;
  }
  return { s, minY, maxX, maxSp, P: s.P };
}

console.log('physics');
{ // flat ground: momentum builds up to top speed
  const r = run(track(b => b.flat(9000)), 4, () => ({ right: true }));
  ok(r.P.g && Math.abs(r.P.gs - 760) < 5, `flat run reaches top speed (gs ${r.P.gs.toFixed(0)})`);
  const r2 = run(track(b => b.flat(9000)), 0.25, () => ({ right: true }));
  ok(r2.P.gs > 280 && r2.P.gs < 500, `quick first push (${r2.P.gs.toFixed(0)} after 0.25 s)`);
}
{ // slope down gives speed
  const r = run(track(b => { b.flat(300); b.slope(800, 500); b.flat(3000); }), 3, () => ({ right: true }));
  ok(r.maxSp > 900, `downhill builds speed past the top (${r.maxSp.toFixed(0)})`);
}
{ // the loop: downhill, then round we go
  const L = track(b => { b.flat(300); b.slope(600, 300); b.flat(200); b.loop(150); b.flat(1500); });
  const r = run(L, 5, () => ({ right: true }));
  const geo = L.geo, band = geo.bands[0];
  { const s = new Sim(L, {}); r.minY = Infinity; for (let i = 0; i < 600; i++) { s.step(inp({ right: true })); if (s.P.x > 800) r.minY = Math.min(r.minY, s.P.y); } }
  ok(r.minY < band.cy - 150 + 20 && r.maxX > band.cx + 400, `runs the loop (top reached ${r.minY.toFixed(0)} vs ${band.cy - 150}, out to x ${r.maxX.toFixed(0)})`);
  const r2 = run(track(b => { b.flat(300); b.loop(150); b.flat(1500); }), 5, () => ({ right: true }));
  ok(r2.maxX < 400 + 200 || r2.minY > -300 + 40, `too slow for the loop without a run-up (top ${r2.minY.toFixed(0)}, x ${r2.maxX.toFixed(0)})`);
}
{ // sprint up a wall onto a plateau
  const r = run(track(b => { b.flat(300); b.slope(700, 300); b.flat(300); b.wall(420); b.flat(1500); }), 5, () => ({ right: true }));
  ok(r.P.y < -100 && r.maxX > 1500, `runs up the wall onto the top (y ${r.P.y.toFixed(0)}, x ${r.maxX.toFixed(0)})`);
}
{ // a pipe: blocked standing, fine sliding
  const L = () => track(b => { b.flat(700); b.pipe(400); b.flat(800); });
  const r = run(L(), 3, () => ({ right: true }));
  ok(r.maxX < 700, `standing runner is stopped by the pipe (x ${r.maxX.toFixed(0)})`);
  const r2 = run(L(), 3, (s) => ({ right: true, down: s.P.x > 500 && s.P.x < 1150 }));
  ok(r2.maxX > 1300, `sliding gets through the pipe (x ${r2.maxX.toFixed(0)})`);
}
{ // jumping: height and variable height
  const r = run(track(b => b.flat(3000)), 1.2, (s, t) => ({ jump: t > 0.2 && t < 0.8 }));
  const h = -r.minY - 16;
  ok(h > 140 && h < 200, `full jump height ${h.toFixed(0)}`);
  const r2 = run(track(b => b.flat(3000)), 1.2, (s, t) => ({ jump: t > 0.2 && t < 0.26 }));
  ok(-r2.minY - 16 < h * 0.55, `tap jump is lower (${(-r2.minY - 16).toFixed(0)})`);
}
{ // wall jumps up a chimney: jump at the right wall, then bounce between the two
  const L = track(b => { b.flat(400); b.block(-160, -1100, 60, 970); b.flat(170); b.cliff(-900); b.flat(600); });
  let held = false;
  const r = run(L, 8, (s, t) => {
    const P = s.P; let right = false, left = false, jump = false;
    if (P.g) { right = P.x < 500; jump = P.x > 470 && !held; }
    else { jump = P.wall.t > 0 ? !held : P.vy < 0; if (P.y < -880 || P.wall.side < 0 && P.wall.t > 0) right = true; else if (P.vx >= 0) right = true; else left = true; }
    held = jump; return { right, left, jump };
  });
  ok(r.minY < -900 && r.maxX > 650, `wall jumps climb a chimney (top ${r.minY.toFixed(0)}, x ${r.maxX.toFixed(0)})`);
}
{ // one wall on its own cannot be climbed: hug it and wall-jump over and over
  const L = track(b => { b.flat(400); b.cliff(-2000); b.flat(400); });
  let held = false;
  const r = run(L, 6, (s) => { const P = s.P, jump = (P.g || P.wall.t > 0) ? !held : P.vy < 0; held = jump; return { right: true, jump }; });
  ok(r.minY > -400, `a single wall cannot be wall-jumped up (got to ${(-r.minY - 16).toFixed(0)} px)`);
}
{ // ice: let go at full speed and you slide a long way further than on ground
  const stop = (icy) => { const L = track(b => { b.flat(200); icy ? b.ice(6000) : b.flat(6000); }); let x0 = 0;
    const r = run(L, 5, (s, t) => { if (t >= 2 && !x0) x0 = s.P.x; return { right: t < 2 }; }); return r.P.x - x0; };
  const a = stop(false), b = stop(true);
  ok(b > a * 2.5, `ice: stopping from top speed takes ${b.toFixed(0)} px (ground ${a.toFixed(0)})`);
}
{ // wind: a gust at your back carries a jump further
  const jump = (force) => { const L = track(b => { b.flat(400).wind(0, 1600, 600, force); b.flat(3000); });
    const r = run(L, 3, (s, t) => ({ right: t < 0.6, jump: t > 0.5 && t < 0.9 })); return r.maxX; };
  const calm = jump(0.001), gust = jump(900);
  ok(gust > calm + 120, `wind: a tailwind carries you further (${gust.toFixed(0)} vs ${calm.toFixed(0)})`);
}
{ // a lone wall: you can kick off it again and again while sliding down, but never get higher than you were
  const L = track(b => { b.flat(400); b.cliff(-1400); b.flat(400); });
  const s = new Sim(L, {}); s.P.x = 370; s.P.y = -900; let held = false, kicks = 0, top = s.P.y;
  for (let i = 0; i < 600; i++) {
    const P = s.P, jump = P.wall.t > 0 && P.vy > 0 && !held, c = inp({ right: true, jump });
    if (jump) c.tap.jump = true; held = jump; s.step(c);
    for (const e of s.ev) if (e.k === 'walljump') kicks++;
    s.ev.length = 0; top = Math.min(top, s.P.y); if (s.P.g) break;
  }
  ok(kicks >= 3 && top >= -904, `slide down a wall kicking off it ${kicks} times, never rising above the start (${(-900 - top).toFixed(0)} px over)`);
  // and a shutter cannot be got over with a jump and wall-jumps, however you steer
  const L2 = track(b => { b.flat(400); b.shutter(0, 'x'); b.flat(600); });
  let best = 0;
  for (const back of [0, 0.05, 0.12, 0.2, 0.3]) {
    const s2 = new Sim(L2, { up: { spring: 2 } }); let held2 = false, since = 9;
    for (let i = 0; i < 480; i++) {
      const P = s2.P; since += DT;
      const jump = (P.g && P.x > 330) || (P.wall.t > 0 && !held2) || (!P.g && P.vy < 0), c = inp({ right: since > back, left: since <= back, jump });
      if (jump && !held2) c.tap.jump = true; held2 = jump; s2.step(c);
      for (const e of s2.ev) if (e.k === 'walljump') since = 0;
      s2.ev.length = 0; best = Math.max(best, s2.P.x);
    }
  }
  ok(best < 400, `a lever shutter cannot be cleared with jumps and wall-jumps (got to x ${best.toFixed(0)}, shutter at 400)`);
}
{ // cheats: Iron Pants, Moon Boots, Gunsmith, Turbo Pants
  const L = track(b => { b.flat(200); b.beetle(150, 20); b.flat(3000); });
  const god = run(L, 2, () => ({ right: true }), { cheats: { god: true } });
  ok(god.P.hp === 3, `Iron Pants: running into a beetle does nothing (hp ${god.P.hp})`);
  const L2 = track(b => b.flat(3000)), jump = o => { const r = run(L2, 2, (s, t) => ({ jump: t > 0.2 && t < 1.5 }), o); return -r.minY - 16; };
  const h0 = jump({}), h1 = jump({ cheats: { moon: true } });
  ok(h1 > h0 * 1.8, `Moon Boots: jumps ${h1.toFixed(0)} px high (normally ${h0.toFixed(0)})`);
  const s = new Sim(L2, { cheats: { guns: true } });
  ok(GUNS_T.every(w => s.P.has[w]), `Gunsmith: every weapon`);
  const sp = o => run(L2, 4, () => ({ right: true }), o).maxSp;
  ok(sp({ cheats: { turbo: true } }) > sp({}) * 1.4, `Turbo Pants: a higher top speed`);
}
{ // weapons: you start with a knife; melee swings, scattergun pellets, a laser beam through a line of drones, sword deflects
  const s0 = new Sim(track(b => b.flat(2000)), {});
  ok(s0.P.gun === 'knife' && s0.P.has.knife && !s0.P.has.pistol, `you start with the knife`);
  for (const w of ['knife', 'machete']) {
    const L = track(b => { b.flat(200); b.beetle(120, 10); b.flat(1000); });
    const s = new Sim(L, { guns: { [w]: true } }); s.P.gun = w; const f = s.foes[0];
    for (let i = 0; i < 240 && !f.dead; i++) { const near = f.x - s.P.x < 70; const dx = f.x - s.P.x; s.step(inp({ right: dx > 50 && s.P.gs < 160, left: s.P.gs > 220 || (dx < 36 && s.P.gs > -60), fire: near, aim: 0 })); s.ev.length = 0; }
    ok(f.dead && s.P.hp === 3, `${w}: walk up and chop a beetle (dead ${f.dead}, hp ${s.P.hp})`);
  }
  { const s = new Sim(track(b => b.flat(3000)), { guns: { shotgun: true } }); s.P.gun = 'shotgun'; s.step(inp({ fire: true, aim: 0 }));
    ok(s.bullets.length === 6, `scattergun: six pellets a shot (${s.bullets.length})`); }
  { const L = track(b => { b.flat(200); b.drone(300, -40); b.drone(500, -40); b.drone(700, -40); b.flat(2000); });
    const s = new Sim(L, { guns: { laser: true } }); s.P.gun = 'laser'; for (const f of s.foes) { f.hp = 2; f.st = 'idle'; f.cd = 99; }
    for (let i = 0; i < 4; i++) s.step(inp({})); const P = s.P, d = s.foes[1]; s.step(inp({ fire: true, aim: Math.atan2(d.y - (P.y - 20), d.x - P.x) }));
    ok(s.foes.filter(f => f.dead).length === 3, `laser rifle: one beam through a line of three drones (${s.foes.filter(f => f.dead).length} down)`); }
  { const s = new Sim(track(b => b.flat(2000)), { guns: { sword: true } }); s.P.gun = 'sword'; for (let i = 0; i < 4; i++) s.step(inp({}));
    s.bolts.push({ x: s.P.x + 70, y: s.P.y - 20, vx: -900, vy: 0, life: 1, px: 0, py: 0 }); s.step(inp({ fire: true, aim: 0 }));
    for (let i = 0; i < 30; i++) s.step(inp({}));
    ok(s.P.hp === 3, `sword: swatting a laser bolt away (hp ${s.P.hp})`); }
}
{ // the newer enemies
  const wait = (s, n, c) => { for (let i = 0; i < n; i++) { s.step(inp(c || {})); s.ev.length = 0; } };
  { const s = new Sim(track(b => { b.flat(200); b.hopper(300); b.flat(1500); }), {}), f = s.foes[0]; let air = false, x0 = f.x;
    for (let i = 0; i < 360; i++) { s.step(inp({})); s.ev.length = 0; if (f.st === 'air') air = true; }
    ok(air && x0 - f.x > 40, `hopper: leaps toward you (moved ${(x0 - f.x).toFixed(0)} px)`); }
  { const s = new Sim(track(b => { b.flat(200); b.turret(500); b.flat(1500); }), {});
    wait(s, 600); ok(s.P.hp < 3, `turret: shoots you when you stand in sight (hp ${s.P.hp})`); }
  { const s = new Sim(track(b => { b.flat(200); b.roller(400, 10); b.flat(1500); }), {}), f = s.foes[0];
    wait(s, 30); s.P.x = f.x; s.P.y = f.y - 90; s.P.g = null; s.P.vy = 200; wait(s, 60);
    ok(s.P.hp < 3 && !f.dead, `roller: landing on it hurts you, not it (hp ${s.P.hp})`); }
  { const s = new Sim(track(b => { b.flat(200); b.swooper(500, -260); b.flat(1500); }), {}), f = s.foes[0]; let dove = false;
    for (let i = 0; i < 300; i++) { s.step(inp({ right: s.P.x < 600 })); s.ev.length = 0; if (f.st === 'dive') dove = true; }
    ok(dove, `swooper: dives at you as you pass under`);
    const s2 = new Sim(track(b => { b.flat(200); b.swooper(400, -200); b.flat(1500); }), {}), f2 = s2.foes[0];
    wait(s2, 10); s2.P.x = f2.x; s2.P.y = f2.y - 60; s2.P.g = null; s2.P.vy = 300; wait(s2, 30);
    ok(f2.dead && s2.P.hp === 3, `swooper: can be stomped`); }
  for (const k of ['hopper', 'turret', 'roller', 'swooper']) {
    const s = new Sim(track(b => { b.flat(200); b[k](500, k === 'swooper' ? -60 : undefined); b.flat(1500); }), { guns: { pistol: true } }), f = s.foes[0];
    s.P.gun = 'pistol'; s.P.hp = 99; for (let i = 0; i < 600 && !f.dead; i++) { s.step(inp({ fire: true, aim: Math.atan2(f.y - (s.P.y - 20), f.x - s.P.x) })); s.ev.length = 0; }
    ok(f.dead, `${k}: goes down to the pistol`);
  }
}
{ // pickups: a gear at head height is yours just by standing under it; one a little way off gets drawn in
  const s = new Sim(track(b => { b.flat(300).gear(-240, -78); b.flat(1000).gear(-800, -150); }), {});
  for (let i = 0; i < 120; i++) { s.step(inp({})); s.ev.length = 0; }
  const [head, far] = s.items.filter(i => i.k === 'gear');
  ok(head.got, `a gear at head height is collected without jumping`);
  for (let i = 0; i < 240; i++) { s.step(inp({ right: s.P.x < 420 })); s.ev.length = 0; }
  ok(far.got, `a gear just out of reach is pulled in to you`);
}
{ // ropes, the grapple, ledges, the dash
  const far = (s, x) => s.P.g && s.P.x > x;
  { // a rope over a pit: run, jump into it, swing, let go at the top of the forward swing, land across
    const L = track(b => { b.flat(400); b.rope(260, -420, 300); b.gap(760); b.flat(800); }), s = new Sim(L, {}); let held = false, grabbed = false, made = false;
    for (let i = 0; i < 1500 && !made; i++) { const P = s.P, o = P.rope && P.rope.o, c = inp({ right: true });
      if (P.g && P.x > 330 && !held) c.jump = true; else if (!P.g && !P.rope && P.vy < 0) c.jump = true;
      if (o) { grabbed = true; c.jump = !held && o.a > 0.35 && o.w > 0; }
      if (c.jump && !held) c.tap.jump = true; held = c.jump; s.step(c); s.ev.length = 0; made = far(s, 400 + 760 + 20); if (s.P.y > 600) break; }
    ok(grabbed && made, `rope: jump into it, swing across a 760 px pit and let go (grabbed ${grabbed})`); }
  { // the grapple: a hook over a wide pit, only with the upgrade
    const L = track(b => { b.flat(400); b.hook(330, -360); b.gap(820); b.flat(800); });
    const go = up => { const s = new Sim(L, { up }); let held = false, fired = false, made = false;
      for (let i = 0; i < 1500 && !made; i++) { const P = s.P, o = P.rope && P.rope.o, c = inp({ right: true, aim: -1.2 });
        if (P.g && P.x > 360 && !held) c.jump = true; else if (!P.g && !P.rope && P.vy < 0) c.jump = true;
        if (!P.g && !P.rope && !fired && P.x > 380 && P.vy > -300) { c.tap.grapple = true; c.grapple = true; fired = true; }
        if (o) { c.grapple = !(o.w < 0.2 && o.a > 0.7); }
        if (c.jump && !held) c.tap.jump = true; held = c.jump; s.step(c); s.ev.length = 0; made = far(s, 400 + 820 + 20); if (s.P.y > 600) break; }
      return made; };
    ok(!go({}) && go({ grapple: 1 }), `grapple: swing across an 820 px pit from a hook point (and not without the hook)`); }
  { // ledge grab: a 250 px step you cannot jump, but you can catch its edge and pull up
    const L = track(b => { b.flat(400); b.cliff(-250); b.flat(600); });
    const go = () => { const s = new Sim(L, {}); let held = false, made = false, caught = false;
      for (let i = 0; i < 600 && !made; i++) { const P = s.P, c = inp({ right: true }); c.jump = P.g ? !held && P.x > 330 : P.vy < 0; if (c.jump && !held) c.tap.jump = true; held = c.jump; s.step(c);
        for (const e of s.ev) if (e.k === 'ledge') caught = true; s.ev.length = 0; made = s.P.g && s.P.y < -250; }
      return [made, caught]; };
    const [made, caught] = go(); ok(made && caught, `ledge grab: catch the edge of a 250 px step and pull up`); }
  { // the dash: a gap too wide to jump, crossed with an air dash (only with the upgrade)
    const L = track(b => { b.flat(500); b.gap(640); b.flat(800); });
    const go = up => { const s = new Sim(L, { up }); let held = false, dashed = false, made = false;
      for (let i = 0; i < 900 && !made; i++) { const P = s.P, c = inp({ right: true }); c.jump = P.g ? !held && P.x > 470 : P.vy < 0;
        if (!P.g && !dashed && P.vy > -100 && P.x > 520) { c.tap.dash = true; dashed = true; }
        if (c.jump && !held) c.tap.jump = true; held = c.jump; s.step(c); s.ev.length = 0; made = far(s, 500 + 640 + 10); if (s.P.y > 500) break; }
      return made; };
    ok(!go({}) && go({ dash: 1 }), `dash: an air dash carries you over a 640 px gap (and you cannot without it)`); }
  const { ropeGap, ropeClimb, hookDip, dashDip } = globalThis.RustyPants.pieces;
  for (const n of [1, 2, 3, 4]) { // the level pieces: a run of ropes, let go at the top of each swing, catch the next
    const L = track(b => { b.flat(200); ropeGap(b, n); b.flat(600); }), s = new Sim(L, {}); let held = false, grabs = 0, was = null, made = false;
    const x1 = 200 + 400 + 260 + (n - 1) * 500 + 500 + 20;
    for (let i = 0; i < 3000 && !made; i++) { const P = s.P, o = P.rope && P.rope.o, c = inp({ right: true });
      if (P.g && P.x > 530 && !held) c.jump = true; else if (!P.g && !P.rope && P.vy < 0) c.jump = true;
      if (o) { if (o !== was) grabs++; c.jump = !held && o.a > 0.35 && o.w > 0; } was = o;
      if (c.jump && !held) c.tap.jump = true; held = c.jump; s.step(c); s.ev.length = 0; made = far(s, x1); if (s.P.y > 600) break; }
    ok(made && grabs === n, `ropeGap(${n}): swing rope to rope across (${grabs} grabs)`); }
  for (const h of [440, 600]) {
    const s = new Sim(track(b => { b.flat(200); ropeClimb(b, h); b.flat(600); }), {}); let held = false, made = false;
    for (let i = 0; i < 4000 && !made; i++) { const P = s.P, R = P.rope, c = inp({ right: true });
      if (P.g && P.x > 520 && !held) c.jump = true; else if (!P.g && !P.rope && P.vy < 0) c.jump = true;
      if (R) { c.up = R.d > 36.5; c.right = R.d <= 36.5; c.jump = !held && R.d <= 36.5 && R.o.w < 0.3 && R.o.a > 0.35; }
      if (c.jump && !held) c.tap.jump = true; held = c.jump; s.step(c); s.ev.length = 0; made = s.P.g && s.P.y < -h + 5; }
    ok(made, `ropeClimb(${h}): climb the rope and jump off onto the top`); }
  { // the upgrade dips: crossable without the upgrade, but its gears are the upgrade's reward
    const hook = up => { const s = new Sim(track(b => { b.flat(200); hookDip(b); b.flat(600); }), { up }); let held = false, fired = false;
      for (let i = 0; i < 2400 && s.P.x < 1900; i++) { const P = s.P, o = P.rope && P.rope.o, c = inp({ right: true, aim: -1.2 });
        if (P.g && P.x > 520 && !held && P.y > -10) c.jump = true; else if (!P.g && !P.rope && P.vy < 0) c.jump = true;
        if (!P.g && !P.rope && !fired && P.x > 540 && P.vy > -300) { c.tap.grapple = true; c.grapple = true; fired = true; }
        if (o) c.grapple = !(o.w < 0.2 && o.a > 0.7);
        if (c.jump && !held) c.tap.jump = true; held = c.jump; s.step(c); s.ev.length = 0; }
      return [s.P.x >= 1900, s.stats.gears]; };
    const dash = up => { const s = new Sim(track(b => { b.flat(200); dashDip(b); b.flat(600); }), { up }); let held = false, dashed = false;
      for (let i = 0; i < 2400 && s.P.x < 1700; i++) { const P = s.P, c = inp({ right: true }); c.jump = P.g ? !held && P.x > 390 && P.y > -10 : P.vy < 0;
        if (!P.g && !dashed && P.vy > -100 && P.x > 430) { c.tap.dash = true; dashed = true; }
        if (c.jump && !held) c.tap.jump = true; held = c.jump; s.step(c); s.ev.length = 0; }
      return [s.P.x >= 1700, s.stats.gears]; };
    const [h0, h1, d0, d1] = [hook({}), hook({ grapple: 1 }), dash({}), dash({ dash: 1 })];
    ok(h0[0] && h1[0] && h1[1] >= 5 && h0[1] < 3, `hookDip: crossable on foot (${h0[1]} gears), the grapple swings through the rest (${h1[1]})`);
    ok(d0[0] && d1[0] && d1[1] >= 6 && d0[1] < 3, `dashDip: crossable on foot (${d0[1]} gears), the dash goes through them all (${d1[1]})`); }
}
{ // pants perks and assist mode
  const flat = track(b => b.flat(4000));
  ok(new Sim(flat, { assist: true }).P.maxHp === 5, `assist mode: two extra hits`);
  const slide = pants => { const s = new Sim(flat, { pants }); for (let i = 0; i < 240; i++) s.step(inp({ right: true })); const x0 = s.P.x; for (let i = 0; i < 480; i++) s.step(inp({ down: true })); return s.P.x - x0; };
  ok(slide('neon') > slide('copper') * 1.5, `Neon Pants: slides go much further (${slide('neon').toFixed(0)} vs ${slide('copper').toFixed(0)})`);
  const pull = pants => { const s = new Sim(track(b => { b.flat(300).gear(-100, -200); b.flat(2000); }), { pants }); for (let i = 0; i < 240; i++) s.step(inp({})); return s.items.find(i => i.k === 'gear').got; };
  ok(pull('gold') && !pull('copper'), `Golden Hydraulics: gears are pulled in from further away`);
  const spot = pants => { const s = new Sim(track(b => { b.flat(200); b.drone(380, -40); b.flat(2000); }), { pants }); const f = s.foes[0]; f.cd = 0; let seen = false; for (let i = 0; i < 240; i++) { s.step(inp({})); if (f.st !== 'idle') seen = true; } return seen; };
  ok(spot('copper') && !spot('camo'), `Camouflage Scrap: a drone does not spot you at a distance it otherwise would`);
  const land = pants => { const s = new Sim(flat, { pants }); s.P.y = -900; s.P.g = null; for (let i = 0; i < 240; i++) { s.step(inp({})); if (s.P.g) break; } return s.P.recover; };
  ok(land('copper') <= 0 && land('gold') > 0, `Copper Classics: a hard landing does not slow you down`);
}
{ // sneaking: crouch-walk under a sleeping bat and it never notices; run under it and it dives
  const pass = sneak => { const s = new Sim(track(b => { b.flat(200); b.swooper(500, -250); b.flat(2000); }), {}); const f = s.foes[0]; let dove = false;
    for (let i = 0; i < 1100 && s.P.x < 1100; i++) { s.step(inp({ right: true, down: sneak })); if (f.st !== 'hang') dove = true; } return [dove, s.P.x | 0]; };
  const [a, b] = [pass(true), pass(false)];
  ok(!a[0] && a[1] >= 1100 && b[0], `sneaking: creep under a bat unseen (${a}), run under it and it dives (${b})`);
}
{ // lava only burns inside its pool: walk along a storey below a lava pit (square maps stack storeys) and nothing happens
  const L = track(b => { b.flat(1600); const top = new Builder(); top.flat(300); top.molten(400, 0); top.flat(300); top.end(); for (const h of top.haz) b.haz.push(Object.assign({}, h, { x0: h.x0 + 500, x1: h.x1 + 500, y: h.y - 700, base: h.y - 700 + 150 })); });
  const s = new Sim(L, {}); let hurt = 0; for (let i = 0; i < 360; i++) { s.step(inp({ right: true })); for (const e of s.ev) if (e.k === 'hurt') hurt++; s.ev.length = 0; }
  ok(hurt === 0 && s.P.x > 1000, `lava overhead (on a storey above) does not burn you (${hurt} hits)`);
}
{ // stomping a beetle
  const L = track(b => { b.flat(200); b.beetle(150, 20); b.flat(1000); });
  const r = run(L, 2, (s, t) => ({ right: t < 0.4, jump: t > 0.05 && t < 0.4 }));
  ok(r.s.stats.kills === 1 && r.P.hp === 3, `jumped on a beetle (kills ${r.s.stats.kills}, hp ${r.P.hp})`);
  const r2 = run(L, 2, (s) => ({ right: true, down: s.P.x > 200 }));
  ok(r2.s.stats.kills === 1 && r2.P.hp === 3, `slid through a beetle (kills ${r2.s.stats.kills}, hp ${r2.P.hp})`);
  const r3 = run(L, 2, () => ({ right: true }));
  ok(r3.P.hp < 3, `running into a beetle hurts (hp ${r3.P.hp})`);
}
{ // the desert eagle kicks you around in the air
  const L = track(b => b.flat(3000), 1500);
  const r = run(L, 1, (s, t) => ({ jump: t < 0.3, fire: t > 0.25 && t < 0.27, aim: 0 }), { guns: { deagle: true } });
  r.s.P.gun = 'deagle';
  const s = new Sim(L, { guns: { deagle: true } }); s.P.gun = 'deagle';
  for (let i = 0; i < 40; i++) { const c = inp({ jump: true }); if (i === 0) c.tap.jump = true; s.step(c); }
  const vx0 = s.P.vx; s.step(inp({ jump: true, fire: true, aim: 0 }));
  ok(s.P.vx < vx0 - 500, `deagle recoil in mid-air (vx ${vx0.toFixed(0)} -> ${s.P.vx.toFixed(0)})`);
}

{ // the six-shooter: six quick shots, then it stops to reload, then fires again; a part-empty one tops up once you let go
  const s = new Sim(track(b => b.flat(3000)), { guns: { revolver: true } }); s.P.gun = 'revolver'; let shots = 0, at = [];
  for (let i = 0; i < 4 / DT; i++) { s.step(inp({ fire: true, aim: 0 })); for (const e of s.ev) if (e.k === 'shot') { shots++; at.push(i); } s.ev.length = 0; }
  ok(at.length > 6 && at[5] * DT < 0.6 && at[6] - at[5] > 0.9 / DT, `six-shooter: 6 shots in ${(at[5] * DT).toFixed(2)}s, then a ${((at[6] - at[5]) * DT).toFixed(2)}s reload`);
  const q = new Sim(track(b => b.flat(3000)), { guns: { revolver: true } }); q.P.gun = 'revolver';
  for (let i = 0; i < 10; i++) q.step(inp({ fire: true, aim: 0 }));
  const left = q.P.mag.revolver; for (let i = 0; i < 3 / DT; i++) q.step(inp({}));
  ok(left < 6 && q.P.mag.revolver === 6, `six-shooter tops up when you stop firing (${left} -> ${q.P.mag.revolver})`);
  ok(WEAPONS.revolver.dmg > WEAPONS.pistol.dmg, 'six-shooter hits harder than the pistol');
}
{ // every gun but the minigun has a mag: hold fire and it runs dry, stops for its reload, then fires again
  for (const w of GUNS_T.filter(k => !WEAPONS[k].melee)) {
    const W = WEAPONS[w], s = new Sim(track(b => b.flat(4000)), { guns: { [w]: true } }); s.P.gun = w; const at = [];
    for (let i = 0; i < 12 / DT; i++) { s.step(inp({ fire: true, aim: -0.6 })); for (const e of s.ev) if (e.k === 'shot') at.push(i * DT); s.ev.length = 0; }
    const gap = Math.max(...at.slice(1).map((t, i) => t - at[i]));
    if (W.mag) ok(at.length > W.mag && gap >= W.reload * 0.85, `${W.name}: ${W.mag} rounds, then a ${gap.toFixed(2)}s reload`);
    else ok(gap < W.rate * 2 + 0.25, `${W.name}: never stops to reload (longest gap ${gap.toFixed(2)}s)`);
  }
  // a top-up starts once you let go, and pulling the trigger again (rounds left) calls it off at once
  const s = new Sim(track(b => b.flat(4000)), { guns: { pistol: true } }); s.P.gun = 'pistol';
  for (let i = 0; i < 0.5 / DT; i++) s.step(inp({ fire: true, aim: -0.6 }));
  for (let i = 0; i < 1 / DT; i++) s.step(inp({}));
  const topping = s.P.reloadT.pistol > 0; s.ev.length = 0; s.step(inp({ fire: true, aim: -0.6 }));
  ok(topping && s.ev.some(e => e.k === 'shot'), 'pulling the trigger calls off a top-up reload');
}
{ // the lever repeater: slow, but one round does what five pistol rounds do, and it kicks in mid-air
  const s = new Sim(track(b => b.flat(3000), 1500), { guns: { repeater: true } }); s.P.gun = 'repeater';
  for (let i = 0; i < 40; i++) { const c = inp({ jump: true }); if (i === 0) c.tap.jump = true; s.step(c); }
  const vx0 = s.P.vx; s.step(inp({ jump: true, fire: true, aim: 0 }));
  ok(s.P.vx < vx0 - 400, `repeater recoil in mid-air (vx ${vx0.toFixed(0)} -> ${s.P.vx.toFixed(0)})`);
  const W = WEAPONS.repeater; ok(W.dmg >= 4 && W.rate > 0.6 && W.speed * W.life > 2800, `repeater: ${W.dmg} dmg, ${W.rate}s a shot, ${(W.speed * W.life).toFixed(0)} px range`);
}

{ // scrap troopers: one spots you and opens fire; a riot shield soaks pistol rounds from the front, not from behind, and
  // the laser and a stomp get past it; from the Scrapyard on, some beetles are troopers
  const T = RustyPants.TROOP;
  { const s = new Sim(track(b => { b.flat(200); b.trooper(600, 'gun'); b.flat(1500); }), {}); let shot = false;
    for (let i = 0; i < 4 / DT && !shot; i++) { s.step(inp({})); shot = s.bolts.some(q => q.troop); s.ev.length = 0; }
    ok(shot, 'trooper: a gunner spots you and opens fire'); }
  const shieldRun = (gun, behind) => { const s = new Sim(track(b => { b.flat(200); b.trooper(behind ? -100 : 500, 'shield', 10); b.flat(1500); }, behind ? 1000 : 60), { guns: { [gun]: true } });
    const f = s.foes[0]; f.face = behind ? -1 : -1; s.P.gun = gun; s.P.inv = 99;
    for (let i = 0; i < 1.5 / DT && !f.dead; i++) { f.aw = 0.5; f.lx = behind ? f.x - 500 : s.P.x; s.step(inp({ fire: true, aim: behind ? Math.PI : 0 })); s.ev.length = 0; }
    return f; };
  { const f = shieldRun('pistol', false); ok(f.shield < T.shield.shield && (f.shield > 0 ? f.hp === T.shield.hp : true), `riot shield soaks pistol rounds from the front (shield ${f.shield.toFixed(1)}, hp ${f.hp})`); }
  { const f = shieldRun('pistol', true); ok(f.shield === T.shield.shield && (f.dead || f.hp < T.shield.hp), `riot shield does nothing from behind (shield ${f.shield}, hp ${f.dead ? 'dead' : f.hp})`); }
  { const f = shieldRun('laser', false); ok(f.shield === T.shield.shield && (f.dead || f.hp < T.shield.hp), `the laser cuts past a riot shield (hp ${f.dead ? 'dead' : f.hp})`); }
  { const f = shieldRun('repeater', false); ok(f.shield <= 0, `the repeater breaks a riot shield in ${Math.ceil(T.shield.shield / WEAPONS.repeater.dmg)} rounds (shield ${f.shield})`); }
  { const s = new Sim(track(b => { b.flat(300); b.trooper(260, 'gun', 10); b.flat(1500); }), {}), f = s.foes[0]; s.P.x = f.x; s.P.y = f.y - 160; s.P.g = null; s.P.vy = 300; s.P.inv = 0;
    for (let i = 0; i < 0.5 / DT && !f.dead; i++) { f.aw = 0; s.step(inp({ jump: true })); s.ev.length = 0; }
    ok(f.hp < T.gun.hp, `trooper: stomping hurts it (hp ${f.dead ? 'dead' : f.hp})`); }
  const count = zi => LEVELS.filter(l => l.zone === zi).reduce((n, l) => n + l.build().foes.filter(q => q.k === 'trooper').length, 0);
  ok(count(0) === 0 && count(1) > 0, `troopers: none in Green Valley, ${count(1)} in the Scrapyard`);
}

{ // co-op: Cinder (player two) jumps a second time in mid-air, punches with fire, dive-kicks, and is never hurt
  const I0 = () => ({ left: false, right: false, up: false, down: false, jump: false, fire: false, aim: 0, tap: {} });
  const peak = dj => { const s = new Sim(track(b => b.flat(3000)), { coop: true }); let top = 0;
    for (let i = 0; i < 2 / DT; i++) { const q = I0(); q.jump = true; if (i === 0 || (dj && i === Math.round(0.3 / DT))) q.tap.jump = true; s.step(inp({}), q); top = Math.max(top, s.P2.y0 === undefined ? -s.P2.y : 0); }
    return top; };
  const one = peak(false), two = peak(true);
  ok(two > one + 60, `Cinder: the flame jump takes him higher (${(two - one).toFixed(0)} px more)`);
  { const s = new Sim(track(b => { b.flat(200); b.beetle(160, 10); b.flat(2000); }), { coop: true }), f = s.foes[0];
    s.P.x = 0; for (let i = 0; i < 3 / DT && !f.dead; i++) { s.P2.x = f.x - 40; s.P2.face = 1; const q = I0(); q.fire = true; s.step(inp({}), q); }
    ok(f.dead, 'Cinder: fire fists scrap a beetle'); }
  { const s = new Sim(track(b => { b.flat(400); b.beetle(0, 10).beetle(60, 10); b.flat(2000); }), { coop: true });
    const [a1, a2] = s.foes; s.P.x = 0; s.P2.x = (a1.x + a2.x) / 2; s.P2.y = a1.y - 260; s.P2.g = null; s.P2.air = 0.5; let stomp = false;
    for (let i = 0; i < 1.5 / DT; i++) { const q = I0(); q.down = true; q.fire = true; s.step(inp({}), q); if (s.ev.some(e => e.k === 'flamestomp')) stomp = true; s.ev.length = 0; }
    ok(stomp && a1.dead && a2.dead, `Cinder: a dive kick blows up both beetles where he lands (${stomp}, ${a1.dead}, ${a2.dead})`); }
  { const s = new Sim(track(b => { b.flat(200); b.roller(400, 10); b.flat(2000); }), { coop: true }); s.P.x = 100;
    for (let i = 0; i < 2 / DT; i++) { s.P2.x = s.foes[0].x; s.P2.y = s.foes[0].y; s.step(inp({}), I0()); }
    ok(s.P2.hp === 9 && s.P.hp === s.P.maxHp, `Cinder: a spiked roller cannot hurt him (Cinder ${s.P2.hp}, Rusty ${s.P.hp}/${s.P.maxHp})`); }
}

{ // the weather: a storm's lightning warns first, then hurts you if you stay on the spot; a roof overhead keeps it off;
  // night shortens what foes can see; the town never gets struck
  const storm = { time: 'day', kind: 'storm', rain: 1, storm: 1 };
  { const s = new Sim(track(b => b.flat(3000), 1500), { wx: storm }); s.strikeCD = 0; let warned = false, struck = false;
    for (let i = 0; i < 3 / DT && !struck; i++) { s.step(inp({})); if (s.strike) { s.strike.x = s.P.x; warned = true; } if (s.ev.some(e => e.k === 'strike')) struck = true; s.ev.length = 0; }
    ok(warned && struck && s.P.hp < s.P.maxHp, `storm: lightning warns, then strikes you where you stand (hp ${s.P.hp}/${s.P.maxHp})`); }
  { const s = new Sim(track(b => { b.flat(3000); b.block(-2200, -260, 1600, 60); }, 1500), { wx: storm }); let warns = 0;
    for (let k = 0; k < 40; k++) { s.strikeCD = 0; s.step(inp({})); if (s.strike) { if (s.strike.y > s.P.y - 100) warns++; s.strike = null; } s.ev.length = 0; }
    ok(warns === 0, `storm: under a roof the lightning hits the roof, not you (${warns} at your level)`); }
  { const day = new Sim(track(b => b.flat(2000)), {}), night = new Sim(track(b => b.flat(2000)), { wx: { time: 'night', kind: 'clear', rain: 0, storm: 0 } });
    ok(night.seen < day.seen, `night: foes see ${Math.round((1 - night.seen / day.seen) * 100)}% less far`); }
  { const s = new Sim(track(b => b.flat(3000), 1500), { wx: Object.assign({ hub: true }, storm) }); let any = false;
    for (let k = 0; k < 60; k++) { s.strikeCD = 0; s.step(inp({})); if (s.strike) any = true; }
    ok(!any, 'storm: never any lightning in the town'); }
}

{ // a step inside a stacked storey has a face: Treetop Tumble's chimney has its outer wall all the way up (it used to be
  // missing between the two slabs, leaving one wall, which on purpose cannot be climbed); and tall chimneys get girders
  const lv = LEVELS.find(l => l.id === 'gv3'), s = new Sim(lv, {}); let holes = 0;
  for (let y = -1720; y >= -2320; y -= 40) if (!s.ray(330, y, 400, y)) holes++;
  ok(holes === 0, `Treetop Tumble: the chimney's outer wall is solid all the way up (${holes} gaps)`);
  const girders = s.L.chains.filter(c => c.kind === 'oneway' && c.pts[0][0] >= 130 && c.pts[0][0] <= 160 && c.pts[0][1] < -1800 && c.pts[0][1] > -2300).length;
  ok(girders >= 1, `   and a girder halfway up to land on (${girders})`);
  // a lava shaft's plate hangs above the floor, so you can walk in under it (The Forge's could not be got into at all)
  const f = new Sim(LEVELS.find(l => l.id === 'mo3'), {}), h = f.L.haz.find(q => q.rise), fy = h.y0 - 60, px = h.x1 + 20;
  ok(!f.ray(px + 60, fy - 40, px - 60, fy - 40), `The Forge: you can walk in under the lava shaft's plate`);
}

{ // Kung Fu (Rusty's, after Witchwood): jabs scrap a beetle, and DOWN + attack in the air is a diving kick that lands
  const s = new Sim(track(b => { b.flat(200); b.beetle(80, 10); b.flat(2000); }), { guns: { kungfu: true } }), f = s.foes[0]; s.P.gun = 'kungfu';
  for (let i = 0; i < 3 / DT && !f.dead; i++) { s.P.x = Math.min(s.P.x, f.x - 40); s.step(inp({ fire: true, aim: 0 })); s.ev.length = 0; }
  ok(f.dead && !WEAPONS.kungfu.mag, 'Kung Fu: jabs scrap a beetle (and never need a reload)');
  const d = new Sim(track(b => { b.flat(400); b.beetle(0, 10); b.flat(2000); }), { guns: { kungfu: true } }), g = d.foes[0]; d.P.gun = 'kungfu';
  d.P.x = g.x; d.P.y = g.y - 300; d.P.g = null; d.P.air = 0.5; let stomp = false;
  for (let i = 0; i < 1.5 / DT; i++) { d.step(inp({ down: true, fire: true })); if (d.ev.some(e => e.k === 'flamestomp' && !e.fire)) stomp = true; d.ev.length = 0; }
  ok(stomp && g.dead, `Kung Fu: Rusty's diving kick lands and scraps what is under him (${stomp}, ${g.dead})`);
  ok(GUNS_T.includes('kungfu') && WEAPONS.kungfu.story, '   and it is not for sale (the story gives it)');
}

{ // Rocket Boots (after the story): a second jump in mid-air, back again once you land; without them, only one
  const peak = boots => { const s = new Sim(track(b => b.flat(3000)), { up: boots ? { djump: 1 } : {} }); let top = 0;
    for (let i = 0; i < 2.4 / DT; i++) { const c = inp({ jump: true }); if (i === 0 || i === Math.round(0.32 / DT)) c.tap.jump = true; s.step(c); top = Math.max(top, -s.P.y); }
    return top; };
  const one = peak(false), two = peak(true);
  ok(two > one + 80, `Rocket Boots: the second jump goes ${(two - one).toFixed(0)} px higher`);
  ok(RustyPants.UPGRADES.djump && RustyPants.UPGRADES.djump.afterStory, '   and the shop keeps them back until the story is done');
}

// dying in a boss arena puts you back inside it, against a boss at full health (not outside a locked shutter)
// the heavy guns: the rifle and minigun shred a beetle, one rocket clears a group of three, and a rocket at your feet
// throws you high without hurting you
for (const g of ['rifle', 'minigun']) {
  const s = new Sim(track(b => { b.flat(700).beetle(-200, 10); b.flat(800); }), {}); s.P.has[g] = true; s.P.gun = g; let i = 0;
  for (; i < 480 && !s.foes[0].dead; i++) { s.step(inp({ down: true, fire: true, aim: 0 })); s.ev.length = 0; }
  ok(s.foes[0].dead, `${g} kills a beetle (${(i * DT).toFixed(2)} s)`);
}
{ const s = new Sim(track(b => { b.flat(700).beetle(-160, 10).beetle(-120, 10).beetle(-80, 10); b.flat(800); }), {}); s.P.has.rpg = true; s.P.gun = 'rpg';
  for (let i = 0; i < 200; i++) { s.step(inp({ fire: i < 2, aim: 0 })); s.ev.length = 0; }
  ok(s.foes.every(f => f.dead), `one rocket clears a group of three beetles (${s.foes.filter(f => f.dead).length}/3)`); }
{ const s = new Sim(track(b => { b.flat(1500); }), {}); s.P.has.rpg = true; s.P.gun = 'rpg'; const hp = s.P.hp; let top = 0;
  for (let i = 0; i < 240; i++) { s.step(inp({ fire: i < 2, aim: Math.PI / 2 })); top = Math.min(top, s.P.y); s.ev.length = 0; }
  ok(-top > 300 && s.P.hp === hp, `rocket jump: up ${-top | 0} px, unhurt`); }

// the bosses with weak points: a shot at the armour pings off, and a fighter who only hits the weak point while
// it is open (and cannot be hurt, so this tests the boss and not the dodging) wins in a reasonable time
for (const id of ['dmb', 'wfb', 'crb', 'mob', 'stb', 'bgb', 'abb', 'hmb', 'cgb', 'dgb']) {
  const lv = LEVELS.find(l => l.id === id), s = new Sim(lv, {}), B = s.boss; s.P.has.uzi = true; s.P.gun = 'uzi';
  s.P.x = B.ax0 + 300; s.P.y = B.ay - 40; s.P.g = null;
  let pings = 0, early = 0, i = 0; const parts = {};
  for (; i < 180 / DT && !B.dead; i++) {
    s.P.inv = 1; s.P.hp = 3;
    const ps = s.bossParts(B), c = inp({});
    let weak = ps.find(p => p.weak && (B.ai !== 'knight' || p.part !== 'core' || B.st === 'daze'));
    if (B.ai === 'idol' && B.st === 'answer') weak = ps.find(p => p.rune === B.seq[B.got]);   // (the runes, in the order shown)
    if (B.ai === 'ghost') weak = B.open ? ps.find(p => p.part === 'heart') : ps.filter(p => p.lamp !== undefined && B.lamps[p.lamp].on <= 0).sort((a, b) => Math.abs(a.x - B.x) - Math.abs(b.x - B.x))[0];   // (light the lamp nearest him, then his heart)
    const tg = weak || ps[ps.length - 1];
    if (i * DT < 1) c.right = true;
    else if (tg) {
      const want = B.ai === 'knight' ? (B.st === 'daze' ? s.P.x : B.x + (s.P.x < B.x ? -480 : 480)) : B.ai === 'golem' ? Math.min(tg.x - 200, B.gx - 420) : tg.x + (s.P.x < tg.x ? -260 : 260), dx = want - s.P.x;
      c.right = dx > 30; c.left = dx < -30; c.aim = Math.atan2(tg.y - (s.P.y - 30), tg.x - s.P.x); c.fire = true;
      if (B.ai === 'knight' && (B.st === 'sweep' || B.st === 'windup' || B.st === 'bash') && s.P.g) { c.jump = true; c.tap.jump = true; }
    }
    s.step(c);
    for (const e of s.ev) { if (e.k === 'ping') pings++; if (e.k === 'bosshit') { parts[e.part] = 1; if (i * DT < 1.5) early++; } }
    s.ev.length = 0;
  }
  ok(B.dead && pings > 20 && !early, `${lv.name}: beaten through its weak points in ${(i * DT).toFixed(0)} s (${Object.keys(parts).join(', ')}; ${pings} shots pinged off the armour)`);
}

// the locker: only the weapons you carry come along (and no free knife when you carry a loadout); tune-ups hit harder
{ const s = new Sim(track(b => { b.flat(800); }), { guns: { uzi: true, rpg: true }, loadout: true, gunLv: { uzi: 2 } });
  ok(!s.P.has.knife && s.P.has.uzi && s.P.has.rpg && !s.P.has.pistol && s.gunStat('uzi').dmg > WEAPONS.uzi.dmg && s.gunStat('uzi').rate < WEAPONS.uzi.rate, `loadout: carries just uzi + rpg; a tuned uzi hits harder and fires faster`); }
// Rust Mode: one hit less, tougher scrap, and the bosses have half as much health again
{ const a = new Sim(LEVELS.find(l => l.id === 'crb'), {}), b = new Sim(LEVELS.find(l => l.id === 'crb'), { hard: true });
  ok(b.P.maxHp === a.P.maxHp - 1 && b.boss.max === Math.round(a.boss.max * 1.5), `Rust Mode: ${b.P.maxHp} hits (not ${a.P.maxHp}), boss ${b.boss.max} hp (not ${a.boss.max})`); }
// the rides: carried along at speed, jump the gaps (the cart and the coaster), all the way to the far end unhurt
for (const id of ['dm2', 'cg3']) {
  const s = new Sim(LEVELS.find(l => l.id === id), {}), z = s.L.zones.find(q => q.k === 'ride'); let held = false;
  s.P.x = z.x0 - 100; s.P.y = s.ray(z.x0 - 100, z.y0, z.x0 - 100, z.y1 + 400).y - 20; s.P.g = null;
  for (let i = 0; i < 30 / DT && s.state === 'play' && s.P.x < z.x1 + 200; i++) {
    const P = s.P, ahead = s.ray(P.x + 160, P.y - 40, P.x + 160, P.y + 300), c = inp({ right: true });
    c.jump = !!(P.g && P.ride && (!ahead || ahead.y > P.y + 200)) || (!P.g && P.vy < 0 && held); if (c.jump && !held) c.tap.jump = true; held = c.jump; s.step(c); s.ev.length = 0;
  }
  ok(s.P.x > z.x1 && s.P.hp === s.P.maxHp, `${z.kind} ride in ${id}: rode it to the end unhurt (x ${s.P.x | 0} of ${z.x1 | 0})`);
}
// air in the deep chapters: stay under too long and it hurts; on dry land it never runs out
{ const L = { name: 't', theme: 'abyss', build: () => { const b = new Builder(); b.spawn(60); b.flat(200); b.pool(600, 400); b.flat(400); return b.finish(); } };
  const s = new Sim(L, {}); if (s.waters.length) { const z = s.waters[0]; s.P.x = (z.x0 + z.x1) / 2; s.P.y = Math.max(z.y0, z.y1) - 60; s.P.g = null; const hp = s.P.hp;
    for (let i = 0; i < 12 / DT; i++) { s.P.x = (z.x0 + z.x1) / 2; s.P.y = Math.max(z.y0, z.y1) - 60; s.P.vy = 0; s.step(inp({})); s.ev.length = 0; }
    ok(s.P.hp < hp && s.P.air === 0, `air: held under 12 s, ran out and got hurt (hp ${s.P.hp}/${hp})`); } else ok(false, 'air: no water in the test pool'); }

// the set pieces: each one plays as it should (see the comments in tools/check.js history; mirrored storeys run leftward)
{ const lvx = id => LEVELS.find(l => l.id === id), place = (s, x, y) => { s.P.x = x; s.P.y = y; s.P.g = null; s.P.vx = s.P.vy = 0; };
  const go = (s, n, f) => { let held = false; for (let i = 0; i < n && s.state === 'play'; i++) { const c = f(s, i) || inp({}); if (c.jump && !held) c.tap.jump = true; held = !!c.jump; s.step(c); s.ev.length = 0; } };
  { const s = new Sim(lvx('dm3'), {}), z = s.L.zones.find(q => q.k === 'boulder'), D = z.dir || 1; place(s, z.ax + D * 100, z.yt - 30); let rolled = false;
    go(s, 12 / DT, s => { if (z.on) rolled = true; const a = s.ray(s.P.x + D * 90, s.P.y - 40, s.P.x + D * 90, s.P.y + 300); return inp({ right: D > 0, left: D < 0, jump: !!(s.P.g && (!a || a.y > s.P.y + 150)) || (!s.P.g && s.P.vy < 0) }); });
    ok(rolled && z.done && s.P.hp === s.P.maxHp, `boulder run: it rolled after us and smashed at the end; we kept ahead (hp ${s.P.hp})`); }
  { const s = new Sim(lvx('sk2'), {}), z = s.L.zones.find(q => q.k === 'zip'); place(s, z.ax, z.ay + 130); let caught = false;
    go(s, 6 / DT, (s, i) => { if (s.P.zip) caught = true; return inp({ jump: i > 30 && i < 60 }); }); ok(caught && Math.abs(s.P.x - z.ex) < 400 && s.state === 'play', `zip line: caught the wire and rode it down`); }
  { const s = new Sim(lvx('hb2'), {}), C = s.L.zones.filter(q => q.k === 'cannon'); place(s, C[0].x, C[0].y + 20); let reached = 0;
    go(s, 20 / DT, s => { const c = s.P.cannon; if (!c) return inp({}); const k = C.indexOf(c); reached = Math.max(reached, k + 1); const nx = C[k + 1]; if (!nx) return inp({});
      let x = c.x, y = c.y, vx = Math.cos(c.a) * c.pow, vy = Math.sin(c.a) * c.pow, hit = false; for (let j = 0; j < 200 && !hit; j++) { vy += 2300 * DT; x += vx * DT; y += vy * DT; hit = Math.hypot(x - nx.x, y - nx.y) < 40; }
      return inp({ jump: hit && s.t - c.t0 > 0.25 }); });
    ok(reached === C.length, `barrel cannons: fired from one to the next, all ${reached} of ${C.length}`); }
  { const s = new Sim(lvx('mo3'), {}), h = s.L.haz.find(q => q.rise); place(s, (h.x0 + h.x1) / 2, h.y0 - 90); go(s, 3 / DT, () => inp({})); ok(h.on && h.y0 - h.y > 200, `rising lava: rises once you are in the shaft (${(h.y0 - h.y) | 0} px in 3 s)`); }
  { const s = new Sim(lvx('cr3'), {}), z = s.L.zones.find(q => q.k === 'ambush'), n0 = s.foes.length; go(s, 8 / DT, s => { place(s, z.x0 + 150, z.y1 - 100); s.P.inv = 1; return inp({}); }); ok(s.foes.length - n0 >= 3, `lift ambush: ${s.foes.length - n0} foes dropped in`); }
  { const s = new Sim(lvx('cg4'), {}), z = s.L.zones.find(q => q.k === 'ride' && q.kind === 'bumper'), D = z.dir || 1; place(s, D > 0 ? z.x0 + 20 : z.x1 - 20, z.y1 - 90); go(s, 6 / DT, () => inp({ right: D > 0, left: D < 0 }));
    ok(s.foes.filter(q => q.k === 'bumper').every(q => q.dead), `bumper cars: rammed them all out of the arena`); }
  { const s = new Sim(lvx('dg1'), {}), z = s.L.zones.find(q => q.k === 'ride' && q.kind === 'board'), D = z.dir || 1, sx = D > 0 ? z.x0 - 80 : z.x1 + 80; place(s, sx, s.ray(sx, z.ty, sx, z.y1 + 400).y - 20);
    go(s, 12 / DT, s => { const a = s.ray(s.P.x + D * 140, s.P.y - 40, s.P.x + D * 140, s.P.y + 300); return inp({ right: D > 0, left: D < 0, jump: !!(s.P.g && (!a || a.y > s.P.y + 150)) || (!s.P.g && s.P.vy < 0) }); });
    ok((D > 0 ? s.P.x > z.x1 : s.P.x < z.x0) && s.state === 'play', `sandboard: down the dunes and over the gaps to the end`); }
}

for (const lv of LEVELS.filter(l => l.boss)) {
  const s = new Sim(lv, {}), B = s.boss;
  console.log(`  ${lv.name}:`);
  s.P.x = B.ax0 + 200; s.P.y = B.ay - 40; s.P.g = null;
  for (let i = 0; i < 120; i++) { s.step(inp({})); s.ev.length = 0; }
  B.hp = 2; s.P.hp = 0.5; s.P.inv = 0; s.hurt(1, s.P.x - 50, 'test');
  const died = s.state === 'dead'; s.respawn();
  for (let i = 0; i < 30; i++) { s.step(inp({})); s.ev.length = 0; }
  ok(died && s.P.x > B.ax0 && s.P.x < B.ax0 + 90, `respawn inside the boss arena (x ${(s.P.x - B.ax0).toFixed(0)} past the shutter)`);
  ok(B.hp === B.max && !B.awake, `   and the boss is back to full health, waiting (hp ${B.hp}/${B.max})`);
  for (let i = 0; i < 240; i++) { s.step(inp({ right: true })); s.ev.length = 0; }
  ok(B.awake, `   walk in and the fight starts again`);
}

console.log('\npuzzles');
// a bot that follows a plan: stand on each [x, y] in turn (y is the surface), pulling a lever there if asked ({ pull: true }),
// or climbing a wall-jump shaft ({ shaft: x of the far wall }). Returns how far it got and when.
function follow(level, plan, secs, opts) {
  const s = new Sim(level, opts || {}); let k = 0, held = false, hold = 0, t = 0, pulled = false; const at = [];
  for (let i = 0; i < secs / DT && k < plan.length; i++) {
    const P = s.P, w = plan[k], c = inp({}); t = i * DT;
    const dx = w.x - P.x, onIt = P.g && Math.abs(P.y + 16 - w.y) < 8 && (w.shaft ? P.x > w.shaft : Math.abs(dx) < (w.pull ? 24 : w.r || 40));
    if (onIt) {
      if (w.pull && !pulled) { c.tap.up = true; pulled = true; }
      else { at.push(t); k++; pulled = false; hold = 0; }
      if (process.env.TRACE) console.log('    reached', k, t.toFixed(2));
    } else if (w.shaft) {
      // wall-jump up between the walls, then out over the right-hand lip
      if (P.g) { c.right = true; c.jump = P.x > w.shaft - 60 && !held; }
      // in the air: head for the other wall (the last one jumped off was P.lastWall), which carries you out over the lip
      else { c.jump = P.wall.t > 0 && P.wall.side !== P.lastWall ? !held : P.vy < 0; if (P.lastWall !== -1) c.right = true; else c.left = true; }
    } else if (P.g) {
      c.right = dx > 6; c.left = dx < -6;
      if (w.y < P.y + 16 - 20 && Math.abs(dx) < (w.reach || 150) && !held) { c.jump = true; hold = 0.6; }
    } else {
      hold -= DT; c.jump = hold > 0 && P.vy < 0;
      c.right = dx > 10; c.left = dx < -10;
    }
    if (c.jump && !held) c.tap.jump = true; held = c.jump;
    if (process.env.TRACE && i % 12 === 0) console.log('     ', t.toFixed(2), 'k', k, P.x | 0, P.y | 0, P.g ? 'G' : 'A', P.vx | 0, P.vy | 0, JSON.stringify(c));
    s.step(c);
    if (process.env.TRACE) for (const e of s.ev) if (e.k === 'lever' || e.k === 'land') console.log('      ev', e.k, e.on, t.toFixed(2), s.P.x | 0, s.P.y | 0);
    s.ev.length = 0;
    if (s.state === 'dead') break;
  }
  return { s, k, at, done: k >= plan.length, t };
}
{ // a lever opens its shutter; without it you are stuck
  const L = track(b => { b.flat(200); b.lever(100, 'a'); b.flat(300); b.shutter(0, 'a'); b.flat(600); });
  const sx = 200 + 300;
  const r = run(L, 3, () => ({ right: true }));
  ok(r.maxX < sx, `a shut shutter stops you (x ${r.maxX.toFixed(0)} vs shutter ${sx})`);
  const r2 = follow(L, [{ x: 300, y: 0, pull: true }, { x: sx + 300, y: 0 }], 6);
  ok(r2.done, `pull the lever and the shutter opens (got to step ${r2.k})`);
}
{ // the flip tower: impossible without flipping, climbable with
  for (const n of [3, 4]) {
    const L = track(b => { b.flat(300); flipTowerT(b, 'f', n); b.flat(600); });
    const x0 = 300 + 120, S = 250, plan = [{ x: x0 + 280, y: 0, pull: true }];
    for (let k = 0; k < n; k++) {
      const right = (n - k - 1) % 2 === 0, lx = right ? 390 : 20;
      plan.push({ x: x0 + 280, y: -(k * S + 125), r: 50 });
      plan.push({ x: x0 + lx + 75, y: -(k + 1) * S, r: 50, pull: k < n - 1 });
    }
    plan.push({ x: x0 + 560 + 150, y: -(n * S + 110), reach: 200 });
    const r = follow(L, plan, 30);
    ok(r.done, `climbs a ${n}-floor flip tower (step ${r.k}/${plan.length}, ${r.t.toFixed(1)} s)`);
    const noflip = plan.map(p => Object.assign({}, p, { pull: false }));
    const r2 = follow(L, noflip, 12);
    ok(!r2.done && r2.k <= 1, `   and not without the lever (stuck at step ${r2.k})`);
  }
}
{ // a timed lever at the foot of a shaft: is the clock long enough?
  for (const h of [360, 420, 480, 520, 560, 640]) {
    const L = track(b => { b.flat(200); timedClimbT(b, 't', h, 99); b.flat(600); });
    const lx = 200 + 160 + 70, wall = 200 + 160 + 140 + 230;
    const r = follow(L, [{ x: lx, y: 0, pull: true }, { x: wall + 100, y: -h, shaft: wall, r: 200 }, { x: wall + 300, y: -h }], 20);
    const secs = r.s.items.find(i => i.k === 'lever').left;
    ok(r.done, `climbs a ${h} shaft through the timed shutter in ${(99 - secs).toFixed(1)} s (level uses ${TIMED(h)} s)`);
    ok(99 - secs < TIMED(h) - 1.5, `   with time to spare`);
  }
}
{ // shoot the target and the bridge comes down
  const L = track(b => { b.flat(300); targetBridgeT(b, 'b', 720); b.flat(600); });
  const end = 300 + 200 + 720 + 100;
  const r = run(L, 5, (s) => ({ right: true, jump: s.P.x > 300 + 160 && s.P.x < 300 + 220 }));
  ok(!(r.maxX > end && r.P.hp === 3), `the slag is too wide to jump (x ${r.maxX.toFixed(0)}, hp ${r.P.hp})`);
  const s = new Sim(L, { guns: { pistol: true } }); const tg = s.items.find(i => i.k === 'lever');
  for (let i = 0; i < 240; i++) { s.step(inp({ fire: i < 120, aim: Math.atan2(tg.y - (s.P.y - 20), tg.x - s.P.x) })); s.ev.length = 0; }
  ok(tg.on, `shooting the target flips it`);
  for (let i = 0; i < 600; i++) { s.step(inp({ right: true })); s.ev.length = 0; }
  ok(s.P.x > end && s.P.hp === 3, `then you run across the bridge (x ${s.P.x.toFixed(0)}, hp ${s.P.hp})`);
}
{ // two levers, one shutter
  const L = track(b => { b.flat(200); twoLeversT(b, 'a', 'c'); b.flat(600); });
  const o = 200 + 100, shut = o + 620 + 200;
  const r = follow(L, [{ x: o + 140, y: -125 }, { x: o + 365, y: -250, pull: true }, { x: shut + 300, y: 0 }], 12);
  ok(r.k === 2 && !r.done, `one lever is not enough (pulled it, stuck at step ${r.k})`);
  const r2 = follow(L, [{ x: o + 140, y: -125 }, { x: o + 365, y: -250, pull: true }, { x: o + 620 - 140, y: -430, pull: true, reach: 9999 }, { x: shut + 300, y: 0 }], 20);
  ok(r2.done, `both levers open it (step ${r2.k}, ${r2.t.toFixed(1)} s)`);
}
{ // a gust gap: jump with the gust and you make it, jump in still air and you fall
  const { gustGap: gustGapT, headwind: headwindT } = globalThis.RustyPants.pieces;
  for (const len of [640, 680, 700]) {
    const L = track(b => { b.flat(200); gustGapT(b, len); b.flat(600); }), edge = 200 + 400, far = edge + len;
    const go = (withGust) => {
      const s = new Sim(L, {}), z = s.L.zones.find(q => q.k === 'wind'); let started = false, held = false;
      for (let i = 0; i < 1200 && s.state === 'play'; i++) {
        // wait for the start of a gust (or the end of one), then run and jump at the edge
        if (!started) started = withGust ? s.windOn(z) && (s.t % z.period) < 0.1 : !s.windOn(z) && (s.t % z.period) < z.on + 0.1 && s.t > 1;
        const jump = started && s.P.x > edge - 40 && s.P.x < edge + 200, c = inp({ right: started, jump: jump && (s.P.g ? !held : true) });
        if (c.jump && !held) c.tap.jump = true; held = c.jump; s.step(c); s.ev.length = 0;
        if (s.P.g && s.P.x > far + 20) return true;
        if (s.P.y > 300) return false;
      }
      return false;
    };
    ok(go(true) && !go(false), `gust gap ${len}: made it with the gust, not in still air`);
  }
  // a headwind climb: hop between the gusts and you get to the top
  const L = track(b => { b.flat(400); headwindT(b, [[160, -90, 240], [170, -100, 220], [160, -100, 260]]); b.flat(600); });
  const s = new Sim(L, {}), z = s.L.zones.find(q => q.k === 'wind'); let held = false, top = 0;
  for (let i = 0; i < 2400; i++) {
    // lean into the wind; jump off each roof's edge only once the gust has dropped
    const P = s.P, calm = !s.windOn(z), g = P.g && { seg: P.g.seg, s: P.g.s }, r = g && s.follow(g, 50, 0.62, null), atEdge = r === 'end' || r === 'edge';
    const jump = calm && P.g && atEdge && !held, c = inp({ right: !(atEdge && !calm), jump: jump || (!P.g && P.vy < 0) });
    if (!P.g && P.vy > 0 && s.below(P.x, P.y, 200) && P.vx > 120) { c.right = false; c.left = true; }   // coming down over a roof: brake
    if (c.jump && !held) c.tap.jump = true; held = c.jump; s.step(c); s.ev.length = 0; top = Math.min(top, s.P.y);
  }
  ok(top < -260, `headwind climb: hopping between gusts gets to the top (${(-top - 16).toFixed(0)} px up)`);
}
{ // the hub: a playground level. Every door is there, the town's own doors on the street left of where you start, the
  // chapters to the right and up, an express lift down on every storey above the street, and no checkpoints
  const { HUB } = globalThis.RustyPants, s = new Sim(HUB, {}), doors = s.items.filter(i => i.k === 'door');
  for (let i = 0; i < 60; i++) { s.step(inp({})); s.ev.length = 0; }
  const ids = new Set(doors.map(d => d.id)), want = ['shop', 'locker', 'museum', 'rush', 'daily', 'editor', 'theater'].concat(Array.from({ length: 17 }, (_, i) => 'ch' + (i + 1)));
  const street = d => Math.abs(d.y - s.L.start.y) < 60, town = doors.filter(d => !/^ch|down/.test(d.id));
  ok(want.every(id => ids.has(id)), `hub: all ${want.length} doors are there`);
  ok(town.every(d => street(d) && d.x < s.L.start.x), `   the town's doors are on the street, left of the start`);
  ok(s.P.g && doors.filter(d => d.id === 'down').length >= 5 && !s.items.some(i => i.k === 'cp'), `   start on the ground, express lifts down from the storeys, no checkpoints`);
  if (process.env.HUBBOT) {
    // (slow) the route bot walks it from the start to the roof, passing every door
    const { search, MOVES, play } = require('./route.js'), b = new Sim(HUB, { cheats: { god: true }, seed: 3 }), at = new Set(); let held = false, skips = 0;
    for (const w of b.L.route) {
      const goal = t => t.P.g && Math.abs(t.P.x - w.x) < 50 && Math.abs(t.P.y + 16 - w.y) < 40, h = t => Math.abs(t.P.x - w.x) + 1.6 * Math.abs(t.P.y + 16 - w.y);
      let r = null; for (const budget of [400, 3000, 12000]) { r = search(b, goal, h, budget, true); if (r.path) break; }
      if (!r.path) { skips++; continue; }
      for (const mi of r.path) { held = play(b, MOVES[mi], held); for (const d of doors) if (b.P.g && Math.abs(b.P.x - d.x) < 60 && Math.abs(b.P.y + 16 - d.y) < 40) at.add(d.id); }
    }
    ok(want.every(id => at.has(id)), `   the route bot passes every door (${at.size} of ${ids.size}, ${skips} waypoints skipped, ${b.stats.time.toFixed(0)} s)`);
  }
}
{ // the new bosses go through their moves and open up for hits
  for (const id of ['mhb', 'fpb', 'hbb', 'skb']) {
    const lv = LEVELS.find(l => l.id === id), s = new Sim(lv, {}), B = s.boss; let opened = false;
    s.P.x = B.ax0 + 200; s.P.y = B.ay - 40; s.P.g = null; s.P.hp = 999; s.P.maxHp = 999;
    for (let i = 0; i < 120 * 30; i++) { s.step(inp({})); s.ev.length = 0; if (B.open) opened = true; if (s.state !== 'play') { s.respawn(); s.P.hp = 999; } }
    ok(B.awake && opened && Number.isFinite(B.x + B.y), `${B.name} runs through its attacks and opens up (state ${B.st})`);
  }
}
{ // the newer puzzle pieces
  const PZ = globalThis.RustyPants.pieces;
  { // an elevator carries you up a cliff you could never jump, and you step off at the top
    const h = 420, L = track(b => { b.flat(200); PZ.elevator(b, h); b.flat(600); }), s = new Sim(L, {}), sg = s.segs[s.movers[0].seg0], top = 200 + 120 + 260;
    s.P.g = { seg: sg.i, s: 85 }; let made = false;
    for (let i = 0; i < 1500 && !made; i++) { s.step(inp({ right: sg.ay < -h + 10 || s.P.x > top })); s.ev.length = 0; made = s.P.g && s.P.x > top + 40 && s.P.y < -h; }
    ok(made, `elevator: ride up ${h} px and step off onto the cliff top`);
  }
  { // a ferry carries you over a pit too wide to jump
    const len = 760, L = track(b => { b.flat(200); PZ.ferry(b, len); b.flat(600); }), s = new Sim(L, {}), sg = s.segs[s.movers[0].seg0], far = 200 + 160 + len;
    s.P.g = { seg: sg.i, s: 85 }; let made = false;
    for (let i = 0; i < 1500 && !made; i++) { s.step(inp({ right: sg.bx > far - 30 || s.P.x > far })); s.ev.length = 0; made = s.P.g && s.P.x > far + 40 && Math.abs(s.P.y + 16) < 4; }
    ok(made, `ferry: ride ${len} px over the pit to the far side`);
  }
  { // a crumbling girder gives way under you
    const L = track(b => { b.flat(200); PZ.crumbleRun(b, 3); b.flat(600); }), s = new Sim(L, {}), c = s.crumbles[0], sg = s.segs[c.seg0];
    s.P.g = { seg: sg.i, s: 75 }; let fell = false;
    for (let i = 0; i < 240; i++) { s.step(inp({})); s.ev.length = 0; if (!s.P.g && s.P.y > sg.ay) fell = true; }
    ok(fell && !s.active(sg), `crumbling girder: drops you after a moment`);
  }
  { // a key opens its door
    const L = track(b => { b.flat(200); PZ.keyHunt(b, 'gold'); b.flat(600); }), s = new Sim(L, {}), key = s.items.find(i => i.k === 'key'), door = s.gates.find(c => c.lock);
    const shut = !door.open; s.P.x = key.x; s.P.y = key.y + 10; s.P.g = null; for (let i = 0; i < 20; i++) { s.step(inp({})); s.ev.length = 0; }
    ok(shut && key.got && door.open, `key: the locked door opens once you have its key`);
    const o = 200 + 100, r = follow(L, [{ x: o + 140, y: -125 }, { x: o + 340, y: -250 }, { x: o + 140, y: -375 }, { x: o + 345, y: -500 }, { x: o + 560 + 300, y: 0, reach: 0, r: 80 }], 20);
    ok(r.done && r.s.items.find(i => i.k === 'key').got, `   climb up past the crumbling girder, grab the key, and walk out through the door (step ${r.k})`);
  }
  { // a combination lock: the wrong order resets it, the right order opens it
    const order = [PZ.SYMS[2], PZ.SYMS[0], PZ.SYMS[1]], L = track(b => { b.flat(200); PZ.comboRoom(b, 'cb', order); b.flat(600); });
    const s = new Sim(L, {}), lever = sym => s.items.find(i => i.seq && i.seq.sym === sym), door = s.gates.find(c => c.order);
    s.seqPull(lever(order[0])); s.seqPull(lever(order[2])); for (let i = 0; i < 5; i++) s.step(inp({}));
    const reset = !door.open && !lever(order[0]).on;
    for (const sym of order) s.seqPull(lever(sym)); for (let i = 0; i < 5; i++) s.step(inp({}));
    ok(reset && door.open, `combination: the wrong order resets the levers, the right one opens the door`);
    // and every lever in the room can actually be reached and pulled by a player
    const o = 200 + 100, plan = [{ x: o + 80, y: 0, pull: true }, { x: o + 300, y: -125 }, { x: o + 505, y: -250, pull: true }, { x: o + 600, y: -430, pull: true, reach: 9999 }, { x: o + 720 + 200 + 300, y: 0, r: 80 }];
    const want = order.map(sym => [o + 80, o + 505, o + 600][PZ.SYMS.indexOf(sym)]);
    const r = follow(L, plan, 20);
    ok(r.k >= 4, `   all three levers can be reached (step ${r.k}); the door wants ${order.join(' ')} at x ${want.join(', ')}`);
  }
}
{ // water: float, swim, leap out; wade slowly through puddles; a flood pit; beacons
  const PZ = globalThis.RustyPants.pieces;
  { const L = track(b => { b.flat(300); b.pool(500, 260); b.flat(800); }), s = new Sim(L, {}), surf = s.waters[0].y0;
    s.P.x = 550; s.P.y = surf + 150; s.P.g = null; s.P.vy = 300;
    for (let i = 0; i < 360; i++) { s.step(inp({})); s.ev.length = 0; }
    ok(Math.abs(s.P.y - surf) < 60 && !s.P.g, `pool: you float back up to the surface (${(s.P.y - surf).toFixed(0)} px below it)`);
    let held = false, out = false;
    for (let i = 0; i < 600 && !out; i++) { const near = s.P.x > 700, c = inp({ right: true, jump: !held && !s.P.g }); if (c.jump) c.tap.jump = true; held = c.jump; s.step(c); s.ev.length = 0; out = s.P.g && s.P.x > 300 + 500 && s.P.y < 0; }
    ok(out, `pool: swim to the edge and leap out onto the side`); }
  { const sp = puddle => run(track(b => { b.flat(300); puddle ? b.puddle(1500) : b.flat(1500); b.flat(500); }), 2.5, () => ({ right: true })).P.x;
    const dry = sp(false), wet = sp(true);
    ok(wet < dry * 0.85, `puddle: wading is slower (got ${wet.toFixed(0)} px in 2.5 s, ${dry.toFixed(0)} on dry ground)`); }
  { const L = track(b => { b.flat(200); PZ.floodPit(b, 'fp', 380, 360); b.flat(600); }), x0 = 200 + 140, out = 200 + 140 + 380 + 120;
    const tryOut = pull => { const s = new Sim(L, {}); s.P.x = x0 + 190; s.P.y = 360 - 40; s.P.g = null; let held = false, pulled = false, ok2 = false;
      for (let i = 0; i < 2400 && !ok2; i++) { const P = s.P, c = inp({}); if (pull && !pulled && P.g) { c.tap.up = true; pulled = true; }
        else if (s.inWater() || !P.g) { c.right = true; c.jump = !held; } else c.right = true; if (c.jump && !held) c.tap.jump = true; held = c.jump; s.step(c); s.ev.length = 0; ok2 = s.P.g && s.P.x > out && s.P.y < 10; }
      return ok2; };
    ok(!tryOut(false) && tryOut(true), `flood pit: no way out dry; pull the lever, float up and climb out`); }
  { // a flood shaft: too tall and too wide to climb dry; pull the lever and swim up and out over the top
    const h = 560, L = track(b => { b.flat(200); PZ.floodShaft(b, 'fs', h); b.flat(600); }), x0 = 200 + 140, top = x0 + 400;
    const go = pull => { const s = new Sim(L, {}); s.P.x = x0 + 200; s.P.y = -20; s.P.g = null; let held = false, pulled = false, out = false;
      for (let i = 0; i < 3600 && !out; i++) { const P = s.P, c = inp({}); if (pull && !pulled && P.g) { c.tap.up = true; pulled = true; }
        else { const w = s.inWater(); c.right = P.x < top - 30 || P.y < -h; c.jump = (w && w.sub > 0.3 && !held) || (P.g && !held && !w); }
        if (c.jump && !held) c.tap.jump = true; held = c.jump; s.step(c); s.ev.length = 0; out = s.P.g && s.P.x > top + 20 && s.P.y < -h + 10; }
      return out; };
    ok(!go(false) && go(true), `flood shaft: no way up dry; pull the lever, the gate shuts, the shaft floods, swim up and out`); }
  { const L = track(b => { b.flat(200); PZ.beaconRoom(b, 'bc'); b.flat(600); }), s = new Sim(L, {}), bs = s.items.filter(i => i.k === 'beacon'), door = s.gates.find(c => c.sw && c.sw[0] === 'bc');
    s.P.x = bs[0].x; s.P.y = bs[0].y - 10; s.P.g = null; for (let i = 0; i < 20; i++) { s.step(inp({})); s.ev.length = 0; }
    const one = bs[0].on && !door.open;
    for (const it of bs.slice(1)) s.lightBeacon(it); for (let i = 0; i < 5; i++) s.step(inp({}));
    const sh = new Sim(L, { guns: { pistol: true } }), hi = sh.items.filter(i => i.k === 'beacon')[2]; sh.P.gun = 'pistol';
    for (let i = 0; i < 400 && !hi.on; i++) { sh.step(inp({ right: sh.P.x < hi.x - 300, fire: sh.P.x >= hi.x - 300, aim: Math.atan2(hi.y - (sh.P.y - 20), hi.x - sh.P.x) })); sh.ev.length = 0; }
    ok(one && door.open && hi.on, `beacons: touch lights one, all lit opens the door, and the high one can be shot`); }
}
{ // a dead lift, its lever, and the ride up
  const L = track(b => { b.flat(200); liftLeverT(b, 'l', 600); b.flat(600); });
  const o = 200 + 100, top = o + 460 + 160;
  const r = follow(L, [{ x: o + 535, y: 0 }, { x: top + 200, y: -600 }], 6);
  ok(!r.done, `the lift is dead until its lever is pulled`);
  const r2 = follow(L, [{ x: o + 120, y: -125 }, { x: o + 320, y: -250, pull: true }, { x: top + 200, y: -600, reach: 9999 }], 20);
  ok(r2.done, `pull it and ride up (step ${r2.k}, ${r2.t.toFixed(1)} s)`);
}

console.log('\nlevels');
// the autoplayer: hold right, jump at edges, slag and walls, slide into pipes, wall-jump when stuck, shoot whatever is near
function autoplay(lv, secs) {
  const s = new Sim(lv, { up: { oil: 3, spring: 2, wd40: 2 }, guns: { deagle: true, uzi: true } });
  let climb = 0, held = false, stuck = 0, lastX = s.P.x, lastY = s.P.y, deaths = 0, best = s.P.x, hold = 0;
  const door = s.L.door, pipes = new Set(); s.L.chains.forEach((c, i) => { if (c.style === 'pipe') pipes.add(i); });
  const log = [];
  for (let i = 0; i < secs / DT; i++) {
    const P = s.P, c = inp({ right: true });
    if (s.state === 'dead') { deaths++; log.push(`died at x ${P.x | 0}`); s.respawn(); continue; }
    if (s.state === 'won') break;
    // shoot the nearest foe in sight
    let tgt = null, td = 650;
    for (const f of s.foes) { if (f.dead) continue; const fx = f.k === 'mech' ? f.x - f.face * 40 : f.x, fy = f.k === 'mech' ? f.y - 80 : f.y, d = Math.hypot(fx - P.x, fy - P.y); if (d < td && !s.ray(P.x, P.y - 20, fx, fy)) { td = d; tgt = [fx, fy]; } }
    if (tgt) { c.fire = true; c.aim = Math.atan2(tgt[1] - (P.y - 20), tgt[0] - P.x); }
    if (P.g) {
      // a pipe (or a mech) ahead at head height: slide
      const hx = P.x + P.nx * 30, hy = P.y + P.ny * 30, hit = s.ray(hx, hy, hx + 110, hy);
      if (hit && pipes.has(hit.s.chain)) c.down = true;
      for (const f of s.foes) if (f.k === 'mech' && !f.dead && f.x - P.x < 330 && f.x - P.x > 0) c.down = true;
      if (P.mode !== 'run' && s.contacts(P.x + P.nx * 42, P.y + P.ny * 42, 12, -2).length) c.down = true;
      // the chain ends (or slag starts) just ahead: jump
      const g = { seg: P.g.seg, s: P.g.s }, look = Math.max(30, Math.abs(P.gs) * 0.09);
      const r = s.follow(g, look * Math.sign(P.gs || 1), 0.62, null);
      let jump = (r === 'end' || r === 'edge') && Math.abs(s.frame(g).ny) > 0.6;
      for (const h of s.L.haz) if (h.k === 'molten' && P.ny < -0.8 && h.x0 > P.x && h.x0 - P.x < look + 20) jump = true;
      const wl = s.ray(P.x, P.y - 4, P.x + Math.max(50, P.gs * 0.16), P.y - 4);
      if (wl && Math.abs(wl.s.nx) > 0.7 && wl.s.chain !== s.segs[P.g.seg].chain && !pipes.has(wl.s.chain) && !c.down) jump = true;
      if (stuck > 0.35 && !c.down) { jump = true; if (stuck > 0.6) climb = 3; }
      if (jump && !held) { c.jump = true; hold = 0.5; }
    } else {
      hold -= DT;
      if (s.inLift()) climb = 0;
      c.jump = hold > 0 && P.vy < 0;
      if (P.wall.t > 0 && !s.inLift() && (stuck > 0.6 || climb > 0 || P.vy > 0)) { c.jump = !held; climb = 3; }
      climb -= DT;
      if (climb > 0 && P.wall.t <= 0) { c.right = P.vx >= 0; c.left = P.vx < 0; if (P.air > 0.5 && P.vy > 0) c.right = true, c.left = false; }
      if (P.wall.t > 0 && P.wall.side < 0) c.right = true;
      else if (P.vx < -50 && stuck > 0.6) { c.right = false; c.left = true; }
      if (c.jump && !held) hold = 0.5;
    }
    if (door && Math.abs(P.x - door.x) < 30 && Math.abs(P.y - door.y) < 80) c.tap.up = true;
    if (c.jump && !held) c.tap.jump = true; held = c.jump;
    if (process.env.TRACE && Math.abs(P.x - +process.env.TRACE) < 120 && i % 4 === 0) console.log(i, P.x | 0, P.y | 0, P.vx | 0, P.vy | 0, P.g ? 'G' + P.mode : 'A', P.gs | 0, JSON.stringify(c), stuck.toFixed(2), P.wall.t.toFixed(2));
    s.step(c); s.ev.length = 0;
    stuck = Math.hypot(s.P.x - lastX, s.P.y - lastY) < 60 * DT ? stuck + DT : Math.max(0, stuck - DT * 2); lastX = s.P.x; lastY = s.P.y;
    best = Math.max(best, s.P.x);
  }
  return { s, deaths, best, log, won: s.state === 'won' };
}
for (const lv of LEVELS) {
  if (only && !only.includes(lv.i + 1)) continue;
  const s = new Sim(lv, { up: { oil: 3, spring: 2, wd40: 2 }, guns: { deagle: true, uzi: true } });
  const L = s.L, bad = [];
  for (const sg of s.segs) if (!(sg.len > 0.1) || !Number.isFinite(sg.nx)) bad.push(sg.i);
  ok(!bad.length, `${lv.i + 1}. ${lv.name}: ${s.segs.length} segments, ${s.stats.gearsTotal} gears, ${s.foes.length} foes, ${(L.bounds.x1 - L.bounds.x0) | 0} px wide${bad.length ? ', bad segs ' + bad.slice(0, 5) : ''}`);
  ok(!!L.door, `   has a door`);
  { const odd = s.foes.filter(f => (f.face !== undefined && Math.abs(f.face) !== 1) || !Number.isFinite(f.x) || !Number.isFinite(f.y)); if (odd.length) ok(false, `   foes with broken facing or position: ${odd.slice(0, 3).map(f => f.k + ' ' + f.face)}`); }
  { const odd = s.items.filter(i => i.k === 'lever' && i.seq && typeof i.seq !== 'object'); if (odd.length) ok(false, `   combination levers lost their symbols`); }
  // every stretch of ground has a solid cliff face at both ends (you cannot run off the end into the rock)
  const open = L.chains.filter(c => c.kind === 'ground' && !(c.pts.length > 3 && Math.abs(c.pts[0][0] - c.pts[1][0]) < 0.5 && Math.abs(c.pts[c.pts.length - 1][0] - c.pts[c.pts.length - 2][0]) < 0.5 && c.pts[c.pts.length - 1][1] > c.pts[c.pts.length - 2][1]));
  if (open.length) ok(false, `   ground without cliff faces at x ${open.slice(0, 3).map(c => c.pts[0][0] | 0)}`);
  { // and they hold: run left along the lower ground into every drop's face, and you stop at it
    const S0 = s.snapshot(), through = [];
    for (const c of L.chains) { if (c.kind !== 'ground') continue; const top = c.pts[c.pts.length - 2], foot = c.pts[c.pts.length - 1][1], b = s.below(top[0] + 70, top[1] - 5, 2000); if (!b || b.y < top[1] + 70 || b.y > foot + 2) continue;   // (a slab's face stops at its underside: you can walk under that)
      s.restore(S0); Object.assign(s.P, { x: top[0] + 70, y: b.y - 17, vx: -700, vy: 0, g: null, inv: 99 });
      for (let i = 0; i < 90; i++) s.step(inp({ left: true }));
      if (s.P.x < top[0] - 4 && s.P.y > top[1] + 4 && s.P.y < foot - 20) through.push(top[0] | 0); }
    s.restore(S0); if (through.length) ok(false, `   ran through the cliff face at x ${through.slice(0, 4)}`);
  }
  if (!(Number.isInteger(lv.i) && lv.n > 0 && LEVELS[lv.i] === lv)) ok(false, `   is numbered (i ${lv.i}, n ${lv.n})`);
  if (!lv.boss) ok(s.items.filter(i => i.k === 'bp').length === 1, `   has one blueprint`);
  if (lv.room) { const r = new Sim(lv.room, {}); ok(s.items.some(i => i.secret) && r.L.door && r.items.some(i => i.k === 'relic'), `   has a secret door, and a room behind it with a relic and a way out`); }
  if (!lv.boss) { // checkpoints: never two right next to each other, never too long without one
    // (in the order you reach them, and counting climbs: in a square map you go right, up, left, up...)
    const d = (a, b) => Math.abs(a.x - b.x) + Math.abs(a.y - b.y) * 0.8, cps = s.items.filter(i => i.k === 'cp').sort((a, b) => (a.rn || 0) - (b.rn || 0)); let mn = Infinity, mx = 0, prev = L.start;
    for (const c of cps) { mn = Math.min(mn, d(c, prev)); mx = Math.max(mx, d(c, prev)); prev = c; } mx = Math.max(mx, d(L.door, prev));
    if (!(mn >= 700 && mx <= 5000)) ok(false, `   checkpoints spaced well (closest ${mn | 0}, longest stretch ${mx | 0})`);
  }
  for (const f of s.foes) if ((f.k === 'beetle' || f.k === 'mech') && !f.g) ok(false, `   ${f.k} at ${f.hx | 0} has no ground`);
  const r0 = run(lv, 1, () => ({}));
  ok(r0.P.g, `   spawn lands on the ground`);
  const a = autoplay(lv, 240);
  const pct = Math.round(100 * (a.best - L.bounds.x0) / ((L.door ? L.door.x : L.bounds.x1) - L.bounds.x0));
  console.log(`   autoplayer: ${a.won ? 'WON' : 'stopped at ' + pct + '%'} in ${a.s.stats.time.toFixed(0)} s, ${a.deaths} deaths, ${a.s.stats.gears}/${a.s.stats.gearsTotal} gears, ${a.s.stats.kills}/${a.s.stats.foes} foes, top speed ${a.s.stats.top | 0}${a.won ? '' : ', at x ' + (a.s.P.x | 0) + ' y ' + (a.s.P.y | 0)}`);
  if (verbose && a.log.length) console.log('     ' + a.log.join('; '));
}
console.log(fails ? `\n${fails} FAILED` : '\nall good');
process.exitCode = fails ? 1 : 0;
