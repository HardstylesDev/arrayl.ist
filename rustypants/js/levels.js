/* rusty.pants levels: eight chapters of levels and a boss each, plus the hub town you walk around in.
   Progress is saved by level id (gv1, sy2, ...), so levels can be reordered or added without breaking saves.
   Each level is built by a turtle (class Builder in js/core.js) that walks left to right laying down ground.
   Ground y = 0 is where you start; negative y is UP. Sizes to design with:
     a full jump is ~165 px high and covers ~250 px from a standing start, ~550 px at full speed;
     a step up should be 140 or less; a wall-jump chimney is ~220-260 wide; a bounce pad (1550) lifts you ~520 px.
   Signs read "keyboard text|touch text". */
(function () {
"use strict";
const { zone, hub, Builder, mulberry } = RustyPants;

/* ---------------- parkour pieces ---------------- */
// a chimney you wall-jump up: walk in under the hanging wall (its foot is 142 up), bounce between it and the cliff, come out on top
function chimney(b, w, h, o) {
  b.flat(140);
  b.block(-60, -h - 200, 60, h + 58, 'plate');     // taller than the cliff, so the way out is over the lip, not back over the wall
  b.flat(w, o);
  // a tall chimney gets a girder against the plate to land on every 320 px or so: one slip no longer drops you to the floor
  const n = Math.floor(h / 320); for (let k = 1; k <= n; k++) b.platform(-w, -Math.round(h * k / (n + 1)), 70);
  b.cliff(-h);
  return b;
}
// climb a cliff of height h on girders that zigzag up beside it; you come out on top
function ledges(b, h, o) {
  const n = Math.ceil(h / 115) - 1, s = h / (n + 1);
  for (let i = 1; i <= n; i++) b.platform(i % 2 ? 30 : 190, -i * s, 150, { g: o && o.g && i % 2 ? 1 : 0 });
  b.flat(380); b.cliff(-h);
  return b;
}
// steps up (or down) a few cliffs
function stepsUp(b, n, rise, run, o) { for (let i = 0; i < n; i++) { b.cliff(-rise); b.flat(run, o); } return b; }
function stepsDown(b, n, drop, run, o) { for (let i = 0; i < n; i++) { b.cliff(drop); b.flat(run, o); } return b; }
// rooftops over a pit: [gap, rise (negative = higher), width] for each roof
function roofs(b, list, o) { for (const [gap, dy, w] of list) { b.gap(gap, dy); b.flat(w, o); } return b; }
// a bounce pad in front of a tall cliff: hit the pad running and you sail up onto the top
function springUp(b, h, o) { b.flat(200, o).spring(-120, Math.sqrt(2 * 2300 * (h + 130))); b.flat(240); b.cliff(-h); return b; }
// a girder stairway up to a stash of gears (needs about n * 230 + 400 of flat ground after it)
function stairs(b, n, o) {
  o = o || {};
  for (let i = 0; i < n; i++) b.platform(80 + i * 230, -(i + 1) * 125, 190, { g: 2 });
  return b.gearArc(o.g || 6, 80 + n * 230, -(n + 1) * 125 + 40, 260, 70);
}
// a blueprint on a little girder perch (two hops up)
function perch(b, o) { return b.platform(80, -130, 160).platform(280, -260, 180).bp(370, -320); }
// a mech arena: flat floor, the mech facing you, a shutter at the far end that opens once it is scrap
function arena(b, len, o) {
  o = o || {};
  b.flat(len * 0.55); b.mech(0, -1); if (o.drone) b.drone(-200, -330);
  b.flat(len * 0.45 - 60); b.gate(0, 460); b.flat(60);
  return b;
}
const SIGN = (k, t) => k + '|' + (t || k);

/* ---------------- lever puzzles ----------------
   A lever flips a switch (by id). Switches work shutters, coloured girders and gravity lifts; everything on one switch
   shares a colour. Timed levers spring back; targets are levers you shoot. */
// a lever, then the shutter it opens
function leverGate(b, id) { b.flat(150).lever(70, id); b.flat(280); b.shutter(0, id); b.flat(120); return b; }
// a timed lever at the foot of a wall-jump shaft, and the shutter it opens at the top: pull it and climb fast.
// TIMED(h): the clock for a shaft of height h (tools/check.js times a bot up each one)
const TIMED = h => Math.round(2 + h / 90);
function timedClimb(b, id, h, secs, o) {
  b.flat(160).lever(70, id, { time: secs || TIMED(h) });
  chimney(b, 230, h, o);
  b.flat(100); b.shutter(0, id); b.flat(160);
  return b;
}
// a tower of n floors (250 apart). Each floor is a grey ledge with a lever on it; in between is a coloured girder
// that is only there in one switch position, alternating floor to floor. Flip the lever, hop up, flip it back, hop up...
// The ledges zigzag left and right; the last one is on the right, a short hop from the top of the cliff.
function flipTower(b, id, n, o) {
  o = o || {}; const S = 250, H = n * S + 110;
  b.flat(120).lever(280, id);
  for (let k = 0; k < n; k++) {
    const right = (n - k - 1) % 2 === 0, lx = right ? 390 : 20, ly = -(k + 1) * S;
    b.platform(205, -(k * S + 125), 150, { sw: id, inv: k % 2 === 1 });
    b.platform(lx, ly, 150, { g: k % 2 ? 0 : 2 });
    if (k < n - 1) b.lever(lx + 75, id, { dy: ly });
  }
  b.flat(560); b.cliff(-H);
  return b;
}
// a bridge of switch girders over slag (len should be past jumping range), lowered by shooting the target on the far side.
// pit: a bottomless drop instead of slag (for the snow)
function targetBridge(b, id, len, pit) {
  b.flat(200);
  (pit ? b.gap(len, 0) : b.molten(len, 0)).platform(-len + 8, 0, len - 16, { sw: id }).lever(110, id, { shot: true, dy: -170 });
  b.flat(260);
  return b;
}
// a gap too wide to jump in still air, with a gusting tailwind over it: wait for the leaves to fly, then go.
// A checkpoint just before it, since missing means falling.
const GUST = { period: 3.2, on: 1.7 };
function gustGap(b, len, o) {
  o = o || {};
  b.flat(120).cp(-60); b.flat(280);
  b.zones.push(Object.assign({ k: 'wind', x0: b.x - 300, x1: b.x + len + 160, y0: b.y - 700, y1: b.y + 60, force: 1000, off: o.off || 0 }, GUST));
  b.gap(len, o.dy || 0); b.flat(200);
  return b;
}
// rooftops climbing up into a headwind: hop between the gusts, or get blown back off
function headwind(b, list, o) {
  const x0 = b.x, y0 = b.y; roofs(b, list, o);
  b.zones.push(Object.assign({ k: 'wind', x0: x0 - 40, x1: b.x, y0: Math.min(y0, b.y) - 600, y1: Math.max(y0, b.y) + 60, force: -900, off: 1.0 }, GUST));
  return b;
}
// steps up, with ice on every ledge: land and you keep sliding toward the next wall
function iceSteps(b, n, rise, run) { for (let i = 0; i < n; i++) { b.cliff(-rise); b.ice(run); } return b; }
// a shutter that needs two levers: one up a girder stairway, one on a ledge only a bounce pad reaches
function twoLevers(b, a, c) {
  b.flat(100).platform(60, -125, 170).platform(280, -250, 170).lever(365, a, { dy: -250 });
  b.flat(620).spring(-140, 1500).platform(-240, -430, 200).lever(-140, c, { dy: -430 });
  b.flat(200); b.shutter(0, [a, c]); b.flat(120);
  return b;
}
// a gravity lift with no power: climb the girders to its lever, then ride it up the cliff
function liftLever(b, id, h) {
  b.flat(100).platform(40, -125, 160).platform(240, -250, 160).lever(320, id, { dy: -250 });
  b.flat(460).lift(0, 150, h, { sw: id }); b.flat(160).gears(3, -85, -200, -85, -h + 100); b.cliff(-h);
  return b;
}

// an elevator: a moving platform that rides up a cliff too tall to jump (step off at the top)
function elevator(b, h, o) {
  o = o || {};
  b.flat(120); b.mover(30, -40, 170, 0, -h, { period: o.period || 3 + h / 220, sw: o.sw });
  b.flat(260); b.cliff(-h);
  return b;
}
// a ferry: a moving platform that carries you over a pit too wide to jump
function ferry(b, len, o) {
  o = o || {};
  b.flat(160).cp(-60); b.mover(10, -30, 170, len - 190, 0, { period: o.period || 2 + len / 160 });
  b.gap(len, o.dy || 0); b.flat(260);
  return b;
}
// crumbling girders over a pit: keep moving, they drop half a second after you land
function crumbleRun(b, n) {
  b.flat(160).cp(-60);
  for (let i = 0; i < n; i++) b.crumble(150 + i * 230, -20 - (i % 2) * 50, 150);
  b.gap(150 + n * 230 + 60); b.flat(260);
  return b;
}
// a key up a girder climb (one of the girders crumbles), and the locked door it opens further on
function keyHunt(b, name) {
  b.flat(100);
  b.platform(60, -125, 160).platform(260, -250, 160).crumble(60, -375, 160).platform(260, -500, 170).key(345, -545, name);
  b.flat(560); b.lockDoor(0, name); b.flat(140);
  return b;
}
// a combination lock: three levers marked ▲ ● ■ (on the ground, up the girders, and up a bounce pad), pulled in the
// order the door shows. Order: an array of those symbols.
const SYMS = ['▲', '●', '■'];
function comboRoom(b, group, order) {
  b.flat(100).combo(80, 0, group, SYMS[0], order);
  b.platform(220, -125, 160).platform(420, -250, 170).combo(505, -250, group, SYMS[1], order);
  b.flat(720).spring(-120, 1500).platform(-220, -430, 200).combo(-120, -430, group, SYMS[2], order);
  b.flat(200); b.comboDoor(0, group, order); b.flat(140);
  return b;
}
// a dry pit, its walls too tall and too far apart to climb, with a lever at the bottom: pull it, the pit floods,
// and you float up and leap out the far side
function floodPit(b, id, w, h) {
  b.flat(140);
  const x0 = b.x, y = b.y;
  b.cliff(h); b.flat(w).lever(-w / 2, id); b.cliff(-h);
  b.water(x0, x0 + w, y + h + 40, y + h + 20, { sw: id, yOn: y + 24 });
  b.flat(240);
  return b;
}
// a flood shaft: a tall walled shaft (too wide to wall-jump). Inside is a lever: pull it and a floodgate shuts the way
// you came in, the shaft fills, and you swim up to the top and out over the far side.
function floodShaft(b, id, h) {
  b.flat(140); b.block(-60, -h - 200, 60, h + 58, 'plate'); b.shutter(-56, id, { h: 146, inv: true });
  const x0 = b.x, y = b.y;
  b.flat(400).lever(-200, id); b.cliff(-h);
  b.water(x0, x0 + 400, y + 40, y + 20, { sw: id, yOn: y - h + 26 });
  b.flat(260);
  return b;
}
// beacons: light every lantern (by touch, or a shot for the ones out of reach) and the door opens
function beaconRoom(b, id) {
  b.flat(120).beacon(60, -10, id);
  b.platform(180, -130, 160).platform(380, -260, 160).beacon(460, -300, id);
  b.flat(700).beacon(-120, -470, id);   // one is too high to reach: shoot it
  b.flat(160); b.shutter(0, id); b.flat(140);
  return b;
}
/* ---------------- swinging ---------------- */
// ropes (or chains) over a pit, 500 apart: jump into the first, let go at the top of the swing, catch the next
const ROPE_S = 500;
function ropeGap(b, n, o) {
  o = o || {};
  b.flat(160).cp(-60); b.flat(240);
  for (let i = 0; i < n; i++) b.rope(260 + i * ROPE_S, -420, 300, { chain: o.chain }).gearArc(3, 300 + i * ROPE_S, -330, 260, 50);
  b.gap(260 + (n - 1) * ROPE_S + 500, o.dy || 0); b.flat(260);
  return b;
}
// a rope hanging down a cliff too tall to jump: grab it, climb (UP), swing toward the top and jump off
function ropeClimb(b, h, o) {
  o = o || {};
  b.flat(260); b.rope(170, -h - 140, h + 40, { chain: o.chain }); b.flat(250); b.cliff(-h);
  return b;
}
// a dip with a grapple hook over it: swing straight across and through the gears with the hook, or climb down and up
function hookDip(b, o) {
  o = o || {};
  b.flat(200); b.hook(330, -360);
  for (const [x, y] of [[585, -5], [663, -75], [716, -153], [748, -228], [767, -300]]) b.gear(x, y);   // up the swing
  b.cliff(240); b.flat(820).platform(-260, -120, 160); b.cliff(-240); b.flat(220);
  return b;
}
// a dip with gears strung across the top: an air dash takes you straight over it (and through them all)
function dashDip(b, o) {
  o = o || {};
  b.flat(220); b.gears(o.g || 6, 90, -110, 560, -110);
  b.cliff(220); b.flat(640).platform(-240, -115, 150); b.cliff(-220); b.flat(220);
  return b;
}
RustyPants.pieces = { chimney, ledges, stepsUp, stepsDown, roofs, springUp, stairs, perch, arena, ropeGap, ropeClimb, hookDip, dashDip, ROPE_S, leverGate, timedClimb, flipTower, targetBridge, twoLevers, liftLever, gustGap, headwind, iceSteps, elevator, ferry, crumbleRun, keyHunt, comboRoom, floodPit, floodShaft, beaconRoom, SYMS, TIMED };
/* ---------------- challenges: slopes, jumps and timing, mixed into the storeys of every map ---------------- */
// a half-pipe: down into a deep U and up the far side fast enough to fly the gap at the top
function halfpipe(b) { b.flat(160); b.valley(900, 260, { g: 5 }); b.ramp(200, -90); b.gap(340, -30).gearArc(5, -320, -150, 300, 90); b.flat(260); return b; }
// rolling hills: up, down, up again, your speed carrying you through
function rollers(b) { b.hill(520, 120, { g: 4 }); b.valley(480, 90, { g: 3 }); b.hill(560, 150, { g: 4 }); return b; }
// a loop-the-loop at the bottom of a long downhill
function loopRun(b) { b.flat(120); b.slope(600, 260, { g: 4 }); b.flat(200); b.loop(170, { g: 8 }); b.flat(300); b.slope(500, -200); b.flat(160); return b; }
// a quarter-pipe: sprint at it and run up the wall onto the ledge at the top
function wallRun(b) { b.flat(500, { g: 3 }); b.wall(380, 130); b.flat(300, { g: 3 }); return b; }
// stepping stones: pillars over a pit at all sorts of heights and gaps
function stones(b, rnd) { b.flat(160); const n = 4 + ((rnd() * 3) | 0); for (let i = 0; i < n; i++) { b.gap(140 + rnd() * 120, Math.round((rnd() - 0.6) * 120)); b.flat(100 + rnd() * 70, { g: i % 2 }); } b.gap(150, -20); b.flat(240); return b; }
// bounce across: a pad on the ground, pads on girders out over a pit
function bounceGap(b) { b.flat(200).spring(-70, 1300); b.platform(240, -300, 130).platform(560, -200, 130); b.items.push({ k: 'spring', x: b.x + 625, y: b.y - 200, power: 1350 }); b.gap(900, -80); b.flat(240); return b; }
// girders sliding to and fro over a pit, out of step with each other
function moverChain(b, rnd) { const n = 2 + ((rnd() * 2) | 0); b.flat(160); for (let i = 0; i < n; i++) b.mover(120 + i * 300, -20 - (i % 2) * 40, 150, 140, 0, { period: 2.6 + i * 0.4, off: i * 0.9 }); b.gap(160 + n * 300 + 100); b.flat(240); return b; }
// girders blinking in and out in a wave
function blinkBridge(b, rnd) { const n = 4 + ((rnd() * 2) | 0); b.flat(160); for (let i = 0; i < n; i++) b.platform(150 + i * 190, -30 - (i % 3) * 30, 130, { phase: { period: 2.4, on: 1.5, off: i * 0.35 } }); b.gap(150 + n * 190 + 80); b.flat(240); return b; }
// a hall of pistons slamming down, out of step: time your runs
function pistonHall(b, rnd) { b.flat(200); const n = 3 + ((rnd() * 2) | 0); for (let i = 0; i < n; i++) b.flat(250).piston(-125, { period: 2.2 + (i % 2) * 0.5, off: i * 0.7 }); b.flat(260); return b; }
// lasers blinking across the way
function laserHall(b, rnd) { b.flat(200); const n = 3 + ((rnd() * 2) | 0); for (let i = 0; i < n; i++) b.flat(230).laser(-115, 300, { period: 2.4, on: 1.1, off: i * 0.6 }); b.flat(260); return b; }
// conveyor belts running against you, with a gap to jump between them
function beltRun(b) { b.flat(160); b.conveyor(420, -260, { g: 3 }); b.gap(200, -60); b.conveyor(420, -300, { g: 3 }); b.flat(240); return b; }
// ice: a slide downhill, and a jump you have to take at speed
function iceJump(b) { b.flat(120); b.iceSlope(600, 220); b.ice(200); b.gap(380, -30); b.flat(240); return b; }
// a switch bridge: the lever puts out one set of girders; on the pillar in the middle, flip it for the other set
function flipBridge(b, id) {
  b.flat(240).lever(-70, id);
  b.platform(130, -10, 130, { sw: id }).platform(320, -40, 130, { sw: id }); b.gap(520, -40);
  b.flat(200).lever(-80, id);
  b.platform(130, -30, 130, { sw: id, inv: true }).platform(330, -10, 130, { sw: id, inv: true }); b.gap(520, 0); b.flat(240); return b;
}
// three targets, one shutter: hit all three before they reset
function targetRace(b, id) {
  const ids = [id + 'a', id + 'b', id + 'c'];
  b.flat(180).sign(-60, -200, SIGN('Three targets, one shutter: hit all three before they reset.'));
  b.flat(700).lever(-560, ids[0], { shot: true, time: 6, dy: -300 }).lever(-320, ids[1], { shot: true, time: 6, dy: -420 }).lever(-90, ids[2], { shot: true, time: 6, dy: -280 });
  b.flat(200); b.shutter(0, ids); b.flat(200); return b;
}
/* ---------------- set pieces ---------------- */
// a runaway boulder: once you are on the slope it comes rolling after you. Keep ahead of it and jump the gap at the
// bottom; it goes over the edge and smashes
function boulderRun(b) {
  b.cp(-20); b.flat(200).sign(-100, -210, SIGN('Is that… rumbling? RUN. Do not stop till you are over the gap.'));
  const x0 = b.x, yt = b.y;
  b.flat(200); b.slope(900, 260, { g: 5 }); b.flat(300, { g: 2 }); b.hill(420, 70, { g: 3 }); b.flat(220);
  const x1 = b.x; b.gap(280, 0); b.flat(320, { g: 2 });
  b.zones.push({ k: 'boulder', x0, x1: x1 + 40, ax: x0, ex: x1 + 40, yt, r: 70, vmax: 700, y0: yt - 600, y1: b.y + 400 });
  b.cp(-120);   // (made it: a checkpoint)
  return b;
}
// a zip line over a gap: jump up, catch the wire, whizz down it (JUMP lets go)
function zipLine(b, len, drop) {
  b.cp(-20); b.flat(260).sign(-130, -210, SIGN('A zip line! Jump up and grab the wire. JUMP again to let go.'));
  const sx = b.x - 60, sy = b.y - 150;
  b.gap(len, drop); b.flat(340, { g: 2 });
  b.zones.push({ k: 'zip', x0: sx, y0: Math.min(sy, b.y - 170), x1: b.x - 280, y1: Math.max(sy, b.y - 170), ax: sx, ay: sy, ex: b.x - 280, ey: b.y - 170 });
  b.gearArc(6, -len - 200, -260, len - 100, -drop * 0.5 - 30);
  b.cp(-120);   // (made it: a checkpoint)
  return b;
}
// barrel cannons over a pit: jump into the first, and JUMP fires you out as it swings round to the next
function cannonRun(b, n) {
  b.cp(-20); b.flat(240).sign(-120, -210, SIGN('Barrel cannons! Jump in, then press JUMP to fire yourself at the next one.'));
  const x0 = b.x;
  for (let i = 0; i < n; i++) b.zones.push({ k: 'cannon', x: x0 + 120 + i * 360, y: b.y - 110 - i * 50, a0: -1.45, a1: -0.25, spd: 1.8 + i * 0.3, pow: 1000 + i * 40 });
  b.gap(120 + n * 360 + 140, -n * 50 + 20); b.flat(320, { g: 3 });
  b.cp(-120);   // (made it: a checkpoint)
  return b;
}
// a bumper car arena: ram the other cars hard enough and they go flying
function bumperArena(b, n) {
  b.cp(-20); b.flat(200).sign(-100, -210, SIGN('Bumper cars! Ram the others at full speed and they go flying. Slowly, and you bounce.'));
  const x0 = b.x; b.flat(1500, { g: 4 });
  b.zones.push({ k: 'ride', kind: 'bumper', x0, x1: b.x, y0: b.y - 400, y1: b.y + 60, ty: b.y - 80 });
  for (let i = 0; i < n; i++) b.foes.push({ k: 'bumper', x: x0 + 400 + i * 380, y: b.y - 0, vx: i % 2 ? -240 : 220, range: 260 });
  b.flat(240);
  b.cp(-120);   // (made it: a checkpoint)
  return b;
}
// a shaft with lava rising up it: climb the girders before it gets you
function lavaShaft(b, h) {
  b.cp(-20); b.flat(200).sign(-100, -210, SIGN('A shaft. The floor is very hot. And… is it getting closer? CLIMB!'));
  const X = b.x, Y = b.y;
  b.block(-40, -h - 300, 40, h + 300 - 142, 'plate');   // (its foot 142 up, like a chimney's: you walk in under it)
  b.flat(460);
  const n = Math.ceil(h / 120);
  for (let k = 1; k <= n; k++) b.platform(k % 2 ? -420 : -230, -k * (h / n) + 10, 180);
  b.cliff(-h); b.flat(320, { g: 3 });
  b.haz.push({ k: 'molten', x0: X, x1: X + 460, y: Y + 60, y0: Y + 60, ytop: Y - h + 90, rise: 95 });
  b.cp(-120);   // (made it: a checkpoint)
  return b;
}
Object.assign(RustyPants.pieces, { lavaShaft, boulderRun });   // (the story's escape from the Furnace uses them: js/saga2.js)
// a lift ride with an ambush: scrap keeps dropping in while you go up
function ambushLift(b, h) {
  b.flat(120).sign(-60, -210, SIGN('A long ride up. Hold on to your pants: we are not alone.'));
  const x0 = b.x; elevator(b, h);
  b.zones.push({ k: 'ambush', x0: x0 - 40, x1: x0 + 400, y0: b.y - 200, y1: b.y + h + 60, n: 5, left: 5, cd: 0.6 });
  return b;
}
// the umbrella: a wide gap with warm air rising in the middle. Hold JUMP while falling to glide
function glideGap(b, len, drop) {
  b.cp(-20); b.flat(260).sign(-130, -210, SIGN('An umbrella stand! Hold JUMP while you fall to float. Warm air lifts you.'));
  const x0 = b.x - 100, y0 = b.y;
  b.gap(len, drop); b.flat(340, { g: 2 });
  b.zones.push({ k: 'glide', x0, x1: b.x, y0: y0 - 900, y1: Math.max(y0, b.y) + 900 });
  b.zones.push({ k: 'updraft', x0: x0 + len * 0.45, x1: x0 + len * 0.45 + 220, y0: y0 - 700, y1: Math.max(y0, b.y) + 900 });
  b.gearArc(7, -len - 260, -320, len - 100, 120);
  b.cp(-120);   // (made it: a checkpoint)
  return b;
}
// a ride: a minecart on rails, a raft over the lava, a roller coaster. It carries you along at speed; you JUMP the gaps
// (over the lava for the raft). track: [['slope', dx, dy] | ['hill', len, h] | ['flat', len] | ['gap', len, dy]]
const RIDE_SIGN = { board: 'A sandboard! Downhill builds speed and nothing slows you. JUMP off the lips!', bumper: '', cart: 'Hop in the minecart: it rolls by itself. JUMP the gaps in the rails!', raft: 'Hop on the raft: it skims the lava by itself. JUMP the gaps!', coaster: 'All aboard the coaster! It goes by itself. JUMP the gaps in the track!' };
function rideRun(b, kind, track, o) {
  o = o || {};
  b.flat(260).sign(-130, -210, SIGN(RIDE_SIGN[kind]));
  const x0 = b.x; let lo = b.y, hi = b.y;
  b.flat(220);
  for (const [k, a, c] of track) {
    if (k === 'slope') b.slope(a, c); else if (k === 'hill') b.hill(a, c); else if (k === 'flat') b.flat(a, { g: 2 }); else if (k === 'ramp') b.ramp(a, c);
    else if (kind === 'raft') b.molten(a, c || 0).gearArc(4, -a + 40, -200, a - 80, 90); else b.gap(a, c || 0).gearArc(4, -a + 40, -200, a - 80, 90);
    lo = Math.min(lo, b.y - (k === 'hill' ? c : 0)); hi = Math.max(hi, b.y);
  }
  if (o.high) {
    // the high track: a target over the rails, and while it is lit a girder track runs high above, gears all along it
    b.items.push({ k: 'lever', id: o.high, x: x0 + 520, y: lo - 230, time: 0, shot: true, once: true, col: b.swCol(o.high) });
    for (let x = x0 + 800; x < b.x - 300; x += 380) { b.chains.push({ kind: 'oneway', pts: [[x, lo - 300], [x + 340, lo - 300]], phase: null, style: 'switch', sw: o.high, inv: false, col: b.swCol(o.high) }); b.items.push({ k: 'gear', x: x + 170, y: lo - 340 }); }
  }
  b.flat(160); b.zones.push({ k: 'ride', kind, x0, x1: b.x, y0: lo - 700, y1: hi + 120, ty: lo - 60 });   // (ty: just over the track, where the rails are looked for)
  b.flat(300);
  return b;
}
RustyPants.pieces.rideRun = rideRun;   // (the story's last train chase uses it: js/saga3.js)
// an optional climb to a golden cog (three hide in every map)
function cogPerch(b, i, rnd) { b.flat(120); const n = 3 + ((rnd() * 2) | 0); for (let k = 0; k < n; k++) b.platform(60 + (k % 2) * 200, -(k + 1) * 125, 130); b.items.push({ k: 'cog', ci: i, x: b.x + 60 + ((n - 1) % 2) * 200 + 65, y: b.y - n * 125 - 60 }); b.flat(460); return b; }
// a key up a short girder stair, for a locked door storeys further on
function keyNook(b, name) { b.flat(160).sign(-80, -200, SIGN('A key! It opens a locked gate further up. Grab it on the way.')); b.flat(420).key(-210, -60, name); b.flat(160); return b; }
// which challenges suit which place
const CHALLENGES = {
  any: ['halfpipe', 'rollers', 'stones', 'bounceGap', 'moverChain', 'blinkBridge', 'flipBridge', 'targetRace', 'wallRun', 'loopRun'],
  yard: ['beltRun', 'pistonHall'], factory: ['beltRun', 'pistonHall', 'laserHall'], lab: ['laserHall', 'pistonHall'], city: ['laserHall'],
  winter: ['iceJump', 'iceJump'], castle: ['pistonHall', 'laserHall'], mine: ['beltRun', 'pistonHall'], magma: ['pistonHall', 'beltRun'], temple: ['laserHall'], blossom: ['stones', 'bounceGap'], abyss: ['moverChain'], manor: ['flipBridge', 'pistonHall'], carnival: ['bounceGap', 'loopRun', 'halfpipe', 'targetRace'],
};
const CH_FN = { halfpipe, rollers, loopRun, wallRun, stones, bounceGap, moverChain, blinkBridge, pistonHall, laserHall, beltRun, iceJump, flipBridge, targetRace };

/* ================= square maps =================
   A level is a stack of storeys, built one at a time like any other strip of level, then stacked: the first runs
   right, the next is flipped to run left above it, the next right again... (so you go right, up, left, up, right).
   At each turn a shaft climbs from the end of one storey to the start of the next: girders, a wall-jump chimney, a rope,
   a lift, an elevator, a bounce pad, crumbling or blinking girders (whichever fits the height, never the same twice
   running). Storeys above the first stand on slabs, so a pit in one drops you to the storey below, not to your doom.
   map([storey, storey, ...], { seed }) returns a build function; each storey is a function of a Builder. */
const SLAB = 150, CLEAR = 270;
const at = (b, x, y, f) => { const sx = b.x, sy = b.y; b.x = x; b.y = y; f(); b.x = sx; b.y = sy; };
// each climb: how wide its shaft is, which heights it can do, and how to build it (shaft floor at (X, Y), lip at (X, Y - H), exit to the left)
const CLIMBS = {
  girders:  { w: 420, ok: H => H >= 150, build(b, X, Y, H) {
    const n = Math.max(1, Math.ceil(H / 116) - 1), s = H / (n + 1);
    for (let k = 1; k <= n; k++) { const left = (n - k) % 2 === 0; at(b, X + (left ? 30 : 250), Y - k * s, () => b.platform(0, 0, 140, { g: k % 3 ? 0 : 1 })); } } },
  crumbles: { w: 420, ok: H => H >= 300 && H <= 800, build(b, X, Y, H) {
    const n = Math.max(1, Math.ceil(H / 112) - 1), s = H / (n + 1);
    for (let k = 1; k <= n; k++) { const left = (n - k) % 2 === 0; at(b, X + (left ? 30 : 250), Y - k * s, () => b.crumble(0, 0, 140)); } } },
  blink:    { w: 420, ok: H => H >= 300, build(b, X, Y, H) {
    const n = Math.max(1, Math.ceil(H / 116) - 1), s = H / (n + 1);
    for (let k = 1; k <= n; k++) { const left = (n - k) % 2 === 0; at(b, X + (left ? 30 : 250), Y - k * s, () => b.platform(0, 0, 140, { phase: { period: 3.2, on: 2.2, off: k * 0.8 } })); } } },
  chimney:  { w: 230, ok: H => H >= 300, build(b, X, Y, H) {
    // a wall hanging down under the lip: wall-jump between it and the shaft's outer wall
    b.chains.push({ kind: 'block', closed: true, style: 'plate', pts: [[X - 60, Y - H], [X, Y - H], [X, Y - 142], [X - 60, Y - 142]] });
    // a tall one gets a girder to land on every 320 px or so (one slip no longer drops you all the way down)
    const n = Math.floor(H / 320); for (let k = 1; k <= n; k++) b.chains.push({ kind: 'oneway', pts: [[X, Y - H * k / (n + 1)], [X + 70, Y - H * k / (n + 1)]], style: 'girder', phase: null, sw: null, inv: false, col: 0 }); } },
  rope:     { w: 300, ok: H => H >= 300 && H <= 760, build(b, X, Y, H) { at(b, X + 90, Y, () => b.rope(0, -H - 130, H + 30, { chain: !!b.chainy })); } },
  spring:   { w: 360, ok: H => H >= 300 && H <= 620, build(b, X, Y, H) { at(b, X + 200, Y, () => b.spring(0, Math.sqrt(2 * 2300 * (H + 190))).gears(4, -150, -H * 0.4, -150, -H * 0.9)); } },
  elevator: { w: 320, ok: H => H >= 300 && H <= 1100, build(b, X, Y, H) { at(b, X + 6, Y, () => b.mover(0, -40, 170, 0, -(H - 40), { period: 3 + H / 240 })); } },
  lift:     { w: 300, ok: H => H >= 300, build(b, X, Y, H) { at(b, X + 10, Y, () => b.lift(0, 300, H + 70)); } },
};
function map(storeys, o) {
  o = o || {};
  return b => {
    const rnd = mulberry(o.seed || storeys.length * 977 + 13), sw = b.swIds || (b.swIds = []);
    // (a checkpoint at the start of every storey after the first: the top of each climb; no challenge in the last
    // storey: it would come after the exit door)
    // and mixed in: a challenge after most storeys (never the same twice in a map), three golden cogs up optional
    // climbs, and (in maps of three storeys or more) a key found on one storey for a locked door on a later one
    const n = storeys.length, pool = CHALLENGES.any.concat(CHALLENGES[b.theme] || []), used = new Set();
    const keyFrom = n >= 3 ? (rnd() * (n - 2)) | 0 : -1, keyTo = keyFrom >= 0 ? keyFrom + 1 + ((rnd() * (n - 1 - keyFrom)) | 0) : -1;
    const cogAt = [0, 1, 2].map(() => (rnd() * n) | 0);
    const S = storeys.map((fn, i) => {
      const sb = new Builder(); sb.swIds = sw; sb.chainy = !!o.chainy; sb.theme = b.theme; if (i) sb.cp(70);
      if (i === keyTo && o.extra !== false) { sb.flat(200).sign(-80, -210, SIGN('Locked. The key is somewhere on the way up: look around.')); sb.lockDoor(0, 'map'); sb.flat(160); }
      fn(sb); sb.flat(160).cp(-80);
      if (o.extra !== false && rnd() < 0.8 && i < n - 1) { let k = null; for (let t = 0; t < 10 && (!k || used.has(k)); t++) k = pool[(rnd() * pool.length) | 0]; used.add(k); sb.flat(160).cp(-80); CH_FN[k](sb, k === 'flipBridge' || k === 'targetRace' ? 'x' + i : rnd); }
      if (o.extra !== false) cogAt.forEach((at, ci) => { if (at === i) cogPerch(sb, ci, rnd); });
      if (i === keyFrom && o.extra !== false) keyNook(sb, 'map');
      sb.flat(240); return sb;
    });
    const W = Math.max(...S.map(sb => sb.x)) + 40;
    for (const sb of S) if (sb.x < W) sb.flat(W - sb.x);
    // stack them column by column: each storey sits just clear of what is actually under it (a tall tower in the middle
    // of one storey only pushes up the part of the next one above it). Ground stands on a slab under its lowest point.
    const BIN = 80, all = sb => sb.chains.concat(sb.cur ? [sb.cur] : []);
    const absX = (i, x) => i % 2 ? W - x : x;
    const tops = S.map((sb, i) => { const t = new Map(), put = (x, y) => { const k = Math.floor(absX(i, x) / BIN); if (!t.has(k) || y < t.get(k)) t.set(k, y); };
      for (const c of all(sb)) if (!c.sky) for (let j = 0; j < c.pts.length; j++) { const p = c.pts[j], q = c.pts[j + 1] || p; for (let u = 0; u <= 1; u += 0.25) put(p[0] + (q[0] - p[0]) * u, p[1] + (q[1] - p[1]) * u); }
      for (const r of sb.ropes) put(r.x, r.y - 40); for (const it of sb.items) put(it.x, it.y - 70); return t; });
    const bots = S.map((sb, i) => { const t = new Map();
      for (const c of all(sb)) { if (c.pts.length < 2) continue; const y = Math.max(Math.max(...c.pts.map(p => p[1])) + (c.kind === 'ground' ? SLAB : 20), c.face !== undefined ? c.face + 150 + 40 : -Infinity); if (c.kind === 'ground') c.base = y;   // (a cliff with a secret tunnel in its foot reaches down past the tunnel, so the rock hides it)
        for (const p of c.pts) { const k = Math.floor(absX(i, p[0]) / BIN); for (const kk of [k - 1, k, k + 1]) if (!t.has(kk) || y > t.get(kk)) t.set(kk, y); } }
      for (const h of sb.haz) if (h.k === 'molten') h.base = h.y + SLAB; return t; });
    const oy = [0];
    for (let i = 1; i < S.length; i++) { let best = Infinity, bk = null; for (const [k, yb] of bots[i]) if (tops[i - 1].has(k)) { const v = oy[i - 1] + tops[i - 1].get(k) - CLEAR - yb; if (v < best) { best = v; bk = [k * BIN, tops[i - 1].get(k) | 0, yb | 0]; } } oy[i] = Math.min(best, oy[i - 1] + S[i - 1].y - CLEAR - SLAB); if (globalThis.MAPWHY) MAPWHY.push({ i, bk, end: S[i - 1].y | 0, top0: Math.min(...tops[i - 1].values()) | 0 }); }
    // a gate's wall up into the sky only needs to reach the slab of the storey above it
    S.forEach((sb, i) => { if (i === S.length - 1) return; for (const c of sb.chains) { if (!c.sky) continue; const k = Math.floor(absX(i, c.pts[0][0]) / BIN);
      let yb = -Infinity; for (const kk of [k - 1, k, k + 1]) if (bots[i + 1].has(kk)) yb = Math.max(yb, bots[i + 1].get(kk)); if (yb === -Infinity) continue;
      const top = oy[i + 1] + yb - oy[i] - 20; c.pts[0][1] = c.pts[1][1] = Math.min(c.pts[2][1] - 40, top); } });
    S[0].chains.forEach(c => { delete c.base; }); if (S[0].cur) delete S[0].cur.base; S[0].haz.forEach(h => { delete h.base; });
    // a step inside a storey (a cliff up or down) has no face of its own once the ground is slabs: put one in, from the
    // higher ground down to the lower ground's slab, or a chimney has only one wall to climb. (Put in after the storeys
    // are stacked, so it never changes how they stack: it sits in columns already kept clear for that lower slab.)
    S.forEach((sb, i) => {
      if (!i) return;
      const gs = sb.chains.filter(c => c.kind === 'ground' && c.pts.length > 1);
      for (let j = 1; j < gs.length; j++) {
        const a = gs[j - 1].pts, b2 = gs[j], pa = a[a.length - 1], pb = b2.pts[0];
        if (Math.abs(pa[0] - pb[0]) > 4 || Math.abs(pa[1] - pb[1]) < 60 || b2.face !== undefined) continue;
        const up = pb[1] < pa[1], hi = Math.min(pa[1], pb[1]), lo = Math.max(pa[1], pb[1]), x0 = up ? pb[0] : pa[0] - 40;
        sb.chains.push({ kind: 'block', closed: true, style: 'edge', pts: [[x0, hi + 6], [x0 + 40, hi + 6], [x0 + 40, lo + SLAB - 20], [x0, lo + SLAB - 20]] });
      }
    });
    // the climbs
    let last = null;
    S.forEach((sb, i) => {
      if (i === S.length - 1) return;
      const X = sb.x, Y = sb.y, H = (oy[i] + Y) - oy[i + 1];
      const pool = Object.keys(CLIMBS).filter(k => CLIMBS[k].ok(H) && k !== last && (!o.climbs || o.climbs.includes(k)));
      const k = pool.length ? pool[(rnd() * pool.length) | 0] : 'girders', C = CLIMBS[k]; last = k;
      if (globalThis.MAPLOG) MAPLOG.push([k, H | 0]);
      sb.inTunnel = true; sb.flat(C.w); sb.inTunnel = false;
      C.build(sb, X, Y, H);
      sb.chains.push({ kind: 'block', closed: true, style: 'edge', pts: [[X + C.w, Y - H - 900], [X + C.w + 80, Y - H - 900], [X + C.w + 80, Y + 4], [X + C.w, Y + 4]] });
      (sb.route || (sb.route = [])).push({ x: X - 40, y: Y - H });
    });
    S.forEach((sb, i) => b.absorb(sb, { ox: 0, oy: oy[i], mirror: i % 2 === 1, w: W }));
  };
}




/* ================= Chapter 1: Green Valley ================= */
zone({ name: 'Green Valley', sub: 'Sunny hills, windmills, and something mowing the meadow', theme: 'meadow', intro: 'intro', outro: 'out1', door: 'ch1' }, [
  { id: 'gv1', name: 'Daisy Downs', tip: 'The basics: run, jump, climb, bounce, slide, wall-jump, and your first levers.',
    build: map([
      b => {
        b.spawn(150);
        b.flat(420).sign(-150, -170, SIGN('Hold D to run. Keep holding: you pick up speed.', 'Hold ▶ to run. Keep holding: you pick up speed.'));
        b.flat(300, { g: 3 });
        b.flat(240).sign(-60, -180, SIGN('SPACE jumps. Hold it to jump higher.', 'Tap JUMP. Hold it to jump higher.'));
        b.block(200, -80, 120, 80, 'crate').gearArc(5, 150, -140, 220, 50);
        b.hill(480, 70, { g: 2 });
        b.gearArc(6, 20, -90, 240, 110).gap(240);
        b.valley(480, 40, { g: 4 }).beetle(-200, 140).sign(-440, -190, SIGN('Scrap Beetle! Jump on its back, or slide into it. Or creep past: hold S, and it hardly notices you.', 'Scrap Beetle! Jump on its back, or slide into it. Or creep past: hold ▼, and it hardly notices you.'));
      },
      b => {
        b.cp(-40);
        b.flat(200).sign(-100, -190, SIGN('Ledges: jump up them one at a time.'));
        stepsUp(b, 3, 110, 220, { g: 2 });
        b.flat(100).sign(-20, -210, SIGN('Levers work shutters. Stand next to one and press W.', 'Levers work shutters. Stand next to one and push ▲.'));
        leverGate(b, 'g1');
        roofs(b, [[180, -40, 260], [200, -60, 220], [160, -60, 300]], { g: 3 });
      },
      b => {
        b.flat(200).sign(-100, -200, SIGN('Bounce pads throw you sky high. Steer in the air!'));
        springUp(b, 360, { g: 1 });
        b.hill(400, 60, { g: 4 }).sign(-200, -200, SIGN('Hold S to slide. Slides fit through pipes. Jump right as you land for a flip!', 'Hold ▼ to slide. Slides fit through pipes. Jump right as you land for a flip!'));
        b.flat(160); b.pipe(380, { g: 4, gh: 22 }); b.flat(200);
        b.cp(-80);
        b.flat(160).sign(-60, -210, SIGN('Ropes! Jump into one to grab it, hold D to swing, and jump to let go at the top of the swing.', 'Ropes! Jump into one to grab it, hold ▶ to swing, and jump to let go at the top of the swing.')); ropeGap(b, 1);
      },
      b => {
        b.flat(200).gun('pistol', -60, -40).sign(-60, -180, SIGN('A pistol! Aim with the arrow keys (or the mouse), shoot with J (or click).', 'A pistol! Drag the FIRE stick to aim and shoot.'));
        b.valley(340, 40).sign(-40, -210, SIGN('Targets are switches too. Shoot the one across the slag to lower the bridge.'));
        targetBridge(b, 'g2', 720);
        b.flat(200).sign(-120, -190, SIGN('A wall in the way? Jump at it, then jump again as you touch it to bounce off.'));
        chimney(b, 230, 380, { g: 2 });
      },
      b => {
        b.hill(560, 80, { g: 5 }).drone(-220, -280).sign(-460, -190, SIGN('Laser Drones line you up, then fire. Shoot them down, or jump on top of them.'));
        b.platform(-380, -115, 150).platform(-200, -230, 180).bp(-110, -290).oil(-60, -270);
        b.cp(-80);
        b.flat(100).sign(-20, -220, SIGN('A lever with a clock is a race: pull it, then wall-jump up before the shutter drops!'));
        timedClimb(b, 'g3', 420);
      },
      b => {
        b.flat(300, { g: 3 }).beetle(-120, 100);
        b.flat(400).door(180).sign(40, -200, SIGN('Doors take you onward. Press W at a door.', 'Doors take you onward. Push ▲ at a door.'));
        b.hill(500, 70);
      },
    ], { seed: 7919 }) },
  { id: 'gv2', name: 'Windmill Hills', tip: 'Up the hill: a girder climb, a flip tower, and a shutter that needs two levers.',
    build: map([
      b => {
        b.spawn(150); b.flat(400, { g: 3 }).sign(-150, -210, SIGN('A pond! You float. JUMP is a swim stroke, and a jump at the surface leaps you out.'));
        b.pool(460, 200).gearArc(5, -440, -60, 420, 50); b.flat(200);
        b.hill(700, 110, { g: 6 }).beetle(-150, 110);
        roofs(b, [[180, -80, 260], [200, -90, 240], [180, -100, 300]], { g: 3 });
      },
      b => {
        b.flat(160).beetle(-80, 70);
        ledges(b, 480, { g: true });
        b.flat(300, { g: 3 }).drone(-150, -260);
        b.cp(-100);
        b.flat(160).sign(-60, -220, SIGN('Hold W on a rope to climb it, then swing and jump off at the top.', 'Hold ▲ on a rope to climb it, then swing and jump off at the top.')); ropeClimb(b, 480);
      },
      b => {
        b.flat(60).sign(-30, -230, SIGN('Coloured girders come and go with the lever of the same colour. Flip it on every floor.'));
        b.secretAt('door'); flipTower(b, 'w1', 3);
        b.hill(360, 50, { g: 3 }).beetle(-180, 140);
        b.cp(-80);
        springUp(b, 400);
      },
      b => {
        b.flat(240); perch(b); b.valley(500, 40, { g: 3 });
        chimney(b, 240, 520, { g: 2 });
      },
      b => {
        b.flat(300, { g: 3 }).drone(0, -300);
        b.cp(-100);
        b.flat(160).sign(-60, -230, SIGN('A hook point. The Grapple Hook (Scrapyard Shop) swings you across with L; or climb down and back up.', 'A hook point. The Grapple Hook (Scrapyard Shop) swings you across; or climb down and back up.')); hookDip(b);
        b.flat(60).sign(-30, -230, SIGN('Two stripes on that shutter: it needs both levers.'));
        twoLevers(b, 'w2', 'w3');
      },
      b => {
        b.slope(600, 180, { g: 5 }); b.flat(200); b.ramp(240, -110); b.gap(380, 40).gearArc(7, -400, -170, 380, 140);
        b.hill(400, 60, { g: 3 }).beetle(-200, 150);
        floodPit(b, 'w9', 400, 380);
        b.door(200); b.valley(400, 40);
      },
    ], { seed: 15838 }) },
  { id: 'gv3', name: 'Treetop Tumble', tip: 'Up into the treetops: a race against the clock, a tall flip tower, and a bridge to shoot down.',
    build: map([
      b => {
        b.spawn(150); b.flat(400, { g: 3 });
        stepsUp(b, 2, 120, 240, { g: 2 });
        roofs(b, [[180, -100, 200], [180, -90, 200], [200, -80, 240]], { g: 2 });
      },
      b => {
        b.flat(100); b.platform(120, -60, 160, { g: 2 }).platform(380, -130, 160, { g: 2 }).platform(640, -60, 160, { g: 2 }).drone(400, -340); b.gap(900, 60);
        b.hill(400, 60, { g: 3 }).beetle(-200, 150);
        b.cp(-100);
        ropeGap(b, 3);
      },
      b => {
        chimney(b, 230, 600, { g: 2 });
        b.flat(300, { g: 3 });
        timedClimb(b, 't1', 480);
      },
      b => {
        b.flat(260, { g: 3 }).drone(-100, -300);
        b.cp(-80);
        b.flat(160).sign(-60, -230, SIGN('Gears strung over a dip: the Jet Dash (Scrapyard Shop, SHIFT in the air) takes you through them all.', 'Gears strung over a dip: the Jet Dash (Scrapyard Shop) takes you through them all.')); dashDip(b);
        roofs(b, [[200, -60, 220], [200, -80, 220], [240, 40, 260]], { g: 2 });
      },
      b => {
        b.flat(150); b.pipe(400, { g: 4, gh: 22 }); b.flat(200).beetle(-60, 60);
        flipTower(b, 't2', 4);
      },
      b => {
        b.flat(250); perch(b); b.hill(400, 60, { g: 3 }).drone(-100, -300);
        b.cp(-100);
        beaconRoom(b, 't3');
        b.flat(300, { g: 3 }).beetle(-150, 120);
      },
      b => {
        b.flat(200); b.pool(520, 240).gearArc(5, -500, -60, 480, 50); b.flat(200);
        b.door(200); b.valley(400, 40);
      },
    ], { seed: 23757 }) },
  { id: 'gv4', name: 'Bluebell Bluffs', tip: 'Up the bluffs: a flip tower, a lever gate and a long timed climb.',
    build: map([
      b => {
        b.spawn(150); b.flat(400, { g: 3 });
        stepsUp(b, 2, 120, 220, { g: 2 });
        b.flat(200).beetle(-100, 80);
        keyHunt(b, 'bluebell');
        b.flat(300, { g: 3 }).drone(-100, -280);
      },
      b => {
        b.cp(-100);
        ropeClimb(b, 520);
        roofs(b, [[200, -80, 240], [200, -80, 220], [220, 60, 280]], { g: 2 });
        leverGate(b, 'b2');
      },
      b => {
        b.flat(200); perch(b); b.hill(460, 60, { g: 3 }).beetle(-200, 140);
        b.cp(-80);
        ropeGap(b, 2); hookDip(b);
      },
      b => {
        timedClimb(b, 'b3', 520);
        b.flat(300, { g: 3 }).drone(-100, -300);
        springUp(b, 400);
      },
      b => {
        b.flat(300, { g: 3 });
        b.secretAt('door'); elevator(b, 460);
        b.door(200); b.hill(400, 60);
      },
    ], { seed: 31676 }) },
  { id: 'gv5', name: 'Crystal Caverns', theme: 'cave', tip: 'Under the hills: swooping bats, crumbling ledges, and a key to find in the dark.',
    build: map([
      b => {
        b.spawn(150); b.flat(400, { g: 3 }).sign(-150, -210, SIGN('Bats! Swoopers dive when you pass under them. Stomp them, or chop them as they come.'));
        b.flat(300, { g: 3 }).swooper(-150, -240);
        crumbleRun(b, 3);
      },
      b => {
        b.flat(200).hopper(-100);
        b.cp(-60);
        ropeGap(b, 2, { chain: true });
      },
      b => {
        elevator(b, 420);
        b.flat(300, { g: 3 }).swooper(-100, -260).swooper(150, -300);
        b.flat(100).sign(-20, -220, SIGN('A locked door. Its key is somewhere up above.'));
        keyHunt(b, 'amethyst');
        b.flat(200).hopper(-80);
        b.cp(-60);
        ropeClimb(b, 440, { chain: true });
      },
      b => {
        crumbleRun(b, 4);
        b.flat(300); perch(b); b.valley(400, 40, { g: 3 }).swooper(-200, -260);
      },
      b => {
        b.secretAt('gears'); elevator(b, 480);
        b.flat(300, { g: 3 }).hopper(-150);
        comboRoom(b, 'cv', ['●', '▲', '■']);
        b.door(200); b.hill(400, 60);
      },
    ], { seed: 39595 }) },
  { id: 'gvb', name: 'Mower Max', boss: 'mower', tip: 'BOSS: jump the charge. When it crashes, stomp the open hatch.',
    build(b) {
      b.spawn(150); b.flat(500, { g: 4 }).sign(-250, -200, SIGN('Fresh-cut grass… and tyre marks. Something BIG is mowing the meadow.'));
      b.flat(160); b.bossArena('mower', 1500);
    } },
]);

/* ================= Chapter 2: The Scrapyard ================= */
zone({ name: 'The Scrapyard', sub: 'Junk heaps, crane towers, and your first mech', theme: 'yard', intro: 'ch2', outro: 'out2', door: 'ch2' }, [
  { id: 'sy1', name: 'Junk Mountain', tip: 'Car-wreck rooftops, two levers, a Wrecking Ball Mech and a race up the heap.',
    build: map([
      b => {
        b.spawn(150); b.flat(400, { g: 3 });
        stepsUp(b, 3, 120, 200, { g: 2 });
      },
      b => {
        b.flat(200).beetle(-100, 80);
        roofs(b, [[220, -40, 240], [200, -60, 200], [240, -80, 260], [200, 40, 300]], { g: 2 });
        b.flat(200); b.pipe(400, { g: 4, gh: 22 }); b.flat(200);
      },
      b => {
        b.cp(-100);
        ropeGap(b, 2, { chain: true });
        b.puddle(300); b.flat(160);
      },
      b => {
        springUp(b, 400);
        b.flat(400, { g: 4 }).drone(-200, -300).ammo(-100);
        twoLevers(b, 'j1', 'j2');
        b.flat(200).sign(-60, -200, SIGN('Wrecking Ball Mech! Armoured in front. SLIDE under the ball and the mech, then shoot the glowing core on its back.'));
      },
      b => {
        arena(b, 1100);
        b.flat(300, { g: 3 });
        chimney(b, 230, 560, { g: 2 });
      },
      b => {
        b.flat(300); perch(b); b.hill(500, 70, { g: 3 }).beetle(-150, 150);
        b.cp(-80);
        timedClimb(b, 'j3', 480);
      },
      b => {
        b.flat(300, { g: 3 }).drone(-100, -300);
        b.slope(800, 300, { g: 7 }); b.flat(200); b.ramp(240, -110); b.gap(400, 30).gearArc(7, -420, -170, 400, 140);
        b.hill(500, 70, { g: 4 }).beetle(-200, 150);
      },
      b => {
        crumbleRun(b, 4); b.secretAt('gears'); elevator(b, 480);
        b.door(200); b.hill(400, 60);
      },
    ], { seed: 47514 }) },
  { id: 'sy2', name: 'Crane Climb', tip: 'Straight up the crane yard: tall shafts, a four-floor flip tower and a race to the top.',
    build: map([
      b => {
        b.spawn(150); b.flat(400, { g: 3 }).sign(-200, -200, SIGN('Up, up, up. The crane yard goes all the way to the top.'));
        ledges(b, 600, { g: true });
        b.flat(300, { g: 3 }).beetle(-150, 120);
        chimney(b, 240, 700, { g: 3 });
      },
      b => {
        b.cp(80);
        ropeClimb(b, 560, { chain: true });
        b.flat(300, { g: 2 }).drone(0, -300);
        b.secretAt('door'); flipTower(b, 'c1', 4);
      },
      b => {
        b.flat(400, { g: 3 }).ammo(-100).beetle(-250, 150);
        b.cp(-100);
        hookDip(b);
        roofs(b, [[200, -100, 200], [200, -110, 200], [220, -100, 240]], { g: 2 });
      },
      b => {
        springUp(b, 420);
        b.flat(300); perch(b); b.valley(400, 40, { g: 3 }).drone(-100, -300);
        b.cp(-100);
        timedClimb(b, 'c2', 560);
      },
      b => {
        b.flat(300).beetle(-100, 100);
        b.flat(150); b.pipe(380, { g: 4, gh: 22 }); b.flat(250);
        ledges(b, 480);
      },
      b => {
        b.flat(300, { g: 3 }).drone(-100, -300);
        ferry(b, 760); keyHunt(b, 'crane');
        b.door(200); b.hill(400, 60);
      },
    ], { seed: 55433 }) },
  { id: 'sy3', name: 'Scrap Heap Rush', tip: 'One big loop, a mech, then levers, a flip tower and a target bridge on the way up.',
    build: map([
      b => {
        b.spawn(150); b.flat(400, { g: 3 });
        b.slope(700, 300, { g: 6 }); b.flat(200); b.loop(160, { g: 12 }); b.hill(450, 60, { g: 4 });
        roofs(b, [[220, -60, 240], [200, -80, 240], [220, -60, 300]], { g: 2 });
      },
      b => {
        b.flat(200).beetle(-100, 80);
        chimney(b, 240, 520, { g: 2 });
        b.cp(80); b.valley(400, 40, { g: 3 }).drone(-100, -300);
        ropeGap(b, 2, { chain: true });
      },
      b => {
        arena(b, 1100, { drone: true });
        b.flat(300, { g: 3 }).oil(-100);
        twoLevers(b, 'r1', 'r2');
      },
      b => {
        b.cp(-60);
        dashDip(b);
        flipTower(b, 'r3', 3);
      },
      b => {
        b.flat(300); perch(b); b.valley(500, 40, { g: 3 });
        b.cp(-100);
        targetBridge(b, 'r4', 760);
        b.flat(300).ammo(-100);
      },
      b => {
        timedClimb(b, 'r5', 520);
        b.hill(500, 70, { g: 4 }).beetle(-200, 150).drone(-100, -300);
        comboRoom(b, 'cy', ['■', '●', '▲']);
        b.door(200); b.hill(400, 60);
      },
    ], { seed: 63352 }) },
  { id: 'sy4', name: 'Crusher Canyon', tip: 'Two levers, a mech with a drone escort, then a four-floor tower.',
    build: map([
      b => {
        b.spawn(150); b.flat(400, { g: 3 });
        roofs(b, [[200, -60, 240], [220, -80, 220], [200, -60, 260]], { g: 2 });
        b.flat(200).beetle(-100, 80);
        chimney(b, 240, 560, { g: 2 });
      },
      b => {
        b.cp(80); b.flat(300, { g: 3 }).drone(0, -300);
        hookDip(b);
        twoLevers(b, 'k1', 'k2');
      },
      b => {
        b.flat(200);
        arena(b, 1100, { drone: true });
        b.flat(300, { g: 3 }).ammo(-100);
        b.cp(-100);
        ropeGap(b, 3, { chain: true });
      },
      b => {
        b.secretAt('door'); flipTower(b, 'k3', 4);
        b.flat(300); perch(b); b.hill(500, 70, { g: 3 }).beetle(-200, 150);
        timedClimb(b, 'k4', 480);
      },
      b => {
        beaconRoom(b, 'yb');
        b.flat(300); b.door(200); b.hill(400, 60);
      },
    ], { seed: 71271 }) },
  { id: 'sy5', name: 'Rust Dunes', theme: 'desert', tip: 'Out across the dunes: rolling spike wheels, turrets in the sand, and a combination lock.',
    build: map([
      b => {
        b.spawn(150); b.flat(400, { g: 3 }).sign(-150, -210, SIGN('Spiked Rollers cannot be stomped. Jump over them, or shoot and chop.'));
        b.hill(700, 120, { g: 6 }).roller(-350, 200);
        b.flat(300).turret(200); b.valley(400, 40, { g: 3 });
        ferry(b, 720);
      },
      b => {
        b.flat(200).roller(-100, 80);
        b.cp(-60);
        ropeGap(b, 2);
      },
      b => {
        b.flat(100).sign(-20, -220, SIGN('The door shows an order of symbols. Pull the levers in that order.'));
        comboRoom(b, 'dune', [SYMS[1], SYMS[2], SYMS[0]]);
        b.slope(600, 180, { g: 5 }).turret(-100);
        b.flat(300, { g: 3 }).roller(-150, 120);
      },
      b => {
        b.cp(-80);
        dashDip(b);
        elevator(b, 440);
      },
      b => {
        b.flat(300); perch(b); b.hill(400, 60, { g: 3 }).turret(-100);
        ferry(b, 760);
        b.flat(300).roller(-150, 100);
      },
      b => {
        crumbleRun(b, 4);
        b.door(200); b.hill(400, 60);
      },
    ], { seed: 79190 }) },
  { id: 'syb', name: 'The Junk King', boss: 'magnet', tip: 'BOSS: dodge the junk. When the magnet slams down, stomp it or shoot its core.',
    build(b) {
      b.spawn(150); b.flat(600, { g: 4 }).sign(-300, -200, SIGN('Everything that lands in this yard belongs to the Junk King.'));
      b.bossArena('magnet', 1600, { girders: [[300, -170, 220], [1080, -170, 220]] });
    } },
]);

/* ================= Chapter 3: The Assembly Line ================= */
zone({ name: 'The Assembly Line', sub: 'Conveyors, crushers and rivers of molten slag', theme: 'factory', intro: 'ch3', outro: 'out3', door: 'ch3' }, [
  { id: 'al1', name: 'Conveyor Run', tip: 'Belts, pistons, a bridge to shoot down over the slag, and a flip tower.',
    build: map([
      b => {
        b.spawn(150); b.flat(300, { g: 2 }).sign(-100, -190, SIGN('Conveyor belts push you along. Some push back.'));
        b.conveyor(700, 260, { g: 6 }); b.flat(100);
        b.piston(220, { period: 2.2 }); b.piston(520, { period: 2.2, off: 1.1 }); b.valley(700, 70, { g: 5 });
        b.molten(820, 0).block(-700, -40, 120, 1500, 'plate').block(-430, -90, 120, 1500, 'plate').block(-160, -40, 100, 1500, 'plate').gears(3, -640, -120, -110, -120);
      },
      b => {
        b.valley(400, 40, { g: 3 }).beetle(-200, 150);
        b.cp(-60);
        ropeGap(b, 2, { chain: true });
      },
      b => {
        b.conveyor(600, -220, { g: 5 }).piston(-300, { period: 2.0 });
        stepsUp(b, 3, 120, 200, { g: 2 });
      },
      b => {
        b.flat(300).drone(-100, -300).ammo(-200);
        chimney(b, 230, 520, { g: 2 });
        b.flat(300).piston(150, { period: 1.8 });
        targetBridge(b, 'a1', 760);
      },
      b => {
        b.cp(-80);
        b.flat(100);
        b.secretAt('gears'); flipTower(b, 'a2', 3);
        b.conveyor(700, 280, { g: 6 }).beetle(-400, 150);
        b.flat(300); perch(b); b.flat(400, { g: 3 }).oil(-100);
      },
      b => {
        keyHunt(b, 'foreman');
        b.door(200); b.hill(400, 60);
      },
    ], { seed: 87109 }) },
  { id: 'al2', name: 'Piston Shaft', tip: 'Straight up. Wall-jump the shafts, race the clock and keep out of the slag.',
    build: map([
      b => {
        b.spawn(120); b.flat(400, { g: 3 }).sign(-150, -190, SIGN('The shaft goes up. Way up. Bounce wall to wall.'));
        chimney(b, 240, 560, { g: 2 });
        b.flat(300, { g: 3 }).piston(150, { period: 2.2 });
        b.flat(300); b.molten(220, -60);
        b.flat(200).gear(100, -60);
        timedClimb(b, 'p1', 640);
      },
      b => {
        b.cp(-60);
        ropeClimb(b, 600, { chain: true });
        b.hill(360, 50, { g: 3 }).beetle(-150, 120);
        b.platform(100, -140, 160); b.platform(330, -280, 160); b.platform(100, -420, 160, { g: 2 }); b.platform(330, -560, 160); b.platform(410, -700, 180);
        b.gears(4, 180, -200, 180, -500).drone(450, -500);
        b.hill(600, 80); b.cliff(-820);
      },
      b => {
        b.flat(320, { g: 3 }).piston(120, { period: 2.0 }).piston(240, { period: 2.0, off: 1.0 });
        b.flat(200);
        chimney(b, 250, 700, { g: 2 });
      },
      b => {
        b.cp(80);
        b.flat(300, { g: 2 }).ammo(-60);
        flipTower(b, 'p2', 3);
      },
      b => {
        b.flat(240, { g: 2 }).drone(100, -300);
        b.molten(260, -40).gearArc(5, -280, -110, 260, 120);
        b.flat(220).oil(-80);
        chimney(b, 220, 600);
      },
      b => {
        b.flat(760, { g: 2 }).block(-460, -760, 60, 610, 'plate').block(-200, -760, 60, 610, 'plate').bp(-300, -800).gears(3, -300, -300, -300, -600);
        b.flat(300, { g: 3 }).piston(150, { period: 1.6 });
        b.secretAt('door'); springUp(b, 420);
      },
      b => {
        elevator(b, 520); crumbleRun(b, 4);
        b.flat(300).beetle(-100, 100).door(220); b.valley(400, 40);
      },
    ], { seed: 95028 }) },
  { id: 'al3', name: 'The Foundry', tip: 'Slag rivers, crushers, two mechs, a race up the shaft and a flip tower out.',
    build: map([
      b => {
        b.spawn(150); b.flat(400, { g: 3 });
        stepsUp(b, 2, 120, 240, { g: 2 });
        b.conveyor(500, 300, { g: 4 });
        b.molten(300, -20).gearArc(6, -320, -110, 300, 140);
        b.flat(200); b.molten(700, 0).block(-560, -60, 140, 1500, 'plate').block(-300, -110, 140, 1500, 'plate').drone(-400, -380);
      },
      b => {
        b.hill(500, 70, { g: 4 }).beetle(-150, 150);
        b.piston(80, { period: 1.8 }).piston(220, { period: 1.8, off: 0.6 }).piston(360, { period: 1.8, off: 1.2 });
        b.conveyor(500, 200, { g: 4 });
        b.cp(0); b.flat(160);
        hookDip(b);
      },
      b => {
        arena(b, 1100, { drone: true });
        b.flat(300, { g: 3 }).ammo(-100);
        timedClimb(b, 'f1', 520);
      },
      b => {
        b.flat(300, { g: 3 }).beetle(-120, 100); perch(b); b.flat(300);
        b.cp(-120);
        ropeGap(b, 2, { chain: true });
      },
      b => {
        roofs(b, [[200, -60, 200], [220, -60, 200], [200, -40, 260]], { g: 2 });
        b.flat(200);
        arena(b, 1200);
      },
      b => {
        targetBridge(b, 'f2', 760);
        b.cp(-80);
        b.flat(100);
        flipTower(b, 'f3', 3);
      },
      b => {
        b.conveyor(600, 300, { g: 5 }).piston(-200, { period: 2.0 });
        comboRoom(b, 'ca', ['▲', '■', '●']);
        b.flat(200).door(120); b.hill(400, 60);
      },
    ], { seed: 102947 }) },
  { id: 'al4', name: 'Smelter Stack', tip: 'Belts and crushers, a bridge to shoot down, then straight up the stack.',
    build: map([
      b => {
        b.spawn(150); b.flat(300, { g: 2 });
        b.conveyor(600, 240, { g: 5 }); b.flat(100);
        b.piston(200, { period: 2.0 }); b.piston(420, { period: 2.0, off: 1.0 }); b.valley(600, 50, { g: 4 });
        targetBridge(b, 's1', 760);
      },
      b => {
        b.cp(-80);
        dashDip(b);
        stepsUp(b, 3, 120, 200, { g: 2 });
      },
      b => {
        timedClimb(b, 's2', 560);
        b.flat(300, { g: 3 }).drone(-100, -300).ammo(-200);
        b.secretAt('door'); flipTower(b, 's3', 3);
      },
      b => {
        b.conveyor(600, -200, { g: 4 }).piston(-300, { period: 1.8 });
        b.cp(-100);
        ropeClimb(b, 520, { chain: true });
      },
      b => {
        arena(b, 1100);
        b.flat(300); perch(b); b.hill(400, 60, { g: 3 });
        beaconRoom(b, 'ab');
        b.door(200); b.valley(400, 40);
      },
    ], { seed: 110866 }) },
  { id: 'al5', name: 'Magma Mines', theme: 'cave', tip: 'Deep under the factory: slag pools, ferries, turrets and crumbling rock.',
    build: map([
      b => {
        b.spawn(150); b.flat(400, { g: 3 }).turret(300);
        b.flat(300).hopper(-100);
        b.molten(300, 0).gearArc(5, -320, -110, 300, 130);
        b.flat(300, { g: 3 }).swooper(-150, -240);
        b.cp(-60);
        ropeGap(b, 3, { chain: true });
      },
      b => {
        ferry(b, 760);
        b.flat(200).turret(100); b.flat(300);
        crumbleRun(b, 4);
      },
      b => {
        b.flat(200).hopper(-80);
        b.cp(-60);
        keyHunt(b, 'ruby');
        elevator(b, 460);
      },
      b => {
        b.flat(300); perch(b); b.hill(400, 60, { g: 3 }).roller(-200, 150);
        comboRoom(b, 'mine', [SYMS[2], SYMS[1], SYMS[0]]);
        b.flat(300).turret(150);
      },
      b => {
        keyHunt(b, 'magma');
        b.door(300); b.hill(400, 60);
      },
    ], { seed: 118785 }) },
  { id: 'alb', name: 'Foreman Press', boss: 'press', tip: 'BOSS: keep moving under the hammers. Shoot the eye when it comes down.',
    build(b) {
      b.spawn(150); b.flat(600, { g: 4 }).sign(-300, -200, SIGN('QUOTA. QUOTA. QUOTA. (It is louder further in.)'));
      b.bossArena('press', 1500, { springs: [380, 1120] });
    } },
]);

/* ================= Chapter 4: Megacorp Labs ================= */
zone({ name: 'Megacorp Labs', sub: 'Gravity lifts, phase platforms, lasers, and the boss upstairs', theme: 'lab', intro: 'ch4', outro: 'ending', door: 'ch4' }, [
  { id: 'ml1', name: 'Clean Room', tip: 'Blinking lasers, flickering platforms, a dead lift and a flip tower.',
    build: map([
      b => {
        b.spawn(150); b.flat(400, { g: 3 }).sign(-150, -200, SIGN('Red lasers blink on and off. Wait for the gap, then go.'));
        b.flat(300).laser(150, 400, { period: 2.6, on: 1.2 }); b.flat(500, { g: 4 }).laser(-100, 400, { period: 2.6, on: 1.2, off: 1.3 });
        b.drone(-300, -300);
        b.flat(200).sign(-100, -200, SIGN('Phase platforms flicker in and out of existence. Do not stand around.'));
        b.platform(120, -40, 160, { phase: { period: 3, on: 2, off: 0 }, g: 2 }).platform(400, -100, 160, { phase: { period: 3, on: 2, off: 1 }, g: 2 }).platform(680, -40, 160, { phase: { period: 3, on: 2, off: 2 }, g: 2 });
        b.gap(900, 0);
      },
      b => {
        b.valley(400, 40, { g: 3 }).beetle(-150, 130);
        b.cp(-60);
        hookDip(b);
        stepsUp(b, 3, 120, 200, { g: 2 });
      },
      b => {
        b.flat(100).sign(-20, -220, SIGN('No power to this gravity lift. Find its lever.'));
        liftLever(b, 'm1', 600);
        b.cp(120);
        b.flat(500, { g: 4 }).drone(-200, -300).laser(-60, 380, { period: 2.2, on: 1.0 });
        roofs(b, [[200, -40, 200], [220, -40, 220], [200, -80, 260]], { g: 2 });
      },
      b => {
        b.flat(200).laser(60, 400, { period: 1.8, on: 0.6 }).laser(200, 400, { period: 1.8, on: 0.6, off: 1.6 }).laser(340, 400, { period: 1.8, on: 0.6, off: 1.4 });
        b.hill(500, 70, { g: 5 });
        b.flat(100); b.pipe(400, { g: 4, gh: 22 }); b.flat(200).beetle(-80, 60);
        b.cp(-60);
        timedClimb(b, 'm2', 520);
      },
      b => {
        b.flat(300, { g: 3 }).drone(0, -300);
        b.platform(60, -140, 140).platform(200, -280, 140, { phase: { period: 2, on: 1.4, off: 0 } }).bp(270, -340);
        b.hill(500, 70, { g: 4 }).beetle(-200, 150);
        flipTower(b, 'm3', 3);
      },
      b => {
        comboRoom(b, 'cm', ['●', '■', '▲']);
        b.flat(300); b.door(150); b.hill(400, 60);
      },
    ], { seed: 126704 }) },
  { id: 'ml2', name: 'Gravity Wells', tip: 'Ride the blue lifts up through the lab towers, once you find the power.',
    build: map([
      b => {
        b.spawn(150); b.flat(400, { g: 3 }).sign(-150, -200, SIGN('Blue columns are gravity lifts. Step in and float up. Steer as you come out of the top.'));
        b.flat(300).lift(0, 150, 600); b.flat(160).gears(4, -85, -200, -85, -480); b.cliff(-600);
        b.valley(500, 40, { g: 4 }).drone(-200, -260);
        b.laser(100, 300, { period: 2.4, on: 1.0 }); b.hill(400, 60, { g: 3 });
        b.molten(300, 0).lift(-260, 220, 400).gears(3, -150, -250, -150, -400);
        b.platform(-60, -480, 200);
        b.valley(400, 40, { g: 3 }).beetle(-150, 150);
      },
      b => {
        b.cp(-60);
        dashDip(b);
        liftLever(b, 'g1', 700);
      },
      b => {
        b.flat(300, { g: 3 }).drone(0, -300).ammo(-200);
        chimney(b, 240, 560, { g: 2 });
        b.lift(340, 150, 900); b.flat(500, { g: 3 }).bp(-85, -960);
        b.gears(5, -85, -300, -85, -800).cliff(-500);
      },
      b => {
        b.flat(300, { g: 2 }).laser(150, 360, { period: 2.2, on: 1.0 });
        b.cp(-60);
        ropeClimb(b, 500, { chain: true });
        twoLevers(b, 'g2', 'g3');
        b.secretAt('door'); flipTower(b, 'g4', 3);
      },
      b => {
        b.flat(300).drone(100, -300).drone(-150, -360);
        b.platform(160, -120, 150, { phase: { period: 2.4, on: 1.6, off: 0 } }).platform(420, -200, 150, { phase: { period: 2.4, on: 1.6, off: 1.2 } });
        b.gap(700, 0).flat(400, { g: 4 }).beetle(-150, 150);
        keyHunt(b, 'lab');
        b.door(150); b.hill(400, 60);
      },
    ], { seed: 134623 }) },
  { id: 'ml3', name: 'Security Core', tip: 'Everything Megacorp has: dead lifts, races, a four-floor tower, and mechs guarding the stairs up.',
    build: map([
      b => {
        b.spawn(150); b.flat(600, { g: 3 }).laser(-120, 360, { period: 2.0, on: 0.8 });
        stepsUp(b, 3, 120, 220, { g: 2 });
      },
      b => {
        b.flat(300).drone(-100, -300).drone(150, -340);
        liftLever(b, 's1', 560);
      },
      b => {
        b.flat(400, { g: 3 }).beetle(-150, 150).laser(-50, 380, { period: 2.2, on: 1.0 });
        b.cp(-100);
        ropeGap(b, 2, { chain: true });
      },
      b => {
        arena(b, 1100, { drone: true });
        b.flat(300).ammo(-100).oil(-200);
        b.platform(100, -60, 140, { phase: { period: 2.2, on: 1.4, off: 0 } }).platform(330, -140, 140, { phase: { period: 2.2, on: 1.4, off: 0.7 } }).platform(560, -60, 140, { phase: { period: 2.2, on: 1.4, off: 1.4 } });
        b.molten(820, 0).gearArc(8, -780, -200, 700, 120);
        b.hill(400, 60, { g: 3 }).drone(-100, -320);
      },
      b => {
        b.cp(-60);
        timedClimb(b, 's2', 600);
        b.flat(300, { g: 3 }).piston(150, { period: 2.0 });
        b.lift(200, 140, 560).platform(150, -600, 200).bp(250, -660); b.valley(400, 40);
        b.flat(300).drone(0, -300).beetle(-100, 120);
        b.cp(-100);
        b.secretAt('gears'); flipTower(b, 's3', 4);
      },
      b => {
        b.flat(300);
        targetBridge(b, 's4', 760);
        b.flat(200);
        arena(b, 1200, { drone: true });
      },
      b => {
        b.flat(200).laser(60, 400, { period: 1.6, on: 0.5 }).laser(180, 400, { period: 1.6, on: 0.5, off: 1.42 }).laser(300, 400, { period: 1.6, on: 0.5, off: 1.24 });
        b.hill(400, 60, { g: 4 });
        beaconRoom(b, 'mb');
        b.door(200); b.hill(400, 60);
      },
    ], { seed: 142542 }) },
  { id: 'ml4', name: 'Server Spire', tip: 'Two dead lifts, a tall flip tower and a race up the server racks.',
    build: map([
      b => {
        b.spawn(150); b.flat(400, { g: 3 }).laser(-100, 380, { period: 2.2, on: 1.0 });
        liftLever(b, 'v1', 600);
      },
      b => {
        b.cp(120);
        ropeClimb(b, 600, { chain: true });
        b.valley(400, 40, { g: 3 }).drone(-200, -300);
        b.secretAt('door'); flipTower(b, 'v2', 4);
      },
      b => {
        b.flat(300, { g: 3 }).laser(150, 380, { period: 2.0, on: 0.8 });
        b.flat(300).beetle(-100, 100);
        twoLevers(b, 'v3', 'v4');
        b.cp(-60);
        hookDip(b);
      },
      b => {
        timedClimb(b, 'v5', 600);
        b.flat(300).drone(0, -300);
        b.platform(60, -140, 140).platform(200, -280, 140, { phase: { period: 2, on: 1.4, off: 0 } }).bp(270, -340);
        b.hill(500, 70, { g: 4 }).beetle(-200, 150);
        liftLever(b, 'v6', 700);
      },
      b => {
        crumbleRun(b, 4); elevator(b, 500);
        b.flat(300); b.door(150); b.hill(400, 60);
      },
    ], { seed: 150461 }) },
  { id: 'ml5', name: 'Neon Sprawl', theme: 'city', tip: 'Across the rooftops at night: lifts, turrets on every ledge, and swoopers in the rain.',
    build: map([
      b => {
        b.spawn(150); b.flat(400, { g: 3 }).turret(300);
        b.puddle(280); b.flat(120); b.puddle(220); b.flat(160);
        roofs(b, [[180, -60, 260], [200, -80, 240]], { g: 2 });
        b.swooper(-120, -240);
        elevator(b, 500);
      },
      b => {
        b.flat(300, { g: 3 }).turret(200);
        b.cp(-60);
        ropeGap(b, 3, { chain: true });
      },
      b => {
        crumbleRun(b, 3);
        b.flat(200).hopper(-100);
        keyHunt(b, 'neon');
      },
      b => {
        b.cp(-60);
        dashDip(b);
        ferry(b, 740);
      },
      b => {
        b.flat(300, { g: 3 }).swooper(-100, -260).swooper(160, -300);
        comboRoom(b, 'sprawl', [SYMS[0], SYMS[2], SYMS[1]]);
        elevator(b, 520, { period: 4 });
      },
      b => {
        b.flat(300); perch(b); b.hill(400, 60, { g: 3 }).turret(-100).roller(-250, 120);
        floodPit(b, 'mf', 400, 400);
        b.door(200); b.valley(400, 40);
      },
    ], { seed: 158380 }) },
  { id: 'mlb', name: 'Chrome Dome', boss: 'ceo', tip: 'BOSS: jump the shockwaves. When he crash-lands, he is wide open.',
    build(b) {
      b.spawn(150); b.flat(600, { g: 4 }).sign(-300, -200, SIGN('TOP FLOOR: Executive Suite. Visitors will be recycled.'));
      b.bossArena('ceo', 1700, { girders: [[350, -200, 220], [1130, -200, 220]] });
    } },
]);

/* ================= Chapter 5: Maple Hollow ================= */
zone({ name: 'Maple Hollow', sub: 'Gusty orchards, red barns, and a harvester eating the forest', theme: 'autumn', intro: 'ch5', outro: 'out5', door: 'ch5' }, [
  { id: 'mh1', name: 'Leafpile Lane', tip: 'Gusts! Wait for the wind at your back, then jump the gap.',
    build: map([
      b => {
        b.spawn(150); b.flat(400, { g: 3 }).sign(-150, -200, SIGN('Leaves flying past mean a gust. Jump with the wind at your back and it carries you further.'));
        gustGap(b, 640);
        b.flat(300, { g: 3 }).beetle(-150, 120).hopper(-60);
        stepsUp(b, 3, 120, 220, { g: 2 });
      },
      b => {
        gustGap(b, 700);
        b.flat(300, { g: 3 }).drone(-100, -280);
        b.secretAt('door'); flipTower(b, 'l1', 3);
      },
      b => {
        b.flat(300); perch(b); b.hill(400, 60, { g: 3 }).beetle(-150, 140);
        b.cp(-80);
        ropeGap(b, 2);
      },
      b => {
        timedClimb(b, 'l2', 480);
        b.flat(300, { g: 3 });
        ferry(b, 760); keyHunt(b, 'barn');
        b.door(200); b.hill(400, 60);
      },
    ], { seed: 166299 }) },
  { id: 'mh2', name: 'Gusty Gorge', tip: 'Headwinds up the cliffs, a bridge to shoot down, and gaps only the wind can get you over.',
    build: map([
      b => {
        b.spawn(150); b.flat(400, { g: 3 }).sign(-150, -210, SIGN('A headwind pushes you back. Hop between the gusts.'));
        headwind(b, [[160, -90, 240], [170, -100, 220], [160, -100, 260]], { g: 2 });
        b.flat(200).beetle(-100, 80);
        b.cp(-60);
        ropeClimb(b, 520);
      },
      b => {
        b.pool(520, 220).gearArc(5, -500, -70, 480, 50); b.flat(200);
        targetBridge(b, 'o1', 760, true);
        b.flat(300, { g: 3 }).drone(-100, -300);
        gustGap(b, 680, { dy: -60 });
      },
      b => {
        b.secretAt('gears'); ledges(b, 480, { g: true });
        b.flat(300, { g: 3 }).beetle(-150, 130);
        b.cp(-100);
        hookDip(b);
        twoLevers(b, 'o2', 'o3');
      },
      b => {
        headwind(b, [[160, -100, 220], [170, -100, 220], [170, -90, 260]], { g: 2 });
        b.flat(240); perch(b); b.valley(400, 40, { g: 3 }).drone(-100, -300);
        gustGap(b, 700);
      },
      b => {
        beaconRoom(b, 'hb');
        b.door(200); b.hill(400, 60);
      },
    ], { seed: 174218 }) },
  { id: 'mh3', name: 'Orchard Ascent', tip: 'Up through the orchard: a four-floor tower, a race, and a barn full of beetles.',
    build: map([
      b => {
        b.spawn(150); b.flat(400, { g: 3 });
        stepsUp(b, 2, 120, 220, { g: 2 });
        b.flat(300, { g: 3 }).beetle(-150, 120).hopper(-40);
        flipTower(b, 'a1', 4);
      },
      b => {
        b.swooper(-280, -240);
        b.flat(300, { g: 3 }).drone(-100, -300);
        b.cp(-100);
        ropeGap(b, 3);
      },
      b => {
        gustGap(b, 660);
        timedClimb(b, 'a2', 560);
      },
      b => {
        b.flat(300); perch(b); b.hill(400, 60, { g: 3 }).beetle(-200, 150);
        b.cp(-80);
        headwind(b, [[170, -90, 240], [170, -110, 220], [180, -100, 260]], { g: 2 });
        b.secretAt('door'); springUp(b, 400);
      },
      b => {
        b.flat(300, { g: 3 }).drone(0, -300);
        leverGate(b, 'a3');
        floodPit(b, 'hf', 420, 380);
        b.door(200); b.valley(400, 40);
      },
    ], { seed: 182137 }) },
  { id: 'mh4', name: 'Harvest Moon', tip: 'The farm by moonlight: mechs, winds, levers, all of it.',
    build: map([
      b => {
        b.spawn(150); b.flat(400, { g: 3 });
        gustGap(b, 680);
        b.flat(200).beetle(-100, 80);
        chimney(b, 240, 560, { g: 2 });
      },
      b => {
        b.cp(80); b.flat(300, { g: 3 }).drone(0, -300);
        hookDip(b);
        arena(b, 1100, { drone: true });
      },
      b => {
        b.flat(300, { g: 3 }).ammo(-100);
        ferry(b, 700);
        twoLevers(b, 'h1', 'h2');
      },
      b => {
        b.cp(-60);
        dashDip(b); ropeGap(b, 2);
      },
      b => {
        flipTower(b, 'h3', 3);
        b.flat(300); perch(b); b.hill(400, 60, { g: 3 });
        headwind(b, [[170, -100, 240], [170, -100, 240]], { g: 2 });
        timedClimb(b, 'h4', 520);
      },
      b => {
        b.flat(300).beetle(-100, 100);
        comboRoom(b, 'ch', ['■', '▲', '●']);
        b.door(200); b.hill(400, 60);
      },
    ], { seed: 190056 }) },
  { id: 'mhb', name: 'Harvester Hank', boss: 'harvester', tip: 'BOSS: jump the charge and the hay bales. When it crashes, stomp the open hatch.',
    build(b) {
      b.spawn(150); b.flat(600, { g: 4 }).sign(-300, -200, SIGN('Every tree in the orchard has been cut down to a stump. Something big is coming.'));
      b.bossArena('harvester', 1600, { girders: [[320, -170, 220], [1060, -170, 220]] });
    } },
]);

/* ================= Chapter 6: Frostbite Peaks ================= */
zone({ name: 'Frostbite Peaks', sub: 'Slippery ice, cable lifts, and the Board’s station at the summit', theme: 'winter', intro: 'ch6', outro: 'finale', door: 'ch6' }, [
  { id: 'fp1', name: 'Frosty Foothills', tip: 'Ice! You slide a long way, so let go early.',
    build: map([
      b => {
        b.spawn(150); b.flat(400, { g: 3 }).sign(-150, -200, SIGN('Shiny blue is ICE. You keep sliding when you let go, and turning takes ages.'));
        b.ice(600, { g: 4 }); b.flat(200).beetle(-100, 80);
        iceSteps(b, 3, 110, 240);
      },
      b => {
        b.flat(300, { g: 3 }).drone(-100, -280);
        b.cp(-100);
        ropeGap(b, 1);
        b.ice(500, { g: 3 }); b.gap(300); b.ice(400, { g: 2 }); b.gap(320); b.flat(300).beetle(-100, 100);
      },
      b => {
        leverGate(b, 'f1');
        chimney(b, 230, 480, { g: 2 });
      },
      b => {
        b.flat(240); perch(b); b.valley(400, 40, { g: 3 });
        b.cp(-80);
        iceSteps(b, 3, 120, 260);
      },
      b => {
        b.flat(300, { g: 3 }).drone(0, -300);
        crumbleRun(b, 3); elevator(b, 440);
        b.door(200); b.hill(400, 60);
      },
    ], { seed: 197975 }) },
  { id: 'fp2', name: 'Slippery Slopes', tip: 'Icy slopes build speed fast: ride them into the big jumps.',
    build: map([
      b => {
        b.spawn(150); b.flat(400, { g: 3 });
        stepsUp(b, 3, 120, 220, { g: 2 });
      },
      b => {
        b.iceSlope(700, 300, { g: 6 }); b.flat(100); b.ramp(220, -100); b.gap(460, 20).gearArc(7, -480, -170, 460, 140);
        b.flat(300, { g: 3 }).beetle(-150, 120);
        b.cp(-100);
        ropeGap(b, 2);
      },
      b => {
        flipTower(b, 'p1', 3);
        b.ice(500, { g: 3 }).drone(-200, -300).roller(-350, 150);
        timedClimb(b, 'p2', 520);
      },
      b => {
        b.flat(300, { g: 3 });
        b.cp(-80);
        dashDip(b);
        b.iceSlope(800, 360, { g: 7 }); b.flat(100); b.ramp(240, -110); b.gap(480, 0).gearArc(7, -500, -180, 480, 150);
      },
      b => {
        b.flat(300); perch(b); b.hill(400, 60, { g: 3 }).beetle(-200, 150);
        twoLevers(b, 'p3', 'p4');
        keyHunt(b, 'glacier');
        b.door(200); b.valley(400, 40);
      },
    ], { seed: 205894 }) },
  { id: 'fp3', name: 'Icicle Caverns', tip: 'Tall icy shafts, a tower of switch girders, and drones in the dark.',
    build: map([
      b => {
        b.spawn(150); b.flat(400, { g: 3 }).sign(-150, -200, SIGN('Walls are just as good for wall-jumps when they are frozen. Probably.'));
        chimney(b, 240, 600, { g: 2 });
        b.flat(300, { g: 3 }).drone(0, -300);
        b.cp(-100);
        ropeClimb(b, 560);
      },
      b => {
        flipTower(b, 'c1', 4);
        b.ice(400, { g: 3 }).beetle(-150, 120);
        timedClimb(b, 'c2', 600);
      },
      b => {
        b.cp(-60);
        b.flat(300).swooper(-100, -260).swooper(100, -300);
        crumbleRun(b, 3);
        iceSteps(b, 3, 120, 240);
      },
      b => {
        b.flat(240); perch(b); b.hill(400, 60, { g: 3 });
        b.secretAt('door'); ledges(b, 600, { g: true });
      },
      b => {
        b.flat(300).beetle(-100, 100);
        beaconRoom(b, 'fb');
        b.door(200); b.hill(400, 60);
      },
    ], { seed: 213813 }) },
  { id: 'fp4', name: 'Avalanche Run', tip: 'Downhill at full tilt, then a bridge to shoot down over the crevasse.',
    build: map([
      b => {
        b.spawn(150); b.flat(400, { g: 3 });
        b.iceSlope(900, 420, { g: 8 }); b.flat(100); b.ramp(240, -110); b.gap(520, 20).gearArc(8, -540, -180, 520, 160);
        b.flat(300, { g: 3 }).beetle(-150, 120);
      },
      b => {
        b.cp(-100);
        dashDip(b);
        targetBridge(b, 'v1', 760, true);
        b.flat(200).drone(-100, -300);
      },
      b => {
        iceSteps(b, 3, 120, 240);
        b.cp(-80);
        b.iceSlope(800, 360, { g: 7 }); b.flat(100); b.ramp(220, -100); b.gap(500, -20).gearArc(7, -520, -170, 500, 150);
        b.flat(300); perch(b); b.valley(400, 40, { g: 3 }).beetle(-150, 140);
      },
      b => {
        flipTower(b, 'v2', 3);
        b.flat(300, { g: 3 }).drone(0, -300);
        elevator(b, 480);
        b.door(200); b.hill(400, 60);
      },
    ], { seed: 221732 }) },
  { id: 'fp5', name: 'Cable Lift Climb', tip: 'Megacorp’s lifts run up the mountain. Find their power, and ride.',
    build: map([
      b => {
        b.spawn(150); b.flat(400, { g: 3 }).sign(-150, -210, SIGN('The lifts up the mountain are switched off. Every lever brings one back to life.'));
        liftLever(b, 'l1', 640);
      },
      b => {
        b.cp(120);
        hookDip(b);
        b.ice(400, { g: 3 }).beetle(-150, 120);
        b.secretAt('door'); flipTower(b, 'l2', 3);
      },
      b => {
        b.flat(300, { g: 3 }).drone(-100, -300);
        liftLever(b, 'l3', 720);
      },
      b => {
        b.cp(120);
        ropeClimb(b, 480, { chain: true });
        twoLevers(b, 'l4', 'l5');
        b.flat(200); perch(b); b.hill(400, 60, { g: 3 });
        timedClimb(b, 'l6', 560);
      },
      b => {
        b.flat(300).drone(0, -300);
        liftLever(b, 'l7', 600);
      },
      b => {
        comboRoom(b, 'cf', ['▲', '●', '■']);
        b.flat(300); b.door(200); b.valley(400, 40);
      },
    ], { seed: 229651 }) },
  { id: 'fp6', name: 'Summit Station', tip: 'The Board’s station: two mechs, every switch in the book, and a long way up.',
    build: map([
      b => {
        b.spawn(150); b.flat(400, { g: 3 }).laser(-100, 380, { period: 2.2, on: 1.0 });
        iceSteps(b, 3, 120, 240);
      },
      b => {
        b.flat(200).beetle(-100, 80);
        arena(b, 1100, { drone: true });
        b.flat(300, { g: 3 }).ammo(-100);
        b.cp(-100);
        ropeGap(b, 3);
      },
      b => {
        flipTower(b, 's1', 4);
        b.ice(400).drone(-100, -300);
        timedClimb(b, 's2', 640);
      },
      b => {
        b.cp(-60);
        targetBridge(b, 's3', 760, true);
        b.secretAt('gears'); liftLever(b, 's4', 640);
      },
      b => {
        b.cp(120);
        b.flat(300).turret(200); perch(b); b.hill(400, 60, { g: 3 });
        keyHunt(b, 'ice');
        arena(b, 1200, { drone: true });
      },
      b => {
        b.flat(200).laser(60, 400, { period: 1.6, on: 0.5 }).laser(180, 400, { period: 1.6, on: 0.5, off: 1.42 });
        b.flat(300, { g: 4 });
        beaconRoom(b, 'sb');
        b.door(200); b.hill(400, 60);
      },
    ], { seed: 237570 }) },
  { id: 'fpb', name: 'Yeti-9000', boss: 'yeti', tip: 'BOSS: dodge the snowballs and jump the shockwaves. When it crashes, it is wide open.',
    build(b) {
      b.spawn(150); b.flat(600, { g: 4 }).sign(-300, -200, SIGN('BOARD OF DIRECTORS: AUTHORISED PERSONNEL ONLY. (It is a big hairy one.)'));
      b.bossArena('yeti', 1700, { girders: [[350, -200, 220], [1130, -200, 220]] });
    } },
]);

/* ================= Chapter 7: Rainy Harbor ================= */
zone({ name: 'Rainy Harbor', sub: 'Docks, flood gates, a lighthouse and Admiral Kraken', theme: 'harbor', intro: 'ch7', outro: 'out7', door: 'ch7' }, [
  { id: 'hb1', name: 'Dockside Dash', tip: 'Learn to swim: pools, puddles and ferries, then flood your way up.',
    build: map([
      b => {
        b.spawn(150); b.flat(360, { g: 3 }).sign(-150, -210, SIGN('Water! Hold still and you float. JUMP is a swim stroke; jump at the surface to leap out.'));
        b.puddle(260); b.flat(200, { g: 2 });
        b.pool(520, 240).gearArc(5, -500, -60, 480, 50); b.flat(260).hopper(-100);
        stepsUp(b, 3, 110, 200, { g: 2 });
      },
      b => {
        ferry(b, 760);
        b.flat(240).turret(160); b.flat(160);
        b.pool(600, 320).gearArc(6, -580, -70, 560, 50); b.flat(200);
        b.secretAt('gears'); elevator(b, 460);
      },
      b => {
        ropeGap(b, 2);
        b.flat(260, { g: 3 }).swooper(-100, -260);
        b.flat(80).sign(-20, -220, SIGN('A dry pit with a lever at the bottom. Pull it and see what happens.'));
        floodPit(b, 'd1', 400, 400);
      },
      b => {
        b.flat(200); perch(b); b.valley(420, 40, { g: 3 }).roller(-200, 120);
        b.puddle(300); b.flat(200);
        floodShaft(b, 'd2', 520);
        b.flat(300, { g: 3 }).door(200); b.hill(400, 60);
      },
    ], { seed: 245489 }) },
  { id: 'hb2', name: 'Lighthouse Climb', tip: 'Straight up the lighthouse, and light every lamp at the top.',
    build: map([
      b => {
        b.spawn(150); b.flat(400, { g: 3 }).sign(-150, -210, SIGN('The lighthouse has gone dark. Climb it, and light every lamp at the top.'));
        chimney(b, 240, 600, { g: 2 });
        b.flat(200).hopper(-80);
        elevator(b, 560);
      },
      b => {
        cannonRun(b, 3);
        b.flat(200, { g: 2 });
        b.secretAt('door'); flipTower(b, 'l1', 4);
        b.flat(200).turret(120); b.flat(100);
        floodShaft(b, 'l2', 640);
      },
      b => {
        b.flat(200).swooper(-100, -260);
        ropeClimb(b, 560);
        ledges(b, 600, { g: true });
      },
      b => {
        b.flat(160);
        timedClimb(b, 'l3', 600);
      },
      b => {
        b.flat(200); perch(b); b.flat(300);
        b.flat(60).sign(-30, -230, SIGN('Light every lamp: walk into them, or shoot the ones you cannot reach.'));
        beaconRoom(b, 'lamp');
        b.flat(200).door(160); b.hill(400, 60);
      },
    ], { seed: 253408 }) },
  { id: 'hb3', name: 'Flooded Warehouse', tip: 'Flood pits, a key, a combination lock and the lanterns: a warehouse full of puzzles.',
    build: map([
      b => {
        b.spawn(150); b.flat(400, { g: 3 });
        b.pool(400, 200).gearArc(4, -380, -60, 360, 40); b.flat(200).roller(-100, 80);
        floodPit(b, 'w1', 420, 380);
        keyHunt(b, 'brass');
      },
      b => {
        b.pool(500, 300).swooper(-250, -260); b.flat(200).turret(100); b.flat(200);
        comboRoom(b, 'cargo', [SYMS[2], SYMS[0], SYMS[1]]);
        hookDip(b);
      },
      b => {
        crumbleRun(b, 4);
        beaconRoom(b, 'ware');
      },
      b => {
        floodShaft(b, 'w2', 480);
        b.flat(200); perch(b); b.flat(300, { g: 3 });
        b.door(200); b.valley(400, 40);
      },
    ], { seed: 261327 }) },
  { id: 'hb4', name: 'Storm Drains', theme: 'cave', tip: 'Down in the drains: deep water, dark tunnels, and a long swim up.',
    build: map([
      b => {
        b.spawn(150); b.flat(300, { g: 3 });
        b.pool(700, 360).swooper(-350, -200).gearArc(6, -680, -80, 640, 60); b.flat(200).hopper(-80);
        b.pool(400, 200); b.flat(160);
        floodPit(b, 's1', 420, 460);
      },
      b => {
        b.secretAt('door'); elevator(b, 480);
        b.pool(800, 420).gearArc(7, -780, -80, 740, 60); b.flat(200).turret(100); b.flat(200);
        floodShaft(b, 's2', 560);
      },
      b => {
        ropeGap(b, 2, { chain: true });
        beaconRoom(b, 'drain');
      },
      b => {
        ferry(b, 760);
        crumbleRun(b, 3);
      },
      b => {
        b.flat(200); perch(b); b.flat(300, { g: 3 }).roller(-150, 100);
        b.door(200); b.hill(400, 60);
      },
    ], { seed: 269246 }) },
  { id: 'hbb', name: 'Admiral Kraken', boss: 'kraken', tip: 'BOSS: dodge the tentacles. When the eye comes down, shoot it.',
    build(b) {
      b.spawn(150); b.flat(600, { g: 4 }).sign(-300, -200, SIGN('ALL HANDS ON DECK. (Most of them are tentacles.)'));
      b.bossArena('kraken', 1500, { springs: [380, 1120] });
    } },
]);

/* ================= Chapter 8: Sky Isles ================= */
zone({ name: 'Sky Isles', sub: 'Floating islands above the clouds, and the Storm Baron', theme: 'sky', intro: 'ch8', outro: 'epilogue', door: 'ch8' }, [
  { id: 'sk1', name: 'Cloud Hop', tip: 'Gusts, drifting platforms and clouds that will not hold you for long.',
    build: map([
      b => {
        b.spawn(150); b.flat(400, { g: 3 }).sign(-150, -210, SIGN('Up here the clouds crumble, and the wind gusts. Keep moving.'));
        gustGap(b, 660);
        b.flat(160).hopper(-60);
        crumbleRun(b, 4);
      },
      b => {
        elevator(b, 480);
        b.flat(240);
        ferry(b, 780);
        ropeGap(b, 3);
      },
      b => {
        headwind(b, [[160, -90, 240], [170, -100, 220], [160, -100, 260]], { g: 2 });
        springUp(b, 420);
      },
      b => {
        b.flat(240); perch(b); b.flat(300).swooper(-100, -260);
        crumbleRun(b, 5);
        elevator(b, 560);
        b.flat(300, { g: 3 }).door(200); b.hill(400, 60);
      },
    ], { seed: 277165 }) },
  { id: 'sk2', name: 'Waterfall Isles', tip: 'Island pools, a flooded shaft and the lifts between the falls.',
    build: map([
      b => {
        b.spawn(150); b.flat(300, { g: 3 });
        b.pool(500, 240).gearArc(5, -480, -60, 440, 50); b.flat(200);
        stepsUp(b, 3, 120, 220, { g: 2 });
      },
      b => {
        zipLine(b, 760, 160);
        floodShaft(b, 'f1', 560);
        b.flat(200).swooper(-60, -240);
        b.pool(600, 300).gearArc(6, -580, -70, 540, 60); b.flat(200);
        elevator(b, 520);
      },
      b => {
        b.secretAt('door'); flipTower(b, 'f2', 3);
        b.flat(200).hopper(-80);
        floodPit(b, 'f3', 420, 400);
        liftLever(b, 'f4', 640);
      },
      b => {
        b.cp(120);
        hookDip(b);
        ropeGap(b, 2);
      },
      b => {
        b.flat(240); perch(b); b.flat(300, { g: 3 });
        b.door(200); b.valley(400, 40);
      },
    ], { seed: 285084 }) },
  { id: 'sk3', name: 'Lantern Spires', tip: 'Two towers of lanterns to light, and a key between them.',
    build: map([
      b => {
        b.spawn(150); b.flat(400, { g: 3 });
        beaconRoom(b, 'sp1');
        chimney(b, 240, 600, { g: 2 });
      },
      b => {
        b.flat(200).turret(120); b.flat(100);
        timedClimb(b, 'sp2', 560);
      },
      b => {
        keyHunt(b, 'sky');
        elevator(b, 520);
      },
      b => {
        ropeClimb(b, 600);
        b.flat(200).swooper(-80, -260);
        twoLevers(b, 'sp3', 'sp4');
        b.secretAt('gears'); flipTower(b, 'sp5', 3);
      },
      b => {
        beaconRoom(b, 'sp6');
        b.flat(200); perch(b); b.flat(300, { g: 3 });
        b.door(200); b.hill(400, 60);
      },
    ], { seed: 293003 }) },
  { id: 'sk4', name: 'Thunder Peak', tip: 'The tallest climb yet: shafts, lifts, a flood and a five-floor tower.',
    build: map([
      b => {
        b.spawn(150); b.flat(400, { g: 3 }).sign(-150, -210, SIGN('Thunder Peak. It is a long way up. Do not look down.'));
        chimney(b, 240, 700, { g: 3 });
        b.flat(160);
        elevator(b, 640);
      },
      b => {
        glideGap(b, 1300, 120);
        b.flat(200).hopper(-80);
        b.secretAt('door'); flipTower(b, 't1', 5);
        b.flat(200);
        floodShaft(b, 't2', 640);
      },
      b => {
        b.flat(160).swooper(-60, -260);
        ledges(b, 600, { g: true });
        b.flat(160);
        timedClimb(b, 't3', 640);
      },
      b => {
        liftLever(b, 't4', 700);
        b.cp(120);
        dashDip(b);
        ropeGap(b, 3);
      },
      b => {
        b.flat(240); perch(b); b.flat(300, { g: 3 }).turret(-100);
        b.door(200); b.hill(400, 60);
      },
    ], { seed: 300922 }) },
  { id: 'sk5', name: 'Sky Foundry', tip: 'The Baron’s foundry: a mech, a combination lock, ferries over the drop, and everything else.',
    build: map([
      b => {
        b.spawn(150); b.flat(400, { g: 3 }).turret(300);
        elevator(b, 480);
        b.flat(200);
        arena(b, 1100, { drone: true });
        b.flat(200);
        comboRoom(b, 'forge', [SYMS[1], SYMS[0], SYMS[2]]);
      },
      b => {
        ropeGap(b, 4, { chain: true });
      },
      b => {
        ferry(b, 780);
        crumbleRun(b, 4);
      },
      b => {
        keyHunt(b, 'gold');
        floodShaft(b, 'k1', 560);
      },
      b => {
        hookDip(b);
        b.flat(200).roller(-100, 80);
        beaconRoom(b, 'k2');
      },
      b => {
        b.flat(200); perch(b); b.flat(300, { g: 3 });
        b.door(200); b.valley(400, 40);
      },
    ], { seed: 308841 }) },
  { id: 'skb', name: 'The Storm Baron', boss: 'stormblimp', tip: 'BOSS: dodge the thunder orbs. When the gondola slams down, stomp it or shoot its core.',
    build(b) {
      b.spawn(150); b.flat(600, { g: 4 }).sign(-300, -200, SIGN('AIR COMMAND. Forecast: heavy thunder, chance of Baron.'));
      b.bossArena('stormblimp', 1600, { girders: [[300, -170, 220], [1080, -170, 220]] });
    } },
]);

/* ================= the hub: Rusty Town ================= */
// one door per chapter (they unlock as you go), the Scrapyard Shop, and the cutscene theater. A little parkour between them.
// The shop and Chapter 1 are on the street. Over the street stands the town tower: three girder storeys with two doors
// each, the later chapters higher up. A step girder halfway between storeys, alternating ends, makes a zigzag stair.
/* ================= Chapter 9: The Deep Mine ================= */
zone({ name: 'The Deep Mine', sub: 'Lanterns, minecarts, and a long way down', theme: 'mine', intro: 'ch9', outro: 'out9', door: 'ch9' }, [
  { id: 'dm1', name: 'Lantern Shaft', tip: 'Down into the dark: lanterns, lifts, a rope down the shaft and a key in the timbers.',
    build: map([
      b => {
        b.spawn(150); b.flat(420, { g: 3 }).sign(-160, -200, SIGN('The Deep Mine. Keep to the lantern light: things live down here.'));
        b.slope(500, 160, { g: 3 }); b.flat(300).hopper(-120);
        stepsDown(b, 3, 120, 220, { g: 2 });
        b.cp(-60);
        b.flat(200); b.secretAt('gears'); elevator(b, 440);
      },
      b => {
        b.hill(600, 70, { g: 4 }).swooper(-200, -240);
        ropeClimb(b, 520, { chain: true });
      },
      b => {
        b.flat(240); perch(b); b.flat(460, { g: 3 }).beetle(-150, 120);
        keyHunt(b, 'pickaxe');
        crumbleRun(b, 3);
      },
      b => {
        b.valley(560, 60, { g: 4 }).hopper(-180);
        b.flat(300, { g: 2 }).door(160); b.flat(400);
      },
    ], { seed: 316760 }) },
  { id: 'dm2', name: 'Cart Rails', tip: 'Ride the carts over the drops, swing the chains, and mind the slag.',
    build: map([
      b => {
        b.spawn(150); b.flat(400, { g: 3 });
        rideRun(b, 'cart', [['slope', 500, 160], ['gap', 300, 0], ['hill', 500, 80], ['gap', 340, 40], ['flat', 300], ['slope', 400, 120], ['gap', 380, -40], ['flat', 200]], { high: 'mh' });
        b.hill(560, 80, { g: 4 }).turret(-120);
        b.flat(200); b.molten(300, 0).gearArc(5, -300, -120, 280, 120); b.flat(300, { g: 2 });
      },
      b => {
        ropeGap(b, 2, { chain: true });
        b.flat(200); b.secretAt('door'); ledges(b, 520, { g: true });
      },
      b => {
        b.flat(300, { g: 3 }).swooper(-100, -260);
        ferry(b, 900, { period: 6 });
        b.flat(220); perch(b); b.flat(460, { g: 3 }).hopper(-180);
        targetBridge(b, 'm1', 760);
      },
      b => {
        b.slope(500, -160, { g: 3 }); b.flat(300).beetle(-120, 100);
        b.door(200); b.flat(400);
      },
    ], { seed: 324679 }) },
  { id: 'dm3', name: 'The Long Drop', tip: 'Down the old shafts, flood a sump to get back up, and race the lift.',
    build: map([
      b => {
        b.spawn(150); b.flat(400, { g: 3 });
        stepsDown(b, 2, 160, 240, { g: 2 });
        b.flat(200).sign(-80, -200, SIGN('Old shafts flood. Pull the lever at the bottom and swim for it.'));
        floodPit(b, 'm2', 420, 420);
        b.hill(500, 90, { g: 3 }).hopper(-150);
        chimney(b, 240, 560, { g: 2 });
      },
      b => {
        boulderRun(b);
        b.flat(300, { g: 3 }).swooper(-150, -260);
        timedClimb(b, 'm3', 480);
      },
      b => {
        b.flat(200); b.molten(380, 0).platform(-300, -60, 140).platform(-140, -120, 140); b.flat(300, { g: 3 });
        b.flat(240); perch(b); b.flat(420, { g: 3 }).turret(-100);
        liftLever(b, 'm4', 460);
      },
      b => {
        b.valley(600, 70, { g: 4 }).beetle(-200, 140);
        b.door(200); b.flat(400);
      },
    ], { seed: 332598 }) },
  { id: 'dm4', name: 'Ore Vein', tip: 'Light the old lanterns, crack the combination, and climb out of the deep.',
    build: map([
      b => {
        b.spawn(150); b.flat(400, { g: 3 });
        b.flat(100).sign(-20, -220, SIGN('Every lantern lit and the shutter lifts. One is out of reach: shoot it.'));
        beaconRoom(b, 'm5');
        b.hill(560, 80, { g: 4 }).turret(-120);
        flipTower(b, 'm6', 3);
      },
      b => {
        b.flat(300, { g: 3 }).swooper(-120, -260);
        ropeGap(b, 3, { chain: true });
      },
      b => {
        comboRoom(b, 'mc', ['■', '▲', '●']);
        b.flat(220); perch(b); b.flat(460, { g: 3 }).hopper(-150);
        b.secretAt('door'); springUp(b, 420);
      },
      b => {
        b.flat(200); b.molten(320, 0).gearArc(5, -320, -140, 300, 120); b.flat(260);
        elevator(b, 520);
        b.flat(300, { g: 3 }).door(160); b.flat(400);
      },
    ], { seed: 340517 }) },
  { id: 'dmb', name: 'Drill Sergeant', boss: 'drill', tip: 'BOSS: armoured all over. When it rams the wall or sticks in the floor, its back vent glows: hit that. Watch for the dirt ridge chasing you.',
    build(b) {
      b.spawn(150); b.flat(500, { g: 4 }).sign(-250, -200, SIGN('The tunnel walls are scored with drill marks. Fresh ones.'));
      b.flat(160); b.bossArena('drill', 1500);
    } },
]);

/* ================= Chapter 10: Witchwood ================= */
zone({ name: 'Witchwood', sub: 'A dark forest where the mushrooms glow and the trees watch', theme: 'forest', intro: 'ch10', outro: 'out10', door: 'ch10' }, [
  { id: 'wf1', name: 'Glowcap Glade', tip: 'Under the trees: glowing mushrooms, vines to swing on, and bats that wake easily.',
    build: map([
      b => {
        b.spawn(150); b.flat(420, { g: 3 }).sign(-160, -210, SIGN('Witchwood. The bats here sleep light: creep past (hold S), or wake them all.', 'Witchwood. The bats here sleep light: creep past (hold ▼), or wake them all.'));
        b.hill(600, 90, { g: 4 }).swooper(-200, -250);
        ropeGap(b, 2);
      },
      b => {
        b.flat(200); b.pool(500, 220).gearArc(5, -480, -60, 460, 50); b.flat(200);
        b.secretAt('gears'); springUp(b, 380);
      },
      b => {
        b.valley(560, 60, { g: 3 }).swooper(-180, -240).swooper(60, -280);
        beaconRoom(b, 'w1');
        b.flat(240); perch(b); b.flat(460, { g: 3 }).beetle(-150, 120);
        ropeClimb(b, 480);
      },
      b => {
        b.hill(500, 70, { g: 3 }).hopper(-150);
        b.door(200); b.flat(400);
      },
    ], { seed: 348436 }) },
  { id: 'wf2', name: 'Hollow Trees', tip: 'Climb through the hollow trunks, find the key, and ride the gusts between the branches.',
    build: map([
      b => {
        b.spawn(150); b.flat(400, { g: 3 });
        chimney(b, 230, 480, { g: 2 });
        b.flat(300, { g: 3 }).swooper(-150, -260);
        b.secretAt('door'); ledges(b, 560, { g: true });
      },
      b => {
        b.hill(520, 70, { g: 3 }).beetle(-150, 120);
        keyHunt(b, 'acorn');
        gustGap(b, 720);
      },
      b => {
        b.flat(240); perch(b); b.flat(460, { g: 3 }).hopper(-150);
        ropeGap(b, 3);
      },
      b => {
        b.valley(560, 60, { g: 4 }).swooper(-200, -250);
        b.door(200); b.flat(400);
      },
    ], { seed: 356355 }) },
  { id: 'wf3', name: 'Bog Lights', tip: 'Across the bog: pools, a flooding hollow, rotten logs that give way, and the will-o-wisps.',
    build: map([
      b => {
        b.spawn(150); b.flat(400, { g: 3 }).sign(-150, -210, SIGN('Bog lights lead travellers astray. These ones just glow.'));
        b.pool(560, 240).gearArc(6, -540, -70, 520, 50); b.flat(200);
        crumbleRun(b, 4);
      },
      b => {
        b.hill(500, 70, { g: 3 }).swooper(-150, -250);
        floodPit(b, 'w2', 420, 400);
        ferry(b, 760);
      },
      b => {
        b.flat(240); perch(b); b.flat(420, { g: 3 }).hopper(-150);
        comboRoom(b, 'wc', ['▲', '■', '●']);
        b.pool(480, 200); b.flat(200);
      },
      b => {
        b.valley(560, 60, { g: 4 }).beetle(-200, 140);
        b.door(200); b.flat(400);
      },
    ], { seed: 364274 }) },
  { id: 'wf4', name: 'The Thornwalk', tip: 'Up through the thorny canopy: towers, races, long vine swings and a dash across the brambles.',
    build: map([
      b => {
        b.spawn(150); b.flat(400, { g: 3 });
        roofs(b, [[200, -80, 240], [220, -90, 220], [200, 60, 260]], { g: 2 });
        flipTower(b, 'w3', 3);
      },
      b => {
        b.flat(300, { g: 3 }).swooper(-150, -260);
        timedClimb(b, 'w4', 480);
      },
      b => {
        ropeGap(b, 3);
      },
      b => {
        b.flat(240); perch(b); b.flat(460, { g: 3 }).hopper(-150);
        dashDip(b);
        b.secretAt('door'); ledges(b, 520, { g: true });
      },
      b => {
        hookDip(b);
        b.hill(560, 80, { g: 4 }).swooper(-200, -250);
        b.door(200); b.flat(400);
      },
    ], { seed: 372193 }) },
  { id: 'wfb', name: 'Nocturna', boss: 'owl', tip: 'BOSS: her eyes only open when she screeches. Hit them enough to blind her, then stomp her on the floor.',
    build(b) {
      b.spawn(150); b.flat(500, { g: 4 }).sign(-250, -200, SIGN('Two huge eyes open in the dark above. Then two more.'));
      b.flat(160); b.bossArena('owl', 1500);
    } },
]);

/* ================= Chapter 11: Castle Rustmoor ================= */
zone({ name: 'Castle Rustmoor', sub: 'Torchlit halls, chandeliers on chains, and a knight who never sleeps', theme: 'castle', intro: 'ch11', outro: 'out11', door: 'ch11' }, [
  { id: 'cr1', name: 'Great Hall', tip: 'Under the chandeliers: levers, two-lever doors, a mech on guard, and the braziers to light.',
    build: map([
      b => {
        b.spawn(150); b.flat(420, { g: 3 }).sign(-160, -210, SIGN('Castle Rustmoor. Swing from the chandelier chains.'));
        ropeGap(b, 2, { chain: true });
        leverGate(b, 'c1');
      },
      b => {
        b.hill(520, 60, { g: 3 }).beetle(-150, 120);
        b.secretAt('door'); springUp(b, 400);
      },
      b => {
        twoLevers(b, 'c2', 'c3');
        b.flat(240); perch(b); b.flat(460, { g: 3 }).turret(-100);
        arena(b, 1000, { drone: true });
      },
      b => {
        beaconRoom(b, 'c4');
        ropeGap(b, 3, { chain: true });
        b.flat(300, { g: 3 }).door(160); b.flat(400);
      },
    ], { seed: 380112 }) },
  { id: 'cr2', name: 'The Dungeon', tip: 'Down in the dungeon: lava pits, crumbling cells, a key, and a race up the well.',
    build: map([
      b => {
        b.spawn(150); b.flat(400, { g: 3 }).sign(-160, -210, SIGN('The dungeon runs hot. Lava burns, so do not fall in.'));
        b.flat(200); b.molten(320, 0).platform(-240, -70, 150); b.flat(300, { g: 3 });
        crumbleRun(b, 4);
      },
      b => {
        b.secretAt('gears'); ledges(b, 480, { g: true });
        b.flat(300, { g: 3 }).hopper(-150);
        keyHunt(b, 'cell');
        targetBridge(b, 'c5', 760);
      },
      b => {
        b.flat(240); perch(b); b.flat(460, { g: 3 }).swooper(-150, -260);
        timedClimb(b, 'c6', 520);
      },
      b => {
        b.flat(200); b.molten(400, 0).platform(-330, -60, 120).platform(-160, -110, 120); b.flat(300, { g: 3 });
        b.valley(560, 60, { g: 3 }).beetle(-200, 140);
        b.door(200); b.flat(400);
      },
    ], { seed: 388031 }) },
  { id: 'cr3', name: 'Tower Stair', tip: 'Straight up the tallest tower: shafts, a lift, chains, and a five-floor flip tower.',
    build: map([
      b => {
        b.spawn(150); b.flat(400, { g: 3 });
        chimney(b, 240, 600, { g: 2 });
        b.flat(300, { g: 3 }).swooper(-150, -260);
        ropeClimb(b, 560, { chain: true });
      },
      b => {
        ambushLift(b, 620);
        b.secretAt('door'); elevator(b, 520);
        b.flat(240); perch(b); b.flat(420, { g: 3 }).turret(-100);
        flipTower(b, 'c7', 5);
      },
      b => {
        b.hill(500, 70, { g: 3 }).hopper(-150);
        ledges(b, 600, { g: true });
        b.flat(300, { g: 3 }).door(160); b.flat(400);
      },
    ], { seed: 395950 }) },
  { id: 'cr4', name: 'Throne Approach', tip: 'The last halls: a combination lock, the moat, chain swings over the lava and the throne room door.',
    build: map([
      b => {
        b.spawn(150); b.flat(400, { g: 3 });
        comboRoom(b, 'cc', ['●', '■', '▲']);
        b.hill(520, 70, { g: 3 }).turret(-120);
        floodShaft(b, 'c8', 500);
      },
      b => {
        ropeGap(b, 3, { chain: true });
      },
      b => {
        b.flat(240); perch(b); b.flat(460, { g: 3 }).hopper(-150);
        targetBridge(b, 'c9', 800);
        hookDip(b);
      },
      b => {
        arena(b, 1000, { drone: true });
        b.valley(560, 60, { g: 4 }).swooper(-200, -250);
        b.door(200); b.flat(400);
      },
    ], { seed: 403869 }) },
  { id: 'crb', name: 'Sir Rustalot', boss: 'knight', tip: 'BOSS: his shield stops shots. Jump the sweep; when his sword sticks in the floor his visor lifts. The core on his back is always soft.',
    build(b) {
      b.spawn(150); b.flat(500, { g: 4 }).sign(-250, -200, SIGN('An empty throne. A suit of armour beside it, very much not empty.'));
      b.flat(160); b.bossArena('knight', 1500, { girders: [[330, -210, 200], [970, -210, 200]] });
    } },
]);

/* ================= Chapter 12: The Molten Core ================= */
zone({ name: 'The Molten Core', sub: 'Basalt, lava falls, and something big asleep in the heat', theme: 'magma', intro: 'ch12', outro: 'out12', door: 'ch12' }, [
  { id: 'mo1', name: 'Ember Steps', tip: 'Hop the cooled crust over the lava, ride the chains up, and find the furnace key.',
    build: map([
      b => {
        b.spawn(150); b.flat(420, { g: 3 }).sign(-160, -200, SIGN('The Molten Core. The floor glows. Do not touch the bits that glow most.'));
        b.flat(160); b.molten(300, 0).platform(-240, -70, 150); b.flat(320, { g: 3 }).hopper(-140);
        stepsUp(b, 3, 110, 220, { g: 2 });
        b.cp(-60);
        ropeClimb(b, 520, { chain: true });
      },
      b => {
        b.hill(560, 70, { g: 4 }).beetle(-180, 120);
        b.flat(200); b.molten(360, 0).gearArc(5, -340, -130, 300, 120); b.flat(300, { g: 2 });
        keyHunt(b, 'furnace');
      },
      b => {
        b.flat(260, { g: 3 }).swooper(-120, -250);
        crumbleRun(b, 4);
        b.flat(240); perch(b); b.flat(420, { g: 3 });
        b.secretAt('gears'); chimney(b, 240, 520, { g: 2 });
      },
      b => {
        b.valley(520, 70, { g: 4 }).turret(-160);
        b.flat(300, { g: 2 }).door(160); b.flat(400);
      },
    ], { seed: 412093 }) },
  { id: 'mo2', name: 'Lava Falls', tip: 'Ferries over the lake, swinging chains, and a bridge of targets.',
    build: map([
      b => {
        b.spawn(150); b.flat(400, { g: 3 });
        rideRun(b, 'raft', [['flat', 300], ['gap', 320, 0], ['flat', 340], ['gap', 360, 0], ['hill', 400, 60], ['gap', 340, 30], ['flat', 300]]);
        b.hill(540, 80, { g: 4 }).hopper(-150);
        ropeGap(b, 2, { chain: true });
      },
      b => {
        b.flat(220); b.secretAt('door'); ledges(b, 520, { g: true });
        b.flat(300, { g: 3 }).turret(-120);
        targetBridge(b, 'l1', 760);
      },
      b => {
        b.flat(240); perch(b); b.flat(420, { g: 3 }).swooper(-120, -260);
        b.flat(200); b.molten(420, 0).platform(-360, -80, 140).platform(-180, -150, 140); b.flat(300, { g: 3 });
        springUp(b, 420);
      },
      b => {
        b.slope(500, -150, { g: 3 }); b.flat(300).beetle(-140, 100);
        b.door(200); b.flat(400);
      },
    ], { seed: 420011 }) },
  { id: 'mo3', name: 'The Forge', tip: 'Pistons, belts and a timed climb through the old dwarf-bot forge.',
    build: map([
      b => {
        b.spawn(150); b.flat(400, { g: 3 }).sign(-160, -200, SIGN('Somebody built a forge down here, right on top of the lava. Bold.'));
        timedClimb(b, 'l2', 500);
        b.flat(300, { g: 3 }).hopper(-150);
      },
      b => {
        lavaShaft(b, 640);
        b.flat(200); b.molten(320, 0).gearArc(5, -320, -140, 300, 120); b.flat(260);
        flipTower(b, 'l3', 3);
      },
      b => {
        b.hill(520, 80, { g: 4 }).turret(-120);
        liftLever(b, 'l4', 460);
        b.flat(240); perch(b); b.flat(400, { g: 3 });
      },
      b => {
        b.valley(560, 70, { g: 4 }).swooper(-200, -240);
        elevator(b, 480);
        b.flat(300, { g: 2 }).door(160); b.flat(400);
      },
    ], { seed: 427929 }) },
  { id: 'mo4', name: 'Heart of the Mountain', tip: 'Light the furnaces, crack the forge code, and climb to the heart.',
    build: map([
      b => {
        b.spawn(150); b.flat(400, { g: 3 });
        b.flat(100).sign(-20, -220, SIGN('Light every furnace and the gate opens. One is up high: shoot it.'));
        beaconRoom(b, 'l5');
        b.hill(520, 80, { g: 4 }).hopper(-140);
      },
      b => {
        ropeGap(b, 3, { chain: true });
        b.flat(200); b.molten(380, 0).platform(-300, -70, 140); b.flat(300, { g: 3 }).beetle(-120, 100);
      },
      b => {
        comboRoom(b, 'lc', ['▲', '●', '■']);
        b.flat(220); b.secretAt('door'); chimney(b, 240, 560, { g: 2 });
      },
      b => {
        b.flat(300, { g: 3 }).turret(-100);
        crumbleRun(b, 4);
        b.flat(240); perch(b); b.flat(420, { g: 3 });
        b.flat(300, { g: 3 }).door(160); b.flat(400);
      },
    ], { seed: 435847 }) },
  { id: 'mob', name: 'Magmaw', boss: 'golem', tip: 'BOSS: when a fist slams down and sticks, crack the crystal on its back (shoot it or stomp it). Both gone: shoot the core in his chest.',
    build(b) {
      b.spawn(150); b.flat(500, { g: 4 }).sign(-250, -200, SIGN('The heat is unbearable. And the wall at the end of the cave is breathing.'));
      b.flat(160); b.bossArena('golem', 1500, { girders: [[260, -200, 180]] });
    } },
]);

/* ================= Chapter 13: The Sunken Temple ================= */
zone({ name: 'The Sunken Temple', sub: 'Flooded halls, glowing runes, and a face in the wall that remembers', theme: 'temple', intro: 'ch13', outro: 'out13', door: 'ch13' }, [
  { id: 'st1', name: 'Flooded Steps', tip: 'Drain the pits, swim the shafts and follow the runes in.',
    build: map([
      b => {
        b.spawn(150); b.flat(420, { g: 3 }).sign(-160, -200, SIGN('The Sunken Temple. Mind your step: half of it is underwater.'));
        b.flat(200).sign(-80, -200, SIGN('Pull the lever at the bottom and the pit floods. Then swim up.'));
        floodPit(b, 't1', 420, 420);
        b.hill(520, 80, { g: 3 }).hopper(-150);
      },
      b => {
        ropeClimb(b, 520);
        b.flat(300, { g: 3 }).swooper(-120, -250);
      },
      b => {
        b.flat(240); perch(b); b.flat(420, { g: 3 }).beetle(-150, 120);
        keyHunt(b, 'idol');
        b.secretAt('gears'); springUp(b, 420);
      },
      b => {
        b.valley(560, 60, { g: 4 }).hopper(-180);
        b.flat(300, { g: 2 }).door(160); b.flat(400);
      },
    ], { seed: 512101 }) },
  { id: 'st2', name: 'Hall of Echoes', tip: 'Vines over the water, a tower that flips, and a bridge of targets.',
    build: map([
      b => {
        b.spawn(150); b.flat(400, { g: 3 }).sign(-160, -210, SIGN('The vines here are older than Rusty Town. Swing gently.'));
        ropeGap(b, 2, {});
        b.hill(560, 80, { g: 4 }).turret(-120);
      },
      b => {
        flipTower(b, 't2', 3);
        b.flat(200); b.secretAt('door'); ledges(b, 520, { g: true });
      },
      b => {
        b.flat(300, { g: 3 }).swooper(-100, -260);
        targetBridge(b, 't3', 760);
        b.flat(220); perch(b); b.flat(420, { g: 3 }).hopper(-180);
      },
      b => {
        b.slope(500, -160, { g: 3 }); b.flat(300).beetle(-120, 100);
        b.door(200); b.flat(400);
      },
    ], { seed: 520019 }) },
  { id: 'st3', name: 'The Drowned Stair', tip: 'A shaft to flood, a timed climb, and a lift that only goes when asked.',
    build: map([
      b => {
        b.spawn(150); b.flat(400, { g: 3 });
        stepsDown(b, 2, 160, 240, { g: 2 });
        b.flat(200); floodPit(b, 't4', 420, 440);
        chimney(b, 240, 560, { g: 2 });
      },
      b => {
        b.flat(300, { g: 3 }).swooper(-150, -260);
        timedClimb(b, 't5', 480);
      },
      b => {
        boulderRun(b);
        b.hill(520, 80, { g: 3 }).hopper(-150);
        liftLever(b, 't6', 460);
        crumbleRun(b, 4);
        b.flat(240); perch(b); b.flat(420, { g: 3 });
      },
      b => {
        b.flat(160).cp(-80);
        b.valley(600, 70, { g: 4 }).beetle(-200, 140);
        b.door(200); b.flat(400);
      },
    ], { seed: 527937 }) },
  { id: 'st4', name: 'The Rune Vault', tip: 'Light the rune stones, crack the vault code, and go down to meet the Idol.',
    build: map([
      b => {
        b.spawn(150); b.flat(400, { g: 3 });
        b.flat(100).sign(-20, -220, SIGN('Every rune stone lit and the vault opens. One is out of reach: shoot it.'));
        beaconRoom(b, 't7');
        b.hill(560, 80, { g: 4 }).turret(-120);
      },
      b => {
        b.flat(300, { g: 3 }).swooper(-120, -260);
        ropeGap(b, 3, {});
      },
      b => {
        comboRoom(b, 'tc', ['●', '■', '▲']);
        b.flat(220); perch(b); b.flat(460, { g: 3 }).hopper(-150);
        b.secretAt('door'); springUp(b, 420);
      },
      b => {
        b.flat(240); floodPit(b, 't8', 400, 420);
        elevator(b, 520);
        b.flat(300, { g: 3 }).door(160); b.flat(400);
      },
    ], { seed: 535855 }) },
  { id: 'stb', name: 'The Drowned Idol', boss: 'idol', tip: 'BOSS: watch the order the runes light up, then shoot them in that order. Right: its mouth opens, shoot the gem. Wrong: the roof falls in.',
    build(b) {
      b.spawn(150); b.flat(500, { g: 4 }).sign(-250, -200, SIGN('A great stone face, half under water. Its eyes are runes. They are watching you.'));
      b.flat(160); b.bossArena('idol', 1500, { girders: [[230, -230, 220], [1050, -230, 220]] });
    } },
]);

/* ================= Chapter 14: Blossom Gardens ================= */
zone({ name: 'Blossom Gardens', sub: 'Cherry trees, gusts of petals, and a very busy queen', theme: 'blossom', intro: 'ch14', outro: 'out14', door: 'ch14' }, [
  { id: 'bg1', name: 'Petal Path', tip: 'Ride the gusts, hop the stepping stones, and swing across the pond.',
    build: map([
      b => {
        b.spawn(150); b.flat(420, { g: 3 }).sign(-160, -200, SIGN('Blossom Gardens. Megacorp built a garden. It is suspiciously nice.'));
        b.hill(560, 90, { g: 4 }).hopper(-180);
        b.flat(200).sign(-80, -200, SIGN('When the petals blow, jump: the gust carries you over.'));
        gustGap(b, 660);
        stepsUp(b, 3, 110, 220, { g: 2 });
      },
      b => {
        ropeGap(b, 2, {});
        b.flat(240); perch(b); b.flat(420, { g: 3 }).beetle(-150, 120);
      },
      b => {
        b.valley(560, 80, { g: 4 }).swooper(-200, -240);
        keyHunt(b, 'trowel');
        b.secretAt('gears'); springUp(b, 420);
      },
      b => {
        b.hill(500, 70, { g: 4 }).hopper(-150);
        b.flat(300, { g: 2 }).door(160); b.flat(400);
      },
    ], { seed: 611003 }) },
  { id: 'bg2', name: 'The Hedge Maze', tip: 'Headwinds, crumbling trellises and a bridge of targets.',
    build: map([
      b => {
        b.spawn(150); b.flat(400, { g: 3 });
        headwind(b, [[160, -90, 240], [170, -100, 220], [160, -100, 260]]);
        b.hill(540, 80, { g: 4 }).turret(-140);
      },
      b => {
        crumbleRun(b, 4);
        b.flat(200); b.secretAt('door'); ledges(b, 520, { g: true });
      },
      b => {
        b.flat(300, { g: 3 }).swooper(-100, -260);
        targetBridge(b, 'g1', 760);
        b.flat(220); perch(b); b.flat(420, { g: 3 }).hopper(-180);
      },
      b => {
        b.slope(500, -150, { g: 3 }); b.flat(300).beetle(-120, 100);
        b.door(200); b.flat(400);
      },
    ], { seed: 618921 }) },
  { id: 'bg3', name: 'Greenhouse Heights', tip: 'Up through the glasshouses: a flip tower, a timed climb and a lift.',
    build: map([
      b => {
        b.spawn(150); b.flat(400, { g: 3 }).sign(-160, -200, SIGN('The greenhouses go up and up. So do the bees.'));
        flipTower(b, 'g2', 3);
        b.flat(300, { g: 3 }).hopper(-150);
      },
      b => {
        timedClimb(b, 'g3', 480);
        b.flat(240); perch(b); b.flat(420, { g: 3 }).swooper(-120, -250);
      },
      b => {
        zipLine(b, 700, 140);
        gustGap(b, 680);
        liftLever(b, 'g4', 460);
      },
      b => {
        b.valley(560, 70, { g: 4 }).turret(-160);
        b.flat(300, { g: 2 }).door(160); b.flat(400);
      },
    ], { seed: 626839 }) },
  { id: 'bg4', name: 'The Queen’s Lawn', tip: 'Ring the garden bells, crack the gardener’s code, and climb to the hive.',
    build: map([
      b => {
        b.spawn(150); b.flat(400, { g: 3 });
        b.flat(100).sign(-20, -220, SIGN('Light every lantern and the gate opens. One hangs high: shoot it.'));
        beaconRoom(b, 'g5');
        b.hill(560, 80, { g: 4 }).hopper(-120);
      },
      b => {
        ropeGap(b, 3, {});
        b.flat(240); perch(b); b.flat(420, { g: 3 }).beetle(-150, 120);
      },
      b => {
        comboRoom(b, 'gc', ['●', '▲', '■']);
        b.flat(220); b.secretAt('door'); chimney(b, 240, 540, { g: 2 });
      },
      b => {
        headwind(b, [[170, -90, 240], [160, -100, 240]]);
        b.flat(300, { g: 3 }).door(160); b.flat(400);
      },
    ], { seed: 634757 }) },
  { id: 'bgb', name: 'Queen Bzzz', boss: 'bee', tip: 'BOSS: dodge her dives. When she lands on the flower to drink, burst the three honey pods on her tail, then stomp her in the honey.',
    build(b) {
      b.spawn(150); b.flat(500, { g: 4 }).sign(-250, -200, SIGN('A hum like a thousand engines. The flowers here are taller than you.'));
      b.flat(160); b.bossArena('bee', 1500, { girders: [[250, -220, 200], [1050, -220, 200]] });
    } },
]);

/* ================= Chapter 15: The Abyss ================= */
zone({ name: 'The Abyss', sub: 'The bottom of the sea, where the light is all alive', theme: 'abyss', intro: 'ch15', outro: 'out15', door: 'ch15' }, [
  { id: 'ab1', name: 'The Drop-Off', tip: 'Down the reef wall, through a flooded shaft, and past the jellies.',
    build: map([
      b => {
        b.spawn(150); b.flat(420, { g: 3 }).sign(-160, -200, SIGN('The Abyss. Air pockets in an old wreck. Everything down here glows.'));
        stepsDown(b, 3, 120, 220, { g: 2 });
        b.flat(200).sign(-80, -200, SIGN('Pull the lever and the pit floods: swim up and out.'));
        floodPit(b, 'a1', 420, 420);
      },
      b => {
        ropeClimb(b, 520, { chain: true });
        b.flat(300, { g: 3 }).swooper(-120, -250);
      },
      b => {
        b.flat(240); perch(b); b.flat(420, { g: 3 }).hopper(-150);
        keyHunt(b, 'pearl');
        b.secretAt('gears'); chimney(b, 240, 520, { g: 2 });
      },
      b => {
        b.valley(560, 60, { g: 4 }).beetle(-180, 120);
        b.flat(300, { g: 2 }).door(160); b.flat(400);
      },
    ], { seed: 711007 }) },
  { id: 'ab2', name: 'Shipwreck Alley', tip: 'Through the wrecks: swinging chains, a ferry, and a bridge of targets.',
    build: map([
      b => {
        b.spawn(150); b.flat(400, { g: 3 }).sign(-160, -210, SIGN('Old cargo lifts still run down here. Nobody knows who oils them.'));
        ferry(b, 800);
        b.hill(540, 80, { g: 4 }).turret(-140);
        ropeGap(b, 2, { chain: true });
      },
      b => {
        b.flat(200); b.secretAt('door'); ledges(b, 520, { g: true });
        targetBridge(b, 'a2', 760);
      },
      b => {
        b.flat(240); perch(b); b.flat(420, { g: 3 }).swooper(-120, -260);
        floodPit(b, 'a3', 400, 420);
      },
      b => {
        b.slope(500, -160, { g: 3 }); b.flat(300).hopper(-120);
        b.door(200); b.flat(400);
      },
    ], { seed: 718925 }) },
  { id: 'ab3', name: 'The Trench', tip: 'The deepest part: a timed climb, a lift, and something with teeth.',
    build: map([
      b => {
        b.spawn(150); b.flat(400, { g: 3 });
        stepsDown(b, 2, 160, 240, { g: 2 });
        timedClimb(b, 'a4', 500);
      },
      b => {
        b.flat(300, { g: 3 }).swooper(-150, -260);
        flipTower(b, 'a5', 3);
      },
      b => {
        b.hill(520, 80, { g: 3 }).turret(-120);
        liftLever(b, 'a6', 460);
        b.flat(240); perch(b); b.flat(420, { g: 3 });
      },
      b => {
        b.valley(600, 70, { g: 4 }).beetle(-200, 140);
        elevator(b, 480);
        b.door(200); b.flat(400);
      },
    ], { seed: 726843 }) },
  { id: 'ab4', name: 'Lantern Reef', tip: 'Light the reef lanterns, open the vault code, and swim down to the light.',
    build: map([
      b => {
        b.spawn(150); b.flat(400, { g: 3 });
        b.flat(100).sign(-20, -220, SIGN('Every lantern lit and the hatch opens. One is up high: shoot it.'));
        beaconRoom(b, 'a7');
        b.hill(560, 80, { g: 4 }).hopper(-120);
      },
      b => {
        ropeGap(b, 3, { chain: true });
        b.flat(240); perch(b); b.flat(420, { g: 3 }).swooper(-120, -260);
      },
      b => {
        comboRoom(b, 'ac', ['■', '●', '▲']);
        b.flat(220); b.secretAt('door'); springUp(b, 420);
      },
      b => {
        b.flat(240); floodPit(b, 'a8', 400, 420);
        b.flat(300, { g: 3 }).door(160); b.flat(400);
      },
    ], { seed: 734761 }) },
  { id: 'abb', name: 'The Angler', boss: 'angler', tip: 'BOSS: when its eyes appear in the dark, jump the lunge. When the lure swells bright, shoot it; then shoot down its open throat.',
    build(b) {
      b.spawn(150); b.flat(500, { g: 4 }).sign(-250, -200, SIGN('A little light, bobbing in the dark ahead. How pretty. How very, very pretty.'));
      b.flat(160); b.bossArena('angler', 1500, { girders: [[300, -200, 200], [1000, -200, 200]] });
    } },
]);

/* ================= Chapter 16: Hollow Manor ================= */
zone({ name: 'Hollow Manor', sub: 'Creaking stairs, candles that light themselves, and a host who never left', theme: 'manor', intro: 'ch16', outro: 'out16', door: 'ch16' }, [
  { id: 'hm1', name: 'The Front Door', tip: 'In through the hall: a key behind the portraits and a staircase that falls apart.',
    build: map([
      b => {
        b.spawn(150); b.flat(420, { g: 3 }).sign(-160, -200, SIGN('Hollow Manor. The door opened by itself. That is fine. That is totally fine.'));
        stepsUp(b, 3, 110, 220, { g: 2 });
        b.hill(520, 70, { g: 3 }).hopper(-150);
        crumbleRun(b, 4);
      },
      b => {
        b.flat(240); perch(b); b.flat(420, { g: 3 }).swooper(-120, -250);
        keyHunt(b, 'skeleton');
      },
      b => {
        b.valley(520, 70, { g: 4 }).beetle(-180, 120);
        ropeClimb(b, 520, { chain: true });
        b.secretAt('gears'); springUp(b, 420);
      },
      b => {
        b.flat(300, { g: 3 }).turret(-120);
        b.flat(300, { g: 2 }).door(160); b.flat(400);
      },
    ], { seed: 811009 }) },
  { id: 'hm2', name: 'The Library', tip: 'Bookshelves that flip, a ladder that will not wait, and a bridge of targets.',
    build: map([
      b => {
        b.spawn(150); b.flat(400, { g: 3 }).sign(-160, -210, SIGN('The library. Books on every wall. Some of them are watching.'));
        flipTower(b, 'h1', 3);
        b.hill(540, 80, { g: 4 }).hopper(-150);
      },
      b => {
        timedClimb(b, 'h2', 480);
        b.flat(200); b.secretAt('door'); ledges(b, 520, { g: true });
      },
      b => {
        b.flat(300, { g: 3 }).swooper(-100, -260);
        targetBridge(b, 'h3', 760);
        b.flat(220); perch(b); b.flat(420, { g: 3 }).beetle(-150, 120);
      },
      b => {
        b.slope(500, -150, { g: 3 }); b.flat(300).turret(-120);
        b.door(200); b.flat(400);
      },
    ], { seed: 818927 }) },
  { id: 'hm3', name: 'The Clock Tower', tip: 'Up the inside of the clock: chains, a lift, and gears that bite.',
    build: map([
      b => {
        b.spawn(150); b.flat(400, { g: 3 });
        ropeGap(b, 2, { chain: true });
        chimney(b, 240, 560, { g: 2 });
      },
      b => {
        b.flat(300, { g: 3 }).swooper(-150, -260);
        liftLever(b, 'h4', 460);
        b.flat(240); perch(b); b.flat(420, { g: 3 });
      },
      b => {
        ambushLift(b, 560);
        b.hill(520, 80, { g: 3 }).hopper(-150);
        elevator(b, 480);
        crumbleRun(b, 4);
      },
      b => {
        b.valley(600, 70, { g: 4 }).beetle(-200, 140);
        b.door(200); b.flat(400);
      },
    ], { seed: 826845 }) },
  { id: 'hm4', name: 'The Ballroom', tip: 'Light the candles, crack the music-box code, and go to meet your host.',
    build: map([
      b => {
        b.spawn(150); b.flat(400, { g: 3 });
        b.flat(100).sign(-20, -220, SIGN('Light every candle and the doors open. One is up on the chandelier: shoot it.'));
        beaconRoom(b, 'h5');
        b.hill(560, 80, { g: 4 }).hopper(-120);
      },
      b => {
        ropeGap(b, 3, { chain: true });
        b.flat(240); perch(b); b.flat(420, { g: 3 }).swooper(-120, -260);
      },
      b => {
        comboRoom(b, 'hc', ['▲', '■', '●']);
        b.flat(220); b.secretAt('door'); springUp(b, 420);
      },
      b => {
        flipTower(b, 'h6', 3);
        b.flat(300, { g: 3 }).door(160); b.flat(400);
      },
    ], { seed: 834763 }) },
  { id: 'hmb', name: 'Count Flicker', boss: 'ghost', tip: 'BOSS: shots go straight through him. Shoot a lamp to light it: caught in its light he turns solid, so shoot the heart in his chest.',
    build(b) {
      b.spawn(150); b.flat(500, { g: 4 }).sign(-250, -200, SIGN('A grand hall. Three old lamps. And a voice: “Do come in. Do stay. Forever.”'));
      b.flat(160); b.bossArena('ghost', 1500, { girders: [[230, -220, 200], [1050, -220, 200]] });
    } },
]);

/* ================= Chapter 17: Carnival of Gears ================= */
zone({ name: 'Carnival of Gears', sub: 'Rides, games, balloons, and the greatest show on scrap', theme: 'carnival', intro: 'ch17', outro: 'finale2', door: 'ch17' }, [
  { id: 'cg1', name: 'The Midway', tip: 'Bounce, ride, and win a prize: the carnival is open!',
    build: map([
      b => {
        b.spawn(150); b.flat(420, { g: 3 }).sign(-160, -200, SIGN('Carnival of Gears! Rides! Games! Prizes! (Prizes not guaranteed.)'));
        springUp(b, 420);
        b.hill(560, 90, { g: 4 }).hopper(-180);
        ferry(b, 760);
      },
      b => {
        ropeGap(b, 2, {});
        b.flat(240); perch(b); b.flat(420, { g: 3 }).beetle(-150, 120);
      },
      b => {
        b.valley(560, 80, { g: 4 }).swooper(-200, -240);
        keyHunt(b, 'ticket');
        b.secretAt('gears'); chimney(b, 240, 520, { g: 2 });
      },
      b => {
        b.hill(500, 70, { g: 4 }).hopper(-150);
        b.flat(300, { g: 2 }).door(160); b.flat(400);
      },
    ], { seed: 911011 }) },
  { id: 'cg2', name: 'Shooting Gallery', tip: 'Every target a bridge: shoot them all, and mind the ducks.',
    build: map([
      b => {
        b.spawn(150); b.flat(400, { g: 3 }).sign(-160, -210, SIGN('Step right up! Hit the targets, win the bridge!'));
        targetBridge(b, 'c1', 760);
        b.hill(540, 80, { g: 4 }).turret(-140);
      },
      b => {
        crumbleRun(b, 4);
        b.flat(200); b.secretAt('door'); ledges(b, 520, { g: true });
      },
      b => {
        cannonRun(b, 4);
        b.flat(300, { g: 3 }).swooper(-100, -260);
        targetBridge(b, 'c2', 760);
        b.flat(220); perch(b); b.flat(420, { g: 3 }).hopper(-180);
      },
      b => {
        b.slope(500, -150, { g: 3 }); b.flat(300).beetle(-120, 100);
        b.door(200); b.flat(400);
      },
    ], { seed: 918929 }) },
  { id: 'cg3', name: 'The Big Wheel', tip: 'Up and around: a flip tower, a timed climb and a ride to the top.',
    build: map([
      b => {
        b.spawn(150); b.flat(400, { g: 3 }).sign(-160, -200, SIGN('The Big Wheel goes all the way up. So do you.'));
        flipTower(b, 'c3', 3);
        b.flat(300, { g: 3 }).hopper(-150);
      },
      b => {
        timedClimb(b, 'c4', 480);
        b.flat(240); perch(b); b.flat(420, { g: 3 }).swooper(-120, -250);
      },
      b => {
        rideRun(b, 'coaster', [['slope', 600, 300], ['hill', 500, 160], ['gap', 320, -60], ['flat', 200], ['slope', 500, 200], ['gap', 360, 0], ['hill', 600, 200], ['gap', 300, 40], ['flat', 200]]);
        liftLever(b, 'c5', 460);
      },
      b => {
        b.valley(560, 70, { g: 4 }).turret(-160);
        b.flat(300, { g: 2 }).door(160); b.flat(400);
      },
    ], { seed: 926847 }) },
  { id: 'cg4', name: 'The Big Top', tip: 'Light up the tent, crack the strongman’s lock, and take your seat for the show.',
    build: map([
      b => {
        b.spawn(150); b.flat(400, { g: 3 });
        b.flat(100).sign(-20, -220, SIGN('Light every bulb and the curtain rises. One is up high: shoot it.'));
        beaconRoom(b, 'c6');
        b.hill(560, 80, { g: 4 }).hopper(-120);
      },
      b => {
        bumperArena(b, 3);
        ropeGap(b, 3, {});
        b.flat(240); perch(b); b.flat(420, { g: 3 }).beetle(-150, 120);
      },
      b => {
        comboRoom(b, 'cc', ['●', '■', '▲']);
        b.flat(220); b.secretAt('door'); springUp(b, 440);
      },
      b => {
        b.flat(160).cp(-80);
        b.flat(300, { g: 3 }).turret(-100);
        b.flat(300, { g: 3 }).door(160); b.flat(400);
      },
    ], { seed: 934765 }) },
  { id: 'cgb', name: 'Ringmaster Rex', boss: 'ring', tip: 'BOSS: dodge the bombs and pies. Shoot the bullseye riding the rail and he drops in the dunk tank: hit the dome on his head. Never the skull target!',
    build(b) {
      b.spawn(150); b.flat(500, { g: 4 }).sign(-250, -200, SIGN('LADIES, GENTLEBOTS AND RUSTY: the greatest show on scrap!'));
      b.flat(160); b.bossArena('ring', 1500, { girders: [[200, -230, 200], [1100, -230, 200]] });
    } },
]);

// Rusty Town: a playground of a level, storey on storey, zigzagging up. Downhills into loops, halfpipes, quarter-pipes,
// bounce pads and rolling hills, with a door every so often: the chapters in order on the way up, and the town's
// other doors (the shop, the museum, the boss rush, the daily climb, the workshop, the theater) along the way. No pits,
// nothing that hurts: this is the fun part.
const HUBDOOR = (b, id, label, n) => { b.flat(320, { g: 2 }); b.door(-160, n ? { id, label, n } : { id, label }); b.flat(80); return b; };
// every storey up starts with a lift straight back down to the street
const HUBDOWN = b => { b.flat(120); HUBDOOR(b, 'down', '▼ Express lift: Street'); return b; };
/* ================= Chapter 18: Dustbowl Gulch ================= */
zone({ name: 'Dustbowl Gulch', sub: 'Tumbleweeds, a ghost town, a canyon under the stars, and the fastest draw in the west', theme: 'desert', door: 'ch18' }, [
  { id: 'dg1', name: 'Tumbleweed Trail', tip: 'Ride the hot wind over the dunes and find the sheriff’s spare key.',
    build: map([
      b => {
        b.spawn(150); b.flat(420, { g: 3 }).sign(-160, -200, SIGN('Dustbowl Gulch. Hot wind, cold sheriff. Keep your hat on.'));
        b.hill(560, 90, { g: 4 }).hopper(-180);
        b.flat(200).sign(-80, -200, SIGN('When the dust blows, jump: the wind carries you across.'));
        gustGap(b, 660);
      },
      b => {
        rideRun(b, 'board', [['slope', 700, 300], ['ramp', 160, -70], ['gap', 300, 60], ['slope', 600, 240], ['ramp', 180, -90], ['gap', 340, 80], ['slope', 500, 160], ['flat', 200]]);
        b.valley(560, 80, { g: 4 }).beetle(-200, 140);
        keyHunt(b, 'tinstar');
        b.flat(240); perch(b); b.flat(420, { g: 3 }).swooper(-120, -250);
      },
      b => {
        b.hill(520, 70, { g: 4 }).turret(-120);
        headwind(b, [[160, -90, 240], [170, -100, 220], [160, -100, 260]]);
        b.secretAt('gears'); springUp(b, 420);
      },
      b => {
        b.valley(560, 70, { g: 4 }).hopper(-180);
        b.flat(300, { g: 2 }).door(160); b.flat(400);
      },
    ], { seed: 1011013 }) },
  { id: 'dg2', name: 'Ghost Town', tip: 'Over the rooftops of an empty town, through the saloon’s shooting gallery.',
    build: map([
      b => {
        b.spawn(150); b.flat(400, { g: 3 }).sign(-160, -210, SIGN('A whole town, and not a soul. Just the wind, and a piano playing by itself.'));
        roofs(b, [[180, -90, 260], [200, -60, 220], [220, 80, 300], [200, -100, 240]], { g: 1 });
        b.hill(500, 70, { g: 3 }).turret(-140);
      },
      b => {
        targetBridge(b, 'd1', 760);
        b.flat(200); b.secretAt('door'); ledges(b, 520, { g: true });
      },
      b => {
        b.flat(300, { g: 3 }).swooper(-100, -260);
        crumbleRun(b, 4);
        b.flat(220); perch(b); b.flat(420, { g: 3 }).hopper(-180);
      },
      b => {
        b.slope(500, -150, { g: 3 }); b.flat(300).beetle(-120, 100);
        b.door(200); b.flat(400);
      },
    ], { seed: 1018931 }) },
  { id: 'dg3', name: 'Night Canyon', theme: 'nightdesert', tip: 'Down the canyon after dark: campfires, a long rope swing and a lift up the cliff.',
    build: map([
      b => {
        b.spawn(150); b.flat(420, { g: 3 }).sign(-160, -200, SIGN('Night in the canyon. Keep near the campfires: the scrap out here does not sleep.'));
        stepsDown(b, 3, 120, 220, { g: 2 });
        ropeGap(b, 2, {});
      },
      b => {
        b.flat(300, { g: 3 }).swooper(-120, -260);
        chimney(b, 240, 540, { g: 2 });
        b.flat(240); perch(b); b.flat(420, { g: 3 }).hopper(-150);
      },
      b => {
        glideGap(b, 1200, 80);
        b.flat(100).sign(-20, -220, SIGN('Light every lantern on the trail and the gate opens. One is high on the rock: shoot it.'));
        beaconRoom(b, 'd2');
        liftLever(b, 'd3', 460);
      },
      b => {
        b.valley(600, 70, { g: 4 }).beetle(-200, 140);
        b.door(200); b.flat(400);
      },
    ], { seed: 1026849 }) },
  { id: 'dg4', name: 'Mesa Railroad', tip: 'Pump the handcar along the old railroad, crack the bank vault, and ride into town.',
    build: map([
      b => {
        b.spawn(150); b.flat(400, { g: 3 });
        rideRun(b, 'cart', [['slope', 500, 160], ['gap', 320, 0], ['hill', 500, 90], ['gap', 360, 40], ['flat', 300], ['slope', 400, 140], ['gap', 360, -40], ['flat', 200]]);
      },
      b => {
        b.flat(300, { g: 3 }).turret(-120);
        ropeGap(b, 3, { chain: true });
        b.flat(240); perch(b); b.flat(420, { g: 3 }).hopper(-150);
      },
      b => {
        comboRoom(b, 'dc', ['▲', '■', '●']);
        b.flat(220); b.secretAt('door'); springUp(b, 440);
      },
      b => {
        b.hill(520, 80, { g: 4 }).swooper(-150, -250);
        b.flat(300, { g: 3 }).door(160); b.flat(400);
      },
    ], { seed: 1034767 }) },
  { id: 'dgb', name: 'Sheriff Sixgun', boss: 'sheriff', tip: 'BOSS: when he says DRAW, shoot the star on his chest before he fires. Jump his steam horse (its boiler is open after it crashes), dodge the dynamite.',
    build(b) {
      b.spawn(150); b.flat(500, { g: 4 }).sign(-250, -200, SIGN('High noon. A tumbleweed rolls by. Somewhere, a harmonica.'));
      b.flat(160); b.bossArena('sheriff', 1500, { girders: [[250, -220, 200], [1050, -220, 200]] });
    } },
]);

hub(map([
  b => {   // Main Street: the town's doors to the left of where you start, the chapters to the right (and up)
    b.flat(200).sign(-100, -200, SIGN('The end of Main Street. Nice and quiet down here.'));
    HUBDOOR(b, 'tent', 'Campsite'); b.flat(120);
    HUBDOOR(b, 'jukebox', 'Jukebox');
    HUBDOOR(b, 'theater', 'Cutscenes');
    b.hill(400, 60, { g: 3 });
    HUBDOOR(b, 'editor', 'Workshop');
    HUBDOOR(b, 'daily', 'Daily Climb');
    HUBDOOR(b, 'race', 'Race a Friend');
    b.valley(500, 90, { g: 4 });
    HUBDOOR(b, 'rush', 'Boss Rush');
    HUBDOOR(b, 'museum', 'Relic Museum');
    b.hill(400, 60, { g: 3 });
    HUBDOOR(b, 'locker', 'Your Locker');
    HUBDOOR(b, 'shop', 'Penny’s Parts');
    b.flat(160); b.spawn(60);
    b.flat(420).sign(-220, -210, SIGN('Rusty Town! The shop and the rest of town are back to the left. The chapters: right, and up.', 'Rusty Town! The shop and the rest of town are back to the left. The chapters: right, and up.'));
    b.flat(120); b.slope(560, 230, { g: 4 }); b.flat(160); b.loop(170, { g: 8 }); b.flat(260);
    HUBDOOR(b, 'ch1', 'Green Valley', 1);
    b.slope(520, -200, { g: 3 }); b.hill(560, 90, { g: 4 });
    HUBDOOR(b, 'ch2', 'The Scrapyard', 2);
    b.flat(160).sign(-80, -200, SIGN('Up you go: the rest of the chapters are upstairs.'));
  },
  b => {   // the halfpipe
    HUBDOWN(b);
    HUBDOOR(b, 'ch3', 'The Assembly Line', 3);
    b.flat(120); b.valley(900, 260, { g: 6 }); b.flat(120);
    HUBDOOR(b, 'ch4', 'Megacorp Labs', 4);
    b.hill(520, 120, { g: 4 }); b.valley(480, 90, { g: 3 }); b.hill(560, 150, { g: 4 });
    HUBDOOR(b, 'ch5', 'Maple Hollow', 5);
  },
  b => {   // the loop-de-loop run
    HUBDOWN(b);
    HUBDOOR(b, 'ch6', 'Frostbite Peaks', 6);
    b.flat(120); b.slope(600, 260, { g: 4 }); b.flat(200); b.loop(170, { g: 8 }); b.flat(300); b.slope(500, -200); b.flat(160);
    HUBDOOR(b, 'ch7', 'Rainy Harbor', 7);
    b.hill(600, 110, { g: 5 });
    HUBDOOR(b, 'ch8', 'Sky Isles', 8);
  },
  b => {   // the dark quarter: chapters 9 to 11
    HUBDOWN(b);
    HUBDOOR(b, 'ch9', 'The Deep Mine', 9);
    b.flat(120); b.valley(700, 200, { g: 5 }); b.flat(120);
    HUBDOOR(b, 'ch10', 'Witchwood', 10);
    b.flat(120); b.slope(500, 220, { g: 3 }); b.flat(160); b.loop(160, { g: 8 }); b.flat(240); b.slope(500, -220);
    HUBDOOR(b, 'ch11', 'Castle Rustmoor', 11);
  },
  b => {   // the jumps: a bounce pad over a dip, a big halfpipe
    HUBDOWN(b);
    HUBDOOR(b, 'ch12', 'The Molten Core', 12);
    b.flat(200).spring(-80, 1350); b.flat(120); b.valley(800, 160, { g: 0 }).gearArc(9, -620, -300, 440, 180); b.flat(120);
    HUBDOOR(b, 'ch13', 'The Sunken Temple', 13);
    b.flat(120); b.valley(900, 280, { g: 6 }); b.flat(120);
    HUBDOOR(b, 'ch14', 'Blossom Gardens', 14);
  },
  b => {   // the double loop
    HUBDOWN(b);
    HUBDOOR(b, 'ch15', 'The Abyss', 15);
    b.flat(120); b.slope(700, 320, { g: 5 }); b.flat(200); b.loop(170, { g: 8 }); b.flat(160); b.loop(150, { g: 8 }); b.flat(300); b.slope(600, -280);
    HUBDOOR(b, 'ch16', 'Hollow Manor', 16);
    b.hill(520, 130, { g: 4 }); b.valley(480, 100, { g: 3 }); b.hill(560, 160, { g: 4 });
    HUBDOOR(b, 'ch17', 'Carnival of Gears', 17);
  },
  b => {   // the frontier: the newest chapter, past the carnival
    HUBDOWN(b);
    b.flat(120); b.hill(600, 120, { g: 5 }); b.valley(500, 90, { g: 3 });
    HUBDOOR(b, 'ch18', 'Dustbowl Gulch', 18);
  },
  b => {   // the roof: one last big run, for the fun of it
    HUBDOWN(b);
    b.flat(200).sign(-100, -210, SIGN('The roof of Rusty Town. Nice view. Now: the big one.'));
    b.flat(200); b.slope(800, 360, { g: 6 }); b.flat(200); b.loop(200, { g: 10 }); b.flat(300); b.valley(900, 260, { g: 6 }); b.flat(600, { g: 4 });
  },
], { seed: 4242, extra: false, climbs: ['spring', 'rope', 'lift', 'elevator'] }));
// (no checkpoints in town: you cannot fall out of it, and the flags just clutter it)
{ const H = RustyPants.HUB, build = H.build; H.build = () => { const L = build(); L.items = L.items.filter(i => i.k !== 'cp'); return L; }; }
})();

/* ================= relics and secret rooms =================
   Two levels a chapter hide a tunnel (walk through a cracked cliff face) with a door in it. Behind it is a short, hard room
   made from that level's pieces, and at its end a relic: an odd bit of old-world junk for the Relic Museum. (Relics unlock things to wear: see RELIC_GIFTS.) */
(function () {
"use strict";
const { LEVELS, Builder, mulberry, pieces: P } = RustyPants;
const SIGN = (k, t) => k + "|" + (t || k);
// level id: [name, what the museum card says, shape, colour]
const RELICS = {
  gv1: ['Daisy Chain', 'Someone made this before the factories came. It has not wilted.', 'flower', '#ffe36a'],
  gv2: ['Windmill Sail', 'A whole sail, folded up very small. Squeaks when unfolded.', 'sail', '#f2ede4'],
  gv3: ['Robin’s Egg', 'Blue, speckled, and (luckily) hollow.', 'egg', '#8fd6ff'],
  gv4: ['Bluebell Lamp', 'Glows a little when nobody is looking at it.', 'lantern', '#6a8cff'],
  gv5: ['Geode', 'Plain rock on the outside. Do not judge.', 'gem', '#b07aff'],
  sy1: ['Hubcap Mirror', 'You can see yourself in it, dented.', 'disc', '#c9c3cf'],
  sy2: ['Crane Hook', 'The smallest crane hook in the world. Or a very big fish hook.', 'hook', '#ffb03a'],
  sy3: ['Mixtape', '“SUMMER JAMS 1987”. The tape is fine. The songs are not.', 'cassette', '#ff5fa2'],
  sy4: ['Crushed Can', 'A perfect cube. The crusher was very proud of it.', 'cube', '#e04a4a'],
  sy5: ['Desert Rose', 'A crystal that grew like a flower in the sand.', 'flower', '#ffb38a'],
  al1: ['Golden Bolt', 'Bolt number one off the very first line.', 'bolt', '#ffd23f'],
  al2: ['Piston Ring', 'Still warm, somehow.', 'ring', '#e07a35'],
  al3: ['Foreman’s Whistle', 'One blow and everybody back to work. Do not blow it.', 'whistle', '#c9c3cf'],
  al4: ['Smelter Ingot', 'Heavier than it looks, and it looks heavy.', 'cube', '#ffb03a'],
  al5: ['Lava Pearl', 'Formed in slag over a hundred years. Warm to touch.', 'egg', '#ff6a2a'],
  ml1: ['Petri Dish', 'Something in it is waving.', 'disc', '#a6ff3a'],
  ml2: ['Anti-Gravity Spoon', 'Lift it and it lifts you back.', 'spoon', '#49f0ff'],
  ml3: ['Keycard', 'ACCESS: EVERYTHING. It expired in 1999.', 'card', '#ffffff'],
  ml4: ['Floppy Disk', 'Contains one save file: yours, from the future.', 'floppy', '#3a6ac8'],
  ml5: ['Neon Sign Letter', 'An “O” from a sign that now says “PEN 24 H URS”.', 'ring', '#ff5fa2'],
  mh1: ['Perfect Leaf', 'The most orange leaf of the year, pressed and kept.', 'leaf', '#ff8a2a'],
  mh2: ['Weathervane Rooster', 'Points wherever the wind is. Usually at you.', 'bird', '#c9c3cf'],
  mh3: ['Golden Apple', 'Not edible. We checked.', 'apple', '#ffd23f'],
  mh4: ['Scarecrow Button', 'A big brass button off a very old coat.', 'disc', '#c89a3a'],
  fp1: ['Snow Globe', 'Shake it: a tiny Rusty Town in the snow.', 'globe', '#bfe8ff'],
  fp2: ['Ski Goggles', 'Rose-tinted. Everything looks better.', 'goggles', '#ff8ac8'],
  fp3: ['Icicle', 'Has not melted in three summers.', 'crystal', '#a8e8ff'],
  fp4: ['Lost Mitten', 'The other one is out there somewhere.', 'mitten', '#e04a4a'],
  fp5: ['Cable Car Ticket', 'Single journey. Valid forever.', 'card', '#ffd23f'],
  fp6: ['Summit Flag', 'Somebody got here first. Now you have their flag.', 'flag', '#ff4a4a'],
  hb1: ['Message in a Bottle', 'It says “HELP, I AM STUCK IN A BOTTLE”.', 'bottle', '#7fdcb0'],
  hb2: ['Lighthouse Lens', 'Focuses any light into a beam. Even a candle.', 'gem', '#fff3a0'],
  hb3: ['Ship in a Bottle', 'Nobody knows how they get them in.', 'bottle', '#c89a6a'],
  hb4: ['Rubber Duck', 'Survived the storm drains. Unbothered.', 'duck', '#ffd23f'],
  sk1: ['Cloud in a Jar', 'Rains a little, inside, when you are sad.', 'jar', '#f2ede4'],
  sk2: ['Waterfall Pebble', 'Smoothed by ten thousand years of falling water.', 'egg', '#8ac0d8'],
  sk3: ['Paper Lantern', 'Never quite goes out.', 'lantern', '#ff9a3c'],
  sk4: ['Bottled Lightning', 'Do NOT open.', 'jar', '#ffe36a'],
  sk5: ['Baron’s Monocle', 'Fell off in shock when you showed up.', 'monocle', '#ffd23f'],
  dm2: ['Canary Cage', 'Empty. The canary retired somewhere sunny.', 'jar', '#ffd23f'],
  dm4: ['Lucky Nugget', 'The first gold the mine ever gave up. Still a little warm.', 'gem', '#ffc93a'],
  wf2: ['Witch’s Acorn', 'Plant it and something grows. Nobody has dared.', 'egg', '#a0703a'],
  wf4: ['Firefly Lantern', 'They glow brighter when you hum.', 'jar', '#c8ff7a'],
  cr1: ['Signet Ring', 'The Rustmoor crest: a gear, rampant.', 'ring', '#ffc93a'],
  cr3: ['Knight’s Pennant', 'From the top of the tallest tower. It still flutters indoors.', 'flag', '#c8302a'],
  mo2: ['Dragon Scale', 'Hot to the touch. Nobody has seen the dragon. Yet.', 'gem', '#ff7a3a'],
  mo4: ['Obsidian Mirror', 'Black glass, perfectly smooth. Your reflection looks braver.', 'disc', '#3a2a4a'],
  st2: ['Singing Shell', 'Hold it to your ear: it hums the temple song.', 'egg', '#ffd8e8'],
  dg2: ['Wanted Poster', 'WANTED: one robot in loud pants. REWARD: 5 gears. Rude.', 'card', '#e8c890'],
  dg4: ['Golden Spike', 'The last spike of the railroad. Still shiny.', 'crystal', '#ffc93a'],
  hm2: ['Haunted Locket', 'Open it and a tiny voice says “boo”. Close it quickly.', 'ring', '#c8a0ff'],
  hm4: ['Music Box', 'Plays a waltz. Somebody is always dancing to it.', 'card', '#ffd27a'],
  cg2: ['Giant Teddy', 'The top prize. Took 400 throws. Worth it.', 'duck', '#c89a6a'],
  cg4: ['Golden Ticket', 'Admit one. To everything. Forever.', 'card', '#ffd23f'],
  bg2: ['Pressed Flower', 'A cherry blossom, pressed flat in a book about robots.', 'card', '#ffb8d8'],
  bg4: ['Royal Jelly Jar', 'Smells of flowers and engine oil.', 'jar', '#ffc93a'],
  ab2: ['Glowing Pearl', 'It lights up the museum at night all by itself.', 'egg', '#bff8ff'],
  ab4: ['Diving Helmet', 'Brass, round, and full of echoes.', 'globe', '#c89a3a'],
  st4: ['Rune Tablet', 'Three runes. Nobody knows what they mean. The Idol did.', 'card', '#7affe0'],
};
// every 5 relics unlocks a free bit of the wardrobe
const RELIC_GIFTS = [[2, 'hat', 'explorer'], [4, 'cape', 'relic'], [6, 'hair', 'braids'], [8, 'hat', 'halo'], [10, 'cape', 'aurora'], [12, 'hat', 'antlers'], [14, 'hair', 'starry'], [16, 'cape', 'golden'], [18, 'trail', 'comet'], [20, 'face', 'stars'], [22, 'trail', 'wisps']];

const CHAIN = { yard: 1, factory: 1, lab: 1, city: 1, cave: 1, mine: 1, castle: 1, magma: 1, abyss: 1 };
// the challenge pieces a room is made from (k: a unique switch id inside the room)
function roomPool(th) {
  const c = { chain: !!CHAIN[th] };
  const pool = [
    b => { b.flat(140); b.block(-60, -760, 60, 618, 'plate'); b.flat(240, { g: 2 }); b.cliff(-560); b.flat(200, { g: 2 }); },
    b => P.ropeGap(b, 3, c),
    b => P.crumbleRun(b, 5),
    (b, k) => P.timedClimb(b, k, 520),
    (b, k) => P.flipTower(b, k, 3),
    b => P.ropeClimb(b, 600, c),
    b => { b.flat(160); for (const [gap, dy, w] of [[230, -90, 170], [250, -90, 150], [270, 70, 200], [240, -100, 160]]) { b.gap(gap, dy); b.flat(w, { g: 1 }); } },
    b => { b.flat(200); b.spring(-100, 1600); b.flat(220); b.cliff(-470); b.flat(200, { g: 3 }); },
  ];
  if (th === 'winter') pool.push(b => P.iceSteps(b, 4, 120, 200));
  if (th === 'autumn') pool.push(b => P.gustGap(b, 720));
  if (th === 'harbor') pool.push((b, k) => P.floodPit(b, k, 400, 420));
  if (th === 'sky') pool.push(b => P.ferry(b, 820));
  return pool;
}
function secretRoom(lv) {
  const R = RELICS[lv.id];
  return { id: lv.id + '-x', name: 'Secret: ' + R[0], theme: lv.theme, zone: lv.zone, i: lv.i, n: lv.n, secretOf: lv, tip: 'A secret room. The relic is at the end.',
    build() {
      const b = new Builder(), rnd = mulberry(lv.i * 7919 + 13), pool = roomPool(lv.theme), n = 3 + (lv.zone > 3 ? 1 : 0), used = new Set();
      b.spawn(150); b.flat(360, { g: 2 }).sign(-160, -200, SIGN('A secret room! The relic is at the far end. The door back is there too.'));
      for (let i = 0; i < n; i++) { let j; do j = (rnd() * pool.length) | 0; while (used.has(j) && used.size < pool.length); used.add(j); pool[j](b, 'x' + i); b.flat(220, { g: 2 }); }
      b.flat(240).relic(-120, -70); b.flat(260); b.door(-60); b.flat(300);
      return b.finish();
    } };
}
// only the levels with a secret tunnel holding a door (b.secretAt('door')) have a room, and so a relic
for (const lv of LEVELS) if (!lv.boss && RELICS[lv.id] && lv.geoSecret !== false) { const L = lv.geo || (lv.geo = lv.build()); if (L.items.some(i => i.secret)) lv.room = secretRoom(lv); }
Object.assign(RustyPants, { RELICS, RELIC_GIFTS });
})();

/* ================= par times =================
   How long the route bot (tools/route.js) takes, a little rounded up: the gold medal time. Written by tools/par.js. */
(function () {
"use strict";
/* PAR:BEGIN */
const PAR = {};
/* PAR:END */
for (const lv of RustyPants.LEVELS) if (PAR[lv.id]) lv.par = PAR[lv.id];
})();
