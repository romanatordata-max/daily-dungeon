import { createGame } from "../src/game/engine";
const out = ["2026-12-01", "2026-12-02", "2026-12-03", "2026-12-04"].map((d) => {
  const s = createGame(d);
  return { date: d, cls: s.cls, w: s.w, h: s.h, tiles: Array.from(s.maze.tiles), route: s.maze.route, entrance: s.maze.entrance, relic: s.maze.relic,
    routes: s.maze.routes, pathLen: s.maze.distFromEntrance[s.maze.relic.z * s.w + s.maze.relic.x],
    enemies: s.enemies.map((e) => [e.kind, e.x, e.z]), chests: s.chests.map((c) => [c.x, c.z]), traps: s.traps.map((t) => [t.x, t.z]), torches: s.maze.torches.map((t) => [t.x, t.z]) };
});
console.log(JSON.stringify(out));
