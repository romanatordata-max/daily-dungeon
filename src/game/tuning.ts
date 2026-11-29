import type { EnemyKind } from "./types";

/**
 * Every pacing and difficulty number in one place. The balance sim
 * (scripts/sim.ts) overrides these to sweep settings; the game reads them as-is.
 * Targets (design doc): 3-5 minute runs, casual win rate for careful play.
 */
export const TUNING = {
  // ---- view ----
  /** Vertical field of view (degrees) on wide screens. */
  fovV: 68,
  /** Never narrower than this horizontally (degrees): portrait phones get a wider view. */
  fovMinH: 80,
  /** Camera sits this far behind the tile centre, so side openings are in view when facing a wall. */
  camBack: 0.25,

  // ---- dungeon ----
  /** Maze grid size (odd). Smaller = shorter route to the relic. */
  mazeSize: 19,
  /** Small chambers carved into the corridors. */
  rooms: 3,
  /** Chance a chamber is 3x5 instead of 3x3. */
  longRoomChance: 0.3,
  /** Extra openings so there's more than one way round. */
  loops: 10,
  /** Rules every day's maze must pass (else the next seed variant is tried). */
  routeMin: 22,
  routeMax: 34,
  /** Relic must sit in the deepest part: route length >= this share of the farthest tile. */
  relicDepth: 0.85,
  /** A second, fully separate route must exist and be no longer than this multiple of the main one. */
  altMaxRatio: 1.5,
  /** Torch at least every N tiles along the main route (and where side paths branch off). */
  torchEvery: 6,

  // ---- population (descent) ----
  /** kind, earliest walking distance from the entrance, count */
  spawnPlan: [
    { kind: "rat", min: 4, count: 2 },
    { kind: "bat", min: 6, count: 1 },
    { kind: "goblin", min: 8, count: 2 },
    { kind: "skeleton", min: 11, count: 1 },
  ] as { kind: EnemyKind; min: number; count: number }[],
  traps: 5,
  chests: 3,
  /** No enemies or traps within this walking distance of the stair. */
  graceZone: 5,
  /** Enemy groups placed on or beside the main route (the rest go in side passages). */
  routeEncounters: 5,
  /** Minimum route distance between two of those encounters. */
  encounterSpacing: 4,
  /** At most this many traps on the main route. */
  maxRouteTraps: 1,
  /** Detour chests sit this many tiles off the main route (one freebie sits on it). */
  chestDetourMin: 2,
  chestDetourMax: 8,
  /** Chance each detour chest is trapped (the on-route freebie never is). */
  trappedChestChance: 0.5,

  // ---- stealth ----
  /** An unaware enemy notices you within this many tiles (line of sight needed). */
  sightLit: 5,
  /** Once hunting, they keep you in view this many tiles further. */
  huntSightBonus: 3,
  /** Turns a hunter searches your last known spot after losing sight, before giving up. */
  searchTurns: 4,
  /** Enemies notice the Rogue this many tiles later. */
  rogueStealth: 1,
  /** Added to every enemy's damage: fights should cost enough that avoiding them matters. */
  enemyDmgBonus: 1,

  // ---- levelling (resets every run) ----
  /** Total XP needed to reach level 2, 3, 4... */
  levelXp: [10, 24, 44, 70, 100],
  /** Endless runs last longer: a longer, steeper climb (cap 12) so levels keep coming past floor 2. */
  endlessLevelXp: [14, 34, 62, 98, 142, 196, 260, 334, 418, 512, 616],
  /** Each level: +max HP (and you heal this much) and +damage. */
  hpPerLevel: 5,
  dmgPerLevel: 2,
  /** Health restored on levelling up. */
  levelHeal: 2,
  /** XP per kill, by kind (ascent enemies add +2 per tier). */
  killXp: { rat: 3, bat: 3, goblin: 5, skeleton: 6, guardian: 18, keeper: 14, worm: 7 } as Record<EnemyKind, number>,
  /** XP for each chest you take from. */
  chestXp: 4,
  /** 1 XP for every this many new floor tiles you set eyes on. */
  exploreTilesPerXp: 8,
  /** The relic guardian. Kill it for experience, or snatch the relic and it chases you out. */
  guardianHp: 36,
  guardianDmg: 4,
  /** Guardian's ranged throw: answers players who keep their distance (whip, fireball). */
  guardianThrowRange: 5,
  guardianThrowDmg: 3,
  guardianThrowCd: 3,
  /** Health the guardian knits back per turn while you're out of its reach. */
  guardianMend: 1,
  /** A guardian chasing a snatched relic skips every Nth turn, so a clean getaway is possible. */
  guardianChaseRest: 4,
  /** Endless: share of max health you get back resting on the rope between floors. */
  restHeal: 0.25,
  /** The Gut: acid pools (always visible, never used up) and what they cost to wade through. */
  acidPools: 7,
  acidDmg: 2,
  /** A gut worm surfaces when you come within this many tiles. */
  wormReach: 2,
  /** Endless: gold for snatching a relic without killing its guardian. */
  snatchGold: 12,

  // ---- class abilities & passives ----
  /** Warrior's armour: damage taken off every hit (0 = Last Stand only). */
  warriorArmor: 1,
  /** Wizard's Kindling: Fireball cooldown turns removed per kill. */
  kindling: 2,
  /** How many items the pack holds. */
  packSlots: 3,
  braceCd: 5,
  fireballCd: 5,
  /** Gravedigger's Bury: cooldown, damage multiplier, health back on a kill. */
  buryCd: 6,
  buryMult: 2,
  buryHeal: 4,
  /** Fireball damage: adjacent, two tiles out, three tiles out. */
  fireballDmg: [11, 8, 5],
  /** Rogue's Disarm: uses per run. */
  disarmCharges: 3,
  /** Explorer's Survey: uses per run, reveal radius, and how long the way stays on the map. */
  surveyCharges: 2,
  surveyRadius: 6,
  surveyTurns: 10,

  // ---- the moving maze (way back only) ----
  /** Off for now: built and tested, not yet released. */
  mazeShifts: false,
  /** Turns after lifting the relic before the first shift, then turns between shifts. */
  shiftFirst: 6,
  shiftEvery: 7,
  /** How far from you (in tiles) a shift may happen. */
  shiftMin: 3,
  shiftMax: 8,

  // ---- collapse & ascent ----
  /** Turns between taking the relic and the first ring falling. */
  collapseDelay: 5,
  /** Turns per ring of collapse. */
  collapseRate: 2,
  /** Enemies dropped on the route home the moment the relic is taken. */
  relicWave: 0,
  /** The Keeper: rises near the exit when the relic is lifted and hunts you. Health, and spawn band (tiles from the ladder). */
  keeperHp: 14,
  keeperMin: 3,
  keeperMax: 7,
  /** It moves on two turns out of every three. */
  keeperRest: 3,
  /** A new ascent wave every N turns... */
  waveEvery: 15,
  /** ...while fewer than this many enemies are alive. */
  waveCap: 6,
  /** Waves cycle through these kinds in order. */
  waveKinds: ["rat", "goblin", "bat", "skeleton", "rat"] as EnemyKind[],
  /** Base tier of wave enemies (+2 HP, +0.5 dmg per tier); +1 in the last third before the stair. */
  waveTier: 2,
};
