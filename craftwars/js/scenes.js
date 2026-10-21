/* craft.wars: the cutscenes themselves (the engine and props are in js/story.js).
   Every js/ file is a plain script sharing one top-level scope; index.html loads them in order.

   The story: robot pirates kidnap Mom-bot and Dad-bot (chapter 1). The kids chase the Admiral's fleet through four worlds
   and get them back (chapter 4). Then the Kraken King, the Admiral's boss, rises from the deep and takes them again,
   and the chase goes on through ice, fire and storm to the Kraken's Maw (chapters 5 to 7).

   Most chapters use two templates: chapterIntro (sail in, the villain is revealed, a title card) and bossOutro
   (the beaten villain makes an exit: sink, fall, slide, freeze or sizzle). The big story beats are drawn by hand. */
"use strict";
// who is on your craft right now (lines are only given to bots who are actually there)
const aboard = k => k === 'rivet' ? !!craftPerks(SAVE.tier).pet : craftLayout(SAVE.tier, SAVE.crew).crew.some(([q]) => q === k);
const firstAboard = (...ks) => ks.find(aboard) || 'sprocket';
// the wake behind a moving boat
function wake(x, moving) { if (moving && !calm() && Math.random() < 0.6) addP({ k: 'drop', x, y: 0.1, vx: -1 - Math.random() * 2, vy: 1.5 + Math.random() * 2, r: 0.07 + Math.random() * 0.06, life: 1.1, t: 0, d: LANE + (Math.random() - 0.5) }); }

/* ---------------- a sandy island in the foreground (people stand on it at y = isleY(is, x)) ---------------- */
const isleAt = (x, w, h, o) => Object.assign({ x, w, h, d: LANE, palms: 0, hut: false, seed: x }, o);
const isleY = (is, x) => { const u = clamp((x - (is.x - is.w / 2)) / is.w, 0, 1); return is.h * Math.pow(Math.sin(u * Math.PI), 0.6); };
// a striped beach umbrella standing in the sand
function umbrella(c, x, y, d, t) {
  const z = cam.z, top = P3(x, y + 2.2, d), r = z * 1.2, tilt = calm() ? 0 : Math.sin(t * 1.2) * 0.04;
  stick(c, P3(x, y, d), top, Math.max(3, z * 0.09), '#fff8e8');
  c.save(); c.translate(top.x, top.y + z * 0.15); c.rotate(-0.12 + tilt);
  const dome = () => { c.beginPath(); c.moveTo(-r, 0); c.quadraticCurveTo(-r * 0.9, -r * 0.75, 0, -r * 0.78); c.quadraticCurveTo(r * 0.9, -r * 0.75, r, 0); for (let i = 5; i >= 0; i--) { const a = -r + i * r * 2 / 6; c.quadraticCurveTo(a + r / 6, r * 0.12, a, 0); } c.closePath(); };
  dome(); c.fillStyle = '#ffffff'; c.fill();
  c.save(); dome(); c.clip(); c.fillStyle = '#ff5f6f'; for (let i = 0; i < 6; i += 2) { c.beginPath(); c.moveTo(0, -r * 0.8); c.lineTo(-r + i * r / 3, r * 0.2); c.lineTo(-r + (i + 1) * r / 3, r * 0.2); c.closePath(); c.fill(); } c.restore();
  dome(); inkStroke(c, Math.max(2, z * 0.06)); c.beginPath(); c.arc(0, -r * 0.8, z * 0.08, 0, 6.3); c.fillStyle = '#ffd23f'; c.fill(); inkStroke(c, 1.5);
  c.restore();
}
// an ice-cream cone sitting on something at (x, y): a waffle cone with a scoop on top
function cone(c, x, y, d, col, s) {
  const z = cam.z * (s || 1), q = P3(x, y, d);
  c.beginPath(); c.moveTo(q.x - z * 0.2, q.y - z * 0.45); c.lineTo(q.x, q.y); c.lineTo(q.x + z * 0.2, q.y - z * 0.45); c.closePath(); c.fillStyle = '#e2ad66'; c.fill(); inkStroke(c, 2);
  c.strokeStyle = 'rgba(42,20,80,0.35)'; c.lineWidth = 1; c.beginPath(); c.moveTo(q.x - z * 0.12, q.y - z * 0.4); c.lineTo(q.x + z * 0.05, q.y - z * 0.12); c.moveTo(q.x + z * 0.12, q.y - z * 0.4); c.lineTo(q.x - z * 0.05, q.y - z * 0.12); c.stroke();
  c.beginPath(); c.arc(q.x, q.y - z * 0.55, z * 0.24, 0, 6.3); c.fillStyle = col; c.fill(); inkStroke(c, 2);
  c.beginPath(); c.arc(q.x - z * 0.08, q.y - z * 0.62, z * 0.06, 0, 6.3); c.fillStyle = 'rgba(255,255,255,0.7)'; c.fill();
}
// the Kraken Kones kiosk on the beach: a back wall with the menu, the vendors (drawn by vendors()), a striped counter, posts and an awning
function kiosk(c, x, gy, t, vendors) {
  const z = cam.z, lw = lineW(), w = 2.8, dB = LANE - 0.75, dF = LANE + 0.75, top = gy + 3.6;
  const R = (x0, y0, x1, y1, d) => [P3(x0, y0, d), P3(x1, y0, d), P3(x1, y1, d), P3(x0, y1, d)];
  // back posts
  for (const px of [x - w + 0.12, x + w - 0.12]) stick(c, P3(px, gy, dB), P3(px, top, dB), Math.max(5, z * 0.18), '#ff8ac0');
  vendors();
  // the counter: a box with candy stripes and a wooden top
  const front = R(x - w, gy, x + w, gy + 1.25, dF);
  prismSides(c, front, dF - LANE + 0.1, '#e2ad66', '#c48a45', lw);
  polyPath(c, front); c.fillStyle = '#fff8e8'; c.fill();
  c.save(); polyPath(c, front); c.clip(); c.fillStyle = '#ff8ac0'; for (let i = 0; i < 12; i += 2) { const a = P3(x - w + i * w / 6, gy, dF); c.fillRect(a.x, a.y - z * 1.3, z * w / 6, z * 1.4); } c.restore();
  polyPath(c, front); inkStroke(c, lw);
  polyPath(c, R(x - w - 0.1, gy + 1.12, x + w + 0.1, gy + 1.3, dF + 0.05)); fillStroke(c, '#d8a05a', lw * 0.8);
  // cones standing in a holder on the counter
  [[x - 1.6, '#ffd6f0'], [x - 0.8, '#bff4ff'], [x + 1.3, '#fff1b8'], [x + 2.0, '#c9f7c0']].forEach(([cx2, col]) => cone(c, cx2, gy + 1.3 + 0.42, dF - 0.25, col, 0.9));
  // posts at the front corners, and the awning: a striped box with a scalloped edge
  for (const px of [x - w + 0.12, x + w - 0.12]) stick(c, P3(px, gy + 1.25, dF), P3(px, top, dF), Math.max(5, z * 0.18), '#ff8ac0');
  const roof = R(x - w - 0.35, top, x + w + 0.35, top + 0.45, dF + 0.15);
  prismSides(c, roof, dF - dB + 0.3, '#ff8ac0', '#c8306e', lw);
  polyPath(c, roof); c.fillStyle = '#ffffff'; c.fill();
  c.save(); polyPath(c, roof); c.clip(); c.fillStyle = '#ff5f6f'; for (let i = 0; i < 14; i += 2) { const a = P3(x - w - 0.35 + i * (w + 0.35) / 7, top, dF + 0.15); c.fillRect(a.x, a.y - z * 0.5, z * (w + 0.35) / 7, z * 0.55); } c.restore();
  polyPath(c, roof); inkStroke(c, lw);
  for (let i = 0; i < 14; i++) { const a = P3(x - w - 0.35 + (i + 0.5) * (w + 0.35) / 7, top, dF + 0.15); c.beginPath(); c.arc(a.x, a.y, z * (w + 0.35) / 14, 0, Math.PI); c.fillStyle = i % 2 ? '#ffffff' : '#ff5f6f'; c.fill(); inkStroke(c, lw * 0.7); }
  // a little menu board hanging off the right-hand front post
  const mb = P3(x + w + 0.05, gy + 2.85, dF + 0.05); rrect(c, mb.x, mb.y, z * 1.75, z * 1.15, z * 0.12); fillStroke(c, '#2a1450', lw * 0.8);
  c.font = `400 ${Math.max(8, z * 0.2)}px "Lilita One",sans-serif`; c.textAlign = 'left'; c.textBaseline = 'middle';
  ['MENU', 'Sea Salt Scrap', 'Bolt Ripple', 'Rust Fudge'].forEach((s, i) => { c.fillStyle = i ? '#fff8e8' : '#ffd23f'; c.fillText(s, mb.x + z * 0.14, mb.y + z * (0.2 + i * 0.25)); });
  // the sign on the roof, with a giant cone
  const sg = P3(x, top + 0.45, LANE); c.font = `400 ${Math.max(13, z * 0.5)}px "Lilita One",sans-serif`; const tw = c.measureText('KRAKEN KONES').width + z * 0.7;
  rrect(c, sg.x - tw / 2, sg.y - z * 0.85, tw, z * 0.8, z * 0.18); fillStroke(c, '#2a1450', lw);
  c.fillStyle = '#ffd23f'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('KRAKEN KONES', sg.x, sg.y - z * 0.44);
  cone(c, x, top + 1.45, LANE, '#ff8ac0', 1.5 + Math.sin(t * 3) * 0.04);
}

/* ---------------- the villains' lairs: where each chapter's boss stands ---------------- */
const LAIRS = {
  corrode:   (x, sink) => ({ plats: [{ k: 'ship', x, top: 1.3 - sink, w: 9, h: 2.8, id: 201, dx: 0 }], vx: x + 1.2, vy: 1.3 - sink, minions: [[x - 2.4, 1.3 - sink]] }),
  rustbeard: (x) => ({ plats: [{ k: 'cliff', x, top: 3.4, w: 6, h: 6.4, id: 202, dx: 0 }, { k: 'raft', x: x - 6, top: 0.45, w: 3.6, h: 1.1, id: 203, dx: 0 }], vx: x + 0.6, vy: 3.4, minions: [[x - 6, 0.45], [x - 1.8, 3.4]] }),
  splash:    (x) => ({ plats: [{ k: 'tower', x, top: 4.2, w: 3.4, h: 0.5, legs: true, slide: -1, id: 204, dx: 0 }, { k: 'jet', x: x + 5, top: 0.6, w: 2.6, h: 0.6, id: 205, dx: 0 }], vx: x + 0.4, vy: 4.2, minions: [[x + 5, 0.6]], hippo: { x: x - 7.5, y: 0.6, r: 1.7, k: 'hippo' } }),
  boss:      (x, sink) => ({ plats: pirateShip(x, sink), vx: x + 2.5, vy: 4.2 - sink, minions: [[x - 3.5, 1.6 - sink], [x + 0.6, 1.6 - sink]], flag: true }),
  frost:     (x) => ({ plats: [{ k: 'berg', x, top: 3, w: 5, h: 6, slick: true, id: 206, dx: 0 }, { k: 'ice', x: x - 6.5, top: 0.5, w: 3.4, h: 1.9, id: 207, dx: 0 }], vx: x + 0.5, vy: 3, minions: [[x - 6.5, 0.5], [x - 1.4, 3]] }),
  magma:     (x) => ({ plats: [{ k: 'cliff', x, top: 4.6, w: 4.2, h: 7.6, id: 208, dx: 0 }, { k: 'basalt', x: x - 6, top: 0.5, w: 4, h: 1.2, id: 209, dx: 0 }], vx: x, vy: 4.6, minions: [[x - 6.8, 0.5], [x - 5.2, 0.5]] }),
  kraken:    (x, sink) => ({ plats: [{ k: 'cliff', x, top: 2.2 - sink, w: 5, h: 5.2, id: 210, dx: 0 }], vx: x, vy: 2.2 - sink, minions: [] }),
};
// the minion standing on each lair (a gunner on the volcano, a zapper in the storm)
const MINION = { corrode: 'grunt', rustbeard: 'sniper', splash: 'grunt', boss: 'grunt', frost: 'gunner', magma: 'gunner', kraken: 'zapper' };
function drawLair(c, who, L, t, o) {
  o = o || {};
  if (L.hippo) drawRound(c, L.hippo, t);
  if (L.flag) pirateFlag(c, L.vx + 1.8, L.vy - 2.6, 4.8, t);
  for (const [mx, my] of L.minions) actor(c, MINION[who], mx, my, { ang: 0.3 + Math.sin(t * 3 + mx) * 0.25, mood: o.dazed ? 2 : 0, clip: true });
}

/* ---------------- template: a chapter starts ---------------- */
// o: { n, theme, seed, who, name, sub, lines, reveal, len, fx(t), back(c, t), front(c, t) }
function chapterIntro(o) {
  const len = o.len || 17.5, rv = o.reveal || 5, wide = rv + 5.6, titleT = o.titleT || len - 3.8;
  return { len, lines: o.lines, title: [titleT, o.name, o.sub, 'CHAPTER ' + o.n], draw(c, t) {
    scene(o.theme, o.seed);
    camKeys([[0, -2, 16, 6], [rv - 1.1, -2, 16, 6], [rv, 14, 33, 7.5], [wide, 14, 33, 7.5], [wide + 1.4, -1.5, 33, 7.5]], t);
    const dx = ease(-15, 0, 0.2, 3.8, t), cs = craftStage(SAVE.tier, t, dx), L = LAIRS[o.who](25, 0);
    wake(cs.high.x - cs.high.w / 2, t < 3.6);
    if (at('sting', rv)) { SFX.sting(); shake(0.25); }
    if (o.fx) o.fx(t, L);
    stage(c, cs.plats.concat(L.plats), t, () => {
      if (o.back) o.back(c, t, L);
      crewOn(c, cs, t, { mood: k => ({ ang: t > rv ? 0.25 : 0.55, gun: t > wide + 1 && k === 'sprocket', shout: false }) });
      drawLair(c, o.who, L, t);
      villain(c, o.who, L.vx, L.vy, { ang: t > rv && t < wide ? 1.1 : 0.4, gun: t > rv + 0.6 });
      if (o.front) o.front(c, t, L);
      emote(c, 'sprocket', '!', rv + 0.1, rv + 1.4); emote(c, o.who, 'angry', rv + 0.5, rv + 3); emote(c, 'widget', o.widgetEmote || '?', 3.4, 5);
    });
  } };
}

/* ---------------- template: a chapter's boss is beaten ---------------- */
// o: { n, theme, seed, who, exit: 'sink' | 'fall' | 'slide' | 'freeze' | 'sizzle', exitT, lines, name, sub, len }
function bossOutro(o) {
  const len = o.len || 13, ex = o.exitT || 4.6, titleT = o.titleT || len - 3.2;
  return { len, lines: o.lines, title: [titleT, o.name, o.sub, `CHAPTER ${o.n} COMPLETE`, SFX.win], draw(c, t) {
    scene(o.theme, o.seed);
    camKeys([[0, 13, 33, 6.5], [titleT - 2.2, 13, 33, 6.5], [titleT - 0.6, -1.5, 33, 7.5]], t);
    const sink = o.exit === 'sink' ? ease(0, 5.4, ex, ex + 4, t) : 0, L = LAIRS[o.who](25, sink), cs = craftStage(SAVE.tier, t, 0);
    let vx = L.vx, vy = L.vy, rot = 0, clip = false, gone = false;
    if (o.exit === 'sink') clip = true;
    else if (o.exit === 'fall' || o.exit === 'sizzle') {
      const p = hop({ x: L.vx, y: L.vy }, { x: L.vx + 2.6, y: -0.55 }, 1.6, ex, ex + 1.0, t); vx = p.x; vy = p.y; rot = p.k < 1 && t > ex ? -p.k * 2.5 : 0; clip = true;
      if (t > ex + 1) { vy = -0.55 + Math.sin(t * 2.5) * 0.08; rot = 0.15; }
      if (at('splash', ex + 1)) { splashFx(L.vx + 2.6, 24, true); SFX.splash(true); shake(0.4); if (o.exit === 'sizzle') { smoke(L.vx + 2.6, 0.4, 16, 1.6); for (let i = 0; i < many(20); i++) addP({ k: 'puff', x: L.vx + 2.6 + (Math.random() - 0.5) * 1.5, y: 0.3, vx: (Math.random() - 0.5) * 1.5, vy: 2 + Math.random() * 3, r: 0.5 + Math.random() * 0.4, life: 1.6, t: 0, c: 'rgba(255,255,255,0.85)', d: LANE }); noise(1.6, 0.2, 7000, 0, 1, 'highpass', 0.5); } }
    } else if (o.exit === 'slide') {
      // down the water slide (it runs from the left of the tower towards you), then flung far away
      const p0 = L.plats[0], x0 = p0.x - p0.w / 2, k = clamp((t - ex) / 1.2, 0, 1), u = 1 - k;
      const P = [[x0, p0.top], [x0 - 2.2, p0.top * 0.7], [x0 - 0.8, p0.top * 0.12], [x0 - 3.4, 0.1]];
      if (t > ex && k < 1) { vx = u * u * u * P[0][0] + 3 * u * u * k * P[1][0] + 3 * u * k * k * P[2][0] + k * k * k * P[3][0]; vy = u * u * u * P[0][1] + 3 * u * u * k * P[1][1] + 3 * u * k * k * P[2][1] + k * k * k * P[3][1]; rot = -0.6; }
      else if (k >= 1) { const f = clamp((t - ex - 1.2) / 1.4, 0, 1); vx = P[3][0] + f * 18; vy = 0.1 + Math.sin(f * Math.PI * 0.9) * 9 + f * 4; rot = -f * 12; gone = f >= 1; }
      if (at('whee', ex)) SFX.whistle();
      if (at('ding', ex + 2.6)) { SFX.pop(); sparks(vx, vy, 12, '#ffffff'); }
    }
    if (o.exit === 'freeze' && at('freeze', ex)) { SFX.freeze(); sparks(L.vx, L.vy + 1, 20, '#bfeaff'); }
    const drift = o.exit === 'freeze' ? ease(0, 14, ex + 2, ex + 6.5, t) : 0;
    if (o.exit === 'sink' && t > ex && !calm() && Math.random() < 0.6) addP({ k: 'bubble', x: L.vx + (Math.random() - 0.5) * 8, y: -0.2, vy: 0.8 + Math.random(), r: 0.08 + Math.random() * 0.12, life: 1.2, t: 0, ph: Math.random() * 6, d: LANE });
    // still smoking from the battle
    if (t < ex + 1 && !calm() && Math.random() < 0.25) smoke(vx, vy + 1.6, 1, 0.5);
    const plats = drift ? L.plats.map(p => Object.assign({}, p, { x: p.x + drift })) : L.plats;
    stage(c, cs.plats.concat(plats), t, () => {
      const cheer = t > titleT - 2.4;
      crewOn(c, cs, t, { happy: cheer, mood: k => ({ ang: cheer ? 1.35 : 0.35, hop: cheer ? 0.22 : 0, shout: cheer && k === 'widget' }) });
      drawLair(c, o.who, { plats, minions: L.minions.map(([mx, my]) => [mx + drift, my]), hippo: L.hippo, flag: L.flag, vx: L.vx + drift, vy: L.vy }, t, { dazed: true });
      if (!gone) villain(c, o.who, vx + drift, vy, { mood: 2, ang: 1.3, rot, clip, s: o.exit === 'slide' && t > ex + 1.2 ? Math.max(0.15, 1.7 - (t - ex - 1.2)) : undefined });
      if (o.exit === 'freeze') iceBlock(c, L.vx + drift, L.vy - 0.05, 2.4, 2.9, (t - ex) / 0.8);
      emote(c, o.who, 'stars', 0, ex - 0.4); emote(c, 'widget', 'heart', titleT - 1.4, len);
    });
  } };
}

/* ---------------- chapter 1: the pirates take Mom-bot and Dad-bot ---------------- */
function drawIntro(c, t) {
  scene('tropic', 7);
  camKeys([[0, -1, 15, 5.6], [3.2, -1, 15, 5.6], [4.6, -0.5, 27, 6.6], [9.0, -0.5, 27, 6.6], [9.8, 3, 22, 6.4], [12.6, 3, 22, 6.4], [13.6, -0.5, 27, 6.6]], t);
  const R = { x: 7.4, top: 0.45 + Math.sin(t * 1.7) * 0.05, w: 7.6, h: 1.1, k: 'craft', tier: 0, hull: 'raft', id: 90, dx: 0 };
  const sx = t < 12.6 ? ease(36, 21, 3.4, 6.8, t) : ease(21, 44, 12.6, 17.5, t), cageX = sx - 1.4, deck = 1.6;
  const base = { x: sx - 4.3, y: 6.2 }, homes = [['mom', 8.9], ['dad', 10.3]];
  let claw = null, carried = false;
  if (t >= 9.2 && t < 12.3) {
    if (t < 10.1) claw = { x: ease(base.x - 1.5, 9.6, 9.2, 10.1, t), y: ease(base.y, R.top + 2.9, 9.2, 10.1, t) };
    else { claw = { x: ease(9.6, cageX, 10.1, 12.2, t), y: ease(R.top + 2.9, deck + 4.4, 10.1, 11.1, t) - ease(0, 1.2, 11.1, 12.2, t) }; carried = true; }
  }
  const caged = t >= 12.2;
  if (at('horn', 3.6)) { SFX.horn(); shake(0.3); }
  if (at('sting', 3.9)) SFX.sting();
  if (at('grab', 10.1)) { sparks(9.6, R.top + 2.4, 14, '#ffe36b'); SFX.clank(true); shake(0.5); buzz(40); }
  if (at('clang', 12.2)) { SFX.clank(false); sparks(cageX, deck + 1.2, 12, '#ffffff'); }
  if (at('stomp', 15.0)) { SFX.bounce('raft', 8); puff(5.4, R.top + 0.1, 6, 'rgba(255,255,255,0.8)', 2, 0.3, 0.5); }
  if (!calm() && sx < 35 && Math.abs(sx - 21) > 0.05 && Math.random() < 0.5) addP({ k: 'drop', x: sx + 5.2, y: 0.1, vx: 2 + Math.random() * 2, vy: 2 + Math.random() * 2.5, r: 0.08 + Math.random() * 0.06, life: 1.2, t: 0, d: LANE + (Math.random() - 0.5) });
  stage(c, [R].concat(pirateShip(sx, 0)), t, () => {
    pirateFlag(c, sx + 4.3, deck, 4.8, t);
    stick(c, P3(base.x, deck, LANE), P3(base.x, base.y, LANE), Math.max(5, cam.z * 0.22), '#ffd23f');
    if (!caged) cage(c, cageX, deck, 2.4, 2.4, false);
    dog(c, 4.0, R.top, { happy: t > 18 });
    const tantrum = t > 15 && t < 17.6, cheer = t > 17.8;
    actor(c, 'widget', 5.3 + (tantrum ? Math.sin(t * 18) * 0.06 : 0), R.top + (tantrum || cheer ? Math.abs(Math.sin(t * (tantrum ? 12 : 6))) * 0.25 : 0), { who: 'widget', ang: tantrum ? 1.4 : 0.3, shout: tantrum });
    actor(c, 'sprocket', 6.7, R.top, { who: 'sprocket', gun: cheer, ang: cheer ? 0.9 : t > 7 ? 0.15 : 0.6, shout: (t > 7 && t < 9.3) || cheer, walk: cheer });
    homes.forEach(([k, hx], i) => {
      let x = hx, y = R.top, o = { who: k, ang: 0.4 };
      if (t < 3.6) o.ang = 1.2 + Math.sin(t * 2 + i) * 0.1;        // stretching in the sun
      if (t > 9.2 && !carried && !caged) { o.ang = 1.45; o.shout = true; }
      if (carried) { x = claw.x + (i ? 0.5 : -0.5); y = claw.y - 2.1; o.rot = Math.sin(t * 9 + i * 2) * 0.25; o.ang = 1.5; o.shout = true; }
      if (caged) { x = cageX + (i ? 0.55 : -0.55); y = deck; o.ang = 1.3; o.shout = Math.sin(t * 4 + i) > 0.3; }
      actor(c, k, x, y, o);
    });
    if (caged) cage(c, cageX, deck, 2.4, 2.4, false);
    for (const gx of [-3.5, 0.6]) actor(c, 'grunt', sx + gx, deck, { ang: 0.3 + Math.sin(t * 3 + gx) * 0.2 });
    villain(c, 'boss', sx + 2.5, 4.2, { ang: t > 3.8 && t < 7 ? 1.1 : t > 12.2 && t < 15 ? 1.3 : 0.4 });
    if (claw) crane(c, base, claw, !carried); else if (t < 9.2) crane(c, base, { x: base.x - 1.5, y: base.y }, true); else crane(c, base, { x: cageX, y: deck + 3.2 }, true);
    emote(c, 'dad', 'note', 0.4, 3.4); emote(c, 'dad', '!', 3.7, 5); emote(c, 'mom', 'sweat', 4, 6.5); emote(c, 'sprocket', '!', 7, 8.2);
    emote(c, 'boss', 'angry', 12.4, 14.6); emote(c, 'widget', 'angry', 15.1, 17.5); emote(c, 'rivet', 'angry', 15.6, 17.6);
  });
}

/* ---------------- chapter 4 complete: Mom and Dad come home (and something stirs) ---------------- */
function drawEnding(c, t) {
  scene('night', 21);
  camKeys([[0, -0.5, 27, 6.6], [10.6, -0.5, 27, 6.6], [11.6, 12, 30, 7], [15.6, 12, 30, 7], [16.6, -0.5, 27, 6.6]], t);
  const cs = craftStage(SAVE.tier, t), sink = ease(0, 4.8, 7.4, 11.5, t), sx = 20, deck = 1.6 - sink, cageX = sx - 1.4;
  const land = [cs.high.x - cs.high.w / 2 + 0.45, cs.high.x + cs.high.w / 2 - 0.45].map(x => ({ x, y: cs.topAt(x) }));
  if (at('burst', 1.5)) { SFX.boom(false); scrap(cageX, deck + 1.2, 14, '#8a86a3', 6, 3); sparks(cageX, deck + 1.2, 16, '#ffe36b'); shake(0.5); }
  if (at('land', 3.2)) { SFX.bounce('raft', 9); confettiFx(cs.high.x, 4, 40); }
  if (at('glub', 8.2)) SFX.splash(true);
  if (at('rise', 11.8)) { SFX.roar(); shake(0.6); splashFx(sx + 3, 20, true); }
  if (!calm() && t > 7.4 && t < 12 && Math.random() < 0.6) addP({ k: 'bubble', x: sx + (Math.random() - 0.5) * 9, y: -0.2, vy: 0.8 + Math.random(), r: 0.08 + Math.random() * 0.12, life: 1.2, t: 0, ph: Math.random() * 6, d: LANE });
  // a tentacle comes up holding the soggy Admiral, and takes him back down
  const up = ease(0, 1, 11.8, 12.8, t) - ease(0, 1, 15.2, 16.4, t), tipY = -1 + up * 6.5;
  stage(c, cs.plats.concat(pirateShip(sx, sink)), t, () => {
    c.save(); c.beginPath(); c.rect(-10, -10, W + 20, waterY(1.2) + 10); c.clip(); pirateFlag(c, sx + 4.3, deck, 4.8, t); c.restore();
    [['mom', -0.55, 1.8], ['dad', 0.55, 2.0]].forEach(([k, off, t0], i) => {
      const from = { x: cageX + off, y: deck }, p = t < t0 ? from : hop(from, land[i], 3.2, t0, t0 + 1.2, t);
      actor(c, k, p.x, p.y, { who: k, d: LANE + 0.5, ang: t > t0 ? 1.45 : 1.2, shout: t < 5 });
    });
    crewOn(c, cs, t, { happy: true, mood: (k, i) => ({ ang: t > 3.2 ? 1.4 : 0.4, hop: t > 3.2 && t < 11 ? 0.22 : 0, shout: t > 3.2 && t < 5 }) });
    c.save(); c.beginPath(); c.rect(-10, -10, W + 20, waterY(LANE) + 10); c.clip(); cage(c, cageX, deck, 2.4, 2.4, t >= 1.5); c.restore();
    if (t < 11.6) villain(c, 'boss', sx + 2.5, 4.2 - sink, { clip: true, mood: 2, ang: 1.4, shout: t > 7.6, rot: Math.min(0.3, sink * 0.08) });
    else if (up > 0) {
      const tip = tentacle(c, sx + 3.4, tipY + 0.5, t, 0.5, { to: { x: sx + 2.6, y: tipY }, d: LANE + 0.4, w: 1.1 });
      villain(c, 'boss', tip.x, tip.y - 1.6, { clip: true, mood: 2, ang: 1.5, rot: Math.sin(t * 6) * 0.2, d: LANE + 0.3 });
      // two glowing eyes under the water
      for (const ex of [-0.7, 0.7]) { const q = P3(sx + 6 + ex, -0.2, 3); c.globalAlpha = up * (0.6 + 0.4 * Math.sin(t * 4)); c.beginPath(); c.ellipse(q.x, q.y, cam.z * 0.35, cam.z * 0.12, 0, 0, 6.3); c.fillStyle = '#ffd23f'; c.fill(); c.globalAlpha = 1; }
    }
    emote(c, 'mom', 'heart', 4, 8); emote(c, 'dad', 'heart', 4.4, 8.4); emote(c, 'sprocket', '!', 12, 13.6); emote(c, 'widget', '?', 13.8, 15.6);
  });
}

/* ---------------- chapter 5: the Kraken King rises and takes them again ---------------- */
function drawKraken(c, t) {
  scene('tropic', 33);
  camKeys([[0, -1, 20, 5.4], [4.6, -1, 20, 5.4], [5.8, -1, 30, 7.6], [17, -1, 30, 7.6]], t);
  const cs = craftStage(SAVE.tier, t), is = isleAt(14, 7.4, 0.8, { seed: 2 }), isle = { top: isleY(is, 13.2) };
  const rise = ease(-4.5, 1.6, 5.0, 7.2, t) - ease(0, 7, 15.0, 17.4, t), reef = { k: 'cliff', x: 25, top: rise, w: 5.6, h: 5.6, id: 302, dx: 0 };
  if (at('rumble', 4.6)) { SFX.rumble(); shake(0.6); }
  if (at('roar', 5.6)) { SFX.roar(); shake(0.9); splashFx(25, 30, true); splashFx(19, 14, true); }
  if (at('grab', 9.4)) { SFX.clank(true); shake(0.5); sparks(13.4, 2, 14, '#ffe36b'); }
  if (at('sinkfx', 15.2)) { splashFx(25, 30, true); SFX.splash(true); }
  // the grab: a tentacle reaches for Mom and Dad on the island, then carries them over to the reef
  const reach = t < 9.4 ? { x: ease(19, 14, 8.2, 9.4, t), y: ease(-0.5, 2.6, 8.2, 9.4, t) } : { x: ease(14, 23, 10.2, 12.4, t), y: ease(2.6, rise + 4.6, 10.2, 12.4, t) };
  const held = t > 9.4;
  stage(c, cs.plats.concat([reef]), t, () => {
    // the picnic: a sandy island, a palm, a blanket and a beach umbrella
    drawIsle(c, is, t); palm(c, 16.4, isleY(is, 16.4) - 0.05, LANE + 0.7, 2.6, 0.1, t, 5);
    const bl = P3(12.9, isleY(is, 12.9) - 0.12, LANE + 0.1); c.save(); c.translate(bl.x, bl.y); c.scale(1, 0.35); rrect(c, -cam.z * 1.2, -cam.z * 0.6, cam.z * 2.4, cam.z * 1.2, cam.z * 0.1); c.fillStyle = '#ff5f6f'; c.fill(); inkStroke(c, 2); c.restore();
    umbrella(c, 11.0, isleY(is, 11.0) - 0.05, LANE + 0.6, t);
    crewOn(c, cs, t, { mood: k => ({ ang: t > 5 ? 0.25 : 0.6, gun: t > 16 && k === 'sprocket', shout: t > 9.4 && t < 11 }) });
    if (t > 4.8) for (const [bx, ph, h] of [[19.5, 0, 5.2], [29.5, 2, 5.8], [21.5, 4, 3.6]]) tentacle(c, bx, h * clamp((t - 4.8) / 1.4, 0, 1) - ease(0, 7, 15, 17, t), t, ph, { curl: 1 });
    [['mom', 12.6], ['dad', 13.9]].forEach(([k, hx], i) => {
      let x = hx, y = isle.top, o = { who: k, ang: 0.5 };
      if (t < 4.6) o.ang = 1.2 + Math.sin(t * 2 + i) * 0.1;
      if (t > 4.8 && !held) { o.ang = 1.45; o.shout = true; }
      if (held) { x = reach.x + (i ? 0.45 : -0.45); y = reach.y - 1.9; o.rot = Math.sin(t * 8 + i * 2) * 0.25; o.ang = 1.5; o.shout = Math.sin(t * 5 + i) > 0; o.clip = true; }
      actor(c, k, x, y, o);
    });
    if (t > 8.2 && t < 15.6) tentacle(c, 19.5, 0, t, 1, { to: reach, d: LANE + 0.3, w: 1.0 });
    if (rise > -3) { villain(c, 'kraken', 25.6, rise, { ang: 0.9, clip: true }); villain(c, 'boss', 23.4, rise, { ang: 0.5, clip: true }); }
    emote(c, 'dad', 'note', 0.4, 2.6); emote(c, 'mom', 'heart', 1.2, 2.8); emote(c, 'sprocket', '!', 4.8, 6.4); emote(c, 'widget', '!', 4.9, 6.4); emote(c, 'dad', 'sweat', 12.2, 14.4); emote(c, 'widget', 'angry', 17.6, 19.6);
  });
}

/* ---------------- chapter 7: the storm, and the Kraken's lair ---------------- */
function drawMaw(c, t) {
  scene('storm', 71);
  camKeys([[0, -2, 16, 6], [4.2, -2, 16, 6], [5.4, 12, 32, 8.4], [14.2, 12, 32, 8.4], [15.4, -1.5, 32, 8.4]], t);
  const dx = ease(-15, 0, 0.2, 3.8, t), cs = craftStage(SAVE.tier, t, dx), throne = { k: 'cliff', x: 25, top: 2.2, w: 5, h: 5.2, id: 401, dx: 0 };
  wake(cs.high.x - cs.high.w / 2, t < 3.6);
  for (const [k0, tt] of [['b1', 1.2], ['b2', 5.0], ['b3', 9.4], ['b4', 14.6]]) if (at(k0, tt)) storyLightning();
  if (at('roar', 5.2)) { SFX.roar(); shake(0.7); }
  const cageTip = { x: 29.4 + Math.sin(t * 1.3) * 0.4, y: 7.6 + Math.sin(t * 1.7) * 0.3 };
  stage(c, cs.plats.concat([throne]), t, () => {
    crewOn(c, cs, t, { mood: k => ({ ang: t > 5 ? 0.3 : 0.5, gun: t > 14 && k === 'sprocket' }) });
    for (const [bx, ph, h] of [[20, 0, 5.4], [31.5, 3, 4.2]]) tentacle(c, bx, h, t, ph, { curl: 1 });
    const tip = tentacle(c, 31, 0, t, 2, { to: cageTip, d: LANE + 0.3, w: 1.0 });
    actor(c, 'mom', tip.x - 0.55, tip.y - 2.7, { who: 'mom', ang: 1.4, shout: Math.sin(t * 4) > 0.4 }); actor(c, 'dad', tip.x + 0.55, tip.y - 2.7, { who: 'dad', ang: 1.4 });
    cage(c, tip.x, tip.y - 2.7, 2.4, 2.4, false);
    actor(c, 'zapper', 22.8, throne.top, { ang: 0.4 });
    villain(c, 'kraken', 25.4, throne.top, { ang: t > 5 && t < 9 ? 1.2 : 0.5, gun: t > 6 });
    villain(c, 'boss', 27.2, throne.top, { ang: 0.4 });
    emote(c, 'widget', 'sweat', 3.2, 5.2); emote(c, 'kraken', 'angry', 5.6, 8.4); emote(c, 'mom', '!', 8.8, 10.6);
  });
}

/* ---------------- the finale: the Kraken King is beaten, then a party on the beach ---------------- */
function drawFinale(c, t) {
  const T2 = 11.6;            // the cut to the beach
  if (t < T2) {
    scene('storm', 72);
    camKeys([[0, 12, 32, 8.4], [4.6, 12, 32, 8.4], [5.6, -1, 32, 8.4]], t);
    const cs = craftStage(SAVE.tier, t), sink = ease(0, 6.5, 6.2, 10.4, t), throne = { k: 'cliff', x: 25, top: 2.2 - sink, w: 5, h: 5.2, id: 401, dx: 0 };
    if (at('b1', 0.6)) storyLightning();
    if (at('drop', 2.6)) { SFX.clank(true); shake(0.4); }
    if (at('pop', 4.2)) { SFX.boom(false); confettiFx(cs.high.x, 4, 50); shake(0.5); }
    if (at('rumble', 6.2)) SFX.rumble();
    if (!calm() && t > 6.2 && Math.random() < 0.6) addP({ k: 'bubble', x: 25 + (Math.random() - 0.5) * 8, y: -0.2, vy: 0.8 + Math.random(), r: 0.08 + Math.random() * 0.12, life: 1.2, t: 0, ph: Math.random() * 6, d: LANE });
    // the tentacle lets go: the cage drops onto your craft and bursts open, Mom and Dad hop out
    const p0 = { x: 29.4, y: 5.0 }, deckY = cs.topAt(cs.high.x), dropTo = { x: cs.high.x + 0.4, y: deckY };
    const cp = t < 2.6 ? p0 : hop(p0, dropTo, 5, 2.6, 4.2, t);
    const land = [cs.high.x - cs.high.w / 2 + 0.45, cs.high.x + cs.high.w / 2 - 0.45].map(x => ({ x, y: cs.topAt(x) }));
    stage(c, cs.plats.concat([throne]), t, () => {
      crewOn(c, cs, t, { happy: t > 4.2, mood: k => ({ ang: t > 4.2 ? 1.4 : 0.4, hop: t > 4.4 ? 0.22 : 0 }) });
      if (t < 2.8) tentacle(c, 31, 0, t, 2, { to: { x: 29.4, y: 7.7 }, d: LANE + 0.3, w: 1.0 });
      [['mom', -0.55], ['dad', 0.55]].forEach(([k, off], i) => {
        const p = t < 4.2 ? { x: cp.x + off, y: cp.y } : hop({ x: cp.x + off, y: cp.y }, land[i], 2.4, 4.4 + i * 0.2, 5.4 + i * 0.2, t);
        actor(c, k, p.x, p.y, { who: k, d: LANE + 0.5, ang: 1.45, shout: t > 4.2 && t < 7 });
      });
      cage(c, cp.x, cp.y, 2.4, 2.4, t >= 4.2);
      villain(c, 'kraken', 25.4, throne.top, { mood: 2, ang: 1.3, clip: true, rot: Math.min(0.4, sink * 0.1) });
      villain(c, 'boss', 27.2, throne.top, { mood: 2, ang: 1.4, clip: true });
      emote(c, 'kraken', 'stars', 0, 4); emote(c, 'mom', 'heart', 5.6, 9); emote(c, 'dad', 'heart', 5.8, 9.2);
    });
    // fade to black, then up again on the beach
    const f = clamp((t - (T2 - 0.8)) / 0.8, 0, 1); if (f > 0) { c.globalAlpha = f; c.fillStyle = '#14082a'; c.fillRect(0, 0, W, H); c.globalAlpha = 1; }
    return;
  }
  scene('tropic', 73);
  storyCam(-0.5, 29, 6.4);
  const cs = craftStage(SAVE.tier, t), is = isleAt(22.2, 12, 0.85, { seed: 4 }), gy = isleY(is, 22.2) - 0.08;
  if (at('cheer', 21)) { confettiFx(8, 9, 70); confettiFx(20, 9, 70); }
  const land = [cs.high.x - cs.high.w / 2 + 0.45, cs.high.x + cs.high.w / 2 - 0.45].map(x => ({ x, y: cs.topAt(x) }));
  stage(c, cs.plats, t, () => {
    drawIsle(c, is, t);
    palm(c, 17.4, isleY(is, 17.4) - 0.05, LANE + 0.6, 2.8, -0.12, t, 3);
    crewOn(c, cs, t, { happy: true, mood: (k, i) => ({ ang: k === 'widget' && t > 19.8 ? 1.3 : 0.5, hop: t > 20 ? 0.22 : 0, shout: k === 'widget' && t > 19.8 && t < 21.5 }) });
    actor(c, 'mom', land[0].x, land[0].y, { who: 'mom', d: LANE + 0.5, ang: 0.6 }); actor(c, 'dad', land[1].x, land[1].y, { who: 'dad', d: LANE + 0.5, ang: 0.5 });
    // the ice-cream kiosk: the Kraken King and the Admiral serve from behind the counter
    kiosk(c, 22.2, gy, t, () => { villain(c, 'kraken', 21.2, gy, { ang: 0.9, d: LANE - 0.3 }); villain(c, 'boss', 23.5, gy, { ang: 0.5, d: LANE - 0.3 }); });
    emote(c, 'widget', 'heart', 19.8, 25); emote(c, 'kraken', 'note', 14, 17); emote(c, 'mom', 'heart', 21, 25);
  });
  const f = clamp(1 - (t - T2) / 0.6, 0, 1); if (f > 0) { c.globalAlpha = f; c.fillStyle = '#14082a'; c.fillRect(0, 0, W, H); c.globalAlpha = 1; }
}

/* ---------------- the craft upgrades (and what happens when you can't afford them) ---------------- */
// switchT: when the old craft turns into the new one
const UPGRADE_AT = { 1: 4.1, 2: 4.2, 3: 5.2, 4: 4.3, 5: 4.4, 6: 4.6 };
function drawUpgrade(c, t, n, poor, sign) {
  scene('tropic', 40 + n);
  storyCam(-0.5, 17.5, n >= 5 ? 6.6 : 5.2);
  const switchT = poor ? 1e9 : UPGRADE_AT[n], tier = t >= switchT ? n : n - 1, cs = craftStage(tier, t);
  if (at('switch', switchT)) { transformFx(cs); if (n >= 4) SFX.horn(); if (n === 2) { SFX.pop(); for (let i = 0; i < many(16); i++) addP({ k: 'bubble', x: cs.high.x + (Math.random() - 0.5) * 5, y: cs.high.top + 0.3, vy: 1 + Math.random() * 1.5, r: 0.12 + Math.random() * 0.15, life: 1.6, t: 0, ph: Math.random() * 6, d: LANE }); } }
  if (at('whistle', 0.4) && n < 4) SFX.whistle();
  const pier = { k: 'pier', x: 13.6, top: 1.1, w: 3.4, h: 0.35, legs: true, id: 300, dx: 0 };
  const plats = cs.plats.concat(n === 3 || poor ? [pier] : []);
  stage(c, plats, t, () => {
    if (poor) priceTag(c, 14.9, pier.top, sign);
    // Rivet: already aboard, swimming over, or sitting on the pier
    if (cs.pet) dog(c, cs.pet.x, cs.topAt(cs.pet.x), { happy: true });
    else if (n === 1 && poor) dog(c, 13.4, pier.top, { face: -1 });
    else if (n === 1) {
      const dest = craftLayout(1, SAVE.crew).pet.x;
      if (t < 3.3) dog(c, ease(18, 8.8, 0.6, 3.3, t), -0.35 + Math.sin(t * 8) * 0.05, { clip: true, face: -1 });
      else { const p = hop({ x: 8.8, y: -0.3 }, { x: dest, y: cs.topAt(dest) }, 2.6, 3.3, 4.1, t); dog(c, p.x, p.y, { face: -1, rot: p.k < 1 ? -0.3 : 0, happy: true }); if (at('leap', 3.3)) { splashFx(8.8, 14, false); SFX.splash(false); } }
    }
    const calling = t < 2.3;
    for (const [k, x] of cs.crew) {
      const cheer = !poor && t > switchT;
      actor(c, k, x, cs.topAt(x) + (cheer ? Math.abs(Math.sin(t * 6 + x)) * 0.2 : 0), { who: k, ang: calling && k === 'sprocket' ? 1.4 : cheer ? 1.3 : 0.35, shout: (k === 'widget' && cheer) });
    }
    // Gizmo, on the pier until he jumps aboard
    if (n === 3) {
      const dest = craftLayout(3, SAVE.crew).crew.find(([k]) => k === 'gizmo')[1];
      if (poor || t < 4.4) actor(c, 'gizmo', 13.4, pier.top, { who: 'gizmo', face: -1, ang: poor && t > 2.6 ? 1.2 : 0.4, noArm: poor && t > 2.6 });
      else if (t < switchT) { const p = hop({ x: 13.4, y: pier.top }, { x: dest, y: cs.topAt(dest) }, 2.4, 4.4, 5.2, t); actor(c, 'gizmo', p.x, p.y, { who: 'gizmo', face: -1, ang: 1.4, shout: true }); }
    }
    emote(c, 'widget', poor ? 'sweat' : 'heart', poor ? 4.6 : switchT + 0.4, poor ? 6.6 : switchT + 2.6);
  });
}
function upgradeStory(n, poor) {
  const cost = fmtN(CRAFTS[n].cost), less = fmtN(CRAFTS[n].cost - 3);
  const S = {
    1: { len: 7.6, lines: [[0.2, 'sprocket', 'Rivet! Here, boy! *whistles*'], [2.3, 'rivet', 'Woof! Woof woof!'], [4.6, 'widget', 'DOGGO!!']], title: [4.3, 'Dog Raft!', 'Rivet anchors the crew: half the knockback'] },
    2: { len: 7.8, lines: [[0.2, 'widget', 'Bath! BATH!'], [2.4, 'sprocket', 'It floats, it is roomy, and it came with a duck. Perfect.'], [5.0, 'widget', '*squeak squeak*']], title: [4.6, 'Bathtub Boat!', 'Roomier, with a tall rim that blocks low throws'] },
    3: { len: 8.2, lines: [[0.2, 'sprocket', "Gizmo! We're off to fight robot pirates. You in?"], [2.8, 'gizmo', "Robot pirates? Say less. I'm in!"], [5.5, 'widget', 'Ga! Ga!']], title: [5.4, 'Friend Boat!', 'Gizmo joins the crew, on a proper little boat'] },
    4: { len: 7.8, lines: [[0.2, 'gizmo', "A tugboat! She's small, but she is HEAVY."], [2.6, 'sprocket', 'Heavy is good. Heavy means we stay ON the boat.'], [5.0, 'widget', 'Toot toot!']], title: [4.7, 'Tugboat!', 'Your crew is 25% harder to shove'] },
    5: { len: 7.8, lines: [[0.2, 'gizmo', 'This tug is cute. But the Admiral has a battleship.'], [2.9, 'sprocket', 'Then we need something bigger. Hit it!'], [5.2, 'widget', 'GA GA GA!']], title: [4.8, 'Pro Ship!', 'A high bridge deck over a solid cabin'] },
    6: { len: 8.2, lines: [[0.2, 'sprocket', 'The Kraken King has a whole sea. We need a bigger ship.'], [2.9, 'gizmo', 'Bigger. Darker. Two funnels. A RADAR.'], [5.6, 'widget', 'GA GA GA GAAA!']], title: [5.0, 'Battle Cruiser!', 'The S.S. Sprocket II: 20% less damage'] },
  }[n];
  const P = {
    1: [
      { sign: `${cost} ⚙`, lines: [[0.2, 'sprocket', 'Rivet! Here, boy! *whistles*'], [2.3, 'rivet', 'Woof. *taps his price tag*'], [4.5, 'sprocket', `${cost} credits of dog treats?! We'll be back.`]] },
      { sign: `TREATS: ${cost} ⚙`, lines: [[0.2, 'sprocket', 'Rivet! Want to come on an adventure?'], [2.3, 'rivet', '*nudges an empty food bowl* …woof.'], [4.5, 'widget', 'He wants snacks. Expensive snacks. Goo.']] },
      { sign: 'NO MUNNIE, NO WOOF', lines: [[0.2, 'widget', 'Doggo! Doggo come!'], [2.1, 'rivet', '*points at the sign with his paw*'], [4.4, 'sprocket', `Fine. ${cost} credits, coming right up. Eventually.`]] },
    ],
    2: [
      { sign: `TUB: ${cost} ⚙`, lines: [[0.2, 'widget', 'Bath? Bath?!'], [2.2, 'sprocket', `A floating bathtub costs ${cost} credits?!`], [4.5, 'widget', '*sad squeak*']] },
      { sign: 'DUCK NOT INCLUDED', lines: [[0.2, 'sprocket', 'That tub would be perfect…'], [2.3, 'widget', '*holds up 2 credits and a rubber duck*'], [4.6, 'sprocket', `We need ${cost}. Back to the battles.`]] },
    ],
    3: [
      { sign: `${cost} ⚙`, lines: [[0.2, 'sprocket', 'Gizmo! Wanna come fight robot pirates?'], [2.6, 'gizmo', `I need munnie first. ${cost} credits, no less.`], [5.0, 'widget', '…goo.']] },
      { sign: 'MUNNIE PLZ', lines: [[0.2, 'sprocket', 'Gizmo! Pirates! Adventure! Glory!'], [2.6, 'gizmo', `*rubs fingers together* Munnie. ${cost} of 'em.`], [5.0, 'gizmo', "Glory doesn't buy snacks, Sprocket."]] },
      { sign: `${cost} ⚙ (ASK MOM)`, lines: [[0.2, 'sprocket', 'Gizmo! We need a third bot!'], [2.6, 'gizmo', `My mom says no pirate adventures under ${cost} credits.`], [5.0, 'widget', 'Ga… *sad diaper noises*']] },
    ],
    4: [
      { sign: `TUG: ${cost} ⚙`, lines: [[0.2, 'gizmo', 'That tug is perfect. That price is not.'], [2.6, 'sprocket', `${cost} credits. We need to win a few more.`], [4.7, 'widget', 'Toot… *sigh*']] },
    ],
    5: [
      { sign: `${cost} ⚙`, lines: [[0.2, 'sprocket', `A real ship costs ${cost} credits.`], [2.5, 'gizmo', "Don't look at me. I need munnie too."], [4.6, 'widget', '…goo.']] },
      { sign: `SHIP: ${cost} ⚙`, lines: [[0.2, 'gizmo', "Ships don't grow on palm trees, Sprocket."], [2.5, 'sprocket', '*pats pockets* We have… a button. And some lint.'], [4.6, 'widget', 'Goo goo.']] },
      { sign: 'FOR SALE', lines: [[0.2, 'sprocket', 'One battleship, please!'], [2.4, 'widget', '*empties piggy bank* …3 credits!'], [4.6, 'gizmo', `So we only need ${less} more. Easy.`]] },
    ],
    6: [
      { sign: `CRUISER: ${cost} ⚙`, lines: [[0.2, 'sprocket', 'One battle cruiser, please!'], [2.4, 'gizmo', '*checks wallet* We can afford… the flag.'], [4.6, 'widget', 'Goo.']] },
    ],
  }[n];
  const d = poor ? Object.assign({ len: 6.9 }, pick(P)) : S;
  return Object.assign({ draw: (c, t) => drawUpgrade(c, t, n, poor, d.sign || `${cost} ⚙`) }, d);
}

/* ---------------- a hired crewmate joins (Granny or Kai), or sends you away to save up ---------------- */
// they zoom up on a jet ski and hop aboard; poor: they wait on the pier next to a price tag
function drawHire(c, t, who, poor) {
  scene('tropic', 61);
  storyCam(-0.5, 19, 5.6);
  const joinT = 4.9, joined = !poor && t >= joinT + 0.8;
  const cs = craftStage(SAVE.tier, t, 0, Object.assign({}, SAVE.crew, { [who]: joined }));
  const dest = craftLayout(SAVE.tier, Object.assign({}, SAVE.crew, { [who]: true })).crew.find(([k]) => k === who)[1];
  const pier = { k: 'pier', x: 14.6, top: 1.1, w: 3.4, h: 0.35, legs: true, id: 300, dx: 0 };
  const jx = poor ? 0 : ease(30, 13.4, 0.2, 2.8, t), jet = { k: 'jet', x: jx, top: 0.6, w: 2.6, h: 0.6, id: 310, dx: -1 };
  if (!poor && t < 2.8 && !calm() && Math.random() < 0.7) addP({ k: 'drop', x: jx + 1.3, y: 0.1, vx: 2 + Math.random() * 2, vy: 2 + Math.random() * 2, r: 0.07 + Math.random() * 0.05, life: 1.1, t: 0, d: LANE + (Math.random() - 0.5) });
  if (at('vroom', 0.2) && !poor) { noise(2.4, 0.12, 900, 0, 2, 'bandpass', 0.5); tone(140, 2.4, 'sawtooth', 0.04, 0.6); }
  if (!poor && at('hop', joinT)) SFX.bounce('raft', 7);
  if (!poor && at('join', joinT + 0.8)) { SFX.heal(); sparks(dest, cs.topAt(dest) + 1, 16, '#7ff6c8'); }
  stage(c, cs.plats.concat(poor ? [pier] : [jet]), t, () => {
    if (poor) priceTag(c, 15.9, pier.top, `${HIRES[who].name.split(' ')[0].toUpperCase()}: ${fmtN(HIRES[who].cost)} ⚙`);
    crewOn(c, cs, t, { happy: joined, mood: k => k === who ? { ang: 1.2 } : { ang: t > 2.6 && t < 4.4 ? 1.2 : 0.4, hop: joined ? 0.2 : 0 } });
    if (poor) actor(c, who, 13.8, pier.top, { who, face: -1, ang: 0.3 });
    else if (!joined) { const p = t < joinT ? { x: jx - 0.3, y: 0.6 } : hop({ x: 13.1, y: 0.6 }, { x: dest, y: cs.topAt(dest) }, 2.6, joinT, joinT + 0.8, t); actor(c, who, p.x, p.y, { who, face: -1, ang: t < joinT ? 0.4 : 1.3 }); }
    emote(c, 'sprocket', '!', 2.6, 4); emote(c, 'widget', 'heart', 8.2, 11); emote(c, who, poor ? 'note' : 'heart', poor ? 2.6 : 5.8, poor ? 5 : 8);
  });
}

/* ---------------- every story, by id ---------------- */
const STORIES = {
  intro: () => ({ len: 21.5, draw: drawIntro, title: [17.8, 'Rescue Mom & Dad!', 'Sink the pirate fleet, one rubber ball at a time', 'CHAPTER 1'], lines: [
    [0.3, 'dad', 'Ahh. Sun out, sea calm. Nothing could possibly go wrong today.'],
    [3.9, 'boss', "Arr! Look at those shiny parts! Bag 'em, ye rustbuckets!"],
    [7.0, 'sprocket', 'Pirate bots?! Mom, Dad, get behind me!'],
    [9.4, 'mom', 'Kids! HEEELP!'],
    [12.3, 'boss', "Yo-ho-ho! Want 'em back? Get through my whole fleet first!"],
    [15.0, 'widget', 'Goo… GOO GOO GAAA!!'],
    [17.8, 'sprocket', "You heard him, Widget. Grab the rubber balls. We're getting them back!"],
  ] }),
  out1: () => bossOutro({ n: 1, theme: 'tropic', seed: 81, who: 'corrode', exit: 'sink', exitT: 4.8, name: 'Coconut Cove cleared!', sub: 'Next stop: Rust Canyon', lines: [
    [0.4, 'corrode', 'Oof… my beautiful, rusty barge…'],
    [2.8, 'sprocket', 'Where are Mom and Dad?!'],
    [5.0, 'corrode', "The Admiral took 'em through Rust Canyon! *glub glub*"],
    [8.0, 'widget', 'Bye bye, boat!'],
  ] }),
  ch2: () => chapterIntro({ n: 2, theme: 'canyon', seed: 82, who: 'rustbeard', name: 'Rust Canyon', sub: 'Cliffs, walls and snipers', lines: [
    [0.6, 'sprocket', "Rust Canyon. The pirates' trail leads right through here."],
    [3.4, 'widget', 'Goo? *points at the cliffs*'],
    [5.2, 'rustbeard', "Arr! Nobody passes Rustbeard's cliffs! NOBODY!"],
    [8.4, 'rustbeard', 'My Spotters never miss. Well. Hardly ever.'],
    [11.2, 'sprocket', "Then we'll just have to throw higher!"],
  ] }),
  out2: () => bossOutro({ n: 2, theme: 'canyon', seed: 83, who: 'rustbeard', exit: 'fall', exitT: 2.0, name: 'Rust Canyon cleared!', sub: 'Next stop: Splash Park', lines: [
    [0.3, 'rustbeard', "Impossible! Nobody knocks Rustbeard off his—"],
    [2.6, 'rustbeard', '—CLIIIIFF! *SPLOOSH*'],
    [5.0, 'rustbeard', "*glub* The Admiral's gone to the water park! Go bother HIM!"],
    [8.2, 'sprocket', 'A water park?! Widget, pack your floaties.'],
  ] }),
  ch3: () => chapterIntro({ n: 3, theme: 'park', seed: 84, who: 'splash', name: 'Splash Park', sub: 'Slides, jet skis and one very large hippo', widgetEmote: 'heart', lines: [
    [0.6, 'widget', 'Wheee! Slide! SLIDE!'],
    [3.2, 'sprocket', "Focus, Widget. We're here for Mom and Dad, not the slides."],
    [5.2, 'splash', 'Welcome to MY water park! No running, no diving… and NO RESCUES!'],
    [8.6, 'splash', 'Hippo-tron! Show our guests the exit!'],
    [11.2, 'sprocket', 'Can we at least go on ONE slide after?'],
  ] }),
  out3: () => bossOutro({ n: 3, theme: 'park', seed: 85, who: 'splash', exit: 'slide', exitT: 4.6, name: 'Splash Park cleared!', sub: 'Next stop: Neon Harbor', len: 13.4, lines: [
    [0.4, 'splash', "No fair! You didn't even buy tickets!"],
    [2.6, 'sprocket', 'Park rules, Commodore. Everybody takes the slide.'],
    [5.0, 'splash', 'WHEEEeeeee…'],
    [7.8, 'widget', 'Again! AGAIN!'],
  ] }),
  ch4: () => chapterIntro({ n: 4, theme: 'night', seed: 86, who: 'boss', name: 'Neon Harbor', sub: 'Night shift at the docks. Bring rockets.', len: 18,
    back: (c, t) => { if (!calm()) for (const [x, ph] of [[22, 0], [29, 2]]) spotlight(c, x, 4.4, 1.9 + Math.sin(t * 0.7 + ph) * 0.6, 14); },
    lines: [
    [0.6, 'sprocket', "Neon Harbor. The Admiral's home port."],
    [3.0, 'widget', '*whispers* goo.'],
    [5.2, 'boss', 'Well, well! The rubber-ball bandits, at last!'],
    [8.4, 'boss', "Your mom and dad are locked up tight on my battleship. Come and get 'em… if ye can!"],
    [12.0, 'sprocket', 'Lights on, crew. This ends tonight!'],
  ] }),
  ending: () => ({ len: 19.5, draw: drawEnding, title: [16.2, 'Mom & Dad are safe!', '…but something big is stirring down there', 'CHAPTER 4 COMPLETE'], lines: [
    [0.3, 'mom', 'Kids?! You came for us!'],
    [2.9, 'dad', 'You took on a whole pirate fleet… with RUBBER BALLS?'],
    [5.5, 'sprocket', 'And grenades. And rockets. But mostly rubber balls.'],
    [8.0, 'boss', "Curse ye, little bolts! I'll be baaack… *glub*"],
    [12.4, 'kraken', 'Hmm. Such SHINY little bolts. I want them all.'],
    [15.0, 'widget', 'Goo…?'],
  ] }),
  ch5: () => ({ len: 23, draw: drawKraken, title: [19.2, 'Frostbite Fjord', 'The Kraken King took Mom & Dad. Again.', 'CHAPTER 5'], lines: [
    [0.3, 'dad', 'Ahh. Home, sweet home. Nothing could possibly go wrong today.'],
    [2.6, 'mom', 'Dear. You said that LAST time.'],
    [5.8, 'kraken', 'Behold! I am the KRAKEN KING, ruler of the deep!'],
    [8.6, 'kraken', 'And I collect SHINY things!'],
    [10.4, 'dad', 'Oh no. Not AGAIN.'],
    [12.4, 'boss', "Told ye I'd be back! Now with forty percent more tentacle!"],
    [15.0, 'kraken', 'My captains of ice and fire will stop you. Farewell, little bolts!'],
    [17.6, firstAboard('gizmo', 'sprocket'), 'Ice and fire? Great. Just great.'],
    [19.4, 'widget', 'GA! *grabs the rubber balls*'],
  ] }),
  out5: () => bossOutro({ n: 5, theme: 'ice', seed: 87, who: 'frost', exit: 'freeze', exitT: 6.4, name: 'Frostbite Fjord cleared!', sub: 'Next stop: Magma Lagoon', len: 14, lines: [
    [0.4, 'frost', 'You… you melted my cold, cold heart.'],
    [2.8, 'sprocket', 'Where did the Kraken take Mom and Dad?'],
    [4.6, 'frost', 'South, to the volcano. Brrr… wait. Why is it getting colder?'],
    [8.0, firstAboard('gizmo', 'widget'), 'He froze himself. With his own ice. Classic.'],
  ] }),
  ch6: () => chapterIntro({ n: 6, theme: 'volcano', seed: 88, who: 'magma', name: 'Magma Lagoon', sub: 'Hot rocks, drifting lava rafts and cannon fire', widgetEmote: 'sweat',
    fx: t => { if (!calm() && Math.random() < 0.15) fire(25 + (Math.random() - 0.5) * 4, 4.6 + Math.random(), 2, 0.5); if (at('erupt', 5.0)) { SFX.boom(true); for (let i = 0; i < 3; i++) fire(25, 6, 10, 0.8); smoke(25, 6, 14, 1.4); } },
    lines: [
    [0.6, 'sprocket', "It's getting hot. Like, REALLY hot."],
    [3.2, 'widget', 'Goo… *fans self with diaper*'],
    [5.2, 'magma', 'Commander Cinder, at your service! The Kraken King sends his WARMEST regards.'],
    [8.8, 'magma', 'Get it? WARMEST? Because of the… lava. Oh, never mind. FIRE!'],
    [12.0, 'sprocket', "Let's cool him off, crew. Into the sea he goes!"],
  ] }),
  out6: () => bossOutro({ n: 6, theme: 'volcano', seed: 89, who: 'magma', exit: 'sizzle', exitT: 2.2, name: 'Magma Lagoon cleared!', sub: "Next stop: the Kraken's Maw", len: 13.6, lines: [
    [0.3, 'magma', 'Hot… too hot… TOO HOT!'],
    [3.6, 'magma', "*sizzle* Ahhh. That's better. Fine! The Kraken's lair is past the storm. The Maw."],
    [7.4, 'sprocket', "Then that's where we're going."],
    [9.4, 'widget', '*salutes*'],
  ] }),
  ch7: () => ({ len: 20, draw: drawMaw, title: [16.2, "Kraken's Maw", 'The final battle', 'CHAPTER 7'], lines: [
    [0.6, 'sprocket', "Kraken's Maw. Hold on to something, everybody!"],
    [3.2, 'widget', 'Goo goo… *hugs the mast*'],
    [5.6, 'kraken', 'So. The little bolts made it all the way to my Maw.'],
    [8.8, 'mom', 'Kids! Be careful! He throws INK!'],
    [11.2, 'boss', 'And I throw missiles! Two at a time! Har har!'],
    [13.8, 'sprocket', "Mom, Dad: hang on. We're coming!"],
  ] }),
  finale: () => ({ len: 26, draw: drawFinale, title: [21.0, 'The End', 'Thanks for playing craft.wars!', 'ALL 7 CHAPTERS COMPLETE', SFX.win], lines: [
    [0.4, 'kraken', 'Impossible… beaten… by RUBBER BALLS?!'],
    [4.6, 'dad', "We're free! Kids, you did it!"],
    [7.0, 'boss', 'Not again… NOT AGAIN! *glub*'],
    [9.2, 'kraken', "We'll be baaack…"],
    [12.2, 'mom', "Who's ready for ice cream?"],
    [14.4, 'kraken', 'Welcome to Kraken Kones! Today’s flavour: Sea Salt Scrap.'],
    [17.4, 'boss', "We're… reformed. Mostly. That'll be five credits."],
    [19.8, 'widget', 'GA GA! *ice cream everywhere*'],
  ] }),
  hire_gran: () => ({ len: 11.6, draw: (c, t) => drawHire(c, t, 'gran', false), title: [8.2, 'Granny joins the crew!', 'She patches up whoever is most hurt, every turn'], lines: [
    [0.3, 'gran', 'Yoo-hoo! Did somebody say PIRATES?'],
    [2.6, 'sprocket', 'GRANNY?!'],
    [4.4, 'gran', "Forty years in the robo-navy, dear. Hand me a wrench and hold still."],
    [8.4, 'widget', 'Ga-ga! *big hug*'],
  ] }),
  hire_kai: () => ({ len: 11.6, draw: (c, t) => drawHire(c, t, 'kai', false), title: [8.2, 'Kai joins the crew!', 'Every battle pays 20% more credits'], lines: [
    [0.3, 'kai', "Gizmo! You're fighting pirates WITHOUT me?!"],
    [2.6, 'gizmo', 'Kai! Get over here!'],
    [4.4, 'kai', "I'll keep count of the scrap. Every bolt is worth something!"],
    [8.4, 'widget', 'Kai! Kai! *claps*'],
  ] }),
  poor_kai: () => ({ len: 7.4, draw: (c, t) => drawHire(c, t, 'kai', true), lines: [
    [0.3, 'gizmo', 'Kai! We need you on the crew!'],
    [2.6, 'kai', `I'm saving up for a new jet ski. ${fmtN(HIRES.kai.cost)} credits and I'm yours.`],
    [5.2, 'widget', '*counts on fingers* …goo.'],
  ] }),
  poor_gran: () => ({ len: 7.4, draw: (c, t) => drawHire(c, t, 'gran', true), lines: [
    [0.3, 'sprocket', 'Granny! Come fight pirates with us!'],
    [2.6, 'gran', `Oh, I'd love to, sweetie. But bingo night costs ${fmtN(HIRES.gran.cost)} credits.`],
    [5.2, 'widget', '*empties piggy bank* …2 credits!'],
  ] }),
};
for (let n = 1; n < CRAFTS.length; n++) { STORIES['up' + n] = () => upgradeStory(n, false); STORIES['poor' + n] = () => upgradeStory(n, true); }

// the cutscene theater on the title screen: what you can watch again, in story order
const THEATER = [];
WORLDS.forEach((w, wi) => {
  if (w.intro) THEATER.push({ id: w.intro, tag: `CHAPTER ${wi + 1}`, title: w.name, sub: wi === 0 ? 'The pirates take Mom and Dad' : wi === 4 ? 'The Kraken King rises' : 'A new chapter begins', open: () => !!SAVE.seen[w.intro] });
  if (w.outro) THEATER.push({ id: w.outro, tag: `CHAPTER ${wi + 1} · END`, title: w.outro === 'ending' ? 'Mom & Dad are safe!' : w.outro === 'finale' ? 'The End' : `${w.name} cleared`, sub: w.outro === 'finale' ? 'The Kraken King, beaten (and an ice-cream stand)' : 'The boss makes an exit', open: () => !!SAVE.seen[w.outro] });
});
for (let n = 1; n < CRAFTS.length; n++) THEATER.push({ id: 'up' + n, tag: 'WORKSHOP', title: CRAFTS[n].name, sub: n === 1 ? 'Rivet comes aboard' : n === 3 ? 'Gizmo joins the crew' : 'A new craft', open: () => SAVE.tier >= n || !!SAVE.seen['up' + n] });
THEATER.push({ id: 'hire_kai', tag: 'WORKSHOP', title: 'Kai', sub: 'Gizmo’s best friend joins the crew', open: () => !!SAVE.crew.kai || !!SAVE.seen.hire_kai });
THEATER.push({ id: 'hire_gran', tag: 'WORKSHOP', title: 'Granny Gigawatt', sub: 'Granny joins the crew', open: () => !!SAVE.crew.gran || !!SAVE.seen.hire_gran });
