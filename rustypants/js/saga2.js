/* rusty.pants: the saga, act two: "Rusty Underneath" (chapters 7 to 12).
   Every js/ file is a plain script sharing one top-level scope; index.html loads this one after js/weather.js.

   After the summit, Rusty sends Nutsy away ("you would just get caught again") and chases Gramps with Cinder: the
   Navy's prison ship, then Gilt's sky foundry, where Gramps tells him the truth (a flashback): he built Megacorp's
   first recycler, the Furnace, and built Rusty around a heart-coil he found still ticking in its ash. Rusty walks
   off. Penny's apology is turned away (and she and Cinder trade a look). Golden tickets signed "R." start waking the
   bosses. Cinder trains Rusty ("scrap does not break, it bends"); a knight warns that a friend is only as good as his
   word. Under the mountain, Gilt has the Furnace, and Cinder is his Agent C: Gilt promised to rebuild Cinder's old
   master from it, and Cinder was the one who leaned on Penny to plant the bugs. Cinder knocks Rusty into the lava.
   Rusty climbs out of the Furnace (a level of its own, ESCAPE), alone, and that is the end of act two.

   Also here: the intercom's act-two calls, and Penny's stall "under new management" (Chrome) while she is gone. */
"use strict";

/* ---------------- props ---------------- */
// the Furnace: Megacorp's first recycler, a huge iron stove with a glowing mouth, a belt feeding it and the M on top
// (heat: how hard it is burning, 0..1)
function furnace(x, y, s, heat, t) {
  ctx.save(); ctx.translate(x, y); ctx.scale(s, s); ctx.strokeStyle = INK; ctx.lineWidth = 6; ctx.lineJoin = 'round';
  stGlow(0, -170, 380, '255,120,40', 0.35 + heat * 0.4);
  ctx.fillStyle = '#3a2e34'; roundRect(ctx, -190, -380, 380, 380, 30); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#4a3c44'; for (const yy of [-330, -250, -90]) { ctx.fillRect(-190, yy, 380, 16); ctx.strokeRect(-190, yy, 380, 16); }
  ctx.fillStyle = '#2a1e22'; for (const xx of [-160, 160]) for (let yy = -350; yy < 0; yy += 46) { ctx.beginPath(); ctx.arc(xx, yy, 6, 0, TAU); ctx.fill(); }
  // the mouth
  const g = ctx.createRadialGradient(0, -170, 10, 0, -170, 120); g.addColorStop(0, `rgba(255,240,170,${0.6 + heat * 0.4})`); g.addColorStop(0.5, `rgba(255,120,30,${0.5 + heat * 0.4})`); g.addColorStop(1, 'rgba(120,20,10,.9)');
  ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(-110, -110); ctx.lineTo(-110, -200); ctx.quadraticCurveTo(0, -300, 110, -200); ctx.lineTo(110, -110); ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.strokeStyle = '#1c1226'; ctx.lineWidth = 8; for (let i = -3; i <= 3; i++) { ctx.beginPath(); ctx.moveTo(i * 30, -110); ctx.lineTo(i * 30, -200 - (3 - Math.abs(i)) * 14); ctx.stroke(); }
  ctx.strokeStyle = INK; ctx.lineWidth = 6;
  // chimney and the gold M
  ctx.fillStyle = '#2a1e22'; ctx.fillRect(90, -520, 60, 140); ctx.strokeRect(90, -520, 60, 140);
  if (Math.random() < 0.3 + heat * 0.4) puff(x + 120 * s, y - 530 * s, { vx: rand(-20, 20), vy: rand(-140, -80), life: 1.6, r: 16, grow: 40, col: 'rgba(60,50,60,', k: 'smoke', drag: 0.8 });
  ctx.fillStyle = '#ffd23f'; ctx.beginPath(); ctx.arc(0, -330, 34, 0, TAU); ctx.fill(); ctx.stroke(); ctx.fillStyle = INK; ctx.font = '400 40px "Lilita One", sans-serif'; ctx.textAlign = 'center'; ctx.fillText('M', 0, -316); ctx.textAlign = 'left';
  ctx.restore();
}
// the belt into the Furnace (from x0 to x1 at height y), its rollers turning
function belt(x0, x1, y, t) {
  ctx.save(); ctx.strokeStyle = INK; ctx.lineWidth = 4; ctx.fillStyle = '#4a4458'; ctx.fillRect(x0, y, x1 - x0, 18); ctx.strokeRect(x0, y, x1 - x0, 18);
  ctx.fillStyle = '#ffd23f'; for (let x = x0 + ((t * 60) % 40); x < x1; x += 40) ctx.fillRect(x, y + 6, 18, 5);
  ctx.fillStyle = '#2b2638'; for (let x = x0 + 20; x < x1; x += 70) { ctx.beginPath(); ctx.arc(x, y + 30, 10, 0, TAU); ctx.fill(); ctx.stroke(); }
  ctx.restore();
}
// the little old bot that went in first (scared), and the heart-coil Gramps found after
function oldbot(x, y, o) {
  o = o || {}; ctx.save(); ctx.translate(x, y); ctx.rotate(o.rot || 0); ctx.scale(1.3, 1.3); ctx.strokeStyle = INK; ctx.lineWidth = 3;
  ctx.fillStyle = '#a8643a'; roundRect(ctx, -16, -34, 32, 28, 6); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#c9c3cf'; roundRect(ctx, -12, -56, 24, 20, 5); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(-5, -47, 4, 0, TAU); ctx.arc(5, -47, 4, 0, TAU); ctx.fill(); ctx.stroke();
  ctx.fillStyle = INK; ctx.beginPath(); ctx.arc(-5, -46, 1.8, 0, TAU); ctx.arc(5, -46, 1.8, 0, TAU); ctx.fill();
  ctx.beginPath(); ctx.arc(0, -40, 3, Math.PI * 1.1, Math.PI * 1.9); ctx.stroke();
  for (const s of [-1, 1]) { ctx.beginPath(); ctx.arc(s * 9, -3, 5, 0, TAU); ctx.fillStyle = '#2b2638'; ctx.fill(); ctx.stroke(); }
  ctx.restore();
}
function heartcoil(x, y, t, a) {
  if (a === 0) return; ctx.save(); ctx.globalAlpha = a === undefined ? 1 : a; stGlow(x, y, 70, '255,170,90', 0.6 + Math.sin(t * 6) * 0.15);
  ctx.strokeStyle = '#ffb03a'; ctx.lineWidth = 3; ctx.beginPath(); for (let i = 0; i <= 40; i++) { const u = i / 40, a2 = u * TAU * 3; ctx.lineTo(x + Math.cos(a2) * 8, y - 14 + u * 28 + Math.sin(a2) * 3); } ctx.stroke();
  ctx.restore();
}
// the old Megacorp works, forty years ago: brick walls, a clock, a banner (for the flashback)
function oldWorks() {
  ctx.save(); ctx.strokeStyle = INK; ctx.lineWidth = 4;
  ctx.fillStyle = '#6a4a3a'; ctx.fillRect(-1300, -700, 2600, 700);
  ctx.strokeStyle = 'rgba(28,18,38,.3)'; ctx.lineWidth = 2; for (let yy = -680; yy < 0; yy += 30) { ctx.beginPath(); ctx.moveTo(-1300, yy); ctx.lineTo(1300, yy); ctx.stroke(); }
  ctx.strokeStyle = INK; ctx.lineWidth = 4; ctx.fillStyle = '#f4e8c8'; ctx.fillRect(-520, -560, 300, 70); ctx.strokeRect(-520, -560, 300, 70);
  ctx.fillStyle = INK; ctx.font = '400 30px "Lilita One", sans-serif'; ctx.textAlign = 'center'; ctx.fillText('MEGACORP', -370, -515); ctx.font = '700 12px "JetBrains Mono", monospace'; ctx.fillText('SHINY IS BETTER', -370, -498); ctx.textAlign = 'left';
  ctx.restore();
}
// a prison ship's empty cell, a sign on it
function cellDoor(x, open) { cage(x, 0, open); ctx.save(); ctx.fillStyle = '#fff4e2'; ctx.strokeStyle = INK; ctx.lineWidth = 3; roundRect(ctx, x - 40, -150, 80, 26, 5); ctx.fill(); ctx.stroke(); ctx.fillStyle = INK; ctx.font = '700 12px "JetBrains Mono", monospace'; ctx.textAlign = 'center'; ctx.fillText('CELL 9', x, -132); ctx.textAlign = 'left'; ctx.restore(); }
// the summit-to-harbor rain (in front of the stage)
function sceneRain(n) { for (let i = 0; i < n; i++) if (Math.random() < 0.7) puff(rand(-900, 900), -800, { vx: -80, vy: 1300, life: 0.8, r: 1.4, col: '#a8c0e8', drag: 0 }); }

/* ---------------- act two ---------------- */
STORIES.ch7 = () => {
  const L = seq(3.6, [
    ['chrome', 'A soggy letter, from the Megacorp NAVY. They have Gramps on a prison ship. It sails at dawn.'],
    ['nutsy', 'Then we go tonight. All three of us. Right, Rusty?'],
    ['rusty', 'No. Not you.', 0.6],
    ['nutsy', 'What?'],
    ['rusty', 'Every time you come, you get caught, and I have to save you instead.'],
    ['rusty', 'Gramps does not have time for that. Not this time.', 0.6],
    ['nutsy', '…Okay. Wow. Okay.', 0.8],
    ['nutsy', 'Go on, then. Go with your new best friend.', 1.4],
    ['cinder', 'That was cold, kid.'],
    ['rusty', 'Just… help me get Gramps back.', 1.6],
    ['kraken', 'AHOY, LANDLUBBERS! The old engineer sails at dawn, by order of the Chairman!'],
    ['kraken', 'And any scrap that follows him goes to the BOTTOM of the sea!'],
  ]);
  const T = i => L[i][0], leave = T(7) + 1.6, kr = T(10) - 1.4;
  return { theme: 'harbor', len: L.end + 4.6, title: [L.end + 0.8, 'Rainy Harbor', 'Docks, flood gates and Admiral Kraken', 'CHAPTER 7'], lines: L,
    cam: [[0, 0, -300, 0.8], [3.4, -100, -60, 1.1], [T(2), -240, -40, 1.45], [T(4), -200, -40, 1.5], [T(6), -60, -40, 1.6], [T(7) + 1, -60, -40, 1.35], [T(8), -240, -40, 1.4], [kr, 200, -200, 0.85], [L.end, 200, -160, 0.9]],
    over(t) { cineBlack(1 - t / 1.4); cineCaption('Rainy Harbor. The night after the summit.', ramp(t, 0.5, 1, 3, 3.5)); cineWash('30,40,90', 0.32, 'multiply'); cineVignette(0.45); },
    draw(t) {
      camKeys(this.cam, t); sceneRain(3);
      if (t > kr) bossProp('kraken', 420, 0, { hy: ease(-900, -380, kr, kr + 1.2, t) + Math.sin(t * 1.5) * 12, who: 'kraken' });
      if (once('kr', kr)) { SFX.roar && SFX.roar(); STORY.shake = 10; }
      bossProp('ceo', -520, 0, { cy: -230 + Math.sin(t * 2) * 8, who: 'chrome' });
      // Nutsy, hurt, turns and walks off into the rain
      if (t < leave + 2.4) nutsy(t < leave ? -60 : runOff(-60, leave, t, -1, 420), 0, { face: t < leave ? -1 : -1 });
      rusty(-240, 0, t > T(2) && t < T(6) ? 'point' : t > T(7) && t < T(10) ? 'sad' : t > kr ? 'stand' : 'stand', { face: t > leave + 0.4 && t < T(8) ? -1 : 1 });
      cinder(-420, 0, { stance: t > T(8) && t < T(9) ? 'arms' : 'arms', face: 1, flame: 0.4 });
      emote('nutsy', '!', T(3), T(4)); emote('nutsy', 'dots', T(6), T(7)); emote('rusty', 'dots', T(9) + 0.6, kr);
    } };
};
STORIES.out7 = () => {
  const L = seq(0.4, [
    ['kraken', 'Glub… abandon… ship…'],
    ['rusty', 'Gramps! GRAMPS!', 0.6],
    ['cinder', 'Empty. They moved him.'],
    ['cinder', 'Look, up there. The Chairman’s airship. Heading for the Sky Isles.'],
    ['rusty', '…Nutsy would have spotted that first.', 0.8],
    ['cinder', 'Then I guess it is just us now.'],
  ]);
  const T = i => L[i][0];
  return { theme: 'harbor', len: L.end + 4.4, title: [L.end + 0.6, 'Rainy Harbor cleared!', 'Next stop: the Sky Isles', 'CHAPTER 7 COMPLETE'], lines: L,
    cam: [[0, 200, -100, 1], [T(1), -60, -60, 1.35], [T(3), 100, -300, 0.8], [T(4), -200, -60, 1.5], [L.end, -160, -80, 1.1]],
    over(t) { cineWash('30,40,90', 0.28, 'multiply'); },
    draw(t) {
      camKeys(this.cam, t); sceneRain(2);
      bossProp('kraken', 480, 0, { hy: -170, st: 'open', who: 'kraken' });
      cellDoor(40, true);
      if (t > T(3) - 1) giltShip(ease(-1200, 1400, T(3) - 1, L.end + 2, t), -620, {});
      rusty(t < T(1) ? ease(-500, -60, 0, 1.4, t) : -60, 0, t < 1.4 ? 'run' : t > T(4) && t < T(5) + 1 ? 'sad' : 'stand', { face: 1 });
      cinder(-260, 0, { stance: 'arms', face: 1, flame: 0.4, look: t > T(3) && t < T(4) ? -0.4 : 0 });
      emote('rusty', 'dots', T(4) + 1.2, T(5));
    } };
};
STORIES.ch8 = () => {
  const L = seq(0.6, [
    ['baron', 'Welcome to my sky foundry, little robots. Your old engineer is my guest.'],
    ['baron', 'He is building something for the Chairman. Something BIG. Something hungry.'],
    ['rusty', 'Gramps would never help Megacorp.'],
    ['baron', 'Ha! He already did, once. Ask him! Thunder orbs, AWAY!'],
  ]);
  const T = i => L[i][0];
  return { theme: 'sky', len: L.end + 4, title: [L.end + 0.2, 'Sky Isles', 'Floating islands and the Storm Baron', 'CHAPTER 8'], lines: L,
    cam: [[0, 200, -300, 0.85], [T(2), -240, -50, 1.45], [T(3), 160, -260, 0.9]],
    draw(t) {
      camKeys(this.cam, t);
      bossProp('stormblimp', 340, 0, { rail: -540, my: -430 + Math.sin(t * 2) * 10, who: 'baron' });
      rusty(ease(-800, -240, 0, 2, t), 0, t < 2 ? 'run' : t > T(3) ? 'shock' : 'stand', { face: 1 });
      cinder(ease(-1000, -400, 0.2, 2.2, t), 0, { run: t < 2.2, stance: 'guard', face: 1 });
      emote('baron', 'angry', T(3), T(3) + 2); emote('rusty', '?', T(3) + 0.6, T(3) + 2.4);
    } };
};
// (the Sky Isles' ending keeps its old id, "epilogue")
STORIES.epilogue = () => {
  const A = seq(0.4, [
    ['baron', 'My beautiful storm… it is only drizzle now…'],
    ['gramps', 'Rusty. You came.'],
    ['rusty', 'Is it true? Did you build Megacorp’s recycler?'],
    ['gramps', '…Sit down, kid. You should hear all of it.', 1.4],
  ]);
  const f0 = A.end + 0.8;
  const B = seq(f0 + 2.6, [
    ['gramps', 'I was Megacorp’s chief engineer. Young, shiny, and very sure of myself.'],
    ['gilt', 'Splendid work, Gasket. Old bots go in, good metal comes out. Everybody wins.'],
    ['gramps', 'Nobody gets hurt, I told myself. It is only metal.', 0.6],
    ['gramps', 'Then I watched the first one go in. It looked at me. It was scared.', 1.4],
    ['gramps', 'I quit that day. And in the ash, I found something still warm. A heart-coil. Still ticking.'],
    ['gramps', 'I took it home. And I built a little bot around it.', 1.2],
  ]);
  const f1 = B.end + 0.6;
  const C = seq(f1 + 1.6, [
    ['rusty', 'Me.', 0.8],
    ['rusty', 'So I am made out of what your machine destroyed.'],
    ['gramps', 'No, kid. You are made of what it could NOT destroy.'],
    ['rusty', 'And what does Gilt want with you now?'],
    ['gramps', 'The Furnace. Rebuilt, bigger than ever. Right under Green Valley.'],
    ['rusty', 'You should have told me. You should have told me YEARS ago.', 1],
    ['gramps', 'I know.', 1.2],
    ['cinder', 'Give him time, old timer.'],
  ]);
  const L = [...A, ...B, ...C], TB = i => B[i][0], TC = i => C[i][0], feed = TB(3) - 0.6, gone = TB(3) + 2.2, walk = TC(5) + 1.6;
  return { theme: 'sky', len: C.end + 5.2, title: [C.end + 1.2, 'Sky Isles cleared!', 'Gramps is free. The truth is out.', 'CHAPTER 8 COMPLETE'], lines: L,
    cam: [[0, 200, -100, 1], [A[1][0], -100, -60, 1.3], [A[2][0], -40, -50, 1.45], [A[3][0], 40, -60, 1.3],
      [f0 + 1.2, 0, -140, 0.95], [TB(1), 120, -120, 1.1], [feed, 220, -160, 1.05], [gone, 260, -160, 1.25], [TB(4), -120, -60, 1.45], [B.end, -120, -60, 1.6],
      [f1 + 1, -60, -60, 1.35], [TC(1), -150, -40, 1.6], [TC(2), 0, -60, 1.45], [TC(4), -40, -60, 1.25], [walk, -200, -60, 1.1], [C.end + 2, -100, -80, 1]],
    over(t) {
      const fb = ramp(t, f0, f0 + 1.2, f1 - 0.4, f1 + 0.6);
      if (fb > 0) { cineWash('150,110,60', 0.55 * fb, 'color'); cineWash('255,220,170', 0.2 * fb, 'multiply'); cineVignette(0.6 * fb); }
      cineCaption('Forty years ago. Megacorp’s first works.', ramp(t, f0 + 0.8, f0 + 1.3, f0 + 3.4, f0 + 3.9));
      cineBlack(ramp(t, f0 - 0.4, f0 + 0.2, f0 + 0.3, f0 + 1)); cineBlack(ramp(t, f1 - 0.4, f1 + 0.2, f1 + 0.3, f1 + 1));
      cineFlash(t, gone - 0.3);
    },
    draw(t) {
      camKeys(this.cam, t);
      if (t < f0 + 0.25 || t > f1 + 0.25) {
        // the sky foundry: the Baron's blimp down, a cell opened, Gramps and Rusty, Cinder keeping back
        bossProp('stormblimp', 560, 0, { rail: -560, my: -50, st: 'stuck', who: 'baron' });
        cage(160, 0, true);
        const out = t > f1 + 0.25;
        gramps(out ? 120 : ease(160, 120, 1.8, 2.6, t), 0, { face: -1 });
        if (out && t > TC(4)) heartcoil(60, -74, t, 0);
        rusty(t < walk ? -60 : runOff(-60, walk, t, -1), 0, t > walk ? 'run' : out && t > TC(0) && t < TC(2) ? 'sad' : out && t > TC(5) ? 'shock' : t < 1.2 ? 'run' : 'sit', { face: t > walk ? -1 : 1 });
        cinder(-380, 0, { stance: 'arms', face: 1, flame: 0.3, look: out ? 0.2 : 0 });
        emote('gramps', 'dots', TC(6) + 0.8, C.end + 1); return;
      }
      // the flashback: the first Furnace, young Gilt, young Gasket, the little bot on the belt
      oldWorks(); furnace(360, 0, 0.85, 0.5 + 0.5 * clamp((t - feed) / 1.4, 0, 1), t); belt(-120, 230, -52, t);
      gilt(-60, 0, { face: 1, pose: t > TB(1) && t < TB(2) ? 'spread' : 'stand', s: 1.35 });
      gramps(-300, 0, { face: 1 });
      const bx = t < feed ? ease(-100, 80, f0 + 1, feed, t) : ease(80, 260, feed, gone, t);
      if (t < gone) oldbot(bx, -52, { rot: t > feed ? -(t - feed) * 0.3 : 0 });
      if (once('in', gone)) { SFX.slam(0.8); STORY.shake = 6; }
      if (t > TB(4)) heartcoil(-240, -120 + Math.sin(t * 2) * 3, t, clamp((t - TB(4)) / 0.8, 0, 1));
      emote('gramps', '!', TB(3), TB(3) + 1.4);
    } };
};
STORIES.ch9 = () => {
  const L = seq(0.4, [
    ['chrome', 'Kid, the drilling is right under Green Valley. My teacups have not stopped rattling since Tuesday.'],
    ['gramps', 'Rusty. The old Furnace is down there somewhere. Let me help.'],
    ['rusty', '…You have helped enough.', 1.2],
    ['drill', 'TEN-HUT! Drill Sergeant, Megacorp Deep Excavation! Orders: DIG UP THE FURNACE!'],
    ['cinder', 'Hard hats on, kid.'],
  ]);
  const T = i => L[i][0], up = T(3) - 0.6;
  return { theme: 'mine', len: L.end + 4.4, title: [L.end + 0.6, 'The Deep Mine', 'Lanterns, minecarts, and a long way down', 'CHAPTER 9'], lines: L,
    cam: [[0, -200, -60, 1.1], [T(1), -420, -60, 1.35], [T(2), -260, -50, 1.5], [up, 200, -120, 0.9], [L.end, 100, -100, 0.95]],
    draw(t) {
      camKeys(this.cam, t);
      stTimber(-620); stTimber(120); stLantern(-620, -262, t); stLantern(120, -262, t);
      if (t < up) { if (t > 0.4) STORY.shake = Math.max(STORY.shake, 2); bossProp2('drill', ease(1300, 420, 0.4, up - 0.2, t), 0, { st: t > up - 0.8 ? 'warn' : 'under', who: 'drill' }); }
      else { stCrater(420); bossProp2('drill', 420, 0, { st: t < up + 1.6 ? 'rev' : 'idle', dy: ease(90, -64, up, up + 0.3, t), clipY: 0, who: 'drill' }); }
      if (once('burst', up)) { SFX.crash(); STORY.shake = 14; for (let i = 0; i < 14; i++) puff(420 + rand(-90, 90), -10, { vx: rand(-340, 340), vy: rand(-640, -240), g: 1500, life: 1.3, k: 'chunk', r: 4 + Math.random() * 4, rot: rand(0, 6), vr: rand(-10, 10), col: '#6a5a4a' }); }
      bossProp('ceo', -760, 0, { cy: -240 + Math.sin(t * 2) * 8, who: 'chrome' }); stTeacup(-700, -170, t, t < up + 0.6);
      gramps(-470, 0, { face: 1 });
      rusty(-260, 0, t > T(2) && t < up ? 'sad' : t > up && t < up + 1.2 ? 'shock' : 'stand', { face: t > T(1) && t < up ? -1 : 1 });
      cinder(-90, 0, { stance: 'guard', face: 1 });
      emote('gramps', 'dots', T(2) + 1, up);
    } };
};
STORIES.penny2 = () => {
  const L = seq(3.6, [
    ['penny', 'Kid. Wait. I… brought you something. On the house. Really on the house, this time.'],
    ['rusty', 'Is it bugged?'],
    ['penny', '…No.', 0.6],
    ['rusty', 'How would I know?', 1.2],
    ['penny', 'Rusty, please—'],
    ['cinder', 'Leave him alone, Pincher.'],
    ['penny', 'You. Of all bots. YOU are telling ME to leave him alone?'],
    ['cinder', '…Walk away, Penny.', 1],
    ['penny', 'One day he will find out who made me do it. I hope I am there when he does.'],
  ]);
  const T = i => L[i][0], past = T(3) + 1;
  return { theme: 'mine', len: L.end + 3.6, lines: L,
    cam: [[0, 0, -100, 0.9], [3.2, -40, -60, 1.3], [T(1), -120, -50, 1.45], [T(3), -60, -50, 1.3], [T(5), 180, -60, 1.5], [T(8), 140, -60, 1.6], [L.end + 2, 140, -60, 1.75]],
    over(t) { cineBlack(1 - t / 1.4); cineCaption('The Long Drop. The mine entrance.', ramp(t, 0.5, 1, 3, 3.5)); cineVignette(0.5); cineBlack(ramp(t, L.end + 1, L.end + 3.4, 99, 100)); },
    draw(t) {
      camKeys(this.cam, t);
      stTimber(-300); stTimber(420); stLantern(-300, -262, t); stLantern(420, -262, t);
      penny(80, 0, { face: -1, look: t > T(5) ? 2 : -1 });
      if (t < past + 0.2) { ctx.fillStyle = '#ffd23f'; ctx.strokeStyle = INK; ctx.lineWidth = 3; roundRect(ctx, 20, -60, 30, 22, 4); ctx.fill(); ctx.stroke(); }
      rusty(t < 2.4 ? ease(-700, -160, 0.4, 2.4, t) : t < past ? -160 : runOff(-160, past, t, 1, 450), 0, t < 2.4 || t > past ? 'run' : 'stand', { face: 1 });
      cinder(t < 2.8 ? ease(-900, -340, 0.6, 2.8, t) : t < T(5) - 0.6 ? -340 : ease(-340, 230, T(5) - 0.6, T(5) + 0.4, t), 0, { run: t < 2.8 || (t > T(5) - 0.6 && t < T(5) + 0.4), stance: t > T(5) ? 'arms' : 'guard', face: 1, flame: t > T(7) ? 0.9 : 0.4 });
      emote('penny', 'dots', T(2), T(3)); emote('penny', 'angry', T(6), T(7)); emote('cinder', 'dots', T(8) + 1.4, L.end + 1.6);
    } };
};
STORIES.out9 = () => {
  const L = seq(0.4, [
    ['drill', 'Permission to… take a nap… sir…'],
    ['cinder', 'It dropped something. A golden ticket.'],
    ['rusty', "'Keep digging, little star! Love, R.' Who is R?"],
    ['cinder', 'Never heard of them.', 0.6],
    ['rusty', 'The back says Witchwood. Whoever R is, they are pulling the strings.'],
  ]);
  const T = i => L[i][0];
  return { theme: 'mine', len: L.end + 4.4, title: [L.end + 0.6, 'The Deep Mine cleared!', 'Next stop: Witchwood', 'CHAPTER 9 COMPLETE'], lines: L,
    cam: [[0, 200, -80, 1], [T(2), -120, -60, 1.4], [T(3), -300, -60, 1.5], [L.end, -100, -80, 1.05]],
    draw(t) {
      camKeys(this.cam, t);
      stTimber(-520); stTimber(120); stLantern(-520, -262, t); stLantern(120, -262, t); stCart(-470); stCrater(400);
      bossProp2('drill', 400, 0, { st: 'stuck', rot: -0.1, who: 'drill' });
      rusty(-160, 0, t > T(2) ? 'point' : 'stand', { face: 1 });
      cinder(-330, 0, { stance: 'arms', face: 1, look: t > T(3) && t < T(4) ? -0.3 : 0 });
      stTicketDrop(400, -200, 2.2, -130);
      emote('rusty', '?', T(2) + 1, T(3)); emote('cinder', 'dots', T(3) + 0.6, T(4));
    } };
};
STORIES.ch10 = () => {
  const L = seq(0.6, [
    ['cinder', 'Stay close. The trees here have long memories.'],
    ['rusty', 'Trees do not have memories, Cinder.', 0.6],
    ['owl', 'Whoo goes there? Nocturna, Megacorp Night Watch. Lights out was HOURS ago!'],
    ['owl', 'And R says the show must go on. So: SCREEEEECH!'],
  ]);
  const T = i => L[i][0], pop = T(2) - 1;
  return { theme: 'forest', len: L.end + 4, title: [L.end + 0.2, 'Witchwood', 'A dark forest where the mushrooms glow and the trees watch', 'CHAPTER 10'], lines: L,
    cam: [[0, -160, -60, 1.3], [T(1), -240, -60, 1.45], [pop, 200, -200, 0.95], [L.end, 100, -120, 0.9]],
    draw(t) {
      camKeys(this.cam, t);
      stTrunk(300, t, t < pop ? 1 : 0);
      for (const [x, s, k] of [[-560, 1.1, 0], [-400, 0.8, 1], [-30, 1, 0], [540, 1.3, 1], [140, 0.7, 1]]) stMushroom(x, s, k, t);
      const fly = hop({ x: 300, y: -430 }, { x: 430, y: -330 }, 100, pop, pop + 0.8, t), scr = t > T(3) && t < T(3) + 1.8;
      if (t > pop) bossProp2('owl', t < pop + 0.8 ? fly.x : 430, 0, { st: scr ? 'screech' : t < pop + 0.8 ? 'fly' : 'perch', dy: t < pop + 0.8 ? fly.y : -330, rings: scr ? [0, 0.5].map(u => ({ r: 30 + ((t - T(3)) * 0.8 + u) % 1 * 107, a: 1 - ((t - T(3)) * 0.8 + u) % 1 })) : [], who: 'owl' });
      if (once('pop', pop)) SFX.wake();
      if (once('screech', T(3))) { SFX.alert(); STORY.shake = 8; }
      rusty(-200, 0, scr ? 'crouch' : 'stand', { face: 1 });
      cinder(-370, 0, { stance: 'guard', face: 1, flame: 0.7 });
      emote('owl', 'angry', T(3), T(3) + 1.8);
    } };
};
STORIES.lesson = () => {
  const L = seq(3.6, [
    ['cinder', 'Again. Block high.', 1],
    ['rusty', 'Ow. I cannot do this. I was not built for kung fu.'],
    ['cinder', 'Wrong. You keep fighting like the bot you wish you were. Fight like the bot you are.'],
    ['rusty', 'And what is that?'],
    ['cinder', 'Scrap. Scrap does not break, Rusty. It bends. It dents. And then it gets back up.'],
    ['cinder', 'Again.', 1.6],
    ['cinder', 'There it is.', 0.6],
    ['rusty', 'Did you see that? DID YOU SEE THAT?'],
    ['cinder', 'I saw.', 1.2],
    ['cinder', 'Rusty… whatever happens. You were a good student.'],
    ['rusty', 'Were?'],
    ['cinder', 'Are. Get some sleep.'],
  ]);
  const T = i => L[i][0], hit1 = T(0) + 0.5, hit2 = T(5) + 0.9;
  return { theme: 'forest', len: L.end + 3.6, lines: L,
    cam: [[0, 0, -200, 0.8], [3.4, 0, -60, 1.2], [hit1, -40, -60, 1.35], [T(2), 60, -60, 1.5], [T(4), 40, -60, 1.4], [hit2, -20, -60, 1.6], [T(7), -80, -60, 1.45], [T(9), 80, -60, 1.6], [L.end + 2, 0, -80, 1.2]],
    over(t) { cineBlack(1 - t / 1.4); cineCaption('Witchwood. Past midnight.', ramp(t, 0.5, 1, 3, 3.5)); cineVignette(0.5); cineFlash(t, hit2); cineBlack(ramp(t, L.end + 1.4, L.end + 3.4, 99, 100)); },
    draw(t) {
      camKeys(this.cam, t);
      for (const [x, s, k] of [[-560, 1.1, 0], [-380, 0.8, 1], [420, 1.2, 1], [560, 0.9, 0]]) stMushroom(x, s, k, t);
      const down = t > hit1 && t < T(2), counter = t > hit2 - 0.2 && t < hit2 + 0.5, knocked = t > hit2 && t < T(7);
      // Cinder throws a punch; the first time Rusty goes down, the second time he ducks it and hits back
      cinder(knocked ? ease(120, 200, hit2, hit2 + 0.3, t) : 120, 0, { stance: knocked ? 'stand' : t > T(9) ? 'stand' : 'guard', face: -1, punch: (t > hit1 - 0.15 && t < hit1 + 0.2) || (t > hit2 - 0.4 && t < hit2 - 0.1) ? 1 : 0, flame: 0.8 });
      rusty(-60, down ? 0 : 0, down ? 'sit' : counter ? 'point' : t > T(7) && t < T(8) ? 'cheer' : t < hit2 - 0.4 && t > T(5) ? 'kneel' : 'stand', { face: 1, rot: down ? -0.5 : 0 });
      if (once('h1', hit1)) { SFX.punch(); STORY.shake = 6; }
      if (once('h2', hit2)) { SFX.punch(); SFX.flamejump(); STORY.shake = 10; sparks(80, -80, 16, 0, 1.4, 420, '#ffd23f'); }
      emote('cinder', 'dots', T(11) + 1, L.end + 1.6);
    } };
};
STORIES.out10 = () => {
  const L = seq(0.4, [
    ['owl', 'Whoo… turned on… the lights…'],
    ['cinder', 'Another golden ticket.'],
    ['rusty', "'The show must go on! Love, R.' There is a castle on the back."],
    ['rusty', 'Castle Rustmoor. R, you are really starting to bug me.'],
  ]);
  const T = i => L[i][0];
  return { theme: 'forest', len: L.end + 4.4, title: [L.end + 0.6, 'Witchwood cleared!', 'Next stop: Castle Rustmoor', 'CHAPTER 10 COMPLETE'], lines: L,
    cam: [[0, 200, -80, 1], [T(2), -160, -60, 1.4], [L.end, -100, -80, 1.05]],
    draw(t) {
      camKeys(this.cam, t);
      stTrunk(300, t, 0); for (const [x, s, k] of [[-560, 1.1, 0], [-400, 0.8, 1], [-30, 1, 0], [540, 1.3, 1], [140, 0.7, 1]]) stMushroom(x, s, k, t);
      bossProp2('owl', 420, 0, { st: 'down', dy: -84, who: 'owl' });
      rusty(-160, 0, t > T(2) ? 'point' : 'stand', { face: 1 }); cinder(-330, 0, { stance: 'arms', face: 1 });
      stTicketDrop(420, -140, 2.2, -130);
    } };
};
STORIES.ch11 = () => {
  const L = seq(0.6, [
    ['knight', 'HALT! None shall pass Sir Rustalot! None have passed for three hundred years!'],
    ['rusty', 'Has anybody actually tried?'],
    ['knight', '…Not as such. But a knight is only as good as his word, and my word is: NONE. SHALL. PASS.'],
    ['cinder', 'Words are cheap, tin can.'],
    ['knight', 'Not mine, flame-hands. Not mine. EN GARDE!'],
  ]);
  const T = i => L[i][0];
  return { theme: 'castle', len: L.end + 4, title: [L.end + 0.2, 'Castle Rustmoor', 'Torchlit halls, chandeliers on chains, and a knight who never sleeps', 'CHAPTER 11'], lines: L,
    cam: [[0, 200, -100, 0.95], [T(1), -220, -60, 1.4], [T(2), 300, -160, 1.2], [T(3), -380, -60, 1.5], [T(4), 260, -160, 1.15], [L.end, 100, -120, 0.95]],
    draw(t) {
      camKeys(this.cam, t);
      stBanner(-380, -560, t); stBanner(620, -560, t); stTorch(-560, -250, t); stTorch(-40, -250, t); stTorch(560, -250, t);
      const walk = t < 2.4;
      bossProp2('knight', ease(1100, 400, 0.2, 2.4, t), 0, { st: walk ? 'walk' : t > T(4) ? 'raise' : 'idle', stride: t, who: 'knight' });
      if (once('halt', 2.4)) SFX.clang(); if (once('raise', T(4))) SFX.swing();
      rusty(-200, 0, 'stand', { face: 1 }); cinder(-370, 0, { stance: t > T(3) ? 'guard' : 'arms', face: 1, flame: t > T(3) ? 1 : 0.5 });
      emote('knight', 'angry', T(0), T(1)); emote('knight', 'dots', T(2) - 0.4, T(2) + 0.6);
    } };
};
STORIES.out11 = () => {
  const L = seq(0.4, [
    ['knight', 'I yield! Thou fought with honour, young squire.'],
    ['knight', 'A word of advice, for the road: a friend is only as good as his word, too.', 1],
    ['cinder', '…Come on, Rusty. Let us go.'],
    ['rusty', "Ticket number three. 'Bring the heat! Love, R.' Uh oh. What heat?"],
  ]);
  const T = i => L[i][0];
  return { theme: 'castle', len: L.end + 4.4, title: [L.end + 0.6, 'Castle Rustmoor cleared!', 'Next stop: The Molten Core', 'CHAPTER 11 COMPLETE'], lines: L,
    cam: [[0, 200, -100, 1], [T(1), 280, -160, 1.35], [T(2), -360, -60, 1.6], [T(3), -160, -60, 1.3]],
    draw(t) {
      camKeys(this.cam, t);
      stBanner(-380, -560, t); stBanner(620, -560, t); stTorch(-560, -250, t); stTorch(-40, -250, t); stTorch(560, -250, t);
      bossProp2('knight', 420, 0, { st: 'daze', shield: 2, who: 'knight' });
      rusty(-160, 0, 'stand', { face: 1 });
      cinder(t < T(2) + 1 ? -330 : runOff(-330, T(2) + 1, t, -1, 420), 0, { stance: 'stand', face: t > T(2) + 1 ? -1 : 1, run: t > T(2) + 1, look: t > T(1) && t < T(2) ? 0.3 : 0 });
      stTicketDrop(400, -320, T(3) - 1, -130);
      emote('cinder', 'dots', T(1) + 1.6, T(2) + 1);
    } };
};
STORIES.ch12 = () => {
  const L = seq(0.6, [
    ['rusty', 'It is so hot down here, my rivets are sweating.', 1],
    ['rusty', 'Cinder? You okay? You have not said a word all the way down.'],
    ['cinder', 'Just… thinking about my master. He was a furnace-bot, you know. He would have liked it down here.', 1.2],
    ['golem', 'WHO… WOKE… MAGMAW?'],
    ['golem', 'TICKET SAYS: ROAR FOR THE CROWD. YOU… ARE CROWD.'],
  ]);
  const T = i => L[i][0], rise = T(3) - 0.8;
  return { theme: 'magma', len: L.end + 4, title: [L.end + 0.2, 'The Molten Core', 'Basalt, lava falls, and something big asleep in the heat', 'CHAPTER 12'], lines: L,
    cam: [[0, -200, -60, 1.3], [T(1), -260, -60, 1.45], [T(2), -380, -60, 1.6], [rise, 110, -160, 0.9], [L.end, 110, -120, 0.95]],
    draw(t) {
      camKeys(this.cam, t);
      stLavafall(-430, t); stLavafall(40, t);
      bossProp2('golem', 480, ease(600, 150, rise, rise + 0.9, t), { st: t > T(4) && t < T(4) + 1.8 ? 'roar' : 'idle', clipY: 0, who: 'golem' });
      stLava(200, 780, t);
      if (t < rise) { STORY.pos.golem = { x: 440, y: -40 }; emote('golem', 'zzz', 0.8, rise); }
      if (once('rise', rise)) { SFX.slam(1); STORY.shake = 10; } if (once('roar', T(4))) { SFX.roar(); STORY.shake = 14; }
      rusty(-200, 0, t > rise && t < rise + 1.4 ? 'shock' : 'stand', { face: t > T(1) && t < rise ? -1 : 1 });
      cinder(-380, 0, { stance: t < rise ? 'sad' : 'guard', face: 1, flame: 0.3 });
      emote('cinder', 'dots', T(1) + 1, T(2));
    } };
};
// after Magmaw: the Furnace, Gilt, and Agent C
STORIES.out12 = () => {
  const L = seq(0.4, [
    ['golem', 'MAGMAW… COOL… DOWN… NOW…'],
    ['rusty', "Ticket number four. 'Make a splash!' …Cinder, look, another—", 1.6],
    ['gilt', 'Bravo! Bravo. The star of the show, delivered right to my Furnace.'],
    ['rusty', 'Gilt! Cinder, get behind me!'],
    ['cinder', '…No, kid.', 1],
    ['rusty', 'Cinder?'],
    ['gilt', 'Allow me to introduce my very best agent. Agent C.', 0.8],
    ['rusty', '…Agent C. The crossed wires. The noodle deliveries.'],
    ['cinder', 'Gilt has Master Ember. What is left of him. He can rebuild him, Rusty. From the Furnace.'],
    ['gilt', 'All he had to do was bring me the boy in the hydraulic pants. And keep an eye on the little bugs.'],
    ['rusty', 'The bugs. Penny said somebody MADE her do it.'],
    ['cinder', 'Her stall owed Megacorp everything. I was the one who came to collect.', 0.8],
    ['rusty', 'You said not everybody lied to me.'],
    ['cinder', '…I know what I said.', 1.4],
    ['gilt', 'Agent C. The pants, if you please. Then the rest of him goes in.'],
    ['cinder', 'I am sorry, kid.', 0.6],
    ['rusty', 'CINDEEEER!'],
  ]);
  const T = i => L[i][0], open = T(2) - 2.4, cross = T(4) + 0.4, hit = T(15) + 0.9, fall = hit + 0.3;
  return { theme: 'magma', len: T(16) + 3.6, lines: L,
    cam: [[0, 110, -100, 1], [T(1), -120, -60, 1.35], [open, 160, -200, 0.75], [T(2), 300, -220, 0.85], [T(3), -160, -60, 1.4], [T(4), -60, -60, 1.5], [cross + 1.4, 40, -100, 1.15],
      [T(6), 180, -180, 1.05], [T(7), -200, -60, 1.6], [T(8), 60, -80, 1.6], [T(9), 240, -200, 1.2], [T(10), -200, -60, 1.55], [T(11), 0, -70, 1.6], [T(12), -200, -60, 1.7], [T(13), 0, -70, 1.75],
      [T(14), 220, -200, 1.15], [T(15), -60, -70, 1.5], [hit, -120, -60, 1.3], [T(16), -200, 60, 0.95], [T(16) + 3, -200, 200, 0.9]],
    over(t) { cineFlash(t, hit); cineWash('120,30,10', 0.25 * ramp(t, T(13), T(14), 999, 1000), 'multiply'); cineVignette(0.4 * ramp(t, T(4), T(5), 999, 1000)); cineBlack(ramp(t, T(16) + 1.4, T(16) + 2.6, 99, 100)); },
    draw(t) {
      camKeys(this.cam, t);
      stLavafall(-620, t); stLavafall(620, t);
      // the cavern wall slides apart: behind it, the Furnace, rebuilt and burning
      if (t > open) { const k = clamp((t - open) / 1.6, 0, 1); furnace(420, 0, 0.85, 0.4 + k * 0.6, t); }
      ctx.save(); ctx.fillStyle = '#2a1616'; ctx.strokeStyle = INK; ctx.lineWidth = 5; const sl = clamp((t - open) / 1.6, 0, 1) * 330;
      ctx.fillRect(250 - sl, -520, 170, 520); ctx.strokeRect(250 - sl, -520, 170, 520); ctx.fillRect(420 + sl, -520, 170, 520); ctx.strokeRect(420 + sl, -520, 170, 520); ctx.restore();
      if (once('open', open)) { SFX.slam(1); STORY.shake = 8; }
      bossProp2('golem', 760, 220, { broke: true, hp: 0.3, clipY: 0, who: 'golem' });
      stTicketDrop(200, -200, 1.6, -130);
      // Gilt on a gantry by the Furnace's mouth, then Cinder walks over to him
      if (t > T(2) - 0.6) { ctx.save(); ctx.fillStyle = '#3a3448'; ctx.strokeStyle = INK; ctx.lineWidth = 4; ctx.fillRect(110, -120, 220, 16); ctx.strokeRect(110, -120, 220, 16); ctx.restore(); gilt(230, -120, { face: -1, pose: t > T(6) && t < T(7) ? 'spread' : t > T(14) && t < T(15) ? 'point' : 'stand' }); }
      const cx = t < cross ? -380 : ease(-380, 60, cross, cross + 1.6, t);
      // the ledge under Rusty: Cinder's punch breaks it, and Rusty drops into the lava channel below
      const broken = t > hit;
      ctx.save(); ctx.fillStyle = '#3a2620'; ctx.strokeStyle = INK; ctx.lineWidth = 4;
      if (!broken) { ctx.fillRect(-320, -6, 220, 30); ctx.strokeRect(-320, -6, 220, 30); }
      else for (let i = 0; i < 4; i++) { const k = t - hit; ctx.fillRect(-320 + i * 55, -6 + k * k * 900, 50, 26); ctx.strokeRect(-320 + i * 55, -6 + k * k * 900, 50, 26); }
      ctx.restore();
      const ry = t < fall ? 0 : (t - fall) * (t - fall) * 1400;
      rusty(-200, ry, t > fall ? 'shock' : t > T(4) && t < T(6) ? 'shock' : t > T(12) && t < T(14) ? 'sad' : t > T(2) && t < T(4) ? 'point' : 'stand', { face: t > cross && t < T(15) ? 1 : 1, rot: t > fall ? (t - fall) * 2 : 0 });
      cinder(t > T(15) - 0.6 && t < hit + 0.4 ? -110 : cx, 0, { stance: t > T(15) - 0.6 && t < hit + 0.4 ? 'guard' : t > T(13) ? 'sad' : t > cross + 1.6 ? 'arms' : 'stand', face: t > T(15) - 0.6 && t < hit + 0.4 ? -1 : t > cross && t < cross + 1.6 ? 1 : -1, punch: t > hit - 0.2 && t < hit + 0.3 ? 1 : 0, flame: t > T(15) ? 1.4 : 0.5 });
      stLava(-700, 700, t);
      if (once('hit', hit)) { SFX.flamestomp(); STORY.shake = 16; sparks(-200, 0, 26, -Math.PI / 2, 2.6, 520, '#ff8a2e'); }
      if (once('fall', fall + 0.6)) SFX.fall && SFX.fall();
      emote('rusty', '!', T(4), T(5) + 0.6); emote('cinder', 'dots', T(13) - 0.4, T(14));
    } };
};
// out of the Furnace: alone, outside, in the rain
STORIES.act2end = () => {
  const L = seq(3.6, [
    ['rusty', '…', 1.2],
    ['rusty', 'Penny lied. Gramps lied. Cinder…', 1],
    ['rusty', 'And I sent away the only one who never did.', 1.8],
    ['nutsy', '…Rusty? Rusty, is that you? I can see your signal. Over?'],
    ['nutsy', 'Rusty, please say something. …Over?', 1.4],
    ['rusty', '…Nutsy.'],
  ]);
  const T = i => L[i][0];
  return { theme: 'magma', len: L.end + 5.4, title: [L.end + 1.2, 'Rusty Underneath', 'Alone, at the bottom of everything.', 'END OF ACT TWO'], lines: L,
    cam: [[0, 0, -300, 0.75], [3.2, -40, -40, 1.3], [T(2), -60, -40, 1.6], [T(3), -40, -40, 1.45], [L.end + 2, -40, -80, 1.1]],
    over(t) { cineBlack(1 - t / 2); cineWash('40,40,80', 0.4, 'multiply'); cineVignette(0.6); },
    draw(t) {
      camKeys(this.cam, t); sceneRain(4);
      stLava(400, 900, t);
      // he drags himself out of a vent in the rock, scorched, and sits in the rain
      rusty(t < 2.6 ? ease(260, -40, 0.4, 2.6, t) : -40, t < 2.6 ? ease(60, 0, 0.4, 2.6, t) : 0, t < 2.6 ? 'kneel' : 'slump', { face: -1 });
      if (Math.random() < 0.05) steam(250, -10, 1, 0, -60);   // (from the vent he climbed out of)
      // the radio on his wrist crackles
      if (t > T(3) - 0.4 && t < L.end && Math.sin(t * 18) > 0) { ctx.fillStyle = '#7ff6ff'; ctx.beginPath(); ctx.arc(-70, -60, 4, 0, TAU); ctx.fill(); }
      if (once('crackle', T(3) - 0.4)) SFX.crackle && SFX.crackle();
      emote('rusty', 'dots', T(0), T(0) + 1.4);
    } };
};

/* ---------------- the escape from the Furnace ----------------
   A level of its own, played straight after "out12": out of the Furnace's channel, over lava, up two shafts with the
   lava rising behind you, a rolling chunk of basalt, crumbling girders, and out. Its end plays "act2end" and takes you
   back to town (no end screen). If you quit it, the next level you start sends you back here first. */
const SIGN2 = (k, t) => k + '|' + (t || k);
const ESCAPE = { id: 'mox', name: 'Out of the Furnace', theme: 'magma', zone: 11, n: 6, i: -1, saga: 'escape',
  tip: 'Cinder knocked you into the Furnace. Climb out before the lava does.',
  build: () => {
    const b = new RustyPants.Builder(), P = RustyPants.pieces; b.theme = 'magma';
    b.spawn(120); b.flat(420).sign(-200, -210, SIGN2('The Furnace is waking up. Up and out, before it swallows you whole.'));
    b.molten(200, 0); b.flat(220, { g: 2 }); b.molten(260, -40); b.flat(240, { g: 3 });
    P.lavaShaft(b, 640);
    b.flat(240).sign(-120, -210, SIGN2('The bridge is going. Do not stop.'));
    b.crumble(40, -20, 150).crumble(250, -60, 150).crumble(460, -30, 150); b.molten(660, 0); b.flat(260, { g: 3 });
    P.boulderRun(b);
    b.flat(200); b.molten(240, -60); b.flat(220, { g: 2 });
    P.lavaShaft(b, 900);
    b.flat(300, { g: 4 }).door(200); b.flat(400);
    return b.finish();
  } };
function startEscape() { startLevel(ESCAPE); hint('Out of the Furnace. Climb, before the lava does!', 3); }
// the boss's chapter ending: Molten Core's ("out12") goes straight into the escape (js/ui.js asks)
function sagaOutro(id, then) {
  if (id === 'out12' && !SAVE.seen.act2end) return startEscape();
  then();
}
// what the story gives you: after Cinder's lesson in Witchwood, Kung Fu (and a place in your hands, if there is room)
function sagaGrants() {
  if (!SAVE.seen.lesson || SAVE.guns.kungfu) return;
  SAVE.guns.kungfu = true;
  if (Array.isArray(SAVE.loadout) && SAVE.loadout.length < LOAD_MAX && !SAVE.loadout.includes('kungfu')) SAVE.loadout.push('kungfu');
  saveGame();
  setTimeout(() => hint(IN.touchMode ? 'Cinder taught you Kung Fu! Switch to it with ⇄; in the air, DOWN + attack is a diving kick.' : 'Cinder taught you Kung Fu! Press ] for it (or pick it at your locker); in the air, DOWN + attack is a diving kick.', 6), 1400);
}
// a quit escape comes first: start any later level and you are back in the Furnace
const _sagaBefore2 = sagaBefore;
sagaBefore = function (lv, go) {
  sagaGrants();
  if (lv !== ESCAPE && lv.zone >= 12 && SAVE.seen.out12 && !SAVE.seen.act2end && !lv.custom && !lv.daily) { startEscape(); return true; }
  return _sagaBefore2(lv, go);
};
// out of it: no end screen, the end of act two, then town
const _sagaOpenEnd = openEnd;
openEnd = function () {
  if (G.level === ESCAPE) { G.mode = 'menu'; playStory('act2end', () => backToHub(ZONES[11].door)); return; }
  return _sagaOpenEnd.apply(this, arguments);
};

/* ---------------- the theater ---------------- */
(() => {
  const name = { ch7: ['Not You', 'Chapter 7 begins'], out7: ['Just Us Now', 'After Admiral Kraken'], ch8: ['Something Hungry', 'Chapter 8 begins'], epilogue: ['What It Could Not Destroy', 'After the Storm Baron'],
    ch9: ['You Have Helped Enough', 'Chapter 9 begins'], out9: ['Love, R.', 'After the Drill Sergeant'], ch10: ['Long Memories', 'Chapter 10 begins'], out10: ['Starting to Bug Me', 'After Nocturna'],
    ch11: ['A Knight’s Word', 'Chapter 11 begins'], out11: ['A Friend’s Word', 'After Sir Rustalot'], ch12: ['He Would Have Liked It', 'Chapter 12 begins'], out12: ['Agent C', 'After Magmaw'] };
  for (const s of THEATER) if (name[s.id]) { s.name = name[s.id][0]; s.sub = name[s.id][1]; }
  const after = (id, add) => { const i = THEATER.findIndex(s => s.id === id); if (i >= 0) THEATER.splice(i + 1, 0, add); };
  after('ch9', { id: 'penny2', name: 'On the House', sub: 'At the mine entrance' });
  after('ch10', { id: 'lesson', name: 'Scrap Bends', sub: 'Past midnight in Witchwood' });
  after('out12', { id: 'act2end', name: 'Rusty Underneath', sub: 'The end of act two' });
})();
Object.assign(SAGA_BEFORE, { dm3: 'penny2', wf3: 'lesson' });

/* ---------------- the intercom, act two ---------------- */
COMMS.push(
  { id: 'hb1', lv: 'hb1', start: 2, when: () => met(), lines: () => [['cinder', 'No Nutsy on the radio today, huh.'], ['rusty', 'Good. Quieter.'], ['cinder', '…Sure.']] },
  { id: 'hb2', lv: 'hb2', start: 4, when: () => !!SAVE.seen.finale, lines: () => [['penny', 'Kid? It is Penny. Please do not hang up—'], ['rusty', '*click*']] },
  { id: 'sk1', lv: 'sk1', start: 2, when: () => met(), lines: () => [['cinder', 'Sky Isles. Mind the edges, kid. It is a long way down.'], ['rusty', 'Everything is a long way down lately.']] },
  { id: 'sk4', lv: 'sk4', x: 1800, when: () => met(), lines: () => [['cinder', 'Gramps is close. Whatever he says when we find him… hear him out.'], ['rusty', 'Why do you care?'], ['cinder', 'Because I never got to hear mine out.']] },
  { id: 'dm1', lv: 'dm1', start: 2, when: () => !!SAVE.seen.epilogue, lines: () => [['gramps', 'Kid… it is Gramps. You do not have to answer. I will just give you tips.'], ['rusty', '…'], ['gramps', 'Mind the low beams. And the minecarts lean into the jumps.']] },
  { id: 'dm4', lv: 'dm4', x: 2000, when: () => !!SAVE.seen.epilogue, lines: () => [['gramps', 'I am proud of you, kid. I never said that enough either.'], ['rusty', '…Thanks, Gramps.']] },
  { id: 'wf1', lv: 'wf1', start: 2, when: () => met(), lines: () => [['cinder', 'Witchwood. If a mushroom winks at you, do not wink back.'], ['rusty', 'Is that a dojo lesson?'], ['cinder', 'That is just good advice.']] },
  { id: 'cr2', lv: 'cr2', start: 3, when: () => met(), lines: () => [['cinder', 'Rusty. If you ever had to choose between a friend and… family. What would you do?'], ['rusty', 'Is this a riddle?'], ['cinder', '…Forget I asked.']] },
  { id: 'mo1', lv: 'mo1', start: 2, when: () => met() && !SAVE.seen.out12, lines: () => [['cinder', 'Almost there, Rusty.'], ['cinder', '…Almost there.']] },
  { id: 'mox1', lv: 'mox', start: 2, lines: () => [['static', '…'], ['rusty', 'Nobody. There is nobody left on the radio.']] },
  { id: 'mox2', lv: 'mox', x: 3600, lines: () => [['nutsy', '…Rus…y? …your sig… …ver?'], ['rusty', 'Nutsy?! Nutsy, can you hear me?'], ['static', '…']] },
);

/* ---------------- the stall, under new management ----------------
   From the summit (act one's end) until Penny makes it right, Chrome minds her stall: buying anything plays one of his
   scenes instead of hers. */
const pennyGone = () => !!SAVE.seen.finale && !SAVE.seen.out14;
const CHROME_SHOP = {
  up: [['chrome', 'Under new management. I have no idea how to install this.'], ['rusty', 'You just bolt it on.'], ['chrome', 'Bolt. Of course. I knew that.']],
  gun: [['chrome', 'One weapon. Please do not point it at the manager.'], ['rusty', 'You are the manager?'], ['chrome', 'Interim. Very interim.']],
  pants: [['chrome', 'New trousers. They fit, I think. I used to have people for fitting.'], ['rusty', 'They are on backwards.'], ['chrome', 'Fashion.']],
  poor: [['chrome', 'You cannot afford that. I know the feeling. I used to own a company.'], ['rusty', 'What happened?'], ['chrome', 'A pair of pants happened.']],
  tune: [['chrome', 'A tune-up. I hit it with a wrench. It seems happier.'], ['rusty', 'Is that how tune-ups work?'], ['chrome', 'It is now.']],
};
STORIES.chromeShop = () => {
  const m = MARKET || {}, kind = m.poor ? 'poor' : m.tune ? 'tune' : m.cat === 'gun' ? 'gun' : m.cat === 'pants' || m.cat === 'look' ? 'pants' : 'up';
  const L = seq(0.4, CHROME_SHOP[kind]);
  return { theme: 'yard', len: L.end + 1, noSeen: true, lines: L,
    draw(t) {
      stageCam(60, -60, 1.1);
      mkStall(120); mkCounter(120);
      ctx.save(); ctx.translate(120, -330); ctx.rotate(-0.06); ctx.fillStyle = '#fff1b8'; ctx.strokeStyle = INK; ctx.lineWidth = 4; roundRect(ctx, -150, -22, 300, 44, 8); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#c8302a'; ctx.font = '400 22px "Lilita One", sans-serif'; ctx.textAlign = 'center'; ctx.fillText('UNDER NEW MANAGEMENT', 0, 8); ctx.textAlign = 'left'; ctx.restore();
      bossProp('ceo', 150, 0, { cy: -200 + Math.sin(t * 2) * 6, who: 'chrome' });
      rusty(-240, 0, 'stand', { face: 1 });
      if (once('clank', 1.2)) SFX.clang && SFX.clang();
    } };
};
const _sagaMarket = playMarket;
playMarket = function (id, m, done) {
  if (!pennyGone()) return _sagaMarket(id, m, done);
  MARKET = Object.assign({}, m, { poor: id === 'poor' }); try { playStory('chromeShop', done); } finally { MARKET = null; }
};
