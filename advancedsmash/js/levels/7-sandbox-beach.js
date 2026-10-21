/* World 7: Sandbox Beach. See js/levels/README.md for how levels are defined. */
StackSmash.world({
  name: "Sandbox Beach", sub: "It's only a test environment",
  theme: 'beach', mapSky: ['#bdf2ff', '#ffe6a6'],
}, [
  {
    name: 'Sandcastle',
    hint: 'Knock the top off the castle. Bugs love a beach holiday.',
    cubes: ['cubey', 'cubey', 'cubey', 'cubey', 'cubey'], stars: [20600, 32900], par: 41130,
    build(b) {
      b.pyramid('wood', 24, 0, 3, 0.9); b.bug(24, 2.7, 'med'); b.bug(20.5, 0, 'small');
      b.house(29, 0, { post: 'wood', beam: 'wood', w: 2.4, h: 1.3 }); b.bug(29, 0, 'med');
    },
  },
  {
    name: 'Tidal Wave',
    hint: 'That boulder is just waiting for a push.',
    cubes: ['cubey', 'zippy', 'cubey', 'cubey'], stars: [16000, 25700], par: 32090,
    build(b) {
      b.hill(20, 2.5, 3); b.ball('stone', 20.4, 2.5, 0.6); b.post('wood', 21.3, 2.5, 0.5, 0.2); b.slope(24, 2.5, 5, false);
      b.house(29.5, 0, { post: 'glass', beam: 'glass', w: 2.4, h: 1.3 }); b.bug(29.5, 0, 'med');
      b.bug(33, 0, 'small'); b.box('wood', 34, 0, 0.8, 0.8);
    },
  },
  {
    name: 'Beach Volleyball',
    hint: 'Two nets in the air. Fork your way through both.',
    cubes: ['splitty', 'zippy', 'cubey', 'splitty'], stars: [21200, 33900], par: 42330,
    build(b) {
      b.float(24, 3.5, 3, 0.5); b.house(24, 4.0, { post: 'glass', beam: 'glass', w: 2.2, h: 1.1 }); b.bug(24, 4.0, 'med');
      b.float(31, 5.0, 3, 0.5); b.house(31, 5.5, { post: 'wood', beam: 'wood', w: 2.2, h: 1.1 }); b.bug(31, 5.5, 'med');
      b.bug(27.5, 0, 'small'); b.box('wood', 28.7, 0, 0.8, 0.8);
    },
  },
  {
    name: 'Lifeguard Tower',
    hint: 'Three floors of lookouts. Take out the bottom one.',
    cubes: ['cubey', 'boomy', 'zippy', 'cubey'], stars: [23700, 38000], par: 47440,
    build(b) {
      let y = b.house(26, 0, { post: 'wood', beam: 'wood', w: 2.6, h: 1.6 }); b.bug(26, 0, 'med');
      b.bug(26, y, 'small'); y = b.house(26, y, { post: 'wood', beam: 'wood', w: 2.2, h: 1.4 });
      b.bug(26, y, 'small');
      b.tnt(30, 0); b.bug(31.2, 0, 'small');
    },
  },
  {
    name: 'Message in a Bottle',
    hint: 'Glass everywhere. Every shard is a chance.',
    cubes: ['splitty', 'cubey', 'splitty', 'zippy', 'cubey'], stars: [26200, 41900], par: 52340,
    build(b) {
      b.house(23, 0, { post: 'glass', beam: 'glass', w: 2.4, h: 1.3 }); b.bug(23, 0, 'small');
      b.pyramid('glass', 28, 0, 4, 0.8); b.bug(28, 3.2, 'med');
      b.house(33, 0, { post: 'stone', beam: 'glass', w: 2.4, h: 1.3 }); b.bug(33, 0, 'med'); b.bug(33, 1.6, 'small');
    },
  },
  {
    name: 'The Kraken',
    hint: 'Something big lives under that stone. Bring the heavy stuff.',
    cubes: ['chonk', 'boomy', 'cubey'], stars: [23600, 37700], par: 47170,
    build(b) {
      b.box('stone', 27, 0, 0.6, 2.2); b.box('stone', 31, 0, 0.6, 2.2); b.beam('stone', 29, 2.2, 5.0, 0.4); b.bug(29, 0, 'king');
      b.house(29, 2.6, { post: 'wood', beam: 'wood', w: 2.6, h: 1.3 }); b.bug(29, 2.6, 'med');
      b.tnt(25, 0); b.bug(23.5, 0, 'small'); b.tower('glass', 34, 0, 3, 0.8, 0.8); b.bug(34, 2.4, 'small');
    },
  },
]);
