/* rusty.pants: the saga. Act one of the story, told with a few cinematic tricks the old cutscenes did not have, plus the
   intercom: little two-face radio chats that pop up while you play.
   Every js/ file is a plain script sharing one top-level scope; index.html loads this one after js/achieve.js.

   The story: Chairman Gilt of the Megacorp Board wants a "shinier tomorrow": every old bot collected and recycled.
   Rusty, who quietly fears he is just scrap and that only his pants are worth anything, chases the drone that took
   Nutsy. On the way he meets Cinder, a kung-fu bot with fire fists, who becomes the friend he looks up to. Penny,
   who sells him every upgrade, is bugging those upgrades for Gilt to save her market stall: at the summit she leads
   them into a trap and Gilt takes Gramps, who (Gilt says) built Megacorp's first recycler. Cinder, who will turn out
   to be Gilt's agent too, is the one who breaks Rusty out. That is the end of act one.

   Scenes: a scene's lines are timed by seq() (each line waits for the one before to be read), and draw(t) places the
   cast against those times. Extra, all optional, on a scene: cam: [[t, x, y, zoom], ...] (eased between keys, the
   scene's draw() can still move it), over(t): screen-space drawing on top (fades, captions, tints: see cine*). */
"use strict";

/* ---------------- the new cast ---------------- */
Object.assign(CAST, {
  cinder: { name: 'Cinder', voice: 420 },
  gilt: { name: 'Chairman Gilt', voice: 190 },
  goon: { name: 'Scrap Gunner', voice: 130 },
  static: { name: '???', voice: 90 },
});
// lines timed one after the other: [who, text, extra pause]; returns story lines, with .end (when the last is read)
function seq(t0, list) {
  const out = []; let t = t0;
  for (const [who, text, gap] of list) { out.push([t, who, text]); t += text.length / 42 + 1.3 + (gap || 0); }
  out.end = t; return out;
}
// someone leaving: from x0 at t0 they speed up for a moment, then keep going (never stopping at the edge of the shot)
const runOff = (x0, t0, t, dir, sp) => { const d = Math.max(0, t - t0); return x0 + dir * (sp || 650) * (d < 0.3 ? d * d / 0.6 : d - 0.15); };
// the camera through a list of keys [[t, x, y, zoom]]: it holds each shot while its line is read, and moves to the
// next key in about a second around the moment that key's line starts (from just before it to just after: a cut on
// the new speaker, not a drift away from the one still talking); the first move (the opening) takes its whole time
function camKeys(keys, t) {
  let i = 0; while (i < keys.length - 1 && t > keys[i + 1][0] + 0.6) i++;
  const a = keys[i], b = keys[Math.min(i + 1, keys.length - 1)], span = b[0] - a[0];
  let k;
  if (a === b || t <= a[0]) k = 0;
  else if (i === 0 && span > 1.6) k = clamp((t - a[0]) / (span + 0.6), 0, 1);
  else { const win = Math.min(1.1, Math.max(0.4, span)); k = clamp((t - (b[0] + 0.6 - win)) / win, 0, 1); }
  const e = k * k * (3 - 2 * k), z = a[3] + (b[3] - a[3]) * e;
  // (closer in, the view rises a little, so faces stay clear of the dialogue box)
  stageCam(a[1] + (b[1] - a[1]) * e, a[2] + (b[2] - a[2]) * e + (z - 1) * 110, z);
}
// screen-space effects for over(t): a black fade, a caption, a coloured wash, a white flash, a vignette
const ramp = (t, t0, t1, t2, t3) => t < t0 || t > t3 ? 0 : t < t1 ? (t - t0) / (t1 - t0) : t <= t2 ? 1 : 1 - (t - t2) / (t3 - t2);
function cineBlack(a) { if (a <= 0) return; ctx.fillStyle = `rgba(0,0,0,${clamp(a, 0, 1)})`; ctx.fillRect(0, 0, W, H); }
function cineWash(rgb, a, op) { if (a <= 0) return; ctx.save(); ctx.globalCompositeOperation = op || 'multiply'; ctx.fillStyle = `rgba(${rgb},${a})`; ctx.fillRect(0, 0, W, H); ctx.restore(); }
function cineVignette(a) { if (a <= 0) return; const g = ctx.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.3, W / 2, H / 2, Math.max(W, H) * 0.75); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, `rgba(0,0,0,${a})`); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H); }
function cineCaption(text, a) {
  if (a <= 0) return; ctx.save(); ctx.globalAlpha = clamp(a, 0, 1);
  ctx.font = '700 clamp(14px, 2vw, 20px) "JetBrains Mono", monospace'; ctx.font = `700 ${Math.round(clamp(W / 60, 14, 22))}px "JetBrains Mono", monospace`;
  ctx.textAlign = 'center'; const w = ctx.measureText(text).width + 40, y = H * 0.07 + 46;
  ctx.fillStyle = 'rgba(12,8,20,.78)'; ctx.fillRect(W / 2 - w / 2, y - 26, w, 38); ctx.fillStyle = '#ffd23f'; ctx.fillRect(W / 2 - w / 2, y + 10, w, 2);
  ctx.fillStyle = '#fff4e2'; ctx.fillText(text, W / 2, y); ctx.restore();
}
function cineFlash(t, at) { const a = 1 - (t - at) / 0.35; if (t >= at && a > 0) { ctx.fillStyle = `rgba(255,250,235,${a})`; ctx.fillRect(0, 0, W, H); } }

// Cinder in a scene: o.stance ('guard', 'stand', 'arms', 'bow', 'sad', 'knee', 'dive'), o.run, o.punch / o.fist,
// o.kick, o.air, o.flame, o.look, o.face, o.rot
function cinder(x, y, o) {
  o = o || {};
  const t = STORY.t, talk = STORY.talk === 'cinder', f = o.face || 1;
  STORY.pos.cinder = { x, y: y - 150 };
  ctx.save(); ctx.translate(x, y - (talk ? Math.abs(Math.sin(t * 11)) * 2 : 0)); ctx.rotate(o.rot || 0); ctx.scale(f * 1.5, 1.5);
  drawCinderFig(ctx, Object.assign({ t, stance: 'guard', flame: 0.6 }, o, { moving: !!o.run, run: o.run ? t * 15 : 0 }));
  ctx.restore();
}
// Chairman Gilt: tall, gold-plated, in a tailcoat, on a cane topped with a gold cog. o.pose: 'stand', 'spread' (arms
// out, the showman), 'point', 'chip' (holding up something small); o.peel: the plating flaking off (0..1)
function giltFig(g, o) {
  const t = o.t || 0, talk = !!o.talk, pose = o.pose || 'stand';
  g.save(); g.lineJoin = 'round'; g.lineCap = 'round'; g.strokeStyle = INK;
  const gold = (y0, y1) => { const gr = g.createLinearGradient(-20, y0, 20, y1); gr.addColorStop(0, '#fff6c8'); gr.addColorStop(0.35, '#ffd23f'); gr.addColorStop(0.75, '#c8901a'); gr.addColorStop(1, '#7a4e0c'); return gr; };
  // legs and shoes
  g.lineWidth = 8; g.beginPath(); g.moveTo(-8, -72); g.lineTo(-10, -4); g.moveTo(8, -72); g.lineTo(11, -4); g.stroke();
  g.strokeStyle = '#24202e'; g.lineWidth = 4.5; g.stroke(); g.strokeStyle = INK;
  g.fillStyle = '#14121a'; for (const s of [-1, 1]) { g.beginPath(); g.ellipse(s * 10 + 5, -3, 11, 4.5, 0, 0, TAU); g.fill(); }
  // the cane
  g.lineWidth = 6; g.beginPath(); g.moveTo(38, 0); g.lineTo(34, -90); g.stroke(); g.strokeStyle = '#3a3448'; g.lineWidth = 3; g.stroke(); g.strokeStyle = INK;
  g.lineWidth = 2.5; g.fillStyle = gold(-104, -86); g.beginPath(); for (let i = 0; i < 16; i++) { const a = i / 16 * TAU, r = i % 2 ? 7 : 10; g.lineTo(34 + Math.cos(a + t) * r, -96 + Math.sin(a + t) * r); } g.closePath(); g.fill(); g.stroke();
  // the tailcoat (its tails behind), a gold waistcoat, a red tie and a Megacorp pin
  g.lineWidth = 3; g.fillStyle = '#1e1b26';
  g.beginPath(); g.moveTo(-24, -136); g.lineTo(24, -136); g.lineTo(26, -76); g.lineTo(8, -70); g.lineTo(-10, -70); g.lineTo(-34, -40); g.lineTo(-28, -78); g.closePath(); g.fill(); g.stroke();
  g.fillStyle = gold(-136, -80); g.beginPath(); g.moveTo(-12, -134); g.lineTo(12, -134); g.lineTo(9, -82); g.lineTo(-9, -82); g.closePath(); g.fill(); g.stroke();
  g.fillStyle = '#c8302a'; g.beginPath(); g.moveTo(-3, -132); g.lineTo(3, -132); g.lineTo(5, -104); g.lineTo(0, -98); g.lineTo(-5, -104); g.closePath(); g.fill(); g.stroke();
  g.fillStyle = '#ff4fa8'; g.beginPath(); g.arc(-17, -122, 3.5, 0, TAU); g.fill(); g.lineWidth = 1.5; g.stroke(); g.lineWidth = 3;
  // arms: one always on the cane, the other by pose
  const arm = (sx, sy, ex, ey, hx, hy) => { g.lineWidth = 8; g.strokeStyle = INK; g.beginPath(); g.moveTo(sx, sy); g.lineTo(ex, ey); g.lineTo(hx, hy); g.stroke(); g.strokeStyle = '#1e1b26'; g.lineWidth = 5; g.stroke(); g.strokeStyle = INK; g.lineWidth = 2.5; g.fillStyle = '#f4f0f8'; g.beginPath(); g.arc(hx, hy, 6, 0, TAU); g.fill(); g.stroke(); };
  arm(20, -128, 30, -108, 33, -92);
  if (pose === 'spread') arm(-20, -128, -44, -136, -60, -150 + Math.sin(t * 3) * 3);
  else if (pose === 'point') arm(-20, -128, 4, -124, 30, -132);
  else if (pose === 'chip') { arm(-20, -128, -10, -146, 4, -160); g.fillStyle = '#3a3448'; g.fillRect(-2, -172, 12, 9); g.strokeRect(-2, -172, 12, 9); g.fillStyle = Math.sin(t * 12) > 0 ? '#ff3a3a' : '#5a1a1a'; g.beginPath(); g.arc(4, -168, 2.5, 0, TAU); g.fill(); }
  else arm(-20, -128, -26, -100, -18, -80);
  // the high collar, then the head: a smooth gold egg with a black visor band and one red light that drifts
  g.fillStyle = '#f4f0f8'; g.beginPath(); g.moveTo(-16, -134); g.lineTo(-12, -148); g.lineTo(0, -140); g.lineTo(12, -148); g.lineTo(16, -134); g.closePath(); g.fill(); g.stroke();
  g.fillStyle = gold(-190, -136); g.beginPath(); g.ellipse(0, -166, 20, 26, 0, 0, TAU); g.fill(); g.lineWidth = 3.5; g.stroke();
  g.fillStyle = 'rgba(255,255,255,.55)'; g.beginPath(); g.ellipse(-8, -180, 5, 8, -0.4, 0, TAU); g.fill();
  if (o.peel) { g.fillStyle = '#8a4a22'; for (const [px, py, pr] of [[-9, -160, 7], [8, -176, 5], [10, -150, 6], [-12, -178, 4], [2, -186, 4]]) { g.beginPath(); g.arc(px, py, pr * o.peel, 0, TAU); g.fill(); } }
  g.fillStyle = '#14121a'; roundRect(g, -19, -172, 38, 10, 5); g.fill();
  const ex = Math.sin(t * 0.8) * 9 + (o.look || 0) * 8; g.fillStyle = '#ff2a3a'; g.beginPath(); g.ellipse(ex, -167, 4, 2.6, 0, 0, TAU); g.fill();
  g.globalAlpha = 0.4; g.beginPath(); g.arc(ex, -167, 8, 0, TAU); g.fill(); g.globalAlpha = 1;
  g.strokeStyle = '#5a3a0a'; g.lineWidth = 2.5; g.beginPath(); g.moveTo(-8, -150); g.quadraticCurveTo(0, talk ? -144 - Math.abs(Math.sin(t * 16)) * 4 : -148, 8, -150); g.stroke();
  g.restore();
}
function gilt(x, y, o) {
  o = o || {};
  const t = STORY.t, talk = STORY.talk === 'gilt', f = o.face || -1, s = o.s || 1.5;
  STORY.pos.gilt = { x, y: y - 300 * s / 1.5 };
  ctx.save(); ctx.translate(x, y); ctx.scale(f * s, s);
  if (o.holo) {
    // a projection: a cone of light from the floor, the figure see-through and flickering, scan lines over it
    ctx.save(); ctx.globalCompositeOperation = 'lighter'; const cg = ctx.createLinearGradient(0, 0, 0, -220); cg.addColorStop(0, 'rgba(90,220,255,.45)'); cg.addColorStop(1, 'rgba(90,220,255,0)');
    ctx.fillStyle = cg; ctx.beginPath(); ctx.moveTo(-14, 0); ctx.lineTo(-60, -210); ctx.lineTo(60, -210); ctx.lineTo(14, 0); ctx.closePath(); ctx.fill(); ctx.restore();
    ctx.globalAlpha = (o.holoA === undefined ? 0.78 : o.holoA) * (0.85 + 0.15 * Math.sin(t * 37) * Math.sin(t * 13));
  }
  giltFig(ctx, { t, talk, pose: o.pose, peel: o.peel, look: o.look });
  if (o.holo) { ctx.globalAlpha = 1; ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = 'rgba(80,200,255,.16)'; for (let yy = -200; yy < 0; yy += 6) ctx.fillRect(-50, yy + ((t * 40) % 6), 100, 2); ctx.restore(); }
  ctx.restore();
}
// Gilt's face on a Megacorp airship's screen (o.static: no picture)
function giltScreen(x, y, o) {
  o = o || {};
  const t = STORY.t;
  STORY.pos.gilt = { x, y: y - 120 };
  ctx.save(); ctx.translate(x, y + Math.sin(t * 1.4) * 6); ctx.strokeStyle = INK; ctx.lineWidth = 5;
  const gr = ctx.createLinearGradient(0, -180, 0, -40); gr.addColorStop(0, '#ffe27a'); gr.addColorStop(1, '#a8741a');
  ctx.fillStyle = gr; ctx.beginPath(); ctx.ellipse(0, -110, 220, 72, 0, 0, TAU); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#1e1b26'; ctx.beginPath(); ctx.moveTo(190, -120); ctx.lineTo(262, -172); ctx.lineTo(250, -108); ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#1e1b26'; ctx.fillRect(-170, -116, 340, 12);
  ctx.fillStyle = '#1e1b26'; ctx.font = '400 28px "Lilita One", sans-serif'; ctx.textAlign = 'center'; ctx.fillText('MEGACORP · THE BOARD', 0, -130); ctx.textAlign = 'left';
  ctx.beginPath(); ctx.moveTo(-60, -44); ctx.lineTo(-60, -20); ctx.moveTo(60, -44); ctx.lineTo(60, -20); ctx.lineWidth = 4; ctx.stroke();
  ctx.fillStyle = '#1c1226'; roundRect(ctx, -100, -24, 200, 132, 10); ctx.fill(); ctx.lineWidth = 5; ctx.stroke();
  ctx.save(); roundRect(ctx, -92, -16, 184, 116, 6); ctx.clip();
  ctx.fillStyle = o.static ? '#777' : '#3a1e0e'; ctx.fillRect(-92, -16, 184, 116);
  if (o.static) for (let i = 0; i < 46; i++) { ctx.fillStyle = Math.random() < 0.5 ? '#fff' : '#333'; ctx.fillRect(-92 + Math.random() * 184, -16 + Math.random() * 116, 7, 3); }
  else { ctx.translate(0, 270); ctx.scale(1.45, 1.45); giltFig(ctx, { t, talk: STORY.talk === 'gilt', pose: o.pose }); }
  ctx.restore();
  ctx.fillStyle = 'rgba(255,255,255,.08)'; for (let yy = -16; yy < 100; yy += 5) ctx.fillRect(-92, yy, 184, 2);
  ctx.restore();
}
// Gilt's own airship (gold, sleek, with a gondola and a hatch); o.hatch: how open
function giltShip(x, y, o) {
  o = o || {};
  ctx.save(); ctx.translate(x, y); ctx.strokeStyle = INK; ctx.lineWidth = 5;
  const gr = ctx.createLinearGradient(0, -90, 0, 30); gr.addColorStop(0, '#fff2b0'); gr.addColorStop(0.5, '#e8b030'); gr.addColorStop(1, '#8a5a10');
  ctx.fillStyle = gr; ctx.beginPath(); ctx.ellipse(0, -30, 260, 66, 0, 0, TAU); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#1e1b26'; for (const s of [-1, 1]) { ctx.beginPath(); ctx.moveTo(-230, -30); ctx.lineTo(-300, -30 + s * 70); ctx.lineTo(-250, -30 + s * 10); ctx.closePath(); ctx.fill(); ctx.stroke(); }
  ctx.fillStyle = '#2a2632'; roundRect(ctx, -90, 28, 180, 46, 12); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#ffd23f'; for (let i = 0; i < 5; i++) { ctx.beginPath(); ctx.arc(-64 + i * 32, 48, 7, 0, TAU); ctx.fill(); ctx.stroke(); }
  if (o.hatch) { ctx.fillStyle = '#ffe9a0'; ctx.fillRect(-30, 74, 60, 10 * o.hatch); ctx.strokeRect(-30, 74, 60, 10 * o.hatch); }
  ctx.restore();
}
// a scrap trooper standing in a scene
function trooperProp(x, y, o) {
  o = o || {};
  const f = Object.assign({ k: 'trooper', arm: 'gun', face: -1, aw: 1.2, st: 'idle', walk: 0, flash: 0, fl: 0, sflash: 0, aim: Math.PI, shield: 7 }, o);
  ctx.save(); ctx.translate(x, y); ctx.scale(1.4, 1.4); drawTrooper(ctx, f, STORY.t, o.th || 'yard'); ctx.restore();
  STORY.pos[o.who || 'goon'] = { x, y: y - 140 };
}
// Rusty, with Penny's bug on his pants (a tiny red light that blinks, for anyone who looks closely)
function rustyB(x, y, kind, o) {
  rusty(x, y, kind, o); if (kind === 'sleep') return;
  const f = (o && o.face) || 1;
  if (Math.sin(STORY.t * 5) > 0.75) { ctx.fillStyle = '#ff3a3a'; ctx.beginPath(); ctx.arc(x - f * 9, y - 40, 2.6, 0, TAU); ctx.fill(); }
}
function campfire(x, y, t) {
  stGlow(x, y - 40, 420, '255,150,60', 0.42 + Math.sin(t * 9) * 0.04);
  ctx.save(); ctx.translate(x, y); ctx.strokeStyle = INK; ctx.lineWidth = 3;
  ctx.fillStyle = '#6a3e22'; for (const r of [-0.35, 0.35]) { ctx.save(); ctx.rotate(r); roundRect(ctx, -34, -10, 68, 12, 5); ctx.fill(); ctx.stroke(); ctx.restore(); }
  for (const [c, s] of [['#ff6a1e', 1], ['#ffb03a', 0.7], ['#fff3a0', 0.4]]) {
    ctx.fillStyle = c; ctx.beginPath(); ctx.moveTo(-26 * s, -4);
    for (let i = 0; i <= 6; i++) { const u = i / 6, h = (i % 2 ? 40 : 70) * s * (1 + 0.2 * Math.sin(t * 13 + i * 2)); ctx.lineTo(-26 * s + u * 52 * s, -4 - h * Math.sin(u * Math.PI)); }
    ctx.closePath(); ctx.fill();
  }
  ctx.restore();
  if (Math.random() < 0.25) puff(x + rand(-14, 14), y - 50, { vx: rand(-20, 20), vy: rand(-90, -40), life: 1.2, r: 2.5, grow: -1, col: '#ffd23f', drag: 0.5 });
}
// the factory roof at night: chimney stacks against the sky, a ledge, and the city's glow
function roofScene(t) {
  ctx.save(); ctx.strokeStyle = INK; ctx.lineWidth = 4;
  for (const [cx, h] of [[-640, 420], [-470, 520], [520, 470], [700, 360]]) { ctx.fillStyle = '#2a1416'; ctx.fillRect(cx - 34, -h, 68, h); ctx.strokeRect(cx - 34, -h, 68, h); ctx.fillStyle = '#a8401c'; ctx.fillRect(cx - 38, -h - 14, 76, 14); ctx.strokeRect(cx - 38, -h - 14, 76, 14); if (Math.random() < 0.2) steam(cx, -h - 20, 1, 10, -50); }
  ctx.restore();
}
// the summit station's hall: steel walls, a long window full of snow, Megacorp's gold banner
function stationHall(t, lit) {
  ctx.save(); ctx.strokeStyle = INK; ctx.lineWidth = 5;
  ctx.fillStyle = lit ? '#4a5468' : '#1e2230'; ctx.fillRect(-1300, -620, 2600, 620);
  ctx.fillStyle = lit ? '#9ad6f0' : '#26304a'; ctx.fillRect(-900, -500, 1800, 220); ctx.strokeRect(-900, -500, 1800, 220);
  ctx.strokeStyle = 'rgba(28,18,38,.5)'; ctx.lineWidth = 6; for (let x = -900; x <= 900; x += 300) { ctx.beginPath(); ctx.moveTo(x, -500); ctx.lineTo(x, -280); ctx.stroke(); }
  ctx.fillStyle = '#fff'; for (let i = 0; i < 40; i++) { const sx = -900 + ((i * 97 + t * 60) % 1800), sy = -500 + ((i * 53 + t * 80) % 220); ctx.fillRect(sx, sy, 3, 3); }
  ctx.strokeStyle = INK; ctx.lineWidth = 4; ctx.fillStyle = '#1e1b26'; ctx.fillRect(-120, -260, 240, 180); ctx.strokeRect(-120, -260, 240, 180);
  ctx.fillStyle = '#ffd23f'; ctx.font = '400 54px "Lilita One", sans-serif'; ctx.textAlign = 'center'; ctx.fillText('M', 0, -150); ctx.font = '700 14px "JetBrains Mono", monospace'; ctx.fillText('THE BOARD', 0, -112); ctx.textAlign = 'left';
  ctx.restore();
}

/* ---------------- act one ---------------- */
STORIES.intro = () => {
  const L = seq(4.2, [
    ['nutsy', 'Rusty! RUSTY! The sun is up, the bolts are out, and you are STILL asleep!'],
    ['rusty', "Mmf. Five more minutes. Bolts don't go anywhere."],
    ['nutsy', 'Gramps says the shiny ones roll downhill by lunchtime! Come ON!', 1.2],
    ['gilt', 'Good morning, Green Valley. I am Chairman Gilt, of the Megacorp Board.'],
    ['gilt', 'Look around you. Rust. Dents. Old bots, held together with tape and hope.'],
    ['gilt', 'Megacorp believes in a shinier tomorrow. So today, everything old will be collected. And made new.'],
    ['rusty', '…Everything old?'],
    ['nutsy', "Pfft. He means junk, not us. We're VINTAGE.", 0.6],
    ['nutsy', "HEY! Put me down! I'm not junk! I'm a COLLECTIBLE!"],
    ['rusty', 'NUTSY!', 0.6],
    ['gramps', 'Rusty. Those pants of yours were built for running.'],
    ['rusty', 'Gramps… what if he is right? What if we are all just scrap?'],
    ['gramps', 'Then go and show him what scrap can do.'],
  ]);
  const T = i => L[i][0], grab = T(8) - 0.4, ship = T(3) - 2, wake = T(0) + 0.3, run = L.end;
  return { theme: 'meadow', len: run + 5.2, title: [run + 1.2, 'Get Nutsy back!', 'Chase the drone through Green Valley', 'CHAPTER 1'], lines: L,
    cam: [[0, 300, -420, 0.7], [3.6, -100, -40, 1], [T(2) + 1, -100, -40, 1], [T(3), 120, -120, 0.85], [T(6) - 0.4, 120, -120, 0.85], [T(6), -170, -40, 1.5], [T(7), -60, -40, 1], [T(10) - 0.6, 0, -60, 0.95], [T(11), -260, -40, 1.35], [T(12) + 1.4, -240, -40, 1.25], [run + 1, 300, -40, 1]],
    over(t) { cineBlack(1 - t / 1.6); cineCaption('Green Valley. Dawn.', ramp(t, 0.6, 1.2, 3.4, 4)); cineWash('255,190,140', 0.12 * (1 - clamp((t - 2) / 6, 0, 1)), 'soft-light'); },
    draw(t) {
      camKeys(this.cam, t);
      house(-420, 0);
      if (t > ship) giltScreen(ease(1500, 360, ship, ship + 3, t) + ease(0, 1200, run - 1, run + 3, t), -360, { static: t < T(3) - 0.3 });
      // Nutsy bounces about until the drone takes him
      const nx = t < grab ? 40 + Math.sin(t * 1.3) * 70 : 0, ny = t < grab ? -Math.abs(Math.sin(t * 5)) * 22 : 0;
      const carry = hop({ x: 40 + Math.sin(grab * 1.3) * 70, y: 0 }, { x: 900, y: -320 }, 160, grab + 0.3, grab + 5, t);
      if (t < grab) nutsy(nx, ny, { face: Math.cos(t * 1.3) > 0 ? 1 : -1 }); else nutsy(carry.x, carry.y, { face: 1, rot: Math.sin(t * 8) * 0.2 });
      if (t > grab - 2) drone(t < grab ? ease(1000, nx, grab - 2, grab, t) : carry.x, t < grab ? ease(-700, -110, grab - 2, grab, t) : carry.y - 110, { st: 'lock', aim: Math.PI / 2 });
      if (once('swoop', grab - 2)) SFX.track();
      if (once('grab', grab)) { SFX.hurt(); STORY.shake = 9; }
      if (t > T(10) - 0.8) gramps(ease(-760, -330, T(10) - 0.8, T(10) + 0.2, t), 0, { walk: t < T(10) + 0.2, face: 1 });
      const sad = t > T(6) && t < T(7) + 0.6;
      if (t < wake) rusty(-200, 0, 'sleep', { face: 1 });
      else if (t < T(9)) rusty(-200, 0, sad ? 'sad' : t < T(2) ? 'sit' : 'stand', { face: t > T(3) && !sad ? 1 : 1 });
      else if (t < T(9) + 1) rusty(-200, 0, 'shock', { face: 1 });
      else if (t < run) rusty(-200, 0, t > T(11) && t < T(12) ? 'sad' : 'stand', { face: t < T(10) ? 1 : -1 });
      else rusty(runOff(-200, run, t, 1), 0, 'run', { face: 1 });
      emote('rusty', 'zzz', 0.2, wake); emote('nutsy', '!', grab - 1.6, grab); emote('rusty', '!', T(9) - 0.2, T(9) + 1);
      if (once('wake', wake)) SFX.wake();
    } };
};
STORIES.out1 = () => {
  const L = seq(0.4, [
    ['mower', 'Mowing… mowing… mow… ing…'],
    ['rusty', "Nutsy's lucky acorn. He would never drop this on purpose."],
    ['gramps', 'Hm. A Mower, Mark Two. I have not seen one of these in… a long time.'],
    ['rusty', 'You know this thing?'],
    ['gramps', 'I knew the fella who designed it. Never mind. That drone went toward the Scrapyard.'],
    ['rusty', 'Gramps?'],
    ['gramps', 'Mind the Junk King, kid. He keeps anything that is not bolted down. Go on.'],
  ]);
  const T = i => L[i][0];
  return { theme: 'meadow', len: L.end + 4.4, title: [L.end + 0.6, 'Green Valley cleared!', 'Next stop: The Scrapyard', 'CHAPTER 1 COMPLETE'], lines: L,
    cam: [[0, 80, -40, 1], [T(2), 180, -60, 1.25], [T(4), 140, -60, 1.1], [T(5), -40, -40, 1.45], [T(6), 40, -40, 1.05]],
    draw(t) {
      camKeys(this.cam, t);
      bossProp('mower', 280, 0, { st: 'dazed', face: -1 }); if (Math.random() < 0.3) steam(280, -130, 1, 0, -60);
      rustyB(ease(-300, 80, 1.2, 2.4, t), 0, t < 2.4 && t > 1.2 ? 'run' : t > T(5) && t < T(6) ? 'stand' : t > T(1) && t < T(2) ? 'kneel' : 'stand', { face: t > T(3) ? -1 : 1 });
      if (t > T(2) - 1.2) gramps(ease(-800, -160, T(2) - 1.2, T(2) - 0.2, t), 0, { walk: t < T(2) - 0.2, face: t > T(4) + 1 && t < T(6) ? -1 : 1 });
      emote('rusty', '?', T(5), T(6)); emote('gramps', 'dots', T(4) + 0.6, T(5) + 0.6);
    } };
};
STORIES.ch2 = () => {
  const L = seq(3.4, [
    ['penny', 'Well, well. A customer. A rusty, broke-looking customer.'],
    ['rusty', "I'm looking for my friend. A squirrel-bot? Big tail? VERY loud?"],
    ['penny', "Haven't seen him. But you will never catch a Megacorp drone on those stock springs."],
    ['penny', "Penny Pincher. Pre-loved parts. Hold still: your first tune-up is on the house."],
    ['rusty', 'Hee! That tickles! …Thanks, Penny. Really.'],
    ['penny', "Don't thank me. Pay me. Later. With interest.", 1],
    ['king', 'HALT! Everything that lands in my yard is MINE. Including SQUIRRELS!'],
    ['rusty', "He's not yours. He's my best friend."],
    ['king', 'Then come and take him back, pants-boy. If you can climb my towers!'],
  ]);
  const T = i => L[i][0], tune = T(3) + 1.4;
  return { theme: 'yard', len: L.end + 4.2, title: [L.end + 0.4, 'The Scrapyard', 'Junk heaps, crane towers, and the Junk King', 'CHAPTER 2'], lines: L,
    cam: [[0, -900, -80, 0.9], [3, -120, -60, 1.1], [T(3), -80, -60, 1.3], [T(5) + 0.6, -60, -60, 1.1], [T(6), 500, -200, 0.8], [L.end, 400, -160, 0.85]],
    over(t) { cineCaption('The Scrapyard Market.', ramp(t, 0.4, 0.9, 2.8, 3.3)); },
    draw(t) {
      camKeys(this.cam, t);
      mkStall(120); mkCounter(120);
      const reach = t > tune - 0.8 && t < tune + 1.2;
      const hand = penny(150, -60, { face: -1, reach: reach ? { x: -110, y: -40 } : null, k: ease(0, 1, tune - 0.8, tune, t) - ease(0, 1, tune + 0.6, tune + 1.2, t) });
      if (reach && t > tune - 0.2 && t < tune + 0.6) sparks(hand.x, hand.y, 1, 0, TAU, 60, '#ff3a3a');
      if (once('tune', tune)) SFX.buy();
      bossProp('magnet', 900, 0, { my: -300 + Math.sin(t * 2) * 10, rail: -440, who: 'king' });
      const r = t < 2.6 ? ease(-1100, -120, 0, 2.6, t) : -120;
      (t > tune ? rustyB : rusty)(r, 0, t < 2.6 ? 'run' : t > tune - 0.4 && t < tune + 1 ? 'cheer' : t > T(6) && t < T(7) ? 'shock' : 'stand', { face: t > T(6) ? 1 : 1 });
      emote('king', 'angry', T(6), T(7));
    } };
};
STORIES.cinder1 = () => {
  const L = seq(1.2, [
    ['goon', "Halt, scrap. King's orders: you get squashed into a cube."],
    ['rusty', "Can we talk about this? I'm very small. I'd barely make a cube.", 2.6],
    ['cinder', "Three on one? That's just rude."],
    ['rusty', 'Whoa. WHO are you?'],
    ['cinder', "Name's Cinder. Megacorp scrapped the dojo I grew up in. I've been settling the score ever since."],
    ['cinder', "And you're the kid in the hydraulic pants. The whole yard is talking about you."],
    ['rusty', 'They are?'],
    ['cinder', "You're chasing a Megacorp drone on foot. That's either very brave or very dumb."],
    ['rusty', '…Can it be both?'],
    ['cinder', 'Ha! Best kind. Come on. Two are faster than one.'],
  ]);
  const T = i => L[i][0], drop = T(2) - 2.2, hit1 = drop + 0.5, hit2 = drop + 1.1, flee = drop + 1.5, bump = T(9) + 1.2;
  return { theme: 'yard', len: L.end + 4.6, title: [L.end + 0.8, 'Cinder joins!', 'In co-op, player two plays as Cinder', 'NEW FRIEND'], lines: L,
    cam: [[0, 0, -40, 1.2], [drop - 0.3, 0, -40, 1.2], [drop, 40, -60, 1.45], [flee + 0.4, 0, -40, 1.05], [T(4), 60, -40, 1.25], [T(8), -40, -40, 1.3], [bump, 0, -40, 1.1]],
    over(t) { cineFlash(t, drop + 0.15); cineVignette(0.35 * ramp(t, drop - 1, drop, flee, flee + 1)); },
    draw(t) {
      camKeys(this.cam, t);
      mkJunk(-620); mkJunk(640);
      // three goons close in; Cinder drops out of the sky in a ball of fire and sends two flying, the third runs
      const g1 = t < hit1 ? { x: -300, y: 0, r: 0 } : hop({ x: -300, y: 0 }, { x: -1100, y: -200 }, 260, hit1, hit1 + 1, t);
      const g2 = t < hit2 ? { x: 300, y: 0, r: 0 } : hop({ x: 300, y: 0 }, { x: 1200, y: -260 }, 300, hit2, hit2 + 1, t);
      const g3x = t < flee ? 420 : runOff(420, flee, t, 1, 700);
      trooperProp(ease(-700, g1.x, 0, 1, t), g1.y, { face: 1, aim: 0, rot: 0, flash: t > hit1 && t < hit1 + 0.1 ? 1 : 0 });
      trooperProp(ease(700, g2.x, 0, 1, t), g2.y, { face: -1, flash: t > hit2 && t < hit2 + 0.1 ? 1 : 0 });
      trooperProp(t < flee ? ease(900, 420, 0, 1.2, t) : g3x, 0, { face: t < flee ? -1 : 1, arm: 'shield', walk: t > flee ? t * 400 : 0, aw: t > flee ? 0.5 : 1.2 });
      const fall = clamp((t - (drop - 0.4)) / 0.4, 0, 1);
      if (t > drop - 0.4) {
        const pun = t > hit1 - 0.15 && t < hit1 + 0.25, kick = t > hit2 - 0.2 && t < hit2 + 0.3;
        cinder(pun ? -170 : kick ? 160 : 0, t < drop ? -600 * (1 - fall) : 0, { stance: t < drop ? 'dive' : t > T(9) + 0.6 && t < bump + 0.6 ? 'guard' : t > T(2) && t < T(4) ? 'stand' : 'guard', face: pun ? -1 : t < T(3) ? 1 : -1, punch: pun ? 1 : 0, kick: kick ? 1 : t < drop ? 1 : 0, air: t < drop, flame: t < hit2 + 0.6 ? 1.2 : 0.6 });
      }
      if (once('drop', drop)) { SFX.flamestomp(); STORY.shake = 14; sparks(0, 0, 24, -Math.PI / 2, 2.6, 560, '#ff8a2e'); }
      if (once('h1', hit1)) { SFX.punch(); STORY.shake = 6; sparks(-300, -60, 10, Math.PI, 1.2, 400, '#ffd23f'); }
      if (once('h2', hit2)) { SFX.punch(); STORY.shake = 6; sparks(300, -60, 10, 0, 1.2, 400, '#ffd23f'); }
      if (once('bump', bump)) { SFX.flamejump(); sparks(-90, -110, 14, -Math.PI / 2, 3, 300, '#ff8a2e'); }
      rusty(-90, 0, t < drop ? 'kneel' : t < flee + 0.4 ? 'shock' : t > bump - 0.2 && t < bump + 0.8 ? 'cheer' : 'stand', { face: 1 });
      emote('rusty', '!', drop, drop + 1.2); emote('goon', '!', flee - 0.2, flee + 1);
    } };
};
STORIES.out2 = () => {
  const L = seq(0.4, [
    ['king', 'My… beautiful… junk…'],
    ['nutsy', "RUSTY! Up here! They're taking me to the factory!"],
    ['rusty', "Hang on, Nutsy! I'm coming!"],
    ['nutsy', "Who's the guy with the FLAMING HANDS?!"],
    ['cinder', 'A friend! Hold on tight, squirrel!'],
    ['nutsy', '…A friend?'],
  ]);
  const T = i => L[i][0];
  return { theme: 'yard', len: L.end + 4.4, title: [L.end + 0.6, 'The Scrapyard cleared!', 'Next stop: The Assembly Line', 'CHAPTER 2 COMPLETE'], lines: L,
    cam: [[0, 0, -80, 1], [T(1), 100, -260, 0.9], [T(5), 300, -300, 1.2], [L.end + 0.6, 200, -100, 0.9]],
    draw(t) {
      camKeys(this.cam, t);
      bossProp('magnet', 360, 0, { my: -36, rail: -440, st: 'stuck', who: 'king' });
      const cx = ease(-500, 1400, T(1) - 0.6, L.end + 2, t), cy = -380;
      drone(cx - 60, cy - 150); drone(cx + 60, cy - 150);
      ctx.strokeStyle = INK; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(cx - 60, cy - 130); ctx.lineTo(cx, cy - 120); ctx.lineTo(cx + 60, cy - 130); ctx.stroke();
      nutsy(cx, cy - 4, { face: -1 }); cage(cx, cy, false);
      rustyB(t < T(2) + 1.4 ? -280 : runOff(-280, T(2) + 1.4, t, 1), 0, t < T(2) + 1.4 ? (t > T(1) ? 'shock' : 'stand') : 'run', { face: 1 });
      cinder(t < T(4) + 0.8 ? -420 : runOff(-420, T(4) + 0.8, t, 1), 0, { run: t > T(4) + 0.8, stance: 'guard', face: 1 });
      emote('nutsy', '!', T(1), T(2)); emote('nutsy', '?', T(5), T(5) + 1.6);
    } };
};
STORIES.ch3 = () => {
  const L = seq(0.6, [
    ['press', 'QUOTA! One squirrel, scheduled for recycling at five o’clock SHARP.'],
    ['cinder', 'Five o’clock. What time is it now?'],
    ['rusty', 'Ten to.'],
    ['cinder', 'We should run.'],
    ['press', 'EVERYTHING is on schedule. I AM the schedule. Line four: SPEED UP!'],
  ]);
  const T = i => L[i][0], slam = T(4) + 0.4;
  return { theme: 'factory', len: L.end + 4, title: [L.end + 0.2, 'The Assembly Line', 'Conveyors, crushers and molten slag', 'CHAPTER 3'], lines: L,
    cam: [[0, 200, -160, 0.85], [T(1), -300, -40, 1.35], [T(3) + 0.8, -300, -40, 1.35], [T(4) + 0.4, 200, -160, 0.9]],
    draw(t) {
      camKeys(this.cam, t);
      const sl = t > slam && t < slam + 1;
      bossProp('press', 380, 0, { hy: -400, hammers: [{ x: 100, y: sl ? ease(-340, -54, slam, slam + 0.2, t) : -340, st: sl ? 'hold' : 'idle' }, { x: 640, y: -340, st: 'idle' }], who: 'press' });
      if (once('slam', slam + 0.2)) { SFX.slam(1); STORY.shake = 10; }
      rustyB(ease(-800, -240, 0, 2, t), 0, t < 2 ? 'run' : 'stand', { face: t > T(1) && t < T(3) ? -1 : 1 });
      cinder(ease(-1000, -380, 0.2, 2.2, t), 0, { run: t < 2.2, stance: t > T(3) ? 'guard' : 'stand', face: 1 });
      emote('press', 'angry', T(0), T(1)); emote('rusty', 'dots', T(3), T(3) + 1.2);
    } };
};
STORIES.camp1 = () => {
  const L = seq(3.8, [
    ['rusty', 'Cinder? How did you learn to fight like that?'],
    ['cinder', 'Master Ember. An old furnace-bot. He ran a dojo in the Ashlands, for strays like me.'],
    ['cinder', 'Megacorp called his dojo "obsolete". They hauled him off to be recycled. I was out buying noodles.'],
    ['rusty', "I'm sorry."],
    ['cinder', "Don't be sorry. Be fast. …What about you? Why the pants?", 0.6],
    ['rusty', 'Gramps built them. He built me too, out of… whatever he could find.'],
    ['rusty', 'Sometimes I think the pants are the only good part of me. That without them, I am just—'],
    ['cinder', 'Scrap?', 0.8],
    ['cinder', "Fire doesn't care what it burns, Rusty. Old wood burns the brightest."],
    ['rusty', "…That's either very wise or very weird."],
    ['cinder', 'Can it be both?', 1.4],
    ['rusty', "What's that beeping?"],
    ['cinder', 'Noodle delivery. Get some sleep. Big day tomorrow.'],
  ]);
  const T = i => L[i][0], beep = T(11) - 1.4;
  return { theme: 'factory', len: L.end + 3.6, lines: L,
    cam: [[0, 0, -300, 0.75], [3.6, 0, -60, 1.05], [T(5), 40, -50, 1.3], [T(7), 120, -50, 1.55], [T(9), 0, -50, 1.25], [beep, 140, -60, 1.6], [L.end + 2, 0, -100, 0.95]],
    over(t) { cineBlack(1 - t / 1.4); cineCaption('The factory roof. Night.', ramp(t, 0.5, 1, 3, 3.6)); cineWash('20,30,90', 0.38, 'multiply'); cineVignette(0.55); cineBlack(ramp(t, L.end + 1.4, L.end + 3.4, 99, 100)); },
    draw(t) {
      camKeys(this.cam, t);
      roofScene(t);
      campfire(0, 0, t);
      rustyB(-140, 0, t > T(6) && t < T(8) ? 'slump' : t > T(9) && t < T(10) ? 'cheer' : 'sit', { face: 1 });
      const glance = t > beep && t < T(12) + 1;
      cinder(150, 0, { stance: t > T(1) && t < T(4) ? 'sad' : glance ? 'arms' : 'knee', face: glance && t < T(11) ? 1 : -1, flame: 0.35, look: glance ? 0.2 : 0 });
      if (glance && Math.sin(t * 10) > 0) { ctx.fillStyle = '#ff3a3a'; ctx.beginPath(); ctx.arc(150 + 14, -40, 3, 0, TAU); ctx.fill(); }
      if (once('beep', beep)) { tone(1800, 0.05, 'square', 0.04, 1, 0, 0); tone(1800, 0.05, 'square', 0.04, 1, 0.12, 0); }
      emote('cinder', 'dots', T(12) + 1.2, L.end + 1.6);
    } };
};
STORIES.out3 = () => {
  const L = seq(0.4, [
    ['press', 'Production… has… stopped…'],
    ['nutsy', "Rusty! They're flying me up to the TOP FLOOR!"],
    ['rusty', 'Megacorp Labs. Of course it is the top floor.'],
    ['cinder', 'It is always the top floor.'],
  ]);
  const T = i => L[i][0];
  return { theme: 'factory', len: L.end + 4.4, title: [L.end + 0.6, 'The Assembly Line cleared!', 'Next stop: Megacorp Labs', 'CHAPTER 3 COMPLETE'], lines: L,
    cam: [[0, 0, -120, 1], [T(1), 200, -500, 0.75], [T(2), -260, -60, 1.3], [L.end, -200, -100, 1]],
    draw(t) {
      camKeys(this.cam, t);
      bossProp('press', 340, 0, { hy: -150, st: 'open', who: 'press' });
      const k = clamp((t - 1.6) / 6, 0, 1), cx = -100 + k * 700, cy = -280 - k * 700;
      drone(cx - 60, cy - 150); drone(cx + 60, cy - 150);
      ctx.strokeStyle = INK; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(cx - 60, cy - 130); ctx.lineTo(cx, cy - 120); ctx.lineTo(cx + 60, cy - 130); ctx.stroke();
      nutsy(cx, cy - 4, { face: -1 }); cage(cx, cy, false);
      rustyB(-260, 0, t > T(2) ? 'point' : 'shock', { face: 1 });
      cinder(-420, 0, { stance: t > T(3) ? 'arms' : 'guard', face: 1 });
    } };
};
STORIES.ch4 = () => {
  const L = seq(0.6, [
    ['chrome', 'Ah. The rust bucket in the ridiculous trousers. And… a hothead.'],
    ['rusty', "They're not ridiculous. They're HYDRAULIC."],
    ['cinder', "And I'm not a hothead. I'm a WARMhead."],
    ['chrome', 'Security! Recycle them both. And polish the floor afterwards.'],
  ]);
  const T = i => L[i][0];
  return { theme: 'lab', len: L.end + 4, title: [L.end + 0.2, 'Megacorp Labs', 'Lifts, lasers, and the boss upstairs', 'CHAPTER 4'], lines: L,
    cam: [[0, 300, -200, 0.95], [T(1), -240, -50, 1.4], [T(2), -380, -50, 1.4], [T(3), 100, -150, 0.9]],
    draw(t) {
      camKeys(this.cam, t);
      bossProp('ceo', 330, 0, { cy: -300 + Math.sin(t * 2) * 10, who: 'chrome' });
      if (t > T(3) + 0.4) { drone(ease(1000, 520, T(3) + 0.4, T(3) + 1.8, t), -420); drone(ease(-1000, -560, T(3) + 0.4, T(3) + 1.8, t), -460); }
      rustyB(ease(-800, -230, 0, 2, t), 0, t < 2 ? 'run' : 'stand', { face: 1 });
      cinder(ease(-1000, -380, 0.2, 2.2, t), 0, { run: t < 2.2, stance: 'guard', face: 1, flame: t > T(2) && t < T(3) ? 1.3 : 0.6 });
    } };
};
STORIES.ending = () => {
  const L = seq(0.4, [
    ['chrome', 'Impossible! Beaten by a pair of PANTS?!'],
    ['rusty', 'Nutsy!'],
    ['nutsy', "Rusty! I knew you'd come! I KNEW it! I told the drone, I said—"],
    ['rusty', "Hey… your chrome is peeling off, Mr. Dome. You're just rusty underneath."],
    ['chrome', '…Everyone is, kid. The Chairman just has thicker paint.', 1],
    ['gilt', 'Mr. Dome. You have been a great disappointment. You are fired.'],
    ['chrome', 'Sir, I can expla—'],
    ['gilt', 'And you. Little rust bucket. Do keep running. It is so much easier to collect things that come to me.', 1.2],
    ['cinder', '…Creepy.'],
    ['nutsy', 'So! Who is your new best friend, Rusty?'],
    ['rusty', 'Nutsy, this is Cinder. He saved my bolts. Like, four times.'],
    ['nutsy', 'Oh. Great. That is great. Really.', 0.8],
    ['gramps', 'Come on home, all of you. Even you, Dome. Scrap pie for everyone.'],
  ]);
  const T = i => L[i][0], freed = T(1) + 0.3, holo = T(5) - 1.4, holoOff = T(8) - 0.6;
  return { theme: 'lab', len: L.end + 5, title: [L.end + 1, 'Nutsy is home!', 'But who is Chairman Gilt?', 'CHAPTER 4 COMPLETE'], lines: L,
    cam: [[0, 100, -60, 1], [T(2), -120, -50, 1.3], [T(3), 200, -60, 1.25], [holo, 160, -120, 1.05], [T(7), 240, -160, 1.4], [T(8), 0, -60, 1], [T(9), -200, -50, 1.4], [T(12), -60, -60, 1]],
    over(t) { cineWash('60,140,255', 0.12 * ramp(t, holo, holo + 0.5, holoOff, holoOff + 0.5), 'soft-light'); },
    draw(t) {
      camKeys(this.cam, t);
      ctx.save(); ctx.translate(420, 0); bossProp('ceo', 0, 0, { cy: -58, st: 'stunned', who: 'chrome' }); ctx.restore();
      if (t > T(3)) { const pe = clamp((t - T(3)) / 2, 0, 1); ctx.save(); ctx.globalAlpha = pe; ctx.fillStyle = '#9a4a22'; for (const [px, py, pr] of [[406, -128, 8], [432, -134, 6], [440, -108, 7]]) { ctx.beginPath(); ctx.arc(px, py, pr, 0, TAU); ctx.fill(); } ctx.restore(); }
      if (t > holo && t < holoOff + 0.6) { const a = Math.min(clamp((t - holo) / 0.5, 0, 1), clamp((holoOff + 0.6 - t) / 0.6, 0, 1)); gilt(220, 0, { holo: true, holoA: 0.8 * a, pose: t > T(7) ? 'point' : 'stand', face: -1 }); }
      if (once('holo', holo)) SFX.zip();
      const jump = hop({ x: 60, y: -6 }, { x: -130, y: -40 }, 120, freed + 0.5, freed + 1.2, t);
      if (t < freed) nutsy(60, -6, { face: -1 }); else nutsy(t < freed + 1.2 ? jump.x : -130, t < freed + 1.2 ? jump.y : -40 - Math.abs(Math.sin(t * 6)) * 4, { face: t > T(9) && t < T(12) ? 1 : -1 });
      cage(60, 0, t > freed); if (once('open', freed)) SFX.buy();
      rusty(-200, 0, t > freed + 1.2 && t < T(3) ? 'hug' : t > T(5) && t < T(8) ? 'shock' : 'stand', { face: 1 });
      cinder(-420, 0, { stance: t > holo && t < holoOff ? 'guard' : 'arms', face: 1, flame: t > T(8) && t < T(9) ? 1.3 : 0.5 });
      if (t > T(12) - 1) gramps(ease(-900, -620, T(12) - 1, T(12), t), 0, { walk: t < T(12), face: 1 });
      emote('nutsy', 'heart', T(2), T(3)); emote('chrome', 'dots', T(4) + 0.4, T(5)); emote('nutsy', 'dots', T(11), T(12));
      if (once('win', L.end + 1)) SFX.win();
    } };
};
STORIES.ch5 = () => {
  const L = seq(3.6, [
    ['nutsy', 'You and Cinder are pretty close, huh.'],
    ['rusty', 'He is SO cool. He knows kung fu. With FIRE.'],
    ['nutsy', 'I know. I watched. From inside a cage. Again.'],
    ['rusty', 'Nutsy, I came to get you. I always come to get you.'],
    ['nutsy', 'That is the thing, Rusty. You ALWAYS have to come and get me.'],
    ['nutsy', 'Just once, I would like to be the one who comes to get YOU.', 1.4],
    ['gramps', 'Kids! Bad news from Maple Hollow. The Board has sent in a harvester.'],
    ['chrome', 'They are cutting down the whole forest to heat their mountain station. I have seen the plans. It is very drafty.'],
    ['rusty', 'Nutsy… you coming?'],
    ['nutsy', '…Yeah. Somebody has to keep an eye on you.'],
  ]);
  const T = i => L[i][0];
  return { theme: 'autumn', len: L.end + 4.4, title: [L.end + 0.6, 'Maple Hollow', 'Gusty orchards and Harvester Hank', 'CHAPTER 5'], lines: L,
    cam: [[0, -300, -400, 0.8], [3.4, -320, -190, 1.4], [T(4), -330, -200, 1.6], [T(6) - 0.4, -330, -200, 1.6], [T(6), -200, -120, 0.95], [T(8), -320, -190, 1.35]],
    over(t) { cineCaption('Rusty Town. That evening.', ramp(t, 0.5, 1, 3, 3.5)); cineWash('255,140,90', 0.2, 'soft-light'); },
    draw(t) {
      camKeys(this.cam, t);
      house(-320, 0);
      // the two of them on the roof, legs dangling; Nutsy hops down at the end
      const jump = hop({ x: -250, y: -175 }, { x: -120, y: 0 }, 60, T(9) + 1, T(9) + 1.6, t);
      rustyB(-380, -168, t > T(3) && t < T(6) + 0.8 ? 'slump' : 'sit', { face: 1 });
      if (t < T(9) + 1) nutsy(-250, -175, { face: t > T(0) && t < T(6) ? -1 : 1 }); else nutsy(jump.x, jump.y, { face: 1 });
      if (t > T(6) - 1) gramps(ease(-900, -560, T(6) - 1, T(6), t), 0, { walk: t < T(6), face: 1 });
      if (t > T(7) - 1.4) bossProp('ceo', -10, 0, { cy: ease(-800, -260, T(7) - 1.4, T(7), t) + Math.sin(t * 2) * 8, who: 'chrome' });
      emote('rusty', 'dots', T(5) + 1, T(6)); emote('nutsy', 'dots', T(2) + 1, T(3));
    } };
};
STORIES.out5 = () => {
  const L = seq(0.4, [
    ['hank', 'Harvest… season… over…'],
    ['nutsy', 'Rusty, look! A Megacorp cable car, going up the mountain!'],
    ['cinder', "Frostbite Peaks. The Board's station is right at the top."],
    ['rusty', 'How do you know that?'],
    ['cinder', '…Lucky guess. Grab a scarf.'],
  ]);
  const T = i => L[i][0];
  return { theme: 'autumn', len: L.end + 4.4, title: [L.end + 0.6, 'Maple Hollow cleared!', 'Next stop: Frostbite Peaks', 'CHAPTER 5 COMPLETE'], lines: L,
    cam: [[0, 100, -100, 1], [T(1), 200, -400, 0.8], [T(3), -300, -60, 1.35], [T(4), -460, -60, 1.6], [L.end, -300, -100, 1]],
    draw(t) {
      camKeys(this.cam, t);
      ctx.strokeStyle = INK; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(-1400, -300); ctx.lineTo(1400, -820); ctx.stroke();
      const k = clamp((t - 1.6) / 9, 0, 1), cx = -900 + k * 2000, cy = -300 - (cx + 1400) / 2800 * 520;
      ctx.save(); ctx.translate(cx, cy); ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, 40); ctx.stroke();
      ctx.fillStyle = '#ff4fa8'; roundRect(ctx, -46, 40, 92, 60, 10); ctx.fill(); ctx.stroke(); ctx.fillStyle = '#cfefff'; ctx.fillRect(-36, 50, 72, 24); ctx.strokeRect(-36, 50, 72, 24); ctx.restore();
      bossProp('harvester', 360, 0, { st: 'dazed', face: -1, who: 'hank' });
      nutsy(-120, 0, { face: 1 });
      rustyB(-280, 0, t > T(3) ? 'stand' : 'point', { face: t > T(3) - 0.2 && t < T(4) + 1 ? -1 : 1 });
      cinder(-460, 0, { stance: t > T(4) ? 'arms' : 'guard', face: 1, look: t > T(3) && t < T(4) ? -0.3 : 0 });
      emote('nutsy', '!', T(1), T(2)); emote('rusty', '?', T(3), T(4)); emote('cinder', 'dots', T(3) + 0.8, T(4));
    } };
};
STORIES.penny1 = () => {
  const L = seq(3.8, [
    ['gilt', 'Report, Miss Pincher.'],
    ['penny', 'He is on the mountain. The Icicle Caverns. Your signal is as strong as ever, Chairman.'],
    ['gilt', 'Splendid. Every upgrade you sell him tells me exactly where he is. You have earned your keep.'],
    ['penny', 'And the market? You said the bulldozers would stay away. My stall has been here forty years.'],
    ['gilt', 'A deal is a deal. Bring him to the summit, and your little stall stays… pre-loved.', 1.2],
    ['penny', '…Forty years.', 1.2],
    ['penny', 'Sorry, kid. No refunds.'],
  ]);
  const T = i => L[i][0], off = T(5) - 0.8;
  return { theme: 'yard', len: L.end + 3.6, lines: L,
    cam: [[0, 0, -200, 0.8], [3.4, 40, -100, 1.25], [T(2), 140, -140, 1.45], [T(4), 60, -110, 1.3], [T(5), 110, -110, 1.75], [L.end + 2, 110, -110, 1.9]],
    over(t) { cineBlack(1 - t / 1.4); cineCaption('Meanwhile, at the Scrapyard Market.', ramp(t, 0.5, 1, 3, 3.6)); cineWash('30,20,70', 0.42, 'multiply'); cineVignette(0.6); cineBlack(ramp(t, L.end + 1, L.end + 3.4, 99, 100)); },
    draw(t) {
      camKeys(this.cam, t);
      mkStall(120); mkCounter(120);
      // the call: a little projector on the counter, Gilt standing on it the size of a teacup
      if (t > 2 && t < off) { const a = Math.min(clamp((t - 2) / 0.4, 0, 1), clamp((off - t) / 0.4, 0, 1)); gilt(20, -100, { holo: true, holoA: 0.8 * a, s: 0.55, face: 1, pose: t > T(4) ? 'spread' : 'stand' }); }
      ctx.fillStyle = '#3a3448'; ctx.strokeStyle = INK; ctx.lineWidth = 3; roundRect(ctx, 6, -108, 28, 9, 3); ctx.fill(); ctx.stroke();
      if (once('ring', 2)) { tone(1400, 0.08, 'square', 0.03, 1, 0, 0); tone(1400, 0.08, 'square', 0.03, 1, 0.2, 0); }
      if (once('hang', off)) SFX.click();
      penny(170, -60, { face: -1, look: t > off ? 2 : -1 });
      // rain on the awning
      if (Math.random() < 0.6) puff(rand(-700, 700), -700, { vx: -30, vy: 900, life: 0.9, r: 1.4, col: '#9ab4d8', drag: 0 });
    } };
};
STORIES.ch6 = () => {
  const L = seq(0.6, [
    ['yeti', 'HALT. ARCTIC SECURITY. Unauthorised trousers detected.'],
    ['rusty', "They're hydraulic."],
    ['nutsy', 'He says that to everyone.'],
    ['yeti', 'Thermal scan: one squirrel. One rust bucket. One… extremely hot individual.'],
    ['cinder', 'Thank you.'],
    ['yeti', 'Initiating SNOWBALL PROTOCOL.'],
  ]);
  const T = i => L[i][0];
  return { theme: 'winter', len: L.end + 4, title: [L.end + 0.2, 'Frostbite Peaks', 'Ice, cable lifts and the Board’s station', 'CHAPTER 6'], lines: L,
    cam: [[0, 200, -200, 0.9], [T(1), -200, -50, 1.3], [T(2) + 0.8, -200, -50, 1.3], [T(3), 200, -220, 1.1], [T(3) + 1.4, 200, -220, 1.1], [T(4), -400, -50, 1.5], [T(4) + 0.8, -400, -50, 1.5], [T(5), 100, -160, 0.9]],
    draw(t) {
      camKeys(this.cam, t);
      bossProp('yeti', 360, 0, { cy: -300 + Math.sin(t * 2) * 12, who: 'yeti' });
      nutsy(ease(-760, -110, 0.3, 2.3, t), 0, { face: 1 });
      rustyB(ease(-800, -240, 0, 2, t), 0, t < 2 ? 'run' : 'stand', { face: 1 });
      cinder(ease(-1000, -410, 0.2, 2.2, t), 0, { run: t < 2.2, stance: t > T(4) && t < T(5) ? 'bow' : 'guard', face: 1 });
      emote('yeti', 'angry', T(5), T(5) + 2);
    } };
};
STORIES.finale = () => {
  const A = seq(0.4, [
    ['yeti', 'Protocol… melting…'],
    ['gilt', 'Bravo. Bravo! The Board has voted, and we surrender. Come up to the summit station. Let us make peace.'],
    ['chrome', 'The Board NEVER surrenders. It is literally in the bylaws.'],
    ['penny', 'Kid! Thank goodness. I know a back way into the station. A service tunnel. Follow me.'],
    ['rusty', 'Penny? You came all the way up here for us?'],
    ['penny', "Don't make it weird.", 1.6],
  ]);
  const s2 = A.end + 2.6;
  const B = seq(s2 + 1.8, [
    ['penny', 'This way. Mind the step. It is… very dark in here.', 1.4],
    ['gilt', 'Welcome, welcome. Right on time. Thank you, Miss Pincher.'],
    ['rusty', '…Penny?'],
    ['penny', 'I am sorry, Rusty. He was going to flatten the whole market.'],
    ['gilt', 'Every spring, every boost, every shiny little upgrade she bolted onto you came with one of these.'],
    ['gilt', 'I always knew exactly where you were.', 0.8],
    ['gilt', 'And Gasket. My old chief engineer. It has been such a long time.'],
    ['rusty', 'Gramps? What is he talking about?'],
    ['gilt', 'He has not told you? Who do you think built Megacorp’s very first recycler?'],
    ['gramps', 'Rusty, I—'],
    ['gilt', 'Take him. I have a use for those old hands.', 1],
    ['cinder', 'HEY! GOLDILOCKS!', 1.6],
    ['gilt', 'Temper, temper.', 1.2],
    ['rusty', 'GRAMPS!', 1.8],
  ]);
  const s3 = B.end + 1.4;
  const C = seq(s3 + 1.6, [
    ['nutsy', 'Rusty…'],
    ['rusty', 'Everybody lied to me. Penny. Gramps. Everybody.'],
    ['cinder', 'Not everybody.'],
  ]);
  const L = [...A, ...B, ...C], TA = i => A[i][0], TB = i => B[i][0], TC = i => C[i][0];
  const lights = TB(1) - 0.6, cageT = TB(5) + 0.6, take = TB(10) + 0.8, punch = TB(11) + 0.4, fly = TB(12) + 1.5;
  return { theme: 'winter', len: C.end + 6, title: [C.end + 1.6, 'Just Scrap', 'Gramps has been taken.', 'END OF ACT ONE'], lines: L,
    cam: [[0, 200, -100, 1], [TA(1), 240, -170, 0.85], [TA(2), 120, -120, 1.15], [TA(3), -100, -60, 1.25], [TA(5) + 1, -120, -60, 1.3],
      [s2, 0, -80, 0.9], [TB(1), 260, -160, 1.25], [TB(2), -200, -60, 1.7], [TB(3), 40, -100, 1.35], [TB(4), 260, -240, 1.5], [TB(6), 140, -120, 1.1],
      [TB(8), 300, -220, 1.45], [TB(9), -440, -80, 1.6], [take, 0, -200, 0.85], [punch - 0.6, -120, -80, 1.25], [punch + 0.8, 80, -110, 0.85], [fly - 0.3, 160, -150, 0.85], [fly + 1.4, 200, -330, 0.78],
      [s3, -100, -60, 1.2], [TC(1), -140, -50, 1.5], [TC(2), -60, -60, 1.35], [C.end + 2, -60, -80, 1.1]],
    over(t) {
      cineBlack(ramp(t, A.end + 0.6, s2 - 0.4, s2 + 0.4, s2 + 1.2));
      cineCaption('The Summit Station.', ramp(t, s2 + 0.6, s2 + 1, s2 + 2.4, s2 + 2.8));
      cineFlash(t, lights); cineFlash(t, punch);
      cineWash('30,40,90', 0.35 * ramp(t, s3 - 0.6, s3 + 0.4, 999, 1000), 'multiply'); cineVignette(0.5 * ramp(t, TB(1), TB(2), 999, 1000));
      cineBlack(ramp(t, s3 - 1, s3 - 0.4, s3, s3 + 0.8));
    },
    draw(t) {
      camKeys(this.cam, t);
      if (t < s2) {
        // on the mountain: the Yeti down, Gilt's airship screen, Penny out of breath
        bossProp('yeti', 460, 0, { cy: -58, st: 'stunned', who: 'yeti' });
        if (t > TA(1) - 1.6) giltScreen(ease(1400, 360, TA(1) - 1.6, TA(1) - 0.2, t), -380, { pose: 'spread' });
        if (t > TA(2) - 1.2) bossProp('ceo', 40, 0, { cy: ease(-800, -250, TA(2) - 1.2, TA(2), t) + Math.sin(t * 2) * 8, who: 'chrome' });
        if (t > TA(3) - 1.6) penny(ease(-1200, -420, TA(3) - 1.6, TA(3) - 0.2, t), 0, { face: 1 });
        if (t > 2) gramps(-640, 0, { face: 1 });
        nutsy(-120, 0, { face: -1 });
        rustyB(-240, 0, t > TA(4) && t < TA(5) ? 'shock' : 'stand', { face: t > TA(3) ? -1 : 1 });
        cinder(-20, 0, { stance: 'arms', face: -1 });
        emote('chrome', 'dots', TA(2) + 1, TA(3));
        return;
      }
      if (t < s3) {
        // inside: dark, then the lights slam on: Gilt, his guards, Penny stepping away
        const lit = t > lights;
        stationHall(t, lit);
        if (lit) {
          trooperProp(520, 0, { face: -1, th: 'winter', arm: 'rifle' }); trooperProp(-760, 0, { face: 1, th: 'winter', arm: 'shield' });
          const gx = t < fly - 0.6 ? 280 : ease(280, 280, 0, 1, t);
          if (t < fly + 0.4) gilt(gx, t < fly - 0.4 ? 0 : ease(0, -500, fly - 0.4, fly + 0.4, t), { face: -1, pose: t > TB(4) && t < TB(6) ? 'chip' : t > TB(10) && t < punch ? 'point' : t > TB(1) && t < TB(2) ? 'spread' : 'stand', look: -0.5 });
          if (t > take - 1.4) giltShip(ease(1400, 300, take - 1.4, take, t) + ease(0, 1200, fly + 0.4, fly + 3, t), -700 + ease(0, -200, fly + 0.4, fly + 3, t), { hatch: t > take - 0.2 && t < fly + 0.6 ? 1 : 0 });
        }
        const pz = t < lights ? ease(-500, -120, s2, TB(0) + 2, t) : ease(-120, 80, TB(3), TB(3) + 1, t);
        penny(pz, 0, { face: t > TB(3) ? -1 : 1, look: t > TB(3) ? -2 : 0 });
        // the cage drops on Rusty, then Cinder blows it open
        const cy = t < cageT ? -900 : ease(-900, 0, cageT, cageT + 0.25, t), broke = t > punch;
        rustyB(-200, 0, t > TB(2) && t < TB(4) ? 'sad' : t > cageT && t < cageT + 1 ? 'shock' : t > TB(13) ? 'point' : t > TB(7) && t < TB(9) ? 'shock' : 'stand', { face: 1 });
        if (t > cageT - 0.1 && !broke) cage(-200, cy, false);
        if (once('cage', cageT + 0.25)) { SFX.slam(1); STORY.shake = 12; }
        if (broke && t < punch + 1) for (let i = 0; i < 4; i++) { const k = (t - punch) * 900; ctx.strokeStyle = '#8a8296'; ctx.lineWidth = 6; ctx.beginPath(); ctx.moveTo(-200 + (i - 1.5) * 30 + (i - 1.5) * k * 0.3, -40 - k * 0.2 + k * k * 0.0004); ctx.lineTo(-200 + (i - 1.5) * 30 + (i - 1.5) * k * 0.3, -110 - k * 0.2 + k * k * 0.0004); ctx.stroke(); }
        if (once('punch', punch)) { SFX.flamestomp(); STORY.shake = 14; sparks(-200, -60, 26, 0, TAU, 520, '#ff8a2e'); }
        nutsy(-380, 0, { face: 1 });
        cinder(t < punch - 0.4 ? -560 : ease(-560, -280, punch - 0.4, punch, t), 0, { stance: t > punch - 0.4 && t < punch + 0.6 ? 'guard' : 'guard', punch: t > punch - 0.1 && t < punch + 0.4 ? 1 : 0, face: 1, flame: t > TB(11) ? 1.4 : 0.7 });
        // Gramps, taken by two drones up to the ship
        const gp = t < take ? { x: -620, y: 0 } : hop({ x: -620, y: 0 }, { x: 300, y: -620 }, 120, take, fly, t);
        if (t < fly) { gramps(gp.x, gp.y, { face: 1 }); if (t > take - 0.8) { drone(gp.x - 50, gp.y - 210); drone(gp.x + 50, gp.y - 210); } }
        if (!lit) stDark(pz + 40, -100, 340, 0.92);
        if (once('lights', lights)) { SFX.slam(0.6); STORY.shake = 4; }
        emote('rusty', '!', cageT, cageT + 1); emote('gramps', 'dots', TB(9) + 1, TB(10)); emote('penny', 'dots', TB(3) + 1.2, TB(4));
        return;
      }
      // after: snow, the empty hall, the three of them
      stationHall(t, true);
      if (Math.random() < 0.5) puff(rand(-900, 900), -620, { vx: rand(-30, 30), vy: 120, life: 4, r: 3, col: '#ffffff', drag: 0 });
      rustyB(-140, 0, 'kneel', { face: 1 });
      nutsy(-280, 0, { face: 1 });
      cinder(40, 0, { stance: t > TC(2) ? 'stand' : 'arms', face: -1, flame: 0.3 });
      if (t > TC(2) + 1.4 && Math.sin(t * 10) > 0) { ctx.fillStyle = '#ff3a3a'; ctx.beginPath(); ctx.arc(40 - 14, -40, 3, 0, TAU); ctx.fill(); }
      emote('nutsy', 'dots', TC(0) + 1, TC(1));
      if (once('end', C.end + 1.6)) SFX.slam(0.4);
    } };
};

// the theater: act one's scenes, renamed, with the new ones slotted in where they happen
(() => {
  const name = { intro: ['Shiny Is Better', 'The story begins'], out1: ['A Mark Two', 'After Mower Max'], ch2: ['First One Is Free', 'Chapter 2 begins'], out2: ['A Friend?', 'After the Junk King'],
    ch3: ['Ten to Five', 'Chapter 3 begins'], out3: ['Always the Top Floor', 'After Foreman Press'], ch4: ['Warmhead', 'Chapter 4 begins'], ending: ['Thicker Paint', 'After Chrome Dome'],
    ch5: ['Just Once', 'Chapter 5 begins'], out5: ['Lucky Guess', 'After Harvester Hank'], ch6: ['An Extremely Hot Individual', 'Chapter 6 begins'], finale: ['Just Scrap', 'The end of act one'] };
  for (const s of THEATER) if (name[s.id]) { s.name = name[s.id][0]; s.sub = name[s.id][1]; }
  const after = (id, add) => { const i = THEATER.findIndex(s => s.id === id); if (i >= 0) THEATER.splice(i + 1, 0, add); };
  after('ch2', { id: 'cinder1', name: 'Three on One', sub: 'Meeting Cinder' });
  after('ch3', { id: 'camp1', name: 'Old Wood Burns Brightest', sub: 'A night on the factory roof' });
  after('out5', { id: 'penny1', name: 'No Refunds', sub: 'Meanwhile, at the market' });
})();
// scenes that play the first time you start a level (js/main.js startLevel asks)
const SAGA_BEFORE = { sy3: 'cinder1', al4: 'camp1', fp3: 'penny1' };
function sagaBefore(lv, go) {
  const id = SAGA_BEFORE[lv.id]; if (!id || SAVE.seen[id] || !STORIES[id]) return false;
  playStory(id, go); return true;
}

/* ---------------- the intercom ----------------
   Two faces on a radio: Rusty in the left corner, whoever is calling in the right, the words in between. It never
   stops the game. Calls (COMMS) fire once each (SAVE.seen['c:' + id]) on: the start of a level (lv + start), passing a
   point in it (lv + x), or a test of the game (when(s)), and can say who calls by what has happened so far. */
const COMM = { q: [], cur: null, t: 0, chars: 0, el: null, ev: {}, other: null };
function commEl() {
  if (COMM.el) return COMM.el;
  const el = document.createElement('div'); el.id = 'comm';
  el.innerHTML = '<canvas class="cface l" width="120" height="120"></canvas><div class="ctxt"><b></b><p></p></div><canvas class="cface r" width="120" height="120"></canvas>';
  document.body.appendChild(el); COMM.el = el; return el;
}
function comm(lines) { for (const l of lines) COMM.q.push(l); }
function commFace(c, who) {
  if (who === 'rusty') {   // (the dialog box's Rusty is framed for a square: in the round, centre the head)
    const d = 2, g = c.getContext('2d'); c.width = c.height = 72 * d; g.setTransform(d, 0, 0, d, 0, 0); g.fillStyle = '#e8f6ff'; g.fillRect(0, 0, 72, 72);
    const p = standPose(); p.face = 1; p.pants = SAVE.wear; const h = headLocal(p); g.translate(33, 40); g.scale(1.45, 1.45); g.translate(-h.x, -h.y); drawBot(g, p); return;
  }
  if (who === 'static') { const g = c.getContext('2d'); c.width = c.height = 144; for (let i = 0; i < 300; i++) { g.fillStyle = Math.random() < 0.5 ? '#ddd' : '#333'; g.fillRect(Math.random() * 144, Math.random() * 144, 8, 4); } return; }
  drawPortrait(c, who);
}
function commShow(line) {
  const el = commEl(), [who, text] = line, right = who !== 'rusty';
  if (right && COMM.other !== who) { COMM.other = who; commFace(el.querySelector('.cface.r'), who); }
  if (!el.dataset.rusty) { el.dataset.rusty = 1; commFace(el.querySelector('.cface.l'), 'rusty'); }
  el.querySelector('b').textContent = CAST[who].name; el.querySelector('p').textContent = '';
  el.classList.toggle('rtalk', !right); el.classList.toggle('otalk', right); el.classList.add('on'); document.body.classList.add('comm');
  COMM.cur = line; COMM.t = 0; COMM.chars = 0;
}
function commHide() { if (COMM.el) COMM.el.classList.remove('on'); document.body.classList.remove('comm'); COMM.cur = null; COMM.other = null; if (COMM.el) delete COMM.el.dataset.rusty; }
function commStep(dt) {
  if (!COMM.cur) { if (COMM.q.length) { const nx = COMM.q.shift(); if (nx[0] === 'rusty' && COMM.q.length) { const o = COMM.q.find(l => l[0] !== 'rusty'); if (o) { COMM.other = o[0]; commFace(commEl().querySelector('.cface.r'), o[0]); } } commShow(nx); } return; }
  const [who, text] = COMM.cur, before = Math.floor(COMM.chars);
  COMM.t += dt; COMM.chars = Math.min(text.length, COMM.chars + dt * voiceRate(who));
  const now = Math.floor(COMM.chars);
  for (let k = before; k < now; k++) voiceBlip(who, text, k, 0.55);   // (each caller in their own voice, a bit quieter: it is a radio)
  COMM.el.querySelector('p').textContent = text.slice(0, now);
  if (COMM.t > text.length / voiceRate(who) + 1.5 + text.length / 60) {
    if (COMM.q.length) { const nx = COMM.q.shift(); commShow(nx); } else commHide();
  }
}
const met = () => !!SAVE.seen.cinder1, rescued = () => !!SAVE.seen.ending, betrayed = () => !!SAVE.seen.finale;
// who gives a tip: Gramps at first, Cinder once you have met him, Gramps again once Cinder has turned (act two's end),
// and Nutsy, the lookout now, once he has found Rusty again (act three)
const tipper = () => met() && !SAVE.seen.out12 ? 'cinder' : SAVE.seen.ch13 ? 'nutsy' : 'gramps';
const near = (s, test, d) => s.foes.some(f => !f.dead && test(f) && Math.abs(f.x - s.P.x) < (d || 700) && Math.abs(f.y - s.P.y) < 400);
const COMMS = [
  // Gramps on his old radio, in Green Valley
  { id: 'gv1', lv: 'gv1', start: 1.5, lines: () => [['gramps', 'Testing… testing… Is this thing on? Kid, it is Gramps. I rigged your antenna to my old radio.'], ['rusty', 'Gramps! Any sign of Nutsy?'], ['gramps', 'The drone went east. So run east. Fast. You are good at fast.']] },
  { id: 'gv3', lv: 'gv3', x: 1600, lines: () => [['gramps', 'A tip from an old bot: hold DOWN on a downhill and you slide like a greased gear.'], ['rusty', 'Wheee?'], ['gramps', 'Wheee.']] },
  { id: 'gv5', lv: 'gv5', start: 2, lines: () => [['gramps', 'The Crystal Caverns. I used to come down here to think. Back when I had a lot to think about.'], ['rusty', 'About what?'], ['gramps', '…Mind the bats, kid.']] },
  { id: 'gvb', lv: 'gvb', start: 4, lines: () => [['gramps', 'That is a Mower, Mark Two. Hit it where the blades are not.'], ['rusty', 'Where are the blades not?'], ['gramps', 'Behind. Always behind.']] },
  // Penny gets onto the channel. (She has her ways.)
  { id: 'sy1', lv: 'sy1', start: 2, lines: () => [['penny', 'Psst. Pants-boy. It is Penny, from the market. Gears you pick up spend just fine at my stall.'], ['rusty', 'How did you get on this channel?'], ['penny', 'I have my ways. Pre-loved ways.']] },
  { id: 'stock1', lv: 'al1', start: 6, lines: () => [['penny', 'New stock at the stall! A Six-Shooter: six shots, very fast, and then a nice long think.'], ['rusty', 'How much?'], ['penny', 'More than you have. Less than you will.']] },
  { id: 'stock2', lv: 'ml1', start: 5, lines: () => [['penny', 'Lever Repeater, just in. Riot shields? It laughs at riot shields. Ha. Ha. Like that.'], ['rusty', 'Penny, are you okay?'], ['penny', 'I am selling things. I am always okay when I am selling things.']] },
  { id: 'stock3', lv: 'mh1', start: 5, lines: () => [['penny', 'Everything is on sale this week. …Where are you right now, by the way? Just curious.'], ['rusty', 'Maple Hollow?'], ['penny', 'Course you are. Course you are.']] },
  // Cinder, from the yard on: tips for the new stuff, and banter
  { id: 'gunner', when: s => near(s, f => f.k === 'trooper' && (f.aw || 0) > 0.3), lines: () => [[tipper(), 'Scrap Gunner. When its eye goes red, it is about to shoot. Do not be where it is looking.'], ['rusty', 'Where should I be?'], [tipper(), 'Above it. Stomp it flat.']] },
  { id: 'mech', when: s => near(s, f => f.k === 'mech', 900), lines: () => [[tipper(), 'A mech. Armoured in front, soft behind. Slide under the ball and get round the back.'], ['rusty', 'Soft behind. Got it.']] },
  { id: 'shield', when: s => near(s, f => f.k === 'trooper' && f.arm === 'shield', 800), lines: () => [[tipper(), 'Riot shield. Go over it, get behind it, or hit it with something HEAVY.'], ['rusty', 'Like what?'], [tipper(), 'The Lever Repeater. Or a blade. Or, you know. Fire.']] },
  { id: 'rifle', when: s => near(s, f => f.k === 'trooper' && f.arm === 'rifle', 1100), lines: () => [[tipper(), 'See a red line? That is a marksman lining you up. Break the line before the line breaks you.']] },
  { id: 'brute', when: s => near(s, f => f.k === 'trooper' && f.arm === 'brute', 700), lines: () => [[tipper(), 'Brute, coming in close. Shotgun. Keep your distance or keep moving.'], ['rusty', 'Can I keep both?'], [tipper(), 'That is the spirit.']] },
  { id: 'reload', ev: 'reload', when: () => met(), lines: () => [['cinder', 'Count your shots, Rusty. Reloading in a firefight is how bots turn into toasters.'], ['rusty', 'Noted. No toasters.']] },
  { id: 'al1', lv: 'al1', start: 2, when: () => met(), lines: () => [['cinder', 'Conveyor belts. Run with them, not against them. Unless you like jogging on the spot.'], ['rusty', 'Is this a dojo lesson?'], ['cinder', 'Everything is a dojo lesson.']] },
  { id: 'al3', lv: 'al3', x: 2400, when: () => met(), lines: () => [['cinder', 'Master Ember used to say: the fire you fear is the fire you feed.'], ['rusty', 'What does that mean?'], ['cinder', 'No idea. He said it a lot, though.']] },
  { id: 'ml2', lv: 'ml2', x: 1800, when: () => met() && !betrayed(), lines: () => [['cinder', 'Rusty, the lift is on your left. Take it up and—'], ['static', '…Agent C. Agent C, confirm your position…'], ['cinder', 'Sorry. Crossed wires. Megacorp radios, ugh.'], ['rusty', 'Who is Agent C?'], ['cinder', 'No idea. Lift. Left. Go.']] },
  { id: 'ml4', lv: 'ml4', start: 3, when: () => met(), lines: () => [['cinder', 'Server Spire. Nutsy is somewhere above us. Ready?'], ['rusty', 'What if I am not?'], ['cinder', 'Then go anyway. That is what ready feels like.']] },
  // Nutsy, home again and finding a radio of his own
  { id: 'mh2', lv: 'mh2', start: 2, when: () => rescued(), lines: () => [['nutsy', 'Rusty! I found a radio! Can you hear me? Over!'], ['rusty', 'Loud and clear, Nutsy.'], ['nutsy', 'I am keeping watch from a tree. If you see a harvester: it is big, it is red, and RUN. Over!']] },
  { id: 'mh4', lv: 'mh4', x: 2000, when: () => rescued(), lines: () => [['nutsy', 'Rusty, you are doing great. I mean it. Over.'], ['rusty', 'Thanks, Nutsy.'], ['nutsy', 'I am just saying. Somebody should say it. Over and out.']] },
  { id: 'fp1', lv: 'fp1', start: 2, lines: () => [['chrome', 'This is Chrome. Former CEO. Current… houseguest. The summit station has a back door. I designed it. I think.'], ['rusty', 'You think?'], ['chrome', 'I had people for thinking.']] },
  { id: 'fp5', lv: 'fp5', x: 1500, when: () => met(), lines: () => [['cinder', 'Almost at the top. Whatever is up there… I have got your back, Rusty.'], ['rusty', 'I know you do.']] },
];
function commTriggers(s) {
  const lv = G.level; if (!lv || G.bossIntro) return;
  const t = s.stats.time;
  for (const c of COMMS) {
    const key = 'c:' + c.id; if (SAVE.seen[key]) continue;
    if (c.lv && c.lv !== lv.id) continue;
    if (c.start !== undefined && t < c.start) continue;
    if (c.x !== undefined && s.P.x < c.x) continue;
    if (c.ev && !COMM.ev[c.ev]) continue;
    if (c.when && !c.when(s)) continue;
    if (c.lv === undefined && c.when === undefined && c.ev === undefined) continue;
    SAVE.seen[key] = 1; saveGame(); comm(c.lines()); break;
  }
  COMM.ev = {};
}
let commLast = 0;
function commTick(now) {
  requestAnimationFrame(commTick);
  const dt = Math.min(0.1, (now - (commLast || now)) / 1000); commLast = now;
  if (COMM.lv !== G.level) { COMM.lv = G.level; COMM.q.length = 0; if (COMM.cur) commHide(); }   // a new level: no calls left over
  if (G.mode === 'play' && !G.paused && G.sim && G.level && !G.hub) { if (G.sim.state === 'play') commTriggers(G.sim); commStep(dt); }
  else if (G.mode !== 'play' && (COMM.cur || COMM.q.length)) { COMM.q.length = 0; commHide(); }
}
requestAnimationFrame(commTick);
// events the intercom listens for (the renderer eats s.ev every frame: look first)
const _sagaHandleEvents = handleEvents;
handleEvents = function (s) { try { for (const e of s.ev) if (!e.p2) COMM.ev[e.k] = true; } catch (er) { /* never break the game */ } return _sagaHandleEvents.apply(this, arguments); };

// the dialog-box faces of the new cast
const _sagaPortrait = drawPortrait;
drawPortrait = function (c, who) {
  if (who !== 'cinder' && who !== 'gilt' && who !== 'goon') return _sagaPortrait(c, who);
  const d = 2, g = c.getContext('2d'); c.width = 72 * d; c.height = 72 * d; g.setTransform(d, 0, 0, d, 0, 0);
  g.fillStyle = who === 'gilt' ? '#2a1e10' : '#e8f6ff'; g.fillRect(0, 0, 72, 72);
  g.save();
  if (who === 'cinder') { g.translate(35, 40 + 86 * 2.3); g.scale(2.3, 2.3); drawCinderFig(g, { t: STORY.t || 0, stance: 'stand', flame: 0 }); }
  else if (who === 'gilt') { g.translate(36, 290); g.scale(1.55, 1.55); giltFig(g, { t: 0 }); }
  else { g.translate(36, 168); g.scale(1.9, 1.9); drawTrooper(g, { arm: 'gun', face: 1, aw: 1.2, st: 'idle', walk: 0, flash: 0, fl: 0, sflash: 0, aim: 0, shield: 0 }, 0, 'yard'); }
  g.restore();
};
