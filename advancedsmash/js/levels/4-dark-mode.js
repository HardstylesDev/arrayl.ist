/* World 4: Dark Mode. See js/levels/README.md for how levels are defined. */
StackSmash.world({
  name: "Dark Mode", sub: "It looks cooler in here",
  theme: 'night', mapSky: ['#2b1a6e', '#12072f'],
}, [
  {
    name: 'Dark Pattern',
    hint: 'Rollback! Tap above the pit to drop a bomb.',
    cubes: ['dropper', 'dropper', 'cubey', 'splitty'], stars: [19900, 31800], par: 39770,
    build(b) {
      b.hill(22.5, 3.2, 3); b.hill(28.1, 3.2, 3);
      b.bug(25.3, 0, 'med'); b.bug(26.4, 0, 'small'); b.bug(24.3, 0, 'small');
      b.tower('wood', 22.5, 3.2, 2, 0.8, 0.8); b.bug(22.5, 4.8, 'small'); b.tnt(28.1, 3.2); b.box('stone', 28.1, 3.9, 1.0, 1.0);
    },
  },
  {
    name: 'Null Pointer',
    hint: 'The king is high on his glass throne.',
    cubes: ['zippy', 'dropper', 'chonk', 'cubey'], stars: [22300, 35600], par: 44520,
    build(b) {
      b.tower('glass', 28, 0, 5, 0.8, 0.8); b.beam('wood', 28, 4.0, 3.2); b.bug(28, 4.3, 'king');
      b.house(22, 0, { post: 'stone', beam: 'stone', w: 2.2, h: 1.4 }); b.bug(22, 0, 'med');
      b.house(34, 0, { post: 'stone', beam: 'stone', w: 2.2, h: 1.4 }); b.bug(34, 0, 'med');
    },
  },
  {
    name: 'Race Condition',
    hint: 'Five bugs, scattered everywhere. Fast fingers!',
    cubes: ['splitty', 'splitty', 'boomy', 'zippy', 'dropper'], stars: [27100, 43400], par: 54280,
    width: 56,
    build(b) {
      b.house(18, 0, { w: 2.2, h: 1.3 }); b.bug(18, 0, 'small');
      b.tower('wood', 23, 0, 3, 0.8, 0.8); b.bug(23, 2.4, 'small');
      b.house(28, 0, { post: 'glass', beam: 'glass', w: 2.2, h: 1.3 }); b.bug(28, 0, 'med');
      b.hill(33.5, 2.2, 2.4); b.bug(33.5, 2.2, 'small');
      b.house(39, 0, { post: 'stone', beam: 'wood', w: 2.4, h: 1.4 }); b.bug(39, 0, 'med');
    },
  },
  {
    name: 'Deadlock',
    hint: 'Locked inside. Break the roof, or find the explosives.',
    cubes: ['boomy', 'chonk', 'boomy', 'dropper'], stars: [24100, 38600], par: 48210,
    build(b) {
      b.box('stone', 27, 0, 0.8, 2.4); b.box('stone', 30.8, 0, 0.8, 2.4); b.beam('stone', 28.9, 2.4, 4.4, 0.6);
      b.bug(28.4, 0, 'med'); b.bug(29.6, 0, 'small');
      b.box('wood', 22.6, 0, 1.0, 1.0); b.tnt(22.6, 1.0, 0.7); b.bug(24.2, 0, 'small');
      b.box('wood', 35.4, 0, 1.0, 1.0); b.tnt(35.4, 1.0, 0.7); b.bug(37.2, 0, 'small');
      b.tower('stone', 33.4, 0, 2, 0.9, 0.9);
    },
  },
  {
    name: 'Kernel Panic',
    hint: 'Tall, narrow, and extremely unstable.',
    cubes: ['zippy', 'splitty', 'boomy', 'chonk'], stars: [25000, 40000], par: 50050,
    build(b) {
      let y = 0; const mats = ['stone', 'wood', 'glass', 'wood', 'glass', 'wood', 'glass', 'wood'];
      for (const m of mats) y = b.box(m, 29, y, 1.6, 0.9); b.bug(29, y, 'king');
      b.bug(24, 0, 'med'); b.post('stone', 25.4, 0, 1.8, 0.5); b.bug(33.5, 0, 'med');
    },
  },
  {
    name: 'Production Deploy',
    hint: 'Final boss. Ship it!',
    cubes: ['cubey', 'zippy', 'splitty', 'boomy', 'dropper'], stars: [43700, 69900], par: 87340,
    width: 58,
    build(b) {
      let y = b.house(33, 0, { post: 'stone', beam: 'stone', w: 7.0, h: 2.2 }); b.bug(33, 0, 'king'); b.tnt(30.6, 0); b.tnt(35.4, 0);
      b.bug(31, 0, 'small');
      y = b.house(33, y, { post: 'glass', beam: 'glass', w: 5.0, h: 1.5 }); b.bug(31.5, 2.5, 'med'); b.bug(34.5, 2.5, 'med'); b.tnt(33, 2.5);
      y = b.house(33, y, { post: 'wood', beam: 'wood', w: 3.0, h: 1.2 }); b.bug(33, y - 1.5, 'small');
      b.tower('stone', 27, 0, 4, 0.9, 0.9); b.bug(27, 3.6, 'med'); b.tower('stone', 39, 0, 4, 0.9, 0.9); b.bug(39, 3.6, 'med');
      b.tower('stone', 24.4, 0, 2, 1.2, 1.2); b.tower('stone', 41.8, 0, 2, 1.2, 1.2); b.bug(44, 0, 'small'); b.bug(21.5, 0, 'small');
    },
  },
]);
