/* epoch.war game: the screen, the buttons, sound and saving. Rules are in core.js, drawing in draw.js. */
(function () {
"use strict";
const { AGES, ALL, LAST, XP_NEXT, SLOT_COST, SLOTS, FRONT, SPECIAL_CD, QUEUE_MAX, DIFFICULTY, ARMORY, REPAIR, armoryCost, repairCost, Battle } = EW;
const SPEEDS = [1, 3, 10];
const R = EWDraw, GY = R.GY;
const $ = s => document.querySelector(s), $$ = s => Array.from(document.querySelectorAll(s));
const fmt = n => Math.floor(n).toLocaleString('en-US');
const short = n => n >= 1e6 ? (n / 1e6).toFixed(n >= 1e7 ? 0 : 1) + 'M' : n >= 1e4 ? Math.round(n / 1e3) + 'k' : fmt(n);

/* ---------------- save ---------------- */
const SAVE_KEY = 'arrayl.ist:epochwar:save:v1';
let SAVE = { sound: true, best: {}, wins: 0, played: 0 };
try { const o = JSON.parse(localStorage.getItem(SAVE_KEY) || 'null'); if (o && typeof o === 'object') SAVE = Object.assign(SAVE, o); } catch (e) { /* fresh */ }
const store = () => { try { localStorage.setItem(SAVE_KEY, JSON.stringify(SAVE)); } catch (e) { /* blocked */ } };

/* ---------------- sound: tiny synth ---------------- */
const AU = { ctx: null, master: null, last: {} };
function auInit() { if (AU.ctx === false) return; if (AU.ctx) { if (AU.ctx.state === 'suspended') AU.ctx.resume(); return; } try { AU.ctx = new (window.AudioContext || window.webkitAudioContext)(); AU.master = AU.ctx.createGain(); AU.master.gain.value = 0.45; AU.master.connect(AU.ctx.destination); } catch (e) { AU.ctx = false; } }
function tone(f, d, type, v, slide, delay) { if (!SAVE.sound || !AU.ctx) return; const t = AU.ctx.currentTime + (delay || 0), o = AU.ctx.createOscillator(), g = AU.ctx.createGain(); o.type = type || 'square'; o.frequency.setValueAtTime(f, t); if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, f * slide), t + d); g.gain.setValueAtTime(v || 0.05, t); g.gain.exponentialRampToValueAtTime(0.0001, t + d); o.connect(g); g.connect(AU.master); o.start(t); o.stop(t + d + 0.03); }
function noise(d, v, freq) { if (!SAVE.sound || !AU.ctx) return; const t = AU.ctx.currentTime, n = Math.floor(AU.ctx.sampleRate * d), b = AU.ctx.createBuffer(1, n, AU.ctx.sampleRate), dd = b.getChannelData(0); for (let i = 0; i < n; i++) dd[i] = (Math.random() * 2 - 1) * (1 - i / n); const s = AU.ctx.createBufferSource(), f = AU.ctx.createBiquadFilter(), g = AU.ctx.createGain(); s.buffer = b; f.type = 'lowpass'; f.frequency.value = freq || 1500; g.gain.value = v || 0.2; s.connect(f); f.connect(g); g.connect(AU.master); s.start(t); }
// the battle makes a lot of noise; the same sound plays at most every few frames
function sfx(name, fn, gap) { const now = performance.now(); if (AU.last[name] && now - AU.last[name] < (gap || 60)) return; AU.last[name] = now; fn(); }
const SFX = {
  click: () => { tone(660, 0.05, 'square', 0.04); tone(990, 0.05, 'square', 0.03, 0, 0.04); },
  coin: () => sfx('coin', () => tone(1320, 0.08, 'square', 0.025), 90),
  melee: () => sfx('melee', () => noise(0.06, 0.12, 2500), 70),
  shoot: p => sfx('shoot' + p, () => p === 'laser' || p === 'beam' ? tone(1600, 0.12, 'sawtooth', 0.03, 0.3) : p === 'bullet' ? noise(0.05, 0.12, 4000) : tone(300, 0.08, 'triangle', 0.04, 0.5), 80),
  boom: big => sfx('boom', () => { noise(big ? 0.5 : 0.25, big ? 0.3 : 0.15, 700); tone(80, big ? 0.4 : 0.2, 'sawtooth', 0.08, 0.4); }, 90),
  die: () => sfx('die', () => tone(400, 0.12, 'square', 0.03, 0.5), 80),
  evolve: () => [392, 523, 659, 784, 1046].forEach((f, i) => tone(f, 0.25, 'triangle', 0.07, 0, i * 0.09)),
  special: () => { tone(200, 0.6, 'sawtooth', 0.06, 3); noise(0.6, 0.12, 3000); },
  build: () => { tone(300, 0.08, 'square', 0.05); tone(500, 0.1, 'square', 0.05, 0, 0.08); },
  win: () => [523, 659, 784, 1046, 1318].forEach((f, i) => tone(f, 0.3, 'triangle', 0.08, 0, i * 0.12)),
  lose: () => [392, 330, 262, 196].forEach((f, i) => tone(f, 0.4, 'sawtooth', 0.05, 0.8, i * 0.2)),
  no: () => tone(150, 0.12, 'square', 0.05),
};
function syncSound() { for (const b of $$('.sndbtn')) b.textContent = SAVE.sound ? '🔊' : '🔇'; }
for (const b of $$('.sndbtn')) b.onclick = () => { auInit(); SAVE.sound = !SAVE.sound; store(); syncSound(); SFX.click(); };
syncSound();

/* ---------------- canvas: the 1280-wide field sits right above the button bar ---------------- */
const cv = $('#game'), cx = cv.getContext('2d');
let W = 1280, H = 720, DPR = 1, S = 1, OX = 0, OY = 0;
function resize() {
  DPR = Math.min(window.devicePixelRatio || 1, 2); W = innerWidth; H = innerHeight; cv.width = Math.round(W * DPR); cv.height = Math.round(H * DPR);
  // the field fits between the top bar and the button bar
  const playing = $('#bar').classList.contains('on'), bar = playing ? $('#bar').offsetHeight : 0, top = playing ? $('#top').offsetHeight - 6 : 0, avail = H - bar - top;
  S = Math.min(W / 1290, avail / 600); OX = (W - 1280 * S) / 2; OY = top + avail - 590 * S;
}
addEventListener('resize', resize);
const toWorld = (sx, sy) => ({ x: (sx - OX) / S, y: (sy - OY) / S });

/* =====================================================================
   GAME STATE
   ===================================================================== */
let B = null, diffId = 'normal', paused = true, speed = 1, acc = 0, mode = null, endT = 0, planes = [], ageShown = -1, flash = [];
function hint(s) { const h = $('#hint'); h.textContent = s || ''; h.classList.toggle('on', !!s); }
function start(d) {
  auInit(); diffId = d; B = new Battle(d); paused = false; speed = 1; acc = 0; mode = null; endT = 0; planes = []; R.fx.length = 0; ageShown = -1; flash = [];
  SAVE.played++; store();
  for (const id of ['title', 'end', 'pause']) $('#' + id).classList.remove('on');
  $('#top').classList.add('on'); $('#bar').classList.add('on'); $('#btnSpeed').textContent = '1×'; $('#btnSpeed').classList.remove('fast'); resize(); buildButtons(); syncHold(); hint('');
}
function toTitle() {
  B = null; paused = true; $('#top').classList.remove('on'); $('#bar').classList.remove('on'); $('#end').classList.remove('on'); $('#pause').classList.remove('on'); hint('');
  $('#title').classList.add('on'); resize(); renderTitle();
}
function renderTitle() {
  const box = $('#diffs'); box.textContent = '';
  for (const [id, d] of Object.entries(DIFFICULTY)) {
    const b = document.createElement('button'), best = SAVE.best[id];
    b.className = 'diff ' + id;
    b.innerHTML = `<b>${d.name}</b><small>${d.mult === 1 ? 'A fair fight' : `Enemies have ${d.mult}× health and damage`}</small><em>${best ? `won in ${fmtTime(best)}` : ''}</em>`;
    b.onclick = () => { SFX.click(); start(id); };
    box.appendChild(b);
  }
}
const fmtTime = s => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

/* ---------------- the button bar ---------------- */
function iconCanvas(draw) {
  const c = document.createElement('canvas'), d = Math.min(window.devicePixelRatio || 1, 2); c.width = 56 * d; c.height = 44 * d;
  const x = c.getContext('2d'); x.scale(d, d); draw(x); return c;
}
function buildButtons() {
  const S0 = B.s[0], A = AGES[S0.age]; ageShown = S0.age;
  const units = $('#units'); units.textContent = '';
  A.units.forEach((u, i) => {
    const b = document.createElement('button'); b.className = 'ubtn'; b.dataset.id = u.id; b.title = `${u.name}: ${u.hp} health, ${u.dmg} damage${u.ranged ? ', ranged' : ''}`;
    b.appendChild(iconCanvas(c => { const sc = u.role === 'super' ? 0.42 : u.look.kind === 'foot' ? 0.6 : 0.5; c.translate(28, 42); c.scale(sc, sc); c.translate(0, -GY); R.drawUnit(c, { id: u.id, side: 0, x: 0, uid: i + 1, hp: 1, max: 1, walk: 0, atk: 0 }, 0); }));
    b.insertAdjacentHTML('beforeend', `<span class="key">${i + 1}</span><b>${u.name}</b><small>${short(u.cost)}</small>`);
    b.onclick = () => trainUnit(u.id); units.appendChild(b);
  });
  const tur = $('#turrets'); tur.textContent = '';
  A.turrets.forEach((t, i) => {
    const b = document.createElement('button'); b.className = 'ubtn turret'; b.dataset.id = t.id; b.title = `${t.name}: ${t.dmg} damage, range ${t.range}${t.splash ? ', splash' : ''}`;
    b.appendChild(iconCanvas(c => { c.translate(22, 32); c.scale(0.8, 0.8); R.drawTurret(c, t, R.TEAM[0], 0, 0); }));
    b.insertAdjacentHTML('beforeend', `<span class="key">${'QWE'[i]}</span><b>${t.name}</b><small>${short(t.cost)}</small>`);
    b.onclick = () => pickTurret(t.id); tur.appendChild(b);
  });
  const slot = document.createElement('button'); slot.className = 'ubtn slot'; slot.id = 'btnSlot'; slot.innerHTML = '<span class="big">➕</span><b>Turret slot</b><small id="slotCost"></small>'; slot.onclick = buySlot; tur.appendChild(slot);
  const sell = document.createElement('button'); sell.className = 'ubtn sell'; sell.id = 'btnSell'; sell.innerHTML = '<span class="big">💰</span><b>Sell turret</b><small>half back</small>'; sell.onclick = toggleSell; tur.appendChild(sell);
  const base = $('#base'); base.textContent = '';
  const rep = document.createElement('button'); rep.className = 'ubtn'; rep.id = 'btnRepair'; rep.title = `Repair ${REPAIR.share * 100}% of your base. Once every ${REPAIR.cd} seconds.`;
  rep.innerHTML = '<span class="key">R</span><span class="big">🔧</span><b>Repair base</b><small id="repairCost"></small><i class="cd" id="repairCd"></i>'; rep.onclick = doRepair; base.appendChild(rep);
  for (const kind of ['weapons', 'armor']) {
    const b = document.createElement('button'); b.className = 'ubtn'; b.id = 'btnUp-' + kind; b.title = `${ARMORY[kind].name}: +${ARMORY[kind].per * 100}% ${kind === 'weapons' ? 'damage' : 'health'} for all your troops, for the rest of the game`;
    b.innerHTML = `<span class="big">${ARMORY[kind].icon}</span><b>${ARMORY[kind].name} <span id="lv-${kind}"></span></b><small id="upCost-${kind}"></small>`; b.onclick = () => doUpgrade(kind); base.appendChild(b);
  }
  const A2 = AGES[S0.age]; $('#specialIcon').textContent = A2.special.icon; $('#specialName').textContent = A2.special.name; $('#ageName').textContent = A2.name;
}
function trainUnit(id) { auInit(); if (!B || paused) return; if (B.train(0, id)) SFX.click(); else { SFX.no(); const S0 = B.s[0]; hint(S0.queue.length >= QUEUE_MAX ? 'The training queue is full' : 'Not enough gold'); setTimeout(() => hint(''), 1100); } }
function pickTurret(id) {
  auInit(); if (!B || paused) return; const S0 = B.s[0], t = ALL[id];
  if (S0.gold < t.cost) { SFX.no(); hint('Not enough gold'); setTimeout(() => hint(''), 1100); return; }
  const free = []; for (let k = 0; k < S0.slots; k++) if (!S0.turrets[k]) free.push(k);
  if (!free.length) { SFX.no(); hint(S0.slots < SLOTS.length ? 'No free slot: buy one, or sell a turret' : 'No free slot: sell a turret first'); setTimeout(() => hint(''), 1600); return; }
  if (free.length === 1) { if (B.placeTurret(0, free[0], id)) SFX.build(); return; }
  mode = { place: id }; hint('Tap a glowing slot on your tower'); SFX.click();
}
function doRepair() { auInit(); if (!B || paused) return; if (B.repair(0)) { SFX.build(); } else { SFX.no(); const S0 = B.s[0]; hint(S0.baseHp >= S0.baseMax ? 'Your base is in one piece' : S0.repair > 0 ? `The crew needs ${Math.ceil(S0.repair)}s more` : 'Not enough gold'); setTimeout(() => hint(''), 1200); } }
function doUpgrade(kind) { auInit(); if (!B || paused) return; if (B.upgrade(0, kind)) SFX.evolve(); else { SFX.no(); hint(B.s[0].armory[kind] >= ARMORY.max ? 'Fully upgraded' : 'Not enough gold'); setTimeout(() => hint(''), 1100); } }
function toggleHold() { if (!B) return; B.setHold(0, !B.s[0].hold); SFX.click(); syncHold(); }
function syncHold() { const h = B && B.s[0].hold, b = $('#btnHold'); b.textContent = h ? '✋ Holding' : '🚩 Advance'; b.classList.toggle('hold', !!h); b.title = h ? 'Your troops wait near your base. Click to send them in.' : 'Your troops march. Click to make them hold the line near your base.'; }
$('#btnHold').onclick = toggleHold;
function buySlot() { auInit(); if (!B || paused) return; if (B.buySlot(0)) SFX.build(); else { SFX.no(); hint(B.s[0].slots >= SLOTS.length ? `All ${SLOTS.length} slots are open` : 'Not enough gold'); setTimeout(() => hint(''), 1100); } }
function toggleSell() { auInit(); if (!B) return; mode = mode && mode.sell ? null : { sell: true }; hint(mode ? 'Tap one of your turrets to sell it for half price' : ''); SFX.click(); }
cv.addEventListener('pointerdown', e => {
  if (!B || paused || !mode) return;
  const p = toWorld(e.clientX, e.clientY);
  for (let k = 0; k < B.s[0].slots; k++) {
    const sx = B.slotX(0, k), sy = GY - SLOTS[k].h;
    if (Math.hypot(p.x - sx, p.y - (sy - 10)) > 36) continue;
    if (mode.place && !B.s[0].turrets[k]) { if (B.placeTurret(0, k, mode.place)) SFX.build(); mode = null; hint(''); return; }
    if (mode.sell && B.s[0].turrets[k]) { B.sellTurret(0, k); SFX.coin(); mode = null; hint(''); return; }
  }
  mode = null; hint('');
});
$('#btnEvolve').onclick = () => { auInit(); if (B && !paused && B.evolve(0)) { /* the event plays the effects */ } else SFX.no(); };
$('#btnSpecial').onclick = () => { auInit(); if (B && !paused && B.special(0)) { /* event */ } else SFX.no(); };
$('#btnSpeed').onclick = () => { speed = SPEEDS[(SPEEDS.indexOf(speed) + 1) % SPEEDS.length]; $('#btnSpeed').textContent = speed + '×'; $('#btnSpeed').classList.toggle('fast', speed > 1); SFX.click(); };
function setPause(on) { if (!B || B.over) return; paused = on; $('#pause').classList.toggle('on', on); }
$('#btnPause').onclick = () => setPause(true);
$('#btnResume').onclick = () => setPause(false);
$('#btnQuit').onclick = () => { $('#pause').classList.remove('on'); paused = true; B.s[0].baseHp = 0; B.step(0.01); };
$('#btnAgain').onclick = () => start(diffId);
$('#btnTitle').onclick = () => toTitle();
addEventListener('blur', () => setPause(true));
addEventListener('keydown', e => {
  if (!B || B.over) { if (e.key === 'Enter' && $('#title').classList.contains('on')) start('normal'); return; }
  if (e.key === 'p' || e.key === 'P' || e.key === 'Escape') { if (mode) { mode = null; hint(''); } else setPause(!paused); return; }
  if (paused) return;
  const A = AGES[B.s[0].age], n = '1234'.indexOf(e.key), tq = 'qwe'.indexOf(e.key.toLowerCase());
  if (n >= 0 && A.units[n]) trainUnit(A.units[n].id);
  else if (tq >= 0) pickTurret(A.turrets[tq].id);
  else if (e.key === 's' || e.key === 'S') $('#btnSpecial').onclick();
  else if (e.key === 'v' || e.key === 'V') $('#btnEvolve').onclick();
  else if (e.key === 'f' || e.key === 'F') $('#btnSpeed').onclick();
  else if (e.key === 'r' || e.key === 'R') doRepair();
  else if (e.key === 'h' || e.key === 'H') toggleHold();
});

/* ---------------- what happened in the battle -> effects and sound ---------------- */
const AGE_BANNER = [];
function handle(e) {
  switch (e.type) {
    case 'melee': SFX.melee(); break;
    case 'shoot': SFX.shoot(e.proj); break;
    case 'impact': { const big = e.big || ['boulder', 'bomb', 'ball', 'shell', 'fire', 'rocket'].includes(e.proj); if (big || e.proj === 'rock') { R.boom(e.x, GY - 8, e.big ? 46 : big ? 26 : 12, e.fx === 'orbital' ? '#c9a8ff' : undefined); SFX.boom(e.big); } break; }
    case 'hit': if (Math.random() < 0.35) R.fx.push({ k: 'bit', x: e.x, y: GY - 30, vx: (Math.random() - 0.5) * 120, vy: -120, t: 0, life: 0.5, col: '#ffd23f' }); break;
    case 'die': R.puff(e.x, GY - 10); SFX.die(); if (e.side === 1) { R.text(e.x, GY - 70, `+${short(e.gold)}`, '#ffd23f', 18); SFX.coin(); } break;
    case 'basehit': flash[e.side] = 0.15; break;
    case 'evolve': SFX.evolve(); AGE_BANNER.push({ side: e.side, text: e.side === 0 ? `You reached the ${AGES[e.age].name}!` : `The enemy reached the ${AGES[e.age].name}!`, t: 0 }); if (e.side === 0) buildButtons(); break;
    case 'special': SFX.special(); if (e.fx === 'bombing' || e.fx === 'airship') planes.push({ side: e.side, t: 0, airship: e.fx === 'airship' }); AGE_BANNER.push({ side: e.side, text: AGES[B.s[e.side].age].special.name + '!', t: 0 }); break;
    case 'build': case 'slot': if (e.side === 1) SFX.build(); break;
    case 'repair': R.text(e.side === 0 ? 120 : 1160, GY - 220, `+${short(e.hp)} 🔧`, '#2ee6a6', 22); SFX.build(); break;
    case 'upgrade': if (e.side === 1) AGE_BANNER.push({ side: 1, text: `The enemy upgraded its ${ARMORY[e.kind].name.toLowerCase()}!`, t: 0 }); break;
    case 'over': endT = 0; break;
  }
}

/* ---------------- HUD ---------------- */
function hud() {
  const S0 = B.s[0], A = AGES[S0.age];
  if (S0.age !== ageShown) buildButtons();             // evolved: new troops and turrets
  $('#gold').textContent = fmt(S0.gold);
  const need = XP_NEXT[S0.age];
  $('#xpBar').style.width = need ? Math.min(100, S0.xp / need * 100) + '%' : '100%';
  $('#xpText').textContent = need ? `${short(S0.xp)} / ${short(need)} xp` : `${short(S0.xp)} xp · final age`;
  const ev = $('#btnEvolve'); ev.disabled = !B.canEvolve(0); ev.classList.toggle('ready', B.canEvolve(0)); ev.style.display = S0.age >= LAST ? 'none' : '';
  $('#specialCd').style.width = (S0.special / SPECIAL_CD * 100) + '%'; $('#btnSpecial').disabled = S0.special > 0;
  for (const b of $$('#units .ubtn')) b.disabled = S0.gold < ALL[b.dataset.id].cost || S0.queue.length >= QUEUE_MAX;
  for (const b of $$('#turrets .turret')) { b.disabled = S0.gold < ALL[b.dataset.id].cost; b.classList.toggle('on', !!(mode && mode.place === b.dataset.id)); }
  const sb = $('#btnSlot'); if (sb) { sb.disabled = S0.slots >= SLOTS.length || S0.gold < SLOT_COST[S0.slots]; $('#slotCost').textContent = S0.slots >= SLOTS.length ? 'all open' : short(SLOT_COST[S0.slots]); }
  const rb = $('#btnRepair'); if (rb) { rb.disabled = !B.canRepair(0); $('#repairCost').textContent = S0.baseHp >= S0.baseMax ? 'full health' : short(repairCost(S0)); $('#repairCd').style.height = (S0.repair / REPAIR.cd * 100) + '%'; }
  for (const kind of ['weapons', 'armor']) { const ub = $('#btnUp-' + kind); if (!ub) continue; const lv = S0.armory[kind]; ub.disabled = !B.canUpgrade(0, kind); $('#lv-' + kind).textContent = lv ? 'Lv ' + lv : ''; $('#upCost-' + kind).textContent = lv >= ARMORY.max ? 'maxed' : short(armoryCost(S0, kind)); }
  const sl = $('#btnSell'); if (sl) { sl.classList.toggle('on', !!(mode && mode.sell)); sl.disabled = !S0.turrets.some(Boolean); }
  const q = $('#queue'); let html = '';
  for (let i = 0; i < QUEUE_MAX; i++) { const id = S0.queue[i]; html += `<span>${id ? (AGES[S0.age].units.findIndex(u => u.id === id) + 1 || '?') : ''}${i === 0 && id ? `<i style="width:${Math.min(100, S0.trainT / ALL[id].train * 100)}%"></i>` : ''}</span>`; }
  if (q._h !== html) { q.innerHTML = html; q._h = html; }
}

/* ---------------- drawing ---------------- */
function render(t, dt) {
  cx.setTransform(DPR, 0, 0, DPR, 0, 0);
  const age = B ? B.s[0].age : Math.floor(t / 6) % AGES.length;
  cx.fillStyle = AGES[age].sky[0]; cx.fillRect(0, 0, W, H);
  cx.save(); cx.translate(OX, OY); cx.scale(S, S);
  R.drawSky(cx, age, t);
  if (B) {
    const hi = k => { if (!mode) return null; const S0 = B.s[0]; if (k >= S0.slots) return null; if (mode.place && !S0.turrets[k]) return 'place'; if (mode.sell && S0.turrets[k]) return 'sell'; return null; };
    for (const side of [0, 1]) { cx.save(); if (flash[side] > 0) { cx.translate((Math.random() - 0.5) * 6, 0); flash[side] -= dt; } R.drawBase(cx, side, B.s[side], t, side === 0 ? hi : null); cx.restore(); }
    for (const u of B.units) R.drawUnit(cx, u, t);
    for (const s of B.shots) R.drawShot(cx, s, t);
    for (const d of B.drops) R.drawDrop(cx, d, t);
    for (let i = planes.length - 1; i >= 0; i--) { const p = planes[i]; p.t += dt; const k = p.t / 2.6; if (k > 1) { planes.splice(i, 1); continue; } const px = p.side === 0 ? -100 + k * 1500 : 1380 - k * 1500; if (p.airship) R.drawAirship(cx, px, p.side, T); else R.drawPlane(cx, px, p.side); }
    R.drawFx(cx);
    // base health bars
    for (const side of [0, 1]) {
      const Sd = B.s[side], x = side === 0 ? 20 : 1260 - 180;
      R.rr(cx, x, 40, 180, 22, 11); cx.fillStyle = '#fff8e8'; cx.fill(); cx.lineWidth = 4; cx.strokeStyle = R.INK; cx.stroke();
      cx.fillStyle = side === 0 ? '#2ee6a6' : '#ff5f6f'; R.rr(cx, x + 4, 44, Math.max(0, 172 * Sd.baseHp / Sd.baseMax), 14, 7); cx.fill();
      cx.fillStyle = R.INK; cx.font = '400 14px "Lilita One"'; cx.textAlign = 'center'; cx.textBaseline = 'middle'; cx.fillText(`${side === 0 ? 'You' : 'Enemy'} · ${fmt(Sd.baseHp)} / ${fmt(Sd.baseMax)}`, x + 90, 52);
    }
    // banners
    for (let i = AGE_BANNER.length - 1; i >= 0; i--) {
      const b = AGE_BANNER[i]; b.t += dt; if (b.t > 2.4) { AGE_BANNER.splice(i, 1); continue; }
      const a = b.t < 0.2 ? b.t / 0.2 : b.t > 2 ? (2.4 - b.t) / 0.4 : 1; cx.globalAlpha = a;
      cx.font = '400 40px "Lilita One"'; cx.textAlign = 'center'; cx.lineWidth = 8; cx.strokeStyle = R.INK; cx.strokeText(b.text, 640, 170 + i * 50); cx.fillStyle = b.side === 0 ? '#2ee6a6' : '#ff5f6f'; cx.fillText(b.text, 640, 170 + i * 50); cx.globalAlpha = 1;
    }
  }
  cx.restore();
}

/* ---------------- loop ---------------- */
let last = 0, T = 0;
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000 || 0.016); last = now; T += dt;
  if (B && !paused && !B.over) {
    acc += dt * speed; let n = 0;
    while (acc >= 1 / 60 && n++ < 14) { B.step(1 / 60); acc -= 1 / 60; for (const e of B.drain()) handle(e); }
    if (n >= 14) acc = 0;                       // a slow device at 10x: drop the backlog instead of spiralling
  } else if (B && B.over) {
    for (const e of B.drain()) handle(e);
    endT += dt; if (endT > 1.4 && !$('#end').classList.contains('on')) endScreen();
  }
  if (B && !paused) R.updateFx(dt * speed);
  render(T, B && !paused ? dt * speed : dt);
  if (B) hud();
  requestAnimationFrame(frame);
}
function endScreen() {
  const won = B.over.winner === 0, S0 = B.s[0], time = B.over.t;
  let rec = '';
  if (won) { SAVE.wins++; const best = SAVE.best[diffId]; if (!best || time < best) { SAVE.best[diffId] = time; rec = '<div class="record">New best time!</div>'; } store(); SFX.win(); } else SFX.lose();
  $('#endTitle').textContent = won ? 'Victory!' : 'Your base has fallen';
  $('#endBody').innerHTML = `${won ? `<div class="bigstat">${fmtTime(time)}</div>${rec}` : ''}<p>${DIFFICULTY[diffId].name} · reached the ${AGES[S0.age].name}</p><p>${S0.kills} enemies defeated · ${S0.lost} of your troops fell</p>${won ? '' : '<p style="font-size:15px;color:#6b4a9e">Tip: a turret or two early on pays for itself, and the special clears a crowded lane.</p>'}`;
  $('#end').classList.add('on'); paused = true;
}
renderTitle(); resize();
requestAnimationFrame(t => { last = t; requestAnimationFrame(frame); });
window.__EW = { get B() { return B; }, start, toTitle };
})();
