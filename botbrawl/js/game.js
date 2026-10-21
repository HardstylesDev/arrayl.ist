/* bot.brawl game: screens, shops, the animated fight, saving and sound. Rules live in core.js, drawing in draw.js. */
(function () {
"use strict";
const D = BotData, C = BotCore, R = BotDraw;
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const fmt = n => Math.round(n).toLocaleString('en-US');
const wait = ms => new Promise(r => setTimeout(r, ms));
const rnd = Math.random;

/* =====================================================================
   SAVE. One key, like every game on arrayl.ist: arrayl.ist:botbrawl:save:v1
   { char, backup, backupInfo, sound, dead, inFight, chals }
   ===================================================================== */
const SAVE_KEY = 'arrayl.ist:botbrawl:save:v1';
let S = { char: null, backup: null, backupInfo: null, sound: true, dead: false, inFight: false, chals: null };
function load() {
  try { const o = JSON.parse(localStorage.getItem(SAVE_KEY) || 'null'); if (o && typeof o === 'object') S = Object.assign(S, o); } catch (e) { /* fresh start */ }
  if (S.char) fixChar(S.char); if (S.backup) fixChar(S.backup);
}
function save() { try { localStorage.setItem(SAVE_KEY, JSON.stringify(S)); } catch (e) { /* storage blocked */ } }
// older or hand-edited saves: make sure everything the game expects is there
function fixChar(c) {
  const base = C.newChar(c.name || 'Bot', c.look || C.randomLook(rnd));
  for (const k in base) if (c[k] === undefined) c[k] = base[k];
  for (const s of D.STATS) c.stats[s.id] = Math.max(1, Math.min(D.MAX_STAT, c.stats[s.id] | 0 || 1));
  c.items = (c.items || []).filter(i => C.item(i)).slice(0, D.INVENTORY_SLOTS);
  c.hp = Math.min(C.maxHp(c), Math.max(1, c.hp | 0)); c.armor = Math.min(C.maxArmor(c), Math.max(0, c.armor | 0));
}
const me = () => S.char;

/* =====================================================================
   SOUND: tiny synth, no files
   ===================================================================== */
const AU = { ctx: null, master: null };
function auInit() {
  if (AU.ctx === false) return; if (AU.ctx) { if (AU.ctx.state === 'suspended') AU.ctx.resume(); return; }
  try { AU.ctx = new (window.AudioContext || window.webkitAudioContext)(); AU.master = AU.ctx.createGain(); AU.master.gain.value = 0.5; AU.master.connect(AU.ctx.destination); } catch (e) { AU.ctx = false; }
}
function tone(f, d, type, v, slide, delay) {
  if (!S.sound || !AU.ctx) return;
  const t = AU.ctx.currentTime + (delay || 0), o = AU.ctx.createOscillator(), g = AU.ctx.createGain();
  o.type = type || 'square'; o.frequency.setValueAtTime(f, t); if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, f * slide), t + d);
  g.gain.setValueAtTime(v || 0.06, t); g.gain.exponentialRampToValueAtTime(0.0001, t + d); o.connect(g); g.connect(AU.master); o.start(t); o.stop(t + d + 0.03);
}
function noise(d, v, freq, delay) {
  if (!S.sound || !AU.ctx) return;
  const t = AU.ctx.currentTime + (delay || 0), n = Math.floor(AU.ctx.sampleRate * d), b = AU.ctx.createBuffer(1, n, AU.ctx.sampleRate), dd = b.getChannelData(0);
  for (let i = 0; i < n; i++) dd[i] = (Math.random() * 2 - 1) * (1 - i / n);
  const s = AU.ctx.createBufferSource(), f = AU.ctx.createBiquadFilter(), g = AU.ctx.createGain(); s.buffer = b; f.type = 'lowpass'; f.frequency.value = freq || 1500; g.gain.value = v || 0.2;
  s.connect(f); f.connect(g); g.connect(AU.master); s.start(t);
}
const SFX = {
  click() { tone(660, 0.05, 'square', 0.04); tone(990, 0.06, 'square', 0.03, 0, 0.04); },
  coin() { tone(988, 0.08, 'square', 0.05); tone(1319, 0.18, 'square', 0.05, 0, 0.07); },
  step() { tone(120, 0.05, 'triangle', 0.05); },
  swing() { noise(0.12, 0.1, 3000); },
  hit(big) { noise(big ? 0.3 : 0.18, big ? 0.35 : 0.25, 900); tone(big ? 90 : 140, 0.15, 'square', 0.08, 0.5); },
  clang() { tone(1400 + Math.random() * 300, 0.18, 'triangle', 0.05, 0.7); noise(0.08, 0.1, 6000); },
  miss() { noise(0.2, 0.08, 4000); },
  talk() { for (let i = 0; i < 5; i++) tone(300 + Math.random() * 500, 0.05, 'square', 0.03, 0, i * 0.06); },
  zap() { tone(1800, 0.25, 'sawtooth', 0.06, 0.2); noise(0.2, 0.15, 7000); },
  boom(big) { noise(big ? 0.9 : 0.5, big ? 0.5 : 0.35, 700); tone(70, big ? 0.7 : 0.4, 'sawtooth', 0.15, 0.3); },
  heal() { [523, 659, 784].forEach((f, i) => tone(f, 0.12, 'triangle', 0.05, 0, i * 0.06)); },
  shoot() { tone(900, 0.1, 'square', 0.05, 0.3); noise(0.08, 0.12, 5000); },
  level() { [523, 659, 784, 1046, 1318].forEach((f, i) => tone(f, 0.2, 'triangle', 0.07, 0, i * 0.09)); },
  win() { [392, 523, 659, 784, 1046].forEach((f, i) => tone(f, 0.25, 'triangle', 0.07, 0, i * 0.1)); },
  lose() { [392, 330, 262, 196].forEach((f, i) => tone(f, 0.35, 'sawtooth', 0.05, 0.8, i * 0.18)); },
  cheer() { noise(0.9, 0.12, 2200); },
};
function syncSound() { for (const b of $$('.sndbtn')) b.textContent = S.sound ? '🔊' : '🔇'; }

/* =====================================================================
   SCREENS + small UI helpers
   ===================================================================== */
const SCREENS = ['title', 'create', 'town', 'page', 'fight'];
let mode = 'title';
function show(id) { mode = id; for (const s of SCREENS) $('#' + s).classList.toggle('on', s === id); $('#modal').classList.remove('on'); }
function toast(msg) { const t = $('#toast'); t.textContent = msg; t.classList.add('on'); clearTimeout(toast.t); toast.t = setTimeout(() => t.classList.remove('on'), 2800); }
function modal(title, html, buttons) {
  $('#modalTitle').innerHTML = title; $('#modalBody').innerHTML = html;
  const row = $('#modalBtns'); row.textContent = '';
  for (const b of buttons) { const el = document.createElement('button'); el.className = 'btn ' + (b.cls || ''); el.textContent = b.label; el.onclick = () => { SFX.click(); $('#modal').classList.remove('on'); b.fn && b.fn(); }; row.appendChild(el); }
  $('#modal').classList.add('on');
}
const statName = id => D.STATS.find(s => s.id === id).name;
const pct = (a, b) => b ? Math.max(0, Math.min(100, a / b * 100)) : 0;
function botOf(c) { return { look: c.look, gear: c.gear }; }

/* ---------------- the top bar (town and shops) ---------------- */
// back: { label, fn } puts a back button at the far left, so it is visible on every screen size
function topbar(el, back) {
  const c = me(), need = C.xpToNext(c.level);
  el.innerHTML = `${back ? `<button class="round tbback" aria-label="${back.label}" title="${back.label}">⬅</button>` : ''}<canvas class="portrait" width="44" height="48"></canvas>
    <div class="who"><b>${esc(c.name)}</b><span>Level ${c.level} · day ${c.day}${c.points ? ` · <b style="color:#e0457f">${c.points} points to spend!</b>` : ''}</span></div>
    <div class="chipbar">
      <div class="chip" title="Experience">XP <div class="meter xp"><i style="width:${pct(c.xp, need)}%"></i></div></div>
      <div class="chip" title="Health">❤️ <div class="meter"><i style="width:${pct(c.hp, C.maxHp(c))}%"></i></div> ${c.hp}/${C.maxHp(c)}</div>
      <div class="chip" title="Armour">🛡️ <div class="meter ar"><i style="width:${pct(c.armor, C.maxArmor(c))}%"></i></div> ${c.armor}/${C.maxArmor(c)}</div>
      <div class="chip" title="Gold">🪙 ${fmt(c.gold)}</div>
    </div>
    <button class="round sndbtn tbsnd" aria-label="Toggle sound"></button>`;
  R.portrait($('canvas', el), botOf(c), { zoom: 125, x: 0.5, t: 0.4 });
  $('.sndbtn', el).onclick = toggleSound; syncSound();
  if (back) $('.tbback', el).onclick = () => { SFX.click(); back.fn(); };
}
function toggleSound() { S.sound = !S.sound; save(); syncSound(); auInit(); SFX.click(); }

/* =====================================================================
   TITLE
   ===================================================================== */
function openTitle() {
  show('title'); scene.kind = 'title';
  const box = $('#titleBtns'); box.textContent = '';
  const add = (label, cls, fn) => { const b = document.createElement('button'); b.className = 'btn ' + cls; b.textContent = label; b.onclick = () => { auInit(); SFX.click(); fn(); }; box.appendChild(b); };
  if (S.char && !S.dead) add(`Continue: ${S.char.name}`, 'mint big', openTown);
  if (S.dead && S.backup) add(`Restore backup (level ${S.backupInfo.level}, day ${S.backupInfo.day})`, 'mint', restoreBackup);
  add(S.char ? 'New bot' : 'Build a bot', S.char && !S.dead ? '' : 'mint big', () => { if (S.char && !S.dead && !confirm(`Start over? ${S.char.name} will be scrapped for good.`)) return; openCreate(); });
  $('#saveNote').textContent = S.dead ? `${S.char.name} was scrapped in the arena.` : '';
  scene.demo = [demoBot(S.char), demoBot(null)];
}
function demoBot(c) { const ch = c ? JSON.parse(JSON.stringify(c)) : C.genChar(3 + ((rnd() * 10) | 0), Object.keys(D.ARCHETYPES)[(rnd() * 6) | 0], rnd); return botOf(ch); }
function restoreBackup() {
  S.char = JSON.parse(JSON.stringify(S.backup)); fixChar(S.char); S.dead = false; S.inFight = false; S.chals = null; save();
  toast('Backup restored. Let\'s not do that again.'); openTown();
}

/* =====================================================================
   BUILD A BOT
   ===================================================================== */
const LOOK_OPTS = { head: ['box', 'dome', 'tv', 'can', 'bulb'], eyes: ['dots', 'visor', 'cyclops', 'screen'] };
const C1 = ['#ff5fa2', '#ffd23f', '#2ee6a6', '#3ec1ff', '#a06bff', '#ff8a3d', '#b9b5cc', '#e04848', '#6fcf5c'], C2 = ['#2a1450', '#fff8e8', '#ffd23f', '#3ec1ff', '#ff5fa2'];
let draft = null;
function openCreate() {
  draft = { name: C.randomName(rnd), look: C.randomLook(rnd), stats: {}, points: D.START_POINTS };
  for (const s of D.STATS) draft.stats[s.id] = 1;
  show('create'); scene.kind = 'none';
  $('#createName').value = draft.name; renderCreate();
}
function renderCreate() {
  const pk = $('#lookPickers'); pk.textContent = '';
  const row = (label, key, opts, swatch) => {
    const r = document.createElement('div'); r.className = 'pick'; r.innerHTML = `<b>${label}</b>`;
    for (const v of opts) { const b = document.createElement('button'); b.className = (swatch ? 'sw ' : '') + (draft.look[key] === v ? 'on' : ''); if (swatch) b.style.background = v; else b.textContent = v; b.setAttribute('aria-label', `${label} ${v}`); b.onclick = () => { SFX.click(); draft.look[key] = v; renderCreate(); }; r.appendChild(b); }
    pk.appendChild(r);
  };
  row('Head', 'head', LOOK_OPTS.head); row('Eyes', 'eyes', LOOK_OPTS.eyes); row('Antenna', 'antenna', [0, 1]); row('Paint', 'c1', C1, true); row('Trim', 'c2', C2, true);
  $$('#lookPickers .pick')[2].querySelectorAll('button').forEach((b, i) => b.textContent = i ? 'yes' : 'no');
  $('#createPts').textContent = `${draft.points} points left`;
  const list = $('#createStatList'); list.textContent = '';
  for (const s of D.STATS) {
    const el = document.createElement('div'); el.className = 'stat';
    el.innerHTML = `<span class="ic">${s.icon}</span><span class="nm">${s.name}</span><span class="val">${draft.stats[s.id]}</span><button class="pm minus" aria-label="Less ${s.name}" ${draft.stats[s.id] <= 1 ? 'disabled' : ''}>−</button><button class="pm" aria-label="More ${s.name}" ${draft.points <= 0 ? 'disabled' : ''}>+</button><span class="desc">${s.desc}</span>`;
    const [minus, plus] = $$('.pm', el);
    minus.onclick = () => { draft.stats[s.id]--; draft.points++; SFX.click(); renderCreate(); };
    plus.onclick = () => { draft.stats[s.id]++; draft.points--; SFX.click(); renderCreate(); };
    list.appendChild(el);
  }
  $('#createGo').disabled = draft.points > 0;
  $('#createGo').textContent = draft.points > 0 ? `Spend ${draft.points} more` : 'Boot up ▶';
}
$('#createName').addEventListener('input', e => { draft.name = e.target.value; });
$('#createDice').onclick = () => { SFX.click(); draft.name = C.randomName(rnd); $('#createName').value = draft.name; };
$('#createBack').onclick = () => { SFX.click(); openTitle(); };
$('#createRandom').onclick = () => {
  SFX.click(); const arch = D.ARCHETYPES[Object.keys(D.ARCHETYPES)[(rnd() * 5) | 0]];
  for (const s of D.STATS) draft.stats[s.id] = 1; draft.points = D.START_POINTS;
  while (draft.points > 0) { let sum = 0; for (const k in arch.w) sum += arch.w[k]; let r = rnd() * sum; for (const k in arch.w) { r -= arch.w[k]; if (r <= 0) { draft.stats[k]++; break; } } draft.points--; }
  renderCreate();
};
$('#createGo').onclick = () => {
  if (draft.points > 0) return;
  const name = (draft.name || '').trim().slice(0, 20) || C.randomName(rnd);
  S.char = C.newChar(name, draft.look, draft.stats); S.dead = false; S.backup = null; S.backupInfo = null; S.chals = null; S.inFight = false;
  // a fresh bot gets the best blade it can hold, and that is all
  S.char.gear.weapon = `blade${C.bestTier('blade', S.char.stats.speed)}`;
  save(); SFX.level(); openTown();
  setTimeout(() => modal('Booted up!', `<p><b>${esc(name)}</b> rolls out of the scrapheap with ${S.char.gold} gold and a ${esc(C.weaponOf(S.char).name)}.</p><p>Buy some plating, then head to the <b>Arena</b>. Win fights for gold and experience, spend your points in your <b>Garage</b>, and remember: if you lose, you're scrapped. Back up at the <b>Repair Bay</b>!</p>`, [{ label: 'Let\'s go', cls: 'mint' }]), 300);
};

/* =====================================================================
   TOWN
   ===================================================================== */
// what happens when you walk into each building (positions and drawings are in town.js)
const ENTER = {
  garage: () => openSpecs(), hardware: () => openShop('hardware'), plating: () => openShop('plating'), firmware: () => openShop('firmware'),
  repair: () => openShop('repair'), arena: () => openArena(), hall: () => openHall(), tower: () => openTower(), junk: () => junk(),
};
const T = { botX: null, face: 1, target: null, moving: false, keys: { l: false, r: false }, hover: null, near: null, camX: 0, k: 1, gy: 0, npcs: [] };
function openTown() {
  if (!S.char || S.dead) return openTitle();
  show('town'); scene.kind = 'town'; topbar($('#topbar'), { label: 'Back to the title screen', fn: openTitle });
  const c = me();
  if (T.botX === null) T.botX = BotTown.byId.garage.x + BotTown.byId.garage.door;
  T.target = null; T.keys.l = T.keys.r = false;
  if (!T.npcs.length) for (let i = 0; i < 6; i++) { const n = C.genChar(1 + ((rnd() * 20) | 0), Object.keys(D.ARCHETYPES)[(rnd() * 6) | 0], rnd); T.npcs.push({ bot: botOf(n), x: BotTown.WORLD.left + rnd() * 3800, to: null, wait: rnd() * 3, face: 1, moving: false, ph: rnd() * 6, speed: 60 + rnd() * 60 }); }
  // one line of advice under the top bar, most urgent first
  const notes = [];
  if (c.points) notes.push(`You have ${c.points} points to spend in your Garage.`);
  if (!S.backup) notes.push('Tip: back up your bot at the Repair Bay. If you lose a fight, the backup is all that\'s left.');
  const nb = $('#townNotice'); nb.textContent = notes[0] || 'Click a building to walk there. Arrow keys work too.'; nb.classList.toggle('warn', !!notes[0] && !notes[0].startsWith('Tip'));
  const bar = $('#townBar'); bar.textContent = '';
  for (const b of BotTown.BUILDINGS) {
    const el = document.createElement('button'); el.innerHTML = `<span>${b.icon}</span><b>${b.name.replace(/^The /, '')}</b>`; el.title = `${b.name}: ${b.sub}`;
    el.onclick = () => { auInit(); SFX.click(); walkTo(b, true); }; bar.appendChild(el);
  }
  layoutTown();
}
function townBadges() {
  const c = me(), out = {};
  if (c.points) out.garage = `+${c.points} points`;
  if (!S.backup) out.repair = 'back up!';
  if (c.scavenged !== c.day) out.junk = 'scavenge!';
  if (D.TOURNAMENTS.some(t => c.level >= t.level && !c.tourneys.includes(t.id))) out.hall = 'open!';
  if (D.CHAMPIONS.some(ch => c.level >= ch.level && !c.champions.includes(ch.id))) out.tower = 'champion!';
  return out;
}
function layoutTown() {
  $('#townNotice').style.top = ($('#topbar').offsetHeight + 10) + 'px';
  const top = $('#topbar').offsetHeight + $('#townNotice').offsetHeight + 16, bottom = $('#townBar').offsetHeight;
  T.gy = H - Math.max(bottom + 46, H * 0.16);
  T.k = Math.max(0.36, Math.min(H / 720, (T.gy - top) / 520));
}
function walkTo(b, enter) {
  const x = b.x + b.door;
  if (Math.abs(T.botX - x) < 12) { if (enter) enterBuilding(b); return; }
  T.target = { x, enter: enter ? b : null };
}
function enterBuilding(b) { T.target = null; T.moving = false; SFX.click(); ENTER[b.id](); }
function updateTown(dt) {
  const speed = 430;
  let dir = 0;
  if (T.keys.l || T.keys.r) { T.target = null; dir = (T.keys.r ? 1 : 0) - (T.keys.l ? 1 : 0); }
  else if (T.target) { const d = T.target.x - T.botX; dir = Math.abs(d) < 6 ? 0 : Math.sign(d); if (!dir) { const tg = T.target; T.botX = tg.x; T.target = null; if (tg.enter) return enterBuilding(tg.enter); } }
  if (dir) { T.botX = Math.max(BotTown.WORLD.left + 60, Math.min(BotTown.WORLD.right - 60, T.botX + dir * speed * dt)); T.face = dir; if (T.target && Math.sign(T.target.x - T.botX) !== dir) T.botX = T.target.x; }
  T.moving = !!dir;
  T.near = null; if (!T.moving) for (const b of BotTown.BUILDINGS) if (Math.abs(T.botX - (b.x + b.door)) < 70) T.near = b.id;
  const viewW = W / T.k, want = Math.max(BotTown.WORLD.left, Math.min(BotTown.WORLD.right - viewW, T.botX - viewW / 2));
  T.camX += (want - T.camX) * Math.min(1, dt * 6);
  for (const n of T.npcs) {
    if (n.wait > 0) { n.wait -= dt; n.moving = false; continue; }
    if (n.to === null) n.to = BotTown.WORLD.left + 100 + rnd() * 3700;
    const d = n.to - n.x; if (Math.abs(d) < 4) { n.to = null; n.wait = 1 + rnd() * 4; n.moving = false; continue; }
    n.face = Math.sign(d); n.x += n.face * n.speed * dt; n.moving = true;
  }
  // the "go in" prompt follows the building you're standing at
  const pr = $('#townPrompt');
  if (T.near) { const b = BotTown.byId[T.near]; pr.innerHTML = `<b>${b.icon} ${esc(b.name)}</b><small>${esc(b.sub)}</small><span>Enter ▶</span>`; pr.style.left = ((b.x + b.door - T.camX) * T.k) + 'px'; pr.style.top = Math.max($('#topbar').offsetHeight + pr.offsetHeight + 8, T.gy - 190 * T.k) + 'px'; pr.classList.add('on'); pr.dataset.id = b.id; }
  else pr.classList.remove('on');
}
$('#townPrompt').onclick = () => { const b = BotTown.byId[$('#townPrompt').dataset.id]; if (b) { auInit(); enterBuilding(b); } };
function townState(t) { return { W, H, k: T.k, gy: T.gy, camX: T.camX, t, bot: botOf(me()), botX: T.botX, botFace: T.face, botMoving: T.moving, hover: T.hover, near: T.near, badges: townBadges(), npcs: T.npcs, name: me().name }; }
$('#scene').addEventListener('pointermove', e => { if (mode !== 'town') return; const b = BotTown.hit(townState(0), e.clientX, e.clientY); T.hover = b ? b.id : null; cv.style.cursor = b ? 'pointer' : 'default'; const tip = $('#townTip'); if (b && b.id !== T.near) { tip.textContent = `${b.icon} ${b.name}`; tip.style.left = e.clientX + 'px'; tip.style.top = (e.clientY - 18) + 'px'; tip.classList.add('on'); } else tip.classList.remove('on'); });
$('#scene').addEventListener('pointerleave', () => { T.hover = null; $('#townTip').classList.remove('on'); });
$('#scene').addEventListener('click', e => {
  if (mode !== 'town') return; auInit();
  const b = BotTown.hit(townState(0), e.clientX, e.clientY);
  if (b) walkTo(b, true); else T.target = { x: e.clientX / T.k + T.camX, enter: null };
});
addEventListener('keydown', e => {
  if (mode !== 'town' || $('#modal').classList.contains('on')) return;
  if (e.key === 'ArrowLeft' || e.key === 'a') { T.keys.l = true; e.preventDefault(); }
  else if (e.key === 'ArrowRight' || e.key === 'd') { T.keys.r = true; e.preventDefault(); }
  else if ((e.key === 'Enter' || e.key === 'ArrowUp' || e.key === ' ' || e.key === 'w') && T.near) { e.preventDefault(); enterBuilding(BotTown.byId[T.near]); }
});
addEventListener('keyup', e => { if (e.key === 'ArrowLeft' || e.key === 'a') T.keys.l = false; if (e.key === 'ArrowRight' || e.key === 'd') T.keys.r = false; });
function junk() {
  const c = me();
  if (c.scavenged === c.day) { modal('The Junkyard', '<p>You already picked this pile clean today. Win a fight and there will be fresh scrap tomorrow.</p>', [{ label: 'OK', cls: 'mint' }]); return; }
  modal('The Junkyard', '<p>Dig through the scrap once a day. You might find gold or a working kit... or the scrap gang might find you.</p>', [
    { label: 'Not now' },
    { label: 'Dig in', cls: 'pink', fn: () => { const r = C.scavenge(c, rnd); save(); (r.kind === 'good' ? SFX.coin : r.kind === 'bad' ? SFX.lose : SFX.click)(); modal(r.kind === 'good' ? 'Score!' : r.kind === 'bad' ? 'Ouch...' : 'Nothing...', `<p>${esc(r.text)}</p>`, [{ label: 'OK', cls: 'mint', fn: openTown }]); } }]);
}

/* =====================================================================
   PAGES: shops, arena, specs. Side column = you + inventory; main = tabs + list
   ===================================================================== */
const page = { kind: null, tab: null };
function openPage(kind, title, sub, tabs, tab) {
  page.kind = kind; page.tab = tab || (tabs[0] && tabs[0][0]);
  show('page'); scene.kind = 'none';
  $('#pageTitle').textContent = title; $('#pageSub').textContent = sub;
  const tb = $('#pageTabs'); tb.textContent = '';
  for (const [id, label] of tabs) { const b = document.createElement('button'); b.textContent = label; b.className = id === page.tab ? 'on' : ''; b.onclick = () => { SFX.click(); page.tab = id; renderPage(); }; tb.appendChild(b); }
  renderPage();
}
function renderPage() {
  topbar($('#topbar2'), { label: 'Back to town', fn: openTown }); renderSide();
  $('.pagebody').style.top = $('#topbar2').offsetHeight + 'px';          // the bar wraps to two rows on phones
  const list = $('#pageList'); list.textContent = '';
  ({ hardware: listWeapons, plating: listArmour, firmware: listFirmware, repair: listRepair, arena: listArena, hall: listArena, tower: listArena, specs: listSpecs })[page.kind](list);
  // highlight the current tab
  const tabs = $$('#pageTabs button'); tabs.forEach(b => b.classList.remove('on')); const i = (PAGE_TABS[page.kind] || []).findIndex(t => t[0] === page.tab); if (tabs[i]) tabs[i].classList.add('on');
}
function renderSide() {
  const c = me(), side = $('#pageSide'); side.textContent = '';
  const cv = document.createElement('canvas'); cv.className = 'portrait'; side.appendChild(cv);
  const w = C.weaponOf(c), r = C.rangedOf(c), mod = c.mod && C.item(c.mod);
  const gear = document.createElement('div'); gear.className = 'sidecard';
  gear.innerHTML = `<h4>Gear</h4><div class="gearlist">
    <div><span>Weapon</span>${esc(w.name)}${mod ? ' ' + mod.icon : ''}</div><div><span>Gun</span>${r ? esc(r.name) : '-'}</div>
    ${D.SLOTS.map(s => `<div><span>${s.name}</span>${c.gear[s.id] ? esc(C.item(c.gear[s.id]).name.split(' ').slice(0, -1).join(' ')) : '-'}</div>`).join('')}</div>`;
  side.appendChild(gear);
  const inv = document.createElement('div'); inv.className = 'sidecard';
  inv.innerHTML = `<h4>Inventory (${c.items.length}/${D.INVENTORY_SLOTS})</h4><div class="inv"></div><div class="meta" style="margin-top:6px;font-size:12px;color:#6b4a9e">Click an item to sell it for half price.</div>`;
  const grid = $('.inv', inv);
  for (let i = 0; i < D.INVENTORY_SLOTS; i++) {
    const id = c.items[i], it = id && C.item(id), el = document.createElement('div');
    el.className = 'slot' + (it ? ' full' : ''); el.innerHTML = it ? `<span class="e">${it.icon}</span>${esc(it.name)}` : 'empty';
    if (it) { el.title = `${it.name}: ${it.desc}`; el.onclick = () => { if (!confirm(`Sell ${it.name} for ${Math.floor(C.priceOf(c, it) * 0.5)} gold?`)) return; C.sellItem(c, i); save(); SFX.coin(); renderPage(); }; }
    grid.appendChild(el);
  }
  side.appendChild(inv);
  requestAnimationFrame(() => R.portrait(cv, botOf(c), { t: performance.now() / 1000 }));
}
const PAGE_TABS = {
  hardware: Object.entries(D.FAMILIES).map(([id, f]) => [id, f.name]),
  plating: D.SLOTS.map(s => [s.id, s.name + 's'.repeat(!/s$/.test(s.name))]),
  firmware: [['hacks', 'Hacks'], ['mods', 'Weapon mods']],
  repair: [['repair', 'Services'], ['kits', 'Kits']],
  arena: [['duel', 'Duels']], hall: [['tourney', 'Tournaments']], tower: [['champs', 'Champions']],
  specs: [['stats', 'Stats'], ['record', 'Record']],
};
function openShop(kind) {
  const t = { hardware: ['Hardware Store', 'Weapons unlock as your stats grow. Your old weapon is traded in for 40% of its price.'],
    plating: ['Plating Shop', 'Armour soaks up half of every hit until it is dented away. Better metals unlock as you level up.'],
    firmware: ['Firmware Shop', 'Hacks are cartridges for your inventory: each works once per fight, and you get it back afterwards. Mods bolt onto your current weapon.'],
    repair: ['Repair Bay', 'Buy repair kits and back up your bot. Kits and hacks get used up in a fight, but you get them back afterwards.'] }[kind];
  openPage(kind, t[0], t[1], PAGE_TABS[kind]);
}
// one row in a shop list
function itemRow(list, o) {
  const el = document.createElement('div'); el.className = 'item' + (o.owned ? ' owned' : o.lock ? ' locked' : '');
  el.innerHTML = `<div class="ic">${o.icon || ''}</div><div><h4>${esc(o.name)}</h4><div class="meta">${o.meta}</div></div><div class="buy"><span class="price">${o.price}</span></div>`;
  if (o.canvas) { $('.ic', el).textContent = ''; $('.ic', el).appendChild(o.canvas); }
  const b = document.createElement('button'); b.className = 'btn small ' + (o.btnCls || 'mint'); b.textContent = o.btn; b.disabled = !!o.disabled; b.title = o.why || '';
  b.onclick = () => { auInit(); o.fn(); }; $('.buy', el).appendChild(b);
  list.appendChild(el);
}
function weaponIcon(w) {
  const cv = document.createElement('canvas'); cv.className = 'wicon'; const dpr = Math.min(window.devicePixelRatio || 1, 2); cv.width = cv.height = 44 * dpr;
  const c = cv.getContext('2d'); c.scale(dpr, dpr); c.translate(w.fam === 'ranged' ? 10 : 6, w.fam === 'ranged' ? 26 : 38); c.rotate(w.fam === 'ranged' ? 0 : -0.75);
  const sc = w.fam === 'spear' ? 0.33 : w.fam === 'ranged' ? 0.5 : 0.45; c.scale(sc, sc); R.drawWeapon(c, w, 0); return cv;
}
function tryBuy(id, after) {
  const c = me(), err = C.buy(c, id);
  if (err) { toast(err); SFX.lose(); return; }
  save(); SFX.coin(); toast(`Bought ${C.item(id).name}!`); after ? after() : renderPage();
}
function listWeapons(list) {
  const c = me(), fam = page.tab, F = D.FAMILIES[fam], slot = F.ranged ? 'ranged' : 'weapon', cur = c.gear[slot] && C.item(c.gear[slot]);
  const p = document.createElement('p'); p.className = 'meta'; p.style.margin = '0 0 8px';
  p.textContent = F.ranged ? `Guns sit on your back and are used with "Shoot" from 2+ steps away. Limited ammo per fight. Aim uses Speed and Accuracy.` : `${F.name} use ${statName(F.stat)}${fam === 'spear' ? ' and reach 2 steps' : ''}${fam === 'hammer' ? ', hit hard, miss more and sometimes stun' : fam === 'blade' ? ' and are the most accurate' : ''}.`;
  list.appendChild(p);
  const avg = w => (w.min + w.max) / 2;
  for (const w of D.WEAPONS.filter(x => x.fam === fam)) {
    const lock = C.lockReason(c, w), owned = c.gear[slot] === w.id, cost = C.priceOf(c, w) - (owned ? 0 : C.tradeIn(cur));
    const diff = cur && cur.fam === fam ? avg(w) - avg(cur) : null;
    itemRow(list, { canvas: weaponIcon(w), name: w.name, owned, lock,
      meta: `Damage ${w.min}–${w.max}${w.ammo ? ` · ${w.ammo} shots` : ''}${diff !== null && !owned ? ` · <span class="${diff >= 0 ? 'up' : 'down'}">${diff >= 0 ? '▲' : '▼'} ${Math.abs(diff).toFixed(1)}</span>` : ''} · needs ${w.req[F.stat]} ${statName(F.stat)}`,
      price: owned ? 'equipped' : `${fmt(Math.max(0, cost))} 🪙`,
      btn: owned ? 'Equipped' : lock ? 'Locked' : 'Buy', disabled: owned || !!lock || c.gold < cost, why: lock || (c.gold < cost ? 'Not enough gold' : ''), fn: () => tryBuy(w.id) });
  }
}
const SLOT_ICON = { head: '🪖', chest: '🦺', arms: '💪', legs: '🦿', feet: '🥾', shield: '🛡️' };
function listArmour(list) {
  const c = me(), slot = page.tab, cur = c.gear[slot] && C.item(c.gear[slot]);
  for (const a of D.ARMOUR.filter(x => x.slot === slot)) {
    const lock = C.lockReason(c, a), owned = c.gear[slot] === a.id, cost = C.priceOf(c, a) - (owned ? 0 : C.tradeIn(cur)), m = D.MATERIALS[a.tier - 1];
    const diff = a.armor - (cur ? cur.armor : 0);
    itemRow(list, { icon: `<span style="display:inline-grid;place-items:center;width:40px;height:40px;border-radius:12px;border:3px solid #2a1450;background:${m.color}">${SLOT_ICON[slot]}</span>`, name: a.name, owned, lock,
      meta: `+${a.armor} armour${a.def ? ` · +${a.def} defense` : ''}${!owned ? ` · <span class="${diff >= 0 ? 'up' : 'down'}">${diff >= 0 ? '▲' : '▼'} ${Math.abs(diff)}</span>` : ''} · level ${a.level}`,
      price: owned ? 'equipped' : `${fmt(Math.max(0, cost))} 🪙`,
      btn: owned ? 'Equipped' : lock ? 'Locked' : 'Buy', disabled: owned || !!lock || c.gold < cost, why: lock, fn: () => tryBuy(a.id) });
  }
}
function listFirmware(list) {
  const c = me();
  if (page.tab === 'hacks') for (const h of D.HACKS) {
    const lock = C.lockReason(c, h), price = C.priceOf(c, h), full = c.items.length >= D.INVENTORY_SLOTS;
    itemRow(list, { icon: h.icon, name: h.name, lock, meta: `${h.desc} · needs ${h.fw} Firmware`, price: `${fmt(price)} 🪙`, btn: lock ? 'Locked' : full ? 'Full' : 'Buy', disabled: !!lock || full || c.gold < price, why: lock, fn: () => tryBuy(h.id) });
  }
  else for (const m of D.MODS) {
    const lock = C.lockReason(c, m), price = C.priceOf(c, m), owned = c.mod === m.id;
    itemRow(list, { icon: m.icon, name: m.name, owned, lock, meta: `${m.desc} · needs ${m.fw} Firmware · lost when you change weapons`, price: owned ? 'installed' : `${fmt(price)} 🪙`, btn: owned ? 'Installed' : lock ? 'Locked' : 'Install', disabled: owned || !!lock || c.gold < price, why: lock, fn: () => tryBuy(m.id) });
  }
}
function listRepair(list) {
  const c = me();
  if (page.tab === 'repair') {
    itemRow(list, { icon: '💾', name: 'Back up your bot', meta: S.backupInfo ? `Last backup: level ${S.backupInfo.level}, day ${S.backupInfo.day}. If you get scrapped, you come back as you are right now.` : 'No backup yet! If you get scrapped without one, you start from scratch.', price: 'free', btn: 'Back up', btnCls: 'sky',
      fn: () => { S.backup = JSON.parse(JSON.stringify(c)); S.backupInfo = { level: c.level, day: c.day }; save(); SFX.heal(); toast('Backed up! Your bot is safe... ish.'); renderPage(); } });
  } else for (const k of D.KITS) {
    const lock = C.lockReason(c, k), price = C.priceOf(c, k), full = c.items.length >= D.INVENTORY_SLOTS;
    itemRow(list, { icon: k.icon, name: k.name, lock, meta: k.desc, price: `${fmt(price)} 🪙`, btn: lock ? 'Locked' : full ? 'Full' : 'Buy', disabled: !!lock || full || c.gold < price, why: lock, fn: () => tryBuy(k.id) });
  }
}

/* ---------------- specs ---------------- */
function openSpecs() { openPage('specs', 'Your Garage', 'Every level up gives you 5 points to spend.', PAGE_TABS.specs); }
function listSpecs(list) {
  const c = me();
  if (page.tab === 'stats') {
    const head = document.createElement('div'); head.className = 'secttl'; head.innerHTML = c.points ? `<span class="pts">${c.points} points to spend</span>` : 'Stats'; list.appendChild(head);
    const box = document.createElement('div'); box.className = 'statlist'; list.appendChild(box);
    for (const s of D.STATS) {
      const el = document.createElement('div'); el.className = 'stat';
      el.innerHTML = `<span class="ic">${s.icon}</span><span class="nm">${s.name}</span><span class="val">${c.stats[s.id]}</span><span></span><button class="pm" aria-label="More ${s.name}" ${c.points <= 0 || c.stats[s.id] >= D.MAX_STAT ? 'disabled' : ''}>+</button><span class="desc">${s.desc}</span>`;
      $('.pm', el).onclick = () => { const hpWas = C.maxHp(c); c.stats[s.id]++; c.points--; if (s.id === 'hull') c.hp += C.maxHp(c) - hpWas; save(); SFX.click(); renderPage(); };
      box.appendChild(el);
    }
    const der = document.createElement('div'); der.className = 'sidecard'; der.style.marginTop = '10px';
    der.innerHTML = `<h4>What that means</h4>Health ${C.maxHp(c)} · Energy ${C.maxEnergy(c)} · Armour ${C.maxArmor(c)} · Moves ${Math.min(3, 1 + Math.floor(c.stats.speed / 12))} steps · Shop discount ${Math.round((1 - C.discount(c)) * 100)}%`;
    list.appendChild(der);
  } else {
    const r = document.createElement('div'); r.className = 'sidecard';
    r.innerHTML = `<h4>Record</h4>${c.wins} wins · ${c.losses} losses · day ${c.day}<br>Champions beaten: ${c.champions.length ? c.champions.map(id => esc((D.CHAMPIONS.find(x => x.id === id) || { name: id === 'fork' ? c.name + '.fork' : 'R00T' }).name)).join(', ') : 'none yet'}
      <h4 style="margin-top:10px">Titles</h4>${c.titles.length ? c.titles.map(esc).join('<br>') : 'None yet. Win a tournament!'}`;
    list.appendChild(r);
    const del = document.createElement('button'); del.className = 'btn pink small'; del.style.marginTop = '14px'; del.textContent = 'Scrap this bot and start over';
    del.onclick = () => { if (!confirm(`Really scrap ${c.name}? This deletes the save and the backup.`)) return; S = { char: null, backup: null, backupInfo: null, sound: S.sound, dead: false, inFight: false, chals: null }; save(); openTitle(); };
    list.appendChild(del);
  }
}

/* ---------------- arena ---------------- */
function openArena() { openPage('arena', 'The Arena', 'Pick a fight. Win gold and experience. Lose and you\'re scrap metal.', PAGE_TABS.arena); }
function openHall() { openPage('hall', 'Tournament Hall', 'Three fights in a row for a big prize and a title. Each tournament can only be won once.', PAGE_TABS.hall); }
function openTower() { openPage('tower', 'The Mainframe', 'Five champions guard the way up. At the top: your evil fork, and R00T itself.', PAGE_TABS.tower); }
function chalCard(list, opp, label, fn, o = {}) {
  const el = document.createElement('div'); el.className = 'chal' + (o.boss ? ' boss' : '');
  const w = C.weaponOf(opp), r = C.rangedOf(opp), A = D.ARCHETYPES[opp.arch];
  el.innerHTML = `<canvas class="portrait"></canvas><h4>${esc(opp.name)}</h4><div class="meta">Level ${opp.level} ${A ? esc(A.name) : ''}<br>${esc(w.name)}${r ? ' + ' + esc(r.name) : ''}<br>❤️ ${C.maxHp(opp)} · 🛡️ ${C.maxArmor(opp)}${o.extra ? '<br>' + o.extra : ''}</div>`;
  const b = document.createElement('button'); b.className = 'btn ' + (o.cls || 'mint'); b.textContent = label; b.disabled = !!o.disabled; b.onclick = () => { auInit(); SFX.click(); fn(); }; el.appendChild(b);
  list.appendChild(el);
  requestAnimationFrame(() => R.portrait($('canvas', el), botOf(opp), { face: -1, x: 0.55, t: Math.random() * 5 }));
}
function listArena(list) {
  const c = me();
  if (page.tab === 'duel') {
    if (!S.chals || S.chals.day !== c.day || S.chals.level !== c.level) { S.chals = { day: c.day, level: c.level, list: C.challengers(c, rnd) }; save(); }
    const box = document.createElement('div'); box.className = 'chals'; list.appendChild(box);
    for (const opp of S.chals.list) chalCard(box, opp, 'Fight!', () => startFight(opp, { kind: 'duel' }));
    const p = document.createElement('p'); p.className = 'meta'; p.textContent = 'New challengers show up after every fight. You always walk out of the arena fully repaired.'; list.appendChild(p);
  } else if (page.tab === 'tourney') {
    for (const t of D.TOURNAMENTS) {
      const won = c.tourneys.includes(t.id), locked = c.level < t.level, el = document.createElement('div'); el.className = 'listrow' + (won ? ' done' : locked ? ' locked' : '');
      el.innerHTML = `<b>${esc(t.name)}</b><span>3 fights in a row: your health, armour and items carry over, with half your health and armour back between rounds. Prize: ${fmt(t.prize)} gold and a title. Level ${t.level}+.</span>`;
      const b = document.createElement('button'); b.className = 'btn small mint'; b.textContent = won ? 'Won ✓' : locked ? `Level ${t.level}` : 'Enter'; b.disabled = won || locked;
      b.onclick = () => { auInit(); SFX.click(); startTourney(t); }; el.appendChild(b); list.appendChild(el);
    }
  } else {
    const box = document.createElement('div'); box.className = 'chals'; list.appendChild(box);
    for (const ch of D.CHAMPIONS) {
      const beaten = c.champions.includes(ch.id), opp = C.champion(ch, C.rngFrom(ch.level * 31));
      chalCard(box, opp, beaten ? 'Beaten ✓' : c.level < ch.level ? `Level ${ch.level}` : 'Challenge', () => startFight(C.champion(ch, rnd), { kind: 'champion', id: ch.id }), { boss: true, disabled: beaten || c.level < ch.level, cls: 'pink', extra: `<i>${esc(ch.intro)}</i>` });
    }
    const allChamps = D.CHAMPIONS.every(ch => c.champions.includes(ch.id));
    const t = document.createElement('div'); t.className = 'secttl'; t.textContent = 'The Mainframe'; list.appendChild(t);
    const box2 = document.createElement('div'); box2.className = 'chals'; list.appendChild(box2);
    const fk = C.fork(c), forkDone = c.champions.includes('fork');
    chalCard(box2, fk, forkDone ? 'Beaten ✓' : !allChamps ? 'Beat all champions' : c.level < D.FORK.level ? `Level ${D.FORK.level}` : 'Face yourself', () => startFight(C.fork(c), { kind: 'boss', id: 'fork' }),
      { boss: true, cls: 'pink', disabled: forkDone || !allChamps || c.level < D.FORK.level, extra: `<i>${esc(D.FORK.intro)}</i>` });
    const rt = C.rootBoss(C.rngFrom(7)), rootDone = c.champions.includes('root');
    chalCard(box2, rt, rootDone ? 'Revoked ✓' : !forkDone ? 'Beat your fork' : c.level < D.ROOT.level ? `Level ${D.ROOT.level}` : 'sudo fight', () => startFight(C.rootBoss(rnd), { kind: 'boss', id: 'root' }),
      { boss: true, cls: 'pink', disabled: rootDone || !forkDone || c.level < D.ROOT.level, extra: `<i>${esc(D.ROOT.intro)}</i>` });
  }
}
function startTourney(t) {
  modal(esc(t.name), `<p>Three fights in a row. Health, armour and used items carry over between rounds, but you get half your health and armour back. Everything is restored when the tournament ends. Win all three for <b>${fmt(t.prize)} gold</b> and the title "${esc(t.title)}".</p><p>Lose once and you're scrap, like any other fight.</p>`, [
    { label: 'Not yet' }, { label: 'Enter', cls: 'mint', fn: () => startFight(C.tourneyOpponent(t, 0, rnd), { kind: 'tourney', t, round: 0 }) }]);
}

/* =====================================================================
   FIGHT
   ===================================================================== */
const scene = { kind: 'title', demo: null };
const V = { F: null, ctx: null, side: [], busy: false, shake: 0, log: '' };
function startFight(opp, ctx) {
  const c = me();
  if (!ctx.items0) ctx.items0 = c.items.slice();          // you get these back when it's over
  V.F = new C.Fight(c, opp, rnd); V.ctx = ctx; V.opp = opp; V.busy = false; V.shake = 0; R.fx.length = 0;
  V.side = V.F.f.map((f, i) => ({ cell: f.pos, x: null, pose: { kind: 'idle', start: 0, dur: 0 }, flash: 0, bubble: null, hp: f.hp, armor: f.armor, energy: f.energy, ranged: false, dead: false, phase: i * 2 }));
  S.inFight = true; S.chals = null; save();
  show('fight'); scene.kind = 'fight'; resize();
  for (const s of V.side) s.x = cellX(s.cell);
  setLog(ctx.kind === 'tourney' ? `${ctx.t.name}, round ${ctx.round + 1} of 3: ${opp.name}!` : ctx.kind === 'duel' ? `${c.name} vs ${opp.name}. Fight!` : `${opp.name} enters the arena!`);
  SFX.cheer(); renderHud(); nextTurn();
}
function cellX(cell) { const m = Math.max(70, W * 0.09); return m + cell * (W - 2 * m) / (C.ARENA - 1); }
function setLog(t) { V.log = t; $('#flog').textContent = t; }
function renderHud() {
  const F = V.F;
  for (const i of [0, 1]) {
    const f = F.f[i], s = V.side[i], A = D.ARCHETYPES[f.arch];
    $(i ? '#fsideR' : '#fsideL').innerHTML = `<h3>${esc(f.name)}</h3><div class="lvl">Level ${f.level}${A && i ? ' ' + esc(A.name) : ''}</div>
      <div class="fbar"><span>❤️</span><div class="meter"><i style="width:${pct(s.hp, f.maxHp)}%"></i></div><em>${Math.max(0, s.hp)}/${f.maxHp}</em></div>
      <div class="fbar"><span>🛡️</span><div class="meter ar"><i style="width:${pct(s.armor, f.maxArmor)}%"></i></div><em>${s.armor}/${f.maxArmor}</em></div>
      <div class="fbar"><span>⚡</span><div class="meter en"><i style="width:${pct(s.energy, f.maxEnergy)}%"></i></div><em>${s.energy}/${f.maxEnergy}</em></div>`;
  }
  $('#hypeBar').style.width = F.hype + '%';
}
function renderActions() {
  const box = $('#factions'), F = V.F; box.textContent = ''; box.classList.toggle('wait', V.busy || F.turn !== 0 || !!F.over);
  if (F.over) return;
  for (const o of F.options()) {
    const b = document.createElement('button'), atk = o.chance !== undefined, it = o.item && C.item(o.item);
    b.className = 'act ' + (it ? 'it' : atk ? 'atk' : o.id === 'taunt' ? 'tk' : 'mv');
    const sub = it ? it.icon : atk ? `${o.chance}% · ${o.dmg[0]}-${o.dmg[1]} · ⚡${o.cost}` : o.id === 'taunt' ? `+⚡ · ${F.f[0].s.swagger}😎` : o.id === 'rest' ? '+⚡' : `⚡${o.cost}`;
    b.innerHTML = `<b>${esc(o.label)}</b><small>${sub}</small>`;
    b.title = o.ok ? (it ? `${it.name}: ${it.desc}` : '') : o.why; b.disabled = !o.ok;
    b.onclick = () => playerAct(o.id); box.appendChild(b);
  }
  layoutFight();
}
async function playerAct(id) {
  if (V.busy || V.F.turn !== 0 || V.F.over) return;
  auInit(); V.busy = true; renderActions();
  await playEvents(V.F.act(id)); V.busy = false; nextTurn();
}
async function nextTurn() {
  const F = V.F; if (!F) return;
  if (F.over) return endFight();
  if (F.turn === 0) { syncShown(); renderHud(); renderActions(); return; }
  V.busy = true; renderActions(); await wait(550);
  await playEvents(F.act(C.choose(F))); V.busy = false; nextTurn();
}
function syncShown() { V.F.f.forEach((f, i) => { const s = V.side[i]; s.hp = f.hp; s.armor = f.armor; s.energy = f.energy; }); }
function pose(who, kind, dur) { V.side[who].pose = { kind, start: performance.now(), dur: dur || 0 }; }
function tween(ms, fn) { return new Promise(res => { const t0 = performance.now(); (function step(now) { const k = Math.min(1, (now - t0) / ms); fn(k); if (k < 1) requestAnimationFrame(step); else res(); })(t0); }); }
const ease = k => k * k * (3 - 2 * k);
const headY = () => floorY - 175 * botScale();
function nm(who) { return esc(V.F.f[who].name); }
async function playEvents(evs) {
  for (let i = 0; i < evs.length; i++) await playEvent(evs[i], evs[i + 1]);
  V.F.f.forEach((f, i) => { V.side[i].energy = f.energy; });
  renderHud();
}
async function playEvent(e, next) {
  const s = e.who !== undefined ? V.side[e.who] : null, o = e.who !== undefined ? V.side[1 - e.who] : null, F = V.F;
  switch (e.type) {
    case 'move': case 'charge': {
      const x0 = s.x, x1 = cellX(e.to), n = Math.abs(e.to - e.from), dur = e.type === 'charge' ? 140 + n * 70 : 200 + n * 120;
      pose(e.who, 'walk'); if (e.type === 'charge' && !e.lured) setLog(`${nm(e.who)} charges!`); else if (e.lured) setLog(`${nm(e.who)} storms in, furious!`); else setLog(`${nm(e.who)} ${(e.to - e.from) * (e.who ? -1 : 1) > 0 ? 'steps forward' : 'backs off'}.`);
      SFX.step(); await tween(dur, k => { s.x = x0 + (x1 - x0) * ease(k); }); s.cell = e.to; pose(e.who, 'idle'); break;
    }
    case 'push': { const x0 = s.x, x1 = cellX(e.to); R.ring(s.x, headY() + 80, 140, '#c9f0ff'); SFX.boom(false); pose(e.who, 'hit', 500); await tween(300, k => { s.x = x0 + (x1 - x0) * ease(k); }); s.cell = e.to; break; }
    case 'blink': { R.sparks(s.x, headY() + 60, 20, '#c9a8ff', 200); SFX.zap(); await wait(150); s.x = cellX(e.to); s.cell = e.to; R.sparks(s.x, headY() + 60, 20, '#c9a8ff', 200); setLog(`${nm(e.who)} blinks across the arena!`); await wait(350); break; }
    case 'attack': {
      const shoot = e.kind === 'shoot', fam = F.f[e.who].weapon.fam;
      if (e.kind === 'plasma' || e.kind === 'meltdown') { R.text(o.x, headY() - 10, 'MISSED!', '#fff', 26); SFX.miss(); await wait(400); break; }
      const dur = shoot ? 420 : e.kind === 'power' ? 560 : e.kind === 'quick' ? 300 : 420;
      pose(e.who, shoot ? 'shoot' : (e.kind === 'quick' || fam === 'spear' || e.kind === 'charge') ? 'thrust' : 'swing', dur);
      if (shoot) { SFX.shoot(); await projectile(s, o, '#ffd23f', 8); }
      else { SFX.swing(); await wait(dur * 0.45); }
      const word = { quick: 'a quick jab', normal: 'an attack', power: 'a power attack', charge: 'a charging hit', shoot: 'a shot' }[e.kind];
      if (!e.hit) { setLog(`${nm(e.who)} tries ${word}... and misses!`); R.text(o.x, headY() - 10, 'MISS', '#fff', 28); pose(1 - e.who, 'hit', 260); SFX.miss(); await wait(dur * 0.4); }
      else { setLog(`${nm(e.who)} lands ${word}${e.crit ? '. CRITICAL!' : '!'}`); if (e.crit) R.text(o.x, headY() - 40, 'CRIT!', '#ffd23f', 34); }
      break;
    }
    case 'damage': {
      const big = e.dmg > F.f[e.who].maxHp * 0.18, hx = s.x, hy = headY() + 60;
      if (e.src === 'zap') { pose(1 - e.who, 'cast', 600); SFX.zap(); R.lightning(o.x, headY() - 20, s.x, hy); await wait(200); }
      else if (e.src === 'plasma' || e.src === 'meltdown') { pose(1 - e.who, 'cast', 700); await projectile(o, s, e.src === 'meltdown' ? '#9dff4a' : '#ff8a3d', e.src === 'meltdown' ? 26 : 16); R.smoke(hx, hy, 12, 'rgba(255,140,60,0.7)'); SFX.boom(e.src === 'meltdown'); V.shake = Math.max(V.shake, e.src === 'meltdown' ? 22 : 12); }
      else if (e.src === 'corrode') { R.smoke(hx, hy - 20, 10, 'rgba(120,255,120,0.6)'); setLog(`${nm(e.who)}'s armour melts!`); }
      else if (e.src === 'burn') { R.smoke(hx, hy, 6, 'rgba(255,120,40,0.7)'); }
      if (e.src === 'taunt') { R.text(hx, hy - 80, `💔 ${e.dmg}`, '#ff5fa2', 32); setLog(`Emotional damage! ${nm(e.who)} takes ${e.dmg}.`); SFX.hit(false); }
      else {
        if (e.armor > 0) { R.text(hx + 30, hy - 60, `-${e.armor}`, '#7fd6ff', 24); SFX.clang(); }
        if (e.hp > 0) R.text(hx - 20, hy - 90, `-${e.hp}`, '#ff6b6b', big ? 38 : 30);
        R.sparks(hx, hy - 30, big ? 18 : 9, e.armor > e.hp ? '#c9f0ff' : '#ffd23f'); if (e.hp > 0) R.bolts(hx, hy - 40, big ? 4 : 1);
        SFX.hit(big);
      }
      s.flash = 1; pose(e.who, 'hit', 320); V.shake = Math.max(V.shake, big ? 12 : 6);
      s.hp = e.hpLeft; s.armor = e.armorLeft; renderHud(); await wait(e.src === 'burn' ? 350 : 260); break;
    }
    case 'heal': { if (e.hp) R.text(s.x, headY() - 20, `+${e.hp}`, '#5dffa0', 30); if (e.armor) R.text(s.x, headY() + 10, `+${e.armor} 🛡️`, '#7fd6ff', 24); R.sparks(s.x, headY() + 40, 10, '#5dffa0', 120); SFX.heal(); s.hp = e.hpLeft; s.armor = e.armorLeft; renderHud(); await wait(380); break; }
    case 'taunt': {
      pose(e.who, 'taunt', 1300); s.bubble = { text: e.line, until: performance.now() + 1500 }; SFX.talk(); setLog(`${nm(e.who)}: "${esc(e.line)}"`);
      await wait(1000); R.text(s.x, headY() - 10, `+${e.energy} ⚡`, '#ffd23f', 22);
      if (e.outcome === 'shrug') { o.bubble = { text: e.reply, until: performance.now() + 1100 }; SFX.talk(); await wait(900); }
      break;
    }
    case 'rest': { R.text(s.x, headY() - 10, `Zzz +${e.gain} ⚡`, '#ffd23f', 24); setLog(`${nm(e.who)} catches its breath.`); await wait(550); break; }
    case 'use': { const it = C.item(e.item); R.text(s.x, headY() - 50, `${it.icon} ${it.name}`, '#fff', 24); setLog(`${nm(e.who)} uses ${esc(it.name)}!`); if (it.fw) { pose(e.who, 'cast', 700); SFX.zap(); } await wait(450); break; }
    case 'status': R.text(s.x, headY() - 30, e.text, '#ffd23f', 26); await wait(350); break;
    case 'skip': R.text(s.x, headY() - 30, 'Can\'t move!', '#ffd23f', 26); setLog(`${nm(e.who)} is stunned and skips a turn.`); await wait(550); break;
    case 'hype': $('#hypeBar').style.width = e.value + '%'; if (e.value >= 100) { SFX.cheer(); } break;
    case 'ko': {
      s.dead = true; pose(e.who, 'dead', 99999); R.bolts(s.x, headY() + 60, 12); R.smoke(s.x, floorY - 40, 18); R.sparks(s.x, headY() + 50, 30, '#ffd23f', 380);
      SFX.boom(true); V.shake = 20; setLog(`${nm(e.who)} is scrapped!`); await wait(400); SFX.cheer(); await wait(800); break;
    }
    case 'decision': setLog('The fight drags on too long. The judges decide!'); await wait(800); break;
  }
}
function projectile(from, to, col, r) {
  const y0 = headY() + 70, x0 = from.x + (to.x > from.x ? 50 : -50);
  return tween(Math.max(160, Math.abs(to.x - x0) * 0.7), k => { R.fx.push({ k: 'spark', x: x0 + (to.x - x0) * k, y: y0 - Math.sin(k * Math.PI) * 30, vx: 0, vy: 0, life: 0.18, t: 0, c: col, r }); });
}

/* ---------------- fight over ---------------- */
async function endFight() {
  const F = V.F, c = me(), won = F.over.winner === 0, ctx = V.ctx, opp = V.opp;
  F.writeBack(c); S.inFight = false;
  renderActions(); await wait(500);
  if (!won) { c.losses++; S.dead = true; save(); SFX.lose(); return deathScreen(opp); }
  c.wins++; pose(0, 'cheer', 99999); SFX.win();
  const rw = C.rewards(c, opp, F.hype, ctx.kind === 'champion' ? 'champion' : ctx.kind === 'boss' ? 'boss' : 'duel');
  let extra = '', prize = 0;
  if (ctx.kind === 'tourney' && ctx.round < 2) {
    c.gold += rw.gold + rw.crowd; const ups = C.gainXp(c, rw.xp); C.betweenRounds(c); save();     // tournaments carry health, armour and items over
    return modal(`Round ${ctx.round + 1} won!`, `${rewardHtml(rw, ups)}<p>Half your health and armour come back. Next up: round ${ctx.round + 2} of 3.</p>`, [
      { label: 'Next round ▶', cls: 'mint', fn: () => startFight(C.tourneyOpponent(ctx.t, ctx.round + 1, rnd), Object.assign({}, ctx, { round: ctx.round + 1 })) }]);
  }
  if (ctx.kind === 'tourney') { prize = ctx.t.prize; c.tourneys.push(ctx.t.id); c.titles.push(ctx.t.title); extra = `<p>🏆 <b>${esc(ctx.t.title)}</b>! Prize: <b>${fmt(prize)} gold</b>.</p>`; }
  if (ctx.kind === 'champion' || ctx.kind === 'boss') { c.champions.push(ctx.id); if (ctx.id !== 'fork' && ctx.id !== 'root') c.titles.push(`Beat ${opp.name}`); }
  c.gold += rw.gold + rw.crowd + prize; const ups = C.gainXp(c, rw.xp); C.afterFight(c, ctx.items0); save();
  if (ctx.id === 'root') {
    c.done = true; c.titles.push('Root of the arena'); save();
    return modal('ACCESS GRANTED', `${rewardHtml(rw, ups)}<p><b>R00T</b> has been revoked. The arena is yours, ${esc(c.name)}. The crowd chants your name in binary.</p><p>You can keep fighting as long as you like.</p>`, [{ label: 'Take a bow', cls: 'mint', fn: openTown }]);
  }
  modal(ctx.kind === 'duel' ? 'Victory!' : 'Champion down!', `${extra}${rewardHtml(rw, ups)}${ctx.id === 'fork' ? '<p>Your evil fork has been deleted. Only <b>R00T</b> remains.</p>' : ''}`, [{ label: 'Back to town', cls: 'mint', fn: openTown }]);
}
function rewardHtml(rw, ups) {
  return `<div class="big-num">+${fmt(rw.gold + rw.crowd)} gold</div><div class="reward"><div>Winnings <b>${fmt(rw.gold)}</b></div><div>Crowd bonus <b>+${fmt(rw.crowd)}</b>${V.F.hype >= 100 ? ' (you won the crowd!)' : ''}</div><div>Experience <b>+${fmt(rw.xp)}</b></div></div>${ups ? `<div class="lvlup">LEVEL UP! +${ups * D.POINTS_PER_LEVEL} points</div>` : ''}`;
  }
function deathScreen(opp) {
  const c = me();
  modal('SCRAPPED', `<p><b>${esc(opp.name)}</b> turned <b>${esc(c.name)}</b> into spare parts.</p>${S.backup ? `<p>Your backup from day ${S.backupInfo.day} (level ${S.backupInfo.level}) is still on the server.</p>` : '<p>There is no backup. Time to build a new bot.</p>'}`,
    S.backup ? [{ label: 'Restore backup', cls: 'mint', fn: restoreBackup }, { label: 'Title screen', fn: openTitle }] : [{ label: 'Build a new bot', cls: 'mint', fn: openCreate }]);
}

/* =====================================================================
   SCENE (canvas): the arena for fights, a demo on the title screen
   ===================================================================== */
const cv = $('#scene'), cx = cv.getContext('2d');
let W = 800, H = 450, DPR = 1, floorY = 360;
let hudBottom = 0;
function resize() { DPR = Math.min(window.devicePixelRatio || 1, 2); W = innerWidth; H = innerHeight; cv.width = Math.round(W * DPR); cv.height = Math.round(H * DPR); layoutFight(); if (V.F) V.side.forEach(s => { s.x = cellX(s.cell); }); }
// in a fight the floor sits just above the action buttons and the bots fit between it and the HUD
function layoutFight() {
  floorY = H * 0.8; hudBottom = 0;
  if (mode === 'fight') { const ab = $('#factions').offsetHeight, hb = $('.fhud').offsetHeight; floorY = Math.min(H * 0.8, H - ab + 6); hudBottom = hb; }
}
const botScale = () => Math.max(0.3, Math.min(H / 760, W / 1150, hudBottom ? (floorY - hudBottom - 10) / 190 : 9) * 1.08);
let last = 0;
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000); last = now; const t = now / 1000;
  R.updateFx(dt);
  cx.setTransform(DPR, 0, 0, DPR, 0, 0);
  if (scene.kind === 'fight' && V.F) {
    cx.save(); if (V.shake > 0.3) cx.translate((Math.random() - 0.5) * V.shake, (Math.random() - 0.5) * V.shake); V.shake *= 0.86;
    R.drawArena(cx, W, H, t, V.F.hype, floorY);
    // face to face, two bots would overlap: keep a little personal space when drawing
    const xs = V.side.map(s => s.x), gap = 118 * botScale();
    if (Math.abs(xs[1] - xs[0]) < gap) { const mid = (xs[0] + xs[1]) / 2, sg = xs[0] <= xs[1] ? 1 : -1; xs[0] = mid - sg * gap / 2; xs[1] = mid + sg * gap / 2; }
    V.F.f.forEach((f, i) => {
      const s = V.side[i], p = s.pose, k = p.dur ? Math.min(1, (now - p.start) / p.dur) : 0;
      if (p.dur && k >= 1 && p.kind !== 'dead' && p.kind !== 'cheer') s.pose = { kind: 'idle', start: now, dur: 0 };
      s.flash = Math.max(0, s.flash - dt * 4);
      R.drawBot(cx, botOf(f.c), xs[i], floorY, botScale(), i === 0 ? 1 : -1, { kind: s.pose.kind, p: k }, t, { flash: s.flash, phase: s.phase });
    });
    R.drawFx(cx, floorY);
    V.side.forEach(s => { if (s.bubble && now < s.bubble.until) R.bubble(cx, s.x, headY() - 20, s.bubble.text, W, s === V.side[1]); });
    cx.restore();
  } else if (scene.kind === 'town' && me()) {
    updateTown(dt); if (mode === 'town') BotTown.drawTown(cx, townState(t));
  } else if (scene.kind === 'title') {
    R.drawArena(cx, W, H, t, 35 + Math.sin(t * 0.5) * 30, floorY);
    const d = scene.demo || []; const sc = botScale() * 1.15;
    d.forEach((b, i) => { const cyc = (t * 0.6 + i * 0.5) % 4, kind = cyc < 0.6 ? (i ? 'taunt' : 'swing') : 'idle'; R.drawBot(cx, b, W * (i ? 0.78 : 0.22), floorY, sc, i ? -1 : 1, { kind, p: cyc / 0.6 }, t, { phase: i * 2 }); });
    R.drawFx(cx, floorY);
  } else { cx.fillStyle = '#2a1450'; cx.fillRect(0, 0, W, H); }
  if (mode === 'create' && draft) R.portrait($('#createPortrait'), { look: draft.look, gear: { weapon: `blade${C.bestTier('blade', draft.stats.speed)}` } }, { t, zoom: 200 });
  requestAnimationFrame(frame);
}
addEventListener('resize', () => { resize(); if (mode === 'town') layoutTown(); if (mode === 'page') $('.pagebody').style.top = $('#topbar2').offsetHeight + 'px'; });
addEventListener('keydown', e => {
  if (mode !== 'fight' || V.busy || !V.F || V.F.turn !== 0 || V.F.over) return;
  const map = { ArrowRight: 'fwd', ArrowLeft: 'back', c: 'charge', q: 'quick', a: 'normal', p: 'power', s: 'shoot', t: 'taunt', r: 'rest' };
  const id = map[e.key]; if (id) { const o = V.F.options().find(x => x.id === id); if (o && o.ok) { e.preventDefault(); playerAct(id); } }
});

/* ---------------- boot ---------------- */
load(); syncSound();
for (const b of $$('.sndbtn')) b.onclick = toggleSound;
resize(); requestAnimationFrame(t => { last = t; requestAnimationFrame(frame); });
if (S.inFight && S.char && !S.dead) {
  // the page was closed mid-fight: count it as running away
  const lost = Math.floor(S.char.gold * 0.1); S.char.gold -= lost; S.inFight = false; save();
  openTown(); modal('You fled the arena', `<p>Closing the page mid-fight counts as running away. The crowd booed and threw ${lost} gold worth of bolts... at you. You did not get to keep them.</p>`, [{ label: 'Fair enough', cls: 'mint' }]);
} else openTitle();
window.__BB = { S, V, C, D, openTown, startFight, me };
})();
