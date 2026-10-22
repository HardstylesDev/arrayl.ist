/* rusty.pants: audio: a small synth, no sound files.
   Every js/ file is a plain script sharing one top-level scope; index.html loads them in order.
   The mix: every voice -> sfx bus -> compressor -> volume -> speakers, with a little sent to a short metal-room reverb.
   The music and the ambience of each place are in js/music.js. */
"use strict";
const AU = { ctx: null, on: true, master: null, bus: null, verb: null, nbuf: null, mus: null, musGain: null };
function auInit() {
  if (AU.ctx === false) return;
  if (AU.ctx) { if (AU.ctx.state === 'suspended') AU.ctx.resume(); return; }
  try {
    const ctx = AU.ctx = new (window.AudioContext || window.webkitAudioContext)();
    AU.master = ctx.createGain(); AU.master.gain.value = 0.8 * PR().vol;
    const comp = ctx.createDynamicsCompressor(); comp.threshold.value = -14; comp.knee.value = 10; comp.ratio.value = 4; comp.attack.value = 0.003; comp.release.value = 0.2;
    AU.bus = ctx.createGain(); AU.bus.connect(comp); comp.connect(AU.master); AU.master.connect(ctx.destination);
    const n = ctx.sampleRate, b = ctx.createBuffer(1, n, n), d = b.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
    AU.nbuf = b;
    const L = Math.floor(n * 0.9), ir = ctx.createBuffer(2, L, n);
    for (let ch = 0; ch < 2; ch++) { const x = ir.getChannelData(ch); for (let i = 0; i < L; i++) x[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / L, 4) * (1 + 0.5 * Math.sin(i * 0.004)); }
    AU.verb = ctx.createGain(); AU.verb.gain.value = 0.2; const conv = ctx.createConvolver(); conv.buffer = ir; AU.verb.connect(conv); conv.connect(comp);
    AU.musGain = ctx.createGain(); AU.musGain.gain.value = 0.8 * PR().mvol; AU.musGain.connect(comp);
  } catch (e) { AU.ctx = false; return; }
  music();
}
function setVolume() { if (AU.master) AU.master.gain.value = 0.8 * PR().vol; if (AU.musGain) AU.musGain.gain.setTargetAtTime(0.8 * PR().mvol, AU.ctx.currentTime, 0.05); }
function out(node, wet, dest) { node.connect(dest || AU.bus); if (wet !== 0) { const s = AU.ctx.createGain(); s.gain.value = wet === undefined ? 0.3 : wet; node.connect(s); s.connect(AU.verb); } }
function tone(f, d, type, v, slide, delay, wet, dest, at) {
  if (!AU.on || !AU.ctx) return;
  const t = at || AU.ctx.currentTime + (delay || 0), o = AU.ctx.createOscillator(), g = AU.ctx.createGain();
  o.type = type || 'square'; o.frequency.setValueAtTime(f, t);
  if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, f * slide), t + d);
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(v || 0.07, t + 0.005); g.gain.exponentialRampToValueAtTime(0.0001, t + d);
  o.connect(g); out(g, wet, dest); o.start(t); o.stop(t + d + 0.03);
}
function noise(d, v, freq, delay, q, kind, sweep, dest, at) {
  if (!AU.on || !AU.ctx) return;
  const t = at || AU.ctx.currentTime + (delay || 0), s = AU.ctx.createBufferSource(), f = AU.ctx.createBiquadFilter(), g = AU.ctx.createGain();
  s.buffer = AU.nbuf; s.playbackRate.value = 0.8 + Math.random() * 0.4;
  f.type = kind || 'lowpass'; f.frequency.setValueAtTime(freq || 2000, t); f.Q.value = q || 0.8;
  if (sweep !== 0) f.frequency.exponentialRampToValueAtTime(Math.max(40, (freq || 2000) * (sweep || 0.15)), t + d);
  g.gain.setValueAtTime(v || 0.1, t); g.gain.exponentialRampToValueAtTime(0.0001, t + d);
  s.connect(f); f.connect(g); out(g, undefined, dest); s.start(t, Math.random() * 0.5); s.stop(t + d + 0.05);
}
let gearChain = 0, gearT = 0;
const SFX = {
  click() { tone(900, 0.05, 'square', 0.04, 0.6, 0, 0); },
  // foes noticing you: a little sting (alerted), a questioning chirp (suspicious)
  alert() { tone(880, 0.09, 'square', 0.05, 1.3, 0, 0); tone(1320, 0.14, 'square', 0.05, 1, 0.08, 0); },
  sus() { tone(520, 0.16, 'triangle', 0.035, 1.5, 0, 0.2); },
  // a faint shimmer: something hidden is close
  secret() { [1568, 2093, 2637].forEach((f, i) => tone(f, 0.5, 'sine', 0.018, 1, i * 0.09, 0.3)); },
  deny() { tone(160, 0.14, 'sawtooth', 0.06, 0.7); },
  buy() { [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.12, 'square', 0.05, 1, i * 0.06)); noise(0.3, 0.05, 6000, 0.1, 1, 'highpass', 0); },
  // hydraulic hiss + a little spring
  jump() { noise(0.16, 0.06, 5000, 0, 0.7, 'highpass', 0.5); tone(260, 0.12, 'triangle', 0.05, 1.8, 0, 0.1); },
  walljump() { noise(0.14, 0.07, 4000, 0, 0.7, 'highpass', 0.5); tone(180, 0.08, 'square', 0.05, 0.6); tone(330, 0.12, 'triangle', 0.05, 1.7, 0.02); },
  land(v) { const k = clamp(v / 1400, 0.2, 1); noise(0.12 + 0.1 * k, 0.07 * k, 500, 0, 1, 'lowpass', 0.3); if (v > 1000) { tone(90, 0.2, 'sine', 0.12, 0.5); noise(0.3, 0.05, 4000, 0.03, 0.7, 'highpass', 0.4); } },
  slide() { noise(0.35, 0.07, 3500, 0, 0.6, 'highpass', 0.4); },
  brake() { noise(0.12, 0.035, 3800, 0, 6, 'bandpass', 0.8); },
  bump() { tone(110, 0.14, 'square', 0.07, 0.5); noise(0.1, 0.06, 900); },
  pistol() { noise(0.09, 0.1, 3000, 0, 1, 'lowpass', 0.2); tone(500, 0.06, 'square', 0.04, 0.4, 0, 0.1); },
  deagle() { noise(0.35, 0.22, 1800, 0, 1, 'lowpass', 0.12); tone(120, 0.3, 'sawtooth', 0.12, 0.3); tone(60, 0.25, 'sine', 0.18, 0.5); },
  revolver() { noise(0.16, 0.16, 2400, 0, 1, 'lowpass', 0.16); tone(260 + Math.random() * 40, 0.08, 'square', 0.06, 0.35, 0, 0.1); tone(90, 0.12, 'sine', 0.08, 0.5); },
  repeater() { noise(0.45, 0.24, 1600, 0, 1, 'lowpass', 0.1); tone(100, 0.32, 'sawtooth', 0.12, 0.3); tone(50, 0.3, 'sine', 0.2, 0.5); noise(0.05, 0.08, 3000, 0.32, 3, 'bandpass', 0.6); noise(0.05, 0.09, 2200, 0.46, 3, 'bandpass', 0.6); },
  punch() { noise(0.08, 0.1, 1600, 0, 1.5, 'bandpass', 0.3); tone(150, 0.06, 'square', 0.05, 0.6); noise(0.12, 0.04, 4200, 0.02, 0.8, 'highpass', 0.4); },
  flamejump() { noise(0.3, 0.12, 2400, 0, 0.6, 'lowpass', 0.4); tone(240, 0.18, 'triangle', 0.05, 1.9); },
  dive() { noise(0.25, 0.08, 3200, 0, 1.6, 'bandpass', 0.3); tone(600, 0.2, 'sawtooth', 0.03, 0.3); },
  flamestomp() { noise(0.6, 0.3, 900, 0, 0.5, 'lowpass', 0.3); tone(70, 0.5, 'sine', 0.25, 0.4); noise(0.4, 0.1, 3000, 0.05, 0.6, 'highpass', 0.4); },
  shieldbreak() { noise(0.4, 0.2, 5200, 0, 0.8, 'highpass', 0.3); tone(900, 0.2, 'square', 0.05, 0.3); tone(220, 0.25, 'sawtooth', 0.06, 0.4, 0.03); },
  reload() { noise(0.04, 0.07, 3200, 0, 4, 'bandpass', 0.5); tone(700, 0.03, 'square', 0.03, 0.8, 0.06, 0); for (let i = 0; i < 3; i++) noise(0.03, 0.05, 4200, 0.3 + i * 0.22, 5, 'bandpass', 0.5); },
  reloaded() { noise(0.05, 0.1, 2600, 0, 4, 'bandpass', 0.5); tone(1100, 0.04, 'square', 0.04, 0.7, 0.02, 0); },
  shotgun() { noise(0.42, 0.26, 1400, 0, 1, 'lowpass', 0.1); tone(90, 0.28, 'sawtooth', 0.1, 0.35); tone(55, 0.3, 'sine', 0.16, 0.5); },
  swing() { noise(0.14, 0.08, 2600, 0, 1.4, 'bandpass', 0.35); tone(340, 0.07, 'triangle', 0.025, 0.55, 0, 0); },
  rifle() { noise(0.07, 0.11, 2600, 0, 1, 'lowpass', 0.25); tone(320 + Math.random() * 60, 0.05, 'square', 0.04, 0.5, 0, 0.08); },
  minigun() { noise(0.04, 0.06, 3200, 0, 1, 'lowpass', 0.3); tone(240 + Math.random() * 80, 0.03, 'sawtooth', 0.02, 0.6, 0, 0.04); },
  rpg() { noise(0.5, 0.14, 900, 0, 0.6, 'lowpass', 0.2); tone(180, 0.4, 'sawtooth', 0.05, 2.2, 0, 0.1); },
  rocketBoom() { noise(0.9, 0.4, 700, 0, 0.3, 'lowpass', 0.4); tone(70, 0.7, 'sine', 0.3, 0.4); tone(40, 0.9, 'sine', 0.25, 0.6, 0.05); },
  uzi() { noise(0.05, 0.07, 3500, 0, 1, 'lowpass', 0.3); tone(700 + Math.random() * 120, 0.03, 'square', 0.025, 0.5, 0, 0.05); },
  swap() { tone(1200, 0.03, 'square', 0.04, 0.7, 0, 0); tone(800, 0.04, 'square', 0.04, 0.7, 0.05, 0); },
  empty() { tone(1500, 0.03, 'square', 0.04, 0.5, 0, 0); },
  dash() { noise(0.22, 0.12, 3000, 0, 1.2, 'bandpass', 0.25); tone(220, 0.16, 'sawtooth', 0.04, 3.2); },
  grab() { noise(0.06, 0.06, 1800, 0, 1, 'bandpass', 0.5); tone(180, 0.06, 'triangle', 0.04, 0.8); },
  zip() { noise(0.28, 0.08, 4500, 0, 1.5, 'bandpass', 0.2); tone(900, 0.2, 'square', 0.025, 0.4); },
  splash(v) { const k = clamp((v || 400) / 900, 0.2, 1); noise(0.25 + 0.3 * k, 0.13 * k, 1400, 0, 0.8, 'lowpass', 0.35); tone(260, 0.12, 'sine', 0.03 * k, 0.35); },
  wade() { noise(0.12, 0.035, 2200, 0, 1, 'bandpass', 0.8); },
  bloop() { tone(420 + Math.random() * 200, 0.08, 'sine', 0.025, 1.8); },
  gear() {
    const now = performance.now(); gearChain = now - gearT < 300 ? Math.min(gearChain + 1, 12) : 0; gearT = now;
    const f = 1046 * Math.pow(2, gearChain / 24);
    tone(f, 0.09, 'square', 0.035, 1, 0, 0.15); tone(f * 1.5, 0.14, 'triangle', 0.035, 1, 0.04, 0.2);
  },
  bp() { [523, 659, 784, 1047, 1319].forEach((f, i) => tone(f, 0.25, 'triangle', 0.07, 1, i * 0.08, 0.4)); },
  oil() { tone(300, 0.08, 'sine', 0.08, 0.6); tone(220, 0.1, 'sine', 0.08, 0.6, 0.07); tone(500, 0.2, 'triangle', 0.05, 1.5, 0.12); },
  ammo() { tone(900, 0.04, 'square', 0.05, 0.6); tone(600, 0.06, 'square', 0.05, 0.6, 0.05); noise(0.08, 0.06, 2500, 0.04); },
  hurt() { tone(220, 0.25, 'sawtooth', 0.1, 0.4); noise(0.25, 0.12, 1500, 0, 1, 'lowpass', 0.3); },
  die() { noise(0.9, 0.25, 1500, 0, 1, 'lowpass', 0.08); tone(300, 0.9, 'sawtooth', 0.1, 0.1); [0.15, 0.3, 0.45].forEach(d => tone(900 - d * 900, 0.08, 'square', 0.04, 0.6, d)); },
  hit() { tone(1400, 0.04, 'square', 0.03, 0.6, 0, 0.05); noise(0.05, 0.05, 4000, 0, 1, 'highpass'); },
  ping() { tone(2400 + Math.random() * 600, 0.15, 'sine', 0.05, 0.9, 0, 0.3); tone(3600, 0.08, 'sine', 0.02, 0.8); },
  kill(big) { noise(big ? 0.9 : 0.45, big ? 0.3 : 0.18, big ? 1200 : 2200, 0, 1, 'lowpass', 0.1); tone(big ? 70 : 140, big ? 0.6 : 0.3, 'sine', 0.16, 0.3); if (big) noise(1.2, 0.08, 6000, 0.1, 0.8, 'highpass', 0.2); },
  laser() { tone(1600, 0.12, 'sawtooth', 0.04, 0.35, 0, 0.15); },
  track() { tone(1200, 0.05, 'square', 0.025, 1, 0, 0); tone(1200, 0.05, 'square', 0.025, 1, 0.12, 0); },
  zap() { noise(0.08, 0.05, 5000, 0, 1, 'highpass'); },
  clang() { tone(330, 0.4, 'square', 0.06, 0.98, 0, 0.5); tone(495, 0.35, 'square', 0.04, 0.98, 0, 0.5); noise(0.1, 0.08, 3000); },
  mturn() { tone(180, 0.5, 'sawtooth', 0.04, 1.6, 0, 0.2); },
  gate() { noise(1.0, 0.14, 400, 0, 1, 'lowpass', 0.5); tone(90, 0.9, 'square', 0.05, 0.7); [523, 784].forEach((f, i) => tone(f, 0.2, 'triangle', 0.06, 1, 0.5 + i * 0.12)); },
  cp() { [784, 988, 1175].forEach((f, i) => tone(f, 0.18, 'triangle', 0.07, 1, i * 0.07, 0.3)); },
  win() { [523, 659, 784, 1047, 784, 1047, 1319].forEach((f, i) => tone(f, 0.22, 'square', 0.05, 1, i * 0.09, 0.4)); },
  slam(k) { noise(0.25, 0.2 * k, 600, 0, 1, 'lowpass', 0.2); tone(60, 0.25, 'sine', 0.2 * k, 0.6); },
  sizzle() { noise(0.6, 0.12, 6000, 0, 0.6, 'highpass', 0.5); tone(160, 0.3, 'sawtooth', 0.06, 0.5); },
  fall() { tone(600, 0.6, 'square', 0.05, 0.25); },
  spring() { tone(220, 0.25, 'triangle', 0.09, 3.2); tone(330, 0.2, 'square', 0.03, 2.4, 0.02); },
  rev() { tone(70, 0.6, 'sawtooth', 0.08, 2.4); noise(0.6, 0.08, 800, 0, 1, 'lowpass', 1.5); },
  crash() { noise(0.6, 0.25, 1400, 0, 1, 'lowpass', 0.1); tone(90, 0.5, 'square', 0.12, 0.4); tone(1800, 0.3, 'sine', 0.04, 0.95, 0.05); },
  drop() { tone(500, 0.25, 'sine', 0.05, 0.3); },
  roar() { tone(80, 0.9, 'sawtooth', 0.12, 0.7); tone(120, 0.9, 'square', 0.06, 0.6); noise(0.9, 0.1, 600, 0, 1, 'lowpass', 0.4); },
  flip(big) { noise(0.25, 0.05, 2500, 0, 2, 'bandpass', 2.5); tone(big ? 520 : 440, 0.18, 'triangle', 0.04, 1.6, 0.03, 0.2); },
  snore() { noise(0.9, 0.035, 300, 0, 3, 'bandpass', 1.6); tone(80, 0.8, 'sine', 0.03, 1.3); },
  wake() { tone(400, 0.12, 'square', 0.05, 2.2); tone(900, 0.15, 'triangle', 0.04, 1.4, 0.08); },
};
function syncSound() { for (const b of $$('.sndbtn')) b.textContent = AU.on ? '🔊' : '🔇'; }
function toggleSound() { AU.on = !AU.on; SAVE.sound = AU.on; saveGame(); syncSound(); auInit(); music(); }

/* the music and the ambience live in js/music.js */
