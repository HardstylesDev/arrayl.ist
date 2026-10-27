/* rusty.pants: the frame loop, starting and ending levels, the demo run behind the menus, and boot.
   Every js/ file is a plain script sharing one top-level scope; index.html loads them in order. */
"use strict";
let acc = 0, lastT = 0;
// the fps readout: frames shown, the slowest frame, and how long our own code took per frame (update + draw). The browser
// never shows more frames than the screen refreshes, so "js" is the headroom: 1000 / js is what the CPU side could do.
// The GPU's share can't be seen from a page; tools/bench.mjs measures it.
const FPS = { n: 0, t0: 0, worst: 0, js: 0 };
const DUST = { nightdesert: '150,150,190', manor: '160,140,170', carnival: '220,190,150', blossom: '230,200,190', abyss: '120,160,200', magma: '130,70,50', temple: '150,200,180', mine: '140,110,80', forest: '90,120,100', castle: '150,140,160', harbor: '170,190,210', sky: '255,240,255', meadow: '200,180,140', autumn: '210,140,80', winter: '255,255,255', desert: '240,210,150', cave: '170,150,220', city: '150,140,170', yard: '170,120,90', factory: '130,110,110', lab: '220,240,250' };
function simOpts() { return { wx: wxFor(G.level), up: SAVE.up, guns: carriedGuns(), loadout: true, gunLv: SAVE.gunLv, seed: (Math.random() * 1e9) | 0, cheats: Object.assign({}, SAVE.cheats.on), pants: SAVE.wear, hard: !!PR().hard && !!SAVE.done.cgb, assist: !!PR().assistMode, coop: coopOn() }; }
// a run with a gameplay cheat on keeps no best time
const cheating = () => Object.keys(SAVE.cheats.on).some(k => SAVE.cheats.on[k] && CHEATS[k] && CHEATS[k].play);
// keep: a restart inside a boss rush or a secret room (they carry on)
function startLevel(which, keep) {
  auInit();
  const lv = typeof which === 'number' ? LEVELS[which] : which;
  // a story scene that belongs before this level, the first time (js/saga.js)
  if (!keep && !lv.daily && !lv.custom && sagaBefore(lv, () => startLevel(which, keep))) return;
  if (!keep) { G.rush = null; G.parent = null; G.challenge = null; }
  styleReset();
  if (!keep) wxAdvance(lv);   // the clock moves on, the weather rolls (js/weather.js)
  G.level = lv; G.idx = lv.i; G.hub = false; G.sim = new Sim(lv, simOpts()); ghostStart(lv);
  beginPlay();
  $('#hudLevel').textContent = lv.boss ? `BOSS · ${lv.name}` : lv.secretOf ? `${lv.zone + 1}-${lv.n} · Secret room` : `${lv.zone + 1}-${lv.n} ${lv.name}`;
  syncHud(true);
  if (!lv.daily && !lv.custom) hint(`${ZONES[lv.zone].name}: ${lv.name}` + (lv.par && !lv.boss ? `   ${medalLine(lv)}` : '') + wxLabel(lv), 2.5);
  if ((SAVE.guns.deagle || SAVE.guns.uzi) && !SAVE.tips.guns) { SAVE.tips.guns = true; saveGame(); setTimeout(() => hint(IN.touchMode ? 'Tap ⇄ to switch guns.' : 'Switch guns with 1 2 3, Q or the mouse wheel.', 4), 2600); }
}
function beginPlay() {
  G.mode = 'play'; G.paused = false; G.demo = false;
  G.deadT = 0; G.winT = 0; G.slowmo = 0; G.flash = 0; G.hurtT = 0; acc = 0;
  parts.length = 0; trail.length = 0; IN.clear(); IN.tap = {}; animReset(); PREV.P = null; PREV.foes.clear();
  hideAll(); camUpdate(0, true); MUS.busy = 1;
  cvs.focus({ preventScroll: true });
}
/* ---------------- secret rooms ----------------
   The level waits (paused, exactly as you left it) while you are in its secret room; the room's door brings you back. */
function enterSecret() {
  const lv = G.level; if (!lv.room) { G.sim.resume(); return; }
  G.parent = { sim: G.sim, level: lv }; G.level = lv.room; G.sim = new Sim(lv.room, simOpts()); GH.rec = null; GH.rec = null;
  beginPlay(); SFX.door && SFX.door();
  $('#hudLevel').textContent = `${lv.zone + 1}-${lv.n} · Secret room`; syncHud(true);
  hint(SAVE.relics[lv.id] ? `Back in the secret room (you have its relic)` : `A secret room! The relic is at the far end.`, 3);
}
function leaveSecret() {
  const room = G.sim, back = G.parent, lv = back.level; G.parent = null;
  if (room.stats.relic) {
    const was = !!SAVE.relics[lv.id]; SAVE.relics[lv.id] = true; saveGame();
    if (!was) {
      const n = relicCount(), gift = RustyPants.RELIC_GIFTS.find(g => g[0] === n), R = RustyPants.RELICS[lv.id];
      hint(`🏺 ${R[0]}! Relic ${n} / ${RELIC_TOTAL} for the museum` + (gift ? ` · unlocked: ${LOOKS[gift[1]][gift[2]].name}` : ''), 4.5);
    }
  }
  G.level = lv; G.sim = back.sim; G.sim.resume();
  beginPlay();
  $('#hudLevel').textContent = `${lv.zone + 1}-${lv.n} ${lv.name}`; syncHud(true);
}
const RELIC_TOTAL = LEVELS.filter(l => l.room).length;
/* ---------------- the hub: Rusty Town ---------------- */
// door locks and the little line under each label follow your save
function hubDoors(sim) {
  for (const it of sim.items) {
    if (it.k !== 'door' || !it.id) continue;
    const z = ZONES.find(q => q.door === it.id);
    if (z) {
      it.locked = !chapterOpen(z);
      const done = z.levels.filter(lvDone).length;
      it.pips = z.levels.map(l => (l.boss ? 'b' : 'l') + (lvDone(l) ? 1 : 0));
      it.sub = it.locked ? `beat ${ZONES[z.i - 1].levels[ZONES[z.i - 1].levels.length - 1].name} to open` : done === z.levels.length ? '★ all clear' : `${done} / ${z.levels.length}`;
    } else if (it.id === 'shop') it.sub = `⚙ ${SAVE.gears}`;
    else if (it.id === 'theater') { it.locked = !Object.keys(SAVE.seen).length && !cheatOn('reel'); it.sub = ''; }
    else if (it.id === 'museum') it.sub = `🏺 ${relicCount()} / ${RELIC_TOTAL}`;
    else if (it.id === 'rush') { const n = rushList().length; it.locked = n < 2; it.sub = it.locked ? 'beat 2 bosses to open' : SAVE.rush ? `best ${fmtT(SAVE.rush.time)} (${SAVE.rush.n})` : `${n} bosses`; }
    else if (it.id === 'daily') { const b = SAVE.daily[dayKey()]; it.sub = b ? `today ${fmtT(b)}` : 'a new one today'; }
    else if (it.id === 'editor') it.sub = SAVE.made.length ? `${SAVE.made.length} made` : 'make a level';
    else if (it.id === 'museum') it.sub = `🏺 ${relicCount()} / ${RELIC_TOTAL}`;
    else if (it.id === 'rush') { const n = rushList().length; it.locked = n < 2; it.sub = it.locked ? 'beat 2 bosses to open' : SAVE.rush ? `best ${fmtT(SAVE.rush.time)} (${SAVE.rush.n})` : `${n} bosses`; }
    else if (it.id === 'daily') { const b = SAVE.daily[dayKey()]; it.sub = b ? `today ${fmtT(b)}` : 'a new one today'; }
    else if (it.id === 'editor') it.sub = SAVE.made.length ? `${SAVE.made.length} made` : 'make a level';
  }
}
const HUB_AS = {}, hubAs = th => th === HUB.theme ? HUB : HUB_AS[th] || (HUB_AS[th] = Object.assign({}, HUB, { theme: th, geo: null }));
/* 'Follows the doors' (the jukebox's town look): run or walk past a chapter's door, on the ground, and the town becomes
   that place, fading over from the last one (G.hubX, js/render.js). Jump over a door and nothing changes. Locked
   chapters do not count. The town stays as you left it next time (SAVE.juke.doorTheme). */
const HW = { x: null }, HUB_FADE = 1.5;
function hubWalk(s) {
  if (!G.hub || SAVE.juke.look !== 'doors' || s.state !== 'play') { HW.x = null; return; }
  const P = s.P, x0 = HW.x; HW.x = P.x;
  if (x0 === null || x0 === P.x || !P.g) return;
  for (const it of s.items) {
    if (it.k !== 'door' || !it.id || it.locked || (x0 - it.x) * (P.x - it.x) > 0 || Math.abs(P.y - it.y) > 140) continue;
    const z = ZONES.find(q => q.door === it.id); if (z && z.theme !== G.level.theme && THEMES[z.theme]) hubRetheme(z.theme, it.x);
  }
  // coming up on a door: get that place ready ahead of time (its ground while the browser has a moment, its backdrop a
  // picture at a time), so the change starts smoothly instead of making it all in one frame
  for (const it of s.items) if (it.k === 'door' && it.id && !it.locked && Math.abs(it.x - P.x) < 900 && Math.abs(it.y - P.y) < 400) {
    const z = ZONES.find(q => q.door === it.id), lvl = z && hubAs(z.theme), rds = s.L.rds || {};
    if (lvl && z.theme !== G.level.theme && (HW.n = (HW.n || 0) + 1) % 3 === 0) warmBackdrop(z.theme);   // (its backdrop, a picture every few frames)
    if (lvl && !rds[z.theme] && !HW.warming) { HW.warming = true; (window.requestIdleCallback || setTimeout)(() => { HW.warming = false; if (G.sim !== s) return; const was = s.level; s.level = lvl; try { prepLevel(s); } finally { s.level = was; } }); }
  }
}
function hubRetheme(th, x) {
  G.hubX = { lvl: G.level, t0: G.t, dur: HUB_FADE, x };   // (x: the door, where the spread opens from)
  G.level = G.sim.level = hubAs(th); SAVE.juke.doorTheme = th; saveGame();
}
function startHub(at) {
  auInit();
  // the town dresses up as the jukebox song's place, if you asked it to (its palette, its sky, its lights and props)
  // (one copy of the town per place: the built geometry is cached on the level, and the ground is drawn for its place)
  const th = hubTheme(); G.level = hubAs(th); G.hub = true; G.hubX = null; G.sim = new Sim(G.level, simOpts());
  hubDoors(G.sim);
  const d = at && G.sim.items.find(i => i.k === 'door' && i.id === at);
  if (d) { G.sim.P.x = d.x + 70; G.sim.P.y = d.y - 40; G.sim.P.face = -1; }
  beginPlay(); MUS.busy = 0;
  $('#hudLevel').textContent = 'Rusty Town';
  syncHud(true);
}
// back from a panel, the shop or a level: if the hub is still running just resume it, otherwise rebuild it at a door
function backToHub(at) {
  if (G.hub && G.sim && G.sim.state === 'door' && !at) { hubDoors(G.sim); G.sim.resume(); G.mode = 'play'; hideAll(); IN.clear(); syncHud(true); return; }
  startHub(at || (G.hub && G.sim && G.sim.doorId) || null);
}
function hubDoor(id) {
  SFX.click();
  if (id === 'shop') return openShop('hub');
  if (id === 'tent') return sleepAtCamp();
  if (id === 'locker') return openShop('hub', 'locker');
  if (id === 'down') return startHub(null);
  if (id === 'race') return startRace();   // the express lift: back to the street
  if (id === 'theater') return openTheater('hub');
  if (id === 'jukebox') return openJukebox();
  if (id === 'museum') return openMuseum('hub');
  if (id === 'rush') return startRush();
  if (id === 'daily') return startDaily();
  if (id === 'editor') return openEditor('hub');
  if (id === 'museum') return openMuseum('hub');
  if (id === 'rush') return startRush();
  if (id === 'daily') return startDaily();
  if (id === 'editor') return openEditor('hub');
  const z = ZONES.find(q => q.door === id); if (!z) return backToHub();
  if (z.intro && STORIES[z.intro] && !SAVE.seen[z.intro]) playStory(z.intro, () => openChapter(z.i)); else openChapter(z.i);
}
// a level running behind the menus, played by a little bot
function demoLevel(i) {
  if (G.demo && G.sim && G.idx === i) return;
  G.level = LEVELS[i]; G.idx = i; G.hub = false; G.sim = new Sim(LEVELS[i], { up: { wd40: 1 }, seed: 3 }); G.demo = true; G.demoT = 0;
  parts.length = 0; trail.length = 0; camUpdate(0, true); MUS.busy = 0; animReset(); PREV.P = null; PREV.foes.clear();
}
function botInput(s) {
  const P = s.P, inp = { left: false, right: true, up: false, down: false, jump: false, fire: false, aim: 0, tap: {} };
  const f = nearestFoe(s); if (f) { inp.fire = true; inp.aim = Math.atan2(f[1] - (P.y - 20), f[0] - P.x); }
  if (P.g) {
    const hx = P.x + P.nx * 30, hy = P.y + P.ny * 30, hit = s.ray(hx, hy, hx + 120, hy);
    if (hit && s.L.chains[hit.s.chain].style === 'pipe') inp.down = true;
    if (P.mode !== 'run' && s.contacts(P.x + P.nx * 42, P.y + P.ny * 42, 12, -2).length) inp.down = true;
    const g = { seg: P.g.seg, s: P.g.s }, look = Math.max(30, Math.abs(P.gs) * 0.09), r = s.follow(g, look, 0.62, null);
    let j = (r === 'end' || r === 'edge') && Math.abs(s.frame(g).ny) > 0.6;
    const wl = s.ray(P.x, P.y - 4, P.x + Math.max(50, P.gs * 0.16), P.y - 4);
    if (wl && Math.abs(wl.s.nx) > 0.7 && wl.s.chain !== s.segs[P.g.seg].chain && s.L.chains[wl.s.chain].style !== 'pipe' && !inp.down) j = true;
    if ((G.botStuck || 0) > 0.4) j = true;
    if (j && !G.botHeld) { inp.jump = true; inp.tap.jump = true; G.botHold = 0.5; }
  } else { G.botHold = (G.botHold || 0) - DT; inp.jump = G.botHold > 0 && P.vy < 0; }
  if (G.flipbot && P.g && P.landT > 0.05 && !G.botHeld) { inp.jump = true; inp.tap.jump = true; G.botHold = 0.5; if (G.flipbot === 2 && Math.abs(P.gs) > 300) { inp.right = false; inp.left = true; } }
  G.botHeld = inp.jump;
  const door = s.L.door; if (door && Math.abs(P.x - door.x) < 30 && Math.abs(P.y - door.y) < 80) inp.tap.up = true;
  return inp;
}
function update(dt) {
  G.t += dt;
  G.shake = Math.max(0, G.shake - dt * 40); G.flash = Math.max(0, G.flash - dt * 2); G.hurtT = Math.max(0, (G.hurtT || 0) - dt); G.muzzle = (G.muzzle || 0) - dt;
  if (G.hintT > 0) { G.hintT -= dt; if (G.hintT <= 0) hint(''); }
  if (G.mode === 'story') { storyUpdate(dt); return; }
  const s = G.sim; if (!s) return;
  if (G.demo) {
    // the demo: steps at 120 Hz, no sound, restarts at the door or when it gets stuck
    acc += Math.min(dt, 0.05);
    while (acc >= DT) { acc -= DT; const lx = s.P.x; keepPrev(s); const bi = botInput(s); bi.gun = s.P.gun ? animGun(s, bi.aim) : null; s.step(bi); G.botStuck = Math.abs(s.P.x - lx) < 0.3 ? (G.botStuck || 0) + DT : 0; for (const e of s.ev) animEvent(e, s); s.ev.length = 0; }
    G.demoT += dt;
    if (s.state !== 'play' || G.demoT > 70 || G.botStuck > 3) { G.demo = false; demoLevel(G.idx); }
  } else if (G.mode === 'play' && !G.paused) {
    const inp = G.autobot ? botInput(s) : readInput();
    if (G.autobot) inp.gun = s.P.gun ? animGun(s, inp.aim) : null;
    // a blade hit freezes the action for a few hundredths of a second (hit-stop); a scrapped mech goes slow-mo
    // (and a boss's entrance freezes everything for its name card, then eases back in)
    const intro = G.bossIntro ? clamp((G.bossIntro.t - 1.5) / 0.5, 0, 1) : 1;
    const rate = (G.hitstop > 0 ? 0 : G.slowmo > 0 ? 0.3 : 1) * intro * (+PR().speed || 1); G.slowmo -= dt; G.hitstop = (G.hitstop || 0) - dt;
    acc += Math.min(dt, 0.05) * rate;
    // taps (jump, W, swap) belong to the first sim step. On a fast screen some frames run no step at all:
    // then the taps wait for the next frame instead of being dropped (that ate jumps).
    let steps = 0;
    const inp2 = s.P2 ? readInput2() : null;
    while (acc >= DT) { acc -= DT; keepPrev(s); s.step(inp, inp2); ghostTick(s); if (!steps++) { inp.tap = {}; if (inp2) inp2.tap = {}; } if (s.state !== 'play') break; }
    if (steps) { IN.tap = {}; IN2.tap = {}; }
    for (const e of s.ev) if (e.k === 'hurt' || e.k === 'fall') G.why = e.why || 'fall';
    styleTick(s, dt * rate); hubWalk(s);
    handleEvents(s);
    // a timed lever ticks while it runs down, faster at the end
    const tk = {};
    for (const it of s.items) if (it.k === 'lever' && it.left > 0 && !tk[it.id]) { tk[it.id] = 1; const n = Math.ceil(it.left * (it.left < 2 ? 4 : 1)); if (n !== it.tick) { it.tick = n; SFX.click(); } }
    const P = s.P;
    if (s.state === 'dead') { G.deadT = (G.deadT || 0) + dt; if (G.deadT > 1.1) { G.deadT = 0; openDead(G.why); } }
    if (s.state === 'won') { G.winT = (G.winT || 0) + dt; if (G.winT > 0.5) { G.winT = 0; if (G.parent) leaveSecret(); else openEnd(); } }
    if (s.state === 'door' && G.mode === 'play') { if (s.doorId === 'secret') enterSecret(); else { G.mode = 'menu'; hubDoor(s.doorId); } }
    // brake sparks from the feet, a hiss from the hydraulics now and then
    if (P.brake && P.g && Math.random() < 0.8) { sparks(P.x - P.nx * 14, P.y - P.ny * 14, 2, Math.atan2(-0.6, Math.sign(P.vx) || 1), 1.0, 420); if (Math.random() < 0.15) SFX.brake(); }
    if (P.g && P.mode === 'slide' && Math.abs(P.gs) > 300 && Math.random() < 0.5) sparks(P.x - P.nx * 16, P.y - P.ny * 16, 1, Math.atan2(-P.vy, -P.vx), 0.8, 260);
    if (P.speed > 900 && Math.random() < 0.05) steam(P.x, P.y + 6, 1, -P.vx * 0.2, -30);
    // dust kicked up from your feet when you run, the colour of the ground
    if (P.g && P.speed > 380 && !calm() && Math.random() < P.speed / 2400) {
      const d = DUST[G.level.theme] || '200,190,170';
      puff(P.x - P.nx * 14 - Math.sign(P.vx) * 6, P.y - P.ny * 14, { vx: -P.vx * 0.12 + rand(-40, 40), vy: rand(-90, -30), life: 0.45 + Math.random() * 0.2, r: 3 + Math.random() * 4, grow: 14, col: `rgba(${d},`, k: 'smoke', drag: 2 });
    }
    syncHud(false);
  }
  // speed trail (neon pants glow brighter)
  const P = s.P;
  const ribbon = SAVE.look.trail === 'rainbow', len = ribbon ? 26 : 18;
  if (P.speed > (ribbon ? 260 : SAVE.wear === 'neon' ? 550 : 950) && !calm()) { trail.push({ x: P.x, y: P.y + 4 }); if (trail.length > len) trail.shift(); } else if (trail.length) trail.shift();
  if (s.state === 'play') emitTrail(P, dt);
  updParts(dt);
  if (!G.paused) animUpdate(dt, s, !!G.inputAny);
}
// the trail you picked in the wardrobe: bits shed behind you as you go (more of them the faster you go)
let trailAcc = 0;
function emitTrail(P, dt) {
  const k = SAVE.look.trail; if (!k || k === 'none' || k === 'rainbow' || calm()) return;
  const sp = P.speed || Math.hypot(P.vx, P.vy), wisp = k === 'wisps';
  if (sp < (wisp ? 0 : 220)) { trailAcc = 0; return; }
  trailAcc += dt * (wisp ? 4 : Math.min(30, sp / 30));
  const cols = TRAIL_COL[k] || ['#ffd23f'], bx = P.x - Math.sign(P.vx || 1) * 10, by = P.y - 10;
  while (trailAcc >= 1) {
    trailAcc--;
    const x = bx + rand(-8, 8), y = by + rand(-18, 14), col = pick(cols);
    if (k === 'sparks') sparks(x, y + 20, 1, Math.atan2(-P.vy, -P.vx) - 0.4, 0.9, 260);
    else if (k === 'embers') puff(x, y, { vx: -P.vx * 0.15 + rand(-30, 30), vy: rand(-120, -50), life: 0.5 + Math.random() * 0.3, r: 3 + Math.random() * 3, k: 'flame', drag: 1.5, tr: 1 });
    else if (k === 'leaves') puff(x, y, { vx: -P.vx * 0.2 + rand(-40, 40), vy: rand(-60, 0), g: 260, drag: 1.4, life: 1.1 + Math.random() * 0.6, r: 3.5 + Math.random() * 2, k: 'leaf', rot: rand(0, 6), vr: rand(-8, 8), col: pick(['#5cc84c', '#8ade6a', '#ffb03a', '#e8602a']) });
    else if (k === 'bubbles') puff(x, y, { k: 'tb', shape: k, vx: -P.vx * 0.12 + rand(-20, 20), vy: rand(-90, -40), drag: 1, life: 0.9 + Math.random() * 0.6, r: 3 + Math.random() * 5, wob: 4, rot: rand(0, 6), col });
    else if (k === 'pixels') puff(Math.round(x / 6) * 6, Math.round(y / 6) * 6, { k: 'tb', shape: k, life: 0.4 + Math.random() * 0.4, r: 4 + (Math.random() * 3 | 0) * 2, col, glow: '120,240,255' });
    else if (k === 'comet') puff(x, y + 6, { k: 'tb', shape: k, vx: -P.vx * 0.05, vy: -P.vy * 0.05, drag: 3, life: 0.5 + Math.random() * 0.3, r: 4 + Math.random() * 3, col, glow: '180,240,255' });
    else if (wisp) puff(P.x + rand(-60, 60), P.y - 40 + rand(-40, 20), { k: 'tb', shape: k, vx: rand(-25, 25), vy: rand(-30, -5), drag: 0.5, life: 1.6 + Math.random(), r: 4 + Math.random() * 2, wob: 8, rot: rand(0, 6), col, glow: '140,255,220' });
    else if (k === 'bolt') puff(x, y, { k: 'tb', shape: k, vx: -P.vx * 0.05, vy: rand(-20, 20), life: 0.25 + Math.random() * 0.15, r: 6 + Math.random() * 4, rot: rand(0, 6), col, glow: '255,240,140' });
    else puff(x, y, { k: 'tb', shape: k, vx: -P.vx * 0.12 + rand(-30, 30), vy: rand(-110, -40), drag: 1.2, life: 0.8 + Math.random() * 0.5, r: 4 + Math.random() * 3, wob: k === 'notes' ? 5 : 0, rot: rand(0, 6), vr: k === 'stars' ? rand(-6, 6) : 0, col, glow: k === 'stars' ? '255,220,120' : null });
  }
}
/* ---------------- smooth drawing between sim steps ----------------
   The sim steps at 120 Hz and the screen runs at whatever it likes, so a frame usually lands between two steps.
   Draw the robot and the foes where they were that far along, instead of snapping to the last step (that juddered). */
const PREV = { P: null, P2: null, foes: new Map() };
function keepPrev(s) {
  const P = s.P; PREV.P = { x: P.x, y: P.y, ang: P.ang }; if (s.P2) PREV.P2 = { x: s.P2.x, y: s.P2.y };
  for (const f of s.foes) if (!f.dead && !f.boss) { let o = PREV.foes.get(f); if (!o) PREV.foes.set(f, o = {}); o.x = f.x; o.y = f.y; }
}
// swap the in-between positions in for drawing; returns what to put back
function lerpIn(s) {
  if (!s || !PREV.P || G.mode === 'story') return null;
  const a = clamp(acc / DT, 0, 1), P = s.P, back = [], L = PREV.P;
  const mix = (o, p) => { if (Math.abs(o.x - p.x) > 120 || Math.abs(o.y - p.y) > 120) return; back.push([o, o.x, o.y]); o.x = p.x + (o.x - p.x) * a; o.y = p.y + (o.y - p.y) * a; };
  mix(P, L); back.push([P, null, null, P.ang]); P.ang = L.ang + angDiff(L.ang, P.ang) * a;
  if (s.P2 && PREV.P2) mix(s.P2, PREV.P2);
  if (s.P2 && PREV.P2) mix(s.P2, PREV.P2);
  for (const f of s.foes) { const p = PREV.foes.get(f); if (p && !f.dead && !f.boss) mix(f, p); }
  return back;
}
function lerpOut(back) { if (back) for (let i = back.length - 1; i >= 0; i--) { const [o, x, y, ang] = back[i]; if (x === null) o.ang = ang; else { o.x = x; o.y = y; } } }
function frame(now) {
  requestAnimationFrame(frame);
  const dt = (now - lastT) / 1000; lastT = now;
  if (G.gallery) { G.t += 1 / 60; drawGallery(); return; }
  const dtc = dt > 0 && dt < 0.25 ? dt : 0.016; G.frameDt = dtc;
  // most frames in the last 3 s of play came in under 48 fps: draw fewer pixels (a step of 0.25x, down to 1x)
  if (G.mode === 'play' && !G.paused && dtc === dt && DPR > 1) {
    const A = DPR_AUTO; A.n++; if (dt > 1 / 48) A.slow++;
    if (A.n >= 180) { if (A.slow > 120) { A.drop += 0.25; resize(); } A.n = A.slow = 0; }
  }
  const w0 = performance.now();
  if (!(G.mode === 'play' && !G.paused)) padMenu(dtc);
  update(dtc);
  if (G.mode === 'story') storyRender();
  else { const back = lerpIn(G.sim); try { if (G.photo) photoCam(dtc); else if (G.sim) camUpdate(dtc, false); render(); } finally { lerpOut(back); } }   // always put the real positions back, even if drawing throws
  if (PR().fps) {
    FPS.n++; FPS.js += performance.now() - w0; FPS.worst = Math.max(FPS.worst, dt * 1000);
    if (now - FPS.t0 > 1000) { const js = FPS.js / FPS.n; $('#fps').textContent = `${Math.round(FPS.n * 1000 / (now - FPS.t0))} fps · low ${Math.round(1000 / Math.max(FPS.worst, 1))} · js ${js.toFixed(1)}ms (${Math.round(1000 / Math.max(js, 0.1))})`; FPS.n = 0; FPS.js = 0; FPS.worst = 0; FPS.t0 = now; }
  }
}

/* ---------------- title + boot ---------------- */
function showTitle() {
  G.mode = 'menu'; G.hub = false; show('title'); syncWallet(); demoLevel(0);
  $('#btnPlay').textContent = SAVE.seen.intro ? 'Continue' : 'Play';
  const pad = navigator.getGamepads && [...navigator.getGamepads()].some(q => q && q.connected);
  $('#titleKeys').textContent = pad ? '🎮 left stick run · A jump · B slide · RT shoot · right stick aim · Y doors · LB RB guns' : IN.touchMode ? 'left stick run · JUMP · drag FIRE to aim and shoot' : 'WASD move · SPACE jump · S slide · W doors · arrows aim · J shoot · menus: WASD + Enter';
}
$('#btnPlay').onclick = () => { auInit(); SFX.click(); if (SAVE.seen.intro) startHub('ch1'); else playStory('intro', () => startHub()); };
$('#btnLevels').onclick = () => { auInit(); SFX.click(); openMap(); };
$('#btnTheater').onclick = () => { auInit(); SFX.click(); openTheater('title'); };
$('#btnReset').onclick = () => {
  if (!confirm('Erase all rusty.pants progress, gears, upgrades and pants?')) return;
  const keep = { sound: SAVE.sound, prefs: SAVE.prefs }; SAVE = Object.assign(fresh(), keep); saveGame(); for (const k in thumbCache) delete thumbCache[k]; SFX.click(); showTitle();
};
for (const b of $$('.sndbtn')) b.onclick = () => toggleSound();
addEventListener('resize', () => resize());
function boot() {
  loadGame(); applyControls(); AU.on = SAVE.sound; syncSound(); syncTouch(); applyPrefs(); resize(); showTitle();
  // debug: #play=N (level number) [&x=..&y=..] jumps straight in; #map / #shop open those screens
  const h = new URLSearchParams(location.hash.slice(1));
  if (h.has('story')) { playStory(h.get('story'), showTitle); if (h.has('t')) STORY.t = +h.get('t'); }
  if (h.has('hub')) startHub(h.get('hub') || null);
  if (h.has('play')) { const pv = h.get('play'); startLevel(LEVELS.find(l => l.id === pv) || LEVELS[clamp((+pv || 1) - 1, 0, LEVELS.length - 1)]); if (h.has('x')) { const x = +h.get('x'), b = G.sim.below(x, h.has('y') ? +h.get('y') : -4000, 9000); G.sim.P.x = x; G.sim.P.y = b ? b.y - 60 : G.sim.P.y; camUpdate(0, true); } if (h.has('bot')) G.autobot = true; if (h.has('flips')) { G.autobot = true; G.flipbot = +h.get('flips') || 1; } if (h.has('hp')) G.sim.P.hp = +h.get('hp'); if (h.has('guns')) { const P = G.sim.P; for (const w of GUNS) P.has[w] = true; P.gun = GUNS.includes(h.get('guns')) ? h.get('guns') : 'pistol'; } }
  if (h.has('keytest')) keyTest();
  if (h.has('padtest')) setTimeout(() => { try { padTest(); } catch (err) { const p = document.createElement('pre'); p.id = 'padtest'; p.textContent = 'ERR ' + err.message + ' ' + err.stack; document.body.appendChild(p); } }, 300);
  if (h.has('gallery')) { G.gallery = true; G.galZ = +h.get('gallery') || 1; hideAll(); }
  if (h.has('touch')) { PR().touch = 'on'; syncTouch(); }
  if (h.has('play')) {} else if (h.has('map')) openMap(); else if (h.has('shop')) openShop('title');
  requestAnimationFrame(t => { lastT = t; requestAnimationFrame(frame); });
}
// debug: #keytest drives the menus and the game with real key events and writes what happened into the page
function keyTest() {
  const out = [], say2 = t => out.push(t), key = (k, up) => dispatchEvent(new KeyboardEvent(up ? 'keyup' : 'keydown', { key: k, bubbles: true }));
  const tap = k => { key(k); key(k, true); }, who = () => (document.activeElement && (document.activeElement.id || document.activeElement.textContent.trim().slice(0, 18))) || '-';
  const steps = [
    () => say2('title focus: ' + who()),
    () => { tap('s'); say2('S -> ' + who()); },
    () => { tap('s'); say2('S -> ' + who()); },
    () => { tap('w'); say2('W -> ' + who()); },
    () => { tap('d'); say2('D -> ' + who()); },
    () => { tap('a'); say2('A -> ' + who()); key('Enter'); document.activeElement.click(); },
    () => say2('Enter -> screen ' + ([...document.querySelectorAll('.screen.on')].map(e => e.id).join() || 'none') + ', focus ' + who()),
    () => { tap('d'); say2('D -> ' + who()); tap('Escape'); },
    () => { say2('Esc -> screen ' + ([...document.querySelectorAll('.screen.on')].map(e => e.id).join() || 'none')); SAVE.guns.pistol = true; startLevel(LEVELS[1]); },
    () => { key('d'); say2('holding D: mode ' + G.mode + ' paused ' + G.paused + ' sim t ' + G.sim.t.toFixed(2) + ' level ' + G.level.id + ' keys ' + [...IN.keys]); },
    () => { say2('sim t ' + G.sim.t.toFixed(2) + ' x after D: ' + (G.sim.P.x | 0) + ' speed ' + (G.sim.P.speed | 0)); key('d', true); key('arrowup'); key('arrowright'); },
    () => { key('arrowup', true); key('arrowright', true); say2('aim after ↑→: ' + (G.sim.P.aim * 180 / Math.PI).toFixed(0) + '° keyAim ' + G.keyAim); key('j'); },
    () => { key('j', true); say2('shots fired: ' + (G.sim.bullets.length + G.sim.stats.kills) + ', aim kept: ' + (G.sim.P.aim * 180 / Math.PI).toFixed(0) + '°'); tap('Escape'); },
    () => { say2('Esc -> paused ' + G.paused + ', focus ' + who()); tap('s'); say2('S -> ' + who()); },
  ];
  let i = 0; const run = () => { if (i < steps.length) { try { steps[i++](); } catch (err) { say2('ERR ' + err.message); } for (let f = 0; f < 30; f++) update(1 / 60); setTimeout(run, 0); } else { const pre = document.createElement('pre'); pre.id = 'keytest'; pre.textContent = out.join(String.fromCharCode(10)); document.body.appendChild(pre); } };
  setTimeout(run, 400);
}
// debug: #padtest fakes a controller, drives the menus, a cutscene and the pause screen with it, and writes what happened into the page
function padTest() {
  const pad = { connected: true, mapping: 'standard', axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, () => ({ pressed: false, value: 0 })) };
  navigator.getGamepads = () => [pad];
  const out = [], who = () => (document.activeElement && (document.activeElement.id || document.activeElement.textContent.trim().slice(0, 18))) || '-';
  const tick = n => { for (let i = 0; i < (n || 1); i++) { if (!(G.mode === 'play' && !G.paused)) padMenu(1 / 60); update(1 / 60); } };
  const press = (b, label) => { pad.buttons[b].pressed = true; tick(2); pad.buttons[b].pressed = false; tick(2); out.push(label + ' -> mode ' + G.mode + (G.paused ? ' (paused)' : '') + ', screen ' + ($$('.screen.on').map(e => e.id).join() || 'none') + ', focus ' + who()); };
  out.push('start: screen ' + $$('.screen.on').map(e => e.id).join() + ', focus ' + who());
  press(13, 'd-pad down'); press(13, 'd-pad down'); press(12, 'd-pad up');
  pad.axes[1] = 0.9; tick(40); pad.axes[1] = 0; tick(2); out.push('stick held down 40 frames -> focus ' + who());
  press(12, 'd-pad up'); press(12, 'd-pad up'); press(12, 'd-pad up');
  press(0, 'A on ' + who());
  press(1, 'B');
  press(0, 'A again');
  if (G.mode === 'story') press(1, 'B skips the cutscene');
  tick(30); press(9, 'Start'); press(9, 'Start again'); press(9, 'Start'); press(1, 'B');
  const pre = document.createElement('pre'); pre.id = 'padtest'; pre.style.cssText = 'position:fixed;left:10px;top:10px;z-index:99;background:#fff;color:#000;font:14px monospace;padding:8px;margin:0';
  pre.textContent = out.join(String.fromCharCode(10)); document.body.appendChild(pre);
}
window.__RP = { G, SAVE: () => SAVE, cam, startLevel, startHub, openMap, openShop, playStory, LEVELS };
boot();
