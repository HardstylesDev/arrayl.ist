/* craft.wars: a battle: the stage, camera, events, effects, the weapon bar and the main update.
   Every js/ file is a plain script sharing one top-level scope; index.html loads them in order. */
"use strict";
/* ---------------- the whole stage ---------------- */
function drawScene(c, sim, t) {
  drawBackdrop(c);
  const plats = sim.plats.slice().sort((a, b) => (a.top - a.h) - (b.top - b.h));
  platShadows(c, sim.plats, sim.rounds);
  for (const p of plats) drawPlat(c, p, 1, t);
  for (const s of sim.shots) if (s.alive) dropShadow(c, sim, s.x, s.y - s.def.r, s.def.r * 1.2);
  for (const o of sim.rounds) drawRound(c, o, t);
  if (sim.pet) drawPet(c, sim.pet, t);
  for (const b of sim.bots) if (!b.dead) drawBot(c, b, t, sim);
  drawTrails(c);
  for (const s of sim.shots) if (s.alive) drawShot(c, s, t);
  for (const p of plats) drawPlat(c, p, 2, t);
  drawFront(c);
}

/* =====================================================================
   GAME: ties the battle, camera, input, effects and HUD together
   ===================================================================== */
const G = {
  idx: 0, level: null, sim: null, mode: 'idle', paused: false, acc: 0, time: 0, ended: false, endT: 0,
  aiming: false, aim: { a: 0.6, p: 0.6 }, press: null, weapon: 'ball', banner: null, bubbles: [], slow: 0, stop: 0,
  zoom: 0, follow: false, lastPath: null, path: [], kb: false, hintT: 0, petHappy: 0, menuSim: null,
};
const hudEls = {};
function hud(id, v) { const el = hudEls[id] || (hudEls[id] = $('#' + id)); if (el._v !== v) { el._v = v; el.innerHTML = v; } }
function showHint(text, secs) { const el = $('#hint'); if (!text) { el.classList.remove('on'); return; } el.textContent = text; el.classList.add('on'); G.hintT = secs || 5; }
function bubble(id, text, life) { G.bubbles = G.bubbles.filter(b => b.id !== id); G.bubbles.push({ id, text, t: 0, life: life || 1.6 }); }
const TAUNTS = ['Target acquired.', 'Beep boop. Duck!', 'Calculating… 404 mercy', 'Wrench incoming!', 'Rust in peace!', 'Hold still, meatbot.', 'Firmware: angry', 'Bolt from the blue!'];
const OUCH = ['Ow, my bolts!', 'Rude.', 'That dented me!', 'Error 418', 'Not the paint!'];

// the right-hand end of everything in a level (the sea past it is just sea)
function actionRight(sim) {
  let r = 12;
  for (const p of sim.plats) r = Math.max(r, p.x + p.w / 2 + (p.move ? p.move.ax : 0) + (p.slide > 0 ? 3.4 : 0));
  for (const o of sim.rounds) r = Math.max(r, o.x + o.r);
  for (const b of sim.bots) r = Math.max(r, b.x + b.r);
  return Math.min(sim.width, r + 1.8);
}
function topOf(sim) { let top = 4; for (const p of sim.plats) top = Math.max(top, p.top); for (const b of sim.bots) top = Math.max(top, b.y + b.r * 2); return top; }
// how the camera frames the battle: the whole fight when it fits, else it follows the action
function framing(level, sim) {
  const top = topOf(sim), w = actionRight(sim), padT = 64, padB = 98, above = top + 2.4 + DY * LANE, below = 1.0 + DY * -SEA_F;
  const zv = (H - padT - padB) / (above + below), zh = W / (w + 1.2 + DX * LANE);
  let z = Math.min(zv, zh), follow = false;
  if (z < 17 && G.zoom === 0) { z = Math.min(zv, Math.max(17, W / 18)); follow = W / z < w; }
  const sy0 = padT + (H - padT - padB) / 2 + (above - below) * z / 2;
  return { z, y: (sy0 - H / 2) / z, x: (w + DX * LANE) / 2, follow, half: W / 2 / z, w };
}
function focusX() {
  const s = G.sim, fr = G.frame;
  if (!fr.follow) return fr.x;
  const live = s.shots.find(o => o.alive);
  if (live) return live.x;
  if (s.state === 'think' || (s.turn === 'enemy' && s.state === 'fly')) return s.shooter ? s.shooter.x - fr.half * 0.4 : fr.x;
  return (s.shooter ? s.shooter.x : 5) + fr.half * 0.55;
}
function updateCamera(dt) {
  const fr = G.frame; camT.z = fr.z; camT.y = fr.y;
  camT.x = fr.follow ? clamp(focusX(), fr.half - 1.4, fr.w - fr.half + 1) : fr.x;
  const k = Math.min(1, dt * 3.5);
  cam.x += (camT.x - cam.x) * k; cam.y += (camT.y - cam.y) * k; cam.z += (camT.z - cam.z) * Math.min(1, dt * 5);
  view.shake = Math.max(0, view.shake - dt * 2.4); view.flash = Math.max(0, view.flash - dt * 1.6);
}
function opts() { return { tier: SAVE.tier, owned: SAVE.owned, mods: SAVE.mods, crew: SAVE.crew }; }
function startLevel(i) {
  hideAll(); G.idx = i; G.level = LEVELS[i]; G.sim = new Sim(G.level, opts()); G.mode = 'play'; G.paused = false; G.acc = 0; G.time = 0; G.ended = false; G.endT = 0;
  G.aiming = false; G.press = null; G.kb = false; G.weapon = 'ball'; G.bubbles = []; G.slow = 0; G.stop = 0; G.lastPath = null; G.path = []; G.petHappy = 0;
  parts.length = 0; trails.clear(); buildBg(G.level.theme, G.level.id);
  G.frame = framing(G.level, G.sim); cam.z = camT.z = G.frame.z; cam.y = camT.y = G.frame.y; cam.x = camT.x = G.frame.follow ? clamp(focusX(), G.frame.half - 1.4, G.frame.w - G.frame.half + 1) : G.frame.x;
  hud('hudLevel', `${i + 1}. ${G.level.name}`);
  $('#hud').classList.add('on'); $('#wbar').classList.add('on'); wbarSig = '';
  banner('YOUR TURN', `${G.sim.shooter.name} is up`, '#2ee6a6');
  if (G.level.hint && !SAVE.tips['lv' + G.level.id]) { showHint(G.level.hint, 7); SAVE.tips['lv' + G.level.id] = true; saveGame(); }
  else if (i === 0) showHint(G.level.hint, 6);
  say(`Level ${i + 1}: ${G.level.name}. ${G.level.foes.length} enemy bots. Par ${G.level.par}.`);
  $('#rotate').classList.toggle('on', G.frame.follow && H > W);
  soundscape();
}
function stopLevel() { G.mode = 'idle'; ambience(null); $('#hud').classList.remove('on'); $('#wbar').classList.remove('on'); $('#btnDet').classList.remove('on'); showHint(''); $('#rotate').classList.remove('on'); }
// your remote charge is out there: the next tap (anywhere) sets it off
const canDetonate = () => G.mode === 'play' && !G.paused && !G.ended && G.sim.shots.some(s => s.alive && s.def.remote && s.team === 'crew');
function detonate() { if (canDetonate() && G.sim.detonate()) { SFX.detonate(); buzz(40); return true; } return false; }
function banner(text, sub, col) { G.banner = { text, sub, col, t: 0 }; }

/* ---------------- events -> effects ---------------- */
function shake(v) { if (PR().shake && !calm()) view.shake = Math.max(view.shake, v); }
function botById(id) { return G.sim.bots.find(b => b.id === id); }
function handleEvent(e) {
  const f = clamp(36 / cam.z, 1, 1.9), sim = G.sim;
  switch (e.type) {
    case 'fire': { const fb = botById(e.id); if (fb) fb.recoilT = G.time; } fire(e.x, e.y, 6, 0.35); sparks(e.x, e.y, 6, '#fff3a0'); ringFx(e.x, e.y, 0.7, '#fff3a0'); smoke(e.x, e.y, 2, 0.4); puff(e.x, e.y, 6, '#ffffff', 2.5, 0.3, 0.45); shake(0.15); SFX.throw(e.weapon); buzz(10); if (e.team === 'crew') G.path = []; break;
    case 'bounce': {
      const soft = e.k === 'hippo' || e.k === 'duck' || e.k === 'buoy';
      sparks(e.x, e.y, Math.round(2 + Math.min(6, e.v / 3)), soft ? '#ffffff' : '#ffe36b'); SFX.bounce(e.k, e.v);
      if (soft) { const o = sim.rounds.find(r => Math.hypot(r.x - e.x, r.y - e.y) < r.r + 0.6); if (o) o.hitT = G.time; popText(e.x, e.y + 0.6, 'BOING', '#ffd23f', 0.42 * f, 0.7); }
      break;
    }
    case 'hit': {
      const b = botById(e.id), big = e.dmg >= 30;
      sparks(e.x, e.y, big ? 14 : 7, '#ffe36b'); scrap(e.x, e.y, big ? 6 : 3, b ? b.def.color : '#b9b5cc', 4, 2.5);
      popText(e.x, e.y + 0.9, `-${e.dmg}`, e.team === 'crew' ? '#ff8a96' : '#ffd23f', (big ? 0.62 : 0.48) * f);
      SFX.clank(big); shake(big ? 0.45 : 0.22); buzz(big ? 30 : 15);
      if (big && !calm()) G.stop = 0.07;
      if (b && !b.dead && b.k === 'rivet') { bubble(b.id, pick(['Yelp!', 'Arf?!', '*whimper*']), 1.2); SFX.bark(); }
      else if (b && !b.dead && Math.random() < 0.45) bubble(b.id, pick(OUCH), 1.3);
      break;
    }
    case 'boom': {
      ringFx(e.x, e.y, e.R * 0.9, '#ffd23f'); fire(e.x, e.y, e.big ? 18 : 12, e.big ? 0.9 : 0.7);
      smoke(e.x, e.y, e.big ? 12 : 8, e.big ? 1.3 : 1); sparks(e.x, e.y, e.big ? 24 : 16, '#ffcf4a');
      if (e.y < 1.2) splashFx(e.x, 12, false);
      if (!calm()) { view.flash = e.big ? 0.32 : 0.2; view.flashCol = '#fff3c8'; }
      shake(e.big ? 0.9 : 0.7); SFX.boom(e.big); buzz(e.big ? 70 : 50); break;
    }
    case 'splash': splashFx(e.x, 10, false, { k: e.weapon }); SFX.splash(false); break;
    case 'fizzle': puff(e.x, e.y, 4, 'rgba(255,255,255,0.8)', 1.5, 0.25, 0.45); break;
    case 'land': puff(e.x, e.y + 0.1, 5, 'rgba(255,255,255,0.75)', 2, 0.3, 0.5); SFX.bounce('raft', e.v); break;
    case 'grip': { const rv = sim.bots.find(o => o.k === 'rivet' && !o.dead); if (rv) { G.petHappy = 1.2; bubble(rv.id, 'Woof! Grip!', 1.2); SFX.bark(); sparks(e.x, e.y - 0.4, 5, '#7ff6ff'); } } break;
    case 'overboard': {
      splashFx(e.x, 26, true, { k: 'bot', col: e.color }); SFX.splash(true); SFX.ko(); shake(0.5); buzz(60);
      for (let i = 0; i < many(10); i++) addP({ k: 'bubble', x: e.x + (Math.random() - 0.5) * 0.8, y: -0.2 - Math.random() * 0.5, vy: 0.6 + Math.random(), r: 0.06 + Math.random() * 0.1, life: 1.5, t: -Math.random() * 0.6, ph: Math.random() * 6, d: LANE });
      popText(e.x, 2.6, e.team === 'foe' ? 'BOT OVERBOARD!' : 'MAN OVERBOARD!', e.team === 'foe' ? '#ff5fa2' : '#ff8a96', 0.75 * f, 1.6);
      if (e.team === 'foe' && e.last && !calm()) G.slow = 1.1;
      say(e.team === 'foe' ? 'Enemy bot knocked overboard!' : 'One of your crew went overboard!');
      break;
    }
    case 'ko': {
      ringFx(e.x, e.y, 2.2, '#ffd23f'); scrap(e.x, e.y, 16, e.color, 6, 4); sparks(e.x, e.y, 18, '#ffffff'); smoke(e.x, e.y, 8, 0.9); puff(e.x, e.y, 6, 'rgba(255,255,255,0.8)', 3, 0.5, 0.7);
      addP({ k: 'head', x: e.x, y: e.y + 0.6, vx: (Math.random() - 0.5) * 3, vy: 9, a: 0, va: (Math.random() - 0.5) * 16, r: e.r * 0.62, life: 2.4, t: 0, c: e.color, d: LANE });
      popText(e.x, e.y + 1.7, 'KO!', '#ffd23f', 0.8 * f, 1.4); SFX.ko(); SFX.boom(false); shake(0.6); buzz(60);
      if (!calm()) G.stop = 0.1;
      if (e.team === 'foe' && e.last && !calm()) G.slow = 1.1;
      say(e.team === 'foe' ? 'Enemy bot scrapped!' : 'One of your crew was scrapped!');
      break;
    }
    case 'stick': {
      sparks(e.x, e.y, 6, '#ffb03f'); SFX.stick();
      const b = e.id && botById(e.id); if (b) { popText(e.x, e.y + 0.7, 'TAGGED!', '#ffb03f', 0.5 * f, 1); bubble(b.id, pick(['Get it off!', 'Uh oh.', 'Is that… ticking?', 'Not cool!']), 1.4); }
      if (!SAVE.tips.detonate) { SAVE.tips.detonate = true; saveGame(); showHint('Tap anywhere (or press Space) to set it off!', 4); }
      break;
    }
    case 'split': puff(e.x, e.y, 8, 'rgba(201,160,255,0.9)', 2.5, 0.35, 0.5); sparks(e.x, e.y, 10, '#c9a0ff'); ringFx(e.x, e.y, 0.9, '#c9a0ff'); SFX.split(); break;
    case 'heal': {
      const b = botById(e.id), g = botById(e.from);
      popText(e.x, e.y + 1.2, `+${e.n}`, '#2ee6a6', 0.55 * f, 1.3); sparks(e.x, e.y + 0.4, 10, '#7ff6c8'); SFX.heal();
      if (g) bubble(g.id, pick(['There you go, dear!', 'All patched up!', 'Hold still, sweetie.', 'Eat your vegetables!', 'Back in one piece!']), 1.5);
      if (b) say(`Granny patched up ${b.name}: ${e.n} health.`);
      break;
    }
    case 'shed': {
      const b = botById(e.id);
      scrap(e.x, e.y, 10, '#ffd23f', 7, 5); sparks(e.x, e.y, 14, '#ffd23f'); popText(e.x, e.y + 1.4, 'ARMOUR OFF!', '#ffd23f', 0.62 * f, 1.5);
      SFX.shed(); shake(0.5); buzz(40);
      if (b) bubble(b.id, e.left === 2 ? pick(['My shiny plates!', 'Just a scratch!', 'You will pay for that!']) : pick(['I feel… lighter?', 'Uh oh. Wobbly.', 'Not my last plate!']), 1.6);
      if (!SAVE.tips.shed) { SAVE.tips.shed = true; saveGame(); showHint('Armour off! Bosses get easier to shove as they lose their plates. Try knocking it into the sea!', 5); }
      say(e.left === 2 ? 'The boss lost some armour.' : 'The boss lost its last armour plate! It is easy to shove now.');
      break;
    }
    case 'wave': banner('REINFORCEMENTS!', e.text, '#ff8a3d'); SFX.horn(); shake(0.3); say('Reinforcements! ' + e.text); break;
    case 'turn': {
      const mine = e.turn === 'player', b = botById(e.id);
      banner(mine ? 'YOUR TURN' : 'ENEMY TURN', b ? (mine ? `${b.name} is up` : e.volley > 1 ? `${b.name} fires ${e.volley} at once!` : `${b.name} takes aim`) : '', mine ? '#2ee6a6' : '#ff5f6f');
      SFX.turn(mine); wbarSig = '';
      if (!mine && b && Math.random() < 0.6) bubble(b.id, pick(TAUNTS), 1.4);
      if (mine) { G.weapon = sim.ammo[G.weapon] > 0 ? G.weapon : 'ball'; say(`Your turn: ${b.name}. Shot ${sim.shotsTaken + 1}, par ${sim.level.par}.`); }
      else say(`Enemy turn: ${b ? b.name : ''}.`);
      if (G.path.length > 4) G.lastPath = G.path; G.path = [];
      break;
    }
  }
}

/* ---------------- main update ---------------- */
let wbarSig = '';
function update(dt) {
  dt = Math.min(dt, 0.05);
  if (G.mode === 'story') { updateStory(dt); return; }
  if (bg) bg.t += dt;
  if (G.mode === 'menu' && G.menuSim) { const s = G.menuSim; for (let i = 0; i < 2; i++) { s.t += DT; s.movePlats(); s.stepBots(); } updateParts(dt); return; }
  if (G.mode !== 'play') { updateParts(dt); return; }
  if (G.paused) return;
  const s = G.sim;
  if (G.slow > 0) G.slow -= dt;
  if (G.stop > 0) { G.stop -= dt; dt = 0; }
  const scale = G.slow > 0 ? 0.3 : 1, sd = dt * scale;
  G.time += sd; updateParts(sd);
  G.acc += sd; let n = 0;
  while (G.acc >= DT && n < 24) {
    s.step(); G.acc -= DT; n++;
    if (n % 2 === 0) recordTrails(s);
    const mine = s.shots.find(o => o.alive && o.team === 'crew'); if (mine && G.path.length < 400 && n % 2 === 0) G.path.push({ x: mine.x, y: mine.y });
  }
  if (n === 24) G.acc = 0;
  for (const e of s.drain()) handleEvent(e);
  // smoke behind rockets, spray off jet skis, a ticking fuse
  if (!calm()) {
    for (const o of s.shots) if (o.alive) {
      if ((o.type === 'rocket' || o.type === 'missile') && Math.random() < sd * 40) addP({ k: 'smoke', x: o.x - o.vx * 0.02, y: o.y - o.vy * 0.02, vx: 0, vy: 0.4, r: 0.18, life: 0.8, t: 0 });
      if (o.fuse >= 0 && Math.random() < sd * 8) SFX.fuse();
    }
    for (const p of s.plats) if (p.k === 'jet' && Math.random() < sd * 18) { const dir = -Math.sign(p.dx) || 1; addP({ k: 'drop', x: p.x + dir * p.w / 2, y: 0.1, vx: dir * (2 + Math.random() * 2), vy: 2 + Math.random() * 2, r: 0.06 + Math.random() * 0.05, life: 1.2, t: 0, d: LANE + (Math.random() - 0.5) }); }
    for (const o of s.shots) if (o.alive && o.type === 'zap' && Math.random() < sd * 30) sparks(o.x, o.y, 1, '#bffcff');
    // smoke off the lava rocks
    if (bg.th.lava) for (const p of s.plats) if (p.k === 'basalt' && Math.random() < sd * 2) smoke(p.x + (Math.random() - 0.5) * p.w, p.top + 0.1, 1, 0.5);
  }
  // the storm: now and then, lightning and a thunderclap
  weather(dt);
  for (const b of G.bubbles) b.t += sd; G.bubbles = G.bubbles.filter(b => b.t < b.life);
  if (G.petHappy > 0) G.petHappy -= sd;
  if (G.banner) { G.banner.t += dt; if (G.banner.t > 1.6) G.banner = null; }
  updateCamera(dt);
  if (G.hintT > 0) { G.hintT -= dt; if (G.hintT <= 0) showHint(''); }
  if ((s.state === 'won' || s.state === 'lost') && !G.ended) {
    G.endT += dt;
    if (G.endT > (s.state === 'won' ? 1.2 : 1.4)) {
      G.ended = true; $('#btnDet').classList.remove('on');
      // beating a world's boss for the first time plays its outro cutscene first
      const out = s.state === 'won' && G.level.boss && WORLDS[G.level.world].outro;
      if (out && !SAVE.seen[out]) playStory(out, () => { SAVE.seen[out] = true; saveGame(); onEnd(s); }); else onEnd(s);
    }
  }
  // hud
  hud('hudShots', `<b>${s.shotsTaken}</b><small>/ par ${s.level.par}</small>`);
  $('#hudShots').classList.toggle('over', s.shotsTaken > s.level.par);
  hud('hudCredits', `⚙ ${fmtN(SAVE.credits)}`);
  $('#btnDet').classList.toggle('on', canDetonate());
  syncWbar();
}
function weather(dt) {
  if (!bg || !bg.th.storm || calm()) return;
  G.boltT = (G.boltT === undefined ? 4 : G.boltT) - dt;
  if (G.boltT <= 0) { G.boltT = 5 + Math.random() * 8; lightning(); }
}
function lightning() {
  bg.bolt = { t: bg.t, x: 0.1 + Math.random() * 0.8, seed: (Math.random() * 1e6) | 0 }; if (layers.back) layers.back.at = -9;
  view.flash = Math.max(view.flash, 0.28); view.flashCol = '#e8eeff'; SFX.thunder(0.15 + Math.random() * 0.5);
}

/* ---------------- the weapon bar ---------------- */
function syncWbar() {
  const s = G.sim, mine = s.turn === 'player' && s.state === 'aim', sig = PLAYER_WEAPONS.map(w => s.ammo[w]).join(',') + '|' + G.weapon + '|' + mine;
  if (sig === wbarSig) return; wbarSig = sig;
  const box = $('#wbar'); box.textContent = ''; box.classList.toggle('wait', !mine);
  PLAYER_WEAPONS.forEach((w, i) => {
    const d = WEAPONS[w], owned = w === 'ball' || SAVE.owned[w], n = s.ammo[w];
    const b = document.createElement('button'); b.className = 'wbtn' + (G.weapon === w ? ' on' : '') + (owned ? '' : ' locked') + (owned && !(n > 0) ? ' empty' : '');
    b.appendChild(shotIcon(w, 40));
    b.insertAdjacentHTML('beforeend', `<span class="key">${i + 1}</span><b>${d.name}</b><small>${!owned ? `🔒 ${d.cost}` : n === Infinity ? '∞' : `× ${n}`}</small>`);
    b.title = d.tip;
    b.setAttribute('aria-label', `${d.name}: ${!owned ? 'locked, buy it in the Workshop' : n === Infinity ? 'unlimited' : n + ' left'}${G.weapon === w ? ', selected' : ''}`);
    b.setAttribute('aria-pressed', String(G.weapon === w));
    b.onclick = () => selectWeapon(w);
    box.appendChild(b);
  });
}
function selectWeapon(w) {
  const s = G.sim; if (!s || G.mode !== 'play') return;
  auInit();
  if (w !== 'ball' && !SAVE.owned[w]) { SFX.deny(); showHint(`${WEAPONS[w].name}s are sold in the Workshop for ${WEAPONS[w].cost} ⚙. Win battles to earn credits.`, 4); return; }
  if (!(s.ammo[w] > 0)) { SFX.deny(); showHint(`No ${WEAPONS[w].name.toLowerCase()}s left this battle.`, 3); return; }
  if (G.weapon !== w) { G.weapon = w; SFX.swap(); wbarSig = ''; say(`${WEAPONS[w].name} ready.`); if (!SAVE.tips['w_' + w]) { SAVE.tips['w_' + w] = true; saveGame(); showHint(`${WEAPONS[w].name}: ${WEAPONS[w].tip}`, 6); } }
}
const iconCache = {};
function shotIcon(w, px) {
  const key = w + px, d = Math.min(window.devicePixelRatio || 1, 2);
  let src = iconCache[key];
  if (!src) {
    src = document.createElement('canvas'); src.width = src.height = Math.round(px * d);
    const c = src.getContext('2d'); c.scale(d, d); c.translate(px / 2, px / 2);
    const r = WEAPONS[w].r, k = (w === 'rocket' || w === 'missile' ? 0.2 : 0.3) * px / r; c.scale(k, -k); if (w === 'rocket' || w === 'missile') c.rotate(0.6);
    drawShotShape(c, w, r, 0.3, { lw: 2.4 / k, flame: false, spin: 0.4 });
    iconCache[key] = src;
  }
  const cv = document.createElement('canvas'); cv.width = src.width; cv.height = src.height; cv.style.width = cv.style.height = px + 'px'; cv.getContext('2d').drawImage(src, 0, 0); cv.setAttribute('aria-hidden', 'true');
  return cv;
}
// look: a boss's look (see BOSS_LOOKS in js/core.js)
function botIcon(k, px, look) {
  const cv = document.createElement('canvas'), d = Math.min(window.devicePixelRatio || 1, 2); cv.width = cv.height = Math.round(px * d); cv.style.width = cv.style.height = px + 'px';
  const L = BOSS_LOOKS[look || (k === 'boss' ? 'admiral' : '')] || {}, c = cv.getContext('2d'), sc = px / (L.r ? 2.1 : 1.7); c.scale(d, d); c.translate(px / 2, px * 0.94); c.scale(sc, -sc); if (!BOTS[k].crew) c.scale(-1, 1);
  drawBotShape(c, k, { t: 0.4, ang: 0.35, lw: 2.6 / sc, look, col: L.color, weapon: L.weapon }); cv.setAttribute('aria-hidden', 'true'); return cv;
}

/* ---------------- drawing ---------------- */
// the aim: an arrow out of the shooter's launcher, a short dotted guide, and the numbers
function drawAim(c, s, t) {
  const b = s.shooter; if (!b) return;
  const z = cam.z, d = s.W[G.weapon], a = G.aim.a, p = G.aim.p, ca = Math.cos(a), sa = Math.sin(a), reach = b.r * CraftWars.MUZZLE;
  const ox = b.x + ca * reach, oy = b.y + b.r * 0.55 + sa * reach, v = p * d.vmax;
  // the guide: just the start of the arc (or more of it, in settings)
  const long = PR().guide === 'long', T = long ? 1.0 : 0.38;
  for (let tt = 0.04, n = 0; tt < T; tt += 0.045, n++) {
    const x = ox + ca * v * tt, y = oy + sa * v * tt - 0.5 * 10 * d.g * tt * tt, q = P3(x, y, LANE);
    c.globalAlpha = 1 - tt / T * 0.85; c.beginPath(); c.arc(q.x, q.y, Math.max(2.5, z * (0.12 - n * 0.002)), 0, 6.3); c.fillStyle = '#fff'; c.fill(); inkStroke(c, 2);
  }
  c.globalAlpha = 1;
  // the power arrow
  const L = 0.8 + p * 2.4, sp = P3(ox, oy, LANE), ep = P3(ox + ca * L, oy + sa * L, LANE), ang = Math.atan2(ep.y - sp.y, ep.x - sp.x), len = Math.hypot(ep.x - sp.x, ep.y - sp.y), hw = Math.max(7, z * 0.22);
  c.save(); c.translate(sp.x, sp.y); c.rotate(ang);
  c.beginPath(); c.moveTo(0, -hw * 0.45); c.lineTo(len - hw, -hw * 0.45); c.lineTo(len - hw, -hw); c.lineTo(len, 0); c.lineTo(len - hw, hw); c.lineTo(len - hw, hw * 0.45); c.lineTo(0, hw * 0.45); c.closePath();
  const g = c.createLinearGradient(0, 0, len, 0); g.addColorStop(0, '#2ee6a6'); g.addColorStop(0.6, '#ffd23f'); g.addColorStop(1, p > 0.85 ? '#ff5f6f' : '#ffb03f');
  c.globalAlpha = 0.92; c.fillStyle = g; c.fill(); c.globalAlpha = 1; inkStroke(c, 3); c.restore();
  // numbers, by the arrow
  const deg = Math.round(a * 180 / Math.PI), txt = `${deg}°  ${Math.round(p * 100)}%`;
  c.font = '400 18px "Lilita One",sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineJoin = 'round';
  const tx = ep.x + Math.cos(ang) * 30, ty = ep.y + Math.sin(ang) * 22 - 6; c.lineWidth = 5; c.strokeStyle = INK; c.strokeText(txt, tx, ty); c.fillStyle = '#fff'; c.fillText(txt, tx, ty);
  // where your finger started and where it is
  if (G.press) { c.save(); c.setLineDash([4, 6]); c.beginPath(); c.moveTo(G.press.x, G.press.y); c.lineTo(G.press.cx, G.press.cy); c.lineWidth = 3; c.strokeStyle = 'rgba(255,255,255,0.75)'; c.stroke(); c.restore(); c.beginPath(); c.arc(G.press.x, G.press.y, 9, 0, 6.3); c.fillStyle = 'rgba(255,255,255,0.6)'; c.fill(); inkStroke(c, 2.5); }
}
function drawLastPath(c) {
  const lp = G.lastPath; if (!lp || !PR().ghost) return;
  c.save(); c.setLineDash([3, 8]); c.lineWidth = 3; c.strokeStyle = 'rgba(255,255,255,0.6)'; c.lineCap = 'round'; c.beginPath();
  lp.forEach((p, i) => { const q = P3(p.x, p.y, LANE); i ? c.lineTo(q.x, q.y) : c.moveTo(q.x, q.y); }); c.stroke(); c.restore();
}
function drawBanner(c) {
  const b = G.banner; if (!b) return;
  const t = b.t, k = t < 0.25 ? t / 0.25 : t > 1.25 ? 1 - (t - 1.25) / 0.35 : 1, s = Math.min(W, H) < 500 ? 0.7 : 1;
  if (k <= 0) return;
  c.save(); c.globalAlpha = clamp(k, 0, 1); c.translate(W / 2 + (1 - k) * (t < 0.5 ? -60 : 60), H * 0.34); c.rotate(-0.04); c.scale(s * (0.8 + 0.2 * Math.min(1, t / 0.25)), s * (0.8 + 0.2 * Math.min(1, t / 0.25)));
  c.font = '400 64px "Lilita One",sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineJoin = 'round';
  c.lineWidth = 14; c.strokeStyle = INK; c.strokeText(b.text, 0, 4); c.strokeText(b.text, 0, 0); c.fillStyle = b.col; c.fillText(b.text, 0, 0);
  if (b.sub) { c.font = '600 22px "Fredoka",sans-serif'; c.lineWidth = 6; c.strokeText(b.sub, 0, 46); c.fillStyle = '#fff'; c.fillText(b.sub, 0, 46); }
  c.restore();
}
function render() {
  const c = cx; c.setTransform(DPR, 0, 0, DPR, 0, 0);
  if (G.mode === 'story') { drawStory(c); return; }
  if (G.mode === 'menu') { drawMenuScene(c); return; }
  if (G.mode !== 'play' || !G.sim) { c.fillStyle = '#2a1450'; c.fillRect(0, 0, W, H); return; }
  const s = G.sim, t = G.time;
  c.save();
  if (view.shake > 0.01) c.translate((Math.random() - .5) * view.shake * 14, (Math.random() - .5) * view.shake * 14);
  drawScene(c, s, t);
  if (s.turn === 'player' && s.state === 'aim') { drawLastPath(c); if (G.aiming) drawAim(c, s, t); }
  drawParts(c);
  drawAmbient(c, bg.th, bg.t);
  drawHud3D(c, s, t);
  c.restore();
  drawBanner(c);
  if (view.flash > 0) { c.globalAlpha = view.flash; c.fillStyle = view.flashCol; c.fillRect(0, 0, W, H); c.globalAlpha = 1; }
  if (G.slow > 0) { c.globalAlpha = Math.min(0.35, G.slow); const vg = c.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.3, W / 2, H / 2, Math.max(W, H) * 0.7); vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(20,6,40,0.9)'); c.fillStyle = vg; c.fillRect(0, 0, W, H); c.globalAlpha = 1; }
}
// behind the menus: your own craft bobbing on the sea, a raft of bad bots across the water
function menuSim() {
  const key = SAVE.tier + ':' + !!SAVE.crew.gran; if (G.menuSim && G.menuSim._tier === key) return G.menuSim;
  const s = new Sim(LEVELS[0], opts()); s._tier = key; G.menuSim = s; buildBg('tropic', 3); return s;
}
function drawMenuScene(c) {
  const s = menuSim(); if (!bg || bg.theme !== 'tropic') buildBg('tropic', 3);
  const fr = framing(LEVELS[0], s); cam.z = fr.z * 1.05; cam.y = fr.y; cam.x = fr.follow ? 5 + fr.half * 0.9 : fr.x;
  drawScene(c, s, bg.t); drawParts(c); drawAmbient(c, bg.th, bg.t);
  c.fillStyle = 'rgba(42,20,80,0.18)'; c.fillRect(0, 0, W, H);
}
