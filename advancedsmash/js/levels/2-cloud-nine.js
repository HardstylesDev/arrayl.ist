/* World 2: Cloud Nine. See js/levels/README.md for how levels are defined. */
StackSmash.world({
  name: "Cloud Nine", sub: "Somebody else's servers",
  theme: 'sky', mapSky: ['#c9c4ff', '#ffd9f7'],
}, [
  {
    name: 'Up in the Cloud',
    hint: 'Fork! Tap in mid-air to split into three.',
    cubes: ['splitty', 'splitty', 'cubey'], stars: [20400, 32700], par: 40850,
    build(b) {
      b.float(24, 4.6, 6.5, 0.8);
      b.house(24, 5.4, { w: 2.4, h: 1.2 }); b.bug(24, 5.4, 'med');
      b.bug(22, 5.4, 'small'); b.bug(26.3, 5.4, 'small');
      b.hill(31, 0.9, 3); b.bug(31, 0.9, 'small');
    },
  },
  {
    name: 'Dropdown Menu',
    hint: 'Three tiers, three bugs. Knock out the bottom first.',
    cubes: ['cubey', 'splitty', 'zippy', 'cubey'], stars: [19600, 31400], par: 39250,
    build(b) {
      let y = b.house(25, 0, { w: 3.6, h: 1.4 }); b.bug(25, 0, 'med');
      y = b.house(25, y, { post: 'glass', beam: 'glass', w: 3.0, h: 1.2 }); b.bug(25, 1.7, 'small');
      y = b.house(25, y, { w: 2.2, h: 1.0 }); b.bug(25, y, 'small');
    },
  },
  {
    name: 'TNT Tuesday',
    hint: 'Red crates go boom. Chain reactions are your friend.',
    cubes: ['cubey', 'cubey', 'zippy', 'cubey'], stars: [22600, 36100], par: 45160,
    build(b) {
      b.house(20, 0, { w: 2.8, h: 1.5 }); b.tnt(19.3, 0); b.bug(20.9, 0, 'med');
      b.tnt(27.5, 0); b.box('stone', 27.5, 0.7, 1.2, 1.2); b.beam('wood', 27.5, 1.9, 2.2); b.bug(27.5, 2.2, 'med');
      b.post('glass', 33.2, 0, 1.6); b.bug(34.2, 0, 'small'); b.post('glass', 35.2, 0, 1.6);
    },
  },
  {
    name: 'Latency',
    hint: 'Far away. Pull back all the way!',
    cubes: ['zippy', 'zippy', 'cubey', 'splitty'], stars: [16100, 25700], par: 32120,
    width: 58,
    build(b) {
      b.house(38, 0, { w: 3.0, h: 1.5 }); b.bug(38, 0, 'med');
      b.house(43, 0, { post: 'glass', beam: 'wood', w: 2.6, h: 1.4 }); b.bug(43, 0, 'med');
      b.bug(40.5, 1.8, 'small');
    },
  },
  {
    name: 'Pyramid Scheme',
    hint: 'Pull the bottom row out and watch it all come down.',
    cubes: ['cubey', 'zippy', 'splitty', 'cubey'], stars: [20700, 33200], par: 41460,
    build(b) {
      const rows = [['stone', 5], ['wood', 4], ['glass', 3], ['wood', 2], ['wood', 1]];
      let y = 0; for (const [m, n] of rows) { for (let i = 0; i < n; i++) b.box(m, 26 + (i - (n - 1) / 2) * 0.9, y, 0.9, 0.9); y += 0.9; }
      b.bug(26, y, 'med'); b.bug(21.8, 0, 'small'); b.bug(30.5, 0, 'small');
    },
  },
  {
    name: 'Server Room',
    hint: 'The big one. Find the weak point.',
    cubes: ['cubey', 'splitty', 'zippy', 'zippy', 'cubey'], stars: [21500, 34400], par: 42990,
    width: 56,
    build(b) {
      let y = b.house(31, 0, { post: 'stone', beam: 'stone', w: 4.6, h: 2.0 }); b.bug(31, 0, 'king'); b.tnt(29.2, 0);
      y = b.house(31, y, { post: 'glass', beam: 'wood', w: 3.8, h: 1.3 }); b.bug(31, 2.3, 'med');
      y = b.house(31, y, { w: 2.4, h: 1.0 }); b.bug(31, y, 'small');
      b.tower('wood', 24.5, 0, 3, 0.8, 0.8); b.bug(24.5, 2.4, 'small');
      b.tower('stone', 27.2, 0, 2, 1.2, 1.2); b.tower('stone', 35.6, 0, 2, 1.2, 1.2); b.bug(35.6, 2.4, 'small');
    },
  },
]);
