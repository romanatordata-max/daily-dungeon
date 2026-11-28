import { PAL, RAMPS, type RGB } from "./palette";

/**
 * Hand-pixeled cuboid face skins (Minecraft mob style + 16-bit JRPG pixel craft).
 * Compiled once to cached HTMLCanvasElements and mapped onto 3D cuboid faces with nearest-neighbour sampling.
 */

const SKIN_KEY: Record<string, RGB> = {
  // Neutrals & stone
  "k": [14, 16, 22],      // crisp dark outline / eye socket
  "s": RAMPS.stone[1],
  "S": RAMPS.stone[2],
  "L": RAMPS.stone[3],
  "H": RAMPS.stone[4],
  // Wood
  "w": RAMPS.wood[0],
  "W": RAMPS.wood[1],
  "b": RAMPS.wood[2],
  "B": RAMPS.wood[3],
  // Iron
  "i": RAMPS.iron[0],
  "I": RAMPS.iron[1],
  "j": RAMPS.iron[2],
  "J": RAMPS.iron[3],
  // Bone
  "o": RAMPS.bone[0],
  "O": RAMPS.bone[1],
  "n": RAMPS.bone[2],
  "N": RAMPS.bone[3],
  // Gold
  "d": RAMPS.gold[0],
  "D": RAMPS.gold[1],
  "g": RAMPS.gold[2],
  "G": RAMPS.gold[3],
  // Ruby / Ember
  "r": RAMPS.ruby[0],
  "R": RAMPS.ruby[1],
  "x": RAMPS.ruby[2],
  "X": RAMPS.ruby[3],
  "e": PAL.ember,
  // Fur (rat)
  "f": RAMPS.fur[0],
  "F": RAMPS.fur[1],
  "t": RAMPS.fur[2],
  "T": RAMPS.fur[3],
  "p": [156, 108, 104],   // rat nose/ear pink
  // Goblin
  "v": RAMPS.goblin[0],
  "V": RAMPS.goblin[1],
  "z": RAMPS.goblin[2],
  "Z": RAMPS.goblin[3],
  // Bat
  "u": RAMPS.bat[0],
  "U": RAMPS.bat[1],
  "a": RAMPS.bat[2],
  "A": RAMPS.bat[3],
  // Cyan eye
  "c": PAL.cyan,
  // Keeper: cold teal-grey cloth and its eyes
  "q": [26, 32, 36],
  "Q": [44, 54, 58],
  "y": [70, 84, 86],
  "Y": [150, 240, 220],
  // Moss
  "m": RAMPS.moss[1],
  "M": RAMPS.moss[2],
};

function makeSkin(rows: readonly string[]): HTMLCanvasElement {
  const h = rows.length;
  const w = rows[0].length;
  const cv = document.createElement("canvas");
  cv.width = w;
  cv.height = h;
  const ctx = cv.getContext("2d");
  if (!ctx) return cv;
  const img = ctx.createImageData(w, h);
  const d = img.data;
  for (let y = 0; y < h; y++) {
    const row = rows[y];
    for (let x = 0; x < w; x++) {
      const rgb = SKIN_KEY[row[x]] ?? RAMPS.stone[2];
      const o = (y * w + x) * 4;
      d[o] = rgb[0];
      d[o + 1] = rgb[1];
      d[o + 2] = rgb[2];
      d[o + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  return cv;
}

export interface SkinSet {
  // Chest
  chestFront: HTMLCanvasElement;
  chestSide: HTMLCanvasElement;
  chestLid: HTMLCanvasElement;
  // Relic & Plinth
  plinth: HTMLCanvasElement;
  relicGold: HTMLCanvasElement;
  // Enemies
  ratFace: HTMLCanvasElement;
  ratFur: HTMLCanvasElement;
  skelSkull: HTMLCanvasElement;
  skelRibs: HTMLCanvasElement;
  skelBone: HTMLCanvasElement;
  gobFace: HTMLCanvasElement;
  gobTunic: HTMLCanvasElement;
  batFace: HTMLCanvasElement;
  batFur: HTMLCanvasElement;
  batMembrane: HTMLCanvasElement;
  keeperRobe: HTMLCanvasElement;
  keeperFace: HTMLCanvasElement;
  keeperHood: HTMLCanvasElement;
  batWing: HTMLCanvasElement;
  guardHelm: HTMLCanvasElement;
  guardTorso: HTMLCanvasElement;
  guardStone: HTMLCanvasElement;
  // Collapse rubble
  rubbleSide: HTMLCanvasElement;
  rubbleTop: HTMLCanvasElement;
  rope: HTMLCanvasElement;
  rung: HTMLCanvasElement;
  // Props
  ironPlate: HTMLCanvasElement;
  flameBlock: HTMLCanvasElement;
}

let cachedSkins: SkinSet | null = null;

export function getSkins(): SkinSet {
  if (cachedSkins) return cachedSkins;
  cachedSkins = {
    chestFront: makeSkin([
      "dGwwwwwwwwGd",
      "DgBBbbbbBBgD",
      "DgbbDGGDbbgD",
      "DgwwGkkgwwgD",
      "DgbbDggDbbgD",
      "dGWWWWWWWWGd",
    ]),
    chestSide: makeSkin([
      "dGwwwwwwGd",
      "DgBBbbBBgD",
      "DgbbbbbbgD",
      "DgwwwwwwgD",
      "DgbbbbbbgD",
      "dGWWWWWWGd",
    ]),
    chestLid: makeSkin([
      "dGbbDGGDbbGd",
      "DgBBgGGgBBgD",
      "DgwwDggDwwgD",
      "dGWWdDDdWWGd",
    ]),
    plinth: makeSkin([
      "HHHHHH",
      "HLLMLL",
      "LSSmSL",
      "LSSSSS",
      "ssssss",
    ]),
    relicGold: makeSkin([
      "GGGGGG",
      "GggGgg",
      "GgDDgG",
      "GggGgg",
      "DDDDDD",
    ]),
    ratFace: makeSkin([
      "fTTTTf",
      "TxttxT",
      "tTppTt",
      "fFppFf",
    ]),
    ratFur: makeSkin([
      "fTtTFf",
      "FttTFf",
      "fFFfFf",
      "fFfFFf",
    ]),
    skelSkull: makeSkin([
      "oNNNNNo",
      "NnnnnnN",
      "NkkNkkN",
      "NkckkcN",
      "NnnknNN",
      "onknkno",
      "oOOOOOo",
    ]),
    skelRibs: makeSkin([
      "kNNNNk",
      "kOkkOk",
      "kNNNNk",
      "kOkkOk",
      "kNNNNk",
      "kkOOkk",
    ]),
    skelBone: makeSkin([
      "oNNo",
      "OnnO",
      "OnnO",
      "oOOo",
    ]),
    gobFace: makeSkin([
      "vZZZZv",
      "ZzzzzZ",
      "ZgzzgZ",
      "ZzzzzZ",
      "VzkkzV",
      "vVVVVv",
    ]),
    gobTunic: makeSkin([
      "vVVVVv",
      "VbbBbV",
      "VbwWbV",
      "vWWWWv",
      "vVVVVv",
    ]),
    batFur: makeSkin([
      "uUuUuu",
      "UaUuUu",
      "uUuaUu",
      "UuUuUa",
    ]),
    batMembrane: makeSkin([
      "kuuuuuuk",
      "uUUkUUUu",
      "uUkUUkUu",
      "kUUUkUUk",
    ]),
    keeperRobe: makeSkin([
      "qQqQyqQq",
      "QqQqQqQy",
      "qQyqQqQq",
      "QqQqqQyQ",
      "qQqQyqQq",
      "QqkQqQqQ",
      "qQqQqkQq",
      "kQkqkQkk",
    ]),
    keeperHood: makeSkin([
      "kQQQQQQk",
      "QyQQQQyQ",
      "QQkkkkQQ",
      "QkkkkkkQ",
    ]),
    keeperFace: makeSkin([
      "kkkkkkkk",
      "kOnnnnOk",
      "kYknnkYk",
      "kOnnnnOk",
      "kOkOkOkk",
      "kkOOOOkk",
    ]),
    batFace: makeSkin([
      "uAAAAu",
      "AaaaaA",
      "AkaakA",
      "uUUUUu",
    ]),
    batWing: makeSkin([
      "uuuuuu",
      "uUUaUu",
      "uUaUUu",
      "uuUUuu",
    ]),
    guardHelm: makeSkin([
      "sHHHHs",
      "HLLLLH",
      "LkkLkL",
      "LxkLkx",
      "LSSSSS",
      "ssssss",
    ]),
    guardTorso: makeSkin([
      "sHHHHHHs",
      "HLLmmLLH",
      "LSsxxsSL",
      "LSxeexSL",
      "LSsxxsSL",
      "LSSSSSSL",
      "ssssssss",
    ]),
    guardStone: makeSkin([
      "sHHHs",
      "HLmLH",
      "LSSSL",
      "sssss",
    ]),
    // broken stone: chipped edges, dark fractures, a little grit
    rope: makeSkin([
      "WwbW",
      "wbWW",
      "bWWw",
      "WWwb",
      "WwbW",
      "wbWW",
      "bWWw",
      "WWwb",
    ]),
    rung: makeSkin([
      "WWWWWWWW",
      "wWwwWwwW",
      "wwbwwwbw",
      "bbbbbbbb",
    ]),
    rubbleSide: makeSkin([
      "HLLkLLHL",
      "LSSkSSLS",
      "SSkSSsSS",
      "sSkksSSL",
      "SsSSkSSS",
      "LSsSkkSs",
      "SSSsSSkS",
      "ssksssss",
    ]),
    rubbleTop: makeSkin([
      "HLsLHHLs",
      "LSkSLsSL",
      "sSSLSSkS",
      "LkSSHLSs",
      "SLsSSkLS",
      "HSSkLSSH",
      "LsLSSsLk",
      "SLHsLSSL",
    ]),
    ironPlate: makeSkin([
      "iJJJJi",
      "JjjjjJ",
      "JjIIjJ",
      "iIIIIi",
    ]),
    flameBlock: makeSkin([
      "eGGe",
      "GGgG",
      "egee",
      "xeeX",
    ]),
  };
  return cachedSkins;
}
