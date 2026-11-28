import { RAMPS, type RGB } from "./palette";

/**
 * Hand-pixeled 16x16 world surface textures compiled once from string grids.
 * Every wall, floor, ceiling, rubble, bridge, and entrance tile shares the same 16x16 texel grid.
 */
export const TEX_SIZE = 16;

const KEY: Record<string, RGB> = {
  ".": RAMPS.stone[0], // mortar / deep crack
  "1": RAMPS.stone[1], // dark stone
  "2": RAMPS.stone[2], // mid stone
  "3": RAMPS.stone[3], // lit stone
  "4": RAMPS.stone[4], // warm stone bevel
  "m": RAMPS.moss[0],  // deep moss
  "M": RAMPS.moss[1],  // mid moss
  "g": RAMPS.moss[2],  // bright moss
  "G": RAMPS.moss[3],  // moss tip
  "w": RAMPS.wood[0],  // wood seam
  "W": RAMPS.wood[1],  // dark plank
  "b": RAMPS.wood[2],  // mid plank
  "B": RAMPS.wood[3],  // warm plank highlight
  "i": RAMPS.iron[1],  // dark iron
  "I": RAMPS.iron[3],  // bright nail/rim
  "e": [44, 68, 84],   // entrance dark
  "E": [76, 118, 134], // entrance mid
  "c": [118, 168, 178],// entrance rune highlight
  "a": [22, 36, 52],   // standing water, deep
  "A": [44, 72, 96],   // water, mid
  "h": [140, 182, 200],// water glint
  "o": [150, 140, 118],// carved / bone highlight
  "O": [96, 90, 78],   // carved shadow / bone dark
  "r": [56, 40, 30],   // root dark
  "R": [96, 70, 48],   // root light
};

function compileGrid(rows: readonly string[]): Uint8Array {
  const buf = new Uint8Array(TEX_SIZE * TEX_SIZE * 3);
  for (let y = 0; y < TEX_SIZE; y++) {
    const row = rows[y];
    for (let x = 0; x < TEX_SIZE; x++) {
      const rgb = KEY[row[x]] ?? RAMPS.stone[2];
      const o = (y * TEX_SIZE + x) * 3;
      buf[o] = rgb[0];
      buf[o + 1] = rgb[1];
      buf[o + 2] = rgb[2];
    }
  }
  return buf;
}

const WALL_A = [
  "................",
  ".4444331.4433321",
  ".4332221.4322211",
  ".3222111.3221111",
  "................",
  "3321.44443321.44",
  "2211.43322211.43",
  "2111.32221111.32",
  "................",
  ".4433221.4443321",
  ".4322.21.4332211",
  ".3221.11.3221111",
  "................",
  "MggM.4433221M.gM",
  "gGGg.332211Mg.Gg",
  "mMMm.mM111mMM.mM",
];

const WALL_B = [
  "................",
  ".4433321.4443321",
  ".4322211.4332.11",
  ".3221111.3221.11",
  "................",
  "4321.44333221.43",
  "3211.43222111.32",
  "2111.32211111.21",
  "................",
  ".4443321.4433221",
  ".4332211.4322211",
  ".3222111.3221111",
  "................",
  "4321.gG332211.M4",
  "321M.Gg22111M.g3",
  "mMMm.mMm111mM.Mm",
];

const WALL_C = [
  "................",
  ".4433221.4443311",
  ".432.211.4332211",
  ".322.111.3222111",
  "................",
  "4331.44433221.44",
  "3221.43322111.43",
  "2211.32211111.32",
  "................",
  ".4433321.4433221",
  ".4322211.432.211",
  ".3221111.321.111",
  "................",
  "gM21.443321gM.43",
  "GM11.33221MGg.32",
  "mM1m.mM111mMM.m1",
];

const WALL_D = [
  "................",
  ".4443321.4433211",
  ".4332211.4322111",
  ".3221111.3221111",
  "................",
  "3321.44332211.43",
  "2211.43222111.32",
  "2111.32211111.21",
  "................",
  ".4433221.4443321",
  ".4322111.4332211",
  ".3221111.3221111",
  "................",
  "4321.44332211.gM",
  "3211.3322111M.Gg",
  "m111.m11111mM.mM",
];

const FLOOR_A = [
  "................",
  ".3332221.3322211",
  ".3222211.3222111",
  ".2222111.2221111",
  ".2221111.2211111",
  ".2211111.2211.11",
  ".2111111.2111111",
  ".1111111.1111111",
  "................",
  ".3322211.3332221",
  ".3222111.3222211",
  ".2221111.2222111",
  ".2211111.2221111",
  ".2111111.2211111",
  ".1111111.2111111",
  ".1111111.1111111",
];

const FLOOR_B = [
  "................",
  ".3322211.3332221",
  ".3222111.3222111",
  ".2221111.2221111",
  ".2211111.2211111",
  ".2111111.2111111",
  ".1111111.1111111",
  ".111111M.1111111",
  "................",
  ".3332211.3322211",
  ".3222111.3221111",
  ".2221111.2211111",
  ".2211111.2111111",
  ".2111111.2111111",
  ".1111111.1111111",
  ".1111111.1111111",
];

const CEIL_A = [
  "................",
  ".1111111.1111111",
  ".1122211.1122211",
  ".1121111.1121111",
  ".1111111.1111111",
  ".1111111.1111111",
  ".1111111.1111111",
  ".1111111.1111111",
  "................",
  ".1111111.1111111",
  ".1122211.1122211",
  ".1121111.1121111",
  ".1111111.1111111",
  ".1111111.1111111",
  ".1111111.1111111",
  ".1111111.1111111",
];

const RUBBLE_A = [
  "..11....221.....",
  ".1221..1321..11.",
  ".1111..111..1221",
  "............111.",
  "...121...11.....",
  "..1321..1221....",
  "..111...111.....",
  "................",
  ".11....1221...1.",
  "1221..13211..121",
  "111...1111...111",
  "................",
  "...111....121...",
  "..1221...1321...",
  "..111....111....",
  "................",
];

const BRIDGE_A = [
  "wwwwwwwwwwwwwwww",
  "BBBBbbbbbbbbBBBB",
  "bbIbbbbbbbbbbIbb",
  "WWWWWWWWWWWWWWWW",
  "wwwwwwwwwwwwwwww",
  "bbbbBBBBbbbbbbbb",
  "bbIbbbbbbbbbbIbb",
  "WWWWWWWWWWWWWWWW",
  "wwwwwwwwwwwwwwww",
  "BBBBbbbbbbbbBBBB",
  "bbIbbbbbbbbbbIbb",
  "WWWWWWWWWWWWWWWW",
  "wwwwwwwwwwwwwwww",
  "bbbbBBBBbbbbbbbb",
  "bbIbbbbbbbbbbIbb",
  "WWWWWWWWWWWWWWWW",
];

const ENTRANCE_A = [
  "eeeeeeeeeeeeeeee",
  "eEEEEEEEEEEEEEEe",
  "eEccccccccccccEe",
  "eEcEEEEEEEEEEcEe",
  "eEcEeeeeeeeeEcEe",
  "eEcEeEEEEEEeEcEe",
  "eEcEeEccccEeEcEe",
  "eEcEeEcEEcEeEcEe",
  "eEcEeEcEEcEeEcEe",
  "eEcEeEccccEeEcEe",
  "eEcEeEEEEEEeEcEe",
  "eEcEeeeeeeeeEcEe",
  "eEcEEEEEEEEEEcEe",
  "eEccccccccccccEe",
  "eEEEEEEEEEEEEEEe",
  "eeeeeeeeeeeeeeee",
];

// ---------------------------------------------------------------- variants
// Extra surfaces are painted on top of the base grids, so they keep the same brick rhythm.

type Op = [number, number, string];
function paint(base: readonly string[], ops: Op[]): string[] {
  const g = base.map((r) => r.split(""));
  for (const [x, y, c] of ops) if (y >= 0 && y < 16 && x >= 0 && x < 16) g[y][x] = c;
  return g.map((r) => r.join(""));
}
const line = (pts: [number, number][], c: string): Op[] => pts.map(([x, y]) => [x, y, c] as Op);

/** A long crack zig-zagging down through the stones. */
const WALL_CRACK = paint(WALL_B, [
  ...line([[9, 0], [9, 1], [8, 2], [8, 3], [7, 4], [7, 5], [6, 6], [7, 7], [7, 8], [8, 9], [8, 10], [9, 11], [9, 12], [10, 13], [10, 14]], "."),
  ...line([[10, 1], [9, 3], [8, 5], [8, 7], [9, 9], [10, 11], [11, 13]], "1"),
]);

/** Roots pushing through the mortar and hanging down. */
const WALL_ROOTS = paint(WALL_D, [
  ...line([[3, 0], [3, 1], [4, 2], [4, 3], [4, 4], [3, 5], [3, 6], [3, 7], [4, 8], [4, 9]], "r"),
  ...line([[2, 1], [5, 3], [2, 6], [5, 8]], "R"),
  ...line([[11, 0], [11, 1], [12, 2], [12, 3], [11, 4], [11, 5], [11, 6]], "r"),
  ...line([[12, 1], [13, 3], [10, 5]], "R"),
  ...line([[7, 0], [7, 1], [7, 2]], "r"),
]);

/** Water seeping from a joint and running down, glistening. */
const WALL_SEEP = paint(WALL_A, [
  ...line([[6, 4], [6, 5], [6, 6], [6, 7], [6, 8], [6, 9], [6, 10], [6, 11], [6, 12], [5, 13], [5, 14], [5, 15]], "A"),
  ...line([[7, 5], [7, 7], [7, 9], [7, 11]], "a"),
  ...line([[6, 6], [6, 10], [5, 14]], "h"),
  ...line([[10, 8], [10, 9], [10, 10], [10, 11], [10, 12]], "a"),
]);

/** An ossuary niche: a dark recess with a skull resting in it. */
const WALL_NICHE = paint(WALL_C, [
  ...[4, 5, 6, 7, 8, 9, 10, 11].flatMap((x) => [5, 6, 7, 8, 9, 10, 11].map((y) => [x, y, "."] as Op)),
  ...line([[4, 4], [5, 4], [6, 4], [7, 4], [8, 4], [9, 4], [10, 4], [11, 4]], "4"),
  ...line([[3, 5], [3, 6], [3, 7], [3, 8], [3, 9], [3, 10], [3, 11], [12, 5], [12, 6], [12, 7], [12, 8], [12, 9], [12, 10], [12, 11]], "3"),
  ...line([[4, 12], [5, 12], [6, 12], [7, 12], [8, 12], [9, 12], [10, 12], [11, 12]], "2"),
  // skull
  ...line([[6, 7], [7, 7], [8, 7], [9, 7], [5, 8], [6, 8], [9, 8], [10, 8], [5, 9], [7, 9], [8, 9], [10, 9], [6, 10], [9, 10], [6, 11], [7, 11], [8, 11], [9, 11]], "o"),
  ...line([[6, 9], [9, 9], [7, 10], [8, 10]], "O"),
]);

/** A carved sigil on a dressed block: an eye inside a doorway. */
const WALL_CARVED = paint(WALL_D, [
  ...[3, 4, 5, 6, 7, 8, 9, 10, 11, 12].flatMap((x) => [5, 6, 7, 8, 9, 10, 11].map((y) => [x, y, "2"] as Op)),
  ...line([[5, 11], [5, 10], [5, 9], [5, 8], [6, 7], [7, 6], [8, 6], [9, 7], [10, 8], [10, 9], [10, 10], [10, 11]], "O"),
  ...line([[6, 9], [7, 8], [8, 8], [9, 9], [7, 10], [8, 10]], "O"),
  ...line([[7, 9], [8, 9]], "o"),
  ...line([[3, 4], [4, 4], [5, 4], [6, 4], [7, 4], [8, 4], [9, 4], [10, 4], [11, 4], [12, 4]], "."),
  ...line([[3, 12], [4, 12], [5, 12], [6, 12], [7, 12], [8, 12], [9, 12], [10, 12], [11, 12], [12, 12]], "."),
]);

/** Moss climbing much higher than usual. */
const WALL_OVERGROWN = paint(WALL_A, [
  ...line([[0, 9], [1, 9], [1, 10], [2, 10], [0, 11], [1, 11], [2, 11], [3, 11]], "M"),
  ...line([[1, 8], [0, 10], [3, 10], [2, 9]], "g"),
  ...line([[12, 9], [13, 9], [13, 10], [14, 10], [15, 10], [12, 11], [13, 11], [14, 11], [15, 11], [14, 8]], "M"),
  ...line([[13, 8], [15, 9], [12, 10]], "G"),
  ...line([[6, 11], [7, 11], [8, 11], [7, 10]], "m"),
]);

const FLOOR_CRACK = paint(FLOOR_A, line([[3, 2], [4, 3], [4, 4], [5, 5], [6, 5], [7, 6], [9, 9], [10, 10], [10, 11], [11, 12], [12, 12]], "."));

const FLOOR_PUDDLE = paint(FLOOR_B, [
  ...[[4, 5, 9], [3, 6, 11], [3, 7, 12], [2, 8, 12], [3, 9, 12], [4, 10, 11], [6, 11, 10]].flatMap(([x0, y, x1]) => Array.from({ length: x1 - x0 + 1 }, (_, k) => [x0 + k, y, "a"] as Op)),
  ...line([[5, 6], [6, 6], [7, 6], [4, 7], [5, 7], [9, 8], [10, 8], [8, 9], [9, 9], [10, 9]], "A"),
  ...line([[6, 7], [7, 7], [10, 10]], "h"),
]);

const FLOOR_MOSSY = paint(FLOOR_A, [
  ...line([[1, 1], [2, 1], [1, 2], [2, 2], [3, 2], [1, 3], [9, 13], [10, 13], [11, 13], [10, 14], [11, 14], [12, 14], [13, 9], [14, 9], [14, 10]], "M"),
  ...line([[2, 1], [10, 13], [14, 9]], "g"),
  ...line([[3, 3], [12, 13], [13, 10]], "m"),
]);

const FLOOR_BONES = paint(FLOOR_B, [
  ...line([[3, 4], [4, 4], [5, 5], [6, 5], [7, 6]], "o"),
  ...line([[2, 3], [2, 5], [8, 5], [8, 7]], "O"),
  ...line([[11, 10], [11, 11], [12, 12]], "o"),
]);

const CEIL_BEAM = paint(CEIL_A, [
  ...[6, 7, 8, 9].flatMap((y) => Array.from({ length: 16 }, (_, x) => [x, y, y === 6 ? "b" : y === 9 ? "w" : (x % 5 === 2 ? "w" : "W")] as Op)),
  ...line([[3, 7], [12, 7]], "I"),
  ...line([[3, 8], [12, 8]], "i"),
]);

const CEIL_ROCK = [
  "1111111.11111111",
  "1121111.11211111",
  "1222111..1111211",
  "111111111.111221",
  "11.111111.111111",
  "1...11211111.111",
  "11.112221111..11",
  "1111111111111.11",
  "1112111.11111111",
  "112221...1121111",
  "11111..111222111",
  ".11111.111111111",
  "..11111111111..1",
  "1.11211111111.11",
  "1112221111111111",
  "1111111111211111",
];

const CEIL_STAIN = paint(CEIL_A, [
  ...line([[5, 3], [6, 3], [7, 3], [4, 4], [8, 4], [4, 5], [8, 5], [5, 6], [6, 6], [7, 6]], "A"),
  ...line([[5, 4], [6, 4], [7, 4], [5, 5], [6, 5], [7, 5]], "a"),
  ...line([[6, 5]], "h"),
]);

const CEIL_ROOTS = paint(CEIL_A, [
  ...line([[2, 2], [3, 3], [4, 3], [5, 4], [6, 4], [7, 5], [8, 5], [9, 6], [10, 7], [11, 7], [12, 8]], "r"),
  ...line([[4, 4], [8, 6], [11, 8]], "R"),
  ...line([[13, 12], [12, 12], [11, 13], [10, 13], [9, 14]], "r"),
]);

export interface TextureAtlas {
  walls: Uint8Array[];
  floors: Uint8Array[];
  ceils: Uint8Array[];
  rubbles: Uint8Array[];
  bridge: Uint8Array;
  entrance: Uint8Array;
}

let cachedAtlas: TextureAtlas | null = null;

export function getTextures(): TextureAtlas {
  if (cachedAtlas) return cachedAtlas;
  cachedAtlas = {
    // walls 0-3 are plain brick; 4+ are the rarer details (see wallBase in the renderer)
    walls: [WALL_A, WALL_B, WALL_C, WALL_D, WALL_CRACK, WALL_ROOTS, WALL_SEEP, WALL_NICHE, WALL_CARVED, WALL_OVERGROWN].map(compileGrid),
    // floors 0-1 plain; 2 crack, 3 puddle, 4 moss, 5 bones
    floors: [FLOOR_A, FLOOR_B, FLOOR_CRACK, FLOOR_PUDDLE, FLOOR_MOSSY, FLOOR_BONES].map(compileGrid),
    // ceilings 0 plain; 1 beam, 2 rough rock, 3 water stain, 4 roots
    ceils: [CEIL_A, CEIL_BEAM, CEIL_ROCK, CEIL_STAIN, CEIL_ROOTS].map(compileGrid),
    rubbles: [compileGrid(RUBBLE_A)],
    bridge: compileGrid(BRIDGE_A),
    entrance: compileGrid(ENTRANCE_A),
  };
  return cachedAtlas;
}
