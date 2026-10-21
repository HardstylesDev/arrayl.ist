/* rusty.pants bosses: one at the end of every chapter. No DOM in here either (tools/check.js loads it).
   Each boss is a little state machine with a tell, an attack, and a window where it is open to hits:
     mower  Mower Max       revs, charges across the arena, crashes into the wall and sits dazed with its hatch open (stomp it)
     magnet The Junk King   a crane magnet on a rail: drops junk on you, then dives; stuck in the floor it is open (stomp or shoot the core)
     press  Foreman Press   two hammers hunt you and slam; after a few slams it lowers its big eye to look for you (shoot the eye)
     ceo    Chrome Dome     flies, fires laser bursts, calls in drones, ground-pounds (jump the shockwave), then sits stunned
     harvester Harvester Hank   Mower Max's big brother (same moves): faster, and it lobs hay bales as it revs up
     yeti   Yeti-9000       Chrome Dome's moves on a jetpack: snowball bursts instead of lasers, and it hits harder
   A boss's `ai` (in BOSSES) says whose moves it uses; drawing and names go by its own kind.
   Stomping an open boss does 3 damage. Shots only hurt while it is open; otherwise they ping off.
   Builder.bossArena() lays out the arena: a shutter that drops behind you, a far wall, the boss, and the exit door it guards. */
(function (root) {
"use strict";
const { DT, PH, clamp, sgn, Builder, Sim } = root.RustyPants;
const BOSSES = {
  mower:  { name: 'Mower Max', hp: 9, title: 'Megacorp Lawn Care Unit' },
  magnet: { name: 'The Junk King', hp: 16, title: 'Lord of the Scrapyard' },
  press:  { name: 'Foreman Press', hp: 14, title: 'Line Supervisor, Floor 4' },
  ceo:    { name: 'Chrome Dome', hp: 22, title: 'CEO of Megacorp' },
  harvester: { name: 'Harvester Hank', hp: 15, title: 'Megacorp Agri-Division', ai: 'mower' },
  yeti:   { name: 'Yeti-9000', hp: 26, title: 'Megacorp Arctic Security', ai: 'ceo' },
  kraken: { name: 'Admiral Kraken', hp: 20, title: 'Megacorp Navy (Not Retired)', ai: 'press' },
  stormblimp: { name: 'The Storm Baron', hp: 24, title: 'Megacorp Air Command', ai: 'magnet' },
  drill:  { name: 'Drill Sergeant', hp: 18, title: 'Megacorp Deep Excavation', ai: 'drill' },
  owl:    { name: 'Nocturna', hp: 24, title: 'Megacorp Night Watch', ai: 'owl' },
  knight: { name: 'Sir Rustalot', hp: 28, title: 'Last Knight of Castle Rustmoor', ai: 'knight' },
  sheriff: { name: 'Sheriff Sixgun', hp: 26, title: 'Fastest Draw in Dustbowl Gulch', ai: 'sheriff' },
  ghost:  { name: 'Count Flicker', hp: 22, title: 'Master of Hollow Manor', ai: 'ghost' },
  ring:   { name: 'Ringmaster Rex', hp: 24, title: 'Megacorp Entertainment Division', ai: 'ring' },
  bee:    { name: 'Queen Bzzz', hp: 22, title: 'Megacorp Pollination Unit', ai: 'bee' },
  angler: { name: 'The Angler', hp: 24, title: 'Lantern of the Deep', ai: 'angler' },
  golem:  { name: 'Magmaw', hp: 30, title: 'Heart of the Molten Core', ai: 'golem' },
  idol:   { name: 'The Drowned Idol', hp: 20, title: 'Keeper of the Sunken Temple', ai: 'idol' },
};

// the arena: w wide on flat ground from the cursor. o.girders: [[dx, dy, w]] places one-way girders inside it, o.springs: [dx]
Builder.prototype.bossArena = function (kind, w, o) {
  o = o || {};
  const ax0 = this.x, y = this.y;
  this.chains.push({ kind: 'block', closed: true, style: 'gate', gate: true, arena: true, pts: [[ax0 - 50, y - 900], [ax0, y - 900], [ax0, y + 4], [ax0 - 50, y + 4]] });
  for (const [dx, dy, gw] of o.girders || []) this.platform(dx, dy, gw);
  for (const dx of o.springs || []) this.spring(dx);
  this.flat(w);
  const ax1 = this.x;
  this.chains.push({ kind: 'block', closed: true, style: 'plate', pts: [[ax1, y - 1400], [ax1 + 120, y - 1400], [ax1 + 120, y + 4], [ax1, y + 4]] });
  this.foes.push({ k: kind, boss: true, x: ax0 + w * 0.68, y, ax0, ax1, ay: y });
  this.items.push({ k: 'door', x: ax1 - 150, y, needBoss: true });
  this.doorAt = { x: ax1 - 150, y };
  return this;
};

const SP = Sim.prototype;
SP.bossInit = function (f) {
  const B = BOSSES[f.k];
  if (f.homeX === undefined) { f.homeX = f.x; f.homeY = f.y; }
  const hardHp = this.hard ? Math.round(B.hp * 1.5) : B.hp;
  Object.assign(f, { hp: hardHp, max: hardHp, name: B.name, title: B.title, ai: B.ai || f.k, awake: false, st: 'idle', tt: 1.4, face: -1, vx: 0, vy: 0, open: false, hits: 0, x0: f.ax0, x1: f.ax1, r: 60 });
  if (f.ai === 'mower') { const big = f.k === 'harvester' || f.k === 'drill'; f.w = big ? 230 : 190; f.h = big ? 124 : 104; f.y = f.ay; }
  if (f.ai === 'magnet') { f.rail = f.ay - 560; f.my = f.rail + 90; f.x = (f.ax0 + f.ax1) / 2; f.drop = 1; f.st = 'track'; f.tt = 2.6; }
  if (f.ai === 'press') { f.x = (f.ax0 + f.ax1) / 2; f.hy = f.ay - 430; f.slams = 0; f.st = 'attack'; f.tt = 1.2; f.next = 0;
    f.hammers = [-1, 1].map(s => ({ x: f.x + s * 260, y: f.ay - 340, top: f.ay - 340, st: 'idle', tt: 0, tx: 0 })); f.vents = [0.25, 0.5, 0.75].map(u => ({ x: f.ax0 + (f.ax1 - f.ax0) * u, on: 0 })); }
  if (f.ai === 'ceo') { f.x = (f.ax0 + f.ax1) / 2; f.y = f.ay - 380; f.hy = f.y; f.st = 'fly'; f.tt = 3; f.shotT = 1.6; f.pounds = 0; }
  if (f.ai === 'drill') { f.y = f.ay - 64; f.rot = 0; f.cyc = 0; f.surf = 0; }
  if (f.ai === 'owl') { f.side = 1; f.x = f.ax1 - 230; f.y = f.ay - 470; f.st = 'perch'; f.tt = 1.6; f.shotT = 1; f.rings = []; f.n = 0; f.dark = 0; }
  if (f.ai === 'sheriff') { f.x = f.ax0 + (f.ax1 - f.ax0) * 0.7; f.y = f.ay; f.st = 'walk'; f.tt = 1.4; f.n = 0; f.drawDmg = 0; }
  if (f.ai === 'ghost') { f.x = (f.ax0 + f.ax1) / 2 + 300; f.y = f.ay - 260; f.st = 'drift'; f.tt = 4; f.shotT = 2; f.solid = 0; f.snuffT = 4; f.dark = 0.6; f.lamps = [0.18, 0.5, 0.82].map(u => ({ x: f.ax0 + (f.ax1 - f.ax0) * u, y: f.ay - 470, on: 0 })); }
  if (f.ai === 'ring') { f.x = (f.ax0 + f.ax1) / 2; f.y = f.ay - 300; f.st = 'seat'; f.shotT = 1.6; f.n = 0; f.tu = 0; f.tx = f.x; f.ty = f.ay - 520; f.dx = f.x; }
  if (f.ai === 'bee') { f.x = (f.ax0 + f.ax1) / 2; f.y = f.ay - 380; f.st = 'fly'; f.tt = 2.4; f.shotT = 1.6; f.n = 0; f.pods = [2, 2, 2]; }
  if (f.ai === 'angler') { f.x = (f.ax0 + f.ax1) / 2; f.y = f.ay - 280; f.st = 'swim'; f.tt = 2.6; f.shotT = 1.8; f.n = 0; f.dark = 1; f.lureHp = 2; }
  if (f.ai === 'golem') { f.gx = f.ax1 - 250; f.x = f.gx; f.y = f.ay - 330; f.st = 'idle'; f.tt = 1.6; f.n = 0; f.hands = [0, 1].map(i => ({ i, x: f.gx - 270 - i * 250, y: f.ay - 400 + i * 40, st: 'home', tt: 0, hp: 6, broke: false, flash: 0 })); }
  if (f.ai === 'idol') { f.cx = (f.ax0 + f.ax1) / 2; f.cy = f.ay - 380; f.x = f.cx; f.y = f.cy; f.st = 'wait'; f.tt = 1.6; f.seq = []; f.got = 0; f.lit = -1; f.spitT = 2.2; f.round = 0; f.jaw = 0; f.okT = 0; }
  if (f.ai === 'knight') { f.shield = 14; f.st = 'walk'; f.tt = 1.2; f.turn = 0; f.n = 0; f.x = f.ax0 + (f.ax1 - f.ax0) * 0.7; }
};
// back to the start of the fight (you died in the arena): full health, asleep until you step in again
SP.bossReset = function () {
  const f = this.boss; if (!f || f.dead || !f.awake) return;
  f.x = f.homeX; f.y = f.homeY; f.flash = 0; f.t = 0; this.bossInit(f);
  this.foes = this.foes.filter(m => !m.minion); this.junk.length = 0; this.waves.length = 0; this.bolts.length = 0;
};
// the circle shots can hit (null: nothing to hit right now)
SP.bossHit = function (f) {
  if (f.dead) return null;
  if (f.ai === 'mower') return { x: f.x, y: f.y - f.h / 2, r: f.h * 0.6 };
  if (f.ai === 'magnet') return { x: f.x, y: f.my, r: 50 };
  if (f.ai === 'press') return { x: f.x, y: f.hy, r: 80 };
  if (f.ai === 'ceo') return { x: f.x, y: f.y, r: 58 };
  if (f.ai === 'drill') return { x: f.x, y: Math.min(f.y, f.ay - 64), r: 80 };
  if (f.ai === 'owl') return { x: f.x, y: f.y, r: 58 };
  if (f.ai === 'knight') return { x: f.x, y: f.ay - 140, r: 90 };
  if (f.ai === 'golem') return { x: f.gx, y: f.ay - 330, r: 120 };
  if (f.ai === 'ghost' || f.ai === 'ring') return { x: f.x, y: f.y, r: 60 };
  if (f.ai === 'sheriff') return { x: f.x, y: f.ay - 110, r: 70 };
  if (f.ai === 'bee' || f.ai === 'angler') return { x: f.x, y: f.y, r: f.ai === 'bee' ? 56 : 110 };
  if (f.ai === 'idol') return { x: f.cx, y: f.cy, r: 160 };
  return null;
};
SP.bossShot = function (f, b, hx, hy) {
  const p = b.part;
  if (p && p.shield) return this.shieldHit(f, b.dmg, hx, hy);
  if (p && p.rune !== undefined) { if (f.st === 'answer') return this.idolRune(f, p.rune, hx, hy); }
  if (p && p.lamp !== undefined) return this.ghostLamp(f, p.lamp);
  if (p && p.target && p.weak) return this.ringTarget(f, p.target, hx, hy);
  if (p && p.pod !== undefined && p.weak) return this.beePod(f, p.pod, b.dmg, hx, hy);
  if (p && p.hand !== undefined && p.weak) return this.golemHand(f, f.hands[p.hand], b.dmg, hx, hy);
  if (p ? !p.weak : !f.open) { this.emit('ping', { x: hx, y: hy, a: Math.atan2(-b.vy, -b.vx) }); return; }
  this.bossDamage(f, b.dmg * (p && p.mult || 1), hx, hy, p && p.part);
};
SP.bossDamage = function (f, dmg, x, y, part) {
  if (f.dead) return;
  f.hp -= dmg; f.flash = 0.12;
  this.emit('bosshit', { x, y, foe: f.k, dmg: Math.round(dmg * 10) / 10, part, crit: part === 'visor' || part === 'eyeL' || part === 'eyeR' || part === 'vent' || part === 'core' });
  if (part && this[f.ai + 'Hurt']) this[f.ai + 'Hurt'](f, part, dmg);
  if (f.hp <= 0) {
    f.hp = 0; f.dead = true; f.open = false; this.stats.kills++; this.junk.length = 0; this.waves.length = 0; this.bolts.length = 0;
    for (const m of this.foes) if (m.minion && !m.dead) m.dead = true;
    const c = this.bossHit(f) || { x: f.x, y: f.y };
    this.emit('bossdown', { x: c.x, y: c.y, foe: f.k });
    for (let i = 0; i < 16; i++) this.items.push({ k: 'gear', x: c.x + (i % 8 - 3.5) * 30, y: f.ay - 60 - Math.floor(i / 8) * 40, got: false, ph: i, drop: true });
  }
};
// you came down on top of it: hurt it if it is open, otherwise just bounce off
SP.bossStomp = function (f, x, y) {
  this.bounce(980); this.P.vy = Math.min(this.P.vy, -760);
  if (f.open) { this.bossDamage(f, 3, x, y); this.bossRecover(f); } else this.emit('clang', { x, y });
};
// a stomp knocks it out of its open window: one big hit per opening (shots can keep chipping while it lasts)
SP.bossRecover = function (f) {
  f.open = false;
  if (f.ai === 'mower') { f.st = 'idle'; f.tt = 1.1; }
  else if (f.ai === 'magnet') f.st = 'rise';
  else if (f.ai === 'press') { f.st = 'attack'; f.tt = 1.0; }
  else if (f.ai === 'ceo') f.st = 'rise';
};
SP.bossStep = function (f, hb) {
  const P = this.P;
  if (f.dead) return;
  f.flash -= DT;
  // once it wakes, the arena entrance is your checkpoint: die and you are back inside, against a fresh boss
  if (!f.awake) { if (P.x > f.ax0 + 90 && this.state === 'play') { f.awake = true; this.spawn = { x: f.ax0 + 40, y: f.ay }; this.emit('bosswake', { foe: f.k, name: f.name }); } else return; }
  if (this.state !== 'play') return;
  const ph2 = f.hp <= f.max / 2;
  f.tt -= DT * (this.hard ? 1.25 : 1);   // (Rust Mode: everything comes round faster)
  if (f.ai === 'mower') this.mower(f, hb, ph2);
  else if (f.ai === 'magnet') this.magnet(f, hb, ph2);
  else if (f.ai === 'press') this.press(f, hb, ph2);
  else if (f.ai === 'ceo') this.ceo(f, hb, ph2);
  else if (f.ai === 'drill') this.drill(f, hb, ph2);
  else if (f.ai === 'owl') this.owl(f, hb, ph2);
  else if (f.ai === 'knight') this.knight(f, hb, ph2);
  else if (f.ai === 'golem') this.golem(f, hb, ph2);
  else if (f.ai === 'bee') this.bee(f, hb, ph2);
  else if (f.ai === 'ghost') this.ghost(f, hb, ph2);
  else if (f.ai === 'sheriff') this.sheriff(f, hb, ph2);
  else if (f.ai === 'ring') this.ring(f, hb, ph2);
  else if (f.ai === 'angler') this.angler(f, hb, ph2);
  else if (f.ai === 'idol') this.idol(f, hb, ph2);
  f.cue = this.bossCue(f);
};
// a body box: stomp from above, otherwise contact hurts (unless it is dazed and harmless)
SP.bossBox = function (f, hb, x0, y0, x1, y1, harmless) {
  const P = this.P, nx = clamp(hb.x, x0, x1), ny = clamp(hb.y, y0, y1);
  if (Math.hypot(hb.x - nx, hb.y - ny) >= hb.r) return;
  if (!P.g && P.vy > 0 && P.y < y0 + 12) this.bossStomp(f, P.x, y0);
  else if (!harmless) this.hurt(1, (x0 + x1) / 2, f.k);
  else { const side = sgn(P.x - (x0 + x1) / 2) || 1; if (P.g) { P.gs = side * 160 * sgn(this.frame(P.g).tx || 1); } else P.vx = side * 260; }
};

/* ---------------- Mower Max ---------------- */
SP.mower = function (f, hb, ph2) {
  const P = this.P, lo = f.ax0 + f.w / 2 + 6, hi = f.ax1 - f.w / 2 - 6, big = f.k === 'harvester' || f.k === 'drill';
  f.open = f.st === 'dazed';
  if (f.st === 'idle') {
    f.face = sgn(P.x - f.x) || f.face;
    if (f.tt <= 0) {
      f.st = 'rev'; f.tt = ph2 ? 0.45 : 0.7; this.emit('rev', { x: f.x, y: f.y });
      // the harvester spits hay bales out of its chute, arcing toward you
      if (big) for (let i = 0; i < (ph2 ? 3 : 2); i++) this.junk.push({ x: f.x - f.face * 40, y: f.y - f.h - 30, vx: clamp((P.x - f.x) * (0.55 + i * 0.3), -620, 620), vy: -760 - i * 90, r: 20, life: 6, bounced: 0, bale: f.k === 'harvester' });
    }
  }
  else if (f.st === 'rev') { if (f.tt <= 0) { f.st = 'charge'; f.vx = f.face * (ph2 ? 1150 : 880) * (big ? 1.1 : 1); } }
  else if (f.st === 'charge') {
    f.x += f.vx * DT;
    if (f.x <= lo || f.x >= hi) { f.x = clamp(f.x, lo, hi); f.st = 'dazed'; f.tt = ph2 ? 1.9 : 2.5; f.vx = 0; this.emit('crash', { x: f.x + f.face * f.w / 2, y: f.y - 40 }); }
  } else if (f.st === 'dazed') { if (f.tt <= 0) { if (ph2) { f.st = 'hop'; f.vx = clamp((P.x - f.x) * 1.1, -700, 700); f.vy = -1150; this.emit('hop', { x: f.x, y: f.y }); } else { f.st = 'idle'; f.tt = 1.0; } } }
  else if (f.st === 'hop') {
    f.vy += PH.G * DT; f.x = clamp(f.x + f.vx * DT, lo, hi); f.y += f.vy * DT;
    if (f.y >= f.ay) { f.y = f.ay; f.st = 'idle'; f.tt = 0.8; this.pound(f.x, f.ay); }
  }
  this.bossBox(f, hb, f.x - f.w / 2, f.y - f.h, f.x + f.w / 2, f.y, f.st === 'dazed');
};
/* ---------------- The Junk King ---------------- */
SP.magnet = function (f, hb, ph2) {
  const P = this.P, home = f.rail + 90;
  f.open = f.st === 'stuck';
  if (f.st === 'track') {
    const sp = ph2 ? 360 : 260; f.x += clamp(P.x - f.x, -sp * DT, sp * DT); f.x = clamp(f.x, f.ax0 + 90, f.ax1 - 90);
    f.my = home + Math.sin(f.t * 2) * 10;
    f.drop -= DT;
    if (f.drop <= 0) { f.drop = ph2 ? 0.75 : 1.1; for (let i = 0; i < (ph2 ? 2 : 1); i++) this.junk.push({ x: f.x + (i ? 30 : -10), y: f.my + 50, vx: (Math.random() - 0.5) * 160 + (i ? 120 : 0), vy: 0, r: 17, life: 6, bounced: 0, orb: f.k === 'stormblimp' }); this.emit('drop', { x: f.x, y: f.my }); }
    if (f.tt <= 0) { f.st = 'aim'; f.tt = 0.65; this.emit('aim', { x: f.x, y: f.my }); }
  } else if (f.st === 'aim') { if (f.tt <= 0) { f.st = 'dive'; f.vy = 300; } }
  else if (f.st === 'dive') {
    f.vy += 4000 * DT; f.my += f.vy * DT;
    if (f.my >= f.ay - 36) { f.my = f.ay - 36; f.st = 'stuck'; f.tt = ph2 ? 1.9 : 2.4; this.emit('slam', { x: f.x, y: f.ay }); if (ph2) this.pound(f.x, f.ay); }
  } else if (f.st === 'stuck') { if (f.tt <= 0) { f.st = 'rise'; } }
  else if (f.st === 'rise') { f.my -= 620 * DT; if (f.my <= home) { f.my = home; f.st = 'track'; f.tt = ph2 ? 2.0 : 2.6; } }
  this.bossBox(f, hb, f.x - 62, f.my - 36, f.x + 62, f.my + 36, f.st === 'stuck');
};
/* ---------------- Foreman Press ---------------- */
SP.press = function (f, hb, ph2) {
  const P = this.P, low = f.ay - 150, high = f.ay - 430;
  f.open = f.st === 'open';
  // the hammers: move over you, shake, slam, hold, lift
  for (const h of f.hammers) {
    h.tt -= DT;
    if (h.st === 'move') { h.x += (h.tx - h.x) * Math.min(1, DT * 7); if (h.tt <= 0) { h.st = 'shake'; h.tt = ph2 ? 0.3 : 0.45; } }
    else if (h.st === 'shake') { if (h.tt <= 0) { h.st = 'slam'; h.v = 0; } }
    else if (h.st === 'slam') { h.v += 6000 * DT; h.y += h.v * DT; if (h.y >= f.ay - 54) { h.y = f.ay - 54; h.st = 'hold'; h.tt = 0.45; this.emit('slam', { x: h.x, y: f.ay }); } }
    else if (h.st === 'hold') { if (h.tt <= 0) h.st = 'lift'; }
    else if (h.st === 'lift') { h.y -= 520 * DT; if (h.y <= h.top) { h.y = h.top; h.st = 'idle'; } }
    const danger = h.st === 'slam' || h.st === 'hold';
    if (danger && hb.x + hb.r > h.x - 60 && hb.x - hb.r < h.x + 60 && hb.y + hb.r > h.y && hb.y - hb.r < h.y + 54) this.hurt(1, h.x, 'press');
  }
  // steam vents in the floor (second half)
  for (const v of f.vents) { v.on = ph2 ? ((f.t * 0.5 + v.x * 0.001) % 1.6) : -1; if (v.on > 0 && v.on < 0.55 && Math.abs(hb.x - v.x) < hb.r + 16 && hb.y + hb.r > f.ay - 230) this.hurt(1, v.x, 'steam'); }
  if (f.st === 'attack') {
    f.y = f.hy; f.hy += (high - f.hy) * Math.min(1, DT * 3);
    if (f.tt <= 0) {
      const h = f.hammers[f.next % 2], o = f.hammers[(f.next + 1) % 2], quota = f.slams >= (ph2 ? 5 : 4);
      if (h.st === 'idle' && !quota) { h.st = 'move'; h.tt = 0.55; h.tx = clamp(P.x, f.ax0 + 70, f.ax1 - 70); if (Math.abs(h.tx - o.x) < 130) h.tx = clamp(h.tx + sgn(h.tx - o.x || 1) * 130, f.ax0 + 70, f.ax1 - 70); f.next++; f.slams++; }
      f.tt = ph2 ? 0.85 : 1.25;
      if (quota && f.hammers.every(q => q.st === 'idle' || q.st === 'lift')) { f.st = 'lower'; f.slams = 0; this.emit('lower', { x: f.x, y: f.hy }); }
    }
  } else if (f.st === 'lower') { f.hy += (low - f.hy) * Math.min(1, DT * 4); if (Math.abs(f.hy - low) < 3) { f.st = 'open'; f.tt = ph2 ? 2.2 : 2.8; } }
  else if (f.st === 'open') { f.x += clamp(P.x - f.x, -60 * DT, 60 * DT); f.x = clamp(f.x, f.ax0 + 160, f.ax1 - 160); if (f.tt <= 0) { f.st = 'attack'; f.tt = 1.0; } }
  this.bossBox(f, hb, f.x - 100, f.hy - 60, f.x + 100, f.hy + 60, f.st === 'open');
};
/* ---------------- Chrome Dome ---------------- */
SP.ceo = function (f, hb, ph2) {
  const P = this.P, cx = (f.ax0 + f.ax1) / 2, half = (f.ax1 - f.ax0) / 2 - 160, top = f.ay - 380;
  f.open = f.st === 'stunned';
  if (f.st === 'fly') {
    const sp = ph2 ? 1.25 : 0.85, tx = cx + Math.sin(f.t * sp) * half, ty = top + Math.sin(f.t * sp * 2) * 60;
    f.x += (tx - f.x) * Math.min(1, DT * 2.2); f.y += (ty - f.y) * Math.min(1, DT * 2.2);
    f.shotT -= DT;
    if (f.shotT <= 0) {
      f.shotT = ph2 ? 1.1 : 1.6; const a = Math.atan2(P.y - 10 - f.y, P.x - f.x), n = ph2 ? 5 : 3;
      const snow = f.k === 'yeti', v = snow ? 760 : 900;
      for (let i = 0; i < n; i++) { const aa = a + (i - (n - 1) / 2) * (snow ? 0.18 : 0.13); this.bolts.push({ x: f.x + Math.cos(aa) * 50, y: f.y + Math.sin(aa) * 50, vx: Math.cos(aa) * v, vy: Math.sin(aa) * v, life: 1.8, px: f.x, py: f.y, snow }); }
      this.emit('laser', { x: f.x, y: f.y, a });
    }
    if (f.tt <= 0) {
      const minions = this.foes.filter(m => m.minion && !m.dead).length;
      if (minions < 2 && Math.random() < 0.4) { f.st = 'summon'; f.tt = 0.9; }
      else { f.st = 'hover'; f.tt = 0.75; f.pounds = ph2 ? 2 : 1; }
    }
  } else if (f.st === 'summon') {
    if (f.tt <= 0) { for (const s of [-1, 1]) { const d = this.mkFoe({ k: 'drone', x: f.x + s * 90, y: f.y + 40, minion: true }); d.hx = clamp(f.x + s * 260, f.ax0 + 100, f.ax1 - 100); d.hy = top + 120; d.cd = 1.2; this.foes.push(d); } this.emit('summon', { x: f.x, y: f.y }); f.st = 'fly'; f.tt = 3.2; }
  } else if (f.st === 'hover') {
    f.x += (clamp(P.x, f.ax0 + 80, f.ax1 - 80) - f.x) * Math.min(1, DT * 5); f.y += (top - f.y) * Math.min(1, DT * 4);
    if (f.tt <= 0) { f.st = 'drop'; f.vy = 200; this.emit('aim', { x: f.x, y: f.y }); }
  } else if (f.st === 'drop') {
    f.vy += 4200 * DT; f.y += f.vy * DT;
    if (f.y >= f.ay - 58) { f.y = f.ay - 58; this.pound(f.x, f.ay); f.pounds--; if (f.pounds > 0) { f.st = 'bounce'; f.vy = -900; } else { f.st = 'stunned'; f.tt = ph2 ? 2.0 : 2.6; } }
  } else if (f.st === 'bounce') { f.vy += 2400 * DT; f.y += f.vy * DT; f.x += (P.x - f.x) * Math.min(1, DT * 3); if (f.vy > 0 && f.y < top + 200) { f.st = 'drop'; } }
  else if (f.st === 'stunned') { if (f.tt <= 0) { f.st = 'rise'; } }
  else if (f.st === 'rise') { f.y -= 520 * DT; if (f.y <= top) { f.st = 'fly'; f.tt = ph2 ? 2.6 : 3.4; } }
  this.bossBox(f, hb, f.x - 58, f.y - 50, f.x + 58, f.y + 50, f.st === 'stunned');
};
/* ---------------- weak points ----------------
   A boss is a set of circles. Armoured ones ping your shots off; weak ones take damage, some only at the right moment.
   A part: { x, y, r, part, weak, mult (damage multiplier), shield (soaks shots until it breaks),
             surf (on the surface facing you, like an eye: a shot that crosses it hits it, even inside the body circle) } */
SP.bossParts = function (f) {
  if (f.dead) return [];
  if (f.ai === 'drill') return this.drillParts(f);
  if (f.ai === 'owl') return this.owlParts(f);
  if (f.ai === 'knight') return this.knightParts(f);
  if (f.ai === 'golem') return this.golemParts(f);
  if (f.ai === 'bee') return this.beeParts(f);
  if (f.ai === 'ghost') return this.ghostParts(f);
  if (f.ai === 'sheriff') return this.sheriffParts(f);
  if (f.ai === 'ring') return this.ringParts(f);
  if (f.ai === 'angler') return this.anglerParts(f);
  if (f.ai === 'idol') return this.idolParts(f);
  const c = this.bossHit(f); return c ? [Object.assign({ part: 'body', weak: f.open }, c)] : [];
};
// the part to hit out of those that pass a test: a weak one if there is one
SP.bossPick = function (f, test) {
  let best = null;
  for (const p of this.bossParts(f)) if (test(p)) { if (p.weak) return p; if (!best) best = p; }
  return best;
};
// what a boss shouts at you while a weak point is open (drawn over its head)
SP.bossCue = function (f) {
  if (f.ai === 'drill') return f.st === 'vent' ? 'SHOOT THE VENT ON ITS BACK!' : f.st === 'stuck' ? 'THE VENT! SHOOT IT, OR STOMP IT!' : '';
  if (f.ai === 'owl') return f.st === 'screech' ? 'SHOOT HER EYES!' : f.st === 'down' ? 'SHE IS DOWN: STOMP HER!' : '';
  if (f.ai === 'knight') return f.st === 'stuck' ? 'HIS VISOR IS UP: HIT HIM IN THE EYE!' : f.st === 'daze' ? 'GET ROUND THE BACK: HIT THE CORE!' : '';
  if (f.ai === 'sheriff') return f.st === 'draw' ? 'DRAW! SHOOT HIS STAR!' : f.st === 'reel' ? 'HE IS REELING: STOMP HIM!' : f.st === 'crash' ? 'THE HORSE’S BOILER!' : f.st === 'standoff' ? '…' : '';
  if (f.ai === 'ghost') return f.open ? 'CAUGHT IN THE LIGHT: SHOOT HIS HEART!' : f.lamps.every(l => l.on <= 0) ? 'SHOOT A LAMP TO LIGHT IT!' : '';
  if (f.ai === 'ring') return f.st === 'dunked' ? 'DUNKED! HIT THE DOME!' : f.st === 'seat' ? 'HIT THE BULLSEYE!' : '';
  if (f.ai === 'bee') return f.st === 'sip' ? 'SHE IS DRINKING: BURST THE HONEY PODS!' : f.st === 'stuck' ? 'STUCK IN HONEY: STOMP HER!' : '';
  if (f.ai === 'angler') return f.st === 'charge' ? 'THE LURE IS LIT: SHOOT IT!' : f.st === 'dazzle' ? 'DAZZLED: SHOOT DOWN ITS THROAT!' : f.st === 'eyes' ? 'IT IS COMING: JUMP!' : '';
  if (f.ai === 'golem') return f.st === 'open' ? 'HIS CHEST IS OPEN: SHOOT THE CORE!' : f.hands.some(h => h.st === 'stuck' && !h.broke) ? 'CRACK THE CRYSTAL ON THE FIST!' : '';
  if (f.ai === 'idol') return f.st === 'answer' ? 'SHOOT THE RUNES IN THE SAME ORDER! (' + f.got + '/' + f.seq.length + ')' + (f.strikes ? '  ✗'.repeat(f.strikes) : '') : f.st === 'show' ? 'WATCH THE RUNES...' : f.st === 'open' ? 'THE GEM IN ITS MOUTH!' : '';
  return '';
};
// shoved out of the way by a big body that is not attacking right now
SP.shove = function (x) { const P = this.P, side = sgn(P.x - x) || 1; if (P.g) P.gs = side * 220 * sgn(this.frame(P.g).tx || 1); else P.vx = side * 320; };

/* ---------------- Drill Sergeant ----------------
   Charges you, or burrows and bursts up out of the floor under you. Armoured all over, except the cooling vent on its
   back: that only opens while the drill is overheated (after it rams a wall, or when it is stuck nose-down in the floor).
   f.y is the drill's middle; f.rot turns it (nose up out of the floor, nose down into it). */
SP.drillXY = function (f, lx, ly) { const c = Math.cos(f.rot || 0), s = Math.sin(f.rot || 0), x = lx * f.face; return { x: f.x + x * c - ly * s, y: f.y + x * s + ly * c }; };
SP.drillParts = function (f) {
  if (f.st === 'under' || f.st === 'warn' || (f.st === 'sink' && f.y > f.ay + 30)) return [];
  const hot = f.st === 'vent' || f.st === 'stuck', v = this.drillXY(f, -108, -8), n = this.drillXY(f, 122, 0), b = this.drillXY(f, -8, -18);
  return [{ x: v.x, y: v.y, r: 28, part: 'vent', weak: hot }, { x: n.x, y: n.y, r: 42, part: 'drill', weak: false }, { x: b.x, y: b.y, r: 84, part: 'body', weak: false }];
};
SP.drill = function (f, hb, ph2) {
  const P = this.P, lo = f.ax0 + 130, hi = f.ax1 - 180, G0 = f.ay - 64;
  f.open = f.st === 'vent' || f.st === 'stuck';
  if (f.st === 'idle') {
    f.face = sgn(P.x - f.x) || f.face; f.rot = 0; f.y = G0;
    if (f.tt <= 0) {
      f.cyc = (f.cyc || 0) + 1;
      if (f.cyc % 2) { f.st = 'rev'; f.tt = ph2 ? 0.45 : 0.7; this.emit('rev', { x: f.x, y: f.y }); }
      else { f.st = 'sink'; f.surf = ph2 ? 2 : 1; this.emit('dig', { x: f.x, y: f.ay }); }
    }
  } else if (f.st === 'rev') { if (f.tt <= 0) { f.st = 'charge'; f.vx = f.face * (ph2 ? 1150 : 900); } }
  else if (f.st === 'charge') {
    f.x += f.vx * DT;
    if (f.x <= lo || f.x >= hi) {
      f.x = clamp(f.x, lo, hi); f.st = 'vent'; f.tt = ph2 ? 1.9 : 2.5; f.vx = 0;
      this.emit('crash', { x: f.x + f.face * 160, y: f.y }); const v = this.drillXY(f, -108, -8); this.emit('vent', { x: v.x, y: v.y, dir: -f.face });
      // the whole mine shakes: rocks come down from the roof (their shadows show where)
      for (let i = 0; i < (ph2 ? 5 : 3); i++) this.junk.push({ x: f.ax0 + 150 + this.rnd() * (f.ax1 - f.ax0 - 300), y: f.ay - 820 - i * 140, vx: 0, vy: 0, r: 18, life: 6, bounced: 0, rock: true });
    }
  } else if (f.st === 'vent') { if (f.tt <= 0) { f.st = 'idle'; f.tt = 0.8; } }
  else if (f.st === 'sink') { f.y += 280 * DT; if (f.y >= f.ay + 110) { f.st = 'under'; f.rot = 0; f.tt = ph2 ? 1.2 : 1.7; } }
  else if (f.st === 'under') {
    // a ridge of churned-up dirt chases you along the floor
    const sp = ph2 ? 560 : 400; f.x = clamp(f.x + clamp(P.x - f.x, -sp * DT, sp * DT), lo, hi);
    if (f.tt <= 0) { f.st = 'warn'; f.tt = ph2 ? 0.45 : 0.6; this.emit('rumble', { x: f.x, y: f.ay }); }
  } else if (f.st === 'warn') {
    if (f.tt <= 0) {
      f.st = 'erupt'; f.y = f.ay + 40; f.rot = -f.face * Math.PI / 2; f.vy = -1500; this.emit('erupt', { x: f.x, y: f.ay });
      for (let i = 0; i < 6; i++) this.junk.push({ x: f.x + (i - 2.5) * 22, y: f.ay - 30, vx: (i - 2.5) * 170, vy: -650 - this.rnd() * 350, r: 14, life: 5, bounced: 0, rock: true });
      if (Math.abs(P.x - f.x) < 100 && P.y > f.ay - 280) this.hurt(1, f.x, 'drill');
    }
  } else if (f.st === 'erupt') {
    // nose up on the way out, rolling over at the top to come back down nose first
    f.vy += PH.G * DT; f.y += f.vy * DT;
    const tgt = f.vy < 0 ? -f.face * Math.PI / 2 : f.face * Math.PI / 2; f.rot += (tgt - f.rot) * Math.min(1, DT * (f.vy < 0 ? 1.5 : 8));
    if (f.vy > 0 && f.y >= f.ay - 122) {
      f.y = f.ay - 122; f.rot = f.face * Math.PI / 2; this.pound(f.x, f.ay); this.emit('slam', { x: f.x, y: f.ay });
      if (--f.surf > 0) f.st = 'sink'; else { f.st = 'stuck'; f.tt = ph2 ? 2.0 : 2.6; }
    }
  } else if (f.st === 'stuck') { if (f.tt <= 0) { f.st = 'pull'; f.tt = 0.7; this.emit('rev', { x: f.x, y: f.y }); } }
  else if (f.st === 'pull') { const k = Math.min(1, DT * 6); f.rot += (0 - f.rot) * k; f.y += (G0 - f.y) * k; if (f.tt <= 0) { f.rot = 0; f.y = G0; f.st = 'idle'; f.tt = 0.9; } }
  // touching it: land on the hot vent to hurt it, bounce off the armour, and the drill (or a charge) hurts
  const soft = f.st === 'vent' || f.st === 'stuck' || f.st === 'pull';
  for (const p of this.drillParts(f)) {
    if (Math.hypot(hb.x - p.x, hb.y - p.y) >= hb.r + p.r * 0.9) continue;
    if (!P.g && P.vy > 0 && P.y < p.y - p.r * 0.3) {
      this.bounce(980); P.vy = Math.min(P.vy, -760);
      if (p.part === 'vent' && p.weak) { this.bossDamage(f, 3, p.x, p.y - p.r, 'vent'); f.tt = Math.min(f.tt, 0.3); } else this.emit('clang', { x: p.x, y: p.y - p.r });
      break;
    }
    if (!soft || (p.part === 'drill' && f.st === 'vent')) { this.hurt(1, p.x, 'drill'); break; }
    this.shove(p.x); break;
  }
};

/* ---------------- Nocturna ----------------
   Sits up in the dark on one of two perches, throwing fans of steel feathers, and swoops across through where you
   stand. Every so often she screeches: wings wide, eyes blazing. That is the only time the eyes can be hurt, and
   enough hits in one screech blinds her: she drops to the floor, wide open (stomp her). In her second half she puts
   the lights out and swoops twice in a row. */
SP.owlParts = function (f) {
  const scr = f.st === 'screech', down = f.st === 'down', out = [];
  for (const s of [-1, 1]) out.push({ x: f.x + s * 22, y: f.y - 26, r: scr ? 22 : 15, part: s < 0 ? 'eyeL' : 'eyeR', weak: scr || down, surf: true });
  out.push({ x: f.x, y: f.y + 8, r: 58, part: 'body', weak: down });
  return out;
};
SP.owl = function (f, hb, ph2) {
  const P = this.P, perch = [f.ax0 + 230, f.ax1 - 230], py = f.ay - 470;
  f.open = f.st === 'down';
  f.dark = ph2 ? Math.min(1, (f.dark || 0) + DT * 0.4) : 0;
  if (f.st === 'perch') {
    f.x += (perch[f.side] - f.x) * Math.min(1, DT * 4); f.y += (py - f.y) * Math.min(1, DT * 4);
    f.shotT -= DT;
    if (f.shotT <= 0) {
      f.shotT = ph2 ? 1.0 : 1.4; const a = Math.atan2(P.y - 10 - f.y, P.x - f.x), n = ph2 ? 5 : 3;
      for (let i = 0; i < n; i++) { const aa = a + (i - (n - 1) / 2) * 0.16; this.bolts.push({ x: f.x + Math.cos(aa) * 50, y: f.y + Math.sin(aa) * 50, vx: Math.cos(aa) * 720, vy: Math.sin(aa) * 720, life: 2, px: f.x, py: f.y, feather: true }); }
      this.emit('feathers', { x: f.x, y: f.y });
    }
    if (f.tt <= 0) {
      f.n++;
      if (f.n % (ph2 ? 2 : 3) === 0) { f.st = 'screech'; f.tt = ph2 ? 1.6 : 2.0; f.eyeDmg = 0; f.ring = 0; this.emit('screech', { x: f.x, y: f.y }); }
      else { f.st = 'aim'; f.tt = 0.6; f.swoops = ph2 ? 2 : 1; this.emit('glint', { x: f.x, y: f.y - 26 }); }
    }
  } else if (f.st === 'aim') {
    if (f.tt <= 0) { f.st = 'swoop'; f.u = 0; f.sx = f.x; f.sy = f.y; f.tx = perch[1 - f.side]; f.low = clamp(P.y - 30, py + 160, f.ay - 70); this.emit('swoop', { x: f.x, y: f.y }); }
  } else if (f.st === 'swoop') {
    // across to the other perch, dipping down through where you stood
    f.u += DT / (ph2 ? 1.05 : 1.3); const u = Math.min(1, f.u);
    f.x = f.sx + (f.tx - f.sx) * u; f.y = f.sy + (f.low - f.sy) * Math.sin(u * Math.PI);
    if (u >= 1) { f.side = 1 - f.side; if (--f.swoops > 0) { f.st = 'aim'; f.tt = 0.35; } else { f.st = 'perch'; f.tt = ph2 ? 1.6 : 2.2; f.shotT = 0.7; } }
  } else if (f.st === 'screech') {
    f.ring -= DT; if (f.ring <= 0) { f.ring = 0.55; f.rings.push({ r: 40, hit: false }); }
    if (f.tt <= 0) { f.st = 'perch'; f.tt = 2.0; f.shotT = 0.5; }
  } else if (f.st === 'fall') {
    f.vy += PH.G * DT; f.y += f.vy * DT;
    if (f.y >= f.ay - 70) { f.y = f.ay - 70; f.st = 'down'; f.tt = ph2 ? 2.4 : 3.0; this.emit('slam', { x: f.x, y: f.ay }); }
  } else if (f.st === 'down') { if (f.tt <= 0) { f.st = 'rise'; this.emit('swoop', { x: f.x, y: f.y }); } }
  else if (f.st === 'rise') { f.y -= 520 * DT; f.x += (perch[f.side] - f.x) * Math.min(1, DT * 2); if (f.y <= py) { f.y = py; f.st = 'perch'; f.tt = 1.8; f.shotT = 0.8; } }
  // the screech: rings of sound that shove you away (they do not hurt)
  for (const r of f.rings) {
    r.r += 650 * DT; const d = Math.hypot(P.x - f.x, P.y - 20 - f.y);
    if (!r.hit && Math.abs(d - r.r) < 30) { r.hit = true; const a = Math.atan2(P.y - 20 - f.y, P.x - f.x); if (P.g) P.gs += Math.cos(a) * 420 * sgn(this.frame(P.g).tx || 1); else { P.vx += Math.cos(a) * 420; P.vy += Math.sin(a) * 220; } }
  }
  f.rings = f.rings.filter(r => r.r < 1100);
  // contact
  const near = Math.hypot(hb.x - f.x, hb.y - (f.y + 8)) < hb.r + 54;
  if (near && f.st === 'down') {
    if (!P.g && P.vy > 0 && P.y < f.y - 20) { this.bounce(980); P.vy = Math.min(P.vy, -760); this.bossDamage(f, 3, f.x, f.y - 50, 'body'); f.tt = Math.min(f.tt, 0.25); }
    else this.shove(f.x);
  } else if (near && f.st !== 'fall' && f.st !== 'rise') this.hurt(1, f.x, 'owl');
};
SP.owlHurt = function (f, part, dmg) {
  if (f.st !== 'screech' || !/^eye/.test(part)) return;
  f.eyeDmg += dmg;
  if (f.eyeDmg >= 2.5) { f.st = 'fall'; f.vy = -200; f.rings.length = 0; this.emit('blind', { x: f.x, y: f.y }); }
};

/* ---------------- Sir Rustalot ----------------
   A walking suit of armour with a tower shield and a greatsword. The shield soaks up shots from the front (enough of
   them break it, and that makes him angry). He sweeps low (jump it), chops overhead (his sword sticks in the floor and
   his visor flies up: shoot the eye, or stomp his helm), and charges with the shield (he rams the wall and stands
   dazed with the power core on his back open). He turns round slowly: get behind him and the core is always fair game. */
SP.knightXY = function (f, lx, ly) { return { x: f.x + lx * f.face, y: f.ay + ly }; };
SP.knightParts = function (f) {
  const out = [], head = this.knightXY(f, 6, -238), core = this.knightXY(f, -78, -150);
  out.push(Object.assign(head, { r: 30, part: 'visor', weak: f.st === 'stuck', mult: 1.5 }));
  if (f.shield > 0) out.push(Object.assign(this.knightXY(f, 70, -122), { r: 62, part: 'shield', weak: false, shield: true }));
  out.push(Object.assign(core, { r: 24, part: 'core', weak: true }));
  out.push({ x: f.x, y: f.ay - 130, r: 80, part: 'body', weak: false });
  return out;
};
SP.knight = function (f, hb, ph2) {
  const P = this.P, lo = f.ax0 + 130, hi = f.ax1 - 130, mad = ph2 || f.shield <= 0, dx = P.x - f.x, ad = Math.abs(dx);
  f.open = f.st === 'stuck' || f.st === 'daze';
  if (f.st === 'walk') {
    // he turns to face you, but slowly: dash past him and his back is open for a moment
    if (sgn(dx) !== f.face && ad > 20) { f.turn += DT; if (f.turn > (mad ? 0.45 : 0.75)) { f.face = -f.face; f.turn = 0; this.emit('turn', { x: f.x, y: f.ay }); } } else f.turn = 0;
    if (ad > 170 && sgn(dx) === f.face) { f.x = clamp(f.x + f.face * (mad ? 220 : 150) * DT, lo, hi); f.stride = (f.stride || 0) + DT; }
    if (f.tt <= 0 && sgn(dx) === f.face) {
      f.n++;
      // up close he sweeps, but never more than twice running: then comes the chop (stand right in against him and it
      // goes clean over your head)
      if (ad < 300 && (f.sweeps || 0) < 2) { f.st = 'windup'; f.tt = mad ? 0.42 : 0.6; f.sweeps = (f.sweeps || 0) + 1; }
      else if (ad > 560 && f.n % 2) { f.st = 'crouch'; f.tt = 0.55; }
      else { f.st = 'raise'; f.tt = mad ? 0.55 : 0.8; f.sweeps = 0; }
      this.emit('aim', { x: f.x, y: f.ay - 200 });
    }
  } else if (f.st === 'windup') { if (f.tt <= 0) { f.st = 'sweep'; f.tt = 0.24; this.emit('swish', { x: f.x, y: f.ay - 40 }); } }
  else if (f.st === 'sweep') {
    // a low sweep along the floor in front of him: jump it
    if (P.y + PH.R > f.ay - 70 && dx * f.face > 0 && ad < 340) this.hurt(1, f.x, 'knight');
    if (f.tt <= 0) { f.st = 'recover'; f.tt = 0.55; if (mad) for (const d of [f.face]) this.waves.push({ x: f.x + d * 200, y: f.ay, dir: d, life: 1.2, fire: true }); }
  } else if (f.st === 'raise') { if (f.tt <= 0) { f.st = 'strike'; f.tt = 0.12; } }
  else if (f.st === 'strike') {
    const sx = f.x + f.face * 210;
    if (Math.abs(P.x - sx) < 110 && P.y > f.ay - 330) this.hurt(1, sx, 'knight');
    if (f.tt <= 0) {
      this.pound(sx, f.ay); if (mad) for (const w of this.waves.slice(-2)) w.fire = true;
      this.emit('slam', { x: sx, y: f.ay }); f.st = 'stuck'; f.tt = mad ? 1.9 : 2.4; this.emit('visor', { x: f.x + f.face * 6, y: f.ay - 238 });
    }
  } else if (f.st === 'stuck') { if (f.tt <= 0) { f.st = 'recover'; f.tt = 0.6; this.emit('turn', { x: f.x, y: f.ay }); } }
  else if (f.st === 'crouch') { if (f.tt <= 0) { f.st = 'bash'; f.vx = f.face * (mad ? 1000 : 820); this.emit('rev', { x: f.x, y: f.ay }); } }
  else if (f.st === 'bash') {
    f.x += f.vx * DT;
    if (f.x <= lo || f.x >= hi) { f.x = clamp(f.x, lo, hi); f.st = 'daze'; f.tt = mad ? 1.5 : 1.9; this.emit('crash', { x: f.x + f.face * 90, y: f.ay - 120 }); }
  } else if (f.st === 'daze' || f.st === 'recover') { if (f.tt <= 0) { f.st = 'walk'; f.tt = mad ? 0.7 : 1.1; } }
  // he is a wall of iron: you can land on his helm (that hurts him only while the visor is up), and bumping into
  // him shoves you off (it hurts while he is swinging or charging)
  const bx0 = f.x - 64, bx1 = f.x + 64, by0 = f.ay - 272;
  if (hb.x + hb.r > bx0 && hb.x - hb.r < bx1 && hb.y + hb.r > by0) {
    if (!P.g && P.vy > 0 && P.y < by0 + 24) {
      this.bounce(980); P.vy = Math.min(P.vy, -800);
      if (f.st === 'stuck') { this.bossDamage(f, 3, f.x, by0, 'visor'); f.tt = Math.min(f.tt, 0.25); } else this.emit('clang', { x: f.x, y: by0 });
    } else if (f.st === 'bash' || f.st === 'sweep' || f.st === 'strike') this.hurt(1, f.x, 'knight');
    else this.shove(f.x);
  }
};
// a shot into his shield: it dents, and enough of them break it
SP.shieldHit = function (f, dmg, x, y) {
  f.shield = Math.max(0, f.shield - dmg); f.flashS = 0.1;
  if (f.shield <= 0) { this.emit('shieldbreak', { x, y }); f.st = 'recover'; f.tt = 0.9; }
  else this.emit('shieldhit', { x, y });
};
/* ---------------- Magmaw ----------------
   A lava golem, waist-deep at the far end of the arena. His fists do the work: one hunts you from above and slams
   down (it sticks in the floor for a moment, cooling, and the crystal on its back is soft then), or sweeps low along
   the floor (jump it). Every so often he roars and lava rains from the roof. Crack both crystals and his chest plate
   falls away: the core is open for a few seconds. Then he grows new crystals and it starts again. */
SP.golemParts = function (f) {
  const out = [], open = f.st === 'open';
  for (const h of f.hands) {
    if (h.broke) continue;
    out.push({ x: h.x, y: h.y - 40, r: 20, part: 'crystal', weak: h.st === 'stuck', hand: h.i, surf: true });
    out.push({ x: h.x, y: h.y, r: 50, part: 'fist', weak: false });
  }
  out.push({ x: f.gx, y: f.ay - 330, r: open ? 48 : 30, part: 'core', weak: open, surf: open });
  out.push({ x: f.gx, y: f.ay - 480, r: 62, part: 'head', weak: false });
  out.push({ x: f.gx, y: f.ay - 300, r: 125, part: 'body', weak: false });
  return out;
};
SP.golemHand = function (f, h, dmg, x, y) {
  h.hp -= dmg; h.flash = 0.1;
  if (h.hp > 0) return this.emit('crystalhit', { x, y });
  h.broke = true; h.st = 'broken'; this.emit('crystalbreak', { x, y });
  if (f.hands.every(q => q.broke)) { f.st = 'open'; f.tt = f.hp <= f.max / 2 ? 3.4 : 4.2; this.emit('chestopen', { x: f.gx, y: f.ay - 330 }); }
};
SP.golem = function (f, hb, ph2) {
  const P = this.P, lo = f.ax0 + 110, hi = f.gx - 210;
  f.open = f.st === 'open';
  for (const h of f.hands) {
    h.tt -= DT; h.flash -= DT;
    const hx = f.gx - 270 - h.i * 250, hy = f.ay - 400 + h.i * 40;
    if (h.broke) { h.y = Math.min(f.ay - 50, h.y + 700 * DT); continue; }   // the crystal gone, the fist lies where it fell
    if (h.st === 'home') { h.x += (hx - h.x) * Math.min(1, DT * 3); h.y += (hy + Math.sin(f.t * 2 + h.i * 2) * 12 - h.y) * Math.min(1, DT * 3); }
    else if (h.st === 'track') { h.x += (clamp(P.x, lo, hi) - h.x) * Math.min(1, DT * 5); h.y += (f.ay - 440 - h.y) * Math.min(1, DT * 5); if (h.tt <= 0) { h.st = 'drop'; h.v = 0; } }
    else if (h.st === 'drop') {
      h.v += 5200 * DT; h.y += h.v * DT;
      if (h.y >= f.ay - 50) { h.y = f.ay - 50; h.st = 'stuck'; h.tt = ph2 ? 1.7 : 2.2; this.pound(h.x, f.ay); if (ph2) for (const w of this.waves.slice(-2)) w.fire = true; this.emit('slam', { x: h.x, y: f.ay }); }
    } else if (h.st === 'stuck') { if (h.tt <= 0) h.st = 'lift'; }
    else if (h.st === 'lift') { h.y -= 700 * DT; h.x += (hx - h.x) * Math.min(1, DT * 2); if (h.y <= hy) h.st = 'home'; }
    else if (h.st === 'reach') { h.x += (lo - h.x) * Math.min(1, DT * 4); h.y += (f.ay - 50 - h.y) * Math.min(1, DT * 4); if (h.tt <= 0) { h.st = 'sweep'; this.emit('swish', { x: h.x, y: f.ay }); } }
    else if (h.st === 'sweep') { h.x += (ph2 ? 1100 : 850) * DT; h.y = f.ay - 50; if (h.x >= hi) h.st = 'lift'; }
    // touching a fist: land on a stuck one to crack its crystal; moving ones hurt
    if (Math.hypot(hb.x - h.x, hb.y - h.y) < hb.r + 50) {
      if (h.st === 'stuck' && !P.g && P.vy > 0 && P.y < h.y - 30) { this.bounce(980); P.vy = Math.min(P.vy, -760); this.golemHand(f, h, 3, h.x, h.y - 40); }
      else if (h.st === 'drop' || h.st === 'sweep' || h.st === 'reach') this.hurt(1, h.x, 'golem');
      else this.shove(h.x);
    }
  }
  if (f.st === 'idle') {
    if (f.tt <= 0) {
      const free = f.hands.filter(h => !h.broke && h.st === 'home');
      if (!free.length) f.tt = 0.3;
      else {
        f.n++;
        if (f.n % 4 === 0) {
          f.st = 'roar'; f.tt = 1.3; this.emit('roar', { x: f.gx, y: f.ay - 480 });
          for (let i = 0; i < (ph2 ? 7 : 5); i++) this.junk.push({ x: lo + this.rnd() * (hi - lo), y: f.ay - 900 - i * 130, vx: 0, vy: 0, r: 16, life: 6, bounced: 0, lava: true });
        } else {
          const h = free[f.n % free.length];
          if (f.n % 3 === 2) { h.st = 'reach'; h.tt = ph2 ? 0.7 : 0.9; } else { h.st = 'track'; h.tt = ph2 ? 0.7 : 0.95; }
          this.emit('aim', { x: h.x, y: h.y }); f.tt = ph2 ? 1.9 : 2.5;
        }
      }
    }
  } else if (f.st === 'roar') { if (f.tt <= 0) { f.st = 'idle'; f.tt = 0.8; } }
  else if (f.st === 'open') { if (f.tt <= 0) { f.st = 'regrow'; f.tt = 1.4; this.emit('regrow', { x: f.gx, y: f.ay - 330 }); } }
  else if (f.st === 'regrow') { if (f.tt <= 0) { for (const h of f.hands) { h.broke = false; h.hp = ph2 ? 5 : 6; h.st = 'lift'; } f.st = 'idle'; f.tt = 1.2; } }
  // his body is lava: keep off it
  if (hb.x + hb.r > f.gx - 150 && hb.y > f.ay - 560) { this.hurt(1, f.gx, 'golem'); P.vx = -420; if (P.g) P.gs = -300 * sgn(this.frame(P.g).tx || 1); }
};

/* ---------------- The Drowned Idol ----------------
   A great stone face in the temple wall with three rune eyes. It shows you an order (each rune flares in turn, with a
   note of its own), then gives you a few seconds to shoot them back in that order. Get it right and its jaw drops: the
   gem in its mouth is soft. Get it wrong (or too slow) and the roof comes down. All the while it spits water at you. */
const RUNES = [[-85, -34], [85, -34], [0, -136]];   // (the face is drawn at 0.85 scale)
root.RUNE_XY = RUNES;
SP.idolParts = function (f) {
  const out = RUNES.map(([dx, dy], i) => ({ x: f.cx + dx, y: f.cy + dy, r: 36, part: 'rune', rune: i, weak: f.st === 'answer', surf: true }));
  if (f.st === 'open') out.push({ x: f.cx, y: f.cy + 102, r: 30, part: 'gem', weak: true, surf: true });
  return out;
};
SP.idolRune = function (f, i, x, y) {
  if (f.st !== 'answer') return;
  if (f.seq[f.got] === i) {
    f.got++; f.okT = 0.3; this.emit('runeok', { x, y, i, n: f.got });
    if (f.got >= f.seq.length) { f.st = 'open'; f.tt = f.hp <= f.max / 2 ? 3.4 : 4.2; this.emit('jaw', { x: f.cx, y: f.cy + 102 }); }
  } else if (!f.seq.slice(0, f.got).includes(i)) {
    // a wrong rune is a strike (stray shots happen); three and the roof comes down
    f.strikes = (f.strikes || 0) + 1; f.badT = 0.4; this.emit('runestrike', { x, y, i, n: f.strikes });
    if (f.strikes >= 3) this.idolWrong(f);
  }
};
SP.idolWrong = function (f) {
  const P = this.P; f.st = 'wrong'; f.tt = 1.8; this.emit('runebad', { x: f.cx, y: f.cy });
  for (let i = 0; i < (f.hp <= f.max / 2 ? 7 : 5); i++) { const x = i === 0 ? P.x : f.ax0 + 120 + this.rnd() * (f.ax1 - f.ax0 - 240); this.junk.push({ x, y: f.ay - 900 - i * 110, vx: 0, vy: 0, r: 20, life: 6, bounced: 0, rock: true }); }
};
SP.idol = function (f, hb, ph2) {
  const P = this.P;
  f.open = f.st === 'open'; f.okT -= DT; f.badT = (f.badT || 0) - DT;
  f.jaw += ((f.st === 'open' ? 1 : f.st === 'wrong' ? 0.25 : 0) - f.jaw) * Math.min(1, DT * 6);
  if (f.st === 'wait') {
    if (f.tt <= 0) {
      const n = Math.min(5, 3 + (ph2 ? 1 : 0) + (f.round >= 2 ? 1 : 0)); f.seq = [];
      for (let k = 0; k < n; k++) { let r; do r = (this.rnd() * 3) | 0; while (k && r === f.seq[k - 1]); f.seq.push(r); }
      f.st = 'show'; f.si = 0; f.tt = 0.9; f.lit = -1;
    }
  } else if (f.st === 'show') {
    // each rune flares for a moment, with a gap between
    const was = f.lit; f.lit = f.tt > 0.25 && f.tt < 0.9 ? f.seq[f.si] : -1;
    if (f.lit >= 0 && was !== f.lit) this.emit('rune', { x: f.cx + RUNES[f.lit][0], y: f.cy + RUNES[f.lit][1], i: f.lit });
    if (f.tt <= 0) { f.si++; if (f.si >= f.seq.length) { f.st = 'answer'; f.got = 0; f.strikes = 0; f.tt = (ph2 ? 4 : 5.5) + f.seq.length * 0.6; f.lit = -1; this.emit('answer', { x: f.cx, y: f.cy }); } else f.tt = 0.9; }
  } else if (f.st === 'answer') { if (f.tt <= 0) this.idolWrong(f); }
  else if (f.st === 'wrong') { if (f.tt <= 0) { f.st = 'wait'; f.tt = 1.0; } }
  else if (f.st === 'open') { if (f.tt <= 0) { f.st = 'close'; f.tt = 0.6; this.emit('turn', { x: f.cx, y: f.cy }); } }
  else if (f.st === 'close') { if (f.tt <= 0) { f.st = 'wait'; f.tt = 1.2; f.round++; } }
  // it spits balls of water at you (not while its jaw hangs open)
  if (f.st !== 'open') {
    f.spitT -= DT;
    if (f.spitT <= 0) {
      f.spitT = ph2 ? 1.6 : 2.4;
      for (let k = 0; k < (ph2 ? 2 : 1); k++) { const tx = P.x + (k ? (this.rnd() - 0.5) * 300 : 0); this.junk.push({ x: f.cx, y: f.cy + 95, vx: clamp((tx - f.cx) * 0.9, -700, 700), vy: -520 - k * 120, r: 16, life: 5, bounced: 0, water: true }); }
      this.emit('spit', { x: f.cx, y: f.cy + 95 });
    }
  }
};
/* ---------------- Queen Bzzz ----------------
   A mechanical queen bee. She dive-bombs you, calls in workers, and lobs honey. Every so often she settles on the big
   flower in the middle of the arena to drink: then (and only then) the three honey pods on her abdomen glow and can be
   burst. Burst all three and she drops into her own honey, stuck and wide open. Too slow and she drinks her fill (and
   heals a little). */
const POD = [[-46, 6], [-62, 26], [-38, 40]];
root.POD_XY = POD;
SP.beeParts = function (f) {
  const out = [], sip = f.st === 'sip';
  POD.forEach(([dx, dy], i) => { if (f.pods[i] > 0) out.push({ x: f.x + dx * f.face, y: f.y + dy, r: 15, part: 'pod', pod: i, weak: sip, surf: true }); });
  out.push({ x: f.x, y: f.y, r: 56, part: 'body', weak: f.st === 'stuck' });
  return out;
};
SP.beePod = function (f, i, dmg, x, y) {
  f.pods[i] -= dmg; this.emit('podhit', { x, y });
  if (f.pods[i] > 0) return;
  f.pods[i] = 0; this.emit('podpop', { x, y });
  if (f.pods.every(p => p <= 0)) { f.st = 'drop'; f.vy = 0; this.emit('blind', { x: f.x, y: f.y }); }
};
SP.bee = function (f, hb, ph2) {
  const P = this.P, cx = (f.ax0 + f.ax1) / 2, top = f.ay - 380;
  f.open = f.st === 'stuck';
  if (f.st !== 'dive' && f.st !== 'drop' && f.st !== 'stuck') f.face = sgn(P.x - f.x) || f.face;
  if (f.st === 'fly') {
    const sp = ph2 ? 1.2 : 0.85; f.x += (cx + Math.sin(f.t * sp) * 520 - f.x) * Math.min(1, DT * 2.4); f.y += (top + Math.sin(f.t * sp * 2) * 70 - f.y) * Math.min(1, DT * 2.4);
    f.shotT -= DT;
    if (f.shotT <= 0) { f.shotT = ph2 ? 1.4 : 2.0; this.junk.push({ x: f.x, y: f.y + 40, vx: clamp((P.x - f.x) * 0.9, -650, 650), vy: -380, r: 15, life: 5, bounced: 0, honey: true }); this.emit('spit', { x: f.x, y: f.y }); }
    if (f.tt <= 0) {
      f.n++;
      if (f.n % 3 === 0) { f.st = 'tosip'; this.emit('swoop', { x: f.x, y: f.y }); }
      else if (f.n % 3 === 1 && this.foes.filter(m => m.minion && !m.dead).length < 3) { f.st = 'summon'; f.tt = 0.8; }
      else { f.st = 'aim'; f.tt = 0.6; this.emit('glint', { x: f.x, y: f.y }); }
    }
  } else if (f.st === 'aim') { if (f.tt <= 0) { const a = Math.atan2(P.y - 20 - f.y, P.x - f.x); f.st = 'dive'; f.vx = Math.cos(a) * (ph2 ? 1250 : 1000); f.vy = Math.sin(a) * (ph2 ? 1250 : 1000); f.tt = 0.9; this.emit('swish', { x: f.x, y: f.y }); } }
  else if (f.st === 'dive') {
    f.x += f.vx * DT; f.y += f.vy * DT;
    if (f.y > f.ay - 60) { f.y = f.ay - 60; f.vy = -Math.abs(f.vy) * 0.6; }
    if (f.x < f.ax0 + 80 || f.x > f.ax1 - 80) { f.vx = -f.vx; f.x = clamp(f.x, f.ax0 + 80, f.ax1 - 80); }
    if (f.tt <= 0) { f.st = 'fly'; f.tt = ph2 ? 2.0 : 2.8; }
  } else if (f.st === 'summon') {
    if (f.tt <= 0) { for (const s of [-1, 1]) { const d = this.mkFoe({ k: 'drone', x: f.x + s * 80, y: f.y + 30, minion: true, bug: true }); d.hx = clamp(f.x + s * 260, f.ax0 + 100, f.ax1 - 100); d.hy = top + 140; d.cd = 1.4; this.foes.push(d); } this.emit('summon', { x: f.x, y: f.y }); f.st = 'fly'; f.tt = 2.6; }
  } else if (f.st === 'tosip') {
    f.x += (cx - f.x) * Math.min(1, DT * 3); f.y += (f.ay - 230 - f.y) * Math.min(1, DT * 3);
    if (Math.abs(f.x - cx) < 8 && Math.abs(f.y - (f.ay - 230)) < 8) { f.st = 'sip'; f.tt = ph2 ? 3.0 : 3.8; this.emit('sip', { x: f.x, y: f.y }); }
  } else if (f.st === 'sip') {
    f.y = f.ay - 230 + Math.sin(f.t * 6) * 4;
    if (f.tt <= 0) { f.hp = Math.min(f.max, f.hp + 3); this.emit('heal', { x: f.x, y: f.y - 60 }); f.st = 'fly'; f.tt = 2.4; }
  } else if (f.st === 'drop') { f.vy += PH.G * DT; f.y += f.vy * DT; if (f.y >= f.ay - 50) { f.y = f.ay - 50; f.st = 'stuck'; f.tt = ph2 ? 2.6 : 3.2; this.emit('slam', { x: f.x, y: f.ay }); } }
  else if (f.st === 'stuck') { if (f.tt <= 0) { f.st = 'fly'; f.tt = 2.4; f.pods = [2, 2, 2]; this.emit('regrow', { x: f.x, y: f.y }); } }
  // contact: her stinger end hurts; stuck in honey she is just a big sticky target (land on her!)
  const near = Math.hypot(hb.x - f.x, hb.y - f.y) < hb.r + 52;
  if (near && f.st === 'stuck') { if (!P.g && P.vy > 0 && P.y < f.y - 24) { this.bounce(980); P.vy = Math.min(P.vy, -760); this.bossDamage(f, 3, f.x, f.y - 50, 'body'); f.tt = Math.min(f.tt, 0.3); } else this.shove(f.x); }
  else if (near && f.st !== 'drop') this.hurt(1, f.x, 'bee');
};

/* ---------------- The Angler ----------------
   A great mechanical anglerfish, hanging in the dark with only its lure showing. It lunges across the arena from out
   of the black (watch for its eyes), and spits bubbles. Now and then its lure swells up bright: shoot the lure then and
   the flash dazzles it, jaws hanging open. Then shoot down its throat. */
SP.anglerXY = function (f) { return { lx: f.x + f.face * 190, ly: f.y - 120 + Math.sin(f.t * 2) * 10 }; };
SP.anglerParts = function (f) {
  if (f.st === 'hide' || f.st === 'lunge' && Math.abs(f.vx) < 1) return [];
  const { lx, ly } = this.anglerXY(f), out = [{ x: lx, y: ly, r: f.st === 'charge' ? 26 : 16, part: 'lure', weak: f.st === 'charge', surf: true }];
  if (f.st === 'dazzle') out.push({ x: f.x + f.face * 110, y: f.y + 10, r: 40, part: 'gullet', weak: true, surf: true });
  out.push({ x: f.x, y: f.y, r: 110, part: 'body', weak: false });
  return out;
};
SP.angler = function (f, hb, ph2) {
  const P = this.P, cx = (f.ax0 + f.ax1) / 2, mid = f.ay - 280;
  f.open = f.st === 'dazzle'; f.dark = 1;
  if (f.st === 'swim') {
    f.face = sgn(P.x - f.x) || f.face; f.x += (cx + Math.sin(f.t * 0.6) * 380 - f.x) * Math.min(1, DT * 1.5); f.y += (mid + Math.sin(f.t * 1.1) * 60 - f.y) * Math.min(1, DT * 1.5);
    f.shotT -= DT;
    if (f.shotT <= 0) { f.shotT = ph2 ? 1.6 : 2.4; for (let k = 0; k < (ph2 ? 3 : 2); k++) this.junk.push({ x: f.x + f.face * 150, y: f.y + 20, vx: clamp((P.x - f.x) * 0.7, -560, 560) + (k - 1) * 120, vy: -300 - k * 80, r: 14, life: 5, bounced: 0, water: true }); this.emit('spit', { x: f.x, y: f.y }); }
    if (f.tt <= 0) { f.n++; if (f.n % 2) { f.st = 'hide'; f.tt = 1.0; this.emit('swoop', { x: f.x, y: f.y }); } else { f.st = 'charge'; f.tt = ph2 ? 1.4 : 1.9; f.lureHp = 2; this.emit('glint', { x: f.x + f.face * 190, y: f.y - 120 }); } }
  } else if (f.st === 'hide') {
    // off into the dark at one side; then its eyes show, then it comes
    const side = P.x > cx ? -1 : 1; f.x += (cx + side * 1000 - f.x) * Math.min(1, DT * 3); f.y += (clamp(P.y - 40, f.ay - 260, f.ay - 120) - f.y) * Math.min(1, DT * 3);
    if (f.tt <= 0) { f.st = 'eyes'; f.tt = ph2 ? 0.5 : 0.7; f.face = -side; this.emit('aim', { x: f.x, y: f.y }); }
  } else if (f.st === 'eyes') { if (f.tt <= 0) { f.st = 'lunge'; f.vx = f.face * (ph2 ? 1500 : 1200); this.emit('roar', { x: f.x, y: f.y }); } }
  else if (f.st === 'lunge') { f.x += f.vx * DT; if ((f.vx > 0 && f.x > f.ax1 + 300) || (f.vx < 0 && f.x < f.ax0 - 300)) { f.st = 'swim'; f.tt = ph2 ? 1.8 : 2.6; f.vx = 0; } }
  else if (f.st === 'charge') { f.face = sgn(P.x - f.x) || f.face; if (f.tt <= 0) { f.st = 'flash'; f.tt = 0.5; this.emit('flashbang', { x: f.x + f.face * 190, y: f.y - 120 }); } }
  else if (f.st === 'flash') { if (f.tt <= 0) { f.st = 'hide'; f.tt = 0.6; } }
  else if (f.st === 'dazzle') { f.y += (f.ay - 200 - f.y) * Math.min(1, DT * 2); if (f.tt <= 0) { f.st = 'swim'; f.tt = 2.4; } }
  // its body and jaws hurt, except while it hangs there dazzled
  if (f.st !== 'hide' && f.st !== 'eyes' && f.st !== 'dazzle' && Math.hypot(hb.x - f.x, (hb.y - f.y) * 1.6) < hb.r + 120) this.hurt(1, f.x, 'angler');
};
SP.anglerHurt = function (f, part, dmg) {
  if (part !== 'lure' || f.st !== 'charge') return;
  f.lureHp -= dmg;
  if (f.lureHp <= 0) { f.st = 'dazzle'; f.tt = f.hp <= f.max / 2 ? 3.0 : 3.8; this.emit('blind', { x: f.x + f.face * 190, y: f.y - 120 }); }
};
/* ---------------- Count Flicker ----------------
   A ghost in the machine: see-through, and shots go straight through him. Three old lamps hang over the hall: shoot
   one and it lights for a while. Caught in the light of a lit lamp he turns solid and the heart-lantern in his chest
   can be hit, so he tries to get out of it. He throws the good china, vanishes and swipes at you from right behind,
   and in his second half he puts the lamps out himself. */
SP.ghostParts = function (f) {
  const out = f.lamps.map((l, i) => ({ x: l.x, y: l.y, r: 24, part: 'lamp', lamp: i, weak: true, surf: true }));
  if (f.solid > 0.5) out.push({ x: f.x, y: f.y + 6, r: 22, part: 'heart', weak: true, surf: true }, { x: f.x, y: f.y, r: 60, part: 'body', weak: false });
  return out;
};
SP.ghostLamp = function (f, i) { const l = f.lamps[i]; if (l.on <= 0) this.emit('lampon', { x: l.x, y: l.y }); l.on = f.hp <= f.max / 2 ? 5 : 7; };
SP.ghost = function (f, hb, ph2) {
  const P = this.P, cx = (f.ax0 + f.ax1) / 2;
  for (const l of f.lamps) l.on = Math.max(0, l.on - DT);
  // in the light? (only while he is properly there, not mid-vanish)
  const lit = f.st !== 'gone' && f.lamps.some(l => l.on > 0 && Math.hypot(l.x - f.x, l.y - f.y) < 330);
  f.solid += ((lit ? 1 : 0) - f.solid) * Math.min(1, DT * 8); f.open = f.solid > 0.5; f.dark = 0.6;
  if (f.st === 'drift') {
    // drift about near you, keeping out of the light if he can
    let tx = clamp(P.x + Math.sin(f.t * 0.7) * 300, f.ax0 + 120, f.ax1 - 120), ty = f.ay - 240 + Math.sin(f.t * 1.3) * 60;
    for (const l of f.lamps) if (l.on > 0 && Math.abs(l.x - tx) < 340) tx += (tx > l.x ? 1 : -1) * 260;
    const sp = lit ? 1.1 : 1.8; f.x += (clamp(tx, f.ax0 + 120, f.ax1 - 120) - f.x) * Math.min(1, DT * sp); f.y += (ty - f.y) * Math.min(1, DT * 2);
    f.shotT -= DT;
    if (f.shotT <= 0) { f.shotT = ph2 ? 1.3 : 1.9; this.junk.push({ x: f.x, y: f.y, vx: clamp((P.x - f.x) * 0.9, -600, 600), vy: -420, r: 13, life: 5, bounced: 0, plate: true }); this.emit('spit', { x: f.x, y: f.y }); }
    if (ph2) { f.snuffT -= DT; if (f.snuffT <= 0) { f.snuffT = 4; const on = f.lamps.filter(l => l.on > 0); if (on.length) { const l = on[(this.rnd() * on.length) | 0]; l.on = 0; this.emit('snuff', { x: l.x, y: l.y }); } } }
    if (f.tt <= 0 && !lit) { f.st = 'gone'; f.tt = 0.6; this.emit('vanish', { x: f.x, y: f.y }); }
    else if (f.tt <= 0) f.tt = 0.5;
  } else if (f.st === 'gone') { if (f.tt <= 0) { f.x = clamp(P.x - (P.vx >= 0 ? 1 : -1) * 120, f.ax0 + 80, f.ax1 - 80); f.y = P.y - 50; f.st = 'appear'; f.tt = ph2 ? 0.55 : 0.75; this.emit('aim', { x: f.x, y: f.y }); } }
  else if (f.st === 'appear') { if (f.tt <= 0) { f.st = 'swipe'; f.tt = 0.3; this.emit('swish', { x: f.x, y: f.y }); } }
  else if (f.st === 'swipe') { if (Math.hypot(hb.x - f.x, hb.y - f.y) < hb.r + 110) this.hurt(1, f.x, 'ghost'); if (f.tt <= 0) { f.st = 'drift'; f.tt = ph2 ? 3 : 4; } }
};

/* ---------------- Ringmaster Rex ----------------
   Sits on the seat over the dunk tank in the middle of the ring, juggling bombs and pies at you. A bullseye rides a
   rail across the top of the tent: hit it and the seat drops him in the tank, top hat off, and the glass dome on his
   head (the brains of the operation) is open. In his second half there is a second target with a skull on it: hit that
   one and it rains bombs. */
SP.ringParts = function (f) {
  const out = [{ x: f.tx, y: f.ty, r: 26, part: 'bull', target: 'bull', weak: f.st === 'seat', surf: true }];
  if (f.hp <= f.max / 2 && f.st === 'seat') out.push({ x: f.dx, y: f.ty, r: 26, part: 'skull', target: 'skull', weak: true, surf: true });
  if (f.st === 'dunked') out.push({ x: f.x, y: f.y - 46, r: 26, part: 'dome', weak: true, surf: true });
  out.push({ x: f.x, y: f.y, r: 56, part: 'body', weak: false });
  return out;
};
SP.ringTarget = function (f, which, x, y) {
  if (which === 'bull') { f.st = 'drop'; f.vy = 0; this.emit('dunk', { x: f.x, y: f.y }); return; }
  this.emit('runebad', { x, y });
  for (let i = 0; i < 6; i++) this.junk.push({ x: f.ax0 + 120 + this.rnd() * (f.ax1 - f.ax0 - 240), y: f.ay - 900 - i * 120, vx: 0, vy: 0, r: 16, life: 6, bounced: 0, bomb: true });
};
SP.ring = function (f, hb, ph2) {
  const P = this.P, cx = (f.ax0 + f.ax1) / 2, seatY = f.ay - 300, tankY = f.ay - 70;
  f.open = f.st === 'dunked';
  // the targets glide along their rail, back and forth (faster in his second half)
  f.tu += DT * (ph2 ? 0.5 : 0.35); const u = (Math.sin(f.tu * Math.PI) + 1) / 2;
  f.tx = f.ax0 + 160 + u * (f.ax1 - f.ax0 - 320); f.ty = f.ay - 520; f.dx = f.ax1 - 160 - u * (f.ax1 - f.ax0 - 320);
  if (f.st === 'seat') {
    f.x = cx; f.y = seatY; f.face = sgn(P.x - f.x) || f.face;
    f.shotT -= DT;
    if (f.shotT <= 0) { f.shotT = ph2 ? 1.0 : 1.5; f.n++; const pie = f.n % 3 === 0;
      this.junk.push({ x: f.x + f.face * 40, y: f.y - 30, vx: clamp((P.x - f.x) * (pie ? 1.1 : 0.85), -700, 700), vy: pie ? -260 : -560, r: pie ? 15 : 14, life: 5, bounced: 0, pie, bomb: !pie }); this.emit('spit', { x: f.x, y: f.y }); }
  } else if (f.st === 'drop') { f.vy += PH.G * DT; f.y += f.vy * DT; if (f.y >= tankY) { f.y = tankY; f.st = 'dunked'; f.tt = ph2 ? 3.0 : 3.8; this.emit('watersplash', { x: f.x, y: f.ay - 140 }); this.emit('slam', { x: f.x, y: f.ay }); } }
  else if (f.st === 'dunked') { f.y = tankY + Math.sin(f.t * 3) * 6; if (f.tt <= 0) { f.st = 'climb'; this.emit('turn', { x: f.x, y: f.y }); } }
  else if (f.st === 'climb') { f.y -= 260 * DT; if (f.y <= seatY) { f.y = seatY; f.st = 'seat'; f.shotT = 1.2; } }
  // the tank: glass walls you cannot walk through
  const tx0 = cx - 120, tx1 = cx + 120, top = f.ay - 190;
  if (hb.x + hb.r > tx0 && hb.x - hb.r < tx1 && hb.y + hb.r > top) {
    if (!P.g && P.vy > 0 && P.y < top + 20) { this.bounce(900); P.vy = Math.min(P.vy, -700); if (f.st === 'dunked') { this.bossDamage(f, 3, f.x, f.y - 46, 'dome'); f.tt = Math.min(f.tt, 0.3); } else this.emit('clang', { x: P.x, y: top }); }
    else this.shove(cx);
  }
};
/* ---------------- Sheriff Sixgun ----------------
   A tin-star robot cowboy. Mostly he wants a duel: he walks off to the far side, the two of you stand off (a tumbleweed
   goes by), and then: DRAW! For a moment his hand goes to his holster and the star on his chest blazes: hit the star
   then and he is too slow, his hat flies off and he reels (wide open). Too slow yourself and he fans six shots at you.
   He also rides his steam horse at you (jump it: it crashes into the wall and its boiler is open), and lobs dynamite. */
SP.sheriffParts = function (f) {
  const out = [{ x: f.x + f.face * 16, y: f.ay - 118, r: f.st === 'draw' ? 22 : 14, part: 'badge', weak: f.st === 'draw' || f.st === 'reel', mult: 1.5, surf: true }];
  if (f.st === 'crash') out.push({ x: f.x - f.face * 70, y: f.ay - 70, r: 28, part: 'boiler', weak: true, surf: true });
  out.push({ x: f.x, y: f.ay - 110, r: 58, part: 'body', weak: f.st === 'reel' });
  return out;
};
SP.sheriffHurt = function (f, part, dmg) {
  if (f.st === 'draw' && part === 'badge') { f.drawDmg += dmg; if (f.drawDmg >= 2) { f.st = 'reel'; f.tt = f.hp <= f.max / 2 ? 2.2 : 2.8; this.emit('hatoff', { x: f.x, y: f.ay - 220 }); } }
};
SP.sheriff = function (f, hb, ph2) {
  const P = this.P, lo = f.ax0 + 120, hi = f.ax1 - 120, dx = P.x - f.x;
  f.open = f.st === 'reel' || f.st === 'crash';
  const riding = f.st === 'mount' || f.st === 'gallop' || f.st === 'crash';
  if (f.st === 'walk') {
    f.face = sgn(dx) || f.face; if (Math.abs(dx) > 520) f.x = clamp(f.x + f.face * 150 * DT, lo, hi); else if (Math.abs(dx) < 300) f.x = clamp(f.x - f.face * 120 * DT, lo, hi);
    if (f.tt <= 0) {
      f.n++; const k = f.n % 3;
      if (k === 1) { f.st = 'pace'; f.tx = Math.abs(P.x - lo) > Math.abs(P.x - hi) ? lo + 60 : hi - 60; }
      else if (k === 2) { f.st = 'mount'; f.tt = 0.7; f.face = sgn(dx) || f.face; this.emit('neigh', { x: f.x, y: f.ay - 120 }); }
      else { f.st = 'toss'; f.tt = 0.5; }
    }
  } else if (f.st === 'pace') {
    // walk off to the far side, back to you, then turn
    const d = f.tx - f.x; f.face = sgn(d) || f.face; f.x += clamp(d, -260 * DT, 260 * DT);
    if (Math.abs(d) < 6) { f.st = 'standoff'; f.face = sgn(P.x - f.x) || f.face; f.tt = ph2 ? 1.1 : 1.5; this.emit('standoff', { x: f.x, y: f.ay }); }
  } else if (f.st === 'standoff') { f.face = sgn(P.x - f.x) || f.face; if (f.tt <= 0) { f.st = 'draw'; f.tt = ph2 ? 0.55 : 0.75; f.drawDmg = 0; this.emit('draw', { x: f.x, y: f.ay - 230 }); } }
  else if (f.st === 'draw') {
    if (f.tt <= 0) {
      // too slow: six shots, fanned
      const a = Math.atan2(P.y - 20 - (f.ay - 120), P.x - f.x);
      for (let i = 0; i < 6; i++) { const aa = a + (i - 2.5) * 0.09; this.bolts.push({ x: f.x + Math.cos(aa) * 50, y: f.ay - 120 + Math.sin(aa) * 50, vx: Math.cos(aa) * 1100, vy: Math.sin(aa) * 1100, life: 1.6, px: f.x, py: f.ay - 120, bullet: true }); }
      this.emit('gunshot', { x: f.x + f.face * 50, y: f.ay - 120 }); f.st = 'walk'; f.tt = ph2 && this.rnd() < 0.5 ? 0.2 : 1.4; if (ph2 && f.tt < 0.5) f.n = 0;
    }
  } else if (f.st === 'reel') { if (f.tt <= 0) { f.st = 'walk'; f.tt = 1.0; this.emit('turn', { x: f.x, y: f.ay }); } }
  else if (f.st === 'mount') { if (f.tt <= 0) { f.st = 'gallop'; f.vx = f.face * (ph2 ? 1150 : 950); this.emit('rev', { x: f.x, y: f.ay }); } }
  else if (f.st === 'gallop') {
    f.x += f.vx * DT;
    if (f.x <= lo || f.x >= hi) { f.x = clamp(f.x, lo, hi); f.st = 'crash'; f.tt = ph2 ? 1.6 : 2.1; this.emit('crash', { x: f.x + f.face * 120, y: f.ay - 80 }); this.emit('vent', { x: f.x - f.face * 70, y: f.ay - 70, dir: -f.face }); }
  } else if (f.st === 'crash') { if (f.tt <= 0) { f.st = 'walk'; f.tt = 1.0; } }
  else if (f.st === 'toss') {
    if (f.tt <= 0) { for (let k = 0; k < (ph2 ? 3 : 2); k++) this.junk.push({ x: f.x, y: f.ay - 160, vx: clamp((P.x - f.x) * (0.7 + k * 0.25), -700, 700), vy: -560 - k * 60, r: 12, life: 5, bounced: 0, bomb: true, stick: true }); this.emit('spit', { x: f.x, y: f.ay - 160 }); f.st = 'walk'; f.tt = 1.2; }
  }
  // touching him: galloping hurts; reeling, land on his head for a big hit; otherwise he shoves you off
  const bx0 = f.x - (riding ? 110 : 50), bx1 = f.x + (riding ? 110 : 50), by0 = f.ay - (riding ? 260 : 220);
  if (hb.x + hb.r > bx0 && hb.x - hb.r < bx1 && hb.y + hb.r > by0) {
    if (!P.g && P.vy > 0 && P.y < by0 + 24) { this.bounce(980); P.vy = Math.min(P.vy, -800); if (f.st === 'reel') { this.bossDamage(f, 3, f.x, by0, 'body'); f.tt = Math.min(f.tt, 0.3); } else this.emit('clang', { x: f.x, y: by0 }); }
    else if (f.st === 'gallop') this.hurt(1, f.x, 'sheriff');
    else this.shove(f.x);
  }
};
// a ground pound: two shockwaves run out along the floor. Jump them.
SP.pound = function (x, y) {
  for (const dir of [-1, 1]) this.waves.push({ x: x + dir * 40, y, dir, life: 1.15 });
  this.emit('pound', { x, y });
};
// junk balls and shockwaves (called every step while there is a boss)
SP.bossWorld = function () {
  const P = this.P, hb = this.hurtbox(), f = this.boss;
  for (const j of this.junk) {
    j.life -= DT; j.vy += 1800 * DT; j.x += j.vx * DT; j.y += j.vy * DT;
    if (j.rock && j.y + j.r > f.ay && j.vy > 0 && j.x0 === undefined) { j.x0 = j.x; this.emit('rockfall', { x: j.x, y: f.ay }); }
    if (j.bomb && j.y + j.r > f.ay) { j.life = 0; this.emit('boom', { x: j.x, y: f.ay - 10, r: 80 }); if (Math.abs(P.x - j.x) < 80 && P.y > f.ay - 120) this.hurt(1, j.x, 'bomb'); continue; }
    if ((j.lava || j.water || j.honey || j.pie || j.plate) && j.y + j.r > f.ay) { j.life = 0; this.emit(j.lava ? 'lavasplash' : j.honey || j.pie ? 'honeysplash' : j.plate ? 'smash' : 'watersplash', { x: j.x, y: f.ay }); continue; }
    if (j.y + j.r > f.ay) { j.y = f.ay - j.r; if (j.bounced++ < 1) { j.vy = -j.vy * 0.45; } else j.vy = 0; if (!j.rolled) { j.rolled = true; this.emit('thud', { x: j.x, y: f.ay }); } }
    if (j.x < f.ax0 + j.r || j.x > f.ax1 - j.r) { j.vx = -j.vx * 0.6; j.x = clamp(j.x, f.ax0 + j.r, f.ax1 - j.r); }
    if (this.state === 'play' && Math.hypot(hb.x - j.x, hb.y - j.y) < hb.r + j.r) { this.hurt(1, j.x, j.bale ? 'bale' : j.orb ? 'orb' : j.lava ? 'molten' : j.honey ? 'honey' : j.pie ? 'pie' : j.bomb ? 'bomb' : j.plate ? 'plate' : j.water ? (f.ai === 'angler' ? 'bubble' : 'idol') : j.rock && f.ai === 'idol' ? 'roof' : 'junk'); j.life = 0; }
    for (const b of this.bullets) if (Math.hypot(b.x - j.x, b.y - j.y) < j.r + 4) { b.life = 0; j.life = 0; this.emit('kill', { x: j.x, y: j.y, foe: 'junk' }); }
  }
  this.junk = this.junk.filter(j => j.life > 0);
  for (const w of this.waves) {
    w.life -= DT; w.x += w.dir * 700 * DT;
    if (w.x < f.ax0 || w.x > f.ax1) w.life = 0;
    if (this.state === 'play' && Math.abs(P.x - w.x) < 26 && P.y + PH.R > w.y - 20) this.hurt(1, w.x - w.dir * 30, 'wave');
  }
  this.waves = this.waves.filter(w => w.life > 0);
};
root.RustyPants.BOSSES = BOSSES;
})(typeof window !== 'undefined' ? window : globalThis);
