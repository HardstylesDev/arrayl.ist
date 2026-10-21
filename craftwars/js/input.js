/* craft.wars: input: pointer, keyboard and window events.
   Every js/ file is a plain script sharing one top-level scope; index.html loads them in order. */
"use strict";
/* ---------------- input: drag back from anywhere, let go to throw ---------------- */
const ptr = { id: null };
const canAim = () => G.mode === 'play' && !G.paused && !G.ended && G.sim.turn === 'player' && G.sim.state === 'aim';
function maxDrag() { return clamp(Math.min(W, H) * 0.32, 110, 230); }
function setAimFromDrag(px, py, cx2, cy2) {
  const vx = px - cx2, vy = -(py - cy2), len = Math.hypot(vx, vy);
  // you always throw towards the enemy: pulling past straight up (or down) just pins the angle
  const a = vx < 0 ? (vy > 0 ? 1.5 : -0.75) : clamp(Math.atan2(vy, vx), -0.75, 1.5);
  const p = clamp(len / maxDrag(), 0, 1);
  if (Math.abs(p - G.aim.p) > 0.08) SFX.stretch(p);
  G.aim.a = a; G.aim.p = p;
}
cvs.addEventListener('pointerdown', e => {
  if (canDetonate()) { e.preventDefault(); detonate(); return; }
  if (!canAim()) return;
  auInit(); e.preventDefault(); try { cvs.setPointerCapture(e.pointerId); } catch (err) { /* ok */ }
  const r = cvs.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top;
  ptr.id = e.pointerId; G.press = { x, y, cx: x, cy: y }; G.aiming = true; G.kb = false; G.aim.p = 0; showHint('');
});
cvs.addEventListener('pointermove', e => {
  if (e.pointerId !== ptr.id || !G.press) return;
  const r = cvs.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top;
  G.press.cx = x; G.press.cy = y; setAimFromDrag(G.press.x, G.press.y, x, y);
});
function endPtr(e, cancel) {
  if (e.pointerId !== ptr.id) return; ptr.id = null;
  const ok = !cancel && G.press && G.aim.p > 0.08 && canAim();
  G.press = null; G.aiming = false;
  if (ok) shoot();
}
cvs.addEventListener('pointerup', e => endPtr(e, false));
cvs.addEventListener('pointercancel', e => endPtr(e, true));
function shoot() {
  const s = G.sim; if (!canAim()) return;
  if (!(s.ammo[G.weapon] > 0)) G.weapon = 'ball';
  if (s.fire(G.aim.a, G.aim.p, G.weapon)) { G.aiming = false; G.kb = false; wbarSig = ''; if (!(s.ammo[G.weapon] > 0)) G.weapon = 'ball'; }
}
// keyboard: arrows set the angle and power, Space or Enter throws (or sets off a remote charge), 1 to 5 pick the ammo
function kbAim(da, dp) {
  if (!canAim()) return;
  if (!G.kb) { G.kb = true; if (G.aim.p < 0.2) { G.aim.a = 0.7; G.aim.p = 0.65; } if (!G.kbHint) { G.kbHint = true; showHint('← → angle · ↑ ↓ power · Space to throw · Esc to cancel', 4); } }
  G.aiming = true; G.aim.a = clamp(G.aim.a + da, -0.75, 1.5); G.aim.p = clamp(G.aim.p + dp, 0.1, 1);
}
addEventListener('keydown', e => {
  if (G.mode === 'story') { if (e.key === 'Escape') { e.preventDefault(); endStory(); } else if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); nextLine(); } return; }
  if ($('#settings').classList.contains('on')) { if (e.key === 'Escape') closeSettings(); return; }
  if ($('#theater').classList.contains('on')) { if (e.key === 'Escape') $('#btnTheaterBack').onclick(); return; }
  if ($('#map').classList.contains('on') || $('#shop').classList.contains('on') || $('#intro').classList.contains('on')) {
    if (e.key === 'Escape') { if ($('#map').classList.contains('on')) $('#btnMapBack').onclick(); else if ($('#shop').classList.contains('on')) $('#btnShopBack').onclick(); else $('#btnIntroBack').onclick(); }
    else if ($('#map').classList.contains('on')) { const cards = $$('#worlds .lcard'), i = cards.indexOf(document.activeElement), d = { ArrowRight: 1, ArrowDown: 5, ArrowLeft: -1, ArrowUp: -5 }[e.key]; if (i >= 0 && d) { e.preventDefault(); const n = cards[clamp(i + d, 0, cards.length - 1)]; n.focus(); n.scrollIntoView({ block: 'nearest' }); } }
    return;
  }
  if (G.mode !== 'play') return;
  if (e.key === 'Escape') { if (G.aiming && G.kb) { G.kb = false; G.aiming = false; showHint(''); } else G.paused ? resumeGame() : pauseGame(); return; }
  if (G.paused) return;
  const step = e.shiftKey ? 0.01 : 0.035;
  if (e.key === 'ArrowLeft') { e.preventDefault(); kbAim(step, 0); }
  else if (e.key === 'ArrowRight') { e.preventDefault(); kbAim(-step, 0); }
  else if (e.key === 'ArrowUp') { e.preventDefault(); kbAim(0, step * 0.7); }
  else if (e.key === 'ArrowDown') { e.preventDefault(); kbAim(0, -step * 0.7); }
  else if (e.key === ' ' || e.key === 'Enter') {
    if (canDetonate()) { e.preventDefault(); detonate(); return; }
    if (document.activeElement && document.activeElement.tagName === 'BUTTON') return;
    e.preventDefault(); if (G.kb && G.aiming) shoot(); else kbAim(0, 0);
  }
  else if (e.key === 'p' || e.key === 'P') pauseGame();
  else if (e.key === 'r' || e.key === 'R') { hideAll(); startLevel(G.idx); }
  else if (e.key === 'z' || e.key === 'Z') $('#btnZoom').onclick();
  else if (/^[1-5]$/.test(e.key)) selectWeapon(PLAYER_WEAPONS[+e.key - 1]);
});
addEventListener('resize', () => { resize(); if (G.sim && G.mode === 'play') { G.frame = framing(G.level, G.sim); $('#rotate').classList.toggle('on', G.frame.follow && H > W); } });
addEventListener('blur', () => pauseGame());
document.addEventListener('visibilitychange', () => { if (document.hidden) pauseGame(); });
$('#btnDet').onclick = () => detonate();
