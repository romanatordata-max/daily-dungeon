// Generator audit: measures what the maze + population actually produce, per day.
import { createGame, type GameState } from "../src/game/engine";
import { bfs } from "../src/game/maze";
import { TILE } from "../src/game/types";
import { play } from "./sim";

const N = Number(process.argv.find((a) => /^\d+$/.test(a)) ?? 365);
const D4 = [[0, -1], [1, 0], [0, 1], [-1, 0]];

function criticalPath(s: GameState): number[] {
  // walk downhill in distFromEntrance from the relic
  const de = s.maze.distFromEntrance;
  let cur = s.maze.relic.z * s.w + s.maze.relic.x;
  const out = [cur];
  while (de[cur] > 0) {
    const x = cur % s.w, z = (cur / s.w) | 0;
    let nxt = -1;
    for (const [dx, dz] of D4) {
      const n = (z + dz) * s.w + x + dx;
      if (de[n] === de[cur] - 1) { nxt = n; break; }
    }
    if (nxt < 0) break;
    out.push(nxt);
    cur = nxt;
  }
  return out;
}

function open(s: GameState, i: number) {
  const t = s.maze.tiles[i];
  return t !== TILE.WALL && t !== TILE.ENTRANCE;
}

export function audit(date: string) {
  const s = createGame(date);
  const m = s.maze;
  const W = s.w;
  const de = m.distFromEntrance;
  const relicI = m.relic.z * W + m.relic.x;
  const entI = m.entrance.z * W + m.entrance.x;
  const path = criticalPath(s);
  const onPath = new Set(path);
  let maxD = 0;
  let floors = 0;
  for (let i = 0; i < de.length; i++) if (open(s, i)) { floors++; if (de[i] > maxD) maxD = de[i]; }

  // distance of every tile from the critical path (how far side branches go)
  const fromPath = bfsMulti(s, path);
  let branchMax = 0;
  for (let i = 0; i < de.length; i++) if (open(s, i) && fromPath[i] > branchMax) branchMax = fromPath[i];

  // dead ends
  let deadEnds = 0;
  for (let i = 0; i < de.length; i++) {
    if (!open(s, i) || i === entI || i === relicI) continue;
    const x = i % W, z = (i / W) | 0;
    let n = 0;
    for (const [dx, dz] of D4) if (open(s, (z + dz) * W + x + dx)) n++;
    if (n === 1) deadEnds++;
  }

  // second route: block the inner critical path tiles, is the relic still reachable?
  const blocked = m.tiles.slice();
  for (const i of path) if (i !== relicI && i !== entI) blocked[i] = TILE.WALL;
  const alt = bfs(W, s.h, blocked, m.entrance.x, m.entrance.z)[relicI];
  // weaker test: a second route that shares some tiles. Count path tiles whose removal disconnects (chokepoints).
  let choke = 0;
  for (const i of path) {
    if (i === relicI || i === entI) continue;
    const t = m.tiles.slice();
    t[i] = TILE.WALL;
    if (bfs(W, s.h, t, m.entrance.x, m.entrance.z)[relicI] < 0) choke++;
  }

  // population relative to the route
  const near = (x: number, z: number) => fromPath[z * W + x] <= 1;
  const enemiesNear = s.enemies.filter((e) => e.alive && e.kind !== "guardian" && near(e.x, e.z)).length;
  const enemyHpNear = s.enemies.filter((e) => e.alive && e.kind !== "guardian" && near(e.x, e.z)).reduce((a, e) => a + e.hp * e.dmg, 0);
  const trapsOnPath = s.traps.filter((t) => onPath.has(t.z * W + t.x)).length;
  const chestDetours = s.chests.map((c) => fromPath[c.z * W + c.x]);
  const firstEnemy = Math.min(...s.enemies.filter((e) => e.kind !== "guardian").map((e) => de[e.z * W + e.x]));
  const torchesNear = m.torches.filter((t) => fromPath[t.z * W + t.x] <= 2).length;

  return {
    date, cls: s.cls, routes: m.routes, attempt: m.attempt, floors, pathLen: de[relicI], maxD, relicDepthPct: Math.round((100 * de[relicI]) / maxD),
    branchMax, deadEnds, altRoute: alt >= 0 ? alt : -1, chokepoints: choke,
    enemies: s.enemies.filter((e) => e.kind !== "guardian").length, enemiesNear, threatNear: enemyHpNear,
    traps: s.traps.length, trapsOnPath, chests: s.chests.length, chestDetourMax: Math.max(0, ...chestDetours),
    chestsOnPath: chestDetours.filter((d) => d === 0).length, firstEnemy, torches: m.torches.length, torchesNear,
  };
}

function bfsMulti(s: GameState, seeds: number[]) {
  const W = s.w;
  const dist = new Int32Array(W * s.h).fill(-1);
  const q: number[] = [];
  for (const i of seeds) { dist[i] = 0; q.push(i); }
  for (let h = 0; h < q.length; h++) {
    const c = q[h];
    const x = c % W, z = (c / W) | 0;
    for (const [dx, dz] of D4) {
      const nx = x + dx, nz = z + dz;
      if (nx < 0 || nz < 0 || nx >= W || nz >= s.h) continue;
      const n = nz * W + nx;
      if (dist[n] >= 0 || !open(s, n)) continue;
      dist[n] = dist[c] + 1;
      q.push(n);
    }
  }
  return dist;
}

if (!process.argv.includes("--lib")) {
  const dates = Array.from({ length: N }, (_, k) => new Date(Date.UTC(2026, 11, 1) + k * 86400000).toISOString().slice(0, 10));
  const rows = dates.map(audit);
  const keys = Object.keys(rows[0]).filter((k) => typeof (rows[0] as any)[k] === "number");
  const q = (a: number[], p: number) => { const b = [...a].sort((x, y) => x - y); return b[Math.min(b.length - 1, Math.floor(p * b.length))]; };
  const table: any[] = [];
  for (const k of keys) {
    const v = rows.map((r: any) => r[k]);
    table.push({ metric: k, min: q(v, 0), p10: q(v, 0.1), median: q(v, 0.5), p90: q(v, 0.9), max: q(v, 1) });
  }
  console.table(table);
  // outcome link: which features predict losses / long runs?
  const res = dates.map((d) => play(d, "careful"));
  const tag = (pred: (r: any) => boolean, label: string) => {
    const idx = rows.map((r, i) => (pred(r) ? i : -1)).filter((i) => i >= 0);
    if (!idx.length) return;
    const w = idx.filter((i) => res[i].won).length;
    const t = q(idx.map((i) => res[i].turns), 0.5);
    console.log(`${label.padEnd(38)} days ${String(idx.length).padStart(3)}  win ${String(Math.round((100 * w) / idx.length)).padStart(3)}%  turnsMed ${t}`);
  };
  console.log("\nall days"); tag(() => true, "all");
  tag((r) => r.altRoute < 0, "no second route to the relic");
  tag((r) => r.routes >= 3, "3+ separate routes");
  tag((r) => r.routes === 2, "exactly 2 separate routes");
  tag((r) => r.altRoute >= 0, "has a second route");
  tag((r) => r.pathLen < 18, "short route (<18)");
  tag((r) => r.pathLen > 28, "long route (>28)");
  tag((r) => r.relicDepthPct < 70, "relic not near the deepest point");
  tag((r) => r.branchMax > 12, "side branches deeper than 12");
  tag((r) => r.enemiesNear >= 4, "4+ enemies on/next to the route");
  tag((r) => r.enemiesNear <= 1, "0-1 enemies on/next to the route");
  tag((r) => r.trapsOnPath >= 2, "2+ traps on the route");
  tag((r) => r.firstEnemy <= 5, "enemy within 5 tiles of the stair");
  tag((r) => r.torchesNear <= 1, "0-1 torches along the route");
  const stuck = res.filter((r) => r.cause === "timeout");
  console.log("\ntimeouts:", stuck.map((r) => `${r.date} ${r.cls} descent=${r.descentTurns}`).join(" | "));
  if (process.argv.includes("--rows")) console.log(JSON.stringify(rows.slice(0, 5)));
}
