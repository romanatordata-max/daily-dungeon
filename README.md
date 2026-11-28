# Old Maw

A new dungeon every day. One lantern, one relic, one way down, and you only get today.

A daily dungeon crawl: a one-attempt, turn-based first-person dungeon crawl for the mobile web. Everyone gets the
same maze, hero and relic each day (seeded from the date). Find the relic, then get back to the
ladder before the labyrinth collapses behind you.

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
