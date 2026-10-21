/* World 9: Zero Gravity. Low gravity: everything flies further and falls slower. See js/levels/README.md. */
StackSmash.world({
  name: "Zero Gravity", sub: "Garbage collection in orbit",
  theme: 'space', mapSky: ['#3c1d82', '#05030f'], gravity: 4.5,
}, [
  {
    name: 'Liftoff',
    hint: 'Low gravity! Your commits fly much further up here.',
    cubes: ['cubey', 'cubey', 'cubey', 'cubey'], stars: [17100, 27300], par: 34170, width: 55,
    build(b) {
      b.house(30, 0, { post: 'wood', beam: 'wood', w: 2.6, h: 1.4 }); b.bug(30, 0, 'med');
      b.float(36, 3.5, 3, 0.5); b.house(36, 4.0, { post: 'glass', beam: 'glass', w: 2.0, h: 1.0 }); b.bug(36, 4.0, 'small');
    },
  },
  {
    name: 'Orbital Debris',
    hint: 'Space junk at three altitudes. Fork it.',
    cubes: ['splitty', 'zippy', 'cubey', 'splitty'], stars: [19300, 30800], par: 38530, width: 58,
    build(b) {
      b.float(28, 2.5, 2.4, 0.5); b.bug(28, 3.0, 'small'); b.box('glass', 29, 3.0, 0.5, 0.9);
      b.float(33, 5, 2.4, 0.5); b.bug(33, 5.5, 'med'); b.box('wood', 34.1, 5.5, 0.5, 1.0);
      b.float(38, 7.5, 2.4, 0.5); b.bug(38, 8.0, 'small'); b.box('glass', 39, 8.0, 0.5, 0.9);
      b.bug(32, 0, 'small');
    },
  },
  {
    name: 'Space Station',
    hint: 'Three modules high. Things fall slowly, so be patient.',
    cubes: ['cubey', 'zippy', 'cubey', 'chonk'], stars: [19100, 30500], par: 38180, width: 58,
    build(b) {
      let y = b.house(34, 0, { post: 'stone', beam: 'stone', w: 3, h: 1.6 }); b.bug(34, 0, 'med');
      b.bug(34, y, 'small'); y = b.house(34, y, { post: 'glass', beam: 'glass', w: 2.4, h: 1.3 });
      b.bug(34, y, 'small'); y = b.house(34, y, { post: 'wood', beam: 'wood', w: 1.8, h: 1.1 });
      b.tri('wood', 34, y, 2, 0.7);
    },
  },
  {
    name: 'Moon Base',
    hint: 'A glass dome on a moon rock. Bring a crowbar.',
    cubes: ['splitty', 'cubey', 'boomy', 'cubey'], stars: [19900, 31800], par: 39730, width: 58,
    build(b) {
      b.hill(36, 2.0, 7); b.pyramid('glass', 34.5, 2.0, 3, 0.8); b.bug(34.5, 4.4, 'med');
      b.house(38, 2.0, { post: 'stone', beam: 'stone', w: 2.2, h: 1.3 }); b.bug(38, 2.0, 'med');
      b.bug(30, 0, 'small');
    },
  },
  {
    name: 'Black Hole',
    hint: 'A bomb floating in a cage. What could go wrong?',
    cubes: ['boomy', 'cubey', 'dropper', 'splitty'], stars: [26200, 41900], par: 52370, width: 58,
    build(b) {
      b.float(33, 3, 5, 0.5); b.house(33, 3.5, { post: 'stone', beam: 'stone', w: 3, h: 1.4 }); b.tnt(32.4, 3.5); b.bug(33.6, 3.5, 'med');
      b.house(28, 0, { post: 'glass', beam: 'glass', w: 2.4, h: 1.3 }); b.bug(28, 0, 'med');
      b.house(38, 0, { post: 'wood', beam: 'wood', w: 2.4, h: 1.3 }); b.bug(38, 0, 'med');
    },
  },
  {
    name: 'Mothership',
    hint: 'The king of the bugs, floating in its fortress. Everything you have.',
    cubes: ['chonk', 'boomy', 'splitty', 'chonk'], stars: [28200, 45100], par: 56330, width: 62,
    build(b) {
      b.float(36, 4, 6, 0.6); b.box('stone', 33.8, 4.6, 0.6, 2.2); b.box('stone', 38.2, 4.6, 0.6, 2.2); b.beam('stone', 36, 6.8, 5.2, 0.4); b.bug(36, 4.6, 'king');
      b.house(36, 7.2, { post: 'glass', beam: 'glass', w: 2.4, h: 1.2 }); b.bug(36, 7.2, 'small');
      b.house(29, 0, { post: 'stone', beam: 'wood', w: 2.4, h: 1.3 }); b.bug(29, 0, 'med'); b.tnt(42, 0); b.bug(43.5, 0, 'med');
    },
  },
]);
