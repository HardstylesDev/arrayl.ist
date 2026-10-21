/* craft.wars: screens: map, level intro, results, workshop and settings.
   Every js/ file is a plain script sharing one top-level scope; index.html loads them in order. */
"use strict";
/* =====================================================================
   UI: screens, map, workshop, settings, input
   ===================================================================== */
const SCREENS = ['title', 'map', 'shop', 'intro', 'pause', 'end', 'settings', 'story', 'theater'];
let settingsBack = 'title', shopBack = 'title';
function show(id) {
  for (const s of SCREENS) $('#' + s).classList.toggle('on', s === id);
  const scr = $('#' + id); if (scr && !COARSE) { const f = scr.querySelector('[autofocus], .btn.mint:not(:disabled), button:not(:disabled)'); if (f) setTimeout(() => f.focus({ preventScroll: true }), 30); }
  syncCredits();
}
function hideAll() { for (const s of SCREENS) $('#' + s).classList.remove('on'); }
function syncCredits() { for (const el of $$('.credits')) el.textContent = `⚙ ${fmtN(SAVE.credits)}`; }
function starRow(n, big) { let h = ''; for (let i = 0; i < 3; i++) h += `<span class="st${i < n ? ' on' : ''}${big ? ' big' : ''}" aria-hidden="true">★</span>`; return `<span class="sr-only">${n} of 3 stars</span>` + h; }

// a picture of a level (or of your craft) drawn with the game's own renderer into a small canvas
function withView(w, h, fn) {
  const keep = { W, H, x: cam.x, y: cam.y, z: cam.z, bg };
  W = w; H = h;
  try { fn(); } finally { W = keep.W; H = keep.H; cam.x = keep.x; cam.y = keep.y; cam.z = keep.z; bg = keep.bg; }
}
const thumbCache = {};
function snapshot(key, w, h, draw) {
  const d = Math.min(window.devicePixelRatio || 1, 2);
  let src = thumbCache[key];
  if (!src) { src = document.createElement('canvas'); src.width = Math.round(w * d); src.height = Math.round(h * d); const c = src.getContext('2d'); c.scale(d, d); withView(w, h, () => draw(c)); thumbCache[key] = src; }
  const cv = document.createElement('canvas'); cv.width = src.width; cv.height = src.height; cv.getContext('2d').drawImage(src, 0, 0); cv.setAttribute('aria-hidden', 'true'); return cv;
}
function levelThumb(l, w, h) {
  return snapshot(`lv${l.id}:${SAVE.tier}:${!!SAVE.crew.gran}:${w}`, w, h, c => {
    const s = new Sim(l, opts()); buildBg(l.theme, l.id); bg.t = 3;
    const top = topOf(s), x0 = 1, x1 = actionRight(s) - 0.8;
    cam.z = Math.min(w / (x1 - x0 + 0.6), h / (top + 2.4)); cam.x = (x0 + x1) / 2 + 0.25; cam.y = (h / 2 - 0.7 * cam.z) / cam.z;
    drawScene(c, s, 3);
  });
}
function craftThumb(tier, w, h) {
  return snapshot(`craft${tier}:${w}`, w, h, c => {
    const s = new Sim({ plats: [], rounds: [], foes: [], width: 10, par: 1 }, { tier }); buildBg('tropic', 11); bg.t = 2;
    const top = [3.4, 3.4, 4.2, 4.6, 4.4, 5.8, 6.4][tier]; cam.z = Math.min(w / 10, h / (top + 1.6)); cam.x = 4.9; cam.y = (top - 0.9) / 2;
    drawScene(c, s, 2);
  });
}

/* ---------------- the map ---------------- */
const MENU = { justUnlocked: -1 };
const worldLevels = wi => LEVELS.map((l, i) => i).filter(i => LEVELS[i].world === wi);
// a chapter you haven't started yet keeps its secrets: its cutscene plays before you see any of it
const chapterIntroFor = i => { const l = LEVELS[i], w = WORLDS[l.world]; return w.intro && !SAVE.seen[w.intro] && worldLevels(l.world)[0] === i ? w.intro : null; };
const secretWorld = wi => wi > 0 && !!WORLDS[wi].intro && !SAVE.seen[WORLDS[wi].intro] && !worldLevels(wi).some(i => starsOf(i));
function toLevel(i) { const id = chapterIntroFor(i); if (id) playStory(id, () => { SAVE.seen[id] = true; saveGame(); openIntro(i); }); else openIntro(i); }
const currentStop = () => { for (let i = 0; i < LEVELS.length; i++) if (!starsOf(i)) return i; return LEVELS.length - 1; };
function openMap(focusI) {
  stopLevel(); G.mode = 'menu'; show('map');
  $('#mapStars').textContent = `★ ${totalStars()} / ${LEVELS.length * 3}`;
  const box = $('#worlds'); box.textContent = '';
  const next = currentStop();
  WORLDS.forEach((w, wi) => {
    const ids = worldLevels(wi), got = ids.reduce((a, i) => a + starsOf(i), 0), open = unlocked(ids[0]), secret = secretWorld(wi);
    const sec = document.createElement('section'); sec.className = 'world' + (open ? '' : ' locked') + ' th-' + (secret ? 'secret' : w.theme);
    sec.innerHTML = `<div class="whead"><span class="wno mono">WORLD ${wi + 1}</span><div><b>${secret ? '???' : w.name}</b><small>${secret ? (open ? 'A new chapter begins… tap the first battle to find out' : 'Finish the chapter before to find out') : w.sub}</small></div><em>★ ${got}/${ids.length * 3}</em></div>`;
    const row = document.createElement('div'); row.className = 'lvrow'; row.setAttribute('role', 'list');
    for (const i of ids) {
      const l = LEVELS[i], un = unlocked(i), st = starsOf(i), best = SAVE.best[l.id];
      const card = document.createElement('button');
      card.className = 'lcard' + (l.boss ? ' boss' : '') + (un ? '' : ' locked') + (i === next && un && !st ? ' next' : '') + (i === MENU.justUnlocked ? ' fresh' : '');
      card.dataset.i = i; card.setAttribute('role', 'listitem');
      card.setAttribute('aria-label', secret ? `Level ${i + 1}: a secret.` : `Level ${i + 1}: ${l.name}${l.boss ? ', boss' : ''}. ${un ? (st ? `${st} of 3 stars, best ${best} shots` : 'not won yet') : 'locked'}. Par ${l.par}.`);
      const pic = document.createElement('div'); pic.className = 'lpic' + (secret ? ' secret' : ''); if (secret) pic.innerHTML = '<span aria-hidden="true">?</span>'; else pic.appendChild(levelThumb(l, 240, 130)); card.appendChild(pic);
      card.insertAdjacentHTML('beforeend', `<span class="lno">${i + 1}</span>${l.boss ? '<span class="crown" aria-hidden="true">👑</span>' : ''}${un ? '' : '<span class="lock" aria-hidden="true">🔒</span>'}
        <span class="ltxt"><b>${secret ? '???' : l.name}</b><span class="lst">${[0, 1, 2].map(k => `<i class="${k < st ? 'on' : ''}">★</i>`).join('')}</span>
        <small class="mono">par ${l.par}${best ? ` · best ${best}` : ''}</small></span>`);
      card.onclick = () => { auInit(); if (!un) { SFX.deny(); card.classList.remove('shake'); void card.offsetWidth; card.classList.add('shake'); say('Locked. Win the level before it first.'); return; } SFX.click(); toLevel(i); };
      row.appendChild(card);
    }
    sec.appendChild(row); box.appendChild(sec);
  });
  MENU.justUnlocked = -1;
  const target = box.querySelector(focusI != null ? `[data-i="${focusI}"]` : '.lcard.next') || box.querySelector('.lcard:not(.locked)');
  if (target) { if (!COARSE) setTimeout(() => target.focus({ preventScroll: true }), 40); setTimeout(() => target.scrollIntoView({ block: 'center', behavior: calm() ? 'auto' : 'smooth' }), 60); }
}
$('#btnMapBack').onclick = () => { SFX.click(); G.mode = 'menu'; showTitle(); };
$('#btnMapShop').onclick = () => { SFX.click(); openShop('map'); };

/* ---------------- intro / pause / end ---------------- */
function openIntro(i) {
  G.introI = i;
  const l = LEVELS[i], best = SAVE.best[l.id];
  $('#introTitle').textContent = `${i + 1}. ${l.name}`;
  $('#introGoal').innerHTML = `Scrap all <b>${l.foes.length}</b> enemy bots. Knock them into the sea for an instant KO.`;
  const ros = $('#introFoes'); ros.textContent = '';
  for (const f of l.foes) { const d = BOTS[f.k], chip = document.createElement('div'); chip.className = 'foe' + (d.boss ? ' boss' : ''); chip.appendChild(botIcon(f.k, 54, f.look)); chip.insertAdjacentHTML('beforeend', `<b>${f.name || d.name}</b><small>${f.hp || d.hp} hp${f.volley > 1 ? ` · ${f.volley} shots a turn` : ''}</small>`); chip.title = d.tip || ''; ros.appendChild(chip); }
  if (l.waves && l.waves.length) ros.insertAdjacentHTML('beforeend', `<div class="foe"><span class="bigq" aria-hidden="true">❓</span><b>Backup</b><small>arrives when the boss is hurt</small></div>`);
  $('#introPar').innerHTML = `Par <b>${l.par}</b> shots · ${starRow(3)} at par or under, ${starRow(2)} within 2`;
  $('#introBest').innerHTML = best ? `Best: <b>${best}</b> shots ${starRow(SAVE.stars[l.id] || 0)}` : 'Not won yet';
  const cr = CRAFTS[SAVE.tier], ammo = PLAYER_WEAPONS.filter(w => w === 'ball' || SAVE.owned[w]).map(w => WEAPONS[w].name + (WEAPONS[w].per === Infinity ? '' : ` ×${WEAPONS[w].per + (SAVE.mods.locker ? 1 : 0)}`)).join(', ');
  $('#introLoad').textContent = `${cr.name} · ${ammo}`;
  // the first battle of a new chapter opens with its cutscene
  const intro = WORLDS[l.world].intro;
  $('#btnIntroPlay').onclick = () => { SFX.click(); if (intro && !SAVE.seen[intro] && worldLevels(l.world)[0] === i) playStory(intro, () => { SAVE.seen[intro] = true; saveGame(); play(i); }); else play(i); };
  $('#btnIntroBack').onclick = () => { SFX.click(); openMap(i); };
  $('#btnIntroShop').onclick = () => { SFX.click(); openShop('intro', i); };
  G.mode = 'menu'; show('intro');
}
function play(i) { auInit(); hideAll(); startLevel(i); }
function pauseGame() { if (G.mode !== 'play' || G.ended || G.paused) return; G.paused = true; G.aiming = false; G.press = null; show('pause'); }
function resumeGame() { G.paused = false; hideAll(); cvs.focus({ preventScroll: true }); }
$('#btnPause').onclick = () => { SFX.click(); pauseGame(); };
$('#btnResume').onclick = () => { SFX.click(); resumeGame(); };
$('#btnRestart').onclick = () => { SFX.click(); hideAll(); startLevel(G.idx); };
$('#btnRestart2').onclick = () => { SFX.click(); hideAll(); startLevel(G.idx); };
$('#btnQuit').onclick = () => { SFX.click(); G.paused = false; openMap(G.idx); };
$('#btnZoom').onclick = () => { SFX.click(); G.zoom = G.zoom ? 0 : 1; if (G.sim) G.frame = framing(G.level, G.sim); };
$('#btnSnd').onclick = () => { AU.on = !AU.on; SAVE.sound = AU.on; saveGame(); syncSound(); auInit(); soundscape(); if (AU.on) SFX.click(); };
function syncSound() { for (const b of $$('.sndbtn')) { b.textContent = AU.on ? '🔊' : '🔇'; b.setAttribute('aria-pressed', String(AU.on)); } }

// credits for a battle: a win pays its base, every scrapped bot pays, overboard pays extra, and beating par pays a lot.
// Replays pay half, and a loss still salvages half of the KO money.
function payout(sim, first) {
  const r = sim.result, l = sim.level, lines = [];
  if (r.win) {
    lines.push(['Battle won', 100 + 25 * l.world]);
    if (r.ko) lines.push([`${r.ko} bot${r.ko === 1 ? '' : 's'} scrapped`, r.ko * 20]);
    if (r.overboard) lines.push([`${r.overboard} overboard`, r.overboard * 30]);
    if (r.shots <= r.par) lines.push([r.shots < r.par ? `Under par (${r.shots} of ${r.par})` : `On par (${r.par})`, 150 + (r.par - r.shots) * 50]);
  } else if (r.ko) lines.push([`Salvage: ${r.ko} bot${r.ko === 1 ? '' : 's'} scrapped`, r.ko * 10]);
  // Kai counts the scrap: 20% more for everything above
  if (SAVE.crew.kai && SAVE.tier >= HIRES.kai.tier && lines.length) { const k = Math.round(lines.reduce((a, x) => a + x[1], 0) * 0.2 / 5) * 5; if (k > 0) lines.push(['Kai counts the scrap (+20%)', k]); }
  let total = lines.reduce((a, x) => a + x[1], 0);
  if (r.win && !first) { lines.push(['Replay: half pay', -Math.round(total / 2 / 5) * 5]); total += lines[lines.length - 1][1]; }
  return { lines, total };
}
function onEnd(sim) {
  const r = sim.result, l = sim.level, first = !SAVE.stars[l.id], prevStars = SAVE.stars[l.id] || 0, prevBest = SAVE.best[l.id] || 0;
  const pay = payout(sim, first);
  SAVE.credits += pay.total; SAVE.stats.earned += pay.total; SAVE.stats.ko += r.ko; SAVE.stats.overboard += r.overboard;
  let record = false;
  if (r.win) {
    SAVE.stats.wins++; SAVE.stars[l.id] = Math.max(prevStars, r.stars); record = !prevBest || r.shots < prevBest; SAVE.best[l.id] = prevBest ? Math.min(prevBest, r.shots) : r.shots;
    if (first && G.idx + 1 < LEVELS.length) MENU.justUnlocked = G.idx + 1;
    SFX.win(); confettiFx(cam.x - 4, 9, 60); confettiFx(cam.x + 6, 9, 50);
  } else SFX.lose();
  saveGame();
  $('#endTitle').textContent = r.win ? 'Victory!' : 'Sunk!'; $('#endTitle').className = r.win ? 'win' : 'lose';
  $('#endSub').textContent = r.win ? `${l.name} · ${r.shots} shot${r.shots === 1 ? '' : 's'}, par ${r.par}` : 'Your crew got scrapped. Upgrade in the Workshop and try again.';
  $('#endStars').innerHTML = r.win ? starRow(0, true) : '<span class="sad" aria-hidden="true">🛟</span>';
  $('#endRecord').style.display = r.win && record && prevBest ? '' : 'none';
  $('#endBreak').innerHTML = pay.lines.map(([k, v]) => `<div><span>${k}</span><b>${v >= 0 ? '+' : '−'}${fmtN(Math.abs(v))}</b></div>`).join('') || '<div><span>Nothing salvaged</span><b>0</b></div>';
  $('#endCredits').textContent = '+0 ⚙';
  const hasNext = r.win && G.idx < LEVELS.length - 1;
  $('#btnNext').style.display = hasNext ? '' : 'none';
  $('#btnNext').onclick = () => { SFX.click(); toLevel(G.idx + 1); };
  $('#btnRetry').onclick = () => { SFX.click(); hideAll(); startLevel(G.idx); };
  $('#btnMap').onclick = () => { SFX.click(); openMap(G.idx); };
  $('#btnEndShop').onclick = () => { SFX.click(); openShop('end'); };
  $('#btnEndShop').classList.toggle('glow', affordable());
  show('end');
  say(r.win ? `Victory with ${r.stars} star${r.stars === 1 ? '' : 's'}. ${r.shots} shots, par ${r.par}. Earned ${pay.total} credits.` : `Sunk. ${pay.total ? `Salvaged ${pay.total} credits.` : ''}`);
  const t0 = performance.now(), total = pay.total; let lastC = -1;
  (function count(now) { const k = Math.min(1, (now - t0) / 1100), v = Math.round(total * (1 - Math.pow(1 - k, 3))); $('#endCredits').textContent = `+${fmtN(v)} ⚙`; const step = Math.floor(v / 25); if (step !== lastC && v > 0 && k < 1) { lastC = step; if (step % 2 === 0) SFX.coin(step); } if (k < 1) requestAnimationFrame(count); else syncCredits(); })(t0);
  if (r.win) for (let i = 0; i < r.stars; i++) setTimeout(() => { const st = $$('#endStars .st')[i]; if (st) st.classList.add('on', 'pop'); SFX.star(i); }, 600 + i * 420);
}
// is there anything in the workshop you could buy right now?
const affordable = () => PLAYER_WEAPONS.some(w => w !== 'ball' && !SAVE.owned[w] && SAVE.credits >= WEAPONS[w].cost)
  || Object.entries(UPGRADES).some(([k, u]) => !SAVE.mods[k] && (!u.w || u.w === 'ball' || SAVE.owned[u.w]) && SAVE.credits >= u.cost)
  || Object.entries(HIRES).some(([k, h]) => !SAVE.crew[k] && SAVE.tier >= (h.tier || 0) && SAVE.credits >= h.cost)
  || (SAVE.tier < CRAFTS.length - 1 && SAVE.credits >= CRAFTS[SAVE.tier + 1].cost);

/* ---------------- the workshop ---------------- */
let shopArg = null;
function openShop(from, arg) { shopBack = from; shopArg = arg; G.mode = 'menu'; renderShop(); show('shop'); }
// one shop card: a picture, a name, what it does, and a buy button
function shopCard(box, o) {
  const card = document.createElement('div'); card.className = 'scard' + (o.owned ? ' owned' : '');
  const pic = document.createElement('div'); pic.className = 'spic' + (o.picClass ? ' ' + o.picClass : '');
  if (typeof o.pic === 'string') pic.textContent = o.pic; else pic.appendChild(o.pic);
  card.appendChild(pic);
  card.insertAdjacentHTML('beforeend', `<b>${o.name}</b><small>${o.tip}</small>${o.note ? `<em class="mono">${o.note}</em>` : ''}${o.req ? `<span class="req">${o.req}</span>` : ''}`);
  const btn = document.createElement('button'), can = !o.req && SAVE.credits >= o.cost;
  btn.className = 'btn ' + (o.owned ? 'done' : can ? 'mint' : ''); btn.disabled = o.owned || !!o.req;
  btn.textContent = o.free ? 'Free' : o.owned ? 'Owned ✓' : `Buy · ${fmtN(o.cost)} ⚙`;
  btn.onclick = () => o.onBuy ? o.onBuy(btn) : buy(o.apply, o.cost, o.name, btn);
  card.appendChild(btn); box.appendChild(card);
}
const MOD_PIC = { armor: '🛡️', launcher: '💨', locker: '🧰', bumpers: '🛟' };
function renderShop() {
  syncCredits();
  const wbox = $('#shopAmmo'); wbox.textContent = '';
  for (const w of PLAYER_WEAPONS) {
    const d = WEAPONS[w], owned = w === 'ball' || SAVE.owned[w];
    shopCard(wbox, { pic: shotIcon(w, 70), name: d.name, tip: d.tip, note: d.per === Infinity ? 'unlimited' : `${d.per + (SAVE.mods.locker ? 1 : 0)} per battle`, owned, free: w === 'ball', cost: d.cost, apply: () => { SAVE.owned[w] = true; } });
  }
  const mk = $('#shopMk'), mods = $('#shopMods'); mk.textContent = ''; mods.textContent = '';
  for (const [k, u] of Object.entries(UPGRADES)) {
    const needs = u.w && u.w !== 'ball' && !SAVE.owned[u.w] ? `Needs ${WEAPONS[u.w].name}s first` : '';
    shopCard(u.kind === 'ammo' ? mk : mods, { pic: u.w ? shotIcon(u.w, 70) : MOD_PIC[k] || '🔧', picClass: u.w ? 'mk' : 'emoji', name: u.name, tip: u.tip, owned: !!SAVE.mods[k], req: needs, cost: u.cost, apply: () => { SAVE.mods[k] = true; G.menuSim = null; } });
  }
  const crew = $('#shopCrew'); crew.textContent = '';
  for (const [k, h] of Object.entries(HIRES)) {
    shopCard(crew, { pic: botIcon(k, 80), name: h.name, tip: h.tip, owned: !!SAVE.crew[k], cost: h.cost, note: SAVE.crew[k] ? 'aboard' : '', req: !SAVE.crew[k] && h.tier && SAVE.tier < h.tier ? `Needs the ${CRAFTS[h.tier].name} first: no room on the raft!` : '',
      onBuy: () => {
        auInit(); SFX.click();
        const back = () => { G.mode = 'menu'; renderShop(); show('shop'); };
        if (SAVE.credits < h.cost) { playStory('poor_' + k, back); return; }
        SAVE.credits -= h.cost; SAVE.crew[k] = true; G.menuSim = null; for (const key in thumbCache) if (key.startsWith('lv')) delete thumbCache[key]; saveGame();
        say(`Hired ${h.name}. ${SAVE.credits} credits left.`); playStory('hire_' + k, back);
      } });
  }
  const cbox = $('#shopCraft'); cbox.textContent = '';
  CRAFTS.forEach((cr, i) => {
    const owned = SAVE.tier >= i, nextUp = i === SAVE.tier + 1, can = nextUp && SAVE.credits >= cr.cost;
    const card = document.createElement('div'); card.className = 'scard craft' + (owned ? ' owned' : '') + (SAVE.tier === i ? ' cur' : '');
    const pic = document.createElement('div'); pic.className = 'spic wide'; pic.appendChild(craftThumb(i, 220, 120)); card.appendChild(pic);
    card.insertAdjacentHTML('beforeend', `<span class="tierno mono">TIER ${i + 1}</span><b>${cr.name}</b><small>${cr.tip}</small>`);
    const btn = document.createElement('button'); btn.className = 'btn ' + (owned ? 'done' : can ? 'mint' : ''); btn.disabled = owned || !nextUp;
    btn.textContent = owned ? (SAVE.tier === i ? 'Sailing ✓' : 'Owned ✓') : nextUp ? `Upgrade · ${fmtN(cr.cost)} ⚙` : `Needs ${CRAFTS[i - 1].name}`;
    btn.onclick = () => {
      auInit(); SFX.click();
      const back = () => { G.mode = 'menu'; renderShop(); show('shop'); };
      if (SAVE.credits < cr.cost) { playStory('poor' + i, back); return; }
      SAVE.credits -= cr.cost; SAVE.tier = i; G.menuSim = null; saveGame(); say(`Bought ${cr.name}. ${SAVE.credits} credits left.`);
      playStory('up' + i, back);
    };
    card.appendChild(btn); cbox.appendChild(card);
  });
}
function buy(apply, cost, name, btn) {
  auInit();
  if (SAVE.credits < cost) { SFX.deny(); btn.classList.remove('shake'); void btn.offsetWidth; btn.classList.add('shake'); say(`Not enough credits. ${name} costs ${cost}, you have ${SAVE.credits}.`); return; }
  SAVE.credits -= cost; apply(); saveGame(); SFX.buy(); buzz(30);
  renderShop(); say(`Bought ${name}. ${SAVE.credits} credits left.`);
  const fl = $('#shopFlash'); fl.textContent = `${name}: yours!`; fl.classList.remove('on'); void fl.offsetWidth; fl.classList.add('on');
}
$('#btnShopBack').onclick = () => {
  SFX.click();
  if (shopBack === 'intro') openIntro(shopArg); else if (shopBack === 'map') openMap(); else if (shopBack === 'end') openMap(G.idx); else showTitle();
};

/* ---------------- settings ---------------- */
function openSettings(from) {
  settingsBack = from; const p = PR();
  $('#setVol').value = Math.round(p.vol * 100); $('#setVolOut').textContent = Math.round(p.vol * 100) + '%';
  for (const el of $$('#settings [data-pref]')) { const k = el.dataset.pref; if (el.type === 'checkbox') el.checked = el.dataset.val ? p[k] === el.dataset.val : !!p[k]; }
  syncQuality();
  show('settings');
}
function closeSettings() { saveGame(); applyPrefs(); if (settingsBack === 'pause') show('pause'); else showTitle(); }
function applyPrefs() { document.documentElement.classList.toggle('contrast', !!PR().contrast); document.documentElement.classList.toggle('calm', calm()); setVolume(); soundscape(); }
$('#setVol').oninput = e => { PR().vol = +e.target.value / 100; $('#setVolOut').textContent = e.target.value + '%'; setVolume(); };
$('#setVol').onchange = () => { auInit(); SFX.click(); saveGame(); };
for (const el of $$('#settings [data-pref]')) el.onchange = () => { const k = el.dataset.pref; PR()[k] = el.dataset.val ? (el.checked ? el.dataset.val : el.dataset.off) : el.checked; saveGame(); applyPrefs(); SFX.click(); };
$('#btnSettingsDone').onclick = () => { SFX.click(); closeSettings(); };
function syncQuality() {
  const p = PR(), f = F();
  for (const b of $$('#setQuality button')) { const on = b.dataset.q === p.quality; b.classList.toggle('on', on); b.setAttribute('aria-pressed', String(on)); }
  $('#setQualityNote').textContent = p.quality === 'auto' ? `Auto is using ${QLABEL[qName()]} right now. It lowers itself if the game runs slowly.` : p.quality === 'custom' ? 'Custom: set with the switches below.' : '';
  for (const b of $$('#gfx [data-gfx-seg] button')) { const k = b.parentNode.dataset.gfxSeg, v = k === 'parts' || k === 'fps' || k === 'bg' ? +b.dataset.v : b.dataset.v, on = f[k] === v; b.classList.toggle('on', on); b.setAttribute('aria-pressed', String(on)); }
  for (const el of $$('#gfx input[data-gfx]')) el.checked = !!f[el.dataset.gfx];
  $('#setShowFps').checked = !!p.showFps;
}
function gfxChanged() { saveGame(); syncQuality(); resize(); if (G.sim && G.mode === 'play') G.frame = framing(G.level, G.sim); FPS.low = 0; SFX.click(); }
for (const b of $$('#setQuality button')) b.onclick = () => { const p = PR(); p.quality = b.dataset.q; if (p.quality === 'auto') p.autoQ = ''; gfxChanged(); };
// touching any single switch turns the current preset into a custom set
function toCustom() { const p = PR(); if (p.quality !== 'custom') { p.gfx = Object.assign({}, F()); p.quality = 'custom'; } return p.gfx; }
for (const b of $$('#gfx [data-gfx-seg] button')) b.onclick = () => { const k = b.parentNode.dataset.gfxSeg; toCustom()[k] = k === 'parts' || k === 'fps' || k === 'bg' ? +b.dataset.v : b.dataset.v; gfxChanged(); };
for (const el of $$('#gfx input[data-gfx]')) el.onchange = () => { toCustom()[el.dataset.gfx] = el.checked; gfxChanged(); };
$('#setShowFps').onchange = e => { PR().showFps = e.target.checked; $('#fps').hidden = !e.target.checked; saveGame(); SFX.click(); };
$('#btnSettings').onclick = () => { auInit(); SFX.click(); openSettings('title'); };
$('#btnSettings2').onclick = () => { SFX.click(); openSettings('pause'); };

