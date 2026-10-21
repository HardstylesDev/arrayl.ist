/* de.bug: menus, the shop, placing and upgrading robots, abilities, rounds, saving. The rules live in core.js. */
(function () {
"use strict";
const { Game } = window.DB, { TOWERS, CATS, BY_ID } = window.DBTowers, { MAPS, DIFFS, W, H } = window.DBMaps, D = window.DBDraw;
const $ = s => document.querySelector(s), KEY = 'arrayl.ist:debug:save:v1', STEP = 1 / 60;
const PCOL = ['#ff5fa2', '#3ec1ff', '#2ee6a6'], TARGETS = ['first', 'last', 'close', 'strong'], SPEEDS = [1, 2, 3, 5, 10];
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const money = n => '$' + Math.floor(n).toLocaleString('en-US');

/* ---------------- save ---------------- */
let save = { snd: true, run: null, best: {}, medals: {} };
try { const s = JSON.parse(localStorage.getItem(KEY)); if (s && typeof s === 'object') save = Object.assign(save, s); } catch (e) { /* private mode */ }
if (!save.best || typeof save.best !== 'object') save.best = {}; if (!save.medals || typeof save.medals !== 'object') save.medals = {};
if (save.run && !(Array.isArray(save.run.towers) && save.run.towers.every(t => t && Object.prototype.hasOwnProperty.call(BY_ID, t.id)))) save.run = null;     // a run from before the robots were redesigned
function persist() { try { localStorage.setItem(KEY, JSON.stringify(save)); } catch (e) { /* full or blocked */ } }

/* ---------------- sound: tiny synth blips ---------------- */
let AC = null, lastPop = 0;
function tone(f, d, type, vol, slide) {
  if (!save.snd) return;
  try {
    AC = AC || new (window.AudioContext || window.webkitAudioContext)(); if (AC.state === 'suspended') AC.resume();
    const o = AC.createOscillator(), g = AC.createGain(), t = AC.currentTime; o.type = type || 'square'; o.frequency.setValueAtTime(f, t); if (slide) o.frequency.exponentialRampToValueAtTime(slide, t + d);
    g.gain.setValueAtTime(vol || 0.05, t); g.gain.exponentialRampToValueAtTime(0.0001, t + d); o.connect(g).connect(AC.destination); o.start(t); o.stop(t + d);
  } catch (e) { /* no audio */ }
}
const SFX = {
  pop() { const n = performance.now(); if (n - lastPop < 45) return; lastPop = n; tone(500 + Math.random() * 500, 0.06, 'square', 0.025, 200); },
  big() { tone(160, 0.35, 'sawtooth', 0.07, 50); },
  place() { tone(300, 0.08, 'square', 0.05, 600); },
  up() { tone(400, 0.08, 'square', 0.05); setTimeout(() => tone(700, 0.12, 'square', 0.05), 70); },
  sell() { tone(700, 0.1, 'triangle', 0.06, 300); },
  leak() { tone(120, 0.25, 'sawtooth', 0.06, 70); },
  round() { tone(520, 0.1, 'triangle', 0.06); setTimeout(() => tone(780, 0.15, 'triangle', 0.06), 90); },
  ability() { tone(200, 0.4, 'sawtooth', 0.07, 900); },
  no() { tone(150, 0.12, 'square', 0.05); },
};
function sndButtons() { document.querySelectorAll('.sndbtn').forEach(b => b.textContent = save.snd ? '🔊' : '🔇'); }
document.querySelectorAll('.sndbtn').forEach(b => b.onclick = () => { save.snd = !save.snd; persist(); sndButtons(); });
sndButtons();

/* ---------------- state ---------------- */
const cv = $('#game'), ctx = cv.getContext('2d');
let G = null, bg = null, fx = new D.FX(), view = { s: 1, ox: 0, oy: 0 }, speed = 1, auto = false, paused = false, acc = 0, clock = 0;
let placing = null, ghost = null, sel = null, cat = 'all', autoT = 0, refreshT = 0, ended = false;
let aiming = null, targeting = null, cursor = null;     // a bot waiting for its aim point / an ability waiting for its spot

/* ---------------- layout ---------------- */
function layout() {
  const dpr = Math.min(2, window.devicePixelRatio || 1), iw = innerWidth, ih = innerHeight;
  cv.width = Math.round(iw * dpr); cv.height = Math.round(ih * dpr);
  const portrait = matchMedia('(orientation:portrait) and (max-width:820px)').matches;
  const top = $('#top').offsetHeight || 60;
  let aw, ah, ax = 0;
  if (portrait) {
    const want = iw * D.STAGE_H / D.STAGE_W, ph = Math.max(200, Math.min(ih * 0.42, ih - top - want));
    document.documentElement.style.setProperty('--ph', ph + 'px');
    aw = iw; ah = ih - ph - top;
  } else { aw = iw - ($('#panel').offsetWidth || 0); ah = ih - top; }
  // the stage has an empty strip at the top (room for tall things at the back): let it slide under the floating top bar
  const SW = D.STAGE_W, SH = D.STAGE_H, TUCK = 34, s = Math.min(aw / SW, ah / (SH - TUCK));
  const oy = top - TUCK * s + (ah + TUCK * s - SH * s) / 2;
  view = { s: s * dpr, ox: (ax + (aw - SW * s) / 2) * dpr, oy: oy * dpr, css: s, dpr };
}
addEventListener('resize', layout);
function toField(e) { const r = cv.getBoundingClientRect(); return D.unproject(((e.clientX - r.left) * view.dpr - view.ox) / view.s, ((e.clientY - r.top) * view.dpr - view.oy) / view.s); }
function toast(msg) { const t = $('#toast'); t.textContent = msg; t.classList.add('on'); clearTimeout(toast.h); toast.h = setTimeout(() => t.classList.remove('on'), 1600); }

/* ---------------- title ---------------- */
function title() {
  G = null; show('title'); $('#top').classList.remove('on'); $('#panel').classList.remove('on'); $('#abilities').innerHTML = '';
  const cont = $('#cont'); cont.innerHTML = '';
  const r = save.run, rm = r && MAPS.find(m => m.id === r.map);
  if (rm && DIFFS[r.diff]) {
    const b = document.createElement('button'); b.className = 'btn mint';
    b.innerHTML = `▶ Continue · ${esc(rm.name)} · ${esc(DIFFS[r.diff].name)} · round ${r.round + 1}`;
    b.onclick = () => start(null, null, r); cont.appendChild(b);
  }
  const box = $('#maps'); box.innerHTML = '';
  for (const m of MAPS) {
    const el = document.createElement('div'); el.className = 'map';
    el.innerHTML = `<span class="lvl">${esc(m.diff)}</span><h3>${esc(m.name)}</h3><p>${esc(m.desc)}</p><div class="ds"></div>`;
    el.insertBefore(D.thumb(m, 460), el.firstChild);
    for (const [id, d] of Object.entries(DIFFS)) {
      const k = m.id + ':' + id, b = document.createElement('button'), best = save.best[k];
      b.className = id + (save.medals[k] ? ' medal' : '');
      b.innerHTML = `${esc(d.name)}<small>${save.medals[k] ? '★ beaten' + (best > d.rounds ? ' · ' + best : '') : best ? 'best ' + best : d.rounds + ' rounds'}</small>`;
      b.onclick = () => start(m.id, id); el.querySelector('.ds').appendChild(b);
    }
    box.appendChild(el);
  }
}
function show(id) { document.querySelectorAll('.screen').forEach(s => s.classList.toggle('on', s.id === id)); }

/* ---------------- starting a game ---------------- */
function start(mapId, diffId, snap) {
  G = snap ? Game.restore(snap) : new Game(mapId, diffId);
  if (!snap) { save.run = G.snapshot(); persist(); }
  bg = D.background(G.map); fx = new D.FX(); speed = 1; paused = false; acc = 0; placing = null; ghost = null; sel = null; ended = false; autoT = 0; aiming = null; targeting = null;
  show(''); $('#top').classList.add('on'); $('#panel').classList.add('on');
  buildTabs(); shopMode(); layout(); hud(); abilityBar();
}
function restart() { const m = G.map.id, d = G.diffId; save.run = null; start(m, d); }

/* ---------------- the shop: one list, filtered by category ---------------- */
function buildTabs() {
  const tabs = $('#tabs'); tabs.innerHTML = '';
  for (const c of [{ id: 'all', name: 'All', color: '#2a1450' }].concat(CATS)) { const b = document.createElement('button'); b.textContent = c.name; b.style.setProperty('--c', c.color); b.className = c.id === cat ? 'on' : ''; b.onclick = () => { cat = c.id; buildTabs(); }; tabs.appendChild(b); }
  buildGrid();
}
function buildGrid() {
  const grid = $('#grid'); grid.innerHTML = '';
  for (const def of TOWERS.filter(t => cat === 'all' || t.cat === cat)) {
    const c = CATS.find(x => x.id === def.cat), b = document.createElement('button'); b.className = 'tb'; b.dataset.id = def.id; b.title = def.desc; b.style.setProperty('--c', c.color);
    b.appendChild(D.icon(def, 52));
    b.insertAdjacentHTML('beforeend', `<span class="tx"><b>${esc(def.name)}</b><em>${esc(def.desc)}</em></span><small></small>${def.water === 'only' ? '<span class="w" title="Water only">💧</span>' : ''}${def.aim ? '<span class="w a" title="You choose where it aims">🎯</span>' : ''}`);
    b.onclick = () => pickTower(def.id); grid.appendChild(b);
  }
  refreshShop();
}
function refreshShop() {
  if (!G) return;
  document.querySelectorAll('.tb').forEach(b => { const def = BY_ID[b.dataset.id], c = G.price(def.cost, -999, -999); b.querySelector('small').textContent = money(c); b.classList.toggle('poor', G.cash < c); b.classList.toggle('on', placing === def.id); });
}
function pickTower(id) {
  if (placing === id) { placing = null; ghost = null; refreshShop(); tip(); return; }
  const def = BY_ID[id]; if (G.cash < G.price(def.cost, -999, -999)) { toast('Not enough cash'); SFX.no(); return; }
  sel = null; aiming = null; targeting = null; shopMode(); placing = id; ghost = null; refreshShop();
  tip(`${def.name}: ${def.desc}` + (def.water === 'only' ? ' Water only.' : '') + ' Tap next to the track' + (matchMedia('(pointer:coarse)').matches ? ', then tap again to place.' : '.'));
}
function tip(s) { $('#shopTip').textContent = s || 'Pick a robot, then tap next to the track.'; }
function shopMode() { $('#shop').hidden = false; $('#shop').style.display = ''; $('#info').hidden = true; }

/* ---------------- the robot panel ---------------- */
function select(t) {
  sel = t; placing = null; ghost = null;
  if (!t) { aiming = null; shopMode(); refreshShop(); tip(); return; }
  $('#shop').style.display = 'none'; $('#info').hidden = false;
  infoPanel();
}
function infoPanel() {
  const t = sel; if (!t) return;
  const pic = $('#ipic'), dpr = Math.min(2, window.devicePixelRatio || 1); if (pic.width !== 64 * dpr) { pic.width = pic.height = 64 * dpr; }
  const c = pic.getContext('2d'); c.setTransform(dpr, 0, 0, dpr, 0, 0); c.clearRect(0, 0, 64, 64); D.portrait(c, t.def, t.up, 64, clock);
  $('#iname').textContent = t.def.name; $('#ipops').textContent = `${t.pops.toLocaleString('en-US')} pops · ${t.up.join('-')}`;
  const box = $('#paths');
  if (box.children.length !== 3) { box.innerHTML = ''; for (let p = 0; p < 3; p++) { const d = document.createElement('div'); d.className = 'path'; d.style.setProperty('--pc', PCOL[p]); d.innerHTML = '<div class="pips"></div><span class="cur"></span><b></b><p></p><button></button>'; d.querySelector('button').onclick = () => upgrade(p); box.appendChild(d); } }
  for (let p = 0; p < 3; p++) {
    const d = box.children[p], tier = t.up[p], next = tier < 5 ? t.def.paths[p][tier] : null, cost = G.upgradeCost(t, p);
    d.querySelector('.pips').innerHTML = [0, 1, 2, 3, 4].map(i => `<i class="${i < tier ? 'on' : ''}"></i>`).join('');
    d.querySelector('.cur').textContent = tier ? t.def.paths[p][tier - 1].name : '';
    d.classList.toggle('locked', !!next && cost === null);
    const btn = d.querySelector('button');
    if (!next) { d.querySelector('b').textContent = 'Fully upgraded'; d.querySelector('p').textContent = ''; btn.textContent = 'MAX'; btn.disabled = true; }
    else { d.querySelector('b').textContent = next.name; d.querySelector('p').textContent = next.desc; btn.textContent = cost === null ? 'Path locked' : money(cost); btn.disabled = cost === null || G.cash < cost; }
  }
  const am = $('#btnAim'); am.hidden = !t.def.aim; am.textContent = aiming === t ? 'Tap the map…' : t.def.aim === 'patrol' ? '🛩 Set patrol spot' : '🎯 Set aim';
  const tb = $('#btnTarget'); tb.hidden = !t.st.attacks.some(a => !a.aimed && a.kind !== 'spike' && a.kind !== 'sentry' && a.kind !== 'runner'); tb.textContent = '🎯 ' + t.target[0].toUpperCase() + t.target.slice(1);
  const ab = $('#btnAbility'), A = t.st.ability; ab.hidden = !A;
  if (A) { ab.textContent = t.abilityCd > 0 ? `${A.name} · ${Math.ceil(t.abilityCd)}s` : targeting === t ? 'Tap a spot…' : `⚡ ${A.name}${A.target === 'point' ? ' (pick a spot)' : ''}`; ab.disabled = t.abilityCd > 0; }
  $('#btnSell').textContent = 'Sell ' + money(G.sellValue(t));
}
function upgrade(p) {
  if (!sel) return; const c = G.upgradeCost(sel, p);
  if (c === null) { toast('Only one path past tier 2, and two paths at most'); SFX.no(); return; }
  if (G.cash < c) { toast('Not enough cash'); SFX.no(); return; }
  G.upgrade(sel, p); SFX.up(); select(sel); abilityBar();
}
$('#btnClose').onclick = () => select(null);
$('#btnSell').onclick = () => { if (!sel) return; G.sell(sel); SFX.sell(); select(null); abilityBar(); hud(); };
$('#btnTarget').onclick = () => { if (!sel) return; sel.target = TARGETS[(TARGETS.indexOf(sel.target) + 1) % 4]; infoPanel(); };
$('#btnAbility').onclick = () => { if (sel) useAbility(sel); };
$('#btnAim').onclick = () => { if (sel) startAim(sel); };
function startAim(t) { aiming = t; targeting = null; toast(t.def.aim === 'patrol' ? 'Tap where it should patrol' : 'Tap where it should aim'); if (sel) infoPanel(); }

/* ---------------- abilities ---------------- */
function abilityBar() {
  const box = $('#abilities'); box.innerHTML = ''; if (!G) return;
  G.towers.filter(t => t.st.ability).slice(0, 12).forEach((t, i) => {
    const b = document.createElement('button'); b.className = 'abtn'; b.title = t.st.ability.name; b._t = t;
    const pc = document.createElement('canvas'), dpr = Math.min(2, window.devicePixelRatio || 1); pc.width = pc.height = 44 * dpr; const x = pc.getContext('2d'); x.scale(dpr, dpr); D.portrait(x, t.def, t.up, 44);
    b.appendChild(pc); b.insertAdjacentHTML('beforeend', `<i></i>${i < 9 ? `<b>${i + 1}</b>` : ''}`);
    b.onclick = () => useAbility(t); box.appendChild(b);
  });
}
function useAbility(t) {
  const A = t.st.ability; if (!A) return;
  if (t.abilityCd > 0) { toast(`${A.name}: ${Math.ceil(t.abilityCd)}s`); return; }
  if (A.target === 'point') { if (targeting === t) { targeting = null; toast('Cancelled'); } else { targeting = t; aiming = null; toast(`${A.name}: tap a spot on the map`); } if (sel) infoPanel(); return; }
  if (G.useAbility(t)) { SFX.ability(); if (sel === t) infoPanel(); } else toast('Nothing to hit');
}

/* ---------------- top bar ---------------- */
let lastLives = 0;
function hud() {
  if (!G) return;
  $('#cash').textContent = Math.floor(G.cash).toLocaleString('en-US'); $('#lives').textContent = Math.max(0, G.lives);
  if (G.lives < lastLives) { const c = $('#lives').parentNode; c.classList.remove('hurt'); void c.offsetWidth; c.classList.add('hurt'); }
  lastLives = G.lives;
  $('#round').textContent = Math.max(1, G.round + (G.wave ? 1 : 0)); $('#roundOf').textContent = G.won ? ' freeplay' : '/' + G.diff.rounds;
  const go = $('#btnGo'); go.textContent = !G.wave ? '▶' : '⏩'; go.classList.toggle('ff', G.wave && speed > 1);
  go.title = !G.wave ? 'Start the next round' : 'Change speed';
  const sp = $('#btnSpeed'); sp.textContent = speed + '×'; sp.classList.toggle('ff', speed > 1);
  $('#btnAuto').classList.toggle('on', auto);
  for (const b of $('#abilities').children) { const t = b._t, A = t.st.ability; if (!A) continue; b.querySelector('i').style.height = (t.abilityCd > 0 ? 100 * t.abilityCd / A.cd : 0) + '%'; b.classList.toggle('ready', t.abilityCd <= 0); }
}
function go() {
  if (!G || G.over) return;
  if (!G.wave) { G.startRound(); SFX.round(); }
  else cycleSpeed();
  hud();
}
$('#btnGo').onclick = go;
function cycleSpeed(back) { const i = SPEEDS.indexOf(speed); speed = SPEEDS[(i + (back ? SPEEDS.length - 1 : 1)) % SPEEDS.length]; toast(`Speed ${speed}×`); hud(); }
$('#btnSpeed').onclick = () => cycleSpeed();
$('#btnSpeed').oncontextmenu = e => { e.preventDefault(); cycleSpeed(true); };
$('#btnAuto').onclick = () => { auto = !auto; toast(auto ? 'Rounds start by themselves' : 'Auto start off'); hud(); };
$('#btnMenu').onclick = () => { paused = true; $('#pauseInfo').textContent = `${G.map.name} · ${G.diff.name} · round ${G.round + (G.wave ? 1 : 0)}. Your game is saved after every round.`; show('pause'); };
$('#btnResume').onclick = () => { paused = false; show(''); };
$('#btnRestart').onclick = () => { show(''); restart(); };
$('#btnQuit').onclick = () => { paused = false; title(); };

/* ---------------- input ---------------- */
function towerAt(x, y) { let best = null, bd = 30 * 30; for (const t of G.towers) for (const [tx, ty] of [[t.x, t.y], [t.fx, t.fy - 80]]) { const d = (tx - x) ** 2 + (ty - y) ** 2; if (d < bd) { bd = d; best = t; } } return best; }
cv.addEventListener('pointermove', e => {
  if (!G) return; const p = toField(e); cursor = p;
  if (placing && e.pointerType === 'mouse') ghost = { def: BY_ID[placing], x: p.x, y: p.y, err: G.placeError(placing, p.x, p.y) };
});
cv.addEventListener('pointerleave', e => { if (e.pointerType === 'mouse' && placing) ghost = null; });
cv.addEventListener('pointerdown', e => {
  if (!G || paused) return; const p = toField(e); cursor = p;
  if (aiming) { if (G.setAim(aiming, p.x, p.y)) SFX.place(); const t = aiming; aiming = null; toast('Aim set'); if (sel === t) infoPanel(); return; }
  if (targeting) {
    const t = targeting; targeting = null;
    if (G.useAbility(t, p.x, p.y)) { SFX.ability(); abilityBar(); } else toast('Not ready');
    if (sel === t) infoPanel(); return;
  }
  if (placing) {
    const err = G.placeError(placing, p.x, p.y), confirm = e.pointerType === 'mouse' || (ghost && Math.hypot(ghost.x - p.x, ghost.y - p.y) < 30);
    if (confirm && !err) {
      const at = e.pointerType === 'mouse' ? p : ghost, t = G.place(placing, at.x, at.y);
      if (t) { SFX.place(); placing = null; ghost = null; refreshShop(); tip(); abilityBar(); hud(); if (t.def.aim) { select(t); startAim(t); } return; }
      toast('Not enough cash'); SFX.no(); return;
    }
    if (confirm && err) { toast(err); SFX.no(); }
    ghost = { def: BY_ID[placing], x: p.x, y: p.y, err }; return;
  }
  const t = towerAt(p.x, p.y); select(t);
});
addEventListener('keydown', e => {
  if (!G || $('#title').classList.contains('on')) return;
  if (e.key === ' ') { e.preventDefault(); go(); }
  else if (e.key === 'f' || e.key === 'F') cycleSpeed(e.key === 'F');
  else if (e.key === 'Escape') { if (aiming || targeting) { aiming = null; targeting = null; toast('Cancelled'); } else if (placing || sel) { placing = null; ghost = null; select(null); } else $('#btnMenu').click(); }
  else if (sel && (e.key === 'a' || e.key === 'A') && sel.def.aim) startAim(sel);
  else if (sel && (e.key === ',' || e.key === '.' || e.key === '/')) upgrade(',./'.indexOf(e.key));
  else if (sel && e.key === 'Tab') { e.preventDefault(); $('#btnTarget').click(); }
  else if (/^[1-9]$/.test(e.key)) { const b = $('#abilities').children[+e.key - 1]; if (b) b.click(); }
});

/* ---------------- end of game ---------------- */
function endScreen(won) {
  const k = G.map.id + ':' + G.diffId, reached = won ? G.round : G.over.round, rec = reached > (save.best[k] || 0);
  if (rec) save.best[k] = reached;
  $('#endTitle').textContent = won ? 'Bugs squashed!' : 'The bugs got through';
  $('#endBody').innerHTML = `<div class="bigstat">${won ? '★' : 'Round ' + reached}</div>` +
    (won ? `<p>You beat <b>${esc(G.map.name)}</b> on <b>${esc(G.diff.name)}</b>. Keep going in freeplay: the bugs only get tougher.</p>` : `<p>${esc(G.map.name)} · ${esc(G.diff.name)} · ${G.stats.pops.toLocaleString('en-US')} pops</p>`) +
    (rec && !won ? '<span class="record">New best!</span>' : '');
  const btns = $('#endBtns'); btns.innerHTML = '';
  const add = (label, cls, fn) => { const b = document.createElement('button'); b.className = 'btn ' + cls; b.textContent = label; b.onclick = fn; btns.appendChild(b); };
  if (won) { save.medals[k] = true; add('Freeplay', 'mint', () => { paused = false; show(''); }); add('Main menu', '', () => { paused = false; title(); }); }
  else { save.run = null; add('Try again', 'mint', () => { show(''); restart(); }); add('Main menu', '', title); }
  persist(); paused = true; show('end');
}

/* ---------------- the loop ---------------- */
let last = performance.now();
function frame(now) {
  requestAnimationFrame(frame);
  const real = Math.min(0.1, (now - last) / 1000); last = now; clock += real;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  if (!G) { ctx.fillStyle = '#1a0c33'; ctx.fillRect(0, 0, cv.width, cv.height); return; }
  D.backdrop(ctx, cv.width, cv.height, G.map);
  if (!paused) {
    acc += real * speed; let n = 0;
    while (acc >= STEP && n++ < 40) { G.step(STEP); acc -= STEP; handle(G.drain()); if (paused) break; }
    if (n >= 40) acc = 0;
    fx.step(real);
    if (!G.wave && auto && !G.over && !ended) { autoT += real; if (autoT > 0.6) { autoT = 0; G.startRound(); SFX.round(); } } else autoT = 0;
  }
  ctx.setTransform(view.s, 0, 0, view.s, view.ox, view.oy);
  D.frame(ctx, G, bg, fx, clock, { sel, ghost, aiming, cursor, target: targeting && targeting.st.ability ? { r: targeting.st.ability.radius || 60 } : null });
  refreshT -= real; if (refreshT <= 0) { refreshT = 0.15; hud(); refreshShop(); if (sel) infoPanel(); }
}
function handle(ev) {
  fx.ingest(ev, G);
  for (const e of ev) switch (e.type) {
    case 'pop': if (e.blimp) SFX.big(); else SFX.pop(); break;
    case 'leak': SFX.leak(); break;
    case 'roundEnd':
      toast(`Round ${e.round} done · +${money(e.income)}`);
      if (!G.over) { save.run = G.snapshot(); const k = G.map.id + ':' + G.diffId; save.best[k] = Math.max(save.best[k] || 0, G.round); persist(); }
      hud(); break;
    case 'win': ended = true; endScreen(true); ended = false; break;
    case 'lose': endScreen(false); break;
  }
}
requestAnimationFrame(frame);
title(); layout();

// headless tests poke at the game through this
window.__DB = { get g() { return G; }, start, ability: useAbility, aim: startAim, select: t => select(t), pick: pickTower, place: (id, x, y) => { const t = G.place(id, x, y); abilityBar(); return t; }, go, setSpeed: s => speed = s, title, view: () => view, save: () => save };
})();
