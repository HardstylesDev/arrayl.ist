/* rusty.pants: shared helpers, the save and the preferences.
   Every js/ file is a plain script sharing one top-level scope; index.html loads them in order. */
"use strict";
const { DT, PH, clamp, sgn, WEAPONS, GUNS, UPGRADES, PANTS, LOOKS, Sim, pistonY, laserOn, angDiff, ZONES, LEVELS, HUB, BOSSES } = RustyPants;
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
const COARSE = typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches;
const rand = (a, b) => a + Math.random() * (b - a);
const pick = a => a[(Math.random() * a.length) | 0];

/* =====================================================================
   SAVE: every game on arrayl.ist shares the domain's storage, so this one owns ONE key
   ===================================================================== */
const SAVE_KEY = 'arrayl.ist:rustypants:save:v1';
const PREF0 = { vol: 0.8, music: true, shake: true, motion: 'full', quality: COARSE ? 'medium' : 'high', touch: 'auto', assist: true, speedo: true, fps: false, speed: '1', assistMode: false, hard: false, cb: false, keys: null, pad: null, coop: false, ghost: true, mvol: 0.7, tlayout: null, topacity: 1 };
// gears: the wallet. up: upgrade levels. guns: bought. pants: unlocked (copper always). wear: the pants you have on.
// bp: blueprints found, done: levels finished, best: { time, gears } - all keyed by level id (gv1, sy2, ...).
// seen: cutscenes watched. v3 since progress is keyed by id.
// look: the hair, hat and colours you have on; owned: the hair styles and hats bought (the free ones are always yours).
const fresh = () => ({ v: 3, seen: {}, gears: 0, up: { oil: 0, spring: 0, wd40: 0, dash: 0, grapple: 0 }, guns: { knife: true }, pants: { copper: true }, wear: 'copper',
  look: { hair: 'flame', hat: 'none', cape: 'none', face: 'twin', trail: 'none', hairCol: 'white', eyes: 'cyan', tints: {} }, owned: { hair: {}, hat: {}, cape: {}, face: {}, trail: {} }, gunLv: {}, cheats: { known: {}, on: {} },
  bp: {}, done: {}, best: {}, tips: {}, relics: {}, medals: {}, nohit: {}, chal: {}, cogs: {}, rush: null, daily: {}, made: [], juke: { mode: 'town', song: 'town', list: [], look: 'song', doorTheme: 'meadow' }, sound: true, prefs: {}, stats: { gears: 0, kills: 0, deaths: 0, runs: 0 } });
let SAVE = fresh();
function loadGame() {
  try {
    const o = JSON.parse(localStorage.getItem(SAVE_KEY) || 'null');
    if (o && typeof o === 'object') {
      SAVE.gears = Number.isFinite(o.gears) ? Math.max(0, Math.round(o.gears)) : 0;
      for (const k in UPGRADES) SAVE.up[k] = clamp((o.up && o.up[k]) | 0, 0, UPGRADES[k].max);
      for (const k of GUNS) SAVE.guns[k] = k === 'knife' || !!(o.guns && o.guns[k]);
      for (const k in PANTS) if (o.pants && o.pants[k]) SAVE.pants[k] = true;
      SAVE.wear = PANTS[o.wear] && SAVE.pants[o.wear] ? o.wear : 'copper';
      if (o.gunLv && typeof o.gunLv === 'object') for (const w of GUNS) if (o.gunLv[w]) SAVE.gunLv[w] = clamp(o.gunLv[w] | 0, 0, GUN_LV_MAX);
      if (Array.isArray(o.loadout)) SAVE.loadout = o.loadout.filter(w => SAVE.guns[w]).slice(0, LOAD_MAX);
      for (const k of LOOK_KINDS) for (const id in LOOKS[k]) if (o.owned && o.owned[k] && o.owned[k][id]) SAVE.owned[k][id] = true;
      for (const k of ['bp', 'done', 'best', 'tips', 'stats', 'seen', 'relics', 'medals', 'daily', 'cogs', 'nohit', 'chal']) if (o[k] && typeof o[k] === 'object') SAVE[k] = Object.assign(SAVE[k], o[k]);
      if (o.look) for (const k in SAVE.look) if (LOOKS[k] && LOOKS[k][o.look[k]] && (!SAVE.owned[k] || lookOwned(k, o.look[k]))) SAVE.look[k] = o.look[k];
      if (o.look && o.look.tints && typeof o.look.tints === 'object') for (const key in o.look.tints) { const [k, id] = key.split(':'), c = o.look.tints[key]; if (TINTABLE[k] && TINTABLE[k][id] && /^#[0-9a-f]{6}$/i.test(c)) SAVE.look.tints[key] = c.toLowerCase(); }
      // older saves counted levels by number (v1: 9 levels, v2: 12); move them over to ids
      if (o.v !== 3) {
        const V2 = ['gv1', 'gv2', 'gv3', 'sy1', 'sy2', 'sy3', 'al1', 'al2', 'al3', 'ml1', 'ml2', 'ml3'];
        for (const k of ['bp', 'done', 'best']) { const old = SAVE[k], nu = {}; for (const key in old) { let n = +key; if (!n) continue; if (o.v !== 2) n = n === 1 ? 1 : n + 3; if (V2[n - 1]) nu[V2[n - 1]] = old[key]; } SAVE[k] = nu; }
        if (Object.keys(SAVE.done).length) SAVE.seen.intro = 1;
      }
      if (SAVE.done.gv1) SAVE.guns.pistol = true;    // saves from before the pistol had to be found
      for (const k in CHEATS) { if (o.cheats && o.cheats.known && o.cheats.known[k]) SAVE.cheats.known[k] = 1; if (o.cheats && o.cheats.on && o.cheats.on[k] && SAVE.cheats.known[k]) SAVE.cheats.on[k] = 1; }
      SAVE.sound = o.sound !== false;
      if (o.rush && Number.isFinite(o.rush.time)) SAVE.rush = o.rush;
      if (o.juke && typeof o.juke === 'object') { const J = o.juke; SAVE.juke = { mode: ['town', 'one', 'list'].includes(J.mode) ? J.mode : 'town', song: SONGS[J.song] ? J.song : 'town', list: Array.isArray(J.list) ? [...new Set(J.list.filter(k => SONGS[k]))] : [],
        look: ['town', 'song', 'doors'].includes(J.look) ? J.look : J.theme === false ? 'town' : 'song', doorTheme: THEMES[J.doorTheme] ? J.doorTheme : 'meadow' }; }
      if (Array.isArray(o.made)) SAVE.made = o.made.filter(m => m && typeof m.code === 'string').slice(0, 30);
      if (o.prefs && typeof o.prefs === 'object') SAVE.prefs = o.prefs;
    }
  } catch (e) { /* private mode or a broken save: start fresh */ }
  SAVE.prefs = Object.assign({}, PREF0, SAVE.prefs);
  if (SAVE.prefs.music === false && !('mvol' in (JSON.parse(localStorage.getItem(SAVE_KEY) || '{}').prefs || {}))) SAVE.prefs.mvol = 0;    // the old on/off switch
  if (!Number.isFinite(+SAVE.prefs.mvol)) SAVE.prefs.mvol = PREF0.mvol;
}
const relicCount = () => Object.keys(SAVE.relics).length;
// the locker: you carry at most LOAD_MAX weapons into a level; the rest stay home. Until you pick, it is the pistol and
// the priciest of the rest. New weapons go straight in while there is room.
const LOAD_MAX = 4;
// tune-ups at Penny's: up to three per weapon
const GUN_LV_MAX = 3, gunLvCost = (w, lv) => Math.round(Math.max(140, WEAPONS[w].cost || 0) * 0.55 * (lv + 1) / 10) * 10;
function loadout() {
  const own = GUNS.filter(w => SAVE.guns[w]);
  if (!Array.isArray(SAVE.loadout)) { const best = own.filter(w => w !== 'pistol').sort((a, b) => (WEAPONS[b].cost || 0) - (WEAPONS[a].cost || 0)); SAVE.loadout = (SAVE.guns.pistol ? ['pistol'] : []).concat(best).slice(0, LOAD_MAX); }
  SAVE.loadout = SAVE.loadout.filter(w => SAVE.guns[w]);
  return SAVE.loadout;
}
function carry(w) { const l = loadout(); if (!l.includes(w) && l.length < LOAD_MAX) { l.push(w); return true; } return l.includes(w); }
function carriedGuns() { const o = {}; for (const w of loadout()) o[w] = true; return o; }
const LOOK_KINDS = ['hair', 'hat', 'face', 'cape', 'trail'];
const lookOwned = (k, id) => { const d = LOOKS[k][id]; return d.chal ? !!(SAVE.chal && SAVE.chal[d.chal]) : d.relics ? relicCount() >= d.relics : !d.cost || !!SAVE.owned[k][id]; };
function saveGame() { try { localStorage.setItem(SAVE_KEY, JSON.stringify(SAVE)); } catch (e) { /* storage unavailable */ } }
const PR = () => SAVE.prefs;
const calm = () => PR().motion === 'reduced';
const bpCount = () => LEVELS.filter(l => SAVE.bp[l.id]).length;
const lvDone = lv => !!SAVE.done[lv.id];
const doneCount = () => LEVELS.filter(lvDone).length;
// a chapter opens once the boss of the one before it is beaten; inside it, each level opens the next
// cheat codes: type one into the box in Settings. Toggles stay listed once found; GEARRAIN pays out each time.
// play: it changes the game (no best time is kept for a run with one on)
const CHEATS = {
  god:     { code: 'IRONPANTS',  name: 'Iron Pants', tip: 'Nothing hurts you. Falling still sends you back.', play: true },
  moon:    { code: 'MOONBOOTS',  name: 'Moon Boots', tip: 'Low gravity: huge floaty jumps.', play: true },
  guns:    { code: 'GUNSMITH',   name: 'Gunsmith', tip: 'Every weapon, right away.', play: true },
  turbo:   { code: 'TURBOPANTS', name: 'Turbo Pants', tip: 'Much faster running.', play: true },
  open:    { code: 'OPENSESAME', name: 'Open Sesame', tip: 'Every chapter and level unlocked.' },
  bighead: { code: 'BIGHEAD',    name: 'Big Head', tip: 'Exactly what it says.' },
  reel:    { code: 'POPCORN',    name: 'Popcorn', tip: 'Every cutscene unlocked in the theater, seen or not.' },
  done:    { code: 'HAPPYEND',   name: 'Happy Ending', tip: 'Everything done: every level beaten with a gold medal, every blueprint, relic and golden cog, the whole story seen, and every gun, upgrade, pair of pants and look.', once: true, apply: () => completeAll() },
  gears:   { code: 'GEARRAIN',   name: 'Gear Rain', tip: '+1000 gears.', once: true },
};
const cheatOn = k => !!SAVE.cheats.on[k];
// the story is over once its last scene has played (the Happy Ending cheat counts too)
const storyDone = () => !!(SAVE.seen.finale3 || SAVE.seen.ending3);
// the Happy Ending cheat: the whole game, done
function completeAll() {
  for (const lv of LEVELS) {
    SAVE.done[lv.id] = true; SAVE.bp[lv.id] = true; SAVE.cogs[lv.id] = 7; SAVE.medals[lv.id] = 'gold';
    if (!SAVE.best[lv.id]) SAVE.best[lv.id] = { time: lv.par || 60, gears: 0 };
    if (lv.room) SAVE.relics[lv.id] = true; if (lv.boss) SAVE.nohit[lv.id] = true;
  }
  for (const id in STORIES) if (!/^(sleep|movieCard|chromeShop|poor|shop)/.test(id)) SAVE.seen[id] = SAVE.seen[id] || 1;
  if (typeof COMMS !== 'undefined') for (const c of COMMS) SAVE.seen['c:' + c.id] = 1;
  for (const k of GUNS) SAVE.guns[k] = true;
  for (const k in UPGRADES) SAVE.up[k] = UPGRADES[k].max;
  for (const k in PANTS) SAVE.pants[k] = true;
  for (const kind in LOOKS) for (const id in LOOKS[kind]) if (SAVE.owned[kind]) SAVE.owned[kind][id] = true;
}
const chapterOpen = z => cheatOn('open') || z.i === 0 || lvDone(ZONES[z.i - 1].levels[ZONES[z.i - 1].levels.length - 1]);
const lvOpen = lv => { const z = ZONES[lv.zone], k = z.levels.indexOf(lv); return chapterOpen(z) && (cheatOn('open') || k === 0 || lvDone(z.levels[k - 1])); };
const zoneOf = lv => ZONES[lv.zone];
const fmtT = t => `${Math.floor(t / 60)}:${('0' + Math.floor(t % 60)).slice(-2)}.${Math.floor((t % 1) * 10)}`;
let srT = 0; function say(text) { const el = $('#sr'); if (!el) return; el.textContent = ''; clearTimeout(srT); srT = setTimeout(() => { el.textContent = text; }, 40); }
const buzz = ms => { if (navigator.vibrate && !(navigator.userActivation && !navigator.userActivation.hasBeenActive)) try { navigator.vibrate(ms); } catch (e) { /* not allowed */ } };
