/* World 1: Localhost Meadows. See js/levels/README.md for how levels are defined. */
StackSmash.world({
  name: "Localhost Meadows", sub: "Everything works on my machine",
  theme: 'meadow', mapSky: ['#bff0ff', '#9be07f'],
}, [
  {
    name: 'Hello, World',
    hint: 'Drag back, aim, and let go to push your commit! Squash every bug.',
    cubes: ['cubey', 'cubey', 'cubey'], stars: [14100, 22600], par: 28290,
    build(b) {
      b.house(22, 0, { w: 2.6, h: 1.5 }); b.bug(22, 0, 'med');
    },
  },
  {
    name: 'Wooden Framework',
    hint: 'Hit the supports and let the roof do the work.',
    cubes: ['cubey', 'cubey', 'cubey'], stars: [18100, 29000], par: 36200,
    build(b) {
      b.house(22, 0, { w: 2.6, h: 1.4 }); b.bug(22, 0, 'med');
      const top = b.house(22, 1.7, { w: 2.0, h: 1.2 }); b.bug(22, 1.7, 'small');
      b.bug(28, 0, 'small');
    },
  },
  {
    name: 'Glass Half Full',
    hint: 'Glass shatters easily. Wood does not. Choose wisely.',
    cubes: ['cubey', 'cubey', 'cubey', 'cubey'], stars: [16500, 26300], par: 32900,
    build(b) {
      b.house(21, 0, { post: 'glass', beam: 'glass', w: 2.4, h: 1.4 }); b.bug(21, 0, 'med');
      b.house(27, 0, { post: 'glass', beam: 'wood', w: 2.4, h: 1.4 }); b.bug(27, 0, 'med');
      b.beam('wood', 24, 1.7, 6.0);  b.bug(24, 2.0, 'small');
    },
  },
  {
    name: 'Off By One',
    hint: 'Hotfix! Tap the screen in mid-air for a speed boost.',
    cubes: ['cubey', 'zippy', 'zippy'], stars: [17400, 27800], par: 34700,
    build(b) {
      b.tower('stone', 21.6, 0, 1, 1.2, 1.2); b.bug(23.4, 0, 'small');
      let y = b.house(26, 0, { w: 2.4, h: 1.4 }); y = b.house(26, y, { w: 2.0, h: 1.2 }); y = b.house(26, y, { w: 1.6, h: 1.0 });
      b.bug(26, y, 'med');
    },
  },
  {
    name: 'Rolling Stones',
    hint: 'Gravity is on your side. Let the boulder do the heavy lifting.',
    cubes: ['cubey', 'cubey', 'cubey', 'cubey'], stars: [16000, 25600], par: 31980,
    build(b) {
      b.hill(17, 3.4, 4.5);
      b.ball('stone', 18.2, 3.4, 0.8); b.post('wood', 19.5, 3.4, 1.0);
      b.house(23.5, 0, { w: 2.8, h: 1.5 }); b.bug(23.5, 0, 'med');
      b.bug(29, 0, 'small'); b.box('wood', 28.2, 0, 0.8, 0.8);
    },
  },
  {
    name: 'Merge Conflict',
    hint: 'Three houses, three bugs, zero version control.',
    cubes: ['cubey', 'zippy', 'cubey', 'zippy'], stars: [15200, 24400], par: 30450,
    build(b) {
      b.house(19, 0, { post: 'wood', beam: 'wood', w: 2.2, h: 1.4 }); b.bug(19, 0, 'small');
      b.house(24, 0, { post: 'stone', beam: 'wood', w: 2.2, h: 1.4 }); b.bug(24, 0, 'med');
      b.house(29, 0, { post: 'glass', beam: 'glass', w: 2.2, h: 1.4 }); b.bug(29, 0, 'small');
      b.beam('wood', 24, 1.7, 12, 0.3); b.bug(20, 2.0, 'small'); b.bug(28.5, 2.0, 'small');
    },
  },
]);
