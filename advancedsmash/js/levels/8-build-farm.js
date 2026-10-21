/* World 8: The Build Farm. See js/levels/README.md for how levels are defined. */
StackSmash.world({
  name: "The Build Farm", sub: "Compiling, please wait",
  theme: 'factory', mapSky: ['#d6dbe6', '#7d8aa8'],
}, [
  {
    name: 'Hello, Make',
    hint: 'Steel and stone. The red box helps.',
    cubes: ['cubey', 'cubey', 'boomy'], stars: [16500, 26400], par: 32940,
    build(b) {
      b.house(23, 0, { post: 'stone', beam: 'stone', w: 2.4, h: 1.4 }); b.bug(23, 0, 'med'); b.tnt(25, 0);
      b.house(28, 0, { post: 'wood', beam: 'stone', w: 2.4, h: 1.4 }); b.bug(28, 0, 'med');
    },
  },
  {
    name: 'Assembly Line',
    hint: 'A neat row of stacks. Topple one into the next.',
    cubes: ['zippy', 'cubey', 'splitty', 'zippy'], stars: [18500, 29500], par: 36910,
    build(b) {
      [21, 24, 27, 30, 33].forEach((x, i) => b.tower(i % 2 ? 'stone' : 'wood', x, 0, 2, 0.8, 0.8));
      for (const x of [22.5, 25.5, 28.5, 31.5]) b.bug(x, 0, 'small');
    },
  },
  {
    name: 'Smokestack',
    hint: 'A tall chimney with a bug on top. Heavy shots knock it over.',
    cubes: ['cubey', 'chonk', 'zippy', 'cubey'], stars: [18800, 30000], par: 37510,
    build(b) {
      b.tower('stone', 27, 0, 5, 0.9, 0.9); b.bug(27, 4.5, 'med'); b.bug(24.5, 0, 'small');
      b.house(31, 0, { post: 'wood', beam: 'wood', w: 2.2, h: 1.2 }); b.bug(31, 0, 'small');
    },
  },
  {
    name: 'Dependency Hell',
    hint: 'Everything depends on everything. Light the fuse.',
    cubes: ['boomy', 'cubey', 'zippy'], stars: [29700, 47500], par: 59430,
    build(b) {
      b.tnt(22, 0); b.house(24, 0, { post: 'wood', beam: 'wood', w: 2.2, h: 1.3 }); b.bug(24, 0, 'small');
      b.tnt(26, 0); b.house(28, 0, { post: 'stone', beam: 'wood', w: 2.2, h: 1.3 }); b.bug(28, 0, 'med');
      b.tnt(30, 0); b.house(32, 0, { post: 'stone', beam: 'stone', w: 2.2, h: 1.3 }); b.bug(32, 0, 'med');
      b.tnt(28, 1.6, 0.7); b.bug(32, 1.6, 'small');
    },
  },
  {
    name: 'Pipeline',
    hint: 'Up on the platform. Rollbacks drop straight in.',
    cubes: ['dropper', 'cubey', 'dropper', 'zippy'], stars: [19400, 31000], par: 38750,
    build(b) {
      b.hill(29, 2.2, 6);
      b.house(27.6, 2.2, { post: 'stone', beam: 'wood', w: 2.2, h: 1.2 }); b.bug(27.6, 2.2, 'med');
      b.house(30.4, 2.2, { post: 'wood', beam: 'stone', w: 2.2, h: 1.2 }); b.bug(30.4, 2.2, 'med');
      b.bug(23.5, 0, 'small'); b.box('wood', 24.6, 0, 0.6, 0.6);
    },
  },
  {
    name: 'Release Build',
    hint: 'The final build. Reinforced, explosive and very, very smug.',
    cubes: ['chonk', 'boomy', 'cubey'], stars: [24800, 39600], par: 49500,
    build(b) {
      b.box('stone', 26, 0, 0.7, 2.4); b.box('stone', 30.5, 0, 0.7, 2.4); b.beam('stone', 28.25, 2.4, 5.6, 0.5); b.bug(28.25, 0, 'king');
      const y = b.house(28.25, 2.9, { post: 'stone', beam: 'stone', w: 2.6, h: 1.3 }); b.bug(28.25, 2.9, 'med'); b.tnt(28.25, y, 0.7);
      b.tnt(24, 0); b.tower('stone', 33, 0, 3, 0.8, 0.8); b.bug(33, 2.4, 'small'); b.bug(35, 0, 'med');
    },
  },
]);
