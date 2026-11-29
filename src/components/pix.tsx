// A small pixel-art UI kit: leather panels (9-slice), octagonal slots and medallions,
// and 12x12 icons for items, weapons and abilities. Everything is generated SVG, so it
// stays crisp at any size and needs no image files.

import type { CSSProperties, ReactNode } from "react";
import type { ClassId, ItemId } from "../game/types";

const PAL: Record<string, string> = {
  k: "#120a07", w: "#5a361c", W: "#9a6234", B: "#efe3c8", b: "#b8ad96",
  g: "#3f8a3a", G: "#79c25e", o: "#ff8a2b", O: "#ffd27a", i: "#5a6670", I: "#c8d2da", j: "#2e353b",
  u: "#2457b8", U: "#7fb4ff", p: "#7a3ab8", P: "#c8a0ff", r: "#b8281f", R: "#ff6a5c",
  y: "#e0a93a", Y: "#ffe08a", s: "#5f6b76", S: "#9aa6b0", c: "#8fd0e0",
};

const uri = (svg: string) => `url("data:image/svg+xml,${encodeURIComponent(svg)}")`;

/** Pixel rows → SVG markup (one rect per run of a colour). */
function rowsToRects(rows: string[], pal: Record<string, string> = PAL): string {
  let out = "";
  rows.forEach((row, y) => {
    let x = 0;
    while (x < row.length) {
      const ch = row[x];
      if (ch === "." || !pal[ch]) { x++; continue; }
      let e = x + 1;
      while (e < row.length && row[e] === ch) e++;
      out += `<rect x="${x}" y="${y}" width="${e - x}" height="1" fill="${pal[ch]}"/>`;
      x = e;
    }
  });
  return out;
}

const iconCache = new Map<string, string>();
function iconUri(rows: string[], over?: Record<string, string>): string {
  const key = rows.join("|") + (over ? JSON.stringify(over) : "");
  let u = iconCache.get(key);
  if (!u) {
    const w = Math.max(...rows.map((r) => r.length));
    u = uri(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${rows.length}" shape-rendering="crispEdges">${rowsToRects(rows, over ? { ...PAL, ...over } : PAL)}</svg>`);
    iconCache.set(key, u);
  }
  return u;
}

export function PixIcon({ rows, size = 24, style, className, pal }: { rows: string[]; size?: number; style?: CSSProperties; className?: string; pal?: Record<string, string> }) {
  return <span aria-hidden className={className} style={{ display: "inline-block", width: size, height: size, backgroundImage: iconUri(rows, pal), backgroundSize: "100% 100%", imageRendering: "pixelated", ...style }} />;
}

// ---------------------------------------------------------------- frames

/** A 16x16 rounded-square frame: outline, rim highlight, rim, groove, stitching, centre. */
function frameSvg(c: { rimHi: string; rim: string; groove: string; centre: string; stitch: string }, cut = 3): string {
  const N = 16;
  const inside = (x: number, y: number) => {
    if (x < 0 || y < 0 || x >= N || y >= N) return false;
    const cx = Math.min(x, N - 1 - x), cy = Math.min(y, N - 1 - y);
    return cx + cy >= cut;
  };
  let rects = "";
  for (let y = 0; y < N; y++)
    for (let x = 0; x < N; x++) {
      if (!inside(x, y)) continue;
      const edge = !inside(x - 1, y) || !inside(x + 1, y) || !inside(x, y - 1) || !inside(x, y + 1);
      const d = Math.min(x, y, N - 1 - x, N - 1 - y, Math.min(x, N - 1 - x) + Math.min(y, N - 1 - y) - cut);
      let col = c.centre;
      if (edge) col = PAL.k;
      else if (d <= 1) col = Math.min(y, x) <= Math.min(N - 1 - y, N - 1 - x) ? c.rimHi : c.rim;
      else if (d === 2) col = c.rim;
      else if (d === 3) col = c.groove;
      else if (d === 5) {
        const along = x === 5 || x === N - 6 ? y : x;
        if ((along >> 1) % 2 === 0 && (x === 5 || y === 5 || x === N - 6 || y === N - 6)) col = c.stitch;
      }
      rects += `<rect x="${x}" y="${y}" width="1" height="1" fill="${col}"/>`;
    }
  return `<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 16 16" shape-rendering="crispEdges">${rects}</svg>`;
}

const IRON = { rimHi: "#6b7683", rim: "#3a424b", groove: "#0b0d10", centre: "#171a1f", stitch: "#2c333b" };
const SLOT = { rimHi: "#5f6b76", rim: "#353c44", groove: "#07090c", centre: "#0f1215", stitch: "#0f1215" };

const panelUri = uri(frameSvg(IRON));

/** Dark iron panel with an engraved inner line, as a 9-slice border image. `scale` is screen px per art px. */
export function PixPanel({ children, className, style, scale = 2, onClick }: { children: ReactNode; className?: string; style?: CSSProperties; scale?: number; onClick?: (e: React.MouseEvent) => void }) {
  return (
    <div
      onClick={onClick}
      className={className}
      style={{
        borderStyle: "solid",
        borderWidth: 6 * scale,
        borderImage: `${panelUri} 6 fill / ${6 * scale}px round`,
        imageRendering: "pixelated",
        filter: "drop-shadow(0 3px 0 rgba(0,0,0,0.6))",
        ...style,
      }}
    >
      {children}
    </div>
  );
}

const octCache = new Map<string, string>();
/** Octagonal slot / medallion background. `ring` tints the rim (brass, class accent...). */
export function octagon(ring?: string, centre?: string): string {
  const key = `${ring}|${centre}`;
  let u = octCache.get(key);
  if (!u) {
    const c = ring ? { ...SLOT, rimHi: shade(ring, 1.15), rim: shade(ring, 0.72), centre: centre ?? SLOT.centre } : { ...SLOT, centre: centre ?? SLOT.centre };
    u = uri(frameSvg(c, 5));
    octCache.set(key, u);
  }
  return u;
}

function shade(hex: string, k: number): string {
  const n = parseInt(hex.slice(1), 16);
  const f = (v: number) => Math.max(0, Math.min(255, Math.round(v * k)));
  return `#${[(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => f(v).toString(16).padStart(2, "0")).join("")}`;
}

// ---------------------------------------------------------------- icons

export const ITEM_ICONS: Record<ItemId, string[]> = {
  salve: ["", "...kkkkkk", "..kwWWWWwk", "..kkkkkkkk", "..kBBBBBbk", ".kBgGGGGgbk", ".kBgGGGggbk", ".kBggggggbk", ".kbBBBBBbbk", "..kbbbbbbk", "...kkkkkk"],
  oil: [".....kk", "....kOk", "....kok", "....kwwk", "....kcck", "...kcyyck", "..kcyYYyck", "..kyYYYyyk", "..kyyyyyyk", "..kcyyyyck", "...kkkkkk"],
  whetstone: ["", "........O", ".......kOk", "......kSSk", ".....kSSsk", "....kSSsk", "...kSSsk", "..kSSsk", "..kSsk", "..kkk"],
  plate: ["", "..kk....kk", ".kIik..kIik", ".kIiikkiiik", ".kIiiiiiiik", "..kIiyyiiik", "..kIiiiiik", "..kIiiiiik", "...kIiiik", "....kkkk"],
  smoke: ["...SS", "..S..S.SS", ".....SS..S", "....kkkk", "...ksSSsk", "..ksSSSssk", "..kSSsssjk", "..ksssssjk", "...ksssjk", "....kkkk"],
  ward: ["", "....kkkk", "...kuUUuk", "..kuUuuuuk", "..kuuUUuuk", "..kuuUuuuk", "..kuuUUuuk", "..kuuuuujk", "...kuuujk", "....kkkk"],
  ashward: ["....kkkk", "..kkPPPPkk", ".kPPpBBpPPk", ".kPpBppBpPk", "kPpBpBBpBpPk", "kPpppBBpppPk", "kPpBpBBpBpPk", ".kPpBppBpPk", ".kPPpBBpPPk", "..kkPPPPkk", "....kkkk"],
  ember: [".....kk", "....kwwk", "....kkkk", "....kRRk", "...kRoOrk", "..kRoOOork", "..kroOOOrk", "..krooooRk", "..krrrrrrk", "...kkkkkk"],
  coin: ["", "....kkkk", "...kYYyyk", "..kYyyyyyk", "..kYyYYyyk", "..kyyYyyyk", "..kyyYYyyk", "..kyyyyyyk", "...kyyyyk", "....kkkk"],
};

/** Menu icons, in the same 12x12 hand-pixelled style as the items. */
export const MENU_ICONS: Record<"trophy" | "help" | "settings" | "back" | "bones", string[]> = {
  back: ["....k.......", "...kBk......", "..kBBk......", ".kBBBkkkkkk.", "kBBBBBBBBBBk", "kbBBBBBBBBBk", ".kbBBkkkkkk.", "..kbBk......", "...kbk......", "....k......."],
  trophy: ["..kkkkkkkk..", "kkkYYYYyykkk", "kykYYYYyykyk", "kykYYYyyykyk", ".kkYYyyyykk.", "...kYyyyk...", "....kyyk....", ".....kk.....", "....kyyk....", "...kyyyyk...", "..kkkkkkkk.."],
  help: ["...kkkkk....", "..kBBBBBk...", ".kBBkkkBBk..", ".kBk...kBk..", "..k...kBBk..", ".....kBBk...", "....kBBk....", "....kBk.....", ".....k......", "....kBk.....", "....kkk....."],
  bones: ["...kkkkkk...", "..kBBBBBBk..", ".kBBBBBBBBk.", "kBBBBBBBBBBk", "kBkkkBBkkkBk", "kBkkkBBkkkBk", "kBBBBkkBBBBk", ".kBBBBBBBBk.", "..kBkBkBkBk.", "..kbBbBbBbk.", "...kkkkkkk.."],
  settings: [".....kk.....", "..k.kSSk.k..", ".kSkSSSSkSk.", "..kSSssSSk..", ".kSSkkkkSSk.", "kSSsk..ksSSk", "kSSsk..ksSSk", ".kSSkkkkSSk.", "..kSSssSSk..", ".kSkSSSSkSk.", "..k.kSSk.k..", ".....kk....."],
};

export const WEAPON_ICONS: Record<ClassId, string[]> = {
  warrior: ["..........kk", ".........kIk", "........kIik", ".......kIik.", "......kIik", ".....kIik", "..k.kIik", "..kykiik", "...kyyk", "..kwkyyk", ".kwk..kk", ".kk"],
  rogue: ["", "", "........kk", ".......kIk", "......kIik", ".....kIik", "..k.kIik", "..kikiik", "...kiik", "..kwkiik", ".kwk..kk", ".kk"],
  wizard: ["........kkk", ".......kPPPk", ".......kPUPk", ".......kPPPk", "......kwkkk", ".....kwk", "....kwk", "...kwk", "..kwk", ".kwk", ".kk"],
  explorer: ["...WWWW", "..W....W", ".W......W", ".W.......W", ".W........W", "..W.......W", "...WW....W", ".....WW.W", "......kyk", ".....kwyk", "....kwWk", "....kkk"],
  gravedigger: ["......kkkk", ".....kIIIIk", "....kIIiiik", "....kIiiiik", "....kIiiik", ".....kyykk", "....kwk", "...kwk", "..kwk", ".kwk", "kyyk", "kkk"],
};

export const ABILITY_ICONS: Record<ClassId, string[]> = {
  warrior: [".kkkkkkkkkk", "kIIIIiiiiiik", "kIiiiyyiiijk", "kIiiyYYyiijk", "kIiiyYYyiijk", "kIiiiyyiiijk", ".kIiiiiiijk", ".kIiiiiiijk", "..kIiiiijk", "...kIiijk", "....kiik", ".....kk"],
  rogue: ["........kkk", ".......kSk.k", "......kSSk", "......kSSSkk", ".....kSSSSSk", "....kSSskkk", "...kSSsk", "..kSSsk", ".kSSsk", "kSssk", "kssk", ".kk"],
  wizard: ["......kk", "....kkOk.k", "...kOOokkOk", "..kOOOookOk", ".kOOOOOook", ".kOOYYOOok", ".kOYYYYOok", ".koOYYOoorkk", "..kooOoorRk", "...krrrrRk", "....kkkkk"],
  explorer: ["", "", "...kkkkkk", "..kBBBBBBk", ".kBBuuuuBBk", "kBBuUkkuuBBk", "kBBuukkuuBBk", ".kBBuuuuBBk", "..kBBBBBBk", "...kkkkkk"],
  gravedigger: ["....kkk", "....kBk", "..kkkBkkk", "..kBBBBBk", "..kkkBkkk", "....kBk", "....kBk", "..kkkkkkk", ".kwWWWWWwk", "kwWWWWWWWwk", "kwwwwwwwwwk", "kkkkkkkkkkk"],
};

export const WAIT_ICON = ["", ".kkkkkkkk", "..kwwwwk", "..kOOOOk", "...kOOk", "....kk", "...k..k", "..k.OO.k", "..kOOOOk", "..kwwwwk", ".kkkkkkkk"];
export const BRIDGE_ICON = ["", "", "", "kkkkkkkkkkkk", "kSSSSSSSSSSk", "ksSSSSSSSSsk", "ksskkkkkkssk", "kssk....kssk", "kssk....kssk", "kssk....kssk", "kkkk....kkkk"];

// ---------------------------------------------------------------- pieces

/** An octagonal slot holding an icon (or empty). */
export function PixSlot({ size = 44, ring, children, dim, style }: { size?: number; ring?: string; children?: ReactNode; dim?: boolean; style?: CSSProperties }) {
  return (
    <span
      className="relative inline-flex shrink-0 items-center justify-center"
      style={{ width: size, height: size, backgroundImage: octagon(ring), backgroundSize: "100% 100%", imageRendering: "pixelated", opacity: dim ? 0.55 : 1, ...style }}
    >
      {children}
    </span>
  );
}

/** Pixel-font title on a small dark plate. */
export function PixTitle({ children, color = "#efe3c8" }: { children: ReactNode; color?: string }) {
  return (
    <span className="font-pixel tracking-[0.14em]" style={{ color, textShadow: "2px 2px 0 #120a07, -1px 0 0 #120a07, 0 -1px 0 #120a07" }}>
      {children}
    </span>
  );
}

/** The red banner close button from the reference: a hanging pennant with an X. */
export function PixCloseBanner({ onClick, title = "Close" }: { onClick: () => void; title?: string }) {
  const rows = [
    "kkkkkkkkkkkk",
    "kRRRRRRRRRRk",
    "krrrrrrrrrrk",
    "krBrrrrrrBrk",
    "krrBrrrrBrrk",
    "krrrBrrBrrrk",
    "krrrrBBrrrrk",
    "krrrBrrBrrrk",
    "krrBrrrrBrrk",
    "krBrrrrrrBrk",
    "krrrrrrrrrrk",
    "krrrrkkrrrrk",
    "krrrk..krrrk",
    "krrk....krrk",
    "kkk......kkk",
  ];
  return (
    <button onClick={onClick} title={title} aria-label={title} className="transition-transform active:translate-y-px">
      <PixIcon rows={rows} size={36} style={{ height: 45, filter: "drop-shadow(0 2px 0 rgba(0,0,0,0.6))" }} />
    </button>
  );
}

// ---------------------------------------------------------------- emphasis

export const HI = { amber: "#ffb457", gold: "#ffc94d", blood: "#ff6a5c", moss: "#8fd46a", frost: "#7fb4ff", bone: "#efe3c8" };

/**
 * Tiny markup for key words: *accent* (the class colour), ^gold^, ~blood~, _amber_, +moss+, =frost=.
 * Highlighted words get their colour and a hard pixel shadow.
 */
export function rich(text: string, accent: string = HI.bone): ReactNode[] {
  const marks: Record<string, string> = { "*": accent, "^": HI.gold, "~": HI.blood, _: HI.amber, "+": HI.moss, "=": HI.frost };
  const out: ReactNode[] = [];
  const re = /([*^~_+=])([^*^~_+=]+)\1/g;
  let last = 0;
  let m: RegExpExecArray | null;
  let k = 0;
  while ((m = re.exec(text))) {
    if (m.index > last) out.push(text.slice(last, m.index));
    out.push(
      <b key={k++} className="font-semibold" style={{ color: marks[m[1]], textShadow: "1px 1px 0 #07090c" }}>
        {m[2]}
      </b>
    );
    last = m.index + m[0].length;
  }
  if (last < text.length) out.push(text.slice(last));
  return out;
}

/** Colour the numbers and game words in a plain rules sentence. */
export function emph(text: string, accent: string): ReactNode[] {
  return rich(
    text
      .replace(/(\d+)/g, `*$1*`)
      .replace(/\b(health)\b/gi, "~$1~")
      .replace(/\b(traps?|mechanism|blow)\b/gi, "~$1~")
      .replace(/\b(collapsed|collapse|rubble)\b/gi, "_$1_")
      .replace(/\b(hazards?|hollow)\b/gi, "~$1~"),
    accent
  );
}

/** Recolour a class weapon icon in a proficiency skin's palette. */
export function skinPal(cls: ClassId, k: { pal: { blade: [string, string, string]; trim: [string, string]; grip: string; gem?: string } }): Record<string, string> {
  const [, b1, b2] = k.pal.blade;
  if (cls === "wizard") return { w: b1, P: k.pal.gem ?? "#a473ff", U: "#ffffff" };
  if (cls === "explorer") return { W: b2, y: k.pal.trim[1], w: k.pal.grip };
  return { I: b2, i: b1, y: k.pal.trim[1], w: k.pal.grip };
}

/** The back arrow, top-left on every screen that has one. */
export function BackBtn({ onClick, disabled }: { onClick: () => void; disabled?: boolean }) {
  return (
    <button onClick={onClick} disabled={disabled} aria-label="Back" title="Back" className="-ml-1 -mt-1 self-start p-1 opacity-80 transition-[opacity,transform] hover:opacity-100 active:-translate-x-px">
      <PixIcon rows={MENU_ICONS.back} size={26} />
    </button>
  );
}

/** "+N BONES" on the run-over screens. */
export function BonesLine({ n }: { n: number }) {
  return (
    <div className="mt-2.5 flex items-center justify-center gap-2 border-2 border-[#07090c] bg-[#1c2026] px-3 py-2" style={{ boxShadow: "inset 0 2px 0 #3a424b, inset 0 -2px 0 #0b0d10" }}>
      <PixIcon rows={MENU_ICONS.bones} size={18} />
      <span className="font-pixel text-[10px] tracking-widest" style={{ color: HI.bone }}>
        +{n} BONES
      </span>
      <span className="font-mono text-[10px] text-[#8f9aa6]">for the altar</span>
    </div>
  );
}
