import { createGame, ladderTile, spawnPoint } from "../src/game/engine";
// Check the spawn rule across a year of dates.
let bad = 0, fallback = 0, behind = 0;
const d0 = new Date("2026-11-25T00:00:00Z");
for (let k = 0; k < 365; k++) {
  const dk = new Date(d0.getTime() + k * 864e5).toISOString().slice(0, 10);
  const g = createGame(dk, "warrior");
  const sp = spawnPoint(g.maze, g.maze.tiles);
  const D = [[0, -1], [1, 0], [0, 1], [-1, 0]];
  const { x: ex, z: ez } = ladderTile(g.maze);
  if (sp.x - D[sp.dir][0] === ex && sp.z - D[sp.dir][1] === ez) behind++;
  // walk forward: from the tile ahead, can we reach the relic without going back through spawn/entrance?
  const w = g.w, ax = sp.x + D[sp.dir][0], az = sp.z + D[sp.dir][1];
  const seen = new Uint8Array(w * g.h); seen[sp.z * w + sp.x] = 1; seen[ez * w + ex] = 1;
  const q = [az * w + ax]; let ok = g.tiles[q[0]] !== 0; seen[q[0]] = 1; let found = false;
  while (ok && q.length) { const i = q.pop()!; if (i === g.maze.relic.z * w + g.maze.relic.x) { found = true; break; }
    for (const [dx, dz] of D) { const j = i + dz * w + dx; if (!seen[j] && g.tiles[j] !== 0) { seen[j] = 1; q.push(j); } } }
  if (!found) { bad++; console.log("dead end", dk); }
  if (g.player.x !== sp.x || g.player.z !== sp.z || g.player.dir !== sp.dir) { fallback++; console.log("mismatch", dk); }
}
console.log({ days: 365, deadEnds: bad, mismatches: fallback, ladderStraightBehind: behind });
