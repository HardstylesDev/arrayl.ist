/* bot.brawl content: stats, weapons, armour, hacks, kits, opponents, tournaments, champions, trash talk.
   Everything a game designer would want to tweak lives here; the rules that use it are in js/core.js.
   Runs in the browser and in node (tools/sim.js). */
(function (root) {
"use strict";

// ---------- the 8 stats. Everything starts at 1; new bots get 20 points, every level up gives 5 more ----------
const STATS = [
  { id: 'power',    name: 'Power',    icon: '💪', desc: 'Melee damage. Unlocks a new axe and hammer every 5 points.' },
  { id: 'accuracy', name: 'Accuracy', icon: '🎯', desc: 'Chance to hit. Unlocks a new spear every 5 points.' },
  { id: 'defense',  name: 'Defense',  icon: '🛡️', desc: 'Makes you harder to hit.' },
  { id: 'speed',    name: 'Speed',    icon: '⚡', desc: 'Dodging, moving further, going first, criticals and aiming guns. Unlocks a new blade and gun every 5 points.' },
  { id: 'hull',     name: 'Hull',     icon: '❤️', desc: 'Maximum health.' },
  { id: 'battery',  name: 'Battery',  icon: '🔋', desc: 'Maximum energy. Every attack and move costs energy.' },
  { id: 'swagger',  name: 'Swagger',  icon: '😎', desc: 'Trash talk damage and energy, cheaper shops, and a happier crowd.' },
  { id: 'firmware', name: 'Firmware', icon: '💾', desc: 'Unlocks hacks (one-use spells) and makes them stronger.' },
];
const START_POINTS = 20, POINTS_PER_LEVEL = 5, MAX_LEVEL = 30, MAX_STAT = 99;

// ---------- weapons: 5 families x 9 tiers. Tier n needs (n - 1) * 5 + 1 in the family's stat ----------
const FAMILIES = {
  blade:  { name: 'Blades', stat: 'speed',    reach: 1, hit: 5,  dmg: 1.0,  names: ['Box Cutter', 'Bread Knife', 'Machete', 'Circular Saw', 'Katana v2', 'Plasma Cutter', 'Laser Sword', 'Photon Edge', 'Quantum Blade'] },
  axe:    { name: 'Axes',   stat: 'power',    reach: 1, hit: -3, dmg: 1.12, names: ['Hatchet', 'Fire Axe', 'Pickaxe', 'Double Axe', 'Chainsaw', 'Plasma Axe', 'Laser Cleaver', 'Ion Axe', 'Singularity Splitter'] },
  hammer: { name: 'Hammers', stat: 'power',   reach: 1, hit: -8, dmg: 1.25, stun: 6, names: ['Monkey Wrench', 'Claw Hammer', 'Pipe Wrench', 'Sledgehammer', 'Jackhammer', 'Piston Maul', 'Hydraulic Press', 'Wrecking Ball', 'Tectonic Hammer'] },
  spear:  { name: 'Spears', stat: 'accuracy', reach: 2, hit: 2,  dmg: 0.92, names: ['Bent Antenna', 'Curtain Rod', 'Harpoon', 'Drill Lance', 'Pneumatic Pike', 'Arc Spear', 'Laser Lance', 'Rail Spike', 'Event Horizon'] },
  ranged: { name: 'Guns',   stat: 'speed',    ranged: true, hit: 0, dmg: 0.78, names: ['Dart Popper', 'Nail Gun', 'Rivet Gun', 'Bolt Thrower', 'Coil Gun', 'Plasma Rifle', 'Rail Gun', 'Ion Cannon', 'Antimatter Launcher'] },
};
const WEAPONS = [];
for (const [fam, F] of Object.entries(FAMILIES)) {
  F.names.forEach((name, i) => {
    const t = i + 1, base = 3 + t * 3.4;
    WEAPONS.push({
      id: `${fam}${t}`, fam, tier: t, name, req: { [F.stat]: (t - 1) * 5 + 1 },
      min: Math.round(base * F.dmg * 0.7), max: Math.round(base * F.dmg * 1.45),
      price: Math.round(12 * Math.pow(t, 2.1) / 5) * 5,
      ammo: F.ranged ? 4 + Math.ceil(t / 2) : 0,
    });
  });
}
// the bare-handed fallback. Never sold
const FISTS = { id: 'fists', fam: 'hammer', tier: 0, name: 'Bare Servos', req: {}, min: 2, max: 5, price: 0, ammo: 0 };

// ---------- armour: 6 slots x 10 materials. Unlocked by level ----------
const SLOTS = [
  { id: 'head',   name: 'Helmet',      w: 1.0 },
  { id: 'chest',  name: 'Chestplate',  w: 1.6 },
  { id: 'arms',   name: 'Pauldrons',   w: 0.9 },
  { id: 'legs',   name: 'Greaves',     w: 1.1 },
  { id: 'feet',   name: 'Boots',       w: 0.7 },
  { id: 'shield', name: 'Shield',      w: 1.3 },
];
const MATERIALS = [
  { name: 'Cardboard',    level: 1,  color: '#c99a5a', dark: '#8f6635' },
  { name: 'Tin',          level: 3,  color: '#c9ced6', dark: '#8b93a1' },
  { name: 'Aluminium',    level: 5,  color: '#e4e8ee', dark: '#a7b0bd' },
  { name: 'Copper',       level: 7,  color: '#e58b4f', dark: '#a85a28' },
  { name: 'Steel',        level: 9,  color: '#8fa3b8', dark: '#5d6f83' },
  { name: 'Chrome',       level: 12, color: '#f2f6ff', dark: '#9aa8c4' },
  { name: 'Titanium',     level: 15, color: '#9bb0c9', dark: '#5f7390' },
  { name: 'Carbon Fibre', level: 18, color: '#4a4a5a', dark: '#24242e' },
  { name: 'Graphene',     level: 22, color: '#2ee6a6', dark: '#13997a' },
  { name: 'Neutronium',   level: 26, color: '#a06bff', dark: '#6a3cc2' },
];
const ARMOUR = [];
MATERIALS.forEach((m, i) => {
  const t = i + 1;
  for (const s of SLOTS) ARMOUR.push({
    id: `${s.id}${t}`, slot: s.id, tier: t, name: `${m.name} ${s.name}`, level: m.level,
    armor: Math.round(5 * Math.pow(t, 1.15) * s.w), def: s.id === 'shield' ? t : 0,
    price: Math.round(6 * Math.pow(t, 2) * s.w / 5) * 5 + 5,
  });
});

// ---------- hacks: cartridges (the spells), used up during a fight but back in your inventory afterwards. Need Firmware to buy, get stronger with it ----------
const HACKS = [
  { id: 'blink',    name: 'Blink',          icon: '✨', fw: 1,  price: 30,  desc: 'Teleport to the far side of the arena.' },
  { id: 'hype',     name: 'Hype Track',     icon: '🎵', fw: 3,  price: 45,  desc: 'The crowd goes wild. Repairs a little health.' },
  { id: 'shock',    name: 'Shockwave',      icon: '💨', fw: 4,  price: 60,  desc: 'Blasts the opponent back across the arena.' },
  { id: 'zap',      name: 'Zap',            icon: '⚡', fw: 5,  price: 50,  desc: 'A bolt of electricity that never misses.' },
  { id: 'repair',   name: 'Self-Repair',    icon: '🔧', fw: 7,  price: 80, desc: 'Repairs a chunk of health.' },
  { id: 'corrode',  name: 'Corrode',        icon: '🧪', fw: 8,  price: 90, desc: 'Melts away 40% of the opponent\'s armour.' },
  { id: 'leech',    name: 'Battery Leech',  icon: '🔌', fw: 9,  price: 80, desc: 'Steals the opponent\'s energy.' },
  { id: 'plasma',   name: 'Plasma Ball',    icon: '🔥', fw: 11, price: 130, desc: 'A big ball of plasma. Hard to dodge.' },
  { id: 'overclock', name: 'Overclock',     icon: '⏩', fw: 12, price: 120, desc: 'Full energy and +20% to hit for 3 turns.' },
  { id: 'rage',     name: 'Rage.exe',       icon: '😡', fw: 14, price: 140, desc: 'Melee hits do 50% more damage for 3 turns.' },
  { id: 'remote',   name: 'Remote Control', icon: '🎮', fw: 16, price: 190, desc: 'The opponent loses their next 2 turns.' },
  { id: 'meltdown', name: 'Meltdown',       icon: '☢️', fw: 20, price: 280, desc: 'The biggest boom money can buy.' },
];
// ---------- kits: used up during a fight, back afterwards. No Firmware needed ----------
const KITS = [
  { id: 'kit',      name: 'Repair Kit',        icon: '🩹', level: 1,  price: 25,  desc: 'Repairs 22% of your health.' },
  { id: 'battery',  name: 'Battery Pack',      icon: '🔋', level: 2,  price: 20,  desc: 'Refills your energy.' },
  { id: 'patch',    name: 'Armour Patch',      icon: '🧰', level: 4,  price: 40,  desc: 'Restores 35% of your armour.' },
  { id: 'bigkit',   name: 'Big Repair Kit',    icon: '💉', level: 9,  price: 90,  desc: 'Repairs 40% of your health.' },
  { id: 'bigpatch', name: 'Full Armour Patch', icon: '🛠️', level: 14, price: 160, desc: 'Restores all of your armour.' },
];
const INVENTORY_SLOTS = 6;
// ---------- weapon mods, installed on your current melee weapon (lost when you replace it) ----------
const MODS = [
  { id: 'shockmod', name: 'Taser Mod',  icon: '⚡', fw: 3,  price: 150, desc: '12% chance a hit stuns, so they skip a turn.' },
  { id: 'flamemod', name: 'Flame Mod',  icon: '🔥', fw: 6,  price: 260, desc: 'Hits set them on fire for 3 turns.' },
  { id: 'leechmod', name: 'Leech Mod',  icon: '🩸', fw: 10, price: 420, desc: 'Repairs you for 25% of the damage you deal.' },
];

// ---------- opponents ----------
// archetypes: how a generated opponent spends its points (weights) and what it buys
const ARCHETYPES = {
  brute:   { name: 'Brute',      w: { power: 4, hull: 3, accuracy: 2, defense: 1, battery: 1.5, speed: 0.5 }, fams: ['axe', 'hammer'], style: 'power' },
  fencer:  { name: 'Fencer',     w: { speed: 4, accuracy: 3, hull: 2, defense: 1.5, battery: 1.5, power: 1 },  fams: ['blade'], style: 'normal' },
  lancer:  { name: 'Lancer',     w: { accuracy: 4, power: 2, hull: 2.5, defense: 2, battery: 1.5 },           fams: ['spear'], style: 'normal' },
  gunner:  { name: 'Gunner',     w: { speed: 4, accuracy: 2.5, hull: 2, battery: 1.5, defense: 1 },           fams: ['blade'], ranged: true, style: 'ranged' },
  talker:  { name: 'Smooth Talker', w: { swagger: 5, hull: 2.5, defense: 1.5, battery: 1, accuracy: 1, power: 1 }, fams: ['blade', 'axe'], style: 'taunt' },
  hacker:  { name: 'Hacker',     w: { firmware: 3.5, hull: 2.5, accuracy: 1.5, speed: 1.5, defense: 1.5, battery: 1 }, fams: ['spear', 'blade'], hacks: true, style: 'hack' },
};
const NAME_A = ['Rusty', 'Clanky', 'Sir', 'Captain', 'Unit', 'Doctor', 'Big', 'Lil', 'Mega', 'Turbo', 'Glitchy', 'Sparky', 'Baron', 'Lady', 'Professor', 'Grumpy', 'Lord', 'Agent', 'Mister', 'Old'];
const NAME_B = ['Toaster', 'Bolt', 'Gearhead', 'Sprocket', 'Widget', 'Servo', 'Rivet', 'Byte', 'Kernel', 'Cog', 'Diode', 'Piston', 'Capacitor', 'Router', 'Blender', 'Vacuum', 'Kettle', 'Printer', 'Modem', 'Fridge', 'Dishwasher', 'Calculator'];
const NAME_C = ['', '', '', ' 9000', ' Mk II', ' v3', ' XL', '.exe', ' Jr.', ' Prime', ' 2.0', ' Pro Max'];

// bosses. Each unlocks at a level; beating all of them unlocks the evil fork, then root
const CHAMPIONS = [
  { id: 'toast',  name: 'The Toastmaster',  level: 5,  arch: 'talker', boost: 0.92, look: { head: 'box', eyes: 'dots', c1: '#d9d9e6', c2: '#ff5fa2', antenna: 0 }, intro: 'Pops up when you least expect it. Talks even more than it toasts.' },
  { id: 'jam',    name: 'Paper Jam',        level: 10, arch: 'gunner', boost: 0.98, look: { head: 'tv', eyes: 'visor', c1: '#f2f2ff', c2: '#3ec1ff', antenna: 1 }, intro: 'An office printer that finally snapped. Fires staples at 400 dpi.' },
  { id: 'over',   name: 'Captain Overflow', level: 15, arch: 'fencer', boost: 1.02, look: { head: 'dome', eyes: 'cyclops', c1: '#3ec1ff', c2: '#ffd23f', antenna: 1 }, intro: 'Fast, precise, and always one index past where you expected.' },
  { id: 'legacy', name: 'Big Legacy',       level: 20, arch: 'brute',  boost: 1.0,  look: { head: 'can', eyes: 'dots', c1: '#8a6a4a', c2: '#ff8a3d', antenna: 0 }, intro: 'Nobody remembers who built it, and nobody dares to switch it off.' },
  { id: 'zero',   name: 'Zero Day',         level: 25, arch: 'hacker', boost: 1.1, look: { head: 'bulb', eyes: 'screen', c1: '#1d1245', c2: '#2ff0c0', antenna: 1 }, intro: 'Knows an exploit for everything. Including you.' },
];
const FORK = { id: 'fork', level: 28, intro: 'Someone forked your code and gave it a bad attitude. It knows every move you know, and a few you don\'t.' };
const ROOT = { id: 'root', name: 'R00T', level: 30, arch: 'brute', look: { head: 'box', eyes: 'visor', c1: '#2a1450', c2: '#ffd23f', antenna: 1 },
  intro: 'The administrator of the whole arena. Every robot in the city answers to it. Time to revoke its permissions.' };

const TOURNAMENTS = [
  { id: 'jamboree', name: 'Junkyard Jamboree', level: 2,  prize: 200,  title: 'Junkyard Jamboree winner' },
  { id: 'silicon',  name: 'Silicon Showdown',  level: 6,  prize: 700,  title: 'Silicon Showdown winner' },
  { id: 'overclock', name: 'Overclock Open',   level: 10, prize: 1600, title: 'Overclock Open winner' },
  { id: 'kernel',   name: 'Kernel Cup',        level: 14, prize: 3000, title: 'Kernel Cup winner' },
  { id: 'firewall', name: 'Firewall Finals',   level: 18, prize: 5000, title: 'Firewall Finals winner' },
  { id: 'mainframe', name: 'Mainframe Masters', level: 22, prize: 8000, title: 'Mainframe Masters winner' },
];

// ---------- trash talk ----------
const TAUNTS = [
  'Your code has no tests!', 'I have seen better logic in a README.', 'git blame says this is your fault.', 'You run on Internet Explorer.',
  'Nice firmware. Did you write it in Comic Sans?', 'Segfault incoming!', 'You are the reason we have code reviews.', 'Your mother was a calculator!',
  'I have more RAM in my left toe.', 'You lag worse than hotel wifi.', 'Did you get your bolts at a yard sale?', 'Error 404: skill not found.',
  'You are deprecated and you know it.', 'I will recycle you into a toaster.', 'Your battery is at 1%, emotionally.', 'Even the printer is laughing at you.',
  'Is that rust or just your personality?', 'You were compiled with warnings.', 'Ctrl+Alt+Defeat.', 'Your dance moves are a memory leak.',
];
const SHRUGS = ['...whatever.', 'I have a firewall for that.', 'Not even a little bit hurt.', 'Blocked and reported.', 'Cool story, bro-bot.'];

root.BotData = { STATS, START_POINTS, POINTS_PER_LEVEL, MAX_LEVEL, MAX_STAT, FAMILIES, WEAPONS, FISTS, SLOTS, MATERIALS, ARMOUR, HACKS, KITS, INVENTORY_SLOTS, MODS,
  ARCHETYPES, NAME_A, NAME_B, NAME_C, CHAMPIONS, FORK, ROOT, TOURNAMENTS, TAUNTS, SHRUGS };
})(typeof window !== 'undefined' ? window : globalThis);
