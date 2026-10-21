/* craft.wars: shared helpers, the save and the preferences.
   Every js/ file is a plain script sharing one top-level scope; index.html loads them in order. */
"use strict";
const { DT, clamp, WEAPONS, PLAYER_WEAPONS, UPGRADES, HIRES, BOTS, BOSS_LOOKS, CRAFTS, OLD_TIERS, craftLayout, craftPerks, Sim, WORLDS, LEVELS, HEAD } = CraftWars;
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
const pick = a => a[(Math.random() * a.length) | 0];
const COARSE = typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches;

/* =====================================================================
   SAVE: every game on arrayl.ist shares the domain's storage, so this one owns ONE key
   ===================================================================== */
const SAVE_KEY = 'arrayl.ist:craftwars:save:v1';
const PREF0 = { vol: 0.8, shake: true, motion: 'full', contrast: false, guide: 'short', ghost: true, haptics: true, quality: 'auto', autoQ: '', gfx: null, showFps: false, music: true };
// graphics: a preset fills in the individual switches (res: sharp/normal/low, fps cap, effects on or off, parts 0-3).
// 'auto' starts from a preset and steps down by itself if the frame rate stays low; touching a switch makes it 'custom'.
const PRESETS = {
  high:   { res: 'sharp',  fps: 60, bg: 0,  rays: true,  shadows: true,  sealife: true,  scenery: true,  weather: true,  parts: 3 },
  medium: { res: 'normal', fps: 60, bg: 30, rays: false, shadows: true,  sealife: true,  scenery: true,  weather: true,  parts: 2 },
  low:    { res: 'normal', fps: 60, bg: 20, rays: false, shadows: false, sealife: false, scenery: true,  weather: false, parts: 1 },
  perf:   { res: 'low',    fps: 30, bg: 10, rays: false, shadows: false, sealife: false, scenery: false, weather: false, parts: 0 },
};
const QORDER = ['perf', 'low', 'medium', 'high'];
// v: 2 since the in-between crafts (the Bathtub Boat and the Tugboat) were added; older saves count tiers 0-3 the old way.
// owned: ammo bought; mods: workshop upgrades (UPGRADES in js/core.js); crew: optional crewmates hired
const fresh = () => ({ v: 2, credits: 0, stars: {}, best: {}, owned: {}, mods: {}, crew: {}, tier: 0, tips: {}, seen: {}, sound: true, prefs: {}, stats: { ko: 0, overboard: 0, earned: 0, wins: 0 } });
let SAVE = fresh();
function loadGame() {
  try {
    const o = JSON.parse(localStorage.getItem(SAVE_KEY) || 'null');
    if (o && typeof o === 'object') {
      SAVE.credits = Number.isFinite(o.credits) ? Math.max(0, Math.round(o.credits)) : 0;
      for (const k of ['stars', 'best', 'tips', 'stats', 'seen']) if (o[k] && typeof o[k] === 'object') SAVE[k] = Object.assign(SAVE[k], o[k]);
      for (const w of PLAYER_WEAPONS) SAVE.owned[w] = !!(o.owned && o.owned[w]);
      for (const k in UPGRADES) SAVE.mods[k] = !!(o.mods && o.mods[k]);
      SAVE.crew = { gran: !!(o.crew && o.crew.gran), kai: !!(o.crew && o.crew.kai) };
      SAVE.unlockAll = !!o.unlockAll;            // the OPENSEAS cheat
      const tier = o.tier | 0;
      SAVE.tier = clamp(o.v >= 2 ? tier : OLD_TIERS[clamp(tier, 0, OLD_TIERS.length - 1)], 0, CRAFTS.length - 1);
      SAVE.sound = o.sound !== false;
      if (o.prefs && typeof o.prefs === 'object') SAVE.prefs = o.prefs;
    }
  } catch (e) { /* private mode or a broken save: start fresh */ }
  SAVE.prefs = Object.assign({}, PREF0, SAVE.prefs);
}
function saveGame() { try { localStorage.setItem(SAVE_KEY, JSON.stringify(SAVE)); } catch (e) { /* storage unavailable */ } }
const PR = () => SAVE.prefs;
const calm = () => PR().motion === 'reduced';
const autoStart = () => COARSE ? 'medium' : 'high';
const qName = () => PR().quality === 'auto' ? (PR().autoQ || autoStart()) : PR().quality;
const F = () => PR().quality === 'custom' && PR().gfx ? PR().gfx : PRESETS[qName()] || PRESETS.medium;
const starsOf = i => SAVE.stars[i + 1] || 0;
const unlocked = i => i === 0 || !!SAVE.unlockAll || starsOf(i - 1) > 0;
const totalStars = () => LEVELS.reduce((a, l, i) => a + starsOf(i), 0);
const buzz = ms => { if (PR().haptics && navigator.vibrate && !(navigator.userActivation && !navigator.userActivation.hasBeenActive)) try { navigator.vibrate(ms); } catch (e) { /* not allowed */ } };
let srT = 0; function say(text) { const el = $('#sr'); if (!el) return; el.textContent = ''; clearTimeout(srT); srT = setTimeout(() => { el.textContent = text; }, 40); }
const fmtN = n => Math.round(n).toLocaleString('en-US');
