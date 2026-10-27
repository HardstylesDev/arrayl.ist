/* rusty.pants: cutscenes. The story, the cast, and a little engine to play them (same idea as craft.wars' cutscenes).
   Every js/ file is a plain script sharing one top-level scope; index.html loads them in order.
   A story is { theme, len, lines: [[start, who, text]], title: [start, name, sub, kicker], draw(t) }.
   draw() places the cast with ease()/hop() over time, in world pixels with the ground at y = 0.
   Space, Enter, a click or a tap finishes the line being typed, or jumps to the next; Skip (or Esc) ends it.

   The story has been rewritten: act one (chapters 1-6) in js/saga.js, act two (7-12) in js/saga2.js and act three
   (13-18, and the end) in js/saga3.js. Those replace the scenes below of the same names; the old story's scenes here
   are only kept for the engine, the cast, the props and the shop's buying scenes.
   The old story: Chrome Dome, CEO of Megacorp, is "upgrading" Green Valley, which means recycling every scrap robot in it.
   His drone snatches Nutsy, Rusty's squirrel-bot best friend. Rusty chases the trail through the Scrapyard and the
   factory to the top floor of Megacorp Labs, beating a boss at the end of each chapter. Gramps runs the shop.
   Part two: the Megacorp Board is still out there, cutting down Maple Hollow to heat its station on Frostbite Peaks.
   Part four (chapters 9-17): golden tickets signed "R." keep waking up strange bosses; R is Ringmaster Rex, of Megacorp's
   forgotten Entertainment Division, who only ever wanted an audience. */
"use strict";
const CAST = {
  rusty:  { name: 'Rusty', voice: 520 },
  nutsy:  { name: 'Nutsy', voice: 980 },
  gramps: { name: 'Gramps Gasket', voice: 300 },
  chrome: { name: 'Chrome Dome', voice: 220 },
  mower:  { name: 'Mower Max', voice: 160 },
  king:   { name: 'The Junk King', voice: 140 },
  press:  { name: 'Foreman Press', voice: 120 },
  hank:   { name: 'Harvester Hank', voice: 150 },
  yeti:   { name: 'Yeti-9000', voice: 110 },
  kraken: { name: 'Admiral Kraken', voice: 140 },
  baron:  { name: 'The Storm Baron', voice: 170 },
  penny:  { name: 'Penny Pincher', voice: 260 },   // runs the junk stall in the Scrapyard Market (the shop scenes)
  // the second adventure
  drill:  { name: 'Drill Sergeant', voice: 180 },
  owl:    { name: 'Nocturna', voice: 340 },
  knight: { name: 'Sir Rustalot', voice: 200 },
  golem:  { name: 'Magmaw', voice: 90 },
  idol:   { name: 'The Drowned Idol', voice: 100 },
  bee:    { name: 'Queen Bzzz', voice: 700 },
  angler: { name: 'The Angler', voice: 130 },
  ghost:  { name: 'Count Flicker', voice: 420 },
  rex:    { name: 'Ringmaster Rex', voice: 260 },
};
const STORY = { id: null, def: null, t: 0, done: null, line: -1, chars: 0, talk: null, pos: {}, fx: {}, blip: 0 };
const ease = (a, b, t0, t1, t) => { const k = clamp((t - t0) / (t1 - t0), 0, 1); return a + (b - a) * k * k * (3 - 2 * k); };
const hop = (a, b, h, t0, t1, t) => { const k = clamp((t - t0) / (t1 - t0), 0, 1); return { x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k - Math.sin(k * Math.PI) * h, k }; };
const once = (name, t0) => { if (STORY.t >= t0 && !STORY.fx[name]) { STORY.fx[name] = true; return true; } return false; };

/* ---------------- the cast ---------------- */
// Rusty in a few poses (all built on the in-game stick figure)
/* ---------------- voices ----------------
   Everybody talks in blips, each in a voice of their own: f the middle of their pitch, wave the sound, spread how far
   their pitch wanders (each letter always lands on the same note, so a word always sounds the same), rate how fast they
   type out (letters a second), len how long a blip rings, every how many letters blip, slide what a blip does (above 1
   rises, below falls), and extras: vib (a second voice a touch off, for a wobble or a buzz), echo (a quieter repeat),
   hiss (a puff of noise with it: steam, sparks, bubbles), q (a question mark lifts the end of a line). */
const VOICES = {
  rusty:  { f: 520, wave: 'square', spread: 0.22, rate: 44, len: 0.045, every: 2, slide: 1.05 },
  nutsy:  { f: 980, wave: 'square', spread: 0.34, rate: 56, len: 0.032, every: 2, slide: 1.25 },
  gramps: { f: 250, wave: 'triangle', spread: 0.14, rate: 32, len: 0.07, every: 3, slide: 0.94, vib: 1.03 },
  chrome: { f: 220, wave: 'sawtooth', spread: 0.07, rate: 40, len: 0.05, every: 2, slide: 1, vol: 0.016 },
  gilt:   { f: 175, wave: 'sine', spread: 0.05, rate: 33, len: 0.09, every: 3, slide: 0.98, echo: 0.07, vol: 0.05 },
  cinder: { f: 410, wave: 'square', spread: 0.16, rate: 50, len: 0.028, every: 2, slide: 0.9, hiss: 3200 },
  penny:  { f: 300, wave: 'sawtooth', spread: 0.24, rate: 46, len: 0.04, every: 2, slide: 1.1, vol: 0.016 },
  mower:  { f: 160, wave: 'sawtooth', spread: 0.05, rate: 30, len: 0.08, every: 3, slide: 1, vib: 1.5 },
  king:   { f: 140, wave: 'square', spread: 0.2, rate: 48, len: 0.05, every: 2, slide: 0.92 },
  press:  { f: 120, wave: 'square', spread: 0.08, rate: 54, len: 0.04, every: 2, slide: 1, hiss: 1400 },
  hank:   { f: 150, wave: 'sawtooth', spread: 0.12, rate: 46, len: 0.05, every: 2, slide: 1, vib: 1.06 },
  yeti:   { f: 110, wave: 'sine', spread: 0.1, rate: 36, len: 0.08, every: 3, slide: 1, echo: 0.05 },
  kraken: { f: 140, wave: 'triangle', spread: 0.25, rate: 38, len: 0.07, every: 2, slide: 0.8, hiss: 700 },
  baron:  { f: 170, wave: 'sawtooth', spread: 0.18, rate: 42, len: 0.06, every: 2, slide: 1.1, echo: 0.09 },
  drill:  { f: 180, wave: 'square', spread: 0.12, rate: 58, len: 0.03, every: 2, slide: 1, vib: 1.8 },
  owl:    { f: 340, wave: 'triangle', spread: 0.2, rate: 36, len: 0.09, every: 3, slide: 0.75 },
  knight: { f: 200, wave: 'triangle', spread: 0.15, rate: 40, len: 0.06, every: 2, slide: 1, echo: 0.06 },
  golem:  { f: 90, wave: 'sine', spread: 0.1, rate: 24, len: 0.14, every: 3, slide: 0.9, hiss: 500 },
  idol:   { f: 100, wave: 'sine', spread: 0.08, rate: 24, len: 0.14, every: 3, slide: 1, echo: 0.12 },
  bee:    { f: 700, wave: 'square', spread: 0.2, rate: 56, len: 0.035, every: 2, slide: 1, vib: 1.04 },
  angler: { f: 130, wave: 'sine', spread: 0.3, rate: 34, len: 0.09, every: 2, slide: 0.7, hiss: 900 },
  ghost:  { f: 420, wave: 'sine', spread: 0.25, rate: 34, len: 0.11, every: 3, slide: 1.2, vib: 1.02, echo: 0.1 },
  rex:    { f: 260, wave: 'square', spread: 0.3, rate: 52, len: 0.04, every: 2, slide: 1.15 },
  sheriff: { f: 150, wave: 'triangle', spread: 0.12, rate: 28, len: 0.08, every: 3, slide: 0.88 },
  goon:   { f: 130, wave: 'square', spread: 0.06, rate: 44, len: 0.04, every: 2, slide: 1, vib: 1.5 },
  static: { f: 90, wave: 'sawtooth', spread: 0.4, rate: 40, len: 0.03, every: 2, slide: 1, hiss: 5000 },
};
const voiceOf = who => VOICES[who] || { f: (CAST[who] && CAST[who].voice) || 300, wave: 'square', spread: 0.2, rate: 42, len: 0.045, every: 2, slide: 1 };
const voiceRate = who => voiceOf(who).rate;
// one blip for the letter at text[i] (vol: 1 in a cutscene, quieter on the intercom)
function voiceBlip(who, text, i, vol) {
  const V = voiceOf(who), ch = text[i] || '';
  if (!/[a-z0-9]/i.test(ch) || i % V.every) return;
  const code = ch.toLowerCase().charCodeAt(0), step = ((code * 7) % 9) - 4, loud = /[A-Z]/.test(ch) && text.slice(Math.max(0, i - 2), i + 3) === text.slice(Math.max(0, i - 2), i + 3).toUpperCase();
  // a question lifts the last few blips of a line; shouting (capitals) is louder and a little higher
  const ask = /\?\s*$/.test(text) && i > text.length - 6, f = V.f * (1 + step * V.spread / 4) * (loud ? 1.12 : 1) * (ask ? 1.25 : 1);
  const v = (V.vol || 0.025) * (vol === undefined ? 1 : vol) * (loud ? 1.5 : 1), vowel = 'aeiou'.includes(ch.toLowerCase()) ? 1.3 : 1;
  tone(f, V.len * vowel, V.wave, v, ask ? 1.2 : V.slide, 0, 0);
  if (V.vib) tone(f * V.vib, V.len * vowel, V.wave, v * 0.6, V.slide, 0, 0);
  if (V.echo) tone(f, V.len * vowel, V.wave, v * 0.4, V.slide, V.echo, 0);
  if (V.hiss && Math.random() < 0.5) noise(V.len * 1.2, v * 1.4, V.hiss, 0, 1.5, 'bandpass', 0.4);
}
function rustyPose(kind, t) {
  const p = standPose();
  if (kind === 'run') {
    const q = t * 16;
    p.legs = [0, 1].map(i => { const a = q + i * Math.PI; return [Math.sin(a) * 0.9, 0.15 + Math.max(0, Math.cos(a)) * 1.5]; });
    p.arms = [0, 1].map(i => { const a = q + i * Math.PI; return [-Math.sin(a) * 1.0 + 0.2, 1.2]; }); p.lean = 0.3; p.hipY = -12 - Math.abs(Math.sin(q)) * 3;
  } else if (kind === 'sleep') { Object.assign(p, { lean: 0.45, hipY: 9, legs: [[1.35, 0.55], [1.25, 0.7]], arms: [[1.1, -0.2], [0.9, -0.1]], head: 0.55 + Math.sin(t * 1.6) * 0.05, eyes: 1 }); }
  else if (kind === 'shock') { Object.assign(p, { lean: -0.15, hipY: -15, legs: [[0.35, 0.1], [-0.35, 0.1]], arms: [[2.6, 0.3], [-2.6, -0.3]], head: -0.3, wide: 1 }); }
  else if (kind === 'point') { Object.assign(p, { lean: 0.12, arms: [[1.55, 0], [-0.3, 0.4]], legs: [[0.35, 0.1], [-0.3, 0.1]] }); }
  else if (kind === 'cheer') { const b = Math.abs(Math.sin(t * 6)); Object.assign(p, { hipY: -12 - b * 8, arms: [[2.5 + b * 0.2, 0.3], [-2.5 - b * 0.2, -0.3]], legs: [[0.25, 0.3 * b], [-0.25, 0.3 * b]] }); }
  else if (kind === 'crouch') { Object.assign(p, { lean: 0.35, hipY: 2, legs: [[1.25, 2.3], [0.9, 2.0]], arms: [[1.2, 0.6], [0.6, 0.8]] }); }
  // sitting on the ground (hips down on it, knees up, arms resting on them), down on one knee, and sitting slumped
  else if (kind === 'sit') { Object.assign(p, { lean: -0.04 + Math.sin(t * 1.4) * 0.015, hipY: 18, legs: [[1.95, 1.05], [1.75, 0.95]], arms: [[1.35, 0.55], [1.15, 0.65]], head: 0.08 }); }
  else if (kind === 'kneel') { Object.assign(p, { lean: 0.14, hipY: 4, legs: [[1.5, 1.5], [-0.15, -1.35]], arms: [[0.9, 0.7], [0.2, 0.3]], head: 0.2 }); }
  else if (kind === 'slump') { Object.assign(p, { lean: 0.38, hipY: 18, legs: [[1.9, 1.15], [1.7, 1.0]], arms: [[1.55, 0.25], [1.3, 0.35]], head: 0.6, eyes: 0.4 }); }
  else if (kind === 'hug') { Object.assign(p, { lean: 0.15, arms: [[1.3, 1.1], [1.1, 1.2]] }); }
  else if (kind === 'sad') { Object.assign(p, { lean: 0.06, hipY: -11, head: 0.5, arms: [[0.06, 0.08], [-0.04, 0.08]], legs: [[0.1, 0.05], [-0.08, 0.05]] }); }
  else if (kind === 'shuffle') {
    const q = t * 7;
    p.legs = [0, 1].map(i => { const a = q + i * Math.PI; return [Math.sin(a) * 0.45, 0.1 + Math.max(0, Math.cos(a)) * 0.6]; });
    Object.assign(p, { arms: [[0.06, 0.08], [-0.04, 0.08]], head: 0.5, hipY: -12 - Math.abs(Math.sin(q)) * 1.5 });
  }
  else { p.hipY = -12 + Math.sin(t * 2.4) * 0.7; p.eyes = (t % 3.1) < 0.12 ? 1 : 0; }
  return p;
}
function rusty(x, y, kind, o) {
  o = o || {};
  const t = STORY.t, talk = STORY.talk === 'rusty';
  if (talk && kind === 'stand') kind = 'point';
  const p = Object.assign(rustyPose(kind, t), { face: o.face || 1, pants: o.pants || SAVE.wear, look: o.look, gun: o.gun || null, aim: o.aim === undefined ? null : o.aim, swing: o.swing, kick: o.kick || 0, flash: !!o.flash });
  STORY.pos.rusty = { x, y: y - 120 };
  ctx.save(); ctx.translate(x, y - (talk ? Math.abs(Math.sin(t * 12)) * 3 : 0)); ctx.rotate(o.rot || 0); ctx.scale(1.5, 1.5); ctx.translate(0, -16);
  drawBot(ctx, p); ctx.restore();
}
// Nutsy: a little squirrel-bot with a huge spring-coil tail
function nutsy(x, y, o) {
  o = o || {};
  const t = STORY.t, talk = STORY.talk === 'nutsy', f = o.face || 1;
  y -= talk ? Math.abs(Math.sin(t * 14)) * 4 : 0;
  STORY.pos.nutsy = { x, y: y - 70 };
  ctx.save(); ctx.translate(x, y); ctx.scale(f * 1.3, 1.3); ctx.rotate(o.rot || 0);
  // tail: a big fluffy S of copper coils
  ctx.beginPath(); ctx.moveTo(-8, -10); ctx.bezierCurveTo(-40, -6, -44, -40, -26, -50); ctx.bezierCurveTo(-8, -60, -6, -36, -18, -32); ctx.bezierCurveTo(-30, -28, -22, -16, -8, -18); ctx.closePath();
  ctx.fillStyle = '#e07a35'; ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = 3; ctx.stroke();
  ctx.strokeStyle = '#ffb066'; ctx.lineWidth = 2; for (let i = 0; i < 4; i++) { ctx.beginPath(); ctx.arc(-24 + i * 3, -24 - i * 6, 5, 0, Math.PI); ctx.stroke(); }
  // body, feet, head, ears
  ctx.fillStyle = '#b9b0a2'; ctx.strokeStyle = INK; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.ellipse(0, -14, 12, 14, 0, 0, TAU); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#f4ece0'; ctx.beginPath(); ctx.ellipse(3, -12, 6, 8, 0, 0, TAU); ctx.fill();
  ctx.fillStyle = INK; ctx.beginPath(); ctx.ellipse(-5, -1, 6, 3, 0, 0, TAU); ctx.ellipse(6, -1, 6, 3, 0, 0, TAU); ctx.fill();
  ctx.fillStyle = '#b9b0a2'; ctx.beginPath(); ctx.arc(4, -36, 12, 0, TAU); ctx.fill(); ctx.stroke();
  for (const ex of [-4, 8]) { ctx.beginPath(); ctx.moveTo(ex - 4, -44); ctx.lineTo(ex, -56); ctx.lineTo(ex + 4, -44); ctx.closePath(); ctx.fill(); ctx.stroke(); }
  ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.arc(9, -38, 5, 0, TAU); ctx.fill(); ctx.stroke();
  ctx.fillStyle = INK; ctx.beginPath(); ctx.arc(10.5, -38, 2.4, 0, TAU); ctx.fill();
  ctx.fillStyle = '#5a3a28'; ctx.beginPath(); ctx.arc(15, -33, 2.2, 0, TAU); ctx.fill();
  if (talk) { ctx.beginPath(); ctx.arc(11, -29, 2.5, 0, Math.PI); ctx.fill(); }
  // the lucky acorn-bolt
  if (o.acorn !== false) { ctx.fillStyle = '#c88a4a'; ctx.beginPath(); ctx.arc(14, -16, 4.5, 0, TAU); ctx.fill(); ctx.stroke(); ctx.fillStyle = '#8a8296'; ctx.fillRect(11, -23, 6, 4); }
  ctx.restore();
}
// Gramps Gasket: an old robot with a cane, round specs and a great white mustache
function gramps(x, y, o) {
  o = o || {};
  const t = STORY.t, talk = STORY.talk === 'gramps', f = o.face || 1, walk = o.walk ? Math.sin(t * 10) : 0;
  STORY.pos.gramps = { x, y: y - 150 };
  ctx.save(); ctx.translate(x, y - (talk ? Math.abs(Math.sin(t * 10)) * 3 : 0)); ctx.scale(f * 1.5, 1.5);
  ctx.strokeStyle = INK; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  // legs and cane
  ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(-4, -30); ctx.lineTo(-6 + walk * 4, 0); ctx.moveTo(4, -30); ctx.lineTo(6 - walk * 4, 0); ctx.stroke();
  ctx.strokeStyle = '#8a5a32'; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(24, 0); ctx.lineTo(22, -42); ctx.quadraticCurveTo(22, -50, 14, -48); ctx.stroke();
  // overalls body
  ctx.fillStyle = '#3e6ab8'; ctx.strokeStyle = INK; ctx.lineWidth = 3; roundRect(ctx, -14, -66, 28, 38, 7); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#ffd23f'; ctx.beginPath(); ctx.arc(-7, -56, 2.5, 0, TAU); ctx.arc(7, -56, 2.5, 0, TAU); ctx.fill();
  ctx.lineWidth = 3.5; ctx.beginPath(); ctx.moveTo(10, -60); ctx.lineTo(18, -48); ctx.lineTo(16, -46); ctx.stroke();
  // head: a boxy old model, leaning forward
  ctx.save(); ctx.translate(4, -80); ctx.rotate(0.12);
  ctx.fillStyle = '#c9c3cf'; roundRect(ctx, -16, -16, 32, 28, 6); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.ellipse(6, -10, 9, 4, 0.1, 0, TAU); ctx.ellipse(-6, -10, 8, 4, -0.1, 0, TAU); ctx.fill(); ctx.stroke();
  for (const ex of [-6, 7]) { ctx.beginPath(); ctx.arc(ex, -2, 5, 0, TAU); ctx.fillStyle = 'rgba(200,240,255,.7)'; ctx.fill(); ctx.stroke(); ctx.fillStyle = INK; ctx.beginPath(); ctx.arc(ex + 1, -2, 1.8, 0, TAU); ctx.fill(); }
  ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.moveTo(-14, 8); ctx.quadraticCurveTo(-6, 0, 0, 5); ctx.quadraticCurveTo(6, 0, 16, 8); ctx.quadraticCurveTo(6, 14, 0, 9); ctx.quadraticCurveTo(-6, 14, -14, 8); ctx.fill(); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(-2, -16); ctx.lineTo(-4, -26); ctx.stroke(); ctx.fillStyle = '#ff5f6f'; ctx.beginPath(); ctx.arc(-4, -27, 3, 0, TAU); ctx.fill(); ctx.stroke();
  ctx.restore();
  ctx.restore();
}
// Chrome Dome on the screen of the Megacorp blimp
function blimp(x, y, o) {
  o = o || {};
  const t = STORY.t, talk = STORY.talk === 'chrome';
  STORY.pos.chrome = { x, y: y - 120 };
  ctx.save(); ctx.translate(x, y + Math.sin(t * 1.4) * 6);
  ctx.strokeStyle = INK; ctx.lineWidth = 5;
  ctx.fillStyle = '#5a5468'; ctx.beginPath(); ctx.ellipse(0, -110, 210, 70, 0, 0, TAU); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#4a4458'; ctx.beginPath(); ctx.moveTo(180, -120); ctx.lineTo(250, -170); ctx.lineTo(240, -110); ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#ff4fa8'; ctx.fillRect(-160, -116, 320, 12);
  ctx.fillStyle = '#ffffff'; ctx.font = '400 30px "Lilita One", sans-serif'; ctx.textAlign = 'center'; ctx.fillText('MEGACORP', 0, -128); ctx.textAlign = 'left';
  // the screen hanging underneath
  ctx.beginPath(); ctx.moveTo(-60, -44); ctx.lineTo(-60, -20); ctx.moveTo(60, -44); ctx.lineTo(60, -20); ctx.lineWidth = 4; ctx.stroke();
  ctx.fillStyle = '#1c1226'; roundRect(ctx, -90, -24, 180, 120, 10); ctx.fill(); ctx.lineWidth = 5; ctx.stroke();
  ctx.save(); roundRect(ctx, -82, -16, 164, 104, 6); ctx.clip();
  ctx.fillStyle = o.static ? '#888' : '#2a6ac8'; ctx.fillRect(-82, -16, 164, 104);
  if (!o.static) chromeHead(0, 70, 1.15, talk, t); else for (let i = 0; i < 40; i++) { ctx.fillStyle = Math.random() < 0.5 ? '#fff' : '#333'; ctx.fillRect(-82 + Math.random() * 164, -16 + Math.random() * 104, 6, 3); }
  ctx.restore();
  ctx.restore();
}
function chromeHead(x, y, s, talk, t, peel) {
  ctx.save(); ctx.translate(x, y); ctx.scale(s, s);
  ctx.fillStyle = '#2b2638'; ctx.beginPath(); ctx.moveTo(-40, 30); ctx.lineTo(-34, 4); ctx.lineTo(34, 4); ctx.lineTo(40, 30); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#ff4fa8'; ctx.beginPath(); ctx.moveTo(0, 4); ctx.lineTo(-6, 16); ctx.lineTo(0, 30); ctx.lineTo(6, 16); ctx.closePath(); ctx.fill();
  const gr = ctx.createRadialGradient(-12, -40, 4, 0, -28, 40); gr.addColorStop(0, '#ffffff'); gr.addColorStop(0.4, '#d8e2ee'); gr.addColorStop(1, '#8a96aa');
  ctx.fillStyle = gr; ctx.strokeStyle = INK; ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(0, -28, 34, 0, TAU); ctx.fill(); ctx.stroke();
  if (peel) { ctx.fillStyle = '#9a4a22'; for (const [px, py, pr] of [[-14, -46, 9], [10, -50, 6], [16, -22, 7], [-20, -24, 5]]) { ctx.beginPath(); ctx.arc(px, py, pr * peel, 0, TAU); ctx.fill(); } }
  ctx.fillStyle = INK; ctx.beginPath(); ctx.arc(-12, -26, 3.5, 0, TAU); ctx.fill();
  ctx.beginPath(); ctx.arc(12, -26, 9, 0, TAU); ctx.fillStyle = 'rgba(200,240,255,.6)'; ctx.fill(); ctx.stroke(); ctx.fillStyle = INK; ctx.beginPath(); ctx.arc(12, -26, 3.5, 0, TAU); ctx.fill();
  ctx.fillStyle = '#4a3a5a'; ctx.beginPath(); ctx.moveTo(-18, -12); ctx.quadraticCurveTo(-8, -20, 0, -14 + (talk ? Math.sin(t * 20) * 2 : 0)); ctx.quadraticCurveTo(8, -20, 18, -12); ctx.quadraticCurveTo(8, -8, 0, -11); ctx.quadraticCurveTo(-8, -8, -18, -12); ctx.fill(); ctx.lineWidth = 2; ctx.stroke();
  ctx.restore();
}
// the boss and other robots, borrowed from the game's own drawings
function bossProp(kind, x, y, o) {
  o = o || {};
  const t = STORY.t, f = Object.assign({ k: kind, x, y, ay: y, face: o.face || -1, flash: 0, t, hp: 1, max: 1 }, o);
  if (kind === 'mower') { f.st = o.st || 'idle'; f.w = 190; f.h = 104; drawMower(ctx, f, t); }
  if (kind === 'magnet') { f.ax0 = x - 600; f.ax1 = x + 600; f.rail = o.rail || y - 560; f.my = o.my || f.rail + 90; f.open = o.st === 'stuck'; f.st = o.st || 'track'; drawMagnet(ctx, f, t, G.sim || { P: { x: 0, y: 0 } }); }
  if (kind === 'press') { f.hy = o.hy || y - 430; f.st = o.st || 'attack'; f.open = f.st === 'open'; f.hammers = o.hammers || [-1, 1].map(s => ({ x: x + s * 260, y: y - 340, st: 'idle' })); f.vents = []; drawPress(ctx, f, t, { P: { x: STORY.pos.rusty ? STORY.pos.rusty.x : x, y } }); }
  if (kind === 'ceo') { f.y = o.cy || y - 300; f.st = o.st || 'fly'; f.open = f.st === 'stunned'; drawCeo(ctx, f, t, null); }
  if (kind === 'kraken') { f.hy = o.hy || y - 430; f.st = o.st || 'attack'; f.open = f.st === 'open'; f.hammers = o.hammers || [-1, 1].map(s => ({ x: x + s * 260, y: y - 340, st: 'idle' })); f.vents = []; drawKraken(ctx, f, t, { P: { x: STORY.pos.rusty ? STORY.pos.rusty.x : x, y } }); }
  if (kind === 'stormblimp') { f.ax0 = x - 600; f.ax1 = x + 600; f.rail = o.rail || y - 560; f.my = o.my || f.rail + 90; f.open = o.st === 'stuck'; f.st = o.st || 'track'; drawStormBlimp(ctx, f, t, null); }
  if (kind === 'harvester') { f.st = o.st || 'idle'; f.w = 230; f.h = 124; drawHarvester(ctx, f, t); }
  if (kind === 'yeti') { f.y = o.cy || y - 300; f.st = o.st || 'fly'; f.open = f.st === 'stunned'; drawYeti(ctx, f, t); }
  STORY.pos[o.who || kind] = { x, y: (kind === 'ceo' || kind === 'yeti' ? f.y : kind === 'press' || kind === 'kraken' ? f.hy : kind === 'magnet' || kind === 'stormblimp' ? f.my : y - 120) - 90 };
}
function drone(x, y, o) { const f = Object.assign({ aim: Math.PI / 2, st: 'idle', flash: 0 }, o); ctx.save(); ctx.translate(x, y); ctx.scale(1.4, 1.4); drawDrone(ctx, f, STORY.t); ctx.restore(); }
function cage(x, y, open) {
  ctx.save(); ctx.translate(x, y); ctx.strokeStyle = INK; ctx.lineCap = 'round';
  for (let i = 0; i <= 5; i++) { if (open && i > 0 && i < 5) continue; const bx = -40 + i * 16; ctx.lineWidth = 7; ctx.beginPath(); ctx.moveTo(bx, 0); ctx.lineTo(bx, -90); ctx.stroke(); ctx.strokeStyle = '#8a8296'; ctx.lineWidth = 3.5; ctx.stroke(); ctx.strokeStyle = INK; }
  for (const yy of [0, -90]) { ctx.fillStyle = '#6a6478'; ctx.fillRect(-46, yy - 5, 92, 10); ctx.lineWidth = 3; ctx.strokeRect(-46, yy - 5, 92, 10); }
  ctx.beginPath(); ctx.moveTo(0, -95); ctx.lineTo(0, -120); ctx.lineWidth = 4; ctx.stroke(); ctx.beginPath(); ctx.arc(0, -126, 7, 0, TAU); ctx.stroke();
  ctx.restore();
}
function house(x, y) {
  ctx.save(); ctx.translate(x, y); ctx.strokeStyle = INK; ctx.lineWidth = 5; ctx.lineJoin = 'round';
  ctx.fillStyle = '#c48a45'; ctx.fillRect(-120, -170, 240, 170); ctx.strokeRect(-120, -170, 240, 170);
  ctx.strokeStyle = 'rgba(28,18,38,.35)'; ctx.lineWidth = 2; for (let yy = -150; yy < 0; yy += 22) { ctx.beginPath(); ctx.moveTo(-120, yy); ctx.lineTo(120, yy); ctx.stroke(); }
  ctx.strokeStyle = INK; ctx.lineWidth = 5;
  ctx.fillStyle = '#e07a35'; ctx.beginPath(); ctx.moveTo(-145, -165); ctx.lineTo(0, -260); ctx.lineTo(145, -165); ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#5a3a28'; ctx.fillRect(-30, -100, 60, 100); ctx.strokeRect(-30, -100, 60, 100);
  ctx.fillStyle = '#9ad6f0'; ctx.fillRect(56, -130, 44, 40); ctx.strokeRect(56, -130, 44, 40);
  ctx.fillStyle = '#fff4e2'; roundRect(ctx, -90, -214, 110, 32, 8); ctx.fill(); ctx.lineWidth = 3; ctx.stroke();
  ctx.fillStyle = INK; ctx.font = '400 20px "Lilita One", sans-serif'; ctx.textAlign = 'center'; ctx.fillText("RUSTY'S", -35, -191); ctx.textAlign = 'left';
  ctx.restore();
}
// a symbol over someone's head between t0 and t1
function emote(who, kind, t0, t1) {
  const t = STORY.t, p = STORY.pos[who]; if (!p || t < t0 || t > t1) return;
  const k = Math.min(1, (t - t0) / 0.15, (t1 - t) / 0.2), bob = Math.sin(t * 6) * 4;
  ctx.save(); ctx.globalAlpha = clamp(k, 0, 1); ctx.translate(p.x + 40, p.y - 20 + bob);
  ctx.font = '400 46px "Lilita One", sans-serif'; ctx.textAlign = 'center'; ctx.lineWidth = 8; ctx.strokeStyle = INK;
  const txt = { '!': ['!', '#ffd23f'], '?': ['?', '#7ff6ff'], heart: ['♥', '#ff5fa2'], zzz: ['z z', '#ffffff'], angry: ['#!', '#ff3b4e'], note: ['♪', '#2ee6a6'], dots: ['...', '#ffffff'] }[kind] || [kind, '#fff'];
  ctx.strokeText(txt[0], 0, 0); ctx.fillStyle = txt[1]; ctx.fillText(txt[0], 0, 0);
  ctx.restore();
}
// a little ground for the stage, in the scene's theme
function stageGround(th) {
  const T = THEMES[th];
  ctx.fillStyle = pattern(T.tex); ctx.fillRect(-4000, 0, 8000, 2000);
  ctx.fillStyle = T.edge; ctx.fillRect(-4000, 0, 8000, 16); ctx.fillStyle = T.edge2; ctx.fillRect(-4000, 0, 8000, 4);
  ctx.strokeStyle = INK; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(-4000, 0); ctx.lineTo(4000, 0); ctx.stroke();
  if (th === 'autumn') { ctx.strokeStyle = '#c9a04a'; ctx.lineWidth = 3; ctx.beginPath(); for (let x = -1400; x < 1400; x += 30) { ctx.moveTo(x, 0); ctx.lineTo(x - 4, -8); ctx.moveTo(x + 4, 0); ctx.lineTo(x + 6, -9); } ctx.stroke(); for (let x = -1400; x < 1400; x += 70) { ctx.fillStyle = T.leaves[(x / 70 & 3)]; ctx.beginPath(); ctx.ellipse(x + 20, -2, 7, 3, x, 0, TAU); ctx.fill(); } }
  if (th === 'meadow') { ctx.strokeStyle = '#5cc84c'; ctx.lineWidth = 3; ctx.beginPath(); for (let x = -1400; x < 1400; x += 26) { ctx.moveTo(x, 0); ctx.lineTo(x - 4, -9); ctx.moveTo(x + 4, 0); ctx.lineTo(x + 6, -10); } ctx.stroke(); }
}

/* ---------------- the stories ---------------- */
const STORIES = {
  intro: () => ({ theme: 'meadow', len: 23.5, title: [19.6, 'Get Nutsy back!', 'Chase the drone through Green Valley', 'CHAPTER 1'], lines: [
    [0.5, 'nutsy', "Rusty! RUSTY! Wake up! It's a perfect day for bolt-hunting!"],
    [3.4, 'rusty', 'Zzz… five more minutes…'],
    [5.6, 'chrome', 'ATTENTION, RUSTY RIFF-RAFF! This is Chrome Dome, CEO of Megacorp.'],
    [9.0, 'chrome', 'This valley is being UPGRADED. All scrap will be collected and recycled into shiny new Megabots!'],
    [12.8, 'nutsy', "Hey! Put me down! I'm not scrap, I'm VINTAGE!"],
    [15.6, 'rusty', 'NUTSY!'],
    [17.2, 'gramps', 'Those pants of yours were built for running, kid. Go get him back!'],
  ], draw(t) {
    stageCam(ease(0, 160, 19.5, 23.5, t), 0);
    house(-420, 0);
    blimp(ease(1400, 470, 4.6, 7.4, t) + ease(0, 900, 15.8, 19, t), -330);
    if (t > 16.4) gramps(ease(-700, -300, 16.4, 17.4, t), 0, { walk: t < 17.4 });
    // Nutsy hops after a bolt, then the drone swoops in
    const grab = 11.6, nx = t < grab ? 80 + Math.sin(t * 1.3) * 80 : 0, ny = t < grab ? -Math.abs(Math.sin(t * 5)) * 26 : 0;
    const carry = hop({ x: 80 + Math.sin(grab * 1.3) * 80, y: 0 }, { x: 760, y: -260 }, 140, grab + 0.3, 17, t);
    const dx = t < grab ? ease(900, 80 + Math.sin(grab * 1.3) * 80, 9.6, grab, t) : carry.x, dy = t < grab ? ease(-600, -110, 9.6, grab, t) : carry.y - 110;
    if (t < grab) nutsy(nx, ny, { face: Math.cos(t * 1.3) > 0 ? 1 : -1 });
    else nutsy(carry.x, carry.y, { face: 1, rot: Math.sin(t * 8) * 0.2 });
    if (t > 9.6) drone(dx, dy, { st: 'lock', aim: Math.PI / 2 });
    if (once('swoop', 9.6)) SFX.track();
    if (once('grab', grab)) { SFX.hurt(); STORY.shake = 8; }
    // Rusty naps until he hears it
    if (t < 15.4) rusty(-200, 0, 'sleep', { face: 1 });
    else if (t < 16.6) rusty(-200, 0, 'shock', { face: 1 });
    else if (t < 20.2) rusty(-200, 0, 'stand', { face: t < 17.2 ? 1 : -1 });
    else rusty(ease(-200, 900, 20.2, 23.2, t), 0, 'run', { face: 1 });
    emote('rusty', 'zzz', 0.2, 15.3); emote('nutsy', '!', 10.2, 12.4); emote('rusty', '!', 15.5, 16.8);
    if (once('wake', 15.5)) SFX.wake();
  } }),
  out1: () => ({ theme: 'meadow', len: 13, title: [9.6, 'Green Valley cleared!', 'Next stop: The Scrapyard', 'CHAPTER 1 COMPLETE'], lines: [
    [0.4, 'mower', 'Mowing… mowing… mow… ing…'],
    [2.8, 'rusty', "Nutsy's lucky acorn! The drone dropped it on the way past."],
    [6.0, 'gramps', "That road leads to the Scrapyard. Mind the Junk King, kid. He keeps anything that isn't bolted down."],
  ], draw(t) {
    stageCam(0, 0);
    bossProp('mower', 260, 0, { st: 'dazed', face: -1 });
    if (Math.random() < 0.3) steam(260, -130, 1, 0, -60);
    rusty(ease(-300, 120, 1.6, 2.8, t), 0, t < 2.8 && t > 1.6 ? 'run' : t > 4 ? 'point' : 'crouch', { face: t > 5.8 ? -1 : 1 });
    if (t > 5.4) gramps(ease(-800, -320, 5.4, 6.2, t), 0, { walk: t < 6.2 });
    emote('rusty', '?', 2.8, 4.4);
  } }),
  ch2: () => ({ theme: 'yard', len: 12.5, title: [9.2, 'The Scrapyard', 'Junk heaps, crane towers, and the Junk King', 'CHAPTER 2'], lines: [
    [0.6, 'king', 'HALT! Everything that lands in my yard is MINE. Including squirrels!'],
    [4.0, 'rusty', "He's not yours. He's my best friend."],
    [6.4, 'king', 'Then come and take him back, pants-boy. If you can climb my towers!'],
  ], draw(t) {
    stageCam(0, -60);
    bossProp('magnet', 330, 0, { my: -280 + Math.sin(t * 2) * 10 + (t > 6.4 && t < 7.4 ? Math.sin(t * 40) * 4 : 0), rail: -420, who: 'king' });
    rusty(ease(-700, -220, 0, 2.2, t), 0, t < 2.2 ? 'run' : 'stand', { face: 1 });
    emote('king', 'angry', 0.6, 3.6);
  } }),
  out2: () => ({ theme: 'yard', len: 13, title: [9.6, 'The Scrapyard cleared!', 'Next stop: The Assembly Line', 'CHAPTER 2 COMPLETE'], lines: [
    [0.4, 'king', 'My… beautiful… junk…'],
    [2.8, 'nutsy', "RUSTY! Up here! They're taking me to the factory!"],
    [5.6, 'rusty', 'Hang on, Nutsy! I’m coming!'],
  ], draw(t) {
    stageCam(0, -80);
    bossProp('magnet', 330, 0, { my: -36, rail: -440, st: 'stuck', who: 'king' });
    const cx = ease(-500, 1300, 2.4, 9, t), cy = -360;
    drone(cx - 60, cy - 150); drone(cx + 60, cy - 150);
    ctx.strokeStyle = INK; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(cx - 60, cy - 130); ctx.lineTo(cx, cy - 120); ctx.lineTo(cx + 60, cy - 130); ctx.stroke();
    nutsy(cx, cy - 4, { face: -1 }); cage(cx, cy, false);
    rusty(t < 6.6 ? -260 : ease(-260, 900, 6.6, 9.4, t), 0, t < 6.6 ? (t > 2.8 ? 'shock' : 'stand') : 'run', { face: 1 });
    emote('nutsy', '!', 2.8, 5);
  } }),
  ch3: () => ({ theme: 'factory', len: 12.5, title: [9.2, 'The Assembly Line', 'Conveyors, crushers and molten slag', 'CHAPTER 3'], lines: [
    [0.6, 'press', 'QUOTA! One squirrel, scheduled for recycling at five o’clock SHARP.'],
    [4.2, 'rusty', 'Not on my watch.'],
    [6.2, 'press', 'EVERYTHING is on my watch. I AM the watch. Line four: SPEED UP!'],
  ], draw(t) {
    stageCam(0, -80);
    const slam = t > 6.4 && t < 7.4;
    bossProp('press', 340, 0, { hy: -400, hammers: [{ x: 80, y: slam ? ease(-340, -54, 6.4, 6.6, t) : -340, st: slam ? 'hold' : 'idle' }, { x: 600, y: -340, st: 'idle' }], who: 'press' });
    if (once('slam', 6.6)) { SFX.slam(1); STORY.shake = 10; }
    rusty(ease(-700, -230, 0, 2.2, t), 0, t < 2.2 ? 'run' : 'stand', { face: 1 });
    emote('press', 'angry', 0.6, 3.8);
  } }),
  out3: () => ({ theme: 'factory', len: 13, title: [9.6, 'The Assembly Line cleared!', 'Next stop: Megacorp Labs', 'CHAPTER 3 COMPLETE'], lines: [
    [0.4, 'press', 'Production… has… stopped…'],
    [2.8, 'nutsy', "Rusty! They're flying me all the way up to the top floor!"],
    [5.6, 'rusty', 'Megacorp Labs. Of course it’s the top floor.'],
  ], draw(t) {
    stageCam(0, -120);
    bossProp('press', 340, 0, { hy: -150, st: 'open', who: 'press' });
    const k = clamp((t - 2) / 6, 0, 1), cx = -100 + k * 700, cy = -280 - k * 700;
    drone(cx - 60, cy - 150); drone(cx + 60, cy - 150);
    ctx.strokeStyle = INK; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(cx - 60, cy - 130); ctx.lineTo(cx, cy - 120); ctx.lineTo(cx + 60, cy - 130); ctx.stroke();
    nutsy(cx, cy - 4, { face: -1 }); cage(cx, cy, false);
    rusty(-260, 0, t > 5.4 ? 'point' : 'shock', { face: 1 });
  } }),
  ch4: () => ({ theme: 'lab', len: 12.5, title: [9.2, 'Megacorp Labs', 'Lifts, lasers, and the boss upstairs', 'CHAPTER 4'], lines: [
    [0.6, 'chrome', 'Ah. The rust bucket in the ridiculous trousers.'],
    [3.8, 'rusty', "They're not ridiculous. They're HYDRAULIC."],
    [6.2, 'chrome', 'Security! Recycle him. And polish the floor afterwards.'],
  ], draw(t) {
    stageCam(0, -80);
    bossProp('ceo', 330, 0, { cy: -300 + Math.sin(t * 2) * 10, who: 'chrome' });
    if (t > 6.6) { drone(ease(900, 500, 6.6, 8, t), -420); drone(ease(-900, -500, 6.6, 8, t), -460); }
    rusty(ease(-700, -230, 0, 2.2, t), 0, t < 2.2 ? 'run' : 'stand', { face: 1 });
  } }),
  ending: () => ({ theme: 'lab', len: 21.5, title: [17.2, 'Nutsy is home!', 'But the Megacorp Board is still out there…', 'CHAPTER 4 COMPLETE'], lines: [
    [0.4, 'chrome', 'Impossible! Beaten by a pair of PANTS?!'],
    [3.4, 'rusty', 'Nutsy!'],
    [5.0, 'nutsy', 'Rusty! I knew you’d come! Did you bring snacks?'],
    [8.0, 'rusty', "Hey… your chrome is peeling off. You're just rusty underneath!"],
    [11.0, 'chrome', '…Please don’t tell the board.'],
    [13.4, 'gramps', 'Come on home, you two. Who wants scrap pie?'],
  ], draw(t) {
    stageCam(0, -60);
    // the CEO, crash-landed, his chrome flaking off
    ctx.save(); ctx.translate(380, 0);
    bossProp('ceo', 0, 0, { cy: -58, st: 'stunned', who: 'chrome' });
    ctx.restore();
    if (t > 8.4) { const pe = clamp((t - 8.4) / 2, 0, 1); ctx.save(); ctx.globalAlpha = pe; ctx.fillStyle = '#9a4a22'; for (const [px, py, pr] of [[366, -128, 8], [392, -134, 6], [400, -108, 7]]) { ctx.beginPath(); ctx.arc(px, py, pr, 0, TAU); ctx.fill(); } ctx.restore(); }
    // the cage opens, Nutsy leaps into Rusty's arms
    const freed = t > 3.6;
    const jump = hop({ x: 40, y: -6 }, { x: -150, y: -40 }, 120, 4.2, 5.0, t);
    if (!freed) nutsy(40, -6, { face: -1 }); else nutsy(t < 5 ? jump.x : -150, t < 5 ? jump.y : -40 - Math.abs(Math.sin(t * 6)) * 4, { face: -1 });
    cage(40, 0, freed);
    if (once('open', 3.6)) SFX.buy();
    rusty(-200, 0, t > 14.6 ? 'cheer' : t > 5 ? 'hug' : 'stand', { face: 1 });
    if (t > 12.6) gramps(ease(-800, -420, 12.6, 13.6, t), 0, { walk: t < 13.6 });
    emote('nutsy', 'heart', 5.0, 8.0); emote('rusty', 'heart', 5.4, 7.6); emote('chrome', '?', 8.2, 10.8);
    if (once('win', 17.2)) SFX.win();
  } }),
};
// part two: the Board
STORIES.ch5 = () => ({ theme: 'autumn', len: 15, title: [11.6, 'Maple Hollow', 'Gusty orchards and Harvester Hank', 'CHAPTER 5'], lines: [
  [0.5, 'gramps', "Kid, bad news from Maple Hollow. Megacorp's Board sent in a harvester."],
  [4.0, 'chrome', "That's the Board, not me! They're cutting down the whole forest to heat their mountain station."],
  [7.8, 'hank', 'HARVEST TIME! Every leaf! Every tree! Every SQUIRREL!'],
  [10.4, 'nutsy', 'Not AGAIN!'],
], draw(t) {
  stageCam(0, -60);
  gramps(-430, 0, {});
  bossProp('ceo', -60, 0, { cy: -230 + Math.sin(t * 2) * 8, who: 'chrome' });
  bossProp('harvester', ease(1500, 560, 7.2, 8.4, t), 0, { st: t < 8.4 ? 'charge' : 'rev', face: -1, who: 'hank' });
  if (once('rev', 7.4)) SFX.rev();
  nutsy(-150, t > 10.2 ? -Math.abs(Math.sin(t * 9)) * 20 : 0, { face: 1 });
  rusty(t < 12 ? -250 : ease(-250, 900, 12, 14.6, t), 0, t < 8 ? 'stand' : t < 12 ? 'point' : 'run', { face: 1 });
  emote('hank', 'angry', 7.8, 10); emote('nutsy', '!', 10.4, 12);
} });
STORIES.out5 = () => ({ theme: 'autumn', len: 13, title: [9.6, 'Maple Hollow cleared!', 'Next stop: Frostbite Peaks', 'CHAPTER 5 COMPLETE'], lines: [
  [0.4, 'hank', 'Harvest… season… over…'],
  [2.8, 'nutsy', 'Rusty, look! A Megacorp cable car, going up the mountain!'],
  [6.0, 'rusty', 'Frostbite Peaks. Better grab a scarf, Nutsy.'],
], draw(t) {
  stageCam(0, -100);
  // the cable and the car climbing it
  ctx.strokeStyle = INK; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(-1400, -300); ctx.lineTo(1400, -820); ctx.stroke();
  const k = clamp((t - 2) / 9, 0, 1), cx = -900 + k * 2000, cy = -300 - (cx + 1400) / 2800 * 520;
  ctx.save(); ctx.translate(cx, cy); ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, 40); ctx.stroke();
  ctx.fillStyle = '#ff4fa8'; roundRect(ctx, -46, 40, 92, 60, 10); ctx.fill(); ctx.stroke(); ctx.fillStyle = '#cfefff'; ctx.fillRect(-36, 50, 72, 24); ctx.strokeRect(-36, 50, 72, 24); ctx.restore();
  bossProp('harvester', 320, 0, { st: 'dazed', face: -1, who: 'hank' });
  nutsy(-120, 0, { face: 1 });
  rusty(-250, 0, t > 5.6 ? 'point' : 'stand', { face: 1 });
  emote('nutsy', '!', 2.8, 4.8);
} });
STORIES.ch6 = () => ({ theme: 'winter', len: 13, title: [9.8, 'Frostbite Peaks', 'Ice, cable lifts and the Board’s station', 'CHAPTER 6'], lines: [
  [0.6, 'yeti', 'HALT. ARCTIC SECURITY. Unauthorised trousers detected.'],
  [4.2, 'rusty', "They're hydraulic."],
  [6.4, 'yeti', 'Thermal scan: extremely loud. Initiating SNOWBALL PROTOCOL.'],
], draw(t) {
  stageCam(0, -80);
  bossProp('yeti', 340, 0, { cy: -300 + Math.sin(t * 2) * 12, who: 'yeti' });
  nutsy(ease(-760, -360, 0.3, 2.4, t), 0, { face: 1 });
  rusty(ease(-700, -230, 0, 2.2, t), 0, t < 2.2 ? 'run' : 'stand', { face: 1 });
  emote('yeti', 'angry', 6.4, 9);
} });
STORIES.finale = () => ({ theme: 'winter', len: 22, title: [17.6, 'Peace at last!', 'Or is it…?', 'CHAPTER 6 COMPLETE'], lines: [
  [0.4, 'yeti', 'Protocol… melting…'],
  [2.8, 'chrome', 'The Board just resigned. By fax. All of them!'],
  [6.2, 'nutsy', 'So the forest is safe?'],
  [8.6, 'rusty', 'The forest, the valley, and every scrap bot in it.'],
  [12.0, 'gramps', 'Come on home, all of you. Scrap pie for everyone. Even you, Chrome.'],
  [15.4, 'chrome', '…Can I have the crust?'],
], draw(t) {
  stageCam(0, -60);
  bossProp('yeti', 420, 0, { cy: -58, st: 'stunned', who: 'yeti' });
  bossProp('ceo', 120, 0, { cy: ease(-700, -240, 2.2, 3.4, t) + Math.sin(t * 2) * 8, who: 'chrome' });
  nutsy(-120, t > 8.6 ? -Math.abs(Math.sin(t * 6)) * 24 : 0, { face: -1 });
  rusty(-240, 0, t > 14 ? 'cheer' : 'stand', { face: 1 });
  if (t > 11.4) gramps(ease(-900, -460, 11.4, 12.4, t), 0, { walk: t < 12.4 });
  emote('nutsy', 'heart', 8.8, 11); emote('chrome', '?', 15.4, 17);
  if (once('win', 17.6)) SFX.win();
} });
// part three: the Navy and the Air Command
STORIES.ch7 = () => ({ theme: 'harbor', len: 14, title: [10.6, 'Rainy Harbor', 'Docks, flood gates and Admiral Kraken', 'CHAPTER 7'], lines: [
  [0.5, 'chrome', "A letter came. A soggy one, from the Megacorp NAVY. Gilt's airship dropped Gramps on one of their prison ships!"],
  [4.0, 'kraken', 'The Board may have quit, but the Navy NEVER surrenders! Every scrap bot goes to sea!'],
  [8.0, 'nutsy', 'Do you think he gets seasick?'],
  [9.4, 'rusty', "Let's find out."],
], draw(t) {
  stageCam(0, -80);
  bossProp('kraken', 380, 0, { hy: -380 + Math.sin(t * 1.5) * 12, who: 'kraken' });
  bossProp('ceo', -480, 0, { cy: -230 + Math.sin(t * 2) * 8, who: 'chrome' }); nutsy(-170, 0, { face: 1 });
  rusty(t < 10.6 ? -290 : ease(-290, 900, 10.6, 13.6, t), 0, t < 9.4 ? 'stand' : t < 10.6 ? 'point' : 'run', { face: 1 });
  emote('kraken', 'angry', 4, 7.6); emote('nutsy', '?', 8, 9.4);
} });
STORIES.out7 = () => ({ theme: 'harbor', len: 13, title: [9.6, 'Rainy Harbor cleared!', 'Next stop: the Sky Isles', 'CHAPTER 7 COMPLETE'], lines: [
  [0.4, 'kraken', 'Glub… abandon… ship…'],
  [2.8, 'nutsy', 'Rusty, look! An airship, going right up into the clouds!'],
  [6.0, 'rusty', 'The Storm Baron. One more, Nutsy. Then home.'],
], draw(t) {
  stageCam(0, -100);
  const k = clamp((t - 2) / 8, 0, 1), sx = -700 + k * 1600, sy = -300 - k * 500;
  ctx.save(); ctx.translate(sx, sy); ctx.fillStyle = '#5a6aa8'; ctx.strokeStyle = INK; ctx.lineWidth = 4; ctx.beginPath(); ctx.ellipse(0, 0, 90, 34, 0, 0, TAU); ctx.fill(); ctx.stroke(); ctx.fillStyle = '#2b2638'; ctx.fillRect(-26, 34, 52, 24); ctx.strokeRect(-26, 34, 52, 24); ctx.restore();
  bossProp('kraken', 380, 0, { hy: -170, st: 'open', who: 'kraken' });
  nutsy(-130, 0, { face: 1 }); rusty(-260, 0, t > 5.6 ? 'point' : 'stand', { face: 1 });
  emote('nutsy', '!', 2.8, 4.8);
} });
STORIES.ch8 = () => ({ theme: 'sky', len: 13, title: [9.8, 'Sky Isles', 'Floating islands and the Storm Baron', 'CHAPTER 8'], lines: [
  [0.6, 'baron', 'Welcome to my sky foundry, little robot. Down there it rains. Up here, it THUNDERS.'],
  [5.0, 'rusty', "Then I'll bring an umbrella."],
  [7.2, 'baron', 'Ha! Thunder orbs, AWAY!'],
], draw(t) {
  stageCam(0, -80);
  bossProp('stormblimp', 320, 0, { rail: -540, my: -430 + Math.sin(t * 2) * 10, who: 'baron' });
  nutsy(ease(-760, -360, 0.3, 2.4, t), 0, { face: 1 });
  rusty(ease(-700, -230, 0, 2.2, t), 0, t < 2.2 ? 'run' : 'stand', { face: 1 });
  emote('baron', 'angry', 7.2, 9.4);
} });
STORIES.epilogue = () => ({ theme: 'sky', len: 22, title: [17.6, 'THE END', 'Thanks for playing Rusty Pants!', 'MEGACORP: SCRAPPED FOR GOOD'], lines: [
  [0.4, 'baron', 'My beautiful storm… it is just drizzle now…'],
  [3.0, 'chrome', 'That was the very last of Megacorp. I checked. Twice.'],
  [6.6, 'gramps', 'Then it is picnic time. On a cloud. Why not.'],
  [10.0, 'nutsy', 'Rusty… thanks for always coming to get me.'],
  [13.0, 'rusty', 'Always. Pants and all.'],
  [15.4, 'nutsy', 'Now. About those snacks.'],
], draw(t) {
  stageCam(0, -60);
  bossProp('stormblimp', 460, 0, { rail: -560, my: -50, st: 'stuck', who: 'baron' });
  bossProp('ceo', 120, 0, { cy: ease(-700, -250, 2.4, 3.4, t) + Math.sin(t * 2) * 8, who: 'chrome' });
  if (t > 6) gramps(ease(-900, -460, 6, 7, t), 0, { walk: t < 7 });
  nutsy(-130, t > 15.4 ? -Math.abs(Math.sin(t * 6)) * 24 : 0, { face: -1 });
  rusty(-250, 0, t > 13 ? 'cheer' : t > 10 ? 'hug' : 'stand', { face: 1 });
  emote('nutsy', 'heart', 10, 12.6); emote('rusty', 'heart', 13, 15);
  if (once('win', 17.6)) SFX.win();
} });
/* ---------------- part four: the second adventure ----------------
   Megacorp is scrapped, but one division never got the memo: Entertainment. Ringmaster Rex has been mailing golden
   tickets ("Love, R.") to the strangest bots in the land, waking them up to put on a show. Every boss drops one;
   the eighth is a poster for the Greatest Show on Scrap, starring Rusty. */
// the second adventure's bosses (js/bossart.js), posed on the stage at (x, ground y). o: st, face, dy (height off the
// ground), clipY (hide everything below that world y), who (for emote), and a few bits of their own
function bossProp2(kind, x, y, o) {
  o = o || {};
  const t = STORY.t, far = x + 9000, f = Object.assign({ k: kind, x, y, ay: y, face: o.face || -1, flash: 0, t, tt: 0, hp: 1, max: 1 }, o);
  const S = { P: STORY.pos.rusty || { x: x - 400, y }, anglerXY: g => ({ lx: g.x + g.face * 190, ly: g.y - 120 + Math.sin(g.t * 2) * 10 }) };
  const dy = d => y + (o.dy === undefined ? d : o.dy);
  let top = y - 200;
  ctx.save();
  if (o.clipY !== undefined) { ctx.beginPath(); ctx.rect(x - 3000, o.clipY - 3000, 6000, 3000); ctx.clip(); }
  if (kind === 'drill') { f.st = o.st || 'idle'; f.y = dy(-64); f.rot = o.rot || 0; drawDrill(ctx, f, t); top = f.st === 'under' || f.st === 'warn' ? y - 60 : f.y - 130; }
  if (kind === 'owl') { f.st = o.st || 'fly'; f.ax1 = far; f.ax0 = far - 460; f.y = dy(-470); f.rings = o.rings || []; f.u = 0; f.sx = f.tx = 0; drawOwl(ctx, f, t); top = f.y - 70; }
  if (kind === 'knight') { f.st = o.st || 'idle'; f.shield = o.shield === undefined ? 14 : o.shield; f.stride = o.stride === undefined ? t : o.stride; drawKnight(ctx, f, t, S); top = y - 300; }
  if (kind === 'golem') { f.st = o.st || 'idle'; f.gx = x; f.hands = [[-290, -250], [-200, -360]].map((h, i) => ({ i, x: x + h[0], y: y + h[1], st: 'home', tt: 0, hp: 6, broke: !!o.broke, flash: 0 })); drawGolem(ctx, f, t, S); top = y - 520; }
  if (kind === 'idol') { f.st = o.st || 'wait'; f.cx = x; f.cy = dy(-300); f.seq = o.seq || [0, 1, 2]; f.got = o.got || 0; f.lit = o.lit === undefined ? -1 : o.lit; f.jaw = o.jaw || 0; drawIdol(ctx, f, t, S); top = f.cy - 200; }
  if (kind === 'bee') { f.st = o.st || 'fly'; f.ax0 = f.ax1 = o.flower === undefined ? far : o.flower; f.y = dy(-320); f.pods = o.pods || [2, 2, 2]; f.vx = f.vy = 0; drawBee(ctx, f, t, S); top = f.y - 60; }
  if (kind === 'angler') { f.st = o.st || 'swim'; f.y = dy(-260); drawAngler(ctx, f, t, S); top = f.y - 100; }
  if (kind === 'ghost') { f.st = o.st || 'drift'; f.y = dy(-250); f.solid = o.solid === undefined ? 0.8 : o.solid; f.lamps = []; drawFlicker(ctx, f, t, S); top = f.y - 110; }
  if (kind === 'ring') { f.st = o.st || 'idle'; const cx = o.tank === undefined ? far : o.tank; f.ax0 = cx - 400; f.ax1 = cx + 400; f.y = dy(-56); f.tx = f.dx = far; f.ty = y - 520; drawRing(ctx, f, t, S); top = f.y - 110; }
  ctx.restore();
  STORY.pos[o.who || kind] = { x, y: top };
}
// a soft light (additive)
function stGlow(x, y, r, rgb, a) { if (a <= 0) return; ctx.save(); ctx.globalCompositeOperation = 'lighter'; const g = ctx.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, `rgba(${rgb},${a})`); g.addColorStop(1, `rgba(${rgb},0)`); ctx.fillStyle = g; ctx.fillRect(x - r, y - r, r * 2, r * 2); ctx.restore(); }
// the golden ticket: a little red top hat, ADMIT ONE, and an R on the stub
function stTicket(x, y, rot, s) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(rot || 0); ctx.scale(s || 1, s || 1);
  roundRect(ctx, -36, -18, 72, 36, 5); fillInk(ctx, '#ffd23f', 3);
  ctx.strokeStyle = '#c88a1a'; ctx.lineWidth = 2; ctx.setLineDash([3, 3]); ctx.beginPath(); ctx.moveTo(18, -15); ctx.lineTo(18, 15); ctx.stroke(); ctx.setLineDash([]);
  ctx.fillStyle = '#c8302a'; ctx.fillRect(-31, -1, 18, 4); ctx.fillRect(-27, -13, 10, 12); ctx.fillStyle = '#ffd23f'; ctx.fillRect(-27, -5, 10, 2);
  ctx.fillStyle = '#8a5a12'; ctx.font = '400 9px "Lilita One", sans-serif'; ctx.textAlign = 'center'; ctx.fillText('ADMIT', 2, -2); ctx.fillText('ONE', 2, 9);
  ctx.fillStyle = '#c8302a'; ctx.font = '400 15px "Lilita One", sans-serif'; ctx.fillText('R', 27, 6); ctx.textAlign = 'left';
  ctx.restore();
}
// a ticket flutters down from (x0, y0) at t0 and lands over Nutsy's head (at nx), held up like a prize
function stTicketDrop(x0, y0, t0, nx, s) {
  const t = STORY.t; if (t < t0) return;
  const k = clamp((t - t0) / 1.2, 0, 1), hx = nx + 14, hy = -104;
  if (k < 1) stTicket(x0 + (hx - x0) * k + Math.sin(t * 6) * 26 * (1 - k), y0 + (hy - y0) * k - Math.sin(k * Math.PI) * 90, Math.sin(t * 8) * 0.7 * (1 - k), s || 0.9);
  else stTicket(hx, hy + Math.sin(t * 3) * 2, -0.1, s || 0.9);
  if (once('ticket', t0 + 1.2)) { SFX.buy(); for (let i = 0; i < 6; i++) puff(hx + rand(-50, 50), hy + rand(-30, 30), { k: 'glint', r: 14, col: '#fff3a0', life: 0.8 }); }
}
// the mine: timber frames, lanterns, a minecart, the hole the drill came out of
function stTimber(x) {
  ctx.save(); ctx.translate(x, 0);
  for (const s of [-1, 1]) { ctx.beginPath(); ctx.rect(s * 110 - 12, -330, 24, 330); fillInk(ctx, '#7a5434', 4); }
  ctx.beginPath(); ctx.rect(-140, -350, 280, 28); fillInk(ctx, '#8a6a44', 4);
  for (const s of [-1, 1]) { ctx.beginPath(); ctx.moveTo(s * 98, -322); ctx.lineTo(s * 58, -322); ctx.lineTo(s * 98, -282); ctx.closePath(); fillInk(ctx, '#7a5434', 3); }
  ctx.restore();
}
function stLantern(x, y, t) {
  stGlow(x, y, 150, '255,180,80', 0.38 + Math.sin(t * 11 + x) * 0.05);
  ctx.save(); ctx.translate(x, y - 60); ctx.rotate(Math.sin(t * 1.3 + x) * 0.07);
  ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, 44); ink(ctx, 3);
  ctx.beginPath(); roundRect(ctx, -12, 44, 24, 32, 5); fillInk(ctx, '#ffe39a', 3);
  ctx.fillStyle = '#ffb03a'; ctx.beginPath(); ctx.ellipse(0, 62, 4, 7 + Math.sin(t * 13) * 1.5, 0, 0, TAU); ctx.fill();
  ctx.beginPath(); ctx.rect(-15, 40, 30, 6); fillInk(ctx, '#4a4458', 2.5); ctx.beginPath(); ctx.rect(-15, 74, 30, 6); fillInk(ctx, '#4a4458', 2.5);
  ctx.restore();
}
function stCart(x) {
  ctx.save(); ctx.translate(x, 0);
  ctx.strokeStyle = '#6a6478'; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(-140, -3); ctx.lineTo(140, -3); ctx.stroke();
  for (const [ox, r] of [[-34, 14], [-8, 17], [18, 13], [38, 11]]) { ctx.beginPath(); ctx.arc(ox, -78, r, Math.PI, TAU); fillInk(ctx, '#ffc93a', 3); }
  ctx.beginPath(); ctx.moveTo(-62, -80); ctx.lineTo(62, -80); ctx.lineTo(50, -22); ctx.lineTo(-50, -22); ctx.closePath(); fillInk(ctx, '#6a6478', 4);
  ctx.strokeStyle = 'rgba(28,18,38,.4)'; ctx.lineWidth = 2; for (const ox of [-30, 0, 30]) { ctx.beginPath(); ctx.moveTo(ox, -76); ctx.lineTo(ox, -26); ctx.stroke(); }
  for (const ox of [-32, 32]) { ctx.beginPath(); ctx.arc(ox, -14, 13, 0, TAU); fillInk(ctx, '#2b2632', 3); }
  ctx.restore();
}
function stCrater(x) {
  ctx.save();
  ctx.beginPath(); ctx.ellipse(x, 2, 150, 16, 0, 0, TAU); fillInk(ctx, '#2a1c12', 4);
  ctx.beginPath(); for (const s of [-1, 1]) { ctx.moveTo(x + s * 140, 4); ctx.lineTo(x + s * 180, 12); ctx.lineTo(x + s * 214, 5); ctx.lineTo(x + s * 250, 16); } ink(ctx, 3);
  for (const [dx, r] of [[-170, 9], [-120, 6], [130, 8], [176, 5], [60, 7]]) { ctx.beginPath(); ctx.arc(x + dx, -r * 0.6, r, Math.PI, TAU); fillInk(ctx, '#5a4434', 2.5); }
  ctx.restore();
}
// Gramps' teacup, rattling on its saucer
function stTeacup(x, y, t, shake) {
  ctx.save(); ctx.translate(x + (shake ? Math.sin(t * 50) * 2 : 0), y);
  ctx.beginPath(); ctx.ellipse(0, 0, 16, 4, 0, 0, TAU); fillInk(ctx, '#f4ece0', 2.5);
  ctx.beginPath(); ctx.moveTo(-10, -2); ctx.lineTo(-8, -16 - (shake ? Math.abs(Math.sin(t * 40)) * 3 : 0)); ctx.lineTo(8, -16); ctx.lineTo(10, -2); ctx.closePath(); fillInk(ctx, '#ff9ac8', 2.5);
  ctx.beginPath(); ctx.arc(12, -10, 4, -1.2, 1.2); ink(ctx, 2.5);
  ctx.restore();
}
// Witchwood: an old tree with a hollow (and sometimes eyes in it), a branch to perch on, glowing mushrooms
function stTrunk(x, t, eyes) {
  ctx.save(); ctx.translate(x, 0);
  ctx.beginPath(); ctx.moveTo(40, -250); ctx.quadraticCurveTo(140, -262, 210, -300); ctx.lineTo(214, -286); ctx.quadraticCurveTo(140, -238, 40, -226); ctx.closePath(); fillInk(ctx, '#1e3030', 4);
  ctx.beginPath(); ctx.moveTo(-90, 0); ctx.quadraticCurveTo(-56, -20, -56, -120); ctx.quadraticCurveTo(-48, -500, -66, -1100); ctx.lineTo(62, -1100); ctx.quadraticCurveTo(44, -500, 52, -120); ctx.quadraticCurveTo(56, -20, 96, 0); ctx.closePath(); fillInk(ctx, '#1a2a2a', 5);
  ctx.strokeStyle = 'rgba(120,220,190,.16)'; ctx.lineWidth = 3; for (const bx of [-30, 0, 26]) { ctx.beginPath(); ctx.moveTo(bx, -40); ctx.quadraticCurveTo(bx + 8, -300, bx - 4, -700); ctx.stroke(); }
  ctx.beginPath(); ctx.ellipse(0, -430, 28, 42, 0, 0, TAU); fillInk(ctx, '#05080a', 4);
  if (eyes > 0) { const blink = (t % 2.3) < 0.14; for (const ex of [-10, 10]) { ctx.save(); ctx.shadowColor = '#ffb03a'; ctx.shadowBlur = 16; ctx.fillStyle = `rgba(255,176,58,${eyes})`; ctx.beginPath(); ctx.ellipse(ex, -436, 6, blink ? 1 : 6, 0, 0, TAU); ctx.fill(); ctx.restore(); } }
  ctx.restore();
}
function stMushroom(x, s, kind, t) {
  const [col, rgb] = kind ? ['#c89aff', '200,154,255'] : ['#5ae8c8', '90,232,200'];
  stGlow(x, -26 * s, 80 * s, rgb, 0.35 + Math.sin(t * 2 + x) * 0.1);
  ctx.save(); ctx.translate(x, 0); ctx.scale(s, s);
  ctx.beginPath(); ctx.moveTo(-6, 0); ctx.quadraticCurveTo(-3, -16, -5, -28); ctx.lineTo(5, -28); ctx.quadraticCurveTo(3, -16, 6, 0); ctx.closePath(); fillInk(ctx, '#e8e0d0', 3);
  ctx.beginPath(); ctx.ellipse(0, -28, 24, 17, 0, Math.PI, TAU); ctx.closePath(); fillInk(ctx, col, 3);
  ctx.fillStyle = 'rgba(255,255,255,.7)'; for (const [dx, dy, r] of [[-10, -34, 3.5], [6, -39, 3], [13, -31, 2.5]]) { ctx.beginPath(); ctx.arc(dx, dy, r, 0, TAU); ctx.fill(); }
  ctx.restore();
}
// Castle Rustmoor: torches and banners
function stTorch(x, y, t) {
  const fl = 1 + Math.sin(t * 17 + x) * 0.12 + Math.sin(t * 29 + x) * 0.06;
  stGlow(x, y - 30, 220, '255,150,60', 0.32 + (fl - 1) * 0.6);
  ctx.save(); ctx.translate(x, y);
  ctx.beginPath(); ctx.moveTo(-6, 34); ctx.lineTo(-10, -6); ctx.lineTo(10, -6); ctx.lineTo(6, 34); ctx.closePath(); fillInk(ctx, '#4a4458', 3);
  ctx.beginPath(); ctx.moveTo(-12, -10); ctx.quadraticCurveTo(-15 * fl, -34, 0, -58 * fl); ctx.quadraticCurveTo(15 * fl, -34, 12, -10); ctx.closePath(); fillInk(ctx, '#ff8a2a', 3);
  ctx.fillStyle = '#ffe07a'; ctx.beginPath(); ctx.moveTo(-6, -10); ctx.quadraticCurveTo(-7, -26, 0, -38 * fl); ctx.quadraticCurveTo(7, -26, 6, -10); ctx.fill();
  ctx.beginPath(); ctx.ellipse(0, -8, 16, 6, 0, 0, TAU); fillInk(ctx, '#6a6478', 3);
  ctx.restore();
}
function stBanner(x, y, t) {
  const sw = Math.sin(t * 1.4 + x) * 6;
  ctx.save(); ctx.translate(x, y);
  ctx.beginPath(); ctx.moveTo(-40, 0); ctx.lineTo(40, 0); ctx.lineTo(40 + sw, 180); ctx.lineTo(sw, 150); ctx.lineTo(-40 + sw, 180); ctx.closePath(); fillInk(ctx, '#2a4ab0', 4);
  ctx.strokeStyle = '#ffc93a'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(-32, 8); ctx.lineTo(-32 + sw, 164); ctx.moveTo(32, 8); ctx.lineTo(32 + sw, 164); ctx.stroke();
  ctx.save(); ctx.translate(sw * 0.4, 66); ctx.beginPath(); for (let k = 0; k < 16; k++) { const r = k % 2 ? 13 : 19, a = k * Math.PI / 8 + t * 0.3; ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r); } ctx.closePath(); fillInk(ctx, '#ffc93a', 2.5); ctx.beginPath(); ctx.arc(0, 0, 6, 0, TAU); fillInk(ctx, '#2a4ab0', 2); ctx.restore();
  ctx.beginPath(); ctx.moveTo(-54, 0); ctx.lineTo(54, 0); ink(ctx, 8); ctx.strokeStyle = '#8a5a32'; ctx.lineWidth = 4; ctx.stroke();
  ctx.restore();
}
// the Molten Core: a lava pool on the stage, and lava falls in the dark
function stLava(x0, x1, t) {
  const cx = (x0 + x1) / 2, w = (x1 - x0) / 2;
  stGlow(cx, -10, w * 1.3, '255,120,40', 0.4 + Math.sin(t * 2) * 0.08);
  ctx.beginPath(); ctx.ellipse(cx, 4, w, 22, 0, 0, TAU); fillInk(ctx, '#ff7a2a', 4);
  ctx.fillStyle = '#ffd060'; ctx.beginPath(); ctx.ellipse(cx, 2, w * 0.72, 10, 0, 0, TAU); ctx.fill();
  ctx.strokeStyle = '#c84a1a'; ctx.lineWidth = 3;
  for (let i = 0; i < 6; i++) { const ph = (t * 0.7 + i * 0.37) % 1, bx = cx + Math.sin(i * 2.3) * w * 0.75; ctx.globalAlpha = 1 - ph; ctx.beginPath(); ctx.arc(bx, 0, 4 + ph * 12, Math.PI, TAU); ctx.stroke(); }
  ctx.globalAlpha = 1;
  if (Math.random() < 0.12) puff(cx + rand(-w, w) * 0.8, -6, { vx: rand(-20, 20), vy: rand(-160, -60), life: 0.5 + Math.random() * 0.5, r: 4 + Math.random() * 4, k: 'flame', drag: 1 });
}
function stLavafall(x, t) {
  stGlow(x, -300, 280, '255,110,40', 0.22);
  ctx.save(); ctx.beginPath(); ctx.moveTo(x - 26, -1000);
  for (let y = -1000; y <= 0; y += 50) ctx.lineTo(x - 26 + Math.sin(y * 0.02 + t * 5) * 4, y);
  for (let y = 0; y >= -1000; y -= 50) ctx.lineTo(x + 26 + Math.sin(y * 0.02 + t * 5 + 1) * 4, y);
  ctx.closePath(); fillInk(ctx, '#ff7a2a', 4); ctx.clip();
  ctx.fillStyle = '#ffd060'; for (let k = 0; k < 9; k++) { const yy = ((t * 320 + k * 120) % 1080) - 1040; ctx.fillRect(x - 7 + Math.sin(k) * 8, yy, 10, 60); }
  ctx.restore();
}
// the Sunken Temple: stone pillars and shallow water over the floor
function stPillar(x, h, t) {
  ctx.save(); ctx.translate(x, 0);
  ctx.beginPath(); ctx.rect(-40, -h, 80, h); fillInk(ctx, '#2e4448', 5);
  ctx.strokeStyle = 'rgba(255,255,255,.08)'; ctx.lineWidth = 3; for (let y = -h + 40; y < 0; y += 70) { ctx.beginPath(); ctx.moveTo(-38, y); ctx.lineTo(38, y); ctx.stroke(); }
  ctx.beginPath(); ctx.rect(-56, -h - 26, 112, 28); fillInk(ctx, '#3a5458', 4); ctx.beginPath(); ctx.rect(-52, -26, 104, 26); fillInk(ctx, '#3a5458', 4);
  const p = 0.5 + Math.sin(t * 2 + x) * 0.3; stGlow(0, -h * 0.55, 60, '120,255,220', 0.35 * p);
  ctx.strokeStyle = `rgba(122,255,224,${0.4 + p * 0.5})`; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(0, -h * 0.55 - 18); ctx.lineTo(15, -h * 0.55 + 10); ctx.lineTo(-15, -h * 0.55 + 10); ctx.closePath(); ctx.stroke();
  ctx.strokeStyle = '#2a6a4a'; ctx.lineWidth = 6; ctx.beginPath(); ctx.moveTo(-30, -h); ctx.quadraticCurveTo(-46 + Math.sin(t + x) * 8, -h + 90, -24, -h + 170); ctx.stroke();
  ctx.restore();
}
function stWater(t) {
  ctx.save(); ctx.globalAlpha = 0.42; ctx.fillStyle = '#3ac8c0'; ctx.beginPath(); ctx.moveTo(-1600, 8);
  for (let x = -1600; x <= 1600; x += 40) ctx.lineTo(x, -22 + Math.sin(x * 0.02 + t * 2) * 4);
  ctx.lineTo(1600, 8); ctx.closePath(); ctx.fill(); ctx.globalAlpha = 1;
  ctx.strokeStyle = 'rgba(220,255,250,.7)'; ctx.lineWidth = 2.5; ctx.beginPath(); for (let x = -1600; x <= 1600; x += 40) { const y = -22 + Math.sin(x * 0.02 + t * 2) * 4; x === -1600 ? ctx.moveTo(x, y) : ctx.lineTo(x, y); } ctx.stroke();
  ctx.restore();
}
// Blossom Gardens: cherry trees, and petals on the breeze
function stCherry(x, s, t) {
  ctx.save(); ctx.translate(x, 0); ctx.scale(s, s);
  ctx.beginPath(); ctx.moveTo(-26, 0); ctx.quadraticCurveTo(-10, -120, -30, -240); ctx.lineTo(-10, -246); ctx.quadraticCurveTo(14, -130, 26, 0); ctx.closePath(); fillInk(ctx, '#6a4038', 4);
  ctx.beginPath(); ctx.moveTo(-22, -180); ctx.quadraticCurveTo(-90, -220, -120, -250); ink(ctx, 9); ctx.strokeStyle = '#6a4038'; ctx.lineWidth = 5; ctx.stroke();
  for (const [dx, dy, r, c] of [[-120, -270, 60, '#ffb6d6'], [-30, -320, 80, '#ff9ac8'], [60, -270, 66, '#ffc6e0'], [-60, -240, 50, '#ffd0e4'], [20, -380, 50, '#ffb6d6']]) { ctx.beginPath(); ctx.arc(dx + Math.sin(t + dx) * 2, dy, r, 0, TAU); fillInk(ctx, c, 4); }
  ctx.fillStyle = '#fff0f6'; for (const [dx, dy] of [[-130, -290], [-40, -350], [70, -290], [10, -400], [-70, -250]]) { ctx.beginPath(); ctx.arc(dx, dy, 6, 0, TAU); ctx.fill(); }
  ctx.restore();
}
function stPetals(rate) { if (Math.random() < rate) puff(rand(-1000, 900), -700, { vx: rand(30, 100), vy: rand(50, 100), g: 8, drag: 0.1, life: 8, r: 4 + Math.random() * 2, k: 'leaf', rot: rand(0, 6), vr: rand(-4, 4), col: pick(['#ffb6d6', '#ffd0e4', '#ff9ac8', '#fff0f6']) }); }
// the Abyss: kelp swaying, and the dark itself (with one hole of light in it)
function stKelp(x, h, t) {
  ctx.save(); ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(x, 0); for (let k = 1; k <= 8; k++) ctx.lineTo(x + Math.sin(t * 1.2 + k * 0.7 + x) * k * 4, -h * k / 8);
  ctx.strokeStyle = INK; ctx.lineWidth = 16; ctx.stroke(); ctx.strokeStyle = '#1e6a5a'; ctx.lineWidth = 10; ctx.stroke();
  for (let k = 2; k <= 8; k += 2) { const kx = x + Math.sin(t * 1.2 + k * 0.7 + x) * k * 4, ky = -h * k / 8; stGlow(kx, ky, 26, '90,232,255', 0.4 + Math.sin(t * 3 + k) * 0.2); ctx.fillStyle = '#bff8ff'; ctx.beginPath(); ctx.arc(kx, ky, 4, 0, TAU); ctx.fill(); }
  ctx.restore();
}
function stDark(lx, ly, r, a) {
  if (a <= 0) return;
  const g = ctx.createRadialGradient(lx, ly, r * 0.12, lx, ly, r); g.addColorStop(0, 'rgba(0,4,12,0)'); g.addColorStop(1, `rgba(0,4,12,${a})`);
  ctx.fillStyle = g; ctx.fillRect(-4000, -3000, 8000, 6000);
}
// Hollow Manor: candlesticks that light themselves, and the Count's portrait (its eyes follow you)
function stCandle(x, lit, t) {
  ctx.save(); ctx.translate(x, 0);
  ctx.beginPath(); ctx.moveTo(-26, 0); ctx.lineTo(26, 0); ctx.lineTo(7, -18); ctx.lineTo(4, -160); ctx.lineTo(-4, -160); ctx.lineTo(-7, -18); ctx.closePath(); fillInk(ctx, '#c8a04a', 3);
  ctx.beginPath(); ctx.moveTo(-40, -186); ctx.quadraticCurveTo(0, -140, 40, -186); ctx.moveTo(0, -160); ctx.lineTo(0, -196); ink(ctx, 7); ctx.strokeStyle = '#c8a04a'; ctx.lineWidth = 3.5; ctx.stroke();
  [-40, 0, 40].forEach((cx, i) => {
    const cy = i === 1 ? -200 : -190;
    ctx.beginPath(); ctx.rect(cx - 5, cy - 30, 10, 30); fillInk(ctx, '#f4ece0', 2.5);
    const on = clamp(lit * 3 - i, 0, 1);
    if (on > 0) { const fl = 1 + Math.sin(t * 19 + i * 2 + x) * 0.15; stGlow(cx, cy - 40, 110, '255,200,120', 0.3 * on); ctx.fillStyle = '#ffb03a'; ctx.beginPath(); ctx.ellipse(cx, cy - 40, 5 * on, 10 * on * fl, 0, 0, TAU); ctx.fill(); ctx.fillStyle = '#fff3c0'; ctx.beginPath(); ctx.ellipse(cx, cy - 38, 2.5 * on, 5 * on, 0, 0, TAU); ctx.fill(); }
    else if (Math.random() < 0.03) steam(x + cx, cy - 34, 1, 0, -40);
  });
  ctx.restore();
}
function stPortrait(x, y, t) {
  ctx.save(); ctx.translate(x, y);
  ctx.beginPath(); ctx.rect(-70, -90, 140, 180); fillInk(ctx, '#c8a04a', 5); ctx.beginPath(); ctx.rect(-56, -76, 112, 152); fillInk(ctx, '#2a1838', 3);
  ctx.fillStyle = '#e8e4f4'; ctx.globalAlpha = 0.8; ctx.beginPath(); ctx.moveTo(-36, 76); ctx.quadraticCurveTo(-42, -10, 0, -16); ctx.quadraticCurveTo(42, -10, 36, 76); ctx.fill(); ctx.globalAlpha = 1;
  ctx.fillStyle = '#2b2238'; ctx.fillRect(-22, -30, 44, 7); ctx.fillRect(-14, -58, 28, 30);
  const px = STORY.pos.rusty ? clamp((STORY.pos.rusty.x - x) / 300, -1, 1) * 2.5 : 0;
  for (const ex of [-10, 10]) { ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.arc(ex, 6, 5, 0, TAU); ctx.fill(); ctx.fillStyle = INK; ctx.beginPath(); ctx.arc(ex + px, 7, 2.4, 0, TAU); ctx.fill(); }
  ctx.strokeStyle = '#ffc93a'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(10, 6, 7, 0, TAU); ctx.stroke();
  ctx.restore();
}
// the Carnival of Gears: the big top, strings of bulbs, a drum to stand on, a spotlight
function stTent(x, t) {
  ctx.save(); ctx.translate(x, 0);
  ctx.save(); ctx.beginPath(); ctx.moveTo(-420, 0); ctx.lineTo(-380, -300); ctx.lineTo(0, -560); ctx.lineTo(380, -300); ctx.lineTo(420, 0); ctx.closePath(); ctx.clip();
  // (canvas under the stripes, and the stripes fanned out wide enough to reach the shoulders: they used to stop short
  // of the eaves, and the sky showed through the sides of the tent)
  ctx.fillStyle = '#fff4e2'; ctx.fillRect(-430, -570, 860, 570);
  for (let k = -22; k < 22; k++) { ctx.fillStyle = k & 1 ? '#fff4e2' : '#e8403a'; ctx.beginPath(); ctx.moveTo(0, -560); ctx.lineTo(k * 46, 0); ctx.lineTo(k * 46 + 46, 0); ctx.closePath(); ctx.fill(); }
  ctx.restore();
  ctx.beginPath(); ctx.moveTo(-420, 0); ctx.lineTo(-380, -300); ctx.lineTo(0, -560); ctx.lineTo(380, -300); ctx.lineTo(420, 0); ctx.closePath(); ink(ctx, 5);
  ctx.beginPath(); ctx.moveTo(-380, -300); for (let k = 0; k < 8; k++) ctx.quadraticCurveTo(-380 + k * 95 + 47, -250, -380 + (k + 1) * 95, -300); fillInk(ctx, '#ffd23f', 4);
  ctx.beginPath(); ctx.moveTo(0, -560); ctx.lineTo(0, -630); ink(ctx, 4); ctx.beginPath(); ctx.moveTo(0, -630); ctx.lineTo(44 + Math.sin(t * 6) * 6, -616); ctx.lineTo(0, -602); ctx.closePath(); fillInk(ctx, '#ff4fa8', 3);
  ctx.beginPath(); ctx.moveTo(-70, 0); ctx.lineTo(-50, -170); ctx.lineTo(50, -170); ctx.lineTo(70, 0); ctx.closePath(); fillInk(ctx, '#2b2238', 4);
  ctx.restore();
}
function stBulbs(x0, x1, y, sag, t) {
  const n = Math.round((x1 - x0) / 56), cols = ['#ff4f5f', '#ffd23f', '#5ae8ff', '#7aff8a'], at = u => ({ x: x0 + (x1 - x0) * u, y: y + sag * 4 * u * (1 - u) });
  ctx.beginPath(); for (let i = 0; i <= 40; i++) { const p = at(i / 40); i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y); } ink(ctx, 3);
  for (let i = 0; i <= n; i++) {
    const p = at(i / n), on = (i + Math.floor(t * 4)) % 3 !== 0, c = cols[i % 4];
    if (on) stGlow(p.x, p.y + 10, 34, '255,240,200', 0.35);
    ctx.beginPath(); ctx.arc(p.x, p.y + 10, 8, 0, TAU); fillInk(ctx, on ? c : '#5a4a6a', 2.5);
  }
}
function stDrum(x) {
  ctx.save(); ctx.translate(x, 0);
  ctx.beginPath(); ctx.rect(-70, -60, 140, 60); fillInk(ctx, '#c8302a', 4);
  ctx.strokeStyle = '#ffd23f'; ctx.lineWidth = 4; ctx.beginPath(); for (let k = 0; k <= 7; k++) ctx.lineTo(-70 + k * 20, k & 1 ? -8 : -52); ctx.stroke();
  ctx.beginPath(); ctx.ellipse(0, -60, 70, 14, 0, 0, TAU); fillInk(ctx, '#fff4e2', 4);
  ctx.restore();
}
function stSpot(x, a) {
  if (a <= 0) return;
  ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = `rgba(255,250,210,${0.22 * a})`;
  ctx.beginPath(); ctx.moveTo(x + 260, -900); ctx.lineTo(x + 300, -900); ctx.lineTo(x + 110, 0); ctx.lineTo(x - 110, 0); ctx.closePath(); ctx.fill();
  ctx.fillStyle = `rgba(255,250,210,${0.3 * a})`; ctx.beginPath(); ctx.ellipse(x, 0, 120, 16, 0, 0, TAU); ctx.fill();
  ctx.restore();
}
STORIES.ch9 = () => ({ theme: 'mine', len: 14.6, title: [11.2, 'The Deep Mine', 'Lanterns, minecarts, and a long way down', 'CHAPTER 9'], lines: [
  [0.5, 'gramps', "Kid, something's digging under the valley. My teacups haven't stopped rattling since Tuesday."],
  [4.6, 'drill', 'TEN-HUT! Drill Sergeant, Megacorp Deep Excavation! Orders: dig to the bottom of EVERYTHING!'],
  [8.4, 'nutsy', "Megacorp got scrapped! Didn't anybody tell him?"],
  [10.0, 'rusty', "Hard hats on. Let's go tell him."],
], draw(t) {
  stageCam(0, -80);
  stTimber(-520); stTimber(120); stLantern(-520, -262, t); stLantern(120, -262, t);
  const up = 4.2;
  if (t < up) { if (t > 0.4) STORY.shake = Math.max(STORY.shake, 2.5); bossProp2('drill', ease(1300, 400, 0.4, 3.6, t), 0, { st: t > 3.4 ? 'warn' : 'under', who: 'drill' }); }
  else { stCrater(400); bossProp2('drill', 400, 0, { st: t < 5.8 ? 'rev' : 'idle', dy: ease(90, -64, up, up + 0.3, t), clipY: 0, who: 'drill' }); }
  if (once('burst', up)) { SFX.crash(); STORY.shake = 14; for (let i = 0; i < 14; i++) puff(400 + rand(-90, 90), -10, { vx: rand(-340, 340), vy: rand(-640, -240), g: 1500, life: 1.3, k: 'chunk', r: 4 + Math.random() * 5, rot: rand(0, 6), vr: rand(-10, 10), col: pick(['#5a4434', '#3a2a20', '#8a6a44']) }); }
  if (once('rev', 4.6)) SFX.rev();
  gramps(-470, 0, {}); stTeacup(-436, -78, t, t > 0.4 && t < up + 0.6);
  nutsy(-150, t > 0.6 && t < up ? -Math.abs(Math.sin(t * 18)) * 6 : 0, { face: 1 });
  rusty(t < 11.2 ? -280 : ease(-280, 900, 11.2, 14.2, t), 0, t < 10 ? (t > up && t < up + 1.2 ? 'shock' : 'stand') : t < 11.2 ? 'point' : 'run', { face: 1 });
  emote('gramps', '!', 0.6, 3.6); emote('drill', 'angry', 4.8, 8); emote('nutsy', '?', 8.4, 9.9);
} });
STORIES.out9 = () => ({ theme: 'mine', len: 13, title: [9.6, 'The Deep Mine cleared!', 'Next stop: Witchwood', 'CHAPTER 9 COMPLETE'], lines: [
  [0.4, 'drill', 'Permission to… take a nap… sir…'],
  [2.8, 'nutsy', "It dropped something! A golden ticket: 'Keep digging, little star! Love, R.'"],
  [6.4, 'rusty', 'Who is R? Whoever it is, they want us in Witchwood next.'],
], draw(t) {
  stageCam(0, -80);
  stTimber(-520); stTimber(120); stLantern(-520, -262, t); stLantern(120, -262, t); stCart(-470);
  stCrater(400);
  bossProp2('drill', 400, 0, { st: 'stuck', rot: -0.1, who: 'drill' });
  nutsy(-130, t > 3.4 && t < 4.4 ? -Math.abs(Math.sin(t * 9)) * 18 : 0, { face: 1 });
  rusty(-260, 0, t > 6.2 ? 'point' : 'stand', { face: 1 });
  stTicketDrop(400, -200, 2.2, -130);
  emote('nutsy', '!', 3.4, 5.4); emote('rusty', '?', 6.6, 8.8);
} });
STORIES.ch10 = () => ({ theme: 'forest', len: 15, title: [11.8, 'Witchwood', 'A dark forest where the mushrooms glow and the trees watch', 'CHAPTER 10'], lines: [
  [0.5, 'nutsy', 'Rusty… did that tree just blink at us?'],
  [3.2, 'rusty', "Trees don't blink, Nutsy."],
  [5.0, 'owl', 'Whoo goes there? Nocturna, Megacorp Night Watch. Lights out was HOURS ago!'],
  [9.2, 'owl', 'And R says the show must go on. So: SCREEEEECH!'],
], draw(t) {
  stageCam(0, -80);
  stTrunk(300, t, t < 4.6 ? 1 : 0);
  for (const [x, s, k] of [[-560, 1.1, 0], [-400, 0.8, 1], [-30, 1, 0], [540, 1.3, 1], [140, 0.7, 1]]) stMushroom(x, s, k, t);
  const fly = hop({ x: 300, y: -430 }, { x: 430, y: -330 }, 100, 4.6, 5.4, t), scr = t > 9.8 && t < 11.6;
  if (t > 4.6) bossProp2('owl', t < 5.4 ? fly.x : 430, 0, { st: scr ? 'screech' : t < 5.4 ? 'fly' : 'perch', dy: t < 5.4 ? fly.y : -330, rings: scr ? [0, 0.5].map(u => ({ r: 30 + ((t - 9.8) * 0.8 + u) % 1 * 1070 })) : [], who: 'owl' });
  if (once('pop', 4.6)) { SFX.wake(); for (let i = 0; i < 8; i++) puff(300 + rand(-30, 30), -430 + rand(-30, 30), { vx: rand(-120, 120), vy: rand(-120, 40), g: 200, life: 1.4, r: 4, k: 'leaf', rot: rand(0, 6), vr: rand(-6, 6), col: '#9aa0c0', drag: 1.2 }); }
  if (once('screech', 9.8)) { SFX.alert(); STORY.shake = 8; }
  nutsy(-130, 0, { face: 1 });
  rusty(t < 12.2 ? -260 : ease(-260, 900, 12.2, 14.8, t), 0, t < 12.2 ? (scr ? 'crouch' : 'stand') : 'run', { face: 1 });
  emote('nutsy', '?', 0.6, 3); emote('owl', 'angry', 9.4, 11.6);
} });
STORIES.out10 = () => ({ theme: 'forest', len: 13.2, title: [9.8, 'Witchwood cleared!', 'Next stop: Castle Rustmoor', 'CHAPTER 10 COMPLETE'], lines: [
  [0.4, 'owl', 'Whoo… turned on… the lights…'],
  [2.8, 'nutsy', "Golden ticket number two! 'The show must go on! Love, R.' There's a castle on the back."],
  [6.6, 'rusty', 'Castle Rustmoor. Who IS this R?'],
], draw(t) {
  stageCam(0, -80);
  stTrunk(300, t, 0);
  for (const [x, s, k] of [[-560, 1.1, 0], [-400, 0.8, 1], [-30, 1, 0], [540, 1.3, 1], [140, 0.7, 1]]) stMushroom(x, s, k, t);
  bossProp2('owl', 420, 0, { st: 'down', dy: -84, who: 'owl' });
  nutsy(-130, 0, { face: 1 });
  rusty(-260, 0, t > 6.4 ? 'point' : 'stand', { face: 1 });
  stTicketDrop(420, -140, 2.2, -130);
  emote('rusty', '?', 7.4, 9.6);
} });
STORIES.ch11 = () => ({ theme: 'castle', len: 15.4, title: [12.2, 'Castle Rustmoor', 'Torchlit halls, chandeliers on chains, and a knight who never sleeps', 'CHAPTER 11'], lines: [
  [0.5, 'knight', 'HALT! None shall pass Sir Rustalot! None have passed for three hundred years!'],
  [4.6, 'nutsy', 'Has anybody actually TRIED?'],
  [6.2, 'knight', '…Not as such. But a golden letter said guests were coming, so I polished EVERYTHING.'],
  [10.4, 'rusty', 'Very shiny. En garde!'],
], draw(t) {
  stageCam(0, -80);
  stBanner(-380, -560, t); stBanner(620, -560, t);
  stTorch(-560, -250, t); stTorch(-40, -250, t); stTorch(560, -250, t);
  const walk = t < 2.4;
  bossProp2('knight', ease(1100, 400, 0.2, 2.4, t), 0, { st: walk ? 'walk' : t > 10.6 ? 'raise' : 'idle', stride: t, who: 'knight' });
  if (once('halt', 2.4)) SFX.clang();
  if (once('raise', 10.6)) SFX.swing();
  nutsy(-130, 0, { face: 1 });
  rusty(t < 12.4 ? -260 : ease(-260, 900, 12.4, 15.2, t), 0, t < 10.4 ? 'stand' : t < 12.4 ? 'point' : 'run', { face: 1 });
  emote('knight', 'angry', 0.6, 3.6); emote('nutsy', '?', 4.6, 6.2); emote('knight', 'dots', 6.2, 7.4);
} });
STORIES.out11 = () => ({ theme: 'castle', len: 13.2, title: [9.8, 'Castle Rustmoor cleared!', 'Next stop: The Molten Core', 'CHAPTER 11 COMPLETE'], lines: [
  [0.4, 'knight', 'I yield! Thou hast a most excellent pair of trousers.'],
  [3.2, 'rusty', "Thanks. They're hydraulic."],
  [5.2, 'nutsy', "Ticket number three! 'Bring the heat! Love, R.' Uh oh. What heat?"],
], draw(t) {
  stageCam(0, -80);
  stBanner(-380, -560, t); stBanner(620, -560, t);
  stTorch(-560, -250, t); stTorch(-40, -250, t); stTorch(560, -250, t);
  bossProp2('knight', 420, 0, { st: 'daze', shield: 2, who: 'knight' });
  nutsy(-130, 0, { face: 1 });
  rusty(-260, 0, 'stand', { face: 1 });
  stTicketDrop(400, -320, 4.4, -130);
  emote('nutsy', '!', 5.6, 7.6);
} });
STORIES.ch12 = () => ({ theme: 'magma', len: 15.2, title: [11.8, 'The Molten Core', 'Basalt, lava falls, and something big asleep in the heat', 'CHAPTER 12'], lines: [
  [0.5, 'rusty', "Phew. It's hot enough down here to melt my rivets."],
  [3.4, 'nutsy', 'Shh! Something big is snoring under the lava.'],
  [6.0, 'golem', 'WHO… WOKE… MAGMAW?'],
  [8.6, 'golem', 'TICKET SAYS: ROAR FOR THE CROWD. YOU… ARE CROWD.'],
], draw(t) {
  stageCam(110, -100);
  stLavafall(-430, t); stLavafall(40, t);
  const ay = ease(600, 150, 5.4, 6.3, t);
  bossProp2('golem', 480, ay, { st: t > 9.4 && t < 11.2 ? 'roar' : 'idle', clipY: 0, who: 'golem' });
  stLava(200, 780, t);
  if (t < 5.4) { STORY.pos.golem = { x: 440, y: -40 }; emote('golem', 'zzz', 0.8, 5.3); }
  if (once('snore', 1)) SFX.snore(); if (once('snore2', 3.4)) SFX.snore();
  if (once('rise', 5.4)) { SFX.slam(1); STORY.shake = 10; }
  if (once('roar', 9.4)) { SFX.roar(); STORY.shake = 14; }
  nutsy(-130, t > 6 && t < 6.8 ? -Math.abs(Math.sin(t * 9)) * 24 : 0, { face: 1 });
  rusty(t < 12 ? -260 : ease(-260, 900, 12, 15, t), 0, t < 5.6 ? 'stand' : t < 7.2 ? 'shock' : t < 12 ? 'stand' : 'run', { face: 1 });
  emote('nutsy', 'dots', 3.6, 5.4); emote('rusty', '!', 5.6, 7);
} });
STORIES.out12 = () => ({ theme: 'magma', len: 13.2, title: [9.8, 'The Molten Core cleared!', 'Next stop: The Sunken Temple', 'CHAPTER 12 COMPLETE'], lines: [
  [0.4, 'golem', 'MAGMAW… COOL… DOWN… NOW…'],
  [2.8, 'nutsy', "He's purring! Like a big warm rock-kitty. And look: ticket number four!"],
  [6.4, 'rusty', "'Make a splash! Love, R.' Somewhere wet next, I bet. Good. I'm melting."],
], draw(t) {
  stageCam(110, -100);
  stLavafall(-430, t); stLavafall(40, t);
  bossProp2('golem', 480, 200, { broke: true, hp: 0.3, clipY: 0, who: 'golem' });
  stLava(200, 780, t);
  nutsy(-130, 0, { face: 1 });
  rusty(-260, 0, t > 6.2 ? 'point' : 'stand', { face: 1 });
  stTicketDrop(300, -200, 2.2, -130);
  emote('golem', 'heart', 3, 5.6);
} });
STORIES.ch13 = () => ({ theme: 'temple', len: 15.8, title: [12.6, 'The Sunken Temple', 'Flooded halls, glowing runes, and a face in the wall that remembers', 'CHAPTER 13'], lines: [
  [0.5, 'nutsy', 'Rusty, the walls are glowing. Glowing walls are never good news.'],
  [3.8, 'idol', 'VISITORS. I REMEMBER VISITORS. THEY NEVER REMEMBER ME.'],
  [7.4, 'rusty', "We'll remember you. Promise."],
  [9.2, 'idol', 'THEN REMEMBER THIS: CROSS, CIRCLE, TRIANGLE… OR THE ROOF COMES DOWN!'],
], draw(t) {
  stageCam(110, -100);
  stPillar(-440, 560, t); stPillar(690, 600, t);
  const cy = -290, idx = t > 9.8 ? Math.floor((t - 9.8) / 0.7) : -1, show = idx >= 0 && idx < 3, bad = t > 12 && t < 13.2;
  const jaw = STORY.talk === 'idol' ? 0.03 + Math.abs(Math.sin(t * 9)) * 0.1 : 0;
  bossProp2('idol', 420, 0, { st: bad ? 'wrong' : show ? 'show' : t > 3.6 ? 'answer' : 'wait', dy: cy, lit: show ? idx : -1, jaw, who: 'idol' });
  if (show && once('rune' + idx, 9.8 + idx * 0.7)) { const R = [[-100, -40], [100, -40], [0, -160]][idx], rx = 420 + R[0] * 0.85, ry = cy + R[1] * 0.85; SFX.ping(); for (let i = 0; i < 6; i++) puff(rx + rand(-40, 40), ry + rand(-40, 40), { k: 'glint', r: 16, col: '#bffff0', life: 0.7 }); }
  if (once('wake', 3.6)) SFX.wake();
  if (once('rumble', 12)) { SFX.crash(); STORY.shake = 12; for (let i = 0; i < 10; i++) puff(rand(-700, 900), -640, { vx: rand(-40, 40), vy: rand(0, 100), g: 1400, life: 1.4, k: 'chunk', r: 5 + Math.random() * 6, rot: rand(0, 6), vr: rand(-8, 8), col: pick(['#2e4448', '#3a5458', '#26383c']) }); }
  nutsy(-130, 0, { face: 1 });
  rusty(t < 12.6 ? -260 : ease(-260, 900, 12.6, 15.6, t), 0, t < 12 ? 'stand' : t < 12.6 ? 'shock' : 'run', { face: 1 });
  stWater(t);
  emote('nutsy', '!', 4, 6.4); emote('rusty', '!', 12, 12.8);
} });
STORIES.out13 = () => ({ theme: 'temple', len: 13.6, title: [10.2, 'The Sunken Temple cleared!', 'Next stop: Blossom Gardens', 'CHAPTER 13 COMPLETE'], lines: [
  [0.4, 'idol', 'CORRECT. AT LAST… SOMEONE LISTENED.'],
  [3.0, 'nutsy', "It's spitting out a gem! No, wait… a soggy golden ticket. Number five!"],
  [6.6, 'rusty', "'Stop and smell the flowers! Love, R.' Well, that sounds nice for once."],
], draw(t) {
  stageCam(110, -100);
  stPillar(-440, 560, t); stPillar(690, 600, t);
  bossProp2('idol', 420, 0, { st: 'answer', got: 3, dy: -290, jaw: ease(0, 1, 1.4, 2.2, t), who: 'idol' });
  if (once('open', 1.4)) SFX.wake();
  nutsy(-130, 0, { face: 1 });
  rusty(-260, 0, t > 6.4 ? 'point' : 'stand', { face: 1 });
  stTicketDrop(420, -180, 2.6, -130);
  stWater(t);
  emote('rusty', 'heart', 8.4, 10);
} });
STORIES.ch14 = () => ({ theme: 'blossom', len: 15.6, title: [12.4, 'Blossom Gardens', 'Cherry trees, gusts of petals, and a very busy queen', 'CHAPTER 14'], lines: [
  [0.5, 'nutsy', 'Flowers! Sunshine! Finally, a NORMAL place!'],
  [3.4, 'bee', 'BZZT! Megacorp Pollination Unit! Every flower gets pollinated, ON SCHEDULE!'],
  [7.4, 'rusty', "Even the ones that don't want to be?"],
  [9.2, 'bee', 'ESPECIALLY those! The big show needs a thousand bouquets, so BUZZ OFF!'],
], draw(t) {
  stageCam(0, -80);
  stCherry(-470, 1, t);
  stPetals(0.35);
  bossProp2('bee', ease(1200, 330, 2.6, 3.8, t), 0, { st: t > 9.2 && t < 11.6 ? 'aim' : 'fly', dy: ease(-560, -330, 2.6, 3.8, t), flower: 540, who: 'bee' });
  if (once('buzz', 2.6)) SFX.zap();
  nutsy(-130, t < 3.2 ? -Math.abs(Math.sin(t * 6)) * 22 : 0, { face: 1 });
  rusty(t < 12.6 ? -260 : ease(-260, 900, 12.6, 15.4, t), 0, t < 12.6 ? 'stand' : 'run', { face: 1 });
  emote('nutsy', 'heart', 0.6, 3); emote('nutsy', '!', 3.4, 5); emote('bee', 'angry', 9.2, 11.6);
} });
STORIES.out14 = () => ({ theme: 'blossom', len: 13.6, title: [10.2, 'Blossom Gardens cleared!', 'Next stop: The Abyss', 'CHAPTER 14 COMPLETE'], lines: [
  [0.4, 'bee', 'Bzz… on… break…'],
  [2.8, 'nutsy', "Ticket six! 'Dive deep, little stars! Love, R.' Dive? Rusty, I can't swim!"],
  [6.6, 'rusty', "Then hang on to my pants. We're going to the bottom of the sea."],
], draw(t) {
  stageCam(0, -80);
  stCherry(-470, 1, t);
  stPetals(0.35);
  bossProp2('bee', 380, 0, { st: 'stuck', dy: -70, flower: 560, pods: [0, 0, 0], who: 'bee' });
  nutsy(-130, 0, { face: 1 });
  rusty(-260, 0, 'stand', { face: 1 });
  stTicketDrop(380, -130, 2.2, -130);
  emote('nutsy', '!', 4.8, 6.4);
} });
STORIES.ch15 = () => ({ theme: 'abyss', len: 15.6, title: [12.4, 'The Abyss', 'The bottom of the sea, where the light is all alive', 'CHAPTER 15'], lines: [
  [0.5, 'rusty', "It's so dark down here, I can't even see my pants."],
  [3.4, 'nutsy', "Ooh, a little light! It's so pretty… and it's getting closer…"],
  [6.8, 'angler', 'Glub glub. Come closer, little snacks. Closer to the pretty light…'],
  [10.2, 'rusty', 'Nutsy. That light has TEETH.'],
], draw(t) {
  stageCam(80, -80);
  stKelp(-560, 380, t); stKelp(-440, 260, t); stKelp(560, 420, t); stKelp(660, 300, t);
  const ax = ease(1100, 470, 0.4, 6.6, t), ay = -250 + Math.sin(t * 1.2) * 14, chg = t > 10.2;
  bossProp2('angler', ax, 0, { st: chg ? 'charge' : 'swim', dy: ay, who: 'angler' });
  const lx = ax - 190, ly = ay - 120 + Math.sin(t * 2) * 10, open = ease(0, 1, 6.8, 8.4, t);
  stDark(lx, ly, 220 + open * 1200, 0.94 - open * 0.6);
  stGlow(lx, ly, chg ? 130 : 90, '170,240,255', 0.7); ctx.beginPath(); ctx.arc(lx, ly, chg ? 20 : 13, 0, TAU); fillInk(ctx, chg ? '#ffffff' : '#bff8ff', 3);
  if (once('glub', 6.8)) SFX.bloop();
  if (once('teeth', 10.2)) SFX.alert();
  nutsy(t < 6.8 ? ease(-130, -40, 3.4, 6.4, t) : ease(-40, -360, 10.2, 10.8, t), 0, { face: t > 10.2 ? -1 : 1 });
  rusty(-260, 0, t > 10.2 ? 'point' : 'stand', { face: 1 });
  emote('nutsy', 'heart', 3.8, 6.6); emote('rusty', '!', 10.2, 12);
} });
STORIES.out15 = () => ({ theme: 'abyss', len: 13.8, title: [10.4, 'The Abyss cleared!', 'Next stop: Hollow Manor', 'CHAPTER 15 COMPLETE'], lines: [
  [0.4, 'angler', 'Glub… lights… out…'],
  [2.8, 'nutsy', "Ticket seven, all soggy! 'Come for dinner! Love, R.' The address says Hollow Manor."],
  [6.8, 'rusty', 'A haunted house for dinner. What could possibly go wrong?'],
], draw(t) {
  stageCam(80, -80);
  stKelp(-560, 380, t); stKelp(-440, 260, t); stKelp(560, 420, t); stKelp(660, 300, t);
  bossProp2('angler', 480, 0, { st: 'dazzle', dy: -200 + Math.sin(t * 1.2) * 8, who: 'angler' });
  nutsy(-130, 0, { face: 1 });
  rusty(-260, 0, t > 6.6 ? 'point' : 'stand', { face: 1 });
  stTicketDrop(370, -190, 2.2, -130);
  emote('rusty', 'dots', 8.6, 10.2);
} });
STORIES.ch16 = () => ({ theme: 'manor', len: 15.2, title: [12.0, 'Hollow Manor', 'Creaking stairs, candles that light themselves, and a host who never left', 'CHAPTER 16'], lines: [
  [0.5, 'nutsy', 'Rusty… the candles just lit themselves.'],
  [3.2, 'rusty', 'Hello? We got a dinner invitation?'],
  [5.2, 'ghost', 'Welcome, welcome! Count Flicker, your host. Dinner is served… FOREVER!'],
  [9.4, 'nutsy', 'Is forever a long time? It sounds like a long time.'],
], draw(t) {
  stageCam(0, -80);
  stPortrait(130, -400, t);
  stCandle(-560, ease(0, 1, 0.5, 1.1, t), t); stCandle(-20, ease(0, 1, 1.1, 1.7, t), t); stCandle(580, ease(0, 1, 1.7, 2.3, t), t);
  for (const [k, at] of [[0, 0.5], [1, 1.1], [2, 1.7]]) if (once('lit' + k, at)) SFX.ping();
  bossProp2('ghost', 430, 0, { solid: ease(-0.28, 0.85, 4.4, 5.4, t), st: t > 7.4 && t < 9 ? 'swipe' : 'drift', dy: -260, who: 'ghost' });
  if (once('boo', 4.4)) SFX.wake();
  nutsy(t < 9.4 ? -130 : ease(-130, -360, 9.4, 9.9, t), 0, { face: 1 });
  rusty(t < 12.2 ? -260 : ease(-260, 900, 12.2, 15, t), 0, t < 12.2 ? 'stand' : 'run', { face: 1 });
  emote('nutsy', '!', 0.6, 3); emote('rusty', '?', 3.2, 5); emote('nutsy', 'dots', 9.6, 11.6);
} });
STORIES.out16 = () => ({ theme: 'manor', len: 15, title: [11.8, 'Hollow Manor cleared!', 'Next stop: the Carnival of Gears', 'CHAPTER 16 COMPLETE'], lines: [
  [0.4, 'ghost', "Oooh… I'm all… flickered out…"],
  [2.8, 'rusty', 'Thanks for dinner! Especially the running-away part.'],
  [5.4, 'nutsy', "Ticket eight, the last one! 'TONIGHT: The Greatest Show on Scrap! Starring… RUSTY!'"],
  [9.6, 'rusty', 'Starring ME? Okay, R. Time we met.'],
], draw(t) {
  stageCam(0, -80);
  stPortrait(130, -400, t);
  stCandle(-560, 0, t); stCandle(-20, 0, t); stCandle(580, 0, t);
  bossProp2('ghost', 440, 0, { solid: 0.3, dy: -170, who: 'ghost' });
  nutsy(-130, 0, { face: 1 });
  rusty(t < 11.8 ? -260 : ease(-260, 900, 11.8, 14.8, t), 0, t < 6.2 ? 'stand' : t < 9.6 ? 'shock' : t < 11.8 ? 'point' : 'run', { face: 1 });
  stTicketDrop(440, -220, 4.6, -130, 1.25);
  emote('rusty', '!', 6.2, 8.4);
} });
STORIES.ch17 = () => ({ theme: 'carnival', len: 17.6, title: [14.4, 'Carnival of Gears', 'Rides, games, balloons, and the greatest show on scrap', 'CHAPTER 17'], lines: [
  [0.5, 'nutsy', 'Lights! Rides! Popcorn! Rusty, look at it ALL!'],
  [3.4, 'rex', 'LADIES, GENTLEBOTS AND SQUIRRELS! Ringmaster Rex, at your service. R is for REX!'],
  [7.6, 'rusty', "You're R? You sent every one of those bosses after us!"],
  [10.6, 'rex', 'Megacorp Entertainment Division, still open! And tonight, the star of the show… is YOU!'],
], draw(t) {
  stageCam(0, -80);
  stTent(420, t);
  stBulbs(-1000, 140, -520, 80, t); stBulbs(140, 1200, -520, 80, t);
  stDrum(420);
  bossProp2('ring', 420, 0, { st: t > 4 && t < 7.4 ? 'seat' : 'idle', dy: ease(0, -116, 3.0, 3.35, t), clipY: -60, who: 'rex' });
  if (once('pop', 3.0)) { SFX.spring(); for (let i = 0; i < 16; i++) puff(420 + rand(-40, 40), -160, { vx: rand(-260, 260), vy: rand(-520, -220), g: 500, drag: 1, life: 2, r: 4 + Math.random() * 2, k: 'leaf', rot: rand(0, 6), vr: rand(-8, 8), col: pick(['#ff4f5f', '#ffd23f', '#5ae8ff', '#7aff8a', '#ff9ac8']) }); }
  stSpot(t < 10.6 ? 420 : -260, t < 10.6 ? ease(0, 1, 3.0, 3.6, t) : ease(0, 1, 11.6, 12.2, t));
  nutsy(-130, t < 3.2 ? -Math.abs(Math.sin(t * 6)) * 22 : 0, { face: 1 });
  rusty(-260, 0, t < 12 ? (t > 7.6 && t < 10.4 ? 'point' : 'stand') : 'shock', { face: 1 });
  if (once('star', 12)) SFX.secret();
  emote('nutsy', 'heart', 0.6, 3); emote('rusty', '!', 7.6, 9); emote('rusty', '?', 12.2, 14.2);
} });
STORIES.finale2 = () => ({ theme: 'carnival', len: 24, title: [19.8, 'THE END!', 'Thanks for playing Rusty Pants!', 'THE GREATEST SHOW ON SCRAP'], lines: [
  [0.4, 'rex', 'Dunked! By the star act himself! What a SHOW!'],
  [3.4, 'rusty', 'Why all the trouble, Rex? The tickets, the bosses, the giant drill?'],
  [7.0, 'rex', 'Megacorp forgot to close my division. Forty years of shows… and nobody ever came.'],
  [11.0, 'nutsy', "Well, WE came. And we'd come every week. If the rides were free."],
  [14.0, 'chrome', 'I checked the files three times. Rex really was the very last of Megacorp.'],
  [17.0, 'gramps', 'Then this carnival belongs to Green Valley now. First ride is on me!'],
], draw(t) {
  stageCam(0, -60);
  stTent(660, t);
  stBulbs(-1000, 140, -520, 80, t); stBulbs(140, 1200, -520, 80, t);
  bossProp2('ring', 400, 0, { st: 'dunked', tank: 400, dy: -146 + Math.sin(t * 2) * 3, who: 'rex' });
  bossProp('ceo', 100, 0, { cy: ease(-760, -300, 13.4, 14.4, t) + Math.sin(t * 2) * 8, who: 'chrome' });
  if (t > 16.4) gramps(ease(-900, -470, 16.4, 17.4, t), 0, { walk: t < 17.4 });
  nutsy(-130, t > 11 && t < 13.4 ? -Math.abs(Math.sin(t * 6)) * 24 : 0, { face: t > 11 ? 1 : -1 });
  rusty(-260, 0, t > 18 ? 'cheer' : 'stand', { face: 1 });
  emote('rex', 'dots', 8.4, 10.6); emote('rex', 'heart', 11.8, 13.8); emote('nutsy', 'heart', 18.2, 20);
  // fireworks over the big top
  for (let i = 0; i < 9; i++) if (once('fw' + i, 18.2 + i * 0.6)) {
    const fx = rand(-500, 600), fy = rand(-560, -380), col = pick(['#ff4f5f', '#ffd23f', '#5ae8ff', '#7aff8a', '#ff9ac8']);
    for (let k = 0; k < 22; k++) { const a = k / 22 * TAU, v = rand(220, 300); puff(fx, fy, { vx: Math.cos(a) * v, vy: Math.sin(a) * v, g: 160, drag: 1.6, life: 1.3, k: 'glint', r: 11, col }); }
    stGlow(fx, fy, 120, '255,240,200', 0.5); SFX.bp();
  }
  if (once('win', 19.8)) SFX.win();
} });
/* ---------------- the Scrapyard Market: little scenes for the shop ---------------- */
// Penny Pincher runs a junk stall at the edge of the Scrapyard. Try to buy something you can't afford and you get a
// short scene (one of a few, at random; never saved as seen). Buy an upgrade, a weapon or a pair of pants and Rusty
// tries it out at the stall, with a title card; those are saved as seen (with the item, for the theater).
// js/ui.js buy() starts them. MARKET is the item: { cat: 'gun'|'up'|'pants'|'look', key, kind (wardrobe slot), name, cost, from (old pants) }
let MARKET = null, marketLast = '';
const MKT_X = 150, MKT_PY = -56;   // the middle of the stall; how high Penny stands behind the counter (on a crate)
function playMarket(id, m, done) { MARKET = m; try { playStory(id, done); } finally { MARKET = null; } }
// a zigzag extendo-arm and a big red pincer (Penny's), in whatever space the caller has set up
function mkArm(x0, y0, x1, y1) {
  const dx = x1 - x0, dy = y1 - y0, L = Math.hypot(dx, dy) || 1, nx = -dy / L, ny = dx / L, n = Math.max(3, Math.round(L / 11));
  ctx.beginPath(); ctx.moveTo(x0, y0);
  for (let i = 1; i < n; i++) { const k = i / n, w = i % 2 ? 5 : -5; ctx.lineTo(x0 + dx * k + nx * w, y0 + dy * k + ny * w); }
  ctx.lineTo(x1, y1); ctx.strokeStyle = INK; ctx.lineWidth = 7; ctx.stroke(); ctx.strokeStyle = '#a8a2b4'; ctx.lineWidth = 3; ctx.stroke();
}
function mkClaw(x, y, a, open) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(a); ctx.fillStyle = '#d8402e'; ctx.strokeStyle = INK; ctx.lineWidth = 2.5;
  for (const sd of [-1, 1]) { ctx.save(); ctx.rotate(sd * (0.08 + open * 0.55)); ctx.beginPath(); ctx.moveTo(2, 0); ctx.quadraticCurveTo(12, sd * 15, 25, sd * 2); ctx.quadraticCurveTo(13, sd * 5, 2, 0); ctx.closePath(); ctx.fill(); ctx.stroke(); ctx.restore(); }
  ctx.beginPath(); ctx.arc(0, 0, 6, 0, TAU); ctx.fill(); ctx.stroke();
  ctx.restore();
}
// Penny Pincher: a grumpy old bin of a robot on treads, with a monocle, a coin-slot mouth and one very long pincer arm.
// o.reach: a point in the world for the long arm to go to, o.k: how far there (0..1). Returns where that claw is.
function penny(x, y, o) {
  o = o || {};
  const t = STORY.t, talk = STORY.talk === 'penny', f = o.face || -1, s = 1.4, by = y - (talk ? Math.abs(Math.sin(t * 9)) * 2 : 0);
  STORY.pos.penny = { x: x - f * 10, y: y - 190 };
  const k = o.reach ? clamp(o.k === undefined ? 1 : o.k, 0, 1) : 0;
  const hx = 40 + (o.reach ? (o.reach.x - x) / (f * s) - 40 : 0) * k, hy = -50 + (o.reach ? (o.reach.y - by) / s + 50 : 0) * k;
  const open = o.snap !== undefined ? o.snap : talk ? 0.35 + Math.sin(t * 16) * 0.3 : 0.12;
  ctx.save(); ctx.translate(x, by); ctx.scale(f * s, s); ctx.lineJoin = 'round'; ctx.lineCap = 'round';
  mkArm(-22, -62, -40, -38); mkClaw(-40, -38, 2.2, 0.15);
  ctx.strokeStyle = INK; ctx.lineWidth = 3; ctx.fillStyle = '#3a3448'; roundRect(ctx, -30, -16, 60, 16, 8); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#8a8296'; for (const wx of [-18, 0, 18]) { ctx.beginPath(); ctx.arc(wx, -8, 4.5, 0, TAU); ctx.fill(); ctx.stroke(); }
  // the body: a dented old bin, in an apron
  ctx.fillStyle = '#7f9a78'; ctx.beginPath(); ctx.moveTo(-24, -16); ctx.lineTo(-28, -100); ctx.lineTo(28, -100); ctx.lineTo(24, -16); ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#5f7a58'; ctx.beginPath(); ctx.ellipse(-16, -92, 5, 3, 0.5, 0, TAU); ctx.fill();
  ctx.fillStyle = '#e8c890'; ctx.beginPath(); ctx.moveTo(-17, -56); ctx.lineTo(17, -56); ctx.lineTo(20, -18); ctx.lineTo(-20, -18); ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.lineWidth = 2; roundRect(ctx, -8, -42, 16, 11, 3); ctx.stroke(); ctx.fillStyle = '#ffd23f'; ctx.beginPath(); ctx.arc(0, -47, 3, 0, TAU); ctx.fill(); ctx.stroke();
  // the face: one squint, one monocle, grumpy brows and a coin slot for a mouth
  ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(-18, -79); ctx.lineTo(-7, -78); ctx.stroke();
  ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.arc(9, -79, 8, 0, TAU); ctx.fill(); ctx.stroke();
  ctx.fillStyle = INK; ctx.beginPath(); ctx.arc(10.5 + (o.look || 0), -79, 3.4, 0, TAU); ctx.fill();
  if (!o.noMono) {
    ctx.lineWidth = 6; ctx.beginPath(); ctx.arc(9, -79, 11.5, 0, TAU); ctx.stroke(); ctx.strokeStyle = '#ffd23f'; ctx.lineWidth = 3; ctx.stroke();
    ctx.lineWidth = 2; ctx.setLineDash([3, 3]); ctx.beginPath(); ctx.moveTo(19, -73); ctx.quadraticCurveTo(27, -62, 21, -56); ctx.stroke(); ctx.setLineDash([]); ctx.strokeStyle = INK;
  }
  ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(-19, -88); ctx.lineTo(-6, -85); ctx.moveTo(0, -91); ctx.lineTo(19, -96); ctx.stroke();
  ctx.fillStyle = INK; roundRect(ctx, -9, -68, 18, talk ? 3 + Math.abs(Math.sin(t * 14)) * 4 : 3, 1.5); ctx.fill();
  // the lid, worn like a hat
  if (o.lid !== false) {
    const L = o.lid || { x: 0, y: 0, r: -0.1 };
    ctx.save(); ctx.translate(L.x, -101 + L.y); ctx.rotate(L.r); ctx.lineWidth = 3; ctx.fillStyle = '#9ab394';
    ctx.beginPath(); ctx.ellipse(0, 0, 32, 7, 0, 0, TAU); ctx.fill(); ctx.stroke(); ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(-9, -5); ctx.quadraticCurveTo(0, -15, 9, -5); ctx.stroke(); ctx.restore();
  }
  mkArm(24, -62, hx, hy); mkClaw(hx, hy, Math.atan2(hy + 62, hx - 24), open);
  ctx.restore();
  return { x: x + hx * f * s, y: by + hy * s };
}
function mkCog(x, y, r, col) {
  ctx.fillStyle = col; ctx.beginPath(); for (let i = 0; i < 16; i++) { const a = i / 16 * TAU, rr = i % 2 ? r * 0.75 : r; ctx.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); } ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#5a3a28'; ctx.beginPath(); ctx.arc(x, y, r * 0.3, 0, TAU); ctx.fill(); ctx.stroke();
}
// odds and ends for the shelves (x, y: where it sits)
function mkThing(x, y, kind) {
  ctx.strokeStyle = INK; ctx.lineWidth = 3;
  if (kind === 'cog') mkCog(x, y - 12, 11, '#ffd23f');
  else if (kind === 'jar') { ctx.fillStyle = 'rgba(170,225,255,.75)'; roundRect(ctx, x - 9, y - 24, 18, 24, 4); ctx.fill(); ctx.stroke(); ctx.fillStyle = '#8a8296'; ctx.beginPath(); ctx.arc(x - 3, y - 6, 3, 0, TAU); ctx.arc(x + 3, y - 12, 3, 0, TAU); ctx.fill(); }
  else if (kind === 'bulb') { ctx.fillStyle = '#fff3a0'; ctx.beginPath(); ctx.arc(x, y - 17, 9, 0, TAU); ctx.fill(); ctx.stroke(); ctx.fillStyle = '#8a8296'; ctx.fillRect(x - 5, y - 9, 10, 9); ctx.strokeRect(x - 5, y - 9, 10, 9); }
  else if (kind === 'tire') { ctx.fillStyle = '#2b2638'; ctx.beginPath(); ctx.arc(x, y - 15, 15, 0, TAU); ctx.fill(); ctx.stroke(); ctx.fillStyle = '#8a8296'; ctx.beginPath(); ctx.arc(x, y - 15, 6, 0, TAU); ctx.fill(); ctx.stroke(); }
  else if (kind === 'head') {
    ctx.fillStyle = '#c9c3cf'; roundRect(ctx, x - 13, y - 24, 26, 23, 6); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#ff5f6f'; ctx.beginPath(); ctx.arc(x - 5, y - 14, 3.5, 0, TAU); ctx.arc(x + 5, y - 14, 3.5, 0, TAU); ctx.fill();
    ctx.beginPath(); ctx.moveTo(x, y - 24); ctx.lineTo(x, y - 31); ctx.stroke();
  }
}
function mkSign(x, y, rot) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(rot || 0); ctx.strokeStyle = INK; ctx.lineWidth = 4;
  ctx.fillStyle = '#fff1b8'; roundRect(ctx, -130, -26, 260, 52, 10); ctx.fill(); ctx.stroke();
  ctx.textAlign = 'center'; ctx.fillStyle = '#e8403a'; ctx.font = '400 30px "Lilita One", sans-serif'; ctx.fillText("PENNY'S PARTS", 0, 4);
  ctx.fillStyle = INK; ctx.font = '600 12px Fredoka, sans-serif'; ctx.fillText('PRE-LOVED · EST. AGES AGO', 0, 19); ctx.textAlign = 'left';
  ctx.restore();
}
// the stall: a tin back wall with shelves, two posts, the sign on top and a striped awning (sag: how much it dips)
function mkStall(x, o) {
  o = o || {};
  ctx.save(); ctx.translate(x, 0); ctx.lineJoin = 'round'; ctx.strokeStyle = INK; ctx.lineWidth = 4;
  ctx.fillStyle = '#9a6a44'; ctx.fillRect(-160, -250, 320, 250); ctx.strokeRect(-160, -250, 320, 250);
  ctx.strokeStyle = 'rgba(28,18,38,.22)'; ctx.lineWidth = 3; ctx.beginPath(); for (let i = -140; i < 160; i += 20) { ctx.moveTo(i, -246); ctx.lineTo(i, -4); } ctx.stroke();
  ctx.strokeStyle = INK;
  for (const sy of [-196, -138]) { ctx.fillStyle = '#6a4a32'; ctx.fillRect(-150, sy, 300, 8); ctx.strokeRect(-150, sy, 300, 8); }
  for (const [ox, oy, kind] of [[-128, -196, 'cog'], [-92, -196, 'jar'], [-50, -196, 'bulb'], [40, -196, 'jar'], [86, -196, 'cog'], [126, -196, 'bulb'], [-120, -138, 'tire'], [-30, -138, 'bulb'], [16, -138, 'cog'], [120, -138, 'jar']]) mkThing(ox, oy, kind);
  if (!o.headGone) mkThing(70, -138, 'head');
  ctx.fillStyle = '#5a3a28'; ctx.lineWidth = 4; for (const px of [-176, 162]) { ctx.fillRect(px, -290, 14, 290); ctx.strokeRect(px, -290, 14, 290); }
  if (!o.noSign) mkSign(0, -318, o.signRot || 0);
  const n = 8, x0 = -194, w = 388 / n, sag = o.sag || 0, dip = q => sag * (1 - Math.pow(q / 194, 2));
  ctx.lineWidth = 3;
  for (let i = 0; i < n; i++) {
    const a = x0 + i * w, b = a + w, m = a + w / 2;
    ctx.fillStyle = i % 2 ? '#fff4e2' : '#e8403a';
    ctx.beginPath(); ctx.moveTo(a, -290 + dip(a) * 0.4); ctx.lineTo(b, -290 + dip(b) * 0.4); ctx.lineTo(b, -248 + dip(b)); ctx.quadraticCurveTo(m, -230 + dip(m), a, -248 + dip(a)); ctx.closePath(); ctx.fill(); ctx.stroke();
  }
  ctx.restore();
}
function mkCounter(x) {
  ctx.save(); ctx.translate(x, 0); ctx.strokeStyle = INK; ctx.lineWidth = 4;
  ctx.fillStyle = '#b07a48'; ctx.fillRect(-150, -88, 300, 88); ctx.strokeRect(-150, -88, 300, 88);
  ctx.strokeStyle = 'rgba(28,18,38,.25)'; ctx.lineWidth = 3; ctx.beginPath(); for (const yy of [-60, -32]) { ctx.moveTo(-148, yy); ctx.lineTo(148, yy); } ctx.stroke();
  ctx.strokeStyle = INK; ctx.lineWidth = 4; ctx.fillStyle = '#c88a55'; ctx.fillRect(-162, -100, 324, 14); ctx.strokeRect(-162, -100, 324, 14);
  ctx.save(); ctx.translate(70, -46); ctx.rotate(-0.06); ctx.lineWidth = 3; ctx.fillStyle = '#ffd23f'; roundRect(ctx, -52, -14, 104, 28, 6); ctx.fill(); ctx.stroke();
  ctx.fillStyle = INK; ctx.font = '400 16px "Lilita One", sans-serif'; ctx.textAlign = 'center'; ctx.fillText('NO REFUNDS', 0, 6); ctx.textAlign = 'left'; ctx.restore();
  ctx.restore();
}
function mkJunk(x) {
  ctx.save(); ctx.translate(x, 0); ctx.strokeStyle = INK; ctx.lineWidth = 4; ctx.lineJoin = 'round';
  ctx.fillStyle = '#5a4a5e'; ctx.beginPath(); ctx.moveTo(-120, 0); ctx.quadraticCurveTo(-80, -120, 0, -126); ctx.quadraticCurveTo(84, -110, 120, 0); ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#8a8296'; ctx.save(); ctx.translate(30, -98); ctx.rotate(-0.5); ctx.fillRect(-34, -7, 68, 14); ctx.strokeRect(-34, -7, 68, 14); ctx.restore();
  ctx.fillStyle = '#2b2638'; ctx.beginPath(); ctx.arc(-44, -64, 26, 0, TAU); ctx.fill(); ctx.stroke(); ctx.fillStyle = '#8a8296'; ctx.beginPath(); ctx.arc(-44, -64, 10, 0, TAU); ctx.fill(); ctx.stroke();
  mkCog(46, -50, 18, '#c88a4a');
  ctx.restore();
}
// a price tag on a post: the punchline of the "too poor" scenes (flip: squash it sideways, for turning it round)
function mkTag(x, text, rot, flip) {
  ctx.save(); ctx.translate(x, 0); ctx.strokeStyle = INK; ctx.lineWidth = 4;
  ctx.fillStyle = '#8a5a32'; ctx.fillRect(-5, -176, 10, 176); ctx.strokeRect(-5, -176, 10, 176);
  ctx.translate(0, -176); ctx.rotate(rot || 0); ctx.scale(flip === undefined ? 1 : Math.max(0.04, flip), 1);
  ctx.font = '400 24px "Lilita One", sans-serif'; const w = ctx.measureText(text).width + 26, h = 40;
  ctx.fillStyle = '#fff1b8'; roundRect(ctx, -w / 2, -h - 4, w, h, 9); ctx.fill(); ctx.stroke();
  ctx.fillStyle = INK; ctx.textAlign = 'center'; ctx.fillText(text, 0, -15); ctx.textAlign = 'left';
  ctx.restore();
}
function mkPiggy(x, y, rot) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(rot || 0); ctx.strokeStyle = INK; ctx.lineWidth = 3; ctx.fillStyle = '#ff9ac0';
  for (const lx of [-12, 6]) { ctx.fillRect(lx, 8, 7, 9); ctx.strokeRect(lx, 8, 7, 9); }
  ctx.beginPath(); ctx.ellipse(0, 0, 21, 15, 0, 0, TAU); ctx.fill(); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(4, -12); ctx.lineTo(10, -22); ctx.lineTo(14, -10); ctx.fill(); ctx.stroke();
  ctx.beginPath(); ctx.ellipse(21, 2, 5, 7, 0, 0, TAU); ctx.fill(); ctx.stroke();
  ctx.fillStyle = INK; ctx.beginPath(); ctx.arc(12, -4, 2.2, 0, TAU); ctx.arc(20, 0, 1.2, 0, TAU); ctx.arc(22, 4, 1.2, 0, TAU); ctx.fill(); ctx.fillRect(-8, -15, 11, 3);
  ctx.restore();
}
function mkCan(x, y, rot, part) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(rot || 0); ctx.strokeStyle = INK; ctx.lineWidth = 3;
  const top = part === 'bot' ? -14 : -28, bot = part === 'top' ? -14 : 0;
  ctx.fillStyle = '#c8302a'; ctx.fillRect(-11, top, 22, bot - top); ctx.strokeRect(-11, top, 22, bot - top);
  ctx.fillStyle = '#fff4e2'; const a = Math.max(top, -19), b = Math.min(bot, -9); if (b > a) ctx.fillRect(-11, a, 22, b - a);
  ctx.restore();
}
function mkOilCan(x, y, rot) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(rot || 0); ctx.strokeStyle = INK; ctx.lineWidth = 3;
  ctx.fillStyle = '#c8302a'; roundRect(ctx, -11, -13, 22, 26, 4); ctx.fill(); ctx.stroke(); ctx.fillStyle = '#ffd23f'; ctx.fillRect(-11, -4, 22, 8); ctx.strokeRect(-11, -4, 22, 8);
  ctx.beginPath(); ctx.moveTo(6, -13); ctx.lineTo(20, -26); ctx.stroke();
  ctx.restore();
}
function mkSpray(x, y, rot) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(rot || 0); ctx.strokeStyle = INK; ctx.lineWidth = 3;
  ctx.fillStyle = '#2a6ac8'; roundRect(ctx, -8, -16, 16, 30, 4); ctx.fill(); ctx.stroke(); ctx.fillStyle = '#ffd23f'; ctx.fillRect(-8, -4, 16, 9); ctx.strokeRect(-8, -4, 16, 9);
  ctx.fillStyle = '#c03030'; ctx.fillRect(-3, -23, 6, 7); ctx.strokeRect(-3, -23, 6, 7);
  ctx.restore();
}
// the changing booth: the frame (front false), then the curtain over whoever is inside (front true)
function mkBooth(x, openK, front) {
  const t = STORY.t;
  ctx.save(); ctx.translate(x, 0); ctx.strokeStyle = INK; ctx.lineWidth = 4;
  if (!front) {
    ctx.fillStyle = '#3a2a48'; ctx.fillRect(-70, -230, 140, 230); ctx.strokeRect(-70, -230, 140, 230);
    ctx.fillStyle = '#fff1b8'; roundRect(ctx, -64, -290, 128, 32, 8); ctx.fill(); ctx.stroke();
    ctx.fillStyle = INK; ctx.font = '400 18px "Lilita One", sans-serif'; ctx.textAlign = 'center'; ctx.fillText('CHANGING', 0, -268); ctx.textAlign = 'left';
  } else {
    const w = 140 * (1 - openK) + 24 * openK, wob = openK < 0.5 && t > 1.3 && t < 2.3 ? Math.sin(t * 26) * 6 : 0;
    ctx.fillStyle = '#a06bff'; ctx.beginPath(); ctx.moveTo(-70, -228); ctx.lineTo(-70 + w, -228); ctx.quadraticCurveTo(-70 + w + wob, -110, -70 + w - wob, -6); ctx.lineTo(-70, -6); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.strokeStyle = 'rgba(28,18,38,.35)'; ctx.lineWidth = 3; for (let i = 1; i < 5; i++) { const fx = -70 + w * i / 5; ctx.beginPath(); ctx.moveTo(fx, -224); ctx.quadraticCurveTo(fx + wob, -110, fx - wob * 0.5, -10); ctx.stroke(); }
    ctx.strokeStyle = INK; ctx.lineWidth = 4; ctx.fillStyle = '#6a4a32'; ctx.fillRect(-84, -252, 168, 18); ctx.strokeRect(-84, -252, 168, 18);
    for (const px of [-84, 70]) { ctx.fillRect(px, -244, 14, 244); ctx.strokeRect(px, -244, 14, 244); }
  }
  ctx.restore();
}
// the shop's own picture of the item (a canvas from js/ui.js), drawn standing on (x, y)
function marketIcon(m) {
  try {
    if (m.cat === 'gun') return gunIcon(m.key, 44);
    if (m.cat === 'up') return upIcon(m.key);
    if (m.cat === 'pants') return botIcon(m.key, 110, 100, null);
    if (m.cat === 'look') return lookIcon(m.kind, Object.assign({}, SAVE.look, { [m.kind]: m.key }), 100, 80);
  } catch (e) { /* no picture, no problem */ }
  return null;
}
function mkItem(icon, x, y, maxW, maxH, rot) {
  if (!icon) return;
  const w = parseFloat(icon.style.width) || 100, h = parseFloat(icon.style.height) || 80, k = Math.min(maxW / w, maxH / h);
  ctx.save(); ctx.translate(x, y); ctx.rotate(rot || 0); ctx.drawImage(icon, -w * k / 2, -h * k, w * k, h * k); ctx.restore();
}
function mkCushion(x, y) { ctx.fillStyle = '#a06bff'; ctx.strokeStyle = INK; ctx.lineWidth = 3; ctx.beginPath(); ctx.ellipse(x, y - 6, 48, 9, 0, 0, TAU); ctx.fill(); ctx.stroke(); }
// in and out again: 0 before a, up to 1 just after a, back to 0 by b
const mkWin = (t, a, b) => Math.min(ease(0, 1, a, a + 0.25, t), ease(1, 0, b - 0.25, b, t));
// Penny's claw doing some fixing at (x, y): little sparks and clanks
function mkFix(t, t0, t1, x, y, tag) {
  if (t < t0 || t > t1 - 0.2) return;
  const n = Math.floor((t - t0) / 0.3); if (n >= 1 && once(tag + n, t0 + n * 0.3)) { sparks(x, y, 6, -Math.PI / 2, 2.6, 380, '#ffd23f'); SFX.hit(); }
}
const mkText = (x, y, txt, col, size) => puff(x, y, { k: 'text', txt, r: size || 34, col: col || '#ffd23f', life: 1.1, vy: -60 });

/* the "can't afford it" scenes: a few at random, the item's price on a tag, and nobody gets anything */
function poorStory(m) {
  const cost = m.cost, have = SAVE.gears, need = Math.max(1, cost - have), nm = m.name, half = Math.max(1, Math.floor(cost / 2)), it = m.cat === 'pants' ? 'them' : 'it';
  const coins = have > 0 ? `*empties piggy bank* …${have} gear${have === 1 ? '' : 's'}!` : '*empties piggy bank* …one moth.';
  const V = [
    { gag: 'piggy', sign: `${cost} ⚙`, lines: [[0.2, 'rusty', `The ${nm}, please!`], [2.3, 'rusty', coins], [4.6, 'penny', `So just ${need} more. Off you pop, kiddo.`]] },
    { gag: 'hug', sign: 'NO GEARS, NO DEALS', lines: [[0.2, 'rusty', `Can I pay for the ${nm} with a hug?`], [2.3, 'penny', '*taps the sign with a pincer*'], [4.6, 'rusty', 'Worth a try.']] },
    { gag: 'haggle', sign: `${cost} ⚙`, sign2: `${cost * 2} ⚙`, lines: [[0.2, 'rusty', `${half} gears for the ${nm}. Final offer!`], [2.3, 'penny', `Counter-offer: ${cost * 2}.`], [4.6, 'rusty', `…${cost} sounds great, actually. Later. Bye!`]] },
    { gag: 'snip', sign: 'NO IOUs', lines: [[0.2, 'rusty', '*slides over a note* "I.O.U. some gears. Love, Rusty."'], [2.6, 'penny', '*snip snip* Cute. Still no.'], [4.6, 'rusty', `${need} gears short. Back to the levels!`]] },
  ];
  const C = {
    gun: [
      { gag: 'snap', sign: "LOOK, DON'T TOUCH", lines: [[0.2, 'rusty', `Can I just hold the ${nm}? For one second?`], [2.4, 'penny', 'Holding is for paying customers. *SNAP*'], [4.6, 'rusty', 'My fingers! …Oh. I have spares.']] },
      { gag: 'piggy', sign: `${cost} ⚙ (NO REFUNDS)`, lines: [[0.2, 'penny', `The ${nm}. Big bang, big price: ${cost} gears.`], [2.3, 'rusty', coins], [4.6, 'penny', 'Pew pew. Bye bye.']] },
    ],
    up: [
      { gag: 'scan', sign: `${cost} ⚙ + FITTING`, lines: [[0.2, 'rusty', `I'd like the ${nm}, please!`], [2.2, 'penny', '*scans wallet* …ERROR: WALLET TOO LIGHT.'], [4.6, 'rusty', 'I think my wallet needs an upgrade first.']] },
      { gag: 'hug', sign: 'NO HALF UPGRADES', lines: [[0.2, 'rusty', `How about HALF the ${nm}? For ${half}?`], [2.4, 'penny', 'Half an upgrade is a downgrade, kiddo.'], [4.6, 'rusty', `Fine. ${need} more gears it is.`]] },
    ],
    clothes: [
      { gag: 'tryon', sign: `${cost} ⚙ (DRY CLEAN ONLY)`, lines: [[0.2, 'rusty', `Ooh, the ${nm}! Can I try ${it} on?`], [2.4, 'penny', 'Trying on is for paying customers.'], [4.6, 'rusty', `${need} gears short. Fashion is pricey.`]] },
      { gag: 'lint', sign: "FASHION ISN'T FREE", lines: [[0.2, 'penny', `Very you. ${cost} gears of very you.`], [2.4, 'rusty', '*pats pockets* …a bolt and some lint?'], [4.6, 'penny', 'Lint is not money. I checked.']] },
    ],
  };
  const extra = C[m.cat === 'pants' || m.cat === 'look' ? 'clothes' : m.cat] || [], pool = V.concat(extra, extra);
  let i = (Math.random() * pool.length) | 0; if (pool.length > 1 && pool[i].gag + pool[i].sign === marketLast) i = (i + 1) % pool.length;
  const d = pool[i], icon = marketIcon(m); marketLast = d.gag + d.sign;
  return { theme: 'yard', len: 7.2, noSeen: true, lines: d.lines, draw(t) { drawPoor(t, d, icon, have, m); } };
}
function drawPoor(t, d, icon, have, m) {
  const g = d.gag, tagX = -78, R = -262, item = { x: MKT_X - 70, y: -100 }, win = (a, b) => mkWin(t, a, b);
  stageCam(-60, 0);
  mkJunk(-610); mkJunk(560);
  mkStall(MKT_X);
  // Rusty walks up, does the bit, then shuffles off
  let rx = t < 1.1 ? ease(-760, R, 0, 1.1, t) : t < 5.7 ? R : ease(R, -800, 5.7, 7.2, t), ry = 0;
  let pose = t < 1.1 ? 'run' : t < 4.6 ? 'stand' : t < 5.7 ? 'sad' : 'shuffle', face = t > 5.7 ? -1 : 1;
  let reach = null, k = 0, snap, ix = item.x, iy = item.y, irot = 0, tagRot = 0, flip, sign = d.sign;
  if (g === 'hug' || g === 'haggle') {
    reach = { x: tagX + 34, y: -206 + Math.abs(Math.sin(t * 14)) * 10 }; k = win(2.3, 3.8);
    if (t > 2.45 && t < 3.7) tagRot = Math.sin(t * 28) * 0.07;
    if (once('tap', 2.5)) SFX.hit();
  }
  if (g === 'hug' && t > 0.6 && t < 2.3) pose = 'hug';
  if (g === 'haggle' && t > 2.3) { if (t < 2.75) flip = Math.abs(Math.cos((t - 2.3) / 0.45 * Math.PI)); if (t > 2.52) sign = d.sign2; if (once('flip', 2.52)) SFX.swap(); }
  if (g === 'piggy' && t > 2.3 && t < 4.5) pose = 'cheer';
  if (g === 'snap') {
    if (t > 1.2 && t < 2.45) { rx = ease(R, -150, 1.2, 1.8, t); pose = 'point'; }
    else if (t >= 2.45 && t < 5.7) { const h = hop({ x: -150, y: 0 }, { x: R, y: 0 }, 70, 2.45, 2.9, t); rx = h.x; ry = h.y; if (t < 3.6) pose = 'shock'; }
    reach = { x: -96, y: -98 }; k = win(2.25, 3.2); snap = t > 2.3 && t < 3 ? Math.abs(Math.sin(t * 20)) * 0.8 : undefined;
    if (once('snap', 2.45)) { SFX.clang(); STORY.shake = 5; }
  }
  if (g === 'tryon') {
    const head = { x: R + 4, y: -170 + Math.sin(t * 5) * 4 };
    if (t > 0.6 && t < 1.4) { const h = hop(item, head, 80, 0.6, 1.4, t); ix = h.x; iy = h.y; irot = h.k * TAU; }
    else if (t >= 1.4 && t < 2.8) { ix = head.x; iy = head.y; }
    else if (t >= 2.8 && t < 3.3) { const h = hop(head, item, 40, 2.8, 3.3, t); ix = h.x; iy = h.y; }
    if (t > 0.8 && t < 2.8) pose = 'cheer'; else if (t >= 2.8 && t < 4.6) pose = 'shock';
    reach = { x: ix + 10, y: iy - 20 }; k = win(2.4, 3.4);
    if (once('yank', 2.8)) SFX.grab();
  }
  if (g === 'snip') {
    reach = { x: MKT_X - 120, y: -112 }; k = win(2.2, 3.1); snap = t > 2.5 && t < 2.9 ? Math.abs(Math.sin(t * 22)) * 0.8 : undefined;
    if (once('snip', 2.75)) { SFX.swing(); for (const s of [-1, 1]) puff(MKT_X - 120 + s * 8, -110, { vx: s * 60, vy: -120, g: 900, life: 1.2, k: 'chunk', r: 6, rot: 0, vr: s * 6, col: '#fff4e2' }); }
  }
  if (g === 'scan' && t > 3.6 && once('err', 3.6)) { SFX.deny(); mkText(R, -210, 'ERROR', '#ff3b4e'); }
  if (g === 'lint' && t > 2.4) {
    if (t < 4.5) pose = 'shock';
    for (const [n, at] of [[0, 2.6], [1, 2.9], [2, 3.2]]) if (once('lint' + n, at)) { puff(R + (n % 2 ? 22 : -22), -60, { vx: (n % 2 ? 40 : -40), vy: -40, life: 1.6, r: 6, col: '#c9c3cf' }); SFX.empty(); }
    if (once('bolt', 3.5)) puff(R + 18, -60, { vy: -160, g: 1400, life: 0.9, k: 'chunk', r: 5, rot: 0, vr: 9, col: '#8a8296' });
  }
  penny(MKT_X + 40, MKT_PY, { reach, k, snap, look: g === 'scan' ? -2 : 0 });
  mkCounter(MKT_X);
  mkCushion(item.x, item.y);
  if (g !== 'tryon') mkItem(icon, ix, iy - 4, 96, 64, irot);
  if (g === 'snip' && t > 0.4 && t < 2.75) { const nx = ease(R + 40, MKT_X - 120, 0.4, 1.3, t), ny = ease(-96, -108, 0.4, 1.3, t); ctx.save(); ctx.translate(nx, ny); ctx.rotate(-0.1); ctx.fillStyle = '#fff4e2'; ctx.strokeStyle = INK; ctx.lineWidth = 2.5; ctx.fillRect(-16, -11, 32, 22); ctx.strokeRect(-16, -11, 32, 22); ctx.fillStyle = INK; ctx.font = '400 11px "Lilita One", sans-serif'; ctx.textAlign = 'center'; ctx.fillText('I.O.U.', 0, 4); ctx.textAlign = 'left'; ctx.restore(); }
  mkTag(tagX, sign, tagRot, flip);
  // trying it on: clothes Rusty can wear go on for real, until Penny's claw takes them back
  const worn = g === 'tryon' && t >= 1.4 && t < 2.8 && (m.cat === 'pants' || (m.cat === 'look' && m.kind !== 'trail'));
  if (worn && once('poof', 1.4)) { SFX.swap(); sparks(R, -150, 10, -Math.PI / 2, TAU, 300, '#fff3a0'); }
  rusty(rx, ry, pose, { face, pants: worn && m.cat === 'pants' ? m.key : undefined, look: worn && m.cat === 'look' ? Object.assign({}, SAVE.look, { [m.kind]: m.key }) : undefined });
  if (g === 'tryon' && !worn) mkItem(icon, ix, iy, 84, 60, irot);
  if (g === 'piggy' && t > 2.3 && t < 4.5) {
    const px = R + 6, py = -196;
    mkPiggy(px, py + Math.sin(t * 30) * 4, Math.PI + Math.sin(t * 24) * 0.25);
    const n = Math.min(have, 4);
    for (let i = 0; i < n; i++) if (once('coin' + i, 2.7 + i * 0.32)) { puff(px, py + 16, { vx: rand(-50, 50), vy: -60, g: 1400, life: 1.1, k: 'chunk', r: 5, rot: 0, vr: 8, col: '#ffd23f' }); SFX.gear(); }
    if (!have && once('moth', 2.9)) puff(px, py + 10, { vx: 50, vy: -50, life: 2.4, r: 6, col: '#f4ece0' });
  }
  if (g === 'scan' && t > 2.2 && t < 4.2) {
    const ex = MKT_X + 40 - 9 * 1.4, ey = MKT_PY - 79 * 1.4, sy = -150 + ((t - 2.2) * 1.4 % 1) * 150;
    ctx.fillStyle = 'rgba(255,60,80,.28)'; ctx.beginPath(); ctx.moveTo(ex, ey); ctx.lineTo(R + 30, sy - 10); ctx.lineTo(R + 30, sy + 10); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#ff3b4e'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(R - 34, sy); ctx.lineTo(R + 34, sy); ctx.stroke();
  }
  if (g === 'hug') emote('rusty', 'heart', 0.7, 2.2);
  if (g === 'haggle') emote('rusty', '!', 2.7, 4.3);
  if (g === 'snap') emote('penny', 'angry', 2.4, 3.8);
  if (g === 'scan') emote('penny', '!', 3.6, 4.6);
  if (g === 'tryon') emote('rusty', 'heart', 1.4, 2.7);
  emote('rusty', 'dots', 4.8, 6.4);
}

/* the "you bought it" scenes: Rusty tries it out, with a title card */
const MK_UP = {
  pet:     { lines: [[0.2, 'penny', 'One helper drone. Answers to Bolt. Mostly.'], [2.1, 'rusty', 'Hello, Bolt! Who’s a good little drone?'], [3.7, 'penny', '…and it just took a gear out of my till. Typical.']], sub: l => l > 1 ? 'Lights the dark, fetches gears, and zaps foes' : 'Lights the dark and fetches gears for you' },
  oil:     { lines: [[0.2, 'penny', 'One Oil Injection. Hold still, this tickles.'], [2.1, 'rusty', 'Hee hee! HEE HEE! Stop it!'], [3.7, 'penny', 'Done. Try not to fall apart. It voids the warranty.']], sub: l => `${3 + l} hits before you fall apart` },
  spring:  { lines: [[0.2, 'penny', 'Hydraulic Springs, bolted on. Do NOT jump near the—'], [2.0, 'rusty', 'BOING!'], [3.7, 'penny', '…awning. My poor awning.']], sub: () => 'Jump higher, land softer' },
  wd40:    { lines: [[0.2, 'penny', 'WD-40 Boost. And no running in the shop.'], [2.0, 'rusty', 'WHEEEEEEEE!'], [3.7, 'penny', 'My monocle… it went in the wind.']], sub: () => 'A higher top speed, and you get there quicker' },
  dash:    { lines: [[0.2, 'penny', 'Jet Dash. Point, whoosh. Even you can do it.'], [2.0, 'rusty', 'Whoosh! Whoosh! Whoo—'], [3.7, 'rusty', '…I meant to do that.']], sub: () => 'SHIFT (or LT): a burst in any direction' },
  djump:   { lines: [[0.2, 'penny', 'Rocket Boots. Heroes only. Do NOT tell anyone I said that.'], [2.0, 'rusty', 'Hup… HUP!'], [3.7, 'penny', 'Two jumps. Show-off.']], sub: () => 'Jump again in mid-air' },
  grapple: { lines: [[0.2, 'penny', 'Grapple Hook. Whatever you do, do NOT hook the sign.'], [2.0, 'rusty', '*hooks the sign*'], [3.7, 'penny', 'Why do I even sell things.']], sub: () => 'Swing from hook points, let go, fly' },
};
function upStory(m) {
  const k = MK_UP[m.key] ? m.key : 'spring', U = UPGRADES[k], lvl = clamp(SAVE.up[k] || 1, 1, U.max), S = MK_UP[k];
  return { theme: 'yard', len: 7.8, seenAs: k, lines: S.lines, title: [4.9, U.name + '!', S.sub(lvl), `UPGRADE · LEVEL ${lvl} OF ${U.max}`], draw(t) { drawUp(t, k); } };
}
function drawUp(t, k) {
  const R = -200, win = (a, b) => mkWin(t, a, b);
  stageCam(-40, 0);
  mkJunk(-560); mkJunk(560);
  let rx = R, ry = 0, pose = 'stand', face = 1, rot = 0, reach = null, kk = 0, sag = 0, signRot = 0, noSign = false, noMono = false, held = null;
  const post = [];   // drawn over the stall
  if (k === 'oil') {
    reach = { x: R + 22, y: -196 }; kk = win(0.3, 2.1); held = 'oil';
    for (let i = 0; i < 8; i++) if (once('drop' + i, 0.7 + i * 0.15)) puff(R + 6, -186, { vy: 60, g: 1400, life: 0.3, r: 4, col: '#3a2a1a' });
    if (once('glug', 0.7)) SFX.oil();
    if (t > 2.0 && t < 3.4) { pose = 'cheer'; rot = Math.sin(t * 24) * 0.1; } else if (t >= 3.4) pose = 'cheer';
    if (once('shine', 3.4)) { sparks(R, -90, 14, -Math.PI / 2, TAU, 420, '#fff3a0'); for (let i = 0; i < 4; i++) puff(R + rand(-40, 40), -60 - rand(0, 90), { k: 'glint', r: 14, col: '#fff3a0', life: 0.9 }); SFX.bp(); }
    emote('rusty', 'heart', 3.5, 4.8);
  } else if (k === 'spring') {
    reach = { x: R + 8, y: -34 }; kk = win(0.3, 1.8); mkFix(t, 0.3, 1.8, R + 8, -30, 'fx');
    if (t > 1.75 && t < 2.0) pose = 'crouch';
    else if (t >= 2.0 && t < 2.55) { const h = hop({ x: R, y: 0 }, { x: 30, y: -282 }, 170, 2.0, 2.55, t); rx = h.x; ry = h.y; pose = 'cheer'; }
    else if (t >= 2.55 && t < 3.6) { const h = hop({ x: 30, y: -282 + sag * 0.6 }, { x: R, y: 0 }, 400, 2.75, 3.6, t); rx = h.x; ry = h.y; pose = t < 2.75 ? 'crouch' : 'cheer'; face = t < 2.75 ? 1 : -1; }
    else if (t >= 3.6) pose = 'cheer';
    if (t > 2.55) sag = 14 + 30 * Math.exp(-(t - 2.55) * 2.6) * Math.cos((t - 2.55) * 16);
    if (once('boing1', 2.0)) { SFX.spring(); mkText(R, -60, 'BOING!'); }
    if (once('boing2', 2.75)) { SFX.spring(); mkText(30, -330, 'BOING!'); }
    if (once('thud', 2.55)) SFX.land(800);
    if (once('land', 3.6)) { SFX.land(1100); STORY.shake = 6; }
    emote('penny', 'angry', 3.7, 4.8);
  } else if (k === 'wd40') {
    reach = { x: R + 10, y: -40 }; kk = win(0.3, 1.8); held = 'spray';
    for (let i = 0; i < 10; i++) if (once('mist' + i, 0.5 + i * 0.12)) steam(R + 4, -34, 2, rand(-80, 80), -40);
    if (once('psst', 0.5)) SFX.slide();
    const laps = [[2.0, 2.45, R, 780], [2.45, 2.9, -780, 780], [2.9, 3.4, -780, R]];
    for (const [a, b, x0, x1] of laps) if (t >= a && t < b) { rx = a === 2.9 ? ease(x0, x1, a, b, t) : x0 + (x1 - x0) * (t - a) / (b - a); pose = 'run'; }
    for (const [i, a] of [[0, 2.0], [1, 2.45], [2, 2.9]]) if (once('zoom' + i, a)) SFX.dash();
    if (once('skid', 3.35)) SFX.brake();
    if (t > 2.0 && t < 3.35) post.push(() => { ctx.strokeStyle = 'rgba(255,255,255,.75)'; ctx.lineWidth = 5; ctx.lineCap = 'round'; ctx.beginPath(); for (const yy of [-110, -70, -30]) { ctx.moveTo(rx - 50, yy); ctx.lineTo(rx - 200, yy); } ctx.stroke(); });
    noMono = t > 2.73;
    if (t > 2.73 && t < 3.5) post.push(() => { const h = hop({ x: MKT_X + 27, y: MKT_PY - 111 }, { x: 760, y: -120 }, 160, 2.73, 3.5, t); ctx.save(); ctx.translate(h.x, h.y); ctx.rotate(h.k * 14); ctx.strokeStyle = INK; ctx.lineWidth = 8; ctx.beginPath(); ctx.ellipse(0, 0, 16, 16 * Math.abs(Math.cos(h.k * 9)) + 2, 0, 0, TAU); ctx.stroke(); ctx.strokeStyle = '#ffd23f'; ctx.lineWidth = 4; ctx.stroke(); ctx.restore(); });
    if (t > 3.4) pose = 'cheer';
    emote('penny', '?', 3.0, 4.6);
  } else if (k === 'dash') {
    reach = { x: R - 16, y: -84 }; kk = win(0.3, 1.8); mkFix(t, 0.3, 1.8, R - 16, -84, 'fx');
    const path = [[2.0, 2.16, { x: R, y: 0 }, { x: -80, y: -230 }], [2.36, 2.52, { x: -80, y: -230 }, { x: -380, y: -230 }], [2.68, 2.82, { x: -380, y: -230 }, { x: -540, y: -130 }]];
    if (t >= 2.0 && t < 2.82) {
      let p = null, dir = 1;
      for (let i = 0; i < path.length; i++) { const [a, b, A, B] = path[i]; if (t >= a) { const q = clamp((t - a) / (b - a), 0, 1); p = { x: A.x + (B.x - A.x) * q, y: A.y + (B.y - A.y) * q }; dir = Math.sign(B.x - A.x) || 1; if (once('dash' + i, a)) SFX.dash(); if (t < b) { const n = Math.floor((t - a) / 0.03); if (once('tr' + i + '_' + n, a + n * 0.03)) puff(p.x, p.y - 60, { r: 12, col: '#49f0ff', life: 0.35 }); } } }
      rx = p.x; ry = p.y; pose = 'point'; face = dir;
    } else if (t >= 2.82 && t < 3.5) { rx = -540; ry = -176; pose = 'run'; rot = Math.PI; }
    else if (t >= 3.5 && t < 3.9) { const h = hop({ x: -540, y: -130 }, { x: -390, y: 0 }, 90, 3.5, 3.9, t); rx = h.x; ry = h.y; pose = 'shock'; }
    else if (t >= 3.9) { rx = -390; pose = 'stand'; }
    if (once('crash', 2.82)) { SFX.crash(); STORY.shake = 12; for (let i = 0; i < 8; i++) puff(-540, -110, { vx: rand(-320, 320), vy: rand(-520, -160), g: 1500, life: 1.2, k: 'chunk', r: rand(4, 8), rot: 0, vr: rand(-10, 10), col: pick(['#4e4a5a', '#8a3a1c', '#6a6478', '#c88a4a']) }); }
    emote('penny', '?', 3.0, 4.6);
  } else if (k === 'pet') {
    // Bolt pops out of a box on the counter, does a lap round Rusty, then nicks a gear from the till
    const box = { x: MKT_X - 60, y: MKT_PY - 150 }, orbit = a => ({ x: R + Math.cos(a) * 90, y: -100 + Math.sin(a) * 40 });
    let p = box;
    if (t >= 0.9 && t < 1.6) { const q = (t - 0.9) / 0.7, o = orbit(-Math.PI / 2); p = { x: box.x + (o.x - box.x) * q, y: box.y + (o.y - box.y) * q - Math.sin(q * Math.PI) * 60 }; }
    else if (t >= 1.6 && t < 3.0) p = orbit(-Math.PI / 2 + (t - 1.6) * 4.5);
    else if (t >= 3.0 && t < 3.6) { const q = (t - 3.0) / 0.6, o = orbit(-Math.PI / 2 + 1.4 * 4.5), till = { x: MKT_X + 90, y: MKT_PY - 150 }; p = { x: o.x + (till.x - o.x) * Math.sin(q * Math.PI), y: o.y + (till.y - o.y) * Math.sin(q * Math.PI) }; }
    else if (t >= 3.6) p = orbit(-Math.PI / 2 + (t - 1.6) * 2.5);
    if (t >= 0.9) post.push(() => { drawPet(ctx, p.x, p.y, t, 2, t >= 1.6 && t < 3 ? -1 : 1); if (t > 3.3) { ctx.save(); ctx.translate(p.x + 6, p.y + 18); ctx.fillStyle = '#ffd23f'; ctx.beginPath(); for (let j = 0; j < 12; j++) { const r = j % 2 ? 4 : 6, b = j * Math.PI / 6; ctx.lineTo(Math.cos(b) * r, Math.sin(b) * r); } ctx.closePath(); ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = 1.5; ctx.stroke(); ctx.restore(); } });
    if (once('pop', 0.9)) { SFX.bp(); sparks(box.x, box.y, 10, -Math.PI / 2, 2, 300, '#ffd23f'); }
    if (once('swipe', 3.3)) SFX.gear && SFX.gear();
    if (t > 1.6) pose = 'cheer';
    emote('rusty', 'heart', 2.1, 3.4); emote('penny', 'angry', 3.7, 5.0);
  } else if (k === 'djump') {
    // Rocket Boots: a jump, then a second one off a burst of flame, way up past the awning, then a show-off landing
    if (t > 1.9 && t < 2.3) { ry = -ease(0, 100, 1.9, 2.3, t); pose = 'crouch'; }
    else if (t >= 2.3 && t < 2.75) { ry = -ease(100, 210, 2.3, 2.75, t); pose = 'cheer'; }
    else if (t >= 2.75 && t < 3.25) { const u = (t - 2.75) / 0.5; ry = -210 * (1 - u * u); pose = 'cheer'; }
    if (once('j1', 1.9)) SFX.jump();
    if (once('j2', 2.3)) { SFX.flamejump(); for (let i = 0; i < 12; i++) puff(R + rand(-14, 14), -100, { vx: rand(-80, 80), vy: rand(60, 220), life: 0.5, r: rand(4, 8), grow: -8, col: i % 2 ? '#ffd23f' : '#ff6a1e', drag: 3 }); }
    if (once('land', 3.25)) { SFX.land(900); STORY.shake = 6; }
  } else if (k === 'grapple') {
    reach = { x: R + 16, y: -86 }; kk = win(0.3, 1.8); mkFix(t, 0.3, 1.8, R + 16, -86, 'fx');
    const A = { x: MKT_X - 100, y: -300 }, h0 = { x: R + 12, y: -90 }, r0 = Math.hypot(h0.x - A.x, h0.y - A.y), th0 = Math.atan2(h0.y - A.y, h0.x - A.x);
    let hand = h0;
    if (t >= 2.15 && t < 3.0) { const q = (t - 2.15) / 0.85, e = q * q * (3 - 2 * q), r = r0 + (200 - r0) * Math.min(1, q * 2), th = th0 + (0.35 - th0) * e; hand = { x: A.x + Math.cos(th) * r, y: A.y + Math.sin(th) * r }; rx = hand.x - 12; ry = hand.y + 90; pose = 'cheer'; signRot = Math.sin(t * 22) * 0.05; }
    else if (t >= 3.0) { const end = { x: A.x + Math.cos(0.35) * 200 - 12, y: A.y + Math.sin(0.35) * 200 + 90 }, h = hop(end, { x: 440, y: 0 }, 120, 3.0, 3.5, t); rx = h.x; ry = h.y; pose = t < 3.5 ? 'shock' : 'cheer'; face = t < 3.5 ? 1 : -1; noSign = true; }
    if (t >= 2.0 && t < 3.0) post.push(() => { const q = clamp((t - 2.0) / 0.15, 0, 1), ex = hand.x + (A.x - hand.x) * q, ey = hand.y + (A.y - hand.y) * q; ctx.lineCap = 'round'; ctx.strokeStyle = INK; ctx.lineWidth = 5; ctx.beginPath(); ctx.moveTo(hand.x, hand.y); ctx.lineTo(ex, ey); ctx.stroke(); ctx.strokeStyle = '#c9c3cf'; ctx.lineWidth = 2; ctx.stroke(); });
    if (once('fire', 2.0)) SFX.zip();
    if (once('rip', 3.0)) { SFX.crash(); sparks(A.x, A.y, 10, -Math.PI / 2, 2.4, 400); }
    if (once('bonk', 3.35)) { SFX.clang(); STORY.shake = 6; }
    if (once('land', 3.5)) SFX.land(700);
    emote('penny', 'angry', 3.5, 4.8);
  }
  mkStall(MKT_X, { sag, signRot, noSign });
  const hand = penny(MKT_X + 40, MKT_PY, { reach, k: kk, noMono });
  if (held === 'oil' && kk > 0.05) mkOilCan(hand.x, hand.y - 10, -2.3);
  if (held === 'spray' && kk > 0.05) mkSpray(hand.x, hand.y - 6, -0.6);
  mkCounter(MKT_X);
  if (k === 'grapple' && t >= 3.0) { const h = hop({ x: MKT_X, y: -318 }, { x: MKT_X + 40, y: MKT_PY - 174 }, 30, 3.0, 3.35, t); mkSign(h.x, h.y, h.k * 0.22); }
  for (const f of post) f();
  rusty(rx, ry, pose, { face, rot });
  if (k === 'dash' && t >= 2.82 && t < 3.5) mkJunk(-560);   // head first in the junk pile, legs kicking
}
// a weapon: a few tin cans on a drum out the side of the stall, and Penny's merchandise in the line of fire
const MK_GUN = { machete: 'Wide chopping swings', sword: 'Long reach, and it swats lasers away', deagle: 'Slow, loud, and it hits like a truck', revolver: 'Six quick shots, then a long reload', repeater: 'One heavy round at a time, and a mule kick', uzi: 'Hold to spray', shotgun: 'Six pellets at once', laser: 'Cuts through a whole line of trouble', rifle: 'Fast, accurate, fully automatic', minigun: 'Spins up, then never stops', rpg: 'One rocket, one big bang' };
function gunStory(m) {
  const w = WEAPONS[m.key] ? m.key : 'deagle', W = WEAPONS[w], melee = !!W.melee, rpg = w === 'rpg';
  const lines = [
    [0.2, 'penny', `One ${W.name}. Test range is round the side. Mind the merchandise.`],
    [2.0, 'rusty', melee ? 'Hi-YAH!' : rpg ? 'Fire in the hole!' : 'Pew! Pew pew!'],
    [3.7, 'penny', melee ? 'Clean cuts. Those cans were 2 gears each, by the way.' : rpg ? '…My lid. Where is my LID?' : '…That WAS the merchandise.'],
  ];
  return { theme: 'yard', len: 7.8, seenAs: w, lines, title: [4.9, W.name + '!', MK_GUN[w] || W.tip.split(/[.:]/)[0], 'NEW WEAPON'], draw(t) { drawGunTest(t, w); } };
}
function drawGunTest(t, w) {
  const W = WEAPONS[w], melee = !!W.melee, rpg = w === 'rpg', RX = 350, DX = 575;
  stageCam(60, 0);
  mkJunk(-560);
  const rapid = W.rate < 0.12, shots = melee ? [] : rpg ? [2.05] : rapid ? Array.from({ length: 13 }, (_, i) => 2.0 + i * 0.08) : [2.05, 2.45, 2.85];
  const hits = melee ? [2.33, 2.68, 3.03] : rpg ? [2.45, 2.45, 2.45] : rapid ? [2.2, 2.5, 2.8] : shots.map(s => s + 0.04);
  const ricochet = !melee && !rpg, headT = 3.05, lidK = rpg ? clamp((t - 2.5) / 0.9, 0, 1) : 0;
  mkStall(MKT_X, { headGone: ricochet && t > headT });
  penny(MKT_X + 40, MKT_PY, { face: 1, lid: rpg && t > 2.5 ? (lidK < 1 ? { x: -150 * lidK, y: -420 * lidK + 160 * lidK * lidK, r: lidK * 14 } : false) : undefined });
  mkCounter(MKT_X);
  // the drum and the cans: top one first, then the bottom two
  ctx.save(); ctx.translate(DX, 0); ctx.strokeStyle = INK; ctx.lineWidth = 4; ctx.fillStyle = '#2a6ac8'; ctx.fillRect(-32, -90, 64, 90); ctx.strokeRect(-32, -90, 64, 90);
  ctx.strokeStyle = 'rgba(28,18,38,.4)'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(-32, -60); ctx.lineTo(32, -60); ctx.moveTo(-32, -30); ctx.lineTo(32, -30); ctx.stroke(); ctx.restore();
  const cans = [[DX, -122], [DX - 13, -90], [DX + 13, -90]];
  cans.forEach(([cx, cy], i) => {
    const q = t - hits[i];
    if (q < 0) { mkCan(cx, cy, 0); return; }
    if (q > 1.3 && !melee) return;
    if (once('hit' + i, hits[i])) { sparks(cx, cy - 14, 8, -Math.PI / 2, 2.6, 420); if (!rpg) SFX.hit(); }
    const vx = 220 + i * 70, s = i === 1 ? -1 : 1;
    if (melee) { mkCan(cx, cy, 0, 'bot'); if (q < 1.3) mkCan(cx + vx * 0.5 * q, cy - 260 * q + 900 * q * q, q * 8 * s, 'top'); return; }
    else mkCan(cx + vx * q, cy - 320 * q + 900 * q * q, q * 9 * s);
  });
  // Rusty: holds it while Penny talks, then turns and lets rip
  let rx = RX, pose = 'stand', face = t < 1.9 ? -1 : 1, aim = null, swing, kick = 0, flash = false;
  if (melee) {
    if (t >= 1.9 && t < 2.2) { rx = ease(RX, 505, 1.9, 2.2, t); pose = 'run'; } else if (t >= 2.2) rx = 505;
    if (t >= 2.2 && t < 3.3) { aim = -0.3; for (const s of [2.22, 2.57, 2.92]) { if (t >= s && t < s + 0.24) swing = (t - s) / 0.24; if (once('sw' + s, s)) SFX.swing(); } }
  } else if (t >= 1.9 && t < 3.4) {
    aim = Math.atan2(-120 + 84, DX - RX - 10);
    shots.forEach((s, i) => {
      if (once('sh' + i, s)) { (SFX[w] || SFX.pistol)(); if (w === 'laser') { SFX.laser(); puff(RX + 46, -90, { k: 'beam', x1: DX + 40, y1: -126, col: '#ff4fa8', life: 0.3 }); } }
      const q = t - s; if (q >= 0 && q < 0.12) { kick = Math.max(kick, 1 - q / 0.12); flash = flash || q < 0.05; }
      if (!rpg && w !== 'laser' && q >= 0 && q < 0.06) { ctx.strokeStyle = '#ffd23f'; ctx.lineWidth = 3; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(RX + 52, -92); ctx.lineTo(DX, -118 + Math.sin(i * 2.3) * 14); ctx.stroke(); }
    });
  }
  if (t > 3.4) pose = 'cheer';
  if (rpg && t > 2.05 && t < 2.45) { const q = (t - 2.05) / 0.4, x = RX + 50 + (DX - RX - 50) * q, y = -92 - 28 * q; ctx.save(); ctx.translate(x, y); ctx.rotate(-0.12); ctx.fillStyle = '#5a6a3a'; ctx.strokeStyle = INK; ctx.lineWidth = 3; roundRect(ctx, -16, -5, 32, 10, 5); ctx.fill(); ctx.stroke(); ctx.restore(); puff(x - 18, y, { r: 9, col: '#ffb03a', life: 0.3 }); }
  if (rpg && once('boom', 2.45)) { boom(DX, -110, true); STORY.shake = 14; }
  if (ricochet && t > 2.95 && t < 3.08) { const q = (t - 2.95) / 0.13; ctx.strokeStyle = '#ffd23f'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(DX, -120); ctx.quadraticCurveTo(420, -260, DX + (MKT_X + 70 - DX) * q, -120 + (-150 + 120) * q); ctx.stroke(); }
  if (ricochet && once('ping', 2.95)) SFX.ping();
  if (ricochet && t > headT) { const h = hop({ x: MKT_X + 70, y: -138 }, { x: MKT_X + 170, y: 0 }, 50, headT, headT + 0.5, t); ctx.save(); ctx.translate(h.x, h.y); ctx.rotate(h.k * 4); mkThing(0, 12, 'head'); ctx.restore(); if (once('bonk', headT + 0.5)) SFX.clang(); }
  rusty(rx, 0, pose, { face, gun: w, aim, swing, kick, flash });
  emote('penny', 'angry', 3.7, 4.8);
}
// new pants: into the changing booth in the old ones, out in the new ones
function pantsStory(m) {
  const k = PANTS[m.key] ? m.key : 'neon', P = PANTS[k], from = m.from && m.from !== k ? m.from : 'copper';
  const lines = [[0.2, 'penny', 'Fresh off the blueprint. Changing booth is over there.'], [2.0, 'rusty', '*rustle rustle* …TA-DA!'], [3.7, 'penny', 'Stylish. And PAID FOR. My favourite look.']];
  return { theme: 'yard', len: 7.8, seenAs: k, lines, title: [4.9, P.name + '!', P.perk.split(':')[0], 'NEW PANTS'], draw(t) { drawPants(t, k, from); } };
}
function drawPants(t, k, from) {
  const B = -440, R = -200, openK = t < 1.15 ? 1 : t < 1.35 ? ease(1, 0, 1.15, 1.35, t) : t < 2.25 ? 0 : ease(0, 1, 2.25, 2.45, t);
  stageCam(-60, 0);
  mkJunk(560);
  mkStall(MKT_X);
  penny(MKT_X + 40, MKT_PY, { reach: { x: -260, y: -170 }, k: mkWin(t, 0.3, 1.7) });
  mkCounter(MKT_X);
  mkBooth(B, openK, false);
  let rx = R, pose = 'stand', face = 1, show = true;
  if (t >= 0.4 && t < 1.3) { rx = ease(R, B, 0.4, 1.3, t); pose = 'run'; face = -1; }
  else if (t >= 1.3 && t < 2.3) { rx = B; show = false; }
  else if (t >= 2.3 && t < 2.9) { rx = ease(B, -250, 2.3, 2.9, t); pose = 'run'; }
  else if (t >= 2.9) { rx = -250; pose = t < 3.7 ? 'cheer' : 'point'; }
  if (show) rusty(rx, 0, pose, { face, pants: t < 1.8 ? from : k });
  mkBooth(B, openK, true);
  const col = (PANTS_COL[from] || PANTS_COL.copper).base;
  for (const [i, a] of [[0, 1.6], [1, 1.95]]) if (once('toss' + i, a)) { puff(B + 30, -200, { vx: 120 + i * 60, vy: -380, g: 1300, life: 1.4, k: 'chunk', r: 9, rot: 0, vr: 7, col }); SFX.swap(); }
  if (once('tada', 2.3)) { sparks(B, -120, 16, -Math.PI / 2, TAU, 460, '#ffd23f'); for (let i = 0; i < 5; i++) puff(B + rand(-60, 60), -40 - rand(0, 160), { k: 'glint', r: 16, col: '#fff3a0', life: 1 }); SFX.bp(); }
  emote('rusty', 'heart', 3.0, 4.6);
}
STORIES.poor = () => poorStory(MARKET || { cat: 'gun', key: 'minigun', name: WEAPONS.minigun.name, cost: WEAPONS.minigun.cost });
STORIES.shopUp = () => upStory(MARKET && MARKET.cat === 'up' ? MARKET : { key: typeof SAVE.seen.shopUp === 'string' ? SAVE.seen.shopUp : 'spring' });
STORIES.shopGun = () => gunStory(MARKET && MARKET.cat === 'gun' ? MARKET : { key: typeof SAVE.seen.shopGun === 'string' ? SAVE.seen.shopGun : 'deagle' });
STORIES.shopPants = () => pantsStory(MARKET && MARKET.cat === 'pants' ? MARKET : { key: typeof SAVE.seen.shopPants === 'string' ? SAVE.seen.shopPants : 'neon', from: 'copper' });
// the cutscene theater: every story you have seen
const THEATER = [
  { id: 'intro', name: 'The Snatch', sub: 'Chrome Dome takes Nutsy' },
  { id: 'out1', name: 'Lucky Acorn', sub: 'After Mower Max' },
  { id: 'ch2', name: 'The Junk King', sub: 'Chapter 2 begins' },
  { id: 'out2', name: 'Off to the Factory', sub: 'After the Junk King' },
  { id: 'ch3', name: 'Quota!', sub: 'Chapter 3 begins' },
  { id: 'out3', name: 'Up to the Top Floor', sub: 'After Foreman Press' },
  { id: 'ch4', name: 'Ridiculous Trousers', sub: 'Chapter 4 begins' },
  { id: 'ending', name: 'Home Again', sub: 'After Chrome Dome' },
  { id: 'ch5', name: 'Harvest Time', sub: 'Chapter 5 begins' },
  { id: 'out5', name: 'Up the Mountain', sub: 'After Harvester Hank' },
  { id: 'ch6', name: 'Snowball Protocol', sub: 'Chapter 6 begins' },
  { id: 'finale', name: 'Scrap Pie for Everyone', sub: 'After the Yeti-9000' },
  { id: 'ch7', name: 'A Soggy Letter', sub: 'Chapter 7 begins' },
  { id: 'out7', name: 'Into the Clouds', sub: 'After Admiral Kraken' },
  { id: 'ch8', name: 'Thunder Orbs, Away!', sub: 'Chapter 8 begins' },
  { id: 'epilogue', name: 'A Picnic on a Cloud', sub: 'The ending' },
  { id: 'ch9', name: 'Ten-Hut!', sub: 'Chapter 9 begins' },
  { id: 'out9', name: 'A Golden Ticket', sub: 'After the Drill Sergeant' },
  { id: 'ch10', name: 'Whoo Goes There?', sub: 'Chapter 10 begins' },
  { id: 'out10', name: 'The Show Must Go On', sub: 'After Nocturna' },
  { id: 'ch11', name: 'None Shall Pass', sub: 'Chapter 11 begins' },
  { id: 'out11', name: 'Most Excellent Trousers', sub: 'After Sir Rustalot' },
  { id: 'ch12', name: 'Who Woke Magmaw?', sub: 'Chapter 12 begins' },
  { id: 'out12', name: 'Rock-Kitty', sub: 'After Magmaw' },
  { id: 'ch13', name: 'Cross, Circle, Triangle', sub: 'Chapter 13 begins' },
  { id: 'out13', name: 'Someone Listened', sub: 'After the Drowned Idol' },
  { id: 'ch14', name: 'Buzz Off!', sub: 'Chapter 14 begins' },
  { id: 'out14', name: 'Down to the Sea', sub: 'After Queen Bzzz' },
  { id: 'ch15', name: 'The Pretty Light', sub: 'Chapter 15 begins' },
  { id: 'out15', name: 'An Invitation to Dinner', sub: 'After the Angler' },
  { id: 'ch16', name: 'Dinner Is Served', sub: 'Chapter 16 begins' },
  { id: 'out16', name: 'Starring Rusty', sub: 'After Count Flicker' },
  { id: 'ch17', name: 'R Is for Rex', sub: 'Chapter 17 begins' },
  { id: 'finale2', name: 'The Greatest Show on Scrap', sub: 'The second ending' },
  // the Scrapyard Market: replays the last thing you bought of each kind
  { id: 'shopUp', name: 'Bolted On', sub: 'Buying an upgrade' },
  { id: 'shopGun', name: 'Mind the Merchandise', sub: 'Buying a weapon' },
  { id: 'shopPants', name: 'The Changing Booth', sub: 'Making new pants' },
];

/* ---------------- the engine ---------------- */
// the stage camera: centred on world (x, y), zoom 1 fits about 1200 x 720 of the stage on screen
function stageCam(x, y, zoom) { cam.z = Math.min(W / 1200, H / 720) * 1.05 * (zoom || 1); cam.x = x; cam.y = y - H * 0.16 / cam.z; }
function playStory(id, done) {
  auInit();
  STORY.id = id; STORY.def = STORIES[id](); STORY.t = 0; STORY.done = done; STORY.line = -1; STORY.chars = 0; STORY.talk = null; STORY.pos = {}; STORY.fx = {}; STORY.shake = 0;
  // the shop's "too poor" scenes are never saved; the shop's buying scenes save what you bought, for the theater
  if (!STORY.def.noSeen) { SAVE.seen[id] = STORY.def.seenAs || 1; saveGame(); }
  G.mode = 'story'; parts.length = 0; show('story'); hint('');
  $('#dlg').classList.remove('on'); $('#stTitle').classList.remove('on');
  MUS.busy = 0;
}
function endStory() {
  if (G.mode !== 'story') return;
  G.mode = 'menu'; $('#story').classList.remove('on');
  const d = STORY.done; STORY.done = null; if (d) d();
}
function nextLine() {
  if (G.mode !== 'story') return;
  const L = STORY.def.lines, i = STORY.line;
  if (i >= 0 && STORY.chars < L[i][2].length) { STORY.chars = L[i][2].length; return; }       // finish the line
  const nxt = L[i + 1];
  if (nxt) STORY.t = Math.max(STORY.t, nxt[0]);
  else if (STORY.def.title && STORY.t < STORY.def.title[0]) STORY.t = STORY.def.title[0];
  else endStory();
}
function storyUpdate(dt) {
  const D = STORY.def; STORY.t += dt; STORY.shake = Math.max(0, (STORY.shake || 0) - dt * 30);
  const L = D.lines; let i = -1; for (let k = 0; k < L.length; k++) if (L[k][0] <= STORY.t) i = k;
  if (i !== STORY.line) { STORY.line = i; STORY.chars = 0; if (i >= 0) { const who = L[i][1]; $('#dlgName').textContent = CAST[who].name; drawPortrait($('#dlgWho'), who); $('#dlg').classList.add('on'); } }
  if (i >= 0) {
    const text = L[i][2], before = Math.floor(STORY.chars);
    STORY.chars = Math.min(text.length, STORY.chars + dt * voiceRate(L[i][1]));   // (everybody talks at their own speed)
    const now = Math.floor(STORY.chars);
    for (let k = before; k < now; k++) voiceBlip(L[i][1], text, k, 1);
    $('#dlgText').textContent = text.slice(0, now);
    // the speaker stops talking a little after their line is typed out
    STORY.talk = STORY.chars < text.length || STORY.t - L[i][0] < text.length / voiceRate(L[i][1]) + 0.4 ? L[i][1] : null;
    const nextAt = L[i + 1] ? L[i + 1][0] : D.title ? D.title[0] : D.len;
    if (STORY.t > nextAt - 0.05 && STORY.chars < text.length) STORY.chars = text.length;
  }
  if (D.title && STORY.t >= D.title[0]) {
    if (!$('#stTitle').classList.contains('on')) { $('#stKick').textContent = D.title[3] || ''; $('#stName').textContent = D.title[1]; $('#stSub').textContent = D.title[2] || ''; $('#stTitle').classList.add('on'); $('#dlg').classList.remove('on'); SFX.cp(); }
  }
  if (STORY.t >= D.len) endStory();
  updParts(dt);
}
function storyRender() {
  const D = STORY.def;
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  stageCam(0, 0);
  // draw once to place the camera (the story's draw() may move it), then for real
  ctx.save(); ctx.globalAlpha = 0; D.draw(STORY.t); ctx.restore();
  const camNow = { x: cam.x, y: cam.y, z: cam.z };
  drawBackdrop(D.theme, camNow, G.t);
  const sh = STORY.shake > 0.3 ? STORY.shake : 0;
  ctx.save(); ctx.translate(W / 2 + (sh ? rand(-sh, sh) : 0), H / 2 + (sh ? rand(-sh, sh) : 0)); ctx.scale(cam.z, cam.z); ctx.translate(-cam.x, -cam.y);
  stageGround(D.theme);
  D.draw(STORY.t);
  drawParts();
  ctx.restore();
  // the second adventure's weather (petals, marine snow, candle dust, confetti), in front of the stage
  if (D.theme === 'blossom' || D.theme === 'abyss' || D.theme === 'manor' || D.theme === 'carnival') drawWeather(D.theme, camNow, G.t);
  // and the scene's own screen effects on top (fades, captions, tints: js/saga.js)
  if (D.over) { ctx.save(); D.over(STORY.t); ctx.restore(); }
}
// a speaker's face for the dialog box
function drawPortrait(c, who) {
  const d = 2, g = c.getContext('2d'); c.width = 72 * d; c.height = 72 * d; g.setTransform(d, 0, 0, d, 0, 0);
  g.fillStyle = '#e8f6ff'; g.fillRect(0, 0, 72, 72);
  g.save();
  if (who === 'rusty') { const p = standPose(); p.face = 1; p.pants = SAVE.wear; const h = headLocal(p); g.translate(40, 46); g.scale(1.7, 1.7); g.translate(-h.x, -h.y); drawBot(g, p); }
  else if (who === 'chrome') { g.translate(36, 80); g.scale(1.25, 1.25); g.fillStyle = '#2b2638'; const gr = g.createRadialGradient(-12, -40, 4, 0, -28, 40); gr.addColorStop(0, '#fff'); gr.addColorStop(0.4, '#d8e2ee'); gr.addColorStop(1, '#8a96aa'); g.fillStyle = gr; g.strokeStyle = INK; g.lineWidth = 3; g.beginPath(); g.arc(0, -30, 26, 0, TAU); g.fill(); g.stroke(); g.beginPath(); g.arc(9, -30, 7, 0, TAU); g.stroke(); g.fillStyle = INK; g.beginPath(); g.arc(-9, -30, 3, 0, TAU); g.arc(9, -30, 3, 0, TAU); g.fill(); g.fillStyle = '#4a3a5a'; g.fillRect(-12, -18, 24, 5); }
  else {
    const col = { nutsy: '#e07a35', gramps: '#3e6ab8', mower: '#5cc84c', king: '#e8403a', press: '#f0b030', hank: '#d8402e', yeti: '#eef4fb', kraken: '#d85a86', baron: '#5a6aa8', penny: '#7f9a78',
      drill: '#e8a020', owl: '#4a4a6a', knight: '#a8a4b8', golem: '#3a2620', idol: '#2e4448', bee: '#ffc93a', angler: '#22344e', ghost: '#e8e4f4', rex: '#f2c8a0' }[who] || '#888';
    g.fillStyle = col; g.strokeStyle = INK; g.lineWidth = 4; g.beginPath(); g.arc(36, 40, 24, 0, TAU); g.fill(); g.stroke();
    g.fillStyle = '#fff'; g.beginPath(); g.arc(28, 36, 6, 0, TAU); g.arc(44, 36, 6, 0, TAU); g.fill(); g.stroke();
    g.fillStyle = INK; g.beginPath(); g.arc(29, 37, 2.6, 0, TAU); g.arc(45, 37, 2.6, 0, TAU); g.fill();
    if (who === 'nutsy') { g.fillStyle = col; for (const ex of [22, 46]) { g.beginPath(); g.moveTo(ex, 22); g.lineTo(ex + 4, 8); g.lineTo(ex + 8, 22); g.fill(); g.stroke(); } }
    if (who === 'gramps') { g.fillStyle = '#fff'; g.beginPath(); g.ellipse(36, 52, 14, 5, 0, 0, TAU); g.fill(); g.stroke(); }
    if (who === 'king') { g.fillStyle = '#ffd23f'; g.beginPath(); g.moveTo(20, 18); g.lineTo(24, 4); g.lineTo(32, 14); g.lineTo(36, 2); g.lineTo(40, 14); g.lineTo(48, 4); g.lineTo(52, 18); g.closePath(); g.fill(); g.stroke(); }
    if (who === 'press') { g.fillStyle = '#ffd23f'; g.beginPath(); g.arc(36, 22, 22, Math.PI, 0); g.fill(); g.stroke(); }
    if (who === 'rex' || who === 'ghost') { g.fillStyle = '#2b2238'; g.beginPath(); g.ellipse(36, 17, 22, 4, 0, 0, TAU); g.fill(); g.stroke(); g.fillRect(25, 1, 22, 15); g.strokeRect(25, 1, 22, 15); g.fillStyle = who === 'rex' ? '#ffd23f' : '#c8302a'; g.fillRect(25, 11, 22, 4); }
    if (who === 'rex') { g.fillStyle = INK; g.beginPath(); g.moveTo(36, 50); g.quadraticCurveTo(24, 44, 16, 54); g.quadraticCurveTo(26, 50, 36, 53); g.quadraticCurveTo(46, 50, 56, 54); g.quadraticCurveTo(48, 44, 36, 50); g.fill(); }
    if (who === 'bee') { g.fillStyle = '#ffd23f'; g.beginPath(); g.moveTo(24, 20); g.lineTo(26, 8); g.lineTo(32, 16); g.lineTo(36, 6); g.lineTo(40, 16); g.lineTo(46, 8); g.lineTo(48, 20); g.closePath(); g.fill(); g.stroke(); }
    if (who === 'owl') { g.fillStyle = col; for (const s of [-1, 1]) { g.beginPath(); g.moveTo(36 + s * 10, 20); g.lineTo(36 + s * 22, 6); g.lineTo(36 + s * 22, 24); g.closePath(); g.fill(); g.stroke(); } }
    if (who === 'golem' || who === 'drill') { g.strokeStyle = '#ff8a3a'; g.lineWidth = 3; g.beginPath(); g.moveTo(22, 50); g.lineTo(30, 54); g.lineTo(38, 50); g.lineTo(46, 55); g.stroke(); g.strokeStyle = INK; }
    if (who === 'penny') { g.strokeStyle = '#ffd23f'; g.lineWidth = 3; g.beginPath(); g.arc(44, 36, 9, 0, TAU); g.stroke(); g.strokeStyle = INK; g.fillStyle = '#9ab394'; g.beginPath(); g.ellipse(36, 17, 26, 6, -0.1, 0, TAU); g.fill(); g.stroke(); g.fillStyle = INK; g.fillRect(28, 50, 16, 3); }
  }
  g.restore();
}
$('#btnSkip').onclick = e => { e.stopPropagation(); SFX.click(); endStory(); };
$('#story').addEventListener('pointerdown', e => { if (e.target.closest('#btnSkip')) return; nextLine(); });
addEventListener('keydown', e => {
  if (G.mode !== 'story') return;
  // stopImmediatePropagation: the key that ends a scene must not also reach the menu it returns to (js/input.js would
  // read that same Escape as "back" and close the shop or chapter panel straight away)
  if (e.key === 'Escape') { e.preventDefault(); e.stopImmediatePropagation(); endStory(); }
  else if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); e.stopImmediatePropagation(); nextLine(); }
});

/* ---------------- the theater ---------------- */
let theaterFrom = 'title';
function openTheater(from) {
  if (from) theaterFrom = from;
  G.mode = 'menu'; show('theater');
  const box = $('#thList'); box.textContent = '';
  for (const s of THEATER) {
    const open = !!SAVE.seen[s.id] || cheatOn('reel');   // (the Popcorn cheat opens them all)
    const b = document.createElement('button'); b.className = 'thcard' + (open ? '' : ' locked');
    b.innerHTML = `<b>${open ? s.name : '???'}</b><small>${open ? s.sub : 'Keep playing to unlock'}</small>`;
    b.onclick = () => { auInit(); if (!open) { SFX.deny(); return; } SFX.click(); playStory(s.id, () => openTheater()); };
    box.appendChild(b);
  }
}
$('#btnTheaterBack').onclick = () => { SFX.click(); if (theaterFrom === 'hub') backToHub(); else showTitle(); };
