export type RGB = readonly [number, number, number];

/**
 * Hue-shifted 3-to-5 shade material ramps (16-bit JRPG craft):
 * highlights lean warm, shadows lean cool, with rich jewel-tone accents.
 */
export const RAMPS = {
  stone: [
    [22, 26, 36],   // deep cool shadow
    [40, 46, 58],   // dark slate
    [64, 70, 82],   // mid stone
    [94, 98, 106],  // lit stone
    [128, 126, 122],// warm bevel highlight
  ] as readonly RGB[],
  moss: [
    [22, 38, 30],
    [36, 60, 40],
    [54, 88, 50],
    [80, 116, 62],
  ] as readonly RGB[],
  wood: [
    [38, 24, 20],
    [66, 42, 28],
    [102, 66, 38],
    [142, 98, 56],
  ] as readonly RGB[],
  iron: [
    [24, 26, 32],
    [48, 50, 58],
    [82, 86, 94],
    [130, 138, 148],
  ] as readonly RGB[],
  bone: [
    [82, 90, 108],
    [136, 144, 156],
    [194, 200, 204],
    [238, 236, 224],
  ] as readonly RGB[],
  gold: [
    [116, 68, 20],
    [184, 122, 28],
    [248, 194, 62],
    [255, 242, 168],
  ] as readonly RGB[],
  ruby: [
    [88, 16, 24],
    [168, 32, 36],
    [232, 56, 47],
    [255, 136, 110],
  ] as readonly RGB[],
  fur: [
    [36, 28, 28],
    [66, 52, 46],
    [102, 82, 68],
    [148, 122, 98],
  ] as readonly RGB[],
  goblin: [
    [28, 48, 32],
    [54, 88, 46],
    [92, 138, 64],
    [142, 184, 92],
  ] as readonly RGB[],
  bat: [
    [30, 22, 34],
    [58, 42, 62],
    [96, 70, 100],
    [164, 115, 255],
  ] as readonly RGB[],
} as const;

export const PAL = {
  void: [7, 9, 12] as RGB,
  rubble: [36, 38, 44] as RGB,
  wood: RAMPS.wood[2],
  woodDark: RAMPS.wood[1],
  iron: RAMPS.iron[1],
  steel: RAMPS.iron[3],
  bone: RAMPS.bone[3],
  gold: RAMPS.gold[2],
  goldDark: RAMPS.gold[1],
  moss: RAMPS.moss[2],
  blood: RAMPS.ruby[2],
  ember: [255, 108, 56] as RGB,
  arcane: RAMPS.bat[3],
  cyan: [86, 214, 255] as RGB,
  pale: [255, 236, 204] as RGB,
} as const;

export const FOG: RGB = PAL.void;
export const AMB_TINT: RGB = [0.42, 0.54, 0.76];
export const WARM_TINT: RGB = [1.0, 0.71, 0.38];

/** 4x4 Bayer ordered dithering threshold matrix, normalized to [0, 1). */
export const BAYER4 = new Float32Array([
  0 / 16,  8 / 16,  2 / 16, 10 / 16,
 12 / 16,  4 / 16, 14 / 16,  6 / 16,
  3 / 16, 11 / 16,  1 / 16,  9 / 16,
 15 / 16,  7 / 16, 13 / 16,  5 / 16,
]);

/**
 * Steps light intensity into discrete bands using 4x4 Bayer dithering (Queen's Domain finish).
 * Zero allocations; safe in per-pixel raycast loops.
 */
export function ditherLight(val: number, sx: number, sy: number, bands = 7): number {
  if (val <= 0) return 0;
  // in the dim and the far away, light falls off smoothly instead of in a checkerboard
  if (val < 0.22) return val;
  const clamped = val > 1.6 ? 1.6 : val;
  const scaled = (clamped / 1.6) * bands;
  const base = scaled | 0;
  const frac = scaled - base;
  const thresh = BAYER4[((sy & 3) << 2) | (sx & 3)];
  const stepped = frac > thresh ? base + 1 : base;
  return (stepped / bands) * 1.6;
}

/** Quantizes a 0..255 channel to 5-bit retro depth with Bayer dithering. */
export function ditherByte(v: number, sx: number, sy: number): number {
  const c = v < 0 ? 0 : v > 255 ? 255 : v;
  // dark pixels get a gentler pattern, so distant gloom reads as gloom, not static
  const b = (BAYER4[((sy & 3) << 2) | (sx & 3)] - 0.5) * (c < 40 ? 3 : 7);
  const q = Math.round((c + b) / 8) * 8;
  return q < 0 ? 0 : q > 255 ? 255 : q;
}

export function hexToRgb(h: string): [number, number, number] {
  const n = parseInt(h.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
