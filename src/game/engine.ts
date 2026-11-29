import { mawLine, relicFor, type MawMoment } from "./lore";
import { TUNING } from "./tuning";
import { CLASSES, DIRS, ENEMIES, ITEMS, ITEM_LIST } from "./content";
import { bfs, generateMaze, idx, type MazeResult } from "./maze";
import { RNG, dayNumber } from "./rng";
import { BARGAINS, BARGAIN_IDS, MODS, activeMod, gauntletRelicKey, weekIndex, type BargainId, type ModId } from "./weekly";
import {
  TILE,
  type Awareness,
  type Chest,
  type ChestTrap,
  type ClassId,
  type Enemy,
  type EnemyKind,
  type FloatText,
  type HeldItem,
  type ItemId,
  type LogLine,
  type Trap,
  type TrapKind,
} from "./types";

export interface GameState {
  dateKey: string;
  cls: ClassId;
  maze: MazeResult;
  w: number;
  h: number;
  tiles: Uint8Array;
  seen: Uint8Array;
  lit: Uint8Array;
  player: {
    x: number;
    z: number;
    dir: number;
    hp: number;
    maxHp: number;
    dmg: number;
    reach: number;
    lantern: number;
    level: number;
    xp: number;
  };
  items: (HeldItem | null)[];
  turn: number;
  phase: "descent" | "ascent";
  relicTaken: boolean;
  collapseFrontier: number;
  collapseRate: number;
  collapseNext: number;
  collapseDist: Int32Array;
  enemies: Enemy[];
  traps: Trap[];
  chests: Chest[];
  log: LogLine[];
  status: "playing" | "won" | "lost";
  cause: string;
  openChest: Chest | null;
  bridgeUsed: boolean;
  brace: boolean;
  /** Sounds this turn, with where they came from (drained by the view). */
  sounds: { cue: string; x: number; z: number }[];
  /** Warrior's Last Stand: spent once a killing blow has been survived. */
  lastStandUsed: boolean;
  /** Ability uses left this run (-1 = unlimited, on a cooldown instead). */
  charges: number;
  /** Survey shows the way on the map until this turn. */
  surveyUntil: number;
  surveyPath: number[];
  /** The moving maze (way back only): the next shift, warned a turn ahead, and the next turn one is planned. */
  shift: { close: number; open: number; at: number } | null;
  shiftNext: number;
  /** Tiles that have moved, so the map can mark your memory of them as out of date. */
  shifted: number[];
  wardCharges: number;
  smokeTurns: number;
  abilityCd: number;
  floats: FloatText[];
  fx: { shake: number; hurt: number; pickup: number; collapsePulse: number };
  stats: { kills: number; chests: number; steps: number; deepest: number; relicTurn: number; hpTrail: number[]; snatched?: boolean; nerveXp?: number };
  rng: RNG;
  nextId: number;
  waves: number;
  /** New floor tiles seen, toward exploration XP. */
  explored: number;
  /** Old Maw: how often each moment has been voiced, and the latest big line for the screen. */
  maw: { said: Partial<Record<MawMoment, number>>; lastTaunt: number; caption: { id: number; text: string } | null };
  /** The daily run, the Sunday Gauntlet, or an endless run. */
  mode: GameMode;
  /** Endless runs: which floor, its theme, and how much tougher things are down here. */
  floor: number;
  theme: ThemeId | null;
  floorTier: number;
  keeperBonus: number;
  /** Endless runs: coins from kills, spent between floors. */
  gold: number;
  /** Bone Altar: extra healing on every salve (0.25 = +25%). */
  salveBoost?: number;
  /** The week's modifier, on the one or two days it strikes (never in the Gauntlet). */
  mod: ModId | null;
  /** A shrine to Old Maw: two bargains, each a gift with a price. One use. */
  shrine: { x: number; z: number; offers: BargainId[]; used: boolean } | null;
  openShrine: boolean;
  /** A lever on a wall (stand on x,z and push toward dir), and the sealed dead end it opens far away. */
  lever: { x: number; z: number; dir: number; pulled: boolean } | null;
  vault: { x: number; z: number } | null;
}

export type GameMode = "daily" | "gauntlet" | "endless";

// ---------------------------------------------------------------- endless runs (preview)
// Floors back to back. Each floor is a fresh random maze with a theme drawn from a shuffled bag;
// what you carry (health, level, upgrades, pack) goes down with you. The run ends when you die.

export type ThemeId = "ossuary" | "warrens" | "holds" | "drowned" | "gut";

export const THEMES: Record<ThemeId, { name: string; line: string; plan: { kind: EnemyKind; min: number; count: number }[]; traps: number; chests: number }> = {
  ossuary: {
    name: "The Ossuary",
    line: "Bones stacked to the ceiling. Some of them are listening.",
    plan: [
      { kind: "rat", min: 4, count: 1 },
      { kind: "bat", min: 6, count: 1 },
      { kind: "skeleton", min: 7, count: 3 },
    ],
    traps: 0,
    chests: 0,
  },
  warrens: {
    name: "The Warrens",
    line: "Something breeds down here. Lots of something.",
    plan: [
      { kind: "rat", min: 4, count: 4 },
      { kind: "bat", min: 5, count: 3 },
      { kind: "goblin", min: 10, count: 1 },
    ],
    traps: 0,
    chests: 1,
  },
  holds: {
    name: "The Goblin Holds",
    line: "Torches, snoring, and the smell of stolen food.",
    plan: [
      { kind: "rat", min: 4, count: 1 },
      { kind: "goblin", min: 6, count: 4 },
      { kind: "skeleton", min: 12, count: 1 },
    ],
    traps: 1,
    chests: 1,
  },
  drowned: {
    name: "The Drowned Halls",
    line: "Water to the ankle. The floor is lying to you.",
    plan: [
      { kind: "rat", min: 4, count: 2 },
      { kind: "bat", min: 6, count: 2 },
      { kind: "goblin", min: 8, count: 1 },
      { kind: "skeleton", min: 11, count: 1 },
    ],
    traps: 3,
    chests: 0,
  },
  gut: {
    name: "The Gut",
    line: "The walls are warm. The walls are breathing. Don't touch the green.",
    plan: [
      { kind: "worm", min: 5, count: 4 },
      { kind: "bat", min: 6, count: 2 },
      { kind: "skeleton", min: 9, count: 2 },
      { kind: "goblin", min: 12, count: 1 },
    ],
    traps: 0,
    chests: 1,
  },
};
export const THEME_IDS = Object.keys(THEMES) as ThemeId[];

/** How deep you are: each band of floors has its own places to fall into. */
export const BANDS: { id: "mouth" | "throat" | "gut"; name: string; from: number; len: number; themes: ThemeId[] }[] = [
  { id: "mouth", name: "The Mouth", from: 1, len: 8, themes: ["drowned", "warrens"] },
  { id: "throat", name: "The Throat", from: 9, len: 10, themes: ["ossuary", "holds"] },
  // the Gut has no bottom: its twists come round every ten floors
  { id: "gut", name: "The Gut", from: 19, len: 10, themes: ["gut"] },
];

export function bandFor(floor: number) {
  let b = BANDS[0];
  for (const x of BANDS) if (floor >= x.from) b = x;
  return b;
}

/** Is this floor halfway through its band, or the band's last floor? */
function twistFloor(f: number): boolean {
  const b = bandFor(f);
  const k = ((f - b.from) % b.len) + 1;
  return k === Math.floor(b.len / 2) || k === b.len;
}

/** Each band has a twist halfway down and on its last floor. Returns which twist in the run's order (0, 1, 2...), or null. */
export function modSlot(floor: number): number | null {
  let n = -1;
  for (let f = 1; f <= floor; f++) {
    if (twistFloor(f)) {
      n++;
      if (f === floor) return n;
    }
  }
  return null;
}

/** The place a floor falls into: one of its band's themes, not the same one twice running if there's a choice. */
export function themeForFloor(floor: number, prev: ThemeId | null, roll: number): ThemeId {
  const opts = bandFor(floor).themes;
  const pool = opts.length > 1 && prev ? opts.filter((t) => t !== prev) : opts;
  return pool[Math.floor(roll * pool.length) % pool.length];
}

/** What goes down the hole with you. */
export interface RunCarry {
  hp: number;
  maxHp: number;
  dmg: number;
  reach: number;
  lantern: number;
  level: number;
  xp: number;
  items: (HeldItem | null)[];
  gold: number;
}

export interface EndlessOpts {
  seed: string;
  floor: number;
  theme: ThemeId;
  carry: RunCarry | null;
  /** A band's middle and last floors carry one of the weekly modifiers. */
  mod?: ModId | null;
  /** Bone Altar upgrades, applied once at the top of a run. */
  perks?: { hp: number; gold: number; salve: boolean; salveBoost?: number };
}

export type RunUpgrade = (
  | { kind: "hp"; name: string; line: string }
  | { kind: "xp"; name: string; line: string }
  | { kind: "dmg"; name: string; line: string }
  | { kind: "item"; name: string; line: string; item: ItemId }
) & { price: number };

/** The pedlar's offers: health, experience, and two things for the pack. */
export function upgradeChoices(c: RunCarry, roll: () => number, floor = 1, discount = 0): RunUpgrade[] {
  const f = Math.max(1, floor);
  const out: RunUpgrade[] = [{ kind: "hp", name: "Vitality", line: "+5 max health, and 10 health back", price: 20 + 2 * f }];
  const need = xpToLevel("endless", c.level);
  out.push(
    need !== null
      ? { kind: "xp", name: "Insight", line: `A level: +${TUNING.hpPerLevel} max health, +${TUNING.dmgPerLevel} damage`, price: 26 + 3 * f }
      : { kind: "dmg", name: "Hard Lessons", line: "+3 damage", price: 28 + 3 * f }
  );
  const full = c.items.every((i) => i !== null);
  const pool = ITEM_LIST.filter((it) => (full ? it.instant : true));
  const picked: ItemId[] = [];
  for (let n = 0; n < 2; n++) {
    const bag: ItemId[] = [];
    for (const it of pool) if (!picked.includes(it.id)) for (let i = 0; i < it.weight; i++) bag.push(it.id);
    if (!bag.length) break;
    const item = bag[Math.floor(roll() * bag.length)];
    picked.push(item);
    out.push({ kind: "item", name: ITEMS[item].name, line: ITEMS[item].desc, item, price: ITEMS[item].instant ? 20 + 2 * f : 10 + f });
  }
  if (discount > 0) for (const u of out) u.price = Math.max(1, Math.round(u.price * (1 - discount)));
  return out;
}

/** What it costs to have the pedlar reroll his offers (dearer each time on the same rope). */
export function rerollPrice(floor: number, times: number, discount = 0): number {
  return Math.max(1, Math.round((6 + Math.max(1, floor) + 4 * times) * (1 - discount)));
}

export function applyRunUpgrade(c: RunCarry, u: RunUpgrade): RunCarry {
  if (c.gold < u.price) return c;
  const n: RunCarry = { ...c, gold: c.gold - u.price, items: c.items.map((i) => (i ? { ...i } : null)) };
  if (u.kind === "hp") {
    n.maxHp += 5;
    n.hp = Math.min(n.maxHp, n.hp + 10);
  } else if (u.kind === "xp") {
    const need = xpToLevel("endless", n.level);
    if (need !== null) {
      n.xp = Math.max(n.xp, need);
      n.level++;
      n.maxHp += TUNING.hpPerLevel;
      n.hp = Math.min(n.maxHp, n.hp + TUNING.hpPerLevel);
      n.dmg += TUNING.dmgPerLevel;
    }
  } else if (u.kind === "dmg") {
    n.dmg += 3;
  } else if (u.kind === "item") {
    const id = u.item;
    if (id === "oil") n.lantern = Math.min(6, n.lantern + 1);
    else if (id === "whetstone") n.dmg += 2;
    else if (id === "plate") {
      n.maxHp += 4;
      n.hp = Math.min(n.maxHp, n.hp + 4);
    } else {
      const slot = n.items.findIndex((i) => i === null);
      if (slot >= 0) n.items[slot] = { uid: nid(), id };
    }
  }
  return n;
}

export function carryOf(s: GameState): RunCarry {
  const p = s.player;
  // a floor's modifier stays on its floor
  const glass = s.mod === "glass";
  return {
    hp: p.hp,
    maxHp: glass ? p.maxHp + 4 : p.maxHp,
    dmg: glass ? p.dmg - 2 : p.dmg,
    reach: p.reach,
    lantern: s.mod === "lightless" ? p.lantern + 1 : p.lantern,
    level: p.level,
    xp: p.xp,
    items: s.items.map((i) => (i ? { ...i } : null)),
    gold: s.gold,
  };
}

/** Small, gentle floors first; bigger and meaner the deeper you go. */
const SIZES = [13, 15, 15, 17, 17, 19, 19, 21, 21, 23, 23, 25, 25, 27];
function floorPatch(floor: number, theme: ThemeId): Partial<typeof TUNING> {
  const f = Math.max(1, floor);
  const size = SIZES[Math.min(SIZES.length - 1, f - 1)];
  const k = (size - 13) / 2; // 0, 1, 2, ...
  const th = THEMES[theme];
  const grow = 0.5 + (f - 1) * 0.2;
  // the first floors only have vermin; goblins from floor 3, the dead from floor 4
  const allowed = (kind: EnemyKind) => (kind === "goblin" ? f >= 3 : kind === "skeleton" ? f >= 4 : kind === "worm" ? bandFor(f).id === "gut" : true);
  const plan = th.plan.map((p) => ({ ...p, kind: allowed(p.kind) ? p.kind : (p.kind === "skeleton" && f >= 3 ? "goblin" : "rat") as EnemyKind, count: Math.max(1, Math.round(p.count * grow)), min: Math.min(p.min, 3 + k * 2) }));
  return {
    mazeSize: size,
    rooms: Math.min(5, 1 + Math.floor(k / 1.5)),
    loops: 6 + k * 2,
    routeMin: 10 + k * 3,
    routeMax: 18 + k * 4,
    graceZone: Math.min(5, 3 + Math.floor(k / 2)),
    encounterSpacing: Math.min(4, 2 + Math.floor(k / 2)),
    traps: Math.min(12, 1 + Math.floor(f / 2) + (f >= 3 ? th.traps : 0)),
    chests: Math.min(6, 2 + Math.floor(f / 3) + th.chests),
    routeEncounters: Math.min(9, 2 + Math.floor(f / 2)),
    spawnPlan: plan,
    guardianHp: 10 + f * 7,
    guardianDmg: 2 + Math.floor(f / 2),
  };
}

/** The relic this run is after (the Gauntlet has its own). */
export function relicOf(s: { dateKey: string; mode?: GameMode }): ReturnType<typeof relicFor> {
  return relicFor(s.mode === "gauntlet" ? gauntletRelicKey(s.dateKey) : s.dateKey);
}

/** The Gauntlet: a bigger maze, more of everything, and a guardian that hits harder. */
const GAUNTLET: Partial<typeof TUNING> = {
  mazeSize: 23,
  rooms: 4,
  loops: 14,
  routeMin: 32,
  routeMax: 46,
  traps: 7,
  chests: 4,
  routeEncounters: 7,
  guardianHp: 40,
  guardianDmg: 5,
  spawnPlan: [
    { kind: "rat", min: 4, count: 3 },
    { kind: "bat", min: 6, count: 2 },
    { kind: "goblin", min: 8, count: 3 },
    { kind: "skeleton", min: 11, count: 2 },
  ],
};

function withTuning<T>(patch: Partial<typeof TUNING>, fn: () => T): T {
  const saved: Record<string, unknown> = {};
  const t = TUNING as unknown as Record<string, unknown>;
  for (const k of Object.keys(patch)) {
    saved[k] = t[k];
    t[k] = (patch as Record<string, unknown>)[k];
  }
  try {
    return fn();
  } finally {
    for (const k of Object.keys(saved)) t[k] = saved[k];
  }
}

export function classFor(dateKey: string, mode: GameMode = "daily"): ClassId {
  if (mode === "daily") return classForDate(dateKey);
  const order: ClassId[] = ["explorer", "wizard", "rogue", "warrior"];
  return order[((weekIndex(dateKey) % 4) + 4) % 4];
}

let uid = 1;
const nid = () => uid++;
/** After restoring a saved run, keep new ids clear of the ones already in it. */
export function bumpIds(above: number) {
  uid = Math.max(uid, above + 1);
}

export function classForDate(key: string): ClassId {
  const order: ClassId[] = ["warrior", "rogue", "wizard", "explorer"];
  const n = dayNumber(key);
  return order[((n % 4) + 4) % 4];
}

function passable(t: number) {
  return t !== TILE.WALL && t !== TILE.RUBBLE;
}

export function hasLOS(s: GameState, x0: number, z0: number, x1: number, z1: number): boolean {
  let dx = Math.abs(x1 - x0);
  let dz = Math.abs(z1 - z0);
  const sx = x0 < x1 ? 1 : -1;
  const sz = z0 < z1 ? 1 : -1;
  let err = dx - dz;
  let x = x0;
  let z = z0;
  let guard = 0;
  while (guard++ < 200) {
    if (x === x1 && z === z1) return true;
    const e2 = 2 * err;
    if (e2 > -dz) {
      err -= dz;
      x += sx;
    }
    if (e2 < dx) {
      err += dx;
      z += sz;
    }
    if (x === x1 && z === z1) return true;
    const t = s.tiles[idx(s.w, x, z)];
    if (t === TILE.WALL || t === TILE.RUBBLE) return false;
  }
  return false;
}

const STARTING_KIT: Record<ClassId, ItemId> = { warrior: "ward", rogue: "smoke", wizard: "ember", explorer: "ashward", gravedigger: "salve" };

export function createGame(dateKey: string, cls?: ClassId, mode: GameMode = "daily", endless?: EndlessOpts): GameState {
  if (mode === "gauntlet") return withTuning(GAUNTLET, () => buildGame(dateKey, cls ?? classFor(dateKey, mode), mode));
  if (mode === "endless" && endless) {
    const s = withTuning(floorPatch(endless.floor, endless.theme), () => buildGame(dateKey, cls, mode, `endless::${endless.seed}::${endless.floor}`, endless.mod ?? null));
    s.floor = endless.floor;
    s.theme = endless.theme;
    s.floorTier = Math.max(0, Math.floor((endless.floor - 3) / 2));
    s.keeperBonus = endless.floor <= 2 ? -7 : endless.floor <= 4 ? -4 : 0;
    // Survey is a map of the whole floor: over a long run one use per floor is plenty
    if (s.cls === "explorer") s.charges = Math.min(s.charges, 1);
    // deeper floors breed tougher things
    for (const e of s.enemies) {
      if (e.kind === "guardian") continue;
      e.hp = e.maxHp = e.maxHp + s.floorTier * 3;
      e.dmg += Math.floor(s.floorTier / 2);
      e.tier = s.floorTier;
    }
    s.salveBoost = endless.perks?.salveBoost ?? 0;
    const c = endless.carry;
    if (c) {
      const p = s.player;
      p.maxHp = c.maxHp;
      p.hp = Math.min(c.maxHp, c.hp + Math.ceil(c.maxHp * TUNING.restHeal)); // a breather on the way down
      p.dmg = c.dmg;
      p.reach = c.reach;
      p.lantern = c.lantern;
      p.level = c.level;
      p.xp = c.xp;
      s.items = c.items.map((i) => (i ? { ...i } : null));
      s.gold = c.gold;
      if (s.mod === "lightless") p.lantern = Math.max(1, p.lantern - 1);
      if (s.mod === "glass") {
        p.dmg += 2;
        p.maxHp = Math.max(8, p.maxHp - 4);
        p.hp = Math.min(p.hp, p.maxHp);
      }
    } else if (endless.perks) {
      const p = s.player;
      p.maxHp += endless.perks.hp;
      p.hp += endless.perks.hp;
      s.gold += endless.perks.gold;
      if (endless.perks.salve) addItem(s, "salve");
    }
    if (endless.theme === "gut") placeAcid(s, new RNG(`acid::${endless.seed}::${endless.floor}`));
    s.log.length = 0;
    pushLog(s, endless.floor === 1 ? `You drop into the dark.` : `You drop down the shaft. Floor ${endless.floor}.`, "plain");
    pushLog(s, `${THEMES[endless.theme].name}. ${THEMES[endless.theme].line}`, "arcane");
    if (s.mod) pushLog(s, `This floor: ${MODS[s.mod].name}. ${MODS[s.mod].blurb.replace(/[~^_*+=]/g, "").replace(" this week", " down here")}`, "bad");
    const band = bandFor(endless.floor);
    if (endless.floor > 1 && band.from === endless.floor) maw(s, band.id === "gut" ? "bandGut" : "bandThroat");
    else if (s.mod) maw(s, "omen");
    else if (endless.floor > 1) maw(s, "deeper");
    pushLog(s, `Take the relic, then reach the rope. It leads further down.`, "gold");
    return s;
  }
  return buildGame(dateKey, cls, mode);
}

/** The Gut: pools of green acid. Always in plain sight, never used up: walk round, or pay to wade through. */
function placeAcid(s: GameState, rng: RNG) {
  const busy = new Set<number>();
  for (const e of s.enemies) busy.add(idx(s.w, e.x, e.z));
  for (const c of s.chests) busy.add(idx(s.w, c.x, c.z));
  for (const tr of s.traps) busy.add(idx(s.w, tr.x, tr.z));
  busy.add(idx(s.w, s.maze.relic.x, s.maze.relic.z));
  busy.add(idx(s.w, s.player.x, s.player.z));
  if (s.shrine) busy.add(idx(s.w, s.shrine.x, s.shrine.z));
  if (s.lever) busy.add(idx(s.w, s.lever.x, s.lever.z));
  const de = s.maze.distFromEntrance;
  const spots: number[] = [];
  for (let i = 0; i < s.tiles.length; i++) if (s.tiles[i] === TILE.FLOOR && !busy.has(i) && de[i] > 3) spots.push(i);
  const n = Math.min(spots.length, TUNING.acidPools + Math.floor((s.floor - 19) / 2));
  for (const i of rng.shuffle(spots).slice(0, n)) s.traps.push({ id: nid(), kind: "acid", x: i % s.w, z: (i / s.w) | 0, dir: 0, armed: true, revealed: true });
}

function buildGame(dateKey: string, cls: ClassId | undefined, mode: GameMode, seedOverride?: string, modOverride?: ModId | null): GameState {
  const seedKey = seedOverride ?? (mode === "gauntlet" ? `gauntlet::${dateKey}` : dateKey);
  const maze = generateMaze(seedKey);
  const rng = new RNG(`run::${seedKey}`);
  const classId = cls ?? classForDate(dateKey);
  const def = CLASSES[classId];
  const w = maze.w;
  const h = maze.h;
  const tiles = maze.tiles.slice();

  const { x: spawnX, z: spawnZ, dir: spawnDir } = spawnPoint(maze, tiles);

  const s: GameState = {
    dateKey,
    cls: classId,
    maze,
    w,
    h,
    tiles,
    seen: new Uint8Array(w * h),
    lit: new Uint8Array(w * h),
    player: {
      x: spawnX,
      z: spawnZ,
      dir: spawnDir,
      hp: def.hp,
      maxHp: def.hp,
      dmg: def.dmg,
      reach: def.reach,
      lantern: 3,
      level: 1,
      xp: 0,
    },
    items: Array.from({ length: TUNING.packSlots }, () => null),
    turn: 0,
    phase: "descent",
    relicTaken: false,
    collapseFrontier: -1,
    collapseRate: TUNING.collapseRate,
    collapseNext: -1,
    collapseDist: maze.distFromRelic,
    enemies: [],
    traps: [],
    chests: [],
    log: [],
    status: "playing",
    cause: "",
    openChest: null,
    bridgeUsed: false,
    brace: false,
    sounds: [],
    lastStandUsed: false,
    charges: classId === "explorer" ? TUNING.surveyCharges : classId === "rogue" ? TUNING.disarmCharges : -1,
    surveyUntil: -1,
    surveyPath: [],
    shift: null,
    shiftNext: -1,
    shifted: [],
    wardCharges: 0,
    smokeTurns: 0,
    abilityCd: 0,
    floats: [],
    fx: { shake: 0, hurt: 0, pickup: 0, collapsePulse: 0 },
    stats: { kills: 0, chests: 0, steps: 0, deepest: 0, relicTurn: -1, hpTrail: [] },
    rng,
    nextId: 1,
    waves: 0,
    explored: 0,
    maw: { said: {}, lastTaunt: 0, caption: null },
    mode,
    floor: 1,
    theme: null,
    floorTier: 0,
    keeperBonus: 0,
    gold: 0,
    mod: modOverride !== undefined ? modOverride : mode === "daily" ? activeMod(dateKey)?.id ?? null : null,
    shrine: null,
    openShrine: false,
    lever: null,
    vault: null,
  };

  // ---------- populate (rules: design doc, "Dungeon & maze") ----------
  const relicIdx = idx(w, maze.relic.x, maze.relic.z);
  const de = maze.distFromEntrance;
  const fr = maze.fromRoute;
  const pathLen = de[relicIdx];
  const occupied = new Set<number>([relicIdx]);
  // grace zone: nothing hostile in the first few tiles off the stair
  const usable = maze.floors.filter((i) => i !== relicIdx && tiles[i] === TILE.FLOOR && de[i] >= TUNING.graceZone);
  const free = (i: number) => !occupied.has(i) && !s.traps.some((t) => idx(w, t.x, t.z) === i);

  // enemies come in groups (rats as a pack). The first `routeEncounters` groups are spread
  // along the main route (on it or one step off, spaced apart); the rest wait in side passages.
  const groups: { kind: EnemyKind; size: number; min: number }[] = [];
  for (const p of TUNING.spawnPlan) {
    if (p.kind === "rat") groups.push({ kind: "rat", size: p.count, min: p.min });
    else for (let k = 0; k < p.count; k++) groups.push({ kind: p.kind, size: 1, min: p.min });
  }
  const routeDepths: number[] = [];
  let routeLeft = TUNING.routeEncounters;
  for (const g of rng.shuffle(groups.slice())) {
    const onRoute = routeLeft > 0;
    const fits = (i: number) =>
      free(i) &&
      de[i] >= Math.max(TUNING.graceZone, g.min) &&
      (onRoute
        ? fr[i] <= 1 && de[i] <= pathLen - 3 && routeDepths.every((d) => Math.abs(d - de[i]) >= TUNING.encounterSpacing)
        : fr[i] >= 2);
    let lead = rng.shuffle(usable.filter(fits))[0];
    if (lead === undefined) lead = rng.shuffle(usable.filter((i) => free(i) && de[i] >= g.min))[0];
    if (lead === undefined) continue;
    if (onRoute && fr[lead] <= 1) {
      routeLeft--;
      routeDepths.push(de[lead]);
    }
    occupied.add(lead);
    s.enemies.push(makeEnemy(g.kind, lead % w, (lead / w) | 0, 0, "descent"));
    // the rest of the pack crowds in beside the leader
    for (let k = 1; k < g.size; k++) {
      const lx = lead % w;
      const lz = (lead / w) | 0;
      const spot = DIRS.map((d) => idx(w, lx + d.x, lz + d.z)).find((n) => tiles[n] === TILE.FLOOR && free(n) && n !== relicIdx && de[n] >= TUNING.graceZone);
      if (spot === undefined) break;
      occupied.add(spot);
      s.enemies.push(makeEnemy(g.kind, spot % w, (spot / w) | 0, 0, "descent"));
    }
  }

  // guardian in the reliquary
  {
    const spots: number[] = [];
    for (let dz = -1; dz <= 1; dz++)
      for (let dx = -1; dx <= 1; dx++) {
        if (dx === 0 && dz === 0) continue;
        const x = maze.relic.x + dx;
        const z = maze.relic.z + dz;
        if (x > 0 && z > 0 && x < w - 1 && z < h - 1 && tiles[idx(w, x, z)] !== TILE.WALL && free(idx(w, x, z))) spots.push(idx(w, x, z));
      }
    if (spots.length) {
      const gi = rng.pick(spots);
      occupied.add(gi);
      const g = makeEnemy("guardian", gi % w, (gi / w) | 0, 0, "descent");
      g.hp = g.maxHp = TUNING.guardianHp;
      g.dmg = TUNING.guardianDmg + TUNING.enemyDmgBonus;
      g.awake = false;
      s.enemies.push(g);
    }
  }

  // traps: at most `maxRouteTraps` on the main route; the rest punish wandering
  const trapKinds: TrapKind[] = (["spikes", "pit", "spikes", "dart", "pit", "dart", "spikes", "pit"] as TrapKind[]).slice(0, TUNING.traps);
  let routeTraps = 0;
  for (const kind of trapKinds) {
    const tryRoute = routeTraps < TUNING.maxRouteTraps && rng.chance(0.6);
    let i = rng.shuffle(usable.filter((n) => free(n) && (tryRoute ? fr[n] === 0 : fr[n] >= 1)))[0];
    if (i === undefined) i = rng.shuffle(usable.filter((n) => free(n) && fr[n] >= 1))[0];
    if (i === undefined) break;
    if (fr[i] === 0) routeTraps++;
    const x = i % w;
    const z = (i / w) | 0;
    let dir = 0;
    if (kind === "dart") {
      const open: number[] = [];
      for (let d = 0; d < 4; d++) {
        const nx = x + DIRS[d].x * 2;
        const nz = z + DIRS[d].z * 2;
        if (nx >= 0 && nz >= 0 && nx < w && nz < h && tiles[idx(w, nx, nz)] !== TILE.WALL) open.push(d);
      }
      dir = open.length ? rng.pick(open) : 0;
    }
    s.traps.push({ id: nid(), kind, x, z, dir, armed: true, revealed: false });
  }

  // chests: one freebie on the main route (between 30% and 70% of the way down),
  // the rest down side passages 2-8 tiles off the route, so each is a real detour
  const addChest = (i: number, mayTrap: boolean) => {
    occupied.add(i);
    const trap: ChestTrap | null = mayTrap && rng.chance(TUNING.trappedChestChance) ? rng.pick(["needle", "rockfall", "rats"] as ChestTrap[]) : null;
    s.chests.push({ id: nid(), x: i % w, z: (i / w) | 0, opened: false, choices: rollChestChoices(rng), trap, trapKnown: false });
  };
  {
    const lo = Math.round(pathLen * 0.3);
    const hi = Math.round(pathLen * 0.7);
    const i = rng.shuffle(usable.filter((n) => free(n) && fr[n] === 0 && de[n] >= lo && de[n] <= hi))[0];
    if (i !== undefined) addChest(i, false);
  }
  while (s.chests.length < TUNING.chests) {
    const i = rng.shuffle(usable.filter((n) => free(n) && fr[n] >= TUNING.chestDetourMin && fr[n] <= TUNING.chestDetourMax))[0];
    if (i === undefined) break;
    addChest(i, true);
  }

  // ---------- the week's modifier, the shrine, the lever and its vault ----------
  // A separate random stream, so these never shift where the monsters, traps and chests above land.
  const xr = new RNG(`extras::${seedKey}`);
  const mod = s.mod;
  if (mod === "lightless") s.player.lantern = 2;
  if (mod === "glass") {
    s.player.dmg += 2;
    s.player.maxHp = s.player.hp = Math.max(8, s.player.maxHp - 4);
  }
  if (mod === "brittle") s.collapseRate = TUNING.collapseRate * 0.75;
  if (mod === "restless")
    for (let k = 0; k < 2; k++) {
      const i = xr.shuffle(usable.filter((n) => free(n) && fr[n] >= 1 && de[n] >= 11))[0];
      if (i === undefined) break;
      occupied.add(i);
      s.enemies.push(makeEnemy("skeleton", i % w, (i / w) | 0, 0, "descent"));
    }
  if (mod === "hungry")
    for (let k = 0; k < 3; k++) {
      const i = xr.shuffle(usable.filter((n) => free(n) && fr[n] >= 1))[0];
      if (i === undefined) break;
      occupied.add(i);
      s.traps.push({ id: nid(), kind: k === 1 ? "pit" : "spikes", x: i % w, z: (i / w) | 0, dir: 0, armed: true, revealed: false });
    }
  if (mod === "generous")
    for (let k = 0; k < 2; k++) {
      const i = xr.shuffle(usable.filter((n) => free(n) && fr[n] >= TUNING.chestDetourMin && fr[n] <= TUNING.chestDetourMax))[0];
      if (i === undefined) break;
      addChest(i, true);
    }

  const taken = (i: number) => occupied.has(i) || s.traps.some((t) => idx(w, t.x, t.z) === i) || s.chests.some((c) => idx(w, c.x, c.z) === i) || s.enemies.some((e) => idx(w, e.x, e.z) === i);
  const exitsOf = (i: number) => DIRS.filter((d) => tiles[i + d.x + d.z * w] !== TILE.WALL).length;
  const wallDirs = (i: number) => [0, 1, 2, 3].filter((d) => tiles[i + DIRS[d].x + DIRS[d].z * w] === TILE.WALL);
  const spawnI = idx(w, spawnX, spawnZ);

  // the vault: a dead end off the beaten path, sealed with stone and a chest behind it
  const vaults = xr.shuffle(usable.filter((i) => tiles[i] === TILE.FLOOR && exitsOf(i) === 1 && fr[i] >= 2 && !taken(i) && i !== spawnI));
  for (const v of vaults) {
    const dist = walkDist(s, v);
    // the lever: on a wall near the main route, a long walk from the vault, never within sight of it
    const levers = xr.shuffle(
      usable.filter((i) => tiles[i] === TILE.FLOOR && fr[i] <= 2 && dist[i] >= 14 && !taken(i) && i !== spawnI && wallDirs(i).length > 0 && !hasLOS(s, i % w, (i / w) | 0, v % w, (v / w) | 0))
    );
    if (!levers.length) continue;
    const L = levers[0];
    s.lever = { x: L % w, z: (L / w) | 0, dir: xr.pick(wallDirs(L)), pulled: false };
    s.vault = { x: v % w, z: (v / w) | 0 };
    occupied.add(v);
    occupied.add(L);
    s.chests.push({ id: nid(), x: v % w, z: (v / w) | 0, opened: false, choices: rollChestChoices(xr), trap: null, trapKnown: false });
    tiles[v] = TILE.WALL;
    break;
  }

  // the shrine: set against a wall a little way off the route
  {
    const spots = xr.shuffle(usable.filter((i) => tiles[i] === TILE.FLOOR && fr[i] >= 1 && fr[i] <= 6 && de[i] >= TUNING.graceZone + 2 && !taken(i) && !occupied.has(i) && i !== spawnI && wallDirs(i).length >= 2));
    const i = spots[0];
    if (i !== undefined) {
      occupied.add(i);
      s.shrine = { x: i % w, z: (i / w) | 0, offers: xr.sample(BARGAIN_IDS.slice(), 2), used: false };
    }
  }

  // starting kit
  // every hero starts with a heal and one tool of their trade; the third slot is for what you find
  s.items[0] = { uid: nid(), id: "salve" };
  s.items[1] = { uid: nid(), id: STARTING_KIT[classId] };

  pushLog(s, mode === "gauntlet" ? `The Gauntlet. Deeper, meaner, and only today.` : `You drop off the ladder into the dark.`, "plain");
  if (mod) pushLog(s, `Today: ${MODS[mod].name}.`, "arcane");
  pushLog(s, `It waits below: ${relicOf(s).name}.`, "gold");
  pushLog(s, `Find it. Then run.`, "gold");
  reveal(s);
  return s;
}

function rollChestChoices(rng: RNG): ItemId[] {
  const bag: ItemId[] = [];
  for (const it of ITEM_LIST) for (let i = 0; i < it.weight; i++) bag.push(it.id);
  const out: ItemId[] = [];
  let guard = 0;
  while (out.length < 3 && guard++ < 200) {
    const pick = rng.pick(bag);
    if (!out.includes(pick)) out.push(pick);
  }
  return out;
}

function makeEnemy(kind: EnemyKind, x: number, z: number, tier: number, born: "descent" | "ascent"): Enemy {
  const def = ENEMIES[kind];
  const hp = def.hp + tier * 3;
  return {
    id: nid(),
    kind,
    x,
    z,
    hp,
    maxHp: hp,
    dmg: def.dmg + tier + TUNING.enemyDmgBonus,
    alive: true,
    born,
    tier,
    cd: 0,
    reassembled: false,
    hitFlash: 0,
    bob: Math.random() * Math.PI * 2,
    reviveAt: -1,
    awake: born === "ascent" && kind !== "guardian",
    burrowed: kind === "worm" && born === "descent",
    alert: born === "ascent" ? 8 : 0,
    lunge: 0,
    sus: 0,
    sees: false,
    lastX: x,
    lastZ: z,
  };
}

/** Queue a sound for the view to play, placed at a tile (defaults to the player). */
export function sound(s: GameState, cue: string, x = s.player.x, z = s.player.z) {
  if (s.sounds.length < 24) s.sounds.push({ cue, x, z });
}

export function pushLog(s: GameState, text: string, tone: LogLine["tone"] = "plain") {
  s.log.push({ id: nid(), text, tone });
  if (s.log.length > 40) s.log.shift();
}

function float(s: GameState, x: number, z: number, text: string, color: string, y = 0.9) {
  s.floats.push({ x, z, y, text, color, life: 1, max: 1 });
  if (s.floats.length > 24) s.floats.shift();
}

export function reveal(s: GameState) {
  const r = Math.max(s.player.lantern + 2, 5);
  const px = s.player.x;
  const pz = s.player.z;
  for (let z = pz - r; z <= pz + r; z++) {
    for (let x = px - r; x <= px + r; x++) {
      if (x < 0 || z < 0 || x >= s.w || z >= s.h) continue;
      const d = Math.hypot(x - px, z - pz);
      if (d > r) continue;
      if (!hasLOS(s, px, pz, x, z)) continue;
      const si = idx(s.w, x, z);
      if (!s.seen[si] && s.tiles[si] !== TILE.WALL) {
        s.explored++;
        if (s.explored % TUNING.exploreTilesPerXp === 0) gainXp(s, 1, px, pz, true);
      }
      s.seen[si] = 1;
    }
  }
  // rogue's fingers, on chests too
  for (const c of s.chests) {
    if (c.opened || !c.trap) continue;
    const d = Math.max(Math.abs(c.x - px), Math.abs(c.z - pz));
    if (s.cls === "rogue" && d <= 1 && !c.trapKnown) {
      c.trapKnown = true;
      pushLog(s, `Your fingers find a wire in the lid. It's trapped.`, "bad");
    }
  }
  // rogue's fingers
  for (const t of s.traps) {
    if (!t.armed) continue;
    const d = Math.max(Math.abs(t.x - px), Math.abs(t.z - pz));
    if (s.cls === "rogue" && d <= 1 && !t.revealed) {
      t.revealed = true;
      pushLog(s, `Your fingers find a ${t.kind === "dart" ? "dart tube" : t.kind === "spikes" ? "spike plate" : "pit catch"}.`, "bad");
    }
  }
}

export function enemyAt(s: GameState, x: number, z: number): Enemy | undefined {
  return s.enemies.find((e) => e.alive && e.x === x && e.z === z);
}
export function trapAt(s: GameState, x: number, z: number): Trap | undefined {
  return s.traps.find((t) => t.x === x && t.z === z);
}
export function chestAt(s: GameState, x: number, z: number): Chest | undefined {
  return s.chests.find((c) => c.x === x && c.z === z);
}
export function tileAt(s: GameState, x: number, z: number): number {
  if (x < 0 || z < 0 || x >= s.w || z >= s.h) return TILE.WALL;
  return s.tiles[idx(s.w, x, z)];
}

// ------------------------------------------------------------------ actions

export function turnPlayer(s: GameState, delta: number) {
  if (s.status !== "playing" || s.openChest || s.openShrine) return false;
  s.player.dir = (s.player.dir + delta + 4) % 4;
  reveal(s);
  return true;
}

export type MoveKind = "forward" | "back" | "left" | "right";

export function movePlayer(s: GameState, kind: MoveKind): boolean {
  if (s.status !== "playing" || s.openChest || s.openShrine) return false;
  const f = DIRS[s.player.dir];
  const r = DIRS[(s.player.dir + 1) % 4];
  let dx = 0;
  let dz = 0;
  if (kind === "forward") {
    dx = f.x;
    dz = f.z;
  } else if (kind === "back") {
    dx = -f.x;
    dz = -f.z;
  } else if (kind === "left") {
    dx = -r.x;
    dz = -r.z;
  } else {
    dx = r.x;
    dz = r.z;
  }
  const nx = s.player.x + dx;
  const nz = s.player.z + dz;
  const t = tileAt(s, nx, nz);

  const foe = enemyAt(s, nx, nz);
  if (foe) {
    strike(s, foe);
    endTurn(s);
    return true;
  }
  if (t === TILE.WALL) {
    const lv = s.lever;
    if (lv && !lv.pulled && s.player.x === lv.x && s.player.z === lv.z && nx === lv.x + DIRS[lv.dir].x && nz === lv.z + DIRS[lv.dir].z) {
      pullLever(s);
      endTurn(s);
      return true;
    }
    pushLog(s, `Cold stone. No way through.`, "plain");
    return false;
  }
  if (t === TILE.RUBBLE) {
    pushLog(s, `Collapsed rock chokes the way.`, "bad");
    return false;
  }
  if (t === TILE.ENTRANCE) {
    if (s.relicTaken) {
      s.player.x = nx;
      s.player.z = nz;
      s.status = "won";
      s.cause = "You came back up with it.";
      pushLog(s, s.mode === "endless" ? `You grab the rope. The shaft goes down, not up.` : `Daylight. The relic is yours.`, "gold");
      maw(s, "win");
      return true;
    }
    pushLog(s, s.mode === "endless" ? `The rope down. Not without the relic.` : `The ladder up. Not without the relic.`, "plain");
    return false;
  }

  s.player.x = nx;
  s.player.z = nz;
  s.stats.steps++;
  s.stats.deepest = Math.max(s.stats.deepest, s.maze.distFromEntrance[idx(s.w, nx, nz)]);
  reveal(s);

  // Old Maw notices you more the deeper you go
  if (!s.relicTaken) {
    const depth = s.maze.distFromEntrance[idx(s.w, nx, nz)] / Math.max(1, s.maze.distFromEntrance[idx(s.w, s.maze.relic.x, s.maze.relic.z)]);
    if (depth >= 0.4) maw(s, "whisper", true);
    if (depth >= 0.8) maw(s, "curious", true);
  }

  // relic pickup
  if (!s.relicTaken && nx === s.maze.relic.x && nz === s.maze.relic.z) takeRelic(s);

  // traps
  const trap = trapAt(s, nx, nz);
  if (trap && trap.armed) springTrap(s, trap);

  if (s.lever && !s.lever.pulled && nx === s.lever.x && nz === s.lever.z) {
    const side = (s.lever.dir - s.player.dir + 4) % 4;
    pushLog(s, `A lever juts from the wall ${["ahead", "to your right", "behind you", "to your left"][side]}. Walk into it to pull.`, "arcane");
  }
  if (s.shrine && !s.shrine.used && nx === s.shrine.x && nz === s.shrine.z) {
    s.openShrine = true;
    pushLog(s, `A shrine to Old Maw. It wants something.`, "arcane");
  }

  const chest = chestAt(s, nx, nz);
  if (chest && !chest.opened) {
    s.openChest = chest;
    pushLog(s, `A banded chest, half-buried in grit.`, "gold");
  }

  endTurn(s);
  return true;
}

function springTrap(s: GameState, trap: Trap) {
  trap.revealed = true;
  // Explorer's Sure-footed: traps bite half as hard, and a pit never costs the extra beat
  const sure = s.cls === "explorer";
  const hurt = (n: number) => (sure ? Math.ceil(n / 2) : n);
  if (trap.kind === "acid") {
    pushLog(s, sure ? `Acid hisses at your boots. You step light and quick.` : `Acid eats through your boots.`, "bad");
    damagePlayer(s, hurt(TUNING.acidDmg), "acid");
    return;
  }
  if (trap.kind === "pit") {
    trap.armed = false;
    pushLog(s, sure ? `The floor gives. You catch the edge and roll clear.` : `The floor gives. You drop, and haul yourself out.`, "bad");
    damagePlayer(s, hurt(2), "a pit");
    if (!sure) s.turn++; // climbing out costs the extra beat
  } else if (trap.kind === "spikes") {
    pushLog(s, sure ? `Iron teeth punch up. You're already half off the plate.` : `Iron teeth punch up through the flagstones.`, "bad");
    damagePlayer(s, hurt(3), "spikes");
  } else {
    pushLog(s, sure ? `A dart spits out of the wall. It only grazes you.` : `A dart spits out of the wall.`, "bad");
    damagePlayer(s, hurt(2), "a dart");
    trap.armed = false;
  }
}

export function attack(s: GameState): boolean {
  if (s.status !== "playing" || s.openChest || s.openShrine) return false;
  const f = DIRS[s.player.dir];
  for (let step = 1; step <= s.player.reach; step++) {
    const x = s.player.x + f.x * step;
    const z = s.player.z + f.z * step;
    const t = tileAt(s, x, z);
    if (t === TILE.WALL || t === TILE.RUBBLE) break;
    const foe = enemyAt(s, x, z);
    if (foe) {
      strike(s, foe);
      endTurn(s);
      return true;
    }
  }
  // nothing to hit: interact with what you're standing on / facing
  const here = chestAt(s, s.player.x, s.player.z);
  if (here && !here.opened) {
    s.openChest = here;
    pushLog(s, `A banded chest, half-buried in grit.`, "gold");
    return false;
  }
  const x = s.player.x + f.x;
  const z = s.player.z + f.z;
  const chest = chestAt(s, x, z);
  if (chest && !chest.opened) {
    s.openChest = chest;
    pushLog(s, `A banded chest, half-buried in grit.`, "gold");
    return false;
  }
  pushLog(s, `You swing at nothing. The dark does not flinch.`, "plain");
  return false;
}

function strike(s: GameState, foe: Enemy, mult = 1): boolean {
  const def = ENEMIES[foe.kind];
  let dmg = (s.player.dmg + (s.rng.next() < 0.22 ? 2 : 0)) * mult;
  const unaware = !foe.awake;
  if (s.cls === "rogue" && unaware) dmg *= 2;
  foe.hp -= dmg;
  foe.hitFlash = 1;
  foe.awake = true;
  foe.burrowed = false;
  foe.alert = 8;
  foe.lastX = s.player.x;
  foe.lastZ = s.player.z;
  makeNoise(s, 3);
  s.fx.shake = Math.max(s.fx.shake, 0.45);
  float(s, foe.x, foe.z, `-${dmg}`, "#ffd9a0", 1.05);
  if (foe.hp <= 0) {
    foe.alive = false;
    s.stats.kills++;
    kindle(s, 1);
    onKill(s, foe);
    pushLog(s, `The ${def.name.toLowerCase()} comes apart.`, "good");
    if (foe.kind === "skeleton" && !foe.reassembled && s.cls !== "gravedigger") {
      foe.reassembled = true;
      foe.reviveAt = s.phase === "ascent" ? s.turn + 6 : -2; // -2 => wakes when the collapse starts
      pushLog(s, `The bones lie still. For now.`, "arcane");
    }
    if (foe.kind === "guardian") {
      pushLog(s, `The guardian folds inward and is only stone again.`, "gold");
      maw(s, "guardianFalls", true);
    }
    return true;
  } else {
    pushLog(s, unaware ? `It never saw you. ${dmg} straight into the ${def.name.toLowerCase()}.` : `You open the ${def.name.toLowerCase()} for ${dmg}.`, "plain");
    if (foe.kind === "goblin" && foe.hp <= foe.maxHp * 0.4) pushLog(s, `The goblin breaks and runs.`, "plain");
  }
  return false;
}

function takeRelic(s: GameState) {
  s.relicTaken = true;
  s.stats.relicTurn = s.turn;
  s.phase = "ascent";
  s.collapseFrontier = -1;
  s.collapseNext = s.turn + TUNING.collapseDelay; // a breath before the ceiling starts walking
  s.shiftNext = TUNING.mazeShifts ? s.turn + TUNING.shiftFirst : -1;
  s.fx.collapsePulse = 1;
  s.fx.shake = 1;
  if (guardianStands(s)) {
    // snatched from under the guardian: no fight, no experience, and it will follow you out
    s.stats.snatched = true;
    pushLog(s, `You lift the relic from under the guardian's nose. The floor cracks.`, "gold");
    float(s, s.player.x, s.player.z, "SNATCHED", "#ffc94d", 1.5);
    // nerve is worth something: half what the fight would have taught you
    const g0 = s.enemies.find((e) => e.alive && e.kind === "guardian");
    if (g0) {
      s.stats.nerveXp = Math.round(killXp(g0) / 2);
      gainXp(s, s.stats.nerveXp, s.player.x, s.player.z);
    }
    if (s.mode === "endless") {
      const g = TUNING.snatchGold + 2 * s.floorTier;
      s.gold += g;
      float(s, s.player.x, s.player.z, `+${g}g`, "#ffd27a", 1);
    }
    maw(s, "snatched", true);
    for (const e of s.enemies) if (e.alive && e.kind === "guardian") e.awake = true;
  } else {
    pushLog(s, `You lift the relic. The floor cracks.`, "gold");
    maw(s, "taken", true);
  }
  s.maw.lastTaunt = s.turn;
  pushLog(s, `The reliquary is coming down. Run for the ladder.`, "bad");
  // the crack wakes whatever is close enough to hear it
  for (const e of s.enemies) {
    if (!e.alive && e.reviveAt === -2) e.reviveAt = s.turn + 2;
    if (e.alive && Math.hypot(e.x - s.player.x, e.z - s.player.z) <= 8) {
      e.awake = true;
      e.alert = 10;
      e.lastX = s.player.x;
      e.lastZ = s.player.z;
    }
  }
  spawnAscentWave(s, TUNING.relicWave);
  spawnKeeper(s);
}

/** The Keeper rises near the way out, between you and the ladder, and comes for you. */
function spawnKeeper(s: GameState) {
  const de = s.maze.distFromEntrance;
  const pd = de[idx(s.w, s.player.x, s.player.z)];
  const cands: number[] = [];
  for (let i = 0; i < s.tiles.length; i++) {
    if (s.tiles[i] !== TILE.FLOOR) continue;
    if (de[i] < TUNING.keeperMin || de[i] > TUNING.keeperMax || de[i] >= pd - 4) continue;
    const x = i % s.w, z = (i / s.w) | 0;
    if (enemyAt(s, x, z) || chestAt(s, x, z) || trapAt(s, x, z)) continue;
    cands.push(i);
  }
  if (!cands.length) return;
  // prefer the main route home, so it stands in the way rather than off to one side
  const onRoute = cands.filter((i) => s.maze.fromRoute[i] === 0);
  const pool = onRoute.length ? onRoute : cands;
  const i = pool[s.rng.int(pool.length)];
  const k = makeEnemy("keeper", i % s.w, (i / s.w) | 0, 0, "ascent");
  k.hp = k.maxHp = Math.max(6, TUNING.keeperHp + s.floorTier * 3 + s.keeperBonus);
  k.dmg += Math.floor(s.floorTier / 2);
  k.awake = true;
  s.enemies.push(k);
  pushLog(s, `Near the ladder, something stands up that wasn't there before.`, "bad");
  sound(s, "keeperRise", k.x, k.z);
  maw(s, "keeper", true);
}

function spawnAscentWave(s: GameState, count: number) {
  // walk the shortest route from the relic to the stair and seed it with trouble
  const path: number[] = [];
  let cur = idx(s.w, s.maze.relic.x, s.maze.relic.z);
  let guard = 0;
  while (guard++ < 4000) {
    path.push(cur);
    const cx = cur % s.w;
    const cz = (cur / s.w) | 0;
    if (cx === s.maze.entrance.x && cz === s.maze.entrance.z) break;
    let best = -1;
    let bestD = s.maze.distFromEntrance[cur];
    for (let d = 0; d < 4; d++) {
      const nx = cx + DIRS[d].x;
      const nz = cz + DIRS[d].z;
      const ni = idx(s.w, nx, nz);
      const dd = s.maze.distFromEntrance[ni];
      if (dd >= 0 && dd < bestD) {
        bestD = dd;
        best = ni;
      }
    }
    if (best < 0) break;
    cur = best;
  }
  // Waves rotate through the bestiary and land AHEAD of the player, between
  // them and the stair, so the way out is contested rather than chased.
  const kinds = TUNING.waveKinds;
  const pd = s.maze.distFromEntrance[idx(s.w, s.player.x, s.player.z)];
  const ahead = path.filter((pi) => {
    const d = s.maze.distFromEntrance[pi];
    return d >= 2 && d <= pd - 3;
  });
  let placed = 0;
  for (let k = 0; k < count && ahead.length; k++) {
    const frac = 0.3 + (k / Math.max(1, count)) * 0.5;
    const pi = ahead[Math.min(ahead.length - 1, Math.floor(ahead.length * frac))];
    const x = pi % s.w;
    const z = (pi / s.w) | 0;
    if (enemyAt(s, x, z) || (x === s.player.x && z === s.player.z)) continue;
    if (!passable(s.tiles[pi])) continue;
    // tougher the closer to the stair: the Maw guards its door
    const tier = TUNING.waveTier + s.floorTier + (s.maze.distFromEntrance[pi] < path.length / 3 ? 1 : 0);
    const kind = kinds[s.waves % kinds.length];
    s.waves++;
    const e = makeEnemy(kind, x, z, tier, "ascent");
    e.hp = e.maxHp = ENEMIES[e.kind].hp + tier * 2;
    e.dmg = ENEMIES[e.kind].dmg + Math.floor(tier / 2) + TUNING.enemyDmgBonus;
    e.awake = true;
    e.alert = 10;
    e.lastX = s.player.x;
    e.lastZ = s.player.z;
    s.enemies.push(e);
    placed++;
  }
  if (placed) pushLog(s, `Something new moves between you and the ladder.`, "bad");
}

// ------------------------------------------------------------------ damage

export function damagePlayer(s: GameState, amount: number, source: string) {
  if (s.status !== "playing") return;
  let dmg = amount;
  if (s.brace) {
    s.brace = false;
    pushLog(s, `The shield takes it. Nothing gets through.`, "good");
    sound(s, "block");
    float(s, s.player.x, s.player.z, "BLOCK", "#b8c4d0", 1.2);
    return;
  }
  if (s.wardCharges > 0) {
    s.wardCharges--;
    pushLog(s, `The ward stone drinks the blow. ${s.wardCharges} left.`, "arcane");
    float(s, s.player.x, s.player.z, "WARD", "#59a5ff", 1.2);
    return;
  }
  if (s.cls === "warrior" && TUNING.warriorArmor > 0) dmg = Math.max(1, dmg - TUNING.warriorArmor);
  s.player.hp -= dmg;
  s.fx.hurt = 1;
  s.fx.shake = Math.max(s.fx.shake, 0.8);
  float(s, s.player.x, s.player.z, `-${dmg}`, "#ff6a3d", 1.25);
  pushLog(s, `−${dmg} health: ${source}.`, "bad");
  if (s.player.hp <= 0 && s.cls === "warrior" && !s.lastStandUsed) {
    // Last Stand: once a run, the killing blow leaves you on your feet
    s.lastStandUsed = true;
    s.player.hp = 1;
    s.fx.shake = 1;
    float(s, s.player.x, s.player.z, "UNBROKEN", "#ffd27a", 1.5);
    pushLog(s, `That should have killed you. It didn't.`, "gold");
    sound(s, "laststand");
    return;
  }
  if (s.player.hp <= 0) {
    s.player.hp = 0;
    s.status = "lost";
    s.cause = `Killed by ${source}.`;
    maw(s, "lose");
  } else if (s.player.hp <= s.player.maxHp * 0.3) maw(s, "hurt", true);
}

// ------------------------------------------------------------------ turn end

function endTurn(s: GameState) {
  if (s.status !== "playing") return;
  s.stats.hpTrail.push(s.player.hp);
  s.turn++;
  if (s.smokeTurns > 0) s.smokeTurns--;
  if (s.abilityCd > 0) s.abilityCd--;

  enemiesAct(s);
  s.brace = false;
  if (s.status !== "playing") return;
  if (!s.relicTaken && s.player.x === s.maze.relic.x && s.player.z === s.maze.relic.z) takeRelic(s);

  if (s.relicTaken) {
    if (s.collapseNext >= 0 && s.turn >= s.collapseNext) {
      advanceCollapse(s);
      // a fractional rate (Brittle Stone: 1.5) alternates between the two whole numbers around it
      s.collapseNext = s.turn + (Number.isInteger(s.collapseRate) ? s.collapseRate : s.collapseFrontier % 2 ? Math.ceil(s.collapseRate) : Math.floor(s.collapseRate));
    }
    if (s.status !== "playing") return;
    if (s.turn % TUNING.waveEvery === 0 && s.enemies.filter((e) => e.alive).length < TUNING.waveCap) spawnAscentWave(s, 1);
    mazeShift(s);
  }
  reveal(s);
}

// ---------------------------------------------------------------- the moving maze
// On the way back the Maw rearranges itself: a side passage grinds shut, a dead end opens.
// Every change is warned a turn ahead, never touches your direct line home, and the ladder
// always stays reachable.

const SD4: [number, number][] = [[0, -1], [1, 0], [0, 1], [-1, 0]];

function ladderIndex(s: GameState): number {
  return s.tiles.indexOf(TILE.ENTRANCE);
}

/** BFS distances over walkable tiles (rubble and walls block), optionally treating one tile as wall. */
function walkDist(s: GameState, from: number, blocked = -1): Int32Array {
  const dist = new Int32Array(s.w * s.h).fill(-1);
  dist[from] = 0;
  const q = [from];
  for (let h = 0; h < q.length; h++) {
    const c = q[h];
    const cx = c % s.w, cz = (c / s.w) | 0;
    for (const [dx, dz] of SD4) {
      const nx = cx + dx, nz = cz + dz;
      if (nx < 0 || nz < 0 || nx >= s.w || nz >= s.h) continue;
      const n = nz * s.w + nx;
      if (n === blocked || dist[n] !== -1) continue;
      const t = s.tiles[n];
      if (t === TILE.WALL || t === TILE.RUBBLE) continue;
      dist[n] = dist[c] + 1;
      q.push(n);
    }
  }
  return dist;
}

function occupiedTile(s: GameState, i: number): boolean {
  const x = i % s.w, z = (i / s.w) | 0;
  if (s.player.x === x && s.player.z === z) return true;
  if (s.enemies.some((e) => e.alive && e.x === x && e.z === z)) return true;
  if (s.chests.some((c) => c.x === x && c.z === z)) return true;
  if (s.traps.some((t) => t.x === x && t.z === z)) return true;
  return s.maze.relic.x === x && s.maze.relic.z === z;
}

/** Can this floor tile close? A plain corridor tile, off your line home, and the ladder still reachable without it. */
function canClose(s: GameState, i: number, homeLine: Set<number>): boolean {
  if (s.tiles[i] !== TILE.FLOOR || occupiedTile(s, i) || homeLine.has(i)) return false;
  const x = i % s.w, z = (i / s.w) | 0;
  const open = SD4.map(([dx, dz]) => {
    const t = s.tiles[(z + dz) * s.w + x + dx];
    return t !== TILE.WALL && t !== undefined;
  });
  // a straight stretch of corridor (walls either side), so it reads as a passage sealing
  if (!((open[0] && open[2] && !open[1] && !open[3]) || (open[1] && open[3] && !open[0] && !open[2]))) return false;
  return safeRouteHome(s, i);
}

/**
 * Is there still a way to the ladder with tile `blocked` shut, that stays ahead of the collapse?
 * Walking it at one tile a turn, every tile must still be standing (with a margin) when you reach it.
 */
function safeRouteHome(s: GameState, blocked: number): boolean {
  const ladder = ladderIndex(s);
  const from = idx(s.w, s.player.x, s.player.z);
  const step = new Int32Array(s.w * s.h).fill(-1);
  step[from] = 0;
  const q = [from];
  for (let h = 0; h < q.length; h++) {
    const c = q[h];
    if (c === ladder) return true;
    const cx = c % s.w, cz = (c / s.w) | 0;
    for (const [dx, dz] of SD4) {
      const nx = cx + dx, nz = cz + dz;
      if (nx < 0 || nz < 0 || nx >= s.w || nz >= s.h) continue;
      const n = nz * s.w + nx;
      if (n === blocked || step[n] !== -1) continue;
      const t = s.tiles[n];
      if (t === TILE.WALL || t === TILE.RUBBLE) continue;
      const k = step[c] + 1;
      const cd = s.collapseDist[n];
      if (cd >= 0 && s.collapseFrontier >= -1 && cd <= s.collapseFrontier + Math.ceil(k / Math.max(1, s.collapseRate)) + 3) continue;
      step[n] = k;
      q.push(n);
    }
  }
  return false;
}

/** Can this wall open? A single wall between two walkable tiles, inside the maze. */
function canOpen(s: GameState, i: number): boolean {
  if (s.tiles[i] !== TILE.WALL) return false;
  const x = i % s.w, z = (i / s.w) | 0;
  if (x <= 0 || z <= 0 || x >= s.w - 1 || z >= s.h - 1) return false;
  const walk = (dx: number, dz: number) => {
    const t = s.tiles[(z + dz) * s.w + x + dx];
    return t === TILE.FLOOR || t === TILE.BRIDGE;
  };
  return (walk(0, -1) && walk(0, 1) && !walk(1, 0) && !walk(-1, 0)) || (walk(1, 0) && walk(-1, 0) && !walk(0, -1) && !walk(0, 1));
}

function mazeShift(s: GameState) {
  // apply the shift that was warned last turn
  if (s.shift && s.turn >= s.shift.at) {
    const { close, open } = s.shift;
    s.shift = null;
    let moved = false;
    const home = new Set(pathHome(s));
    if (close >= 0 && canClose(s, close, home)) {
      s.tiles[close] = TILE.WALL;
      s.shifted.push(close);
      moved = true;
    }
    if (open >= 0 && canOpen(s, open)) {
      s.tiles[open] = TILE.FLOOR;
      // it joins the collapse at the same distance as its neighbours
      let best = -1;
      const x = open % s.w, z = (open / s.w) | 0;
      for (const [dx, dz] of SD4) {
        const cd = s.collapseDist[(z + dz) * s.w + x + dx];
        if (cd >= 0 && (best < 0 || cd < best)) best = cd;
      }
      s.collapseDist[open] = best >= 0 ? best + 1 : -1;
      if (best >= 0 && best + 1 <= s.collapseFrontier) s.tiles[open] = TILE.RUBBLE;
      s.shifted.push(open);
      moved = true;
    }
    if (moved) {
      s.fx.shake = Math.max(s.fx.shake, 0.6);
      pushLog(s, close >= 0 && open >= 0 ? `Stone grinds. One way shuts, another opens.` : close >= 0 ? `A passage grinds shut.` : `A wall sinks into the floor. A new way.`, "arcane");
      if (s.rng.chance(0.4)) maw(s, "shift");
    }
    return;
  }
  if (s.shift || s.shiftNext < 0 || s.turn < s.shiftNext) return;
  s.shiftNext = s.turn + TUNING.shiftEvery;

  // plan the next shift somewhere nearby, but not right on top of you
  const px = s.player.x, pz = s.player.z;
  const home = new Set(pathHome(s));
  const closeC: number[] = [];
  const openC: number[] = [];
  for (let z = 1; z < s.h - 1; z++)
    for (let x = 1; x < s.w - 1; x++) {
      const r = Math.max(Math.abs(x - px), Math.abs(z - pz));
      if (r < TUNING.shiftMin || r > TUNING.shiftMax) continue;
      const i = z * s.w + x;
      if (s.tiles[i] === TILE.FLOOR && canClose(s, i, home)) closeC.push(i);
      else if (canOpen(s, i)) openC.push(i);
    }
  const close = closeC.length ? closeC[s.rng.int(closeC.length)] : -1;
  const open = openC.length ? openC[s.rng.int(openC.length)] : -1;
  if (close < 0 && open < 0) return;
  s.shift = { close, open, at: s.turn + 1 };
  pushLog(s, `Stone grinds somewhere close. The walls are about to move.`, "bad");
}

/** Your shortest line from here to the ladder. */
function pathHome(s: GameState): number[] {
  const ladder = ladderIndex(s);
  const from = idx(s.w, s.player.x, s.player.z);
  const d = walkDist(s, ladder);
  if (d[from] < 0) return [];
  const out = [from];
  let c = from;
  while (c !== ladder && out.length < 999) {
    const cx = c % s.w, cz = (c / s.w) | 0;
    let next = -1;
    for (const [dx, dz] of SD4) {
      const n = (cz + dz) * s.w + cx + dx;
      if (d[n] >= 0 && d[n] === d[c] - 1) {
        next = n;
        break;
      }
    }
    if (next < 0) break;
    out.push(next);
    c = next;
  }
  return out;
}

function advanceCollapse(s: GameState) {
  s.collapseFrontier++;
  s.fx.collapsePulse = 1;
  s.fx.shake = Math.max(s.fx.shake, 0.35);
  applyRubble(s);
  const pi = idx(s.w, s.player.x, s.player.z);
  if (s.collapseDist[pi] >= 0 && s.collapseDist[pi] <= s.collapseFrontier) {
    s.status = "lost";
    s.cause = "The collapse caught you.";
    pushLog(s, `The ceiling arrives.`, "bad");
    maw(s, "lose");
    return;
  }
  const ei = idx(s.w, s.maze.entrance.x, s.maze.entrance.z);
  if (s.collapseDist[ei] >= 0 && s.collapseDist[ei] <= s.collapseFrontier) {
    s.status = "lost";
    s.cause = s.mode === "endless" ? "The way down fell before you reached it." : "The way up fell before you reached it.";
    maw(s, "lose");
    return;
  }
  const gap = s.collapseDist[pi] - s.collapseFrontier;
  if (gap <= 3) {
    pushLog(s, `Rubble is ${gap} tile${gap === 1 ? "" : "s"} behind you. Move.`, "bad");
    if (s.turn - s.maw.lastTaunt >= 6) {
      maw(s, "close");
      s.maw.lastTaunt = s.turn;
    }
  } else if (s.turn - s.maw.lastTaunt >= 11) {
    maw(s, "taunt");
    s.maw.lastTaunt = s.turn;
  }
}

export function applyRubble(s: GameState) {
  // the falling ceiling crushes anything still standing in it
  for (const e of s.enemies) {
    if (!e.alive) continue;
    const cd = s.collapseDist[idx(s.w, e.x, e.z)];
    if (cd >= 0 && cd <= s.collapseFrontier) {
      e.alive = false;
      e.reviveAt = -1;
      pushLog(s, `The stone takes the ${ENEMIES[e.kind].name.toLowerCase()}.`, "good");
    }
  }
  for (let i = 0; i < s.tiles.length; i++) {
    const cd = s.collapseDist[i];
    if (cd < 0) continue;
    if (cd <= s.collapseFrontier) {
      if (s.tiles[i] === TILE.FLOOR || s.tiles[i] === TILE.ENTRANCE) s.tiles[i] = TILE.RUBBLE;
    } else if (s.tiles[i] === TILE.RUBBLE) {
      s.tiles[i] = i === idx(s.w, s.maze.entrance.x, s.maze.entrance.z) ? TILE.ENTRANCE : TILE.FLOOR;
    }
  }
}

function enemiesAct(s: GameState) {
  const distMap = bfs(s.w, s.h, s.tiles, s.player.x, s.player.z);
  const occupied = new Set<number>();
  for (const e of s.enemies) if (e.alive) occupied.add(idx(s.w, e.x, e.z));

  for (const e of s.enemies) {
    if (!e.alive) {
      if (e.reviveAt >= 0 && s.turn >= e.reviveAt) {
        e.reviveAt = -1;
        if (s.tiles[idx(s.w, e.x, e.z)] === TILE.RUBBLE) continue; // buried for good
        // never knit together on top of someone: shuffle to a free neighbour, or wait a beat
        const blocked = (x: number, z: number) =>
          occupied.has(idx(s.w, x, z)) || (x === s.player.x && z === s.player.z) || !passable(s.tiles[idx(s.w, x, z)]);
        if (blocked(e.x, e.z)) {
          const spot = DIRS.map((d) => ({ x: e.x + d.x, z: e.z + d.z })).find((p) => !blocked(p.x, p.z));
          if (!spot) {
            e.reviveAt = s.turn + 1;
            continue;
          }
          e.x = spot.x;
          e.z = spot.z;
        }
        occupied.add(idx(s.w, e.x, e.z));
        e.alive = true;
        e.hp = Math.ceil(e.maxHp * 0.6);
        pushLog(s, `Behind you, a skeleton knits itself back together.`, "bad");
      }
      continue;
    }
    if (e.hitFlash > 0) e.hitFlash = 0;
    if (e.cd > 0) e.cd--;
    if (e.stunned && e.stunned > 0) {
      e.stunned--;
      continue;
    }
    const myIdx = idx(s.w, e.x, e.z);
    const d = distMap[myIdx];
    if (d < 0) continue;

    if (e.kind === "keeper") {
      // it always knows where the relic is, and it never gives up
      e.awake = true;
      e.sees = true;
      e.lastX = s.player.x;
      e.lastZ = s.player.z;
      if (d > 1 && s.turn % TUNING.keeperRest === 0) continue;
    } else if (e.kind === "guardian") {
      if (!e.awake) {
        // it stirs when you come into the reliquary
        if (Math.hypot(e.x - s.player.x, e.z - s.player.z) <= 3.2) {
          e.awake = true;
          e.sees = true;
          pushLog(s, `Something very large unfolds itself in the dark.`, "bad");
          sound(s, "guardianWake", e.x, e.z);
          maw(s, "guardian", true);
        } else continue;
      }
      // Ranged answer to kiting: if you keep your distance in a straight line, it winds up
      // (one turn of warning: step out of line) and then hurls a fist of stone.
      if (d > 1) {
        const lined = d >= 3 && d <= TUNING.guardianThrowRange && alignedClear(s, e.x, e.z);
        if (e.sus > 0) {
          e.sus = 0;
          e.cd = TUNING.guardianThrowCd;
          sound(s, "throw", e.x, e.z);
          if (lined) {
            e.lunge = 1;
            pushLog(s, `A fist of stone comes hurtling down the hall.`, "bad");
            damagePlayer(s, TUNING.guardianThrowDmg + TUNING.enemyDmgBonus, "a hurled stone");
            if (s.status !== "playing") return;
          } else {
            pushLog(s, `Stone smashes into the wall where you stood.`, "plain");
          }
          continue;
        }
        if (lined && e.cd === 0) {
          e.sus = 1;
          float(s, e.x, e.z, "WINDS UP", "#ff6a5c", 1.15);
          pushLog(s, `The guardian rears back. Get out of line.`, "bad");
          sound(s, "windup", e.x, e.z);
          continue;
        }
      }
      if (s.relicTaken) {
        // you took what it guards: it follows you all the way out, resting now and then
        e.lastX = s.player.x;
        e.lastZ = s.player.z;
        e.sees = true;
        if (d > 1 && s.turn % TUNING.guardianChaseRest === 0) continue;
      } else {
        if (s.turn % 2 === 1 && d > 3) continue; // slow across the room, but once you're close it keeps pace
        if (Math.hypot(e.x - s.maze.relic.x, e.z - s.maze.relic.z) > 4 && d > 1) {
          // it will not leave the reliquary behind: it goes back to stand over the relic,
          // knitting its stone back together while you are gone
          e.lastX = s.maze.relic.x;
          e.lastZ = s.maze.relic.z;
          searchStep(s, e, occupied);
          if (e.hp < e.maxHp) e.hp = Math.min(e.maxHp, e.hp + TUNING.guardianMend);
          continue;
        }
        if (d > 3 && e.hp < e.maxHp && s.turn % 2 === 0) e.hp = Math.min(e.maxHp, e.hp + TUNING.guardianMend);
      }
    } else {
      const dist = Math.hypot(e.x - s.player.x, e.z - s.player.z);
      if (e.burrowed) {
        // a gut worm lies under the floor until you come close, then breaks the surface
        if (Math.abs(e.x - s.player.x) + Math.abs(e.z - s.player.z) <= TUNING.wormReach) {
          e.burrowed = false;
          e.awake = true;
          e.sees = true;
          e.alert = TUNING.searchTurns + 4;
          e.lastX = s.player.x;
          e.lastZ = s.player.z;
          e.lunge = 1;
          s.fx.shake = Math.max(s.fx.shake, 0.5);
          pushLog(s, `The floor heaves. A gut worm tears up out of it.`, "bad");
          sound(s, "notice:worm", e.x, e.z);
        }
        continue;
      }
      if (!e.awake) {
        // asleep -> "?" (it saw your light and stares) -> "!" (it's coming)
        const sees = dist <= sightRange(s) && hasLOS(s, e.x, e.z, s.player.x, s.player.z);
        e.sees = sees;
        if (sees && (dist <= 1.5 || e.sus > 0)) {
          e.awake = true;
          e.alert = TUNING.searchTurns;
          e.sus = 0;
          e.lastX = s.player.x;
          e.lastZ = s.player.z;
          pushLog(s, `The ${ENEMIES[e.kind].name.toLowerCase()} has seen you.`, "bad");
          sound(s, `notice:${e.kind}`, e.x, e.z);
          continue; // the turn it notices, it only turns toward you
        }
        if (sees) {
          e.sus = 2;
          e.lastX = s.player.x;
          e.lastZ = s.player.z;
          continue;
        }
        if (e.sus > 0) {
          e.sus--;
          continue;
        }
        if (s.rng.chance(0.3)) wander(s, e, occupied);
        continue;
      }
      // hunting: keep you in view, or search where you were last seen
      const sees = dist <= sightRange(s) + TUNING.huntSightBonus && hasLOS(s, e.x, e.z, s.player.x, s.player.z);
      e.sees = sees;
      if (sees) {
        e.alert = Math.max(e.alert, TUNING.searchTurns);
        e.lastX = s.player.x;
        e.lastZ = s.player.z;
      } else if (--e.alert <= 0 || d > 12) {
        e.awake = false;
        e.sus = 2;
        pushLog(s, `Somewhere behind you, something gives up the hunt.`, "plain");
        continue;
      } else {
        searchStep(s, e, occupied);
        continue;
      }
    }
    // shambling things do not get a full move every beat
    if ((e.kind === "skeleton" || e.kind === "worm") && s.rng.chance(0.3)) continue;
    if (e.kind === "goblin" && s.rng.chance(0.15)) continue;
    if (s.smokeTurns > 0) {
      wander(s, e, occupied);
      continue;
    }
    if (e.kind === "bat" && s.rng.chance(0.45)) {
      wander(s, e, occupied);
      continue;
    }

    if (d === 1) {
      e.lunge = 1;
      sound(s, "swing", e.x, e.z);
      const braced = s.brace;
      damagePlayer(s, e.dmg, `the ${ENEMIES[e.kind].name.toLowerCase()}`);
      if (braced && !s.brace) {
        // the shield turns the blow and knocks it off balance: it loses its next turn
        e.stunned = 1;
        float(s, e.x, e.z, "STAGGERED", "#b8c4d0", 1.15);
      }
      if (s.status !== "playing") return;
      continue;
    }
    if (e.kind === "goblin") {
      if (d <= 4 && e.cd === 0 && alignedClear(s, e.x, e.z)) {
        e.cd = 4;
        e.lunge = 1;
        pushLog(s, `A dart hums past your ear.`, "bad");
        sound(s, "dart", e.x, e.z);
        damagePlayer(s, e.dmg, "a goblin dart");
        if (s.status !== "playing") return;
        continue;
      }
      if (d <= 2) {
        flee(s, e, distMap, occupied);
        continue;
      }
    }
    const steps = e.kind === "rat" && s.rng.chance(0.5) ? 2 : 1;
    for (let k = 0; k < steps; k++) stepToward(s, e, distMap, occupied);
  }
}

function alignedClear(s: GameState, ex: number, ez: number): boolean {
  if (ex !== s.player.x && ez !== s.player.z) return false;
  return hasLOS(s, ex, ez, s.player.x, s.player.z);
}

function neighborOptions(s: GameState, e: Enemy, occupied: Set<number>) {
  const out: { x: number; z: number; i: number }[] = [];
  for (let d = 0; d < 4; d++) {
    const nx = e.x + DIRS[d].x;
    const nz = e.z + DIRS[d].z;
    if (nx < 0 || nz < 0 || nx >= s.w || nz >= s.h) continue;
    const ni = idx(s.w, nx, nz);
    if (!passable(s.tiles[ni])) continue;
    if (occupied.has(ni)) continue;
    if (nx === s.player.x && nz === s.player.z) continue;
    const tr = trapAt(s, nx, nz);
    if (tr && tr.armed && tr.kind === "pit" && e.kind !== "bat") continue;
    out.push({ x: nx, z: nz, i: ni });
  }
  return out;
}

function moveTo(s: GameState, e: Enemy, occupied: Set<number>, x: number, z: number) {
  occupied.delete(idx(s.w, e.x, e.z));
  e.x = x;
  e.z = z;
  occupied.add(idx(s.w, x, z));
}

function stepToward(s: GameState, e: Enemy, distMap: Int32Array, occupied: Set<number>) {
  const opts = neighborOptions(s, e, occupied);
  if (!opts.length) return;
  let best = opts[0];
  let bestD = distMap[best.i];
  for (const o of opts) {
    const dd = distMap[o.i];
    if (dd >= 0 && (bestD < 0 || dd < bestD)) {
      bestD = dd;
      best = o;
    }
  }
  if (bestD < 0) return;
  moveTo(s, e, occupied, best.x, best.z);
}

/** Old Maw speaks. `once` moments are only voiced the first time. */
function maw(s: GameState, moment: MawMoment, once = false) {
  const n = s.maw.said[moment] ?? 0;
  if (once && n > 0) return;
  s.maw.said[moment] = n + 1;
  const text = mawLine(moment, s.mode === "endless" ? `${s.dateKey}::${s.floor}` : s.dateKey, n, s.mode === "endless");
  sound(s, "maw");
  pushLog(s, text, "maw");
  s.maw.caption = { id: nid(), text };
}

/** A kill: experience always, and in endless runs a few coins to spend between floors. */
function onKill(s: GameState, e: Enemy) {
  gainXp(s, killXp(e), e.x, e.z);
  // Gravewise: every grave fills a little of yours back in
  if (s.cls === "gravedigger" && s.player.hp < s.player.maxHp) s.player.hp = Math.min(s.player.maxHp, s.player.hp + 1);
  if (s.mode !== "endless") return;
  const base: Record<string, number> = { rat: 1, bat: 1, goblin: 3, skeleton: 3, guardian: 9, keeper: 8 };
  const g = (base[e.kind] ?? 3) + (e.tier ?? 0);
  s.gold += g;
  float(s, e.x, e.z, `+${g}g`, "#ffd27a", 0.55);
}

/** XP a kill is worth (ascent enemies are worth more). */
function killXp(e: Enemy): number {
  return (TUNING.killXp[e.kind] ?? 3) + (e.born === "ascent" ? 2 * e.tier : e.tier);
}

/** XP needed for the next level, or null at the cap. */
export function nextLevelXp(s: GameState): number | null {
  return xpToLevel(s.mode, s.player.level);
}

/** Total XP for each level: endless climbs further and slower than a single day. */
export function levelCurve(mode?: GameMode): number[] {
  return mode === "endless" ? TUNING.endlessLevelXp : TUNING.levelXp;
}

/**
 * Total XP needed to reach level + 1, or null at the cap. The Daily and Gauntlet cap out;
 * Endless never does: past the table each level costs a little more than the last.
 */
export function xpToLevel(mode: GameMode | undefined, level: number): number | null {
  const table = levelCurve(mode);
  if (level - 1 < table.length) return table[level - 1];
  if (mode !== "endless") return null;
  let need = table[table.length - 1];
  let step = table[table.length - 1] - table[table.length - 2];
  for (let l = table.length + 1; l <= level; l++) {
    step += 12;
    need += step;
  }
  return need;
}

function gainXp(s: GameState, n: number, x: number, z: number, quiet = false) {
  s.player.xp += n;
  if (!quiet) float(s, x, z, `+${n} XP`, "#9fd8ff", 0.9);
  let need = nextLevelXp(s);
  while (need !== null && s.player.xp >= need) {
    s.player.level++;
    sound(s, "levelup");
    s.player.maxHp += TUNING.hpPerLevel;
    s.player.hp = Math.min(s.player.maxHp, s.player.hp + TUNING.levelHeal);
    s.player.dmg += TUNING.dmgPerLevel;
    s.fx.pickup = 1;
    float(s, s.player.x, s.player.z, `LEVEL ${s.player.level}`, "#ffc94d", 1.4);
    pushLog(s, `Level ${s.player.level}. +${TUNING.hpPerLevel} health, +${TUNING.dmgPerLevel} damage.`, "gold");
    need = nextLevelXp(s);
  }
}

/** Is the relic's guardian still standing? (You can snatch the relic anyway: it will follow you.) */
export function guardianStands(s: GameState): boolean {
  return s.enemies.some((e) => e.alive && e.kind === "guardian");
}

/** How far an unaware enemy can notice you (line of sight needed). */
export function sightRange(s: GameState): number {
  return Math.max(1.5, TUNING.sightLit - (s.cls === "rogue" ? TUNING.rogueStealth : 0));
}

/** The lantern's reach in tiles. */
export function lightRadius(s: GameState): number {
  return s.player.lantern;
}

/** Fighting is loud: sleeping things nearby start looking your way. */
function makeNoise(s: GameState, radius: number) {
  for (const e of s.enemies) {
    if (!e.alive || e.awake) continue;
    if (Math.hypot(e.x - s.player.x, e.z - s.player.z) > radius) continue;
    e.sus = Math.max(e.sus, 2);
    e.lastX = s.player.x;
    e.lastZ = s.player.z;
  }
}

/** What the marker above an enemy shows. */
export function awareness(e: Enemy): Awareness {
  if (e.kind === "keeper") return "hunting";
  if (e.kind === "guardian") return e.awake ? "hunting" : "asleep";
  if (e.awake) return e.sees ? "hunting" : "searching";
  return e.sus > 0 ? "suspicious" : "asleep";
}

function searchStep(s: GameState, e: Enemy, occupied: Set<number>) {
  if (e.x === e.lastX && e.z === e.lastZ) {
    wander(s, e, occupied);
    return;
  }
  const dist = bfs(s.w, s.h, s.tiles, e.lastX, e.lastZ);
  const opts = neighborOptions(s, e, occupied);
  let best: (typeof opts)[number] | null = null;
  for (const o of opts) if (dist[o.i] >= 0 && (!best || dist[o.i] < dist[best.i])) best = o;
  if (best && dist[best.i] < dist[idx(s.w, e.x, e.z)]) moveTo(s, e, occupied, best.x, best.z);
  else wander(s, e, occupied);
}

function flee(s: GameState, e: Enemy, distMap: Int32Array, occupied: Set<number>) {
  const opts = neighborOptions(s, e, occupied);
  if (!opts.length) return;
  let best = opts[0];
  let bestD = distMap[best.i];
  for (const o of opts) {
    const dd = distMap[o.i];
    if (dd > bestD) {
      bestD = dd;
      best = o;
    }
  }
  moveTo(s, e, occupied, best.x, best.z);
}

function wander(s: GameState, e: Enemy, occupied: Set<number>) {
  const opts = neighborOptions(s, e, occupied);
  if (!opts.length) return;
  const o = s.rng.pick(opts);
  moveTo(s, e, occupied, o.x, o.z);
}

// ------------------------------------------------------------------ abilities

export function useAbility(s: GameState): boolean {
  if (s.status !== "playing" || s.openChest || s.openShrine) return false;
  if (s.abilityCd > 0) {
    pushLog(s, `Not yet. ${s.abilityCd} more turn${s.abilityCd === 1 ? "" : "s"}.`, "plain");
    return false;
  }
  const def = CLASSES[s.cls];
  if (s.charges === 0) {
    pushLog(s, `Nothing left for that today.`, "plain");
    return false;
  }
  if (s.cls === "warrior") {
    s.brace = true;
    s.abilityCd = TUNING.braceCd;
    pushLog(s, `You set your feet and raise the shield.`, "good");
    sound(s, "brace");
    endTurn(s);
    return true;
  }
  if (s.cls === "gravedigger") {
    const f = DIRS[s.player.dir];
    const foe = enemyAt(s, s.player.x + f.x, s.player.z + f.z);
    if (!foe || !foe.alive) {
      pushLog(s, `Nothing in front of you to bury.`, "plain");
      return false;
    }
    const name = ENEMIES[foe.kind].name.toLowerCase();
    sound(s, "brace");
    s.fx.shake = Math.max(s.fx.shake, 0.8);
    const killed = strike(s, foe, TUNING.buryMult);
    if (killed) {
      const before = s.player.hp;
      s.player.hp = Math.min(s.player.maxHp, s.player.hp + TUNING.buryHeal);
      if (s.player.hp > before) float(s, s.player.x, s.player.z, `+${s.player.hp - before}`, "#9fc48a", 1.2);
      pushLog(s, `Down it goes, and stays down. The grave pays you back.`, "good");
    } else pushLog(s, `The spade comes down hard. The ${name} is still standing.`, "plain");
    s.abilityCd = TUNING.buryCd;
    endTurn(s);
    return true;
  }
  if (s.cls === "rogue") {
    const f = DIRS[s.player.dir];
    const ax = s.player.x + f.x;
    const az = s.player.z + f.z;
    const t = [trapAt(s, s.player.x, s.player.z), trapAt(s, ax, az)].find((tt) => tt && tt.armed && tt.kind !== "acid") as Trap | undefined;
    const chest = s.chests.find((c) => !c.opened && c.trap && c.x === ax && c.z === az);
    if (!t && !chest) {
      pushLog(s, `No mechanism within reach.`, "plain");
      return false;
    }
    if (t) {
      t.armed = false;
      t.revealed = true;
      pushLog(s, `Disarmed. That ${t.kind === "spikes" ? "spike plate" : t.kind === "pit" ? "pit cover" : "dart tube"} is scrap now.`, "good");
    } else if (chest) {
      chest.trap = null;
      chest.trapKnown = false;
      pushLog(s, `You cut the wire in the lid. The chest is safe.`, "good");
    }
    s.charges--;
    sound(s, "disarm");
    endTurn(s);
    return true;
  }
  if (s.cls === "wizard") {
    let hits = 0;
    let kills = 0;
    for (const e of s.enemies) {
      if (!e.alive) continue;
      const d = Math.hypot(e.x - s.player.x, e.z - s.player.z);
      if (d > 3.2) continue;
      if (!hasLOS(s, s.player.x, s.player.z, e.x, e.z)) continue;
      // hottest up close: 9 next to you, 6 two tiles out, 3 at the edge
      const dmg = d <= 1.5 ? TUNING.fireballDmg[0] : d <= 2.5 ? TUNING.fireballDmg[1] : TUNING.fireballDmg[2];
      e.hp -= dmg;
      e.hitFlash = 1;
      e.awake = true;
      hits++;
      float(s, e.x, e.z, `-${dmg}`, "#ff8a2b", 1.1);
      if (e.hp <= 0) {
        e.alive = false;
        s.stats.kills++;
        kills++;
        onKill(s, e);
        if (e.kind === "guardian") maw(s, "guardianFalls", true);
        if (e.kind === "skeleton" && !e.reassembled) {
          e.reassembled = true;
          e.reviveAt = s.turn + 6;
        }
      }
    }
    s.abilityCd = TUNING.fireballCd;
    kindle(s, kills);
    sound(s, "fireball");
    s.fx.shake = 0.7;
    pushLog(s, hits ? `Fire rolls down the corridor. ${hits} caught in it.` : `The fireball gutters against wet stone.`, "arcane");
    endTurn(s);
    return true;
  }
  // explorer: read the stone around you, and the way on
  const R = TUNING.surveyRadius;
  let found = 0;
  for (const t of s.traps) {
    if (Math.hypot(t.x - s.player.x, t.z - s.player.z) <= R && !t.revealed) {
      t.revealed = true;
      found++;
    }
  }
  for (const c of s.chests) {
    if (Math.hypot(c.x - s.player.x, c.z - s.player.z) > R) continue;
    s.seen[idx(s.w, c.x, c.z)] = 1;
    if (c.trap) c.trapKnown = true;
  }
  // the way: to the relic on the way down, to the ladder on the way up
  const goal = s.relicTaken ? s.maze.tiles.indexOf(TILE.ENTRANCE) : idx(s.w, s.maze.relic.x, s.maze.relic.z);
  s.surveyPath = pathTo(s, idx(s.w, s.player.x, s.player.z), goal);
  s.surveyUntil = s.turn + TUNING.surveyTurns;
  s.charges--;
  sound(s, "survey");
  pushLog(s, found ? `You read the stone. ${found} trap${found === 1 ? "" : "s"} show${found === 1 ? "s" : ""} itself, and the way on.` : `You read the stone. No traps near, and the way on is clear.`, "good");
  void def;
  return true; // reading the stone is free, like the map
}

/** Wizard's Kindling: each kill cools Fireball. */
function kindle(s: GameState, kills: number) {
  if (s.cls !== "wizard" || kills <= 0 || s.abilityCd <= 0) return;
  const before = s.abilityCd;
  s.abilityCd = Math.max(0, s.abilityCd - TUNING.kindling * kills);
  if (s.abilityCd < before) float(s, s.player.x, s.player.z, s.abilityCd === 0 ? "FIRE READY" : `-${before - s.abilityCd} COOLDOWN`, "#ff8a2b", 1.4);
}

/** Shortest walkable path between two tiles (indices), start excluded. */
function pathTo(s: GameState, from: number, to: number): number[] {
  if (to < 0) return [];
  const prev = new Int32Array(s.w * s.h).fill(-1);
  prev[from] = from;
  const q = [from];
  for (let h = 0; h < q.length; h++) {
    const c = q[h];
    if (c === to) break;
    const cx = c % s.w;
    const cz = (c / s.w) | 0;
    for (const d of DIRS) {
      const nx = cx + d.x, nz = cz + d.z;
      if (nx < 0 || nz < 0 || nx >= s.w || nz >= s.h) continue;
      const n = nz * s.w + nx;
      if (prev[n] !== -1) continue;
      const t = s.tiles[n];
      if (t === TILE.WALL || t === TILE.RUBBLE) continue;
      prev[n] = c;
      q.push(n);
    }
  }
  if (prev[to] === -1) return [];
  const out: number[] = [];
  for (let c = to; c !== from; c = prev[c]) out.push(c);
  return out.reverse();
}

export function bridge(s: GameState): boolean {
  if (s.cls !== "wizard" || s.bridgeUsed || s.status !== "playing" || s.openChest || s.openShrine) return false;
  const f = DIRS[s.player.dir];
  const x = s.player.x + f.x;
  const z = s.player.z + f.z;
  if (tileAt(s, x, z) !== TILE.RUBBLE) {
    pushLog(s, `Nothing to bridge there.`, "plain");
    return false;
  }
  s.tiles[idx(s.w, x, z)] = TILE.BRIDGE;
  s.bridgeUsed = true;
  s.fx.collapsePulse = 0.6;
  pushLog(s, `The Mason's Word. Stone remembers being floor.`, "arcane");
  endTurn(s);
  return true;
}

export function waitTurn(s: GameState): boolean {
  if (s.status !== "playing" || s.openChest || s.openShrine) return false;
  pushLog(s, `You hold still and listen.`, "plain");
  endTurn(s);
  return true;
}

// ------------------------------------------------------------------ items

export function addItem(s: GameState, id: ItemId): boolean {
  const slot = s.items.findIndex((i) => i === null);
  if (slot < 0) return false;
  s.items[slot] = { uid: nid(), id };
  return true;
}

function springChestTrap(s: GameState, c: Chest) {
  const kind = c.trap;
  c.trap = null;
  c.trapKnown = false;
  if (kind === "needle") {
    pushLog(s, `A needle in the lock. The chest was never a chest.`, "bad");
    damagePlayer(s, 3, "a needle in a chest");
  } else if (kind === "rockfall") {
    pushLog(s, `The lid lifts. Stone rains from the ceiling.`, "bad");
    damagePlayer(s, 2, "falling stone");
    s.turn++; // digging yourself out costs a beat
  } else if (kind === "rats") {
    pushLog(s, `Something was nesting in it. Rats pour over the rim.`, "bad");
    let n = 0;
    for (const d of DIRS) {
      if (n >= 2) break;
      const x = c.x + d.x;
      const z = c.z + d.z;
      const i = idx(s.w, x, z);
      if (!passable(s.tiles[i]) || s.tiles[i] === TILE.ENTRANCE || enemyAt(s, x, z) || (x === s.player.x && z === s.player.z)) continue;
      const r = makeEnemy("rat", x, z, 0, "descent");
      r.awake = true;
      r.alert = 8;
      s.enemies.push(r);
      n++;
    }
  }
  s.fx.shake = Math.max(s.fx.shake, 0.6);
  if (s.status === "playing") maw(s, "trapChest");
}

export function takeFromChest(s: GameState, id: ItemId): boolean {
  const c = s.openChest;
  if (!c) return false;
  // check for room first, so a full pack never sets off the trap for nothing
  if (!ITEMS[id].instant && s.items.every((it) => it !== null)) {
    pushLog(s, `Your pack is full. Drop something first.`, "bad");
    return false;
  }
  if (c.trap) {
    springChestTrap(s, c);
    if (s.status !== "playing") {
      s.openChest = null;
      return false;
    }
  }
  if (ITEMS[id].instant) applyUpgrade(s, id);
  else addItem(s, id);
  c.opened = true;
  s.openChest = null;
  s.stats.chests++;
  gainXp(s, TUNING.chestXp, c.x, c.z);
  s.fx.pickup = 1;
  if (!ITEMS[id].instant) pushLog(s, `Taken: ${ITEMS[id].name}.`, "gold");
  endTurn(s);
  return true;
}

/** Permanent upgrades (oil, whetstone, plate) take effect at once. */
function applyUpgrade(s: GameState, id: ItemId) {
  if (id === "oil") {
    s.player.lantern = Math.min(6, s.player.lantern + 1);
    pushLog(s, `The lantern swells. Light reaches ${s.player.lantern} tiles.`, "gold");
  } else if (id === "whetstone") {
    s.player.dmg += 2;
    pushLog(s, `The edge comes back. Damage is now ${s.player.dmg}.`, "good");
  } else if (id === "plate") {
    s.player.maxHp += 4;
    s.player.hp = Math.min(s.player.maxHp, s.player.hp + 4);
    pushLog(s, `Scrap plate riveted on. Max health ${s.player.maxHp}.`, "good");
  }
}

function pullLever(s: GameState) {
  const lv = s.lever!;
  lv.pulled = true;
  if (s.vault) s.tiles[idx(s.w, s.vault.x, s.vault.z)] = TILE.FLOOR;
  s.fx.shake = Math.max(s.fx.shake, 0.5);
  sound(s, "block");
  pushLog(s, `The lever drops. Somewhere far off, stone grinds open.`, "gold");
  maw(s, "lever");
}

export function closeShrine(s: GameState) {
  if (s.openShrine) pushLog(s, `You leave the shrine be.`, "plain");
  s.openShrine = false;
}

/** Accept one of the shrine's bargains: the gift and its price, both at once. */
export function takeBargain(s: GameState, id: BargainId): boolean {
  if (!s.shrine || s.shrine.used || !s.openShrine) return false;
  const p = s.player;
  const loseMax = (n: number) => {
    p.maxHp = Math.max(4, p.maxHp - n);
    p.hp = Math.min(p.hp, p.maxHp);
  };
  if (id === "blood") {
    p.dmg += 3;
    loseMax(6);
  } else if (id === "sight") {
    for (const i of s.maze.floors) s.seen[i] = 1;
    p.lantern = Math.max(1, p.lantern - 1);
  } else if (id === "stone") {
    p.maxHp += 8;
    p.hp = Math.min(p.maxHp, p.hp + 8);
    p.dmg = Math.max(1, p.dmg - 2);
  } else if (id === "pockets") {
    s.items.push(null);
    loseMax(4);
  } else if (id === "ember") {
    if (s.charges >= 0) s.charges++;
    s.abilityCd = 0;
    p.lantern = Math.max(1, p.lantern - 1);
  } else if (id === "feast") {
    loseMax(5);
    p.hp = p.maxHp;
  }
  s.shrine.used = true;
  s.openShrine = false;
  s.fx.pickup = 1;
  pushLog(s, `${BARGAINS[id].name}: ${BARGAINS[id].gain.toLowerCase()}. It takes its price.`, "arcane");
  maw(s, "shrine");
  endTurn(s);
  return true;
}

export function closeChest(s: GameState) {
  if (s.openChest) pushLog(s, `You leave the lid down.`, "plain");
  s.openChest = null;
}

export function dropItem(s: GameState, slot: number) {
  const it = s.items[slot];
  if (!it) return;
  s.items[slot] = null;
  pushLog(s, `Dropped ${ITEMS[it.id].name}.`, "plain");
}

export function useItem(s: GameState, slot: number): boolean {
  if (s.status !== "playing") return false;
  const held = s.items[slot];
  if (!held) return false;
  const def = ITEMS[held.id];
  let spent = true;
  switch (held.id) {
    case "salve": {
      sound(s, "drink");
      const before = s.player.hp;
      s.player.hp = Math.min(s.player.maxHp, s.player.hp + Math.round(8 * (1 + (s.salveBoost ?? 0))));
      pushLog(s, `Salve on the wounds. +${s.player.hp - before} health.`, "good");
      break;
    }
    case "oil":
    case "whetstone":
    case "plate":
      applyUpgrade(s, held.id);
      break;
    case "smoke": {
      sound(s, "smoke");
      s.smokeTurns = 8;
      pushLog(s, `Smoke floods the corridor. Nothing can find you.`, "arcane");
      break;
    }
    case "ward": {
      sound(s, "ward");
      s.wardCharges = 2;
      pushLog(s, `The ward stone wakes up cold in your fist.`, "arcane");
      break;
    }
    case "ashward": {
      if (!s.relicTaken) {
        pushLog(s, `Nothing to push back yet. Save it.`, "plain");
        spent = false;
        break;
      }
      s.collapseFrontier = Math.max(-1, s.collapseFrontier - 2);
      s.collapseNext += Math.round(s.collapseRate * 2);
      applyRubble(s);
      s.fx.collapsePulse = 0.8;
      pushLog(s, `Chalk sigil burns. The collapse recoils two rings.`, "arcane");
      break;
    }
    case "ember": {
      sound(s, "ember");
      let hits = 0;
      for (const e of s.enemies) {
        if (!e.alive) continue;
        if (Math.hypot(e.x - s.player.x, e.z - s.player.z) > 2.3) continue;
        e.hp -= 7;
        e.hitFlash = 1;
        hits++;
        float(s, e.x, e.z, `-7`, "#ff6a3d", 1.1);
        if (e.hp <= 0) {
          e.alive = false;
          s.stats.kills++;
          onKill(s, e);
        }
      }
      s.fx.shake = 0.6;
      pushLog(s, hits ? `Fire in a small room. ${hits} burned.` : `The flask bursts on empty stone.`, "bad");
      break;
    }
    case "coin": {
      s.seen.fill(1);
      pushLog(s, `The coin shows you the whole floor at once.`, "gold");
      break;
    }
  }
  if (!spent) return false;
  s.items[slot] = null;
  s.fx.pickup = 1;
  void def;
  endTurn(s);
  return true;
}

/** The tile the ladder hangs in: the exit you step onto with the relic. */
export function ladderTile(maze: MazeResult): { x: number; z: number } {
  const i = maze.tiles.indexOf(TILE.ENTRANCE);
  return i >= 0 ? { x: i % maze.w, z: Math.floor(i / maze.w) } : maze.entrance;
}

/**
 * Where the run starts: one step off the ladder, facing an open way.
 * Rule: the way you face always leads on toward the relic, never into a dead-end pocket.
 * Among the facings that pass, prefer the ladder straight behind you, then the longest clear view,
 * then the main route.
 */
export function spawnPoint(maze: MazeResult, tiles: ArrayLike<number>): { x: number; z: number; dir: number; back: number } {
  const w = maze.w, h = maze.h;
  const { x: ex, z: ez } = ladderTile(maze);
  const ei = ez * w + ex;
  const relicI = maze.relic.z * w + maze.relic.x;
  const SD = [[0, -1], [1, 0], [0, 1], [-1, 0]];
  const open = (x: number, z: number) => x >= 0 && z >= 0 && x < w && z < h && tiles[z * w + x] !== TILE.WALL && z * w + x !== ei;
  // Can you get from (sx,sz) to the relic without stepping on any blocked tile?
  const reaches = (sx: number, sz: number, blocked: number[]) => {
    const seen = new Uint8Array(w * h);
    for (const b of blocked) seen[b] = 1;
    seen[ei] = 1;
    const q = [sz * w + sx];
    seen[q[0]] = 1;
    while (q.length) {
      const i = q.pop()!;
      if (i === relicI) return true;
      const x = i % w, z = (i / w) | 0;
      for (const [dx, dz] of SD) {
        const nx = x + dx, nz = z + dz;
        if (!open(nx, nz) || seen[nz * w + nx]) continue;
        seen[nz * w + nx] = 1;
        q.push(nz * w + nx);
      }
    }
    return false;
  };
  const r = maze.route;
  const routeNext = r.length >= 2 ? r[r.length - 2] : -1;
  let best: { x: number; z: number; dir: number; back: number; score: number } | null = null;
  for (let d = 0; d < 4; d++) {
    const x = ex + SD[d][0], z = ez + SD[d][1];
    if (!open(x, z)) continue;
    for (let f = 0; f < 4; f++) {
      const ax = x + SD[f][0], az = z + SD[f][1];
      if (!open(ax, az)) continue;
      // The tile you look into must lead on to the relic without doubling back through where you stand.
      if (!reaches(ax, az, [z * w + x])) continue;
      let run = 0;
      while (run < 6 && open(x + SD[f][0] * (run + 2), z + SD[f][1] * (run + 2))) run++;
      const score = (f === d ? 100 : 0) + run * 2 + (z * w + x === routeNext ? 1 : 0);
      if (!best || score > best.score) best = { x, z, dir: f, back: (d + 2) % 4, score };
    }
  }
  if (best) return { x: best.x, z: best.z, dir: best.dir, back: best.back };
  // Fallback (shouldn't happen): the main-route tile, facing along the route.
  const x = routeNext % w, z = (routeNext / w) | 0;
  let dir = 0;
  if (r.length >= 3) for (let k = 0; k < 4; k++) if ((z + SD[k][1]) * w + x + SD[k][0] === r[r.length - 3]) dir = k;
  let back = 0;
  for (let k = 0; k < 4; k++) if (x + SD[k][0] === ex && z + SD[k][1] === ez) back = (k + 2) % 4;
  return { x, z, dir, back };
}
