/* rusty.pants extras: the Relic Museum, ghosts and medals, the boss rush, the daily climb, the level workshop, and co-op.
   Every js/ file is a plain script sharing one top-level scope; index.html loads them in order. */
"use strict";
const SIGN = (k, t) => k + '|' + (t || k);

/* ---------------- the Relic Museum ---------------- */
let museumFrom = 'hub';
function relicIcon(R, got, sz) {
  const c = document.createElement('canvas'), d = 2; c.width = c.height = sz * d; c.style.width = c.style.height = sz + 'px';
  const g = c.getContext('2d'); g.scale(d, d); g.translate(sz / 2, sz / 2); g.scale(sz / 64, sz / 64);
  drawRelic(g, R[2], R[3], 0);
  if (!got) { g.globalCompositeOperation = 'source-atop'; g.fillStyle = '#3a2e48'; g.fillRect(-40, -40, 80, 80); }
  return c;
}
function openMuseum(from) {
  if (from) museumFrom = from;
  G.mode = 'menu'; show('museum');
  const n = relicCount(); $('#musCount').textContent = `🏺 ${n} / ${RELIC_TOTAL}`;
  const box = $('#musList'); box.textContent = '';
  const gifts = document.createElement('div'); gifts.className = 'mgifts';
  for (const [need, k, id] of RustyPants.RELIC_GIFTS) {
    const d = LOOKS[k][id], got = n >= need, look = Object.assign({}, SAVE.look, { [k]: id });
    const el = document.createElement('div'); el.className = 'mgift' + (got ? ' got' : '');
    el.appendChild(lookIcon(k, look, 76, 64));
    el.insertAdjacentHTML('beforeend', `<b>${d.name}</b><small>${got ? 'in your wardrobe' : `at ${need} relics`}</small>`);
    gifts.appendChild(el);
  }
  box.appendChild(gifts);
  for (const z of ZONES) {
    const lvs = z.levels.filter(l => l.room); if (!lvs.length) continue;
    const sec = document.createElement('section'); sec.className = 'zone th-' + z.theme;
    sec.innerHTML = `<div class="zhead"><span class="zno mono">CHAPTER ${z.i + 1}</span><div><b>${z.name}</b></div><span class="pill">${lvs.filter(l => SAVE.relics[l.id]).length} / ${lvs.length}</span></div><div class="mgrid"></div>`;
    const grid = sec.querySelector('.mgrid');
    for (const lv of lvs) {
      const R = RustyPants.RELICS[lv.id], got = !!SAVE.relics[lv.id];
      const c = document.createElement('div'); c.className = 'mcard' + (got ? ' got' : '');
      c.appendChild(relicIcon(R, got, 84));
      c.insertAdjacentHTML('beforeend', `<b>${got ? R[0] : '? ? ?'}</b><small>${got ? R[1] : `Somewhere inside the rock of ${z.i + 1}-${lv.n} ${lv.name}.`}</small>`);
      grid.appendChild(c);
    }
    box.appendChild(sec);
  }
  setTimeout(() => $('#btnMuseumBack').focus(), 30);
}
$('#btnMuseumBack').onclick = () => { SFX.click(); if (museumFrom === 'hub') backToHub(); else showTitle(); };

/* ---------------- ghosts and medals ----------------
   Your best run of each level is kept (30 samples a second, as deltas) and plays back as a see-through robot.
   Medals: gold for the par time (how long the level bot takes, tools/par.js), silver and bronze a bit slower. */
const GHOST_KEY = 'arrayl.ist:rustypants:ghosts:v1';
const GH = { rec: null, play: null, n: 0 };
function ghostStore() { try { return JSON.parse(localStorage.getItem(GHOST_KEY) || '{}') || {}; } catch (e) { return {}; } }
function ghostStart(lv) {
  GH.rec = { id: lv.id, pts: [], n: 0 }; GH.play = null;
  if (!PR().ghost || !lv.id) return;
  const g = ghostStore()[lv.id]; if (!g) return;
  GH.play = ghostDecode(g);
}
function ghostDecode(g) {
  try {
    const bin = atob(g.d), a = new Int16Array(bin.length / 2); for (let i = 0; i < a.length; i++) a[i] = (bin.charCodeAt(i * 2) | (bin.charCodeAt(i * 2 + 1) << 8)) << 16 >> 16;
    const pts = []; let x = 0, y = 0; for (let i = 0; i + 1 < a.length; i += 2) { x += a[i]; y += a[i + 1]; pts.push(x, y); }
    return { pts, t: g.t };
  } catch (e) { return null; }
}
// one sample per 4 sim steps (30 a second)
function ghostTick(s) { const R = GH.rec; if (!R || s.state !== 'play') return; if (R.n++ % 4 === 0) R.pts.push(Math.round(s.P.x), Math.round(s.P.y)); }
function ghostSave(lv, time) {
  const R = GH.rec; if (!R || R.id !== lv.id || R.pts.length < 4) return;
  const a = new Int16Array(R.pts.length); let px = 0, py = 0;
  for (let i = 0; i < R.pts.length; i += 2) { a[i] = clamp(R.pts[i] - px, -32767, 32767); a[i + 1] = clamp(R.pts[i + 1] - py, -32767, 32767); px += a[i]; py += a[i + 1]; }
  let bin = ''; for (let i = 0; i < a.length; i++) bin += String.fromCharCode(a[i] & 255, (a[i] >> 8) & 255);
  const all = ghostStore(); all[lv.id] = { t: time, d: btoa(bin) };
  try { localStorage.setItem(GHOST_KEY, JSON.stringify(all)); } catch (e) { /* full: no ghost */ }
}
function drawGhost(s, t) {
  const g = GH.play; if (!g || !PR().ghost || G.parent) return;
  const k = s.stats.time * 30, i = Math.min(Math.floor(k), g.pts.length / 2 - 1), u = Math.min(1, k - i), j = Math.min(i + 1, g.pts.length / 2 - 1);
  const x = g.pts[i * 2] + (g.pts[j * 2] - g.pts[i * 2]) * u, y = g.pts[i * 2 + 1] + (g.pts[j * 2 + 1] - g.pts[i * 2 + 1]) * u;
  if (x < view.x0 - 80 || x > view.x1 + 80) return;
  const f = g.pts[j * 2] >= g.pts[i * 2] ? 1 : -1;
  ctx.save(); ctx.globalAlpha = 0.38; ctx.translate(x, y); ctx.scale(f * VIS, VIS);
  ctx.strokeStyle = '#49f0ff'; ctx.fillStyle = 'rgba(73,240,255,.35)'; ctx.lineWidth = 4; ctx.lineCap = 'round';
  const run = Math.sin(t * 14) * 0.6;
  ctx.beginPath(); ctx.moveTo(0, 4); ctx.lineTo(Math.sin(run) * 12, 18); ctx.moveTo(0, 4); ctx.lineTo(-Math.sin(run) * 12, 18); ctx.stroke();
  ctx.beginPath(); ctx.ellipse(0, -6, 9, 13, 0, 0, TAU); ctx.fill(); ctx.stroke();
  ctx.beginPath(); ctx.arc(2, -30, 12.5, 0, TAU); ctx.fill(); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(-6, -41); ctx.quadraticCurveTo(-16, -50, -22, -38); ctx.stroke();
  ctx.restore();
  ctx.save(); ctx.globalAlpha = 0.6; ctx.font = '400 13px "Lilita One", sans-serif'; ctx.textAlign = 'center'; ctx.fillStyle = '#49f0ff'; ctx.fillText('BEST ' + fmtT(g.t), x, y - 62); ctx.restore();
}
const MEDALS = [['gold', 1, '🥇'], ['silver', 1.3, '🥈'], ['bronze', 1.75, '🥉']];
function medalFor(lv, time) { const par = lv.par; if (!par) return null; for (const m of MEDALS) if (time <= par * m[1]) return m; return null; }
function medalLine(lv) { if (!lv.par) return ''; return MEDALS.map(m => `${m[2]} ${fmtT(lv.par * m[1])}`).join('  '); }

/* ---------------- a shared end screen (boss rush, daily, workshop) ---------------- */
function endScreen(o) {
  G.mode = 'end'; show('end');
  $('#endTitle').textContent = o.title; $('#endSub').textContent = o.sub || '';
  $('#endRecord').classList.toggle('on', !!o.record); $('#endStats').innerHTML = o.stats || ''; $('#endGears').textContent = o.gears ? `+${o.gears} ⚙` : '';
  $('#btnNext').textContent = o.nextLabel || 'Hub ▶';
  $('#btnNext').onclick = () => { SFX.click(); (o.next || (() => backToHub()))(); };
  $('#btnEndMap').onclick = () => { SFX.click(); backToHub(o.door); };
  $('#btnRetry').onclick = () => { SFX.click(); o.retry(); };
  setTimeout(() => $('#btnNext').focus(), 50);
}
function payGears(st) { if (st.hard) st.gears = Math.round(st.gears * 1.5); SAVE.gears += st.gears; SAVE.stats.gears += st.gears; SAVE.stats.kills += st.kills; SAVE.stats.runs++; saveGame(); }

/* ---------------- the boss rush: every boss you have beaten, back to back ---------------- */
const rushList = () => LEVELS.filter(l => l.boss && (lvDone(l) || cheatOn('open')));
function startRush() {
  const list = rushList();
  if (list.length < 2) { backToHub('rush'); hint('Beat two bosses first: the rush runs every boss you have beaten.', 3.5); return; }
  G.rush = { list, i: 0, time: 0, deaths: 0, gears: 0 };
  startLevel(list[0], true); rushHud();
}
function rushHud() { const R = G.rush; $('#hudLevel').textContent = `BOSS RUSH ${R.i + 1}/${R.list.length} · ${R.list[R.i].name}`; hint(`Boss ${R.i + 1} of ${R.list.length}: ${R.list[R.i].name}` + (R.i ? `  ·  ⏱ ${fmtT(R.time)} so far` : ''), 2.5); }
function rushNext() {
  const R = G.rush, s = G.sim; if (!s.stats.hits) { R.clean = (R.clean || 0) + 1; if (!cheating()) SAVE.nohit[R.list[R.i].id] = true; } R.time += s.stats.time; R.deaths += s.stats.deaths; R.gears += s.stats.gears; payGears(s.stats);
  const hp = s.P.hp; R.i++;
  if (R.i < R.list.length) { startLevel(R.list[R.i], true); G.sim.P.hp = Math.min(G.sim.P.maxHp, hp + 1); rushHud(); syncHud(true); return; }
  const full = R.list.length === LEVELS.filter(l => l.boss).length, prev = SAVE.rush, cheat = cheating();
  const better = !cheat && (!prev || R.list.length > prev.n || (R.list.length === prev.n && R.time < prev.time));
  if (better) SAVE.rush = { time: R.time, n: R.list.length, deaths: R.deaths }; saveGame();
  G.rush = null;
  endScreen({ title: full ? 'Every boss is scrap!' : 'Boss rush done!', sub: `${R.list.length} bosses${cheat ? ' · cheats on: no record' : ''}`, record: better && !!prev,
    stats: `<span>Time</span><b class="${better ? 'new' : ''}">${fmtT(R.time)}</b><span>Scrapped</span><b>${R.deaths} time${R.deaths === 1 ? '' : 's'}</b><span>Without a scratch</span><b>🛡 ${R.clean || 0} / ${R.list.length}</b>` + (prev ? `<span>Best</span><b>${fmtT(SAVE.rush.time)} (${SAVE.rush.n})</b>` : ''),
    gears: R.gears, door: 'rush', retry: startRush });
}

/* ---------------- the daily climb: one level a day, the same for everyone, stitched from pieces by the date ---------------- */
const dayKey = d => { d = d || new Date(); return d.getFullYear() * 10000 + (d.getMonth() + 1) * 100 + d.getDate(); };
const DAILY_THEMES = ['meadow', 'yard', 'factory', 'lab', 'autumn', 'winter', 'harbor', 'sky', 'cave', 'desert', 'city', 'mine', 'forest', 'castle', 'magma', 'temple', 'blossom', 'abyss', 'manor', 'carnival', 'nightdesert'];
function dailyLevel(day) {
  const rnd = RustyPants.mulberry(day * 7919 + 1), theme = DAILY_THEMES[day % DAILY_THEMES.length], P = RustyPants.pieces;
  const zi = Math.max(0, ZONES.findIndex(z => z.theme === theme)), chain = { chain: ['yard', 'factory', 'lab', 'city', 'cave', 'mine', 'castle', 'magma'].includes(theme) };
  const pick = a => a[(rnd() * a.length) | 0];
  const POOL = [
    b => P.chimney(b, 230, 380 + ((rnd() * 4) | 0) * 60, { g: 2 }),
    b => P.ledges(b, 360 + ((rnd() * 4) | 0) * 60, { g: true }),
    b => P.roofs(b, [[200, -60, 240], [220, -80, 220], [200, 60, 260]], { g: 2 }),
    b => P.springUp(b, 380),
    (b, k) => P.leverGate(b, k),
    (b, k) => P.timedClimb(b, k, 440),
    (b, k) => P.flipTower(b, k, 2 + ((rnd() * 2) | 0)),
    (b, k) => P.targetBridge(b, k, 700),
    (b, k) => P.twoLevers(b, k, k + 'b'),
    (b, k) => P.liftLever(b, k, 420),
    b => P.elevator(b, 440),
    b => P.ferry(b, 700),
    b => P.crumbleRun(b, 3 + ((rnd() * 2) | 0)),
    b => P.ropeGap(b, 1 + ((rnd() * 3) | 0), chain),
    b => P.ropeClimb(b, 480, chain),
    b => P.hookDip(b), b => P.dashDip(b),
    (b, k) => P.floodPit(b, k, 400, 400),
    b => { b.flat(200); b.pool(500, 220).gearArc(5, -480, -60, 460, 50); b.flat(160); },
    b => { b.flat(300, { g: 2 }); b.pipe(380, { g: 4, gh: 22 }); b.flat(200); },
  ];
  const FOES = [b => b.beetle(-150, 120), b => b.drone(-120, -280), b => b.hopper(-120), b => b.swooper(-120, -260), b => b.turret(-100)];
  return { id: 'daily-' + day, name: 'Daily Climb', theme, zone: zi, i: 0, n: 0, daily: day, tip: '',
    build() {
      const b = new RustyPants.Builder(); b.spawn(150);
      b.flat(400, { g: 3 }).sign(-150, -200, SIGN('The Daily Climb: a new level every day. Beat your best time!'));
      const n = 8; let last = -1;
      for (let i = 0; i < n; i++) {
        let j; do j = (rnd() * POOL.length) | 0; while (j === last); last = j;
        POOL[j](b, 'd' + i); b.flat(260, { g: 2 }); if (rnd() < 0.6) pick(FOES)(b);
        if (i === 3) { b.flat(200); P.perch(b); b.flat(420, { g: 2 }); }
      }
      b.flat(300, { g: 3 }); b.door(160); b.flat(400);
      return b.finish();
    } };
}
/* racing a friend: after a daily climb, copy a race code (the day, your time and your ghost) and send it. They paste it
   at the Race a Friend door and race your ghost on the same day's climb. */
function raceCode(day) { const g = ghostStore()[dailyLevel(day).id], t = SAVE.daily[day]; return g && t ? `RUSTY.${day}.${Math.round(t * 100)}.${g.d}` : null; }
function copyRace(day) {
  const code = raceCode(day); if (!code) return;
  const done = () => { SFX.buy(); hint('Race code copied! Send it to a friend: they paste it at the Race a Friend door.', 4); };
  try { navigator.clipboard.writeText(code).then(done, () => window.prompt('Copy this race code:', code)); } catch (e) { window.prompt('Copy this race code:', code); }
}
function startRace() {
  const code = (window.prompt('Paste a race code from a friend (it is for today’s Daily Climb):') || '').trim(), m = code.match(/^RUSTY\.(\d+)\.(\d+)\.([A-Za-z0-9+/=]+)$/);
  if (!m) { if (code) { SFX.deny(); hint('That is not a race code. It starts with RUSTY.', 3); } return; }
  const day = +m[1], t = +m[2] / 100; if (day !== dayKey()) { SFX.deny(); hint(`That race was for ${fmtDay(day)}: race codes only work on their own day.`, 4); return; }
  startDaily(); const g = ghostDecode({ d: m[3], t }); if (g) GH.play = g; G.race = { t };
  hint(`Race on! Their time: ${fmtT(t)}. The see-through robot is them.`, 4);
}
function startDaily() { const day = dayKey(); startLevel(dailyLevel(day)); $('#hudLevel').textContent = `Daily Climb · ${fmtDay(day)}`; const b = SAVE.daily[day]; hint(b ? `Today's best: ${fmtT(b)}` : 'The Daily Climb: a new level every day.', 3); }
const fmtDay = d => `${d % 100} ${['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'][((d / 100) | 0) % 100 - 1]}`;
// how many days in a row, up to today, have a finished daily
function dailyStreak() { let n = 0; const d = new Date(); for (;;) { if (!SAVE.daily[dayKey(d)]) break; n++; d.setDate(d.getDate() - 1); } return n; }
function dailyEnd() {
  const race = G.race; G.race = null;
  const s = G.sim, lv = G.level, st = s.stats, day = lv.daily, cheat = cheating(), prev = SAVE.daily[day], better = !cheat && (!prev || st.time < prev);
  if (better) { SAVE.daily[day] = st.time; ghostSave(lv, st.time); }
  // keep a month of days
  for (const k of Object.keys(SAVE.daily)) if (+k < day - 100) delete SAVE.daily[k];
  payGears(st);
  endScreen({ title: 'Daily Climb done!', sub: `${fmtDay(day)}${cheat ? ' · cheats on: no best time' : ''} · streak: ${dailyStreak()} day${dailyStreak() === 1 ? '' : 's'}`, record: better && !!prev,
    stats: `<span>Time</span><b class="${better && prev ? 'new' : ''}">${fmtT(st.time)}</b><span>Today's best</span><b>${fmtT(SAVE.daily[day] || st.time)}</b><span>Gears</span><b>${st.gears} / ${st.gearsTotal}</b>` +
      (race ? `<span>vs your friend</span><b class="${st.time < race.t ? 'new' : ''}">${st.time < race.t ? '🏁 won by ' + fmtT(race.t - st.time) : 'lost by ' + fmtT(st.time - race.t)}</b>` : '') +
      (raceCode(day) && !cheat ? `<span>Race a friend</span><b><button class="btn mint" id="btnRaceCode">📋 Copy race code</button></b>` : ''),
    gears: st.gears, door: 'daily', retry: startDaily });
  setTimeout(() => { const b = document.getElementById('btnRaceCode'); if (b) b.onclick = () => copyRace(day); }, 50);
}

/* ---------------- the Workshop: make a level from a few lines of text, play it, share it as a code ----------------
   One command per line: a name and some numbers. "theme winter" and "name My Level" set those. The start and the exit
   door are added for you. Anything it does not understand is skipped (and listed). */
const cl = (v, a, b, d) => { v = +v; return Number.isFinite(v) ? clamp(v, a, b) : d; };
const ED = {
  // ground
  flat:      ['flat 400 [gears]', 'flat ground', (b, a) => b.flat(cl(a[0], 40, 4000, 400), { g: cl(a[1], 0, 30, 0) })],
  up:        ['up 120', 'a step up', (b, a) => b.cliff(-cl(a[0], 20, 900, 120))],
  down:      ['down 120', 'a drop down', (b, a) => b.cliff(cl(a[0], 20, 900, 120))],
  gap:       ['gap 240 [rise]', 'a pit to jump', (b, a) => b.gap(cl(a[0], 60, 1200, 240), -cl(a[1], -400, 400, 0))],
  slope:     ['slope 600 200', 'a slope (down is +)', (b, a) => b.slope(cl(a[0], 100, 3000, 600), cl(a[1], -1200, 1200, 200), { g: 3 })],
  hill:      ['hill 700 110', 'a rounded hill', (b, a) => b.hill(cl(a[0], 200, 3000, 700), cl(a[1], 30, 500, 110), { g: 4 })],
  ice:       ['ice 400', 'slippery ice', (b, a) => b.ice(cl(a[0], 60, 3000, 400))],
  pipe:      ['pipe 380', 'a pipe to slide through', (b, a) => b.pipe(cl(a[0], 160, 1200, 380), { g: 4, gh: 22 })],
  pool:      ['pool 500 220', 'water to swim', (b, a) => b.pool(cl(a[0], 120, 2000, 500), cl(a[1], 60, 600, 220))],
  slag:      ['slag 300', 'molten slag (ouch)', (b, a) => b.molten(cl(a[0], 60, 1200, 300), 0)],
  // parkour
  chimney:   ['chimney 400', 'a wall-jump shaft', (b, a) => RustyPants.pieces.chimney(b, 230, cl(a[0], 160, 1400, 400))],
  ledges:    ['ledges 480', 'girders up a cliff', (b, a) => RustyPants.pieces.ledges(b, cl(a[0], 200, 1400, 480), { g: true })],
  steps:     ['steps 3', 'steps up', (b, a) => RustyPants.pieces.stepsUp(b, cl(a[0], 1, 10, 3) | 0, 110, 220, { g: 2 })],
  springup:  ['springup 400', 'a bounce pad up a cliff', (b, a) => RustyPants.pieces.springUp(b, cl(a[0], 100, 700, 400))],
  platform:  ['platform 80 130 160', 'a girder: across, up, wide', (b, a) => b.platform(cl(a[0], -800, 800, 80), -cl(a[1], 0, 1000, 130), cl(a[2], 40, 800, 160))],
  spring:    ['spring 1400', 'a bounce pad', (b, a) => b.spring(-60, cl(a[0], 700, 2400, 1400))],
  crumble:   ['crumble 3', 'girders that fall', (b, a) => RustyPants.pieces.crumbleRun(b, cl(a[0], 1, 8, 3) | 0)],
  elevator:  ['elevator 440', 'a lift up a cliff', (b, a) => RustyPants.pieces.elevator(b, cl(a[0], 120, 1200, 440))],
  ferry:     ['ferry 700', 'a platform over a pit', (b, a) => RustyPants.pieces.ferry(b, cl(a[0], 300, 1600, 700))],
  // swinging
  ropes:     ['ropes 2', 'ropes over a pit', (b, a) => RustyPants.pieces.ropeGap(b, cl(a[0], 1, 6, 2) | 0)],
  chains:    ['chains 2', 'chains over a pit', (b, a) => RustyPants.pieces.ropeGap(b, cl(a[0], 1, 6, 2) | 0, { chain: true })],
  ropeclimb: ['ropeclimb 500', 'a rope up a cliff', (b, a) => RustyPants.pieces.ropeClimb(b, cl(a[0], 200, 900, 500))],
  hookdip:   ['hookdip', 'a grapple swing (optional)', b => RustyPants.pieces.hookDip(b)],
  dashdip:   ['dashdip', 'a dash crossing (optional)', b => RustyPants.pieces.dashDip(b)],
  // puzzles (switch ids are made up for you)
  levergate: ['levergate', 'a lever and its shutter', (b, a, k) => RustyPants.pieces.leverGate(b, k)],
  timed:     ['timed 440', 'a race up a shaft', (b, a, k) => RustyPants.pieces.timedClimb(b, k, cl(a[0], 200, 1000, 440))],
  tower:     ['tower 3', 'a flip tower', (b, a, k) => RustyPants.pieces.flipTower(b, k, cl(a[0], 2, 6, 3) | 0)],
  bridge:    ['bridge 720', 'a target to shoot', (b, a, k) => RustyPants.pieces.targetBridge(b, k, cl(a[0], 400, 1200, 720))],
  twolevers: ['twolevers', 'a shutter with two levers', (b, a, k) => RustyPants.pieces.twoLevers(b, k, k + 'b')],
  lift:      ['lift 420', 'a dead lift to power up', (b, a, k) => RustyPants.pieces.liftLever(b, k, cl(a[0], 200, 900, 420))],
  key:       ['key', 'a key and its locked door', (b, a, k) => RustyPants.pieces.keyHunt(b, k)],
  combo:     ['combo', 'a combination lock', (b, a, k) => RustyPants.pieces.comboRoom(b, k, ['●', '■', '▲'])],
  flood:     ['flood 400', 'a pit that floods', (b, a, k) => RustyPants.pieces.floodPit(b, k, 400, cl(a[0], 200, 700, 400))],
  lanterns:  ['lanterns', 'light every lantern', (b, a, k) => RustyPants.pieces.beaconRoom(b, k)],
  gust:      ['gust 700', 'a gap with a tailwind', (b, a) => RustyPants.pieces.gustGap(b, cl(a[0], 400, 1000, 700))],
  // things
  gears:     ['gears 5', 'an arc of gears', (b, a) => b.gearArc(cl(a[0], 1, 20, 5) | 0, 0, -90, 300, 60)],
  checkpoint: ['checkpoint', 'a checkpoint', b => b.cp(-40)],
  blueprint: ['blueprint', 'a blueprint on a perch', b => RustyPants.pieces.perch(b)],
  beetle:    ['beetle', 'a Scrap Beetle', b => b.beetle(-120, 120)],
  drone:     ['drone', 'a Laser Drone', b => b.drone(-120, -280)],
  hopper:    ['hopper', 'a Hopper', b => b.hopper(-120)],
  swooper:   ['swooper', 'a Swooper', b => b.swooper(-120, -260)],
  turret:    ['turret', 'a turret', b => b.turret(-100)],
  roller:    ['roller', 'a spiked Roller', b => b.roller(-150, 160)],
  mech:      ['mech', 'a mech and its gate', b => RustyPants.pieces.arena(b, 900)],
  trooper:   ['trooper gun', 'a Scrap Trooper (gun, shield, rifle or brute)', (b, a) => b.trooper(-150, a[0] || 'gun', 140)],
  sign:      ['sign Hello there!', 'a sign', (b, a) => b.sign(-60, -190, a.join(' ').slice(0, 120) || '…')],
};
const ED_GROUPS = [['Ground', ['flat', 'up', 'down', 'gap', 'slope', 'hill', 'ice', 'pipe', 'pool', 'slag']], ['Parkour', ['chimney', 'ledges', 'steps', 'springup', 'platform', 'spring', 'crumble', 'elevator', 'ferry']],
  ['Swinging', ['ropes', 'chains', 'ropeclimb', 'hookdip', 'dashdip']], ['Puzzles', ['levergate', 'timed', 'tower', 'bridge', 'twolevers', 'lift', 'key', 'combo', 'flood', 'lanterns', 'gust']],
  ['Things', ['gears', 'checkpoint', 'blueprint', 'beetle', 'drone', 'hopper', 'swooper', 'turret', 'roller', 'mech', 'trooper', 'sign']]];
const ED_SAMPLE = `name My First Level
theme meadow
flat 400 3
gap 240
flat 300 2
steps 3
ropes 2
flat 200
tower 3
beetle
flat 300 3
chimney 420
flat 200
bridge 720
gears 6
flat 300`;
function parseLevel(text) {
  const lines = String(text || '').split(/\r?\n/), cmds = [], errs = []; let name = 'My Level', theme = 'meadow';
  lines.forEach((ln, i) => {
    const t = ln.trim(); if (!t || t.startsWith('#') || t.startsWith('//')) return;
    const [w, ...rest] = t.split(/\s+/), k = w.toLowerCase();
    if (k === 'name') { name = rest.join(' ').slice(0, 40) || name; return; }
    if (k === 'theme') { if (THEMES[rest[0]] && DAILY_THEMES.includes(rest[0])) theme = rest[0]; else errs.push(`line ${i + 1}: no theme "${rest[0] || ''}"`); return; }
    if (!ED[k]) { errs.push(`line ${i + 1}: what is "${w}"?`); return; }
    if (cmds.length >= 200) { if (cmds.length === 200) errs.push('only the first 200 lines are used'); return; }
    cmds.push([k, rest]);
  });
  return { name, theme, cmds, errs };
}
function customLevel(text) {
  const p = parseLevel(text), zi = Math.max(0, ZONES.findIndex(z => z.theme === p.theme));
  const lv = { id: 'custom', name: p.name, theme: p.theme, zone: zi, i: 0, n: 0, custom: true, text, tip: '',
    build() {
      const b = new RustyPants.Builder(); b.spawn(150); b.flat(300);
      p.cmds.forEach(([k, a], i) => { try { ED[k][2](b, a, 'e' + i); } catch (e) { p.errs.push(`${k}: ${e.message}`); } });
      b.flat(300); b.door(150); b.flat(400);
      return b.finish();
    } };
  return { lv, errs: p.errs };
}
// share codes: RP1. + the text, base64url
const toCode = t => 'RP1.' + btoa(unescape(encodeURIComponent(t))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
function fromCode(c) { c = String(c || '').trim(); const m = c.match(/RP1\.([A-Za-z0-9_-]+)/); if (!m) return null; try { return decodeURIComponent(escape(atob(m[1].replace(/-/g, '+').replace(/_/g, '/')))); } catch (e) { return null; } }
let edFrom = 'hub', edLast = null;
function openEditor(from, text) {
  if (from) edFrom = from;
  G.mode = 'menu'; show('editor');
  const ta = $('#edText'); if (text !== undefined) ta.value = text; else if (!ta.value) ta.value = edLast || ED_SAMPLE;
  const pal = $('#edPal'); if (!pal.childElementCount) for (const [gname, list] of ED_GROUPS) {
    const h = document.createElement('b'); h.textContent = gname; pal.appendChild(h);
    for (const k of list) { const btn = document.createElement('button'); btn.type = 'button'; btn.textContent = k; btn.title = ED[k][1] + ' · ' + ED[k][0]; btn.onclick = () => { edInsert(ED[k][0]); }; pal.appendChild(btn); }
  }
  edMine(); edPreview();
  setTimeout(() => ta.focus({ preventScroll: true }), 30);
}
function edInsert(line) {
  const ta = $('#edText'), v = ta.value, at = ta.selectionEnd ?? v.length, eol = v.indexOf('\n', at), pos = eol < 0 ? v.length : eol;
  ta.value = v.slice(0, pos) + (v && !v.endsWith('\n') || pos < v.length ? '\n' : '') + line + v.slice(pos);
  const c = pos + line.length + 1; ta.setSelectionRange(c, c); ta.focus(); SFX.click(); edPreview();
}
// a little map of the level: ground, girders, items
function edPreview() {
  const ta = $('#edText'), cv = $('#edMap'), out = $('#edErr'); edLast = ta.value;
  let L, errs;
  try { const c = customLevel(ta.value); errs = c.errs; L = c.lv.build(); } catch (e) { out.textContent = 'Could not build that: ' + e.message; return null; }
  out.textContent = errs.length ? errs.slice(0, 4).join(' · ') : `✓ ${L.chains.length} pieces of ground, ${L.items.filter(i => i.k === 'gear').length} gears, ${L.foes.length} foes`;
  const W2 = cv.clientWidth || 600, H2 = cv.clientHeight || 160, d = 2; cv.width = W2 * d; cv.height = H2 * d;
  const g = cv.getContext('2d'); g.scale(d, d); g.fillStyle = '#1c1226'; g.fillRect(0, 0, W2, H2);
  const B = L.bounds, y0 = B.y0 + 500, y1 = L.bottom - 700, bw = B.x1 - B.x0, bh = Math.max(300, y1 - y0 + 60), k = Math.min((W2 - 20) / bw, (H2 - 20) / bh);
  g.save(); g.translate(10 - B.x0 * k, H2 - 10 - (y1 + 30) * k); g.scale(k, k);
  g.lineJoin = 'round'; g.lineCap = 'round';
  for (const c of L.chains) { g.strokeStyle = c.kind === 'ground' ? '#2ee6a6' : c.gate ? '#ff5fa2' : '#ffd23f'; g.lineWidth = Math.max(2, 3 / k); g.beginPath(); c.pts.forEach((p, i) => i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1])); g.stroke(); }
  for (const it of L.items) { g.fillStyle = it.k === 'gear' ? '#ffd23f' : it.k === 'door' ? '#49f0ff' : it.k === 'cp' ? '#a6ff3a' : '#ff9a3c'; g.beginPath(); g.arc(it.x, it.y - 10, Math.max(2.5, 4 / k), 0, TAU); g.fill(); }
  for (const f of L.foes) { g.fillStyle = '#ff4a4a'; g.beginPath(); g.arc(f.x, f.y, Math.max(3, 5 / k), 0, TAU); g.fill(); }
  for (const r of L.ropes || []) { g.strokeStyle = '#c89a6a'; g.lineWidth = Math.max(1.5, 2 / k); g.beginPath(); g.moveTo(r.x, r.y); g.lineTo(r.x, r.y + r.len); g.stroke(); }
  g.fillStyle = '#ffffff'; g.beginPath(); g.arc(L.start.x, L.start.y - 20, Math.max(4, 6 / k), 0, TAU); g.fill();
  g.restore();
  return L;
}
function edPlay() { const ta = $('#edText'); edLast = ta.value; const c = customLevel(ta.value); try { c.lv.build(); } catch (e) { SFX.deny(); return; } c.lv.geo = null; startLevel(c.lv); $('#hudLevel').textContent = `Workshop · ${c.lv.name}`; }
function edSave() {
  const ta = $('#edText'), p = parseLevel(ta.value), code = toCode(ta.value);
  const i = SAVE.made.findIndex(m => m.name === p.name); const m = { name: p.name, code };
  if (i >= 0) SAVE.made[i] = m; else SAVE.made.unshift(m); SAVE.made = SAVE.made.slice(0, 30); saveGame(); SFX.buy(); edMine();
}
function edMine() {
  const box = $('#edMine'); box.textContent = '';
  for (const m of SAVE.made) {
    const b = document.createElement('button'); b.type = 'button'; b.textContent = m.name; b.onclick = () => { const t = fromCode(m.code); if (t) { $('#edText').value = t; edPreview(); SFX.click(); } };
    const x = document.createElement('button'); x.type = 'button'; x.className = 'del'; x.textContent = '✕'; x.setAttribute('aria-label', 'Delete ' + m.name); x.onclick = () => { SAVE.made = SAVE.made.filter(q => q !== m); saveGame(); edMine(); };
    const row = document.createElement('span'); row.append(b, x); box.appendChild(row);
  }
  if (!SAVE.made.length) box.innerHTML = '<small>Saved levels show up here.</small>';
}
async function edShare() {
  const code = toCode($('#edText').value), out = $('#edErr');
  try { await navigator.clipboard.writeText(code); out.textContent = '📋 Share code copied! Anyone can paste it into Load code.'; }
  catch (e) { out.textContent = code; }
  SFX.buy();
}
function edLoad() {
  const c = prompt('Paste a share code (it starts with RP1.)'); if (!c) return;
  const t = fromCode(c); if (t === null) { $('#edErr').textContent = 'That is not a share code.'; SFX.deny(); return; }
  $('#edText').value = t; edPreview(); SFX.click();
}
let edT = 0;
$('#edText').addEventListener('input', () => { clearTimeout(edT); edT = setTimeout(edPreview, 250); });
$('#edText').addEventListener('keydown', e => e.stopPropagation());
$('#btnEdPlay').onclick = () => { auInit(); SFX.click(); edPlay(); };
$('#btnEdSave').onclick = () => { auInit(); edSave(); };
$('#btnEdShare').onclick = () => { auInit(); edShare(); };
$('#btnEdLoad').onclick = () => { auInit(); edLoad(); };
$('#btnEdNew').onclick = () => { $('#edText').value = 'name My Level\ntheme meadow\nflat 400\n'; edPreview(); };
$('#btnEdBack').onclick = () => { SFX.click(); if (edFrom === 'hub') backToHub('editor'); else showTitle(); };
function customEnd() {
  const s = G.sim, lv = G.level, st = s.stats;
  endScreen({ title: 'You made it!', sub: `Workshop · ${lv.name}`, stats: `<span>Time</span><b>${fmtT(st.time)}</b><span>Gears</span><b>${st.gears} / ${st.gearsTotal}</b><span>Scrapped</span><b>${st.kills} / ${st.foes}</b>`,
    nextLabel: 'Workshop ▶', next: () => openEditor(null, lv.text), door: 'editor', retry: () => { lv.geo = null; startLevel(lv); } });
}

/* ---------------- co-op: Nutsy ----------------
   Player two is Nutsy the squirrel-bot: a second controller (or, with one controller, the controller while Rusty is on
   the keyboard; with none, the arrow keys and / or Enter to jump). Nutsy cannot be hurt and glides with JUMP held. */
const IN2 = { prev: [], tap: {}, keys: new Set() };
function readInput2() {
  const pads = navigator.getGamepads ? Array.from(navigator.getGamepads()).filter(p => p && p.connected) : [];
  const p = pads.length >= 2 ? pads[1] : pads.length === 1 ? pads[0] : null;
  const inp = { left: false, right: false, up: false, down: false, jump: false, fire: false, aim: 0, tap: IN2.tap };
  if (p) {
    const b = i => !!(p.buttons[i] && p.buttons[i].pressed), was = i => !!IN2.prev[i], ax = Math.abs(p.axes[0]) > 0.3 ? p.axes[0] : 0, ay = Math.abs(p.axes[1]) > 0.3 ? p.axes[1] : 0;
    inp.left = ax < -0.35 || b(14); inp.right = ax > 0.35 || b(15); inp.up = ay < -0.6 || b(12); inp.down = ay > 0.5 || b(13) || b(1); inp.jump = b(0);
    if (b(0) && !was(0)) IN2.tap.jump = true; if ((b(3) && !was(3)) || (inp.up && !IN2.upWas)) IN2.tap.up = true; IN2.upWas = inp.up;
    if (b(6) && !was(6)) IN2.tap.dash = true;
    if (b(9) && !was(9)) pauseGame();
    IN2.prev = p.buttons.map(x => x.pressed);
  }
  const k = IN2.keys; inp.left = inp.left || k.has('arrowleft'); inp.right = inp.right || k.has('arrowright'); inp.up = inp.up || k.has('arrowup'); inp.down = inp.down || k.has('arrowdown'); inp.jump = inp.jump || k.has('/') || k.has('enter');
  return inp;
}
const coopOn = () => !!PR().coop;
addEventListener('keydown', e => {
  if (!coopOn() || G.mode !== 'play' || G.paused || e.repeat) return; const k = e.key.toLowerCase();
  if (['arrowleft', 'arrowright', 'arrowup', 'arrowdown', '/', 'enter'].includes(k)) { IN2.keys.add(k); if (k === '/' || k === 'enter') IN2.tap.jump = true; if (k === 'arrowup') IN2.tap.up = true; e.preventDefault(); }
});
addEventListener('keyup', e => IN2.keys.delete(e.key.toLowerCase()));
addEventListener('blur', () => IN2.keys.clear());
// Nutsy, drawn in the world: runs, hops, and spreads that big tail to glide
const NUT = { face: 1, run: 0 };
function drawNutsy(s, t) {
  const P = s.P2; if (!P) return;
  if (P.inv > 0 && Math.floor(t * 20) % 2 && P.inv < 0.9) return;
  if (Math.abs(P.vx) > 20) NUT.face = P.vx > 0 ? 1 : -1;
  NUT.run += (P.g ? Math.abs(P.gs || P.vx) : 0) * G.frameDt * 0.05;
  const glide = P.glide, air = !P.g, f = NUT.face, hop = P.g ? Math.abs(Math.sin(NUT.run)) * 4 * Math.min(1, Math.abs(P.gs) / 200) : 0;
  ctx.save(); ctx.translate(P.x, P.y + 16 - hop); ctx.scale(f * 0.95, 0.95); if (P.g) ctx.rotate(P.ang * f);
  ctx.lineJoin = 'round'; ctx.strokeStyle = INK; ctx.lineWidth = 3;
  // the tail: curled behind normally, fanned out like a parachute when gliding
  ctx.save(); if (glide) { ctx.translate(-4, -30); ctx.rotate(-1.2 + Math.sin(t * 9) * 0.05); ctx.scale(1.25, 1.25); ctx.translate(4, 30); } else if (air) { ctx.translate(-6, -10); ctx.rotate(-0.4); ctx.translate(6, 10); }
  ctx.beginPath(); ctx.moveTo(-8, -10); ctx.bezierCurveTo(-40, -6, -44, -40, -26, -50); ctx.bezierCurveTo(-8, -60, -6, -36, -18, -32); ctx.bezierCurveTo(-30, -28, -22, -16, -8, -18); ctx.closePath();
  ctx.fillStyle = '#e07a35'; ctx.fill(); ctx.stroke();
  ctx.strokeStyle = '#ffb066'; ctx.lineWidth = 2; for (let i = 0; i < 4; i++) { ctx.beginPath(); ctx.arc(-24 + i * 3, -24 - i * 6, 5, 0, Math.PI); ctx.stroke(); }
  ctx.restore();
  ctx.fillStyle = '#b9b0a2'; ctx.strokeStyle = INK; ctx.lineWidth = 3;
  // feet (running), body, arms out when gliding
  const lg = P.g ? Math.sin(NUT.run) * 6 : 3;
  ctx.fillStyle = INK; ctx.beginPath(); ctx.ellipse(-5 + lg, -1, 6, 3, 0, 0, TAU); ctx.ellipse(6 - lg, -1, 6, 3, 0, 0, TAU); ctx.fill();
  ctx.fillStyle = '#b9b0a2'; ctx.beginPath(); ctx.ellipse(0, -14, 12, 14, 0, 0, TAU); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#f4ece0'; ctx.beginPath(); ctx.ellipse(3, -12, 6, 8, 0, 0, TAU); ctx.fill();
  if (glide) { ctx.strokeStyle = INK; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(-6, -18); ctx.lineTo(-20, -26); ctx.moveTo(8, -18); ctx.lineTo(22, -26); ctx.stroke(); }
  ctx.strokeStyle = INK; ctx.lineWidth = 3;
  ctx.fillStyle = '#b9b0a2'; ctx.beginPath(); ctx.arc(4, -36, 12, 0, TAU); ctx.fill(); ctx.stroke();
  for (const ex of [-4, 8]) { ctx.beginPath(); ctx.moveTo(ex - 4, -44); ctx.lineTo(ex, -56); ctx.lineTo(ex + 4, -44); ctx.closePath(); ctx.fill(); ctx.stroke(); }
  ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.arc(9, -38, 5, 0, TAU); ctx.fill(); ctx.stroke();
  ctx.fillStyle = INK; ctx.beginPath(); ctx.arc(10.5, -38, 2.4, 0, TAU); ctx.fill();
  ctx.fillStyle = '#5a3a28'; ctx.beginPath(); ctx.arc(15, -33, 2.2, 0, TAU); ctx.fill();
  ctx.restore();
  // a little "2P" tag
  ctx.save(); ctx.font = '400 13px "Lilita One", sans-serif'; ctx.textAlign = 'center'; ctx.lineWidth = 4; ctx.strokeStyle = INK; ctx.strokeText('2P', P.x, P.y - 52); ctx.fillStyle = '#ff9a3c'; ctx.fillText('2P', P.x, P.y - 52); ctx.restore();
}

/* ---------------- the jukebox (a door on Main Street) ----------------
   Every song in every version, by place. Clicking a version plays it straight away (JUKE.preview, over everything);
   the panel on top says what is playing and sets what the town plays (SAVE.juke, js/music.js): its own song, one song
   (📌), or a shuffle of a playlist (♪), and whether the town dresses up as the song's place. Leaving puts the town's
   music back, and rebuilds the town if its look has changed. */
const JK = { sel: null };
function jukeSongs() {   // the places in the order you meet them, Rusty Town first and the boss fight last
  const seen = new Set(['town']); for (const lv of LEVELS) if (SONGS[lv.theme]) seen.add(lv.theme);
  return [...seen, 'boss'].map(b => ({ base: b, keys: Object.keys(VERSIONS).map(v => b + v).filter(k => SONGS[k]) }));
}
function openJukebox() {
  G.mode = 'menu'; show('juke'); JK.sel = JUKE.preview || MUS.song || hubSong(); drawJukebox();
}
function jukePlay(k) { auInit(); JUKE.preview = k; JK.sel = k; music(); drawJukebox(`.jkchip[data-k="${k}"]`); }
function drawJukebox(focus) {
  const J = SAVE.juke, sel = SONGS[JK.sel] ? JK.sel : 'town', inList = J.list.includes(sel), now = $('#jkNow');
  const off = !AU.on || !(PR().mvol > 0);
  now.innerHTML = `<div class="jkplay"><small>${JUKE.preview ? '▶ now playing' : 'picked'}</small><b>${songTitle(sel)}</b><em>${songVersion(sel)} · ${SONGS[sel].bpm} bpm</em>${off ? '<p class="jkoff">The music is off: turn it up in ⚙ Settings to hear it.</p>' : ''}</div>`;
  const acts = document.createElement('div'); acts.className = 'jkacts';
  const btn = (label, cls, fn, id) => { const b = document.createElement('button'); b.className = 'btn ' + cls; b.textContent = label; if (id) b.id = id; b.onclick = () => { SFX.click(); fn(); saveGame(); drawJukebox('#' + b.id); }; acts.appendChild(b); return b; };
  btn(J.mode === 'one' && J.song === sel ? '📌 Playing in town' : '📌 Play this in town', 'mint', () => { J.mode = 'one'; J.song = sel; }, 'jkPin');
  btn(inList ? '− Take off playlist' : '＋ Add to playlist', '', () => { J.list = inList ? J.list.filter(k => k !== sel) : [...J.list, sel]; if (!J.list.length && J.mode === 'list') J.mode = 'town'; }, 'jkList1');
  now.appendChild(acts);
  // what the town plays, and its look
  const row = document.createElement('div'); row.className = 'jkmode';
  row.innerHTML = '<b>Rusty Town plays</b>';
  const segs = document.createElement('div'); segs.className = 'segs'; segs.setAttribute('role', 'group'); segs.setAttribute('aria-label', 'What Rusty Town plays');
  for (const [m, label] of [['town', 'Its own song'], ['one', `📌 ${songTitle(J.song)}${J.song.includes('~') ? ' (' + songVersion(J.song) + ')' : ''}`], ['list', `🔀 Playlist (${J.list.length})`]]) {
    const b = document.createElement('button'); b.type = 'button'; b.textContent = label; b.dataset.m = m; b.className = J.mode === m ? 'on' : '';
    b.disabled = m === 'list' && !J.list.length;
    b.onclick = () => { SFX.click(); J.mode = m; JUKE.cur = null; saveGame(); drawJukebox(`.jkmode [data-m="${m}"]`); };
    segs.appendChild(b);
  }
  row.appendChild(segs);
  now.appendChild(row);
  // what the town looks like: itself, the song's place, or whichever chapter door you last walked past
  const row2 = document.createElement('div'); row2.className = 'jkmode'; row2.innerHTML = '<b>🎨 Town look</b>';
  const segs2 = document.createElement('div'); segs2.className = 'segs'; segs2.setAttribute('role', 'group'); segs2.setAttribute('aria-label', 'What Rusty Town looks like');
  for (const [m, label] of [['town', 'Rusty Town'], ['song', 'The song’s place'], ['doors', '🚪 Follows the doors']]) {
    const b = document.createElement('button'); b.type = 'button'; b.textContent = label; b.dataset.look = m; b.className = J.look === m ? 'on' : '';
    b.onclick = () => { SFX.click(); J.look = m; saveGame(); drawJukebox(`.jkmode [data-look="${m}"]`); };
    segs2.appendChild(b);
  }
  row2.appendChild(segs2);
  if (J.look === 'doors') row2.insertAdjacentHTML('beforeend', '<small class="jkhint">Walk past a chapter’s door and the town turns into that place (with its song, if the town plays its own). Jump over the door to keep things as they are.</small>');
  now.appendChild(row2);
  // every song: a card per place, a chip per version
  const box = $('#jkList'); box.textContent = '';
  for (const { base, keys } of jukeSongs()) {
    const T = THEMES[base === 'town' ? 'meadow' : base] || THEMES.castle, c = document.createElement('div'); c.className = 'jkcard';
    c.style.setProperty('--a', T.sky[1]); c.style.setProperty('--b', T.sky[3] || T.sky[2]);
    c.innerHTML = `<b>${songTitle(base)}</b>`;
    const chips = document.createElement('div'); chips.className = 'jkchips';
    for (const k of keys) {
      const b = document.createElement('button'); b.className = 'jkchip' + (JUKE.preview === k ? ' on' : '') + (k === sel ? ' sel' : ''); b.dataset.k = k;
      b.innerHTML = `${JUKE.preview === k ? '♫' : '▶'} ${songVersion(k)}${J.mode === 'one' && J.song === k ? ' 📌' : ''}${J.list.includes(k) ? ' ♪' : ''}`;
      b.setAttribute('aria-label', `Play ${songTitle(k)}, ${songVersion(k)}${J.list.includes(k) ? ', on your playlist' : ''}`);
      b.onclick = () => jukePlay(k);
      chips.appendChild(b);
    }
    c.appendChild(chips); box.appendChild(c);
  }
  if (focus) { const f = $('#juke').querySelector(focus); if (f) f.focus({ preventScroll: true }); }
}
$('#btnJukeBack').onclick = () => {
  SFX.click(); JUKE.preview = null; JUKE.cur = null;
  if (G.level && G.level.hub && hubTheme() !== G.level.theme) startHub('jukebox');   // a new look: rebuild the town around you
  else backToHub();
};
