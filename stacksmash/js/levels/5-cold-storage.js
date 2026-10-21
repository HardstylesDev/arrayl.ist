/* World 5: Cold Storage. See js/levels/README.md for how levels are defined. */
StackSmash.world({
  name: "Cold Storage", sub: "Archived, frozen, forgotten",
  theme: 'ice', mapSky: ['#dff4ff', '#9fd3f5'],
}, [
  {
    name: 'Cache Miss',
    hint: 'Ice is just glass with attitude. It shatters.',
    cubes: ['cubey', 'splitty', 'cubey', 'zippy'], stars: [19800, 31700], par: 39590,
    build(b) {
      b.float(23, 3.8, 4.5, 0.6);
      b.house(23, 4.4, { post: 'glass', beam: 'glass', w: 2.4, h: 1.3 }); b.bug(23, 4.4, 'med');
      b.house(30, 0, { post: 'glass', beam: 'wood', w: 2.8, h: 1.5 }); b.bug(30, 0, 'med');
      b.tri('glass', 30, 1.8, 2.8, 0.8);
      b.bug(35, 0, 'small'); b.tower('glass', 36.2, 0, 2, 0.8, 0.8);
    },
  },
  {
    name: 'Slippery Slope',
    hint: 'Nudge the boulder. Gravity does the rest.',
    cubes: ['cubey', 'zippy', 'cubey', 'cubey'], stars: [16800, 26800], par: 33520,
    build(b) {
      b.hill(35, 3.0, 5); b.slope(30, 3.0, 5, true);
      b.ball('stone', 33.6, 3.0, 0.7); b.post('wood', 32.7, 3.0, 0.5, 0.2);
      b.house(24, 0, { post: 'glass', beam: 'glass', w: 2.6, h: 1.4 }); b.bug(24, 0, 'med');
      b.bug(36.4, 3.0, 'small'); b.box('glass', 37.3, 3.0, 0.5, 1.2);
    },
  },
  {
    name: 'Frozen Dependencies',
    hint: 'Pull one block and the whole tree comes down.',
    cubes: ['cubey', 'splitty', 'zippy', 'cubey', 'boomy'], stars: [22000, 35200], par: 44020,
    build(b) {
      const rows = [['glass', 5], ['glass', 4], ['stone', 3], ['glass', 2]];
      let y = 0; for (const [m, n] of rows) { for (let i = 0; i < n; i++) b.box(m, 27 + (i - (n - 1) / 2) * 0.9, y, 0.9, 0.9); y += 0.9; }
      b.bug(27, y, 'med'); b.bug(23, 0, 'small'); b.bug(31, 0, 'small');
      b.house(34, 0, { post: 'stone', beam: 'glass', w: 2.4, h: 1.4 }); b.bug(34, 0, 'med');
      b.tri('glass', 34, 1.7, 2.4, 0.9);
    },
  },
  {
    name: 'Cold Start',
    hint: 'The first request is always the slowest. Aim high!',
    cubes: ['zippy', 'cubey', 'zippy', 'splitty'], stars: [20300, 32500], par: 40600,
    width: 58,
    build(b) {
      b.house(30, 0, { post: 'glass', beam: 'glass', w: 2.4, h: 1.3 }); b.bug(30, 0, 'med'); b.tri('glass', 30, 1.6, 2.4, 0.9);
      b.hill(40, 4.0, 7);
      b.house(38.4, 4.0, { post: 'stone', beam: 'stone', w: 2.4, h: 1.4 }); b.bug(38.4, 4.0, 'med');
      b.tower('glass', 41.6, 4.0, 3, 0.8, 0.8); b.bug(41.6, 6.4, 'small');
    },
  },
  {
    name: 'Snapshot',
    hint: 'Something is hiding in the bunker. Rollbacks drop straight down.',
    cubes: ['dropper', 'splitty', 'boomy', 'dropper', 'cubey'], stars: [22100, 35400], par: 44240,
    build(b) {
      b.box('stone', 24, 0, 0.6, 1.6); b.box('stone', 28, 0, 0.6, 1.6); b.beam('stone', 26, 1.6, 4.8, 0.4); b.bug(26, 0, 'med');
      b.float(26, 3.4, 5, 0.6);
      b.house(26, 4.0, { post: 'glass', beam: 'wood', w: 2.6, h: 1.2 }); b.bug(26, 4.0, 'med');
      b.float(32, 6.2, 4, 0.6);
      b.house(32, 6.8, { post: 'wood', beam: 'wood', w: 2.2, h: 1.1 }); b.bug(32, 6.8, 'small');
    },
  },
  {
    name: 'Stack Overflow',
    hint: 'Way too deep. Topple it before it recurses.',
    cubes: ['zippy', 'splitty', 'boomy', 'chonk', 'dropper'], stars: [30800, 49300], par: 61640,
    width: 56,
    build(b) {
      let y = 0; for (const m of ['stone', 'glass', 'glass', 'wood', 'glass', 'glass', 'wood', 'glass', 'glass', 'wood']) y = b.box(m, 32, y, 1.8, 0.8);
      b.bug(32, y, 'king');
      b.house(26, 0, { post: 'glass', beam: 'glass', w: 2.6, h: 1.6 }); b.bug(26, 0, 'med');
      b.house(38, 0, { post: 'stone', beam: 'glass', w: 2.6, h: 1.6 }); b.bug(38, 0, 'med');
      b.hill(44, 2.4, 4); b.bug(44, 2.4, 'small'); b.box('glass', 45.4, 2.4, 0.5, 1.4);
    },
  },
]);
