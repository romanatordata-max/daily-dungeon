import { ENEMIES } from "./content";
import { awareness, hasLOS, ladderTile, lightRadius, relicOf, spawnPoint, type GameState } from "./engine";
import { idx } from "./maze";
import { tileHash } from "./rng";
import { TILE, type Enemy } from "./types";
import { TUNING } from "./tuning";
import { AMB_TINT, FOG, PAL, WARM_TINT, ditherByte, ditherLight, hexToRgb, type RGB } from "./art/palette";
import { TEX_SIZE, getTextures, type TextureAtlas } from "./art/textures";
import { getSkins, type SkinSet } from "./art/skins";
import { relicCanvas } from "./art/relicArt";

export interface Cam {
  x: number;
  z: number;
  yaw: number;
  y: number;
  roll: number;
  shakeX: number;
  shakeY: number;
}

const NEAR = 0.06;
/** Shared voxel unit: 1/16 of a tile, matching the 16x16 world texel grid. */
const V = 1 / 16;

let P_AMB_R = 0.075;
let P_AMB_G = 0.085;
let P_AMB_B = 0.105;

/**
 * Each place down the Maw has its own light: a colour grade on stone, its own ambient and mist.
 * The Daily keeps the original look.
 */
type Look = { grade: [number, number, number]; desat: number; amb: [number, number, number]; mist: [number, number, number]; ribs?: boolean };
const LOOKS: Record<string, Look> = {
  base: { grade: [1, 1, 1], desat: 0, amb: [0.075, 0.085, 0.105], mist: [0.42, 0.44, 0.5] },
  drowned: { grade: [0.8, 1.0, 1.16], desat: 0.1, amb: [0.055, 0.09, 0.12], mist: [0.34, 0.46, 0.55] },
  warrens: { grade: [1.14, 0.98, 0.78], desat: 0, amb: [0.088, 0.078, 0.066], mist: [0.47, 0.42, 0.37] },
  ossuary: { grade: [1.06, 1.04, 0.98], desat: 0.45, amb: [0.08, 0.084, 0.094], mist: [0.5, 0.5, 0.52] },
  holds: { grade: [1.22, 0.95, 0.7], desat: 0, amb: [0.1, 0.075, 0.055], mist: [0.52, 0.42, 0.32] },
  gut: { grade: [1.55, 0.66, 0.74], desat: 0, amb: [0.07, 0.1, 0.055], mist: [0.32, 0.54, 0.22], ribs: true },
};
let LOOK: Look = LOOKS.base;
let BREATH = 1;
let MIST_R = 0.42, MIST_G = 0.44, MIST_B = 0.5;

function setLook(theme: string | null | undefined, time: number) {
  LOOK = (theme && LOOKS[theme]) || LOOKS.base;
  [P_AMB_R, P_AMB_G, P_AMB_B] = LOOK.amb;
  [MIST_R, MIST_G, MIST_B] = LOOK.mist;
  BREATH = LOOK.ribs ? 1 + 0.07 * Math.sin(time * 1.7) : 1;
}

/** Grade a texture sample into this place's colours. */
function grade() {
  if (LOOK === LOOKS.base) return;
  if (LOOK.desat > 0) {
    const l = OUT[0] * 0.3 + OUT[1] * 0.55 + OUT[2] * 0.15;
    OUT[0] += (l - OUT[0]) * LOOK.desat;
    OUT[1] += (l - OUT[1]) * LOOK.desat;
    OUT[2] += (l - OUT[2]) * LOOK.desat;
  }
  OUT[0] *= LOOK.grade[0] * BREATH;
  OUT[1] *= LOOK.grade[1];
  OUT[2] *= LOOK.grade[2];
}

const OUT = new Float32Array(3);
function done(r: number, g: number, b: number, flag: number): number {
  OUT[0] = r;
  OUT[1] = g;
  OUT[2] = b;
  return flag;
}

function lanternI(d: number, R: number): number {
  if (d >= R) return 0;
  return Math.pow(1 - d / R, 1.25);
}

function torchI(d: number): number {
  if (d >= 2.2) return 0;
  const t = 1 - d / 2.2;
  return 0.36 * t * t;
}

/** Stone runs warm near the stair and cold near the relic (by walking distance). */
function warmTint(w: number) {
  OUT[0] *= 0.82 + 0.34 * w;
  OUT[1] *= 0.95 + 0.05 * w;
  OUT[2] *= 1.22 - 0.4 * w;
}

function sampleTex(buf: Uint8Array, u: number, v: number, scale = 1): void {
  const tx = ((u * TEX_SIZE) | 0) & 15;
  const ty = ((v * TEX_SIZE) | 0) & 15;
  const o = (ty * TEX_SIZE + tx) * 3;
  const inv = scale / 255;
  OUT[0] = buf[o] * inv;
  OUT[1] = buf[o + 1] * inv;
  OUT[2] = buf[o + 2] * inv;
}

function floorBase(
  atlas: TextureAtlas,
  s: GameState,
  tx: number,
  tz: number,
  fu: number,
  fv: number,
  t: number
): number {
  if (tx < 0 || tz < 0 || tx >= s.w || tz >= s.h) return done(0.1, 0.1, 0.12, 0);
  const i = tz * s.w + tx;
  const tile = s.tiles[i];
  const h = tileHash(tx, tz, 17);

  // Collapsed ground: dark rubble chunks; the spreading rim glows ember red.
  if (tile === TILE.RUBBLE) {
    sampleTex(atlas.rubbles[0], fu, fv, 1);
    const cd = s.collapseDist[i];
    if (cd >= s.collapseFrontier - 1 && cd <= s.collapseFrontier) {
      const pulse = 0.5 + 0.5 * Math.sin(t * 4 + tx * 0.8 + tz * 0.6);
      return done(OUT[0] + 0.34 * pulse, OUT[1] * 0.72 + 0.05 * pulse, OUT[2] * 0.55, 1);
    }
    return 0;
  }

  // The next tiles to fall: animated red hatch marking the moving edge.
  if (s.relicTaken && tile !== TILE.BRIDGE && s.collapseDist[i] === s.collapseFrontier + 1) {
    const q = ((Math.floor(fu * 16) + Math.floor(fv * 16) + Math.floor(t * 6)) & 7) < 4;
    return q ? done(0.62, 0.13, 0.11, 2) : done(0.2, 0.06, 0.06, 2);
  }

  if (tile === TILE.BRIDGE) {
    sampleTex(atlas.bridge, fu, fv, 1);
    return 0;
  }

  if (tile === TILE.ENTRANCE) {
    sampleTex(atlas.entrance, fu, fv, 1);
    const p = 0.5 + 0.5 * Math.sin(t * 2.2);
    return done(OUT[0] * (0.85 + 0.25 * p), OUT[1] * (0.95 + 0.3 * p), OUT[2] * (1.0 + 0.25 * p), 1);
  }

  const fv2 = floorVariant(tx, tz);
  sampleTex(atlas.floors[fv2], fu, fv, 1);
  if (fv2 === 3) {
    // standing water catches the light and shivers now and then
    const shimmer = 0.5 + 0.5 * Math.sin(t * 3 + fu * 9 + fv * 7);
    if (OUT[2] > OUT[0] * 1.3) return done(OUT[0] * (1.0 + 0.5 * shimmer), OUT[1] * (1.05 + 0.6 * shimmer), OUT[2] * (1.15 + 0.7 * shimmer), 0);
  }
  return 0;
}

/** Which floor a tile gets: mostly plain stone, sometimes cracked, wet, mossy or strewn with bones. */
export function floorVariant(tx: number, tz: number): number {
  const r = tileHash(tx, tz, 61) % 100;
  if (r < 7) return 3; // puddle (these drip)
  if (r < 15) return 2;
  if (r < 23) return 4;
  if (r < 27) return 5;
  return tileHash(tx, tz, 17) & 1;
}

/** Which ceiling a tile gets. Puddles sit under a water stain. */
function ceilVariant(tx: number, tz: number): number {
  if (floorVariant(tx, tz) === 3) return 3;
  const r = tileHash(tx, tz, 67) % 100;
  if (r < 12) return 1;
  if (r < 26) return 2;
  if (r < 34) return 4;
  return 0;
}

// ---- mist: a slow, ground-hugging fog anchored in the world (value noise, two octaves) ----
const MN = 64;
const MIST = (() => {
  const t = new Float32Array(MN * MN);
  let a = 0x9e3779b9;
  for (let i = 0; i < t.length; i++) {
    a ^= a << 13;
    a ^= a >>> 17;
    a ^= a << 5;
    t[i] = ((a >>> 0) % 1000) / 1000;
  }
  return t;
})();
function vnoise(x: number, y: number): number {
  const xi = Math.floor(x);
  const yi = Math.floor(y);
  const xf = x - xi;
  const yf = y - yi;
  const u = xf * xf * (3 - 2 * xf);
  const v = yf * yf * (3 - 2 * yf);
  const x0 = xi & (MN - 1), x1 = (xi + 1) & (MN - 1);
  const y0 = (yi & (MN - 1)) * MN, y1 = ((yi + 1) & (MN - 1)) * MN;
  const a = MIST[y0 + x0] + (MIST[y0 + x1] - MIST[y0 + x0]) * u;
  const b = MIST[y1 + x0] + (MIST[y1 + x1] - MIST[y1 + x0]) * u;
  return a + (b - a) * v;
}
/** Mist density at a floor point (0..~0.5): drifting banks, thinner right around you. */
function mistAt(x: number, z: number, t: number, near: number): number {
  const n = vnoise(x * 0.85 + t * 0.11, z * 0.85 - t * 0.04) * 0.65 + vnoise(x * 2.1 - t * 0.17, z * 2.1 + t * 0.09) * 0.35;
  const d = Math.max(0, n - 0.3) * 1.7;
  return Math.min(0.62, d * 1.05) * near;
}

function wallBase(atlas: TextureAtlas, tx: number, tz: number, side: number, u: number, v: number): void {
  const h = tileHash(tx, tz, 31 + side * 7);
  const r = (h >>> 4) % 100;
  // plain brick most of the time; now and then a crack, roots, a seep, a niche, a carving or deep moss
  const variant = r < 8 ? 4 : r < 15 ? 5 : r < 21 ? 6 : r < 24 ? 7 : r < 27 ? 8 : r < 35 ? 9 : h & 3;
  sampleTex(atlas.walls[variant], u, v, side === 1 ? 0.78 : 1.0);
}

interface LightSample {
  lantern: number;
  amb: number;
  d: number;
  sight: number;
  pd: number;
}

interface FaceSkins {
  front?: HTMLCanvasElement;
  side?: HTMLCanvasElement;
  top?: HTMLCanvasElement;
}

export class Renderer {
  ctx: CanvasRenderingContext2D;
  W = 0;
  H = 0;
  f = 300;
  private atlas: TextureAtlas;
  private skins: SkinSet;
  private vis = new Uint8Array(0);
  private visKey = "";
  private motes: { x: number; y: number; z: number; p: number }[] = [];
  private glows: { x: number; y: number; r: number; c: string; a: number; z: number }[] = [];
  private marks: { x: number; y: number; size: number; text: string; color: string; z: number }[] = [];

  constructor(ctx: CanvasRenderingContext2D) {
    this.ctx = ctx;
    this.atlas = getTextures();
    this.skins = getSkins();
    for (let i = 0; i < 80; i++) {
      this.motes.push({
        x: Math.random() * 24 - 12,
        y: Math.random(),
        z: Math.random() * 24 - 12,
        p: Math.random() * 6.28,
      });
    }
  }

  resize(w: number, h: number) {
    this.W = w;
    this.H = h;
    const fv = h / 2 / Math.tan((TUNING.fovV * Math.PI) / 180 / 2);
    const fh = w / 2 / Math.tan((TUNING.fovMinH * Math.PI) / 180 / 2);
    this.f = Math.min(fv, fh);
  }

  private ensureVis(s: GameState) {
    const key = `${s.player.x},${s.player.z},${lightRadius(s)},${s.turn},${s.collapseFrontier},${s.bridgeUsed}`;
    if (key === this.visKey) return;
    this.visKey = key;
    if (this.vis.length !== s.w * s.h) this.vis = new Uint8Array(s.w * s.h);
    this.vis.fill(0);
    const R = Math.ceil(lightRadius(s)) + 3;
    const px = s.player.x;
    const pz = s.player.z;
    for (let z = pz - R; z <= pz + R; z++) {
      for (let x = px - R; x <= px + R; x++) {
        if (x < 0 || z < 0 || x >= s.w || z >= s.h) continue;
        if (Math.hypot(x - px, z - pz) > R + 0.5) continue;
        if (!hasLOS(s, px, pz, x, z)) continue;
        this.vis[idx(s.w, x, z)] = 1;
        for (let d = 0; d < 4; d++) {
          const nx = x + (d === 1 ? 1 : d === 3 ? -1 : 0);
          const nz = z + (d === 0 ? -1 : d === 2 ? 1 : 0);
          if (nx < 0 || nz < 0 || nx >= s.w || nz >= s.h) continue;
          this.vis[idx(s.w, nx, nz)] = 1;
        }
      }
    }
    this.vis[idx(s.w, px, pz)] = 1;
  }

  // ------------------------------------------------------------ projection
  private cam = { cx: 0, cz: 0, cy: 0.55, sin: 0, cos: 1, ox: 0, oy: 0 };

  private setup(cam: Cam) {
    this.cam.cx = cam.x;
    this.cam.cz = cam.z;
    this.cam.cy = cam.y;
    this.cam.sin = Math.sin(cam.yaw);
    this.cam.cos = Math.cos(cam.yaw);
    this.cam.ox = this.W / 2 + cam.shakeX;
    this.cam.oy = this.H / 2 + cam.shakeY;
  }

  private toCam(wx: number, wy: number, wz: number) {
    const dx = wx - this.cam.cx;
    const dz = wz - this.cam.cz;
    return {
      x: dx * this.cam.cos + dz * this.cam.sin,
      y: wy - this.cam.cy,
      z: dx * this.cam.sin - dz * this.cam.cos,
    };
  }

  private poly(pts: { x: number; y: number; z: number }[], fill: string, stroke?: string, lw = 1) {
    const c = this.ctx;
    const out: { x: number; y: number; z: number }[] = [];
    for (let i = 0; i < pts.length; i++) {
      const a = pts[i];
      const b = pts[(i + 1) % pts.length];
      const ain = a.z >= NEAR;
      const bin = b.z >= NEAR;
      if (ain) out.push(a);
      if (ain !== bin) {
        const t = (NEAR - a.z) / (b.z - a.z);
        out.push({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t, z: NEAR });
      }
    }
    if (out.length < 3) return;
    c.beginPath();
    for (let i = 0; i < out.length; i++) {
      const p = out[i];
      const sx = (this.cam.ox + (p.x * this.f) / p.z + 0.5) | 0;
      const sy = (this.cam.oy - (p.y * this.f) / p.z + 0.5) | 0;
      if (i === 0) c.moveTo(sx, sy);
      else c.lineTo(sx, sy);
    }
    c.closePath();
    c.fillStyle = fill;
    c.fill();
    if (stroke) {
      c.strokeStyle = stroke;
      c.lineWidth = lw;
      c.stroke();
    }
  }

  /**
   * Draws an affine-mapped pixel-art skin onto a projected 3D quad (p0=BL, p1=BR, p2=TR, p3=TL),
   * followed by a lighting/fog shade overlay and crisp outline.
   */
  private texturedQuad(
    pts: { x: number; y: number; z: number }[],
    skin: HTMLCanvasElement,
    shadeAlpha: number,
    flash: boolean,
    stroke?: string
  ) {
    if (pts[0].z < NEAR || pts[1].z < NEAR || pts[2].z < NEAR || pts[3].z < NEAR) {
      this.poly(pts, "rgb(36,40,48)", stroke, 1);
      return;
    }
    const c = this.ctx;
    const sx0 = this.cam.ox + (pts[0].x * this.f) / pts[0].z;
    const sy0 = this.cam.oy - (pts[0].y * this.f) / pts[0].z;
    const sx1 = this.cam.ox + (pts[1].x * this.f) / pts[1].z;
    const sy1 = this.cam.oy - (pts[1].y * this.f) / pts[1].z;
    const sx2 = this.cam.ox + (pts[2].x * this.f) / pts[2].z;
    const sy2 = this.cam.oy - (pts[2].y * this.f) / pts[2].z;
    const sx3 = this.cam.ox + (pts[3].x * this.f) / pts[3].z;
    const sy3 = this.cam.oy - (pts[3].y * this.f) / pts[3].z;

    const sw = skin.width;
    const sh = skin.height;

    // Triangle 1: (TL=3, TR=2, BL=0) -> u:[0,sw,0], v:[0,0,sh]
    c.save();
    c.beginPath();
    c.moveTo(sx3, sy3);
    c.lineTo(sx2, sy2);
    c.lineTo(sx0, sy0);
    c.closePath();
    c.clip();
    c.transform((sx2 - sx3) / sw, (sy2 - sy3) / sw, (sx0 - sx3) / sh, (sy0 - sy3) / sh, sx3, sy3);
    c.drawImage(skin, 0, 0);
    c.restore();

    // Triangle 2: (BR=1, BL=0, TR=2) -> u:[sw,0,sw], v:[sh,sh,0]
    c.save();
    c.beginPath();
    c.moveTo(sx1, sy1);
    c.lineTo(sx0, sy0);
    c.lineTo(sx2, sy2);
    c.closePath();
    c.clip();
    const m11 = (sx1 - sx0) / sw;
    const m12 = (sy1 - sy0) / sw;
    const m21 = (sx1 - sx2) / sh;
    const m22 = (sy1 - sy2) / sh;
    c.transform(m11, m12, m21, m22, sx0 + sx2 - sx1, sy0 + sy2 - sy1);
    c.drawImage(skin, 0, 0);
    c.restore();

    // Lighting/fog darkening or hit-flash overlay + crisp outline
    c.beginPath();
    c.moveTo(sx0, sy0);
    c.lineTo(sx1, sy1);
    c.lineTo(sx2, sy2);
    c.lineTo(sx3, sy3);
    c.closePath();
    if (flash) {
      c.fillStyle = "rgba(255,236,216,0.78)";
      c.fill();
    } else if (shadeAlpha > 0.02) {
      c.fillStyle = `rgba(7,9,12,${Math.min(0.92, shadeAlpha).toFixed(2)})`;
      c.fill();
    }
    if (stroke) {
      c.strokeStyle = stroke;
      c.lineWidth = 1;
      c.stroke();
    }
  }

  private projectPoint(wx: number, wy: number, wz: number) {
    const p = this.toCam(wx, wy, wz);
    if (p.z < NEAR) return null;
    return { sx: this.cam.ox + (p.x * this.f) / p.z, sy: this.cam.oy - (p.y * this.f) / p.z, z: p.z };
  }

  // ------------------------------------------------------------ lighting
  private lanternR = 3;
  private flick = 1;
  private torchPts: { x: number; z: number; p: number }[] = [];

  private lightAt(x: number, z: number): LightSample {
    const dx = x - this.cam.cx;
    const dz = z - this.cam.cz;
    const d = Math.sqrt(dx * dx + dz * dz);
    const R = this.lanternR + 0.55;
    const t = Math.max(0, 1 - d / R);
    let lantern = Math.pow(t, 1.35) * 1.55 * this.flick;
    const sight = R + 4.0;
    const amb = 0.52 * Math.max(0, Math.min(1, (sight - d) / 3.0));
    for (let i = 0; i < this.torchPts.length; i++) {
      const tp = this.torchPts[i];
      const td = Math.hypot(x - tp.x, z - tp.z);
      if (td > 2.8) continue;
      const q = 1 - td / 2.8;
      lantern += q * q * 0.85 * tp.p;
    }
    const pd = dx * this.cam.sin - dz * this.cam.cos;
    return { lantern, amb, d, sight, pd };
  }

  private shadeAlpha(L: LightSample, face: number, boost = 0): number {
    const lit = Math.min(1, (L.lantern * 0.85 + L.amb * 0.55 + boost) * face);
    const fog = Math.min(1, Math.max(0, (L.d - L.sight * 0.55) / (L.sight * 0.5)));
    return Math.max(0, 1 - lit * (1 - fog));
  }

  private tint(base: RGB, lantern: number, amb: number, face: number, d: number, sight: number, boost = 0): string {
    const lr = lantern * WARM_TINT[0] + amb * AMB_TINT[0] + boost;
    const lg = lantern * WARM_TINT[1] + amb * AMB_TINT[1] + boost;
    const lb = lantern * WARM_TINT[2] + amb * AMB_TINT[2] + boost;
    let r = base[0] * lr * face;
    let g = base[1] * lg * face;
    let b = base[2] * lb * face;
    const fog = Math.min(1, Math.max(0, (d - sight * 0.55) / (sight * 0.5)));
    r = r * (1 - fog) + FOG[0] * fog;
    g = g * (1 - fog) + FOG[1] * fog;
    b = b * (1 - fog) + FOG[2] * fog;
    const qr = Math.min(255, ((r / 8 + 0.5) | 0) * 8);
    const qg = Math.min(255, ((g / 8 + 0.5) | 0) * 8);
    const qb = Math.min(255, ((b / 8 + 0.5) | 0) * 8);
    return `rgb(${qr},${qg},${qb})`;
  }

  private emissive(base: RGB, lantern: number, amb: number, face: number, power: number): string {
    const l = 0.35 + power + lantern * 0.35 + amb * 0.4;
    return `rgb(${Math.min(255, base[0] * l * face) | 0},${Math.min(255, base[1] * l * face) | 0},${Math.min(255, base[2] * l * face) | 0})`;
  }

  // ------------------------------------------------------------ boxes & skinned cuboids
  private box(
    x0: number,
    y0: number,
    z0: number,
    x1: number,
    y1: number,
    z1: number,
    col: (face: number) => string,
    edge = "rgba(7,9,12,0.84)",
    rot?: { ex: number; ez: number; sin: number; cos: number }
  ) {
    const T = (lx: number, ly: number, lz: number) => {
      if (!rot) return this.toCam(lx, ly, lz);
      const wx = rot.ex + lx * rot.cos + lz * rot.sin;
      const wz = rot.ez - lx * rot.sin + lz * rot.cos;
      return this.toCam(wx, ly, wz);
    };
    let camLX: number, camLY: number, camLZ: number;
    if (!rot) {
      camLX = this.cam.cx;
      camLY = this.cam.cy;
      camLZ = this.cam.cz;
    } else {
      const dx = this.cam.cx - rot.ex;
      const dz = this.cam.cz - rot.ez;
      camLX = dx * rot.cos - dz * rot.sin;
      camLZ = dx * rot.sin + dz * rot.cos;
      camLY = this.cam.cy;
    }
    const draw = (pts: { x: number; y: number; z: number }[], face: number) => {
      this.poly(pts, col(face), edge || undefined, 1);
    };
    if (camLX > x1) draw([T(x1, y0, z0), T(x1, y0, z1), T(x1, y1, z1), T(x1, y1, z0)], 0.62);
    else if (camLX < x0) draw([T(x0, y0, z1), T(x0, y0, z0), T(x0, y1, z0), T(x0, y1, z1)], 0.62);
    if (camLZ > z1) draw([T(x0, y0, z1), T(x1, y0, z1), T(x1, y1, z1), T(x0, y1, z1)], 0.84);
    else if (camLZ < z0) draw([T(x1, y0, z0), T(x0, y0, z0), T(x0, y1, z0), T(x1, y1, z0)], 0.84);
    if (camLY > y1) draw([T(x0, y1, z0), T(x1, y1, z0), T(x1, y1, z1), T(x0, y1, z1)], 1.0);
    else if (camLY < y0) draw([T(x0, y0, z1), T(x1, y0, z1), T(x1, y0, z0), T(x0, y0, z0)], 0.32);
  }

  /** Draws a cuboid with pixel-art skins painted on its visible faces. */
  private skinnedBox(
    x0: number,
    y0: number,
    z0: number,
    x1: number,
    y1: number,
    z1: number,
    skins: FaceSkins,
    L: LightSample,
    boost: number,
    flash: boolean,
    edge = "rgba(7,9,12,0.86)",
    rot?: { ex: number; ez: number; sin: number; cos: number }
  ) {
    const T = (lx: number, ly: number, lz: number) => {
      if (!rot) return this.toCam(lx, ly, lz);
      const wx = rot.ex + lx * rot.cos + lz * rot.sin;
      const wz = rot.ez - lx * rot.sin + lz * rot.cos;
      return this.toCam(wx, ly, wz);
    };
    let camLX: number, camLY: number, camLZ: number;
    if (!rot) {
      camLX = this.cam.cx;
      camLY = this.cam.cy;
      camLZ = this.cam.cz;
    } else {
      const dx = this.cam.cx - rot.ex;
      const dz = this.cam.cz - rot.ez;
      camLX = dx * rot.cos - dz * rot.sin;
      camLZ = dx * rot.sin + dz * rot.cos;
      camLY = this.cam.cy;
    }
    const sideSkin = skins.side ?? skins.front!;
    const frontSkin = skins.front ?? sideSkin;
    const topSkin = skins.top ?? sideSkin;

    if (camLX > x1) {
      this.texturedQuad([T(x1, y0, z1), T(x1, y0, z0), T(x1, y1, z0), T(x1, y1, z1)], sideSkin, this.shadeAlpha(L, 0.65, boost), flash, edge);
    } else if (camLX < x0) {
      this.texturedQuad([T(x0, y0, z0), T(x0, y0, z1), T(x0, y1, z1), T(x0, y1, z0)], sideSkin, this.shadeAlpha(L, 0.65, boost), flash, edge);
    }
    if (camLZ > z1) {
      this.texturedQuad([T(x0, y0, z1), T(x1, y0, z1), T(x1, y1, z1), T(x0, y1, z1)], frontSkin, this.shadeAlpha(L, 0.88, boost), flash, edge);
    } else if (camLZ < z0) {
      this.texturedQuad([T(x1, y0, z0), T(x0, y0, z0), T(x0, y1, z0), T(x1, y1, z0)], sideSkin, this.shadeAlpha(L, 0.82, boost), flash, edge);
    }
    if (camLY > y1) {
      this.texturedQuad([T(x0, y1, z1), T(x1, y1, z1), T(x1, y1, z0), T(x0, y1, z0)], topSkin, this.shadeAlpha(L, 1.0, boost), flash, edge);
    } else if (camLY < y0) {
      this.texturedQuad([T(x0, y0, z0), T(x1, y0, z0), T(x1, y0, z1), T(x0, y0, z1)], topSkin, this.shadeAlpha(L, 0.35, boost), flash, edge);
    }
  }

  private addGlow(wx: number, wy: number, wz: number, r: number, color: string, a: number) {
    const p = this.projectPoint(wx, wy, wz);
    if (!p) return;
    this.glows.push({ x: p.sx, y: p.sy, r: (r * this.f) / p.z, c: color, a, z: p.z });
  }

  // ------------------------------------------------------------ pixel world pass
  private img: ImageData | null = null;
  private zbuf = new Float32Array(0);
  private warm = new Float32Array(0);
  private warmFor: unknown = null;
  private torBuf = new Float32Array(96);

  private ensureWarmth(s: GameState) {
    if (this.warmFor === s.maze) return;
    this.warmFor = s.maze;
    const d = s.maze.distFromEntrance;
    let max = 1;
    for (let i = 0; i < d.length; i++) if (d[i] > max) max = d[i];
    this.warm = new Float32Array(s.w * s.h);
    for (let z = 0; z < s.h; z++) {
      for (let x = 0; x < s.w; x++) {
        const i = z * s.w + x;
        let best = d[i];
        if (best < 0) {
          for (let k = 0; k < 4; k++) {
            const nx = x + (k === 1 ? 1 : k === 3 ? -1 : 0);
            const nz = z + (k === 2 ? 1 : k === 0 ? -1 : 0);
            if (nx < 0 || nz < 0 || nx >= s.w || nz >= s.h) continue;
            const v = d[nz * s.w + nx];
            if (v >= 0 && (best < 0 || v < best)) best = v;
          }
        }
        this.warm[i] = best < 0 ? 0.5 : 1 - Math.min(1, best / max);
      }
    }
  }

  private castWorld(s: GameState, time: number) {
    const W = this.W;
    const H = this.H;
    if (!this.img || this.img.width !== W || this.img.height !== H) {
      this.img = this.ctx.createImageData(W, H);
      this.zbuf = new Float32Array(W);
    }
    this.ensureWarmth(s);
    const atlas = this.atlas;
    const warm = this.warm;
    const data = this.img.data;
    const zb = this.zbuf;
    const f = this.f;
    const ox = this.cam.ox;
    const oy = this.cam.oy;
    const cx = this.cam.cx;
    const cz = this.cam.cz;
    const cy = this.cam.cy;
    const fwx = this.cam.sin;
    const fwz = -this.cam.cos;
    const rtx = this.cam.cos;
    const rtz = this.cam.sin;
    const R = this.lanternR + 0.5;
    const flick = this.flick;

    let torLen = 0;
    const tor = this.torBuf;
    for (let i = 0; i < this.torchPts.length; i++) {
      const tp = this.torchPts[i];
      if (Math.abs(tp.x - cx) < 6 && Math.abs(tp.z - cz) < 6 && torLen + 3 <= tor.length) {
        tor[torLen++] = tp.x;
        tor[torLen++] = tp.z;
        tor[torLen++] = tp.p;
      }
    }

    const torchAt = (x: number, z: number): number => {
      let sum = 0;
      for (let k = 0; k < torLen; k += 3) {
        const dx = x - tor[k];
        const dz = z - tor[k + 1];
        const d2 = dx * dx + dz * dz;
        if (d2 < 4.84) sum += torchI(Math.sqrt(d2)) * tor[k + 2];
      }
      return sum;
    };

    for (let x = 0; x < W; x++) {
      const camX = (x + 0.5 - ox) / f;
      const rdx = fwx + rtx * camX;
      const rdz = fwz + rtz * camX;
      const rlen = Math.sqrt(rdx * rdx + rdz * rdz);

      let mapX = Math.floor(cx);
      let mapZ = Math.floor(cz);
      const ddx = rdx === 0 ? 1e30 : Math.abs(1 / rdx);
      const ddz = rdz === 0 ? 1e30 : Math.abs(1 / rdz);
      let stepX: number, stepZ: number, sdx: number, sdz: number;
      if (rdx < 0) {
        stepX = -1;
        sdx = (cx - mapX) * ddx;
      } else {
        stepX = 1;
        sdx = (mapX + 1 - cx) * ddx;
      }
      if (rdz < 0) {
        stepZ = -1;
        sdz = (cz - mapZ) * ddz;
      } else {
        stepZ = 1;
        sdz = (mapZ + 1 - cz) * ddz;
      }
      let side = 0;
      let guard = 0;
      while (guard++ < 128) {
        if (sdx < sdz) {
          sdx += ddx;
          mapX += stepX;
          side = 0;
        } else {
          sdz += ddz;
          mapZ += stepZ;
          side = 1;
        }
        if (mapX < 0 || mapZ < 0 || mapX >= s.w || mapZ >= s.h) break;
        if (s.tiles[mapZ * s.w + mapX] === TILE.WALL) break;
      }
      const perp = Math.max(0.04, side === 0 ? sdx - ddx : sdz - ddz);
      zb[x] = perp;
      const hx = cx + rdx * perp;
      const hz = cz + rdz * perp;
      const wallU = side === 0 ? hz - Math.floor(hz) : hx - Math.floor(hx);
      const eu = perp * rlen;

      const top = oy - ((1 - cy) * f) / perp;
      const bot = oy + (cy * f) / perp;
      const span = bot - top;
      const ws = Math.max(0, Math.ceil(top - 0.5));
      const we = Math.min(H - 1, Math.floor(bot - 0.5));

      // ceiling
      for (let y = 0; y < Math.min(ws, H); y++) {
        const dy = oy - (y + 0.5);
        const o = (y * W + x) * 4;
        if (dy <= 0.001) {
          data[o] = 7;
          data[o + 1] = 9;
          data[o + 2] = 12;
          data[o + 3] = 255;
          continue;
        }
        const rowD = ((1 - cy) * f) / dy;
        const fx = cx + rowD * rdx;
        const fz = cz + rowD * rdz;
        const fu = fx - Math.floor(fx);
        const fv = fz - Math.floor(fz);
        sampleTex(atlas.ceils[ceilVariant(Math.floor(fx), Math.floor(fz))], fu, fv, 1);
        grade();
        const L = ditherLight(lanternI(rowD * rlen, R) * flick, x, y, 6);
        data[o] = ditherByte(OUT[0] * (P_AMB_R * 0.9 + L) * 255, x, y);
        data[o + 1] = ditherByte(OUT[1] * (P_AMB_G * 0.9 + L * 0.7) * 255, x, y);
        data[o + 2] = ditherByte(OUT[2] * (P_AMB_B * 0.9 + L * 0.38) * 255, x, y);
        data[o + 3] = 255;
      }

      // wall column
      const LwRaw = lanternI(eu, R) * flick;
      const Tw = torchAt(hx, hz);
      const wtx = Math.max(0, Math.min(s.w - 1, mapX));
      const wtz = Math.max(0, Math.min(s.h - 1, mapZ));
      const wWarm = warm[wtz * s.w + wtx];
      const uEdge = wallU < 0.03 || wallU > 0.97;
      const opening = s.shift !== null && s.shift.open === wtz * s.w + wtx;
      const openPulse = opening ? 0.5 + 0.5 * Math.sin(time * 9) : 0;
      for (let y = ws; y <= we; y++) {
        const vv = (y + 0.5 - top) / span;
        wallBase(atlas, wtx, wtz, side, wallU, vv);
        warmTint(wWarm);
        grade();
        if (LOOK.ribs) {
          // the Gut: pale ribs arching up through the flesh every third of a tile
          const ru = (wallU * 3 + 0.12) % 1;
          if (ru < 0.17 && vv > 0.06 && vv < 0.94) {
            const k = 1 - Math.abs(ru - 0.085) / 0.085;
            OUT[0] += (0.82 - OUT[0]) * (0.55 + 0.35 * k);
            OUT[1] += (0.7 - OUT[1]) * (0.55 + 0.35 * k);
            OUT[2] += (0.6 - OUT[2]) * (0.55 + 0.35 * k);
          }
        }
        const Lw = ditherLight(LwRaw + Tw, x, y, 7);
        let r = OUT[0] * (P_AMB_R + Lw);
        let g = OUT[1] * (P_AMB_G + Lw * 0.7);
        let b = OUT[2] * (P_AMB_B + Lw * 0.38);
        if (uEdge || vv < 0.02 || vv > 0.98) {
          const edgeW = 0.05 + 0.55 * LwRaw;
          r += 0.42 * edgeW;
          g += 0.46 * edgeW;
          b += 0.52 * edgeW;
        }
        if (opening && (OUT[0] + OUT[1] + OUT[2] < 0.35 || ((y * 7 + x * 3) & 15) === 0)) {
          // the mortar glows and dust spills as the wall readies to sink
          r += 0.5 * openPulse;
          g += 0.26 * openPulse;
          b += 0.06 * openPulse;
        }
        if (vv > 0.62) {
          const ma = mistAt(hx, hz, time, Math.min(1, (perp - 0.4) * 0.9)) * Math.min(1, (vv - 0.62) / 0.38) * 1.1;
          if (ma > 0.004) {
            const ml = 0.26 + Lw * 0.75;
            r += (MIST_R * ml - r) * ma;
            g += (MIST_G * ml * (0.85 + 0.15 * (1 - Lw)) - g) * ma;
            b += (MIST_B * ml * (0.7 + 0.3 * (1 - Lw)) - b) * ma;
          }
        }
        const o = (y * W + x) * 4;
        data[o] = ditherByte(r * 255, x, y);
        data[o + 1] = ditherByte(g * 255, x, y);
        data[o + 2] = ditherByte(b * 255, x, y);
        data[o + 3] = 255;
      }

      // floor
      for (let y = Math.max(0, we + 1); y < H; y++) {
        const dy = y + 0.5 - oy;
        const o = (y * W + x) * 4;
        if (dy <= 0.001) {
          data[o] = 7;
          data[o + 1] = 9;
          data[o + 2] = 12;
          data[o + 3] = 255;
          continue;
        }
        const rowD = (cy * f) / dy;
        const fx = cx + rowD * rdx;
        const fz = cz + rowD * rdz;
        const Lraw = lanternI(rowD * rlen, R) * flick;
        const T = torchAt(fx, fz);
        const L = ditherLight(Lraw + T, x, y, 7);
        const tx = Math.floor(fx);
        const tz = Math.floor(fz);
        const fu = fx - tx;
        const fv = fz - tz;
        const flag = floorBase(atlas, s, tx, tz, fu, fv, time);
        if (flag === 0 && tx >= 0 && tz >= 0 && tx < s.w && tz < s.h) {
          warmTint(warm[tz * s.w + tx]);
          grade();
        }
        const hzMin = flag === 1 ? 0.14 : flag === 2 ? 0.28 : 0;
        let r = OUT[0] * (P_AMB_R + L + hzMin);
        let g = OUT[1] * (P_AMB_G + L * 0.7 + hzMin * 0.6);
        let b = OUT[2] * (P_AMB_B + L * 0.38 + hzMin * 0.5);
        if (Math.min(fu, 1 - fu, fv, 1 - fv) < 0.045) {
          const oi = 0.05 + 0.6 * Lraw + 0.08 * T;
          r += 0.42 * oi;
          g += 0.46 * oi;
          b += 0.52 * oi;
        }
        // ground mist: lit warm by the lantern near you, cold and grey further out
        const ma = mistAt(fx, fz, time, Math.min(1, (rowD - 0.4) * 0.9));
        if (ma > 0.004) {
          const ml = 0.26 + L * 0.75;
          r += (MIST_R * ml - r) * ma;
          g += (MIST_G * ml * (0.85 + 0.15 * (1 - L)) - g) * ma;
          b += (MIST_B * ml * (0.7 + 0.3 * (1 - L)) - b) * ma;
        }
        data[o] = ditherByte(r * 255, x, y);
        data[o + 1] = ditherByte(g * 255, x, y);
        data[o + 2] = ditherByte(b * 255, x, y);
        data[o + 3] = 255;
      }
    }
    this.ctx.putImageData(this.img, 0, 0);
  }

  private clipBehindWalls(depth: number): boolean {
    const c = this.ctx;
    const zb = this.zbuf;
    const W = this.W;
    let any = false;
    let all = true;
    c.beginPath();
    let start = -1;
    for (let x = 0; x <= W; x++) {
      const open = x < W && zb[x] > depth;
      if (open && start < 0) start = x;
      if (!open) {
        if (x < W) all = false;
        if (start >= 0) {
          c.rect(start, 0, x - start, this.H);
          any = true;
          start = -1;
        }
      }
    }
    if (!any) return false;
    if (!all) c.clip();
    return true;
  }

  // ------------------------------------------------------------ main
  render(s: GameState, cam: Cam, time: number, dt: number) {
    const c = this.ctx;
    c.imageSmoothingEnabled = false;
    this.setup(cam);
    this.ensureVis(s);
    setLook(s.mode === "endless" ? s.theme : null, time);
    this.lanternR = lightRadius(s);
    this.flick = 1 + Math.sin(time * 7.3) * 0.035 + Math.sin(time * 17.1) * 0.022;
    this.glows.length = 0;
    this.marks.length = 0;
    this.torchPts = s.maze.torches.map((t, i) => ({
      x: t.x + 0.5 + t.dx * 0.36,
      z: t.z + 0.5 + t.dz * 0.36,
      p: 0.75 + Math.sin(time * 8 + i * 2.1) * 0.14 + Math.sin(time * 19 + i) * 0.07,
    }));

    this.castWorld(s, time);

    const px = s.player.x;
    const pz = s.player.z;
    const R = s.player.lantern + 5;

    type Item = { d: number; p: number; fn: () => void };
    const solids: Item[] = [];

    for (let z = pz - R; z <= pz + R; z++) {
      for (let x = px - R; x <= px + R; x++) {
        if (x < 0 || z < 0 || x >= s.w || z >= s.h) continue;
        const i = idx(s.w, x, z);
        if (!this.vis[i]) continue;
        const t = s.tiles[i];
        const L = this.lightAt(x + 0.5, z + 0.5);
        if (L.amb <= 0.001 && L.lantern <= 0.001) continue;
        if (t === TILE.RUBBLE) {
          const cd = s.collapseDist[i];
          const hot = s.relicTaken && cd >= 0 && cd >= s.collapseFrontier - 1 && cd <= s.collapseFrontier;
          solids.push({ d: L.d, p: L.pd, fn: () => this.rubblePile(x, z, L, hot, time) });
        }
      }
    }

    for (const t of s.maze.torches) {
      const i = idx(s.w, t.x, t.z);
      if (!this.vis[i]) continue;
      const L = this.lightAt(t.x + 0.5, t.z + 0.5);
      if (L.d > R) continue;
      solids.push({ d: L.d - 0.05, p: L.pd, fn: () => this.torch(t.x, t.z, t.dx, t.dz, L, time) });
    }

    for (const tr of s.traps) {
      const i = idx(s.w, tr.x, tr.z);
      if (!this.vis[i] || !tr.revealed) continue;
      const L = this.lightAt(tr.x + 0.5, tr.z + 0.5);
      if (L.d > R) continue;
      solids.push({
        d: L.d - 0.02,
        p: L.pd,
        fn: () => this.trap(tr.kind, tr.x, tr.z, tr.armed, this.trapWall(s, tr.x, tr.z), L, time),
      });
    }

    // The moving maze: dust pouring down where a passage is about to grind shut.
    if (s.shift && s.shift.close >= 0 && this.vis[s.shift.close]) {
      const ci = s.shift.close;
      const x = ci % s.w, z = (ci / s.w) | 0;
      const L = this.lightAt(x + 0.5, z + 0.5);
      solids.push({ d: L.d, p: L.pd, fn: () => this.dustFall(x, z, L, time) });
      this.addGlow(x + 0.5, 0.5, z + 0.5, 0.7, "#c9a070", 0.18 + 0.08 * Math.sin(time * 8));
    }

    // Set dressing: drips over puddles, mushrooms and bones in corners.
    {
      const R2 = R + 2;
      const busy = new Set<number>();
      for (const ch of s.chests) busy.add(idx(s.w, ch.x, ch.z));
      for (const tr of s.traps) busy.add(idx(s.w, tr.x, tr.z));
      busy.add(idx(s.w, s.maze.relic.x, s.maze.relic.z));
      if (s.shrine) busy.add(idx(s.w, s.shrine.x, s.shrine.z));
      if (s.lever) busy.add(idx(s.w, s.lever.x, s.lever.z));
      for (let z = 0; z < s.h; z++)
        for (let x = 0; x < s.w; x++) {
          const i = idx(s.w, x, z);
          if (!this.vis[i] || s.tiles[i] !== TILE.FLOOR) continue;
          const fvar = floorVariant(x, z);
          const prop = tileHash(x, z, 71) % 100;
          // dead ends: whoever got here first never left
          let exits = 0, ox = 0, oz = 0;
          for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
            const t = s.maze.tiles[(z + dz) * s.w + (x + dx)]; // the maze as it was dug (a sealed vault still counts as open)
            if (t !== undefined && t !== TILE.WALL) { exits++; ox = dx; oz = dz; }
          }
          const dead = exits === 1 && !busy.has(i);
          if (!dead && fvar !== 3 && prop >= 19) continue;
          const L = this.lightAt(x + 0.5, z + 0.5);
          if (L.d > R2) continue;
          if (fvar === 3) solids.push({ d: L.d, p: L.pd, fn: () => this.drip(x, z, L, time) });
          if (dead) solids.push({ d: L.d + 0.01, p: L.pd, fn: () => this.remains(x, z, ox, oz, L) });
          else if (prop < 19 && !busy.has(i) && fvar !== 3) solids.push({ d: L.d + 0.01, p: L.pd, fn: () => this.clutter(s, x, z, L, time, prop) });
        }
    }

    // the shrine, and the lever
    if (s.shrine && this.vis[idx(s.w, s.shrine.x, s.shrine.z)]) {
      const sh = s.shrine;
      const L = this.lightAt(sh.x + 0.5, sh.z + 0.5);
      if (L.d <= R + 2) solids.push({ d: L.d + 0.02, p: L.pd, fn: () => this.shrineAltar(s, sh.x, sh.z, sh.used, L, time) });
    }
    if (s.lever && this.vis[idx(s.w, s.lever.x, s.lever.z)]) {
      const lv = s.lever;
      const L = this.lightAt(lv.x + 0.5, lv.z + 0.5);
      if (L.d <= R + 2) solids.push({ d: L.d + 0.03, p: L.pd, fn: () => this.leverOnWall(lv.x, lv.z, lv.dir, lv.pulled, L, time) });
    }

    for (const ch of s.chests) {
      const i = idx(s.w, ch.x, ch.z);
      if (!this.vis[i] || s.tiles[i] === TILE.WALL) continue; // a vault chest stays hidden until the wall opens
      const L = this.lightAt(ch.x + 0.5, ch.z + 0.5);
      if (L.d > R + 2) continue;
      solids.push({
        d: L.d,
        p: L.pd,
        fn: () => this.chest(s, ch.x, ch.z, ch.opened, L, time, ch.trap ? (ch.trapKnown ? "known" : "hidden") : null),
      });
      if (!ch.opened) {
        this.addGlow(
          ch.x + 0.5,
          0.42,
          ch.z + 0.5,
          0.34,
          ch.trap && ch.trapKnown ? "#e8382f" : "#f8c23e",
          0.32 + Math.sin(time * 3 + ch.id) * 0.08
        );
      }
    }

    if (!s.relicTaken) {
      const rx = s.maze.relic.x;
      const rz = s.maze.relic.z;
      const L = this.lightAt(rx + 0.5, rz + 0.5);
      const i = idx(s.w, rx, rz);
      if (this.vis[i] || L.d < R + 3) {
        solids.push({ d: L.d, p: L.pd, fn: () => this.relic(s, rx, rz, L, time) });
        this.addGlow(rx + 0.5, 0.5, rz + 0.5, 0.9, "#f8c23e", 0.52 + Math.sin(time * 2.2) * 0.12);
      }
    }

    {
      const { x: ex, z: ez } = ladderTile(s.maze);
      const L = this.lightAt(ex + 0.5, ez + 0.5);
      if (this.vis[idx(s.w, ex, ez)]) {
        solids.push({ d: L.d, p: L.pd, fn: () => this.entrance(s, ex, ez, L, time, s.relicTaken) });
      }
    }

    for (const e of s.enemies) {
      if (!e.alive) continue;
      const i = idx(s.w, e.x, e.z);
      if (!this.vis[i]) continue;
      const L = this.lightAt(e.x + 0.5, e.z + 0.5);
      if (L.d > R + 1) continue;
      solids.push({ d: L.d, p: L.pd, fn: () => this.enemy(e, L, time) });
    }

    solids.sort((a, b) => b.d - a.d);
    for (const it of solids) {
      c.save();
      if (this.clipBehindWalls(it.p - 0.5)) it.fn();
      c.restore();
    }

    if (s.relicTaken) this.collapseHaze(s, time);
    this.drawMotes(s, dt);

    for (const gl of this.glows) {
      if (gl.r < 0.5) continue;
      c.save();
      if (!this.clipBehindWalls(gl.z - 0.5)) {
        c.restore();
        continue;
      }
      c.globalCompositeOperation = "lighter";
      const rg = c.createRadialGradient(gl.x, gl.y, 0, gl.x, gl.y, gl.r);
      const [r, gg, b] = hexToRgb(gl.c);
      rg.addColorStop(0, `rgba(${r},${gg},${b},${gl.a})`);
      rg.addColorStop(0.45, `rgba(${r},${gg},${b},${gl.a * 0.28})`);
      rg.addColorStop(1, `rgba(${r},${gg},${b},0)`);
      c.fillStyle = rg;
      c.beginPath();
      c.arc(gl.x, gl.y, gl.r, 0, Math.PI * 2);
      c.fill();
      c.restore();
    }

    this.drawMarks();
    this.drawFloats(s, dt);

    const vg = c.createRadialGradient(this.W / 2, this.H * 0.54, this.H * 0.06, this.W / 2, this.H * 0.54, this.H * 0.95);
    vg.addColorStop(0, "rgba(0,0,0,0)");
    vg.addColorStop(0.55, "rgba(4,5,7,0.32)");
    vg.addColorStop(1, "rgba(2,2,4,0.9)");
    c.fillStyle = vg;
    c.fillRect(0, 0, this.W, this.H);
  }

  // ------------------------------------------------------------ props & structures
  /**
   * A collapsed tile: the ceiling came down here. Three layers of broken blocks
   * fill the tile edge to edge and pile up highest in the middle, close to the ceiling.
   */
  private rubblePile(x: number, z: number, L: LightSample, hot: boolean, time: number) {
    const hsh = tileHash(x, z, 21);
    const skin = { front: this.skins.rubbleSide, side: this.skins.rubbleSide, top: this.skins.rubbleTop };
    const tops: { cx: number; cz: number; y: number }[] = [];
    const block = (k: number, layer: number, cx: number, cz: number, half: number, y0: number, y1: number) => {
      const s2 = tileHash(x * 7 + k * 3 + layer * 17, z * 13 + layer, 5);
      const jx = (((s2 >> 2) & 3) - 1.5) * 0.5 * V;
      const jz = (((s2 >> 6) & 3) - 1.5) * 0.5 * V;
      const hw = half + (((s2 >> 10) & 3) - 1) * 0.5 * V;
      const x0 = Math.max(x, x + cx - hw + jx);
      const x1 = Math.min(x + 1, x + cx + hw + jx);
      const z0 = Math.max(z, z + cz - hw + jz);
      const z1 = Math.min(z + 1, z + cz + hw + jz);
      const y1j = y1 + (((s2 >> 14) & 3) - 1) * V;
      this.skinnedBox(x0, y0, z0, x1, y1j, z1, skin, L, 0.02, false);
      tops.push({ cx: (x0 + x1) / 2, cz: (z0 + z1) / 2, y: y1j });
    };
    // base: four broad slabs covering the tile edge to edge
    const quad: [number, number][] = [[4, 4], [12, 4], [4, 12], [12, 12]];
    quad.forEach(([qx, qz], k) => block(k, 0, qx * V, qz * V, 4.2 * V, 0, (5 + ((hsh >> (k * 2)) & 3)) * V));
    // middle: two or three blocks stacked toward the centre
    const mids: [number, number][] = [[6, 7], [10, 9], [8, 11]];
    const nm = 2 + (hsh & 1);
    for (let k = 0; k < nm; k++) block(k, 1, mids[k][0] * V, mids[k][1] * V, 3.2 * V, 5 * V, (10 + ((hsh >> (k + 3)) & 3)) * V);
    // top: one or two boulders reaching up toward the ceiling
    block(0, 2, 8 * V, 8 * V, 2.4 * V, 10 * V, (14 + ((hsh >> 6) & 1)) * V);
    if ((hsh >> 7) & 1) block(1, 2, 6 * V, 10 * V, 1.8 * V, 10 * V, 12.5 * V);
    if (hot) {
      // embers glowing in the cracks near the top of the fresh fall
      const pulse = 0.55 + Math.sin(time * 4 + (hsh % 10)) * 0.25;
      for (let k = 0; k < Math.min(3, tops.length); k++) {
        const t = tops[tops.length - 1 - k];
        this.box(t.cx - V, t.y, t.cz - V, t.cx + V, t.y + 0.7 * V, t.cz + V, () => this.emissive(PAL.ember, L.lantern, L.amb, 1, pulse), "");
      }
      this.addGlow(x + 0.5, 0.5, z + 0.5, 0.6, "#ff6c38", 0.32 * pulse);
    }
  }

  private trapWall(s: GameState, x: number, z: number): [number, number] | null {
    const D: [number, number][] = [[0, -1], [1, 0], [0, 1], [-1, 0]];
    const walls = D.filter(([dx, dz]) => s.tiles[(z + dz) * s.w + x + dx] === TILE.WALL);
    return walls.length ? walls[tileHash(x, z, 53) % walls.length] : null;
  }

  private torch(x: number, z: number, dx: number, dz: number, L: LightSample, time: number) {
    const hsh = tileHash(x, z, 33);
    const fl = 0.75 + Math.sin(time * 9 + (hsh % 20)) * 0.18 + Math.sin(time * 21 + (hsh % 7)) * 0.08;
    const fx = x + 0.5 + dx * 0.5;
    const fz = z + 0.5 + dz * 0.5;
    const B = (o0: number, o1: number, hw: number, y0: number, y1: number, col: (face: number) => string, edge = "rgba(7,9,12,0.85)") => {
      if (dx !== 0) {
        const a0 = fx - dx * o0;
        const a1 = fx - dx * o1;
        this.box(Math.min(a0, a1), y0, fz - hw, Math.max(a0, a1), y1, fz + hw, col, edge);
      } else {
        const a0 = fz - dz * o0;
        const a1 = fz - dz * o1;
        this.box(fx - hw, y0, Math.min(a0, a1), fx + hw, y1, Math.max(a0, a1), col, edge);
      }
    };
    const iron = (face: number) => this.tint(PAL.iron, L.lantern, L.amb, face, L.d, L.sight, 0.06);
    const wood = (face: number) => this.tint(PAL.woodDark, L.lantern, L.amb, face, L.d, L.sight, 0.05);
    B(0, 0.5 * V, 1.2 * V, 7.5 * V, 10.5 * V, iron);
    B(0, 2.5 * V, 0.4 * V, 8.8 * V, 9.5 * V, iron);
    B(1.5 * V, 3.5 * V, 1.0 * V, 9.5 * V, 10.5 * V, iron);
    B(2.0 * V, 3.0 * V, 0.5 * V, 10.5 * V, 11.2 * V, wood);
    // Pixel-art flame block
    if (dx !== 0) {
      const a0 = fx - dx * 1.8 * V;
      const a1 = fx - dx * 3.2 * V;
      this.skinnedBox(Math.min(a0, a1), 11.0 * V, fz - 0.7 * V, Math.max(a0, a1), (12.8 + fl * 1.1) * V, fz + 0.7 * V, { front: this.skins.flameBlock }, L, 1.0, false, "");
    } else {
      const a0 = fz - dz * 1.8 * V;
      const a1 = fz - dz * 3.2 * V;
      this.skinnedBox(fx - 0.7 * V, 11.0 * V, Math.min(a0, a1), fx + 0.7 * V, (12.8 + fl * 1.1) * V, Math.max(a0, a1), { front: this.skins.flameBlock }, L, 1.0, false, "");
    }
    this.addGlow(fx - dx * 2.5 * V, 11.8 * V, fz - dz * 2.5 * V, 0.72, "#ff7a38", 0.32 * fl);
  }

  private trap(kind: string, x: number, z: number, armed: boolean, wall: [number, number] | null, L: LightSample, time: number) {
    const pulse = armed ? 0.5 + Math.sin(time * 3.4 + x + z) * 0.28 : 0.12;
    if (kind === "acid") {
      // a sunken pool of green that never stops moving
      const ACID: RGB = [110, 210, 70];
      const p2 = 0.55 + 0.25 * Math.sin(time * 2.3 + x * 1.7 + z);
      this.poly(
        [this.toCam(x + 2 * V, 0.011, z + 3 * V), this.toCam(x + 13 * V, 0.011, z + 2 * V), this.toCam(x + 14 * V, 0.011, z + 13 * V), this.toCam(x + 3 * V, 0.011, z + 14 * V)],
        this.emissive([38, 70, 24], L.lantern, L.amb, 1, 0.5),
        this.emissive(ACID, L.lantern, L.amb, 1, p2),
        2
      );
      this.poly(
        [this.toCam(x + 4 * V, 0.013, z + 5 * V), this.toCam(x + 11 * V, 0.013, z + 4 * V), this.toCam(x + 12 * V, 0.013, z + 11 * V), this.toCam(x + 5 * V, 0.013, z + 12 * V)],
        this.emissive(ACID, L.lantern, L.amb, 1, p2 * 0.8)
      );
      for (let k = 0; k < 3; k++) {
        const ph = (time * 0.7 + k * 0.37 + (x * 7 + z * 3) * 0.13) % 1;
        const bx = x + (5 + ((k * 5 + x) % 6)) * V;
        const bz = z + (5 + ((k * 3 + z) % 6)) * V;
        const r = (0.5 + ph * 0.6) * V;
        if (ph < 0.85) this.box(bx - r, 0.014, bz - r, bx + r, 0.014 + r * 1.4, bz + r, (f) => this.emissive([190, 255, 140], L.lantern, L.amb, f, 0.9 - ph * 0.6), "");
      }
      this.addGlow(x + 0.5, 0.06, z + 0.5, 0.55, "#7fd84a", 0.16 + 0.08 * p2);
      return;
    }
    if (kind === "pit") {
      this.poly(
        [this.toCam(x + V, 0.012, z + V), this.toCam(x + 1 - V, 0.012, z + V), this.toCam(x + 1 - V, 0.012, z + 1 - V), this.toCam(x + V, 0.012, z + 1 - V)],
        "rgb(4,5,7)",
        this.emissive(PAL.blood, L.lantern, L.amb, 1, pulse * 0.85),
        2
      );
      for (let k = 0; k < 4; k++) {
        const u = (2.5 + k * 3.2) * V;
        this.poly(
          [this.toCam(x + u, 0.015, z + 1.5 * V), this.toCam(x + u + 0.9 * V, 0.015, z + 1.5 * V), this.toCam(x + u + 0.9 * V, 0.015, z + 1 - 1.5 * V), this.toCam(x + u, 0.015, z + 1 - 1.5 * V)],
          this.emissive(PAL.blood, L.lantern, L.amb, 1, pulse * 0.6)
        );
      }
    } else if (kind === "spikes") {
      this.poly(
        [this.toCam(x + 2 * V, 0.01, z + 2 * V), this.toCam(x + 14 * V, 0.01, z + 2 * V), this.toCam(x + 14 * V, 0.01, z + 14 * V), this.toCam(x + 2 * V, 0.01, z + 14 * V)],
        this.tint(PAL.iron, L.lantern, L.amb, 0.9, L.d, L.sight),
        this.emissive(PAL.blood, L.lantern, L.amb, 1, pulse * 0.45),
        1
      );
      const pts: [number, number][] = [[4, 4], [11, 4], [7.5, 7.5], [4, 11], [11, 11]];
      for (let k = 0; k < pts.length; k++) {
        const [ox, oz] = pts[k];
        const hgt = armed ? (2.6 + (k % 2) * 0.8) * V : 0.7 * V;
        const col = (face: number) => this.emissive(armed ? PAL.blood : PAL.steel, L.lantern, L.amb, face, pulse * 0.75);
        this.box(x + (ox - 0.7) * V, 0, z + (oz - 0.7) * V, x + (ox + 0.7) * V, hgt * 0.6, z + (oz + 0.7) * V, col);
        this.box(x + (ox - 0.35) * V, hgt * 0.6, z + (oz - 0.35) * V, x + (ox + 0.35) * V, hgt, z + (oz + 0.35) * V, col);
      }
      this.addGlow(x + 0.5, 0.1, z + 0.5, 0.36, "#e8382f", 0.2 * pulse * 2);
    } else {
      const plateEdge = armed ? this.emissive(PAL.blood, L.lantern, L.amb, 1, pulse * 0.7) : this.tint(PAL.iron, L.lantern, L.amb, 1, L.d, L.sight);
      this.poly(
        [this.toCam(x + 3 * V, 0.014, z + 3 * V), this.toCam(x + 13 * V, 0.014, z + 3 * V), this.toCam(x + 13 * V, 0.014, z + 13 * V), this.toCam(x + 3 * V, 0.014, z + 13 * V)],
        this.tint(PAL.iron, L.lantern, L.amb, 0.85, L.d, L.sight),
        plateEdge,
        2
      );
      if (wall) {
        const [dx, dz] = wall;
        const fx = x + 0.5 + dx * 0.5;
        const fz = z + 0.5 + dz * 0.5;
        const hole = () => this.emissive(PAL.blood, L.lantern, L.amb, 1, armed ? pulse : 0.08);
        if (dx !== 0) {
          this.skinnedBox(Math.min(fx, fx - dx * 0.5 * V), 5.5 * V, z + 3.5 * V, Math.max(fx, fx - dx * 0.5 * V), 8.2 * V, z + 12.5 * V, { front: this.skins.ironPlate }, L, 0.06, false);
          for (const o of [5, 8, 11]) {
            this.box(Math.min(fx, fx - dx * 0.7 * V), 6.4 * V, z + (o - 0.6) * V, Math.max(fx, fx - dx * 0.7 * V), 7.3 * V, z + (o + 0.6) * V, hole, "");
          }
        } else {
          this.skinnedBox(x + 3.5 * V, 5.5 * V, Math.min(fz, fz - dz * 0.5 * V), x + 12.5 * V, 8.2 * V, Math.max(fz, fz - dz * 0.5 * V), { front: this.skins.ironPlate }, L, 0.06, false);
          for (const o of [5, 8, 11]) {
            this.box(x + (o - 0.6) * V, 6.4 * V, Math.min(fz, fz - dz * 0.7 * V), x + (o + 0.6) * V, 7.3 * V, Math.max(fz, fz - dz * 0.7 * V), hole, "");
          }
        }
        if (armed) this.addGlow(fx - dx * 0.8 * V, 6.8 * V, fz - dz * 0.8 * V, 0.28, "#e8382f", 0.22 * pulse * 2);
      }
    }
  }

  private chest(g: GameState, x: number, z: number, opened: boolean, L: LightSample, time: number, trap: "hidden" | "known" | null = null) {
    const cx = x + 0.5;
    const cz = z + 0.5;
    // Fixed facing: toward the open neighbour nearest the stair (the way you'd walk up to it).
    const de = g.maze.distFromEntrance;
    let rot = { sin: 0, cos: 1 };
    let best = Infinity;
    for (const [dx, dz] of [[0, -1], [1, 0], [0, 1], [-1, 0]]) {
      const nx = x + dx, nz = z + dz;
      if (nx < 0 || nz < 0 || nx >= g.w || nz >= g.h || g.tiles[nz * g.w + nx] === TILE.WALL) continue;
      const d = de[nz * g.w + nx];
      if (d >= 0 && d < best) { best = d; rot = { sin: dx, cos: dz }; }
    }
    const R = { ex: cx, ez: cz, ...rot };

    // Pixel-art skinned chest body
    this.skinnedBox(
      -4.5 * V,
      0,
      -3.2 * V,
      4.5 * V,
      4.2 * V,
      3.2 * V,
      { front: this.skins.chestFront, side: this.skins.chestSide, top: this.skins.chestLid },
      L,
      0.1,
      false,
      "rgba(7,9,12,0.88)",
      R
    );

    if (opened) {
      this.box(-3.8 * V, 3.8 * V, -2.6 * V, 3.8 * V, 4.3 * V, 2.6 * V, (face) => this.tint(PAL.woodDark, L.lantern, L.amb, face, L.d, L.sight), "rgba(7,9,12,0.88)", R);
      this.skinnedBox(-4.5 * V, 4.2 * V, -4.0 * V, 4.5 * V, 5.8 * V, -2.2 * V, { front: this.skins.chestLid, side: this.skins.chestSide }, L, 0.08, false, "rgba(7,9,12,0.88)", R);
    } else {
      this.skinnedBox(-4.6 * V, 4.2 * V, -3.3 * V, 4.6 * V, 5.8 * V, 3.3 * V, { front: this.skins.chestLid, side: this.skins.chestSide, top: this.skins.chestLid }, L, 0.12, false, "rgba(7,9,12,0.88)", R);
      if (trap) {
        const pulse = 0.5 + 0.5 * Math.sin(time * 2.3 + x * 1.7 + z);
        const seam =
          trap === "known"
            ? (face: number) => this.emissive(PAL.blood, L.lantern, L.amb, face, 0.72 + 0.4 * pulse)
            : (face: number) => this.tint([74 + 28 * pulse, 18, 16], L.lantern, L.amb, face, L.d, L.sight);
        this.box(-4.75 * V, 4.05 * V, -3.42 * V, 4.75 * V, 4.35 * V, 3.42 * V, seam, "", R);
        if (trap === "known") this.addGlow(cx, 0.28, cz, 0.38, "#e8382f", 0.24 + 0.12 * pulse);
      }
    }
  }

  /** Today's relic sprite, turned into rows of little voxels (merged runs of one colour). */
  private relicVox: { key: string; runs: { x0: number; x1: number; y: number; c: RGB }[] } | null = null;

  private relicRuns(g: GameState) {
    const key = `${g.mode}:${g.dateKey}`;
    if (this.relicVox?.key === key) return this.relicVox.runs;
    const cv = relicCanvas(relicOf(g));
    const d = cv.getContext("2d")!.getImageData(0, 0, 18, 18).data;
    const runs: { x0: number; x1: number; y: number; c: RGB }[] = [];
    for (let y = 0; y < 18; y++) {
      let x = 0;
      while (x < 18) {
        const i = (y * 18 + x) * 4;
        if (d[i + 3] < 128) { x++; continue; }
        const c: RGB = [d[i], d[i + 1], d[i + 2]];
        let e = x + 1;
        while (e < 18) {
          const j = (y * 18 + e) * 4;
          if (d[j + 3] < 128 || d[j] !== c[0] || d[j + 1] !== c[1] || d[j + 2] !== c[2]) break;
          e++;
        }
        runs.push({ x0: x, x1: e, y, c });
        x = e;
      }
    }
    this.relicVox = { key, runs };
    return runs;
  }

  private relic(g: GameState, x: number, z: number, L: LightSample, time: number) {
    const cx = x + 0.5;
    const cz = z + 0.5;
    const bob = Math.sin(time * 1.6) * 0.03;

    this.skinnedBox(cx - 4 * V, 0, cz - 4 * V, cx + 4 * V, 2.2 * V, cz + 4 * V, { front: this.skins.plinth }, L, 0.08, false);
    this.skinnedBox(cx - 3 * V, 2.2 * V, cz - 3 * V, cx + 3 * V, 3.8 * V, cz + 3 * V, { front: this.skins.plinth }, L, 0.12, false);

    // The relic itself: the same pixel art as the menu, built as a slab of voxels that
    // faces you and sways a little, floating over the plinth.
    const face = this.faceRot(cx, cz);
    const sw = Math.sin(time * 0.8) * 0.35;
    const rot = { ex: cx, ez: cz, sin: face.sin * Math.cos(sw) + face.cos * Math.sin(sw), cos: face.cos * Math.cos(sw) - face.sin * Math.sin(sw) };
    const P = 0.024;
    const base = 4.6 * V + bob;
    const glow = 0.86 + Math.sin(time * 2.2) * 0.08;
    for (const r of this.relicRuns(g)) {
      const [cr, cg, cb] = r.c;
      const y0 = base + (17 - r.y) * P;
      this.box(
        (r.x0 - 9) * P, y0, -0.8 * P, (r.x1 - 9) * P, y0 + P, 0.8 * P,
        (f) => {
          const k = glow * (0.7 + 0.3 * f);
          return `rgb(${Math.min(255, cr * k) | 0},${Math.min(255, cg * k) | 0},${Math.min(255, cb * k) | 0})`;
        },
        "",
        rot
      );
    }
    void L;
  }

  private entrance(g: GameState, x: number, z: number, L: LightSample, time: number, hasRelic: boolean) {
    if (g.mode === "endless") return this.shaftDown(x, z, L, time, hasRelic);
    const cx = x + 0.5;
    const cz = z + 0.5;
    const p = 0.6 + Math.sin(time * 1.4) * 0.14;
    const col: RGB = hasRelic ? PAL.pale : ([150, 196, 226] as RGB);
    const [sr, sg, sb] = col;

    // Daylight through the hole in the ceiling.
    const H = 4.5 * V;
    this.poly(
      [this.toCam(cx - H, 0.995, cz - H), this.toCam(cx + H, 0.995, cz - H), this.toCam(cx + H, 0.995, cz + H), this.toCam(cx - H, 0.995, cz + H)],
      `rgba(${Math.min(255, sr + 60)},${Math.min(255, sg + 50)},${Math.min(255, sb + 30)},${(0.6 + p * 0.25).toFixed(3)})`
    );
    // A pool of daylight on the floor under it. On the way out it blazes: the way home.
    const pool = (r: number, a: number, c: string) =>
      this.poly([this.toCam(cx - r, 0.01, cz - r), this.toCam(cx + r, 0.01, cz - r), this.toCam(cx + r, 0.01, cz + r), this.toCam(cx - r, 0.01, cz + r)], c.replace("A", a.toFixed(3)));
    if (hasRelic) {
      const q = 0.5 + 0.5 * Math.sin(time * 2.6);
      pool(8 * V, 0.16 + q * 0.08, "rgba(255,200,110,A)");
      pool(5 * V, 0.22 + q * 0.12, "rgba(255,226,160,A)");
      pool(2.5 * V, 0.3 + q * 0.15, "rgba(255,244,210,A)");
      this.addGlow(cx, 0.06, cz, 1.0, "#ffd27a", 0.5 + q * 0.2);
      this.addGlow(cx, 0.35, cz, 0.7, "#ffe6a8", 0.25 + q * 0.1);
    } else {
      pool(6 * V, 0.1 + p * 0.06, `rgba(${sr},${sg},${sb},A)`);
    }

    // The rope ladder always turns to face you, with a slow sway at its foot.
    const rot = this.faceRot(cx, cz);
    const sway = Math.sin(time * 0.9) * 0.6 * V;
    const R = { ex: cx, ez: cz, sin: rot.sin, cos: rot.cos };
    const rope = { front: this.skins.rope, side: this.skins.rope, top: this.skins.rope };
    const rung = { front: this.skins.rung, side: this.skins.rung, top: this.skins.rung };
    const bottom = 0.6 * V;
    const segs = 8;
    for (const sx of [-3.4, 2.9]) {
      for (let k = 0; k < segs; k++) {
        const y0 = bottom + ((1 - bottom) * k) / segs;
        const y1 = bottom + ((1 - bottom) * (k + 1)) / segs;
        const off = sway * (1 - (y0 + y1) / 2); // the foot swings, the top is fixed
        this.skinnedBox((sx * V) + off, y0, -0.25 * V, (sx + 0.5) * V + off, y1, 0.25 * V, rope, L, 0.38, false, "rgba(20,12,6,0.7)", R);
      }
    }
    for (let k = 0; k < 5; k++) {
      const y = bottom + 0.8 * V + k * 3 * V;
      const off = sway * (1 - y);
      this.skinnedBox(-3.6 * V + off, y, -0.45 * V, 3.6 * V + off, y + 0.8 * V, 0.45 * V, rung, L, 0.42, false, "rgba(20,12,6,0.75)", R);
    }
    this.addGlow(cx, 0.97, cz, 0.6, hasRelic ? "#ffe6a8" : "#bfe2ff", 0.4 + p * 0.18);
  }

  /**
   * Endless runs: the way on is down. A square hole in the floor with a stone lip, a rope ladder
   * dropping into it from a crossbeam, and light welling up out of the floor below.
   */
  private shaftDown(x: number, z: number, L: LightSample, time: number, hasRelic: boolean) {
    const cx = x + 0.5;
    const cz = z + 0.5;
    const p = 0.6 + Math.sin(time * 1.3) * 0.15;
    const q = hasRelic ? 0.5 + 0.5 * Math.sin(time * 2.6) : 0;
    const warm = hasRelic;
    const lit = (c: RGB) => (f: number) => this.tint(c, L.lantern, L.amb, f, L.d, L.sight, 0.05);
    const H = 0.3;
    const sq = (r: number, y: number, c: string) => this.poly([this.toCam(cx - r, y, cz - r), this.toCam(cx + r, y, cz - r), this.toCam(cx + r, y, cz + r), this.toCam(cx - r, y, cz + r)], c);
    // light spilling onto the floor around the hole
    sq(0.48, 0.008, warm ? `rgba(255,200,110,${(0.14 + q * 0.08).toFixed(3)})` : `rgba(150,196,226,${(0.07 + p * 0.04).toFixed(3)})`);
    // the hole, glowing from far below
    sq(H, 0.011, "rgba(3,3,5,0.97)");
    sq(H * 0.62, 0.012, warm ? `rgba(255,214,140,${(0.28 + q * 0.2).toFixed(3)})` : `rgba(140,190,230,${(0.14 + p * 0.08).toFixed(3)})`);
    sq(H * 0.28, 0.013, warm ? `rgba(255,244,210,${(0.45 + q * 0.2).toFixed(3)})` : `rgba(200,230,255,${(0.22 + p * 0.1).toFixed(3)})`);
    // the stone lip
    const stone = lit([92, 88, 84]);
    const e = 0.05;
    this.box(cx - H - e, 0, cz - H - e, cx + H + e, 0.04, cz - H, stone);
    this.box(cx - H - e, 0, cz + H, cx + H + e, 0.04, cz + H + e, stone);
    this.box(cx - H - e, 0, cz - H, cx - H, 0.04, cz + H, stone);
    this.box(cx + H, 0, cz - H, cx + H + e, 0.04, cz + H, stone);
    // the light shaft rising out of it, turned to face you
    const rot = this.faceRot(cx, cz);
    const beam = (w: number, top: number, c: string) => {
      const a = { x: cx - rot.cos * w, z: cz + rot.sin * w };
      const b = { x: cx + rot.cos * w, z: cz - rot.sin * w };
      this.poly([this.toCam(a.x, 0.012, a.z), this.toCam(b.x, 0.012, b.z), this.toCam(b.x, top, b.z), this.toCam(a.x, top, a.z)], c);
    };
    beam(H * 0.9, 0.95, warm ? `rgba(255,206,130,${(0.08 + q * 0.05).toFixed(3)})` : `rgba(160,205,240,${(0.05 + p * 0.02).toFixed(3)})`);
    beam(H * 0.45, 0.8, warm ? `rgba(255,236,190,${(0.1 + q * 0.06).toFixed(3)})` : `rgba(200,228,255,${(0.06 + p * 0.03).toFixed(3)})`);
    // crossbeam on two posts, and the rope ladder hanging from it into the dark
    const wood = lit([110, 78, 50]);
    const R = { ex: cx, ez: cz, sin: rot.sin, cos: rot.cos };
    this.box(-H - 0.04, 0, -0.03, -H + 0.02, 0.62, 0.03, wood, "rgba(20,12,6,0.75)", R);
    this.box(H - 0.02, 0, -0.03, H + 0.04, 0.62, 0.03, wood, "rgba(20,12,6,0.75)", R);
    this.box(-H - 0.06, 0.58, -0.035, H + 0.06, 0.64, 0.035, wood, "rgba(20,12,6,0.75)", R);
    const sway = Math.sin(time * 0.9) * 0.4 * V;
    const rope = { front: this.skins.rope, side: this.skins.rope, top: this.skins.rope };
    const rung = { front: this.skins.rung, side: this.skins.rung, top: this.skins.rung };
    const segs = 6;
    for (const sx of [-3.4, 2.9]) {
      for (let k = 0; k < segs; k++) {
        const y1 = 0.58 - (0.58 * k) / segs;
        const y0 = 0.58 - (0.58 * (k + 1)) / segs;
        const off = sway * (1 - y0 / 0.58); // the foot swings, the top is tied
        this.skinnedBox(sx * V + off, y0, -0.25 * V, (sx + 0.5) * V + off, y1, 0.25 * V, rope, L, 0.38, false, "rgba(20,12,6,0.7)", R);
      }
    }
    for (let k = 0; k < 4; k++) {
      const y = 0.5 - k * 3 * V;
      const off = sway * (1 - y / 0.58);
      this.skinnedBox(-3.6 * V + off, y, -0.45 * V, 3.6 * V + off, y + 0.8 * V, 0.45 * V, rung, L, 0.42, false, "rgba(20,12,6,0.75)", R);
    }
    this.addGlow(cx, 0.05, cz, 0.8, warm ? "#ffd27a" : "#9fd0ff", warm ? 0.45 + q * 0.2 : 0.22 + p * 0.08);
    this.addGlow(cx, 0.45, cz, 0.55, warm ? "#ffe6a8" : "#bfe2ff", warm ? 0.2 + q * 0.1 : 0.1);
  }

  /** Grit pouring from the ceiling over a passage that is about to close. */
  private dustFall(x: number, z: number, L: LightSample, time: number) {
    const col = (f: number) => this.tint([170, 150, 120], L.lantern + 0.3, L.amb + 0.25, f, L.d, L.sight, 0.1);
    for (let k = 0; k < 14; k++) {
      const h = tileHash(x * 31 + k, z * 17 + k, 91);
      const sx = x + 0.15 + ((h % 70) / 100);
      const sz = z + 0.15 + (((h >> 7) % 70) / 100);
      const sp = 0.5 + ((h >> 11) % 50) / 100;
      const ph = (time * sp + (h % 97) / 97) % 1;
      const y = 0.98 - ph * 0.98;
      const sz2 = 0.008 + ((h >> 3) % 3) * 0.004;
      this.box(sx - sz2, y, sz - sz2, sx + sz2, y + sz2 * 2, sz + sz2, col, "");
    }
    // a heap of grit gathering on the floor
    const pts = [];
    for (let q = 0; q < 10; q++) {
      const a = (q / 10) * Math.PI * 2;
      pts.push(this.toCam(x + 0.5 + Math.cos(a) * 0.32, 0.012, z + 0.5 + Math.sin(a) * 0.32));
    }
    this.poly(pts, `rgba(120,100,80,${(0.35 + 0.15 * Math.sin(time * 6)).toFixed(2)})`);
  }

  /** A drop of water falling from the stain above a puddle, and the ring it leaves. */
  private drip(x: number, z: number, L: LightSample, time: number) {
    const h = tileHash(x, z, 83);
    const period = 1.6 + (h % 100) / 60;
    const ph = ((time + (h % 997) / 97) % period) / period;
    const cx = x + 0.32 + ((h >> 3) % 36) / 100;
    const cz = z + 0.32 + ((h >> 7) % 36) / 100;
    const fall = 0.42;
    const col = (f: number) => this.tint([170, 215, 240], L.lantern + 0.45, L.amb + 0.35, f, L.d, L.sight, 0.3);
    if (ph < fall) {
      const k = ph / fall;
      const y = 0.99 - k * k * 0.98;
      const s2 = 0.016;
      this.box(cx - s2, y - s2 * 2.2, cz - s2, cx + s2, y, cz + s2, col, "");
    } else if (ph < fall + 0.22) {
      const k = (ph - fall) / 0.22;
      const r = 0.04 + k * 0.16;
      const a = (1 - k) * 0.8;
      const pts = [];
      for (let q = 0; q < 10; q++) {
        const ang = (q / 10) * Math.PI * 2;
        pts.push(this.toCam(cx + Math.cos(ang) * r, 0.012, cz + Math.sin(ang) * r));
      }
      this.poly(pts, "rgba(0,0,0,0)", `rgba(190,225,245,${a.toFixed(2)})`, 2);
      if (k < 0.4) {
        const up = 0.03 * Math.sin(k * Math.PI / 0.4);
        this.box(cx - 0.006, 0.01 + up, cz - 0.006, cx + 0.006, 0.022 + up, cz + 0.006, col, "");
      }
    }
  }

  /** Small things in a corner: a cluster of glowing mushrooms, a scatter of bones, or a skull. */
  private clutter(s: GameState, x: number, z: number, L: LightSample, time: number, roll: number) {
    // tuck it into a corner that backs onto a wall if there is one
    const D: [number, number][] = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
    const wall = (dx: number, dz: number) => s.tiles[(z + dz) * s.w + (x + dx)] === TILE.WALL;
    let corner = D[tileHash(x, z, 73) & 3];
    for (const c of D) if (wall(c[0], 0) || wall(0, c[1])) { corner = c; break; }
    const cx = x + 0.5 + corner[0] * 0.3;
    const cz = z + 0.5 + corner[1] * 0.3;
    const lit = (c: RGB) => (f: number) => this.tint(c, L.lantern, L.amb, f, L.d, L.sight, 0.05);
    const edge = "rgba(7,9,12,0.7)";
    if (roll < 5) {
      // glowing mushrooms: a few caps on stalks, softly pulsing
      const pulse = 0.75 + 0.25 * Math.sin(time * 1.7 + x * 3 + z);
      const caps: [number, number, number][] = [[0, 0, 1], [0.08, 0.04, 0.72], [-0.05, 0.07, 0.58], [0.035, -0.06, 0.45]];
      const hue: RGB = (tileHash(x, z, 79) & 1) ? [110, 230, 210] : [255, 170, 90];
      for (const [ox, oz, k] of caps) {
        const px = cx + ox * corner[0];
        const pz = cz + oz * corner[1];
        const hgt = 0.07 * k + 0.02;
        this.box(px - 0.009, 0, pz - 0.009, px + 0.009, hgt, pz + 0.009, lit([200, 190, 170]), edge);
        const w = 0.03 * k + 0.01;
        this.box(px - w, hgt, pz - w, px + w, hgt + 0.025 * k + 0.008, pz + w, () => this.emissive(hue, L.lantern, L.amb, 1, pulse), edge);
      }
      this.addGlow(cx, 0.07, cz, 0.24, hue === undefined ? "#6ee6d2" : `rgb(${hue[0]},${hue[1]},${hue[2]})`, 0.22 * pulse);
    } else if (roll < 9) {
      // a scatter of bones
      const bone = lit([206, 196, 170]);
      const rot = { ex: cx, ez: cz, sin: Math.sin(roll), cos: Math.cos(roll) };
      this.box(-0.153, 0, -0.02, 0.153, 0.037, 0.02, bone, edge, rot);
      this.box(-0.17, 0, -0.037, -0.128, 0.051, 0.037, bone, edge, rot);
      this.box(0.128, 0, -0.037, 0.17, 0.051, 0.037, bone, edge, rot);
      const rot2 = { ex: cx + 0.05, ez: cz - 0.04, sin: Math.sin(roll + 1.3), cos: Math.cos(roll + 1.3) };
      this.box(-0.102, 0, -0.017, 0.102, 0.031, 0.017, bone, edge, rot2);
    } else if (roll >= 12 && roll < 15) {
      // clay urns, one of them cracked open
      const clay = lit([150, 92, 58]);
      const clayD = lit([108, 64, 40]);
      this.box(cx - 0.07, 0, cz - 0.07, cx + 0.07, 0.15, cz + 0.07, clay, edge);
      this.box(cx - 0.045, 0.15, cz - 0.045, cx + 0.045, 0.19, cz + 0.045, clayD, edge);
      const bx = cx - corner[0] * 0.17, bz = cz + corner[1] * 0.02;
      this.box(bx - 0.055, 0, bz - 0.055, bx + 0.055, 0.07, bz + 0.055, clayD, edge);
      this.box(bx + 0.07, 0, bz - 0.02, bx + 0.11, 0.018, bz + 0.03, clay, edge);
      this.box(bx - 0.03, 0, bz + 0.07, bx + 0.01, 0.015, bz + 0.1, clay, edge);
    } else if (roll >= 15 && roll < 17) {
      // candle stubs someone left burning
      const flick = 0.8 + 0.2 * Math.sin(time * 11 + x * 5) * Math.sin(time * 7.3 + z);
      const wax = lit([226, 214, 180]);
      const stubs: [number, number, number][] = [[0, 0, 0.09], [0.06, 0.03, 0.06], [-0.04, 0.05, 0.045]];
      for (const [sx, sz, h] of stubs) {
        const px = cx + sx * corner[0], pz = cz + sz * corner[1];
        this.box(px - 0.016, 0, pz - 0.016, px + 0.016, h, pz + 0.016, wax, edge);
        this.box(px - 0.007, h, pz - 0.007, px + 0.007, h + 0.03 * flick, pz + 0.007, () => this.emissive([255, 196, 96], L.lantern, L.amb, 1, flick), "");
      }
      this.addGlow(cx, 0.1, cz, 0.3, "#ffb457", 0.3 * flick);
    } else if (roll >= 17) {
      // a length of chain hanging from the ceiling
      const iron = lit([70, 76, 82]);
      const hx = cx - corner[0] * 0.1, hz = cz - corner[1] * 0.1;
      const n = 5 + (tileHash(x, z, 83) % 4);
      for (let k = 0; k < n; k++) {
        const y1 = 1 - k * 0.07, y0 = y1 - 0.075;
        if (k & 1) this.box(hx - 0.008, y0, hz - 0.03, hx + 0.008, y1, hz + 0.03, iron, edge);
        else this.box(hx - 0.03, y0, hz - 0.008, hx + 0.03, y1, hz + 0.008, iron, edge);
      }
    } else {
      // a skull, facing out of its corner
      const bone = lit([214, 204, 178]);
      const dark = lit([40, 36, 30]);
      const rot = { ex: cx, ez: cz, sin: -corner[0] * 0.7, cos: -corner[1] * 0.7 };
      this.box(-0.085, 0, -0.076, 0.085, 0.128, 0.085, bone, edge, rot);
      this.box(-0.06, 0, 0.076, 0.06, 0.051, 0.111, bone, edge, rot);
      this.box(-0.054, 0.06, 0.083, -0.014, 0.095, 0.088, dark, "", rot);
      this.box(0.014, 0.06, 0.083, 0.054, 0.095, 0.088, dark, "", rot);
    }
  }

  /** A shrine to Old Maw: an altar against the wall under a carved face whose eyes burn until you bargain. */
  private shrineAltar(s: GameState, x: number, z: number, used: boolean, L: LightSample, time: number) {
    const D4: [number, number][] = [[0, -1], [1, 0], [0, 1], [-1, 0]];
    const back = D4.find(([dx, dz]) => s.maze.tiles[(z + dz) * s.w + (x + dx)] === TILE.WALL) ?? [0, -1];
    const r = { ex: x + 0.5, ez: z + 0.5, sin: -back[0], cos: -back[1] };
    const lit = (c: RGB) => (f: number) => this.tint(c, L.lantern, L.amb, f, L.d, L.sight, 0.05);
    const edge = "rgba(7,9,12,0.75)";
    const pulse = used ? 0 : 0.7 + 0.3 * Math.sin(time * 2.1);
    const glow = (c: RGB, k: number) => () => (used ? this.tint([40, 30, 28], L.lantern, L.amb, 1, L.d, L.sight, 0) : this.emissive(c, L.lantern, L.amb, 1, k));
    const b = (x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, c: (f: number) => string, e = edge) => this.box(x0, y0, z0, x1, y1, z1, c, e, r);
    const stone = lit([96, 92, 88]);
    const stoneD = lit([62, 58, 56]);
    b(-0.24, 0, -0.5, 0.24, 0.1, -0.2, stoneD);
    b(-0.17, 0.1, -0.49, 0.17, 0.4, -0.25, stone);
    b(-0.21, 0.4, -0.5, 0.21, 0.44, -0.23, stoneD);
    // the face carved into the wall above
    b(-0.2, 0.5, -0.5, 0.2, 0.9, -0.47, stoneD);
    b(-0.12, 0.55, -0.471, 0.12, 0.64, -0.465, lit([14, 10, 10]), "");
    for (let k = 0; k < 4; k++) b(-0.1 + k * 0.06, 0.615, -0.468, -0.075 + k * 0.06, 0.64, -0.462, lit([214, 204, 178]), "");
    b(-0.11, 0.74, -0.47, -0.05, 0.78, -0.462, glow([255, 70, 50], pulse), "");
    b(0.05, 0.74, -0.47, 0.11, 0.78, -0.462, glow([255, 70, 50], pulse), "");
    // two candles on the altar
    for (const cx of [-0.12, 0.12]) {
      b(cx - 0.018, 0.44, -0.4, cx + 0.018, 0.52, -0.364, lit([226, 214, 180]));
      if (!used) b(cx - 0.008, 0.52, -0.39, cx + 0.008, 0.555, -0.374, () => this.emissive([255, 196, 96], L.lantern, L.amb, 1, 0.9), "");
    }
    if (!used) {
      const wx = x + 0.5 + back[0] * 0.44, wz = z + 0.5 + back[1] * 0.44;
      this.addGlow(wx, 0.7, wz, 0.5, "#ff4632", 0.28 * pulse);
      this.addGlow(x + 0.5 + back[0] * 0.38, 0.52, z + 0.5 + back[1] * 0.38, 0.32, "#ffb457", 0.25);
    }
  }

  /** An iron lever on a wall: up until pulled, then down. A small glint so it can be spotted. */
  private leverOnWall(x: number, z: number, dir: number, pulled: boolean, L: LightSample, time: number) {
    const D4: [number, number][] = [[0, -1], [1, 0], [0, 1], [-1, 0]];
    const [dx, dz] = D4[dir];
    const r = { ex: x + 0.5 + dx * 0.5, ez: z + 0.5 + dz * 0.5, sin: -dx, cos: -dz };
    const lit = (c: RGB) => (f: number) => this.tint(c, L.lantern, L.amb, f, L.d, L.sight, 0.06);
    const edge = "rgba(7,9,12,0.8)";
    const b = (x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, c: (f: number) => string, e = edge) => this.box(x0, y0, z0, x1, y1, z1, c, e, r);
    const iron = lit([84, 90, 96]);
    b(-0.08, 0.4, 0, 0.08, 0.64, 0.025, lit([58, 62, 68]));
    b(-0.016, 0.43, 0.025, 0.016, 0.61, 0.03, lit([12, 12, 14]), "");
    const sgn = pulled ? -1 : 1;
    const y = 0.52;
    b(-0.013, y + Math.min(0, sgn * 0.05), 0.03, 0.013, y + Math.max(0, sgn * 0.05), 0.08, iron);
    b(-0.013, y + Math.min(sgn * 0.04, sgn * 0.1), 0.07, 0.013, y + Math.max(sgn * 0.04, sgn * 0.1), 0.11, iron);
    b(-0.013, y + Math.min(sgn * 0.09, sgn * 0.15), 0.1, 0.013, y + Math.max(sgn * 0.09, sgn * 0.15), 0.14, iron);
    const ky = y + sgn * 0.17;
    b(-0.03, ky - 0.03, 0.12, 0.03, ky + 0.03, 0.17, lit([170, 52, 40]));
    if (!pulled) {
      const wx = x + 0.5 + dx * 0.36, wz = z + 0.5 + dz * 0.36;
      this.addGlow(wx, ky, wz, 0.16, "#ffd98a", 0.16 + 0.1 * Math.sin(time * 3));
    }
  }

  /** A delver who ran out of corridor: slumped against the back wall of a dead end, facing the way out. */
  private remains(x: number, z: number, ox: number, oz: number, L: LightSample) {
    const lit = (c: RGB) => (f: number) => this.tint(c, L.lantern, L.amb, f, L.d, L.sight, 0.05);
    const edge = "rgba(7,9,12,0.7)";
    const bone = lit([206, 196, 170]);
    const dark = lit([34, 30, 26]);
    const r = { ex: x + 0.5, ez: z + 0.5, sin: ox, cos: oz };
    const h = tileHash(x, z, 89);
    // tucked into one of the two back corners, a little smaller than life
    const K = 0.78, side = (h & 2) ? 1 : -1, OX = side * 0.17, OZ = -0.09;
    const b = (x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, c = bone, e = edge) =>
      this.box(x0 * K + OX, y0 * K, z0 * K + OZ, x1 * K + OX, y1 * K, z1 * K + OZ, c, e, r);
    const flip = -side; // head in the corner, feet toward the middle
    const bx = (x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, c = bone, e = edge) =>
      flip > 0 ? b(x0, y0, z0, x1, y1, z1, c, e) : b(-x1, y0, z0, -x0, y1, z1, c, e);
    // a dark stain, then the body lying on its side along the back wall
    bx(-0.34, 0, -0.44, 0.3, 0.004, -0.2, dark, "");
    bx(-0.34, 0, -0.41, -0.235, 0.09, -0.3);
    bx(-0.325, 0.034, -0.302, -0.3, 0.06, -0.297, dark, "");
    bx(-0.275, 0.034, -0.302, -0.25, 0.06, -0.297, dark, "");
    bx(-0.33, 0, -0.3, -0.25, 0.028, -0.27);
    bx(-0.235, 0.02, -0.37, 0.0, 0.045, -0.34);
    for (let k = 0; k < 4; k++) bx(-0.205 + k * 0.05, 0, -0.42, -0.18 + k * 0.05, 0.085 - k * 0.01, -0.29);
    bx(0.0, 0, -0.4, 0.085, 0.05, -0.3);
    bx(0.085, 0, -0.39, 0.26, 0.03, -0.36);
    bx(0.085, 0, -0.33, 0.22, 0.03, -0.3);
    bx(0.22, 0, -0.33, 0.25, 0.026, -0.17);
    bx(0.26, 0, -0.39, 0.32, 0.03, -0.35);
    // one arm reaching for the way out
    bx(-0.16, 0, -0.29, 0.0, 0.026, -0.26);
    bx(-0.03, 0, -0.26, 0.0, 0.024, -0.08);
    bx(-0.045, 0, -0.08, 0.02, 0.02, -0.04);
    // and what they were carrying
    if (h % 3 === 0) {
      const rust = lit([120, 84, 60]);
      bx(0.06, 0, -0.14, 0.32, 0.016, -0.115, rust);
      bx(0.03, 0, -0.17, 0.06, 0.022, -0.085, lit([90, 70, 50]));
    } else if (h % 3 === 1) {
      const iron = lit([62, 68, 74]);
      bx(-0.3, 0, -0.2, -0.2, 0.075, -0.12, iron);
      bx(-0.28, 0.075, -0.18, -0.22, 0.09, -0.14, iron);
    } else {
      const leather = lit([96, 66, 44]);
      bx(0.2, 0, -0.27, 0.34, 0.09, -0.16, leather);
      bx(0.2, 0.09, -0.25, 0.34, 0.105, -0.2, lit([72, 48, 32]));
    }
  }

  private faceRot(ex: number, ez: number) {
    const dx = this.cam.cx - ex;
    const dz = this.cam.cz - ez;
    const l = Math.hypot(dx, dz) || 1;
    return { sin: dx / l, cos: dz / l };
  }

  // ------------------------------------------------------------ enemies (skinned cuboids)
  private enemy(e: Enemy, L: LightSample, time: number) {
    if (e.burrowed) {
      // under the floor: only a low, breathing mound gives it away
      const x = e.x, z = e.z;
      const rise = (1.2 + 0.5 * Math.sin(time * 1.9 + e.bob)) * V;
      const dirt = (face: number) => this.tint([86, 44, 52], L.lantern, L.amb, face, L.d, L.sight, 0.06);
      this.box(x + 4 * V, 0, z + 4 * V, x + 12 * V, rise * 0.6, z + 12 * V, dirt, "");
      this.box(x + 6 * V, rise * 0.6, z + 6 * V, x + 10 * V, rise, z + 10 * V, dirt, "");
      return;
    }
    const def = ENEMIES[e.kind];
    const cx = e.x + 0.5;
    const cz = e.z + 0.5;
    const rot = this.faceRot(cx, cz);
    const outline = def.outline;
    const boost = 0.24;
    const flash = e.hitFlash > 0.02;
    const bob = Math.sin(time * 3 + e.bob) * (e.kind === "bat" ? 0.06 : 0.014);
    const lunge = e.lunge * 0.12;
    const ex = cx + (this.cam.cx - cx) * lunge;
    const ez = cz + (this.cam.cz - cz) * lunge;
    const R = { ex, ez, sin: rot.sin, cos: rot.cos };
    const [or_, og_, ob_] = hexToRgb(outline);
    const edgeA = Math.max(0.32, Math.min(0.95, 1.32 - L.d / 7));
    const edge = `rgba(${or_},${og_},${ob_},${edgeA.toFixed(2)})`;

    // Ground shadow
    this.poly(
      [this.toCam(cx - 5 * V, 0.008, cz - 5 * V), this.toCam(cx + 5 * V, 0.008, cz - 5 * V), this.toCam(cx + 5 * V, 0.008, cz + 5 * V), this.toCam(cx - 5 * V, 0.008, cz + 5 * V)],
      "rgba(0,0,0,0.52)"
    );

    const S = (x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, skins: FaceSkins) =>
      this.skinnedBox(x0 * V, y0 * V + bob, z0 * V, x1 * V, y1 * V + bob, z1 * V, skins, L, boost, flash, edge, R);

    const B = (x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, c: (f: number) => string) =>
      this.box(x0 * V, y0 * V + bob, z0 * V, x1 * V, y1 * V + bob, z1 * V, c, edge, R);

    switch (e.kind) {
      case "worm": {
        // ringed segments rising out of the floor, swaying, a round mouth full of teeth on top
        const flesh = (face: number) => this.tint([150, 66, 92], L.lantern, L.amb, face, L.d, L.sight, boost);
        const belly = (face: number) => this.tint([214, 126, 146], L.lantern, L.amb, face, L.d, L.sight, boost);
        const tooth = (face: number) => this.tint([238, 228, 204], L.lantern, L.amb, face, L.d, L.sight, boost);
        const maw = () => "rgb(30,6,12)";
        let y = 0;
        for (let k = 0; k < 5; k++) {
          const w = 3.4 - k * 0.38;
          const sway = Math.sin(time * 2.2 + e.bob + k * 0.7) * (0.25 + k * 0.32);
          const h = 2.1;
          B(-w + sway, y, -w, w + sway, y + h, w, k % 2 ? belly : flesh);
          y += h;
        }
        const sx = Math.sin(time * 2.2 + e.bob + 3.5) * 1.6;
        B(-2.4 + sx, y, -2.4, 2.4 + sx, y + 0.6, 2.4, flesh);
        B(-1.5 + sx, y + 0.1, -1.5, 1.5 + sx, y + 0.7, 1.5, maw);
        for (const [ox, oz] of [[-1.6, 0], [1.6, 0], [0, -1.6], [0, 1.6]] as const) B(ox - 0.4 + sx, y + 0.6, oz - 0.4, ox + 0.4 + sx, y + 1.5, oz + 0.4, tooth);
        break;
      }
      case "rat": {
        const pink = (face: number) => this.tint([156, 108, 104], L.lantern, L.amb, face, L.d, L.sight, boost);
        S(-1.9, 0.5, -3.2, 1.9, 2.7, 2.2, { front: this.skins.ratFur });
        S(-1.4, 0.7, 2.2, 1.4, 2.6, 4.4, { front: this.skins.ratFace, side: this.skins.ratFur });
        B(-1.5, 2.6, 2.4, -0.5, 3.6, 3.1, pink);
        B(0.5, 2.6, 2.4, 1.5, 3.6, 3.1, pink);
        B(-0.4, 0.9, -5.2, 0.4, 1.5, -3.2, pink);
        B(0.0, 1.0, -6.6, 0.9, 1.5, -5.2, pink);
        break;
      }
      case "skeleton": {
        S(-2.1, 0, -0.8, -0.8, 5.6, 0.8, { front: this.skins.skelBone });
        S(0.8, 0, -0.8, 2.1, 5.6, 0.8, { front: this.skins.skelBone });
        S(-2.3, 5.6, -1.1, 2.3, 10.8, 1.1, { front: this.skins.skelRibs, side: this.skins.skelBone });
        S(-3.5, 6.4, -0.7, -2.3, 10.6, 0.7, { front: this.skins.skelBone });
        S(2.3, 6.4, -0.7, 3.5, 10.6, 0.7, { front: this.skins.skelBone });
        S(2.6, 6.2, 0.7, 3.3, 7.0, 3.6, { front: this.skins.ironPlate });
        S(-1.9, 10.8, -1.5, 1.9, 14.2, 1.5, { front: this.skins.skelSkull, side: this.skins.skelBone });
        break;
      }
      case "goblin": {
        const ear = (face: number) => this.tint([92, 138, 64], L.lantern, L.amb, face, L.d, L.sight, boost);
        S(-2.1, 0, -1.1, -0.7, 3.8, 1.1, { front: this.skins.gobTunic });
        S(0.7, 0, -1.1, 2.1, 3.8, 1.1, { front: this.skins.gobTunic });
        S(-2.8, 3.8, -1.7, 2.8, 8.0, 1.7, { front: this.skins.gobTunic });
        S(-4.0, 4.8, -0.9, -2.8, 7.4, 0.9, { front: this.skins.gobTunic });
        S(2.8, 4.8, -0.9, 4.0, 7.4, 0.9, { front: this.skins.gobTunic });
        B(3.0, 5.6, 0.8, 3.7, 6.3, 3.6, (face) => this.tint(PAL.wood, L.lantern, L.amb, face, L.d, L.sight, 0.14));
        S(-2.1, 8.0, -1.6, 2.1, 11.2, 1.6, { front: this.skins.gobFace, side: this.skins.gobTunic });
        B(-4.3, 9.0, -0.4, -2.1, 10.2, 0.4, ear);
        B(2.1, 9.0, -0.4, 4.3, 10.2, 0.4, ear);
        break;
      }
      case "bat": {
        // a proper bat: furred body, tall ears, red eyes, and wide jointed membrane wings that beat
        const ph = time * 11 + e.bob;
        const flap = Math.sin(ph);
        const y = 8.0 + bob * 18;
        const eye = () => this.emissive([255, 70, 60], L.lantern, L.amb, 1, 0.8);
        const strut = (face: number) => this.tint([30, 22, 34], L.lantern, L.amb, face, L.d, L.sight, boost);
        S(-1.4, y, -1.0, 1.4, y + 2.6, 1.2, { front: this.skins.batFur });
        S(-1.2, y + 2.6, -0.6, 1.2, y + 4.2, 1.4, { front: this.skins.batFace, side: this.skins.batFur });
        S(-1.2, y + 4.2, 0.0, -0.4, y + 5.6, 0.6, { front: this.skins.batFur });
        S(0.4, y + 4.2, 0.0, 1.2, y + 5.6, 0.6, { front: this.skins.batFur });
        B(-0.9, y + 3.3, 1.4, -0.3, y + 3.8, 1.6, eye);
        B(0.3, y + 3.3, 1.4, 0.9, y + 3.8, 1.6, eye);
        for (const side of [-1, 1]) {
          // inner wing, outer wing, and a hooked tip: each section lifts more than the last
          const l1 = flap * 1.2;
          const l2 = flap * 2.6;
          const l3 = flap * 3.6;
          const x0 = side * 1.4, x1 = side * 4.2, x2 = side * 6.8, x3 = side * 8.2;
          S(Math.min(x0, x1), y + 0.8 + l1 * 0.5, -0.4, Math.max(x0, x1), y + 2.2 + l1, 0.3, { front: this.skins.batMembrane });
          S(Math.min(x1, x2), y + 0.6 + l2 * 0.6, -0.4, Math.max(x1, x2), y + 1.9 + l2, 0.3, { front: this.skins.batMembrane });
          S(Math.min(x2, x3), y + 0.9 + l3 * 0.7, -0.4, Math.max(x2, x3), y + 1.6 + l3, 0.3, { front: this.skins.batMembrane });
          B(Math.min(x0, x2), y + 2.0 + l2 * 0.8, -0.2, Math.max(x0, x2), y + 2.5 + l2, 0.2, strut);
          B(Math.min(x3, x3 + side * 0.8), y + 1.4 + l3, -0.2, Math.max(x3, x3 + side * 0.8), y + 2.4 + l3, 0.2, strut);
        }
        break;
      }
      case "keeper": {
        // a tall hooded thing in a ragged robe, a skull in the hood's shadow and two cold eyes,
        // long arms ending in bone hooks
        const sway = Math.sin(time * 1.3 + e.bob) * 0.4;
        const bone = (face: number) => this.tint([200, 192, 170], L.lantern, L.amb, face, L.d, L.sight, boost + 0.05);
        const robe = { front: this.skins.keeperRobe, side: this.skins.keeperRobe };
        S(-3.4, 0, -2.3, 3.4, 4.0, 2.3, robe);
        S(-2.7, 4.0, -1.9, 2.7, 12.2, 1.9, robe);
        // ragged hem
        S(-3.4, -0.2, 1.9, -2.4, 1.0, 2.5, robe);
        S(-0.6, -0.4, 2.1, 0.6, 0.8, 2.5, robe);
        S(2.2, -0.2, 1.9, 3.2, 1.2, 2.5, robe);
        // arms, long and low, ending in hooks
        S(-4.2 + sway, 5.0, -0.9, -2.7, 11.8, 0.9, robe);
        S(2.7, 5.0, -0.9, 4.2 - sway, 11.8, 0.9, robe);
        B(-4.1 + sway, 3.0, -0.5, -3.0 + sway, 5.0, 1.6, bone);
        B(3.0 - sway, 3.0, -0.5, 4.1 - sway, 5.0, 1.6, bone);
        B(-4.1 + sway, 2.3, 1.0, -3.5 + sway, 3.2, 2.5, bone);
        B(3.5 - sway, 2.3, 1.0, 4.1 - sway, 3.2, 2.5, bone);
        // hood, and the face set back inside it
        S(-2.5, 12.2, -2.3, 2.5, 16.8, 2.1, { front: this.skins.keeperHood, side: this.skins.keeperRobe, top: this.skins.keeperRobe });
        S(-1.7, 12.4, 1.8, 1.7, 15.6, 2.25, { front: this.skins.keeperFace });
        break;
      }
      case "guardian": {
        S(-3.8, 0, -2.2, -1.2, 6.8, 2.2, { front: this.skins.guardStone });
        S(1.2, 0, -2.2, 3.8, 6.8, 2.2, { front: this.skins.guardStone });
        S(-5.0, 6.8, -3.0, 5.0, 13.8, 3.0, { front: this.skins.guardTorso, side: this.skins.guardStone });
        S(-7.0, 9.6, -2.2, -5.0, 14.8, 2.2, { front: this.skins.guardStone });
        S(5.0, 9.6, -2.2, 7.0, 14.8, 2.2, { front: this.skins.guardStone });
        S(-2.3, 13.6, -2.0, 2.3, 16.0, 2.0, { front: this.skins.guardHelm, side: this.skins.guardStone });
        // Pulsing ember core highlight
        B(-1.3, 9.4, 3.0, 1.3, 11.4, 3.3, () => this.emissive(PAL.ember, L.lantern, L.amb, 1, 0.6 + Math.sin(time * 2.6) * 0.22));
        break;
      }
    }

    // Awareness marker above head (exact head heights preserved)
    {
      const st = awareness(e);
      const head = e.kind === "guardian" ? 1.12 : e.kind === "keeper" ? 1.14 : e.kind === "bat" ? 0.86 : e.kind === "rat" ? 0.42 : e.kind === "goblin" ? 0.84 : 1.0;
      const p = this.projectPoint(cx, head + bob + Math.sin(time * 4 + e.bob) * 0.02, cz);
      if (p) {
        const map = {
          asleep: { text: "z", color: "#8f9aa6" },
          suspicious: { text: "?", color: "#ffb457" },
          searching: { text: "?", color: "#ffb457" },
          hunting: { text: "!", color: "#e8382f" },
        } as const;
        const m = map[st];
        this.marks.push({
          x: p.sx,
          y: p.sy,
          size: Math.max(7, Math.min(this.H / 9, (this.f * 0.16) / p.z)),
          text: m.text,
          color: m.color,
          z: p.z,
        });
      }
    }

    this.addGlow(cx, e.kind === "guardian" ? 0.7 : e.kind === "keeper" ? 0.85 : 0.35, cz, e.kind === "guardian" || e.kind === "keeper" ? 0.7 : 0.42, outline, 0.1 + Math.min(0.18, 0.52 / (L.d + 1)));
  }

  // ------------------------------------------------------------ atmosphere
  private collapseHaze(s: GameState, time: number) {
    const c = this.ctx;
    let nearest = 999;
    let nx = 0;
    let nz = 0;
    for (let i = 0; i < s.tiles.length; i++) {
      if (s.tiles[i] !== TILE.RUBBLE) continue;
      const x = i % s.w;
      const z = (i / s.w) | 0;
      const d = Math.hypot(x - s.player.x, z - s.player.z);
      if (d < nearest) {
        nearest = d;
        nx = x;
        nz = z;
      }
    }
    if (nearest > 9) return;
    const p = this.projectPoint(nx + 0.5, 0.4, nz + 0.5);
    const strength = Math.max(0, 1 - nearest / 9) * (0.55 + Math.sin(time * 2.4) * 0.12);
    if (!p) return;
    c.save();
    c.globalCompositeOperation = "lighter";
    const rg = c.createRadialGradient(p.sx, p.sy, 0, p.sx, p.sy, this.H * (0.5 + strength * 0.5));
    rg.addColorStop(0, `rgba(255,80,40,${0.16 * strength})`);
    rg.addColorStop(0.5, `rgba(180,40,25,${0.07 * strength})`);
    rg.addColorStop(1, "rgba(0,0,0,0)");
    c.fillStyle = rg;
    c.fillRect(0, 0, this.W, this.H);
    c.restore();
  }

  private drawMotes(s: GameState, dt: number) {
    const c = this.ctx;
    c.save();
    c.globalCompositeOperation = "lighter";
    const R = s.player.lantern;
    for (const m of this.motes) {
      m.p += dt * 0.6;
      m.y += dt * 0.05;
      if (m.y > 1) m.y -= 1;
      const wx = this.cam.cx + m.x + Math.sin(m.p) * 0.25;
      const wz = this.cam.cz + m.z + Math.cos(m.p * 0.7) * 0.25;
      const d = Math.hypot(wx - this.cam.cx, wz - this.cam.cz);
      if (d > R) continue;
      const p = this.projectPoint(wx, m.y, wz);
      if (!p) continue;
      const a = (1 - d / R) * 0.4;
      c.fillStyle = `rgba(255,205,150,${a.toFixed(3)})`;
      const sz = Math.max(1, (this.H / 260) | 0);
      c.fillRect(p.sx | 0, p.sy | 0, sz, sz);
    }
    c.restore();
  }

  private drawMarks() {
    const c = this.ctx;
    c.save();
    c.textAlign = "center";
    c.textBaseline = "bottom";
    for (const m of this.marks) {
      c.save();
      if (!this.clipBehindWalls(m.z - 0.5)) {
        c.restore();
        continue;
      }
      c.font = `700 ${m.size | 0}px "Silkscreen", monospace`;
      c.fillStyle = "rgba(0,0,0,0.85)";
      c.fillText(m.text, (m.x + 1) | 0, (m.y + 1) | 0);
      c.fillStyle = m.color;
      c.fillText(m.text, m.x | 0, m.y | 0);
      c.restore();
    }
    c.restore();
  }

  private drawFloats(s: GameState, dt: number) {
    const c = this.ctx;
    for (const f of s.floats) f.life -= dt * 1.15;
    s.floats = s.floats.filter((f) => f.life > 0);
    c.save();
    c.textAlign = "center";
    for (const f of s.floats) {
      const p = this.projectPoint(f.x + 0.5, f.y + (1 - f.life) * 0.5, f.z + 0.5);
      if (!p) continue;
      const size = Math.max(8, (this.H / 12) * Math.min(1.6, 2 / p.z));
      c.font = `700 ${size | 0}px "Silkscreen", monospace`;
      c.globalAlpha = Math.min(1, f.life * 1.6);
      c.fillStyle = "rgba(0,0,0,0.85)";
      c.fillText(f.text, (p.sx + 1.5) | 0, (p.sy + 1.5) | 0);
      c.fillStyle = f.color;
      c.fillText(f.text, p.sx | 0, p.sy | 0);
    }
    c.restore();
  }
}
