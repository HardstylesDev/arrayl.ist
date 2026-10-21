/* rusty.pants developer mode: type DEVMODE in the cheat box (Settings) to turn it on.
   ` or F2 opens the dev panel: a live readout, god mode, flying, hitboxes, click-to-teleport, slow motion, jump to any
   level, boss controls, and a playtest notebook. N anywhere in a level writes a quick note, stamped with where you are,
   so it can be found again ("go there") and exported as a Markdown checklist. Everything here is opt-in: with dev mode
   off, none of it shows or does anything. */
'use strict';
CHEATS.dev = { code: 'DEVMODE', name: 'Developer Mode', tip: 'Dev tools: press ` or F2 in a level. N jots a playtest note.' };
const DEV = { open: false, fly: false, boxes: false, click: false, slow: false, freeze: false, t: 0, fps: 0, frames: 0, ft: 0 };
const DEV_KEY = 'arrayl.ist:rustypants:devnotes:v1';
// flying: the step runs as normal (foes, timers...) but you go where the controls point, through walls, no gravity,
// nothing hurts (up/jump goes up, down goes down; hold dash or Shift for speed)
{ const _step = Sim.prototype.step;
  Sim.prototype.step = function (inp, inp2) {
    if (!(DEV.fly && this === G.sim && devOn())) return _step.call(this, inp, inp2);
    const P = this.P, x = P.x, y = P.y, god = this.cheats.god; this.cheats.god = true; const r = _step.call(this, inp, inp2), i = inp || {}; this.cheats.god = god;
    const sp = devHeld.shift || i.dash ? 1900 : 850, ax = (i.right ? 1 : 0) - (i.left ? 1 : 0), ay = (i.down ? 1 : 0) - (i.up || i.jump ? 1 : 0);
    P.x = x + ax * sp * DT; P.y = y + ay * sp * DT; P.g = null; P.vx = ax * 200; P.vy = 0; P.rope = null; P.wall && (P.wall.t = 0);
    if (this.state === 'dead') { this.state = 'play'; P.hp = Math.max(1, P.hp); }
    return r;
  }; }
const devOn = () => !!(SAVE.cheats && SAVE.cheats.on && SAVE.cheats.on.dev);
const devNotes = () => { try { return JSON.parse(localStorage.getItem(DEV_KEY) || '[]') || []; } catch (e) { return []; } };
const devSaveNotes = n => { try { localStorage.setItem(DEV_KEY, JSON.stringify(n)); } catch (e) { /* full */ } };

/* ---------------- the panel ---------------- */
document.head.insertAdjacentHTML('beforeend', `<style>
#devp{position:fixed;top:8px;right:8px;bottom:8px;width:340px;z-index:9000;display:none;flex-direction:column;gap:8px;overflow:auto;padding:10px;border:3px solid #1c1226;border-radius:12px;background:rgba(18,14,30,.94);color:#e8f6ff;font:13px/1.35 ui-monospace,Consolas,monospace;box-shadow:0 6px 0 #1c1226}
#devp.on{display:flex}#devp h4{margin:4px 0 2px;font:400 15px 'Lilita One',sans-serif;color:#ffd23f;letter-spacing:.5px}
#devp .row{display:flex;flex-wrap:wrap;gap:5px}#devp button,#devp select{font:12px ui-monospace,Consolas,monospace;background:#2e2a44;color:#e8f6ff;border:2px solid #6a6488;border-radius:7px;padding:4px 7px;cursor:pointer}
#devp button.on{background:#49f0ff;color:#1c1226;border-color:#fff}#devp button:hover{border-color:#ffd23f}
#devp textarea{width:100%;min-height:60px;box-sizing:border-box;background:#0c0a16;color:#e8f6ff;border:2px solid #6a6488;border-radius:7px;padding:6px;font:13px ui-monospace,Consolas,monospace;resize:vertical}
#devread{white-space:pre;background:#0c0a16;border-radius:7px;padding:6px;color:#7affd0;font-size:12px}
#devnotes .n{border:2px solid #3a3456;border-radius:8px;padding:6px;margin:4px 0;background:#1c1830}#devnotes .n.done{opacity:.5}#devnotes .n b{color:#ffd23f}#devnotes .n small{color:#9a96b8;display:block}
#devnotes .n .row{margin-top:4px}#devtag{position:fixed;left:8px;bottom:40px;z-index:8999;font:12px ui-monospace,monospace;color:#7affd0;background:rgba(18,14,30,.8);padding:3px 7px;border-radius:6px;display:none;pointer-events:none}
#devbtns{position:fixed;left:10px;top:76px;z-index:8998;display:none;flex-direction:column;gap:8px}#devbtns.on{display:flex}
#devbtns button{width:46px;height:46px;border-radius:50%;border:3px solid #1c1226;background:#2e2a44;color:#fff;font-size:22px;box-shadow:0 3px 0 #1c1226;cursor:pointer;touch-action:manipulation}
@media (max-width:600px){#devp{left:6px;right:6px;width:auto;top:60px;bottom:6px}}
#devquick{position:fixed;left:50%;top:18%;transform:translateX(-50%);z-index:9100;width:min(520px,92vw);display:none;padding:12px;border:3px solid #1c1226;border-radius:12px;background:#fff4e2;box-shadow:0 6px 0 #1c1226;font:14px sans-serif;color:#1c1226}
#devquick.on{display:block}#devquick textarea{width:100%;min-height:80px;box-sizing:border-box;font:14px sans-serif;padding:6px;border:2px solid #1c1226;border-radius:8px}#devquick small{display:block;margin:4px 0;color:#5a5070}
</style>`);
document.body.insertAdjacentHTML('beforeend', `<div id="devbtns"><button id="devbOpen" aria-label="Dev tools">🛠</button><button id="devbNote" aria-label="Playtest note">📝</button></div><div id="devtag">DEV</div><div id="devquick"><b>📝 Playtest note</b><small id="devqctx"></small><textarea id="devqtext" placeholder="What happened? (Enter saves, Shift+Enter for a new line, Esc cancels)"></textarea>
<div class="row" style="display:flex;gap:6px;margin-top:6px"><select id="devqkind"><option>bug</option><option>visual</option><option>balance</option><option>idea</option><option>level</option><option>audio</option></select><button id="devqsave">Save note</button><button id="devqcancel">Cancel</button></div></div>
<div id="devp" aria-label="Developer tools"><h4>🛠 DEV TOOLS <small style="color:#9a96b8;font:11px monospace">(\` or F2 closes)</small></h4><div id="devread"></div>
<h4>Toggles</h4><div class="row"><button data-dt="god">God</button><button data-dt="fly">Fly (WASD)</button><button data-dt="boxes">Hitboxes</button><button data-dt="click">Click teleport</button><button data-dt="slow">Slow-mo</button><button data-dt="freeze">Freeze foes</button></div>
<h4>Actions</h4><div class="row"><button data-da="heal">Refill HP</button><button data-da="gears">+1000 ⚙</button><button data-da="open">Unlock all</button><button data-da="guns">All guns</button><button data-da="door">To the door</button><button data-da="cp">Next checkpoint</button><button data-da="win">Win level</button><button data-da="die">Die</button><button data-da="hub">Hub</button></div>
<h4>Boss</h4><div class="row"><button data-da="bwake">Wake</button><button data-da="bhalf">Half HP</button><button data-da="bone">1 HP</button><button data-da="bkill">Kill</button><button data-da="bopen">Open up</button></div>
<h4>Jump to a level</h4><div class="row"><select id="devlv" style="flex:1"></select><button data-da="go">Go</button></div>
<h4>Playtest notebook <small id="devncount" style="color:#9a96b8;font:11px monospace"></small></h4>
<div class="row"><button data-da="note">+ Note here (N)</button><button data-da="export">Copy as Markdown</button><button data-da="dl">Download .md</button><button data-da="cleardone">Clear done</button></div>
<div id="devnotes"></div></div>`);
const $d = s => document.querySelector(s);
{ const sel = $d('#devlv'); sel.insertAdjacentHTML('beforeend', `<option value="hub">Rusty Town (hub)</option>`); for (const lv of LEVELS) sel.insertAdjacentHTML('beforeend', `<option value="${lv.i}">${lv.boss ? 'BOSS' : (lv.zone + 1) + '-' + lv.n} · ${lv.name} (${lv.id})</option>`); }

function devToggle(on) { DEV.open = on === undefined ? !DEV.open : on; $d('#devp').classList.toggle('on', DEV.open); if (DEV.open) { devSync(); devList(); } }
function devSync() {
  for (const b of document.querySelectorAll('#devp [data-dt]')) { const k = b.dataset.dt; b.classList.toggle('on', k === 'god' ? !!(G.sim && G.sim.cheats.god) : !!DEV[k]); }
}
for (const b of document.querySelectorAll('#devp [data-dt]')) b.onclick = () => {
  const k = b.dataset.dt;
  if (k === 'god') { if (G.sim) G.sim.cheats.god = !G.sim.cheats.god; }
  else DEV[k] = !DEV[k];
  if (k === 'fly' && !DEV.fly && G.sim) G.sim.P.vy = 0;
  devSync();
};
function devAct(a) {
  const s = G.sim, P = s && s.P, B = s && s.boss;
  if (a === 'heal' && P) { P.hp = P.maxHp; syncHud(true); }
  else if (a === 'gears') { SAVE.gears += 1000; saveGame(); syncWallet && syncWallet(); }
  else if (a === 'open') { SAVE.cheats.on.open = true; saveGame(); if (G.hub) hubDoors(G.sim); }
  else if (a === 'guns') { for (const w of GUNS) SAVE.guns[w] = true; saveGame(); if (P) { for (const w of GUNS) P.has[w] = true; syncGunbar(true); } }
  else if (a === 'door' && s && s.L.door) { P.x = s.L.door.x - 60; P.y = s.L.door.y - 30; P.g = null; P.vx = P.vy = 0; }
  else if (a === 'cp' && s) { const cps = s.items.filter(i => i.k === 'cp').sort((p, q) => (p.rn || 0) - (q.rn || 0)), next = cps.find(c => !c.got && (c.x - P.x) * (c.x - P.x) + (c.y - P.y) * (c.y - P.y) > 1e4) || cps[0]; if (next) { P.x = next.x; P.y = next.y - 30; P.g = null; P.vx = P.vy = 0; } }
  else if (a === 'win' && s) s.state = 'won';
  else if (a === 'die' && s) { P.inv = 0; P.hp = 1; s.hurt(1, P.x, 'dev'); }
  else if (a === 'hub') startHub();
  else if (B && a === 'bwake') { B.awake = true; s.spawn = { x: B.ax0 + 40, y: B.ay }; }
  else if (B && a === 'bhalf') B.hp = Math.ceil(B.max / 2);
  else if (B && a === 'bone') B.hp = 1;
  else if (B && a === 'bkill') s.bossDamage(B, B.hp + 1, B.x, B.y);
  else if (B && a === 'bopen') { if (B.ai === 'drill') { B.st = 'vent'; B.tt = 6; } else if (B.ai === 'owl') { B.st = 'down'; B.y = B.ay - 70; B.tt = 6; } else if (B.ai === 'knight') { B.st = 'stuck'; B.tt = 6; } else if (B.ai === 'golem') { for (const h of B.hands) h.broke = true; B.st = 'open'; B.tt = 6; } else if (B.ai === 'idol') { B.st = 'open'; B.tt = 6; } else if (B.ai === 'bee') { B.st = 'stuck'; B.y = B.ay - 50; B.tt = 6; } else if (B.ai === 'angler') { B.st = 'dazzle'; B.tt = 6; } else if (B.ai === 'ghost') { B.lamps.forEach(l => { l.on = 8; }); } else if (B.ai === 'ring') { B.st = 'dunked'; B.y = B.ay - 70; B.tt = 6; } else if (B.ai === 'sheriff') { B.st = 'reel'; B.tt = 6; } else { B.open = true; } }
  else if (a === 'go') { const v = $d('#devlv').value; if (v === 'hub') startHub(); else startLevel(LEVELS[+v]); devToggle(false); }
  else if (a === 'note') devQuick();
  else if (a === 'export') devCopy();
  else if (a === 'dl') { const blob = new Blob([devMarkdown()], { type: 'text/markdown' }), u = URL.createObjectURL(blob), el = document.createElement('a'); el.href = u; el.download = `rustypants-playtest-${new Date().toISOString().slice(0, 10)}.md`; el.click(); setTimeout(() => URL.revokeObjectURL(u), 2000); }
  else if (a === 'cleardone') { devSaveNotes(devNotes().filter(n => !n.done)); devList(); }
}
for (const b of document.querySelectorAll('#devp [data-da]')) b.onclick = () => devAct(b.dataset.da);

/* ---------------- the playtest notebook ---------------- */
function devWhere() {
  const s = G.sim, lv = G.level;
  return { lv: G.hub ? 'hub' : lv && lv.id, name: G.hub ? 'Rusty Town' : lv && lv.name, i: lv && lv.i, x: s ? Math.round(s.P.x) : 0, y: s ? Math.round(s.P.y) : 0, t: s ? +s.stats.time.toFixed(1) : 0, boss: s && s.boss ? `${s.boss.name} ${s.boss.st} ${s.boss.hp}/${s.boss.max}` : '', at: new Date().toISOString() };
}
let devPaused = false;
function devQuick() {
  const w = devWhere(); DEV.pending = w;
  $d('#devqctx').textContent = `${w.name || 'menu'} (${w.lv || '-'}) at x ${w.x}, y ${w.y}, ${w.t} s in${w.boss ? ' · boss: ' + w.boss : ''}`;
  $d('#devquick').classList.add('on'); const ta = $d('#devqtext'); ta.value = ''; setTimeout(() => ta.focus(), 20);
  if (G.mode === 'play' && !G.paused) { G.paused = true; devPaused = true; }
}
function devQuickClose() { $d('#devquick').classList.remove('on'); if (devPaused) { G.paused = false; devPaused = false; } IN.clear && IN.clear(); }
function devQuickSave() {
  const txt = $d('#devqtext').value.trim(); if (!txt) return devQuickClose();
  const n = devNotes(); n.unshift(Object.assign({ id: Date.now(), kind: $d('#devqkind').value, text: txt, done: false }, DEV.pending || devWhere())); devSaveNotes(n);
  devQuickClose(); hint('📝 Note saved (' + n.length + ' in the notebook)', 1.6); if (DEV.open) devList();
}
$d('#devqsave').onclick = devQuickSave;
for (const [id, fn] of [['#devbOpen', () => devToggle()], ['#devbNote', () => devQuick()]]) { const b = $d(id); b.addEventListener('pointerdown', e => { e.stopPropagation(); e.preventDefault(); fn(); }); b.addEventListener('touchstart', e => e.stopPropagation(), { passive: true }); } $d('#devqcancel').onclick = devQuickClose;
$d('#devqtext').addEventListener('keydown', e => { e.stopPropagation(); if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); devQuickSave(); } if (e.key === 'Escape') { e.preventDefault(); devQuickClose(); } });
function devList() {
  const box = $d('#devnotes'), notes = devNotes(); box.textContent = ''; $d('#devncount').textContent = `(${notes.filter(n => !n.done).length} open / ${notes.length})`;
  for (const n of notes) {
    const el = document.createElement('div'); el.className = 'n' + (n.done ? ' done' : '');
    el.innerHTML = `<b>[${n.kind}]</b> ${n.text.replace(/[<&]/g, c => c === '<' ? '&lt;' : '&amp;').replace(/\n/g, '<br>')}<small>${n.name || '-'} (${n.lv || '-'}) · x ${n.x}, y ${n.y} · ${n.t}s · ${n.at.slice(0, 16).replace('T', ' ')}${n.boss ? ' · ' + n.boss : ''}</small><div class="row"><button data-k="done">${n.done ? 'Reopen' : '✓ Done'}</button><button data-k="go">Go there</button><button data-k="del">Delete</button></div>`;
    el.querySelector('[data-k=done]').onclick = () => { const all = devNotes(), m = all.find(q => q.id === n.id); if (m) m.done = !m.done; devSaveNotes(all); devList(); };
    el.querySelector('[data-k=del]').onclick = () => { devSaveNotes(devNotes().filter(q => q.id !== n.id)); devList(); };
    el.querySelector('[data-k=go]').onclick = () => { if (n.lv === 'hub') startHub(); else { const lv = LEVELS.find(l => l.id === n.lv); if (!lv) return; startLevel(lv); } const P = G.sim.P; P.x = n.x; P.y = n.y; P.g = null; P.vx = P.vy = 0; devToggle(false); };
    box.appendChild(el);
  }
}
function devMarkdown() {
  const notes = devNotes(), lines = [`# rusty.pants playtest notes (${new Date().toISOString().slice(0, 10)})`, ''];
  for (const n of notes.slice().reverse()) lines.push(`- [${n.done ? 'x' : ' '}] **${n.kind}** · ${n.name || '-'} (\`${n.lv || '-'}\`, x ${n.x}, y ${n.y}, ${n.t}s${n.boss ? ', ' + n.boss : ''}): ${n.text.replace(/\n/g, ' / ')}`);
  return lines.join('\n') + '\n';
}
function devCopy() { const md = devMarkdown(); try { navigator.clipboard.writeText(md).then(() => hint('Notebook copied as Markdown', 1.6), () => window.prompt('Copy:', md)); } catch (e) { window.prompt('Copy:', md); } }

/* ---------------- keys: grabbed before the game sees them ---------------- */
addEventListener('keydown', e => {
  if (!devOn()) return;
  const inPanel = e.target && e.target.closest && e.target.closest('#devp, #devquick');
  if (inPanel && e.target.tagName !== 'BUTTON') return;   // typing in the notebook
  if (e.key === '`' || e.key === 'F2') { e.preventDefault(); e.stopImmediatePropagation(); devToggle(); return; }
  if ((e.key === 'n' || e.key === 'N') && G.mode === 'play' && !$d('#devquick').classList.contains('on')) { e.preventDefault(); e.stopImmediatePropagation(); devQuick(); }
}, true);
// typing anywhere in the panel never reaches the game
for (const id of ['#devp', '#devquick']) for (const ev of ['keydown', 'keyup']) $d(id).addEventListener(ev, e => { if (e.target.tagName === 'TEXTAREA' || e.target.tagName === 'SELECT') e.stopPropagation(); });
// click-to-teleport: in a level, with the toggle on, a click on the game moves you there
addEventListener('mousedown', e => {
  if (!devOn() || !DEV.click || !G.sim || G.mode !== 'play' || e.target.tagName !== 'CANVAS') return;
  const r = e.target.getBoundingClientRect(), sx = (e.clientX - r.left) * W / r.width, sy = (e.clientY - r.top) * H / r.height;
  const P = G.sim.P; P.x = (sx - W / 2) / cam.z + cam.x; P.y = (sy - H / 2) / cam.z + cam.y; P.g = null; P.vx = P.vy = 0; e.stopImmediatePropagation(); e.preventDefault();
}, true);

/* ---------------- every frame: flying, slow-mo, frozen foes, the readout, hitboxes ---------------- */
const devHeld = {};
addEventListener('keydown', e => { devHeld[e.key.toLowerCase()] = true; }, true);
addEventListener('keyup', e => { devHeld[e.key.toLowerCase()] = false; }, true);
const _devRender = render;
render = function () {
  _devRender.apply(this, arguments);
  const on = devOn(); $d('#devtag').style.display = on && G.mode === 'play' ? 'block' : 'none'; $d('#devbtns').classList.toggle('on', on && G.mode === 'play');
  if (!on) { if (DEV.open) devToggle(false); return; }
  const now = performance.now(), dt = DEV.ft ? Math.min(0.05, (now - DEV.ft) / 1000) : 0; DEV.ft = now; DEV.frames++; DEV.t += dt; if (DEV.t >= 0.5) { DEV.fps = Math.round(DEV.frames / DEV.t); DEV.frames = 0; DEV.t = 0; }
  const s = G.sim; if (!s || G.mode !== 'play') return;
  const P = s.P;
  PR().speed = DEV.slow ? '0.35' : (PR().speed === '0.35' ? '1' : PR().speed);
  if (DEV.freeze) for (const f of s.foes) if (!f.boss) { f.cd = Math.max(f.cd || 0, 1); if (f.hx !== undefined) { f.x = f.x; } }
  if (DEV.open) {
    const B = s.boss;
    $d('#devread').textContent = `${G.hub ? 'hub' : G.level.id} · ${G.level.theme} · ${DEV.fps} fps\npos ${P.x | 0}, ${P.y | 0}  vel ${P.vx | 0}, ${P.vy | 0}\n${P.g ? 'ground' : 'air'} · ${P.mode || ''} · hp ${P.hp}/${P.maxHp} · gun ${P.gun || '-'}\nstate ${s.state} · t ${s.stats.time.toFixed(1)}s · hits ${s.stats.hits || 0}` + (B ? `\nboss ${B.name}: ${B.st} ${Math.round(B.hp * 10) / 10}/${B.max}${B.open ? ' OPEN' : ''}` : '');
  }
  if (DEV.boxes) {
    ctx.save(); ctx.translate(W / 2, H / 2); ctx.scale(cam.z, cam.z); ctx.translate(-cam.x, -cam.y); ctx.lineWidth = 2 / cam.z;
    const hb = s.hurtbox(); ctx.strokeStyle = '#49f0ff'; ctx.beginPath(); ctx.arc(hb.x, hb.y, hb.r, 0, TAU); ctx.stroke();
    for (const f of s.foes) { if (f.dead) continue; const ps = f.boss ? s.bossParts(f) : [{ x: f.x, y: f.y, r: f.r || 15, weak: true }];
      for (const p of ps) { ctx.strokeStyle = p.weak ? '#7aff8a' : '#ff5a4a'; ctx.setLineDash(p.surf ? [6, 4] : []); ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, TAU); ctx.stroke(); if (p.part) { ctx.fillStyle = ctx.strokeStyle; ctx.font = `${12 / cam.z}px monospace`; ctx.fillText(p.part, p.x + p.r + 3, p.y); } } }
    ctx.setLineDash([]); ctx.strokeStyle = 'rgba(255,210,63,.6)'; for (const z of s.L.zones) if (z.x0 !== undefined && z.y0 !== undefined && z.x1 > view.x0 && z.x0 < view.x1) ctx.strokeRect(z.x0, z.y0, z.x1 - z.x0, z.y1 - z.y0);
    ctx.restore();
  }
};
