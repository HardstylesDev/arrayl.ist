/* rusty.pants: achievements, lifetime stats, the unlock toasts and the Stats & Achievements screen.
   It edits no other file: it wraps a few globals (handleEvents, openEnd, playStory) and reads the sim's events (s.ev)
   on their way to the renderer. Its own save lives under its own key.
   Every js/ file is a plain script sharing one top-level scope; index.html loads them in order. */
"use strict";
const ACH_KEY = 'arrayl.ist:rustypants:ach:v1';
const ACH_C0 = () => ({ time: 0, jumps: 0, walljumps: 0, dist: 0, top: 0, kills: 0, stomps: 0, slides: 0, deaths: 0, falls: 0, hurts: 0,
  rockets: 0, rjumps: 0, gears: 0, cogs: 0, bosses: 0, nohits: 0, ropes: 0, grapples: 0, dashes: 0, pods: 0, dunks: 0, lava: 0, poor: 0,
  crits: 0, runes: 0, crystals: 0, swaps: 0, shields: 0, shots: {}, wkills: {}, clears: 0 });
let ACH = { got: {}, f: {}, c: ACH_C0() };
function achLoad() {
  try {
    const o = JSON.parse(localStorage.getItem(ACH_KEY) || 'null');
    if (o && typeof o === 'object') {
      if (o.got && typeof o.got === 'object') ACH.got = o.got;
      if (o.f && typeof o.f === 'object') ACH.f = o.f;
      if (o.c && typeof o.c === 'object') for (const k in ACH.c) if (k in o.c) ACH.c[k] = typeof ACH.c[k] === 'object' ? Object.assign({}, o.c[k]) : (+o.c[k] || 0);
    }
  } catch (e) { /* private mode or a broken save: start fresh */ }
}
let achDirty = false;
function achSave() { achDirty = false; try { localStorage.setItem(ACH_KEY, JSON.stringify(ACH)); } catch (e) { /* storage unavailable */ } }
achLoad();
setInterval(() => { if (achDirty) achSave(); }, 4000);
addEventListener('pagehide', () => achSave());
document.addEventListener('visibilitychange', () => { if (document.hidden && achDirty) achSave(); });

/* ---------------- what counts ---------------- */
const MELEE = ['knife', 'machete', 'sword'];
const achC = ACH.c;
const wk = w => achC.wkills[w] || 0;
const bossLevels = () => LEVELS.filter(l => l.boss);
const bossesBeaten = () => bossLevels().filter(lvDone).length;
const zoneDone = i => { const z = ZONES[i]; return !!z && z.levels.length > 0 && lvDone(z.levels[z.levels.length - 1]); };
const medalCount = m => Object.keys(SAVE.medals).filter(k => SAVE.medals[k] === m).length;
const bits = n => [0, 1, 2, 3, 4, 5].filter(k => n & (1 << k)).length;
const cogsGot = () => Object.keys(SAVE.cogs).reduce((a, k) => a + bits(SAVE.cogs[k] | 0), 0);
// how many golden cogs and blueprints there are: build each level once (not cached on the level, so nothing else changes)
let ACH_TOT = null;
function achTotals() {
  if (ACH_TOT) return ACH_TOT;
  let cogs = 0, bp = 0;
  for (const l of LEVELS) { try { const L = l.geo || (l.build && l.build()); if (!L || !L.items) continue; for (const it of L.items) { if (it.k === 'cog') cogs++; if (it.k === 'bp') bp++; } } catch (e) { /* skip it */ } }
  return (ACH_TOT = { cogs: Math.max(1, cogs), bp: Math.max(1, bp) });
}
// (counted a little after boot, not during it; until then those two goals are out of reach)
const achTot = k => ACH_TOT ? ACH_TOT[k] : Infinity;
setTimeout(() => { try { achTotals(); } catch (e) { /* ignore */ } }, 1500);
const playLevels = () => LEVELS.filter(l => !l.custom && !l.daily && !l.secretOf);
const flag = k => !!ACH.f[k];
const wearingAll = () => { const L = SAVE.look; return L.hat !== 'none' && L.cape !== 'none' && L.trail !== 'none' && L.face !== 'twin'; };

// sec: which group it shows in. goal: a counter to fill (val returns a number); no goal: val returns true once done.
const ACHS = [
  // progress
  { sec: 'Progress', id: 'first', icon: '👖', name: 'Pants On, World Off', desc: 'Finish your first level.', val: () => doneCount() > 0 },
  { sec: 'Progress', id: 'ch1', icon: '🌼', name: 'Daisy Chained', desc: 'Finish chapter 1, Green Valley.', val: () => zoneDone(0) },
  { sec: 'Progress', id: 'ch4', icon: '🏢', name: 'Hostile Takeover', desc: 'Finish chapter 4: fire the CEO.', val: () => zoneDone(3) },
  { sec: 'Progress', id: 'ch8', icon: '☁️', name: 'Cloud Nine', desc: 'Finish chapter 8, the Sky Isles.', val: () => zoneDone(7) },
  { sec: 'Progress', id: 'ch12', icon: '🌋', name: 'Core Values', desc: 'Finish chapter 12, the Molten Core.', val: () => zoneDone(11) },
  { sec: 'Progress', id: 'chall', icon: '🎪', name: 'The Greatest Show', desc: 'Finish every chapter.', goal: () => ZONES.length, val: () => ZONES.filter((z, i) => zoneDone(i)).length },
  { sec: 'Progress', id: 'boss5', icon: '🔩', name: 'Scrap Collector', desc: 'Beat 5 bosses.', goal: () => 5, val: bossesBeaten },
  { sec: 'Progress', id: 'bossall', icon: '👑', name: 'Boss Bounty Hunter', desc: 'Beat every boss.', goal: () => bossLevels().length, val: bossesBeaten },
  { sec: 'Progress', id: 'alllv', icon: '🗺️', name: 'Been There, Rusted That', desc: 'Finish every level.', goal: () => playLevels().length, val: () => playLevels().filter(lvDone).length },
  { sec: 'Progress', id: 'relic1', icon: '🏺', name: 'Finders Keepers', desc: 'Find a relic in a secret room.', val: () => relicCount() > 0 },
  { sec: 'Progress', id: 'relicall', icon: '🏛️', name: 'Curator of Curios', desc: 'Fill the Relic Museum.', goal: () => LEVELS.filter(l => l.room).length, val: () => relicCount() },
  { sec: 'Progress', id: 'cog1', icon: '⭐', name: 'Golden Opportunity', desc: 'Grab a golden cog.', val: () => cogsGot() > 0 },
  { sec: 'Progress', id: 'cogall', icon: '🌟', name: 'Cog-nitive Overload', desc: 'Grab every golden cog.', goal: () => achTot('cogs'), val: cogsGot },
  { sec: 'Progress', id: 'bpall', icon: '📘', name: 'Blueprint Bonanza', desc: 'Find every blueprint.', goal: () => achTot('bp'), val: bpCount },
  { sec: 'Progress', id: 'arsenal', icon: '🧰', name: 'Armed to the Teeth', desc: 'Own every weapon.', goal: () => GUNS.length, val: () => GUNS.filter(w => SAVE.guns[w]).length },
  { sec: 'Progress', id: 'outfit', icon: '🎩', name: 'Dressed to Kill', desc: 'Wear a hat, a face, a cape and a trail all at once.', val: () => wearingAll() },
  // skill
  { sec: 'Skill', id: 'gold1', icon: '🥇', name: 'Solid Gold', desc: 'Earn a gold medal.', val: () => medalCount('gold') > 0 },
  { sec: 'Skill', id: 'gold10', icon: '🏅', name: 'Midas Pants', desc: 'Earn 10 gold medals.', goal: () => 10, val: () => medalCount('gold') },
  { sec: 'Skill', id: 'nodeath', icon: '💪', name: 'Unscrapped', desc: 'Finish a level without falling apart once.', val: () => flag('nodeath') },
  { sec: 'Skill', id: 'flawless', icon: '✨', name: 'Not a Scratch', desc: 'Finish a level without getting hit at all.', val: () => flag('flawless') },
  { sec: 'Skill', id: 'nohit1', icon: '🛡️', name: 'Untouchable', desc: 'Beat any boss without getting hit.', val: () => achC.nohits > 0 },
  { sec: 'Skill', id: 'pacifist', icon: '🕊️', name: 'Conscientious Objector', desc: 'Finish a level with foes in it without scrapping any.', val: () => flag('pacifist') },
  { sec: 'Skill', id: 'vacuum', icon: '🧲', name: 'Gear Vacuum', desc: 'Grab every gear lying around in a level.', val: () => flag('vacuum') },
  { sec: 'Skill', id: 'speed', icon: '💨', name: 'Ludicrous Speed', desc: 'Run at 120 km/h.', goal: () => 120, val: () => Math.floor(achC.top / 10) },
  { sec: 'Skill', id: 'daily', icon: '📅', name: 'Daily Grind', desc: 'Finish a daily climb.', val: () => flag('daily') },
  { sec: 'Skill', id: 'diy', icon: '🔧', name: 'Some Assembly Required', desc: 'Finish a level made in the Workshop.', val: () => flag('custom') },
  // fun
  { sec: 'Just for fun', id: 'rj1', icon: '🚀', name: 'Liftoff', desc: 'Rocket-jump.', val: () => achC.rjumps > 0 },
  { sec: 'Just for fun', id: 'rj100', icon: '🧑‍🚀', name: 'Rocket Man(tle)', desc: 'Rocket-jump 100 times.', goal: () => 100, val: () => achC.rjumps },
  { sec: 'Just for fun', id: 'owl', icon: '🦉', name: 'Night Blindness', desc: 'Blind Nocturna.', val: () => flag('owlblind') },
  { sec: 'Just for fun', id: 'dunk5', icon: '🎯', name: 'Dunk Tank Commander', desc: 'Dunk Ringmaster Rex 5 times.', goal: () => 5, val: () => achC.dunks },
  { sec: 'Just for fun', id: 'pods50', icon: '🍯', name: 'Honey, I Popped the Pods', desc: 'Burst 50 of Queen Bzzz\'s honey pods.', goal: () => 50, val: () => achC.pods },
  { sec: 'Just for fun', id: 'lava10', icon: '🔥', name: 'Well Done', desc: 'Get roasted by molten slag 10 times.', goal: () => 10, val: () => achC.lava },
  { sec: 'Just for fun', id: 'rope200', icon: '🐒', name: 'Swing Shift', desc: 'Grab 200 ropes.', goal: () => 200, val: () => achC.ropes },
  { sec: 'Just for fun', id: 'poor10', icon: '💸', name: 'Window Shopper', desc: 'Try to buy something you can\'t afford from Penny 10 times.', goal: () => 10, val: () => achC.poor },
  { sec: 'Just for fun', id: 'jump1000', icon: '🦘', name: 'Boing Boing Boing', desc: 'Jump 1,000 times.', goal: () => 1000, val: () => achC.jumps },
  { sec: 'Just for fun', id: 'wall250', icon: '🧗', name: 'Off the Wall', desc: 'Wall-jump 250 times.', goal: () => 250, val: () => achC.walljumps },
  { sec: 'Just for fun', id: 'fall25', icon: '🕳️', name: 'Gravity Check', desc: 'Fall into a pit 25 times.', goal: () => 25, val: () => achC.falls },
  { sec: 'Just for fun', id: 'die100', icon: '🪦', name: 'Scrap Happy', desc: 'Fall apart 100 times. It builds character.', goal: () => 100, val: () => achC.deaths },
  { sec: 'Just for fun', id: 'stomp100', icon: '🥾', name: 'Boots of Justice', desc: 'Stomp 100 foes.', goal: () => 100, val: () => achC.stomps },
  { sec: 'Just for fun', id: 'slide25', icon: '🛷', name: 'Slip \'n\' Slay', desc: 'Scrap 25 foes with a slide.', goal: () => 25, val: () => achC.slides },
  { sec: 'Just for fun', id: 'crit100', icon: '🎯', name: 'Critical Thinker', desc: 'Land 100 hits on a boss\'s weak spot.', goal: () => 100, val: () => achC.crits },
  { sec: 'Just for fun', id: 'runes', icon: '🔣', name: 'Rune-ing Order', desc: 'Shoot 30 of the Drowned Idol\'s runes in the right order.', goal: () => 30, val: () => achC.runes },
  { sec: 'Just for fun', id: 'gears', icon: '⚙️', name: 'Gear Head', desc: 'Collect 10,000 gears.', goal: () => 10000, val: () => achC.gears },
  { sec: 'Just for fun', id: 'kill1000', icon: '💥', name: 'Heavy Metal Fan', desc: 'Scrap 1,000 foes.', goal: () => 1000, val: () => achC.kills },
  { sec: 'Just for fun', id: 'marathon', icon: '🏃', name: 'Marathon Pants', desc: 'Run 42 km in total.', goal: () => 42, val: () => Math.floor(achC.dist / 36000) },
  { sec: 'Just for fun', id: 'hour', icon: '⏰', name: 'Rust Never Sleeps', desc: 'Play for an hour.', goal: () => 60, val: () => Math.floor(achC.time / 60) },
  // weapons
  { sec: 'Weapons', id: 'minigun', icon: '🌀', name: 'Spin Doctor', desc: 'Scrap 100 foes with the Minigun.', goal: () => 100, val: () => wk('minigun') },
  { sec: 'Weapons', id: 'melee', icon: '🔪', name: 'Cutting Remarks', desc: 'Scrap 50 foes with a blade.', goal: () => 50, val: () => MELEE.reduce((a, w) => a + wk(w), 0) },
  { sec: 'Weapons', id: 'deagle', icon: '🦅', name: 'Eagle Eye', desc: 'Scrap 50 foes with the Desert Eagle.', goal: () => 50, val: () => wk('deagle') },
  { sec: 'Weapons', id: 'revolver', icon: '🤠', name: 'Fastest Gun in the West', desc: 'Scrap 50 foes with the Six-Shooter.', goal: () => 50, val: () => wk('revolver') },
  { sec: 'Weapons', id: 'repeater', icon: '🐴', name: 'Kicks Like a Mule', desc: 'Scrap 50 foes with the Lever Repeater.', goal: () => 50, val: () => wk('repeater') },
  { sec: 'Weapons', id: 'shotgun', icon: '🌰', name: 'Scatterbrained', desc: 'Scrap 50 foes with the Scattergun.', goal: () => 50, val: () => wk('shotgun') },
  { sec: 'Weapons', id: 'laser', icon: '🔦', name: 'Lasered Focus', desc: 'Scrap 50 foes with the Laser Rifle.', goal: () => 50, val: () => wk('laser') },
  { sec: 'Weapons', id: 'uzi', icon: '🌧️', name: 'Spray and Pray', desc: 'Scrap 100 foes with the Uzi.', goal: () => 100, val: () => wk('uzi') },
  { sec: 'Weapons', id: 'overkill', icon: '🎆', name: 'Overkill', desc: 'Scrap 3 foes with one rocket.', val: () => flag('overkill') },
  { sec: 'Weapons', id: 'riot', icon: '🛡️', name: 'Riot Control', desc: 'Break 10 riot shields.', goal: () => 10, val: () => achC.shields || 0 },
  { sec: 'Weapons', id: 'swap500', icon: '🔀', name: 'Indecisive', desc: 'Switch weapons 500 times.', goal: () => 500, val: () => achC.swaps },
];
// one "no-hit" per boss: beat it without a single hit
const NOHIT_NAME = { mower: 'Keep Off the Grass', magnet: 'Repelled', press: 'Unpressed', ceo: 'Golden Parachute', harvester: 'Reaped Nothing', yeti: 'Cool Under Pressure',
  kraken: 'Out of Reach', stormblimp: 'Calm Before the Storm', drill: 'Boring!', owl: 'Night Owl', knight: 'Shining Armour', golem: 'Not Even Warm',
  idol: 'Idol Hands', bee: 'Unstung Hero', angler: 'Off the Hook', ghost: 'No Boo-boos', ring: 'No Clowning Around' };
for (const lv of bossLevels()) ACHS.push({ sec: 'Boss no-hits', id: 'nohit_' + lv.id, icon: '🛡️', name: NOHIT_NAME[lv.boss] || `${lv.name}? Missed!`, desc: `Beat ${lv.name} without getting hit.`, val: () => flag('nohit_' + lv.id) });

/* ---------------- unlocking + the toasts ---------------- */
const TOASTS = [];
let toastOn = false;
function achUnlock(a, quiet) {
  if (ACH.got[a.id]) return;
  ACH.got[a.id] = Date.now(); achSave();
  if (!quiet) { TOASTS.push(a); if (!toastOn) nextToast(); }
}
function nextToast() {
  const a = TOASTS.shift(); if (!a) { toastOn = false; return; }
  toastOn = true;
  let box = $('#achToast');
  if (!box) { box = document.createElement('div'); box.id = 'achToast'; box.setAttribute('aria-hidden', 'true'); document.body.appendChild(box); }
  box.innerHTML = `<i>${a.icon}</i><div><small>Achievement unlocked</small><b></b></div>`; box.querySelector('b').textContent = a.name;
  box.classList.remove('on'); void box.offsetWidth; box.classList.add('on');
  try { if (typeof SFX !== 'undefined' && SFX.buy) SFX.buy(); } catch (e) { /* no sound */ }
  try { say(`Achievement unlocked: ${a.name}`); } catch (e) { /* no screen reader line */ }
  setTimeout(() => { box.classList.remove('on'); setTimeout(nextToast, 420); }, 3200);
}
function achProgress(a) {
  let v = 0, g = a.goal ? a.goal() : 1;
  try { v = a.val(); } catch (e) { v = 0; }
  if (!a.goal) v = v ? 1 : 0;
  return { v: +v || 0, g, done: (+v || 0) >= g };
}
let achLastCheck = 0;
function achCheck(quiet) {
  achLastCheck = performance.now();
  for (const a of ACHS) if (!ACH.got[a.id] && achProgress(a).done) achUnlock(a, quiet);
}
// the save-based ones (wardrobe, relics, shop) change outside levels: look now and then
setInterval(() => { if (typeof SAVE !== 'undefined' && SAVE.v) achCheck(false); }, 2500);
setTimeout(() => achCheck(true), 0);   // runs after boot(): what an old save has already earned unlocks without fanfare

/* ---------------- reading the sim's events ---------------- */
const ACH_SIM = new WeakMap();   // per run of a level: { hits }
const achCheat = () => { try { return cheating(); } catch (e) { return false; } };
let achT = 0;
const BLAST_KIN = new Set(['kill', 'hit', 'bosshit', 'ping', 'spark', 'clang', 'lever', 'beacon', 'solved', 'crystalhit', 'crystalbreak', 'podhit', 'podpop', 'shieldhit', 'zap']);
function achEvents(s) {
  if (!s || !s.ev || G.demo) return;
  let run = ACH_SIM.get(s); if (!run) { run = { hits: 0, x: s.P.x, y: s.P.y }; ACH_SIM.set(s, run); }
  const P = s.P, now = performance.now(), dt = now - achT; achT = now;
  if (dt > 0 && dt < 200) achC.time += dt / 1000;
  const moved = Math.hypot(P.x - run.x, P.y - run.y); if (moved < 200 && s.state === 'play') achC.dist += moved; run.x = P.x; run.y = P.y;
  const gsp = P.g ? Math.abs(P.gs || 0) : 0; if (gsp > achC.top && s.state === 'play') achC.top = gsp;   // (running speed: a long fall does not count)
  const boss = G.level && G.level.boss, ev = s.ev;
  let any = false;
  for (let i = 0; i < ev.length; i++) {
    const e = ev[i]; any = true;
    switch (e.k) {
      case 'jump': achC.jumps++; break;
      case 'walljump': achC.walljumps++; break;
      case 'grab': achC.ropes++; break;
      case 'grapple': achC.grapples++; break;
      case 'dash': achC.dashes++; break;
      case 'swap': achC.swaps++; break;
      case 'shieldbreak': achC.shields = (achC.shields || 0) + 1; break;
      case 'hurt': run.hits++; achC.hurts++; if (e.why === 'molten') achC.lava++; break;
      case 'fall': run.hits++; achC.falls++; break;
      case 'die': achC.deaths++; break;
      case 'gear': achC.gears++; break;
      case 'cog': achC.cogs++; achC.gears += 25; break;
      case 'shot': case 'swing': if (e.w) { achC.shots[e.w] = (achC.shots[e.w] || 0) + 1; if (e.k === 'shot' && WEAPONS[e.w] && WEAPONS[e.w].rocket) achC.rockets++; } break;
      case 'kill':
        if (e.foe === 'junk') break;
        achC.kills++;
        if (e.how === 'stomp') achC.stomps++;
        else if (e.how === 'slide') achC.slides++;
        else if (P.gun) achC.wkills[P.gun] = (achC.wkills[P.gun] || 0) + 1;
        break;
      case 'boom': {
        if (e.r >= 120 && Math.hypot(P.x - e.x, P.y - e.y) < e.r * 1.2) achC.rjumps++;   // (a rocket's blast; falling rocks are smaller)
        let n = 0; for (let j = i - 1; j >= 0 && BLAST_KIN.has(ev[j].k); j--) if (ev[j].k === 'kill' && ev[j].foe !== 'junk') n++;
        if (n >= 3) ACH.f.overkill = 1;
        break;
      }
      case 'bosshit': if (e.crit) achC.crits++; break;
      case 'runeok': achC.runes++; break;
      case 'crystalbreak': achC.crystals++; break;
      case 'podpop': achC.pods++; break;
      case 'dunk': achC.dunks++; break;
      case 'blind': if (boss === 'owl' || (s.boss && s.boss.k === 'owl')) ACH.f.owlblind = 1; break;
      case 'bossdown':
        achC.bosses++;
        if (run.hits === 0 && !achCheat() && G.level && G.level.boss) { achC.nohits++; ACH.f['nohit_' + G.level.id] = 1; }
        break;
    }
  }
  if (any) achDirty = true;
  if (any && performance.now() - achLastCheck > 250) achCheck(false);
}
// the renderer eats s.ev every frame: look at it first
const _achHandleEvents = handleEvents;
handleEvents = function (s) { try { achEvents(s); } catch (e) { /* never break the game */ } return _achHandleEvents.apply(this, arguments); };

// a level cleared: the end-of-level ones
const _achOpenEnd = openEnd;
openEnd = function () {
  try {
    const s = G.sim, lv = G.level, st = s && s.stats, run = s && ACH_SIM.get(s);
    if (s && lv && st && !G.parent) {
      achC.clears++;
      if (lv.daily) ACH.f.daily = 1;
      else if (lv.custom) ACH.f.custom = 1;
      if (!achCheat() && !lv.custom) {
        if (!st.deaths) ACH.f.nodeath = 1;
        if (run && run.hits === 0) ACH.f.flawless = 1;
        if (!lv.boss && st.foes > 0 && st.kills === 0) ACH.f.pacifist = 1;
        const gs = s.items.filter(it => it.k === 'gear' && !it.drop);
        if (!lv.boss && gs.length >= 10 && gs.every(it => it.got)) ACH.f.vacuum = 1;
      }
      achDirty = true;
    }
  } catch (e) { /* never break the game */ }
  const r = _achOpenEnd.apply(this, arguments);
  try { achCheck(false); achSave(); } catch (e) { /* ignore */ }
  return r;
};
// Penny's "you can't afford that" scene
const _achPlayStory = playStory;
playStory = function (id) {
  if (id === 'poor') { achC.poor++; achDirty = true; setTimeout(() => achCheck(false), 0); }
  return _achPlayStory.apply(this, arguments);
};

/* ---------------- the Stats & Achievements screen ---------------- */
SCREENS.push('achv');
BACK.achv = '#btnAchBack';
let achFrom = 'title';
function openAchv(from) {
  achCheck(false);
  achFrom = from;
  if (from === 'pause') { G.paused = false; G.mode = 'menu'; }   // (a menu while it is open: Esc and the pad's B come back here, not to the level)
  else G.mode = 'menu';
  hint(''); show('achv'); drawAchv();
  setTimeout(() => $('#btnAchBack').focus({ preventScroll: true }), 30);
}
function closeAchv() {
  if (achFrom === 'pause' && G.sim) { G.mode = 'play'; G.paused = true; show('pause'); $('#btnAchv2').focus(); return; }
  showTitle();
}
function fmtLong(sec) { const h = Math.floor(sec / 3600), m = Math.floor(sec % 3600 / 60); return h ? `${h}h ${m}m` : `${m}m ${Math.floor(sec % 60)}s`; }
const nfmt = n => Math.round(n).toLocaleString('en-US');
function favWeapon(o) { let best = null; for (const w in o) if (WEAPONS[w] && (!best || o[w] > o[best])) best = w; return best ? `${WEAPONS[best].name} (${nfmt(o[best])})` : '—'; }
function drawAchv() {
  const got = ACHS.filter(a => ACH.got[a.id]).length;
  $('#achCount').textContent = `🏆 ${got} / ${ACHS.length}`;
  const box = $('#achWrap'); box.textContent = '';
  const tc = achTotals(), shots = Object.values(achC.shots).reduce((a, b) => a + b, 0);
  const rows = [
    ['⏱', 'Time played', fmtLong(achC.time)], ['🦘', 'Jumps', nfmt(achC.jumps)], ['🧗', 'Wall-jumps', nfmt(achC.walljumps)],
    ['🏃', 'Distance run', (achC.dist / 36000).toFixed(2) + ' km'], ['💨', 'Top running speed', Math.round(achC.top / 10) + ' km/h'],
    ['💥', 'Foes scrapped', nfmt(achC.kills)], ['🥾', 'Stomped', nfmt(achC.stomps)], ['🪦', 'Times scrapped', nfmt(achC.deaths)], ['🕳️', 'Pits fallen into', nfmt(achC.falls)],
    ['🔫', 'Shots fired', nfmt(shots)], ['🚀', 'Rockets fired', nfmt(achC.rockets)], ['🧑‍🚀', 'Rocket jumps', nfmt(achC.rjumps)],
    ['⚙', 'Gears collected', nfmt(achC.gears)], ['⭐', 'Golden cogs', `${cogsGot()} / ${tc.cogs}`], ['📘', 'Blueprints', `${bpCount()} / ${tc.bp}`],
    ['🏺', 'Relics', `${relicCount()} / ${LEVELS.filter(l => l.room).length}`], ['🗺️', 'Levels cleared', `${playLevels().filter(lvDone).length} / ${playLevels().length}`],
    ['👑', 'Bosses beaten', nfmt(achC.bosses)], ['🛡️', 'No-hit boss clears', nfmt(achC.nohits)], ['🥇', 'Gold medals', nfmt(medalCount('gold'))],
    ['🐒', 'Ropes grabbed', nfmt(achC.ropes)], ['🔥', 'Roasted in slag', nfmt(achC.lava)], ['💸', 'Penny said no', nfmt(achC.poor)],
    ['❤️', 'Favourite weapon (shots)', favWeapon(achC.shots)], ['☠️', 'Deadliest weapon (kills)', favWeapon(achC.wkills)],
  ];
  const st = document.createElement('section'); st.className = 'achstats';
  st.innerHTML = `<h3 class="shoph">Lifetime stats</h3><div class="achrows"></div>`;
  const rb = st.querySelector('.achrows');
  for (const [ic, k, v] of rows) { const r = document.createElement('div'); r.className = 'achrow'; r.innerHTML = `<i>${ic}</i><span></span><b></b>`; r.querySelector('span').textContent = k; r.querySelector('b').textContent = v; rb.appendChild(r); }
  box.appendChild(st);
  const secs = [...new Set(ACHS.map(a => a.sec))];
  for (const sec of secs) {
    const list = ACHS.filter(a => a.sec === sec), n = list.filter(a => ACH.got[a.id]).length;
    const h = document.createElement('h3'); h.className = 'shoph'; h.innerHTML = `${sec} <small>${n} / ${list.length}</small>`; box.appendChild(h);
    const grid = document.createElement('div'); grid.className = 'achgrid'; box.appendChild(grid);
    for (const a of list) {
      const p = achProgress(a), on = !!ACH.got[a.id];
      const c = document.createElement('div'); c.className = 'achcard' + (on ? ' got' : '');
      c.innerHTML = `<i class="achic">${a.icon}</i><div class="achtx"><b></b><small></small>${on ? `<em>✓ ${new Date(ACH.got[a.id]).toLocaleDateString()}</em>` : a.goal ? `<div class="achbar"><span style="width:${Math.min(100, 100 * p.v / p.g).toFixed(1)}%"></span></div><em class="achn">${nfmt(Math.min(p.v, p.g))} / ${nfmt(p.g)}</em>` : ''}</div>`;
      c.querySelector('b').textContent = a.name; c.querySelector('small').textContent = a.desc;
      grid.appendChild(c);
    }
  }
}
$('#btnAchBack').onclick = () => { SFX.click(); closeAchv(); };
$('#btnAchv').onclick = () => { auInit(); SFX.click(); openAchv('title'); };
$('#btnAchv2').onclick = () => { SFX.click(); openAchv('pause'); };
