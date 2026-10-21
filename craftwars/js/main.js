/* craft.wars: title screen, frame loop, frame-rate meter and boot.
   Every js/ file is a plain script sharing one top-level scope; index.html loads them in order. */
"use strict";
/* ---------------- title + boot ---------------- */
const TITLE_ORDER = ['sprocket', 'widget', 'gizmo', 'kai', 'gran'];
function showTitle() {
  G.mode = 'menu'; show('title');
  const st = totalStars(); $('#titleStars').textContent = st ? `★ ${st} / ${LEVELS.length * 3}` : '';
  $('#btnPlay').textContent = st ? 'Continue' : 'Play';
  $('#btnShop').classList.toggle('glow', affordable());
  const crew = $('#titleCrew'); crew.textContent = '';
  const aboard = craftLayout(SAVE.tier, SAVE.crew).crew.map(([k]) => k).sort((a, b) => TITLE_ORDER.indexOf(a) - TITLE_ORDER.indexOf(b));
  for (const k of aboard) { const d = document.createElement('div'); d.className = 'crewchip'; d.appendChild(botIcon(k, 64)); d.insertAdjacentHTML('beforeend', `<b>${BOTS[k].name}</b>`); crew.appendChild(d); }
  $('#titleCraft').textContent = CRAFTS[SAVE.tier].name;
  soundscape();
}
$('#btnPlay').onclick = () => { auInit(); SFX.click(); if (SAVE.seen.intro) openMap(); else playStory('intro', () => { SAVE.seen.intro = true; saveGame(); openMap(); }); };
$('#btnTheater').onclick = () => { auInit(); SFX.click(); openTheater(); };
$('#btnTheaterBack').onclick = () => { SFX.click(); showTitle(); };

/* ---------------- the cutscene theater: every cutscene you have unlocked, to watch again ---------------- */
function openTheater() {
  G.mode = 'menu'; show('theater');
  const box = $('#thList'); box.textContent = '';
  for (const s of THEATER) {
    const open = s.open();
    const b = document.createElement('button'); b.className = 'thcard' + (open ? '' : ' locked');
    b.innerHTML = `<em>${s.tag}</em><b>${open ? s.title : '???'}</b><small>${open ? s.sub : 'Keep playing to unlock'}</small>`;
    b.onclick = () => { auInit(); if (!open) { SFX.deny(); return; } SFX.click(); playStory(s.id, openTheater); };
    box.appendChild(b);
  }
}
$('#btnShop').onclick = () => { auInit(); SFX.click(); openShop('title'); };
$('#btnReset').onclick = () => { if (confirm('Erase all craft.wars progress, credits and upgrades?')) { const keep = { sound: SAVE.sound, prefs: SAVE.prefs }; for (const k of Object.keys(SAVE)) delete SAVE[k]; Object.assign(SAVE, fresh(), keep); saveGame(); G.menuSim = null; for (const k in thumbCache) delete thumbCache[k]; SFX.click(); showTitle(); } };
for (const b of $$('.sndbtn')) b.onclick = $('#btnSnd').onclick;
let lastT = 0;
const FPS = { n: 0, t0: 0, fps: 60, low: 0, shown: -1 };
function frame(now) {
  requestAnimationFrame(frame);
  if (F().fps === 30 && now - lastT < 30) return;                  // a 30 fps cap: skip every other screen refresh
  const dt = (now - lastT) / 1000; lastT = now;
  update(dt > 0 && dt < 1 ? dt : 0.016); render();
  meter(now, dt);
}
// count frames; every two seconds update the counter, and in auto mode drop a level after two slow stretches in a row
function meter(now, dt) {
  if (dt > 0.25 || document.hidden) { FPS.n = 0; FPS.t0 = now; return; }
  FPS.n++; if (now - FPS.t0 < 2000) return;
  FPS.fps = FPS.n * 1000 / (now - FPS.t0); FPS.n = 0; FPS.t0 = now;
  const el = $('#fps'); el.hidden = !PR().showFps; if (PR().showFps) el.textContent = `${Math.round(FPS.fps)} fps · ${qName() === 'custom' ? 'custom' : qName()}`;
  const target = F().fps === 30 ? 26 : 45;
  if (PR().quality !== 'auto' || G.mode === 'idle') { FPS.low = 0; return; }
  FPS.low = FPS.fps < target ? FPS.low + 1 : 0;
  const i = QORDER.indexOf(qName());
  if (FPS.low >= 2 && i > 0) {
    FPS.low = 0; PR().autoQ = QORDER[i - 1]; saveGame(); resize(); if (G.sim && G.mode === 'play') G.frame = framing(G.level, G.sim);
    if (G.mode === 'play') showHint(`Graphics lowered to ${QLABEL[PR().autoQ]} to keep things smooth. Change it in Settings.`, 4);
    syncQuality();
  }
}
const QLABEL = { auto: 'Auto', high: 'Highest', medium: 'Medium', low: 'Low', perf: 'Performance', custom: 'Custom' };
function boot() {
  loadGame(); AU.on = SAVE.sound; syncSound(); applyPrefs(); resize(); showTitle();
  requestAnimationFrame(t => { lastT = t; requestAnimationFrame(frame); });
}
// for debugging from the console
window.__CW = { G, SAVE: () => SAVE, stories: () => STORIES, openTheater, openSettings, bgState: () => bg, story: () => STORY, playStory, LEVELS, startLevel, openMap, openShop, openIntro, cam, parts, render, update, levelThumb, craftThumb };
boot();
