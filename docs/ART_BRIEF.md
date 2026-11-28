# Daily Dungeon: art pass brief

## Art style: "Block-built crypt, crunchy finish"

**Minecraft's construction, 16-bit Final Fantasy pixel craft, Queen's Domain's finish, in our dark one-lantern mood.**

**1. Built from blocks (after Minecraft)**
- Every surface (wall, floor, ceiling) is covered in **16×16 pixel textures**, sampled nearest-neighbour: crisp texel edges, no smoothing, no gradients.
- Every model (enemies, chest, relic, torch, traps) is built from **cuboids with pixel-art skins painted on each face**, like Minecraft mobs, not flat-coloured boxes. A skeleton has painted bone, rib and eye-socket texels; a chest has plank grain and an iron latch; the torch is a stick with a flame block.
- **One texel size everywhere.** A texel on a rat should be the same size as a texel on the wall beside it, so the world reads as one material.
- Shapes stay chunky and readable: clear silhouettes first, detail in the texture second.
- **Original work only.** Take inspiration from Minecraft's approach; don't copy its actual textures or mob designs.

**2. Pixel craft (after the 2D Final Fantasy games, IV to VI)**
- The textures and model skins should look **hand-pixeled**, with the care of SNES-era JRPG sprites and tiles, not like noise or programmer art.
- **Colour ramps of 3 to 5 shades per material,** with hue shifting: highlights lean warm, shadows lean cool, rather than just lighter and darker versions of one colour.
- **Crisp dark outlines** on models (selective outlines are fine), deliberate highlight pixels on edges and eyes, and no stray single-pixel noise.
- **Characterful monsters** with readable faces and poses, like a JRPG bestiary: the rat's beady eyes and whiskers, the skeleton's grin, the goblin's sly face and big ears, the guardian as an ancient carved stone figure.
- **Rich jewel-tone accents** against the dark stone: deep ruby for danger, gold for treasure, emerald moss, amethyst magic.
- Original designs only, in that spirit; don't copy any Final Fantasy sprites.

**3. Crunchy, dithered finish (after Queen's Domain)**
- Queen's Domain is a first-person, King's Field-inspired RPG; `art-reference/style/reference-1.png` is from it. Its look is crunchy and dithered, deliberately lo-fi, with well-crafted art underneath.
- Light falloff and distance fog step down with **ordered (4×4 Bayer) dithering**, not smooth fades.
- A slightly **limited, earthy palette:** warm and cool stone, **moss green**, tan, deep shadow. The ancient, mossy stone-ruins feel suits Old Maw: moss and growth in the cracks, worn edges, old carved stone.
- Things far away fade into dark through dither, not blur.

**4. Our mood on top**
- One warm **lantern** (amber) in cold stone. The stone runs **warm near the stair to cold at the relic** (this already exists and players navigate by it).
- Accents stay sparse: **red** = danger and the collapse, **gold** = treasure, **moss green** = living things, **violet** = magic.
- Low resolution: the view renders at about 200 rows and is scaled up with hard pixels. If 16×16 textures need slightly more rows to read, say so in your notes rather than changing it silently.

**5. Readability rules from the design doc must still pass**
- enemies keep their bright outline colour and stay visible at 2 tiles;
- hazards are red and shaped differently from floor;
- chests and the relic glint gold at range;
- the collapse edge (ember rim plus red hatch) is always legible.

## Inventory: everything drawn in the game view

All of it is procedural code; there are no image assets. Main file: `src/game/renderer.ts`.

### Raycast surfaces (per-pixel, `castWorld`, `wallBase`, `floorBase`, `warmTint`)
| Surface | Now |
|---|---|
| Stone wall | 4×4 blocks per face, mortar lines, bevel highlight, random cracks, dark stains, moss creeping up from the floor |
| Floor flagstone | flat tone per tile with seam lines and a little variance |
| Ceiling | flat dark colour, faint lantern tint |
| Rubble (collapsed tile) | dark chunks; ember-red pulsing rim at the collapse edge |
| Next-to-fall hatch | animated red diagonal stripes |
| Bridge (Wizard) | wooden planks |
| Entrance tile | pulsing blue-green |
| Edge outlines | faint light lines along wall and floor edges so the maze reads in the dark |

### Voxel models (box-built polygons drawn over the raycast, clipped behind walls)
| Model | Function | Notes |
|---|---|---|
| Gutter Rat | `enemy` case `rat` | tan outline |
| Rattling Skeleton | `enemy` case `skeleton` | bone white, cyan eyes |
| Dart Goblin | `enemy` case `goblin` | moss green |
| Cave Bat | `enemy` case `bat` | violet, flapping wings |
| Relic Guardian | `enemy` case `guardian` | big, red eyes, ember core |
| Chest (closed, open) | `chest` | gold bands; trapped tell = thin red lid seam (bright red when known) |
| Relic on plinth | `relic` | stone plinth, rotating gilded cubes |
| Torch sconce | `torch` | iron plate, arm, cup and flame, mounted on a wall face |
| Pit trap | `trap` `pit` | dark hole, red bars |
| Spike trap | `trap` `spikes` | red spikes |
| Dart trap | `trap` `dart` | red-outlined floor plate plus three red dart holes in the wall beside it |
| Rubble pile | `rubblePile` | stacked dark boxes, ember glints at the collapse edge |
| Entrance stair | `entrance` | stone steps, pale light shaft |

### Effects
Glow pass (`addGlow`, additive radial gradients, clipped behind walls), dust motes (`drawMotes`), awareness markers z / ? / ! (`drawMarks`), floating combat text (`drawFloats`), collapse haze, CSS overlays in `src/index.css` (`dd-scan` scanlines, `dd-grain`, `dd-vignette`).

### Out of scope for this pass
UI icons (`src/components/Icons.tsx`), menus and title-screen atmosphere, HUD layout.

## Constraints

- **Do not change gameplay.** Leave `src/game/engine.ts`, `maze.ts`, `tuning.ts`, `content.ts` and `lore.ts` alone. Rendering only: `renderer.ts`, new files under `src/game/art/` if useful, and the CSS overlays.
- **Keep the existing renderer structure:** the raycast pass, the depth-clipped object pass (`clipBehindWalls`), the glow pass, the markers. Keep the camera (`TUNING.camBack`, `fovMinH`) and the warm-to-cold depth tint.
- **Performance:** 60 fps on a phone. Generate textures once (cache), sample with nearest neighbour; no per-frame allocation in hot loops.
- **Determinism is irrelevant here** (cosmetic only), but keep the stable per-tile variation hashing so walls don't shimmer.

## Working on it

- `npm install`, then `npm run dev` to play locally, and `npm run build` for a single-file `dist/index.html`.
- **Debug hook:** open the game with `?debug` in the URL (for example `http://localhost:5173/?date=2026-11-25&debug`), press Descend, then in the browser console:
  - `window.__dd.game()` returns the live game state (maze, enemies, chests, traps, torches);
  - `window.__dd.teleport(x, z, dir)` puts the camera on tile (x, z) facing dir (0 north, 1 east, 2 south, 3 west).
  Use these to frame each model and surface for before/after screenshots.
- `art-reference/before/` has screenshots of the current look (corridor, torch, chest, enemy, relic) at phone size. `art-reference/style/` has the four reference images the art direction is based on.
- Check that every scene still reads at a 390×844 phone size, and that the frame rate holds at 60 fps.
- Please list the files you changed when you hand it back.
