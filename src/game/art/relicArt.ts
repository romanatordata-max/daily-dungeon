// Pixel portraits for the daily relic: one 16x16 sprite per object, recoloured and marked by its name.
// Letters: 1-4 metal (dark→light), g/G gem, k shadow, c glass, F/f flame, S/s stone, b/B wax, w/W wood.

import type { Relic } from "../lore";
import { SPRITES2 } from "./relicSprites2";

const R = (rows: string[]) => Array.from({ length: 16 }, (_, i) => ((rows[i] ?? "") + "................").slice(0, 16));

const SPRITES: Record<string, string[]> = {
  Crown: R([
    "",
    "",
    "",
    ".g.....GG.....g",
    ".3.....33.....3",
    ".32...3443...23",
    ".322.324423.223",
    ".32223222232223",
    ".23332g22g23332",
    ".22222222222222",
    ".1G1g1G11G1g1G1",
    ".22222222222222",
    ".11111111111111",
  ]),
  Lantern: R([
    "",
    "......2222",
    ".....2....2",
    "......2222",
    "....33333333",
    "....12222221",
    "....2cFFFFc2",
    "....2cFffFc2",
    "....2cfFFfc2",
    "....2ccffcc2",
    "....2cccccc2",
    "....12222221",
    "....33333333",
    ".....111111",
  ]),
  Bell: R([
    "",
    ".......22",
    "......2..2",
    "......3333",
    ".....334322",
    ".....342222",
    "....33422221",
    "....34222221",
    "....34222221",
    "...3342222211",
    "...3422222221",
    "..333333333311",
    "..222222222211",
    ".......11",
    ".......gg",
  ]),
  Key: R([
    "",
    "",
    "",
    "..3333",
    ".34..23",
    ".3....2",
    ".3....233333333",
    ".3....222222222",
    ".2....2.....2.2",
    ".22..21.....2.2",
    "..2221......1.1",
  ]),
  Chalice: R([
    "",
    "..333333333333",
    "..342222222221",
    "..342222222221",
    "...3422222221",
    "...3422g22221",
    "....34222221",
    ".....342221",
    "......3221",
    ".......21",
    ".......21",
    "......3221",
    ".....342221",
    "....33222211",
    "....22222221",
  ]),
  Mask: R([
    "",
    "....33333333",
    "...3444222222",
    "..344222222221",
    "..342222222221",
    "..32kk2222kk21",
    "..32kk2222kk21",
    "..322222222221",
    "..322223322221",
    "...3222222221",
    "...322kkkk221",
    "....32222221",
    ".....322221",
    "......2221",
  ]),
  Censer: R([
    "",
    ".......2",
    ".......2",
    "......323",
    ".....3...2",
    "....3.....2",
    "....3343332",
    "...3k3k3k3k2",
    "..34222222221",
    "..34222g22221",
    "...322222221",
    "....3222221",
    ".....11111",
    "......3.2",
    ".....33.22",
  ]),
  Compass: R([
    "",
    "......3333",
    "....33222222",
    "...3222222221",
    "..322SSSSSS221",
    "..32SSSSSSSS21",
    ".32SSSSkSSSSS21",
    ".32SSSSkSSSSS21",
    ".32SSSSgSSSSS21",
    ".32SSSSgSSSSS21",
    "..32SSSgSSSS21",
    "..322SSSSSS221",
    "...3222222221",
    "....11222211",
    "......1111",
  ]),
  Ring: R([
    "",
    "......gGG",
    ".....gggGg",
    "......ggg",
    ".....33223",
    "....34....23",
    "...34......21",
    "...3........1",
    "...3........1",
    "...2........1",
    "...22......11",
    "....22....11",
    ".....222211",
  ]),
  Hourglass: R([
    "",
    "..333333333333",
    "...2222222222",
    "...3........1",
    "...3FFFFFFFF1",
    "....3FFFFFF1",
    ".....3FFFF1",
    "......3FF1",
    "......3..1",
    ".....3.F..1",
    "....3......1",
    "...3..FFFF..1",
    "...3FFFFFFFF1",
    "...2222222222",
    "..333333333333",
  ]),
  Seal: R([
    "",
    ".......33",
    "......3442",
    "......3222",
    ".......32",
    ".......32",
    ".......32",
    "......3321",
    ".....342221",
    ".....322221",
    "....11111111",
    "",
    "...gGGggggggg",
    "..gGgggkkgggg1",
    "...ggggggggg1",
  ]),
  Mirror: R([
    "",
    ".....333333",
    "....3cccc4c2",
    "...3ccccc4cc2",
    "...3cccc4ccc2",
    "...3ccc4cccc2",
    "...3cccccccc2",
    "....3cccccc2",
    ".....322222",
    ".......32",
    ".......32",
    ".......32",
    "......3322",
    ".......21",
  ]),
  Idol: R([
    "",
    "......3333",
    ".....342222",
    "....3g2222g2",
    "....32222221",
    "....32kkkk21",
    ".....322221",
    "...3342222211",
    "..342222222222",
    "..32.322221.21",
    "..32.322221.21",
    ".....322221",
    ".....32..21",
    "....332..221",
    "...3322222211",
  ]),
  Astrolabe: R([
    "",
    "......3333",
    "....33.22.22",
    "...3...22...2",
    "..3....22....2",
    "..3..3333332.2",
    ".3..3..gg..2..1",
    ".32222gGGg22222",
    ".3..3..gg..2..1",
    "..3..3222222.2",
    "..3....22....2",
    "...3...22...2",
    "....33.22.11",
    "......2211",
  ]),
  Reliquary: R([
    "",
    ".......33",
    "......3442",
    ".....342222",
    "....34222222",
    "...3422222222",
    "...2222222222",
    "...3g3222223g",
    "...3422gg2221",
    "...342gGGg221",
    "...3422gg2221",
    "...3422222221",
    "...2222222222",
    "...1.1....1.1",
  ]),
  Sceptre: R([
    "",
    "..........gGg",
    ".........gGGgg",
    ".........gggg",
    "........3.gg",
    ".......342",
    "......342",
    ".....342",
    "....342",
    "...342",
    "..342",
    ".342",
    ".32",
  ]),
  Lute: R([
    "",
    "..33",
    "..342",
    "...32",
    "....w2",
    ".....w2",
    "......w2",
    ".......ww",
    "......wWWWww",
    ".....wWWkWWww",
    ".....wWkkkWWw",
    ".....wWWkWWWw",
    "......wWWWWw",
    ".......wwww",
  ]),
  Gauntlet: R([
    "",
    "....3.3.3.3",
    "....3.3.3.3",
    "....2.2.2.2",
    "...334343432",
    "...3422222221",
    ".33422222221",
    ".342422222221",
    "..3242222221",
    "...3222222221",
    "...3222222221",
    "....32222221",
    "....g3333331",
    "....22222221",
  ]),
  Candle: R([
    "",
    ".......F",
    "......FfF",
    "......fFf",
    ".......f",
    "......bbb",
    "......bBb",
    "......bBb",
    "......bBb",
    "......bbbb",
    "......bBb",
    "...3333333333",
    "....22222222",
    ".....111111",
  ]),
  Tablet: R([
    "",
    "....SSSSSSS",
    "...SSSSSSSSS",
    "..SScSccSScSS",
    "..SSSSSSSSSSs",
    "..ScSccScSSSs",
    "..SSSSSSSSSSs",
    "..SccScScccSs",
    "..SSSSSSSSSSs",
    "..ScSScScSScs",
    "..SSSSSSSSSSs",
    "..sssssssssss",
  ]),
};

type RGB = [number, number, number];
const hex = (h: string): RGB => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];

const METALS: Record<string, string[]> = {
  gold: ["#7a4a14", "#d0952e", "#ffc94d", "#fff0b0"],
  iron: ["#2e353b", "#5a6670", "#8f9ca6", "#d0d8de"],
  ash: ["#3a3634", "#6b6560", "#9a938c", "#cfc8c0"],
  bone: ["#6e6656", "#b8ad96", "#e8dcc4", "#fffaf0"],
  drowned: ["#17302c", "#2f6b60", "#5aa596", "#a8e0d0"],
};
const GEMS: [string, string][] = [
  ["#b8281f", "#ff6a5c"],
  ["#2457b8", "#7fb4ff"],
  ["#1f8a4c", "#7fe0a0"],
  ["#7a3ab8", "#c8a0ff"],
];

function hash(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

/** Draw the relic as a 16x16 pixel sprite (plus outline) into a fresh 18x18 canvas. */
export function relicCanvas(relic: Relic): HTMLCanvasElement {
  const rows = (SPRITES[relic.noun] ?? SPRITES.Crown).map((r) => r.split(""));
  const adj = relic.adj ?? "";
  const h = hash(relic.name);

  const metal =
    adj === "Iron" ? METALS.iron : adj === "Ashen" || adj === "Forgotten" ? METALS.ash : adj === "Pale" ? METALS.bone : adj === "Drowned" || adj === "Sunken" ? METALS.drowned : METALS.gold;
  const gem = adj === "Blind" ? ["#14181c", "#2a3036"] : GEMS[h % GEMS.length];
  const pal: Record<string, string> = {
    "1": metal[0], "2": metal[1], "3": metal[2], "4": metal[3],
    g: gem[0], G: gem[1],
    k: "#0a0c10",
    c: "#8fd0e0",
    F: adj === "Unlit" ? "#2a2e34" : "#ffd27a",
    f: adj === "Unlit" ? "#1a1d22" : "#ff8a2b",
    S: "#8f9ca6", s: "#4a545c",
    b: "#e8dcc4", B: "#fffaf0",
    w: "#5a361c", W: "#9a6234",
  };

  // Marks from the name.
  const solid = (x: number, y: number) => y >= 0 && y < 16 && x >= 0 && x < 16 && rows[y][x] !== ".";
  if (adj === "Broken" || adj === "Crooked") {
    // a crack running down and across the body
    let x = 5 + (h % 5);
    for (let y = 2; y < 15; y++) {
      if (solid(x, y)) rows[y][x] = "k";
      if (y % 3 === 0) x += (h >> y) & 1 ? 1 : -1;
    }
  }
  const extra: { x: number; y: number; c: string }[] = [];
  if (adj === "Weeping") {
    // tears gathering at the lowest point and dripping off
    let bx = 7, by = 0;
    for (let x = 4; x < 12; x++) for (let y = 15; y >= 0; y--) if (solid(x, y)) { if (y > by) { by = y; bx = x; } break; }
    for (const [dy, a] of [[1, 1], [3, 0.8], [5, 0.55]] as const) if (by + dy < 16) extra.push({ x: bx, y: by + dy, c: `rgba(143,208,224,${a})` });
    extra.push({ x: Math.max(1, bx - 4), y: Math.min(15, by), c: "rgba(143,208,224,0.7)" });
  }
  if (adj === "Drowned" || adj === "Sunken") {
    for (let x = 0; x < 16; x++) {
      let y = 15;
      while (y >= 0 && !solid(x, y)) y--;
      if (y >= 0 && (h >> x) & 1) extra.push({ x, y, c: "#3f7a3a" });
    }
  }

  const cv = document.createElement("canvas");
  cv.width = 18;
  cv.height = 18;
  const c = cv.getContext("2d")!;
  // outline
  c.fillStyle = "#07090c";
  for (let y = 0; y < 16; y++)
    for (let x = 0; x < 16; x++) {
      if (rows[y][x] === ".") continue;
      c.fillRect(x, y + 1, 3, 1);
      c.fillRect(x + 1, y, 1, 3);
    }
  for (let y = 0; y < 16; y++)
    for (let x = 0; x < 16; x++) {
      const ch = rows[y][x];
      if (ch === ".") continue;
      c.fillStyle = pal[ch] ?? metal[1];
      c.fillRect(x + 1, y + 1, 1, 1);
    }
  for (const e of extra) {
    c.fillStyle = e.c;
    c.fillRect(e.x + 1, e.y + 1, 1, 1);
  }
  void hex;
  return cv;
}

for (const [k, rows] of Object.entries(SPRITES2)) SPRITES[k] = R(rows);

export const RELIC_NOUNS = Object.keys(SPRITES);
