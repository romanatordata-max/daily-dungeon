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
  { id: "hp", name: "Thick Blood", line: "Each rank: start every run with +4 max health.", prices: [10, 15, 20, 30, 40, 50, 65, 80] },
  { id: "gold", name: "Grave Purse", line: "Each rank: start every run with 8 more gold.", prices: [10, 15, 20, 30, 40, 50, 65, 80] },
  { id: "salve", name: "Mourner's Gift", line: "Start with a Healing Salve. Each rank after that makes every salve heal 10% more.", prices: [20, 30, 40, 55, 70, 85, 100, 120] },
  { id: "tray", name: "The Pedlar's Favour", line: "Each rank takes 5% off everything the pedlar sells, rerolls included.", prices: [50, 70, 95, 125, 160, 200, 245, 300] },
];

/** Heroes that must be bought before they'll go down in Endless (the Warrior is free: someone has to go first). */
export const HERO_PRICE: Partial<Record<ClassId, number>> = { rogue: 15, wizard: 30, explorer: 50, gravedigger: 80 };

interface Store {
  bones: number;
  earned: number;
  perks: Partial<Record<PerkId, number>>;
  heroes: ClassId[];
  /** Daily and Gauntlet keys already paid, so a run only pays once. */
  paid: string[];
  /** Set once the pre-altar heroes have been carried over. */
  migrated?: boolean;
}

function played(): ClassId[] {
  return (["rogue", "wizard", "explorer"] as ClassId[]).filter((c) => profXp(c) > 0);
}

function load(): Store {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) || "null");
    if (raw && typeof raw.bones === "number") {
      const s: Store = { earned: 0, perks: {}, heroes: [], paid: [], ...raw };
      if (!s.migrated) {
        s.heroes = [...new Set([...s.heroes, ...played()])];
        s.migrated = true;
        save(s);
      }
      return s;
    }
  } catch {
    /* fall through */
  }
  // First visit since the altar arrived: heroes this player has already played stay theirs.
  // Taken once, so playing a hero in the Daily later doesn't unlock them for Endless.
  const fresh: Store = { bones: 0, earned: 0, perks: {}, heroes: played(), paid: [], migrated: true };
  save(fresh);
  return fresh;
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
/** Escaping a Daily or Gauntlet with a relic snatched from under its guardian. */
export const SNATCH_BONES = 5;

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
  return load().heroes.includes(c);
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
export function runPerks(): { hp: number; gold: number; salve: boolean; salveBoost: number; discount: number } {
  const p = load().perks;
  const s = p.salve ?? 0;
  return { hp: 4 * (p.hp ?? 0), gold: 8 * (p.gold ?? 0), salve: s > 0, salveBoost: Math.max(0, s - 1) * 0.1, discount: 0.05 * (p.tray ?? 0) };
}
