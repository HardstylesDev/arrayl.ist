/* rusty.pants: art: the canvas, theme palettes, generated textures, parallax backdrops and every sprite (all procedural).
   Every js/ file is a plain script sharing one top-level scope; index.html loads them in order. */
"use strict";
const cvs = $('#game'), CTX0 = cvs.getContext('2d');
// everything draws on ctx; drawInto points it at a cache canvas for a moment, so the same art code can fill a cache
let ctx = CTX0;
function drawInto(g, fn) { const was = ctx; ctx = g; try { fn(); } finally { ctx = was; } }
let W = 0, H = 0, DPR = 1;
// on a machine that cannot keep up, frame() steps the resolution down (DPR_DROP); picking a quality starts again
const DPR_AUTO = { drop: 0, q: null, n: 0, slow: 0 };
function resize() {
  const q = PR().quality; if (DPR_AUTO.q !== q) { DPR_AUTO.q = q; DPR_AUTO.drop = 0; }
  DPR = Math.max(1, Math.min(window.devicePixelRatio || 1, q === 'high' ? 2 : q === 'medium' ? 1.5 : 1) - DPR_AUTO.drop);
  W = window.innerWidth; H = window.innerHeight;
  cvs.width = Math.round(W * DPR); cvs.height = Math.round(H * DPR);
  dropCaches();
}
const INK = '#1c1226';
const TAU = Math.PI * 2;

/* ---------------- theme palettes ---------------- */
const THEMES = {
  meadow: { sky: ['#2fa8f0', '#5cc6ff', '#a8e6ff', '#fff1c8'], sun: '#fff3a0', glow: 'rgba(255,250,210,', far: '#8fc6e6', mid: '#7fcf6a', near: '#4a9a44', haze: 'rgba(255,255,255,0.10)',
          tex: 'dirt', btex: 'stone', edge: '#5cc84c', edge2: '#b6f08a', neon: '#eaffb8', ring: '#c48a45', name: 'Green Valley', bright: true },
  yard: { sky: ['#1d1236', '#5a2456', '#d8603a', '#ffbe6a'], sun: '#ffe7a8', glow: 'rgba(255,170,90,', far: '#57284e', mid: '#3c1d3a', near: '#28142a', haze: 'rgba(255,150,90,0.16)',
          tex: 'rust', block: 'plate', edge: '#e07a35', edge2: '#ffb066', neon: '#49f0ff', name: 'The Scrapyard' },
  factory: { sky: ['#140a10', '#2c1214', '#5e1f14', '#a8401c'], sun: '#ff9a3a', glow: 'rgba(255,110,40,', far: '#2e1618', mid: '#21100f', near: '#150a0a', haze: 'rgba(255,90,30,0.14)',
          tex: 'steel', block: 'plate', edge: '#ffb03a', edge2: '#ffe08a', neon: '#ff6a2e', name: 'The Assembly Line' },
  lab: { sky: ['#0b2433', '#16506a', '#6fbfd2', '#e4fbff'], sun: '#ffffff', glow: 'rgba(200,250,255,', far: '#9bd2df', mid: '#5fa6b8', near: '#2a5868', haze: 'rgba(230,252,255,0.18)',
          tex: 'tile', block: 'tile', edge: '#dff8ff', edge2: '#ffffff', neon: '#ff4fa8', name: 'Megacorp Labs' },
  cave: { sky: ['#07050f', '#120d24', '#231a40', '#33255a'], sun: '#b08cff', glow: 'rgba(150,110,255,', far: '#1c1530', mid: '#140f24', near: '#0c0918', haze: 'rgba(130,100,220,0.14)',
          tex: 'rock', btex: 'crystal', edge: '#8a6ad8', edge2: '#c9b0ff', neon: '#7ff6ff', ring: '#5a4a8a', name: 'Crystal Caverns' },
  desert: { sky: ['#3f7fd0', '#86bff0', '#ffd8a0', '#ffe9c4'], sun: '#fff3a0', glow: 'rgba(255,230,170,', far: '#e8b878', mid: '#d39050', near: '#a86a34', haze: 'rgba(255,214,150,0.16)',
          tex: 'sand', btex: 'sandstone', wood: true, edge: '#f0c878', edge2: '#ffe6b0', neon: '#ffe9a0', ring: '#a86a34', name: 'Rust Dunes' },
  city: { sky: ['#07061a', '#171039', '#3c1a5a', '#a03a78'], sun: '#fff6e0', glow: 'rgba(255,80,170,', far: '#251a44', mid: '#170f30', near: '#0e0a20', haze: 'rgba(255,70,160,0.12)',
          tex: 'roof', btex: 'brick', edge: '#ff4fa8', edge2: '#ffb0d8', neon: '#49f0ff', ring: '#4a3a6a', name: 'Neon Sprawl' },
  harbor: { sky: ['#141c3c', '#2e3a66', '#b8604c', '#ffa070'], sun: '#ffcf90', glow: 'rgba(255,150,100,', far: '#283050', mid: '#1c2240', near: '#10142a', haze: 'rgba(255,140,100,0.12)',
          tex: 'planks', btex: 'brick', wood: true, edge: '#a07850', edge2: '#d8b080', neon: '#ffd27a', ring: '#5a4a3a', name: 'Rainy Harbor' },
  sky: { sky: ['#1c2870', '#5464c8', '#ff9ab8', '#ffe2b4'], sun: '#fff3c0', glow: 'rgba(255,200,220,', far: '#f6ecff', mid: '#cdb8ec', near: '#9c86c8', haze: 'rgba(255,232,250,0.16)',
          tex: 'cloudstone', btex: 'marble', wood: true, edge: '#ffd27a', edge2: '#fff2c0', neon: '#9ee6ff', ring: '#b8a0d8', name: 'Sky Isles' },
  autumn: { sky: ['#3a64ad', '#7d9fd0', '#f4b871', '#ffdca6'], sun: '#ffcf70', glow: 'rgba(255,186,100,', far: '#c98a62', mid: '#b0532c', near: '#7a3420', haze: 'rgba(255,196,130,0.14)',
          tex: 'loam', btex: 'stone', wood: true, edge: '#d8742a', edge2: '#ffb84a', neon: '#ffe3a8', ring: '#8a5a32', name: 'Maple Hollow',
          tuft: '#c9a04a', leaves: ['#e8562a', '#f2a03a', '#ffd23f', '#b8402a'] },
  winter: { sky: ['#5f82b0', '#9dbad8', '#d6e6f2', '#f6fbff'], sun: '#ffffff', glow: 'rgba(235,246,255,', far: '#bccfe2', mid: '#8faac6', near: '#5c7896', haze: 'rgba(255,255,255,0.24)',
          tex: 'snow', btex: 'ice', wood: true, edge: '#ffffff', edge2: '#e4f3ff', neon: '#9ee6ff', ring: '#7a96b4', name: 'Frostbite Peaks' },
  mine: { sky: ['#060403', '#120c08', '#21160e', '#2e1e12'], sun: '#ffb04a', glow: 'rgba(255,170,80,', far: '#1c130c', mid: '#140d08', near: '#0b0705', haze: 'rgba(255,150,70,0.12)',
          tex: 'minerock', btex: 'timber', wood: true, edge: '#8a6a44', edge2: '#c8a070', neon: '#ffc060', ring: '#5a4028', name: 'The Deep Mine' },
  forest: { sky: ['#03060a', '#081420', '#10283a', '#1c3c4a'], sun: '#e8f4ff', glow: 'rgba(160,220,255,', far: '#0e2230', mid: '#0a1a20', near: '#061014', haze: 'rgba(120,230,200,0.12)',
          tex: 'forestsoil', btex: 'bark', wood: true, edge: '#3a7a52', edge2: '#7ad89a', neon: '#7affd0', ring: '#2a4a3a', name: 'Witchwood', tuft: '#3a8a5a' },
  castle: { sky: ['#05040a', '#0e0a18', '#1c1428', '#2a1e36'], sun: '#dde6ff', glow: 'rgba(255,150,80,', far: '#1a1424', mid: '#120e1a', near: '#0a0810', haze: 'rgba(255,140,80,0.10)',
          tex: 'castlestone', btex: 'flagstone', edge: '#8a8098', edge2: '#c8c0d8', neon: '#ffb04a', ring: '#4a3a5a', name: 'Castle Rustmoor' },
  manor: { sky: ['#04020a', '#0c0618', '#180c26', '#221232'], sun: '#e8e0ff', glow: 'rgba(200,170,255,', far: '#160c22', mid: '#0e0818', near: '#06040c', haze: 'rgba(200,160,255,0.10)',
          tex: 'floorboards', btex: 'wallpaper', wood: true, edge: '#6a4a5a', edge2: '#c89ab0', neon: '#ffd27a', ring: '#3a2a3a', name: 'Hollow Manor' },
  carnival: { sky: ['#4a3a9a', '#c86a9a', '#ffa87a', '#ffe0a0'], sun: '#fff0c0', glow: 'rgba(255,220,160,', far: '#8a5a9a', mid: '#6a3a6a', near: '#3a2040', haze: 'rgba(255,200,160,0.2)',
          tex: 'boardwalk', btex: 'candy', wood: true, edge: '#ff4f5f', edge2: '#ffd23f', neon: '#fff0a0', ring: '#8a4a2a', name: 'Carnival of Gears', bright: true },
  blossom: { sky: ['#6ab4f0', '#a6d6fa', '#ffe0ee', '#fff6fa'], sun: '#fffbe8', glow: 'rgba(255,236,244,', far: '#f0c4dc', mid: '#d89ac0', near: '#9a6a8a', haze: 'rgba(255,225,240,0.22)',
          tex: 'petalsoil', btex: 'paver', edge: '#7ac86a', edge2: '#c8f0a0', neon: '#ffd6ea', ring: '#b07a5a', name: 'Blossom Gardens', bright: true, tuft: '#7ac86a', leaves: ['#ffb8d8', '#ff8ac0', '#ffe0ee', '#ffffff'] },
  abyss: { sky: ['#000206', '#020610', '#041020', '#06182e'], sun: '#8ae8ff', glow: 'rgba(80,200,255,', far: '#06142a', mid: '#040c1c', near: '#020610', haze: 'rgba(80,200,255,0.10)',
          tex: 'abyssrock', btex: 'coral', edge: '#2a4a6a', edge2: '#5ae8ff', neon: '#5ae8ff', ring: '#1a3a5a', name: 'The Abyss' },
  nightdesert: { sky: ['#03040e', '#0a1028', '#1c2448', '#2e3058'], sun: '#f2eedc', glow: 'rgba(170,190,255,', far: '#262a4a', mid: '#1c1e36', near: '#121226', haze: 'rgba(150,170,255,0.10)', sand: '#2a2c4a',
          tex: 'sand', btex: 'sandstone', wood: true, edge: '#8a8aa8', edge2: '#c8c8e0', neon: '#ffd27a', ring: '#4a3a5a', name: 'Night Canyon' },
  magma: { sky: ['#0a0302', '#1c0604', '#340c06', '#4a1608'], sun: '#ff7a2a', glow: 'rgba(255,110,40,', far: '#240806', mid: '#170503', near: '#0c0302', haze: 'rgba(255,90,30,0.14)',
          tex: 'basalt', btex: 'obsidian', edge: '#6a2a18', edge2: '#ff8a3a', neon: '#ff9a4a', ring: '#5a2010', name: 'The Molten Core' },
  temple: { sky: ['#02080a', '#041418', '#08262a', '#0e3a3a'], sun: '#bffff0', glow: 'rgba(120,255,220,', far: '#0a2224', mid: '#061618', near: '#030c0e', haze: 'rgba(110,240,210,0.12)',
          tex: 'templestone', btex: 'goldtile', edge: '#4a8a7a', edge2: '#9affe0', neon: '#7affe0', ring: '#2a5a50', name: 'The Sunken Temple', tuft: '#3a8a6a' },
};

/* ---------------- tiny seeded random for repeatable art ---------------- */
function srnd(seed) { let a = seed | 0; return () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

/* ---------------- generated textures (patterns) ---------------- */
const TEX = {};
function makeTex(kind) {
  const S = 256, c = document.createElement('canvas'); c.width = c.height = S; const g = c.getContext('2d'), r = srnd(kind.length * 99 + 7);
  const blot = (cols, n, rmin, rmax, a) => { for (let i = 0; i < n; i++) { g.globalAlpha = a * (0.5 + r() * 0.5); g.fillStyle = cols[(r() * cols.length) | 0]; g.beginPath(); const x = r() * S, y = r() * S, rr = rmin + r() * (rmax - rmin); for (const dx of [-S, 0, S]) for (const dy of [-S, 0, S]) { g.moveTo(x + dx + rr, y + dy); g.ellipse(x + dx, y + dy, rr, rr * (0.5 + r() * 0.6), r() * 3, 0, TAU); } g.fill(); } g.globalAlpha = 1; };
  const rivets = (step, col, hi) => { for (let y = 10; y < S; y += step) for (let x = 10; x < S; x += step) for (const [ox, oy] of [[0, 0], [step - 20, 0], [0, step - 20], [step - 20, step - 20]]) { g.fillStyle = col; g.beginPath(); g.arc(x + ox, y + oy, 3.2, 0, TAU); g.fill(); g.fillStyle = hi; g.beginPath(); g.arc(x + ox - 1, y + oy - 1, 1.3, 0, TAU); g.fill(); } };
  if (kind === 'rust' || kind === 'rustplate') {
    g.fillStyle = kind === 'rust' ? '#6e3420' : '#5a3a34'; g.fillRect(0, 0, S, S);
    blot(['#8a4424', '#5a2814', '#9a5a2a', '#4a2418', '#7a3a1c'], 60, 8, 40, 0.55);
    blot(['#b8642c', '#c87a3a'], 30, 2, 7, 0.6);
    // drips and scratches
    g.strokeStyle = 'rgba(40,16,10,.35)'; g.lineWidth = 2; for (let i = 0; i < 26; i++) { const x = r() * S, y = r() * S; g.beginPath(); g.moveTo(x, y); g.lineTo(x + (r() - 0.5) * 4, y + 10 + r() * 30); g.stroke(); }
    g.strokeStyle = 'rgba(255,200,150,.12)'; g.lineWidth = 1; for (let i = 0; i < 20; i++) { const x = r() * S, y = r() * S; g.beginPath(); g.moveTo(x, y); g.lineTo(x + 10 + r() * 20, y + (r() - 0.5) * 6); g.stroke(); }
    // plate seams
    g.strokeStyle = 'rgba(28,18,38,.55)'; g.lineWidth = 3; g.beginPath(); g.moveTo(0, 0.5); g.lineTo(S, 0.5); g.moveTo(0, 128); g.lineTo(S, 128); g.moveTo(0.5, 0); g.lineTo(0.5, 128); g.moveTo(128, 128); g.lineTo(128, S); g.stroke();
    rivets(128, '#3a1a10', 'rgba(255,190,140,.5)');
  } else if (kind === 'steel') {
    g.fillStyle = '#3a3340'; g.fillRect(0, 0, S, S);
    blot(['#453c4a', '#2e2834', '#4e4250', '#5a3a2a'], 50, 10, 40, 0.5);
    // tread plate
    g.fillStyle = 'rgba(255,255,255,.08)'; g.strokeStyle = 'rgba(0,0,0,.35)'; g.lineWidth = 1.5;
    for (let y = 0; y < S; y += 32) for (let x = 0; x < S; x += 32) { const o = ((y / 32) % 2) * 16; g.save(); g.translate(x + o + 8, y + 8); g.rotate(((x + y) / 32) % 2 ? 0.8 : -0.8); g.beginPath(); g.ellipse(0, 0, 9, 2.6, 0, 0, TAU); g.fill(); g.stroke(); g.restore(); }
    blot(['#8a4a26', '#6a3418'], 18, 4, 16, 0.4);
    g.strokeStyle = 'rgba(10,6,12,.6)'; g.lineWidth = 3; g.strokeRect(1.5, 1.5, S - 3, S - 3);
    rivets(256, '#1e1a22', 'rgba(255,255,255,.3)');
  } else if (kind === 'tile') {
    g.fillStyle = '#dbe9ee'; g.fillRect(0, 0, S, S);
    for (let y = 0; y < S; y += 64) for (let x = 0; x < S; x += 64) { g.fillStyle = r() < 0.15 ? '#c6dbe2' : r() < 0.2 ? '#e8f4f7' : '#d4e5ea'; g.fillRect(x + 2, y + 2, 60, 60); }
    g.strokeStyle = '#9cbcc8'; g.lineWidth = 2; for (let i = 0; i <= S; i += 64) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i, S); g.moveTo(0, i); g.lineTo(S, i); g.stroke(); }
    g.fillStyle = 'rgba(80,180,200,.25)'; for (let i = 0; i < 6; i++) { g.fillRect(((r() * 4) | 0) * 64 + 20, ((r() * 4) | 0) * 64 + 28, 24, 6); }
  } else if (kind === 'dirt') {
    g.fillStyle = '#9a6634'; g.fillRect(0, 0, S, S);
    for (let y = 0; y < S; y += 64) { g.fillStyle = y % 128 ? 'rgba(0,0,0,.08)' : 'rgba(255,220,160,.06)'; g.beginPath(); g.moveTo(0, y); for (let x = 0; x <= S; x += 32) g.lineTo(x, y + 18 + Math.sin(x * 0.05 + y) * 8); g.lineTo(S, y + 64); g.lineTo(0, y + 64); g.fill(); }
    blot(['#8a5a2c', '#a8743c', '#7a4c24'], 40, 6, 26, 0.45);
    // pebbles and little roots
    for (let i = 0; i < 22; i++) { const x = r() * S, y = r() * S, rr = 3 + r() * 6; g.fillStyle = ['#b9b0a2', '#8f877c', '#d2c6b2'][(r() * 3) | 0]; g.beginPath(); g.ellipse(x, y, rr, rr * 0.7, r() * 3, 0, TAU); g.fill(); g.strokeStyle = 'rgba(28,18,38,.55)'; g.lineWidth = 1.5; g.stroke(); }
    g.strokeStyle = 'rgba(70,40,18,.5)'; g.lineWidth = 2; for (let i = 0; i < 8; i++) { let x = r() * S, y = r() * S; g.beginPath(); g.moveTo(x, y); for (let k = 0; k < 4; k++) { x += (r() - 0.5) * 16; y += 6 + r() * 6; g.lineTo(x, y); } g.stroke(); }
  } else if (kind === 'stone') {
    g.fillStyle = '#8f8a86'; g.fillRect(0, 0, S, S);
    for (let y = 0; y < S; y += 42) for (let x = -((y / 42) % 2) * 32; x < S; x += 64) { g.fillStyle = ['#a8a29b', '#9a948d', '#b4aea6'][((x + y) / 21 | 0) % 3]; roundRect(g, x + 3, y + 3, 58, 36, 10); g.fill(); g.strokeStyle = 'rgba(28,18,38,.45)'; g.lineWidth = 2.5; g.stroke(); }
    blot(['#6e9a4a', '#7fae52'], 10, 4, 12, 0.5);
  } else if (kind === 'planks') {
    // wet dock boards
    g.fillStyle = '#5a4030'; g.fillRect(0, 0, S, S);
    for (let y = 0; y < S; y += 32) { g.fillStyle = ['#6a4c38', '#5e4434', '#74563e', '#634634'][(y / 32) % 4]; g.fillRect(0, y + 2, S, 28); g.fillStyle = 'rgba(0,0,0,.35)'; g.fillRect(((y * 7) % 200) + 20, y + 2, 3, 28); }
    g.strokeStyle = 'rgba(20,10,10,.5)'; g.lineWidth = 2; for (let y = 0; y <= S; y += 32) { g.beginPath(); g.moveTo(0, y + 1); g.lineTo(S, y + 1); g.stroke(); }
    for (let i = 0; i < 30; i++) { g.fillStyle = 'rgba(30,20,20,.6)'; g.beginPath(); g.arc(r() * S, r() * S, 1.6, 0, TAU); g.fill(); }
    g.strokeStyle = 'rgba(160,200,230,.12)'; g.lineWidth = 6; for (let i = 0; i < 6; i++) { g.beginPath(); g.moveTo(r() * S, r() * S); g.lineTo(r() * S, r() * S); g.stroke(); }
  } else if (kind === 'cloudstone') {
    // pale floating-island stone, with moss and veins of gold
    g.fillStyle = '#d8cfe8'; g.fillRect(0, 0, S, S);
    blot(['#e8e0f4', '#c4b8dc', '#ede6f8'], 40, 10, 40, 0.5);
    blot(['#9ac88a', '#7fb072'], 12, 4, 14, 0.5);
    g.strokeStyle = 'rgba(255,200,90,.55)'; g.lineWidth = 2; for (let i = 0; i < 6; i++) { let x = r() * S, y = r() * S; g.beginPath(); g.moveTo(x, y); for (let k = 0; k < 4; k++) { x += (r() - 0.5) * 50; y += (r() - 0.5) * 50; g.lineTo(x, y); } g.stroke(); }
  } else if (kind === 'marble') {
    g.fillStyle = '#f2ecf8'; g.fillRect(0, 0, S, S);
    for (let y = 0; y < S; y += 64) for (let x = -((y / 64) % 2) * 48; x < S; x += 96) { g.strokeStyle = 'rgba(120,100,150,.35)'; g.lineWidth = 2; g.strokeRect(x + 2, y + 2, 92, 60); }
    g.strokeStyle = 'rgba(160,140,190,.35)'; g.lineWidth = 1.5; for (let i = 0; i < 10; i++) { let x = r() * S, y = r() * S; g.beginPath(); g.moveTo(x, y); for (let k = 0; k < 5; k++) { x += (r() - 0.3) * 30; y += (r() - 0.5) * 20; g.lineTo(x, y); } g.stroke(); }
  } else if (kind === 'rock') {
    // dark cave rock with veins of glowing crystal
    g.fillStyle = '#2a2140'; g.fillRect(0, 0, S, S);
    blot(['#3a2e58', '#211a34', '#463868'], 50, 10, 40, 0.5);
    g.strokeStyle = 'rgba(10,6,20,.5)'; g.lineWidth = 2; for (let i = 0; i < 14; i++) { let x = r() * S, y = r() * S; g.beginPath(); g.moveTo(x, y); for (let k = 0; k < 4; k++) { x += (r() - 0.5) * 40; y += (r() - 0.5) * 40; g.lineTo(x, y); } g.stroke(); }
    for (let i = 0; i < 10; i++) { const x = r() * S, y = r() * S, s = 5 + r() * 8; g.fillStyle = ['#7ff6ff', '#b08cff', '#ff8ad8'][(r() * 3) | 0]; g.globalAlpha = 0.8; g.beginPath(); g.moveTo(x, y - s); g.lineTo(x + s * 0.5, y); g.lineTo(x, y + s * 0.6); g.lineTo(x - s * 0.5, y); g.closePath(); g.fill(); }
    g.globalAlpha = 1;
  } else if (kind === 'crystal') {
    g.fillStyle = '#3a2a66'; g.fillRect(0, 0, S, S);
    for (let y = 0; y < S; y += 64) for (let x = -((y / 64) % 2) * 32; x < S; x += 64) {
      const gr = g.createLinearGradient(x, y, x + 64, y + 64); gr.addColorStop(0, '#8a6ad8'); gr.addColorStop(1, '#4a3a8a');
      g.fillStyle = gr; g.beginPath(); g.moveTo(x + 32, y + 4); g.lineTo(x + 60, y + 32); g.lineTo(x + 32, y + 60); g.lineTo(x + 4, y + 32); g.closePath(); g.fill(); g.strokeStyle = 'rgba(200,180,255,.5)'; g.lineWidth = 2; g.stroke();
    }
  } else if (kind === 'sand') {
    g.fillStyle = '#e8c486'; g.fillRect(0, 0, S, S);
    for (let y = 8; y < S; y += 22) { g.strokeStyle = y % 44 ? 'rgba(160,110,50,.25)' : 'rgba(255,240,200,.4)'; g.lineWidth = 3; g.beginPath(); for (let x = 0; x <= S; x += 16) g.lineTo(x, y + Math.sin(x * 0.05 + y) * 5); g.stroke(); }
    blot(['#d8ae6a', '#f0d29a', '#c99a58'], 30, 6, 24, 0.4);
    for (let i = 0; i < 10; i++) { const x = r() * S, y = r() * S; g.fillStyle = ['#8a6a4a', '#b0583a', '#6a6478'][(r() * 3) | 0]; g.beginPath(); g.ellipse(x, y, 3 + r() * 4, 2 + r() * 3, r() * 3, 0, TAU); g.fill(); }
  } else if (kind === 'sandstone') {
    g.fillStyle = '#c98a52'; g.fillRect(0, 0, S, S);
    for (let y = 0; y < S; y += 32) { g.fillStyle = ['#d9a06a', '#c47e48', '#e0ae78', '#b8743e'][(y / 32) % 4]; g.fillRect(0, y, S, 30); }
    g.strokeStyle = 'rgba(90,50,20,.45)'; g.lineWidth = 2; for (let y = 0; y < S; y += 32) for (let x = ((y / 32) % 2) * 40; x < S; x += 80) { g.strokeRect(x + 1, y + 1, 78, 30); }
  } else if (kind === 'roof') {
    // tar-and-gravel rooftop
    g.fillStyle = '#5c5470'; g.fillRect(0, 0, S, S);
    blot(['#6a6280', '#4e4662', '#746c8c'], 40, 8, 30, 0.5);
    for (let i = 0; i < 220; i++) { g.fillStyle = ['#8a8296', '#a49cb4', '#3a3248'][(r() * 3) | 0]; g.fillRect(r() * S, r() * S, 2, 2); }
    g.strokeStyle = 'rgba(0,0,0,.35)'; g.lineWidth = 2; for (let y = 0; y < S; y += 64) { g.beginPath(); g.moveTo(0, y + 1); g.lineTo(S, y + 1); g.stroke(); }
  } else if (kind === 'brick') {
    g.fillStyle = '#5a2a3a'; g.fillRect(0, 0, S, S);
    for (let y = 0; y < S; y += 24) for (let x = -((y / 24) % 2) * 24; x < S; x += 48) { g.fillStyle = ['#7a3448', '#6a2c3e', '#843a50'][((x + y) / 24 | 0) % 3]; g.fillRect(x + 2, y + 2, 44, 20); }
    blot(['#3a1828'], 12, 6, 20, 0.3);
  } else if (kind === 'loam') {
    // dark autumn earth with fallen leaves pressed into it
    g.fillStyle = '#7a4426'; g.fillRect(0, 0, S, S);
    for (let y = 0; y < S; y += 64) { g.fillStyle = y % 128 ? 'rgba(0,0,0,.1)' : 'rgba(255,200,140,.06)'; g.beginPath(); g.moveTo(0, y); for (let x = 0; x <= S; x += 32) g.lineTo(x, y + 18 + Math.sin(x * 0.05 + y) * 8); g.lineTo(S, y + 64); g.lineTo(0, y + 64); g.fill(); }
    blot(['#6a3a20', '#8a5030', '#5a2e18'], 40, 6, 26, 0.45);
    for (let i = 0; i < 18; i++) { const x = r() * S, y = r() * S, rr = 3 + r() * 6; g.fillStyle = ['#a89a8a', '#857868', '#c4b49e'][(r() * 3) | 0]; g.beginPath(); g.ellipse(x, y, rr, rr * 0.7, r() * 3, 0, TAU); g.fill(); g.strokeStyle = 'rgba(28,18,38,.55)'; g.lineWidth = 1.5; g.stroke(); }
    for (let i = 0; i < 26; i++) { const x = r() * S, y = r() * S; g.save(); g.translate(x, y); g.rotate(r() * 6); g.fillStyle = ['#c8502a', '#e0902e', '#b8862a', '#9a3a20'][(r() * 4) | 0]; g.globalAlpha = 0.75; g.beginPath(); g.ellipse(0, 0, 6, 3, 0, 0, TAU); g.fill(); g.restore(); }
    g.globalAlpha = 1;
  } else if (kind === 'snow') {
    // packed snow in soft layers, with a few stones and sparkles
    g.fillStyle = '#e6f0f8'; g.fillRect(0, 0, S, S);
    for (let y = 0; y < S; y += 64) { g.fillStyle = y % 128 ? 'rgba(120,160,200,.12)' : 'rgba(255,255,255,.5)'; g.beginPath(); g.moveTo(0, y); for (let x = 0; x <= S; x += 32) g.lineTo(x, y + 22 + Math.sin(x * 0.04 + y) * 9); g.lineTo(S, y + 64); g.lineTo(0, y + 64); g.fill(); }
    blot(['#d2e2ef', '#f7fbff', '#c4d8ea'], 40, 8, 30, 0.5);
    for (let i = 0; i < 9; i++) { const x = r() * S, y = r() * S, rr = 3 + r() * 5; g.fillStyle = ['#8a96a8', '#6e7a8c'][(r() * 2) | 0]; g.beginPath(); g.ellipse(x, y, rr, rr * 0.7, r() * 3, 0, TAU); g.fill(); g.strokeStyle = 'rgba(28,18,38,.45)'; g.lineWidth = 1.5; g.stroke(); }
    g.fillStyle = '#ffffff'; for (let i = 0; i < 40; i++) g.fillRect(r() * S, r() * S, 2, 2);
  } else if (kind === 'ice') {
    // blocks of blue ice, glossy on top, cracked
    g.fillStyle = '#8fc8e6'; g.fillRect(0, 0, S, S);
    for (let y = 0; y < S; y += 64) for (let x = -((y / 64) % 2) * 48; x < S; x += 96) {
      const gr = g.createLinearGradient(0, y, 0, y + 64); gr.addColorStop(0, '#cdeefc'); gr.addColorStop(1, '#94cbe8');
      g.fillStyle = gr; roundRect(g, x + 3, y + 3, 90, 58, 8); g.fill(); g.strokeStyle = 'rgba(40,80,120,.45)'; g.lineWidth = 2.5; g.stroke();
      g.strokeStyle = 'rgba(255,255,255,.75)'; g.lineWidth = 3; g.beginPath(); g.moveTo(x + 12, y + 12); g.lineTo(x + 40, y + 12); g.stroke();
    }
    g.strokeStyle = 'rgba(60,110,150,.4)'; g.lineWidth = 1.5; for (let i = 0; i < 10; i++) { let x = r() * S, y = r() * S; g.beginPath(); g.moveTo(x, y); for (let k = 0; k < 3; k++) { x += (r() - 0.5) * 30; y += (r() - 0.5) * 30; g.lineTo(x, y); } g.stroke(); }
  } else if (kind === 'minerock') {
    // packed brown rock with seams of ore (copper, gold, a little blue)
    g.fillStyle = '#3a2a1e'; g.fillRect(0, 0, S, S);
    blot(['#4a3626', '#2c1f15', '#56402c'], 50, 10, 38, 0.5);
    g.strokeStyle = 'rgba(15,8,4,.55)'; g.lineWidth = 2; for (let i = 0; i < 14; i++) { let x = r() * S, y = r() * S; g.beginPath(); g.moveTo(x, y); for (let k = 0; k < 4; k++) { x += (r() - 0.5) * 40; y += (r() - 0.3) * 30; g.lineTo(x, y); } g.stroke(); }
    for (let i = 0; i < 14; i++) { const x = r() * S, y = r() * S; g.fillStyle = ['#e0a040', '#ffd23f', '#c86a30', '#6ac8e8'][(r() * 4) | 0]; g.globalAlpha = 0.85; g.beginPath(); for (let k = 0; k < 5; k++) { const a = k / 5 * TAU + r(), rr = 2 + r() * 4; g.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); } g.closePath(); g.fill(); }
    g.globalAlpha = 1;
  } else if (kind === 'timber') {
    // rough-sawn mine timbers, bolted
    g.fillStyle = '#5a3c22'; g.fillRect(0, 0, S, S);
    for (let y = 0; y < S; y += 32) { g.fillStyle = ['#6a4628', '#5a3a20', '#704a2c', '#4e321c'][(y / 32) % 4]; g.fillRect(0, y + 2, S, 28); }
    g.strokeStyle = 'rgba(30,16,8,.45)'; g.lineWidth = 1.5; for (let i = 0; i < 30; i++) { const y = r() * S, x = r() * S; g.beginPath(); g.moveTo(x, y); g.lineTo(x + 30 + r() * 40, y + (r() - 0.5) * 4); g.stroke(); }
    g.strokeStyle = 'rgba(20,10,4,.6)'; g.lineWidth = 2; for (let y = 0; y <= S; y += 32) { g.beginPath(); g.moveTo(0, y + 1); g.lineTo(S, y + 1); g.stroke(); }
    for (let y = 16; y < S; y += 64) for (let x = 24; x < S; x += 96) { g.fillStyle = '#2a2420'; g.beginPath(); g.arc(x, y, 3.5, 0, TAU); g.fill(); }
  } else if (kind === 'floorboards') {
    // dark old floorboards, polished in places, with the odd loose nail
    g.fillStyle = '#2a1a1a'; g.fillRect(0, 0, S, S);
    for (let y = 0; y < S; y += 24) { g.fillStyle = ['#3a2420', '#32201c', '#422a24', '#2e1c18'][(y / 24) % 4]; g.fillRect(0, y + 1, S, 22); for (let x = ((y / 24) % 3) * 50; x < S; x += 150) { g.fillStyle = 'rgba(10,4,4,.6)'; g.fillRect(x, y + 1, 2, 22); } }
    g.strokeStyle = 'rgba(255,220,200,.06)'; g.lineWidth = 6; for (let i = 0; i < 6; i++) { const y = r() * S; g.beginPath(); g.moveTo(0, y); g.lineTo(S, y); g.stroke(); }
    g.fillStyle = '#8a8296'; for (let i = 0; i < 10; i++) g.fillRect(r() * S, ((r() * 10) | 0) * 24 + 10, 2, 2);
  } else if (kind === 'wallpaper') {
    // faded damask wallpaper, peeling
    g.fillStyle = '#3a1e3a'; g.fillRect(0, 0, S, S);
    g.fillStyle = 'rgba(200,150,220,.18)'; for (let y = 0; y < S; y += 64) for (let x = (y / 64 % 2) * 32; x < S; x += 64) { g.beginPath(); g.moveTo(x + 32, y + 8); g.quadraticCurveTo(x + 52, y + 32, x + 32, y + 56); g.quadraticCurveTo(x + 12, y + 32, x + 32, y + 8); g.fill(); g.beginPath(); g.arc(x + 32, y + 32, 5, 0, TAU); g.fill(); }
    g.strokeStyle = 'rgba(0,0,0,.25)'; g.lineWidth = 2; for (let x = 0; x < S; x += 64) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, S); g.stroke(); }
  } else if (kind === 'boardwalk') {
    // sun-bleached boardwalk planks
    g.fillStyle = '#b8845a'; g.fillRect(0, 0, S, S);
    for (let x = 0; x < S; x += 32) { g.fillStyle = ['#c8946a', '#b8845a', '#d0a070', '#a87850'][(x / 32) % 4]; g.fillRect(x + 1, 0, 30, S); }
    g.strokeStyle = 'rgba(80,40,20,.35)'; g.lineWidth = 1.5; for (let i = 0; i < 26; i++) { const x = r() * S, y = r() * S; g.beginPath(); g.moveTo(x, y); g.lineTo(x + (r() - 0.5) * 3, y + 20 + r() * 30); g.stroke(); }
    g.fillStyle = '#5a3a2a'; for (let y = 16; y < S; y += 128) for (let x = 16; x < S; x += 32) g.fillRect(x - 1, y, 3, 3);
  } else if (kind === 'candy') {
    // red and white candy stripes
    g.fillStyle = '#fff4f0'; g.fillRect(0, 0, S, S);
    g.fillStyle = '#ff4f5f'; for (let k = -S; k < S * 2; k += 48) { g.beginPath(); g.moveTo(k, 0); g.lineTo(k + 24, 0); g.lineTo(k + 24 - S, S); g.lineTo(k - S, S); g.closePath(); g.fill(); }
    g.fillStyle = 'rgba(255,255,255,.25)'; g.fillRect(0, 0, S, 10);
  } else if (kind === 'petalsoil') {
    // rich brown garden soil with pink petals fallen into it
    g.fillStyle = '#6a4630'; g.fillRect(0, 0, S, S);
    blot(['#7a5238', '#5a3a26', '#845a40'], 50, 8, 30, 0.5);
    for (let i = 0; i < 30; i++) { const x = r() * S, y = r() * S; g.save(); g.translate(x, y); g.rotate(r() * 6); g.fillStyle = ['#ffb8d8', '#ff8ac0', '#ffe0ee'][(r() * 3) | 0]; g.beginPath(); g.ellipse(0, 0, 5, 2.6, 0, 0, TAU); g.fill(); g.restore(); }
    g.fillStyle = 'rgba(255,255,255,.06)'; for (let i = 0; i < 20; i++) g.fillRect(r() * S, r() * S, 4, 3);
  } else if (kind === 'paver') {
    g.fillStyle = '#e8c8d0'; g.fillRect(0, 0, S, S);
    for (let y = 0; y < S; y += 32) for (let x = -((y / 32) % 2) * 32; x < S; x += 64) { g.fillStyle = ['#f2d4dc', '#e4bcc8', '#f8e0e6'][((x + y) / 32 | 0) % 3]; roundRect(g, x + 2, y + 2, 60, 28, 4); g.fill(); }
    blot(['#8ac87a'], 10, 3, 9, 0.5);
  } else if (kind === 'abyssrock') {
    // blue-black rock crusted with barnacles that glow faintly
    g.fillStyle = '#0c1626'; g.fillRect(0, 0, S, S);
    blot(['#122036', '#08101c', '#16283e'], 50, 8, 34, 0.55);
    for (let i = 0; i < 22; i++) { const x = r() * S, y = r() * S, rr = 3 + r() * 5; g.fillStyle = '#2a3a52'; g.beginPath(); g.arc(x, y, rr, 0, TAU); g.fill(); g.fillStyle = ['rgba(90,232,255,.7)', 'rgba(200,120,255,.6)', 'rgba(120,255,200,.6)'][(r() * 3) | 0]; g.beginPath(); g.arc(x, y, rr * 0.4, 0, TAU); g.fill(); }
  } else if (kind === 'coral') {
    g.fillStyle = '#3a1a3a'; g.fillRect(0, 0, S, S);
    for (let i = 0; i < 40; i++) { const x = r() * S, y = r() * S; g.fillStyle = ['#8a3a6a', '#5a2a5a', '#c85a8a'][(r() * 3) | 0]; g.beginPath(); g.arc(x, y, 4 + r() * 10, 0, TAU); g.fill(); }
    g.fillStyle = 'rgba(255,180,220,.25)'; for (let i = 0; i < 60; i++) g.fillRect(r() * S, r() * S, 2, 2);
  } else if (kind === 'basalt') {
    // black basalt, cracked through with glowing seams of lava
    g.fillStyle = '#1c1414'; g.fillRect(0, 0, S, S);
    blot(['#2a1e1c', '#141010', '#32241e'], 50, 10, 36, 0.55);
    for (let i = 0; i < 9; i++) {
      let x = r() * S, y = r() * S; const pts = [[x, y]]; for (let k = 0; k < 5; k++) { x += (r() - 0.5) * 50; y += (r() - 0.5) * 40; pts.push([x, y]); }
      for (const [w, col] of [[7, 'rgba(255,90,20,.25)'], [3.5, 'rgba(255,130,40,.85)'], [1.4, 'rgba(255,230,140,.9)']]) { g.strokeStyle = col; g.lineWidth = w; g.lineJoin = 'round'; g.beginPath(); pts.forEach((p, k) => k ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1])); g.stroke(); }
    }
    g.fillStyle = 'rgba(255,255,255,.05)'; for (let i = 0; i < 30; i++) g.fillRect(r() * S, r() * S, 3, 2);
  } else if (kind === 'obsidian') {
    // black volcanic glass: sharp facets with purple sheen
    g.fillStyle = '#120c18'; g.fillRect(0, 0, S, S);
    for (let i = 0; i < 26; i++) { const x = r() * S, y = r() * S, s = 20 + r() * 40; g.fillStyle = ['#1c1426', '#0c0812', '#241a32'][(r() * 3) | 0]; g.beginPath(); g.moveTo(x, y - s); g.lineTo(x + s * 0.8, y); g.lineTo(x, y + s * 0.7); g.lineTo(x - s * 0.7, y); g.closePath(); g.fill(); }
    g.strokeStyle = 'rgba(200,160,255,.25)'; g.lineWidth = 2; for (let i = 0; i < 12; i++) { const x = r() * S, y = r() * S; g.beginPath(); g.moveTo(x, y); g.lineTo(x + 16 + r() * 20, y - 10 - r() * 14); g.stroke(); }
  } else if (kind === 'templestone') {
    // old green-grey temple blocks, carved with runes, wet and mossy
    g.fillStyle = '#26363a'; g.fillRect(0, 0, S, S);
    for (let y = 0; y < S; y += 64) for (let x = -((y / 64) % 2) * 48; x < S; x += 96) { g.fillStyle = ['#2e4246', '#2a3c40', '#34484c', '#283a3c'][((x + y * 3) / 48 | 0) & 3]; roundRect(g, x + 3, y + 3, 90, 58, 4); g.fill(); }
    g.strokeStyle = 'rgba(120,255,220,.22)'; g.lineWidth = 2; for (let i = 0; i < 7; i++) { const x = 20 + r() * (S - 40), y = 20 + r() * (S - 40); g.beginPath(); g.moveTo(x - 6, y - 8); g.lineTo(x + 6, y - 8); g.moveTo(x, y - 8); g.lineTo(x, y + 8); g.moveTo(x - 6, y + 2); g.lineTo(x + 6, y + 8); g.stroke(); }
    blot(['#2e6a4a', '#3a7a5a'], 18, 4, 16, 0.45);
  } else if (kind === 'goldtile') {
    g.fillStyle = '#5a4a1e'; g.fillRect(0, 0, S, S);
    for (let y = 0; y < S; y += 32) for (let x = 0; x < S; x += 32) { g.fillStyle = (x + y) % 64 ? '#8a6e2a' : '#a8883a'; g.fillRect(x + 2, y + 2, 28, 28); }
    blot(['#2e6a5a', '#3a8a6a'], 16, 4, 14, 0.4);
  } else if (kind === 'forestsoil') {
    // dark wet earth with roots threading through it and pale mushroom flecks
    g.fillStyle = '#1e2a22'; g.fillRect(0, 0, S, S);
    blot(['#26362a', '#16201a', '#2c3e30'], 50, 8, 34, 0.5);
    g.strokeStyle = 'rgba(70,50,30,.55)'; g.lineWidth = 3; for (let i = 0; i < 9; i++) { let x = r() * S, y = r() * S; g.beginPath(); g.moveTo(x, y); for (let k = 0; k < 6; k++) { x += (r() - 0.5) * 34; y += 10 + r() * 14; g.lineTo(x, y); } g.stroke(); }
    for (let i = 0; i < 16; i++) { const x = r() * S, y = r() * S; g.fillStyle = ['#7affd0', '#c8f0ff', '#a8ff8a'][(r() * 3) | 0]; g.globalAlpha = 0.5; g.beginPath(); g.arc(x, y, 1.5 + r() * 2, 0, TAU); g.fill(); }
    g.globalAlpha = 1;
  } else if (kind === 'bark') {
    g.fillStyle = '#2e2418'; g.fillRect(0, 0, S, S);
    for (let x = 0; x < S; x += 10) { g.strokeStyle = x % 20 ? 'rgba(10,6,2,.5)' : 'rgba(90,70,50,.35)'; g.lineWidth = 3; g.beginPath(); g.moveTo(x, 0); for (let y = 0; y <= S; y += 16) g.lineTo(x + Math.sin(y * 0.05 + x) * 4, y); g.stroke(); }
    blot(['#3a5a3a', '#2a4a30'], 14, 6, 18, 0.5);
  } else if (kind === 'castlestone') {
    // big dressed stone blocks, worn, with dark mortar
    g.fillStyle = '#3a3444'; g.fillRect(0, 0, S, S);
    for (let y = 0; y < S; y += 48) for (let x = -((y / 48) % 2) * 40; x < S; x += 80) {
      g.fillStyle = ['#4a4456', '#544c60', '#443e50', '#5a5268'][((x + y * 3) / 40 | 0) % 4]; roundRect(g, x + 3, y + 3, 74, 42, 5); g.fill();
      g.fillStyle = 'rgba(255,255,255,.06)'; g.fillRect(x + 6, y + 6, 60, 6);
    }
    blot(['#2a2432', '#605870'], 20, 3, 12, 0.35);
    g.strokeStyle = 'rgba(14,10,20,.5)'; g.lineWidth = 1.5; for (let i = 0; i < 10; i++) { let x = r() * S, y = r() * S; g.beginPath(); g.moveTo(x, y); for (let k = 0; k < 3; k++) { x += (r() - 0.5) * 24; y += (r() - 0.5) * 24; g.lineTo(x, y); } g.stroke(); }
  } else if (kind === 'flagstone') {
    g.fillStyle = '#4a4258'; g.fillRect(0, 0, S, S);
    for (let y = 0; y < S; y += 64) for (let x = -((y / 64) % 2) * 32; x < S; x += 64) { g.fillStyle = ['#564e66', '#4e465c', '#5c5470'][((x + y) / 32 | 0) % 3]; g.fillRect(x + 2, y + 2, 60, 60); }
  } else if (kind === 'crate') {
    g.fillStyle = '#8a5a2c'; g.fillRect(0, 0, S, S);
    for (let y = 0; y < S; y += 32) { g.fillStyle = y % 64 ? '#9a6632' : '#7e5028'; g.fillRect(0, y + 2, S, 28); }
    blot(['#6a4420', '#a87038'], 30, 3, 14, 0.4);
    g.strokeStyle = 'rgba(28,18,38,.5)'; g.lineWidth = 2; for (let y = 0; y <= S; y += 32) { g.beginPath(); g.moveTo(0, y + 1); g.lineTo(S, y + 1); g.stroke(); }
  }
  return c;
}
function pattern(kind) {
  if (!TEX[kind]) TEX[kind] = ctx.createPattern(makeTex(kind), 'repeat');
  return TEX[kind];
}

/* ---------------- parallax backdrops ---------------- */
// draw a layer: tiles of width tw (layer px) seeded by tile number; painter(g, x, base, r, k) draws one tile
/* Each layer is painted into a picture of its own a little bigger than the screen, and that picture is slid and scaled
   with the camera every frame. It is only repainted every few frames (the far things move slowly; the farthest layers
   least often, and the layers take turns), or straight away once the view has slid off it or zoomed too far. Painting
   every layer every frame was a large share of the GPU's work. The sky is cached the same way (cachedSky). */
// (a set of pictures per place, two kept: the town changing from one place to another draws both for a moment)
const BGC = { th: {}, cur: null, i: 0, frame: 0, warm: null }, BG_PAD = 160;
function backdropStart(th) {
  BGC.i = 0; BGC.frame++;
  if (!BGC.th[th]) { const keys = Object.keys(BGC.th); if (keys.length >= 2) delete BGC.th[keys.find(k => BGC.th[k] !== BGC.cur) || keys[0]]; BGC.th[th] = { list: [], sky: null }; }
  BGC.cur = BGC.th[th];
}
function bgCanvas(c, w, h) {
  const cw = Math.round(w * DPR), ch = Math.round(h * DPR);
  if (c.cv.width !== cw || c.cv.height !== ch) { c.cv.width = cw; c.cv.height = ch; c.g = null; }
  return c.g || (c.g = c.cv.getContext('2d'));
}
// the sky (gradient, sun glow, turning rays, far lightning) only changes slowly: repaint it every third frame
// warming up a place before it is needed (warmBackdrop): paint at most BGC.warm pictures that are not made yet, draw nothing
function bgWarmSkip(made) { if (BGC.warm === null) return false; if (made || BGC.warm <= 0) return true; BGC.warm--; return false; }
function warmBackdrop(th) {   // one picture per call; true once the place's backdrop is all made
  BGC.warm = 1; const was = BGC.cur, scratch = warmBackdrop.g || (warmBackdrop.g = document.createElement('canvas').getContext('2d'));
  try { drawInto(scratch, () => drawBackdrop(th, { x: cam.x, y: cam.y, z: cam.z }, G.t)); } finally { const done = BGC.warm === 1; BGC.warm = null; BGC.cur = was; return done; }
}
function cachedSky(th, cam, t) {
  const c = BGC.cur.sky || (BGC.cur.sky = { cv: document.createElement('canvas'), fresh: false });
  if (bgWarmSkip(c.fresh)) return;
  if (!c.fresh || BGC.frame % 3 === 2 || c.cv.width !== Math.round(W * DPR) || c.cv.height !== Math.round(H * DPR)) {
    const g = bgCanvas(c, W, H); g.setTransform(DPR, 0, 0, DPR, 0, 0); g.clearRect(0, 0, W, H);
    drawInto(g, () => drawSky(th, cam, t)); c.fresh = true;
  }
  ctx.drawImage(c.cv, 0, 0, W, H);
}
function layer(p, tw, base, painter, cam, seed) {
  const z = cam.z * p * 0.9 + 0.1 * p, ox = W / 2 - cam.x * p * z, oy = H * 0.62 + (base - cam.y * p * 0.55) * z;   // screen = layer * z + (ox, oy)
  const n = BGC.i++, c = BGC.cur.list[n] || (BGC.cur.list[n] = { cv: document.createElement('canvas'), z: 0, ox: 0, oy: 0 });
  if (bgWarmSkip(c.z)) return;
  const M = BG_PAD, k = z / c.z, x0 = k * (-M - c.ox) + ox, y0 = k * (-M - c.oy) + oy, every = p < 0.2 ? 6 : 3;
  const fits = c.z && k > 0.9 && k < 1.12 && x0 <= 0 && y0 <= 0 && x0 + (W + 2 * M) * k >= W && y0 + (H + 2 * M) * k >= H;
  if (!fits || (BGC.frame + n) % every === 0) {
    const g = bgCanvas(c, W + 2 * M, H + 2 * M);
    g.setTransform(DPR, 0, 0, DPR, M * DPR, M * DPR); g.clearRect(-M, -M, W + 2 * M, H + 2 * M); g.translate(ox, oy); g.scale(z, z);
    const left = (-M - ox) / z, right = (W + M - ox) / z;
    drawInto(g, () => { for (let k = Math.floor(left / tw) - 1; k <= Math.ceil(right / tw); k++) painter(k * tw, srnd(k * 7919 + seed), k, tw); });
    c.z = z; c.ox = ox; c.oy = oy;
    ctx.drawImage(c.cv, -M, -M, W + 2 * M, H + 2 * M);
    return;
  }
  ctx.drawImage(c.cv, x0, y0, (W + 2 * M) * k, (H + 2 * M) * k);
}
function drawSky(th, cam, t) {
  const T = wxSkyFor(th, THEMES[th]), g = ctx.createLinearGradient(0, 0, 0, H), noSun = wxNoSun(th);   // (the hour and the weather: js/weather.js)
  g.addColorStop(0, T.sky[0]); g.addColorStop(0.4, T.sky[1]); g.addColorStop(0.75, T.sky[2]); g.addColorStop(1, T.sky[3]);
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  const sx = W * 0.72 - cam.x * 0.01 % W, sy = H * 0.42 - cam.y * 0.02;
  const rg = ctx.createRadialGradient(sx, sy, 10, sx, sy, Math.max(W, H) * 0.5); rg.addColorStop(0, T.glow + '0.55)'); rg.addColorStop(1, T.glow + '0)');
  ctx.fillStyle = rg; ctx.fillRect(0, 0, W, H);
  if (th === 'yard') { ctx.fillStyle = T.sun; ctx.globalAlpha = 0.9; ctx.beginPath(); ctx.arc(sx, sy, Math.min(W, H) * 0.09, 0, TAU); ctx.fill(); ctx.globalAlpha = 1;
    ctx.fillStyle = T.sky[2]; for (let i = 0; i < 4; i++) ctx.fillRect(sx - 200, sy + i * 14 - 6, 400, 3 + i); }
  if (th === 'meadow' && !noSun) {
    // a sun with slowly turning rays, like the hub
    ctx.save(); ctx.translate(sx, sy); ctx.rotate(t * 0.04); ctx.fillStyle = 'rgba(255,255,230,.22)';
    for (let i = 0; i < 14; i++) { ctx.rotate(TAU / 14); ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(Math.max(W, H), -60); ctx.lineTo(Math.max(W, H), 60); ctx.fill(); }
    ctx.restore();
    ctx.fillStyle = '#fff3a0'; ctx.strokeStyle = INK; ctx.lineWidth = 5; ctx.beginPath(); ctx.arc(sx, sy, Math.min(W, H) * 0.07, 0, TAU); ctx.fill(); ctx.stroke();
  }
  if ((th === 'autumn' || th === 'winter') && !noSun) { ctx.fillStyle = T.sun; ctx.strokeStyle = INK; ctx.lineWidth = 5; ctx.globalAlpha = th === 'winter' ? 0.85 : 1; ctx.beginPath(); ctx.arc(sx, sy + (th === 'autumn' ? 40 : 0), Math.min(W, H) * (th === 'autumn' ? 0.08 : 0.06), 0, TAU); ctx.fill(); if (th === 'autumn') ctx.stroke(); ctx.globalAlpha = 1; }
  if (th === 'harbor' || th === 'sky') {
    // now and then a flash of lightning far away: a bright sky and a forked bolt
    const ph = (t + (th === 'sky' ? 3 : 0)) % 7.3, r = srnd(Math.floor((t + 3) / 7.3) * 13 + th.length);
    if (ph < 0.32) {
      const a = (ph < 0.06 || (ph > 0.14 && ph < 0.2)) ? 0.35 : 0.1; ctx.fillStyle = `rgba(230,235,255,${a})`; ctx.fillRect(0, 0, W, H);
      ctx.strokeStyle = `rgba(255,255,255,${a * 2.4})`; ctx.lineWidth = 3; ctx.beginPath(); let bx = W * (0.15 + r() * 0.7), by = 0; ctx.moveTo(bx, by);
      while (by < H * 0.5) { bx += (r() - 0.5) * 60; by += 20 + r() * 30; ctx.lineTo(bx, by); } ctx.stroke();
    }
  }
  if (th === 'desert') { ctx.fillStyle = T.sun; ctx.strokeStyle = INK; ctx.lineWidth = 5; ctx.beginPath(); ctx.arc(sx, sy - 60, Math.min(W, H) * 0.09, 0, TAU); ctx.fill(); ctx.stroke(); }
  if (th === 'nightdesert') { // a desert sky full of stars, a huge moon, a shooting star now and then
    const r = srnd(23); for (let i = 0; i < 140; i++) { const tw = 0.5 + 0.5 * Math.sin(t * (1 + r() * 2) + i); ctx.fillStyle = `rgba(255,255,240,${0.3 + tw * 0.6})`; const s = r() < 0.1 ? 3 : 2; ctx.fillRect(r() * W, r() * H * 0.6, s, s); }
    ctx.fillStyle = T.sun; ctx.strokeStyle = INK; ctx.lineWidth = 5; ctx.beginPath(); ctx.arc(sx, sy - 90, Math.min(W, H) * 0.11, 0, TAU); ctx.fill(); ctx.stroke();
    ctx.fillStyle = 'rgba(180,170,150,.35)'; for (const [dx, dy, rr] of [[-20, -100, 14], [18, -70, 9], [-6, -60, 6]]) { ctx.beginPath(); ctx.arc(sx + dx, sy + dy, rr, 0, TAU); ctx.fill(); }
    const ph = (t * 0.15) % 1; if (ph < 0.08) { const u = ph / 0.08, x = W * (0.2 + u * 0.5), y = H * (0.1 + u * 0.15); ctx.strokeStyle = `rgba(255,255,255,${1 - u})`; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x - 80, y - 24); ctx.stroke(); }
  }
  if (th === 'city') { // a big moon and a few stars
    const r = srnd(11); ctx.fillStyle = 'rgba(255,255,255,.8)'; for (let i = 0; i < 60; i++) ctx.fillRect(r() * W, r() * H * 0.5, 2, 2);
    ctx.fillStyle = T.sun; ctx.strokeStyle = INK; ctx.lineWidth = 5; ctx.beginPath(); ctx.arc(sx, sy - 80, Math.min(W, H) * 0.08, 0, TAU); ctx.fill(); ctx.stroke();
    ctx.fillStyle = 'rgba(160,140,180,.4)'; ctx.beginPath(); ctx.arc(sx - 14, sy - 90, 10, 0, TAU); ctx.arc(sx + 18, sy - 70, 7, 0, TAU); ctx.fill();
  }
  if (th === 'forest') { // a cold moon through the canopy, and stars
    const r = srnd(23); ctx.fillStyle = 'rgba(220,240,255,.7)'; for (let i = 0; i < 70; i++) ctx.fillRect(r() * W, r() * H * 0.45, 1.5, 1.5);
    ctx.fillStyle = T.sun; ctx.globalAlpha = 0.9; ctx.beginPath(); ctx.arc(sx, sy - 120, Math.min(W, H) * 0.07, 0, TAU); ctx.fill(); ctx.globalAlpha = 1;
    ctx.fillStyle = 'rgba(160,200,230,.35)'; ctx.beginPath(); ctx.arc(sx - 12, sy - 128, 8, 0, TAU); ctx.arc(sx + 14, sy - 108, 6, 0, TAU); ctx.fill();
  }
  if (th === 'lab') { ctx.strokeStyle = 'rgba(255,255,255,.18)'; ctx.lineWidth = 1; const s = 60, ox = -(cam.x * 0.05) % s; for (let x = ox; x < W; x += s) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, H * 0.5); ctx.stroke(); } }
  if (th === 'factory' || th === 'magma') { // embers drifting up
    ctx.fillStyle = 'rgba(255,160,60,.6)'; const r = srnd(5);
    for (let i = 0; i < 40; i++) { const x = (r() * W * 1.5 - cam.x * 0.08 + t * 10 * (r() - 0.3)) % W, y = H - ((r() * H + t * (20 + r() * 40)) % H); ctx.fillRect((x + W) % W, y, 2, 2); }
  }
  wxSkyExtras(th, cam, t);
}
function drawBackdrop(th, cam, t) {
  const T = THEMES[th];
  backdropStart(th);
  cachedSky(th, cam, t);
  if (th === 'meadow') {
    // fluffy clouds drifting by
    layer(0.04, 800, -260, (x, r) => { for (let i = 0; i < 2; i++) cloud(x + r() * 700 + ((t * 8) % 800), -60 - r() * 260, 0.7 + r() * 0.6); }, cam, 9);
    layer(0.1, 1000, 40, (x, r) => {   // far mountains with snowy tops, now and then a smoking volcano, and a lake in front
      for (let i = 0; i < 3; i++) {
        const mx = x + 120 + i * 320 + r() * 60, mh = 180 + r() * 200, mw = 200 + r() * 120, volc = r() < 0.18;
        ctx.fillStyle = volc ? '#9aa8c8' : T.far; ctx.beginPath(); ctx.moveTo(mx - mw, 40); ctx.lineTo(mx - (volc ? 30 : 0), -mh); ctx.lineTo(mx + (volc ? 30 : 0), -mh); ctx.lineTo(mx + mw, 40); ctx.closePath(); ctx.fill();
        if (volc) { for (let j = 0; j < 3; j++) { const ph = (t * 0.12 + j / 3 + i) % 1; ctx.globalAlpha = 0.5 * (1 - ph); ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.arc(mx + ph * 40, -mh - 20 - ph * 90, 14 + ph * 30, 0, TAU); ctx.fill(); } ctx.globalAlpha = 1; }
        else { ctx.fillStyle = '#f4fbff'; ctx.beginPath(); ctx.moveTo(mx - mw * 0.28, -mh * 0.72); ctx.lineTo(mx, -mh); ctx.lineTo(mx + mw * 0.28, -mh * 0.72); ctx.lineTo(mx + mw * 0.12, -mh * 0.78); ctx.lineTo(mx, -mh * 0.7); ctx.lineTo(mx - mw * 0.12, -mh * 0.78); ctx.closePath(); ctx.fill(); }
      }
      ctx.fillStyle = '#9ad6f0'; ctx.fillRect(x, 30, 1000, 3000);
      ctx.fillStyle = 'rgba(255,255,255,.5)'; for (let i = 0; i < 6; i++) ctx.fillRect(x + r() * 980, 40 + r() * 30, 30, 2);
    }, cam, 1);
    layer(0.3, 760, 70, (x, r) => {   // rolling green hills with lollipop trees, palms and sometimes a windmill
      const hy = k => -40 - Math.sin(k * 0.9 + x * 0.003) * 30 - Math.sin(k * 2.1) * 12;
      ctx.fillStyle = T.mid; ctx.beginPath(); ctx.moveTo(x, 3000);
      for (let k = 0; k <= 19; k++) ctx.lineTo(x + k * 40, hy(k));
      ctx.lineTo(x + 760, 3000); ctx.fill();
      ctx.strokeStyle = 'rgba(28,18,38,.35)'; ctx.lineWidth = 3; ctx.beginPath(); for (let k = 0; k <= 19; k++) k ? ctx.lineTo(x + k * 40, hy(k)) : ctx.moveTo(x, hy(0)); ctx.stroke();
      if (r() < 0.45) windmill(x + 380, hy(9.5) + 6, t);
      for (let i = 0; i < 4; i++) { const k = 2 + ((r() * 15) | 0), tx = x + k * 40, ty = hy(k) + 6, kind = r(); if (kind < 0.6) lollipop(tx, ty, 0.7 + r() * 0.5); else if (kind < 0.85) palmTree(tx, ty, 0.8 + r() * 0.4, t + i); }
    }, cam, 2);
  } else if (th === 'yard') {
    layer(0.12, 900, 40, (x, r) => {   // far scrap mountains and a crane
      ctx.fillStyle = T.far; ctx.beginPath(); ctx.moveTo(x, 3000); let y = -40 - r() * 120; ctx.lineTo(x, y);
      for (let i = 1; i <= 9; i++) { y = -60 - r() * 160 + Math.sin(i) * 30; ctx.lineTo(x + i * 100 + r() * 20, y); } ctx.lineTo(x + 900, 3000); ctx.lineTo(x, 3000); ctx.fill();
      if (r() < 0.5) { const cx = x + 200 + r() * 500, h = 260 + r() * 120; ctx.fillRect(cx, -h, 10, h); ctx.fillRect(cx - 120, -h, 260, 8); ctx.fillRect(cx + 120, -h, 2, 70); ctx.fillRect(cx + 108, -h + 70, 26, 18); }
    }, cam, 1);
    layer(0.3, 700, 60, (x, r) => {   // junk piles, power poles, a neon sign
      ctx.fillStyle = T.mid; ctx.beginPath(); ctx.moveTo(x, 3000); for (let i = 0; i <= 7; i++) ctx.lineTo(x + i * 100, -20 - r() * 90 * Math.sin(i / 7 * Math.PI)); ctx.lineTo(x + 700, 3000); ctx.fill();
      for (let i = 0; i < 4; i++) { ctx.beginPath(); ctx.arc(x + r() * 700, -20 - r() * 40, 14 + r() * 16, 0, TAU); ctx.strokeStyle = T.mid; ctx.lineWidth = 8; ctx.stroke(); }
      const px = x + 350; ctx.fillStyle = T.mid; ctx.fillRect(px, -280, 8, 300); ctx.fillRect(px - 30, -270, 68, 6);
      ctx.strokeStyle = T.mid; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(px - 30, -268); ctx.quadraticCurveTo(px - 380, -200, px - 730, -268); ctx.moveTo(px + 38, -268); ctx.quadraticCurveTo(px + 380, -200, px + 670, -268); ctx.stroke();
      if (r() < 0.35) neonSign(x + 120 + r() * 200, -150 - r() * 60, pick2(r, ['SCRAP', 'PARTS', 'OPEN', 'JUNK 24/7']), r() < 0.5 ? T.neon : '#ff4fa8', t);
    }, cam, 2);
  } else if (th === 'factory') {
    layer(0.12, 800, 40, (x, r) => {
      ctx.fillStyle = T.far; ctx.fillRect(x, -200 - r() * 100, 800, 3300);
      for (let i = 0; i < 3; i++) { const sx = x + 100 + i * 250 + r() * 60, h = 380 + r() * 200; ctx.fillRect(sx, -h, 40, h); ctx.fillRect(sx - 6, -h, 52, 14); }
      ctx.fillStyle = 'rgba(255,140,50,.35)'; for (let i = 0; i < 12; i++) ctx.fillRect(x + r() * 760, -180 + r() * 150, 18, 10);
    }, cam, 1);
    layer(0.3, 600, 60, (x, r) => {
      ctx.fillStyle = T.mid; ctx.fillRect(x, -60, 600, 3100);
      ctx.strokeStyle = T.mid; ctx.lineWidth = 18; ctx.beginPath(); const y = -160 - r() * 80; ctx.moveTo(x, y); ctx.lineTo(x + 600, y); ctx.stroke();
      ctx.lineWidth = 3; for (let i = 0; i < 6; i++) { const cx = x + i * 100 + 30; ctx.beginPath(); ctx.moveTo(cx, -400); ctx.lineTo(cx, y - 60 - r() * 120); ctx.stroke(); }
      // big gear on the wall
      if (r() < 0.6) { const gx = x + 300, gy = -120, gr = 50 + r() * 30; ctx.save(); ctx.translate(gx, gy); ctx.rotate(t * 0.3 * (r() < 0.5 ? 1 : -1)); ctx.fillStyle = T.mid; gearPath(ctx, gr, 10); ctx.fill(); ctx.restore(); }
      if (r() < 0.3) neonSign(x + 80 + r() * 300, -260, pick2(r, ['DANGER', 'LINE 4', 'HOT']), T.neon, t);
    }, cam, 2);
  } else if (th === 'harbor') {
    layer(0.06, 1200, 40, (x, r) => {   // the open sea, a lighthouse with a sweeping beam, ships on the horizon
      ctx.fillStyle = '#20284a'; ctx.fillRect(x, -20, 1200, 3000);
      ctx.strokeStyle = 'rgba(255,170,130,.35)'; ctx.lineWidth = 2; for (let i = 0; i < 8; i++) { const y = -10 + i * 14, o = (t * (10 + i * 3)) % 60; ctx.beginPath(); for (let k = 0; k < 22; k++) { const xx = x + k * 60 - o; ctx.moveTo(xx, y); ctx.lineTo(xx + 30, y); } ctx.stroke(); }
      if (r() < 0.5) { const lx = x + 300 + r() * 500; ctx.fillStyle = T.far; ctx.beginPath(); ctx.moveTo(lx - 26, -20); ctx.lineTo(lx - 16, -230); ctx.lineTo(lx + 16, -230); ctx.lineTo(lx + 26, -20); ctx.fill(); ctx.fillRect(lx - 22, -260, 44, 30);
        ctx.fillStyle = 'rgba(255,240,180,.95)'; ctx.fillRect(lx - 12, -254, 24, 18);
        ctx.save(); ctx.translate(lx, -245); ctx.rotate(Math.sin(t * 0.8) * 1.2); const bg = ctx.createLinearGradient(0, 0, 900, 0); bg.addColorStop(0, 'rgba(255,240,180,.35)'); bg.addColorStop(1, 'rgba(255,240,180,0)'); ctx.fillStyle = bg; ctx.beginPath(); ctx.moveTo(0, -6); ctx.lineTo(900, -90); ctx.lineTo(900, 90); ctx.lineTo(0, 6); ctx.fill(); ctx.restore(); }
      for (let i = 0; i < 2; i++) { const sx = x + r() * 1100, sy = -24; ctx.fillStyle = T.far; ctx.beginPath(); ctx.moveTo(sx - 60, sy); ctx.lineTo(sx + 60, sy); ctx.lineTo(sx + 44, sy + 14); ctx.lineTo(sx - 44, sy + 14); ctx.fill(); ctx.fillRect(sx - 2, sy - 70, 4, 70); ctx.beginPath(); ctx.moveTo(sx, sy - 66); ctx.lineTo(sx + 36, sy - 10); ctx.lineTo(sx, sy - 10); ctx.fill(); }
    }, cam, 1);
    layer(0.3, 700, 60, (x, r) => {   // the docks: pilings, a crane, warehouses with lit windows
      ctx.fillStyle = T.mid; ctx.fillRect(x, -60, 700, 3100);
      for (let i = 0; i < 9; i++) ctx.fillRect(x + i * 80 + 10, -90, 14, 40);
      if (r() < 0.5) { const wx = x + 80 + r() * 300; ctx.fillRect(wx, -260, 240, 200); ctx.beginPath(); ctx.moveTo(wx - 10, -260); ctx.lineTo(wx + 120, -320); ctx.lineTo(wx + 250, -260); ctx.fill(); ctx.fillStyle = 'rgba(255,200,120,.55)'; for (let k = 0; k < 6; k++) if (r() < 0.6) ctx.fillRect(wx + 20 + k * 36, -220, 18, 22); ctx.fillStyle = T.mid; }
      else { const cx = x + 200 + r() * 300; ctx.fillRect(cx, -420, 16, 360); ctx.fillRect(cx - 160, -420, 260, 14); ctx.fillRect(cx - 150, -406, 3, 120); ctx.fillRect(cx - 162, -290, 26, 20); }
    }, cam, 2);
  } else if (th === 'sky') {
    layer(0.06, 1000, 60, (x, r) => {   // a sea of cloud below, faraway islands floating over it
      for (let i = 0; i < 9; i++) { const cx = x + i * 120 + r() * 40, cy = 10 + r() * 30, rr = 70 + r() * 60; ctx.fillStyle = i % 2 ? '#f6ecff' : '#ffe8f2'; ctx.beginPath(); ctx.arc(cx, cy, rr, 0, TAU); ctx.fill(); }
      ctx.fillStyle = '#f6ecff'; ctx.fillRect(x, 40, 1000, 3000);
      if (r() < 0.7) { const ix = x + 200 + r() * 600, iy = -220 - r() * 160, iw = 80 + r() * 100; ctx.fillStyle = '#b8a8d8'; ctx.beginPath(); ctx.moveTo(ix - iw, iy); ctx.lineTo(ix + iw, iy); ctx.lineTo(ix + iw * 0.3, iy + iw * 0.9); ctx.lineTo(ix - iw * 0.2, iy + iw * 0.7); ctx.closePath(); ctx.fill(); ctx.fillStyle = '#9ac88a'; ctx.fillRect(ix - iw, iy - 8, iw * 2, 10); }
    }, cam, 1);
    layer(0.3, 760, 80, (x, r) => {   // nearer islands, with trees and a waterfall pouring off the edge
      const ix = x + 150 + r() * 400, iy = -160 - r() * 140, iw = 120 + r() * 90;
      ctx.fillStyle = T.mid; ctx.beginPath(); ctx.moveTo(ix - iw, iy); ctx.quadraticCurveTo(ix, iy - 20, ix + iw, iy); ctx.lineTo(ix + iw * 0.4, iy + iw * 1.1); ctx.lineTo(ix - iw * 0.3, iy + iw * 0.8); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#7fb072'; ctx.fillRect(ix - iw, iy - 6, iw * 2, 10);
      for (let i = 0; i < 3; i++) lollipop(ix - iw * 0.6 + i * iw * 0.5, iy, 0.5 + r() * 0.3);
      const wx = ix + iw * 0.6, wg = ctx.createLinearGradient(0, iy, 0, iy + 400); wg.addColorStop(0, 'rgba(200,235,255,.85)'); wg.addColorStop(1, 'rgba(200,235,255,0)');
      ctx.fillStyle = wg; ctx.fillRect(wx, iy, 18, 400); ctx.fillStyle = 'rgba(255,255,255,.6)'; for (let k = 0; k < 6; k++) ctx.fillRect(wx + 4, iy + ((t * 160 + k * 70) % 400), 3, 16);
    }, cam, 2);
  } else if (th === 'cave') {
    layer(0.08, 700, -40, (x, r) => {   // the cave ceiling hanging down, with stalactites
      ctx.fillStyle = T.far; ctx.beginPath(); ctx.moveTo(x, -3000); ctx.lineTo(x, -420);
      for (let i = 0; i <= 14; i++) { const px = x + i * 50, d = 40 + r() * 140; ctx.lineTo(px - 14, -420 - r() * 40); ctx.lineTo(px, -420 + d); ctx.lineTo(px + 14, -420 - r() * 40); }
      ctx.lineTo(x + 700, -3000); ctx.closePath(); ctx.fill();
      ctx.fillRect(x, 20, 700, 3000);
    }, cam, 1);
    layer(0.3, 640, 60, (x, r) => {   // rock pillars and glowing crystal clusters
      ctx.fillStyle = T.mid; ctx.fillRect(x, -40, 640, 3100); ctx.fillRect(x, -3000, 640, 2300);
      ctx.strokeStyle = 'rgba(150,120,230,.25)'; ctx.lineWidth = 3;
      for (let i = 0; i < 4; i++) {   // stalagmites up from the floor, stalactites down from the roof
        const px = x + r() * 640, w = 22 + r() * 34, h = 70 + r() * 170; ctx.beginPath(); ctx.moveTo(px - w, -40); ctx.quadraticCurveTo(px - w * 0.3, -40 - h * 0.6, px, -40 - h); ctx.quadraticCurveTo(px + w * 0.3, -40 - h * 0.6, px + w, -40); ctx.fill(); ctx.stroke();
        const qx = x + r() * 640, qw = 18 + r() * 30, qh = 80 + r() * 200; ctx.beginPath(); ctx.moveTo(qx - qw, -700); ctx.quadraticCurveTo(qx - qw * 0.3, -700 + qh * 0.6, qx, -700 + qh); ctx.quadraticCurveTo(qx + qw * 0.3, -700 + qh * 0.6, qx + qw, -700); ctx.fill(); ctx.stroke();
      }
      for (let i = 0; i < 3; i++) crystals(x + r() * 640, -36 - r() * 20, 0.6 + r() * 0.7, pick2(r, ['#7ff6ff', '#b08cff', '#ff8ad8']), t + i);
    }, cam, 2);
  } else if (th === 'mine') {
    layer(0.08, 700, -40, (x, r) => {   // the far rock face, timber shoring, and the glow of lanterns deep in the dark
      ctx.fillStyle = T.far; ctx.fillRect(x, -3000, 700, 6000);
      for (let i = 0; i < 2; i++) { const sx = x + 120 + i * 330 + r() * 60, top = -420, bot = 40; ctx.fillStyle = '#2a1c10'; ctx.fillRect(sx, top, 22, bot - top); ctx.fillRect(sx + 180, top, 22, bot - top); ctx.fillRect(sx - 10, top, 222, 20);
        const lx = sx + 101, ly = top + 60 + Math.sin(t * 1.3 + i) * 4; ctx.strokeStyle = '#2a1c10'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(lx, top + 20); ctx.lineTo(lx, ly); ctx.stroke();
        const gl = ctx.createRadialGradient(lx, ly + 10, 2, lx, ly + 10, 120); gl.addColorStop(0, 'rgba(255,190,90,.55)'); gl.addColorStop(1, 'rgba(255,150,60,0)'); ctx.fillStyle = gl; ctx.fillRect(lx - 120, ly - 110, 240, 240);
        ctx.fillStyle = '#ffd890'; ctx.fillRect(lx - 5, ly, 10, 14); }
    }, cam, 1);
    layer(0.3, 760, 60, (x, r) => {   // a trestle with rails, an old cart, piles of ore
      ctx.fillStyle = T.mid; ctx.fillRect(x, -30, 760, 3100); ctx.fillRect(x, -3000, 760, 2500);
      const ry = -180 - r() * 60; ctx.fillRect(x, ry, 760, 14);
      ctx.strokeStyle = T.mid; ctx.lineWidth = 9; ctx.beginPath(); for (let k = 0; k < 6; k++) { const px = x + k * 140 + 30; ctx.moveTo(px, ry); ctx.lineTo(px - 50, -30); ctx.moveTo(px, ry); ctx.lineTo(px + 50, -30); } ctx.stroke();
      ctx.lineWidth = 3; ctx.strokeStyle = '#3a2a1a'; ctx.beginPath(); ctx.moveTo(x, ry - 4); ctx.lineTo(x + 760, ry - 4); ctx.stroke();
      if (r() < 0.6) { const cx = x + 100 + r() * 500; ctx.fillStyle = T.mid; ctx.beginPath(); ctx.moveTo(cx - 50, ry - 50); ctx.lineTo(cx + 50, ry - 50); ctx.lineTo(cx + 40, ry - 6); ctx.lineTo(cx - 40, ry - 6); ctx.closePath(); ctx.fill(); for (const w of [-26, 26]) { ctx.beginPath(); ctx.arc(cx + w, ry - 4, 10, 0, TAU); ctx.fill(); }
        ctx.fillStyle = 'rgba(255,200,80,.5)'; for (let k = 0; k < 4; k++) { ctx.beginPath(); ctx.arc(cx - 24 + k * 16, ry - 52, 5, 0, TAU); ctx.fill(); } }
      for (let i = 0; i < 2; i++) { const px = x + r() * 760; ctx.fillStyle = T.mid; ctx.beginPath(); ctx.moveTo(px - 70, -30); ctx.quadraticCurveTo(px, -110 - r() * 40, px + 70, -30); ctx.fill(); }
    }, cam, 2);
  } else if (th === 'manor') {
    layer(0.07, 820, -40, (x, r) => {   // the far wall: tall windows, the storm outside flashing, portraits whose eyes follow you
      ctx.fillStyle = T.far; ctx.fillRect(x, -3000, 820, 6000);
      const flash = Math.max(0, Math.sin(t * 0.7 + 1) ** 40) * 0.9;
      for (let i = 0; i < 2; i++) { const wx = x + 160 + i * 400, top = -560, w = 110, h = 320; ctx.fillStyle = `rgb(${30 + flash * 180 | 0},${26 + flash * 170 | 0},${60 + flash * 160 | 0})`; ctx.beginPath(); ctx.moveTo(wx - w / 2, top + h); ctx.lineTo(wx - w / 2, top + w / 2); ctx.arc(wx, top + w / 2, w / 2, Math.PI, 0); ctx.lineTo(wx + w / 2, top + h); ctx.closePath(); ctx.fill();
        ctx.strokeStyle = T.far; ctx.lineWidth = 6; ctx.beginPath(); ctx.moveTo(wx, top); ctx.lineTo(wx, top + h); ctx.moveTo(wx - w / 2, top + 160); ctx.lineTo(wx + w / 2, top + 160); ctx.stroke(); }
      for (let i = 0; i < 2; i++) { const px = x + 360 + i * 400, py = -380; ctx.fillStyle = '#4a3020'; ctx.fillRect(px - 50, py - 64, 100, 128); ctx.fillStyle = '#1e1426'; ctx.fillRect(px - 40, py - 54, 80, 108); ctx.fillStyle = '#2e2236'; ctx.beginPath(); ctx.arc(px, py - 10, 26, 0, TAU); ctx.fill(); ctx.fillRect(px - 30, py + 14, 60, 40);
        ctx.fillStyle = 'rgba(255,220,120,.7)'; const look = clamp((cam.x - px) * 0.002, -3, 3); for (const ex of [-9, 9]) ctx.fillRect(px + ex - 2 + look, py - 14, 4, 3); }
    }, cam, 1);
    layer(0.3, 720, 60, (x, r) => {   // nearer: a grand staircase, a grandfather clock, cobwebs
      ctx.fillStyle = T.mid; ctx.fillRect(x, -30, 720, 3100); ctx.fillRect(x, -3000, 720, 2420);
      if (r() < 0.5) { const sx = x + 100 + r() * 300; for (let k = 0; k < 8; k++) ctx.fillRect(sx + k * 30, -30 - k * 22, 32, k * 22 + 2); ctx.fillRect(sx + 240, -206, 200, 20); }
      const cx = x + 560 + r() * 100; ctx.fillRect(cx - 24, -250, 48, 222); ctx.beginPath(); ctx.arc(cx, -250, 30, Math.PI, 0); ctx.fill();
      ctx.strokeStyle = 'rgba(200,190,220,.25)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(cx, -210, 16, 0, TAU); ctx.moveTo(cx, -210); ctx.lineTo(cx + Math.cos(t * 0.5) * 12, -210 + Math.sin(t * 0.5) * 12); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(cx, -170); ctx.lineTo(cx + Math.sin(t * 2.5) * 12, -80); ctx.stroke();
      ctx.strokeStyle = 'rgba(220,220,240,.18)'; ctx.lineWidth = 1; const wx = x + r() * 600, wy = -620; for (let k = 0; k < 6; k++) { ctx.beginPath(); ctx.moveTo(wx, wy); ctx.lineTo(wx + Math.cos(k * 0.5) * 90, wy + Math.sin(k * 0.5) * 90); ctx.stroke(); } for (let k = 1; k < 4; k++) { ctx.beginPath(); ctx.arc(wx, wy, k * 24, 0, Math.PI / 2 + 0.6); ctx.stroke(); }
    }, cam, 2);
  } else if (th === 'carnival') {
    layer(0.05, 1000, -40, (x, r) => {   // the big wheel turning against the sunset, and the big top
      ctx.fillStyle = T.far; const wx = x + 300, wy = -260, R = 220;
      ctx.strokeStyle = T.far; ctx.lineWidth = 8; ctx.beginPath(); ctx.arc(wx, wy, R, 0, TAU); ctx.stroke(); ctx.lineWidth = 4;
      for (let k = 0; k < 12; k++) { const a = k * TAU / 12 + t * 0.15; ctx.beginPath(); ctx.moveTo(wx, wy); ctx.lineTo(wx + Math.cos(a) * R, wy + Math.sin(a) * R); ctx.stroke(); ctx.fillStyle = ['#ff8a9a', '#ffd27a', '#8ad0ff'][k % 3]; ctx.fillRect(wx + Math.cos(a) * R - 12, wy + Math.sin(a) * R, 24, 18); }
      ctx.fillStyle = T.far; ctx.beginPath(); ctx.moveTo(wx - 60, 60); ctx.lineTo(wx, wy); ctx.lineTo(wx + 60, 60); ctx.closePath(); ctx.fill();
      const tx = x + 750; ctx.beginPath(); ctx.moveTo(tx - 170, 60); ctx.lineTo(tx - 150, -80); ctx.quadraticCurveTo(tx, -230, tx + 150, -80); ctx.lineTo(tx + 170, 60); ctx.closePath(); ctx.fill();
      ctx.fillStyle = 'rgba(255,240,200,.6)'; for (let k = 0; k < 8; k++) { ctx.beginPath(); ctx.arc(tx - 140 + k * 40, -70 - Math.sin(k / 7 * Math.PI) * 60, 3 + Math.sin(t * 4 + k) * 1.5, 0, TAU); ctx.fill(); }
      ctx.fillStyle = T.far; ctx.fillRect(x, 55, 1000, 3000);
    }, cam, 1);
    layer(0.3, 760, 60, (x, r) => {   // striped stalls, bunting, balloons drifting up
      ctx.fillStyle = T.mid; ctx.fillRect(x, -30, 760, 3100);
      for (let i = 0; i < 2; i++) { const sx = x + 100 + i * 360 + r() * 60; ctx.fillStyle = T.mid; ctx.fillRect(sx, -150, 160, 120); ctx.fillStyle = i % 2 ? '#c8405a' : '#4060c8'; for (let k = 0; k < 8; k++) { if (k % 2) continue; ctx.beginPath(); ctx.moveTo(sx - 10 + k * 22.5, -150); ctx.lineTo(sx + 12.5 + k * 22.5, -150); ctx.lineTo(sx + 12.5 + k * 22.5, -126); ctx.quadraticCurveTo(sx + 1 + k * 22.5, -116, sx - 10 + k * 22.5, -126); ctx.closePath(); ctx.fill(); } }
      ctx.strokeStyle = T.mid; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(x, -300); ctx.quadraticCurveTo(x + 380, -240, x + 760, -300); ctx.stroke();
      for (let k = 0; k < 12; k++) { const u = k / 12, bx = x + u * 760, by = -300 + Math.sin(u * Math.PI) * 60 * 0.5 + 4; ctx.fillStyle = ['#ff4f5f', '#ffd23f', '#49a6ff', '#5cc84c'][k % 4]; ctx.beginPath(); ctx.moveTo(bx - 10, by); ctx.lineTo(bx + 10, by); ctx.lineTo(bx, by + 18); ctx.closePath(); ctx.fill(); }
      for (let i = 0; i < 3; i++) { const bx = x + r() * 760, by = -100 - ((t * 30 + r() * 900) % 900); ctx.strokeStyle = T.mid; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(bx, by + 18); ctx.lineTo(bx + Math.sin(t + bx) * 4, by + 50); ctx.stroke(); ctx.fillStyle = pick2(r, ['#ff6a7a', '#ffd23f', '#7ac0ff']); ctx.beginPath(); ctx.ellipse(bx, by, 14, 18, 0, 0, TAU); ctx.fill(); }
    }, cam, 2);
  } else if (th === 'blossom') {
    layer(0.05, 900, -40, (x, r) => {   // far pink hills and a pagoda on one of them
      ctx.fillStyle = T.far; ctx.beginPath(); ctx.moveTo(x, 60); for (let k = 0; k <= 9; k++) ctx.lineTo(x + k * 100, -60 - Math.sin(k * 0.9 + x * 0.003) * 50 - Math.sin(k * 2.3) * 14); ctx.lineTo(x + 900, 60); ctx.closePath(); ctx.fill(); ctx.fillRect(x, 55, 900, 3000);
      if (r() < 0.5) { const px = x + 200 + r() * 500, py = -120; ctx.fillStyle = '#c87a9a'; for (let k = 0; k < 3; k++) { const w = 70 - k * 18; ctx.beginPath(); ctx.moveTo(px - w, py - k * 34); ctx.quadraticCurveTo(px, py - k * 34 - 20, px + w, py - k * 34); ctx.lineTo(px + w * 0.6, py - k * 34 + 8); ctx.lineTo(px - w * 0.6, py - k * 34 + 8); ctx.closePath(); ctx.fill(); ctx.fillRect(px - w * 0.45, py - k * 34 + 8, w * 0.9, 26); } }
    }, cam, 1);
    layer(0.3, 760, 60, (x, r) => {   // cherry trees in full bloom, a little arched bridge
      ctx.fillStyle = T.mid; ctx.fillRect(x, -30, 760, 3100);
      for (let i = 0; i < 3; i++) { const tx = x + 80 + i * 250 + r() * 60, h = 160 + r() * 90; ctx.fillStyle = '#6a4a5a'; ctx.beginPath(); ctx.moveTo(tx - 10, -30); ctx.quadraticCurveTo(tx - 4, -h * 0.6, tx + 14, -h); ctx.lineTo(tx + 22, -h + 6); ctx.quadraticCurveTo(tx + 8, -h * 0.5, tx + 12, -30); ctx.fill();
        for (let k = 0; k < 7; k++) { const bx = tx + 14 + (r() - 0.5) * 170, by = -h - 10 + (r() - 0.5) * 90; ctx.fillStyle = pick2(r, ['#ffc4dc', '#ffb0d0', '#ffd8ea']); ctx.beginPath(); ctx.arc(bx, by + Math.sin(t + bx) * 2, 34 + r() * 22, 0, TAU); ctx.fill(); } }
      if (r() < 0.4) { const bx = x + 300 + r() * 200; ctx.strokeStyle = '#c8402a'; ctx.lineWidth = 8; ctx.beginPath(); ctx.moveTo(bx - 90, -30); ctx.quadraticCurveTo(bx, -110, bx + 90, -30); ctx.stroke(); }
    }, cam, 2);
  } else if (th === 'abyss') {
    layer(0.06, 860, -40, (x, r) => {   // the deep: a far reef glowing, and shafts of faint light from very far above
      ctx.fillStyle = T.far; ctx.fillRect(x, -3000, 860, 6000);
      for (let i = 0; i < 2; i++) { const bx = x + 200 + i * 400, beam = ctx.createLinearGradient(bx, -900, bx + 60, 40); beam.addColorStop(0, 'rgba(120,220,255,.12)'); beam.addColorStop(1, 'rgba(120,220,255,0)'); ctx.fillStyle = beam; ctx.beginPath(); ctx.moveTo(bx - 30, -900); ctx.lineTo(bx + 30, -900); ctx.lineTo(bx + 140, 40); ctx.lineTo(bx + 20, 40); ctx.closePath(); ctx.fill(); }
      for (let i = 0; i < 6; i++) { const jx = x + r() * 860, jy = -500 + r() * 400 + Math.sin(t * 0.7 + jx) * 30, p = 0.4 + Math.sin(t * 2 + jx) * 0.3; const gl = ctx.createRadialGradient(jx, jy, 0, jx, jy, 28); gl.addColorStop(0, `rgba(200,140,255,${p})`); gl.addColorStop(1, 'rgba(200,140,255,0)'); ctx.fillStyle = gl; ctx.fillRect(jx - 28, jy - 28, 56, 56); }   // jellyfish, far off
    }, cam, 1);
    layer(0.3, 720, 60, (x, r) => {   // kelp, a sunken hull, glowing anemones
      ctx.fillStyle = T.mid; ctx.fillRect(x, -30, 720, 3100);
      for (let i = 0; i < 6; i++) { const kx = x + r() * 720, h = 180 + r() * 260; ctx.strokeStyle = T.mid; ctx.lineWidth = 9; ctx.beginPath(); ctx.moveTo(kx, -30); for (let k = 1; k <= 6; k++) ctx.lineTo(kx + Math.sin(t * 1.2 + k + kx) * 14 * k / 6, -30 - h * k / 6); ctx.stroke(); }
      if (r() < 0.45) { const hx = x + 200 + r() * 300; ctx.fillStyle = T.mid; ctx.beginPath(); ctx.moveTo(hx - 200, -30); ctx.lineTo(hx - 160, -150); ctx.lineTo(hx + 180, -170); ctx.lineTo(hx + 210, -30); ctx.closePath(); ctx.fill(); ctx.fillRect(hx - 10, -330, 14, 170); ctx.fillStyle = 'rgba(90,232,255,.35)'; for (const px of [-100, -30, 40, 110]) { ctx.beginPath(); ctx.arc(hx + px, -100, 10, 0, TAU); ctx.fill(); } }
      for (let i = 0; i < 4; i++) glowShroom(x + r() * 720, -30, 0.5 + r() * 0.5, pick2(r, ['#5ae8ff', '#c88aff', '#7affc8']), t + i);
    }, cam, 2);
  } else if (th === 'magma') {
    layer(0.06, 820, -40, (x, r) => {   // the far cavern wall: lava falls pouring down it into a glowing lake
      ctx.fillStyle = T.far; ctx.fillRect(x, -3000, 820, 6000);
      for (let i = 0; i < 2; i++) { const fx = x + 140 + i * 380 + r() * 80, w = 26 + r() * 30, top = -900;
        const lg = ctx.createLinearGradient(fx, 0, fx + w, 0); lg.addColorStop(0, 'rgba(255,110,30,.5)'); lg.addColorStop(0.5, 'rgba(255,200,90,.85)'); lg.addColorStop(1, 'rgba(255,110,30,.5)'); ctx.fillStyle = lg; ctx.fillRect(fx, top, w, 950);
        ctx.fillStyle = 'rgba(255,240,180,.5)'; for (let k = 0; k < 6; k++) ctx.fillRect(fx + w * 0.3, top + ((t * 140 + k * 160 + fx) % 950), w * 0.4, 40);
        const gl = ctx.createRadialGradient(fx + w / 2, 40, 10, fx + w / 2, 40, 220); gl.addColorStop(0, 'rgba(255,140,40,.6)'); gl.addColorStop(1, 'rgba(255,80,20,0)'); ctx.fillStyle = gl; ctx.fillRect(fx - 220, -180, w + 440, 400); }
      ctx.fillStyle = 'rgba(255,100,30,.35)'; ctx.fillRect(x, 40, 820, 3000);
    }, cam, 1);
    layer(0.3, 700, 60, (x, r) => {   // basalt columns, glowing cracks, and the occasional burst of sparks
      ctx.fillStyle = T.mid; ctx.fillRect(x, -30, 700, 3100);
      for (let i = 0; i < 6; i++) { const cx = x + i * 118 + r() * 30, w = 46 + r() * 30, h = 120 + r() * 300;
        ctx.fillStyle = T.mid; ctx.beginPath(); ctx.moveTo(cx, -30); ctx.lineTo(cx, -30 - h); ctx.lineTo(cx + w * 0.5, -30 - h - 16); ctx.lineTo(cx + w, -30 - h); ctx.lineTo(cx + w, -30); ctx.closePath(); ctx.fill();
        ctx.strokeStyle = `rgba(255,120,40,${0.25 + 0.15 * Math.sin(t * 2 + cx)})`; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(cx + w * 0.3, -30 - h * 0.2); ctx.lineTo(cx + w * 0.5, -30 - h * 0.5); ctx.lineTo(cx + w * 0.35, -30 - h * 0.75); ctx.stroke(); }
      ctx.fillStyle = T.mid; ctx.fillRect(x, -3000, 700, 2380);
      for (let i = 0; i < 4; i++) { const sx = x + r() * 700, h = 60 + r() * 160; ctx.beginPath(); ctx.moveTo(sx - 20, -620); ctx.lineTo(sx, -620 + h); ctx.lineTo(sx + 20, -620); ctx.fill(); ctx.fillStyle = 'rgba(255,150,60,.7)'; ctx.beginPath(); ctx.arc(sx, -620 + h + ((t * 60 + sx) % 80), 2.5, 0, TAU); ctx.fill(); ctx.fillStyle = T.mid; }
    }, cam, 2);
  } else if (th === 'temple') {
    layer(0.07, 860, -40, (x, r) => {   // the drowned hall: great carved pillars, light falling through the water above
      ctx.fillStyle = T.far; ctx.fillRect(x, -3000, 860, 6000);
      for (let i = 0; i < 3; i++) { const px = x + 80 + i * 280 + r() * 40; ctx.fillStyle = '#0e2e30'; ctx.fillRect(px, -900, 60, 940); ctx.fillRect(px - 14, -900, 88, 26); ctx.fillRect(px - 14, 14, 88, 26);
        ctx.strokeStyle = 'rgba(120,255,220,.18)'; ctx.lineWidth = 2; for (let k = 0; k < 5; k++) { const y = -760 + k * 150; ctx.beginPath(); ctx.moveTo(px + 18, y); ctx.lineTo(px + 42, y); ctx.moveTo(px + 30, y - 10); ctx.lineTo(px + 30, y + 12); ctx.stroke(); } }
      for (let i = 0; i < 2; i++) { const bx = x + 200 + i * 420, sw = Math.sin(t * 0.6 + bx) * 30; const beam = ctx.createLinearGradient(bx, -900, bx + 120, 40); beam.addColorStop(0, 'rgba(160,255,230,.18)'); beam.addColorStop(1, 'rgba(160,255,230,0)'); ctx.fillStyle = beam; ctx.beginPath(); ctx.moveTo(bx - 40 + sw, -900); ctx.lineTo(bx + 40 + sw, -900); ctx.lineTo(bx + 180, 40); ctx.lineTo(bx + 20, 40); ctx.closePath(); ctx.fill(); }
      ctx.fillStyle = T.far; ctx.fillRect(x, 40, 860, 3000);
    }, cam, 1);
    layer(0.3, 720, 60, (x, r) => {   // nearer: a broken stone face, hanging vines, and bubbles rising
      ctx.fillStyle = T.mid; ctx.fillRect(x, -30, 720, 3100); ctx.fillRect(x, -3000, 720, 2400);
      if (r() < 0.55) { const hx = x + 160 + r() * 400, hy = -170; ctx.beginPath(); ctx.moveTo(hx - 90, -30); ctx.lineTo(hx - 80, hy - 80); ctx.quadraticCurveTo(hx, hy - 150, hx + 80, hy - 80); ctx.lineTo(hx + 90, -30); ctx.closePath(); ctx.fill();
        ctx.fillStyle = `rgba(120,255,220,${0.35 + Math.sin(t * 1.5 + hx) * 0.15})`; for (const ex of [-34, 34]) { ctx.beginPath(); ctx.ellipse(hx + ex, hy - 40, 14, 8, 0, 0, TAU); ctx.fill(); } ctx.fillStyle = T.mid; }
      for (let i = 0; i < 5; i++) { const vx = x + r() * 720, l = 100 + r() * 260; ctx.strokeStyle = T.mid; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(vx, -600); ctx.quadraticCurveTo(vx + Math.sin(t + vx) * 14, -600 + l * 0.5, vx + 6, -600 + l); ctx.stroke(); }
      ctx.fillStyle = 'rgba(200,255,240,.35)'; for (let i = 0; i < 6; i++) { const bx = x + r() * 720, ph = (t * (30 + r() * 30) + r() * 600) % 600; ctx.beginPath(); ctx.arc(bx + Math.sin(ph * 0.05) * 6, -30 - ph, 2 + r() * 3, 0, TAU); ctx.fill(); }
    }, cam, 2);
  } else if (th === 'forest') {
    layer(0.06, 900, 40, (x, r) => {   // far trunks fading into fog
      for (let i = 0; i < 9; i++) { const tx = x + i * 100 + r() * 40, w = 14 + r() * 22; ctx.fillStyle = T.far; ctx.fillRect(tx, -1400, w, 1500); }
      const fg = ctx.createLinearGradient(0, -300, 0, 60); fg.addColorStop(0, 'rgba(120,200,190,0)'); fg.addColorStop(1, 'rgba(120,200,190,.25)'); ctx.fillStyle = fg; ctx.fillRect(x, -300, 900, 360);
      ctx.fillStyle = T.far; ctx.fillRect(x, 40, 900, 3000);
    }, cam, 1);
    layer(0.3, 720, 60, (x, r) => {   // twisted trees with gnarled roots, glowing mushrooms, a will-o'-the-wisp now and then
      ctx.fillStyle = T.mid; ctx.fillRect(x, -30, 720, 3100);
      for (let i = 0; i < 3; i++) { const tx = x + 60 + i * 240 + r() * 80; twistedTree(tx, -30, 0.8 + r() * 0.6, r, T.mid, t); }
      for (let i = 0; i < 4; i++) glowShroom(x + r() * 720, -30, 0.6 + r() * 0.7, pick2(r, ['#7affd0', '#8ae8ff', '#c8ff7a']), t + i);
      if (r() < 0.5) { const wx = x + r() * 720, wy = -160 - r() * 120 + Math.sin(t * 1.4 + x) * 20; const gl = ctx.createRadialGradient(wx, wy, 0, wx, wy, 40); gl.addColorStop(0, 'rgba(180,255,230,.85)'); gl.addColorStop(1, 'rgba(120,255,200,0)'); ctx.fillStyle = gl; ctx.fillRect(wx - 40, wy - 40, 80, 80); }
    }, cam, 2);
  } else if (th === 'castle') {
    layer(0.08, 800, -40, (x, r) => {   // the hall's far wall: tall arched windows with moonlight pouring in, pillars between
      ctx.fillStyle = T.far; ctx.fillRect(x, -3000, 800, 6000);
      for (let i = 0; i < 2; i++) { const wx = x + 150 + i * 400, top = -520, w = 110, h = 300;
        ctx.fillStyle = '#2a3a5a'; ctx.beginPath(); ctx.moveTo(wx - w / 2, top + h); ctx.lineTo(wx - w / 2, top + w / 2); ctx.arc(wx, top + w / 2, w / 2, Math.PI, 0); ctx.lineTo(wx + w / 2, top + h); ctx.closePath(); ctx.fill();
        ctx.fillStyle = 'rgba(220,230,255,.85)'; ctx.beginPath(); ctx.arc(wx + 18, top + 60, 18, 0, TAU); ctx.fill();
        ctx.strokeStyle = T.far; ctx.lineWidth = 6; ctx.beginPath(); ctx.moveTo(wx, top); ctx.lineTo(wx, top + h); ctx.moveTo(wx - w / 2, top + h * 0.55); ctx.lineTo(wx + w / 2, top + h * 0.55); ctx.stroke();
        const beam = ctx.createLinearGradient(wx, top + h, wx + 220, top + h + 520); beam.addColorStop(0, 'rgba(200,215,255,.16)'); beam.addColorStop(1, 'rgba(200,215,255,0)');
        ctx.fillStyle = beam; ctx.beginPath(); ctx.moveTo(wx - w / 2, top + h); ctx.lineTo(wx + w / 2, top + h); ctx.lineTo(wx + w / 2 + 260, top + h + 560); ctx.lineTo(wx - w / 2 + 140, top + h + 560); ctx.closePath(); ctx.fill();
        ctx.fillStyle = '#140f1e'; ctx.fillRect(wx + 170, -700, 50, 760); }
    }, cam, 1);
    layer(0.3, 700, 60, (x, r) => {   // nearer: banners, flickering torches, a suit of armour, a long table
      ctx.fillStyle = T.mid; ctx.fillRect(x, -40, 700, 3100);
      for (let i = 0; i < 2; i++) { const bx = x + 120 + i * 340 + r() * 40, col = pick2(r, ['#7a1a2a', '#1a2a6a', '#5a1a6a']); ctx.fillStyle = col; ctx.beginPath(); ctx.moveTo(bx - 34, -440); ctx.lineTo(bx + 34, -440); ctx.lineTo(bx + 34, -240); ctx.lineTo(bx, -270 + Math.sin(t * 1.5 + bx) * 4); ctx.lineTo(bx - 34, -240); ctx.closePath(); ctx.fill();
        ctx.fillStyle = 'rgba(255,200,80,.6)'; ctx.beginPath(); ctx.arc(bx, -370, 12, 0, TAU); ctx.fill(); ctx.fillStyle = T.mid; ctx.fillRect(bx - 44, -446, 88, 8); }
      for (let i = 0; i < 2; i++) { const tx = x + 290 + i * 340, ty = -260; ctx.fillStyle = T.mid; ctx.fillRect(tx - 4, ty, 8, 34); ctx.fillRect(tx - 12, ty + 30, 24, 6);
        const fl = 0.8 + Math.sin(t * 17 + tx) * 0.12 + Math.sin(t * 7 + tx) * 0.08, gl = ctx.createRadialGradient(tx, ty - 6, 2, tx, ty - 6, 110 * fl); gl.addColorStop(0, 'rgba(255,180,80,.6)'); gl.addColorStop(1, 'rgba(255,120,40,0)'); ctx.fillStyle = gl; ctx.fillRect(tx - 120, ty - 120, 240, 240);
        ctx.fillStyle = '#ffd27a'; ctx.beginPath(); ctx.moveTo(tx - 7, ty); ctx.quadraticCurveTo(tx, ty - 26 * fl, tx + 7, ty); ctx.fill(); }
      if (r() < 0.5) { const ax = x + 40 + r() * 600; ctx.fillStyle = T.mid; ctx.fillRect(ax - 14, -170, 28, 70); ctx.beginPath(); ctx.arc(ax, -184, 16, 0, TAU); ctx.fill(); ctx.fillRect(ax - 6, -100, 5, 60); ctx.fillRect(ax + 1, -100, 5, 60); ctx.fillRect(ax + 22, -230, 4, 190); }
    }, cam, 2);
  } else if (th === 'desert' || th === 'nightdesert') {
    layer(0.1, 900, 40, (x, r) => {   // flat-topped mesas far away
      ctx.fillStyle = T.far;
      for (let i = 0; i < 2; i++) { const mx = x + 100 + i * 420 + r() * 120, mw = 160 + r() * 160, mh = 140 + r() * 160; ctx.beginPath(); ctx.moveTo(mx - 40, 40); ctx.lineTo(mx, -mh); ctx.lineTo(mx + mw, -mh); ctx.lineTo(mx + mw + 40, 40); ctx.closePath(); ctx.fill(); }
      ctx.fillStyle = T.sand || '#f0c890'; ctx.fillRect(x, 30, 900, 3000);
    }, cam, 1);
    layer(0.3, 760, 70, (x, r) => {   // rolling dunes, cacti, and half-buried scrap
      const hy = k => -30 - Math.sin(k * 0.6 + x * 0.002) * 34 - Math.sin(k * 1.9) * 8;
      ctx.fillStyle = T.mid; ctx.beginPath(); ctx.moveTo(x, 3000); for (let k = 0; k <= 19; k++) ctx.lineTo(x + k * 40, hy(k)); ctx.lineTo(x + 760, 3000); ctx.fill();
      ctx.strokeStyle = 'rgba(28,18,38,.3)'; ctx.lineWidth = 3; ctx.beginPath(); for (let k = 0; k <= 19; k++) k ? ctx.lineTo(x + k * 40, hy(k)) : ctx.moveTo(x, hy(0)); ctx.stroke();
      for (let i = 0; i < 3; i++) { const k = 1 + ((r() * 17) | 0); if (r() < 0.7) cactus(x + k * 40, hy(k) + 6, 0.6 + r() * 0.6); else buriedScrap(x + k * 40, hy(k) + 8, r); }
    }, cam, 2);
  } else if (th === 'city') {
    layer(0.12, 700, 40, (x, r) => {   // the far skyline, windows lit
      for (let i = 0; i < 5; i++) { const bx = x + i * 140 + r() * 20, h = 260 + r() * 420, w = 80 + r() * 60; ctx.fillStyle = T.far; ctx.fillRect(bx, -h, w, h + 3000);
        for (let yy = -h + 14; yy < -10; yy += 20) for (let xx = bx + 8; xx < bx + w - 12; xx += 16) if (r() < 0.35) { ctx.fillStyle = r() < 0.6 ? 'rgba(255,220,140,.75)' : 'rgba(120,230,255,.6)'; ctx.fillRect(xx, yy, 8, 10); } }
    }, cam, 1);
    layer(0.3, 640, 60, (x, r) => {   // nearer blocks, water towers, neon
      ctx.fillStyle = T.mid; ctx.fillRect(x, -120 - r() * 120, 640, 3200);
      if (r() < 0.5) { const wx = x + 120 + r() * 380, wy = -260; ctx.fillRect(wx, wy, 70, 60); ctx.fillRect(wx + 10, wy + 60, 6, 60); ctx.fillRect(wx + 54, wy + 60, 6, 60); ctx.beginPath(); ctx.moveTo(wx - 6, wy); ctx.lineTo(wx + 35, wy - 30); ctx.lineTo(wx + 76, wy); ctx.fill(); }
      if (r() < 0.7) neonSign(x + 60 + r() * 360, -170 - r() * 80, pick2(r, ['NOODLES', 'OPEN 24H', 'HOTEL', 'ARCADE', 'BOTS WELCOME']), pick2(r, [T.neon, '#ff4fa8', '#ffd23f']), t);
    }, cam, 2);
  } else if (th === 'autumn') {
    layer(0.04, 800, -260, (x, r) => { for (let i = 0; i < 2; i++) cloud(x + r() * 700 + ((t * 6) % 800), -80 - r() * 240, 0.6 + r() * 0.5); }, cam, 9);
    layer(0.1, 900, 40, (x, r) => {   // far hills, wooded in rust and gold
      ctx.fillStyle = T.far; ctx.beginPath(); ctx.moveTo(x, 3000);
      for (let k = 0; k <= 18; k++) ctx.lineTo(x + k * 50, -90 - Math.sin(k * 0.6 + x * 0.002) * 60 - Math.sin(k * 1.7) * 18);
      ctx.lineTo(x + 900, 3000); ctx.fill();
      for (let i = 0; i < 16; i++) { const tx = x + r() * 900, ty = -40 - r() * 70; ctx.fillStyle = pick2(r, ['#d9823e', '#c45a2e', '#e8b04a', '#a8472a']); ctx.beginPath(); ctx.arc(tx, ty, 16 + r() * 12, 0, TAU); ctx.fill(); }
    }, cam, 1);
    layer(0.3, 760, 70, (x, r) => {   // rolling fields with maples, hay bales, and now and then a red barn
      const hy = k => -40 - Math.sin(k * 0.8 + x * 0.003) * 26 - Math.sin(k * 2.3) * 10;
      ctx.fillStyle = T.mid; ctx.beginPath(); ctx.moveTo(x, 3000); for (let k = 0; k <= 19; k++) ctx.lineTo(x + k * 40, hy(k)); ctx.lineTo(x + 760, 3000); ctx.fill();
      ctx.strokeStyle = 'rgba(28,18,38,.35)'; ctx.lineWidth = 3; ctx.beginPath(); for (let k = 0; k <= 19; k++) k ? ctx.lineTo(x + k * 40, hy(k)) : ctx.moveTo(x, hy(0)); ctx.stroke();
      if (r() < 0.35) barn(x + 380, hy(9.5) + 6);
      for (let i = 0; i < 4; i++) { const k = 2 + ((r() * 15) | 0), tx = x + k * 40, ty = hy(k) + 6; if (r() < 0.75) autumnTree(tx, ty, 0.7 + r() * 0.5, pick2(r, T.leaves)); else hayBale(tx, ty); }
    }, cam, 2);
  } else if (th === 'winter') {
    layer(0.1, 1000, 40, (x, r) => {   // big white mountains
      for (let i = 0; i < 3; i++) {
        const mx = x + 140 + i * 320 + r() * 60, mh = 260 + r() * 240, mw = 230 + r() * 120;
        ctx.fillStyle = T.far; ctx.beginPath(); ctx.moveTo(mx - mw, 40); ctx.lineTo(mx, -mh); ctx.lineTo(mx + mw, 40); ctx.closePath(); ctx.fill();
        ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.moveTo(mx - mw * 0.42, -mh * 0.58); ctx.lineTo(mx, -mh); ctx.lineTo(mx + mw * 0.42, -mh * 0.58); ctx.lineTo(mx + mw * 0.2, -mh * 0.66); ctx.lineTo(mx + mw * 0.06, -mh * 0.56); ctx.lineTo(mx - mw * 0.12, -mh * 0.68); ctx.lineTo(mx - mw * 0.26, -mh * 0.6); ctx.closePath(); ctx.fill();
      }
      ctx.fillStyle = '#e8f2fa'; ctx.fillRect(x, 30, 1000, 3000);
    }, cam, 1);
    layer(0.3, 720, 70, (x, r) => {   // snowy hills, pines, and sometimes a log cabin
      const hy = k => -40 - Math.sin(k * 0.9 + x * 0.003) * 30 - Math.sin(k * 2.1) * 12;
      ctx.fillStyle = '#f4f9fd'; ctx.beginPath(); ctx.moveTo(x, 3000); for (let k = 0; k <= 18; k++) ctx.lineTo(x + k * 40, hy(k)); ctx.lineTo(x + 720, 3000); ctx.fill();
      ctx.strokeStyle = 'rgba(28,18,38,.3)'; ctx.lineWidth = 3; ctx.beginPath(); for (let k = 0; k <= 18; k++) k ? ctx.lineTo(x + k * 40, hy(k)) : ctx.moveTo(x, hy(0)); ctx.stroke();
      if (r() < 0.35) cabin(x + 360, hy(9) + 6, t);
      for (let i = 0; i < 6; i++) { const k = 1 + ((r() * 16) | 0); pineTree(x + k * 40, hy(k) + 6, 0.6 + r() * 0.6); }
    }, cam, 2);
  } else {
    layer(0.12, 700, 40, (x, r) => {
      for (let i = 0; i < 4; i++) { const bx = x + i * 175 + r() * 30, h = 300 + r() * 380, w = 90 + r() * 60; ctx.fillStyle = T.far; ctx.fillRect(bx, -h, w, h + 3000);
        ctx.fillStyle = 'rgba(255,255,255,.35)'; for (let yy = -h + 16; yy < -10; yy += 22) for (let xx = bx + 10; xx < bx + w - 14; xx += 18) if (r() < 0.6) ctx.fillRect(xx, yy, 10, 12); }
    }, cam, 1);
    layer(0.3, 640, 60, (x, r) => {
      ctx.fillStyle = T.mid; ctx.fillRect(x, -80, 640, 3100);
      ctx.strokeStyle = 'rgba(255,255,255,.25)'; ctx.lineWidth = 2; for (let i = 0; i < 5; i++) { const hx = x + i * 130 + 40, hy = -150; ctx.beginPath(); for (let k = 0; k < 6; k++) { const a = k / 6 * TAU; ctx.lineTo(hx + Math.cos(a) * 34, hy + Math.sin(a) * 34); } ctx.closePath(); ctx.stroke(); }
      ctx.fillStyle = T.neon; ctx.globalAlpha = 0.7; ctx.fillRect(x, -86, 640, 4); ctx.globalAlpha = 1;
      if (r() < 0.3) neonSign(x + 200, -230, pick2(r, ['MEGACORP', 'LAB 3', 'NO ROBOTS']), T.neon, t);
    }, cam, 2);
  }
  // haze over the backdrop
  const hz = ctx.createLinearGradient(0, H * 0.3, 0, H); hz.addColorStop(0, 'rgba(0,0,0,0)'); hz.addColorStop(1, T.haze); ctx.fillStyle = hz; ctx.fillRect(0, 0, W, H);
}
// ink-outlined scenery for the meadow (drawn in the current layer's coordinates)
function cloud(x, y, s) {
  ctx.save(); ctx.translate(x, y); ctx.scale(s, s);
  const blobs = [[0, 0, 34], [36, -14, 40], [76, 0, 32], [38, 10, 30]];
  ctx.fillStyle = INK; for (const [bx, by, br] of blobs) { ctx.beginPath(); ctx.arc(bx, by, br + 4, 0, TAU); ctx.fill(); }
  ctx.fillStyle = '#ffffff'; for (const [bx, by, br] of blobs) { ctx.beginPath(); ctx.arc(bx, by, br, 0, TAU); ctx.fill(); }
  ctx.fillStyle = '#dff3ff'; ctx.beginPath(); ctx.ellipse(38, 22, 60, 12, 0, 0, TAU); ctx.fill();
  ctx.restore();
}
function lollipop(x, y, s) {
  ctx.save(); ctx.translate(x, y); ctx.scale(s, s); ctx.strokeStyle = INK; ctx.lineWidth = 4;
  ctx.fillStyle = '#8a5a32'; ctx.fillRect(-5, -60, 10, 60); ctx.strokeRect(-5, -60, 10, 60);
  ctx.fillStyle = '#3fae5a'; ctx.beginPath(); ctx.arc(0, -78, 34, 0, TAU); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#6fd06a'; ctx.beginPath(); ctx.arc(-9, -88, 15, 0, TAU); ctx.fill();
  ctx.restore();
}
function palmTree(x, y, s, t) {
  ctx.save(); ctx.translate(x, y); ctx.scale(s, s); ctx.strokeStyle = INK; ctx.lineCap = 'round';
  const sw = Math.sin(t * 1.3) * 5;
  ctx.lineWidth = 13; ctx.beginPath(); ctx.moveTo(0, 0); ctx.quadraticCurveTo(8, -50, 14 + sw * 0.3, -100); ctx.stroke();
  ctx.strokeStyle = '#b07a45'; ctx.lineWidth = 8; ctx.stroke();
  for (let i = 0; i < 6; i++) {
    const a = i / 5 * Math.PI, dx = Math.cos(a), tx = 14 + dx * 56 + sw, ty = -100 + (1 - Math.sin(a)) * 30 - Math.sin(a) * 12;
    ctx.beginPath(); ctx.moveTo(14, -100); ctx.quadraticCurveTo(14 + dx * 28, -126 - Math.sin(a) * 14, tx, ty); ctx.quadraticCurveTo(14 + dx * 30, -104, 14, -96);
    ctx.fillStyle = i % 2 ? '#3fae5a' : '#5cc86a'; ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = 3; ctx.stroke();
  }
  ctx.restore();
}
function windmill(x, y, t) {
  ctx.save(); ctx.translate(x, y); ctx.strokeStyle = INK; ctx.lineWidth = 4;
  ctx.fillStyle = '#fff4e2'; ctx.beginPath(); ctx.moveTo(-26, 0); ctx.lineTo(-16, -120); ctx.lineTo(16, -120); ctx.lineTo(26, 0); ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#ff5f6f'; ctx.beginPath(); ctx.moveTo(-22, -118); ctx.lineTo(0, -146); ctx.lineTo(22, -118); ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#8a5a32'; ctx.fillRect(-7, -22, 14, 22); ctx.strokeRect(-7, -22, 14, 22);
  ctx.translate(0, -112); ctx.rotate(t * 0.9);
  for (let i = 0; i < 4; i++) { ctx.rotate(TAU / 4); ctx.fillStyle = '#fff4e2'; ctx.fillRect(4, -9, 74, 18); ctx.strokeRect(4, -9, 74, 18); }
  ctx.fillStyle = '#ffd23f'; ctx.beginPath(); ctx.arc(0, 0, 8, 0, TAU); ctx.fill(); ctx.stroke();
  ctx.restore();
}
function autumnTree(x, y, s, col) {
  ctx.save(); ctx.translate(x, y); ctx.scale(s, s); ctx.strokeStyle = INK; ctx.lineWidth = 4;
  ctx.fillStyle = '#6a3e22'; ctx.fillRect(-5, -56, 10, 56); ctx.strokeRect(-5, -56, 10, 56);
  ctx.fillStyle = col; for (const [bx, by, br] of [[-16, -76, 22], [14, -80, 24], [0, -100, 24]]) { ctx.beginPath(); ctx.arc(bx, by, br, 0, TAU); ctx.fill(); ctx.stroke(); }
  ctx.fillStyle = col; ctx.beginPath(); ctx.arc(0, -82, 24, 0, TAU); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,.25)'; ctx.beginPath(); ctx.arc(-6, -104, 9, 0, TAU); ctx.fill();
  ctx.restore();
}
function hayBale(x, y) {
  ctx.save(); ctx.translate(x, y); ctx.strokeStyle = INK; ctx.lineWidth = 3;
  ctx.fillStyle = '#e8c25a'; ctx.beginPath(); ctx.ellipse(0, -18, 26, 18, 0, 0, TAU); ctx.fill(); ctx.stroke();
  ctx.strokeStyle = '#b8902e'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(-6, -18, 8, 0, TAU); ctx.arc(-6, -18, 14, 0, TAU); ctx.stroke();
  ctx.restore();
}
function barn(x, y) {
  ctx.save(); ctx.translate(x, y); ctx.strokeStyle = INK; ctx.lineWidth = 4; ctx.lineJoin = 'round';
  ctx.fillStyle = '#c8402e'; ctx.beginPath(); ctx.moveTo(-60, 0); ctx.lineTo(-60, -70); ctx.lineTo(-40, -100); ctx.lineTo(40, -100); ctx.lineTo(60, -70); ctx.lineTo(60, 0); ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#fff4e2'; ctx.fillRect(-20, -46, 40, 46); ctx.strokeRect(-20, -46, 40, 46);
  ctx.beginPath(); ctx.moveTo(-20, -46); ctx.lineTo(20, 0); ctx.moveTo(20, -46); ctx.lineTo(-20, 0); ctx.stroke();
  ctx.restore();
}
function pineTree(x, y, s) {
  ctx.save(); ctx.translate(x, y); ctx.scale(s, s); ctx.strokeStyle = INK; ctx.lineWidth = 3.5; ctx.lineJoin = 'round';
  ctx.fillStyle = '#6a4a32'; ctx.fillRect(-5, -18, 10, 18); ctx.strokeRect(-5, -18, 10, 18);
  for (const [w, top, bot] of [[38, -64, -14], [30, -92, -46], [20, -116, -76]]) {
    ctx.fillStyle = '#2f6a52'; ctx.beginPath(); ctx.moveTo(-w, bot); ctx.lineTo(0, top); ctx.lineTo(w, bot); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.moveTo(-w * 0.55, top + (bot - top) * 0.5); ctx.lineTo(0, top); ctx.lineTo(w * 0.55, top + (bot - top) * 0.5); ctx.quadraticCurveTo(0, top + (bot - top) * 0.36, -w * 0.55, top + (bot - top) * 0.5); ctx.fill();
  }
  ctx.restore();
}
function cabin(x, y, t) {
  ctx.save(); ctx.translate(x, y); ctx.strokeStyle = INK; ctx.lineWidth = 4; ctx.lineJoin = 'round';
  ctx.fillStyle = '#8a5a32'; ctx.fillRect(-56, -60, 112, 60); ctx.strokeRect(-56, -60, 112, 60);
  ctx.strokeStyle = 'rgba(28,18,38,.4)'; ctx.lineWidth = 2; for (let yy = -48; yy < 0; yy += 12) { ctx.beginPath(); ctx.moveTo(-56, yy); ctx.lineTo(56, yy); ctx.stroke(); }
  ctx.strokeStyle = INK; ctx.lineWidth = 4; ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.moveTo(-70, -56); ctx.lineTo(0, -104); ctx.lineTo(70, -56); ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#ffd27a'; ctx.fillRect(-36, -42, 22, 20); ctx.strokeRect(-36, -42, 22, 20);
  ctx.fillStyle = '#6a6478'; ctx.fillRect(28, -108, 14, 30); ctx.strokeRect(28, -108, 14, 30);
  for (let i = 0; i < 3; i++) { const ph = (t * 0.25 + i / 3) % 1; ctx.globalAlpha = 0.5 * (1 - ph); ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.arc(35 + ph * 30, -118 - ph * 80, 8 + ph * 16, 0, TAU); ctx.fill(); }
  ctx.globalAlpha = 1; ctx.restore();
}
// weather in front of everything: leaves tumbling in autumn, snow in winter (screen space, drifting with the camera)
function drawWeather(th, cam, t) {
  if (calm()) return;
  if ((th === 'meadow' || th === 'autumn') && wxFireflies(th)) {   // fireflies blinking about (after dark, when it is dry)
    const r = srnd(91); ctx.save(); ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 18; i++) {
      const x = ((r() * W * 1.4 + Math.sin(t * 0.4 + i) * 60 - cam.x * cam.z * 0.6) % (W * 1.3) + W * 1.3) % (W * 1.3) - W * 0.15, y = H * (0.3 + r() * 0.55) + Math.sin(t * 0.9 + i * 2) * 30;
      const a = Math.max(0, Math.sin(t * (1 + r()) + i * 3)); if (a < 0.05) continue;
      const g = ctx.createRadialGradient(x, y, 0, x, y, 14); g.addColorStop(0, `rgba(220,255,140,${0.8 * a})`); g.addColorStop(1, 'rgba(220,255,140,0)'); ctx.fillStyle = g; ctx.fillRect(x - 14, y - 14, 28, 28);
    }
    ctx.restore();
  }
  if (th === 'blossom' || th === 'abyss' || th === 'manor' || th === 'carnival') {
    // petals drifting down; marine snow sinking; dust in candlelight; confetti
    const r = srnd(th.length * 31), n = th === 'abyss' ? 60 : 40;
    for (let i = 0; i < n; i++) {
      const depth = 0.5 + r() * 0.8, fall = th === 'abyss' ? 14 : th === 'manor' ? 6 : 50, drift = th === 'blossom' ? 40 : 8;
      const x = ((r() * W * 1.3 + t * drift * depth + Math.sin(t * 1.3 + i) * 24 - cam.x * cam.z * depth * 0.3) % (W * 1.2) + W * 1.2) % (W * 1.2) - W * 0.1;
      const y = ((r() * H + t * fall * depth - cam.y * cam.z * depth * 0.3) % (H * 1.1) + H * 1.1) % (H * 1.1) - H * 0.05;
      if (th === 'blossom' || th === 'carnival') { ctx.save(); ctx.translate(x, y); ctx.rotate(t * 2 + i); ctx.scale(Math.cos(t * 3 + i), 1); ctx.fillStyle = th === 'blossom' ? ['#ffc4dc', '#ff9ac8', '#ffffff'][i % 3] : ['#ff4f5f', '#ffd23f', '#49a6ff', '#5cc84c', '#ff8ad8'][i % 5]; if (th === 'blossom') { ctx.beginPath(); ctx.ellipse(0, 0, 5 * depth, 3 * depth, 0, 0, TAU); ctx.fill(); } else ctx.fillRect(-3 * depth, -2 * depth, 6 * depth, 4 * depth); ctx.restore(); }
      else { ctx.fillStyle = th === 'abyss' ? `rgba(200,240,255,${0.25 + depth * 0.2})` : `rgba(255,220,180,${0.2 + Math.sin(t * 2 + i) * 0.15})`; ctx.beginPath(); ctx.arc(x, y, 1.2 * depth + 0.4, 0, TAU); ctx.fill(); }
    }
  }
  if (th === 'city' || th === 'harbor' || th === 'desert' || th === 'cave') {
    const r = srnd(th.length * 17), n = th === 'city' || th === 'harbor' ? 70 : 30;
    for (let i = 0; i < n; i++) {
      const depth = 0.5 + r() * 0.8;
      if (th === 'city' || th === 'harbor') { // rain: thin slanted streaks
        const x = ((r() * W * 1.3 + t * 160 * depth - cam.x * cam.z * depth * 0.3) % (W * 1.2) + W * 1.2) % (W * 1.2) - W * 0.1, y = ((r() * H + t * 900 * depth) % (H * 1.1) + H * 1.1) % (H * 1.1) - H * 0.05;
        ctx.strokeStyle = 'rgba(170,200,255,.45)'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x - 5 * depth, y + 18 * depth); ctx.stroke();
      } else { // drifting dust, or glowing spores rising in the dark
        const up = th === 'cave' ? -1 : 0.2, x = ((r() * W * 1.3 + t * (th === 'desert' ? 90 : 12) * depth + Math.sin(t + i) * 20 - cam.x * cam.z * depth * 0.3) % (W * 1.2) + W * 1.2) % (W * 1.2) - W * 0.1;
        const y = ((r() * H + t * 20 * up * depth - cam.y * cam.z * depth * 0.3) % (H * 1.1) + H * 1.1) % (H * 1.1) - H * 0.05;
        ctx.fillStyle = th === 'cave' ? `rgba(160,240,255,${0.35 + Math.sin(t * 3 + i) * 0.25})` : 'rgba(255,230,180,.5)'; ctx.beginPath(); ctx.arc(x, y, (th === 'cave' ? 2 : 1.5) * depth + 0.5, 0, TAU); ctx.fill();
      }
    }
    return;
  }
  if (th !== 'autumn' && th !== 'winter') return;
  const r = srnd(th.length * 31), snow = th === 'winter', n = snow ? (PR().quality === 'low' ? 40 : 90) : 22;
  for (let i = 0; i < n; i++) {
    const depth = 0.4 + r() * 0.8, fall = (snow ? 40 : 60) + r() * 50, sway = Math.sin(t * (0.8 + r()) + i) * (snow ? 20 : 60);
    const x = ((r() * W * 1.4 - cam.x * cam.z * depth * 0.3 + sway + t * (snow ? 10 : 50) * depth) % (W * 1.2) + W * 1.2) % (W * 1.2) - W * 0.1;
    const y = ((r() * H + t * fall * depth - cam.y * cam.z * depth * 0.3) % (H * 1.1) + H * 1.1) % (H * 1.1) - H * 0.05;
    if (snow) { ctx.fillStyle = 'rgba(255,255,255,.85)'; ctx.beginPath(); ctx.arc(x, y, 1.5 + depth * 2.2, 0, TAU); ctx.fill(); }
    else { ctx.save(); ctx.translate(x, y); ctx.rotate(t * (1 + r() * 2) + i); ctx.scale(Math.cos(t * 2 + i), 1); ctx.fillStyle = THEMES.autumn.leaves[i % 4]; ctx.strokeStyle = INK; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.ellipse(0, 0, 7 * depth, 3.5 * depth, 0, 0, TAU); ctx.fill(); ctx.stroke(); ctx.restore(); }
  }
}
// a gnarled, leafless tree for the dark forest: a twisting trunk, crooked branches, roots clawing at the ground
function twistedTree(x, y, s, r, col, t) {
  ctx.save(); ctx.translate(x, y); ctx.scale(s, s); ctx.fillStyle = col; ctx.strokeStyle = col; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(-26, 0); ctx.bezierCurveTo(-30, -80, 10, -120, -6, -220); ctx.lineTo(10, -220); ctx.bezierCurveTo(30, -120, -6, -80, 26, 0); ctx.closePath(); ctx.fill();
  ctx.lineWidth = 9; ctx.beginPath(); for (const [a, l] of [[-2.4, 90], [-0.7, 110], [-2.0, 70], [-1.1, 80]]) { const bx = 2, by = -150 - l * 0.4; ctx.moveTo(bx, by); ctx.quadraticCurveTo(bx + Math.cos(a) * l * 0.6, by + Math.sin(a) * l * 0.3 - 20, bx + Math.cos(a) * l, by + Math.sin(a) * l * 0.6); } ctx.stroke();
  ctx.lineWidth = 6; ctx.beginPath(); for (const d of [-1, 1]) { ctx.moveTo(d * 18, -6); ctx.quadraticCurveTo(d * 50, -14, d * 70, 4); } ctx.stroke();
  ctx.restore();
}
// a cluster of glowing mushrooms
function glowShroom(x, y, s, col, t) {
  ctx.save(); ctx.translate(x, y); ctx.scale(s, s);
  const p = 0.6 + Math.sin(t * 2) * 0.2, gl = ctx.createRadialGradient(0, -20, 2, 0, -20, 60); gl.addColorStop(0, `rgba(160,255,220,${0.35 * p})`); gl.addColorStop(1, 'rgba(120,255,200,0)'); ctx.fillStyle = gl; ctx.fillRect(-60, -80, 120, 120);
  for (const [dx, h, w] of [[-12, 26, 14], [8, 38, 18], [22, 18, 10]]) { ctx.fillStyle = '#d8e8e0'; ctx.fillRect(dx - 2, -h, 4, h); ctx.fillStyle = col; ctx.beginPath(); ctx.ellipse(dx, -h, w, w * 0.55, 0, Math.PI, 0); ctx.fill(); }
  ctx.restore();
}
function crystals(x, y, s, col, t) {
  ctx.save(); ctx.translate(x, y); ctx.scale(s, s); ctx.strokeStyle = INK; ctx.lineWidth = 3;
  ctx.globalAlpha = 0.25 + Math.sin(t * 2) * 0.08; ctx.fillStyle = col; ctx.beginPath(); ctx.arc(0, -30, 46, 0, TAU); ctx.fill(); ctx.globalAlpha = 1;
  for (const [dx, h, a] of [[-14, 46, -0.3], [0, 70, 0], [16, 52, 0.35]]) { ctx.save(); ctx.rotate(a); ctx.fillStyle = col; ctx.beginPath(); ctx.moveTo(dx - 9, 0); ctx.lineTo(dx - 9, -h + 14); ctx.lineTo(dx, -h); ctx.lineTo(dx + 9, -h + 14); ctx.lineTo(dx + 9, 0); ctx.closePath(); ctx.fill(); ctx.stroke(); ctx.fillStyle = 'rgba(255,255,255,.5)'; ctx.fillRect(dx - 5, -h + 16, 3, h - 22); ctx.restore(); }
  ctx.restore();
}
function cactus(x, y, s) {
  ctx.save(); ctx.translate(x, y); ctx.scale(s, s); ctx.strokeStyle = INK; ctx.lineWidth = 4; ctx.lineJoin = 'round'; ctx.fillStyle = '#4a9a54';
  ctx.beginPath(); roundRect(ctx, -10, -90, 20, 90, 10); ctx.fill(); ctx.stroke();
  ctx.beginPath(); roundRect(ctx, -34, -64, 12, 34, 6); ctx.fill(); ctx.stroke(); ctx.fillRect(-26, -38, 18, 10); ctx.strokeRect(-26, -38, 18, 10);
  ctx.beginPath(); roundRect(ctx, 22, -76, 12, 30, 6); ctx.fill(); ctx.stroke(); ctx.fillRect(8, -52, 20, 10); ctx.strokeRect(8, -52, 20, 10);
  ctx.restore();
}
function buriedScrap(x, y, r) {
  ctx.save(); ctx.translate(x, y); ctx.rotate((r() - 0.5) * 0.6); ctx.strokeStyle = INK; ctx.lineWidth = 3;
  ctx.fillStyle = '#8a4a2a'; ctx.beginPath(); ctx.arc(0, 0, 26, Math.PI, 0); ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#5a5468'; ctx.fillRect(-6, -42, 8, 20); ctx.strokeRect(-6, -42, 8, 20);
  ctx.restore();
}
function pick2(r, a) { return a[(r() * a.length) | 0]; }
function neonSign(x, y, text, col, t) {
  ctx.font = '400 34px "Lilita One", sans-serif'; const w = ctx.measureText(text).width + 28;
  ctx.fillStyle = 'rgba(10,6,16,.85)'; ctx.fillRect(x - 4, y - 30, w, 44);
  const on = Math.sin(t * 7 + x) > -0.92;
  ctx.fillStyle = on ? col : 'rgba(120,120,120,.4)'; ctx.globalAlpha = on ? 0.25 : 0; ctx.fillRect(x - 12, y - 38, w + 16, 60); ctx.globalAlpha = 1;
  ctx.fillText(text, x + 10, y + 3);
}

/* ---------------- shapes ---------------- */
function gearPath(g, r, teeth) {
  g.beginPath();
  const n = teeth * 2;
  for (let i = 0; i <= n * 2; i++) { const a = i / (n * 2) * TAU, rr = (i % 4 < 2) ? r : r * 0.78; g.lineTo(Math.cos(a) * rr, Math.sin(a) * rr); }
  g.closePath();
}
// a gear as a coin-thick disc turning about its upright axis: the dark rim is the sprite stacked from the back face to the
// front, then the bright face, and a glint sweeps across as it turns to face you
let GEAR_DARK = null;
function drawGear3D(g, x, y, a, s) {
  const c = Math.cos(a), sn = Math.sin(a), w = Math.max(0.06, Math.abs(c)), th = 7 * s, front = gearSprite();
  if (!GEAR_DARK) { GEAR_DARK = document.createElement('canvas'); GEAR_DARK.width = GEAR_DARK.height = 64; const q = GEAR_DARK.getContext('2d'); q.drawImage(front, 0, 0); q.globalCompositeOperation = 'source-atop'; q.fillStyle = '#7a5410'; q.fillRect(0, 0, 64, 64); }
  g.save(); g.translate(x, y);
  const n = 5;
  for (let i = 0; i <= n; i++) {
    const o = th * sn * (0.5 - i / n);
    g.save(); g.translate(o, 0); g.scale(w * s, s); g.drawImage(i === n ? front : GEAR_DARK, -32, -32); g.restore();
  }
  if (w > 0.75) { // the glint
    const k = (w - 0.75) / 0.25; g.save(); g.globalCompositeOperation = 'lighter'; g.globalAlpha = 0.55 * k; g.fillStyle = '#ffffff';
    g.rotate(-0.6); g.beginPath(); g.ellipse(-th * sn * 2, -4, 4 * s * w, 22 * s, 0, 0, TAU); g.fill(); g.restore();
  }
  g.restore();
}
// a sprite cache: the golden gear, drawn once
let GEAR_SPR = null;
function gearSprite() {
  if (GEAR_SPR) return GEAR_SPR;
  const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'); g.translate(32, 32);
  g.fillStyle = 'rgba(255,220,90,.25)'; g.beginPath(); g.arc(0, 0, 30, 0, TAU); g.fill();
  gearPath(g, 20, 8); g.fillStyle = '#ffc93a'; g.fill(); g.lineWidth = 3.5; g.strokeStyle = INK; g.stroke();
  g.fillStyle = '#ffe9a0'; g.beginPath(); g.arc(-4, -5, 8, Math.PI, Math.PI * 1.7); g.lineTo(-4, -5); g.fill();
  g.beginPath(); g.arc(0, 0, 6, 0, TAU); g.fillStyle = '#b8862a'; g.fill(); g.stroke();
  return (GEAR_SPR = c);
}

/* ---------------- the robot: a stick figure in very loud pants ---------------- */
const PANTS_COL = {
  copper: { base: '#e07a35', hi: '#ffb066', dk: '#9a4a22', rod: '#c9c3cf' },
  neon:   { base: '#251a3a', hi: '#49f0ff', dk: '#120c1e', rod: '#49f0ff', glow: '#49f0ff' },
  camo:   { base: '#66703c', hi: '#9aa05a', dk: '#3c4424', rod: '#b0aa90', spots: ['#3e4a26', '#8a7a4a', '#2a2e1a'] },
  gold:   { base: '#ffc430', hi: '#fff3a0', dk: '#b07a10', rod: '#fff3a0', shine: true },
};
const L_THIGH = 17, L_SHIN = 17, HIPOFF = -6, L_TORSO = 23, L_UARM = 12, L_FARM = 12, HEAD_R = 12.5;
// A pose, in the robot's own frame: x forward, y down, origin at the body circle (the feet are at y = +16).
// lean: torso tilt (forward +). hipX/hipY: where the hips are. legs/arms: [near, far], each [angle from straight down (forward +), bend].
// Arm angles are in the body frame (they do not tilt with the torso). head: nod (forward +). eyes: 0 open .. 1 shut.
// aim: gun arm angle (null = not aiming). sx, sy: squash and stretch.
function standPose() { return { lean: 0.04, hipX: 0, hipY: -12, legs: [[0.2, 0.08], [-0.18, 0.05]], arms: [[0.32, 0.35], [-0.28, 0.3]], head: 0, eyes: 0, wide: 0, aim: null, sx: 1, sy: 1 }; }
// where the head sits (for the hair): its centre and tilt in the robot's frame, plus the neck
function headLocal(p) {
  const nx = p.hipX + Math.sin(p.lean) * L_TORSO, ny = p.hipY + HIPOFF - Math.cos(p.lean) * L_TORSO, a = p.lean + p.head;
  return { x: nx + Math.sin(a) * (HEAD_R + 2), y: ny - Math.cos(a) * (HEAD_R + 2), a, nx, ny };
}
function drawBot(g, p) {
  const P = PANTS_COL[p.pants] || PANTS_COL.copper;
  g.save();
  g.translate(0, 16); g.scale((p.face || 1) * (p.sx || 1), p.sy || 1); g.translate(0, -16);
  g.lineCap = 'round'; g.lineJoin = 'round';
  const hip = [p.hipX, p.hipY + HIPOFF], H = headLocal(p), neck = [H.nx, H.ny];
  const sh = [neck[0] - Math.sin(p.lean) * 3, neck[1] + Math.cos(p.lean) * 3];
  const arm = (a, far) => {
    const s = a[0], e = a[1], ex = sh[0] + Math.sin(s) * L_UARM, ey = sh[1] + Math.cos(s) * L_UARM, hx = ex + Math.sin(s + e) * L_FARM, hy = ey + Math.cos(s + e) * L_FARM;
    g.strokeStyle = far ? '#4a3a5a' : INK; g.lineWidth = 4.2; g.beginPath(); g.moveTo(sh[0], sh[1]); g.lineTo(ex, ey); g.lineTo(hx, hy); g.stroke();
    g.fillStyle = far ? '#4a3a5a' : INK; g.beginPath(); g.arc(hx, hy, 3.6, 0, TAU); g.fill();
    return [hx, hy, s + e];
  };
  const leg = (l, far) => {
    const th = l[0], kn = l[1], kx = hip[0] + Math.sin(th) * L_THIGH, ky = hip[1] + Math.cos(th) * L_THIGH, a2 = th - kn;
    const fx = kx + Math.sin(a2) * L_SHIN, fy = ky + Math.cos(a2) * L_SHIN, dx = Math.sin(a2), dy = Math.cos(a2);
    // the shoe first, so the cuff sits over it
    g.save(); g.translate(fx, fy); g.rotate(-a2);
    g.fillStyle = far ? '#3a2a48' : INK; g.beginPath(); g.ellipse(3.5, 0.5, 7, 3.6, 0, 0, TAU); g.fill();
    g.restore();
    const col = far ? P.dk : P.base;
    g.strokeStyle = INK; g.lineWidth = 12.5; g.beginPath(); g.moveTo(hip[0], hip[1]); g.lineTo(kx, ky); g.lineTo(fx - dx * 4, fy - dy * 4); g.stroke();
    g.strokeStyle = col; g.lineWidth = 8.5; g.beginPath(); g.moveTo(hip[0], hip[1]); g.lineTo(kx, ky); g.lineTo(fx - dx * 4, fy - dy * 4); g.stroke();
    // the flared cuff
    const px = dy, py = -dx, c1x = fx - dx * 11, c1y = fy - dy * 11, c2x = fx - dx * 1.5, c2y = fy - dy * 1.5;
    g.fillStyle = col; g.strokeStyle = INK; g.lineWidth = 2.4; g.beginPath();
    g.moveTo(c1x + px * 4.5, c1y + py * 4.5); g.quadraticCurveTo(c2x + px * 6, c2y + py * 6 - dy * 3, c2x + px * 10, c2y + py * 10); g.lineTo(c2x - px * 10, c2y - py * 10); g.quadraticCurveTo(c2x - px * 6, c2y - py * 6 - dy * 3, c1x - px * 4.5, c1y - py * 4.5); g.closePath(); g.fill(); g.stroke();
    if (!far) {
      if (P.spots) { g.fillStyle = P.spots[0]; g.beginPath(); g.arc((hip[0] + kx) / 2, (hip[1] + ky) / 2, 3.2, 0, TAU); g.fill(); g.fillStyle = P.spots[2]; g.beginPath(); g.arc((kx + fx) / 2, (ky + fy) / 2, 2.5, 0, TAU); g.fill(); }
      g.strokeStyle = P.hi; g.lineWidth = 2.2; g.globalAlpha = 0.85; g.beginPath(); g.moveTo(hip[0] + Math.cos(th) * 3, hip[1] - Math.sin(th) * 3); g.lineTo(kx + Math.cos(th) * 3, ky - Math.sin(th) * 3); g.stroke(); g.globalAlpha = 1;
      // the hydraulic piston down the side of the leg
      g.strokeStyle = INK; g.lineWidth = 4.5; g.beginPath(); g.moveTo(hip[0] - Math.cos(th) * 4, hip[1] + Math.sin(th) * 4); g.lineTo((hip[0] + kx) / 2 - Math.cos(th) * 4, (hip[1] + ky) / 2 + Math.sin(th) * 4); g.stroke();
      g.strokeStyle = P.rod; g.lineWidth = 2; g.beginPath(); g.moveTo(hip[0] - Math.cos(th) * 4, hip[1] + Math.sin(th) * 4); g.lineTo(kx - Math.cos(a2) * 3.5, ky + Math.sin(a2) * 3.5); g.stroke();
    }
  };
  const look0 = p.look || SAVE.look;
  if (look0.cape && look0.cape !== 'none' && !p.noCape) drawStaticCape(g, look0.cape, neck, look0);
  arm(p.arms[1], true);
  leg(p.legs[1], true);
  // the seat of the pants and the belt
  g.fillStyle = P.base; g.strokeStyle = INK; g.lineWidth = 2.6; g.beginPath(); g.arc(hip[0], hip[1] + 1, 6.5, 0, TAU); g.fill(); g.stroke();
  g.save(); g.translate(hip[0], hip[1]); g.rotate(p.lean); g.fillStyle = '#2b2238'; roundRect(g, -8.5, -5, 17, 5, 2); g.fill(); g.fillStyle = P.shine ? '#fff3a0' : '#c9c3cf'; g.fillRect(-2, -4.2, 4, 3.4); g.restore();
  // the spine: one bendy line
  g.strokeStyle = INK; g.lineWidth = 4.6; g.beginPath(); g.moveTo(hip[0], hip[1] - 3);
  g.quadraticCurveTo((hip[0] + neck[0]) / 2 - Math.cos(p.lean) * 3 * (p.lean - 0.15), (hip[1] + neck[1]) / 2, neck[0], neck[1]); g.stroke();
  leg(p.legs[0], false);
  // the head: a big round steel ball with two neon eyes and a bolt
  const look = p.look || SAVE.look, hc = LOOKS.hairCol[look.hairCol] || '#eeeaf3', ec = LOOKS.eyes[look.eyes] || '#3fe8ff';
  g.save(); g.translate(H.x, H.y); g.rotate(H.a);
  if (p.bigHead || (SAVE.cheats && SAVE.cheats.on.bighead)) g.scale(1.9, 1.9);
  drawHair(g, look.hair, hc, p.hairOff);
  g.fillStyle = p.hurt ? '#ffd0d4' : '#eeeaf3'; g.strokeStyle = INK; g.lineWidth = 3.2; g.beginPath(); g.arc(0, 0, HEAD_R, 0, TAU); g.fill(); g.stroke();
  g.fillStyle = 'rgba(28,18,38,.1)'; g.beginPath(); g.arc(0, 0, HEAD_R - 1.5, 0.3, 2.4); g.lineTo(0, 0); g.fill();
  g.fillStyle = '#8a8296'; g.beginPath(); g.arc(-5.5, 3.5, 2.2, 0, TAU); g.fill(); g.strokeStyle = INK; g.lineWidth = 1.4; g.stroke();
  drawFace(g, look.face || 'twin', p.hurt ? '#ff5f6f' : ec, p.eyes || 0, 1 + (p.wide || 0) * 0.5);
  if (look.hair === 'bald') { g.fillStyle = 'rgba(255,255,255,.9)'; g.beginPath(); g.ellipse(-3, -7.5, 3.6, 1.8, -0.5, 0, TAU); g.fill(); }
  drawHat(tintedFor(g, look, 'hat', look.hat), look.hat);
  g.restore();
  // the near arm, holding the gun if there is one
  const W = p.gun && WEAPONS[p.gun];
  if (p.gun === 'kungfu' && p.aim !== null && p.aim !== undefined) {
    // Kung Fu: a straight jab along the aim (the arm snaps out and back), a guard up by the chin between jabs
    const sw = p.swing, back = Math.cos(p.aim) < 0 ? -1 : 1;
    if (sw !== null && sw !== undefined) {
      const k = Math.sin(clamp(sw, 0, 1) * Math.PI), h = arm([Math.PI / 2 - p.aim, (1 - k) * 1.7 * back], false);
      if (k > 0.5) { g.save(); g.strokeStyle = 'rgba(255,255,255,.6)'; g.lineWidth = 2; for (const o of [-5, 0, 5]) { g.beginPath(); g.moveTo(h[0] - Math.cos(p.aim) * 18 + o * Math.sin(p.aim), h[1] - Math.sin(p.aim) * 18 - o * Math.cos(p.aim)); g.lineTo(h[0] - Math.cos(p.aim) * 6 + o * Math.sin(p.aim), h[1] - Math.sin(p.aim) * 6 - o * Math.cos(p.aim)); g.stroke(); } g.restore(); }
      g.save(); g.translate(h[0], h[1]); g.rotate(p.aim); drawGun(g, 'kungfu', false); g.restore();
    } else {
      const h = arm([Math.PI / 2 - (back > 0 ? 0.15 : Math.PI - 0.15), 1.35 * back], false);   // (fist out in front of the chest)
      g.save(); g.translate(h[0], h[1]); drawGun(g, 'kungfu', false); g.restore();
    }
  } else if (W && W.melee && p.aim !== null && p.aim !== undefined) {
    const sw = p.swing;
    if (sw !== null && sw !== undefined) {
      // a swing whips the blade from high behind you, through the aim, and on down (eased: fast, then settling),
      // with fading afterimages of the blade along the way
      const e = 1 - Math.pow(1 - sw, 3), back = Math.cos(p.aim) < 0 ? -1 : 1, ang = q => p.aim + back * (-2.0 + 3.3 * q), reachL = L_UARM + L_FARM;
      if (p.gun !== 'knife') for (let k = 3; k >= 1; k--) {
        const a = ang(Math.max(0, e - k * 0.13)); g.save(); g.globalAlpha = 0.2 * (4 - k) / 3;
        g.translate(sh[0] + Math.cos(a) * reachL, sh[1] + Math.sin(a) * reachL); g.rotate(a); if (back < 0) g.scale(1, -1); drawGun(g, p.gun, false); g.restore();
      }
      const a = ang(e), h = arm([Math.PI / 2 - a, 0], false);
      g.save(); g.translate(h[0], h[1]); g.rotate(a); if (back < 0) g.scale(1, -1); drawGun(g, p.gun, false); g.restore();
    } else {
      // at rest a blade is held low and trailing: the knife in a reverse grip, the machete hanging back, the sword
      // swept up behind you. [arm angle, blade angle] in the body frame (0 = forward, + = down)
      const pose = { knife: [0.9, 2.75], machete: [1.15, 2.35], sword: [1.3, -2.55] }[p.gun] || [1, 2.4];
      const h = arm([Math.PI / 2 - pose[0], -0.35], false);
      g.save(); g.translate(h[0], h[1]); g.rotate(pose[1]); drawGun(g, p.gun, false); g.restore();
    }
  } else if (p.gun && p.aim !== null && p.aim !== undefined) {
    // a gun points dead along the aim, and kicks up and back when it fires
    const kick = p.kick || 0, a = p.aim - (kick * 0.32 - (p.reload || 0) * 0.7) * (Math.cos(p.aim) < 0 ? -1 : 1);
    const h = arm([Math.PI / 2 - a, kick * 0.5 * (Math.cos(p.aim) < 0 ? -1 : 1)], false);
    g.save(); g.translate(h[0], h[1]); g.rotate(a); g.translate(-kick * 4, 0); if (Math.cos(p.aim) < 0) g.scale(1, -1); drawGun(g, p.gun, p.flash); g.restore();
  } else {
    const h = arm(p.arms[0], false);
    if (p.gun) { g.save(); g.translate(h[0], h[1]); g.rotate(Math.PI / 2 - h[2]); drawGun(g, p.gun, false); g.restore(); }
  }
  g.restore();
}
// the eyes (and whatever is worn over them), in the head frame: the eyes sit at x 3..12, y -4..2
function drawFace(g, face, ec, shut, ew) {
  const glow = (x, y, rx, ry) => { g.fillStyle = ec; g.globalAlpha = 0.35; g.beginPath(); g.ellipse(x, y, rx * ew, ry * ew, 0, 0, TAU); g.fill(); g.globalAlpha = 1; };
  const closed = () => { g.strokeStyle = INK; g.lineWidth = 2; g.beginPath(); g.moveTo(3, 0); g.quadraticCurveTo(5, 1.6, 7, 0); g.moveTo(8.5, -0.5); g.quadraticCurveTo(10, 1, 11.5, -0.5); g.stroke(); };
  const twin = () => {
    if (shut > 0.6) return closed();
    glow(7.5, -1, 7, 5.5); g.fillStyle = ec; const eh = 6 * (1 - shut) * ew;
    roundRect(g, 3.2, -1 - eh / 2, 3.4 * ew, Math.max(1.2, eh), 1.6); g.fill(); roundRect(g, 8.6, -1.6 - eh / 2, 3.2 * ew, Math.max(1.2, eh), 1.6); g.fill();
    g.fillStyle = '#ffffff'; g.fillRect(3.8, -1 - eh / 2 + 0.8, 1.2, 1.2);
  };
  const star = (x, y, r) => { g.beginPath(); for (let k = 0; k < 10; k++) { const rr = k % 2 ? r * 0.45 : r, a = -Math.PI / 2 + k * Math.PI / 5; g.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); } g.closePath(); g.fill(); };
  g.lineJoin = 'round'; g.lineCap = 'round';
  if (face === 'visor') {
    if (shut > 0.6) { g.strokeStyle = INK; g.lineWidth = 2; g.beginPath(); g.moveTo(3, 0); g.lineTo(12.5, -0.6); g.stroke(); return; }
    g.fillStyle = INK; roundRect(g, 1.8, -5, 12, 7.5, 3); g.fill();
    glow(7.6, -1.2, 8, 4.5); g.fillStyle = ec; roundRect(g, 3, -1.2 - 2.2 * (1 - shut), 10, Math.max(1, 4.4 * (1 - shut)), 2); g.fill();
    g.fillStyle = 'rgba(255,255,255,.85)'; g.fillRect(4, -3, 3, 1.1);
  } else if (face === 'cyclops') {
    if (shut > 0.6) { g.strokeStyle = INK; g.lineWidth = 2.2; g.beginPath(); g.moveTo(4, -0.5); g.quadraticCurveTo(7.5, 2, 11, -0.5); g.stroke(); return; }
    glow(7.5, -1, 7.5, 7); g.fillStyle = '#f8f6fb'; g.strokeStyle = INK; g.lineWidth = 1.8; g.beginPath(); g.ellipse(7.5, -1, 4.6 * ew, 4.6 * ew * (1 - shut * 0.8), 0, 0, TAU); g.fill(); g.stroke();
    g.fillStyle = ec; g.beginPath(); g.arc(8.6, -1, 2.6 * ew * (1 - shut * 0.5), 0, TAU); g.fill(); g.fillStyle = INK; g.beginPath(); g.arc(9, -1, 1.1, 0, TAU); g.fill();
    g.fillStyle = '#fff'; g.fillRect(6.2, -3.6, 1.3, 1.3);
  } else if (face === 'angry') {
    twin(); g.strokeStyle = INK; g.lineWidth = 2.2; g.beginPath(); g.moveTo(2.5, -6.5); g.lineTo(7, -4.4); g.moveTo(8.2, -4.6); g.lineTo(12.5, -7); g.stroke();
  } else if (face === 'shades') {
    g.fillStyle = INK; g.strokeStyle = INK; g.lineWidth = 1.6;
    g.beginPath(); g.moveTo(-8, -3); g.lineTo(2, -3.5); g.stroke();
    g.lineWidth = 2.2; g.beginPath(); g.moveTo(-9, -3.5); g.lineTo(1.5, -3.5); g.stroke();
    roundRect(g, 1.2, -5.4, 6.6, 6.4, 2.4); g.fill(); roundRect(g, 7.4, -5.8, 6.2, 6.2, 2.4); g.fill(); g.fillRect(6.5, -4, 2, 1.8);
    g.fillStyle = ec; g.globalAlpha = 0.5; g.fillRect(2.4, -1.4, 4, 1.2); g.fillRect(8.6, -1.8, 3.6, 1.2); g.globalAlpha = 1;
    g.strokeStyle = 'rgba(255,255,255,.75)'; g.lineWidth = 1.1; g.beginPath(); g.moveTo(2.8, -2); g.lineTo(4.4, -3.8); g.moveTo(9, -2.4); g.lineTo(10.4, -4.2); g.stroke();
  } else if (face === 'hearts') {
    if (shut > 0.6) return closed();
    glow(7.5, -1, 7, 5.5); g.fillStyle = ec;
    const heart = (x, y, r) => { g.beginPath(); g.moveTo(x, y + r * 0.9); g.bezierCurveTo(x - r * 1.4, y - r * 0.1, x - r * 0.7, y - r * 1.3, x, y - r * 0.45); g.bezierCurveTo(x + r * 0.7, y - r * 1.3, x + r * 1.4, y - r * 0.1, x, y + r * 0.9); g.fill(); };
    const beat = 1 + Math.sin((typeof G !== 'undefined' ? G.t : 0) * 7) * 0.08; heart(4.9, -1, 2.6 * ew * beat); heart(10.2, -1.6, 2.4 * ew * beat);
  } else if (face === 'monocle') {
    twin(); g.strokeStyle = '#ffc93a'; g.lineWidth = 1.6; g.beginPath(); g.arc(10.2, -1.6, 4.2, 0, TAU); g.stroke();
    g.strokeStyle = INK; g.lineWidth = 0.8; g.stroke(); g.strokeStyle = '#ffc93a'; g.lineWidth = 1; g.setLineDash([1.5, 1.2]); g.beginPath(); g.moveTo(10.5, 2.6); g.quadraticCurveTo(9, 9, 3, 10); g.stroke(); g.setLineDash([]);
  } else if (face === 'mask') {
    g.fillStyle = INK; g.beginPath(); g.moveTo(-12, -5.5); g.quadraticCurveTo(0, -8, 13, -5.6); g.quadraticCurveTo(13.5, 0, 12.8, 2.4); g.quadraticCurveTo(0, 3.5, -12.2, 1); g.closePath(); g.fill();
    g.beginPath(); g.moveTo(-11.5, -3); g.lineTo(-19, -6); g.lineTo(-17, -1); g.closePath(); g.fill(); g.beginPath(); g.moveTo(-11.5, -1); g.lineTo(-18, 3); g.lineTo(-14, 4); g.closePath(); g.fill();
    twin();
  } else if (face === 'moustache') {
    twin(); g.fillStyle = INK; g.beginPath(); g.moveTo(7.5, 4); g.quadraticCurveTo(3, 3, 1.5, 6.5); g.quadraticCurveTo(0, 8.5, -1.5, 6); g.quadraticCurveTo(0.5, 9.5, 3.5, 8);
    g.quadraticCurveTo(6, 7, 7.5, 6); g.quadraticCurveTo(9, 7, 11.5, 8); g.quadraticCurveTo(14, 9, 14.5, 5.5); g.quadraticCurveTo(13.5, 8, 12, 6); g.quadraticCurveTo(11, 3, 7.5, 4); g.fill();
  } else if (face === 'laser') {
    if (shut > 0.6) return closed();
    const fl = 0.75 + Math.sin((typeof G !== 'undefined' ? G.t : 0) * 30) * 0.25;
    g.fillStyle = INK; roundRect(g, 1.8, -5, 12, 7.5, 3); g.fill();
    g.save(); g.globalCompositeOperation = 'lighter'; g.fillStyle = `rgba(255,60,40,${0.5 * fl})`; g.beginPath(); g.ellipse(9, -1.2, 14, 4, 0, 0, TAU); g.fill(); g.restore();
    g.fillStyle = '#ff3a2a'; roundRect(g, 3, -2.6, 10, 2.8, 1.4); g.fill(); g.fillStyle = '#fff'; g.fillRect(4, -2, 4, 1);
  } else if (face === 'stars') {
    if (shut > 0.6) return closed();
    glow(7.5, -1, 7.5, 6); const tw = 1 + Math.sin((typeof G !== 'undefined' ? G.t : 0) * 5) * 0.12;
    g.fillStyle = ec; star(4.9, -1, 3.4 * ew * tw); star(10.2, -1.6, 3.1 * ew * tw); g.fillStyle = '#fff'; star(4.9, -1, 1.3); star(10.2, -1.6, 1.1);
  } else twin();
}
// the hair: one white flame-shaped tuft, Fancy Pants style: two little points on top and a big crescent sweeping back.
// It is drawn behind the head circle (head frame: x forward, y down). Only the three tips move (off = [[dx, dy] x 3]).
const HAIR_TIPS = [[17, -16], [4, -29], [-35, -34]];     // the forelock, the tall point, the crescent
/* ---------------- the newer scrap: hoppers, turrets, rollers, swoopers (drawn around their centre) ---------------- */
function drawCritter(g, f, t) {
  const flash = f.flash > 0;
  g.lineJoin = 'round'; g.lineCap = 'round'; g.strokeStyle = INK; g.lineWidth = 3;
  if (f.k === 'hopper') {
    const sq = f.st === 'crouch' ? 0.7 : f.st === 'air' ? 1.15 : 1, legs = f.st === 'air' ? 14 : f.st === 'crouch' ? 4 : 8;
    g.scale(f.face < 0 ? -1 : 1, 1);
    for (const lx of [-8, 8]) { g.beginPath(); g.moveTo(lx, 6); for (let i = 0; i <= 4; i++) g.lineTo(lx + (i % 2 ? 5 : -5), 6 + i / 4 * legs); g.stroke(); g.fillStyle = '#2b2238'; g.fillRect(lx - 6, 6 + legs, 12, 4); }
    g.save(); g.scale(1, sq); g.fillStyle = flash ? '#fff' : '#5cc84c'; g.beginPath(); g.ellipse(0, -2, 18, 13, 0, 0, TAU); g.fill(); g.stroke(); g.restore();
    for (const ex of [5, 13]) { g.fillStyle = '#fff'; g.beginPath(); g.arc(ex, -12 * sq, 5, 0, TAU); g.fill(); g.stroke(); g.fillStyle = INK; g.beginPath(); g.arc(ex + 1.5, -12 * sq, 2, 0, TAU); g.fill(); }
    g.fillStyle = '#ffd23f'; g.fillRect(-12, -2, 10, 4);
  } else if (f.k === 'turret') {
    g.fillStyle = '#4a4458'; roundRect(g, -22, 6, 44, 14, 4); g.fill(); g.stroke();
    g.save(); g.translate(0, -10); g.rotate(f.aim);
    g.fillStyle = '#6a6478'; g.fillRect(4, -5, 28, 10); g.strokeRect(4, -5, 28, 10);
    g.fillStyle = f.st === 'lock' ? '#ff3a3a' : '#2b2238'; g.fillRect(28, -6, 6, 12); g.strokeRect(28, -6, 6, 12);
    g.restore();
    g.fillStyle = flash ? '#fff' : '#8a8296'; g.beginPath(); g.arc(0, -4, 17, Math.PI, 0); g.lineTo(17, 8); g.lineTo(-17, 8); g.closePath(); g.fill(); g.stroke();
    g.fillStyle = f.st === 'idle' ? '#49f0ff' : '#ff3a3a'; g.beginPath(); g.arc(0, -8, 5, 0, TAU); g.fill(); g.stroke();
  } else if (f.k === 'roller') {
    g.rotate(f.spin);
    g.fillStyle = '#c9c3cf'; for (let i = 0; i < 10; i++) { const a = i / 10 * TAU; g.beginPath(); g.moveTo(Math.cos(a - 0.18) * 14, Math.sin(a - 0.18) * 14); g.lineTo(Math.cos(a) * 25, Math.sin(a) * 25); g.lineTo(Math.cos(a + 0.18) * 14, Math.sin(a + 0.18) * 14); g.closePath(); g.fill(); g.stroke(); }
    g.fillStyle = flash ? '#fff' : '#e8403a'; g.beginPath(); g.arc(0, 0, 15, 0, TAU); g.fill(); g.stroke();
    g.fillStyle = '#ffd23f'; g.beginPath(); g.arc(0, 0, 6, 0, TAU); g.fill(); g.stroke();
    g.beginPath(); g.moveTo(-10, 0); g.lineTo(10, 0); g.stroke();
  } else if (f.k === 'swooper') {
    const flap = f.st === 'dive' ? 0.2 : Math.sin(t * (f.st === 'hang' ? 9 : 18) + f.ph) * 0.6;
    for (const s of [-1, 1]) { g.save(); g.scale(s, 1); g.rotate(-flap); g.fillStyle = '#5a3a78'; g.beginPath(); g.moveTo(8, -2); g.quadraticCurveTo(26, -22, 40, -6); g.lineTo(32, -2); g.lineTo(28, 6); g.lineTo(20, 2); g.lineTo(14, 8); g.closePath(); g.fill(); g.stroke(); g.restore(); }
    g.fillStyle = flash ? '#fff' : '#3a2a4a'; g.beginPath(); g.ellipse(0, 0, 12, 14, 0, 0, TAU); g.fill(); g.stroke();
    g.fillStyle = '#ff3a3a'; for (const ex of [-4.5, 4.5]) { g.beginPath(); g.arc(ex, -3, 3, 0, TAU); g.fill(); }
    g.fillStyle = '#fff'; for (const ex of [-3, 3]) { g.beginPath(); g.moveTo(ex - 2, 6); g.lineTo(ex, 11); g.lineTo(ex + 2, 6); g.fill(); }
    for (const ex of [-8, 8]) { g.beginPath(); g.moveTo(ex, -11); g.lineTo(ex * 1.2, -20); g.lineTo(ex * 0.4, -12); g.closePath(); g.fillStyle = '#3a2a4a'; g.fill(); g.stroke(); }
  }
}
/* ---------------- capes ----------------
   In play the cape is a chain of points that swings and trails (js/anim.js); in pictures it just hangs. */
const CAPES = {
  hero:    { out: '#d8302a', in: '#8a1a1a' },
  shadow:  { out: '#2b2238', in: '#7a3ac8' },
  royal:   { out: '#7a3ac8', in: '#ffd23f', hem: '#ffd23f' },
  scarf:   { out: '#2ee6a6', in: '#ff5fa2', stripes: true, narrow: true },
  rainbow: { out: '#ff4f5f', in: '#ffffff', rainbow: ['#ff4f5f', '#ffb03a', '#ffd23f', '#5cc84c', '#49a6ff', '#a06bff'] },
  relic:   { out: '#2f7a5a', in: '#ffd23f', hem: '#ffc93a' },
  aurora:  { out: '#1e2a5a', in: '#ffffff', rainbow: ['#2ee6a6', '#49f0ff', '#7a8cff', '#c06bff', '#49f0ff', '#2ee6a6'] },
  golden:  { out: '#ffc93a', in: '#fff3a0', hem: '#ffffff' },
  champion: { out: '#1e2a6a', in: '#ffd23f', rainbow: ['#1e2a6a', '#ffd23f', '#1e2a6a', '#ffd23f', '#1e2a6a', '#ffd23f'], hem: '#ffd23f' },
  bee:     { out: '#ffd23f', in: '#2b2238', stripes: true, narrow: true },
  tatters: { out: '#8a7a68', in: '#5a4a3a', tatter: true, patch: '#6a8a5a' },
  flame:   { out: '#ff7a2a', in: '#ffd23f', rainbow: ['#ffe36a', '#ffc93a', '#ff9a2a', '#ff6a2a', '#e8402a', '#a82020'], tatter: true },
  starry:  { out: '#1a1a4a', in: '#3a3a8a', stars: true, hem: '#c6b8ff' },
  knight:  { out: '#2a4ab0', in: '#ffd23f', hem: '#ffd23f', badge: true },
};
/* ---------------- free colours for hats and capes ----------------
   An item listed in TINTABLE can be repainted any of the TINTS, free (look.tints['hat:beanie'] = '#ff5fa2'). Its first
   listed colour becomes the one you picked; its other listed colours follow as shades of it, as much darker as they were.
   A hat is drawn through a stand-in context that swaps those colours as they are set; a cape just gets a recoloured copy. */
const TINTS = ['#e0413a', '#ff8a3a', '#ffd23f', '#a6e83a', '#2ee6a6', '#2ab0b0', '#49a6ff', '#3a4ac8', '#a06bff', '#ff5fa2', '#8a5a32', '#f4f0f8', '#8a8296', '#2b2238'];
const TINTABLE = {
  hat: { cap: ['#e0413a'], beanie: ['#2ee6a6', '#1fa87a'], tophat: ['#e0413a'], bandana: ['#e0413a'], party: ['#49a6ff'], chef: ['#ffffff'], cowboy: ['#a8703a', '#4a2a1a'],
    pirate: ['#2b2238'], wizard: ['#3a4ac8'], explorer: ['#c8a46a', '#6a4a2a'], miner: ['#ffc93a'], viking: ['#9a96a8'], headphones: ['#ff5fa2'] },
  cape: { hero: ['#d8302a', '#8a1a1a'], shadow: ['#7a3ac8'], royal: ['#7a3ac8'], scarf: ['#2ee6a6'], bee: ['#ffd23f'], tatters: ['#8a7a68', '#5a4a3a'], knight: ['#2a4ab0'], relic: ['#2f7a5a'] },
};
const hexRgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)), lum = c => 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2] + 8;
const lookTint = (look, kind, id) => (look && look.tints && TINTABLE[kind] && TINTABLE[kind][id] && look.tints[kind + ':' + id]) || null;
// old colour (lower case) -> new colour, for an item painted hex
function tintMap(kind, id, hex) {
  const cols = TINTABLE[kind][id], base = hexRgb(cols[0]), to = hexRgb(hex), m = { [cols[0]]: hex };
  for (const c of cols.slice(1)) { const k = lum(hexRgb(c)) / lum(base); m[c] = '#' + to.map(v => Math.round(Math.min(255, v * k)).toString(16).padStart(2, '0')).join(''); }
  return m;
}
function tintedFor(g, look, kind, id) {
  const hex = lookTint(look, kind, id); if (!hex) return g;
  const m = tintMap(kind, id, hex);
  return new Proxy(g, {
    get: (t, k) => { const v = t[k]; return typeof v === 'function' ? v.bind(t) : v; },
    set: (t, k, v) => { t[k] = (k === 'fillStyle' || k === 'strokeStyle') && typeof v === 'string' && m[v.toLowerCase()] || v; return true; },
  });
}
function capeColours(kind, look) {
  const C = CAPES[kind], hex = lookTint(look, 'cape', kind); if (!C || !hex) return C;
  const m = tintMap('cape', kind, hex), out = {};
  for (const k in C) out[k] = typeof C[k] === 'string' && m[C[k].toLowerCase()] || C[k];
  return out;
}
// a cape along a list of points (from the shoulders down), w0..w1 wide, in whatever frame the points are in
function drawCapeStrip(g, kind, pts, w0, w1, look) {
  const C = capeColours(kind, look); if (!C || pts.length < 2) return;
  const n = pts.length, L = [], R = [];
  for (let i = 0; i < n; i++) {
    const a = pts[Math.max(0, i - 1)], b = pts[Math.min(n - 1, i + 1)]; let tx = b[0] - a[0], ty = b[1] - a[1]; const l = Math.hypot(tx, ty) || 1; tx /= l; ty /= l;
    const w = (C.narrow ? 0.55 : 1) * (w0 + (w1 - w0) * i / (n - 1)) / 2; L.push([pts[i][0] - ty * w, pts[i][1] + tx * w]); R.push([pts[i][0] + ty * w, pts[i][1] - tx * w]);
  }
  const quad = (i, col) => { g.fillStyle = col; g.beginPath(); g.moveTo(L[i][0], L[i][1]); g.lineTo(L[i + 1][0], L[i + 1][1]); g.lineTo(R[i + 1][0], R[i + 1][1]); g.lineTo(R[i][0], R[i][1]); g.closePath(); g.fill(); };
  g.lineJoin = 'round';
  g.beginPath(); L.forEach((p, i) => i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1])); for (let i = n - 1; i >= 0; i--) g.lineTo(R[i][0], R[i][1]); g.closePath();
  g.strokeStyle = INK; g.lineWidth = 5; g.stroke(); g.fillStyle = C.out; g.fill();
  for (let i = 0; i < n - 1; i++) { if (C.rainbow) quad(i, C.rainbow[i % C.rainbow.length]); else if (C.stripes && i % 2) quad(i, C.in); }
  if (!C.rainbow && !C.stripes) { g.strokeStyle = C.in; g.lineWidth = 2.5; g.beginPath(); R.forEach((p, i) => i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1])); g.stroke(); }
  if (C.hem) { g.strokeStyle = C.hem; g.lineWidth = 3; g.beginPath(); g.moveTo(L[n - 1][0], L[n - 1][1]); g.lineTo(R[n - 1][0], R[n - 1][1]); g.stroke(); }
  const at = (i, u) => [L[i][0] + (R[i][0] - L[i][0]) * u, L[i][1] + (R[i][1] - L[i][1]) * u];
  if (C.tatter) {
    // a ragged bottom edge: a few teeth hanging off the last strip
    const a = L[n - 1], b = R[n - 1], dx = pts[n - 1][0] - pts[n - 2][0], dy = pts[n - 1][1] - pts[n - 2][1], l = Math.hypot(dx, dy) || 1, ux = dx / l * 7, uy = dy / l * 7;
    g.fillStyle = C.rainbow ? C.rainbow[(n - 2) % C.rainbow.length] : C.out; g.strokeStyle = INK; g.lineWidth = 2.5; g.beginPath(); g.moveTo(a[0], a[1]);
    for (let k = 0; k < 4; k++) { const u0 = (k + 0.5) / 4, u1 = (k + 1) / 4; g.lineTo(a[0] + (b[0] - a[0]) * u0 + ux * (k % 2 ? 0.6 : 1), a[1] + (b[1] - a[1]) * u0 + uy * (k % 2 ? 0.6 : 1)); g.lineTo(a[0] + (b[0] - a[0]) * u1, a[1] + (b[1] - a[1]) * u1); }
    g.fill(); g.stroke();
  }
  if (C.patch && n > 3) { const p = at(2, 0.55); g.fillStyle = C.patch; g.strokeStyle = INK; g.lineWidth = 1.5; g.fillRect(p[0] - 3.5, p[1] - 3.5, 7, 7); g.setLineDash([1.5, 1.5]); g.strokeRect(p[0] - 3.5, p[1] - 3.5, 7, 7); g.setLineDash([]); }
  if (C.stars) {
    const t = typeof G !== 'undefined' ? G.t : 0;
    for (let i = 1; i < n; i++) for (const u of [0.3, 0.7]) { const p = at(i, (u + i * 0.17) % 1), tw = 0.5 + 0.5 * Math.sin(t * 5 + i * 2.1 + u * 7); g.fillStyle = `rgba(255,250,210,${0.4 + tw * 0.6})`; g.beginPath(); g.arc(p[0], p[1], 0.8 + tw * 1.1, 0, TAU); g.fill(); }
  }
  if (C.badge && n > 3) { const p = at(2, 0.5); g.fillStyle = C.in; g.strokeStyle = INK; g.lineWidth = 1.5; g.beginPath(); for (let k = 0; k < 16; k++) { const r = k % 2 ? 3 : 4.4, a = k * Math.PI / 8; g.lineTo(p[0] + Math.cos(a) * r, p[1] + Math.sin(a) * r); } g.closePath(); g.fill(); g.stroke(); }
}
// hanging behind the back, for the shop and cutscenes
function drawStaticCape(g, kind, neck, look) {
  const pts = []; for (let i = 0; i < 6; i++) pts.push([neck[0] - 3 - i * 3.2 - i * i * 0.25, neck[1] + 2 + i * 7.6]);
  drawCapeStrip(g, kind, pts, 10, 18, look);
}
// the other hair styles, all drawn behind the head circle in the head frame (x forward, y down, radius 12.5)
function drawHair(g, style, col, off) {
  g.lineJoin = 'round'; g.strokeStyle = INK; g.lineWidth = 3.2; g.fillStyle = col;
  const done = () => { g.fill(); g.stroke(); };
  // a crest of n spikes from angle a0 to a1 (0 = forward, -PI/2 = straight up), tips out at radius rt, swept back by sw
  const crest = (n, a0, a1, rt, sw, flat) => {
    const st = (a1 - a0) / n; g.beginPath(); g.moveTo(Math.cos(a0) * 9, Math.sin(a0) * 9);
    for (let i = 0; i < n; i++) {
      const am = a0 + (i + 0.5) * st - sw, r = rt - Math.abs(i - (n - 1) / 2) * (flat ? 0.6 : 1.6);
      g.lineTo(Math.cos(am) * r, Math.sin(am) * r); g.lineTo(Math.cos(a0 + (i + 1) * st) * 10.5, Math.sin(a0 + (i + 1) * st) * 10.5);
    }
    g.lineTo(0, 0); g.closePath(); done();
  };
  if (style === 'bald') return;
  if (style === 'mohawk') return crest(6, -2.75, -0.55, 25, 0.12);
  if (style === 'spikes') return crest(8, -3.5, -0.25, 21, 0.18, true);
  if (style === 'afro') {
    const cx = -3, cy = -6, R = 18, n = 13; g.beginPath();
    for (let i = 0; i <= n; i++) { const a = (i / n) * TAU, b = ((i - 0.5) / n) * TAU, x = cx + Math.cos(a) * R, y = cy + Math.sin(a) * R; if (!i) g.moveTo(x, y); else g.quadraticCurveTo(cx + Math.cos(b) * (R + 6), cy + Math.sin(b) * (R + 6), x, y); }
    g.closePath(); done(); return;
  }
  if (style === 'braids') {
    g.beginPath(); g.arc(0, -1, 14, Math.PI * 0.95, Math.PI * 1.9); g.lineTo(0, 0); g.closePath(); done();
    for (const s of [0, 1]) { let x = -11 - s * 2, y = 1 + s * 2; for (let i = 0; i < 5; i++) { g.beginPath(); g.ellipse(x - i * 1.5, y + i * 5.5, 3.6, 3.2, 0.3, 0, TAU); done(); } g.fillStyle = '#ffd23f'; g.beginPath(); g.arc(x - 8, y + 27, 2.4, 0, TAU); done(); g.fillStyle = col; }
    return;
  }
  if (style === 'starry') {
    crest(7, -3.3, -0.4, 22, 0.15, true);
    g.fillStyle = '#fff6b0'; for (const [x, y] of [[-12, -14], [-3, -19], [6, -16], [-15, -5]]) { g.beginPath(); for (let k = 0; k < 8; k++) { const r = k % 2 ? 1.1 : 3, a = k * Math.PI / 4; g.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r); } g.closePath(); g.fill(); }
    return;
  }
  if (style === 'long') {
    const fl = (typeof G !== 'undefined' ? Math.sin(G.t * 4) : 0) * 1.5;
    g.beginPath(); g.moveTo(11, -8); g.quadraticCurveTo(6, -19, -5, -17); g.quadraticCurveTo(-18, -14, -18, 0); g.quadraticCurveTo(-19, 14, -16 + fl, 27);
    g.lineTo(-12 + fl, 21); g.lineTo(-9 + fl, 28); g.lineTo(-6 + fl * 0.5, 20); g.quadraticCurveTo(-5, 8, -2, 2); g.lineTo(0, 0); g.closePath(); done();
    g.lineWidth = 1.4; g.beginPath(); g.moveTo(-12, -8); g.quadraticCurveTo(-14, 6, -12, 18); g.stroke(); return;
  }
  if (style === 'bun') {
    g.beginPath(); g.arc(0, -1, 14, Math.PI * 0.95, Math.PI * 1.9); g.lineTo(0, 0); g.closePath(); done();
    g.beginPath(); g.arc(-7, -17, 7, 0, TAU); done(); g.lineWidth = 1.4; g.beginPath(); g.arc(-7, -17, 3.8, 0.4, 3.6); g.stroke();
    g.strokeStyle = INK; g.lineWidth = 3.6; g.beginPath(); g.moveTo(-16, -24); g.lineTo(3, -12); g.stroke(); g.strokeStyle = '#c8302a'; g.lineWidth = 1.8; g.stroke(); return;
  }
  if (style === 'flattop') {
    g.beginPath(); g.moveTo(-12.5, -2); g.lineTo(-13.5, -25); g.lineTo(11, -25); g.lineTo(12, -8); g.lineTo(0, 0); g.closePath(); done();
    g.lineWidth = 1.3; for (const x of [-7, -1, 5]) { g.beginPath(); g.moveTo(x, -24); g.lineTo(x, -18); g.stroke(); } return;
  }
  if (style === 'quiff') {
    g.beginPath(); g.moveTo(-12, -1); g.quadraticCurveTo(-15, -17, -2, -20); g.quadraticCurveTo(14, -27, 21, -16);
    g.quadraticCurveTo(24, -7, 15, -8); g.quadraticCurveTo(9, -10, 10, -6); g.lineTo(0, 0); g.closePath(); done();
    g.lineWidth = 1.6; g.beginPath(); g.moveTo(-6, -15); g.quadraticCurveTo(6, -22, 16, -15); g.stroke(); return;
  }
  if (style === 'ponytail') {
    g.beginPath(); g.moveTo(-12, -4); g.quadraticCurveTo(-20, -10, -27, 0); g.quadraticCurveTo(-31, 10, -25, 17); g.quadraticCurveTo(-24, 6, -15, 2); g.closePath(); done();
    g.beginPath(); g.arc(0, -1, 14, Math.PI * 0.95, Math.PI * 1.85); g.lineTo(0, 0); g.closePath(); done();
    g.fillStyle = '#ff5fa2'; g.beginPath(); g.ellipse(-13.5, -3.5, 2.6, 4, 0.5, 0, TAU); g.fill(); g.lineWidth = 2; g.stroke(); return;
  }
  drawHairShape(g, off, col);
}
// hats sit on top of the head, in the same frame
function drawHat(g, hat) {
  if (!hat || hat === 'none') return;
  g.lineJoin = 'round'; g.lineCap = 'round'; g.strokeStyle = INK; g.lineWidth = 2.8;
  if (hat === 'cap') {
    g.fillStyle = '#e0413a'; g.beginPath(); g.arc(0, -1, 13.8, Math.PI * 1.04, Math.PI * 1.96); g.closePath(); g.fill(); g.stroke();
    g.beginPath(); g.moveTo(9, -6); g.quadraticCurveTo(18, -8, 25, -4.5); g.quadraticCurveTo(18, -3, 9, -3); g.closePath(); g.fill(); g.stroke();
    g.fillStyle = '#fff'; g.beginPath(); g.arc(-1, -14.5, 2, 0, TAU); g.fill(); g.stroke();
  } else if (hat === 'beanie') {
    g.fillStyle = '#2ee6a6'; g.beginPath(); g.arc(0, -1, 14, Math.PI, TAU); g.closePath(); g.fill(); g.stroke();
    g.lineWidth = 1.4; for (let x = -9; x <= 9; x += 4.5) { g.beginPath(); g.moveTo(x, -4); g.quadraticCurveTo(x * 0.8, -10, x * 0.5, -13); g.stroke(); }
    g.lineWidth = 2.8; g.fillStyle = '#1fa87a'; roundRect(g, -15, -6, 30, 6, 3); g.fill(); g.stroke();
    g.fillStyle = '#fff6b0'; g.beginPath(); g.arc(-2, -17.5, 4.5, 0, TAU); g.fill(); g.stroke();
  } else if (hat === 'tophat') {
    g.save(); g.rotate(-0.14);
    g.fillStyle = '#2b2238'; g.beginPath(); g.ellipse(0, -11, 18, 3.6, 0, 0, TAU); g.fill(); g.stroke();
    roundRect(g, -10, -36, 20, 25, 2); g.fill(); g.stroke();
    g.fillStyle = '#e0413a'; g.fillRect(-10, -17, 20, 5); g.strokeRect(-10, -17, 20, 5);
    g.strokeStyle = 'rgba(255,255,255,.35)'; g.lineWidth = 2; g.beginPath(); g.moveTo(-6, -33); g.lineTo(-6, -20); g.stroke();
    g.restore();
  } else if (hat === 'headphones') {
    g.lineWidth = 7; g.beginPath(); g.arc(0, -1, 15, Math.PI * 1.08, Math.PI * 1.92); g.stroke();
    g.strokeStyle = '#6a6478'; g.lineWidth = 3.5; g.stroke(); g.strokeStyle = INK; g.lineWidth = 2.8;
    g.fillStyle = '#2b2238'; roundRect(g, -7, -6, 10, 13, 4); g.fill(); g.stroke();
    g.fillStyle = '#ff5fa2'; g.beginPath(); g.arc(-2, 0.5, 2.2, 0, TAU); g.fill();
  } else if (hat === 'bandana') {
    g.fillStyle = '#e0413a';
    g.beginPath(); g.moveTo(-12, -5); g.lineTo(-25, -9); g.lineTo(-23, -2); g.closePath(); g.fill(); g.stroke();
    g.beginPath(); g.moveTo(-12, -3); g.lineTo(-23, 4); g.lineTo(-17, 6); g.closePath(); g.fill(); g.stroke();
    g.lineWidth = 9; g.beginPath(); g.arc(0, 0, 12.5, Math.PI * 0.95, Math.PI * 1.88); g.stroke();
    g.strokeStyle = '#e0413a'; g.lineWidth = 5; g.stroke();
    g.fillStyle = '#fff'; for (const a of [3.5, 4.1, 4.7, 5.3]) { g.beginPath(); g.arc(Math.cos(a) * 12.5, Math.sin(a) * 12.5, 1, 0, TAU); g.fill(); }
  } else if (hat === 'explorer') {
    g.fillStyle = '#c8a46a'; g.beginPath(); g.ellipse(0, -9, 21, 4.5, 0, 0, TAU); g.fill(); g.stroke();
    g.beginPath(); g.moveTo(-11, -9); g.quadraticCurveTo(-12, -24, 0, -24); g.quadraticCurveTo(12, -24, 11, -9); g.closePath(); g.fill(); g.stroke();
    g.fillStyle = '#6a4a2a'; g.fillRect(-11, -13, 22, 4); g.strokeRect(-11, -13, 22, 4);
  } else if (hat === 'halo') {
    g.save(); g.shadowColor = '#fff3a0'; g.shadowBlur = 12; g.strokeStyle = '#ffe36a'; g.lineWidth = 3.5; g.beginPath(); g.ellipse(0, -24, 12, 3.5, 0, 0, TAU); g.stroke(); g.restore();
  } else if (hat === 'antlers') {
    g.strokeStyle = INK; g.lineWidth = 5.5;
    const ant = s => { g.beginPath(); g.moveTo(s * 5, -11); g.quadraticCurveTo(s * 9, -22, s * 18, -27); g.moveTo(s * 9, -19); g.lineTo(s * 4, -26); g.moveTo(s * 14, -24); g.lineTo(s * 13, -32); g.moveTo(s * 18, -27); g.lineTo(s * 25, -29); g.stroke(); };
    ant(-1); ant(1); g.strokeStyle = '#c89a6a'; g.lineWidth = 2.6; ant(-1); ant(1);
  } else if (hat === 'party') {
    g.save(); g.rotate(-0.22);
    g.fillStyle = '#49a6ff'; g.beginPath(); g.moveTo(-10, -10); g.lineTo(10, -10); g.lineTo(1, -38); g.closePath(); g.fill(); g.stroke();
    g.save(); g.clip(); g.fillStyle = '#ffd23f'; for (const y of [-14, -24, -33]) { g.beginPath(); g.moveTo(-14, y); g.lineTo(14, y - 6); g.lineTo(14, y - 2); g.lineTo(-14, y + 4); g.closePath(); g.fill(); } g.restore();
    g.stroke(); g.fillStyle = '#ff5fa2'; g.beginPath(); g.arc(1, -39, 4, 0, TAU); g.fill(); g.stroke();
    g.restore();
  } else if (hat === 'chef') {
    g.fillStyle = '#ffffff'; roundRect(g, -10, -17, 20, 8, 2); g.fill(); g.stroke();
    g.beginPath(); g.arc(-7, -21, 6.5, Math.PI * 0.6, Math.PI * 1.7); g.arc(0, -26, 8, Math.PI * 1.1, Math.PI * 1.9); g.arc(7, -21, 6.5, Math.PI * 1.3, Math.PI * 0.4); g.closePath(); g.fill(); g.stroke();
    g.lineWidth = 1.2; g.beginPath(); g.moveTo(-3, -16); g.lineTo(-3, -21); g.moveTo(3, -16); g.lineTo(3, -21); g.stroke();
  } else if (hat === 'cowboy') {
    g.fillStyle = '#a8703a'; g.beginPath(); g.moveTo(-24, -15); g.quadraticCurveTo(-18, -8, 0, -9); g.quadraticCurveTo(18, -8, 24, -15); g.quadraticCurveTo(20, -5, 0, -4); g.quadraticCurveTo(-20, -5, -24, -15); g.closePath(); g.fill(); g.stroke();
    g.beginPath(); g.moveTo(-10, -9); g.quadraticCurveTo(-12, -24, -5, -26); g.quadraticCurveTo(0, -22, 5, -26); g.quadraticCurveTo(12, -24, 10, -9); g.closePath(); g.fill(); g.stroke();
    g.fillStyle = '#4a2a1a'; g.fillRect(-10.5, -13, 21, 3.5); g.strokeRect(-10.5, -13, 21, 3.5);
  } else if (hat === 'propeller') {
    g.translate(0, -3.5);   // (sits up off the eyes)
    g.fillStyle = '#ff4f5f'; g.beginPath(); g.arc(0, -1, 13.8, Math.PI, Math.PI * 1.5); g.lineTo(0, -1); g.closePath(); g.fill(); g.stroke();
    g.fillStyle = '#ffd23f'; g.beginPath(); g.arc(0, -1, 13.8, Math.PI * 1.5, TAU); g.lineTo(0, -1); g.closePath(); g.fill(); g.stroke();
    g.fillStyle = '#49a6ff'; g.beginPath(); g.arc(0, -1, 13.8, Math.PI * 1.25, Math.PI * 1.75); g.lineTo(0, -1); g.closePath(); g.fill(); g.stroke();
    const sp = typeof G !== 'undefined' && G.sim && G.sim.P ? Math.min(1, Math.abs(G.sim.P.speed || 0) / 400) : 0, ph = typeof G !== 'undefined' ? G.t * (4 + sp * 30) : 0;
    g.lineWidth = 2.4; g.beginPath(); g.moveTo(0, -15); g.lineTo(0, -21); g.stroke();
    const bw = 12 * Math.cos(ph); g.fillStyle = '#5cc84c'; g.beginPath(); g.ellipse(bw / 2, -22, Math.abs(bw / 2) + 1, 2.4, 0, 0, TAU); g.fill(); g.stroke(); g.beginPath(); g.ellipse(-bw / 2, -22, Math.abs(bw / 2) + 1, 2.4, 0, 0, TAU); g.fill(); g.stroke();
    g.fillStyle = '#ffd23f'; g.beginPath(); g.arc(0, -22, 2.2, 0, TAU); g.fill(); g.stroke();
  } else if (hat === 'pirate') {
    g.fillStyle = '#2b2238'; g.beginPath(); g.moveTo(-19, -8); g.quadraticCurveTo(-12, -14, -15, -26); g.quadraticCurveTo(0, -16, 15, -26); g.quadraticCurveTo(12, -14, 19, -8); g.quadraticCurveTo(0, -14, -19, -8); g.closePath(); g.fill(); g.stroke();
    g.strokeStyle = '#ffc93a'; g.lineWidth = 1.6; g.beginPath(); g.moveTo(-17, -9.5); g.quadraticCurveTo(0, -15, 17, -9.5); g.stroke(); g.strokeStyle = INK;
    g.fillStyle = '#ffffff'; g.beginPath(); g.arc(0, -17, 3.2, 0, TAU); g.fill(); g.fillStyle = INK; g.fillRect(-1.7, -17.6, 1.2, 1.2); g.fillRect(0.6, -17.6, 1.2, 1.2);
    g.strokeStyle = '#ffffff'; g.lineWidth = 1.3; g.beginPath(); g.moveTo(-4, -12); g.lineTo(4, -15); g.moveTo(4, -12); g.lineTo(-4, -15); g.stroke();
  } else if (hat === 'viking') {
    g.translate(0, -3.5);   // (sits up off the eyes)
    const horn = s => { g.beginPath(); g.moveTo(s * 11, -8); g.quadraticCurveTo(s * 22, -10, s * 22, -27); g.quadraticCurveTo(s * 17, -16, s * 9, -14); g.closePath(); g.fillStyle = '#f2ead6'; g.fill(); g.stroke(); };
    horn(-1); horn(1);
    g.fillStyle = '#9a96a8'; g.beginPath(); g.arc(0, -1, 14.2, Math.PI, TAU); g.closePath(); g.fill(); g.stroke();
    g.fillStyle = '#c8a46a'; g.fillRect(-14.2, -6, 28.4, 4.5); g.strokeRect(-14.2, -6, 28.4, 4.5); g.fillRect(-2, -15, 4, 10); g.strokeRect(-2, -15, 4, 10);
    g.fillStyle = INK; for (const x of [-9, -4, 5, 10]) { g.beginPath(); g.arc(x, -3.7, 0.9, 0, TAU); g.fill(); }
  } else if (hat === 'miner') {
    g.translate(0, -3.5);   // (sits up off the eyes)
    g.fillStyle = '#ffc93a'; g.beginPath(); g.arc(0, -2, 14.5, Math.PI, TAU); g.closePath(); g.fill(); g.stroke();
    g.beginPath(); g.ellipse(0, -2.5, 18, 3.2, 0, 0, TAU); g.fill(); g.stroke();
    g.lineWidth = 1.4; g.beginPath(); g.moveTo(0, -16.5); g.lineTo(0, -3); g.stroke(); g.lineWidth = 2.8;
    g.fillStyle = '#4a4458'; roundRect(g, 6, -15, 8, 8, 2); g.fill(); g.stroke();
    g.save(); g.globalCompositeOperation = 'lighter'; const gg = g.createRadialGradient(14, -11, 0, 14, -11, 12); gg.addColorStop(0, 'rgba(255,240,180,.9)'); gg.addColorStop(1, 'rgba(255,220,120,0)'); g.fillStyle = gg; g.beginPath(); g.arc(14, -11, 12, 0, TAU); g.fill(); g.restore();
    g.fillStyle = '#fff6c8'; g.beginPath(); g.ellipse(14, -11, 1.8, 3.2, 0, 0, TAU); g.fill(); g.stroke();
  } else if (hat === 'wizard') {
    g.fillStyle = '#3a4ac8'; g.beginPath(); g.moveTo(-11, -10); g.quadraticCurveTo(-7, -26, -8, -34); g.quadraticCurveTo(-12, -42, -24, -42); g.quadraticCurveTo(-9, -48, 0, -34); g.quadraticCurveTo(6, -22, 11, -10); g.closePath(); g.fill(); g.stroke();
    g.beginPath(); g.ellipse(0, -9.5, 20, 4.2, 0, 0, TAU); g.fill(); g.stroke();
    g.fillStyle = '#ffe36a'; for (const [x, y, r] of [[-3, -20, 2.6], [3, -14, 1.8], [-5, -30, 1.6], [-14, -41, 1.5]]) { g.beginPath(); for (let k = 0; k < 10; k++) { const rr = k % 2 ? r * 0.45 : r, a = -Math.PI / 2 + k * Math.PI / 5; g.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); } g.closePath(); g.fill(); }
    g.beginPath(); g.arc(-24, -42, 2.6, 0, TAU); g.fill(); g.stroke();
  } else if (hat === 'trophy') {
    g.fillStyle = '#ffc93a'; g.beginPath(); g.moveTo(-12, -30); g.lineTo(12, -30); g.quadraticCurveTo(12, -14, 2, -12); g.lineTo(2, -9); g.lineTo(-2, -9); g.lineTo(-2, -12); g.quadraticCurveTo(-12, -14, -12, -30); g.closePath(); g.fill(); g.stroke();
    for (const s of [-1, 1]) { g.beginPath(); g.arc(s * 13, -24, 5, s < 0 ? Math.PI * 0.5 : -Math.PI * 0.5, s < 0 ? Math.PI * 1.5 : Math.PI * 0.5); g.stroke(); }
    g.fillRect(-7, -10, 14, 4); g.strokeRect(-7, -10, 14, 4); g.fillStyle = 'rgba(255,255,255,.7)'; g.fillRect(-8, -28, 3, 10);
  } else if (hat === 'gearcrown') {
    g.fillStyle = '#ffd23f';
    for (let k = 0; k < 5; k++) { const a = Math.PI * (1.1 + k * 0.2), x = Math.cos(a) * 14, y = Math.sin(a) * 14 - 2; g.save(); g.translate(x, y); g.rotate(a + (typeof G !== 'undefined' ? G.t : 0)); g.beginPath(); for (let j = 0; j < 12; j++) { const r = j % 2 ? 4.2 : 6, b = j * Math.PI / 6; g.lineTo(Math.cos(b) * r, Math.sin(b) * r); } g.closePath(); g.fill(); g.lineWidth = 1.8; g.stroke(); g.fillStyle = '#8a6a20'; g.beginPath(); g.arc(0, 0, 1.6, 0, TAU); g.fill(); g.fillStyle = '#ffd23f'; g.restore(); }
  } else if (hat === 'crown') {
    g.fillStyle = '#ffc93a'; g.beginPath(); g.moveTo(-10, -9); g.lineTo(-11, -22); g.lineTo(-5, -15); g.lineTo(0, -25); g.lineTo(5, -15); g.lineTo(11, -22); g.lineTo(10, -9); g.quadraticCurveTo(0, -12, -10, -9); g.closePath(); g.fill(); g.stroke();
    g.fillStyle = '#ff5fa2'; g.beginPath(); g.arc(0, -13, 2.2, 0, TAU); g.fill(); g.fillStyle = '#49f0ff'; g.beginPath(); g.arc(-6, -12, 1.6, 0, TAU); g.arc(6, -12, 1.6, 0, TAU); g.fill();
  }
}
function drawHairShape(g, off, col) {
  const o = off || [[0, 0], [0, 0], [0, 0]], T = HAIR_TIPS.map((t, i) => [t[0] + o[i][0], t[1] + o[i][1]]);
  g.beginPath();
  g.moveTo(9, -7);
  g.quadraticCurveTo(14, -10, T[0][0], T[0][1]);          // a little flame poking forward over the forehead
  g.quadraticCurveTo(12, -15.5, 8, -15.5);                // back into the first notch
  g.quadraticCurveTo(7, -23, T[1][0], T[1][1]);           // the tall point straight up
  g.quadraticCurveTo(0, -20.5, -4, -17);                  // the second notch
  g.quadraticCurveTo(-15, -17, T[2][0], T[2][1]);         // the crescent's top edge, curving up to its tip
  g.quadraticCurveTo(-33, -6, -11, -2);                   // and its fat belly back round to the head
  g.closePath();
  g.fillStyle = col || '#eeeaf3'; g.fill(); g.strokeStyle = INK; g.lineWidth = 3.2; g.lineJoin = 'round'; g.stroke();
}
function drawGun(g, w, flash) {
  g.strokeStyle = INK; g.lineWidth = 2; g.lineJoin = 'round';
  if (w === 'knife') {
    g.fillStyle = '#3a3448'; roundRect(g, -6, -2.5, 9, 5, 2); g.fill(); g.stroke();
    g.fillStyle = '#d8d6e0'; g.beginPath(); g.moveTo(3, -3); g.lineTo(19, -0.5); g.lineTo(3, 2.5); g.closePath(); g.fill(); g.stroke();
  } else if (w === 'machete') {
    g.fillStyle = '#6a3e22'; roundRect(g, -7, -2.5, 10, 5, 2); g.fill(); g.stroke();
    g.fillStyle = '#c9c3cf'; g.beginPath(); g.moveTo(3, -3); g.lineTo(28, -5.5); g.quadraticCurveTo(34, -1.5, 28, 4); g.lineTo(3, 3); g.closePath(); g.fill(); g.stroke();
    g.strokeStyle = 'rgba(255,255,255,.7)'; g.lineWidth = 1.2; g.beginPath(); g.moveTo(6, -1.5); g.lineTo(26, -3.5); g.stroke();
  } else if (w === 'sword') {
    g.save(); g.globalCompositeOperation = 'lighter';
    for (const [w, al] of [[9, 0.18], [6, 0.3]]) { g.fillStyle = `rgba(80,220,255,${al})`; g.beginPath(); g.moveTo(3, -w); g.lineTo(44, -w * 0.5); g.lineTo(50 + w * 0.4, 0); g.lineTo(44, w * 0.5); g.lineTo(3, w); g.closePath(); g.fill(); }
    g.restore();
    g.fillStyle = '#2b2238'; roundRect(g, -9, -2.5, 10, 5, 2); g.fill(); g.stroke();
    g.fillStyle = '#ffd23f'; g.fillRect(0, -7, 3.5, 14); g.strokeRect(0, -7, 3.5, 14);
    g.fillStyle = '#bff8ff'; g.beginPath(); g.moveTo(4, -2.5); g.lineTo(41, -1.5); g.lineTo(45, 0); g.lineTo(41, 1.5); g.lineTo(4, 2.5); g.closePath(); g.fill(); g.stroke();
  } else if (w === 'shotgun') {
    g.fillStyle = '#6a3e22'; g.beginPath(); g.moveTo(-10, -1); g.lineTo(0, -4); g.lineTo(0, 3); g.lineTo(-10, 6); g.closePath(); g.fill(); g.stroke();
    g.fillStyle = '#4a4458'; roundRect(g, 0, -5, 14, 8, 2); g.fill(); g.stroke();
    g.fillStyle = '#8a8296'; g.fillRect(14, -5, 17, 3); g.strokeRect(14, -5, 17, 3); g.fillRect(14, -2, 17, 3); g.strokeRect(14, -2, 17, 3);
    g.fillStyle = '#6a3e22'; g.fillRect(15, 2, 9, 4); g.strokeRect(15, 2, 9, 4);
    if (flash) muzzle(g, 31, 1.5);
  } else if (w === 'laser') {
    g.fillStyle = '#eef4fb'; roundRect(g, -6, -5, 26, 9, 3); g.fill(); g.stroke();
    g.fillStyle = '#3a3448'; g.fillRect(-2, 4, 5, 8); g.strokeRect(-2, 4, 5, 8);
    g.fillStyle = '#49f0ff'; for (let i = 0; i < 4; i++) g.fillRect(2 + i * 4, -3, 2.5, 5);
    g.fillStyle = '#8a8296'; g.fillRect(20, -2.5, 11, 4); g.strokeRect(20, -2.5, 11, 4);
    g.fillStyle = flash ? '#ffffff' : '#49f0ff'; g.beginPath(); g.arc(31, -0.5, flash ? 5 : 2.5, 0, TAU); g.fill();
  } else if (w === 'rifle') {
    g.fillStyle = '#3a3448'; g.beginPath(); g.moveTo(-12, -2); g.lineTo(-2, -4); g.lineTo(-2, 3); g.lineTo(-12, 5); g.closePath(); g.fill(); g.stroke();
    g.fillStyle = '#4a4458'; roundRect(g, -2, -5, 22, 8, 2); g.fill(); g.stroke();
    g.fillStyle = '#2a2632'; g.fillRect(20, -3, 12, 3); g.strokeRect(20, -3, 12, 3); g.fillRect(4, -8, 10, 3); g.strokeRect(4, -8, 10, 3);
    g.fillStyle = '#2a2632'; g.beginPath(); g.moveTo(8, 3); g.lineTo(13, 3); g.lineTo(15, 13); g.lineTo(9, 13); g.closePath(); g.fill(); g.stroke();
    g.fillStyle = '#6a3e22'; g.fillRect(0, 3, 5, 7); g.strokeRect(0, 3, 5, 7);
    if (flash) muzzle(g, 32, 1);
  } else if (w === 'minigun') {
    // a spinning cluster of barrels, a drum and a handle
    g.fillStyle = '#3a3448'; roundRect(g, -10, -7, 16, 14, 4); g.fill(); g.stroke();
    g.fillStyle = '#ffd23f'; g.fillRect(-8, 6, 10, 6); g.strokeRect(-8, 6, 10, 6);
    const spin = (G.sim && G.sim.P && G.sim.P.spin) || 0, ph = (G.t * 40 * spin) % 1;
    g.fillStyle = '#6a6478'; g.fillRect(6, -6, 30, 12); g.strokeRect(6, -6, 30, 12);
    g.strokeStyle = 'rgba(20,10,30,.8)'; g.lineWidth = 1.5; for (let k = 0; k < 3; k++) { const y = -4 + ((k + ph) % 3) * 4; g.beginPath(); g.moveTo(7, y); g.lineTo(35, y); g.stroke(); }
    g.strokeStyle = INK; g.lineWidth = 2; g.fillStyle = '#8a8296'; g.fillRect(14, -7, 4, 14); g.strokeRect(14, -7, 4, 14); g.fillRect(30, -7, 4, 14); g.strokeRect(30, -7, 4, 14);
    if (flash) muzzle(g, 36, 1.1);
  } else if (w === 'rpg') {
    g.fillStyle = '#4a5a3a'; roundRect(g, -14, -5, 46, 10, 4); g.fill(); g.stroke();
    g.fillStyle = '#3a3448'; g.fillRect(28, -7, 9, 14); g.strokeRect(28, -7, 9, 14); g.fillRect(-16, -6, 5, 12); g.strokeRect(-16, -6, 5, 12);
    g.fillStyle = '#2a2632'; g.fillRect(2, 4, 5, 9); g.strokeRect(2, 4, 5, 9); g.fillRect(12, 4, 4, 7); g.strokeRect(12, 4, 4, 7);
    g.fillStyle = '#c8302a'; g.beginPath(); g.moveTo(37, -4); g.quadraticCurveTo(46, 0, 37, 4); g.closePath(); g.fill(); g.stroke();
    if (flash) { g.fillStyle = 'rgba(255,200,120,.8)'; g.beginPath(); g.arc(-18, 0, 9, 0, TAU); g.fill(); }
  } else if (w === 'kungfu') {
    // a fist, its knuckles wrapped in tape (Cinder's way)
    g.fillStyle = '#e8e0d4'; g.beginPath(); g.arc(2, 0, 6.5, 0, TAU); g.fill(); g.stroke();
    g.strokeStyle = 'rgba(28,18,38,.55)'; g.lineWidth = 1.4; g.beginPath(); g.moveTo(-3, -2.5); g.lineTo(7, -2.5); g.moveTo(-3, 1.5); g.lineTo(7, 1.5); g.stroke(); g.strokeStyle = INK; g.lineWidth = 2;
    g.fillStyle = '#c8302a'; g.fillRect(-4, -4, 3, 8);
  } else if (w === 'revolver') {
    // a long barrel over a fat cylinder; while it reloads the cylinder swings out to the side
    const P = G.sim && G.sim.P, rl = P && P.reloadT && P.reloadT.revolver > 0 && P.gun === 'revolver';
    g.fillStyle = '#6a3e22'; g.beginPath(); g.moveTo(-1, 1); g.lineTo(5, 1); g.quadraticCurveTo(4, 8, 1, 12); g.lineTo(-5, 11); g.quadraticCurveTo(-2, 6, -1, 1); g.closePath(); g.fill(); g.stroke();
    g.fillStyle = '#b8b4c4'; g.fillRect(-2, -5, 8, 6); g.strokeRect(-2, -5, 8, 6);
    g.fillStyle = '#9a96a8'; g.fillRect(6, -4.5, 19, 3.5); g.strokeRect(6, -4.5, 19, 3.5);
    g.fillStyle = '#3a3448'; g.fillRect(22, -7, 2.5, 3);
    if (rl) { g.fillStyle = '#c8c4d4'; roundRect(g, 4, 2, 9, 7, 2); g.fill(); g.stroke(); g.fillStyle = '#ffd23f'; g.fillRect(6, 4, 2, 3); g.fillRect(9.5, 4, 2, 3); }
    else { g.fillStyle = '#c8c4d4'; roundRect(g, 4, -6, 9, 8, 2.5); g.fill(); g.stroke(); g.strokeStyle = 'rgba(28,18,38,.5)'; g.lineWidth = 1.2; g.beginPath(); g.moveTo(4.5, -3.5); g.lineTo(12.5, -3.5); g.moveTo(4.5, -0.5); g.lineTo(12.5, -0.5); g.stroke(); g.strokeStyle = INK; g.lineWidth = 2; }
    g.beginPath(); g.moveTo(3, 1); g.quadraticCurveTo(6, 6, 9, 2); g.stroke();
    if (flash) muzzle(g, 25, 1);
  } else if (w === 'repeater') {
    // a lever-action carbine: wooden stock and fore-end, octagon barrel, and a lever loop that drops to cycle each round
    const P = G.sim && G.sim.P, W = WEAPONS.repeater, cyc = P && P.gun === 'repeater' && P.cool > 0 ? Math.sin(clamp(1 - P.cool / W.rate, 0, 1) * Math.PI) : 0;
    g.fillStyle = '#8a4e26'; g.beginPath(); g.moveTo(-16, -3); g.lineTo(-1, -4); g.lineTo(-1, 2); g.lineTo(-15, 7); g.quadraticCurveTo(-18, 2, -16, -3); g.closePath(); g.fill(); g.stroke();
    g.fillStyle = '#c8a040'; roundRect(g, -1, -5, 11, 8, 1.5); g.fill(); g.stroke();
    g.fillStyle = '#4a4458'; g.fillRect(10, -4.5, 32, 3.5); g.strokeRect(10, -4.5, 32, 3.5);
    g.fillStyle = '#8a4e26'; g.fillRect(10, -1, 15, 3.5); g.strokeRect(10, -1, 15, 3.5);
    g.fillStyle = '#2a2632'; g.fillRect(38, -7, 2, 2.5);
    g.save(); g.translate(2, 3); g.rotate(cyc * 0.9);
    g.beginPath(); g.moveTo(0, 0); g.lineTo(0, 5); g.quadraticCurveTo(1, 9, 6, 8); g.quadraticCurveTo(9, 6, 7, 0); g.stroke(); g.restore();
    if (flash) muzzle(g, 42, 1.3);
  } else if (w === 'deagle') {
    g.fillStyle = '#d8d6e0'; roundRect(g, -2, -5, 24, 8, 2); g.fill(); g.stroke();
    g.fillStyle = '#9a96a8'; g.fillRect(2, -3, 18, 2);
    g.fillStyle = '#3a3448'; g.beginPath(); g.moveTo(0, 2); g.lineTo(6, 2); g.lineTo(4, 11); g.lineTo(-3, 10); g.closePath(); g.fill(); g.stroke();
    if (flash) muzzle(g, 24, 1.4);
  } else if (w === 'uzi') {
    g.fillStyle = '#2a2632'; roundRect(g, -3, -5, 20, 9, 2); g.fill(); g.stroke();
    g.fillStyle = '#2a2632'; g.fillRect(16, -2, 6, 3); g.strokeRect(16, -2, 6, 3);
    g.fillStyle = '#3a3448'; g.fillRect(4, 4, 5, 12); g.strokeRect(4, 4, 5, 12);
    g.fillStyle = '#4a4458'; g.fillRect(-4, 2, 4, 7); g.strokeRect(-4, 2, 4, 7);
    if (flash) muzzle(g, 23, 0.9);
  } else {
    g.fillStyle = '#9a5a32'; roundRect(g, -1, -4, 15, 6, 2); g.fill(); g.stroke();
    g.fillStyle = '#c87a3a'; g.fillRect(1, -3, 10, 1.6);
    g.fillStyle = '#3a3448'; g.beginPath(); g.moveTo(0, 2); g.lineTo(5, 2); g.lineTo(3, 9); g.lineTo(-2, 8); g.closePath(); g.fill(); g.stroke();
    if (flash) muzzle(g, 15, 0.8);
  }
}
function muzzle(g, x, s) {
  g.save(); g.translate(x, -1); g.scale(s, s);
  g.fillStyle = '#fff6b0'; g.beginPath(); g.moveTo(0, 0); for (let i = 0; i < 7; i++) { const a = (i / 7 - 0.5) * 1.6, r = i % 2 ? 7 : 16; g.lineTo(Math.cos(a) * r, Math.sin(a) * r); } g.closePath(); g.fill();
  g.fillStyle = '#ffd23f'; g.beginPath(); g.arc(3, 0, 4, 0, TAU); g.fill();
  g.restore();
}
function roundRect(g, x, y, w, h, r) { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }

/* ---------------- Cinder: the kung-fu bot with the fire fists (co-op player two, and in the story) ----------------
   Drawn from the feet up, facing right. c: { run (phase), air, punch (0..1, the jab going out), fist (1 or 2: which
   hand), kick (0..1), stance ('guard', 'stand', 'bow', 'arms', 'sad', 'dive', 'hurt', 'knee'), look (head turn),
   flame (how hot the fists burn, 0..1), ember (the cracks glowing, 0..1), t } */
function drawCinderFig(g, c) {
  const t = c.t || 0, st = c.stance || 'guard', fl = c.flame === undefined ? 1 : c.flame, run = c.run || 0, moving = !!c.moving;
  const sw = moving ? Math.sin(run) : 0, bob = moving ? Math.abs(Math.cos(run)) * 3 : Math.sin(t * 2.2) * 0.8;
  const low = st === 'guard' ? 4 : st === 'knee' ? 22 : st === 'bow' ? 2 : 0, hip = -40 + low - bob;
  g.save(); g.lineJoin = 'round'; g.lineCap = 'round';
  const INKc = INK, body = '#2c2834', plate = '#3e3848', ember = `rgba(255,${120 + Math.round(60 * Math.sin(t * 7))},40,${0.45 + 0.5 * (c.ember === undefined ? 1 : c.ember)})`;
  // legs: a wide fighting stance, a running stride, or one leg out in a kick
  const leg = (s, ang, knee) => {
    const kx = Math.sin(ang) * 15, ky = Math.cos(ang) * 15, fx = kx + Math.sin(ang + knee) * 16, fy = ky + Math.cos(ang + knee) * 16;
    g.strokeStyle = INKc; g.lineWidth = 8; g.beginPath(); g.moveTo(s * 4, hip); g.lineTo(s * 4 + kx, hip + ky); g.lineTo(s * 4 + fx, hip + fy); g.stroke();
    g.strokeStyle = body; g.lineWidth = 4.5; g.stroke();
    g.fillStyle = '#c8302a'; g.strokeStyle = INKc; g.lineWidth = 2; g.beginPath(); g.arc(s * 4 + kx, hip + ky, 3, 0, TAU); g.fill(); g.stroke();
    g.fillStyle = INKc; g.beginPath(); g.ellipse(s * 4 + fx + 3, hip + fy, 6, 3, 0, 0, TAU); g.fill();
  };
  if (c.air && !c.kick) { leg(-1, -0.6, 1.4); leg(1, 0.5, -1.2); }
  else if (c.kick) { leg(-1, -0.15, 0.2); const k = c.kick; leg(1, 0.2 + k * 1.35, -0.4 + k * 0.4); }
  else if (moving) { leg(-1, sw * 0.8, Math.max(0, -sw) * 1.1); leg(1, -sw * 0.8, Math.max(0, sw) * 1.1); }
  else if (st === 'knee') { leg(-1, -0.2, 1.6); leg(1, 1.3, -1.6); }
  else if (st === 'guard') { leg(-1, -0.42, 0.25); leg(1, 0.4, -0.2); }
  else { leg(-1, -0.1, 0.05); leg(1, 0.1, -0.05); }
  // the body: a slim torso in a sleeveless gi, a red sash, ember cracks across the chest
  const lean = st === 'bow' ? 0.5 : st === 'sad' ? 0.18 : moving ? 0.2 : st === 'guard' ? 0.08 : 0;
  g.save(); g.translate(0, hip); g.rotate(lean);
  g.fillStyle = plate; g.strokeStyle = INKc; g.lineWidth = 3; g.beginPath(); g.moveTo(-11, 0); g.lineTo(-14, -34); g.quadraticCurveTo(0, -40, 14, -34); g.lineTo(11, 0); g.closePath(); g.fill(); g.stroke();
  g.fillStyle = '#e8e0d4'; g.beginPath(); g.moveTo(-13, -33); g.lineTo(2, -8); g.lineTo(-4, -33); g.closePath(); g.fill();
  g.strokeStyle = ember; g.lineWidth = 2; g.beginPath(); g.moveTo(4, -30); g.lineTo(8, -22); g.lineTo(5, -16); g.lineTo(9, -9); g.stroke();
  g.fillStyle = '#c8302a'; g.strokeStyle = INKc; g.lineWidth = 2.5; g.fillRect(-12, -6, 24, 6); g.strokeRect(-12, -6, 24, 6);
  g.beginPath(); g.moveTo(-10, 0); g.quadraticCurveTo(-18 - sw * 3, 8, -22 - sw * 4, 16 + Math.sin(t * 6) * 2); g.lineWidth = 4; g.strokeStyle = INKc; g.stroke(); g.strokeStyle = '#c8302a'; g.lineWidth = 2.5; g.stroke();
  // arms: guard up, a jab out, crossed, or hanging; each fist wrapped and on fire
  const fists = [];
  const arm = (side, sx, sy, ex, ey, hx, hy) => {
    g.strokeStyle = INKc; g.lineWidth = 7; g.beginPath(); g.moveTo(sx, sy); g.lineTo(ex, ey); g.lineTo(hx, hy); g.stroke();
    g.strokeStyle = body; g.lineWidth = 4; g.stroke(); fists.push([hx, hy, side]);
  };
  const pk = c.punch || 0, which = c.fist || 1;
  if (st === 'arms') { arm(0, -8, -30, 6, -20, 12, -24); arm(1, 8, -30, -4, -20, -10, -24); }
  else if (st === 'sad' || st === 'hurt') { arm(0, -8, -30, -12, -16, -12, -4); arm(1, 8, -30, 12, -16, 12, -4); }
  else if (st === 'bow') { arm(0, -6, -30, 4, -18, 10, -24); arm(1, 8, -30, 10, -20, 10, -24); }
  else if (st === 'dive') { arm(0, -8, -30, -16, -40, -14, -52); arm(1, 8, -30, 16, -40, 14, -52); }
  else if (moving && !pk) { arm(0, -8, -30, -8 + sw * 10, -18, -2 + sw * 14, -14); arm(1, 8, -30, 8 - sw * 10, -18, 14 - sw * 14, -16); }
  else {
    const j1 = which === 1 ? pk : 0, j2 = which === 2 ? pk : 0;
    arm(0, -8, -30, -2 + j2 * 14, -22, 10 + j2 * 34, -28 + j2 * 2);
    arm(1, 8, -30, 14 + j1 * 12, -22, 20 + j1 * 30, -30 + j1 * 4);
  }
  // the head: a smooth dark visor helmet with one slit, a red headband whose tails stream behind
  g.save(); g.translate(1, -44); g.rotate((c.look || 0) - (st === 'bow' ? 0.3 : 0));
  g.strokeStyle = INKc; g.lineWidth = 3; g.beginPath(); g.moveTo(-8, 1); g.quadraticCurveTo(-26 - sw * 4, -2 + Math.sin(t * 9) * 3, -34, 6 + Math.sin(t * 7) * 4); g.moveTo(-8, 3); g.quadraticCurveTo(-22, 6 + Math.sin(t * 8) * 3, -30, 14 + Math.sin(t * 6) * 3); g.lineWidth = 5; g.stroke(); g.strokeStyle = '#e8403a'; g.lineWidth = 3; g.stroke();
  g.fillStyle = plate; g.strokeStyle = INKc; g.lineWidth = 3; g.beginPath(); g.ellipse(0, -2, 13, 14, 0, 0, TAU); g.fill(); g.stroke();
  g.fillStyle = '#e8403a'; g.fillRect(-13, -9, 26, 5); g.strokeRect(-13, -9, 26, 5);
  g.fillStyle = INKc; roundRect(g, -2, -1, 15, 5, 2.5); g.fill();
  g.fillStyle = c.eye || '#ffb03a'; g.beginPath(); g.ellipse(7, 1.5, 3.6, 1.6, 0, 0, TAU); g.fill();
  if (st !== 'sad') { g.globalAlpha = 0.35; g.beginPath(); g.arc(7, 1.5, 6, 0, TAU); g.fill(); g.globalAlpha = 1; }
  // a little flame for a topknot
  g.fillStyle = '#ff8a2e'; g.beginPath(); g.moveTo(-4, -15); g.quadraticCurveTo(-8, -26, -1, -32 - Math.sin(t * 11) * 3); g.quadraticCurveTo(1, -24, 5, -27); g.quadraticCurveTo(6, -19, 3, -15); g.closePath(); g.fill();
  g.fillStyle = '#ffe27a'; g.beginPath(); g.moveTo(-2, -15); g.quadraticCurveTo(-3, -22, 0, -25 - Math.sin(t * 13) * 2); g.quadraticCurveTo(2, -19, 2, -15); g.closePath(); g.fill();
  g.restore();
  // the fists: wrapped knuckles in a ball of fire
  for (const [fx, fy, side] of fists) {
    if (fl > 0.02) {
      const r = (7 + fl * 6) * (1 + 0.12 * Math.sin(t * 17 + side * 2));
      g.globalAlpha = 0.85 * fl; g.fillStyle = '#ff6a1e'; g.beginPath(); g.moveTo(fx - r * 0.8, fy + 2); g.quadraticCurveTo(fx - r, fy - r * 1.4, fx, fy - r * 1.9 - Math.sin(t * 15 + side) * 3); g.quadraticCurveTo(fx + r, fy - r * 1.3, fx + r * 0.8, fy + 2); g.quadraticCurveTo(fx, fy + r * 0.8, fx - r * 0.8, fy + 2); g.fill();
      g.fillStyle = '#ffd23f'; g.beginPath(); g.arc(fx, fy - r * 0.3, r * 0.55, 0, TAU); g.fill(); g.globalAlpha = 1;
    }
    g.fillStyle = '#e8e0d4'; g.strokeStyle = INKc; g.lineWidth = 2.5; g.beginPath(); g.arc(fx, fy, 5.5, 0, TAU); g.fill(); g.stroke();
    g.strokeStyle = 'rgba(28,18,38,.5)'; g.lineWidth = 1.2; g.beginPath(); g.moveTo(fx - 4, fy - 2); g.lineTo(fx + 4, fy - 2); g.moveTo(fx - 4, fy + 1.5); g.lineTo(fx + 4, fy + 1.5); g.stroke();
  }
  g.restore();
  g.restore();
}

/* ---------------- scrap troopers: robots your size, dressed for where they work (drawn from the feet up) ---------------- */
// plating and trim per place, and what they wear on their heads
const TROOP_DRESS = {
  meadow: ['#c8a46a', '#7a5a2a', 'straw'], autumn: ['#b8743a', '#5a3418', 'straw'], blossom: ['#e8b8c8', '#8a4a60', 'straw'],
  yard: ['#a8643a', '#4a2a1a', 'goggles'], desert: ['#c89a5a', '#5a3a1a', 'goggles'],
  factory: ['#d8a032', '#4a3418', 'hardhat'], mine: ['#9a8a6a', '#3a3020', 'lamp'], magma: ['#6a5a5a', '#2a1a1a', 'hardhat'],
  lab: ['#e8eef4', '#4a6a8a', 'visor'], city: ['#4a4a6a', '#1a1a2a', 'visor'],
  cave: ['#6a5a8a', '#2a2040', 'lamp'], abyss: ['#3a6a7a', '#12303a', 'dive'], temple: ['#6a8a6a', '#2a3a2a', 'dive'],
  winter: ['#c8d8e8', '#4a5a7a', 'beanie'], harbor: ['#e8c83a', '#3a3a2a', 'souwester'], sky: ['#c8d8f0', '#5a6a8a', 'aviator'],
  forest: ['#5a6a3a', '#22281a', 'hood'], castle: ['#9a9aa8', '#3a3a48', 'helm'], manor: ['#7a6a8a', '#2a1a3a', 'hood'],
  carnival: ['#e84a5a', '#ffd23f', 'visor'], nightdesert: ['#a8784a', '#3a2418', 'straw'],
};
function drawTrooper(g, f, t, th) {
  const A = RustyPants.TROOP[f.arm], D = TROOP_DRESS[th] || TROOP_DRESS.yard, fl = f.flash > 0, body = fl ? '#ffffff' : D[0], trim = fl ? '#ffffff' : D[1];
  const aw = f.aw || 0, eye = f.st === 'aim' ? (Math.sin(t * 40) > 0 ? '#ff3a3a' : '#ffd0d0') : aw >= 1 ? '#ff3a3a' : aw > 0.3 ? '#ffd23f' : '#7ff6ff';
  const big = f.arm === 'brute' ? 1.15 : 1, step = Math.sin(f.walk * 0.06), face = f.face || 1;
  g.save(); g.scale(face * big, big);
  g.strokeStyle = INK; g.lineWidth = 2.5; g.lineJoin = 'round'; g.lineCap = 'round';
  // legs (piston shins) and boots
  for (const s of [-1, 1]) {
    const k = s * step * 7;
    g.strokeStyle = INK; g.lineWidth = 6; g.beginPath(); g.moveTo(s * 5, -28); g.lineTo(s * 5 + k * 0.6, -14); g.lineTo(s * 4 + k, -3); g.stroke();
    g.strokeStyle = '#6a6478'; g.lineWidth = 3; g.stroke();
    g.strokeStyle = INK; g.lineWidth = 2.5; g.fillStyle = trim; roundRect(g, s * 4 + k - 6, -5, 12, 5, 2); g.fill(); g.stroke();
  }
  // the body: a boxy torso with a chest plate and a glowing core
  g.fillStyle = body; roundRect(g, -13, -58, 26, 32, 6); g.fill(); g.stroke();
  g.fillStyle = trim; roundRect(g, -9, -52, 18, 9, 3); g.fill();
  g.fillStyle = f.arm === 'shield' && f.shield <= 0 ? '#ff6a2e' : eye; g.beginPath(); g.arc(0, -36, 3.2, 0, TAU); g.fill(); g.stroke();
  // the head: a rounded can with a visor slot and one eye
  g.fillStyle = INK; g.fillRect(-3, -62, 6, 5);
  g.fillStyle = body; roundRect(g, -11, -80, 22, 19, 6); g.fill(); g.stroke();
  g.fillStyle = '#1c1226'; roundRect(g, -2, -75, 13, 7, 3); g.fill();
  g.fillStyle = eye; g.beginPath(); g.arc(5 + (f.st === 'aim' ? 1 : 0), -71.5, 2.6, 0, TAU); g.fill();
  if (aw >= 1) { g.globalAlpha = 0.35; g.beginPath(); g.arc(5, -71.5, 6, 0, TAU); g.fill(); g.globalAlpha = 1; }
  trooperHat(g, D[2], trim, body, t);
  // the back arm, then the gun arm (toward the aim)
  g.strokeStyle = INK; g.lineWidth = 5; g.beginPath(); g.moveTo(-8, -52); g.lineTo(-12, -40); g.lineTo(-10, -30); g.stroke();
  const a = face > 0 ? f.aim : Math.PI - f.aim, sx = 6 / big, sy = -46 / big;
  g.save(); g.translate(sx, sy); g.rotate(a);
  g.strokeStyle = INK; g.lineWidth = 6; g.beginPath(); g.moveTo(0, 0); g.lineTo(13, 0); g.stroke(); g.strokeStyle = body; g.lineWidth = 3; g.stroke(); g.strokeStyle = INK; g.lineWidth = 2;
  g.translate(13, 0); if (Math.cos(a) < 0) g.scale(1, -1); drawGun(g, A.gun, f.fl > 0); g.restore();
  // a riot shield held out in front: it cracks as it soaks up shots, and is gone once it breaks
  if (f.arm === 'shield' && f.shield > 0) {
    const hurt = 1 - f.shield / A.shield, sf = f.sflash > 0;
    g.fillStyle = sf ? '#ffffff' : 'rgba(170,190,215,.92)'; g.lineWidth = 3; roundRect(g, 15, -74, 9, 66, 4); g.fill(); g.stroke();
    g.fillStyle = 'rgba(60,40,80,.35)'; g.fillRect(17, -66, 5, 16);
    g.fillStyle = '#ffd23f'; g.fillRect(16.5, -24, 6, 4); g.fillRect(16.5, -16, 6, 4);
    if (hurt > 0.25) { g.strokeStyle = INK; g.lineWidth = 1.4; g.beginPath(); g.moveTo(16, -54); g.lineTo(20, -46); g.lineTo(18, -38); g.lineTo(23, -30); if (hurt > 0.6) { g.moveTo(23, -66); g.lineTo(19, -58); g.lineTo(22, -50); g.moveTo(16, -32); g.lineTo(21, -24); } g.stroke(); }
  }
  g.restore();
}
function trooperHat(g, k, trim, body, t) {
  g.strokeStyle = INK; g.lineWidth = 2.5;
  if (k === 'straw') {
    g.fillStyle = '#f0d27a'; g.beginPath(); g.ellipse(0, -80, 19, 4, 0, 0, TAU); g.fill(); g.stroke();
    g.beginPath(); g.moveTo(-9, -80); g.quadraticCurveTo(-8, -92, 0, -92); g.quadraticCurveTo(8, -92, 9, -80); g.closePath(); g.fill(); g.stroke();
    g.fillStyle = '#c8302a'; g.fillRect(-9, -84, 18, 3);
  } else if (k === 'hardhat' || k === 'lamp') {
    g.fillStyle = k === 'lamp' ? '#6a6478' : '#ffd23f'; g.beginPath(); g.moveTo(-14, -79); g.lineTo(14, -79); g.quadraticCurveTo(12, -94, 0, -94); g.quadraticCurveTo(-12, -94, -12, -79); g.closePath(); g.fill(); g.stroke();
    g.fillStyle = 'rgba(0,0,0,.18)'; g.fillRect(-1.5, -93, 3, 13);
    if (k === 'lamp') { g.fillStyle = '#fff6b0'; g.beginPath(); g.arc(8, -86, 3.5, 0, TAU); g.fill(); g.stroke(); g.fillStyle = 'rgba(255,246,176,.18)'; g.beginPath(); g.moveTo(10, -88); g.lineTo(60, -100); g.lineTo(60, -70); g.lineTo(10, -84); g.closePath(); g.fill(); }
  } else if (k === 'goggles') {
    g.fillStyle = '#3a2e48'; g.fillRect(-11, -79, 22, 4);
    for (const x of [-4, 6]) { g.fillStyle = '#c87a3a'; g.beginPath(); g.arc(x, -79, 4.5, 0, TAU); g.fill(); g.stroke(); g.fillStyle = '#9ff0ff'; g.beginPath(); g.arc(x, -79, 2.2, 0, TAU); g.fill(); }
    g.fillStyle = '#c8302a'; g.beginPath(); g.moveTo(-11, -64); g.lineTo(11, -64); g.lineTo(4, -58); g.lineTo(-11, -60); g.closePath(); g.fill(); g.stroke();
  } else if (k === 'visor') {
    g.fillStyle = 'rgba(80,220,255,.55)'; roundRect(g, -6, -77, 18, 9, 4); g.fill(); g.stroke();
    g.fillStyle = trim; g.fillRect(-11, -83, 22, 4); g.strokeRect(-11, -83, 22, 4);
  } else if (k === 'dive') {
    g.fillStyle = 'rgba(160,230,255,.25)'; g.beginPath(); g.arc(0, -71, 15, 0, TAU); g.fill(); g.stroke();
    g.fillStyle = '#c8a040'; g.fillRect(-12, -60, 24, 3); g.strokeRect(-12, -60, 24, 3);
    g.fillStyle = 'rgba(255,255,255,.5)'; g.beginPath(); g.arc(-6, -78, 3, 0, TAU); g.fill();
  } else if (k === 'beanie') {
    g.fillStyle = '#c8302a'; g.beginPath(); g.moveTo(-11, -78); g.quadraticCurveTo(-11, -92, 0, -92); g.quadraticCurveTo(11, -92, 11, -78); g.closePath(); g.fill(); g.stroke();
    g.fillStyle = '#f4f4f4'; g.fillRect(-12, -80, 24, 4); g.strokeRect(-12, -80, 24, 4); g.beginPath(); g.arc(0, -94, 4, 0, TAU); g.fill(); g.stroke();
  } else if (k === 'souwester') {
    g.fillStyle = '#ffd23f'; g.beginPath(); g.moveTo(-16, -77); g.quadraticCurveTo(-12, -94, 2, -92); g.quadraticCurveTo(12, -90, 14, -80); g.lineTo(20, -74); g.closePath(); g.fill(); g.stroke();
  } else if (k === 'aviator') {
    g.fillStyle = '#7a4a2a'; g.beginPath(); g.moveTo(-12, -74); g.quadraticCurveTo(-12, -90, 0, -90); g.quadraticCurveTo(12, -90, 12, -77); g.lineTo(-12, -77); g.closePath(); g.fill(); g.stroke();
    for (const x of [-3, 6]) { g.fillStyle = '#3a3448'; g.beginPath(); g.arc(x, -84, 3.6, 0, TAU); g.fill(); g.stroke(); }
    g.strokeStyle = '#f4f4f4'; g.lineWidth = 3; g.beginPath(); g.moveTo(-12, -66); g.quadraticCurveTo(-22, -62 + Math.sin(t * 8) * 3, -30, -66); g.stroke();
  } else if (k === 'hood') {
    g.fillStyle = '#2a3a1a'; g.beginPath(); g.moveTo(-14, -60); g.quadraticCurveTo(-16, -96, 4, -94); g.quadraticCurveTo(16, -92, 14, -74); g.lineTo(12, -78); g.quadraticCurveTo(10, -86, 0, -86); g.quadraticCurveTo(-10, -84, -10, -62); g.closePath(); g.fill(); g.stroke();
  } else if (k === 'helm') {
    g.fillStyle = '#b8b8c8'; roundRect(g, -12, -84, 24, 24, 7); g.fill(); g.stroke();
    g.fillStyle = '#1c1226'; g.fillRect(-2, -75, 14, 3); g.fillStyle = '#c8302a'; g.beginPath(); g.moveTo(-2, -84); g.quadraticCurveTo(-14, -100, -22, -88); g.quadraticCurveTo(-12, -92, -6, -84); g.closePath(); g.fill(); g.stroke();
  }
}

/* ---------------- foes ---------------- */
function drawBeetle(g, f, t) {
  const walk = t * 10 + f.hx;
  g.strokeStyle = INK; g.lineWidth = 3; g.lineCap = 'round';
  for (let i = 0; i < 3; i++) { const lx = -9 + i * 9, sw = Math.sin(walk + i * 2) * 4; g.beginPath(); g.moveTo(lx, 2); g.lineTo(lx + sw - 3, 9); g.lineTo(lx + sw - 1, 13); g.stroke(); }
  g.fillStyle = f.flash > 0 ? '#fff' : '#8a3a1c'; g.beginPath(); g.ellipse(0, 0, 17, 13, 0, Math.PI, 0); g.lineTo(17, 4); g.lineTo(-17, 4); g.closePath(); g.fill(); g.stroke();
  g.fillStyle = f.flash > 0 ? '#fff' : '#c8602a'; g.beginPath(); g.ellipse(0, -2, 13, 9, 0, Math.PI, 0); g.fill();
  g.strokeStyle = 'rgba(28,18,38,.6)'; g.lineWidth = 2; g.beginPath(); g.moveTo(0, -12); g.lineTo(0, 3); g.stroke();
  g.fillStyle = '#e8a060'; g.beginPath(); g.arc(-6, -6, 1.8, 0, TAU); g.arc(6, -7, 1.6, 0, TAU); g.fill();
  // head + eye (faces the way it walks)
  g.fillStyle = '#3a2a3a'; g.strokeStyle = INK; g.lineWidth = 2.5; g.beginPath(); g.arc(-17, -1, 7, 0, TAU); g.fill(); g.stroke();
  g.fillStyle = '#ff3a3a'; g.beginPath(); g.arc(-19, -2, 2.6, 0, TAU); g.fill();
  g.globalAlpha = 0.35; g.beginPath(); g.arc(-19, -2, 6, 0, TAU); g.fill(); g.globalAlpha = 1;
  g.beginPath(); g.moveTo(-20, -7); g.quadraticCurveTo(-26, -16, -30, -13); g.moveTo(-16, -7); g.quadraticCurveTo(-18, -18, -23, -18); g.lineWidth = 1.6; g.stroke();
}
function drawDrone(g, f, t) {
  g.strokeStyle = INK; g.lineWidth = 3;
  // rotor arms
  for (const s of [-1, 1]) {
    g.beginPath(); g.moveTo(s * 8, -6); g.lineTo(s * 22, -12); g.stroke();
    g.fillStyle = 'rgba(220,220,240,.35)'; g.beginPath(); g.ellipse(s * 22, -14, 14, 3 + Math.abs(Math.sin(t * 40 + s)) * 1.5, 0, 0, TAU); g.fill();
    g.fillStyle = '#4a4458'; g.fillRect(s * 22 - 3, -16, 6, 4);
  }
  g.fillStyle = f.flash > 0 ? '#fff' : '#6a6478'; g.beginPath(); g.arc(0, 0, 15, 0, TAU); g.fill(); g.stroke();
  g.fillStyle = '#4a4458'; g.beginPath(); g.arc(0, 0, 15, 0.2, Math.PI - 0.2); g.fill();
  g.fillStyle = '#f0c040'; g.fillRect(-12, -3, 24, 3);
  // the lens follows its aim
  const ax = Math.cos(f.aim) * 6, ay = Math.sin(f.aim) * 6, hot = f.st === 'lock' || f.st === 'fire';
  g.fillStyle = INK; g.beginPath(); g.arc(ax, ay, 7, 0, TAU); g.fill();
  g.fillStyle = hot ? '#ffffff' : '#ff3a3a'; g.beginPath(); g.arc(ax, ay, 4, 0, TAU); g.fill();
  g.fillStyle = 'rgba(255,58,58,.35)'; g.beginPath(); g.arc(ax, ay, hot ? 12 : 8, 0, TAU); g.fill();
}
function drawMech(g, f, t) {
  // local frame: origin at the ground under its middle; face = which way the front points
  const face = f.face, turning = f.st === 'turn' ? 1 - Math.max(0, f.tt) / 0.75 : 0;
  const sx = turning ? Math.cos(turning * Math.PI) : 1;
  g.save(); g.scale(face * sx || 0.05, 1);
  const bob = Math.sin(t * 3) * 2;
  // legs
  g.strokeStyle = INK; g.lineCap = 'round';
  for (const lx of [-40, -14, 14, 40]) {
    const step = Math.sin(t * 4 + lx) * 4;
    g.lineWidth = 8; g.beginPath(); g.moveTo(lx * 0.8, -50 + bob); g.lineTo(lx + step, -24); g.lineTo(lx + step * 0.5, -3); g.stroke();
    g.strokeStyle = '#8a8296'; g.lineWidth = 4; g.beginPath(); g.moveTo(lx * 0.8, -50 + bob); g.lineTo(lx + step, -24); g.lineTo(lx + step * 0.5, -3); g.stroke(); g.strokeStyle = INK;
    g.fillStyle = '#3a3448'; g.lineWidth = 2.5; roundRect(g, lx + step * 0.5 - 8, -6, 16, 6, 2); g.fill(); g.stroke();
  }
  // chassis
  g.translate(0, bob);
  g.fillStyle = f.flash > 0 ? '#fff' : '#4e4a5a'; g.strokeStyle = INK; g.lineWidth = 4; roundRect(g, -54, -114, 108, 66, 10); g.fill(); g.stroke();
  g.fillStyle = '#5e5a6a'; roundRect(g, -46, -106, 92, 18, 6); g.fill();
  // armoured front with hazard stripes
  g.save(); roundRect(g, 26, -114, 30, 66, 8); g.clip(); g.fillStyle = '#ffd23f'; g.fillRect(26, -114, 30, 66); g.fillStyle = INK; for (let i = -4; i < 8; i++) { g.beginPath(); g.moveTo(26 + i * 12, -48); g.lineTo(38 + i * 12, -48); g.lineTo(56 + i * 12, -114); g.lineTo(44 + i * 12, -114); g.fill(); } g.restore();
  roundRect(g, 26, -114, 30, 66, 8); g.lineWidth = 4; g.stroke();
  // the eye slit
  g.fillStyle = INK; roundRect(g, 6, -100, 20, 9, 3); g.fill(); g.fillStyle = '#ff3a3a'; g.fillRect(12, -98, 10, 5);
  // the power core on its back: what you shoot
  const pulse = 0.6 + Math.sin(t * 8) * 0.4;
  g.fillStyle = INK; roundRect(g, -62, -96, 20, 34, 6); g.fill();
  g.fillStyle = `rgba(73,240,255,${0.35 + pulse * 0.5})`; g.beginPath(); g.ellipse(-52, -79, 8, 13, 0, 0, TAU); g.fill();
  g.fillStyle = '#e8ffff'; g.beginPath(); g.ellipse(-52, -79, 3.5, 7, 0, 0, TAU); g.fill();
  g.globalAlpha = 0.25 * pulse; g.fillStyle = '#49f0ff'; g.beginPath(); g.arc(-52, -79, 24, 0, TAU); g.fill(); g.globalAlpha = 1;
  // HP pips
  for (let i = 0; i < 8; i++) { g.fillStyle = i < f.hp ? '#49f0ff' : '#2a2434'; g.fillRect(-44 + i * 9, -122, 7, 4); }
  // the boom arm up to the pivot
  g.strokeStyle = INK; g.lineWidth = 12; g.beginPath(); g.moveTo(20, -108); g.lineTo(70, -140 - bob); g.lineTo(120, -150 - bob); g.stroke();
  g.strokeStyle = '#8a8296'; g.lineWidth = 6; g.beginPath(); g.moveTo(20, -108); g.lineTo(70, -140 - bob); g.lineTo(120, -150 - bob); g.stroke();
  g.restore();
}
function drawWreckingBall(g, f, t) {
  // chain from the pivot to the ball (world coords)
  g.strokeStyle = INK; g.lineWidth = 4; g.setLineDash([6, 4]); g.beginPath(); g.moveTo(f.px, f.py); g.lineTo(f.bx, f.by); g.stroke(); g.setLineDash([]);
  g.strokeStyle = '#8a8296'; g.lineWidth = 2; g.setLineDash([6, 4]); g.beginPath(); g.moveTo(f.px, f.py); g.lineTo(f.bx, f.by); g.stroke(); g.setLineDash([]);
  g.save(); g.translate(f.bx, f.by); g.rotate(t * 2);
  g.fillStyle = '#3a3448'; g.strokeStyle = INK; g.lineWidth = 3;
  for (let i = 0; i < 8; i++) { const a = i / 8 * TAU; g.beginPath(); g.moveTo(Math.cos(a - 0.25) * 16, Math.sin(a - 0.25) * 16); g.lineTo(Math.cos(a) * 28, Math.sin(a) * 28); g.lineTo(Math.cos(a + 0.25) * 16, Math.sin(a + 0.25) * 16); g.fill(); g.stroke(); }
  g.fillStyle = '#5a5468'; g.beginPath(); g.arc(0, 0, 20, 0, TAU); g.fill(); g.stroke();
  g.fillStyle = 'rgba(255,255,255,.25)'; g.beginPath(); g.arc(-6, -7, 7, 0, TAU); g.fill();
  g.restore();
}

/* ---------------- gun icons for the bar and the shop ---------------- */
function gunIcon(w, size) {
  const c = document.createElement('canvas'), d = Math.min(2, window.devicePixelRatio || 1); c.width = size * 2 * d; c.height = size * d; c.style.width = size * 2 + 'px'; c.style.height = size + 'px';
  // long weapons are scaled down to fit: len is roughly how far each reaches past the hand
  const len = { sword: 56, machete: 42, shotgun: 42, laser: 38, knife: 26, rifle: 44, minigun: 46, rpg: 58 }[w] || 26, s = size / len;
  const g = c.getContext('2d'); g.scale(d, d); g.translate(size * 0.5 - (len / 2 - 9) * s, size * 0.5); g.scale(s, s); drawGun(g, w, false);
  return c;
}
// the robot standing in a given pair of pants (shop cards)
// roomy: drawn smaller and lower, leaving space above for tall hats and hair
function botIcon(pants, w, h, gun, look, roomy) {
  const c = document.createElement('canvas'), d = Math.min(2, window.devicePixelRatio || 1); c.width = w * d; c.height = h * d; c.style.width = w + 'px'; c.style.height = h + 'px';
  const g = c.getContext('2d'); g.scale(d, d); g.translate(w / 2 - 6, h * (roomy ? 0.74 : 0.66)); const k = h / (roomy ? 140 : 110); g.scale(k, k);
  drawBot(g, Object.assign(standPose(), { face: 1, gun: gun || null, pants, look, staticHair: true, arms: [[0.5, 0.9], [-0.3, 0.3]] }));
  return c;
}
// the bits a trail leaves behind, drawn at (x, y) with size r, u = 0..1 through their life
const TRAIL_COL = { bolt: ['#fff6a0'], confetti: ['#ff4f5f', '#ffd23f', '#49a6ff', '#5cc84c', '#ff8ad8'], hearts: ['#ff5fa2', '#ff8ac0', '#ff3a6a'], notes: ['#49a6ff', '#a06bff', '#2ee6a6', '#ff5fa2'], pixels: ['#49f0ff', '#ff5fa2', '#a6ff3a', '#ffd23f', '#a06bff'], stars: ['#ffd23f', '#ffe36a', '#fff3a0'], bubbles: ['rgba(200,240,255,.9)'], comet: ['#bff8ff', '#ffffff', '#8ae8ff'], wisps: ['#7affd0', '#8ae8ff', '#c6b8ff'] };
function drawTrailBit(g, kind, x, y, r, u, rot, col) {
  g.save(); g.translate(x, y); g.globalAlpha = Math.min(1, (1 - u) * 2.5); g.lineJoin = 'round'; g.lineCap = 'round';
  if (kind === 'hearts') { g.rotate(rot * 0.2); g.fillStyle = col; g.strokeStyle = INK; g.lineWidth = 1.6; g.beginPath(); g.moveTo(0, r * 0.9); g.bezierCurveTo(-r * 1.4, -r * 0.1, -r * 0.7, -r * 1.3, 0, -r * 0.45); g.bezierCurveTo(r * 0.7, -r * 1.3, r * 1.4, -r * 0.1, 0, r * 0.9); g.fill(); g.stroke(); }
  else if (kind === 'notes') { g.rotate(Math.sin(rot) * 0.3); g.fillStyle = col; g.strokeStyle = INK; g.lineWidth = 1.5; g.beginPath(); g.ellipse(0, r * 0.6, r * 0.55, r * 0.42, -0.4, 0, TAU); g.fill(); g.stroke(); g.lineWidth = 2; g.beginPath(); g.moveTo(r * 0.5, r * 0.5); g.lineTo(r * 0.5, -r); g.quadraticCurveTo(r * 1.1, -r * 0.6, r * 1.1, -r * 0.1); g.stroke(); }
  else if (kind === 'stars') { g.rotate(rot); g.fillStyle = col; g.strokeStyle = INK; g.lineWidth = 1.3; g.beginPath(); for (let k = 0; k < 10; k++) { const rr = k % 2 ? r * 0.45 : r, a = -Math.PI / 2 + k * Math.PI / 5; g.lineTo(Math.cos(a) * rr, Math.sin(a) * rr); } g.closePath(); g.fill(); g.stroke(); }
  else if (kind === 'bolt') { g.rotate(rot * 0.3); g.globalCompositeOperation = 'lighter'; g.strokeStyle = `rgba(255,240,120,${1 - u})`; g.lineWidth = 3; g.beginPath(); g.moveTo(-r, -r * 1.2); g.lineTo(r * 0.2, -r * 0.1); g.lineTo(-r * 0.3, r * 0.1); g.lineTo(r, r * 1.2); g.stroke(); g.strokeStyle = '#ffffff'; g.lineWidth = 1.2; g.stroke(); }
  else if (kind === 'confetti') { g.rotate(rot + u * 6); g.scale(Math.cos(u * 12 + rot), 1); g.fillStyle = col; g.fillRect(-r * 0.6, -r * 0.35, r * 1.2, r * 0.7); }
  else if (kind === 'pixels') { g.fillStyle = col; const s = r * (u < 0.7 ? 1 : 1 - (u - 0.7) / 0.3); g.fillRect(-s / 2, -s / 2, s, s); }
  else if (kind === 'bubbles') { if (u > 0.92) { g.strokeStyle = 'rgba(220,245,255,.9)'; g.lineWidth = 1.2; for (let k = 0; k < 6; k++) { const a = k * TAU / 6; g.beginPath(); g.moveTo(Math.cos(a) * r, Math.sin(a) * r); g.lineTo(Math.cos(a) * r * 1.5, Math.sin(a) * r * 1.5); g.stroke(); } } else { g.fillStyle = 'rgba(180,230,255,.18)'; g.strokeStyle = 'rgba(220,245,255,.9)'; g.lineWidth = 1.4; g.beginPath(); g.arc(0, 0, r, 0, TAU); g.fill(); g.stroke(); g.fillStyle = '#fff'; g.beginPath(); g.arc(-r * 0.4, -r * 0.4, r * 0.22, 0, TAU); g.fill(); } }
  else if (kind === 'comet' || kind === 'wisps') {
    g.globalCompositeOperation = 'lighter'; const R = r * (kind === 'wisps' ? 2.6 : 2) * (1 - u * 0.5), gg = g.createRadialGradient(0, 0, 0, 0, 0, R); gg.addColorStop(0, col); gg.addColorStop(0.35, col); gg.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = gg; g.globalAlpha *= 0.85; g.beginPath(); g.arc(0, 0, R, 0, TAU); g.fill();
    if (kind === 'wisps') { g.globalCompositeOperation = 'source-over'; g.fillStyle = 'rgba(20,10,30,.7)'; g.beginPath(); g.arc(-r * 0.3, -r * 0.1, r * 0.16, 0, TAU); g.arc(r * 0.3, -r * 0.1, r * 0.16, 0, TAU); g.fill(); }
  }
  g.restore();
}
// a little picture of a trail, for the wardrobe: a swoosh of its bits behind a running robot
function trailIcon(id, w, h) {
  const c = document.createElement('canvas'), d = Math.min(2, window.devicePixelRatio || 1); c.width = w * d; c.height = h * d; c.style.width = w + 'px'; c.style.height = h + 'px';
  const g = c.getContext('2d'); g.scale(d, d);
  const cols = TRAIL_COL[id] || ['#ffd23f'];
  if (id === 'none') { g.strokeStyle = 'rgba(43,34,56,.3)'; g.lineWidth = 3; g.setLineDash([4, 6]); g.beginPath(); g.moveTo(w * 0.15, h * 0.6); g.quadraticCurveTo(w * 0.5, h * 0.3, w * 0.85, h * 0.45); g.stroke(); return c; }
  if (id === 'rainbow') { const R = ['#ff4f5f', '#ffb03a', '#ffd23f', '#5cc84c', '#49a6ff', '#a06bff']; g.lineCap = 'round'; R.forEach((col, i) => { g.strokeStyle = col; g.lineWidth = 5; g.beginPath(); g.moveTo(w * 0.08, h * 0.35 + i * 5); g.bezierCurveTo(w * 0.35, h * 0.1 + i * 5, w * 0.55, h * 0.6 + i * 5, w * 0.9, h * 0.3 + i * 5); g.stroke(); }); return c; }
  for (let i = 0; i < 9; i++) {
    const u = i / 8, x = w * (0.85 - u * 0.7), y = h * (0.5 - Math.sin(u * 3) * 0.18) + (i % 2 ? 6 : -6);
    if (id === 'sparks') { g.strokeStyle = i % 2 ? '#ffd23f' : '#ff9a2a'; g.lineWidth = 2.5; g.globalAlpha = 1 - u * 0.6; g.beginPath(); g.moveTo(x, y); g.lineTo(x - 10, y + 4); g.stroke(); g.globalAlpha = 1; }
    else if (id === 'embers') { g.save(); g.globalCompositeOperation = 'lighter'; const gg = g.createRadialGradient(x, y, 0, x, y, 9 - u * 4); gg.addColorStop(0, 'rgba(255,230,150,1)'); gg.addColorStop(0.5, 'rgba(255,120,30,.7)'); gg.addColorStop(1, 'rgba(200,40,10,0)'); g.fillStyle = gg; g.beginPath(); g.arc(x, y, 9 - u * 4, 0, TAU); g.fill(); g.restore(); }
    else if (id === 'leaves') { g.save(); g.translate(x, y); g.rotate(i); g.fillStyle = ['#5cc84c', '#ffb03a', '#e8602a'][i % 3]; g.strokeStyle = INK; g.lineWidth = 1.2; g.beginPath(); g.ellipse(0, 0, 7, 3.5, 0, 0, TAU); g.fill(); g.stroke(); g.restore(); }
    else drawTrailBit(g, id, x, y, 7 - u * 2.5, u * 0.3, i * 0.8, cols[i % cols.length]);
  }
  return c;
}
// the right picture for anything in the wardrobe: capes on the whole robot, trails as a swoosh, the rest on the head
function lookIcon(k, look, w, h) {
  if (k === 'cape') return botIcon(SAVE.wear, w, h + 10, null, look);
  if (k === 'trail') return trailIcon(look.trail, w, h);
  return headIcon(look, w, h);
}
// Bolt, the helper drone: a round little bot with a propeller, one big eye and a lamp. (lv 2: a zapper antenna)
function drawPet(g, x, y, t, lv, face) {
  g.save(); g.translate(x, y); g.scale(face || 1, 1); g.lineJoin = 'round'; g.strokeStyle = INK;
  const spin = Math.cos(t * 40) * 16; g.lineWidth = 2.5; g.beginPath(); g.moveTo(0, -14); g.lineTo(0, -21); g.stroke();
  g.fillStyle = '#c9c3cf'; g.beginPath(); g.ellipse(0, -22, Math.abs(spin) + 2, 2.6, 0, 0, TAU); g.fill(); g.stroke();
  g.fillStyle = '#ffc93a'; g.beginPath(); g.arc(0, 0, 14, 0, TAU); g.fill(); g.lineWidth = 3; g.stroke();
  g.fillStyle = '#e8a020'; g.beginPath(); g.arc(0, 0, 14, 0.3, Math.PI - 0.3); g.fill(); g.stroke();
  g.fillStyle = '#1c1226'; g.beginPath(); g.arc(4, -2, 6.5, 0, TAU); g.fill(); g.fillStyle = '#49f0ff'; g.beginPath(); g.arc(5, -2, 3.6, 0, TAU); g.fill(); g.fillStyle = '#fff'; g.fillRect(5.5, -4.5, 1.6, 1.6);
  g.fillStyle = '#fff6b0'; g.beginPath(); g.arc(-10, 6, 3, 0, TAU); g.fill(); g.lineWidth = 1.5; g.stroke();
  if (lv > 1) { g.lineWidth = 2; g.beginPath(); g.moveTo(-8, -10); g.lineTo(-14, -20); g.stroke(); g.fillStyle = '#7affff'; g.beginPath(); g.arc(-14, -21, 3, 0, TAU); g.fill(); g.stroke(); }
  g.restore();
}
// a close-up of the head, for the wardrobe
function headIcon(look, w, h) {
  const c = document.createElement('canvas'), d = Math.min(2, window.devicePixelRatio || 1); c.width = w * d; c.height = h * d; c.style.width = w + 'px'; c.style.height = h + 'px';
  const g = c.getContext('2d'), p = Object.assign(standPose(), { face: 1, pants: SAVE.wear, look }), hp = headLocal(p);
  g.scale(d, d); g.translate(w / 2, h * 0.66); g.scale(h / 70, h / 70); g.translate(-hp.x, -hp.y); drawBot(g, p);
  return c;
}

/* ---------------- relics ----------------
   Drawn about 44 px tall around (0, 0), ink outlines like everything else. */
function drawRelic(g, shape, col, t) {
  t = t || 0; g.save(); g.lineJoin = 'round'; g.lineCap = 'round'; g.strokeStyle = INK; g.lineWidth = 3; g.fillStyle = col;
  const F = () => { g.fill(); g.stroke(); }, B = () => g.beginPath(), E = (x, y, rx, ry, r) => { B(); g.ellipse(x, y, rx, ry, r || 0, 0, TAU); F(); };
  const shine = (x, y, l) => { g.strokeStyle = 'rgba(255,255,255,.7)'; g.lineWidth = 2.2; B(); g.moveTo(x, y); g.lineTo(x + l * 0.4, y - l); g.stroke(); g.strokeStyle = INK; g.lineWidth = 3; };
  switch (shape) {
    case 'flower': for (let k = 0; k < 6; k++) { const a = k / 6 * TAU + t * 0.3; E(Math.cos(a) * 11, Math.sin(a) * 11 - 4, 8, 6, a); } g.fillStyle = '#ff9a3c'; E(0, -4, 7, 7); g.strokeStyle = '#3fae5a'; g.lineWidth = 4; B(); g.moveTo(0, 4); g.quadraticCurveTo(3, 14, 0, 22); g.stroke(); break;
    case 'sail': g.fillStyle = '#8a6a4a'; g.fillRect(-3, -20, 6, 42); g.strokeRect(-3, -20, 6, 42); g.fillStyle = col; B(); g.moveTo(3, -18); g.lineTo(22, -14); g.lineTo(22, 10); g.lineTo(3, 6); g.closePath(); F(); B(); g.moveTo(-3, -18); g.lineTo(-20, -6); g.lineTo(-20, 16); g.lineTo(-3, 6); g.closePath(); F(); break;
    case 'egg': E(0, 2, 15, 19); g.fillStyle = 'rgba(0,0,0,.25)'; for (const [x, y] of [[-5, -4], [6, 3], [-2, 10], [4, -10]]) { B(); g.arc(x, y, 2, 0, TAU); g.fill(); } shine(-7, -2, 8); break;
    case 'lantern': g.fillStyle = '#3a3448'; g.fillRect(-10, -22, 20, 6); g.strokeRect(-10, -22, 20, 6); g.fillRect(-12, 14, 24, 6); g.strokeRect(-12, 14, 24, 6); g.fillStyle = col; g.save(); g.shadowColor = col; g.shadowBlur = 16; E(0, -1, 13, 15); g.restore(); g.strokeStyle = INK; B(); g.moveTo(0, -16); g.lineTo(0, 14); g.stroke(); break;
    case 'gem': B(); g.moveTo(-18, -6); g.lineTo(-9, -18); g.lineTo(9, -18); g.lineTo(18, -6); g.lineTo(0, 20); g.closePath(); F(); B(); g.moveTo(-18, -6); g.lineTo(18, -6); g.moveTo(-9, -18); g.lineTo(-4, -6); g.lineTo(0, 20); g.moveTo(9, -18); g.lineTo(4, -6); g.lineTo(0, 20); g.lineWidth = 1.6; g.stroke(); shine(-10, -9, 5); break;
    case 'disc': E(0, 0, 19, 19); g.fillStyle = 'rgba(255,255,255,.35)'; E(0, 0, 12, 12); g.fillStyle = INK; for (const [x, y] of [[-4, -4], [4, -4], [-4, 4], [4, 4]]) { B(); g.arc(x, y, 1.8, 0, TAU); g.fill(); } break;
    case 'hook': g.strokeStyle = INK; g.lineWidth = 9; B(); g.moveTo(0, -20); g.lineTo(0, 6); g.arc(-9, 6, 9, 0, Math.PI * 0.9); g.stroke(); g.strokeStyle = col; g.lineWidth = 5; g.stroke(); g.fillStyle = '#8a8296'; g.strokeStyle = INK; g.lineWidth = 3; E(0, -21, 6, 6); break;
    case 'cassette': g.fillRect(-22, -14, 44, 28); g.strokeRect(-22, -14, 44, 28); g.fillStyle = '#fff6e0'; g.fillRect(-16, -9, 32, 10); g.strokeRect(-16, -9, 32, 10); g.fillStyle = '#2b2238'; for (const x of [-8, 8]) { B(); g.arc(x, -4, 3.5, 0, TAU); g.fill(); } g.fillRect(-12, 6, 24, 6); break;
    case 'cube': B(); g.moveTo(-14, -6); g.lineTo(0, -16); g.lineTo(16, -8); g.lineTo(16, 12); g.lineTo(2, 20); g.lineTo(-14, 12); g.closePath(); F(); g.fillStyle = 'rgba(255,255,255,.3)'; B(); g.moveTo(-14, -6); g.lineTo(0, -16); g.lineTo(16, -8); g.lineTo(2, 0); g.closePath(); F(); B(); g.moveTo(2, 0); g.lineTo(2, 20); g.stroke(); break;
    case 'bolt': B(); for (let k = 0; k < 6; k++) { const a = k / 6 * TAU; g.lineTo(Math.cos(a) * 14, -8 + Math.sin(a) * 9); } g.closePath(); F(); g.fillRect(-6, -2, 12, 24); g.strokeRect(-6, -2, 12, 24); g.lineWidth = 1.6; for (let y = 3; y < 22; y += 5) { B(); g.moveTo(-6, y); g.lineTo(6, y + 2); g.stroke(); } break;
    case 'ring': g.lineWidth = 11; g.strokeStyle = INK; B(); g.arc(0, 0, 15, 0, TAU); g.stroke(); g.strokeStyle = col; g.lineWidth = 6; g.stroke(); break;
    case 'whistle': E(-4, 4, 13, 11); g.fillRect(-2, -8, 24, 10); g.strokeRect(-2, -8, 24, 10); g.fillStyle = INK; g.fillRect(16, -8, 3, 4); g.strokeStyle = '#ff4a4a'; g.lineWidth = 3; B(); g.moveTo(-15, 2); g.quadraticCurveTo(-24, -12, -12, -20); g.stroke(); break;
    case 'spoon': g.save(); g.rotate(-0.6); E(0, -11, 9, 12); g.fillRect(-3, 0, 6, 26); g.strokeRect(-3, 0, 6, 26); g.restore(); g.fillStyle = 'rgba(73,240,255,.4)'; for (let k = 0; k < 3; k++) { B(); g.arc(14, 10 - k * 9 - (t * 20 % 9), 2.5, 0, TAU); g.fill(); } break;
    case 'card': g.save(); g.rotate(-0.15); g.fillRect(-20, -13, 40, 26); g.strokeRect(-20, -13, 40, 26); g.fillStyle = '#ffd23f'; g.fillRect(-15, -6, 9, 8); g.strokeRect(-15, -6, 9, 8); g.fillStyle = INK; g.fillRect(-2, -6, 16, 3); g.fillRect(-2, 1, 12, 3); g.restore(); break;
    case 'floppy': g.fillRect(-18, -18, 36, 36); g.strokeRect(-18, -18, 36, 36); g.fillStyle = '#c9c3cf'; g.fillRect(-10, -18, 20, 12); g.strokeRect(-10, -18, 20, 12); g.fillStyle = '#fff'; g.fillRect(-12, 2, 24, 14); g.strokeRect(-12, 2, 24, 14); g.fillStyle = INK; g.fillRect(3, -16, 4, 8); break;
    case 'leaf': B(); g.moveTo(0, 20); g.quadraticCurveTo(-22, 0, 0, -22); g.quadraticCurveTo(22, 0, 0, 20); F(); g.lineWidth = 1.8; B(); g.moveTo(0, 22); g.lineTo(0, -16); for (const y of [-8, 0, 8]) { g.moveTo(0, y); g.lineTo(-8, y - 6); g.moveTo(0, y); g.lineTo(8, y - 6); } g.stroke(); break;
    case 'bird': g.strokeStyle = INK; g.lineWidth = 3; B(); g.moveTo(0, 22); g.lineTo(0, 6); g.stroke(); g.fillStyle = col; B(); g.moveTo(-14, 6); g.quadraticCurveTo(-18, -8, -6, -8); g.lineTo(2, -18); g.lineTo(8, -10); g.lineTo(16, -8); g.lineTo(8, -4); g.quadraticCurveTo(8, 6, -14, 6); F(); g.fillStyle = '#ff4a4a'; B(); g.moveTo(2, -18); g.lineTo(-1, -24); g.lineTo(5, -20); g.closePath(); F(); break;
    case 'apple': B(); g.moveTo(0, -10); g.bezierCurveTo(-24, -24, -24, 22, 0, 18); g.bezierCurveTo(24, 22, 24, -24, 0, -10); F(); g.strokeStyle = '#6a4a2a'; g.lineWidth = 3; B(); g.moveTo(0, -10); g.lineTo(2, -20); g.stroke(); g.fillStyle = '#5cc84c'; g.strokeStyle = INK; g.lineWidth = 2; E(8, -18, 6, 3, -0.4); shine(-9, 0, 7); break;
    case 'globe': g.fillStyle = '#8a6a4a'; g.fillRect(-14, 10, 28, 10); g.strokeRect(-14, 10, 28, 10); g.fillStyle = col; E(0, -4, 16, 16); g.fillStyle = '#fff'; for (let k = 0; k < 7; k++) { B(); g.arc(Math.sin(k * 2.3 + t) * 10, -12 + ((k * 5 + t * 8) % 18), 1.5, 0, TAU); g.fill(); } g.fillStyle = '#c8302a'; g.fillRect(-4, -6, 8, 8); break;
    case 'goggles': g.strokeStyle = INK; g.lineWidth = 6; B(); g.moveTo(-22, 0); g.lineTo(22, 0); g.stroke(); g.strokeStyle = '#2b2238'; g.lineWidth = 3; g.stroke(); g.strokeStyle = INK; g.lineWidth = 3; g.fillStyle = col; E(-9, 0, 10, 8); E(9, 0, 10, 8); shine(-13, 2, 4); break;
    case 'crystal': B(); g.moveTo(-6, -22); g.lineTo(6, -22); g.lineTo(4, 10); g.lineTo(0, 22); g.lineTo(-4, 10); g.closePath(); F(); shine(-2, -4, 10); break;
    case 'mitten': B(); g.moveTo(-10, 20); g.lineTo(-12, -6); g.quadraticCurveTo(-12, -20, 0, -20); g.quadraticCurveTo(12, -20, 12, -2); g.lineTo(18, -8); g.quadraticCurveTo(24, -4, 12, 10); g.lineTo(12, 20); g.closePath(); F(); g.fillStyle = '#fff'; g.fillRect(-12, 14, 26, 7); g.strokeRect(-12, 14, 26, 7); break;
    case 'flag': g.fillStyle = '#8a8296'; g.fillRect(-14, -22, 4, 44); g.strokeRect(-14, -22, 4, 44); g.fillStyle = col; B(); g.moveTo(-10, -20); for (let k = 0; k <= 6; k++) g.lineTo(-10 + k * 5, -20 + Math.sin(k + t * 6) * 2.5); for (let k = 6; k >= 0; k--) g.lineTo(-10 + k * 5, -4 + Math.sin(k + t * 6) * 2.5); g.closePath(); F(); break;
    case 'bottle': g.save(); g.rotate(0.5); g.fillStyle = 'rgba(160,230,200,.75)'; B(); g.moveTo(-10, 20); g.lineTo(-10, -2); g.quadraticCurveTo(-10, -8, -4, -10); g.lineTo(-4, -20); g.lineTo(4, -20); g.lineTo(4, -10); g.quadraticCurveTo(10, -8, 10, -2); g.lineTo(10, 20); g.closePath(); F(); g.fillStyle = '#c89a6a'; g.fillRect(-4, -24, 8, 6); g.strokeRect(-4, -24, 8, 6); g.fillStyle = col; g.fillRect(-6, 2, 12, 14); g.lineWidth = 1.5; g.strokeRect(-6, 2, 12, 14); g.restore(); break;
    case 'duck': E(-2, 8, 17, 11); E(8, -8, 9, 9); g.fillStyle = '#ff9a3c'; B(); g.moveTo(16, -8); g.lineTo(25, -5); g.lineTo(16, -3); g.closePath(); F(); g.fillStyle = INK; B(); g.arc(10, -10, 1.8, 0, TAU); g.fill(); break;
    case 'jar': g.fillStyle = 'rgba(220,240,255,.55)'; B(); g.moveTo(-14, -12); g.lineTo(-14, 18); g.quadraticCurveTo(0, 23, 14, 18); g.lineTo(14, -12); g.closePath(); F(); g.fillStyle = '#8a8296'; g.fillRect(-16, -20, 32, 8); g.strokeRect(-16, -20, 32, 8); g.fillStyle = col; g.save(); g.shadowColor = col; g.shadowBlur = 10;
      if (col === '#ffe36a') { g.strokeStyle = col; g.lineWidth = 3; B(); g.moveTo(-3, -8); g.lineTo(4, 0); g.lineTo(-4, 4); g.lineTo(3, 14); g.stroke(); } else { E(-4, 2, 7, 5); E(4, 0, 7, 6); } g.restore(); break;
    case 'monocle': g.strokeStyle = INK; g.lineWidth = 2.5; B(); g.moveTo(12, 10); g.quadraticCurveTo(20, 20, 10, 24); g.stroke(); g.lineWidth = 7; B(); g.arc(0, 0, 14, 0, TAU); g.stroke(); g.strokeStyle = col; g.lineWidth = 3.5; g.stroke(); g.fillStyle = 'rgba(220,240,255,.4)'; B(); g.arc(0, 0, 11, 0, TAU); g.fill(); shine(-5, 4, 6); break;
    default: E(0, 0, 16, 16);
  }
  g.restore();
}
