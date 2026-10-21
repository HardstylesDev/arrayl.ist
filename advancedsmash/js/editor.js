/* stack.smash level editor + "My levels".
   Build levels by hand, test them in the real game, share them as links, and export them as level files for js/levels/.
   Levels live in this browser (one storage key, like the save game). Loaded after js/game.js and uses StackSmash.ui. */
(function () {
"use strict";
const SS = StackSmash, UI = SS.ui, { G, cam, cvs } = UI;
const { BUGS, CUBES, MATS, Sim, clamp } = SS;
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
// advanced.smash keeps its own levels; the first time, it copies the ones you made in stack.smash (that key is only read)
const STORE_KEY = 'arrayl.ist:advancedsmash:custom:v1', IMPORT_KEY = 'arrayl.ist:stacksmash:custom:v1';
const MAX_PIECES = 400, MAX_CUBES = 10;
const r3 = v => Math.round(v * 1000) / 1000, snap = v => Math.round(v * 10) / 10;
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const THEME_NAMES = { meadow: 'Meadow', sky: 'Clouds', canyon: 'Canyon', night: 'Dark mode', ice: 'Ice', lava: 'Lava', beach: 'Beach', factory: 'Factory', space: 'Space', forest: 'Autumn forest' };
const MAP_SKY = { meadow: ['#bff0ff', '#9be07f'], sky: ['#c9c4ff', '#ffd9f7'], canyon: ['#ffd9a0', '#e0804f'], night: ['#2b1a6e', '#12072f'], ice: ['#dff4ff', '#9fd3f5'], lava: ['#ffb07a', '#5a1a2a'], beach: ['#bdf2ff', '#ffe6a6'], factory: ['#d6dbe6', '#7d8aa8'], space: ['#3c1d82', '#05030f'], forest: ['#ffd9a0', '#8fbf5a'] };
UI.SCREENS.push('mylevels', 'editor', 'edModal');

/* =====================================================================
   level data: { cid, name, hint, theme, width, cubes, blocks, bugs, statics, par?, stars? }
   blocks:  { m, shape: 'box' | 'tri' | 'circle', x, y, w, h, a } or { ..., r }   (x, y = centre)
   bugs:    { x, y, k: 'small' | 'med' | 'king' }
   statics: { shape: 'box' | 'rtri', x, y, w, h, flip?, float?, kind }
   ===================================================================== */
const own = (o, k) => typeof k === 'string' && Object.prototype.hasOwnProperty.call(o, k);   // not just `o[k]`: '__proto__' would pass that
const newId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
// everything from storage or a shared link goes through here: it is untrusted input
function sanitize(o, keepId) {
  if (!o || typeof o !== 'object') throw new Error('not a level');
  const str = (v, n, d) => typeof v === 'string' ? v.slice(0, n) : d;
  const num = (v, lo, hi, d) => Number.isFinite(+v) && v !== null && v !== '' ? clamp(+v, lo, hi) : d;
  const arr = v => Array.isArray(v) ? v.slice(0, MAX_PIECES) : [];
  const L = {
    cid: keepId && typeof o.cid === 'string' && /^[a-z0-9]{1,24}$/.test(o.cid) ? o.cid : newId(),
    name: str(o.name, 40, 'Untitled level') || 'Untitled level', hint: str(o.hint, 120, ''),
    theme: own(UI.THEMES, o.theme) ? o.theme : 'meadow', width: num(o.width, 30, 90, 50),
    cubes: arr(o.cubes).filter(c => own(CUBES, c)).slice(0, MAX_CUBES),
    blocks: [], bugs: [], statics: [], updated: num(o.updated, 0, 1e15, Date.now()),
  };
  for (const b of arr(o.blocks)) {
    if (!b || !own(MATS, b.m)) continue;
    const shape = ['box', 'tri', 'circle'].includes(b.shape) ? b.shape : 'box';
    const d = { m: b.m, shape, x: num(b.x, -5, 95, 20), y: num(b.y, 0, 40, 1) };
    if (shape === 'circle') d.r = num(b.r, 0.1, 3, 0.5); else { d.w = num(b.w, 0.1, 14, 0.8); d.h = num(b.h, 0.1, 14, 0.8); d.a = num(b.a, -7, 7, 0); }
    L.blocks.push(d);
  }
  for (const g of arr(o.bugs)) if (g && own(BUGS, g.k)) L.bugs.push({ x: num(g.x, -5, 95, 20), y: num(g.y, 0, 40, 1), k: g.k });
  for (const s of arr(o.statics)) {
    if (!s) continue;
    const d = { shape: s.shape === 'rtri' ? 'rtri' : 'box', x: num(s.x, -5, 95, 20), w: num(s.w, 0.3, 30, 3), h: num(s.h, 0.2, 20, 2), kind: 'dirt' };
    if (d.shape === 'rtri') d.flip = !!s.flip;
    if (s.float && d.shape === 'box') { d.float = true; d.kind = 'cloud'; d.y = num(s.y, 0.5, 40, 4); } else d.y = d.h / 2;
    L.statics.push(d);
  }
  if (Array.isArray(o.stars) && o.stars.length === 2 && o.stars.every(v => Number.isFinite(+v) && +v > 0)) { L.stars = [+o.stars[0], +o.stars[1]]; L.par = num(o.par, 0, 1e9, 0); }
  return L;
}
// a level object the game (Sim, renderer) can play. Shares the piece objects, so Sim entities map back to them
function playable(d) {
  return { id: 'c-' + d.cid, name: d.name, hint: d.hint, theme: d.theme, width: d.width, sling: { x: 0, y: 2.2 }, cubes: d.cubes.slice(),
    blocks: d.blocks, bugs: d.bugs, statics: d.statics, stars: d.stars || [Infinity, Infinity], par: d.par };
}
const cleared = d => !!(d.stars && d.par);

/* ---------------- storage ---------------- */
let MY = [];
function loadMine() {
  try { const a = JSON.parse(localStorage.getItem(STORE_KEY) || localStorage.getItem(IMPORT_KEY) || '[]'); MY = Array.isArray(a) ? a.map(o => { try { return sanitize(o, true); } catch (e) { return null; } }).filter(Boolean) : []; }
  catch (e) { MY = []; }
}
function saveMine() { try { localStorage.setItem(STORE_KEY, JSON.stringify(MY)); } catch (e) { flash('Could not save: browser storage is full or blocked'); } }
const findMine = cid => MY.find(l => l.cid === cid);

/* ---------------- share codes: JSON -> deflate -> base64url ---------------- */
const b64u = bytes => { let s = ''; for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000)); return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); };
const unb64u = s => { const b = atob(s.replace(/-/g, '+').replace(/_/g, '/')); const u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return u; };
async function pipe(bytes, stream) { return new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(stream)).arrayBuffer()); }
function compact(d) {
  const o = { name: d.name, hint: d.hint, theme: d.theme, width: d.width, cubes: d.cubes,
    blocks: d.blocks.map(b => b.shape === 'circle' ? { m: b.m, shape: b.shape, x: r3(b.x), y: r3(b.y), r: r3(b.r) } : Object.assign({ m: b.m, shape: b.shape, x: r3(b.x), y: r3(b.y), w: r3(b.w), h: r3(b.h) }, b.a ? { a: r3(b.a) } : {})),
    bugs: d.bugs.map(g => ({ x: r3(g.x), y: r3(g.y), k: g.k })),
    statics: d.statics.map(s => Object.assign({ shape: s.shape, x: r3(s.x), y: r3(s.y), w: r3(s.w), h: r3(s.h) }, s.flip ? { flip: true } : {}, s.float ? { float: true } : {})) };
  if (cleared(d)) { o.stars = d.stars; o.par = d.par; }
  return o;
}
async function encode(d) {
  const bytes = new TextEncoder().encode(JSON.stringify(compact(d)));
  if (window.CompressionStream) { try { return 'z' + b64u(await pipe(bytes, new CompressionStream('deflate-raw'))); } catch (e) { /* fall through */ } }
  return 'j' + b64u(bytes);
}
async function decode(code) {
  code = String(code || '').trim().replace(/^.*#lvl=/, '');
  let bytes = unb64u(code.slice(1));
  if (code[0] === 'z') bytes = await pipe(bytes, new DecompressionStream('deflate-raw'));
  else if (code[0] !== 'j') throw new Error('bad code');
  return sanitize(JSON.parse(new TextDecoder().decode(bytes)), false);
}
const shareUrl = code => location.href.replace(/#.*$/, '') + '#lvl=' + code;

/* ---------------- export as a level file for js/levels/ ---------------- */
function levelSource(d, ind) {
  const n = v => String(r3(v)), q = JSON.stringify, i2 = ind + '  ', i3 = ind + '    ';
  const blk = b => `{ m: '${b.m}', shape: '${b.shape}', x: ${n(b.x)}, y: ${n(b.y)}, ` + (b.shape === 'circle' ? `r: ${n(b.r)} }` : `w: ${n(b.w)}, h: ${n(b.h)}${b.a ? `, a: ${n(b.a)}` : ''} }`);
  const stc = s => `{ shape: '${s.shape}', x: ${n(s.x)}, y: ${n(s.y)}, w: ${n(s.w)}, h: ${n(s.h)}${s.flip ? ', flip: true' : ''}${s.float ? ", float: true, kind: 'cloud'" : ", kind: 'dirt'"} }`;
  const list = (k, a, f) => a.length ? `${i2}${k}: [\n${a.map(x => i3 + f(x) + ',').join('\n')}\n${i2}],\n` : `${i2}${k}: [],\n`;
  return `${ind}{\n${i2}name: ${q(d.name)},\n${i2}hint: ${q(d.hint)},\n`
    + `${i2}cubes: [${d.cubes.map(c => `'${c}'`).join(', ')}]${cleared(d) ? `, stars: [${d.stars.join(', ')}], par: ${d.par}` : ''},\n`
    + `${i2}theme: '${d.theme}', width: ${n(d.width)},\n`
    + list('blocks', d.blocks, blk) + list('bugs', d.bugs, g => `{ x: ${n(g.x)}, y: ${n(g.y)}, k: '${g.k}' }`) + list('statics', d.statics, stc)
    + `${ind}},`;
}
function worldSource(levels, name, sub) {
  const th = levels[0] ? levels[0].theme : 'meadow', sky = MAP_SKY[th] || MAP_SKY.meadow;
  return `/* World: ${name.replace(/\*\//g, '')}. Made with the stack.smash level editor.
   Save it as js/levels/<next number>-<name>.js and add a <script> tag for it in index.html, after the other level files.
   Levels without stars/par have not been beaten yet: run  node tools/solve.js <level number> --write  to set them. */
StackSmash.world({
  name: ${JSON.stringify(name)}, sub: ${JSON.stringify(sub)},
  theme: '${th}', mapSky: ['${sky[0]}', '${sky[1]}'],
}, [
${levels.map(l => levelSource(l, '  ')).join('\n')}
]);
`;
}
function download(name, text) {
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], { type: 'text/javascript' })); a.download = name;
  document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 500);
}
async function copyText(text) {
  try { await navigator.clipboard.writeText(text); return true; }
  catch (e) { const t = document.createElement('textarea'); t.value = text; document.body.appendChild(t); t.select(); let ok = false; try { ok = document.execCommand('copy'); } catch (er) { /* no clipboard */ } t.remove(); return ok; }
}

/* ---------------- modal ---------------- */
function modal(title, bodyHtml, buttons) {
  $('#edModalTitle').textContent = title; $('#edModalBody').innerHTML = bodyHtml;
  const row = $('#edModalBtns'); row.textContent = '';
  for (const b of buttons) { const el = document.createElement('button'); el.className = 'btn ' + (b.cls || ''); el.textContent = b.label; el.onclick = () => { UI.SFX.click(); if (b.fn() !== false) closeModal(); }; row.appendChild(el); }
  $('#edModal').classList.add('on');
}
function closeModal() { $('#edModal').classList.remove('on'); }
let flashT = 0;
function flash(msg) {
  const el = $('#hint'); el.textContent = msg; el.style.zIndex = 40; el.classList.add('on');   // above the editor toolbars
  clearTimeout(flashT); flashT = setTimeout(() => { el.classList.remove('on'); el.style.zIndex = ''; }, 2600);
}

/* =====================================================================
   MY LEVELS screen
   ===================================================================== */
function openMyLevels() {
  UI.stopLevel(); G.custom = null; G.mode = 'idle'; history.replaceState(null, '', location.href.replace(/#.*$/, ''));
  loadMine(); UI.show('mylevels');
  const list = $('#myList'); list.textContent = '';
  if (!MY.length) list.innerHTML = '<div class="myempty">No levels yet. Make one: place blocks and bugs, pick the ammo, then beat it once to share it.</div>';
  for (const d of MY.slice().sort((a, b) => b.updated - a.updated)) {
    const st = UI.SAVE.stars['c-' + d.cid] || 0, card = document.createElement('div');
    card.className = 'mycard card';
    card.innerHTML = `<h3>${esc(d.name)}</h3>
      <div class="meta">${d.bugs.length} bug${d.bugs.length === 1 ? '' : 's'} · ${d.cubes.length} commit${d.cubes.length === 1 ? '' : 's'} · ${cleared(d) ? `<span class="badge ok">cleared</span> ${UI.starRow(st)}` : '<span class="badge">not cleared yet</span>'}</div>
      <div class="acts"><button class="btn mint" data-a="play">Play</button><button class="btn" data-a="edit">Edit</button><button class="btn sky" data-a="share">Share</button><button class="btn" data-a="export">Export</button><button class="btn" data-a="copy">Copy</button><button class="btn pink" data-a="del" aria-label="Delete">🗑</button></div>`;
    card.addEventListener('click', e => {
      const a = e.target.dataset && e.target.dataset.a; if (!a) return; UI.SFX.click();
      if (a === 'play') playMine(d.cid);
      else if (a === 'edit') openEditor(d.cid);
      else if (a === 'share') shareLevel(d);
      else if (a === 'export') exportLevels([d], d.name);
      else if (a === 'copy') { const c = sanitize(JSON.parse(JSON.stringify(d)), false); c.name = (d.name + ' (copy)').slice(0, 40); c.updated = Date.now(); MY.push(c); saveMine(); openMyLevels(); }
      else if (a === 'del' && confirm(`Delete "${d.name}"? This cannot be undone.`)) { MY = MY.filter(l => l !== d); saveMine(); openMyLevels(); }
    });
    list.appendChild(card);
  }
}
function newLevel() {
  const d = sanitize({ name: 'Untitled level', theme: 'meadow', width: 50, cubes: ['cubey', 'cubey', 'cubey'] }, false);
  // a little starter house so Test works straight away
  d.blocks.push({ m: 'wood', shape: 'box', x: 22.85, y: 0.7, w: 0.3, h: 1.4, a: 0 }, { m: 'wood', shape: 'box', x: 25.15, y: 0.7, w: 0.3, h: 1.4, a: 0 }, { m: 'wood', shape: 'box', x: 24, y: 1.55, w: 2.6, h: 0.3, a: 0 });
  d.bugs.push({ x: 24, y: BUGS.med.r + 0.01, k: 'med' });
  MY.push(d); saveMine(); openEditor(d.cid);
}
function playMine(cid) {
  const d = findMine(cid); if (!d) return;
  if (!d.bugs.length || !d.cubes.length) { flash('This level needs at least one bug and one commit'); return; }
  const level = playable(d);
  G.custom = { level, backLabel: 'My levels', back: openMyLevels, onEnd: (win, sim) => clearCheck(d, level, win, sim) };
  UI.showIntro(level, d.name, () => UI.play(0), openMyLevels, { label: 'Edit', fn: () => openEditor(cid) });
}
// the first time the author beats their level, their score sets the star targets (and proves it can be done)
function clearCheck(d, level, win, sim) {
  if (!win) return cleared(d) ? '' : 'Not cleared yet. Beat your own level once to set its star scores and unlock sharing.';
  if (cleared(d)) return '';
  const total = Math.round(sim.total);
  d.par = total; d.stars = [Math.round(total * 0.5 / 100) * 100, Math.round(total * 0.8 / 100) * 100]; d.updated = Date.now();
  level.stars = d.stars; level.par = total; saveMine();
  return `Clear check passed! Star scores are now ${UI.fmt(d.stars[0])} and ${UI.fmt(d.stars[1])}. You can share it.`;
}
async function shareLevel(d) {
  if (!cleared(d)) {
    modal('Beat it first', '<p>Before you share a level, beat it once yourself (press <b>▶ Test</b> in the editor, or Play here). That proves it can be done, and your score sets the star targets.</p>', [{ label: 'OK', cls: 'mint', fn: () => {} }]);
    return;
  }
  const url = shareUrl(await encode(d));
  modal('Share your level', `<p>Anyone who opens this link can play <b>${esc(d.name)}</b> and save a copy:</p><input type="text" id="edShareUrl" readonly value="${esc(url)}"><p class="hintx">The whole level is inside the link, nothing is uploaded.</p>`,
    [{ label: 'Close', fn: () => {} }, { label: 'Copy link', cls: 'mint', fn: () => { copyText(url).then(ok => flash(ok ? 'Link copied!' : 'Select the link and copy it')); } }]);
  setTimeout(() => { const i = $('#edShareUrl'); if (i) i.select(); }, 50);
}
function exportLevels(levels, name) {
  if (!levels.length) { flash('No levels to export yet'); return; }
  const fname = 'world-' + (name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'custom') + '.js';
  modal(levels.length === 1 ? 'Export as a level file' : 'Export all as a world',
    `<label for="edWorldName">World name</label><input type="text" id="edWorldName" maxlength="40" value="${esc(name)}">
     <p class="hintx">Save it as <b>js/levels/7-something.js</b> and add a <code>&lt;script&gt;</code> tag for it in index.html after the other level files. Or copy one level from the text below into an existing world file.</p>
     <textarea id="edSrc" readonly spellcheck="false"></textarea>`,
    [{ label: 'Close', fn: () => {} },
     { label: 'Copy', cls: 'sky', fn: () => { copyText($('#edSrc').value).then(ok => flash(ok ? 'Copied!' : 'Select the text and copy it')); return false; } },
     { label: 'Download .js', cls: 'mint', fn: () => { download(fname, $('#edSrc').value); return false; } }]);
  const upd = () => { $('#edSrc').value = worldSource(levels, $('#edWorldName').value || 'My World', 'Made in the level editor'); };
  $('#edWorldName').addEventListener('input', upd); upd();
}
function openLinkPrompt() {
  modal('Open a shared level', '<label for="edLinkIn">Paste a stack.smash level link</label><input type="text" id="edLinkIn" placeholder="https://…#lvl=…">',
    [{ label: 'Cancel', fn: () => {} }, { label: 'Open', cls: 'mint', fn: () => { const v = $('#edLinkIn').value; decode(v).then(openShared, () => flash('That link does not contain a level')); } }]);
  setTimeout(() => $('#edLinkIn').focus(), 50);
}
function openShared(d) {
  const level = playable(d); level.id = 's-' + d.cid;
  G.custom = { level, backLabel: 'Back', back: () => openShared(d), onEnd: null };
  UI.showIntro(level, d.name, () => UI.play(0), () => { history.replaceState(null, '', location.href.replace(/#.*$/, '')); G.custom = null; UI.show('title'); },
    { label: 'Save to my levels', fn: () => { loadMine(); const c = sanitize(JSON.parse(JSON.stringify(d)), false); Object.assign(c, { stars: d.stars, par: d.par, updated: Date.now() }); MY.push(c); saveMine(); flash('Saved to My levels'); openMyLevels(); } });
}

/* =====================================================================
   EDITOR
   ===================================================================== */
const E = { d: null, level: null, sel: null, tool: 'move', mat: 'wood', ghost: null, op: null, view: { x: 20, y: 5, z: 30 }, undo: [], redo: [], warn: new Set(), ptrs: new Map(), checkT: 0, saveT: 0 };
const B = (m, shape, x, yb, w, h) => ({ m, shape, x, y: yb + h / 2, w, h, a: 0 });
// the palette. make(mat, x, bottom) returns the pieces to add; kind decides how a piece snaps
const PIECES = {
  block: { label: 'Block', kind: 'block', mat: true, make: (m, x, yb) => [['blocks', B(m, 'box', x, yb, 0.8, 0.8)]] },
  big:   { label: 'Big', kind: 'block', mat: true, make: (m, x, yb) => [['blocks', B(m, 'box', x, yb, 1.2, 1.2)]] },
  plank: { label: 'Plank', kind: 'block', mat: true, make: (m, x, yb) => [['blocks', B(m, 'box', x, yb, 2.4, 0.3)]] },
  post:  { label: 'Post', kind: 'block', mat: true, make: (m, x, yb) => [['blocks', B(m, 'box', x, yb, 0.3, 1.2)]] },
  roof:  { label: 'Roof', kind: 'block', mat: true, make: (m, x, yb) => [['blocks', B(m, 'tri', x, yb, 2.0, 0.8)]] },
  ball:  { label: 'Boulder', kind: 'block', mat: true, make: (m, x, yb) => [['blocks', { m, shape: 'circle', x, y: yb + 0.5, r: 0.5 }]] },
  house: { label: 'House', kind: 'block', mat: true, make: (m, x, yb) => [['blocks', B(m, 'box', x - 1.05, yb, 0.3, 1.2)], ['blocks', B(m, 'box', x + 1.05, yb, 0.3, 1.2)], ['blocks', B(m, 'box', x, yb + 1.2, 2.4, 0.3)]] },
  tnt:   { label: 'TNT', kind: 'block', make: (m, x, yb) => [['blocks', B('tnt', 'box', x, yb, 0.7, 0.7)]] },
  bugS:  { label: 'Small', kind: 'block', make: (m, x, yb) => [['bugs', { x, y: yb + BUGS.small.r + 0.01, k: 'small' }]] },
  bugM:  { label: 'Bug', kind: 'block', make: (m, x, yb) => [['bugs', { x, y: yb + BUGS.med.r + 0.01, k: 'med' }]] },
  bugK:  { label: 'King', kind: 'block', make: (m, x, yb) => [['bugs', { x, y: yb + BUGS.king.r + 0.01, k: 'king' }]] },
  hill:  { label: 'Hill', kind: 'ground', make: (m, x) => [['statics', { shape: 'box', x, y: 1, w: 3, h: 2, kind: 'dirt' }]] },
  rampR: { label: 'Ramp ⟋', kind: 'ground', make: (m, x) => [['statics', { shape: 'rtri', x, y: 1, w: 4, h: 2, flip: true, kind: 'dirt' }]] },
  rampL: { label: 'Ramp ⟍', kind: 'ground', make: (m, x) => [['statics', { shape: 'rtri', x, y: 1, w: 4, h: 2, flip: false, kind: 'dirt' }]] },
  cloud: { label: 'Platform', kind: 'float', make: (m, x, yb) => [['statics', { shape: 'box', x, y: yb + 0.4, w: 4, h: 0.8, float: true, kind: 'cloud' }]] },
};
const pieceH = d => d.shape === 'circle' ? d.r * 2 : d.k ? BUGS[d.k].r * 2 : d.h;

/* ---------------- geometry ---------------- */
function aabb(t, d) {
  if (t === 'bugs') { const r = BUGS[d.k].r; return [d.x - r, d.y - r, d.x + r, d.y + r]; }
  if (d.shape === 'circle') return [d.x - d.r, d.y - d.r, d.x + d.r, d.y + d.r];
  const a = d.a || 0, c = Math.abs(Math.cos(a)), s = Math.abs(Math.sin(a)), hw = (d.w * c + d.h * s) / 2, hh = (d.w * s + d.h * c) / 2;
  return [d.x - hw, d.y - hh, d.x + hw, d.y + hh];
}
function each(fn) { for (const t of ['statics', 'blocks', 'bugs']) E.d[t].forEach((d, i) => fn(t, d, i)); }
// highest surface under [x0, x1] that is not above maxY (so you can still place things under a roof)
function supportTop(x0, x1, maxY, skip) {
  let best = 0;
  each((t, d) => {
    if (skip && skip.includes(d)) return;
    const [a0, b0, a1, b1] = aabb(t, d), o0 = Math.max(x0, a0), o1 = Math.min(x1, a1);
    if (o1 - o0 < 0.02) return;
    let top = b1;
    if (d.shape === 'rtri') top = d.flip ? d.h * (o1 - a0) / d.w : d.h * (a1 - o0) / d.w;
    if (top <= maxY + 0.01 && top > best) best = top;
  });
  return best;
}
// line up with neighbours: same centre, or same left / right edge
function snapX(x, hw, skip) {
  const tol = 10 / E.view.z; let bestD = tol, out = snap(x);
  each((t, d) => {
    if (skip && skip.includes(d)) return;
    const [a0, , a1] = aabb(t, d), cx = (a0 + a1) / 2;
    for (const [mine, theirs] of [[x, cx], [x - hw, a0], [x + hw, a1]]) { const dd = Math.abs(mine - theirs); if (dd < bestD) { bestD = dd; out = x + theirs - mine; } }
  });
  return out;
}
function hitTest(wx, wy) {
  const pad = 6 / E.view.z;
  for (const t of ['bugs', 'blocks', 'statics']) {
    const a = E.d[t];
    for (let i = a.length - 1; i >= 0; i--) {
      const d = a[i];
      if (t === 'bugs' || d.shape === 'circle') { const r = t === 'bugs' ? BUGS[d.k].r : d.r; if (Math.hypot(wx - d.x, wy - d.y) < r + pad) return { t, i }; continue; }
      const ca = Math.cos(-(d.a || 0)), sa = Math.sin(-(d.a || 0)), lx = (wx - d.x) * ca - (wy - d.y) * sa, ly = (wx - d.x) * sa + (wy - d.y) * ca;
      if (Math.abs(lx) < d.w / 2 + pad && Math.abs(ly) < d.h / 2 + pad) return { t, i };
    }
  }
  return null;
}
const selDef = () => E.sel && E.d[E.sel.t][E.sel.i];
const s2w = (sx, sy) => ({ x: (sx - UI.W() / 2) / E.view.z + E.view.x, y: (UI.H() / 2 - sy) / E.view.z + E.view.y });
const w2s = (x, y) => ({ x: (x - E.view.x) * E.view.z + UI.W() / 2, y: UI.H() / 2 - (y - E.view.y) * E.view.z });

/* ---------------- history + change tracking ---------------- */
const snapshot = () => JSON.stringify({ name: E.d.name, hint: E.d.hint, theme: E.d.theme, width: E.d.width, cubes: E.d.cubes, blocks: E.d.blocks, bugs: E.d.bugs, statics: E.d.statics });
function remember() { E.undo.push(snapshot()); if (E.undo.length > 80) E.undo.shift(); E.redo.length = 0; }
function restore(json) { Object.assign(E.d, JSON.parse(json)); E.sel = null; changed(true); }
function undo() { if (!E.undo.length) return; E.redo.push(snapshot()); restore(E.undo.pop()); }
function redo() { if (!E.redo.length) return; E.undo.push(snapshot()); restore(E.redo.pop()); }
// any change to the level means it has to be beaten again before it can be shared
function changed(structural) {
  const d = E.d;
  if (structural !== false && cleared(d)) { delete d.stars; delete d.par; delete UI.SAVE.stars['c-' + d.cid]; delete UI.SAVE.best['c-' + d.cid]; UI.saveGame(); }
  d.updated = Date.now(); E.level = playable(d);
  clearTimeout(E.saveT); E.saveT = setTimeout(saveMine, 300);
  clearTimeout(E.checkT); E.checkT = setTimeout(checkStability, 350);
  refreshAmmo(); refreshStatus(); placeSelBar();
}
// let the level settle like the game does and flag what moves or breaks before the first shot
function checkStability() {
  E.warn = new Set();
  if (E.d.blocks.length || E.d.bugs.length) {
    let sim; try { sim = new Sim(playable(E.d)); } catch (e) { return; }
    const ents = new Map(); for (const e of sim.blocks.concat(sim.bugs)) ents.set(e.def, e);
    for (const t of ['blocks', 'bugs']) E.d[t].forEach((d, i) => {
      const e = ents.get(d); if (!e || !e.alive) { E.warn.add(t + i); return; }
      const p = e.body.getPosition(); if (Math.hypot(p.x - d.x, p.y - d.y) > (t === 'bugs' ? 0.3 : 0.2)) E.warn.add(t + i);
    });
  }
  refreshStatus();
}
function refreshStatus() {
  const el = $('#edStatus'), d = E.d; if (!d) return;
  const n = E.warn.size;
  if (!d.bugs.length) { el.className = 'edstatus warn'; el.textContent = 'Add at least one bug'; }
  else if (!d.cubes.length) { el.className = 'edstatus warn'; el.textContent = 'Add some ammo at the bottom'; }
  else if (n) { el.className = 'edstatus warn'; el.textContent = `⚠ ${n} piece${n === 1 ? '' : 's'} (red) fall over or break before the first shot`; }
  else if (cleared(d)) { el.className = 'edstatus ok'; el.textContent = `✓ Cleared · ★★ ${UI.fmt(d.stars[0])} · ★★★ ${UI.fmt(d.stars[1])} · ready to share`; }
  else { el.className = 'edstatus'; el.textContent = 'Everything stands. Press ▶ Test and beat it to unlock sharing.'; }
}

/* ---------------- open / close ---------------- */
function openEditor(cid) {
  loadMine(); const d = findMine(cid); if (!d) { openMyLevels(); return; }
  UI.stopLevel(); G.custom = null; closeModal();
  const same = E.d && E.d.cid === cid;            // coming back from a test run: keep undo history and the camera
  if (!same) { E.undo = []; E.redo = []; E.tool = 'move'; }
  E.d = d; E.level = playable(d); E.sel = null; E.op = null; E.ghost = null; E.warn = new Set();
  UI.buildBg(E.level); G.level = null; G.mode = 'edit';
  $('#edName').value = d.name;
  UI.show('editor'); buildPalette(); refreshAmmo(); if (!same) fitView(); checkStability(); refreshStatus(); placeSelBar();
}
function fitView() {
  const W = UI.W(), H = UI.H(), left = W < 700 ? 130 : 156, bottom = 100, top = 110;
  let x1 = 30, y1 = 6;                                   // frame the sling and everything built so far
  each((t, d) => { const b = aabb(t, d); x1 = Math.max(x1, b[2] + 5); y1 = Math.max(y1, b[3] + 1); });
  const z = clamp(Math.min((W - left - 20) / (x1 + 4), (H - top - bottom) / (y1 + 1)), 8, 70);
  E.view.z = z; E.view.x = -3 + (W / 2 - left) / z; E.view.y = (H / 2 - bottom - 10) / z;
}
function zoomAt(f, sx, sy) {
  const before = s2w(sx, sy); E.view.z = clamp(E.view.z * f, 6, 120);
  const after = s2w(sx, sy); E.view.x += before.x - after.x; E.view.y += before.y - after.y; placeSelBar();
}

/* ---------------- palette + ammo ---------------- */
function fakeEnt(t, d, i) {
  const body = { getPosition: () => ({ x: d.x, y: d.y }), getAngle: () => d.a || 0 };
  if (t === 'bugs') return { def: d, body, r: BUGS[d.k].r, size: d.k, dmg: 0, T: 1, id: i + 1 };
  if (t === 'blocks') return { def: d, body, mat: d.m, dmg: 0, T: 1, id: i + 1 };
  return { def: d, body };
}
function drawPiece(c, t, d, i, time) {
  if (t === 'statics') UI.drawStatic(c, fakeEnt(t, d, i), E.level);
  else if (t === 'blocks') UI.drawBlock(c, fakeEnt(t, d, i));
  else UI.drawBug(c, fakeEnt(t, d, i), time);
}
// draw pieces into a small canvas by pointing the shared camera at them for a moment
function pieceIcon(key, px) {
  const cv = document.createElement('canvas'), dpr = Math.min(window.devicePixelRatio || 1, 2);
  cv.width = cv.height = Math.round(px * dpr); cv.style.width = cv.style.height = px + 'px';
  const c = cv.getContext('2d'); c.scale(dpr, dpr);
  const parts = PIECES[key].make(E.mat, 0, 0);
  let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; for (const [t, d] of parts) { const b = aabb(t, d); x0 = Math.min(x0, b[0]); y0 = Math.min(y0, b[1]); x1 = Math.max(x1, b[2]); y1 = Math.max(y1, b[3]); }
  if (PIECES[key].kind !== 'float') y0 = Math.min(y0, 0);
  const keep = { x: cam.x, y: cam.y, z: cam.z }, z = Math.min((px - 8) / (x1 - x0), (px - 8) / (y1 - y0 + (parts[0][0] === 'bugs' ? 0.6 : 0)), 40);
  cam.z = z; cam.x = (x0 + x1) / 2 - (px / 2 - UI.W() / 2) / z; cam.y = (y0 + y1) / 2 - (UI.H() / 2 - px / 2) / z;
  for (const [t, d] of parts) drawPiece(c, t, d, 0, 0);
  Object.assign(cam, keep);
  return cv;
}
function buildPalette() {
  const pal = $('#edPal'); pal.textContent = '';
  const btn = (cls, html, on, fn, title) => { const b = document.createElement('button'); b.className = cls + (on ? ' on' : ''); if (typeof html === 'string') b.innerHTML = html; else { const sp = document.createElement('span'); sp.textContent = html[1]; b.appendChild(html[0]); b.appendChild(sp); } b.title = title || ''; b.onclick = () => { UI.SFX.click(); fn(); }; pal.appendChild(b); return b; };
  const sec = txt => { const s = document.createElement('div'); s.className = 'sec'; s.textContent = txt; pal.appendChild(s); };
  btn('tool', '✋ Move', E.tool === 'move', () => setTool('move'), 'Select, drag and resize pieces (Esc)');
  sec('material');
  for (const m of ['wood', 'stone', 'glass']) btn('mat', m[0].toUpperCase() + m.slice(1), E.mat === m, () => { E.mat = m; const d = selDef(); if (d && d.m && d.m !== 'tnt') { remember(); d.m = m; changed(); } buildPalette(); });
  const group = (title, keys) => { sec(title); for (const k of keys) btn('', [pieceIcon(k, 36), PIECES[k].label], E.tool === k, () => setTool(k), 'Click in the level to place. Keeps placing until you pick Move or press Esc.'); };
  group('blocks', ['block', 'big', 'plank', 'post', 'roof', 'ball', 'house', 'tnt']);
  group('bugs', ['bugS', 'bugM', 'bugK']);
  group('ground', ['hill', 'rampR', 'rampL', 'cloud']);
}
function setTool(t) { E.tool = t; E.ghost = null; if (t !== 'move') E.sel = null; placeSelBar(); buildPalette(); }
function refreshAmmo() {
  const box = $('#edAmmo');
  UI.buildRoster(box, E.d.cubes, 38, false);
  $$('canvas', box).forEach((cv, i) => { cv.title = `${CUBES[E.d.cubes[i]].name}: click to remove`; cv.onclick = () => { remember(); E.d.cubes.splice(i, 1); UI.SFX.pop(); changed(); }; });
  const add = $('#edAdd');
  if (!add.childElementCount) for (const t of Object.keys(CUBES)) {
    const b = document.createElement('button'); b.appendChild(document.createTextNode('+')); b.appendChild(UI.makeIcon(t, 30)); b.title = `Add ${CUBES[t].name}: ${CUBES[t].tip}`;
    b.onclick = () => { if (E.d.cubes.length >= MAX_CUBES) { flash(`${MAX_CUBES} commits is the maximum`); return; } remember(); E.d.cubes.push(t); UI.SFX.click(); changed(); };
    add.appendChild(b);
  }
}

/* ---------------- placing + moving ---------------- */
// where a piece of this kind ends up when the pointer is at (wx, wy)
function settle(kind, parts, wx, wy, skip, keepX) {
  let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
  for (const [t, d] of parts) { const b = aabb(t, d); x0 = Math.min(x0, b[0]); x1 = Math.max(x1, b[2]); y0 = Math.min(y0, b[1]); y1 = Math.max(y1, b[3]); }
  const hw = (x1 - x0) / 2, h = y1 - y0, cx = (x0 + x1) / 2;
  const nx = keepX ? cx : snapX(wx, hw, skip);
  let dy = 0;
  if (kind === 'block') dy = supportTop(nx - hw, nx + hw, wy - h / 2 + 0.45, skip) - y0;
  else if (kind === 'float') dy = Math.max(0.3, snap(wy - h / 2)) - y0;
  const dx = nx - cx;
  for (const [, d] of parts) { d.x = r3(d.x + dx); if (kind !== 'ground') d.y = r3(d.y + dy); }
}
function ghostAt(wx, wy) {
  const P = PIECES[E.tool]; if (!P) { E.ghost = null; return; }
  const parts = P.make(E.mat, 0, 0); settle(P.kind, parts, wx, wy, null); E.ghost = parts;
}
function placeGhost() {
  if (!E.ghost) return;
  const total = E.d.blocks.length + E.d.bugs.length + E.d.statics.length;
  if (total + E.ghost.length > MAX_PIECES) { flash(`${MAX_PIECES} pieces is the maximum`); return; }
  remember();
  for (const [t, d] of E.ghost) E.d[t].push(d);
  UI.SFX.pop(); E.ghost = null; changed();
}
function kindOf(t, d) { return t === 'statics' ? (d.float ? 'float' : 'ground') : 'block'; }
function deleteSel() { const s = E.sel; if (!s) return; remember(); E.d[s.t].splice(s.i, 1); E.sel = null; UI.SFX.stretch(0); changed(); }
function duplicateSel() {
  const d = selDef(); if (!d) return; remember();
  const c = JSON.parse(JSON.stringify(d)), b = aabb(E.sel.t, d);
  E.d[E.sel.t].push(c); E.sel = { t: E.sel.t, i: E.d[E.sel.t].length - 1 };
  settle(kindOf(E.sel.t, c), [[E.sel.t, c]], d.x + (b[2] - b[0]) + 0.1, c.y + 3, [c]); changed();
}
function rotateSel(deg) { const d = selDef(); if (!d || E.sel.t !== 'blocks' || d.shape === 'circle') return; remember(); d.a = r3((d.a || 0) + deg * Math.PI / 180); if (Math.abs(d.a) < 1e-6) d.a = 0; reseat(); changed(); }
function flipSel() { const d = selDef(); if (!d || d.shape !== 'rtri') return; remember(); d.flip = !d.flip; changed(); }
function cycleSel() {
  const d = selDef(); if (!d) return; remember();
  if (E.sel.t === 'bugs') { const ks = ['small', 'med', 'king'], b = d.y - BUGS[d.k].r; d.k = ks[(ks.indexOf(d.k) + 1) % 3]; d.y = r3(b + BUGS[d.k].r + 0.01); }
  else if (d.m && d.m !== 'tnt') { const ms = ['wood', 'stone', 'glass']; d.m = ms[(ms.indexOf(d.m) + 1) % 3]; E.mat = d.m; buildPalette(); }
  changed();
}
// after resizing / rotating, drop the piece back onto whatever is under it
function reseat() { const d = selDef(); if (d) settle(kindOf(E.sel.t, d), [[E.sel.t, d]], d.x, d.y, [d], true); }
function resizeTo(wx, wy) {
  const d = selDef(), t = E.sel.t; if (!d || t === 'bugs') return;
  const bottom = d.shape === 'circle' ? d.y - d.r : d.y - d.h / 2, left = d.x - (d.shape === 'circle' ? d.r : d.w / 2);
  if (d.shape === 'circle') { d.r = r3(clamp(snap(Math.max(wx - left, wy - bottom) / 2), 0.2, 3)); d.x = r3(left + d.r); d.y = r3(bottom + d.r); return; }
  const maxW = t === 'statics' ? 30 : 14, maxH = t === 'statics' ? 20 : 14, minH = t === 'statics' ? 0.3 : 0.15;
  d.w = r3(clamp(snap(wx - left), 0.2, maxW)); d.h = r3(clamp(snap(wy - bottom), minH, maxH));
  d.x = r3(left + d.w / 2); d.y = r3(t === 'statics' && !d.float ? d.h / 2 : bottom + d.h / 2);
}

/* ---------------- floating toolbar for the selected piece ---------------- */
function placeSelBar() {
  const bar = $('#edSel'), d = E.d && selDef();
  if (!d || G.mode !== 'edit') { bar.classList.remove('on'); return; }
  const t = E.sel.t, b = aabb(t, d), p = w2s((b[0] + b[2]) / 2, b[3]);
  const btns = [];
  if (t === 'bugs') btns.push(['size', cycleSel, 'Small / bug / king']);
  if (d.m && d.m !== 'tnt') btns.push([d.m, cycleSel, 'Change material']);
  if (t === 'blocks' && d.shape !== 'circle') btns.push(['⟲', () => rotateSel(15), 'Rotate left (Q)'], ['⟳', () => rotateSel(-15), 'Rotate right (E)']);
  if (d.shape === 'rtri') btns.push(['flip', flipSel, 'Flip the ramp']);
  btns.push(['⧉', duplicateSel, 'Duplicate (Ctrl+D)'], ['🗑', deleteSel, 'Delete (Del)']);
  bar.textContent = '';
  for (const [label, fn, title] of btns) { const el = document.createElement('button'); el.textContent = label; el.title = title; el.onclick = () => { UI.SFX.click(); fn(); }; bar.appendChild(el); }
  bar.style.left = clamp(p.x, 120, UI.W() - 120) + 'px'; bar.style.top = clamp(p.y - 14, 120, UI.H() - 90) + 'px';
  bar.classList.add('on');
}
function handlePos() { const d = selDef(); if (!d || E.sel.t === 'bugs') return null; const b = aabb(E.sel.t, d); return w2s(b[2], b[3]); }

/* ---------------- drawing (called by the game's render loop while G.mode === 'edit') ---------------- */
function render(c) {
  if (!E.d) return;
  const W = UI.W(), H = UI.H(), t = performance.now() / 1000, L = E.level;
  cam.x = E.view.x; cam.y = E.view.y; cam.z = E.view.z;
  if (!UI.bgState() || UI.bgState().th !== UI.THEMES[L.theme]) UI.buildBg(L);
  UI.drawBackground(c, L); UI.drawGround(c, L);
  // ruler on the ground + the right edge of the level
  c.save(); c.fillStyle = 'rgba(255,255,255,0.85)'; c.font = '600 11px Fredoka, sans-serif'; c.textAlign = 'center';
  for (let x = 0; x <= L.width; x += 5) { const sx = UI.w2x(x), gy = UI.w2y(0); c.fillRect(sx - 1, gy + 4, 2, 8); c.fillText(x + ' m', sx, gy + 24); }
  const ex = UI.w2x(L.width); c.setLineDash([8, 8]); c.strokeStyle = 'rgba(42,20,80,0.45)'; c.lineWidth = 3; c.beginPath(); c.moveTo(ex, 0); c.lineTo(ex, H); c.stroke(); c.restore();
  E.d.statics.forEach((d, i) => drawPiece(c, 'statics', d, i, t));
  const sl = L.sling; UI.drawSlingBack(c, sl); UI.drawBands(c, sl, sl.x, sl.y);
  if (E.d.cubes[0]) { c.save(); c.translate(UI.w2x(sl.x), UI.w2y(sl.y)); c.scale(cam.z, -cam.z); UI.drawCubeShape(c, E.d.cubes[0], CUBES[E.d.cubes[0]].h, t, { look: { x: 0.8, y: 0.1 } }); c.restore(); }
  UI.drawSlingFront(c, sl);
  E.d.blocks.forEach((d, i) => drawPiece(c, 'blocks', d, i, t));
  E.d.bugs.forEach((d, i) => drawPiece(c, 'bugs', d, i, t));
  // problems, selection, ghost
  const outline = (tp, d, color, wdt) => { const b = aabb(tp, d), p0 = UI.w2x(b[0]) - 4, p1 = UI.w2y(b[3]) - 4; c.save(); c.setLineDash([6, 5]); c.lineWidth = wdt; c.strokeStyle = color; c.strokeRect(p0, p1, (b[2] - b[0]) * cam.z + 8, (b[3] - b[1]) * cam.z + 8); c.restore(); };
  for (const tp of ['blocks', 'bugs']) E.d[tp].forEach((d, i) => { if (E.warn.has(tp + i)) outline(tp, d, '#ff2d55', 3); });
  const sd = selDef();
  if (sd) {
    outline(E.sel.t, sd, '#ffffff', 3);
    const hp = handlePos(); if (hp) { c.beginPath(); c.arc(hp.x, hp.y, 9, 0, 6.3); c.fillStyle = '#ffd23f'; c.fill(); c.lineWidth = 3; c.strokeStyle = UI.INK; c.stroke(); }
  }
  if (E.ghost) { c.save(); c.globalAlpha = 0.6; for (const [tp, d] of E.ghost) drawPiece(c, tp, d, 0, t); c.restore(); }
}

/* ---------------- input ---------------- */
const pos = e => { const r = cvs.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; };
cvs.addEventListener('pointerdown', e => {
  if (G.mode !== 'edit') return;
  e.preventDefault(); try { cvs.setPointerCapture(e.pointerId); } catch (err) { /* ok */ }
  const p = pos(e); E.ptrs.set(e.pointerId, p);
  if (E.ptrs.size === 2) {                     // two fingers: pinch zoom + pan, cancel whatever one finger was doing
    const [a, b] = Array.from(E.ptrs.values()); E.op = { kind: 'pinch', dist: Math.hypot(a.x - b.x, a.y - b.y), mid: { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 } }; E.ghost = null; return;
  }
  const w = s2w(p.x, p.y);
  if (e.button === 1 || e.button === 2) { E.op = { kind: 'pan', last: p }; return; }
  if (E.tool !== 'move') { E.op = { kind: 'place' }; ghostAt(w.x, w.y); return; }
  const hp = handlePos();
  if (hp && Math.hypot(p.x - hp.x, p.y - hp.y) < 16) { remember(); E.op = { kind: 'resize' }; return; }
  const hit = hitTest(w.x, w.y);
  if (hit) { E.sel = hit; const d = selDef(); E.op = { kind: 'drag', dx: w.x - d.x, dy: w.y - d.y, moved: false, start: p }; placeSelBar(); return; }
  E.sel = null; placeSelBar(); E.op = { kind: 'pan', last: p };
});
cvs.addEventListener('pointermove', e => {
  if (G.mode !== 'edit') return;
  const p = pos(e); if (E.ptrs.has(e.pointerId)) E.ptrs.set(e.pointerId, p);
  const w = s2w(p.x, p.y), op = E.op;
  if (!op) { if (E.tool !== 'move' && e.pointerType === 'mouse') ghostAt(w.x, w.y); cvs.style.cursor = E.tool !== 'move' ? 'crosshair' : hitTest(w.x, w.y) ? 'grab' : 'default'; return; }
  if (op.kind === 'pinch' && E.ptrs.size >= 2) {
    const [a, b] = Array.from(E.ptrs.values()), dist = Math.hypot(a.x - b.x, a.y - b.y), mid = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
    zoomAt(dist / op.dist, mid.x, mid.y); E.view.x -= (mid.x - op.mid.x) / E.view.z; E.view.y += (mid.y - op.mid.y) / E.view.z; op.dist = dist; op.mid = mid; placeSelBar();
  } else if (op.kind === 'pan') { E.view.x -= (p.x - op.last.x) / E.view.z; E.view.y += (p.y - op.last.y) / E.view.z; op.last = p; placeSelBar(); }
  else if (op.kind === 'place') ghostAt(w.x, w.y);
  else if (op.kind === 'resize') { resizeTo(w.x, w.y); E.level = playable(E.d); placeSelBar(); }
  else if (op.kind === 'drag') {
    if (!op.moved && Math.hypot(p.x - op.start.x, p.y - op.start.y) < 5) return;
    if (!op.moved) { op.moved = true; remember(); }
    const d = selDef(); settle(kindOf(E.sel.t, d), [[E.sel.t, d]], w.x - op.dx, w.y - op.dy, [d]); placeSelBar();
  }
});
function endPointer(e, cancel) {
  if (G.mode !== 'edit') return;
  E.ptrs.delete(e.pointerId);
  const op = E.op; if (!op) return;
  if (op.kind === 'pinch') { if (E.ptrs.size === 0) E.op = null; return; }
  E.op = null;
  if (op.kind === 'place' && !cancel) placeGhost();
  else if (op.kind === 'drag' && op.moved) changed();
  else if (op.kind === 'resize') { reseat(); changed(); }
  if (e.pointerType !== 'mouse') E.ghost = null;
}
cvs.addEventListener('pointerup', e => endPointer(e, false));
cvs.addEventListener('pointercancel', e => endPointer(e, true));
cvs.addEventListener('pointerleave', e => { if (G.mode === 'edit' && !E.op) E.ghost = null; });
cvs.addEventListener('contextmenu', e => { if (G.mode === 'edit') e.preventDefault(); });
cvs.addEventListener('wheel', e => { if (G.mode !== 'edit') return; e.preventDefault(); const p = pos(e); zoomAt(Math.exp(-e.deltaY * 0.0015), p.x, p.y); }, { passive: false });
addEventListener('keydown', e => {
  if (G.mode !== 'edit' || $('#edModal').classList.contains('on') || /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName)) return;
  const k = e.key, ctrl = e.ctrlKey || e.metaKey, d = selDef();
  if (ctrl && k.toLowerCase() === 'z') { e.preventDefault(); e.shiftKey ? redo() : undo(); }
  else if (ctrl && k.toLowerCase() === 'y') { e.preventDefault(); redo(); }
  else if (ctrl && k.toLowerCase() === 'd') { e.preventDefault(); duplicateSel(); }
  else if (k === 'Delete' || k === 'Backspace') { e.preventDefault(); deleteSel(); }
  else if (k === 'Escape') { if (E.tool !== 'move') setTool('move'); else { E.sel = null; placeSelBar(); } }
  else if (k === 'q' || k === 'Q') rotateSel(15);
  else if (k === 'e' || k === 'E') rotateSel(-15);
  else if (d && k.startsWith('Arrow')) {
    e.preventDefault(); const s = e.shiftKey ? 0.5 : 0.1, kind = kindOf(E.sel.t, d);
    remember();
    if (k === 'ArrowLeft') d.x = r3(d.x - s); else if (k === 'ArrowRight') d.x = r3(d.x + s);
    else if (kind !== 'ground') d.y = r3(Math.max(pieceH(d) / 2, d.y + (k === 'ArrowUp' ? s : -s)));
    changed();
  }
});

/* ---------------- editor buttons ---------------- */
$('#edBack').onclick = () => { UI.SFX.click(); saveMine(); openMyLevels(); };
$('#edUndo').onclick = () => { UI.SFX.click(); undo(); };
$('#edRedo').onclick = () => { UI.SFX.click(); redo(); };
$('#edZoomIn').onclick = () => zoomAt(1.25, UI.W() / 2, UI.H() / 2);
$('#edZoomOut').onclick = () => zoomAt(0.8, UI.W() / 2, UI.H() / 2);
$('#edFit').onclick = () => { fitView(); placeSelBar(); };
$('#edName').addEventListener('input', () => { E.d.name = $('#edName').value.slice(0, 40) || 'Untitled level'; changed(false); });
$('#edName').addEventListener('keydown', e => { if (e.key === 'Enter') e.target.blur(); });
$('#edShare').onclick = () => { UI.SFX.click(); saveMine(); shareLevel(E.d); };
$('#edTest').onclick = () => {
  UI.SFX.click();
  if (!E.d.bugs.length) { flash('Add at least one bug first'); return; }
  if (!E.d.cubes.length) { flash('Add some ammo first (bottom bar)'); return; }
  saveMine();
  const d = E.d, level = playable(d), cid = d.cid;
  G.custom = { level, backLabel: 'Edit', back: () => openEditor(cid), onEnd: (win, sim) => clearCheck(d, level, win, sim) };
  UI.auInit(); UI.hideAll(); UI.startLevel(0);
};
$('#edSettings').onclick = () => {
  UI.SFX.click(); const d = E.d;
  modal('Level settings', `
    <label for="edHint">Hint (shown when the level starts)</label><input type="text" id="edHint" maxlength="120" value="${esc(d.hint)}">
    <label for="edTheme">World look</label><select id="edTheme">${Object.keys(UI.THEMES).map(k => `<option value="${k}"${k === d.theme ? ' selected' : ''}>${THEME_NAMES[k] || k}</option>`).join('')}</select>
    <label for="edWidth">Level length: <b id="edWidthV">${d.width}</b> m (the dashed line)</label><input type="range" id="edWidth" min="30" max="90" step="1" value="${d.width}">
    <p class="hintx">Shortcuts: drag empty space to pan, wheel or pinch to zoom, Del deletes, Q / E rotate, arrows nudge, Ctrl+Z undo, Ctrl+D duplicate.</p>`,
    [{ label: 'Delete level', cls: 'pink', fn: () => { if (!confirm(`Delete "${d.name}"?`)) return false; MY = MY.filter(l => l.cid !== d.cid); saveMine(); openMyLevels(); } },
     { label: 'Export', fn: () => { setTimeout(() => exportLevels([d], d.name), 0); } },
     { label: 'Done', cls: 'mint', fn: () => {} }]);
  $('#edHint').addEventListener('input', e => { d.hint = e.target.value.slice(0, 120); changed(false); });
  $('#edTheme').addEventListener('change', e => { remember(); d.theme = e.target.value; changed(false); UI.buildBg(E.level); buildPalette(); });
  $('#edWidth').addEventListener('input', e => { d.width = +e.target.value; $('#edWidthV').textContent = d.width; changed(); });
};
$('#edModal').addEventListener('click', e => { if (e.target.id === 'edModal') closeModal(); });

/* ---------------- my levels buttons + boot ---------------- */
$('#btnMyLevels').onclick = () => { UI.auInit(); UI.SFX.click(); openMyLevels(); };
$('#btnMyBack').onclick = () => { UI.SFX.click(); UI.show('title'); };
$('#btnNewLevel').onclick = () => { UI.SFX.click(); newLevel(); };
$('#btnOpenLink').onclick = () => { UI.SFX.click(); openLinkPrompt(); };
$('#btnExportAll').onclick = () => { UI.SFX.click(); loadMine(); exportLevels(MY, 'My World'); };
addEventListener('resize', () => { if (G.mode === 'edit') placeSelBar(); });
function openFromHash() {
  const m = /#lvl=([A-Za-z0-9_-]+)/.exec(location.hash); if (!m) return;
  decode(m[1]).then(openShared, () => flash('This link does not contain a valid level'));
}
addEventListener('hashchange', openFromHash);
loadMine(); openFromHash();

StackSmash.editor = { render, open: openEditor, openMyLevels, encode, decode, sanitize, worldSource, get state() { return E; }, get mine() { return MY; } };
})();
