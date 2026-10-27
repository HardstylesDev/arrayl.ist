/* rusty.pants core: level geometry, momentum physics, weapons and enemies.
   No DOM in here, so the same file also runs in node (see tools/check.js).
   Everything is published on one global: RustyPants.
   World units are pixels and seconds, y points DOWN. The sim steps at a fixed 120 Hz.

   How the ground works (the Sonic way): terrain is a set of chains (polylines). A chain's solid side is on the right of its
   direction of travel, so a floor drawn left to right is solid below and its normal points up. While you stand on a chain
   you are glued to it and move ALONG it with one number, the ground speed (gs): that is what lets you run up slopes,
   through loops and up walls. Gravity pulls on gs along the slope. You fall off a wall or ceiling when gs gets too low,
   and you fly off the end of a chain or off a crest that curves away faster than gravity can hold you. */
(function (root) {
"use strict";
const DT = 1 / 120;
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const sgn = v => v > 0 ? 1 : v < 0 ? -1 : 0;
// a deep copy of plain data (objects, arrays, numbers...)
function dcopy(o) { if (o === null || typeof o !== 'object') return o; if (Array.isArray(o)) return o.map(dcopy); const r = {}; for (const k in o) r[k] = dcopy(o[k]); return r; }
function mulberry(a) { return function () { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

/* ---------------- tuning ---------------- */
const PH = {
  G: 2300,             // gravity
  R: 16, HEAD: 26, HR: 12,   // body circle radius; the head circle sits HEAD above it (gone while sliding or curled)
  ACC0: 2400, KICK: 300,     // the quick first push, up to KICK speed...
  ACC1: 560, TOP: 760,       // ...then momentum builds up to the top running speed (WD-40 raises both)
  BRAKE: 3400, FRIC: 2300, SFRIC: 210, BFRIC: 80, CFRIC: 2400, CRAWL: 150,
  SLOPE_RUN: 0.55, SLOPE_SLIDE: 1.2, SLOPE_CROUCH: 0.8,  // how hard gravity pulls you along a slope
  MAXV: 1900,
  JUMP: 880, JCUT: 470, AIR: 1150, AIRTURN: 3200, AIRDRAG: 300, AIRTOP: 760, FALL: 1500,
  FALLG: 1.2,          // gravity is a bit stronger on the way down: snappier arcs
  WJX: 500, WJY: 820, WSLIDE: 230,
  SLIP: 330,           // slower than this on a wall or ceiling and you peel off
  SLIDE_MIN: 200,      // DOWN at this speed or more is a slide, below it a duck
  COYOTE: 0.12, JBUF: 0.15,
  LIFT: 3500, LIFTV: 720,
};

// how foes notice you: how far they see (px), and how well they hear (x the noise's reach)
const SENSE = { beetle: { range: 430, ears: 1, wits: 0.45 }, drone: { range: 640, ears: 0.8 }, turret: { range: 780, ears: 0.7 }, hopper: { range: 520, ears: 1.1 },
  roller: { range: 380, ears: 0.6 }, swooper: { range: 330, ears: 1.3 }, mech: { range: 720, ears: 1 }, trooper: { range: 680, ears: 1, wits: 0.6 } };
// scrap troopers: robots your size, each carrying something. keep: the distance it likes to fight from; reach: how far it
// will shoot; aimT: how long it lines up (the warning you get); turn: how long it takes to turn round on you; shield: how much a riot shield soaks up from the front
// before it breaks (blades, the laser and blasts get round it; so does shooting from above)
const TROOP = {
  gun:    { name: 'Scrap Gunner', hp: 3, turn: 0.3, walk: 70, keep: 380, reach: 720, aimT: 0.55, shots: 2, gap: 0.16, speed: 900, life: 1, spread: 0.04, cd: 1.5, gun: 'pistol' },
  shield: { name: 'Riot Trooper', hp: 3, turn: 0.9, shield: 7, walk: 50, keep: 240, reach: 620, aimT: 0.6, shots: 1, speed: 850, life: 1, spread: 0, cd: 2, gun: 'pistol' },
  rifle:  { name: 'Scrap Marksman', hp: 2, turn: 0.4, walk: 50, keep: 640, reach: 1100, aimT: 1.1, shots: 1, speed: 1500, life: 0.9, spread: 0, cd: 2.2, gun: 'rifle', sight: true },
  brute:  { name: 'Scrap Brute', hp: 5, turn: 0.5, walk: 80, rush: 170, keep: 150, reach: 380, aimT: 0.45, shots: 1, pellets: 4, speed: 800, life: 0.42, spread: 0.32, cd: 1.6, gun: 'shotgun' },
};
const TROOP_ARMS = ['gun', 'shield', 'rifle', 'brute'];
/* ---------------- weapons, upgrades, pants ----------------
   Melee weapons (melee: true) swing an arc in front of you: reach px, arc radians wide. Guns fire bullets
   (pellets per shot, spread), or a beam that goes straight through every enemy in a line. There is no ammo to find:
   a gun's mag (rounds) refills by itself, taking reload seconds, when it runs dry, or once you have held fire for a
   moment (and pulling the trigger with rounds left calls that top-up off). The minigun's belt never runs out. */
const WEAPONS = {
  knife:   { name: 'Scrap Knife', key: 1, melee: true, rate: 0.22, reach: 54, arc: 1.9, dmg: 1, cost: 0,
             tip: 'Your trusty blade. Quick little stabs, up close.' },
  machete: { name: 'Machete', key: 2, melee: true, rate: 0.34, reach: 70, arc: 2.3, dmg: 2, cost: 140,
             tip: 'A wide chopping swing. Two hits does most scrap.' },
  sword:   { name: 'Neon Sword', key: 3, melee: true, rate: 0.4, reach: 88, arc: 2.6, dmg: 3, cost: 380, deflect: true,
             tip: 'Long reach, big damage, and a swing that knocks laser shots right out of the air.' },
  pistol:  { name: 'Rusty Pistol', key: 4, mag: 12, reload: 1.0, rate: 0.19, speed: 1500, dmg: 1, spread: 0.02, life: 0.85, cost: 0,
             tip: 'Accurate but weak: good for popping drones on the run.' },
  deagle:  { name: 'Desert Eagle', key: 5, mag: 7, reload: 1.4, rate: 0.55, speed: 2200, dmg: 4, spread: 0, life: 0.9, cost: 220, recoil: 640,
             tip: 'A hand cannon. Slow, but hits like a truck. Fire it in mid-air and the kick shoves you the other way: aim down for a boost.' },
  revolver: { name: 'Six-Shooter', key: '=', rate: 0.085, speed: 1800, dmg: 2, spread: 0.03, life: 0.85, cost: 260, mag: 6, reload: 1.6,
             tip: 'Six shots as fast as you can pull the trigger, each one twice a pistol round. Then a long reload.' },
  uzi:     { name: 'Uzi', key: 6, mag: 32, reload: 1.3, rate: 0.06, speed: 1550, dmg: 0.5, spread: 0.13, life: 0.7, cost: 420,
             tip: 'Hold to spray. Wild spread, huge fire rate: mows down crowds without slowing you down.' },
  shotgun: { name: 'Scattergun', key: 7, mag: 6, reload: 1.8, rate: 0.7, speed: 1500, dmg: 1, pellets: 6, spread: 0.24, life: 0.34, cost: 320, recoil: 460,
             tip: 'Six pellets at once. Devastating up close, and the kick is a decent mid-air boost.' },
  laser:   { name: 'Laser Rifle', key: 8, mag: 8, reload: 1.5, rate: 0.55, beam: true, dmg: 2, range: 1400, cost: 520,
             tip: 'An instant beam that cuts through every enemy in a line, and hits targets miles away.' },
  rifle:   { name: 'Assault Rifle', key: 9, mag: 30, reload: 1.5, rate: 0.1, speed: 1900, dmg: 1, spread: 0.035, life: 0.8, cost: 480,
             tip: 'Fast, accurate, fully automatic. The all-rounder.' },
  repeater: { name: 'Lever Repeater', key: '[', mag: 8, reload: 2.0, rate: 0.85, speed: 2700, dmg: 5, spread: 0, life: 1.15, cost: 640, recoil: 560,
             tip: 'Work the lever, one heavy round at a time. Huge damage, reaches right across the screen, and it kicks like a mule.' },
  // spin: seconds to spin up to full rate (it starts slow); it drags at your feet while it fires
  minigun: { name: 'Minigun', key: 0, rate: 0.045, speed: 1700, dmg: 0.7, spread: 0.1, life: 0.75, cost: 780, spin: 0.7,
             tip: 'Spins up, then never stops. A wall of lead, but it slows you down while it fires.' },
  // rocket: the blast radius. It never hurts you, so fire it at your feet for a rocket jump
  rpg:     { name: 'Rocket Launcher', key: '-', mag: 3, reload: 2.4, rate: 1.1, speed: 820, dmg: 7, spread: 0, rocket: 140, life: 2.2, cost: 900, recoil: 260,
             tip: 'One rocket, one big bang: everything round where it lands. Aim at your feet for a rocket jump (it will not hurt you).' },
};
// Kung Fu: what Cinder teaches Rusty in Witchwood (js/saga2.js gives it to you after that night): quick jabs, and in
// the air DOWN + attack is the same diving kick Cinder does. story: not for sale.
WEAPONS.kungfu = { name: 'Kung Fu', key: ']', melee: true, rate: 0.17, reach: 60, arc: 1.6, dmg: 1.4, cost: 0, story: true,
  tip: 'Cinder’s lessons: quick jabs that knock scrap back, and in the air DOWN + attack for a diving kick.' };
// Cinder's fire fists (player two in co-op): a quick one-two that never needs a reload. Not in GUNS: nobody sells them.
WEAPONS.fists = { name: 'Fire Fists', key: null, melee: true, rate: 0.16, reach: 64, arc: 1.8, dmg: 1.2, fire: true };
const GUNS = ['knife', 'machete', 'sword', 'kungfu', 'pistol', 'deagle', 'revolver', 'uzi', 'shotgun', 'laser', 'rifle', 'repeater', 'minigun', 'rpg'];
const UPGRADES = {
  oil:    { name: 'Oil Injection', max: 3, cost: [120, 260, 450], tip: 'One more hit before you fall apart. 3 hits to start, up to 6.' },
  spring: { name: 'Hydraulic Springs', max: 2, cost: [150, 330], tip: 'Jump higher, and shake off hard landings faster.' },
  wd40:   { name: 'WD-40 Boost', max: 2, cost: [160, 360], tip: 'A higher top speed, and you get there quicker.' },
  pet:    { name: 'Bolt the Helper Drone', max: 2, cost: [400, 750], tip: 'A little drone that follows you about, lights up the dark and pulls in gears. Level 2: it zaps foes too.' },
  dash:   { name: 'Jet Dash', max: 1, cost: [300], tip: 'SHIFT (or LT) bursts you in any of 8 directions. One per jump; landing, ropes and ledges refill it.' },
  grapple: { name: 'Grapple Hook', max: 1, cost: [380], tip: 'L (or LB) near a hook point fires a line to it: swing, let go, fly.' },
  // after the story (afterStory: the shop keeps it under the counter until the end has played)
  djump:  { name: 'Rocket Boots', max: 1, cost: [1600], afterStory: true, tip: 'Jump again in mid-air, off a burst of jet flame. Penny only sells these to heroes.' },
};
// bp: how many blueprints you need before the scrapyard can make them
const PANTS = {
  // each pair does something too (perk)
  copper: { name: 'Copper Classics', bp: 0, cost: 0, perk: 'Soft Landings: hard landings never slow you down.', tip: 'The originals. Shiny, loud, a little dented.' },
  neon:   { name: 'Neon Pants', bp: 1, cost: 300, perk: 'Slick Slide: slides go twice as far.', tip: 'Leave a glowing trail behind you at high speed.' },
  camo:   { name: 'Camouflage Scrap', bp: 4, cost: 450, perk: 'Low Profile: drones, turrets and swoopers spot you a third later.', tip: 'Rugged, military, mostly held together by tape.' },
  gold:   { name: 'Golden Hydraulics', bp: 8, cost: 1200, perk: 'Gear Magnet: gears fly to you from almost twice as far.', tip: 'The end-game flex. Solid gold pistons.' },
};
// the wardrobe: hair, hats and colours, bought with gears in the Scrapyard Shop (colours are free)
const LOOKS = {
  hair: {
    flame:    { name: 'Flame Tuft', cost: 0, tip: 'The classic: one white flame swept back.' },
    mohawk:   { name: 'Mohawk', cost: 90, tip: 'A tall fin of spikes, front to back.' },
    spikes:   { name: 'Spikes', cost: 120, tip: 'Every which way, held up by static.' },
    quiff:    { name: 'Quiff', cost: 150, tip: 'A big greased roll out over the visor.' },
    ponytail: { name: 'Ponytail', cost: 150, tip: 'Tied back out of the way, with a pink bobble.' },
    afro:     { name: 'Afro', cost: 220, tip: 'Big, round, and absolutely full of static.' },
    bald:     { name: 'Polished Dome', cost: 0, tip: 'Nothing up top but shine.' },
    // relics: given free once you have found that many relics (js/levels.js RELIC_GIFTS)
    long:     { name: 'Long Locks', cost: 180, tip: 'Down past the shoulders, and it flows when you run.' },
    bun:      { name: 'Top Bun', cost: 140, tip: 'Wound up tight with a chopstick through it.' },
    flattop:  { name: 'Flat Top', cost: 160, tip: 'Square as a crate. Level enough to balance a cog on.' },
    braids:   { name: 'Cable Braids', cost: 0, relics: 6, tip: 'Two long braids of copper cable.' },
    starry:   { name: 'Starlight', cost: 0, relics: 14, tip: 'Hair full of tiny twinkling stars.' },
  },
  hat: {
    none:       { name: 'No Hat', cost: 0, tip: 'Let it breathe.' },
    cap:        { name: 'Ball Cap', cost: 80, tip: 'Peak forward, like it means it.' },
    bandana:    { name: 'Bandana', cost: 100, tip: 'Tails that flap in the wind.' },
    beanie:     { name: 'Beanie', cost: 120, tip: 'Knitted from scrap wire. Has a bobble.' },
    headphones: { name: 'Headphones', cost: 160, tip: 'For the loud pants playlist.' },
    tophat:     { name: 'Top Hat', cost: 300, tip: 'Very tall. Very fancy. Very dented.' },
    crown:      { name: 'Scrap Crown', cost: 600, tip: 'Bent from a hubcap. Fit for a junk king.' },
    party:      { name: 'Party Hat', cost: 60, tip: 'Every level is a celebration if you try.' },
    chef:       { name: 'Chef Hat', cost: 180, tip: 'Tall, puffy, and smells faintly of oil.' },
    cowboy:     { name: 'Cowboy Hat', cost: 200, tip: 'For the lone ranger of the scrapyard.' },
    propeller:  { name: 'Propeller Cap', cost: 220, tip: 'It spins when you run. It does not help you fly. Probably.' },
    pirate:     { name: 'Pirate Hat', cost: 250, tip: 'A tricorn with a skull on. Arr.' },
    viking:     { name: 'Viking Helm', cost: 280, tip: 'Horns, a dome, and a lot of attitude.' },
    miner:      { name: 'Miner’s Helmet', cost: 350, tip: 'With a working lamp: it lights your way in the dark.' },
    wizard:     { name: 'Wizard Hat', cost: 400, tip: 'Pointy, starry, and slightly bent at the tip.' },
    trophy:     { name: 'Trophy Hat', cost: 0, chal: 'knife', tip: 'Won in a knife-only run. Polished daily.' },
    gearcrown:  { name: 'Gear Crown', cost: 0, chal: 'gears', tip: 'Every gear in the Flooded Steps, worn as a crown.' },
    explorer:   { name: 'Explorer Hat', cost: 0, relics: 2, tip: 'For a robot who goes looking behind walls.' },
    halo:       { name: 'Halo', cost: 0, relics: 8, tip: 'A glowing ring. You have earned it.' },
    antlers:    { name: 'Antlers', cost: 0, relics: 12, tip: 'Bent from old coat hangers. Majestic.' },
  },
  cape: {
    none:    { name: 'No Cape', cost: 0, tip: 'Nothing to trip over.' },
    hero:    { name: 'Hero Cape', cost: 150, tip: 'Bright red. Flaps very heroically at speed.' },
    shadow:  { name: 'Night Cape', cost: 200, tip: 'Black outside, purple inside. Very mysterious.' },
    royal:   { name: 'Royal Robe', cost: 350, tip: 'Purple with a gold hem, for a scrap-heap monarch.' },
    scarf:   { name: 'Long Scarf', cost: 120, tip: 'A knitted stripy scarf that streams out behind you.' },
    rainbow: { name: 'Rainbow Cape', cost: 500, tip: 'Every colour at once.' },
    bee:     { name: 'Bumble Scarf', cost: 140, tip: 'Yellow and black. Buzzes slightly.' },
    tatters: { name: 'Wanderer’s Cloak', cost: 180, tip: 'Patched, faded and a bit torn. It has seen things.' },
    flame:   { name: 'Flame Cape', cost: 450, tip: 'Burns from gold to deep red, and shakes off embers.' },
    starry:  { name: 'Night Sky Cape', cost: 400, tip: 'A whole starry sky. The stars twinkle as it flaps.' },
    knight:  { name: 'Knight’s Tabard', cost: 300, tip: 'Royal blue with a gold cog on the back.' },
    champion: { name: 'Champion’s Cape', cost: 0, chal: 'onehit', tip: 'Won on one hit. Checked gold and midnight blue.' },
    relic:   { name: 'Curator’s Cape', cost: 0, relics: 4, tip: 'Museum green, with a brass hem.' },
    aurora:  { name: 'Aurora Cape', cost: 0, relics: 10, tip: 'The northern lights, shimmering as you run.' },
    golden:  { name: 'Golden Cape', cost: 0, relics: 16, tip: 'Every relic found. Solid gold thread.' },
  },
  // the face: what your eyes look like (and what you wear over them)
  face: {
    twin:      { name: 'Twin Lights', cost: 0, tip: 'The classic: two neon eyes.' },
    visor:     { name: 'Visor', cost: 120, tip: 'One long strip of light. Very sleek.' },
    cyclops:   { name: 'Cyclops', cost: 140, tip: 'One big round eye that sees everything.' },
    angry:     { name: 'Grumpy', cost: 60, tip: 'Heavy brows. Not a morning robot.' },
    shades:    { name: 'Shades', cost: 160, tip: 'Too cool for the scrapyard.' },
    hearts:    { name: 'Heart Eyes', cost: 200, tip: 'In love with every gear you see.' },
    monocle:   { name: 'Monocle', cost: 220, tip: 'A gold rim and a little chain. Distinguished.' },
    mask:      { name: 'Bandit Mask', cost: 180, tip: 'For sneaking past the guards.' },
    moustache: { name: 'Handlebar Moustache', cost: 150, tip: 'Twirled at both ends. Somehow attached.' },
    laser:     { name: 'Laser Eyes', cost: 0, chal: 'pacifist', tip: 'Never fired them at anyone. That is the point.' },
    stars:     { name: 'Star Eyes', cost: 0, relics: 20, tip: 'Two little stars, twinkling away.' },
  },
  // the trail: what you leave behind you when you go fast
  trail: {
    none:    { name: 'No Trail', cost: 0, tip: 'Just the dust.' },
    sparks:  { name: 'Sparks', cost: 120, tip: 'A spray of hot sparks off your heels.' },
    bubbles: { name: 'Bubbles', cost: 150, tip: 'Soap bubbles that drift up and pop.' },
    leaves:  { name: 'Falling Leaves', cost: 150, tip: 'A little autumn wherever you go.' },
    notes:   { name: 'Music Notes', cost: 200, tip: 'For the loud pants playlist, out loud.' },
    hearts:  { name: 'Hearts', cost: 220, tip: 'Love, left behind at speed.' },
    pixels:  { name: 'Pixels', cost: 260, tip: 'Glitchy neon squares, like an old arcade.' },
    embers:  { name: 'Embers', cost: 300, tip: 'Glowing embers. They light up the dark.' },
    stars:   { name: 'Stardust', cost: 320, tip: 'Spinning golden stars.' },
    rainbow: { name: 'Rainbow Ribbon', cost: 600, tip: 'A long rainbow streaming out behind you.' },
    bolt:    { name: 'Lightning', cost: 0, chal: 'par', tip: 'Crackling bolts. Won by beating the clock.' },
    confetti: { name: 'Confetti', cost: 0, chal: 'nohit', tip: 'A party wherever you go. Won without a scratch.' },
    comet:   { name: 'Comet Tail', cost: 0, relics: 18, tip: 'An icy glowing tail, like a comet.' },
    wisps:   { name: 'Will-o’-Wisps', cost: 0, relics: 22, tip: 'Little ghost lights that follow you and light the dark.' },
  },
  hairCol: { white: '#eeeaf3', copper: '#e07a35', ink: '#3a2e48', pink: '#ff5fa2', mint: '#2ee6a6', gold: '#ffc93a', blue: '#49a6ff', violet: '#a06bff' },
  eyes: { cyan: '#3fe8ff', pink: '#ff5fa2', lime: '#a6ff3a', amber: '#ffb03a', red: '#ff4a4a', violet: '#c69cff', white: '#ffffff' },
};

/* =====================================================================
   LEVEL BUILDER: a turtle that walks left to right laying down ground
   ===================================================================== */
const STEP = 14;            // spacing of points on curves
class Builder {
  constructor() {
    this.chains = []; this.bands = []; this.items = []; this.foes = []; this.haz = []; this.zones = []; this.signs = []; this.deco = []; this.ropes = []; this.hooks = [];
    this.cur = null; this.x = 0; this.y = 0; this.start = null; this.doorAt = null;
    this.ground(0, 0);
  }
  // start a fresh ground chain at an absolute point (the old one ends: a cliff edge)
  ground(x, y) { this.end(); this.x = x; this.y = y; this.cur = { kind: 'ground', pts: [[x, y]], conv: [], ice: [], fill: [[x, y]] }; return this; }
  end() { if (this.cur && this.cur.pts.length > 1) this.chains.push(this.cur); this.cur = null; return this; }
  _p(x, y, conv, fill) {
    const c = this.cur, l = c.pts[c.pts.length - 1];
    if (Math.hypot(x - l[0], y - l[1]) < 0.5) return;
    c.pts.push([x, y]); c.conv.push(conv || 0); c.ice.push(this.icy ? 1 : 0); if (fill !== false) c.fill.push([x, y]);
    this.x = x; this.y = y;
  }
  // put n gears along a run of points, floating `h` above the surface
  _gears(pts, n, h) {
    if (!n || pts.length < 2) return;
    const d = [0]; for (let i = 1; i < pts.length; i++) d.push(d[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
    const tot = d[d.length - 1];
    for (let k = 0; k < n; k++) {
      const s = tot * (k + 0.5) / n; let i = 1; while (i < d.length - 1 && d[i] < s) i++;
      const a = pts[i - 1], b = pts[i], u = (s - d[i - 1]) / ((d[i] - d[i - 1]) || 1), len = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
      const tx = (b[0] - a[0]) / len, ty = (b[1] - a[1]) / len;
      this.items.push({ k: 'gear', x: a[0] + (b[0] - a[0]) * u + ty * (h || 44), y: a[1] + (b[1] - a[1]) * u - tx * (h || 44) });
    }
  }
  _run(fn, n, o) {   // add points from fn(t) for t in (0,1]; fn returns [x,y]
    const pts = [[this.x, this.y]];
    for (let i = 1; i <= n; i++) { const p = fn(i / n); this._p(p[0], p[1], o && o.conv); pts.push(p); }
    if (o && o.g) this._gears(pts, o.g, o.gh);
    return this;
  }
  flat(len, o) { const x0 = this.x, y0 = this.y; if (len >= 160 && !this.inTunnel) (this.spots || (this.spots = [])).push({ x: x0 + len / 2, y: y0, len, rn: this.seqN = (this.seqN || 0) + 1 }); if (len >= 60 && !this.inTunnel) (this.route || (this.route = [])).push({ x: x0 + len - 20, y: y0 }); return this._run(t => [x0 + len * t, y0], Math.max(1, Math.round(len / 64)), o); }
  conveyor(len, speed, o) { return this.flat(len, Object.assign({ conv: speed }, o)); }
  // ice: slippery ground. You keep sliding when you let go, and it takes a long while to turn around.
  ice(len, o) { this.icy = true; this.flat(len, o); this.icy = false; return this; }
  iceSlope(dx, dy, o) { this.icy = true; this.slope(dx, dy, o); this.icy = false; return this; }
  // an eased slope: flat at both ends, steepest in the middle (dy > 0 goes down)
  slope(dx, dy, o) { const x0 = this.x, y0 = this.y; return this._run(t => [x0 + dx * t, y0 + dy * (1 - Math.cos(Math.PI * t)) / 2], Math.max(2, Math.ceil(dx / STEP)), o); }
  // a straight ramp: the sharp lip at the top throws you into the air when you are fast
  ramp(dx, dy, o) { const x0 = this.x, y0 = this.y; return this._run(t => [x0 + dx * t, y0 + dy * t], Math.max(1, Math.round(Math.hypot(dx, dy) / 64)), o); }
  hill(len, h, o) { const x0 = this.x, y0 = this.y; if (len >= 400 && !this.inTunnel) (this.spots || (this.spots = [])).push({ x: x0 + 30, y: y0, len: 160, rn: this.seqN = (this.seqN || 0) + 1 }); return this._run(t => [x0 + len * t, y0 - h * (1 - Math.cos(2 * Math.PI * t)) / 2], Math.max(2, Math.ceil(len / STEP)), o); }
  valley(len, d, o) { return this.hill(len, -d, o); }
  // a circular arc around (cx, cy) from angle a0 to a1 (screen angles: y down, so increasing angle turns clockwise)
  arc(cx, cy, r, a0, a1, o) { return this._run(t => { const a = a0 + (a1 - a0) * t; return [cx + r * Math.cos(a), cy + r * Math.sin(a)]; }, Math.max(2, Math.ceil(Math.abs(a1 - a0) * r / STEP)), o); }
  // floor curving up into a wall (running right)
  quarter(r, o) { return this.arc(this.x, this.y - r, r, Math.PI / 2, 0, o); }
  up(h, o) { const x0 = this.x, y0 = this.y; return this._run(t => [x0, y0 - h * t], Math.max(1, Math.round(h / 64)), o); }
  // the rounded top of a wall, turning from straight up to running right
  lip(r, o) { return this.arc(this.x + r, this.y, r, Math.PI, Math.PI * 1.5, o); }
  // a wall you can sprint up: quarter pipe, straight wall, rounded lip onto the plateau
  wall(h, r, o) { r = r || 120; this.quarter(r, o); if (h > r + 40) this.up(h - r - 40); return this.lip(40); }
  // a loop-de-loop of radius r. It spirals out by w so you come out just past where you went in.
  loop(r, o) {
    o = o || {}; const w = o.w || 70, x0 = this.x, y0 = this.y, cx = x0, cy = y0 - r, n = Math.ceil(2 * Math.PI * r / STEP);
    const pts = [[x0, y0]];
    for (let i = 1; i <= n; i++) { const t = i / n, a = Math.PI / 2 - 2 * Math.PI * t; const p = [cx + w * t + r * Math.cos(a), cy + r * Math.sin(a)]; this._p(p[0], p[1], 0, false); pts.push(p); }
    this.cur.fill.push([this.x, this.y]);
    this.bands.push({ k: 'loop', pts, cx: cx + w / 2, cy, r });
    if (o.g) for (let k = 0; k < o.g; k++) { const a = Math.PI / 2 - 2 * Math.PI * (k + 0.5) / o.g, t = (k + 0.5) / o.g; this.items.push({ k: 'gear', x: cx + w * t + (r - 46) * Math.cos(a), y: cy + (r - 46) * Math.sin(a) }); }
    return this;
  }
  gap(len, dy) { return this.ground(this.x + len, this.y + (dy || 0)); }
  cliff(dy) { if (this.secretNext && dy <= -200) return this.tunnel(dy); return this.gap(0, dy); }
  /* secrets: the next cliff up (200 or more) gets a hidden tunnel in its foot. The cliff face stops short of the ground,
     so you can walk right through it; the floor runs on into the hill. Inside: the secret door ('door') or a stash of
     gears ('gears'). Clues outside: cracks round the opening, a draught of dust, one gear poking out. */
  secretAt(kind, o) { this.secretNext = Object.assign({ kind }, o); return this; }
  tunnel(dy) {
    const S = this.secretNext, x = this.x, y = this.y, w = S.w || 380, H = 150; this.secretNext = null;
    this.inTunnel = true; this.flat(w); this.inTunnel = false;
    this.ground(x, y + dy); this.cur.face = y - H;
    this.chains.push({ kind: 'block', closed: true, style: 'hidden', pts: [[x, y - H - 40], [x + w + 30, y - H - 40], [x + w + 30, y + 4], [x + w, y + 4], [x + w, y - H], [x, y - H]] });
    this.zones.push({ k: 'hidden', x0: x, x1: x + w, y0: y - H, y1: y, kind: S.kind });
    this.items.push({ k: 'gear', x: x + 16, y: y - 36 });     // the one poking out
    if (S.kind === 'door') this.items.push({ k: 'door', id: 'secret', secret: true, hidden: true, x: x + w - 90, y });
    const n = S.kind === 'door' ? 3 : S.g || 8;
    for (let i = 0; i < n; i++) this.items.push({ k: 'gear', hidden: true, x: x + 70 + i * (S.kind === 'door' ? 50 : (w - 120) / (n - 1)), y: y - 40 - (i % 2) * 30 });
    return this;
  }
  // a pool of molten slag (or a bottomless pit when kind is 'pit') you have to jump
  molten(len, dy, o) { o = o || {}; const x0 = this.x, y0 = this.y; this.haz.push({ k: 'molten', x0, x1: x0 + len, y: y0 + (o.depth || 90) }); return this.gap(len, dy); }
  // a solid box (dx, dy from the cursor to its top-left). Wound clockwise so every normal points out.
  block(dx, dy, w, h, style) {
    const x = this.x + dx, y = this.y + dy;
    this.chains.push({ kind: 'block', closed: true, style: style || 'plate', pts: [[x, y], [x + w, y], [x + w, y + h], [x, y + h]] });
    return this;
  }
  // a low pipe: you only fit underneath by sliding
  pipe(len, o) {
    o = o || {}; const h = o.h || 46;
    this.block(0, -h - 900, len, 900, 'pipe');
    return this.flat(len, o);
  }
  // a girder you can jump up through and stand on. phase: { period, on, off } makes it blink in and out.
  // o.sw: a switch girder, only there while lever o.sw is on (o.inv: only while it is off)
  platform(dx, dy, w, o) {
    o = o || {}; const x = this.x + dx, y = this.y + dy;
    this.chains.push({ kind: 'oneway', pts: [[x, y], [x + w, y]], phase: o.phase || null, style: o.phase ? 'phase' : o.sw ? 'switch' : 'girder', sw: o.sw || null, inv: !!o.inv, col: o.sw ? this.swCol(o.sw) : 0 });
    if (o.g) this._gears([[x, y], [x + w, y]], o.g);
    return this;
  }
  // a moving platform: a girder at (dx, dy) w wide that slides out by (mx, my) and back, every o.period seconds.
  // o.sw: it only runs while that lever is on (it stops wherever it is)
  mover(dx, dy, w, mx, my, o) {
    o = o || {}; const x = this.x + dx, y = this.y + dy;
    this.chains.push({ kind: 'oneway', style: 'mover', pts: [[x, y], [x + w, y]], mover: { x0: x, y0: y, w, dx: mx, dy: my, period: o.period || 4, off: o.off || 0, sw: o.sw || null, inv: !!o.inv }, col: o.sw ? this.swCol(o.sw) : 0 });
    return this;
  }
  // a crumbling girder: stand on it a moment and it falls away (it comes back a few seconds later)
  crumble(dx, dy, w) { const x = this.x + dx, y = this.y + dy; this.chains.push({ kind: 'oneway', style: 'crumble', crumble: true, pts: [[x, y], [x + w, y]] }); return this; }
  // a beacon (a lantern): light every beacon on switch `id` (touch it, or shoot it) and that switch comes on
  beacon(dx, dy, id) { this.items.push({ k: 'beacon', id, x: this.x + dx, y: this.y + dy, col: this.swCol(id) }); return this; }
  // a key (by name) and the locked door it opens
  key(dx, dy, name) { this.items.push({ k: 'key', name, x: this.x + dx, y: this.y + dy, col: this.swCol('key:' + name) }); return this; }
  lockDoor(dx, name, o) { this.shutter(dx, 'key:' + name, o); this.lastGate.lock = name; return this; }
  // a combination lock: levers marked with symbols, and a door that shows the order to pull them in
  combo(dx, dy, group, sym, order) { this.items.push({ k: 'lever', id: group, x: this.x + dx, y: this.y + dy, seq: { sym, order }, col: this.swCol(group), time: 0, shot: false, once: true }); return this; }
  comboDoor(dx, group, order, o) { this.shutter(dx, group, o); this.lastGate.order = order; return this; }
  // every switch id gets its own colour, so you can tell which lever works what
  swCol(id) { const ids = this.swIds || (this.swIds = []); if (!ids.includes(id)) ids.push(id); return ids.indexOf(id); }
  // a lever (dx, dy from the cursor): walk up and press W to flip switch `id`. o.time: it springs back after that many seconds.
  // o.shot: a target instead, flipped by shooting it. o.once: stays on once flipped.
  lever(dx, id, o) {
    o = o || {}; const it = { k: 'lever', id, x: this.x + dx, y: this.y + (o.dy || 0), time: o.time || 0, shot: !!o.shot, once: !!(o.once || o.shot), col: this.swCol(id) };
    this.items.push(it); return this;
  }
  // a shutter worked by levers: shut until switch `id` is on (an array: until all of them are on). o.inv: open until it is on.
  shutter(dx, id, o) {
    // 300 tall: higher than any jump, even a chained flip with Hydraulic Springs (~260)
    o = o || {}; const x = this.x + (dx || 0), y = this.y, h = o.h || 300, ids = [].concat(id);
    this.chains.push(this.lastGate = { kind: 'block', closed: true, style: 'gate', gate: true, sw: ids, inv: !!o.inv, col: this.swCol(ids[0]), cols: ids.map(i => this.swCol(i)), pts: [[x, y - h], [x + 44, y - h], [x + 44, y + 4], [x, y + 4]] });
    this.skyWall(x - 6, y - h, 56);
    return this;
  }
  // a wall from the top of a gate up into the sky: the only way on is through the gate, however clever the parkour
  skyWall(x, y, w) {
    this.chains.push({ kind: 'block', closed: true, style: 'plate', sky: true, pts: [[x, y - 2400], [x + w, y - 2400], [x + w, y + 2], [x, y + 2]] });
  }
  // a shutter that stays shut until every Wrecking Ball Mech in the arena before it is scrap
  gate(dx, h) { const x = this.x + (dx || 0), y = this.y; this.chains.push({ kind: 'block', closed: true, style: 'gate', gate: true, pts: [[x, y - (h || 420)], [x + 50, y - (h || 420)], [x + 50, y + 4], [x, y + 4]] }); this.skyWall(x - 6, y - (h || 420), 62); return this; }
  // things, all placed relative to the cursor
  gear(dx, dy) { this.items.push({ k: 'gear', x: this.x + dx, y: this.y + dy }); return this; }
  gears(n, dx, dy, dx2, dy2) { for (let i = 0; i < n; i++) { const t = n === 1 ? 0.5 : i / (n - 1); this.gear(dx + (dx2 - dx) * t, dy + (dy2 - dy) * t); } return this; }
  gearArc(n, dx, dy, w, h) { for (let i = 0; i < n; i++) { const t = n === 1 ? 0.5 : i / (n - 1); this.gear(dx + w * t, dy - h * Math.sin(Math.PI * t)); } return this; }
  gun(w, dx, dy) { this.items.push({ k: 'gun', w, x: this.x + dx, y: this.y + dy }); return this; }
  bp(dx, dy) { this.items.push({ k: 'bp', x: this.x + dx, y: this.y + dy }); return this; }
  // a relic: one per level, at the end of its secret room
  relic(dx, dy) { this.items.push({ k: 'relic', x: this.x + dx, y: this.y + dy }); return this; }
  oil(dx, dy) { this.items.push({ k: 'oil', x: this.x + dx, y: this.y + (dy === undefined ? -40 : dy) }); return this; }
  // ammo is endless now: what used to be an ammo crate is a little stash of gears
  ammo(dx, dy) { return this.gears(3, dx - 26, dy === undefined ? -40 : dy, dx + 26, dy === undefined ? -40 : dy); }
  cp(dx) { this.items.push({ k: 'cp', x: this.x + (dx || 0), y: this.y, rn: this.seqN = (this.seqN || 0) + 1 }); return this; }
  spawn(dx) { this.start = { x: this.x + (dx || 0), y: this.y }; return this; }
  // the level's exit door; with o.id it is a hub door that leads somewhere else (o.label is painted over it)
  door(dx, o) {
    const it = Object.assign({ k: 'door', x: this.x + (dx || 0), y: this.y }, o);
    if (!it.id) this.doorAt = { x: it.x, y: it.y };
    this.items.push(it); return this;
  }
  // a bounce pad: lands you about power^2 / 4600 px higher (1400 is ~425 px)
  spring(dx, power) { this.items.push({ k: 'spring', x: this.x + (dx || 0), y: this.y, power: power || 1400 }); return this; }
  sign(dx, dy, text) { this.signs.push({ x: this.x + dx, y: this.y + dy, text }); return this; }
  beetle(dx, range) { this.foes.push({ k: 'beetle', x: this.x + dx, y: this.y - 300, range: range || 180 }); return this; }
  drone(dx, dy) { this.foes.push({ k: 'drone', x: this.x + dx, y: this.y + dy }); return this; }
  // a spring-legged frog bot that hops at you
  hopper(dx) { this.foes.push({ k: 'hopper', x: this.x + dx, y: this.y - 300 }); return this; }
  // a gun turret bolted to the ground: it takes aim, then fires a laser bolt
  turret(dx) { this.foes.push({ k: 'turret', x: this.x + dx, y: this.y - 300 }); return this; }
  // a spiked wheel rolling back and forth: no stomping this one, and sliding into it hurts
  roller(dx, range) { this.foes.push({ k: 'roller', x: this.x + dx, y: this.y - 300, range: range || 220 }); return this; }
  // a bat-winged bot hanging in the air (dx, dy from the cursor) that dives at you as you pass
  swooper(dx, dy) { this.foes.push({ k: 'swooper', x: this.x + dx, y: this.y + (dy || -260) }); return this; }
  mech(dx, face) { this.foes.push({ k: 'mech', x: this.x + dx, y: this.y - 300, face: face || -1 }); return this; }
  trooper(dx, arm, range) { this.foes.push({ k: 'trooper', arm: TROOP[arm] ? arm : 'gun', x: this.x + dx, y: this.y - 300, range: range || 200 }); return this; }
  // a crushing piston that slams down onto the ground at the cursor + dx
  piston(dx, o) { o = o || {}; this.haz.push({ k: 'piston', x: this.x + dx, w: o.w || 96, yg: this.y, top: this.y - (o.h || 230), period: o.period || 2.4, off: o.off || 0 }); return this; }
  laser(dx, h, o) { o = o || {}; this.haz.push({ k: 'laser', x: this.x + dx, y1: this.y, y0: this.y - (h || 300), period: o.period || 2.6, on: o.on || 1.2, off: o.off || 0 }); return this; }
  // a gravity lift: a column of air that pushes you up
  // a rope (o.chain: a chain) hanging len px from (dx, dy): jump into it to grab it, push to swing, jump to let go
  rope(dx, dy, len, o) { o = o || {}; this.ropes.push({ x: this.x + dx, y: this.y + dy, len, chain: !!o.chain, a0: o.a0 || 0 }); return this; }
  // a hook point for the Grapple Hook
  hook(dx, dy) { this.hooks.push({ x: this.x + dx, y: this.y + dy }); return this; }
  // a pool: the ground dips by depth and fills with water, o.lvl below the rim. A puddle is a shallow one.
  pool(len, depth, o) {
    o = o || {}; const x0 = this.x, y = this.y;
    this.cliff(depth); this.flat(len, o); this.cliff(-depth);
    this.zones.push({ k: 'water', x0, x1: x0 + len, y0: y + (o.lvl === undefined ? 12 : o.lvl), y1: y + depth + 20 });
    return this;
  }
  puddle(len, o) { return this.pool(len, 30, Object.assign({ lvl: 6 }, o)); }
  // water in a box (absolute x0..x1, bottom y1) that sits at y0, and rises to yOn while lever o.sw is on
  water(x0, x1, y0, y1, o) { o = o || {}; this.zones.push({ k: 'water', x0, x1, y0, y1, sw: o.sw || null, yOn: o.yOn === undefined ? y0 : o.yOn, col: o.sw ? this.swCol(o.sw) : 0 }); return this; }
  // a wind gust: a box (dx, w wide, h tall above the cursor) that shoves you sideways (force: px/s², + is right), mostly in the air.
  // o: { period, on, off } makes it gust and drop; without it, it always blows
  wind(dx, w, h, force, o) { o = o || {}; this.zones.push({ k: 'wind', x0: this.x + dx, x1: this.x + dx + w, y0: this.y - h, y1: this.y + 20, force, period: o.period || 0, on: o.on || 0, off: o.off || 0 }); return this; }
  // o.sw: it only runs while that lever is on
  lift(dx, w, h, o) { o = o || {}; this.zones.push({ k: 'lift', x0: this.x + dx, x1: this.x + dx + w, y0: this.y - h, y1: this.y + 10, sw: o.sw || null, inv: !!o.inv, col: o.sw ? this.swCol(o.sw) : 0 }); return this; }
  // background props (purely visual)
  prop(k, dx, dy, s) { this.deco.push({ k, x: this.x + dx, y: this.y + (dy || 0), s: s || 1 }); return this; }
  /* absorb another builder's work (a storey of a square map, say) into this one: moved by (ox, oy), and if mirror is
     set, flipped left for right inside a width w (so what was built going right is travelled going left). */
  absorb(s, o) {
    s.end(); const M = !!o.mirror, X = x => M ? o.ox + o.w - x : o.ox + x, Y = y => o.oy + y, P = p => [X(p[0]), Y(p[1])];
    const XK = ['x', 'hx', 'lx', 'ax', 'ex'], YK = ['y', 'y0', 'y1', 'yOn', 'yg', 'top', 'base', 'hy', 'ay', 'ly', 'ey', 'yt', 'ty', 'ytop'];   // (not 'face': on a foe that is which way it looks; a chain's face is moved on its own below)
    const move = (q, extra) => { const n = Object.assign({}, q, extra); for (const k of XK) if (typeof q[k] === 'number') n[k] = X(q[k]); for (const k of YK) if (typeof q[k] === 'number') n[k] = Y(q[k]);
      if (typeof q.x0 === 'number' && typeof q.x1 === 'number') { const a = X(q.x0), b = X(q.x1); n.x0 = Math.min(a, b); n.x1 = Math.max(a, b); } return n; };
    const seq0 = this.seqN || 0;
    for (const c of s.chains) {
      const n = Object.assign({}, c, { pts: c.pts.map(P) });
      if (c.fill) n.fill = c.fill.map(P);
      if (typeof c.base === 'number') n.base = Y(c.base); if (typeof c.face === 'number') n.face = Y(c.face);
      if (c.mover) n.mover = Object.assign({}, c.mover, { x0: M ? X(c.mover.x0 + c.mover.w) : X(c.mover.x0), y0: Y(c.mover.y0), dx: M ? -c.mover.dx : c.mover.dx });
      if (M) {
        n.pts.reverse(); if (n.fill) n.fill.reverse();
        if (c.conv) n.conv = c.conv.slice().reverse().map(v => -v); if (c.ice) n.ice = c.ice.slice().reverse();
        if (n.face !== undefined) { n.faceEnd = n.face; delete n.face; }
        if (c.gate) n.mirror = true;
      }
      this.chains.push(n);
    }
    for (const it of s.items) this.items.push(move(it, typeof it.rn === 'number' ? { rn: it.rn + seq0 } : {}));
    for (const f of s.foes) this.foes.push(move(f, M && f.face ? { face: -f.face } : {}));
    for (const h of s.haz) this.haz.push(move(h));
    // (a mirrored storey runs right to left: rides and boulders go the other way, and cannons aim the other way)
    for (const z of s.zones) this.zones.push(move(z, M ? (z.k === 'wind' ? { force: -z.force } : z.k === 'ride' || z.k === 'boulder' ? { dir: -(z.dir || 1) } : z.k === 'cannon' ? { a0: Math.PI - z.a0, a1: Math.PI - z.a1 } : {}) : {}));
    for (const g of s.signs) this.signs.push(move(g)); for (const d of s.deco) this.deco.push(move(d));
    for (const r of s.ropes) this.ropes.push(Object.assign(move(r), { a0: M ? -(r.a0 || 0) : r.a0 }));
    for (const h of s.hooks) this.hooks.push(move(h));
    for (const b of s.bands) this.bands.push(Object.assign({}, b, { pts: b.pts.map(P), cx: X(b.cx), cy: Y(b.cy) }));
    for (const w of s.route || []) (this.route || (this.route = [])).push({ x: X(w.x), y: Y(w.y) });
    for (const sp of s.spots || []) (this.spots || (this.spots = [])).push({ x: X(sp.x), y: Y(sp.y), len: sp.len, rn: (sp.rn || 0) + seq0 });
    this.seqN = seq0 + (s.seqN || 0);
    if (s.start) this.start = { x: X(s.start.x), y: Y(s.start.y) };
    if (s.doorAt) this.doorAt = { x: X(s.doorAt.x), y: Y(s.doorAt.y) };
    return this;
  }
  finish() {
    this.end();
    // Checkpoints: one too close to the start or to the one before it is dropped (pieces often bring their own), and
    // wherever you have come a long way (about 1700 px along, or 900 px up or down) since the last one, a new one goes on
    // the next decent flat stretch (not underwater, not right at the exit).
    // (all of it in the order things were laid, which is the order you travel them, and distances along the way: in a
    // square map that is right, up, left, up..., not left to right)
    const st = this.start || { x: 0, y: 0 }, door = this.doorAt, dist = (a, b) => Math.abs(a.x - b.x) + Math.abs(a.y - b.y) * 0.8;
    let lastCp = { x: st.x + 300, y: st.y };
    for (const c of this.items) if (c.k === 'cp') { if (dist(c, lastCp) < 700) c.dup = true; else lastCp = c; }
    this.items = this.items.filter(i => !i.dup);
    const wet = (x, y) => this.zones.some(z => z.k === 'water' && x > z.x0 - 40 && x < z.x1 + 40 && y > Math.min(z.y0, z.yOn === undefined ? z.y0 : z.yOn) - 40);
    const run = [...(this.spots || []).map(sp => ({ sp, rn: sp.rn || 0 })), ...this.items.filter(i => i.k === 'cp').map(cp => ({ cp, rn: cp.rn || 0 }))].sort((a, b) => a.rn - b.rn);
    let last = { x: st.x, y: st.y }, prev = last, along = 0;
    run.forEach((e, i) => {
      if (e.cp) { last = prev = e.cp; along = 0; return; }
      const sp = e.sp; along += dist(prev, sp); prev = sp;
      const next = run.slice(i + 1).find(q => q.cp);
      if ((door && dist(sp, door) < 500) || wet(sp.x, sp.y) || (next && dist(next.cp, sp) < 700)) return;
      if (along > 1500 || (Math.abs(sp.y - last.y) > 900 && along > 700)) { const c = { k: 'cp', x: sp.x, y: sp.y, auto: true, rn: sp.rn }; this.items.push(c); last = c; along = 0; }
    });
    let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
    for (const c of this.chains) for (const p of c.pts) { minX = Math.min(minX, p[0]); maxX = Math.max(maxX, p[0]); minY = Math.min(minY, p[1]); maxY = Math.max(maxY, p[1]); }
    const bottom = maxY + 700;
    // ground chains get cliff faces down to the bottom of the world at both ends, and a filled body
    for (const c of this.chains) if (c.kind === 'ground') {
      const a = c.pts[0], b = c.pts[c.pts.length - 1];
      // (a secret tunnel's face stops short of the floor: that is the way in)
      // (ground in a square map stands on a slab: its faces stop at its base, and it has a solid underside)
      const base = c.base !== undefined ? c.base : bottom;
      c.pts.unshift([a[0], c.face !== undefined ? c.face : base]); c.conv.unshift(0); c.ice.unshift(0); c.pts.push([b[0], c.faceEnd !== undefined ? c.faceEnd : base]); c.conv.push(0); c.ice.push(0);
      c.fill = c.fill.concat([[b[0], base], [a[0], base]]);
      if (c.base !== undefined && c.face === undefined && c.faceEnd === undefined) { c.closed = true; c.conv.push(0); c.ice.push(0); }
    }
    // things that stand on the ground (doors, checkpoints, levers, bounce pads) sit on it, even where it curves: each is
    // dropped (or raised) onto the surface under it, at the lower of the two heights under its edges, so it never floats
    const surf = (x, y) => { let best = null; for (const c of this.chains) { if (c.kind !== 'ground') continue; const p = c.pts;
      for (let i = 1; i < p.length; i++) { const a = p[i - 1], b = p[i]; if (a[0] === b[0] || x < Math.min(a[0], b[0]) || x > Math.max(a[0], b[0])) continue;
        const sy = a[1] + (b[1] - a[1]) * (x - a[0]) / (b[0] - a[0]); if (Math.abs(sy - y) < 140 && (best === null || Math.abs(sy - y) < Math.abs(best - y))) best = sy; } } return best; };
    for (const it of this.items) {
      if (!(it.k === 'door' || it.k === 'cp' || it.k === 'spring' || (it.k === 'lever' && !it.shot && !it.seq)) || it.hidden) continue;
      const w = it.k === 'door' ? 50 : 16, ys = [surf(it.x - w, it.y), surf(it.x, it.y), surf(it.x + w, it.y)].filter(v => v !== null);
      if (ys.length && Math.abs(Math.max(...ys) - it.y) > 1) { const ny = Math.max(...ys); if (it === this.doorAt || (this.doorAt && it.k === 'door' && !it.id && it.x === this.doorAt.x)) this.doorAt.y = ny; it.y = ny; }
    }
    // tall walls at both ends of the level
    this.chains.push({ kind: 'block', closed: true, style: 'edge', pts: [[minX - 200, minY - 2400], [minX, minY - 2400], [minX, bottom], [minX - 200, bottom]] });
    this.chains.push({ kind: 'block', closed: true, style: 'edge', pts: [[maxX, minY - 2400], [maxX + 200, minY - 2400], [maxX + 200, bottom], [maxX, bottom]] });
    for (const h of this.haz) if (h.k === 'molten') h.y1 = h.base !== undefined ? h.base : bottom;
    for (const c of this.chains) if (c.gate && !c.arena && !c.sw) { const gx = c.pts[0][0]; c.foes = []; this.foes.forEach((f, i) => { if (f.k === 'mech' && Math.abs(f.y - c.pts[2][1]) < 400 && (c.mirror ? f.x > gx && f.x < gx + 1600 : f.x < gx && f.x > gx - 1600)) c.foes.push(i); }); }
    // the way through, for the route bot: the end of each flat stretch in the order they were laid (none underwater)
    const inWater = w => this.zones.some(z => z.k === 'water' && w.x > z.x0 - 10 && w.x < z.x1 + 10 && w.y > Math.min(z.y0, z.y1, z.yOn === undefined ? Infinity : z.yOn) - 10 && w.y < Math.max(z.y0, z.y1) + 10);
    const route = (this.route || []).filter(w => !inWater(w));
    return { route, ropes: this.ropes, hooks: this.hooks, chains: this.chains, bands: this.bands, items: this.items, foes: this.foes, haz: this.haz, zones: this.zones, signs: this.signs, deco: this.deco,
      start: this.start || { x: 100, y: 0 }, door: this.doorAt, bounds: { x0: minX, x1: maxX, y0: minY - 600, y1: bottom }, bottom };
  }
}

/* ---------------- compiled geometry: segments and a grid to find them ---------------- */
const CELL = 160;
function compile(L) {
  const segs = [];
  L.chains.forEach((c, ci) => {
    const n = c.pts.length, closed = !!c.closed, m = closed ? n : n - 1, base = segs.length;
    c.seg0 = base; c.nseg = m;
    for (let j = 0; j < m; j++) {
      const a = c.pts[j], b = c.pts[(j + 1) % n], dx = b[0] - a[0], dy = b[1] - a[1], len = Math.hypot(dx, dy) || 1e-6;
      const tx = dx / len, ty = dy / len;
      segs.push({ i: base + j, ax: a[0], ay: a[1], bx: b[0], by: b[1], tx, ty, nx: ty, ny: -tx, len, chain: ci,
        prev: j > 0 ? base + j - 1 : closed ? base + m - 1 : -1, next: j < m - 1 ? base + j + 1 : closed ? base : -1,
        crumc: c.crumble ? c : null, conv: (c.conv && c.conv[j]) || 0, ice: !!(c.ice && c.ice[j]), oneway: c.kind === 'oneway', phase: c.phase || null, kind: c.kind, gate: c.gate ? c : null, swc: c.sw && !c.gate ? c : null });
    }
  });
  // vertex normals, so the body turns smoothly over curves (but not over sharp corners)
  for (const s of segs) {
    const p = s.prev >= 0 ? segs[s.prev] : null, q = s.next >= 0 ? segs[s.next] : null;
    const vn = (o) => { if (!o) return [s.nx, s.ny]; const ang = Math.atan2(o === p ? cross(p, s) : cross(s, q), o === p ? p.tx * s.tx + p.ty * s.ty : s.tx * q.tx + s.ty * q.ty); if (Math.abs(ang) > 0.6) return [s.nx, s.ny]; const x = s.nx + o.nx, y = s.ny + o.ny, l = Math.hypot(x, y) || 1; return [x / l, y / l]; };
    [s.nax, s.nay] = vn(p); [s.nbx, s.nby] = vn(q);
  }
  const grid = new Map();
  for (const s of segs) {
    const m = L.chains[s.chain].mover, mx = m ? m.dx : 0, my = m ? m.dy : 0;   // a moving platform is filed under its whole track
    const x0 = Math.floor(Math.min(s.ax, s.bx, s.ax + mx, s.bx + mx) / CELL), x1 = Math.floor(Math.max(s.ax, s.bx, s.ax + mx, s.bx + mx) / CELL);
    const y0 = Math.floor(Math.min(s.ay, s.by, s.ay + my, s.by + my) / CELL), y1 = Math.floor(Math.max(s.ay, s.by, s.ay + my, s.by + my) / CELL);
    for (let gx = x0; gx <= x1; gx++) for (let gy = y0; gy <= y1; gy++) { const k = gx * 65536 + gy; let a = grid.get(k); if (!a) grid.set(k, a = []); a.push(s.i); }
  }
  return { segs, grid };
}
function cross(a, b) { return a.tx * b.ty - a.ty * b.tx; }

/* =====================================================================
   THE SIM
   ===================================================================== */
class Sim {
  // opts: { up: { oil, spring, wd40 }, guns: { deagle, uzi }, seed }
  constructor(level, opts) {
    opts = opts || {};
    this.level = level; this.L = level.geo || (level.geo = level.build()); const L = this.L;
    if (!L.segs) Object.assign(L, compile(L));
    this.segs = L.segs; this.grid = L.grid; this.stamp = 1; this.marks = new Uint32Array(this.segs.length);
    // the same generator as mulberry(), with its state on the sim (so a snapshot catches it)
    this.rs = opts.seed || 7; this.rnd = () => { let a = this.rs = (this.rs + 0x6D2B79F5) | 0, t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
    const up = opts.up || {};
    this.top = PH.TOP + 90 * (up.wd40 || 0); this.acc1 = PH.ACC1 * (1 + 0.3 * (up.wd40 || 0));
    // cheats (from the Settings code box): god, moon, guns, turbo
    this.hard = !!opts.hard;   // Rust Mode
    this.airOn = level.theme === 'abyss' || level.theme === 'temple';   // deep water: watch your air
    const ch = this.cheats = opts.cheats || {};
    if (ch.turbo) { this.top *= 1.5; this.acc1 *= 1.8; }
    this.jumpV = PH.JUMP * (1 + 0.065 * (up.spring || 0)); this.wjy = PH.WJY * (1 + 0.05 * (up.spring || 0)); this.spring = up.spring || 0;
    this.t = 0; this.state = 'play'; this.ev = [];
    const guns = opts.guns || {};
    this.P = { x: L.start.x, y: L.start.y - PH.R - 1, vx: 0, vy: 0, g: null, gs: 0, mode: 'run', curl: false, face: 1, ang: 0, nx: 0, ny: -1,
      hp: Math.max(2, 3 + (up.oil || 0) + (opts.assist ? 2 : 0) - (opts.hard ? 1 : 0)), maxHp: Math.max(2, 3 + (up.oil || 0) + (opts.assist ? 2 : 0) - (opts.hard ? 1 : 0)), inv: 0, gun: guns.pistol ? 'pistol' : opts.loadout ? (GUNS.find(w => guns[w]) || null) : 'knife', has: {}, landT: 9, lastJumpT: 9, chain: 0, swingT: 0,
      cool: 0, aim: 0, shootT: 0, mag: {}, reloadT: {}, lastShot: 9, brake: false, wall: { side: 0, t: 0, v: 0 }, coyote: 0, jbuf: 0, jumping: false, recover: 0, drop: 0, dropSeg: -1,
      dist: 0, kappa: 0, lastN: null, air: 0, squish: 0 };
    this.spawn = { x: L.start.x, y: L.start.y };
    this.items = L.items.map(it => Object.assign({ got: false, on: false, ph: (it.x * 0.013) % 6.28 }, it));
    for (const it of this.items) if (it.k === 'gun' && guns[it.w]) it.got = true;     // already found it
    for (const w of GUNS) this.P.has[w] = (w === 'knife' && !opts.loadout) || !!guns[w];
    this.gunLv = opts.gunLv || {};
    if (ch.guns) { const P = this.P; for (const w of GUNS) P.has[w] = true; if (P.gun === 'knife') P.gun = 'pistol'; }
    // targets need shooting: a level with some always lets you have at least the pistol (unless it is where you find it)
    if (this.items.some(it => it.k === 'lever' && it.shot) && !this.items.some(it => it.k === 'gun') && !GUNS.some(w => !WEAPONS[w].melee && this.P.has[w])) this.P.has.pistol = true;
    this.foes = L.foes.map(f => this.mkFoe(f));
    this.bullets = []; this.bolts = [];
    this.stats = { gears: 0, gearsTotal: this.items.filter(i => i.k === 'gear').length, kills: 0, foes: this.foes.length, bp: false, relic: false, cogs: 0, cogsTotal: this.items.filter(i => i.k === 'cog').length, deaths: 0, time: 0, top: 0, hard: this.hard, hits: 0 };
    if (this.hard) for (const f of this.foes) if (!f.boss) f.hp = Math.ceil(f.hp * 1.5);
    this.inp = { left: false, right: false, up: false, down: false, jump: false, fire: false, aim: 0, tap: {} };
    this.sw = {};      // lever switches that are on, by id
    this.gates = L.chains.filter(c => c.gate); for (const c of this.gates) c.open = c.sw ? this.swOn(c) : !!c.arena;
    this.boss = this.foes.find(f => f.boss) || null; this.junk = []; this.waves = [];
    this.movers = L.chains.filter(c => c.mover); this.mph = new Map(); this.moveMovers(0);
    this.crumbles = L.chains.filter(c => c.crumble); this.crumb = new Map(); this.seqK = {};
    this.waters = L.zones.filter(z => z.k === 'water'); this.wl = new Map(); this.wetT = 0; this.wade = 0;
    // ropes swing on their own (a pendulum each); the one you hold swings with you
    this.ropes = (L.ropes || []).map(r => ({ r, a: r.a0, w: 0 })); this.hooks = L.hooks || [];
    this.up = up; this.perk = opts.pants || 'copper'; this.assist = !!opts.assist; this.seen = this.perk === 'camo' ? 0.65 : 1;
    // the time and the weather outside (js/weather.js picks them): at night foes see a quarter less far; rain covers
    // the sound of your running; a thunderstorm throws lightning about (weatherStep)
    this.wx = opts.wx || null; if (this.wx && this.wx.time === 'night') this.seen *= 0.75;
    Object.assign(this.P, { rope: null, ropeCD: 0, ledge: null, ledgeCD: 0, mantle: null, dashes: 1, dashT: 0 });
    // co-op: Cinder (player two) runs on the same physics and cannot be hurt (a hit or a fall just pops him back next to
    // Rusty). He fights with his fire fists, jumps a second time off a burst of flame, and in the air DOWN + punch is a
    // diving kick that blows up round where he lands.
    if (opts.coop) this.P2 = Object.assign({}, this.P, { x: this.P.x - 50, wall: { side: 0, t: 0, v: 0 }, gun: 'fists', has: { fists: true }, mag: {}, reloadT: {}, ally: true, cinder: true, dj: 1, dive: false, hp: 9, maxHp: 9, glide: false });
    this.inp2 = { left: false, right: false, up: false, down: false, jump: false, fire: false, aim: 0, tap: {} };
  }
  // run some code with Nutsy as "the player" (events it emits are marked p2)
  asP2(fn) {
    const P1 = this.P, I1 = this.inp; this.P = this.P2; this.inp = this.inp2; this.who = 2;
    try { fn(); } finally { this.P = P1; this.inp = I1; this.who = 0; }
  }
  // Nutsy back next to Rusty (after a hit, a fall, or getting left behind)
  popP2() {
    const P = this.P2, R = this.P; if (!P) return;
    Object.assign(P, { x: R.x - (R.face || 1) * 40, y: R.y - 30, vx: 0, vy: 0, g: null, gs: 0, mode: 'run', curl: false, inv: 1, rope: null, ledge: null, mantle: null, dashT: 0, jumping: false });
    this.emit('pop2', { x: P.x, y: P.y, p2: true });
  }
  emit(k, o) { const e = o || {}; e.k = k; if (this.who === 2) e.p2 = true; this.ev.push(e); }
  // everything that changes as you play, so it can be put back (the route bot in tools/route.js tries moves and rewinds).
  // Level geometry is shared and never copied; ropes are kept by index, gates by their open flags.
  snapshot() {
    // (not the collision query stamp: it only ever counts up, or old marks would hide segments)
    const prim = {}; for (const k in this) { const v = this[k]; if (k !== 'stamp' && (v === null || (typeof v !== 'object' && typeof v !== 'function'))) prim[k] = v; }
    const P = dcopy(Object.assign({}, this.P, { rope: null })), ro = this.P.rope;
    if (ro) P.rope = { d: ro.d, grapple: ro.grapple, o: ro.o.temp ? dcopy(ro.o) : this.ropes.indexOf(ro.o) };
    return { prim, P, items: dcopy(this.items), foes: dcopy(this.foes), bullets: dcopy(this.bullets), bolts: dcopy(this.bolts), stats: dcopy(this.stats), sw: dcopy(this.sw),
      seqK: dcopy(this.seqK), junk: dcopy(this.junk), waves: dcopy(this.waves), spawn: dcopy(this.spawn), mph: new Map(this.mph),
      crumb: new Map([...this.crumb].map(([k, v]) => [k, dcopy(v)])), wl: new Map([...this.wl].map(([k, v]) => [k, dcopy(v)])),
      ropes: this.ropes.map(o => [o.a, o.w, o.pts ? dcopy(o.pts) : null]), gates: this.gates.map(c => c.open) };
  }
  restore(S) {
    Object.assign(this, S.prim);
    const P = dcopy(S.P); if (P.rope) P.rope.o = typeof P.rope.o === 'number' ? this.ropes[P.rope.o] : P.rope.o; this.P = P;
    for (const k of ['items', 'foes', 'bullets', 'bolts', 'stats', 'sw', 'seqK', 'junk', 'waves', 'spawn']) this[k] = dcopy(S[k]);
    this.mph = new Map(S.mph); this.crumb = new Map([...S.crumb].map(([k, v]) => [k, dcopy(v)])); this.wl = new Map([...S.wl].map(([k, v]) => [k, dcopy(v)]));
    this.ropes.forEach((o, i) => { o.a = S.ropes[i][0]; o.w = S.ropes[i][1]; o.pts = S.ropes[i][2] ? dcopy(S.ropes[i][2]) : null; }); this.gates.forEach((c, i) => { c.open = S.gates[i]; });
    this.boss = this.foes.find(f => f.boss) || null; this.ev = []; this.moveMovers(0);
  }
  // is a switch thing (a girder, a lift, a shutter) on? A shutter with several ids needs all of them.
  swOn(c) { const on = [].concat(c.sw).every(id => this.sw[id]); return on !== !!c.inv; }
  active(s) { if (s.gate) return !s.gate.open; if (s.swc) return this.swOn(s.swc); if (s.crumc) { const st = this.crumb.get(s.crumc); if (st && st.down > 0) return false; } if (!s.phase) return true; const p = s.phase, t = (this.t + (p.off || 0)) % p.period; return t < p.on; }
  // segment ids near a box (each at most once)
  near(x0, y0, x1, y1) {
    const out = [], st = ++this.stamp;
    for (let gx = Math.floor(x0 / CELL); gx <= Math.floor(x1 / CELL); gx++) for (let gy = Math.floor(y0 / CELL); gy <= Math.floor(y1 / CELL); gy++) {
      const a = this.grid.get(gx * 65536 + gy); if (!a) continue;
      for (const i of a) if (this.marks[i] !== st) { this.marks[i] = st; out.push(i); }
    }
    return out;
  }
  // circle vs. segments, from the outer side only. Returns contacts sorted deepest first.
  contacts(px, py, r, skipChain) {
    const out = [];
    for (const i of this.near(px - r, py - r, px + r, py + r)) {
      const s = this.segs[i]; if (s.chain === skipChain || !this.active(s)) continue;
      if ((px - s.ax) * s.nx + (py - s.ay) * s.ny <= 0) continue;
      let u = (px - s.ax) * s.tx + (py - s.ay) * s.ty; u = clamp(u, 0, s.len);
      const cx = s.ax + s.tx * u, cy = s.ay + s.ty * u, dx = px - cx, dy = py - cy, d = Math.hypot(dx, dy);
      if (d >= r) continue;
      out.push({ s, u, d, mx: d > 1e-6 ? dx / d : s.nx, my: d > 1e-6 ? dy / d : s.ny });
    }
    return out.sort((a, b) => a.d - b.d);
  }
  // first terrain hit on a line from (x0,y0) to (x1,y1), or null. One-way girders let shots through.
  ray(x0, y0, x1, y1) {
    let best = null, bt = 1;
    const rx = x1 - x0, ry = y1 - y0;
    for (const i of this.near(Math.min(x0, x1), Math.min(y0, y1), Math.max(x0, x1), Math.max(y0, y1))) {
      const s = this.segs[i]; if (s.oneway || !this.active(s)) continue;
      const sx = s.bx - s.ax, sy = s.by - s.ay, den = rx * sy - ry * sx; if (Math.abs(den) < 1e-9) continue;
      const t = ((s.ax - x0) * sy - (s.ay - y0) * sx) / den, u = ((s.ax - x0) * ry - (s.ay - y0) * rx) / den;
      if (t >= 0 && t <= bt && u >= 0 && u <= 1) { bt = t; best = { x: x0 + rx * t, y: y0 + ry * t, s, t }; }
    }
    return best;
  }
  // the highest walkable surface under (x, y) within reach, for dropping things onto the ground
  below(x, y, reach) {
    let best = null;
    for (const i of this.near(x - 2, y - 40, x + 2, y + (reach || 600))) {
      const s = this.segs[i]; if (s.ny > -0.3 || s.oneway) continue;
      const lo = Math.min(s.ax, s.bx), hi = Math.max(s.ax, s.bx); if (x < lo || x > hi) continue;
      const u = clamp((x - s.ax) / (s.bx - s.ax), 0, 1), sy = s.ay + (s.by - s.ay) * u;
      if (sy < y - 40) continue;
      if (!best || sy < best.y) best = { seg: s.i, s: u * s.len, y: sy };
    }
    return best;
  }
  // where a ground anchor is: surface point, smoothed normal, tangent
  frame(g) {
    const s = this.segs[g.seg], u = clamp(g.s / s.len, 0, 1);
    let nx = s.nax + (s.nbx - s.nax) * u, ny = s.nay + (s.nby - s.nay) * u; const l = Math.hypot(nx, ny) || 1; nx /= l; ny /= l;
    return { px: s.ax + s.tx * g.s, py: s.ay + s.ty * g.s, nx, ny, tx: -ny, ty: nx, s };
  }
  // slide a ground anchor along its chain. Returns 0, or 'end' (ran off the chain), 'edge' (a corner too sharp to follow),
  // 'wall' (a corner that folds up into a wall). k collects the sharpest convex bend crossed (for flying off crests).
  follow(g, dist, maxConvex, k) {
    for (let guard = 0; guard < 80; guard++) {
      const sg = this.segs[g.seg], s = g.s + dist;
      if (s >= 0 && s <= sg.len) { g.s = s; return 0; }
      const fwd = s > sg.len, ni = fwd ? sg.next : sg.prev;
      if (ni < 0 || !this.active(this.segs[ni])) { g.s = fwd ? sg.len : 0; return 'end'; }
      const ns = this.segs[ni], A = fwd ? sg : ns, B = fwd ? ns : sg;
      const ang = Math.atan2(cross(A, B), A.tx * B.tx + A.ty * B.ty);
      if (ang < -1.05) { g.s = fwd ? sg.len : 0; return 'wall'; }
      if (ang > maxConvex) { g.s = fwd ? sg.len : 0; return 'edge'; }
      if (k && ang > 0) k.kappa = Math.max(k.kappa, ang / ((A.len + B.len) / 2));
      dist = fwd ? s - sg.len : s;
      g.seg = ni; g.s = fwd ? 0 : ns.len;
    }
    return 0;
  }

  /* ---------------- the frame ---------------- */
  step(inp, inp2) {
    if (inp) this.inp = inp;
    if (this.state !== 'play') return;
    this.t += DT; this.stats.time += DT;
    this.moveMovers(DT); this.crumbleStep(); this.waterStep(); this.swingRopes();
    const ev0 = this.ev.length;
    this.player();
    this.makeNoise(ev0);
    if (this.P2 && this.state === 'play') {
      if (inp2) this.inp2 = inp2;
      // Cinder punches the way he faces (up, if he is holding up)
      this.inp2.aim = this.inp2.up ? -Math.PI / 2 : (this.P2.face || 1) > 0 ? 0 : Math.PI;
      this.asP2(() => this.player());
      this.inp2.tap = {};
      const P2 = this.P2; if (Math.abs(P2.x - this.P.x) > 1400 || Math.abs(P2.y - this.P.y) > 900) this.popP2();
    }
    this.updFoes();
    this.weatherStep();
    this.updShots();
    for (const c of this.gates) {
      if (c.arena) { const shut = !!(this.boss && this.boss.awake && !this.boss.dead); if (shut === c.open) { c.open = !shut; this.emit(shut ? 'shutter' : 'gate', { x: c.pts[0][0] + 25, y: c.pts[2][1], quiet: !this.boss.dead }); } }
      else if (c.sw) {
        // a lever shutter: it will not come down on top of you
        const want = this.swOn(c);
        if (want !== c.open && (want || !this.inBox(c))) { c.open = want; this.emit(want ? 'gate' : 'shutter', { x: c.pts[0][0] + 22, y: c.pts[2][1], quiet: true }); }
      }
      else if (!c.open && c.foes.every(i => this.foes[i].dead)) { c.open = true; this.emit('gate', { x: c.pts[0][0] + 25, y: c.pts[2][1] }); }
    }
    if (this.boss) this.bossWorld();
    this.inp.tap = {};
  }
  upVec() { const P = this.P; return P.g ? { x: P.nx, y: P.ny } : { x: Math.sin(P.ang), y: -Math.cos(P.ang) }; }
  headClear() {
    const P = this.P; if (!P.g) return true;
    const f = this.frame(P.g);
    return this.contacts(f.px + f.nx * (PH.R + PH.HEAD), f.py + f.ny * (PH.R + PH.HEAD), PH.HR, -2).filter(c => !c.s.oneway).length === 0;
  }
  player() {
    const P = this.P, inp = this.inp, tap = inp.tap || {};
    P.cool -= DT; P.inv -= DT; P.coyote -= DT; P.jbuf -= DT; P.recover -= DT; P.wall.t -= DT; P.drop -= DT; P.shootT -= DT; P.landT += DT; P.lastJumpT += DT; P.squish = Math.max(0, P.squish - DT * 4);
    if (tap.jump) P.jbuf = PH.JBUF;
    const ix = (inp.right ? 1 : 0) - (inp.left ? 1 : 0);
    // guns
    P.swingT = Math.max(0, P.swingT - DT);
    if (tap.gun && P.has[tap.gun]) { if (P.gun !== tap.gun) { P.gun = tap.gun; this.emit('swap', { w: tap.gun }); } }
    if (tap.swap && P.gun) { const own = GUNS.filter(w => P.has[w]); const i = own.indexOf(P.gun); P.gun = own[(i + (tap.swap > 0 ? 1 : own.length - 1)) % own.length]; this.emit('swap', { w: P.gun }); }
    P.aim = inp.aim;
    // the minigun spins up while you hold fire (and winds down when you let go); firing it drags at your feet
    const gw = WEAPONS[P.gun];
    if (gw && gw.spin) { P.spin = inp.fire ? Math.min(1, (P.spin || 0) + DT / gw.spin) : Math.max(0, (P.spin || 0) - DT * 1.5); if (inp.fire && P.g && Math.abs(P.gs) > 420) P.gs -= sgn(P.gs) * 900 * DT; } else P.spin = 0;
    this.reload(inp.fire);
    if (P.g || P.rope || P.ledge) P.dj = 1;   // (the second jump comes back on landing)
    if (P.cinder || P.gun === 'kungfu') this.cinderMoves(inp);   // (Cinder's moves, and Rusty's once he has learned them)
    if (inp.fire && P.cool <= 0 && P.gun && !P.dive && !(P.reloadT[P.gun] > 0 && !(P.mag[P.gun] > 0))) this.fire(inp.aim);
    P.ropeCD -= DT; P.ledgeCD -= DT;
    if (tap.grapple && this.up.grapple && !P.rope && !P.mantle) this.fireGrapple(inp.aim);
    if (tap.dash && this.up.dash && P.dashes > 0 && !P.rope && !P.ledge && !P.mantle) this.dash(ix, inp);
    if (P.rope) this.onRope(ix);
    else if (P.mantle) this.onMantle();
    else if (P.ledge) this.onLedge(ix);
    else if (P.g) { P.dashes = 1; if (P.dashT > 0) { P.dashT -= DT; } this.ground(ix); }
    else this.air(ix);
    if (!P.g && !P.rope && !P.ledge && !P.mantle) { // in the air the body rights itself
      let a = P.ang; while (a > Math.PI) a -= 2 * Math.PI; while (a < -Math.PI) a += 2 * Math.PI;
      P.ang = a * Math.pow(0.0005, DT); P.nx = Math.sin(P.ang); P.ny = -Math.cos(P.ang);
      if (ix && Math.abs(P.ang) < 0.8) P.face = ix;
    }
    P.peak = P.g || P.peak === undefined ? P.y : Math.min(P.peak, P.y);   // the highest point since leaving the ground
    const sp = P.g ? Math.abs(P.gs) : Math.hypot(P.vx, P.vy); P.speed = sp; this.stats.top = Math.max(this.stats.top, sp);
    P.dist += sp * DT;
    this.world(tap);
  }
  /* ---------------- ropes, the grapple, ledges, the dash ---------------- */
  // a rope is a chain of links (verlet): it hangs, swings, sways when you brush past it, and while you hang on, the
  // tail below your hands flops about. Each link is [x, y, last x, last y].
  ropeLinks(o) {
    if (o.pts) return o.pts;
    const n = Math.max(8, Math.round(o.r.len / 20)); o.seg = o.r.len / n; o.pts = [];
    for (let i = 0; i <= n; i++) { const x = o.r.x + Math.sin(o.a) * o.seg * i, y = o.r.y + Math.cos(o.a) * o.seg * i; o.pts.push([x, y, x, y]); }
    return o.pts;
  }
  swingRopes() {
    const P = this.P;
    for (const o of this.ropes) {
      const pts = this.ropeLinks(o), n = pts.length, held = !!(P.rope && P.rope.o === o);
      if (!held && Math.abs(o.r.x - P.x) > 1800) continue;   // asleep far away
      const g = PH.G * DT * DT;
      for (let i = 1; i < n; i++) { const p = pts[i], vx = (p[0] - p[2]) * 0.993, vy = (p[1] - p[3]) * 0.993; p[2] = p[0]; p[3] = p[1]; p[0] += vx + Math.sin(this.t * 0.9 + i * 0.4 + o.r.x) * 0.006; p[1] += vy + g; }
      // you shove the links you run or fly through
      if (!held) for (let i = 1; i < n; i++) { const p = pts[i]; if (Math.hypot(p[0] - P.x, p[1] - (P.y - 20)) < 28) { p[0] += P.vx * DT * 0.7; p[1] += P.vy * DT * 0.3; } }
      let hk = -1, hx = 0, hy = 0;
      if (held) { hk = clamp(Math.round(P.rope.d / o.seg), 1, n - 1); hx = P.x - Math.sin(o.a) * 40; hy = P.y - Math.cos(o.a) * 40; }
      for (let it = 0; it < 10; it++) {
        pts[0][0] = o.r.x; pts[0][1] = o.r.y; if (hk > 0) { pts[hk][0] = hx; pts[hk][1] = hy; }
        for (let i = 0; i < n - 1; i++) {
          const a = pts[i], b = pts[i + 1], dx = b[0] - a[0], dy = b[1] - a[1], d = Math.hypot(dx, dy) || 1e-6, k = (d - o.seg) / d;
          const pa = i === 0 || i === hk, pb = i + 1 === hk, wa = pa ? 0 : pb ? 1 : 0.5, wb = pb ? 0 : pa ? 1 : 0.5;
          a[0] += dx * k * wa; a[1] += dy * k * wa; b[0] -= dx * k * wb; b[1] -= dy * k * wb;
        }
      }
      // with your weight on it, the rope above your hands is taut: straight from the anchor to your hands
      if (held) for (let i = 1; i < hk; i++) { const u = i / hk, p = pts[i], x = o.r.x + (hx - o.r.x) * u, y = o.r.y + (hy - o.r.y) * u; p[2] += x - p[0]; p[3] += y - p[1]; p[0] = x; p[1] = y; }
      if (!held) { const tip = pts[n - 1], a = Math.atan2(tip[0] - o.r.x, tip[1] - o.r.y); o.w = angDiff(o.a, a) / DT * 0.5 + o.w * 0.5; o.a = a; }
    }
  }
  // grab a rope your hands touch (in the air, not just after letting go of one)
  grabRope() {
    const P = this.P; if (P.ropeCD > 0) return false;
    const hx = P.x, hy = P.y - 42;
    for (const o of this.ropes) {
      // any link of the chain will do
      const pts = this.ropeLinks(o);
      if (Math.abs(o.r.x - hx) > o.r.len + 40 || hy < o.r.y - 20 || hy > o.r.y + o.r.len + 40) continue;
      for (let i = 0; i < pts.length - 1; i++) {
        const [ax, ay] = pts[i], [bx, by] = pts[i + 1], vx = bx - ax, vy = by - ay;
        const k = clamp(((hx - ax) * vx + (hy - ay) * vy) / (vx * vx + vy * vy || 1), 0, 1), d = Math.hypot(hx - ax - vx * k, hy - ay - vy * k);
        if (d < 26) { this.attachRope(o, clamp(Math.hypot(hx - o.r.x, hy - o.r.y), 36, o.r.len), false); this.emit('grab', { x: hx, y: hy }); return true; }
      }
    }
    return false;
  }
  attachRope(o, d, grapple) {
    const P = this.P, L = d + 40;
    if (!grapple) o.a = Math.atan2(P.x - o.r.x, P.y - o.r.y);     // swing from where you caught it
    P.rope = { o, d, grapple }; P.g = null; P.dashes = 1; P.dashT = 0; P.jumping = false; P.wall.t = 0; P.ledge = null;
    o.w = clamp((P.vx * Math.cos(o.a) - P.vy * Math.sin(o.a)) / L, -5, 5);
  }
  releaseRope(vx, vy) { const P = this.P; P.rope = null; P.ropeCD = 0.35; P.vx = vx; P.vy = vy; P.air = 0; P.peak = P.y; }
  onRope(ix) {
    const P = this.P, R = P.rope, o = R.o, inp = this.inp, len = R.grapple ? R.d : o.r.len;
    if (inp.up) R.d = Math.max(36, R.d - 170 * DT);
    if (inp.down && !R.grapple) R.d = Math.min(len, R.d + 230 * DT);
    const L = R.d + 40;
    // a pendulum: gravity swings you, pushing pumps the swing
    o.w += (-(PH.G / L) * Math.sin(o.a) + ix * 820 / L) * DT; o.w *= Math.pow(0.82, DT); o.w = clamp(o.w, -5.5, 5.5);
    const a0 = o.a; o.a = clamp(o.a + o.w * DT, -2.5, 2.5);
    const nx = o.r.x + Math.sin(o.a) * L, ny = o.r.y + Math.cos(o.a) * L;
    if (this.contacts(nx, ny, PH.R, -2).some(c => !c.s.oneway && this.active(c.s))) { o.a = a0; o.w = -o.w * 0.3; }
    else { P.x = nx; P.y = ny; }
    P.vx = Math.cos(o.a) * o.w * L; P.vy = -Math.sin(o.a) * o.w * L;
    P.ang = -o.a; P.nx = Math.sin(P.ang); P.ny = -Math.cos(P.ang); if (Math.abs(o.w) > 0.4) P.face = sgn(o.w);
    if (P.jbuf > 0) {
      // letting go flings you with the swing: at the bottom you shoot out far, on the way up you go high
      P.jbuf = 0; let vx = P.vx * 1.3 + ix * 120, vy = P.vy * 1.3 - 430; const sp = Math.hypot(vx, vy), k = sp > 1550 ? 1550 / sp : 1; vx *= k; vy *= k;
      const fast = sp > 950;
      this.releaseRope(vx, vy); P.jumping = false; P.lastJumpT = 0;
      this.emit('jump', { x: P.x, y: P.y + PH.R, flip: 'front', chain: fast ? 2 : 0, face: sgn(vx) || P.face, vy });
      this.emit('ropefling', { x: P.x, y: P.y, vx, vy, power: Math.min(1, sp / 1400) });
    }
    else if (R.grapple && !inp.grapple) this.releaseRope(P.vx * 1.1, P.vy * 1.1 - 120);
  }
  // the grapple: the hook point you are aiming at (or the best one above you), in reach and in sight
  fireGrapple(aim) {
    const P = this.P; let best = null, bs = Infinity;
    for (const h of this.hooks) {
      const dx = h.x - P.x, dy = h.y - (P.y - 42), d = Math.hypot(dx, dy); if (d > 480 || dy > -30 || this.ray(P.x, P.y - 42, h.x, h.y + 8)) continue;
      const sc = d - Math.cos(angDiff(aim, Math.atan2(dy, dx))) * 220; if (sc < bs) { bs = sc; best = h; }
    }
    if (!best) { this.emit('grapplemiss', { x: P.x, y: P.y }); return; }
    const o = { r: { x: best.x, y: best.y, len: 0 }, a: Math.atan2(P.x - best.x, P.y - best.y), w: 0, temp: true }, d = Math.max(60, Math.hypot(P.x - best.x, P.y - best.y) - 40);
    o.r.len = d; if (P.g) { P.g = null; P.y -= 2; }
    this.attachRope(o, d, true); this.emit('grapple', { x: best.x, y: best.y });
  }
  // the dash: a short burst in any of 8 directions, gravity off while it lasts
  dash(ix, inp) {
    const P = this.P; let dx = ix || (inp.up || inp.down ? 0 : P.face), dy = inp.up ? -1 : inp.down && !P.g ? 1 : 0; const l = Math.hypot(dx, dy) || 1;
    P.dashes = 0; P.dashT = 0.2; P.dashV = { x: dx / l * 1000, y: dy / l * 900 };
    if (P.g && dy === 0) { const f = this.frame(P.g); P.gs = sgn(dx * (f.tx || 1)) * Math.max(Math.abs(P.gs), 960); }
    else { if (P.g) { P.mode = 'run'; this.leave(P.dashV.x, P.dashV.y); } P.vx = P.dashV.x; P.vy = P.dashV.y; P.jumping = false; }
    this.emit('dash', { x: P.x, y: P.y, dx: dx / l, dy: dy / l });
  }
  // ledges: falling past a solid ledge you could not quite reach, pushing into it, you catch its edge
  tryLedge(ix) {
    // (near the top of a jump only, not plummeting past; and never the top of a shutter or a gate)
    const P = this.P; if (P.ledgeCD > 0 || P.vy < -260 || P.vy > 420 || P.wall.t <= 0 || P.wall.v > 420 || ix !== -P.wall.side) return;
    const s = -P.wall.side, px = P.x + s * (PH.R + 12), b = this.below(px, P.y - 100, 90);
    if (!b || b.y < P.y - 90 || b.y > P.y - 22 || this.segs[b.seg].gate) return;
    if (this.contacts(px, b.y - 34, 12, -2).some(c => !c.s.oneway && this.active(c.s))) return;
    P.ledge = { x: px, y: b.y, s, t: 0 }; P.vx = 0; P.vy = 0; P.y = b.y + 40; P.dashes = 1; P.jumping = false; this.emit('ledge', { x: px, y: b.y });
  }
  onLedge(ix) {
    const P = this.P, L = P.ledge, inp = this.inp; L.t += DT; P.vx = 0; P.vy = 0; P.ang = 0; P.face = L.s;
    if (inp.down || ix === -L.s) { P.ledge = null; P.ledgeCD = 0.3; return; }
    if (L.t > 0.08 && (P.jbuf > 0 || inp.up || ix === L.s)) { P.jbuf = 0; P.ledge = null; P.mantle = { t: 0, x0: P.x, y0: P.y, x1: L.x + L.s * 10, y1: L.y - PH.R - 2 }; this.emit('mantle', { x: L.x, y: L.y }); }
  }
  onMantle() {
    const P = this.P, M = P.mantle; M.t += DT; const u = Math.min(1, M.t / 0.2), e = u * u * (3 - 2 * u);
    P.x = M.x0 + (M.x1 - M.x0) * (u < 0.6 ? 0 : (u - 0.6) / 0.4); P.y = M.y0 + (M.y1 - M.y0) * Math.min(1, e * 1.3); P.vx = 0; P.vy = 0;
    if (u >= 1) { P.mantle = null; P.vx = (M.x1 > M.x0 ? 1 : -1) * 120; P.vy = 40; P.g = null; }
  }
  // leave the ground with this velocity
  leave(vx, vy, coyote) {
    const P = this.P;
    if (P.g) { const f = this.frame(P.g); P.lastN = f.ny < -0.6 ? [f.nx, f.ny] : null; }
    P.g = null; P.vx = vx; P.vy = vy; P.coyote = coyote ? PH.COYOTE : 0; P.air = 0;
  }
  // the kind of jump decides the flip: jump again right after landing for a front flip (twice more for a double),
  // or jump against the way you are running for a backflip (a little higher, and it kills most of your speed)
  jump(f, ix) {
    const P = this.P;
    const wvx = f ? P.gs * f.tx : P.vx;
    let flip = 'none';
    if (ix && Math.abs(wvx) > 180 && Math.sign(wvx) === -ix) { flip = 'back'; P.chain = 0; }
    else if (P.landT < 0.3 && P.lastJumpT < 1.6) { P.chain = Math.min(2, (P.chain || 0) + 1); flip = 'front'; }
    else P.chain = 0;
    const J = this.jumpV * (flip === 'back' ? 1.1 : 1 + 0.05 * P.chain);
    if (f) { P.vx = P.gs * f.tx + f.nx * J; P.vy = P.gs * f.ty + f.ny * J; }
    else { P.vy = Math.min(P.vy, 0) - J * 0.95; }
    if (flip === 'back') P.vx -= wvx * 0.55;
    P.g = null; P.jumping = true; P.jbuf = 0; P.coyote = 0; P.air = 0; P.lastJumpT = 0;
    this.emit('jump', { x: P.x, y: P.y + PH.R, flip, chain: P.chain, face: Math.sign(flip === 'back' ? wvx : (P.vx || P.face)) || P.face, vy: P.vy });
  }
  ground(ix) {
    const P = this.P, inp = this.inp, g = P.g;
    let f = this.frame(g);
    if (!this.active(f.s)) return this.leave(P.gs * f.tx, P.gs * f.ty);
    // in a gravity lift: up you go
    if (this.inLift()) { P.mode = 'run'; return this.leave(P.gs * f.tx, P.gs * f.ty - 240); }
    // too slow for a wall or a ceiling: peel off
    if (f.ny > -0.3 && Math.abs(P.gs) < PH.SLIP) { P.mode = 'run'; return this.leave(P.gs * f.tx + f.nx * 60, P.gs * f.ty + f.ny * 60); }
    // run, duck or slide
    const was = P.mode;
    if (P.mode === 'run') { if (inp.down) P.mode = Math.abs(P.gs) >= PH.SLIDE_MIN ? 'slide' : 'crouch'; }
    else if (P.mode === 'crouch') { if (inp.down && Math.abs(P.gs) >= PH.SLIDE_MIN) P.mode = 'slide'; else if (!inp.down && this.headClear()) P.mode = 'run'; }
    else if (P.mode === 'slide') {
      if (Math.abs(P.gs) < 70 && Math.abs(f.ty) < 0.3) P.mode = (inp.down || !this.headClear()) ? 'crouch' : 'run';
      else if (!inp.down && this.headClear()) P.mode = 'run';     // let go of DOWN to stand back up
    }
    if (P.mode === 'slide' && was !== 'slide') this.emit('slide', { x: f.px, y: f.py });
    // gravity along the slope (but you can stand still on a gentle one)
    const sf = P.mode === 'slide' ? PH.SLOPE_SLIDE : P.mode === 'crouch' ? PH.SLOPE_CROUCH : PH.SLOPE_RUN;
    if (!(P.mode !== 'slide' && ix === 0 && Math.abs(P.gs) < 30 && Math.abs(f.ty) < 0.45)) P.gs += PH.G * f.ty * sf * DT;
    // on ice everything grips a lot less: slow to get going, slower to stop, and you skid when you turn
    const icy = f.s.ice, grip = icy ? 0.22 : 1;
    const fric = (a) => { const d = a * DT; P.gs = Math.abs(P.gs) <= d ? 0 : P.gs - sgn(P.gs) * d; };
    P.brake = false;
    if (P.mode === 'run') {
      if (ix !== 0) {
        if (P.gs * ix < 0) { const d = PH.BRAKE * grip * DT; P.brake = Math.abs(P.gs) > 260; P.gs = Math.abs(P.gs) <= d ? ix * 40 : P.gs + ix * d; }
        else if (Math.abs(P.gs) < this.top) { const a = (Math.abs(P.gs) < PH.KICK ? PH.ACC0 * (icy ? 0.3 : 1) : this.acc1) * (P.recover > 0 ? 0.35 : 1); P.gs = ix * Math.min(this.top, Math.abs(P.gs) + a * DT); }
      } else fric(PH.FRIC * (icy ? 0.15 : 1));
    } else if (P.mode === 'slide') {
      if (ix && P.gs * ix < 0) { fric(900 * grip); P.brake = Math.abs(P.gs) > 260; } else fric((Math.abs(f.ty) > 0.12 ? PH.BFRIC : PH.SFRIC) * (icy ? 0.2 : 1) * (this.perk === 'neon' ? 0.5 : 1));
    } else { // crouch: crawl
      if (ix) { const tgt = ix * PH.CRAWL, d = 900 * DT; P.gs = Math.abs(tgt - P.gs) <= d ? tgt : P.gs + sgn(tgt - P.gs) * d; } else fric(PH.CFRIC);
    }
    const wz = this.inWind(); if (wz) P.gs += wz.force * 0.3 * f.tx * DT;
    const wet = this.waters.length ? this.inWater() : null;
    if (wet && wet.sub > 0.25) { const cap = 560 - 300 * wet.sub; if (Math.abs(P.gs) > cap) P.gs -= sgn(P.gs) * Math.min(Math.abs(P.gs) - cap, 1800 * DT); }
    if (wet && wet.sub > 0.95 && !inp.down && P.jbuf <= 0) { P.mode = 'run'; return this.leave(P.gs * f.tx, -60); }
    if (wet && wet.sub > 0.1 && Math.abs(P.gs) > 180 && (this.wade -= DT) <= 0) { this.wade = 0.14; this.emit('wade', { x: P.x, y: wet.s, v: P.gs }); }
    P.gs = clamp(P.gs, -PH.MAXV, PH.MAXV);
    if (Math.abs(P.gs) > 20) P.face = sgn(P.gs); else if (ix) P.face = ix;
    // jump (down + jump drops through a girder)
    if (P.jbuf > 0) {
      if (inp.down && f.s.oneway) { P.drop = 0.3; P.dropSeg = f.s.i; P.jbuf = 0; return this.leave(P.gs * f.tx, 80); }
      this.jump(f, ix); P.x += f.nx * 2; P.y += f.ny * 2; return;
    }
    // move along the chain
    const save = { seg: g.seg, s: g.s }, conv = f.s.conv, dist = (P.gs + conv) * DT;
    P.kappa = 0;
    const r = this.follow(g, dist, 0.62, P);
    f = this.frame(g);
    if (f.s.conv !== conv) P.gs += conv - f.s.conv;     // stepping on or off a belt keeps your speed over the ground
    if (r === 'end' || r === 'edge') { this.place(f); return this.leave(P.gs * f.tx + f.s.conv * f.tx, P.gs * f.ty + f.s.conv * f.ty, true); }
    if (r === 'wall') { if (Math.abs(P.gs) > 420) this.emit('bump', { x: f.px, y: f.py }); P.gs = 0; }
    // fly off a crest that bends away faster than gravity can hold you
    // (only on floor-like ground: on a wall it is your speed that keeps you on, so you roll over the lip at the top)
    if (P.kappa > 0 && f.ny < -0.5 && Math.abs(P.gs) > 420 && P.gs * P.gs * P.kappa > PH.G * -f.ny * 1.05) { this.place(f); return this.leave(P.gs * f.tx, P.gs * f.ty, true); }
    // bump into other things: walls stop you, a floor of another chain takes over
    const standing = P.mode === 'run';
    const dx = f.tx * sgn(dist), dy = f.ty * sgn(dist);
    let blocked = false;
    for (const pass of standing ? [0, 1] : [0]) {
      const cx = f.px + f.nx * (PH.R + (pass ? PH.HEAD : 0)), cy = f.py + f.ny * (PH.R + (pass ? PH.HEAD : 0)), r2 = pass ? PH.HR : PH.R - 1;
      for (const c of this.contacts(cx, cy, r2, f.s.chain)) {
        if (c.s.oneway) continue;
        if (!pass && c.s.ny < -0.6 && c.my < -0.5) { P.g = { seg: c.s.i, s: c.u }; f = this.frame(P.g); break; }
        if (c.mx * dx + c.my * dy < -0.2) { blocked = true; break; }
        if (pass) { P.mode = 'crouch'; }
      }
      if (blocked) break;
    }
    if (blocked) { if (Math.abs(P.gs) > 420) this.emit('bump', { x: P.x, y: P.y }); P.g = save; P.gs = 0; f = this.frame(P.g); }
    this.place(f);
  }
  place(f) {
    const P = this.P;
    P.x = f.px + f.nx * PH.R; P.y = f.py + f.ny * PH.R; P.nx = f.nx; P.ny = f.ny; P.ang = Math.atan2(f.nx, -f.ny);
    const conv = f.s.conv; P.vx = (P.gs + conv) * f.tx; P.vy = (P.gs + conv) * f.ty;
  }
  inBox(c) { const P = this.P, a = c.pts[0], b = c.pts[2]; return P.x + PH.R > a[0] && P.x - PH.R < b[0] && P.y + PH.R > a[1] && P.y - PH.R - PH.HEAD < b[1]; }
  // flip a lever (and every other lever on the same switch)
  pull(it, on) {
    if (on === undefined) on = !it.on;
    this.sw[it.id] = on;
    for (const o of this.items) if (o.k === 'lever' && o.id === it.id) { o.on = on; o.left = on && o.time ? o.time * (this.assist ? 1.5 : 1) : 0; }
    this.emit('lever', { x: it.x, y: it.y, on, shot: it.shot, time: on ? it.time : 0 });
  }
  // slide the moving platforms along their tracks (a switched one only moves while its lever is on)
  moveMovers(dt) {
    for (const c of this.movers) {
      const m = c.mover, ph = (this.mph.get(c) || 0) + (!m.sw || this.swOn(m) ? dt : 0); this.mph.set(c, ph);
      const u = (1 - Math.cos(2 * Math.PI * (ph + m.off) / m.period)) / 2, sg = this.segs[c.seg0];
      sg.ax = m.x0 + m.dx * u; sg.ay = m.y0 + m.dy * u; sg.bx = sg.ax + m.w; sg.by = sg.ay;
    }
  }
  // crumbling girders: stand on one for a moment and down it goes, back a few seconds later
  crumbleStep() {
    const P = this.P, on = P.g ? this.segs[P.g.seg].crumc : null;
    for (const c of this.crumbles) {
      let st = this.crumb.get(c); if (!st) this.crumb.set(c, st = { t: 0, down: 0 });
      if (st.down > 0) { st.down -= DT; continue; }
      st.t = on === c ? st.t + DT : Math.max(0, st.t - DT * 0.5);
      if (st.t > 0.55) { st.down = 2.8; st.t = 0; this.emit('crumble', { x: (c.pts[0][0] + c.pts[1][0]) / 2, y: c.pts[0][1], w: c.pts[1][0] - c.pts[0][0] }); }
    }
  }
  // light a beacon; when the last of its set is lit, its switch comes on
  lightBeacon(it) {
    if (it.on) return; it.on = true; this.emit('beacon', { x: it.x, y: it.y });
    if (this.items.every(o => o.k !== 'beacon' || o.id !== it.id || o.on)) { this.sw[it.id] = 1; this.emit('solved', { x: it.x, y: it.y }); }
  }
  // a combination lever: the right one next lights up; a wrong one resets the lot
  seqPull(it) {
    const order = it.seq.order; let k = this.seqK[it.id] || 0;
    if (it.seq.sym === order[k]) {
      it.on = true; k++; this.emit('lever', { x: it.x, y: it.y, on: true });
      if (k === order.length) { this.sw[it.id] = 1; this.emit('solved', { x: it.x, y: it.y }); }
    } else { for (const o of this.items) if (o.k === 'lever' && o.id === it.id) o.on = false; k = 0; this.emit('wrong', { x: it.x, y: it.y }); }
    this.seqK[it.id] = k;
  }
  // water: its surface (a floodable one rises toward yOn while its lever is on, and drains back when it is off)
  waterY(z) { return this.wl.has(z) ? this.wl.get(z) : z.y0; }
  waterStep() {
    for (const z of this.waters) if (z.sw) { const y = this.waterY(z), tgt = this.swOn(z) ? z.yOn : z.y0; this.wl.set(z, y + clamp(tgt - y, -150 * DT, 150 * DT)); }
  }
  // the water you are in, and how much of you is under (0 = dry .. 1 = all the way)
  inWater() {
    const P = this.P;
    for (const z of this.waters) { if (P.x < z.x0 || P.x > z.x1) continue; const s = this.waterY(z); if (P.y + PH.R > s && P.y - 40 < z.y1) return { z, s, sub: clamp((P.y + PH.R - s) / 64, 0, 1) }; }
    return null;
  }
  windOn(z) { return !z.period || (this.t + z.off) % z.period < z.on; }
  inWind() { const P = this.P; for (const z of this.L.zones) if (z.k === 'wind' && P.x > z.x0 && P.x < z.x1 && P.y > z.y0 && P.y < z.y1 && this.windOn(z)) return z; return null; }
  inLift() { const P = this.P; for (const z of this.L.zones) if (z.k === 'lift' && (!z.sw || this.swOn(z)) && P.x > z.x0 && P.x < z.x1 && P.y > z.y0 && P.y < z.y1) return z; return null; }
  air(ix) {
    const P = this.P, inp = this.inp;
    P.air += DT;
    // late jumps: just after running off an edge, or off a wall you are touching
    const wet = this.waters.length ? this.inWater() : null, sub = wet ? wet.sub : 0;
    // in water a jump is a swim stroke; right at the surface it leaps you out
    if (P.jbuf > 0 && sub > 0.3) {
      if (P.y - wet.s < 52) { P.vy = -this.jumpV * 0.95; P.jumping = true; this.emit('splash', { x: P.x, y: wet.s, v: 600, out: true }); }
      else { P.vy = Math.min(P.vy, -470); P.jumping = false; this.emit('stroke', { x: P.x, y: P.y }); }
      P.jbuf = 0; P.lastJumpT = 0;
    }
    else if (P.jbuf > 0 && P.coyote > 0 && P.lastN) { P.mode = 'run'; this.jump(null, ix); }
    // A wall jump gets its full kick only in a shaft: another wall across from you to bounce to, and not the wall you
    // last kicked off. Off a lone wall (a pole, a shutter) it never takes you higher than you have already been since
    // leaving the ground (P.peak): slide down and kick off it as often as you like, but you cannot climb it.
    else if (P.jbuf > 0 && P.wall.t > 0) {
      // (look across at a few heights above you too: a shaft's far wall can start above where you are, like a chimney's)
      const shaft = [10, 120, 240].some(h => { const a = this.ray(P.x, P.y - h, P.x + P.wall.side * 320, P.y - h); return a && a.s.nx * P.wall.side < -0.7; });
      const fresh = shaft && P.wall.side !== P.lastWall, room = Math.max(0, P.y - P.peak - 4);
      P.lastWall = P.wall.side;
      P.vx = P.wall.side * Math.max(PH.WJX, P.wall.v * 0.85); P.vy = fresh ? -this.wjy : -Math.min(this.wjy, Math.sqrt(2 * PH.G * room)); P.jbuf = 0; P.wall.t = 0; P.jumping = true; P.face = P.wall.side; P.lastJumpT = 0; P.chain = 0;
      this.emit('walljump', { x: P.x - P.wall.side * PH.R, y: P.y, face: P.wall.side, vy: P.vy });
    }
    // a second jump, off a burst of flame: Cinder's own, and Rusty's with the Rocket Boots
    else if (P.jbuf > 0 && (P.cinder || (!P.ally && this.up && this.up.djump > 0)) && P.dj > 0 && P.air > 0.06 && !P.dive) {
      P.dj = 0; P.vy = -this.jumpV * 0.9; P.jumping = true; P.jbuf = 0; P.lastJumpT = 0;
      this.emit('flamejump', { x: P.x, y: P.y + PH.R });
    }
    if (P.jumping && !inp.jump && P.vy < -PH.JCUT) P.vy = -PH.JCUT;
    if (P.vy >= 0) P.jumping = false;
    // air control: turning around bites harder than speeding up; let go and you drift to a stop (but launches keep their speed)
    if (ix) { if (P.vx * ix < PH.AIRTOP) { const a = (P.vx * ix < 0 ? PH.AIRTURN : PH.AIR) * DT; P.vx = ix > 0 ? Math.min(PH.AIRTOP, P.vx + a) : Math.max(-PH.AIRTOP, P.vx - a); } }
    else if (Math.abs(P.vx) <= PH.AIRTOP && P.wall.t <= 0) { const d = PH.AIRDRAG * DT; P.vx = Math.abs(P.vx) <= d ? 0 : P.vx - sgn(P.vx) * d; }
    const wz = this.inWind(); if (wz) P.vx = clamp(P.vx + wz.force * DT, -1100, 1100);
    // dashing: hold the dash velocity, no gravity, for a moment; then ease out of it
    if (P.dashT > 0) {
      P.dashT -= DT; P.vx = P.dashV.x; P.vy = P.dashV.y;
      if (P.dashT <= 0) { P.vx *= 0.6; P.vy *= 0.35; }
      const n = Math.max(1, Math.ceil(Math.max(Math.abs(P.vx), Math.abs(P.vy)) * DT / 5));
      for (let k = 0; k < n; k++) { P.x += P.vx * DT / n; P.y += P.vy * DT / n; if (this.collideAir()) { P.dashT = 0; break; } }
      if (!P.g) this.grabRope();
      return;
    }
    const lift = this.inLift();
    P.glide = !!(P.umbrella && this.inp.jump && P.vy > 0 && !sub && !lift);
    if (P.glide) { P.vy = Math.min(P.vy, 150); P.vx += ix * 600 * DT; P.vx = clamp(P.vx, -560, 560); }
    P.vy += (PH.G * (P.vy > 0 && !lift && !sub ? PH.FALLG : 1) * (this.cheats.moon ? 0.45 : 1) - (lift ? PH.LIFT : 0) - PH.G * 1.35 * sub) * DT;
    // water: it holds you up (you float at the surface), and drags at you
    if (sub > 0) {
      P.vx *= Math.pow(ix ? 0.45 : 0.2, DT * sub); P.vy *= Math.pow(0.03, DT * sub);
      if (sub > 0.6) { P.vx = clamp(P.vx, -380, 380); P.vy = clamp(P.vy, -560, 440); }
    }
    // splashes going in and coming out
    if (sub > 0 && this.wetT <= 0 && Math.abs(P.vy) > 120) this.emit('splash', { x: P.x, y: wet.s, v: Math.abs(P.vy) });
    this.wetT = sub;
    if (lift) { P.vy = Math.max(P.vy, -PH.LIFTV); P.jumping = false; }
    if (P.wall.t > 0 && ix === -P.wall.side && P.vy > PH.WSLIDE) { P.vy = PH.WSLIDE; P.sliding = true; } else P.sliding = false;
    P.vy = Math.min(P.vy, PH.FALL);
    const n = Math.max(1, Math.ceil(Math.max(Math.abs(P.vx), Math.abs(P.vy)) * DT / 5));
    for (let k = 0; k < n; k++) { P.x += P.vx * DT / n; P.y += P.vy * DT / n; if (this.collideAir()) break; }
    if (!P.g) { if (!this.grabRope()) this.tryLedge(ix); }
  }
  collideAir() {
    const P = this.P, inp = this.inp;
    for (let it = 0; it < 3; it++) {
      let best = null, head = false;
      for (const h of P.curl ? [0] : [0, 1]) {
        const cx = P.x, cy = P.y - (h ? PH.HEAD : 0), r = h ? PH.HR : PH.R;
        for (const c of this.contacts(cx, cy, r, -2)) {
          if (c.s.oneway) {
            if (h || P.vy < 0 || c.my > -0.5 || (P.drop > 0 && c.s.i === P.dropSeg)) continue;
            if (c.s.ay + (cx - c.s.ax) * (c.s.by - c.s.ay) / ((c.s.bx - c.s.ax) || 1) - cy < r * 0.45) continue;   // must come down from above
          }
          const depth = r - c.d;
          if (!best || depth > best.depth) { best = Object.assign(c, { depth }); head = !!h; }
        }
      }
      if (!best) return false;
      const c = best;
      P.x += c.mx * c.depth; P.y += c.my * c.depth;
      const vn = P.vx * c.mx + P.vy * c.my;
      if (!head && c.s.ny < -0.45 && c.my < -0.3 && vn <= 0) { this.land(c); return true; }
      if (Math.abs(c.mx) > 0.7 && !c.s.oneway) { P.wall = { side: sgn(c.mx), t: 0.14, v: Math.max(P.wall.t > 0 ? P.wall.v : 0, Math.abs(P.vx)) }; }
      if (vn < 0) { P.vx -= c.mx * vn; P.vy -= c.my * vn; }
      if (c.my > 0.5) P.jumping = false;
    }
    return false;
  }
  land(c) {
    const P = this.P, inp = this.inp, s = c.s;
    const impact = -(P.vx * s.nx + P.vy * s.ny);
    P.g = { seg: s.i, s: clamp(c.u, 0, s.len) }; P.gs = P.vx * s.tx + P.vy * s.ty - s.conv;
    P.mode = inp.down ? (Math.abs(P.gs) >= PH.SLIDE_MIN ? 'slide' : 'crouch') : 'run';
    P.curl = false; P.jumping = false; P.wall.t = 0; P.sliding = false; P.landT = 0; P.lastWall = 0; P.dashes = 1;
    if (impact > 1050) { P.recover = this.perk === 'copper' ? 0 : 0.24 * (1 - 0.35 * this.spring); P.squish = 1; }
    else if (impact > 500) P.squish = 0.5;
    this.emit('land', { x: P.x, y: P.y + PH.R, v: impact });
    this.place(this.frame(P.g));
  }
  // where you can be hurt: one circle, smaller while you are low
  hurtbox() {
    const P = this.P, u = this.upVec(), low = (P.g && P.mode !== 'run') || P.curl;
    return low ? { x: P.x, y: P.y, r: 13 } : { x: P.x + u.x * 14, y: P.y + u.y * 14, r: 21 };
  }
  hurt(dmg, fromX, why) {
    const P = this.P; if (P.inv > 0 || this.state !== 'play' || this.cheats.god) return false;
    if (P.ally) { this.emit('hurt2', { x: P.x, y: P.y }); this.who = 0; this.popP2(); this.who = 2; return true; }
    P.hp -= dmg; this.stats.hits++; P.inv = 1.3; P.rope = null; P.ledge = null; P.mantle = null; P.dashT = 0; P.ropeCD = 0.4;
    const side = sgn(P.x - fromX) || -P.face;
    if (P.g) { P.mode = 'run'; this.leave(side * 340, -520); } else { P.vx = side * 340; P.vy = Math.min(P.vy, -420); }
    P.curl = false; P.jumping = false;
    this.emit('hurt', { x: P.x, y: P.y, why });
    if (P.hp <= 0) { this.state = 'dead'; this.stats.deaths++; this.emit('die', { x: P.x, y: P.y }); }
    return true;
  }
  // back to the last checkpoint with full health (after the scrapped screen)
  respawn() {
    const P = this.P;
    Object.assign(P, { x: this.spawn.x, y: this.spawn.y - PH.R - 1, vx: 0, vy: 0, g: null, gs: 0, mode: 'run', curl: false, hp: P.maxHp, inv: 1.5, ang: 0, jumping: false, jbuf: 0, lastWall: 0, rope: null, ledge: null, mantle: null, dashT: 0, mag: {}, reloadT: {} });
    this.bolts.length = 0; this.state = 'play';
    this.resetPieces();
    if (this.bossReset) this.bossReset();
    if (this.P2 && !P.ally) this.popP2();
    this.emit('respawn');
  }
  // stop dead (walking into a door)
  halt() { const P = this.P; P.gs = 0; P.vx = 0; P.speed = 0; P.brake = false; if (P.g) P.mode = 'run'; }
  resume() { this.state = 'play'; this.doorId = null; this.inp.tap = {}; }
  /* ---------------- shooting ---------------- */
  // a weapon as tuned up at Penny's: each level hits harder and fires faster (blades reach further, rockets blow bigger)
  gunStat(id) {
    const W = WEAPONS[id], lv = (this.gunLv && this.gunLv[id]) || 0; if (!lv) return W;
    return Object.assign({}, W, { dmg: W.dmg * (1 + 0.25 * lv), rate: W.rate * (1 - 0.1 * lv), reload: W.reload && W.reload * (1 - 0.1 * lv), reach: W.reach && W.reach * (1 + 0.08 * lv), rocket: W.rocket && W.rocket * (1 + 0.15 * lv), range: W.range && W.range * (1 + 0.1 * lv) });
  }
  fire(aim) {
    const P = this.P, w = this.gunStat(P.gun);
    P.cool = w.rate + (w.spin ? (1 - (P.spin || 0)) * 0.22 : 0); P.shootT = 0.18; P.lastShot = 0;
    if (w.mag) { P.reloadT[P.gun] = 0; const left = (P.mag[P.gun] ?? w.mag) - 1; P.mag[P.gun] = left; if (left <= 0) this.startReload(P.gun); }
    // from the shoulder out to the muzzle: the game passes in where the drawn gun is (inp.gun); without it, a fixed guess
    const m = this.inp.gun, u = this.upVec(), sx = m ? P.x + m.ox : P.x + u.x * 20, sy = m ? P.y + m.oy : P.y + u.y * 20;
    if (w.melee) return this.swing(w, aim, sx, sy);
    const mx = m ? P.x + m.dx : sx + Math.cos(aim) * 30, my = m ? P.y + m.dy : sy + Math.sin(aim) * 30;
    const block = this.ray(sx, sy, mx, my);
    this.emit('shot', { w: P.gun, x: mx, y: my, a: aim });
    if (block && w.rocket) this.explode(block.x - Math.cos(aim) * 6, block.y - Math.sin(aim) * 6, { rocket: w.rocket, dmg: w.dmg });   // (right up against a wall: it goes off there)
    else if (block) this.emit('spark', { x: block.x, y: block.y, a: aim + Math.PI });
    else if (w.beam) this.beam(w, mx, my, aim);
    else for (let i = 0; i < (w.pellets || 1); i++) {
      const a = aim + (w.pellets ? (i / (w.pellets - 1) - 0.5) * 2 * w.spread + (this.rnd() - 0.5) * 0.06 : (this.rnd() - 0.5) * 2 * w.spread), sp = w.speed * (w.pellets ? 0.85 + this.rnd() * 0.3 : 1);
      this.bullets.push({ x: mx, y: my, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, dmg: w.dmg, life: w.life, w: P.gun, px: mx, py: my, ox: mx, oy: my, rocket: w.rocket || 0 });
    }
    if (w.recoil) {
      const cx = Math.cos(aim), cy = Math.sin(aim);
      if (P.g) P.gs -= cx * sgn(this.frame(P.g).tx || 1) * 140;
      else { P.vx -= cx * w.recoil; P.vy -= cy * w.recoil * 0.9; P.vy = Math.max(P.vy, -1050); P.jumping = false; }
    }
  }
  // a mag that runs dry reloads; so does a part-empty one once you have let go of fire for a moment. A reload carries on
  // while the gun is put away, so you can swap and come back to a full cylinder.
  reload(firing) {
    const P = this.P; P.lastShot += DT;
    for (const k in P.reloadT) if (P.reloadT[k] > 0 && (P.reloadT[k] -= DT) <= 0) { P.mag[k] = WEAPONS[k].mag; this.emit('reloaded', { w: k, x: P.x, y: P.y }); }
    const w = WEAPONS[P.gun];
    if (w && w.mag && !firing && P.lastShot > 0.8 && (P.mag[P.gun] ?? w.mag) < w.mag && !(P.reloadT[P.gun] > 0)) this.startReload(P.gun);
  }
  startReload(k) { const P = this.P; P.reloadT[k] = this.gunStat(k).reload; this.emit('reload', { w: k, x: P.x, y: P.y }); }
  // Cinder's moves: the double jump comes back on landing; in the air, DOWN + punch dives, and landing from a dive
  // sends a ring of fire out along the ground (blasts go round shields)
  cinderMoves(inp) {
    const P = this.P;
    if (P.g || P.rope || P.ledge) P.dj = 1;
    if (!P.g && !P.dive && inp.down && inp.fire && P.air > 0.12 && !P.rope && !P.ledge && !P.mantle) { P.dive = true; P.vx *= 0.4; this.emit('dive', { x: P.x, y: P.y }); }
    if (P.dive) {
      if (P.g || P.rope || P.ledge) {
        P.dive = false; P.cool = 0.3;
        for (const f of this.foes) {
          if (f.dead || f.boss) continue; const hc = this.hitC(f), d = Math.hypot(hc.x - P.x, hc.y - P.y);
          if (d < 120 + hc.r) this.shoot(f, { dmg: 3, vx: hc.x - P.x, vy: -1, blast: true }, hc.x, hc.y);
        }
        this.emit('flamestomp', { x: P.x, y: P.y + PH.R, fire: !!P.cinder });
      } else { P.vy = Math.max(P.vy, 1350); P.vx *= Math.pow(0.05, DT); P.jumping = false; }
    }
  }
  // a melee swing: everything within reach and inside the arc in front of you gets hit (the sword also bats away laser bolts)
  swing(w, aim, sx, sy) {
    const P = this.P; P.swingT = Math.min(0.2, w.rate * 0.8);
    this.emit('swing', { w: P.gun, x: sx, y: sy, a: aim, reach: w.reach, arc: w.arc });
    const inArc = (x, y, r) => { const d = Math.hypot(x - sx, y - sy); return d < w.reach + r && Math.abs(angDiff(aim, Math.atan2(y - sy, x - sx))) < w.arc / 2 + Math.min(0.6, r / Math.max(d, 1)); };
    const hit = { dmg: w.dmg, vx: Math.cos(aim), vy: Math.sin(aim), melee: true };
    for (const f of this.foes) {
      if (f.dead) continue;
      const hc = f.boss ? this.bossPick(f, p => inArc(p.x, p.y, p.r)) : f.k === 'mech' ? { x: f.x, y: f.y - 70, r: 56 } : f.k === 'trooper' ? this.hitC(f) : { x: f.x, y: f.y, r: f.r + 4 };
      if (!hc || !inArc(hc.x, hc.y, hc.r)) continue;
      // a mech is only soft from behind: the side you are on is the side you hit
      const hx = f.k === 'mech' ? f.x + sgn(P.x - f.x) * 40 : hc.x - Math.cos(aim) * hc.r * 0.5, hy = hc.y;
      this.shoot(f, f.boss ? Object.assign({}, hit, { part: hc }) : hit, hx, hy);
      // a blade knocks small scrap back a step, so it cannot just walk into you between swings
      if (!f.dead && !f.boss && f.k !== 'mech') {
        if (f.g) { const fr = this.frame(f.g); this.follow(f.g, sgn(f.x - P.x) * sgn(fr.tx || 1) * 34, 0.5, null); const n = this.frame(f.g); f.x = n.px + n.nx * 13; f.y = n.py + n.ny * 13; }
        else { f.x += Math.cos(aim) * 34; f.y += Math.sin(aim) * 34; }
      }
    }
    for (const it of this.items) if (it.k === 'lever' && it.shot && !it.on && inArc(it.x, it.y, 26)) this.pull(it, true);
    for (const it of this.items) if (it.k === 'beacon' && !it.on && inArc(it.x, it.y, 26)) this.lightBeacon(it);
    for (const j of this.junk || []) if (j.life > 0 && inArc(j.x, j.y, j.r)) { j.life = 0; this.emit('kill', { x: j.x, y: j.y, foe: 'junk' }); }
    if (w.deflect) for (const b of this.bolts) if (b.life > 0 && inArc(b.x, b.y, 10)) { b.life = 0; this.emit('spark', { x: b.x, y: b.y, a: aim }); this.emit('deflect', { x: b.x, y: b.y }); }
  }
  // a beam: straight to the first wall, through every enemy (and target) on the way
  beam(w, x0, y0, aim) {
    const ex = x0 + Math.cos(aim) * w.range, ey = y0 + Math.sin(aim) * w.range, wall = this.ray(x0, y0, ex, ey);
    const x1 = wall ? wall.x : ex, y1 = wall ? wall.y : ey, hit = { dmg: w.dmg, vx: Math.cos(aim), vy: Math.sin(aim), beam: true };
    for (const f of this.foes) {
      if (f.dead) continue;
      // (a beam goes through a boss's armour and on into whatever is behind it: every part it crosses, weak ones counting)
      let hc = null, t = null;
      if (f.boss) { for (const p of this.bossParts(f)) { const q = segCircle(x0, y0, x1, y1, p.x, p.y, p.r); if (q !== null && (!hc || (p.weak && !hc.weak) || (p.weak === hc.weak && q < t))) { hc = p; t = q; } } }
      else { hc = this.hitC(f); t = segCircle(x0, y0, x1, y1, hc.x, hc.y, hc.r); }
      if (t !== null && t !== undefined && t !== false) this.shoot(f, f.boss ? Object.assign({}, hit, { part: hc }) : hit, x0 + (x1 - x0) * t, y0 + (y1 - y0) * t);
    }
    for (const it of this.items) if (it.k === 'lever' && it.shot && !it.on && segCircle(x0, y0, x1, y1, it.x, it.y, 26) !== null) this.pull(it, true);
    for (const it of this.items) if (it.k === 'beacon' && !it.on && segCircle(x0, y0, x1, y1, it.x, it.y, 26) !== null) this.lightBeacon(it);
    this.emit('beam', { x0, y0, x1, y1 });
  }
  updShots() {
    const P = this.P;
    for (const b of this.bullets) {
      b.life -= DT; b.px = b.x; b.py = b.y;
      if (b.rocket && b.life <= 0) { this.explode(b.x, b.y, b); continue; }
      const nx = b.x + b.vx * DT, ny = b.y + b.vy * DT;
      const hit = this.ray(b.x, b.y, nx, ny);
      const ex = hit ? hit.x : nx, ey = hit ? hit.y : ny;
      // foes first (whatever is nearer along the line)
      let hf = null, ht = 2, hp = null;
      for (const f of this.foes) {
        if (f.dead) continue;
        for (const hc of f.boss ? this.bossParts(f) : [this.hitC(f)]) {
          const t = segCircle(b.x, b.y, ex, ey, hc.x, hc.y, hc.r + (b.rocket ? 30 : 0));   // (rockets have a proximity fuse)
          if (t !== null && t < ht) { ht = t; hf = f; hp = f.boss ? hc : null; }
        }
      }
      // a boss's eye (or anything else on its surface) sits inside the body circle: a shot heading through one hits it
      if (hp && !hp.surf) { const sp = Math.hypot(b.vx, b.vy) || 1, L = hp.r * 2.2; let bt = 2; for (const q of this.bossParts(hf)) { if (!q.surf) continue; const u = segCircle(b.x, b.y, b.x + b.vx / sp * L, b.y + b.vy / sp * L, q.x, q.y, q.r); if (u !== null && u < bt) { bt = u; hp = q; } } }
      if (hf) { b.life = 0; b.part = hp; const hx = b.x + (ex - b.x) * ht, hy = b.y + (ey - b.y) * ht; if (b.rocket) this.explode(hx, hy, b); else this.shoot(hf, b, hx, hy); continue; }
      let tg = null;
      for (const it of this.items) if ((it.k === 'lever' && it.shot || it.k === 'beacon') && !it.on && segCircle(b.x, b.y, ex, ey, it.x, it.y, 26) !== null) { tg = it; break; }
      if (tg && b.rocket) { b.life = 0; this.explode(tg.x, tg.y, b); continue; }
      if (tg) { b.life = 0; this.emit('spark', { x: tg.x, y: tg.y, a: Math.atan2(-b.vy, -b.vx) }); if (tg.k === 'beacon') this.lightBeacon(tg); else this.pull(tg, true); continue; }
      if (hit) { b.life = 0; if (b.rocket) { this.explode(hit.x - b.vx * DT * 0.5, hit.y - b.vy * DT * 0.5, b); continue; } this.emit('spark', { x: hit.x, y: hit.y, a: Math.atan2(-b.vy, -b.vx) }); continue; }
      if (!b.wet) for (const z of this.waters) {
        const sy = this.waterY(z); if (sy >= Math.max(z.y0, z.y1) - 2 || ex < z.x0 || ex > z.x1) continue;
        if (b.y < sy && ny >= sy) { const k = (sy - b.y) / (ny - b.y || 1); b.wet = true; b.life = Math.min(b.life, 0.18); this.emit('splash', { x: b.x + (nx - b.x) * k, y: sy, v: 240, shot: true }); break; }
        if (b.y > sy && b.y < Math.max(z.y0, z.y1) && b.x > z.x0 && b.x < z.x1) { b.wet = true; b.life = Math.min(b.life, 0.18); break; }
      }
      if (b.wet) { b.vx *= 0.86; b.vy *= 0.86; }
      b.x = nx; b.y = ny;
    }
    this.bullets = this.bullets.filter(b => b.life > 0);
    const hb = this.hurtbox();
    for (const b of this.bolts) {
      b.life -= DT; b.px = b.x; b.py = b.y;
      const nx = b.x + b.vx * DT, ny = b.y + b.vy * DT;
      const hit = this.ray(b.x, b.y, nx, ny);
      if (segCircle(b.x, b.y, nx, ny, hb.x, hb.y, hb.r + 3) !== null && this.state === 'play') { b.life = 0; this.hurt(1, b.x, b.snow ? 'snowball' : b.feather ? 'feather' : b.bullet ? 'sheriff' : 'laser'); continue; }
      if (hit) { b.life = 0; this.emit('zap', { x: hit.x, y: hit.y }); continue; }
      b.x = nx; b.y = ny;
    }
    this.bolts = this.bolts.filter(b => b.life > 0);
  }
  shoot(f, b, hx, hy) {
    if (f.boss) return this.bossShot(f, b, hx, hy);
    if (f.k === 'mech') {
      // armoured from the front: only the power core on its back takes damage
      if (sgn(hx - f.x) !== -f.face) { this.emit('ping', { x: hx, y: hy, a: Math.atan2(-b.vy, -b.vx) }); return; }
    }
    // a riot shield takes shots from the front until it breaks
    if (f.k === 'trooper' && f.shield > 0 && !b.melee && !b.beam && !b.blast && sgn(b.vx) === -f.face) {
      f.shield -= b.dmg; f.aw = Math.max(f.aw || 0, 1.25); f.sflash = 0.1;
      if (f.shield <= 0) this.emit('shieldbreak', { x: hx, y: hy, face: f.face }); else this.emit('ping', { x: hx, y: hy, a: Math.atan2(-b.vy, -b.vx) });
      return;
    }
    f.hp -= b.dmg; f.flash = 0.1;
    this.emit('hit', { x: hx, y: hy, foe: f.k, a: Math.atan2(b.vy, b.vx) });
    if (f.hp <= 0) this.kill(f);
  }
  // a rocket going off: everything in the blast takes damage (less at the edge), targets and lanterns in it go off,
  // and you get thrown, but never hurt: that is a rocket jump
  explode(x, y, b) {
    b.life = 0; const R = b.rocket, P = this.P;
    for (const f of this.foes) {
      // (on a boss the blast lands on whichever part it went off nearest: you still have to aim it)
      if (f.dead) continue; let hc = f.boss ? null : f.k === 'trooper' ? this.hitC(f) : { x: f.x, y: f.y - (f.k === 'mech' ? 60 : 0), r: f.k === 'mech' ? 56 : f.r };
      if (f.boss) for (const p of this.bossParts(f)) if (!hc || Math.hypot(p.x - x, p.y - y) - p.r < Math.hypot(hc.x - x, hc.y - y) - hc.r) hc = p;
      if (!hc) continue; const d = Math.hypot(hc.x - x, hc.y - y); if (d > R + hc.r) continue;
      const k = 1 - Math.max(0, d - hc.r) / R, hit = { dmg: b.dmg * (0.4 + 0.6 * k), vx: hc.x - x, vy: hc.y - y, part: f.boss ? hc : null, blast: true };
      // (a blast gets round a mech's armour: hit it on its soft side)
      this.shoot(f, hit, f.k === 'mech' ? f.x - f.face * 40 : hc.x, hc.y);
    }
    for (const it of this.items) { if (Math.hypot(it.x - x, it.y - y) > R) continue; if (it.k === 'lever' && it.shot && !it.on) this.pull(it, true); if (it.k === 'beacon' && !it.on) this.lightBeacon(it); }
    for (const j of this.junk || []) if (j.life > 0 && Math.hypot(j.x - x, j.y - y) < R) { j.life = 0; this.emit('kill', { x: j.x, y: j.y, foe: 'junk' }); }
    const dx = P.x - x, dy = P.y - y, d = Math.hypot(dx, dy);
    if (d < R * 1.15) { const k = 1 - d / (R * 1.15), nx = dx / (d || 1), ny = dy / (d || 1); if (P.g) { P.mode = 'run'; this.leave(P.vx, P.vy); } P.rope = null;
      P.vx += nx * 700 * k; P.vy = Math.min(P.vy, 0) + Math.min(ny, -0.35) * 1050 * (0.4 + k); P.jumping = false; P.air = 0; }
    this.emit('boom', { x, y, r: R });
  }
  kill(f, how) {
    if (f.dead) return; f.dead = true; this.stats.kills++;
    this.emit('kill', { x: f.x, y: f.y - (f.k === 'mech' ? 50 : f.k === 'trooper' ? 36 : 0), foe: f.k, how, arm: f.arm });
    // scrap pays: a few gears pop out
    const n = f.k === 'mech' ? 10 : f.k === 'trooper' ? 4 : f.k === 'drone' ? 3 : 2;
    for (let i = 0; i < n; i++) this.items.push({ k: 'gear', x: f.x + (i - (n - 1) / 2) * 22, y: f.y - (f.k === 'mech' ? 90 : 30) - (i % 2) * 18, got: false, ph: i, drop: true });
  }
  // where a foe can be hit: a circle (a mech's is its chassis, a trooper's its body; the rest are round anyway)
  hitC(f) { return f.k === 'mech' ? { x: f.x, y: f.y - 55, r: 56 } : f.k === 'trooper' ? { x: f.x, y: f.y - 36, r: 26 } : { x: f.x, y: f.y, r: f.r + 3 }; }
  /* ---------------- foes ---------------- */
  mkFoe(d) {
    const f = Object.assign({ hp: 2, r: 15, dead: false, flash: 0, t: 0, hx: d.x, hy: d.y, ph: (d.x * 0.01) % 6 }, d);
    if (d.k === 'beetle') { f.hp = 2; f.r = 15; f.dir = -1; f.g = this.attach(d.x, d.y); }
    if (d.k === 'drone') { f.hp = 3; f.r = 17; f.st = 'idle'; f.cd = 0.5 + (d.x % 7) / 7; f.aim = Math.PI / 2; f.shots = 0; }
    if (d.k === 'hopper') { f.hp = 2; f.r = 16; f.st = 'sit'; f.tt = 0.8 + (d.x % 5) / 10; f.vx = 0; f.vy = 0; f.face = -1; const b = this.below(d.x, d.y, 800); if (b) f.y = b.y - 16; }
    if (d.k === 'turret') { f.hp = 4; f.r = 20; f.st = 'idle'; f.cd = 1 + (d.x % 5) / 5; f.aim = Math.PI; const b = this.below(d.x, d.y, 800); if (b) f.y = b.y - 20; f.gy = f.y + 20; }
    if (d.k === 'roller') { f.hp = 3; f.r = 18; f.dir = -1; f.spin = 0; f.g = this.attach(d.x, d.y); }
    if (d.k === 'bumper') { f.hp = 99; f.r = 30; f.vx = d.vx || 220; f.range = d.range || 300; f.hx = d.x; }
    if (d.k === 'swooper') { f.hp = 2; f.r = 16; f.st = 'hang'; f.tt = 0; f.vx = 0; f.vy = 0; }
    if (d.boss) this.bossInit(f);
    if (d.k === 'trooper') { const A = TROOP[d.arm]; f.hp = A.hp; f.r = 20; f.shield = A.shield || 0; f.dir = -1; f.face = -1; f.st = 'idle'; f.cd = 0.6 + (d.x % 5) / 10; f.tt = 0; f.aim = Math.PI; f.shots = 0; f.fl = 0; f.sflash = 0; f.walk = 0; f.g = this.attach(d.x, d.y); }
    if (d.k === 'mech') { f.hp = 8; f.r = 40; f.st = 'walk'; f.face = d.face || -1; f.behind = 0; f.tt = 0; f.g = this.attach(d.x, d.y); f.bx = f.x; f.by = f.y; f.swing = 0; }
    if (f.g) { const fr = this.frame(f.g); f.x = fr.px; f.y = fr.py; f.nx = fr.nx; f.ny = fr.ny; }
    return f;
  }
  attach(x, y) { const b = this.below(x, y, 800); return b ? { seg: b.seg, s: b.s } : null; }
  /* ---------------- awareness ----------------
     Foes notice you by sight (in front of them, in range, nothing in the way) and by sound (landings, shots, swings,
     running flat out). Crouch-walking (hold DOWN, go slow) is silent and gets you seen much later. f.aw: 0 calm,
     over 0.3 suspicious (it looks toward where it last noticed you), 1 or more alerted (it calls its friends and attacks).
     They calm down again slowly once they lose you. */
  sneaking() { const P = this.P; return !!(P.g && P.mode === 'crouch'); }
  makeNoise(ev0) {
    const P = this.P; let r = 0;
    for (let i = ev0; i < this.ev.length; i++) { const e = this.ev[i]; if (e.p2) continue; const k = e.k;
      r = Math.max(r, k === 'land' ? Math.min(700, (e.v || 0) * 0.45) : k === 'shot' || k === 'beam' ? 720 : k === 'swing' ? 260 : k === 'kill' ? 520 : k === 'walljump' ? 300 : k === 'splash' ? 420 : k === 'clang' ? 500 : 0); }
    if (!this.sneaking() && (P.speed || 0) > 560) r = Math.max(r, (140 + (P.speed - 560) * 0.4) * (this.wx && this.wx.rain ? 0.6 : 1));
    this.noise = { x: P.x, y: P.y, r: Math.max(r, (this.noise ? this.noise.r : 0) - 3000 * DT) };
  }
  perceive(f) {
    const P = this.P, K = SENSE[f.k]; if (!K || this.state !== 'play') return;
    if (f.aw === undefined) { f.aw = 0; f.aware = 'calm'; f.lx = f.x; f.ly = f.y; }
    if (f.flash > 0.05 && f.aw < 1) f.aw = 1.25;                       // being hit is quite a giveaway
    const dx = P.x - f.x, dy = P.y - 20 - f.y, d = Math.hypot(dx, dy), sneak = this.sneaking();
    const range = K.range * this.seen * (sneak ? 0.42 : 1) * (f.aw > 0.3 ? 1.35 : 1);
    let see = 0;
    if (d < range) {
      // in front? (bats, hoppers and drones look all round; a turret looks along its barrel; beetles, mechs and troopers the way they walk)
      const face = f.k === 'mech' || f.k === 'trooper' ? f.face : f.k === 'beetle' || f.k === 'roller' ? (f.wdir || f.dir || 1) : 0;
      const front = face ? sgn(dx) === face || Math.abs(dx) < 50 : f.k === 'turret' ? Math.cos(angDiff(f.aim, Math.atan2(dy, dx))) > (f.aw > 0.3 ? -0.2 : 0.55) : true;
      if (front && !this.ray(f.x, f.y - 12, P.x, P.y - 20)) see = 1 - d / range;
    }
    const N = this.noise, heard = !!N && N.r > 0 && Math.hypot(N.x - f.x, N.y - f.y) < N.r * K.ears;
    if (see > 0) { f.aw = Math.min(1.4, f.aw + DT * (0.9 + 4 * see) * (f.aw > 0.3 ? 1.6 : 1) * (K.wits || 1)); f.lx = P.x; f.ly = P.y; f.lost = 0; }
    else if (heard) { f.aw = Math.max(f.aw, Math.min(f.aw >= 1 ? 1.4 : 0.85, f.aw + 0.5)); f.lx = N.x; f.ly = N.y; }
    else { f.lost = (f.lost || 0) + DT; f.aw = Math.max(0, f.aw - DT * (f.aw >= 1 ? (f.lost > 2.5 ? 0.35 : 0) : 0.3)); }
    const st = f.aw >= 1 ? 'alert' : f.aw > 0.3 ? 'sus' : 'calm';
    if (st !== f.aware) {
      if (st === 'alert') {
        this.emit('alert', { x: f.x, y: f.y - (f.k === 'mech' ? 150 : 30), k: f.k });
        // and it shouts: anyone close by is on their guard too
        for (const g of this.foes) if (g !== f && !g.dead && !g.boss && Math.hypot(g.x - f.x, g.y - f.y) < 520 && (g.aw || 0) < 0.8) { g.aw = 0.85; g.lx = P.x; g.ly = P.y; }
      } else if (st === 'sus' && f.aware === 'calm') this.emit('sus', { x: f.x, y: f.y - (f.k === 'mech' ? 150 : 30) });
      f.aware = st;
    }
  }
  updFoes() {
    const P = this.P, hb = this.hurtbox();
    for (const f of this.foes) {
      if (f.dead) continue;
      f.t += DT; f.flash -= DT;
      if (!f.boss && (Math.abs(f.x - P.x) > 1500 || Math.abs(f.y - P.y) > 1100)) continue;   // asleep until you are near
      if (!f.boss) this.perceive(f);
      if (f.k === 'beetle') this.beetle(f, hb);
      else if (f.k === 'drone') this.drone(f, hb);
      else if (f.k === 'hopper') this.hopper(f, hb);
      else if (f.k === 'turret') this.turret(f, hb);
      else if (f.k === 'roller') this.roller(f, hb);
      else if (f.k === 'swooper') this.swooper(f, hb);
      else if (f.k === 'mech') this.mech(f, hb);
      else if (f.k === 'trooper') this.trooper(f, hb);
      else if (f.k === 'bumper') this.bumper(f, hb);
      else if (f.boss) this.bossStep(f, hb);
    }
  }
  // a stomp: you come down on top of it
  stomps(f, top) {
    const P = this.P;
    return !P.g && P.vy > 40 && P.y < top;
  }
  bounce(hard) { const P = this.P; P.vy = -(this.inp.jump ? (hard || 860) : 620); P.jumping = !!this.inp.jump; P.lastJumpT = 0; this.emit('bounce', { x: P.x, y: P.y + PH.R, face: P.face, vy: P.vy }); }
  beetle(f, hb) {
    const P = this.P;
    if (f.g) {
      const fr0 = this.frame(f.g), tx = sgn(fr0.tx) || 1, aw = f.aw || 0;
      let sp = 70, leash = f.range;
      if (aw >= 1) { const want = sgn(f.lx - f.x) * tx; if (want) f.dir = want; sp = 175; leash = f.range * 2.2 + 120; }   // charge
      else if (aw > 0.3) { sp = 0; const want = sgn(f.lx - f.x) * tx; if (want) f.dir = want; }                         // stop, turn, look
      const r = sp ? this.follow(f.g, f.dir * sp * DT, 0.5, null) : null;
      const fr = this.frame(f.g);
      if (r || (Math.abs(fr.px - f.hx) > leash && sgn(fr.px - f.hx) === sgn(f.dir * fr.tx))) f.dir = -f.dir;
      f.x = fr.px + fr.nx * 13; f.y = fr.py + fr.ny * 13; f.nx = fr.nx; f.ny = fr.ny; f.wdir = sgn(f.dir * fr.tx) || 1;
    }
    if (this.state !== 'play') return;
    if (Math.hypot(hb.x - f.x, hb.y - f.y) < hb.r + f.r) {
      if (P.g && P.mode === 'slide' && Math.abs(P.gs) > 150) { this.kill(f, 'slide'); if (!P.g) this.bounce(); }
      else if (this.stomps(f, f.y - 4)) { this.kill(f, 'stomp'); this.bounce(); }
      else this.hurt(1, f.x, 'beetle');
    }
  }
  drone(f, hb) {
    const P = this.P, dx = P.x - f.x, dy = P.y - f.y, d = Math.hypot(dx, dy);
    // hover around home, drifting a little toward you
    const lean = (f.aw || 0) >= 1 ? clamp(dx * 0.25, -160, 160) : (f.aw || 0) > 0.3 ? clamp((f.lx - f.x) * 0.3, -180, 180) : 0;
    const tx = f.hx + Math.sin(f.t * 0.9 + f.ph) * 50 + lean, ty = f.hy + Math.sin(f.t * 1.7 + f.ph) * 16;
    f.x += (tx - f.x) * Math.min(1, DT * 1.6); f.y += (ty - f.y) * Math.min(1, DT * 1.6);
    f.cd -= DT;
    const want = Math.atan2(P.y - 8 - f.y, P.x - f.x);
    if (f.st === 'idle') {
      const look = (f.aw || 0) > 0.3 ? Math.atan2(f.ly - f.y, f.lx - f.x) : Math.PI / 2 + Math.sin(f.t) * 0.6;
      f.aim += angDiff(f.aim, look) * Math.min(1, DT * 3);
      if (f.cd <= 0 && (f.aw || 0) >= 1 && d < 760 && this.state === 'play' && !this.ray(f.x, f.y, P.x, P.y)) { f.st = 'track'; f.tt = 1.05; this.emit('track', { x: f.x, y: f.y }); }
    } else if (f.st === 'track') {
      f.aim += angDiff(f.aim, want) * Math.min(1, DT * 7); f.tt -= DT;
      if (f.tt <= 0) { f.st = 'lock'; f.tt = 0.38; }
      if (d > 900 || (f.aw || 0) < 0.9) { f.st = 'idle'; f.cd = 0.6; }
    } else if (f.st === 'lock') {
      f.tt -= DT; if (f.tt <= 0) { f.st = 'fire'; f.shots = 3; f.tt = 0; }
    } else if (f.st === 'fire') {
      f.tt -= DT;
      if (f.tt <= 0) {
        f.tt = 0.09; f.shots--;
        const cx = Math.cos(f.aim), cy = Math.sin(f.aim);
        this.bolts.push({ x: f.x + cx * 22, y: f.y + cy * 22, vx: cx * 1050, vy: cy * 1050, life: 1.1, px: f.x, py: f.y });
        this.emit('laser', { x: f.x, y: f.y, a: f.aim });
        if (f.shots <= 0) { f.st = 'idle'; f.cd = 1.4; }
      }
    }
    if (this.state !== 'play') return;
    if (Math.hypot(hb.x - f.x, hb.y - f.y) < hb.r + f.r) {
      if (this.stomps(f, f.y)) { this.kill(f, 'stomp'); this.bounce(); }
      else this.hurt(1, f.x, 'drone');
    }
  }
  // the hopper: sits, crouches, then leaps at you in an arc. Stomp it, shoot it, chop it.
  hopper(f, hb) {
    const P = this.P;
    if (f.st === 'sit') {
      f.face = sgn(P.x - f.x) || f.face;
      if ((f.aw || 0) > 0.6 && Math.abs(P.x - f.x) < 700) f.tt -= DT;
      if (f.tt <= 0) { f.st = 'crouch'; f.tt = 0.3; }
    } else if (f.st === 'crouch') {
      if ((f.tt -= DT) <= 0) { f.st = 'air'; f.vx = clamp((((f.aw || 0) >= 1 ? P.x : f.lx) - f.x) * 1.1, -320, 320); f.vy = -760; this.emit('hop', { x: f.x, y: f.y }); }
    } else {
      f.vy += PH.G * DT; f.x += f.vx * DT; f.y += f.vy * DT;
      const wall = this.ray(f.x, f.y, f.x + sgn(f.vx) * (f.r + 2), f.y); if (wall) { f.vx = -f.vx * 0.4; f.x += f.vx * DT * 2; }
      const b = f.vy > 0 && this.below(f.x, f.y - 30, 50);
      if (b && f.y + f.r >= b.y) { f.y = b.y - f.r; f.st = 'sit'; f.tt = 0.9 + this.rnd() * 0.6; f.vx = 0; f.vy = 0; }
      if (f.y > this.L.bottom) { f.dead = true; return; }
    }
    if (this.state !== 'play') return;
    if (Math.hypot(hb.x - f.x, hb.y - f.y) < hb.r + f.r) {
      if (this.stomps(f, f.y)) { this.kill(f, 'stomp'); this.bounce(); }
      else if (P.g && P.mode === 'slide' && Math.abs(P.gs) > 150 && f.st === 'sit') this.kill(f, 'slide');
      else this.hurt(1, f.x, 'hopper');
    }
  }
  // the turret: wakes when you are in sight, tracks you, locks, fires one bolt. Contact hurts.
  turret(f, hb) {
    const P = this.P, d = Math.hypot(P.x - f.x, P.y - f.y), want = Math.atan2(P.y - 14 - (f.y - 10), P.x - f.x);
    f.cd -= DT;
    const sight = (f.aw || 0) >= 1 && d < 860 && this.state === 'play' && !this.ray(f.x, f.y - 26, P.x, P.y - 14), sus = (f.aw || 0) > 0.3;
    if (f.st === 'idle') { f.aim += angDiff(f.aim, sight ? want : sus ? Math.atan2(f.ly - 14 - (f.y - 10), f.lx - f.x) : -Math.PI / 2 + Math.sin(f.t * 0.8) * 1.1) * Math.min(1, DT * 3); if (sight && f.cd <= 0) { f.st = 'track'; f.tt = 0.8; this.emit('track', { x: f.x, y: f.y }); } }
    else if (f.st === 'track') { f.aim += angDiff(f.aim, want) * Math.min(1, DT * 6); if ((f.tt -= DT) <= 0) { f.st = 'lock'; f.tt = 0.35; } }
    else if (f.st === 'lock') {
      if ((f.tt -= DT) <= 0) {
        const cx = Math.cos(f.aim), cy = Math.sin(f.aim), mx = f.x + cx * 30, my = f.y - 10 + cy * 30;
        this.bolts.push({ x: mx, y: my, vx: cx * 950, vy: cy * 950, life: 1.2, px: mx, py: my }); this.emit('laser', { x: f.x, y: f.y, a: f.aim });
        f.st = 'idle'; f.cd = 1.5;
      }
    }
    if (this.state !== 'play') return;
    if (Math.hypot(hb.x - f.x, hb.y - f.y) < hb.r + f.r) this.hurt(1, f.x, 'turret');
  }
  // the roller: a spiked wheel. Patrols fast; any touch hurts, from above too.
  roller(f, hb) {
    if (f.g) {
      const al = (f.aw || 0) >= 1, fr0 = this.frame(f.g); if (al) { const want = sgn(this.P.x - f.x) * (sgn(fr0.tx) || 1); if (want) f.dir = want; }
      const r = this.follow(f.g, f.dir * (al ? 280 : 170) * DT, 0.5, null), fr = this.frame(f.g);
      if (r || (Math.abs(fr.px - f.hx) > f.range * (al ? 2 : 1) && sgn(fr.px - f.hx) === sgn(f.dir * fr.tx))) f.dir = -f.dir;
      f.wdir = sgn(f.dir * fr.tx) || 1;
      f.x = fr.px + fr.nx * 18; f.y = fr.py + fr.ny * 18; f.spin += f.dir * 170 * DT / 18;
    }
    if (this.state !== 'play') return;
    if (Math.hypot(hb.x - f.x, hb.y - f.y) < hb.r + f.r) this.hurt(1, f.x, 'roller');
  }
  // the swooper: hangs until you pass under, then dives through where you were and flaps back up
  swooper(f, hb) {
    const P = this.P;
    if (f.st === 'hang') {
      f.x += (f.hx - f.x) * Math.min(1, DT * 3); f.y += (f.hy + Math.sin(f.t * 2 + f.ph) * 8 - f.y) * Math.min(1, DT * 3);
      if ((f.aw || 0) >= 0.7 && Math.abs(P.x - f.x) < 420 && P.y > f.y + 60 && P.y - f.y < 560 && this.state === 'play') { f.st = 'warn'; f.tt = 0.35; this.emit('track', { x: f.x, y: f.y }); }
    } else if (f.st === 'warn') {
      if ((f.tt -= DT) <= 0) { const a = Math.atan2(P.y - f.y, P.x - f.x); f.vx = Math.cos(a) * 640; f.vy = Math.sin(a) * 640; f.st = 'dive'; f.tt = 1.1; }
    } else if (f.st === 'dive') {
      f.vy -= 900 * DT; f.x += f.vx * DT; f.y += f.vy * DT; f.tt -= DT;
      if (f.tt <= 0 || this.ray(f.x, f.y, f.x + f.vx * DT * 3, f.y + f.vy * DT * 3)) { f.st = 'back'; }
    } else { f.x += (f.hx - f.x) * Math.min(1, DT * 2); f.y += (f.hy - f.y) * Math.min(1, DT * 2); if (Math.hypot(f.hx - f.x, f.hy - f.y) < 10) { f.st = 'hang'; } }
    if (this.state !== 'play') return;
    if (Math.hypot(hb.x - f.x, hb.y - f.y) < hb.r + f.r) {
      if (this.stomps(f, f.y)) { this.kill(f, 'stomp'); this.bounce(); }
      else this.hurt(1, f.x, 'swooper');
    }
  }
  mech(f, hb) {
    const P = this.P, dx = P.x - f.x;
    if (f.st === 'turn') { f.tt -= DT; if (f.tt <= 0) { f.face = -f.face; f.st = 'walk'; f.behind = 0; } }
    else {
      if (sgn(dx) === -f.face && Math.abs(dx) < 800 && this.state === 'play' && (f.aw || 0) > 0.5) { f.behind += DT; if (f.behind > 1.15) { f.st = 'turn'; f.tt = 0.75; this.emit('mturn', { x: f.x, y: f.y }); } } else f.behind = 0;
      if (f.g && (f.aw || 0) >= 1 && sgn(dx) === f.face && Math.abs(dx) > 190 && Math.abs(dx) < 800) {
        const fr0 = this.frame(f.g);
        const r = this.follow(f.g, f.face * sgn(fr0.tx || 1) * 42 * DT, 0.3, null);
        if (r) { /* stuck at an edge: just stand there */ }
      }
    }
    if (f.g) { const fr = this.frame(f.g); f.x = fr.px; f.y = fr.py; }
    // the wrecking ball swings in front, low enough to clip you unless you slide
    f.swing += DT * 2.3;
    const th = Math.sin(f.swing) * 0.95, px = f.x + f.face * 120, py = f.y - 150;
    f.bx = px + Math.sin(th) * 88; f.by = py + Math.cos(th) * 88; f.px = px; f.py = py;
    if (this.state !== 'play') return;
    if (Math.hypot(hb.x - f.bx, hb.y - f.by) < hb.r + 20) this.hurt(1, f.bx, 'ball');
    // the chassis rides high on hydraulic legs: bounce off the top, get hurt by the rest, slide underneath
    const bx0 = f.x - 52, bx1 = f.x + 52, by0 = f.y - 112, by1 = f.y - 48;
    const nx = clamp(hb.x, bx0, bx1), ny = clamp(hb.y, by0, by1);
    if (Math.hypot(hb.x - nx, hb.y - ny) < hb.r) {
      if (!P.g && P.vy > 0 && P.y < by0 + 10) { this.bounce(980); P.vy = Math.min(P.vy, -760); this.emit('clang', { x: P.x, y: by0 }); }
      else this.hurt(1, f.x, 'mech');
    }
  }
  // a scrap trooper: patrols like a beetle until it spots you, then turns to face you, keeps to the distance it likes,
  // lines up (the warning) and fires. Stomp it from above; slide through the light ones; a shield only covers the front.
  trooper(f, hb) {
    const P = this.P, A = TROOP[f.arm], aw = f.aw || 0, dx = P.x - f.x, play = this.state === 'play';
    f.fl -= DT; f.sflash -= DT;
    if (f.g) {
      const fr0 = this.frame(f.g), tx = sgn(fr0.tx) || 1; let move = 0;
      if (aw >= 1) {
        // turning round takes a moment (long for one lugging a shield): get behind it and you have time
        if (sgn(dx) && sgn(dx) !== f.face && f.st !== 'fire') { f.behind = (f.behind || 0) + DT; if (f.behind > A.turn) { f.face = sgn(dx); f.behind = 0; f.st = 'idle'; } } else f.behind = 0;
        const d = Math.abs(dx), far = Math.abs(f.x - f.hx) > f.range * 2.5 + 200 && sgn(f.x - f.hx) === f.face;
        if (f.st === 'idle' && !far) move = d > A.keep + 60 ? f.face * (A.rush || A.walk * 1.5) : d < A.keep - 80 && !A.rush ? -f.face * A.walk : 0;
      } else if (aw > 0.3) f.face = sgn(f.lx - f.x) || f.face;
      else {
        move = (sgn(f.dir * tx) || 1) * A.walk;
        if (Math.abs(fr0.px - f.hx) > f.range && sgn(fr0.px - f.hx) === sgn(move)) { f.dir = -f.dir; move = -move; }
        f.face = sgn(move) || f.face;
      }
      if (move) { const r = this.follow(f.g, sgn(move) * tx * Math.abs(move) * DT, 0.5, null); if (r) { f.dir = -f.dir; if (aw < 1) f.face = -f.face; } f.walk += Math.abs(move) * DT; }
      const fr = this.frame(f.g); f.x = fr.px; f.y = fr.py;
    }
    // the gun: from the shoulder toward you
    const sx = f.x + f.face * 6, sy = f.y - 46, want = Math.atan2(P.y - 30 - sy, P.x - sx), d = Math.hypot(P.x - sx, P.y - 30 - sy);
    const clear = () => play && d < A.reach && sgn(dx) === f.face && !this.ray(sx, sy, P.x, P.y - 30);
    if (f.st === 'idle') {
      f.aim += angDiff(f.aim, aw > 0.3 ? want : f.face > 0 ? 0.15 : Math.PI - 0.15) * Math.min(1, DT * 4);
      f.cd -= DT;
      if (aw >= 1 && f.cd <= 0 && clear()) { f.st = 'aim'; f.tt = A.aimT; this.emit('track', { x: f.x, y: f.y - 46 }); }
    } else if (f.st === 'aim') {
      f.aim += angDiff(f.aim, want) * Math.min(1, DT * (A.sight ? 4 : 8)); f.tt -= DT;
      if (aw < 0.9 || !clear()) { f.st = 'idle'; f.cd = 0.5; }
      else if (f.tt <= 0) { f.st = 'fire'; f.shots = A.shots; f.tt = 0; }
    } else if (f.st === 'fire') {
      if ((f.tt -= DT) <= 0) {
        f.tt = A.gap || 0; f.shots--; f.fl = 0.07;
        const mx = sx + Math.cos(f.aim) * 30, my = sy + Math.sin(f.aim) * 30;
        for (let i = 0; i < (A.pellets || 1); i++) {
          const a = f.aim + (A.pellets ? (i / (A.pellets - 1) - 0.5) * A.spread : (this.rnd() - 0.5) * 2 * A.spread);
          this.bolts.push({ x: mx, y: my, vx: Math.cos(a) * A.speed, vy: Math.sin(a) * A.speed, life: A.life, px: mx, py: my, troop: f.arm });
        }
        this.emit('laser', { x: mx, y: my, a: f.aim, troop: f.arm });
        if (f.shots <= 0) { f.st = 'idle'; f.cd = A.cd + this.rnd() * 0.4; }
      }
    }
    if (!play) return;
    const hc = this.hitC(f);
    if (Math.hypot(hb.x - hc.x, hb.y - hc.y) < hb.r + hc.r - 4) {
      if (this.stomps(f, f.y - 62)) { f.hp -= 2; f.flash = 0.1; this.emit('hit', { x: f.x, y: f.y - 70, foe: f.k, a: Math.PI / 2 }); if (f.hp <= 0) this.kill(f, 'stomp'); else f.aw = 1.25; this.bounce(); }
      else if (P.g && P.mode === 'slide' && Math.abs(P.gs) > 150 && (f.arm === 'gun' || f.arm === 'rifle')) this.kill(f, 'slide');
      else this.hurt(1, f.x, 'trooper');
    }
  }
  /* ---------------- the weather ----------------
     In a thunderstorm, every so often lightning picks a spot on the ground near you (a little ahead, where you are
     heading), crackles there for a moment as a warning, then strikes: it hurts you if you are standing on the spot and
     blows up any foe there. Anything solid overhead takes the bolt instead, so ducking under a roof keeps you safe. Never
     in the town, and never in a boss fight. */
  weatherStep() {
    const W = this.wx; if (!W || !W.storm || W.hub || this.boss || this.state !== 'play') return;
    const S = this.strike;
    if (S) { if ((S.t -= DT) <= 0) { this.strike = null; this.boltAt(S.x, S.y); } return; }
    if (this.strikeCD === undefined) this.strikeCD = 5 + this.rnd() * 4;
    if ((this.strikeCD -= DT) > 0) return;
    this.strikeCD = (6 + this.rnd() * 7) / W.storm;
    const P = this.P, x = P.x + clamp(P.vx || 0, -900, 900) * 0.8 + (this.rnd() - 0.5) * 420;
    const b = this.below(x, P.y - 600, 1500); if (!b) return;
    if (this.ray(x, b.y - 1500, x, b.y - 8)) return;      // sheltered: something overhead
    this.strike = { x, y: b.y, t: 1.1 }; this.emit('strikewarn', { x, y: b.y, t: 1.1 });
  }
  boltAt(x, y) {
    const P = this.P; this.emit('strike', { x, y });
    if (Math.abs(P.x - x) < 52 && P.y > y - 220 && P.y < y + 30) this.hurt(1, x, 'lightning');
    for (const f of this.foes) {
      if (f.dead || f.boss) continue; const hc = this.hitC(f);
      if (Math.abs(hc.x - x) < 80 && hc.y > y - 260 && hc.y < y + 40) this.shoot(f, { dmg: 4, vx: 0, vy: 1, blast: true }, hc.x, hc.y);
    }
  }
  /* ---------------- the world: pickups, hazards, checkpoints, the door ---------------- */
  // how far a thing is from your body: a line from your feet up to the top of your head (you pick things up with all of you)
  bodyDist(x, y) {
    const P = this.P, u = this.upVec(), ax = P.x - u.x * 14, ay = P.y - u.y * 14, bx = P.x + u.x * 64, by = P.y + u.y * 64;
    const vx = bx - ax, vy = by - ay, k = clamp(((x - ax) * vx + (y - ay) * vy) / (vx * vx + vy * vy), 0, 1);
    return Math.hypot(x - ax - vx * k, y - ay - vy * k);
  }
  /* ---------------- set pieces: zip lines, barrel cannons, the runaway boulder, rising lava, ambushes, the umbrella,
     bumper cars, sandboards ---------------- */
  // (the level's set pieces live in its geometry, which is shared between runs: start them all fresh)
  resetPieces() {
    for (const z of this.L.zones) { if (z.k === 'boulder') { z.on = false; z.done = false; } if (z.k === 'ambush') { z.left = z.n; z.cd = 0.6; } }
    for (const h of this.L.haz) if (h.rise) { h.y = h.y0; h.on = false; }
    const P = this.P; P.zip = null; P.cannon = null;
  }
  setPieces(P, tap) {
    if (!this.piecesReady) { this.piecesReady = true; this.resetPieces(); }
    const Z = this.L.zones, inz = z => P.x > z.x0 && P.x < z.x1 && P.y > z.y0 && P.y < z.y1;
    // the umbrella: in its stretch, hold JUMP while falling and you float down; warm air lifts you
    P.umbrella = Z.some(z => z.k === 'glide' && inz(z));
    if (P.umbrella && P.glide) for (const z of Z) if (z.k === 'updraft' && inz(z)) P.vy = Math.max(P.vy - 3400 * DT, -560);
    // the zip line: jump up and catch the wire, and it whizzes you down; JUMP lets go (with a little hop)
    if (P.zip) {
      const z = P.zip, dx = z.ex - z.ax, dy = z.ey - z.ay, L = Math.hypot(dx, dy); z.v = Math.min(1300, (z.v || 300) + 1000 * DT); P.zipU += z.v * DT / L;
      const u = Math.min(1, P.zipU); P.x = z.ax + dx * u; P.y = z.ay + dy * u + 48; P.g = null; P.vx = dx / L * z.v; P.vy = dy / L * z.v; P.jumping = false;
      if (tap.jump || u >= 1) { P.zip = null; P.zipCD = 0.5; P.vy = Math.min(P.vy, 0) - 560; this.emit('zipoff', { x: P.x, y: P.y - 48 }); }
    } else {
      P.zipCD = (P.zipCD || 0) - DT;
      if (P.zipCD <= 0 && !P.g) for (const z of Z) { if (z.k !== 'zip') continue;
        const dx = z.ex - z.ax, dy = z.ey - z.ay, hx = P.x, hy = P.y - 48, u = clamp(((hx - z.ax) * dx + (hy - z.ay) * dy) / (dx * dx + dy * dy), 0, 0.92);
        if (Math.hypot(z.ax + dx * u - hx, z.ay + dy * u - hy) < 36) { P.zip = z; P.zipU = u; z.v = Math.max(350, Math.abs(P.vx)); this.emit('zipon', { x: hx, y: hy }); break; } }
    }
    // barrel cannons: jump in, it swings to and fro, JUMP fires you out
    if (P.cannon) {
      const c = P.cannon; c.a = c.a0 + (c.a1 - c.a0) * (0.5 + 0.5 * Math.sin((this.t - c.t0) * c.spd - Math.PI / 2));
      P.x = c.x; P.y = c.y; P.vx = P.vy = 0; P.g = null; P.jumping = false;
      if (tap.jump && this.t - c.t0 > 0.2) { P.cannon = null; P.cannonCD = 0.2; P.vx = P.blastVx = Math.cos(c.a) * c.pow; P.vy = Math.sin(c.a) * c.pow; P.blastT = 2; P.blastX = P.x; this.emit('cannon', { x: c.x + Math.cos(c.a) * 40, y: c.y + Math.sin(c.a) * 40, a: c.a }); }
    } else {
      // (a shot from a cannon flies a true arc: no air drag till you land or hit something)
      if (P.blastT > 0) { P.blastT -= DT; if (P.g || Math.abs(P.x - P.blastX) < Math.abs(P.blastVx) * DT * 0.3) P.blastT = 0; else P.vx = P.blastVx; P.blastX = P.x; }
      P.cannonCD = (P.cannonCD || 0) - DT;
      if (P.cannonCD <= 0) for (const z of Z) if (z.k === 'cannon' && Math.hypot(P.x - z.x, P.y - z.y) < 70) { P.cannon = z; z.t0 = this.t; z.a = z.a0; this.emit('cannonin', { x: z.x, y: z.y }); break; }
    }
    // the runaway boulder: it starts rolling when you pass its trigger, and smashes at the end of its run
    for (const z of Z) {
      if (z.k !== 'boulder') continue;
      const D = z.dir || 1;
      if (!z.on && !z.done && (P.x - z.ax) * D > 200 && Math.abs(P.y - z.yt) < 500) { z.on = true; z.bx = z.ax - D * 300; z.by = z.yt - z.r; z.v = 250; z.rot = 0; this.emit('rumble', { x: z.bx, y: z.yt }); }
      if (!z.on) continue;
      z.v = Math.min(z.vmax, z.v + 420 * DT); z.bx += D * z.v * DT; z.rot += D * z.v * DT / z.r;
      const h = this.ray(z.bx, z.by - 120, z.bx, z.by + 700); if (h) z.by = h.y - z.r;
      if (Math.hypot(P.x - z.bx, P.y - z.by) < z.r + 18) this.hurt(1, z.bx - D * 50, 'boulder');
      if ((z.bx - z.ex) * D >= 0) { z.on = false; z.done = true; this.emit('crash', { x: z.bx, y: z.by }); this.emit('bouldersmash', { x: z.bx, y: z.by }); }
    }
    // rising lava: once you are in the shaft it starts coming up after you
    for (const h of this.L.haz) if (h.rise) { if (!h.on && P.x > h.x0 + 20 && P.x < h.x1 - 20 && P.y < h.y0 + 40) { h.on = true; this.emit('lavarise', { x: P.x, y: h.y }); } if (h.on) h.y = Math.max(h.ytop, h.y - h.rise * DT); }
    // an ambush on the lift: scrap keeps dropping in until the ride is over
    for (const z of Z) if (z.k === 'ambush' && z.left > 0 && inz(z)) { z.cd -= DT; if (z.cd <= 0) { z.cd = 2.1; z.left--; const side = z.left % 2 ? -1 : 1, f = this.mkFoe({ k: z.left % 3 ? 'swooper' : 'drone', x: P.x + side * 340, y: P.y - 260 }); f.hx = f.x; f.hy = f.y; this.foes.push(f); this.emit('ambush', { x: f.x, y: f.y }); } }
  }
  // a bumper car: drives up and down its arena. Ram it fast and it goes flying (and is scrap); slowly, you both bounce
  bumper(f, hb) {
    const P = this.P;
    if (f.fly) { f.vy += PH.G * DT; f.x += f.vx * DT; f.y += f.vy * DT; f.spin = (f.spin || 0) + DT * 12; if ((f.fly -= DT) <= 0) this.kill(f); return; }
    f.x += f.vx * DT; if (f.x < f.hx - f.range || f.x > f.hx + f.range) { f.vx = -f.vx; f.x = clamp(f.x, f.hx - f.range, f.hx + f.range); }
    if (Math.abs(hb.x - f.x) < hb.r + 34 && Math.abs(hb.y - (f.y - 16)) < hb.r + 26) {
      const side = sgn(f.x - P.x) || 1, v = P.g ? P.gs * sgn(this.frame(P.g).tx || 1) : P.vx;
      if (v * side > 380) { f.fly = 0.9; f.vx = side * Math.max(700, Math.abs(v) * 1.2); f.vy = -620; this.emit('boing', { x: f.x, y: f.y - 20, big: true }); }
      else { if (P.g) P.gs = -side * 420 * sgn(this.frame(P.g).tx || 1); else P.vx = -side * 420; f.vx = side * Math.abs(f.vx); this.emit('boing', { x: (f.x + P.x) / 2, y: f.y - 20 }); }
    }
  }
  world(tap) {
    const P = this.P, hb = this.hurtbox();
    if (this.state !== 'play') return;
    const u = this.upVec(), cx = P.x + u.x * 26, cy = P.y + u.y * 26;
    this.setPieces(P, tap || {});
    // air: in the deep chapters you can only stay under so long (AIR seconds). Surface and it comes back fast; run out
    // and it starts to hurt
    if (this.airOn) {
      const w = this.inWater(), under = !!w && P.y - PH.HEAD > w.s + 4, AIR = 9;
      if (P.air === undefined) P.air = AIR;
      if (under) { P.air = Math.max(0, P.air - DT); if (P.air <= 0 && (P.airHurt = (P.airHurt || 0) - DT) <= 0) { P.airHurt = 1.4; P.inv = 0; this.hurt(1, P.x, 'drown'); } }
      else { if (P.air < AIR * 0.5 && !P.gasped) { P.gasped = true; this.emit('gasp', { x: P.x, y: P.y - 30 }); } P.air = Math.min(AIR, P.air + DT * 5); P.airHurt = 0; if (P.air >= AIR) P.gasped = false; }
    }
    // a ride (a minecart, a lava raft, a roller coaster): in its stretch you are carried along at speed. JUMP the gaps
    const rz = this.L.zones.find(z => z.k === 'ride' && P.x > z.x0 && P.x < z.x1 && P.y > z.y0 && P.y < z.y1);
    if (rz && !P.ride) this.emit('rideon', { x: P.x, y: P.y, kind: rz.kind });
    if (!rz && P.ride) this.emit('rideoff', { x: P.x, y: P.y, kind: P.ride });
    P.ride = rz ? rz.kind : null;
    if (rz && rz.kind === 'board') {
      // a sandboard: downhill builds speed and nothing slows you; off a lip you fly
      const D = rz.dir || 1;
      if (P.g) { const fr = this.frame(P.g), dir = (sgn(fr.tx) || 1) * D; let v = P.gs * dir; v = clamp(v + D * fr.ty * (sgn(fr.tx) || 1) * 2200 * DT, 480, 1600); P.gs = v * dir; } else P.vx = D * Math.max(D * P.vx, 420);
    } else if (rz && rz.kind !== 'bumper') { const D = rz.dir || 1; if (P.g) P.gs = 1150 * D * (sgn(this.frame(P.g).tx) || 1); else P.vx = D * Math.max(D * P.vx, 1050); }
    // Bolt, the helper drone: bobs along behind you, pulls in the gears it flies near, and (level 2) zaps the nearest foe
    const pet = this.up && this.up.pet;
    if (pet) {
      const B = this.pet || (this.pet = { x: P.x - 60, y: P.y - 80, zap: 1 }), tx = P.x - (P.vx >= 0 ? 1 : -1) * 70, ty = P.y - 90 + Math.sin(this.t * 2.4) * 10;
      B.x += (tx - B.x) * Math.min(1, DT * 4); B.y += (ty - B.y) * Math.min(1, DT * 4);
      const R = pet > 1 ? 230 : 160;
      for (const it of this.items) if (!it.got && it.k === 'gear' && !it.hidden && Math.hypot(B.x - it.x, B.y - it.y) < R) { const k = Math.min(1, DT * 6); it.x += (cx - it.x) * k; it.y += (cy - it.y) * k; it.pull = 1; }
      if (pet > 1 && (B.zap -= DT) <= 0) {
        let best = null, bd = 280;
        for (const f of this.foes) { if (f.dead || f.boss) continue; const d = Math.hypot(f.x - B.x, f.y - B.y); if (d < bd) { bd = d; best = f; } }
        if (best) { B.zap = 1.3; this.emit('petzap', { x0: B.x, y0: B.y, x1: best.x, y1: best.y }); this.shoot(best, { dmg: 1, vx: best.x - B.x, vy: best.y - B.y }, best.x, best.y); } else B.zap = 0.3;
      }
    }
    for (const it of this.items) {
      if (it.got) continue;
      const dx = P.x - it.x, dy = P.y - 12 - it.y;
      // gears close by are drawn in to you, faster the closer they get
      if (it.k === 'gear') { const R = this.perk === 'gold' ? 240 : 130, d = Math.hypot(cx - it.x, cy - it.y); if (d < R) { const k = Math.min(1, DT * (4 + (R - d) / 10)); it.x += (cx - it.x) * k; it.y += (cy - it.y) * k; it.pull = 1; } }
      if (it.k === 'gun') {
        if (this.bodyDist(it.x, it.y) > 40) continue;
        it.got = true; P.has[it.w] = true; P.gun = it.w; this.emit('gotgun', { x: it.x, y: it.y, w: it.w });
      } else if (it.k === 'gear' || it.k === 'bp' || it.k === 'oil' || it.k === 'ammo' || it.k === 'relic' || it.k === 'cog') {
        if (this.bodyDist(it.x, it.y) > (it.k === 'gear' ? 30 : 36)) continue;
        if (it.k === 'oil' && P.hp >= P.maxHp) continue;
        it.got = true;
        if (it.k === 'gear') { this.stats.gears++; this.emit('gear', { x: it.x, y: it.y }); }
        if (it.k === 'bp') { this.stats.bp = true; this.emit('bp', { x: it.x, y: it.y }); }
        if (it.k === 'relic') { this.stats.relic = true; this.emit('relic', { x: it.x, y: it.y }); }
        if (it.k === 'cog') { this.stats.cogs |= 1 << (it.ci || 0); this.stats.gears += 25; this.emit('cog', { x: it.x, y: it.y }); }
        if (it.k === 'oil') { P.hp = Math.min(P.maxHp, P.hp + 1); this.emit('oil', { x: it.x, y: it.y }); }
      } else if (it.k === 'cp') {
        if (!it.on && Math.abs(dx) < 40 && dy > -200 && dy < 60) { it.on = true; this.spawn = { x: it.x + 40, y: it.y }; this.emit('cp', { x: it.x, y: it.y }); }
      } else if (it.k === 'spring') {
        it.sq = Math.max(0, (it.sq || 0) - DT * 4);
        if (Math.abs(dx) < 34 && P.y + PH.R > it.y - 26 && P.y + PH.R < it.y + 8 && (P.g || P.vy >= -50)) {
          if (P.g) this.leave(P.vx, 0);
          P.vy = -it.power; P.jumping = false; P.lastJumpT = 0; P.chain = 0; P.mode = 'run'; P.y = it.y - 26 - PH.R; it.sq = 1;
          this.emit('spring', { x: it.x, y: it.y, face: P.face, vy: P.vy });
        }
      } else if (it.k === 'lever') {
        if (it.left > 0) { it.left -= DT; if (it.left <= 0) this.pull(it, false); }
        it.near = !it.shot && Math.abs(dx) < 50 && dy > -110 && dy < 50;
        if (it.near && tap.up && !(it.on && (it.once || it.time))) { if (it.seq) this.seqPull(it); else this.pull(it); }
      } else if (it.k === 'beacon') {
        if (!it.on && this.bodyDist(it.x, it.y) < 44) this.lightBeacon(it);
      } else if (it.k === 'key') {
        if (this.bodyDist(it.x, it.y) > 36) continue;
        it.got = true; this.sw['key:' + it.name] = 1; this.emit('key', { x: it.x, y: it.y, name: it.name });
      } else if (it.k === 'door') {
        if (it.needBoss && !(this.boss && this.boss.dead)) { it.near = false; continue; }
        const at = Math.abs(dx) < 44 && dy > -140 && dy < 40;
        it.near = at;
        if (!at || !(tap.up || (this.inp.up && P.g && !it.id))) continue;
        if (it.id) {
          if (it.locked) { if (tap.up) this.emit('locked', { x: it.x, y: it.y, id: it.id }); continue; }
          this.halt(); this.state = 'door'; this.doorId = it.id; this.emit('enterdoor', { x: it.x, y: it.y, id: it.id }); return;
        }
        this.halt(); this.state = 'won'; this.emit('win', { x: it.x, y: it.y }); return;
      }
    }
    for (const h of this.L.haz) {
      if (h.k === 'molten') {
        if (P.x > h.x0 - 6 && P.x < h.x1 + 6 && P.y + PH.R > h.y && P.y - PH.R < h.y1) {   // (only inside the pool: there may be a storey below it)
          if (this.hurt(1, P.x, 'molten')) { this.emit('sizzle', { x: P.x, y: h.y }); }
          if (P.g) this.leave(0, 0);
          P.vy = -1150; P.vx *= 0.5; P.jumping = false;
        }
      } else if (h.k === 'piston') {
        const s = pistonY(h, this.t);
        if (s.danger && hb.x + hb.r > h.x - h.w / 2 && hb.x - hb.r < h.x + h.w / 2 && hb.y + hb.r > s.y && hb.y - hb.r < s.y + 44) this.hurt(1, P.x + (P.x < h.x ? 30 : -30), 'piston');
      } else if (h.k === 'laser') {
        if (laserOn(h, this.t) > 0 && Math.abs(hb.x - h.x) < hb.r + 4 && hb.y + hb.r > h.y0 && hb.y - hb.r < h.y1) this.hurt(1, h.x, 'laser');
      }
    }
    if (P.y > this.L.bottom + 60 && P.ally) { this.who = 0; this.popP2(); this.who = 2; }
    else if (P.y > this.L.bottom + 60) {
      this.emit('fall', { x: P.x });
      P.inv = 0; if (!this.cheats.god) { P.hp -= 1; this.stats.hits++; }
      if (P.hp <= 0) { this.state = 'dead'; this.stats.deaths++; this.emit('die', { x: P.x, y: P.y }); }
      else { const hp = P.hp; this.respawn(); P.hp = hp; }
    }
  }
}
// piston head: where it is and whether it crushes. Phases: rest up, shake, slam, hold, rise.
function pistonY(h, t) {
  const p = ((t + h.off) % h.period) / h.period, lo = h.yg - 44, hi = h.top;
  if (p < 0.5) return { y: hi, warn: 0, danger: false };
  if (p < 0.66) return { y: hi + Math.sin(p * 300) * 3, warn: (p - 0.5) / 0.16, danger: false };
  if (p < 0.71) { const u = (p - 0.66) / 0.05; return { y: hi + (lo - hi) * u * u, warn: 1, danger: true }; }
  if (p < 0.84) return { y: lo, warn: 0, danger: true, slam: p < 0.73 };
  const u = (p - 0.84) / 0.16; return { y: lo + (hi - lo) * u, warn: 0, danger: false };
}
// laser gate: >0 when on (1 = full), <0 while warming up (-1..0), 0 when off
function laserOn(h, t) {
  const p = (t + h.off) % h.period;
  if (p < h.on) return 1;
  if (p > h.period - 0.45) return -(p - (h.period - 0.45)) / 0.45;
  return 0;
}
function angDiff(a, b) { let d = b - a; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI; return d; }
// where along (x0,y0)-(x1,y1) the line first enters a circle (0..1), or null
function segCircle(x0, y0, x1, y1, cx, cy, r) {
  const dx = x1 - x0, dy = y1 - y0, fx = x0 - cx, fy = y0 - cy, a = dx * dx + dy * dy, b = 2 * (fx * dx + fy * dy), c = fx * fx + fy * fy - r * r;
  if (c <= 0) return 0;
  if (a < 1e-9) return null;
  const disc = b * b - 4 * a * c; if (disc < 0) return null;
  const t = (-b - Math.sqrt(disc)) / (2 * a);
  return t >= 0 && t <= 1 ? t : null;
}

/* ---------------- the level registry (js/levels.js fills it) ---------------- */
const ZONES = [], LEVELS = [];
// from the Scrapyard on, about half the beetles' patrols are walked by scrap troopers instead (and, from the Harbor on,
// where beetles get rare, half the hoppers' spots too): gunners first, riot shields from the Assembly Line, marksmen
// from the Labs, brutes after that. Whatever a level adds by hand with b.trooper() stays as it is.
function arm(b, zi, li) {
  if (zi < 1) return;
  const kinds = TROOP_ARMS.slice(0, Math.min(TROOP_ARMS.length, zi)); let n = 0;
  b.foes.forEach((f, i) => {
    if (!(f.k === 'beetle' || (f.k === 'hopper' && zi >= 6))) return;
    const k = li + n++; if (k % 2) return;
    b.foes[i] = { k: 'trooper', arm: kinds[(k >> 1) % kinds.length], x: f.x, y: f.y, range: f.range || 160 };
  });
}
function zone(meta, levels) {
  const z = Object.assign({ levels: [] }, meta); z.i = ZONES.length; ZONES.push(z);
  for (const l of levels) {
    // (a level can be set somewhere else than its chapter: l.theme)
    const lv = Object.assign({}, l); lv.zone = z.i; lv.theme = l.theme || z.theme; lv.i = LEVELS.length; lv.n = z.levels.length + 1; lv.id = l.id;
    lv.build = () => { const b = new Builder(); b.theme = lv.theme; l.build(b); arm(b, z.i, lv.i); return b.finish(); };
    z.levels.push(lv); LEVELS.push(lv);
  }
}

const HUB = { id: 'hub', name: 'Rusty Town', theme: 'meadow', zone: -1, hub: true, build: null };
function hub(def) { HUB.build = () => { const b = new Builder(); def(b); return b.finish(); }; }
root.RustyPants = { DT, PH, clamp, sgn, mulberry, segCircle, WEAPONS, GUNS, TROOP, UPGRADES, PANTS, LOOKS, Builder, compile, Sim, pistonY, laserOn, angDiff, ZONES, LEVELS, zone, HUB, hub };
})(typeof window !== 'undefined' ? window : globalThis);
