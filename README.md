# Old Maw

How deep can you go? A turn-based, first-person dungeon crawler for the mobile web.

- **Endless:** pick a hero and drop floor after floor until you die. Each floor is a fresh random
  maze; take its relic, outrun the collapse to the rope, spend gold with the pedlar, go deeper.
- **Daily Descent:** one seeded maze, hero and relic for everyone each day. First run counts.
- **The Gauntlet:** Sundays only. A longer, meaner maze with the rarest relics.

## Run it

```bash
npm install
npm run build     # -> dist/index.html (single file) + og.png + apple-touch-icon.png
npx serve dist    # or open dist/index.html directly
```

`npm run dev` starts Vite for local development.

## Testing other days

Add `?debug&d=YYYY-MM-DD` to the URL to play any date (the Settings date picker only appears with `?debug`).
Day 1 is 1 December 2026.

## Balance sims

```bash
npx esbuild scripts/sim.ts --bundle --platform=node --outfile=/tmp/sim.cjs && node /tmp/sim.cjs
```

Headless bots play the real rules; tuning lives in `src/game/tuning.ts`.

## Adding relics after launch

The lists in `src/game/lore.ts` are append-only. Give new entries a `since` date in the future so
every earlier day keeps the relic it always had.
