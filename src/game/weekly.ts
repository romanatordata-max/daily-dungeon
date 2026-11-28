// Weekly rhythm: one modifier for the whole week (Monday to Sunday), and the Sunday Gauntlet.
// Also the shrine bargains, which are plain data the engine applies.
import { hashStr, parseKey } from "./rng";

export type ModId = "lightless" | "restless" | "generous" | "brittle" | "hungry" | "glass";

export interface ModDef {
  id: ModId;
  name: string;
  /** One line for the menu and the first log line. Uses the pix rich() markup. */
  blurb: string;
  accent: string;
}

export const MODS: Record<ModId, ModDef> = {
  lightless: { id: "lightless", name: "Lightless", blurb: "The oil is thin this week. Your lantern reaches ~one tile less~.", accent: "#8f9aa6" },
  restless: { id: "restless", name: "Restless Dead", blurb: "The bones won't lie still. ~Two more skeletons~ walk the halls.", accent: "#d6cdb4" },
  generous: { id: "generous", name: "A Generous Deep", blurb: "Old Maw is feeling kind. ^Two extra chests^ wait below.", accent: "#ffd98a" },
  brittle: { id: "brittle", name: "Brittle Stone", blurb: "The ceiling is tired. Once you lift the relic, ~the collapse comes faster~.", accent: "#c9a070" },
  hungry: { id: "hungry", name: "Hungry Floors", blurb: "The floor has teeth this week. ~Three more traps~ lie in wait.", accent: "#ff8b7d" },
  glass: { id: "glass", name: "Glass Bones", blurb: "You hit ^2 harder^, but you start with ~4 less health~.", accent: "#c8a6ff" },
};

const ORDER: ModId[] = ["generous", "lightless", "restless", "hungry", "glass", "brittle"];

const DAY = 86400000;

/** Days since 1970 for a YYYY-MM-DD key (UTC, so it never depends on the device clock). */
function epochDay(key: string): number {
  return Math.floor(Date.UTC(+key.slice(0, 4), +key.slice(5, 7) - 1, +key.slice(8, 10)) / DAY);
}

function keyOf(day: number): string {
  return new Date(day * DAY).toISOString().slice(0, 10);
}

/** Weeks run Monday to Sunday. 1970-01-05 was a Monday. */
export function weekIndex(key: string): number {
  return Math.floor((epochDay(key) - 4) / 7);
}

/** The Sunday that closes this key's week. */
export function sundayOf(key: string): string {
  return keyOf((weekIndex(key) * 7 + 4) + 6);
}

export function isSunday(key: string): boolean {
  return sundayOf(key) === key;
}

/** This week's modifier: a fixed cycle through all six, so no two weeks in a row match. */
export function modFor(key: string): ModDef {
  // launch week (1 December 2026) opens gently, then the cycle runs on
  const w = weekIndex(key) - weekIndex("2026-12-01");
  return MODS[ORDER[((w % ORDER.length) + ORDER.length) % ORDER.length]];
}

/**
 * The week's modifier only strikes on one or two of its days (Monday to Saturday, never the
 * Gauntlet). Which days, and whether it's one or two, is fixed per week for everyone.
 */
export function modDays(key: string): string[] {
  const w = weekIndex(key);
  const monday = w * 7 + 4;
  const h = hashStr(`mod-days::${w}`);
  const first = h % 6;
  const days = [first];
  if ((h >>> 8) % 2 === 0) {
    let second = (h >>> 12) % 6;
    if (Math.abs(second - first) < 2) second = (first + 3) % 6; // spread them out
    days.push(second);
  }
  return days.sort((a, b) => a - b).map((d) => keyOf(monday + d));
}

/** Weekly modifiers are built but parked until after launch. Flip this to bring them back. */
export const MODS_ENABLED = false;

/** The modifier in force on this date, if any. */
export function activeMod(key: string): ModDef | null {
  if (!MODS_ENABLED) return null;
  return modDays(key).includes(key) ? modFor(key) : null;
}

export function weekdayName(key: string): string {
  return ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"][(epochDay(key) - 4 + 7000) % 7];
}

/** Time until the next Gauntlet opens (local midnight starting Sunday), or 0 if it is open now. */
export function gauntletOpensIn(now: Date, todayKey: string): number {
  if (isSunday(todayKey)) return 0;
  const sunday = parseKey(sundayOf(todayKey)); // local midnight
  return Math.max(0, sunday.getTime() - now.getTime());
}

/** Time left in today's Gauntlet (until local midnight). */
export function gauntletClosesIn(now: Date): number {
  const end = new Date(now);
  end.setHours(24, 0, 0, 0);
  return Math.max(0, end.getTime() - now.getTime());
}

export function countdown(ms: number): string {
  const m = Math.ceil(ms / 60000);
  const d = Math.floor(m / 1440);
  const h = Math.floor((m % 1440) / 60);
  const mm = m % 60;
  if (d > 0) return `${d}d ${h}h`;
  if (h > 0) return `${h}h ${mm}m`;
  return `${mm}m`;
}

/** Gauntlet relics come from far ahead in the daily order, so they never match the week's dailies. */
export function gauntletRelicKey(key: string): string {
  return keyOf(epochDay(key) + 1999);
}

// ---------------------------------------------------------------- shrines

export type BargainId = "blood" | "sight" | "stone" | "pockets" | "ember" | "feast";

export interface BargainDef {
  id: BargainId;
  name: string;
  gain: string;
  cost: string;
}

export const BARGAINS: Record<BargainId, BargainDef> = {
  blood: { id: "blood", name: "Blood for Steel", gain: "+3 damage", cost: "-6 max health" },
  sight: { id: "sight", name: "Eyes of the Deep", gain: "The whole maze, drawn on your map", cost: "Lantern reaches 1 tile less" },
  stone: { id: "stone", name: "Skin of Stone", gain: "+8 max health, and healed 8", cost: "-2 damage" },
  pockets: { id: "pockets", name: "Deep Pockets", gain: "An extra pack slot", cost: "-4 max health" },
  ember: { id: "ember", name: "Kindled Will", gain: "Your ability: +1 use, ready now", cost: "Lantern reaches 1 tile less" },
  feast: { id: "feast", name: "The Last Meal", gain: "Healed to full", cost: "-5 max health" },
};

export const BARGAIN_IDS = Object.keys(BARGAINS) as BargainId[];

