import type { ClassId } from "./types";

export interface Trophy {
  date: string;
  cls: ClassId;
  turns: number;
  hp: number;
  maxHp: number;
  kills: number;
  chests: number;
  wonAt: number;
}

const KEY = "daily-dungeon.trophies.v1";

export function loadTrophies(): Trophy[] {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed as Trophy[];
  } catch {
    return [];
  }
}

export function saveTrophy(t: Trophy): Trophy[] {
  const all = loadTrophies().filter((x) => x.date !== t.date);
  all.push(t);
  all.sort((a, b) => b.wonAt - a.wonAt);
  try {
    localStorage.setItem(KEY, JSON.stringify(all.slice(0, 120)));
  } catch {
    /* storage may be unavailable — the shelf is cosmetic */
  }
  return all;
}

export function hasTrophy(date: string): boolean {
  return loadTrophies().some((t) => t.date === date);
}