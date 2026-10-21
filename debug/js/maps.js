/* de.bug maps. The field is 1100 x 700. A path is a list of control points (smoothed by the engine);
   water is a list of polygons where only water robots (and the Mer Bot) can stand. */
(function (root) {
"use strict";
const MAPS = [
  { id: 'board', name: 'Motherboard', diff: 'Beginner', theme: 'pcb',
    desc: 'A long, winding copper trace. Lots of room to build.',
    path: [[-30, 120], [220, 120], [260, 160], [260, 300], [300, 340], [520, 340], [560, 300], [560, 140], [600, 100], [840, 100], [880, 140], [880, 320], [840, 360], [700, 380], [660, 420], [660, 560], [700, 600], [1130, 600]],
    water: [[[60, 420], [200, 400], [300, 460], [300, 600], [180, 650], [60, 600]]] },
  { id: 'server', name: 'Server Room', diff: 'Intermediate', theme: 'server',
    desc: 'Cables snake between the racks. Fewer corners to camp.',
    path: [[550, -30], [550, 160], [500, 220], [200, 220], [150, 270], [150, 480], [200, 530], [480, 530], [530, 480], [530, 380], [580, 330], [900, 330], [950, 380], [950, 730]],
    water: [[[760, 470], [900, 450], [880, 640], [720, 650], [680, 560]]] },
  { id: 'lake', name: 'Kernel Lake', diff: 'Advanced', theme: 'lake',
    desc: 'A short loop around a lake. Boats are your friends here.',
    path: [[-30, 350], [160, 350], [220, 300], [260, 160], [360, 90], [740, 90], [840, 160], [880, 300], [840, 470], [740, 560], [480, 600], [340, 560], [300, 470], [380, 410], [560, 430], [1130, 430]],
    water: [[[360, 200], [560, 170], [740, 210], [780, 330], [700, 380], [520, 360], [400, 330], [340, 260]]] },
];
const DIFFS = {
  easy:   { name: 'Easy',   rounds: 40, lives: 200, cost: 0.85, cash: 650 },
  medium: { name: 'Medium', rounds: 60, lives: 150, cost: 1,    cash: 650 },
  hard:   { name: 'Hard',   rounds: 80, lives: 100, cost: 1.08, cash: 650 },
};
root.DBMaps = { MAPS, DIFFS, W: 1100, H: 700, PATH_W: 46 };
})(typeof window !== 'undefined' ? window : globalThis);
