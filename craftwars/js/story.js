/* craft.wars: the cutscene engine and its props.
   Every js/ file is a plain script sharing one top-level scope; index.html loads them in order.

   Cutscenes are drawn live with the game's own renderer. A story (see js/scenes.js) is
     { len, lines: [[start, who, text]], title: [start, text, sub, kicker], draw(c, t) }
   Tap, click, Space or Enter skips to the next line; Skip (or Esc) ends it.
   Whoever is talking flaps their mouth and gets a bouncing arrow; draw() can add emotes, camera moves, flashes and lightning. */
"use strict";
// everyone who can talk: name, voice pitch, and (for villains) which robot and look to draw them as
const SPEAKERS = {
  sprocket: { name: 'Sprocket', voice: 520 }, widget: { name: 'Widget', voice: 900 }, gizmo: { name: 'Gizmo', voice: 400 },
  gran: { name: 'Granny', voice: 330 }, kai: { name: 'Kai', voice: 470 }, dad: { name: 'Dad-bot', voice: 260 }, mom: { name: 'Mom-bot', voice: 700 }, rivet: { name: 'Rivet', voice: 620 },
  grunt: { name: 'Scrapper', k: 'grunt', voice: 300 },
  boss: { name: 'Admiral Overclock', k: 'boss', look: 'admiral', voice: 150 },
  corrode: { name: 'Captain Corrode', k: 'boss', look: 'corrode', voice: 175 },
  rustbeard: { name: 'Rustbeard', k: 'boss', look: 'rustbeard', voice: 135 },
  splash: { name: 'Commodore Splash', k: 'boss', look: 'splash', voice: 230 },
  frost: { name: 'Captain Frostbyte', k: 'boss', look: 'frost', voice: 190 },
  magma: { name: 'Commander Cinder', k: 'boss', look: 'magma', voice: 125 },
  kraken: { name: 'The Kraken King', k: 'boss', look: 'kraken', voice: 82 },
};
const VOICE = Object.fromEntries(Object.entries(SPEAKERS).map(([k, s]) => [k, s.voice]));
const STORY = { id: null, def: null, t: 0, done: null, back: 'menu', pos: {}, fx: {}, said: -1, chars: 0, flash: 0, talk: null };
const ease = (a, b, t0, t1, t) => { const k = clamp((t - t0) / (t1 - t0), 0, 1); return a + (b - a) * k * k * (3 - 2 * k); };
// a jump from a to b with an arc h metres high, between t0 and t1
const hop = (a, b, h, t0, t1, t) => { const k = clamp((t - t0) / (t1 - t0), 0, 1); return { x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k + Math.sin(k * Math.PI) * h, k }; };
// true once, the first frame the story reaches t0 (for sounds and bursts of particles)
function at(name, t0) { if (STORY.t >= t0 && !STORY.fx[name]) { STORY.fx[name] = true; return true; } return false; }
function storyCam(x0, x1, top) { cam.z = Math.min(W / (x1 - x0), H * 0.46 / (top + 0.6)); cam.x = (x0 + x1) / 2; cam.y = (H * 0.6 - H / 2) / cam.z; }
// a camera move: keys are [time, left, right, top]; it glides (eased) from one framing to the next
function camKeys(keys, t) {
  let a = keys[0], b = keys[0];
  for (let i = 0; i < keys.length; i++) { if (keys[i][0] <= t) { a = keys[i]; b = keys[i + 1] || keys[i]; } }
  const k = b === a ? 1 : clamp((t - a[0]) / (b[0] - a[0]), 0, 1), s = k * k * (3 - 2 * k), mix = j => a[j] + (b[j] - a[j]) * s;
  storyCam(mix(1), mix(2), mix(3));
}
function actor(c, k, x, y, o) {
  o = o || {};
  const def = BOTS[k], s = o.s || (o.r || def.r) / 0.5, z = cam.z, d = o.d === undefined ? LANE : o.d;
  // whoever is talking flaps their mouth and bobs a little
  if (o.who && STORY.talk === o.who && !calm()) { o = Object.assign({}, o, { shout: o.shout || Math.sin(STORY.t * 24) > 0 }); y += Math.abs(Math.sin(STORY.t * 12)) * 0.05; }
  const q = P3(x, y, d);
  if (o.who) STORY.pos[o.who] = { x, y: y + s * (KIDS[k] && KIDS[k].adult ? 1.8 : 1.5) + 0.15, d };
  c.save();
  if (o.clip) { c.beginPath(); c.rect(-10, -10, W + 20, waterY(d) + 10); c.clip(); }
  c.translate(q.x, q.y); c.scale(z * s, -z * s); c.scale(o.face || (def.crew ? 1 : -1), 1); if (o.rot) c.rotate(o.rot);
  drawBotShape(c, k, Object.assign({ t: STORY.t, lw: lineW() / (z * s), blink: ((STORY.t + x) % 3.3) < 0.12, seed: x }, o));
  c.restore();
}
// a villain, drawn the way SPEAKERS says (who: 'frost', 'kraken', ...)
function villain(c, who, x, y, o) {
  const S = SPEAKERS[who], L = BOSS_LOOKS[S.look] || {};
  actor(c, S.k, x, y, Object.assign({ who, look: S.look, col: L.color, weapon: L.weapon, r: S.k === 'boss' ? L.r || BOTS.boss.r : undefined }, o));
}
function dog(c, x, y, o) {
  o = o || {};
  const z = cam.z, d = o.d === undefined ? LANE + 0.25 : o.d;
  if (STORY.talk === 'rivet' && !calm()) y += Math.abs(Math.sin(STORY.t * 12)) * 0.06;
  const q = P3(x, y, d);
  STORY.pos.rivet = { x: x + 0.3, y: y + 1.2, d };
  c.save();
  if (o.clip) { c.beginPath(); c.rect(-10, -10, W + 20, waterY(d) + 10); c.clip(); }
  c.translate(q.x, q.y); c.scale(z * (o.face || 1), -z); if (o.rot) c.rotate(o.rot);
  drawPetShape(c, STORY.t, !!o.happy || STORY.talk === 'rivet', lineW() / z); c.restore();
}
// a little symbol over someone's head between t0 and t1: '!', '?', 'heart', 'sweat', 'angry', 'zzz', 'note', 'stars'
function emote(c, who, kind, t0, t1) {
  const t = STORY.t, p = STORY.pos[who]; if (!p || t < t0 || t > t1) return;
  const k = Math.min(1, (t - t0) / 0.15, (t1 - t) / 0.2), q = P3(p.x + 0.55, p.y + 0.35, p.d), s = Math.max(14, cam.z * 0.5) * (0.6 + 0.4 * k), bob = calm() ? 0 : Math.sin(t * 6) * 3;
  c.save(); c.globalAlpha = clamp(k, 0, 1); c.translate(q.x, q.y + bob); c.lineJoin = 'round'; c.lineCap = 'round';
  const txt = (str, col, size) => { c.font = `400 ${s * (size || 1.3)}px "Lilita One",sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineWidth = s * 0.28; c.strokeStyle = INK; c.strokeText(str, 0, 0); c.fillStyle = col; c.fillText(str, 0, 0); };
  if (kind === '!') { c.rotate(0.15); txt('!', '#ffd23f', 1.6); }
  else if (kind === '?') { c.rotate(-0.15); txt('?', '#7ff6ff', 1.5); }
  else if (kind === 'heart') { c.scale(s / 20, s / 20); c.beginPath(); c.moveTo(0, 6); c.bezierCurveTo(-14, -4, -8, -16, 0, -8); c.bezierCurveTo(8, -16, 14, -4, 0, 6); c.fillStyle = '#ff5fa2'; c.fill(); c.lineWidth = 2.5; c.strokeStyle = INK; c.stroke(); }
  else if (kind === 'sweat') { c.translate(-s * 0.2, s * 0.3); c.beginPath(); c.moveTo(0, -s * 0.5); c.quadraticCurveTo(s * 0.35, 0, 0, s * 0.25); c.quadraticCurveTo(-s * 0.35, 0, 0, -s * 0.5); c.fillStyle = '#9fe0ff'; c.fill(); c.lineWidth = 2.5; c.strokeStyle = INK; c.stroke(); }
  else if (kind === 'angry') { c.strokeStyle = '#ff3b4e'; c.lineWidth = s * 0.16; for (let i = 0; i < 4; i++) { c.save(); c.rotate(i * Math.PI / 2 + 0.78); c.beginPath(); c.moveTo(s * 0.12, 0); c.quadraticCurveTo(s * 0.3, s * 0.05, s * 0.42, 0); c.stroke(); c.restore(); } }
  else if (kind === 'zzz') { for (let i = 0; i < 3; i++) { c.save(); c.translate(i * s * 0.4, -i * s * 0.45 - ((t * 0.8) % 1) * s * 0.3); txt('z', '#ffffff', 0.7 + i * 0.25); c.restore(); } }
  else if (kind === 'note') { c.rotate(Math.sin(t * 4) * 0.2); txt('♪', '#2ee6a6', 1.4); }
  else if (kind === 'stars') { for (let i = 0; i < 3; i++) { const a = t * 5 + i * 2.1; c.save(); c.translate(Math.cos(a) * s * 0.7 - s * 0.55, Math.sin(a) * s * 0.25 + s * 0.2); c.beginPath(); for (let j = 0; j < 10; j++) { const r = j % 2 ? s * 0.12 : s * 0.3; c.lineTo(Math.cos(j * 0.628) * r, Math.sin(j * 0.628) * r); } c.closePath(); c.fillStyle = '#ffd23f'; c.fill(); c.restore(); } }
  c.restore();
}
// your craft at a tier (shifted dx metres), bobbing, plus where its crew and dog stand; hired: who else is aboard (default: your save)
function craftStage(tier, t, dx, hired) {
  dx = dx || 0;
  const L = craftLayout(tier, hired === undefined ? SAVE.crew : hired), bob = Math.sin(t * 1.7) * 0.05;
  const plats = L.plats.map((p, i) => Object.assign({ id: 100 + i, dx: 0 }, p, { x: p.x + dx, top: p.top + bob }));
  const topAt = x => { let g = null; for (const p of plats) if (Math.abs(x - p.x) <= p.w / 2 && (!g || p.top > g.top)) g = p; return g ? g.top : 0.45; };
  return { plats, crew: L.crew.map(([k, x]) => [k, x + dx]), pet: L.pet && { x: L.pet.x + dx }, topAt, high: plats.filter(p => p.k !== 'rim' && p.k !== 'house').pop() };
}
// draw the whole crew of a craft stage: o.mood(k, i) can return extra actor options for each of them
function crewOn(c, cs, t, o) {
  o = o || {};
  if (cs.pet) dog(c, cs.pet.x, cs.topAt(cs.pet.x), Object.assign({ happy: o.happy }, o.dog));
  cs.crew.forEach(([k, x], i) => { const m = o.mood ? o.mood(k, i) || {} : {}; actor(c, k, x + (m.dx || 0), cs.topAt(x) + (m.hop ? Math.abs(Math.sin(t * 6 + i)) * m.hop : 0), Object.assign({ who: k, ang: 0.4 }, m)); });
}
// sky, sea, the back of every platform, the actors, then the fronts and the cut-away sea
function stage(c, plats, t, actors) {
  drawBackdrop(c);
  const ps = plats.filter(p => p.top > -0.1).sort((a, b) => (a.top - a.h) - (b.top - b.h));
  platShadows(c, ps, []);
  for (const p of ps) drawPlat(c, p, 1, t);
  actors();
  for (const p of ps) drawPlat(c, p, 2, t);
  drawFront(c);
}
// a scene's background: a theme, kept between frames
function scene(theme, seed) { if (!bg || bg.theme !== theme || bg.seed !== seed) { buildBg(theme, seed); bg.seed = seed; } }
function storyLightning() { if (!bg) return; bg.bolt = { t: bg.t, x: 0.1 + Math.random() * 0.8, seed: (Math.random() * 1e6) | 0 }; if (layers.back) layers.back.at = -9; STORY.flash = Math.max(STORY.flash, 0.4); SFX.thunder(0.1 + Math.random() * 0.3); }

/* ---------------- props ---------------- */
function pirateShip(x, sink) {
  return [{ k: 'ship', x, top: 1.6 - sink, w: 10, h: 3, id: 91, dx: 0 }, { k: 'wall', x: x + 2.5, top: 4.2 - sink, w: 2.4, h: 2.6, id: 92, dx: 0 }];
}
function pirateFlag(c, x, y, h, t, col) {
  const z = cam.z, d = 1.2, tip = P3(x, y + h, d);
  stick(c, P3(x, y, d), tip, Math.max(4, z * 0.14), '#8a6a4a');
  const fw = z * 1.5, fh = z * 0.95, wv = calm() ? 0 : Math.sin(t * 4) * z * 0.1;
  c.beginPath(); c.moveTo(tip.x, tip.y); c.quadraticCurveTo(tip.x - fw * 0.5, tip.y - wv, tip.x - fw, tip.y + wv); c.lineTo(tip.x - fw, tip.y + fh + wv); c.quadraticCurveTo(tip.x - fw * 0.5, tip.y + fh - wv, tip.x, tip.y + fh); c.closePath();
  c.fillStyle = col || '#1d1236'; c.fill(); inkStroke(c, 2.5);
  const m = { x: tip.x - fw * 0.5, y: tip.y + fh * 0.45 };
  c.strokeStyle = '#fff8e8'; c.lineWidth = Math.max(2, fh * 0.09); c.lineCap = 'round';
  c.beginPath(); c.moveTo(m.x - fh * 0.36, m.y + fh * 0.36); c.lineTo(m.x + fh * 0.36, m.y - fh * 0.2); c.moveTo(m.x + fh * 0.36, m.y + fh * 0.36); c.lineTo(m.x - fh * 0.36, m.y - fh * 0.2); c.stroke();
  c.beginPath(); c.arc(m.x, m.y - fh * 0.04, fh * 0.22, 0, 6.3); c.fillStyle = '#fff8e8'; c.fill(); c.fillRect(m.x - fh * 0.12, m.y + fh * 0.1, fh * 0.24, fh * 0.12);
  c.fillStyle = col || '#1d1236'; for (const s of [-1, 1]) { c.beginPath(); c.arc(m.x + s * fh * 0.085, m.y - fh * 0.06, fh * 0.055, 0, 6.3); c.fill(); }
}
function cage(c, x, y, w, h, open) {
  const z = cam.z, a = P3(x - w / 2, y, LANE), b = P3(x + w / 2, y + h, LANE), lw = Math.max(3, z * 0.09);
  const bar = (x0, y0, x1, y1, wd, col) => { c.beginPath(); c.moveTo(x0, y0); c.lineTo(x1, y1); c.lineCap = 'round'; c.lineWidth = wd + 3; c.strokeStyle = INK; c.stroke(); c.lineWidth = wd; c.strokeStyle = col; c.stroke(); };
  for (let i = 0; i <= 6; i++) { if (open && i > 0 && i < 6) continue; const xx = a.x + (b.x - a.x) * i / 6; bar(xx, a.y, xx, b.y, lw, '#8a86a3'); }
  for (const yy of [a.y, b.y]) bar(a.x - lw, yy, b.x + lw, yy, lw * 1.6, '#6a6a82');
}
function crane(c, base, tip, open) {
  const z = cam.z, A = P3(base.x, base.y, LANE), B = P3(tip.x, tip.y, LANE), s = z * 0.5, o = open ? 0.6 : 0.15;
  stick(c, A, B, Math.max(5, z * 0.2), '#ffd23f');
  c.save(); c.translate(B.x, B.y);
  for (const sd of [-1, 1]) { c.beginPath(); c.moveTo(0, 0); c.quadraticCurveTo(sd * s * (0.6 + o), s * 0.5, sd * s * (0.25 + o * 0.4), s * 1.1); c.lineWidth = Math.max(4, z * 0.14) + 3; c.strokeStyle = INK; c.lineCap = 'round'; c.stroke(); c.lineWidth = Math.max(4, z * 0.14); c.strokeStyle = '#b9b5cc'; c.stroke(); }
  c.beginPath(); c.arc(0, 0, s * 0.28, 0, 6.3); fillStroke(c, '#6a6a82', 3); c.restore();
}
function priceTag(c, x, y, text) {
  const z = cam.z, d = LANE + 0.5, top = P3(x, y + 1.5, d);
  stick(c, P3(x, y, d), top, Math.max(4, z * 0.12), '#a07040');
  c.font = `400 ${Math.max(13, z * 0.42)}px "Lilita One",sans-serif`; const tw = c.measureText(text).width + z * 0.45, th = z * 0.62;
  rrect(c, top.x - tw / 2, top.y - th, tw, th, z * 0.12); fillStroke(c, '#fff1b8', 3);
  c.fillStyle = INK; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(text, top.x, top.y - th / 2 + 1);
}
function transformFx(cs) {
  const p = cs.high; STORY.flash = 0.8; SFX.buy(); buzz(40);
  sparks(p.x, p.top + 1, 30, '#ffe36b'); confettiFx(p.x, p.top + 1, 40); puff(p.x, p.top + 0.5, 14, 'rgba(255,255,255,0.9)', 4, 0.8, 0.9); splashFx(p.x - p.w / 2, 10, false); splashFx(p.x + p.w / 2, 10, false);
}
// a giant mechanical tentacle rising out of the sea at x: h metres tall, curling; grab: the tip closes (holding something)
function tentacle(c, x, h, t, ph, o) {
  o = o || {};
  const z = cam.z, d = o.d === undefined ? 1.6 : o.d, col = o.col || '#8a4ae8', sw = calm() ? 0 : Math.sin(t * 1.6 + ph) * 0.6, n = 14;
  const pts = [];
  // o.to: reach for a point (an arch from the sea up and over to it); otherwise rise h metres, swaying
  if (o.to) { const cx = x + (o.to.x - x) * 0.15, cy = Math.max(o.to.y, 1) + 2.2; for (let i = 0; i <= n; i++) { const k = i / n, u = 1 - k; pts.push({ x: u * u * x + 2 * u * k * cx + k * k * o.to.x + Math.sin(t * 2 + ph + k * 3) * 0.12 * k, y: u * u * -0.5 + 2 * u * k * cy + k * k * o.to.y, w: (1 - k * 0.75) * (o.w || 0.9) }); } }
  else for (let i = 0; i <= n; i++) { const k = i / n, cx = x + Math.sin(k * 2.6 + ph + sw * k) * 0.9 * k + (o.lean || 0) * k * h * 0.4, cy = -0.5 + k * h; pts.push({ x: cx, y: cy, w: (1 - k * 0.8) * (o.w || 0.9) }); }
  if (o.curl) { const e = pts[n]; for (let i = 1; i <= 6; i++) { const a = i / 6 * Math.PI * 1.2; pts.push({ x: e.x + Math.sin(a) * 0.5 * o.curl, y: e.y + (1 - Math.cos(a)) * 0.35 * o.curl - 0.1 * i, w: 0.18 * (1 - i / 7) }); } }
  const side = s => pts.map((p, i) => { const q = pts[Math.min(pts.length - 1, i + 1)], r = pts[Math.max(0, i - 1)], dx = q.x - r.x, dy = q.y - r.y, L = Math.hypot(dx, dy) || 1; return P3(p.x - dy / L * p.w * 0.5 * s, p.y + dx / L * p.w * 0.5 * s, d); });
  const a = side(1), bb = side(-1), b = bb.slice().reverse();
  c.save(); c.beginPath(); c.rect(-10, -10, W + 20, waterY(d) + 4); c.clip();
  c.beginPath(); a.concat(b).forEach((q, i) => i ? c.lineTo(q.x, q.y) : c.moveTo(q.x, q.y)); c.closePath();
  // shade from the tip down to the water (measured over the tentacle itself: a reaching one has h = 0)
  const ys = pts.map(p => p.y), g = c.createLinearGradient(0, P3(0, Math.max(...ys), d).y, 0, P3(0, Math.min(-0.5, ...ys) - 0.01, d).y); g.addColorStop(0, shadeHex(col, 0.15)); g.addColorStop(1, shadeHex(col, -0.25)); c.fillStyle = g; c.fill(); inkStroke(c, Math.max(2.5, z * 0.07));
  // metal bands and suckers along the underside
  for (let i = 1; i < pts.length - 1; i += 2) { const p = pts[i], q = P3(p.x, p.y, d); c.beginPath(); c.arc(q.x + p.w * z * 0.25, q.y, Math.max(2, p.w * z * 0.16), 0, 6.3); c.fillStyle = '#ffd6f0'; c.fill(); inkStroke(c, 1.5); }
  for (let i = 2; i < n; i += 3) { c.beginPath(); c.moveTo(a[i].x, a[i].y); c.lineTo(bb[i].x, bb[i].y); c.lineWidth = Math.max(2, z * 0.08); c.strokeStyle = '#ffd23f'; c.stroke(); }
  c.restore();
  const tip = pts[pts.length - 1]; return { x: tip.x, y: tip.y, d };
}
// a block of ice (drawn over whoever is frozen inside)
function iceBlock(c, x, y, w, h, k) {
  const z = cam.z, a = P3(x - w / 2, y, LANE), hh = h * z * clamp(k, 0, 1);
  c.save(); c.globalAlpha = 0.72; rrect(c, a.x, a.y - hh, w * z, hh, z * 0.15); c.fillStyle = '#bfeaff'; c.fill(); c.globalAlpha = 1; inkStroke(c, Math.max(2.5, z * 0.07));
  c.globalAlpha = 0.8; c.fillStyle = '#ffffff'; c.fillRect(a.x + z * 0.15, a.y - hh + z * 0.15, z * 0.12, hh * 0.5); c.fillRect(a.x + z * 0.35, a.y - hh + z * 0.15, z * 0.06, hh * 0.3); c.restore();
}
// a cone of light from a searchlight at (x, y) aimed at angle a
function spotlight(c, x, y, a, len) {
  const q = P3(x, y, LANE + 0.6), L = len * cam.z, w = 0.22;
  c.save(); c.globalAlpha = 0.22; c.beginPath(); c.moveTo(q.x, q.y); c.lineTo(q.x + Math.cos(a - w) * L, q.y - Math.sin(a - w) * L); c.lineTo(q.x + Math.cos(a + w) * L, q.y - Math.sin(a + w) * L); c.closePath(); c.fillStyle = '#fff6c8'; c.fill(); c.restore();
}
// a big friendly sign on a post
function sign(c, x, y, text, col) {
  const z = cam.z, d = LANE + 0.6, top = P3(x, y + 1.9, d);
  stick(c, P3(x, y, d), top, Math.max(4, z * 0.12), '#a07040');
  c.font = `400 ${Math.max(13, z * 0.4)}px "Lilita One",sans-serif`; const tw = c.measureText(text).width + z * 0.6, th = z * 0.7;
  rrect(c, top.x - tw / 2, top.y - th, tw, th, z * 0.16); fillStroke(c, col || '#fff1b8', 3);
  c.fillStyle = INK; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(text, top.x, top.y - th / 2 + 1);
}

/* ---------------- playing a story ---------------- */
const lineAt = t => { const L = STORY.def.lines; let i = -1; for (let k = 0; k < L.length; k++) if (L[k][0] <= t) i = k; return i; };
const CPS = 42;                                   // typewriter speed, characters per second
function playStory(id, done) {
  STORY.id = id; STORY.def = STORIES[id](); STORY.t = 0; STORY.done = done; STORY.back = G.mode === 'story' ? 'menu' : G.mode; STORY.fx = {}; STORY.said = -1; STORY.chars = 0; STORY.flash = 0; STORY.talk = null;
  parts.length = 0; bg = null; auInit();
  G.mode = 'story'; show('story'); $('#hud').classList.remove('on'); $('#wbar').classList.remove('on'); $('#btnDet').classList.remove('on'); showHint('');
  $('#dlg').classList.remove('on');
  soundscape();
}
function endStory() {
  if (G.mode !== 'story') return;
  if (!/^poor/.test(STORY.id)) { SAVE.seen[STORY.id] = true; saveGame(); }
  const d = STORY.done; STORY.done = null; G.mode = STORY.back; hideAll(); parts.length = 0; bg = null;
  soundscape();
  if (d) d();
}
// tap: finish typing the line, else jump to the next line, else end
function nextLine() {
  const L = STORY.def.lines, i = lineAt(STORY.t);
  if (i >= 0) { const full = L[i][0] + L[i][2].length / CPS + 0.05; if (STORY.t < full) { STORY.t = full; return; } }
  if (L[i + 1]) STORY.t = L[i + 1][0];
  else if (STORY.def.title && STORY.t < STORY.def.title[0]) STORY.t = STORY.def.title[0];
  else endStory();
}
function speakerIcon(who, px) { const S = SPEAKERS[who] || {}; return who === 'rivet' ? petIcon(px) : botIcon(S.k || who, px, S.look); }
function updateStory(dt) {
  STORY.t += dt; if (bg) bg.t += dt; updateParts(dt);
  view.shake = Math.max(0, view.shake - dt * 2.4); STORY.flash = Math.max(0, STORY.flash - dt * 1.5);
  const L = STORY.def.lines, i = lineAt(STORY.t);
  if (i !== STORY.said) {
    STORY.said = i; STORY.chars = 0;
    if (i >= 0) {
      const who = L[i][1], S = SPEAKERS[who] || { name: who }, box = $('#dlgWho'); box.textContent = '';
      box.appendChild(speakerIcon(who, 62));
      $('#dlgName').textContent = S.name; $('#dlg').classList.add('on'); $('#dlg').dataset.who = S.k ? 'boss' : who;
      say(`${S.name}: ${L[i][2]}`);
    }
  }
  STORY.talk = null;
  if (i >= 0) {
    const txt = L[i][2], n = Math.min(txt.length, Math.floor((STORY.t - L[i][0]) * CPS));
    if (n < txt.length) STORY.talk = L[i][1];
    if (n !== STORY.chars) { if (n > STORY.chars && n % 3 === 0 && n < txt.length) SFX.voice(L[i][1]); STORY.chars = n; $('#dlgText').textContent = txt.slice(0, n); }
  }
  if (STORY.def.title && at('titleSfx', STORY.def.title[0])) (STORY.def.title[4] || SFX.fanfare)();
  if (STORY.t >= STORY.def.len) endStory();
}
function drawStory(c) {
  const d = STORY.def, t = STORY.t; STORY.pos = {};
  c.save();
  if (view.shake > 0.01) c.translate((Math.random() - .5) * view.shake * 14, (Math.random() - .5) * view.shake * 14);
  d.draw(c, t);
  drawParts(c); drawAmbient(c, bg.th, bg.t);
  // a bouncing arrow over whoever is talking
  const i = lineAt(t), who = i >= 0 ? d.lines[i][1] : null, p = who && STORY.pos[who];
  if (p) { const q = P3(p.x, p.y, p.d), bob = calm() ? 0 : Math.abs(Math.sin(t * 5)) * 6, s = 10; c.beginPath(); c.moveTo(q.x - s, q.y - s * 1.3 - bob); c.lineTo(q.x + s, q.y - s * 1.3 - bob); c.lineTo(q.x, q.y - bob); c.closePath(); c.fillStyle = '#ffd23f'; c.fill(); inkStroke(c, 3); }
  c.restore();
  // the title card: a small kicker ("CHAPTER 5") over a big bouncy title
  if (d.title && t >= d.title[0]) {
    const k = clamp((t - d.title[0]) / 0.35, 0, 1), s = (Math.min(W, H) < 500 ? 0.6 : 1) * (0.6 + 0.4 * k + Math.sin(k * Math.PI) * 0.15);
    c.save(); c.translate(W / 2, H * 0.2); c.rotate(-0.04); c.scale(s, s); c.globalAlpha = k;
    c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineJoin = 'round';
    if (d.title[3]) { c.font = '400 26px "Lilita One",sans-serif'; const tw = c.measureText(d.title[3]).width + 30; rrect(c, -tw / 2, -78, tw, 34, 12); c.fillStyle = INK; c.fill(); c.fillStyle = '#2ee6a6'; c.fillText(d.title[3], 0, -60); }
    c.font = '400 66px "Lilita One",sans-serif'; c.lineWidth = 14; c.strokeStyle = INK; c.strokeText(d.title[1], 0, 4); c.strokeText(d.title[1], 0, 0); c.fillStyle = '#ffd23f'; c.fillText(d.title[1], 0, 0);
    if (d.title[2]) { c.font = '600 22px "Fredoka",sans-serif'; c.lineWidth = 6; c.strokeText(d.title[2], 0, 48); c.fillStyle = '#fff'; c.fillText(d.title[2], 0, 48); }
    c.restore();
  }
  if (STORY.flash > 0) { c.globalAlpha = Math.min(1, STORY.flash); c.fillStyle = '#fffbe0'; c.fillRect(0, 0, W, H); c.globalAlpha = 1; }
  // fade up from black at the start, and down at the end
  const fade = Math.max(1 - t / 0.5, (t - (d.len - 0.5)) / 0.5);
  if (fade > 0) { c.globalAlpha = clamp(fade, 0, 1); c.fillStyle = '#14082a'; c.fillRect(0, 0, W, H); c.globalAlpha = 1; }
}
function petIcon(px) {
  const cv = document.createElement('canvas'), d = Math.min(window.devicePixelRatio || 1, 2); cv.width = cv.height = Math.round(px * d); cv.style.width = cv.style.height = px + 'px';
  const c = cv.getContext('2d'), sc = px / 1.25; c.scale(d, d); c.translate(px * 0.42, px * 0.92); c.scale(sc, -sc); drawPetShape(c, 0.4, true, 2.6 / sc); cv.setAttribute('aria-hidden', 'true'); return cv;
}
$('#story').addEventListener('click', e => { if (e.target.closest('#btnSkip')) return; auInit(); nextLine(); });
$('#btnSkip').onclick = () => { SFX.click(); endStory(); };
