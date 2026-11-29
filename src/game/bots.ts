// Headless bots that play the real engine rules. Used by the balance sims (scripts/sim.ts)
// and in the game itself, to show how today's run compares with a crowd of bot delvers.
// Bots play real engine rules. "careful" explores until it sees the relic (no map
// knowledge), fights what blocks it, heals when low, then walks home over seen tiles.
// "greedy" also detours to every chest it has seen before taking the relic.
import { createGame, closeShrine, takeBargain, movePlayer, turnPlayer, attack, takeFromChest, closeChest, useItem, enemyAt, waitTurn, useAbility, hasLOS, trapAt, type GameState, type GameMode } from "./engine";
import { DIRS } from "./content";
import { TILE } from "./types";

export type Bot = "careful" | "greedy" | "sneak";

// Optional per-run personality: a seeded order to try directions in, so equally good
// choices (which corridor to explore first) differ from bot to bot.
let ORDER = [0, 1, 2, 3];
let HEAL_AT = 0.4;
function mulberry(a: number) {
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const idx = (s: GameState, x: number, z: number) => z * s.w + x;

function walkable(s: GameState, i: number, toExit: boolean) {
  const t = s.tiles[i];
  if (t === TILE.WALL || t === TILE.RUBBLE) return false;
  if (t === TILE.ENTRANCE) return toExit;
  return true;
}

/** BFS from player; returns first step direction toward the nearest tile satisfying goal, over allowed tiles. */
function stepToward(s: GameState, goal: (i: number) => boolean, allowed: (i: number) => boolean): number {
  const start = idx(s, s.player.x, s.player.z);
  const prev = new Int32Array(s.w * s.h).fill(-1);
  const firstDir = new Int8Array(s.w * s.h).fill(-1);
  const q = [start];
  prev[start] = start;
  for (let h = 0; h < q.length; h++) {
    const c = q[h];
    if (c !== start && goal(c)) return firstDir[c];
    const cx = c % s.w;
    const cz = (c / s.w) | 0;
    for (let k = 0; k < 4; k++) {
      const d = ORDER[(k + h) & 3];
      const nx = cx + DIRS[d].x;
      const nz = cz + DIRS[d].z;
      if (nx < 0 || nz < 0 || nx >= s.w || nz >= s.h) continue;
      const n = idx(s, nx, nz);
      if (prev[n] !== -1) continue;
      if (!allowed(n) && !goal(n)) continue;
      prev[n] = c;
      firstDir[n] = c === start ? d : firstDir[c];
      q.push(n);
    }
  }
  return -1;
}

/** Like stepToward, but routes around revealed armed traps when another way exists. */
let SNEAK = false;
function stepSafe(s: GameState, goal: (i: number) => boolean, allowed: (i: number) => boolean): number {
  if (SNEAK) {
    // give sleeping things you've spotted a wide berth when another way exists
    const danger = new Set<number>();
    for (const e of s.enemies) {
      if (!e.alive || e.awake || !s.seen[idx(s, e.x, e.z)]) continue;
      for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) danger.add(idx(s, e.x + dx, e.z + dz));
    }
    if (danger.size) {
      const d = stepToward(s, goal, (i) => allowed(i) && !danger.has(i));
      if (d >= 0) return d;
    }
  }
  const known = new Set(s.traps.filter((t) => t.armed && t.revealed).map((t) => idx(s, t.x, t.z)));
  if (known.size) {
    const d = stepToward(s, goal, (i) => allowed(i) && !known.has(i));
    if (d >= 0) return d;
  }
  return stepToward(s, goal, allowed);
}

/** Sensible ability use per class. Returns true if a turn (or free action) was taken. */
function tryAbility(s: GameState): boolean {
  if (s.abilityCd > 0) return false;
  if (s.cls === "explorer") return useAbility(s); // free: read the stone whenever it's ready
  if (s.cls === "wizard") {
    const target = s.enemies.some(
      (e) => e.alive && Math.hypot(e.x - s.player.x, e.z - s.player.z) <= 3.2 && hasLOS(s, s.player.x, s.player.z, e.x, e.z)
    );
    return target ? useAbility(s) : false;
  }
  if (s.cls === "gravedigger") {
    const f = DIRS[s.player.dir];
    const foe = s.enemies.find((e) => e.alive && e.x === s.player.x + f.x && e.z === s.player.z + f.z);
    return foe ? useAbility(s) : false;
  }
  if (s.cls === "rogue") {
    const f = DIRS[s.player.dir];
    const t = trapAt(s, s.player.x + f.x, s.player.z + f.z);
    return t && t.armed && t.revealed ? useAbility(s) : false;
  }
  return false;
}

function face(s: GameState, d: number) {
  while (s.player.dir !== d) turnPlayer(s, 1);
}

function heal(s: GameState) {
  if (s.player.hp > s.player.maxHp * HEAL_AT) return false;
  for (const pref of ["salve", "plate", "ward"]) {
    const slot = s.items.findIndex((it) => it?.id === pref);
    if (slot >= 0 && useItem(s, slot)) return true;
  }
  return false;
}

function pickChest(s: GameState, bot: Bot) {
  const c = s.openChest!;
  if (bot !== "greedy" && c.trap && c.trapKnown) {
    closeChest(s);
    c.opened = true; // don't keep reopening it as we pass
    return;
  }
  const order = ["ashward", "ward", "salve", "plate", "smoke", "whetstone", "ember", "oil", "coin"];
  const full = s.items.every((it) => it !== null);
  const instant = ["plate", "whetstone", "oil"];
  const options = full ? c.choices.filter((id) => instant.includes(id)) : [...c.choices];
  if (!options.length) {
    // pack full and nothing instant: leave it, and don't keep coming back
    closeChest(s);
    c.opened = true;
    return;
  }
  const pick = options.sort((a, b) => order.indexOf(a) - order.indexOf(b))[0];
  if (!takeFromChest(s, pick)) {
    // pack full: drop nothing, just leave it
    s.openChest = null;
  }
}

export interface Result {
  levelAtGuardian?: number;
  finalLevel?: number;
  date: string;
  cls: string;
  bot: Bot;
  pathLen: number;
  turns: number;
  descentTurns: number;
  won: boolean;
  cause: string;
  hpLeft: number;
  minGap: number;
  chests: number;
  kills: number;
  diedOnAscent: boolean;
  chestTraps: number;
  ascentTurns: number;
}

export let TRACE: ((s: GameState, note: string) => void) | null = null;
export function setTrace(f: typeof TRACE) { TRACE = f; }
export function play(date: string, bot: Bot, seed?: number, mode: GameMode = "daily", prebuilt?: GameState): Result {
  if (seed === undefined) {
    ORDER = [0, 1, 2, 3];
    HEAL_AT = 0.4;
  } else {
    const r = mulberry(seed * 7919 + 17);
    // Fisher-Yates: a random comparator in sort() gives different orders in different JS engines,
    // which made the same day's crowd come out differently on phones and in Node.
    ORDER = [0, 1, 2, 3];
    for (let i = ORDER.length - 1; i > 0; i--) {
      const j = Math.floor(r() * (i + 1));
      [ORDER[i], ORDER[j]] = [ORDER[j], ORDER[i]];
    }
    HEAL_AT = 0.3 + r() * 0.25;
  }
  const s = prebuilt ?? createGame(date, undefined, mode);
  const relicI = idx(s, s.maze.relic.x, s.maze.relic.z);
  const entI = s.tiles.findIndex((t) => t === TILE.ENTRANCE);
  let descentTurns = 0;
  let minGap = 999;
  SNEAK = bot === "sneak";
  let levelAtGuardian = 0;
  let guard = 0;
  while (s.status === "playing" && guard++ < 2000 && s.turn < 600) {
    TRACE?.(s, "loop");
    if (!levelAtGuardian && s.enemies.some((e) => e.kind === "guardian" && e.awake)) levelAtGuardian = s.player.level;
    if (s.openChest) {
      pickChest(s, bot);
      continue;
    }
    if (s.openShrine) {
      // greedy bots take the first bargain; the rest walk away
      if (bot === "greedy" && s.shrine) takeBargain(s, s.shrine.offers[0]);
      else closeShrine(s);
      continue;
    }
    if (heal(s)) continue;
    if (s.cls !== "rogue" && tryAbility(s)) continue;
    // fight anything adjacent
    let fought = false;
    for (let step = 1; step <= s.player.reach && !fought; step++) {
      for (let d = 0; d < 4; d++) {
        // reach: the whip strikes 2 tiles out if nothing solid is in between
        let clear = true;
        for (let k = 1; k < step; k++) {
          const t = s.tiles[idx(s, s.player.x + DIRS[d].x * k, s.player.z + DIRS[d].z * k)];
          if (t === TILE.WALL || t === TILE.RUBBLE || enemyAt(s, s.player.x + DIRS[d].x * k, s.player.z + DIRS[d].z * k)) clear = false;
        }
        if (!clear) continue;
        const e = enemyAt(s, s.player.x + DIRS[d].x * step, s.player.z + DIRS[d].z * step);
        if (e && e.alive && (bot !== "sneak" || e.awake)) {
          face(s, d);
          attack(s);
          fought = true;
          break;
        }
      }
    }
    if (fought) continue;

    let dir = -1;
    if (!s.relicTaken) {
      const seenWalk = (i: number) => s.seen[i] === 1 && walkable(s, i, false);
      if (bot === "greedy") {
        const unopened = new Set(s.chests.filter((c) => !c.opened && s.seen[idx(s, c.x, c.z)] && s.tiles[idx(s, c.x, c.z)] !== TILE.WALL).map((c) => idx(s, c.x, c.z)));
        if (unopened.size) dir = stepSafe(s, (i) => unopened.has(i), seenWalk);
      }
      if (dir < 0 && s.seen[relicI]) dir = stepSafe(s, (i) => i === relicI, seenWalk);
      if (dir < 0) {
        // explore: nearest seen walkable tile with an unseen neighbour
        const frontier = (i: number) => {
          if (!seenWalk(i)) return false;
          const x = i % s.w;
          const z = (i / s.w) | 0;
          for (let d = 0; d < 4; d++) {
            const nx = x + DIRS[d].x;
            const nz = z + DIRS[d].z;
            if (nx >= 0 && nz >= 0 && nx < s.w && nz < s.h && !s.seen[idx(s, nx, nz)]) return true;
          }
          return false;
        };
        dir = stepSafe(s, frontier, seenWalk);
      }
    } else {
      const gap = s.collapseDist[idx(s, s.player.x, s.player.z)] - s.collapseFrontier;
      if (s.collapseFrontier >= 0) minGap = Math.min(minGap, gap);
      if (gap <= 2) {
        const slot = s.items.findIndex((it) => it?.id === "ashward");
        if (slot >= 0 && useItem(s, slot)) continue;
      }
      dir = stepSafe(s, (i) => i === entI, (i) => s.seen[i] === 1 && walkable(s, i, true));
      if (dir < 0) dir = stepSafe(s, (i) => i === entI, (i) => walkable(s, i, true));
    }
    if (dir < 0) {
      waitTurn(s);
      continue;
    }
    // careful and greedy bots want the guardian's experience: they let it come to them rather
    // than stepping onto the relic under its nose. Sneak bots snatch it and run.
    if (!s.relicTaken && bot !== "sneak" && s.player.x + DIRS[dir].x === s.maze.relic.x && s.player.z + DIRS[dir].z === s.maze.relic.z && s.enemies.some((e) => e.alive && e.kind === "guardian")) {
      waitTurn(s);
      continue;
    }
    face(s, dir);
    if (s.cls === "rogue" && tryAbility(s)) continue;
    const before = s.turn;
    const wasTaken = s.relicTaken;
    movePlayer(s, "forward");
    if (!wasTaken && s.relicTaken) descentTurns = s.turn;
    if (s.turn === before && s.status === "playing" && !s.openChest) waitTurn(s);
  }
  return {
    date,
    cls: s.cls,
    bot,
    pathLen: s.maze.distFromEntrance[relicI],
    turns: s.turn,
    descentTurns,
    won: s.status === "won",
    cause: s.status === "won" ? "" : s.cause || (s.status === "playing" ? "timeout" : "?"),
    hpLeft: s.player.hp,
    minGap: minGap === 999 ? -1 : minGap,
    chests: s.stats.chests,
    kills: s.stats.kills,
    diedOnAscent: s.status === "lost" && s.relicTaken,
    levelAtGuardian,
    finalLevel: s.player.level,
    chestTraps: s.log.filter((l) => /never a chest|ceiling answers|nesting in it/.test(l.text)).length,
    ascentTurns: s.relicTaken ? s.turn - descentTurns : 0,
  };
}


/** A crowd of bot delvers on one day's maze, for the results screen. */
export function crowd(date: string, n = 120, mode: GameMode = "daily"): Result[] {
  const bots: Bot[] = ["careful", "greedy", "sneak"];
  const out: Result[] = [];
  for (let k = 0; k < n; k++) out.push(play(date, bots[k % 3], k + 1, mode));
  return out;
}
