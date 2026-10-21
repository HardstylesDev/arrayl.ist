/* craft.wars: particles: splashes, sparks, smoke, scrap, confetti and floating text.
   Every js/ file is a plain script sharing one top-level scope; index.html loads them in order. */
"use strict";
/* ---------------- particles ---------------- */
const parts = [];
const cap = () => Math.min(calm() ? 350 : 900, [150, 350, 600, 900][F().parts]);
const addP = p => { if (parts.length < cap()) { if (p.d === undefined) p.d = LANE; parts.push(p); } };
const many = n => calm() ? Math.ceil(n / 2) : n;
function puff(x, y, n, color, spd, size, life) { for (let i = 0; i < many(n); i++) { const a = Math.random() * 6.28, s = Math.random() * spd; addP({ k: 'puff', x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s + 0.3, r: size * (0.6 + Math.random() * 0.7), life: life * (0.6 + Math.random() * 0.6), t: 0, c: color, d: LANE + (Math.random() - 0.5) * 0.8 }); } }
function smoke(x, y, n, size) { for (let i = 0; i < many(n); i++) addP({ k: 'smoke', x: x + (Math.random() - 0.5) * size, y: y + Math.random() * size * 0.5, vx: (Math.random() - 0.5) * 1.2, vy: 1 + Math.random() * 1.8, r: size * (0.4 + Math.random() * 0.4), life: 1.4 + Math.random(), t: 0, d: LANE + Math.random() * 0.6 }); }
function fire(x, y, n, size) { for (let i = 0; i < many(n); i++) { const a = Math.random() * 6.28, s = Math.random() * size * 3; addP({ k: 'fire', x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s + 1, r: size * (0.5 + Math.random() * 0.6), life: 0.35 + Math.random() * 0.35, t: 0 }); } }
function sparks(x, y, n, color) { for (let i = 0; i < many(n); i++) { const a = Math.random() * 6.28, s = 2 + Math.random() * 7; addP({ k: 'star', x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, a: Math.random() * 3, va: 6, r: 0.1 + Math.random() * 0.16, life: 0.4 + Math.random() * 0.4, t: 0, c: color || '#ffe36b' }); } }
// robot bits: little plates, gears and hex nuts that bounce off the decks and sink in the sea
function scrap(x, y, n, color, spd, up) {
  for (let i = 0; i < many(n); i++) {
    const a = Math.random() * 6.28, s = spd * (0.3 + Math.random() * 0.9), k = i % 3 === 0 ? 'gear' : i % 3 === 1 ? 'nut' : 'chunk';
    addP({ k, x: x + (Math.random() - .5) * 0.4, y: y + (Math.random() - .5) * 0.4, vx: Math.cos(a) * s, vy: Math.abs(Math.sin(a)) * s * 0.8 + (up || 3), a: Math.random() * 6.28, va: (Math.random() - .5) * 14, r: 0.09 + Math.random() * 0.1, life: 1.4 + Math.random() * 1.1, t: 0, c: k === 'chunk' ? color : pick(['#b9b5cc', '#d6d3e6', '#8a86a3', '#ffd23f']), d: LANE + (Math.random() - 0.5) * 0.9 });
  }
}
function splashFx(x, n, big, sink) {
  aquaSplash(x, sink);
  for (let i = 0; i < many(n); i++) { const a = Math.PI / 2 + (Math.random() - 0.5) * 1.5, s = (big ? 5 : 3) + Math.random() * (big ? 7 : 4); addP({ k: 'drop', x: x + (Math.random() - 0.5) * 0.5, y: 0.05, vx: Math.cos(a) * s, vy: Math.sin(a) * s, r: 0.07 + Math.random() * (big ? 0.12 : 0.08), life: 2, t: 0, d: LANE + (Math.random() - 0.5) * 0.8 }); }
  addP({ k: 'crown', x, y: 0, r: big ? 1.2 : 0.85, life: big ? 0.8 : 0.55, t: 0 });
  addP({ k: 'foam', x, y: 0, r: big ? 1.7 : 0.9, life: big ? 2.4 : 1.6, t: 0 });
  addP({ k: 'wring', x, y: 0, r: big ? 2.6 : 1.3, life: big ? 1.1 : 0.8, t: 0 });
  addP({ k: 'wring', x, y: 0, r: big ? 1.8 : 0.9, life: 0.9, t: -0.18 });
  addP({ k: 'wring', x, y: 0, r: big ? 3.4 : 1.7, life: 1.3, t: -0.4 });
  if (bg) { ripples.push({ x, t: bg.t, a: big ? 1 : 0.45 }); if (ripples.length > 14) ripples.shift(); }
  if (layers.front) layers.front.at = -9;
}
function ringFx(x, y, R, color) { addP({ k: 'ring', x, y, r: R, life: 0.5, t: 0, c: color }); }
function popText(x, y, text, color, size, life) { addP({ k: 'text', x, y, vx: 0, vy: 2.2, text, c: color || '#fff', r: size || 0.55, life: life || 1.1, t: 0 }); }
function confettiFx(x, y, n) { for (let i = 0; i < many(n); i++) { const a = -1.57 + (Math.random() - .5) * 2.2, s = 6 + Math.random() * 12; addP({ k: 'chunk', x, y, vx: Math.cos(a) * s, vy: -Math.sin(a) * s, a: Math.random() * 6, va: (Math.random() - .5) * 18, r: 0.1 + Math.random() * 0.12, life: 2.4 + Math.random() * 1.5, t: 0, c: pick(['#ff5fa2', '#ffd23f', '#2ee6a6', '#3ec1ff', '#a06bff', '#ff8a3d']), conf: true, d: Math.random() * 2 }); } }
function updateParts(dt) {
  for (let i = parts.length - 1; i >= 0; i--) {
    const p = parts[i]; p.t += dt;
    if (p.t >= p.life) { parts[i] = parts[parts.length - 1]; parts.pop(); continue; }
    if (p.t < 0) continue;
    if (p.k === 'chunk' || p.k === 'gear' || p.k === 'nut' || p.k === 'head') {
      p.vy -= (p.conf ? 9 : 16) * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.a += p.va * dt;
      if (p.conf) p.vx *= 0.99;
      else if (p.y < 0 && !p.wet) {
        p.wet = true; p.vy *= 0.15; p.vx *= 0.3; addP({ k: 'wring', x: p.x, y: 0, r: p.k === 'head' ? 0.9 : 0.45, life: 0.6, t: 0, d: p.d });
        if (bg && bg.aq && F().sealife) { aquaSplash(p.x, { k: 'part', pk: p.k, col: p.c, s: p.r }, true); p.t = p.life; }
      }
      else if (p.wet) { p.vy = Math.max(p.vy, -1.2); }
    } else if (p.k === 'drop') { p.vy -= 16 * dt; p.x += p.vx * dt; p.y += p.vy * dt; if (p.y < 0 && p.vy < 0) p.t = p.life; }
    else if (p.k === 'bubble') { p.y += p.vy * dt; p.x += Math.sin(p.t * 6 + p.ph) * 0.3 * dt; }
    else if (p.k === 'puff') { p.x += p.vx * dt; p.y += p.vy * dt; p.vx *= 0.94; p.vy = p.vy * 0.94 + 0.2 * dt; }
    else if (p.k === 'smoke') { p.x += p.vx * dt; p.y += p.vy * dt; p.vx *= 0.97; p.vy *= 0.985; }
    else if (p.k === 'fire') { p.x += p.vx * dt; p.y += p.vy * dt; p.vx *= 0.9; p.vy = p.vy * 0.9 + 3 * dt; }
    else if (p.k === 'star') { p.x += p.vx * dt; p.y += p.vy * dt; p.vy -= 12 * dt; p.a += p.va * dt; }
    else if (p.k === 'text') { p.y += p.vy * dt; p.vy *= 0.96; }
  }
}
function gearPath(c, r, teeth) {
  c.beginPath();
  for (let i = 0; i < teeth * 2; i++) { const a = i * Math.PI / teeth, rr = i % 2 ? r * 0.72 : r; c.lineTo(Math.cos(a - 0.2) * rr, Math.sin(a - 0.2) * rr); c.lineTo(Math.cos(a + 0.2) * rr, Math.sin(a + 0.2) * rr); }
  c.closePath();
}
function drawParts(c) {
  const z = cam.z;
  for (const p of parts) {
    if (p.t < 0) continue;
    const t = p.t / p.life, q = P3(p.x, p.y, p.d), x = q.x, y = q.y, fade = t > 0.7 ? 1 - (t - 0.7) / 0.3 : 1;
    if (p.wet && y > waterY(p.d) + 4) continue;     // sunk out of sight
    if (p.k === 'chunk' || p.k === 'gear' || p.k === 'nut' || p.k === 'head') {
      c.save(); c.translate(x, y); c.rotate(-p.a); c.globalAlpha = fade * (p.wet ? 0.6 : 1); const s = p.r * z, lw = Math.max(1, z * 0.03);
      if (p.k === 'gear') { gearPath(c, s, 7); c.fillStyle = p.c; c.fill(); inkStroke(c, lw); c.beginPath(); c.arc(0, 0, s * 0.3, 0, 6.3); c.fillStyle = INK; c.fill(); }
      else if (p.k === 'nut') { c.beginPath(); for (let i = 0; i < 6; i++) c.lineTo(Math.cos(i * 1.047) * s * 0.8, Math.sin(i * 1.047) * s * 0.8); c.closePath(); c.fillStyle = p.c; c.fill(); inkStroke(c, lw); c.beginPath(); c.arc(0, 0, s * 0.3, 0, 6.3); c.fillStyle = INK; c.fill(); }
      else if (p.k === 'head') { rrect(c, -s, -s * 0.75, s * 2, s * 1.5, s * 0.35); c.fillStyle = p.c; c.fill(); inkStroke(c, lw * 1.4); rrect(c, -s * 0.72, -s * 0.48, s * 1.44, s * 0.96, s * 0.2); c.fillStyle = '#1d1236'; c.fill(); c.strokeStyle = '#ff6b6b'; c.lineWidth = s * 0.14; c.beginPath(); c.moveTo(-s * 0.45, -s * 0.2); c.lineTo(-s * 0.15, s * 0.1); c.moveTo(-s * 0.15, -s * 0.2); c.lineTo(-s * 0.45, s * 0.1); c.moveTo(s * 0.15, -s * 0.2); c.lineTo(s * 0.45, s * 0.1); c.moveTo(s * 0.45, -s * 0.2); c.lineTo(s * 0.15, s * 0.1); c.stroke(); }
      else { c.beginPath(); c.rect(-s, -s * 0.6, s * 2, s * 1.2); c.fillStyle = p.c; c.fill(); if (!p.conf) inkStroke(c, lw); }
      c.restore();
    } else if (p.k === 'drop') { c.beginPath(); c.arc(x, y, Math.max(1.5, p.r * z), 0, 6.3); c.fillStyle = '#e8fbff'; c.fill(); c.lineWidth = Math.max(1, z * 0.025); c.strokeStyle = bg ? bg.th.sea[1] : '#1f86c8'; c.stroke(); }
    else if (p.k === 'crown') {
      const g0 = P3(p.x, 0, p.d), R = p.r * z, h = Math.sin(Math.min(1, t * 1.15) * Math.PI) * R * 1.5, n = 11, spread = 1 + t * 0.5;
      c.beginPath(); c.moveTo(g0.x - R * spread, g0.y);
      for (let i = 0; i <= n; i++) { const u = i / n, sp = (i % 2 ? 0.4 : 1) * h * (1 - Math.abs(u - 0.5) * 1.1); c.lineTo(g0.x + (u - 0.5) * 2 * R * spread, g0.y - Math.max(0, sp)); }
      c.lineTo(g0.x + R * spread, g0.y); c.closePath();
      c.globalAlpha = 1 - t * 0.5; c.fillStyle = '#e8fbff'; c.fill(); c.lineWidth = Math.max(1.5, z * 0.04); c.strokeStyle = bg ? bg.th.sea[1] : '#1f86c8'; c.stroke();
      if (p.r > 1) { const ch = Math.sin(Math.min(1, t * 1.3) * Math.PI) * R * 2.6; rrect(c, g0.x - R * 0.18, g0.y - ch, R * 0.36, ch, R * 0.18); c.fill(); c.stroke(); c.beginPath(); c.arc(g0.x, g0.y - ch, R * 0.24, 0, 6.3); c.fill(); c.stroke(); }
      c.globalAlpha = 1;
    }
    else if (p.k === 'foam') {
      const g0 = P3(p.x, 0, p.d), R = p.r * z * (0.6 + t * 0.7); c.globalAlpha = (1 - t) * 0.75; c.beginPath(); c.ellipse(g0.x, g0.y, R, R * 0.28, 0, 0, 6.3); c.fillStyle = '#ffffff'; c.fill();
      c.globalAlpha = (1 - t) * 0.6; c.fillStyle = bg ? bg.th.sea[0] : '#39c3ef'; for (let i = 0; i < 5; i++) { const a = i * 1.26 + p.x; c.beginPath(); c.ellipse(g0.x + Math.cos(a) * R * 0.5, g0.y + Math.sin(a) * R * 0.12, R * 0.12, R * 0.04, 0, 0, 6.3); c.fill(); }
      c.globalAlpha = 1;
    }
    else if (p.k === 'bubble') { c.globalAlpha = 0.7 * fade; c.beginPath(); c.arc(x, y, Math.max(1.5, p.r * z), 0, 6.3); c.lineWidth = Math.max(1, z * 0.03); c.strokeStyle = '#e8fbff'; c.stroke(); c.globalAlpha = 1; }
    else if (p.k === 'wring') { const g0 = P3(p.x, 0, p.d), e = 1 - Math.pow(1 - t, 3), R = p.r * z * e; c.globalAlpha = (1 - t) * 0.9; c.beginPath(); c.ellipse(g0.x, g0.y, R, R * 0.3, 0, 0, 6.3); c.lineWidth = Math.max(2, z * 0.12 * (1 - t)); c.strokeStyle = '#ffffff'; c.stroke(); c.globalAlpha = 1; }
    else if (p.k === 'puff') { c.globalAlpha = (1 - t) * 0.75; c.beginPath(); c.arc(x, y, p.r * z * (0.6 + t * 1.2), 0, 6.3); c.fillStyle = p.c; c.fill(); c.globalAlpha = 1; }
    else if (p.k === 'smoke') { c.globalAlpha = (1 - t) * 0.55; c.beginPath(); c.arc(x, y, p.r * z * (0.7 + t * 1.6), 0, 6.3); c.fillStyle = t < 0.2 ? '#5a4a5a' : '#3a2e44'; c.fill(); c.globalAlpha = 1; }
    else if (p.k === 'fire') {
      const r = p.r * z * (1 - t * 0.6), g = c.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, 'rgba(255,250,200,0.95)'); g.addColorStop(0.4, 'rgba(255,190,60,0.85)'); g.addColorStop(1, 'rgba(255,90,40,0)');
      c.globalAlpha = 1 - t * 0.7; c.fillStyle = g; c.beginPath(); c.arc(x, y, r, 0, 6.3); c.fill(); c.globalAlpha = 1;
    } else if (p.k === 'star') {
      c.save(); c.translate(x, y); c.rotate(p.a); c.globalAlpha = 1 - t * t; const s = p.r * z; c.beginPath();
      for (let i = 0; i < 8; i++) { const r = i % 2 ? s * 0.4 : s; c.lineTo(Math.cos(i * 0.785) * r, Math.sin(i * 0.785) * r); } c.closePath(); c.fillStyle = p.c; c.fill(); c.restore();
    } else if (p.k === 'ring') { c.globalAlpha = 1 - t; c.beginPath(); c.arc(x, y, p.r * z * (1 - Math.pow(1 - t, 3)), 0, 6.3); c.lineWidth = Math.max(2, z * 0.25 * (1 - t)); c.strokeStyle = p.c; c.stroke(); c.globalAlpha = 1; }
    else if (p.k === 'text') {
      const s = p.r * z * (t < 0.12 ? 0.6 + t / 0.12 * 0.5 : 1.1 - Math.min(0.1, (t - 0.12))); c.globalAlpha = fade;
      c.font = `400 ${s}px "Lilita One","Fredoka",sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineJoin = 'round'; c.lineWidth = Math.max(3, s * 0.25); c.strokeStyle = INK; c.strokeText(p.text, x, y); c.fillStyle = p.c; c.fillText(p.text, x, y); c.globalAlpha = 1;
    }
  }
}
