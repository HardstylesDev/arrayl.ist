/* advanced.bug maps. The field is 1100 x 700. A path is a list of control points (smoothed by the engine);
   `paths` gives a map more than one track (bugs take turns). water: polygons where only water robots can stand.
   walls: [x0, y0, x1, y1] segments that block building and line of sight (lobs and fliers go over them).
   tunnels: { p: track, from, to } control-point ranges where bugs crawl underground, out of reach. */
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
  { id: 'firewall', name: 'Firewall', diff: 'Intermediate', theme: 'brick', isNew: true,
    desc: 'Brick firewalls split the board into rooms. Snipers can\'t see through them.',
    path: [[-30, 580], [200, 580], [240, 540], [240, 180], [280, 140], [480, 140], [520, 180], [520, 520], [560, 560], [800, 560], [840, 520], [840, 180], [880, 140], [1130, 140]],
    walls: [[380, 230, 380, 640], [680, 50, 680, 450], [970, 280, 970, 650], [70, 380, 170, 380]] },
  { id: 'lake', name: 'Kernel Lake', diff: 'Advanced', theme: 'lake',
    desc: 'A short loop around a lake. Boats are your friends here.',
    path: [[-30, 350], [160, 350], [220, 300], [260, 160], [360, 90], [740, 90], [840, 160], [880, 300], [840, 470], [740, 560], [480, 600], [340, 560], [300, 470], [380, 410], [560, 430], [1130, 430]],
    water: [[[360, 200], [560, 170], [740, 210], [780, 330], [700, 380], [520, 360], [400, 330], [340, 260]]] },
  { id: 'tunnels', name: 'Data Tunnels', diff: 'Advanced', theme: 'dark', isNew: true,
    desc: 'The track dives underground twice. Nothing can touch a bug in a tunnel.',
    path: [[-30, 350], [150, 350], [200, 300], [200, 120], [250, 70], [450, 70], [500, 120], [500, 250], [500, 450], [500, 580], [550, 630], [750, 630], [800, 580], [800, 420], [800, 260], [800, 120], [850, 70], [1000, 70], [1050, 120], [1050, 730]],
    tunnels: [{ from: 7, to: 8 }, { from: 13, to: 14 }],
    walls: [[650, 170, 650, 520], [330, 200, 330, 470]] },
  { id: 'dualcore', name: 'Dual Core', diff: 'Expert', theme: 'chip', isNew: true,
    desc: 'Two tracks, two exits, and $250 extra to start. Every round splits between them; they only run side by side in the middle.', bonus: 250,
    paths: [[[-30, 80], [140, 80], [190, 130], [190, 230], [240, 280], [380, 280], [430, 250], [430, 160], [480, 110], [620, 110], [670, 160], [670, 250], [720, 290], [880, 290], [930, 240], [930, 120], [980, 70], [1130, 70]],
            [[-30, 620], [140, 620], [190, 570], [190, 470], [240, 420], [380, 420], [430, 450], [430, 540], [480, 590], [620, 590], [670, 540], [670, 450], [720, 410], [880, 410], [930, 460], [930, 580], [980, 630], [1130, 630]]],
    walls: [[550, 220, 550, 300], [550, 400, 550, 480], [60, 300, 60, 400], [1040, 300, 1040, 400]] },
  { id: 'cooler', name: 'Cold Storage', diff: 'Expert', theme: 'ice', isNew: true,
    desc: 'A frozen vault: ice walls, a tunnel through the middle and a slushy pool.',
    path: [[1130, 100], [800, 100], [750, 150], [750, 300], [700, 350], [620, 350], [400, 350], [300, 350], [250, 400], [250, 560], [300, 610], [700, 610], [750, 560], [750, 480], [800, 430], [1000, 430], [1050, 480], [1050, 730]],
    tunnels: [{ from: 5, to: 6 }],
    water: [[[380, 440], [640, 450], [660, 540], [520, 565], [360, 530]]],
    walls: [[880, 190, 880, 360], [120, 150, 120, 450], [600, 160, 600, 290]] },
];
// every map lists its tracks in `paths`; `path` stays as the first one
for (const m of MAPS) { if (!m.paths) m.paths = [m.path]; m.path = m.paths[0]; }
const DIFFS = {
  easy:   { name: 'Easy',   rounds: 40, lives: 200, cost: 0.85, cash: 650 },
  medium: { name: 'Medium', rounds: 60, lives: 150, cost: 1,    cash: 650 },
  hard:   { name: 'Hard',   rounds: 80, lives: 100, cost: 1.08, cash: 650 },
};
root.DBMaps = { MAPS, DIFFS, W: 1100, H: 700, PATH_W: 46 };
})(typeof window !== 'undefined' ? window : globalThis);
