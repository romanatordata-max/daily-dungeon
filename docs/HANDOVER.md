# Daily Dungeon: handover for the art pass

Read this first, then `ART_BRIEF.md`. This file explains the game and the code; the brief says exactly what the art pass should change and how.

## 1. The game in one minute

A daily, one-attempt, first-person dungeon crawler for phones (portrait, touch) and desktop.

- Every day a living maze called **Old Maw** grows a new 19×19 dungeon around one named relic. Everyone in the world gets the same maze, class and relic that day.
- You walk down, beat the **Relic Guardian**, lift the relic, then get back to the stair while the dungeon **collapses** behind you and stronger enemies arrive. Die, or get caught by the collapse, and the day is over.
- Turn-based on a grid, with a smooth camera between tiles. A run takes about 3–5 minutes.
- **Mood:** dark, moody, minimal; one warm lantern in cold stone. Art direction: Minecraft-style block construction (16×16 pixel textures on every surface and model), drawn with the pixel craft of the 2D Final Fantasy games (hand-pixeled colour ramps, outlines, characterful monsters), with a Queen's Domain-style crunchy, dithered, mossy finish (see `ART_BRIEF.md`). Old Maw speaks in short, ominous lines.

**Design pillars (every change is tested against these):**
1. One run, one day, same for everyone.
2. **Readable in the dark.** The player can always tell walls, enemies, hazards, treasure and the collapse edge apart.
3. Small and sharp: it fits 3–5 minutes on a phone.
4. The way back is the game.

## 2. Where things stand (v8.2)

Built and tuned: the maze generator with fairness rules; four classes on a daily rotation (Warrior, Rogue, Wizard, Explorer); enemies (rat, bat, goblin, skeleton, guardian) with stealth awareness; trapped chests; XP and levelling; the collapse and the return waves; Old Maw's voice; daily relic names; swipe controls; a trophy shelf. Gameplay is balanced with headless simulations, which is why **gameplay code must not change in this pass.**

**This pass is art only:** the textures and models in the 3D view. Menus, icons and the HUD are out of scope.

## 3. Project map

| Path | What it is | Art pass? |
|---|---|---|
| `src/game/renderer.ts` | **Everything drawn in the 3D view.** Per-pixel raycaster (walls, floor, ceiling) plus voxel models drawn on top | **Yes: main file** |
| `src/game/art/` (new) | Put a palette, texture generators and model definitions here if useful | Yes |
| `src/index.css` | CSS overlays on the view (`dd-scan`, `dd-grain`, `dd-vignette`) and the Old Maw caption animation | Overlays only |
| `src/components/GameView.tsx` | Game screen: render loop, camera smoothing, HUD, controls, swipe gestures, debug hook | No (read only) |
| `src/game/engine.ts` | Game rules: turns, combat, stealth, XP, collapse | **No** |
| `src/game/maze.ts` | Maze generation and fairness rules | **No** |
| `src/game/tuning.ts` | Every balance and pacing number, plus the camera (`fovV`, `fovMinH`, `camBack`) | **No** |
| `src/game/content.ts` | Classes, enemies, items (including each enemy's colours) | **No** |
| `src/game/lore.ts` | Relic names, Old Maw's lines | **No** |
| `src/components/*` (others) | Title, end screen, trophy shelf, chest window, map, icons | No |
| `scripts/` | Headless balance simulations and audits (not part of the build) | No |
| `build.mjs` | An offline single-file build used in our environment; `npm run build` (Vite) does the same | No |

## 4. How the renderer works (`src/game/renderer.ts`)

One `Renderer.render(state, cam, time, dt)` call per frame:

1. **`castWorld`:** a software raycaster fills an `ImageData` buffer at about 200 rows (the canvas is scaled up with `image-rendering: pixelated`). Per pixel: wall colour from `wallBase`, floor from `floorBase`, then `warmTint` (warm near the stair, cold near the relic), then lantern and torch light. It also fills `zbuf`, the wall depth per screen column.
2. **Objects** (enemies, chests, relic, torches, traps, rubble, entrance) are queued with their camera depth, sorted far to near, and drawn as box-built "voxel" polygons (`box`, `poly`, `tint`, `emissive`). Each is clipped with `clipBehindWalls(depth)` so walls hide them correctly.
3. **Glow pass:** additive radial glows (`addGlow`), each clipped behind walls too.
4. **Awareness markers** (`drawMarks`): **z** / **?** / **!** above each enemy's head, clipped behind walls. Head heights live in `enemy()`.
5. **Floating text** (damage numbers, XP) and the **lantern vignette.**

The camera comes from `GameView.tsx`: tile centre, pulled back `camBack` (0.25) along the view direction, minimum horizontal FOV 80°, plus head-bob and shake. Don't change the camera.

## 5. Must not break

These were each requested or fixed recently. Please check every one after your changes:

- **Readability:** enemies keep a bright outline in their own colour (from `content.ts`) and stay visible 2 tiles away in lantern light.
- **Nothing through walls:** enemies, glows and awareness markers must never show through stone.
- **Torches** are iron sconces **on a wall face**, never in the walkway.
- **Traps** (only drawn once revealed):
  - **pit:** dark hole with red;
  - **spikes:** red spikes;
  - **dart:** a red-outlined **floor plate** plus a row of red **dart holes in the adjacent wall**. It must not look like a chest.
- **Trapped chest tell:** a *subtle* thin dark-red lid seam while hidden; a *bright* pulsing red seam and red glow once known. Untrapped chests show neither.
- **Treasure** (chests, the relic) glints gold at range.
- **The collapse:**
  - collapsed tiles are dark rubble;
  - the newest edge glows **ember red**;
  - the next tiles to fall show an **animated red hatch**.
- **Warm-to-cold stone** by depth (the player uses it to navigate).
- **Edge outlines:** faint light lines along wall and floor edges, so the maze still reads as a shape where the lantern doesn't reach.
- **Chunky look:** keep the ~200-row buffer and hard pixels.
- **Performance:** a steady 60 fps on a mid-range phone. Generate textures once and cache them; no allocations inside per-pixel loops.

## 6. How to run and test

```
npm install
npm run dev      # play locally (http://localhost:5173)
npm run build    # single-file dist/index.html
```

- **Load a specific day:** add `?date=YYYY-MM-DD` to the URL. The class rotates daily, so check a few days.
- **Debug hook:** add `&debug` to the URL, press **Descend**, then in the browser console:
  - `window.__dd.game()` returns the live state: `maze`, `enemies`, `chests`, `traps`, `maze.torches`, `tiles`, `w`, `h`.
  - `window.__dd.teleport(x, z, dir)` places the camera on tile (x, z) facing dir (0 north, 1 east, 2 south, 3 west).
  - To see hidden things: `window.__dd.game().traps.forEach(t => t.revealed = true)`, or set a chest's `trap = "needle"` and `trapKnown = true/false`.
  - To see the collapse: set `g.relicTaken = true`, `g.collapseFrontier = 6`, and turn tiles with `g.collapseDist[i] <= 6` into rubble (`g.tiles[i] = 2`). Then stand a few tiles ahead, facing back.
- **Controls:** WASD or arrows to move, Q/E to turn, Space to strike, F for ability, M for the map. On touch: swipe up/down to move, left/right to turn.
- **Phone size:** check everything at 390×844 (and ideally 360 wide).

**Checklist before handing back:**
- [ ] `npm run build` succeeds with no TypeScript or console errors.
- [ ] Before/after screenshots at phone size of: a corridor, a junction facing a wall, each enemy type (adjacent and at 2–3 tiles), a chest (plain, hidden-trapped, known-trapped), the relic and guardian, a wall torch, all three traps, the collapse edge, the entrance stair.
- [ ] Every item in section 5 still holds.
- [ ] 60 fps on a phone or a throttled browser.

## 7. What to hand back

1. The **whole project folder**, zipped, in the same structure (without `node_modules`).
2. A short **list of changed and new files**, one line each on what changed.
3. The **before/after screenshots.**
4. Anything you couldn't do, or think should change next.

Don't edit the gameplay files listed in section 3. If an art change seems to need one, write it in the notes instead, and it will be handled separately with the balance simulations re-run.
