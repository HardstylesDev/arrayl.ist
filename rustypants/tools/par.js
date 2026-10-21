/* rusty.pants par times: the route bot (tools/route.js) plays every level, and its time (plus a little) becomes the gold
   medal time. Silver and bronze are a bit slower (js/extras.js MEDALS). Writes the PAR block in js/levels.js.
   usage: node tools/par.js [level ids, comma separated]   (with ids, only those are re-timed; the rest are kept)
   Not deployed (deploy.sh excludes rustypants/tools). */
"use strict";
const fs = require('fs'), path = require('path');
const { playLevel } = require('./route.js');
const { LEVELS } = globalThis.RustyPants;
const file = path.join(__dirname, '../js/levels.js'), src = fs.readFileSync(file, 'utf8');
const m = src.match(/\/\* PAR:BEGIN \*\/\nconst PAR = (\{[^]*?\});\n/), par = m ? JSON.parse(m[1]) : {};
const ids = process.argv[2] ? process.argv[2].split(',') : null;
for (const lv of LEVELS) {
  if (lv.boss || (ids && !ids.includes(lv.id))) continue;
  const r = playLevel(lv);
  if (r.won) par[lv.id] = Math.ceil(r.time * 1.05);
  console.log(lv.id, r.won ? `par ${par[lv.id]} s (bot ${r.time.toFixed(1)} s)` : `not finished (waypoints ${r.reached}/${r.of}): ${par[lv.id] ? 'keeping ' + par[lv.id] : 'no par'}`);
}
// (read the file again now: this takes a long time, and it may have been edited meanwhile)
const now = fs.readFileSync(file, 'utf8'), m2 = now.match(/\/\* PAR:BEGIN \*\/\nconst PAR = (\{[^]*?\});\n/);
const block = `/* PAR:BEGIN */\nconst PAR = ${JSON.stringify(par)};\n`;
if (m2) fs.writeFileSync(file, now.replace(m2[0], block));
if (!m) console.log('no PAR block in js/levels.js');
