/* World 6: Production Fire. See js/levels/README.md for how levels are defined. */
StackSmash.world({
  name: "Production Fire", sub: "This is fine",
  theme: 'lava', mapSky: ['#ffb07a', '#5a1a2a'],
}, [
  {
    name: 'Hotfix Friday',
    hint: 'One spark and the whole deploy goes up.',
    cubes: ['cubey', 'zippy', 'cubey', 'boomy'], stars: [26100, 41800], par: 52210,
    build(b) {
      b.house(22, 0, { post: 'wood', beam: 'wood', w: 2.8, h: 1.4 }); b.tnt(21.4, 0); b.bug(22.4, 0, 'small');
      b.house(27, 0, { post: 'stone', beam: 'wood', w: 2.8, h: 1.4 }); b.tnt(26.4, 0); b.bug(27.4, 0, 'med');
      b.house(32, 0, { post: 'stone', beam: 'stone', w: 2.8, h: 1.4 }); b.tnt(31.4, 0); b.bug(32.4, 0, 'med');
      b.tnt(27, 1.7, 0.8); b.bug(32, 1.7, 'small');
    },
  },
  {
    name: 'On-Call',
    hint: 'Bugs in the pits. Bombs away!',
    cubes: ['dropper', 'zippy', 'dropper', 'splitty', 'cubey'], stars: [25300, 40500], par: 50620,
    build(b) {
      b.hill(24, 3.0, 2.4); b.house(24, 3.0, { post: 'glass', beam: 'glass', w: 2.0, h: 1.2 }); b.bug(24, 3.0, 'med');
      b.hill(30, 4.5, 2.4); b.house(30, 4.5, { post: 'stone', beam: 'wood', w: 2.0, h: 1.2 }); b.bug(30, 4.5, 'med');
      b.hill(36, 6.0, 2.4); b.tower('wood', 36, 6.0, 2, 0.8, 0.8); b.bug(36, 7.6, 'small');
      b.bug(27, 0, 'small'); b.bug(33, 0, 'small');
    },
  },
  {
    name: 'Rollback Plan',
    hint: 'Solid concrete. Bring something heavy.',
    cubes: ['chonk', 'boomy', 'cubey', 'chonk'], stars: [24600, 39300], par: 49160,
    build(b) {
      b.box('stone', 25, 0, 0.7, 2.0); b.box('stone', 29, 0, 0.7, 2.0); b.beam('stone', 27, 2.0, 5.0, 0.5); b.bug(27, 0, 'king');
      b.box('stone', 26, 2.5, 0.6, 1.4); b.box('stone', 28, 2.5, 0.6, 1.4); b.beam('wood', 27, 3.9, 3.0, 0.3); b.bug(27, 2.5, 'small');
      b.house(34, 0, { post: 'stone', beam: 'stone', w: 2.4, h: 1.4 }); b.bug(34, 0, 'med'); b.tnt(36, 0);
    },
  },
  {
    name: 'Blast Radius',
    hint: 'Explosives everywhere. Pick the first domino.',
    cubes: ['boomy', 'cubey', 'zippy', 'boomy'], stars: [32500, 52100], par: 65080,
    width: 54,
    build(b) {
      for (const x of [23, 26, 29, 32]) b.box('stone', x, 0, 0.8, 2.0);
      b.beam('wood', 24.5, 2.0, 3.2, 0.3); b.beam('stone', 27.5, 2.0, 2.7, 0.3); b.beam('wood', 30.5, 2.0, 3.2, 0.3);
      b.tnt(24.5, 0); b.tnt(30.5, 0); b.bug(27.5, 0, 'small');
      b.bug(24.5, 2.3, 'med'); b.tnt(27.5, 2.3); b.bug(30.5, 2.3, 'med');
      b.house(38, 0, { post: 'stone', beam: 'stone', w: 2.8, h: 1.6 }); b.bug(38, 0, 'med'); b.tnt(38, 1.9);
    },
  },
  {
    name: 'Postmortem',
    hint: 'The root cause sits on top of the volcano. Cave the roof in.',
    cubes: ['boomy', 'zippy', 'splitty', 'chonk', 'dropper'], stars: [26600, 42500], par: 53180,
    width: 56,
    build(b) {
      b.slope(28, 3.0, 4, true); b.hill(31.5, 3.0, 3); b.slope(35, 3.0, 4, false);
      b.house(31.5, 3.0, { post: 'stone', beam: 'stone', w: 2.6, h: 1.9 }); b.bug(31.5, 3.0, 'king'); b.tnt(31.5, 5.2);
      b.house(22.5, 0, { post: 'glass', beam: 'glass', w: 2.2, h: 1.3 }); b.bug(22.5, 0, 'med');
      b.house(40.5, 0, { post: 'wood', beam: 'glass', w: 2.2, h: 1.3 }); b.bug(40.5, 0, 'med');
    },
  },
  {
    name: 'Root Cause',
    hint: 'Everything is on fire. Ship the fix!',
    cubes: ['zippy', 'boomy', 'splitty', 'chonk', 'dropper'], stars: [46800, 74900], par: 93590,
    width: 60,
    build(b) {
      const y = b.house(36, 0, { post: 'stone', beam: 'stone', w: 6.4, h: 2.2 }); b.bug(36, 0, 'king'); b.tnt(33.6, 0); b.tnt(38.4, 0);
      b.house(34.3, y, { post: 'glass', beam: 'wood', w: 2.8, h: 1.4 }); b.bug(34.3, y, 'med');
      const y2 = b.house(37.7, y, { post: 'glass', beam: 'wood', w: 2.8, h: 1.4 }); b.bug(37.7, y, 'med');
      const y3 = b.beam('stone', 36, y2, 6.2, 0.4);
      b.bug(36, b.pyramid('glass', 36, y3, 3, 0.8), 'small');
      b.tower('stone', 29, 0, 4, 0.9, 0.9); b.bug(29, 3.6, 'med');
      b.tower('stone', 43, 0, 4, 0.9, 0.9); b.bug(43, 3.6, 'med');
      b.float(36, 9.5, 4, 0.6); b.bug(35, 10.1, 'small'); b.bug(37, 10.1, 'small'); b.tnt(36, 10.1);
    },
  },
]);
