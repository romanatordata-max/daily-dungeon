import { useEffect, useRef } from "react";
import type { WeaponSkin } from "../game/proficiency";
import type { ClassId } from "../game/types";

/**
 * Your hands, low at the bottom of the screen:
 * - right: the weapon, gripped in a fist that sits down by the buttons, the blade leaning in
 *   (Queen's Domain / Dread Delusion), the whip held coiled (Indiana Jones);
 * - left: the lantern, hanging by its bail from a raised fist and swinging (Red Dead Redemption 2).
 * Sprites are drawn once into small canvases; GameView places, sways and swings them.
 */

type Px = (x: number, y: number, w: number, h: number, c: string) => void;

const GLOVE = { hi: "#a87a52", mid: "#76523a", lo: "#40281a" };
const SLEEVE = { hi: "#5a4e4a", mid: "#3a3236", lo: "#1e1a1e", cuff: "#7a5232", cuffHi: "#b07a45" };

// ---------------------------------------------------------------- weapon (right hand)

/** Weapon sprite size, and where the fist's centre sits in it (the pivot for swings). */
export const WW = 32;
export const WH = 176;
export const W_FIST = { x: 16, y: 162 };

function weaponFist(px: Px) {
  const { x, y } = W_FIST;
  // forearm running down and right, off the bottom of the sprite
  for (let k = 0; y + 4 + k < WH; k++) {
    const sx = x - 5 + Math.round(k * 0.45);
    px(sx, y + 4 + k, 12, 1, k < 3 ? (k === 0 ? SLEEVE.cuffHi : SLEEVE.cuff) : SLEEVE.mid);
    if (k >= 3) {
      px(sx, y + 4 + k, 2, 1, SLEEVE.hi);
      px(sx + 10, y + 4 + k, 2, 1, SLEEVE.lo);
    }
  }
  // the fist round a vertical grip
  px(x - 5, y - 4, 10, 9, GLOVE.mid);
  px(x - 5, y - 4, 10, 2, GLOVE.hi);
  for (let k = 0; k < 3; k++) px(x - 3 + k * 3, y - 2, 1, 4, GLOVE.lo);
  px(x - 7, y - 2, 3, 5, GLOVE.mid);
  px(x - 7, y - 2, 3, 1, GLOVE.hi);
}

function drawWeapon(cls: ClassId, k: WeaponSkin, px: Px) {
  const [b0, b1, b2] = k.pal.blade;
  const [t0, t1] = k.pal.trim;
  const cx = W_FIST.x;
  const gy = W_FIST.y;
  const guard = gy - 16; // where the crossguard sits, just above the fist
  if (cls === "warrior") {
    // The Quest-style longsword: a broad straight blade with a fuller, curved quillons
    const top = 4;
    const half = 4; // blade is 9 wide
    px(cx - half, top + 10, half * 2 + 1, guard - top - 10, b1);
    for (let i = 0; i < 10; i++) {
      const w = 1 + Math.round((i * half * 2) / 10);
      px(cx - Math.floor(w / 2), top + i, w, 1, b1);
    }
    px(cx - half, top + 10, 2, guard - top - 10, b2);
    px(cx + half - 1, top + 10, 2, guard - top - 10, b0);
    px(cx - 1, top + 14, 1, guard - top - 22, b0);
    px(cx, top + 14, 1, guard - top - 22, b2);
    px(cx - half, top + 40, 1, 2, b0);
    px(cx + half, top + 70, 1, 3, b2);
    // quillons, curving up at the tips
    px(cx - 14, guard, 29, 3, t1);
    px(cx - 14, guard + 2, 29, 1, t0);
    px(cx - 16, guard - 2, 3, 3, t1);
    px(cx + 14, guard - 2, 3, 3, t1);
    px(cx - 17, guard - 4, 2, 2, t1);
    px(cx + 16, guard - 4, 2, 2, t1);
    if (k.pal.gem) px(cx - 1, guard, 3, 3, k.pal.gem);
    px(cx - 2, guard + 3, 5, 12, k.pal.grip);
    for (let y = guard + 4; y < guard + 15; y += 2) px(cx - 2, y, 5, 1, "#00000055");
  } else if (cls === "rogue") {
    // a long fighting knife: clipped point, short guard
    const top = 60;
    px(cx - 2, top + 6, 5, guard - top - 6, b1);
    for (let i = 0; i < 6; i++) px(cx - 2 + Math.round(((6 - i) * 3) / 6), top + i, 2 + Math.round((i * 3) / 6), 1, b1);
    px(cx - 2, top + 6, 1, guard - top - 6, b2);
    px(cx + 2, top + 6, 1, guard - top - 6, b0);
    px(cx - 1, top + 10, 1, guard - top - 18, b2);
    px(cx - 7, guard, 15, 2, t1);
    px(cx - 7, guard + 1, 15, 1, t0);
    px(cx - 8, guard - 2, 2, 3, t0);
    px(cx + 7, guard - 2, 2, 3, t0);
    if (k.pal.gem) px(cx - 1, guard, 2, 2, k.pal.gem);
    px(cx - 2, guard + 2, 4, 13, k.pal.grip);
  } else if (cls === "wizard") {
    // a gnarled staff, shorter and stout, the stone held in a claw at the top
    const top = 58;
    px(cx - 3, top + 10, 6, WH - top - 10, b1);
    px(cx - 3, top + 10, 2, WH - top - 10, b2);
    px(cx + 2, top + 10, 1, WH - top - 10, b0);
    for (let y = top + 18; y < gy - 10; y += 11) px(cx - 4, y, 1, 4, b1);
    for (let y = top + 24; y < gy - 10; y += 15) px(cx + 3, y, 1, 3, b0);
    px(cx - 8, top + 2, 3, 11, t1);
    px(cx + 5, top + 2, 3, 11, t1);
    px(cx - 7, top - 1, 2, 3, t0);
    px(cx + 5, top - 1, 2, 3, t0);
    px(cx - 4, top - 1, 9, 10, k.pal.gem ?? "#a473ff");
    px(cx - 3, top, 3, 3, "#ffffff");
    px(cx - 4, top + 13, 9, 3, k.pal.grip);
  } else if (cls === "gravedigger") {
    // a long grave-spade held upright: ash shaft, an iron collar, the blade worn bright at the edge
    const top = 34;
    const bladeH = 40;
    px(cx - 2, top + bladeH, 5, WH - top - bladeH, k.pal.grip);
    px(cx - 2, top + bladeH, 1, WH - top - bladeH, "#ffffff22");
    px(cx + 2, top + bladeH, 1, WH - top - bladeH, "#00000044");
    for (let y = top + bladeH + 14; y < gy - 8; y += 17) px(cx - 2, y, 5, 1, "#00000033");
    // collar
    px(cx - 4, top + bladeH - 2, 9, 7, t1);
    px(cx - 4, top + bladeH + 4, 9, 1, t0);
    // blade: square shoulders, rounded towards a worn tip
    const half = 8;
    for (let i = 0; i < bladeH; i++) {
      const y = top + bladeH - 2 - i;
      const taper = i > bladeH - 8 ? Math.round(((i - (bladeH - 8)) * (i - (bladeH - 8))) / 9) : 0;
      const w = half - taper;
      px(cx - w, y, w * 2 + 1, 1, b1);
      px(cx - w, y, 2, 1, b2);
      px(cx + w - 1, y, 2, 1, b0);
    }
    px(cx - half + 1, top + bladeH - 4, half * 2 - 1, 2, b0);
    px(cx, top + 6, 1, bladeH - 12, b0);
    px(cx - 5, top + 2, 2, 4, b2);
    if (k.pal.gem) px(cx - 1, top + bladeH, 3, 3, k.pal.gem);
  } else {
    // whip held coiled, like Indy: a tall braided loop rising from the handle, the tail hanging
    px(cx - 2, gy - 26, 4, 28, k.pal.grip);
    for (let y = gy - 24; y < gy; y += 3) px(cx - 2, y, 4, 1, "#00000044");
    px(cx - 3, gy - 28, 6, 3, t1);
    px(cx - 3, gy - 26, 6, 1, t0);
    const loop = (ox: number, oy: number, rx: number, ry: number, thick: number) => {
      for (let i = 0; i < 220; i++) {
        const a = (i / 220) * Math.PI * 2;
        const x = Math.round(ox + Math.cos(a) * rx);
        const y = Math.round(oy + Math.sin(a) * ry);
        px(x, y, thick, thick, (i >> 2) % 2 ? b1 : b0);
        if (i % 12 === 0) px(x, y, 1, 1, b2);
      }
    };
    loop(cx + 3, gy - 66, 10, 38, 3);
    loop(cx + 2, gy - 62, 7, 32, 2);
    for (let y = gy - 30; y < WH; y++) px(cx + 10 + Math.round(Math.sin(y / 6) * 1.5), y, 2, 1, (y >> 1) % 2 ? b1 : b0);
  }
  weaponFist(px);
}

// ---------------------------------------------------------------- lantern (left hand)

/** The raised arm: the forearm comes in from the bottom-left and the fist is up at (LA_FIST). */
export const LAW = 44;
export const LAH = 44;
export const LA_FIST = { x: 34, y: 9 };

function drawLanternArm(px: Px) {
  const { x, y } = LA_FIST;
  // forearm from the bottom-left corner up to the wrist
  for (let k = 0; k < 44; k++) {
    const t = k / 44;
    const ax = Math.round(-2 + t * (x - 8));
    const ay = Math.round(LAH + 2 - t * (LAH - y - 2));
    px(ax, ay, 11, 11, SLEEVE.mid);
    px(ax, ay, 11, 2, "#8a7a6a");
    px(ax, ay + 2, 11, 1, SLEEVE.hi);
    px(ax, ay + 9, 11, 2, SLEEVE.lo);
  }
  px(x - 10, y - 2, 4, 10, SLEEVE.cuff);
  px(x - 10, y - 2, 4, 1, SLEEVE.cuffHi);
  // fist, knuckles up, closed round the bail
  px(x - 6, y - 4, 11, 9, GLOVE.mid);
  px(x - 6, y - 4, 11, 2, GLOVE.hi);
  for (let k = 0; k < 3; k++) px(x - 4 + k * 3, y - 2, 1, 4, GLOVE.lo);
  px(x - 5, y + 4, 8, 2, GLOVE.lo);
}

/** The lantern on its own, hanging from the top of its bail at (LN_PIVOT). It swings about that point. */
export const LNW = 22;
export const LNH = 40;
export const LN_PIVOT = { x: 11, y: 0 };

function drawLantern(px: Px) {
  const iron = ["#2e353b", "#4a545c", "#8f9ca6"];
  const cx = 11;
  // wire bail: a thin arch from the top down to both sides of the cap
  for (let y = 0; y < 9; y++) {
    const w = Math.round(Math.sqrt(y / 9) * 7);
    px(cx - w, y, 1, 1, iron[2]);
    px(cx + w - 1, y, 1, 1, iron[1]);
  }
  px(cx - 2, 7, 4, 3, iron[1]);
  px(cx - 7, 10, 14, 3, iron[1]);
  px(cx - 7, 10, 14, 1, iron[2]);
  // glass and flame
  px(cx - 6, 13, 12, 16, iron[0]);
  px(cx - 5, 14, 10, 14, "#ffb457");
  px(cx - 3, 15, 6, 12, "#ffd27a");
  px(cx - 1, 17, 2, 7, "#fff4dc");
  px(cx - 6, 13, 1, 16, iron[2]);
  px(cx - 1, 13, 1, 16, "#00000044");
  // guard wires over the glass
  px(cx - 6, 20, 12, 1, iron[1]);
  // base
  px(cx - 7, 29, 14, 3, iron[1]);
  px(cx - 7, 29, 14, 1, iron[2]);
  px(cx - 6, 32, 12, 4, iron[0]);
  px(cx - 6, 32, 12, 1, iron[1]);
  px(cx - 4, 36, 8, 2, iron[1]);
}

// ---------------------------------------------------------------- drawing

function outline(c: CanvasRenderingContext2D, W: number, H: number) {
  const img = c.getImageData(0, 0, W, H);
  const out = c.createImageData(W, H);
  out.data.set(img.data);
  const a = (x: number, y: number) => (x < 0 || y < 0 || x >= W || y >= H ? 0 : img.data[(y * W + x) * 4 + 3]);
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      if (a(x, y)) continue;
      if (a(x - 1, y) || a(x + 1, y) || a(x, y - 1) || a(x, y + 1)) {
        const i = (y * W + x) * 4;
        out.data[i] = 7;
        out.data[i + 1] = 9;
        out.data[i + 2] = 12;
        out.data[i + 3] = 220;
      }
    }
  c.putImageData(out, 0, 0);
}

/** Art is authored on a fine grid, then laid onto a coarser one (GRID) so its pixels match the world's. */
export const GRID = 0.62;

function useSprite(W: number, H: number, draw: (px: Px) => void, deps: unknown[]) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const cv = ref.current;
    if (!cv) return;
    const w = Math.ceil(W * GRID);
    const h = Math.ceil(H * GRID);
    cv.width = w;
    cv.height = h;
    const c = cv.getContext("2d")!;
    c.imageSmoothingEnabled = false;
    c.clearRect(0, 0, w, h);
    draw((x, y, rw, rh, col) => {
      const x0 = Math.round(x * GRID);
      const y0 = Math.round(y * GRID);
      const x1 = Math.max(x0 + 1, Math.round((x + rw) * GRID));
      const y1 = Math.max(y0 + 1, Math.round((y + rh) * GRID));
      c.fillStyle = col;
      c.fillRect(x0, y0, x1 - x0, y1 - y0);
    });
    outline(c, w, h);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);
  return ref;
}

const fill = { position: "absolute" as const, inset: 0, width: "100%", height: "100%", imageRendering: "pixelated" as const };

export function HeldWeapon({ cls, skin, holderRef }: { cls: ClassId; skin: WeaponSkin; holderRef: React.RefObject<HTMLDivElement | null> }) {
  const ref = useSprite(WW, WH, (px) => drawWeapon(cls, skin, px), [cls, skin]);
  return (
    <div ref={holderRef} className="pointer-events-none absolute z-10" style={{ left: 0, top: 0, willChange: "transform" }}>
      <canvas ref={ref} style={{ ...fill, filter: `brightness(0.6) saturate(0.85)${skin.pal.glow ? ` drop-shadow(0 0 6px ${skin.pal.glow})` : ""}` }} />
    </div>
  );
}

export function HeldLantern({ armRef, lampRef, glowRef }: { armRef: React.RefObject<HTMLDivElement | null>; lampRef: React.RefObject<HTMLDivElement | null>; glowRef: React.RefObject<HTMLDivElement | null> }) {
  const arm = useSprite(LAW, LAH, drawLanternArm, []);
  const lamp = useSprite(LNW, LNH, drawLantern, []);
  return (
    <>
      <div ref={armRef} className="pointer-events-none absolute z-10" style={{ left: 0, top: 0, willChange: "transform" }}>
        <canvas ref={arm} style={{ ...fill, filter: "brightness(1.05) sepia(0.25)" }} />
      </div>
      <div ref={lampRef} className="pointer-events-none absolute z-10" style={{ left: 0, top: 0, willChange: "transform" }}>
        <div
          ref={glowRef}
          className="absolute rounded-full"
          style={{
            left: "50%",
            top: "52%",
            width: "520%",
            height: "300%",
            transform: "translate(-50%, -50%)",
            background: "radial-gradient(circle, rgba(255,200,120,0.42), rgba(255,150,60,0.16) 32%, rgba(255,120,40,0.05) 55%, transparent 70%)",
            mixBlendMode: "screen",
          }}
        />
        <canvas ref={lamp} style={{ ...fill }} />
      </div>
    </>
  );
}
