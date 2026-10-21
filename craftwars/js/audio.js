/* craft.wars: audio: a small synth, no sound files.
   Every js/ file is a plain script sharing one top-level scope; index.html loads them in order.
   The mix: every voice -> sfx bus -> compressor -> volume -> speakers, with a little of each voice sent to a short reverb.
   On top of the effects: a sea (and rain) ambience bed during battles, and a sea shanty on the menus and in cutscenes. */
"use strict";
const AU = { ctx: null, on: true, master: null, bus: null, verb: null, nbuf: null, amb: null, mus: null };
function auInit() {
  if (AU.ctx === false) return;
  if (AU.ctx) { if (AU.ctx.state === 'suspended') AU.ctx.resume(); return; }
  try {
    const ctx = AU.ctx = new (window.AudioContext || window.webkitAudioContext)();
    AU.master = ctx.createGain(); AU.master.gain.value = 0.8 * PR().vol;
    const comp = ctx.createDynamicsCompressor(); comp.threshold.value = -16; comp.knee.value = 12; comp.ratio.value = 4; comp.attack.value = 0.004; comp.release.value = 0.2;
    AU.bus = ctx.createGain(); AU.bus.connect(comp); comp.connect(AU.master); AU.master.connect(ctx.destination);
    // a short, bright room: a convolver fed with decaying noise
    const n = ctx.sampleRate, b = ctx.createBuffer(1, n, n), d = b.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
    AU.nbuf = b;
    const L = Math.floor(n * 1.3), ir = ctx.createBuffer(2, L, n);
    for (let ch = 0; ch < 2; ch++) { const x = ir.getChannelData(ch); for (let i = 0; i < L; i++) x[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / L, 3.2); }
    AU.verb = ctx.createGain(); AU.verb.gain.value = 0.22; const conv = ctx.createConvolver(); conv.buffer = ir; AU.verb.connect(conv); conv.connect(comp);
  } catch (e) { AU.ctx = false; return; }
  soundscape();
}
function setVolume() { if (AU.master) AU.master.gain.value = 0.8 * PR().vol; }
// route a voice to the bus, with a share sent to the reverb
function out(node, wet) { node.connect(AU.bus); if (wet !== 0) { const s = AU.ctx.createGain(); s.gain.value = wet === undefined ? 0.35 : wet; node.connect(s); s.connect(AU.verb); } }
function tone(f, d, type, v, slide, delay, wet) {
  if (!AU.on || !AU.ctx) return;
  const t = AU.ctx.currentTime + (delay || 0), o = AU.ctx.createOscillator(), g = AU.ctx.createGain();
  o.type = type || 'square'; o.frequency.setValueAtTime(f, t);
  if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, f * slide), t + d);
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(v || 0.07, t + 0.005); g.gain.exponentialRampToValueAtTime(0.0001, t + d);
  o.connect(g); out(g, wet); o.start(t); o.stop(t + d + 0.03);
}
// filtered noise: kind lowpass (default), bandpass or highpass; the filter sweeps down to 15% (or to sweep x freq)
function noise(d, v, freq, delay, q, kind, sweep) {
  if (!AU.on || !AU.ctx) return;
  const t = AU.ctx.currentTime + (delay || 0), s = AU.ctx.createBufferSource(), f = AU.ctx.createBiquadFilter(), g = AU.ctx.createGain();
  s.buffer = AU.nbuf; s.playbackRate.value = 0.8 + Math.random() * 0.4;
  f.type = kind || 'lowpass'; f.frequency.setValueAtTime(freq || 1500, t); f.frequency.exponentialRampToValueAtTime(Math.max(60, (freq || 1500) * (sweep || 0.15)), t + d); if (q) f.Q.value = q;
  g.gain.setValueAtTime(v || 0.2, t); g.gain.exponentialRampToValueAtTime(0.0001, t + d);
  s.connect(f); f.connect(g); out(g); s.start(t, Math.random() * 0.5); s.stop(t + d + 0.05);
}
// a metallic ping: a carrier frequency-modulated at an odd ratio, so it rings like struck metal
function metal(f, d, v, ratio, index, delay) {
  if (!AU.on || !AU.ctx) return;
  const t = AU.ctx.currentTime + (delay || 0), c = AU.ctx.createOscillator(), m = AU.ctx.createOscillator(), mg = AU.ctx.createGain(), g = AU.ctx.createGain();
  c.frequency.value = f; m.frequency.value = f * (ratio || 1.414); mg.gain.setValueAtTime(f * (index || 2), t); mg.gain.exponentialRampToValueAtTime(f * 0.05, t + d);
  m.connect(mg); mg.connect(c.frequency);
  g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(0.0001, t + d);
  c.connect(g); out(g, 0.5); c.start(t); m.start(t); c.stop(t + d + 0.05); m.stop(t + d + 0.05);
}
// a deep thump: a sine falling fast, the body of every explosion and landing
function thump(f0, f1, d, v, delay) {
  if (!AU.on || !AU.ctx) return;
  const t = AU.ctx.currentTime + (delay || 0), o = AU.ctx.createOscillator(), g = AU.ctx.createGain();
  o.type = 'sine'; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + d * 0.6);
  g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(0.0001, t + d);
  o.connect(g); out(g, 0.1); o.start(t); o.stop(t + d + 0.05);
}
const SFX = {
  click() { tone(880, 0.05, 'triangle', 0.06, 0, 0, 0.1); tone(1320, 0.06, 'triangle', 0.04, 0, 0.04, 0.1); },
  deny() { tone(220, 0.12, 'square', 0.05, 0.7); tone(165, 0.18, 'square', 0.05, 0.7, 0.09); },
  stretch(p) { tone(220 + p * 360, 0.05, 'triangle', 0.03, 1.05, 0, 0.05); },
  swap() { noise(0.08, 0.06, 4000, 0, 2, 'bandpass'); tone(520, 0.06, 'triangle', 0.05, 1.4); tone(780, 0.08, 'triangle', 0.05, 1.3, 0.05); },
  throw(w) {
    if (w === 'rocket' || w === 'missile') { thump(140, 60, 0.25, 0.25); noise(0.9, 0.22, 3600, 0, 0.8, 'bandpass', 0.3); noise(0.5, 0.14, 900, 0.05); tone(180, 0.6, 'sawtooth', 0.04, 2.4); }
    else if (w === 'cannon') { thump(90, 35, 0.5, 0.5); noise(0.5, 0.35, 1400, 0, 0.8); noise(0.9, 0.1, 500, 0.08); metal(160, 0.3, 0.04, 1.7, 1.5); }
    else if (w === 'zap') { tone(1800, 0.25, 'sawtooth', 0.05, 0.25); noise(0.25, 0.1, 6000, 0, 3, 'highpass'); for (let i = 0; i < 4; i++) tone(2400 + Math.random() * 1600, 0.03, 'square', 0.025, 1, i * 0.04); }
    else if (w === 'ink') { thump(200, 70, 0.3, 0.2); noise(0.35, 0.18, 1200, 0, 2, 'bandpass'); tone(300, 0.3, 'sine', 0.06, 0.4); }
    else if (w === 'grenade' || w === 'bomb' || w === 'cluster' || w === 'charge') { noise(0.25, 0.12, 2200, 0, 1.5, 'bandpass', 0.3); tone(320, 0.16, 'triangle', 0.06, 0.6); metal(1500, 0.12, 0.02, 2.7, 1); }
    else { noise(0.22, 0.14, 2800, 0, 1.2, 'bandpass', 0.25); tone(600, 0.14, 'triangle', 0.05, 0.5); tone(1100, 0.06, 'sine', 0.025, 0.6, 0.02); }
  },
  bounce(k, v) {
    const a = clamp(v / 14, 0.2, 1);
    if (k === 'hippo' || k === 'duck' || k === 'buoy') { tone(150, 0.32, 'sine', 0.16 * a, 2.8); tone(300, 0.2, 'triangle', 0.06 * a, 2, 0.02); }
    else if (k === 'raft' || k === 'craft' || k === 'crate' || k === 'rim' || k === 'house') { thump(220, 90, 0.12, 0.2 * a); noise(0.1, 0.2 * a, 1400, 0, 1, 'bandpass'); tone(170 + Math.random() * 40, 0.09, 'triangle', 0.08 * a, 0.6); }
    else if (k === 'cliff' || k === 'basalt') { thump(120, 50, 0.15, 0.22 * a); noise(0.18, 0.24 * a, 700); }
    else if (k === 'ice' || k === 'berg') { metal(2400 + Math.random() * 800, 0.25, 0.04 * a, 2.1, 0.6); noise(0.1, 0.12 * a, 7000, 0, 1, 'highpass'); }
    else { metal(700 + Math.random() * 300, 0.22, 0.06 * a, 1.41, 2.2); noise(0.06, 0.1 * a, 5000, 0, 1, 'highpass'); }
  },
  clank(big) { metal(380 + Math.random() * 80, big ? 0.5 : 0.3, big ? 0.12 : 0.08, 1.414, 3); metal(1250 + Math.random() * 300, 0.18, 0.05, 2.76, 1.5); thump(160, 70, 0.15, big ? 0.35 : 0.2); noise(0.12, big ? 0.3 : 0.16, 4800, 0, 1, 'highpass'); },
  splash(big) {
    noise(big ? 0.25 : 0.15, big ? 0.45 : 0.25, 2800, 0, 0.7);                 // the slap
    noise(big ? 1.1 : 0.55, big ? 0.24 : 0.12, 5000, 0.04, 0.7, 'highpass', 0.6); // spray
    thump(big ? 120 : 200, 50, 0.25, big ? 0.3 : 0.15);
    for (let i = 0; i < (big ? 7 : 3); i++) tone(350 + Math.random() * 600, 0.07, 'sine', 0.035, 2.2, 0.12 + i * 0.07 + Math.random() * 0.04);   // bubbles
  },
  boom(big) {
    thump(big ? 110 : 140, 32, big ? 1.1 : 0.7, big ? 0.7 : 0.5);
    noise(big ? 1.4 : 0.9, big ? 0.55 : 0.4, 1600, 0, 0.8);
    noise(big ? 0.25 : 0.15, 0.3, 6000, 0, 0.7, 'highpass');
    for (let i = 0; i < (big ? 9 : 5); i++) noise(0.04, 0.12, 3000 + Math.random() * 3000, 0.15 + Math.random() * (big ? 0.7 : 0.4), 2, 'bandpass');   // crackle
  },
  ko() { [660, 520, 390, 260].forEach((f, i) => tone(f, 0.13, 'square', 0.05, 0.8, i * 0.07, 0.4)); for (let i = 0; i < 5; i++) metal(600 + Math.random() * 1400, 0.2, 0.035, 2.3, 1.2, 0.08 + i * 0.06); noise(0.35, 0.22, 2500, 0.05); },
  turn(mine) { if (mine) [523, 659, 784].forEach((f, i) => tone(f, 0.14, 'triangle', 0.06, 0, i * 0.07)); else [392, 330, 294].forEach((f, i) => tone(f, 0.16, 'square', 0.04, 0, i * 0.09)); },
  beep() { tone(880, 0.05, 'square', 0.03); tone(1320, 0.05, 'square', 0.025, 0, 0.06); },
  bark() { noise(0.06, 0.08, 1800, 0, 3, 'bandpass'); tone(520, 0.07, 'square', 0.05, 0.6); tone(640, 0.09, 'square', 0.05, 0.5, 0.12); noise(0.06, 0.07, 1800, 0.12, 3, 'bandpass'); },
  horn() { for (const [f, v] of [[98, 0.08], [147, 0.06], [196, 0.04]]) { tone(f, 1.1, 'sawtooth', v, 0.98); tone(f * 1.006, 1.1, 'sawtooth', v * 0.6, 0.98); } noise(1.0, 0.05, 400); },
  whistle() { tone(1500, 0.18, 'sine', 0.06, 1.3); tone(1300, 0.3, 'sine', 0.06, 1.5, 0.22); },
  // a talking robot: a buzzy pitched blip, shaped by a moving band-pass so it sounds like syllables
  voice(who) {
    if (who === 'rivet') return SFX.bark();
    if (!AU.on || !AU.ctx) return;
    const f = (VOICE[who] || 500) * (0.88 + Math.random() * 0.28), t = AU.ctx.currentTime, o = AU.ctx.createOscillator(), bp = AU.ctx.createBiquadFilter(), g = AU.ctx.createGain();
    o.type = VOICE[who] < 220 ? 'sawtooth' : 'square'; o.frequency.setValueAtTime(f, t); o.frequency.linearRampToValueAtTime(f * (0.9 + Math.random() * 0.25), t + 0.06);
    bp.type = 'bandpass'; bp.Q.value = 3; bp.frequency.setValueAtTime(f * (2 + Math.random() * 2), t); bp.frequency.linearRampToValueAtTime(f * (1.5 + Math.random() * 3), t + 0.06);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.09, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.075);
    o.connect(bp); bp.connect(g); out(g, 0.15); o.start(t); o.stop(t + 0.1);
  },
  fuse() { noise(0.03, 0.05, 6000, 0, 2, 'highpass'); tone(1900, 0.02, 'square', 0.012); },
  coin(i) { tone(988 + (i % 4) * 120, 0.07, 'square', 0.03, 0, 0, 0.2); tone(1319 + (i % 4) * 120, 0.12, 'triangle', 0.035, 0, 0.05, 0.2); },
  buy() { [784, 988, 1175, 1568].forEach((f, i) => tone(f, 0.14, 'triangle', 0.07, 0, i * 0.06)); noise(0.3, 0.06, 8000, 0.22, 1, 'highpass'); metal(2093, 0.6, 0.03, 3.01, 0.4, 0.25); },
  star(i) { [523, 659, 784, 1046].forEach((f, j) => tone(f * (1 + i * 0.12), 0.18, 'triangle', 0.065, 0, j * 0.07)); metal(2093 * (1 + i * 0.12), 0.5, 0.02, 3.01, 0.3, 0.28); },
  win() { [523, 659, 784, 1046, 1318].forEach((f, i) => tone(f, 0.24, 'triangle', 0.08, 0, i * 0.1)); [262, 330, 392].forEach(f => tone(f, 0.9, 'sawtooth', 0.025, 1, 0.5)); },
  lose() { [392, 330, 277, 196].forEach((f, i) => tone(f, 0.32, 'sawtooth', 0.045, 0.9, i * 0.18)); tone(98, 1.2, 'sine', 0.12, 0.6, 0.7); },
  // new: remote charges, cluster bombs, Granny's patches, boss armour, storms
  stick() { noise(0.12, 0.2, 900, 0, 4, 'bandpass'); tone(260, 0.12, 'sine', 0.08, 0.5); tone(1760, 0.05, 'square', 0.025, 1, 0.12); tone(1760, 0.05, 'square', 0.025, 1, 0.24); },
  detonate() { tone(1760, 0.05, 'square', 0.04); tone(2350, 0.06, 'square', 0.04, 1, 0.05); },
  split() { for (let i = 0; i < 5; i++) { noise(0.06, 0.14, 2600, i * 0.035, 3, 'bandpass'); tone(500 + i * 120, 0.06, 'triangle', 0.04, 1.6, i * 0.035); } },
  heal() { [784, 988, 1175, 1568, 1976].forEach((f, i) => tone(f, 0.2, 'sine', 0.05, 1, i * 0.05, 0.6)); metal(2637, 0.6, 0.015, 3.01, 0.3, 0.2); },
  shed() { metal(300, 0.7, 0.12, 1.41, 3); for (let i = 0; i < 6; i++) metal(500 + Math.random() * 900, 0.18, 0.05, 2.4, 1.5, 0.12 + i * 0.07); thump(90, 40, 0.4, 0.3, 0.1); },
  thunder(delay) { const d = delay || 0; noise(0.15, 0.4, 5000, d, 0.6); thump(70, 28, 2.4, 0.5, d + 0.05); noise(2.6, 0.32, 380, d + 0.05, 0.5, 'lowpass', 0.4); for (let i = 0; i < 4; i++) noise(0.5, 0.15, 260, d + 0.4 + i * 0.35 + Math.random() * 0.2, 0.5); },
  fanfare() { [[392, 0], [523, 0.14], [659, 0.28], [784, 0.42], [659, 0.62], [784, 0.76]].forEach(([f, d]) => { tone(f, 0.22, 'square', 0.045, 0, d, 0.4); tone(f / 2, 0.22, 'triangle', 0.05, 0, d); }); [523, 659, 784, 1046].forEach(f => tone(f, 1.3, 'sawtooth', 0.02, 1, 0.9, 0.5)); thump(130, 60, 0.4, 0.3, 0.9); },
  sting() { [196, 185, 175].forEach((f, i) => { tone(f, 0.5, 'sawtooth', 0.06, 0.97, i * 0.22); tone(f * 1.5, 0.5, 'square', 0.025, 0.97, i * 0.22); }); thump(70, 35, 0.8, 0.4, 0.66); },
  pop() { tone(900, 0.08, 'sine', 0.08, 2); noise(0.05, 0.1, 3000, 0, 2, 'bandpass'); },
  roar() { noise(1.6, 0.35, 500, 0, 1.5, 'bandpass', 0.5); tone(70, 1.6, 'sawtooth', 0.12, 0.7); tone(104, 1.4, 'sawtooth', 0.08, 0.7, 0.1); thump(80, 30, 1.2, 0.4); },
  freeze() { for (let i = 0; i < 8; i++) metal(2000 + i * 300 + Math.random() * 200, 0.4, 0.025, 2.9, 0.6, i * 0.05); noise(0.6, 0.12, 8000, 0, 1, 'highpass'); },
  rumble() { noise(2.2, 0.3, 300, 0, 0.5, 'lowpass', 0.5); thump(60, 30, 2, 0.4); },
};

/* ---------------- ambience: the sea washing, gulls in the tropics, rain in the storm ---------------- */
function ambience(kind) {
  if (!AU.ctx || AU.ctx === false) return;
  const want = AU.on ? kind || null : null;
  if (AU.amb && AU.amb.kind === want) return;
  if (AU.amb) { const a = AU.amb, t = AU.ctx.currentTime; a.g.gain.cancelScheduledValues(t); a.g.gain.setTargetAtTime(0, t, 0.4); setTimeout(() => { for (const s of a.src) try { s.stop(); } catch (e) { /* already stopped */ } }, 2000); AU.amb = null; }
  if (!want) return;
  const ctx = AU.ctx, g = ctx.createGain(), src = [];
  g.gain.value = 0; g.gain.setTargetAtTime(1, ctx.currentTime, 0.8); g.connect(AU.bus);
  // waves: low-passed noise, its loudness swelling slowly
  const sea = ctx.createBufferSource(); sea.buffer = AU.nbuf; sea.loop = true; sea.playbackRate.value = 0.5;
  const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = want === 'storm' ? 700 : 450;
  const sw = ctx.createGain(); sw.gain.value = want === 'storm' ? 0.07 : 0.045;
  const lfo = ctx.createOscillator(), lg = ctx.createGain(); lfo.frequency.value = 0.12; lg.gain.value = want === 'storm' ? 0.045 : 0.03; lfo.connect(lg); lg.connect(sw.gain);
  sea.connect(lp); lp.connect(sw); sw.connect(g); sea.start(); lfo.start(); src.push(sea, lfo);
  if (want === 'storm') { const rain = ctx.createBufferSource(); rain.buffer = AU.nbuf; rain.loop = true; const hp = ctx.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 3500; const rg = ctx.createGain(); rg.gain.value = 0.03; rain.connect(hp); hp.connect(rg); rg.connect(g); rain.start(); src.push(rain); }
  if (want === 'volcano') { const rum = ctx.createBufferSource(); rum.buffer = AU.nbuf; rum.loop = true; rum.playbackRate.value = 0.25; const lp2 = ctx.createBiquadFilter(); lp2.type = 'lowpass'; lp2.frequency.value = 120; const rg = ctx.createGain(); rg.gain.value = 0.12; rum.connect(lp2); lp2.connect(rg); rg.connect(g); rum.start(); src.push(rum); }
  AU.amb = { kind: want, g, src };
}

/* ---------------- music: a little sea shanty in D dorian, scheduled a moment ahead ---------------- */
const SHANTY = {
  bpm: 132,
  // eighth notes, MIDI numbers, 0 is a rest; eight bars
  mel: [69, 69, 74, 74, 72, 69, 67, 65, 64, 65, 67, 69, 69, 0, 67, 65, 62, 62, 65, 69, 74, 74, 72, 69, 67, 64, 60, 64, 62, 0, 0, 0,
        65, 65, 69, 72, 72, 69, 72, 74, 72, 69, 67, 64, 67, 0, 67, 69, 74, 72, 69, 67, 65, 67, 69, 65, 64, 60, 64, 67, 62, 0, 0, 0],
  chords: [[50, 62, 65, 69], [48, 60, 64, 67], [50, 62, 65, 69], [48, 60, 64, 67], [41, 65, 69, 72], [48, 60, 64, 67], [50, 62, 65, 69], [45, 61, 64, 69]],
};
const midi = n => 440 * Math.pow(2, (n - 69) / 12);
function note(at, f, d, type, v, dest) {
  const o = AU.ctx.createOscillator(), g = AU.ctx.createGain(); o.type = type; o.frequency.value = f;
  g.gain.setValueAtTime(0.0001, at); g.gain.exponentialRampToValueAtTime(v, at + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, at + d);
  o.connect(g); g.connect(dest); o.start(at); o.stop(at + d + 0.05);
}
// on: play (or keep playing); soft: quieter, for cutscenes
function music(on, soft) {
  if (!AU.ctx || AU.ctx === false) return;
  const want = on && AU.on && PR().music !== false;
  const ctx = AU.ctx, M = AU.mus;
  if (!want) { if (M) { M.g.gain.setTargetAtTime(0, ctx.currentTime, 0.3); clearInterval(M.timer); const g = M.g; setTimeout(() => g.disconnect(), 1500); AU.mus = null; } return; }
  if (M) { M.g.gain.setTargetAtTime(soft ? 0.45 : 1, ctx.currentTime, 0.4); return; }
  const g = ctx.createGain(); g.gain.value = 0; g.gain.setTargetAtTime(soft ? 0.45 : 1, ctx.currentTime, 0.6); g.connect(AU.bus);
  const wet = ctx.createGain(); wet.gain.value = 0.3; g.connect(wet); wet.connect(AU.verb);
  const st = { g, step: 0, next: ctx.currentTime + 0.1 };
  const e8 = 60 / SHANTY.bpm / 2;
  st.timer = setInterval(() => {
    if (!AU.on) return;
    while (st.next < ctx.currentTime + 0.35) {
      const i = st.step % 64, bar = Math.floor(i / 8), b = i % 8, ch = SHANTY.chords[bar], m = SHANTY.mel[i], at = st.next;
      if (m) note(at, midi(m), e8 * 0.9, 'square', 0.022, g), note(at, midi(m + 12), e8 * 0.5, 'triangle', 0.012, g);
      if (b === 0 || b === 4) note(at, midi(ch[0] - (b === 4 ? -7 : 0) - 12), e8 * 1.8, 'triangle', 0.09, g);          // oom
      if (b === 2 || b === 6) for (const n of ch.slice(1)) note(at, midi(n), e8 * 0.7, 'triangle', 0.018, g);         // pah
      if (b % 2 === 1 && Math.random() < 0.7) { const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), ng = ctx.createGain(); s.buffer = AU.nbuf; f.type = 'highpass'; f.frequency.value = 7000; ng.gain.setValueAtTime(0.03, at); ng.gain.exponentialRampToValueAtTime(0.0001, at + 0.05); s.connect(f); f.connect(ng); ng.connect(g); s.start(at, Math.random()); s.stop(at + 0.06); }
      st.step++; st.next += e8;
    }
  }, 90);
  AU.mus = st;
}
// what should be playing now: the shanty on the menus (softly in cutscenes), the sea during battles
function soundscape() {
  if (!AU.ctx) return;
  const m = typeof G === 'undefined' ? 'menu' : G.mode, th = bg && bg.th;
  music(m === 'menu' || m === 'story', m === 'story');
  ambience(m === 'play' || m === 'story' ? (th && th.storm ? 'storm' : th && th.lava ? 'volcano' : 'sea') : null);
}
