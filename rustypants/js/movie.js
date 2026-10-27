/* rusty.pants: Movie mode. The whole story, start to finish, as one film: every scene in the order it happens,
   with the shop scenes where you would be shopping (Penny's sales, Chrome's "management" while she is gone, Penny
   back), a night at the campsite, and a title card for each act and for the two set pieces that are levels (the
   escape from the Furnace, the last train). Skip goes on to the next scene; Stop ends the film.
   Every js/ file is a plain script sharing one top-level scope; index.html loads this one after js/saga3.js.

   Watching it changes nothing in your game: the scenes remember being seen (SAVE.seen), and the story's flags hang
   off that (who gives tips, who runs the shop, the escape and the train coming first), so while the film runs the
   scenes see a fresh SAVE.seen that fills up as the story goes, and anything saved meanwhile saves your real one. */
"use strict";

const MOVIE = { on: false, i: 0, real: null, card: null };
const mvStory = id => ({ k: 'story', id });
const mvPenny = (id, m) => ({ k: 'penny', id, m });
const mvChrome = m => ({ k: 'chrome', m });
const mvCard = (name, sub, kicker, theme) => ({ k: 'card', name, sub, kicker, theme });
const MOVIE_LIST = [
  mvCard('Just Scrap', 'Act one', 'RUSTY PANTS · THE MOVIE', 'meadow'),
  mvStory('intro'), mvStory('out1'),
  mvStory('ch2'), mvPenny('shopUp', { cat: 'up', key: 'spring' }), mvPenny('shopGun', { cat: 'gun', key: 'deagle' }),
  mvStory('cinder1'), mvStory('out2'),
  mvStory('ch3'), mvStory('camp1'), mvPenny('shopPants', { cat: 'pants', key: 'neon', from: 'copper' }), mvStory('out3'),
  mvStory('ch4'), mvStory('ending'), mvStory('sleep'),
  mvStory('ch5'), mvPenny('shopUp', { cat: 'up', key: 'wd40' }), mvStory('out5'),
  mvStory('ch6'), mvStory('penny1'), mvPenny('shopUp', { cat: 'up', key: 'grapple' }), mvStory('finale'),
  mvCard('Rusty Underneath', 'Act two', 'RUSTY PANTS · THE MOVIE', 'harbor'),
  mvStory('ch7'), mvChrome({ cat: 'up', key: 'dash' }), mvStory('out7'),
  mvStory('ch8'), mvStory('epilogue'),
  mvStory('ch9'), mvStory('penny2'), mvChrome({ cat: 'gun', key: 'revolver' }), mvStory('out9'),
  mvStory('ch10'), mvStory('lesson'), mvStory('out10'),
  mvStory('ch11'), mvChrome({ cat: 'pants', key: 'camo' }), mvStory('out11'),
  mvStory('ch12'), mvStory('out12'),
  mvCard('Out of the Furnace', 'Rusty climbs out of the Furnace, alone, with the lava rising behind him.', 'PLAYED AS A LEVEL', 'magma'),
  mvStory('act2end'),
  mvCard('Pants and All', 'Act three', 'RUSTY PANTS · THE MOVIE', 'temple'),
  mvStory('ch13'), mvStory('out13'),
  mvStory('ch14'), mvStory('out14'), mvPenny('shopGun', { cat: 'gun', key: 'repeater' }),
  mvStory('ch15'), mvStory('out15'), mvStory('sleep'),
  mvStory('ch16'), mvStory('out16'),
  mvStory('ch17'), mvStory('finale2'),
  mvCard('The Last Train', 'Gilt runs for it on his gold train. Rusty follows in a minecart, down the canyon rails.', 'PLAYED AS A LEVEL', 'nightdesert'),
  mvStory('trainEnd'),
  mvStory('ch18'), mvStory('finale3'), mvStory('ending3'),
];
// a title card: just the place, and the words
STORIES.movieCard = () => {
  const C = MOVIE.card || { name: '', sub: '', kicker: '', theme: 'meadow' };
  return { theme: C.theme, len: 4.6, noSeen: true, lines: [], title: [0.5, C.name, C.sub, C.kicker],
    over(t) { cineBlack(1 - t / 0.8); cineVignette(0.5); cineBlack(ramp(t, 3.8, 4.6, 99, 100)); },
    draw(t) { stageCam(ease(-200, 200, 0, 4.6, t), -160, 0.85); } };
};
// (while the film runs, a save writes your real progress, not the film's)
const _mvSave = saveGame;
saveGame = function () {
  if (!MOVIE.on) return _mvSave();
  const film = SAVE.seen; SAVE.seen = MOVIE.real; try { _mvSave(); } finally { SAVE.seen = film; }
};
function moviePlay() {
  if (!MOVIE.on) return;
  if (MOVIE.i >= MOVIE_LIST.length) return movieEnd();
  const it = MOVIE_LIST[MOVIE.i++], next = () => setTimeout(moviePlay, 0);
  movieLabel();
  if (it.k === 'story') { if (STORIES[it.id]) playStory(it.id, next); else next(); }
  else if (it.k === 'card') { MOVIE.card = it; playStory('movieCard', next); }
  else if (it.k === 'penny') { const m = Object.assign({ name: '', cost: 0 }, it.m); _sagaMarket(it.id, m, next); }
  else if (it.k === 'chrome') { MARKET = Object.assign({ name: '', cost: 0 }, it.m); try { playStory('chromeShop', next); } finally { MARKET = null; } }
}
function movieStart() {
  auInit(); SFX.click();
  MOVIE.on = true; MOVIE.i = 0; MOVIE.real = SAVE.seen; SAVE.seen = {};
  document.body.classList.add('movie');
  moviePlay();
}
function movieEnd(stopped) {
  if (!MOVIE.on) return;
  MOVIE.on = false; SAVE.seen = MOVIE.real; MOVIE.real = null; document.body.classList.remove('movie');
  saveGame();
  if (stopped && G.mode === 'story') { STORY.done = null; endStory(); }
  openTheater();
}
function movieLabel() { const b = $('#btnMovieStop'); if (b) b.textContent = `■ Stop movie  ${MOVIE.i} / ${MOVIE_LIST.length}`; }
// the buttons: "Movie mode" on the theater's header, "Stop" over the film
(() => {
  const head = $('#theater .mhead'); if (head) {
    const b = document.createElement('button'); b.className = 'btn mint'; b.id = 'btnMovie'; b.textContent = '🎬 Movie mode';
    b.title = 'The whole story, start to finish, every scene in order'; b.onclick = movieStart; head.appendChild(b);
  }
  const st = $('#story'); if (st) {
    const s = document.createElement('button'); s.className = 'btn'; s.id = 'btnMovieStop'; s.textContent = '■ Stop movie';
    s.onclick = e => { e.stopPropagation(); SFX.click(); movieEnd(true); }; st.appendChild(s);
  }
})();
