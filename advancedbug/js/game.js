/* advanced.bug: menus, the shop, placing and upgrading robots, the upgrade tree, abilities, rounds, speed, saving and retries. The rules live in core.js. */
(function () {
"use strict";
const { Game } = window.DB, { TOWERS, CATS, BY_ID } = window.DBTowers, { MAPS, DIFFS, W, H } = window.DBMaps, D = window.DBDraw;
const $ = s => document.querySelector(s), KEY = 'arrayl.ist:advancedbug:save:v1', STEP = 1 / 60;
// fast forward: Space flips between 1x and the speed picked in the speed window
const PCOL = ['#ff5fa2', '#3ec1ff', '#2ee6a6'], TARGETS = ['first', 'last', 'close', 'strong'], SPEEDS = [2, 3, 5, 10, 15, 20, 25];
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const money = n => '$' + Math.floor(n).toLocaleString('en-US');

/* ---------------- save ---------------- */
let save = { snd: true, run: null, retry: null, best: {}, medals: {} };
try { const s = JSON.parse(localStorage.getItem(KEY)); if (s && typeof s === 'object') save = Object.assign(save, s); } catch (e) { /* private mode */ }
if (!save.best || typeof save.best !== 'object') save.best = {}; if (!save.medals || typeof save.medals !== 'object') save.medals = {};
const validRun = r => r && Array.isArray(r.towers) && r.towers.every(t => t && Object.prototype.hasOwnProperty.call(BY_ID, t.id)) && MAPS.some(m => m.id === r.map);
if (save.run && !validRun(save.run)) save.run = null;
if (save.retry && !validRun(save.retry)) save.retry = null;
save.prefs = Object.assign({ robot: 'normal', bug: 'normal', ff: 3 }, save.prefs && typeof save.prefs === 'object' ? save.prefs : {});
if (!SPEEDS.includes(save.prefs.ff)) save.prefs.ff = 3;
function applyPrefs() {
  D.PREFS.robot = save.prefs.robot === 'big' ? 1.3 : 1; D.PREFS.bug = save.prefs.bug === 'big' ? 1.4 : 1;
  document.querySelectorAll('.seg').forEach(s => s.querySelectorAll('button').forEach(b => b.classList.toggle('on', save.prefs[s.dataset.pref] === b.dataset.v)));
}
document.querySelectorAll('.seg button').forEach(b => b.onclick = () => { save.prefs[b.parentNode.dataset.pref] = b.dataset.v; persist(); applyPrefs(); });
applyPrefs();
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
let G = null, bg = null, fx = new D.FX(), view = { s: 1, ox: 0, oy: 0 }, speed = 1, ffOn = false, auto = false, paused = false, acc = 0, clock = 0;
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
    const feats = [m.paths.length > 1 ? '2 tracks' : '', m.walls ? 'walls' : '', m.tunnels ? 'tunnels' : '', m.water ? 'water' : ''].filter(Boolean);
    el.innerHTML = `${m.isNew ? '<span class="newb">NEW</span>' : ''}<span class="lvl">${esc(m.diff)}</span><h3>${esc(m.name)}</h3><p>${esc(m.desc)}</p><div class="feats">${feats.map(f => `<span>${f}</span>`).join('')}</div><div class="ds"></div>`;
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
  bg = D.background(G.map); fx = new D.FX(); speed = 1; ffOn = false; paused = false; acc = 0; placing = null; ghost = null; sel = null; ended = false; autoT = 0; aiming = null; targeting = null;
  show(''); $('#top').classList.add('on'); $('#panel').classList.add('on'); speedPop(false); closeTree();
  buildTabs(); shopMode(); layout(); hud(); abilityBar(); preview();
}
function restart() { const m = G.map.id, d = G.diffId; save.run = null; save.retry = null; start(m, d); }
// back to the moment the last round was started, with everything you had then
function retry() { if (!save.retry) return; const s = save.retry; save.run = s; persist(); start(null, null, s); toast(`Round ${s.round + 1}: try again`); }

/* ---------------- the shop: grouped by category, each group in its own colour ---------------- */
const CAT_ICON = { attack: '⚔️', heavy: '💣', tech: '⚡', support: '🧰' };
function buildTabs() {
  const tabs = $('#tabs'); tabs.innerHTML = '';
  for (const c of [{ id: 'all', name: 'All', color: '#2a1450' }].concat(CATS)) { const b = document.createElement('button'); b.textContent = (CAT_ICON[c.id] ? CAT_ICON[c.id] + ' ' : '') + c.name; b.style.setProperty('--c', c.color); b.className = c.id === cat ? 'on' : ''; b.onclick = () => { cat = c.id; buildTabs(); }; tabs.appendChild(b); }
  buildGrid();
}
function buildGrid() {
  const grid = $('#grid'); grid.innerHTML = '';
  for (const c of CATS) {
    if (cat !== 'all' && c.id !== cat) continue;
    const head = document.createElement('div'); head.className = 'cathead'; head.style.setProperty('--c', c.color); head.innerHTML = `<span>${CAT_ICON[c.id] || ''}</span>${esc(c.name)}`; grid.appendChild(head);
    for (const def of TOWERS.filter(t => t.cat === c.id)) {
      const b = document.createElement('button'); b.className = 'tb'; b.dataset.id = def.id; b.title = def.desc; b.style.setProperty('--c', c.color);
      b.appendChild(D.icon(def, 52));
      b.insertAdjacentHTML('beforeend', `<span class="tx"><b>${esc(def.name)}</b><em>${esc(def.desc)}</em></span><small></small>${def.water === 'only' ? '<span class="w" title="Water only">💧</span>' : ''}${def.aim ? '<span class="w a" title="You choose where it aims">🎯</span>' : ''}${def.isNew ? '<span class="newb">NEW</span>' : ''}<i class="inf" title="See every upgrade">ℹ</i>`);
      b.onclick = e => { if (e.target.classList.contains('inf')) { e.stopPropagation(); openTree(def, null); return; } pickTower(def.id); };
      grid.appendChild(b);
    }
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
  $('#iname').textContent = t.def.name; $('#ipops').textContent = `${t.pops.toLocaleString('en-US')} pops · ${t.up.join('-')}${t.brew ? ' · 🧪 brewed' : ''}`;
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
  G.upgrade(sel, p); SFX.up(); select(sel); abilityBar(); if (treeOf && treeOf.tw === sel) renderTree();
}
$('#btnTree').onclick = () => { if (sel) openTree(sel.def, sel); };

/* ---------------- the upgrade tree: every upgrade of a bot, what it does, and what the bot does right now ---------------- */
const KIND = { shot: 'shots', ring: 'a ring of shots', pulse: 'an aura', hitscan: 'instant shots', line: 'a piercing beam', cone: 'a flame cone', lob: 'lobbed shells', beam: 'chain lightning', spike: 'traps on the track', runner: 'track runners', sentry: 'sentry turrets', brew: 'potions for nearby bots' };
const DTYPE = { sharp: 'sharp', normal: 'pops anything', explosion: 'explosive', cold: 'cold', fire: 'fire', energy: 'energy', plasma: 'plasma', glue: 'goo', acid: 'acid (pops anything)', virus: 'virus (pops anything)' };
const ATK_NAME = { main: 'Main', grind: 'Grinder', flare: 'Flares', wind: 'Wind', rockets: 'Rockets', missile: 'Missiles', rotors: 'Rotors', gun: 'Chaingun', draft: 'Downdraft', shove: 'Shove', payload: 'Payload', bombs: 'Bombs', spectre: 'Gunship', reactor: 'Reactor', field: 'Static field', ball: 'Ball lightning', firewall: 'Firewall', fireball: 'Fireballs', disco: 'Disco', caltrops: 'Caltrops', flash: 'Flash charges', limpet: 'Limpets', sentry: 'Sentries', foam: 'Foam', trap: 'Traps', scrap: 'Scrap', cloud: 'Swarm cloud', storm: 'Packet storm', brew: 'Potions', pool: 'Acid pools' };
const pct = v => Math.round(v * 100) + '%';
function effChips(eff) {
  const out = [], on = eff.on && eff.on !== 'main' ? (ATK_NAME[eff.on] || eff.on) + ': ' : eff.all ? 'all attacks: ' : '';
  for (const [k, v] of Object.entries(eff)) {
    if (k === 'on' || k === 'all') continue;
    const n = typeof v === 'number' ? v : 0, s = (x, cls) => out.push([x, cls || '']);
    switch (k) {
      case 'range': s(`${n > 0 ? '+' : ''}${n} range`, 'rng'); break;
      case 'camo': s('👁 sees camo', 'camo'); break;
      case 'income': s(`+$${n} per round`, 'cash'); break;
      case 'units': s(`+${n} ${n > 1 ? 'units' : 'unit'}`); break;
      case 'add': s(`➕ new: ${ATK_NAME[v.id] || v.id} (${KIND[v.kind] || v.kind})`, 'new'); break;
      case 'ability': s(v.name ? `⚡ ability: ${v.name}` : '⚡ stronger ability', 'abil'); break;
      case 'pet': s('🐉 a permanent pet', 'abil'); break;
      case 'tight': s('tighter loop'); break;
      case 'weakenBlimps': s('hives arrive weakened', 'abil'); break;
      case 'buff': for (const [bk, bv] of Object.entries(v)) s(bk === 'rate' ? `nearby bots ${pct(1 / bv - 1)} faster` : bk === 'disc' ? `nearby bots ${pct(bv)} cheaper` : bk === 'cash' ? `+${pct(bv)} cash nearby` : bk === 'camo' ? 'nearby bots see camo' : bk === 'normal' ? 'nearby bots pop anything' : bk === 'degrow' ? 'nearby bots stop regrow' : bk === 'range' ? `nearby bots +${pct(bv)} range` : `nearby bots +${bv} ${bk}`, 'buff'); break;
      case 'rate': s(on + (v < 1 ? `${pct(1 / v - 1)} faster` : `${pct(1 - 1 / v)} slower`), 'spd'); break;
      case 'speed': s(on + (v > 1 ? 'faster shots' : 'slower shots')); break;
      case 'life': s(on + (v > 1 ? 'longer reach' : 'shorter reach')); break;
      case 'dmg': s(on + `+${n} damage`, 'dmg'); break;
      case 'pierce': s(on + `+${n} pierce`, 'prc'); break;
      case 'count': s(on + `+${n} per shot`, 'prc'); break;
      case 'spread': s(on + (n < 0 ? 'more accurate' : 'wider spread')); break;
      case 'splash': s(on + `+${n} blast radius`, 'dmg'); break;
      case 'radius': s(on + `+${n} radius`, 'rng'); break;
      case 'moab': s(on + `+${n} vs hives`, 'dmg'); break;
      case 'shell': s(on + `+${n} vs shells`, 'dmg'); break;
      case 'fortb': s(on + `+${n} vs fortified`, 'dmg'); break;
      case 'metal': s(on + `+${n} vs armored`, 'dmg'); break;
      case 'chain': s(on + `jumps to +${n} bugs`, 'prc'); break;
      case 'knock': case 'knockBlimp': s(on + (k === 'knock' ? 'knocks bugs back' : 'knocks hives back')); break;
      case 'stun': case 'stunBlimp': s(on + `stuns ${k === 'stunBlimp' ? 'hives ' : ''}${v}s`, 'ctl'); break;
      case 'slow': s(on + `slows to ${pct(v.m)}`, 'ctl'); break;
      case 'dtype': s(on + `type: ${DTYPE[v] || v}`, 'typ'); break;
      case 'seek': s(on + 'homing'); break;
      case 'boom': s(on + (v ? 'boomerang' : 'flies straight')); break;
      case 'frags': s(on + `bursts into ${v.n} shards`, 'prc'); break;
      case 'glue': s(on + (v.dps ? `acid ${v.dps}/s` : 'goo'), 'dmg'); break;
      case 'glueBlimp': s(on + 'goo sticks to hives', 'ctl'); break;
      case 'soak': s(on + 'goo soaks through layers'); break;
      case 'burn': s(on + `burns ${v.dps}/s`, 'dmg'); break;
      case 'virus': s(on + `virus ${v.dps}/s${v.spread ? ', spreads' : ''}${v.jump ? ', jumps' : ''}${v.cash ? ', +$' + v.cash : ''}`, 'dmg'); break;
      case 'goldify': s(on + 'bugs turn golden (+$)', 'cash'); break;
      case 'gold': s(on + (v === 1 ? '+$10 per armored bug' : '+$1 per pop'), 'cash'); break;
      case 'unstable': s(on + 'hives explode when popped', 'dmg'); break;
      case 'brittle': s(on + 'makes bugs brittle', 'ctl'); break;
      case 'decamo': s(on + 'strips camo', 'camo'); break;
      case 'degrow': s(on + 'stops regrow', 'camo'); break;
      case 'mine': s(on + 'piles explode', 'dmg'); break;
      case 'trap': s(on + 'swallows bigger bugs', 'dmg'); break;
      case 'gunDmg': s(on + `sentries +${n} damage`, 'dmg'); break;
      case 'gunType': s(on + `sentries: ${DTYPE[v] || v}`, 'typ'); break;
      case 'perm': s('Potions never wear off', 'abil'); break;
      case 'haste': s(`Potions: +${pct(n)} speed`, 'spd'); break;
      case 'brewRange': s(`Potions: +${pct(n)} range`, 'rng'); break;
      case 'target': s(on + `targets ${v}`); break;
      case 'kind': s(on + `now ${KIND[v] || v}`, 'new'); break;
      case 'proj': case 'rad': case 'tick': case 'blimpOnly': case 'aimed': break;
      default: s(on + `${k} ${typeof v === 'object' ? '' : (n > 0 ? '+' + n : v)}`);
    }
  }
  return out;
}
// what a bot does right now, attack by attack
function statsHtml(def, up, tw) {
  const st = DB.towerStats(def, up), rows = [];
  const range = tw ? G.range(tw) : st.range, camo = tw ? G.seesCamo(tw) : st.camo;
  rows.push(`<div class="srow top"><span>📏 ${range > 2000 ? 'whole map' : Math.round(range) + ' range'}</span><span>${camo ? '👁 sees camo' : '🚫 no camo'}</span>${st.income ? `<span>💲 +$${st.income}/round</span>` : ''}${st.units ? `<span>✈ ${1 + st.units} units</span>` : ''}</div>`);
  for (const a0 of st.attacks) {
    const a = tw ? G.effAtk(tw, a0) : a0, bits = [];
    if (a.kind === 'brew') bits.push(`+${a0.dmg || 0} dmg`, `+${a0.pierce || 0} pierce`, `${pct(a0.haste || 0)} faster`, a0.perm ? 'forever' : `${a0.life}s`, `${a0.count || 1} bot${(a0.count || 1) > 1 ? 's' : ''}`);
    else {
      if (a.dmg) bits.push(`${Math.round(a.dmg * 10) / 10} dmg`);
      if (a.pierce && a.kind !== 'sentry') bits.push(`${a.pierce} pierce`);
      if ((a.count || 1) > 1 && a.kind !== 'ring') bits.push(`×${a.count}`);
      if (a.kind === 'ring') bits.push(`${a.count} spikes`);
      if (a.splash) bits.push(`${a.splash} blast`);
      if (a.chain) bits.push(`chain ${a.chain}`);
      if (a.moab) bits.push(`+${a.moab} hives`);
    }
    bits.push(`${(1 / a.rate).toFixed(a.rate > 1 ? 2 : 1)}/s`);
    rows.push(`<div class="srow"><b>${esc(ATK_NAME[a0.id] || a0.id)}</b><em>${esc(KIND[a0.kind] || a0.kind)}${a0.kind === 'brew' ? '' : ' · ' + esc(DTYPE[a.dtype] || a.dtype || '')}</em><span>${bits.map(esc).join(' · ')}</span></div>`);
  }
  if (st.ability) rows.push(`<div class="srow"><b>⚡ ${esc(st.ability.name)}</b><em>ability · every ${st.ability.cd}s</em></div>`);
  if (st.buff) rows.push(`<div class="srow"><b>📡 Aura</b><em>${effChips({ buff: st.buff }).map(c => esc(c[0])).join(' · ')}</em></div>`);
  return rows.join('');
}
let treeOf = null;
function openTree(def, tw) { treeOf = { def, tw }; renderTree(); $('#tree').classList.add('on'); }
function closeTree() { treeOf = null; $('#tree').classList.remove('on'); }
$('#treeClose').onclick = closeTree;
$('#tree').onclick = e => { if (e.target.id === 'tree') closeTree(); };
function renderTree() {
  if (!treeOf) return;
  const { def, tw } = treeOf, up = tw ? tw.up : [0, 0, 0], c = CATS.find(x => x.id === def.cat);
  $('#treeBox').style.setProperty('--c', c.color);
  const pic = $('#tpic'), dpr = Math.min(2, window.devicePixelRatio || 1); pic.width = pic.height = 84 * dpr; const pc = pic.getContext('2d'); pc.setTransform(dpr, 0, 0, dpr, 0, 0); pc.clearRect(0, 0, 84, 84); D.portrait(pc, def, up, 84, clock);
  $('#tname').textContent = def.name; $('#tcat').textContent = `${CAT_ICON[def.cat] || ''} ${c.name}${tw ? ` · ${tw.pops.toLocaleString('en-US')} pops` : ` · ${money(G ? G.price(def.cost, -999, -999) : def.cost)}`}`;
  $('#tdesc').textContent = def.desc + (def.water === 'only' ? ' Water only.' : '') + (def.aim ? ' You choose where it aims.' : '');
  $('#tstats').innerHTML = statsHtml(def, up, tw);
  const cols = $('#tcols'); cols.innerHTML = '';
  for (let p = 0; p < 3; p++) {
    const col = document.createElement('div'); col.className = 'tcol'; col.style.setProperty('--pc', PCOL[p]);
    col.innerHTML = `<h4>Path ${p + 1}</h4>`;
    def.paths[p].forEach((u, i) => {
      const owned = i < up[p], next = i === up[p], legal = DB.canCrosspath(up, p) || owned;
      const probe = up.slice(); probe[p] = i + 1;
      const reach = owned || (probe.filter(x => x > 0).length <= 2 && probe.filter(x => x > 2).length <= 1);
      const price = G ? G.price(u.cost, tw ? tw.x : -999, tw ? tw.y : -999) : u.cost;
      const n = document.createElement('button'); n.className = 'tnode' + (owned ? ' own' : next && tw && legal ? ' next' : '') + (!reach ? ' lock' : '') + (i === 4 ? ' t5' : '');
      n.innerHTML = `<span class="tier">${i + 1}</span><b>${esc(u.name)}</b><small>${owned ? '✓ owned' : !reach ? '🔒 locked by the other paths' : money(price)}</small><p>${esc(u.desc)}</p><div class="chips">${effChips(u.eff).map(([s, cls]) => `<i class="${cls}">${esc(s)}</i>`).join('')}</div>`;
      if (tw && next && legal) { n.disabled = G.cash < price; n.onclick = () => upgrade(p); n.title = G.cash < price ? 'Not enough cash yet' : 'Buy this upgrade'; }
      else n.tabIndex = -1;
      col.appendChild(n);
    });
    cols.appendChild(col);
  }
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
  const go = $('#btnGo'); go.textContent = !G.wave ? '▶' : ffOn ? '⏩' : '⏵'; go.classList.toggle('ff', ffOn);
  go.title = !G.wave ? 'Start the next round (Space)' : ffOn ? `Back to 1× (Space)` : `Fast forward at ${save.prefs.ff}× (Space)`;
  const sp = $('#btnSpeed'); sp.textContent = '⏩ ' + save.prefs.ff + '×'; sp.classList.toggle('ff', ffOn); sp.title = `Fast forward speed: ${save.prefs.ff}×. Click to pick another.`;
  $('#btnAuto').classList.toggle('on', auto);
  for (const b of $('#abilities').children) { const t = b._t, A = t.st.ability; if (!A) continue; b.querySelector('i').style.height = (t.abilityCd > 0 ? 100 * t.abilityCd / A.cd : 0) + '%'; b.classList.toggle('ready', t.abilityCd <= 0); }
}
// starting a round takes a snapshot first, so a lost round can be replayed from exactly here
function beginRound() { save.retry = G.snapshot(); persist(); G.startRound(); SFX.round(); preview(); }
// Space / the big button: start the next round, or during a round flip fast forward on and off
function go() {
  if (!G || G.over) return;
  if (!G.wave) beginRound();
  else setFF(!ffOn, true);
  hud();
}
$('#btnGo').onclick = go;
function setFF(on, say) { ffOn = on; speed = on ? save.prefs.ff : 1; hud(); syncSpeedPop(); if (say) toast(on ? `Fast forward ${speed}×` : 'Normal speed'); }
// picking a speed in the window makes it the fast forward speed, and turns fast forward on
function pickFF(s) { save.prefs.ff = s; persist(); setFF(true); }
function setSpeed(s) { if (s <= 1) setFF(false); else pickFF(s); }
// the speed window: a little panel with every speed, a slider and auto start
function speedPop(on) {
  const p = $('#speedPop'); on = on == null ? !p.classList.contains('on') : on; p.classList.toggle('on', on);
  if (on) { const r = $('#btnSpeed').getBoundingClientRect(); p.style.top = (r.bottom + 8) + 'px'; p.style.left = Math.max(8, Math.min(innerWidth - p.offsetWidth - 8, r.left + r.width / 2 - p.offsetWidth / 2)) + 'px'; syncSpeedPop(); }
}
function syncSpeedPop() {
  const box = $('#speeds'); if (!box.children.length) for (const s of SPEEDS) { const b = document.createElement('button'); b.textContent = s + '×'; b.dataset.s = s; b.onclick = () => pickFF(s); box.appendChild(b); }
  for (const b of box.children) b.classList.toggle('on', +b.dataset.s === save.prefs.ff);
  $('#speedRange').value = SPEEDS.indexOf(save.prefs.ff); $('#speedAuto').checked = auto; $('#speedNow').textContent = ffOn ? `on · ${speed}×` : 'off · 1×';
}
$('#speedRange').max = SPEEDS.length - 1;
$('#speedRange').oninput = e => pickFF(SPEEDS[+e.target.value]);
$('#speedAuto').onchange = e => { auto = e.target.checked; hud(); };
$('#speedClose').onclick = () => speedPop(false);
$('#btnSpeed').onclick = e => { e.stopPropagation(); speedPop(); };
$('#btnSpeed').oncontextmenu = e => { e.preventDefault(); if (G && G.wave) setFF(!ffOn, true); };
addEventListener('pointerdown', e => { const p = $('#speedPop'); if (p.classList.contains('on') && !p.contains(e.target) && e.target.id !== 'btnSpeed' && e.target.id !== 'btnGo') speedPop(false); });
$('#btnAuto').onclick = () => { auto = !auto; toast(auto ? 'Rounds start by themselves' : 'Auto start off'); hud(); syncSpeedPop(); };
$('#btnMenu').onclick = () => { paused = true; $('#pauseInfo').textContent = `${G.map.name} · ${G.diff.name} · round ${G.round + (G.wave ? 1 : 0)}. Your game is saved after every round.`; $('#btnRetryRound').hidden = !(G.wave && save.retry); show('pause'); };
$('#btnRetryRound').onclick = () => { paused = false; retry(); };
// the next round, as a row of coloured bugs with counts
function preview() {
  const box = $('#next'); if (!G) return;
  const r = G.round + (G.wave ? 2 : 1), groups = window.DBBugs.round(r), tally = {};
  for (const g of groups) { const k = g.t + (g.camo ? 'c' : '') + (g.regrow ? 'r' : '') + (g.fort ? 'f' : ''); (tally[k] = tally[k] || { t: g.t, n: 0, camo: g.camo, regrow: g.regrow, fort: g.fort }).n += g.n; }
  const B = window.DBBugs.BUGS, items = Object.values(tally).sort((a, b) => window.DBBugs.RBE[b.t] - window.DBBugs.RBE[a.t]).slice(0, 6);
  box.innerHTML = `<small>${G.wave ? 'then' : 'next'}</small>` + items.map(it => `<span title="${esc(B[it.t].name)}${it.camo ? ' (camo)' : ''}${it.regrow ? ' (regrow)' : ''}${it.fort ? ' (fortified)' : ''}" class="${it.camo ? 'camo' : ''}"><i style="background:${B[it.t].rainbow ? 'linear-gradient(135deg,#ff5f6f,#ffd23f,#2ee6a6,#3ec1ff,#a06bff)' : B[it.t].color}" class="${B[it.t].blimp ? 'big' : ''}"></i>${it.n}${it.regrow ? '<b>♥</b>' : ''}${it.fort ? '<b>⛨</b>' : ''}</span>`).join('');
}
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
  if (e.key === ' ') { e.preventDefault(); if (!paused) go(); }
  else if (e.key === 'f' || e.key === 'F') { if (G.wave) setFF(!ffOn, true); }

  else if (e.key === 'Escape') { if (treeOf) closeTree(); else if ($('#speedPop').classList.contains('on')) speedPop(false); else if (aiming || targeting) { aiming = null; targeting = null; toast('Cancelled'); } else if (placing || sel) { placing = null; ghost = null; select(null); } else $('#btnMenu').click(); }
  else if (e.key === 'u' || e.key === 'U') { if (treeOf) closeTree(); else if (sel) openTree(sel.def, sel); }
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
  else {
    save.run = null;
    if (save.retry && save.retry.map === G.map.id && save.retry.diff === G.diffId) add(`↺ Retry round ${save.retry.round + 1}`, 'mint', () => { show(''); retry(); });
    add('Start over', '', () => { show(''); restart(); }); add('Main menu', '', title);
  }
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
    // up to 25x: at 60 fps that is 25 steps a frame; a slower device just runs a little behind
    while (acc >= STEP && n++ < 60) { G.step(STEP); acc -= STEP; handle(G.drain()); if (paused) break; }
    if (n >= 60) acc = 0;
    fx.step(real * Math.min(speed, 3));
    if (!G.wave && auto && !G.over && !ended) { autoT += real; if (autoT > 0.6 / Math.min(speed, 5)) { autoT = 0; beginRound(); } } else autoT = 0;
  }
  ctx.setTransform(view.s, 0, 0, view.s, view.ox, view.oy);
  D.frame(ctx, G, bg, fx, clock, { sel, ghost, aiming, cursor, target: targeting && targeting.st.ability ? { r: targeting.st.ability.radius || 60 } : null });
  refreshT -= real; if (refreshT <= 0) { refreshT = 0.15; hud(); refreshShop(); if (sel) infoPanel(); if (treeOf && treeOf.tw) { const nodes = document.querySelectorAll('#tcols .tnode.next'); nodes.forEach(n => { const p = [...n.parentNode.parentNode.children].indexOf(n.parentNode), c = G.upgradeCost(treeOf.tw, p); n.disabled = c === null || G.cash < c; }); } }
}
function handle(ev) {
  fx.ingest(ev, G);
  for (const e of ev) switch (e.type) {
    case 'pop': if (e.blimp) SFX.big(); else SFX.pop(); break;
    case 'leak': SFX.leak(); break;
    case 'roundEnd':
      toast(`Round ${e.round} done · +${money(e.income)}`);
      if (!G.over) { save.run = G.snapshot(); const k = G.map.id + ':' + G.diffId; save.best[k] = Math.max(save.best[k] || 0, G.round); persist(); }
      hud(); preview(); break;
    case 'win': ended = true; endScreen(true); ended = false; break;
    case 'lose': endScreen(false); break;
  }
}
requestAnimationFrame(frame);
title(); layout();

// headless tests poke at the game through this
window.__DB = { get g() { return G; }, start, ability: useAbility, aim: startAim, select: t => select(t), pick: pickTower, place: (id, x, y) => { const t = G.place(id, x, y); abilityBar(); return t; }, go, setSpeed, title, view: () => view, save: () => save, openTree, closeTree, retry, speedPop };

})();
