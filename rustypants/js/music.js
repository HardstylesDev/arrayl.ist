/* rusty.pants: music and ambience. Still no sound files: the instruments are modelled.
   Every js/ file is a plain script sharing one top-level scope; index.html loads them in order (after audio.js).
   - Plucked strings (guitar, harp, oud, bass) are Karplus-Strong: a burst of noise in a delay line that loses a little
     brightness every pass, which is how a real string rings and dies away.
   - The electric piano, the music-box celesta and the kalimba are FM: one sine wobbling another, the way those tines do.
   - Every note is rendered once into a buffer and cached, so playing it costs almost nothing.
   - Piano, glockenspiel and steel pan are additive: a handful of decaying partials, a little out of tune with each other
     the way real ones are (piano strings are stiff, a glock bar's overtones are not multiples at all).
   - Bowed strings (violin, cello), brass (trumpet, horn) and reeds (clarinet, accordion) are played live: a saw or square
     through a filter that opens as the note speaks, with vibrato that creeps in, so held notes sing.
   - String pads and the flute are played live too (detuned saws through a filter; a sine with breath and vibrato).
   - The drums are rendered once each.
   A song is a key, a tempo, a chord progression and a band; the melody is composed from the chords (seeded, so it is
   the same tune every time) in an A and a B phrase. Each place has its own song and its own ambience; they crossfade. */
"use strict";
const MUS = { busy: 0, timer: 0, next: 0, step: 0, song: null, want: null, bus: null, verb: null, amb: null, ambKey: null, cache: new Map() };
const midiHz = m => 440 * Math.pow(2, (m - 69) / 12);

/* ---------------- the instruments: rendered into buffers ---------------- */
function mRender(len, fn) {
  const sr = AU.ctx.sampleRate, n = Math.floor(len * sr), b = AU.ctx.createBuffer(1, n, sr), d = b.getChannelData(0);
  fn(d, sr, n); return b;
}
// a plucked string: bright = how much of the pluck's high end survives, decay = how long it rings
function ksString(f, len, bright, decay) {
  return mRender(len, (d, sr, n) => {
    const N = Math.max(2, Math.round(sr / f)), buf = new Float32Array(N); let prev = 0;
    for (let i = 0; i < N; i++) { const r = Math.random() * 2 - 1; prev = prev + bright * (r - prev); buf[i] = prev; }
    let idx = 0, last = 0;
    for (let i = 0; i < n; i++) {
      const cur = buf[idx], nx = buf[(idx + 1) % N], v = decay * (0.5 * (cur + nx));
      buf[idx] = v; d[i] = cur; idx = (idx + 1) % N; last = cur;
    }
    for (let i = 0; i < 64 && i < n; i++) d[i] *= i / 64;
  });
}
// FM: a carrier at f wobbled by a modulator at f * ratio, the wobble (index) dying away faster than the note
function fmNote(f, len, ratio, index, idecay, adecay, partial) {
  return mRender(len, (d, sr, n) => {
    for (let i = 0; i < n; i++) {
      const t = i / sr, I = index * Math.exp(-t * idecay), env = Math.exp(-t * adecay) * Math.min(1, t * 400);
      let v = Math.sin(2 * Math.PI * f * t + I * Math.sin(2 * Math.PI * f * ratio * t));
      if (partial) v += partial * Math.sin(2 * Math.PI * f * 4.07 * t) * Math.exp(-t * adecay * 4);
      d[i] = v * env * 0.6;
    }
  });
}
// additive: partials [ratio, level, decay per second]; hammer: a click of noise at the start
function addNote(f, len, parts, hammer) {
  return mRender(len, (d, sr, n) => {
    // each partial is a decaying phasor turned a step each sample (no sin or exp per sample: a piano note is 9 of these)
    for (const [r, a, dec] of parts) {
      const w = 2 * Math.PI * f * r / sr; if (f * r > sr * 0.45) continue;
      const k = Math.exp(-dec / sr), cw = Math.cos(w) * k, sw = Math.sin(w) * k, m = Math.min(n, Math.ceil(sr * Math.log(2000) / dec)); let x = a, y = 0;
      for (let i = 0; i < m; i++) { d[i] += y; const nx = x * cw - y * sw; y = x * sw + y * cw; x = nx; }
    }
    if (hammer) { let lp = 0; for (let i = 0; i < Math.min(n, sr * 0.012); i++) { lp += 0.3 * ((Math.random() * 2 - 1) - lp); d[i] += lp * hammer * (1 - i / (sr * 0.012)); } }
    for (let i = 0; i < n; i++) d[i] *= 0.45 * Math.min(1, i / (sr * 0.002));
  });
}
// a piano string is stiff, so its overtones run a little sharp (B), and the high ones die first
const piano = m => { const f = midiHz(m), B = 0.0004, parts = []; for (let k = 1; k <= 9; k++) parts.push([k * Math.sqrt(1 + B * k * k), 1 / Math.pow(k, 1.25), 0.9 + k * 0.7 + f / 500]); return addNote(f, 2.6, parts, 0.25); };
const INSTR = {
  piano,
  banjo:  m => ksString(midiHz(m), 1.1, 0.99, 0.989),
  harpsi: m => { const a = ksString(midiHz(m), 1.6, 1.0, 0.995), b = ksString(midiHz(m) * 2, 1.6, 1.0, 0.994), d = a.getChannelData(0), e = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = d[i] * 0.8 + e[i] * 0.35; return a; },
  sitar:  m => { const b = ksString(midiHz(m), 2.0, 0.97, 0.9965), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) { const x = d[i] * 1.6; d[i] = (x - 0.3 * x * x * x) * 0.6 + (i > 40 ? d[i - 40] * 0.15 : 0); } return b; },
  vibes:  m => { const b = addNote(midiHz(m), 2.4, [[1, 1, 1.1], [4, 0.25, 6], [10, 0.05, 14]], 0), d = b.getChannelData(0), sr = AU.ctx.sampleRate; for (let i = 0; i < d.length; i++) d[i] *= 0.75 + 0.25 * Math.sin(2 * Math.PI * 5.5 * i / sr); return b; },
  glock:  m => addNote(midiHz(m), 1.8, [[1, 1, 2.2], [2.76, 0.45, 5], [5.4, 0.22, 9], [8.93, 0.1, 14]], 0.08),
  pan:    m => addNote(midiHz(m), 1.4, [[1, 1, 2.8], [2, 0.55, 3.6], [3.01, 0.3, 6], [4.1, 0.16, 9], [0.5, 0.12, 4]], 0.04),
  guitar: m => ksString(midiHz(m), 2.2, 0.55, 0.996),
  harp:   m => ksString(midiHz(m), 2.6, 0.85, 0.9975),
  oud:    m => ksString(midiHz(m), 1.4, 0.95, 0.993),
  bass:   m => { const b = ksString(midiHz(m), 1.4, 0.18, 0.9955), d = b.getChannelData(0), sr = AU.ctx.sampleRate, f = midiHz(m); for (let i = 0; i < d.length; i++) { const t = i / sr; d[i] = d[i] * 1.4 + 0.35 * Math.sin(2 * Math.PI * f * t) * Math.exp(-t * 2.2) * Math.min(1, t * 200); } return b; },
  epiano: m => fmNote(midiHz(m), 2.4, 1, 1.8, 3.2, 1.6, 0.25),
  celesta: m => fmNote(midiHz(m), 2.0, 3.5, 1.4, 4, 2.2, 0.3),
  kalimba: m => fmNote(midiHz(m), 1.2, 5.4, 0.9, 9, 4.5, 0.2),
  marimba: m => fmNote(midiHz(m), 0.9, 4, 0.7, 14, 6, 0),
};
// a note's buffer, if it is ready. Rendering one takes a few milliseconds, so they are never made on the spot (that
// would stutter): a missing note is queued, skipped this time, and made in the background (two per tick)
const WARM = [];
function mNote(inst, m) {
  const key = inst + m, b = MUS.cache.get(key);
  if (!b && !MUS.cache.has('q' + key)) { MUS.cache.set('q' + key, 1); WARM.push([inst, m]); }
  return b || null;
}
function warmUp(n) { for (let i = 0; i < n && WARM.length; i++) { const [inst, m] = WARM.shift(), key = inst + m; if (!MUS.cache.get(key)) MUS.cache.set(key, INSTR[inst](m)); } }
// queue every note a song can play, the moment it is chosen
function warmSong(S) {
  for (let d = -2; d < 16; d++) { const m = degMidi(S, d); if (S.arp) { mNote(S.arp[0], m); mNote(S.arp[0], m + 12); } mNote('bass', m - 24); if (INSTR[S.lead]) mNote(S.lead, m + 12); if (INSTR[S.counter]) mNote(S.counter, m); }
  if (S.bells) for (let d = 0; d < 14; d++) mNote(S.bells, degMidi(S, d, 2));
  if (S === SONGS.boss) warmBoss();
}
const DRUMS = {
  // a punchy kick: a fast pitch drop for the thump, a click on top, a sine tail underneath, a little drive to glue it
  kick:  () => mRender(0.55, (d, sr, n) => { let ph = 0; for (let i = 0; i < n; i++) { const t = i / sr, f = 48 + 170 * Math.exp(-t * 38) + 30 * Math.exp(-t * 9); ph += 2 * Math.PI * f / sr;
    const body = Math.sin(ph) * Math.exp(-t * 6.2), click = i < 90 ? (Math.random() - 0.5) * 0.9 * (1 - i / 90) + Math.sin(i * 0.9) * 0.4 * (1 - i / 90) : 0; d[i] = Math.tanh((body + click) * 1.9) * 0.9; } }),
  // the snare: two body tones (the shell), a bright rattle of noise (the wires) with a quick flam, driven a little
  snare: () => mRender(0.42, (d, sr, n) => { let lp = 0, hp = 0; for (let i = 0; i < n; i++) { const t = i / sr, r = Math.random() * 2 - 1; lp += 0.28 * (r - lp); hp = r - lp;
    const flam = t < 0.012 ? 0.6 : 1, wires = hp * 0.75 * Math.exp(-t * 11) * flam, body = (Math.sin(2 * Math.PI * 186 * t) * 0.55 + Math.sin(2 * Math.PI * 332 * t) * 0.3) * Math.exp(-t * 32);
    d[i] = Math.tanh((wires + body) * 1.6) * 0.75; } }),
  // an 808-ish hat: six square waves at clangy ratios, high-passed, gone in a moment (the open one rings on)
  hat:   () => mRender(0.09, (d, sr, n) => metal(d, sr, n, 70, 0.5)),
  ohat:  () => mRender(0.45, (d, sr, n) => metal(d, sr, n, 7.5, 0.42)),
  crash: () => mRender(1.6, (d, sr, n) => { metal(d, sr, n, 2.2, 0.36); let lp = 0; for (let i = 0; i < n; i++) { const r = Math.random() * 2 - 1; lp += 0.5 * (r - lp); d[i] += (r - lp) * 0.3 * Math.exp(-i / sr * 2.6); } }),
  shaker: () => mRender(0.12, (d, sr, n) => { let lp = 0; for (let i = 0; i < n; i++) { const t = i / sr, r = Math.random() * 2 - 1; lp += 0.6 * (r - lp); d[i] = (r - lp) * Math.sin(Math.PI * t / 0.12) * 0.42; } }),
  brush: () => mRender(0.3, (d, sr, n) => { let lp = 0; for (let i = 0; i < n; i++) { const t = i / sr, r = Math.random() * 2 - 1; lp += 0.25 * (r - lp); d[i] = lp * Math.sin(Math.PI * Math.min(1, t / 0.3)) * 0.8; } }),
  tom:   () => mRender(0.55, (d, sr, n) => { let ph = 0; for (let i = 0; i < n; i++) { const t = i / sr, f = 92 + 90 * Math.exp(-t * 16); ph += 2 * Math.PI * f / sr; d[i] = Math.tanh(Math.sin(ph) * Math.exp(-t * 5.5) * 1.5) * 0.85; } }),
  // the clap: three hands a hair apart, then the room: band-passed noise (a little resonant filter) with a tail
  clap:  () => mRender(0.36, (d, sr, n) => { let b1 = 0, b2 = 0; const w = 2 * Math.PI * 1350 / sr, q = 0.18;
    for (let i = 0; i < n; i++) { const t = i / sr, hits = [0, 0.011, 0.023].reduce((a, h) => a + (t >= h && t < h + 0.008 ? 1 : 0), 0), env = hits ? 1 : t > 0.023 ? Math.exp(-(t - 0.023) * 13) * 0.7 : 0.15;
      const x = (Math.random() * 2 - 1) * env; b1 += w * (x - b1 - q * b2); b2 += w * b1; d[i] = Math.tanh(b1 * 2.2) * 0.6; } }),
};
// the clangy metal of a hat or a cymbal: inharmonic squares, high-passed, decaying at dec
function metal(d, sr, n, dec, vol) {
  const fs = [205, 304, 369, 522, 540, 800].map(f => f * 2.1); let prev = 0, hp = 0;
  for (let i = 0; i < n; i++) { const t = i / sr; let x = 0; for (const f of fs) x += Math.sin(2 * Math.PI * f * t) > 0 ? 1 : -1; x /= 6; hp = 0.92 * (hp + x - prev); prev = x; d[i] = hp * Math.exp(-t * dec) * vol; }
}
// how loud each drum sits in the mix (the hats softer off the beat)
const DRUM_VOL = { kick: 0.72, snare: 0.42, clap: 0.34, hat: 0.17, ohat: 0.19, tom: 0.5, brush: 0.45, shaker: 0.25, crash: 0.3 };
// a drum hit (straight to the bus: the drums are what the rest pumps against)
function mHit(k, t, vol, pan, rate, wet) { mPlay(mDrum(k), t, vol, pan, rate, wet, MUS.bus); }
// the pump: on a kick, everything but the drums dips by depth and swells back over a beat
function pump(t, depth, spb) {
  if (!MUS.duck || !depth) return; const g = MUS.duck.gain;
  g.setValueAtTime(1 - depth, t); g.linearRampToValueAtTime(1 - depth * 0.35, t + spb * 1.2); g.linearRampToValueAtTime(1, t + spb * 3.4);
}
function mDrum(k) { const key = 'd:' + k; let b = MUS.cache.get(key); if (!b) { b = DRUMS[k](); MUS.cache.set(key, b); } return b; }
function mPlay(buf, t, vol, pan, rate, wet, dest) {
  if (!buf) return;
  const s = AU.ctx.createBufferSource(), g = AU.ctx.createGain(); s.buffer = buf; if (rate) s.playbackRate.value = rate;
  g.gain.value = vol; s.connect(g);
  let o = g; if (pan && AU.ctx.createStereoPanner) { const p = AU.ctx.createStereoPanner(); p.pan.value = pan; g.connect(p); o = p; }
  o.connect(dest || MUS.duck || MUS.bus); if (wet) { const w = AU.ctx.createGain(); w.gain.value = wet; o.connect(w); w.connect(MUS.verb); }
  s.start(t); s.stop(t + buf.duration + 0.05);
}
// a string section chord: three detuned saws per note through a soft filter, swelling in and out
function mPad(midis, t, len, vol) {
  const c = AU.ctx, f = c.createBiquadFilter(), g = c.createGain(); f.type = 'lowpass'; f.frequency.value = 1500; f.Q.value = 0.6;
  g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + Math.min(0.5, len * 0.3)); g.gain.setValueAtTime(vol, t + len - 0.3); g.gain.linearRampToValueAtTime(0.0001, t + len + 0.4);
  f.connect(g); g.connect(MUS.duck || MUS.bus); const w = c.createGain(); w.gain.value = 0.5; g.connect(w); w.connect(MUS.verb);
  for (const m of midis) for (const det of [-8, 0, 7]) { const o = c.createOscillator(); o.type = 'sawtooth'; o.frequency.value = midiHz(m); o.detune.value = det; o.connect(f); o.start(t); o.stop(t + len + 0.5); }
}
// the flute: a sine with a breath of noise, a soft attack, and vibrato that creeps in as the note is held
function mFlute(m, t, len, vol) {
  const c = AU.ctx, o = c.createOscillator(), o2 = c.createOscillator(), g = c.createGain(), lfo = c.createOscillator(), lg = c.createGain();
  o.type = 'sine'; o2.type = 'triangle'; o.frequency.value = midiHz(m); o2.frequency.value = midiHz(m) * 2;
  lfo.frequency.value = 5.2; lg.gain.setValueAtTime(0, t); lg.gain.linearRampToValueAtTime(midiHz(m) * 0.006, t + Math.min(0.4, len)); lfo.connect(lg); lg.connect(o.frequency);
  const g2 = c.createGain(); g2.gain.value = 0.12; o2.connect(g2); g2.connect(g); o.connect(g);
  g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + 0.06); g.gain.setValueAtTime(vol * 0.85, t + len); g.gain.linearRampToValueAtTime(0.0001, t + len + 0.14);
  g.connect(MUS.duck || MUS.bus); const w = c.createGain(); w.gain.value = 0.45; g.connect(w); w.connect(MUS.verb);
  for (const x of [o, o2, lfo]) { x.start(t); x.stop(t + len + 0.2); }
  const s = c.createBufferSource(), nf = c.createBiquadFilter(), ng = c.createGain(); s.buffer = AU.nbuf; nf.type = 'bandpass'; nf.frequency.value = midiHz(m) * 2; nf.Q.value = 2;
  ng.gain.setValueAtTime(vol * 0.25, t); ng.gain.exponentialRampToValueAtTime(0.0001, t + 0.12); s.connect(nf); nf.connect(ng); ng.connect(MUS.bus); s.start(t, Math.random()); s.stop(t + 0.15);
}

// the live voices: bowed strings, brass and reeds. osc, filter cutoff (x the note), how fast it opens, vibrato, tremolo
const LIVE = {
  violin:    { osc: ['sawtooth'], cut: 6, q: 1.2, att: 0.12, vib: [5.6, 0.007, 0.35], bow: 0.05 },
  cello:     { osc: ['sawtooth'], cut: 4, q: 1, att: 0.16, vib: [4.8, 0.006, 0.4], bow: 0.05, oct: -1 },
  clarinet:  { osc: ['square'], cut: 5, q: 0.7, att: 0.05, vib: [5, 0.003, 0.5] },
  trumpet:   { osc: ['sawtooth'], cut: 8, q: 2, att: 0.03, vib: [5.8, 0.005, 0.3], blat: 0.08 },
  horn:      { osc: ['sawtooth', 'triangle'], cut: 2.5, q: 0.8, att: 0.12, vib: [4.5, 0.003, 0.5], oct: -1 },
  accordion: { osc: ['square', 'square', 'sawtooth'], det: [-7, 7, 1200], cut: 5, q: 0.6, att: 0.04, trem: [6.2, 0.18] },
  // the electronic ones: a wide detuned supersaw lead, a hollow square lead, a sub bass (a sine with a little saw)
  supersaw:  { osc: ['sawtooth', 'sawtooth', 'sawtooth', 'sawtooth'], det: [-18, -6, 7, 19], cut: 7, q: 1.4, att: 0.012, vib: [5.5, 0.003, 0.4] },
  sqlead:    { osc: ['square', 'square'], det: [-5, 6], cut: 5, q: 3, att: 0.01, vib: [6, 0.004, 0.3] },
  subbass:   { osc: ['sine', 'sawtooth'], cut: 2.2, q: 0.7, att: 0.006, oct: -1 },
};
function mLive(kind, m, t, len, vol) {
  const V = LIVE[kind], c = AU.ctx, f = midiHz(m + 12 * (V.oct || 0)), g = c.createGain(), fl = c.createBiquadFilter(), stop = t + len + 0.35;
  fl.type = 'lowpass'; fl.Q.value = V.q;
  // the filter opens as the note speaks (brass blats open fast and bright)
  fl.frequency.setValueAtTime(f * 1.2, t); fl.frequency.linearRampToValueAtTime(Math.min(12000, f * V.cut * (V.blat ? 1.4 : 1)), t + (V.blat || V.att)); fl.frequency.linearRampToValueAtTime(Math.min(12000, f * V.cut), t + V.att + 0.15);
  g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + V.att); g.gain.setValueAtTime(vol * 0.85, t + Math.max(V.att, len - 0.05)); g.gain.linearRampToValueAtTime(0.0001, t + len + 0.25);
  fl.connect(g); g.connect(MUS.duck || MUS.bus); const w = c.createGain(); w.gain.value = 0.5; g.connect(w); w.connect(MUS.verb);
  const nodes = [];
  V.osc.forEach((type, i) => { const o = c.createOscillator(); o.type = type; o.frequency.value = f; if (V.det) o.detune.value = V.det[i] || 0; const og = c.createGain(); og.gain.value = 1 / V.osc.length; o.connect(og); og.connect(fl); nodes.push(o); });
  if (V.vib) { const l = c.createOscillator(), lg = c.createGain(); l.frequency.value = V.vib[0]; lg.gain.setValueAtTime(0, t); lg.gain.linearRampToValueAtTime(f * V.vib[1], t + Math.min(len, V.vib[2]) + 0.01); l.connect(lg); for (const o of nodes) lg.connect(o.frequency); nodes.push(l); }
  if (V.trem) { const l = c.createOscillator(), lg = c.createGain(); l.frequency.value = V.trem[0]; lg.gain.value = vol * V.trem[1]; l.connect(lg); lg.connect(g.gain); nodes.push(l); }
  for (const o of nodes) { o.start(t); o.stop(stop); }
  // the bow (or the breath) on the string: a little filtered noise at the start
  if (V.bow) { const s = c.createBufferSource(), nf = c.createBiquadFilter(), ng = c.createGain(); s.buffer = AU.nbuf; nf.type = 'bandpass'; nf.frequency.value = f * 3; nf.Q.value = 1.5; ng.gain.setValueAtTime(vol * V.bow * 4, t); ng.gain.exponentialRampToValueAtTime(0.0001, t + 0.18); s.connect(nf); nf.connect(ng); ng.connect(MUS.bus); s.start(t, Math.random()); s.stop(t + 0.2); }
}
// any voice: live, the flute, or a buffered instrument
function mVoice(inst, m, t, len, vol) {
  if (inst === 'flute') return mFlute(m, t, len, vol * 0.42);
  if (LIVE[inst]) return mLive(inst, m, t, len, vol * 0.4);
  mPlay(mNote(inst, m), t, vol, 0.15, 0, 0.4);
}

/* ---------------- the songs ---------------- */
const MAJ = [0, 2, 4, 5, 7, 9, 11], HMIN = [0, 2, 3, 5, 7, 8, 11], MIN = [0, 2, 3, 5, 7, 8, 10], DOR = [0, 2, 3, 5, 7, 9, 10], PHR = [0, 1, 4, 5, 7, 8, 10];
// key: the root (midi); prog: chord degrees, one per bar; arp/chord/bass/drum patterns are 16 steps a bar
// (arp digits: 0-3 = chord tones up from the root, 4-7 = an octave higher, '.' = rest; bass: R root, 5 fifth, O octave)
const SONGS = {
  town:    { bpm: 96,  key: 55, scale: MAJ, prog: [0, 4, 5, 3], arp: ['guitar', '0.2.4.2.1.2.4.2.'], bass: 'R.......5.......', lead: 'accordion', counter: 'clarinet', pad: 0.03, drums: { brush: '....x.......x...', shaker: 'x.x.x.x.x.x.x.x.', kick: 'x.......x.......' } },
  meadow:  { bpm: 112, key: 62, scale: MAJ, prog: [0, 3, 4, 0, 5, 3, 1, 4], arp: ['harp', '0.24.2.40.24.2.4'], bass: 'R...R...5...O...', lead: 'flute', counter: 'violin', bells: 'glock', pad: 0.025, drums: { kick: 'x...x...x...x...', snare: '....x.......x...', hat: 'x.x.x.x.x.x.x.x.' } },
  yard:    { bpm: 104, key: 52, scale: DOR, prog: [0, 3, 0, 4], arp: ['banjo', '0.2.4.2.0.2.4.2.'], bass: 'R..R..5.O..R.5..', lead: 'marimba', counter: 'horn', drums: { kick: 'x.....x...x.....', snare: '....x.......x...', hat: 'x.xxx.x.x.xxx.x.', clap: '............x...' } },
  factory: { bpm: 120, key: 57, scale: MIN, prog: [0, 0, 5, 6], arp: ['oud', '0.0.4.0.0.4.0.3.'], bass: 'RRR.RRR.5.5.RR..', lead: 'trumpet', counter: 'cello', pad: 0.02, drums: { kick: 'x...x...x...x...', snare: '....x.......x..x', hat: 'xxxxxxxxxxxxxxxx', tom: '..............x.' } },
  lab:     { bpm: 116, key: 54, scale: MIN, prog: [0, 5, 2, 6], arp: ['vibes', '0.4.2.4.1.4.2.4.'], bass: 'R.......R...5...', lead: 'celesta', counter: 'clarinet', pad: 0.025, drums: { kick: 'x.....x...x.....', snare: '....x.......x...', hat: '..x...x...x...x.' } },
  autumn:  { bpm: 88,  key: 59, scale: MIN, prog: [0, 5, 2, 6, 0, 3, 4, 4], arp: ['guitar', '0.2.1.2.4.2.1.2.'], bass: 'R.......5.......', lead: 'violin', counter: 'cello', pad: 0.035, drums: { brush: '....x.......x...', kick: 'x.........x.....' } },
  winter:  { bpm: 80,  key: 60, scale: MAJ, prog: [0, 5, 3, 4], arp: ['celesta', '4..5..6..5..4...'], bass: 'R...............', lead: 'piano', counter: 'cello', bells: 'glock', pad: 0.04, drums: { kick: 'x...............', shaker: '..x...x...x...x.' } },
  cave:    { bpm: 72,  key: 57, scale: DOR, prog: [0, 6, 0, 3], arp: ['kalimba', '0...4...2...5...'], bass: 'R...............', lead: 'pan', counter: 'horn', pad: 0.045, drums: {} },
  desert:  { bpm: 100, key: 62, scale: PHR, prog: [0, 1, 0, 6], arp: ['sitar', '0.04.20.4.0.24.1'], bass: 'R..R....R..5....', lead: 'flute', counter: 'cello', drums: { tom: 'x..x..x...x..x..', shaker: 'x.x.x.x.x.x.x.x.', clap: '....x.......x...' } },
  city:    { bpm: 84,  key: 53, scale: DOR, prog: [0, 3, 6, 2], arp: ['piano', 'x.......x..x....', 'chord7'], bass: 'R.....R.5...R...', lead: 'trumpet', counter: 'clarinet', pad: 0.02, drums: { kick: 'x.....x..x......', snare: '....x.......x...', hat: 'x.x.x.x.x.x.x.x.' } },
  harbor:  { bpm: 108, key: 62, scale: MIN, prog: [0, 6, 5, 4], swing: 0.18, arp: ['guitar', '0..2..4..2..1..2'], bass: 'R.....5.....R...', lead: 'accordion', counter: 'cello', pad: 0.03, drums: { kick: 'x.....x.....x...', tom: '...........x..x.', shaker: 'x..x..x..x..x..x' } },
  sky:     { bpm: 92,  key: 64, scale: MAJ, prog: [0, 4, 5, 3, 0, 4, 3, 4], arp: ['harp', '0.24.0.42.0.24.6'], bass: 'R.......5.......', lead: 'flute', counter: 'violin', bells: 'glock', pad: 0.045, drums: { kick: 'x.......x.......', shaker: '..x...x...x...x.', brush: '....x.......x...' } },
  // the dark places: a lonely kalimba and a cello in the mine; a harp, a flute and a horn in the forest; a harpsichord
  // and a slow cello in the castle, with a big low drum
  mine:    { bpm: 76,  key: 50, scale: PHR, prog: [0, 1, 0, 6], arp: ['kalimba', '0...2...4...2...'], bass: 'R.......R.......', lead: 'cello', counter: 'horn', pad: 0.04, drums: { tom: 'x.......x..x....', shaker: '....x.......x...' } },
  forest:  { bpm: 70,  key: 52, scale: DOR, prog: [0, 3, 6, 4], arp: ['harp', '0.2.4...0.2.5...'], bass: 'R...............', lead: 'flute', counter: 'cello', bells: 'glock', pad: 0.05, drums: { brush: '........x.......' } },
  castle:  { bpm: 84,  key: 48, scale: HMIN, prog: [0, 5, 3, 4], sparse: true, arp: ['harpsi', '0.4.2.4.1.4.2.4.'], bass: 'R.......5.......', lead: 'violin', counter: 'cello', pad: 0.04, drums: { kick: 'x...............', tom: '............x.x.' } },
  // the molten core: a slow, heavy march in the phrygian, horns over a low cello and big toms; the temple: a harp and a
  // flute over soft brushes, with a glockenspiel glinting like light through water
  // the garden: a koto-like pluck over a bright pentatonic, light and skipping; the abyss: almost nothing, a slow pan
  // flute and a cello in the deep, a glockenspiel twinkling like plankton
  // the manor: a harpsichord waltz in harmonic minor, a violin, a ticking clock; the carnival: an oom-pah accordion,
  // a trumpet and a glockenspiel, all bright and silly
  // the desert at night: a slow lonesome guitar, a clarinet like a harmonica, a cello for the wind
  nightdesert: { bpm: 70, key: 52, scale: PHR, prog: [0, 6, 5, 1], sparse: true, arp: ['guitar', '0..2..4.0..2..5.'], bass: 'R.......5.......', lead: 'clarinet', counter: 'cello', pad: 0.045, drums: { shaker: '....x.......x...', brush: 'x...............' } },
  manor:   { bpm: 90,  key: 50, scale: HMIN, prog: [0, 3, 4, 0], sparse: true, arp: ['harpsi', '0..4..2..4..1..4.'], bass: 'R.....5.....R...', lead: 'violin', counter: 'cello', bells: 'glock', pad: 0.04, drums: { brush: 'x...x...x...x...' } },
  carnival: { bpm: 126, key: 60, scale: MAJ, prog: [0, 4, 0, 4, 3, 0, 4, 0], arp: ['marimba', '0.2.4.2.0.2.4.5.'], bass: 'R...5...R...5...', lead: 'accordion', counter: 'trumpet', bells: 'glock', pad: 0.02, drums: { kick: 'x...x...x...x...', snare: '..x...x...x...x.', hat: 'x.x.x.x.x.x.x.x.' } },
  blossom: { bpm: 104, key: 62, scale: MAJ, prog: [0, 5, 3, 4], arp: ['harp', '0.2.4.2.5.4.2.4.'], bass: 'R.......5...R...', lead: 'flute', counter: 'violin', bells: 'glock', pad: 0.035, drums: { kick: 'x.......x.......', shaker: 'x.x.x.x.x.x.x.x.', clap: '....x.......x...' } },
  abyss:   { bpm: 60,  key: 45, scale: DOR, prog: [0, 6, 3, 0], sparse: true, arp: ['kalimba', '0.......4.......'], bass: 'R...............', lead: 'pan', counter: 'cello', bells: 'glock', pad: 0.06, drums: {} },
  magma:   { bpm: 80,  key: 45, scale: PHR, prog: [0, 1, 6, 5], sparse: true, arp: ['piano', '0..0..1.0..0..6.'], bass: 'R..R....R..R....', lead: 'horn', counter: 'cello', pad: 0.035, drums: { kick: 'x.......x.......', tom: '......x.....x.xx' } },
  temple:  { bpm: 72,  key: 55, scale: DOR, prog: [0, 4, 3, 0], arp: ['harp', '0.4.2.6.0.4.2.5.'], bass: 'R.......5.......', lead: 'flute', counter: 'clarinet', bells: 'glock', pad: 0.05, drums: { brush: '....x.......x...', shaker: '..x...x...x...x.' } },
  // the boss: slow and heavy. Harmonic minor (that raised 7th), i-i-VI-V that never quite comes home, low piano stabs,
  // a horn on the tune and a cello sawing away under it, a kick like a door slamming and a tom roll into every bar
  boss:    { bpm: 96,  key: 50, scale: HMIN, prog: [0, 0, 5, 4], sparse: true, arp: ['piano', '0.......0..0....'], bass: 'R.......R..R...R', lead: 'horn', counter: 'cello', pad: 0.03, drums: { kick: 'x.......x..x....', snare: '............x...', tom: '.............xxx' } },
};
/* ---------------- versions ----------------
   Every place's song comes in three versions (the boss keeps just its own, which already changes as the fight goes):
   - the original;
   - '~r' Remix: the same tune with a few notes bent, a whole step up and a little quicker, the lead and the
     counter-melody swapped, the arpeggio pushed off the beat, and swing where there was none (none where there was);
   - '~n' Night: the same tune, slower and softer: an electric piano (or a celesta) on the melody, a harp under it,
     the drums down to brushes and a shaker, a fuller string pad, no bells.
   A chapter's levels take turns between the original and the remix; Night is for the jukebox and the hub. */
const VERSIONS = { '': 'Original', '~r': 'Remix', '~n': 'Night', '~e': 'Electro', '~d': 'Drive' };
{
  const rot = (p, k) => p.slice(-k) + p.slice(0, -k);
  for (const k of Object.keys(SONGS)) {
    if (k === 'boss') continue;
    const S = SONGS[k], quiet = !Object.keys(S.drums).length;
    SONGS[k + '~r'] = Object.assign({}, S, { tune: k, vary: 0.3, key: S.key + 2, bpm: Math.round(S.bpm * 1.08), lead: S.counter || S.lead, counter: S.counter ? S.lead : S.counter,
      swing: S.swing ? 0 : 0.12, arp: S.arp && [S.arp[0], rot(S.arp[1], 2), ...S.arp.slice(2)] });
    SONGS[k + '~n'] = Object.assign({}, S, { tune: k, vary: 0.1, bpm: Math.round(S.bpm * 0.8), lead: S.lead === 'epiano' ? 'celesta' : 'epiano', bells: null, pad: (S.pad || 0.02) * 1.5,
      arp: S.arp && [S.arp[0] === 'harp' ? 'celesta' : 'harp', ...S.arp.slice(1)], drums: quiet ? {} : { brush: '....x.......x...', shaker: S.drums.shaker || '..x...x...x...x.' } });
    // Electro: the same tune as club music: four on the floor, a clap and snare on two and four, open hats on the off
    // beat, an off-beat sub bass, a supersaw on the melody, the place's own instrument plucking 16ths, the pads pumping
    // on the kick, and an 8-bar build and drop (a riser and a snare roll, then a crash)
    const arpI = S.arp ? S.arp[0] : 'harp', pluck = ['piano', 'harpsi', 'celesta', 'vibes', 'kalimba', 'marimba', 'harp', 'guitar', 'banjo', 'sitar', 'oud', 'pan'].includes(arpI) ? arpI : 'harp';
    SONGS[k + '~e'] = Object.assign({}, S, { tune: k, vary: 0.18, bpm: clamp(Math.round(S.bpm * 1.3), 118, 132), swing: 0, sparse: false, lead: 'supersaw', counter: S.lead === 'flute' ? 'violin' : S.lead,
      arp: [pluck, '0402040204020402'], bass: '..R...R...R...RO', bassInst: 'subbass', pad: (S.pad || 0.02) * 1.3, pump: 0.6, build: true, bells: S.bells,
      drums: { kick: 'x...x...x...x...', clap: '....x.......x...', snare: '....x.......x...', hat: 'xxxxxxxxxxxxxxxx', ohat: '..x...x...x...x.' } });
    // Drive: the band as it is, over an electronic kit, quicker, with a lighter pump and the build and drop
    SONGS[k + '~d'] = Object.assign({}, S, { tune: k, vary: 0.24, bpm: clamp(Math.round(S.bpm * 1.15), 96, 128), pump: 0.3, build: true, lead: quiet ? 'sqlead' : S.lead,
      drums: { kick: quiet ? 'x.......x.......' : 'x...x...x...x..x', snare: '....x.......x...', clap: quiet ? '............x...' : '....x.......x...', hat: 'x.x.x.x.x.x.x.x.', ohat: '..............x.' } });
  }
}
// a song's name in the jukebox: the place it belongs to, and the version
const songBase = k => k.split('~')[0].split('@')[0];
const songTitle = k => { const b = songBase(k); return b === 'town' ? 'Rusty Town' : b === 'boss' ? 'Boss Fight' : (THEMES[b] && THEMES[b].name) || b; };
const songVersion = k => VERSIONS[k.slice(songBase(k).length).split('@')[0]] || 'Original';
// compose the melody: two 4-bar phrases (A and B), stepping through the scale around the chord tones, landing on the
// chord on strong beats and coming home to the root at the end of B. Seeded from the song's name, so it never changes.
// A version keeps its song's tune (S.tune) and bends a share of the off-beat notes a step up or down (S.vary).
function compose(name, S) {
  const tune = S.tune || name;
  let seed = 0; for (const ch of tune) seed = (seed * 31 + ch.charCodeAt(0)) | 0;
  const r = RustyPants.mulberry(seed), rhythms = S.sparse ? [[0, 8], [0, 12], [0, 6, 8], [0]] : [[0, 4, 8, 12], [0, 6, 8, 12, 14], [0, 3, 4, 8, 10, 12], [0, 8, 12], [0, 2, 4, 6, 8, 12]];
  const phrase = bars => {
    const notes = []; let deg = 4;
    for (let b = 0; b < bars; b++) {
      const rh = rhythms[(r() * rhythms.length) | 0], chord = S.prog[b % S.prog.length];
      rh.forEach((st, i) => {
        if (st % 8 === 0) { const ct = [chord, chord + 2, chord + 4]; deg = ct.reduce((a, c) => Math.abs(c - deg) < Math.abs(a - deg) ? c : a, ct[0]) + (r() < 0.3 ? 7 : 0); }
        else deg += r() < 0.5 ? (r() < 0.5 ? 1 : -1) : (r() < 0.5 ? 2 : -2);
        deg = clamp(deg, 0, 11);
        const nextSt = rh[i + 1] === undefined ? 16 : rh[i + 1];
        notes.push({ bar: b, st, deg, len: nextSt - st });
      });
    }
    return notes;
  };
  const A = phrase(4), B = phrase(4); B[B.length - 1].deg = 7;
  if (S.vary) {
    let s2 = 7; for (const ch of name) s2 = (s2 * 31 + ch.charCodeAt(0)) | 0;
    const r2 = RustyPants.mulberry(s2);
    for (const n of [...A, ...B.slice(0, -1)]) if (n.st % 8 && r2() < S.vary) n.deg = clamp(n.deg + (r2() < 0.5 ? 1 : -1), 0, 11);
  }
  return { A, B };
}
const degMidi = (S, deg, oct) => S.key + 12 * (oct || 0) + S.scale[((deg % 7) + 7) % 7] + 12 * Math.floor(deg / 7);

/* ---------------- the jukebox ----------------
   SAVE.juke: what Rusty Town plays. mode 'town' (its own song), 'one' (song), or 'list' (a shuffle of list, a new song
   every JUKE_BARS bars); look: what the town looks like: 'town' (itself), 'song' (the song's place, see startHub) or
   'doors' (the place of the last chapter door you walked past, doorTheme: hubWalk in js/main.js). JUKE.preview: a song playing in the
   jukebox screen right now (over everything else); JUKE.cur: the song the shuffle is on. While the jukebox has a song
   on, the whole band plays (in town it is usually just a few of them). */
const JUKE = { preview: null, cur: null, from: 0 }, JUKE_BARS = 32;
function jukePick() {   // the next song in the shuffle (never the same one twice running)
  const L = SAVE.juke.list.filter(k => SONGS[k]); if (!L.length) return 'town';
  const pool = L.length > 1 ? L.filter(k => k !== JUKE.cur) : L; return pool[(Math.random() * pool.length) | 0];
}
function hubSong() {
  const J = SAVE.juke;
  if (J.mode === 'one' && SONGS[J.song]) return J.song;
  if (J.mode === 'list' && J.list.length) { if (!JUKE.cur || !SONGS[JUKE.cur]) JUKE.cur = jukePick(); return JUKE.cur; }
  // the town's own song: dressed as another place (walking past its door), it plays that place's song
  if (J.look === 'doors' && G.level && G.level.hub && G.level.theme !== 'meadow' && SONGS[G.level.theme]) return G.level.theme;
  return 'town';
}
// the place the town dresses up as
function hubTheme() {
  const J = SAVE.juke; if (J.look === 'doors') return THEMES[J.doorTheme] ? J.doorTheme : 'meadow';
  const b = songBase(hubSong()); return J.look === 'song' && THEMES[b] ? b : 'meadow';
}

/* ---------------- the sequencer ---------------- */
function musicSong() {
  if (JUKE.preview && SONGS[JUKE.preview]) return JUKE.preview;
  if (G.mode === 'story' && STORY.def) return STORY.def.theme === 'meadow' ? 'town' : STORY.def.theme;
  const lv = G.level; if (!lv || G.mode === 'menu' && !G.sim) return 'town';
  if (lv.hub) return hubSong();
  if (lv.boss) return 'boss';
  // each level of a chapter plays its own take on the chapter's tune: the original, the remix, Electro, Drive, in turn,
  // and a little higher or lower each time round (level n: a version, and a key nudge)
  const n = +(/(\d+)$/.exec(lv.id || '') || [])[1] || (lv.n || 1);
  return SONGS[lv.theme] ? levelSong(lv.theme, n) : 'town';
}
const LV_TAKES = ['', '~r', '~e', '~d'], LV_KEYS = [0, 0, 2, -1, 3, -2, 1];
function levelSong(th, n) {
  const v = LV_TAKES[(n - 1) % LV_TAKES.length], nudge = LV_KEYS[(n - 1) % LV_KEYS.length], base = th + v;
  if (!SONGS[base]) return th; if (!nudge) return base;
  const id = base + '@' + nudge;
  if (!SONGS[id]) SONGS[id] = Object.assign({}, SONGS[base], { tune: SONGS[base].tune || th, key: SONGS[base].key + nudge, hidden: true });
  return id;
}
function music() {
  if (!AU.ctx) return;
  if (!MUS.bus) {
    MUS.bus = AU.ctx.createGain(); MUS.bus.gain.value = 0;
    // a lowpass on the band, wide open until Rusty is down to his last drop of oil (then the world goes muffled)
    MUS.lpf = AU.ctx.createBiquadFilter(); MUS.lpf.type = 'lowpass'; MUS.lpf.frequency.value = 20000; MUS.lpf.Q.value = 0.9;
    MUS.bus.connect(MUS.lpf); MUS.lpf.connect(AU.musGain);
    MUS.duck = AU.ctx.createGain(); MUS.duck.gain.value = 1; MUS.duck.connect(MUS.bus);
    // a soft hall for the music (longer and smoother than the sound effects' metal room)
    const sr = AU.ctx.sampleRate, L = Math.floor(sr * 2.4), ir = AU.ctx.createBuffer(2, L, sr);
    for (let ch = 0; ch < 2; ch++) { const x = ir.getChannelData(ch); let lp = 0; for (let i = 0; i < L; i++) { lp += 0.35 * ((Math.random() * 2 - 1) - lp); x[i] = lp * Math.pow(1 - i / L, 2.6); } }
    const conv = AU.ctx.createConvolver(); conv.buffer = ir; MUS.verb = AU.ctx.createGain(); MUS.verb.gain.value = 0.4; MUS.verb.connect(conv); conv.connect(AU.musGain);
  }
  const want = AU.on && PR().mvol > 0;
  if (!want) { if (MUS.timer) { clearInterval(MUS.timer); MUS.timer = 0; MUS.bus.gain.setTargetAtTime(0, AU.ctx.currentTime, 0.2); } ambience(null); return; }
  if (MUS.timer) return;
  MUS.next = AU.ctx.currentTime + 0.15;
  MUS.timer = setInterval(musTick, 40);
}
function musTick() {
  const c = AU.ctx, now = c.currentTime;
  warmUp(1);
  // a different place: fade out, switch at the next bar, fade back in
  const want = musicSong();
  if (want !== MUS.song) {
    if (MUS.song === null) { MUS.song = want; MUS.S = SONGS[want]; warmSong(MUS.S); MUS.mel = compose(want, MUS.S); MUS.step = 0; MUS.bus.gain.setTargetAtTime(0.9, now, 0.4); }
    else if (!MUS.fading) { MUS.fading = true; MUS.bus.gain.setTargetAtTime(0, now, 0.25); warmSong(SONGS[want]); setTimeout(() => { MUS.song = want; MUS.S = SONGS[want]; MUS.mel = compose(want, MUS.S); MUS.step = 0; MUS.next = AU.ctx.currentTime + 0.1; MUS.bus.gain.setTargetAtTime(0.9, AU.ctx.currentTime, 0.5); MUS.fading = false; }, 700); }
  }
  ambience(JUKE.preview ? null : G.mode === 'play' || G.mode === 'menu' && G.sim ? (G.level && G.level.theme) : null);
  // the shuffle: after a while in town, on to the next song
  if (G.level && G.level.hub && SAVE.juke.mode === 'list' && !JUKE.preview && MUS.song === JUKE.cur && MUS.step >= JUKE_BARS * 16) JUKE.cur = jukePick();
  MUS.full = !!(JUKE.preview || (G.level && G.level.hub && MUS.song !== 'town'));
  layWatch(now);
  if (MUS.fading || !MUS.S) return;
  while (MUS.next < now + 0.2) {
    // layers change only on a bar line; then each one swells in (or dies away) over the next bar or two
    if (MUS.step % 16 === 0) layBar(MUS.next);
    for (const k in LAY.amt) LAY.amt[k] = LAY.on[k] ? Math.min(1, LAY.amt[k] + 1 / 24) : Math.max(0, LAY.amt[k] - 1 / 32);
    const S = MUS.S, spb = 60 / S.bpm / 4;
    musStep(S, MUS.step, MUS.next, spb); MUS.step++; MUS.next += spb;
  }
}
function musStep(S, i, t0, spb) {
  const st = i % 16, bar = i >> 4, busy = MUS.busy || MUS.full, deg = S.prog[bar % S.prog.length];
  const t = t0 + (st % 2 ? (S.swing || 0) * spb : 0);
  const chord = [deg, deg + 2, deg + 4, deg + 6].map(d => degMidi(S, d));
  // the bed: a string pad on every bar
  if (st === 0 && S.pad) mPad(chord.slice(0, 3).map(m => m - 12), t, spb * 16, S.pad * (busy ? 1 : 1.2));
  if (t < LAY.hushT) return;   // the band holds its breath under the victory fanfare
  // arpeggio or chord stabs
  if (S.arp) {
    const [inst, pat, mode] = S.arp, ch = pat[st];
    if (ch !== '.') {
      if (mode === 'chord' || mode === 'chord7') { for (const m of chord.slice(0, mode === 'chord7' ? 4 : 3)) mPlay(mNote(inst, m), t, 0.11, (m % 5 - 2) * 0.12, 0, 0.35); }
      else { const k = +ch, m = (k >= 4 ? 12 : 0) + chord[k % 4 === 3 ? 0 : k % 4] + (k % 4 === 3 ? 12 : 0); mPlay(mNote(inst, m), t, 0.16, (k % 3 - 1) * 0.3, 0, 0.3); }
    }
  }
  // bass
  // the build and drop (Electro and Drive): over the last bar of every eight the kick and bass hold back, a riser
  // sweeps up and the snare rolls in faster and faster; the next bar lands with a crash
  const sec = bar % 8, building = S.build && busy && sec === 7, drop = S.build && busy && sec === 0 && st === 0 && bar > 0;
  if (drop) mHit('crash', t, 0.32, 0, 0, 0.4);
  if (building && st === 0) riser(t, spb * 16, 0.07);
  if (building && (st >= 12 || (st >= 8 && st % 2 === 0) || st % 4 === 0)) mHit('snare', t, 0.12 + st * 0.016, 0, 1 + st * 0.012, 0.15);
  const b = S.bass[st]; if (b && b !== '.' && !building) { const m = chord[0] - 24 + (b === '5' ? 7 : b === 'O' ? 12 : 0); if (S.bassInst) mLive(S.bassInst, m + 12, t, spb * 1.6, (busy ? 0.24 : 0.16)); else mPlay(mNote('bass', m), t, busy ? 0.5 : 0.35, 0, 0, 0.05); }
  // drums (lighter in town and menus)
  for (const k in S.drums) { const p = S.drums[k]; if (p[st] !== 'x' || (building && (k === 'kick' || k === 'snare' || k === 'clap'))) continue; if (k === 'kick' && (busy || st === 0)) pump(t, S.pump || 0.12, spb); if ((busy || k === 'brush' || k === 'shaker' || (k === 'kick' && st === 0))) mHit(k, t, (DRUM_VOL[k] || 0.45) * (k === 'hat' && st % 4 ? 0.6 : 1) * (busy ? 1 : 0.6), k === 'hat' ? 0.3 : k === 'shaker' ? -0.3 : 0, k === 'hat' ? 1 + (st % 4) * 0.02 : 0, k === 'snare' || k === 'clap' ? 0.25 : 0.05); }
  // the melody: A, A, B, then a bar or two of breathing room (in levels; in town only now and then)
  const section = (bar >> 2) % 4, mel = section === 2 ? MUS.mel.B : section === 3 ? null : MUS.mel.A;
  if (mel && (busy || section === 2)) for (const n of mel) if (n.bar === bar % 4 && n.st === st) {
    const m = degMidi(S, n.deg, 1), len = n.len * spb * 0.95;
    mVoice(S.lead, m, t, len, 0.17);
  }
  // the counter-melody: long notes on the chord, under the tune (a third or a root, walking a little)
  if (S.counter && busy && (st === 0 || st === 8)) { const d = deg + (st === 8 ? (bar % 2 ? 2 : 4) : 0), m = degMidi(S, d); mVoice(S.counter, m, t, spb * 7.6, section === 3 ? 0.16 : 0.1); }
  // bells: a sparkle at the start of every other bar
  if (S.bells && st === 0 && bar % 2 === 1) for (const [k, d] of [[0, deg + 4], [2, deg + 2], [4, deg + 7]]) mPlay(mNote(S.bells, degMidi(S, d, 2)), t + k * spb, 0.05, 0.35, 0, 0.5);
  layStep(S, st, t, spb, chord, deg);
}

// a riser: white noise through a band-pass sweeping up over len (the build before a drop)
function riser(t, len, vol) {
  const c = AU.ctx, s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(); s.buffer = AU.nbuf; s.loop = true;
  f.type = 'bandpass'; f.Q.value = 3; f.frequency.setValueAtTime(300, t); f.frequency.exponentialRampToValueAtTime(7000, t + len);
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + len * 0.95); g.gain.linearRampToValueAtTime(0.0001, t + len + 0.05);
  s.connect(f); f.connect(g); g.connect(MUS.bus); const w = c.createGain(); w.gain.value = 0.4; g.connect(w); w.connect(MUS.verb); s.start(t); s.stop(t + len + 0.1);
}
/* ---------------- the music follows the game ----------------
   Every tick layWatch() reads the game (cheaply, and only in play) and decides what the band *wants*:
   - tense: Rusty is within a fifth of the way to the door (as the crow flies, so a last storey counts): 16th hats or a
     shaker, a kick on every beat, the bass pulsing in octaves, a high counter-line on the arp instrument
   - low:   one drop of oil left: the band goes muffled (a lowpass on the bus) and a heartbeat thumps under it
   - p2:    a boss below half health: the song steps up a semitone, double-time drums, busier piano, horn and trumpet stabs
   - won:   the boss is scrap: the same tune in the major (a Picardy third), quiet, after a fanfare
   layBar() commits those wants only on a bar line, and each layer's notes swell in over a bar or two (LAY.amt), so
   nothing ever cuts off mid-note. Stings (the boss waking, its weak point opening, its death) land on the next 16th.
   MUS.layers is the live state, for poking at in the console. */
const BOSS_P2 = Object.assign({}, SONGS.boss, { tag: 'p2', key: SONGS.boss.key + 1, arp: ['piano', '0.0.0..00.0.0..0'], bass: 'R.R.R.R.R.R.R.OO',
  drums: { kick: 'x...x...x..xx...', snare: '....x.......x...', hat: 'x.x.x.x.x.x.x.x.', tom: '.............xxx' } });
const BOSS_WON = Object.assign({}, SONGS.boss, { tag: 'won', scale: MAJ, arp: ['piano', '0...4...2...4...'], bass: 'R.......5.......', pad: 0.04, drums: { kick: 'x...............' } });
const LAY = MUS.layers = { want: { tense: 0, low: 0, p2: 0, won: 0 }, on: { tense: 0, low: 0, p2: 0, won: 0 }, amt: { tense: 0, low: 0, p2: 0 },
  sim: null, D0: 0, boss: null, openT: 0, hushT: 0, lpOn: 0, stings: 0, log: [] };
function layLog(s) { LAY.log.push((AU.ctx ? AU.ctx.currentTime.toFixed(1) : '-') + ' ' + s); if (LAY.log.length > 40) LAY.log.shift(); }
function warmBoss() {
  warmSong(BOSS_P2); warmSong(BOSS_WON);
  for (const S of [SONGS.boss, BOSS_P2]) for (let d = 0; d < 15; d++) mNote('glock', degMidi(S, d, 2));
  const k = SONGS.boss.key; for (const m of [k - 12, k - 5, k, k + 4, k + 7, k + 12]) mNote('piano', m); for (const m of [k + 24, k + 28, k + 31, k + 36]) mNote('glock', m); mNote('bass', k - 24);
}
function layWatch(now) {
  const w = LAY.want, s = G.sim;
  // paused or the menu over a level: no heartbeat or tension, but remember the boss so nothing re-stings on return
  if (G.mode === 'menu' && s) { w.tense = w.low = 0; return; }
  if (G.mode !== 'play' || !s || !s.P || !s.L) { w.tense = w.low = w.p2 = w.won = 0; LAY.sim = null; LAY.boss = null; return; }
  const P = s.P, L = s.L, f = s.boss, play = s.state === 'play';
  if (LAY.sim !== s) {   // a new run: measure the level, and take the boss as it is (no stings for what already happened)
    LAY.sim = s; const a = L.start, d = L.door; LAY.D0 = a && d ? Math.hypot(d.x - a.x, d.y - a.y) : 0;
    LAY.boss = f ? { awake: f.awake, open: f.open, dead: f.dead } : null;
  }
  if (!f && L.door && LAY.D0 > 300 && play) { const d = Math.hypot(L.door.x - P.x, L.door.y - P.y); if (d < LAY.D0 * 0.2) w.tense = 1; else if (d > LAY.D0 * 0.27) w.tense = 0; }
  else w.tense = 0;
  w.low = play && P.hp > 0 && P.hp <= 1 ? 1 : 0;
  if (f) {
    const b = LAY.boss || (LAY.boss = { awake: f.awake, open: f.open, dead: f.dead });
    if (f.awake && !b.awake && !f.dead) sting('wake');
    if (f.open && !b.open && f.awake && !f.dead && now > LAY.openT) { sting('open'); LAY.openT = now + 2.5; }
    if (f.dead && !b.dead) sting('win');
    b.awake = f.awake; b.open = f.open; b.dead = f.dead;
    w.p2 = f.awake && !f.dead && f.hp <= f.max / 2 ? 1 : 0; w.won = f.dead ? 1 : 0;
  } else w.p2 = w.won = 0;
}
function layBar(t) {
  const on = LAY.on, w = LAY.want;
  for (const k in w) if (on[k] !== w[k]) { on[k] = w[k]; layLog(k + (w[k] ? ' on' : ' off')); }
  if (MUS.lpf && LAY.lpOn !== on.low) { LAY.lpOn = on.low; MUS.lpf.frequency.cancelScheduledValues(t); MUS.lpf.frequency.setTargetAtTime(on.low ? 900 : 20000, t, on.low ? 0.6 : 0.9); }
  if (MUS.song === 'boss') { const v = on.won ? BOSS_WON : on.p2 ? BOSS_P2 : SONGS.boss; if (MUS.S !== v) { MUS.S = v; layLog('boss song ' + (v.tag || 'base')); } }
}
function layStep(S, st, t, spb, chord, deg) {
  const a = LAY.amt;
  if (a.tense > 0 && MUS.busy) {
    const v = a.tense, perc = S.drums.hat ? 'hat' : 'shaker', has = (k, i) => S.drums[k] && S.drums[k][i] === 'x';
    if (!has(perc, st)) mHit(perc, t, (st % 4 === 0 ? 0.2 : st % 2 ? 0.08 : 0.13) * v, perc === 'hat' ? 0.3 : -0.3, perc === 'hat' ? 1.06 : 0, 0.05);
    if (st % 4 === 0 && !has('kick', st)) { mHit('kick', t, 0.5 * v, 0, 0, 0.05); pump(t, (S.pump || 0.12) * v, spb); }
    if (st % 2 === 0 && S.bass[st] === '.') mPlay(mNote('bass', chord[0] - 24 + (st % 4 === 2 ? 12 : 0)), t, 0.22 * v, 0, 0, 0.05);
    if (S.arp && st % 4 === 2) mPlay(mNote(S.arp[0], degMidi(S, deg + [7, 4, 6, 2][st >> 2], 1)), t, 0.08 * v, 0.4, 0, 0.4);
  }
  // a heartbeat: lub on the beat, dub a 16th after
  if (a.low > 0 && st % 4 < 2) mHit('kick', t, (st % 4 ? 0.32 : 0.55) * a.low, 0, st % 4 ? 0.72 : 0.62, 0);
  // the boss's second half: horn swells on the bar, trumpet stabs pushing the off-beats
  if (a.p2 > 0 && MUS.song === 'boss' && MUS.busy) {
    if (st === 0) for (const d of [deg, deg + 2, deg + 4]) mLive('horn', degMidi(S, d, 1), t, spb * 5, 0.045 * a.p2);
    if (st === 6 || st === 10) for (const d of [deg, deg + 4]) mLive('trumpet', degMidi(S, d), t, spb * 1.2, 0.04 * a.p2);
  }
}
// stings: one-off hits on top of the song, on the next 16th so they sit in time
function sting(kind) {
  LAY.stings++; layLog('sting ' + kind);
  if (!MUS.S || MUS.fading || !MUS.bus || !AU.ctx) return;
  const c = AU.ctx, t = Math.max(MUS.next, c.currentTime + 0.03), S = MUS.S, spb = 60 / S.bpm / 4, k = S.key;
  if (kind === 'wake') {   // a door slamming in a cathedral: a huge low hit, a low minor cluster, horns swelling up
    mHit('kick', t, 0.72, 0, 0.6, 0.3); mHit('tom', t, 0.45, 0, 0.5, 0.45); mHit('ohat', t, 0.22, 0, 0.7, 0.5);
    mPlay(mNote('bass', k - 24), t, 0.4, 0, 0, 0.1); for (const m of [k - 12, k - 5, k]) mPlay(mNote('piano', m), t, 0.17, 0, 0, 0.5);
    for (const m of [k + 12, k + 15, k + 19]) mLive('horn', m, t, spb * 12, 0.06);
  } else if (kind === 'open') {   // a glint: the chord rising on the glockenspiel, and a clap
    const deg = S.prog[(MUS.step >> 4) % S.prog.length];
    [deg, deg + 2, deg + 4, deg + 7].forEach((d, i) => mPlay(mNote('glock', degMidi(S, d, 2)), t + i * spb, 0.075, 0.3 - i * 0.2, 0, 0.5));
    mHit('clap', t, 0.3, 0, 0, 0.3);
  } else if (kind === 'win') {   // ta-ta-ta-taaa, landing on the major (the Picardy third), the band dropping out for a bar
    const r = SONGS.boss.key; LAY.hushT = t + spb * 16;
    [0, 1, 2].forEach(i => mLive('trumpet', r + 19, t + i * spb * 1.33, spb * 1.1, 0.08));
    const T = t + spb * 4; mLive('trumpet', r + 24, T, spb * 8, 0.08); mLive('trumpet', r + 16, T, spb * 8, 0.06);
    mHit('kick', T, 0.8, 0, 0.8, 0.2); mHit('ohat', T, 0.3, 0, 0.8, 0.5); mPlay(mNote('bass', r - 24), T, 0.5, 0, 0, 0.1);
    for (const m of [r, r + 4, r + 7, r + 12]) mPlay(mNote('piano', m), T, 0.12, (m - r) * 0.03, 0, 0.5);
    [24, 28, 31, 36].forEach((d, i) => mPlay(mNote('glock', r + d), T + (i + 1) * spb, 0.06, 0.3, 0, 0.6));
  }
}

/* ---------------- ambience: the sound of each place ----------------
   A continuous bed (filtered noise: rain, wind, surf, hum) plus little events now and then (drips, gulls, birds). */
const AMB = {
  meadow:  { bed: [['lowpass', 500, 0.012]], ev: 'bird' },
  autumn:  { bed: [['lowpass', 700, 0.03]], ev: 'leaf' },
  winter:  { bed: [['lowpass', 900, 0.045, 0.15]] },
  sky:     { bed: [['lowpass', 1100, 0.04, 0.1]], ev: 'bird' },
  desert:  { bed: [['bandpass', 1400, 0.025, 0.12]] },
  cave:    { bed: [['lowpass', 180, 0.05]], ev: 'drip' },
  city:    { bed: [['bandpass', 3000, 0.04], ['lowpass', 200, 0.04]] },
  harbor:  { bed: [['bandpass', 2600, 0.045], ['lowpass', 380, 0.05, 0.12]], ev: 'gull' },
  factory: { bed: [['lowpass', 120, 0.06]], ev: 'clank' },
  yard:    { bed: [['lowpass', 600, 0.025, 0.1]], ev: 'creak' },
  lab:     { bed: [['bandpass', 120, 0.03]], ev: 'beep' },
  mine:    { bed: [['lowpass', 140, 0.06], ['bandpass', 900, 0.008]], ev: 'pick' },
  forest:  { bed: [['lowpass', 600, 0.035, 0.12]], ev: 'owl' },
  castle:  { bed: [['lowpass', 220, 0.04], ['bandpass', 2600, 0.01, 0.2]], ev: 'crackle' },
  nightdesert: { bed: [['bandpass', 1400, 0.02, 0.12], ['lowpass', 200, 0.03]], ev: 'owl' },
  manor:   { bed: [['lowpass', 260, 0.04, 0.12]], ev: 'creak' },
  carnival: { bed: [['bandpass', 900, 0.03, 0.12]], ev: 'bird' },
  blossom: { bed: [['lowpass', 1100, 0.035, 0.1]], ev: 'bird' },
  abyss:   { bed: [['lowpass', 110, 0.07], ['lowpass', 500, 0.02, 0.08]], ev: 'drip' },
  magma:   { bed: [['lowpass', 90, 0.07], ['bandpass', 1800, 0.012, 0.15]], ev: 'crackle' },
  temple:  { bed: [['lowpass', 420, 0.04, 0.1]], ev: 'drip' },
};
function ambience(theme) {
  if (theme === MUS.ambKey) { ambEvent(); return; }
  if (MUS.amb) { const old = MUS.amb; for (const n of old.nodes) { try { n.g.gain.setTargetAtTime(0, AU.ctx.currentTime, 0.4); setTimeout(() => { try { n.s.stop(); } catch (e) { /* gone */ } }, 1500); } catch (e) { /* gone */ } } }
  MUS.amb = null; MUS.ambKey = theme;
  const A = theme && AMB[theme]; if (!A || !AU.on) return;
  const c = AU.ctx, nodes = [];
  for (const [kind, freq, vol, wob] of A.bed) {
    const s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(); s.buffer = AU.nbuf; s.loop = true; s.playbackRate.value = 0.7 + Math.random() * 0.3;
    f.type = kind; f.frequency.value = freq; f.Q.value = kind === 'bandpass' ? 0.7 : 0.5; g.gain.value = 0; g.gain.setTargetAtTime(vol, c.currentTime, 0.8);
    if (wob) { const l = c.createOscillator(), lg = c.createGain(); l.frequency.value = wob; lg.gain.value = freq * 0.6; l.connect(lg); lg.connect(f.frequency); l.start(); }
    s.connect(f); f.connect(g); g.connect(AU.musGain); s.start(); nodes.push({ s, g });
  }
  MUS.amb = { nodes, ev: A.ev, next: c.currentTime + 1 };
}
function ambEvent() {
  const A = MUS.amb; if (!A || !A.ev || AU.ctx.currentTime < A.next) return;
  const c = AU.ctx, t = c.currentTime + 0.05, d = AU.musGain;
  if (A.ev === 'drip') { tone(1400 + Math.random() * 900, 0.12, 'sine', 0.03, 0.55, 0, 0.8, d, t); A.next = t + 0.6 + Math.random() * 1.8; }
  else if (A.ev === 'bird') { const f = 2400 + Math.random() * 1200; for (let k = 0; k < 3; k++) tone(f * (1 + k * 0.08), 0.07, 'sine', 0.012, 1.25, k * 0.09, 0.3, d, t + k * 0.09); A.next = t + 2 + Math.random() * 4; }
  else if (A.ev === 'gull') { tone(1500, 0.35, 'sawtooth', 0.008, 0.55, 0, 0.5, d, t); tone(1350, 0.3, 'sawtooth', 0.007, 0.55, 0.4, 0.5, d, t + 0.4); A.next = t + 4 + Math.random() * 6; }
  else if (A.ev === 'clank') { noise(0.25, 0.03, 1600, 0, 6, 'bandpass', 0.8, d, t); tone(240, 0.3, 'square', 0.008, 0.9, 0, 0.6, d, t); A.next = t + 2.5 + Math.random() * 4; }
  else if (A.ev === 'creak') { tone(180 + Math.random() * 80, 0.6, 'sawtooth', 0.006, 1.3, 0, 0.5, d, t); A.next = t + 4 + Math.random() * 6; }
  else if (A.ev === 'beep') { tone(1800, 0.06, 'square', 0.006, 1, 0, 0.3, d, t); tone(2400, 0.06, 'square', 0.006, 1, 0.1, 0.3, d, t + 0.1); A.next = t + 3 + Math.random() * 5; }
  // a pickaxe far down the tunnels; an owl; a torch crackling and a far-off door
  else if (A.ev === 'pick') { for (let k = 0; k < 3; k++) { noise(0.05, 0.03, 3200, 0, 8, 'bandpass', 0.9, d, t + k * 0.38); tone(1900, 0.05, 'triangle', 0.01, 1, 0, 0.9, d, t + k * 0.38); } A.next = t + 4 + Math.random() * 6; }
  else if (A.ev === 'owl') { tone(420, 0.28, 'sine', 0.02, 0.9, 0, 0.7, d, t); tone(400, 0.5, 'sine', 0.02, 0.88, 0, 0.7, d, t + 0.4); A.next = t + 5 + Math.random() * 8; }
  else if (A.ev === 'crackle') { for (let k = 0; k < 4; k++) noise(0.03, 0.02, 4000, 0, 2, 'highpass', 0.3, d, t + Math.random() * 0.4); if (Math.random() < 0.15) tone(90, 1.2, 'sawtooth', 0.01, 0.8, 0, 0.9, d, t); A.next = t + 0.8 + Math.random() * 2; }
  else if (A.ev === 'leaf') { noise(0.4, 0.02, 3000, 0, 1, 'highpass', 0.6, d, t); A.next = t + 1.5 + Math.random() * 3; }
}
