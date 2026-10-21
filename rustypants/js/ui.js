/* rusty.pants: the screens: title, chapter panels, level list, Scrapyard Shop, pause, scrapped, level clear, settings, and the HUD.
   Every js/ file is a plain script sharing one top-level scope; index.html loads them in order. */
"use strict";
const SCREENS = ['title', 'map', 'chapter', 'shop', 'pause', 'dead', 'end', 'settings', 'story', 'theater', 'museum', 'editor'];
function show(id) {
  for (const s of SCREENS) $('#' + s).classList.toggle('on', s === id); document.body.classList.toggle('play', !id && G.mode === 'play'); syncTouch();
  if (id && id !== 'story') setTimeout(() => { const scr = $('#' + id); if (scr.classList.contains('on') && !scr.contains(document.activeElement)) { const all = focusables(scr), f = all.find(el => el.matches('.btn.mint, .btn.big, .lcard.next')) || all.find(el => !el.matches('.homechip')) || all[0]; if (f) f.focus({ preventScroll: true }); } }, 40);
  else if (!id) cvs.focus({ preventScroll: true });
}
function hideAll() { show(null); }
function syncWallet() { for (const e of $$('.wallet')) e.textContent = SAVE.gears.toLocaleString('en-US'); for (const e of $$('.wallet-n')) e.textContent = SAVE.gears.toLocaleString('en-US'); }
function hint(text, secs) { const h = $('#hint'); if (!text) { h.classList.remove('on'); return; } h.textContent = text; h.classList.add('on'); G.hintT = secs || 3; say(text); }

/* ---------------- HUD ---------------- */
const HUD = { hp: -1, max: -1, gears: -1, gun: '', ammo: '' };
function syncHud(force) {
  const s = G.sim; if (!s) return;
  const P = s.P;
  if (force || HUD.hp !== P.hp || HUD.max !== P.maxHp) {
    const box = $('#hudHp'), lost = P.hp < HUD.hp, gain = P.hp > HUD.hp && HUD.hp >= 0;
    box.textContent = '';
    for (let i = 0; i < P.maxHp; i++) { const e = document.createElement('i'); if (i >= P.hp) e.className = 'off'; if ((gain && i === P.hp - 1) || (lost && i === P.hp)) e.classList.add('pop'); box.appendChild(e); }
    HUD.hp = P.hp; HUD.max = P.maxHp;
  }
  const gears = G.hub ? SAVE.gears : s.stats.gears;
  if (force || HUD.gears !== gears) { $('#hudGears').textContent = `${gears}`; HUD.gears = gears; }
  $('#hudTime').textContent = G.hub ? '' : fmtT(s.stats.time);
  $('#hudTime').style.display = G.hub ? 'none' : '';
  $('#hudHp').style.visibility = G.hub ? 'hidden' : '';
  syncBossBar();
  if (PR().speedo) { const sp = P.speed || 0; $('#speedo i').style.width = clamp(sp / 1600 * 100, 0, 100) + '%'; $('#speedo b').textContent = Math.round(sp / 10) + ' km/h'; }
  syncGunbar(force);
}
// the boss's health, across the top while you fight it
function syncBossBar() {
  const s = G.sim, B = s && s.boss, on = !!(B && B.awake && !B.dead && G.mode === 'play'), el = $('#bossbar');
  el.classList.toggle('on', on);
  if (!on) return;
  if (el.dataset.k !== B.k) { el.dataset.k = B.k; $('#bossName').textContent = B.name; $('#bossTitle').textContent = B.title; }
  $('#bossFill').style.width = (100 * B.hp / B.max) + '%';
  el.classList.toggle('open', !!B.open);
}
function syncGunbar(force) {
  const s = G.sim; if (!s) return;
  const P = s.P, sig = P.gun + GUNS.map(w => P.has[w] ? 'i' : '-').join(',');
  if (!force && sig === HUD.ammo) return; HUD.ammo = sig;
  const bar = $('#gunbar'); bar.textContent = '';
  for (const w of GUNS) {
    if (!P.has[w]) continue;
    const b = document.createElement('button'); b.className = 'gbtn' + (P.gun === w ? ' on' : '');
    b.appendChild(gunIcon(w, 18)); b.insertAdjacentHTML('beforeend', `<span class="key">${WEAPONS[w].key}</span><b>${WEAPONS[w].name.replace(/^(Rusty|Scrap|Neon) /, '')}</b>`);
    b.onclick = e => { e.stopPropagation(); IN.tap.gun = w; };
    bar.appendChild(b);
  }
  bar.style.display = bar.children.length > 1 ? '' : 'none';
  $('#tSwap').style.display = bar.children.length > 1 ? '' : 'none';
  $('#tDash').style.display = s.up && s.up.dash ? '' : 'none'; $('#tHook').style.display = s.up && s.up.grapple ? '' : 'none';
}

/* ---------------- level cards (chapter panels and the full list) ---------------- */
function levelCard(lv, onPick) {
  const z = zoneOf(lv), open = lvOpen(lv), best = SAVE.best[lv.id];
  const c = document.createElement('button'); c.className = 'lcard' + (open ? '' : ' locked') + (lv.boss ? ' boss' : '');
  const pic = document.createElement('div'); pic.className = 'lpic'; pic.appendChild(levelThumb(lv.i, 300, 120)); c.appendChild(pic);
  c.insertAdjacentHTML('beforeend', `<span class="lno">${lv.boss ? 'BOSS' : (z.i + 1) + '-' + lv.n}</span><span class="badges">${lvDone(lv) ? '<i class="done">✓</i>' : ''}${SAVE.bp[lv.id] ? '<i class="bp">📘</i>' : ''}${SAVE.relics[lv.id] ? '<i class="bp">🏺</i>' : ''}${SAVE.nohit[lv.id] ? '<i class="bp" title="beaten without a hit">🛡</i>' : ''}${SAVE.cogs[lv.id] ? `<i class="bp">${'★'.repeat([0, 1, 2].filter(k => SAVE.cogs[lv.id] & (1 << k)).length)}</i>` : ''}${SAVE.medals[lv.id] ? `<i class="bp">${MEDALS.find(m => m[0] === SAVE.medals[lv.id])[2]}</i>` : ''}</span>` +
    (open ? '' : '<span class="lock">🔒</span>') +
    `<span class="ltxt"><b>${lv.name}</b><small>${lv.tip}</small>${best ? `<em>best ${fmtT(best.time)}${lv.boss ? '' : ' · ⚙ ' + best.gears}</em>` : ''}</span>`);
  c.onclick = () => { auInit(); if (!open) { SFX.deny(); c.classList.remove('shake'); void c.offsetWidth; c.classList.add('shake'); return; } SFX.click(); onPick(lv); };
  return c;
}
/* ---------------- challenge runs: a level from the chapter, with a rule, for something to wear you can't buy ---------------- */
const CHALLENGES_RUN = [
  { id: 'knife', lv: 'gv2', name: 'Blade Runner', rule: 'Only the knife. No guns at all.', reward: ['hat', 'trophy'] },
  { id: 'onehit', lv: 'sy2', name: 'Glass Cannon', rule: 'One hit and you are scrap.', reward: ['cape', 'champion'] },
  { id: 'par', lv: 'fp2', name: 'Against the Clock', rule: 'Finish under the gold time.', reward: ['trail', 'bolt'] },
  { id: 'pacifist', lv: 'dm1', name: 'Gentle Bot', rule: 'Do not scrap a single foe.', reward: ['face', 'laser'] },
  { id: 'gears', lv: 'st1', name: 'Gear Diver', rule: 'Collect every gear.', reward: ['hat', 'gearcrown'] },
  { id: 'nohit', lv: 'cg1', name: 'Not a Scratch', rule: 'Do not get hit. Not once.', reward: ['trail', 'confetti'] },
];
const parOf = lv => lv.par || 150;
function startChallenge(ch) {
  const lv = LEVELS.find(l => l.id === ch.lv); startLevel(lv); G.challenge = ch; const P = G.sim.P;
  if (ch.id === 'knife') { for (const w of GUNS) P.has[w] = w === 'knife'; P.gun = 'knife'; syncGunbar(true); }
  if (ch.id === 'onehit') { P.hp = P.maxHp = 1; syncHud(true); }
  $('#hudLevel').textContent = `⚔ ${ch.name} · ${lv.name}`; hint(`Challenge: ${ch.rule}`, 3.5);
}
// did it? (called as the level ends)
function challengeDone(st) {
  const ch = G.challenge; G.challenge = null; if (!ch || G.level.id !== ch.lv) return;
  const ok = ch.id === 'pacifist' ? !st.kills : ch.id === 'gears' ? st.gears >= st.gearsTotal : ch.id === 'par' ? st.time <= parOf(G.level) : ch.id === 'nohit' ? !st.hits : true;
  if (!ok || cheating()) { setTimeout(() => hint(`⚔ ${ch.name}: not this time${cheating() ? ' (cheats on)' : ''}. Try again from the chapter door!`, 4), 400); return; }
  const first = !SAVE.chal[ch.id]; SAVE.chal[ch.id] = true; saveGame();
  if (first) { const [k, id] = ch.reward; setTimeout(() => { SFX.bp(); hint(`⚔ ${ch.name} beaten! Unlocked: ${LOOKS[k][id].name} (in the wardrobe)`, 5); }, 400); }
}
// a chapter's panel, opened from its door in the hub
let chapterZ = 0;
function openChapter(zi) {
  chapterZ = zi; const z = ZONES[zi];
  G.mode = 'menu'; show('chapter');
  $('#chKick').textContent = 'CHAPTER ' + (zi + 1); $('#chName').textContent = z.name; $('#chSub').textContent = z.sub;
  $('#chapter .modal').className = 'modal card wide th-' + z.theme;
  const row = $('#chLevels'); row.textContent = '';
  let next = null;
  for (const lv of z.levels) { const c = levelCard(lv, l => startLevel(l)); row.appendChild(c); if (!next && lvOpen(lv) && !lvDone(lv)) { next = c; c.classList.add('next'); } }
  // this chapter's challenge run, once its level is done
  for (const ch of CHALLENGES_RUN) {
    const lv = z.levels.find(l => l.id === ch.lv); if (!lv) continue;
    const ready = lvDone(lv), won = !!SAVE.chal[ch.id], [k, id] = ch.reward, c = document.createElement('button'); c.className = 'lcard chal' + (ready ? '' : ' locked');
    const pic = document.createElement('div'); pic.className = 'lpic'; pic.appendChild(lookIcon(k, Object.assign({}, SAVE.look, { [k]: id }), 120, 100)); c.appendChild(pic);
    c.insertAdjacentHTML('beforeend', `<span class="lno">⚔ CHALLENGE</span><span class="badges">${won ? '<i class="done">✓</i>' : ''}</span>` + (ready ? '' : '<span class="lock">🔒</span>') +
      `<span class="ltxt"><b>${ch.name}</b><small>${lv.name}: ${ch.rule}${ch.id === 'par' ? ` (${fmtT(parOf(lv))})` : ''}</small><em>${won ? 'won: ' : 'prize: '}${LOOKS[k][id].name}</em></span>`);
    c.onclick = () => { auInit(); if (!ready) { SFX.deny(); hint(`Finish ${lv.name} first.`, 2); return; } SFX.click(); startChallenge(ch); };
    row.appendChild(c);
  }
  const done = z.levels.filter(lvDone).length;
  $('#chProg').textContent = `${done} / ${z.levels.length}`;
  setTimeout(() => (next || row.querySelector('.lcard')).focus({ preventScroll: true }), 30);
}
$('#btnChBack').onclick = () => { SFX.click(); backToHub(); };
// every level at once (from the title screen)
function openMap() {
  G.mode = 'menu'; show('map'); syncWallet(); demoLevel(0);
  const box = $('#zones'); box.textContent = '';
  for (const z of ZONES) {
    const el = document.createElement('section'); el.className = 'zone th-' + z.theme;
    el.innerHTML = `<div class="zhead"><span class="zno mono">CHAPTER ${z.i + 1}</span><div><b>${z.name}</b><small>${z.sub}</small></div><span class="pill">${z.levels.filter(lvDone).length} / ${z.levels.length}</span></div><div class="lvrow"></div>`;
    const row = el.querySelector('.lvrow');
    for (const lv of z.levels) row.appendChild(levelCard(lv, l => startLevel(l)));
    box.appendChild(el);
  }
  const first = $('#zones .lcard:not(.locked)'); if (first) first.focus({ preventScroll: true });
}
$('#btnMapBack').onclick = () => { SFX.click(); showTitle(); };
$('#btnMapShop').onclick = () => { SFX.click(); openShop('map'); };

/* ---------------- the Scrapyard Shop ---------------- */
let shopFrom = 'title';
function openShop(from, at) {
  if (from) shopFrom = from;
  G.mode = 'menu'; show('shop'); syncWallet();
  const up = $('#shopUp'); up.textContent = '';
  for (const k in UPGRADES) {
    const u = UPGRADES[k], lvl = SAVE.up[k], maxed = lvl >= u.max, cost = maxed ? 0 : u.cost[lvl];
    const c = card(upIcon(k), u.name, u.tip,
      `<div class="lvl">${Array.from({ length: u.max }, (_, i) => `<i class="${i < lvl ? 'on' : ''}"></i>`).join('')}</div>` + (k === 'oil' ? `<em>${3 + lvl} hits</em>` : ''),
      maxed ? 'Maxed out' : `Buy · ⚙ ${cost}`, maxed || (SAVE.gears < cost && 'poor'), () => buy(cost, () => { SAVE.up[k]++; }, u.name, { cat: 'up', key: k }));
    if (maxed) c.classList.add('owned');
    up.appendChild(c);
  }
  const guns = $('#shopGuns'); guns.textContent = '';
  // the locker: the weapons you carry into a level (the rest stay here)
  let bar = $('#lockerBar'); if (!bar) { bar = document.createElement('div'); bar.id = 'lockerBar'; guns.parentNode.insertBefore(bar, guns); }
  const lo = loadout();
  bar.innerHTML = `<b>🎒 Carrying ${lo.length} / ${LOAD_MAX}</b><small>Pick what you take into a level. The rest wait in your locker.</small><div class="lslots"></div>`;
  for (let i = 0; i < LOAD_MAX; i++) { const w = lo[i], sl = document.createElement('button'); sl.className = 'lslot' + (w ? ' full' : ''); if (w) { sl.appendChild(gunIcon(w, 30)); sl.title = WEAPONS[w].name + ' (click to stow)'; sl.onclick = () => { SFX.swap(); SAVE.loadout = lo.filter(q => q !== w); saveGame(); openShop(); }; } else sl.textContent = '+'; bar.querySelector('.lslots').appendChild(sl); }
  for (const w of GUNS) {
    const d = WEAPONS[w], own = !!SAVE.guns[w], held = own && lo.includes(w);
    const pic = document.createElement('div'); pic.appendChild(gunIcon(w, 56));
    const free = w === 'pistol' || w === 'knife';
    const toggle = () => { if (held) SAVE.loadout = lo.filter(q => q !== w); else if (lo.length >= LOAD_MAX) { SFX.deny(); shopFlash('Your hands are full: stow one first'); return; } else lo.push(w); SFX.swap(); saveGame(); openShop(); };
    const lv = SAVE.gunLv[w] || 0, tune = own ? `<div class="lvl">${Array.from({ length: GUN_LV_MAX }, (_, i) => `<i class="${i < lv ? 'on' : ''}"></i>`).join('')}</div>` + (lv < GUN_LV_MAX ? `<button class="btn tune">🔧 Tune up · ⚙ ${gunLvCost(w, lv)}</button>` : '<em>fully tuned</em>') : '';
    const c = card(pic, d.name, d.tip, (d.melee ? '<em>melee</em>' : '<em>endless ammo</em>') + tune, own ? (held ? '🎒 Carrying · Stow' : '🗄 In locker · Carry') : w === 'pistol' ? 'Found in Daisy Downs' : `Buy · ⚙ ${d.cost}`, own ? false : free || (SAVE.gears < d.cost && 'poor'), own ? toggle : () => buy(d.cost, () => { SAVE.guns[w] = true; carry(w); }, d.name, { cat: 'gun', key: w }));
    if (own) c.classList.add('owned'); if (held) c.classList.add('cur');
    const tb = c.querySelector('.tune'); if (tb) tb.onclick = () => { auInit(); const cost = gunLvCost(w, lv); buy(cost, () => { SAVE.gunLv[w] = lv + 1; }, `${d.name} tune-up ${'★'.repeat(lv + 1)}`, { cat: 'gun', key: w, tune: true }); };
    guns.appendChild(c);
  }
  if (at === 'locker') setTimeout(() => bar.scrollIntoView({ block: 'start' }), 30);
  const pants = $('#shopPants'); pants.textContent = '';
  const bps = bpCount();
  for (const k in PANTS) {
    const d = PANTS[k], own = !!SAVE.pants[k], wearing = SAVE.wear === k, open = bps >= d.bp;
    let label, dis, act;
    if (own) { label = wearing ? 'Wearing' : 'Wear'; dis = wearing; act = () => { SAVE.wear = k; saveGame(); SFX.swap(); openShop(); }; }
    else if (!open) { label = `📘 ${bps} / ${d.bp} blueprints`; dis = true; }
    else { label = `Make · ⚙ ${d.cost}`; dis = SAVE.gears < d.cost && 'poor'; act = () => buy(d.cost, () => { SAVE.pants[k] = true; SAVE.wear = k; }, d.name, { cat: 'pants', key: k, from: SAVE.wear }); }
    const c = card(botIcon(k, 120, 110, 'pistol'), d.name, d.tip, `<em class="perk">${d.perk}</em>` + (own ? '' : `<em>needs ${d.bp} blueprint${d.bp === 1 ? '' : 's'}</em>`), label, dis, act);
    if (own) c.classList.add('owned'); if (wearing) c.classList.add('cur');
    pants.appendChild(c);
  }
  drawWardrobe();
}
// hair styles and hats as cards; hair and eye colours as swatches; a big preview of the whole robot
function drawWardrobe() {
  const box = $('#shopLook'); box.textContent = '';
  const top = document.createElement('div'); top.className = 'wtop';
  const prev = document.createElement('div'); prev.className = 'wprev'; prev.appendChild(botIcon(SAVE.wear, 150, 150, SAVE.guns.pistol ? 'pistol' : null)); top.appendChild(prev);
  const sw = document.createElement('div'); sw.className = 'wsw';
  for (const [k, label] of [['hairCol', 'Hair colour'], ['eyes', 'Eye glow']]) {
    const row = document.createElement('div'); row.className = 'swrow'; row.innerHTML = `<b>${label}</b>`;
    for (const id in LOOKS[k]) {
      const b = document.createElement('button'); b.className = 'swatch' + (SAVE.look[k] === id ? ' cur' : ''); b.style.setProperty('--c', LOOKS[k][id]);
      b.setAttribute('aria-label', `${label}: ${id}`); b.title = id;
      b.onclick = () => { auInit(); SAVE.look[k] = id; saveGame(); SFX.swap(); drawWardrobe(); box.querySelector(`.swatch[title="${id}"]`).focus(); };
      row.appendChild(b);
    }
    sw.appendChild(row);
  }
  top.appendChild(sw); box.appendChild(top);
  for (const k of LOOK_KINDS) {
    const grid = document.createElement('div'); grid.className = 'sgrid'; box.appendChild(grid);
    for (const id in LOOKS[k]) {
      const d = LOOKS[k][id], own = lookOwned(k, id), on = SAVE.look[k] === id, look = Object.assign({}, SAVE.look, { [k]: id });
      const wear = () => { SAVE.look[k] = id; saveGame(); SFX.swap(); openShop(); };
      const label = on ? 'Wearing' : own ? 'Wear' : d.chal ? '⚔ Challenge prize' : d.relics ? `🏺 ${relicCount()} / ${d.relics} relics` : `Buy · ⚙ ${d.cost}`;
      const c = card(lookIcon(k, look, 110, 90), d.name, d.tip, d.relics ? `<em>museum gift: ${d.relics} relics</em>` : '', label, on || (!own && (d.relics || d.chal || (SAVE.gears < d.cost && 'poor'))),
        own ? wear : d.chal ? null : () => buy(d.cost, () => { SAVE.owned[k][id] = true; SAVE.look[k] = id; }, d.name, { cat: 'look', kind: k, key: id }));
      if (own) c.classList.add('owned'); if (on) c.classList.add('cur');
      grid.appendChild(c);
    }
  }
}
function card(pic, name, tip, extra, label, disabled, onBuy) {
  const c = document.createElement('div'); c.className = 'scard';
  const p = document.createElement('div'); p.className = 'spic'; if (pic) p.appendChild(pic); c.appendChild(p);
  c.insertAdjacentHTML('beforeend', `<b>${name}</b><small>${tip}</small>${extra || ''}`);
  const b = document.createElement('button'); b.className = 'btn mint'; b.textContent = label; b.disabled = !!disabled && disabled !== 'poor'; if (disabled === 'poor') b.classList.add('poor'); if (onBuy) b.onclick = () => { auInit(); onBuy(); };
  c.appendChild(b); return c;
}
// m: what it is ({ cat: 'up' | 'gun' | 'pants' | 'look', key, ... }), for the little scenes at Penny's stall (js/story.js).
// Too poor: a "can't afford it" scene, but only now and then: the same item again within a minute, or any of them
// right after one, just gets the quick buzz. Bought an upgrade, a weapon or pants: Rusty tries it out, then back here.
const POOR = { last: -1e9, items: {} };
function shopFlash(text) { const f = $('#shopFlash'); f.textContent = text; f.classList.remove('on'); void f.offsetWidth; f.classList.add('on'); }
// come back to the shop as it was: same scroll, same button focused
function shopReturn(then) {
  const sc = $('#shop .mscroll'), top = sc ? sc.scrollTop : 0, btns = $$('#shop .scard .btn'), i = btns.indexOf(document.activeElement);
  return () => {
    openShop(); if (sc) sc.scrollTop = top;
    const b = $$('#shop .scard .btn')[i]; if (b) b.focus({ preventScroll: true });
    if (then) then();
  };
}
function buy(cost, fn, name, m) {
  if (SAVE.gears < cost) {
    const now = performance.now(), id = m ? m.cat + ':' + m.key : name;
    if (!m || now - POOR.last < 6000 || now - (POOR.items[id] || -1e9) < 60000) {
      SFX.deny(); shopFlash(`⚙ ${cost - SAVE.gears} short!`);
      const c = document.activeElement && document.activeElement.closest('.scard'); if (c) { c.classList.remove('shake'); void c.offsetWidth; c.classList.add('shake'); }
      return;
    }
    POOR.items[id] = now; SFX.deny();
    playMarket('poor', Object.assign({ name, cost }, m), shopReturn(() => { POOR.last = performance.now(); }));
    return;
  }
  SAVE.gears -= cost; fn(); saveGame(); SFX.buy();
  const scene = m && { up: 'shopUp', gun: 'shopGun', pants: 'shopPants' }[m.cat];
  if (scene) { playMarket(scene, Object.assign({ name, cost }, m), shopReturn(() => shopFlash(name + '!'))); return; }
  shopFlash(name + '!');
  openShop();
}
function upIcon(k) {
  const c = document.createElement('canvas'), d = 2; c.width = 120 * d; c.height = 100 * d; c.style.width = '120px'; c.style.height = '100px';
  const g = c.getContext('2d'); g.scale(d, d); g.translate(60, 52); g.strokeStyle = INK; g.lineWidth = 4; g.lineJoin = 'round';
  if (k === 'pet') { g.scale(2.2, 2.2); drawPet(g, 0, 4, 0, 2, 1); }
  else if (k === 'oil') {
    g.fillStyle = '#c8302a'; roundRect(g, -24, -30, 48, 60, 8); g.fill(); g.stroke(); g.fillStyle = '#ffd23f'; g.fillRect(-24, -8, 48, 16); g.strokeRect(-24, -8, 48, 16);
    g.beginPath(); g.moveTo(12, -30); g.lineTo(30, -44); g.stroke(); g.fillStyle = '#1c1226'; g.font = '400 14px "Lilita One"'; g.textAlign = 'center'; g.fillText('OIL', 0, 5);
  } else if (k === 'spring') {
    g.fillStyle = '#8a8296'; g.fillRect(-26, 26, 52, 10); g.strokeRect(-26, 26, 52, 10); g.fillRect(-26, -38, 52, 10); g.strokeRect(-26, -38, 52, 10);
    g.strokeStyle = INK; g.lineWidth = 9; g.beginPath(); for (let i = 0; i <= 6; i++) g.lineTo(i % 2 ? 18 : -18, -28 + i * 9); g.stroke();
    g.strokeStyle = '#e07a35'; g.lineWidth = 5; g.stroke();
  } else if (k === 'dash') {
    g.fillStyle = '#49f0ff'; for (let i = 0; i < 3; i++) { g.globalAlpha = 0.3 + i * 0.3; g.beginPath(); g.moveTo(-40 + i * 16, -16); g.lineTo(-10 + i * 16, 0); g.lineTo(-40 + i * 16, 16); g.closePath(); g.fill(); }
    g.globalAlpha = 1; g.fillStyle = '#ffd23f'; g.beginPath(); g.moveTo(10, -26); g.lineTo(40, 0); g.lineTo(10, 26); g.closePath(); g.fill(); g.stroke();
  } else if (k === 'grapple') {
    g.strokeStyle = '#8a8296'; g.lineWidth = 5; g.beginPath(); g.moveTo(-36, 30); g.quadraticCurveTo(-20, -10, 10, -14); g.stroke(); g.strokeStyle = INK; g.lineWidth = 3; g.stroke();
    g.fillStyle = '#c9c3cf'; g.beginPath(); g.moveTo(10, -24); g.lineTo(30, -14); g.lineTo(10, -4); g.closePath(); g.fill(); g.stroke();
    for (const s of [-1, 1]) { g.beginPath(); g.moveTo(26, -14); g.quadraticCurveTo(40, -14 + s * 20, 28, -14 + s * 26); g.stroke(); }
  } else {
    g.rotate(0.35); g.fillStyle = '#2a6ac8'; roundRect(g, -16, -24, 32, 56, 8); g.fill(); g.stroke(); g.fillStyle = '#ffd23f'; g.fillRect(-16, -6, 32, 18); g.strokeRect(-16, -6, 32, 18);
    g.fillStyle = '#c03030'; g.fillRect(-5, -36, 10, 12); g.strokeRect(-5, -36, 10, 12); g.beginPath(); g.moveTo(0, -36); g.lineTo(20, -46); g.stroke();
    g.fillStyle = '#1c1226'; g.font = '400 11px "Lilita One"'; g.textAlign = 'center'; g.fillText('WD-40', 0, 8);
  }
  return c;
}
$('#btnShopBack').onclick = () => { SFX.click(); if (shopFrom === 'map') openMap(); else if (shopFrom === 'hub' || shopFrom === 'end') backToHub(); else showTitle(); };
$('#btnShop').onclick = () => { auInit(); SFX.click(); openShop('title'); };

/* ---------------- pause, scrapped, level clear ---------------- */
function pauseGame() { if (G.mode !== 'play' || G.paused || G.sim.state !== 'play') return; G.paused = true; show('pause'); $('#btnRestart').style.display = G.hub ? 'none' : ''; $('#btnQuit').textContent = G.hub ? 'Title' : 'Hub'; $('#btnResume').focus(); }
function resumeGame() { if (!G.paused) return; G.paused = false; hideAll(); IN.clear(); }
$('#btnPause').onclick = () => { SFX.click(); pauseGame(); };
$('#btnResume').onclick = () => { SFX.click(); resumeGame(); };
const restart = () => startLevel(G.level, !!(G.rush || G.parent));
$('#btnRestart').onclick = () => { SFX.click(); restart(); };
$('#btnQuit').onclick = () => { SFX.click(); G.paused = false; if (G.hub) showTitle(); else backToHub(zoneOf(G.level).door); };
const WHY = { hopper: 'Flattened by a Hopper.', turret: 'Shot by a turret.', roller: 'Spiked by a Roller. Do not stomp those.', swooper: 'A Swooper dive-bombed you.', beetle: 'A Scrap Beetle got you.', drone: 'Bumped into a Laser Drone.', laser: 'Lasered.', ball: 'Flattened by a wrecking ball.', mech: 'Ran into a mech.', molten: 'Molten slag is HOT.', piston: 'Squashed by a piston.', fall: 'That was a long way down.',
  mower: 'Mowed down by Mower Max.', magnet: 'Clamped by the Junk King.', junk: 'Bonked by flying junk.', press: 'Pressed flat. Quota met.', steam: 'Steamed like a dumpling.', ceo: 'Fired by the CEO.', harvester: 'Harvested by Harvester Hank.', kraken: 'Squeezed by Admiral Kraken.', stormblimp: 'Struck down by the Storm Baron.', drill: 'Drilled by the Drill Sergeant.', owl: 'Swooped on by Nocturna.', knight: 'Cut down by Sir Rustalot.', feather: 'Pinned by a steel feather.', golem: 'Flattened by Magmaw.', boulder: 'Flattened by a runaway boulder.', sheriff: 'Outdrawn by Sheriff Sixgun.', drown: 'Ran out of air. Robots need it too, apparently.', bee: 'Stung by Queen Bzzz.', honey: 'Stuck in honey. Sweet, but fatal.', angler: 'Swallowed by the Angler.', bubble: 'Popped by a bubble.', ghost: 'Spooked by Count Flicker.', pie: 'Pied! Right in the visor.', bomb: 'Blown up by a juggling bomb.', plate: 'Hit by the good china.', idol: 'Soaked by the Drowned Idol.', roof: 'The temple roof came down. Wrong rune!', orb: 'Zapped by a thunder orb.', bale: 'Bowled over by a hay bale.', yeti: 'Bear-hugged by the Yeti-9000.', snowball: 'Snowballed.', wave: 'Knocked over by a shockwave. Jump them!' };
function openDead(why) {
  G.mode = 'dead'; show('dead'); $('#deadWhy').textContent = WHY[why] || 'You fell apart.';
  setTimeout(() => $('#btnRespawn').focus(), 50);
}
$('#btnRespawn').onclick = () => { SFX.click(); G.sim.respawn(); G.mode = 'play'; hideAll(); IN.clear(); camUpdate(0, true); };
$('#btnDeadRestart').onclick = () => { SFX.click(); restart(); };
$('#btnDeadMap').onclick = () => { SFX.click(); backToHub(zoneOf(G.level).door); };
function openEnd() {
  if (G.rush) return rushNext();
  if (G.level.daily) return dailyEnd();
  if (G.level.custom) return customEnd();
  const s = G.sim, lv = G.level, id = lv.id, st = s.stats, z = zoneOf(lv);
  challengeDone(st);
  const cheat = cheating(), prev = SAVE.best[id], newTime = !cheat && (!prev || st.time < prev.time);
  const first = !SAVE.done[id], bpNew = st.bp && !SAVE.bp[id];
  SAVE.done[id] = true; if (st.bp) SAVE.bp[id] = true;
  if (!cheat) SAVE.best[id] = { time: prev ? Math.min(prev.time, st.time) : st.time, gears: prev ? Math.max(prev.gears, st.gears) : st.gears };
  if (newTime) ghostSave(lv, st.time);
  const cogsWas = SAVE.cogs[id] || 0; if (st.cogs) SAVE.cogs[id] = cogsWas | st.cogs;
  const medal = !cheat && medalFor(lv, st.time), oldMedal = SAVE.medals[id], rank = m => m ? MEDALS.findIndex(q => q[0] === m) : 9;
  if (medal && rank(medal[0]) < rank(oldMedal)) SAVE.medals[id] = medal[0];
  if (st.hard) st.gears = Math.round(st.gears * 1.5);   // (Rust Mode pays half as much again)
  if (lv.boss && !st.hits && !cheating()) SAVE.nohit[lv.id] = true;   // a boss beaten without a scratch: a shield on its card
  SAVE.gears += st.gears; SAVE.stats.gears += st.gears; SAVE.stats.kills += st.kills; SAVE.stats.runs++;
  saveGame();
  G.mode = 'end'; show('end');
  $('#endTitle').textContent = lv.boss ? lv.name + ' is scrap!' : 'Level clear!';
  $('#endRecord').classList.toggle('on', !!prev && newTime);
  $('#endSub').textContent = `${z.name} · ${lv.name}${first ? ' · first clear!' : ''}${cheat ? ' · 🕹 cheats on: no best time' : ''}`;
  $('#endStats').innerHTML = `<span>Time</span><b class="${newTime && prev ? 'new' : ''}">${fmtT(st.time)}</b>` +
    `<span>Gears</span><b>${st.gears} / ${st.gearsTotal}</b><span>Scrapped</span><b>${st.kills} / ${st.foes}</b>` +
    (lv.boss ? '' : `<span>Top speed</span><b>${Math.round(st.top / 10)} km/h</b><span>Blueprint</span><b>${st.bp ? (bpNew ? '📘 found!' : '📘 got it') : SAVE.bp[id] ? '📘 (before)' : '—'}</b><span>Golden cogs</span><b>${st.cogsTotal ? [0, 1, 2].slice(0, st.cogsTotal).map(k => (SAVE.cogs[id] || 0) & (1 << k) ? '★' : '☆').join('') + (st.cogs & ~cogsWas ? ' new!' : '') : '—'}</b><span>Relic</span><b>${SAVE.relics[id] ? '🏺 ' + RustyPants.RELICS[id][0] : lv.room ? 'behind a secret door…' : '—'}</b>`) +
    (lv.par ? `<span>Medal</span><b>${medal ? medal[2] + ' ' + medal[0] : 'par ' + fmtT(lv.par)}</b>` : '');
  $('#endGears').textContent = `+${st.gears} ⚙`;
  const k = z.levels.indexOf(lv), nextLv = z.levels[k + 1];
  // beating a boss for the first time plays the chapter's ending
  const after = then => { if (lv.boss && first && z.outro && STORIES[z.outro]) playStory(z.outro, then); else then(); };
  $('#btnNext').textContent = nextLv ? 'Next ▶' : 'Hub ▶';
  $('#btnNext').onclick = () => { SFX.click(); after(() => nextLv ? startLevel(nextLv) : backToHub(z.door)); };
  $('#btnEndMap').onclick = () => { SFX.click(); after(() => backToHub(z.door)); };
  $('#btnRetry').onclick = () => { SFX.click(); startLevel(G.level); };
  setTimeout(() => $('#btnNext').focus(), 50);
}
$('#btnEndShop').onclick = () => { SFX.click(); openShop('end'); };

/* ---------------- settings ---------------- */
let settingsFrom = null;
function openSettings() { settingsFrom = $$('.screen.on').map(e => e.id)[0] || null; show('settings'); syncSettings(); $('#btnSettingsDone').focus(); }
function closeSettings() { saveGame(); if (settingsFrom) show(settingsFrom); else hideAll(); }
// cheats: a code box, and a switch for each cheat found so far
function enterCheat() {
  const box = $('#cheatCode'), code = box.value.toUpperCase().replace(/[^A-Z]/g, ''), k = Object.keys(CHEATS).find(q => CHEATS[q].code === code), msg = $('#cheatMsg');
  box.value = '';
  if (!k) { SFX.deny(); msg.textContent = code ? 'Nothing happens.' : ''; return; }
  const c = CHEATS[k]; SFX.buy();
  if (c.once) { SAVE.gears += 1000; syncWallet(); msg.textContent = `${c.name}: ${c.tip}`; }
  else { SAVE.cheats.known[k] = 1; SAVE.cheats.on[k] = 1; msg.textContent = `${c.name} is on. ${c.tip}` + (c.play ? ' (No best times while it is on.)' : ''); }
  saveGame(); syncCheats();
}
function syncCheats() {
  const box = $('#cheatList'); box.textContent = '';
  for (const k in CHEATS) {
    if (!SAVE.cheats.known[k]) continue;
    const c = CHEATS[k], row = document.createElement('label'); row.className = 'setrow';
    row.innerHTML = `<span>${c.name}<small>${c.tip}</small></span><input type="checkbox"${cheatOn(k) ? ' checked' : ''}>`;
    row.querySelector('input').onchange = e => { if (e.target.checked) SAVE.cheats.on[k] = 1; else delete SAVE.cheats.on[k]; saveGame(); };
    box.appendChild(row);
  }
}
$('#btnCheat').onclick = () => { auInit(); enterCheat(); };
$('#cheatCode').addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); enterCheat(); } e.stopPropagation(); });
$('#btnPhoto').onclick = () => { SFX.click(); startPhoto(); };
function syncSettings() {
  syncCheats(); syncControls(); $('#cheatMsg').textContent = '';
  $('#setVol').value = Math.round(PR().vol * 100); $('#setVolOut').textContent = Math.round(PR().vol * 100) + '%';
  $('#setMus').value = Math.round(PR().mvol * 100); $('#setMusOut').textContent = PR().mvol > 0 ? Math.round(PR().mvol * 100) + '%' : 'off';
  const rh = $('#rowHard'); if (rh) rh.style.display = SAVE.done.cgb ? '' : 'none';
  for (const el of $$('[data-pref]')) { const k = el.dataset.pref, v = PR()[k]; el.checked = el.dataset.val ? v === el.dataset.val : !!v; }
  for (const seg of $$('[data-seg]')) for (const b of $$('button', seg)) b.classList.toggle('on', PR()[seg.dataset.seg] === b.dataset.v);
}
$('#setVol').oninput = e => { PR().vol = e.target.value / 100; $('#setVolOut').textContent = e.target.value + '%'; setVolume(); };
$('#setMus').oninput = e => { PR().mvol = e.target.value / 100; $('#setMusOut').textContent = PR().mvol > 0 ? e.target.value + '%' : 'off'; setVolume(); music(); saveGame(); };
// Rust Mode (new game plus): offered once you have beaten the Ringmaster
{ const a = document.querySelector('[data-pref="assistMode"]'); if (a && !$('#rowHard')) a.closest('label').insertAdjacentHTML('afterend', '<label class="setrow" id="rowHard"><span>🔥 Rust Mode<small>For heroes who beat the Ringmaster: tougher foes, bosses with more health and faster attacks, one hit less for you. 50% more gears.</small></span><input type="checkbox" data-pref="hard"></label>'); }
for (const el of $$('[data-pref]')) el.onchange = () => { const k = el.dataset.pref; PR()[k] = el.dataset.val ? (el.checked ? el.dataset.val : el.dataset.off) : el.checked; applyPrefs(); };
for (const seg of $$('[data-seg]')) for (const b of $$('button', seg)) b.onclick = () => { PR()[seg.dataset.seg] = b.dataset.v; syncSettings(); applyPrefs(); SFX.click(); };
function applyPrefs() { resize(); music(); syncTouch(); document.body.classList.toggle('speedo', !!PR().speedo); $('#fps').hidden = !PR().fps; saveGame(); }
$('#btnSettings').onclick = () => { auInit(); SFX.click(); openSettings(); };
$('#btnSettings2').onclick = () => { SFX.click(); openSettings(); };
$('#btnSettingsDone').onclick = () => { SFX.click(); closeSettings(); };
