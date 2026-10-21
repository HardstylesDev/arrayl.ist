/* craft.wars: cheat codes, San Andreas style. Type one anywhere (no box, no Enter), or enter it in Settings on a phone.
   Every js/ file is a plain script sharing one top-level scope; index.html loads them in order.
   While you are partway through typing a code, its letters don't trigger the game's own hotkeys (R restart, Z zoom, P pause),
   so no code may start with R, Z or P. */
"use strict";
const CHEATS = {
  ULTRARICH:   { what: '+50,000 credits', run() { SAVE.credits += 50000; } },
  CINEMAFAN:   { what: 'every cutscene unlocked', run() { for (const s of THEATER) SAVE.seen[s.id] = true; } },
  OPENSEAS:    { what: 'every level unlocked', run() { SAVE.unlockAll = true; } },
  FULLARMORY:  { what: 'all ammo and every upgrade', run() { for (const w of PLAYER_WEAPONS) if (w !== 'ball') SAVE.owned[w] = true; for (const k in UPGRADES) SAVE.mods[k] = true; } },
  // these return a cutscene to play when they bring someone (or something) new aboard
  BIGGERBOAT:  { what: 'the Battle Cruiser', run() { const was = SAVE.tier; SAVE.tier = CRAFTS.length - 1; return was < SAVE.tier && 'up' + SAVE.tier; } },
  GRANNYPOWER: { what: 'Granny joins the crew', run() { const was = SAVE.crew.gran; SAVE.crew.gran = true; return !was && 'hire_gran'; } },
  BESTFRIENDS: { what: 'Kai joins the crew (and you get a boat with room)', run() { const was = SAVE.crew.kai; SAVE.crew.kai = true; SAVE.tier = Math.max(SAVE.tier, HIRES.kai.tier); return !was && 'hire_kai'; } },
  // in a battle only
  KABOOM:      { battle: true, what: 'every enemy bot scrapped', run() { const s = G.sim; for (const b of s.alive('foe')) s.ko(b, 'scrap'); if (s.state === 'aim' || s.state === 'think') s.endTurn(); } },
  HEALTHYBOTS: { battle: true, what: 'crew fully repaired', run() { for (const b of G.sim.alive('crew')) b.hp = b.max; } },
  BOTTOMLESS:  { battle: true, what: '99 of every ammo you own, this battle', run() { const s = G.sim; for (const w of PLAYER_WEAPONS) if (w !== 'ball' && SAVE.owned[w]) s.ammo[w] = 99; wbarSig = ''; } },
};
let cheatBuf = '';
function cheatToast(text) { const el = $('#cheatFlash'); el.textContent = text; el.classList.remove('on'); void el.offsetWidth; el.classList.add('on'); }
function tryCheat(code) {
  const c = CHEATS[code]; if (!c) return false;
  auInit();
  if (c.battle && !(G.mode === 'play' && G.sim && !G.ended)) { SFX.deny(); cheatToast(`${code}: battles only!`); return true; }
  const scene = c.run(); saveGame(); SFX.buy(); buzz(40);
  // the menus and pictures that depend on what you own
  G.menuSim = null; for (const k in thumbCache) delete thumbCache[k]; syncCredits();
  const back = cheatBack();
  say(`Cheat activated: ${c.what}.`);
  // someone new aboard: play their joining cutscene, then come back to where you were (not mid-battle: they join next time)
  if (scene && G.mode !== 'play' && G.mode !== 'story') { playStory(scene, () => { back(); cheatToast('Cheat activated!'); }); return true; }
  back(); cheatToast(G.mode === 'play' && scene ? 'Cheat activated! (aboard next battle)' : 'Cheat activated!');
  return true;
}
// how to get back to (and refresh) the screen you typed the cheat on
function cheatBack() {
  const on = id => $('#' + id).classList.contains('on');
  if (on('shop')) return () => { G.mode = 'menu'; renderShop(); show('shop'); };
  if (on('map')) return () => openMap();
  if (on('theater')) return () => openTheater();
  if (on('settings')) { const from = settingsBack; return () => openSettings(from); }
  if (on('intro')) { const i = G.introI; return () => openIntro(i); }
  if (on('title') || G.mode === 'menu') return () => showTitle();
  return () => {};
}
document.addEventListener('keydown', e => {
  if (e.ctrlKey || e.metaKey || e.altKey || !/^[a-z]$/i.test(e.key) || (e.target && e.target.tagName === 'INPUT')) return;
  cheatBuf = (cheatBuf + e.key.toUpperCase()).slice(-16);
  for (const code in CHEATS) if (cheatBuf.endsWith(code)) { cheatBuf = ''; tryCheat(code); e.stopImmediatePropagation(); return; }
  // partway through a code: keep the letter away from the game's hotkeys
  for (let n = Math.min(cheatBuf.length, 15); n >= 2; n--) if (Object.keys(CHEATS).some(code => code.startsWith(cheatBuf.slice(-n)))) { e.stopImmediatePropagation(); return; }
}, true);
$('#setCheat').addEventListener('keydown', e => {
  if (e.key !== 'Enter') return;
  e.preventDefault(); const code = e.target.value.trim().toUpperCase().replace(/\s+/g, '');
  if (!tryCheat(code)) { auInit(); SFX.deny(); cheatToast('Nope.'); }
  e.target.value = '';
});
