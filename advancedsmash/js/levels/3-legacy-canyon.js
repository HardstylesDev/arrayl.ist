/* World 3: Legacy Canyon. See js/levels/README.md for how levels are defined. */
StackSmash.world({
  name: "Legacy Canyon", sub: "Nobody dares touch this code",
  theme: 'canyon', mapSky: ['#ffd9a0', '#e0804f'],
}, [
  {
    name: 'Callback Hell',
    hint: 'Force Push blows up after impact. Or tap to detonate early!',
    cubes: ['boomy', 'cubey', 'boomy', 'cubey'], stars: [21100, 33700], par: 42160,
    build(b) {
      b.hill(20, 3.5, 4); b.hill(31, 3.5, 4);
      b.beam('stone', 25.5, 3.5, 7.2, 0.4); b.bug(24.2, 3.9, 'med'); b.bug(27, 3.9, 'med');
      b.bug(31, 3.5, 'small'); b.bug(25.5, 0, 'med'); b.tnt(23.6, 0, 0.8);
    },
  },
  {
    name: 'Spaghetti Code',
    hint: 'Everything is connected to everything.',
    cubes: ['cubey', 'zippy', 'boomy', 'splitty', 'cubey'], stars: [26400, 42200], par: 52760,
    build(b) {
      b.tower('wood', 21, 0, 4, 0.8, 0.8); b.tower('glass', 25.4, 0, 4, 0.8, 0.8); b.beam('wood', 23.2, 3.2, 4.8);
      b.tower('stone', 30, 0, 2, 1.0, 1.0); b.house(34, 0, { post: 'glass', beam: 'wood', w: 2.2, h: 1.3 });
      b.bug(23.2, 3.5, 'med'); b.bug(30, 2.0, 'small'); b.bug(34, 0, 'small'); b.bug(27.6, 0, 'small');
    },
  },
  {
    name: 'Dead Code',
    hint: 'node_modules is heavy. Tap to slam it straight down!',
    cubes: ['chonk', 'cubey', 'boomy'], stars: [22100, 35400], par: 44250,
    build(b) {
      b.house(28, 0, { post: 'stone', beam: 'stone', w: 4.6, h: 1.8 }); b.bug(28, 0, 'med');
      b.house(28, 2.1, { post: 'stone', beam: 'wood', w: 3.0, h: 1.2 }); b.bug(28, 2.1, 'med');
      b.tower('stone', 22.5, 0, 2, 1.0, 1.0); b.house(35.6, 0, { post: 'stone', beam: 'stone', w: 2.4, h: 1.4 }); b.bug(35.6, 0, 'med');
    },
  },
  {
    name: 'Deprecated',
    hint: 'Old towers, high up. Aim for the base.',
    cubes: ['zippy', 'boomy', 'chonk', 'splitty'], stars: [26800, 42900], par: 53590,
    width: 56,
    build(b) {
      b.hill(34, 3.2, 8);
      b.tower('stone', 31.5, 3.2, 4, 0.9, 0.9); b.bug(31.5, 6.8, 'med');
      b.tower('stone', 36.5, 3.2, 3, 0.9, 0.9); b.bug(36.5, 5.9, 'med');
      b.beam('glass', 34, 3.2, 2.2, 0.25); b.bug(34, 3.45, 'small'); b.bug(40.6, 0, 'med'); b.bug(42.2, 0, 'small');
    },
  },
  {
    name: 'Memory Leak',
    hint: 'Boulders on towers. Knock them down onto the bugs.',
    cubes: ['cubey', 'boomy', 'cubey', 'zippy'], stars: [22300, 35600], par: 44500,
    width: 52,
    build(b) {
      b.tower('wood', 20, 0, 4, 0.8, 0.8); b.beam('wood', 20, 3.2, 2.4, 0.25); b.post('wood', 19.05, 3.45, 0.5, 0.2); b.post('wood', 20.95, 3.45, 0.5, 0.2); b.ball('stone', 20, 3.45, 0.8);
      b.post('stone', 23.5, 0, 2.2, 0.5); b.bug(24.6, 0, 'med'); b.post('stone', 25.7, 0, 2.2, 0.5);
      b.tower('wood', 29, 0, 5, 0.8, 0.8); b.beam('wood', 29, 4.0, 2.4, 0.25); b.post('wood', 28.05, 4.25, 0.5, 0.2); b.post('wood', 29.95, 4.25, 0.5, 0.2); b.ball('stone', 29, 4.25, 0.8); b.bug(33, 0, 'med'); b.post('stone', 31.6, 0, 2.0, 0.5);
    },
  },
  {
    name: 'Legacy Boss',
    hint: 'A castle held together by comments.',
    cubes: ['chonk', 'boomy', 'zippy'], stars: [27700, 44300], par: 55350,
    width: 56,
    build(b) {
      b.house(32, 0, { post: 'stone', beam: 'stone', w: 6.0, h: 2.2 }); b.bug(32, 0, 'king'); b.tnt(29.4, 0); b.tnt(34.6, 0);
      b.tower('stone', 29.7, 2.5, 3, 0.9, 0.9); b.tower('stone', 34.3, 2.5, 3, 0.9, 0.9);
      b.beam('wood', 32, 2.5, 3.0); b.bug(32, 2.8, 'med'); b.bug(29.7, 5.2, 'small'); b.bug(34.3, 5.2, 'small');
    },
  },
]);
