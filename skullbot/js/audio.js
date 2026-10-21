/* skull.bot audio: an original reggae-ish chiptune loop and the sound effects. WebAudio only, no files. */
(function () {
"use strict";
const A = { ctx: null, master: null, music: null, sfx: null, on: true, musicOn: true, timer: 0, step: 0, next: 0, noise: null };
function init() {
  if (A.ctx === false) return;
  if (A.ctx) { if (A.ctx.state === 'suspended') A.ctx.resume(); return; }
  try {
    A.ctx = new (window.AudioContext || window.webkitAudioContext)();
    A.master = A.ctx.createGain(); A.master.gain.value = 0.6; A.master.connect(A.ctx.destination);
    A.music = A.ctx.createGain(); A.music.gain.value = A.musicOn ? 0.32 : 0; A.music.connect(A.master);
    A.sfx = A.ctx.createGain(); A.sfx.gain.value = 0.8; A.sfx.connect(A.master);
    const n = A.ctx.sampleRate, b = A.ctx.createBuffer(1, n, n), d = b.getChannelData(0); for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1; A.noise = b;
  } catch (e) { A.ctx = false; }
}
const mtof = m => 440 * Math.pow(2, (m - 69) / 12);
function osc(dest, type, f, t, d, v, slide) {
  const o = A.ctx.createOscillator(), g = A.ctx.createGain();
  o.type = type; o.frequency.setValueAtTime(f, t); if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(20, f * slide), t + d);
  g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(v, t + 0.005); g.gain.exponentialRampToValueAtTime(0.0001, t + d);
  o.connect(g); g.connect(dest); o.start(t); o.stop(t + d + 0.02);
}
function hiss(dest, t, d, v, freq, type) {
  const s = A.ctx.createBufferSource(), f = A.ctx.createBiquadFilter(), g = A.ctx.createGain();
  s.buffer = A.noise; f.type = type || 'highpass'; f.frequency.value = freq || 6000;
  g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(0.0001, t + d);
  s.connect(f); f.connect(g); g.connect(dest); s.start(t, Math.random() * 0.5); s.stop(t + d + 0.02);
}

/* ---------------- the music: 4 bars of 16 steps, one-drop beat, offbeat skank, a walking bass and a little lead ---------------- */
const BPM = 92, STEP = 60 / BPM / 4;
const CHORDS = [[57, 60, 64], [55, 59, 62], [53, 57, 60], [52, 56, 59]];          // Am, G, F, E
const BASS = [[45, 0], [45, 3], [52, 6], [48, 10], [43, 0], [43, 3], [50, 6], [47, 10], [41, 0], [41, 3], [48, 6], [45, 10], [40, 0], [40, 3], [47, 6], [44, 12]];   // [note, step] per bar, 4 each
const LEAD = [ // [bar, step, note, length in steps]
  [0, 0, 76, 3], [0, 4, 74, 2], [0, 6, 72, 2], [0, 10, 69, 4], [1, 0, 71, 3], [1, 4, 72, 2], [1, 6, 74, 4], [1, 12, 71, 2],
  [2, 0, 72, 3], [2, 4, 69, 2], [2, 6, 65, 2], [2, 10, 69, 4], [3, 0, 68, 4], [3, 6, 71, 2], [3, 8, 74, 3], [3, 12, 76, 4]];
function playStep(n, t) {
  const bar = Math.floor(n / 16) % 4, s = n % 16, M = A.music;
  if (s === 8) { osc(M, 'sine', 120, t, 0.25, 0.9, 0.35); hiss(M, t, 0.12, 0.35, 1800, 'bandpass'); }             // one drop: kick + rim on 3
  if (s % 2 === 0) hiss(M, t, s % 4 === 2 ? 0.06 : 0.03, s % 4 === 2 ? 0.12 : 0.06, 8000);                         // hats
  if (s === 4 || s === 12 || s === 14) for (const m of CHORDS[bar]) osc(M, 'square', mtof(m), t, 0.09, 0.05);    // skank
  for (let i = 0; i < 4; i++) { const [m, st] = BASS[bar * 4 + i]; if (st === s) osc(M, 'triangle', mtof(m), t, STEP * 3.2, 0.5); }
  if (Math.floor(n / 64) % 2 === 1) for (const [b, st, m, len] of LEAD) if (b === bar && st === s) { osc(M, 'square', mtof(m), t, STEP * len * 0.9, 0.05); osc(M, 'triangle', mtof(m + 12), t, STEP * len * 0.6, 0.03); }
}
function startMusic() {
  if (!A.ctx || A.timer) return;
  A.next = A.ctx.currentTime + 0.1;
  A.timer = setInterval(() => { while (A.next < A.ctx.currentTime + 0.15) { playStep(A.step++, A.next); A.next += STEP; } }, 30);
}
function setMusic(on) { A.musicOn = on; if (A.music) A.music.gain.setTargetAtTime(on ? 0.32 : 0, A.ctx.currentTime, 0.1); }
function setSound(on) { A.on = on; if (A.master) A.master.gain.setTargetAtTime(on ? 0.6 : 0, A.ctx.currentTime, 0.05); }

/* ---------------- effects ---------------- */
let sawNode = null;
const now = () => A.ctx.currentTime;
const SFX = {
  saw(on) {                 // the chainsaw: a held, buzzing motor that revs while space is down
    if (!A.ctx) return;
    if (on && !sawNode) {
      const o = A.ctx.createOscillator(), o2 = A.ctx.createOscillator(), g = A.ctx.createGain(), f = A.ctx.createBiquadFilter();
      o.type = 'sawtooth'; o.frequency.value = 70; o2.type = 'square'; o2.frequency.value = 142; f.type = 'lowpass'; f.frequency.value = 1400;
      g.gain.value = 0.0001; g.gain.setTargetAtTime(0.13, now(), 0.03);
      o.connect(f); o2.connect(f); f.connect(g); g.connect(A.sfx); o.start(); o2.start();
      o.frequency.setTargetAtTime(105, now(), 0.15); o2.frequency.setTargetAtTime(212, now(), 0.15);
      sawNode = { o, o2, g };
    } else if (!on && sawNode) {
      const n = sawNode; sawNode = null; n.g.gain.setTargetAtTime(0.0001, now(), 0.06); n.o.frequency.setTargetAtTime(50, now(), 0.1);
      setTimeout(() => { try { n.o.stop(); n.o2.stop(); } catch (e) { /* done */ } }, 400);
    }
  },
  idle() { if (A.ctx) osc(A.sfx, 'sawtooth', 48 + Math.random() * 6, now(), 0.08, 0.05); },
  grind() { if (A.ctx) { hiss(A.sfx, now(), 0.12, 0.25, 2500, 'bandpass'); osc(A.sfx, 'square', 300 + Math.random() * 200, now(), 0.06, 0.05, 0.6); } },
  smash(kind) {
    if (!A.ctx) return; const t = now();
    if (kind === 'glass' || kind === 'screen') { for (let i = 0; i < 4; i++) osc(A.sfx, 'triangle', 1800 + Math.random() * 1500, t + i * 0.02, 0.15, 0.05, 0.5); hiss(A.sfx, t, 0.25, 0.25, 5000); }
    else if (kind === 'water') { hiss(A.sfx, t, 0.5, 0.25, 900, 'lowpass'); osc(A.sfx, 'sine', 400, t, 0.2, 0.1, 0.4); }
    else { hiss(A.sfx, t, 0.3, 0.35, 900, 'lowpass'); osc(A.sfx, 'square', 120, t, 0.15, 0.1, 0.5); }
  },
  scrap() { if (!A.ctx) return; const t = now(); hiss(A.sfx, t, 0.4, 0.4, 1200, 'lowpass'); osc(A.sfx, 'square', 520, t, 0.08, 0.08, 2); osc(A.sfx, 'sawtooth', 200, t + 0.05, 0.3, 0.08, 0.2); },
  scream() { if (!A.ctx) return; const t = now(), f = 700 + Math.random() * 400; osc(A.sfx, 'square', f, t, 0.35, 0.04, 1.6); osc(A.sfx, 'square', f * 1.5, t + 0.05, 0.3, 0.03, 1.4); },
  shot() { if (!A.ctx) return; const t = now(); hiss(A.sfx, t, 0.12, 0.5, 2000, 'lowpass'); osc(A.sfx, 'square', 180, t, 0.08, 0.15, 0.3); },
  enemyShot() { if (!A.ctx) return; const t = now(); hiss(A.sfx, t, 0.1, 0.3, 3000, 'bandpass'); osc(A.sfx, 'square', 260, t, 0.07, 0.08, 0.4); },
  ping() { if (A.ctx) osc(A.sfx, 'triangle', 2200 + Math.random() * 800, now(), 0.12, 0.06, 0.7); },
  hurt() { if (!A.ctx) return; const t = now(); osc(A.sfx, 'sawtooth', 300, t, 0.25, 0.15, 0.3); hiss(A.sfx, t, 0.15, 0.2, 1500, 'lowpass'); },
  aim() { if (A.ctx) osc(A.sfx, 'sine', 1500, now(), 0.08, 0.04); },
  boom() { if (!A.ctx) return; const t = now(); hiss(A.sfx, t, 0.9, 0.6, 700, 'lowpass'); osc(A.sfx, 'sawtooth', 70, t, 0.7, 0.2, 0.3); },
  door() { if (!A.ctx) return; const t = now(); [523, 659, 784].forEach((f, i) => osc(A.sfx, 'triangle', f, t + i * 0.08, 0.2, 0.08)); },
  win() { if (!A.ctx) return; const t = now(); [392, 523, 659, 784, 1046].forEach((f, i) => osc(A.sfx, 'square', f, t + i * 0.12, 0.3, 0.06)); },
  die() { if (!A.ctx) return; const t = now(); [392, 330, 262, 196].forEach((f, i) => osc(A.sfx, 'sawtooth', f, t + i * 0.16, 0.3, 0.06, 0.8)); },
};
window.SBAudio = { A, init, startMusic, setMusic, setSound, SFX };
})();
