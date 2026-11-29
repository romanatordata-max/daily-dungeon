// Bones: what you keep from every run. Earned in every mode, spent at the Bone Altar on
// upgrades that only touch Endless (the daily maze stays the same for everyone), and on heroes.

import type { ClassId } from "./types";
import { profXp } from "./proficiency";

const KEY = "oldmaw.bones.v1";

export type PerkId = "hp" | "gold" | "salve" | "tray";

export interface PerkDef {
  id: PerkId;
  name: string;
  /** What one rank does. */
  line: string;
  /** Price of each rank, in order. */
  prices: number[];
}

export const PERKS: PerkDef[] = [
  { id: "hp", name: "Thick Blood", line: "Start every run with +5 max health.", prices: [15, 30, 50] },
  { id: "gold", name: "Grave Purse", line: "Start every run with 15 gold.", prices: [15, 30, 50] },
  { id: "salve", name: "Mourner's Gift", line: "Start every run with a Healing Salve in your pack.", prices: [25] },
  { id: "tray", name: "The Pedlar's Favour", line: "Your first new tray each floor is free.", prices: [40] },
];

/** Heroes that must be bought before they'll go down. */
export const HERO_PRICE: Partial<Record<ClassId, number>> = { explorer: 30, gravedigger: 75 };

interface Store {
  bones: number;
  earned: number;
  perks: Partial<Record<PerkId, number>>;
  heroes: ClassId[];
  /** Daily and Gauntlet keys already paid, so a run only pays once. */
  paid: string[];
}

function load(): Store {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) || "null");
    if (raw && typeof raw.bones === "number") return { earned: 0, perks: {}, heroes: [], paid: [], ...raw };
  } catch {
    /* fall through */
  }
  return { bones: 0, earned: 0, perks: {}, heroes: [], paid: [] };
}

function save(s: Store) {
  try {
    localStorage.setItem(KEY, JSON.stringify(s));
  } catch {
    /* kept for this session only */
  }
}

export function bones(): number {
  return load().bones;
}

export function perkRank(id: PerkId): number {
  return load().perks[id] ?? 0;
}

export function perkPrice(id: PerkId): number | null {
  const def = PERKS.find((p) => p.id === id)!;
  return def.prices[perkRank(id)] ?? null;
}

/** Bones for an endless run: one a floor, five more at every fifth floor. */
export function bonesForEndless(floorsCleared: number): number {
  return floorsCleared + 5 * Math.floor(floorsCleared / 5);
}

export const DAILY_WIN_BONES = 10;
export const GAUNTLET_WIN_BONES = 25;

/** Add bones. A key (a daily or Gauntlet run) only ever pays once. Returns what was added. */
export function earnBones(n: number, key?: string): number {
  if (n <= 0) return 0;
  const s = load();
  if (key) {
    if (s.paid.includes(key)) return 0;
    s.paid = [...s.paid, key].slice(-400);
  }
  s.bones += n;
  s.earned += n;
  save(s);
  return n;
}

export function buyPerk(id: PerkId): boolean {
  const s = load();
  const price = perkPrice(id);
  if (price === null || s.bones < price) return false;
  s.bones -= price;
  s.perks = { ...s.perks, [id]: (s.perks[id] ?? 0) + 1 };
  save(s);
  return true;
}

export function heroUnlocked(c: ClassId): boolean {
  if (!(c in HERO_PRICE)) return true;
  const s = load();
  if (s.heroes.includes(c)) return true;
  // anyone who has already walked the Explorer down keeps them
  return c === "explorer" && profXp(c) > 0;
}

export function buyHero(c: ClassId): boolean {
  const price = HERO_PRICE[c];
  const s = load();
  if (price === undefined || s.heroes.includes(c) || s.bones < price) return false;
  s.bones -= price;
  s.heroes = [...s.heroes, c];
  save(s);
  return true;
}

/** What the altar's upgrades add at the top of an endless run. */
export function runPerks(): { hp: number; gold: number; salve: boolean; tray: boolean } {
  const p = load().perks;
  return { hp: 5 * (p.hp ?? 0), gold: 15 * (p.gold ?? 0), salve: (p.salve ?? 0) > 0, tray: (p.tray ?? 0) > 0 };
}
