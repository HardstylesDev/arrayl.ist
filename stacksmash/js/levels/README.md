# stack.smash levels

One file per world, loaded in order by `index.html`. Each file calls `StackSmash.world(meta, levels)`.

```js
StackSmash.world({
  name: 'Cold Storage', sub: 'Archived, frozen, forgotten',
  theme: 'ice',                       // meadow | sky | canyon | night | ice | lava (THEMES in js/game.js)
  mapSky: ['#dff4ff', '#9fd3f5'],     // world-map band gradient, top -> bottom
}, [
  {
    name: 'Cache Miss',
    hint: 'Shown when the level starts.',
    cubes: ['cubey', 'splitty', 'cubey'], stars: [19800, 31700], par: 39590,
    width: 58,                        // optional, default 50 (make it bigger for far-away structures)
    build(b) {
      b.house(30, 0, { post: 'glass', beam: 'wood', w: 2.8, h: 1.5 }); b.bug(30, 0, 'med');
    },
  },
  // ...the last level of a world is its boss (bigger stop with a crown on the map)
]);
```

## The builder (`b`)

Units are metres. The slingshot sits at x = 0; structures usually live between x = 18 and x = 45.
Every helper takes the **centre x** and the **bottom y** and returns the **top y**, so you can stack:
`let y = b.house(25, 0); y = b.house(25, y);`

| helper | what |
| --- | --- |
| `box(mat, x, yb, w, h)` | a block |
| `post(mat, x, yb, h = 1.2, w = 0.3)` / `beam(mat, x, yb, w = 2.4, h = 0.3)` | thin upright / plank |
| `tri(mat, x, yb, w, h)` | triangle (roofs) |
| `ball(mat, x, yb, r)` | boulder |
| `tnt(x, yb, size = 0.7)` | explodes when broken |
| `bug(x, yb, 'small' \| 'med' \| 'king')` | the targets |
| `house(x, yb, { post, beam, w, h })` | two posts + a beam |
| `tower(mat, x, yb, n, w, h)` / `pyramid(mat, x, yb, rows, size)` | stacks |
| `hill(x, top, w)` | solid ground platform |
| `float(x, yb, w, h)` | floating platform |
| `slope(x, top, w, risesToRight)` | static ramp |

Materials: `wood`, `stone`, `glass`. Cubes: `cubey` (Commit), `zippy` (Hotfix), `splitty` (Fork),
`boomy` (Force Push), `dropper` (Rollback), `chonk` (node_modules).

## Adding a level or a world

1. Add the level to a world file, or add a new file `7-something.js` **and** a `<script>` tag for it in `index.html`.
   Saved progress is keyed by level number, so only ever add levels at the **end** of the last world, or add new worlds.
   Inserting or reordering shifts everyone's stars onto the wrong levels.
2. Give it a generous `cubes` list and leave out `stars`/`par`.
3. Run the solver (needs node, from the `stacksmash` folder):

   ```
   node tools/solve.js 37 --check      # does the structure stand up on its own?
   node tools/solve.js 37 --write      # find a solution, then write cubes / stars / par into the file
   ```

   `--write` trims `cubes` to what the solver needed plus 2 spares, and sets the 2- and 3-star scores
   to 50% and 80% of what the solver scored with that loadout. Tweak by hand afterwards if it feels off.
4. Open `index.html` in a browser and play it.
