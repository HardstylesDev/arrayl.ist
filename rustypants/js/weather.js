/* rusty.pants: the time of day and the weather, outdoors.
   Every js/ file is a plain script sharing one top-level scope; index.html loads this one after js/saga.js.

   A clock (SAVE.clock) runs through dawn, day, dusk and night as you play: every third level you start moves it on.
   Each start also rolls the weather (it tends to stay as it was): clear, rain or a thunderstorm. Only the places in
   WX_PLACES have it, and only real runs (the daily climb, the boss rush, races and custom levels are always a clear
   day, so their times stay fair). In Rusty Town the campsite's tent lets you sleep: until nightfall from the morning,
   until morning from the evening, and the weather starts over.

   What it does: the sky and the backdrop are tinted for the hour (stars and a moon at night, no sun under a storm), the
   level's darkness pass gets darker in the evening (your lights, lanterns and glowing things cut through it), rain and
   splashes fall, storms flash and rumble. In the sim (js/core.js): foes see less far at night, rain covers the sound
   of running, and storm lightning strikes near you (a warning crackle first; shelter under anything solid). */
"use strict";

// the places with weather; snow: what falls instead of rain (none yet)
const WX_PLACES = { meadow: {}, autumn: {} };
const WX_TIMES = ['dawn', 'day', 'dusk', 'night'];
const WX_LABEL = { dawn: '🌅 Dawn', day: '☀️ Day', dusk: '🌇 Dusk', night: '🌙 Night', clear: '', rain: '🌧 Rain', storm: '⛈ Thunderstorm' };
// the sky for each hour (top to horizon), and what the hour does to everything else
const WX_SKY = {
  dawn: { sky: ['#5a6ab8', '#a88ac8', '#ffb0a0', '#ffe2b0'], glow: 'rgba(255,200,170,', wash: ['255,200,180', 0.22], dark: 0.1 },
  dusk: { sky: ['#2a2a6a', '#7a4a8a', '#ff8a5a', '#ffc27a'], glow: 'rgba(255,140,90,', wash: ['255,150,120', 0.32], dark: 0.3 },
  night: { sky: ['#070a22', '#101848', '#1e2a62', '#2e3470'], glow: 'rgba(170,200,255,', wash: ['60,75,150', 0.5], dark: 0.56 },
};
const WEATHER = { on: false, time: 'day', kind: 'clear', rain: 0, storm: 0, th: null, warns: [], bolts: [], flashT: 6, rainT: 0, boltSky: null };

function wxClock() { if (!SAVE.clock || typeof SAVE.clock !== 'object') SAVE.clock = { p: 1, w: 'clear', n: 0 }; return SAVE.clock; }
function wxRoll(prev) {
  const r = Math.random();
  if (prev && Math.random() < 0.55) return prev;            // weather sticks around a while
  return r < 0.56 ? 'clear' : r < 0.86 ? 'rain' : 'storm';
}
// does this level get weather? (and the town does, when it is dressed as a place that has it)
function wxEligible(lv) {
  if (!lv || !WX_PLACES[lv.theme]) return false;
  if (lv.daily || lv.custom || G.rush || G.challenge || G.race) return false;
  return true;
}
// a real level start: the clock moves on every third one, and the weather rolls
function wxAdvance(lv) {
  if (!wxEligible(lv) || lv.hub) return;
  const C = wxClock();
  if (++C.n >= 3) { C.n = 0; C.p = (C.p + 1) % 4; C.w = wxRoll(null); } else C.w = wxRoll(C.w);
  saveGame();
}
// what the sim is told (js/main.js simOpts), and what the renderer reads
function wxFor(lv) {
  if (!wxEligible(lv)) { Object.assign(WEATHER, { on: false, time: 'day', kind: 'clear', rain: 0, storm: 0, th: null }); return null; }
  const C = wxClock(), time = WX_TIMES[C.p] || 'day', kind = C.w || 'clear';
  Object.assign(WEATHER, { on: true, time, kind, rain: kind === 'clear' ? 0 : 1, storm: kind === 'storm' ? 1 : 0, th: lv.theme, warns: [], bolts: [] });
  return { time, kind, rain: WEATHER.rain, storm: WEATHER.storm, hub: !!lv.hub };
}
function wxLabel(lv) { if (!WEATHER.on || !lv || WEATHER.th !== lv.theme) return ''; const a = WX_LABEL[WEATHER.time], b = WX_LABEL[WEATHER.kind]; return `   ${a}${b ? ' · ' + b : ''}`; }
const wxHere = th => WEATHER.on && WEATHER.th === th && (G.mode === 'play' ? !G.demo : G.mode === 'story' && STORY.id === 'sleep');   // (in a run, or the sleep scene: not the menus' pictures or the title's demo)
// for js/art.js: the sky's colours for this hour, whether to hide the sun, fireflies only after dark and when dry
function wxSkyFor(th, T) {
  if (!wxHere(th)) return T;
  const S = WX_SKY[WEATHER.time]; let sky = S ? S.sky : T.sky, glow = S ? S.glow : T.glow;
  if (WEATHER.rain) { const grey = WEATHER.storm ? ['#2a2c3a', '#3e4254', '#5a6072', '#7a8090'] : ['#5a6478', '#7a8496', '#9aa4b4', '#b8c0cc']; sky = sky.map((c, i) => mixHex(c, grey[i], WEATHER.storm ? 0.75 : 0.6)); glow = 'rgba(200,210,230,'; }
  return Object.assign({}, T, { sky, glow });
}
const wxNoSun = th => wxHere(th) && (WEATHER.time === 'night' || WEATHER.rain > 0);
const wxFireflies = th => !wxHere(th) || ((WEATHER.time === 'dusk' || WEATHER.time === 'night') && !WEATHER.rain);
function mixHex(a, b, k) {
  const p = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)), A = p(a), B = p(b);
  return '#' + A.map((v, i) => Math.round(v + (B[i] - v) * k).toString(16).padStart(2, '0')).join('');
}
// stars and a moon in the night sky (drawn into the cached sky, so behind the hills)
function wxSkyExtras(th, cam, t) {
  if (!wxHere(th) || WEATHER.time !== 'night') return;
  const r = srnd(57), clouds = WEATHER.rain ? 0.25 : 1;
  for (let i = 0; i < 120; i++) { const tw = 0.5 + 0.5 * Math.sin(t * (1 + r() * 2) + i); ctx.fillStyle = `rgba(255,255,240,${(0.35 + tw * 0.65) * clouds})`; const s = r() < 0.12 ? 3 : 2; ctx.fillRect(r() * W, r() * H * 0.55, s, s); }
  if (WEATHER.storm) return;
  const mx = W * 0.22 - cam.x * 0.006 % W, my = H * 0.2;
  ctx.globalAlpha = clouds; ctx.fillStyle = '#f4f0dc'; ctx.strokeStyle = INK; ctx.lineWidth = 5; ctx.beginPath(); ctx.arc(mx, my, Math.min(W, H) * 0.06, 0, TAU); ctx.fill(); ctx.stroke();
  ctx.fillStyle = 'rgba(180,170,150,.45)'; for (const [dx, dy, rr] of [[-14, -8, 9], [12, 10, 6], [4, -16, 4]]) { ctx.beginPath(); ctx.arc(mx + dx, my + dy, rr, 0, TAU); ctx.fill(); }
  ctx.globalAlpha = 1;
}
// over the backdrop (js/render.js renderBack): the hour's wash, a bank of rain clouds, a flash in the sky
function wxBackdrop(th, t) {
  if (!wxHere(th)) return;
  const S = WX_SKY[WEATHER.time];
  if (S) { ctx.save(); ctx.globalCompositeOperation = 'multiply'; ctx.fillStyle = `rgba(${S.wash[0]},${S.wash[1]})`; ctx.fillRect(0, 0, W, H); ctx.restore(); }
  if (WEATHER.rain) {
    ctx.save(); ctx.globalCompositeOperation = 'multiply'; ctx.fillStyle = WEATHER.storm ? 'rgba(90,96,120,.45)' : 'rgba(150,160,180,.3)'; ctx.fillRect(0, 0, W, H); ctx.restore();
    // heavy clouds drifting across the top of the sky
    const r = srnd(77), n = WEATHER.storm ? 9 : 6;
    for (let i = 0; i < n; i++) {
      const w = W * (0.25 + r() * 0.2), x = ((r() * W * 1.5 + t * (8 + r() * 10) - cam.x * cam.z * 0.02) % (W * 1.5) + W * 1.5) % (W * 1.5) - W * 0.3, y = H * (0.02 + r() * 0.16);
      ctx.fillStyle = WEATHER.storm ? `rgba(40,42,58,${0.7 + r() * 0.2})` : `rgba(110,118,136,${0.55 + r() * 0.2})`;
      ctx.beginPath(); for (let k = 0; k < 5; k++) ctx.ellipse(x + k * w / 5, y + Math.sin(k * 2 + i) * 10, w / 4, H * 0.06, 0, 0, TAU); ctx.fill();
    }
  }
  // a fork of lightning across the sky
  const B = WEATHER.boltSky;
  if (B && G.t - B.t0 < 0.3) {
    const a = (G.t - B.t0 < 0.06 || (G.t - B.t0 > 0.13 && G.t - B.t0 < 0.2)) ? 1 : 0.3, r = srnd(B.seed);
    ctx.strokeStyle = `rgba(255,255,255,${a})`; ctx.lineWidth = 3; ctx.beginPath(); let bx = B.x * W, by = 0; ctx.moveTo(bx, by);
    while (by < H * 0.55) { bx += (r() - 0.5) * 70; by += 20 + r() * 34; ctx.lineTo(bx, by); } ctx.stroke();
  }
}
// the darkness pass: how much darker it is out than the place's own darkness
const wxDark = th => !wxHere(th) ? 0 : (WX_SKY[WEATHER.time] ? WX_SKY[WEATHER.time].dark : 0) + (WEATHER.storm ? 0.22 : WEATHER.rain ? 0.1 : 0);
const wxRain = th => wxHere(th) ? WEATHER.rain : 0;
// rain, in front of everything (screen space): slanted streaks, more and harder in a storm
function wxDrawRain(th, cam, t) {
  if (!wxHere(th) || !WEATHER.rain || calm()) return;
  const r = srnd(41), q = PR().quality, n = Math.round((WEATHER.storm ? 150 : 95) * (q === 'low' ? 0.45 : q === 'medium' ? 0.75 : 1)), slant = WEATHER.storm ? 0.42 : 0.24;
  // (three passes by depth, one stroke each: far drops fainter)
  ctx.save(); ctx.lineWidth = 1.6;
  const paths = [new Path2D(), new Path2D(), new Path2D()];
  for (let i = 0; i < n; i++) {
    const depth = 0.5 + r() * 0.8, sp = (1300 + r() * 500) * depth, len = 22 * depth;
    const x = ((r() * W * 1.4 + t * sp * slant - cam.x * cam.z * depth * 0.3) % (W * 1.3) + W * 1.3) % (W * 1.3) - W * 0.15, y = ((r() * H + t * sp) % (H * 1.1) + H * 1.1) % (H * 1.1) - H * 0.05;
    const q = paths[Math.min(2, Math.floor((depth - 0.5) / 0.27))]; q.moveTo(x, y); q.lineTo(x - len * slant, y + len);
  }
  paths.forEach((q, i) => { ctx.strokeStyle = `rgba(190,210,255,${0.3 + i * 0.12})`; ctx.stroke(q); });
  ctx.restore();
}
// in the world, after the robot (js/render.js render): splashes where the rain lands, the strike warnings and bolts
function wxWorld(s, t) {
  const th = s.level.theme; if (!wxHere(th)) return;
  if (WEATHER.rain && G.mode === 'play' && !calm()) {
    for (let i = 0; i < (WEATHER.storm ? 4 : 2); i++) {
      const x = view.x0 + Math.random() * (view.x1 - view.x0), b = s.below(x, view.y0 - 200, view.y1 - view.y0 + 400);
      if (b && b.y < view.y1) puff(x, b.y - 2, { vx: rand(-50, 50), vy: rand(-150, -70), g: 1100, life: 0.22, r: 1.6, col: '#cfe2ff' });
    }
  }
  for (let i = WEATHER.warns.length - 1; i >= 0; i--) {
    const w = WEATHER.warns[i], k = (G.t - w.t0) / w.dur; if (k >= 1) { WEATHER.warns.splice(i, 1); continue; }
    // the ground crackles blue under a thin flickering line from the sky
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    const gr = ctx.createRadialGradient(w.x, w.y, 0, w.x, w.y, 120); gr.addColorStop(0, `rgba(130,200,255,${0.55 + k * 0.45})`); gr.addColorStop(1, 'rgba(130,200,255,0)'); ctx.fillStyle = gr; ctx.fillRect(w.x - 120, w.y - 120, 240, 240);
    ctx.strokeStyle = `rgba(190,230,255,${0.4 + k * 0.6})`; ctx.lineWidth = 4 + k * 3; ctx.setLineDash([12, 10]); ctx.beginPath(); ctx.moveTo(w.x, view.y0); ctx.lineTo(w.x, w.y); ctx.stroke(); ctx.setLineDash([]);
    // a ring on the ground, tightening as the strike comes (this is where NOT to stand)
    const rr = 52 * (1.6 - k * 0.6) + Math.sin(G.t * 30) * 3; ctx.lineWidth = 4; ctx.strokeStyle = `rgba(220,240,255,${0.6 + k * 0.4})`; ctx.beginPath(); ctx.ellipse(w.x, w.y - 2, rr, rr * 0.28, 0, 0, TAU); ctx.stroke();
    ctx.strokeStyle = 'rgba(200,235,255,.8)'; ctx.lineWidth = 2; for (let j = 0; j < 3; j++) { const a = Math.random() * TAU, l = 14 + Math.random() * 24; ctx.beginPath(); ctx.moveTo(w.x, w.y - 2); ctx.lineTo(w.x + Math.cos(a) * l, w.y - 2 - Math.abs(Math.sin(a)) * l); ctx.stroke(); }
    ctx.restore();
  }
  for (let i = WEATHER.bolts.length - 1; i >= 0; i--) {
    const b = WEATHER.bolts[i], age = G.t - b.t0; if (age > 0.35) { WEATHER.bolts.splice(i, 1); continue; }
    const a = age < 0.08 || (age > 0.16 && age < 0.22) ? 1 : 0.35, r = srnd(b.seed);
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    const pts = []; let x = b.x + (r() - 0.5) * 200, y = view.y0 - 40; pts.push([x, y]);
    while (y < b.y) { y = Math.min(b.y, y + 40 + r() * 50); x += (r() - 0.5) * 50; x += (b.x - x) * (y > b.y - 160 ? 0.5 : 0.08); pts.push([y >= b.y ? b.x : x, y]); }
    for (const [lw, col] of [[16, `rgba(120,170,255,${0.25 * a})`], [7, `rgba(190,220,255,${0.7 * a})`], [3, `rgba(255,255,255,${a})`]]) { ctx.strokeStyle = col; ctx.lineWidth = lw; ctx.lineJoin = 'round'; ctx.beginPath(); pts.forEach((p, j) => j ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1])); ctx.stroke(); }
    const gr = ctx.createRadialGradient(b.x, b.y, 0, b.x, b.y, 160); gr.addColorStop(0, `rgba(200,230,255,${0.6 * a})`); gr.addColorStop(1, 'rgba(200,230,255,0)'); ctx.fillStyle = gr; ctx.fillRect(b.x - 160, b.y - 160, 320, 320);
    ctx.restore();
  }
}
// now and then in a storm: a flash and a roll of thunder, far off; and the patter of rain
function wxTick(s, th, dt) {
  if (!wxHere(th) || G.mode !== 'play') return;
  if (WEATHER.rain && (WEATHER.rainT -= dt) <= 0) { WEATHER.rainT = 0.35; if (AU.on) noise(0.5, WEATHER.storm ? 0.02 : 0.013, 5200, 0, 0.6, 'highpass', 0.2); }
  if (!WEATHER.storm || calm()) return;
  if ((WEATHER.flashT -= dt) > 0) return;
  WEATHER.flashT = 6 + Math.random() * 7;
  G.lightning = Math.max(G.lightning || 0, 0.7); G.flash = Math.max(G.flash || 0, 0.12);
  WEATHER.boltSky = { t0: G.t, x: 0.15 + Math.random() * 0.7, seed: (Math.random() * 1e6) | 0 };
  setTimeout(() => { if (WEATHER.storm && G.mode === 'play') SFX.thunder(0.5); }, 500 + Math.random() * 1400);
}
// the sim's weather events
function wxEvent(e) {
  if (e.k === 'strikewarn') { WEATHER.warns.push({ x: e.x, y: e.y, t0: G.t, dur: e.t }); SFX.crackle(); }
  else if (e.k === 'strike') {
    WEATHER.bolts.push({ x: e.x, y: e.y, t0: G.t, seed: (Math.random() * 1e6) | 0 });
    G.lightning = 1; G.flash = Math.max(G.flash || 0, 0.35); shake(10); SFX.thunder(1);
    sparks(e.x, e.y - 4, 22, -Math.PI / 2, 2.8, 560, '#cfe6ff');
    for (let i = 0; i < 6; i++) puff(e.x + rand(-20, 20), e.y - 6, { vx: rand(-40, 40), vy: rand(-90, -30), life: 1.2, r: 14, grow: 30, col: 'rgba(80,80,90,', k: 'smoke', drag: 1.5 });
  }
}
const _wxHandleEvents = handleEvents;
handleEvents = function (s) { try { for (const e of s.ev) if (e.k === 'strikewarn' || e.k === 'strike') wxEvent(e); } catch (er) { /* never break the game */ } return _wxHandleEvents.apply(this, arguments); };
const _wxWeatherEvents = weatherEvents;
weatherEvents = function (s, th, dt) { _wxWeatherEvents(s, th, dt); try { wxTick(s, th, dt); } catch (er) { /* never break the game */ } };
Object.assign(SFX, {
  thunder(near) { const k = near || 0.5; noise(1.6 + k, 0.12 + k * 0.22, 380, 0, 0.3, 'lowpass', 0.4); tone(48, 1.2, 'sine', 0.1 + k * 0.18, 0.7, 0.05); if (k > 0.8) noise(0.25, 0.3, 4000, 0, 0.6, 'highpass', 0.3); },
  crackle() { for (let i = 0; i < 4; i++) noise(0.05, 0.05, 6000, i * 0.12, 4, 'bandpass', 0.6); },
});
// the clock is saved with the game (js/base.js loads only what it knows, so read it back here)
const _wxLoadGame = loadGame;
loadGame = function () {
  _wxLoadGame();
  try { const o = JSON.parse(localStorage.getItem(SAVE_KEY) || 'null'); const c = o && o.clock; if (c && typeof c === 'object') SAVE.clock = { p: clamp(c.p | 0, 0, 3), w: ['clear', 'rain', 'storm'].includes(c.w) ? c.w : 'clear', n: clamp(c.n | 0, 0, 2) }; } catch (e) { /* a fresh clock */ }
};

/* ---------------- the campsite: sleep in the tent ---------------- */
// the tent on Main Street, instead of a door: canvas, poles, the flap opening as you walk up, a little fire
function drawTent(it, t) {
  const x = it.x, y = it.y, open = clamp(it.openT || 0, 0, 1);
  if (!G.ghost) it.openT = clamp((it.openT || 0) + (it.near && !it.locked ? 0.06 : -0.04), 0, 1);   // (a locked door stays shut)
  ctx.save(); ctx.translate(x, y); ctx.strokeStyle = INK; ctx.lineWidth = 5; ctx.lineJoin = 'round';
  ctx.fillStyle = '#5a7a3a'; ctx.beginPath(); ctx.moveTo(-110, 0); ctx.lineTo(-10, -150); ctx.lineTo(110, 0); ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#7a9a4a'; ctx.beginPath(); ctx.moveTo(-10, -150); ctx.lineTo(110, 0); ctx.lineTo(60, 0); ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#1e1a2a'; ctx.beginPath(); ctx.moveTo(-10, -118); ctx.lineTo(-52 - open * 14, 0); ctx.lineTo(32 + open * 14, 0); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#8aaa5a'; ctx.beginPath(); ctx.moveTo(-10, -118); ctx.lineTo(-52 - open * 40, 0); ctx.lineTo(-30 - open * 30, 0); ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#ffd23f'; ctx.font = '400 22px "Lilita One", sans-serif'; ctx.textAlign = 'center'; ctx.fillText('Zz', -10, -60 - Math.sin(t * 2) * 4); ctx.textAlign = 'left';
  ctx.strokeStyle = '#6a3e22'; ctx.lineWidth = 5; ctx.beginPath(); ctx.moveTo(-10, -150); ctx.lineTo(-10, -172); ctx.stroke();
  ctx.fillStyle = '#e8403a'; ctx.strokeStyle = INK; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.moveTo(-10, -172); ctx.lineTo(18, -165 + Math.sin(t * 4) * 2); ctx.lineTo(-10, -158); ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.restore();
  // the fire beside it
  const fx = x + 170, fy = y; ctx.save(); ctx.translate(fx, fy); ctx.strokeStyle = INK; ctx.lineWidth = 3;
  ctx.fillStyle = '#6a3e22'; for (const r of [-0.35, 0.35]) { ctx.save(); ctx.rotate(r); roundRect(ctx, -24, -8, 48, 10, 4); ctx.fill(); ctx.stroke(); ctx.restore(); }
  for (const [c, k] of [['#ff6a1e', 1], ['#ffb03a', 0.65], ['#fff3a0', 0.35]]) { ctx.fillStyle = c; ctx.beginPath(); ctx.moveTo(-18 * k, -4); for (let i = 0; i <= 6; i++) { const u = i / 6, h = (i % 2 ? 26 : 46) * k * (1 + 0.2 * Math.sin(t * 13 + i * 2)); ctx.lineTo(-18 * k + u * 36 * k, -4 - h * Math.sin(u * Math.PI)); } ctx.closePath(); ctx.fill(); }
  ctx.restore();
}
// sleep: a little time-lapse scene, then the clock jumps on, the weather starts over, and you are back by the tent
function sleepNext() {
  const C = wxClock(), day = C.p <= 1, p = day ? 3 : 0;
  return { p, w: wxRoll(null), until: day ? 'nightfall' : 'morning' };
}
function sleepAtCamp() {
  const N = sleepNext(); WEATHER.sleep = N;
  playStory('sleep', () => { const C = wxClock(); C.p = N.p; C.w = N.w; C.n = 0; saveGame(); startHub('tent'); });
}
STORIES.sleep = () => {
  const C = wxClock(), N = WEATHER.sleep || sleepNext(), from = WX_TIMES[C.p] || 'day', to = WX_TIMES[N.p];
  // the scene shows the real sky: as it is now until the screen goes dark, then the new hour and weather
  const show = (time, kind) => Object.assign(WEATHER, { on: true, th: 'meadow', time, kind, rain: kind === 'clear' ? 0 : 1, storm: kind === 'storm' ? 1 : 0 });
  // (Nutsy is home once he is rescued, and not between walking out in chapter 7 and coming back in chapter 13)
  const company = SAVE.seen.ending && !(SAVE.seen.ch7 && !SAVE.seen.ch13) ? 'nutsy' : null, cin = SAVE.seen.cinder1 && (!SAVE.seen.out12 || SAVE.seen.finale2);   // (Cinder is back by the fire once he has made it right)
  const L = seq(0.8, company ? [
    ['nutsy', N.until === 'morning' ? 'Night night, Rusty. Wake me if a harvester comes.' : 'A nap? In the MIDDLE of the day? …Scoot over.'],
    ['rusty', 'Zzz…'],
  ] : [['rusty', N.until === 'morning' ? 'Just a few hours…' : 'Just a little nap…']]);
  const wake = L.end + 3.6, words = { clear: 'Clear skies.', rain: 'Rain on the canvas.', storm: 'A storm is rolling in.' };
  return { theme: 'meadow', len: wake + 3.2, noSeen: true, lines: L,
    over(t) {
      if (t < L.end + 1.8) show(from, C.w || 'clear'); else show(to, N.w);
      wxBackdrop('meadow', G.t); wxDrawRain('meadow', cam, G.t);
      const d = wxDark('meadow'); if (d > 0) cineWash('20,24,60', d * 0.7, 'multiply');
      cineBlack(ramp(t, L.end + 0.6, L.end + 1.4, L.end + 2.2, L.end + 3));
      cineCaption(`Rusty sleeps until ${N.until}…`, ramp(t, L.end + 0.4, L.end + 0.9, L.end + 2.4, L.end + 2.8));
      cineCaption(`${WX_LABEL[to]}. ${words[N.w]}`, ramp(t, wake - 0.4, wake, wake + 2.2, wake + 2.8));
      cineBlack(ramp(t, wake + 2.2, wake + 3.2, 99, 100));
    },
    draw(t) {
      stageCam(60, -80, 1);
      // (the cast is drawn half as big again as in the game, so the tent is too; the door is at x = -16)
      const door = -16, inside = L.end + 0.3, inN = L.end - 0.2;
      // walking up and in (drawn before the tent, so it swallows them), then out again in the morning (in front)
      if (t < inside) rusty(t < 1.4 ? ease(-520, -200, 0, 1.4, t) : t < L.end - 0.6 ? -200 : ease(-200, door, L.end - 0.6, inside, t), 0, t < 1.4 || t > L.end - 0.6 ? 'run' : 'stand', { face: 1 });
      if (company && t < inN) nutsy(t < L.end - 1 ? -330 : ease(-330, door, L.end - 1, inN, t), 0, { face: 1 });
      ctx.save(); ctx.scale(1.6, 1.6); drawTent({ x: -10, y: 0, openT: t > L.end - 1.2 && t < inside + 0.6 || t > wake - 0.4 ? 1 : 0.2, near: false }, t); ctx.restore();
      if (t > wake) rusty(ease(door, -280, wake, wake + 1.2, t), 0, t < wake + 1.2 ? 'run' : 'cheer', { face: -1 });
      if (company && t > wake + 0.3) nutsy(ease(door, -420, wake + 0.3, wake + 1.4, t), 0, { face: -1 });
      if (cin && t > 0.4) cinder(470, 0, { stance: 'knee', face: -1, flame: 0.3 });
      if (t > inside && t < wake) { STORY.pos.rusty = { x: door - 10, y: -260 }; }
      emote('rusty', 'zzz', L.end - 0.5, wake);
      if (once('yawn', wake)) SFX.wake();
      if (N.w !== 'clear' && t > wake && Math.random() < (N.w === 'storm' ? 0.9 : 0.6)) puff(rand(-700, 700), -700, { vx: -60, vy: 1100, life: 0.8, r: 1.4, col: '#b8ccff', drag: 0 });
    } };
};
// the intercom on the weather: the first storm and the first night out
COMMS.push(
  { id: 'storm1', when: s => !!(s.wx && s.wx.storm && !s.wx.hub), lines: () => [[tipper(), 'Lightning! When the ground crackles blue, MOVE. Better yet, get under something.'], ['rusty', 'Under what?'], [tipper(), 'Anything that is not you!']] },
  { id: 'night1', when: s => !!(s.wx && s.wx.time === 'night' && !s.wx.hub), lines: () => [[tipper(), 'Dark out. Bots cannot see as far at night. Good time to sneak past them, if you are into that.'], ['rusty', 'I am more into running.'], [tipper(), 'I know, kid. I know.']] },
);
