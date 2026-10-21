/* craft.wars levels. Seven worlds (chapters) of five; the last level of each is a boss.
   Only ever add worlds at the end (saved stars are keyed by level number).
   Your craft takes up x 1.5 to 8.5, so build from x 14 or so. See js/core.js (class LB) for the helpers.
   World meta: intro / outro are cutscene ids (js/scenes.js), played the first time you start the world / beat its boss.
   Level extras: waves: [{ hp, say, foes: [[kind, x, opts]] }] drop in help when the boss falls to that much health;
   swell: how much bigger the waves are (everything bobs more). Boss foes take { name, hp, look, volley }. */
(function () {
"use strict";
const { world } = CraftWars;

world({ name: 'Coconut Cove', sub: 'Sandbars, palm trees and loose bolts', theme: 'tropic', intro: 'intro', outro: 'out1' }, [
  { name: 'Bolts Ahoy', par: 4, acc: 0.26,
    hint: 'Drag back from anywhere and let go to throw. Knock a bot into the sea and it is out, no matter how much health it has left!',
    build(b) { b.raft(24, 6); b.foe('grunt', 22.6); b.foe('grunt', 25.4); } },
  { name: 'Edge Lord', par: 3, acc: 0.24,
    hint: 'That bot is standing right on the edge. Even a rubber ball can tip it over.',
    build(b) { b.raft(25, 5.5); b.foe('grunt', 23.6); b.foe('grunt', 27.35); } },
  { name: 'Raft Hop', par: 6, acc: 0.22,
    build(b) { b.raft(19, 4); b.raft(29, 5.5); b.foe('grunt', 19); b.foe('grunt', 27.6); b.foe('grunt', 30.5); } },
  { name: 'Crate Cover', par: 5, acc: 0.22,
    hint: 'Bots huddled together? That is what grenades are for. Win levels to earn credits, then shop in the Workshop.',
    build(b) { b.raft(26, 9); b.crate(23.2, 0.45, 1.3); b.foe('grunt', 23.2); b.foe('grunt', 25.1); b.foe('bomber', 28.4); } },
  { name: 'Captain Corrode', par: 9, acc: 0.2,
    hint: 'Bosses are heavy, but their armour falls off as they get hurt. Chip it down, then shove it into the sea!',
    build(b) { b.barge(27, 11, 1.3); b.foe('grunt', 23.4); b.foe('boss', 28.4, { name: 'Captain Corrode', hp: 160, look: 'corrode' }); b.foe('grunt', 31.6); } },
]);

world({ name: 'Rust Canyon', sub: 'Cliffs, walls and snipers', theme: 'canyon', intro: 'ch2', outro: 'out2' }, [
  { name: 'High Ground', par: 5, acc: 0.18,
    hint: 'Spotters sit up high and aim well. Deal with them first.',
    build(b) { b.raft(19.5, 4.5); b.cliff(29, 5, 5); b.foe('grunt', 19.5); b.foe('sniper', 29.6); } },
  { name: 'The Wall', par: 7, acc: 0.18,
    hint: 'Lob it over the wall: aim high and give it some power.',
    build(b) { b.raft(25.5, 9); b.wall(21.6, 3.6, 0.9); b.foe('grunt', 24.2); b.foe('grunt', 26.6); b.foe('bomber', 28.8); } },
  { name: 'Ledges', par: 9, acc: 0.17,
    build(b) { b.raft(18.5, 4); b.cliff(25, 3, 3.2); b.cliff(31.5, 6.5, 4); b.foe('bomber', 18.5); b.foe('grunt', 25); b.foe('sniper', 31.5); } },
  { name: 'Fort Rivet', par: 7, acc: 0.17,
    build(b) { b.cliff(28, 2, 11); b.wall(23.2, 4.2, 0.9, 0); b.cliff(31.6, 5.5, 2.6); b.foe('grunt', 25.2); b.foe('bomber', 27.4); b.foe('sniper', 31.6); } },
  { name: 'Rustbeard', par: 15, acc: 0.18,
    hint: 'Rustbeard fires missiles. Spread the hurt around your crew, and keep an eye on the health bars.',
    build(b) { b.raft(20.5, 3.6); b.cliff(29.5, 3, 9); b.cliff(25.8, 5.6, 1.4); b.foe('grunt', 20.5); b.foe('sniper', 25.8); b.foe('boss', 30, { name: 'Rustbeard', hp: 145, look: 'rustbeard' }); b.foe('grunt', 32.8); } },
]);

world({ name: 'Splash Park', sub: 'Slides, jet skis and one very large hippo', theme: 'park', intro: 'ch3', outro: 'out3' }, [
  { name: 'Hippo-tron', par: 5, acc: 0.15,
    hint: 'Hippo-tron is in the way, and it is bouncy. Arc over it, or bank a shot off its head.',
    build(b) { b.hippo(16.5, 1.8); b.raft(25, 6); b.foe('grunt', 23.6); b.foe('grunt', 26.4); } },
  { name: 'Jet Ski Joyride', par: 9, acc: 0.15,
    hint: 'Jet skis do not sit still. Time your throw.',
    build(b) { b.jet(23.5, 3, 0.55); b.raft(31, 4.5); b.foe('grunt', 23.5); b.foe('grunt', 31); } },
  { name: 'Slide Tower', par: 10, acc: 0.14,
    build(b) { b.raft(21.5, 4); b.tower(28, 5, 3, 1); b.jet(32.6, 1.4, 0.7); b.foe('bomber', 21.5); b.foe('sniper', 28); b.foe('grunt', 32.6); } },
  { name: 'Duck Defense', par: 9, acc: 0.14,
    hint: 'Rubber ducks bounce shots right back. Go over them.',
    build(b) { b.duck(18.8); b.duck(20.8, 1); b.raft(27, 8); b.buoy(33.6); b.foe('grunt', 24.4); b.foe('grunt', 26.8); b.foe('bomber', 29.4); } },
  { name: 'Commodore Splash', par: 16, acc: 0.17,
    build(b) { b.hippo(17, 2); b.jet(23.5, 2.2, 0.6); b.tower(29.5, 4.4, 4, -1); b.raft(34, 3.4); b.foe('grunt', 23.5); b.foe('boss', 29.5, { name: 'Commodore Splash', hp: 130, look: 'splash' }); b.foe('bomber', 34); } },
]);

world({ name: 'Neon Harbor', sub: 'Night shift at the docks. Bring rockets.', theme: 'night', intro: 'ch4', outro: 'ending' }, [
  { name: 'Night Shift', par: 10, acc: 0.13,
    hint: 'Tin Tanks shrug off small stuff. A rocket shoves even them around.',
    build(b) { b.raft(21.5, 4.5); b.raft(27, 3); b.cliff(31.5, 4, 3.4); b.foe('heavy', 21.5); b.foe('grunt', 27); b.foe('sniper', 31.5); } },
  { name: 'Container Yard', par: 11, acc: 0.12,
    build(b) { b.barge(27, 12, 1.3); b.crate(23.6, 1.3, 1.4); b.crate(23.6, 2.7, 1.4); b.foe('sniper', 23.6); b.foe('grunt', 26); b.foe('heavy', 28.6); b.foe('bomber', 31.4); } },
  { name: 'Lighthouse', par: 12, acc: 0.12,
    build(b) { b.raft(22, 4); b.wall(25.6, 3, 0.9); b.raft(29, 4); b.cliff(33, 7, 3); b.foe('heavy', 22); b.foe('bomber', 29); b.foe('sniper', 33); } },
  { name: 'The Gauntlet', par: 18, acc: 0.15,
    build(b) { b.hippo(15.5, 1.5); b.jet(21.5, 2, 0.7); b.tower(27, 4.5, 3); b.barge(33, 4.6, 1.2); b.foe('grunt', 21.5); b.foe('sniper', 27); b.foe('heavy', 33); } },
  // the Admiral on his bridge, on stilts behind his battleship: open sea at his back
  { name: 'Admiral Overclock', par: 13, acc: 0.12,
    hint: 'The Admiral fires two missiles a turn! Hurt him and his armour falls off. Then knock him off the back of his bridge.',
    build(b) { b.barge(24.6, 8, 1.6); b.wall(27.7, 3.3, 0.9, 1.6); b.tower(31.6, 4.6, 2.8); b.foe('heavy', 22.2); b.foe('bomber', 25.4); b.foe('boss', 31.6, { name: 'Admiral Overclock', hp: 160, volley: 2 }); },
    waves: [{ hp: 0.5, say: 'All hands! Protect the Admiral!', foes: [['grunt', 23.8], ['sniper', 21.2]] }] },
]);

world({ name: 'Frostbite Fjord', sub: 'Ice floes, slippery bots and a very cold captain', theme: 'ice', intro: 'ch5', outro: 'out5' }, [
  { name: 'Thin Ice', par: 4, acc: 0.13,
    hint: 'Ice is slippery! A shove that would barely move a bot on wood sends it sliding right off the edge.',
    build(b) { b.floe(22, 5.2); b.foe('grunt', 20.6); b.foe('grunt', 23.2); } },
  { name: 'Cannon Cove', par: 9, acc: 0.13,
    hint: 'Cannoneers do little damage, but their cannonballs shove hard. Keep your crew away from the edges, or take them out first.',
    build(b) { b.floe(20.5, 4.2); b.raft(28, 5.5); b.foe('gunner', 20.5); b.foe('grunt', 26.6); b.foe('bomber', 29.4); } },
  { name: 'Iceberg Lookout', par: 6, acc: 0.12,
    build(b) { b.floe(19.5, 3.6); b.berg(26.5, 3.4, 3.6); b.berg(32, 6, 3.2); b.foe('grunt', 19.5); b.foe('gunner', 26.5); b.foe('sniper', 32); } },
  { name: 'Penguin Parade', par: 8, acc: 0.12,
    hint: 'Three in a row on slippery ice. A cluster bomb or a remote charge would make quite a mess.',
    build(b) { b.duck(16.8, 0.9); b.floe(25, 7.4); b.berg(33.4, 4.2, 2.8); b.foe('grunt', 22.6); b.foe('grunt', 24.6); b.foe('bomber', 26.8); b.foe('sniper', 33.4); } },
  { name: 'Captain Frostbyte', par: 12, acc: 0.12,
    hint: 'Frostbyte stands on a slippery iceberg. Once his armour is off, one good shove is all it takes.',
    build(b) { b.floe(20.5, 4); b.floe(25.6, 3.2); b.berg(31.2, 3.2, 4.8); b.foe('gunner', 20.5); b.foe('grunt', 25.6); b.foe('boss', 31, { name: 'Captain Frostbyte', hp: 150, look: 'frost' }); },
    waves: [{ hp: 0.5, say: 'Frostbyte: Chill out, crew, I have got backup!', foes: [['bomber', 32.75], ['grunt', 25.6]] }] },
]);

world({ name: 'Magma Lagoon', sub: 'Hot rocks, drifting lava rafts and cannon fire', theme: 'volcano', intro: 'ch6', outro: 'out6' }, [
  { name: 'Hot Rocks', par: 8, acc: 0.12,
    build(b) { b.lava(20, 4); b.cliff(28, 3, 4.4); b.foe('grunt', 20); b.foe('gunner', 27.4); b.foe('grunt', 29.4); } },
  { name: 'Drift Wood', par: 9, acc: 0.12,
    hint: 'Lava rafts drift back and forth. Lead your shot.',
    build(b) { b.lava(21.5, 3.6, 2.2, 0.5); b.lava(29.5, 4.4); b.foe('grunt', 21.5); b.foe('bomber', 28.6); b.foe('gunner', 30.6); } },
  { name: 'Smoke Stack', par: 11, acc: 0.11,
    build(b) { b.cliff(23.5, 2, 3.4); b.wall(26.2, 4.6, 0.9, 1); b.lava(30.5, 3.4); b.cliff(34, 6.4, 2.4); b.foe('gunner', 23.5); b.foe('heavy', 30.5); b.foe('sniper', 34); } },
  { name: 'Lava Lighthouse', par: 11, acc: 0.11,
    build(b) { b.cliff(21.5, 4.6, 3); b.lava(27.5, 4.4, 1.2, 0.35); b.jet(33, 1.4, 0.8); b.foe('sniper', 21.5); b.foe('heavy', 27.5); b.foe('bomber', 33); } },
  { name: 'Commander Cinder', par: 15, acc: 0.11,
    hint: 'Cinder fires two cannonballs a turn: they shove hard. Spread your crew’s luck, and knock him off his peak.',
    build(b) { b.lava(22.5, 5); b.cliff(31, 5.2, 3.2); b.foe('heavy', 21.4); b.foe('gunner', 23.8); b.foe('boss', 31, { name: 'Commander Cinder', hp: 160, look: 'magma', volley: 2 }); },
    waves: [{ hp: 0.6, say: 'Cinder: Fire up the reserves!', foes: [['grunt', 22.5]] }, { hp: 0.3, say: 'Cinder: Everyone! NOW!', foes: [['bomber', 23.6], ['grunt', 21.2]] }] },
]);

world({ name: "Kraken's Maw", sub: 'Thunder, huge waves and something big down below', theme: 'storm', intro: 'ch7', outro: 'finale' }, [
  { name: 'Storm Front', par: 6, acc: 0.11, swell: 2,
    hint: 'Zappers shoot fast, flat bolts. Big waves rock everything: time your shots.',
    build(b) { b.raft(21, 4.5); b.raft(28.5, 5.2); b.foe('zapper', 21); b.foe('grunt', 27.2); b.foe('grunt', 29.8); } },
  { name: 'Whirlpool', par: 8, acc: 0.11, swell: 2.2,
    build(b) { b.jet(21.5, 2.5, 0.7); b.jet(28, 2.5, -0.55); b.raft(34, 3.4); b.foe('zapper', 21.5); b.foe('grunt', 28); b.foe('sniper', 34); } },
  { name: 'Tentacle Reef', par: 12, acc: 0.1, swell: 1.6,
    build(b) { b.buoy(17.5); b.cliff(23.5, 2.4, 3.2); b.cliff(29.5, 4.4, 3); b.raft(34, 3); b.foe('gunner', 23.5); b.foe('zapper', 29.5); b.foe('bomber', 34); } },
  { name: "The Admiral's Revenge", par: 11, acc: 0.1, swell: 1.6,
    hint: 'The Admiral is back, rebuilt and grumpy. He still fires two missiles a turn.',
    build(b) { b.raft(20.5, 3.6); b.barge(29, 8, 1.4); b.foe('zapper', 20.5); b.foe('heavy', 26.6); b.foe('boss', 30.6, { name: 'Admiral Overclock II', hp: 140, volley: 2 }); } },
  { name: 'The Kraken King', par: 17, acc: 0.1, swell: 2,
    hint: 'The Kraken King throws three ink bombs a turn. Wear his armour down, then knock him off his throne into the deep!',
    build(b) { b.raft(21, 4.4); b.jet(26.2, 1.8, 0.6); b.cliff(31.6, 2.2, 4.8); b.foe('gunner', 21); b.foe('zapper', 26.2); b.foe('boss', 31.6, { name: 'The Kraken King', hp: 220, look: 'kraken', volley: 3 }); },
    waves: [{ hp: 0.66, say: 'Kraken King: Rise, my minions!', foes: [['grunt', 33.4], ['grunt', 29.7]] }, { hp: 0.33, say: 'Kraken King: ALL OF YOU! ATTACK!', foes: [['bomber', 21], ['zapper', 33.4]] }] },
]);
})();
