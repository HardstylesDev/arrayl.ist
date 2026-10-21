/* World 10: The Branches. Introduces Flame War, Code Freeze and /dev/null. See js/levels/README.md. */
StackSmash.world({
  name: "The Branches", sub: "Too many branches, nobody merges",
  theme: 'forest', mapSky: ['#ffd9a0', '#8fbf5a'],
}, [
  {
    name: 'Hot Take',
    hint: 'Flame War! Hit the wood and watch it burn.',
    cubes: ['flamey', 'flamey', 'cubey'], stars: [23100, 37000], par: 46270,
    build(b) {
      b.house(24, 0, { w: 2.6, h: 1.4 }); b.bug(24, 0, 'med'); b.house(24, 1.7, { w: 2.2, h: 1.2 }); b.bug(24, 1.7, 'small');
      b.house(28, 0, { w: 2.4, h: 1.3 }); b.bug(28, 0, 'med'); b.tower('wood', 30.5, 0, 3, 0.8, 0.8); b.bug(30.5, 2.4, 'small');
    },
  },
  {
    name: 'Cold Feet',
    hint: 'Code Freeze turns stone as brittle as glass. Freeze it, then smash it.',
    cubes: ['icey', 'cubey', 'icey', 'cubey', 'chonk'], stars: [17000, 27200], par: 34040,
    build(b) {
      b.box('stone', 25, 0, 0.7, 2.0); b.box('stone', 29, 0, 0.7, 2.0); b.beam('stone', 27, 2.0, 5, 0.5); b.bug(27, 0, 'king');
      b.house(33, 0, { post: 'stone', beam: 'stone', w: 2.4, h: 1.3 }); b.bug(33, 0, 'med');
    },
  },
  {
    name: 'Garbage Collector',
    hint: '/dev/null: tap to open a black hole, and everything nearby gets pulled in.',
    cubes: ['holey', 'holey', 'cubey', 'splitty'], stars: [22800, 36500], par: 45570,
    build(b) {
      b.bug(23.6, 0, 'small'); b.tower('glass', 25, 0, 2, 0.6, 0.8); b.bug(26.4, 0, 'small');
      b.house(28.6, 0, { post: 'glass', beam: 'wood', w: 2.2, h: 1.2 }); b.bug(28.6, 0, 'small');
      b.bug(30.8, 0, 'small'); b.tower('wood', 32, 0, 2, 0.6, 0.8); b.bug(33.4, 0, 'small');
    },
  },
  {
    name: 'Burn-Down Chart',
    hint: 'A wooden tower on a stone base. One spark is all it takes.',
    cubes: ['flamey', 'icey', 'cubey'], stars: [21700, 34700], par: 43340,
    build(b) {
      let y = b.box('stone', 27, 0, 3.2, 0.5); b.bug(27, y, 'med');
      y = b.house(27, y, { w: 2.8, h: 1.4 }); b.bug(27, y, 'small');
      y = b.house(27, y, { w: 2.4, h: 1.2 }); b.bug(27, y, 'small');
      b.tnt(30.2, 0); b.bug(31.4, 0, 'small');
    },
  },
  {
    name: 'Frozen Pipeline',
    hint: 'Stone pillars and a wooden bridge. Fire and ice both have a job here.',
    cubes: ['icey', 'flamey', 'cubey', 'holey', 'cubey'], stars: [21200, 34000], par: 42470,
    build(b) {
      b.tower('stone', 23, 0, 3, 0.8, 0.8); b.tower('stone', 27, 0, 3, 0.8, 0.8); b.beam('wood', 25, 2.4, 5.0); b.bug(25, 2.7, 'med'); b.bug(25, 0, 'med');
      b.tower('stone', 31, 0, 2, 0.8, 0.8); b.bug(31, 1.6, 'small');
    },
  },
  {
    name: 'The Monorepo',
    hint: 'Everything in one giant fortress. Burn it, freeze it, swallow it.',
    cubes: ['holey', 'flamey', 'icey', 'chonk', 'flamey'], stars: [24700, 39600], par: 49460,
    build(b) {
      b.box('wood', 25, 0, 0.6, 2.2); b.box('wood', 31, 0, 0.6, 2.2); b.beam('stone', 28, 2.2, 6.6, 0.5); b.bug(28, 0, 'king'); b.bug(26.4, 0, 'small');
      b.house(28, 2.7, { post: 'stone', beam: 'wood', w: 2.6, h: 1.3 }); b.bug(28, 2.7, 'med');
      b.tower('wood', 34, 0, 4, 0.8, 0.8); b.bug(34, 3.2, 'small'); b.tnt(22.5, 0);
    },
  },
]);
