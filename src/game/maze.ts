import { RNG, tileHash } from "./rng";
import { TILE } from "./types";
import { TUNING } from "./tuning";

export interface MazeResult {
  w: number;
  h: number;
  tiles: Uint8Array;
  entrance: { x: number; z: number };
  relic: { x: number; z: number };
  distFromEntrance: Int32Array;
  distFromRelic: Int32Array;
  floors: number[];
  /** Wall sconces: the floor tile they light, and (dx, dz) pointing at the wall they hang on. */
  torches: { x: number; z: number; dx: number; dz: number }[];
  /** Main route: shortest path from the relic down to the entrance (tile indices). */
  route: number[];
  /** Walking distance of every tile from the main route (0 = on it, -1 = wall). */
  fromRoute: Int32Array;
  /** Fully separate routes between entrance and relic (capped at 4). */
  routes: number;
  /** Length of the best route that shares no tiles with the main one (-1 = none). */
  altLen: number;
  /** Which seed variant passed the rules (0 = the day's first try). */
  attempt: number;
}

export const idx = (w: number, x: number, z: number) => z * w + x;

function bfs(w: number, h: number, tiles: Uint8Array, sx: number, sz: number): Int32Array {
  const dist = new Int32Array(w * h).fill(-1);
  const q = new Int32Array(w * h);
  let head = 0;
  let tail = 0;
  const s = idx(w, sx, sz);
  dist[s] = 0;
  q[tail++] = s;
  while (head < tail) {
    const cur = q[head++];
    const cx = cur % w;
    const cz = (cur / w) | 0;
    const d = dist[cur];
    for (let k = 0; k < 4; k++) {
      const nx = cx + (k === 1 ? 1 : k === 3 ? -1 : 0);
      const nz = cz + (k === 2 ? 1 : k === 0 ? -1 : 0);
      if (nx < 0 || nz < 0 || nx >= w || nz >= h) continue;
      const ni = idx(w, nx, nz);
      if (dist[ni] !== -1) continue;
      if (tiles[ni] === TILE.WALL || tiles[ni] === TILE.RUBBLE) continue;
      dist[ni] = d + 1;
      q[tail++] = ni;
    }
  }
  return dist;
}

export { bfs };

/**
 * Twisting recursive-backtracker maze with a strong turn bias, a handful of
 * small chambers carved into the corridors, and a few loops knocked through so
 * the floor never resolves into "rooms joined by straight hallways".
 */
function buildMaze(seedKey: string, attempt: number) {
  const rng = new RNG(attempt === 0 ? `maze::${seedKey}` : `maze::${seedKey}#${attempt}`);
  const w = TUNING.mazeSize | 1;
  const h = TUNING.mazeSize | 1;
  const tiles = new Uint8Array(w * h).fill(TILE.WALL);

  const at = (x: number, z: number) => idx(w, x, z);
  const inBounds = (x: number, z: number) => x > 0 && z > 0 && x < w - 1 && z < h - 1;

  // ---- carve corridors (odd lattice) ----
  const start = { x: 1, z: h - 2 };
  tiles[at(start.x, start.z)] = TILE.FLOOR;
  const stack: { x: number; z: number; d: number }[] = [{ x: start.x, z: start.z, d: 0 }];
  const D = [
    { x: 0, z: -2 },
    { x: 2, z: 0 },
    { x: 0, z: 2 },
    { x: -2, z: 0 },
  ];

  while (stack.length) {
    const cur = stack[stack.length - 1];
    const options: number[] = [];
    for (let k = 0; k < 4; k++) {
      const nx = cur.x + D[k].x;
      const nz = cur.z + D[k].z;
      if (!inBounds(nx, nz)) continue;
      if (tiles[at(nx, nz)] !== TILE.WALL) continue;
      options.push(k);
    }
    if (!options.length) {
      stack.pop();
      continue;
    }
    // Turn bias: strongly prefer a direction different from the last one.
    let k: number;
    const perp = options.filter((o) => o !== cur.d && o !== (cur.d + 2) % 4);
    if (perp.length && rng.chance(0.78)) k = rng.pick(perp);
    else k = rng.pick(options);

    const nx = cur.x + D[k].x;
    const nz = cur.z + D[k].z;
    tiles[at(cur.x + D[k].x / 2, cur.z + D[k].z / 2)] = TILE.FLOOR;
    tiles[at(nx, nz)] = TILE.FLOOR;
    stack.push({ x: nx, z: nz, d: k });
  }

  // ---- small chambers ----
  const rooms: { x: number; z: number; rw: number; rh: number }[] = [];
  let guard = 0;
  while (rooms.length < TUNING.rooms && guard++ < 200) {
    // small chambers on a small floor: mostly 3x3, now and then 3x5
    const long = rng.chance(TUNING.longRoomChance);
    const flip = rng.chance(0.5);
    const rw = long && flip ? 5 : 3;
    const rh = long && !flip ? 5 : 3;
    const x0 = 1 + rng.int(((w - 2 - rw) / 2) | 0) * 2;
    const z0 = 1 + rng.int(((h - 2 - rh) / 2) | 0) * 2;
    if (x0 + rw > w - 1 || z0 + rh > h - 1) continue;
    if (rooms.some((r) => x0 < r.x + r.rw + 1 && x0 + rw + 1 > r.x && z0 < r.z + r.rh + 1 && z0 + rh + 1 > r.z)) continue;
    rooms.push({ x: x0, z: z0, rw, rh });
    for (let z = z0; z < z0 + rh; z++) for (let x = x0; x < x0 + rw; x++) tiles[at(x, z)] = TILE.FLOOR;
  }

  // ---- knock loops through so there is more than one way round ----
  let loops = 0;
  guard = 0;
  while (loops < TUNING.loops && guard++ < 800) {
    const x = 1 + rng.int(w - 2);
    const z = 1 + rng.int(h - 2);
    if (tiles[at(x, z)] !== TILE.WALL) continue;
    const n = tiles[at(x, z - 1)] !== TILE.WALL;
    const s = tiles[at(x, z + 1)] !== TILE.WALL;
    const e = tiles[at(x + 1, z)] !== TILE.WALL;
    const wq = tiles[at(x - 1, z)] !== TILE.WALL;
    const openCount = (n ? 1 : 0) + (s ? 1 : 0) + (e ? 1 : 0) + (wq ? 1 : 0);
    if (openCount !== 2) continue;
    if (!((n && s) || (e && wq))) continue;
    tiles[at(x, z)] = TILE.FLOOR;
    loops++;
  }

  // ---- entrance: a lit stair on the south wall ----
  const candidates: number[] = [];
  for (let x = 1; x < w - 1; x++) if (tiles[at(x, h - 2)] === TILE.FLOOR) candidates.push(x);
  const ex = candidates.length ? candidates[Math.floor(candidates.length / 2)] : 1;
  const entrance = { x: ex, z: h - 2 };
  tiles[at(ex, h - 1)] = TILE.ENTRANCE;

  // ---- relic sits in the deepest chamber ----
  let distFromEntrance = bfs(w, h, tiles, entrance.x, entrance.z);
  const ranked: number[] = [];
  for (let i = 0; i < tiles.length; i++) if (tiles[i] !== TILE.WALL && distFromEntrance[i] > 0) ranked.push(i);
  ranked.sort((a, b) => distFromEntrance[b] - distFromEntrance[a]);
  const originalMax = ranked.length ? distFromEntrance[ranked[0]] : 0;

  const carveRoom = (cx: number, cz: number) => {
    for (let dz = -1; dz <= 1; dz++)
      for (let dx = -1; dx <= 1; dx++) {
        const x = cx + dx;
        const z = cz + dz;
        if (inBounds(x, z)) tiles[at(x, z)] = TILE.FLOOR;
      }
  };

  // Opening a 3x3 reliquary can weld two far-apart corridors together and turn a
  // deep chamber into a doormat. Try candidates until the depth actually holds.
  let relic = { x: ranked.length ? ranked[0] % w : 1, z: ranked.length ? (ranked[0] / w) | 0 : 1 };
  for (const cand of ranked.slice(0, 14)) {
    const backup = tiles.slice();
    const cx = cand % w;
    const cz = (cand / w) | 0;
    carveRoom(cx, cz);
    const after = bfs(w, h, tiles, entrance.x, entrance.z);
    if (after[cand] >= Math.max(14, originalMax * 0.62)) {
      relic = { x: cx, z: cz };
      distFromEntrance = after;
      break;
    }
    tiles.set(backup);
    relic = { x: cx, z: cz };
    distFromEntrance = bfs(w, h, tiles, entrance.x, entrance.z);
  }

  const distFromRelic = bfs(w, h, tiles, relic.x, relic.z);

  const floors: number[] = [];
  for (let i = 0; i < tiles.length; i++) if (tiles[i] !== TILE.WALL) floors.push(i);

  return { w, h, tiles, entrance, relic, distFromEntrance, distFromRelic, floors, rng };
}
// ------------------------------------------------------------------ rules
// Generation rules (design doc, "Dungeon & maze"): a candidate is rejected and the
// next seed variant tried until one passes. Same date -> same variant for everyone.

const D4 = [
  [0, -1],
  [1, 0],
  [0, 1],
  [-1, 0],
];

function mainRoute(w: number, de: Int32Array, relicI: number): number[] {
  const out = [relicI];
  let cur = relicI;
  while (de[cur] > 0) {
    const x = cur % w;
    const z = (cur / w) | 0;
    let nxt = -1;
    for (const [dx, dz] of D4) {
      const n = (z + dz) * w + x + dx;
      if (de[n] === de[cur] - 1) {
        nxt = n;
        break;
      }
    }
    if (nxt < 0) break;
    out.push(nxt);
    cur = nxt;
  }
  return out;
}

function distFromSet(w: number, h: number, tiles: Uint8Array, seeds: number[]): Int32Array {
  const dist = new Int32Array(w * h).fill(-1);
  const q: number[] = [];
  for (const i of seeds) {
    dist[i] = 0;
    q.push(i);
  }
  for (let hd = 0; hd < q.length; hd++) {
    const c = q[hd];
    const x = c % w;
    const z = (c / w) | 0;
    for (const [dx, dz] of D4) {
      const nx = x + dx;
      const nz = z + dz;
      if (nx < 0 || nz < 0 || nx >= w || nz >= h) continue;
      const n = nz * w + nx;
      if (dist[n] >= 0 || tiles[n] === TILE.WALL || tiles[n] === TILE.ENTRANCE) continue;
      dist[n] = dist[c] + 1;
      q.push(n);
    }
  }
  return dist;
}

/** Number of routes between a and b that share no tiles (max-flow with unit tile capacity). */
function separateRoutes(w: number, h: number, tiles: Uint8Array, a: number, b: number, cap: number): number {
  const N = w * h;
  // node i_in = 2i, i_out = 2i+1; residual capacities in a map
  const capMap = new Map<number, number>();
  const key = (u: number, v: number) => u * 4 * N + v;
  const add = (u: number, v: number, c: number) => capMap.set(key(u, v), (capMap.get(key(u, v)) ?? 0) + c);
  const open = (i: number) => tiles[i] !== TILE.WALL && tiles[i] !== TILE.ENTRANCE;
  const adj: number[][] = Array.from({ length: 2 * N }, () => []);
  const link = (u: number, v: number, c: number) => {
    add(u, v, c);
    if (!capMap.has(key(v, u))) capMap.set(key(v, u), 0);
    adj[u].push(v);
    adj[v].push(u);
  };
  for (let i = 0; i < N; i++) {
    if (!open(i)) continue;
    link(2 * i, 2 * i + 1, i === a || i === b ? cap : 1);
    const x = i % w;
    const z = (i / w) | 0;
    for (const [dx, dz] of D4) {
      const nx = x + dx;
      const nz = z + dz;
      if (nx < 0 || nz < 0 || nx >= w || nz >= h) continue;
      const j = nz * w + nx;
      if (open(j)) link(2 * i + 1, 2 * j, 1);
    }
  }
  const src = 2 * a + 1;
  const dst = 2 * b;
  let flow = 0;
  while (flow < cap) {
    const prev = new Int32Array(2 * N).fill(-1);
    prev[src] = src;
    const q = [src];
    for (let hd = 0; hd < q.length && prev[dst] < 0; hd++) {
      const u = q[hd];
      for (const v of adj[u]) {
        if (prev[v] >= 0 || (capMap.get(key(u, v)) ?? 0) <= 0) continue;
        prev[v] = u;
        q.push(v);
      }
    }
    if (prev[dst] < 0) break;
    for (let v = dst; v !== src; v = prev[v]) {
      const u = prev[v];
      capMap.set(key(u, v), capMap.get(key(u, v))! - 1);
      capMap.set(key(v, u), (capMap.get(key(v, u)) ?? 0) + 1);
    }
    flow++;
  }
  return flow;
}

type Candidate = ReturnType<typeof buildMaze>;

function judge(c: Candidate) {
  const { w, h, tiles, distFromEntrance: de } = c;
  const relicI = c.relic.z * w + c.relic.x;
  const entI = c.entrance.z * w + c.entrance.x;
  let maxD = 1;
  for (let i = 0; i < de.length; i++) if (de[i] > maxD) maxD = de[i];
  const pathLen = de[relicI];
  const route = mainRoute(w, de, relicI);
  const blocked = tiles.slice();
  for (const i of route) if (i !== relicI && i !== entI) blocked[i] = TILE.WALL;
  const altLen = bfs(w, h, blocked, c.entrance.x, c.entrance.z)[relicI];
  const routes = separateRoutes(w, h, tiles, entI, relicI, 4);
  const ok =
    pathLen >= TUNING.routeMin &&
    pathLen <= TUNING.routeMax &&
    pathLen >= maxD * TUNING.relicDepth &&
    routes >= 2 &&
    altLen > 0 &&
    altLen <= pathLen * TUNING.altMaxRatio;
  // prefer more routes, then a route length near the middle of the band
  const score = (ok ? 1000 : 0) + Math.min(routes, 3) * 100 - Math.abs(pathLen - (TUNING.routeMin + TUNING.routeMax) / 2);
  return { ok, score, routes, altLen, route, pathLen };
}

function placeTorches(c: Candidate, route: number[], fromRoute: Int32Array) {
  const { w, tiles } = c;
  const torches: { x: number; z: number; dx: number; dz: number }[] = [];
  const has = new Set<number>();
  const put = (i: number) => {
    if (has.has(i)) return;
    const x = i % w;
    const z = (i / w) | 0;
    // hang it on a neighbouring wall (varied by position so they don't all face one way)
    const walls = D4.filter(([dx, dz]) => tiles[(z + dz) * w + x + dx] === TILE.WALL);
    if (!walls.length) return;
    const [dx, dz] = walls[tileHash(x, z, 41) % walls.length];
    has.add(i);
    torches.push({ x, z, dx, dz });
  };
  const entI = c.entrance.z * w + c.entrance.x;
  const relicI = c.relic.z * w + c.relic.x;
  // breadcrumbs: every few tiles along the route, and wherever a side path branches off it
  let since = TUNING.torchEvery; // start counting from the relic end
  for (let k = 1; k < route.length - 1; k++) {
    const i = route[k];
    if (i === entI || i === relicI) continue;
    const x = i % w;
    const z = (i / w) | 0;
    let branches = 0;
    for (const [dx, dz] of D4) {
      const n = (z + dz) * w + x + dx;
      if (tiles[n] !== TILE.WALL && tiles[n] !== TILE.ENTRANCE && fromRoute[n] === 1) branches++;
    }
    since++;
    // a torch every `torchEvery` tiles, or earlier at a junction, but never closer than 4 apart
    if (since >= TUNING.torchEvery || (branches > 0 && since >= 4)) {
      put(i);
      since = 0;
    }
  }
  // a few off-route lights so side passages aren't pitch black
  for (const i of c.floors) {
    if (torches.length >= 12) break;
    if (fromRoute[i] < 3 || i === relicI) continue;
    if (tileHash(i % w, (i / w) | 0, 7) % 100 < 5) put(i);
  }
  return torches;
}

export function generateMaze(seedKey: string): MazeResult {
  let best: { c: Candidate; j: ReturnType<typeof judge>; attempt: number } | null = null;
  for (let attempt = 0; attempt < 60; attempt++) {
    const c = buildMaze(seedKey, attempt);
    const j = judge(c);
    if (!best || j.score > best.j.score) best = { c, j, attempt };
    // stop at the first variant with 3+ separate routes; settle for 2 after 30 tries
    if (j.ok && (j.routes >= 3 || attempt >= 30)) break;
  }
  const { c, j, attempt } = best!;
  const fromRoute = distFromSet(c.w, c.h, c.tiles, j.route);
  const torches = placeTorches(c, j.route, fromRoute);
  return {
    w: c.w,
    h: c.h,
    tiles: c.tiles,
    entrance: c.entrance,
    relic: c.relic,
    distFromEntrance: c.distFromEntrance,
    distFromRelic: c.distFromRelic,
    floors: c.floors,
    torches,
    route: j.route,
    fromRoute,
    routes: j.routes,
    altLen: j.altLen,
    attempt,
  };
}
