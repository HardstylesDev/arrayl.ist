/* rusty.pants: input: keyboard + mouse, touch sticks, and gamepads, all boiled down to one sim input.
   Every js/ file is a plain script sharing one top-level scope; index.html loads them in order. */
"use strict";
const IN = { keys: new Set(), tap: {}, mouseDown: false, mouseT: -9, kaim: null, touchMode: false, touched: false,
  mv: { id: null, x: 0, y: 0, cx: 0, cy: 0 }, fs: { id: null, x: 0, y: 0, dx: 0, dy: 0, on: false }, jumpHeld: false, pad: null, padPrev: [] };
IN.clear = () => { IN.keys.clear(); IN.kaim = null; IN.mouseDown = false; IN.jumpHeld = false; IN.fs.on = false; IN.fs.id = null; IN.mv.id = null; IN.mv.x = IN.mv.y = 0; moveKnob(); fireKnob(); };
const K0 = { left: ['a'], right: ['d'], up: ['w'], down: ['s'], jump: [' ', 'k'], fire: ['j', 'x'], dash: ['shift'], grapple: ['l'] };
let K = JSON.parse(JSON.stringify(K0));
// the controller's buttons (standard mapping): A jump, B slide, X/RT fire, Y doors, LB grapple, RB swap, LT dash
const PAD0 = { jump: 0, slide: 1, fire: 7, door: 3, grapple: 4, swap: 5, dash: 6 };
let PADB = Object.assign({}, PAD0);
function applyControls() { K = JSON.parse(JSON.stringify(K0)); if (PR().keys) for (const a in PR().keys) K[a] = [PR().keys[a]]; PADB = Object.assign({}, PAD0, PR().pad || {}); }
// remapping: the next key (or controller button) pressed becomes that action's
const REMAP = { act: null, pad: false };
const KEYNAME = k => k === ' ' ? 'Space' : k.length === 1 ? k.toUpperCase() : k[0].toUpperCase() + k.slice(1);
function syncControls() {
  const box = $('#ctlList'); if (!box) return; box.textContent = '';
  for (const a of ['left', 'right', 'up', 'down', 'jump', 'fire', 'dash', 'grapple']) {
    const b = document.createElement('button'); b.type = 'button'; b.className = REMAP.act === a && !REMAP.pad ? 'wait' : '';
    b.innerHTML = `${a}<b>${REMAP.act === a && !REMAP.pad ? 'press a key…' : KEYNAME(K[a][0])}</b>`; b.onclick = () => { REMAP.act = a; REMAP.pad = false; syncControls(); }; box.appendChild(b);
  }
  for (const a of ['jump', 'slide', 'fire', 'door', 'grapple', 'swap', 'dash']) {
    const b = document.createElement('button'); b.type = 'button'; b.className = REMAP.act === a && REMAP.pad ? 'wait' : '';
    b.innerHTML = `🎮 ${a}<b>${REMAP.act === a && REMAP.pad ? 'press a button…' : 'button ' + PADB[a]}</b>`; b.onclick = () => { REMAP.act = a; REMAP.pad = true; syncControls(); }; box.appendChild(b);
  }
  const r = document.createElement('button'); r.type = 'button'; r.textContent = '↺ Reset controls'; r.onclick = () => { PR().keys = null; PR().pad = null; applyControls(); saveGame(); syncControls(); }; box.appendChild(r);
}
const AIMKEYS = ['arrowleft', 'arrowright', 'arrowup', 'arrowdown'];
const held = k => K[k].some(x => IN.keys.has(x));
const playing = () => G.mode === 'play' && !G.paused;
function syncTouch() {
  const p = PR().touch;
  IN.touchMode = p === 'on' || (p === 'auto' && (COARSE || IN.touched));
  document.body.classList.toggle('touch', IN.touchMode);
}
addEventListener('keydown', e => {
  const k = e.key.toLowerCase();
  if (REMAP.act && !REMAP.pad) { e.preventDefault(); if (k !== 'escape') { PR().keys = Object.assign({}, PR().keys, { [REMAP.act]: k }); applyControls(); saveGame(); } REMAP.act = null; syncControls(); return; }
  // F: fullscreen, anywhere (unless you have put an action on F, or you are typing)
  if (k === 'f' && !e.repeat && !Object.values(K).some(a => a.includes('f')) && !(e.target && e.target.matches && e.target.matches('input, textarea'))) { e.preventDefault(); toggleFullscreen(); return; }
  if (G.photo) { photoKey(e, k, true); return; }
  if (G.mode === 'story') return;                      // js/story.js handles its own keys
  if ($('#settings').classList.contains('on')) { if (k === 'escape') { e.preventDefault(); closeSettings(); } else menuNav(e, k); return; }
  if (G.mode !== 'play' || G.paused) {
    if (G.paused && (k === 'escape' || k === 'p')) { e.preventDefault(); resumeGame(); return; }
    menuNav(e, k); return;
  }
  if (k === 'escape' || k === 'p') { e.preventDefault(); pauseGame(); return; }
  if ([' ', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright', 'tab'].includes(k)) e.preventDefault();
  if (G.sim && G.sim.P2 && AIMKEYS.includes(k)) return;   // co-op: the arrows are Nutsy's
  if (AIMKEYS.includes(k)) IN.mouseT = -9;             // the arrows aim: keyboard aiming until the mouse moves again
  if (e.repeat) return;
  IN.keys.add(k);
  if (K.jump.includes(k)) IN.tap.jump = true;
  if (K.up.includes(k)) IN.tap.up = true;
  if (K.dash.includes(k)) IN.tap.dash = true;
  if (K.grapple.includes(k)) IN.tap.grapple = true;
  { const gk = GUNS.find(w => String(WEAPONS[w].key) === k); if (gk) IN.tap.gun = gk; }   // each weapon's own key (1-9, 0, -)
  if (k === 'q' || k === 'e' || k === 'tab') { e.preventDefault(); IN.tap.swap = k === 'q' ? -1 : 1; }
  if (k === 'r') toCheckpoint();
});

/* ---------------- menus with the keyboard ----------------
   WASD or the arrows move to the nearest button in that direction, Enter or Space presses it, Esc goes back. */
const BACK = { map: '#btnMapBack', chapter: '#btnChBack', shop: '#btnShopBack', theater: '#btnTheaterBack', end: '#btnEndMap', pause: '#btnResume', museum: '#btnMuseumBack', editor: '#btnEdBack', tedit: '#teDone', juke: '#btnJukeBack' };
const NAV = { arrowup: [0, -1], w: [0, -1], arrowdown: [0, 1], s: [0, 1], arrowleft: [-1, 0], a: [-1, 0], arrowright: [1, 0], d: [1, 0] };
function focusables(scr) { return $$('button, a[href], input', scr).filter(el => !el.disabled && el.offsetParent !== null && getComputedStyle(el).visibility !== 'hidden'); }
function menuNav(e, k) {
  const scr = $$('.screen.on').pop(); if (!scr) return;
  const act = document.activeElement, inside = act && act !== document.body && scr.contains(act);
  if (k === 'escape') { const b = BACK[scr.id]; if (b) { e.preventDefault(); $(b).click(); } return; }
  // sliders: left/right (or A/D) change them; checkboxes toggle on Enter too
  if (inside && act.type === 'range' && (k === 'a' || k === 'd' || k === 'arrowleft' || k === 'arrowright')) { e.preventDefault(); k === 'a' || k === 'arrowleft' ? act.stepDown() : act.stepUp(); act.dispatchEvent(new Event('input')); return; }
  if (inside && act.type === 'checkbox' && k === 'enter') { e.preventDefault(); act.click(); return; }
  if (inside && act.type === 'text') return;
  const d = NAV[k]; if (!d) return;
  e.preventDefault();
  const items = focusables(scr); if (!items.length) return;
  if (!inside) { (items.find(el => el.matches('.btn.mint, .btn.big')) || items[0]).focus(); return; }
  const r = act.getBoundingClientRect(), cx = r.left + r.width / 2, cy = r.top + r.height / 2;
  // prefer buttons inside a cone in that direction; only look further off to the side if there are none
  let best = null;
  for (const cone of [1.2, 4]) {
    let bs = Infinity;
    for (const el of items) {
      if (el === act) continue;
      const q = el.getBoundingClientRect(), dx = q.left + q.width / 2 - cx, dy = q.top + q.height / 2 - cy, along = dx * d[0] + dy * d[1], across = Math.abs(dx * d[1] - dy * d[0]);
      if (along <= 4 || across > along * cone) continue;
      const score = along + across * 2.5;
      if (score < bs) { bs = score; best = el; }
    }
    if (best) break;
  }
  if (best) { best.focus(); best.scrollIntoView({ block: 'nearest', inline: 'nearest' }); }
}
addEventListener('keyup', e => { IN.keys.delete(e.key.toLowerCase()); if (G.photo) photoKey(e, e.key.toLowerCase(), false); });
addEventListener('blur', () => { IN.clear(); pauseGame(); });
document.addEventListener('visibilitychange', () => { if (document.hidden) pauseGame(); });

/* ---------------- mouse ---------------- */
cvs.addEventListener('pointermove', e => { if (e.pointerType !== 'mouse') return; G.mouse = { x: e.clientX, y: e.clientY }; IN.mouseT = G.t; });
cvs.addEventListener('pointerdown', e => {
  auInit();
  if (e.pointerType !== 'mouse') return;
  G.mouse = { x: e.clientX, y: e.clientY }; IN.mouseT = G.t;
  if (playing() && e.button === 0) { IN.mouseDown = true; e.preventDefault(); }
  if (playing() && e.button === 2) IN.tap.swap = 1;
});
addEventListener('pointerup', e => { if (e.pointerType === 'mouse' && e.button === 0) IN.mouseDown = false; });
cvs.addEventListener('contextmenu', e => e.preventDefault());
cvs.addEventListener('wheel', e => { if (playing()) { e.preventDefault(); IN.tap.swap = e.deltaY > 0 ? 1 : -1; } }, { passive: false });

/* ---------------- touch: a move stick, a jump button, a fire stick ---------------- */
addEventListener('touchstart', () => { if (!IN.touched) { IN.touched = true; syncTouch(); } }, { passive: true });
function stick(el, st, onMove, onEnd) {
  el.addEventListener('pointerdown', e => { e.preventDefault(); auInit(); try { el.setPointerCapture(e.pointerId); } catch (er) { /* ok */ } const r = el.getBoundingClientRect(); st.id = e.pointerId; st.ox = r.left + r.width / 2; st.oy = r.top + r.height / 2; st.R = r.width / 2; onMove(e.clientX - st.ox, e.clientY - st.oy, true); });
  el.addEventListener('pointermove', e => { if (e.pointerId !== st.id) return; onMove(e.clientX - st.ox, e.clientY - st.oy, false); });
  const end = e => { if (e.pointerId !== st.id) return; st.id = null; onEnd(); };
  el.addEventListener('pointerup', end); el.addEventListener('pointercancel', end);
}
function moveKnob() { const k = $('#tMove i'); if (k) k.style.transform = `translate(${IN.mv.x * 44}px,${IN.mv.y * 44}px)`; }
function fireKnob() { const k = $('#tFire i'); if (k) k.style.transform = IN.fs.on ? `translate(${IN.fs.dx * 36}px,${IN.fs.dy * 36}px)` : ''; }
stick($('#tMove'), IN.mv, (dx, dy) => {
  const l = Math.hypot(dx, dy), R = IN.mv.R * 0.7, k = Math.min(1, l / R) / (l || 1);
  const wasUp = IN.mv.y < -0.55;
  IN.mv.x = dx * k; IN.mv.y = dy * k; moveKnob();
  if (!wasUp && IN.mv.y < -0.55) IN.tap.up = true;
}, () => { IN.mv.x = IN.mv.y = 0; moveKnob(); });
stick($('#tFire'), IN.fs, (dx, dy, first) => {
  IN.fs.on = true; const l = Math.hypot(dx, dy);
  if (l > 14) { IN.fs.dx = dx / Math.max(l, IN.fs.R * 0.6); IN.fs.dy = dy / Math.max(l, IN.fs.R * 0.6); IN.fs.aim = Math.atan2(dy, dx); IN.fs.drag = true; }
  else if (first) { IN.fs.drag = false; IN.fs.dx = IN.fs.dy = 0; }
  fireKnob();
}, () => { IN.fs.on = false; IN.fs.drag = false; fireKnob(); });
for (const [id, down, up] of [['tJump', () => { IN.jumpHeld = true; IN.tap.jump = true; }, () => { IN.jumpHeld = false; }], ['tSwap', () => { IN.tap.swap = 1; }, () => {}],
  ['tDash', () => { IN.tap.dash = true; }, () => {}], ['tHook', () => { IN.tap.grapple = true; IN.hookHeld = true; }, () => { IN.hookHeld = false; }]]) {
  const el = $('#' + id);
  el.addEventListener('pointerdown', e => { e.preventDefault(); auInit(); el.classList.add('on'); down(); });
  const end = () => { el.classList.remove('on'); up(); };
  el.addEventListener('pointerup', end); el.addEventListener('pointercancel', end); el.addEventListener('pointerleave', end);
}

/* ---------------- touch layout ----------------
   Where each touch control sits and how big it is, set by dragging them about (Settings, Edit layout). Saved in
   PR().tlayout as { id: [x, y, size] }: x and y are the control's centre as a fraction of the screen, so a layout carries
   over to other screen sizes and to the phone turned round. A control not in it keeps its place from the CSS.
   PR().topacity: how solid they all are. The size is CSS scale, so the sticks (which measure themselves) still work. */
const TCTL = ['tMove', 'tJump', 'tFire', 'tSwap', 'tDash', 'tHook'];
const TNAME = { tMove: 'Move stick', tJump: 'Jump', tFire: 'Fire stick', tSwap: 'Swap gun', tDash: 'Dash', tHook: 'Hook' };
const tlayout = () => { const L = PR().tlayout; return L && typeof L === 'object' ? L : {}; };
function applyTouchLayout() {
  const L = tlayout(), vw = innerWidth, vh = innerHeight;
  for (const id of TCTL) {
    const el = $('#' + id), v = L[id], st = el.style;
    if (!Array.isArray(v) || v.length < 3) { st.left = st.top = st.right = st.bottom = st.scale = ''; continue; }
    const s = clamp(+v[2] || 1, 0.6, 1.6), cs = getComputedStyle(el), w = parseFloat(cs.width) || 100, h = parseFloat(cs.height) || 100;
    const cx = clamp((+v[0] || 0) * vw, w * s / 2, vw - w * s / 2), cy = clamp((+v[1] || 0) * vh, h * s / 2, vh - h * s / 2);   // (always all on screen)
    st.left = `${cx - w / 2}px`; st.top = `${cy - h / 2}px`; st.right = st.bottom = 'auto'; st.scale = s;
  }
  $('#touch').style.opacity = clamp(+PR().topacity || 1, 0.3, 1);
}
addEventListener('resize', applyTouchLayout);
// the editor: the real controls, shown on top of a little panel; while it is open they are dragged, not pressed
const TED = { on: false, sel: 'tJump', drag: null, from: null };
function tEntry(id) {   // this control's [x, y, size] now, from the layout or from where the CSS has it
  const v = tlayout()[id]; if (Array.isArray(v)) return v.slice();
  const r = $('#' + id).getBoundingClientRect(); return [(r.left + r.width / 2) / innerWidth, (r.top + r.height / 2) / innerHeight, 1];
}
function tSet(id, v) { PR().tlayout = Object.assign({}, tlayout(), { [id]: v }); applyTouchLayout(); }
function teSelect(id) {
  TED.sel = id; for (const c of TCTL) $('#' + c).classList.toggle('tsel', c === id);
  const s = Math.round(tEntry(id)[2] * 100); $('#teWhich').textContent = `${TNAME[id]} size`; $('#teSize').value = s; $('#teSizeOut').textContent = s + '%';
  const a = Math.round(clamp(+PR().topacity || 1, 0.3, 1) * 100); $('#teAlpha').value = a; $('#teAlphaOut').textContent = a + '%';
}
function openTouchEdit() { TED.from = settingsFrom; TED.on = true; document.body.classList.add('tedit'); show('tedit'); applyTouchLayout(); teSelect(TED.sel); }
function closeTouchEdit() {
  TED.on = false; TED.drag = null; document.body.classList.remove('tedit', 'tdrag'); for (const c of TCTL) $('#' + c).classList.remove('tsel');
  saveGame(); show('settings'); settingsFrom = TED.from; syncSettings(); $('#btnTouchEdit').focus();
}
$('#btnTouchEdit').onclick = () => { SFX.click(); openTouchEdit(); };
$('#teDone').onclick = () => { SFX.click(); closeTouchEdit(); };
$('#tePanel').onclick = () => { SFX.click(); $('#tedit').classList.toggle('low'); };   // (out of the way of the controls you are placing)
$('#teReset').onclick = () => { SFX.click(); PR().tlayout = null; PR().topacity = 1; applyTouchLayout(); teSelect(TED.sel); saveGame(); };
$('#teSize').oninput = e => { const v = tEntry(TED.sel); v[2] = e.target.value / 100; tSet(TED.sel, v); $('#teSizeOut').textContent = e.target.value + '%'; };
$('#teAlpha').oninput = e => { PR().topacity = e.target.value / 100; applyTouchLayout(); $('#teAlphaOut').textContent = e.target.value + '%'; };
// (capture phase on the box: the controls' own handlers never hear a thing while editing)
const tbox = $('#touch');
tbox.addEventListener('pointerdown', e => {
  if (!TED.on) return; e.stopPropagation(); e.preventDefault();
  const el = e.target.closest('.tstick, .tbtn'); if (!el) return;
  teSelect(el.id); const r = el.getBoundingClientRect();
  TED.drag = { id: el.id, pid: e.pointerId, dx: e.clientX - (r.left + r.width / 2), dy: e.clientY - (r.top + r.height / 2) };
  try { el.setPointerCapture(e.pointerId); } catch (er) { /* ok */ }
  document.body.classList.add('tdrag');
}, true);
tbox.addEventListener('pointermove', e => {
  if (!TED.on) return; e.stopPropagation(); const d = TED.drag; if (!d || e.pointerId !== d.pid) return;
  const v = tEntry(d.id); v[0] = (e.clientX - d.dx) / innerWidth; v[1] = (e.clientY - d.dy) / innerHeight; tSet(d.id, v);
}, true);
for (const t of ['pointerup', 'pointercancel', 'pointerleave']) tbox.addEventListener(t, e => { if (!TED.on) return; e.stopPropagation(); if (TED.drag && e.pointerId === TED.drag.pid && t !== 'pointerleave') { TED.drag = null; document.body.classList.remove('tdrag'); saveGame(); } }, true);

/* ---------------- gamepads ---------------- */
function pollPad() {
  const pads = navigator.getGamepads ? navigator.getGamepads() : [];
  let p = null; for (const q of pads) if (q && q.connected) { p = q; break; }
  // co-op with one controller: it is Nutsy's, Rusty is on the keyboard
  if (p && G.sim && G.sim.P2 && Array.from(pads).filter(q => q && q.connected).length === 1) p = null;
  IN.pad = p; if (!p) return null;
  const b = i => !!(p.buttons[i] && p.buttons[i].pressed), was = i => !!IN.padPrev[i];
  const dz = v => Math.abs(v) < 0.25 ? 0 : v;
  const st = { x: dz(p.axes[0] || 0), y: dz(p.axes[1] || 0), rx: dz(p.axes[2] || 0), ry: dz(p.axes[3] || 0) };
  if (b(14)) st.x = -1; if (b(15)) st.x = 1; if (b(12)) st.y = -1; if (b(13)) st.y = 1;
  st.grapple = b(PADB.grapple); st.jump = b(PADB.jump); st.down = b(PADB.slide) || st.y > 0.6; st.fire = b(PADB.fire) || b(2) || Math.hypot(st.rx, st.ry) > 0.5;
  if (playing()) {
    if (b(PADB.jump) && !was(PADB.jump)) IN.tap.jump = true;
    if ((b(PADB.door) && !was(PADB.door)) || (st.y < -0.6 && !(IN.padUp))) IN.tap.up = true;
    if (b(PADB.swap) && !was(PADB.swap)) IN.tap.swap = 1;
    if (b(PADB.grapple) && !was(PADB.grapple)) IN.tap.grapple = true;
    if (b(PADB.dash) && !was(PADB.dash)) IN.tap.dash = true;
  }
  IN.padUp = st.y < -0.6;
  if (b(9) && !was(9)) { if (G.mode === 'play') G.paused ? resumeGame() : pauseGame(); }
  IN.padPrev = p.buttons.map(x => x.pressed); PADM.prev = IN.padPrev;   // the menus see the same presses (Start that paused does not also resume)
  return st;
}

/* ---------------- gamepads in the menus, the pause screen and cutscenes ----------------
   The d-pad or left stick moves between buttons (held: it repeats), A presses, B goes back, Start pauses and resumes.
   In a cutscene A goes to the next line and B or Start skips. Called every frame while you are not playing. */
const PADM = { prev: [], dir: null, rep: 0 };
function padMenu(dt) {
  const pads = navigator.getGamepads ? navigator.getGamepads() : []; let p = null;
  for (const q of pads) if (q && q.connected) { p = q; break; }
  if (!p) return;
  // remapping a controller button: the next one pressed
  if (REMAP.act && REMAP.pad) { const i = p.buttons.findIndex((x, j) => x.pressed && !PADM.prev[j]); PADM.prev = p.buttons.map(x => x.pressed); if (i >= 0) { PR().pad = Object.assign({}, PR().pad, { [REMAP.act]: i }); applyControls(); saveGame(); REMAP.act = null; syncControls(); } return; }
  if (G.photo) { photoPad(p, dt); PADM.prev = p.buttons.map(x => x.pressed); return; }
  const b = i => !!(p.buttons[i] && p.buttons[i].pressed), hit = i => b(i) && !PADM.prev[i];
  const fake = { preventDefault() {} }, settings = $('#settings').classList.contains('on');
  const ax = p.axes[0] || 0, ay = p.axes[1] || 0;
  const dir = b(12) || ay < -0.6 ? 'w' : b(13) || ay > 0.6 ? 's' : b(14) || ax < -0.6 ? 'a' : b(15) || ax > 0.6 ? 'd' : null;
  if (G.mode === 'story') {
    if (hit(0)) nextLine();
    else if (hit(1) || hit(9)) endStory();
  } else if (G.mode === 'play' && G.paused && !settings && (hit(9) || hit(1))) resumeGame();
  else {
    // a direction: once now, then repeating while held
    if (dir && dir !== PADM.dir) { menuNav(fake, dir); PADM.rep = 0.4; }
    else if (dir) { PADM.rep -= dt; if (PADM.rep <= 0) { menuNav(fake, dir); PADM.rep = 0.12; } }
    if (hit(0)) { const a = document.activeElement; if (a && a !== document.body && a.click && $$('.screen.on, #settings.on').some(sc => sc.contains(a))) a.click(); else menuNav(fake, 's'); }
    if (hit(1)) { if (settings) closeSettings(); else menuNav(fake, 'escape'); }
  }
  PADM.dir = dir; PADM.prev = p.buttons.map(x => x.pressed); IN.padPrev = PADM.prev;   // so the A that closed a menu is not also a jump
}
addEventListener('gamepadconnected', e => {
  IN.padSeen = true; hint('🎮 Controller connected. Left stick runs, A jumps, RT shoots, right stick aims.', 4);
  if (G.mode === 'menu' && $('#title').classList.contains('on')) showTitle();
});
// a rumble on the controller (and a buzz on phones)
function rumble(ms, strong) {
  buzz(ms);
  const pad = IN.pad, va = pad && pad.vibrationActuator;
  if (va && va.playEffect) try { va.playEffect('dual-rumble', { duration: ms, strongMagnitude: strong || 0.6, weakMagnitude: 0.4 }); } catch (e) { /* not supported */ }
}

/* ---------------- photo mode: the action frozen, the camera free ---------------- */
const PHK = new Set();
function startPhoto() { if (!G.sim) return; G.photo = { x: cam.x, y: cam.y, z: cam.z, bar: true }; hideAll(); document.body.classList.add('photo'); $('#photobar').hidden = false; }
function endPhoto() { G.photo = null; PHK.clear(); document.body.classList.remove('photo'); $('#photobar').hidden = true; show('pause'); $('#btnResume').focus(); }
function photoKey(e, k, down) {
  e.preventDefault(); if (!down) { PHK.delete(k); return; }
  if (k === 'escape') return endPhoto();
  if (k === 'h') { G.photo.bar = !G.photo.bar; $('#photobar').hidden = !G.photo.bar; return; }
  if (k === 'enter' || k === 'p') return savePhoto();
  PHK.add(k);
}
function photoPad(p, dt) {
  const b = i => !!(p.buttons[i] && p.buttons[i].pressed), was = i => !!PADM.prev[i], P = G.photo;
  P.x += (p.axes[0] || 0) * 900 * dt / P.z; P.y += (p.axes[1] || 0) * 900 * dt / P.z;
  if (b(6)) P.z = Math.max(0.25, P.z * (1 - dt)); if (b(7)) P.z = Math.min(3, P.z * (1 + dt));
  if (b(0) && !was(0)) savePhoto(); if (b(1) && !was(1)) endPhoto();
}
function photoCam(dt) {
  const P = G.photo, sp = 900 * dt / P.z;
  if (PHK.has('a') || PHK.has('arrowleft')) P.x -= sp; if (PHK.has('d') || PHK.has('arrowright')) P.x += sp;
  if (PHK.has('w') || PHK.has('arrowup')) P.y -= sp; if (PHK.has('s') || PHK.has('arrowdown')) P.y += sp;
  if (PHK.has('q')) P.z = Math.max(0.25, P.z * (1 - dt)); if (PHK.has('e')) P.z = Math.min(3, P.z * (1 + dt));
  cam.x = P.x; cam.y = P.y; cam.z = P.z;
}
function savePhoto() {
  cvs.toBlob(b => { if (!b) return; const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = `rusty-pants-${(G.level && G.level.id) || 'photo'}-${Date.now()}.png`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 2000); });
  SFX.click(); G.flash = 0.4;
}
cvs.addEventListener('wheel', e => { if (G.photo) { e.preventDefault(); G.photo.z = clamp(G.photo.z * (e.deltaY > 0 ? 0.9 : 1.1), 0.25, 3); } }, { passive: false });

/* ---------------- everything -> one sim input ---------------- */
function nearestFoe(s) {
  const P = s.P; let best = null, bd = 720;
  for (const f of s.foes) {
    if (f.dead) continue;
    const fx = f.k === 'mech' ? f.x - f.face * 52 : f.x, fy = f.k === 'mech' ? f.y - 79 : f.y, d = Math.hypot(fx - P.x, fy - P.y);
    if (d < bd && !s.ray(P.x, P.y - 20, fx, fy)) { bd = d; best = [fx, fy]; }
  }
  return best;
}
function readInput() {
  const s = G.sim, P = s.P, pad = pollPad();
  const mx = IN.mv.x, my = IN.mv.y;
  const inp = {
    left: held('left') || mx < -0.35 || (pad && pad.x < -0.35),
    right: held('right') || mx > 0.35 || (pad && pad.x > 0.35),
    up: held('up') || my < -0.55 || (pad && pad.y < -0.6),
    down: held('down') || my > 0.5 || (pad && pad.down),
    jump: held('jump') || IN.jumpHeld || (pad && pad.jump),
    fire: IN.mouseDown || held('fire') || IN.fs.on || (pad && pad.fire),
    grapple: held('grapple') || IN.hookHeld || (pad && pad.grapple),
    aim: P.aim || 0, tap: IN.tap,
  };
  // aim from the shoulder, so the shot (which leaves the muzzle on that same line) goes through the crosshair
  const gp = P.gun ? animGun(s, P.aim || 0) : null, sx = gp ? P.x + gp.ox : P.x + (P.nx || 0) * 20, sy = gp ? P.y + gp.oy : P.y + (P.ny || -1) * 20;
  let aim = null;
  if (IN.fs.on && IN.fs.drag) aim = IN.fs.aim;
  else if (pad && Math.hypot(pad.rx, pad.ry) > 0.5) aim = Math.atan2(pad.ry, pad.rx);
  else if ((IN.fs.on || (pad && pad.fire)) && PR().assist) { const f = nearestFoe(s); if (f) aim = Math.atan2(f[1] - sy, f[0] - sx); }
  else if (G.mouse && !IN.touchMode && IN.mouseT > 0) { const wx = (G.mouse.x - W / 2) / cam.z + cam.x, wy = (G.mouse.y - H / 2) / cam.z + cam.y; aim = Math.atan2(wy - sy, wx - sx); }
  if (aim === null) {
    // the arrow keys: 8 directions; let go and the gun keeps pointing where it was. Before any arrow: the way you face.
    const ax = (IN.keys.has('arrowright') ? 1 : 0) - (IN.keys.has('arrowleft') ? 1 : 0), ay = (IN.keys.has('arrowdown') ? 1 : 0) - (IN.keys.has('arrowup') ? 1 : 0);
    if (ax || ay) IN.kaim = Math.atan2(ay, ax);
    const f = P.g ? Math.sign(P.face * (Math.cos(P.ang) || 1)) || 1 : P.face || 1;
    aim = IN.kaim !== null ? IN.kaim : f > 0 ? 0 : Math.PI;
  }
  G.keyAim = aim !== null && !(IN.fs.on && IN.fs.drag) && !(G.mouse && !IN.touchMode && IN.mouseT > 0) && !IN.touchMode;
  inp.aim = aim; inp.gun = P.gun ? animGun(s, aim) : null;
  G.inputAny = inp.left || inp.right || inp.up || inp.down || inp.jump || inp.fire || Object.keys(IN.tap).length > 0 || (G.mouse && G.t - IN.mouseT < 0.3);
  return inp;
}
