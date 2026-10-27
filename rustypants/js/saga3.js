/* rusty.pants: the saga, act three: "Pants and All" (chapters 13 to 18), and the end.
   Every js/ file is a plain script sharing one top-level scope; index.html loads this one after js/saga2.js.

   Nutsy, who can not swim, swims down the storm drains to find Rusty (following the bug's signal, with Penny's help),
   and they make up. Penny makes it right: she turns the bugs around and hears Gilt's plan (every old bot in the land
   invited to the Greatest Show on Scrap, its big top built on the Furnace), and her stall opens again. Rusty and
   Gramps make peace. The Count tells Rex's story: an old showbot who only wanted an audience, now paid by Gilt. At
   the show the floor opens onto the Furnace; Cinder, who has found out there is no master to rebuild, holds its door
   while everyone gets out, and Rusty goes back for him. Gilt runs for it on his gold train (THE LAST TRAIN, a cart
   chase of its own) to Dustbowl Gulch, where his hired gun waits. Cinder fights at Rusty's side. Cornered, Gilt's
   plating cracks: under it is the little bot from Gramps's memory, the first one the Furnace took. It made him shiny
   and took his heart-coil, and that heart-coil is the one ticking in Rusty. Everybody is a little rusty underneath. */
"use strict";

// a crowd of old bots in their seats (rows of them, bobbing; for the show)
function oldCrowd(x0, x1, y, t, n) {
  const r = srnd(Math.round(x0)), cols = ['#a8643a', '#7f9a78', '#c9c3cf', '#6a6478', '#e07a35', '#5a7aa8'];
  for (let i = 0; i < n; i++) {
    const x = x0 + (i + 0.5) * (x1 - x0) / n + (r() - 0.5) * 20, b = Math.abs(Math.sin(t * 3 + i)) * 4;
    ctx.save(); ctx.translate(x, y - b); ctx.scale(0.9, 0.9); ctx.strokeStyle = INK; ctx.lineWidth = 3;
    ctx.fillStyle = cols[i % cols.length]; roundRect(ctx, -14, -30, 28, 26, 6); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#c9c3cf'; roundRect(ctx, -11, -50, 22, 18, 5); ctx.fill(); ctx.stroke();
    ctx.fillStyle = INK; ctx.beginPath(); ctx.arc(-4, -42, 2, 0, TAU); ctx.arc(5, -42, 2, 0, TAU); ctx.fill();
    ctx.restore();
  }
}
function sheriffProp(x, y, o) {
  o = o || {};
  const f = Object.assign({ k: 'sheriff', x, y, ax: x, ay: y, face: -1, flash: 0, t: STORY.t, st: 'idle', tt: 0, hp: 1, max: 1, aim: Math.PI, star: 1 }, o);
  // (the fight's world as the drawing expects it: no dynamite about; and whatever happens, put the canvas back)
  ctx.save(); try { drawSheriff(ctx, f, STORY.t, { P: STORY.pos.rusty || { x: x - 400, y }, junk: [], boss: f }); } catch (e) { /* a pose it does not know: skip */ } ctx.restore();
  STORY.pos[o.who || 'sheriff'] = { x, y: y - 240 };
}
// Gilt with his plating breaking away (k 0..1): gold halves drop off and the little old bot stands where he was
function giltBreaks(x, y, k, t) {
  if (k < 0.5) { gilt(x, y, { face: -1, peel: Math.min(1, k * 2), pose: 'stand' }); return; }
  const u = clamp((k - 0.5) * 2, 0, 1);
  ctx.save(); ctx.strokeStyle = INK; ctx.lineWidth = 4;
  for (const [s, rot] of [[-1, -0.6], [1, 0.7]]) {   // the two halves of the shell, falling
    ctx.save(); ctx.translate(x + s * (20 + u * 90), y - 140 + u * u * 140); ctx.rotate(rot * u);
    const gr = ctx.createLinearGradient(-30, -60, 30, 60); gr.addColorStop(0, '#fff2b0'); gr.addColorStop(1, '#a8741a');
    ctx.fillStyle = gr; ctx.beginPath(); ctx.ellipse(0, 0, 32, 70, 0, s < 0 ? Math.PI / 2 : -Math.PI / 2, s < 0 ? Math.PI * 1.5 : Math.PI / 2); ctx.closePath(); ctx.fill(); ctx.stroke(); ctx.restore();
  }
  ctx.restore();
  oldbot(x, y, {});
  STORY.pos.gilt = { x, y: y - 120 };
}
// Gilt's gold train: an engine and two cars, smoke from the stack (for the chase and the station)
function drawGiltTrain(g, x, y, t, moving) {
  g.save(); g.translate(x, y); g.strokeStyle = INK; g.lineWidth = 5; g.lineJoin = 'round';
  const gold = (y0, y1) => { const gr = g.createLinearGradient(0, y0, 0, y1); gr.addColorStop(0, '#fff2b0'); gr.addColorStop(0.5, '#e8b030'); gr.addColorStop(1, '#8a5a10'); return gr; };
  for (const cx of [-520, -280]) { g.fillStyle = '#1e1b26'; roundRect(g, cx - 100, -150, 200, 120, 12); g.fill(); g.stroke(); g.fillStyle = '#ffd23f'; for (let i = 0; i < 3; i++) { g.fillRect(cx - 80 + i * 60, -128, 40, 30); g.strokeRect(cx - 80 + i * 60, -128, 40, 30); } }
  g.fillStyle = gold(-200, -30); g.beginPath(); g.moveTo(-160, -30); g.lineTo(-160, -170); g.lineTo(-60, -170); g.lineTo(-60, -120); g.lineTo(120, -120); g.quadraticCurveTo(170, -110, 170, -30); g.closePath(); g.fill(); g.stroke();
  g.fillStyle = '#1e1b26'; g.fillRect(40, -200, 34, 80); g.strokeRect(40, -200, 34, 80); g.fillRect(-150, -160, 80, 40); g.strokeRect(-150, -160, 80, 40);
  g.fillStyle = '#ff2a3a'; g.beginPath(); g.arc(160, -70, 9, 0, TAU); g.fill(); g.stroke();
  const spin = moving ? t * 12 : 0;
  for (const wx of [-520, -400, -280, -120, 0, 110]) { g.save(); g.translate(wx + (wx > -200 ? 0 : 0), -20); g.rotate(spin); g.fillStyle = '#3a3448'; g.beginPath(); g.arc(0, 0, 24, 0, TAU); g.fill(); g.stroke(); g.strokeStyle = '#ffd23f'; g.lineWidth = 3; g.beginPath(); g.moveTo(-18, 0); g.lineTo(18, 0); g.moveTo(0, -18); g.lineTo(0, 18); g.stroke(); g.restore(); }
  g.restore();
}

/* ---------------- act three ---------------- */
STORIES.ch13 = () => {
  const L = seq(3.6, [
    ['nutsy', 'Found you. Over. …Sorry. Habit.'],
    ['rusty', 'Nutsy? How did you get all the way down here?'],
    ['nutsy', 'The storm drains. I swam. I can not swim, Rusty. I swam anyway.'],
    ['rusty', 'Nutsy… I am sorry. For the docks. For all of it.'],
    ['nutsy', 'I know. Your face is doing the sorry thing.'],
    ['nutsy', 'You always came to get me. So this time, I came to get you.', 1.4],
    ['rusty', 'Cinder was working for Gilt. The whole time.'],
    ['nutsy', 'I never liked his hair.', 1.2],
    ['idol', 'VISITORS. I REMEMBER VISITORS. THEY NEVER REMEMBER ME.'],
    ['rusty', 'We will remember you. Promise.'],
    ['idol', 'THEN REMEMBER THIS: CROSS, CIRCLE, TRIANGLE… OR THE ROOF COMES DOWN!'],
  ]);
  const T = i => L[i][0], hug = T(5) + 0.6, wake = T(8) - 1;
  return { theme: 'temple', len: L.end + 4.4, title: [L.end + 0.6, 'The Sunken Temple', 'Flooded halls, glowing runes, and a face in the wall that remembers', 'CHAPTER 13'], lines: L,
    cam: [[0, -100, -100, 0.9], [3.2, -160, -50, 1.4], [T(2), -100, -50, 1.5], [T(3), -180, -40, 1.6], [hug, -140, -50, 1.7], [T(6), -160, -50, 1.45], [wake, 160, -240, 0.85], [L.end, 160, -200, 0.9]],
    over(t) { cineBlack(1 - t / 1.6); cineCaption('The Sunken Temple.', ramp(t, 0.5, 1, 3, 3.5)); },
    draw(t) {
      camKeys(this.cam, t);
      stPillar(-640, 560, t); stPillar(690, 600, t);
      if (t > wake) bossProp2('idol', 420, 0, { st: 'wait', dy: -290, jaw: t > T(8) && t < T(9) ? 0.6 + Math.sin(t * 14) * 0.3 : t > T(10) ? 0.8 : 0, who: 'idol' });
      // Nutsy comes paddling up out of the water, dripping, and they hug
      const nx = t < 3 ? ease(400, -60, 0.4, 3, t) : t < hug ? -60 : -120;
      nutsy(nx, t < 3 ? -Math.abs(Math.sin(t * 8)) * 10 : 0, { face: -1 });
      if (t < 4 && Math.random() < 0.4) puff(nx + rand(-10, 10), -30, { vx: rand(-30, 30), vy: 60, g: 600, life: 0.5, r: 2, col: '#9ad6f0' });
      rusty(-220, 0, t < T(1) ? 'sad' : t > hug && t < T(6) ? 'hug' : t > wake && t < wake + 1.4 ? 'shock' : 'stand', { face: 1 });
      emote('nutsy', 'heart', hug, T(6)); emote('rusty', 'heart', hug + 0.3, T(6));
      if (once('rumble', wake)) { SFX.slam(0.6); STORY.shake = 8; }
      stWater(t);
    } };
};
STORIES.out13 = () => {
  const L = seq(0.4, [
    ['idol', 'CORRECT. AT LAST… SOMEONE LISTENED.'],
    ['rusty', 'Nutsy, how did you even find me?'],
    ['nutsy', 'Your signal. The bug in your pants. Penny showed me how to follow it.'],
    ['rusty', 'Penny?'],
    ['nutsy', 'She has been looking for you for days. She is waiting in Blossom Gardens.'],
    ['rusty', "And a soggy ticket: 'Stop and smell the flowers! Love, R.'"],
  ]);
  const T = i => L[i][0];
  return { theme: 'temple', len: L.end + 4.4, title: [L.end + 0.6, 'The Sunken Temple cleared!', 'Next stop: Blossom Gardens', 'CHAPTER 13 COMPLETE'], lines: L,
    cam: [[0, 200, -160, 0.95], [T(1), -160, -50, 1.4], [T(3), -200, -50, 1.55], [L.end, -120, -80, 1.05]],
    draw(t) {
      camKeys(this.cam, t);
      stPillar(-640, 560, t); stPillar(690, 600, t);
      bossProp2('idol', 420, 0, { st: 'answer', got: 3, dy: -290, jaw: ease(0, 1, 1.4, 2.2, t), who: 'idol' });
      stTicketDrop(420, -180, 2.6, -130);
      nutsy(-60, 0, { face: -1 }); rusty(-220, 0, t > T(3) && t < T(4) ? 'shock' : 'stand', { face: 1 });
      emote('rusty', '?', T(3), T(4)); stWater(t);
    } };
};
STORIES.ch14 = () => {
  const L = seq(0.6, [
    ['penny', 'Kid. You came.'],
    ['rusty', 'Nutsy says you helped him find me.'],
    ['penny', 'It was the least I could do. Literally the least. I owe you a lot more than that.'],
    ['rusty', 'Why should I trust you now?'],
    ['penny', 'You should not. But every one of those bugs talks back to Megacorp. And I can listen in.', 1.2],
    ['bee', 'BZZT! Megacorp Pollination Unit! The big show needs a thousand bouquets, so BUZZ OFF!'],
  ]);
  const T = i => L[i][0], fly = T(5) - 1.2;
  return { theme: 'blossom', len: L.end + 4, title: [L.end + 0.2, 'Blossom Gardens', 'Cherry trees, gusts of petals, and a very busy queen', 'CHAPTER 14'], lines: L,
    cam: [[0, 60, -60, 1.2], [T(1), -140, -50, 1.45], [T(2), 100, -60, 1.5], [T(3), -160, -50, 1.55], [T(4), 100, -60, 1.6], [fly, 200, -200, 0.9]],
    draw(t) {
      camKeys(this.cam, t);
      stCherry(-470, 1, t); stCherry(560, 1.2, t); stPetals(0.35);
      if (t > fly) bossProp2('bee', ease(1200, 380, fly, fly + 1.2, t), 0, { st: 'fly', dy: ease(-560, -330, fly, fly + 1.2, t), flower: 600, who: 'bee' });
      penny(120, 0, { face: -1, look: t > T(3) ? -2 : 0 });
      nutsy(-60, 0, { face: 1 });
      rusty(-220, 0, t > T(3) && t < T(4) ? 'point' : 'stand', { face: 1 });
      emote('penny', 'dots', T(2) + 1.2, T(3));
    } };
};
// Penny makes it right
STORIES.out14 = () => {
  const L = seq(0.4, [
    ['bee', 'Bzz… on… break…'],
    ['penny', 'Got it. Gilt’s whole plan, straight off the bug.', 0.4],
    ['penny', 'The Greatest Show on Scrap. Every old bot in the land, invited. Free seats.'],
    ['penny', 'And the big top is built right on top of the Furnace.', 0.8],
    ['nutsy', 'So the whole audience…'],
    ['penny', 'Goes in. All at once.', 1],
    ['rusty', '…Thank you, Penny.'],
    ['penny', 'Do not thank me. Pay m— no. No. This one is free.'],
    ['penny', 'And the stall is open again, if you want it. Chrome has been doing the books. Badly.'],
  ]);
  const T = i => L[i][0];
  return { theme: 'blossom', len: L.end + 4.4, title: [L.end + 0.6, 'Blossom Gardens cleared!', 'Penny is back. Next stop: The Abyss', 'CHAPTER 14 COMPLETE'], lines: L,
    cam: [[0, 200, -80, 1], [T(1), 100, -80, 1.45], [T(3), 100, -80, 1.6], [T(4), -60, -60, 1.5], [T(6), -140, -50, 1.5], [T(7), 100, -70, 1.55], [L.end, 0, -80, 1.05]],
    draw(t) {
      camKeys(this.cam, t);
      stCherry(-470, 1, t); stPetals(0.35);
      bossProp2('bee', 420, 0, { st: 'stuck', dy: -70, flower: 600, pods: [0, 0, 0], who: 'bee' });
      // Penny's set: a little antenna dish on a box, crackling
      ctx.save(); ctx.strokeStyle = INK; ctx.lineWidth = 3; ctx.fillStyle = '#3a3448'; roundRect(ctx, 150, -40, 50, 40, 6); ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(175, -40); ctx.lineTo(175, -80); ctx.stroke(); ctx.fillStyle = '#c9c3cf'; ctx.beginPath(); ctx.ellipse(175, -86, 22, 9, -0.3, 0, TAU); ctx.fill(); ctx.stroke();
      if (Math.sin(t * 9) > 0.3) { ctx.fillStyle = '#ff3a3a'; ctx.beginPath(); ctx.arc(190, -30, 4, 0, TAU); ctx.fill(); } ctx.restore();
      penny(100, 0, { face: -1 });
      nutsy(-60, 0, { face: 1 });
      rusty(-220, 0, t > T(6) ? 'stand' : 'stand', { face: 1 });
      emote('nutsy', '!', T(4), T(5)); emote('rusty', 'heart', T(6) + 0.4, T(7));
    } };
};
STORIES.ch15 = () => {
  const L = seq(0.6, [
    ['gramps', 'The Furnace’s old cooling pipes run all the way down here. Follow them, and we find the way into the show.'],
    ['rusty', 'Gramps.'],
    ['gramps', 'Kid?'],
    ['rusty', 'You should have told me. But you did tell me, in the end. That counts.'],
    ['gramps', '…It counts?'],
    ['rusty', 'It counts.', 1.4],
    ['angler', 'Glub glub. Come closer, little snacks. Closer to the pretty light…'],
    ['nutsy', 'Rusty. That light has TEETH.'],
  ]);
  const T = i => L[i][0], hug = T(5) + 0.4, glow = T(6) - 1.4;
  return { theme: 'abyss', len: L.end + 4, title: [L.end + 0.2, 'The Abyss', 'The bottom of the sea, where the light is all alive', 'CHAPTER 15'], lines: L,
    cam: [[0, -100, -60, 1.1], [T(1), -260, -50, 1.45], [T(3), -300, -50, 1.6], [hug, -300, -50, 1.7], [glow, 200, -160, 0.9], [L.end, 100, -120, 0.95]],
    draw(t) {
      camKeys(this.cam, t);
      stKelp(-560, 380, t); stKelp(-440, 260, t); stKelp(560, 420, t); stKelp(660, 300, t);
      const lx = 480 + Math.sin(t) * 20, ly = -260;
      if (t > glow) { bossProp2('angler', 560, 0, { st: 'swim', dy: -220, who: 'angler' }); stGlow(lx, ly, 90, '170,240,255', 0.7); }
      gramps(-380, 0, { face: 1 });
      nutsy(-60, 0, { face: 1 });
      rusty(-230, 0, t > hug && t < glow ? 'hug' : 'stand', { face: t < glow ? -1 : 1 });
      emote('gramps', 'heart', hug, glow); emote('rusty', 'heart', hug + 0.3, glow);
      stDark(t > glow ? lx : -200, t > glow ? ly : -100, 700, 0.5);
    } };
};
STORIES.out15 = () => {
  const L = seq(0.4, [
    ['angler', 'Glub… lights… out…'],
    ['chrome', 'I have assembled the team. Mostly by asking nicely.'],
    ['nutsy', "Ticket number seven, all soggy. 'Come for dinner! Love, R.' The address says Hollow Manor."],
    ['rusty', 'All of us, together this time.'],
  ]);
  const T = i => L[i][0];
  return { theme: 'abyss', len: L.end + 4.4, title: [L.end + 0.6, 'The Abyss cleared!', 'Next stop: Hollow Manor', 'CHAPTER 15 COMPLETE'], lines: L,
    cam: [[0, 200, -100, 1], [T(1), -300, -120, 1.2], [T(3), -200, -60, 1.25]],
    draw(t) {
      camKeys(this.cam, t);
      stKelp(-560, 380, t); stKelp(560, 420, t);
      bossProp2('angler', 480, 0, { st: 'dazzle', dy: -200 + Math.sin(t * 1.2) * 8, who: 'angler' });
      stTicketDrop(370, -190, 2.2, -130);
      bossProp('ceo', -600, 0, { cy: ease(-800, -260, T(1) - 1.2, T(1), t) + Math.sin(t * 2) * 8, who: 'chrome' });
      penny(-430, 0, { face: 1 }); gramps(-300, 0, { face: 1 }); nutsy(-60, 0, { face: 1 }); rusty(-180, 0, t > T(3) ? 'cheer' : 'stand', { face: 1 });
    } };
};
STORIES.ch16 = () => {
  const L = seq(0.6, [
    ['nutsy', 'Rusty… the candles just lit themselves.'],
    ['rusty', 'Hello? We got a dinner invitation?'],
    ['ghost', 'Welcome, welcome! Count Flicker, your host. Dinner is served… FOREVER!'],
    ['nutsy', 'Is forever a long time? It sounds like a long time.'],
  ]);
  const T = i => L[i][0], come = T(2) - 1;
  return { theme: 'manor', len: L.end + 4, title: [L.end + 0.2, 'Hollow Manor', 'Creaking stairs, candles that light themselves, and a host who never left', 'CHAPTER 16'], lines: L,
    cam: [[0, -100, -60, 1.2], [come, 200, -160, 0.95], [T(3), -160, -60, 1.45]],
    draw(t) {
      camKeys(this.cam, t);
      stPortrait(130, -400, t);
      stCandle(-560, ease(0, 1, 0.5, 1.1, t), t); stCandle(-20, ease(0, 1, 1.1, 1.7, t), t); stCandle(580, ease(0, 1, 1.7, 2.3, t), t);
      bossProp2('ghost', 430, 0, { solid: ease(-0.28, 0.85, come, come + 1, t), st: 'drift', dy: -260, who: 'ghost' });
      penny(-560, 0, { face: 1 }); gramps(-420, 0, { face: 1 }); nutsy(-80, 0, { face: 1 }); rusty(-240, 0, 'stand', { face: 1 });
    } };
};
STORIES.out16 = () => {
  const L = seq(0.4, [
    ['ghost', "Oooh… I am all… flickered out…"],
    ['ghost', 'Rex and I put on the best shows in the land, once. Megacorp Entertainment. Forty years ago.'],
    ['ghost', 'Then the Board closed us down. Rex never stopped. He just kept… sending… tickets.'],
    ['rusty', 'So R is Rex. And Gilt is paying for his show.'],
    ['ghost', 'Poor Rex. He only ever wanted an audience.', 1],
    ['nutsy', "Ticket eight, the last one. 'TONIGHT: The Greatest Show on Scrap! Starring… RUSTY!'"],
    ['penny', 'It is a trap.'],
    ['rusty', 'Obviously. We are going anyway.'],
  ]);
  const T = i => L[i][0];
  return { theme: 'manor', len: L.end + 4.6, title: [L.end + 0.8, 'Hollow Manor cleared!', 'Next stop: the Carnival of Gears', 'CHAPTER 16 COMPLETE'], lines: L,
    cam: [[0, 300, -160, 1.05], [T(1), 300, -160, 1.3], [T(3), -200, -60, 1.45], [T(5), -60, -60, 1.35], [T(7), -200, -60, 1.5]],
    draw(t) {
      camKeys(this.cam, t);
      stPortrait(130, -400, t); stCandle(-560, 0, t); stCandle(-20, 0, t); stCandle(580, 0, t);
      bossProp2('ghost', 440, 0, { solid: 0.3, dy: -170, who: 'ghost' });
      stTicketDrop(440, -220, T(5) - 1, -130, 1.25);
      penny(-560, 0, { face: 1 }); gramps(-420, 0, { face: 1 }); nutsy(-80, 0, { face: 1 }); rusty(-240, 0, t > T(7) ? 'point' : 'stand', { face: 1 });
    } };
};
STORIES.ch17 = () => {
  const L = seq(3.4, [
    ['rex', 'LADIES, GENTLEBOTS AND SQUIRRELS! Ringmaster Rex, at your service!'],
    ['rex', 'Forty years, and at last, a full house! The Chairman bought every single seat!'],
    ['rusty', 'Rex! Your big top is built on top of the Furnace!'],
    ['rex', '…The what?', 0.8],
    ['rex', 'Nonsense! Nonsense. The show must go on! Bring on the star!'],
  ]);
  const T = i => L[i][0];
  return { theme: 'carnival', len: L.end + 4, title: [L.end + 0.2, 'Carnival of Gears', 'Rides, games, balloons, and the greatest show on scrap', 'CHAPTER 17'], lines: L,
    cam: [[0, 0, -260, 0.8], [3, 300, -160, 1.05], [T(2), -220, -50, 1.45], [T(3), 380, -180, 1.3], [L.end, 200, -140, 0.95]],
    over(t) { cineCaption('The Greatest Show on Scrap. A full house.', ramp(t, 0.4, 0.9, 2.8, 3.3)); },
    draw(t) {
      camKeys(this.cam, t);
      stTent(420, t); stBulbs(-1000, 140, -520, 80, t); stBulbs(140, 1200, -520, 80, t); stDrum(420);
      bossProp2('ring', 420, 0, { st: t > T(1) && t < T(2) ? 'seat' : 'idle', dy: ease(0, -116, 3.0, 3.35, t), clipY: -60, who: 'rex' });
      stSpot(t < T(2) ? 420 : -220, 1);
      oldCrowd(-1000, -500, 0, t, 7); oldCrowd(700, 1100, 0, t, 5);
      nutsy(-60, 0, { face: 1 }); rusty(-220, 0, t > T(2) && t < T(3) ? 'point' : 'stand', { face: 1 });
      emote('rex', '?', T(3), T(4));
    } };
};
// after the ring: the floor opens on the Furnace; Cinder holds the door; Gilt runs
STORIES.finale2 = () => {
  const L = seq(0.4, [
    ['rex', 'Dunked! By the star act himself! What a SHOW!'],
    ['gilt', 'Bravo, Rex. And now: the grand finale.', 1],
    ['rex', 'The floor… Chairman, the floor is opening!', 0.4],
    ['gilt', 'Every old bot in the land, in one place. Ladies and gentlebots: the FURNACE.'],
    ['nutsy', 'Everybody OUT! Out, out, out!', 1],
    ['cinder', 'GO! I have got the door!'],
    ['rusty', 'Cinder?!'],
    ['cinder', 'There is no Master Ember to rebuild, Rusty. The Furnace does not rebuild. It only eats.'],
    ['cinder', 'He lied to me. Like I lied to you. Now GO!', 0.8],
    ['rusty', 'Not without you.', 1.2],
    ['cinder', '…Why? After everything?'],
    ['rusty', 'Because scrap bends. It does not break. Somebody taught me that.', 1],
    ['gilt', 'Temper, temper. Do enjoy the show. I have a train to catch.'],
    ['nutsy', 'He is getting away!'],
  ]);
  const T = i => L[i][0], open = T(3) - 0.4, hold = T(5) - 0.6, pull = T(11) + 0.8, slam = pull + 0.6;
  return { theme: 'carnival', len: L.end + 5, title: [L.end + 1, 'The show is over', 'Gilt is getting away on his train!', 'CHAPTER 17 COMPLETE'], lines: L,
    cam: [[0, 300, -120, 1], [T(1), 200, -260, 0.9], [open, 0, -120, 0.75], [T(4), -200, -80, 0.95], [hold, 120, -100, 1.25], [T(7), 160, -80, 1.55], [T(9), 0, -70, 1.5], [T(11), 0, -70, 1.6], [slam, 40, -100, 1.05], [T(12), 300, -300, 0.85], [L.end, 200, -200, 0.9]],
    over(t) { cineFlash(t, slam); cineWash('255,120,40', 0.18 * ramp(t, open, open + 1, slam, slam + 1), 'soft-light'); },
    draw(t) {
      camKeys(this.cam, t);
      stTent(660, t); stBulbs(-1000, 140, -520, 80, t); stBulbs(140, 1200, -520, 80, t);
      bossProp2('ring', 660, 0, { st: 'dunked', tank: 660, dy: -146 + Math.sin(t * 2) * 3, who: 'rex' });
      if (t > T(1) - 1 && t < T(12) + 3) giltScreen(-200, -460, { pose: t > T(3) && t < T(4) ? 'spread' : 'stand' });
      // the ring floor slides open onto the Furnace's glowing mouth
      const k = clamp((t - open) / 1.4, 0, 1) * (t > slam ? 1 - clamp((t - slam) / 0.3, 0, 1) : 1);
      if (k > 0) { stGlow(100, 40, 600, '255,120,40', 0.6 * k); ctx.save(); ctx.fillStyle = `rgba(255,${140 + Math.round(Math.sin(t * 9) * 30)},40,${0.9 * k})`; ctx.fillRect(-120, -8, 440 * k, 30); ctx.restore(); }
      if (once('open', open)) { SFX.slam(1); STORY.shake = 12; }
      // the crowd runs for it
      const flee = t > T(4) - 0.6;
      for (let i = 0; i < 7; i++) { const x0 = -900 + i * 60, x = flee ? ease(x0, x0 - 900, T(4) - 0.6, T(4) + 2 + i * 0.1, t) : x0; oldbot(x, 0, { rot: flee ? Math.sin(t * 20 + i) * 0.15 : 0 }); }
      // Cinder holds the Furnace's door up with both fists on fire; Rusty pulls him clear before it slams
      if (t > hold) {
        const cx = t < pull ? 160 : ease(160, -120, pull, pull + 0.5, t);
        if (t < slam) { ctx.save(); ctx.fillStyle = '#3a2e34'; ctx.strokeStyle = INK; ctx.lineWidth = 6; ctx.translate(160, -10); ctx.rotate(t < pull ? -0.9 : -0.9 + clamp((t - pull) / 0.6, 0, 1) * 0.9); ctx.fillRect(0, -30, 260, 30); ctx.strokeRect(0, -30, 260, 30); ctx.restore(); }
        cinder(cx, 0, { stance: t < pull ? 'dive' : 'stand', face: 1, flame: t < pull ? 1.5 : 0.6, rot: t > pull && t < pull + 0.5 ? -0.4 : 0 });
      }
      if (once('slam', slam)) { SFX.slam(1); STORY.shake = 14; }
      nutsy(t < T(4) ? -60 : ease(-60, -500, T(4), T(4) + 1.2, t), 0, { face: t < T(4) ? 1 : -1 });
      rusty(t < T(9) ? -220 : ease(-220, -40, T(9), T(9) + 0.6, t), 0, t > pull - 0.2 && t < pull + 0.6 ? 'hug' : t > T(6) && t < T(7) ? 'shock' : 'stand', { face: 1 });
      if (t > T(12)) { if (once('whistle', T(12) + 0.4)) { tone(880, 0.5, 'triangle', 0.08, 1, 0); tone(1100, 0.5, 'triangle', 0.06, 1, 0.05); } }
      emote('cinder', 'dots', T(10), T(11));
    } };
};
// at the end of the line: Gilt's train pulls into the old station at Dustbowl Gulch, and the Sheriff is waiting
STORIES.trainEnd = () => {
  const L = seq(1.6, [
    ['gilt', 'Sheriff! Earn your gold. Nobody gets past this station.'],
    ['nutsy', 'Rusty… that is a LOT of hat.'],
    ['cinder', 'Leave the hat to me.'],
  ]);
  const T = i => L[i][0];
  return { theme: 'nightdesert', len: L.end + 4.6, title: [L.end + 0.8, 'The Last Train', 'Next stop: Dustbowl Gulch', 'END OF THE LINE'], lines: L,
    cam: [[0, 300, -120, 0.8], [T(0), 320, -160, 0.95], [T(1), -200, -60, 1.4], [T(2), -360, -60, 1.5], [L.end, -100, -100, 1]],
    draw(t) {
      camKeys(this.cam, t);
      drawGiltTrain(ctx, ease(1400, 700, 0, 1.4, t), 0, t, t < 1.4);
      if (once('stop', 1.4)) { SFX.slam(0.6); STORY.shake = 6; }
      gilt(380, -10, { face: -1, pose: t > T(0) && t < T(1) ? 'point' : 'stand' });
      sheriffProp(180, 0, { face: -1, st: 'idle' });
      nutsy(-120, 0, { face: 1 }); rusty(-260, 0, 'stand', { face: 1 }); cinder(-420, 0, { stance: t > T(2) ? 'guard' : 'arms', face: 1 });
    } };
};
STORIES.ch18 = () => {
  const L = seq(3.4, [
    ['sheriff', 'Well, well. The Chairman said a kid in fancy pants might come a-callin’.'],
    ['rusty', 'Where is Gilt?'],
    ['sheriff', 'Behind me, in the old station. And there ain’t nobody faster than me between here and there.'],
    ['cinder', 'Then you have never met us.'],
    ['nutsy', 'Us? YOU are an "us" now?'],
    ['cinder', 'If he will have me.', 0.8],
    ['rusty', '…Stay behind me, partner.'],
    ['sheriff', 'Two against one? Suits me fine. DRAW!'],
  ]);
  const T = i => L[i][0];
  return { theme: 'desert', len: L.end + 4, title: [L.end + 0.2, 'Dustbowl Gulch', 'Tumbleweeds, a ghost town, and the fastest draw in the west', 'CHAPTER 18'], lines: L,
    cam: [[0, 300, -200, 0.8], [3, 260, -160, 1.05], [T(1), -200, -50, 1.45], [T(3), -380, -50, 1.5], [T(4), -100, -50, 1.45], [T(6), -260, -50, 1.5], [T(7), 200, -160, 1.1]],
    over(t) { cineCaption('Dustbowl Gulch. High noon.', ramp(t, 0.4, 0.9, 2.8, 3.3)); },
    draw(t) {
      camKeys(this.cam, t);
      if (Math.random() < 0.01) puff(-900, -20, { vx: 260, vy: 0, life: 6, r: 10, k: 'leaf', rot: 0, vr: 8, col: '#a88a5a' });
      sheriffProp(360, 0, { face: -1, st: t > T(7) ? 'draw' : 'idle' });
      penny(-700, 0, { face: 1 }); gramps(-560, 0, { face: 1 });
      nutsy(-90, 0, { face: t > T(4) && t < T(5) ? -1 : 1 });
      rusty(-240, 0, 'stand', { face: t > T(6) - 0.2 && t < T(7) ? -1 : 1 });
      cinder(t < T(3) - 1 ? -1200 : ease(-1200, -400, T(3) - 1, T(3) + 0.2, t), 0, { run: t > T(3) - 1 && t < T(3) + 0.2, stance: 'guard', face: 1, flame: 1 });
      emote('nutsy', 'angry', T(4), T(5));
    } };
};
// after the Sheriff: the station, Gilt cornered, the plating cracks
STORIES.finale3 = () => {
  const L = seq(0.4, [
    ['sheriff', 'Well… I’ll be… outdrawn.', 1],
    ['gilt', 'Stay back! Do you know what I am? I am the FUTURE. Shiny. New. Better.'],
    ['rusty', 'You keep saying that. Like you are trying to believe it.'],
    ['gilt', 'I AM better! I was MADE better! Gasket made me better!', 0.8],
    ['gramps', '…What did you say?', 1.6],
    ['gramps', 'Number One. The very first one. It is you.'],
    ['gilt', 'You put me in, Gasket. I came out shiny. I came out NEW. Without a… without a…'],
    ['rusty', 'Without a heart.', 0.8],
    ['rusty', 'I have it. Gramps found it in the ash. Your heart-coil. It has been ticking in me all along.'],
    ['gilt', '…Then you are made of me.'],
    ['rusty', 'And you are made of scrap. Like me. Like all of us.'],
    ['rusty', 'You do not have to be shiny to be worth something. Trust me. I checked.', 1.2],
    ['gilt', 'I was so scared in there.'],
    ['gramps', 'I know. I am sorry. I am so, so sorry.'],
  ]);
  const T = i => L[i][0], crack = T(4) - 1.2, broken = crack + 1.4;
  return { theme: 'desert', len: L.end + 3.6, lines: L,
    cam: [[0, 300, -120, 1], [T(1), 300, -200, 1.3], [T(2), -160, -50, 1.45], [T(3), 300, -200, 1.45], [crack, 300, -160, 1.25], [T(4), -400, -60, 1.5], [T(5), 200, -80, 1.6], [T(6), 300, -70, 1.75],
      [T(7), -160, -50, 1.6], [T(9), 300, -70, 1.7], [T(11), -120, -50, 1.55], [T(12), 280, -70, 1.75], [T(13), 120, -70, 1.4], [L.end + 2, 100, -80, 1.1]],
    over(t) { cineFlash(t, crack); cineVignette(0.35 * ramp(t, broken, broken + 1, 999, 1000)); cineBlack(ramp(t, L.end + 1.4, L.end + 3.4, 99, 100)); },
    draw(t) {
      camKeys(this.cam, t);
      drawGiltTrain(ctx, 900, 0, t, false);
      sheriffProp(-700, 0, { face: 1, st: 'idle' });
      const k = clamp((t - crack) / 1.4, 0, 1);
      // Gilt raises his cane at Rusty; Cinder's fire fist meets it; the cane cracks his own plating
      if (t < crack) gilt(300, 0, { face: -1, pose: t > T(3) ? 'point' : t > T(1) && t < T(2) ? 'spread' : 'stand' });
      else giltBreaks(300, 0, k, t);
      if (once('crack', crack)) { SFX.flamestomp(); STORY.shake = 14; sparks(300, -160, 26, 0, TAU, 520, '#ffd23f'); }
      if (t > T(8)) heartcoil(-140, -92, t, clamp((t - T(8)) / 0.6, 0, 1));
      gramps(t < T(5) ? -420 : ease(-420, 180, T(12), T(13), t), 0, { face: 1, walk: t > T(12) && t < T(13) });
      penny(-560, 0, { face: 1 }); nutsy(-280, 0, { face: 1 });
      rusty(-140, 0, t > T(7) && t < T(9) ? 'hug' : t > T(10) && t < T(12) ? 'point' : 'stand', { face: 1 });
      cinder(t < crack - 0.4 ? -400 : ease(-400, 180, crack - 0.4, crack, t), 0, { stance: 'guard', face: 1, punch: t > crack - 0.15 && t < crack + 0.3 ? 1 : 0, flame: t < crack + 0.5 ? 1.4 : 0.5 });
      emote('gramps', '!', T(4), T(5)); emote('gilt', 'dots', T(9) + 1, T(10));
    } };
};
// the very end: Rusty Town, some time later
STORIES.ending3 = () => {
  const L = seq(3.6, [
    ['penny', "PENNY'S PARTS, under old management! Pre-loved, pre-forgiven, ninety percent off!"],
    ['rex', 'And every Saturday, the Greatest Show on Scrap! The audience can leave whenever they like!'],
    ['gilt', '…Does anybody need a hand with the pie? I am good with ovens. Too good.'],
    ['cinder', 'Master Ember used to say: the fire you fear is the fire you feed. I think I finally get it.'],
    ['gramps', 'Scrap pie for everyone. Even you, Number One.', 1],
    ['nutsy', 'Rusty! RUSTY! It is a perfect day for bolt-hunting!'],
    ['rusty', 'Five more minutes…'],
    ['nutsy', 'RUSTY!'],
    ['rusty', 'Kidding. Let us go.'],
  ]);
  const T = i => L[i][0], run = L.end;
  return { theme: 'meadow', len: run + 7, title: [run + 1.6, 'THE END', 'Everybody is a little rusty underneath.', 'THANKS FOR PLAYING RUSTY PANTS'], lines: L,
    cam: [[0, 0, -300, 0.72], [3.4, 0, -80, 0.95], [T(0), -420, -80, 1.3], [T(1), 420, -120, 1.1], [T(2), 160, -70, 1.4], [T(3), -160, -70, 1.45], [T(4), -60, -80, 1.25], [T(5), -260, -50, 1.45], [run, -240, -60, 1.3], [run + 4, 300, -100, 0.9]],
    over(t) { cineBlack(1 - t / 2); cineCaption('Rusty Town. Some time later.', ramp(t, 0.6, 1.1, 3, 3.5)); },
    draw(t) {
      camKeys(this.cam, t);
      house(-640, 0); mkStall(-380);
      ctx.save(); ctx.translate(-380, -330); ctx.rotate(0.04); ctx.fillStyle = '#c8f0c0'; ctx.strokeStyle = INK; ctx.lineWidth = 4; roundRect(ctx, -150, -22, 300, 44, 8); ctx.fill(); ctx.stroke(); ctx.fillStyle = '#2a6a2a'; ctx.font = '400 21px "Lilita One", sans-serif'; ctx.textAlign = 'center'; ctx.fillText('UNDER OLD MANAGEMENT', 0, 8); ctx.textAlign = 'left'; ctx.restore();
      penny(-360, 0, { face: 1 });
      stTent(620, t); bossProp2('ring', 620, 0, { st: 'idle', dy: -116, clipY: -60, who: 'rex' });
      oldbot(140, 0, {}); STORY.pos.gilt = { x: 140, y: -120 };
      ctx.save(); ctx.fillStyle = '#ffd23f'; ctx.strokeStyle = INK; ctx.lineWidth = 3; ctx.beginPath(); ctx.ellipse(200, -30, 34, 10, 0, 0, TAU); ctx.fill(); ctx.stroke(); ctx.restore();
      gramps(0, 0, { face: 1 });
      cinder(-140, 0, { stance: 'stand', face: 1, flame: 0.4 });
      bossProp('ceo', 340, 0, { cy: -230 + Math.sin(t * 2) * 8, who: 'chrome' });
      const go = t > run + 0.4;
      nutsy(go ? ease(-200, 1200, run + 0.4, run + 3.4, t) : -200, go ? -Math.abs(Math.sin(t * 9)) * 20 : 0, { face: 1 });
      rusty(go ? ease(-280, 1200, run + 0.6, run + 3.6, t) : -280, 0, go ? 'run' : t > T(6) && t < T(7) ? 'sleep' : t > T(7) && t < T(8) ? 'shock' : 'stand', { face: 1 });
      emote('rusty', 'zzz', T(6), T(7)); emote('nutsy', 'heart', run - 0.4, run + 1);
      if (once('win', run + 1.6)) SFX.win();
      if (t > run + 1.6 && Math.random() < 0.3) puff(rand(-800, 800), -600, { vx: rand(-40, 40), vy: rand(60, 140), g: 30, life: 4, r: 5, k: 'leaf', rot: rand(0, 6), vr: rand(-6, 6), col: ['#ff4f5f', '#ffd23f', '#49a6ff', '#5cc84c'][(Math.random() * 4) | 0] });
    } };
};
Object.assign(CAST, { sheriff: CAST.sheriff || { name: 'Sheriff Sixgun', voice: 150 } });

/* ---------------- the last train ----------------
   After the show, Gilt runs for it on his gold train; you follow in a minecart along the canyon rails (two rides and
   the bits between), the train always just ahead. At the end of the line it pulls into Dustbowl Gulch's station:
   that plays "trainEnd" and opens chapter 18. Like the Furnace's escape, a quit chase comes first next time. */
const TRAIN = { id: 'dgt', name: 'The Last Train', theme: 'nightdesert', zone: 16, n: 6, i: -1, saga: 'train',
  tip: 'Gilt is getting away on his gold train. After him!',
  build: () => {
    const b = new RustyPants.Builder(), P = RustyPants.pieces; b.theme = 'nightdesert';
    b.spawn(120); b.flat(360).sign(-180, -210, SIGN2('Gilt’s train! The rails run the length of the canyon. Grab a cart and GO.'));
    P.rideRun(b, 'cart', [['slope', 500, 160], ['gap', 300, 0], ['hill', 500, 80], ['gap', 340, 40], ['flat', 300], ['slope', 400, 120], ['gap', 360, -40], ['flat', 200]]);
    b.flat(200, { g: 3 }); b.cp(-80); b.hill(500, 80, { g: 4 }); b.flat(160);
    P.rideRun(b, 'cart', [['flat', 300], ['gap', 320, 0], ['slope', 500, 180], ['gap', 360, 20], ['hill', 600, 100], ['gap', 380, -30], ['flat', 300], ['slope', 400, 140], ['gap', 340, 0], ['flat', 240]]);
    b.flat(500, { g: 4 }).door(300); b.flat(600);
    return b.finish();
  } };
function startTrain() { startLevel(TRAIN); hint('The Last Train: after him!', 3); }
const _sagaOutro3 = sagaOutro;
sagaOutro = function (id, then) {
  if (id === 'finale2' && !SAVE.seen.trainEnd) return startTrain();
  if (id === 'finale3') return playStory('ending3', then);
  return _sagaOutro3(id, then);
};
const _sagaBefore3 = sagaBefore;
sagaBefore = function (lv, go) {
  if (lv !== TRAIN && lv.zone >= 17 && SAVE.seen.finale2 && !SAVE.seen.trainEnd && !lv.custom && !lv.daily) { startTrain(); return true; }
  return _sagaBefore3(lv, go);
};
const _sagaOpenEnd3 = openEnd;
openEnd = function () {
  if (G.level === TRAIN) { G.mode = 'menu'; playStory('trainEnd', () => backToHub(ZONES[17].door)); return; }
  return _sagaOpenEnd3.apply(this, arguments);
};
// the train, always a little way ahead of you (and waiting at the station at the end)
const _sagaPieces = drawPieces;
drawPieces = function (s, t) {
  _sagaPieces(s, t);
  if (G.level !== TRAIN) return;
  const door = s.items.find(i => i.k === 'door'), end = door ? door.x + 500 : s.P.x + 900;
  const x = Math.min(s.P.x + 820 + Math.sin(t * 0.7) * 60, end), b = s.below(x, s.P.y - 700, 1600);
  drawGiltTrain(ctx, x, b ? b.y : s.P.y + 16, t, x < end - 4);
  if (x < end - 4 && Math.random() < 0.5) puff(x + 57, (b ? b.y : s.P.y) - 210, { vx: rand(-60, -20), vy: rand(-120, -60), life: 1.4, r: 14, grow: 36, col: 'rgba(80,70,80,', k: 'smoke', drag: 0.6 });
};

// the last chapter's own scenes (it had none)
Object.assign(ZONES[17], { intro: 'ch18', outro: 'finale3' });

/* ---------------- the theater ---------------- */
(() => {
  const name = { ch13: ['I Came to Get You', 'Chapter 13 begins'], out13: ['Penny Showed Me', 'After the Drowned Idol'], ch14: ['I Can Listen In', 'Chapter 14 begins'], out14: ['This One Is Free', 'After Queen Bzzz'],
    ch15: ['It Counts', 'Chapter 15 begins'], out15: ['The Team', 'After the Angler'], ch16: ['Dinner Is Served', 'Chapter 16 begins'], out16: ['He Only Wanted an Audience', 'After Count Flicker'],
    ch17: ['A Full House', 'Chapter 17 begins'], finale2: ['It Only Eats', 'After the Ring'] };
  for (const s of THEATER) if (name[s.id]) { s.name = name[s.id][0]; s.sub = name[s.id][1]; }
  const after = (id, add) => { const i = THEATER.findIndex(s => s.id === id); if (i >= 0) THEATER.splice(i + 1, 0, add); };
  after('finale2', { id: 'trainEnd', name: 'End of the Line', sub: 'After the last train' });
  after('trainEnd', { id: 'ch18', name: 'High Noon', sub: 'Chapter 18 begins' });
  after('ch18', { id: 'finale3', name: 'Number One', sub: 'After Sheriff Sixgun' });
  after('finale3', { id: 'ending3', name: 'Rusty Underneath, Pants and All', sub: 'The end' });
})();

/* ---------------- the intercom, act three ---------------- */
COMMS.push(
  { id: 'st1', lv: 'st1', start: 2, lines: () => [['nutsy', 'Okay, Rusty, I am on the radio and I am the lookout now. Lookout says: watch the water. Over.'], ['rusty', 'Roger, lookout.'], ['nutsy', 'He said roger! Over!']] },
  { id: 'bg1', lv: 'bg1', start: 3, lines: () => [['penny', 'Kid, it is Penny. Please do not hang up. I have got a lead.'], ['rusty', '…Go on.']] },
  { id: 'ab1', lv: 'ab1', start: 2, lines: () => [['gramps', 'Breathe, kid. Well. You do not breathe. But you know what I mean.'], ['rusty', 'I know what you mean, Gramps.']] },
  { id: 'hm1', lv: 'hm1', start: 2, lines: () => [['chrome', 'I am told this house is haunted. I am also told I am haunted. By my decisions.'], ['nutsy', 'Same, Chrome. Same.']] },
  { id: 'cg1', lv: 'cg1', start: 3, lines: () => [['nutsy', 'Rusty… the crowd. They are ALL old bots. Every scrap bot in the land.'], ['rusty', 'Then we get every one of them out.']] },
  { id: 'dgt1', lv: 'dgt', start: 3, lines: () => [['nutsy', 'Faster, Rusty! He is getting away!'], ['cinder', 'Lean into the jumps, kid. Like the mine.'], ['rusty', 'You were never in the mine with me!'], ['cinder', 'I was listening.']] },
  { id: 'dg1', lv: 'dg1', start: 2, when: () => !!SAVE.seen.finale2, lines: () => [['cinder', 'Partner. You take the left. I take whatever is on fire.'], ['rusty', 'Everything near you is on fire.'], ['cinder', 'Then I take everything.']] },
);
