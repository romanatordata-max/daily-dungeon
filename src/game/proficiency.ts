// Class proficiency: a long-term level per class, earned across days, kept in this browser.
// It never changes gameplay. It unlocks cosmetic weapons that your hero carries.

import type { ClassId } from "./types";

/** Total proficiency XP needed for each level (index = level - 1). */
export const PROF_LEVELS = [0, 40, 100, 180, 280, 400, 550, 730, 940, 1200];
export const PROF_MAX = PROF_LEVELS.length;

/** Proficiency for a run: what you earned in XP, plus a bonus for getting out alive. */
export const ESCAPE_BONUS = 30;

/**
 * Endless runs pay out much less per floor than a daily or Gauntlet run does in one go:
 * a full daily escape (~50) is worth about five endless floors.
 */
export function profForEndless(floorsCleared: number, runXp: number): number {
  return Math.round(floorsCleared * 9 + runXp * 0.1);
}
export function profForRun(runXp: number, won: boolean): number {
  return Math.round(runXp * 0.6) + (won ? ESCAPE_BONUS : 0);
}

export interface WeaponSkin {
  id: string;
  name: string;
  /** Proficiency level that unlocks it. */
  level: number;
  /** Palette for the held sprite and icons. */
  pal: { blade: [string, string, string]; trim: [string, string]; grip: string; gem?: string; glow?: string };
}

export const SKINS: Record<ClassId, WeaponSkin[]> = {
  warrior: [
    { id: "w0", name: "Notched Longsword", level: 1, pal: { blade: ["#4a545c", "#8f9ca6", "#d0d8de"], trim: ["#8a5a1c", "#c9922e"], grip: "#5a361c" } },
    { id: "w1", name: "Knight's Steel", level: 3, pal: { blade: ["#5a6a7a", "#b8c8d8", "#f2f8ff"], trim: ["#3a4a6a", "#7fb4ff"], grip: "#24385a", gem: "#7fb4ff" } },
    { id: "w2", name: "Gilded Blade", level: 6, pal: { blade: ["#7a6a3a", "#d8c890", "#fff4c8"], trim: ["#b8860b", "#ffd27a"], grip: "#5a1a14", gem: "#ff6a5c" } },
    { id: "w3", name: "Emberbrand", level: 10, pal: { blade: ["#7a2a12", "#ff8a2b", "#ffe08a"], trim: ["#2a2a2a", "#6b6b6b"], grip: "#1a1a1a", gem: "#ffd27a", glow: "#ff8a2b" } },
  ],
  rogue: [
    { id: "r0", name: "Split-edge Dagger", level: 1, pal: { blade: ["#4a545c", "#8f9ca6", "#d0d8de"], trim: ["#3a3f45", "#6b7683"], grip: "#3e2814" } },
    { id: "r1", name: "Black Fang", level: 3, pal: { blade: ["#14181c", "#2e353b", "#6b7683"], trim: ["#1a1a1a", "#4a545c"], grip: "#2a0a10", gem: "#b8281f" } },
    { id: "r2", name: "Moonsliver", level: 6, pal: { blade: ["#6a7a8a", "#c8d8e8", "#ffffff"], trim: ["#8f9ca6", "#e8eef2"], grip: "#2a3a5a", gem: "#c8e8ff", glow: "#c8e8ff" } },
    { id: "r3", name: "Viper's Kiss", level: 10, pal: { blade: ["#1f5a3a", "#3fbf7a", "#a8ffc8"], trim: ["#1a3a2a", "#2fd4c4"], grip: "#0f2a1f", gem: "#2fd4c4", glow: "#3fbf7a" } },
  ],
  wizard: [
    { id: "z0", name: "Cinder Staff", level: 1, pal: { blade: ["#4a2e18", "#7a4f2a", "#b07a45"], trim: ["#5a361c", "#9a6234"], grip: "#5a3a6e", gem: "#a473ff" } },
    { id: "z1", name: "Rowan Staff", level: 3, pal: { blade: ["#3a2a1a", "#6b4a2a", "#9a7a4a"], trim: ["#2a5a3a", "#79c25e"], grip: "#2a4a2a", gem: "#7fe0a0" } },
    { id: "z2", name: "Bone Staff", level: 6, pal: { blade: ["#8a8270", "#d8ccb0", "#fffaf0"], trim: ["#6e6656", "#b8ad96"], grip: "#3a1a1a", gem: "#ff6a5c" } },
    { id: "z3", name: "Starfall Staff", level: 10, pal: { blade: ["#1a2a5a", "#3a5aa8", "#8fb4ff"], trim: ["#b8860b", "#ffd27a"], grip: "#1a1a3a", gem: "#ffffff", glow: "#c8d8ff" } },
  ],
  explorer: [
    { id: "x0", name: "Braided Whip", level: 1, pal: { blade: ["#5a361c", "#9a6234", "#c89a64"], trim: ["#8a5a1c", "#c9922e"], grip: "#3e2814" } },
    { id: "x1", name: "Oxhide Lash", level: 3, pal: { blade: ["#3a2414", "#6e4a2c", "#9a724a"], trim: ["#4a545c", "#8f9ca6"], grip: "#2a1a0e" } },
    { id: "x2", name: "Silver-tipped Whip", level: 6, pal: { blade: ["#4a3a2a", "#7a6a5a", "#a89a8a"], trim: ["#8f9ca6", "#e8eef2"], grip: "#2a2a2a", gem: "#e8eef2" } },
    { id: "x3", name: "Comet Tail", level: 10, pal: { blade: ["#5a3a10", "#ffb457", "#fff0c8"], trim: ["#b8860b", "#ffd27a"], grip: "#3a2a10", gem: "#ffe08a", glow: "#ffb457" } },
  ],
  gravedigger: [
    { id: "g0", name: "Grave-spade", level: 1, pal: { blade: ["#3a4046", "#6b7683", "#a8b2ba"], trim: ["#4a545c", "#8f9ca6"], grip: "#5a3a1e" } },
    { id: "g1", name: "Sexton's Iron", level: 3, pal: { blade: ["#2a2a2e", "#4a4a52", "#7a7a86"], trim: ["#5a1a1a", "#9a3a2a"], grip: "#2a1a10" } },
    { id: "g2", name: "Bone-handled Spade", level: 6, pal: { blade: ["#5a6a5a", "#9fb09a", "#d8e4d0"], trim: ["#b8ad96", "#efe3c8"], grip: "#d8ccb0", gem: "#efe3c8" } },
    { id: "g3", name: "Last Rites", level: 10, pal: { blade: ["#1f3a2a", "#4f9a6a", "#b8ffd0"], trim: ["#2a2a2a", "#6b6b6b"], grip: "#1a1a1a", gem: "#b8ffd0", glow: "#7fe0a0" } },
  ],
};

const KEY = "dd.prof.v1";
const DAYS_KEY = "dd.prof.days.v1";

type Store = Partial<Record<ClassId, number>>;
function load(): Store {
  try {
    return JSON.parse(localStorage.getItem(KEY) || "{}") as Store;
  } catch {
    return {};
  }
}

export function profXp(cls: ClassId): number {
  return load()[cls] ?? 0;
}

export function levelFor(xp: number): number {
  let lv = 1;
  for (let i = 0; i < PROF_LEVELS.length; i++) if (xp >= PROF_LEVELS[i]) lv = i + 1;
  return lv;
}

/** Progress within the current level, 0..1 (1 at max level). */
export function levelProgress(xp: number): number {
  const lv = levelFor(xp);
  if (lv >= PROF_MAX) return 1;
  const a = PROF_LEVELS[lv - 1];
  const b = PROF_LEVELS[lv];
  return (xp - a) / (b - a);
}

/** The best weapon your proficiency has unlocked: the one your hero carries. */
export function equippedSkin(cls: ClassId): WeaponSkin {
  const lv = levelFor(profXp(cls));
  return [...SKINS[cls]].reverse().find((k) => k.level <= lv) ?? SKINS[cls][0];
}

export interface ProfAward {
  cls: ClassId;
  gained: number;
  before: number;
  after: number;
  levelBefore: number;
  levelAfter: number;
  unlocked: WeaponSkin[];
  /** False when this day already counted (only the first attempt of a day earns). */
  counted: boolean;
}

/** Award proficiency for a finished run. Only the first attempt on each date counts. */
export function awardRun(date: string, cls: ClassId, runXp: number, won: boolean, override?: number): ProfAward {
  const store = load();
  const before = store[cls] ?? 0;
  let days: string[] = [];
  try {
    days = JSON.parse(localStorage.getItem(DAYS_KEY) || "[]");
  } catch {
    days = [];
  }
  const counted = !days.includes(date);
  const gained = counted ? (override ?? profForRun(runXp, won)) : 0;
  const after = before + gained;
  if (counted) {
    store[cls] = after;
    if (!date.startsWith("E:")) days.push(date); // endless runs are each unique; only dates need remembering
    try {
      localStorage.setItem(KEY, JSON.stringify(store));
      localStorage.setItem(DAYS_KEY, JSON.stringify(days.slice(-400)));
    } catch {
      /* cosmetic only */
    }
  }
  const levelBefore = levelFor(before);
  const levelAfter = levelFor(after);
  const unlocked = SKINS[cls].filter((k) => k.level > levelBefore && k.level <= levelAfter);
  return { cls, gained, before, after, levelBefore, levelAfter, unlocked, counted };
}
