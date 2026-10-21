/* advanced.war game: the screen, the buttons, sound and saving. Rules are in core.js, drawing in draw.js. */
(function () {
"use strict";
const { AGES, ALL, LAST, XP_NEXT, SLOT_COST, SLOTS, FRONT, QUEUE_MAX, DIFFICULTY, UPGRADES, UPGRADE_IDS, upgradeCost, REPAIR, repairCost,
  FARM, farmCost, farmUpCost, farmCanGo, DOCTRINES, BOON, Battle } = EW;
const SPEEDS = [1, 3, 10];
const R = EWDraw, GY = R.GY;
const $ = s => document.querySelector(s), $$ = s => Array.from(document.querySelectorAll(s));
const fmt = n => Math.floor(n).toLocaleString('en-US');
const short = n => { for (const [v, s] of [[1e12, 'T'], [1e9, 'B'], [1e6, 'M']]) if (n >= v) return (n / v).toFixed(n >= v * 10 ? 0 : 1) + s; return n >= 1e4 ? Math.round(n / 1e3) + 'k' : fmt(n); };

/* ---------------- save (its own key: epoch.war's save is never touched) ---------------- */
const SAVE_KEY = 'arrayl.ist:advancedwar:save:v1';
let SAVE = { sound: true, best: {}, wins: 0, played: 0, docWins: {}, lastDoc: 'warlord' };
try { const o = JSON.parse(localStorage.getItem(SAVE_KEY) || 'null'); if (o && typeof o === 'object') SAVE = Object.assign(SAVE, o); } catch (e) { /* fresh */ }
if (!SAVE.docWins || typeof SAVE.docWins !== 'object') SAVE.docWins = {};
const store = () => { try { localStorage.setItem(SAVE_KEY, JSON.stringify(SAVE)); } catch (e) { /* blocked */ } };

/* ---------------- sound: tiny synth ---------------- */
const AU = { ctx: null, master: null, last: {}, quiet: false };      // quiet: the title-screen demo battle plays without sound
function auInit() { if (AU.ctx === false) return; if (AU.ctx) { if (AU.ctx.state === 'suspended') AU.ctx.resume(); return; } try { AU.ctx = new (window.AudioContext || window.webkitAudioContext)(); AU.master = AU.ctx.createGain(); AU.master.gain.value = 0.45; AU.master.connect(AU.ctx.destination); } catch (e) { AU.ctx = false; } }
function tone(f, d, type, v, slide, delay) { if (!SAVE.sound || !AU.ctx || AU.quiet) return; const t = AU.ctx.currentTime + (delay || 0), o = AU.ctx.createOscillator(), g = AU.ctx.createGain(); o.type = type || 'square'; o.frequency.setValueAtTime(f, t); if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, f * slide), t + d); g.gain.setValueAtTime(v || 0.05, t); g.gain.exponentialRampToValueAtTime(0.0001, t + d); o.connect(g); g.connect(AU.master); o.start(t); o.stop(t + d + 0.03); }
function noise(d, v, freq) { if (!SAVE.sound || !AU.ctx || AU.quiet) return; const t = AU.ctx.currentTime, n = Math.floor(AU.ctx.sampleRate * d), b = AU.ctx.createBuffer(1, n, AU.ctx.sampleRate), dd = b.getChannelData(0); for (let i = 0; i < n; i++) dd[i] = (Math.random() * 2 - 1) * (1 - i / n); const s = AU.ctx.createBufferSource(), f = AU.ctx.createBiquadFilter(), g = AU.ctx.createGain(); s.buffer = b; f.type = 'lowpass'; f.frequency.value = freq || 1500; g.gain.value = v || 0.2; s.connect(f); f.connect(g); g.connect(AU.master); s.start(t); }
// the battle makes a lot of noise; the same sound plays at most every few frames
function sfx(name, fn, gap) { const now = performance.now(); if (AU.last[name] && now - AU.last[name] < (gap || 60)) return; AU.last[name] = now; fn(); }
const SFX = {
  click: () => { tone(660, 0.05, 'square', 0.04); tone(990, 0.05, 'square', 0.03, 0, 0.04); },
  coin: () => sfx('coin', () => tone(1320, 0.08, 'square', 0.025), 90),
  crate: () => sfx('crate', () => { tone(1568, 0.06, 'triangle', 0.04); tone(2093, 0.08, 'triangle', 0.035, 0, 0.05); }, 50),
  pop: () => sfx('pop', () => tone(500, 0.06, 'sine', 0.05, 1.8), 80),
  melee: () => sfx('melee', () => noise(0.06, 0.12, 2500), 70),
  shoot: p => sfx('shoot' + p, () => p === 'laser' || p === 'beam' ? tone(1600, 0.12, 'sawtooth', 0.03, 0.3) : p === 'bullet' ? noise(0.05, 0.12, 4000) : tone(300, 0.08, 'triangle', 0.04, 0.5), 80),
  boom: big => sfx('boom', () => { noise(big ? 0.5 : 0.25, big ? 0.3 : 0.15, 700); tone(80, big ? 0.4 : 0.2, 'sawtooth', 0.08, 0.4); }, 90),
  die: () => sfx('die', () => tone(400, 0.12, 'square', 0.03, 0.5), 80),
  rank: () => sfx('rank', () => [784, 988, 1175].forEach((f, i) => tone(f, 0.12, 'triangle', 0.05, 0, i * 0.06)), 200),
  evolve: () => [392, 523, 659, 784, 1046].forEach((f, i) => tone(f, 0.25, 'triangle', 0.07, 0, i * 0.09)),
  boon: () => [523, 784, 1046].forEach((f, i) => tone(f, 0.2, 'sine', 0.07, 0, i * 0.07)),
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
  // the world shows y -10..630: the battle line at GY = 520 plus a strip of foreground for the farms
  S = Math.min(W / 1290, avail / 640); OX = (W - 1280 * S) / 2; OY = top + avail - 630 * S;
}
addEventListener('resize', resize);
const toWorld = (sx, sy) => ({ x: (sx - OX) / S, y: (sy - OY) / S });

/* =====================================================================
   GAME STATE
   ===================================================================== */
let B = null, DEMO = null, diffId = 'normal', docId = SAVE.lastDoc, paused = true, choosing = false, speed = 1, acc = 0, mode = null, endT = 0, planes = [], ageShown = -1, flash = [], whiteout = 0;
let tab = 'turrets', selFarm = -1;
const V = () => B || DEMO;                         // whichever battle is on screen
function hint(s, ms) { const h = $('#hint'); h.textContent = s || ''; h.classList.toggle('on', !!s); clearTimeout(hint.t); if (s && ms) hint.t = setTimeout(() => hint(''), ms); }
function start(d, doc) {
  auInit(); diffId = d; docId = doc; SAVE.lastDoc = doc; B = new Battle(d, null, { doctrine: doc }); DEMO = null;
  paused = false; choosing = false; speed = 1; acc = 0; mode = null; endT = 0; planes = []; R.fx.length = 0; ageShown = -1; flash = []; tab = 'turrets'; selFarm = -1; AGE_BANNER.length = 0;
  SAVE.played++; store();
  for (const id of ['title', 'end', 'pause', 'doctrines', 'boon']) $('#' + id).classList.remove('on');
  $('#top').classList.add('on'); $('#bar').classList.add('on'); $('#btnSpeed').textContent = '1×'; $('#btnSpeed').classList.remove('fast'); resize(); buildButtons(); syncHold(); hint('');
  const ed = DOCTRINES.find(x => x.id === B.s[1].doctrine);
  if (ed) AGE_BANNER.push({ side: 1, text: `The enemy fights as a ${ed.name} ${ed.icon}`, t: 0 });
  for (const e of B.drain()) handle(e);
}
function toTitle() {
  B = null; paused = true; choosing = false; $('#top').classList.remove('on'); $('#bar').classList.remove('on'); for (const id of ['end', 'pause', 'boon', 'doctrines']) $('#' + id).classList.remove('on'); hint('');
  $('#title').classList.add('on'); resize(); renderTitle(); newDemo();
}
function newDemo() { DEMO = new Battle('normal', null, { ai: [0, 1] }); R.fx.length = 0; planes = []; AGE_BANNER.length = 0; }
function renderTitle() {
  const box = $('#diffs'); box.textContent = '';
  for (const [id, d] of Object.entries(DIFFICULTY)) {
    const b = document.createElement('button'), best = SAVE.best[id];
    b.className = 'diff ' + id;
    b.innerHTML = `<b>${d.name}</b><small>${d.mult === 1 ? 'A fair fight' : `Enemies have ${d.mult}× health and damage${d.farms ? ', and farm' : ''}`}</small><em>${best ? `won in ${fmtTime(best)}` : ''}</em>`;
    b.onclick = () => { auInit(); SFX.click(); pickDoctrine(id); };
    box.appendChild(b);
  }
  $('#record').textContent = SAVE.wins ? `${SAVE.wins} ${SAVE.wins === 1 ? 'win' : 'wins'} in ${SAVE.played} ${SAVE.played === 1 ? 'war' : 'wars'}` : '';
}
function pickDoctrine(d) {
  diffId = d; $('#title').classList.remove('on'); $('#doctrines').classList.add('on');
  $('#docDiff').textContent = DIFFICULTY[d].name;
  const box = $('#docs'); box.textContent = '';
  for (const D of DOCTRINES) {
    const b = document.createElement('button'), w = SAVE.docWins[D.id];
    b.className = 'card-pick' + (D.id === SAVE.lastDoc ? ' last' : '');
    b.innerHTML = `<span class="ico">${D.icon}</span><b>${D.name}</b><small>${D.desc}</small>${w ? `<em>${w} ${w === 1 ? 'win' : 'wins'}</em>` : ''}`;
    b.onclick = () => { SFX.click(); start(d, D.id); };
    box.appendChild(b);
  }
}
$('#btnDocBack').onclick = () => { SFX.click(); $('#doctrines').classList.remove('on'); $('#title').classList.add('on'); };
const fmtTime = s => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

/* ---------------- boons: pick one of three each time you evolve ---------------- */
function showBoons() {
  const S0 = B.s[0]; if (!S0.offer) return;
  choosing = true; mode = null; hint('');
  $('#boonAge').textContent = AGES[S0.age].name;
  const box = $('#boons'); box.textContent = '';
  S0.offer.forEach((id, i) => {
    const b = BOON[id], el = document.createElement('button'), have = S0.boons.filter(x => x === id).length;
    el.className = 'card-pick boon'; el.style.animationDelay = (i * 0.08) + 's';
    el.innerHTML = `<span class="key">${i + 1}</span><span class="ico">${b.icon}</span><b>${b.name}</b><small>${b.desc}</small>${have ? `<em>you have ${have}</em>` : ''}`;
    el.onclick = () => takeBoon(id);
    box.appendChild(el);
  });
  $('#boon').classList.add('on');
}
function takeBoon(id) { if (!B || !B.chooseBoon(0, id)) return; $('#boon').classList.remove('on'); choosing = false; SFX.boon(); syncBuild(); }
function syncBuild() {
  if (!B) return; const S0 = B.s[0], D = DOCTRINES.find(x => x.id === S0.doctrine);
  const html = (D ? `<span class="tagchip doc" title="${D.name}: ${D.desc}">${D.icon} ${D.name}</span>` : '') + S0.boons.map(id => `<span class="tagchip" title="${BOON[id].name}: ${BOON[id].desc}">${BOON[id].icon}</span>`).join('');
  for (const el of $$('.build')) el.innerHTML = html;
}

/* ---------------- the button bar ---------------- */
function iconCanvas(draw, w, h) {
  w = w || 56; h = h || 44;
  const c = document.createElement('canvas'), d = Math.min(window.devicePixelRatio || 1, 2); c.width = w * d; c.height = h * d; c.style.width = w + 'px'; c.style.height = h + 'px';
  const x = c.getContext('2d'); x.scale(d, d); draw(x); return c;
}
function btn(cls, html, onclick, title) { const b = document.createElement('button'); b.className = 'ubtn ' + (cls || ''); b.innerHTML = html; b.onclick = onclick; if (title) b.title = title; return b; }
function buildButtons() {
  const S0 = B.s[0], A = AGES[S0.age]; ageShown = S0.age;
  const units = $('#units'); units.textContent = '';
  A.units.forEach((u, i) => {
    const b = btn('', '', () => trainUnit(u.id), `${u.name}: ${u.hp} health, ${u.dmg} damage${u.ranged ? ', ranged' : ''}`); b.dataset.id = u.id;
    b.appendChild(iconCanvas(c => { const sc = u.role === 'super' ? 0.42 : u.look.kind === 'foot' ? 0.6 : 0.5; c.translate(28, 42); c.scale(sc, sc); c.translate(0, -GY); R.drawUnit(c, { id: u.id, side: 0, x: 0, uid: i + 1, hp: 1, max: 1, walk: 0, atk: 0 }, 0); }));
    b.insertAdjacentHTML('beforeend', `<span class="key">${i + 1}</span><b>${u.name}</b><small>${short(u.cost)}</small>`);
    units.appendChild(b);
  });
  const tur = $('#panel-turrets'); tur.textContent = '';
  A.turrets.forEach((t, i) => {
    const b = btn('turret', '', () => pickTurret(t.id), `${t.name}: ${t.dmg} damage, range ${t.range}${t.splash ? ', splash' : ''}`); b.dataset.id = t.id;
    b.appendChild(iconCanvas(c => { c.translate(22, 32); c.scale(0.8, 0.8); R.drawTurret(c, t, R.TEAM[0], 0, 0); }));
    b.insertAdjacentHTML('beforeend', `<span class="key">${'QWE'[i]}</span><b>${t.name}</b><small>${short(t.cost)}</small>`);
    tur.appendChild(b);
  });
  const slot = btn('slot', '<span class="big">➕</span><b>Turret slot</b><small id="slotCost"></small>', buySlot); slot.id = 'btnSlot'; tur.appendChild(slot);
  const sell = btn('sell', '<span class="big">💰</span><b>Sell turret</b><small>half back</small>', toggleSell); sell.id = 'btnSell'; tur.appendChild(sell);
  const base = $('#panel-base'); base.textContent = '';
  const rep = btn('', '<span class="key">R</span><span class="big">🔧</span><b>Repair base</b><small id="repairCost"></small><i class="cd" id="repairCd"></i>', doRepair, `Repair ${REPAIR.share * 100}% of your base. Once every ${REPAIR.cd} seconds.`); rep.id = 'btnRepair'; base.appendChild(rep);
  for (const k of UPGRADE_IDS) {
    const U = UPGRADES[k], b = btn('', `<span class="big">${U.icon}</span><b>${U.name} <span class="lv" id="lv-${k}"></span></b><small id="upCost-${k}"></small><span class="pips" id="pips-${k}"></span>`, () => doUpgrade(k), `${U.name}: +${Math.round(U.per * 100)}% ${U.desc} per level, for the rest of the game (max ${U.max})`);
    b.id = 'btnUp-' + k; base.appendChild(b);
  }
  farmSig = ''; buildFarms(); showTab(tab);
  $('#specialIcon').textContent = A.special.icon; $('#specialName').textContent = A.special.name; $('#ageName').textContent = A.name;
}
// the farm panel: one chip per farm, then the selected farm's two upgrade paths
let farmSig = '';
function buildFarms() {
  const S0 = B.s[0], box = $('#panel-farms'), sig = S0.age + '|' + selFarm + '|' + S0.farms.map(f => f ? f.p.join('') : '-').join(',');
  if (sig === farmSig) return; farmSig = sig; box.textContent = '';
  if (selFarm >= 0 && !S0.farms[selFarm]) selFarm = -1;
  if (selFarm < 0) selFarm = S0.farms.findIndex(Boolean);
  S0.farms.forEach((f, k) => {
    if (!f) return;
    const b = btn('farmchip' + (k === selFarm ? ' on' : ''), '', () => { selFarm = k; SFX.click(); buildFarms(); }, `Farm ${k + 1}: Harvest ${f.p[0]}, Market ${f.p[1]}`);
    b.appendChild(iconCanvas(c => { c.translate(28, 41); c.scale(0.42, 0.42); c.translate(0, -(GY + R.FARM_Y)); R.drawFarm(c, 0, 0, { p: f.p, bt: 1 }, S0.age, 0.5, false); }));
    b.insertAdjacentHTML('beforeend', `<b>${AGES[S0.age].farm.name}</b><small>${f.p[0]}-${f.p[1]}</small>`); box.appendChild(b);
  });
  if (S0.farms.some(f => !f)) { const b = btn('buyfarm', '<span class="key">N</span><span class="big">🌱</span><b>New farm</b><small id="farmCost"></small>', buyFarm, 'Build a farm. It drops crates of gold: tap or swipe over them to collect.'); b.id = 'btnFarm'; box.appendChild(b); }
  const f = S0.farms[selFarm];
  if (f) {
    FARM.paths.forEach((P, p) => {
      const lv = f.p[p], T = P.tiers[lv], locked = lv < 4 && !farmCanGo(f, p);
      const pips = P.tiers.map((_, i) => `<i class="${i < lv ? 'on' : ''}"></i>`).join('');
      const b = btn('farmup path' + p, `<span class="key">${'ZX'[p]}</span><span class="big">${P.icon}</span><b>${lv >= 4 ? P.name + ' maxed' : locked ? '🔒 ' + P.name : T.name}</b><small id="farmUp-${p}">${lv >= 4 || locked ? '' : ''}</small><span class="pips">${pips}</span>`,
        () => doFarmUp(p), lv >= 4 ? `${P.name}: fully upgraded` : locked ? `Locked: only one path can go past tier 2` : `${P.name} tier ${lv + 1}: ${T.name}. ${T.desc}`);
      b.id = 'btnFarmUp-' + p; b.dataset.p = p; box.appendChild(b);
    });
    const s = btn('sell', '<span class="big">🪓</span><b>Sell farm</b><small>half back</small>', sellFarm, 'Tear this farm down for half of what you spent on it'); s.id = 'btnSellFarm'; box.appendChild(s);
  } else box.insertAdjacentHTML('beforeend', '<div class="tip">Farms drop crates of gold every few seconds. Collect them by tapping or swiping, or buy the <b>Hand Cart</b> upgrade.</div>');
}
function showTab(t) {
  tab = t; for (const b of $$('#tabs button')) b.classList.toggle('on', b.dataset.tab === t);
  for (const p of $$('.panel')) p.classList.toggle('on', p.id === 'panel-' + t);
  if (t !== 'turrets' && mode) { mode = null; hint(''); }
}
for (const b of $$('#tabs button')) b.onclick = () => { SFX.click(); showTab(b.dataset.tab); };
const nope = (s, ms) => { SFX.no(); hint(s, ms || 1200); };
function trainUnit(id) { auInit(); if (!B || paused || choosing) return; if (B.train(0, id)) SFX.click(); else nope(B.s[0].queue.length >= QUEUE_MAX ? 'The training queue is full' : 'Not enough gold', 1100); }
function pickTurret(id) {
  auInit(); if (!B || paused || choosing) return; const S0 = B.s[0], t = ALL[id];
  showTab('turrets');
  if (S0.gold < t.cost) return nope('Not enough gold', 1100);
  const free = []; for (let k = 0; k < S0.slots; k++) if (!S0.turrets[k]) free.push(k);
  if (!free.length) return nope(S0.slots < SLOTS.length ? 'No free slot: buy one, or sell a turret' : 'No free slot: sell a turret first', 1600);
  if (free.length === 1) { if (B.placeTurret(0, free[0], id)) SFX.build(); return; }
  mode = { place: id }; hint('Tap a glowing slot on your tower'); SFX.click();
}
function doRepair() { auInit(); if (!B || paused || choosing) return; if (B.repair(0)) SFX.build(); else { const S0 = B.s[0]; nope(S0.baseHp >= S0.baseMax ? 'Your base is in one piece' : S0.repair > 0 ? `The crew needs ${Math.ceil(S0.repair)}s more` : 'Not enough gold'); } }
function doUpgrade(k) { auInit(); if (!B || paused || choosing) return; if (B.upgrade(0, k)) SFX.evolve(); else nope(B.s[0].up[k] >= UPGRADES[k].max ? 'Fully upgraded' : 'Not enough gold', 1100); }
function buyFarm() {
  auInit(); if (!B || paused || choosing) return; showTab('farms');
  const k = B.buyFarm(0); if (k === false) return nope(B.s[0].farms.every(Boolean) ? `All ${FARM.max} farms are built` : 'Not enough gold', 1100);
  selFarm = k; farmSig = ''; SFX.build();
}
function doFarmUp(p) {
  auInit(); if (!B || paused || choosing || selFarm < 0) return; const S0 = B.s[0], f = S0.farms[selFarm]; if (!f) return;
  if (B.farmUp(0, selFarm, p)) { SFX.evolve(); farmSig = ''; return; }
  nope(f.p[p] >= 4 ? 'This path is maxed' : !farmCanGo(f, p) ? 'Only one path can go past tier 2' : 'Not enough gold', 1400);
}
function sellFarm() { auInit(); if (!B || paused || choosing || selFarm < 0) return; if (B.sellFarm(0, selFarm)) { SFX.coin(); selFarm = -1; farmSig = ''; } }
function toggleHold() { if (!B) return; B.setHold(0, !B.s[0].hold); SFX.click(); syncHold(); }
function syncHold() { const h = B && B.s[0].hold, b = $('#btnHold'); b.textContent = h ? '✋ Holding' : '🚩 Advance'; b.classList.toggle('hold', !!h); b.title = h ? 'Your troops wait near your base. Click to send them in.' : 'Your troops march. Click to make them hold the line near your base.'; }
$('#btnHold').onclick = toggleHold;
function buySlot() { auInit(); if (!B || paused || choosing) return; if (B.buySlot(0)) SFX.build(); else nope(B.s[0].slots >= SLOTS.length ? `All ${SLOTS.length} slots are open` : 'Not enough gold', 1100); }
function toggleSell() { auInit(); if (!B) return; mode = mode && mode.sell ? null : { sell: true }; hint(mode ? 'Tap one of your turrets to sell it for half price' : ''); SFX.click(); }

/* ---------------- pointer: turret slots, farms, and sweeping up crates ---------------- */
function crateAt(p, r) {
  let best = null, bd = r;
  for (const c of B.crates) { if (c.side !== 0 || c.t < 0.35) continue; const d = Math.hypot(p.x - c.x, p.y - (GY + c.y)); if (d < bd) { bd = d; best = c; } }
  return best;
}
function sweep(p, r) { let got = 0; for (;;) { const c = crateAt(p, r); if (!c || !B.collect(c.id)) break; got++; } return got; }
let downAt = null;
cv.addEventListener('pointerdown', e => {
  if (!B || paused || choosing) return;
  auInit(); const p = toWorld(e.clientX, e.clientY); downAt = p;
  if (sweep(p, 36)) return;
  const S0 = B.s[0];
  if (mode) {
    for (let k = 0; k < S0.slots; k++) {
      const sx = B.slotX(0, k), sy = GY - SLOTS[k].h;
      if (Math.hypot(p.x - sx, p.y - (sy - 10)) > 36) continue;
      if (mode.place && !S0.turrets[k]) { if (B.placeTurret(0, k, mode.place)) SFX.build(); mode = null; hint(''); return; }
      if (mode.sell && S0.turrets[k]) { B.sellTurret(0, k); SFX.coin(); mode = null; hint(''); return; }
    }
    mode = null; hint(''); return;
  }
  // farms live in the strip below the ground line
  if (p.y > GY + 4) for (let k = 0; k < FARM.max; k++) {
    if (Math.abs(p.x - B.farmX(0, k)) > 54) continue;
    if (S0.farms[k]) { selFarm = k; farmSig = ''; showTab('farms'); SFX.click(); return; }
    if (k === S0.farms.findIndex(f => !f)) { buyFarm(); return; }
  }
});
// hovering with a mouse, or dragging a finger, sweeps up crates
cv.addEventListener('pointermove', e => { if (!B || paused || choosing) return; if (e.pointerType !== 'mouse' && !downAt) return; sweep(toWorld(e.clientX, e.clientY), e.pointerType === 'mouse' ? 26 : 34); });
addEventListener('pointerup', () => { downAt = null; });
cv.addEventListener('pointercancel', () => { downAt = null; });

$('#btnEvolve').onclick = () => { auInit(); if (B && !paused && !choosing && B.evolve(0)) { /* the event plays the effects */ } else SFX.no(); };
$('#btnSpecial').onclick = () => { auInit(); if (B && !paused && !choosing && B.special(0)) { /* event */ } else SFX.no(); };
$('#btnSpeed').onclick = () => { speed = SPEEDS[(SPEEDS.indexOf(speed) + 1) % SPEEDS.length]; $('#btnSpeed').textContent = speed + '×'; $('#btnSpeed').classList.toggle('fast', speed > 1); SFX.click(); };
function setPause(on) { if (!B || B.over || choosing) return; paused = on; $('#pause').classList.toggle('on', on); if (on) syncBuild(); }
$('#btnPause').onclick = () => setPause(true);
$('#btnResume').onclick = () => setPause(false);
$('#btnQuit').onclick = () => { $('#pause').classList.remove('on'); paused = true; B.s[0].baseHp = 0; B.step(0.01); };
$('#btnAgain').onclick = () => start(diffId, docId);
$('#btnNewDoc').onclick = () => { $('#end').classList.remove('on'); B = null; $('#top').classList.remove('on'); $('#bar').classList.remove('on'); resize(); newDemo(); pickDoctrine(diffId); };
$('#btnTitle').onclick = () => toTitle();
addEventListener('blur', () => setPause(true));
addEventListener('keydown', e => {
  if (!B || B.over) { if (e.key === 'Enter' && $('#title').classList.contains('on')) pickDoctrine('normal'); return; }
  if (choosing) { const n = '123'.indexOf(e.key); if (n >= 0 && B.s[0].offer && B.s[0].offer[n]) takeBoon(B.s[0].offer[n]); return; }
  if (e.key === 'p' || e.key === 'P' || e.key === 'Escape') { if (mode) { mode = null; hint(''); } else setPause(!paused); return; }
  if (paused) return;
  const A = AGES[B.s[0].age], key = e.key.toLowerCase(), n = '1234'.indexOf(e.key), tq = 'qwe'.indexOf(key);
  if (n >= 0 && A.units[n]) trainUnit(A.units[n].id);
  else if (tq >= 0) pickTurret(A.turrets[tq].id);
  else if (key === 's') $('#btnSpecial').onclick();
  else if (key === 'v') $('#btnEvolve').onclick();
  else if (key === 'f') $('#btnSpeed').onclick();
  else if (key === 'r') doRepair();
  else if (key === 'h') toggleHold();
  else if (key === 't') showTab('turrets');
  else if (key === 'g') showTab('farms');
  else if (key === 'b') showTab('base');
  else if (key === 'n') buyFarm();
  else if (key === 'z' || key === 'x') { showTab('farms'); doFarmUp(key === 'z' ? 0 : 1); }
});

/* ---------------- what happened in the battle -> effects and sound ---------------- */
const AGE_BANNER = [];
// where the gold counter is, in world coordinates, so coins can fly to it
function goldTarget() { const r = $('#gold').getBoundingClientRect(); return toWorld(r.left + r.width / 2, r.top + r.height / 2); }
function handle(e) {
  const live = !!B;                                // the title demo plays silently and skips the HUD bits
  switch (e.type) {
    case 'melee': SFX.melee(); if (Math.random() < 0.5) R.spark(e.x + (e.side === 0 ? 18 : -18), GY - 36); break;
    case 'shoot': SFX.shoot(e.proj); break;
    case 'impact': { const big = e.big || ['boulder', 'bomb', 'ball', 'shell', 'fire', 'rocket', 'blackhole'].includes(e.proj); if (big || e.proj === 'rock') { R.boom(e.x, GY - 8, e.big ? 46 : big ? 26 : 12, e.fx === 'orbital' ? '#c9a8ff' : e.proj === 'blackhole' ? '#a06bff' : undefined); SFX.boom(e.big); } else R.spark(e.x, GY - 30 - Math.random() * 20, e.proj === 'laser' || e.proj === 'pixel' ? R.TEAM[e.side].main : undefined); break; }
    case 'hit': if (Math.random() < 0.3) R.fx.push({ k: 'bit', x: e.x, y: GY - 30, vx: (Math.random() - 0.5) * 120, vy: -120, t: 0, life: 0.5, col: '#ffd23f' }); break;
    case 'die': R.corpse(e); R.puff(e.x, GY - 10); SFX.die(); if (e.side === 1 && live) { R.text(e.x, GY - 70, `+${short(e.gold)}`, '#ffd23f', 18); SFX.coin(); } break;
    case 'rank': R.ring(e.x, GY - 40, 50, '#ffd23f'); R.stars(e.x, GY - 60); R.text(e.x, GY - 100, '★'.repeat(e.rank) + ' Rank up!', '#ffd23f', 18); if (e.side === 0) SFX.rank(); break;
    case 'basehit': flash[e.side] = 0.15; break;
    case 'evolve': {
      SFX.evolve(); const bx = e.side === 0 ? 70 : 1210; R.ring(bx, GY - 150, 260, e.side === 0 ? '#2ee6a6' : '#ff5f6f', 0.9); R.stars(bx, GY - 200, '#fff3a0');
      if (!(e.side === 0 && live)) AGE_BANNER.push({ side: e.side, text: e.side === 0 ? `Blue reached the ${AGES[e.age].name}!` : `${live ? 'The enemy' : 'Red'} reached the ${AGES[e.age].name}!`, t: 0 });
      if (e.side === 0 && live) { whiteout = 0.8; buildButtons(); if (!B.aiSides.includes(0)) setTimeout(() => { if (B && B.s[0].offer) showBoons(); }, 650); }
      break;
    }
    case 'boon': if (e.side === 1 && live) AGE_BANNER.push({ side: 1, text: `Enemy boon: ${BOON[e.id].icon} ${BOON[e.id].name}`, t: 0 }); break;
    case 'special': SFX.special(); R.shake.v = Math.max(R.shake.v, 6); if (e.fx === 'bombing' || e.fx === 'airship') planes.push({ side: e.side, t: 0, airship: e.fx === 'airship' }); AGE_BANNER.push({ side: e.side, text: AGES[V().s[e.side].age].special.name + '!', t: 0 }); break;
    case 'build': case 'slot': if (e.side === 1) SFX.build(); break;
    case 'repair': R.text(e.side === 0 ? 120 : 1160, GY - 220, `+${short(e.hp)} 🔧`, '#2ee6a6', 22); SFX.build(); break;
    case 'upgrade': if (e.side === 1 && live) AGE_BANNER.push({ side: 1, text: `The enemy upgraded its ${UPGRADES[e.kind].name.toLowerCase()}!`, t: 0 }); break;
    case 'farm': case 'farmup': { const x = V().farmX(e.side, e.k); R.ring(x, GY + 70, 80, e.side === 0 ? '#2ee6a6' : '#ff5f6f'); R.stars(x, GY + 60, '#fff3a0'); if (e.side === 0) farmSig = ''; else if (live && e.type === 'farm') SFX.build(); break; }
    case 'crate': if (e.side === 0) SFX.pop(); break;
    case 'collect': case 'harvest': {
      if (e.side !== 0 || !live) break;
      const y = e.type === 'collect' ? GY + e.y : GY + 60, g = goldTarget();
      for (let i = 0; i < (e.golden ? 5 : 2); i++) R.coin(e.x, y, g.x, g.y, e.golden ? '#ffd23f' : '#ffe680', i * 0.06);
      R.text(e.x, y - 14, `+${short(e.value)}`, e.golden ? '#fff3a0' : '#ffd23f', e.golden ? 22 : 16); SFX.crate(); break;
    }
    case 'spoil': if (e.side === 0 && live) R.text(e.x, GY + e.y - 10, `+${short(e.value)}`, 'rgba(255,255,255,0.6)', 13); break;
    case 'interest': if (e.side === 0 && live) { R.text(e.x, GY + 30, `+${short(e.value)} 🏦`, '#ffd23f', 16); SFX.coin(); } break;
    case 'over': endT = 0; break;
  }
}

/* ---------------- HUD ---------------- */
function hud() {
  const S0 = B.s[0];
  if (S0.age !== ageShown) buildButtons();             // evolved: new troops and turrets
  $('#gold').textContent = fmt(S0.gold);
  const rate = B.farmRate(0); $('#farmChip').classList.toggle('on', rate > 0); $('#farmRate').textContent = short(rate);
  const need = XP_NEXT[S0.age];
  $('#xpBar').style.width = need ? Math.min(100, S0.xp / need * 100) + '%' : '100%';
  $('#xpText').textContent = need ? `${short(S0.xp)} / ${short(need)} xp` : `${short(S0.xp)} xp · final age`;
  const ev = $('#btnEvolve'); ev.disabled = !B.canEvolve(0); ev.classList.toggle('ready', B.canEvolve(0)); ev.style.display = S0.age >= LAST ? 'none' : '';
  $('#specialCd').style.width = (S0.special / B.specialMax(S0) * 100) + '%'; $('#btnSpecial').disabled = S0.special > 0;
  for (const b of $$('#units .ubtn')) b.disabled = S0.gold < ALL[b.dataset.id].cost || S0.queue.length >= QUEUE_MAX;
  for (const b of $$('#panel-turrets .turret')) { b.disabled = S0.gold < ALL[b.dataset.id].cost; b.classList.toggle('on', !!(mode && mode.place === b.dataset.id)); }
  const sb = $('#btnSlot'); if (sb) { sb.disabled = S0.slots >= SLOTS.length || S0.gold < SLOT_COST[S0.slots]; $('#slotCost').textContent = S0.slots >= SLOTS.length ? 'all open' : short(SLOT_COST[S0.slots]); }
  const rb = $('#btnRepair'); if (rb) { rb.disabled = !B.canRepair(0); $('#repairCost').textContent = S0.baseHp >= S0.baseMax ? 'full health' : short(repairCost(S0)); $('#repairCd').style.height = (S0.repair / REPAIR.cd * 100) + '%'; }
  for (const k of UPGRADE_IDS) {
    const ub = $('#btnUp-' + k); if (!ub) continue; const lv = S0.up[k], U = UPGRADES[k]; ub.disabled = !B.canUpgrade(0, k);
    $('#upCost-' + k).textContent = lv >= U.max ? 'maxed' : short(upgradeCost(S0, k));
    const pips = $('#pips-' + k), ph = '<i class="on"></i>'.repeat(lv) + '<i></i>'.repeat(U.max - lv); if (pips._h !== ph) { pips.innerHTML = ph; pips._h = ph; }
  }
  buildFarms();
  const fb = $('#btnFarm'); if (fb) { fb.disabled = !B.canBuyFarm(0); $('#farmCost').textContent = short(farmCost(S0)); }
  const f = S0.farms[selFarm];
  if (f) for (const p of [0, 1]) { const b = $('#btnFarmUp-' + p); if (!b) continue; const lv = f.p[p], ok = lv < 4 && farmCanGo(f, p); b.disabled = !B.canFarmUp(0, selFarm, p); $('#farmUp-' + p).textContent = ok ? short(farmUpCost(S0, p, lv)) : lv >= 4 ? 'maxed' : 'locked'; }
  const sl = $('#btnSell'); if (sl) { sl.classList.toggle('on', !!(mode && mode.sell)); sl.disabled = !S0.turrets.some(Boolean); }
  // little badges on the tabs when something there is affordable
  $('#tabs [data-tab=farms]').classList.toggle('ping', B.canBuyFarm(0) && !S0.farms.some(Boolean));
  const q = $('#queue'); let html = '';
  for (let i = 0; i < QUEUE_MAX; i++) { const id = S0.queue[i]; html += `<span>${id ? (AGES[S0.age].units.findIndex(u => u.id === id) + 1 || '?') : ''}${i === 0 && id ? `<i style="width:${Math.min(100, S0.trainT / B.trainTime(S0, ALL[id]) * 100)}%"></i>` : ''}</span>`; }
  if (q._h !== html) { q.innerHTML = html; q._h = html; }
}

/* ---------------- drawing ---------------- */
function render(t, dt) {
  cx.setTransform(DPR, 0, 0, DPR, 0, 0);
  const Bt = V(), age = Bt ? Bt.s[0].age : 0;
  cx.fillStyle = AGES[age].sky[0]; cx.fillRect(0, 0, W, H);
  cx.save(); cx.translate(OX, OY); cx.scale(S, S);
  if (R.shake.v > 0.2) cx.translate((Math.random() - 0.5) * R.shake.v, (Math.random() - 0.5) * R.shake.v * 0.6);
  R.drawSky(cx, age, t);
  if (Bt) {
    const S0 = Bt.s[0];
    const hi = !B ? null : k => { if (!mode) return null; if (k >= S0.slots) return null; if (mode.place && !S0.turrets[k]) return 'place'; if (mode.sell && S0.turrets[k]) return 'sell'; return null; };
    R.drawGroundFx(cx);
    for (const side of [0, 1]) { cx.save(); if (flash[side] > 0) { cx.translate((Math.random() - 0.5) * 6, 0); flash[side] -= dt; } R.drawBase(cx, side, Bt.s[side], t, side === 0 ? hi : null); cx.restore(); }
    for (const u of Bt.units) {
      R.drawUnit(cx, u, t);
      // heavy feet and wheels kick up dust
      const b = ALL[u.id]; if (u.walk > 0 && b.look.kind !== 'foot' && b.look.body !== 'saucer' && Math.random() < dt * 7) R.dust(u.x - (u.side === 0 ? 1 : -1) * b.w / 2, u.side === 0 ? 1 : -1);
    }
    for (const s of Bt.shots) R.drawShot(cx, s, t);
    for (const d of Bt.drops) R.drawDrop(cx, d, t);
    for (let i = planes.length - 1; i >= 0; i--) { const p = planes[i]; p.t += dt; const k = p.t / 2.6; if (k > 1) { planes.splice(i, 1); continue; } const px = p.side === 0 ? -100 + k * 1500 : 1380 - k * 1500; if (p.airship) R.drawAirship(cx, px, p.side, t); else R.drawPlane(cx, px, p.side); }
    // the farm strip in the foreground
    for (const side of [0, 1]) Bt.s[side].farms.forEach((f, k) => { if (f) R.drawFarm(cx, Bt.farmX(side, k), side, f, Bt.s[side].age, t, B && side === 0 && tab === 'farms' && k === selFarm); });
    if (B) { const nk = S0.farms.findIndex(f => !f); if (nk >= 0) R.drawFarmPlot(cx, Bt.farmX(0, nk), t, tab === 'farms'); }
    for (const c of Bt.crates) R.drawCrate(cx, c, Bt.s[c.side].age, t, EW.FARM.life);
    R.drawWeather(cx, age, t);
    R.drawFx(cx);
    R.drawLighting(cx, age);
    // base health bars
    for (const side of [0, 1]) {
      const Sd = Bt.s[side], x = side === 0 ? 20 : 1260 - 180;
      R.rr(cx, x, 40, 180, 22, 11); cx.fillStyle = '#fff8e8'; cx.fill(); cx.lineWidth = 4; cx.strokeStyle = R.INK; cx.stroke();
      cx.fillStyle = side === 0 ? '#2ee6a6' : '#ff5f6f'; R.rr(cx, x + 4, 44, Math.max(0, 172 * Sd.baseHp / Sd.baseMax), 14, 7); cx.fill();
      cx.fillStyle = R.INK; cx.font = '400 14px "Lilita One"'; cx.textAlign = 'center'; cx.textBaseline = 'middle'; cx.fillText(`${side === 0 ? (B ? 'You' : 'Blue') : (B ? 'Enemy' : 'Red')} · ${fmt(Sd.baseHp)} / ${fmt(Sd.baseMax)}`, x + 90, 52);
    }
    // banners (not over the title screen's demo)
    if (!B) AGE_BANNER.length = 0;
    for (let i = AGE_BANNER.length - 1; i >= 0; i--) {
      const b = AGE_BANNER[i]; b.t += dt; if (b.t > 2.4) { AGE_BANNER.splice(i, 1); continue; }
      const a = b.t < 0.2 ? b.t / 0.2 : b.t > 2 ? (2.4 - b.t) / 0.4 : 1, pop = b.t < 0.2 ? 0.6 + b.t * 2 : 1; cx.globalAlpha = a;
      cx.save(); cx.translate(640, 170 + i * 50); cx.scale(pop, pop);
      cx.font = '400 40px "Lilita One"'; cx.textAlign = 'center'; cx.lineWidth = 8; cx.strokeStyle = R.INK; cx.strokeText(b.text, 0, 0); cx.fillStyle = b.side === 0 ? '#2ee6a6' : '#ff5f6f'; cx.fillText(b.text, 0, 0); cx.restore(); cx.globalAlpha = 1;
    }
  }
  cx.restore();
  if (whiteout > 0) { cx.fillStyle = `rgba(255,255,255,${Math.min(1, whiteout)})`; cx.fillRect(0, 0, W, H); whiteout -= dt * 1.6; }
}

/* ---------------- loop ---------------- */
let last = 0, T = 0;
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000 || 0.016); last = now; T += dt;
  const running = B && !paused && !choosing && !B.over;
  if (running) {
    acc += dt * speed; let n = 0;
    while (acc >= 1 / 60 && n++ < 14) { B.step(1 / 60); acc -= 1 / 60; for (const e of B.drain()) handle(e); }
    if (n >= 14) acc = 0;                       // a slow device at 10x: drop the backlog instead of spiralling
  } else if (B && B.over) {
    for (const e of B.drain()) handle(e);
    endT += dt; if (endT > 1.4 && !$('#end').classList.contains('on')) endScreen();
  } else if (!B && DEMO) {
    // the title screen: two computers fight it out behind the menu
    acc += dt * 1.5; let n = 0;
    AU.quiet = true;
    while (acc >= 1 / 60 && n++ < 6) { DEMO.step(1 / 60); acc -= 1 / 60; for (const e of DEMO.drain()) handle(e); }
    AU.quiet = false;
    if (DEMO.over || DEMO.t > 600) newDemo();
  }
  const fxdt = running ? dt * speed : !B ? dt * 1.5 : 0;
  R.updateFx(fxdt);
  render(T, running ? dt * speed : !B ? dt * 1.5 : dt);
  if (B) hud();
  requestAnimationFrame(frame);
}
function endScreen() {
  const won = B.over.winner === 0, S0 = B.s[0], time = B.over.t;
  let rec = '';
  if (won) {
    SAVE.wins++; SAVE.docWins[docId] = (SAVE.docWins[docId] || 0) + 1;
    const best = SAVE.best[diffId]; if (!best || time < best) { SAVE.best[diffId] = time; rec = '<div class="record">New best time!</div>'; }
    store(); SFX.win();
  } else SFX.lose();
  syncBuild();
  $('#endTitle').textContent = won ? 'Victory!' : 'Your base has fallen';
  const stats = [['⏱️', fmtTime(time), 'time'], ['🏛️', AGES[S0.age].name, 'reached'], ['⚔️', S0.kills, 'defeated'], ['🪦', S0.lost, 'fallen'], ['🌾', short(S0.farmed), 'from farms'], ['🎖️', S0.bestRank ? '★'.repeat(S0.bestRank) : '-', 'best veteran']];
  $('#endBody').innerHTML = `${won ? `<div class="bigstat">${fmtTime(time)}</div>${rec}` : ''}<p>${DIFFICULTY[diffId].name}</p>
    <div class="stats">${stats.map(([i, v, l]) => `<div><span>${i}</span><b>${v}</b><small>${l}</small></div>`).join('')}</div>
    ${won ? '' : '<p style="font-size:15px;color:#6b4a9e">Tip: a farm early pays for itself many times over, and the special clears a crowded lane.</p>'}`;
  $('#end').classList.add('on'); paused = true;
}
renderTitle(); resize(); newDemo();
requestAnimationFrame(t => { last = t; requestAnimationFrame(frame); });
window.__EW = { get B() { return B; }, get DEMO() { return DEMO; }, start, toTitle };
})();
